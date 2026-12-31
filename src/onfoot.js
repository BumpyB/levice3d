'use strict';
// Levice 3D – hráč pešo: vystúpenie z auta (E), chôdza / beh / skok, kamera cez rameno, pištoľ
// Kým ide pešo, objekt `car` nesie polohu postavy (dlaždice, chodci, polícia, minimapa ju berú z neho –
// rovnako ako pri stíhačke); zaparkované vozidlo ostane stáť, kde hráč vystúpil (carGroup sa vtedy nehýbe).
const FOOT={ on:false, g:null, P:null, y:0, vy:0, vx:0, vz:0, air:false, aim:0, pitch:0, body:0, ph:0, sw:0, tilt:0, downT:0,
  park:null, wpn:'pistol', am:{ pistol:15, smg:30 }, punchT:0, wheelAcc:0, wheelT:0, mag:15, ammo:15, reloadT:0, cd:0, aimT:0, aimHeld:false, fire:false, zoomK:0, recoil:0, jumpHeld:false,
  hp:100, hurtT:0, dead:false, hits:new Map(), fx:[], fi:0, booms:[], tr:null, trT:0, flash:null, flashT:0, hitT:0, snd:null, hintCar:null };
// skrčenie (Ctrl prepína): F.cr = chce byť skrčený, F.crK = plynulý prechod 0–1; footTop / footChest = výška temena a hrude nad zemou pre strely a výhľad nepriateľov
const FOOT_CR=1.7;
function footTop(){ return 1.8-.55*(FOOT.crK||0); }
function footChest(){ return 1.1-.4*(FOOT.crK||0); }
function footCrouch(){ const F=FOOT; if(!F.on || F.air || F.downT>0 || F.dead) return; F.cr=!F.cr; }
const FOOT_WALK=3.0, FOOT_RUN=6.2, FOOT_R=.35;          // m/s; polomer postavy pre zrážky
// zbrane pešo (koliesko myši / Q / 1–4): päste, baterka, pištoľ, samopal – kadencia, zásobník, rozptyl a prebitie sú herné odhady
const FOOT_WPN={
  fist:  { name:'Päste',   cd:.42 },
  torch: { name:'Baterka', cd:.42 },
  pistol:{ name:'Pištoľ',  cd:.2,  mag:15, reload:1.3, spr:.01,  sprAim:.003, rate:1,    vol:.65 },
  smg:   { name:'Samopal', cd:.085, mag:30, reload:1.9, spr:.022, sprAim:.008, rate:1.18, vol:.5 } };
const FOOT_WPN_ORDER=['fist','torch','pistol','smg'];
const FOOT_VEH_HP={ traffic:15, police:15, bus:25, truck:25, farm:20, rescue:20 };   // koľko zásahov vozidlo vydrží (každé auto aspoň 15; vlak len iskry)

/* ---------- model ---------- */
function footBuild(){
  const F=FOOT, L=c=>new THREE.MeshLambertMaterial({ color:c });
  const mGun=L(0x1e1f22);
  const box=(w,h,d,m,x,y,z)=>{ const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x,y,z); o.castShadow=!IS_TOUCH; return o; };
  // telo je postava z actors.js (rovnaká ako hrdina vo filmových scénach), kroky a dlane rieši ik.js; dlane má zvlášť – v garde sa zovrú v päsť
  const A=F.A=heroMake({ fists:true }), g=A.g, P={ elbR:A.P[9] }; A.self=true;

  // pištoľ v pravej ruke: hlaveň v smere ruky (−y kĺbu), rukoväť „dole“ (−z kĺbu, pri vystretej ruke je to dole)
  P.gun=new THREE.Group(); P.gun.position.set(0,-PRS.HANDL,0); P.elbR.add(P.gun);
  P.gun.add(box(.045,.2,.06,mGun,0,-.07,.02)); P.gun.add(box(.04,.06,.11,mGun,0,.0,-.05));
  P.muz=new THREE.Object3D(); P.muz.position.set(0,-.19,.02); P.gun.add(P.muz);
  // samopal: telo pozdĺž predlaktia, hlaveň, zásobník dole (−z), pažba vzad k lakťu
  P.smg=new THREE.Group(); P.smg.position.set(0,-PRS.HANDL,0); P.smg.visible=false; P.elbR.add(P.smg);
  P.smg.add(box(.06,.32,.085,mGun,0,-.1,.035)); P.smg.add(box(.028,.13,.028,mGun,0,-.32,.05));
  P.smg.add(box(.04,.05,.17,mGun,0,-.02,-.08)); P.smg.add(box(.04,.06,.1,mGun,0,.09,-.03)); P.smg.add(box(.03,.18,.04,mGun,0,.18,.02));
  P.muzS=new THREE.Object3D(); P.muzS.position.set(0,-.39,.05); P.smg.add(P.muzS);
  // baterka: telo pozdĺž predlaktia, hlavica a sklo vpredu; svetlo je reflektor auta (footLamp), sklo žiari len v noci
  P.torch=new THREE.Group(); P.torch.position.set(0,-PRS.HANDL,0); P.torch.visible=false; P.elbR.add(P.torch);
  { const cy=(r0,r1,h,m,y)=>{ const o=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,h,14),m); o.position.y=y; P.torch.add(o); return o; }; cy(.019,.019,.17,mGun,-.03); cy(.022,.034,.06,mGun,-.145); const lm=new THREE.MeshBasicMaterial({ color:0x9aa0a4 }); lm.userData.glow=true; P.lens=cy(.03,.03,.006,lm,-.177); }
  const fm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffc070, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  fm.userData.glow=true; F.flash=new THREE.Sprite(fm); F.flash.position.set(0,-.26,.02); F.flash.visible=false; P.gun.add(F.flash);
  g.visible=false; scene.add(g); F.g=g; F.P=P; footWeaponModel();            // až po F.P – bez neho nič neskryje a pištoľ by v ruke videl aj ten, kto má len päste (začiatok príbehu)
  // stopovka strely (jedna čiara) a dopady (záblesk + prach)
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(6),3));
  const lm=new THREE.LineBasicMaterial({ color:0xffd890, transparent:true, opacity:.85, blending:THREE.AdditiveBlending, depthWrite:false, fog:false });
  lm.userData.glow=true; F.tr=new THREE.Line(geo,lm); F.tr.frustumCulled=false; F.tr.visible=false; scene.add(F.tr);
  for(let i=0;i<12;i++){
    const a=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffc070, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); a.userData.glow=true;
    const S=new THREE.Sprite(a); S.visible=false; scene.add(S);
    const D=new THREE.Sprite(new THREE.SpriteMaterial({ map:jetPuffTex(), color:0x8d806c, transparent:true, depthWrite:false })); D.visible=false; scene.add(D);
    F.fx.push({ S, D, t:9 }); }
  footInput();
}

/* ---------- myš: zamknutý kurzor = mierenie, ľavé tlačidlo strieľa, pravé priblíži ---------- */
function footInput(){
  const cv=document.getElementById('game');
  const locked=()=>document.pointerLockElement===cv;
  cv.addEventListener('mousedown',e=>{
    if(!FOOT.on || state!=='drive' || ASK.on || IS_TOUCH) return;
    if(!locked()){ try{ const r=cv.requestPointerLock(); if(r && r.catch) r.catch(()=>{}); }catch(_){} return; }   // prvý klik len zamkne kurzor
    if(e.button===0) FOOT.fire=true; else if(e.button===2) FOOT.aimHeld=true;
  });
  window.addEventListener('mouseup',e=>{ if(e.button===0) FOOT.fire=false; else if(e.button===2) FOOT.aimHeld=false; });
  window.addEventListener('mousemove',e=>{
    if(!FOOT.on || !locked() || state!=='drive') return;
    const k=.0022*(1-.45*FOOT.zoomK);                                          // pri priblížení jemnejšie
    FOOT.aim+=e.movementX*k; FOOT.pitch=Math.max(-1.05,Math.min(1.15,FOOT.pitch-e.movementY*k));
  });
  document.addEventListener('pointerlockchange',()=>{ if(!locked()){ FOOT.fire=false; FOOT.aimHeld=false; } });
}

