'use strict';
// Levice 3D – preteky z bodu A do bodu B po skutočných cestách proti trom súperom
// Trasa = A* po grafe hlavných ciest (motorway … tertiary, jednosmerky v smere jazdy) cez zadané body (RACE_TRACKS.via),
// prevzorkovaná po 4 m; ku každému bodu výška (aj mostovka), pruh a najvyššia rýchlosť v zákrute pre súperov.
// Súperi sú NPC autá v TRAFFIC.cars (C.rival) – vykreslenie, zrážky s hráčom a vyhýbanie sa ostatných NPC tak
// ostávajú v traffic.js; ich jazdu po trase rieši raceRivalStep. Hráč postupuje po trase len do 28 m od nej
// (skratka sa neráta – treba sa vrátiť). Brány: štart, kontrola každý kilometer, cieľ (40 m pred koncom trasy).
const RACE_TRACKS=[
  { key:'tlmKal', label:'TLMAČE → KALNÁ', info:'Tlmačská cesta, Levice, nadjazd Kalnickej',
    lobby:{ x:-171, z:-757, h:-Math.PI/2 },
    // policajná hliadka s radarom na Tureckom rade (bod od používateľa) na asfaltovom placi pri priepuste potoka – v OSM nie je,
    // obrys (m od bodu, x východ, z juh) odčítaný z ortofota ZBGIS 0,2 m/px – odhad ±1 m
    traps:[ { lat:48.22695485618102, lon:18.600113255418698, kmh:90, pad:[[-8.3,-4.8],[4.5,-5.3],[-9.8,11.6],[-9.3,2.6]] } ],   // brána PRETEKY na parkovisku pri Tescu (Turecký rad), naprieč uličkou smerom k hale
    via:[ [48.2898205,18.5306156],                // Tlmače, Továrenská pri MsKS
          ()=>{ const B=artBmwSpot(); return { x:B.bx, z:B.bz }; },   // nadjazd Kalnickej cesty (pri vraku BMW na stĺpe)
          [48.2021362,18.521001] ] }             // Kalná nad Hronom, Jednota
];
const RACE={ T:null, G:null, phase:'off', t:0, cd:0, pi:0, prog:0, offT:0, rivals:[], kits:{}, gates:[], finish:null,
             place:0, lastBeep:-1, used:false, cpNext:0, splitMsg:0, lobby:null, lobbyIn:false };
const RACE_STEP=4, RACE_FIN=40, RACE_GRID=[[34,-1],[34,1],[23,-1],[23,1]];   // rošt: [s, strana] – hráč posledný vpravo
const RACE_RIVAL_PICK=['m5','m5camo','e46','nula','p307','felicia'];        // od najrýchlejšieho; hráčov model sa preskočí
const RACE_SKILL=[.98,.955,.93];

// --- trasa ---
function raceTrackBuild(T){
  if(T.pts) return T.pts.length? T : null;
  T.pts=[];
  if(!RACE.G) RACE.G=buildRoadGraph(r=>(RANK[r.hw]??9)<=4, typeof busOneway==='function'? busOneway : null);
  const G=RACE.G, W=T.via.map(v=>typeof v==='function'? v() : project(v[0],v[1]));
  let raw=[];
  for(let i=0;i<W.length-1;i++){
    const a=nearestNode(W[i].x,W[i].z,G), b=nearestNode(W[i+1].x,W[i+1].z,G), n=a>=0&&b>=0? roadPath(a,b,G,600000) : null;
    if(!n){ console.log('Preteky '+T.label+': úsek '+i+' bez cesty'); return null; }
    for(const k of n){ const p={ x:G.X[k], z:G.Z[k] }, q=raw[raw.length-1]; if(!q || Math.hypot(p.x-q.x,p.z-q.z)>.3) raw.push(p); }
  }
  // prevzorkovanie po RACE_STEP m
  const P=[{ x:raw[0].x, z:raw[0].z, c:0 }]; let c=0, rest=0;
  for(let i=1;i<raw.length;i++){ const a=raw[i-1], b=raw[i], l=Math.hypot(b.x-a.x,b.z-a.z); let u=RACE_STEP-rest;
    while(u<=l){ c+=RACE_STEP; P.push({ x:a.x+(b.x-a.x)*u/l, z:a.z+(b.z-a.z)*u/l, c }); u+=RACE_STEP; }
    rest=l-(u-RACE_STEP); }
  // smer, normála vpravo, pruh, výška (mostovky – výška sa nesie od začiatku), rýchlosť v zákrute
  let y=groundH(P[0].x,P[0].z);
  for(let i=0;i<P.length;i++){ const a=P[Math.max(0,i-1)], b=P[Math.min(P.length-1,i+1)], h=Math.atan2(b.z-a.z,b.x-a.x);
    const p=P[i]; p.h=h; p.nx=-Math.sin(h); p.nz=Math.cos(h);
    const nr=nearestRoad(p.x,p.z), r=nr&&nr.seg.road, hw=nr? nr.seg.hw||3 : 3, ow=r && typeof busOneway==='function'? busOneway(r) : 0;
    p.hw=hw; const real=roadLane(r); p.lane= real!==null && real>0? real : ow? Math.max(1,Math.min(1.8,hw*.35)) : Math.max(1.35,Math.min(2.2,hw*.45));   // jednosmerný pás delenej cesty: oba pruhy v smere jazdy
    y=surfaceH(p.x,p.z,y).h; p.y=y; }
  const Wn=5;
  for(let i=0;i<P.length;i++){ const a=P[Math.max(0,i-Wn)], b=P[Math.min(P.length-1,i+Wn)];
    const dh=Math.abs(Math.atan2(Math.sin(b.h-a.h),Math.cos(b.h-a.h))), k=dh/Math.max(1,b.c-a.c);
    P[i].vmax=Math.min(90, Math.sqrt(7/Math.max(k,1e-4))); }
  for(let i=P.length-2;i>=0;i--) P[i].vmax=Math.min(P[i].vmax, Math.sqrt(P[i+1].vmax**2+2*7*RACE_STEP));   // brzdenie pred zákrutou
  T.pts=P; T.L=P[P.length-1].c; T.fin=T.L-RACE_FIN;
  console.log('Preteky '+T.label+': '+(T.L/1000).toFixed(1)+' km, '+P.length+' bodov');
  return T;
}
// bod trasy vo vzdialenosti s, bočne o (+ vpravo); hint = index na rýchle hľadanie (trasa je pravidelná)
function racePointAt(T, s, o){
  const P=T.pts, i=Math.max(0,Math.min(P.length-2,Math.floor(s/RACE_STEP))), a=P[i], b=P[i+1], u=Math.max(0,Math.min(1,(s-a.c)/RACE_STEP));
  const nx=a.nx+(b.nx-a.nx)*u, nz=a.nz+(b.nz-a.nz)*u;
  return { x:a.x+(b.x-a.x)*u+nx*o, z:a.z+(b.z-a.z)*u+nz*o, y:a.y+(b.y-a.y)*u, i, lane:a.lane, hw:a.hw };
}
function raceTrackFor(key){ return RACE_TRACKS.find(t=>t.key===key)||RACE_TRACKS[0]; }
// miesto hráča na rošte (výber miesta v menu); null = trasa sa nedá postaviť
function raceGridSpot(key){
  const T=raceTrackBuild(raceTrackFor(key)); if(!T) return null;
  const [s,side]=RACE_GRID[3], p=racePointAt(T,s,side*T.pts[Math.floor(s/RACE_STEP)].lane*.8);
  return { x:p.x, z:p.z, h:T.pts[Math.floor(s/RACE_STEP)].h };
}

