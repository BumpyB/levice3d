'use strict';
// Levice 3D – zaparkované autá na parkoviskách z OSM (státia počíta stParkTile v streets.js do t.bays)
/* Tvary sú zjednodušené modely áut hry (data/parked.js, tools/parked_cars.js). Všetky autá jedného modelu kreslí jeden InstancedMesh (blízke) a druhý,
   hrubší (vzdialené), takže celé parkovisko stojí najviac 8 volaní kreslenia. PKD_LIVE áut najbližšie k hráčovi je zároveň v TRAFFIC.cars (C.park, C.pkd) s vlastnou
   sieťou: dajú sa do nich naraziť, strieľať aj nastúpiť. Pri krádeži dostane auto plný model (pkdTake). Obsadenie státí je náhodné, ale pre dané miesto
   vždy rovnaké (odhad, nie skutočné autá). Scény a vozidlá príbehu si miesto okolo seba uvoľnia cez pkdClear. */
const PKD_NEAR=70, PKD_LIVE=12, PKD_LIVE_R=26, PKD_CAP=[60,170];      // m: podrobný tvar a tieň; najviac skutočných prekážok a ako ďaleko; miesta v InstancedMesh (blízke, vzdialené)
const PKD_PICK=[['felicia',.42],['p307',.72],['e46',.94],['m5',1]];    // podiely modelov (súčtovo)
const PKD_COLORS=[0xf2f2ee,0xa9adb2,0x1b1c1f,0x4a4f55,0xc9ccd0,0x1d3f8a,0xb5161b,0x6a1f2b,0x3c6f9e,0x2a5a35,0x8d9299,0xd8d4c4];
const PKD={ ok:false, M:{}, cars:new Map(), live:[], shown:[], keep:[], hurt:[], det:{}, gen:0, x:1e9, z:1e9, px:1e9, pz:1e9, lx:1e9, lz:1e9, built:-1, t:0, more:false, draw:false, off:true };
const _pkM=new THREE.Matrix4(), _pkE=new THREE.Euler(0,0,0,'YXZ'), _pkQ=new THREE.Quaternion(), _pkP=new THREE.Vector3(), _pkS=new THREE.Vector3(1,1,1), _pkC=new THREE.Color();