/* ---------- vystúpenie / nastúpenie ---------- */
function footToggle(){ if(FOOT.on) footBoard(); else footExit(); }
function footExit(){
  const F=FOOT;
  if(F.on || JET.on || state!=='drive') return false;
  if(typeof RACE!=='undefined' && (RACE.phase==='count' || RACE.phase==='run')){ showMsg('Počas pretekov sa nevystupuje',1400); return false; }
  if(Math.hypot(car.vx,car.vz)>2.2){ showMsg('Najprv zastav',1200); return false; }
  if(CAR.canLeave){ const m=CAR.canLeave(); if(m){ showMsg(m,m.length>24? 3400 : 1500); return false; } }   // vrtuľník vo vzduchu alebo na streche (heli-fly.js)
  if(!F.g) footBuild();
  if(!car.flat) car.flat=[0,0,0,0];
  F.park={ x:car.x, z:car.z, h:car.h, y:car.y, hl:CAR_HL, hw:CAR_HW, g:carGroup, wx:CAR.wx, wz:CAR.wz.slice(), wr:CAR.wr,   // kolesá a poloha modelu pre prestrelenie pneumatík
    flat0:car.flat.slice(), rx0:carGroup.rotation.x, rz0:carGroup.rotation.z, y0:carGroup.position.y };
  if(carKey!=='jack') F.ownKey=carKey;
  // dvere vodiča (vľavo); keď je tam stena alebo voda, vystúpi vpravo
  const fx=Math.cos(car.h), fz=Math.sin(car.h), d=CAR_HW+.7;
  let px=car.x+fz*d+fx*.3, pz=car.z-fx*d+fz*.3;
  const bad=(x,z)=>inBuilding(x,z) || (typeof waterPedBlocked==='function' && waterPedBlocked(x,z));
  if(bad(px,pz)){ px=car.x-fz*d+fx*.3; pz=car.z+fx*d+fz*.3; }
  car.vx=car.vz=0; NITRO.active=false; hornOff();
  if(audio.engGain && audio.ctx) audio.engGain.gain.setTargetAtTime(0,audio.ctx.currentTime,.08);   // motor zhasne
  CAR_HL=CAR_HW=FOOT_R;                                                        // chodci a NPC autá vidia malú postavu, nie auto
  car.x=px; car.z=pz; car.y=surfaceH(px,pz,car.y).h;
  Object.assign(F,{ on:true, vx:0, vz:0, vy:0, air:false, aim:car.h, body:car.h, pitch:-.08, downT:0, tilt:0, fire:false, aimHeld:false, zoomK:0, cr:false, crK:0 });
  F.g.visible=true; document.body.classList.add('foot'); if(CAR.leave) CAR.leave();   // jazdec na BMX zosadne
  footHint(true); footAmmoHud();
  look.yaw=look.pitch=0; look.drag=false;
  showMsg(IS_TOUCH? 'Pešo – joystick chôdza, ťahaj prstom = mierenie, '+(footArmed()? 'streľba' : 'úder')+', späť do auta'
                   : 'Pešo – WASD chôdza, Shift beh, klikni do hry a mier myšou, ľavé tlačidlo '+(footArmed()? 'strieľa, koliesko mení zbraň' : 'udrie')+(stoNoCars()? ', E nasadneš na BMX' : ', E nastúpiš do auta'), 5000);
  return true;
}
// force = bez kontroly vzdialenosti (menu, zatknutie, nastúpenie do lietadla); restore = auto späť na miesto parkovania
function footEnter(force, restore){
  const F=FOOT; if(!F.on) return false;
  const P=F.park;
  if(!force){
    const dx=car.x-P.x, dz=car.z-P.z, fx=Math.cos(P.h), fz=Math.sin(P.h);
    const lx=Math.max(0,Math.abs(dx*fx+dz*fz)-P.hl), ly=Math.max(0,Math.abs(-dx*fz+dz*fx)-P.hw), dist=Math.hypot(lx,ly);
    if(dist>2.2){ showMsg('Auto je '+Math.round(Math.hypot(dx,dz))+' m odtiaľto – choď k nemu a stlač '+(IS_TOUCH? '' : 'E'),2200); return false; }
  }
  F.on=false; F.fire=false; F.aimHeld=false; F.g.visible=false; F.flash.visible=false;
  document.body.classList.remove('foot');
  if(document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  CAR_HL=P.hl; CAR_HW=P.hw;
  if(restore){ car.x=P.x; car.z=P.z; car.h=P.h; car.y=P.y; }
  car.vx=car.vz=0;
  camPos.set(car.x-Math.cos(car.h)*12.5, car.y+6.2, car.z-Math.sin(car.h)*12.5);   // kamera hneď za autom
  look.yaw=look.pitch=0; if(CAR.enter) CAR.enter();
  footHint(false);
  if(!force) showMsg('Späť v aute',1000);
  return true;
}
function footHint(on){
  const hint=document.getElementById('hint'); if(!hint) return;
  if(on){ if(FOOT.hintCar===null) FOOT.hintCar=hint.innerHTML;
    hint.innerHTML='<b>WASD</b> – chôdza · <b>L-Shift</b> – beh · <b>Medzerník</b> – skok · <b>Ctrl</b> – skrčiť sa / vstať · <b>← / →</b> – otáčanie<br>'+
      '<b>Myš</b> – '+(footArmed()? 'mierenie (klikni do hry) · <b>ľavé tlačidlo</b> / <b>J</b> – streľba · <b>pravé</b> – priblížiť<br>' : 'rozhliadanie (klikni do hry) · <b>ľavé tlačidlo</b> / <b>J</b> – úder päsťou<br>')+
      '<b>Koliesko</b> / <b>Q</b> / <b>1–4</b> – v ruke: '+FOOT_WPN_ORDER.filter(footHas).map(k=>FOOT_WPN[k].name.toLowerCase()).join(', ')+'<br>'+(footArmed()? '<b>R</b> – prebiť · ' : '')+
      '<b>E</b> – '+(stoNoCars()? 'nasadnúť na BMX' : 'nastúpiť do hocijakého vozidla (auto, autobus, traktor, BMX, vrtuľník, vlak, BVP – stojí / ide pomaly)')+' · <b>Tab</b> – mapa · <b>Esc</b> – menu'; }
  else if(FOOT.hintCar!==null){ hint.innerHTML=FOOT.hintCar; FOOT.hintCar=null; vehHint(); }
  const nb=document.getElementById('tNitro'), hb=document.getElementById('tHand');
  if(nb) nb.innerHTML= on? uiBtn('run','Beh') : uiBtn('flame','Nitro');
  if(hb) hb.innerHTML= on? uiBtn('jump','Skok') : uiBtn('brake','Ručná');
}
function footAmmoHud(){
  const el=document.getElementById('footAmmo'); if(!el) return;
  const W=FOOT_WPN[FOOT.wpn];
  el.textContent=(FOOT.hp<100? 'Zdravie '+Math.max(0,Math.ceil(FOOT.hp))+' · ' : '')+   // zdravie len po zranení
    (!W.mag? W.name : FOOT.reloadT>0? W.name+' · prebíjam' : W.name+' · '+FOOT.ammo+' / '+FOOT.mag);
}
function footReload(){
  const F=FOOT, W=FOOT_WPN[F.wpn]; if(!W.mag || F.reloadT>0 || F.ammo===F.mag) return;
  F.reloadT=W.reload/prvFoot(); footAmmoHud(); footClick();
}

/* ---------- pohyb ---------- */
function footUpdate(dt){
  const F=FOOT;
  F.cd-=dt; F.aimT-=dt; F.hitT-=dt; F.recoil=Math.max(0,F.recoil-dt*7);
  F.hurtT-=dt;                                                                // zdravie sa samo neobnovuje (len nemocnica a návrat do menu)
  if(F.reloadT>0){ F.reloadT-=dt; if(F.reloadT<=0){ F.reloadT=0; F.ammo=F.mag; footAmmoHud(); } }
  // otáčanie šípkami / joystickom, na dotyk ťahanie prstom (main.js plní look.yaw / look.pitch)
  const turn=(keys['ArrowRight']?1:0)-(keys['ArrowLeft']?1:0)+(TOUCH.steer||0);
  F.aim+=turn*2.3*dt;
  if(look.yaw || look.pitch){ F.aim+=look.yaw; F.pitch=Math.max(-1.05,Math.min(1.15,F.pitch-look.pitch*.9)); look.yaw=look.pitch=0; }
  // smer chôdze podľa kamery
  const fw=((keys['KeyW']||keys['ArrowUp']||TOUCH.up)?1:0)-((keys['KeyS']||keys['ArrowDown']||TOUCH.down)?1:0);
  const st=(keys['KeyD']?1:0)-(keys['KeyA']?1:0), run=!!(keys['ShiftLeft']||keys['ShiftRight']);
  const fx=Math.cos(F.aim), fz=Math.sin(F.aim);
  let wx=fx*fw-fz*st, wz=fz*fw+fx*st; const wl=Math.hypot(wx,wz);
  let spd= run? FOOT_RUN : FOOT_WALK; if(fw<0 && !run) spd*=.8; if(F.aimHeld) spd=Math.min(spd,2.2); if(run && wl>0 || F.downT>0 || F.air) F.cr=false; F.crK=(F.crK||0)+((F.cr?1:0)-(F.crK||0))*(1-Math.exp(-dt*11)); if(F.crK<.004) F.crK=0; if(F.cr) spd=Math.min(spd,FOOT_CR); if(F.stair) spd*=.6;                          // po schodoch pomalšie, inak by nohy preskakovali stupne
  spd*=prvFoot();
  if(wl>0){ wx*=spd/wl; wz*=spd/wl; }
  if(F.downT>0){ F.downT-=dt; const fr=Math.max(0,1-4*dt); F.vx*=fr; F.vz*=fr;   // ležíš po zrazení
    F.tilt+=(-Math.PI/2-F.tilt)*Math.min(1,dt*8); }
  else { const k=Math.min(1,dt*(F.air? 1.5 : 11)); F.vx+=(wx-F.vx)*k; F.vz+=(wz-F.vz)*k; F.tilt*=Math.max(0,1-dt*6); }
  // skok
  const jump=!!(keys['Space']||keys['KeyB']);
  if(jump && !F.jumpHeld && !F.air && F.downT<=0){ F.air=true; F.vy=4.4; F.cr=false; }
  F.jumpHeld=jump;
  // posun a zrážky
  let nx=car.x+F.vx*dt, nz=car.z+F.vz*dt;
  if(typeof waterPedBlocked==='function' && waterPedBlocked(nx,nz)){ nx=car.x; nz=car.z; F.vx=F.vz=0; }   // do hlbokej vody nie
  car.x=nx; car.z=nz; car.vx=F.vx; car.vz=F.vz;
  footCollide();
  F.vx=car.vx; F.vz=car.vz;
  // výška: terén alebo mostovka, pád z hrany, skok
  const gs=surfaceH(car.x,car.z,car.y,1.0), gy=gs.h; F.stair=!!(gs.pad && gs.pad.ft && gs.pad.ft(car.x,car.z)>gs.h+.005);
  if(F.air){ F.vy-=9.81*dt; car.y+=F.vy*dt; if(car.y<=gy){ car.y=gy; F.air=false; F.vy=0; } }
  else if(gy<car.y-.7){ F.air=true; F.vy=0; }
  else car.y=gy;
  // natočenie tela: pri mierení / streľbe za mieridlom, inak do smeru chôdze
  const sp=Math.hypot(F.vx,F.vz), aiming=F.aimHeld || F.aimT>0;
  if(F.downT<=0){ if(aiming) F.body+=angWrap(F.aim-F.body)*Math.min(1,dt*14);
    else if(sp>.4) F.body+=angWrap(Math.atan2(F.vz,F.vx)-F.body)*Math.min(1,dt*9);
    else if(F.wpn==='torch') F.body+=angWrap(F.aim-F.body)*Math.min(1,dt*7); }                                   // s baterkou sa v stoji otáča za pohľadom
  car.h=F.body;
  // streľba (podržanie = paľba 5 rán/s)
  F.punchT=Math.max(0,F.punchT-dt); F.wheelT-=dt; footPunchStep(dt);
  if((F.fire || keys['KeyJ']) && F.cd<=0 && F.downT<=0 && !F.carry && (!STP.in || (STP.fight && !FOOT_WPN[F.wpn].mag))){ if(FOOT_WPN[F.wpn].mag) footShoot(); else footPunch(); }      // v interiéri len päste, a aj tie iba v misii (STP.fight)
  if(FOOT_WPN[F.wpn].mag && F.ammo<=0 && F.reloadT<=0) footReload();
  F.zoomK+=((F.aimHeld?1:0)-F.zoomK)*Math.min(1,dt*10);
  car.vx=car.vz=0;   // chodci a polícia nevidia „rýchle auto“ – bežca nezrazí ani nepoľaká
}
function footCollide(){
  const F=FOOT;
  // budovy a stromy: rýchlosť zmenšená pod hranicu zlomenia (lampu ani strom pešo nezvalíš)
  const sp=Math.hypot(car.vx,car.vz), k=sp>3.5? 3.5/sp : 1;
  car.vx*=k; car.vz*=k; physBldCollide(FOOT_R); physTreeCollide(FOOT_R); car.vx/=k; car.vz/=k;
  // NPC vozidlá: postava je ľahká – auto ju odhodí, ona ho zastaví len dotykom
  const ph=CAR.phys, vx0=car.vx, vz0=car.vz; CAR.phys={ mass:.15 };
  try{ physNpcCollide(); mpCollide(); } finally { CAR.phys=ph; }
  const dv=Math.hypot(car.vx-vx0,car.vz-vz0);
  // zrazí ma len vozidlo, ktoré ma samo odhodí – vbehnúť do stojaceho je iba zastavenie
  if(dv>4.5 && (car.vx*(car.vx-vx0)+car.vz*(car.vz-vz0))/dv>3 && F.downT<=0){ F.downT=1.8; F.air=true; F.vy=Math.min(6,dv*.35); const s=Math.min(14,dv)/dv; car.vx=vx0+(car.vx-vx0)*s; car.vz=vz0+(car.vz-vz0)*s;
    showMsg('Zrazilo ťa auto',1200); look.shake=Math.max(look.shake||0,.6); }
  // zaparkované auto a opustené auto (po krádeži iného)
  footBoxPush(F.park,FOOT_R,1); if(F.left) footBoxPush(F.left,FOOT_R,1);
  rescueCollide(FOOT_R); if(STO.on || STO.home) stoCollide(FOOT_R);
  physBorder();
}

/* ---------- zvuk krokov ---------- */
// krátky šum podľa povrchu: tvrdý na ceste, dlažbe a moste, mäkký v tráve, čľupot vo vode (syntéza, bez nahrávky)
const FOOT_STEP={ buf:null, ctx:null, n:0 };
function footHard(x, z){
  if(Math.hypot(x-SQR.c.x,z-SQR.c.z)<46) return true; const R=nearestRoad(x,z), s=R && R.seg;
  return !!s && R.d<(s.hw||3)+2.4 && !(s.road && s.road.hw==='track') || stKerbAt(x,z,.3).h>0 || STP.in || !!surfaceH(x,z,car.y).seg;
}
// povrch pod nohami pre nahrávky krokov (city-sound.js): voda, tvrdý, poľná cesta, v zime sneh, inak tráva
function footGround(x, z){
  const wl=typeof waterLevelAt==='function'? waterLevelAt(x,z) : null; if(wl!==null && wl>car.y+.08) return 'voda'; if(footHard(x,z)) return 'tvrd';
  const R=nearestRoad(x,z), s=R && R.seg; return ZIM.on? 'sneh' : s && R.d<(s.hw||2)+.3? 'strk' : 'trava';
}
function footStepSound(run, land){
  FOOT_STEP.n++; if(!audio.ctx || audio.muted || czvStep(footGround(car.x,car.z),run,land)) return; const c=audio.ctx, t=c.currentTime, S=FOOT_STEP;
  if(!S.buf || S.ctx!==c){ const n=c.sampleRate*.2|0, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=Math.random()*2-1; S.buf=b; S.ctx=c; }
  const wl=typeof waterLevelAt==='function'? waterLevelAt(car.x,car.z) : null, wet=wl!==null && wl>car.y+.08, hard=!wet && footHard(car.x,car.z), k=(run? 1 : .6)*(.85+Math.random()*.3), T=wet? .17 : hard? .06 : .11;
  const s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); s.buffer=S.buf; s.loop=true; s.playbackRate.value=.85+Math.random()*.3;
  f.type=hard? 'bandpass' : 'lowpass'; f.frequency.value=(wet? 1500 : hard? 1250 : 620)*(.88+Math.random()*.24); f.Q.value=hard? .9 : .4;
  g.gain.setValueAtTime(.0008,t); g.gain.linearRampToValueAtTime((wet? .2 : hard? .25 : .17)*k,t+(hard? .004 : .02)); g.gain.exponentialRampToValueAtTime(.0008,t+T);
  s.connect(f); f.connect(g); g.connect(audio.master); s.start(t,Math.random()*.1); s.stop(t+T+.02); if(wet) return;
  const o=c.createOscillator(), og=c.createGain(); o.frequency.setValueAtTime(hard? 105 : 80,t); o.frequency.exponentialRampToValueAtTime(48,t+.06);   // dopad päty
  og.gain.setValueAtTime((hard? .12 : .09)*k,t); og.gain.exponentialRampToValueAtTime(.0008,t+.07); o.connect(og); og.connect(audio.master); o.start(t); o.stop(t+.09);
}

