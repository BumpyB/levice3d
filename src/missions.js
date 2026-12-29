'use strict';
// Levice 3D – misie s lietadlami (J v lietadle = zoznam, z menu miesto „MISIE“):
//   qra    Ostrý štart (MiG-29)      – vzlet proti neznámemu lietadlu, identifikácia, odprevadenie alebo zostrel, návrat
//   slalom Slalom nad Hronom (L-39)  – prstence nad riekou od Tlmáč po Kalnú na čas, vynechaný +5 s
//   sead   Umlčanie PVO (MiG-29)     – zničiť batérie okolo Mochoviec (sam.js) a pristáť
//   weasel Wild Weasel (MiG-29)      – vyprovokovať skryté radary, umlčať ich protiradarovými raketami a kryť prieskumnú dvojicu
//   shahed Obrana Levíc (obe) – v noci zostreliť Shahedy a Kalibry, vlastné ZU-23-2 na panelákoch strieľajú tiež (shahed.js)
//   range  Strelnica (L-39)          – šesť terčov, 150 nábojov, bez dobíjania
//   show   Letecký deň (obe lietadlá) – päť figúr nad letiskom, hodnotí sa presnosť
// Všetko okrem letiska, rieky a obrany v sam.js je herný výmysel (lietadlo, strelnica, hranice medailí).
// Stav je v MIS; misUpdate volá loop() každú snímku po fyzike lietadla. Rekordy: localStorage 'levice-missions'.
// Napojenia: jet.js (raketa, HUD), jet-lock.js (zámok, zásah), l39.js (kanón, HUD), sam.js (misCleared), hud.js (mapy), main.js.
const MIS={ M:null, phase:'off', t:0, open:false, T:null, gates:[], gateGrp:null, targets:[], rangeGrp:null, rec:null, el:null, panel:null,
  prev:new THREE.Vector3(), prevOk:false, vy:0, sink:0, wasGround:true, res:null, blast:null, flares:[] };
const MIS_LIST=[
  { key:'qra', plane:'mig', name:'Ostrý štart', info:'neznáme lietadlo letí na Mochovce', unit:'b', best:'max' },
  { key:'sead', plane:'mig', name:'Umlčanie PVO', info:'znič batérie pri Mochovciach a vráť sa', unit:'s', best:'min' },
  { key:'weasel', plane:'mig', name:'Wild Weasel', info:'vyprovokuj radary a kry prieskumnú dvojicu', unit:'b', best:'max' },
  { key:'shahed', plane:null, name:'Obrana Levíc', info:'nočný nálet: Shahedy a Kalibry, pozor na vlastnú PVO', unit:'b', best:'max' },
  { key:'slalom', plane:'l39', name:'Slalom nad Hronom', info:'prstence nad riekou z Tlmáč do Kalnej', unit:'s', best:'min' },
  { key:'range', plane:'l39', name:'Strelnica', info:'šesť terčov, 150 nábojov', unit:'b', best:'max' },
  { key:'show', plane:null, name:'Letecký deň', info:'päť figúr nad letiskom', unit:'b', best:'max' } ];
const MIS_QRA={ dist:24000, V:110, amsl:900, idD:200, idT:5 };   // m od stredu LZP1, m/s, m n. m., vzdialenosť a čas identifikácie
const MIS_RING=34, MIS_PEN=5;                                    // polomer prstenca (m), trest za vynechaný (s)
const MIS_RANGE_AT={ x:-866, z:4160 };                           // pole východne od letiska: do 800 m žiadna budova ani cesta
const MIS_SHOW=[ ['low','Nízky prelet nad dráhou','pod 80 m, nad 350 km/h, čím nižšie, tým lepšie'],
  ['roll','Výkrut','celá otáčka okolo pozdĺžnej osi'], ['inv','Let na chrbte','4 sekundy, drž výšku'],
  ['loop','Looping','celý premet cez chrbát'], ['land','Pristátie','mäkko na letisko a zastav'] ];
const _mA=new THREE.Vector3(), _mB=new THREE.Vector3(), _mC=new THREE.Vector3(), _mQ=new THREE.Quaternion(), _mE=new THREE.Euler();

/* ---------- spoločné pomôcky ---------- */
function misOn(){ return MIS.phase==='run'; }
function misIs(k){ return MIS.M!==null && MIS.M.key===k && MIS.phase==='run'; }
function misCleared(){ return misIs('qra') || (MIS.phase==='fail' && MIS.M.key==='qra'); }                    // ostrý štart: PVO vie o stíhačke, v LZP1 na ňu nestrieľa (sam.js)
function misSay(t,ms){ showMsg(t,ms||3200); jetSay(t.replace(/[^\p{L}\p{N}\s.,:!?–-]/gu,''),true); }
function misAmslY(y){ return y-(typeof DEM!=='undefined' && DEM.ok? DEM.base-GEOID_N : 0); }   // m n. m. → výška v hre
function misRunway(){   // A = SZ koniec, E = JV koniec, u = smer A → E
  if(MIS.rwy) return MIS.rwy;
  const R=lztLL(LZT_RWY), A=R[0], E=R[1], L=Math.hypot(E.x-A.x,E.z-A.z);
  return MIS.rwy={ A, E, L, ux:(E.x-A.x)/L, uz:(E.z-A.z)/L, cx:(A.x+E.x)/2, cz:(A.z+E.z)/2 };
}
function misRwyPos(x,z){ const R=misRunway(), dx=x-R.A.x, dz=z-R.A.z; return { s:dx*R.ux+dz*R.uz, t:-dx*R.uz+dz*R.ux }; }
function misFmt(M,v){ return M.unit==='s'? raceFmt(v) : Math.round(v)+' b'; }
function misLoadRec(){ if(MIS.rec) return MIS.rec; MIS.rec={};
  try{ const r=JSON.parse(localStorage.getItem('levice-missions')||'{}'); if(r && typeof r==='object') MIS.rec=r; }catch(e){}
  return MIS.rec; }
function misRecOf(M){ const r=misLoadRec()[M.key]; return r && isFinite(r.v)? r : null; }
function misSiren(){   // poplach: tri kolísavé tóny
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, t=c.currentTime, o=c.createOscillator(), g=c.createGain();
  o.type='sawtooth'; o.frequency.setValueAtTime(420,t);
  for(let i=0;i<3;i++){ o.frequency.linearRampToValueAtTime(820,t+i*1.4+.7); o.frequency.linearRampToValueAtTime(420,t+i*1.4+1.4); }
  g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(.09,t+.2); g.gain.setValueAtTime(.09,t+3.9); g.gain.linearRampToValueAtTime(.0001,t+4.2);
  o.connect(g); g.connect(audio.master); o.start(t); o.stop(t+4.3);
}

/* ---------- lietadlo hráča ---------- */
// posadí hráča do daného stroja na prah dráhy (aj keď práve letí v druhom)
function misPlane(type){
  l39TutEnd(); l39GunClear();
  if(type==='l39') return l39Start();
  if(!JET.built) return false;
  JET.type='mig'; JET.lim=null; JET.gearH=JET_GEARH_MIG; JET.crashT=0; jetEnable(true);
  return true;
}
// L-39 rovno vo vzduchu: ustálený vodorovný let (uhol nábehu a vyváženie z letového modelu), podvozok hore
function misAirStart(x,z,y,h,V){
  const S=L39.st;
  L39.pos.set(x,y,z); JET.gear=false; JET.gearAnim=false; L39.gear=false; L39.gearT=0; JET.ground=false; L39.wheels=0; L39.hold=0; L39.brake=0;
  L39.flap=L39.flapT=0;
  const rho=l39Atm(l39AltM()), F=l39Coeffs(V/L39.aS), cy=L39M.m*L39M.g/(.5*rho*V*V*L39M.S), a=.012217+(cy+.007)/F.cy1;
  const de=(F.mz1+cy*(.048-F.mz5))/.0154*L39_D2R;               // výchylka, pri ktorej je klopivý moment nulový (l39Aero)
  JET.q.setFromEuler(_mE.set(-a,Math.PI/2-h,0,'YXZ'));
  S.u=V*Math.cos(a); S.w=V*Math.sin(a); S.v=S.p=S.q=S.r=S.aDot=S.da=S.dr=0; S.de=de; JET.trim=-de; L39.rLp=0;
  L39.vel.set(Math.cos(h)*V,0,Math.sin(h)*V); JET.V=L39.V=V;
  JET.thr=.8; S.engOn=true; S.n1=l39N1Eq(V,Math.max(0,l39AltM()),.55+.45*JET.thr); L39.spool=S.n1/17600; JET.spool=L39.spool;
  car.x=x; car.z=z; car.y=y; car.h=h; JET.camOff=null; JET.cam.set(x-Math.cos(h)*26,y+7,z-Math.sin(h)*26); SAM.jOk=false;
  if(TILES.list.length) tilesEnsure(x,z,450);
  l39GearVisual(); l39Mesh(0); jetThrottleHud(); jetGearHud();
}

