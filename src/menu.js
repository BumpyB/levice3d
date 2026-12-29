'use strict';
// Levice 3D – úvodné menu v troch krokoch:
//  0. hlavné menu (MENU.phase 'mode'): karta PRÍBEH (postavy príbehu), VOĽNÁ JAZDA (striedajú sa vozidlá) a ONLINE (voľná jazda s ostatnými
//     hráčmi, len ak je adresa servera). Príbeh sa spustí hneď a otvorí zoznam misií, ostatné pokračujú výberom vozidla a miesta.
//  1. výber vozidla (MENU.phase 'veh'): karty áut a lietadiel, v každej sa na točni otáča model vozidla.
//     Modely sú kópie (zdieľaná geometria aj materiály) v samostatnej scéne „showroom“; kreslí ich hlavný
//     renderer priamo do plátna hry, každú do obdĺžnika svojej karty (setViewport + setScissor) – jeden
//     WebGL kontext, žiadne ďalšie plátna. Svet sa v tomto kroku nekreslí (šetrí GPU).
//  2. výber miesta (MENU.phase 'place'): vľavo zoznam miest, denná doba a postava hráča, vpravo ovládanie; v strede
//     živý náhľad – kamera pomaly krúži okolo vozidla na zvolenom mieste (menuOrbitCam, volá loop v main.js).
const MENU={ phase:'mode', mode:0, key:'', modes:[], cards:[], focus:0, hover:-1, kind:'car', t:0, orbit:0, show:null };

