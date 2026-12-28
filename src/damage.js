'use strict';
// Levice 3D – poškodenie vozidiel: po náraze sa preliačia plechy a vysypú okná na strane nárazu (hráč, premávka, polícia, súperi, stroje, zaparkované autá)
/* Sklo je sieť s materiálom „glass“. Pri prvom náraze sa rozdelí na okná, okno na drobné trojuholníky a stred vypadne; pri ráme ostanú zubaté zvyšky.
   Nie je na to nový shader (jeho preklad by pri náraze seknutím zastavil hru). Rozbitý tvar sa počíta raz pre každý model a kombináciu strán a potom ho
   zdieľajú všetky kópie, preto sa neuvoľňuje.
   Modely skladané z hranolov (Hummer, Phantom, autobus, kamión, traktor, kombajn, záchranári, zaparkované) označí dmgMark: druh plechu DMG_K a uzly, ktoré
   sa neohýbajú (kolesá, prihrabovač). Okná namaľované v textúre majú pred sebou skrytú tabuľu skla (dmgPanes), ukáže sa až rozbitá.
   BMX, BVP, vlaky a lietadlá škody nemajú. */
const DMG_V=7;                                                       // m/s – zmena rýchlosti auta, pri ktorej okná prasknú (múr ~17 km/h, stojace auto ~37 km/h)
const DMG_DV=4;                                                      // m/s – od tejto zmeny rýchlosti sa preliači plech (múr ~10 km/h)
const DMG_F=1, DMG_B=2, DMG_L=4, DMG_R=8;                            // strany: predok, zadok, ľavá, pravá
const DMG={ geo:new WeakMap(), px:null, pz:0, g:null, im:null, sh:[], next:0, dark:null, dent:new WeakMap(), box:new WeakMap(), fine:new WeakMap(), pos:new WeakMap(), log:new WeakMap(), pane:new Map(), off:null, mute:false };
// druh plechu: cy, sy = stred a rozptyl priehlbiny na výšku; y1–y2 = kde k strope doznieva; up = odkiaľ sa dvíha kapota; b0–b1 = pás, z ktorého sa berie obrys; e, n = najdlhšia hrana a počet delení; L, r = hĺbka a šírka
const DMG_K={ s:{ cy:.6, sy:.3, y1:.85, y2:1.2, up:.62, b0:.35, b1:.8, e:.16, n:4, L:.5, r:.6 },
  m:{ cy:.8, sy:.45, y1:1.1, y2:1.5, up:.95, b0:.4, b1:1.1, e:.18, n:5, L:.5, r:.65 },
  b:{ cy:1.15, sy:.9, y1:1.7, y2:2.8, up:99, b0:.4, b1:2.4, e:.3, n:6, L:.65, r:.8 },
  t:{ cy:1.3, sy:.9, y1:1.8, y2:2.9, up:99, b0:.4, b1:2.4, e:.5, n:5, L:.65, r:.95 } };      // náves: dlhé rovné steny, hrubšie delenie
const _dmA=new THREE.Vector3(), _dmB=new THREE.Vector3(), _dmC=new THREE.Vector3(), _dmD=new THREE.Vector3(), _dmM=new THREE.Matrix4(), _dmN=new THREE.Matrix4(), _dmQ=new THREE.Quaternion(), _dmE=new THREE.Euler();

function dmgInit(){
  if(DMG.im) return;
  DMG.dark=new THREE.MeshLambertMaterial({ color:0x0b0c0e, side:THREE.DoubleSide }); DMG.dark.name='dmgDark'; DMG.dark.userData.shared=true;   // vnútro auta za nepriehľadným sklom
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.4,0,.5,-.3,0,-.1,.6,0],3)); g.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));
  const N=IS_TOUCH? 40 : 110, im=DMG.im=new THREE.InstancedMesh(g,new THREE.MeshLambertMaterial({ color:0xb4c8cc, side:THREE.DoubleSide }),N);
  im.name='črepiny'; im.frustumCulled=false; im.count=0; scene.add(im);   // stále viditeľná s počtom 0: shader sa pripraví už pri štarte
  for(let i=0;i<N;i++) DMG.sh.push({ t:0, x:0, y:0, z:0, vx:0, vy:0, vz:0, a:0, b:0, w:0, s:.04, gy:0 });
}