/* ---------- tvary ---------- */
// karoséria z dát a kolesá; aPnt = 1 na laku, −1 na gume (matná)
function pkdGeo(D, lod){
  const L=D.lod[lod], dec=(k,T)=>new T(b64ToBytes(L[k])), P=Array.from(dec('pos',Int16Array),v=>v/1000), N=Array.from(dec('nor',Int8Array),v=>v/127), q=dec('col',Uint8Array), I=Array.from(dec('idx',Uint16Array)), C=[], A=[], n=lod? 8 : 20;
  for(let i=0;i<L.nv;i++){ C.push(q[i*4]/255,q[i*4+1]/255,q[i*4+2]/255); A.push(q[i*4+3]>127? 1 : 0); }
  const put=(x,y,z,nx,ny,nz,c)=>{ P.push(x,y,z); N.push(nx,ny,nz); C.push(c,c,c); A.push(c<.09? -1 : 0); return P.length/3-1; };
  for(const [x,y,z,r,w] of D.wheels){ const s=Math.sign(x), xo=x+s*w/2, xi=x-s*w/2, ring=(r0,r1,x0,x1,col)=>{ for(let i=0;i<n;i++){ const a=i/n*Math.PI*2, b=(i+1)/n*Math.PI*2, c=typeof col==='function'? col(i) : col, tr= x0!==x1, v=[[a,r0,x0],[b,r0,x0],[b,r1,x1],[a,r1,x1]].map(([g,R,X])=>put(X,y+Math.cos(g)*R,z+Math.sin(g)*R,tr? 0 : s,tr? Math.cos(g) : 0,tr? Math.sin(g) : 0,c)); if(s>0) I.push(v[0],v[2],v[1],v[0],v[3],v[2]); else I.push(v[0],v[1],v[2],v[0],v[2],v[3]); } };
    ring(r,r,xi,xo,.035); ring(r,r*.7,xo,xo,.05); if(lod){ ring(r*.7,0,xo,xo,.42); continue; }
    ring(r*.7,r*.62,xo-s*.012,xo-s*.012,.6); ring(r*.62,r*.2,xo-s*.022,xo-s*.022,i=>i%4<2? .56 : .07); ring(r*.2,0,xo-s*.008,xo-s*.008,.5); }      // disk: ráfik, päť lúčov, stred
  const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); G.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); G.setAttribute('aPnt',new THREE.Float32BufferAttribute(A,1)); G.setIndex(I); G.userData.shared=true; G.computeBoundingSphere(); return G;
}
// tvar s farbou laku priamo vo vrcholoch – pre auto s vlastnou sieťou (vrak si ho potom môže stmaviť)
function pkdTint(M, hex){
  let G=M.tint.get(hex); if(G) return G; const g=M.geo[0], c=g.attributes.color.array, a=g.attributes.aPnt.array, o=new Float32Array(c); _pkC.setHex(hex);
  for(let i=0;i<a.length;i++) if(a[i]>0){ o[i*3]*=_pkC.r; o[i*3+1]*=_pkC.g; o[i*3+2]*=_pkC.b; }
  G=new THREE.BufferGeometry(); G.setAttribute('position',g.attributes.position); G.setAttribute('normal',g.attributes.normal); G.setAttribute('color',new THREE.BufferAttribute(o,3)); G.setAttribute('aPnt',g.attributes.aPnt); G.setIndex(g.index); G.boundingSphere=g.boundingSphere; G.userData.shared=true; M.tint.set(hex,G); return G;
}
function pkdInit(){
  const P=PKD, L=window.LEVICE_PARKED; if(!L || !WORLD || !CAR.env) return false;
  const mat=()=>{ const m=new THREE.MeshStandardMaterial({ vertexColors:true, side:THREE.DoubleSide, roughness:.4, metalness:.15, envMap:CAR.env, envMapIntensity:.7 }); m.userData.shared=true; return m; };
  const patch=(m,im)=>{ m.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aPnt; varying float vRub;').replace('#include <color_vertex>','vRub=max(0.,-aPnt); vColor=color;'+(im? '\n#ifdef USE_INSTANCING_COLOR\nvColor=mix(color,color*instanceColor,max(0.,aPnt));\n#endif' : ''));
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vRub;').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,1.,vRub);').replace('#include <metalnessmap_fragment>','float metalnessFactor=metalness*(1.-vRub);'); }; m.customProgramCacheKey=()=>'pkd'+im; return m; };
  P.mat=patch(mat(),0); P.imat=patch(mat(),1); zimPatch(P.mat,'C'); zimPatch(P.imat,'C');      // hromadné kreslenie farbí lak farbou kópie, sklá a plasty nie
  for(const D of L){ const M=P.M[D.key]={ D, geo:[pkdGeo(D,0),pkdGeo(D,1)], tint:new Map(), im:[] };
    for(let k=0;k<2;k++){ const I=new THREE.InstancedMesh(M.geo[k],P.imat,PKD_CAP[k]); I.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(PKD_CAP[k]*3),3); I.name='zaparkované autá'; I.frustumCulled=false; I.castShadow=k===0; I.receiveShadow=true; I.count=0; I.visible=false; scene.add(I); M.im.push(I); } }
  return P.ok=true;
}