/* ---------- animácia postavy ---------- */
function footMesh(dt){
  const F=FOOT, A=F.A; if(!A) return; const sp=Math.hypot(F.vx,F.vz), up=F.downT<=0, aiming=F.aimHeld || F.aimT>0, fist=!FOOT_WPN[F.wpn].mag, torch=F.wpn==='torch' && !F.carry, d=angWrap(F.aim-F.body);
  A.x=car.x; A.z=car.z; A.h=F.body; A.y=car.y+ROAD_Y+.13*Math.abs(Math.sin(F.tilt)); A.tl=F.tilt; A.mode=sp>.28 && up && !F.air? 'walk' : 'idle'; A.sp=sp; A.cr=up && !F.air? F.crK : 0; A.rate= F.air? 13 : 10;
  const gunAim=!fist && aiming && up && !F.carry, guard=fist && aiming && up && !F.carry, pk=fist && up && F.punchT>0? Math.sin((1-F.punchT/.3)*Math.PI) : 0, O=A.over={};
  // pohľad: hlava sa díva tam, kam kamera (keď je kamera vzadu, pozerá pred seba)
  if(up){ const k=Math.abs(d)<1.9? 1 : 0; O.hy=-Math.max(-1.1,Math.min(1.1,d))*(aiming? 1 : .7)*k; O.hx=-F.pitch*(aiming? .6 : .3)*k; }
  if(F.air && up){ O.lL=.45; O.lR=-.75; O.kL=.85; O.kR=1.15; O.aL=-.5; O.aR=-.35; O.sL=.4; O.sR=-.4; O.eL=O.eR=-.6; O.lean=.12; }                                  // v skoku nohy pokrčené, ruky od tela
  else if(up && F.crK){ const k=F.crK; O.lean=.05+(F.carry? .12 : .36)*k; O.hx=(O.hx||0)-.28*k; }                                                                  // skrčený: panvu zníži ikStep, tu predklon a hlava hore
  else if(!up){ O.lL=.15; O.lR=-.1; O.kL=.1; O.kR=.5; O.aL=-.4; O.aR=.3; O.sL=.5; O.sR=-.6; }
  if(torch && up){ O.aR=-.42; O.sR=.02; O.eR=-1.05-Math.max(-.6,Math.min(.6,F.pitch)); } if(torch) F.P.lens.material.color.setHex(DN.N>.25? 0xfff3cf : 0x9aa0a4);      // predlaktie vodorovne, lúč ide tam, kam ruka
  if(guard){ O.aL=O.aR=-.65; O.sL=-.3; O.sR=.25; O.eL=O.eR=-1.75; A.rate=20; } A.fist=guard;
  // zbraň: smer podľa mieridla, spätný ráz ju nadvihne; obe ruky a vytočenie trupu dorieši ikHands
  A.aimK=(A.aimK||0)+((gunAim? 1 : 0)-(A.aimK||0))*(1-Math.exp(-dt*(gunAim? 20 : 9))); if(A.aimK<.01) A.aimK=0;
  if(gunAim){ const G=A.aim||(A.aim={}); G.d=Math.max(-1.2,Math.min(1.2,d)); G.p=F.pitch+F.recoil*(F.wpn==='smg'? .1 : .22); G.rec=F.recoil; G.two=F.wpn==='smg'? 'smg' : 'pistol'; }
  // úder: päsť letí naozaj k súperovi, trup sa za ňou vytočí
  const H=A.hand||(A.hand=[null,null]);
  for(const i of [0,1]){ const mine=pk>0 && (F.punchSide>0)===(i===1); if(mine){ const T=F.punchAt; let q=T? ikLocal(A,T.x,T.y,T.z) : [i? -.04 : .04,1.38,.82]; const l=Math.hypot(q[0],q[2])||1, m=Math.max(.4,Math.min(.8,l-.13))/l; if(T) q=[q[0]*m,q[1],q[2]*m]; H[i]={ x:q[0], y:q[1], z:q[2], k:pk, hit:1 }; } else if(H[i] && H[i].hit) H[i]=null; }
  // škatuľa: dlane po bokoch, pri zdvihnutí si ju pritiahne k telu
  if(F.carry){ F.carryT=Math.min(1,(F.carryT||0)+dt/.45); const e=F.carryT, u=e*e*(3-2*e); F.carry.position.set(0,.9+.12*u+(A.ik? A.ik.p : 0),.8-.38*u); } const cp=F.carry && F.carry.position;
  for(const i of [0,1]) if(!(H[i] && H[i].hit)) ikHold(A,i,cp? [i? -.185 : .185,cp.y-.05,cp.z] : null,dt,cp? 22 : 10,[i? -.8 : .8,-1,-.2]);
  if(F.air) F.vyL=F.vy; else if(F.vyL<0){ if(A.ik) A.ik.land=Math.min(.27,-F.vyL*.045); F.vyL=0; footStepSound(true,true); }                                              // dopad: nohy ostanú na zemi, telo sa zloží do kolien
  actStep(A,dt); const I=A.ik; if(I && I.td!==F.stepN){ F.stepN=I.td; if(sp>.9 && !F.air && up) footStepSound(sp>4.2); }                                            // zvuk presne pri dostúpení
  F.flashT-=dt; F.flash.visible=F.flashT>0;
}