/* ---------- označenie modelov ---------- */
// k = druh plechu z DMG_K; self = celý model je jeden celok (inak je karoséria prvé dieťa); skip = uzly, ktoré sa neohýbajú
function dmgMark(g, k, self, skip){ g.userData.dmgK=k; if(self) g.userData.dmgSelf=true; for(const o of skip||[]) if(o) o.userData.noDmg=true; }
// čo sa na vozidle ohýba: L = [sieť, matica do súradníc rámu F]; null = vozidlo bez škôd
function dmgRig(root){
  const c=root && root.children[0]; if(!c) return null; const F=root.userData.dmgSelf || c.isMesh? root : c, L=[]; let k=root.userData.dmgK, ok=!!k;
  F.updateWorldMatrix(true,true); const I=new THREE.Matrix4().copy(F.matrixWorld).invert();
  const walk=o=>{ const U=o.userData; if(U.noDmg || U.dmgPane && !o.visible) return; if(U.dmgK){ k=U.dmgK; ok=true; }
    if(o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position){ const m=Array.isArray(o.material)? o.material[0] : o.material; if(m && !m.isShaderMaterial && m.blending!==THREE.AdditiveBlending){ if(m.name==='glass') ok=true; L.push([o,new THREE.Matrix4().multiplyMatrices(I,o.matrixWorld)]); } }
    for(const q of o.children) walk(q); };
  walk(F); return ok && L.length? { F, L, K:DMG_K[k||'s'], own:!!k, y0:F===root? 0 : F.position.y } : null;      // hranaté modely bez značky by sa len skrútili
}
function dmgPaneMat(hex){ let m=DMG.pane.get(hex); if(!m){ m=new THREE.MeshLambertMaterial({ color:hex, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }); m.name='glass'; m.userData.shared=true; DMG.pane.set(hex,m); } return m; }
// skryté tabule pred namaľovanými oknami; Q = vypuklé mnohouholníky z bodov [x,y,z], jedno volanie = jedna strana auta
function dmgPaneGeo(Q){
  const P=[], N=[]; for(const q of Q){ _dmA.fromArray(q[0]); _dmB.fromArray(q[1]).sub(_dmA); _dmC.fromArray(q[2]).sub(_dmA); _dmB.cross(_dmC).normalize(); if(_dmB.x*q[0][0]+_dmB.z*q[0][2]<0) _dmB.negate();
    for(let i=1;i<q.length-1;i++) for(const v of [q[0],q[i],q[i+1]]){ P.push(...v); N.push(_dmB.x,_dmB.y,_dmB.z); } }
  const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); G.computeBoundingSphere(); G.userData.shared=true; return G;
}
function dmgPane(par, G, hex){ const o=new THREE.Mesh(G,dmgPaneMat(hex)); o.visible=false; o.userData.dmgPane=true; par.add(o); return o; }