// --- súperi: kópia súpravy modelu auta (spoločné geometrie, vlastné svetlá) ---
function raceRivalKit(key){
  if(RACE.kits[key]){ dmgRepair(RACE.kits[key].g); return RACE.kits[key]; }
  const M=CAR_MODELS[key], K=M&&M.kit; if(!K) return null;
  const g=K.group.clone(true), A=[], B=[]; K.group.traverse(o=>A.push(o)); g.traverse(o=>B.push(o));
  const map=new Map(A.map((o,k)=>[o,B[k]]));
  for(const o of B.filter(o=>o.isSprite)) o.parent.remove(o);                 // žiara brzdových svetiel hráča
  for(const o of [K.flame,K.modelFlame,K.pops]) if(o && map.get(o)) map.get(o).visible=false;
  const flame=K.flame? map.get(K.flame) : null, flameJets=K.flame? (K.flame.userData.jets||[]).map(j=>map.get(j)).filter(Boolean) : [];   // plamene nitra (clone() kopíruje userData cez JSON – odkazy premapovať)
  const mats={};
  for(const nm of ['tail','headReflector','brake3']) if(K.mats[nm]) mats[nm]=K.mats[nm].clone();
  g.traverse(o=>{ if(o.isMesh) for(const nm in mats) if(o.material===K.mats[nm]) o.material=mats[nm]; });
  g.visible=false; scene.add(g);
  const C={ g, wheels:K.wheels.map(w=>map.get(w)).filter(Boolean), steer:K.steer.map(w=>map.get(w)).filter(Boolean),
            flame, flameJets, paint:K.mats.paint||null, tail:mats.tail||null, head:mats.headReflector||null, b3:mats.brake3||null,
            wr:K.wr||.32, hl:K.hl||2.2, hw:K.hw||.9, mass:1, fixed:true, rival:true, key, label:M.label, maxV:M.maxSpeed||55,
            active:false, x:0, z:0, y:0, h:0, v:0, s:0, pts:null, prevN:-1, lastN:-1, stuckT:0, shockT:0, brake:false };
  if(C.head) C.head.emissiveIntensity=0;
  dmgRepair(g); RACE.kits[key]=C; return C;
}
function raceRivalsHide(){
  for(const C of RACE.rivals){ C.active=false; C.g.visible=false; C.kn=null; const i=TRAFFIC.cars.indexOf(C); if(i>=0) TRAFFIC.cars.splice(i,1); }
  RACE.rivals.length=0;
}
// postaví súperov na rošt (v menu ich vidno v náhľade); vráti false, ak ešte nie sú modely / premávka
function raceSetup(){
  const T=raceTrackBuild(RACE.T||RACE_TRACKS[0]); if(!T || !TRAFFIC.ok) return false;
  RACE.T=T; raceRivalsHide(); raceGatesBuild(T);
  RACE.vTop=Math.min(80, ((CAR_MODELS[carKey]&&CAR_MODELS[carKey].maxSpeed)||55)*1.02);   // súperi nie rýchlejší ako hráčovo auto (inak sa nedajú poraziť)
  if(RACE.phase==='off') RACE.phase='grid';   // v menu stoja na rošte, brány vidno
  RACE.prog=0; RACE.pi=0; RACE.result=null;
  const keys=RACE_RIVAL_PICK.filter(k=>k!==carKey && CAR_MODELS[k] && CAR_MODELS[k].kit).slice(0,3);
  keys.forEach((k,i)=>{ const C=raceRivalKit(k); if(!C) return;
    const [s,side]=RACE_GRID[i], P=T.pts[Math.floor(s/RACE_STEP)];
    Object.assign(C,{ s, o:side*P.lane*.8, oT:side*P.lane*.8, side, skill:RACE_SKILL[i], v:0, kn:null, shockT:0, stuckT:0, fin:0, passT:0, brake:false, steerA:0, nit:.6+i*.15, nitOn:0 });
    if(C.flame) C.flame.visible=false;
    const p=racePointAt(T,s,C.o); C.x=p.x; C.z=p.z; C.y=p.y; C.h=P.h; C.active=true; C.g.visible=true; pkdClear(p.x,p.z,5);
    TRAFFIC.cars.push(C); RACE.rivals.push(C); });
  return RACE.rivals.length>0;
}
// --- brány: štart, kontrola každý km, cieľ ---
function raceBannerTex(text, bg, fg, checker){
  const cv=document.createElement('canvas'); cv.width=512; cv.height=96; const g=cv.getContext('2d');
  g.fillStyle=bg; g.fillRect(0,0,512,96);
  if(checker) for(let i=0;i<32;i++) for(let j=0;j<6;j++) if((i+j)%2){ g.fillStyle='#111'; g.fillRect(i*16,j*16,16,16); }
  let fs=62; g.font='900 '+fs+'px Segoe UI, Arial, sans-serif';
  while(fs>24 && g.measureText(text).width>(checker? 380 : 470)){ fs-=2; g.font='900 '+fs+'px Segoe UI, Arial, sans-serif'; }   // dlhý text sa zmenší, nie oreže
  g.textAlign='center'; g.textBaseline='middle';
  if(checker){ const w=g.measureText(text).width+40; g.fillStyle=bg; g.fillRect(256-w/2,8,w,80); }
  g.fillStyle=fg; g.fillText(text,256,50);
  const t=new THREE.CanvasTexture(cv); t.anisotropy=4; return t;
}
function raceGatesBuild(T){
  if(RACE.gates.T===T) return;
  for(const g of RACE.gates) scene.remove(g); RACE.gates=[]; RACE.gates.T=T;
  const postM=new THREE.MeshLambertMaterial({ color:0xe8e8e8 }), postG=new THREE.BoxGeometry(.45,1,.45);
  const make=(s,text,bg,fg,checker)=>{
    const P=T.pts[Math.min(T.pts.length-1,Math.round(s/RACE_STEP))], half=Math.max(5,P.hw+2.2), H=5.6;
    const grp=new THREE.Group(); grp.position.set(P.x,P.y,P.z); grp.rotation.y=-P.h;   // banner kolmo na smer jazdy (lokálne x = naprieč)
    for(const sd of [-1,1]){ const m=new THREE.Mesh(postG,postM); m.scale.y=H+1; m.position.set(0,(H+1)/2,sd*half); grp.add(m); }
    const bm=new THREE.MeshBasicMaterial({ map:raceBannerTex(text,bg,fg,checker), side:THREE.DoubleSide }); bm.userData.glow=true;   // v noci nestmavne
    const b=new THREE.Mesh(new THREE.PlaneGeometry(half*2,1.6), bm); b.position.set(0,H,0); b.rotation.y=-Math.PI/2; grp.add(b);
    grp.visible=false; scene.add(grp); RACE.gates.push(grp); grp.userData.s=s; return grp; };
  make(40,'ŠTART','#ffd23f','#111',true);
  const n=Math.floor((T.fin-400)/1000);
  for(let k=1;k<=n;k++) make(40+k*1000,(k)+' KM','#1d6fd6','#fff',false);
  RACE.finish=make(T.fin,'CIEĽ','#ffffff','#c8102e',true);
}

