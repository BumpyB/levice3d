'use strict';
// Levice 3D – ESt Veľký Ďur: rozvodňa SEPS 400 kV a 110 kV severozápadne od Veľkého Ďuru (OSM way 220704941).
// Rozmiestnenie portálov, zberníc, radov strojov, ciest a budov je odčítané z ortofota ZBGIS (2023, ~0,2 m/px) a z OSM
// (power=portal/switch, line=busbar). Výšky budov sú z LLS; výšky portálov, tvary strojov, osvetlenie a fasády sú ODHAD (areál nie je verejne prístupný).
// Transformátory na ortofote nie sú, preto ani tu. Diely (mriežky, izolátory, plot, materiály) sú zo seps.js.
// Súradnice areálu: u = pozdĺž zberníc (VSV), v = naprieč (k ceste); VD_O je počiatok v herných metroch.
const VD={ nGan:0, nEq:0, nLamp:0, nHouse:0 };
const VD_O=[-12960,1160], VD_L=[.9543,-.2989], VD_V=[.2989,.9543];
function vdP(u,v){ return { x:VD_O[0]+VD_L[0]*u+VD_V[0]*v, z:VD_O[1]+VD_L[1]*u+VD_V[1]*v }; }
function vdUV(p){ const x=p.x-VD_O[0], z=p.z-VD_O[1]; return [x*VD_L[0]+z*VD_L[1], x*VD_V[0]+z*VD_V[1]]; }
// obrys plota (OSM, pri východnej bráne podľa ortofota), vnútorné ploty a brány [u, v, polovičná šírka]
const VD_FENCE=[[-152.8,-133.7],[135.7,-132.8],[135.8,53],[391.5,54.5],[394.1,57],[394.1,125],[391.5,127.8],[153,127.8],[153,133.3],[135.5,133.3],[134.5,128],[-153.2,128.6]];
const VD_FENCE_IN=[[[135.8,53],[134.5,128]],[[210,54],[210,127.8]]];
const VD_GATES=[[-90,128.4,5.5],[141.2,133.3,4.2],[135.4,58.8,4],[210,100,2.6],[210,124.6,2.6]];
const VD_OLD_ID=226669585;                      // prevádzková budova z OSM – na ortofote 2023 už nestojí, nahradila ju nová
const VD_H={ line:18.6, bus:12.5, aux:14, line1:10.2, bus1:7.6 };   // výšky úchytov vodičov (m)
// 400 kV: priečne portály [v, stĺpy u…] a pozdĺžne portály zberníc [stred v, polovičná dĺžka, výška, stĺpy u…]
const VD_ROWS=[[-97,[-95,-69.5,-44.5,-20]],[-97,[30.5,55.5,80.5]],[-45.5,[-95,-69.5,-44.5,-20,5,30.5,55.5,80.5]],
  [22.5,[-120.4,-95.3,-69.8,-44.5,-20,5,30,55,80.5]],[95,[-120.4,-95.3,-70,-44.5]],[95,[-20,5,30]],[95,[55,80.5]]];
const VD_BUS=[[-69.7,11.8,VD_H.bus,[-120,-70,-20,5,30,80]],[-21.1,11.6,VD_H.bus,[-120,-69.8,-44.5,5,55]],[64.3,11.7,VD_H.bus,[-120.4,-70,-20,5,30,80.5]],
  [-115.5,11.5,VD_H.aux,[-95,-45,5,30,80]],[110.5,11.8,VD_H.aux,[-120.5,-70.5,-20.7,29,79]]];
