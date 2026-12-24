'use strict';
// Levice 3D – Mi-8 pre hráča: let vrtuľníkom, pristátie na zemi aj na streche, guľomet a neriadené rakety
/* Zjednodušený model: ťah drží výšku sám, medzerník stúpa, ľavý Shift klesá, W/S skloní nos a rozbehne, A/D otáča.
   Myš mieri zbraňou (spoločný zameriavač AIM z bvp.js). Rakety S-8 a guľomet sú herná úprava policajného stroja. */
const HFL={ K:null, vy:0, p:0, r:0, yr:0, rw:0, w:0, cd:0, am:[400,20], max:[400,20], relT:[6,9], rel:0, ox:NaN, oz:NaN, agl:0, side:1, snd:null, view:0 };
const HFL_W=[{ n:'Guľomet 12,7', i:'🔫', rate:11, v:820, dmg:3.2, blast:0, spr:.007 },{ n:'Rakety S-8', i:'🚀', rate:3.2, v:260, dmg:18, blast:6, spr:.012 }];
CAR_MODELS.mi8={ name:'Mi-8', label:'MI-8', tag:'VRTUĽNÍK', kitFn:()=>hflKit(), maxSpeed:62, power:3, nitro:0, mass:12, armor:4, ht:5, heli:true, armed:'mi8', rpmMax:1000, engine:'none', info:'medzerník hore, Shift dole, W/S vpred a vzad, A/D otáčanie · myš mieri, ľavé tlačidlo strieľa' };
// hráč letí: autá, chodci a hliadky na zemi ho nevidia ako prekážku a zatknúť sa nedá
function carAloft(){ return !!(CAR.phys && CAR.phys.heli) && !FOOT.on && !JET.on && (CAR.phys.wbd? WBD.agl : HFL.agl)>2.5; }   // aj dobové lietadlá (warbirds.js)
function hflOn(){ return carKey==='mi8' && !FOOT.on && !JET.on; }

