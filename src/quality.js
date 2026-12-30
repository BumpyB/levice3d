'use strict';
// Levice 3D – kvalita obrazu (nízka / stredná / vysoká), voľba v menu, pamätá sa v localStorage
// Predvolené je to, čo hra robila doteraz: počítač vysoká, mobil stredná. shadow: 0 bez tieňov, 1 tieňová mapa každý 2. snímok, 2 každý.
// jet: dlaždice v lietadle (m), far: dohľad v lietadle vo výške – za dlaždicami terén s ortofotom (satellite.js, farViewUpdate), 0 = vypnuté.
// land, ext: mimo mesta na zemi (počítač) dohľad terénu s ortofotom a polomer dlaždíc – zjednodušené sú tie za load (satellite.js, landFarUpdate).
// full: ďalej (m) sa na mobile stavajú zjednodušené dlaždice – budovy bez odkvapov a dverí, cesty nakreslené v teréne (pamäť telefónu).
// Materiály sa neprekompilujú: tiene sa nevypínajú, len sa tieňová mapa raz vymaže a ďalej sa nekreslí (shadowStep).
// (IS_TOUCH je až v main.js, preto sa tabuľka vyberá pri prvom použití)
let QUAL_LV=null;
function qualLevels(){ return QUAL_LV||(QUAL_LV= IS_TOUCH? {
  low :{ load:600,  full:350, fog:550, jet:1200, far:0, peds:80,  cars:4,  cyc:10, px:1,   shadow:0, map:1024, tree:140 },
  mid :{ load:900,  full:500, fog:950, jet:1500, far:4000, peds:180, cars:7,  cyc:30, px:1.5, shadow:1, map:1024, tree:220 },
  high:{ load:1300, full:700, fog:950, jet:1500, far:6000, peds:260, cars:7,  cyc:30, px:2,   shadow:2, map:2048, tree:300 } } : {
  low :{ load:800,  fog:700, jet:2000, far:6000, peds:110, cars:6,  cyc:12, px:1,   shadow:0, map:1024, tree:160 },
  mid :{ load:1100, fog:850, jet:3000, far:9000, land:6000, ext:1500, peds:200, cars:10, cyc:22, px:1.5, shadow:2, map:1024, tree:240 },
  high:{ load:1300, fog:950, jet:4000, far:14000, land:9000, ext:2100, peds:280, cars:14, cyc:30, px:2,   shadow:2, map:2048, tree:320 } }); }
const QUAL_NAMES=[['low','Nízka','plynulejšie, bez tieňov'],['mid','Stredná','vyvážená'],['high','Vysoká','najkrajšia']];
const QUAL={ key:null };
function qual(){
  if(!QUAL.key){ let k=null; try{ k=localStorage.getItem('levice3dKvalita'); }catch(e){} QUAL.key= k && qualLevels()[k]? k : IS_TOUCH? (navigator.deviceMemory<=4? 'low' : 'mid') : 'high'; }   // telefón s najviac 4 GB pamäte začína na nízkej
  return qualLevels()[QUAL.key];
}
// mobil: strop snímok za sekundu, inak sa telefón zohrieva; 0 = bez stropu (počítač a voľba 120 – kreslí sa toľko, koľko dá displej)
// kým si hráč nevyberie (levice3dSnimky), platí 30 pri nízkej a strednej kvalite a 60 pri vysokej
const QFPS={ set:undefined, due:0 };
function qualFpsPick(){ if(QFPS.set===undefined){ let v=0; try{ v=+localStorage.getItem('levice3dSnimky'); }catch(e){} QFPS.set=[30,60,120].includes(v)? v : 0; } return QFPS.set||(qual(),QUAL.key==='high'? 60 : 30); }
function qualFps(){ const v=IS_TOUCH? qualFpsPick() : 0; return v===120? 0 : v; }
// volá loop(): má sa táto snímka displeja vynechať? Termíny idú za sebou, preto priemer sedí aj na displeji s 90 alebo 144 Hz
function qualSkip(t){ const c=qualFps(); if(!c) return false; const g=980/c; if(t<QFPS.due-2) { if(QFPS.due-t<g*2) return true; } QFPS.due= t-QFPS.due>g? t+g : QFPS.due+g; if(QFPS.due-t>g*2) QFPS.due=t+g; return false; }
function qualFpsSync(){ const v=qualFpsPick(); for(const b of document.querySelectorAll('.fpsPick button')) b.classList.toggle('sel',+b.dataset.n===v); }
function qualFpsSet(v){ QFPS.set=v; try{ localStorage.setItem('levice3dSnimky',v); }catch(e){} qualFpsSync(); }
function qualFull(air){ return air? (IS_TOUCH? 700 : 2500) : qual().full||Infinity; }   // TILES.R_FULL v lietadle a na zemi
function qualFogBase(){ if(scene.fog){ scene.fog.far=qual().fog; scene.fog.near=qual().fog*260/950; } }   // hmla na zemi (v lietadle ju riadi jetUpdate)
function qualApply(){
  const Q=qual(), keep=Q.load+(IS_TOUCH? 250 : 300);
  JET.tilesR=[Q.load,keep]; if(!JET.on){ TILES.R_LOAD=Q.load; TILES.R_KEEP=keep; TILES.R_FULL=qualFull(false); qualFogBase(); }
  else { TILES.R_LOAD=Q.jet; TILES.R_KEEP=Q.jet+300; }
  const px=Math.min(window.devicePixelRatio,Q.px); DYNRES.max=DYNRES.cur=px;
  if(renderer.getPixelRatio()!==px){ renderer.setPixelRatio(px); renderer.setSize(innerWidth,innerHeight,false); }
  if(sun.shadow.mapSize.x!==Q.map){ sun.shadow.mapSize.setScalar(Q.map); if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; } }
  SHSTEP.x=1e9; SHSTEP.cleared=false; cycTarget.at=0; pedTarget.at=0; TREE_SH.dirty=true;
}
function qualSet(k){
  if(!qualLevels()[k]) return; QUAL.key=k; try{ localStorage.setItem('levice3dKvalita',k); }catch(e){}
  qualApply(); for(const bt of document.querySelectorAll('.qualPick button')) bt.classList.toggle('sel', bt.dataset.q===k);
  qualFpsSync();
}
function qualNext(){ const i=QUAL_NAMES.findIndex(q=>q[0]===QUAL.key); qualSet(QUAL_NAMES[(i+1)%QUAL_NAMES.length][0]); }
function buildQualPick(){   // tlačidlá sú v hlavnom menu aj pri výbere miesta
  for(const box of document.querySelectorAll('.qualPick')){
    box.innerHTML='';
    for(const [k,label,info] of QUAL_NAMES){ const bt=document.createElement('button'); bt.type='button'; bt.dataset.q=k; bt.title=info; bt.innerHTML='<b>'+label+'</b>';
      bt.addEventListener('click',e=>{ e.stopPropagation(); qualSet(k); }); if(k===QUAL.key) bt.classList.add('sel'); box.appendChild(bt); } }
  for(const box of document.querySelectorAll('.fpsPick')){ box.innerHTML='';
    if(!IS_TOUCH){ box.closest('.fpsLab').style.display='none'; continue; }      // počítač strop nemá
    for(const v of [30,60,120]){ const bt=document.createElement('button'); bt.type='button'; bt.dataset.n=v; bt.innerHTML='<b>'+v+'</b>'; bt.addEventListener('click',e=>{ e.stopPropagation(); qualFpsSet(v); }); box.appendChild(bt); } }
  qualFpsSync();
}