// --- priebeh ---
function raceGo(){
  if(!raceSetup()){ showMsg('Preteky sa nedajú pripraviť',2500); RACE.phase='off'; return; }
  const sp=raceGridSpot(RACE.T.key); placeCar(sp.x,sp.z,sp.h); car.y=RACE.T.pts[Math.floor(RACE_GRID[3][0]/RACE_STEP)].y;
  Object.assign(RACE,{ result:null, phase:'count', cd:3.6, t:0, pi:Math.floor(RACE_GRID[3][0]/RACE_STEP), prog:RACE_GRID[3][0], offT:0, place:0, lastBeep:-1, used:true, cpNext:1, hold:sp });
  for(const g of RACE.gates) g.visible=true;
  raceTrapsSetup(RACE.T);
  raceHud(true);
}
function raceStop(msg){
  if(RACE.phase==='off') return;
  const was=RACE.phase; RACE.phase='off'; raceRivalsHide(); raceTrapsHide(); for(const g of RACE.gates) g.visible=false; raceHud(false); raceCountShow('');
  if(msg && was!=='grid') showMsg(msg,2200);
}
function raceBeep(f,d){
  if(!audio.ctx||audio.muted) return;
  const c=audio.ctx, t=c.currentTime, o=c.createOscillator(), g=c.createGain();
  o.type='square'; o.frequency.value=f; g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.18,t+.01); g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g); g.connect(audio.master); o.start(t); o.stop(t+d+.05);
}
function raceFmt(t){ const m=Math.floor(t/60), s=t-m*60; return m+':'+(s<10?'0':'')+s.toFixed(1).replace('.',','); }
function raceBestKey(){ return 'levice-race-'+RACE.T.key; }
function raceBest(){ try{ const v=parseFloat(localStorage.getItem(raceBestKey())); return isFinite(v)? v : 0; }catch(e){ return 0; } }