// 400 kV polia: stred u, rady strojov [v, druh]; vodiče v hornej úrovni medzi priečnymi portálmi
const VD_ROW_MID=[[-61,'disc'],[-53,'ct'],[-46.5,'cb'],[-32,'disc'],[-12,'disc'],[-4.5,'ct'],[2,'cb'],[16.5,'disc'],[26,'disc'],[38,'cb'],[46.5,'ct'],[53.5,'disc']];
const VD_ROW_N=[[-94,'disc'],[-86.5,'cvt']], VD_ROW_S=[[79,'cvt'],[89,'disc']];
const VD_BAYS=[{ u:-108.4, n:0, m:1, s:1, hi:[22.5,95] },{ u:-57.9, n:1, m:1, s:1, hi:[-97,-45.5,22.5,95] },{ u:-32.8, n:1, m:1, s:0, hi:[-97,-45.5,22.5] },
  { u:42, n:1, m:1, s:0, hi:[-97,-45.5,22.5] },{ u:67, n:1, m:1, s:1, hi:[-97,-45.5,22.5,95] },{ u:-83, n:0, m:0, s:1, hi:[] },{ u:-8, n:0, m:0, s:1, hi:[22.5,95] },{ u:16.5, n:0, m:0, s:1, hi:[] }];
// 110 kV: polia (stred u), stĺpy zberníc a radov portálov
const VD_BAYS1=[239.3,248.8,259,269,279,289,299,309,338.5,348.7,358.5,368.5], VD_BUS1U=[223.5,253.5,283,318,353,383];
const VD_BLUE=new THREE.Color(0x2f6cc0), VD_NAVY=new THREE.Color(0x40566f), VD_ROOFL=new THREE.Color(0xa9b9bd), VD_PALE=new THREE.Color(0xe0ddd5), VD_ROADC=new THREE.Color(0xe2d8be), VD_PAD=new THREE.Color(0xb9b5aa), VD_PADL=new THREE.Color(0xffffff);

/* ---------------- príprava (pred dlaždicami a vedeniami) ---------------- */
function vdFenceXZ(){ return VD_FENCE.map(p=>vdP(p[0],p[1])); }
// budovy v areáli kreslí tento modul; zbúraná budova zmizne aj z kolízií
function vdHalls(){
  if(!WORLD) return; const F=vdFenceXZ(); VD.bld=[];
  for(const b of WORLD.buildings){ if(b.noRender || b.custom || !b.pts || !pointInPoly(b.cx,b.cz,F)) continue;
    b.custom='vd-hal'; if(b.id===VD_OLD_ID) VD.old=b; else VD.bld.push(b); }
  if(VD.old){ WORLD.buildings.splice(WORLD.buildings.indexOf(VD.old),1);
    for(const a of WORLD.bldGrid.m.values()){ const i=a.indexOf(VD.old); if(i>=0) a.splice(i,1); } WORLD.bldGrid.k=-1; } }
function vdClear(){ if(WORLD) sepsClearTrees(vdFenceXZ()); }
// body vedení v areáli (power.js): koncové portály dostanú výšku a rozstup skutočného portálu, vnútorné zbernice kreslí tento modul
function vdPowerNodes(N){
  const F=vdFenceXZ();
  for(const n of N){ if(!pointInPoly(n.x,n.z,F)) continue; n.inYard=true; if(n.typ!==3) continue;
    const q=vdUV(n), hv=q[0]<150; if(hv){ const p=vdP(q[0],q[1]<0? -97 : 95); n.x=p.x; n.z=p.z; }
    n.sc=(hv? VD_H.line : VD_H.line1)/12; n.dx=VD_V[0]; n.dz=VD_V[1]; } }

/* ---------------- diely ---------------- */
// podklad rozdelený na menšie polia, aby kopíroval terén; pri cestách areálu sa vynechá
function vdSlab(K,u0,u1,v0,v1,C){
  const nu=Math.max(1,Math.ceil((u1-u0)/7)), nv=Math.max(1,Math.ceil((v1-v0)/7)), q=[];
  for(let i=0;i<nu;i++) for(let j=0;j<nv;j++){
    const a=u0+(u1-u0)*i/nu, b=u0+(u1-u0)*(i+1)/nu, c=v0+(v1-v0)*j/nv, d=v0+(v1-v0)*(j+1)/nv, m=vdP((a+b)/2,(c+d)/2);
    if((a+b)/2<130){ WORLD.roadGrid.query(m.x,m.z,q); if(q.some(s=>segClosest(m.x,m.z,s.ax,s.az,s.bx,s.bz).d<s.hw+1.2)) continue; }
    sepsSlab(K.G,[vdP(a,c),vdP(b,c),vdP(b,d),vdP(a,d)],C); } }