// okná ako samostatná tabuľa tesne pred karosériou – ukáže sa až rozbitá (damage.js). Sklo = najväčšia nelakovaná farba nad pásom dverí; strechu (vodorovné plochy)
// vynechá a každú stranu posunie von zvlášť, inak by sa okná pri tmavej streche spojili do jedného
function pkdPane(G){
  const p=G.attributes.position, c=G.attributes.color, a=G.attributes.aPnt, I=G.index, P=[], N=[], T=[], S=new Map(), A=new THREE.Vector3(), B=new THREE.Vector3(), C=new THREE.Vector3();
  for(let i=0;i<I.count;i+=3){ const t=[0,1,2].map(k=>I.getX(i+k)); if(a.getX(t[0])!==0) continue; A.fromBufferAttribute(p,t[0]); B.fromBufferAttribute(p,t[1]).sub(A); C.fromBufferAttribute(p,t[2]).sub(A); if(A.y+(B.y+C.y)/3<.8) continue;
    B.cross(C); const l=B.length(); if(l<1e-7) continue; const k=[c.getX(t[0]),c.getY(t[0]),c.getZ(t[0])].map(v=>Math.round(v*255)).join(), n=[B.x/l,B.y/l,B.z/l]; S.set(k,(S.get(k)||0)+l); T.push({ t, k, n }); }
  const best=[...S].sort((x,y)=>y[1]-x[1])[0];
  for(const { t, k, n } of T){ if(k!==best[0] || Math.abs(n[1])>.93) continue; const cx=(p.getX(t[0])+p.getX(t[1])+p.getX(t[2]))/3, cz=(p.getZ(t[0])+p.getZ(t[1])+p.getZ(t[2]))/3, sd=Math.abs(n[0])>Math.abs(n[2]), ox=sd? Math.sign(cx)*.009 : 0, oz=sd? 0 : Math.sign(cz)*.009, f=n[0]*ox+n[2]*oz<0? -1 : 1;
    for(const i of t){ P.push(p.getX(i)+ox,p.getY(i)+(sd? 0 : .006),p.getZ(i)+oz); N.push(n[0]*f,n[1]*f,n[2]*f); } }
  const R=new THREE.BufferGeometry(); R.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); R.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); R.computeBoundingSphere(); R.userData.shared=true; return R;
}

