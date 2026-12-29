'use strict';
// Levice 3D – ESt Levice: prepínacia stanica SEPS (400 kV) a nadväzujúca 110 kV rozvodňa severne od mesta
// pri Krížnom vrchu. Poloha je z OSM: plot areálu (way 657321090), vnútorné ploty a múr, areály oboch
// rozvodní (power=substation v data/power.js), portály na koncoch vedení a transformátory T401/T403
// (Etra, 350 MVA, 400/110/33 kV). Usporiadanie uličiek, priehradových stožiarov a strojov je prečítané
// z ortofota (2020, ~0,2 m/px); rozmery a detaily strojov sú ODHAD – areál nie je verejne prístupný.
// Konce vedení z data/power.js (podpery bez stožiara, vodiče končia v 12 m nad terénom) zachytávajú
// portály – inak by drôty končili vo vzduchu nad poľom. Stavba beží v staticBuild() – siete sa zlúčia.
const SEPS={ nPortal:0, nFrame:0, nSup:0, nBay:0, nMast:0, nTrafo:0, nGate:0, nHal:0, cx:0, cz:0, yards:[] };
const SEPS_BLD=[];                              // budovy v areáli (LLS pôdorysy) – kreslia sa ako haly
const SEPS_R=520;                              // m: polomer okolia stanice (čistenie stromov, hľadanie plôch)
const SEPS_C_LL=[48.233649,18.603220];         // stred areálu (OSM)
// plot areálu (OSM 657321090), vnútorné ploty (1369400261, 1369400263, 1369400265) a múr (1369400262)
const SEPS_FENCE=[[48.231932,18.60128],[48.232582,18.603345],[48.231718,18.603961],[48.232437,18.606237],[48.233533,18.605457],
  [48.234521,18.604752],[48.234547,18.604722],[48.234687,18.603683],[48.234826,18.602664],[48.234348,18.601173],
  [48.23433,18.601118],[48.234599,18.600918],[48.234641,18.600849],[48.234695,18.600607],[48.234557,18.600161],
  [48.234377,18.599575],[48.234343,18.599561],[48.232967,18.600548],[48.232295,18.601015]];
const SEPS_FENCE_IN=[[[48.234088,18.601423],[48.233787,18.601634],[48.234073,18.60254]],
  [[48.23433,18.601118],[48.234284,18.600968],[48.232964,18.601901]],
  [[48.232582,18.603345],[48.232635,18.603513],[48.23276,18.603425],[48.232821,18.60334],[48.23283,18.60329],
   [48.232821,18.60324],[48.232611,18.60257],[48.232544,18.602347],[48.232704,18.602234]]];
const SEPS_WALL=[[48.234088,18.601423],[48.234368,18.602332],[48.234073,18.60254]];
// transformátory (OSM 11341474273, 11341474272); výkon a napätie z OSM, tvar je odhad
const SEPS_TRAFO=[{ ref:'T401', ll:[48.2331,18.602193] }, { ref:'T403', ll:[48.233596,18.601839] }];
const SEPS_COL={ gravel:new THREE.Color(0xb9b5aa), conc:new THREE.Color(0xcac7c0), concD:new THREE.Color(0x9d9a93),
  steel:new THREE.Color(0xa8aeb2), steelD:new THREE.Color(0x767d82), alu:new THREE.Color(0xc9cdcf),
  body:new THREE.Color(0x9aa4a8), bodyD:new THREE.Color(0x6f7880), bush:new THREE.Color(0x8a6a4d),
  dark:new THREE.Color(0x4d5459), sand:new THREE.Color(0xc3b492), warn:new THREE.Color(0xcf6a24),
  wall:new THREE.Color(0xcdcbc4), wallD:new THREE.Color(0x93908a), roof:new THREE.Color(0x8e9296), roofT:new THREE.Color(0xb2603f),
  glass:new THREE.Color(0x464f57), glassL:new THREE.Color(0x484f59) };   // glassL = to isté sklo, ale v noci svieti (signál pre shader)

/* ---------------- primitívy (všetko do jedného bufferu s farbou vrchola) ---------------- */
function sepsFace(B,p0,p1,p2,p3,cen,C){   // štvoruholník; normála sa preklopí tak, aby miera od stredu (cen)
  const ax=p1[0]-p0[0], ay=p1[1]-p0[1], az=p1[2]-p0[2], bx=p3[0]-p0[0], by=p3[1]-p0[1], bz=p3[2]-p0[2];
  let n=[ay*bz-az*by, az*bx-ax*bz, ax*by-ay*bx]; const l=Math.hypot(n[0],n[1],n[2])||1; n=[n[0]/l,n[1]/l,n[2]/l];
  const mx=(p0[0]+p2[0])/2-cen[0], my=(p0[1]+p2[1])/2-cen[1], mz=(p0[2]+p2[2])/2-cen[2];
  let ord=[0,1,2,0,2,3];
  if(n[0]*mx+n[1]*my+n[2]*mz<0){ n=[-n[0],-n[1],-n[2]]; ord=[0,3,2,0,2,1]; }
  const P=[p0,p1,p2,p3];
  for(const i of ord){ const p=P[i]; B.pos.push(p[0],p[1],p[2]); B.nrm.push(n[0],n[1],n[2]);
    B.uv.push((p[0]+p[2])/4, p[1]/4); B.col.push(C.r,C.g,C.b); } }
function sepsBox(B,x,y,z,hx,hy,hz,ux,uz,C){   // kváder: polovičné rozmery, os x podľa (ux,uz), y zvislo
  const nx=-uz, nz=ux, P=[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]]
    .map(([a,b,c])=>[x+ux*a*hx+nx*c*hz, y+b*hy, z+uz*a*hx+nz*c*hz]);
  for(const f of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]) sepsFace(B,P[f[0]],P[f[1]],P[f[2]],P[f[3]],[x,y,z],C); }
// betónová plošina prispôsobená terénu (rohy v vlastnej výške terénu, aby sa nenadvíjala).
// UV sa počítajú v metroch od rohu – na vodorovnej doske by všeobecné UV z sepsFace boli takmer
// konštantné a textúra by sa vzorkovala pozdĺž jednej čiary (vyzerá to ako rebrovanie).
function sepsSlab(B,pts,C){ const P=pts.map(p=>[p.x,groundH(p.x,p.z)+0.14,p.z]);
  const ax=Math.hypot(P[1][0]-P[0][0],P[1][2]-P[0][2]), az=Math.hypot(P[3][0]-P[0][0],P[3][2]-P[0][2]);
  if(ax<0.2||az<0.2) return;
  // poradí telies tak, aby trojuholníky boli z pohľadu zdola-nahor proti smeru hodinových ručičiek
  const cr=(P[1][0]-P[0][0])*(P[3][2]-P[0][2])-(P[1][2]-P[0][2])*(P[3][0]-P[0][0]);
  const ord=cr>0? [0,3,2,0,2,1] : [0,1,2,0,2,3];
  const U=[[0,0],[ax/6,0],[ax/6,az/6],[0,az/6]];
  for(const i of ord){ B.pos.push(P[i][0],P[i][1],P[i][2]); B.nrm.push(0,1,0);
    B.uv.push(U[i][0],U[i][1]); B.col.push(C.r,C.g,C.b); } }
function sepsTube(B,ax,ay,az,bx,by,bz,r,seg,C){   // valec pozdĺž úsečky (bez podstáv)
  const dx=bx-ax, dy=by-ay, dz=bz-az, L=Math.hypot(dx,dy,dz); if(L<1e-3) return;
  const ux=dx/L, uy=dy/L, uz=dz/L;
  let px,py,pz; if(Math.abs(uy)<0.9){ const l=Math.hypot(ux,uz)||1; px=uz/l; py=0; pz=-ux/l; } else { px=1; py=0; pz=0; }
  let qx=uy*pz-uz*py, qy=uz*px-ux*pz, qz=ux*py-uy*px; const ql=Math.hypot(qx,qy,qz)||1; qx/=ql; qy/=ql; qz/=ql;
  const n=Math.max(3,seg||6);
  for(let i=0;i<n;i++){ const a0=i/n*Math.PI*2, a1=(i+1)/n*Math.PI*2;
    const c0=Math.cos(a0)*r, s0=Math.sin(a0)*r, c1=Math.cos(a1)*r, s1=Math.sin(a1)*r;
    const P=(t,c,s)=>[ax+dx*t+px*c+qx*s, ay+dy*t+py*c+qy*s, az+dz*t+pz*c+qz*s];
    sepsFace(B,P(0,c0,s0),P(1,c0,s0),P(1,c1,s1),P(0,c1,s1),
      [ax+dx*0.5+px*(c0+c1)/2+qx*(s0+s1)/2, ay+dy*0.5, az+dz*0.5+pz*(c0+c1)/2+qz*(s0+s1)/2], C); } }