function vdLeg(K,u,v,H,w){   // stĺp portálu s pätkou
  const p=vdP(u,v), gy=groundH(p.x,p.z);
  sepsBox(K.M,p.x,gy+.15,p.z,w*1.7,.35,w*1.7,VD_L[0],VD_L[1],SEPS_COL.conc);
  sepsLeg(K.M,p.x,p.z,gy+.3,gy+H+.4,w,w*.4,SEPS_COL.steel,w>.7? 3.2 : 2.2);
  sepsBeam(K.M,p.x,gy+H,p.z,p.x,gy+H+(w>.7? 3 : 1.4),p.z,.09,SEPS_COL.steelD);   // hrot zemniaceho lana
  sepsColl(p.x,p.z,w,'vdl'+Math.round(p.x)+'_'+Math.round(p.z)); return { x:p.x, y:gy+H, z:p.z }; }
function vdTruss(K,a,b,w,h){   // trojuholníkový priehradový nosník a→b: spodné dva pásy, horný pás, výplet
  const dx=b.x-a.x, dz=b.z-a.z, L=Math.hypot(dx,dz)||1, nx=-dz/L*w, nz=dx/L*w, n=Math.max(3,Math.round(L/(h*2.4)));
  const at=(t,s,y)=>[a.x+dx*t+nx*s, a.y+(b.y-a.y)*t+y, a.z+dz*t+nz*s], B=K.M, beam=(p,q,r)=>sepsBeam(B,p[0],p[1],p[2],q[0],q[1],q[2],r,SEPS_COL.steel);
  for(const s of [-1,1]) beam(at(0,s,0),at(1,s,0),.15); beam(at(0,0,h),at(1,0,h),.15);
  for(let i=0;i<n;i++) for(const s of [-1,1]){ beam(at(i/n,s,0),at((i+.5)/n,0,h),.09); beam(at((i+.5)/n,0,h),at((i+1)/n,s,0),.09); } }
function vdGantry(K,pts,H,w){   // rad stĺpov spojený nosníkmi
  const T=pts.map(p=>vdLeg(K,p[0],p[1],H,w)); for(let i=0;i+1<T.length;i++) vdTruss(K,T[i],T[i+1],w*.55,w*1.1); VD.nGan+=T.length-1; }
// vodič medzi bodmi [u,v,výška nad terénom]; ins = dĺžka kotevných izolátorov na koncoch
function vdWire(K,a,b,sag,r,ins){
  const A=vdP(a[0],a[1]), C=vdP(b[0],b[1]), ya=groundH(A.x,A.z)+a[2], yc=groundH(C.x,C.z)+b[2], L=Math.hypot(C.x-A.x,C.z-A.z)||1;
  let x0=A.x,y0=ya,z0=A.z,x1=C.x,y1=yc,z1=C.z;
  if(ins){ const t=ins/L, dx=(C.x-A.x)*t, dy=(yc-ya)*t, dz=(C.z-A.z)*t, d=sag*.18;
    x0+=dx; y0+=dy-d; z0+=dz; x1-=dx; y1-=dy+d; z1-=dz;
    sepsTube(K.M,A.x,ya,A.z,x0,y0,z0,.16,5,SEPS_COL.bush); sepsTube(K.M,C.x,yc,C.z,x1,y1,z1,.16,5,SEPS_COL.bush); }
  sepsWire(K.M,x0,y0,z0,x1,y1,z1,sag,r,SEPS_COL.alu); }