/* ---------- priebeh ---------- */
function misStart(key){
  const M=MIS_LIST.find(m=>m.key===key); if(!M || typeof BOOM!=='undefined' && BOOM.on) return false;
  misPanel(false); misClean();
  if(!misPlane(M.plane||(JET.type==='l39'? 'l39' : 'mig'))){ showMsg('Misia sa nedá pripraviť',2000); return false; }
  look.yaw=look.pitch=0; for(const k in keys) keys[k]=false;
  Object.assign(MIS,{ M, phase:'run', t:0, step:'', res:null, prevOk:false, vy:0, sink:0, wasGround:JET.ground, clock:0 });
  MIS_RUN[key].start();
  return true;
}
function misClean(){   // scéna bez zvyškov predošlej misie
  if(MIS.T){ MIS.T.on=false; MIS.T.g.visible=false; MIS.T=null; }
  if(MIS.gateGrp) MIS.gateGrp.visible=false;
  if(MIS.rangeGrp) MIS.rangeGrp.visible=false;
  for(const F of MIS.flares){ F.on=false; F.g.visible=false; }
  if(MIS.sk) for(const T of MIS.sk){ T.on=false; T.g.visible=false; }
  for(const S of SAM.sites) S.quiet=S.strT=0;
  shdClear();
  MIS.targets=[]; MIS.samT=0;
}
function misStop(msg){
  if(MIS.phase==='off') return;
  MIS.phase='off'; MIS.M=null; misClean(); misHud();
  if(msg) showMsg(msg,2200);
}
function misFail(why){
  if(MIS.phase!=='run') return;
  MIS.phase='fail'; MIS.res={ why }; raceBeep(220,.5); showMsg(''+why,3200);
}
function misWin(v,medal,rows){
  if(MIS.phase!=='run') return;
  const M=MIS.M, R=misLoadRec(), old=misRecOf(M), better=!old || (M.best==='min'? v<old.v : v>old.v);
  if(better || (old && medal>(old.m||0))){ R[M.key]={ v:better? +v.toFixed(2) : old.v, m:Math.max(medal,old? old.m||0 : 0) };
    try{ localStorage.setItem('levice-missions',JSON.stringify(R)); }catch(e){} }
  MIS.phase='done'; MIS.res={ v, medal, rows:rows||[], rec:better, old:old? old.v : null };
  misSay('Misia splnená: '+M.name,3600);
  raceBeep(660,.12); setTimeout(()=>raceBeep(880,.12),130); setTimeout(()=>raceBeep(1175,.4),260);
}
function updateMissions(dt){   // každú snímku z loop()
  misBlastStep(dt);
  if(MIS.phase==='off') return;
  if(!JET.on || state==='menu'){ misStop(JET.on? '' : 'Misia ukončená'); return; }
  if(state!=='drive'){ return; }
  const boom=typeof BOOM!=='undefined' && BOOM.on;
  if(MIS.phase==='run' && (boom || JET.reactorHitT>0)) misFail('Zasiahnutá elektráreň Mochovce');
  if(MIS.phase==='run' && (JET.crashT>0 || JET.collapseT>0)) misFail('Prišiel si o lietadlo');
  if(MIS.T) misTargetStep(MIS.T,dt);
  if(MIS.sk) for(const T of MIS.sk) misStrikerStep(T,dt);
  shdStep(dt);
  for(const F of MIS.flares) if(F.on) samFlareStep(F,dt);
  if(MIS.phase==='run'){
    MIS.t+=dt;
    // zvislá rýchlosť z polohy: pri dosadnutí platí posledná hodnota vo vzduchu (arkáda aj simulácia, obe lietadlá)
    if(JET.ground && !MIS.wasGround) MIS.sink=Math.max(0,-MIS.vy);
    if(MIS.prevOk && !JET.ground && dt>0) MIS.vy=(JET.pos.y-MIS.prev.y)/dt;
    MIS.wasGround=JET.ground;
    MIS_RUN[MIS.M.key].step(dt);
  }
  MIS.prev.copy(JET.pos); MIS.prevOk=true;
  misHud();
}
function misParked(){ return JET.ground && JET.V<3 && jetAtAirport(); }   // stojí na letisku
function misLandScore(max){ return Math.round(max*Math.max(.2,Math.min(1,1-(MIS.sink-1.5)/5))); }   // do 1,5 m/s plný počet, tvrdé menej