/* ---------- jedno auto ---------- */
class PkdCar{
  constructor(id, key, hex){ const D=PKD.M[key].D; Object.assign(this,{ pkd:true, id, key, hex, park:true, fixed:true, active:true, mass:key==='felicia'? .8 : 1, hl:D.hl, hw:D.hw, wr:D.wheels[0][3], wl:{ wx:Math.abs(D.wheels[0][0]), wz:[D.wheels[0][2],D.wheels[2][2]], wr:D.wheels[0][3] },
    wheels:[], steer:[], paint:null, tail:null, head:null, x:0, z:0, y:0, h:0, v:0, s:0, kn:null, flat:null, pts:null, shockT:0, crashV:0, steerA:0, tx:0, tz:0, live:false, gone:false, mv:false, hurt:false, npcK:'pkd'+id, m:new Float32Array(16), _g:null }); }
  get g(){ if(!this._g){ const g=this._g=new THREE.Group(), o=new THREE.Mesh(pkdTint(PKD.M[this.key],this.hex),PKD.mat); o.castShadow=o.receiveShadow=true; g.add(o); const M=PKD.M[this.key]; dmgPane(g,M.pane||(M.pane=pkdPane(M.geo[0])),0x131820); dmgMark(g,'s',true); g.userData.dmgWh=M.D.wheels.map(([x,y,z,r])=>[z,y,r*r*1.03,x]); pkdPose(this); } return this._g; }      // vlastná sieť vznikne, až keď ju niekto potrebuje
  set g(v){ this._g=v; }
}
function pkdRnd(x, z, k){ const s=Math.sin(Math.round(x*2)*12.9898+Math.round(z*2)*78.233+k*37.719)*43758.5453; return s-Math.floor(s); }
// prekáža na státí niečo (múr, lampa, strom, garáž, miesto príbehu)?
function pkdFree(x, z, h, hl, hw){
  const fx=Math.cos(h), fz=Math.sin(h), L=hl+.3, W=hw+.3, box=(px,pz)=>Math.abs((px-x)*fx+(pz-z)*fz)<L && Math.abs(-(px-x)*fz+(pz-z)*fx)<W;
  for(const K of PKD.keep) if(Math.hypot(K.x-x,K.z-z)<K.r+hl) return false; for(const S of SAFE_SPOTS) if(Math.hypot(S[0]-x,S[1]-z)<11) return false;
  const B=new Set(); for(const k of [-1,0,1]) WORLD.bldGrid.query(x+fx*L*k,z+fz*L*k,[]).forEach(b=>B.add(b));
  for(const b of B){ if(b.ghost || b.canopy || !b.pts || Math.hypot(b.cx-x,b.cz-z)>(b.rad||0)+L+1) continue; for(const p of b.pts) if(box(p.x,p.z)) return false; if(b.cx!==undefined && box(b.cx,b.cz)) return false;
    for(const a of [-1,0,1]) for(const c of [-1,0,1]) if(pointInPoly(x+fx*L*a-fz*W*c,z+fz*L*a+fx*W*c,b.pts)) return false; }
  if(WORLD.treeGrid) for(const k of [-1,0,1]) for(const t of WORLD.treeGrid.query(x+fx*L*k,z+fz*L*k,[])) if(box(t.x,t.z)) return false;
  return true;
}
// výška a sklon podľa terénu pod kolesami; vráti false na príliš šikmom mieste
function pkdGround(C){
  const fx=Math.cos(C.h), fz=Math.sin(C.h), W=C.wl, H=(f,s)=>{ const x=C.x+fx*f-fz*s, z=C.z+fz*f+fx*s; return surfaceH(x,z,groundH(x,z)).h; }, a=H(W.wz[0],0), b=H(W.wz[1],0), l=H(0,-W.wx), r=H(0,W.wx);
  C.y=(a+b)/2+ROAD_Y; C.tx=-Math.atan2(a-b,W.wz[0]-W.wz[1]); C.tz=Math.atan2(l-r,2*W.wx); return Math.abs(C.tx)<.13 && Math.abs(C.tz)<.13 && Math.abs((a+b)/2-(l+r)/2)<.25;
}
// matica do InstancedMesh; prestrelená pneumatika: roh klesne na disk (ako v updateTraffic)
function pkdPose(C){
  const f=C.flat, W=C.wl, d=f? f.map(v=>-v*.11) : null; _pkE.set(C.tx-(d? Math.atan2((d[0]+d[1]-d[2]-d[3])/2,W.wz[0]-W.wz[1]) : 0),Math.PI/2-C.h,C.tz+(d? Math.atan2((d[0]+d[2]-d[1]-d[3])/2,2*W.wx) : 0));
  _pkP.set(C.x,C.y+(d? (d[0]+d[1]+d[2]+d[3])/4 : 0),C.z); _pkM.compose(_pkP,_pkQ.setFromEuler(_pkE),_pkS).toArray(C.m); if(C._g && C.wheels.length===0){ C._g.position.copy(_pkP); C._g.rotation.copy(_pkE); }
}
// auto pre státie b = { x, z, nx, nz (od okraja do uličky), d (obsadenosť parkoviska) }; null = státie je prázdne
function pkdMake(b){
  const id=Math.round(b.x*2)+'_'+Math.round(b.z*2), old=PKD.cars.get(id); if(old) return old; if(pkdRnd(b.x,b.z,1)>b.d) return null;
  const u=pkdRnd(b.x,b.z,2), key=PKD_PICK.find(p=>u<p[1])[0], hex=PKD_COLORS[pkdRnd(b.x,b.z,3)*PKD_COLORS.length|0], C=new PkdCar(id,key,hex), side=(pkdRnd(b.x,b.z,4)-.5)*.34, deep=(pkdRnd(b.x,b.z,5)-.5)*.3, out=pkdRnd(b.x,b.z,6)<.3? 1 : -1;      // väčšina stojí predkom k okraju
  C.x=b.x+b.nx*deep-b.nz*side; C.z=b.z+b.nz*deep+b.nx*side; C.h=Math.atan2(b.nz*out,b.nx*out)+(pkdRnd(b.x,b.z,7)-.5)*.07;
  if(!pkdGround(C) || !pkdFree(C.x,C.z,C.h,C.hl,C.hw)) return null; pkdPose(C); PKD.cars.set(id,C); return C;
}