// stroj na podpere: s = mierka (400 kV 1, 110 kV ~0,55); al = smer dlhšej strany ('u' / 'v'); vráti výšku svorky
function vdEq(K,kind,u,v,s,al){
  const B=K.M, p=vdP(u,v), gy=groundH(p.x,p.z), D=al==='u'? VD_L : VD_V, hs=2.6*Math.max(.85,s), hi=3.9*s, top=hs+hi;
  const box=(o,y,a,h,c,C)=>sepsBox(B,p.x+D[0]*o,gy+y,p.z+D[1]*o,a,h,c,D[0],D[1],C);
  const post=(o,r)=>{ box(o,hs/2,.16*s+.06,hs/2,.16*s+.06,SEPS_COL.steel); sepsIns(B,p.x+D[0]*o,gy+hs,p.z+D[1]*o,hi,r,SEPS_COL.bush); };
  box(0,.1,(kind==='disc'? 1.9 : 1)*s,.2,.8*s,SEPS_COL.conc);
  if(kind==='disc'){ const o=1.35*s; post(-o,.15*s+.03); post(o,.15*s+.03); box(0,hs,o+.3,.1,.16,SEPS_COL.steelD);   // odpojovač: dva stĺpce a nôž
    box(0,top+.1,o+.5*s,.07,.07,SEPS_COL.alu); box(o*.2,1.1,.28,.4,.22,SEPS_COL.body); }
  else if(kind==='cb'){ post(0,.2*s+.04); box(0,top+.15,1.5*s,.24*s,.24*s,SEPS_COL.body);                            // vypínač: stĺpec s dvojicou zhášacích komôr (T)
    for(const q of [-1,1]) box(q*1.6*s,top+.15,.12,.32*s,.32*s,SEPS_COL.alu); box(0,.9,.5*s+.1,.6,.35,SEPS_COL.body); }
  else if(kind==='ct'){ post(0,.2*s+.04); box(0,top+.3*s,.42*s,.4*s,.42*s,SEPS_COL.body); box(0,top+.3*s,.9*s,.07,.07,SEPS_COL.alu); }   // prístrojový transformátor prúdu
  else if(kind==='cvt'){ post(0,.24*s+.04); box(0,hs-.3,.5*s,.4,.5*s,SEPS_COL.body); box(0,top+.1,.5*s,.08,.5*s,SEPS_COL.alu); }          // transformátor napätia
  else post(0,.15*s+.03);                                                                                                // podperný izolátor
  sepsColl(p.x,p.z,.7,'vde'+Math.round(p.x*2)+'_'+Math.round(p.z*2)); VD.nEq++; return top+.2; }
function vdLamp(K,u,v){ const p=vdP(u,v), gy=groundH(p.x,p.z);
  sepsTube(K.M,p.x,gy,p.z,p.x,gy+7,p.z,.08,5,SEPS_COL.steel); sepsBox(K.M,p.x,gy+7,p.z,.35,.1,.18,VD_L[0],VD_L[1],SEPS_COL.dark);
  K.lamp.push(p.x,gy+6.9,p.z); VD.nLamp++; }
