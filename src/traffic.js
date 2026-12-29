'use strict';
// Levice 3D – NPC autá: civilné Škody Felicie v náhodných farbách (model policajnej Felicie bez majáka a polepu)
// jazdia po cestách (graf bez poľných a servisných ciest), v pravom pruhu, náhodne odbočujú; je ich len pár
const TRAFFIC={ cars:[], G:null, N:6, spawnT:0, ok:false };
// laky áut v premávke aj na parkoviskách (sRGB – hra kreslí bez prevodu); bežné farby sú v zozname viackrát, aby boli ulice pestré, ale nie gýčové
const CAR_PAINTS=[
  0xf2f2ee,0xf2f2ee,0xe9e6da,0xd8d4c4,0xc9ccd0,0xc9ccd0,0xa9adb2,0xa9adb2,0x8d9299,0x6c7178,0x4a4f55,0x4a4f55,0x2c2f34,0x1b1c1f,0x1b1c1f,      // biela, slonová kosť, strieborná, sivá, čierna
  0xb5161b,0xd22a22,0x8c1a1f,0x6a1f2b,0x4a1722,0xa8452f,0xc8641d,0xe07a1c,                                // červená, vínová, tehlová, oranžová
  0xd8c23a,0xe8b820,0xefdf8a,0xb08a3c,0x8a6a45,0x5a4030,0xc4ad86,                                             // žltá, zlatá, hnedá, béžová
  0x2a5a35,0x1f3f2c,0x3f8a4a,0x7d8a5a,0x9bbf3f,0x8fb8a0,0x1f7a78,0x3fa7a3,                                // zelená, olivová, limetková, mätová, tyrkysová
  0x1d3f8a,0x14254f,0x2f62c4,0x3c6f9e,0x6f9cc4,0xa9c6dc,                                                      // modrá od tmavej po bledú
  0x4b2f6b,0x7a4a86,0xc06a86 ];                                                                           // fialová, ružová
const PHANTOM_PAINTS=[0x0c0c0f,0x0c0c0f,0x6b6f66,0xe6e5df,0x8f979e,0x15254a,0x4a1420,0x16352a,0x5a4636,0x3a2348];
function carPaintPick(L){ return L[(Math.random()*L.length)|0]; }
const TRAFFIC_HIDE=new Set(['beaconL','beaconR','lightbar']);
const TRAFFIC_HL=2.0, TRAFFIC_HW=.85;   // polovica dĺžky / šírky Felicie (kolízie)

