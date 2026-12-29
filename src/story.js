'use strict';
// Levice 3D – príbeh: jadro misií (úlohy, postavy, nepriatelia, autá, filmové scény, navigácia, uloženie postupu)
/* Misia (src/story-missions.js) je zoznam častí. Každá časť má `run(S)` – čo sa deje – a nepovinne `at(S)`, ktorá postaví svet na kontrolný bod;
   po prehre sa pokračuje od poslednej časti s `at`; `cut:true` = strih na tom istom mieste, `at` sa vykoná aj pri plynulom prechode; `trip` = na
   miesto časti sa hráč dostane sám (stoTrip). Presun strihom na iné miesto do misie nepatrí. Kód misie je async funkcia: čaká cez S.wait / S.until / S.goto a stoUpdate() čakania každú
   snímku prebúdza. Po zrušení misie sa všetky čakania odmietnu znakom STO_ABORT, takže po nej nič nebeží ďalej.
   Vo filmovej scéne je state 'cine': svet žije ďalej, ovládanie, polícia a strely stoja. Autá príbehu jazdia v TRAFFIC.cars (C.sto), aby ich
   poznala premávka, zrážky, minimapa aj strely.
   Režim príbehu (STO.mode) zapína karta PRÍBEH v hlavnom menu. Zoznam misií v ňom nie je: otvorené misie sú ikony na mape a začnú sa, keď hráč
   príde na miesto (stoContacts). Zbrane a vozidlá má hráč len tie, ktoré v príbehu získal (gain.arm, gain.car). */
const STO={ on:false, mode:false, run:0, M:null, ph:0, cp:0, S:null, d:{}, t:0, W:[], F:[], failed:null, acts:new Map(), men:[], foes:[], cars:[], park:[], props:[], boxes:[], cpool:{},
  obj:'', sub:'', bar:null, timer:null, mark:null, mk:null, route:null, rtT:0, call:null, cq:[], cine:null, fadeEl:null, own:null, lend:{}, L:[], home:null, tEnd:-1e9, dvx:0, dvz:0, care:null, regenT:9, cont:null, contAsk:null, sv:null, dead:false };
const STO_ABORT={ abort:true }, STO_KEY='levice-story';
const STO_RANK=[[0,'Nezamestnaný'],[1,'Pracovník za dve eurá'],[2,'Hľadaný pre paštétu'],[3,'Poslíček'],[5,'Autičkár'],[8,'Vybavovač'],[11,'Človek na telefóne'],[14,'Pravá ruka'],[17,'Ten, čo vie priveľa'],[99,'Ten, čo to povedal nahlas']];

/* ---------- uložený postup ---------- */
function stoSave(){ try{ localStorage.setItem(STO_KEY,JSON.stringify(STO.sv)); }catch(e){} }
function stoLoad(){
  let v=null; try{ v=JSON.parse(localStorage.getItem(STO_KEY)); }catch(e){} const V=STO.sv=Object.assign({ v:1, done:{}, c:0, d:0, eur:0, side:null, end:0, flag:{} }, v && v.v===1? v : {});
  if(STO_MIS.some(M=>stoMain(M) && V.done[M.id])) V.done.uvod=V.done.garaz=1;      // postup z verzie, ktorá sa začínala rovno prvou misiou
  stoJoin(V);
}
// hráč si stranu nevyberá v ponuke: pridá sa k tomu, u koho prvého spraví všetky misie 2. kapitoly (kľúče v done sú v poradí, v akom misie splnil)
const STO_SIDE={ c:['pivo','mekac','osada','zatva'], d:['med','faktura','vlak'] };
function stoJoin(V){
  if(V.side) return; const K=Object.keys(V.done), end=s=>STO_SIDE[s].every(k=>V.done[k])? Math.max(...STO_SIDE[s].map(k=>K.indexOf(k))) : Infinity, c=end('c'), d=end('d'); if(c!==d) V.side=c<d? 'c' : 'd';
}
function stoReset(){ try{ localStorage.removeItem(STO_KEY); }catch(e){} stoLoad(); }
function stoDone(id){ return !!(STO.sv && STO.sv.done[id]); }
function stoMain(M){ return M.a<5 && !M.hid; }      // misia hlavného príbehu (bez úvodu a dedových spomienok)
function stoCount(){ return STO_MIS.filter(M=>stoMain(M) && stoDone(M.id)).length; }
function stoRank(){ const n=STO.sv.end? 99 : stoCount(); return STO_RANK.filter(r=>n>=r[0]).pop()[1]; }
function stoEur(){ return STO.sv.eur.toLocaleString('sk-SK',{ minimumFractionDigits:STO.sv.eur%1? 2 : 0, maximumFractionDigits:2 })+' €'; }
// misia je otvorená, keď sú splnené predchádzajúce a sedí zvolená strana
function stoOpen(M){ return (!M.side || STO.sv.side===M.side) && (typeof M.need==='function'? M.need(STO.sv) : (M.need||[]).every(stoDone)); }
// ponuka: otvorené misie, na každom mieste len jedna – ďalšia sa ukáže po nej
function stoOffer(){ const S=new Set(); return STO_MIS.filter(M=>{ if(stoDone(M.id) || !stoOpen(M)) return false; const p=stoSpotOf(M); if(!p) return false; const k=Math.round(p.x)+' '+Math.round(p.z); if(S.has(k)) return false; S.add(k); return true; }); }
// čo hráč v príbehu získal: vozidlá od najstaršieho (na začiatku len BMX) a zbrane
function stoGainCar(M){ const k=M.gain && M.gain.car; return typeof k==='function'? k(STO.sv) : k; }
function stoMine(){ return ['bmx',...STO_MIS.filter(M=>stoDone(M.id)).map(stoGainCar)].filter(k=>k && CAR_MODELS[k] && CAR_MODELS[k].kit); }
function stoBest(){ const L=stoMine(); return L[L.length-1]||'p307'; }
// ozbrojené stroje sú v príbehu zamknuté, kým ich hráč nedostane v misii (vo voľnej jazde nie)
function stoLocked(k){ return STO.mode && !STO.on && !STO.sv.end && !(k==='bvp' && stoDone('konvoj')) && !(k==='mi8' && stoDone('balik')); }
// kým hráč v príbehu nedostane prvé vlastné auto, jazdí len na BMX: vozidlá z premávky (autá, autobusy, hliadky, vlak…) sa vziať nedajú, tie pripravené misiou áno
function stoNoCars(){ return STO.mode && stoMine().length<2; }
const STO_NOCAR='Zatiaľ jazdíš len na BMX – prvé auto dostaneš od Joška';
function stoArmed(k){ return STO_MIS.some(M=>M.gain && M.gain.arm===k && stoDone(M.id)); }
// vozidlo, ktoré hráč po misii dostane späť: v príbehu to, na ktorom prišiel, ak je jeho; ukradnuté mu neostane
function stoOwnKey(){ if(STO.mode){ const L=stoMine(); return L.find(k=>k===carKey) || (FOOT.left && L.find(k=>k===FOOT.left.key)) || stoBest(); } return carKey==='jack'? (FOOT.ownKey||'p307') : CAR_MODELS[carKey].npc? 'p307' : carKey; }

/* ---------- čakania ---------- */
function stoUntil(fn){
  const run=STO.run; return new Promise((res,rej)=>{ if(STO.failed!==null){ rej({ fail:STO.failed }); return; } STO.W.push({ run, fn, res, rej }); });
}
function stoWait(t){ return stoUntil(dt=>(t-=dt)<=0); }
function stoFail(why){ if(!STO.on || STO.failed!==null) return; STO.failed=why||'Nevyšlo to'; const L=STO.W.splice(0); for(const w of L) w.rej({ fail:STO.failed }); }
function stoWaitsStep(dt){
  const out=w=>{ const k=STO.W.indexOf(w); if(k>=0) STO.W.splice(k,1); return k>=0; };
  for(const w of STO.W.slice()){ if(!STO.W.includes(w)) continue; if(w.run!==STO.run){ out(w); w.rej(STO_ABORT); continue; }
    let r; try{ r=w.fn(dt); }catch(e){ if(out(w)) w.rej(e); continue; } if(r && out(w)) w.res(r); }
}

/* ---------- priebeh misie ---------- */
function stoStart(id, ph){ const M=STO_MIS.find(m=>m.id===id); if(!M || state==='loading' || state==='dev') return; stoRun(M,ph||0,true); }
async function stoRun(M, ph, fresh){
  const d=STO.d, keep=!fresh, V0=fresh? stoVehNow() : null; if(STP.in && STO.el) STO.el.stoFade.classList.add('fill'); stoContactsOff(); stoHomeOff(); HIST.stay= !!M.hist && HIST.on && HIST.year===M.hist; stoClean(); HIST.stay=false; const run=++STO.run; if(JET.on) setStartPlace('levice'); misStop(); raceStop();
  Object.assign(STO,{ on:true, M, ph, cp:ph, failed:null, dead:false, d:keep? d : {}, t:0, tr:-1 }); if(fresh){ STO.own=stoOwnKey(); STO.v0=V0; }
  ARMS.noAlarm=true; ARMS.onWreck=stoWreck; const S=STO.S=stoApi(run); document.body.classList.add('stoRun'); stoHud();
  try{
    for(let i=ph;i<M.ph.length;i++){ const P=M.ph[i], N=M.ph[i+1], go=P.trip && (i>ph || (fresh && !i)); let V=null; STO.ph=i;
      if(go){ STO.tr=i; if(!i) stoTitle(M); const got=await stoTrip(S,P.trip); if(run!==STO.run) return; STO.tr=-1; if(carKey===STO.own) STO.v0=stoVehNow(); if(got){ STO.cp=i; await P.run(S); if(run!==STO.run) return; continue; } V=FOOT.on? { x:FOOT.park.x, z:FOOT.park.z, h:FOOT.park.h } : { x:car.x, z:car.z, h:car.h }; }
      if(P.at) STO.cp=i;
      if(P.at && (i===ph || P.cut || go)){ await stoFade(true); if(run!==STO.run) return; if(state!=='cine') state='drive'; await P.at(S); if(FOOT.on && Math.abs(FOOT.park.x)>5e4){ if(V && Math.abs(V.x)<5e4 && !STO.park.some(p=>p.on && p.key===carKey)) stoParkOwn(V); else if(N && N.trip && !N.trip.veh) stoOwnCar(); } stoKeepCar(); if(!HIST.on) await tilesFill(car.x,car.z,()=>run===STO.run); await stoWait(.25); if(fresh && i===ph && !go) stoTitle(M); if(!P.dark) stoFade(false); }
      await P.run(S); if(run!==STO.run) return; }
    stoPassed(M);
  }catch(e){ if(e===STO_ABORT || run!==STO.run) return; if(e && e.fail!==undefined){ stoFailed(e.fail); return; } loopFail(e); stoFailed('V misii nastala chyba.'); }
}
/* Cesta na miesto ďalšej časti: hráč sa tam dostane sám, časť s `trip` sa nikdy nezačína presunom. T = { x, z, txt, sub, r, foot } alebo funkcia, ktorá to vráti;
   `at` potom len pripraví scénu na mieste. T.veh = vozidlo misie, ktoré už stojí obďaleč: stačí nastúpiť a `at` sa vynechá (vráti true). */
