'use strict';
// Levice 3D – poškodenie medzi hráčmi v online voľnej jazde (mpd*): zásahy, zničenie, zameranie z lietadla, výstrahy a klamné ciele
/* Zásah vyhodnotí strelec podľa toho, čo vidí, a pošle zasiahnutému silu; výdrž si odpočíta zasiahnutý (pancier pozná len on) a zničenie oznámi všetkým.
   Hráč je preto medzi cieľmi zbraní (ARMS.targets), v zozname cieľov rakiet MiGu (jet-lock.js) aj kanóna (missions.js).
   Položka ide medzi položkami premávky, server ju len prepustí a staršia verzia hry ju nepozná (nedá sa v nej nikoho zničiť ani byť zničený):
   [id, 1, 8, x, z, komu (0 = všetkým), druh, hodnota] · druh: 1 zásah (sila ako pri strelách, 1 = pištoľ), 2 zameral som ťa, 3 letí na teba raketa (vzdialenosť), 4 som zničený (hodnota = kto ma dostal), 5 vypúšťam klamné ciele, 6 som späť po zničení, 7–12 zbúrané budovy, policajné stíhačky, policajti a vojaci (mp-ruins.js) */
const MPD={ q:[], live:[], add:new Map(), seen:new Map(), seq:0, safe:0, key:'', liveT:0, lockT:-1e9, lockSay:-1e9, misT:-1e9, misSay:-1e9, hitSay:0 };
const MPD_ID=7e11, MPD_KEEP=500, MPD_SAFE=5000, MPD_CAR=6.5, MPD_FOOT=22, MPD_JET=2.2;      // sila 1 uberie autu 6,5 %, postave 22 %; MPD_JET = pancier lietadla. Všetko je odhad kvôli hrateľnosti
const _mdP=new THREE.Vector3();

/* ---------- ostatní hráči ako ciele ---------- */
function mpdTarget(R){
  const T=R.tg={ R, x:0, y:0, z:0, h:0, hl:1, hw:1, ht:1, side:'enemy', mk:'gnd', name:R.name, v:new THREE.Vector3(), veh:false, off:true, key:'', hit:dmg=>mpdHit(R,dmg) }; return T;
}
function mpdShape(T, key){
  T.key=key; const M=CAR_MODELS[key], K=M && M.kit, air=MP_AIR.has(key); T.veh=key[0]!=='@'; T.mk=air? 'air' : 'gnd'; T.dy=0;
  if(!T.veh){ T.hl=T.hw=.36; T.ht=1.85; } else if(key==='mig' || key==='l39'){ const l=key==='l39'; T.hl=l? 6 : 8; T.hw=l? 4 : 5; T.ht=3.6; T.dy=-1.6; }
  else{ T.hl=K? K.hl : 2.2; T.hw=K? K.hw : .9; T.ht=key==='mi8'? 4.6 : M && M.ht||1.6; if(M && M.wbd){ T.hl=4; T.hw=4.4; T.ht=2.6; T.dy=-1; } }
}
// volá mpUpdate po posunutí ostatných hráčov
function mpdUpdate(dt, now){
  if(arrestBusy) MPD.safe=now+MPD_SAFE;      // ochrana plynie až od návratu z nemocnice alebo od polície
  const k=mpVehKey(); if(k!==MPD.key){ if(MPD.key){ VHP.hp=100; vehHpHud(); } MPD.key=k; }      // iné vozidlo má plnú výdrž
  for(const R of MP.P.values()){
    const T=R.tg||mpdTarget(R), key=R.pn && R.pn[1]; ARMS.targets.add(T); T.off=!R.has || !key || R.pause || R.gone || key==='vlak' || now-(R.deadT||-1e9)<3000; if(T.off) continue;
    if(T.key!==key) mpdShape(T,key); T.x=R.x; T.y=R.y+T.dy; T.z=R.z; T.h=R.h; T.v.set(R.vx||0,R.vy||0,R.vz||0); }
  if(now-MPD.liveT>250){ MPD.liveT=now; MPD.live.length=0;      // priebežné výstrahy pre toho, koho mám zameraného
    const L=JET_LOCK; if(JET.on && L.locked && L.T && L.T.kind==='mp') mpdLive(2,L.T.o.R,1);
    if(JET.on) for(const M of JET_MIS.list) if(M.on && M.tgt && M.tgt.kind==='mp') mpdLive(3,M.tgt.o.R,Math.round(M.pos.distanceTo(jetLockPos(M.tgt,_mdP)||M.pos))); }
}
function mpdFree(R){ if(R.tg){ R.tg.off=true; ARMS.targets.delete(R.tg); R.tg=null; } MPD.add.delete(R.id); }
function mpdReset(){ MPD.q.length=0; MPD.live.length=0; MPD.add.clear(); MPD.seen.clear(); MPD.lockT=MPD.misT=-1e9; MPD.safe=performance.now()+MPD_SAFE; }