/* ---------- výber a kreslenie ---------- */
function pkdR(){ return IS_TOUCH? 190 : qual().shadow? 380 : 240; }
// autá v okolí x, z; nové státia sa overujú po kúskoch, aby prejazd okolo veľkého parkoviska nesekol
function pkdGather(x, z){
  const P=PKD, R=pkdR(), L=P.shown; L.length=0; P.x=x; P.z=z; P.built=TILES.built; P.more=false; P.draw=true; let n=0;
  tilesInRect(x-R-160,x+R+160,z-R-160,z+R+160,t=>{ if(t.state!==2 || !t.bays) return; for(const b of t.bays){ if(Math.hypot(b.x-x,b.z-z)>R) continue; if(b.gen!==P.gen){ if(n>70){ P.more=true; continue; } b.gen=P.gen; b.C=pkdMake(b); if(b.C) n++; } const C=b.C; if(C && !C.gone) L.push(C); } });
}
function pkdDraw(x, z){
  const P=PKD; P.draw=false; P.px=x; P.pz=z; for(const k in P.M) for(const I of P.M[k].im) I.count=0;
  for(const C of P.hurt){ const on=C.live || P.shown.includes(C), g=C.g; if(on===(g.parent===scene)) continue; if(on) scene.add(g); else scene.remove(g); }
  for(const C of P.shown){ if(C.live || C.gone || C.hurt) continue; const k=Math.hypot(C.x-x,C.z-z)<PKD_NEAR? 0 : 1, I=P.M[C.key].im[k]; if(I.count>=PKD_CAP[k]) continue; I.instanceMatrix.array.set(C.m,I.count*16); _pkC.setHex(C.hex).toArray(I.instanceColor.array,I.count*3); I.count++; }
  for(const k in P.M) for(const I of P.M[k].im){ I.visible=I.count>0; if(!I.count) continue; I.instanceMatrix.updateRange.count=I.count*16; I.instanceMatrix.needsUpdate=true; I.instanceColor.updateRange.count=I.count*3; I.instanceColor.needsUpdate=true; }
}
function pkdOn(C){ C.live=true; PKD.live.push(C); TRAFFIC.cars.push(C); scene.add(C.g); C.g.visible=true; pkdPose(C); PKD.draw=true; }
function pkdOff(C){ C.live=false; for(const L of [PKD.live,TRAFFIC.cars]){ const i=L.indexOf(C); if(i>=0) L.splice(i,1); } if(C._g && C._g.parent && (!C.hurt || C.gone)) C._g.parent.remove(C._g); PKD.draw=true; }
// nabúrané auto: ďalej sa kreslí vlastnou sieťou, nie hromadne; pri mnohých sa najstaršie mimo dosahu vráti do pôvodného stavu
function pkdHurt(C){ const H=PKD.hurt; if(C.hurt) return; C.hurt=true; H.push(C); PKD.draw=true; if(H.length>(IS_TOUCH? 6 : 16)){ const o=H.find(c=>!c.live && c!==C); if(o) pkdHeal(o); } }
function pkdHeal(C){ const i=PKD.hurt.indexOf(C); if(i>=0) PKD.hurt.splice(i,1); C.hurt=false; if(C._g){ if(!C.live && C._g.parent) C._g.parent.remove(C._g); dmgRepair(C._g); } PKD.draw=true; }
// najbližšie autá sú skutočné prekážky
function pkdLive(x, z){
  const P=PKD, W=[]; P.lx=x; P.lz=z; for(const C of P.shown){ if(C.gone) continue; const d=Math.hypot(C.x-x,C.z-z)-(C.live? 3 : 0); if(d<PKD_LIVE_R) W.push([d,C]); }
  W.sort((a,b)=>a[0]-b[0]); const S=new Set(W.slice(0,PKD_LIVE).map(q=>q[1])); for(const C of P.live.slice()) if(!S.has(C) && !C.kn) pkdOff(C); for(const C of S) if(!C.live) pkdOn(C);
}
function pkdHide(){ const P=PKD; if(P.off) return; P.off=true; for(const C of P.live.slice()) pkdOff(C); for(const C of P.hurt) scene.remove(C.g); for(const k in P.M) for(const I of P.M[k].im) I.visible=false; P.x=1e9; }
// každú snímku (main.js, dev.js) pred updateTraffic
function pkdStep(dt){
  const P=PKD; if(!P.ok && (!TRAFFIC.ok && state!=='dev' || !pkdInit())) return; const cine=state==='cine', c= cine || state==='dev'? camera.position : car, x=c.x, z=c.z, up=JET.on? car.y-groundH(car.x,car.z) : 0;
  if(HIST.on || typeof SAT!=='undefined' && SAT.on || up>450){ pkdHide(); return; }
  if(P.off){ P.off=false; P.x=1e9; } const on=Math.max(0,Math.min(1,(DN.N-.25)/.4)); P.mat.envMapIntensity=P.imat.envMapIntensity=.7*(1-.8*on);
  if(Math.hypot(car.x-P.cx,car.z-P.cz)>25 && state!=='dev') pkdClear(car.x,car.z,5.5); P.cx=car.x; P.cz=car.z;      // hráč sa práve objavil inde (štart, misia, návrat z menu)
  for(const C of P.live){ if(C.kn) C.mv=true; else if(C.mv===true){ C.mv=1; const h=C.h; pkdGround(C); C.h=h; } if(C.mv) pkdPose(C); }
  if(P.more || P.built!==TILES.built || Math.hypot(x-P.x,z-P.z)>14) pkdGather(x,z);
  if((P.t-=dt)<=0 || Math.hypot(car.x-P.lx,car.z-P.lz)>2){ P.t=.3; if(state==='dev' || JET.on || car.y-groundH(car.x,car.z)>25){ for(const C of P.live.slice()) pkdOff(C); } else pkdLive(car.x,car.z); }
  if(P.draw || Math.hypot(x-P.px,z-P.pz)>8) pkdDraw(x,z);
}