function sepsCyl(B,x,y0,z,y1,r,C){ sepsTube(B,x,y0,z,x,y1,z,r,6,C); }          // zvislý valec
function sepsIns(B,x,y0,z,h,r,C){   // stĺpec izolátora: teleso a dva taniere
  sepsCyl(B,x,y0,z,y0+h,r,C||SEPS_COL.bodyD);
  for(let i=1;i<=2;i++){ const y=y0+h*i/2.6; sepsCyl(B,x,y,z,y+0.1,r*2.2,C||SEPS_COL.body); } }
// kábel s prevismom medzi dvoma bodmi
function sepsWire(B,ax,ay,az,bx,by,bz,sag,r,C){
  const n=Math.max(2,Math.round(Math.hypot(bx-ax,bz-az)/9)); let px=ax,py=ay,pz=az;
  for(let i=1;i<=n;i++){ const t=i/n, s=4*t*(1-t)*sag;
    const x=ax+(bx-ax)*t, y=ay+(by-ay)*t-s, z=az+(bz-az)*t;
    sepsTube(B,px,py,pz,x,y,z,r||0.09,4,C||SEPS_COL.alu); px=x; py=y; pz=z; } }
// priehradový stĺpec: štyri nohy, vodorovné pásy a kríže striedavo na dvoch stenách
function sepsLeg(B,x,z,y0,y1,w0,w1,C,ps){
  const hw=y=>w0+(w1-w0)*(y-y0)/Math.max(0.1,y1-y0);
  // ps: výška panela mriežky – úzke nohy potrebujú hustejšie výstuhy, inak vyzerajú ako drôtence
  const lv=[]; for(let y=y0;y<y1-0.6;){ lv.push(y); y+=Math.max(ps||4.4,hw(y)*2.6); } lv.push(y1);
  const cor=y=>{ const h=hw(y); return [[x+h,y,z+h],[x-h,y,z+h],[x-h,y,z-h],[x+h,y,z-h]]; };
  // zvislé pásy idú nepretržite od päty po hlavu – po segmentoch by boli len zbytočné vrcholy
  const A=cor(y0), Bq=cor(y1);
  for(let k=0;k<4;k++) sepsBeam(B,A[k][0],A[k][1],A[k][2], Bq[k][0],Bq[k][1],Bq[k][2],0.16,C);
  for(let i=0;i<lv.length-1;i++){ const P=cor(lv[i]), Q=cor(lv[i+1]);
    for(let k=0;k<4;k++) if(i%2===k%2) sepsBeam(B,P[k][0],P[k][1],P[k][2], Q[(k+1)%4][0],Q[(k+1)%4][1],Q[(k+1)%4][2],0.12,C); } }
function sepsBeam(B,x0,y0,z0,x1,y1,z1,w,C){   // hranol medzi dvoma bodmi
  const dx=x1-x0, dy=y1-y0, dz=z1-z0, L=Math.hypot(dx,dy,dz); if(L<1e-3) return;
  const ux=dx/L, uy=dy/L, uz=dz/L;
  let px,py,pz; if(Math.abs(uy)<0.9){ const l=Math.hypot(ux,uz)||1; px=uz/l; py=0; pz=-ux/l; } else { px=1; py=0; pz=0; }
  let qx=uy*pz-uz*py, qy=uz*px-ux*pz, qz=ux*py-uy*px; const ql=Math.hypot(qx,qy,qz)||1; qx/=ql; qy/=ql; qz/=ql;
  const h=w/2, E=(t,a,b)=>[x0+dx*t+(px*a+qx*b)*h, y0+dy*t+(py*a+qy*b)*h, z0+dz*t+(pz*a+qz*b)*h];
  const P=[[0,1,1],[1,1,1],[1,-1,1],[0,-1,1],[0,1,-1],[1,1,-1],[1,-1,-1],[0,-1,-1]].map(([t,a,b])=>E(t,a,b));
  // bez čiel (hranoly končia v spojoch, čelo by nebolo vidno) – ušetrí tretinu vrcholov mriežok
  for(const f of [[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])
    sepsFace(B,P[f[0]],P[f[1]],P[f[2]],P[f[3]],[x0+dx/2,y0+dy/2,z0+dz/2],C); }
// vodorovný obdĺžnik v súradniciach uličky (používa osi „at" stožiaroviska)
function sepsColl(x,z,r,id){   // kolízia pre auto (typ barrier – nedá sa prejst)
  const h=Math.max(0.6,r);
  WORLD.bldGrid.add(x,z,{ pts:[{x:x-h,z:z-h},{x:x+h,z:z-h},{x:x+h,z:z+h},{x:x-h,z:z+h}],
    cx:x, cz:z, area:4*h*h, levels:0, type:'barrier', noRender:true, id }); }
// najmenšia vzdialenosť bodu od obrysu stavby (vnútri 0)
function sepsBldDist(x,z,b){ const P=b.pts; if(!P || P.length<3) return Math.hypot(b.cx-x,b.cz-z);
  if(pointInPoly(x,z,P)) return 0; let d=1e9;
  for(let i=0,j=P.length-1;i<P.length;j=i++){ const a=P[j], c=P[i];
    const dx=c.x-a.x, dz=c.z-a.z, l2=dx*dx+dz*dz;
    const t=l2? Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l2)) : 0;
    d=Math.min(d, Math.hypot(x-a.x-dx*t, z-a.z-dz*t)); }
  return d; }
// stojí tu nejaká kreslená stavba? (portály a stroje nesmú stáť v budove)
function sepsBld(x,z,r){ const qb=sepsBld.q||(sepsBld.q=[]);
  WORLD.bldGrid.query(x,z,qb);
  for(const b of qb) if(!b.noRender && !b.pool && sepsBldDist(x,z,b)<r) return true;
  return false; }

/* ---------------- diely ---------------- */
// priehradový portál: dva stĺpy a priehradová konzola s izolátormi (ux,uz = smer konzoly,
// ph = vodiče [vzdialenosť od stredu, výška])
// konzola s izolátormi – spoločná pre portál aj stĺp (truss = priehradová, inak jednoduchá)
function sepsArm(B,x,z,ux,uz,yc,hw,ph,truss){
  const yt=yc+0.9;
  for(const o of [-1.2,1.2]){                     // dve vodorovné nosníky konzoly
    sepsBeam(B,x-ux*hw-uz*o,yc,z-uz*hw+ux*o, x+ux*hw-uz*o,yc,z+uz*hw+ux*o,0.2,SEPS_COL.steel);
    if(!truss) continue;
    sepsBeam(B,x-ux*hw-uz*o,yt,z-uz*hw+ux*o, x+ux*hw-uz*o,yt,z+uz*hw+ux*o,0.14,SEPS_COL.steel);
    for(let t=-hw;t<hw-0.5;t+=3.2){ const t2=Math.min(t+1.6,hw), t3=Math.min(t+3.2,hw);
      sepsBeam(B,x+ux*t-uz*o,yc,z+uz*t+ux*o, x+ux*t2-uz*o,yt,z+uz*t2+ux*o,0.11,SEPS_COL.steel);
      if(t3<=hw) sepsBeam(B,x+ux*t2-uz*o,yt,z+uz*t2+ux*o, x+ux*t3-uz*o,yc,z+uz*t3+ux*o,0.11,SEPS_COL.steel); } }
  for(const p of ph){ const px=x+ux*p[0], pz=z+uz*p[0];                // príchytky a izolátory fáz
    sepsBeam(B,px-uz*1.2,yc,pz+ux*1.2, px-uz*1.2,p[1]-0.2,pz+ux*1.2,0.1,SEPS_COL.steelD);
    sepsBeam(B,px+uz*1.2,yc,pz-ux*1.2, px+uz*1.2,p[1]-0.2,pz-ux*1.2,0.1,SEPS_COL.steelD);
    sepsIns(B,px,p[1]-0.5,pz,0.8,0.17,SEPS_COL.bush); } }