// kde hráč nechal vozidlo, na ktorom prišiel (STO.v0): cez misiu tam stojí zamknuté a po nej ho tam nájde
function stoVehNow(){ if(JET.on || HIST.on) return null; const P=FOOT.on? FOOT.park : car; return Math.abs(P.x)<5e4? { x:P.x, z:P.z, h:P.h } : null; }
function stoKeepCar(){ const k=STO.own, V=STO.v0; if(!V || HIST.on || carKey===k || !CAR_MODELS[k] || !CAR_MODELS[k].kit || STO.park.some(p=>p.key===k) || STO.home) return; stoPark(k,V.x,V.z,V.h,{ lock:true }); }
async function stoTrip(S, T){
  if(typeof T==='function') T=T(S); if(T.veh){ const L=STO.park.find(p=>p.key===T.veh); if(L){ L.lock=false; await S.goto(()=>L.on? L : { x:car.x, z:car.z },{ txt:T.txt, sub:T.sub, veh:T.veh, r:9e3 }); return true; } }
  await S.goto({ x:T.x, z:T.z },{ txt:T.txt, sub:T.sub, r:T.r||12, foot:T.foot, stop:true, cond:()=>{ if(!POLICE.on) return true; STO.obj='Najprv sa zbav polície'; return false; } }); return false;
}
function stoPassed(M){
  const V=STO.sv, first=!V.done[M.id], R=M.gain||{}, had=stoOffer().map(q=>q.id); V.done[M.id]=(V.done[M.id]||0)+1; stoJoin(V); if(first){ V.eur+=R.eur||0; V.c+=R.c||0; V.d+=R.d||0; if(R.car && STO.mode) STO.own=stoGainCar(M); } stoSave();
  stoClean(); stoCineOff(); STO.tEnd=performance.now(); stoFade(false); if(M.own) stoOwnCar(); stoOwnNear(); stoHomeStep();
  if(!M.quiet){ stoEndCard('Misia splnená',M.name+(first && R.eur!==undefined? ' · '+(R.eur>=0? '+' : '−')+Math.abs(R.eur).toLocaleString('sk-SK',{ minimumFractionDigits:R.eur%1? 2 : 0 })+' €' : ''),true); stoJingle(true); }
  const run=STO.run; setTimeout(()=>{ if(run===STO.run && !STO.on) stoNews(had,first? { car:stoGainCar(M), arm:R.arm } : {},M.tip); },M.quiet? 700 : 4700);
}
// po misii: čo hráč získal a či sa otvorila nová misia (kde je, ukazuje len mapa)
function stoNews(had, R, tip){
  if(!STO.mode) return; if(state!=='drive'){ const run=STO.run; setTimeout(()=>{ if(run===STO.run && !STO.on) stoNews(had,R,tip); },600); return; }      // pauza alebo mapa: správa počká
  const L=STO.L=stoOffer(), N=L.find(M=>!had.includes(M.id)), got=[R.car && CAR_MODELS[R.car].name, R.arm && FOOT_WPN[R.arm].name].filter(Boolean);
  if(got.length) showMsg('Tvoje: '+got.join(' · '),4200); else if(tip) showMsg(IS_TOUCH? stoTouchTxt(tip) : tip,6500); 
  if(!L.length) showMsg('Príbeh je dohraný. Mesto, vozidlá aj zbrane ti ostávajú.',6500); else if(N && !tip) showMsg((got.length? 'Tvoje: '+got.join(' · ')+' · ' : '')+'Nová misia je na mape',4200);
}
function stoKm(d){ return d<950? Math.max(10,Math.round(d/10)*10)+' m' : (d/1000).toFixed(1).replace('.',',')+' km'; }
async function stoFailed(why){
  const M=STO.M, cp=STO.cp, dead=STO.dead, first=STO.tr===0; if(!M) return; const run=STO.run; stoCineOff(); if(state==='arrest') state='drive'; stoHudOff(); stoEndCard('Misia neúspešná',why,false); stoJingle(false); stopPolice(); POLICE.next=hits+5;
  await new Promise(r=>setTimeout(r,2100)); if(run!==STO.run) return; if(state==='paused') gameResume(); if(state!=='drive') return;
  gameAsk('<b>'+why+'</b><br><br>Skúsiť znova od posledného kontrolného bodu?',()=>{ stoRun(M,cp,first); },()=>{ const f=dead; stoStop(); if(M.own) stoOwnCar(); stoOwnNear(); FOOT.hp=100; footAmmoHud(); if(f) phantomHospitalRelease(); });
}
// zrušenie misie (menu, iné miesto, nová misia)
function stoStop(){ if(!STO.on && !STO.cine) return; STO.run++; stoCineOff(); stoClean(); stoWaitsStep(0); STO.tEnd=performance.now(); if(STO.el) STO.el.stoFade.classList.remove('on'); }      // aj počas čierneho prechodu, inak by obraz ostal čierny
// vec v oboch rukách hráča pešo (null = položiť)
function stoCarry(o){ const F=FOOT; if(F.carry && F.carry.parent) F.carry.parent.remove(F.carry); F.carry=o||null; F.carryT=0; if(o){ o.position.set(0,1.02,.42); o.rotation.set(0,0,0); F.g.add(o); if(F.P) F.P.gun.visible=F.P.smg.visible=F.P.torch.visible=false; } else footWeaponModel(); }
function stoClean(){
  if(FOOT.carry) stoCarry(null); STO.lend={}; footWpnFit(); stpClean();
  if(STO.barH){ const { C,x,z }=STO.barH; C.x=x; C.z=z; C.y=stoSpotY(x,z); C.kn=null; C.g.position.set(x,C.y+ROAD_Y,z); STO.barH=null; }      // Hummer späť pred Deska bar (stmOsadaCars)
  STO.on=false; STO.failed=null; if(ARMS.noAlarm){ if(POLICE.on) stopPolice(); armsClear(); } ARMS.noAlarm=false; ARMS.onWreck=null; BMX.onBank=null; BVP.alarm=0;
  for(const A of STO.men) actFree(A); STO.men.length=0; STO.acts.clear(); STO.foes.length=0; for(const C of STO.cars.slice()) stoCarFree(C); for(const P of STO.park.slice()) stoParkFree(P);
  for(const o of STO.props){ if(o.parent) o.parent.remove(o); o.traverse(q=>{ if(q.geometry && !q.geometry.userData.shared) q.geometry.dispose(); }); } STO.props.length=0; for(const b of STO.boxes) if(b.B) b.B.ghost=true; STO.boxes.length=0;
  for(const p of STO.hid||[]) { p.st='stand'; p.g.visible=true; } STO.hid=null; xmsStory(false); STO.F.length=0; STO.cq.length=0; STO.call=null; STO.care=null; STO.timer=null; STO.bar=null; STO.hold=0; STO.obj=STO.sub=''; stoMark(null); voxStop(); voxSubOff(); stoHudOff(); document.body.classList.remove('stoRun'); STO.M=null; STO.dead=false; hsmClear(); wbdFoesClear(); if(HIST.on && !HIST.stay) histLeave(); if(FOOT.dead){ FOOT.dead=false; FOOT.downT=0; FOOT.tilt=0; }
}
// prehra v boji alebo zatknutie: namiesto nemocnice / stanice opakovanie misie; startPolice({ caught:fn }) = misia má pre chytenie vlastný priebeh a nekončí sa
function stoDown(why){ if(!STO.on) return false; const F=FOOT; F.dead=true; STO.dead=true; F.hp=0; F.fire=false; F.aimHeld=false; F.downT=99; footAmmoHud(); stoFail(why||'Zastrelili ťa'); return true; }
function stoBusted(){ if(!STO.on) return false; if(POLICE.caught){ POLICE.caughtT=0; POLICE.caught(); return true; } const w=POLICE.bust; stopPolice(); car.vx=car.vz=0; stoFail(w||'Zatkla ťa polícia'); return true; }
function stoWreck(who){ if(STO.M && STO.M.wreckOk) return false; stoFail(HIST.on? 'Lietadlo je zničené' : 'Vozidlo je na šrot'); return true; }

/* ---------- presun hráča ---------- */
function stoSpotY(x,z){ return surfaceH(x,z,groundH(x,z)).h; }
// vozidlom: key z CAR_MODELS; h v radiánoch
function stoDrive(key, x, z, h){
  for(const P of STO.park.slice()) if(P.key===key){ P.on=false; STO.park.splice(STO.park.indexOf(P),1); }      // zaparkované vozidlo misie si hráč práve berie
  if(STO.home) STO.home.cars=STO.home.cars.filter(P=>P.key!==key);
  if(JET.on) setStartPlace('levice'); footEnter(true,false); footLeftClear(); if(carKey!==key || !carGroup.visible){ FOOT.swap=true; try{ useCar(key,true); }finally{ FOOT.swap=false; } } if(FOOT.parkC) { const C=FOOT.parkC; FOOT.parkC=null; if(key!=='jack') footJackRelease(C); }
  placeCar(x,z,h); car.y=stoSpotY(x,z); carGroup.visible=true; if(CAR.extra) for(const o of CAR.extra) o.visible=true; if(CAR.enter) CAR.enter(); VHP.hp=100; VHP.t=9; vehHpHud(); FOOT.hp=100; look.yaw=look.pitch=0; camera.fov=58;
}
// pešo: vlastné vozidlo sa odstaví na najbližšiu cestu (P = presné miesto, false = mimo dohľadu)
function stoFoot(x, z, h, P){
  if(JET.on) setStartPlace('levice'); footEnter(true,false); footLeftClear(); const st=state, cl=CAR.canLeave; state='drive'; placeCar(x,z,h); car.vx=car.vz=0; CAR.canLeave=null; footExit(); CAR.canLeave=cl; state=st; elMsg.classList.remove('show');
  const F=FOOT; car.x=x; car.z=z; car.y=stoSpotY(x,z); car.h=h; Object.assign(F,{ aim:h, body:h, pitch:-.06, hp:100, dead:false, downT:0, tilt:0 }); footAmmoHud(); const Q= P===false? { x:-9e4, z:-9e4, h:0 } : P||stoCarSpot(x,z); stoParkOwn(Q); camPos.set(x-Math.cos(h)*4,car.y+2,z-Math.sin(h)*4);
}
// vlastné vozidlo odložené mimo sveta (scény misií) sa po misii vráti k hráčovi, inak by ostal navždy pešo
function stoOwnNear(){ if(FOOT.on && Math.abs(FOOT.park.x)>5e4) stoParkOwn(stoCarSpot(car.x,car.z)); }
function stoParkOwn(Q){ pkdClear(Q.x,Q.z,4.5); const F=FOOT, y= Math.abs(Q.x)>5e4? 0 : stoSpotY(Q.x,Q.z); Object.assign(F.park,{ x:Q.x, z:Q.z, h:Q.h, y, y0:y+ROAD_Y }); carGroup.visible=Math.abs(Q.x)<5e4; carGroup.position.set(Q.x,y+ROAD_Y,Q.z); carGroup.rotation.set(0,Math.PI/2-Q.h,0); if(CAR.extra) for(const o of CAR.extra) o.visible=carGroup.visible; }
// miesto pri ceste 7–70 m od bodu
function stoCarSpot(x, z){
  let b=null; for(const s of WORLD.roadGrid.query(x,z,[])){ if(!s.road || s.road.bridge || (RANK[s.road.hw]??9)>8) continue; const q=segClosest(x,z,s.ax,s.az,s.bx,s.bz), h=Math.atan2(s.bz-s.az,s.bx-s.ax), w=(roadHW(s.road)||3)-1.1;
    for(const k of [-1,1]) for(const u of [0,9,-9,18,-18]){ const X=q.x-Math.sin(h)*w*k+Math.cos(h)*u, Z=q.z+Math.cos(h)*w*k+Math.sin(h)*u, d=Math.hypot(X-x,Z-z); if(d<6 || inBuilding(X,Z)) continue; const sc=d+(d<8? 6 : 0); if(!b || sc<b.sc) b={ x:X, z:Z, h:k>0? h : h+Math.PI, sc }; } }
  return b||{ x:x+9, z:z+3, h:0 };
}
// vlastné auto po misii (limuzína a podobne ostali v príbehu)
function stoOwnCar(){
  const k=STO.own&&CAR_MODELS[STO.own]? STO.own : 'p307', V=STO.v0 && Math.hypot(STO.v0.x-car.x,STO.v0.z-car.z)<300? STO.v0 : null, x=car.x, z=car.z, h=car.h;      // V: hráč ho nechal neďaleko, ostane tam
  if(FOOT.on){ if(carKey!==k){ FOOT.swap=true; try{ footEnter(true,false); useCar(k,true); }finally{ FOOT.swap=false; } stoFoot(x,z,h,V||undefined); } else if(Math.hypot(FOOT.park.x-x,FOOT.park.z-z)>250) stoParkOwn(V||stoCarSpot(x,z)); }
  else if(carKey!==k){ if(V){ stoDrive(k,V.x,V.z,V.h); stoFoot(x,z,h,V); } else { const Q=stoCarSpot(x,z); stoDrive(k,Q.x,Q.z,Q.h); } }
}

/* ---------- zaparkované vozidlo misie (E = nastúpiť) ---------- */
function stoPark(key, x, z, h, o){ STO.park=STO.park.filter(p=>p.key!==key); const P=stoParkKit(key,x,z,h,o); if(P) STO.park.push(P); return P; }
function stoParkKit(key, x, z, h, o){
  const M=CAR_MODELS[key], K=M.kit, y=stoSpotY(x,z), P=Object.assign({ key, x, z, h, y, hl:K.hl, hw:K.hw, on:true },o||{}); if(carKey===key && !FOOT.on) return null; if(carKey===key) stoParkOwn({ x:-9e4, z:-9e4, h:0 }); if(key==='bmx') K.leave();   // bicykel bez jazdca
  pkdClear(x,z,4.5); K.group.visible=true; K.group.position.set(x,y+ROAD_Y,z); K.group.rotation.set(0,Math.PI/2-h,0); if(K.lights){ K.lights.last=undefined; K.lights(false); }
  if(K.extra && K.tick){ const c={ x:car.x, z:car.z, h:car.h, y:car.y, vx:car.vx, vz:car.vz }; Object.assign(car,{ x, z, h, y, vx:0, vz:0 }); K.tick(.016); Object.assign(car,c); for(const e of K.extra) e.visible=true; }
  return P;
}
function stoParkFree(P){ const i=STO.park.indexOf(P); if(i>=0) STO.park.splice(i,1); if(!P.on) return; const K=CAR_MODELS[P.key].kit; if(K.group!==carGroup){ K.group.visible=false; if(K.extra) for(const e of K.extra) e.visible=false; } }
function stoBoardFind(add){ for(const L of [STO.park,STO.home? STO.home.cars : []]) for(const P of L) if(P.on && !P.lock) add(P,0,()=>{ P.on=false; const i=L.indexOf(P); if(i>=0) L.splice(i,1); return P.key; },2.6); }
// hráč (kruh R) proti zaparkovaným vozidlám a prekážkam misie
function stoCollide(R){ if(STO.home){ for(const P of STO.home.cars) footBoxPush(P,R,1); footBoxPush(STO.home.seat,R,1); } for(const P of STO.park) if(P.on) footBoxPush(P,R,1); for(const b of STO.boxes) if(!b.off && !b.B) footBoxPush(b,R,1); for(const C of STO.cars) if(C.tg && C.active) footBoxPush({ x:C.thx, z:C.thz, h:C.thh, y:C.y, hl:TRV.L/2, hw:1.3 },R,1); }