/* ---------- kamera cez pravé rameno ---------- */
const _fcF=new THREE.Vector3(), _fcC=new THREE.Vector3();
function footCamera(dt){
  const F=FOOT, a=F.aim, p=F.pitch, cp=Math.cos(p);
  _fcF.set(Math.cos(a)*cp, Math.sin(p), Math.sin(a)*cp);
  const rx=-Math.sin(a), rz=Math.cos(a);                                       // vpravo od smeru mierenia
  // bez mierenia (z = 0) kamera za hráčom nad hlavou, s pravým tlačidlom (z → 1) cez pravé rameno
  const z=F.zoomK, dist=(3.8-1.55*z)*look.zoom, side=.8*z;
  const hx=car.x+rx*side, hy=car.y+ROAD_Y+1.62+(STP.in? .38 : .75)*(1-z)-(F.downT>0? 1 : 0)-.55*(F.crK||0), hz=car.z+rz*side;   // otočný bod: nad hlavou → pri hlave
  // kamera sa nezaborí do steny: skráti sa po prvú prekážku
  let L=dist;
  for(let i=1;i<=8;i++){ const t=dist*i/8; if(l39GunHitAt(hx-_fcF.x*t, hy-_fcF.y*t, hz-_fcF.z*t)){ L=Math.max(.4,t-.35); break; } }
  _fcC.set(hx-_fcF.x*L, hy-_fcF.y*L, hz-_fcF.z*L);
  _fcC.y=Math.max(_fcC.y, groundH(_fcC.x,_fcC.z)+.35); stpCamClamp(_fcC);
  camera.up.set(0,1,0); camera.position.copy(_fcC);
  if(look.shake>0){ const s=look.shake*.25; camera.position.x+=(Math.random()-.5)*s; camera.position.y+=(Math.random()-.5)*s; camera.position.z+=(Math.random()-.5)*s; look.shake=Math.max(0,look.shake-dt*1.8); }
  camera.lookAt(camera.position.x+_fcF.x, camera.position.y+_fcF.y, camera.position.z+_fcF.z);
  const fov=62-20*z; if(Math.abs(camera.fov-fov)>.05){ camera.fov+=(fov-camera.fov)*Math.min(1,dt*10); camera.updateProjectionMatrix(); }
  camPos.copy(_fcC);
  // slnko (tiene) sleduje postavu, trochu pred kamerou
  const shx=car.x+Math.cos(a)*15, shz=car.z+Math.sin(a)*15, cy=car.y;
  sun.position.set(shx+DN.off.x,cy+DN.off.y,shz+DN.off.z); sun.target.position.set(shx,cy,shz);
  const el=document.getElementById('footAim'); if(el) el.classList.toggle('hit', F.hitT>0);
  const aimOn=F.aimHeld || IS_TOUCH; if(F.aimOn!==aimOn){ F.aimOn=aimOn; document.body.classList.toggle('footAimOn',aimOn); }   // zameriavač len pri pravom tlačidle (na dotyk vždy)
}
// v noci reflektor auta slúži ako baterka (počet svetiel v scéne sa nemení – daynight.js); svieti, len keď ju má hráč v ruke. Vráti, či svieti
const _flP=new THREE.Vector3();
function footLamp(L){
  const F=FOOT; if(F.wpn!=='torch' || F.carry || F.downT>0 || STP.in || !F.P) return false;
  const a=F.body, p=F.pitch, cp=Math.cos(p); F.P.lens.getWorldPosition(_flP); L.position.set(_flP.x+Math.cos(a)*.12,_flP.y,_flP.z+Math.sin(a)*.12);
  L.target.position.set(_flP.x+Math.cos(a)*cp*40,_flP.y+Math.sin(p)*40-2,_flP.z+Math.sin(a)*cp*40); L.target.updateMatrixWorld(); return true;
}