// budova so sedlovou (ridge 'u'/'v') alebo plochou strechou; okná sú všeobecné, bez nápisov
function vdHouse(K,u0,u1,v0,v1,h,rh,ridge,wall,roof,win){
  const B=K.M, um=(u0+u1)/2, vm=(v0+v1)/2, c=vdP(um,vm), gy=groundH(c.x,c.z), Q=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]], in0=[c.x,gy+h/2,c.z];
  const low=Math.min(...Q.map(q=>{ const p=vdP(q[0],q[1]); return groundH(p.x,p.z); }))-.4, top=gy+h, X=(u,v,y)=>{ const p=vdP(u,v); return [p.x,y,p.z]; };
  for(let i=0;i<4;i++){ const a=Q[i], b=Q[(i+1)%4], A=vdP(a[0],a[1]), C=vdP(b[0],b[1]), L=Math.hypot(C.x-A.x,C.z-A.z), ex=(C.x-A.x)/L, ez=(C.z-A.z)/L;
    sepsFace(B,X(a[0],a[1],low),X(b[0],b[1],low),X(b[0],b[1],top),X(a[0],a[1],top),in0,wall);
    const mx=(A.x+C.x)/2, mz=(A.z+C.z)/2; let nx=ez, nz=-ex; if((mx-c.x)*nx+(mz-c.z)*nz<0){ nx=-nx; nz=-nz; }
    const quad=(s,w,ya,yb,C2,o)=>sepsQuad(B,A.x+ex*s,A.z+ez*s,nx,nz,ex,ez,-w,w,ya,yb,c.x,c.z,C2,o);
    quad(L/2,L/2,low,gy+.35,SEPS_COL.concD,.05);
    if(win && L>win*1.6) for(let k=1, n=Math.floor(L/win);k<=n;k++){ const s=L*(k-.5)/n; if(i===2 && k===Math.ceil(n/2)) continue; quad(s,.6,gy+1.1,gy+2.2,k%3? SEPS_COL.glass : SEPS_COL.glassL,.06); }
    if(i===2 || (!win && i===0)) quad(L/2,win? .9 : .55,gy+.05,gy+2.15,SEPS_COL.dark,.07); }
  const o=.45;
  if(!rh){ sepsFace(B,X(u0-.15,v0-.15,top+.1),X(u1+.15,v0-.15,top+.1),X(u1+.15,v1+.15,top+.1),X(u0-.15,v1+.15,top+.1),[c.x,top-5,c.z],roof);
    for(let i=0;i<4;i++){ const a=Q[i], b=Q[(i+1)%4], g=q=>[q[0]+(q[0]>um? .15 : -.15), q[1]+(q[1]>vm? .15 : -.15)], A=g(a), C=g(b);
      sepsFace(B,X(A[0],A[1],top-.35),X(C[0],C[1],top-.35),X(C[0],C[1],top+.1),X(A[0],A[1],top+.1),in0,SEPS_COL.wallD); } }
  else { const R=ridge==='u', hw=(R? v1-v0 : u1-u0)/2, e=top-rh*o/hw;
    const P=(l,s,y)=>R? X(l,vm+s,y) : X(um+s,l,y), l0=(R? u0 : v0), l1=(R? u1 : v1);
    for(const s of [-1,1]){ sepsFace(B,P(l0-o,s*(hw+o),e),P(l1+o,s*(hw+o),e),P(l1+o,0,top+rh),P(l0-o,0,top+rh),[c.x,top-30,c.z],roof);
      sepsFace(B,P(l0-o,s*(hw+o),e),P(l1+o,s*(hw+o),e),P(l1+o,s*(hw+o),e-.22),P(l0-o,s*(hw+o),e-.22),in0,SEPS_COL.wallD); }
    for(const l of [l0,l1]) sepsFace(B,P(l,-hw,top),P(l,hw,top),P(l,0,top+rh),P(l,0,top+rh),in0,wall); }
  VD.nHouse++; }

