'use strict';
// Levice 3D – lesy a kroviny okolia (mimo mesta, kde sú stromy z lidaru) v dvoch úrovniach:
// zďaleka plocha korún (zvlnená „strecha" lesa so stenami na okraji), zblízka jednotlivé stromy (pevné semienko → vždy rovnaké)
const FOREST_CELL=10;                       // bunka masky lesa (m)
const FOREST_H={ forest:13, wood:13, scrub:3.2, heath:2.5, orchard:5 };
const FOREST_R={ near:450, far:620 };       // stromy do `near`, plocha korún za `far` (medzi tým ostáva, čo je)
const FOREST_CLEAR=[];                       // čistiny v lese {x,z,r} (napr. okolo pamätníka Šiklóš) – bez korún aj stromov
let FOREST_MAT=null;

// maska lesa dlaždice (bunky 10 m s okrajom jednej bunky), plocha korún a poloha stromov
function* buildForestTile(t){
  const T=TILE_SIZE, C=FOREST_CELL, N=T/C, M=N+2;          // M×M bunky vrátane okraja (susedné dlaždice → bez stien na švoch)
  const kind=new Array(M*M).fill(null);
  const ws=t.woods;
  for(let j=0;j<M;j++){
    const z=t.z0+(j-1+.5)*C;
    for(let i=0;i<M;i++){
      const x=t.x0+(i-1+.5)*C;
      let k=null;
      for(const wd of ws){ const b=wd._bb; if(x<b[0]||x>b[1]||z<b[2]||z>b[3]) continue; if(pointInPoly(x,z,wd.pts)){ k=wd.kind; break; } }
      if(k){ const nr=nearestRoad(x,z); if(nr && nr.d<nr.seg.hw+3.5) k=null; }      // nad cestou les nie je
      if(k) for(const q of FOREST_CLEAR) if(Math.hypot(x-q.x,z-q.z)<q.r){ k=null; break; }
      if(k && typeof WATER!=='undefined' && WATER.inArea && WATER.inArea(x,z)) k=null;   // na vode les nie je (OSM plochy lesa prekrývajú nádrže aj Hron); ostrovy (a.holes) ostávajú zalesnené
      kind[j*M+i]=k;
    }
    if(j%8===7) yield;
  }
  const rnd=seededRnd(hashStr('les'+t.key));
  // --- plocha korún: rohy buniek vo výške terén + výška porastu (zvlnená), steny na hranici lesa ---
  const cornerH=(x,z,h)=>groundH(x,z)+h*(.8+.4*((hashStr(Math.round(x)+':'+Math.round(z))&1023)/1023));
  const pos=[], col=[], c=new THREE.Color();
  const shade=(x,z,k)=>{ const v=(hashStr(Math.round(x)+'/'+Math.round(z))&255)/255;
    if(k==='scrub'||k==='heath') c.setHSL(.22+v*.05,.38,.33+v*.06); else c.setHSL(.27+v*.06,.42,.2+v*.07); return c; };
  const push=(p,cc)=>{ pos.push(p[0],p[1],p[2]); col.push(cc.r,cc.g,cc.b); };
  const K=(i,j)=>kind[(j+1)*M+(i+1)];
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){
    const k=K(i,j); if(!k) continue;
    const h=FOREST_H[k]||10, x0=t.x0+i*C, z0=t.z0+j*C, x1=x0+C, z1=z0+C;
    const a=[x0,cornerH(x0,z0,h),z0], b=[x1,cornerH(x1,z0,h),z0], d=[x0,cornerH(x0,z1,h),z1], e=[x1,cornerH(x1,z1,h),z1];
    const cc=shade(x0,z0,k);
    push(a,cc); push(d,cc); push(b,cc); push(b,cc); push(d,cc); push(e,cc);
    // steny tam, kde susedná bunka nie je les (rovnaký druh porastu)
    const wall=(p,q)=>{ const gp=groundH(p[0],p[2])-.5, gq=groundH(q[0],q[2])-.5, w=c.clone().multiplyScalar(.8);
      push(p,w); push([q[0],gq,q[2]],w); push(q,w); push(p,w); push([p[0],gp,p[2]],w); push([q[0],gq,q[2]],w); };
    if(K(i,j-1)!==k) wall(b,a);
    if(K(i,j+1)!==k) wall(d,e);
    if(K(i-1,j)!==k) wall(a,d);
    if(K(i+1,j)!==k) wall(e,b);
  }
  if(pos.length){
    if(!FOREST_MAT){ FOREST_MAT=new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }); FOREST_MAT.userData.shared=true; }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,FOREST_MAT); m.castShadow=true; m.receiveShadow=true; sceneAdd(m); t.canopy=m;
  }
  yield;
  // --- jednotlivé stromy (raz za hru; pridajú sa aj do kolízií) ---
  if(!t.fspots){
    const sp=[];
    for(let j=0;j<N;j++) for(let i=0;i<N;i++){
      const k=K(i,j); if(!k) continue;
      const n= k==='scrub'||k==='heath'? 1 : 2;
      for(let q=0;q<n;q++){
        const x=t.x0+(i+rnd())*C, z=t.z0+(j+rnd())*C;
        const nr=nearestRoad(x,z); if(nr && nr.d<nr.seg.hw+2) continue;
        if(typeof waterInStream==='function' && waterInStream(x,z)) continue;   // v koryte potoka by strom visel
        const type= k==='scrub'||k==='heath'? (rnd()<.75?'bush':'leaf') : k==='orchard'? 'fruit' : (rnd()<.2?'conifer':'leaf');
        const s= type==='bush'? .8+rnd()*.6 : type==='fruit'? .9+rnd()*.3 : 1.05+rnd()*.45;
        const r= type==='bush'? 0 : .3;
        sp.push({ x, z, type, s, r, rot:rnd()*6.28, sy:.92+rnd()*.22,
          col: type==='conifer'? [.3+rnd()*.06,.38,.2+rnd()*.07] : type==='bush'? [.25+rnd()*.07,.4,.28+rnd()*.08] : [.24+rnd()*.08,.42+rnd()*.1,.25+rnd()*.1] });
      }
    }
    t.fspots=sp;
    if(WORLD.treeGrid) for(const s of sp) if(s.r) WORLD.treeGrid.add(s.x,s.z,s);
  }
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
