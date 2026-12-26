'use strict';
// Levice 3D – ďalšie hrateľné vozidlá: sanitka, hasiči, policajná Patrícia, Hummer, Phantom, limuzína z príbehu a BMX
/* Modely sú tie isté ako v premávke (rescue.js, hummer.js, phantom.js, cars.js), len s vlastnou kópiou pre hráča.
   Vozidlá s majákom: K zapína sirénu a majáky, premávka potom uhýba (vehSirenYield v traffic.js). Výkony sú herné odhady. */
const VEH={ siren:false, snd:null };
Object.assign(CAR_MODELS,{
  ambul:{ name:'Sanitka', label:'SANITKA', tag:'SANITKA', kitFn:()=>vehRescueKit('med'), maxSpeed:43, power:4.0, nitro:4, mass:1.9, rpmMax:4200, engine:'diesel', siren:'med', info:'záchranka · K zapína majáky a sirénu · max. 155 km/h' },
  hasici:{ name:'Hasičské auto', label:'HASIČI', tag:'HASIČI', kitFn:()=>vehRescueKit('fire'), maxSpeed:29, power:2.7, nitro:2.5, mass:7, rpmMax:2400, engine:'truck', siren:'fire', info:'cisterna · K zapína majáky a sirénu · max. 105 km/h' },
  policia:{ name:'Policajná Patrícia', label:'POLÍCIA', tag:'POLÍCIA', kitFn:()=>vehPoliceKit(), maxSpeed:47, power:5.2, nitro:4.5, rpmMax:5800, engine:'felicia', siren:'police', info:'služobná Smola Patrícia · K zapína majáky a sirénu · max. 170 km/h' },
  hummer:{ name:'Hummer H2', label:'HUMMER H2', kitFn:()=>vehPlainKit(buildHummerModel('yellow'),{ cam:1.12 }), maxSpeed:44, power:4.4, nitro:4, mass:2, grassK:.35, rpmMax:5200, engine:'v10', info:'6.0 V8 · terén mu nevadí · max. 160 km/h' },
  phantom:{ name:'Phantom', label:'PHANTOM', kitFn:()=>vehPlainKit(buildPhantomModel(),{ cam:1.1 }), maxSpeed:66, power:5.6, nitro:5, mass:2.6, rpmMax:5600, engine:'v10', info:'6.75 V12 · max. 240 km/h' },
  limo:{ name:'Limuzína s prestrelenou strechou', label:'LIMUZÍNA', npc:true, kitFn:()=>vehLimoKit(), maxSpeed:58, power:5.0, nitro:4.5, mass:2.4, rpmMax:5600, engine:'v10', info:'hľadaná políciou' },
  bmx:{ name:'BMX', label:'BMX', tag:'BICYKEL', kitFn:()=>bmxCarKit(), maxSpeed:14.5, power:3, nitro:0, mass:.12, rpmMax:1000, engine:'none', bmx:true, info:'W šliapanie, S brzda, šípky náklon, medzerník skok · vo vzduchu A/D točenie, šípky salto, medzerník + smer = trik · skejtpark je na Vinohradoch' } });

