'use strict';
// Levice 3D – stav hry, ovládanie, slučka, štart
/* ---------------- 10. stav hry, ovládanie, smyčka ---------------- */
let state='loading';   // loading | menu | drive | paused
let odo=0, driveT=0, hits=0;
// počítadlo zrazených chodcov (HUD: riadok v paneli, na mobile 💥 vedľa rýchlosti)
// kind: 'car' zrazený, 'shot' zastrelený alebo výbuch, 'fist' zbitý; podľa toho polícia uvedie dôvod (hitsWhy)
const HITS={ car:0, shot:0, fist:0 };
function hitsWhy(arrest){ const k=['car','shot','fist'].find(q=>HITS[q]===hits), n=arrest? '<b>'+hits+'</b>' : hits;
  return k==='car'? (arrest? 'zrazenie ' : 'Zrazil si ')+n+' chodcov' : k==='shot'? (arrest? 'zastrelenie ' : 'Zastrelil si ')+n+' ľudí' : k==='fist'? (arrest? 'zbitie ' : 'Zbil si ')+n+' ľudí' : (arrest? '' : 'Máš na svedomí ')+n+' obetí'; }
function addHit(kind, msg){
  if(!hits) HITS.car=HITS.shot=HITS.fist=0; hits++; HITS[kind||'car']++;
  const t=String(hits); document.getElementById('hits').textContent=t;
  showMsg((msg||'Zrazený chodec')+' – spolu '+hits, 1300);
  wantCrime(1.2); if(hits>=POLICE.next && !STO.on){ if(!POLICE.on) startPolice(); else WANT.heat=Math.max(WANT.heat,WANT_LV[2]); }      // jediná hliadka k streľbe: po piatich obetiach dostane posily
}
const keys={};
// dotykové ovládanie: joystick (plyn/brzda + plynulé riadenie) a tlačidlá, ktoré „stláčajú“ klávesy
const IS_TOUCH=('ontouchstart' in window) || (window.matchMedia && matchMedia('(pointer:coarse)').matches);
const TOUCH={ steer:0, up:false, down:false };
function initTouch(){
  if(!IS_TOUCH) return;
  document.body.classList.add('touch');
  document.getElementById('startbtn').textContent='Jazdiť';
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{ code }));
  // dlhé podržanie: bez výberu textu, lupy a kontextového menu
  for(const el of [document.getElementById('touch'), document.getElementById('joy')])
    el.addEventListener('touchstart',e=>{ if(e.target.closest('.tbtn,#joy')) e.preventDefault(); },{ passive:false });
  document.addEventListener('selectstart',e=>e.preventDefault());
  document.addEventListener('contextmenu',e=>e.preventDefault());
  for(const b of document.querySelectorAll('#touch .tbtn')){
    let id=null;
    b.addEventListener('pointerdown',e=>{ e.preventDefault(); if(id!==null) return; id=e.pointerId; b.setPointerCapture(id); b.classList.add('down'); key(b.dataset.key,true); });
    const up=e=>{ if(e.pointerId!==id) return; id=null; b.classList.remove('down'); key(b.dataset.key,false); };
    b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up);
  }
  const joy=document.getElementById('joy'), knob=document.getElementById('knob');
  let jid=null;
  const move=e=>{
    const r=joy.getBoundingClientRect(), R=r.width/2;
    let x=(e.clientX-r.left-R)/R, y=(e.clientY-r.top-R)/R; const l=Math.hypot(x,y); if(l>1){ x/=l; y/=l; }
    knob.style.transform='translate('+(x*R*.62)+'px,'+(y*R*.62)+'px)';
    const ax=Math.abs(x)<.12? 0 : (x-Math.sign(x)*.12)/.88;          // mŕtva zóna
    TOUCH.steer=Math.sign(ax)*Math.min(1,Math.abs(ax)**1.4*1.15);    // jemne pri strede, naplno na okraji
    TOUCH.up=y<-.28; TOUCH.down=y>.32;
  };
  const end=e=>{ if(e.pointerId!==jid) return; jid=null; knob.style.transform=''; TOUCH.steer=0; TOUCH.up=TOUCH.down=false; };
  joy.addEventListener('pointerdown',e=>{ e.preventDefault(); if(jid!==null) return; jid=e.pointerId; joy.setPointerCapture(jid); move(e); });
  joy.addEventListener('pointermove',e=>{ if(e.pointerId===jid) move(e); });
  joy.addEventListener('pointerup',end); joy.addEventListener('pointercancel',end);
  // rozhliadanie prstom po obrazovke, dvoma prstami priblíženie
  const cv=document.getElementById('game'), pts=new Map(); let pinch=0;
  cv.style.touchAction='none';
  cv.addEventListener('pointerdown',e=>{ if(e.pointerType==='mouse'||(state!=='drive'&&state!=='paused')) return;
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); look.drag=true; look.idle=0;
    if(pts.size===2){ const [a,b]=[...pts.values()]; pinch=Math.hypot(a.x-b.x,a.y-b.y); } });
  cv.addEventListener('pointermove',e=>{ const p=pts.get(e.pointerId); if(!p) return;
    if(pts.size===1){ look.yaw+=(e.clientX-p.x)*.008; look.pitch=Math.max(lookPitchMin(),Math.min(1.0,look.pitch+(e.clientY-p.y)*.005)); }
    p.x=e.clientX; p.y=e.clientY;
    if(pts.size===2){ const [a,b]=[...pts.values()], d=Math.hypot(a.x-b.x,a.y-b.y); if(pinch>0) lookZoomBy(pinch/d); pinch=d; } });
  const lend=e=>{ if(!pts.delete(e.pointerId)) return; pinch=0; if(!pts.size){ look.drag=false; look.idle=0; } };
  cv.addEventListener('pointerup',lend); cv.addEventListener('pointercancel',lend);
}
window.addEventListener('keydown', e=>{
  if(ASK.on){ askKey(e); return; }   // otvorená otázka áno/nie – klávesy len pre ňu
  if(STO.cine){ stoCineKey(e); return; }   // filmová scéna: Enter ďalšia veta, Esc preskočiť (story.js)
  if(e.ctrlKey && state==='drive' && /^(KeyW|KeyS|KeyA|KeyD|KeyQ|KeyE|KeyR|KeyP|KeyH|KeyK|KeyG|KeyB|KeyM|KeyV|KeyF|KeyX|Space|PageUp|PageDown)$/.test(e.code)) e.preventDefault();   // Ctrl = pohľad dozadu – nie skratky prehliadača
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab'].includes(e.code)) e.preventDefault();   // Tab = veľká mapa (nie presun fokusu)
  if(MIS.open){ misKey(e); return; }     // otvorený zoznam misií (missions.js)
  if(JUMP.open){ jumpKey(e); return; }   // otvorený zoznam skokových výziev (jumps.js)
  keys[e.code]=true;
  if(e.code==='KeyJ' && !e.repeat && state==='drive' && bmxOn() && bmxKeyJ()) return;   // BMX v skejtparku: jazda na body (bmx.js)
  if(e.code==='KeyJ' && state==='drive' && (AIM.on || BMX.aim) && !JET.on && !FOOT.on) return;   // J = paľba zo zbrane vozidla
  if(e.code==='KeyJ' && !e.repeat && state==='drive' && !FOOT.on && !JET.on){ jumpPanel(true); return; }   // pešo je J streľba
  if(e.code==='KeyJ' && !e.repeat && state==='drive' && JET.on){ misPanel(true); return; }   // v lietadle misie
  if(e.code==='KeyU' && !e.repeat && state==='drive'){ stoMenu(); return; }   // príbeh: stav, v misii kontrolný bod (story.js)
  if(e.code==='KeyI' && !e.repeat && state==='drive' && JET.on) ckpToggle();   // pohľad z kabíny (cockpit.js)
  if(state==='menu') menuKey(e);   // výber vozidla a miesta (menu.js)
  if(e.code==='KeyM'){
    // M vypína len hudbu – motor, klaksón a efekty hrajú ďalej
    audio.musicOff=!audio.musicOff;
    menuMusicMute(audio.musicOff);                              // hudba úvodu (načítanie, menu)
    bgMusic();                                                  // hlavná / naháňačka / zatknutie podľa situácie
    showMsg(audio.musicOff?'Hudba vypnutá ':'Hudba zapnutá ',1200);
  }
  if(e.code==='KeyP' && (state==='drive'||state==='paused')){
    if(mpNoPause() && state==='drive'){ if(HELP_OPEN) HELP_OPEN=false; else if(!e.repeat) showMsg('Online sa hra pozastaviť nedá',1500); }
    else if(state==='drive'){ state='paused'; hornOff(); }
    else gameResume();
  }
  // H = pauza s nápovedou kláves (inak je nápoveda skrytá); ďalšie H, P alebo Esc pokračuje; online sa nápoveda len ukáže a hra beží ďalej
  if(e.code==='Escape' && !e.repeat && state==='drive' && HELP_OPEN){ HELP_OPEN=false; return; }
  if(e.code==='Escape' && !e.repeat && state==='paused' && HELP_OPEN){ gameResume(); return; }   // return: ten istý Esc by v stave drive hneď otvoril otázku „Späť do menu“
  if(e.code==='KeyH' && !e.repeat && (state==='drive'||state==='paused')){
    if(mpNoPause() && state==='drive'){ HELP_OPEN=!HELP_OPEN; if(HELP_OPEN) uiHelpShow(); }
    else if(state==='drive'){ state='paused'; HELP_OPEN=true; uiHelpShow(); hornOff(); }
    else gameResume();
  }
  if(e.code==='KeyE' && !e.repeat && state==='drive' && !JET.on && !(!IS_TOUCH && wbdOn() && !WBD.gnd)) footToggle();   // vystúpiť z auta / nastúpiť (src/onfoot.js); v lietajúcom dobovom lietadle je E smerovka
  if(e.code==='KeyF' && !e.repeat && state==='drive' && !JET.on) prvUse();   // dávka pervitínu (pervitin.js); v lietadle je F klapky a svetlice
  if(e.code==='KeyR' && state==='drive' && FOOT.on){ if(!e.repeat) footReload(); }   // pešo: prebiť pištoľ
  if((e.code==='ControlLeft' || e.code==='ControlRight') && !e.repeat && state==='drive' && FOOT.on) footCrouch();   // pešo: skrčiť sa / vstať (prepína sa, lebo podržané Ctrl + W v prehliadači zatvára kartu)
  if(state==='drive' && FOOT.on && !e.repeat){ if(e.code==='KeyQ') footWeapon(1); else if(/^Digit[1234]$/.test(e.code)) footWeapon(FOOT_WPN_ORDER[+e.code[5]-1]); }   // pešo: Q / 1–4 = zbraň
  else if(e.code==='KeyR' && state==='drive'){ if(JET.on){ if(JET.type!=='l39') jetFire(); } else if(!e.repeat) resetCar(); }   // stíhačka: raketa (podržanie = paľba); L-39 rakety nemá (R = vyvažovanie)
  if(e.code==='KeyV' && !e.repeat && state==='drive' && !JET.on && !wbdOn() && !arrestBusy) showMsg(STO.mode? 'Tvoje vozidlá stoja pred panelákom na Vinohradoch' : 'Vozidlo si zmeníš v menu (Esc)',1700);   // V v lietadle = kanón (l39.js)
  if(e.code==='KeyN' && !e.repeat && state==='drive'){                     // L-39 / MiG-29: nastúpiť z auta pri stojane / vystúpiť na zemi (src/l39.js, src/jet.js)
    if(JET.on){ if(JET.type==='l39') l39Exit(); else jetExit(); }
    else if((l39Near() || jetNear()) && stoLocked('jet')) showMsg('Lietadlá sú strážené – v príbehu sa k nim dostaneš až po poslednej misii',2600);
    else if(FOOT.on && (l39Near() || jetNear())){ footEnter(true,false); if(l39Near()) l39Enter(); else jetEnter(); }   // pešo k lietadlu: auto sa presunie k stroju pri vystúpení
    else if(l39Near()) l39Enter();
    else if(jetNear()) jetEnter();
    else showMsg('L-39 a MiG-29 stoja na odbavovacej ploche v Tekovskom Hrádku',2600); }
  if(e.code==='Escape' && !e.repeat && state==='drive') gameAsk(menuAskText(), gameToMenu);   // aj počas pretekov a naháňačky
  if(e.code==='KeyK' && state==='drive' && !e.repeat && vehSirenKey()) return;   // sanitka, hasiči, polícia: majáky a siréna (vehicles.js)
  if(e.code==='KeyK' && state==='drive' && !e.repeat && !FOOT.on){ hornOn(); hornScare(); hornT=.6; }   // klaksón (H je nápoveda)
});
window.addEventListener('keyup', e=>{ keys[e.code]=false; if(e.code==='KeyK') hornOff(); });
let HELP_OPEN=false;   // pauza vyvolaná klávesom H – zobrazí nápovedu kláves (#hint)
function gameResume(){ HELP_OPEN=false; state='drive'; if(audio.ctx&&audio.ctx.state==='suspended')audio.ctx.resume(); showMsg('Jazdíme ďalej',1200); }
// otázka áno/nie uprostred obrazovky (brána pretekov, návrat do menu): Enter / A = áno, Esc / N / Backspace = nie;
// hold = auto počas otázky stojí na mieste
const ASK={ on:false, yes:null, no:null, alt:null, hold:null };
function gameAsk(html, yes, no, stop, lab, alt){   // lab = vlastné popisky tlačidiel [áno, nie, tretie]; alt = čo spraví tretie (klávesa N)
  let el=document.getElementById('askBox');
  if(!el){ el=document.createElement('div'); el.id='askBox';
    el.innerHTML='<div class="q"></div><div class="b"><button type="button" class="y">Áno <kbd>Enter</kbd></button><button type="button" class="a"></button><button type="button" class="n">Nie <kbd>Esc</kbd></button></div>';
    el.querySelector('.a').addEventListener('click', e=>{ e.stopPropagation(); askClose('alt'); });
    el.querySelector('.y').addEventListener('click', e=>{ e.stopPropagation(); askClose(true); });
    el.querySelector('.n').addEventListener('click', e=>{ e.stopPropagation(); askClose(false); });
    document.body.appendChild(el); }
  el.querySelector('.q').innerHTML=html; el.querySelector('.y').innerHTML=(lab? lab[0] : 'Áno')+' <kbd>Enter</kbd>'; el.querySelector('.n').innerHTML=(lab? lab[1] : 'Nie')+' <kbd>Esc</kbd>'; const a3=el.querySelector('.a'); a3.style.display=alt? '' : 'none'; if(alt) a3.innerHTML=lab[2]+' <kbd>N</kbd>'; el.classList.add('on');
  const dark=STO.el && STO.el.stoFade.classList.contains('on');   // v čiernom prechode príbeh hráča práve prenáša inam – na mieste ho nedržať
  Object.assign(ASK,{ on:true, yes, no, alt:alt||null, hold: stop!==false && !dark? { x:car.x, z:car.z, h:car.h } : null });
  hornOff(); for(const k in keys) keys[k]=false; TOUCH.up=TOUCH.down=false; TOUCH.steer=0;
}
function askClose(ok){
  if(!ASK.on) return;
  const f= ok==='alt'? ASK.alt : ok? ASK.yes : ASK.no; ASK.on=false; ASK.hold=null;
  const el=document.getElementById('askBox'); if(el) el.classList.remove('on');
  if(f) f();
}
function askKey(e){
  keys[e.code]=false; if(e.repeat) return;
  if(/^(Enter|NumpadEnter|KeyA|KeyY|KeyZ)$/.test(e.code)){ e.preventDefault(); askClose(true); }
  else if(e.code==='KeyN' && ASK.alt){ e.preventDefault(); askClose('alt'); }
  else if(/^(Escape|Backspace|KeyN)$/.test(e.code)){ e.preventDefault(); askClose(false); }
}
// Esc: späť do menu (výber vozidla, potom miesta) – ukončí preteky, naháňačku aj hudbu jazdy
function gameToMenu(){
  if(state!=='drive' && state!=='paused') return;
  footEnter(true,true); footMenuReset(); pkdReset(); FOOT.hp=100;   // pešo: späť do auta, ukradnuté auto do premávky (src/onfoot.js)
  raceStop(); misStop(); HIST.toMenu=true; try{ stoStop(); }finally{ HIST.toMenu=false; } if(STO.mode) stoMode(false);
  if(typeof l39TutEnd==='function') l39TutEnd();   // tutoriál autopilota L-39 (src/l39.js)
  if(POLICE.on){ sirenStop(); POLICE.on=false; hidePoliceUnits(); removeHelicopter(); document.getElementById('chase').classList.remove('on'); chaseMusic(false); }
  hits=0; POLICE.next=5; document.getElementById('hits').textContent='0';   // nová hra = nový počet
  hornOff(); HELP_OPEN=false; for(const k in keys) keys[k]=false;
  car.vx=car.vz=0; look.yaw=look.pitch=0; look.drag=false;
  state='menu';
  if(typeof Music!=='undefined' && Music.playing) Music.stop();
  menuMusicStart();
  document.getElementById('touch').classList.remove('on');
  document.getElementById('overlayStart').style.display='';
  document.body.classList.add('inMenu');
  menuPhase(MENU.key==='pribeh'? 'mode' : 'veh');   // z príbehu do hlavného menu, z voľnej jazdy rovno na výber vozidla
}
// Ctrl + W sa v prehliadači nedá zakázať: kým je Ctrl v hre stlačený, prehliadač sa pred zatvorením karty aspoň opýta
window.addEventListener('beforeunload', e=>{ if(state!=='drive' || !(keys['ControlLeft']||keys['ControlRight'])) return; for(const k in keys) keys[k]=false; e.preventDefault(); e.returnValue=''; });
window.addEventListener('blur', ()=>{ for(const k in keys) keys[k]=false; hornOff(); });
initTouch();
document.getElementById('mini').addEventListener('click', ()=>{ if(state==='drive'||state==='paused') BIGMAP.touchOn=!BIGMAP.touchOn; });   // dotyk: veľká mapa
document.getElementById('menuBtn').addEventListener('click', e=>{ e.stopPropagation(); if(state==='drive' && !ASK.on) gameAsk(menuAskText(), gameToMenu); });   // dotyk: Esc nemá
document.getElementById('storyBtn').addEventListener('click', e=>{ e.stopPropagation(); stoMenu(); });   // dotyk: klávesa U nie je
document.getElementById('startbtn').addEventListener('click', ()=>{ if(state==='menu') startDrive(); });
document.getElementById('devbtn').addEventListener('click', e=>{ e.stopPropagation(); if(state==='menu') devStart(); });   // režim vývojára (dev.js)
// online sa prepnutím karty nepozastaví: prehliadač ju prestane kresliť, ostatným stojím na mieste a po návrate hra hneď pokračuje (zvuk motora by inak hučal ďalej)
let HID_SND=false;
document.addEventListener('visibilitychange', ()=>{
  if(!document.hidden){ if(HID_SND){ HID_SND=false; audio.ctx.resume(); } return; }
  if(state==='drive' && mpNoPause()){ for(const k in keys) keys[k]=false; hornOff(); mpAway(); if(audio.ctx && audio.ctx.state==='running'){ HID_SND=true; audio.ctx.suspend(); } return; }
  if(state==='drive'){ state='paused'; hornOff(); showMsg('Pauza – P pokračuje',3000);} });