/* ---------- rozbité sklo ---------- */
// sieť skla → okná: trojuholníky, strana auta a obvod (voľné hrany; pri hrubom skle ostré hrany medzi plochou a bokom)
function dmgWindows(o, root){
  const G=o.geometry, p=G.attributes.position, q=G.attributes.normal, ix=G.index, n=ix? ix.count : p.count, up=[], key=new Map(), id=[], V=[], N=[];
  for(let q=o.parent;q && q!==root;q=q.parent) if(q.userData.dmgK){ root=q; break; }      // hrateľný traktor je v súprave posunutý: predok a zadok sa ráta od stredu modelu
  o.updateWorldMatrix(true,false); root.updateWorldMatrix(true,false); _dmM.copy(root.matrixWorld).invert().multiply(o.matrixWorld);   // do súradníc auta: +z predok, +x ľavá strana
  const find=i=>{ while(up[i]!==i) i=up[i]=up[up[i]]; return i; };
  for(let i=0;i<p.count;i++){ const v=[p.getX(i),p.getY(i),p.getZ(i)], k=v.map(a=>Math.round(a*2000)).join(); let j=key.get(k); if(j===undefined){ j=up.length; up.push(j); key.set(k,j); } id.push(j); V.push(v);
    _dmA.set(q? q.getX(i) : 0,q? q.getY(i) : 1,q? q.getZ(i) : 0).normalize(); N.push([_dmA.x,_dmA.y,_dmA.z]); }
  const T=[]; for(let i=0;i<n;i+=3){ const t=[0,1,2].map(k=>ix? ix.getX(i+k) : i+k), a=id[t[0]], b=id[t[1]], c=id[t[2]]; if(a===b||b===c||a===c) continue; T.push(t); up[find(a)]=find(b); up[find(b)]=find(c); }
  const W=new Map(), dup=new Set();
  for(const t of T){ const r=find(id[t[0]]); let w=W.get(r); if(!w) W.set(r,w={ T:[], E:new Map(), A:0, nx:0, ny:0, nz:0, cx:0, cz:0 }); w.T.push(t);
    _dmA.fromArray(V[t[0]]).applyMatrix4(_dmM); _dmB.fromArray(V[t[1]]).applyMatrix4(_dmM); _dmC.fromArray(V[t[2]]).applyMatrix4(_dmM); const mx=(_dmA.x+_dmB.x+_dmC.x)/3, mz=(_dmA.z+_dmB.z+_dmC.z)/3;
    _dmB.sub(_dmA); _dmC.sub(_dmA); _dmB.cross(_dmC); const A=_dmB.length()/2; w.A+=A; w.nx+=Math.abs(_dmB.x)/2; w.ny+=Math.abs(_dmB.y)/2; w.nz+=Math.abs(_dmB.z)/2; w.cx+=mx*A; w.cz+=mz*A; const fn=[_dmB.x/(2*A||1),_dmB.y/(2*A||1),_dmB.z/(2*A||1)];
    const dk=t.map(i=>id[i]).sort((a,b)=>a-b).join('_'); if(dup.has(dk)) continue; dup.add(dk);      // sklo kreslené z oboch strán má každý trojuholník dvakrát – okraj by sa nenašiel
    for(const [a,b] of [[0,1],[1,2],[2,0]]){ const i=id[t[a]], j=id[t[b]], k=i<j? i+'_'+j : j+'_'+i; const e=w.E.get(k); if(!e) w.E.set(k,[V[t[a]],V[t[b]],fn,true]); else e[3]=Math.abs(e[2][0]*fn[0]+e[2][1]*fn[1]+e[2][2]*fn[2])<.6; } }
  const L=[]; for(const w of W.values()){ w.E=[...w.E.values()].filter(e=>e[3]); w.zone= w.A<.05 || w.ny>.93*w.A? 0 : w.nx>w.nz? (w.cx>0? DMG_L : DMG_R) : (w.cz>0? DMG_F : DMG_B); L.push(w); }   // zrkadlá a strešné okno ostanú celé
  return { L, V, N, all:L.reduce((a,w)=>a|w.zone,0), masks:new Map() };
}
function dmgRnd(x, y, z){ const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453; return s-Math.floor(s); }
// tvar skla s vysypanými oknami na stranách mask; skupina 1 = tmavé vnútro na mieste vypadnutého skla (len nepriehľadné sklo)
function dmgGeo(D, src, mask, solid){
  const got=D.masks.get(mask); if(got) return got;
  const P=[], Q=[], hole=[], at=[], put=(O,v)=>{ for(const a of v) O.push(a); };
  const edgeD=(w,x,y,z)=>{ let m=1e9; for(const [a,b] of w.E){ const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], l=dx*dx+dy*dy+dz*dz||1, t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/l)), d=(a[0]+dx*t-x)**2+(a[1]+dy*t-y)**2+(a[2]+dz*t-z)**2; if(d<m) m=d; } return Math.sqrt(m); };
  const cut=(w,a,b,c,na,nb,nc,dep)=>{     // delenie najdlhšej hrany, kým nie je črepina malá
    const l=[[a,b],[b,c],[c,a]].map(([u,v])=>(u[0]-v[0])**2+(u[1]-v[1])**2+(u[2]-v[2])**2), k=l[0]>=l[1]&&l[0]>=l[2]? 0 : l[1]>=l[2]? 1 : 2;
    if(l[k]>.0064 && dep<16){ const X=[a,b,c], Y=[na,nb,nc], i=k, j=(k+1)%3, m=(k+2)%3, f=.35+.3*dmgRnd(X[i][0]+X[j][0],X[i][1]+X[j][1],X[i][2]+X[j][2]), s=X[i][0]+X[i][1]*3+X[i][2]*7<X[j][0]+X[j][1]*3+X[j][2]*7? f : 1-f, mid=(u,v)=>u.map((q,e)=>q+(v[e]-q)*s), h=mid(X[i],X[j]), nh=mid(Y[i],Y[j]);
      cut(w,X[i],h,X[m],Y[i],nh,Y[m],dep+1); cut(w,h,X[j],X[m],nh,Y[j],Y[m],dep+1); return; }
    const x=(a[0]+b[0]+c[0])/3, y=(a[1]+b[1]+c[1])/3, z=(a[2]+b[2]+c[2])/3, r=dmgRnd(Math.floor(x*8),Math.floor(y*8),Math.floor(z*8));
    if(edgeD(w,x,y,z)<.014+.11*r*r*r+.03*dmgRnd(x,y,z)**2){ put(P,a); put(P,b); put(P,c); put(Q,na); put(Q,nb); put(Q,nc); }      // zvyšok pri ráme, miestami väčší zub
    else { hole.push(a,b,c); at.push([x,y,z,w.zone]); } };
  for(const w of D.L) for(const t of w.T){ const v=t.map(i=>D.V[i]), m=t.map(i=>D.N[i]); if(w.zone&mask) cut(w,v[0],v[1],v[2],m[0],m[1],m[2],0); else for(let k=0;k<3;k++){ put(P,v[k]); put(Q,m[k]); } }
  const G=new THREE.BufferGeometry(), n0=P.length/3; if(solid) for(const v of hole){ put(P,v); Q.push(0,1,0); }
  G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3)); if(solid){ G.addGroup(0,n0,0); G.addGroup(n0,P.length/3-n0,1); }
  G.boundingSphere=src.boundingSphere? src.boundingSphere.clone() : null; if(!G.boundingSphere) G.computeBoundingSphere();
  G.userData.shared=true; DMG.geo.set(G,{ src, mask, at }); D.masks.set(mask,G); return G;
}
// vysype okná auta root na stranách mask; vráti true, ak niektoré predtým ešte držalo
function dmgBreak(root, mask, vx, vz, gy){
  let any=false; const L=[];
  root.traverse(o=>{ if(!o.isMesh) return; const m=Array.isArray(o.material)? o.material[0] : o.material; if(m && m.name==='glass') L.push(o); });
  for(const o of L){
    dmgFlat(o); const B=DMG.geo.get(o.geometry), src=B && B.src || o.geometry, m0=B && B.src? B.mask : 0; let D=B && B.src? DMG.geo.get(src) : B; if(!D) DMG.geo.set(src,D=dmgWindows(o,root));
    const m1=(m0|mask)&D.all; if(m1===m0) continue;
    const g=Array.isArray(o.material)? o.material[0] : o.material, solid=!g.transparent; o.geometry=dmgGeo(D,src,m1,solid); if(solid) o.material=[g,DMG.dark]; if(o.userData.dmgPane) o.visible=true;
    any=true; dmgShards(o,root,DMG.geo.get(o.geometry).at.filter(a=>a[3]&m1&~m0),vx,vz,gy);
  }
  return any;
}
function dmgRepair(root){
  if(!root) return; DMG.dent.delete(root); DMG.log.delete(root);
  root.traverse(o=>{ if(!o.isMesh) return; dmgFlat(o); if(o.userData.dmgPane) o.visible=false; const B=DMG.geo.get(o.geometry); if(B && B.src){ o.geometry=B.src; if(Array.isArray(o.material)) o.material=o.material[0]; } });
}