/* ---------- súpravy ---------- */
function vehWheelBase(M){ const zs=[], g=M.g; let wx=0; for(const w of M.wheels){ let n=w; while(n.parent && n.parent!==g) n=n.parent; zs.push(n.position.z); wx=Math.max(wx,Math.abs(n.position.x)); } return { wx, wz:[Math.max(...zs),Math.min(...zs)] }; }
// model { g, wheels, steer, tail, head } → súprava pre useCar; karoséria sa hojdá okolo výšky .5 m
function vehPlainKit(M, o){
  o=o||{}; const group=new THREE.Group(), body=new THREE.Group(), W=vehWheelBase(M); body.position.y=.5; M.g.position.set(0,-.5,0); M.g.rotation.set(0,0,0); M.g.visible=true; body.add(M.g); group.add(body); group.visible=false; scene.add(group);
  const lights=brake=>{ const on=bigNightOn(), k=(brake?1:0)+on*2; if(lights.last===k) return; lights.last=k; if(M.tail) M.tail.emissiveIntensity=brake? 2.2 : .12+on*.8; if(M.head) M.head.emissiveIntensity=on*2.4; };
  return { group, body, wheels:M.wheels, steer:M.steer, mats:{}, flame:o.exh? carNitroFlame(M.g,o.exh,0) : null, modelFlame:null, pops:null, lights, tick:o.tick||null, wr:M.wr, wx:W.wx, wz:W.wz, hl:o.hl||M.hl, hw:o.hw||M.hw, cam:o.cam||1, colR:o.colR||1.35, colOffs:o.colOffs||[0] };
}
function vehRescueKit(kind){
  const M=rescueModel(kind), med=kind==='med', D=RES_DEF[kind];
  const K=vehPlainKit(M,{ hl:D.hl, hw:D.hw, cam:med? 1.2 : 1.45, colR:med? 1.3 : 1.45, colOffs:med? [-1.3,1.3] : [-2.5,0,2.5], tick:()=>{ const [L,R]=vehBlink(); M.bl.emissiveIntensity=L? 5 : .2; M.br.emissiveIntensity=R? 5 : .2; M.glow[0].visible=L; M.glow[1].visible=R; } });
  K.group.name=kind==='med'? 'ambul' : 'hasici'; return K;
}
function vehPoliceKit(){
  const K=CAR_MODELS.police.kit; if(!K) throw new Error('chýba model policajnej Patrície');
  const g=K.group.clone(true), A=[], B=[]; K.group.traverse(o=>A.push(o)); g.traverse(o=>B.push(o)); const map=new Map(A.map((o,k)=>[o,B[k]])), mats={};
  for(const o of B.filter(o=>o.isSprite)) o.parent.remove(o);
  for(const nm of ['tail','headReflector','brake3','beaconL','beaconR']) if(K.mats[nm]) mats[nm]=K.mats[nm].clone();
  g.traverse(o=>{ if(o.isMesh) for(const nm in mats) if(o.material===K.mats[nm]) o.material=mats[nm]; });
  g.name='policia'; g.visible=false; scene.add(g); const flame=map.get(K.flame); if(flame) flame.userData.jets=(K.flame.userData.jets||[]).map(j=>map.get(j));
  const P={ group:g, mats, glow:null }; policeGlow(P); const glow=carBrakeGlow(map.get(K.body),mats.tail);
  const lights=brake=>{ const on=bigNightOn(), k=(brake?1:0)+on*2; if(lights.last===k) return; lights.last=k; if(mats.headReflector) mats.headReflector.emissiveIntensity=on*2.6; if(mats.tail) mats.tail.emissiveIntensity=brake? 2.2 : .12+on*.8; if(mats.brake3) mats.brake3.emissiveIntensity=brake? 3 : .05; glow(brake,on); };
  const tick=()=>{ const [L,R]=vehBlink(); if(mats.beaconL){ mats.beaconL.emissiveIntensity=L? 6 : .2; mats.beaconR.emissiveIntensity=R? 6 : .2; } P.glow[0].visible=L; P.glow[1].visible=R; };
  return { group:g, body:map.get(K.body), wheels:K.wheels.map(w=>map.get(w)), steer:K.steer.map(w=>map.get(w)), mats, flame, modelFlame:null, pops:null, lights, tick, wr:K.wr, wx:K.wx, wz:K.wz.slice(), hl:K.hl, hw:K.hw };
}
// limuzína z príbehu: strieborná, v streche diery po brokoch a guľkách (strieľalo sa z nej na pytlačke)
function vehLimoKit(){
  const M=buildPhantomModel(); M.paint.color.setHex(0x8f979e); M.g.traverse(o=>{ if(o.isMesh && Array.isArray(o.material)) o.material=o.material.map(m=>{ if(!m.map) return m; const n=m.clone(); n.color.setHex(0xdfe6ec); return n; }); });
  const tex=new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ g.clearRect(0,0,w,h); let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    const hole=(x,y,r)=>{ const gr=g.createRadialGradient(x,y,r*.5,x,y,r*2.1); gr.addColorStop(0,'rgba(30,30,32,.95)'); gr.addColorStop(.35,'rgba(225,228,230,.95)'); gr.addColorStop(.7,'rgba(120,124,128,.65)'); gr.addColorStop(1,'rgba(120,124,128,0)'); g.fillStyle=gr; g.beginPath(); g.arc(x,y,r*2.1,0,7); g.fill();
      g.fillStyle='#050506'; g.beginPath(); for(let i=0;i<9;i++){ const a=i/9*2*Math.PI, q=r*(.72+rnd()*.5); g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q); } g.fill(); g.strokeStyle='rgba(60,62,64,.8)'; g.lineWidth=1.6; for(let i=0;i<4;i++){ const a=rnd()*7; g.beginPath(); g.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r); g.lineTo(x+Math.cos(a)*r*(2+rnd()*1.6),y+Math.sin(a)*r*(2+rnd()*1.6)); g.stroke(); } };
    for(const [x,y,r] of [[70,60,11],[118,96,9],[160,70,12],[92,150,10],[178,168,11],[134,196,8],[205,112,9],[52,206,10]]) hole(x,y,r); for(let i=0;i<34;i++) hole(150+(rnd()-.5)*110,130+(rnd()-.5)*110,2.2+rnd()*1.6); }));
  const d=new THREE.Mesh(new THREE.PlaneGeometry(1.35,1.35),new THREE.MeshLambertMaterial({ map:tex, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4 })); d.rotation.x=-Math.PI/2; d.rotation.z=.2; d.renderOrder=2;
  // výška strechy podľa modelu (najvyšší bod karosérie nad stredom auta)
  M.g.updateMatrixWorld(true); const rc=new THREE.Raycaster(new THREE.Vector3(M.g.position.x,M.g.position.y+4,M.g.position.z-.45),new THREE.Vector3(0,-1,0)), hit=rc.intersectObject(M.g,true)[0]; d.position.set(0,(hit? hit.point.y-M.g.position.y : 1.66)+.012,-.45); M.g.add(d);
  const K=vehPlainKit(M,{ cam:1.1 }); K.group.name='limo'; return K;
}