// volá loop() každú snímku po fyzike
function updateRace(dt){
  raceLobbyUpdate();
  if(RACE.phase==='off' || RACE.phase==='grid' || !RACE.T) return;
  if(state==='arrest' && (RACE.phase==='count' || RACE.phase==='run')){ raceStop('🚔 Zatkli ťa – preteky skončili'); return; }
  raceTrapsUpdate(dt);
  const T=RACE.T, drive=state==='drive';
  if(RACE.phase==='count'){
    if(drive){ RACE.cd-=dt; const H=RACE.hold; car.x=H.x; car.z=H.z; car.h=H.h; car.vx=car.vz=0; }   // na rošte stojí (plyn môže vytáčať motor)
    const n=Math.ceil(RACE.cd);
    if(n!==RACE.lastBeep && n<=3 && n>=1){ RACE.lastBeep=n; raceBeep(440,.22); }
    raceCountShow(n>=1 && n<=3? String(n) : '');
    if(RACE.cd<=0){ RACE.phase='run'; raceBeep(880,.6); raceCountShow('ŠTART!'); RACE.goT=1.2; }
  }
  if(RACE.goT>0){ RACE.goT-=dt; if(RACE.goT<=0) raceCountShow(''); }
  if(RACE.phase==='run' && drive && !JET.on){
    RACE.t+=dt;
    // postup hráča: najbližší bod trasy od posledného (−20 m … +500 m), len do 28 m od osi
    const P=T.pts; let bi=-1, bd=28*28;
    for(let k=Math.max(0,RACE.pi-5);k<Math.min(P.length,RACE.pi+125);k++){ const d=(P[k].x-car.x)**2+(P[k].z-car.z)**2; if(d<bd){ bd=d; bi=k; } }
    if(bi>=0){ RACE.pi=bi; RACE.offT=0; RACE.prog=Math.max(RACE.prog, P[bi].c); } else RACE.offT+=dt;
    if(RACE.prog>=40+RACE.cpNext*1000 && RACE.cpNext*1000+40<T.fin){ raceBeep(1200,.12); RACE.cpNext++; }   // prejazd km bránou
    if(RACE.prog>=T.fin) raceFinish();
  }
  // poradie: súperi pred hráčom (v cieli podľa času)
  if(RACE.phase==='run'){ let pl=1; for(const C of RACE.rivals) if(C.fin? true : C.s>RACE.prog) pl++; RACE.place=pl; }
  // brány: viditeľné len najbližšie (ďalšie dve pred hráčom a cieľ)
  for(const g of RACE.gates){ const ds=g.userData.s-RACE.prog; g.visible= g===RACE.finish? RACE.phase!=='off' : ds>-60 && ds<2100; }
  // po skončení: keď hráč odíde od cieľa, súperi zmiznú
  if(RACE.phase==='done' && Math.hypot(car.x-RACE.finish.position.x,car.z-RACE.finish.position.z)>700) raceStop();
  raceHudUpdate();
}
function raceFinish(){
  const pl=RACE.place, t=RACE.t, best=raceBest(), rec=!best || t<best;
  if(rec) try{ localStorage.setItem(raceBestKey(), String(t)); }catch(e){}
  RACE.phase='done'; RACE.result={ pl, t, best, rec };
  raceBeep(660,.15); setTimeout(()=>raceBeep(990,.5),160);
  raceCountShow(pl===1? '🏆 VÍŤAZSTVO!' : pl+'. MIESTO');
  RACE.goT=4;
  showMsg('🏁 Cieľ! '+pl+'. miesto · čas '+raceFmt(t)+(rec? ' · NOVÝ REKORD!' : ' · rekord '+raceFmt(best))+(IS_TOUCH? '' : ' · Enter = znova'),7000);
}