// miesto štartu v menu podľa druhu vozidla (veh: 'car' | 'mig' | 'l39' | 'wbd' | 'mi8', menu.js): autom Levice (pri hrade), Hronské Kľačany
// (pred kostolom), Starý Tekov (námestie), Tlmače (MsKS), Mochovce (elektráreň), letisko pri lietadlách; lietadlá na prahu
// dráhy v Tekovskom Hrádku. Vozidlo sa presunie hneď – menu ukazuje náhľad okolia.
const START_PLACES=[
  { key:'levice', veh:'car', label:'Levice', info:'pri Levickom hrade', at:()=>hpkSpawn()||WORLD.spawn },
  { key:'pribeh', veh:'car', label:'Príbeh', info:'misie, postavy a voľby', at:()=>stiSpawn() },   // stanica pri prvom štarte, inak dom hrdinu (story-intro.js)
  { key:'klacany', veh:'car', label:'Hronské Kľačany', info:'pred kostolom', at:()=>klacanySpawn() },
  { key:'starytekov', veh:'car', label:'Starý Tekov', info:'na námestí', at:()=>roadSpawnAt(48.2451624,18.5356582) },
  { key:'tlmace', veh:'car', label:'Tlmače', info:'pri MsKS', at:()=>roadSpawnAt(48.2898205,18.5306156) },
  { key:'race', veh:'car', label:'Preteky', info:'Tesco – vojdi do brány', at:()=>raceLobbySpawn() },   // race.js: brána na parkovisku pri Tescu
  { key:'mochovce', veh:'car', label:'Mochovce', info:'pri jadrovej elektrárni', at:()=>mochSpawn() },
  { key:'letiskoCar', veh:'car', label:'Tekovský Hrádok', info:'pri lietadlách – N nastúpiš', at:()=>L39.built? l39CarSpawn() : null },
  { key:'letisko', veh:'mig', label:'Tekovský Hrádok', info:'na prahu dráhy', at:()=>letiskoSpawn() },
  { key:'migMis', veh:'mig', label:'Misie', info:'ostrý štart, PVO, letecký deň', at:()=>letiskoSpawn() },   // missions.js: po štarte sa otvorí zoznam
  { key:'wbd', veh:'wbd', label:'Tekovský Hrádok', info:'na prahu dráhy', at:()=>letiskoSpawn() },   // B-534 a Bf 109 štartujú len z letiska (warbirds.js)
  { key:'heliport', veh:'mi8', label:'Levice', info:'heliport nemocnice', at:()=>hflBase('heliport') },   // Mi-8 štartuje len z heliportu alebo z letiska (heli-fly.js)
  { key:'letiskoMi8', veh:'mi8', label:'Tekovský Hrádok', info:'na letisku', at:()=>hflBase('letisko') },
  { key:'l39', veh:'l39', label:'Tekovský Hrádok', info:'na prahu dráhy', at:()=>l39Spawn() },
  { key:'l39Mis', veh:'l39', label:'Misie', info:'slalom, strelnica, letecký deň', at:()=>l39Spawn() } ];