/* ---------- autá príbehu ---------- */
function stoCarKit(kind, plain){
  let C; if(kind==='hummer') C=trafficMakeHummer(plain? 'plain' : 'eagle'); else if(kind==='phantom') C=trafficMakePhantom(); else if(kind==='patricia'){ C=trafficMakeCar(CAR_MODELS.police.kit,70+STO.cars.length); }
  else{ const K=CAR_MODELS[kind].kit, g=K.group.clone(true), A=[], B=[]; K.group.traverse(o=>A.push(o)); g.traverse(o=>B.push(o)); const map=new Map(A.map((o,k)=>[o,B[k]])); for(const o of B.filter(o=>o.isSprite)) o.parent.remove(o); for(const o of B) if(o.userData._dc){ o.layers.mask|=o.userData._dc; o.userData._dc=0; }      // vzor môže byť práve skrytý pre vzdialenosť (detailCullUpdate)
    for(const o of [K.flame,K.modelFlame,K.pops]) if(o && map.get(o)) map.get(o).visible=false; const m={}; for(const nm of ['tail','headReflector','paint']) if(K.mats && K.mats[nm]) m[nm]=K.mats[nm].clone(); g.traverse(o=>{ if(o.isMesh) for(const nm in m) if(o.material===K.mats[nm]) o.material=m[nm]; });
    C={ g, body:map.get(K.body)||null, wheels:K.wheels.map(w=>map.get(w)).filter(Boolean), steer:K.steer.map(w=>map.get(w)).filter(Boolean), paint:m.paint||null, tail:m.tail||null, head:m.headReflector||null, wr:K.wr||.32, hl:K.hl, hw:K.hw, mass:CAR_MODELS[kind].mass||1 };
    if(kind==='truck' && K.extra){ C.tg=K.extra[0].clone(true); for(const o of [...C.tg.children]) if(o.isSprite) C.tg.remove(o); scene.add(C.tg); C.hl=3.4; C.hw=1.3; } }
  C.phantom=false; C.kind=kind; if(!C.g.parent) scene.add(C.g); return C;
}
/* o: { mode:'park'|'path'|'flee'|'chase'|'follow', pts, v (max. rýchlosť m/s), hp, gun:{ dmg, range, rate, at() }, color, onDead, onEnd, name, near (gumový pás), who, ff, fling:{ x, z } (výbuch odhodí vrak, napr. z cesty) } */
function stoCar(kind, x, z, h, o){
  const plain=kind==='hummer' && !!o && o.color!==undefined && o.color!==0xffffff, pk=kind+(plain? '1' : '');      // polep s orlom má len biely Hummer
  const pool=STO.cpool[pk]||(STO.cpool[pk]=[]); let C=pool.find(c=>!c.sto); if(!C){ C=stoCarKit(kind,plain); pool.push(C); } dmgRepair(C.g);
  const s=Object.assign({ mode:'park', v:20, hp:16, pts:null },o||{}); s.hp0=s.hp; Object.assign(C,{ sto:s, rival:true, active:true, x, z, h, y:stoSpotY(x,z), v:s.v0||0, kn:null, flat:null, crashV:0, shockT:0, brake:false, pts:null, pi:0, steerA:0, revT:0, stuckT:0, gunT:1.5+Math.random(), burst:0, fixed:true, npcK:'sto'+(stoCar.n=(stoCar.n||0)+1) });
  if(C.paint && s.color!==undefined && C.paint.color) C.paint.color.setHex(s.color); C.g.visible=true; C.g.position.set(x,C.y,z); C.g.rotation.set(0,Math.PI/2-h,0); if(C.tg){ C.tx=undefined; stoTrailer(C,.016); C.tg.visible=true; } TRAFFIC.cars.push(C); STO.cars.push(C); pkdClear(x,z,4.5); return C;
}
function stoCarFree(C){ let i=STO.cars.indexOf(C); if(i>=0) STO.cars.splice(i,1); i=TRAFFIC.cars.indexOf(C); if(i>=0) TRAFFIC.cars.splice(i,1); C.active=false; C.g.visible=false; if(C.tg) C.tg.visible=false; C.sto=null; C.kn=null; FOOT.hits.delete(C); }
// príves za ťahačom NPC kamióna (rovnaká geometria ako truckCarKit)
function stoTrailer(C, dt){
  const fx=Math.cos(C.h), fz=Math.sin(C.h), kx=C.x+fx*truckKitKing(), kz=C.z+fz*truckKitKing(); if(C.tx===undefined){ C.tx=kx-fx*TRV.AXLE; C.tz=kz-fz*TRV.AXLE; }
  const hT=Math.atan2(kz-C.tz,kx-C.tx), ux=Math.cos(hT), uz=Math.sin(hT); C.tx=kx-ux*TRV.AXLE; C.tz=kz-uz*TRV.AXLE; const mx=kx-ux*TRV.KING, mz=kz-uz*TRV.KING, a=surfaceH(mx+ux*TRV.L*.45,mz+uz*TRV.L*.45,C.y).h, b=surfaceH(mx-ux*TRV.L*.45,mz-uz*TRV.L*.45,C.y).h;
  C.tg.position.set(mx,(a+b)/2+ROAD_Y,mz); C.tg.rotation.order='YXZ'; C.tg.rotation.set(-Math.atan2(a-b,TRV.L*.9),Math.PI/2-hT,0); C.thx=mx; C.thz=mz; C.thh=hT;
}
// zásah strelou alebo nárazom
function stoCarHit(C, dmg, at, own){
  const s=C.sto; if(!s || s.dead || own==='enemy' && s.gun) return; if(own!=='enemy' && at && s.ff!==undefined) dmg*=s.ff; s.hp-=dmg; s.hitT=.5; if(s.onHit) s.onHit(C,dmg); if(s.hp>0){ if(s.hp<s.hp0*.4 && Math.random()<.5) armsPuff(C.x+Math.cos(C.h)*1.6,C.y+1.1,C.z+Math.sin(C.h)*1.6,0x55534f,.5,1.8,1.4,1.4,.6); return; }      // ff: koľko uberú vlastné strely (chránené autá)
  s.dead=true; s.mode='park'; if(s.soft){ if(s.onDead) s.onDead(C); return; }                          // soft: auto len zastaví (posádka má prežiť)
  const p=new THREE.Vector3(C.x,C.y+1,C.z), q=s.fling||{ x:0, z:0 }; footBoomFx(p,1); C.g.position.x+=q.x; C.g.position.z+=q.z; try{ rescueWreck(C.tg? [C.g,C.tg] : [C.g],{ x:C.x+q.x, z:C.z+q.z, y:C.y, h:C.h, hl:C.hl, hw:C.hw, ht:1.5 },1); }catch(e){} C.active=false; C.g.visible=false; if(C.tg) C.tg.visible=false; const f=s.onDead; if(f) f(C);
}
function stoCarStep(C, dt, live){
  if(!live) return; const s=C.sto; if(!s) return; if(s.hitT>0) s.hitT-=dt; const dP=Math.hypot(car.x-C.x,car.z-C.z); s.dist=dP;
  if(C.crashV){ const v=C.crashV; C.crashV=0; if(v>4 && !s.tough){ stoCarHit(C,(v-3)*.55*Math.min(3,physPlayerMass()),null); if(!C.active) return; } }
  if(C.kn && s.mode!=='park' && !s.dead && Math.hypot(C.kn.vx,C.kn.vz)<5.5 && Math.abs(C.kn.w)<1.4){ const K=C.kn; C.h+=K.w*dt; C.v=Math.max(0,K.vx*Math.cos(C.h)+K.vz*Math.sin(C.h)); C.kn=null; s.near2=true; }   // len sa oň niekto opiera: ide ďalej, inak by ho tlačenie držalo na mieste
  if(C.kn){ const K=C.kn, sp=Math.hypot(K.vx,K.vz); if(sp>.05){ const dec=Math.min(sp,8*dt); K.vx-=K.vx/sp*dec; K.vz-=K.vz/sp*dec; } K.w*=Math.exp(-dt*2.4); if(Math.abs(K.w)<.05) K.w=0; const nx=C.x+K.vx*dt, nz=C.z+K.vz*dt; if(inBuildingY(nx,nz,C.y)){ K.vx*=-.3; K.vz*=-.3; K.w*=.5; } else{ C.x=nx; C.z=nz; } if(s.mode==='chase' && dP<260){ stoCarSolid(C,s,dP); if(!C.active) return; }
    C.h+=K.w*dt; C.v=Math.hypot(K.vx,K.vz); C.steerA=0; K.t+=dt; if(C.v<(s.mode==='park'? .2 : 5.5) || K.t>1.6){ C.kn=null; if(s.mode==='park') C.v=0; else C.v*=Math.max(0,Math.cos(Math.atan2(K.vz,K.vx)-C.h)); C.pi=0; s.near2=true; } C.y+=(surfaceH(C.x,C.z,C.y).h-C.y)*Math.min(1,dt*10); if(C.tg) stoTrailer(C,dt); return; }
  if(s.mode==='park' || s.stop){ C.v=Math.max(0,C.v-(s.dead? 7 : 9)*dt); C.brake=C.v>.3; C.x+=Math.cos(C.h)*C.v*dt; C.z+=Math.sin(C.h)*C.v*dt; }
  else{ stoCarDrive(C,s,dt,dP); if(!C.active) return; }
  C.y+=(surfaceH(C.x,C.z,C.y).h-C.y)*Math.min(1,dt*10); if(C.tg) stoTrailer(C,dt); if(s.gun && !s.dead) stoCarGun(C,s,dt,dP);
}
// prekážky okolo auta príbehu: všetky vozidlá, náves hráča, vozidlá a rekvizity misie
function stoSolids(C, R){
  const L=[], add=(b,vx,vz,o)=>{ if(Math.abs(b.x-C.x)<R+b.hl && Math.abs(b.z-C.z)<R+b.hl && Math.abs((b.y||0)-C.y)<2.5) L.push({ x:b.x, z:b.z, h:b.h, hl:b.hl, hw:b.hw, vx, vz, o }); };
  for(const b of armsVeh()){ const o=b.o; if(o===C || !o || o===car) continue; if(b.kind==='traffic'){ if(!o.active && !o.pkd) continue; const v=o.kn? 0 : o.v||0; add({ x:o.x, z:o.z, y:b.y, h:o.h, hl:b.hl, hw:b.hw },o.kn? o.kn.vx : Math.cos(o.h)*v,o.kn? o.kn.vz : Math.sin(o.h)*v,o.pkd && !o.live? null : o); } else{ const v=typeof o.v==='number'? o.v : 0; add(b,Math.cos(b.h)*v,Math.sin(b.h)*v,null); } }
  if(!FOOT.on && carKey==='truck' && CAR.extra){ const g=CAR.extra[0]; add({ x:g.position.x, z:g.position.z, y:car.y, h:Math.PI/2-g.rotation.y, hl:TRV.HL, hw:TRV.HW },car.vx,car.vz,null); }
  for(const P of STO.park) if(P.on) add(P,0,0,null); for(const b of STO.boxes) if(!b.off && !b.B) add(b,0,0,null); return L;
}
// vyhýbanie prenasledovateľa: o koľko metrov vybočiť (+ vpravo) a akou rýchlosťou ísť; rozhoduje sa 4× za sekundu, preto sa dá vlákať do premávky
function stoCarAvoid(C, s, tx, tz, dt){
  if((s.avT=(s.avT||0)-dt)>0) return; s.avT=.25; const a=Math.atan2(tz-C.z,tx-C.x), fx=Math.cos(a), fz=Math.sin(a), look=9+C.v*1.2, L=stoSolids(C,look+4); let best=null;
  for(const dl of [0,2.2,-2.2,3.9,-3.9]){ let t=9, v=99, g0=99; for(const b of L){ const dx=b.x-C.x, dz=b.z-C.z, c=Math.abs(Math.cos(b.h-a)), n=Math.abs(Math.sin(b.h-a)), al=dx*fx+dz*fz, la=-dx*fz+dz*fx-dl, g=al-b.hl*c-b.hw*n-C.hl; if(al<=0 || g>look || Math.abs(la)>C.hw+b.hl*n+b.hw*c+.35) continue; const bv=b.vx*fx+b.vz*fz, w=Math.max(0,g)/Math.max(.5,C.v-bv); if(w<t){ t=w; v=bv; g0=g; } }
    if(dl && inBuildingY(C.x+fx*9-fz*dl,C.z+fz*9+fx*dl,C.y)) t=0; const q=Math.min(t,1.6)-Math.abs(dl)*.04-Math.abs(dl-(s.dl||0))*.02; if(!best || q>best.q) best={ q, t, dl, v, g:g0 }; }
  s.dl=best.dl; s.av=best.t<1? Math.max(3,best.v+best.g*1.1) : 1e9;
}
// ráz do prekážky: n = smer od nej k autu, m = jej hmotnosť; vráti silu nárazu (m/s)
function stoCarBump(C, s, nx, nz, m, ox, oz, dP){
  const K=C.kn, vx=K? K.vx : Math.cos(C.h)*C.v, vz=K? K.vz : Math.sin(C.h)*C.v, vn=(vx-ox)*nx+(vz-oz)*nz; if(vn>=0) return 0; const mc=C.mass||1, j=-1.2*vn*m/(m+mc), ux=vx+nx*j, uz=vz+nz*j;
  if(K){ K.vx=ux; K.vz=uz; } else{ const v=ux*Math.cos(C.h)+uz*Math.sin(C.h); C.v=Math.max(-2,v); if(-vn>4 && C.v<4 && !(C.revT>0)){ C.stuckT=0; C.revT=1.1; s.blind=4; s.near2=true; s.rp=0; } }      // čelne: cúvne a chvíľu ide po ceste, nie priamo na hráča do tej istej prekážky
  if(-vn>3){ if(dP<90) thud(Math.min(1,-vn/16)*(1-dP/110)); dmgHit(C.g,C.h,-nx,-nz,-vn*m/(m+mc),ux,uz,C.y); } if(-vn>6 && !s.tough) stoCarHit(C,(-vn-5)*.8*m/(m+mc),null); return -vn;
}
// pevné prekážky prenasledovateľa: vozidlá sa odrazia podľa hmotnosti, strom, lampa a stĺp ho zastavia
function stoCarSolid(C, s, dP){
  const cx=Math.cos(C.h), cz=Math.sin(C.h), put=(x,z)=>{ if(!inBuildingY(x,z,C.y)){ C.x=x; C.z=z; } };
  for(const b of stoSolids(C,C.hl+2)){ const bx=Math.cos(b.h), bz=Math.sin(b.h), dx=C.x-b.x, dz=C.z-b.z; let dep=1e9, nx=0, nz=0;
    for(const [ux,uz] of [[cx,cz],[-cz,cx],[bx,bz],[-bz,bx]]){ const d=dx*ux+dz*uz, p=C.hl*Math.abs(cx*ux+cz*uz)+C.hw*Math.abs(cx*uz-cz*ux)+b.hl*Math.abs(bx*ux+bz*uz)+b.hw*Math.abs(bx*uz-bz*ux)-Math.abs(d); if(p<dep){ dep=p; const k=d<0? -1 : 1; nx=ux*k; nz=uz*k; } if(p<=0) break; }
    if(dep<=0) continue; const o=b.o, m=o? (o.tg? 9 : o.mass||1) : 9, mc=C.mass||1; put(C.x+nx*dep*m/(m+mc),C.z+nz*dep*m/(m+mc)); const v=stoCarBump(C,s,nx,nz,m,b.vx,b.vz,dP); if(!C.active) return;
    if(o && m<9 && (v>1.2 || o.kn)){ const j=1.2*v*mc/(m+mc), K=o.kn||(o.kn={ vx:b.vx, vz:b.vz, w:0, t:0 }); K.vx-=nx*j; K.vz-=nz*j; K.w=Math.max(-2.5,Math.min(2.5,K.w+(nx*bz-nz*bx)*j*.12)); K.t=0; o.v=Math.hypot(K.vx,K.vz); o.brake=true; if(!o.pkd && !inBuildingY(o.x-nx*dep*mc/(m+mc),o.z-nz*dep*mc/(m+mc),C.y)){ o.x-=nx*dep*mc/(m+mc); o.z-=nz*dep*mc/(m+mc); } } }
  const R=C.hw+.1, L=[]; for(const f of [C.hl-R,R-C.hl]){ const x=C.x+cx*f, z=C.z+cz*f; L.length=0; if(WORLD.treeGrid) for(const t of WORLD.treeGrid.query(x,z,[])) if(!t.fallen && !t._fallDir && C.y-groundH(t.x,t.z)<2.5) L.push([t.x,t.z,t.r]);
    for(const b of WORLD.bldGrid.query(x,z,[])) if(b.knock && !b.ghost && !b.knock.fallen && !b.knock._fallDir && C.y-groundH(b.cx,b.cz)<3) L.push([b.cx,b.cz,.2]);
    for(const [tx,tz,tr] of L){ const dx=C.x+cx*f-tx, dz=C.z+cz*f-tz, d=Math.hypot(dx,dz)||.01, q=R+tr-d; if(q<=0) continue; put(C.x+dx/d*q,C.z+dz/d*q); stoCarBump(C,s,dx/d,dz/d,40,0,0,dP); if(!C.active) return; } }
}
function stoCarDrive(C, s, dt, dP){
  let tx, tz, turn=0, vm=s.v, end=1e9; const T= s.mode==='chase'? (s.at? s.at() : { x:car.x+car.vx*.3, z:car.z+car.vz*.3, v:Math.hypot(car.vx,car.vz) }) : null;
  if(T){ const d=Math.hypot(T.x-C.x,T.z-C.z), see=d<45 && !(s.blind>0) && !losBlocked(C.x,C.z,T.x,T.z); if(s.blind>0) s.blind-=dt; s.rp=(s.rp||0)-dt; if(!see && (s.rp<=0 || !s.pts)){ s.rp=1.4; s.pts=stoPath(C,T); C.pi=0; }
    vm= see? Math.min(s.v,(T.v||0)+(d>(s.gap||9)? 4+d*.35 : (d-(s.gap||9)*.7)*1.5)) : s.v*1.12; if(see){ tx=T.x; tz=T.z; if(s.side){ const q=Math.atan2(car.vz,car.vx); if(d<26 && (T.v||0)>6){ tx+=-Math.sin(q)*s.side*3.4; tz+=Math.cos(q)*s.side*3.4; } } } }
  if(tx===undefined){ if(!s.pts || s.pts.length<2){ C.v=Math.max(0,C.v-8*dt); return; } if(s.near2){ s.near2=false; let bi=0, bd=1e18; for(let k=0;k<s.pts.length-1;k++){ const c=segClosest(C.x,C.z,s.pts[k].x,s.pts[k].z,s.pts[k+1].x,s.pts[k+1].z); if(c.d<bd){ bd=c.d; bi=k; } } C.pi=bi; }
    const f=followPath(C,s.pts,4+C.v*.38,10+C.v*1.05), E=s.pts[s.pts.length-1]; tx=f.x; tz=f.z; turn=f.turn; end=Math.hypot(E.x-C.x,E.z-C.z); const last=C.pi>=s.pts.length-2;
    if(s.near && !T){ const al=(C.x-car.x)*Math.cos(C.h)+(C.z-car.z)*Math.sin(C.h); vm*=al<0? 1.18 : dP>s.near? Math.max(.42,1-(dP-s.near)/240) : 1.05; }      // gumový pás: neujde mimo dosahu, ale ani nestojí
    if(last && !T){ vm=Math.min(vm,Math.sqrt(Math.max(0,2*5*(end-(s.stopAt||2))))); if(end<(s.stopAt||2)+1.2){ C.v=0; s.mode='park'; const g=s.onEnd; if(g) g(C); return; } } }
  const solid=T && dP<260; if(solid){ stoCarAvoid(C,s,tx,tz,dt); vm=Math.min(vm,s.av); if(s.dl){ const l=Math.hypot(tx-C.x,tz-C.z)||1, ux=(tx-C.x)/l, uz=(tz-C.z)/l, D=Math.max(7,Math.min(l,7+C.v*.5)); tx=C.x+ux*D-uz*s.dl; tz=C.z+uz*D+ux*s.dl; } }
  let a=Math.atan2(tz-C.z,tx-C.x)-C.h; a=Math.atan2(Math.sin(a),Math.cos(a)); const rev=C.revT>0; if(rev){ C.revT-=dt; a=-a; }
  const big=C.tg? 1.5 : 1; C.steerA+=(Math.max(-.6,Math.min(.6,a*1.6))-C.steerA)*Math.min(1,dt*7); let vt= rev? -5 : Math.min(vm,(C.tg? 5 : 7)+(vm-5)*Math.max(0,1-Math.abs(a)/1.05),(C.tg? 5 : 8)+vm*Math.max(0,1-turn/(C.tg? 1 : 1.35)));
  if(C.flat){ const n=C.flat[0]+C.flat[1]+C.flat[2]+C.flat[3]; if(n) vt=Math.min(vt,n>=2? 5 : 12); }
  if(!rev && s.polite){ const g=npcProbe(C,C.npcK,C.x,C.z,C.h,C.hl,C.hw,Math.max(3,Math.min(13,C.v*.9+2))); if(g<1e8) vt=Math.min(vt,Math.max(0,(g-1)*.9)); }
  else if(!rev && !solid) for(const o of TRAFFIC.cars){ if(o===C || !o.active || o.sto || o.kn) continue; const dx=o.x-C.x, dz=o.z-C.z; if(dx*dx+dz*dz>30) continue; const al=dx*Math.cos(C.h)+dz*Math.sin(C.h); if(al>0 && C.v>4){ const l=Math.hypot(dx,dz)||1; o.kn={ vx:dx/l*C.v*.55, vz:dz/l*C.v*.55, w:(Math.random()-.5)*2, t:0 }; C.v*=.86; if(dP<90) thud(.5); } }   // bezohľadný vodič autá odstrčí
  C.brake=vt<C.v-.6; const acc=(s.acc||6)*(C.tg? .45 : 1); C.v+=Math.max(-11*dt,Math.min(acc*dt,vt-C.v)); const ox=C.x, oz=C.z; C.h+=C.v*Math.tan(C.steerA)/(2.6*big*(C.tg? 1.4 : 1))*dt; C.x+=Math.cos(C.h)*C.v*dt; C.z+=Math.sin(C.h)*C.v*dt;
  if(dP<260 && (inBuildingY(C.x+Math.cos(C.h)*C.hl,C.z+Math.sin(C.h)*C.hl,C.y) || inBuildingY(C.x,C.z,C.y))){ C.x=ox; C.z=oz; if(solid && C.v>7 && !s.tough){ thud(.6*Math.max(0,1-dP/110)); stoCarHit(C,(C.v-5)*.8,null); if(!C.active) return; s.blind=4; } C.v*=-.15; C.stuckT+=dt*3; } if(Math.abs(C.v)<1.2 && !rev && vt>3) C.stuckT+=dt; else C.stuckT=Math.max(0,C.stuckT-dt); if(C.stuckT>1.5){ C.stuckT=0; C.revT=1.1; s.near2=true; s.rp=0; }
  if(solid) stoCarSolid(C,s,dP);
}
const _stA=new THREE.Vector3(), _stB=new THREE.Vector3(), _stD=new THREE.Vector3();
// spolujazdec strieľa z okna krátkymi dávkami
function stoCarGun(C, s, dt, dP){
  const G=s.gun, T=G.at? G.at() : null, tx=T? T.x : car.x, tz=T? T.z : car.z, ty=(T? T.y : car.y)+.9, d=Math.hypot(tx-C.x,tz-C.z); C.gunT-=dt; if(C.gunT>0 || d>(G.range||48) || d<2.5) return;
  if(C.burst<=0){ if(losBlocked(C.x,C.z,tx,tz)){ C.gunT=.5; return; } C.burst=3+(Math.random()*4|0); } C.burst--; C.gunT= C.burst>0? .12 : (G.rate||2.2)*(.7+Math.random()*.6); const sd=((tx-C.x)*-Math.sin(C.h)+(tz-C.z)*Math.cos(C.h))>0? 1 : -1;
  _stA.set(C.x-Math.sin(C.h)*sd*1.15,C.y+1.35,C.z+Math.cos(C.h)*sd*1.15); _stD.set(tx-_stA.x,ty-_stA.y,tz-_stA.z).normalize(); armsFire({ x:_stA.x, y:_stA.y, z:_stA.z, d:_stD, v:300, dmg:1, own:'enemy', spr:.075+d*.0008, life:1.2, col:0xffd890, len:6, foot:5, safe:.012, who:s.who||'strelec z auta' }).car=G.dmg||2.2; armsSound('rifle',C.x,C.z,.8); armsFlash(_stA.x,_stA.y,_stA.z,.7,.05);
}