/* ---------- neznáme lietadlo: dvojmotorový prúdový stroj bez značiek (vymyslený tvar) ---------- */
function misBizjet(){
  const g=new THREE.Group(), white=new THREE.MeshLambertMaterial({ color:0xe9ebec }), dark=new THREE.MeshLambertMaterial({ color:0x20262c }),
    grey=new THREE.MeshLambertMaterial({ color:0x8b9299 }), red=new THREE.MeshLambertMaterial({ color:0x9c2f2a });
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x||0,y||0,z||0); o.rotation.set(rx||0,ry||0,rz||0); o.castShadow=true; g.add(o); return o; };
  const zc=(r1,r0,L)=>{ const c=new THREE.CylinderGeometry(r1,r0,L,14); c.rotateX(Math.PI/2); return c; };   // r1 = polomer vpredu
  add(zc(.95,.95,8),white,0,0,.5); add(zc(.28,.95,2.6),white,0,-.08,5.8); add(new THREE.SphereGeometry(.28,10,8),white,0,-.08,7.1);
  add(zc(.95,.3,4),white,0,.12,-5.5);
  add(new THREE.BoxGeometry(1.35,.42,.9),dark,0,.55,4.9,.32);                       // čelné sklo
  for(const s of [-1,1]) for(let i=0;i<5;i++) add(new THREE.BoxGeometry(.04,.34,.42),dark,s*.93,.28,2.9-i*1.05);
  for(const s of [-1,1]) add(new THREE.BoxGeometry(.05,.14,9.5),red,s*.94,-.12,.2);
  const wing=(root,tip,span,sweep,th)=>{ const sh=new THREE.Shape(); sh.moveTo(0,root/2); sh.lineTo(span,root/2-sweep); sh.lineTo(span,root/2-sweep-tip); sh.lineTo(0,-root/2); sh.closePath();
    const e=new THREE.ExtrudeGeometry(sh,{ depth:th, bevelEnabled:false }); e.rotateX(Math.PI/2); return e; };   // tvar v rovine x–z, hrúbka nadol
  for(const s of [-1,1]){
    const w=add(wing(2.9,1,6.6,2.4,.16),white,s*.6,-.6,-.2,0,0,s*.06); w.scale.x=s; w.material=white.clone(); w.material.side=THREE.DoubleSide;
    const t=add(wing(1.4,.7,2.4,.8,.1),w.material,0,2.75,-7); t.scale.x=s;            // vodorovná plocha hore na kýle
    add(zc(.46,.38,2.5),grey,s*1.5,.55,-3.6); add(new THREE.CircleGeometry(.4,14),dark,s*1.5,.55,-2.34);
    add(new THREE.BoxGeometry(.7,.12,1),white,s*1.05,.45,-3.7); }
  const fin=new THREE.Shape(); fin.moveTo(0,0); fin.lineTo(-2.6,0); fin.lineTo(-3.3,2.5); fin.lineTo(-1.9,2.5); fin.closePath();
  const fg=new THREE.ExtrudeGeometry(fin,{ depth:.14, bevelEnabled:false }); fg.rotateY(-Math.PI/2); add(fg,white,.07,.3,-4.3);
  const gear=new THREE.Group(); g.add(gear);
  for(const [x,z] of [[-1.3,-.9],[1.3,-.9],[0,4.6]]){ const w=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.22,12).rotateZ(Math.PI/2),dark); w.position.set(x,-1.55,z); gear.add(w);
    const l=new THREE.Mesh(new THREE.BoxGeometry(.1,1.1,.1),grey); l.position.set(x,-1.05,z); gear.add(l); }
  const lamp=(c,x,y,z,sz)=>{ const m=new THREE.SpriteMaterial({ map:jetPuffTex(), color:c, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, sizeAttenuation:false }); m.userData.glow=true;
    const s=new THREE.Sprite(m); s.position.set(x,y,z); s.scale.set(sz,sz,1); g.add(s); return s; };
  lamp(0xff3030,7.1,-.2,-2.2,.008); lamp(0x30ff50,-7.1,-.2,-2.2,.008);
  g.userData.strobe=lamp(0xffffff,0,3,-7,.03); g.userData.gear=gear; g.userData.sat=true;
  scene.add(g); return g;
}
const MIS_GEARH=1.87;   // výška osi nad zemou na kolesách
function misTargetNew(x,z,y,h,V){
  if(!MIS.jetG) MIS.jetG=misBizjet();
  const T={ g:MIS.jetG, pos:new THREE.Vector3(x,y,z), vel:new THREE.Vector3(Math.cos(h)*V,0,Math.sin(h)*V), q:new THREE.Quaternion(), h, V, vy:0, bank:0,
    on:true, alive:true, mode:'cruise', hp:6, flares:3, fcd:0, t:0, hidden:false };
  T.g.visible=true; T.g.userData.gear.visible=false; MIS.T=T; misTargetPose(T); return T;
}
function misTargetPose(T){
  T.q.setFromEuler(_mE.set(-Math.atan2(T.vy,Math.max(20,T.V))-(T.mode==='wreck'? .5 : 0),Math.PI/2-T.h,T.bank,'YXZ'));
  T.g.position.copy(T.pos); T.g.quaternion.copy(T.q); T.g.userData.strobe.visible=(performance.now()%1300)<70;
}
// let: kurz hw, výška yw, rýchlosť Vw; náklon najviac bk, zákruta podľa náklonu, nikdy nie nižšie ako floor nad terénom pred sebou
function misFly(T,dt,hw,yw,Vw,bk,floor){
  const b=Math.max(-bk,Math.min(bk,angWrap(hw-T.h)*1.8)); T.bank+=(b-T.bank)*Math.min(1,dt*1.8);
  T.h=angWrap(T.h+9.81*Math.tan(T.bank)/Math.max(40,T.V)*dt); T.V+=Math.max(-7*dt,Math.min(7*dt,Vw-T.V));
  if(floor){ const c=Math.cos(T.h), s=Math.sin(T.h); for(const d of [0,600,1400]) yw=Math.max(yw,groundH(T.pos.x+c*d,T.pos.z+s*d)+floor); }
  T.vy+=(Math.max(-22,Math.min(24,(yw-T.pos.y)*.18))-T.vy)*Math.min(1,dt);
  T.vel.set(Math.cos(T.h)*T.V,T.vy,Math.sin(T.h)*T.V); T.pos.addScaledVector(T.vel,dt);
}
function misTargetStep(T,dt){
  if(T.hidden) return; T.t+=dt; T.fcd-=dt;
  if(T.alive && MIS.samT>0){ MIS.samT-=dt;   // raketa PVO vybuchla pri lietadle, alebo vypršal čas
    if(MIS.samT<=0 || SAM.mis.some(m=>!m.on && m.tgt===T && m.pos.distanceTo(T.pos)<45)){ MIS.samT=0; misTargetKill(T); } }
  const lh=Math.atan2(LZP1.z-T.pos.z,LZP1.x-T.pos.x), cru=misAmslY(MIS_QRA.amsl);
  if(T.mode==='cruise') misFly(T,dt,lh,cru,MIS_QRA.V,.5,250);
  else if(T.mode==='evade'){   // kľučkuje, ale stále sa blíži k elektrárni
    misFly(T,dt,lh+Math.sin(T.t*.55)*.85,cru-200+Math.sin(T.t*.37)*260,145,1.05,220); misTargetFlares(T); }
  else if(T.mode==='follow'){   // drží sa 180 m za stíhačkou
    _mA.set(0,0,1).applyQuaternion(JET.q); const px=JET.pos.x-_mA.x*180, pz=JET.pos.z-_mA.z*180, d=Math.hypot(px-T.pos.x,pz-T.pos.z), ahead=(px-T.pos.x)*Math.cos(T.h)+(pz-T.pos.z)*Math.sin(T.h);
    misFly(T,dt,d>60? Math.atan2(pz-T.pos.z,px-T.pos.x) : Math.atan2(_mA.z,_mA.x),JET.pos.y,Math.max(80,Math.min(170,JET.V+Math.max(-30,Math.min(40,ahead*.12)))),.8,180); }
  else if(T.mode==='land') misTargetLand(T,dt);
  else if(T.mode==='wreck'){   // horí a padá
    T.vy=Math.max(-90,T.vy-14*dt); T.bank+=dt*2.2; T.V*=1-.05*dt; T.vel.set(Math.cos(T.h)*T.V,T.vy,Math.sin(T.h)*T.V); T.pos.addScaledVector(T.vel,dt);
    if((T.emit=(T.emit||0)-dt)<=0){ T.emit=.03; jetMisPuff(T.pos); }
    if(T.pos.y<groundH(T.pos.x,T.pos.z)+1){ T.pos.y=groundH(T.pos.x,T.pos.z)+1; misBlast(T.pos,1.6); T.hidden=true; T.g.visible=false; T.on=false; } }
  misTargetPose(T);
  // zrážka so stíhačkou vo vzduchu
  if(T.alive && T.mode!=='land' && JET.crashT<=0 && !JET.ground && T.pos.distanceTo(JET.pos)<8){ misTargetKill(T); jetCrash('Zrážka vo vzduchu'); }
}
// samostatné pristátie po odovzdaní letisku: os dráhy zo SZ, zostup 4°, dojazd a rolovanie na plochu pri vjazde
function misTargetLand(T,dt){
  const R=misRunway(), P=misRwyPos(T.pos.x,T.pos.z), rh=Math.atan2(R.uz,R.ux), gA=groundH(R.A.x,R.A.z);
  if(!T.leg) T.leg='fix';
  if(T.leg==='fix'){ const fx=R.A.x-R.ux*4600, fz=R.A.z-R.uz*4600; misFly(T,dt,Math.atan2(fz-T.pos.z,fx-T.pos.x),gA+330,95,.7,150);
    if(Math.hypot(fx-T.pos.x,fz-T.pos.z)<600) T.leg='app'; }
  else if(T.leg==='app'){
    misFly(T,dt,rh-Math.max(-.7,Math.min(.7,P.t*.004)),T.pos.y,Math.max(60,Math.min(95,60-P.s*.012)),.6,0); T.g.userData.gear.visible=true;
    const y=groundH(T.pos.x,T.pos.z)+MIS_GEARH, k=Math.max(0,25-P.s); T.pos.y+=Math.max(-14*dt,Math.min(9*dt,Math.max(y,gA+MIS_GEARH+k*.07)-T.pos.y));
    if(P.s>-900){ const c=Math.min(1,dt*.8); T.pos.x+=R.uz*P.t*c; T.pos.z-=R.ux*P.t*c; T.h+=angWrap(rh-T.h)*c; }   // posledný kilometer presne na os
    if(P.s>25 && T.pos.y<=y+.3){ T.leg='roll'; T.bank=0; T.vy=0; } }
  else {
    let tx=R.E.x, tz=R.E.z;
    if(T.leg==='taxi'){ const Q=T.path[0]; if(!Q){ T.V=0; T.vel.set(0,0,0); return; } tx=Q.x; tz=Q.z; if(Math.hypot(tx-T.pos.x,tz-T.pos.z)<4) T.path.shift(); T.V=9; }
    else { T.V=Math.max(9,T.V-4.9*dt); if(R.L-P.s<8){ T.leg='taxi'; T.path=lztLL(LZT_TWY[1]).reverse().slice(1); } }
    const a=angWrap(Math.atan2(tz-T.pos.z,tx-T.pos.x)-T.h); T.h+=Math.max(-1.2*dt,Math.min(1.2*dt,a)); T.bank=0; T.vy=0;
    T.vel.set(Math.cos(T.h)*T.V,0,Math.sin(T.h)*T.V); T.pos.addScaledVector(T.vel,dt); T.pos.y=groundH(T.pos.x,T.pos.z)+MIS_GEARH; }
}
// narušiteľ vypustí svetlice, keď sa blíži navádzaná raketa; každá dávka ju odláka so 45 % šancou
function misTargetFlares(T){
  if(T.fcd>0 || T.flares<=0) return;
  const M=JET_MIS.list.find(m=>m.on && m.tgt && m.tgt.kind==='air' && m.pos.distanceTo(T.pos)<1100); if(!M) return;
  T.fcd=1.6; T.flares--; let F0=null;
  for(const s of [-1,1]){ let F=MIS.flares.find(f=>!f.on); if(!F){ F=samFlareObj(); MIS.flares.push(F); }
    F.on=true; F.t=0; F.emit=0; F.g.visible=true; F.pos.copy(T.pos); F.vel.copy(T.vel); F.vel.y-=8; F.vel.x-=Math.sin(T.h)*s*14; F.vel.z+=Math.cos(T.h)*s*14; F0=F0||F; }
  if(Math.random()<.45){ M.tgt={ kind:'flare', o:F0 }; showMsg('Raketa išla po svetlici',1400); }
}
function misTargetKill(T){
  if(!T.alive) return; T.alive=false; T.on=false; T.mode='wreck'; misBlast(T.pos,1.3);
  if(misIs('qra')) misQraKilled();
}
function misBlast(p,k){ if(!MIS.blast) MIS.blast=[jetMakeBoom(),jetMakeBoom()]; const B=MIS.blast.find(b=>!b.g.visible)||MIS.blast[0];
  jetBoomStart(B,p,k); jetSfx('boom',Math.max(.25,1-p.distanceTo(JET.pos)/4000)); }
function misBlastStep(dt){ if(MIS.blast && state!=='paused') for(const B of MIS.blast) jetBoomStep(B,dt); }

/* ---------- napojenie zbraní (jet.js, jet-lock.js, l39.js) ---------- */
function misLockTargets(L){ alnLockTargets(L); if(misIs('weasel')) for(const S of SAM.sites) if(misEmit(S)) L.push({ kind:'sam', o:S, arm:true });
  for(const S of SHD.list) if(S.alive) L.push({ kind:'air', o:S });
  if(MIS.T && MIS.T.alive && MIS.T.mode!=='land') L.push({ kind:'air', o:MIS.T }); }