/* ---------------- 400 kV ---------------- */
function vdYard400(K){
  for(const [v,us] of VD_ROWS) vdGantry(K,us.map(u=>[u,v]),VD_H.line,1);
  for(const [vc,hw,H,us] of VD_BUS){
    for(const u of us) vdGantry(K,[[u,vc-hw],[u,vc+hw]],H,.85);
    for(let i=0;i+1<us.length;i++) for(const s of [-6.5,0,6.5]) vdWire(K,[us[i],vc+s,H],[us[i+1],vc+s,H],us[i+1]-us[i]>30? 1.3 : .5,.09,2.6); }
  const busOf={ '-61':-69.7, '-32':-21.1, '-12':-21.1, '53.5':64.3, '79':64.3 };
  for(const Y of VD_BAYS){
    const rows=[...(Y.n? VD_ROW_N : []),...(Y.m? VD_ROW_MID : []),...(Y.s? VD_ROW_S : [])];
    for(const k of [-1,0,1]){ const u=Y.u+k*7.25, ug=Y.u+k*6.2; let last=null;
      for(const [v,kind] of rows){ const h=vdEq(K,kind,u,v,1,'v');
        if(last && v-last[1]<18) vdWire(K,last,[u,v,h],.25,.06);                                 // prepojenie strojov v poli
        const bv=busOf[v]; if(bv!==undefined) vdWire(K,[u,bv+k*6.5,VD_H.bus-.4],[u,v,h],.5,.06);   // zvod zo zbernice
        last=[u,v,h]; }
      for(let i=0;i+1<Y.hi.length;i++) vdWire(K,[ug,Y.hi[i],VD_H.line],[ug,Y.hi[i+1],VD_H.line],1.6,.08,3);
      if(Y.n) vdWire(K,[ug,-97,VD_H.line-.3],[u,-94,6.7],.2,.06);                                // zvod z koncového portálu
      if(Y.s) vdWire(K,[ug,95,VD_H.line-.3],[u,89,6.7],.2,.06); } }
  // priečne prepojenie zberníc v strede rozvodne (stroje ležia pozdĺž u)
  for(const vc of [-69.6,63.3]) for(const s of [-6.5,0,6.5]){ let last=null;
    for(const [u,kind] of [[-16,'post'],[-8,'disc'],[1,'cb'],[9,'ct'],[17,'disc'],[25.5,'post']]){ const h=vdEq(K,kind,u,vc+s,.9,'u');
      if(last) vdWire(K,last,[u,vc+s,h],.2,.06); last=[u,vc+s,h]; } }
  for(const u of [59.8,67,74.2]) vdSlab(K,u-2,u+2,76,83,VD_PADL);                                 // svetlé podklady v poli u = 67
  // betónové plochy pri vypínačoch a káblové kanály
  for(const [a,b,c,d] of [[-116,-100,-55,-42],[-69,-23,-54,-42],[33,76,-54,-42],[-116,-101,34,48],[-69,-24,35,48],[33,76,35,48],[-4,10,-80,-44],[-5,8,54,72],[-114,-104,-9,6]]) vdSlab(K,a,b,c,d,VD_PAD);
  for(const [u,a,b] of [[-112,-62,100],[-63.5,-97,100],[-31,-97,50],[-.5,-44,8],[38.5,-97,50],[70,-97,104],[85,10,101],[-125,10,102],[-73.8,10,106],[-11.8,10,104],[20.5,10,100]]) vdSlab(K,u-.7,u+.7,a,b,SEPS_COL.conc);
  vdSlab(K,-125,36,100.8,102.2,SEPS_COL.conc); vdSlab(K,46,86,100.8,102.2,SEPS_COL.conc); }