/* ---------- majáky a siréna ---------- */
const VEH_OFF=[false,false];
function vehBlink(){ if(!VEH.siren || !CAR.phys || !CAR.phys.siren) return VEH_OFF; const ph=(performance.now()/1000*1.6)%1; return [ph<.12||(ph>.2&&ph<.32),(ph>.5&&ph<.62)||(ph>.7&&ph<.82)]; }
function vehSirenKey(){ if(trdOn()){ const c=TRD.T.cars[0]; trainHorn(c.cx||car.x,c.cz||car.z); return true; } if(!CAR.phys || !CAR.phys.siren || JET.on || FOOT.on) return false; VEH.siren=!VEH.siren; showMsg(VEH.siren? '🚨 Majáky a siréna zapnuté' : 'Majáky vypnuté',1200); return true; }
// premávka uhýba hráčovi s majákom rovnako ako záchranárom
function vehSirenYield(C){
  if(!VEH.siren || !CAR.phys || !CAR.phys.siren || JET.on || FOOT.on) return false; const dx=car.x-C.x, dz=car.z-C.z; if(dx*dx+dz*dz>45*45) return false;
  const al=dx*Math.cos(C.h)+dz*Math.sin(C.h), co=Math.cos(car.h-C.h), ahead=-dx*Math.cos(car.h)-dz*Math.sin(car.h); return ahead>-3 && (co>.4 && al<0 || co<-.4 && al>0);
}
function vehUpdate(){ wbdTick();
  hflParkBack(); trdUpdate();
  const on=VEH.siren && CAR.phys && CAR.phys.siren && !JET.on && !FOOT.on; if(VEH.siren && !(CAR.phys && CAR.phys.siren)) VEH.siren=false;
  if(!audio.ctx) return; const c=audio.ctx, t=c.currentTime;
  if(on && !VEH.snd){ const o=c.createOscillator(), f=c.createBiquadFilter(), g=c.createGain(); o.type='sawtooth'; f.type='lowpass'; f.frequency.value=1600; g.gain.value=0; o.connect(f); f.connect(g); g.connect(audio.master); o.start(); VEH.snd={ o, g }; }
  const S=VEH.snd; if(!S) return; if(!on){ VEH.snd=null; S.g.gain.setTargetAtTime(0,t,.08); S.o.stop(t+.5); return; }
  const k=CAR.phys.siren, s=performance.now()/1000; if(k==='police') S.o.frequency.setTargetAtTime((s%1.3)<.65? 440 : 590,t,.015); else{ const per=k==='med'? 1.6 : 4.2, u=(s%per)/per, w=u<.5? u*2 : 2-u*2; S.o.frequency.setTargetAtTime((k==='med'? 620 : 480)+w*580,t,.03); }
  S.g.gain.setTargetAtTime(state==='drive' && !audio.muted? .035 : 0,t,.1);
}