function sepsGantry(K,x,z,ux,uz,H,ph,collR){
  const B=K.M, gy=groundH(x,z), hw=Math.max.apply(null,ph.map(p=>Math.abs(p[0])))+2.6, yt=gy+H+0.3;
  for(const s of [-1,1]) sepsLeg(B,x+ux*hw*s,z+uz*hw*s,gy,gy+H,1.1,0.6,SEPS_COL.steel);
  sepsArm(B,x,z,ux,uz,gy+H-0.6,hw,ph,true);
  sepsBeam(B,x-ux*3,yt,z-uz*3,x,gy+H+2.6,z,0.09,SEPS_COL.steelD);      // hrot na zemniace lano
  sepsBeam(B,x+ux*3,yt,z+uz*3,x,gy+H+2.6,z,0.09,SEPS_COL.steelD);
  if(collR) for(const s of [-1,1]){ const px=x+ux*hw*s, pz=z+uz*hw*s;   // prekážkou sú nohy, pod portál sa prejde
    sepsColl(px,pz,1.3,'sepg'+Math.round(px)+'_'+Math.round(pz)); }
  SEPS.nFrame++; }
// stĺp s priečnou konzolou (jedna mriežková noha) – nosič fáz v strojovej uličke, lacnejší ako portál
function sepsSup(K,x,z,ux,uz,H,ph){
  const gy=groundH(x,z), hw=Math.max.apply(null,ph.map(p=>Math.abs(p[0])))+1.7, yt=gy+H+0.4;
  sepsLeg(K.M,x,z,gy,gy+H,1.0,0.5,SEPS_COL.steel,3.0);
  sepsArm(K.M,x,z,ux,uz,gy+H-0.5,hw,ph,false);
  sepsBeam(K.M,x-ux*1.6,yt,z-uz*1.6,x,gy+H+2.2,z,0.08,SEPS_COL.steelD);
  sepsBeam(K.M,x+ux*1.6,yt,z+uz*1.6,x,gy+H+2.2,z,0.08,SEPS_COL.steelD);
  sepsColl(x,z,1.1,'sepsu'+Math.round(x)+'_'+Math.round(z));
  SEPS.nSup++; }
// stožiar s reflektorom (v noci svieti hlava – material userData.glow)
function sepsMast(K,x,z,H){
  const B=K.M, gy=groundH(x,z);
  sepsLeg(B,x,z,gy,gy+H-2.6,0.95,0.35,SEPS_COL.steel,3.2);
  sepsBeam(B,x,gy+H-2.6,z,x,gy+H,z,0.14,SEPS_COL.steelD);
  sepsBox(B,x,gy+H-2.3,z,0.55,0.2,0.36,1,0,SEPS_COL.dark);
  sepsBox(B,x,gy+H-2.62,z,0.44,0.07,0.27,1,0,SEPS_COL.warn);
  K.lamp.push(x,gy+H-2.6,z);
  sepsColl(x,z,1.3,'sepm'+Math.round(x)+'_'+Math.round(z));
  SEPS.nMast++; }
// stroj v uličke: podstavec, odpojovač, prúdové meniče, vypínač (ux,uz = smer uličky, atn = rozstup meničov)
function sepsBay(K,x,z,ux,uz,atn){
  const B=K.M, gy=groundH(x,z);
  sepsBox(B,x,gy+0.45,z,2.1,0.35,1.3,ux,uz,SEPS_COL.concD);
  for(const s of [-1,1]){ sepsIns(B,x+ux*1.6*s,gy+0.8,z+uz*1.6*s,1.5,0.19,SEPS_COL.bodyD);
    sepsCyl(B,x+ux*1.6*s,gy+2.35,z+uz*1.6*s,gy+2.55,0.1,SEPS_COL.alu); }
  sepsBeam(B,x+ux*1.6,gy+2.45,z+uz*1.6, x-ux*1.6,gy+2.45,z-uz*1.6,0.13,SEPS_COL.alu);   // nož odpojovača
  for(const s of [-1,0,1]) sepsIns(B,x+uz*atn*s,gy+0.8,z-ux*atn*s,1.15,0.14,SEPS_COL.bush);
  sepsBox(B,x-ux*2.7,gy+0.35,z-uz*2.7,1.0,0.35,0.8,ux,uz,SEPS_COL.concD);   // podstavec vypínača
  sepsBox(B,x-ux*2.7,gy+1.2,z-uz*2.7,0.9,0.5,0.7,ux,uz,SEPS_COL.dark);
  sepsBox(B,x+ux*2.8,gy+0.95,z+uz*2.8,0.6,0.5,0.45,ux,uz,SEPS_COL.steelD);
  SEPS.nBay++; }
// výkonový transformátor (T401/T403): ochytávacia nádrž, telo s chladičmi, priechodky, brány nad ním
function sepsTrafo(K,x,z,ux,uz,tag){
  const B=K.M, gy=groundH(x,z), at=(a,b)=>({ x:x+ux*a-uz*b, z:z+uz*a+ux*b });
  const box=(a,b,hx,hy,hz,y,C)=>{ const p=at(a,b); sepsBox(B,p.x,gy+y,p.z,hx,hy,hz,ux,uz,C); };
  box(0,0,13.5,0.55,9,0.55,SEPS_COL.conc);                       // plošina
  box(0,-11.5,11,0.5,7.5,0.5,SEPS_COL.sand); box(0,11.5,11,0.5,7.5,0.5,SEPS_COL.sand);   // nádrž na olej (štrk)
  for(const s of [-1,1]) box(s*4.4,0,4.2,4.7,3.4,5.6,SEPS_COL.body);                      // dve nádrže
  box(0,0,3.4,5.5,2.6,6.2,SEPS_COL.bodyD);                                                // jadro
  for(const s of [-1,1]) for(let i=-3;i<=3;i++) box(s*5.6,i*1.05,0.26,3.9,0.4,5.4,SEPS_COL.steelD);   // chladiče
  const c1=at(-3.4,0), c2=at(3.4,0);
  sepsTube(B,c1.x,gy+11.6,c1.z, c2.x,gy+11.6,c2.z,0.85,8,SEPS_COL.steel);                 // konzervačná nádrž
  box(0,0,5.2,0.12,1.2,10.2,SEPS_COL.steelD);                                             // obslužná plošina
  for(const i of [-1,0,1]){                                                                // priechodky
    sepsIns(B,at(0,i*2.4).x,gy+10.4,at(0,i*2.4).z,4.6,0.3,SEPS_COL.bush);                  // 400 kV
    sepsIns(B,at(-7.6,i*2.2).x,gy+10.4,at(-7.6,i*2.2).z,2.6,0.24,SEPS_COL.bush);           // 110 kV
    sepsIns(B,at(7.6,i*2.2).x,gy+10.4,at(7.6,i*2.2).z,1.9,0.2,SEPS_COL.bush); }            // 33 kV
  const arm=[-uz,ux];                                                                // smer konzoly brány (popri priechodkach)
  for(const s of [-1,1]){                                                            // brány a prívody
    const g=at(s*11.5,0), ya=groundH(g.x,g.z);
    sepsGantry(K,g.x,g.z,arm[0],arm[1],17,[[-4.8,ya+14.6],[0,ya+14.6],[4.8,ya+14.6]],0);
    for(const i of [-1,0,1]){ const t=at(0,i*2.4);                                   // 400 kV z konzoly na priechodky
      sepsWire(B,g.x+arm[0]*i*4.8,ya+14.6,g.z+arm[1]*i*4.8, t.x,gy+15.0,t.z,0.4,0.09,SEPS_COL.alu); }
    for(const i of [-1,0,1]){ const t=at(s*7.6,i*2.2), lo=at(s*11.5,i*4.4);          // 110 kV k bráne
      sepsWire(B,lo.x,ya+11.4,lo.z, t.x,gy+13.0,t.z,0.3,0.08,SEPS_COL.alu); } }
  const k=at(0,13.5); sepsBox(B,k.x,gy+1.7,k.z,2.8,1.7,1.9,ux,uz,SEPS_COL.concD);          // rozvádzač
  sepsColl(x,z,9.5,'septrafo'+tag);
  SEPS.nTrafo++; }