/* ---------------- 110 kV ---------------- */
function vdYard110(K){
  const run=(a,b,v)=>{ const p=[]; for(let u=a;u<=b+.5;u+=10) p.push([u,v]); vdGantry(K,p,VD_H.line1,.55); };
  run(273,313,78.4); run(323,353,78.4); run(223.5,313.5,108.8); run(323.5,383.5,108.8);
  for(const u of VD_BUS1U){ vdGantry(K,[[u,78.6],[u,88],[u,97]],VD_H.bus1,.5); vdGantry(K,[[u,107.2],[u,118]],VD_H.bus1,.5); }
  for(let i=0;i+1<VD_BUS1U.length;i++) for(const v of [80.3,82.8,85.3,89.6,92.1,94.6,110.4,112.9,115.4]) vdWire(K,[VD_BUS1U[i],v,VD_H.bus1],[VD_BUS1U[i+1],v,VD_H.bus1],.5,.06,1.2);
  for(const uc of VD_BAYS1) for(const k of [-1,0,1]){ const u=uc+k*2.9; let last=null;
    for(const [v,kind] of [[83.4,'disc'],[92.3,'disc'],[95.6,'ct'],[102.4,'cb'],[105.6,'ct'],[111.4,'disc']]){ const h=vdEq(K,kind,u,v,.5,'v');
      if(last) vdWire(K,last,[u,v,h],.1,.045); last=[u,v,h];
      if(v===83.4 || v===92.3 || v===111.4) vdWire(K,[u,(v===83.4? 82.8 : v===92.3? 92.1 : 112.9)+k*2.5,VD_H.bus1-.1],[u,v,h],.15,.045); } }
  for(const u of [273.5,285,294.5,304.6,314,334.5,344.6,354.5]){ const p=vdP(u,97.6); sepsBox(K.M,p.x,groundH(p.x,p.z)+.75,p.z,.45,.75,.3,VD_L[0],VD_L[1],SEPS_COL.wall); }   // rozvádzače polí
  vdSlab(K,234,273.5,96.4,113.5,VD_PADL); vdSlab(K,273.5,313,96.4,113.5,VD_PAD); vdSlab(K,323.5,374,96.4,113.5,VD_PAD);
  vdSlab(K,188,386,93.6,95.2,VD_PAD);
  // betónové cesty: od predpolia novej budovy okolo 110 kV časti (na východe oblúk)
  vdSlab(K,208,234,98.3,101.4,VD_ROADC); vdSlab(K,313,323.5,96.8,100.2,VD_PAD); vdSlab(K,374,384,98.6,101.8,VD_ROADC); vdSlab(K,208,380,122.9,126,VD_ROADC);
  for(let i=0;i<10;i++){ const a=Math.PI*(i/10-.5), b=Math.PI*((i+1)/10-.5), g=(t,r)=>vdP(380+Math.cos(t)*r*.85,112.3+Math.sin(t)*(r+2.2));
    sepsSlab(K.G,[g(a,8.4),g(b,8.4),g(b,11.5),g(a,11.5)],VD_ROADC); } }

