'use strict';
// Levice 3D – Park pri hrade (cpk*): lávka cez Podlužianku pri križovaní s Percom, jazierko s lávkou, chodníky, pódium, plot s bránou
/* Podklady: OpenStreetMap (lávka 155885706, mostík 288708231, zhybka Pereca 288708202, prepad 295552541, nový chodník 155885750, múr pri potoku 1378187242),
   ortofoto ZBGIS (kovová lávka s červenou dlažbou na oboch koncoch, stavidlo a betónové múry Pereca, kamenný zához na svahoch Podlužianky),
   terén DMR (jama historického jazierka) a správy mesta o obnove parku: jazierko, 20 m dlhá lávka, pódium, obnovený plot a brána na východnej strane, 533 kríkov, záhony.
   Odhad: hladina a presný obrys jazierka, smer a vzhľad jeho lávky, miesto a tvar pódia, vzhľad plotu, brány a zábradlí, poloha záhonov, prvky stavidla. */
const CPK_ID=270449485, CPK_C={ x:56.5, z:-464 };                                       // park a stred jamy jazierka
const CPK_IN=[-14.5,-460.1], CPK_OUT=[9.5,-449.8];                                      // vtok do zhybky a výtok z nej
const CPK_PATH=[[170.4,-498.7],[152,-491.6],[143.6,-486.5],[140.3,-484.5],[125.8,-480.7],[107.9,-477],[89.1,-471.2],[75.7,-472.6],[62.5,-480.2],[50.2,-486.9],[41.6,-483.9],[32.5,-475.8],[18.6,-465.5],[4.9,-456.1],[3,-449.2],[5,-440.8]];
const CPK_WALL=[[[9.4,-517],[9.2,-496],[8.1,-474.9],[3.2,-457.4],[-1.3,-445.6]],[[-4,-438.8],[-9.5,-425.5],[-11.7,-419.2],[-20,-397]]];
const CPK_STAGE={ x:112, z:-505, hx:4.5, hz:3, h:.55 }, CPK_GATE={ x:165.9, z:-497 };
const CPK_FENCE=[[142.6,-533.6],[164.9,-498.6]], CPK_FENCE2=[[166.9,-495.4],[168.8,-492.4]];
const CPK_BEDS=[[128.2,-485.4],[99,-479.6],[84.5,-467],[25,-465.2],[157.5,-498.3],[159.6,-489.6]];
const CPK={ decks:[], pond:null, bb:null, L:0, F:0 };