/* ---------- trasy po cestách ---------- */
// navigačný graf: všetky cesty, jednosmerky v smere, vedľajšie a poľné cesty sú predražené, aby trasa viedla po hlavných
const STO_ROADK={ unclassified:1.05, residential:1.2, living_street:1.6, service:1.8, busway:4, track:2.8 };
function stoG(){ return STO.G||(STO.G=buildRoadGraph(()=>true,typeof busOneway==='function'? busOneway : null,r=>STO_ROADK[r.hw]||1)); }
// body trasy z a do b (cez via), posunuté do pravého pruhu
function stoPath(a, b, via){
  const P=[a,...(via||[]),b], out=[{ x:a.x, z:a.z }]; for(let k=1;k<P.length;k++){ const A=P[k-1], B=P[k]; const n=stoLeg(A,B)||[]; for(const q of n){ const l=out[out.length-1]; if(Math.hypot(q.x-l.x,q.z-l.z)>1.2) out.push(q); } } out.push({ x:b.x, z:b.z });
  // posun do pravého pruhu – na úzkej ceste menší, inak by trasa viedla po krajnici medzi stromami
  const L=out.map((p,i)=>{ if(i===0 || i===out.length-1) return p; const u=out[i-1], w=out[i+1], dx=w.x-u.x, dz=w.z-u.z, l=Math.hypot(dx,dz)||1, R=nearestRoad(p.x,p.z), k=R && R.d<2? Math.min(1.7,(R.seg.hw||3)*.42) : 1; return { x:p.x-dz/l*k, z:p.z+dx/l*k }; }); return L;
}
// voľná priama spojnica (bez budovy) – aby trasa zo dvora alebo parku neviedla cez dom
function stoOpenLine(ax, az, bx, bz){ const l=Math.hypot(bx-ax,bz-az), n=Math.min(60,Math.ceil(l/2.2)); for(let k=1;k<n;k++) if(inBuilding(ax+(bx-ax)*k/n,az+(bz-az)*k/n)) return false; return true; }
function stoNearOpen(p, G, d0){
  const C=[], R=d0+70; for(let i=0;i<G.X.length;i++){ const dx=G.X[i]-p.x, dz=G.Z[i]-p.z; if(dx<R && dx>-R && dz<R && dz>-R && G.adj[i].length){ const d=Math.hypot(dx,dz); if(d<R) C.push([d,i]); } } C.sort((a,b)=>a[0]-b[0]);
  for(let k=0;k<C.length && k<40;k++) if(stoOpenLine(p.x,p.z,G.X[C[k][1]],G.Z[C[k][1]])) return C[k][1]; return -1;
}
function stoLeg(A, B){
  const G=stoG(), N=i=>({ x:G.X[i], z:G.Z[i] }); let R=roadRoute(A,B,G);
  if(R && R.n.length){ let a=-1, b=-1; const f=N(R.n[0]), l=N(R.n[R.n.length-1]), da=Math.hypot(f.x-A.x,f.z-A.z), db=Math.hypot(l.x-B.x,l.z-B.z);
    if(R.a.off>10 && !stoOpenLine(A.x,A.z,f.x,f.z)) a=stoNearOpen(A,G,da); if(R.b.off>10 && !stoOpenLine(l.x,l.z,B.x,B.z)) b=stoNearOpen(B,G,db);
    if(a>=0 || b>=0){ const Q=roadPath(a>=0? a : R.a.L,b>=0? b : R.b.L,G,90000); if(Q) return Q.map(N); } }
  if(!R){ if(!ROADG) buildRoadGraph(); R=roadRoute(A,B,ROADG); return R && R.n.map(i=>({ x:ROADG.X[i], z:ROADG.Z[i] })); } return R.n.map(i=>({ x:G.X[i], z:G.Z[i] }));   // záloha bez jednosmeriek
}

/* ---------- postavy ---------- */
function stoAct(id, o){ let A=STO.acts.get(id); if(A) return A; const c=STO_CAST[id]; A=actMake(o||c&&c.look||{ shirt:0x445, pants:0x333, skin:0xd9a27c, hair:0x2a1d14, hs:'hairS', torso:'torsoM' }); A.id=id; A.voice=c&&c.v||id; A.name=c? c.n : ''; STO.acts.set(id,A); STO.men.push(A); return A; }
function stoMan(look, x, z, h, mode){ pkdClear(x,z,2.4); const A=actMake(look); actPut(A,x,z,h); A.mode=mode||'idle'; STO.men.push(A); return A; }
function stoManFree(A){ const i=STO.men.indexOf(A); if(i>=0) STO.men.splice(i,1); for(const [k,v] of STO.acts) if(v===A) STO.acts.delete(k); actFree(A); }
const STO_LOOKS={
  goon:i=>({ shirt:[0x15161a,0x2a2d34,0x3b2f2a,0x1f2a38][i%4], pants:0x1b1d22, skin:[0xd9a27c,0xc88d64,0xe0b08c][i%3], hair:0x15110e, hs:'hairS', torso:'torsoJ', shades:i%2===0, bald:i%3===1, beard:i%3===2, chain:i%4===0, wd:1.06 }),
  nac:i=>({ shirt:[0x2f3b24,0x1a1a1a,0x3a3a32][i%3], pants:0x2b3322, skin:0xe6b994, hair:0x3a2a1c, hs:i%2? 'hairS' : null, bald:i%2===0, torso:'torsoJ', stache:i%3===0, belly:i%2? .6 : 0, shoe:0x111111, wd:1.05 }),
  sec:i=>({ shirt:0x11151b, pants:0x11151b, skin:[0xe0b08c,0xd9a27c][i%2], hair:0x2a2018, hs:'hairS', torso:'torsoJ', vest:0x20262e, cap:0x11151b, shades:true }),
  cit:i=>({ fem:i%2===1, shirt:[0x3a6ea5,0xc74b50,0x2d8659,0xe8a33d,0x7c5cbf,0x9aa3ab,0xe9e6dc][i%7], pants:[0x2a2f3a,0x3b3b3b,0x47506a,0x5a4a3a][i%4], skin:[0xe6b994,0xd9a27c,0xc98f68][i%3], hair:[0x3a2a1c,0x8a6a40,0x15110e,0x9a9a9a][i%4], hs:i%2? 'hairL' : 'hairS', torso:i%2? 'torsoF' : 'torsoM' }),
  cop:i=>({ shirt:0x1c2b45, pants:0x17202f, skin:0xe0b08c, hair:0x2a2018, hs:'hairS', torso:'torsoJ', vest:0x24406e, pcap:0x1b2740, epaul:0xd9c06a }) };