function misAirNear(p,r){ const T=MIS.T; return !!alnAt(p,2) || !!pmgNear(p,r) || (!!T && T.alive && p.distanceTo(T.pos)<r) || SHD.list.some(S=>S.alive && p.distanceTo(S.pos)<r); }
function misWreckNear(x,y,z){ _mC.set(x,y,z); let w=false; for(const S of SHD.list) if(S.alive && _mC.distanceTo(S.pos)<16){ shdKill(S,'me'); w='drone'; }
  if(MIS.T && MIS.T.alive && _mC.distanceTo(MIS.T.pos)<16){ misTargetKill(MIS.T); w='air'; }
  if(alnWreckNear(_mC)) w='air'; return w; }   // dopravné lietadlá (airliners.js)
function misShotFired(){ if(misOn()) MIS.shots=(MIS.shots||0)+1; }
// kvádre pre strely kanóna: neznáme lietadlo a terče
function misGunBoxes(){
  const L=[], T=MIS.T;
  if(T && T.alive) L.push({ x:T.pos.x, z:T.pos.z, y:T.pos.y-1.6, h:T.h, hl:7.4, hw:4.5, ht:4.2, T });
  for(const S of SHD.list) if(S.alive) L.push({ x:S.pos.x, z:S.pos.z, y:S.pos.y-1.6, h:S.h, hl:3, hw:2.6, ht:3.2, S });   // väčší než dron, aby sa dal trafiť
  for(const G of MIS.targets) if(G.hp>0) L.push({ x:G.x, z:G.z, y:G.y, h:0, hl:.6, hw:4.8, ht:6.6, G });
  mpdGunBoxes(L);   // ostatní hráči online (mp-damage.js)
  alnGunBoxes(L);   // dopravné lietadlá (airliners.js)
  return L;
}
function misGunHit(b){
  if(b.mp) b.mp.hit(15/l39GunSpec().veh);
  else if(b.S){ if(--b.S.hp<=0){ shdKill(b.S,'me'); showMsg(b.S.kal? 'Kalibr zostrelený' : JET_WRECK_MSG.drone,1200); } }
  else if(b.T){ if(--b.T.hp<=0) misTargetKill(b.T); }
  else if(b.F) alnGunHit(b.F);
  else misTargetHit(b.G,2);
}
function misGunGround(p){ for(const G of MIS.targets) if(G.hp>0 && Math.hypot(p.x-G.x,p.z-G.z)<6) misTargetHit(G,1); }   // dopad tesne pri terči

/* ---------- misie ---------- */
const MIS_RUN={};

// Ostrý štart
MIS_RUN.qra={
  start(){
    samInit(); const a=-.2+Math.random()*.8, D=MIS_QRA.dist;                       // od východu až juhovýchodu
    misTargetNew(LZP1.x+Math.cos(a)*D,LZP1.z+Math.sin(a)*D,misAmslY(MIS_QRA.amsl),a+Math.PI,MIS_QRA.V);
    Object.assign(MIS,{ step:'find', idT:0, tId:0, shots:0, lost:MIS.forceLost??(Math.random()<.5), rock:[], act:0 });
    misSiren(); misSay('Ostrý štart! Neznáme lietadlo letí na Mochovce',4500);
  },
  step(dt){
    const T=MIS.T, d=T.pos.distanceTo(JET.pos);
    if(MIS.step!=='home' && T.alive && samInLzp(T.pos.x,T.pos.y,T.pos.z)){ misQraSam(); return misFail('Lietadlo vletelo do priestoru LZP1 a zostrelila ho PVO'); }
    if(MIS.step==='find'){
      MIS.idT=Math.max(0,Math.min(MIS_QRA.idT,MIS.idT+(d<MIS_QRA.idD? dt : -dt*.4)));
      if(MIS.idT>=MIS_QRA.idT){ MIS.tId=MIS.t; raceBeep(880,.2);
        if(MIS.lost){ MIS.step='signal'; misSay('Pilot zablúdil a nemá rádio. Zakývaj krídlami!',4500); }
        else { MIS.step='engage'; T.mode='evade'; T.t=0; misSay('Narušiteľ! Povolená paľba',4500); } } }
    else if(MIS.step==='signal'){   // striedavý náklon aspoň 20° na obe strany, trikrát do 7 s
      _mA.set(-1,0,0).applyQuaternion(JET.q); const b=-Math.asin(Math.max(-1,Math.min(1,_mA.y))), sd=b>.35? 1 : b<-.35? -1 : 0, R=MIS.rock;
      if(sd && d<700 && (!R.length || R[R.length-1].sd!==sd)) R.push({ sd, t:MIS.t });
      while(R.length && MIS.t-R[0].t>7) R.shift();
      if(R.length>=3){ MIS.step='escort'; T.mode='follow'; misSay('Pilot rozumie a letí za tebou. Veď ho na letisko',4500); } }
    else if(MIS.step==='escort'){
      const W=misRunway(); if(Math.hypot(T.pos.x-W.cx,T.pos.z-W.cz)<3500){ MIS.step='home'; T.mode='land'; MIS.act=30; misSay('Letisko ho preberá. Pristaň aj ty',4000); } }
    else if(MIS.step==='home' && misParked()){
      const sId=Math.round(40*Math.max(0,Math.min(1,1-(MIS.tId-95)/110))), sL=misLandScore(30), v=sId+MIS.act+sL;
      misWin(v,v>=75? 3 : v>=50? 2 : 1,['identifikácia '+sId+' / 40','zákrok '+MIS.act+' / 30','pristátie '+sL+' / 30']); }
  },
  hud(){
    const T=MIS.T, km=misKm(T.pos.distanceTo(JET.pos)), left=Math.max(0,(Math.hypot(T.pos.x-LZP1.x,T.pos.z-LZP1.z)-LZP1.r)/T.V);
    if(MIS.step==='find') return ['Priblíž sa k lietadlu na '+MIS_QRA.idD+' m', km+(MIS.idT>0? ' · identifikácia '+Math.round(MIS.idT/MIS_QRA.idT*100)+' %' : ''),'do LZP1 '+raceFmt(left)];
    if(MIS.step==='signal') return ['Zakývaj krídlami: náklon vľavo, vpravo, vľavo', km+(MIS.rock.length? ' · '+Math.min(3,MIS.rock.length)+' / 3' : ''),'do LZP1 '+raceFmt(left)];
    if(MIS.step==='engage') return ['Zostreľ narušiteľa', km+' · zameraj a odpáľ, zblízka kanón','do LZP1 '+raceFmt(left)];
    if(MIS.step==='escort') return ['Veď ho k letisku', km+' za tebou','k letisku '+misKm(misHomeD())];
    return ['Pristaň na letisku a zastav','k letisku '+misKm(misHomeD())];
  },
  marks(){ const T=MIS.T; return MIS.step==='home'? [misHomeMark()] : MIS.step==='escort'? [misHomeMark(),{ p:T.pos, t:'ZABLÚDENÝ', c:'#7fd4ff' }]
      : [{ p:T.pos, t:MIS.step==='find'? 'NEZNÁMY' : MIS.step==='signal'? 'ZABLÚDENÝ' : 'NARUŠITEĽ', c:MIS.step==='engage'? '#ff4a3a' : '#ffd23f' }]; }
};
function misQraKilled(){
  if(MIS.step==='find') misFail('Strieľal si bez identifikácie');
  else if(MIS.lost) misFail('Zostrelil si zablúdeného pilota');
  else if(MIS.step==='engage'){ MIS.step='home'; MIS.act=Math.max(10,30-6*Math.max(0,MIS.shots-1)); misSay('Narušiteľ zostrelený. Vráť sa na letisko',4000); }
}
function misQraSam(){   // PVO odpáli na lietadlo dve rakety (samTgt berie každý cieľ s on, pos a vel); po 7 s spadne určite
  const T=MIS.T; let n=0;
  for(const S of SAM.sites){ if(n>=2 || !S.alive || S.ammo<=0) continue; samLaunch(S);
    const M=SAM.mis.find(m=>m.on && m.site===S && m.t===0); if(M){ M.tgt=T; M.other=true; n++; } }
  T.mode='cruise'; MIS.samT=7;
}

// Umlčanie PVO
const MIS_SEAD_R=6500;   // m od stredu LZP1
MIS_RUN.sead={
  start(){ if(!SAM.built) samBuild(); samReset(); for(const S of SAM.sites) S.revealed=true;   // polohy z prieskumu sú na mape hneď
    MIS.step='attack'; MIS.warned=false; MIS.n0=SAM.sites.length; misSay('Znič batérie PVO pri Mochovciach a vráť sa',4500); },
  step(){
    const n=SAM.sites.filter(S=>S.alive).length;
    if(MIS.step==='attack'){
      // paľba až pri priblížení: letisko je 12 km od stredu LZP1, pri väčšom okruhu prišli rakety hneď po vzlete
      const dl=Math.hypot(JET.pos.x-LZP1.x,JET.pos.z-LZP1.z);
      if(dl<MIS_SEAD_R+1500 && !MIS.warned){ MIS.warned=true; misSay('Pozor, vlietaš do dosahu PVO',3000); }
      if(dl<MIS_SEAD_R){ SAM.hostile=true; SAM.hostT=SAM_HOSTILE; }
      if(!n){ MIS.step='home'; misSay('Obrana umlčaná. Vráť sa na letisko',4000); } }
    else if(misParked()) misWin(MIS.t,MIS.t<=300? 3 : MIS.t<=420? 2 : 1,['zlato do 5:00, striebro do 7:00']);
  },
  hud(){ const n=SAM.sites.filter(S=>S.alive).length;
    return MIS.step==='attack'? ['Znič batérie PVO', (MIS.n0-n)+' / '+MIS.n0+' · pri rakete vypusti klamné ciele', 'čas '+raceFmt(MIS.t)] : ['Pristaň na letisku a zastav','k letisku '+misKm(misHomeD()),'čas '+raceFmt(MIS.t)]; },
  marks(){ return MIS.step==='attack'? SAM.sites.filter(S=>S.alive).map(S=>({ p:_mB.set(S.x,S.y+4,S.z).clone(), t:S.kind==='rad'? 'RADAR' : 'TEPELNÁ', c:'#ff4a3a' })) : [misHomeMark()]; }
};