// koniec vedenia v areáli: portál presne v miestach úchytu vodičov z data/power.js + odpojovače za ním
function sepsTerminal(K,T){
  const B=K.M, offs=(T.cab>=6? POWER_SPEC.none.c6 : POWER_SPEC.none.c3), gy=groundH(T.x,T.z);
  const lat=[T.dz,-T.dx], inw=[T.dx,T.dz], yw=gy+POWER_SPEC.none.c3[0][1];
  const ph=offs.map(o=>[o[0], yw]), w=Math.max.apply(null,offs.map(o=>Math.abs(o[0])))+4.5;
  const cr=(a,b)=>({ x:T.x+lat[0]*a+inw[0]*b, z:T.z+lat[1]*a+inw[1]*b });   // plošina pod portálom a odpojovačmi
  sepsSlab(K.G,[cr(-w,-3),cr(w,-3),cr(w,24),cr(-w,24)],SEPS_COL.conc);
  sepsGantry(K,T.x,T.z,lat[0],lat[1],yw-gy+1.2,ph,1);
  // pokračovanie do vnútra areálu: podpery s izolátormi a zvod k strojovnei uličke
  const d=15, y2=gy+7.4;
  for(const o of offs){ const px=T.x+lat[0]*o[0]+inw[0]*d, pz=T.z+lat[1]*o[0]+inw[1]*d;
    sepsLeg(B,px,pz,gy,y2-0.4,0.6,0.35,SEPS_COL.steel,2.6);
    sepsIns(B,px,y2-0.5,pz,0.8,0.17,SEPS_COL.bush);
    sepsColl(px,pz,1.0,'sept'+Math.round(px)+'_'+Math.round(pz));
    sepsWire(B,T.x+lat[0]*o[0],yw,T.z+lat[1]*o[0], px,y2,pz,0.5,0.09,SEPS_COL.alu);
    sepsWire(B,px,y2,pz, px+inw[0]*13,y2-0.6,pz+inw[1]*13,0.35,0.09,SEPS_COL.alu);
    const ex=px+inw[0]*13, ez=pz+inw[1]*13;
    sepsBox(B,ex,groundH(ex,ez)+0.9,ez,0.8,0.8,0.6,inw[0],inw[1],SEPS_COL.dark); }
  SEPS.nPortal++; }

/* ---------------- plot, brány, múr ---------------- */
function sepsSegSeg(p,q,a,c){   // prienik úsečiek (bod alebo null)
  const rx=q.x-p.x, rz=q.z-p.z, sx=c.x-a.x, sz=c.z-a.z, den=rx*sz-rz*sx;
  if(Math.abs(den)<1e-9) return null;
  const t=((a.x-p.x)*sz-(a.z-p.z)*sx)/den, u=((a.x-p.x)*rz-(a.z-p.z)*rx)/den;
  if(t<-0.02||t>1.02||u<-0.02||u>1.02) return null;
  return { x:p.x+rx*t, z:p.z+rz*t }; }
// brány: kde cesta pretína plot (OSM – cesty idú cez plot, tam je vjazd)
function sepsGates(fence){
  const out=[];
  for(const r of WORLD.roads){ if(!r.pts.some(p=>Math.hypot(p.x-SEPS.cx,p.z-SEPS.cz)<SEPS_R)) continue;
    for(let i=0;i+1<r.pts.length;i++) for(let k=0;k<fence.length;k++){
      const q=sepsSegSeg(r.pts[i],r.pts[i+1],fence[k],fence[(k+1)%fence.length]);
      if(q && !out.some(o=>Math.hypot(o.x-q.x,o.z-q.z)<16)) out.push(q); } }
  return out; }
// pletivový plot po lomenej čiare: pletivo + stĺpiky + kolízia; medzery pri bránach
function sepsFenceRun(K,pts,closed,gates,H){
  const B=K.F, piece=3, n=pts.length, lim=closed? n : n-1;
  for(let k=0;k<lim;k++){ const a=pts[k], c=pts[(k+1)%n];
    let dx=c.x-a.x, dz=c.z-a.z; const L=Math.hypot(dx,dz); if(L<0.3) continue;
    dx/=L; dz/=L; const ox=dz*0.16, oz=-dx*0.16;
    const m=Math.max(1,Math.round(L/piece)), pl=L/m, open=i=>{ const t=(i+.5)*pl; return gates.some(g=>Math.hypot(g.x-a.x-dx*t,g.z-a.z-dz*t)<5.4); };
    for(let i=0;i<m;i++){ const t0=i*pl, t1=(i+1)*pl;
      const ax=a.x+dx*t0, az=a.z+dz*t0, cx=a.x+dx*t1, cz=a.z+dz*t1;
      if(open(i)) continue;
      const ga=groundH(ax,az), gc=groundH(cx,cz), v=[[ax,ga-0.06,az],[cx,gc-0.06,cz],[cx,gc+H,cz],[ax,ga+H,az]], U=[[0,0],[pl/2,0],[pl/2,1],[0,1]];
      for(const j of [0,1,2,0,2,3]){ B.pos.push(v[j][0],v[j][1],v[j][2]); B.uv.push(U[j][0],U[j][1]); B.nrm.push(dz,0,-dx); B.col.push(1,1,1); }
      const mlx=(ax+cx)/2, mlz=(az+cz)/2, FK=K.fk||(K.fk={ posts:[] }); FK.posts.push([mlx,(ga+gc)/2,mlz,H]);
      WORLD.bldGrid.add(mlx,mlz,{ pts:[{x:ax+ox,z:az+oz},{x:cx+ox,z:cz+oz},{x:cx-ox,z:cz-oz},{x:ax-ox,z:az-oz}],      // každé pole zvlášť, auto ich prerazí (knock.js)
        cx:mlx, cz:mlz, area:pl*0.3, levels:0, type:'barrier', noRender:true, id:'sepf'+Math.round(mlx)+'_'+Math.round(mlz), rad:pl/2+1, knock:knockFence(FK,B.pos.length/3-6,FK.posts.length-1,mlx,mlz,dz,-dx), knockKind:'fence' }); } } }
// múr (OSM barrier=wall): betónová stena s povrchovou úpravou
function sepsWallRun(K,pts){
  const B=K.M, n=pts.length;
  for(let k=0;k+1<n;k++){ const a=pts[k], c=pts[k+1], dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<0.3) continue;
    const ux=dx/L, uz=dz/L, gy=Math.min(groundH(a.x,a.z),groundH(c.x,c.z));
    sepsBox(B,(a.x+c.x)/2,gy+1.3,(a.z+c.z)/2,L/2,1.3,0.22,ux,uz,SEPS_COL.concD);
    for(let s=0;s<L;s+=4) sepsColl(a.x+dx/L*s, a.z+dz/L*s, 0.6, 'sepw'+Math.round(a.x+dx/L*s)+'_'+Math.round(a.z+dz/L*s)); } }
// brána: betónové stĺpy, otvorené krídlo posunuté pozdĺž plotu a závorou pri menšom vjazde
function sepsGate(K,fence,g){
  let best=null, bd=1e9;
  for(let k=0;k<fence.length;k++){ const a=fence[k], c=fence[(k+1)%fence.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<0.3) continue;
    const t=Math.max(0,Math.min(1,((g.x-a.x)*(c.x-a.x)+(g.z-a.z)*(c.z-a.z))/(L*L)));
    const px=a.x+(c.x-a.x)*t, pz=a.z+(c.z-a.z)*t, d=Math.hypot(g.x-px,g.z-pz);
    if(d<bd){ bd=d; best={ a, c, L, ux:(c.x-a.x)/L, uz:(c.z-a.z)/L }; } }
  if(!best || bd>8) return;
  const rx=best.ux, rz=best.uz, nx=-rz, nz=rx;
  let hw=3.4; const near=[]; if(WORLD.roadGrid) WORLD.roadGrid.query(g.x,g.z,near);
  for(const sg of near){ const c=segClosest(g.x,g.z,sg.ax,sg.az,sg.bx,sg.bz); if(c.d<sg.hw+1.5) hw=Math.max(hw, sg.hw+0.9); }
  const gy=groundH(g.x,g.z);
  for(const s of [-1,1]){ const px=g.x+nx*hw*s, pz=g.z+nz*hw*s;
    sepsBox(K.M,px,gy+1.6,pz,0.28,1.6,0.28,rx,rz,SEPS_COL.concD);
    sepsColl(px,pz,0.5,'sepgp'+Math.round(px)+'_'+Math.round(pz)); }
  // krídlo odsunuté do strany (brána je otvorená)
  const lx=g.x-rx*(hw*2.1)+nx*0.25, lz=g.z-rz*(hw*2.1)+nz*0.25;
  K.leaf.push({ x:lx, z:lz, y:groundH(lx,lz)+1.35, a:Math.atan2(-rx,-rz), w:hw*2 });
  SEPS.nGate++; }