/* ---------- pešo do hocijakého vozidla ---------- */
// najbližší stroj mimo bežných áut (tie rieši footBoard): autobus, kamión, traktor, kombajn, hliadka, záchranári, cyklista, vrtuľník, vlak, lietadlo, BVP
function vehBoardFind(bd){
  let best=null; VEH.lock=''; const px=car.x, pz=car.z, near=(x,z)=>Math.abs(x-px)<45 && Math.abs(z-pz)<45, no=stoNoCars();
  const add=(o,v,take,lim)=>{ if(!near(o.x,o.z)) return; const d=footBoxDist(o); if(d<Math.min(bd,lim||9)){ bd=d; best={ d, v:Math.abs(v||0), take, o }; } };
  const npc=(o,v,take)=>{ if(!no) add(o,v,take); else if(near(o.x,o.z) && footBoxDist(o)<2.2) VEH.lock=STO_NOCAR; };      // stroje z premávky: v príbehu až po prvom vlastnom aute
  for(const B of BUSES) if(B.active) npc({ x:B.cx===undefined? B.mesh.position.x : B.cx, z:B.cz===undefined? B.mesh.position.z : B.cz, h:Math.PI/2-B.mesh.rotation.y, hl:BUS_L/2, hw:BUS_W/2 },B.v,()=>{ B.active=false; B.mesh.visible=false; return 'bus'; });
  for(const t of TRUCKS.list) if(t.active) npc({ x:t.x, z:t.z, h:t.h, hl:3.2, hw:1.3 },t.v,()=>{ truckDespawn(t); return 'truck'; });
  for(const T of FARM.tractors) if(T.active) npc({ x:T.x, z:T.z, h:T.h, hl:2.4, hw:1.1 },T.v,()=>{ farmDespawnTractor(T); return 'zetor'; });
  for(const C of FARM.combines) if(C.active) npc({ x:C.x, z:C.z, h:C.h, hl:4.6, hw:2.1 },C.v,()=>{ farmCombineDespawn(C); return 'combine'; });
  for(const U of POLICE.units.concat(POLICE.left)) npc({ x:U.x, z:U.z, h:U.h, hl:2.1, hw:.9 },U.v,()=>{ footPoliceWreck(U); if(!POLICE.on) setTimeout(()=>{ if(state==='drive' && !POLICE.on) startPolice(); },1500); return 'policia'; });
  for(const k in RESCUE.U){ const U=RESCUE.U[k]; if(U.st!=='off') npc({ x:U.x, z:U.z, h:U.h, hl:U.hl, hw:U.hw },U.v,()=>{ if(U.I) rescueDrop(U.I); rescueOff(U); return k==='med'? 'ambul' : 'hasici'; }); }
  for(const c of CYCLISTS){ if(!c.r || c.stolen || !c.mesh.visible) continue; const F=c.fall; add({ x:c.x+(F? F.x : 0), z:c.z+(F? F.z : 0), h:c.h, hl:.8, hw:.3 },0,()=>vehTakeBike(c),1.9); }
  if(HELI.group && HELI.group.visible && HELI.parked) if(stoLocked('mi8')){ if(footBoxDist({ x:HELI.x, z:HELI.z, h:HELI.h, hl:7, hw:1.7 })<2.5) VEH.lock='Vrtuľník je zamknutý – kľúče zatiaľ nemáš'; } else add({ x:HELI.x, z:HELI.z, h:HELI.h, hl:7, hw:1.7 },0,()=>{ HELI.group.visible=false; HELI.phase='none'; HELI.parked=false; return 'mi8'; });
  { const T=trdNear(); if(T) npc(Object.assign(T,{ hl:T.L/2, hw:1.5 }),T.v,()=>trdTake(T)); }
  { const B=bvpNear(); if(B){ if(stoLocked('bvp')) VEH.lock='BVP je zamknuté – kľúče zatiaľ nemáš'; else add(B,0,()=>B.take()); } }
  if(STO.on || STO.home) stoBoardFind(add);   // vozidlo pripravené misiou alebo odstavené doma (story.js)
  if(!best && (l39Near() || jetNear())) if(stoLocked('jet')) VEH.lock='Lietadlá sú strážené – v príbehu až po poslednej misii'; else best={ d:1, v:0, o:null, take:()=>{ footEnter(true,false); if(l39Near()) l39Enter(); else jetEnter(); return null; } };
  return best;
}
function vehBoardTake(V){
  if(V.v>4.5){ showMsg('Ide príliš rýchlo – počkaj, kým spomalí',1700); return false; }
  const F=FOOT, o=V.o, key=V.take(); if(!key) return true;
  if(F.left && !F.left.C && F.left.key===key) footLeftClear();
  const K=CAR_MODELS[key] && CAR_MODELS[key].kit; if(K){ dmgRepair(K.group); dmgCopy(o.g||o.mesh||(o.K && o.K.group),K.group,o.h); }      // nabúrané vozidlo ostane nabúrané
  const same=carKey===key; footSwapInto({ key, x:o.x, z:o.z, h:o.h, y:surfaceH(o.x,o.z,car.y).h });
  if(same){ F.left=null; carGroup.visible=true; }          // rovnaký model stojí len raz
  if(CAR.enter) CAR.enter();
  return true;
}
// cyklista: bicykel mu vezmeš, on spadne, vstane a odíde pešo (cyclists.js, stav walk)
function vehTakeBike(c){
  if(!c.fall){ const hx=Math.cos(c.h+Math.PI/2), hz=Math.sin(c.h+Math.PI/2); cycKnock(c,2.4,{ vx:hx*2.4, vz:hz*2.4, x:c.x-hx, z:c.z-hz }); addHit(); }
  c.stolen=true; c.mesh.visible=false;
  return 'bmx';
}