/* ---------- potoky (hneď po buildWorld, pred water.js) ---------- */
// Perec ide popod Podlužianku zhybkou: v mape je ten kúsok ako tok v tuneli, na povrchu vodu nemá
function cpkPatch(){
  const W=WORLD.waters, at=(p,x,z)=>Math.hypot(p.x-x,p.z-z)<1.5, P=a=>({ x:a[0], z:a[1] }), end=w=>w.pts[w.pts.length-1];
  const A=W.find(w=>w.name==='Perec' && at(end(w),-13.9,-459.8)), T=W.find(w=>w.name==='Perec' && at(w.pts[0],-13.9,-459.8)), B=W.find(w=>w.name==='Perec' && at(w.pts[0],4.9,-452)), S=W.find(w=>at(w.pts[0],-18.8,-461.8)), Q=W.find(w=>w.name==='Podlužianka' && w.pts.some(p=>at(p,3.7,-479.5)));
  if(!A || !T || !B || !Q) return; const k=A.pts.findIndex(p=>at(p,-68.1,-467.1)); if(k<1) return;
  W.splice(W.indexOf(T),1); if(S) W.splice(W.indexOf(S),1);
  A.pts=A.pts.slice(0,k+1); CPK.perec=[A.pts[k],P([-33.2,-467]),P([-26,-464.2]),P(CPK_IN)]; W.push({ pts:CPK.perec, kind:'canal', name:'Perec', hw:2.5, hr:2.9, butt:true });      // murovaný úsek pred zhybkou je užší
  B.pts[0]=P(CPK_OUT); B.butt=true; B.hw=2.6; B.hr=3.4;                                                                                                     // podľa ortofota užší, inak zasahuje do cyklochodníka pri Pokroku
  CPK.weir=[P([-18.3,-461.4]),P([-12.6,-450.4]),P([-8.2,-448.7])]; W.push({ pts:CPK.weir, kind:'stream', name:null, hw:.7, hr:1.05 });      // prepad z Pereca do Podlužianky
  Q.rip=p=>p.z>-463 && p.z<-431 && p.x>-25 && p.x<12;                                                                                       // kamenný zához svahov
  CPK.ok=true;
}
// po úpravách terénu: obrys jazierka po vrstevnici jamy, mostovky, chodníky
function cpkPrepare(){
  if(!CPK.ok) return; const C=CPK_C, N=56, pd=(x,z)=>{ let d=1e9; for(let i=1;i<CPK_PATH.length;i++) d=Math.min(d,pointSegDist(x,z,...CPK_PATH[i-1],...CPK_PATH[i])); return d; };
  let R=[]; for(let i=0;i<N;i++){ const a=i/N*6.28319, c=Math.cos(a), s=Math.sin(a); let r=6; while(r<17 && groundH(C.x+c*r,C.z+s*r)<4.02 && pd(C.x+c*(r+3),C.z+s*(r+3))>1.2) r+=.25; R.push(r); }
  for(let k=0;k<4;k++) R=R.map((r,i)=>(R[(i+N-1)%N]+2*r+R[(i+1)%N])/4);
  const P=R.map((r,i)=>({ x:C.x+Math.cos(i/N*6.28319)*r, z:C.z+Math.sin(i/N*6.28319)*r })); if(polyArea(P)<0) P.reverse();
  let x0=1e9, x1=-1e9, z0=1e9, z1=-1e9, m=1e9; for(const p of P){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); m=Math.min(m,groundH(p.x,p.z)); }
  CPK.pond=P; CPK.bb=[x0,x1,z0,z1]; CPK.L=m-.1; CPK.F=CPK.L-.9; const c=WATER_FLOW.lake, [wx,wz]=WATER_WIND, a={ pts:P, kind:'pond', name:null, own:true }; WORLD.waterAreas.push(a);
  WATER.recs.push({ a, y:()=>CPK.L, uv:(x,z)=>[wx*c, wz*c, (x-C.x)*wx+(z-C.z)*wz, (x-C.x)*wz-(z-C.z)*wx], sink:true, level:CPK.L });
  const g=(x,z)=>groundH(x,z), deck=(k,L,w,o)=>{ const X=L.map(p=>p[0]), Z=L.map(p=>p[2]); CPK.decks.push(Object.assign({ k, L, w, x0:Math.min(...X)-w, x1:Math.max(...X)+w, z0:Math.min(...Z)-w, z1:Math.max(...Z)+w },o)); };
  // lávka cez Podlužianku: rovná mostovka, k nej z oboch strán krátke dláždené nájazdy
  { const y=Math.max(g(-15.6,-446.9),g(-2.4,-442.1),g(0,-441.6)-.12,g(-18,-447)-.12)+.36; deck('podl',[[-20.6,g(-20.6,-447.2)+.09,-447.2],[-15.6,y,-446.9],[-2.4,y,-442.1],[2.6,g(2.6,-441.2)+.09,-441.2]],1.3,{ ramp:[0,2], v:'steel' }); }
  { const a=[-24.2,-459.3], b=[-21.6,-468.6]; deck('perec',[[a[0],g(...a)+.1,a[1]],[-23.6,g(-23.6,-461)+.3,-461],[-22.2,g(-22.2,-466.6)+.3,-466.6],[b[0],g(...b)+.1,b[1]]],2,{ v:'road' }); }
  // lávka cez jazierko: spája východný a západný koniec chodníka, ktorý vodu obchádza zo severu
  { const M=[56.5,-467.5], l=Math.hypot(43,6), u=[43/l,-6/l], go=s=>{ let t=0; while(t<24 && cpkIn(M[0]+u[0]*s*t,M[1]+u[1]*s*t)) t+=.1; t+=.7; return [M[0]+u[0]*s*t,M[1]+u[1]*s*t]; }, E=go(1), W=go(-1), y=Math.max(CPK.L+.45,g(...E),g(...W))+.06; CPK.span=Math.hypot(E[0]-W[0],E[1]-W[1]);
    const e2=[E[0]+u[0]*1.8,E[1]+u[1]*1.8], w2=[W[0]-u[0]*1.8,W[1]-u[1]*1.8]; deck('pond',[[w2[0],g(...w2)+.05,w2[1]],[W[0],y,W[1]],[E[0],y,E[1]],[e2[0],g(...e2)+.05,e2[1]]],1.1,{ v:'wood' });
    const F=window.LEVICE_FOOTWAYS||(window.LEVICE_FOOTWAYS=[]), add=L=>{ const r=[0,4]; let px=0, pz=0; for(const [x,z] of L){ const X=Math.round(x*10), Z=Math.round(z*10); r.push(X-px,Z-pz); px=X; pz=Z; } F.push(r); };
    add(CPK_PATH); add([[75.7,-472.6],e2]); add([w2,[31,-468.6],[24.5,-469.9]]); add([[109.5,-477.4],[110.6,-489],[111.8,-498]]); }
  { const S=CPK_STAGE; S.y=Math.max(...[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>g(S.x+i*S.hx,S.z+j*S.hz)))+S.h; const Q=sqrRect(S.x,S.z,0,S.hx,S.hz); if(polyArea(Q)<0) Q.reverse(); SURF_PADS.push({ pts:Q, y:S.y, cx:S.x, cz:S.z, x0:S.x-S.hx, x1:S.x+S.hx, z0:S.z-S.hz, z1:S.z+S.hz }); }
  for(const [x,z] of CPK_BEDS) PKA_BED.push({ x, z, r0:0, r:1.5 });
}
function cpkIn(x, z){ const b=CPK.bb; return !!b && x>b[0] && x<b[1] && z>b[2] && z<b[3] && pointInPoly(x,z,CPK.pond); }
function cpkEdge(x, z){ let d=1e9; const P=CPK.pond; for(let i=0,j=P.length-1;i<P.length;j=i++) d=Math.min(d,pointSegDist(x,z,P[j].x,P[j].z,P[i].x,P[i].z)); return d; }
function cpkDeckY(x, z, m){      // m = presah do strán
  for(const D of CPK.decks){ if(x<D.x0-1 || x>D.x1+1 || z<D.z0-1 || z>D.z1+1) continue; for(let i=1;i<D.L.length;i++){ const a=D.L[i-1], b=D.L[i], dx=b[0]-a[0], dz=b[2]-a[2], t=((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz); if(t<-.02 || t>1.02) continue; if(Math.hypot(a[0]+dx*t-x,a[2]+dz*t-z)<D.w+(m||0)) return a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,t)); } } return null;
}
// výška pre surfaceH (bridges.js): mostovka (kto je v koryte pod ňou, ostane dole) alebo dno jazierka; null = obyčajný terén
function cpkH(x, z, refY){
  if(!CPK.bb || x<-30 || x>90 || z<-490 || z>-435 || HIST.on) return null; const y=cpkDeckY(x,z); if(y!==null && (refY===undefined || refY>y-1.1)) return y;
  if(!cpkIn(x,z)) return null; const g=groundH(x,z), k=Math.min(1,cpkEdge(x,z)/3); return Math.min(g,g+(CPK.F-g)*k);
}
// voľná tráva? (parks.js: lavičky, kríky a kvety)
function cpkBusy(x, z, r){
  if(!CPK.bb || x<-30 || x>175 || z<-540 || z>-395) return false; const S=CPK_STAGE; if(cpkDeckY(x,z,r+.3)!==null || cpkIn(x,z) || (cpkEdge(x,z)<r+.8) || waterInStream(x,z)) return true;
  if(Math.abs(x-S.x)<S.hx+r+.4 && z>S.z-S.hz-r-.4 && z<S.z+S.hz+r+3.5) return true; for(const L of [...CPK_WALL,CPK_FENCE,CPK_FENCE2]) for(let i=1;i<L.length;i++) if(pointSegDist(x,z,...L[i-1],...L[i])<r+.5) return true; return false;
}
function cpkClear(){
  if(!CPK.pond) return; const b=CPK.bb, S=CPK_STAGE; for(let x=b[0]-1;x<=b[1]+1;x+=2.5) for(let z=b[2]-1;z<=b[3]+1;z+=2.5) if(cpkIn(x,z) || cpkEdge(x,z)<1.2) artClear(x,z,2);
  const line=(L,r)=>{ for(let i=1;i<L.length;i++){ const a=L[i-1], c=L[i], l=Math.hypot(c[0]-a[0],c[1]-a[1]), n=Math.ceil(l/1.5); for(let k=0;k<=n;k++) artClear(a[0]+(c[0]-a[0])*k/n,a[1]+(c[1]-a[1])*k/n,r); } };
  line(CPK_PATH,1.3); for(const D of CPK.decks) line(D.L.map(p=>[p[0],p[2]]),D.w+.8); for(const L of CPK_WALL) line(L,.8); line(CPK_FENCE,.9); line(CPK_FENCE2,.9); line([[109.5,-477.4],[111.8,-498]],1.2); line([[S.x-4,S.z],[S.x+4,S.z]],4.5); line(CPK.perec.slice(1).map(p=>[p.x,p.z]),3.6); artClear(CPK_GATE.x,CPK_GATE.z,3); artClear(...CPK_OUT,3); for(const q of CPK_BEDS) artClear(q[0],q[1],1.7);
}
// otvor v textúre terénu (scene.js)
function cpkGroundCut(g, X, Z){
  const P=CPK.pond; if(!P) return; const path=()=>{ g.beginPath(); P.forEach((p,i)=> i? g.lineTo(X(p.x),Z(p.z)) : g.moveTo(X(p.x),Z(p.z))); g.closePath(); };
  g.save(); g.globalAlpha=1; g.fillStyle='#6d7550'; g.strokeStyle='#6d7550'; g.lineJoin='round'; g.lineWidth=Math.abs(X(1.1)-X(0)); path(); g.fill(); g.stroke(); g.globalCompositeOperation='destination-out'; g.globalAlpha=.8; g.fill(); g.stroke(); g.restore();
}