/* ---------------- prevádzkové budovy areálu ---------------- */
// Pôdorysy sú z LLS (data/buildings), generický renderer by im ale dal obytnú fasádu a veža by v
// rozvodni vyzerala absurdne – preto majú plochú strechu, jednoduchú stenu a výšku max. 3 podlažia.
// Farba strechy: úzke dlhé budovy mimo rozvodní majú podľa ortofota terakotové sedlo, v areáli a haly
// plochú sivú (ODHAD – ide o ploché strechy). Fasáda: sokel, rad okien a dvere, žiadne nápisy.
function sepsHall(K,b,inYard){
  const P=b.pts; if(!P || P.length<4) return;
  let cx=0,cz=0; for(const p of P){ cx+=p.x; cz+=p.z; } cx/=P.length; cz/=P.length;
  // výška: podlažia z LLS, ale malá technická budova nesmie byť vysoká (podľa ortofota sú drobné objekty jednoposchodové)
  const mos=b.id===58396750, L= mos || b.id===1369400269? 10.9 : Math.min(10.5, Math.max(3.0, Math.min((b.levels||1)*3.1, 2.8+Math.sqrt(b.area||100)*0.30)));
  let le=0, ux=1, uz=0;                                   // najdlhšia hrana → orientácia a polovičná šírka
  for(let i=0;i<P.length;i++){ const A=P[i], C=P[(i+1)%P.length], d=Math.hypot(C.x-A.x,C.z-A.z);
    if(d>le){ le=d; ux=(C.x-A.x)/d; uz=(C.z-A.z)/d; } }
  // strecha: v prevádzkovom areáli plochá sivá (bunda), mimo neho aj škridlová – nikdy nie obytná
  const roof=(!inYard && le/Math.max(0.1,2*w0(b,cx,cz,uz,ux))>2.2 && b.area<1600)? SEPS_COL.roofT : SEPS_COL.roof;
  const sg=sepsRingSign(P), wy=p=>groundH(p.x,p.z)+L;
  for(let i=0;i<P.length;i++){ const A=P[i], C=P[(i+1)%P.length], ya=wy(A), yc=wy(C);
    let ex=C.x-A.x, ez=C.z-A.z; const el=Math.hypot(ex,ez)||1; ex/=el; ez/=el;
    const nx=sg*ez, nz=-sg*ex;                            // vonkajšia normála (rímsa nesmie kopírovať stenu – bojuje o hĺbku)
    const inn=[(A.x+C.x)/2-nx*12, L*0.5, (A.z+C.z)/2-nz*12];   // sepsFace klopnormálu podľa bodu vo vnútri
    sepsFace(K.M,[A.x,groundH(A.x,A.z)-0.3,A.z],[C.x,groundH(C.x,C.z)-0.3,C.z],[C.x,yc,C.z],[A.x,ya,A.z],inn,SEPS_COL.wall);
    const o=0.16;
    sepsFace(K.M,[A.x+nx*o,ya,A.z+nz*o],[C.x+nx*o,yc,C.z+nz*o],[C.x+nx*o,yc-0.7,C.z+nz*o],[A.x+nx*o,ya-0.7,A.z+nz*o],[inn[0],ya,inn[2]],SEPS_COL.wallD); }   // rímsa
  sepsHallPlinth(K,P,sg);
  if(mos) sepsMosHall(K,P,L,sg); else sepsHallWindows(K,P,L,sg,SEPS.nHal);
  const y=groundH(cx,cz)+L+0.14;
  // strecha: trojuholníky z reálnej triangulácie pôdorysu (veterník z ťažiska by pri konkávnom
  // pôdorysne presahoval mimo stien – vyzeralo by to ako chvějúca sa doska)
  let tri=null;
  try{ const V=P.map(p=>new THREE.Vector2(p.x,p.z)); tri=THREE.ShapeUtils.triangulateShape(V,[]); }catch(e){ tri=null; }
  if(tri&&tri.length) for(const t of tri){ const i=t.a!==undefined? [t.a,t.b,t.c] : t, q=k=>[P[i[k]].x,y,P[i[k]].z];
    sepsFace(K.M,q(0),q(1),q(2),q(2),[cx,y-6,cz],roof); }
  else for(let i=1;i+1<P.length;i++)
    sepsFace(K.M,[cx,y,cz],[P[0].x,y,P[0].z],[P[i].x,y,P[i].z],[P[i+1].x,y,P[i+1].z],[cx,y-6,cz],roof);
  SEPS.nHal++; }   // kolíziu drží pôvodný pôdorys v bldGrid (mení sa len kreslenie)
// orientácia pôdorysu (+1 = proti smeru hod. ručičiek v rovine x/z). Ťažisko sa na zistenie vonkajšej
// strany nedá použiť – LLS pôdorysy bývajú konkávne (L, U, V) a ťažisko leží mimo nich.
function sepsRingSign(P){ let s=0; for(let i=0;i<P.length;i++){ const A=P[i], C=P[(i+1)%P.length]; s+=A.x*C.z-C.x*A.z; }
  return s>0? 1 : -1; }
// betónový sokel pozdĺž terénu – veľké ploché steny bez neho vyzerajú ako namalovaná kulisa
function sepsHallPlinth(K,P,sg){
  for(let i=0;i<P.length;i++){ const A=P[i], C=P[(i+1)%P.length];
    let ex=C.x-A.x, ez=C.z-A.z; const el=Math.hypot(ex,ez)||1; ex/=el; ez/=el;
    const nx=sg*ez, nz=-sg*ex, o=0.05;
    const yA=groundH(A.x,A.z), yC=groundH(C.x,C.z);
    sepsFace(K.M,[A.x+nx*o,yA-0.2,A.z+nz*o],[C.x+nx*o,yC-0.2,C.z+nz*o],[C.x+nx*o,yC+0.75,C.z+nz*o],[A.x+nx*o,yA+0.75,A.z+nz*o],
      [(A.x+C.x)/2-nx*12, 0, (A.z+C.z)/2-nz*12], SEPS_COL.concD); } }
// polovičná šírka pôdorysu kolmo na os (pre pomer dĺžky, podľa ktorého sa rozhoduje o streche)
function w0(b,cx,cz,uz,ux){ let w=0; for(const p of b.pts) w=Math.max(w, Math.abs((p.x-cx)*-uz+(p.z-cz)*ux)); return w; }
// okná a dvere: všeobecné prevádzkové prvky (bez nápisov a bez vymýšľaných detailov – pravidlo 9).
// Pás tesne pod rímsou; pri vyššej budove aj druhý rad, inak by bola fasáva prázdna plocha.
function sepsHallWindows(K,P,L,sg,sd){
  const rows=L>10.6? [1.15, 4.4, 7.7] : L>6.6? [1.15, 3.9] : [1.15];
  for(let i=0;i<P.length;i++){ const A=P[i], C=P[(i+1)%P.length];
    let ex=C.x-A.x, ez=C.z-A.z; const el=Math.hypot(ex,ez)||1; ex/=el; ez/=el;
    const nx=sg*ez, nz=-sg*ex, ix=(A.x+C.x)/2-nx*12, iz=(A.z+C.z)/2-nz*12;
    const yA=groundH(A.x,A.z), yC=groundH(C.x,C.z);
    if(el>4.2){
      for(let u=2.4;u<el-1.6;u+=3.6){ const fr=u/el, px=A.x+ex*u, pz=A.z+ez*u, gy=yA+(yC-yA)*fr;
        for(const dy of rows){ const yt=gy+L-dy;
          // časť okien svieti v noci (stanica je nepretržite v prevádzke) – farba vrcholu je signál pre shader
          const gl=(hashStr('sepswin'+sd+'-'+i+'-'+Math.round(u)+'-'+Math.round(dy))%100)<45? SEPS_COL.glassL : SEPS_COL.glass;
          sepsQuad(K.M,px,pz,nx,nz,ex,ez,-0.72,0.72,yt-0.95,yt,ix,iz,SEPS_COL.wallD,0.04);
          sepsQuad(K.M,px,pz,nx,nz,ex,ez,-0.58,0.58,yt-0.83,yt,ix,iz,gl,0.09); } } }
    if(el>9 && i===0){ const u=el*0.5, fr=u/el, px=A.x+ex*u, pz=A.z+ez*u, gy=yA+(yC-yA)*fr;
      sepsQuad(K.M,px,pz,nx,nz,ex,ez,-0.75,0.75,gy+0.05,gy+2.2,ix,iz,SEPS_COL.dark,0.07);   // vchodové dvere
      sepsQuad(K.M,px,pz,nx,nz,ex,ez,-0.9,0.9,gy+2.2,gy+2.45,ix,iz,SEPS_COL.concD,0.09); } } } // preklad