// jazda súpera po trase (volá updateTraffic namiesto bežnej logiky NPC áut)
function raceRivalStep(C, dt, live){
  const T=RACE.T; if(!T){ return; }
  if(!live) return;
  if(C.kn){ raceRivalKnock(C,dt); return; }
  const run=RACE.phase==='run' || RACE.phase==='done';
  if(!run){ const F=racePointAt(T,C.s,C.o); C.x=F.x; C.z=F.z; C.y=F.y; C.h=T.pts[F.i].h; C.v=0; C.steerA=0; C.brake=true;   // na rošte stojí presne na svojom mieste
    if(C.flame) C.flame.visible=false; return; }
  const p0=racePointAt(T,C.s,0), Pi=T.pts[p0.i];
  // cieľová rýchlosť: zákruty vpredu, maximálka modelu, gumový pás (ďaleko pred hráčom spomalí, vzadu pridá)
  let vT=Math.min(Pi.vmax*(.9+.1*C.skill), Math.min(C.maxV,RACE.vTop||55)*C.skill);
  const gap=C.s-RACE.prog;
  if(RACE.phase==='run'){ if(gap>0) vT*=1-Math.min(.2,gap/1000);
    else { vT*=1+Math.min(.2,-gap/1000);                                   // zaostáva: pridá
      if(gap<-400 && Math.hypot(C.x-car.x,C.z-car.z)>300) vT*=1.4; } }    // ďaleko vzadu a mimo dohľadu: doťahuje sa (nikto to nevidí)
  if(C.s>T.L-60) vT=Math.min(vT, Math.sqrt(Math.max(0,2*6*(T.L-5-C.s))));   // za cieľom zastaví na konci trasy
  if(!run) vT=0;
  if(C.shockT>0){ C.shockT-=dt; vT*=.7; }   // po štuchnutí chvíľu spomalí
  // nitro: na rovinke (najbližších 150 m bez zákruty), hlavne keď zaostáva za hráčom; 2,5 s, dobíja sa 14 s
  C.nit=Math.min(1,(C.nit===undefined? 1 : C.nit)+dt/14);
  if(C.nitOn>0) C.nitOn-=dt;
  else if(run && C.nit>=1 && C.v>12){ let straight=true; for(let k=p0.i;k<Math.min(T.pts.length,p0.i+38);k++) if(T.pts[k].vmax<C.v+8){ straight=false; break; }
    if(straight && (gap<-25 || Math.random()<dt*.06)){ C.nitOn=2.5; C.nit=0; } }
  if(C.nitOn>0) vT=Math.max(vT, Math.min(Pi.vmax, vT*1.2));
  if(Math.hypot(C.x-car.x,C.z-car.z)<350) vT=Math.min(vT, Math.min(C.maxV,RACE.vTop||55)*1.2);
  vT=Math.min(vT,90);                                                      // ani mimo dohľadu nie viac ako ~320 km/h   // na dohľad hráča nie nezmyselne rýchlo
  // prekážky vpred na brzdnú dráhu (hráč, autá, autobusy, chodci, cyklisti): predbieha cez druhý pruh, keď je voľno, inak brzdí
  const look=Math.max(12,Math.min(170,C.v*C.v/16+C.v*.6+8));
  const lane=Pi.lane||1.5, home=lane*.8;   // vlastná stopa: pravý pruh (rošt len na štarte)
  C.passT=Math.max(0,C.passT-dt);
  let ob=raceRivalScan(C,0,look); const cur0=ob;
  if(run && ob.gap<look && ob.v<vT-2){ const alt=C.oT>0? -lane*.85 : lane*.85, a=raceRivalScan(C,alt-C.o,look);
    if(a.gap>ob.gap+10){ C.oT=alt; C.passT=3; ob=a; } }
  else if(C.passT<=0 && Math.abs(C.oT-home)>.05 && raceRivalScan(C,home-C.o,Math.min(look,40)).gap>=Math.min(look,40)) C.oT=home;   // späť do svojej stopy
  if(ob.gap<look) vT=Math.min(vT, Math.sqrt(Math.max(0, ob.v*Math.abs(ob.v)+2*8*Math.max(0,ob.gap-2.5))));
  const latR=2.2+C.v*.05;                                                   // bočný presun (rýchlejšie pri vyššej rýchlosti)
  if(cur0.gap<look && Math.abs(C.oT-C.o)>.3){ const ts=Math.max(0,Math.abs(C.oT-C.o)-1.2)/latR;   // kým neuhne, prekážka v doterajšej stope platí
    if(ts>0) vT=Math.min(vT, Math.max(cur0.v, Math.max(0,cur0.gap-2)/ts)); }
  C.brake=vT<C.v-.5;
  const acc=(6.2-3*C.v/Math.max(30,C.maxV))*C.skill+(C.nitOn>0? 4 : 0);
  C.v+=Math.max(-(ob.gap<look? 10 : 8)*dt, Math.min(acc*dt, vT-C.v));
  C.s=Math.min(T.L, C.s+C.v*dt);
  if(!C.fin && C.s>=T.fin && RACE.phase!=='off'){ C.fin=RACE.t||1e-3; }
  // bočná poloha (plynulo), pozícia a smer
  C.o+=Math.max(-latR*dt,Math.min(latR*dt,C.oT-C.o));
  const F=racePointAt(T,C.s,C.o), kx=1-Math.exp(-dt*8);
  C.x+=(F.x-C.x)*kx; C.z+=(F.z-C.z)*kx;
  const A=racePointAt(T,C.s+3.5+C.v*.08,C.o), th=Math.atan2(A.z-C.z,A.x-C.x);
  const dh=Math.atan2(Math.sin(th-C.h),Math.cos(th-C.h)); C.steerA=Math.max(-.6,Math.min(.6,dh*1.5));
  C.h+=dh*Math.min(1,dt*6);
  C.y+=(surfaceH(C.x,C.z,C.y).h-C.y)*Math.min(1,dt*10);
  if(C.b3) C.b3.emissiveIntensity=C.brake? 3 : .05;
  raceRivalCollide(C);
  if(C.flame){ const on=C.nitOn>0; C.flame.visible=on;
    if(on) for(const j of C.flameJets){ const b=j.userData.s||1, k=(.8+Math.random()*.45)*b; j.scale.set(k,k,.85+Math.random()*.5); } }
}
// voľná dráha pred súperom v pásiku jeho šírky posunutom o dl (m, + vpravo): { gap, v } – v = rýchlosť prekážky v smere jazdy
function raceRivalScan(C, dl, look){
  const fx=Math.cos(C.h), fz=Math.sin(C.h); let gap=1e9, v=0;
  const test=(x,z,h,hl,hw,sp)=>{ const dx=x-C.x, dz=z-C.z; if(Math.abs(dx)>look+15 || Math.abs(dz)>look+15) return;
    const al=dx*fx+dz*fz, la=-dx*fz+dz*fx-dl, c=Math.cos(h-C.h), sn=Math.sin(h-C.h);
    const hA=hl*Math.abs(c)+hw*Math.abs(sn), hL=hl*Math.abs(sn)+hw*Math.abs(c), g=al-hA-C.hl;
    if(al<=0 || g>look || Math.abs(la)>C.hw+hL+.35) return;
    if(g<gap){ gap=g; v=sp*c; } };
  for(const b of npcBoxes()){ if(b.o===C) continue;
    const sp= b.o===car? Math.hypot(car.vx,car.vz) : (b.o && typeof b.o.v==='number'? b.o.v : b.v||0);
    test(b.x,b.z,b.h,b.hl,b.hw,sp); }
  for(const p of PEDS) if(p.active && p.st!=='fly' && p.st!=='down' && p.y<1.2) test(p.x,p.z,0,.35,.35,0);
  // cyklistov súperi neobchádzajú – zrazený cyklista im naplní nitro (ako hráčovi)
  return { gap, v };
}
// fyzické zrážky súpera: chodci a cyklisti odletia (ako od autobusu), autá z premávky odhodí, o autobus/kamión/políciu sa zarazí
function raceRivalCollide(C){
  const fx=Math.cos(C.h), fz=Math.sin(C.h), loc=(x,z)=>{ const dx=x-C.x, dz=z-C.z; return [dx*fx+dz*fz, -dx*fz+dz*fx]; };
  const near=Math.hypot(C.x-car.x,C.z-car.z)<80;
  if(C.v>1.5){
    for(const p of PEDS){ if(!p.active || p.st==='fly' || p.st==='down' || p.st==='getup' || p.y>1.2 || Math.abs(p.x-C.x)>6 || Math.abs(p.z-C.z)>6) continue;
      const [lx,ly]=loc(p.x,p.z); if(Math.abs(lx)>C.hl+.3 || Math.abs(ly)>C.hw+.3) continue;
      if(lx>C.hl-1.5){ busKnockPed(p,C,ly); C.v*=.97; }
      else { const sd=Math.sign(ly)||1, out=C.hw+.35-Math.abs(ly); p.x+=-fz*sd*out; p.z+=fx*sd*out; } }
    for(const c of CYCLISTS){ if(c.fall || !c.r || Math.abs(c.x-C.x)>6 || Math.abs(c.z-C.z)>6) continue;
      const [lx,ly]=loc(c.x,c.z); if(Math.abs(lx)<C.hl+.4 && Math.abs(ly)<C.hw+.4){ cycKnock(c, Math.max(3,C.v), { vx:fx*C.v, vz:fz*C.v, x:C.x, z:C.z }); C.v*=.97; C.nit=1; C.nitOn=0; if(near) thud(Math.min(1,C.v/16)); } }
  }
  const me={ x:C.x, z:C.z, h:C.h, hl:C.hl, hw:C.hw };
  for(const b of npcBoxes()){ if(b.o===C || b.o===car || Math.abs(b.x-C.x)>12 || Math.abs(b.z-C.z)>12 || !npcObbHit(me,b)) continue;
    const O=b.o, isCar=O && TRAFFIC.cars.includes(O) && !O.park;
    if(isCar && O.rival){ if(((O.x-C.x)*fx+(O.z-C.z)*fz)>0){ C.v=Math.min(C.v,O.v*.9); C.s-=.15; } continue; }   // súper pred súperom: zadný pribrzdí
    if(isCar && !O.kn){ const [lx,ly]=loc(O.x,O.z), dv=Math.max(2,C.v-(O.v||0)*Math.cos(O.h-C.h)), sd=Math.sign(ly)||1;   // auto z premávky odletí bokom dopredu
      O.kn={ vx:fx*dv*.75-fz*sd*dv*.25+Math.cos(O.h)*(O.v||0)*.5, vz:fz*dv*.75+fx*sd*dv*.25+Math.sin(O.h)*(O.v||0)*.5, w:sd*Math.min(2.5,dv*.12), t:0 };
      O.v=Math.hypot(O.kn.vx,O.kn.vz); O.brake=true; C.v=Math.max(0,C.v-dv*.45); C.shockT=1; if(near && dv>3) thud(Math.min(1,dv/15)); continue; }
    if(!isCar){ C.v=Math.min(C.v,2); C.s-=.4; C.shockT=1.5; }                // autobus, kamión, polícia, kombajn: zarazí sa
  }
}
// odhodený súper (náraz od hráča): šmýka sa, zastaví a vráti sa na trasu
function raceRivalKnock(C, dt){
  const K=C.kn, sp=Math.hypot(K.vx,K.vz);
  if(sp>.05){ const dec=Math.min(sp,7.5*dt); K.vx-=K.vx/sp*dec; K.vz-=K.vz/sp*dec; }
  K.w*=Math.exp(-dt*2.2); if(Math.abs(K.w)<.05) K.w=0;
  const nx=C.x+K.vx*dt, nz=C.z+K.vz*dt;
  if(inBuilding(nx,nz)){ K.vx*=-.3; K.vz*=-.3; K.w*=.5; } else { C.x=nx; C.z=nz; }
  C.h+=K.w*dt; C.v=Math.hypot(K.vx,K.vz); C.steerA=0;
  C.y+=(surfaceH(C.x,C.z,C.y).h-C.y)*Math.min(1,dt*10);
  if(C.v>.3 || K.w){ K.t=0; return; }
  K.t+=dt; if(K.t<1.2) return;
  // najbližší bod trasy okolo doterajšieho postupu (±80 m)
  const P=RACE.T.pts, i0=Math.floor(C.s/RACE_STEP); let bi=i0, bd=1e18;
  for(let k=Math.max(0,i0-20);k<Math.min(P.length,i0+20);k++){ const d=(P[k].x-C.x)**2+(P[k].z-C.z)**2; if(d<bd){ bd=d; bi=k; } }
  const Q=P[bi]; C.s=Q.c; C.o=Math.max(-Q.hw,Math.min(Q.hw,(C.x-Q.x)*Q.nx+(C.z-Q.z)*Q.nz)); C.oT=Q.lane*.8;
  C.kn=null; C.v=0; C.shockT=1;
}

