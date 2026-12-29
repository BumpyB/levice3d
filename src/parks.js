'use strict';
// Levice 3D – vybavenie mestských parkov: lavičky, koše, nízke lampy, záhony, ihriská, cvičisko, kríky, vyššia tráva a lúčne kvety
/* Z OpenStreetMap: hranice parkov, cestičky, kruhový záhon okolo sochy (1490290484), záhon pri LEVA BERENCZ (1491046683), ihriská (7896728629 „Páv“,
   2992823795), cvičisko (13672108712) a všetky lavičky a koše v parčíku 222380278. Odhad: lavičky, koše a lampy inde (popri skutočných cestičkách),
   tvar náradia na ihriskách, druhy kvetov, kríky. Jazierko, altánok a ryba sú v park.js. */
const PKA={ P:null, paths:[], bench:[], bin:[], lamp:[], bush:[], cells:[], t:0 };
const PKA_IDS={ 109089084:1, 295552480:1, 270449485:1, 309271495:2, 295552475:2, 222380278:3, 222380335:2 };      // 1 = Mestský park, 2 = menšia zeleň, 3 = parčík so zmapovanými lavičkami
const PKA_BED=[{ x:288.3, z:90.1, r0:1.1, r:1.85 },{ x:348.8, z:-340.2, r0:.9, r:1.9 }];                       // v strede stojí socha alebo tabuľa
const PKA_PLAY=[{ x:155.2, z:117, r:6 },{ x:73.8, z:-523, r:7 }], PKA_FIT={ x:336.9, z:142.9, r:5 };
const PKA_BENCH=[[643.4,153.2],[628.7,140.1],[644.7,161.2],[635.5,172.5],[628,182.6],[623,189.4],[610.9,186.4],[615.3,199.2],[605,190.1],[605.9,205.1],[593.1,200.4],[599.7,202.6]];
const PKA_BIN=[[642.4,152.1],[645.4,160.1],[636.3,171.4],[625.7,185.5],[615.9,198.4],[604.3,190.4],[594.3,200.8],[601,203]];