/* ---------- streľba: okamžitý zásah po lúči z kamery (stredom zameriavača) ---------- */
const _fsD=new THREE.Vector3(), _fsA=new THREE.Vector3(), _fsB=new THREE.Vector3(), _fsH=new THREE.Vector3(), _fsM=new THREE.Vector3();
function footShoot(){
  const F=FOOT;
  if(F.reloadT>0) return;
  if(F.ammo<=0){ footReload(); return; }
  const W=FOOT_WPN[F.wpn];
  F.ammo--; F.cd=W.cd/prvFoot(); F.aimT=1.6; F.recoil=1; F.flashT=.05; footAmmoHud();
  const fs=.7+Math.random()*.5; F.flash.scale.set(fs,fs,1);
  footShotSound(W); prdShot();      // streľba privolá hliadku (police-radio.js)
  // pri mierení presnejšie, v behu horšie
  camera.getWorldDirection(_fsD);
  const spr=(F.aimHeld? W.sprAim : W.spr)+Math.min(.03,Math.hypot(F.vx,F.vz)*.004);
  _fsD.x+=(Math.random()-.5)*spr; _fsD.y+=(Math.random()-.5)*spr; _fsD.z+=(Math.random()-.5)*spr; _fsD.normalize();
  const O=camera.position, MAX=320;
  const t0=Math.max(0,(car.x-O.x)*_fsD.x+(car.y+1.4-O.y)*_fsD.y+(car.z-O.z)*_fsD.z);   // nič medzi kamerou a hráčom
  // svet: zem, budovy, veže (krok 0,8 m, potom spresnenie)
  let tW=MAX, wk=null;
  for(let t=t0+.4;t<MAX;t+=.8){ const h=l39GunHitAt(O.x+_fsD.x*t,O.y+_fsD.y*t,O.z+_fsD.z*t); if(!h) continue;
    let lo=t-.8, hi=t; for(let i=0;i<6;i++){ const m=(lo+hi)/2; if(l39GunHitAt(O.x+_fsD.x*m,O.y+_fsD.y*m,O.z+_fsD.z*m)) hi=m; else lo=m; }
    tW=hi; wk=h.kind; break; }
  _fsA.copy(O).addScaledVector(_fsD,t0); _fsB.copy(O).addScaledVector(_fsD,tW);
  let best=1.01, hit=wk? { kind:wk } : null;
  // vozidlá (NPC autá, autobusy, kamióny, vlaky, stroje, polícia)
  const VB=jetVehBoxes();
  if(typeof farmBodies==='function' && FARM.ok) for(const b of farmBodies()) VB.push({ kind:'farm', o:b.V, x:b.x, z:b.z, y:b.y, h:b.h, hl:b.hl, hw:b.hw, ht:b.V.isCombine? 4.2 : 3 });
  if(typeof POLICE!=='undefined' && POLICE.on) for(const U of POLICE.units.concat(POLICE.left)) VB.push({ kind:'police', o:U, x:U.x, z:U.z, y:U.y, h:U.h, hl:U.bvp? 3.4 : 2.1, hw:U.bvp? 1.6 : .85, ht:U.bvp? 2.3 : 1.5 });
  for(const D of [F.park, F.left]) if(D) VB.push({ kind:'own', o:D, x:D.x, z:D.z, y:D.y, h:D.h, hl:D.hl, hw:D.hw, ht:1.4 });   // vlastné zaparkované / opustené auto – len zásah
  for(const b of VB){ const t=l39GunSegBox(_fsA,_fsB,b.x,b.z,b.h,b.hl+.1,b.hw+.1,b.y,b.ht); if(t>=0 && t<best){ best=t; hit={ kind:'veh', V:b }; } }
  // pneumatiky (guľa okolo kolesa): vyhrajú aj tesne za plechom karosérie, ktorý koleso v podbehu zakrýva
  { const W=footTireHit(_fsA,_fsB,best); if(W){ best=W.t; hit={ kind:'tire', W }; } }
  // ľudia (zvislý valec): chodci, cestujúci na stanici, cyklisti, protestujúci
  const dx=_fsB.x-_fsA.x, dz=_fsB.z-_fsA.z, dy=_fsB.y-_fsA.y, dl2=dx*dx+dz*dz||1e-9;
  for(const H of footHumans()){
    const t=Math.max(0,Math.min(1,((H.x-_fsA.x)*dx+(H.z-_fsA.z)*dz)/dl2)); if(t>=best) continue;
    const cx=_fsA.x+dx*t-H.x, cz=_fsA.z+dz*t-H.z; if(cx*cx+cz*cz>.36*.36) continue;
    const y=_fsA.y+dy*t; if(y<H.y-.05 || y>H.y+H.ht) continue;
    best=t; hit={ kind:'ped', H }; }
  for(const T of ARMS.targets){ if(T.off || T.side==='friend') continue; const t=l39GunSegBox(_fsA,_fsB,T.x,T.z,T.h||0,(T.hl||.4)+.04,(T.hw||.4)+.04,T.y,T.ht||1.8); if(t>=0 && t<best){ best=t; hit={ kind:'tg', T }; } }   // ciele misií (arms.js)
  { const Q=fuelShotSeg(_fsA,_fsB); if(Q && Q.t<best){ best=Q.t; hit={ kind:'pump', P:Q.P }; } }   // tankovací stojan (fuel.js)
  if(best<=1) _fsH.lerpVectors(_fsA,_fsB,best); else _fsH.copy(_fsB);
  // stopovka z ústia hlavne do miesta zásahu
  (F.muzO || (F.wpn==='smg'? F.P.muzS : F.P.muz)).getWorldPosition(_fsM);   // muzO: zbraň v ruke jazdca na BMX (bmx.js)
  const A=F.tr.geometry.attributes.position.array; A[0]=_fsM.x; A[1]=_fsM.y; A[2]=_fsM.z; A[3]=_fsH.x; A[4]=_fsH.y; A[5]=_fsH.z;
  F.tr.geometry.attributes.position.needsUpdate=true; F.tr.visible=true; F.trT=.045; mpsFoot(F.wpn,_fsM,_fsH);
  footPanic(car.x,car.z,32);                                                   // výstrel vystraší ľudí naokolo
  if(!hit){ slvFoot(_fsM,_fsD); return; }
  if(hit.kind==='tg'){ F.hitT=.18; hit.T.hit(1,_fsH.clone(),_fsD.clone(),{ own:'player' }); footImpact(_fsH,_fsD,0x7a1612); return; }
  if(hit.kind==='ped'){ footHitHuman(hit.H,_fsD,1); footImpact(_fsH,_fsD,0x7a1612); F.hitT=.18; return; }
  footImpact(_fsH,_fsD, hit.kind==='veh'? 0x3d3a38 : hit.kind==='ground'? 0x8d806c : 0x9a9690);
  if(hit.kind==='veh'){ F.hitT=.12; footHitVeh(hit.V,_fsH); }
  if(hit.kind==='pump'){ F.hitT=.18; fuelIgnite(hit.P); }
  if(hit.kind==='tire'){ F.hitT=.12; footTirePop(hit.W); }
}
/* ---------- prestrelenie pneumatík: NPC autá (C.flat), vlastné zaparkované a opustené auto ---------- */
const _ftC=new THREE.Vector3();
// kolesá áut v okolí: stred, polomer a čo sa stane pri prestrelení
function footTires(){
  const L=[], add=(x,z,h,y,W,pop)=>{ const ch=Math.cos(h), sh=Math.sin(h);
    for(let i=0;i<4;i++){ const lx= i%2? -W.wx : W.wx, lz= i<2? W.wz[0] : W.wz[1];
      L.push({ x:x+ch*lz+sh*lx, y:y+W.wr, z:z+sh*lz-ch*lx, r:W.wr*1.12, i, pop }); } };
  if(TRAFFIC.ok) for(const C of TRAFFIC.cars) if(C.active && Math.hypot(C.x-car.x,C.z-car.z)<330) add(C.x,C.z,C.h,C.y,footNpcWheels(C),i=>footFlatNpc(C,i));
  const F=FOOT;
  for(const D of [F.park, F.left]) if(D && D.wx) add(D.x,D.z,D.h,D.y+ROAD_Y,D,i=>footFlatOwn(D,i));
  return L;
}
// prvý zásah gule kolesa na úsečke A→B (podiel 0…1); tolerancia ~0,35 m za prvým zásahom karosérie
function footTireHit(A,B,best){
  const dx=B.x-A.x, dy=B.y-A.y, dz=B.z-A.z, a=dx*dx+dy*dy+dz*dz; if(a<1e-6) return null;
  const tol=.35/Math.sqrt(a); let W=null, bt=Math.min(1,best+tol);
  for(const T of footTires()){
    const fx=A.x-T.x, fy=A.y-T.y, fz=A.z-T.z, b=2*(fx*dx+fy*dy+fz*dz), c=fx*fx+fy*fy+fz*fz-T.r*T.r, D=b*b-4*a*c;
    if(D<0) continue; const t=(-b-Math.sqrt(D))/(2*a); if(t>=0 && t<bt){ bt=t; W=T; } }
  if(W) W.t=bt;
  return W;
}
function footTirePop(W){
  if(!W.pop(W.i)) return;                                                    // už bola prestrelená
  if(typeof heliTirePopSound==='function') heliTirePopSound();
  showMsg('Prestrelená pneumatika ('+['ľavá predná','pravá predná','ľavá zadná','pravá zadná'][W.i]+')',1300);
}
function footFlatNpc(C,i){
  if(!C.flat) C.flat=[0,0,0,0]; if(C.flat[i]) return false;
  C.flat[i]=1; C.shockT=Math.max(C.shockT||0,1.5);                              // vodič zľakne a pribrzdí; potom ide pomaly (traffic.js)
  return true;
}
// vlastné auto: defekt do car.flat (zaparkované = aktuálne vozidlo) alebo do záznamu opusteného; roh modelu klesne hneď
function footFlatOwn(D,i){
  const F=FOOT, arr= D===F.park? (car.flat||(car.flat=[0,0,0,0])) : D.flat;
  if(!arr || arr[i]) return false; arr[i]=1; footFlatPose(D,arr); return true;
}
// náklon stojaceho modelu podľa defektov pribudnutých od chvíle, keď zastal (rovnaké vzorce ako updateCarMesh)
function footFlatPose(D,arr){
  if(!D.g || D.rx0===undefined) return;
  const d=[0,1,2,3].map(k=>-(arr[k]-(D.flat0? D.flat0[k] : 0))*.11);
  D.g.rotation.x=D.rx0-Math.atan2((d[0]+d[1]-d[2]-d[3])/2, D.wz[0]-D.wz[1]);
  D.g.rotation.z=D.rz0+Math.atan2((d[0]+d[2]-d[1]-d[3])/2, 2*D.wx);
  D.g.position.y=D.y0+(d[0]+d[1]+d[2]+d[3])/4;
}
// všetci ľudia, ktorí sa dajú zasiahnuť: poloha, spodok (y) a výška postavy, čo urobí zásah (dir = smer strely / tlaku, k = sila: strela 1, výbuch 3)
function footHumans(){
  const L=[]; rescueHumans(L); copHumans(L);                                                  // policajti pešo (police-cops.js)
  const gy=p=>(p.gy===undefined? groundH(p.x,p.z) : p.gy)+ROAD_Y+p.y;
  for(const p of PEDS) if(p.active && p.st!=='fly' && p.st!=='down')
    L.push({ x:p.x, z:p.z, y:gy(p), ht:1.85*(p.sc||1), who:'chodec', hit:(d,k)=>footKnockPed(p,d,k) });
  if(typeof PAX!=='undefined') for(const p of PAX.list) if(p.active && !p.pending && p.st!=='fly' && p.st!=='down')   // cestujúci na stanici (trains.js)
    L.push({ x:p.x, z:p.z, y:gy(p), ht:1.85*(p.sc||1), who:'cestujúci', hit:(d,k)=>{ p.T=null; p.then=null; footKnockPed(p,d,k); } });
  if(typeof CYCLISTS!=='undefined') for(const c of CYCLISTS) if(c.r && !c.fall && c.mesh.visible)                   // cyklisti (cyclists.js)
    L.push({ x:c.x, z:c.z, y:c.y, ht:1.95, who:'cyklista', hit:(d,k)=>{ c.P.shot=k>=1; const v=5*k; cycKnock(c, v, { vx:d.x*v, vz:d.z*v, x:c.x-d.x, z:c.z-d.z }); } });
  if(typeof PROTEST!=='undefined') for(const p of PROTEST) if(p.st==='stand' || p.st==='walk')                       // dav na námestí, pred Deska barom, Kľačany (landmarks.js)
    L.push({ x:p.x, z:p.z, y:p.gy+p.y, ht:1.8, who:p.who||'protestujúci', hit:(d,k)=>{ p.shot=k>=1;   // päsťou zbitý vstane, zastrelený leží
      Object.assign(p,{ st:'fly', vx:d.x*2*k, vz:d.z*2*k, vy:1.5*k, y:.05, spin:rnd(-1,1)*k });
      say(p, pick(Math.random()<.5? (p.sayList||PROTEST_SAY) : SAY.sk.hit)); } });
  return L;
}
// chodec / cestujúci: odletí a ostane ležať (shot – peds.js, trains.js)
function footKnockPed(p,dir,k){
  p.shot=k>=1;   // päsťou (k < 1) zbitý chodec vstane a utečie
  Object.assign(p,{ st:'fly', vx:dir.x*2.2*k, vz:dir.z*2.2*k, vy:1.6*k, y:Math.max(p.y,.05), spin:rnd(-1.5,1.5)*k, h:Math.atan2(-dir.z,-dir.x) });
  say(p, pick(SAY[p.lang||'sk'].hit));
  if(p.shot && p.k<PED_N) rescueCall('med',p);   // k postrelenému chodcovi príde sanitka (rescue.js)
}
function footHitHuman(H,dir,k){
  H.hit(dir,k); addHit(k<1? 'fist' : 'shot',(k<1? 'Zbitý ' : 'Zasiahnutý ')+H.who);
}
function footHitVeh(b,at){
  if(b.o && b.o.sto){ stoCarHit(b.o,1,at); return; }                          // auto misie má vlastnú výdrž (story.js)
  if(b.o && b.o.bvp) return;                                                  // BVP v naháňačke je pancierované (wanted.js)
  const hp=FOOT_VEH_HP[b.kind]; if(!hp) return;                              // vlak pištoľ nezničí
  const key=b.kind==='farm'? b.o : b.o, n=(FOOT.hits.get(key)||0)+1; FOOT.hits.set(key,n);
  if(n<hp) return;
  FOOT.hits.delete(key); wantCrime(b.kind==='police'? 4 : 2); rescueShot(b);                                        // ostane horiaci vrak (rescue.js)
  if(b.kind==='farm'){ if(!farmWreckNear(b.x,b.z)) return; }
  else if(b.kind==='police'){ if(!footPoliceWreck(b.o)) return; }
  else if(b.kind==='rescue') rescueDestroy(b.o);
  else jetDestroy(b);
  _fsM.set(b.x,b.y+1,b.z); footBoom(_fsM);
  showMsg(JET_WRECK_MSG[b.kind]||'Zásah',1300);
}
// výbuch vozidla: zrazí chodcov naokolo, blízko hráča ho zhodí na zem
function footBoom(at){
  const p=new THREE.Vector3().copy(at);
  let B=FOOT.booms.find(b=>!b.g.visible); if(!B){ B=jetMakeBoom(); FOOT.booms.push(B); }
  jetBoomStart(B,p,.8);
  const dP=Math.hypot(p.x-car.x,p.z-car.z);
  jetSfx('boom', Math.max(.25,1-dP/400));
  look.shake=Math.max(look.shake||0, Math.max(0,1-dP/40));
  for(const H of footHumans()){ const dx=H.x-p.x, dz=H.z-p.z, d=Math.hypot(dx,dz); if(d>7) continue;
    _fsM.set(d>.1? dx/d : 1, 0, d>.1? dz/d : 0); footHitHuman(H,_fsM,3); }
  if(dP<6 && FOOT.on && FOOT.downT<=0){ const u=dP>.1? 1/dP : 0; FOOT.downT=2; FOOT.air=true; FOOT.vy=4.5; FOOT.vx=(car.x-p.x)*u*7; FOOT.vz=(car.z-p.z)*u*7; }
}
function footPanic(x,z,R){
  let talk=false;
  for(const p of PEDS){ if(!p.active || p.st==='fly' || p.st==='down' || p.st==='getup' || p.st==='run') continue;
    const dx=p.x-x, dz=p.z-z, d=Math.hypot(dx,dz); if(d>R || d<.1) continue;
    startRun(p, dx/d, dz/d, rnd(4.2,5.6), rnd(2,4));
    if(!talk && Math.random()<.3){ say(p, pick(SAY[p.lang].dodge)); talk=true; } }
}
function footImpact(p,dir,col){
  const F=FOOT, E=F.fx[F.fi]; F.fi=(F.fi+1)%F.fx.length;
  E.t=0; E.S.position.copy(p).addScaledVector(dir,-.15); E.D.position.copy(E.S.position);
  E.S.visible=E.D.visible=true; E.D.material.color.setHex(col); slvHit(p);
}
// efekty bežia aj po nastúpení (dohasnú stopovka, prach a výbuchy)
function footFx(dt){
  footLeftTick();
  const F=FOOT; for(const B of F.booms) jetBoomStep(B,dt);   // výbuchy aj vtedy, keď hráč ešte nikdy nevystúpil (BVP, vrtuľník)
  if(!F.g) return;
  if(F.tr.visible){ F.trT-=dt; if(F.trT<=0) F.tr.visible=false; }
  for(const E of F.fx){ if(E.t>=1.2) continue; E.t+=dt; const t=E.t;
    E.S.visible=t<.08; if(E.S.visible){ const s=.5+t*8; E.S.scale.set(s,s,1); E.S.material.opacity=1-t/.08; }
    if(t>=1.2){ E.D.visible=false; continue; } const s=.4+t*1.4; E.D.scale.set(s,s,1); E.D.material.opacity=.7*(1-t/1.2); E.D.position.y+=dt*.5; }
}