// Wild Weasel: hráč letí pred prieskumnou dvojicou a sám sa necháva zamerať. Radar je na mape až po zapnutí; po odpálení
// protiradarovej rakety ho obsluha po pár sekundách môže vypnúť – raketa potom letí na poslednú známu polohu s chybou podľa
// toho, ako ďaleko ešte bola (strela zblízka trafí aj tak). Vypnutý radar nestrieľa a jeho rakety stratia navádzanie.
const MIS_WW={ V:140, eta:200, amsl:3000, near:7500, edge:8000, range:7500 };   // m/s, s do dosahu PVO, m n. m.; okruhy v m
function misEmit(S){ return S.alive && S.kind==='rad' && !(S.quiet>0) && (S.track>0 || S.strT>0); }
function misStrikers(){
  if(!MIS.sk){ MIS.sk=[]; const src=[]; JET.group.traverse(o=>src.push(o)); const off=new Set([...JET.gearParts,...JET.flames,JET.vapor,...JET.wingVapor]);
    for(let i=0;i<2;i++){ const g=JET.group.clone(true), D=[]; g.traverse(o=>D.push(o)); src.forEach((o,k)=>{ if(off.has(o)) D[k].visible=false; });
      g.userData={ sat:true }; scene.add(g); MIS.sk.push({ g, pos:new THREE.Vector3(), vel:new THREE.Vector3(), q:new THREE.Quaternion() }); } }
  return MIS.sk;
}
function misStrikerStep(T,dt){
  if(!T.g.visible) return;
  if(T.alive) misFly(T,dt,T.h0,misAmslY(MIS_WW.amsl)+T.side*40,MIS_WW.V,.5,600);
  else { T.vy=Math.max(-90,T.vy-14*dt); T.bank+=dt*2.2; T.vel.set(Math.cos(T.h)*T.V,T.vy,Math.sin(T.h)*T.V); T.pos.addScaledVector(T.vel,dt);
    if((T.emit-=dt)<=0){ T.emit=.03; jetMisPuff(T.pos); }
    if(T.pos.y<groundH(T.pos.x,T.pos.z)+1){ T.pos.y=groundH(T.pos.x,T.pos.z)+1; misBlast(T.pos,1.6); T.g.visible=false; } }
  T.g.quaternion.copy(T.q.setFromEuler(_mE.set(-Math.atan2(T.vy,T.V),Math.PI/2-T.h,T.bank,'YXZ'))); T.g.position.copy(T.pos);
}
function misStrikerS(){ const T=MIS.sk.find(t=>t.alive)||MIS.sk[0]; return (T.pos.x-LZP1.x)*Math.cos(T.h0)+(T.pos.z-LZP1.z)*Math.sin(T.h0); }   // dráha voči stredu LZP1 (záporná = ešte priletí)
MIS_RUN.weasel={
  start(){
    if(!SAM.built) samBuild(); samReset();
    const a=-.2+Math.random()*.8, D=MIS_WW.edge+MIS_WW.V*MIS_WW.eta, c=Math.cos(a), s=Math.sin(a);
    misStrikers().forEach((T,i)=>{ T.side=i? 1 : -1; T.h=T.h0=angWrap(a+Math.PI); T.V=MIS_WW.V; T.vy=T.bank=T.emit=0; T.on=T.alive=true; T.g.visible=true;
      T.pos.set(LZP1.x+c*(D+i*70)-s*T.side*45,misAmslY(MIS_WW.amsl)+T.side*40,LZP1.z+s*(D+i*70)+c*T.side*45); });
    Object.assign(MIS,{ step:'hunt', warned:false, inZone:false, tip:0 });
    misSay('Wild Weasel! Nechaj sa zamerať a umlč radary skôr, než priletí dvojica',5000);
  },
  step(dt){
    const rad=SAM.sites.filter(S=>S.kind==='rad'), live=MIS.sk.filter(T=>T.alive);
    if(MIS.step==='hunt'){
      const dl=Math.hypot(JET.pos.x-LZP1.x,JET.pos.z-LZP1.z);
      if(dl<MIS_WW.near+1500 && !MIS.warned){ MIS.warned=true; misSay('Vlietaš do dosahu PVO. Vystúp vyššie, nech ťa radary vidia',4000); }
      if(dl<MIS_WW.near){ SAM.hostile=true; SAM.hostT=SAM_HOSTILE; }
      if(!MIS.tip && rad.some(misEmit)){ MIS.tip=1; misSay('Radar vysiela! '+(IS_TOUCH? 'Zameraj ho a odpáľ raketu' : 'Podrž medzerník, zamkni ho a odpáľ R'),4000); }
      // obsluha zbadá protiradarovú raketu po 2,5–5,5 s a v 70 % prípadov radar vypne
      for(const M of JET_MIS.list){ if(!M.on || !M.arm || !M.tgt || M.tgt.kind!=='sam') continue; const S=M.tgt.o;
        if(!M.rt) M.rt=2.5+Math.random()*3;
        if(S.alive && M.t>M.rt){ M.rt=1e9; if(!(S.quiet>0) && Math.random()<.7) misRadarOff(S); } }
      // paľba na dvojicu
      let air=0; for(const M of SAM.mis) if(M.on && M.other) air++;
      for(const S of rad){ S.wcd=(S.wcd||0)-dt;
        if(S.alive && S.ammo<=0 && (S.reT=(S.reT||0)+dt)>40){ S.reT=0; S.ammo=S.K.ammo; for(const r of S.rounds) r.mesh.visible=true; }   // batéria sa nabije – nestačí ju nechať vystrieľať
        const T=S.alive && !(S.quiet>0) && S.ammo>0? live.find(t=>Math.hypot(t.pos.x-S.x,t.pos.z-S.z)<MIS_WW.range) : null;
        if(!T){ S.strT=0; continue; }
        S.strT=(S.strT||0)+dt; S.revealed=true;
        if(S.strT>3 && S.wcd<=0 && air<2){ S.wcd=9; samLaunch(S); const M=SAM.mis.find(m=>m.on && m.site===S && m.t===0); if(M){ M.tgt=T; M.other=true; air++; showMsg('PVO strieľa na dvojicu. Umlč radar',2200); } } }
      for(const M of SAM.mis) if(!M.on && M.other && M.tgt && MIS.sk.includes(M.tgt)){ const T=M.tgt; M.tgt=null;
        if(T.alive && M.pos.distanceTo(T.pos)<45){ T.alive=T.on=false; misBlast(T.pos,1.3); showMsg('Prieskumné lietadlo zostrelené',2600); } }
      const s=misStrikerS();
      if(!MIS.sk.some(T=>T.alive)) return misFail('PVO zostrelila celú dvojicu');
      if(!MIS.inZone && s>-MIS_WW.edge){ MIS.inZone=true; misSay('Dvojica vlieta do dosahu PVO. Drž radary ticho',4000); }
      if(!rad.some(S=>S.alive)){ MIS.step='home'; misSay('Radary zničené, dvojica má voľnú cestu. Vráť sa na letisko',4500); }
      else if(s>MIS_WW.edge){ MIS.step='home'; for(const S of rad) S.strT=0; misSay('Dvojica je v bezpečí. Vráť sa na letisko',4500); } }
    else if(misParked()){
      const sT=live.length*30, sR=rad.filter(S=>!S.alive).length*10, sL=misLandScore(20), v=sT+sR+sL;
      misWin(v,v>=85? 3 : v>=60? 2 : 1,['dvojica '+sT+' / 60','zničené radary '+sR+' / '+rad.length*10,'pristátie '+sL+' / 20']); }
  },
  hud(){ if(MIS.step==='home') return ['Pristaň na letisku a zastav','k letisku '+misKm(misHomeD())];
    const rad=SAM.sites.filter(S=>S.kind==='rad'), up=rad.filter(misEmit).length, s=misStrikerS(), t=Math.max(0,(s<-MIS_WW.edge? -MIS_WW.edge-s : MIS_WW.edge-s)/MIS_WW.V);
    return [up? 'Radar vysiela: zamkni ho a odpáľ' : MIS.inZone? 'Drž radary ticho' : 'Nechaj sa zamerať, nech sa radary ukážu',
      'zničené '+rad.filter(S=>!S.alive).length+' / '+rad.length+' · dvojica '+MIS.sk.filter(T=>T.alive).length+' / 2', (MIS.inZone? 'dvojica bude preč o ' : 'dvojica v dosahu PVO o ')+raceFmt(t)]; },
  marks(){ if(MIS.step==='home') return [misHomeMark()]; const L=MIS.sk.filter(T=>T.alive).slice(0,1).map(T=>({ p:T.pos, t:'DVOJICA', c:'#7fd4ff' }));
    for(const S of SAM.sites) if(S.kind==='rad' && S.alive && S.revealed){ const e=misEmit(S); L.push({ p:new THREE.Vector3(S.x,S.y+4,S.z), t:e? 'RADAR' : 'TICHÝ', c:e? '#ff4a3a' : '#b9a58a' }); }
    return L; }
};
// vypnutie radaru: jeho rakety na dvojicu stratia cieľ, naše protiradarové letia na odhadnuté miesto
function misRadarOff(S){
  S.quiet=16+Math.random()*10; S.strT=0; showMsg('Radar sa vypol',2000);
  for(const M of SAM.mis) if(M.on && M.other && M.site===S) M.tgt=null;
  for(const M of JET_MIS.list) if(M.on && M.arm && M.tgt && M.tgt.o===S){ const d=Math.hypot(M.pos.x-S.x,M.pos.z-S.z), e=d*(.012+.02*Math.random()), b=Math.random()*Math.PI*2, x=S.x+Math.cos(b)*e, z=S.z+Math.sin(b)*e;
    M.tgt={ kind:'spot', o:new THREE.Vector3(x,groundH(x,z)+1,z) }; }
}