function trafficInit(){
  const K=CAR_MODELS.police && CAR_MODELS.police.kit; if(!K || !WORLD || !WORLD.roads) return;
  // len cesty pre autá (bez tracku, service, obytných zón a peších ciest)
  TRAFFIC.G=buildRoadGraph(r=>(RANK[r.hw]??9)<=6, typeof busOneway==='function'? busOneway : null);
  TRAFFIC.N=IS_TOUCH? 7 : 14;   // viac áut, menej autobusov
  for(let i=0;i<TRAFFIC.N;i++) TRAFFIC.cars.push(trafficMakeCar(K, i));
  // Hummery H2: jazdia len zriedka (biely s orlom a jednofarebný), jeden parkuje pred Deska barom
  for(const sc of IS_TOUCH? ['eagle'] : ['eagle','yellow']) TRAFFIC.cars.push(trafficMakeHummer(sc));
  TRAFFIC.cars.push(trafficMakePhantom());   // Rolls-Royce Phantom – najvzácnejší, jediný
  const sp=hummerDeskaSpot();
  if(sp){ const C=trafficMakeHummer('eagle'); C.park=true; TRAFFIC.cars.push(C);
    Object.assign(C,{ x:sp.x, z:sp.z, h:sp.h, v:0, active:true }); C.y=surfaceH(C.x,C.z,groundH(C.x,C.z)).h; C.g.visible=true; }
  TRAFFIC.ok=true;
}
// kópia modelu policajnej Felicie: spoločné geometrie, vlastný lak (bez textúry polepu) a koncové svetlá
function trafficMakeCar(K, i){
  const g=K.group.clone(true), A=[], B=[]; K.group.traverse(o=>A.push(o)); g.traverse(o=>B.push(o));
  const map=new Map(A.map((o,k)=>[o,B[k]]));
  for(const o of B.filter(o=>o.isSprite)) o.parent.remove(o);
  const paint=K.mats.paint.clone(); paint.map=null; paint.name='npcPaint';
  const tail=K.mats.tail? K.mats.tail.clone() : null;
  g.traverse(o=>{ if(!o.isMesh) return;
    if(TRAFFIC_HIDE.has(o.material.name) || TRAFFIC_HIDE.has(o.name)) o.visible=false;
    else if(o.material===K.mats.paint) o.material=paint;
    else if(tail && o.material===K.mats.tail) o.material=tail; });
  g.visible=false; scene.add(g);
  return { g, wheels:K.wheels.map(w=>map.get(w)), steer:K.steer.map(w=>map.get(w)), paint, tail, wr:K.wr||.3, hl:TRAFFIC_HL, hw:TRAFFIC_HW, mass:.8,
           env0:paint.envMapIntensity, active:false, x:0, z:0, y:0, h:0, v:0, s:0, pts:null, prevN:-1, lastN:-1,
           stuckT:0, shockT:0, brake:false, id:i };
}
function trafficMakeHummer(scheme){
  const M=buildHummerModel(scheme); M.g.visible=false; scene.add(M.g);
  return Object.assign(M, { hummer:true, scheme, fixed:true, mass:2, active:false, x:0, z:0, y:0, h:0, v:0, s:0, pts:null, prevN:-1, lastN:-1, stuckT:0, shockT:0, brake:false });
}
// jazdný pruh a rýchlosť úseku podľa najbližšej cesty (OSM) pri strede hrany
function trafficMakePhantom(){
  const M=buildPhantomModel(); M.g.visible=false; scene.add(M.g);
  return Object.assign(M, { phantom:true, fixed:true, mass:2.6, active:false, x:0, z:0, y:0, h:0, v:0, s:0, pts:null, prevN:-1, lastN:-1, stuckT:0, shockT:0, brake:false });
}
function trafficEdgeInfo(ax,az,bx,bz){
  const mx=(ax+bx)/2, mz=(az+bz)/2; let best=null, bd=6;
  for(const sg of WORLD.roadGrid.query(mx,mz,[])){ if(!sg.road || (RANK[sg.road.hw]??9)>6) continue;
    const d=pointSegDist(mx,mz,sg.ax,sg.az,sg.bx,sg.bz); if(d<bd){ bd=d; best=sg; } }
  const r=best && best.road, hw=r? (roadHW(r)||3) : 3, rank=r? RANK[r.hw] : 5;
  const ow=r && typeof busOneway==='function'? busOneway(r) : 0;
  const real=roadLane(r), lane= real!==null? real : ow? (rank<=3? hw*.4 : Math.min(1.2,hw*.25)) : Math.max(1.35,Math.min(2.2,hw*.45));   // jeden pás delenej cesty (2 pruhy) – pravý pruh
  const v= r && r.rural? (rank<=3? 22 : rank<=4? 18 : 14) : (rank<=3? 13.5 : rank<=4? 12.5 : 9.5);
  return { lane, v };
}
// pridá ďalšiu hranu trasy (body v pravom pruhu); na križovatke náhodne, radšej rovno, nie späť
function trafficExtend(C){
  const G=TRAFFIC.G, a=C.lastN, A=G.adj[a], opts=[];
  const dx0=G.X[a]-(C.prevN>=0? G.X[C.prevN] : G.X[a]-Math.cos(C.h)), dz0=G.Z[a]-(C.prevN>=0? G.Z[C.prevN] : G.Z[a]-Math.sin(C.h)), l0=Math.hypot(dx0,dz0)||1;
  for(let k=0;k<A.length;k+=2){ const b=A[k]; if(b===C.prevN || b===a) continue;
    const dx=G.X[b]-G.X[a], dz=G.Z[b]-G.Z[a], l=Math.hypot(dx,dz)||1, c=(dx*dx0+dz*dz0)/(l*l0);
    if(c<-.5) continue;                                           // ostrá spätná zákruta
    opts.push([b, .25+Math.max(0,c)*1.5+Math.random()]); }
  if(!opts.length) for(let k=0;k<A.length;k+=2) if(A[k]!==a) opts.push([A[k],Math.random()]);   // slepá ulica – otočí sa
  if(!opts.length) return false;
  opts.sort((p,q)=>q[1]-p[1]); const b=opts[0][0];
  const ax=G.X[a], az=G.Z[a], bx=G.X[b], bz=G.Z[b], l=Math.hypot(bx-ax,bz-az)||1, ux=(bx-ax)/l, uz=(bz-az)/l;
  const E=trafficEdgeInfo(ax,az,bx,bz), ox=-uz*E.lane, oz=ux*E.lane;   // vpravo od smeru jazdy (x = východ, z = juh)
  const P=C.pts, last=P[P.length-1];
  // zákruta na začiatku hrany: obmedzenie rýchlosti na poslednom bode
  if(P.length>1){ const q=P[P.length-2], px=last.x-q.x, pz=last.z-q.z, pl=Math.hypot(px,pz)||1;
    const ang=Math.acos(Math.max(-1,Math.min(1,(px*ux+pz*uz)/pl)));
    last.vmax=Math.min(last.vmax, ang<.12? 99 : Math.max(4,12*(1-ang/1.8))); }
  const add=(x,z)=>{ const p=P[P.length-1], d=Math.hypot(x-p.x,z-p.z); if(d<.3) return; P.push({ x, z, c:p.c+d, v:E.v, vmax:99 }); };
  if(l>2) add(ax+ox+ux*Math.min(2.5,l*.3), az+oz+uz*Math.min(2.5,l*.3));
  add(bx+ox-ux*Math.min(2.5,l*.3), bz+oz-uz*Math.min(2.5,l*.3));
  if(l<=2) add(bx+ox, bz+oz);
  C.prevN=a; C.lastN=b; return true;
}
function trafficPointAt(C, s){
  const P=C.pts; let k=1; while(k<P.length-1 && P[k].c<s) k++;
  const a=P[k-1], b=P[k], u=Math.max(0,Math.min(1,(s-a.c)/((b.c-a.c)||1)));
  return { x:a.x+(b.x-a.x)*u, z:a.z+(b.z-a.z)*u, i:k };
}
// nové auto na ceste 170–420 m od hráča, kde ho nevidí (za budovou alebo za ním)
function trafficSpawn(C){
  const G=TRAFFIC.G, fx=Math.cos(car.h), fz=Math.sin(car.h); let best=-1, bs=-1e9;
  // stíhačka: autá vznikajú na okraji dohľadu (ciele pre rakety), inak 110–420 m od hráča
  const jet=typeof JET!=='undefined' && JET.on, ff=scene.fog? scene.fog.far : 950, dMin=jet? ff*.55 : 110, dMax=jet? ff+300 : 420;
  for(let t=0;t<60;t++){ const n=(Math.random()*G.X.length)|0; if(G.adj[n].length<2) continue;
    const dx=G.X[n]-car.x, dz=G.Z[n]-car.z, d=Math.hypot(dx,dz); if(d<dMin || d>dMax) continue;
    const behind=(dx*fx+dz*fz)/d<-.2, hidden=jet? d>ff*.8 || behind : behind || losBlocked(car.x,car.z,G.X[n],G.Z[n]);
    if(!hidden && d<(jet? 1e9 : 330)) continue;   // za budovou aj bližšie (od 110 m), na dohľad len ďaleko v hmle
    if(mpnSees(G.X[n],G.Z[n])) continue;      // online: ani pred očami iného hráča (mp-npc.js)
    let near=1e9; for(const o of TRAFFIC.cars) if(o.active) near=Math.min(near, Math.hypot(o.x-G.X[n],o.z-G.Z[n]));
    if(near<45) continue;
    const sc=Math.random()+Math.min(near,200)/200; if(sc>bs){ bs=sc; best=n; } }
  if(best<0) return false;
  const A=G.adj[best], nb=A[((Math.random()*A.length/2)|0)*2];
  Object.assign(C,{ prevN:nb, lastN:best, h:Math.atan2(G.Z[best]-G.Z[nb],G.X[best]-G.X[nb]), s:0, stuckT:0, shockT:0 });
  C.pts=[{ x:G.X[best], z:G.Z[best], c:0, v:10, vmax:99 }];
  for(let k=0;k<4;k++) if(!trafficExtend(C)) break;
  if(C.pts.length<3) return false;
  C.pts.shift(); C.pts[0].c=0; for(let k=1;k<C.pts.length;k++) C.pts[k].c=C.pts[k-1].c+Math.hypot(C.pts[k].x-C.pts[k-1].x,C.pts[k].z-C.pts[k-1].z);
  const P=C.pts[0], Q=C.pts[1]; C.x=P.x; C.z=P.z; C.h=Math.atan2(Q.z-P.z,Q.x-P.x); C.v=C.pts[1].v*.7;
  C.y=roadTopH(C.x,C.z);
  if(C.recolor) C.recolor(carPaintPick(C.phantom? PHANTOM_PAINTS : CAR_PAINTS)); else if(!C.fixed) C.paint.color.setHex(carPaintPick(CAR_PAINTS));      // biely Hummer s orlom ostáva
  dmgRepair(C.g); C.active=true; C.g.visible=true; return true;
}
function trafficDespawn(C){ if(C.pkd){ pkdGone(C); return; } mpnDrop(C); C.flat=null; C.crashV=0; C.yo=0; C.active=false; C.g.visible=false; C.pts=null; }
// počet áut podľa dennej doby (v noci menej) – ako autobusy
function trafficCap(){
  const L=typeof DN!=='undefined' && DN.L!==undefined? DN.L : 1;
  const N=Math.min(TRAFFIC.N,qual().cars); return L<.35? Math.ceil(N*.3) : L<.6? Math.ceil(N*.6) : N;
}
function updateTraffic(dt, live){
  if(!TRAFFIC.ok){ if(WORLD && WORLD.roadGrid && CAR_MODELS.police && CAR_MODELS.police.kit) trafficInit(); if(!TRAFFIC.ok) return; }
  const cap=trafficCap(), on=typeof DN!=='undefined'? Math.max(0,Math.min(1,(DN.N-.25)/.4)) : 0;
  let nAct=0; for(const C of TRAFFIC.cars) if(C.active && !C.park && !C.rival && mpnNear(C.x,C.z)) nAct++;
  if(live){ TRAFFIC.spawnT-=dt;
    if(nAct<cap && TRAFFIC.spawnT<=0){ TRAFFIC.spawnT=.8; const C=trafficPickFree(); if(C && trafficSpawn(C)) nAct++; } }
  for(const C of TRAFFIC.cars){
    if(!C.active) continue;
    if(C.park){ if(!C.pkd) C.g.visible=Math.hypot(C.x-car.x,C.z-car.z)<1500; if(live && C.kn) trafficKnockStep(C, dt, true); continue; }   // zaparkovaný Hummer – pohne sa len po náraze
    if(C.sto){ stoCarStep(C, dt, live); continue; }   // auto misie príbehu (story.js)
    if(C.rival){ raceRivalStep(C, dt, live); continue; }   // súper v pretekoch (race.js) – vlastná trasa, nemizne
    if(C.mpg){ mpnCar(C, dt); continue; }   // auto, ktoré počíta iný hráč (mp-npc.js)
    const dP=Math.hypot(C.x-car.x,C.z-car.z);
    const seen=dP<60 || (dP<260 && ((C.x-car.x)*Math.cos(car.h)+(C.z-car.z)*Math.sin(car.h))/dP>.3);   // ďalej je v hmle
    const jetOn=typeof JET!=='undefined' && JET.on, ffar=scene.fog? scene.fog.far : 950;
    if(dP>(jetOn? ffar+600 : 550) && !mpnKeep(C.x,C.z,550) || (nAct>cap && dP>(jetOn? ffar : 250) && !seen && mpnNear(C.x,C.z) && mpnPrune(C.x,C.z))){ trafficDespawn(C); nAct--; continue; }
    if(!live) continue;
    if(C.kn){ if(trafficKnockStep(C, dt, seen)){ trafficDespawn(C); nAct--; } continue; }   // odhodené po náraze
    const fx=Math.cos(C.h), fz=Math.sin(C.h), rx=-fz, rz=fx;
    const ahead=(x,z,lat,from,to)=>{ const ax=x-C.x, az=z-C.z, al=ax*fx+az*fz, la=ax*rx+az*rz; return al>from && al<to && Math.abs(la)<lat ? al : null; };
    // rýchlosť: trieda cesty, zákruty v najbližších 40 m
    const P0=trafficPointAt(C, C.s); let vT=C.pts[P0.i].v;
    for(let j=P0.i;j<C.pts.length && C.pts[j].c-C.s<40;j++) vT=Math.min(vT, Math.sqrt(C.pts[j].vmax**2+4*Math.max(0,C.pts[j].c-C.s)));
    // prekážky: hráč, iné autá, autobusy, polícia, chodci, cyklisti
    let blk=1e9;
    if(Math.abs(car.y-C.y)<2.5){ const a=ahead(car.x,car.z,Math.min(2,(C.hw||TRAFFIC_HW)+CAR_HW+.35),-1,25); if(a!==null) blk=Math.min(blk,a-C.hl-3); }   // popri BMX a chodcovi prejde, na auto vedľa seba počká
    for(const o of mpBodies()){ if(Math.abs(o.x-C.x)>30 || Math.abs(o.z-C.z)>30 || Math.abs(o.y-C.y)>2.5) continue; const a=ahead(o.x,o.z,(C.hw||TRAFFIC_HW)+Math.min(1,o.hw)+.35,-1,25+o.hl); if(a!==null) blk=Math.min(blk,a-C.hl-o.hl-1); }   // ostatní hráči online
    for(const o of TRAFFIC.cars){ if(o===C || !o.active || o.pkd && !o.mv || Math.abs(o.x-C.x)>30 || Math.abs(o.z-C.z)>30) continue;
      if(Math.cos(o.h)*fx+Math.sin(o.h)*fz<.2) continue;            // protiidúce sa minú
      const a=ahead(o.x,o.z,1.8,0,28); if(a!==null) blk=Math.min(blk,a-C.hl-o.hl-2); }
    for(const B of BUSES){ if(!B.active || Math.abs(B.x-C.x)>35 || Math.abs(B.z-C.z)>35) continue; const a=ahead(B.x,B.z,2.2,-2,32); if(a!==null) blk=Math.min(blk,a-C.hl-(typeof BUS_L!=='undefined'? BUS_L/2 : 6)-2); }
    if(POLICE.on) for(const U of POLICE.units.concat(POLICE.left)){ if(Math.abs(U.x-C.x)>25 || Math.abs(U.z-C.z)>25) continue; const a=ahead(U.x,U.z,2,-1,20); if(a!==null) blk=Math.min(blk,a-C.hl-TRAFFIC_HL-2); }
    for(const p of PEDS){ if(!p.active || Math.abs(p.x-C.x)>20 || Math.abs(p.z-C.z)>20) continue; const a=ahead(p.x,p.z,1.3,0,14); if(a!==null) blk=Math.min(blk,a-C.hl-1.8); }
    for(const c of CYCLISTS){ if(c.fall || !c.r || Math.abs(c.x-C.x)>20 || Math.abs(c.z-C.z)>20) continue; const a=ahead(c.x,c.z,1.4,0,14); if(a!==null) blk=Math.min(blk,a-C.hl-2); }
    // traktor s vlečkou na ceste – autá idú za ním
    for(const o of farmBodies()){ if(Math.abs(o.x-C.x)>40 || Math.abs(o.z-C.z)>40) continue; const a=ahead(o.x,o.z,2.2,-1,35); if(a!==null) blk=Math.min(blk,a-C.hl-o.hl-2); }
    // kamión s návesom na ceste – autá spomalia za ním
    if(typeof truckBodies==='function') for(const o of truckBodies()){ if(Math.abs(o.x-C.x)>45 || Math.abs(o.z-C.z)>45) continue; const a=ahead(o.x,o.z,2.4,-1,40); if(a!==null) blk=Math.min(blk,a-C.hl-o.hl-2.5); }
    { const g=npcProbe(C,C.npcK||'car',C.x,C.z,C.h,C.hl,C.hw||TRAFFIC_HW,Math.max(2.5,Math.min(13,C.v*.9+2))); if(g<1e8) blk=Math.min(blk,g-1); }   // obrysy vozidiel (križujúce, zatáčajúce)
    if(blk<1e8) vT=Math.min(vT, Math.max(0,blk*.9));
    const sl=sigLimit(C.x,C.z,C.h,C.hl,C.v); if(sl<vT) vT=sl<.6? 0 : sl;   // červená (signals.js)
    if(C.flat){ const n=C.flat[0]+C.flat[1]+C.flat[2]+C.flat[3]; if(n) vT=Math.min(vT, n>=2? 3 : 7); }   // prestrelené pneumatiky (onfoot.js): ide pomaly
    const yld=rescueYield(C) || vehSirenYield(C); if(yld) vT=Math.min(vT,2.5); C.yo=(C.yo||0)+((yld? 1.5 : 0)-(C.yo||0))*Math.min(1,dt*1.8);   // sanitka / hasiči so sirénou: ku kraju a spomaliť (rescue.js)
    if(C.shockT>0){ C.shockT-=dt; vT=0; }                            // po náraze chvíľu stojí
    C.brake=vT<C.v-.5;
    C.v+=Math.max(-6*dt, Math.min(2.2*dt, vT-C.v));
    C.s+=C.v*dt;
    // zaseknuté (napr. zrážka v križovatke) – mimo dohľadu zmizne
    if(C.v<.3 && sl>1e8) C.stuckT+=dt; else C.stuckT=0;
    if(C.stuckT>12 && !seen){ trafficDespawn(C); nAct--; continue; }
    // trasa vopred aspoň 60 m; prejdené body sa zahodia
    while(C.pts[C.pts.length-1].c-C.s<60) if(!trafficExtend(C)) break;
    const rem=C.pts[C.pts.length-1].c-C.s;
    if(rem<1){ C.v=0; if(!seen){ trafficDespawn(C); nAct--; continue; } }   // slepá ulica
    else if(rem<25) C.v=Math.min(C.v, Math.sqrt(4*rem));
    while(C.pts.length>3 && C.pts[1].c<C.s-10) C.pts.shift();
    // predok po pruhu, natočenie podľa bodu pred autom (plynulé zatáčanie)
    const F=trafficPointAt(C, C.s), kx=1-Math.exp(-dt*6), ox=C.x, oz=C.z;
    C.x+=(F.x+rx*C.yo-C.x)*kx; C.z+=(F.z+rz*C.yo-C.z)*kx;
    const T=trafficPointAt(C, C.s+3.2), th=Math.atan2(T.z-C.z,T.x-C.x);
    let dh=Math.atan2(Math.sin(th-C.h),Math.cos(th-C.h)); C.steerA=Math.max(-.6,Math.min(.6,dh*1.5));
    C.h+=dh*Math.min(1,dt*5);
    C.y+=(surfaceH(C.x,C.z,C.y).h-C.y)*Math.min(1,dt*10);
    C.spd=Math.hypot(C.x-ox,C.z-oz)/Math.max(dt,1e-4);
    trafficHonkCheck(C, dt, fx, fz);
  }
  // model
  for(const C of TRAFFIC.cars){ if(!C.active || C.pkd) continue;      // zaparkované kreslí parked.js
    C.g.position.set(C.x,C.y,C.z); C.g.rotation.set(0,Math.PI/2-C.h,0);
    if(C.flat){ const w=footNpcWheels(C), d=C.flat.map(f=>-f*.11);   // prestrelené pneumatiky: roh klesne na disk (ako auto hráča)
      C.g.position.y+=(d[0]+d[1]+d[2]+d[3])/4;
      C.g.rotation.set(-Math.atan2((d[0]+d[1]-d[2]-d[3])/2, w.wz[0]-w.wz[1]), Math.PI/2-C.h, Math.atan2((d[0]+d[2]-d[1]-d[3])/2, 2*w.wx), 'YXZ'); }
    if(live){ const spin=C.v/C.wr*dt; for(const w of C.wheels) w.rotation.x+=spin; }
    for(const s of C.steer) s.rotation.y=-(C.steerA||0);
    if(C.tail) C.tail.emissiveIntensity=C.brake? 2.2 : .12+on*.8;
    if(C.env0!==undefined) C.paint.envMapIntensity=C.env0*(1-.8*on);
    if(C.head) C.head.emissiveIntensity=on*1.6; }
}
// klaksón: vodič trúbi, keď sa hráč na neho rúti a o chvíľu sa zrazia (predikcia najbližšieho priblíženia)
const TRAFFIC_HONK={ gap:0 };
function trafficHonkCheck(C, dt, fx, fz){
  if(C.honkT>0) C.honkT-=dt;
  if(state!=='drive' || (typeof JET!=='undefined' && JET.on) || C.honkT>0) return;
  const px=car.x-C.x, pz=car.z-C.z, d2=px*px+pz*pz;
  if(d2>50*50 || d2<3.5*3.5 || Math.abs(car.y-C.y)>2.5) return;
  const wx=car.vx-fx*C.v, wz=car.vz-fz*C.v, w2=wx*wx+wz*wz;
  if(w2<5*5) return;                                                // pomalé priblíženie netrúbi
  const t=-(px*wx+pz*wz)/w2; if(t<.15 || t>2.2) return;
  const mx=px+wx*t, mz=pz+wz*t;
  if(mx*mx+mz*mz>2.6*2.6) return;                                   // minú sa
  if(Math.hypot(car.vx,car.vz)<3) return;                            // hráč stojí – to rieši brzdenie NPC
  C.honkT=3+Math.random()*1.5;
  if(TRAFFIC_HONK.gap>performance.now()) return; TRAFFIC_HONK.gap=performance.now()+350;
  trafficHonk(C, Math.sqrt(d2), t<.9);
}
// zvuk klaksónu NPC auta: Felicia vyšší dvojtón, Hummer hlboký, Phantom mäkký; hlasitosť a strana podľa polohy
function trafficHonk(C, dist, urgent){
  if(!audio.ctx || audio.muted) return;
  const c=audio.ctx, t0=c.currentTime;
  const tones=C.phantom? [330,415] : C.hummer? [262,311] : [(C.id%3)? 415 : 370, (C.id%3)? 523 : 466];
  const vol=.075*Math.max(.25, 1-dist/60);
  const rx=-Math.sin(car.h), rz=Math.cos(car.h), pan=Math.max(-.9,Math.min(.9,((C.x-car.x)*rx+(C.z-car.z)*rz)/Math.max(6,dist)));
  const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=C.phantom? 1400 : 2000;
  const g=c.createGain(); g.gain.value=0; f.connect(g);
  if(c.createStereoPanner){ const sp=c.createStereoPanner(); sp.pan.value=pan; g.connect(sp); sp.connect(audio.master); } else g.connect(audio.master);
  // vystrašený vodič: dlhé trúbenie; inak dve krátke
  const beeps=urgent? [[0,.9]] : [[0,.16],[.24,.45]];
  for(const [a,b] of beeps){ g.gain.setValueAtTime(0,t0+a); g.gain.linearRampToValueAtTime(vol,t0+a+.02); g.gain.setValueAtTime(vol,t0+b-.03); g.gain.linearRampToValueAtTime(0,t0+b); }
  const end=beeps[beeps.length-1][1];
  for(const fr of tones){ const o=c.createOscillator(); o.type=C.phantom? 'triangle' : 'square'; o.frequency.value=fr*(.98+Math.random()*.04); o.connect(f); o.start(t0); o.stop(t0+end+.05); }
}
// zrážka hráča s NPC autom (obdĺžnik auta vs. kruh hráča, ako autobusy)
function trafficCollide(){
  if(!TRAFFIC.ok) return;
  for(const C of TRAFFIC.cars){
    if(!C.active || Math.abs(car.y-C.y)>2.5) continue;
    const fx=Math.cos(C.h), fz=Math.sin(C.h), dx=car.x-C.x, dz=car.z-C.z;
    if(dx*dx+dz*dz>9*9) continue;
    const lx=dx*fx+dz*fz, ly=-dx*fz+dz*fx, hx=C.hl, hy=C.hw, R=1.25;
    const cxl=Math.max(-hx,Math.min(hx,lx)), cyl=Math.max(-hy,Math.min(hy,ly));
    let nx=lx-cxl, ny=ly-cyl, d=Math.hypot(nx,ny);
    if(d>=R) continue;
    if(d<1e-6){ const px=hx-Math.abs(lx), py=hy-Math.abs(ly); if(px<py){ nx=Math.sign(lx)||1; ny=0; d=-px; } else { nx=0; ny=Math.sign(ly)||1; d=-py; } }
    else { nx/=d; ny/=d; }
    const push=R-d, wx=nx*fx-ny*fz, wz=nx*fz+ny*fx, PM=physPlayerMass(), pk=PM>1.5? (C.mass||1)/(PM+(C.mass||1)) : 1;
    car.x+=wx*push*pk; car.z+=wz*push*pk;                          // ťažké vozidlo (autobus, kamión, kombajn) odtlačí NPC auto, samo sa skoro nepohne
    if(pk<1){ C.x-=wx*push*(1-pk); C.z-=wz*push*(1-pk); }
    // rýchlosť NPC auta (pri odhodení vlastný vektor), náraz = ráz dvoch rovnako ťažkých áut
    const nvx=C.kn? C.kn.vx : fx*C.v, nvz=C.kn? C.kn.vz : fz*C.v;
    const vn=(car.vx-nvx)*wx+(car.vz-nvz)*wz;
    if(vn>=0) continue;
    if(C.phantom && -vn>1) phantomHit();   // Rolls-Royce Phantom: naháňačka s 5 hliadkami a vrtuľníkom
    if(FOOT.on && nvx*wx+nvz*wz<2.5){ car.vx-=vn*wx; car.vz-=vn*wz; if(C.v>.3 && !C.kn) C.shockT=Math.max(C.shockT||0,1.5); continue; }   // pešo do stojaceho alebo pomalého auta: len zastanem, auto sa nepohne ani nepoškodí
    if(-vn<2.5 && !C.kn && PM<=1.5){ car.vx-=vn*1.3*wx; car.vz-=vn*1.3*wz; C.v*=.6; C.shockT=Math.max(C.shockT,1.5); continue; }   // len dotyk – NPC stojí pevne
    const m=C.mass||1, j=-(1+.35)*vn/(1/PM+1/m);                  // hráč = 1 (kamión 10, autobus 8, kombajn 6), Felicia .8, Hummer 2
    car.vx+=j/PM*wx; car.vz+=j/PM*wz;
    const Jx=-j*wx/m, Jz=-j*wz/m, rX=fx*cxl-fz*cyl, rZ=fz*cxl+fx*cyl;   // ráz na NPC v mieste dotyku (r od stredu auta)
    const K=C.kn||(C.kn={ vx:nvx, vz:nvz, w:0, t:0 });
    K.vx+=Jx; K.vz+=Jz; K.w=Math.max(-2.5,Math.min(2.5,K.w+(rX*Jz-rZ*Jx)/(1.6*C.hl*C.hl/4)*.45)); K.t=0;
    C.v=Math.hypot(K.vx,K.vz); C.brake=true; if(!CAR.light) C.crashV=Math.max(C.crashV||0,-vn);   // bicykel auto nerozbije – nesmie z neho ostať horiaci vrak
    if(-vn>3) thud(Math.min(1,-vn/15));
    dmgNpc(C,wx,wz,j/m,cxl,-cyl);   // plechy a okná na strane nárazu (damage.js)
  }
}
// odhodené auto: šmýka sa a točí, trenie ho zastaví; potom chvíľu stojí a pokračuje po najbližšej ceste
// (vráti true, ak má zmiznúť – stojí mimo cesty a hráč ho nevidí)
function trafficKnockStep(C, dt, seen){
  const K=C.kn, sp=Math.hypot(K.vx,K.vz);
  if(sp>.05){ const dec=Math.min(sp, 7.5*dt); K.vx-=K.vx/sp*dec; K.vz-=K.vz/sp*dec; }   // šmykové trenie
  K.w*=Math.exp(-dt*2.2); if(Math.abs(K.w)<.05) K.w=0;
  const nx=C.x+K.vx*dt, nz=C.z+K.vz*dt;
  if(inBuilding(nx,nz)){ K.vx*=-.3; K.vz*=-.3; K.w*=.5; if(sp>3) thud(Math.min(.6,sp/20)); }   // odrazí sa od budovy
  else { C.x=nx; C.z=nz; }
  C.h+=K.w*dt; C.v=Math.hypot(K.vx,K.vz); C.steerA=0;
  C.y+=(surfaceH(C.x,C.z,C.y).h-C.y)*Math.min(1,dt*10);
  if(C.v>.3 || K.w) return false;
  if(C.park){ C.kn=null; return false; }   // zaparkovaný ostane, kde skončil
  if(C.crashV && rescueCrash(C)) return true;   // po tvrdej zrážke ostane vrak, prídu hasiči (rescue.js)
  K.t+=dt; if(K.t<2.5) return false;
  // späť na cestu: najbližší uzol, smer čo najbližší natočeniu auta
  const G=TRAFFIC.G, n=nearestNode(C.x,C.z,G); if(n<0 || !G.adj[n].length) return !seen;
  if(Math.hypot(G.X[n]-C.x,G.Z[n]-C.z)>25) return !seen;
  let prev=-1, bc=-2; const A=G.adj[n];
  for(let k=0;k<A.length;k+=2){ const b=A[k], dx=G.X[n]-G.X[b], dz=G.Z[n]-G.Z[b], l=Math.hypot(dx,dz)||1, c=(dx*Math.cos(C.h)+dz*Math.sin(C.h))/l; if(c>bc){ bc=c; prev=b; } }
  C.kn=null; C.prevN=prev; C.lastN=n; C.s=0; C.v=0; C.stuckT=0; C.shockT=1;
  C.pts=[{ x:C.x, z:C.z, c:0, v:6, vmax:5 }];
  for(let k=0;k<4;k++) if(!trafficExtend(C)) break;
  return false;
}
// voľné auto na vypustenie: Phantom výnimočne (~1 zo 40), Hummer zriedka (~1 z 6), inak Felicia
function trafficPickFree(){
  const free=TRAFFIC.cars.filter(c=>!c.active && !c.park && !c.rival && !c.jacked), hum=free.filter(c=>c.hummer), fel=free.filter(c=>!c.hummer && !c.phantom && !c.mpId);
  const ph=free.find(c=>c.phantom); if(ph && Math.random()<.025) return ph;
  if(hum.length && Math.random()<.16) return hum[(Math.random()*hum.length)|0];
  return fel[0]||(MP.ok? mpnNewCar(0) : null);      // online: časť áut môže jazdiť pri iných hráčoch
}
// --- poistka proti prekrývaniu NPC vozidiel (autá, autobusy, kamióny) ---
// pravidlá „vozidlo v mojom pruhu pred sebou“ v každom module nevidia vozidlo, ktoré križuje cestu alebo sa
// do pruhu zatáča zadkom (dlhý autobus, náves) – vozidlá sa potom prekryli. Tu sa krátka sonda pred predkom
// (otočený obdĺžnik, dĺžka podľa rýchlosti) testuje proti skutočným obrysom všetkých vozidiel.
const NPC_BOX={ t:-1, list:[] };
function npcBoxes(){
  const now=performance.now(); if(now-NPC_BOX.t<30) return NPC_BOX.list;   // raz za snímku
  NPC_BOX.t=now; const L=NPC_BOX.list; L.length=0;
  const add=(x,z,h,hl,hw,o,k,v)=>L.push({ x, z, h, hl, hw, o, k, v });
  if(TRAFFIC.ok) TRAFFIC.cars.forEach((C,i)=>{ C.npcK=C.npcK||'car'+i; if(C.active && !(C.pkd && !C.mv)) add(C.x,C.z,C.h,C.hl,C.hw||TRAFFIC_HW,C,C.npcK,C.v); });   // Hummer a Phantom nemajú id
  for(const B of BUSES) if(B.active && B.cx!==undefined) add(B.cx,B.cz,B.h,BUS_L/2,BUS_W/2,B,'bus'+B.id,B.v);
  if(typeof truckBodies==='function') for(const b of truckBodies()) add(b.x,b.z,b.h,b.hl,b.hw,b.V,'trk'+TRUCKS.list.indexOf(b.V),b.V.v);
  if(typeof farmBodies==='function') for(const b of farmBodies()) add(b.x,b.z,b.h,b.hl,b.hw,b.V,'farm',0);
  if(POLICE.on) for(const U of POLICE.units.concat(POLICE.left)) add(U.x,U.z,U.h,TRAFFIC_HL,TRAFFIC_HW,U,'pol',1);
  if(!(typeof JET!=='undefined' && JET.on)) add(car.x,car.z,car.h,CAR_HL,CAR_HW,car,'player',1);
  for(const B of mpBodies()) add(B.x,B.z,B.h,B.hl,B.hw,B.P,'player',1);   // ostatní hráči online (mp-npc.js)
  for(const B of rescueBoxes()) add(B.x,B.z,B.h,B.hl,B.hw,B,B.kind? 'aa'+B.kind : 'wreck',B.v||0);   // záchranári a vraky (rescue.js)
  if(typeof FOOT!=='undefined'){ for(const B of [FOOT.on? FOOT.park : null, FOOT.left]) if(B) add(B.x,B.z,B.h,B.hl,B.hw,B,'parked',0); }   // zaparkované / opustené auto hráča (onfoot.js)
  return L;
}
// prienik dvoch otočných obdĺžnikov (SAT, 4 osi)
function npcObbHit(a,b){
  const ax=Math.cos(a.h), az=Math.sin(a.h), bx=Math.cos(b.h), bz=Math.sin(b.h), dx=b.x-a.x, dz=b.z-a.z;
  for(const [ux,uz] of [[ax,az],[-az,ax],[bx,bz],[-bz,bx]]){
    const ra=a.hl*Math.abs(ax*ux+az*uz)+a.hw*Math.abs(-az*ux+ax*uz), rb=b.hl*Math.abs(bx*ux+bz*uz)+b.hw*Math.abs(-bz*ux+bx*uz);
    if(Math.abs(dx*ux+dz*uz)>ra+rb) return false; }
  return true;
}
const _npcPr={ x:0, z:0, h:0, hl:0, hw:0 }, NPC_PROBE_STEPS=[1.2,2.5,4,6,9,13];
// voľná dráha (m) pred predkom vozidla so stredom x,z, smerom h a polrozmermi hl/hw; o = vlastník (vlastné diely sa preskočia),
// k = poradie pri vzájomnom blokovaní; vráti 1e9, ak je voľno do look
function npcProbe(o,k,x,z,h,hl,hw,look){
  const L=npcBoxes(), fx=Math.cos(h), fz=Math.sin(h), P=_npcPr; let prev=0;
  for(const s of NPC_PROBE_STEPS){ if(s>look+.01 && prev>0) break; const len=Math.min(s,look);
    P.h=h; P.hl=len/2; P.hw=hw+.15; P.x=x+fx*(hl+len/2); P.z=z+fz*(hl+len/2);
    for(const b of L){ if(b.o===o || Math.abs(b.x-P.x)>b.hl+P.hl+4 || Math.abs(b.z-P.z)>b.hl+P.hl+4 || !npcObbHit(P,b)) continue;
      // vzájomné blokovanie (obaja majú toho druhého pred predkom, napr. protiidúce v oblúku): ide to s menším k, druhé čaká –
      // inak by obaja stáli navždy; tesne pred druhým (prvý krok sondy) zastaví aj to s prednosťou
      if(prev>0 && b.k!=='player' && b.k!=='farm' && b.k!=='pol' && k<b.k){ const bf=Math.cos(b.h), bs=Math.sin(b.h);
        const Q={ h:b.h, hl:2, hw:b.hw+.15, x:b.x+bf*(b.hl+2), z:b.z+bs*(b.hl+2) };
        if(npcObbHit(Q,{ x, z, h, hl, hw })) continue; }
      return prev; }
    prev=len; if(len>=look) break; }
  return 1e9;
}
