'use strict';
// Levice 3D – cyklisti
// cyklisti: jazdia stredom pruhu (asi každý piaty v protismere), na konci ulice pokračujú na nadväzujúcu;
// jazdec = rovnaký model ako chodci (inštancie v pedIM za chodcami a cestujúcimi), sedí, šliape, drží riadidlá;
// zrazený (nitro naplno): odletí a poleží ako chodec, vstane, dôjde k bicyklu, zdvihne ho a pokračuje v jazde
const CYC_N=30, CYC_R=260, CYC_FAR=420, CYCLISTS=[];
const CYC_HW=new Set(['primary','secondary','tertiary','residential','unclassified','living_street','service']);
let cycRoads=null, cycEnds=null;
function cycKey(p){ return Math.round(p.x/4)+','+Math.round(p.z/4); }
function cycPrep(){
  cycRoads=WORLD.roads.filter(r=>CYC_HW.has(r.hw) && r.pts.length>1 && r.len>20 && !r.bridge);
  cycEnds=new Map();
  for(const r of cycRoads) for(const [end,p] of [[0,r.pts[0]],[1,r.pts[r.pts.length-1]]]){ const k=cycKey(p); if(!cycEnds.has(k)) cycEnds.set(k,[]); cycEnds.get(k).push({ r, end }); }
}
function cycModel(){   // len bicykel typu BMX: 20" kolesá s drôtovými lúčami, nízky rám, vysoké riadidlá, nízke sedlo (jazdca kreslí model chodca)
  if(!cycModel.k){ const M=c=>new THREE.MeshLambertMaterial({ color:c, userData:{ shared:true } });
    cycModel.k={ tube:new THREE.CylinderGeometry(1,1,1,6), tire:new THREE.TorusGeometry(.235,.035,6,16), rim:new THREE.TorusGeometry(.2,.011,4,18),
      spoke:new THREE.BoxGeometry(.006,.4,.006), disc:new THREE.CylinderGeometry(1,1,1,12), dark:M(0x222222), tireM:M(0x1b1b1b), chrome:M(0xc8ccd2), black:M(0x2c2c2c),
      seat:new THREE.BoxGeometry(.11,.045,.23), crankArm:new THREE.BoxGeometry(.018,.17,.025), pedal:new THREE.BoxGeometry(.09,.022,.07) }; }
  const K=cycModel.k, g=new THREE.Group(), bike=new THREE.Group(), crankG=new THREE.Group(); g.add(bike); crankG.position.set(0,.36,.06); bike.add(crankG);
  g.userData.bike=bike; g.userData.crank=crankG; g.userData.paint=new THREE.Color([0x3366cc,0xcc3333,0x33aa55,0xdddddd,0x222222,0xf0a020][(Math.random()*6)|0]);
  if(CYC_IM.bike) return g;                                // tvar je spoločný (InstancedMesh), skupina nesie len polohu bicykla a kľúk
  const paint=new THREE.MeshLambertMaterial({ color:0xff00ff });   // značka laku – cycInstanced ju nahradí farbou kópie
  const Y=new THREE.Vector3(0,1,0);
  // trubka medzi dvoma bodmi (polomer r); rovnaký jednotkový valec pre všetky, mierka a natočenie podľa dĺžky
  const tube=(a,b,r,mat)=>{ const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), L=d.length(), m=new THREE.Mesh(K.tube,mat);
    m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2); m.quaternion.setFromUnitVectors(Y,d.normalize()); m.scale.set(r,L,r); bike.add(m); return m; };
  const disc=(c,axisX,r,t,mat)=>{ const m=new THREE.Mesh(K.disc,mat); m.position.set(c[0],c[1],c[2]); m.rotation.z=axisX? Math.PI/2 : 0; m.scale.set(r,t,r); bike.add(m); return m; };
  // kolesá: 20" pneumatika, ráfik, 12 lúčov (každý ako priemer) a náboj
  const HUB_Y=.29;
  for(const z of [-.5,.5]){
    const t=new THREE.Mesh(K.tire,K.tireM); t.rotation.y=Math.PI/2; t.position.set(0,HUB_Y,z); bike.add(t);
    const r=new THREE.Mesh(K.rim,K.chrome); r.rotation.y=Math.PI/2; r.position.set(0,HUB_Y,z); bike.add(r);
    for(let i=0;i<12;i++){ const s=new THREE.Mesh(K.spoke,K.chrome); s.rotation.x=i*Math.PI/12; s.position.set(0,HUB_Y,z); bike.add(s); }
    tube([-.06,HUB_Y,z],[.06,HUB_Y,z],.02,K.chrome);
  }
  // rám: os riadenia sklonená ~74° (predĺžená os mieri do predného náboja), nízka horná trubka, dvojité zadné vzpery
  const HB=[0,.55,.43], HT=[0,.73,.38], BB=[0,.36,.06], SEAT=[0,.70,-.15], RH=[0,HUB_Y,-.5];   // hlavová trubka dole/hore, stred kľúk, sedlový uzol
  tube(HB,HT,.032,paint);                                // hlavová trubka
  tube([0,.70,.39],SEAT,.024,paint);                     // horná trubka
  tube([0,.60,.42],BB,.027,paint);                       // spodná trubka
  tube(BB,SEAT,.024,paint);                              // sedlová trubka
  tube([-.05,.55,.43],[.05,.55,.43],.02,paint);          // korunka vidlice
  for(const s of [-1,1]){
    tube([s*.05,.55,.43],[s*.05,HUB_Y,.5],.016,paint);                       // vidlica v osi riadenia
    tube([s*.04,.36,.06],[s*.05,HUB_Y,-.5],.016,paint);                      // reťazové vzpery
    tube([s*.03,.69,-.15],[s*.05,HUB_Y,-.5],.014,paint);                     // sedlové vzpery
    tube([s*.06,HUB_Y,-.5],[s*.16,HUB_Y,-.5],.017,K.chrome);                 // pegy na zadnej osi
  }
  // prevodník, reťaz a zadné koliesko na pravej strane (-x; kľuky s pedálmi sa točia zvlášť – nižšie)
  disc([-.045,.36,.06],true,.09,.01,K.black);                                // prevodník
  disc([-.045,HUB_Y,-.5],true,.04,.01,K.black);                              // zadné koliesko
  tube([-.045,.45,.06],[-.045,HUB_Y+.04,-.5],.006,K.black);                   // reťaz hore
  tube([-.045,.27,.06],[-.045,HUB_Y-.04,-.5],.006,K.black);                   // reťaz dole
  // riadenie: krátky predstavec a BMX riadidlá (dve stúpačky do V, priečka, rukoväte) – úchop vo výške rúk jazdca
  tube(HT,[0,.77,.43],.024,K.chrome);                                       // predstavec
  for(const s of [-1,1]){
    tube([0,.77,.43],[s*.26,1.02,.40],.014,K.chrome);                       // stúpačka riadidiel
    tube([s*.25,1.02,.40],[s*.36,1.02,.40],.026,K.dark);                    // rukoväť
  }
  tube([-.14,.90,.415],[.14,.90,.415],.011,K.chrome);                       // priečka medzi stúpačkami
  // sedlo: krátka tyčka a malé BMX sedlo
  tube(SEAT,[0,.79,-.19],.015,K.chrome);
  const seat=new THREE.Mesh(K.seat,K.dark); seat.position.set(0,.81,-.21); seat.rotation.x=-.08; bike.add(seat);
  bike.remove(crankG); CYC_IM.bike=cycInstanced(flatMergeNode(bike)); bike.add(crankG);
  // kľuky s pedálmi: samostatná malá sieť, točí sa podľa šliapania jazdca (drawRider)
  const crank=new THREE.Group();
  for(const s of [-1,1]){
    const arm=new THREE.Mesh(K.crankArm,K.chrome); arm.position.set(s*.09,s*.075,0); crank.add(arm);   // rameno kľuky (.15 m)
    const ped=new THREE.Mesh(K.pedal,K.black); ped.position.set(s*.13,s*.15,0); crank.add(ped);         // pedál
  }
  CYC_IM.crank=cycInstanced(flatMergeNode(crank));
  return g;
}
/* --- všetky bicykle dvoma volaniami kreslenia (rám, kľuky) + dvoma do tieňov --- */
const CYC_IM={ bike:null, crank:null, F:new THREE.Frustum(), M:new THREE.Matrix4(), S:new THREE.Sphere(), far:[] };
function cycInstanced(mesh){
  const g=mesh.geometry, c=g.attributes.color, n=c.count, P=new Float32Array(n);
  mesh.parent.remove(mesh);
  for(let i=0;i<n;i++) P[i]= c.getX(i)>.99 && c.getY(i)<.01 && c.getZ(i)>.99? 1 : 0;   // vrcholy laku
  g.setAttribute('aPaint',new THREE.BufferAttribute(P,1));
  const mat=new THREE.MeshLambertMaterial({ vertexColors:true });
  mat.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aPaint;')
    .replace('#include <color_vertex>','vColor=mix(color,instanceColor,aPaint);'); };
  const im=new THREE.InstancedMesh(g,mat,CYC_N); im.frustumCulled=false; im.castShadow=true; im.visible=false;
  for(let i=0;i<CYC_N;i++) im.setColorAt(i,new THREE.Color());
  im.count=0;   // až po farbách: setColorAt si podľa count vytvorí ich pole – prázdne Chrome kreslí načierno, Safari nekreslí nič
  // tieňová mapa kreslí len prvých nS kópií (blízke), obrazovka všetky nA
  im.onBeforeRender=()=>{ im.count=im.userData.nA; }; im.onAfterRender=()=>{ im.count=im.userData.nS; };
  scene.add(im); return im;
}
function cycPut(c,i){
  const U=c.mesh.userData; c.mesh.updateMatrixWorld();
  CYC_IM.bike.setMatrixAt(i,U.bike.matrixWorld); CYC_IM.bike.setColorAt(i,U.paint); CYC_IM.crank.setMatrixAt(i,U.crank.matrixWorld);
}
function cycFlush(){   // pred vykreslením, keď sú polohy hotové
  const I=CYC_IM; if(!I.bike) return; let n=0; I.far.length=0;
  camera.updateMatrixWorld(); I.F.setFromProjectionMatrix(I.M.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const s=sun.target.position, R=sun.shadow.camera.right*1.5;
  for(const c of CYCLISTS){ if(!c.mesh.visible) continue; const p=c.mesh.position, b=c.mesh.userData.bike.position;
    if(Math.hypot(p.x-s.x,p.z-s.z)<R){ cycPut(c,n++); continue; }          // vrhá tieň, aj keď je mimo záberu
    I.S.center.set(p.x+b.x,p.y+b.y+.5,p.z+b.z); I.S.radius=1.2; if(I.F.intersectsSphere(I.S)) I.far.push(c); }
  const nS=n; for(const c of I.far) cycPut(c,n++);
  for(const im of [I.bike,I.crank]){ im.userData.nA=n; im.userData.nS=im.count=nS; im.visible=n>0;
    if(n) im.instanceMatrix.needsUpdate=im.instanceColor.needsUpdate=true; }
}
function cycPtInView(x,y,z){   // je bod v zábere kamery (záber z posledného cycFlush)? Podľa toho sa smie cyklista skryť, presunúť alebo objaviť
  const S=CYC_IM.S; S.center.set(x,y+.8,z); S.radius=2; return !!CYC_IM.bike && CYC_IM.F.intersectsSphere(S);
}
function cycInView(c){ return cycPtInView(c.x,c.y===undefined? groundH(c.x,c.z) : c.y,c.z); }
function cycPlace(c, x0, z0){   // na cestu: pri bode (x0,z0), inak náhodne v okolí auta
  for(let tries=0;tries<(x0===undefined? 30 : 1);tries++){
    let x=x0, z=z0, rr=0; if(x===undefined){ const a=Math.random()*Math.PI*2; rr=40+Math.random()*CYC_R; x=car.x+Math.cos(a)*rr; z=car.z+Math.sin(a)*rr; }
    if(x0===undefined && tries<20 && rr<200 && cycPtInView(x,groundH(x,z),z)) continue;   // nový cyklista sa neobjaví blízko pred očami – radšej mimo záberu alebo ďaleko
    const nr=nearestRoad(x,z);
    if(!nr || !nr.seg.road || !CYC_HW.has(nr.seg.road.hw) || nr.seg.road.bridge) continue;
    const r=nr.seg.road, i=r.pts.findIndex((p,k)=>k<r.pts.length-1 && Math.abs(p.x-nr.seg.ax)<1e-6 && Math.abs(p.z-nr.seg.az)<1e-6); if(i<0) continue;
    if(x0===undefined) Object.assign(c,{ dir:Math.random()<.5? 1 : -1, wrong:Math.random()<.2, v:3.5+Math.random()*3 });   // asi každý piaty v protismere
    if(x0===undefined){ const vil=!inCity(x,z); c.P.village=vil; c.P.lang= vil? 'sk' : pick(SAY_LANGS); colorPed(c.P); }   // na vidieku domáci (ako chodci)
    Object.assign(c,{ r, i, t:nr.t, st:'ride', fall:null, px:undefined, pz:undefined, ox:0, oz:0, hd:undefined }); c.P.st='ride'; cycReset(c); c.mesh.visible=true; return true;   // nové miesto: bez plynulého dobehnutia zo starej polohy
  }
  if(x0===undefined){ c.r=null; c.mesh.visible=false; hidePed(c.P.k); }
  return false;
}
function cycReset(c){ const o=c.mesh.userData.bike; o.position.set(0,0,0); o.rotation.set(0,0,0); }
// jazdec na bicykli: model chodca v sede – nohy šliapu, ruky na riadidlách, mierne predklonený
function drawRider(c){
  const P=c.P, ph=P.ped, R=PRS.rec[P.k], q=R.q, LEAN=.66, sc=P.sc, HY=.82, HZ=-.27;       // bedrá na nízkom BMX sedle (výška sedla ~0,81 m) (výška, posun od stredu bicykla)
  _e.set(0, Math.PI/2-c.h, 0); _qt.setFromEuler(_e);
  _v.set(c.x+Math.cos(c.h)*HZ, c.y+HY-PRS.HIP*sc, c.z+Math.sin(c.h)*HZ); _sv.set(sc*P.wd, sc, sc); R.B.compose(_v,_qt,_sv); R.on=true;
  const leg=a=>prsIK((.36+.15*Math.cos(a)-HY)/sc, (.06+.15*Math.sin(a)-HZ)/sc, PRS.THIGH, PRS.SHIN, 1);      // chodidlo na pedáli
  const A=leg(ph), D=leg(ph+Math.PI); q.lL=A.a; q.kL=A.b; q.lR=D.a; q.kR=D.b; q.sp=0;
  const sh=PRS.SHY-PRS.HIP, cs=Math.cos(LEAN), sn=Math.sin(LEAN), ty=(1.05-HY)/sc-sh*cs, tz=(.4-HZ)/sc-sh*sn;    // od ramena k riadidlám, v sústave predkloneného trupu
  const H=prsIK(ty*cs+tz*sn, tz*cs-ty*sn, PRS.UPARM, PRS.HANDL, -1); q.aL=q.aR=H.a; q.eL=q.eR=H.b; q.sL=.05; q.sR=-.05;
  q.lean=LEAN; q.hx=-.48; q.hy=0;
  const ck=c.mesh.userData.crank; if(ck) ck.rotation.x=ph;   // kľuky v rovnakej fáze ako chodidlá (pedál na kružnici r=.15 okolo stredu kľúk)
}
function cycKnock(c, sp, src){   // src: kto zrazil (predvolene hráčovo auto; autobus: { vx, vz, x, z })
  const S=src||car, ux=S.vx/sp, uz=S.vz/sp, ly=(c.x-S.x)*-uz+(c.z-S.z)*ux, side=Math.sign(ly)||1;
  let vx=S.vx*.55-uz*side*(2.5+sp*.3), vz=S.vz*.55+ux*side*(2.5+sp*.3); const hv=Math.hypot(vx,vz); if(hv>17){ vx*=17/hv; vz*=17/hv; }
  const P=c.P; Object.assign(P,{ st:'fly', x:c.x, z:c.z, y:.9, gy:undefined, vx, vz, vy:2.6+sp*.16, tilt:0, sw:0, armS:.06, spin:rnd(-5,5)*Math.min(1,sp/18), h:Math.atan2(-uz,-ux) });
  say(P, pick(SAY[P.lang].hit));
  const o=c.mesh.userData.bike, rot=c.mesh.rotation.y; c.mesh.rotation.set(0,0,0); o.rotation.y=rot;
  c.st='down'; c.fall={ x:0, y:0, z:0, vx:vx*.6, vz:vz*.6, vy:1+sp*.05, spin:(Math.random()-.5)*6, roll:0, up:0 };
  if(!src){ car.vx*=.97; car.vz*=.97; }   // hráč: náraz ubere len 3 % rýchlosti (10 % pôsobilo ako múr)
}
function cycBike(c, dt){   // bicykel: odskočí, prevráti sa na bok a odkĺže; pri zdvíhaní sa postaví
  const F=c.fall, o=c.mesh.userData.bike;
  F.vy-=9.8*dt; const nx=c.x+F.x+F.vx*dt, nz=c.z+F.z+F.vz*dt;
  if(inBuilding(nx,nz)){ F.vx*=-.3; F.vz*=-.3; } else { F.x+=F.vx*dt; F.z+=F.vz*dt; }
  F.y+=F.vy*dt;
  if(F.y<=0){ F.y=0; if(F.vy<0) F.vy= F.vy<-3? -F.vy*.25 : 0; const fr=Math.max(0,1-4*dt); F.vx*=fr; F.vz*=fr; F.spin*=fr; }
  o.position.set(F.x,F.y,F.z); o.rotation.y+=F.spin*dt;
  const want= F.up? 0 : Math.PI/2; F.roll+=(want-F.roll)*Math.min(1,dt*(F.up? 4 : 6)); o.rotation.z=F.roll;
}
function cycRider(c, dt, live){   // jazdec po páde: letí → leží → vstáva → ide k bicyklu → zdvihne ho a nasadne
  const P=c.P, F=c.fall, bx=c.x+F.x, bz=c.z+F.z;
  if(live) switch(P.st){
    case 'fly': { const nx=P.x+P.vx*dt, nz=P.z+P.vz*dt; if(inBuilding(nx,nz)){ P.vx*=-.3; P.vz*=-.3; } else { P.x=nx; P.z=nz; }
      P.h+=P.spin*dt; P.tilt+=(-Math.PI/2-P.tilt)*Math.min(1,dt*7);
      if(P.y<=0 && P.vy<=0){ P.st='down'; P.t=P.shot? 1e9 : rnd(2,3.2); P.vx*=.4; P.vz*=.4; } break; }   // zastrelený (onfoot.js) ostane ležať
    case 'down': { const nx=P.x+P.vx*dt, nz=P.z+P.vz*dt; if(!inBuilding(nx,nz)){ P.x=nx; P.z=nz; }
      const fr=Math.max(0,1-5*dt); P.vx*=fr; P.vz*=fr; P.tilt+=(-Math.PI/2-P.tilt)*Math.min(1,dt*10);
      P.t-=dt; if(P.t<=0){ P.st='getup'; P.t=.8; } break; }
    case 'getup': P.tilt*=Math.max(0,1-dt*5); P.t-=dt; if(P.t<=0){ P.tilt=0; P.st='walk'; P.ph=0; } break;
    case 'walk': if(c.stolen){   // bicykel mu vzal hráč (vehicles.js): odíde pešo, ďaleko sa objaví nový cyklista
        P.x+=Math.cos(P.h)*1.3*dt; P.z+=Math.sin(P.h)*1.3*dt; P.ph+=dt*7; P.sw=Math.sin(P.ph)*.5; if(Math.hypot(P.x-car.x,P.z-car.z)>90){ c.stolen=false; c.fall=null; c.mesh.visible=true; cycPlace(c); } break; }
      { const dx=bx-P.x, dz=bz-P.z, d=Math.hypot(dx,dz);
      if(d<.9){ P.st='lift'; P.t=.9; F.up=1; P.sw=0; break; }
      const s=Math.min(d,1.4*dt); P.x+=dx/d*s; P.z+=dz/d*s; P.h=Math.atan2(dz,dx); P.ph+=dt*7; P.sw=Math.sin(P.ph)*.5; break; }
    case 'lift': P.t-=dt; P.armS=.06+.3*Math.min(1,(.9-P.t)*2); if(P.t<=0){ P.armS=.06;   // nasadne: pokračuje z miesta, kde leží bicykel
      const h0=c.h;
      if(!cycPlace(c,bx,bz)){ c.fall=null; cycPlace(c); }
      else { if(c.back) c.dir=-c.dir; c.px=bx; c.pz=bz; c.h=h0; c.hd=1; }   // z miesta, kde ležal bicykel, plynulo do pruhu (po náraze do auta opačným smerom)
      c.back=0; } break;
  }
  if(P.y>0 || P.vy>0){ P.vy-=9.8*dt; P.y+=P.vy*dt; if(P.y<0){ P.y=0; P.vy=0; } }
  if(P.st!=='ride' && c.fall) drawPed(P);
}
function initCyclists(){
  cycPrep();
  for(let i=0;i<CYC_N;i++){
    const P={ k:PED_N+PAX_N+i, active:true, x:0, z:0, y:0, vy:0, vx:0, vz:0, h:0, tilt:0, sw:0, armS:.06, spin:0, ped:Math.random()*7,
      sc:rnd(.9,1.08), wd:rnd(.9,1.18), lang:pick(SAY_LANGS), st:'ride', gy:undefined };
    colorPed(P);
    const c={ mesh:cycModel(), P }; cycPlace(c); CYCLISTS.push(c);
  }
}
// koľko cyklistov má byť okolo auta: 1 na ~180 m ciest pre bicykle do CYC_R (v meste plný počet, na vidieku pár)
const CYC_PER_M=180;
function cycTarget(){
  const t=performance.now(); if(cycTarget.at && t-cycTarget.at<1000) return cycTarget.n; cycTarget.at=t;
  const seen=new Set(), out=[], cell=WORLD.roadGrid.cell; let len=0;
  for(let z=car.z-CYC_R; z<=car.z+CYC_R; z+=cell) for(let x=car.x-CYC_R; x<=car.x+CYC_R; x+=cell){
    WORLD.roadGrid.query(x,z,out);
    for(const sg of out){ if(seen.has(sg)) continue; seen.add(sg);
      if(!sg.road || !CYC_HW.has(sg.road.hw) || sg.road.bridge) continue;
      const mx=(sg.ax+sg.bx)/2-car.x, mz=(sg.az+sg.bz)/2-car.z; if(mx*mx+mz*mz>CYC_R*CYC_R) continue;
      len+=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az); } }
  return cycTarget.n=Math.min(CYC_N, qual().cyc, Math.round(len/CYC_PER_M));
}
function updateCyclists(dt0, live){
  updateCyclists.n=(updateCyclists.n|0)+1;
  if(!cycRoads) return;
  const csp=Math.hypot(car.vx,car.vz), nT=cycTarget();
  for(let ci=0;ci<CYCLISTS.length;ci++){ const c=CYCLISTS[ci]; let dt=dt0;
    if(c.fall && c.P.shot && Math.hypot(c.x-car.x,c.z-car.z)>CYC_FAR){ c.P.shot=false; c.P.tilt=0; c.P.y=0; c.P.vy=0; cycPlace(c); continue; }   // zastrelený: keď hráč odíde, nový cyklista inde
    if(c.fall){ if(live) cycBike(c,dt); cycRider(c,dt,live); continue; }
    const cd=c.r? Math.hypot(c.x-car.x,c.z-car.z) : 1e9;
    if(ci>=nT){   // nadbytočný (málo ciest okolo): zmizne, keď je ďaleko alebo za autom mimo záberu
      if((c.r || c.mesh.visible) && (cd>CYC_FAR*1.7 || (cd>200 && !cycInView(c)))){ c.r=null; c.mesh.visible=false; hidePed(c.P.k); }
    } else if(cd>CYC_FAR && (!c.r || cd>CYC_FAR*1.7 || !cycInView(c))) cycPlace(c);   // ďaleko: presun bližšie, len keď ho kamera nevidí (inak by zmizol pred očami)
    if(!c.r) continue;
    if(live){ dt=c.adt=(c.adt||0)+dt0; if(cd>140 && cd<1e8 && (updateCyclists.n+ci)&1) continue; c.adt=0; }   // ďaleko každý 2. snímok
    let a=c.r.pts[c.i], b=c.r.pts[c.i+1], L=Math.hypot(b.x-a.x,b.z-a.z)||1;
    if(live){ const sl=sigLimit(c.x,c.z,c.h,.9,c.v), v=sl<.6? 0 : Math.min(c.v,sl);   // červená (signals.js)
      c.t+=c.dir*v*dt/L; c.P.ped+=v*dt*1.6;
      while(c.t>1 || c.t<0){
        const ni=c.i+(c.t>1? 1 : -1);
        if(ni>=0 && ni<c.r.pts.length-1){ const over=(c.t>1? c.t-1 : -c.t)*L; c.i=ni; a=c.r.pts[c.i]; b=c.r.pts[c.i+1]; L=Math.hypot(b.x-a.x,b.z-a.z)||1; c.t= c.dir>0? over/L : 1-over/L; continue; }
        // koniec ulice: nadväzujúca ulica, inak otočka
        const endP= c.dir>0? c.r.pts[c.r.pts.length-1] : c.r.pts[0], nx=(cycEnds.get(cycKey(endP))||[]).filter(q=>q.r!==c.r);
        if(nx.length){ const q=nx[(Math.random()*nx.length)|0]; c.r=q.r; c.dir= q.end===0? 1 : -1; c.i= c.dir>0? 0 : c.r.pts.length-2; c.t= c.dir>0? 0 : 1; }
        else { c.dir=-c.dir; c.t=Math.max(0,Math.min(1,c.t)); }
        a=c.r.pts[c.i]; b=c.r.pts[c.i+1]; L=Math.hypot(b.x-a.x,b.z-a.z)||1; break;
      } }
    const ux=(b.x-a.x)/L, uz=(b.z-a.z)/L, side=(laneInfo(c.r) && (c.r._ln.cyc || c.r._ln.n>=3)? c.r._ln.hw-.9 : (roadHW(c.r)||3)/2)*c.dir*(c.wrong? -1 : 1);   // stred pruhu v smere jazdy (v protismere ľavý)
    let sd=side; const px=a.x+(b.x-a.x)*c.t, pz=a.z+(b.z-a.z)*c.t;
    // sklopené závory: cyklista ich prekľučkuje – pred prvou (vpravo) uhne k stredu cesty, za priecestím pred druhou (vľavo) späť do pruhu
    for(const G of CROSSINGS.groups){ if(!(G.a>.4) || G.road!==c.r || Math.abs(G.x-px)>25 || Math.abs(G.z-pz)>25) continue;
      const tv=ux*c.dir, tw=uz*c.dir, d=(px-G.x)*tv+(pz-G.z)*tw, s0= (G.ux*tv+G.uz*tw)>0? G.t0 : -G.t1, s1= (G.ux*tv+G.uz*tw)>0? G.t1 : -G.t0;
      const sm=t=>t<=0? 0 : t>=1? 1 : t*t*(3-2*t);
      const w= sm((d-(s0-9))/7.5)*(1-sm((d-(s0+1))/(Math.max(2,s1-s0-2))));   // 0 → 1 pred prvou závorou, späť na 0 pred druhou
      sd=side*(1-w*1.05);
      break; }   // na vlak nečaká – keď je na koľaji vo chvíli, keď ide vlak, zrazí ho
    // otočka na konci ulice alebo prechod na nadväzujúcu ulicu posunie cieľ o celý pruh (5–7 m) – namiesto skoku tam cyklista plynulo prejde
    const tx=px-uz*sd, tz=pz+ux*sd, kd=Math.exp(-dt*2.2); let ox=(c.ox||0)*kd, oz=(c.oz||0)*kd;
    if(c.px!==undefined){ const jx=c.px-(tx+ox), jz=c.pz-(tz+oz), j2=jx*jx+jz*jz; if(j2>2.25 && j2<400){ ox=c.px-tx; oz=c.pz-tz; } }
    c.ox=ox; c.oz=oz; c.x=tx+ox; c.z=tz+oz; c.px=c.x; c.pz=c.z;
    c.y=surfaceH(c.x,c.z,c.y===undefined? groundH(c.x,c.z)+1 : c.y+1).h+ROAD_Y;
    const hr=Math.atan2(uz*c.dir,ux*c.dir);                               // smer ulice
    if(c.hd===undefined) c.h=hr;
    else { let dh=hr-c.h; dh-=Math.round(dh/(2*Math.PI))*2*Math.PI; c.h+=Math.sign(dh)*Math.min(Math.abs(dh),3.5*dt); }   // otočka do protismeru postupne, nie naraz
    c.hd=1;
    c.mesh.position.set(c.x,c.y,c.z); c.mesh.rotation.set(0,Math.PI/2-c.h,0);
    drawRider(c);
    // vlak zrazí cyklistu na koľaji
    if(live) for(const T of TRAINS.moving){ if(T.v<1) continue; for(const tc of T.cars){ if(tc.cx===undefined || Math.abs(tc.cx-c.x)>15 || Math.abs(tc.cz-c.z)>15) continue;
        const hx=Math.cos(tc.h), hz=Math.sin(tc.h), lx=(c.x-tc.cx)*hx+(c.z-tc.cz)*hz, ly=-(c.x-tc.cx)*hz+(c.z-tc.cz)*hx;
        if(Math.abs(lx)<tc.L/2+.5 && Math.abs(ly)<1.9){ const tv=tc.flip? -T.v : T.v; cycKnock(c, Math.max(6,T.v), { vx:hx*tv, vz:hz*tv, x:tc.cx, z:tc.cz }); break; } }   // otočený vozeň ide proti svojmu h
      if(c.fall) break; }
    if(c.fall) continue;
    // zrážka s obdĺžnikom vozidla (aj dlhý autobus, kamión, kombajn – CAR_HL/HW), nie pri prelete ponad cyklistu
    const clx=(c.x-car.x)*Math.cos(car.h)+(c.z-car.z)*Math.sin(car.h), cly=-(c.x-car.x)*Math.sin(car.h)+(c.z-car.z)*Math.cos(car.h);
    const cIn= live && state==='drive' && Math.abs(clx)<CAR_HL+.5 && Math.abs(cly)<CAR_HW+.6 && (c.y===undefined || Math.abs(car.y-c.y+ROAD_Y)<1.6);
    // kombajn: cyklista pred lištou zmizne v stroji aj s bicyklom (cars.js, combineBlood)
    if(cIn && CAR.grind && clx>CAR_HL-2.8 && (car.fwd||0)>.3){ CAR.grind(); c.r=null; c.mesh.visible=false; hidePed(c.P.k);
      NITRO.tank=1; NITRO.locked=false; showMsg('Cyklista v kombajne. Nitro naplno', 2000); continue; }
    if(cIn && csp>2){
      NITRO.tank=1; NITRO.locked=false;                                   // zrazený cyklista = nitro naplno (počet zrazených sa nemení)
      thud(Math.min(1,csp/20),'body'); showMsg('Zrazil si cyklistu. Nitro naplno', 2000);
      cycKnock(c,csp); }
    else if(cIn){   // stojace (alebo veľmi pomalé) auto: cyklista neprejde cez neho – narazí, odrazí sa a spadne
      const hx=Math.cos(c.h), hz=Math.sin(c.h), v=Math.max(3,c.v);
      thud(.25,'body'); cycKnock(c, v, { vx:-hx*v, vz:-hz*v, x:c.x+hx, z:c.z+hz }); c.back=1;   // po nasadnutí sa otočí, aby nenarazil znova
    }
  }
}