// Slalom nad Hronom: prstence na vyhladenej osi rieky (WATER.axis), kde križuje vedenie, idú nad drôty
function misGatesBuild(){
  if(MIS.gateGrp) return MIS.gates.length>3;
  const A=WATER.axis; if(!A) return false;
  const T=project(48.2898,18.5306), K=project(48.2021,18.521), s0=waterAxisNear(A,T.x,T.z).s, s1=waterAxisNear(A,K.x,K.z).s;
  const at=q=>{ q=Math.max(0,Math.min(A.len,q)); let i=1; while(i<A.s.length-1 && A.s[i]<q) i++; const a=A.pts[i-1], b=A.pts[i], t=(q-A.s[i-1])/((A.s[i]-A.s[i-1])||1); return { x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t }; };
  const sm=q=>{ let x=0, z=0, n=0; for(let d=-840;d<=840;d+=60){ const c=at(q+d); x+=c.x; z+=c.z; n++; } return { x:x/n, z:z/n }; };   // meandre by L-39 nevytočila
  const G=[sm(s0)]; let last=G[0], acc=0;
  for(let q=s0+50;q<=s1;q+=50){ const p=sm(q); acc+=Math.hypot(p.x-last.x,p.z-last.z); last=p; if(acc>=850){ acc=0; G.push(p); } }
  const top=(x,z)=>{ const g=groundH(x,z); let t=0; for(let y=2;y<120;y+=2) if(powerObstacleAt(x,g+y,z)) t=y; return g+t; };   // najvyšší drôt nad miestom
  G.forEach((g,i)=>{ const p=G[Math.max(0,i-1)], n=G[Math.min(G.length-1,i+1)]; g.h=Math.atan2(n.z-p.z,n.x-p.x); let y=groundH(g.x,g.z)+50;
    for(const o of [p,n]) for(let k=0;k<=30;k++){ const f=k/30*.6; y=Math.max(y,top(g.x+(o.x-g.x)*f,g.z+(o.z-g.z)*f)+MIS_RING+5); }   // aj na polceste k susedom
    g.y=y; });
  const tex=(a,b)=>{ const t=new THREE.CanvasTexture(texCanvas(32,4,g=>{ g.fillStyle=a; g.fillRect(0,0,16,4); g.fillStyle=b; g.fillRect(16,0,16,4); })); t.wrapS=THREE.RepeatWrapping; t.repeat.set(9,1); return t; };
  const mk=(a,b)=>{ const m=new THREE.MeshBasicMaterial({ map:tex(a,b) }); m.userData.glow=true; return m; };
  MIS.gM=mk('#e2231a','#ffffff'); MIS.gN=mk('#ffd21a','#1a1a1a');
  const geo=new THREE.TorusGeometry(MIS_RING,1.1,8,54), grp=MIS.gateGrp=new THREE.Group(); grp.userData.sat=true; grp.visible=false; scene.add(grp);
  for(const g of G){ g.m=new THREE.Mesh(geo,MIS.gM); g.m.position.set(g.x,g.y,g.z); g.m.rotation.y=Math.PI/2-g.h; grp.add(g.m); }
  MIS.gates=G; let L=0; for(let i=1;i<G.length;i++) L+=Math.hypot(G[i].x-G[i-1].x,G[i].z-G[i-1].z); MIS.gateLen=L; return G.length>3;
}
MIS_RUN.slalom={
  start(){
    if(!misGatesBuild()) return misFail('Trasa sa nedá pripraviť');
    const G=MIS.gates, h=Math.atan2(G[1].z-G[0].z,G[1].x-G[0].x), x=G[0].x-Math.cos(h)*2000, z=G[0].z-Math.sin(h)*2000;
    let y=G[0].y+30; for(let d=0;d<=2000;d+=100) y=Math.max(y,groundH(x+Math.cos(h)*d,z+Math.sin(h)*d)+110*(1-d/2600));
    misAirStart(x,z,y,h,140); MIS.gateGrp.visible=true; for(const g of G){ g.m.visible=true; g.m.material=MIS.gM; } G[0].m.material=MIS.gN;
    Object.assign(MIS,{ gi:0, miss:0, clock:0, medalT:[MIS.gateLen/138,MIS.gateLen/116,MIS.gateLen/98] });
    misSay('Preleť prstence nad Hronom. Čas beží od prvého',4500);
  },
  step(dt){
    if(MIS.gi>0) MIS.clock+=dt;
    const G=MIS.gates, g=G[MIS.gi], c=Math.cos(g.h), s=Math.sin(g.h), P=JET.pos, Q=MIS.prev;
    const d0=(Q.x-g.x)*c+(Q.z-g.z)*s, d1=(P.x-g.x)*c+(P.z-g.z)*s; if(!MIS.prevOk || d0>=0 || d1<0) return;
    const f=d0/(d0-d1), lx=-(Q.x+(P.x-Q.x)*f-g.x)*s+(Q.z+(P.z-Q.z)*f-g.z)*c, ly=Q.y+(P.y-Q.y)*f-g.y, r=Math.hypot(lx,ly);
    if(r>900) return;                                            // ďaleko od trasy – to nie je pokus o prelet
    const ok=r<MIS_RING; if(!ok && MIS.gi===0) return showMsg('Začni prvým prstencom',1600);
    if(ok) raceBeep(990,.12); else { MIS.miss++; raceBeep(260,.3); showMsg('Vynechaný prstenec +'+MIS_PEN+' s',1300); }
    g.m.visible=false; MIS.gi++;
    if(MIS.gi>=G.length){ const v=MIS.clock+MIS.miss*MIS_PEN, m=MIS.medalT; if(v>m[2]*1.6) return misFail('Príliš pomaly: '+raceFmt(v));
      return misWin(v,v<=m[0]? 3 : v<=m[1]? 2 : 1,['vynechané '+MIS.miss+(MIS.miss? ' (+'+MIS.miss*MIS_PEN+' s)' : ''),'zlato '+raceFmt(m[0])+', striebro '+raceFmt(m[1])]); }
    G[MIS.gi].m.material=MIS.gN;
  },
  hud(){ return ['Prstenec '+Math.min(MIS.gi+1,MIS.gates.length)+' / '+MIS.gates.length, 'čas '+raceFmt(MIS.clock)+(MIS.miss? ' + '+MIS.miss*MIS_PEN+' s' : ''),'zlato do '+raceFmt(MIS.medalT[0])]; },
  marks(){ const g=MIS.gates[MIS.gi]; return g? [{ p:_mB.set(g.x,g.y,g.z).clone(), t:String(MIS.gi+1), c:'#ffd23f' }] : []; }
};