// správna budova s mozaikou (public-art.js) podľa Street View: vpredu nad prízemím predsadená časť, vpravo pole mozaiky
// bez okien a odkvapová rúra, na bočnej stene vchod so strieškou. Počty okien mimo záberu sú odhad.
function sepsMosHall(K,P,L,sg){
  const wall=i=>{ const A=P[i], C=P[(i+1)%P.length], el=Math.hypot(C.x-A.x,C.z-A.z), ex=(C.x-A.x)/el, ez=(C.z-A.z)/el, nx=sg*ez, nz=-sg*ex, ix=(A.x+C.x)/2-nx*12, iz=(A.z+C.z)/2-nz*12;
    const g=u=>groundH(A.x,A.z)+(groundH(C.x,C.z)-groundH(A.x,A.z))*u/el;
    return { A, el, ex, ez, nx, nz, g, at:(u,o,y)=>[A.x+ex*u+nx*o,y,A.z+ez*u+nz*o], q:(u0,u1,y0,y1,c,o)=>sepsQuad(K.M,A.x,A.z,nx,nz,ex,ez,u0,u1,y0,y1,ix,iz,c,o) }; };
  const win=(w,u,dy,h,o,n)=>{ const y=w.g(u)+L-dy, gl=hashStr('sepsmos'+n+Math.round(u*10)+dy)%100<40? SEPS_COL.glassL : SEPS_COL.glass; w.q(u-h*.5-.1,u+h*.5+.1,y-1.72,y+.06,SEPS_COL.wallD,o+.04); w.q(u-h*.5,u+h*.5,y-1.6,y,gl,o+.08); };
  // box pri stene: líce, vrch, spodok a boky
  const box=(w,u0,u1,y0,y1,o,c)=>{ const m=w.at((u0+u1)/2,o/2,(y0+y1)/2), p=w.at; sepsFace(K.M,p(u0,o,y0),p(u1,o,y0),p(u1,o,y1),p(u0,o,y1),m,c);
    for(const y of [y0,y1]) sepsFace(K.M,p(u0,0,y),p(u1,0,y),p(u1,o,y),p(u0,o,y),m,c); for(const u of [u0,u1]) sepsFace(K.M,p(u,0,y0),p(u,o,y0),p(u,o,y1),p(u,0,y1),m,c); };
  const F=wall(2), S=wall(1), N=wall(3), M=5.3, y=F.g(0);   // hrany pôdorysu: 2 = predná (vedie od rohu s mozaikou), 1 = bočná, 3 = zadný koniec
  box(F,M,F.el,y+3.15,y+L+.02,.4,SEPS_COL.wall);
  for(let u=M+2;u<F.el-1.2;u+=2.8){ win(F,u,1.0,1.5,.4,'a'); win(F,u,4.3,1.5,.4,'b'); win(F,u,8.0,1.5,0,'c'); }
  sepsBeam(K.M,...F.at(.16,.16,y+.1),...F.at(.16,.16,y+L-.1),.12,SEPS_COL.concD);
  for(const u of [2.2,3.7,6.4,7.9,9.6]){ const v=S.el-u; win(S,v,1.3,.95,0,'d'); win(S,v,4.6,.95,0,'e'); if(u<4) win(S,v,7.9,.95,0,'f'); }
  const d=S.el-6.8, gy=S.g(d); S.q(d-.8,d+.8,gy,gy+2.3,SEPS_COL.wallD,.05); S.q(d-.7,d+.7,gy+.1,gy+2.2,SEPS_COL.glass,.09); box(S,d-1.6,d+1.6,gy+2.75,gy+2.95,1.5,SEPS_COL.concD);
  for(let u=2.2;u<N.el-1;u+=3.2) for(const dy of [1.3,4.6,7.9]) win(N,u,dy,1.3,0,'g');
}
// v noci rozsvietené okná hál: farba vrcholu skla slúži ako signál (rovnaký trik ako okná vlakov v daynight.js)
function sepsWinPatch(mat){
  mat.onBeforeCompile=sh=>{ sh.uniforms.uDnNight=DN.uNight; sh.uniforms.uDnWin={ value:SEPS_COL.glassL };
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDnNight; uniform vec3 uDnWin;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  #ifdef USE_COLOR
  if(uDnNight>.01 && distance(vColor.rgb,uDnWin)<.004) totalEmissiveRadiance+=uDnNight*vec3(1.0,.86,.62)*.95;
  #endif`); };
  mat.customProgramCacheKey=()=>'sepsWin'; }
// zvislý obdľžnik na stene: stred (px,pz), pozdĺž hrany (ex,ez) v rozsahu u0..u1, výška y0..y1;
// (ix,iz) je bod vo vnútri stavby (podľa neho sa preklopí normála), o je výstupok pred líce
function sepsQuad(B,px,pz,nx,nz,ex,ez,u0,u1,y0,y1,ix,iz,C,o){
  sepsFace(B,[px+ex*u0+nx*o,y0,pz+ez*u0+nz*o],[px+ex*u1+nx*o,y0,pz+ez*u1+nz*o],
    [px+ex*u1+nx*o,y1,pz+ez*u1+nz*o],[px+ex*u0+nx*o,y1,pz+ez*u0+nz*o],[ix,(y0+y1)/2,iz],C); }

/* ---------------- uličky a výstroj rozvodne ---------------- */
// Usporiadanie z ortofota: uličky (rady portálov) idú pozdĺž dlhej osy areálu, konce vedení do nich
// vbiehajú kolmo od plotu. Medzi susednými uličkami sú dvoje radov odpojovačov – vždy pri tej uličke,
// pod ktorou stoja. Každá ulička je na úzkom betónovom páse, medzi uličkami je trávnik (ako na snímku).
function sepsYard(K,Y){
  const ob=Y.ob, L=[ob.ux,ob.uz], N=[-ob.uz,ob.ux];
  const at=(s,t)=>({ x:ob.cx+L[0]*s+N[0]*t, z:ob.cz+L[1]*s+N[1]*t });
  const pr=p=>({ s:(p.x-ob.cx)*L[0]+(p.z-ob.cz)*L[1], t:(p.x-ob.cx)*N[0]+(p.z-ob.cz)*N[1] });
  // rozmery z ortofota: rozstup uličiek ~18,5 m (400 kV), polia v uličke po ~25 m
  const hv=Y.kv>=220, H=hv? 18 : 11, bus=hv? 4.5 : 2.2, step=hv? 25 : 15, rowStep=hv? 18.5 : 12;
  const sag=hv? 1.5 : 0.9, pw=hv? 3.2 : 4.4;
  // tri fázy: 400 kV zbernica má vodiče ~4,5 m od seba, 110 kV ~2,2 m
  const ph=[-bus,0,bus];
  const s0=-ob.a+18, s1=ob.a-18, tfp=Y.tf.map(pr);
  // stavby v areáli sa zbierajú raz (bldGrid je predimenzovaný) – uličky do nich nesmú zasiahnuť
  const bl=WORLD.buildings.filter(b=>!b.noRender && b.pts && Math.hypot(b.cx-ob.cx,b.cz-ob.cz)<ob.a+80);
  const near=(x,z,r)=>{ for(const b of bl) if(sepsBldDist(x,z,b)<r) return true; return false; };
  // rady: od stredu (stredová komunikácia) na obe strany, krajné sú mierne kratšie – plocha na rozšírenie
  const rows=[]; let blk=0; const rej=[];
  for(let i=0;i<30;i++){
    const t=(Math.floor(i/2)+0.5)*rowStep*(i%2? -1:1);
    if(Math.abs(t)>0.8*ob.b) continue;
    const h=Math.abs(t)/Math.max(1,ob.b), k=h>0.62? (h-0.62)/0.38 : 0;
    const j=(hashStr('seps'+Y.kv+Math.round(t))%100)/100;
    // súvislý úsev vnútri areálu (podľa ortofota idú uličky takmer cez celú dĺžku)
    let rA=null, rB=null, cA=null, cB=null;
    for(let s=s0;s<=s1+0.5;s+=4){ const p=at(s,t);
      if(cA===null){ if(pointInPoly(p.x,p.z,Y.pts)){ cA=s; cB=s; } }
      else if(pointInPoly(p.x,p.z,Y.pts)) cB=s;
      else { if(rA===null || cB-cA>rB-rA){ rA=cA; rB=cB; } cA=null; } }
    if(cA!==null && (rA===null || cB-cA>rB-rA)){ rA=cA; rB=cB; }
    if(rA===null || rB-rA<step*2.2){ rej.push(Math.round(t)+':kratky'+(rA===null?'!':Math.round(rB-rA))); continue; }
    const a=rA+k*(0.06+j*0.08)*(rB-rA), b=rB-k*(0.05+j*0.07)*(rB-rA);
    if(b-a<step*1.6){ rej.push(Math.round(t)+':posun'); continue; }
    const fr=[]; let hit=0, tot=0;
    for(let s=a;s<=b+1;s+=step){ const p=at(s,t); tot++;
      if(near(p.x,p.z,9) || sepsBld(p.x,p.z,2.4) || Y.tf.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<17)){ hit++; blk++; continue; }   // v stavbe, pri stožiare ani pri transformátore nestavíme
      fr.push({ x:p.x, z:p.z, y:groundH(p.x,p.z), s }); }
    // ulička sa postaví, aj keď v nej stoja stavby – doplní sa, čo nezakryli, ale musí zostať
    // aspoň dvojica susedných portálov (samotné stĺpy roztrúsené po ploche by vyzerali divne)
    let run=0, best=0;
    for(let i=0;i<fr.length;i++){ run=(i && fr[i].s-fr[i-1].s<step*1.5)? run+1 : 1; best=Math.max(best,run); }
    if(best>=2) rows.push({ t, a, b, fr });
    else rej.push(Math.round(t)+':'+hit+'/'+tot); }
  rows.sort((p,q)=>p.t-q.t);
  // uličky sa striedajú: portál s dvoma zbernicami, potom strojový rad na jednotlivých stĺpoch
  rows.forEach((R,i)=>{ R.bus = i%2===0; });
  const busRows=rows.filter(R=>R.bus);
  // portály, zbernice a podklady: 400 kV má pod každou uličkou samostatnú dosku,
  // 110 kV sú uličky v súvislom betónovom páse (šírka ~9 m – merané z ortofota)
  for(const R of rows){ const t=R.t, w=hv? (R.bus? pw : pw*0.7) : pw;
    for(const f of R.fr){
      if(R.bus) sepsGantry(K,f.x,f.z,N[0],N[1],H,[[-bus,f.y+H-1.2],[bus,f.y+H-1.2]],1);
      else sepsSup(K,f.x,f.z,N[0],N[1],H,ph.map(o=>[o,f.y+H-0.9])); }
    if(hv) for(const f of R.fr){ const a=f.s-step*0.44, b=f.s+step*0.44;
      sepsSlab(K.G,[at(a,t-w),at(b,t-w),at(b,t+w),at(a,t+w)],SEPS_COL.conc); }
    else { const sA=R.a-3, sB=R.fr[R.fr.length-1].s+3;
      sepsSlab(K.G,[at(sA,t-w),at(sB,t-w),at(sB,t+w),at(sA,t+w)],SEPS_COL.conc); }
    if(!R.bus) continue;                               // zbernicové vodiče patria len do zbernicových uličiek
    for(let i=0;i+1<R.fr.length;i++){ const A=R.fr[i], Bq=R.fr[i+1];
      if(Bq.s-A.s>step*1.5) continue;                  // cez medzeru (stavba v nej) zbernica neprechádza
      for(const o of [-bus,bus])
        sepsWire(K.M, A.x+N[0]*o, A.y+H-0.6, A.z+N[1]*o, Bq.x+N[0]*o, Bq.y+H-0.6, Bq.z+N[1]*o, sag*(Bq.s-A.s)/step, hv? 0.2 : 0.15, SEPS_COL.alu); } }
  // strojové uličky sa prevádzajú na najbližšiu zbernicu (tretí vodič sa netrápi, viedol by popri stĺpe)
  for(const R of rows){ if(R.bus || !busRows.length) continue;
    const Q=busRows.reduce((m,Bq)=>Math.abs(Bq.t-R.t)<Math.abs(m.t-R.t)? Bq : m, busRows[0]);
    for(const f of R.fr){ const g=Q.fr.reduce((m,q)=>Math.abs(q.s-f.s)<Math.abs(m.s-f.s)? q : m, Q.fr[0]);
      if(Math.abs(g.s-f.s)>step*0.6) continue;
      for(const o of ph)
        sepsWire(K.M, f.x+N[0]*o, f.y+H-0.9, f.z+N[1]*o, g.x+N[0]*o, g.y+H-0.6, g.z+N[1]*o, 0.35, hv? 0.16 : 0.12, SEPS_COL.alu); } }
  // výstroj uličiek: medzi susednými portálmi sú dvoje radov odpojovačov, vždy k tomu portálu, pri ktorom stoja
  for(let i=0;i+1<rows.length;i++){ const R=rows[i], Q=rows[i+1], tM=(R.t+Q.t)/2;
    if(tfp.some(p=>Math.abs(p.t-tM)<22)) continue;
    for(const w of [0,1]){ const G=w? Q : R, t=tM+(w? 1 : -1)*rowStep*0.27, o=(w? -1 : 1)*bus;
      for(let s=Math.max(R.a,Q.a)+step*0.5;s<Math.min(R.b,Q.b);s+=step){
        const p=at(s,t); if(!pointInPoly(p.x,p.z,Y.pts) || near(p.x,p.z,6) || sepsBld(p.x,p.z,2.2)) continue;
        if(Y.tf.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<26)) continue;
        if(Y.terms.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<15)) continue;
        const gy=groundH(p.x,p.z);
        sepsBox(K.G,p.x,gy+0.12,p.z,3.2,0.12,2.6,L[0],L[1],SEPS_COL.conc);
        sepsBay(K,p.x,p.z,L[0],L[1],2.1);
        const f=G.fr.reduce((m,q)=>Math.abs(q.s-s)<Math.abs(m.s-s)? q : m, G.fr[0]);
        if(Math.abs(f.s-s)>step*0.75) continue;         // k portálu, ktorý je naozaj nad strojovou
        sepsWire(K.M, p.x,gy+2.6,p.z, f.x+N[0]*o, f.y+H-1.0, f.z+N[1]*o, 0.4, hv? 0.16 : 0.12, SEPS_COL.alu); } } }
  // stožiarové rámy a reflektory po obvode
  for(const s of sepsRange(s0, s1, hv? 70 : 44)) for(const t of [-0.86*ob.b, 0.86*ob.b]){
    const p=at(s,t); if(!pointInPoly(p.x,p.z,Y.pts)) continue;
    sepsMast(K,p.x,p.z, hv? 28 : 20); }
  SEPS.yards.push({ kv:Y.kv, ul:rows.length, pole:rows.reduce((a,r)=>a+r.fr.length,0), blok:blk, rej });
  for(const T of Y.terms) sepsTerminal(K,T); }