/* ---------- rozmiestnenie (pred stromami, lampami a chodníkmi) ---------- */
function pkaPark(x, z){ for(const p of PKA.P) if(x>p.bb[0] && x<p.bb[1] && z>p.bb[2] && z<p.bb[3] && pointInPoly(x,z,p.pts)) return p; return null; }
function pkaPathD(x, z, skip){ let d=1e9; for(const F of PKA.paths){ if(F===skip) continue; for(let i=1;i<F.pts.length;i++){ const a=F.pts[i-1], b=F.pts[i]; d=Math.min(d,pointSegDist(x,z,a.x,a.z,b.x,b.z)-F.hw); } } return d; }
function pkaFree(x, z, r){      // voľná tráva: nie voda, dom, cesta, ihrisko ani záhon
  for(const k of [[0,0],[r,0],[-r,0],[0,r],[0,-r]]) if(inBuilding(x+k[0],z+k[1]) || prkIn(x+k[0],z+k[1])) return false; if(cpkBusy(x,z,r) || prkDeckY(x,z)!==null || onCarriageway(x,z,r+.3)) return false; if(PRK.pond && prkEdge(x,z)<1.6+r) return false;
  return ![...PKA_PLAY,PKA_FIT,...PKA_BED].some(c=>Math.hypot(c.x-x,c.z-z)<c.r+r) && Math.hypot(PRK_FISH.x-x,PRK_FISH.z-z)>9+r;
}
function pkaPrepare(){
  PKA.P=WORLD.parks.filter(p=>PKA_IDS[p.id]).map(p=>({ pts:p.pts, bb:bboxOf(p,0), t:PKA_IDS[p.id] }));
  for(const r of window.LEVICE_FOOTWAYS||[]){ if(r[0]!==0 && r[0]!==6) continue; const pts=[{ x:r[2]/10, z:r[3]/10 }]; let x=r[2], z=r[3]; for(let i=4;i<r.length;i+=2){ x+=r[i]; z+=r[i+1]; pts.push({ x:x/10, z:z/10 }); }
    const m=pts[pts.length>>1], n=pts.length>1? { x:(pts[0].x+pts[1].x)/2, z:(pts[0].z+pts[1].z)/2 } : m, p=pkaPark(m.x,m.z)||pkaPark(n.x,n.z); if(p) PKA.paths.push({ pts, hw:ST_FW_HW[r[0]], t:p.t, foot:r[0]===0 }); }
  const far=(L,x,z,d)=>L.every(q=>Math.hypot(q.x-x,q.z-z)>d), R=artRnd(411);
  const put=(F,s,step,side,off,fn)=>{ let k=0; walkPolyline(F.pts,step,s,(x,z,dx,dz)=>{ const sd=side*(k++%2? -1 : 1), o=(F.hw+off)*sd, X=x-dz*o, Z=z+dx*o; if(pkaPark(X,Z) && pkaFree(X,Z,.7) && pkaPathD(X,Z,F)>.35) fn(X,Z,x,z,dx,dz); }); };
  for(const F of PKA.paths){ if(!F.foot || F.t===3) continue;
    put(F,7,24,1,.75,(X,Z,x,z,dx,dz)=>{ if(!far(PKA.bench,X,Z,15)) return; PKA.bench.push({ x:X, z:Z, rot:Math.atan2(x-X,z-Z) }); const b=PKA.bench.length, bx=X+dx*1.5, bz=Z+dz*1.5; if(b%2 && pkaFree(bx,bz,.3)) PKA.bin.push({ x:bx, z:bz }); });
    put(F,14,27,-1,.55,(X,Z,x,z)=>{ if(!far(PKA.lamp,X,Z,20) || !far(PKA.bench,X,Z,2)) return; const l=Math.hypot(x-X,z-Z)||1; PKA.lamp.push({ x:X, z:Z, ax:(x-X)/l, az:(z-Z)/l, rx:x, rz:z, low:true }); });
    if(F.t===1) put(F,19,38,1,2.6,(X,Z)=>{ if(!far(PKA.bush,X,Z,9) || !far(PKA.bench,X,Z,3)) return; for(let i=0,n=3+(R()*3|0);i<n;i++){ const x=X+(R()-.5)*3.2, z=Z+(R()-.5)*3.2; if(pkaFree(x,z,.7) && pkaPathD(x,z)>.7) PKA.bush.push({ x, z, k:.45+R()*.45, c:R()*3|0 }); } }); }
  for(const [x,z] of PKA_BENCH){ let b=null, bd=1e9; for(const F of PKA.paths) for(let i=1;i<F.pts.length;i++){ const a=F.pts[i-1], c=F.pts[i], q=segClosest(x,z,a.x,a.z,c.x,c.z); if(q.d<bd){ bd=q.d; b=q; } } PKA.bench.push({ x, z, rot:b? Math.atan2(b.x-x,b.z-z) : 0 }); }      // čelom k najbližšej cestičke
  for(const [x,z] of PKA_BIN) PKA.bin.push({ x, z });
  for(const q of PKA.bench) treesClearNear(q.x,q.z,1.5); for(const q of PKA.lamp) treesClearNear(q.x,q.z,1); for(const c of [...PKA_PLAY,PKA_FIT]) treesClearNear(c.x,c.z,c.r-.5); for(const c of PKA_BED) treesClearNear(c.x,c.z,c.r+.3);
}
function pkaLamps(){ return PKA.lamp; }
// cestičky parku pre chodcov (peds.js)
function pkaWalks(){ return PKA.paths.filter(F=>F.foot).map(F=>F.pts).concat(cpkWalks(),pkyWalks()); }