function hflKit(){
  heliEnsureModel(); const A=[], B=[], src=HELI.group; src.traverse(o=>A.push(o)); const m=src.clone(true); m.traverse(o=>B.push(o)); const at=o=>B[A.indexOf(o)];
  for(const o of B) if((o.isLight || o.isSprite) && o.parent) o.parent.remove(o);                             // svetlá a žiary patria policajnému stroju (počet svetiel sa nemení)
  const group=new THREE.Group(), body=new THREE.Group(); group.name='mi8'; body.position.y=HELI.gear; m.position.set(0,0,0); m.rotation.set(0,0,0); m.visible=true; body.add(m); group.add(body); group.visible=false; scene.add(group);
  // raketnice na bokoch
  const dk=new THREE.MeshLambertMaterial({ color:0x3a4148 }), ho=new THREE.MeshLambertMaterial({ color:0x141619 }), pods=[], P=farmParts();
  for(const s of [-1,1]){ P.cyl(dk,.27,.27,1.7,16,s*2.05,-3.5,.6,Math.PI/2); P.cyl(ho,.23,.23,.03,16,s*2.05,-3.5,1.46,Math.PI/2); P.box(dk,.75,.1,.3,s*1.7,-3.2,.6); const o=new THREE.Object3D(); o.position.set(s*2.05,-3.5,1.7); body.add(o); pods.push(o); } body.add(P.build());
  const gun=at(HELI_GUN.gun), muz=new THREE.Object3D(); if(gun){ muz.position.z=1.6; gun.add(muz); }
  HFL.K={ group, body, rotor:at(HELI.rotor), tail:at(HELI.tail), gun, muz, pods };
  return { group, body, wheels:[], steer:[], mats:{}, flame:null, modelFlame:null, pops:null, lights:()=>{}, wr:.4, wx:1.6, wz:[3,-2], hl:7.5, hw:1.5, cam:1.8, colR:1.8, colOffs:[-3,0,3],
    drive:hflDrive, mesh:hflMesh, camera:hflCamera, spawn:hflSpawn, reset:hflSpawn, off(){ hflSound(false); hflView(null); }, canLeave:()=>HFL.agl>.6? 'Najprv pristaň' : car.y>groundH(car.x,car.z)+1.2 && !surfaceH(car.x,car.z,car.y).seg? 'Zo strechy sa vystúpiť nedá' : '',
    enter(){ hflReset(); AIM.y=car.h; AIM.p=-.12; armsAimOn(true); hflSound(true); }, leave(){ armsAimOn(false); HFL.rw=0; hflSound(false); hflView(null); } };
}
function hflReset(){ Object.assign(HFL,{ vy:0, p:0, r:0, yr:0, ox:car.x, oz:car.z, agl:0 }); }
// ďalší dohľad vo výške ako pri lietadlách (wbdView vo warbirds.js); hmla sa rozostupuje a zaťahuje plynulo, null = hneď pôvodný dohľad
function hflView(alt, dt){
  const F=HFL; if(alt===null){ if(F.view || WBD.view){ F.view=0; wbdView(false); } return; } if(HIST.on || !scene.fog) return;
  if(alt>45) wbdView(true); const go=WBD.view && alt>28; F.view+=((go? 1 : 0)-F.view)*Math.min(1,dt*(go? .7 : 1.4)); if(!go && F.view<.01){ if(WBD.view){ F.view=0; wbdView(false); } return; }
  histFog(alt); const b=qual().fog, k=F.view, f=scene.fog; f.far=b+(f.far-b)*k; f.near=b*260/950+(f.near-b*260/950)*k;
}
// štart z menu, R a nový stroj po havárii: na zemi na heliporte nemocnice alebo na letisku (zvolené miesto, inak bližšie z nich);
// v misii a na historickej mape visí 40 m nad miestom, nie medzi domami
function hflBase(key){ return key==='heliport'? HELIPAD.ok? { x:HELIPAD.x, z:HELIPAD.z, h:HELIPAD.h } : null : letiskoSpawn(); }
function hflSpawn(){
  if(!HIST_ON() && !STO.M){ const k= startPlace==='heliport' || startPlace==='letiskoMi8'? startPlace : null, d=b=>b? Math.hypot(b.x-car.x,b.z-car.z) : 1e9, A=hflBase('heliport'), L=hflBase('letisko'), s= k? hflBase(k) : d(A)<=d(L)? A : L;
    if(s){ placeCar(s.x,s.z,s.h); hflPadClear(); hflReset(); car.y=hflFloor(s.x,s.z,1e4); HFL.rw=0; AIM.y=car.h; AIM.p=-.12; showMsg(IS_TOUCH? '🚁 Podrž STÚPAŤ – rotor sa roztočí a vzlietneš' : '🚁 Podrž medzerník – rotor sa roztočí a vzlietneš, ľavý Shift klesá',4500); return; } }
  hflReset(); car.vx=car.vz=0; car.y=hflFloor(car.x,car.z,1e4)+40; HFL.agl=40; HFL.rw=20; AIM.y=car.h; }