function sepsRange(a,b,step){ const o=[]; for(let x=a;x<=b+1;x+=step) o.push(x); return o; }

/* ---------------- textúry a materiály ---------------- */
function sepsGravelTex(){   // liaty betón v uličkách (dlaždica 6 m) – jemný šum a nenápadné škáry
  const t=new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.fillStyle='#fbfaf7'; g.fillRect(0,0,w,h);
    for(let i=0;i<2600;i++){ const v=196+(Math.random()*34|0); g.fillStyle='rgba('+v+','+(v-3)+','+(v-8)+',.35)';
      g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*1.6,1+Math.random()*1.6); }
    g.strokeStyle='rgba(140,138,130,.20)'; g.lineWidth=1; g.beginPath();
    g.moveTo(0,h-0.5); g.lineTo(w,h-0.5); g.moveTo(w-0.5,0); g.lineTo(w-0.5,h); g.stroke(); }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; }
// hlavy reflektorov: v noci žiaria (material userData.glow), haló jedným bodovým mrakom (uDnNight z daynight.js)
function sepsHaloMat(){
  const tex=new THREE.CanvasTexture(texCanvas(64,64,g=>{ const gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,240,205,.46)'); gr.addColorStop(.3,'rgba(255,228,170,.15)'); gr.addColorStop(1,'rgba(255,220,150,0)');
    g.fillStyle=gr; g.fillRect(0,0,64,64); }));
  const m=new THREE.PointsMaterial({ map:tex, size:8.5, sizeAttenuation:true, transparent:true, depthWrite:false,
    blending:THREE.AdditiveBlending, color:0xffe4bd });
  // zblízka mrak zmizne – inak by aditívne sčítanie vybielilo celú rozvodňu, keď stožiar svietia priamo na kameru
  m.onBeforeCompile=sh=>{ sh.uniforms.uDnNight=DN.uNight;
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDnNight;')
      .replace('#include <fog_fragment>','gl_FragColor.a*=uDnNight*smoothstep(9.0,26.0,1.0/gl_FragCoord.w);\n#include <fog_fragment>'); };
  m.customProgramCacheKey=()=>'sepsHalo'; m.userData.glow=true; m.userData.shared=true; return m; }