/* ---------- moje zásahy ---------- */
function mpdHit(R, dmg){
  if(!MP.ok || !(dmg>0)) return; MPD.add.set(R.id,Math.min(400,(MPD.add.get(R.id)||0)+dmg)); const now=performance.now();
  if(JET.on && now-MPD.hitSay>900){ MPD.hitSay=now; showMsg('Zásah – '+R.name,800); }
}
function mpdItem(kind, to, val){ return [MPD_ID+MP.id*1e4+(MPD.seq=(MPD.seq+1)%1e4),1,8,Math.round(car.x),Math.round(car.z),to,kind,Math.round(val*100)/100]; }
function mpdSay(kind, to, val){ if(MP.ok) MPD.q.push({ t:performance.now(), q:mpdItem(kind,to,val) }); }
function mpdLive(kind, R, val){ if(MPD.live.length<4) MPD.live.push(mpdItem(kind,R.id,val)); }
// volá mpnItems pri každom odosielaní; zásahy od posledného odoslania sa sčítajú a pol sekundy opakujú, server posiela ďalej len poslednú správu
function mpdItems(out, now){
  for(const [id,d] of MPD.add) mpdSay(1,id,d); MPD.add.clear();
  MPD.q=MPD.q.filter(k=>now-k.t<MPD_KEEP).slice(-16); for(const k of MPD.q) out.push(k.q); for(const q of MPD.live) out.push(q);
}
// raketa MiGu: výbuch pri hráčovi (volá jetWreckNear)
function mpdWreckNear(x, y, z){
  if(!MP.ok) return false; let w=false; for(const R of MP.P.values()){ const T=R.tg; if(!T || T.off) continue; const air=T.mk==='air', r=air? 13 : 6, d=Math.max(0,Math.hypot(T.x-x,T.y+T.ht/2-y,T.z-z)-T.hl*.7); if(d<r){ mpdHit(R,140*(1-.7*d/r)); w=true; } } return w;
}
function mpdAirNear(p, r){ if(MP.ok) for(const R of MP.P.values()){ const T=R.tg; if(T && !T.off && T.mk==='air' && Math.hypot(T.x-p.x,T.y+T.ht/2-p.y,T.z-p.z)<r) return true; } return false; }      // blízky zapaľovač
function mpdLockTargets(L){ if(MP.ok) for(const R of MP.P.values()) if(R.tg && !R.tg.off && R.tg.key[0]!=='@') L.push({ kind:'mp', o:R.tg }); }      // na človeka sa raketa nezameria
function mpdGunBoxes(L){ if(MP.ok) for(const R of MP.P.values()){ const T=R.tg; if(T && !T.off) L.push({ x:T.x, y:T.y, z:T.z, h:T.h, hl:T.hl, hw:T.hw, ht:T.ht, mp:T }); } }
// lietadlo alebo vozidlo hráča tesne pri zameriavači BVP a vrtuľníka (volá armsAimPoint)
function mpdAim(O, D, max){
  let b=null, bm=1e9; if(MP.ok) for(const R of MP.P.values()){ const T=R.tg; if(!T || T.off) continue; const dx=T.x-O.x, dy=T.y+T.ht/2-O.y, dz=T.z-O.z, s=dx*D.x+dy*D.y+dz*D.z; if(s<8 || s>max+T.hl+2) continue; const m=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-s*s)); if(m<T.hl*.5+1+s*.03 && m<bm){ bm=m; b=T; b.s=s; } } return b;
}