/* ---------- zvuk výstrelu (vypočíta sa raz) ---------- */
function footShotSound(W){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx;
  if(!FOOT.snd){ const sr=c.sampleRate, n=sr*.6|0, b=c.createBuffer(1,n,sr), d=b.getChannelData(0); let lp=0, lp2=0;
    for(let i=0;i<n;i++){ const t=i/sr, w=Math.random()*2-1; lp=lp*.5+w*.5; lp2=lp2*.97+w*.03;
      d[i]=lp*Math.exp(-t/.03)*Math.min(1,t/.0006)*1.5 + Math.sin(2*Math.PI*110*t*Math.exp(-t*4))*Math.exp(-t/.045)*.9 + lp2*Math.exp(-t/.22)*1.6; }   // prask, úder, dozvuk medzi domami
    FOOT.snd=b; }
  const s=c.createBufferSource(); s.buffer=FOOT.snd; s.playbackRate.value=(W? W.rate : 1)*(.93+Math.random()*.14);   // samopal: vyšší a tichší prask
  const g=c.createGain(); g.gain.value=W? W.vol : .65; s.connect(g); g.connect(audio.master); s.start();
}
function footClick(){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, t=c.currentTime;
  for(const k of [0,.55]){ const o=c.createOscillator(), g=c.createGain(); o.type='square'; o.frequency.value=k? 900 : 1500;
    g.gain.setValueAtTime(.12,t+k); g.gain.exponentialRampToValueAtTime(.001,t+k+.04); o.connect(g); g.connect(audio.master); o.start(t+k); o.stop(t+k+.05); }
}

/* ---------- nastupovanie do cudzích áut (NPC premávka: Felicia, Hummer, Phantom) ----------
   Ukradnuté auto sa stáva hráčovým vozidlom pod kľúčom CAR_MODELS.jack: súprava (kit) sa postaví priamo z modelu
   NPC auta (C.g, kolesá, koncové svetlá), takže lak aj model ostanú. NPC auto má C.jacked – premávka ho nepoužije
   (trafficPickFree), kým sa neuvoľní. Doterajšie auto ostane stáť ako FOOT.left (jedno; staršie sa uvoľní). */