/* ---------------- príprava terénu a hlavná stavba ---------------- */
// budovy v areáli: LLS pôdorysy sa kreslia ako haly – MUSÍ byť pred tilesInit(), inak si ich
// dlaždice zaradia medzi bežné budovy (bldListed) a nakreslia sa s obytnou fasádou a oknami
function sepsHalls(){
  if(!WORLD) return;
  const pts=SEPS_FENCE.map(p=>project(p[0],p[1]));
  SEPS_BLD.length=0;
  for(const b of WORLD.buildings){ if(b.noRender || b.custom || b.kind==='church' || !b.pts) continue;
    if(!pointInPoly(b.cx,b.cz,pts)) continue; b.custom='seps-hal'; SEPS_BLD.push(b); } }

// stromy v areáli (z lidaru aj z lesa) – volať po tilesInit(), inak ich dlaždice už majú v zozname
function sepsPrepare(){
  if(!WORLD) return;
  const C=project(SEPS_C_LL[0],SEPS_C_LL[1]), pts=SEPS_FENCE.map(p=>project(p[0],p[1]));
  FOREST_CLEAR.push({ x:C.x, z:C.z, r:260 });                       // poistka: v areáli nebýva les, kôli korúnam
  sepsClearTrees(pts); }
// vyhodí stromy vnútri obrysu pts (aj pre ESt Veľký Ďur, seps-dur.js)
function sepsClearTrees(pts){
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); }
  treesClear(x0,x1,z0,z1,(x,z)=>pointInPoly(x,z,pts)); }

function buildSeps(){
  const D=window.LEVICE_POWER; if(!D || !WORLD) return;
  const C=project(SEPS_C_LL[0],SEPS_C_LL[1]); SEPS.cx=C.x; SEPS.cz=C.z;
  const fence=SEPS_FENCE.map(p=>project(p[0],p[1]));
  // areály oboch rozvodní z data/power.js (power=substation) v okolí stanice
  const yards=[];
  for(const a of D.s||[]){ const P=[]; for(let i=0;i<a.length;i+=2) P.push(project(a[i],a[i+1]));
    if(P.length<4) continue; let mx=0,mz=0; for(const p of P){ mx+=p.x; mz+=p.z; } mx/=P.length; mz/=P.length;
    if(Math.hypot(mx-C.x,mz-C.z)>430) continue;
    const ob=footprintOBB(P,Math.abs(polyArea(P))); if(!ob || ob.a<60) continue;
    yards.push({ pts:P, ob, kv:110, terms:[], tf:[] }); }
  if(!yards.length){ console.log('ESt Levice: nenašli sa areály rozvodní'); return; }
  // konce vedení v areáloch – portály (a podľa nich aj napätie rozvodne)
  const NP=D.n.map(a=>project(a[0],a[1])), seen=new Set();
  for(const [kind,kv,cab,ids] of D.l){ if(kind!==0 || kv<110 || ids.length<2) continue;
    for(const idx of [0,ids.length-1]){ const k=ids[idx], p=NP[k], Y=yards.find(y=>pointInPoly(p.x,p.z,y.pts));
      if(!Y || seen.has(k)) continue; const o=NP[ids[idx===0? 1 : ids.length-2]];
      let dx=p.x-o.x, dz=p.z-o.z; const l=Math.hypot(dx,dz)||1; dx/=l; dz/=l;   // od prichádzajúceho vedenia = dnu do areálu
      seen.add(k); Y.kv=Math.max(Y.kv,kv); Y.terms.push({ x:p.x, z:p.z, dx, dz, kv, cab }); } }
  for(const T of SEPS_TRAFO){ const p=project(T.ll[0],T.ll[1]);
    const Y=yards.find(y=>pointInPoly(p.x,p.z,y.pts)) || yards[0]; Y.tf.push(p); }
  const K={ M:mochMeshBuf(), G:mochMeshBuf(), F:mochMeshBuf(), lamp:[], leaf:[], grp:new THREE.Group() };
  const inYard=b=>yards.some(Y=>pointInPoly(b.cx,b.cz,Y.pts));
  for(const b of SEPS_BLD) sepsHall(K,b,inYard(b));
  for(const Y of yards) sepsYard(K,Y);
  for(let i=0;i<SEPS_TRAFO.length;i++){ const T=SEPS_TRAFO[i], p=project(T.ll[0],T.ll[1]);
    const Y=yards.find(y=>pointInPoly(p.x,p.z,y.pts)) || yards[0];
    sepsTrafo(K,p.x,p.z,Y.ob.ux,Y.ob.uz,T.ref); }
  // ploty: vonkajší (uzavretý), vnútorné a múr; brány tam, kde cesta pretína plot
  const gates=sepsGates(fence);
  sepsFenceRun(K,fence,true,gates,3);
  for(const f of SEPS_FENCE_IN) sepsFenceRun(K,f.map(p=>project(p[0],p[1])),false,gates,2.4);
  sepsWallRun(K,SEPS_WALL.map(p=>project(p[0],p[1])));
  for(const g of gates) sepsGate(K,fence,g);
  const grp=sepsMeshes(K);
  console.log('ESt Levice: '+SEPS.nFrame+' portálov, '+SEPS.nSup+' stĺpov, '+SEPS.nPortal+' koncov, '+SEPS.nBay+' strojov, '+SEPS.nMast+
    ' stožiarov, '+SEPS.nTrafo+' transformátorov, '+SEPS.nGate+' brán, '+SEPS.nHal+' budov, vrcholov '+
    (Math.round(K.M.pos.length/3)+Math.round(K.G.pos.length/3)+Math.round(K.F.pos.length/3)));
  return grp; }
// siete z bufferov do skupiny (zlučujú sa v staticBatchRun) – spoločné pre ESt Levice aj Veľký Ďur
function sepsMeshes(K){
  const grp=K.grp; grp.userData.sat=true;
  const solid=new THREE.MeshLambertMaterial({ vertexColors:true }); solid.userData.shared=true; sepsWinPatch(solid);
  const grav=new THREE.MeshLambertMaterial({ vertexColors:true, map:sepsGravelTex() }); grav.userData.shared=true;
  const mesh=(B,mat,sh)=>{ if(!B.pos.length) return; const m=mochBufMesh(B,mat); m.castShadow=!!sh; m.receiveShadow=true; grp.add(m); };
  mesh(K.M,solid,false); mesh(K.G,grav,false);   // mriežky tienenie vypnuté: v tienovej mape by boli státisíce trojuholníkov a tenký tieň by nebol vidno
  const fm=new THREE.MeshLambertMaterial({ map:mochFenceTex(), transparent:true, alphaTest:.08, side:THREE.DoubleSide, depthWrite:false });
  fm.userData.shared=true;
  for(const l of K.leaf){   // krídla brán (nezlučujú sa – priehľadné)
    const m=new THREE.Mesh(new THREE.PlaneGeometry(l.w,2.5),fm); m.position.set(l.x,l.y,l.z); m.rotation.y=l.a; grp.add(m); }
  if(K.F.pos.length){ const m=mochBufMesh(K.F,fm); m.castShadow=false; m.receiveShadow=false; m.userData.noBatch=true; grp.add(m);
    if(K.fk){ const L=K.fk.posts, pg=new THREE.BoxGeometry(.11,1,.11), I=new THREE.InstancedMesh(pg,new THREE.MeshLambertMaterial({ color:SEPS_COL.steelD }),L.length), M=new THREE.Matrix4(); pg.translate(0,.5,0);
      L.forEach((p,i)=>{ M.makeScale(1,p[3]+.3,1); M.setPosition(p[0],p[1]-.15,p[2]); I.setMatrixAt(i,M); }); imCullOn(I); K.fk.mesh=m; K.fk.im=I; grp.add(I); } }
  if(K.lamp.length){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(K.lamp,3));
    const p=new THREE.Points(g,sepsHaloMat()); p.userData.cullR=430; grp.add(p); }
  scene.add(grp);
  return grp; }