/* ---------- nepriatelia pešo ---------- */
/* o: { look, hp, w:'gun'|'smg'|'fist', see, id, guard (neopustí miesto), onDead, bark, dk (násobok poškodenia) } */
function stoFoe(x, z, h, o){
  const A=stoMan(o.look||STO_LOOKS.goon(STO.foes.length),x,z,h,o.mode||'idle'), w=o.w||'gun'; if(w!=='fist') actHold(A,actProp(w==='smg'? 'smg' : 'gun'),-1);
  const E={ A, hp:o.hp||3, st:'idle', w, see:o.see||32, cd:.6+Math.random()*1.2, burst:0, mvT:0, los:false, losT:Math.random()*.3, x0:x, z0:z, o, T:null, dead:false }; const T=E.T={ x, y:A.y, z, h, hl:.34, hw:.34, ht:1.8*A.sc, side:'enemy', hit:(d,at,dir,R)=>stoFoeHit(E,d,at,dir,R) }; ARMS.targets.add(T); STO.foes.push(E); return E;
}
function stoFoeAlert(E, by){ if(E.dead || E.st!=='idle') return; E.st='fight'; E.cd=.5+Math.random()*.7; if(E.o.onAlert) E.o.onAlert(E); for(const Q of STO.foes) if(Q!==E && !Q.dead && Q.st==='idle' && Math.hypot(Q.A.x-E.A.x,Q.A.z-E.A.z)<(E.o.call||28)) setTimeout(()=>stoFoeAlert(Q),300+Math.random()*900); if(by!==false && E.o.bark!==false) stoBark(E.A,STO_BARK.see); }
function stoFoeHit(E, dmg, at, dir, R){
  if(E.dead || E.st==='give') return; if(E.o.fair && FOOT_WPN[FOOT.wpn].mag){ stoFail(E.o.fair); return; } E.hp-=Math.max(.7,dmg); armsPuff(at.x,at.y,at.z,0x7a1612,.18,.6,.4,.6,.7); if(E.hp>0 && E.hp<=(E.o.surr||0)){ E.st='give'; E.T.off=true; ARMS.targets.delete(E.T); E.A.path=null; E.A.over=null; E.A.mode=E.o.giveMode||'handsup'; E.A.look=car; if(E.o.onGive) E.o.onGive(E); return; }      // vzdal sa
  if(E.hp>0){ E.cd=Math.max(E.cd,.35); E.hurt=.3; stoFoeAlert(E); return; }
  E.dead=true; E.T.off=true; ARMS.targets.delete(E.T); const A=E.A; A.path=null; A.look=null; A.over=null; A.h=Math.atan2(-dir.z,-dir.x); A.mode='lie'; A.rate=7; E.vx=dir.x*2.2; E.vz=dir.z*2.2; E.slide=.45; ARMS.kills++; FOOT.hitT=.25; if(E.o.onDead) E.o.onDead(E); if(Math.random()<.4) stoBark(A,STO_BARK.die);
}
// päsťou: tretí úder zloží; slabší nepriateľ (surr) sa radšej vzdá
function stoFoeStep(E, dt){
  const A=E.A, T=E.T; if(E.dead){ if(E.slide>0){ E.slide-=dt; const nx=A.x+E.vx*dt, nz=A.z+E.vz*dt; if(!inBuilding(nx,nz)){ A.x=nx; A.z=nz; } } return; }
  T.x=A.x; T.y=A.y; T.z=A.z; T.h=A.h; const dx=car.x-A.x, dz=car.z-A.z, d=Math.hypot(dx,dz)||1, aP=Math.atan2(dz,dx); E.cd-=dt; if(E.hurt>0) E.hurt-=dt; E.losT-=dt; if(E.losT<=0){ E.losT=.22+Math.random()*.15; _stA.set(A.x,A.y+1.5,A.z); _stB.set(car.x,car.y+ROAD_Y+(FOOT.on? footChest()+.05 : 1.15),car.z); E.los=d<70 && copRay(_stA,_stB,FOOT.on? null : car)>.97; }
  if(E.st==='idle'){ const f=Math.cos(aP-A.h); if(E.los && (d<E.see && f>.25 || d<6) && !E.o.blind) stoFoeAlert(E); else if(ARMS.R.length && d<45){ for(const R of ARMS.R) if(R.own==='player' && Math.hypot(R.p.x-A.x,R.p.z-A.z)<9){ stoFoeAlert(E); break; } } if(FOOT.on && FOOT.trT>0 && d<42) stoFoeAlert(E); return; }
  if(E.st==='give') return; const melee=E.w==='fist';
  // presun: priblížiť sa, ustúpiť, úkrok do strany; strážca ostáva do 7 m od svojho miesta
  E.mvT-=dt; if(E.mvT<=0){ E.mvT=1.1+Math.random()*1.6; let bx=A.x, bz=A.z, bs=-1e9; for(let k=0;k<9;k++){ const a=Math.random()*6.28, r=k? 2.5+Math.random()*(E.los? 5 : 9) : 0, x=A.x+Math.cos(a)*r, z=A.z+Math.sin(a)*r, q=Math.hypot(car.x-x,car.z-z); if(k && (inBuilding(x,z) || losBlocked(A.x,A.z,x,z) || waterPedBlocked(x,z))) continue; if(E.o.guard && Math.hypot(x-E.x0,z-E.z0)>7) continue; let s=-Math.abs(q-(melee? 1 : E.o.keep||15))*(E.los? .5 : 1.2)+Math.random()*4; if(s>bs){ bs=s; bx=x; bz=z; } } E.mx=bx; E.mz=bz; }
  if(melee && d<28){ E.mx=car.x; E.mz=car.z; } const mx=E.mx-A.x, mz=E.mz-A.z, md=Math.hypot(mx,mz), sp=melee? 4.6 : E.los? 2.1 : 3.6, go=md>(melee? 1.15 : .4) && !(E.burst>0) && !(E.aimT>0) && !(E.hurt>0);
  if(go){ const st=Math.min(md,sp*dt), nx=A.x+mx/md*st, nz=A.z+mz/md*st; if(!inBuilding(nx,nz)){ A.x=nx; A.z=nz; A.y=actGround(nx,nz,A.y); } else E.mvT=0; A.mode='walk'; A.sp=sp; const w=E.los && !melee? aP : Math.atan2(mz,mx); A.h+=angWrap(w-A.h)*Math.min(1,dt*8); }
  else { A.mode= melee? 'idle' : 'aim'; A.pitch=-Math.atan2(car.y+(FOOT.on? footChest() : 1.1)-(A.y+1.45),d); A.h+=angWrap(aP-A.h)*Math.min(1,dt*11); }
  if(melee){ if(d<1.7 && E.cd<=0 && FOOT.on && !FOOT.dead){ E.cd=.9+Math.random()*.5; A.over={ aR:-1.55, eR:-.1 }; setTimeout(()=>{ A.over=null; },180); thud(.4,'body'); footHurt(E.o.dmg||7,'chlap päsťou'); } return; }
  if(E.los && d<58 && E.cd<=0){ if(!(E.aimT>0) && !(E.burst>0)){ E.aimT=.32+Math.random()*.3; E.burst= E.w==='smg'? 4+(Math.random()*3|0) : 1+(Math.random()*2|0); } }
  if(E.aimT>0){ E.aimT-=dt; if(E.aimT<=0) E.sh=0; } else if(E.burst>0){ E.sh-=dt; if(E.sh<=0){ E.sh= E.w==='smg'? .11 : .26; E.burst--; stoFoeShoot(E,d); if(E.burst<=0) E.cd=(E.w==='smg'? 1.3 : 1)+Math.random()*1.2; } }
}
function stoFoeShoot(E, d){
  const A=E.A, a=A.h, sp=FOOT.on? Math.hypot(FOOT.vx,FOOT.vz) : Math.hypot(car.vx,car.vz)*.4; _stA.set(A.x+Math.cos(a)*.75-Math.sin(a)*.17,A.y+1.42*A.sc,A.z+Math.sin(a)*.75+Math.cos(a)*.17); _stB.set(car.x,car.y+ROAD_Y+(FOOT.on? footChest() : .9),car.z); _stD.subVectors(_stB,_stA).normalize();
  const R=armsFire({ x:_stA.x, y:_stA.y, z:_stA.z, d:_stD, v:280, dmg:1, own:'enemy', spr:(E.w==='smg'? .062 : .044)+sp*.007, life:.7, col:0xffd890, len:5, who:E.o.who||'strelec' }); R.foot=(E.w==='smg'? 5 : 8)*(E.o.dk||1); R.car=1.6; armsSound(E.w==='smg'? 'mg' : 'rifle',A.x,A.z,.8); armsFlash(_stA.x,_stA.y,_stA.z,.55,.05);
}
function stoFoesLeft(){ let n=0; for(const E of STO.foes) if(!E.dead && E.st!=='give') n++; return n; }
// výkriky v boji (nahrávky: hlasy goonA, goonB)
const STO_BARK={ see:['Tam je!','Strieľajte!','Hej! Čo tu robíš?','Máme návštevu!'], die:['Aaa!','Dostal ma…'] };
function stoBark(A, L){ if(performance.now()-(stoBark.t||0)<1200) return; stoBark.t=performance.now(); A.vk=A.vk||(Math.random()<.5? 'goonA' : 'goonB'); const s=pick(L); A.talk=1.2; voxPlay(A.vk,s,{ at:A, ref:14, vol:1.1 }); }

/* ---------- rekvizity ---------- */
// skupina na zemi; box = { hl, hw, ht } z nej urobí prekážku
function stoProp(g, x, z, h, box){ pkdClear(x,z,box? Math.max(box.hl,box.hw||0)+1 : 2); g.position.set(x,stoSpotY(x,z)+ROAD_Y,z); g.rotation.y=Math.PI/2-h; scene.add(g); STO.props.push(g); if(box){ const b={ x, z, h, y:stoSpotY(x,z), hl:box.hl, hw:box.hw, ht:box.ht||1.6, g }; STO.boxes.push(b); return b; } return g; }
function stoBoxMesh(w,h,d,c,x,y,z,o){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial(Object.assign({ color:c },o||{}))); m.position.set(x||0,y||0,z||0); m.castShadow=!IS_TOUCH; return m; }