// --- HUD ---
function raceHud(on){
  let el=document.getElementById('raceHud');
  if(!el){ el=document.createElement('div'); el.id='raceHud'; document.getElementById('hud').appendChild(el); }
  el.classList.toggle('on',!!on);
}
function raceCountShow(t){
  let el=document.getElementById('raceCount');
  if(!el){ el=document.createElement('div'); el.id='raceCount'; document.getElementById('hud').appendChild(el); }
  if(el.textContent!==t){ el.textContent=t; el.classList.toggle('on',!!t); el.classList.remove('pop'); void el.offsetWidth; if(t) el.classList.add('pop'); }
}
function raceHudUpdate(){
  const el=document.getElementById('raceHud'); if(!el) return;
  const T=RACE.T, n=RACE.rivals.length+1, R=RACE.result, best=raceBest();
  const left=Math.max(0,T.fin-RACE.prog);
  let h='<div class="rh-t">🏁 '+T.label+'</div>';
  if(RACE.phase==='done' && R) h+='<div class="rh-big">'+R.pl+'. / '+n+' <span>'+raceFmt(R.t)+'</span></div>'+
    '<div class="rh-r">'+(R.rec? '★ nový rekord' : 'rekord '+raceFmt(R.best))+'</div>'+
    '<div class="rh-r">'+(IS_TOUCH? 'ťukni sem – znova' : '<kbd>Enter</kbd> znova · <kbd>Backspace</kbd> koniec')+'</div>';
  else { h+='<div class="rh-big">'+(RACE.place||n)+'. / '+n+' <span>'+raceFmt(RACE.t)+'</span></div>'+
    '<div class="rh-r">do cieľa <b>'+(left<1000? Math.round(left/10)*10+' m' : (left/1000).toFixed(1).replace('.',',')+' km')+'</b>'+(best? ' · rekord '+raceFmt(best) : '')+'</div>';
    if(RACE.offT>2) h+='<div class="rh-off">↩ Vráť sa na trasu (čiara na mape)</div>';
    if(!IS_TOUCH) h+='<div class="rh-r"><kbd>Backspace</kbd> vzdať</div>'; }
  if(el.dataset.h!==h){ el.innerHTML=h; el.dataset.h=h; }
}
// trasa a súperi na minimape / veľkej mape (kontext už posunutý na auto, mierka s)
function raceMapDraw(g, s, big){
  if(RACE.phase==='off' || !RACE.T) return;
  const P=RACE.T.pts, R=(big? 4000 : 160)/s, i0=Math.max(0,RACE.pi-2), st=big? 3 : 1;
  g.save(); g.lineJoin='round'; g.lineCap='round';
  const path=(from,to)=>{ g.beginPath(); let on=false;
    for(let k=from;k<to;k+=st){ const p=P[k], x=(p.x-car.x)*s, z=(p.z-car.z)*s;
      if(!big && Math.abs(p.x-car.x)>R*1.6 && Math.abs(p.z-car.z)>R*1.6){ on=false; continue; }
      if(on) g.lineTo(x,z); else { g.moveTo(x,z); on=true; } } g.stroke(); };
  g.strokeStyle='rgba(20,20,30,.55)'; g.lineWidth=big? 6 : 5; path(i0,P.length);
  g.strokeStyle='#ffd23f'; g.lineWidth=big? 3 : 2.5; path(i0,P.length);
  const F=P[Math.round(RACE.T.fin/RACE_STEP)];
  g.fillStyle='#fff'; g.strokeStyle='#111'; g.lineWidth=1.5; g.beginPath(); g.arc((F.x-car.x)*s,(F.z-car.z)*s,big? 7 : 5,0,Math.PI*2); g.fill(); g.stroke();
  if(big) for(const C of RACE.rivals){ g.fillStyle=C.paint? '#'+C.paint.color.getHexString() : '#ddd'; g.strokeStyle='#ffd23f'; g.lineWidth=2;
    g.beginPath(); g.arc((C.x-car.x)*s,(C.z-car.z)*s,5,0,Math.PI*2); g.fill(); g.stroke(); }
  g.restore();
}
// klávesy počas pretekov
window.addEventListener('keydown', e=>{
  if(state!=='drive' || e.repeat || (typeof ASK!=='undefined' && ASK.on)) return;
  if(e.code==='Backspace' && RACE.phase!=='off'){ e.preventDefault(); raceStop(RACE.phase==='done'? 'Preteky skončené – voľná jazda' : 'Preteky vzdané – voľná jazda'); }
  if(e.code==='Enter' && RACE.phase==='done'){ e.preventDefault(); raceGo(); }
});
document.addEventListener('click', e=>{ if(e.target && e.target.closest && e.target.closest('#raceHud') && RACE.phase==='done' && state==='drive') raceGo(); });

