'use strict';
// Levice 3D – režim vývojára: voľná kamera na prehliadanie sveta – bez auta, hudby a NPC (chodci, cyklisti, autá, autobusy,
// vlaky, poľnohospodárske stroje); panel s prepínačmi (NPC, denná doba, cyklus dňa, hmla, minimapa), teleport, súradnice a výkon.
// Spustenie: levice-3d.html?dev (hneď po načítaní), tlačidlo „Režim vývojára“ v menu, alebo DEV.start() z konzoly.
// Ovládanie: W/A/S/D alebo šípky – pohyb, E / medzerník – hore, Q / C – dole, Shift – 4× rýchlejšie, koliesko – rýchlosť,
// ťahanie myšou – rozhliadanie, F2 – skryť/ukázať panel.
// API pre testy (Playwright, konzola):
//   DEV.start()                       – zapne režim (z menu)
//   DEV.view(x,z,h, tx,tz,th)         – kamera v (x,z) h m nad terénom, pozerá na (tx,tz) th m nad terénom; okolie sa postaví hneď
//   DEV.goto(x,z,{h,yaw,pitch})       – presun kamery (yaw: smer ako car.h, pitch: + hore, v radiánoch)
//   DEV.gotoLL(lat,lon,{h,yaw,pitch}) – to isté v zemepisných súradniciach
//   DEV.lookAt(tx,tz,th)              – natočí kameru na bod
//   DEV.npc(bool), DEV.time('day'|'dusk'|'night'|'dawn'|t), DEV.cycle(bool), DEV.fog(bool), DEV.hud(bool), DEV.panel(bool), DEV.retro(bool), DEV.ldShow() / DEV.ldShowStop() – scény načítania za sebou, DEV.ldVideo() – zábery z hry
//   DEV.hitbox(bool)                  – obrysy kolíznych telies (hitbox.js; aj F3, funguje aj počas jazdy)
//   DEV.settle()                      – Promise: počká, kým sa dostavajú dlaždice okolo kamery (a ešte pár snímok)
//   DEV.frames(n)                     – Promise: počká n snímok
//   DEV.info()                        – poloha, výška nad terénom, lat/lon, smer, FPS, volania kreslenia, trojuholníky
const DEV={ on:false, x:0, y:0, z:0, yaw:0, pitch:-.15, speed:30, npcOn:false, fogOn:true, hudOn:false, cycleOn:false,
  hidden:[], el:null, drag:false, fps:60, fpsAcc:0, fpsN:0, infoT:0, waiters:[], fogSave:null,
  start:()=>devStart(), view:(...a)=>devView(...a), goto:(x,z,o)=>devGoto(x,z,o), gotoLL:(la,lo,o)=>{ const p=project(la,lo); devGoto(p.x,p.z,o); },
  lookAt:(tx,tz,th)=>devLookAt(tx,tz,th), npc:on=>devNpc(on), time:k=>devTime(k), cycle:on=>{ DEV.cycleOn=!!on; devPanelSync(); },
  fog:on=>devFog(on), hud:on=>devHud(on), panel:on=>{ if(DEV.el) DEV.el.style.display=on? '' : 'none'; },
  frames:n=>new Promise(r=>DEV.waiters.push({ n:n||1, r })),
  settle:async()=>{ let last=-1, same=0; for(let i=0;i<900 && same<20;i++){ await DEV.frames(1); if(TILES.built===last) same++; else { same=0; last=TILES.built; } } await DEV.frames(5); },
  retro:on=>retroSet(on,true), info:()=>devInfo(), ldShow:()=>ldShowcaseStart(), ldShowStop:()=>ldShowcaseStop(), ldVideo:()=>loadVideoShow(), hitbox:on=>hbxSet(on) };
window.DEV=DEV;