/* ---------- nápoveda kláves podľa vozidla (H) ---------- */
const VEH_WBD='<b>W / S</b> alebo <b>↑ / ↓</b> – výškovka (nos dole / hore) · <b>A / D</b> alebo <b>← / →</b> – krídelká (náklon) · <b>Q / E</b> – smerovka<br><b>Ľavé tlačidlo</b> / <b>medzerník</b> – paľba · <b>pravé</b> / <b>B</b> – bomba · <b>myš</b> – rozhliadanie · <b>koliesko</b> – vzdialenosť kamery<br><b>PgUp / PgDn</b> – plyn · <b>Shift</b> – motor naplno · <b>X</b> – klapky a brzda<br>Na zemi: <b>PgUp / PgDn</b> – plyn · <b>X</b> – brzda · <b>E</b> – vystúpiť<br><b>P</b> – pauza · <b>Tab</b> – mapa · <b>Esc</b> – menu';
const VEH_HINT={
  bmx:'<b>W</b> – šliapať (rýchlo ťukaj alebo drž <b>Shift</b> = šprint) · <b>S</b> – brzda · <b>A / D</b> – riadenie · <b>C</b> – ručná brzda<br><b>↑ / ↓</b> – náklon dopredu, dozadu (dozadu = po zadnom kolese) · <b>Medzerník</b> – skrčiť sa a pustením vyskočiť (dlhšie = vyššie)<br>'+
    'Vo vzduchu: <b>A / D</b> točenie · <b>↑ / ↓</b> salto · <b>medzerník + A</b> barspin, <b>+ D</b> tailwhip, <b>+ W</b> superman, <b>+ S</b> no-hander, sám tabletop<br>'+
    'Skok na zábradlie alebo hranu – <b>grind</b> · <b>J</b> v skejtparku – jazda na body<br><b>Pravé tlačidlo myši</b> – mieriť, <b>ľavé</b> – strieľať, <b>Q</b> – zbraň<br><b>E</b> – zosadnúť · <b>R</b> – späť na cestu · <b>P</b> – pauza · <b>Tab</b> – mapa · <b>Esc</b> – menu',
  bvp:'<b>W / S</b> – vpred, vzad · <b>A / D</b> – otáčanie pásmi (aj na mieste) · <b>medzerník</b> – brzda<br><b>Myš</b> – veža (klikni do hry) · <b>ľavé tlačidlo</b> / <b>J</b> – paľba · <b>pravé</b> – priblížiť<br>'+
    '<b>Q</b>, <b>1–3</b> alebo koliesko – kanón 30 mm, guľomet, riadená strela<br><b>E</b> – vystúpiť · <b>R</b> – späť na cestu · <b>P</b> – pauza · <b>Tab</b> – mapa · <b>Esc</b> – menu',
  mi8:'<b>Medzerník</b> – stúpať · <b>L-Shift</b> – klesať · <b>W / S</b> – vpred, vzad · <b>A / D</b> – otáčanie<br><b>Myš</b> – guľomet (klikni do hry) · <b>ľavé tlačidlo</b> / <b>J</b> – paľba<br><b>E</b> – vystúpiť na zemi · <b>P</b> – pauza · <b>Tab</b> – mapa · <b>Esc</b> – menu',
  b534:VEH_WBD, bf109:VEH_WBD,
  vlak:'<b>W</b> – pridať · <b>S</b> – brzda, z miesta cúvanie · <b>medzerník</b> – brzda do zastavenia · <b>K</b> – húkačka<br><b>A / D</b> – smer na najbližšom rozvetvení trate<br><b>E</b> – vystúpiť · <b>P</b> – pauza · <b>Tab</b> – mapa · <b>Esc</b> – menu' };