/* ---------- preliačené plechy ---------- */
// geometria bez preliačenia (celá alebo s vysypanými oknami)
function dmgBase(g){ const E=DMG.geo.get(g); return E && E.base? E.base : g; }
// vráti sieti nepreliačenú geometriu; uvoľní ju len vlastník, kópie (vrak) ju môžu ešte kresliť
function dmgFlat(o){ const E=DMG.geo.get(o.geometry); if(E && E.base){ if(E.o===o) o.geometry.dispose(); o.geometry=E.base; } }
// obrys karosérie vo výške nárazníka v súradniciach rámu; bez zrkadiel, tie sú vyššie
function dmgBox(R){
  let b=DMG.box.get(R.F); if(b) return b; const K=R.K; b={ x:.6, f:1.5, b:-1.5 };
  for(const [o,M] of R.L){ const X=dmgCoords(R.own? dmgFine(dmgBase(o.geometry),M,K) : dmgBase(o.geometry),M,R.y0,!R.own); for(let i=0;i<X.length;i+=3){ const y=X[i+1]; if(y<K.b0 || y>K.b1) continue; b.x=Math.max(b.x,Math.abs(X[i])); b.f=Math.max(b.f,X[i+2]); b.b=Math.min(b.b,X[i+2]); } }
  DMG.box.set(R.F,b); return b;
}
// kde je plech naozaj: najvzdialenejší bod v smere nárazu pri danom mieste (kapota traktora je užšia ako blatníky); null = nič tam nie je
function dmgFace(R, x, z, nx, nz){
  const K=R.K; let s=-1e9; for(const [o,M] of R.L){ const X=dmgCoords(dmgFine(dmgBase(o.geometry),M,K),M,R.y0); for(let i=0;i<X.length;i+=3){ if(X[i+1]<K.b0 || X[i+1]>K.b1) continue; const t=(X[i]-x)*nz-(X[i+2]-z)*nx; if(t>.5 || t<-.5) continue; const q=X[i]*nx+X[i+2]*nz; if(q>s) s=q; } }
  return s>-1e8? s : null;
}
// posun bodu (x, y nad zemou, z) od všetkých preliačení: plech ide dovnútra, najviac na povrchu, a pri kapote sa zdvihne
function dmgField(S, x, y, z, out){
  let ox=0, oy=0, oz=0; const K=S.K;
  if(y>K.y2){ out.set(0,0,0); return; }
  const top=y>K.y1? 1-(y-K.y1)/(K.y2-K.y1) : 1;                                // k oknám a streche doznieva: rám okna musí ostať pri skle
  for(const d of S){ const u=Math.max(0,d.s-(x*d.nx+z*d.nz)); if(u>=d.L) continue; const t=(x-d.x)*d.nz-(z-d.z)*d.nx, q=t*t/(d.r*d.r)+(y-K.cy)*(y-K.cy)/K.sy; if(q>4) continue;
    const e=(Math.exp(-q)-.0183)*top, k=1-u/d.L, w=1+.3*Math.sin(t*6+d.x*9+y*3)*Math.sin(y*7+t*2+d.z*5)+.05*Math.sin(t*13-y*9), a=d.D*e*k*k*w;      // vlny = pokrčený plech
    ox-=d.nx*a; oz-=d.nz*a; if(y>K.up) oy+=d.D*.55*e*Math.sin(Math.PI*u/d.L)**2*Math.min(1,(y-K.up)*5)*Math.abs(d.nz); }
  out.set(ox,oy,oz);
}
function dmgDent(root, f, l, v, pf, pl){
  const R=dmgRig(root); if(!R) return; const K=R.K, b=dmgBox(R), n=Math.hypot(f,l)||1, nx=l/n, nz=f/n, hl=nz>0? b.f : -b.b; let x, z;
  if(pf===undefined){ const t=Math.min(hl/(Math.abs(nz)||1e-6),b.x/(Math.abs(nx)||1e-6)); x=nx*t; z=nz*t; } else { x=Math.max(-b.x,Math.min(b.x,pl)); z=Math.max(b.b,Math.min(b.f,pf)); }
  if(R.own){ const s=dmgFace(R,x,z,nx,nz); if(s===null) return; const q=s-x*nx-z*nz; x+=nx*q; z+=nz*q; }
  const len=K.L+.5*Math.abs(nz), max=.36*len, D=Math.min(max,(v-2.5)*.024*(.55+.45*Math.abs(nz))); let S=DMG.dent.get(root); if(!S){ DMG.dent.set(root,S=[]); S.K=K; S.wh=root.userData.dmgWh||null; }
  const o=S.find(d=>Math.hypot(d.x-x,d.z-z)<.45 && d.nx*nx+d.nz*nz>.8);
  if(o) o.D=Math.min(max,Math.hypot(o.D,D)); else { if(S.length>=6) S.splice(S.reduce((m,d,i)=>d.D<S[m].D? i : m,0),1); S.push({ x, z, nx, nz, s:x*nx+z*nz, L:len, D, r:K.r+D }); }      // opakovaný náraz na to isté miesto len prehĺbi
  for(const [m,M] of R.L) dmgBend(m,M,S,R.y0);
}
// veľké rovné trojuholníky (zadok Felicie) sa nemajú kde ohnúť: hrany nad K.e sa rozpolia. Rozhoduje len dĺžka hrany, takže susedia sa delia rovnako a nevznikne škára
function dmgFine(G, M, K){
  const C=DMG.fine.get(G); if(C) return C; const lim=K.e*K.e, dm=K.n, p=G.attributes.position, ix=G.index, n=ix? ix.count : p.count, KA=Object.keys(G.attributes), A=KA.map(k=>G.attributes[k]), z=A.map(a=>a.itemSize), get=['getX','getY','getZ','getW'];
  const X=new Float64Array(p.count*3), V=[]; for(let i=0;i<p.count;i++){ _dmA.set(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(M); X[i*3]=_dmA.x; X[i*3+1]=_dmA.y; X[i*3+2]=_dmA.z; }
  const at=(i,c)=>i<p.count? X[i*3+c] : V[i-p.count].x[c], far=(a,b)=>(at(a,0)-at(b,0))**2+(at(a,1)-at(b,1))**2+(at(a,2)-at(b,2))**2>lim, val=(i,k,c)=>i<p.count? A[k][get[c]](i) : V[i-p.count].v[k][c], mids=new Map();
  const mid=(a,b)=>{ const k=a<b? a+'_'+b : b+'_'+a; let m=mids.get(k); if(m===undefined){ m=p.count+V.length; mids.set(k,m); V.push({ x:[0,1,2].map(c=>(at(a,c)+at(b,c))/2), v:A.map((_,q)=>Array.from({ length:z[q] },(_,c)=>(val(a,q,c)+val(b,q,c))/2)) }); } return m; };
  const I=[], GR=[], key=i=>at(i,0)*3.1+at(i,1)*7.7+at(i,2)*13.3, dd=(a,b)=>(at(a,0)-at(b,0))**2+(at(a,1)-at(b,1))**2+(at(a,2)-at(b,2))**2;
  // dve dlhé hrany (a-b, b-c): uhlopriečka podľa polohy bodov, nie podľa poradia – plech kreslený z oboch strán by sa inak delil rôzne a blikal
  const two=(a,b,c,o)=>{ const x=mid(a,b), y=mid(b,c), q=dd(a,y)-dd(x,c); cut(x,b,y,o); if(Math.abs(q)>1e-7? q<0 : key(a)<key(c)){ cut(a,x,y,o); cut(a,y,c,o); } else { cut(a,x,c,o); cut(x,y,c,o); } };
  const cut=(a,b,c,d)=>{ const e=d<dm && far(a,b), f=d<dm && far(b,c), g=d<dm && far(c,a); if(!e && !f && !g){ I.push(a,b,c); return; } const o=d+1;
    if(e&&f&&g){ const x=mid(a,b), y=mid(b,c), w=mid(c,a); cut(a,x,w,o); cut(x,b,y,o); cut(w,y,c,o); cut(x,y,w,o); }
    else if(e&&f) two(a,b,c,o); else if(f&&g) two(b,c,a,o); else if(g&&e) two(c,a,b,o);
    else if(e){ const x=mid(a,b); cut(a,x,c,o); cut(x,b,c,o); } else if(f){ const x=mid(b,c); cut(b,x,a,o); cut(x,c,a,o); } else { const x=mid(c,a); cut(c,x,b,o); cut(x,a,b,o); } };
  for(const g of G.groups.length? G.groups : [{ start:0, count:n, materialIndex:0 }]){ const i0=I.length, e=Math.min(n,g.start+g.count); for(let i=g.start;i<e;i+=3) if(ix) cut(ix.getX(i),ix.getX(i+1),ix.getX(i+2),0); else cut(i,i+1,i+2,0); GR.push([i0,I.length-i0,g.materialIndex]); }
  if(!V.length){ DMG.fine.set(G,G); return G; }
  const N=p.count+V.length, R=new THREE.BufferGeometry(); KA.forEach((k,q)=>{ const a=A[q], src=a.array, O=new Float32Array(N*z[q]), sc=a.normalized && !(src instanceof Float32Array)? 1/(src instanceof Int8Array? 127 : src instanceof Uint8Array? 255 : src instanceof Int16Array? 32767 : 65535) : 1; for(let i=0;i<N;i++) for(let c=0;c<z[q];c++) O[i*z[q]+c]=val(i,q,c)*sc; R.setAttribute(k,new THREE.BufferAttribute(O,z[q])); });
  R.setIndex(new THREE.BufferAttribute(N>65535? new Uint32Array(I) : new Uint16Array(I),1)); if(G.groups.length) for(const g of GR) R.addGroup(...g); DMG.fine.set(G,R); return R;
}
// siaha niektoré preliačenie k tejto sieti?
function dmgNear(G, M, S){ if(!G.boundingSphere) G.computeBoundingSphere(); _dmA.copy(G.boundingSphere.center).applyMatrix4(M); const r=G.boundingSphere.radius*M.getMaxScaleOnAxis(); return S.some(d=>d.s-(_dmA.x*d.nx+_dmA.z*d.nz)-r<d.L && Math.abs((_dmA.x-d.x)*d.nz-(_dmA.z-d.z)*d.nx)-r<2*d.r); }
// sieť s posunutými vrcholmi; normály podľa sklonu poľa posunov, inak by sa plech leskol ako rovný
// body siete v súradniciach rámu (y nad zemou); tá istá geometria môže byť na viacerých miestach (premávka a súprava hráča), preto sa overí aj matica
function dmgCoords(G, M, y0, tmp){
  const H=DMG.pos.get(G)||[], e=M.elements; for(const h of H) if(h.y0===y0 && h.e.every((v,i)=>Math.abs(v-e[i])<1e-4)) return h.X;
  const p=G.attributes.position, X=new Float32Array(p.count*3); for(let i=0;i<p.count;i++){ _dmA.set(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(M); X[i*3]=_dmA.x; X[i*3+1]=_dmA.y+y0; X[i*3+2]=_dmA.z; }
  if(!tmp){ if(H.length>3) H.shift(); H.push({ e:e.slice(), y0, X }); DMG.pos.set(G,H); } return X;
}
// výpočty spoločné pre model (delenie plechu, okná) už pri načítaní, inak by prvý náraz seknutím (~0,1 s) zastavil hru; na mobile až pri náraze kvôli pamäti
function dmgWarm(root){
  if(IS_TOUCH) return; const R=dmgRig(root); if(!R) return;
  dmgBox(R); for(const [o,M] of R.L){ dmgCoords(dmgFine(o.geometry,M,R.K),M,R.y0); if(o.material.name==='glass' && !DMG.geo.get(o.geometry)) DMG.geo.set(o.geometry,dmgWindows(o,root)); }
}
function dmgBend(o, M, S, y0){
  const old=DMG.geo.get(o.geometry), G0=dmgBase(o.geometry); if(!dmgNear(G0,M,S)){ if(old && old.base && old.o===o) o.geometry.dispose(); o.geometry=G0; return; }
  const G=dmgFine(G0,M,S.K), wh=S.wh, X=dmgCoords(G,M,y0), p=G.attributes.position, q=G.attributes.normal, N=p.count, I=new THREE.Matrix4().copy(M).invert(), nm=new THREE.Matrix3().getNormalMatrix(M), ni=new THREE.Matrix3().getNormalMatrix(I), e=.004, d=_dmB, g=_dmC; let P=null, Q=null;
  for(let i=0;i<N;i++){ const x=X[i*3], y=X[i*3+1], z=X[i*3+2]; if(wh && wh.some(w=>(z-w[0])**2+(y-w[1])**2<w[2] && Math.abs(x-w[3])<.25)) continue; dmgField(S,x,y,z,d); const dx=d.x, dy=d.y, dz=d.z; if(dx*dx+dy*dy+dz*dz<1e-7) continue;
    if(!P){ P=new Float32Array(N*3); if(p.array instanceof Float32Array && !p.isInterleavedBufferAttribute) P.set(p.array); else for(let k=0;k<N;k++){ P[k*3]=p.getX(k); P[k*3+1]=p.getY(k); P[k*3+2]=p.getZ(k); } if(q){ Q=new Float32Array(N*3); if(q.array instanceof Float32Array && !q.isInterleavedBufferAttribute) Q.set(q.array); else for(let k=0;k<N;k++){ _dmD.set(q.getX(k),q.getY(k),q.getZ(k)).normalize(); Q[k*3]=_dmD.x; Q[k*3+1]=_dmD.y; Q[k*3+2]=_dmD.z; } } }
    _dmA.set(x+dx,y-y0+dy,z+dz).applyMatrix4(I); P[i*3]=_dmA.x; P[i*3+1]=_dmA.y; P[i*3+2]=_dmA.z; if(!Q) continue;
    dmgField(S,x+e,y,z,d); const ax=1+(d.x-dx)/e, ay=(d.y-dy)/e, az=(d.z-dz)/e; dmgField(S,x,y+e,z,d); const bx=(d.x-dx)/e, by=1+(d.y-dy)/e, bz=(d.z-dz)/e; dmgField(S,x,y,z+e,d); const cx=(d.x-dx)/e, cy=(d.y-dy)/e, cz=1+(d.z-dz)/e;
    g.set(Q[i*3],Q[i*3+1],Q[i*3+2]).applyMatrix3(nm); const u=g.x, v=g.y, w=g.z;
    g.set((by*cz-bz*cy)*u+(cy*az-cz*ay)*v+(ay*bz-az*by)*w,(bz*cx-bx*cz)*u+(cz*ax-cx*az)*v+(az*bx-ax*bz)*w,(bx*cy-by*cx)*u+(cx*ay-cy*ax)*v+(ax*by-ay*bx)*w).applyMatrix3(ni).normalize(); Q[i*3]=g.x; Q[i*3+1]=g.y; Q[i*3+2]=g.z; }
  if(old && old.base && old.o===o) o.geometry.dispose(); if(!P){ o.geometry=G0; return; }
  const R=new THREE.BufferGeometry(), own=a=>a.isInterleavedBufferAttribute? a : new THREE.BufferAttribute(a.array,a.itemSize,a.normalized);      // vlastné atribúty nad tými istými dátami: dispose() nesmie zobrať buffery pôvodnému modelu
  for(const k in G.attributes) R.setAttribute(k, k==='position'? new THREE.BufferAttribute(P,3) : k==='normal'? new THREE.BufferAttribute(Q,3) : own(G.attributes[k])); if(G.index) R.setIndex(own(G.index)); for(const a of G.groups) R.addGroup(a.start,a.count,a.materialIndex);
  if(!G0.boundingSphere) G0.computeBoundingSphere(); R.boundingSphere=G0.boundingSphere.clone(); R.boundingSphere.radius+=.4; DMG.geo.set(R,{ base:G0, o }); o.geometry=R;
}

/* ---------- náraz ---------- */
// (dx, dz) = jednotkový smer od stredu auta k miestu nárazu, v = zmena jeho rýchlosti v m/s
// pf, pl = miesto dotyku od stredu auta dopredu a doľava (nepovinné, inak sa odhadne zo smeru)
function dmgHit(root, h, dx, dz, v, vx, vz, gy, pf, pl){
  if(!(v>=DMG_DV) || !root) return;
  const c=Math.cos(h), s=Math.sin(h), f=dx*c+dz*s, l=dx*s-dz*c, F=Math.abs(f), S=Math.abs(l); let m=0;
  if(F>=S || v*F>=DMG_V) m|= f>0? DMG_F : DMG_B;
  if(S>F || v*S>=DMG_V) m|= l>0? DMG_L : DMG_R;                       // šikmý silný náraz vysype dve strany
  if(!DMG.mute){ let H=DMG.log.get(root); if(!H) DMG.log.set(root,H=[]); if(H.length<8) H.push([f,l,v,pf,pl]); }
  if(v>=DMG_V && dmgBreak(root,m,vx,vz,gy) && !DMG.mute){ const d=Math.hypot(root.position.x-car.x,root.position.z-car.z); if(d<70) dmgSound(Math.min(1,v/18)*(1-d/90)); }
  dmgDent(root,f,l,v,pf,pl);
}
// škody z modelu a zopakuje na modeli b (hráč nastúpil do nabúraného vozidla a dostal jeho plný model); bez zvuku a črepín
function dmgCopy(a, b, h){
  const H=a && DMG.log.get(a); if(!H || !b || a===b) return; let z=0; b.traverse(o=>{ if(o!==b && o.userData.dmgSelf) z=o.position.z; });
  const c=Math.cos(h), s=Math.sin(h); DMG.mute=true; for(const [f,l,v,pf,pl] of H.slice()) dmgHit(b,h,f*c+l*s,f*s-l*c,v,0,0,0,pf===undefined? pf : pf+z,pl); DMG.mute=false; DMG.log.set(b,H.slice());
}
// náraz hráča do stroja: b = kváder { x, z, h }, (cx, cy) = miesto dotyku v ňom, g = model, ktorý sa poškodí
function dmgBody(b, g, cx, cy, wx, wz, v, gy){
  if(!g || !(v>=DMG_DV)) return; const c=Math.cos(b.h), s=Math.sin(b.h), X=b.x+c*cx-s*cy-g.position.x, Z=b.z+s*cx+c*cy-g.position.z; if(X*X+Z*Z>400) return;      // model je inde (opustené auto bez vlastného modelu)
  dmgHit(g,b.h,wx,wz,v,0,0,gy,X*c+Z*s,X*s-Z*c);
}
// NPC auto C po zrážke s hráčom: (wx, wz) = smer od neho k hráčovi
function dmgNpc(C, wx, wz, v, pf, pl){ if(C.pkd && !C.det && v>=DMG_DV) pkdHurt(C); dmgHit(C.g,C.h,wx,wz,v,C.kn? C.kn.vx : 0,C.kn? C.kn.vz : 0,C.y,pf,pl); }
// auto hráča: náraz sa pozná podľa skoku rýchlosti za snímku, preto platí pre budovy, stromy, vlaky aj políciu naraz.
// Presuny a zastavenia skriptom dávajú rýchlosť presne 0 – to nie je náraz.
function dmgOwn(dx, dz){ if(DMG.px!==null){ if(car.vx===0 && car.vz===0) DMG.px=DMG.pz=0; DMG.px+=dx; DMG.pz+=dz; } }      // tvrdý šmyk bokom uberie za snímku viac ako slabší náraz – neráta sa; presná 0 = auto zastavil skript (R, presun)
function dmgStep(dt){
  dmgShardStep(dt);
  const off=DMG.off, wall=DMG.wall||1; DMG.off=null; DMG.wall=1;
  if(state!=='drive' || JET.on || FOOT.on || CAR.light){ DMG.px=null; car.edge=false; return; }
  if(DMG.px!==null && DMG.g===carGroup && !car.edge && (car.vx!==0 || car.vz!==0)){
    const dx=car.vx-DMG.px, dz=car.vz-DMG.pz, u=Math.hypot(dx,dz), v=u*wall; if(v>=DMG_DV){ const c=Math.cos(car.h), s=Math.sin(car.h), R=CAR.colR||1.35, long=off!==null && (CAR.colOffs||[0]).length>1;      // dlhé vozidlo: priehlbina patrí tam, kde narazil jeho kruh
      dmgHit(carGroup,car.h,-dx/u,-dz/u,v,DMG.px,DMG.pz,car.y,long? off-(dx*c+dz*s)/u*R : undefined,long? -(dx*s-dz*c)/u*R : undefined); } }
  DMG.px=car.vx; DMG.pz=car.vz; DMG.g=carGroup; car.edge=false;
}

/* ---------- črepiny a zvuk ---------- */
function dmgShards(o, root, at, vx, vz, gy){
  if(!DMG.im || !at.length || DMG.mute) return; const n=Math.min(IS_TOUCH? 16 : 45,at.length), cx=root.position.x, cz=root.position.z;
  for(let i=0;i<n;i++){ const a=at[Math.random()*at.length|0], S=DMG.sh[DMG.next]; DMG.next=(DMG.next+1)%DMG.sh.length; _dmA.set(a[0],a[1],a[2]).applyMatrix4(o.matrixWorld);
    const ox=_dmA.x-cx, oz=_dmA.z-cz, l=Math.hypot(ox,oz)||1, k=.6+Math.random()*2.6; Object.assign(S,{ t:3+Math.random()*2, x:_dmA.x, y:_dmA.y, z:_dmA.z, vx:vx*(.35+Math.random()*.4)+ox/l*k+Math.random()-.5, vy:.5+Math.random()*2.2, vz:vz*(.35+Math.random()*.4)+oz/l*k+Math.random()-.5, a:Math.random()*6, b:Math.random()*6, w:6+Math.random()*14, s:.025+Math.random()*.05, gy:gy+.03 }); }
}
function dmgShardStep(dt){
  const im=DMG.im; if(!im || state==='paused') return; let n=0;
  for(const S of DMG.sh){ if(S.t<=0) continue; S.t-=dt; if(S.t<=0) continue;
    if(S.y>S.gy){ S.vy-=9.81*dt; S.x+=S.vx*dt; S.y+=S.vy*dt; S.z+=S.vz*dt; S.a+=S.w*dt; S.b+=S.w*.7*dt; if(S.y<=S.gy){ S.y=S.gy; S.a=Math.PI/2; } }      // dopadne a ostane ležať
    _dmQ.setFromEuler(_dmE.set(S.a,S.b,0,'YXZ')); im.setMatrixAt(n++,_dmN.compose(_dmA.set(S.x,S.y,S.z),_dmQ,_dmB.setScalar(S.s*Math.min(1,S.t*2)))); }
  if(n || im.count){ im.count=n; im.instanceMatrix.needsUpdate=true; }
}
// tresk skla: krátky šum vo výškach a cinkanie črepín
function dmgSound(k){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, t=c.currentTime, L=.5, b=c.createBuffer(1,c.sampleRate*L|0,c.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<d.length;i++){ const u=i/d.length; d[i]=(Math.random()*2-1)*(Math.pow(1-u,7)+(Math.random()<.004? .7 : 0)*Math.pow(1-u,2)); }
  const n=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); n.buffer=b; f.type='highpass'; f.frequency.value=2600; g.gain.value=.15+.35*k; n.connect(f); f.connect(g); g.connect(audio.master); n.start(t);
  for(let i=0;i<7;i++){ const o=c.createOscillator(), q=c.createGain(), s=t+.03+Math.random()*.4; o.type='sine'; o.frequency.value=2800+Math.random()*4200; q.gain.setValueAtTime(.0001,s); q.gain.linearRampToValueAtTime(.045*k,s+.004); q.gain.exponentialRampToValueAtTime(.0001,s+.09+Math.random()*.1); o.connect(q); q.connect(audio.master); o.start(s); o.stop(s+.22); }
}
