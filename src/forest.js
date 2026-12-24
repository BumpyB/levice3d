'use strict';
// Levice 3D – lesy a kroviny okolia (mimo mesta, kde sú stromy z lidaru) v dvoch úrovniach:
// zďaleka plocha korún (zvlnená „strecha" lesa so stenami na okraji), zblízka jednotlivé stromy (pevné semienko → vždy rovnaké)
const FOREST_CELL=10;                       // bunka masky lesa (m)
const FOREST_H={ forest:13, wood:13, scrub:3.2, heath:2.5, orchard:5 };
const FOREST_R={ near:450, far:620 };       // stromy do `near`, plocha korún za `far` (medzi tým ostáva, čo je)
const FOREST_CLEAR=[];                       // čistiny v lese {x,z,r} (napr. okolo pamätníka Šiklóš) – bez korún aj stromov
let FOREST_MAT=null;

// druh porastu pre celý riadok buniek naraz: obrys lesa sa s riadkom pretne raz, nie pre každú bunku (veľké lesy majú stovky bodov)
// výsledok je rovnaký ako pointInPoly pre každú bunku; platí prvý les v poradí
function forestRowKinds(ws,z,x0,C,M,out){
  out.fill(null);
  const cuts=[];
  for(const wd of ws){
    const b=wd._bb; if(z<b[2]||z>b[3]) continue;
    const pts=wd.pts; cuts.length=0;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){
      const p=pts[i], q=pts[j];
      if((p.z>z)!==(q.z>z)) cuts.push((q.x-p.x)*(z-p.z)/(q.z-p.z)+p.x);
    }
    if(!cuts.length) continue;
    for(let i=0;i<M;i++){
      if(out[i]) continue;
      const x=x0+i*C; if(x<b[0]||x>b[1]) continue;
      let inside=false; for(const c of cuts) if(x<c) inside=!inside;
      if(inside) out[i]=wd.kind;
    }
  }
}
// maska lesa dlaždice (bunky 10 m s okrajom jednej bunky), plocha korún a poloha stromov
function* buildForestTile(t){
  const T=TILE_SIZE, C=FOREST_CELL, N=T/C, M=N+2;          // M×M bunky vrátane okraja (susedné dlaždice → bez stien na švoch)
  const kind=new Array(M*M).fill(null);
  const ws=t.woods, rowK=new Array(M);
  const clr=FOREST_CLEAR.filter(q=>q.x>t.x0-C-q.r && q.x<t.x0+T+C+q.r && q.z>t.z0-C-q.r && q.z<t.z0+T+C+q.r);   // len čistiny pri dlaždici (na mape ich je vyše tisíc)
  for(let j=0;j<M;j++){
    const z=t.z0+(j-1+.5)*C;
    forestRowKinds(ws,z,t.x0-.5*C,C,M,rowK);
    for(let i=0;i<M;i++){
      const x=t.x0+(i-1+.5)*C;
      let k=rowK[i];
      if(k){ const nr=nearestRoad(x,z); if(nr && nr.d<nr.seg.hw+3.5) k=null; }      // nad cestou les nie je
      if(k) for(const q of clr) if(Math.hypot(x-q.x,z-q.z)<q.r){ k=null; break; }
      if(k && typeof WATER!=='undefined' && WATER.inArea && WATER.inArea(x,z)) k=null;   // na vode les nie je (OSM plochy lesa prekrývajú nádrže aj Hron); ostrovy (a.holes) ostávajú zalesnené
      kind[j*M+i]=k;
    }
    if(j%8===7) yield;
  }
  // plocha korún a poloha stromov: v pracovnom vlákne (dlaždica zatiaľ čaká a stavajú sa iné), bez neho hneď tu
  const res=yield* forestResult(t,forestJob(t,kind,!t.fspots));
  if(res.pos.length){
    if(!FOREST_MAT){ FOREST_MAT=new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }); FOREST_MAT.userData.shared=true; zimPatch(FOREST_MAT,'F'); }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(res.pos,3)); geo.setAttribute('color',new THREE.BufferAttribute(res.col,3));
    geo.setAttribute('normal',new THREE.BufferAttribute(res.nrm,3)); geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,FOREST_MAT); m.castShadow=true; m.receiveShadow=true; sceneAdd(m); t.canopy=m;
  }
  yield;
  // --- jednotlivé stromy (pevné semienko → vždy rovnaké; pridajú sa aj do kolízií) ---
  if(!t.fspots){
    const S=res.trees, sp=[], TY=['bush','leaf','fruit','conifer'];
    for(let o=0;o<S.length;o+=9){
      sp.push({ x:S[o], z:S[o+1], type:TY[S[o+2]], s:S[o+3], r:S[o+2]===0? 0 : .3, rot:S[o+4], sy:S[o+5], col:[S[o+6],S[o+7],S[o+8]] });
      if(o%9000===8991) yield;
    }
    const L=treesKeepFallen(t,sp);
    yield;
    t.fspots=L;
    if(WORLD.treeGrid) for(const s of L) if(s.r) WORLD.treeGrid.add(s.x,s.z,s);
  }
}
/* --- pracovné vlákna lesa: dostanú len pár kB o dlaždici (druh buniek, výšky rohov, blízke cesty a potoky), nie kópiu sveta --- */
const FORESTW={ pool:null, next:0, id:0, wait:new Map(), done:0 };
function forestJob(t,kind,trees){
  const C=FOREST_CELL, N=TILE_SIZE/C, H=new Float64Array((N+1)*(N+1));
  for(let j=0;j<=N;j++) for(let i=0;i<=N;i++) H[j*(N+1)+i]=groundH(t.x0+i*C,t.z0+j*C);
  const job={ key:t.key, x0:t.x0, z0:t.z0, C, N, kind, H, FH:FOREST_H, trees, rc:0, cells:null, segs:null, water:null };
  if(!trees) return job;
  // cesty po bunkách mriežky v rovnakom poradí, ako ich vracia roadGrid.query (rozhoduje pri rovnakej vzdialenosti)
  const G=WORLD.roadGrid, c=G.cell, ix=new Map(), segs=[], cells=new Map();
  for(let gx=Math.floor(t.x0/c)-1;gx<=Math.floor((t.x0+TILE_SIZE)/c)+1;gx++) for(let gz=Math.floor(t.z0/c)-1;gz<=Math.floor((t.z0+TILE_SIZE)/c)+1;gz++){
    const L=G.m.get((gx+8192)*16384+gz+8192); if(!L || !L.length) continue;
    cells.set((gx+8192)*16384+gz+8192, L.map(s=>{ let k=ix.get(s); if(k===undefined){ k=segs.length/5; ix.set(s,k); segs.push(s.ax,s.az,s.bx,s.bz,s.hw); } return k; }));
  }
  const water=[], seen=new Set();
  if(typeof WATER!=='undefined' && WATER.segGrid) for(let gx=Math.floor(t.x0/50);gx<=Math.floor((t.x0+TILE_SIZE)/50);gx++) for(let gz=Math.floor(t.z0/50);gz<=Math.floor((t.z0+TILE_SIZE)/50);gz++)
    for(const s of WATER.segGrid.get(gx+','+gz)||[]) if(!seen.has(s)){ seen.add(s); water.push(s.a.x,s.a.z,s.b.x,s.b.z,s.r); }
  job.rc=c; job.cells=cells; job.segs=segs; job.water=water;
  return job;
}
// čistý výpočet bez THREE a globálov hry: jeho text sa vkladá aj do pracovného vlákna, smie volať len hashStr a seededRnd
function forestCompute(J){
  const N=J.N, M=N+2, C=J.C, kind=J.kind, H=J.H, W=N+1, pos=[], col=[], c=[0,0,0];
  const K=(i,j)=>kind[(j+1)*M+(i+1)], gH=(i,j)=>H[j*W+i];
  // plocha korún: rohy buniek vo výške terén + výška porastu (zvlnená), steny na hranici lesa
  const corner=(i,j,h)=>[J.x0+i*C, gH(i,j)+h*(.8+.4*((hashStr(Math.round(J.x0+i*C)+':'+Math.round(J.z0+j*C))&1023)/1023)), J.z0+j*C, gH(i,j)-.5];
  const hue=(p,q,t)=>{ if(t<0) t+=1; if(t>1) t-=1; return t<1/6? p+(q-p)*6*t : t<1/2? q : t<2/3? p+(q-p)*6*(2/3-t) : p; };
  const hsl=(h,s,l)=>{ const p=l<=.5? l*(1+s) : l+s-l*s, q=2*l-p; c[0]=hue(q,p,h+1/3); c[1]=hue(q,p,h); c[2]=hue(q,p,h-1/3); };   // ako THREE.Color.setHSL
  const push=(x,y,z,f)=>{ pos.push(x,y,z); col.push(c[0]*f,c[1]*f,c[2]*f); };
  const top=p=>push(p[0],p[1],p[2],1), side=p=>push(p[0],p[1],p[2],.8), foot=p=>push(p[0],p[3],p[2],.8);
  const wall=(p,q)=>{ side(p); foot(q); side(q); side(p); foot(p); foot(q); };
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){
    const k=K(i,j); if(!k) continue;
    const h=J.FH[k]||10, a=corner(i,j,h), b=corner(i+1,j,h), d=corner(i,j+1,h), e=corner(i+1,j+1,h);
    const v=(hashStr(Math.round(a[0])+'/'+Math.round(a[2]))&255)/255;
    if(k==='scrub'||k==='heath') hsl(.22+v*.05,.38,.33+v*.06); else hsl(.27+v*.06,.42,.2+v*.07);
    top(a); top(d); top(b); top(b); top(d); top(e);
    if(K(i,j-1)!==k) wall(b,a);      // steny tam, kde susedná bunka nie je rovnaký porast
    if(K(i,j+1)!==k) wall(d,e);
    if(K(i-1,j)!==k) wall(a,d);
    if(K(i+1,j)!==k) wall(e,b);
  }
  const P=new Float32Array(pos), nrm=new Float32Array(P.length);
  for(let o=0;o<P.length;o+=9){      // normála trojuholníka (ako computeVertexNormals bez indexov)
    const ax=P[o+6]-P[o+3], ay=P[o+7]-P[o+4], az=P[o+8]-P[o+5], bx=P[o]-P[o+3], by=P[o+1]-P[o+4], bz=P[o+2]-P[o+5];
    const x=ay*bz-az*by, y=az*bx-ax*bz, z=ax*by-ay*bx, l=Math.sqrt(x*x+y*y+z*z)||1;
    for(let q=0;q<9;q+=3){ nrm[o+q]=x/l; nrm[o+q+1]=y/l; nrm[o+q+2]=z/l; }
  }
  const out={ pos:P, col:new Float32Array(col), nrm, trees:null };
  if(!J.trees) return out;
  const dist=(x,z,S,o)=>{ const ax=S[o], az=S[o+1], dx=S[o+2]-ax, dz=S[o+3]-az, L2=dx*dx+dz*dz; let t=L2? ((x-ax)*dx+(z-az)*dz)/L2 : 0; t=t<0?0:(t>1?1:t); return Math.hypot(x-(ax+t*dx),z-(az+t*dz)); };
  const onRoad=(x,z)=>{ let bd=Infinity, hw=0; const k0=(Math.floor(x/J.rc)+8192)*16384+Math.floor(z/J.rc)+8192;
    for(let i=-16384;i<=16384;i+=16384) for(let j=-1;j<=1;j++){ const L=J.cells.get(k0+i+j); if(L) for(const s of L){ const d=dist(x,z,J.segs,s*5); if(d<bd){ bd=d; hw=J.segs[s*5+4]; } } }
    return bd<hw+2; };
  const inStream=(x,z)=>{ for(let o=0;o<J.water.length;o+=5) if(dist(x,z,J.water,o)<J.water[o+4]) return true; return false; };
  const rnd=seededRnd(hashStr('les'+J.key)), sp=[];
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){
    const k=K(i,j); if(!k) continue;
    const low=k==='scrub'||k==='heath', n=low? 1 : 2;
    for(let q=0;q<n;q++){
      const x=J.x0+(i+rnd())*C, z=J.z0+(j+rnd())*C;
      if(onRoad(x,z) || inStream(x,z)) continue;                 // v koryte potoka by strom visel
      const ty= low? (rnd()<.75?0:1) : k==='orchard'? 2 : (rnd()<.2?3:1);      // 0 ker, 1 listnatý, 2 ovocný, 3 ihličnatý
      const s= ty===0? .8+rnd()*.6 : ty===2? .9+rnd()*.3 : 1.05+rnd()*.45;
      sp.push(x,z,ty,s,rnd()*6.28,.92+rnd()*.22);
      if(ty===3) sp.push(.3+rnd()*.06,.38,.2+rnd()*.07); else if(ty===0) sp.push(.25+rnd()*.07,.4,.28+rnd()*.08); else sp.push(.24+rnd()*.08,.42+rnd()*.1,.25+rnd()*.1);
    }
  }
  out.trees=new Float32Array(sp);
  return out;
}
// vlákna sa spustia pri prvom lese (z Blob-u, aby išli aj z file://): počet podľa jadier, dve jadrá ostanú hre a grafike
function forestPool(){
  const F=FORESTW; if(F.pool) return F.pool; F.pool=[];
  try{
    const src=[hashStr,seededRnd,forestCompute].map(String).join('\n')+'\nonmessage=e=>{ const r=forestCompute(e.data.job), b=[r.pos.buffer,r.col.buffer,r.nrm.buffer]; if(r.trees) b.push(r.trees.buffer); postMessage({ id:e.data.id, r },b); };';
    const url=URL.createObjectURL(new Blob([src],{ type:'application/javascript' })), n=Math.max(1,Math.min(IS_TOUCH? 2 : 4,(navigator.hardwareConcurrency||2)-2));
    for(let i=0;i<n;i++){ const w=new Worker(url);
      w.onmessage=e=>{ const q=F.wait.get(e.data.id); if(q){ F.wait.delete(e.data.id); q.res=e.data.r; F.done++; } };
      w.onerror=()=>{ for(const x of F.pool) x.terminate(); F.pool=[]; for(const q of F.wait.values()) q.fail=true; F.wait.clear(); };   // ďalej sa počíta v hlavnom vlákne
      F.pool.push(w); }
  }catch(e){ F.pool=[]; }
  return F.pool;
}
function* forestResult(t,job){
  if(TILES.sync) return forestCompute(job);
  const pool=forestPool(); if(!pool.length) return forestCompute(job);
  const F=FORESTW, q={ res:null, fail:false }, id=++F.id; F.wait.set(id,q);
  try{
    pool[F.next++%pool.length].postMessage({ id, job });
    t.fwait=q;                                                  // updateTiles ju zatiaľ preskočí
    while(!q.res && !q.fail && !TILES.sync) yield;              // TILES.sync: dlaždica je potrebná hneď (tileFinish)
    return q.res||forestCompute(job);
  }finally{ t.fwait=null; F.wait.delete(id); }
}
// stromy zblízka: InstancedMesh-e dlaždice (do jej skupiny), plocha korún sa skryje
function forestTreesOn(t){
  if(t.ftrees || !t.fspots || !t.fspots.length || !t.group) return;
  const prev=t.trees; t.trees=t.fspots;
  const g0=t.group.children.length;
  buildTreesTile(t);
  t.trees=prev;
  t.ftrees=t.group.children[g0]||null;
  if(t.canopy) t.canopy.visible=false;
}
function forestTreesOff(t){
  const g=t.ftrees; if(!g) return;
  if(t.group) t.group.remove(g);   // dlaždica už mohla byť uvoľnená (rýchly let / presun)
  g.traverse(o=>{ if(o.isInstancedMesh && o.dispose) o.dispose(); });
  t.ftrees=null; if(t.canopy) t.canopy.visible=true;
}