/* ---------- stavba ---------- */
// trám medzi dvoma bodmi (os z pozdĺž), y = stred
function cpkBeam(a, b, w, h, m){ const l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]), o=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),m); o.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2); o.lookAt(b[0],b[1],b[2]); o.castShadow=o.receiveShadow=true; scene.add(o); return o; }
function cpkMats(){ return { conc:vmMat('cpkC',0xaaa79e), dark:vmMat('cpkD',0x23282a), steel:vmMat('cpkS',0x9aa3a8), iron:vmMat('cpkI',0x2c3331), red:vmMat('cpkR',0xa4573f), wood:vmMat('cpkW',0x8d6a48), wood2:vmMat('cpkW2',0x7b5b3d), asph:vmMat('cpkA',0x55585a), plas:vmMat('cpkP',0xd9cfb6), cap:vmMat('cpkK',0xb7ad97), stone:vmRockMat('rock',0xffffff,1), lily:vmMat('cpkL',0x4c7a35) }; }
function cpkRail(D, M, id){      // zábradlie po oboch stranách mostovky a prekážka pre auto na nej
  const st=D.v==='wood'? M.wood2 : M.steel, H=1.05; for(const s of [-1,1]) for(let i=1;i<D.L.length;i++){
    const a=D.L[i-1], b=D.L[i], l=Math.hypot(b[0]-a[0],b[2]-a[2]), nx=-(b[2]-a[2])/l*s*(D.w-.06), nz=(b[0]-a[0])/l*s*(D.w-.06), at=(t,h)=>[a[0]+(b[0]-a[0])*t+nx,a[1]+(b[1]-a[1])*t+h,a[2]+(b[2]-a[2])*t+nz], n=Math.max(1,Math.round(l/1.7));
    if(D.v!=='steel' && (i===1 || i===D.L.length-1)) continue;
    cpkBeam(at(0,H),at(1,H),.07,.07,st); for(const h of D.v==='wood'? [.35,.7] : [.2,.42,.64,.86]) cpkBeam(at(0,h),at(1,h),.03,D.v==='wood'? .1 : .03,st);
    for(let k=0;k<=n;k++){ const p=at(k/n,H/2); sqrBox(.07,H,.07,p[0],p[1],p[2],Math.atan2(b[0]-a[0],b[2]-a[2]),st); }
    const m=at(.5,0), q=sqrSolid(sqrRect(m[0],m[2],-Math.atan2(b[2]-a[2],b[0]-a[0]),l/2,.07),1.1,id()); q.yB=Math.min(a[1],b[1])+.15; q.yT=Math.max(a[1],b[1])+1.5; }
}
function cpkDecks(M, id){
  for(const D of CPK.decks){ const top= D.v==='wood'? M.wood : D.v==='road'? M.asph : M.steel;
    for(let i=1;i<D.L.length;i++){ const a=D.L[i-1], b=D.L[i], rmp=D.v==='steel' && i!==2, dn=(p,h)=>[p[0],p[1]-h,p[2]], l=Math.hypot(b[0]-a[0],b[2]-a[2]), ux=(b[0]-a[0])/l, uz=(b[2]-a[2])/l;
      if(D.v==='wood'){ const n=Math.max(1,Math.round(l/.16)); for(let k=0;k<n;k++){ const t=(k+.5)/n; const o=sqrBox(.145,.05,D.w*2,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-.025,a[2]+(b[2]-a[2])*t,-Math.atan2(uz,ux),k%3? M.wood : M.wood2); o.castShadow=false; } for(const s of [-.8,.8]){ const f=p=>[p[0]-uz*s,p[1]-.18,p[2]+ux*s]; cpkBeam(f(a),f(b),.16,.26,M.iron); }
        if(i===2) for(let k=1;k<4;k++) for(const s of [-.8,.8]){ const t=k/4, x=a[0]+(b[0]-a[0])*t-uz*s, z=a[2]+(b[2]-a[2])*t+ux*s, h=a[1]-.2-CPK.F+.4; sqrBox(.18,h,.18,x,a[1]-.2-h/2,z,0,M.iron); } }
      else { cpkBeam(dn(a,.15),dn(b,.15),D.w*2,.3,rmp? M.red : top); if(rmp) cpkBeam(dn(a,.6),dn(b,.6),D.w*2-.1,.75,M.conc); else for(const s of [-1,1]){ const f=p=>[p[0]-uz*s*(D.w-.1),p[1]-.38,p[2]+ux*s*(D.w-.1)]; cpkBeam(f(a),f(b),.2,.5,D.v==='steel'? M.steel : M.conc); } } }
    if(D.v==='steel') for(const p of [D.L[1],D.L[2]]){ const q=D.L[2], o=D.L[1]; sqrBox(1,2.6,D.w*2+.5,p[0],p[1]-1.72,p[2],-Math.atan2(q[2]-o[2],q[0]-o[0]),M.conc); }      // opory
    cpkRail(D,M,id); }
}
// Perec: betónové múry, vtok do zhybky so stavidlom, výtok; prepad do Podlužianky
function cpkCanal(M, id){
  const skip=(x,z)=>{ const w=CPK.weir[0], v=CPK.weir[1]; return pointSegDist(x,z,w.x,w.z,v.x,v.z)<1.5; };
  const wall=(L,o,top,bot,th,sk)=>{ for(const s of [-1,1]) for(let i=1;i<L.length;i++){ const A=L[i-1], B=L[i], l=Math.hypot(B.x-A.x,B.z-A.z), n=Math.max(1,Math.ceil(l/2)), nx=-(B.z-A.z)/l*o*s, nz=(B.x-A.x)/l*o*s;
    for(let k=0;k<n;k++){ const p=t=>{ const x=A.x+(B.x-A.x)*t+nx, z=A.z+(B.z-A.z)*t+nz; return [x,groundH(x,z)+top,z]; }, a=p(k/n), b=p((k+1)/n); const mx=(a[0]+b[0])/2, mz=(a[2]+b[2])/2; if(cpkDeckY(mx,mz,.5)!==null || sk && sk(mx,mz)) continue; const h=bot; cpkBeam([a[0],a[1]-h/2,a[2]],[b[0],b[1]-h/2,b[2]],th,h,M.conc); } } };
  wall(CPK.perec,2.75,.2,2.6,.6,skip); wall(CPK.weir.slice(0,2),.9,.12,1.5,.3,(x,z)=>Math.hypot(x+18.3,z+461.4)<2.6);
  const head=(c,ux,uz,hw,up,open)=>{ const rot=-Math.atan2(uz,ux), g=groundH(c[0],c[1]), y=g+up; sqrBox(.55,3.6,hw*2,c[0],y-1.8,c[1],rot,M.conc); sqrBox(.75,.16,hw*2+.2,c[0],y+.05,c[1],rot,M.cap);      // čelný múr s otvorom
    sqrSolid(sqrRect(c[0],c[1],rot,.3,hw),.4,id()); const f=open*.3; sqrBox(.06,1.5,3.2,c[0]+ux*f,g-1.15,c[1]+uz*f,rot,M.dark); return { rot, g, y }; };
  const A=CPK.perec[2], l=Math.hypot(CPK_IN[0]-A.x,CPK_IN[1]-A.z), ux=(CPK_IN[0]-A.x)/l, uz=(CPK_IN[1]-A.z)/l, h=head([CPK_IN[0]+ux*.2,CPK_IN[1]+uz*.2],ux,uz,3.6,.45,-1);
  // stavidlo: dva stĺpiky s priečnikom, tabuľa a ovládacie koleso
  { const w=(f,s,y)=>[CPK_IN[0]+ux*f-uz*s,y,CPK_IN[1]+uz*f+ux*s]; for(const s of [-1.7,0,1.7]){ const p=w(-.25,s,h.y+.55); sqrBox(.14,3.2,.14,p[0],p[1]-.4,p[2],h.rot,M.steel); } cpkBeam(w(-.25,-1.8,h.y+1.2),w(-.25,1.8,h.y+1.2),.18,.16,M.steel);
    for(const s of [-.85,.85]){ const p=w(-.3,s,h.g-.35); sqrBox(.06,1.1,1.5,p[0],p[1],p[2],h.rot,M.steel); const r=w(-.25,s,h.y+.5); sqrBox(.05,1.5,.05,r[0],r[1],r[2],h.rot,M.iron); const t=new THREE.Mesh(new THREE.TorusGeometry(.24,.025,6,16),M.red); t.rotation.x=Math.PI/2; t.position.set(...w(-.25,s,h.y+1.42)); scene.add(t); }
    for(const y of [.55,1.05]) cpkBeam(w(.3,-3.5,h.y+y),w(.3,3.5,h.y+y),.05,.05,M.steel); for(let s=-3.5;s<=3.6;s+=1.4){ const p=w(.3,s,h.y+.55); sqrBox(.05,1.1,.05,p[0],p[1],p[2],h.rot,M.steel); } }
  { const e=[14.7-CPK_OUT[0],-447.2-CPK_OUT[1]], k=Math.hypot(...e), o=head(CPK_OUT,e[0]/k,e[1]/k,4.2,.1,1), vx=-e[1]/k, vz=e[0]/k, p=(s,y)=>[CPK_OUT[0]+vx*s,o.y+y,CPK_OUT[1]+vz*s]; for(const y of [.55,1.05]) cpkBeam(p(-4.1,y),p(4.1,y),.05,.05,M.steel); for(let s=-4.1;s<=4.2;s+=1.366){ const q=p(s,.55); sqrBox(.05,1.1,.05,q[0],q[1],q[2],o.rot,M.steel); } }
  { const p=CPK.perec[0], q=CPK.perec[1], a=Math.atan2(q.z-p.z,q.x-p.x), g=groundH(p.x,p.z); for(const s of [-1,1]) sqrBox(.6,3.4,4.6,p.x-Math.sin(a)*s*4.8,groundH(p.x-Math.sin(a)*s*5,p.z+Math.cos(a)*s*5)-1.55,p.z+Math.cos(a)*s*4.8,-a,M.conc); }      // zúženie koryta pri Tureckom rade
}
function cpkPond(M){
  const P=CPK.pond, n=P.length, f=CPK.F, pos=[], uv=[], idx=[], col=[]; let s=0; const K=[[-1.3,null],[-.55,null],[.5,.22],[1.5,.6],[3,1]], G=[[.36,.47,.24],[.42,.46,.27],[.46,.42,.31],[.36,.34,.25],[.26,.27,.2]];
  for(let i=0;i<=n;i++){ const p=P[i%n], a=P[(i+n-1)%n], b=P[(i+1)%n], l=Math.hypot(b.x-a.x,b.z-a.z)||1; let nx=-(b.z-a.z)/l, nz=(b.x-a.x)/l; if(!cpkIn(p.x+nx*.4,p.z+nz*.4)){ nx=-nx; nz=-nz; } if(i) s+=Math.hypot(p.x-a.x,p.z-a.z); const g=groundH(p.x,p.z);
    K.forEach(([o,k],j)=>{ const x=p.x+nx*o, z=p.z+nz*o; pos.push(x, k===null? groundH(x,z)+(j? .04 : -.12) : Math.min(g,groundH(x,z))*(1-k)+f*k, z); uv.push(s/2.6,o/2.6); col.push(...G[j].map(v=>v*1.5)); }); }
  const tr=(a,b,c)=>{ const up=(pos[b*3+2]-pos[a*3+2])*(pos[c*3]-pos[a*3])-(pos[b*3]-pos[a*3])*(pos[c*3+2]-pos[a*3+2]); up>0? idx.push(a,b,c) : idx.push(a,c,b); };
  for(let i=0;i<n;i++) for(let k=0;k<4;k++){ const a=i*5+k, b=a+5; tr(a,b,a+1); tr(a+1,b,b+1); }
  const g=prkGeo(pos,uv,idx); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); const bank=prkMesh(g,new THREE.MeshLambertMaterial({ vertexColors:true })); bank.castShadow=false; bank.userData.noBatch=true;
  const tri=THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(p.x,p.z)),[]); prkMesh(prkGeo(P.flatMap(p=>[p.x,f-.02,p.z]),P.flatMap(p=>[p.x,p.z]),tri.flat()),new THREE.MeshLambertMaterial({ color:0x3f4636, side:THREE.DoubleSide })).castShadow=false;
  const r=artRnd(53), rk=new THREE.DodecahedronGeometry(1); for(let i=0;i<34;i++){ const p=P[r()*n|0], k=.18+r()*.32, x=p.x+(r()-.5)*1.4, z=p.z+(r()-.5)*1.4; if(cpkDeckY(x,z,.7)!==null) continue; const o=new THREE.Mesh(rk,M.stone); o.scale.set(k*1.2,k*.75,k); o.position.set(x,Math.max(CPK.L-.05,groundH(x,z)-.12)+k*.2,z); o.rotation.set(r(),r()*6,r()); o.castShadow=o.receiveShadow=true; scene.add(o); }
  // trstie pri brehu a lekná; v zime skryté spolu s ostatnou zeleňou (PKA.cells)
  const W=new THREE.Group(), m=new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }), T=[], Y=[]; W.userData.noBatch=true; scene.add(W);
  for(let i=0;i<(IS_TOUCH? 160 : 520);i++){ const q=r()*n|0, p=P[q], t=.2+r()*1.5, l=Math.hypot(CPK_C.x-p.x,CPK_C.z-p.z), x=p.x+(CPK_C.x-p.x)/l*t+(r()-.5), z=p.z+(CPK_C.z-p.z)/l*t+(r()-.5); if(Math.sin(q*.55)<-.1 || !cpkIn(x,z) || cpkDeckY(x,z,.6)!==null) continue; T.push([x,z,.8+r()*.6]); }
  const y0=CPK.L-.25; pkaScatter(W,pkaTuft(9,1.35,.26,[.24,.36,.14],[.52,.62,.3],[[.36,.24,.13],[.42,.3,.16]]),m,T,60); 
  for(let i=0;i<46;i++){ const c=i%4, x=CPK_C.x+[-6,5,2,-3][c]+(r()-.5)*4, z=CPK_C.z+[5,6,-8.5,9][c]+(r()-.5)*4; if(cpkIn(x,z) && cpkEdge(x,z)>1.2 && cpkDeckY(x,z,.3)===null) Y.push([x,z,.22+r()*.2]); }
  const lg=new THREE.CircleGeometry(1,12,.35,5.75); lg.rotateX(-Math.PI/2); const I=new THREE.InstancedMesh(lg,M.lily,Y.length), X=new THREE.Matrix4(), q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0); Y.forEach(([x,z,k],i)=>I.setMatrixAt(i,X.compose(new THREE.Vector3(x,CPK.L+.05+i%3*.004,z),q.setFromAxisAngle(up,i*2.1),new THREE.Vector3(k,k,k)))); I.userData.noBatch=true; I.visible=false; I.frustumCulled=false; W.add(I); PKA.cells.push({ I, x:CPK_C.x, z:CPK_C.z });
}
function cpkStage(M, id){
  const S=CPK_STAGE, n=30; for(let k=0;k<n;k++) sqrBox(S.hx*2/n-.012,.06,S.hz*2,S.x-S.hx+(k+.5)*S.hx*2/n,S.y-.03,S.z,0,k%4? M.wood : M.wood2).castShadow=false; const h=S.h+.7; for(const s of [-1,1]){ sqrBox(S.hx*2,h,.12,S.x,S.y-.06-h/2,S.z+s*(S.hz-.08),0,M.wood2); sqrBox(.12,h,S.hz*2,S.x+s*(S.hx-.08),S.y-.06-h/2,S.z,0,M.wood2); }
  const g=groundH(S.x,S.z+S.hz+.5), d=S.y-g; for(let k=0;k<2;k++) sqrBox(2.4,d*(2-k)/3+.4,.36,S.x,g+d*(2-k)/3/2-.2,S.z+S.hz+.18+k*.36,0,M.conc);      // dva schody
  for(let i=0;i<2;i++) for(const s of [-1,1]){ const x=S.x+s*3.3, z=S.z+S.hz+6+i*2.6; sqrBench(x,z,Math.PI,{ conc:M.conc, wood:M.wood }); sqrSolid(sqrRect(x,z,0,1,.3),.9,id()); }
}
// plot k ulici Sv. Michala: murované stĺpiky, podmurovka, kované tyče; brána na začiatku chodníka
function cpkFence(M, id){
  const pil=(x,z,w,h,rot)=>{ const y=groundH(x,z); sqrBox(w,h+.4,w,x,y+h/2-.2,z,rot,M.plas); sqrBox(w+.12,.1,w+.12,x,y+h+.05,z,rot,M.cap); return y+h; };
  for(const [A,B] of [CPK_FENCE,CPK_FENCE2]){ const l=Math.hypot(B[0]-A[0],B[1]-A[1]), n=Math.max(1,Math.round(l/3)), rot=-Math.atan2(B[1]-A[1],B[0]-A[0]), P=t=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]; for(let k=0;k<=n;k++) pil(...P(k/n),.42,1.85,rot);
    for(let k=0;k<n;k++){ const a=P(k/n), b=P((k+1)/n), ya=groundH(...a), yb=groundH(...b), at=(t,h)=>[a[0]+(b[0]-a[0])*t,ya+(yb-ya)*t+h,a[1]+(b[1]-a[1])*t]; cpkBeam(at(0,.1),at(1,.1),.3,.8,M.plas); for(const h of [.68,1.45]) cpkBeam(at(.05,h),at(.95,h),.035,.045,M.iron); const m=IS_TOUCH? 9 : 18; for(let i=1;i<m;i++){ const p=at(.07+.86*i/m,1.1); sqrBox(.022,1.05,.022,p[0],p[1],p[2],rot,M.iron).castShadow=i%2===0; } const c=at(.5,0); sqrSolid(sqrRect(c[0],c[2],rot,l/n/2,.18),1.6,id()); } }
  const a=CPK_FENCE[1], b=CPK_FENCE2[0], rot=-Math.atan2(b[1]-a[1],b[0]-a[0]); for(const p of [a,b]){ const y=pil(p[0],p[1],.62,2.7,rot), o=new THREE.Mesh(new THREE.SphereGeometry(.22,14,10),M.cap); o.position.set(p[0],y+.3,p[1]); o.castShadow=true; scene.add(o); sqrSolid(sqrRect(p[0],p[1],rot,.31,.31),2.7,id()); }
  for(const [p,s] of [[a,1],[b,-1]]){ const L=1.5, ux=-.9, uz=.38, y=groundH(p[0],p[1]), at=(t,h)=>[p[0]+ux*(.35+L*t),y+h,p[1]+uz*(.35+L*t)]; for(const h of [.18,1,1.85]) cpkBeam(at(0,h),at(1,h),.04,.05,M.iron); for(let i=0;i<=9;i++){ const q=at(i/9,1.05); sqrBox(.025,1.9+.25*Math.sin((s>0? i : i)/9*Math.PI/2),.025,q[0],q[1],q[2],0,M.iron); } }      // otvorené krídla smerom do parku
}
// nízky kamenný múr pozdĺž Podlužianky
function cpkStoneWall(M, id){
  for(const L of CPK_WALL) for(let i=1;i<L.length;i++){ const A=L[i-1], B=L[i], l=Math.hypot(B[0]-A[0],B[1]-A[1]), n=Math.ceil(l/2.6), P=t=>{ const x=A[0]+(B[0]-A[0])*t, z=A[1]+(B[1]-A[1])*t; return [x,groundH(x,z),z]; };
    for(let k=0;k<n;k++){ const a=P(k/n), b=P((k+1)/n), mx=(a[0]+b[0])/2, mz=(a[2]+b[2])/2; if(inBuilding(mx,mz)) continue; const u=(p,h)=>[p[0],p[1]+h,p[2]]; cpkBeam(u(a,.2),u(b,.2),.42,1.3,M.stone); cpkBeam(u(a,.88),u(b,.88),.52,.08,M.cap); sqrSolid(sqrRect(mx,mz,-Math.atan2(b[2]-a[2],b[0]-a[0]),l/n/2,.22),.95,id()); } }
}
// kamenný zához na svahoch Podlužianky okolo lávky
function cpkRiprap(M){
  for(const R of WATER.lines) if(!R.dp && (R.w.rip || R.w.pts===CPK.weir || R.w.pts===CPK.perec)) R.dp=waterLinePrep(R);      // koryto inak spočíta až prvá dlaždica
  const r=artRnd(71), L=[], X=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(); for(let i=0;i<5200 && L.length<(IS_TOUCH? 260 : 900);i++){ const x=-24+r()*30, z=-462+r()*30, c=waterChannelAt(x,z,true); if(!c || !waterInStream(x,z,null,.7) || c.h<c.level-.2) continue; const w=CPK.weir; if(pointSegDist(x,z,w[0].x,w[0].z,w[1].x,w[1].z)<1.4 || pointSegDist(x,z,CPK.perec[1].x,CPK.perec[1].z,...CPK_IN)<4.5 || Math.hypot(x-CPK_OUT[0],z-CPK_OUT[1])<8) continue; L.push([x,c.h,z,.14+r()*.2]); }
  const I=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),vmMat('cpkZ',0xb3ad9b,{ flatShading:true }),L.length); L.forEach(([x,y,z,k],i)=>I.setMatrixAt(i,X.compose(new THREE.Vector3(x,y+k*.15,z),q.setFromEuler(e.set(r()*3,r()*6,r()*3)),new THREE.Vector3(k*1.25,k*.8,k)))); I.receiveShadow=true; I.userData.noBatch=true; I.frustumCulled=false; const W=new THREE.Group(); W.userData.noBatch=true; W.add(I); scene.add(W);
}
function cpkBuild(){
  if(!CPK.pond) return; const M=cpkMats(); let i=-10400; const id=()=>i--;
  cpkDecks(M,id); cpkCanal(M,id); cpkRiprap(M); cpkPond(M); cpkStage(M,id); cpkFence(M,id); cpkStoneWall(M,id); console.log('Park pri hrade: lávka cez jazierko '+CPK.span.toFixed(1)+' m, hladina '+CPK.L.toFixed(2)+', plocha '+Math.abs(polyArea(CPK.pond)).toFixed(0)+' m²');
}
// trasy pre chodcov cez obe lávky (parks.js → peds.js)
function cpkWalks(){ return CPK.pond? CPK.decks.filter(D=>D.v!=='road').map(D=>{ const L=D.L.map(p=>({ x:p[0], z:p[2] })); return D.k==='podl'? [{ x:-27.1, z:-447.9 },...L,{ x:5, z:-440.8 }] : [{ x:24.5, z:-469.9 },...L,{ x:75.7, z:-472.6 }]; }) : []; }