/* ---------- zásahy od ostatných ---------- */
// volá mpnRecv
function mpdRecv(R, q, s){
  if(q.length<8 || q.some(v=>typeof v!=='number') || MPD.seen.has(q[0]) || q[5] && q[5]!==MP.id) return; const now=performance.now(); for(const [g,t] of MPD.seen) if(now-t>5000) MPD.seen.delete(g); else break; MPD.seen.set(q[0],now);
  const kind=q[6], v=q[7];
  if(kind===1 && q[5]) mpdHurt(R,Math.max(0,Math.min(400,v)),now);
  else if(kind===2 && q[5]){ MPD.lockT=now; if(!JET.on && state==='drive' && now-MPD.lockSay>6000){ MPD.lockSay=now; showMsg(R.name+' ťa má zameraného',1600); } }
  else if(kind===3 && q[5]){ MPD.misT=now; if(!JET.on && state==='drive' && now-MPD.misSay>5000){ MPD.misSay=now; showMsg('Letí na teba raketa',1600); jetWarnTone([1700,1700,1700],.07,.06); } }
  else if(kind===4){ R.deadT=now; if(R.g && R.g.visible) footBoomFx(_mdP.set(R.x,R.y+1,R.z),1); mpdRemoteWreck(R); for(const M of JET_MIS.list) if(M.on && M.tgt && M.tgt.kind==='mp' && M.tgt.o.R===R) M.tgt=null;
    const K=MP.P.get(v); if(state==='drive') showMsg(v===MP.id? 'Dostal si hráča '+R.name : K? K.name+' → '+R.name : R.name+' je mimo hry',2200); }
  else if(kind===5) mpdDecoy(R);
  else if(kind===6) R.deadP=null;
  else if(kind>=7) mprRecv(R,q,s,now);
}
// meno ide aj do obrazovky po zastrelení, ktorá je v HTML – preto bez značiek
function mpdHurt(R, dmg, now){
  if(state!=='drive' || now<MPD.safe || dmg<=0) return; const who='hráč „'+R.name.replace(/[<>&"'`]/g,'')+'“'; look.shake=Math.max(look.shake||0,.2);
  if(FOOT.on){ if(FOOT.dead) return; const d=dmg*MPD_FOOT; if(FOOT.hp-d<=0) mpdDown(R,now); footHurt(d,who); return; }
  if(JET.on){ if(JET.crashT>0 || (typeof BOOM!=='undefined' && BOOM.on)) return; VHP.hp-=dmg*MPD_CAR/MPD_JET; VHP.t=0; vehHpHud(); armsFlash(JET.pos.x,JET.pos.y,JET.pos.z,2,.08);
    if(VHP.hp<=0){ mpdDown(R,now+3500); VHP.hp=100; vehHpHud(); const m='Zostrelil ťa '+who; if(JET.type==='l39') l39Crash(m); else jetCrash(m); } return; }
  const d=dmg*MPD_CAR/(CAR.phys && CAR.phys.armor||1); if(VHP.hp-d<=0){ mpdDown(R,now); mpdDie(who); } else vehHurt(d,who);
}
// zničené vozidlo s hráčom vnútri: výbuch a horiaci vrak, potom nemocnica ako po zastrelení pešo (footDie) a výbuchu benzínky (fuelExplode)
async function mpdDie(who){
  if(arrestBusy) return; arrestBusy=true; hornOff(); if(RACE.phase!=='off') raceStop('');      // skôr než state='arrest', inak by preteky hlásili zatknutie
  state='arrest'; car.vx=car.vz=0; keys.ArrowUp=keys.KeyW=false; TOUCH.up=TOUCH.down=false; TOUCH.steer=0; VHP.hp=100; vehHpHud(); if(BMX.s) BMX.s=0;
  footBoomFx(new THREE.Vector3(car.x,car.y+1,car.z),carKey==='mi8'? 1.6 : 1.2); look.shake=1; showMsg('Vozidlo ti zničil '+who,2400);
  const G=carGroup, X=CAR.extra||[]; let W=null; if(!MP_AIR.has(mpVehKey()) && carKey!=='bmx'){ (CAR.mesh||updateCarMesh)(.016); W=rescueWreck([G,...X],{ x:car.x, z:car.z, y:car.y, h:car.h, hl:CAR_HL, hw:CAR_HW },1); if(W) W.burn=.6; }
  G.visible=false; for(const o of X) o.visible=false;
  const burn=setInterval(()=>{ if(W && RESCUE.wrecks.includes(W)) rescueWreckStep(W,.033); },33);      // updateRescue mimo jazdy vraky nehýbe
  await new Promise(r=>setTimeout(r,2600)); clearInterval(burn); stopPolice();
  await arrestScene('dead','Zahynul si','Vozidlo ti zničil '+who+'.<br>Záchranka ťa odviezla do nemocnice…',3200);
  G.visible=true; for(const o of X) o.visible=true; footMenuReset(); phantomHospitalRelease(); if(CAR.reset) CAR.reset();      // ukradnuté auto zhorelo – späť vlastné; vrtuľník stojí na heliporte nemocnice, nie na ceste
  await arrestScene('s3','Nemocnica Levice','Prebral si sa v <b>nemocnici</b> – lekári ťa zošili.<br>Vozidlo máš opravené, počítadlo obetí je vynulované.',3800);
  document.getElementById('arrest').className=''; state='drive'; arrestBusy=false; mpdSay(6,0,1); showMsg('Jazdíme ďalej – od nemocnice',2500);
}
// zničené vozidlo iného hráča: ostane po ňom horiaci vrak, jeho model sa skryje, kým sa hráč nepreberie inde (volá mpRemote)
function mpdGone(R, now, v){ return R.gone=!!R.deadP && now-R.deadT<15000 && R.key===R.deadP.key && Math.abs(v)<1 && Math.hypot(R.x-R.deadP.x,R.z-R.deadP.z)<6; }
function mpdRemoteWreck(R){
  R.deadP=null; const T=R.tg; if(!R.g || !R.key || R.key[0]==='@' || R.key==='mig' || R.key==='l39' || R.key==='vlak') return; R.deadP={ key:R.key, x:R.x, z:R.z };
  if(!T || R.air || R.key==='bmx' || !R.g.visible) return; const W=rescueWreck(R.ex? [R.g,R.ex] : [R.g],{ x:R.x, z:R.z, y:R.y, h:R.h, hl:T.hl, hw:T.hw },1); if(W) W.burn=.6;
}
function mpdDown(R, now){ MPD.safe=now+MPD_SAFE; mpdSay(4,0,R.id); }      // po zničení je hráč chvíľu nezraniteľný, aby ho nikto nestrieľal na mieste návratu
// výstrahy v kabíne (volá jetWarnings)
function mpdWarn(W){ if(!MP.ok) return; const now=performance.now(); if(now-MPD.misT<700) W.missile=true; else if(now-MPD.lockT<700) W.radar=true; }

/* ---------- klamné ciele ---------- */
function mpdSalvo(){ mpdSay(5,0,1); }      // volá samFlareSalvo
// hráč vypustil svetlice: vidno ich a moja raketa sa nimi dá odlákať s polovičnou šancou
function mpdDecoy(R){
  if(!R.has || Math.hypot(R.x-camera.position.x,R.z-camera.position.z)>9000) return; let F0=null;
  for(const s of [-1,1]){ let F=MIS.flares.find(f=>!f.on); if(!F){ if(MIS.flares.length>=24) break; F=samFlareObj(); MIS.flares.push(F); } F.on=true; F.t=0; F.emit=0; F.g.visible=true; F.pos.set(R.x,R.y,R.z); F.vel.set((R.vx||0)-Math.sin(R.h)*s*14,(R.vy||0)+8,(R.vz||0)+Math.cos(R.h)*s*14); F0=F0||F; }
  if(F0) for(const M of JET_MIS.list) if(M.on && M.t>.3 && M.tgt && M.tgt.kind==='mp' && M.tgt.o.R===R && Math.random()<.5){ M.tgt={ kind:'flare', o:F0 }; showMsg('Raketa išla po svetlici',1400); }
}