/* ---------- cieľ: svetelný stĺp, šípka, trasa ---------- */
function stoMarkMake(){
  const X=STO.mkM||(STO.mkM=(()=>{ const tx=new THREE.CanvasTexture(texCanvas(8,128,(g,w,h)=>{ const q=g.createLinearGradient(0,0,0,h); q.addColorStop(0,'rgba(255,210,63,0)'); q.addColorStop(.7,'rgba(255,210,63,.28)'); q.addColorStop(1,'rgba(255,214,80,.85)'); g.fillStyle=q; g.fillRect(0,0,w,h); }));
    const o={ fog:false, depthWrite:false, transparent:true, side:THREE.DoubleSide }, m=new THREE.MeshBasicMaterial(Object.assign({ map:tx },o)), rm=new THREE.MeshBasicMaterial(Object.assign({ color:0xffd23f, opacity:.8 },o)), am=new THREE.MeshBasicMaterial({ color:0xffd23f, fog:false }); for(const q of [m,rm,am]) q.userData.glow=true; return { m, rm, am }; })());
  const g=new THREE.Group(), c=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,36,1,true),X.m), r=new THREE.Mesh(new THREE.RingGeometry(.9,1,48),X.rm), a=new THREE.Mesh(new THREE.ConeGeometry(.42,.8,4),X.am); c.position.y=.5; c.renderOrder=r.renderOrder=6; r.rotation.x=-Math.PI/2; r.position.y=.12; a.rotation.x=Math.PI; g.add(c,r,a); g.visible=false; g.userData.sat=true; scene.add(g); return { g, c, r, a };
}
// stĺp na miesto p; vráti vzdialenosť hráča
function stoMarkPose(K, p, M){
  const d=Math.hypot(p.x-car.x,p.z-car.z), y=p.y===undefined? groundH(p.x,p.z) : p.y, t=performance.now()/1000, R=M.arrow? .9 : M.r;
  K.g.visible=state!=='cine'; K.g.position.set(p.x,y+ROAD_Y,p.z); K.c.scale.set(R,M.arrow? 1.2 : 2.4+Math.min(26,d*.05),R); K.c.position.y=K.c.scale.y/2; K.r.scale.set(R*(1+.03*Math.sin(t*3)),R*(1+.03*Math.sin(t*3)),1); K.a.visible=K.c.visible=!(STP.in && d<2.1); K.a.position.y=(M.top||2.7)+(M.arrow? 0 : Math.min(9,d*.03))+.18*Math.sin(t*3.4); K.a.rotation.y=t*1.6; const as=1+Math.min(2.4,d*.012); K.a.scale.set(as,as,as); return d;
}
// p: { x, z, y? } alebo objekt, ktorý sa hýbe; o: { r, txt, h (výška stĺpa), arrow }
function stoMark(p, o){ if(p && p.x!==undefined) pkdClear(p.x,p.z,4); STO.mark=p? Object.assign({ p, r:4 },o||{}) : null; STO.route=null; STO.rtT=0; if(STO.mk) STO.mk.g.visible=false; }
function stoMarkStep(dt){
  const M=STO.mark; if(!M || state==='menu'){ if(STO.mk) STO.mk.g.visible=false; return; } const K=STO.mk||(STO.mk=stoMarkMake()), p=stoMarkAt(M), d=stoMarkPose(K,p,M);
  // trasa po cestách: prepočet, keď hráč zíde z trasy alebo sa cieľ posunie
  if(STP.in){ STO.route=null; return; } STO.rtT-=dt; if(d<70 && STO.rtT<=0) STO.opn=d<22 || stoOpenLine(car.x,car.z,p.x,p.z);          // blízko cieľa trasa zmizne, len ak k nemu nestojí v ceste dom
  if(d<70 && (d<22 || STO.opn)){ STO.route=null; if(STO.rtT<=0) STO.rtT=.5; return; } if(STO.rtT<=0){ STO.rtT=1.5; const U=STO.route; let off=1e9; if(U){ let k0=0; for(let k=0;k<U.pts.length-1;k++){ const c=segClosest(car.x,car.z,U.pts[k].x,U.pts[k].z,U.pts[k+1].x,U.pts[k+1].z); if(c.d<off){ off=c.d; k0=k; } } if(off<60 && k0>0) U.pts.splice(0,k0); }
    if(!U || off>60 || Math.hypot(U.to.x-p.x,U.to.z-p.z)>60){ const pts=stoPath(FOOT.on || Math.hypot(car.vx,car.vz)<2? { x:car.x, z:car.z } : { x:car.x, z:car.z, h:car.h },p); STO.route=pts? { pts, to:{ x:p.x, z:p.z } } : null; STO.rtT=off>60 && U? 2.5 : 1.5; } }
}
// keď hráč nie je v potrebnom vozidle, značka ukazuje naň
function stoMarkAt(M){ if(M.veh && !stoInVeh(M.veh)){ const V=stoVehWhere(M.veh); if(V) return V; } const p=typeof M.p==='function'? M.p() : M.p; return p; }
function stoInVeh(k){ return !FOOT.on && !JET.on && (carKey===k || (Array.isArray(k) && k.includes(carKey))); }
// hlas zďaleka: polícia, výpravca a všetci, keď hráč sedí v BVP, hovoria do vysielačky, ostatní telefonujú
function stoFx(id){ return (STO_CAST[id]||{}).fx||(stoInVeh('bvp')? 'vys' : 'tel'); }
function stoVehWhere(k){ const L=Array.isArray(k)? k : [k]; for(const P of STO.park) if(P.on && L.includes(P.key)) return P; if(FOOT.on && L.includes(carKey) && Math.abs(FOOT.park.x)<5e4) return FOOT.park; if(FOOT.left && L.includes(FOOT.left.key)) return FOOT.left; return null; }
function stoRouteDraw(g, s, big){ const U=STO.route; if(U && U.pts.length>1){ for(const [c,w] of [['rgba(40,20,70,.75)',big? 8 : 7],['#b06bff',big? 4.5 : 4]]){ g.strokeStyle=c; g.lineWidth=w; g.lineJoin='round'; g.lineCap='round'; g.beginPath(); g.moveTo(0,0); for(let k=1;k<U.pts.length;k++) g.lineTo((U.pts[k].x-car.x)*s,(U.pts[k].z-car.z)*s); g.stroke(); } g.lineCap='butt'; } }
function stoMapDraw(g, s, rot, R, big){
  const dot=(x,z,c,r,t)=>{ let X=(x-car.x)*s, Z=(z-car.z)*s; const d=Math.hypot(X,Z); if(d>R){ if(!t) return; X*=R/d; Z*=R/d; } g.fillStyle=c; g.strokeStyle='#14202e'; g.lineWidth=1.5; g.beginPath(); g.arc(X,Z,r,0,Math.PI*2); g.fill(); g.stroke(); };
  if(STO.on){ hsmMapDraw(dot,big); stoRouteDraw(g,s,big); for(const E of STO.foes) if(!E.dead && E.st!=='give') dot(E.A.x,E.A.z,'#ff3b30',big? 4 : 4.5); for(const C of STO.cars) if(C.sto && C.active && C.sto.mk) dot(C.x,C.z,C.sto.mk,5.5,true); if(STO.mark){ const p=stoMarkAt(STO.mark); dot(p.x,p.z,'#ffd23f',6.5,true); } return; }
  if(!stoFree()) return;      // otvorené misie: len písmeno kontaktu na jeho mieste, bez trasy a bez smeru; na veľkej mape aj s názvom
  for(const M of STO.L){ const p=stoSpotOf(M), red=M.side==='c' || M.c, blue=M.side==='d' || M.d; let X=(p.x-car.x)*s, Z=(p.z-car.z)*s; const d=Math.hypot(X,Z), out=d>R; if(out){ if(!big) continue; X*=R/d; Z*=R/d; }
    g.save(); g.translate(X,Z); g.rotate(-rot); g.fillStyle=red? '#c8443a' : blue? '#2f7fd0' : '#ffd23f'; g.strokeStyle='#14202e'; g.lineWidth=1.5; g.beginPath(); g.arc(0,0,big? 10 : 8,0,Math.PI*2); g.fill(); g.stroke(); g.font='700 '+(big? 13 : 11)+'px Barlow, Segoe UI, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillStyle=red || blue? '#fff' : '#14202e'; g.fillText(M.mk||'P',0,.5);
    if(big){ const l=X>0 && out, t=M.name+(out? ' · '+stoKm(Math.hypot(p.x-car.x,p.z-car.z)) : ''); g.font='700 12px Barlow, Segoe UI, sans-serif'; g.textAlign=l? 'right' : 'left'; g.lineJoin='round'; g.lineWidth=4; g.strokeStyle='rgba(14,20,30,.88)'; g.strokeText(t,l? -15 : 15,.5); g.fillStyle='#fff'; g.fillText(t,l? -15 : 15,.5); } g.restore(); }
}

/* ---------- HUD misie ---------- */
function stoCss(){
  const st=document.createElement('style'); st.textContent=`
#stoHud{position:absolute;left:16px;top:16px;display:none;min-width:230px;max-width:min(400px,44vw);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px 16px;color:var(--tx);font-size:14px;pointer-events:none}
#stoHud.on{display:block}#stoHud small{display:block;font-size:14px;line-height:20px;color:var(--tx3)}#stoHud b.o{display:block;font-size:16px;font-weight:500;line-height:24px;margin-top:4px}#stoHud .s{color:var(--tx2);margin-top:4px;line-height:20px}
#stoHud .t{font-size:24px;font-weight:500;margin-top:4px;font-variant-numeric:tabular-nums}#stoHud .t.low{color:#ff6b5e}#stoHud .bar{height:4px;border-radius:2px;background:rgba(239,238,233,.16);margin-top:8px;overflow:hidden}#stoHud .bar i{display:block;height:100%;border-radius:2px}
#stoTitle,#stoEnd{position:fixed;pointer-events:none;opacity:0;transition:opacity .5s;z-index:62;color:#fff;text-shadow:0 2px 12px #000}#stoTitle.on,#stoEnd.on{opacity:1}#stoTitle{left:5vw;bottom:37vh;font:600 48px/1.1 Barlow,system-ui,sans-serif}#stoTitle span{display:block;font:500 18px/28px Barlow,system-ui,sans-serif;color:#ffd23f}
#stoEnd{left:0;right:0;top:33%;text-align:center;font:600 56px/1.15 Barlow,system-ui,sans-serif;color:#ffd23f}#stoEnd.bad{color:#ff5d4f}#stoEnd span{display:block;font:500 20px/1.6 Barlow,system-ui,sans-serif;color:#fff}
#stoFade{position:fixed;inset:0;background:#000;opacity:0;transition:opacity .4s;pointer-events:none;z-index:60}#stoFade.on,#stoFade.fill{opacity:1}#stoFade.fill{transition:none}
#stoBars{position:fixed;inset:0;pointer-events:none;z-index:59}#stoBars:before,#stoBars:after{content:"";position:absolute;left:0;right:0;height:0;background:#000;transition:height .45s}#stoBars:before{top:0}#stoBars:after{bottom:0}body.stoCine #stoBars:before,body.stoCine #stoBars:after{height:11.5vh}
#stoSkip{position:fixed;right:22px;bottom:calc(11.5vh + 10px);z-index:62;color:#cfd8e2;font:500 14px Barlow,system-ui,sans-serif;opacity:0;transition:opacity .4s;text-shadow:0 1px 3px #000}body.stoCine #stoSkip{opacity:.8}
body.stoCine #hud,body.stoCine #touch,body.stoCine #footAim,body.stoCine #footAmmo,body.stoCine #bmxHud,body.stoCine #villageBanner,body.stoCine #retroBtn{display:none!important}
body.touch #stoHud{left:calc(152px + env(safe-area-inset-left));top:8px;min-width:0;width:min(154px,17vw);box-sizing:border-box;font-size:11px;padding:8px 8px}body.touch #stoHud small{font-size:11px;line-height:1.25}body.touch #stoHud b.o{font-size:12px;line-height:1.25}body.touch #stoHud .s{line-height:1.25}body.touch #stoHud .t{font-size:17px}body.touch #stoTitle{font-size:28px}body.touch #stoEnd{font-size:32px}body.stoRun #raceHud{display:none}body.touch #stoHud.on{pointer-events:auto}`;
  document.head.appendChild(st); const mk=(id,par)=>{ const e=document.createElement('div'); e.id=id; (par||document.body).appendChild(e); STO.el[id]=e; return e; }; STO.el={}; mk('stoHud',document.getElementById('hud')); mk('stoTitle'); mk('stoEnd'); mk('stoFade'); mk('stoBars'); mk('stoSkip').textContent=IS_TOUCH? 'ťukni – ďalej' : 'Enter – ďalšia veta · Esc – preskočiť scénu'; STO.el.stoHud.addEventListener('click',e=>{ e.stopPropagation(); stoMenu(); });      // na dotyku ťuknutie na úlohu = kláves U
  document.addEventListener('pointerdown',e=>{ if(STO.cine && IS_TOUCH) STO.cine.next=true; });
}
// nápovedy misií píšu klávesy; na dotykovej obrazovke ich nahradia názvy tlačidiel
const STO_TOUCH=[['WASD chôdza, myš pohľad · pri bicykli stlač E','joystick chôdza · pri bicykli ťukni na ikonu chodca'],['W šliapeš · Shift šprint · medzerník skok','drž ŠLIAPAŤ · SKOK = skok'],['ľavé tlačidlo = úder','STREĽBA = úder'],
  ['medzerník skok · vo vzduchu ↑/↓ salto, A/D otočka · medzerník + smer = trik','SKOK · vo vzduchu joystick: salto a otočka · SKOK + smer = trik'],['E = nasadnúť','ikona chodca = nasadnúť'],[' · Shift nitro',' · NITRO'],
  ['medzerník hore · Shift dole · W vpred','STÚPAŤ · KLESAŤ · joystick vpred'],['myš mieri · ľavé tlačidlo kanón · Q zbraň','ťahaj prstom = mierenie · STREĽBA = kanón'],['Shift = šprint · ','']];
function stoTouchTxt(t){ if(IS_TOUCH) for(const [a,b] of STO_TOUCH) t=t.replace(a,b); return t; }
function stoHud(){
  if(!STO.el) stoCss(); const e=STO.el.stoHud; if(!STO.on){ e.classList.remove('on'); return; } e.classList.toggle('on',!!STO.obj); let h='<small>'+(STO.M? STO.M.name : '')+'</small><b class="o">'+STO.obj+'</b>'; if(STO.sub) h+='<div class="s">'+stoTouchTxt(STO.sub)+'</div>';
  if(STO.timer){ const t=Math.max(0,STO.timer.t), m=Math.floor(t/60), s=Math.ceil(t-m*60); h+='<div class="t'+(t<15? ' low' : '')+'">'+(s===60? (m+1)+':00' : m+':'+String(s).padStart(2,'0'))+'</div>'; }
  for(const B of [STO.bar,STO.care]) if(B){ const k=Math.max(0,Math.min(1,B.k!==undefined? B.k : B.v/B.max)); h+='<div class="s">'+B.n+'</div><div class="bar"><i style="width:'+(k*100).toFixed(0)+'%;background:'+(B.c||(k>.5? '#58c26a' : k>.25? '#ffb53a' : '#ff5d4f'))+'"></i></div>'; }
  if(e._h!==h){ e._h=h; e.innerHTML=h; }
}
function stoHudOff(){ if(STO.el) STO.el.stoHud.classList.remove('on'); }
function stoTitle(M){ if(!STO.el) stoCss(); const e=STO.el.stoTitle; e.innerHTML='<span>'+(M.act||'Príbeh')+'</span>'+M.name; e.classList.add('on'); setTimeout(()=>e.classList.remove('on'),3800); }
function stoCard(t, s){ if(!STO.el) stoCss(); const e=STO.el.stoTitle; e.textContent=t; e.classList.add('on'); setTimeout(()=>e.classList.remove('on'),(s||2)*1000); }      // krátky nápis cez čiernu obrazovku (posun v čase)
function stoEndCard(a, b, ok){ if(!STO.el) stoCss(); const e=STO.el.stoEnd; e.className=ok? 'on' : 'on bad'; e.innerHTML=a+'<span>'+b+'</span>'; clearTimeout(stoEndCard.t); stoEndCard.t=setTimeout(()=>e.classList.remove('on'),ok? 4200 : 1650); }
async function stoFade(on){ if(!STO.el) stoCss(); if(!on) STO.el.stoFade.classList.remove('fill'); STO.el.stoFade.classList.toggle('on',on); await new Promise(r=>setTimeout(r,on? 430 : 60)); }
// krátka znelka úspechu / prehry
function stoJingle(ok){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, t0=c.currentTime+.03, N=ok? [[392,0,.16],[523,.14,.16],[659,.28,.16],[784,.42,.7],[523,.42,.7],[330,.42,.7]] : [[311,0,.22],[294,.2,.22],[277,.4,.22],[220,.62,.9],[131,.62,.9]];
  for(const [f,a,d] of N){ const o=c.createOscillator(), g=c.createGain(); o.type=ok? 'square' : 'sawtooth'; o.frequency.value=f; g.gain.setValueAtTime(0,t0+a); g.gain.linearRampToValueAtTime(.05,t0+a+.015); g.gain.exponentialRampToValueAtTime(.0008,t0+a+d); o.connect(g); g.connect(audio.master); o.start(t0+a); o.stop(t0+a+d+.05); }
}

/* ---------- filmová scéna ---------- */
/* C.at(x,z,h) = počiatok scény, ďalšie polohy sú [dopredu, doprava] v jeho smere. C.say vyberá kameru samo (pohľad cez rameno a späť),
   C.shot([f,s,y],[f,s,y]) nastaví záber ručne. Esc preskočí celú scénu, Enter jednu vetu. */