// Strelnica: panely čelom na západ, okolo každého kruh na zemi
function misRangeBuild(){
  if(MIS.rangeGrp) return; const grp=MIS.rangeGrp=new THREE.Group(); grp.visible=false; scene.add(grp);
  const rings=new THREE.CanvasTexture(texCanvas(256,256,g=>{ for(const [r,c] of [[126,'#f4f4f0'],[98,'#d8261c'],[68,'#f4f4f0'],[38,'#d8261c']]){ g.fillStyle=c; g.beginPath(); g.arc(128,128,r,0,7); g.fill(); } }));
  const face=new THREE.CanvasTexture(texCanvas(192,128,g=>{ g.fillStyle='#ff7a1a'; g.fillRect(0,0,192,128); g.fillStyle='#fff'; g.fillRect(0,54,192,20); g.fillRect(86,0,20,128); g.strokeStyle='#222'; g.lineWidth=6; g.strokeRect(3,3,186,122); }));
  const mR=new THREE.MeshPhongMaterial({ map:rings, transparent:true, specular:0, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-12 }), mF=new THREE.MeshLambertMaterial({ map:face }), mP=new THREE.MeshLambertMaterial({ color:0x5b6168 });
  MIS.rTg=[];
  for(let i=0;i<6;i++){ const x=MIS_RANGE_AT.x-300+i*130, z=MIS_RANGE_AT.z+(i%2? 70 : -70), y=groundH(x,z), g=new THREE.Group(); g.position.set(x,y,z); grp.add(g);
    const cg=new THREE.CircleGeometry(13,32); cg.rotateX(-Math.PI/2); const v=cg.attributes.position; for(let k=0;k<v.count;k++) v.setY(k,groundH(x+v.getX(k),z+v.getZ(k))-y+.12);   // kruh leží na teréne
    const c=new THREE.Mesh(cg,mR); c.renderOrder=3; g.add(c);
    const p=new THREE.Mesh(new THREE.BoxGeometry(.3,5.4,9),mF); p.position.y=3.7; p.castShadow=true; g.add(p);
    for(const s of [-1,1]){ const q=new THREE.Mesh(new THREE.BoxGeometry(.25,4,.25),mP); q.position.set(.3,1.5,s*3.4); g.add(q); }
    MIS.rTg.push({ x, y, z, panel:p, hp:3 }); }
}
function misTargetHit(G,n){ if(!misIs('range') || G.hp<=0) return; G.hp-=n; MIS.hits=(MIS.hits||0)+1;
  if(G.hp<=0){ G.panel.rotation.z=-1.35; G.panel.position.y=.9; misBlast(_mC.set(G.x,G.y+2,G.z),.8); raceBeep(990,.12); showMsg('Terč '+MIS.targets.filter(t=>t.hp<=0).length+' / '+MIS.targets.length,1200); } }
MIS_RUN.range={
  start(){ misRangeBuild(); MIS.rangeGrp.visible=true; for(const G of MIS.rTg){ G.hp=3; G.panel.rotation.z=0; G.panel.position.y=3.7; } MIS.targets=MIS.rTg.slice(); MIS.hits=0;
    const x=MIS_RANGE_AT.x-3300, z=MIS_RANGE_AT.z; misAirStart(x,z,groundH(MIS_RANGE_AT.x,z)+420,0,125); L39_GUN.n=L39_GUN.max; MIS.dryT=0;
    misSay('Znič šesť terčov. Máš 150 nábojov, strieľaj krátko',4500); },
  step(dt){
    L39_GUN.refT=0;                                              // počas strelnice sa na letisku nedobíja
    const n=MIS.targets.filter(G=>G.hp<=0).length, dry=L39_GUN.n<=0 && !L39_GUN.rounds.some(R=>R.on);
    if(n<6 && !dry && MIS.t<300) return;
    const v=n*100+L39_GUN.n; if(n<2) return misFail('Málo zásahov: '+n+' z 6 terčov');
    misWin(v,n===6? 3 : n>=4? 2 : 1,['terče '+n+' / 6','ušetrené náboje '+L39_GUN.n]);
  },
  hud(){ return ['Zásahy '+MIS.targets.filter(G=>G.hp<=0).length+' / 6','náboje '+L39_GUN.n+' · '+(IS_TOUCH? 'KANÓN' : 'medzerník'),'zostáva '+raceFmt(Math.max(0,300-MIS.t))]; },
  marks(){ return MIS.targets.filter(G=>G.hp>0).map(G=>({ p:_mB.set(G.x,G.y+4,G.z).clone(), t:'', c:'#ff9a3a' })); }
};

// Letecký deň: figúry v pevnom poradí, body za každú 40 – 100
MIS_RUN.show={
  start(){ Object.assign(MIS,{ fi:0, pts:[], F:{}, qp:new THREE.Quaternion().copy(JET.q), smT:0 }); samFxInit();
    misSay('Letecký deň: päť figúr nad letiskom. Začni nízkym preletom',4500); },
  step(dt){
    if(MIS.t>480) return misFail('Čas vystúpenia vypršal');
    const F=MIS.F, k=MIS_SHOW[MIS.fi][0], R=misRunway(), y=JET.pos.y;
    // otočenie od poslednej snímky v osiach lietadla: z = náklon, −x = nos hore
    _mQ.copy(MIS.qp).invert().multiply(JET.q); const sg=_mQ.w<0? -2 : 2, rz=_mQ.z*sg, rx=-_mQ.x*sg; MIS.qp.copy(JET.q);
    _mA.set(0,0,1).applyQuaternion(JET.q); const up=_mB.set(0,1,0).applyQuaternion(JET.q).y;
    if(!JET.ground) misSmoke();
    if(k==='land'){ if(misParked()) misFigure(misLandScore(100)); return; }
    if(JET.ground || Math.hypot(JET.pos.x-R.cx,JET.pos.z-R.cz)>4500){ MIS.F={}; return; }      // ďaleko od divákov sa neráta
    if(k==='low'){
      const P=misRwyPos(JET.pos.x,JET.pos.z), agl=y-JET.gearH-groundH(JET.pos.x,JET.pos.z);
      const ok=P.s>0 && P.s<R.L && Math.abs(P.t)<40 && agl<80 && JET.V>97 && Math.abs(_mA.x*R.ux+_mA.z*R.uz)>.9;
      if(ok){ F.d=(F.d||0)+JET.V*dt; F.a=Math.max(F.a||0,agl); if(F.d>250) misFigure(100-60*Math.max(0,Math.min(1,(F.a-25)/55))); } else MIS.F={}; }
    else if(k==='roll'){
      if(Math.abs(rz)<.15*dt || (F.a && Math.sign(rz)!==Math.sign(F.a)) || Math.abs(_mA.y)>.7){ MIS.F={}; return; }
      if(F.y===undefined) F.y=y; F.a=(F.a||0)+rz; if(Math.abs(F.a)>6.1) misFigure(100-.4*Math.abs(y-F.y)); }
    else if(k==='inv'){
      if(up>-.75){ MIS.F={}; return; } if(F.y===undefined) F.y=y; F.t=(F.t||0)+dt; F.dy=Math.max(F.dy||0,Math.abs(y-F.y)); if(F.t>=4) misFigure(100-.4*F.dy); }
    else if(k==='loop'){
      if(rx<.05*dt){ F.idle=(F.idle||0)+dt; if(F.idle>.5) MIS.F={}; return; }                    // nos sa prestal dvíhať
      F.idle=0; if(F.y===undefined) F.y=y; F.a=(F.a||0)+rx; F.hi=Math.max(F.hi||-1,_mA.y); F.lo=Math.min(F.lo||1,_mA.y);
      if(F.a>5.9 && F.hi>.85 && F.lo<-.85) misFigure(100-.12*Math.abs(y-F.y)); }                 // zákruta v náklone nemá nos kolmo hore ani dole
  },
  hud(){ const f=MIS_SHOW[MIS.fi]; let s=0; for(const p of MIS.pts) s+=p; const k=f[0], F=MIS.F||{};
    const pr=k==='roll' && F.a? ' · '+Math.round(Math.abs(F.a)*57.3)+'°' : k==='loop' && F.a? ' · '+Math.round(F.a*57.3)+'°' : k==='inv' && F.t? ' · '+F.t.toFixed(1).replace('.',',')+' s' : '';
    return [(MIS.fi+1)+' / 5 '+f[1]+pr,f[2],'body '+s+' · zostáva '+raceFmt(Math.max(0,480-MIS.t))]; },
  marks(){ return [misHomeMark()]; }
};
function misFigure(v){
  v=Math.round(Math.max(40,Math.min(100,v))); MIS.pts.push(v); const f=MIS_SHOW[MIS.fi]; MIS.F={}; raceBeep(990,.15);
  if(MIS.fi>=MIS_SHOW.length-1){ const s=MIS.pts.reduce((a,b)=>a+b,0); return misWin(s,s>=420? 3 : s>=340? 2 : 1,MIS_SHOW.map((q,i)=>q[1]+' '+MIS.pts[i])); }
  MIS.fi++; showMsg(''+f[1]+' '+v+' b · ďalej '+MIS_SHOW[MIS.fi][1].toLowerCase(),3000);
}
function misSmoke(){   // trojfarebná dymová stopa za chvostom, obláčik každé ~3 m dráhy
  if(!MIS.prevOk) return; const S=SAM_FX.smoke, dx=JET.pos.x-MIS.prev.x, dy=JET.pos.y-MIS.prev.y, dz=JET.pos.z-MIS.prev.z, L=Math.hypot(dx,dy,dz); if(L>60) return;
  for(MIS.smT+=L; MIS.smT>=3; MIS.smT-=3){ const k=(MIS.smT-3)/Math.max(L,.01);   // k = ako ďaleko späť na dráhe
    for(const [o,r,g,b] of [[1.6,.95,.95,.95],[0,.15,.3,.85],[-1.6,.85,.12,.12]]){ _mC.set(o,-.2,-9).applyQuaternion(JET.q).add(JET.pos); samFxEmit(S,_mC.x-dx*k,_mC.y-dy*k,_mC.z-dz*k,0,0,0,1.8,6,6,.7,r,g,b,0,0); } }
}