// vzdialenosť postavy od obdĺžnika auta (0 = vnútri)
function footBoxDist(B){
  const dx=car.x-B.x, dz=car.z-B.z, fx=Math.cos(B.h), fz=Math.sin(B.h);
  return Math.hypot(Math.max(0,Math.abs(dx*fx+dz*fz)-B.hl), Math.max(0,Math.abs(-dx*fz+dz*fx)-B.hw));
}
// kruh (car.x, car.z, polomer R) von z obdĺžnika B; bounce = koľko normálovej rýchlosti sa odrazí
function footBoxPush(B,R,bounce){
  if(!B || Math.abs(car.y-B.y)>1.8) return;
  const fx=Math.cos(B.h), fz=Math.sin(B.h), dx=car.x-B.x, dz=car.z-B.z;
  if(dx*dx+dz*dz>(B.hl+R+2)**2) return;
  const lx=dx*fx+dz*fz, ly=-dx*fz+dz*fx, cx=Math.max(-B.hl,Math.min(B.hl,lx)), cy=Math.max(-B.hw,Math.min(B.hw,ly));
  let ex=lx-cx, ey=ly-cy, d=Math.hypot(ex,ey);
  if(d>=R) return;
  if(d<1e-6){ const px=B.hl-Math.abs(lx), py=B.hw-Math.abs(ly); if(px<py){ ex=Math.sign(lx)||1; ey=0; d=-px; } else { ex=0; ey=Math.sign(ly)||1; d=-py; } }
  else { ex/=d; ey/=d; }
  const push=R-d, wx=ex*fx-ey*fz, wz=ex*fz+ey*fx; car.x+=wx*push; car.z+=wz*push;
  const vn=car.vx*wx+car.vz*wz; if(vn<0){ const k=FOOT.on? 1+bounce*.3 : physWallK(vn); car.vx-=vn*k*wx; car.vz-=vn*k*wz; if(-vn>4 && !FOOT.on) thud(Math.min(1,-vn/15));
    if(!FOOT.on && !B.M){ const K=!B.g && B.key && CAR_MODELS[B.key] && CAR_MODELS[B.key].kit; dmgBody(B,B.g||(K && K.group),cx,cy,wx,wz,-vn*.6,B.y); } }      // opustené auto, záchranári, vozidlo misie; vrak (B.M) už nie
}
// za jazdy: opustené auto je prekážka (volá main.js cez physStaticCollide – kruhy vozidla)
function footLeftCollide(R){ if(FOOT.left) footBoxPush(FOOT.left,R,1.2); }
// E pešo: najbližšie auto do 2,2 m – vlastné zaparkované, opustené alebo NPC (to musí stáť alebo ísť pomaly)
function footBoard(){
  const F=FOOT, no=stoNoCars(); let best=null, bd=2.2, lk=false;
  const dP=footBoxDist(F.park); if(dP<bd){ bd=dP; best={ own:true }; }
  if(F.left){ const d=footBoxDist(F.left); if(d<bd){ bd=d; best={ left:true }; } }
  if(TRAFFIC.ok) for(const C of TRAFFIC.cars){
    if(!C.active || C.rival || C.jacked || Math.hypot(C.x-car.x,C.z-car.z)>12) continue;
    const d=footBoxDist({ x:C.x, z:C.z, h:C.h, hl:C.hl, hw:C.hw||TRAFFIC_HW }); if(d<bd) if(no) lk=true; else { bd=d; best={ C }; } }
  { const V=vehBoardFind(bd); if(V) return vehBoardTake(V); }   // autobus, kamión, traktor, BMX cyklistu, vrtuľník, vlak… (vehicles.js)
  if(!best){ const P=F.park; if(lk && !VEH.lock) VEH.lock=STO_NOCAR; if(VEH.lock){ showMsg(''+VEH.lock,2000); return false; }
    showMsg(Math.abs(P.x)>5e4? 'Nablízku nie je žiadne vozidlo – choď bližšie k autu a stlač '+(IS_TOUCH? '' : 'E') : 'Tvoje auto je '+Math.round(Math.hypot(car.x-P.x,car.z-P.z))+' m odtiaľto – choď k nemu alebo k inému autu a stlač '+(IS_TOUCH? '' : 'E'),2400); return false; }
  if(best.own) return footEnter(false,true);
  if(best.C && Math.abs(best.C.v||0)>4 && !best.C.kn){ showMsg('Auto ide príliš rýchlo – postav sa pred neho, zastaví',1800); return false; }
  return footSwapInto(best.C? { C:best.C } : F.left);
}
function footSwapInto(T){
  const F=FOOT, C=T.C||null, src=C? { x:C.x, z:C.z, h:C.h, y:C.y } : T;
  const old=Object.assign({}, F.park, { key:carKey, C:F.parkC||null, g:carGroup, extra:CAR.extra, flat:(car.flat||[0,0,0,0]).slice() });
  const prev=F.left; F.left=null;
  if(prev && prev!==T) footLeftDrop(prev);
  footEnter(true,false);
  F.swap=true;
  try{
    if(T.C || C){ const J=C||T.C;
      if(C){ if(C.park) C.home={ x:C.x, z:C.z, h:C.h, y:C.y }; C.jacked=true; C.active=false; C.kn=null; C.pts=null; C.v=0; }
      if(J.pkd && !J.det) J.base=pkdTake(J);                                 // z parkoviska: plný model (parked.js)
      CAR_MODELS.jack=footJackModel(J); useCar('jack',true); F.parkC=J;
      car.flat=((C? J.flat : T.flat)||[0,0,0,0]).slice(); }                    // defekty ostávajú s autom
    else { useCar(T.key,true); F.parkC=null; F.ownKey=T.key; car.flat=(T.flat||[0,0,0,0]).slice(); }
  } finally { F.swap=false; }
  old.g.visible=true; if(old.extra) for(const o of old.extra) o.visible=true;   // doterajšie auto ostane stáť
  F.left=old;
  car.x=src.x; car.z=src.z; car.h=src.h; car.y=src.y; car.vx=car.vz=0; car.steer=0;
  camPos.set(car.x-Math.cos(car.h)*12.5, car.y+6.2, car.z-Math.sin(car.h)*12.5);
  showMsg(C? 'Ukradol si auto – '+CAR_MODELS.jack.name : ''+(CAR_MODELS[carKey]? CAR_MODELS[carKey].name : 'Späť v aute'),1800);
  if(C && C.phantom && typeof phantomHit==='function') phantomHit();   // Phantom stráži polícia – krádež spustí naháňačku
  return true;
}
// jazdné vlastnosti ukradnutého auta: Felicia ako hrateľná, Hummer a Phantom sú herné odhady
function footJackModel(C){
  const base= C.pkd? C.base : C.hummer? { name:'Hummer H2', label:'Hummer H2', maxSpeed:44, power:4.4, nitro:4, mass:2, rpmMax:5200, engine:'v8', info:'6.0 V8 (herný odhad)' }
            : C.phantom? { name:'Rolls-Royce Phantom', label:'Phantom', maxSpeed:66, power:5.6, nitro:5, mass:2.6, rpmMax:5600, engine:'v12', info:'6.75 V12 (herný odhad)' }
            : CAR_MODELS.felicia;
  const M=Object.assign({}, base, { npc:true, kit:footJackKit(C) }); delete M.kitFn;
  return M;
}
// súprava pre useCar priamo z modelu NPC auta (skupina, karoséria, kolesá, koncové svetlá)
// rozostup kolies NPC auta z uzlov kolies (priamo pod skupinou modelu), uložený v C.wl
function footNpcWheels(C){
  if(C.wl) return C.wl;
  const g=C.g, zs=[]; let wx=0;
  for(const w of C.wheels){ let n=w; while(n.parent && n.parent!==g) n=n.parent; zs.push(n.position.z); wx=Math.max(wx,Math.abs(n.position.x)); }
  return C.wl={ wx:wx||.75, wz:zs.length? [Math.max(...zs), Math.min(...zs)] : [1.3,-1.3], wr:C.wr||.3 };
}
function footJackKit(C){
  const g=C.g, W=footNpcWheels(C), wx=W.wx, wz=W.wz;
  const tail=C.tail;
  const lights=brake=>{ if(!tail) return; const on=bigNightOn(), k=brake+on; if(lights.last===k) return; lights.last=k; tail.emissiveIntensity=brake? 2.2 : .12+on*.8; };
  return { group:g, body:C.body||g.children[0], wheels:C.wheels, steer:C.steer, flame:null, modelFlame:null, pops:null, lights,
           wr:C.wr||.3, wx, wz, hl:C.hl, hw:C.hw||TRAFFIC_HW };
}
// NPC auto späť do premávky (zaparkovaný Hummer na svoje miesto pred Deska barom)
function footJackRelease(C){
  if(C.pkd){ pkdFreed(C); return; }
  C.flat=null; C.jacked=false; C.kn=null; C.pts=null; C.v=0;
  if(C.park && C.home){ Object.assign(C, C.home); C.active=true; C.g.position.set(C.x,C.y,C.z); C.g.rotation.set(0,Math.PI/2-C.h,0); C.g.visible=true; }
  else trafficDespawn(C);
}
function footLeftDrop(L){
  if(L.C) footJackRelease(L.C);
  else if(L.g!==carGroup){ L.g.visible=false; if(L.extra) for(const o of L.extra) o.visible=false; }
}
function footLeftClear(){ if(FOOT.left){ footLeftDrop(FOOT.left); FOOT.left=null; } }
// useCar (cars.js): výber vozidla v menu uvoľní ukradnuté auto
function footUseCarHook(key){
  const F=FOOT; if(F.swap) return;
  if(carKey==='jack' && F.parkC && key!=='jack'){ const C=F.parkC; F.parkC=null; footJackRelease(C); }
  if(F.left && !F.left.C && F.left.key===key) F.left=null;                  // V prepol práve na opustené auto
  if(key!=='jack') F.ownKey=key;
}
// návrat do menu: späť vlastné auto (ukradnuté sa vráti do premávky), opustené zmizne
function footMenuReset(){
  const F=FOOT; footLeftClear();
  if(carKey==='jack'){ const C=F.parkC; F.parkC=null; F.swap=true;
    try{ useCar(F.ownKey && CAR_MODELS[F.ownKey]? F.ownKey : 'p307', true); } finally { F.swap=false; }
    if(C) footJackRelease(C); }
}
// ukradnuté auto ďaleko za hráčom sa vráti do premávky (uvoľní miesto)
function footLeftTick(){
  const L=FOOT.left; if(L && L.C && Math.hypot(L.x-car.x,L.z-car.z)>400){ footJackRelease(L.C); FOOT.left=null; }
}

// pád zasiahnutého cestujúceho na stanici (trains.js – updatePax): odletí, padne a leží
function footRagStep(p,dt){
  const nx=p.x+p.vx*dt, nz=p.z+p.vz*dt;
  if(inBuilding(nx,nz)){ p.vx*=-.3; p.vz*=-.3; } else { p.x=nx; p.z=nz; }
  if(p.st==='fly'){ p.h+=p.spin*dt; p.tilt+=(-Math.PI/2-p.tilt)*Math.min(1,dt*7); if(p.y<=0 && p.vy<=0){ p.st='down'; p.vx*=.4; p.vz*=.4; } }
  else { const fr=Math.max(0,1-5*dt); p.vx*=fr; p.vz*=fr; p.tilt+=(-Math.PI/2-p.tilt)*Math.min(1,dt*10); }
  if(p.y>0 || p.vy>0){ p.vy-=9.8*dt; p.y+=p.vy*dt; if(p.y<0){ p.y=0; p.vy=0; } }
  p.sw*=Math.max(0,1-dt*8); p.armS+=((p.st==='fly'? 1.25 : 1.25)-p.armS)*Math.min(1,dt*8);
}