function vehHint(){
  const h=document.getElementById('hint'); if(!h) return; if(VEH.hint0===undefined) VEH.hint0=h.innerHTML; if(FOOT.on || JET.on) return; let t=VEH_HINT[carKey]||VEH.hint0; if(carKey==='bmx' && !footArmed()) t=t.replace(/<b>Pravé tlačidlo myši<\/b>.*?<br>/,''); if(h.innerHTML!==t) h.innerHTML=t;
  const nt=document.querySelector('.nitro'); if(nt) nt.style.visibility= CAR.light || (CAR.phys && !CAR.phys.nitro)? 'hidden' : '';   // bicykel ani vrtuľník nitro nemajú
  const nb=document.getElementById('tNitro'), hb=document.getElementById('tHand'), m={ bmx:['🚲','ŠLIAPAŤ','⤴️','SKOK'], mi8:['⬇️','KLESAŤ','⬆️','STÚPAŤ'], b534:['🔥','NAPLNO','💣','BOMBA'], bf109:['🔥','NAPLNO','💣','BOMBA'] }[carKey]||['🔥','NITRO','⛔','RUČNÁ']; if(nb) nb.innerHTML='<span>'+m[0]+'</span>'+m[1]; if(hb) hb.innerHTML='<span>'+m[2]+'</span>'+m[3];
}