/* ---------------- budovy, cesty pri bráne, plot ---------------- */
function vdSite(K){
  for(const b of VD.bld||[]){ const q=b.pts.map(p=>vdUV(p)), U=q.map(a=>a[0]), V=q.map(a=>a[1]), u0=Math.min(...U), u1=Math.max(...U), v0=Math.min(...V), v1=Math.max(...V), A=(u1-u0)*(v1-v0);
    if(A>300) vdHouse(K,u0,u1,v0,v1,5.4,1.6,'u',SEPS_COL.wall,VD_BLUE,4);                      // prevádzková budova, modrá strecha
    else if(u0>120 && A>100) vdHouse(K,u0,u1,v0,v1,4.4,.8,'v',SEPS_COL.wall,VD_ROOFL,0);       // sivá hala pri východnej ceste
    else if(u0>120) vdHouse(K,u0,u1,v0,v1,2.6,0,'u',SEPS_COL.steelD,SEPS_COL.dark,0);
    else if(A>110 && v0>30) vdHouse(K,u0,u1,v0,v1,6.7,0,'u',SEPS_COL.wall,VD_PALE,4);            // svetlá plochá strecha v strede
    else if(A>60) vdHouse(K,u0,u1,v0,v1,4.1,1.2,'v',SEPS_COL.wall,VD_BLUE,0);                    // domčeky ochrán (5×), modrá strecha
    else vdHouse(K,u0,u1,v0,v1,2.6,0,'u',SEPS_COL.body,SEPS_COL.steel,0); }                    // prístavky pri budove
  vdHouse(K,179,202,101.5,120.5,5,1.8,'u',VD_PALE,VD_NAVY,4);                                  // nová budova (ortofoto 2023)
  { const P=[[179,101.5],[202,101.5],[202,120.5],[179,120.5]].map(q=>vdP(q[0],q[1])), c=vdP(190.5,111), B={ pts:P, cx:c.x, cz:c.z, area:437, levels:1, type:'barrier', noRender:true, id:'vdnova', rad:16 };
    for(const p of [c,...P]) WORLD.bldGrid.add(p.x,p.z,B); }
  for(const [a,b,c,d] of [[171,208,97.4,101.5],[171,179,101.5,120.5],[202,208,101.5,120.5],[145,208,120.5,126.8],[176.5,184.5,67,97.4],[137.5,145,57,133],[185,189.5,85,91]]) vdSlab(K,a,b,c,d,VD_PADL);
  { const p=vdP(190.7,88), gy=groundH(p.x,p.z); sepsBox(K.M,p.x,gy+1.2,p.z,1.2,1.2,2.7,VD_L[0],VD_L[1],SEPS_COL.warn); sepsColl(p.x,p.z,2,'vdgen'); }   // oranžový kontajner
  { const p=vdP(177,65.5), gy=groundH(p.x,p.z); sepsBox(K.M,p.x,gy+.2,p.z,2.6,.4,2.6,VD_L[0],VD_L[1],SEPS_COL.conc);                                     // priehradový stožiar (výška odhad)
    sepsLeg(K.M,p.x,p.z,gy+.4,gy+30,1.8,.5,SEPS_COL.steel,3.4); sepsTube(K.M,p.x,gy+.4,p.z,p.x,gy+32,p.z,.2,6,SEPS_COL.steel); sepsColl(p.x,p.z,2.2,'vdmast'); }
  const F=vdFenceXZ(), gOut=[], gIn=[];   // medzera v plote: body po 2 m cez šírku brány; vnútorné brány nesmú otvoriť vonkajší plot
  for(const [u,v,w] of VD_GATES){ const al=Math.abs(u-135.4)<1 || u===210, gates=al? gIn : gOut;   // brány vo vnútorných plotoch ležia pozdĺž v
    for(let s=-w+3;s<=w-2.9;s+=2) gates.push(al? vdP(u,v+s) : vdP(u+s,v)); if(w<3) gates.push(vdP(u,v));
    for(const s of [-1,1]){ const p=al? vdP(u,v+s*(w+1.6)) : vdP(u+s*(w+1.6),v), gy=groundH(p.x,p.z); sepsBox(K.M,p.x,gy+1.4,p.z,.22,1.5,.22,VD_L[0],VD_L[1],SEPS_COL.steelD); sepsColl(p.x,p.z,.5,'vdg'+Math.round(p.x)+'_'+Math.round(p.z)); } }
  sepsFenceRun(K,F,true,gOut,2.6);
  for(const f of VD_FENCE_IN) sepsFenceRun(K,f.map(p=>vdP(p[0],p[1])),false,gIn,2.2);
  for(const u of [-125,-98,-28,28,62,92,120]) vdLamp(K,u,124.8);
  for(const u of [-113,-89,-59,-34,-9,21,46,73,98]) vdLamp(K,u,-122);
  for(const v of [-112,-94,-66,-37,-11,62,76,91,109]) vdLamp(K,122.5,v);
  for(const v of [-100,-62,-20,20,60,100]) vdLamp(K,-147,v);
  for(const u of [214,239,263,287,312,337,362,387]) vdLamp(K,u,61.5);
  for(const u of [239,264,291,312,338,366]) vdLamp(K,u,120.3); }

function vdBuild(){
  if(!WORLD || (WORLD.bounds && !pointInPoly(VD_O[0],VD_O[1],WORLD.bounds))) return;
  const K={ M:mochMeshBuf(), G:mochMeshBuf(), F:mochMeshBuf(), lamp:[], leaf:[], grp:new THREE.Group() };
  vdYard400(K); vdYard110(K); vdSite(K); sepsMeshes(K);
  console.log('ESt Veľký Ďur: '+VD.nGan+' polí portálov, '+VD.nEq+' strojov, '+VD.nHouse+' budov, '+VD.nLamp+' lámp, vrcholov '+(K.M.pos.length+K.G.pos.length+K.F.pos.length)/3); }