/* ---------- ihriská a cvičisko ---------- */
function pkaTube(G, a, b, r, m){ const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), l=A.distanceTo(B), o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,l,8),m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.sub(A).normalize()); o.castShadow=true; G.add(o); return o; }
function pkaBox(G, w, h, d, x, y, z, m, rx){ const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x,y,z); if(rx) o.rotation.x=rx; o.castShadow=o.receiveShadow=true; G.add(o); return o; }
function pkaGroup(x, z, rot){ const G=new THREE.Group(); G.position.set(x,groundH(x,z)+.04,z); G.rotation.y=rot; scene.add(G); return G; }
function pkaPlayBuild(c, k, M){
  const pad=sqrBuf(); sqrRing(pad,c,0,c.r,.05,1.6); sqrFlat(pad,zimPatch(sqrGroundMat(null,0xcdb98a,1),'G'),3); const at=(a,d)=>[c.x+Math.cos(a)*d,c.z+Math.sin(a)*d]; let id=-9950-k*10; const solid=(x,z,rot,hx,hz)=>sqrSolid(sqrRect(x,z,rot,hx,hz),1.5,id--);
  { const [x,z]=at(.4+k,c.r*.5), G=pkaGroup(x,z,.9+k); for(const s of [-1.7,1.7]) for(const d of [-.75,.75]) pkaTube(G,[s,0,d],[s,2.3,0],.05,M.red); pkaTube(G,[-1.8,2.3,0],[1.8,2.3,0],.05,M.red);      // dvojitá hojdačka
    for(const s of [-.75,.75]){ for(const q of [-.22,.22]) pkaTube(G,[s+q,.5,0],[s+q,2.28,0],.012,M.dark); pkaBox(G,.5,.05,.2,s,.48,0,M.dark); } solid(x,z,.9+k,1.8,.5); }
  { const [x,z]=at(2.5+k,c.r*.48), G=pkaGroup(x,z,-.5+k); for(const a of [-.6,.6]) for(const b of [-.6,.6]) pkaTube(G,[a,0,b],[a,2.5,b],.06,M.wood); pkaBox(G,1.3,.08,1.3,0,1.25,0,M.wood); for(const a of [-.62,.62]) pkaBox(G,.05,.5,1.2,a,1.6,0,M.yel);      // vežička so šmykľavkou
    for(const s of [-1,1]) pkaBox(G,.08,1,1.75,s*.42,2.72,0,M.blue).rotation.z=s*.95; const L=2.5; pkaBox(G,.6,.05,L,0,.72,1.68,M.yel,.5); for(const s of [-.32,.32]) pkaBox(G,.05,.2,L,s,.8,1.68,M.red,.5); for(let i=0;i<4;i++) pkaBox(G,.7,.05,.1,0,.25+i*.28,-.72-(3-i)*.12,M.wood); solid(x,z,-.5+k,.75,.8); }
  { const [x,z]=at(4.5+k,c.r*.55); const G=pkaGroup(x,z,.3); for(const s of [-1,1]){ pkaBox(G,2.2,.28,.16,0,.14,s*1.02,M.wood); pkaBox(G,.16,.28,2.2,s*1.02,.14,0,M.wood); } pkaBox(G,1.9,.12,1.9,0,.08,0,M.sand); }      // pieskovisko
  { const [x,z]=at(5.7+k,c.r*.55), G=pkaGroup(x,z,2); pkaTube(G,[0,0,0],[0,.4,0],.1,M.dark); pkaBox(G,.22,.4,.8,0,.62,0,M.blue); pkaBox(G,.18,.35,.25,0,.95,.35,M.blue); pkaTube(G,[-.28,.85,.2],[.28,.85,.2],.025,M.red); }      // hojdadlo na pružine
}
function pkaFitBuild(M){
  const c=PKA_FIT, pad=sqrBuf(); sqrRing(pad,c,0,c.r,.05,1.6); sqrFlat(pad,zimPatch(sqrGroundMat(null,0x6b6f70,1),'G'),3); const G=pkaGroup(c.x,c.z,.5);
  [[-2.4,2.4],[-1,2.1],[.4,2.6]].forEach(([x,h])=>pkaTube(G,[x,0,-1.4],[x,h,-1.4],.05,M.dark)); pkaTube(G,[-2.4,2.05,-1.4],[-1,2.05,-1.4],.025,M.yel); pkaTube(G,[-1,2.05,-1.4],[.4,2.35,-1.4],.025,M.yel);      // hrazdy
  for(const z of [.7,1.3]){ for(const x of [-2,-.4]) pkaTube(G,[x,0,z],[x,1.25,z],.04,M.dark); pkaTube(G,[-2.2,1.25,z],[-.2,1.25,z],.03,M.yel); }                                                                      // bradlá
  pkaBox(G,.4,.06,1.7,2.2,.55,.2,M.wood,.28); for(const z of [-.4,.8]) pkaTube(G,[2.2,0,z],[2.2,.55-(z-.2)*.28,z],.045,M.dark);                                                                                    // šikmá lavica
  sqrSolid(sqrRect(c.x,c.z,.5,2.5,1.5),1.5,-9990);
}

