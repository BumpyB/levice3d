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
function cycModel(){   // len bicykel (jazdca kreslí model chodca)
  if(!cycModel.k) cycModel.k={ wheel:new THREE.TorusGeometry(.32,.045,6,14), frame:new THREE.BoxGeometry(.05,.05,1.0), bar:new THREE.BoxGeometry(.5,.04,.04),
    post:new THREE.BoxGeometry(.04,.32,.04), seat:new THREE.BoxGeometry(.12,.05,.24), dark:new THREE.MeshLambertMaterial({ color:0x222222 }) };
  const K=cycModel.k, g=new THREE.Group(), bike=new THREE.Group(); g.add(bike);
  const paint=new THREE.MeshLambertMaterial({ color:[0x3366cc,0xcc3333,0x33aa55,0xdddddd,0x222222][(Math.random()*5)|0] });
  for(const z of [-.5,.5]){ const w=new THREE.Mesh(K.wheel,K.dark); w.rotation.y=Math.PI/2; w.position.set(0,.4,z); bike.add(w); }   // spodok pneumatiky ~2 cm nad cestou
  const fr=new THREE.Mesh(K.frame,paint); fr.position.set(0,.68,0); bike.add(fr);
  const sp=new THREE.Mesh(K.post,paint); sp.position.set(0,.8,-.2); bike.add(sp);
  const st=new THREE.Mesh(K.seat,K.dark); st.position.set(0,.97,-.22); bike.add(st);
  const fk=new THREE.Mesh(K.post,paint); fk.position.set(0,.86,.42); bike.add(fk);
  const hb=new THREE.Mesh(K.bar,K.dark); hb.position.set(0,1.02,.42); bike.add(hb);
  flatMergeNode(bike,'bicykel'+paint.color.getHex());   // 7 dielov → jedna sieť
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; }); scene.add(g); g.userData.bike=bike; return g;
}
function cycPlace(c, x0, z0){   // na cestu: pri bode (x0,z0), inak náhodne v okolí auta
  for(let tries=0;tries<(x0===undefined? 30 : 1);tries++){
    let x=x0, z=z0; if(x===undefined){ const a=Math.random()*Math.PI*2, rr=40+Math.random()*CYC_R; x=car.x+Math.cos(a)*rr; z=car.z+Math.sin(a)*rr; }
    const nr=nearestRoad(x,z);
    if(!nr || !nr.seg.road || !CYC_HW.has(nr.seg.road.hw) || nr.seg.road.bridge) continue;
    const r=nr.seg.road, i=r.pts.findIndex((p,k)=>k<r.pts.length-1 && Math.abs(p.x-nr.seg.ax)<1e-6 && Math.abs(p.z-nr.seg.az)<1e-6); if(i<0) continue;
    if(x0===undefined) Object.assign(c,{ dir:Math.random()<.5? 1 : -1, wrong:Math.random()<.2, v:3.5+Math.random()*3 });   // asi každý piaty v protismere
    if(x0===undefined){ const vil=!inCity(x,z); if(c.P.village!==vil){ c.P.village=vil; colorPed(c.P); } c.P.lang= vil? 'sk' : pick(SAY_LANGS); }   // na vidieku domáci (ako chodci)
    Object.assign(c,{ r, i, t:nr.t, st:'ride', fall:null }); c.P.st='ride'; cycReset(c); c.mesh.visible=true; return true;
  }
  if(x0===undefined){ c.r=null; c.mesh.visible=false; hidePed(c.P.k); }
  return false;
}
function cycReset(c){ const o=c.mesh.userData.bike; o.position.set(0,0,0); o.rotation.set(0,0,0); }
// jazdec na bicykli: model chodca v sede – nohy šliapu, ruky na riadidlách, mierne predklonený
function drawRider(c){
  const P=c.P, ph=P.ped, R=PRS.rec[P.k], q=R.q, LEAN=.45, sc=P.sc, HY=.99, HZ=-.2;       // bedrá na sedadle (výška, posun od stredu bicykla)
  _e.set(0, Math.PI/2-c.h, 0); _qt.setFromEuler(_e);
  _v.set(c.x+Math.cos(c.h)*HZ, c.y+HY-PRS.HIP*sc, c.z+Math.sin(c.h)*HZ); _sv.set(sc*P.wd, sc, sc); R.B.compose(_v,_qt,_sv); R.on=true;
  const leg=a=>prsIK((.36+.15*Math.cos(a)-HY)/sc, (.06+.15*Math.sin(a)-HZ)/sc, PRS.THIGH, PRS.SHIN, 1);      // chodidlo na pedáli
  const A=leg(ph), D=leg(ph+Math.PI); q.lL=A.a; q.kL=A.b; q.lR=D.a; q.kR=D.b; q.sp=0;
  const sh=PRS.SHY-PRS.HIP, cs=Math.cos(LEAN), sn=Math.sin(LEAN), ty=(1.05-HY)/sc-sh*cs, tz=(.4-HZ)/sc-sh*sn;    // od ramena k riadidlám, v sústave predkloneného trupu
  const H=prsIK(ty*cs+tz*sn, tz*cs-ty*sn, PRS.UPARM, PRS.HANDL, -1); q.aL=q.aR=H.a; q.eL=q.eR=H.b; q.sL=.05; q.sR=-.05;
  q.lean=LEAN; q.hx=-.38; q.hy=0;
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
    case 'walk': { const dx=bx-P.x, dz=bz-P.z, d=Math.hypot(dx,dz);
      if(d<.9){ P.st='lift'; P.t=.9; F.up=1; P.sw=0; break; }
      const s=Math.min(d,1.4*dt); P.x+=dx/d*s; P.z+=dz/d*s; P.h=Math.atan2(dz,dx); P.ph+=dt*7; P.sw=Math.sin(P.ph)*.5; break; }
    case 'lift': P.t-=dt; P.armS=.06+.3*Math.min(1,(.9-P.t)*2); if(P.t<=0){ P.armS=.06;   // nasadne: pokračuje z miesta, kde leží bicykel
      if(!cycPlace(c,bx,bz)){ c.fall=null; cycPlace(c); } } break;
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
  return cycTarget.n=Math.min(CYC_N, Math.round(len/CYC_PER_M));
}
function updateCyclists(dt, live){
  if(!cycRoads) return;
  const csp=Math.hypot(car.vx,car.vz), nT=cycTarget();
  for(let ci=0;ci<CYCLISTS.length;ci++){ const c=CYCLISTS[ci];
    if(c.fall && c.P.shot && Math.hypot(c.x-car.x,c.z-car.z)>CYC_FAR){ c.P.shot=false; c.P.tilt=0; c.P.y=0; c.P.vy=0; cycPlace(c); continue; }   // zastrelený: keď hráč odíde, nový cyklista inde
    if(c.fall){ if(live) cycBike(c,dt); cycRider(c,dt,live); continue; }
    const cd=c.r? Math.hypot(c.x-car.x,c.z-car.z) : 1e9;
    if(ci>=nT){   // nadbytočný (málo ciest okolo): zmizne, keď je ďaleko alebo za autom mimo záberu
      if((c.r || c.mesh.visible) && (cd>CYC_FAR || (cd>200 && (c.x-car.x)*Math.cos(car.h)+(c.z-car.z)*Math.sin(car.h)<0))){ c.r=null; c.mesh.visible=false; hidePed(c.P.k); }
    } else if(cd>CYC_FAR) cycPlace(c);
    if(!c.r) continue;
    let a=c.r.pts[c.i], b=c.r.pts[c.i+1], L=Math.hypot(b.x-a.x,b.z-a.z)||1;
    if(live){ c.t+=c.dir*c.v*dt/L; c.P.ped+=c.v*dt*1.6;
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
    c.x=px-uz*sd; c.z=pz+ux*sd;
    c.y=surfaceH(c.x,c.z,c.y===undefined? groundH(c.x,c.z)+1 : c.y+1).h+ROAD_Y;
    c.h=Math.atan2(uz*c.dir,ux*c.dir);
    c.mesh.position.set(c.x,c.y,c.z); c.mesh.rotation.set(0,Math.PI/2-c.h,0);
    drawRider(c);
    // vlak zrazí cyklistu na koľaji
    if(live) for(const T of TRAINS.moving){ if(T.v<1) continue; for(const tc of T.cars){ if(tc.cx===undefined || Math.abs(tc.cx-c.x)>15 || Math.abs(tc.cz-c.z)>15) continue;
        const hx=Math.cos(tc.h), hz=Math.sin(tc.h), lx=(c.x-tc.cx)*hx+(c.z-tc.cz)*hz, ly=-(c.x-tc.cx)*hz+(c.z-tc.cz)*hx;
        if(Math.abs(lx)<tc.L/2+.5 && Math.abs(ly)<1.9){ cycKnock(c, Math.max(6,T.v), { vx:hx*T.v, vz:hz*T.v, x:tc.cx, z:tc.cz }); break; } }
      if(c.fall) break; }
    if(c.fall) continue;
    // zrážka s obdĺžnikom vozidla (aj dlhý autobus, kamión, kombajn – CAR_HL/HW), nie pri prelete ponad cyklistu
    const clx=(c.x-car.x)*Math.cos(car.h)+(c.z-car.z)*Math.sin(car.h), cly=-(c.x-car.x)*Math.sin(car.h)+(c.z-car.z)*Math.cos(car.h);
    const cIn= live && state==='drive' && Math.abs(clx)<CAR_HL+.5 && Math.abs(cly)<CAR_HW+.6 && (c.y===undefined || Math.abs(car.y-c.y+ROAD_Y)<1.6);
    // kombajn: cyklista pred lištou zmizne v stroji aj s bicyklom (cars.js, combineBlood)
    if(cIn && CAR.grind && clx>CAR_HL-2.8 && (car.fwd||0)>.3){ CAR.grind(); c.r=null; c.mesh.visible=false; hidePed(c.P.k);
      NITRO.tank=1; NITRO.locked=false; showMsg('🚴 Cyklista v kombajne! 🔥 Nitro naplno', 2000); continue; }
    if(cIn && csp>2){
      NITRO.tank=1; NITRO.locked=false;                                   // zrazený cyklista = nitro naplno (počet zrazených sa nemení)
      thud(Math.min(1,csp/20)); showMsg('🚴 Zrazil si cyklistu! 🔥 Nitro naplno', 2000);
      cycKnock(c,csp); }
  }
}