// --- brána PRETEKY pri Tescu: vojdeš do nej → hra sa spýta, či začať (áno = presun na rošt v Tlmačoch) ---
function raceLobbyBuild(){
  if(RACE.lobby || !WORLD || !WORLD.roadGrid) return RACE.lobby;
  const T=RACE_TRACKS[0], L=T.lobby, y=surfaceH(L.x,L.z,groundH(L.x,L.z)).h, half=5.5, H=5.4;
  const grp=new THREE.Group(); grp.position.set(L.x,y,L.z); grp.rotation.y=-L.h;
  const postM=new THREE.MeshLambertMaterial({ color:0xffd23f }), postG=new THREE.BoxGeometry(.45,H+1,.45);
  for(const sd of [-1,1]){ const m=new THREE.Mesh(postG,postM); m.position.set(0,(H+1)/2,sd*half); grp.add(m); }
  const bm=new THREE.MeshBasicMaterial({ map:raceBannerTex('🏁 PRETEKY','#ffd23f','#111',true), side:THREE.DoubleSide }); bm.userData.glow=true;
  const b=new THREE.Mesh(new THREE.PlaneGeometry(half*2,1.6), bm); b.position.set(0,H,0); b.rotation.y=-Math.PI/2; grp.add(b);
  const sm=new THREE.MeshBasicMaterial({ map:raceBannerTex(T.label,'#14202e','#ffd23f',false), side:THREE.DoubleSide }); sm.userData.glow=true;
  const sub=new THREE.Mesh(new THREE.PlaneGeometry(half*1.6,.8), sm); sub.position.set(0,H-1.25,0); sub.rotation.y=-Math.PI/2; grp.add(sub);
  scene.add(grp);
  RACE.lobby={ grp, T, x:L.x, z:L.z, h:L.h, half };
  return RACE.lobby;
}
// miesto štartu z menu: 30 m pred bránou, čelom k nej
function raceLobbySpawn(){
  const L=RACE_TRACKS[0].lobby;
  return { x:L.x-Math.cos(L.h)*30, z:L.z-Math.sin(L.h)*30, h:L.h };
}
function raceLobbyUpdate(){
  raceBuildPads();
  const Lb=raceLobbyBuild(); if(!Lb) return;
  const busy=RACE.phase==='count' || RACE.phase==='run' || STO.on;
  Lb.grp.visible=!busy;
  if(state!=='drive' || busy || JET.on || (typeof ASK!=='undefined' && ASK.on)) return;
  const dx=car.x-Lb.x, dz=car.z-Lb.z, al=dx*Math.cos(Lb.h)+dz*Math.sin(Lb.h), ac=-dx*Math.sin(Lb.h)+dz*Math.cos(Lb.h);
  const inside=Math.abs(al)<2.2 && Math.abs(ac)<Lb.half-.3;
  if(inside && !RACE.lobbyIn){
    const T=raceTrackBuild(Lb.T); if(!T) return;
    gameAsk('🏁 <b>Preteky '+Lb.T.label+'</b><br>'+(T.L/1000).toFixed(1).replace('.',',')+' km · '+Lb.T.info+' · 3 súperi'+(raceBestOf(Lb.T)? '<br>tvoj rekord '+raceFmt(raceBestOf(Lb.T)) : '')+'<br><br>Chceš začať preteky?',
      ()=>{ RACE.T=Lb.T; raceGo(); showMsg('🏁 Na rošte v Tlmačoch – drž sa žltej čiary na mape!',3500); }, null, true);
  }
  if(inside) RACE.lobbyIn=true;
  else if(Math.hypot(dx,dz)>12) RACE.lobbyIn=false;   // znova sa spýta až po odjazde od brány
}
function raceBestOf(T){ try{ const v=parseFloat(localStorage.getItem('levice-race-'+T.key)); return isFinite(v)? v : 0; }catch(e){ return 0; } }