function devStart(){
  if(DEV.on || (state!=='menu' && state!=='drive' && state!=='paused')) return;
  DEV.on=true;
  document.getElementById('overlayStart').style.display='none'; document.body.classList.remove('inMenu');
  if(typeof Music!=='undefined' && Music.playing) Music.stop();
  if(typeof menuMusicStop==='function') menuMusicStop();
  if(typeof JET!=='undefined' && JET.on) jetEnable(false);
  if(typeof POLICE!=='undefined' && POLICE.on) stopPolice();
  if(carGroup) carGroup.visible=false; if(CAR.extra) for(const o of CAR.extra) o.visible=false;
  if(typeof hornOff==='function') hornOff();
  // kamera začne tam, kde bola v menu
  const p=camera.position, d=new THREE.Vector3(); camera.getWorldDirection(d);
  DEV.x=p.x; DEV.y=p.y; DEV.z=p.z; DEV.yaw=Math.atan2(d.z,d.x); DEV.pitch=Math.asin(Math.max(-1,Math.min(1,d.y)));
  state='dev'; document.body.classList.add('devmode');
  devNpc(false); devHud(false); devPanelBuild();
  showMsg('🛠 Režim vývojára – WASD/šípky pohyb, E/Q hore/dole, Shift rýchlo, myš rozhliadanie, F2 panel',4000);
}
// --- voľná kamera ---
function devGoto(x,z,o){
  o=o||{}; DEV.x=x; DEV.z=z; DEV.y=groundH(x,z)+(o.h??2);
  if(o.yaw!==undefined) DEV.yaw=o.yaw; if(o.pitch!==undefined) DEV.pitch=o.pitch;
  if(TILES.list.length) tilesEnsure(x,z,450);
  car.x=x; car.z=z; car.y=groundH(x,z); car.vx=car.vz=0; cycTarget.at=0; pedTarget.at=0;
}
function devLookAt(tx,tz,th){
  const ty=groundH(tx,tz)+(th||0), dx=tx-DEV.x, dz=tz-DEV.z, dy=ty-DEV.y;
  DEV.yaw=Math.atan2(dz,dx); DEV.pitch=Math.atan2(dy,Math.hypot(dx,dz));
}
function devView(x,z,h,tx,tz,th){ devGoto(x,z,{ h }); devLookAt(tx,tz,th); }
(()=>{
  const cv=document.getElementById('game');
  cv.addEventListener('mousedown',e=>{ if(state!=='dev') return; DEV.drag=true; e.preventDefault(); });
  window.addEventListener('mouseup',()=>{ DEV.drag=false; });
  window.addEventListener('mousemove',e=>{ if(!DEV.drag || state!=='dev') return;
    DEV.yaw+=e.movementX*.004; DEV.pitch=Math.max(-1.55,Math.min(1.55,DEV.pitch-e.movementY*.004)); });
  cv.addEventListener('wheel',e=>{ if(state!=='dev') return; e.preventDefault();
    DEV.speed=Math.max(2,Math.min(3000,DEV.speed*Math.exp(-e.deltaY*.0015))); devPanelSync(); },{ passive:false });
  window.addEventListener('keydown',e=>{ if(e.code==='F2' && state==='dev'){ e.preventDefault(); DEV.panel(DEV.el && DEV.el.style.display==='none'); } });
})();
// --- NPC: pri vypnutí sa ich objekty skryjú a ich aktualizácie sa nevolajú; pri zapnutí sa vrátia ---
function devNpcObjects(){
  const L=[];
  if(typeof pedIM!=='undefined' && pedIM) for(const k in pedIM) L.push(pedIM[k]);
  for(const c of (typeof CYCLISTS!=='undefined'? CYCLISTS : [])) L.push(c.mesh);
  for(const B of (typeof BUSES!=='undefined'? BUSES : [])) L.push(B.mesh);
  for(const C of (typeof TRAFFIC!=='undefined'? TRAFFIC.cars : [])) L.push(C.g);
  if(typeof FARM!=='undefined'){ for(const C of FARM.combines||[]) L.push(C.g); for(const T of FARM.tractors||[]){ L.push(T.g); if(T.tr) L.push(T.tr.g); } }
  if(typeof TRUCKS!=='undefined') for(const T of TRUCKS.list){ if(T.g) L.push(T.g); if(T.tg) L.push(T.tg); }
  for(const T of (typeof TRAINS!=='undefined'? TRAINS.moving : [])) for(const c of T.cars) L.push(c.mesh);
  return L.filter(Boolean);
}
function devNpc(on){
  on=!!on;
  if(!on){ const L=devNpcObjects().filter(o=>o.visible); for(const o of L) o.visible=false; DEV.hidden.push(...L); }
  else if(!DEV.npcOn){ for(const o of DEV.hidden) o.visible=true; DEV.hidden=[]; cycTarget.at=0; pedTarget.at=0; }
  DEV.npcOn=on; devPanelSync();
}
// --- denná doba, hmla, minimapa ---
function devTime(k){
  const T=DN.T, m={ day:60, dusk:T*.59, night:T*.75, dawn:T*.955 };
  DN.t= typeof k==='number'? k : (m[k]??60); dnUpdate(0,false); devPanelSync();
}
function devFog(on){ DEV.fogOn=!!on; if(on && DEV.fogSave && scene.fog){ scene.fog.near=DEV.fogSave[0]; scene.fog.far=DEV.fogSave[1]; DEV.fogSave=null; } devPanelSync(); }
function devHud(on){
  DEV.hudOn=!!on;
  for(const id of ['hud','panel','hint']){ const e=document.getElementById(id); if(e) e.style.display='none'; }
  const mw=document.getElementById('miniWrap'); if(mw) mw.style.display=on? '' : 'none';
  devPanelSync();
}
// --- panel ---
function devPanelBuild(){
  if(DEV.el) return;
  const el=document.createElement('div'); el.id='devPanel';
  el.style.cssText='position:fixed;left:10px;top:10px;z-index:60;background:rgba(18,22,26,.86);color:#e8eaec;font:12px/1.35 "Segoe UI",Arial,sans-serif;'+
    'padding:8px 10px;border-radius:8px;min-width:230px;box-shadow:0 2px 10px rgba(0,0,0,.4);user-select:none';
  const places=[
    ['Levice – hrad', ()=>WORLD.castle? [WORLD.castle.cx,WORLD.castle.cz] : null],
    ['Levice – námestie', ()=>WORLD.fountain? [WORLD.fountain.x,WORLD.fountain.z] : null],
    ['Levice – nemocnica', ()=>typeof HELIPAD!=='undefined' && HELIPAD.ok? [HELIPAD.x-120,HELIPAD.z] : null],
    ['Levice – Textilka', ()=>{ const p=project(48.2033,18.6014); return [p.x,p.z]; }],
    ['Hronské Kľačany', ()=>{ const s=klacanySpawn(); return s? [s.x,s.z] : null; }],
    ['Tlmače – SES', ()=>{ const p=project(48.2905,18.5445); return [p.x,p.z]; }],
    ['Mochovce', ()=>{ const s=mochSpawn(); return s? [s.x,s.z] : null; }],
    ['Tekovský Hrádok – letisko', ()=>{ const s=letiskoSpawn(); return s? [s.x,s.z] : null; }] ];
  const btn=(id,txt)=>'<button data-a="'+id+'" style="margin:2px 2px 0 0;padding:3px 7px;border:1px solid #556;border-radius:4px;background:#2b3138;color:#e8eaec;cursor:pointer;font:inherit">'+txt+'</button>';
  el.innerHTML='<div style="font-weight:700;margin-bottom:4px">🛠 Režim vývojára <span style="opacity:.6;font-weight:400">(F2 skryť)</span></div>'+
    '<div>'+btn('npc','NPC')+btn('fog','Hmla')+btn('hud','Minimapa')+btn('cycle','Cyklus dňa')+btn('retro','Retro')+btn('hbx','🔲 Hitboxy')+'</div>'+
    '<div>'+btn('t-day','☀️ Deň')+btn('t-dusk','🌇 Súmrak')+btn('t-night','🌙 Noc')+btn('t-dawn','🌅 Svitanie')+'</div>'+
    '<div style="margin-top:4px">Teleport: <select data-a="tp" style="font:inherit;background:#2b3138;color:#e8eaec;border:1px solid #556;border-radius:4px">'+
      '<option value="">—</option>'+places.map((p,i)=>'<option value="'+i+'">'+p[0]+'</option>').join('')+'</select></div>'+
    '<div data-a="info" style="margin-top:5px;font-family:Consolas,monospace;font-size:11px;white-space:pre;opacity:.9"></div>'+
    '<div style="margin-top:3px;opacity:.6;font-size:11px">WASD/šípky · E/medzerník hore · Q/C dole · Shift 4× · koliesko rýchlosť · myš rozhliadanie</div>'+
    '<div>'+btn('ldvideo','🎥 Zábery z hry')+btn('ldshow','🎬 Animácie načítania')+btn('exit','Ukončiť (načítať znova)')+'</div>';
  el.addEventListener('click',e=>{ const a=e.target.dataset && e.target.dataset.a; if(!a) return;
    if(a==='npc') devNpc(!DEV.npcOn); else if(a==='fog') devFog(!DEV.fogOn); else if(a==='hud') devHud(!DEV.hudOn);
    else if(a==='cycle') DEV.cycle(!DEV.cycleOn); else if(a==='retro'){ retroSet(!RETRO.on,true); devPanelSync(); } else if(a.startsWith('t-')) devTime(a.slice(2));
    else if(a==='hbx') hbxSet(!HBX.on); else if(a==='ldshow') ldShowcaseStart(); else if(a==='ldvideo') loadVideoShow();
    else if(a==='exit'){ location.href=location.href.replace(/[?&#]dev\b/,''); } });
  el.querySelector('select').addEventListener('change',e=>{ const P=places[+e.target.value]; e.target.value=''; const q=P && P[1](); if(!q) return;
    devGoto(q[0]-70,q[1]+70,{ h:45 }); devLookAt(q[0],q[1],5); e.target.blur(); });
  el.addEventListener('mousedown',e=>e.stopPropagation());
  document.body.appendChild(el); DEV.el=el; devPanelSync();
}
function devPanelSync(){
  if(!DEV.el) return;
  const set=(a,on)=>{ const b=DEV.el.querySelector('[data-a="'+a+'"]'); if(b) b.style.background=on? '#2f6f4e' : '#2b3138'; };
  set('npc',DEV.npcOn); set('fog',DEV.fogOn); set('hud',DEV.hudOn); set('cycle',DEV.cycleOn); set('retro',typeof RETRO!=='undefined' && RETRO.on); set('hbx',HBX.on);
}
function devInfo(){
  const g=groundH(DEV.x,DEV.z), lat=CENTER.lat-DEV.z/M_LAT, lon=CENTER.lon+DEV.x/M_LON, r=FILM.on? { calls:FILM.calls, triangles:FILM.tris } : renderer.info.render;
  return { x:+DEV.x.toFixed(1), z:+DEV.z.toFixed(1), y:+DEV.y.toFixed(1), agl:+(DEV.y-g).toFixed(1), lat:+lat.toFixed(6), lon:+lon.toFixed(6),
    yaw:Math.round(DEV.yaw*180/Math.PI), pitch:Math.round(DEV.pitch*180/Math.PI), speed:Math.round(DEV.speed), fps:Math.round(DEV.fps),
    calls:r.calls, tris:r.triangles, tiles:TILES.built, dn:+(DN.t/DN.T).toFixed(3), npc:DEV.npcOn };
}
// --- slučka režimu vývojára (volá ju loop() v main.js namiesto jazdy) ---
function devLoop(dt){
  const k=c=>keys[c], fast=(k('ShiftLeft')||k('ShiftRight'))? 4 : 1, v=DEV.speed*fast*dt;
  const fx=Math.cos(DEV.yaw), fz=Math.sin(DEV.yaw), rx=-fz, rz=fx;
  let mf=(k('KeyW')||k('ArrowUp')? 1 : 0)-(k('KeyS')||k('ArrowDown')? 1 : 0), ms=(k('KeyD')||k('ArrowRight')? 1 : 0)-(k('KeyA')||k('ArrowLeft')? 1 : 0);
  const mu=(k('KeyE')||k('Space')? 1 : 0)-(k('KeyQ')||k('KeyC')? 1 : 0);
  DEV.x+=(fx*mf+rx*ms)*v; DEV.z+=(fz*mf+rz*ms)*v; DEV.y+=mu*v;
  DEV.y=Math.max(DEV.y,groundH(DEV.x,DEV.z)+.4);
  car.x=DEV.x; car.z=DEV.z; car.y=groundH(DEV.x,DEV.z); car.vx=car.vz=0;   // dlaždice, chodci a ostatné moduly berú polohu „auta“
  const cp=Math.cos(DEV.pitch);
  camera.position.set(DEV.x,DEV.y,DEV.z);
  camera.lookAt(DEV.x+fx*cp*10, DEV.y+Math.sin(DEV.pitch)*10, DEV.z+fz*cp*10);
  if(camera.fov!==60){ camera.fov=60; camera.updateProjectionMatrix(); }
  sun.position.set(DEV.x+DN.off.x,DEV.y+DN.off.y,DEV.z+DN.off.z); sun.target.position.set(DEV.x,DEV.y,DEV.z);
  pkdStep(dt);
  if(DEV.npcOn){
    updatePeds(dt,true); updateBuses(dt,true); updateTraffic(dt,true); updateFarm(dt,true); updateTrains(dt,true); updateCyclists(dt,true);
    if(typeof updateTrucks==='function') updateTrucks(dt,true);   // kamióny (trucks.js)
  }
  updateProtesters(dt,false); updateCrossings(dt); sigUpdate(dt); updateHelicopter(dt,false);
  updateMochovce(dt); updateKnock(dt); sqrUpdate(dt); if(HIST.on) histUpdate(dt);
  fogCullUpdate();
  updateTiles(DEV.x, DEV.z, 4);
  updateHorizon(dt);
  dnUpdate(dt, DEV.cycleOn);
  if(!DEV.fogOn && scene.fog){ if(!DEV.fogSave) DEV.fogSave=[scene.fog.near,scene.fog.far]; scene.fog.near=1e5; scene.fog.far=1e6; }
  updateSky(dt); zimUpdate(dt); xmsUpdate(dt);
  updateAirliners(dt,true);   // dopravné lietadlá (airliners.js)
  hbxTick();   // hitboxy (hitbox.js)
  tilesFogCull(); shadowStep(); cycFlush(); prsFlush(); retroBegin(true); renderer.render(scene,camera); retroEnd();   // mobil / ?retrogl: retro jedným priechodom WebGL
  texMemUpdate();
  if(DEV.hudOn) renderMiniStep();
  // výkon a panel
  DEV.fpsAcc+=dt; DEV.fpsN++; if(DEV.fpsAcc>=.5){ DEV.fps=DEV.fpsN/DEV.fpsAcc; DEV.fpsAcc=DEV.fpsN=0; }
  DEV.infoT-=dt; if(DEV.infoT<=0 && DEV.el){ DEV.infoT=.25; const I=devInfo();
    DEV.el.querySelector('[data-a="info"]').textContent=`x ${I.x}  z ${I.z}  y ${I.y} (${I.agl} m nad terénom)\n${I.lat} N  ${I.lon} E\nsmer ${I.yaw}°  sklon ${I.pitch}°  rýchlosť ${I.speed} m/s\n${I.fps} FPS · ${I.calls} volaní · ${(I.tris/1e6).toFixed(2)} mil. △\ndlaždíc ${I.tiles} · deň ${I.dn}`; }
  for(let i=DEV.waiters.length-1;i>=0;i--){ const W=DEV.waiters[i]; if(--W.n<=0){ DEV.waiters.splice(i,1); W.r(); } }
}