// hráč stojí na heliporte vo vlastnom stroji – zaparkovaný policajný Mi-8 tam nesmie stáť tiež
function hflOnPad(){ return carKey==='mi8' && !JET.on && Math.hypot(car.x-HELIPAD.x,car.z-HELIPAD.z)<25; }
function hflPadClear(){ if(HELI.parked && hflOnPad()){ HELI.group.visible=false; HELI.phase='none'; HELI.parked=false; } }
// podlaha pod vrtuľníkom: betón heliportu, terén, mostovka alebo strecha, ktorá je pod kolesami
const _hfB=[];
function hflFloor(x, z, y){
  let f=surfaceH(x,z,y).h; if(HELIPAD.ok && Math.abs(x-HELIPAD.x)<11 && Math.abs(z-HELIPAD.z)<11 && y+.9>=HELIPAD.y) f=Math.max(f,HELIPAD.y-ROAD_Y); _hfB.length=0; WORLD.bldGrid.query(x,z,_hfB); for(const b of _hfB) if(b.yT!==undefined && !b.noRender && b.pts && b.yT<=y+.9 && b.yT>f && !b.heliPark && pointInPoly(x,z,b.pts)) f=b.yT; return f;
}
function hflDrive(dt){
  const F=HFL, up=keys['ArrowUp']||keys['KeyW']||TOUCH.up, dn=keys['ArrowDown']||keys['KeyS']||TOUCH.down, l=keys['ArrowLeft']||keys['KeyA'], r=keys['ArrowRight']||keys['KeyD'], st= l||r? (r?1:0)-(l?1:0) : TOUCH.steer||0;
  if(!(Math.hypot(car.x-F.ox,car.z-F.oz)<4+Math.hypot(car.vx,car.vz)*.1)) hflReset(); curRoad=nearestRoad(car.x,car.z); offRoad=false; car.flat=[0,0,0,0]; NITRO.active=false; car.air=false; armsAimOn(true);
  const lift=!!(keys['Space']||keys['KeyB']), sink=!!(keys['ShiftLeft']||keys['ShiftRight']); F.rw=Math.min(20,F.rw+5*dt); const fly=F.rw>15;
  const fl=hflFloor(car.x,car.z,car.y+.3); F.agl=car.y-fl; const ground=F.agl<.06;
  let ux=Math.cos(car.h), uz=Math.sin(car.h), f=car.vx*ux+car.vz*uz, q=-car.vx*uz+car.vz*ux;
  const top=groundH(car.x,car.z)+650, vt=!fly? 0 : lift? (car.y>top? 0 : 9.5) : sink? -(F.agl<12? 2.2+F.agl*.45 : 9) : 0; F.vy+=(vt-F.vy)*Math.min(1,dt*1.9);
  const ps= ground&&!lift || !fly? 0 : up? -.3 : dn? .24 : Math.max(-.16,Math.min(.16,f*.02)); F.p+=(ps-F.p)*Math.min(1,dt*2);                                        // sklon nosa (− = dolu)
  if(ground && !lift){ const k=Math.exp(-dt*2.6); f*=k; q*=k; } else{ f+=(-9.81*Math.tan(F.p)*1.9-f*(up? .075 : .16))*dt; q*=Math.exp(-dt*1.1); f=Math.max(-14,Math.min(CAR.phys.maxSpeed*1.02,f)); }
  F.yr+=((ground? 0 : st*(1.05-.45*Math.min(1,Math.abs(f)/50)))-F.yr)*Math.min(1,dt*3); car.h+=F.yr*dt; F.r+=(Math.max(-.6,Math.min(.6,F.yr*f/14+st*.06*(ground?0:1)))-F.r)*Math.min(1,dt*2.6);
  ux=Math.cos(car.h); uz=Math.sin(car.h); car.vx=ux*f-uz*q; car.vz=uz*f+ux*q; const x0=car.x, z0=car.z, y0=car.y; car.x+=car.vx*dt; car.z+=car.vz*dt; car.y+=F.vy*dt;
  // náraz trupu: steny, veže, komíny
  const hit=hflBodyHit(); if(hit){ const v=Math.hypot(car.vx,car.vz,F.vy); car.x=x0; car.z=z0; car.y=y0; if(v>11){ hflCrash(); return; } car.vx*=-.35; car.vz*=-.35; F.vy=Math.min(0,F.vy); if(v>2){ thud(.5); look.shake=Math.max(look.shake||0,.35); } }
  const f2=hflFloor(car.x,car.z,car.y+.3-Math.min(0,F.vy*dt)); if(car.y<=f2){ if(F.vy<-7.5 || (f2>car.y+1.5 && Math.hypot(car.vx,car.vz)>14)){ hflCrash(); return; } if(F.vy<-2) { thud(.4); look.shake=Math.max(look.shake||0,.25); } car.y=f2; F.vy=Math.max(0,F.vy); }
  physBorder(); F.ox=car.x; F.oz=car.z; car.fwd=f; car.yaw=F.yr; car.steer=0; car.braking=false; hflView(car.y-groundH(car.x,car.z),dt);
}
function hflBodyHit(){
  const ux=Math.cos(car.h), uz=Math.sin(car.h); for(const [a,b,y] of [[6.4,0,1.6],[0,1.9,1.4],[0,-1.9,1.4],[-6,0,2.6],[-13,0,3.4],[2,0,4.6]]){ const h=l39GunHitAt(car.x+ux*a-uz*b,car.y+y,car.z+uz*a+ux*b); if(h && h.kind!=='ground') return h; } return null;
}
function hflCrash(){
  const p=new THREE.Vector3(car.x,car.y+2,car.z); footBoomFx(p,1.6); look.shake=1; car.vx=car.vz=0; if(ARMS.onWreck && ARMS.onWreck('náraz')) return; hflSpawn(); showMsg('💥 Vrtuľník si rozbil – máš nový',2600); HFL.ox=car.x; HFL.oz=car.z;
}
function hflMesh(dt){
  const F=HFL, K=F.K, live=state==='drive'; if(state==='menu') F.rw=Math.max(F.rw,6); const sh=live? Math.sin(performance.now()/37)*.004*Math.min(1,F.rw/15) : 0;
  K.group.position.set(car.x,car.y+ROAD_Y+sh,car.z); K.group.rotation.set(0,Math.PI/2-car.h,0); K.body.rotation.set(-F.p,0,F.r,'YXZ'); K.rotor.rotation.y+=F.rw*dt; K.tail.rotation.x+=F.rw*1.67*dt; hflSoundStep(); if(live) hflGun(dt);
}
const _hfA=new THREE.Vector3(), _hfP=new THREE.Vector3(), _hfD=new THREE.Vector3();
function hflGun(dt){
  const F=HFL, K=F.K; F.cd-=dt; if(F.rel>0){ F.rel-=dt; if(F.rel<=0) F.am[F.w]=F.max[F.w]; } armsAimPoint(_hfA,1100,16); if(K.gun){ K.gun.getWorldPosition(_hfP); K.gun.lookAt(_hfA); }
  const W=HFL_W[F.w]; if(AIM.fire && F.cd<=0 && F.rel<=0 && F.am[F.w]>0){ F.cd=1/W.rate; F.am[F.w]--; const o=F.w? K.pods[F.side=1-F.side] : K.muz; o.getWorldPosition(_hfP); _hfD.subVectors(_hfA,_hfP).normalize();
    if(F.w){ const m=jetMissileMesh(false); m.scale.setScalar(.3); armsFire({ x:_hfP.x, y:_hfP.y, z:_hfP.z, d:_hfD, v:W.v, g:2, dmg:W.dmg, blast:W.blast, spr:W.spr, life:6, col:0xffb070, len:7, kind:'rocket', mesh:m, safe:.05 }); jetSfx('launch',.4); for(let i=0;i<2;i++) armsPuff(_hfP.x,_hfP.y,_hfP.z,0xd8d4cc,.5,2.2,.9,.5,.5); }
    else{ armsFire({ x:_hfP.x, y:_hfP.y, z:_hfP.z, d:_hfD, v:W.v, dmg:W.dmg, blast:0, spr:W.spr, life:2.6, col:0xff7a48, len:14 }); armsSound('bmg',car.x,car.z,1); } armsFlash(_hfP.x,_hfP.y,_hfP.z,F.w? 1.8 : 1.1,.05); armsAlarm(F.w? 1 : .15); }
  if(F.am[F.w]<=0 && F.rel<=0) F.rel=F.relT[F.w];
  armsHud(W.i+' '+W.n+(F.rel>0? ' · nabíjam '+Math.ceil(F.rel)+' s' : ' · '+F.am[F.w])+' · ⬍ '+Math.max(0,Math.round(F.agl))+' m');
}
function hflWeapon(d){ const F=HFL; F.w= typeof d==='string'? Math.max(0,Math.min(1,+d)) : 1-F.w; F.rel=F.am[F.w]>0? 0 : F.relT[F.w]; showMsg(HFL_W[F.w].i+' '+HFL_W[F.w].n,900); }
window.addEventListener('keydown',e=>{ if(e.repeat || !hflOn() || state!=='drive' || ASK.on) return; if(e.code==='KeyQ') hflWeapon(1); else if(/^Digit[12]$/.test(e.code)) hflWeapon(String(+e.code[5]-1)); });
function hflCamera(dt){
  armsAimStep(dt); const k=AIM.zk, a=AIM.y, p=AIM.p, cp=Math.cos(p), R=(21-9*k)*look.zoom, fx=Math.cos(a)*cp, fy=Math.sin(p), fz=Math.sin(a)*cp, hy=car.y+7.2; let x=car.x-fx*R, y=hy-fy*R, z=car.z-fz*R;
  camPos.set(x,Math.max(y,groundH(x,z)+1),z); camera.up.set(0,1,0); camera.position.copy(camPos); if(look.shake>0){ const s=look.shake*.4; camera.position.x+=(Math.random()-.5)*s; camera.position.y+=(Math.random()-.5)*s; look.shake=Math.max(0,look.shake-dt*1.6); }
  camera.lookAt(camera.position.x+fx,camera.position.y+fy,camera.position.z+fz); lookPos.set(x+fx*20,y+fy*20,z+fz*20); const f=64-30*k; if(Math.abs(camera.fov-f)>.05){ camera.fov+=(f-camera.fov)*Math.min(1,dt*8); camera.updateProjectionMatrix(); }
  camSun(car.x,HFL.agl<45? car.y-HFL.agl*.5 : car.y-HFL.agl,car.z);
}
// zvuk: rovnaká slučka ako policajný Mi-8, hlasnejšia pri záťaži
function hflSound(on){
  const F=HFL; if(on && !F.snd && audio.ctx){ const c=audio.ctx, s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); s.buffer=heliRotorBuf(c); s.loop=true; f.type='lowpass'; f.frequency.value=1300; g.gain.value=0; s.connect(f); f.connect(g); g.connect(audio.master); s.start(); F.snd={ s, f, g }; }
  else if(!on && F.snd){ const S=F.snd; F.snd=null; S.g.gain.setTargetAtTime(0,audio.ctx.currentTime,.25); S.s.stop(audio.ctx.currentTime+1.4); }
}
function hflSoundStep(){
  const F=HFL, on=state==='drive' && hflOn(); if(on && !F.snd) hflSound(true); if(!F.snd) return; const t=audio.ctx.currentTime, k=F.rw/20; F.snd.g.gain.setTargetAtTime(on && !audio.muted? .3*k*(1+Math.min(.4,Math.abs(F.vy)*.04)) : 0,t,.12); F.snd.s.playbackRate.setTargetAtTime(Math.max(.2,k*(1+F.vy*.006)),t,.12); if(state==='menu') hflSound(false);
}
// policajný Mi-8 sa po odvezení vráti na heliport, keď ho hráč nevidí
function hflParkBack(){ if(HELI.phase!=='none' || HELI.on || !HELIPAD.ok || !HELI.group || hflOnPad() || (Math.hypot(car.x-HELIPAD.x,car.z-HELIPAD.z)<400 && state!=='menu')) return; Object.assign(HELI,{ x:HELIPAD.x, z:HELIPAD.z, y:HELIPAD.y+HELI.gear, h:HELIPAD.h, phase:'parked', parked:true, air:false, rotW:0 }); HELI.group.visible=true; HELI.group.position.set(HELI.x,HELI.y,HELI.z); HELI.group.rotation.set(0,Math.PI/2-HELI.h,0); }