// --- policajná hliadka s radarom počas pretekov: stojí na krajnici čelom proti pretekárom; prejdeš okolo
// (do 35 m) rýchlejšie ako trap.kmh → rozbehne sa za tebou ako prvá jednotka naháňačky (police-units.js)
function raceTrapKit(){
  if(RACE.trapKit) return RACE.trapKit;
  const K=CAR_MODELS.police && CAR_MODELS.police.kit; if(!K) return null;
  const g=K.group.clone(true), A=[], B=[]; K.group.traverse(o=>A.push(o)); g.traverse(o=>B.push(o));
  for(const o of B.filter(o=>o.isSprite)) o.parent.remove(o);            // žiara majáka pôvodného modelu
  g.visible=false; scene.add(g);
  dmgRepair(g); RACE.trapKit={ group:g }; return RACE.trapKit;
}
function raceTrapsSetup(T){
  RACE.traps=[];
  for(const D of T.traps||[]){
    const P=project(D.lat,D.lon), pts=T.pts; let bi=0, bd=1e18;
    pts.forEach((p,i)=>{ const d=(p.x-P.x)**2+(p.z-P.z)**2; if(d<bd){ bd=d; bi=i; } });
    let Q=pts[bi], x, z;
    if(D.pad){ x=0; z=0; for(const [dx,dz] of D.pad){ x+=P.x+dx; z+=P.z+dz; } x/=D.pad.length; z/=D.pad.length;   // stred placu
      const nr=nearestRoad(x,z), need=nr? (nr.seg.hw||3)+1.5 : 0;                // nie na jazdnom pruhu: odsunúť od osi cesty
      if(nr && nr.d<need){ const ux=(x-nr.x)/(nr.d||1), uz=(z-nr.z)/(nr.d||1); x=nr.x+ux*need; z=nr.z+uz*need; } }
    else { Q=pts[Math.max(0,bi-Math.round(25/RACE_STEP))];                    // bez placu: krajnica 25 m pred bodom
      const side=((P.x-pts[bi].x)*pts[bi].nx+(P.z-pts[bi].z)*pts[bi].nz)<-1? -1 : 1;   // na tú stranu cesty, kde je bod
      x=Q.x+Q.nx*side*(Q.hw+1.8); z=Q.z+Q.nz*side*(Q.hw+1.8); }
    const h=Q.h+Math.PI;                                                     // čelom proti smeru pretekov
    RACE.traps.push({ x, z, h, y:D.padY!==undefined? D.padY : surfaceH(x,z,Q.y).h, kmh:D.kmh||90, done:false });
  }
  const K=raceTrapKit(), t=RACE.traps[0];
  if(K && t){ K.group.position.set(t.x,t.y,t.z); K.group.rotation.set(0,Math.PI/2-t.h,0); K.group.visible=true; }
}
function raceTrapsHide(){ if(RACE.trapKit) RACE.trapKit.group.visible=false; RACE.traps=[]; }
function raceTrapsUpdate(dt){
  const K=RACE.trapKit; if(!K || !RACE.traps) return;
  for(const t of RACE.traps){ if(t.done) continue;
    const d=Math.hypot(car.x-t.x,car.z-t.z);
    if(state==='drive' && d<3.3 && d>1e-3){ const nx=(car.x-t.x)/d, nz=(car.z-t.z)/d; car.x=t.x+nx*3.3; car.z=t.z+nz*3.3;   // dá sa do nej naraziť
      const vn=car.vx*nx+car.vz*nz; if(vn<0){ car.vx-=vn*1.5*nx; car.vz-=vn*1.5*nz; if(-vn>3) thud(Math.min(1,-vn/15)); } }
    const kmh=Math.hypot(car.vx,car.vz)*3.6;
    if(RACE.phase==='run' && state==='drive' && !JET.on && d<35 && kmh>t.kmh){ t.done=true; raceTrapTrigger(t, kmh); }
  }
}
function raceTrapTrigger(t, kmh){
  if(RACE.trapKit) RACE.trapKit.group.visible=false;
  if(POLICE.on){ showMsg('📸 Radar: '+Math.round(kmh)+' km/h',2000); return; }
  startPolice();
  const U=POLICE.units[0]; if(U){                                         // prvá hliadka vyráža priamo z miesta radaru
    Object.assign(U,{ x:t.x, z:t.z, y:t.y, h:t.h, v:4, stuckT:0, revT:0 }); U.path=planPolice(U); U.pi=0;
    U.K.group.position.set(U.x,U.y,U.z); U.K.group.rotation.set(0,Math.PI/2-U.h,0); }
  showMsg('📸🚨 Radar: '+Math.round(kmh)+' km/h pri hliadke na Tureckom rade – polícia ťa naháňa!',4000);
}
// asfaltový plac pri hliadke: doska vo výške cesty (na skutočnosti leží na priepuste potoka – v hre je potok otvorený,
// textúra terénu by plac prekreslila vodou), so stenami dolu k terénu; postaví sa raz, keď je svet hotový (stojí stále)
function raceBuildPads(){
  if(RACE.padsBuilt || !WORLD || !WORLD.roadGrid || !WORLD.bridgeGrid) return; RACE.padsBuilt=true;
  const mat=new THREE.MeshLambertMaterial({ color:0x6a6b6e });
  for(const T of RACE_TRACKS) for(const D of T.traps||[]){ if(!D.pad) continue;
    const P=project(D.lat,D.lon), pts=D.pad.map(([dx,dz])=>({ x:P.x+dx, z:P.z+dz }));
    let y=-1e9, gMin=1e9;
    for(const q of pts){ const nr=nearestRoad(q.x,q.z), ry=nr? surfaceH(nr.x,nr.z,groundH(nr.x,nr.z)+12).h : groundH(q.x,q.z);   // výška okraja cesty (aj mostovka)
      y=Math.max(y,ry); gMin=Math.min(gMin,groundH(q.x,q.z)); }
    const d=Math.max(.3,y-gMin+.5), sh=new THREE.Shape(pts.map(q=>new THREE.Vector2(q.x,-q.z)));
    const geo=new THREE.ExtrudeGeometry(sh,{ depth:d, bevelEnabled:false }); geo.rotateX(-Math.PI/2);
    const m=new THREE.Mesh(geo,mat); m.position.y=y+.03-d; m.receiveShadow=true; m.userData.noBatch=true; scene.add(m);
    D.padY=y+.03;
    let cx=0, cz=0; for(const q of pts){ cx+=q.x; cz+=q.z; } cx/=pts.length; cz/=pts.length;
    SURF_PADS.push({ pts, y:D.padY, cx, cz, x0:Math.min(...pts.map(q=>q.x)), x1:Math.max(...pts.map(q=>q.x)), z0:Math.min(...pts.map(q=>q.z)), z1:Math.max(...pts.map(q=>q.z)) });   // jazdná plocha (bridges.js)
  }
}