function stoCineOn(){
  if(STO.cine) return STO.cine; if(!STO.el) stoCss(); for(const c of STO.cq) c.done=true; STO.cq.length=0; if(STO.call){ STO.call.done=true; STO.call=null; } voxStop(); voxSubOff(); state='cine'; car.vx=car.vz=0; if(FOOT.on){ FOOT.vx=FOOT.vz=0; FOOT.cr=false; } for(const k in keys) keys[k]=false; TOUCH.up=TOUCH.down=false; TOUCH.steer=0; NITRO.active=false; hornOff(); FOOT.fire=FOOT.aimHeld=false; AIM.fire=AIM.zoom=false; if(document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  STO.cine={ cam:null, next:false, skip:false, O:{ x:car.x, z:car.z, h:car.h, y:car.y }, last:null, n:0, hideCar:false, fov:camera.fov }; for(const l of LABELS) l.material.opacity=0; document.body.classList.add('stoCine'); return STO.cine;
}
function stoCineOff(){
  const K=STO.cine; if(!K) return; STO.cine=null; if(DN.head) DN.head.angle=.4; const H=STO.acts.get('hero'); if(H){ if(FOOT.on && H.g.visible && K.keep!==false && STO.on && !inBuilding(H.x,H.z)){ car.x=H.x; car.z=H.z; car.h=H.h; car.y=stoSpotY(H.x,H.z); } stoManFree(H); }     // hráč pešo pokračuje tam, kde v scéne stál jeho herec
  for(const l of LABELS) l.material.opacity=1; document.body.classList.remove('stoCine'); if(state==='cine') state='drive'; voxStop(); voxSubOff(); camera.fov=58; camera.updateProjectionMatrix(); if(FOOT.on){ FOOT.g.visible=true; FOOT.aim=FOOT.body=car.h; } else carGroup.visible=true; camPos.set(car.x-Math.cos(car.h)*(FOOT.on? 4 : 12),car.y+(FOOT.on? 2.2 : 6),car.z-Math.sin(car.h)*(FOOT.on? 4 : 12)); }
function stoCineKey(e){ keys[e.code]=false; e.preventDefault(); if(e.repeat || !STO.cine) return; if(e.code==='Escape') STO.cine.skip=true; else if(/^(Enter|NumpadEnter|Space)$/.test(e.code)) STO.cine.next=true; }
function stoCineApi(run){
  const K=STO.cine, C={ K }; const ok=()=>{ if(run!==STO.run) throw STO_ABORT; if(STO.failed!==null) throw { fail:STO.failed }; };
  C.at=(x,z,h)=>{ pkdClear(x,z,13); K.O={ x, z, h, y:stoSpotY(x,z) }; return C; };
  C.P=(f,s)=>{ const O=K.O, c=Math.cos(O.h), n=Math.sin(O.h); return { x:O.x+c*f-n*s, z:O.z+n*f+c*s }; };
  C.V=(f,s,y)=>{ const p=C.P(f,s); return new THREE.Vector3(p.x,Math.max(K.O.y+y,groundH(p.x,p.z)+.35),p.z); };
  // postava na miesto: to = [f,s] na čo sa díva, alebo uhol v stupňoch voči scéne
  C.put=(id,f,s,to,mode)=>{ const A=typeof id==='string'? stoAct(id) : id, p=C.P(f,s); pkdClear(p.x,p.z,2.4); let h=K.O.h; if(Array.isArray(to)){ const q=C.P(to[0],to[1]); h=Math.atan2(q.z-p.z,q.x-p.x); } else h+=(to||0)*Math.PI/180; A.path=null; actPut(A,p.x,p.z,h); A.mode=mode||'idle'; A.look=null; Object.assign(A.q,actTarget(A,0)); return A; };
  C.hide=(...ids)=>{ for(const id of ids){ const A=typeof id==='string'? STO.acts.get(id) : id; if(A) A.g.visible=false; } };
  C.go=(id,pts,sp,mode)=>{ const A=typeof id==='string'? stoAct(id) : id; actGo(A,pts.map(p=>C.P(p[0],p[1])),sp); if(A.path) A.path.end=mode; return A; };
  C.shot=(p,q,o)=>{ o=o||{}; K.cam={ p:C.V(...p), q:C.V(...q), p2:o.p2? C.V(...o.p2) : null, q2:o.q2? C.V(...o.q2) : null, t:0, T:o.t||6, f:o.fov||42, f2:o.fov2, on:o.on||null }; K.hold=true; TILES.lodNow=true; if(!K.skip) pkdClear(K.cam.p.x,K.cam.p.z,2.5); return C; };
  C.auto=()=>{ K.hold=false; return C; };
  C.wait=async t=>{ ok(); if(!K.skip) await stoUntil(dt=>(t-=dt)<=0 || K.skip); };
  C.until=async fn=>{ ok(); if(!K.skip) await stoUntil(dt=>K.skip || fn(dt)); };
  C.fade=async on=>{ ok(); await stoFade(on); if(on) await stoWait(.06); };
  C.say=async (id,text,o)=>{
    ok(); if(K.skip) return; o=o||{}; const A=o.off || o.vo? null : STO.acts.get(id), c=STO_CAST[id]||{ n:id, v:id }; K.next=false; const v=await voxPlay(c.v||id,text,{ main:true, fx:o.vo? null : o.fx||(o.off? stoFx(id) : null) }); ok(); const d=(v||voxLen(text))+.28; if(A) A.talk=d-.3;
    for(const B of STO.men) if(B!==A && A && B.g.visible && Math.hypot(B.x-A.x,B.z-A.z)<7 && !B.path) B.look=A; const L=o.to? STO.acts.get(o.to) : K.last && K.last!==A && K.last.g.visible? K.last : STO.men.find(B=>B!==A && B.id && B.g.visible && A && Math.hypot(B.x-A.x,B.z-A.z)<8); if(A){ A.look=L||null; if(!K.hold || o.cam) stoTalkCam(A,L,o.cam); K.last=A; }
    voxSub(c.n,text,d+.6); let t=0; await stoUntil(dt=>(t+=dt)>=d || K.next || K.skip); if(K.next || K.skip) voxStop(); if(A) A.talk=0; voxSubOff();
  };
  return C;
}
function stoHead(A){ const s=A.sc||1; return new THREE.Vector3(A.x,A.y+1.55*s+(A.dy||0)*s,A.z); }
// striedanie záberov v dialógu: cez rameno poslucháča, detail, dvojzáber
function stoTalkCam(A, L, kind){
  const K=STO.cine; if(!K) return; const a=stoHead(A); if(L===A) L=null; let k=kind||(!L? 'near' : ['over','near','over','two'][K.n++%4]); const h=L? Math.atan2(L.z-A.z,L.x-A.x) : A.h, dst=L? Math.hypot(L.x-A.x,L.z-A.z) : 2;
  const free=v=>!inBuilding(v.x,v.z) && v.y>groundH(v.x,v.z)+.3 && !stoCamBlocked(v,a), mk=(ang,r,y)=>new THREE.Vector3(a.x+Math.cos(ang)*r,a.y+y,a.z+Math.sin(ang)*r); let p=null, q=a.clone(), f=34; const sg=K.sg||(K.sg=1);
  const tries= k==='over'? [[h+.3*sg,dst+1.05,.12,33],[h-.3*sg,dst+1.05,.12,33],[h+.55*sg,2,.05,34],[h-.55*sg,2,.05,34],[h+.9,2.2,.1,38],[h-.9,2.2,.1,38]] : k==='two'? [[h+1.57,2.9,.15,44],[h-1.57,2.9,.15,44],[h+1.2,2.6,.3,46],[h-1.2,2.6,.3,46]] : [[h+.42*sg,1.55,.02,32],[h-.42*sg,1.55,.02,32],[h+.75,1.8,.05,34],[h-.75,1.8,.05,34]];
  // ostatné postavy nesmú stáť pri kamere ani v zábere pred hovoriacim (poslucháč cez rameno je v poriadku)
  const men=STO.men.filter(B=>B!==A && B.g.visible && Math.hypot(B.x-A.x,B.z-A.z)<9), clear=v=>!men.some(B=>{ const dx=B.x-v.x, dz=B.z-v.z; if(Math.hypot(dx,dz)<(B===L? .6 : .95)) return true; if(B===L) return false; const ux=a.x-v.x, uz=a.z-v.z, D=Math.hypot(ux,uz)||1, t=(dx*ux+dz*uz)/D; return t>0 && t<D-.2 && Math.abs(dx*uz-dz*ux)/D<.42; });
  const near=k==='near'? [] : [[h+.42*sg,1.55,.02,32],[h-.42*sg,1.55,.02,32]]; let ok=0, two=false; for(const t of tries.concat(near)){ const [g,r,y,fv]=t, pair=k==='two' && L && !near.includes(t), v= pair? new THREE.Vector3((a.x+L.x)/2+Math.cos(g)*r,a.y+y,(a.z+L.z)/2+Math.sin(g)*r) : mk(g,r,y), n=free(v)? clear(v)? 3 : 2 : 1; if(n>ok){ ok=n; p=v; f=fv; two=pair; if(n===3) break; } }
  q.y-=.06; if(two) q.set((a.x+L.x)/2,a.y-.16,(a.z+L.z)/2); const w=new THREE.Vector3(p.x-q.x,0,p.z-q.z).normalize(); K.cam={ p, q, p2:p.clone().addScaledVector(w,-.16), q2:null, t:0, T:7, f, f2:f-1.2, on:null }; K.hold=false;
}
function stoCamBlocked(v, a){ for(let i=1;i<6;i++){ const u=i/6, x=v.x+(a.x-v.x)*u, z=v.z+(a.z-v.z)*u, y=v.y+(a.y-v.y)*u; if(inBuilding(x,z) || y<groundH(x,z)+.15) return true; } return false; }
// nočná scéna: reflektor auta slúži ako filmové svetlo od kamery, inak by postavy boli len siluety (počet svetiel sa nemení)
function stoCineLight(L, on){
  const c=camera.position, dx=lookPos.x-c.x, dz=lookPos.z-c.z, d=Math.hypot(dx,dz)||1; L.angle=.62; L.intensity=on*1.35; L.position.set(c.x-dz/d*1.5,c.y+1.5,c.z+dx/d*1.5); L.target.position.set(lookPos.x,lookPos.y-.2,lookPos.z); L.target.updateMatrixWorld(); hemi.intensity+=on*.2;
}
// kamera scény prepíše bežnú kameru (main.js, po lookBackCamera)
function stoCamera(dt){
  const K=STO.cine; if(!K) return; if(FOOT.on) FOOT.g.visible=false; if(K.hideCar) carGroup.visible=false; const M=K.cam; if(!M) return; M.t+=dt; const u=Math.min(1,M.t/M.T), e=u*u*(3-2*u); _stA.copy(M.p); if(M.p2) _stA.lerp(M.p2,e); _stB.copy(M.q); if(M.q2) _stB.lerp(M.q2,e); if(M.on){ const o=typeof M.on==='function'? M.on() : M.on; _stB.set(o.x,(o.y||0)+(o.dy2||1),o.z); }
  camera.up.set(0,1,0); camera.position.copy(_stA); if(look.shake>0){ const s=look.shake*.12; camera.position.x+=(Math.random()-.5)*s; camera.position.y+=(Math.random()-.5)*s; look.shake=Math.max(0,look.shake-dt*1.8); } camera.lookAt(_stB); lookPos.copy(_stB); const f=M.f2!==undefined? M.f+(M.f2-M.f)*e : M.f; if(Math.abs(camera.fov-f)>.01){ camera.fov=f; camera.updateProjectionMatrix(); } camSun(_stB.x,_stB.y-1,_stB.z);
}

/* ---------- rozhranie misie ---------- */
function stoApi(run){
  const ok=()=>{ if(run!==STO.run) throw STO_ABORT; if(STO.failed!==null) throw { fail:STO.failed }; }, S={ get d(){ return STO.d; } };
  S.wait=async t=>{ ok(); await stoWait(t); }; S.until=async (fn,t)=>{ ok(); let w=0; return stoUntil(dt=>{ w+=dt; return t && w>t? 'time' : fn(dt); }); }; S.fail=why=>{ throw { fail:why }; };
  S.failIf=(fn,why)=>{ const f={ fn, why }; STO.F.push(f); return ()=>{ const i=STO.F.indexOf(f); if(i>=0) STO.F.splice(i,1); }; };
  S.step=fn=>S.failIf(dt=>{ fn(dt); return false; },'');      // vlastný krok misie každú snímku, vráti funkciu na vypnutie
  S.tick=fn=>{ let on=true; stoUntil(dt=>{ if(on) fn(dt); return !on; }).catch(()=>{}); return ()=>{ on=false; }; };      // ako S.step, ale beží aj vo filmovej scéne
  S.obj=(t,sub)=>{ ok(); STO.obj=t; STO.sub=sub||''; stoHud(); }; S.sub=t=>{ STO.sub=t; };
  S.timer=(t,why)=>{ STO.timer= t? { t, why:why||'Nestihol si to' } : null; }; S.bar=(n,k,c)=>{ STO.bar= n? { n, k, c } : null; };
  // výdrž vozidla / nákladu: každý prudký náraz uberie (najviac 30 % naraz), hit = hláška po náraze
  S.care=(n,max,why,k,hit)=>{ STO.care= n? { n, v:max, max, why, k2:k||1, hit, cd:0, ht:0 } : null; };
  S.mark=(p,o)=>stoMark(p,o); S.drive=(k,x,z,h)=>{ ok(); stoDrive(k,x,z,h); }; S.foot=(x,z,h,P)=>{ ok(); stoFoot(x,z,h,P); }; S.park=(k,x,z,h,o)=>stoPark(k,x,z,h,o); S.car=(k,x,z,h,o)=>stoCar(k,x,z,h,o); S.path=(a,b,v)=>stoPath(a,b,v); S.foe=(x,z,h,o)=>stoFoe(x,z,h,o||{}); S.man=(l,x,z,h,m)=>stoMan(l,x,z,h,m); S.act=id=>stoAct(id); S.prop=(g,x,z,h,b)=>stoProp(g,x,z,h,b);
  /* cieľ na mape: o = { r, txt, veh, foot, stop, y } – splnené, keď hráč príde (v potrebnom vozidle, zastaví, pešo…) */
  S.goto=async (p,o)=>{ o=o||{}; ok(); if(o.txt) S.obj(o.txt,o.sub); const base=STO.obj; stoMark(p,o); const r=o.r||4;
    await stoUntil(()=>{ if(o.veh && !stoInVeh(o.veh)){ const n=CAR_MODELS[Array.isArray(o.veh)? o.veh[0] : o.veh].name; STO.obj='Nastúp: '+n; return false; } STO.obj=base; const q=typeof p==='function'? p() : p, d=Math.hypot(car.x-q.x,car.z-q.z); if(d>r || (q.y!==undefined && Math.abs(q.y-car.y)>4)) return false; if(o.foot && !FOOT.on){ STO.obj='Vystúp z vozidla'+(IS_TOUCH? '' : ' (E)'); return false; } if(o.stop && Math.hypot(car.vx,car.vz)>1.2){ STO.obj='Zastav'; return false; } if(o.cond && !o.cond()) return false; return true; });
    STO.obj=base; stoMark(null); };
  // zničenie všetkých nepriateľov
  S.clear=async txt=>{ ok(); if(txt) S.obj(txt); await stoUntil(()=>{ const n=stoFoesLeft(); STO.sub=n? 'Zostáva: '+n : ''; if(n && !(STO.mark && STO.mark.auto)){ stoMark(()=>{ let b=null, bd=1e9; for(const E of STO.foes) if(!E.dead && E.st!=='give'){ const d=Math.hypot(E.A.x-car.x,E.A.z-car.z); if(d<bd){ bd=d; b=E.A; } } return b||{ x:car.x, z:car.z }; },{ arrow:true, auto:true, top:2.5 }); } return !n; }); stoMark(null); STO.sub=''; };
  S.scene=async fn=>{ ok(); stoCineOn(); const C=stoCineApi(run); try{ await fn(C); ok(); }finally{ if(run===STO.run) stoCineOff(); } };
  // telefonát alebo vysielačka počas hry (netreba naň čakať)
  S.call=(id,text,o)=>{ ok(); const c=Object.assign({ id, text, fx:stoFx(id), done:false },o||{}); STO.cq.push(c); const p=stoUntil(()=>c.done); p.catch(()=>{}); return p; };
  S.talk=(id,text,A)=>S.call(id,text,{ fx:null, A });
  S.police=(n,txt,o)=>{ ok(); startPolice(Object.assign({ txt, max:Math.max(n,3), hide:8 },o||{})); for(let i=1;i<n;i++) spawnPoliceUnit(); }; S.noPolice=()=>{ if(POLICE.on) stopPolice(); };
  // denná doba; súmrak trvá v hre len 96 s, preto v ňom čas do konca misie (alebo do ďalšieho S.time) stojí – inak by sa dohrala potme
  S.time=k=>{ DN.t= k==='night'? DN.T*.7 : k==='dusk'? DN.T*.598 : k==='dawn'? DN.T*.96 : 60; STO.hold= k==='dusk'? DN.T*.604 : 0; }; S.weapon=w=>{ if(w!=='fist') STO.lend[w]=1; footWpnSet(w); };      // zbraň na misiu; natrvalo ju dáva až gain.arm
  S.ask=async (q,a,b)=>{ ok(); let r=null; gameAsk(q,()=>{ r=true; },()=>{ r=false; },true,[a,b]); while(r===null){ await new Promise(f=>setTimeout(f,60)); if(run!==STO.run) throw STO_ABORT; } return r; };
  S.flag=(k,v)=>{ STO.sv.flag[k]=v===undefined? 1 : v; stoSave(); }; S.fade=on=>stoFade(on);
  S.hideProtest=()=>{ xmsStory(true); const L=PROTEST.filter(p=>p.st==='stand' && Math.hypot(p.x-526,p.z+438)<220); STO.hid=(STO.hid||[]).concat(L); for(const p of L){ p.st='gone'; p.t=1e9; p.g.visible=false; } };
  return S;
}
// reč do ucha: jedna veta za druhou, titulok s menom
function stoCallStep(dt){
  if(STO.call){ STO.call.t-=dt; if(STO.call.t<=0){ STO.call.done=true; STO.call=null; } return; } const c=STO.cq.shift(); if(!c) return; STO.call=c; c.t=9; const k=STO_CAST[c.id]||{ n:c.id, v:c.id };
  voxPlay(k.v||c.id,c.text,{ main:true, fx:c.fx, at:c.A, ref:c.A? 18 : 9 }).then(d=>{ if(STO.call!==c) return; c.t=(d||voxLen(c.text))+.35; if(c.A) c.A.talk=c.t-.3; voxSub(k.n+({ tel:' · telefón', vys:' · vysielačka' }[c.fx]||''),c.text,c.t+.3); });
}

/* ---------- krok (main.js loopStep) ---------- */
function stoUpdate(dt){
  if(!STO.sv) return; const live=state==='drive' || state==='cine'; if(!live || (ASK.on && !STO.cine)){ if(state==='menu') stoMarkStep(0); return; }
  if(STO.men.length) for(const A of STO.men) if(A.g.visible) actStep(A,dt);
  if(!STO.on){ stoContacts(dt); stoCallStep(dt); if(STO.mode && (STO.hudT=(STO.hudT||0)-dt)<=0){ STO.hudT=.2; stoHud(); } return; }
  STO.t+=dt; if(STO.hold && DN.t>STO.hold) DN.t=STO.hold; if(state==='drive'){ for(const E of STO.foes) stoFoeStep(E,dt); stoCallStep(dt);
    if(STO.timer && STO.failed===null && (STO.timer.t-=dt)<=0){ const w=STO.timer.why; STO.timer=null; stoFail(w); } if(STO.care && !FOOT.on && STO.failed===null){ const c=STO.care, dv=Math.hypot(car.vx-STO.dvx,car.vz-STO.dvz); c.cd-=dt; c.ht-=dt; if(dv>1.6 && STO.carT>0 && c.cd<=0){ c.v-=Math.min(c.max*.18,(dv-1.2)*3*c.k2); c.cd=.35; if(c.v<=0) stoFail(c.why); else if(c.hit && c.ht<=0){ c.ht=6; c.hit(c.v/c.max); } } STO.carT=(STO.carT||0)+1; } else STO.carT=0; STO.dvx=car.vx; STO.dvz=car.vz;
    if(FOOT.on && FOOT.hp<100 && !FOOT.dead){ if(FOOT.hp<STO.hp0) STO.regenT=0; else STO.regenT+=dt; if(STO.regenT>5){ FOOT.hp=Math.min(100,FOOT.hp+dt*9); if((STO.hpT=(STO.hpT||0)-dt)<=0){ STO.hpT=.4; footAmmoHud(); } } } STO.hp0=FOOT.hp;      // zdravie sa v misii pomaly vracia
    if(STO.failed===null) for(const f of STO.F.slice()) if(f.fn(dt)){ stoFail(typeof f.why==='function'? f.why() : f.why); break; } }
  stoWaitsStep(dt); if(STO.on){ stoMarkStep(dt); if((STO.hudT=(STO.hudT||0)-dt)<=0){ STO.hudT=.1; stoHud(); } }
}

/* ---------- medzi misiami: ponuka na mape (bez navigácie), kontaktné osoby ---------- */
function stoSpotOf(M){ if(M._p===undefined){ const q=typeof M.spot==='function'? M.spot() : M.spot; M._p=q? (q.lat? Object.assign(project(q.lat,q.lon),{ h:q.h||0 }) : q) : null; } return M._p; }
function stoWho(M){ return [M.wn||(M.who && STO_CAST[M.who].n),M.pl].filter(Boolean).join(' · '); }
// hráč sa v príbehu voľne pohybuje (nie misia, lietadlo ani preteky)?
function stoFree(){ return STO.mode && !STO.on && !JET.on && RACE.phase!=='run' && RACE.phase!=='count'; }
function stoMode(on){ STO.mode=on; document.body.classList.toggle('stoMode',on); STO.L=[]; if(!on){ stoContactsOff(); stoHomeOff(); if(FOOT.wpn==='fist') footWpnSet('pistol'); } footWpnFit(); }
// štart z hlavného menu: prvýkrát úvodná scéna, inak od domu hrdinu s najlepším vlastným vozidlom
function stoBegin(){
  stoMode(true); if(!stoDone('uvod')){ if(!STO.el) stoCss(); STO.el.stoFade.classList.add('fill'); setTimeout(()=>STO.el.stoFade.classList.remove('fill'),700); stoStart('uvod'); return; }
  const Q=stiHomeSpot(); STO.own=stoBest(); stoDrive(STO.own,Q.park.x,Q.park.z,Q.park.h); stoFoot(Q.x,Q.z,Q.h,Q.park); STO.L=stoOffer(); stoHomeStep(); if(!STO.L.length) showMsg('Príbeh je dohraný. Mesto, vozidlá aj zbrane ti ostávajú.',5000);
}
// U mimo misie: hodnosť, peniaze a počet otvorených misií; miesta sú na mape
function stoStatus(){ const n=(STO.L=stoOffer()).length; showMsg(''+stoRank()+' · '+stoEur()+' · '+(n? 'misie na mape: '+n : STO.sv.end? 'príbeh je dohraný' : 'žiadna otvorená misia'),2600); }
/* U (na dotyku 📖 alebo ťuknutie na úlohu): v misii návrat ku kontrolnému bodu alebo jej koniec, medzi misiami stav príbehu */
function stoMenu(){
  if(state!=='drive' || ASK.on) return; if(!STO.on){ if(JET.on) return; if(STO.mode) stoStatus(); else showMsg('Príbeh sa spúšťa v hlavnom menu'+(IS_TOUCH? '' : ' (Esc)'),2200); return; }
  if(STO.failed!==null) return; const M=STO.M, cp=STO.cp, back=()=>{ if(state==='paused') state='drive'; if(audio.ctx && audio.ctx.state==='suspended') audio.ctx.resume(); };
  state='paused'; document.body.classList.add('jumpOpen'); if(document.pointerLockElement) document.exitPointerLock(); const f=fn=>()=>{ document.body.classList.remove('jumpOpen'); back(); if(fn) fn(); };
  gameAsk('<b>'+M.name+'</b><br>'+(STO.obj||M.info||''),f(()=>stoRun(M,cp,false)),f(),true,['Od kontrolného bodu','Hrať ďalej','Ukončiť misiu'],f(()=>{ const m=STO.mode; stoStop(); if(M.id==='uvod'){ STO.sv.done.uvod=1; stoSave(); stoBegin(); return; } stoOwnCar(); if(m) stoHomeStep(); showMsg('Misia ukončená',1500); }));
}
// osoba, ktorá misiu zadáva, stojí na mieste, kým je hráč do 170 m; misia bez osoby (M.who) má len značku
function stoContMake(M){ const p=stoSpotOf(M), A=M.who? stoAct(M.who) : null; pkdClear(p.x,p.z,9); if(A){ actPut(A,p.x,p.z,p.h||0); A.mode=M.pose||'idle'; } STO.cont={ M, A, p, arm:true }; }
function stoContactsOff(){ if(STO.cont){ if(STO.cont.A) stoManFree(STO.cont.A); STO.cont=null; } if(STO.mk2) STO.mk2.g.visible=false; }
function stoContacts(dt){
  if(!stoFree() || state!=='drive'){ if(STO.mk2) STO.mk2.g.visible=false; return; }
  if((STO.cT=(STO.cT||0)-dt)<=0){ STO.cT=.8; const L=STO.L=stoOffer(); stoHomeStep();
    let b=null, bd=170; for(const M of L){ const p=stoSpotOf(M), d=Math.hypot(p.x-car.x,p.z-car.z); if(d<bd){ bd=d; b=M; } } if(STO.cont && STO.cont.M!==b){ if(STO.cont.A) stoManFree(STO.cont.A); STO.cont=null; } if(b && !STO.cont) stoContMake(b); }
  const C=STO.cont; if(C) stoMarkPose(STO.mk2||(STO.mk2=stoMarkMake()),C.p,{ r:2.4, top:2.6 }); else if(STO.mk2) STO.mk2.g.visible=false;
  if(ASK.on || performance.now()<STO.tEnd+(C && C.M.auto? 1500 : 6500)) return; const slow=Math.hypot(car.vx,car.vz)<2, D=STO.home && STO.home.A;
  if(D && FOOT.on && slow && !POLICE.on && stoHomeTales(D)) return; if(!C) return; const d=Math.hypot(C.p.x-car.x,C.p.z-car.z); if(C.A) C.A.look=d<14? car : null; if(d>10) C.arm=true;
  if(!C.arm || d>(C.M.auto? 6 : FOOT.on? 2.6 : 5.5) || (!slow && !C.M.auto)) return; if(POLICE.on){ if(performance.now()>(STO.polT||0)){ STO.polT=performance.now()+6000; showMsg('Najprv sa zbav polície',1800); } return; }
  C.arm=false; const M=C.M; if(M.auto){ stoStart(M.id); return; } gameAsk('<b>'+M.name+'</b><br>'+M.info+'<br><br>Začať misiu?',()=>stoStart(M.id),null,true);
}

/* ---------- domov hrdinu na Vinohradoch (miesta v story-intro.js): dedo na lavičke a vozidlá, na ktorých hráč práve nejazdí ---------- */
function stoHomeOff(){ const H=STO.home; if(!H) return; STO.home=null; for(const P of H.cars) if(P.on) stoKitHide(P.key); if(H.A) stoManFree(H.A); stiHomeProps(false); }
function stoKitHide(k){ const K=CAR_MODELS[k].kit; if(K.group===carGroup || (FOOT.left && FOOT.left.key===k)) return; K.group.visible=false; if(K.extra) for(const e of K.extra) e.visible=false; }
function stoHomeStep(){
  if(!STO.mode || STO.on || !stoDone('uvod')){ stoHomeOff(); return; } const Q=stiHomeSpot(), d=Math.hypot(Q.x-car.x,Q.z-car.z); if(d>320){ stoHomeOff(); return; } if(d>260 && !STO.home) return;
  const H=STO.home||(STO.home={ cars:[], A:null, seat:null, arm:true }); if(!H.A){ H.seat=stiHomeProps(true); H.A=stoAct('dedo'); stiSit(H.A); }
  H.cars=H.cars.filter(P=>P.on && P.key!==carKey && !(FOOT.left && FOOT.left.key===P.key)); for(const k of stoMine()) if(k!==carKey && !(FOOT.left && FOOT.left.key===k) && !H.cars.some(P=>P.key===k)){ const p=stiSlot(k), P=stoParkKit(k,p.x,p.z,p.h); if(P) H.cars.push(P); }
}
// dedo rozpráva: odohrané historické misie sa pri ňom dajú zopakovať
function stoHomeTales(D){
  const H=STO.home, Q=stiTalkSpot(), d=Math.hypot(Q.x-car.x,Q.z-car.z); D.look=d<9? car : null; if(d>5) H.arm=true; if(d>1.9 || !H.arm || !stoDone('rok38') || !stoDone('rok45')) return false; H.arm=false;
  gameAsk('<b>Dedo spomína</b><br>„Ktorú chceš počuť ešte raz?“',()=>stoStart('rok38'),null,true,['November 1938','Nič','Marec 1945'],()=>stoStart('rok45')); return true;
}