// štart na najbližšej ceste (nie poľnej) pri bode lat, lon – v smere úseku cesty
function roadSpawnAt(lat, lon){
  const P=project(lat,lon); let best=null;
  for(const sg of WORLD.roadGrid.query(P.x,P.z,[])){ if(!sg.road || sg.road.hw==='track' || sg.road.bridge) continue;
    const q=segClosest(P.x,P.z,sg.ax,sg.az,sg.bx,sg.bz), sc=q.d+(sg.road.hw==='service'? 40 : 0)+(sg.road.name? 0 : 25);   // radšej pomenovaná hlavná ulica
    if(!best || sc<best.sc) best={ ...q, sg, sc }; }
  if(!best) return null;
  return { x:best.x, z:best.z, h:Math.atan2(best.sg.bz-best.sg.az, best.sg.bx-best.sg.ax) };
}
let startPlace='levice';
function buildPlacePick(kind){
  const box=document.getElementById('placePick'); if(!box) return;
  const list=START_PLACES.filter(p=>p.veh===(kind||'car') && p.key!=='pribeh' && p.at());   // príbeh sa púšťa z hlavného menu (menu.js)
  box.innerHTML='';
  for(const P of list){ const bt=document.createElement('button'); bt.dataset.place=P.key;
    bt.innerHTML='<b>'+P.label+'</b><span>'+P.info+'</span>';
    bt.addEventListener('click', e=>{ e.stopPropagation(); setStartPlace(P.key); });
    if(P.key===startPlace) bt.classList.add('sel'); box.appendChild(bt); }
  startOvlApply();   // a s voľbou miesta aj nápoveda ovládania na úvodnej obrazovke
}
function setStartPlace(key){
  const P=START_PLACES.find(p=>p.key===key), s=P&&P.at(); if(!s) return;
  startPlace=key; const l39p=P.veh==='l39', migp=P.veh==='mig';
  // na letisku sedíš hneď v lietadle – MiG-29, alebo L-39 Albatros (zdieľajú JET, src/l39.js)
  if(!l39p){ JET.type='mig'; JET.lim=null; JET.gearH=JET_GEARH_MIG; }
  if(l39p){ if(!l39Start()) placeCar(s.x,s.z,s.h); }   // sedíš v L-39 (auto odloží jetReset); keby stroj nie je, aspoň auto na ploche
  else { placeCar(s.x,s.z,s.h); pkdClear(s.x,s.z,5.5);      // zaparkované auto na mieste štartu by hráča vytlačilo – hneď, fyzika beží skôr ako pkdStep
    jetEnable(migp); if(!migp) jetCarBack();   // pri MiGu postaví L-39 na stojan samo (l39HomeStand v jetEnable)
    // inde sa nelieta: L-39 späť na stojan (inak by ostalo, kde pristálo, alebo schované) – až po
    // vypnutí lietadla, aby l39Pose (píše zdieľané JET.pos) nepresunulo práve lietaný stroj
    if(!migp && L39.built) l39HomeStand(); }
  misStop(); raceStop(); if(state==='menu') stoStop();   // nové miesto = koniec rozbehnutých pretekov (race.js) a misie príbehu
  if(P.veh==='mi8'){ hflPadClear(); car.y=hflFloor(s.x,s.z,1e4); }   // náhľad v menu: vrtuľník stojí na betóne
  spawnAllPeds();
  for(const bt of document.querySelectorAll('#placePick button')) bt.classList.toggle('sel', bt.dataset.place===key);
  startOvlApply();
  menuPlaceCaption(); MENU.orbit=0;   // popis a kamera náhľadu (menu.js)
}
// --- úvodná obrazovka: po voľbe lietadla ukážeme ovládanie stroja (rovnaké ako nápoveda v hre)
// a skryme výber auta; popis auta a text o autách si poznamenáme pri prvom prepnutí, aby sa vrátili späť
const START_OVL={
  letisko:{ machine:'MiG-29',
    keys:'<div><b>Plyn</b><span><kbd>PgUp</kbd><kbd>PgDn</kbd></span></div>'+
      '<div><b>Forsáž</b><span><kbd>ľavý Shift</kbd></span></div>'+
      '<div><b>Nos dole / hore</b><span><kbd>W</kbd><kbd>S</kbd> alebo <kbd>↑</kbd><kbd>↓</kbd></span></div>'+
      '<div><b>Náklon</b><span><kbd>A</kbd><kbd>D</kbd></span></div>'+
      '<div><b>Smerovka</b><span><kbd>Q</kbd><kbd>E</kbd></span></div>'+
      '<div><b>Brzdy</b><span><kbd>Ctrl</kbd> alebo <kbd>B</kbd></span></div>'+
      '<div><b>Podvozok</b><span><kbd>G</kbd></span></div>'+
      '<div><b>Raketa</b><span><kbd>R</kbd> podrž = paľba</span></div>'+
      '<div><b>Klamné ciele</b><span><kbd>F</kbd></span></div>'+
      '<div><b>Zámok rakety</b><span><kbd>Medzerník</kbd> drž pri cieli</span></div>'+
      '<div><b>Arkáda / simulácia</b><span><kbd>X</kbd></span></div>'+
      '<div><b>Kabína / zvonku</b><span><kbd>I</kbd></span></div>'+
      '<div><b>Pohľad dozadu</b><span><kbd>C</kbd></span></div>'+
      '<div><b>Mapa</b><span><kbd>Tab</kbd></span></div>'+
      '<div><b>Hudba</b><span><kbd>M</kbd></span></div>',
    touch:'<b>Plyn</b> posuvník vpravo · <b>joystick</b> = knipel · <b>Forsáž</b><br><b>Zamerať</b> (drž pri cieli) · <b>Raketa</b> (drž = paľba) · <b>Podvozok</b><br><b>Oko</b> hore = kabína / zvonku · ťahaj prstom po obrazovke – rozhliadanie',
    spots:'Stroj čaká na <b>prahu dráhy</b> (juhovýchodný koniec), smeruje na severozápad. <b>Plyn</b> na 100 % (podrž <kbd>PgUp</kbd>), po pár stovkách metrov <b>G</b> – podvozok hore, a stúpaj. Pri rýchlosti okolo <b>1 200 km/h</b> (M 1) sa ozve <b>sonický tresk</b>.<br>Nad Mochovcami je <b>zakázaný priestor</b> s batériami PVO – namieria si ťa rakety LZP-1. Proti nim máš klamné ciele (<kbd>F</kbd>) a let nízko za terénom.' },
  l39:{ machine:'Aero L-39 Albatros',
    keys:'<div><b>Plyn</b><span><kbd>PgUp</kbd><kbd>PgDn</kbd></span></div>'+
      '<div><b>Vyvažovanie</b><span><kbd>T</kbd><kbd>R</kbd></span></div>'+
      '<div><b>Nos dole / hore</b><span><kbd>W</kbd><kbd>S</kbd></span></div>'+
      '<div><b>Náklon</b><span><kbd>A</kbd><kbd>D</kbd></span></div>'+
      '<div><b>Smerovka</b><span><kbd>Q</kbd><kbd>E</kbd></span></div>'+
      '<div><b>Klapky</b><span><kbd>F</kbd> 0/25/45°</span></div>'+
      '<div><b>Podvozok</b><span><kbd>G</kbd></span></div>'+
      '<div><b>Brzdy</b><span><kbd>X</kbd> vo vzduchu vzdušná brzda</span></div>'+
      '<div><b>Autopilot</b><span><kbd>Z</kbd> panel nad prístrojmi: HDG / NAV / APR (ILS na dráhu) / ALT / VS / A/THR – koliesko alebo − + mení hodnotu, klik na číslo prevezme aktuálnu; tlačidlo TUTORIÁL na doske vpravo ukáže postup</span></div>'+
      '<div><b>Vystúpiť / nastúpiť</b><span><kbd>N</kbd> na zemi, do 9 km/h</span></div>'+
      '<div><b>Kabína / zvonku</b><span><kbd>I</kbd></span></div>'+
      '<div><b>Pohľad dozadu</b><span><kbd>C</kbd></span></div>'+
      '<div><b>Mapa</b><span><kbd>Tab</kbd></span></div>'+
      '<div><b>Pauza</b><span><kbd>P</kbd></span></div>'+
      '<div><b>Hudba</b><span><kbd>M</kbd></span></div>',
    touch:'<b>Plyn</b> posuvník vpravo · <b>joystick</b> = knipel · <b>BRZDY</b><br><b>KLAPKY</b> 0/25/45° · <b>PODVOZOK</b> · <b>lietadlo</b> hore = vystúpiť / nastúpiť<br><b>oko</b> hore = kabína / zvonku · ťahaj prstom po obrazovke – rozhliadanie',
    spots:'Stojí na prahu dráhy (juhovýchodný koniec), smerom na severozápad – 472 m betónu. <b>Plyn</b> na maximum (podrž <kbd>PgUp</kbd>) a pri <b>185 km/h</b> potiahni nos hore, hneď nato <b>G</b> – podvozok hore.<br>Na pristátie daj <b>F</b> dvakrát (45°), vysuň podvozok a drž <b>180 – 190 km/h</b>; pod 10 m povytiahni nos a nechaj ho dosadnúť. Pod 175 km/h začne strácať krídlo. Pri Mochovciach si to nedávaj – zakázaný priestor s batériami PVO.' } };
// preteky: len iný popis (ovládanie a vozidlo ostávajú ako pri aute)
START_OVL.race={ spots:'Stojíš na parkovisku pri <b>Tescu</b>. Vojdi do žltej <b>brány Preteky</b> – hra sa spýta, či chceš začať, a presunie ťa na rošt v Tlmačoch.<br><b>Preteky Tlmače → Kalná</b> (~17 km): z Tlmáč po Tlmačskej ceste do Levíc, cez mesto na Kalnickú cestu, po nadjazde a ďalej až do Kalnej nad Hronom. Proti tebe idú traja súperi.<br>Trasa je <b>žltá čiara</b> na minimape aj na veľkej mape (<kbd>Tab</kbd>), každý kilometer je modrá brána. Skratky sa nerátajú. <kbd>Backspace</kbd> vzdá preteky, po dojazde <kbd>Enter</kbd> = znova. Najlepší čas sa pamätá.' };
START_OVL.migMis={ ...START_OVL.letisko, spots:'Po štarte sa otvorí <b>zoznam misií</b>, neskôr ho vyvoláš klávesom <kbd>J</kbd>.<br><b>Ostrý štart</b>: dobehni neznáme lietadlo skôr, než vletí nad Mochovce. <b>Umlčanie PVO</b>: znič batérie okolo elektrárne. <b>Wild Weasel</b>: vyprovokuj skryté radary a kry prieskumnú dvojicu. <b>Obrana Levíc</b>: v noci zostreľ Shahedy a Kalibry skôr, než doletia na mesto, a nevleť do paľby vlastných ZU-23. <b>Letecký deň</b>: päť figúr nad letiskom.' };
START_OVL.l39Mis={ ...START_OVL.l39, spots:'Po štarte sa otvorí <b>zoznam misií</b>, neskôr ho vyvoláš klávesom <kbd>J</kbd>.<br><b>Slalom nad Hronom</b>: prstence na čas, začínaš vo vzduchu. <b>Strelnica</b>: šesť terčov kanónom (<kbd>medzerník</kbd>). <b>Obrana Levíc</b>: v noci zostreľ Shahedy a Kalibry skôr, než doletia na mesto. <b>Letecký deň</b>: päť figúr nad letiskom.' };
const START_OVL_SAH={};   // pôvodné texty úvodnej obrazovky (auto), odložené pri prvom prepnutí
function startOvlApply(){
  const card=document.getElementById('overlayStart'); if(!card) return;
  const k=card.querySelector('.keys'), t=card.querySelector('.tkeys'), c=card.querySelector('.car'),
        s=card.querySelector('.spots'), b=document.getElementById('startbtn');
  if(START_OVL_SAH.keys===undefined){ START_OVL_SAH.keys=k? k.innerHTML : ''; START_OVL_SAH.tkeys=t? t.innerHTML : '';
    START_OVL_SAH.spots=s? s.innerHTML : '';
    START_OVL_SAH.car=c? c.textContent : ''; START_OVL_SAH.btn=b? b.innerHTML : ''; }
  const O=START_OVL[startPlace];
  if(k) k.innerHTML= O&&O.keys? O.keys : START_OVL_SAH.keys;
  if(t) t.innerHTML= O&&O.touch? O.touch : START_OVL_SAH.tkeys;
  if(s) s.innerHTML= (O&&O.spots)? O.spots : START_OVL_SAH.spots;
  // názov zvoleného vozidla nad výberom miesta: stroj, alebo auto
  if(c) c.textContent= O&&O.machine? O.machine : (CAR_MODELS[carKey]? CAR_MODELS[carKey].label : START_OVL_SAH.car);
  if(b) b.innerHTML= O&&O.machine? START_OVL_SAH.btn.replace('Jazdiť','Lietať') : START_OVL_SAH.btn;
}
// deň / noc na štarte (potom cyklus beží ďalej; v menu sa hneď prejaví na scéne)
const START_TIMES=[{ key:'day', label:'Deň', info:'dopoludnie', t:()=>60 }, { key:'night', label:'Noc', info:'reflektory, lampy, svietiace okná', t:()=>DN.T*.7 }];
let startTime='day';
function buildTimePick(){
  const box=document.getElementById('timePick'); if(!box || typeof DN==='undefined') return;
  box.innerHTML='';
  for(const P of START_TIMES){ const bt=document.createElement('button'); bt.dataset.time=P.key;
    bt.innerHTML='<b>'+P.label+'</b><span>'+P.info+'</span>';
    bt.addEventListener('click', e=>{ e.stopPropagation(); setStartTime(P.key); });
    if(P.key===startTime) bt.classList.add('sel'); box.appendChild(bt); }
}
function setStartTime(key){
  const P=START_TIMES.find(p=>p.key===key); if(!P) return;
  startTime=key; DN.t=P.t();
  for(const bt of document.querySelectorAll('#timePick button')) bt.classList.toggle('sel', bt.dataset.time===key);
}
function startDrive(){
  heroSync();   // vzhľad hráča: vo voľnej jazde podľa voľby, v príbehu Beťár (actors.js)
  initAudio();
  if(audio.ctx&&audio.ctx.state==='suspended') audio.ctx.resume();
  menuMusicStop();
  Music.start();
  document.getElementById('overlayStart').style.display='none';
  document.body.classList.remove('inMenu');
  keys['Space']=false; keys['Enter']=false;
  if(IS_TOUCH){
    document.getElementById('touch').classList.add('on');
    const de=document.documentElement, fs=de.requestFullscreen||de.webkitRequestFullscreen;   // celá obrazovka + na šírku (kde sa dá)
    if(fs && !document.fullscreenElement) Promise.resolve(fs.call(de)).then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape')).catch(()=>{});
  }
  state='drive'; if(!JET.on && CAR.spawn) CAR.spawn();   // vrtuľník a historické lietadlá: na zemi na svojom mieste štartu
  if(!JET.on && startPlace==='pribeh'){ stoBegin(); return; }
  if(JET.on && /Mis$/.test(startPlace)){ misPanel(true); return; }   // miesto MISIE: rovno zoznam (missions.js)
  if(JET.on && JET.type==='l39') showMsg(IS_TOUCH? 'L-39: posuvník vpravo = plyn, joystick = knipel, KLAPKY, PODVOZOK, BRZDY, lietadlo hore = vystúpiť' : 'L-39 Albatros: PgUp/PgDn plyn, W/S nos dole/hore, A/D náklon, Q/E smerovka, T/R vyvažovanie, F klapky, G podvozok, X brzdy (vo vzduchu vzdušná brzda), N vystúpiť',8000);
  else if(JET.on) showMsg(IS_TOUCH? 'MiG-29: posuvník vpravo = plyn, forsáž, joystick = knipel, zameraj (podrž pri cieli), raketa (podrž = paľba), kanón, podvozok' : 'MiG-29: PgUp/PgDn plyn, Shift forsáž, W/S nos dole/hore, A/D náklon, Q/E smerovka, Ctrl brzdy, G podvozok, medzerník zámok, R raketa, V kanón, X arkáda/simulácia',6000);
  else if(startPlace==='race') showMsg('Vojdi do žltej brány PRETEKY pred sebou',3500);
  else if(!(CAR.phys && CAR.phys.heli)) showMsg('Voľná jazda – Levice sú tvoje',2600);
}
function placeCar(x,z,h){
  footEnter(true,false); footLeftClear();          // presun (štart, prepustenie…) ukončí chôdzu pešo, opustené auto zmizne
  if(TILES.list.length && !TILES.defer) tilesEnsure(x,z,450);      // presun auta (štart, prepustenie…): okolie postav hneď (defer: dostavia sa pod čiernou obrazovkou, history.js)
  cycTarget.at=0; pedTarget.at=0;                  // počet cyklistov a chodcov podľa nového okolia
  dmgRepair(carGroup); jumpCancel(); car.air=false; car.yG0=undefined; carRollReset();   // rozostavaný skok sa neráta (jumps.js)
  car.x=x; car.z=z; car.h=h; car.vx=car.vz=0; car.y=groundH(x,z); car.steer=0; car.flat=[0,0,0,0];   // nové miesto (prepustenie, nemocnica…) = celé pneumatiky
  camPos.set(car.x-Math.cos(car.h)*12.5, groundH(car.x,car.z)+6.2, car.z-Math.sin(car.h)*12.5);   // kamera rovno za autom
}
// R: späť na najbližšiu cestu, v smere čo najbližšom k doterajšiemu
function resetCar(){
  if(CAR.reset && !FOOT.on && !JET.on){ CAR.reset(); return; }   // vrtuľník a historické lietadlá: späť na miesto štartu
  let nr=nearestRoad(car.x,car.z);
  if(!nr){ for(const s of WORLD.roadSegs){ const c=segClosest(car.x,car.z,s.ax,s.az,s.bx,s.bz); if(!nr||c.d<nr.d) nr={...c,seg:s}; } }
  if(!nr) return;
  const s=nr.seg; let h=Math.atan2(s.bz-s.az, s.bx-s.ax);
  if(Math.cos(h-car.h)<0) h+=Math.PI;
  dmgRepair(carGroup); jumpCancel(); car.air=false; car.yG0=undefined; carRollReset();
  car.x=nr.x; car.z=nr.z; car.h=h; car.vx=car.vz=0; car.steer=0;
  car.y= s.road&&s.road.deckH? deckAtRoad(s.road,car.x,car.z) : groundH(car.x,car.z);
  showMsg('Auto je späť na ceste',1000);
}

