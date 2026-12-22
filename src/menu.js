'use strict';
// Levice 3D – úvodné menu v dvoch krokoch:
//  1. výber vozidla (MENU.phase 'veh'): karty áut a lietadiel, v každej sa na točni otáča model vozidla.
//     Modely sú kópie (zdieľaná geometria aj materiály) v samostatnej scéne „showroom“; kreslí ich hlavný
//     renderer priamo do plátna hry, každú do obdĺžnika svojej karty (setViewport + setScissor) – jeden
//     WebGL kontext, žiadne ďalšie plátna. Svet sa v tomto kroku nekreslí (šetrí GPU).
//  2. výber miesta (MENU.phase 'place'): vľavo zoznam miest a denná doba, vpravo ovládanie; v strede
//     živý náhľad – kamera pomaly krúži okolo vozidla na zvolenom mieste (menuOrbitCam, volá loop v main.js).
const MENU={ phase:'veh', cards:[], focus:0, hover:-1, kind:'car', t:0, orbit:0, show:null };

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
  gr.addColorStop(0,'rgba(150,175,205,.55)'); gr.addColorStop(.55,'rgba(70,95,130,.28)'); gr.addColorStop(.93,'rgba(255,210,63,.10)'); gr.addColorStop(1,'rgba(0,0,0,0)');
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
    list.push({ kind:'car', car:k, tag:M.tag||'AUTO', label:M.label, info:M.info, src:M.kit.showObj? M.kit.showObj() : M.kit.group }); }   // kamión: ťahač aj náves
  if(JET.built && START_PLACES.find(p=>p.key==='letisko').at())
    list.push({ kind:'mig', tag:'STÍHAČKA', label:'MiG-29', info:'2× RD-33 s forsážou · rakety a kanón GŠ-30', src:JET.group });
  if(L39.built && START_PLACES.find(p=>p.key==='l39').at())
    list.push({ kind:'l39', tag:'LIETADLO', label:'AERO L-39 ALBATROS', info:'cvičný prúdový · motor AI-25TL · kanón GŠ-23', src:L39.group });
  grid.innerHTML='';
  MENU.cards=[];
  for(const V of list){
    const m=menuShowAdd(S, V.src); if(!m) continue;
    const bt=document.createElement('button'); bt.className='vcard'; bt.type='button';
    bt.innerHTML='<i class="tag">'+V.tag+'</i><div class="win"></div><div class="txt"><b>'+V.label+'</b><span>'+V.info+'</span></div>';
    const C={ ...V, ...m, el:bt, win:bt.querySelector('.win'), ang:.6, spin:0 };   // všetky stoja natočené spredu zboku
    const i=MENU.cards.length;
    bt.addEventListener('click', e=>{ e.stopPropagation(); menuChooseVehicle(i); });
    // točí sa len vozidlo pod myšou (pri ovládaní klávesmi to zvolené – menuKey)
    bt.addEventListener('pointerenter', e=>{ if(e.pointerType==='mouse') MENU.hover=i; menuFocus(i); });
    bt.addEventListener('pointerleave', ()=>{ if(MENU.hover===i) MENU.hover=-1; });
    grid.appendChild(bt); MENU.cards.push(C); }
  const cur=MENU.cards.findIndex(C=>C.kind==='car' && C.car===carKey);
  menuFocus(cur>=0? cur : 0);
  // shadery showroomu (iné svetlá, bez hmly) vopred – prvé zobrazenie menu sa nezasekne
  for(const C of MENU.cards) C.piv.visible=true;
  try{ renderer.compile(S.scene,S.cam); }catch(e){ console.debug('showroom compile', e); }
  for(const C of MENU.cards) C.piv.visible=false;
  const back=document.getElementById('backbtn');
  if(back) back.addEventListener('click', e=>{ e.stopPropagation(); menuPhase('veh'); });
  menuPhase('veh');
}
function menuFocus(i){
  if(!MENU.cards.length) return;
  MENU.focus=(i+MENU.cards.length)%MENU.cards.length;
  MENU.cards.forEach((C,j)=>C.el.classList.toggle('sel', j===MENU.focus));
}
function menuPhase(ph){
  MENU.phase=ph;
  const ov=document.getElementById('overlayStart');
  if(ov){ ov.classList.toggle('veh', ph==='veh'); ov.classList.toggle('place', ph==='place'); }
  if(ph==='veh'){ const C=MENU.cards[MENU.focus]; if(C) C.el.focus({ preventScroll:true }); }
  else { const bt=document.querySelector('#placePick button.sel'); if(bt) bt.focus({ preventScroll:true }); }
}
// voľba vozidla → druhý krok (miesta pre daný druh vozidla, auto/stroj postavený na prvom z nich)
function menuChooseVehicle(i){
  const C=MENU.cards[i]; if(!C) return;
  menuFocus(i);
  MENU.kind=C.kind;
  if(C.kind==='car') useCar(C.car, true);
  const P=START_PLACES.find(p=>p.key===startPlace);
  const key= (P && P.veh===C.kind && P.at())? startPlace : (START_PLACES.find(p=>p.veh===C.kind && p.at())||{}).key;
  buildPlacePick(C.kind);
  if(key) setStartPlace(key);
  MENU.orbit=0;
  menuPhase('place');
}
// popis pod náhľadom miesta
function menuPlaceCaption(){
  const cap=document.getElementById('placeCap'), P=START_PLACES.find(p=>p.key===startPlace);
  if(cap) cap.innerHTML= P? '📍 '+P.label+' <span>'+P.info+'</span>' : '';
}
// klávesy v menu (main.js keydown): krok 1 šípky + Enter / medzerník, krok 2 šípky hore/dole miesto,
// vľavo/vpravo deň/noc, Enter / medzerník štart, Esc / Backspace späť na výber vozidla
function menuKey(e){
  const c=e.code;
  if(MENU.phase==='veh'){
    if(!MENU.cards.length){ if(c==='Space'||c==='Enter') startDrive(); return; }
    const cols=Math.max(1, Math.round(document.getElementById('vehGrid').clientWidth/Math.max(1,MENU.cards[0].el.offsetWidth)));
    if(/^(Arrow|Key[WASD]$)/.test(c)) MENU.hover=-2;   // ovládanie klávesmi: točí sa zvolené vozidlo
    if(/^(ArrowRight|KeyD)$/.test(c)) menuFocus(MENU.focus+1);
    else if(/^(ArrowLeft|KeyA)$/.test(c)) menuFocus(MENU.focus-1);
    else if(/^(ArrowDown|KeyS)$/.test(c)) menuFocus(Math.min(MENU.cards.length-1, MENU.focus+cols));
    else if(/^(ArrowUp|KeyW)$/.test(c)) menuFocus(Math.max(0, MENU.focus-cols));
    else if((c==='Space'||c==='Enter'||c==='NumpadEnter') && !e.repeat){ e.preventDefault(); menuChooseVehicle(MENU.focus); }
    return;
  }
  if((c==='Escape'||c==='Backspace') && !e.repeat){ e.preventDefault(); menuPhase('veh'); return; }
  if((c==='Space'||c==='Enter'||c==='NumpadEnter') && !e.repeat){ e.preventDefault(); startDrive(); return; }
  if(e.repeat) return;
  if(c==='KeyQ'){ qualNext(); return; }   // kvalita obrazu (quality.js)
  if(/^(ArrowDown|ArrowUp|KeyS|KeyW)$/.test(c)){
    const bs=[...document.querySelectorAll('#placePick button')], i=bs.findIndex(b=>b.dataset.place===startPlace);
    if(bs.length>1){ const n=bs[(i+(/Down|KeyS/.test(c)? 1 : -1)+bs.length)%bs.length]; setStartPlace(n.dataset.place); n.focus({ preventScroll:true }); } }
  else if(/^(ArrowLeft|ArrowRight|KeyA|KeyD)$/.test(c)){
    const i=START_TIMES.findIndex(t=>t.key===startTime);
    setStartTime(START_TIMES[(i+(/Right|KeyD/.test(c)? 1 : -1)+START_TIMES.length)%START_TIMES.length].key); }
}
// krok 1: celé plátno tmavé, v obdĺžniku každej karty jej vozidlo na točni (volá loop namiesto renderer.render)
const _menuCol=new THREE.Color(), _menuC1=new THREE.Color(0x0b1118), _menuC2=new THREE.Color(0x152131), _menuC3=new THREE.Color(0x1d3557);
function menuShowRender(dt){
  const S=MENU.show, cv=renderer.domElement, cr=cv.getBoundingClientRect(), W=cr.width, H=cr.height;
  const grid=document.getElementById('vehGrid'), gr=grid? grid.getBoundingClientRect() : cr;
  const oldCol=renderer.getClearColor(_menuCol).getHex(), oldA=renderer.getClearAlpha(), ac=renderer.autoClear;
  MENU.t+=dt;
  renderer.setScissorTest(false); renderer.setViewport(0,0,W,H);
  renderer.setClearColor(_menuC1,1); renderer.clear(true,true,true);
  renderer.autoClear=false; renderer.setScissorTest(true);
  MENU.cards.forEach((C,j)=>{
    const sel= j===MENU.focus;
    const on= MENU.hover===j || (MENU.hover===-2 && sel);                     // len pod myšou (alebo zvolené klávesmi)
    C.spin+=((on? 1.1 : 0)-C.spin)*Math.min(1,dt*(on? 3 : 4)); C.ang+=C.spin*dt;   // plynulý rozbeh aj dobeh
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
    const d=Math.hypot(C.r, C.h*.5)/Math.sin(fit)*(sel? .8 : .86), el=.30;   // obal pôdorysu + polovica výšky – vozidlo vyplní kartu
    cam.near=Math.max(.05,d*.03); cam.far=d*4;
    const ty=C.h*.42;
    cam.position.set(0, ty+Math.sin(el)*d, Math.cos(el)*d); cam.lookAt(0,ty*.85,0); cam.updateProjectionMatrix();
    C.piv.rotation.y=C.ang; C.piv.visible=true;
    S.floor.scale.setScalar(C.r*1.35); S.floor.position.y=.01;
    renderer.render(S.scene,cam);
    C.piv.visible=false;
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