// kópia objektu bez userData (Object3D.copy ho kopíruje cez JSON – odkazy na objekty by ho zhodili) a bez svetiel
function menuCloneObj(o){
  const u=o.userData; o.userData={};
  let c; try{ c=o.clone(false); } finally{ o.userData=u; }
  for(const ch of o.children) if(!ch.isLight) c.add(menuCloneObj(ch));
  return c;
}
// ohraničenie len viditeľných sietí (skryté plamene, pary… by model zmenšili)
function menuVisibleBox(root){
  const box=new THREE.Box3(), b=new THREE.Box3();
  root.updateMatrixWorld(true);
  const walk=o=>{ if(!o.visible) return;
    if((o.isMesh || o.isInstancedMesh) && o.geometry && !o.isSprite){
      if(!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.union(b); }
    for(const ch of o.children) walk(ch); };
  walk(root);
  return box;
}
// točňa: kruh s mäkkým svetlým stredom pod vozidlom
function menuFloorTex(){
  const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d');
  const gr=g.createRadialGradient(128,128,8,128,128,128);
  gr.addColorStop(0,'rgba(190,188,180,.42)'); gr.addColorStop(.6,'rgba(120,119,114,.2)'); gr.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=gr; g.fillRect(0,0,256,256);
  return new THREE.CanvasTexture(c);
}
function menuShowBuild(){
  const S={ scene:new THREE.Scene(), cam:new THREE.PerspectiveCamera(30,1.6,.1,500) };
  S.scene.add(new THREE.HemisphereLight(0xdfe9f5,0x30343a,.75));
  const key=new THREE.DirectionalLight(0xfff4e2,1.05); key.position.set(6,9,7); S.scene.add(key);
  const rim=new THREE.DirectionalLight(0x9fc0ff,.55); rim.position.set(-7,4,-6); S.scene.add(rim);
  S.scene.add(new THREE.AmbientLight(0xffffff,.18));
  const fm=new THREE.MeshBasicMaterial({ map:menuFloorTex(), transparent:true, depthWrite:false });
  S.floor=new THREE.Mesh(new THREE.CircleGeometry(1,48), fm); S.floor.rotation.x=-Math.PI/2; S.scene.add(S.floor);
  return S;
}
// pridá vozidlo do showroomu: kópia, posunutá tak, aby stred pôdorysu bol v osi točne a kolesá na zemi
function menuShowAdd(S, src){
  if(!src) return null;
  const c=menuCloneObj(src); c.position.set(0,0,0); c.quaternion.identity(); c.scale.copy(src.scale); c.visible=true;
  const piv=new THREE.Group(); piv.add(c); piv.visible=false; S.scene.add(piv);
  const bx=menuVisibleBox(c); if(bx.isEmpty()) return null;
  const ctr=bx.getCenter(new THREE.Vector3()), sz=bx.getSize(new THREE.Vector3());
  c.position.set(-ctr.x, -bx.min.y, -ctr.z);
  return { piv, h:sz.y, r:Math.hypot(sz.x,sz.z)/2, R:.5*sz.length() };
}
// karty vozidiel: hrateľné autá (CAR_MODELS) a lietadlá, ak sa dajú postaviť na letisko
function menuInit(){
  const grid=document.getElementById('vehGrid'); if(!grid) return;
  const S=MENU.show=menuShowBuild();
  const list=[];
  for(const k of Object.keys(CAR_MODELS)){ const M=CAR_MODELS[k]; if(!M.kit || M.npc) continue;
    list.push({ kind:'car', car:k, tag:M.tag||'Auto', label:M.label, info:M.info, src:M.kit.showObj? M.kit.showObj() : M.kit.group }); }   // kamión: ťahač aj náves
  if(JET.built && START_PLACES.find(p=>p.key==='letisko').at())
    list.push({ kind:'mig', tag:'Stíhačka', label:'MiG-29', info:'2× RD-33 s forsážou · rakety a kanón GŠ-30', src:JET.group });
  if(L39.built && START_PLACES.find(p=>p.key==='l39').at())
    list.push({ kind:'l39', tag:'Lietadlo', label:'Aero L-39 Albatros', info:'cvičný prúdový · motor AI-25TL · kanón GŠ-23', src:L39.group });
  grid.innerHTML='';
  MENU.cards=[];
  for(const V of list){
    const m=menuShowAdd(S, V.src); if(!m) continue;
    const bt=document.createElement('button'); bt.className='vcard'; bt.type='button';
    bt.innerHTML='<div class="win"></div><div class="txt"><b>'+V.label+'</b><i class="tag">'+V.tag+'</i><span>'+V.info.replace(/(max\.|\d) (?=\d|k[mW])/g,'$1\u00a0')+'</span></div>';
    const C={ ...V, ...m, el:bt, win:bt.querySelector('.win'), ang:.6, spin:0 };   // všetky stoja natočené spredu zboku
    const i=MENU.cards.length;
    bt.addEventListener('click', e=>{ e.stopPropagation(); menuChooseVehicle(i); });
    // točí sa len vozidlo pod myšou (pri ovládaní klávesmi to zvolené – menuKey)
    // pointermove so skutočným pohybom: po posunutí zoznamu klávesmi by karta pod stojacou myšou zobrala výber späť
    bt.addEventListener('pointermove', e=>{ if(e.pointerType==='mouse' && MENU.hover!==i && (e.movementX||e.movementY)){ MENU.hover=i; menuFocus(i); } });
    bt.addEventListener('pointerleave', ()=>{ if(MENU.hover===i) MENU.hover=-1; });
    grid.appendChild(bt); MENU.cards.push(C); }
  const cur=MENU.cards.findIndex(C=>C.kind==='car' && C.car===carKey);
  menuFocus(cur>=0? cur : 0);
  try{ menuModeInit(S); }catch(e){ console.error('hlavné menu', e); MENU.modes=[]; }
  buildHeroPick(S);
  // shadery showroomu (iné svetlá, bez hmly) vopred – prvé zobrazenie menu sa nezasekne
  for(const C of [...MENU.cards,...MENU.modes]) if(C.piv) C.piv.visible=true;
  try{ renderer.compile(S.scene,S.cam); }catch(e){ console.debug('showroom compile', e); }
  for(const C of [...MENU.cards,...MENU.modes]) if(C.piv) C.piv.visible=false;
  const back=document.getElementById('backbtn');
  if(back) back.addEventListener('click', e=>{ e.stopPropagation(); menuPhase('veh'); });
  document.getElementById('modebtn').addEventListener('click', e=>{ e.stopPropagation(); menuPhase('mode'); });
  menuPhase('mode');
}
/* ---------- výber postavy (krok 2) ---------- */
// podobizeň do tlačidla: postava sa raz nakreslí do plátna hry a hneď odfotí – bočný panel plátno zakrýva, živý model by v ňom nebolo vidno
function menuPortrait(S, look){
  const N=96, A=actMake(look), cv=renderer.domElement, k=renderer.getPixelRatio(), H=renderer.getSize(new THREE.Vector2()).y, cam=new THREE.PerspectiveCamera(24,1,.1,20);
  const col=renderer.getClearColor(new THREE.Color()).getHex(), al=renderer.getClearAlpha(), fl=S.floor.visible, c=document.createElement('canvas'); c.width=c.height=N*2;
  for(let i=0;i<30;i++) actStep(A,.06,false); A.g.position.set(0,0,0); A.g.rotation.set(0,.35,0); S.scene.add(A.g); S.floor.visible=false;
  cam.position.set(0,1.56,1.45); cam.lookAt(0,1.52,0);
  try{ renderer.setViewport(0,H-N,N,N); renderer.setScissor(0,H-N,N,N); renderer.setScissorTest(true); renderer.setClearColor(0x3a3c40,1); renderer.clear(true,true,true); renderer.render(S.scene,cam);
    c.getContext('2d').drawImage(cv,0,0,N*k,N*k,0,0,N*2,N*2); }
  finally{ renderer.setScissorTest(false); renderer.setViewport(0,0,cv.width/k,cv.height/k); renderer.setClearColor(col,al); S.floor.visible=fl; actFree(A); }
  return c;
}
function buildHeroPick(S){
  const box=document.getElementById('heroPick'); if(!box) return; box.innerHTML='';
  for(const P of HERO_LOOKS){ const b=document.createElement('button'); b.type='button'; b.dataset.hero=P.key; b.innerHTML='<div><b>'+P.label+'</b><span>'+P.info+'</span></div>';
    try{ b.prepend(menuPortrait(S,P.look())); }catch(e){ console.error('podobizeň postavy', e); }
    b.addEventListener('click', e=>{ e.stopPropagation(); setHero(P.key); }); box.appendChild(b); }
  heroPickSync();
}
function heroPickSync(){ for(const b of document.querySelectorAll('#heroPick button')) b.classList.toggle('sel', b.dataset.hero===heroKey); }
function setHero(key){ heroKey=key; try{ localStorage.setItem('levice3dPostava',key); }catch(e){} heroSync(); heroPickSync(); }
/* ---------- krok 0: príbeh, voľná jazda alebo online ---------- */
// postavy na karte príbehu: kto, x, z (k divákovi), natočenie, póza
const MENU_POSTER=[['blaze',-1.12,-.42,.3,'cross'],['maciak',-.58,-.16,.16,'hips'],['hero',0,.42,0,'idle'],['nevolnik',.6,-.16,-.16,'cross'],['odklad',1.14,-.42,-.3,'idle']];
// autá na karte online: ktoré, x, z, natočenie
const MENU_CONVOY=[['e46',0,1.3,.5],['nula',-2.7,-.9,.5],['hummer',2.9,-1.1,.5]];
function menuConvoy(S){
  const g=new THREE.Group();
  for(const [k,x,z,r] of MENU_CONVOY){ const V=MENU.cards.find(C=>C.car===k); if(!V) continue; const c=menuCloneObj(V.piv); c.visible=true; c.position.set(x,0,z); c.rotation.y=r; g.add(c); }
  S.scene.add(g); const sz=menuVisibleBox(g).getSize(new THREE.Vector3()); g.visible=false; return { piv:g, h:sz.y, r:sz.x/2, dep:sz.z/2 };
}
function menuModeInit(S){
  const el=[...document.querySelectorAll('#modeGrid .mcard')], g=new THREE.Group(), men=[];
  for(const [id,x,z,r,mode] of MENU_POSTER){ const A=actMake(STO_CAST[id].look); A.mode=mode; A.t=7+x*3; for(let i=0;i<30;i++) actStep(A,.06,false); A.g.position.set(x,0,z); A.g.rotation.y=r; g.add(A.g); men.push(A); }
  S.scene.add(g); const bx=menuVisibleBox(g), sz=bx.getSize(new THREE.Vector3()); g.visible=false;
  MENU.modes=[ { key:'pribeh', el:el[0], piv:g, men, h:sz.y, r:sz.x/2, dep:sz.z/2, lift:.07, ty:.52 }, { key:'jazda', el:el[1], cyc:0, ct:0, ang:.6 } ];
  if(el[2]){ if(MP.url) MENU.modes.push({ key:'online', el:el[2], men:[], ...menuConvoy(S) }); else el[2].remove(); }
  MENU.modes.forEach((C,i)=>{ C.win=C.el.querySelector('.win'); C.spin=0; C.el.addEventListener('click', e=>{ e.stopPropagation(); menuChooseMode(i); });
    C.el.addEventListener('pointermove', e=>{ if(e.pointerType==='mouse' && MENU.mode!==i && (e.movementX||e.movementY)) menuModeFocus(i); }); });
  if(MP.on && MENU.modes[2]) menuModeFocus(2);   // kto hral naposledy online, má online predvolené
  const cr=document.getElementById('modeCred'); cr.innerHTML=document.querySelector('#placePage .foot').innerHTML; document.getElementById('credbtn').addEventListener('click', e=>{ e.stopPropagation(); cr.classList.toggle('on'); });
}
function menuModeFocus(i){ MENU.mode=i; MENU.modes.forEach((C,j)=>C.el.classList.toggle('sel',j===i)); }
// postup v príbehu a počet vozidiel (mení sa počas hry, preto pri každom otvorení)
function menuModeText(){
  const [A,B,O]=MENU.modes; if(!A) return; if(!STO.sv) stoLoad(); const V=STO.sv, all=STO_MIS.filter(stoMain).length, n=stoCount(), N=stoOffer()[0], put=(C,t,s)=>{ C.el.querySelector('.tag').textContent=t; C.el.querySelector('em').textContent=s; };
  put(A,all+' misií',!stoDone('uvod')? 'Začína sa príchodom vlaku do Levíc' : 'Splnené: '+n+' z '+all+(V.end? ' · príbeh je dohraný' : N? ' · ďalej: '+N.name : ''));
  put(B,'',MENU.cards.length+' vozidiel a lietadiel · '+START_PLACES.filter(p=>p.key!=='pribeh' && p.at()).length+' miest štartu');
  if(O) put(O,'','Potrebuje internet');
}
function menuChooseMode(i){
  menuModeFocus(i); const C=MENU.modes[i]; if(!C) return; MENU.key=C.key; document.getElementById('modeCred').classList.remove('on');
  if(C.key!=='pribeh'){ mpSet(C.key==='online'); document.querySelector('#vehPage .vehHead .sub').textContent=(MP.on? 'Online' : 'Voľná jazda')+' – vyber si vozidlo'; if(startPlace==='pribeh') startPlace='levice'; menuPhase('veh'); return; }
  const go=()=>{ MENU.kind='car'; if(JET.on) setStartPlace('levice'); useCar(stoBest(),true); setStartPlace('pribeh'); startDrive(); };      // v príbehu má hráč len vozidlá, ktoré v ňom získal
  if(!stoDone('uvod')){ go(); return; } const V=STO.sv, N=stoOffer()[0];
  gameAsk('<b>Nitky v Leviciach</b><br>'+stoRank()+' · '+stoEur()+' · splnené '+stoCount()+' z '+STO_MIS.filter(stoMain).length+(V.side? '<br>Strana: '+(V.side==='c'? 'Riťúlia' : 'Dostavba') : '')+(N? '<br><br>Ďalej: <b>'+N.name+'</b><br>'+stoWho(N) : ''),go,null,false,['Pokračovať','Späť','Nová hra'],
    ()=>gameAsk('Začať príbeh odznova?<br>Doterajší postup sa vymaže.',()=>{ stoReset(); go(); },null,false,['Vymazať a začať','Späť']));
}
// karta voľnej jazdy: každé 3 s iné vozidlo
function menuCycle(C, dt){
  const L=MENU.cards; C.ct+=dt; if(C.ct>3.2){ C.ct=0; C.cyc=(C.cyc+1)%L.length; } const V=L[C.cyc%L.length]; if(C.shown!==V){ C.shown=V; C.el.querySelector('.tag').textContent=V.label; }
  const k=Math.min(1,C.ct/.35); V.piv.scale.setScalar(.8+.2*k*(2-k)); return V;
}
// kreslí sa showroom (hlavné menu a výber vozidla), alebo svet s krúžiacou kamerou (výber miesta)?
function menuShowOn(){ return state==='menu' && MENU.phase!=='place' && MENU.cards.length>0 && (MENU.phase==='veh' || MENU.modes.length>0); }
function menuAskText(){ return (MENU.key==='pribeh'? 'Späť do hlavného menu?'+(STO.on? '' : '<br>Postup v príbehu je uložený.') : 'Späť do menu – výber vozidla a miesta?')+(STO.on? '<br>Rozohraná misia sa preruší.' : ''); }
function menuFocus(i){
  if(!MENU.cards.length) return;
  MENU.focus=(i+MENU.cards.length)%MENU.cards.length;
  MENU.cards.forEach((C,j)=>C.el.classList.toggle('sel', j===MENU.focus));
}
// zvolená karta vždy vidno – pri ovládaní klávesmi sa zoznam posunie za ňou
function menuScroll(){ const C=MENU.cards[MENU.focus]; if(C) C.el.scrollIntoView({ block:'nearest' }); }
function menuPhase(ph){
  MENU.phase=ph;
  const ov=document.getElementById('overlayStart');
  if(ov) for(const k of ['mode','veh','place']) ov.classList.toggle(k, ph===k);
  if(ph==='mode'){ menuModeText(); const C=MENU.modes[MENU.mode]; if(C) C.el.focus({ preventScroll:true }); }
  else if(ph==='veh'){ const C=MENU.cards[MENU.focus]; if(C) C.el.focus({ preventScroll:true }); menuScroll(); }
  else { const bt=document.querySelector('#placePick button.sel'); if(bt) bt.focus({ preventScroll:true }); }
}
// voľba vozidla → druhý krok (miesta pre daný druh vozidla, auto/stroj postavený na prvom z nich)
function menuChooseVehicle(i){
  const C=MENU.cards[i]; if(!C) return;
  menuFocus(i);
  MENU.kind=C.kind;
  if(C.kind==='car') useCar(C.car, true);
  heroSync();   // po príbehu má jazdec na BMX ešte vzhľad Beťára
  const P=START_PLACES.find(p=>p.key===startPlace), kind=C.car && CAR_MODELS[C.car].wbd? 'wbd' : C.car==='mi8'? 'mi8' : C.kind;   // historické lietadlá len z letiska, Mi-8 z heliportu alebo letiska
  const key= (P && P.key!=='pribeh' && P.veh===kind && P.at())? startPlace : (START_PLACES.find(p=>p.veh===kind && p.at())||{}).key;
  buildPlacePick(kind);
  if(key) setStartPlace(key);
  MENU.orbit=0;
  menuPhase('place');
}
// popis pod náhľadom miesta
function menuPlaceCaption(){
  const cap=document.getElementById('placeCap'), P=START_PLACES.find(p=>p.key===startPlace);
  if(cap) cap.innerHTML= P? '<b'+(/^race$|Mis$/.test(P.key)? '' : ' class="sign"')+'>'+P.label+'</b><span>'+P.info+'</span>' : '';   // obec na bielej tabuli ako pri ceste (city-limits.js)
}
// klávesy v menu (main.js keydown): krok 1 šípky + Enter / medzerník, krok 2 šípky hore/dole miesto,
// vľavo/vpravo deň/noc, Enter / medzerník štart, Esc / Backspace späť na výber vozidla
function menuKey(e){
  const c=e.code;
  if(MENU.phase==='mode'){
    if(/^(Arrow|Key[WASD]$)/.test(c)){ e.preventDefault(); menuModeFocus(Math.max(0,Math.min(MENU.modes.length-1,MENU.mode+(/Left|Up|KeyA|KeyW/.test(c)? -1 : 1)))); const C=MENU.modes[MENU.mode]; if(C) C.el.scrollIntoView({ block:'nearest' }); }
    else if(e.repeat) return;
    else if(/^(Space|Enter|NumpadEnter)$/.test(c)){ e.preventDefault(); if(MENU.modes.length) menuChooseMode(MENU.mode); else menuPhase('veh'); }
    else if(c==='KeyQ') qualNext(); else if(c==='KeyF' && filmCan()) filmSet(FILM.off); else if(c==='KeyZ') zimSet(!ZIM.on);
    else if(c==='Escape') document.getElementById('modeCred').classList.remove('on');
    return;
  }
  if(MENU.phase==='veh'){
    if((c==='Escape'||c==='Backspace') && !e.repeat){ e.preventDefault(); menuPhase('mode'); return; }
    if(!MENU.cards.length){ if(c==='Space'||c==='Enter') startDrive(); return; }
    const cols=Math.max(1, Math.round(document.getElementById('vehGrid').clientWidth/Math.max(1,MENU.cards[0].el.offsetWidth)));
    if(/^(Arrow|Key[WASD]$)/.test(c)) MENU.hover=-2;   // ovládanie klávesmi: točí sa zvolené vozidlo
    if(/^(ArrowRight|KeyD)$/.test(c)) menuFocus(MENU.focus+1);
    else if(/^(ArrowLeft|KeyA)$/.test(c)) menuFocus(MENU.focus-1);
    else if(/^(ArrowDown|KeyS)$/.test(c)) menuFocus(Math.min(MENU.cards.length-1, MENU.focus+cols));
    else if(/^(ArrowUp|KeyW)$/.test(c)) menuFocus(Math.max(0, MENU.focus-cols));
    if(/^(Arrow|Key[WASD]$)/.test(c)){ e.preventDefault(); menuScroll(); }
    else if((c==='Space'||c==='Enter'||c==='NumpadEnter') && !e.repeat){ e.preventDefault(); menuChooseVehicle(MENU.focus); }
    return;
  }
  if((c==='Escape'||c==='Backspace') && !e.repeat){ e.preventDefault(); menuPhase('veh'); return; }
  if((c==='Space'||c==='Enter'||c==='NumpadEnter') && !e.repeat){ e.preventDefault(); startDrive(); return; }
  if(e.repeat) return;
  if(c==='KeyF' && filmCan()){ filmSet(FILM.off); return; }   // vzhľad: pohľadnica / filmový (film.js)
  if(c==='KeyZ'){ zimSet(!ZIM.on); return; }   // leto / zima (winter.js)
  if(c==='KeyP'){ setHero(HERO_LOOKS[(HERO_LOOKS.findIndex(H=>H.key===heroKey)+1)%HERO_LOOKS.length].key); return; }   // postava (actors.js)
  if(c==='KeyQ'){ qualNext(); return; }   // kvalita obrazu (quality.js)
  if(/^(ArrowDown|ArrowUp|KeyS|KeyW)$/.test(c)){
    const bs=[...document.querySelectorAll('#placePick button')], i=bs.findIndex(b=>b.dataset.place===startPlace);
    if(bs.length>1){ const n=bs[(i+(/Down|KeyS/.test(c)? 1 : -1)+bs.length)%bs.length]; setStartPlace(n.dataset.place); n.focus({ preventScroll:true }); } }
  else if(/^(ArrowLeft|ArrowRight|KeyA|KeyD)$/.test(c)){
    const i=START_TIMES.findIndex(t=>t.key===startTime);
    setStartTime(START_TIMES[(i+(/Right|KeyD/.test(c)? 1 : -1)+START_TIMES.length)%START_TIMES.length].key); }
}
// krok 0 a 1: celé plátno tmavé, v obdĺžniku každej karty jej vozidlo na točni (volá loop namiesto renderer.render)
const _menuCol=new THREE.Color(), _menuC1=new THREE.Color(0x141516), _menuC2=new THREE.Color(0x1f2123), _menuC3=new THREE.Color(0x303236);
function menuShowRender(dt){
  const S=MENU.show, cv=renderer.domElement, cr=cv.getBoundingClientRect(), W=cr.width, H=cr.height, top= MENU.phase==='mode', foc= top? MENU.mode : MENU.focus;
  const grid=document.getElementById(top? 'modeGrid' : 'vehGrid'), gr=grid? grid.getBoundingClientRect() : cr;
  const oldCol=renderer.getClearColor(_menuCol).getHex(), oldA=renderer.getClearAlpha(), ac=renderer.autoClear;
  MENU.t+=dt;
  renderer.setScissorTest(false); renderer.setViewport(0,0,W,H);
  renderer.setClearColor(_menuC1,1); renderer.clear(true,true,true);
  renderer.autoClear=false; renderer.setScissorTest(true);
  (top? MENU.modes : MENU.cards).forEach((C,j)=>{
    const sel= j===foc, V= C.piv? C : menuCycle(C,dt);                        // V = čo je v okne (karta voľnej jazdy strieda vozidlá)
    const on= top? sel : MENU.hover===j || (MENU.hover===-2 && sel);          // len pod myšou (alebo zvolené klávesmi)
    if(C.men){ for(const A of C.men) actStep(A,dt,false); C.ang=Math.sin(MENU.t*.5)*.16; }   // postavy dýchajú a skupina sa jemne natáča
    else { C.spin+=((on? 1.1 : top? .45 : 0)-C.spin)*Math.min(1,dt*(on? 3 : 4)); C.ang+=C.spin*dt; }   // plynulý rozbeh aj dobeh
    const r=C.win.getBoundingClientRect();
    const x0=Math.max(r.left,gr.left,cr.left), x1=Math.min(r.right,gr.right,cr.right),
          y0=Math.max(r.top,gr.top,cr.top), y1=Math.min(r.bottom,gr.bottom,cr.bottom);
    if(x1-x0<2 || y1-y0<2) return;                                           // karta mimo obrazovky (posúvanie)
    renderer.setViewport(r.left-cr.left, H-(r.bottom-cr.top), r.width, r.height);
    renderer.setScissor(x0-cr.left, H-(y1-cr.top), x1-x0, y1-y0);
    renderer.setClearColor(sel? _menuC3 : _menuC2,1); renderer.clear(true,true,false);
    // kamera: celé vozidlo v zábere pri každom pomere strán karty
    const cam=S.cam, asp=r.width/r.height; cam.aspect=asp;
    const fv=THREE.MathUtils.degToRad(cam.fov)/2, fh=Math.atan(Math.tan(fv)*asp), fit=Math.min(fv,fh);
    const d= C.men? Math.max(V.r/Math.tan(fh), V.h*.56/Math.tan(fv))*(sel? 1.04 : 1.1)+V.dep :   // skupina: celá šírka aj výška, nech krajných neoreže úzka karta
      Math.hypot(V.r, V.h*.5)/Math.sin(fit)*(sel? .8 : .86), el=C.lift||.30;   // obal pôdorysu + polovica výšky – vozidlo vyplní kartu
    cam.near=Math.max(.05,d*.03); cam.far=d*4;
    const ty=V.h*(C.ty||.42);
    cam.position.set(0, ty+Math.sin(el)*d, Math.cos(el)*d); cam.lookAt(0,ty*.85,0); cam.updateProjectionMatrix();
    V.piv.rotation.y=C.ang; V.piv.visible=true;
    S.floor.scale.setScalar(V.r*1.35); S.floor.position.y=.01;
    renderer.render(S.scene,cam);
    V.piv.visible=false; if(V!==C) V.piv.scale.setScalar(1);
  });
  renderer.setScissorTest(false); renderer.setViewport(0,0,W,H);
  renderer.autoClear=ac; renderer.setClearColor(oldCol,oldA);
}
// krok 2: kamera pomaly krúži okolo vozidla na zvolenom mieste (prepíše kameru za autom / lietadlom)
function menuOrbitCam(dt){
  MENU.orbit+=dt*.11;
  const air=JET.on, tx= air? JET.pos.x : car.x, tz= air? JET.pos.z : car.z,
        ty= air? JET.pos.y : (carGroup? carGroup.position.y : groundH(car.x,car.z));
  const R= air? 36 : 30, a=(air? 0 : car.h)+Math.PI*.8+MENU.orbit;
  const cx=tx+Math.cos(a)*R, cz=tz+Math.sin(a)*R;
  const cy=Math.max(ty+(air? 12 : 17), groundH(cx,cz)+8);   // nad stromami a nízkymi domami
  camera.up.set(0,1,0); camera.position.set(cx,cy,cz); camera.lookAt(tx,ty+1.5,tz);
}