/* ---------- háčiky ostatných modulov ---------- */
// miesto pre scénu, vozidlo misie alebo hráča: autá do r metrov zmiznú a už sa tam neobjavia (do návratu do menu)
function pkdClear(x, z, r){
  const P=PKD; if(!P.ok || Math.abs(x)>5e4 || P.keep.some(K=>Math.hypot(K.x-x,K.z-z)+r<=K.r+.5)) return; P.keep.push({ x, z, r });
  for(const C of P.cars.values()) if(!C.gone && !C.mv && Math.hypot(C.x-x,C.z-z)<r+C.hl) pkdGone(C);
}
function pkdGone(C){ if(C.gone) return; C.gone=true; C.active=false; C.kn=null; if(C.live) pkdOff(C); if(C.hurt) pkdHeal(C); FOOT.hits.delete(C); PKD.draw=true; }      // zničené, ukradnuté alebo odpratané
function pkdReset(){ const P=PKD; if(!P.ok) return; for(const C of P.live.slice()) pkdOff(C); for(const C of P.hurt.slice()) pkdHeal(C); P.cars.clear(); P.keep.length=0; P.gen++; P.x=1e9; }      // návrat do menu: parkoviská ako na začiatku
// skutočné autá pre strely a výbuchy aj ďalej, než siahajú prekážky (jet-lock.js jetVehBoxes)
function pkdBoxes(out){ if(!PKD.off) for(const C of PKD.shown) if(!C.live && !C.gone) out.push({ kind:'traffic', o:C, x:C.x, z:C.z, y:C.y, h:C.h, hl:C.hl, hw:C.hw, ht:1.5 }); }
// krádež (onfoot.js): plný model podľa druhu a farby; vráti základ jazdných vlastností
function pkdTake(C){
  const key=CAR_MODELS[C.key] && CAR_MODELS[C.key].kit? C.key : 'felicia', L=PKD.det[key]||(PKD.det[key]=[]); let D=L.find(d=>!d.used); if(!D){ D=stoCarKit(key); L.push(D); } D.used=true; dmgRepair(D.g); if(C.hurt) dmgCopy(C._g,D.g,C.h); C.det=D; pkdGone(C);
  Object.assign(C,{ g:D.g, body:D.body, wheels:D.wheels, steer:D.steer, paint:D.paint, tail:D.tail, head:D.head, wr:D.wr, hl:D.hl, hw:D.hw, wl:null }); if(D.paint && D.paint.color) D.paint.color.setHex(C.hex); D.g.visible=true; return CAR_MODELS[key];
}
function pkdFreed(C){ C.jacked=false; C.active=false; if(C.det){ C.det.used=false; C.det.g.visible=false; C.det=null; } }      // opustené ďaleko alebo zničené: státie ostane prázdne