/* ---------- výber zbrane a päste ---------- */
// viditeľný model zbrane v ruke a záblesk na jej ústí
function footWeaponModel(){
  const F=FOOT, P=F.P; if(!P) return;
  P.gun.visible=F.wpn==='pistol'; P.smg.visible=F.wpn==='smg'; P.torch.visible=F.wpn==='torch';
  if(F.wpn==='smg'){ P.smg.add(F.flash); F.flash.position.set(0,-.47,.05); }
  else { P.gun.add(F.flash); F.flash.position.set(0,-.26,.02); }
  F.flash.visible=false;
}
// dir: +1 / −1 (koliesko, Q), alebo priamo kľúč zbrane (1–4)
function footWeapon(dir){
  const F=FOOT; if(!F.on && !bmxOn()) return;                                 // na BMX sa strieľa tiež (bmx.js)
  const L=FOOT_WPN_ORDER.filter(footHas), i=L.indexOf(F.wpn), key= typeof dir==='string'? dir : L[(i+dir+L.length)%L.length], W=FOOT_WPN[key];
  if(!footHas(key)){ showMsg(W.name+' – zatiaľ nemáš',1000); return; } if(key===F.wpn) return;
  footWpnSet(key); showMsg(W.name,800);
}
// v príbehu má hráč len zbrane, ktoré získal alebo ktoré má požičané na misiu (story.js); vo voľnej jazde všetky
function footHas(k){ return k==='fist' || k==='torch' || !STO.mode || !!STO.lend[k] || stoArmed(k); }
function footArmed(){ return footHas('pistol') || footHas('smg'); }
function footWpnFit(){ if(!footHas(FOOT.wpn)) footWpnSet('fist'); }
function footWpnSet(key){
  const F=FOOT, W=FOOT_WPN[key]; if(key===F.wpn) return; if(FOOT_WPN[F.wpn].mag) F.am[F.wpn]=F.ammo;      // náboje si každá zbraň pamätá
  F.wpn=key; F.reloadT=0; F.cd=.15; F.punchT=0; if(W.mag){ F.mag=W.mag; F.ammo=F.am[key]; } footWeaponModel(); footAmmoHud();
}
// koliesko myši pešo (main.js): zbierané dávky (touchpad posiela veľa malých krokov), najviac jedna zmena za 0,15 s
function footWheel(dy){
  const F=FOOT; F.wheelAcc+=dy;
  if(Math.abs(F.wheelAcc)<40 || F.wheelT>0){ if(Math.abs(F.wheelAcc)>400) F.wheelAcc=Math.sign(F.wheelAcc)*400; return; }
  footWeapon(F.wheelAcc>0? 1 : -1); F.wheelAcc=0; F.wheelT=.15;
}
// úder päsťou: ľudia do 1,5 m pred hráčom
// úder päsťou (striedavo pravá / ľavá): najbližší človek do 1,9 m v smere pohľadu (±70°); hráč sa k nemu natočí,
// zásah príde v polovici úderu (footPunchStep)
function footPunch(){
  const F=FOOT; F.cd=FOOT_WPN.fist.cd/prvFoot(); F.punchT=.3; F.aimT=1.2; F.punchSide=-(F.punchSide||-1);
  const a=F.aimHeld? F.aim : F.body, fx=Math.cos(a), fz=Math.sin(a);
  let best=null, bd=1.9;
  for(const H of footHumans()){ const dx=H.x-car.x, dz=H.z-car.z, d=Math.hypot(dx,dz);
    if(d>bd || d<.05 || (dx*fx+dz*fz)/d<.34 || Math.abs(H.y-(car.y+ROAD_Y))>1.3) continue; bd=d; best=H; }
  for(const T of ARMS.targets){ if(T.off || T.side==='friend' || T.veh) continue; const dx=T.x-car.x, dz=T.z-car.z, d=Math.hypot(dx,dz); if(d>bd || d<.05 || (dx*fx+dz*fz)/d<.34) continue; bd=d; best={ x:T.x, z:T.z, T }; }   // nepriateľ z misie
  F.punchH=best; F.punchHitT=.12; F.punchAt= best? { x:best.x, y:(best.T? best.T.y : best.y)+1.38, z:best.z } : null;
  if(best){ F.body=Math.atan2(best.z-car.z,best.x-car.x); if(!F.aimHeld) F.aim+=angWrap(F.body-F.aim)*.5; }   // natočí sa k cieľu
  footSwoosh();
}
function footPunchStep(dt){
  const F=FOOT; if(!F.punchH) return;
  F.punchHitT-=dt; if(F.punchHitT>0) return;
  const H=F.punchH; F.punchH=null;
  const dx=H.x-car.x, dz=H.z-car.z, d=Math.hypot(dx,dz)||1;
  thud(.45,'body'); look.shake=Math.max(look.shake||0,.15);
  _fsM.set(dx/d,0,dz/d); if(H.T){ H.T.hit(1,new THREE.Vector3(H.x,H.T.y+1.4,H.z),_fsM.clone(),{ own:'player' }); return; } footHitHuman(H,_fsM,.9);
}
// zvuk švihnutia päsťou (krátky šum cez pásmový filter)
function footSwoosh(){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx;
  if(!FOOT.swoosh){ const n=c.sampleRate*.18|0, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
    for(let i=0;i<n;i++){ const t=i/n; d[i]=(Math.random()*2-1)*Math.sin(Math.PI*t)*.5; } FOOT.swoosh=b; }
  const s=c.createBufferSource(); s.buffer=FOOT.swoosh; s.playbackRate.value=.9+Math.random()*.3;
  const f=c.createBiquadFilter(); f.type='bandpass'; f.frequency.value=900; f.Q.value=.9;
  const g=c.createGain(); g.gain.value=.35; s.connect(f); f.connect(g); g.connect(audio.master); s.start();
}

// policajná hliadka zničená: model zmizne, naháňačka pokračuje (ďalšia hliadka príde ako obvykle – police-units.js)
function footPoliceWreck(U){
  const A=POLICE.units.includes(U)? POLICE.units : POLICE.left, i=A.indexOf(U); if(i<0) return false;
  copsOrphan(U); A.splice(i,1); U.K.group.visible=false;                    // policajti vonku ostanú (police-cops.js)
  return true;
}

/* ---------- zranenie a smrť pešo (guľomet vrtuľníka – helicopter.js, policajti – police-cops.js) ---------- */
// zásah 12,7 mm: uberie 25 % zdravia, štvrtý zabije (herný odhad – skutočne by bol smrteľný hneď);
// po zásahu 0,7 s bez ďalšieho, takže z jednej dávky najviac dva a hráč má čas sa schovať
function footHeliHit(){
  const F=FOOT; if(!F.on || F.dead || F.hurtT>0) return;
  F.hp-=25; F.hurtT=.7; look.shake=Math.max(look.shake||0,.6); footAmmoHud();
  if(F.hp<=0){ footDie('Guľomet policajného vrtuľníka ťa dostal.'); return; }
  F.downT=Math.max(F.downT,.35);                                            // zásah ho zrazí na chvíľu k zemi
  showMsg('Zasiahol ťa guľomet – zdravie '+Math.ceil(F.hp)+' %',1800);
}
// zásah pištoľou policajta: menšia škoda, nezrazí k zemi
function footHurt(dmg, who){
  const F=FOOT; if(!F.on || F.dead) return;
  F.hp-=dmg; look.shake=Math.max(look.shake||0,.3); footAmmoHud();
  if(F.hp<=0){ footDie(/polic/i.test(who)? 'Policajti ťa zastrelili.' : (/a$/.test(who)? 'Dostala ťa ' : 'Dostal ťa ')+who+'.'); return; }
  showMsg('Zasiahol ťa '+who+' – zdravie '+Math.ceil(F.hp)+' %',1200);
}
// smrť: postava padne, potom scény ako pri zatknutí a hráč sa preberie v nemocnici vo vlastnom aute
async function footDie(why){
  const F=FOOT; if(F.dead || arrestBusy || stoDown(why)) return;   // v misii príbehu kontrolný bod (story.js)
  F.dead=true; arrestBusy=true; F.hp=0; F.fire=false; F.aimHeld=false; F.downT=99; footAmmoHud();
  const boom=/výbuch/.test(why); showMsg(boom? 'Zasiahol ťa výbuch…' : 'Zastrelili ťa…',1800);
  await new Promise(r=>setTimeout(r,1800));                                 // pád na zem ešte vidno
  stopPolice();                                                             // koniec naháňačky (siréna, hudba, vrtuľník letí domov)
  state='arrest'; keys.ArrowUp=keys.KeyW=false; TOUCH.up=TOUCH.down=false; TOUCH.steer=0;
  const el=document.getElementById('arrest');
  await arrestScene('dead',boom? 'Výbuch' : 'Zastrelený',why+'<br>Záchranka ťa odviezla do nemocnice…',3200);
  F.downT=0; F.tilt=0; F.dead=false; F.hp=100;
  footEnter(true,false); footMenuReset();                                   // späť do vlastného auta (ukradnuté sa vráti do premávky)
  phantomHospitalRelease();                                                 // auto pred nemocnicou, počítadlo chodcov vynulované
  await arrestScene('s3','Nemocnica Levice','Prebral si sa v <b>nemocnici</b> – lekári ťa zošili.<br>Polícia ťa už nehľadá, počítadlo obetí je vynulované.',3800);
  el.className=''; state='drive'; arrestBusy=false;
  showMsg('Jazdíme ďalej – od nemocnice',2500);
}