let camPos=new THREE.Vector3(0,10,-18), lookPos=new THREE.Vector3();
// rozhliadanie myšou: drž tlačidlo a ťahaj (kamera obieha okolo auta), koliesko = priblíženie;
// po pustení sa kamera o chvíľu sama vráti za auto
const look={ yaw:0, pitch:0, zoom:1, drag:false, idle:9 };
(()=>{
  const cv=document.getElementById('game');
  cv.addEventListener('mousedown',e=>{ if(state!=='drive'&&state!=='paused') return; if(FOOT.on) return;   // pešo mieri myš so zamknutým kurzorom (onfoot.js)
    if(AIM.on || (e.button===2 && bmxOn())) return;   // BVP a vrtuľník mieria myšou, pravé tlačidlo na BMX = pištoľ (bvp.js, bmx.js)
    look.drag=true; look.idle=0; e.preventDefault(); });
  window.addEventListener('mouseup',()=>{ if(look.drag){ look.drag=false; look.idle=0; } });
  window.addEventListener('mousemove',e=>{ if(!look.drag) return;
    look.yaw+=e.movementX*.006; look.pitch=Math.max(lookPitchMin(),Math.min(1.0,look.pitch+e.movementY*.004)); });
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('wheel',e=>{ if(state!=='drive'&&state!=='paused') return; e.preventDefault();
    if(FOOT.on){ if(state==='drive') footWheel(e.deltaY); return; }   // pešo koliesko prepína zbrane (onfoot.js)
    lookZoomBy(Math.exp(e.deltaY*.001)); },{ passive:false });
})();
const CAM_K=IS_TOUCH? .64 : 1;      // na malom displeji je kamera bližšie k vozidlu a pri rozjazde menej zaostáva
function updateCamera(dt){
  const sp=Math.hypot(car.vx,car.vz);
  const dx=Math.cos(car.h), dz=Math.sin(car.h);
  const cs=CAR.cam||1, sc=Math.min(sp,40), dist=(12.5+sc*.12)*cs, hgt=(6.2+sc*.04)*(.5+cs*.5);   // cs: väčšie vozidlo = kamera ďalej
  const cy=carGroup.position.y;
  if(!look.drag){ look.idle+=dt;
    if(look.idle>1.1){ look.yaw=((look.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;   // najkratšou cestou späť
      const kk=1-Math.exp(-dt*2.5); look.yaw-=look.yaw*kk; look.pitch-=look.pitch*kk; } }
  // poloha na guli okolo auta (bez rozhliadania presne za autom ako predtým)
  const R=Math.hypot(dist,hgt)*look.zoom*Math.min(hpkCam(),CAM_K), el=Math.max(.05,Math.min(1.35,Math.atan2(hgt,dist)+look.pitch)), ang=car.h+Math.PI+look.yaw;
  const tx=car.x+Math.cos(ang)*R*Math.cos(el), ty=cy+R*Math.sin(el), tz=car.z+Math.sin(ang)*R*Math.cos(el);
  const k= look.drag? 1-Math.pow(1e-6,dt) : 1-Math.pow(IS_TOUCH? .0002 : .0018,dt);   // pri rozhliadaní hneď, inak hladké dobiehanie
  camPos.x+=(tx-camPos.x)*k; camPos.y+=(ty-camPos.y)*k; camPos.z+=(tz-camPos.z)*k;
  camPos.y=Math.max(camPos.y, groundH(camPos.x,camPos.z)+1.5);   // kamera sa nezaborí do kopca
  camera.position.copy(camPos);
  if(look.shake>0){ const s=look.shake*.35; camera.position.x+=(Math.random()-.5)*s; camera.position.y+=(Math.random()-.5)*s; camera.position.z+=(Math.random()-.5)*s; look.shake=Math.max(0,look.shake-dt*1.8); }   // otras po náraze (knock.js)
  const f=Math.max(0,Math.cos(look.yaw));            // pri pohľade spredu/zboku mierime na auto
  lookPos.set(car.x+dx*5*f*cs,cy+1.2*cs,car.z+dz*5*f*cs);
  camera.lookAt(lookPos);
  // FOV podľa rýchlosti
  const targetFov=58+Math.min(14,sp*.27)+(NITRO.active?7:0);
  camera.fov+=(targetFov-camera.fov)*(1-Math.pow(.95,dt*60)); camera.updateProjectionMatrix();   // rovnako rýchlo pri 60 aj 144 snímkach
  camSun(car.x,cy,car.z);
}
// slnko (tieňová mapa) sleduje vozidlo
function camSun(x, cy, z){
  let shx=x, shz=z;
  if(IS_TOUCH){ const vx=lookPos.x-camera.position.x, vz=lookPos.z-camera.position.z, vl=Math.hypot(vx,vz)||1; shx+=vx/vl*35; shz+=vz/vl*35; }   // mobil: tiene hlavne pred kamerou
  sun.position.set(shx+DN.off.x,cy+DN.off.y,shz+DN.off.z); sun.target.position.set(shx,cy,shz);
}

const carTilt={ p:0, r:0, br:0, bp:0, rv:0, pv:0, lon:0 };
// otáčanie vo vzduchu: car.wr / car.wp = uhlová rýchlosť okolo pozdĺžnej / priečnej osi (rad/s), prevezme sa pri výskoku z toho, ako sa auto
// nakláňalo na rampe (napr. len ľavé kolesá na rampe kamióna → auto sa vo vzduchu otáča okolo osi smeru jazdy); car.tumble = kotúľanie po dopade na bok/strechu
const CAR_ROLL={ hc:.6, H:1.45, maxR:7, maxP:2.5, okLand:.9 };   // výška ťažiska, výška karosérie, max. rýchlosti, uhol pre bežný dopad
function carRollReset(){ car.wr=car.wp=0; car.rr=car.pr=0; car.tumble=0; car.rRaw0=undefined; carTilt.r=0; carTilt.p=0; }
function carWrapA(a){ return a-Math.round(a/(2*Math.PI))*2*Math.PI; }   // uhol do (-π, π]
// plamene z výfuku pri podradení (len autá s backfire, t. j. BMW M5)
function updateBackfire(dt, sp){
  const P=CAR.pops; if(!P) return;
  const g=TRANS.gear;
  BACKFIRE.cd=Math.max(0,BACKFIRE.cd-dt);
  if(BACKFIRE.gear>=0 && g<BACKFIRE.gear && state==='drive' && BACKFIRE.cd<=0){          // podradenie: dlhšia dávka
    BACKFIRE.t=.3+Math.random()*.25; BACKFIRE.cd=.7;
    backfirePops(2+(Math.random()*3|0));
  }else if(BACKFIRE.gear>=0 && g>BACKFIRE.gear && state==='drive' && BACKFIRE.cd<=0){      // preradenie hore: krátky šľah pri prerušení plynu
    BACKFIRE.t=.14+Math.random()*.12; BACKFIRE.cd=.5;
    backfirePops(1+(Math.random()*2|0));
  }
  BACKFIRE.gear=g;
  BACKFIRE.t=Math.max(0,BACKFIRE.t-dt);
  // výstrely idú po sebe, kým trvá dávka; každá koncovka strieľa sama a posledný výstrel dohorí do dymu
  let vis=false; carFlameTime();
  for(const j of P.userData.jets){
    const U=j.children[0].material.uniforms, J=j.userData; U.uAge.value+=dt; J.next=(J.next||0)-dt;
    if(BACKFIRE.t>0 && J.next<=0){ J.next=.07+Math.random()*.11; if(Math.random()<.8){ U.uAge.value=0; U.uSeed.value=Math.random(); const k=(.75+Math.random()*.5)*(J.s||1); j.scale.set(k,k,k*(.7+Math.random()*.7)); } }
    j.visible=U.uAge.value<.5; vis=vis||j.visible;
  }
  P.visible=vis;
}
// obrubníky pod kolesami (streets.js): každé koleso má vlastnú výšku KERBW.y. Do car.y sa nepripočítava – skoky, mosty a kamera ostávajú podľa terénu.
const KERBW={ y:[0,0,0,0], px:[0,0,0,0], pz:[0,0,0,0], on:[false,false,false,false], snd:0 };
function carKerbs(dt,ch,sh){
  const K=KERBW, wr=CAR.wr||.32, r=Math.sqrt(2*wr*ST_KERB), free=car.air||car.onTruck||car.bridge||car.y-xcH(car.x,car.z)>.6;
  let kick=0, side=0, loss=0, nx=0, nz=0;
  for(let i=0;i<4;i++){
    const lx=i%2? -CAR.wx : CAR.wx, lz=CAR.wz[i>>1], x=car.x+ch*lz+sh*lx, z=car.z+sh*lz-ch*lx; let h=0, qx=0, qz=0;
    if(!free){ const d=Math.hypot(x-K.px[i],z-K.pz[i]), m=d<3? Math.min(6,Math.max(1,Math.ceil(d/.2))) : 1;   // v rýchlosti aj medzi snímkami – úzky kameň sa nepreskočí
      for(let k=0;k<m;k++){ const q=stKerbAt(x+(K.px[i]-x)*k/m,z+(K.pz[i]-z)*k/m,r); if(q.h>h){ h=q.h; qx=q.nx; qz=q.nz; } } }
    K.px[i]=x; K.pz[i]=z;
    const up=h>.045, vn=up? Math.abs(car.vx*qx+car.vz*qz) : 0;
    if(up!==K.on[i] && (up? h>.045 : h<.03)){ K.on[i]=up; const v=up? vn : Math.min(4,Math.hypot(car.vx,car.vz))*.4;
      if(!free && v>.4){ const f=Math.min(1,v/7)*(up? 1 : -.5); kick+=i<2? f : -f; side+=i%2? -f : f; if(up && v>loss){ loss=v; nx=qx; nz=qz; } K.hit=Math.max(K.hit||0,Math.abs(f)); } }
    K.y[i]+=(h-K.y[i])*Math.min(1,dt*30);
  }
  const heavy=physPlayerMass()>1.5? .35 : 1;
  if(kick||side){ carTilt.pv-=kick*.32*heavy; carTilt.rv-=side*.22*heavy; }                      // úder do pruženia karosérie
  if(loss){ const vn=car.vx*nx+car.vz*nz, k=.09*heavy; car.vx-=vn*k*nx; car.vz-=vn*k*nz; }       // nábeh na hranu zoberie časť rýchlosti kolmo na obrubník
  K.snd-=dt; if(K.hit){ if(K.hit>.12 && K.snd<=0){ K.snd=.09; look.shake=Math.max(look.shake||0,K.hit*.22*heavy); rbLandSound(1+K.hit*3); } K.hit=0; }
}
function updateCarMesh(dt){
  const sp=Math.hypot(car.vx,car.vz);
  updateBackfire(dt, sp);
  if(CAR.modelFlame) CAR.modelFlame.visible=NITRO.active;
  if(CAR.smoke) CAR.smoke(dt);   // čierny dym Zetora pod plynom
  if(CAR.tick) CAR.tick(dt);     // náves kamióna, prihrabovač kombajnu (cars.js)
  if(nitroFlame) carNitroStep(nitroFlame,nitroFlame.userData.jets,NITRO.active,dt);
  // výška a náklon podľa terénu pod štyrmi kolesami
  const ch=Math.cos(car.h), sh=Math.sin(car.h);
  carSurfH.hit=false;
  const gh=(lx,lz)=>carSurfH(car.x+ch*lz+sh*lx, car.z+sh*lz-ch*lx, car.y, 3.6);   // terén alebo mostovka; širší pás – šikmo pri zábradlí sú rohy auta nad parapetom a inak by kolesá „videli“ zem pod mostom a auto sa prepadlo
  const wx=CAR.wx, wf=CAR.wz[0], wr=CAR.wz[1];
  const F=car.flat||PHYS_NO_FLAT, fd=.11;   // prestrelená pneumatika: roh auta klesne na disk
  const O=CAR.over||(()=>0), fl=gh(wx,wf)-F[0]*fd+O(0), fr=gh(-wx,wf)-F[1]*fd+O(1), rl=gh(wx,wr)-F[2]*fd+O(2), rr=gh(-wx,wr)-F[3]*fd+O(3);   // over: BVP na streche auta (bvp.js)
  const kt=Math.min(1,dt*12), yG=(fl+fr+rl+rr)/4, onTrk=car.onTruck; car.onTruck=carSurfH.hit;   // rampa kamióna (trucks.js)
  // výskok: na ostrove kruhového objazdu (roundabouts.js) a na priecestí (rail-humps.js) auto stúpa s terénom; keď terén za vrcholom klesá rýchlejšie, ako by auto
  // padalo, letí po balistickej dráhe a pri dopade otrasie kamerou. Inde sa výška prilepí na terén ako doteraz
  const dtc=Math.max(dt,1e-3);
  if(car.air){
    if(state==='paused') dt=0;   // počas pauzy auto nepadá (poloha x, z vtedy stojí)
    car.vy-=9.81*dt; car.y+=car.vy*dt;
    carTilt.r+=(car.wr||0)*dt; car.wr=(car.wr||0)*Math.max(0,1-.15*dt);    // otáčanie okolo osi smeru jazdy pokračuje (odpor vzduchu len málo)
    car.wp=(car.wp||0)+((Math.max(-.25,Math.min(.25,-car.vy*.03))-carTilt.p)*3-(car.wp||0)*1.2)*dt; carTilt.p+=car.wp*dt;   // predklon: prevezme rýchlosť z rampy, potom nos pomaly klesá
    if(car.y<=yG){ const imp=-car.vy; car.y=yG; car.air=false; car.vy=0; car.vyG=0; car.rRaw0=undefined; jumpLand();
      const rn=carWrapA(carTilt.r); carTilt.r=rn; carTilt.p=Math.max(-.6,Math.min(.6,carTilt.p)); car.wp=0;
      if(Math.abs(rn)>CAR_ROLL.okLand){   // dopad na bok alebo strechu: do pol otáčky spadne späť na kolesá, ďalej sa dokotúľa cez strechu
        const s= Math.abs(rn)<Math.PI/2? -Math.sign(rn) : Math.sign(rn);
        car.tumble=s; car.tumT= s>0? (rn>0? 2*Math.PI : 0) : (rn<0? -2*Math.PI : 0); car.wr=s*Math.max(4,Math.abs(car.wr||0)*.6);
        look.shake=1; if(typeof rbLandSound==='function') rbLandSound(Math.max(imp,6));
      } else { car.wr=0; if(imp>2.5){ look.shake=Math.min(1,imp*.09); if(typeof rbLandSound==='function') rbLandSound(imp); } }
    }
  } else {
    const vg=car.yG0===undefined? 0 : (yG-car.yG0)/dtc, near=RB.length && rbNear(car.x,car.z,3), v=Math.hypot(car.vx,car.vz);
    // priecestie: rampa je miernejšia ako ostrov, preto sa porovnáva zvislá rýchlosť (nezávisle od počtu snímok); pomaly (do ~40 km/h) auto len prejde
    const hop=!near && v>11 && (car.vyG||0)>.5 && (car.vyG-vg)>.25+9.81*dt && xcNear(car.x,car.z);
    const pRaw=Math.atan2((fl+fr-rl-rr)/2,wf-wr), rRaw=Math.atan2((fl+rl-fr-rr)/2,2*wx), hv=physPlayerMass()>1.5? .35 : 1;
    if(!car.tumble && (hop || (near && v>5 || onTrk) && ((car.vyG||0)*dt-4.9*dt*dt)>(yG-car.y)+.02)){ car.air=true; car.vy=car.vyG||0; car.y+=car.vy*dt; jumpStart();   // terén klesá rýchlejšie, ako by auto padalo; z rampy kamióna (onTrk) aj pomaly
      car.wr=Math.max(-CAR_ROLL.maxR,Math.min(CAR_ROLL.maxR,car.rr||0))*hv; car.wp=Math.max(-CAR_ROLL.maxP,Math.min(CAR_ROLL.maxP,car.pr||0))*hv; car.rRaw0=undefined; }   // ťažké vozidlá sa točia menej
    else { const vh=v*.3; car.y=yG; car.vyG=Math.max(-vh,Math.min(vh,vg));   // zvislá rýchlosť od terénu (max. sklon 30 % – skok na obrubníku nevystrelí)
      // rýchlosť náklonu z predchádzajúcich snímok (bez skokov – hrana rampy pod jedným kolesom nie je otáčanie)
      if(car.rRaw0!==undefined){ const dr=rRaw-car.rRaw0, dp=pRaw-car.pRaw0, kr=Math.min(1,dt*20);
        car.rr=(car.rr||0)+((Math.abs(dr)<.25? dr/dtc : car.rr||0)-(car.rr||0))*kr; car.pr=(car.pr||0)+((Math.abs(dp)<.25? dp/dtc : car.pr||0)-(car.pr||0))*kr; }
      car.rRaw0=rRaw; car.pRaw0=pRaw; }
    carTilt.p+=(pRaw-carTilt.p)*kt;
    if(car.tumble){   // kotúľanie po dopade: točí sa ďalej, kým nie je na kolesách; trenie o zem berie rýchlosť
      const s=car.tumble, r0=carTilt.r; carTilt.r+=car.wr*dt; const fr=Math.max(0,1-1.4*dt); car.vx*=fr; car.vz*=fr;
      if(Math.floor(r0/(Math.PI/2))!==Math.floor(carTilt.r/(Math.PI/2))){ look.shake=Math.max(look.shake||0,.6); if(typeof rbLandSound==='function') rbLandSound(5); }   // každá štvrťotáčka – úder o zem
      if((car.tumT-carTilt.r)*s<=0){ carTilt.r=rRaw; car.tumble=0; car.wr=0; }
    } else carTilt.r+=(rRaw-carTilt.r)*kt;
  }
  car.yG0=yG;
  carKerbs(dt,ch,sh); const KY=KERBW.y;
  carGroup.position.set(car.x, car.y+ROAD_Y+(KY[0]+KY[1]+KY[2]+KY[3])/4, car.z);
  if(car.air){ const r=carTilt.r, hc=CAR_ROLL.hc, ox=hc*Math.sin(r);   // vo vzduchu sa auto otáča okolo ťažiska, nie okolo spodku
    carGroup.position.x+=sh*ox; carGroup.position.z-=ch*ox; carGroup.position.y+=hc*(1-Math.cos(r)); }
  else if(car.tumble){ const r=carTilt.r;   // kotúľanie: karoséria (šírka × výška) sa opiera najnižším rohom o zem – na boku aj na streche nezapadne
    carGroup.position.y+=CAR_HW*Math.abs(Math.sin(r))+Math.max(0,-CAR_ROLL.H*Math.cos(r)); }
  carGroup.rotation.set(-carTilt.p-Math.atan2((KY[0]+KY[1]-KY[2]-KY[3])/2,wf-wr), Math.PI/2-car.h, carTilt.r+Math.atan2((KY[0]+KY[2]-KY[1]-KY[3])/2,2*wx), 'YXZ');
  if(CAR.wheelie){ updateWheelie(dt);   // Zetor na zadných: otočenie okolo zadnej nápravy (cars.js)
    const a=CAR_WHEELIE.a; carGroup.rotation.x-=a; carGroup.position.y-=CAR.wz[1]*Math.sin(a); }
  // pruženie karosérie (pružina + tlmič): náklon von zo zákruty, predklon pri brzdení, záklon pri rozbehu
  const latA=(car.fwd||0)*(car.yaw||0), kd=Math.min(dt,.033);
  carTilt.lon+=((state==='drive'? car.acc||0 : 0)-carTilt.lon)*Math.min(1,dt*10);
  const tRoll=Math.max(-.065,Math.min(.065,-latA*.0065)), tPitch=Math.max(-.04,Math.min(.04,-carTilt.lon*.0042));
  carTilt.rv+=((tRoll-carTilt.br)*90-carTilt.rv*11)*kd; carTilt.br+=carTilt.rv*kd;
  carTilt.pv+=((tPitch-carTilt.bp)*90-carTilt.pv*11)*kd; carTilt.bp+=carTilt.pv*kd;
  bodyGroup.rotation.z=carTilt.br; bodyGroup.rotation.x=carTilt.bp;
  const fwd=car.vx*Math.cos(car.h)+car.vz*Math.sin(car.h), dSpin=fwd/CAR.wr*dt;
  wheels.forEach((w,i)=>{ if(!(car.hb && i>=2)) w.rotation.x+=dSpin*(w.userData.spinK||1); });   // kolesá sa točia podľa rýchlosti; ručná brzda blokuje zadné
  for(const s of steerWheels) s.rotation.y=-(car.steer||0)*(s.userData.steerK||1);   // kombajn riadi zadnou nápravou (opačne)                // predné kolesá podľa natočenia volantu
  if(carLights) carLights(!!car.braking && sp>.3 && state==='drive');      // brzdové svetlá
}

// pohľad dozadu: kým je stlačený Ctrl, kamera stojí pred vozidlom a pozerá späť (na vozidlo a čo ide za ním, napr. polícia);
// po pustení sa hneď vráti za vozidlo (camPos / JET.cam sa nemenia)
function lookBackCamera(){
  if(!(JET.on? keys['KeyC'] : (keys['ControlLeft']||keys['ControlRight'])) || state!=='drive' || FOOT.on) return;   // stíhačka: C (Ctrl = brzdy)
  if(JET.on){ if(JET.crashT>0 || (typeof BOOM!=='undefined' && BOOM.on)) return;
    const F=new THREE.Vector3(0,0,1).applyQuaternion(JET.q), U=new THREE.Vector3(0,1,0).applyQuaternion(JET.q), P=JET.pos;
    camera.position.set(P.x+F.x*24+U.x*5, P.y+F.y*24+U.y*5, P.z+F.z*24+U.z*5); camera.up.copy(U);
    camera.lookAt(P.x-F.x*40, P.y-F.y*40, P.z-F.z*40); return; }
  const dx=Math.cos(car.h), dz=Math.sin(car.h), cy=carGroup? carGroup.position.y : car.y;
  const fo=CAR_HL+4.8, x=car.x+dx*fo, z=car.z+dz*fo; camera.up.set(0,1,0);
  camera.position.set(x, Math.max(cy+2.6*(CAR.cam||1), groundH(x,z)+1.5), z); camera.lookAt(car.x-dx*25, cy+1, car.z-dz*25);
}
function hudText(el,s){ s=String(s); if(el._t!==s) el.textContent=el._t=s; }   // zápis do DOM len pri zmene (inak prepočet rozloženia každý snímok)
function updateHUD(){
  gaugeUpdate();
  const sp=JET.on? JET.V : FOOT.on? Math.hypot(FOOT.vx,FOOT.vz) : Math.hypot(car.vx,car.vz);
  hudText(elKm,Math.round(sp*3.6));
  hudText(elOdo,(odo/1000).toFixed(2).replace('.',',')+' km');
  const t=Math.floor(driveT);
  hudText(elDrvT,Math.floor(t/60)+':'+String(t%60).padStart(2,'0'));
  if(DEM.ok) hudText(elAlt,'≈ '+Math.round(car.y-(SRM.on? SRM.UP : 0)+DEM.base-GEOID_N)+' m');   // aj na moste
  const nw=(NITRO.tank*100).toFixed(1)+'%'; if(elNitro._w!==nw) elNitro.style.width=elNitro._w=nw;
  elNitro.classList.toggle('charging',NITRO.locked); elNitro.classList.toggle('active',NITRO.active);
  hudText(elNitroTxt, NITRO.active? 'NITRO!' : NITRO.locked? 'nabíja '+Math.ceil((1-NITRO.tank)*NITRO.recharge)+' s' : NITRO.tank<1? (IS_TOUCH?'':'L-Shift') : 'pripravené');
}
const elNitro=document.getElementById('nitroFill'), elNitroTxt=document.getElementById('nitroTxt');

let last=performance.now();
// prispôsobivé rozlíšenie: keď snímky trvajú dlho (slabšia grafika, veľa dlaždíc v lietadle), zníži sa pomer pixelov
// po krokoch 0,125 (najmenej 0,75 maxima); keď je rezerva, po chvíli sa vráti (strop = pôvodný pomer)
const DYNRES={ max:0, cur:0, acc:0, n:0, t:0, cool:0, cpu:0 };   // cpu = čas JS v slučke
function dynResUpdate(ms){
  const D=DYNRES; if(!D.max){ D.max=D.cur=renderer.getPixelRatio(); }
  if(state!=='drive' || ms>250) return;          // menu, pauza, prepnutie karty – neráta sa
  D.acc+=ms; D.n++; D.t+=ms/1000; D.cool-=ms/1000;
  if(D.t<2) return;
  const avg=D.acc/D.n, cpu=D.cpu/D.n; D.acc=D.n=D.t=D.cpu=0;
  let to=D.cur; const T=qualFps()===30? 33.3 : 16.7;      // pri strope 30 snímok je 33 ms v poriadku, nie dôvod znižovať rozlíšenie
  const lo=IS_TOUCH? Math.min(D.max,.75) : Math.max(.75,D.max*.6);   // mobil smie ísť až na 0,75 (pri pomere 1,5 by inak skončil na 0,9)
  if(avg>T*1.2 && D.cur>lo && (IS_TOUCH || cpu<avg*.75)) {   // PC: keď brzdí procesor, nižšie rozlíšenie nepomôže a jeho zmena len sekne
    to=Math.max(lo,D.cur-.125); D.cool=8; }
  else if(avg<T*1.045 && D.cur<D.max && D.cool<=0){ to=Math.min(D.max,D.cur+.125); D.cool=10; }
  if(to!==D.cur){ D.cur=to; renderer.setPixelRatio(to); renderer.setSize(innerWidth,innerHeight,false); }
}
// ?fps: počítadlo snímok a pomer pixelov hore v strede (meranie na mobile bez nástrojov vývojára)
const FPSMETER={ el:null, n:0, t:0, cpu:0, t0:0 };   // cpu = čas JS v slučke (≈ snímok → brzdí procesor, menej → grafika)
function fpsMeterUpdate(ms){
  const F=FPSMETER; if(F.el===null){ F.el=/[?&]fps/.test(location.search)? document.createElement('div') : false;
    if(F.el){ F.el.style.cssText='position:fixed;top:2px;left:50%;transform:translateX(-50%);z-index:300;font:12px monospace;color:#fff;background:rgba(0,0,0,.55);padding:1px 6px;border-radius:4px;pointer-events:none'; document.body.appendChild(F.el); renderer.info.autoReset=false; } }   // počty za celý snímok (tiene, retro…)
  if(!F.el || ms>1000) return;
  F.n++; F.t+=ms; if(F.t<500) return fpsMeterFrame();
  const ri=renderer.info.render; F.el.textContent=Math.round(F.n*1000/F.t)+' fps · cpu '+(F.cpu/F.n).toFixed(1)+' ms · '+renderer.getPixelRatio().toFixed(2)+'× · '+ri.calls+' calls · '+Math.round(ri.triangles/1000)+'k tri'+(RETRO.on && RETRO.gl && !RETRO.css? ' · gl retro' : '');
  F.n=F.t=F.cpu=0; fpsMeterFrame();
}
function fpsMeterFrame(){ if(FPSMETER.el) renderer.info.reset(); }
let LOOP_T0=0;   // začiatok práce v tejto snímke
// ďalšia snímka sa objedná hneď na začiatku: chyba v jednej snímke by inak hru natrvalo zmrazila
function loop(tms){
  requestAnimationFrame(loop);
  if(qualSkip(tms)) return;      // strop snímok na mobile (quality.js)
  try{ loopStep(tms); }catch(e){ loopFail(e); }
}
const LOOP_ERR=new Map();   // text chyby → počet; do konzoly len prvý výskyt, nech ju opakovaná chyba nezahltí
function loopFail(e){
  const k=String(e && e.message || e), n=(LOOP_ERR.get(k)||0)+1; LOOP_ERR.set(k,n);
  if(n===1) console.error('Chyba v slučke hry:', e);
}
function loopStep(tms){
  LOOP_T0=performance.now();
  fpsMeterUpdate(tms-last); FPSMETER.t0=performance.now();
  if(state==='dev'){ const dt=Math.min((tms-last)/1000,.033); last=tms; devLoop(dt); return; }   // režim vývojára (dev.js)
  dynResUpdate(tms-last);
  let dt=Math.min((tms-last)/1000,.033); last=tms;

  if(state==='drive'){
    if(JET.on){ (JET.type==='l39'? l39Update : jetUpdate)(dt); }   // stíhačka MiG-29 / L-39 Albatros (Tekovský Hrádok)
    else if(FOOT.on){ footUpdate(dt); l39BoardHint(); }   // hráč pešo (src/onfoot.js)
    else { const drv=CAR.drive||physics, n=PRV.t>0? 4 : 2; for(let i=0;i<n;i++) drv(dt/n); if(FOOT.left) physStaticCollide(footLeftCollide); physStaticCollide(rescueCollide); if(STO.on || STO.home) physStaticCollide(stoCollide); l39BoardHint(); }   // opustené auto je prekážka  // dva kroky fyziky na snímku (stabilnejší šmyk); pri stojane ponúkne nastúpenie
    driveT+=dt; odo+=(FOOT.on? Math.hypot(FOOT.vx,FOOT.vz) : Math.hypot(car.vx,car.vz))*dt;
    if(horn.nodes){ hornT-=dt; if(hornT<=0){ hornScare(); hornT=.6; } }
    if(!HIST.on) updatePlace(dt);
    // stopy
    for(let i=SKIDS.length-1;i>=0;i--){ SKIDS[i].a-=.05*dt*60/10; if(SKIDS[i].a<=0) SKIDS.splice(i,1); }
  }
  document.body.classList.toggle('paused', state==='paused');   // trvalý nápis PAUZA
  const online=mpNoPause(); document.body.classList.toggle('mpOnline',online); if(state!=='paused' && !(online && state==='drive')) HELP_OPEN=false;
  document.body.classList.toggle('helpOpen', HELP_OPEN);        // nápoveda kláves len počas pauzy cez H
  pkdStep(dt);                           // zaparkované autá (parked.js)
  if(HIST.on) histUpdate(dt);            // historická misia: dnešná premávka, chodci, vlaky a polícia stoja (history.js)
  else{
  updatePeds(dt, state!=='paused');
  updateProtesters(dt, state==='drive');   // chodci chodia už aj v menu
  updateVillageBanner(dt);   // názov obce pri vjazde
  updateBuses(dt, state!=='paused');  // autobusy tiež
  updateTraffic(dt, state!=='paused');   // NPC autá (Felicie)
  updateRace(dt); }   // preteky: odpočet na rošte drží auto, postup, brány, cieľ (race.js) – po fyzike aj súperoch
  if(ASK.on && ASK.hold && state==='drive'){ const H=ASK.hold; car.x=H.x; car.z=H.z; car.h=H.h; car.vx=car.vz=0; }   // počas otázky auto stojí
  if(!HIST.on){
  updateFarm(dt, state!=='paused');      // kombajn a traktory (farm.js)
  updateTrucks(dt, state!=='paused');    // kamióny s návesom (trucks.js)
  updateTrains(dt, state!=='paused'); // vlaky
  sigUpdate(state==='paused'? 0 : dt);   // semafory (signals.js)
  updateCrossings(dt);                // závory a výstražné svetlá podľa vlakov
  updatePolice(dt, state==='drive');
  wantStep(dt, state==='drive');   // hviezdičky, BVP a stíhačky (wanted.js)
  if(POLICE.on && (wantOn()? WANT.s>=3 : hits>=POLICE.start+HELI_AT) && !HELI.on && !HELI.shot) spawnHelicopter();   // vrtuľník MI-8 (zostrelený sa do konca naháňačky nevráti)
  updateRescue(dt, state==='drive'); }   // sanitka a hasiči (rescue.js)
  vehUpdate();
  if(!HIST.on) updateHelicopter(dt, state==='drive');
  dmgStep(dt);            // okná po náraze (damage.js) – po všetkých zrážkach snímky
  flatSparksUpdate(dt);   // iskry z diskov prestrelených kolies (helicopter.js)
  if(!HIST.on){
  updateCyclists(dt, state!=='paused');
  updateSafeHouses(dt);
  czvUpdate(dt);           // ruch okolia: doprava, vtáky, dav (city-sound.js)
  prvUpdate(dt);           // díler a účinok pervitínu (pervitin.js)
  updateMochovce(dt);
  updateJumps(dt); }   // skokové výzvy (jumps.js)
  updateMissions(dt);   // misie s lietadlami (missions.js)
  updateKnock(dt);   // padajúce zrazené lampy, tabule a stromy (knock.js)
  prkUpdate(state==='paused'? 0 : dt);   // fontána v Mestskom parku (park.js)
  pkaUpdate(dt);                          // tráva a kvety v parkoch (parks.js)
  sqrUpdate(state==='paused'? 0 : dt);   // fontány na Námestí hrdinov (square.js)
  fogCullUpdate();

  if(JET.on){ if(carGroup) carGroup.visible=false; if(CAR.extra) for(const o of CAR.extra) o.visible=false; jetCamera(dt); }
  else if(FOOT.on){ footMesh(dt); footCamera(dt); }   // auto stojí zaparkované, motor nebeží
  else { updateTransmission(dt); updateEngine(); (CAR.mesh||updateCarMesh)(dt); (CAR.camera||updateCamera)(dt); fuelCamera(); }
  updateNpcAudio(dt);   // autobusy, vlaky a motory NPC (audio.js)
  rubStep(state==='paused'? 0 : dt);   // rúcajúce sa budovy (ruins.js)
  fuelFx(dt);   // výbuch benzínky (fuel.js)
  if(WBD.foes.length || WBD.chutes.length) wbdFoesUpdate(dt);   // cudzie dobové lietadlá (warbirds.js)
  if(HSM.on) hsmUpdate(dt);                                     // kolóny, mosty, dym (hist-missions.js)
  armsUpdate(dt,state==='drive'); vehHpStep(dt);   // strely BVP, vrtuľníka a misií (arms.js)
  stoUpdate(dt); stpUpdate(dt); voxUpdate(dt); voxPolice(dt);   // príbeh, titulky a amplión (story.js, vox.js)
  slvUpdate(state==='paused'? 0 : dt);   // silvestrovské iskry (silvester.js)
  footFx(dt);   // stopovka, dopady a výbuchy pištole dohasnú aj po nastúpení
  const menuVeh=menuShowOn();   // hlavné menu a výber vozidla: kreslí sa len showroom
  if(state==='menu' && !menuVeh) menuOrbitCam(dt);                 // výber miesta: kamera krúži okolo vozidla
  lookBackCamera();   // Ctrl: pohľad dozadu spred vozidla
  safeCamera();       // hráč v garáži: kamera v rohu pod stropom (safehouses.js)
  stoCamera(dt);      // kamera filmovej scény (story.js)
  safeCull();         // garáž, v ktorej uviazla kamera za vozidlom, sa nekreslí
  satUpdate(dt);   // stíhačka nad 1 km: satelitný pohľad (ortofoto na teréne)
  if(JET.on && JET.type!=='l39') jetLockUpdate(dt);   // zámok navádzanej rakety (medzerník) – po kamere; L-39 rakety nemá
  jetHudDraw();   // HUD stíhačky (zameriavač, sklon, náklon) – po konečnej polohe kamery
  updateTiles(car.x, car.z, Math.max(.5, Math.min((IS_TOUCH? 2 : 3), 6-(performance.now()-LOOP_T0)))+(JET.on || carAloft()? 2 : 0));   // dostavba dlaždíc okolo auta – menej, keď táto snímka už mala veľa práce; stíhačka letí rýchlo – viac času
  updateHorizon(dt);
  mpUpdate(dt);   // ostatní hráči online a spoločný čas (multiplayer.js) – pred dnUpdate
  dnUpdate(dt, state==='drive');   // deň a noc (cyklus beží len počas jazdy)
  updateSky(dt); zimUpdate(dt); xmsUpdate(dt);   // sneh a vločky (winter.js) – po dnUpdate
  if(!HIST.on){ updateAirliners(dt, state!=='paused'); alnHit(); }   // dopravné lietadlá vo výške (airliners.js)
  updateSkids();
  if(menuVeh){ renderer.shadowMap.autoUpdate=true; retroBegin(false); menuShowRender(dt); }   // výber vozidla: retro cez CSS (viac výrezov)
  else { hbxTick(); tilesFogCull(); shadowStep(); cycFlush(); prsFlush(); retroBegin(true); ckpHide(); if(!satRender()) renderer.render(scene,camera); ckpRender(); retroEnd(); prvFxDraw(dt); }   // mobil: retro jedným priechodom WebGL (retro.js); stíhačka nad 1 km: satelit (satellite.js)
  if(TILES.frame%60===0) memKeepPrograms();
  texMemUpdate();   // mobil: textúry blízko hráča rozbaliť, ďaleké uvoľniť (texmem.js)
  renderMiniStep();
  updateHUD();
  FPSMETER.cpu+=performance.now()-FPSMETER.t0; DYNRES.cpu+=performance.now()-LOOP_T0;
}
// stopy pneumatík – InstancedMesh malých kruhov
let skidIM=null;
function initSkids(){
  const geo=new THREE.CircleGeometry(.35,8); geo.rotateX(-Math.PI/2);
  skidMat=new THREE.MeshBasicMaterial({color:0x1c1e22,transparent:true,opacity:.3,depthWrite:false});
  skidIM=new THREE.InstancedMesh(geo,skidMat,MAX_SKIDS);
  skidIM.count=0; skidIM.frustumCulled=false; skidIM.renderOrder=8; scene.add(skidIM);
}
const _skidM=new THREE.Matrix4(), SKID_LAST={ n:0, a:null, b:null };
function updateSkids(){
  const im=skidIM, L=SKID_LAST, N=SKIDS.length; if(!im) return;
  if(N===L.n && SKIDS[0]===L.a && SKIDS[N-1]===L.b) return;   // zoznam sa mení len na koncoch – bez zmeny netreba nič posielať do grafiky
  L.n=N; L.a=SKIDS[0]; L.b=SKIDS[N-1];
  let n=0; for(const s of SKIDS){ _skidM.makeTranslation(s.x,s.y+ROAD_Y+.02,s.z); im.setMatrixAt(n++,_skidM); }
  im.count=n; im.visible=n>0; im.instanceMatrix.needsUpdate=true;
}

/* ---------------- 11. štart aplikácie ---------------- */
// krátka prestávka počas načítania: prehliadač spracuje kliky a klávesy (zapnutie zvuku) a animácie
async function bootYield(){ await ldpStep(); await texMemBoot(); await ldpStep(); }   // pustí prehliadač k slovu, posunie lištu (util.js); na mobile zabalí textúry práve postavených stavieb
async function boot(){
  document.body.classList.add('loading');   // načítavacia obrazovka: bez tlačidla retro
  loadVideoPlay();  // zábery z hry na načítavacej obrazovke (load-video.js)
  ldSoundStart();   // zvuková slučka scén načítavania (load-sound.js) – hrá aj popod hudbu úvodu
  ldpStart();    // načítavacia lišta (util.js)
  retroInit();   // retro filter „pohľadnica zo socializmu“ (retro.js) – F / tlačidlo vľavo hore
  try{
    if(typeof THREE==='undefined') throw new Error('Three.js sa nepodarilo načítať.');
    memCrashInit();            // telefón minule kartu ukončil → nižšia kvalita (texmem.js)
    voxPack();                 // nahrávky hlasov mimo pamäte karty (vox.js, len mobil)
    memDropScripts();          // text vykonaných dátových skriptov (texmem.js)
    initThree();
    initSoundtrack();   // beží na pozadí
    await ldpStep();
    const got=await getOsmData();
    if(got.offline){
      WORLD=fallbackWorld();
    }else{
      const all=mergeRegionOsm(got.data);
      await ldpStep();
      const {roadsData,restData}=splitOsm(all);
      mcdPatchRoads(roadsData);      // cesty okolo McDonald's (mcdonald.js)
      hpkPatchRoads(roadsData);      // parkovisko pri hrade (hrad-park.js)
      WORLD=buildWorld(roadsData,restData,all.bounds); got.data=null; memReleaseData('osm'); cpkPatch();      // Perec ide pri hrade popod Podlužianku (castle-park.js)
    }
    await ldpStep();
    initDEM();
    await initRegionDEM();   // terén okolia (25 m) + prelínanie okraja mestského DMR
    memReleaseData('dem');
    await ldpStep();
    waterPrepare();          // Hron: výška hladiny, vyhĺbené koryto v teréne (water.js) – pred mostmi
    biedLevel(); vinLevel(); hbLevel(); siklosLevel(); hpkLevel();   // zarovnané plochy pred predajňami (biedronka.js, vinohrady.js) – pred tvarovaním terénu pod cestami
    await ldpStep();
    await fitPrepare(); roadTerrainShape(); hbLevel2();      // terén pod cestami: v meste hladký (šum DMR), v okolí rovná polička na svahu (bridges.js) – pred mostmi
    await ldpStep();
    prepareBridges();
    await ldpStep();
    cpkPrepare();            // jazierko, lávky a chodníky v parku pri hrade (castle-park.js)
    prkPrepare();            // jazierko v Mestskom parku: obrys a hladina (park.js) – po úpravách terénu
    document.getElementById('altRow').style.display=DEM.ok?'':'none';
    await ldpStep();
    bldInit();
    varMark(); estatesMark();   // sídliská: farby blokov, schodiskové veže, krčma Varadero (estates.js)
    fuelMark();            // benzínky: prístrešky a predajne podľa ortofota, doplnené stanice v okolí (fuel.js)
    vmMark();              // Kalvária, synagóga, farby historických domov (village-marks.js) – pred churchesMark
    rwMark();              // priehrada, hať, čističky, komíny, amfiteáter Tlmače, kaplnka (region-works.js) – pred churchesMark
    siklosMark();          // Šiklóš: budova z LLS pod oblúkom pamätníka (siklos.js)
    hbMark();              // kláštor Hronský Beňadik: vlastný model podľa fotiek (benadik.js) – pred churchesMark
    churchesMark();        // kostoly a kaplnky: vlastný model (churches.js), nie všeobecná budova
    nspMark();             // pavilóny B a C nemocnice – vlastný model (landmarks.js)
    kasMark();             // Duklianske kasárne: farby striech z ortofota (barracks.js)
    sportsMark();          // zimný štadión, tribúna, gymnázium A. Vrábla, učiteľský ústav – vlastný model (sports.js)
    namMark();             // Námestie hrdinov: mestský úrad, hotely, Kleinov dom, Ditúria, Kanárik, pošta – vlastný model (namestie.js)
    hpkMark();             // parkovisko pri Levickom hrade (hrad-park.js)
    mcdMark();             // McDonald's pri pumpe Tesco (mcdonald.js)
    shopsMark();           // Perec, OD Pokrok, OC City Park, Lidl, Billa, MKS, hotel Rozkvet – vlastný model (shops.js)
    hatMark();             // komplex hotela Atóm pred rekonštrukciou – vlastný model (atom.js)
    kpxMark();             // obchodný komplex s dvoma vežiakmi pri COOP Jednota (complex.js)
    mzdMark();             // nízka budova s mozaikou na Štefánikovej (mosaic-house.js)
    upsMark();             // úrad práce na Štúrovej – vlastný model (upsvar.js)
    spoMark();             // budova Slovenskej sporiteľne a pavilóny na Mlynskej (sporitelna.js)
    prkMark();             // altánok v Mestskom parku – vlastný model (park.js)
    junMark();             // strieška vstupu CK Junior (junior.js)
    biedMark();            // Biedronka na ulici Timravy – vlastný model podľa fotiek (biedronka.js)
    vinMark();             // Vinohrady: Obchodná galéria s Billou a druhá Biedronka (vinohrady.js)
    abbeyMark();           // severná brána kláštora Hronský Beňadik (churches.js)
    await bootYield();
    sesMark();             // SES Tlmače: haly, administratívna budova a pavilón – vlastný model (ses.js)
    mochInit();            // Mochovce: veže a komíny z OSM, výšky a farby budov areálu (pred dlaždicami)
    sepsHalls();           // ESt Levice: budovy v areáli sú prevádzkové haly (pred tilesInit, inak ich berie dlaždica ako bežné)
    vdHalls();             // ESt Veľký Ďur: budovy areálu kreslí seps-dur.js (pred tilesInit)
    rgMark();              // kaštiele Bardoňovo a Kalinčiakovo, dom Engel, hvezdáreň (region-marks.js)
    siloMark();            // obilné silá na okraji Levíc – vlastný model (silo.js)
    coopMark();            // poľnohospodárske družstvá: maštale, haly a silá namiesto bytoviek (coop.js) – po všetkých *Mark
    staticBuild(buildLetisko);        // letisko Tekovský Hrádok (hangár treba vyňať z bežných budov pred tilesInit)
    klcAddCrossings();     // prechod pre chodcov pri obecnom úrade v Kľačanoch (klacany.js)
    xcInit();              // vyvýšené železničné priecestia (rail-humps.js)
    rbInit();              // kruhové objazdy: zvýšené ostrovy (roundabouts.js)
    jumpInit();            // skokové výzvy na priecestiach a objazdoch (jumps.js)
    prepCrossings();
    await bootYield();
    await buildTrees();    // poloha a druh stromov (siete stavajú dlaždice)
    memReleaseData('trees');
    await groundOrthoLoad();   // ortofoto pre farby polí okolia (scene.js)
    await bootYield();
    tilesInit();
    siklosClearTrees();    // čistina okolo Šiklóša (pred stavbou dlaždíc lesa)
    artStefanikClearTrees();  // čistina okolo sochy M. R. Štefánika v parku (public-art.js)
    fuelClear();                // benzínky bez stromov pod prístreškom (fuel.js)
    vmClear();                  // čistiny na Kalvárii, pri sochách a krížoch (village-marks.js)
    varClear(); biedClear(); vinClear(); junClear(); mcdClear(); hbClear(); wtClear(); memClear(); siloClear(); rgClear(); rwClear(); fntClear(); kozClear(); hpkClear(); stnClear();      // vodojemy a vojnové pomníky bez stromov (water-towers.js, memorials.js)
    cpkClear();
    prkClear();                 // Mestský park: jazierko a altánok bez stromov (park.js)
    pokPrepare(); pokClear();   // ulica pri OD Pokrok (pokrok.js)
    pkyPrepare(); pkyClear();   // priestranstvo za OD Pokrok (pokrok-yard.js)
    pkaPrepare();               // lavičky, lampy a ihriská parkov (parks.js)
    artClearAll();              // čistiny okolo umeleckých diel v meste a v Tlmačoch (public-art.js)
    sepsPrepare();          // ESt Levice: areál bez stromov, budovy v ňom sa kreslia ako haly (pred stavbou dlaždíc)
    vdClear();              // ESt Veľký Ďur: areál bez stromov (seps-dur.js)
    for(const b of WORLD.buildings) if(b.station || b.shop) bldProps(b);   // výšky budov pre stanicu a obchody (aj keď ich dlaždica ešte nestojí)
    for(const p of WORLD.pois||[]){ if(p.host) bldProps(p.host); if(p.canopy) bldProps(p.canopy); }
    staticBuild(buildStation);
    staticBuild(buildPool);
    staticBuild(buildPoliklinika);
    staticBuild(buildNspPavilions);   // pavilóny B a C nemocnice AGEL Levice
    heliPadInit();         // heliport v areáli nemocnice, na ňom Mi-8 (helicopter.js)
    staticBuild(buildDruzba);
    staticBuild(buildTowerBlocks);
    await bootYield();
    staticBuild(buildCastle);
    buildFountain();
    staticBuild(buildBridges);
    buildWater();          // hladina Hrona s vlnami (water.js)
    buildTrains();
    buildCrossingBarriers();   // závory na všetkých priecestiach
    buildRailCatenary();       // trakčné vedenie elektrifikovaných tratí mimo staničného obvodu
    await bootYield();
    staticBuild(buildBusStation);
    staticBuild(buildShopDetails);
    staticBuild(buildTesco);          // veľká hala s obkladom, vstupom, bilbordmi a kioskom (landmarks.js)
    staticBuild(buildTescoPylon);
    staticBuild(buildHypernova);      // Hypernova z r. 2002 za Tescom – hala, vstup, rampa, stožiar (landmarks.js)
    staticBuild(buildSquare);
    staticBuild(buildDeskaBar);
    staticBuild(buildSiklos);         // pamätník Šiklóš na Vápniku (siklos.js)
    staticBuild(buildT34Kalna);       // tank T-34-85 v Kalnej nad Hronom
    staticBuild(spoBuild);            // budova Slovenskej sporiteľne a pavilóny (sporitelna.js)
    for(const f of [prkGazeboBuild,prkPondBuild,prkBridgeBuild,prkFishBuild,prkKlubBuild]) staticBuild(f);   // Mestský park (park.js)
    prkFountainBuild();
    staticBuild(artBuildStefanik);    // socha M. R. Štefánika v mestskom parku (public-art.js)
    staticBuild(artBuildMozaiky);     // mozaika na hale ESt Levice
    staticBuild(artBuildTrojnyStlp);  // Trojičný stĺp 1777 (public-art.js)
    staticBuild(artBuildPannaMaria);  // mariánsky stĺp 1786, Kalvínsky dvor (public-art.js)
    staticBuild(artBuildKittenberger);// busta K. Kittenbergera 2021 (public-art.js)
    staticBuild(artBuildStur);        // pomník Ľ. Štúra 2007 (public-art.js)
    staticBuild(artBuildStefanikTlmace); // busta M. R. Štefánika v Tlmačoch (public-art.js)
    staticBuild(artBuildFilko);       // Pocta kozmu – Stano Filko 1973 (public-art.js)
    staticBuild(artBuildRudavsky);    // Svedectvo – Andrej Rudavský 1966/67 (public-art.js)
    staticBuild(artBuildPrumyslny);   // Priemyselný stĺp (Štefánikova trieda, autor nezistený)
    staticBuild(artBuildHodiny);        // Tzv. slnečné hodiny s planétami (Štefánikova, autor nezistený)
    staticBuild(artBuildHusle);       // socha ženy s husľami – vnútroblok na Marxovej
    staticBuild(artBuildGitara);      // socha ženy s gitarou – Z. Nejedlého, pred internátom
    staticBuild(artBuildMatka);       // socha ženy s dieťaťom – Dopravná ulica
    staticBuild(artBuildDievcata);    // súsošie troch dievčat – mestský park
    staticBuild(artBuildRybnicky);    // bronzové súsošie pri obchode – Rybníky III.
    staticBuild(artBuildMozaikaHrad); // voľne stojaca mozaika pri levickom hrade
    staticBuild(artBuildBmwStlp);     // vrak BMW na stĺpe pri nadjazde Kalnickej cesty
    staticBuild(artBuildDinoJur);     // socha Dino – Jurský park, Jur nad Hronom
    await bootYield();
    staticBuild(buildBarracks);       // Duklianske kasárne: plac, ploty, brány, vystavená technika (barracks.js)
    staticBuild(bbdBuild);            // dva bilbordy oproti Deska baru (billboards.js)
    staticBuild(buildSports);         // štadión FK Slovan, gymnázium A. Vrábla, učiteľský ústav (sports.js)
    await bootYield();
    staticBuild(buildNamestie);       // budovy okolo Námestia hrdinov (namestie.js)
    staticBuild(buildShops);          // Perec, Pokrok, City Park, Lidl, 2× Billa, MKS, hotel Rozkvet (shops.js)
    staticBuild(buildAtom);           // komplex hotela Atóm (atom.js)
    staticBuild(kpxBuild);            // komplex pri COOP Jednota na Štefánikovej (complex.js)
    staticBuild(mzdBuild);            // budova s mozaikou na Štefánikovej (mosaic-house.js)
    staticBuild(buildUpsvar);         // úrad práce na Štúrovej (upsvar.js)
    staticBuild(biedBuild);           // Biedronka: priečelie, logo, dlažba, vozíky (biedronka.js)
    staticBuild(junBuild);            // CK Junior podľa fotiek (junior.js)
    staticBuild(mcdBuild);            // McDonald's (mcdonald.js)
    staticBuild(vinBuild); bmxParkInit(); bvpParkInit(); stoLoad();   // Vinohrady: Billa a galéria, Biedronka, skatepark, ihrisko (vinohrady.js) + jazdné plochy pre BMX (bmx.js)
    staticBuild(varBuild);            // krčma Varadero na Hlbokej (estates.js)
    await bootYield();
    staticBuild(buildRailHumps);      // rampy a násypy priecestí (rail-humps.js)
    staticBuild(buildRoundabouts);    // ostrovy kruhových objazdov (roundabouts.js)
    staticBuild(buildFuel);           // benzínky: prístrešky, stojany, predajne, cenové pylóny (fuel.js)
    staticBuild(vmBuild);             // Kalvária, synagóga, sv. Ján Nepomucký, pomník 1849, prícestné kríže (village-marks.js)
    staticBuild(rgBuild);             // kaštiele, hvezdáreň, kúpalisko, vysielače (region-marks.js)
    staticBuild(rwBuild);             // priehrada, hať, čističky, solárne parky, komíny, amfiteáter Tlmače (region-works.js)
    staticBuild(fntBuild);            // fontána so súsoším anjelov v Kozárovciach (fountain.js)
    staticBuild(pokBuild);            // živé ploty pri OD Pokrok (pokrok.js)
    staticBuild(pkyBuild);            // priestranstvo za ním a priechod popod budovu (pokrok-yard.js)
    staticBuild(pkaBuild);            // vybavenie parkov (parks.js)
    staticBuild(cpkBuild);            // park pri hrade (castle-park.js)
    staticBuild(hpkBuild);            // parkovisko pri Levickom hrade: žulové kocky, záhon, lavičky (hrad-park.js)
    staticBuild(kozBuild);            // námestie v Kozárovciach: dlažba, parkovacie čiary, kvetináče (kozarovce.js)
    staticBuild(stnBuild);            // železničné stanice a zastávky okolia (stations.js)
    staticBuild(grfBuild);            // graffiti (dosa, dyspo, sahr) na panelákoch Vinohrady (graffiti.js)
    await bootYield();
    staticBuild(siloBuild);           // obilné silá Levice (silo.js)
    staticBuild(wtBuild);             // vežové vodojemy (water-towers.js)
    staticBuild(memBuild);            // vojnové pomníky v obciach (memorials.js)
    staticBuild(buildChurches);       // kostoly a kaplnky (churches.js)
    staticBuild(buildHbAbbey);        // kláštor Hronský Beňadik: hradby a severná brána (churches.js)
    staticBuild(hbBuild);             // bazilika, krídla, bašty, nádvorie (benadik.js)
    await bootYield();
    buildProtesters();
    if(!MEM_SMALL || ZIM.on) xmsBuild();   // vianočné trhy na tom istom mieste, len v zime (xmas.js)
    buildDeskaProtester();   // pred Deska barom (po buildDeskaBar)
    rubMark(()=>zimBuild(()=>memCompactNew(buildSes)));            // SES Tlmače: haly, administratívna budova, komín, prístrešky AS (FOG_CULL – nezlučuje sa)
    staticBuild(buildKlacanyChurch);
    staticBuild(buildKlacanyLandmarks);
    staticBuild(buildSeps);         // ESt Levice – SEPS 400 kV a 110 kV rozvodňa pri Krížnom vrchu (seps.js)
    await bootYield();
    staticBuild(vdBuild);           // ESt Veľký Ďur – rozvodňa 400/110 kV (seps-dur.js)
    await bootYield();
    staticBatchRun();      // statické pamätihodnosti: siete s rovnakým materiálom zlúčené (menej volaní kreslenia) – src/batch.js
    rubMark(()=>zimBuild(()=>memCompactNew(buildMochovce))); rubInit(); memCompactLate();       // chladiace veže v plnej veľkosti, para, komíny (silueta na horizonte z nich berie bloky)
    await bootYield();
    buildHorizon();
    buildSky();
    alnInit();                 // dopravné lietadlá podľa skutočných preletov (airliners.js)
    dnInit();                  // deň a noc: hviezdy, mesiac, reflektory, okná
    farmInit();                // kombajn CLAAS a traktory Zetor (reflektor kombajnu je v scéne od začiatku)
    truckInit();               // kamióny s návesom – vlastný graf širokých ciest a trasy cez mesto
    await bootYield();
    try{ await buildCarModel(); }catch(e){ console.log('Model auta sa nenačítal ('+e.message+') – kreslím procedurálne auto.'); buildCar(); }
    buildJet();                // MiG-29 pre štart na letisku Tekovský Hrádok
    buildL39(); l39Stand(); l39Park();   // L-39 Albatros – druhé lietadlo, stojí na odbavovacej ploche (src/l39.js)
    jetStandParked();                    // MiG-29 prestavený na stojan pred hangárom (vedľa L-39)
    buildKlcParkedCar();       // zaparkovaný Peugeot pri ŽST Kľačany (kópia modelu)
    buildKlcParkedCombine();   // zaparkovaný kombajn pri zastávke ul. M. Kukučína (klacany.js)
    initSkids();
    await bootYield();
    createSafeHouseMarkers();   // garáže – úkryty pred políciou (safehouses.js); pred chodníkmi, nech cez ne nevedú
    await ldpStep();
    buildWalkways(); sigInit();
    await bootYield();
    initPeds();
    rescueInit();              // sanitka a hasiči (rescue.js)
    await bootYield();
    initCyclists();
    await bootYield();
    dnInitLamps();             // pouličné lampy (stavajú ich dlaždice)
    await bootYield();
    initCitySigns();           // tabule začiatku a konca obce (stavajú ich dlaždice)
    tsgInit();                 // dopravné značky (traffic-signs.js); po lampách a semaforoch, nech do nich nevrazia
    await bootYield();
    initPower();               // elektrické vedenia (stavajú ich dlaždice)
    await ldpStep();
    WORLD.spawn=hpkSpawn()||WORLD.spawn;      // parkovisko pri hrade (hrad-park.js)
    await tilesBoot(WORLD.spawn.x, WORLD.spawn.z, (k,n)=>ldpTo(k/n,Math.min(1,(k+2)/n)));
    await ldpStep();
    placeCar(WORLD.spawn.x, WORLD.spawn.z, WORLD.spawn.h);
    spawnAllPeds();
    await ldpStep();
    initBuses();
    await ldpStep();
    buildMiniMap();
    await ldpStep();
    buildPlacePick();
    const signPre=new THREE.Mesh(new THREE.PlaneGeometry(1,1), citySignMat('Levice','','',false)); signPre.receiveShadow=true; scene.add(signPre);   // tabuľa obce vznikne až s dlaždicou – shader vopred
    await ldpStep();
    jetPrecompile();           // shadery stíhačky, rakiet a výbuchov vopred (bez zaseknutia pri prvom použití)
    scene.remove(signPre); signPre.geometry.dispose(); memKeepPrograms();
    await ldpStep();
    buildTimePick(); buildQualPick(); buildFilmPick(); buildZimPick(); mpMenuInit();
    menuInit();                // výber vozidla s točiacimi sa modelmi (menu.js)
    await ldpStep();
    memFreeBldTex(); texMemInit();   // pustiť zdrojové dáta mapy, na mobile zabaliť textúry (texmem.js)
    ldpDone();
    await new Promise(r=>setTimeout(r,170));
    ldSoundStop();
    document.getElementById('overlayLoad').style.display='none'; loadVideoStop();
    document.body.classList.remove('loading');
    document.body.classList.add('inMenu');
    state='menu';
    if(MEM_CRASH) showMsg('Telefónu minule došla pamäť – kvalita obrazu je teraz '+QUAL_NAMES.find(q=>q[0]===QUAL.key)[1].toLowerCase()+'.',6000);
    requestAnimationFrame(loop);
    if(/[?&#]dev\b/.test(location.search+location.hash)) devStart();   // levice-3d.html?dev – rovno režim vývojára (dev.js)
  }catch(e){
    console.error(e); ldSoundStop();
    const err=document.getElementById('loaderr');
    err.style.display='block';
    err.textContent='Chyba pri spúšťaní: '+e.message;
  }
}
// úvodná obrazovka „HRAJ“: boot() (a s ním zvuk načítania a hudba) až po geste hráča – inak prehliadač zvuk zablokuje.
// ?dev (režim vývojára) a ?go (testy) ju preskočia.
let SG_PLAYED=false;   // hráč stlačil HRAJ (gesto – zvuk načítania môže hrať); hudba až po štarte jazdy
function startGateInit(){
  const G=document.getElementById('startGate'), q=location.search;
  if(!G || /[?&](dev|go)\b/.test(q)){ if(G) G.remove(); boot(); return; }
  let done=false;
  ldSoundPrepare().catch(e=>console.debug('zvuk načítavania:', e));   // zvuk scén načítania sa pripraví, kým hráč neklikne
  // na pozadí stojí prvá snímka prvej scény načítania – prvý okamih, keď je celá viditeľná (ldShow: nábeh do 0,5625 s; v čase 0
  // je scéna ešte priehľadná), po HRAJ sa rozbehne odtiaľ (bez preblesknutia)
  const LD_GATE_MS=570, ov=document.getElementById('overlayLoad'), anims= ov && ov.getAnimations? ov.getAnimations({ subtree:true }) : [];
  for(const a of anims){ a.pause(); a.currentTime=LD_GATE_MS; }
  document.body.classList.add('gate');
  const go=e=>{
    if(done) return;
    if(e && e.type==='keydown' && (/^(Shift|Control|Alt|Meta|Tab|CapsLock|F\d+)$/.test(e.key))) return;
    done=true; if(e) e.preventDefault();
    window.removeEventListener('keydown',go,true);
    // animácie načítania pokračujú od stojacej snímky (zvuk načítania sa zladí podľa ich fázy – ldAnimPhase)
    for(const a of anims){ a.currentTime=LD_GATE_MS; a.play(); }
    document.body.classList.remove('gate');
    menuMusicStart();   // hudba úvodu (menu-music.js) – hrá cez načítanie a menu až do štartu jazdy
    SG_PLAYED=true; G.remove(); boot();
  };
  document.getElementById('sgPlay').addEventListener('click',go);
  G.addEventListener('pointerdown',e=>{ if(e.target.id!=='sgPlay') go(e); });
  window.addEventListener('keydown',go,true);
  document.getElementById('sgPlay').focus();
}
startGateInit();