/* ---------- HUD, mapy ---------- */
function misKm(d){ return d<1000? Math.round(d/10)*10+' m' : (d/1000).toFixed(1).replace('.',',')+' km'; }
function misHomeD(){ const R=misRunway(); return Math.hypot(JET.pos.x-R.cx,JET.pos.z-R.cz); }
function misHomeMark(){ const R=misRunway(); return { p:new THREE.Vector3(R.cx,groundH(R.cx,R.cz)+8,R.cz), t:'LETISKO', c:'#7dff6a' }; }
function misHud(){
  let el=MIS.el; if(!el){ if(MIS.phase==='off') return; el=MIS.el=document.createElement('div'); el.id='misHud'; document.getElementById('hud').appendChild(el); }
  el.classList.toggle('on',MIS.phase!=='off'); if(MIS.phase==='off') return;
  el.classList.toggle('sim',JET.type!=='l39' && !JET.arcade);   // v simulácii má MiG vľavo hore rýchlosť a uhol nábehu
  const M=MIS.M, R=MIS.res; let h='<div class="rh-t">'+M.name+'</div>';
  const keysT=(a,b)=>IS_TOUCH? '<div class="rh-r"><b data-m="again">'+a+'</b> · <b data-m="end">'+b+'</b></div>' : '<div class="rh-r"><kbd>Enter</kbd> '+a+' · <kbd>Backspace</kbd> '+b+'</div>';
  if(MIS.phase==='run'){ const L=MIS_RUN[M.key].hud(); h+='<div class="mh-b">'+L[0]+'</div>'+L.slice(1).map(s=>'<div class="rh-r">'+s+'</div>').join('')+
    (IS_TOUCH? '<div class="rh-r"><b data-m="end">vzdať</b></div>' : '<div class="rh-r"><kbd>Backspace</kbd> vzdať</div>'); }
  else if(MIS.phase==='done') h+='<div class="rh-big">'+uiMedal(R.medal)+misFmt(M,R.v)+'</div><div class="rh-r">'+(R.rec? 'nový rekord' : 'rekord '+misFmt(M,R.old))+'</div>'+R.rows.map(s=>'<div class="rh-r">'+s+'</div>').join('')+keysT('znova','koniec');
  else h+='<div class="rh-off">'+R.why+'</div>'+keysT('znova','koniec');
  if(el._h!==h) el.innerHTML=el._h=h;
}
// značky cieľov na plátne HUD (jet.js, l39.js): rámik s menom a vzdialenosťou, mimo obrazovky šípka na okraji
function misHudDraw(g,W,H,S){
  if(MIS.phase!=='run' || JET.crashT>0) return;
  g.save(); g.setLineDash([]); g.shadowColor='rgba(0,0,0,.7)'; g.shadowBlur=3; g.textAlign='center'; g.textBaseline='middle'; g.font='700 '+Math.round(Math.max(11,11*S))+'px Consolas,"DejaVu Sans Mono",monospace';
  for(const M of MIS_RUN[MIS.M.key].marks()){
    const d=M.p.distanceTo(JET.pos), v=_mC.copy(M.p).applyMatrix4(camera.matrixWorldInverse), front=v.z<0, ex=v.x, ey=v.y; v.applyMatrix4(camera.projectionMatrix);   // za rovinou orezania .project() smer nerozozná
    const x=(v.x+1)/2*W, y=(1-v.y)/2*H, mx=30*S, my=46*S; g.strokeStyle=g.fillStyle=M.c; g.lineWidth=Math.max(1.4,1.7*S);
    if(front && x>mx && x<W-mx && y>my && y<H-my){ const r=11*S; g.strokeRect(x-r,y-r,2*r,2*r); if(M.t) g.fillText(M.t,x,y-r-9*S); g.fillText(misKm(d),x,y+r+9*S); }
    else { const a=Math.atan2(-ey,ex), R=Math.min(W,H)*.3, px=W/2+Math.cos(a)*R, py=H/2+Math.sin(a)*R; g.save(); g.translate(px,py); g.rotate(a);
      g.beginPath(); g.moveTo(13*S,0); g.lineTo(-5*S,-8*S); g.lineTo(-5*S,8*S); g.closePath(); g.fill(); g.restore(); g.fillText((M.t? M.t+' ' : '')+misKm(d),px,py+(Math.sin(a)>.3? -20 : 20)*S); }
  }
  g.restore();
}
// minimapa a veľká mapa (kontext posunutý na lietadlo, otočený o rot); ciele mimo záberu ostanú na okraji
function misMapDraw(g,s,rot,R){
  if(MIS.phase!=='run') return; g.save(); g.lineWidth=1.5;
  if(MIS.M.key==='shahed') shdMapDraw(g,s);
  if(MIS.M.key==='slalom'){ g.strokeStyle='#ffd23f'; g.lineWidth=2.5; g.beginPath(); MIS.gates.forEach((q,i)=>{ if(i<MIS.gi) return; const x=(q.x-car.x)*s, z=(q.z-car.z)*s; if(i===MIS.gi) g.moveTo(x,z); else g.lineTo(x,z); }); g.stroke(); g.lineWidth=1.5; }
  for(const M of MIS_RUN[MIS.M.key].marks()){ let x=(M.p.x-car.x)*s, z=(M.p.z-car.z)*s; const d=Math.hypot(x,z); if(d>R){ x*=R/d; z*=R/d; }
    g.fillStyle=M.c; g.strokeStyle='#14202e'; g.beginPath(); g.arc(x,z,4.5,0,Math.PI*2); g.fill(); g.stroke(); }
  g.restore();
}

/* ---------- zoznam (J) a klávesy ---------- */
function misPanel(on){
  if(on===MIS.open) return;
  if(on){ if(state!=='drive' || !JET.on || JET.crashT>0) return; if(!mpNoPause()) state='paused'; hornOff(); for(const k in keys) keys[k]=false; TOUCH.up=TOUCH.down=false; TOUCH.steer=0; }
  else if(state==='paused'){ state='drive'; if(audio.ctx && audio.ctx.state==='suspended') audio.ctx.resume(); }
  MIS.open=on; document.body.classList.toggle('jumpOpen',on);
  let el=MIS.panel;
  if(!el){ el=MIS.panel=document.createElement('div'); el.id='misPanel'; document.body.appendChild(el);
    el.addEventListener('click',e=>{ const r=e.target.closest('[data-k]'), s=e.target.closest('[data-s]'); if(r) misStart(r.dataset.k); else if(s){ misPanel(false); stoStart(s.dataset.s); } else if(e.target.closest('.jp-x')) misPanel(false); }); }
  el.classList.toggle('on',on); if(!on) return;
  el.innerHTML='<button type="button" class="jp-x" aria-label="Zavrieť">'+uiIcon('close')+'</button><h2>Misie</h2><p>Vyber misiu'+(IS_TOUCH? '' : ' (klávesy 1 – '+(MIS_LIST.length+misHist().length)+')')+', hra ťa posadí do správneho lietadla</p><div class="jp-l">'+
    MIS_LIST.map((M,i)=>{ const r=misRecOf(M); return '<button type="button" class="jp-r" data-k="'+M.key+'"><i>'+(r? uiMedal(r.m)||'–' : i+1)+'</i><span><b>'+M.name+'</b><small>'+(M.plane==='mig'? 'MiG-29' : M.plane==='l39'? 'L-39' : 'MiG-29 alebo L-39')+' · '+M.info+'</small></span><em>'+(r? misFmt(M,r.v) : '–')+'</em></button>'; }).join('')+
    misHist().map((M,i)=>'<button type="button" class="jp-r" data-s="'+M.id+'"><i>'+(MIS_LIST.length+1+i)+'</i><span><b>'+M.name+'</b><small>'+M.act.toLowerCase()+' · '+M.info+'</small></span><em>'+(stoDone(M.id)? uiIcon('check') : '–')+'</em></button>').join('')+'</div>';
}
function misHist(){ return STO_MIS.filter(M=>M.hist); }   // historické misie (hist-missions.js)
function misKey(e){   // otvorený zoznam berie klávesy (main.js)
  if(e.repeat) return; const n=/^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if(n && MIS_LIST[n[1]-1]){ e.preventDefault(); misStart(MIS_LIST[n[1]-1].key); }
  else if(n && misHist()[n[1]-1-MIS_LIST.length]){ e.preventDefault(); const M=misHist()[n[1]-1-MIS_LIST.length]; misPanel(false); stoStart(M.id); }
  else if(/^(KeyJ|Escape|KeyP|KeyH)$/.test(e.code)){ e.preventDefault(); misPanel(false); }
}
window.addEventListener('keydown',e=>{
  if(state!=='drive' || e.repeat || MIS.phase==='off' || (typeof ASK!=='undefined' && ASK.on)) return;
  if(e.code==='Backspace'){ e.preventDefault(); misStop(MIS.phase==='run'? 'Misia vzdaná, voľný let' : 'Voľný let'); }
  else if(e.code==='Enter' && MIS.phase!=='run'){ e.preventDefault(); misStart(MIS.M.key); }
});
document.addEventListener('click',e=>{ const b=e.target && e.target.closest && e.target.closest('#misHud [data-m]'); if(!b || state!=='drive' || MIS.phase==='off') return;
  if(b.dataset.m==='again') misStart(MIS.M.key); else misStop('Voľný let'); });