/* ---------- zeleň ---------- */
// trs: niekoľko stebiel z päty; col = farba dolu a hore
function pkaTuft(n, h, sp, lo, hi, head){
  const P=[], C=[], N=[], r=artRnd(n*31+7), v=(x,y,z,c)=>{ P.push(x,y,z); C.push(...c); N.push(0,1,0); };
  for(let i=0;i<n;i++){ const a=i/n*6.283+r(), H=h*(.65+r()*.5), R=sp*(.4+r()*.8), x=Math.cos(a)*R, z=Math.sin(a)*R, c=Math.cos(a+1.57)*.018, s=Math.sin(a+1.57)*.018, bx=x*.25, bz=z*.25; v(bx-c,0,bz-s,lo); v(bx+c,0,bz+s,lo); v(x,H,z,hi);
    if(head) for(let k=0;k<3;k++){ const p=k*2.094, q=p+2.094; v(x,H-.01,z,head[1]); v(x+Math.cos(p)*.05,H+.015,z+Math.sin(p)*.05,head[0]); v(x+Math.cos(q)*.05,H+.015,z+Math.sin(q)*.05,head[0]); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); return g;
}
function pkaScatter(W, geo, mat, L, cell){      // L = [x, z, mierka]; po bunkách, aby sa kreslilo len okolie kamery
  const B=new Map(), M=new THREE.Matrix4(), q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), v=new THREE.Vector3(), s=new THREE.Vector3(); for(const p of L){ const k=Math.floor(p[0]/cell)+'_'+Math.floor(p[1]/cell); let a=B.get(k); if(!a) B.set(k,a=[]); a.push(p); }
  for(const a of B.values()){ const I=new THREE.InstancedMesh(geo,mat,a.length); let cx=0, cz=0; a.forEach(([x,z,k],i)=>{ cx+=x/a.length; cz+=z/a.length; M.compose(v.set(x,groundH(x,z)+.01,z),q.setFromAxisAngle(up,x*7+z*3),s.set(k,k,k)); I.setMatrixAt(i,M); }); I.receiveShadow=true; I.userData.noBatch=true; I.visible=false; imCullOn(I); W.add(I); PKA.cells.push({ I, x:cx, z:cz }); }
}
function pkaGreenBuild(){
  const r=artRnd(907), W=new THREE.Group(), m=new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }), dens=IS_TOUCH? .12 : .9, T=[], F=[[],[],[]]; W.userData.noBatch=true; scene.add(W);
  for(const p of PKA.P){ const n=Math.abs(polyArea(p.pts))*dens|0, b=p.bb; for(let i=0;i<n;i++){ const x=b[0]+r()*(b[1]-b[0]), z=b[2]+r()*(b[3]-b[2]); if(!pointInPoly(x,z,p.pts) || !pkaFree(x,z,.15) || pkaPathD(x,z)<.15) continue;
      const patch=Math.sin(x*.11+1)*Math.cos(z*.13)+Math.sin((x+z)*.05); if(patch>.35 && r()<.4) F[r()*3|0].push([x,z,.8+r()*.5]); else T.push([x,z,.7+r()*.7]); } }      // kvety v škvrnách, nie rovnomerne
  const lo=[.24,.40,.15], hi=[.50,.68,.30]; pkaScatter(W,pkaTuft(IS_TOUCH? 5 : 8,.2,.13,lo,hi),m,T,36);
  [[[.95,.95,.92],[.93,.76,.2]],[[.96,.8,.16],[.9,.62,.1]],[[.62,.48,.8],[.45,.3,.62]]].forEach((h,k)=>pkaScatter(W,pkaTuft(4,.2,.12,lo,hi,h),m,F[k],36));      // sedmokrásky, púpavy, fialky
  // záhony: letničky v sústredných kruhoch
  const H=[[[.85,.12,.14],[.95,.7,.1]],[[.96,.78,.14],[.8,.4,.05]],[[.93,.93,.9],[.9,.75,.2]]], Q=[[],[],[]]; for(const c of PKA_BED){ let k=0; for(let d=c.r0+.12;d<c.r-.1;d+=.24,k++) for(let a=0,n=Math.round(d*6.283/.24);a<n;a++){ const t=a/n*6.283; Q[k%3].push([c.x+Math.cos(t)*d,c.z+Math.sin(t)*d,1.35+r()*.4]); } }
  H.forEach((h,k)=>pkaScatter(W,pkaTuft(7,.22,.12,[.1,.26,.09],[.22,.44,.16],h),m,Q[k],36));
}
function pkaBuild(){
  const M={ conc:vmMat('pkaC',0xb9b6ae), wood:vmMat('pkaW',0x8c5f38), dark:vmMat('pkaD',0x34383a), red:vmMat('pkaR',0xb8392e), yel:vmMat('pkaY',0xe0b030), blue:vmMat('pkaB',0x2f6aa8), sand:vmMat('pkaS',0xd9c698) };
  PKA.bench.forEach((q,i)=>{ sqrBench(q.x,q.z,q.rot,M); sqrSolid(sqrRect(q.x,q.z,q.rot,1,.3),.9,-9800-i); }); for(const q of PKA.bin) sqrBin(q.x,q.z,M);
  PKA_PLAY.forEach((c,k)=>pkaPlayBuild(c,k,M)); pkaFitBuild(M);
  for(const c of PKA_BED){ const s=sqrBuf(); sqrRing(s,c,c.r0,c.r,.05,1); sqrFlat(s,zimPatch(sqrGroundMat(null,0x4f382a,1),'G'),3); const n=28; for(let i=0;i<n;i++){ const a=(i+.5)/n*6.283; sqrBox(.12,.2,c.r*6.283/n+.03,c.x+Math.cos(a)*c.r,groundH(c.x,c.z)+.1,c.z+Math.sin(a)*c.r,-a,M.conc); } }
  const g=new THREE.IcosahedronGeometry(1,1), p=g.attributes.position; for(let i=0;i<p.count;i++){ const k=1+.12*Math.sin(p.getX(i)*9+p.getZ(i)*7)+.08*Math.sin(p.getY(i)*11); p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k); } g.computeVertexNormals(); const G=[0x3f6b2c,0x54803a,0x6a8b34].map((c,i)=>vmMat('pkaG'+i,c,{ flatShading:true }));
  for(const b of PKA.bush){ const o=new THREE.Mesh(g,G[b.c]); o.position.set(b.x,groundH(b.x,b.z)+b.k*.55,b.z); o.scale.set(b.k*1.15,b.k*.85,b.k*1.15); o.rotation.y=b.x*5; o.castShadow=o.receiveShadow=true; scene.add(o); }
  pkaGreenBuild(); console.log('Parky: '+PKA.bench.length+' lavičiek, '+PKA.bin.length+' košov, '+PKA.lamp.length+' lámp, '+PKA.bush.length+' kríkov, trávy '+PKA.cells.reduce((s,c)=>s+c.I.count,0));
}
// tráva a kvety len v okolí kamery a nie v zime
function pkaUpdate(dt){ PKA.t-=dt; if(PKA.t>0 || !PKA.cells.length) return; PKA.t=.25; const c=camera.position, R=IS_TOUCH? 45 : 90; for(const q of PKA.cells) q.I.visible=!ZIM.on && Math.hypot(q.x-c.x,q.z-c.z)<R; }
