'use strict';
// Levice 3D – policajné hliadky: vznik, jazda, siréna, prepustenie pri kostole
// hráč na ceste pri Kostole sv. Michala, za ním odstavená policajná Felicia s majákom
function releaseAtChurch(){
  hits=0; POLICE.next=5; document.getElementById('hits').textContent='0';
  // slepý koniec ulice Sv. Michala (obratisko pri stanici, pod kostolom); auto otočené von z obratiska
  let ex, ez, h;
  const ch=(WORLD.buildings||[]).find(b=>/Michala/.test(b.name||'')), ref=ch? {x:ch.cx,z:ch.cz} : project(48.21880,18.60490);
  let bd=1e9;
  for(const r of WORLD.roads){ if(r.name!=='Sv. Michala') continue;
    for(const k of [0, r.pts.length-1]){ const e=r.pts[k], q=r.pts[k? k-1 : 1], d=Math.hypot(e.x-ref.x,e.z-ref.z);
      if(d<bd){ bd=d; ex=e.x; ez=e.z; h=Math.atan2(q.z-e.z,q.x-e.x); } } }
  if(ex===undefined){ ex=345.8; ez=-315.1; h=-2.42; }
  const sx=ex+Math.cos(h)*8, sz=ez+Math.sin(h)*8;
  placeCar(sx, sz, h); car.y=surfaceH(car.x,car.z,groundH(car.x,car.z)).h;
  look.yaw=0; look.pitch=0;
  const K=policeKit(), P=POLICE; if(!K) return;
  let px=ex+Math.cos(h)*.5, pz=ez+Math.sin(h)*.5;                      // polícia v obratisku za tebou
  Object.assign(P,{ x:px, z:pz, h, parkT:40 }); P.y=surfaceH(P.x,P.z,groundH(P.x,P.z)).h; policeGlow(K);
  K.group.visible=true; K.group.position.set(P.x,P.y,P.z); K.group.rotation.set(0,Math.PI/2-P.h,0);
}
// odstavená polícia: bliká, dá sa do nej naraziť; zmizne po čase alebo keď odídeš ďaleko
function updateParkedPolice(dt, K){
  const P=POLICE; P.parkT-=dt;
  const d=Math.hypot(car.x-P.x,car.z-P.z);
  if(P.parkT<=0 || d>250){ P.parkT=0; K.group.visible=false; return; }
  if(state==='drive' && d<3.3 && d>1e-3 && Math.abs(car.y-P.y)<2.5){ const nx=(car.x-P.x)/d, nz=(car.z-P.z)/d; car.x=P.x+nx*3.3; car.z=P.z+nz*3.3;
    const vn=car.vx*nx+car.vz*nz; if(vn<0){ const bk=physBounce(1.5); car.vx-=vn*bk*nx; car.vz-=vn*bk*nz; if(-vn>3) thud(Math.min(1,-vn/15)); } }
  policeBeacons(K);
}
function policeKit(){ const M=CAR_MODELS.police; return M&&M.kit; }
// model pre i-tu jednotku: 0 = pôvodný, ďalšie = kópie (spoločné geometrie a materiály, vlastné kolesá a žiara)
function policeUnitKit(i){
  const K=policeKit(); if(!K || i===0) return K;
  if(!POLICE.pool[i]){
    const g=K.group.clone(true), A=[], B=[]; K.group.traverse(o=>A.push(o)); g.traverse(o=>B.push(o));
    const map=new Map(A.map((o,k)=>[o,B[k]]));
    for(const o of B.filter(o=>o.isSprite)) o.parent.remove(o);            // žiara pôvodného modelu sa nekopíruje
    g.visible=false; scene.add(g);
    POLICE.pool[i]={ ...K, group:g, wheels:K.wheels.map(w=>map.get(w)), steer:K.steer.map(w=>map.get(w)), glow:null };
  }
  return POLICE.pool[i];
}
function policeGlow(K){   // žiara majáka (aditívne sprity nad svetlami)
  if(K.glow) return;
  if(!policeGlow.tex){ const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,80,80,1)'); gr.addColorStop(.35,'rgba(255,20,20,.55)'); gr.addColorStop(1,'rgba(255,0,0,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64);
    policeGlow.tex=new THREE.CanvasTexture(cv); }
  K.glow=[.26,-.26].map(x=>{ const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:policeGlow.tex, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true }));
    sp.scale.set(1.6,1.6,1); sp.position.set(x,1.57,-.05); K.group.add(sp); return sp; });
}
// nová jednotka na ceste 250–450 m (prvá 150–300 m) od hráča z ľubovoľného smeru (aj spredu a zboku), len kde ju hráč nevidí
// (za budovou, inak ďaleko v hmle); najradšej zo smeru, odkiaľ ešte žiadna hliadka nejde, a ďalej od ostatných
function spawnPoliceUnit(kit){      // kit: vlastný model (BVP, wanted.js)
  const P=POLICE; let i=0; while(P.units.concat(P.left).some(U=>U.K===policeUnitKit(i))) i++;   // voľný model (hliadku zo stredu zoznamu mohol hráč zničiť – onfoot.js)
  const K=kit||policeUnitKit(i); if(!K) return null;
  const G=ROADG, fx=Math.cos(car.h), fz=Math.sin(car.h); let best=-1, bs=-1e9;
  const dirs=P.units.map(U=>Math.atan2(U.z-car.z,U.x-car.x)), r0= i? 250 : 150, r1= i? 450 : 300, rFog= i? 380 : 260;   // prvá bližšie (nech naháňačka hneď neskončí útekom)
  for(let n=0;n<G.X.length;n+=2){ const dx=G.X[n]-car.x, dz=G.Z[n]-car.z, d=Math.hypot(dx,dz); if(d<r0||d>r1||!G.adj[n].length) continue;
    const hidden=losBlocked(car.x,car.z,G.X[n],G.Z[n]); if(!hidden && d<rFog) continue;            // na dohľad len ďaleko v hmle
    let near=1e9; for(const U of P.units) near=Math.min(near, Math.hypot(G.X[n]-U.x,G.Z[n]-U.z));
    const a=Math.atan2(dz,dx); let gap=Math.PI; for(const q of dirs){ const da=Math.abs(Math.atan2(Math.sin(a-q),Math.cos(a-q))); gap=Math.min(gap,da); }
    const sc=Math.random()*1.2 + gap/Math.PI*1.5 + Math.min(near,150)/100 + (hidden? .5 : 0); if(sc>bs){ bs=sc; best=n; } }
  if(best<0){ for(let n=0;n<G.X.length;n++){ const dx=G.X[n]-car.x, dz=G.Z[n]-car.z, d=Math.hypot(dx,dz); if(d<110||d>200||!G.adj[n].length) continue;   // náhradne: 110–200 m za hráčom
    const sc=-(dx*fx+dz*fz)/d+Math.random()*.6; if(sc>bs){ bs=sc; best=n; } } }
  if(best<0) best=nearestNode(car.x-fx*150, car.z-fz*150);
  dmgRepair(K.group);
  const U={ K, x:G.X[best], z:G.Z[best], y:0, h:0, v:8, steer:0, path:null, pi:0, replanT:Math.random()*.6, stuckT:0, revT:0 };
  U.h=Math.atan2(car.z-U.z, car.x-U.x); U.y=roadTopH(U.x,U.z);
  U.path=planPolice(U); U.pi=0; if(U.path && U.path.length>2){ const q=U.path[2]; U.h=Math.atan2(q.z-U.z,q.x-U.x); }
  policeGlow(K); K.group.visible=true; K.group.position.set(U.x,U.y,U.z); K.group.rotation.set(0,Math.PI/2-U.h,0);
  P.units.push(U); return U;
}
function hidePoliceUnits(){ copsClear(); for(const U of POLICE.units) U.K.group.visible=false; POLICE.units=[]; }
// opt.phantom: náraz do Rolls-Royce Phantom – hneď 5 hliadok (limit 5 namiesto 3) a vrtuľník
function startPolice(opt){
  const K=policeKit(); if(!K || !WORLD) return;
  trackPrep(ARREST_MUSIC);                 // hudbu zatknutia dekóduj vopred, nech hrá hneď
  if(!ROADG) buildRoadGraph();
  const P=POLICE, ph=!!(opt && opt.phantom); hidePoliceUnits(); K.group.visible=false;
  Object.assign(P,{ on:true, parkT:0, addT:0, caughtT:0, lostT:0, met:0, start:hits, phantom:ph, MAX:ph? 5 : opt&&opt.max||3, hide:opt&&opt.hide||0, noGun:!!(opt&&opt.noGun), lines:opt&&opt.lines||null, bust:opt&&opt.bust||'', crime:opt&&opt.crime||'', caught:opt&&opt.caught||null, seeR:opt&&opt.see||120, vk:opt&&opt.v||1, seen:true, got:false, noT:0, seeT:0, hidT:0, last:null });
  wantStart(opt); if(!STO.on && !ph) P.MAX=WANT.s>1? 3 : 1;   // hviezdičky (wanted.js)
  spawnPoliceUnit();
  if(ph){ for(let i=1;i<5;i++) spawnPoliceUnit(); spawnHelicopter(); }
  sirenStart(); chaseMusic(true);
  showMsg(ph? '„Ty vieš kto je môj otec???“' : opt&&opt.txt? ''+opt.txt : opt&&opt.why? opt.why+' – polícia ťa naháňa. Ujdi jej' : hits>=POLICE.next? hitsWhy()+' – polícia ťa naháňa. Ujdi jej' : 'Polícia ťa naháňa. Ujdi jej', 3600);
}
function stopPolice(){
  const P=POLICE; P.on=false; P.hide=0; P.vk=1; P.yard=false; P.noGun=false; P.lines=null; P.caught=null; P.phantom=false; P.MAX=3; hidePoliceUnits(); sirenStop(); chaseMusic(false); removeHelicopter();
  document.getElementById('chase').classList.remove('on');
}
// dvojtónová siréna, hlasitosť a smer podľa polohy
function sirenStart(){
  if(!audio.ctx || POLICE.siren) return;
  const c=audio.ctx, o=c.createOscillator(), f=c.createBiquadFilter(), g=c.createGain(), pn=c.createStereoPanner? c.createStereoPanner() : null;
  o.type='sawtooth'; o.frequency.value=440; f.type='lowpass'; f.frequency.value=1500; g.gain.value=0;
  o.connect(f); f.connect(g); if(pn){ g.connect(pn); pn.connect(audio.master); } else g.connect(audio.master); o.start();
  POLICE.siren={ o, g, pn, t:0, hi:false };
}
function sirenStop(){ const S=POLICE.siren; if(!S) return; POLICE.siren=null; const t=audio.ctx.currentTime; S.g.gain.setTargetAtTime(0,t,.1); S.o.stop(t+.6); }
function updatePolice(dt, live){
  const P=POLICE, K0=policeKit(); if(!K0) return;
  if(!P.on){ if(P.parkT>0) updateParkedPolice(dt, K0); return; }
  const psp=Math.hypot(car.vx,car.vz);
  // každých 20 s ďalšie auto (najviac 3)
  if(live && P.units.filter(U=>!U.bvp).length<P.MAX){ P.addT+=dt;
    if(P.addT>=P.EVERY){ P.addT=0; if(spawnPoliceUnit()) showMsg('Ďalšia policajná hliadka', 2200); } }
  updateCops(dt, live);                                   // policajti pešo (police-cops.js)
  // bicykel mimo ciest (dvory, park): autá ostanú na najbližšej ulici; mimo misií prídu, len keď jazdec zastane
  P.yardT=(P.yardT||0)-dt; if(P.yardT<=0){ P.yardT=.25; let y=false; if(CAR.light && !FOOT.on && (P.hide || psp>2.2)){ const R=nearestRoad(car.x,car.z); y=!R || R.d>(R.seg.hw||3)+6; } if(y!==P.yard) for(const U of P.units) U.replanT=0; P.yard=y; }
  let near=null, dist=1e9;
  for(const U of P.units){
    const dx=car.x-U.x, dz=car.z-U.z, d=Math.hypot(dx,dz); if(d<dist){ dist=d; near=U; }
    if(live && !copUnitHold(U, dt, d)) driveUnit(U, dt, d, psp);   // pri hráčovi pešo zastaví a policajti vystúpia
    // model: poloha, natočenie, kolesá, maják
    const K=U.K; U.y=surfaceH(U.x,U.z,U.y).h;
    K.group.position.set(U.x,U.y,U.z); K.group.rotation.set(0,Math.PI/2-U.h,0);
    const spin=U.v/(K.wr||.32)*dt; for(const w of K.wheels) w.rotation.x+=spin; for(const s of K.steer) s.rotation.y=-U.steer;
    policeBeacons(K);
  }
  if(!near){ if(P.siren) P.siren.g.gain.setTargetAtTime(0,audio.ctx.currentTime,.1); document.getElementById('chase').textContent='Polícia – ďalšia hliadka je na ceste'; return; }   // všetky vyradené
  if(live){
    // autá sa navzájom odtláčajú (nezlepia sa do jedného)
    for(let a=0;a<P.units.length;a++) for(let b=a+1;b<P.units.length;b++){ const A=P.units[a], B=P.units[b], d=Math.hypot(B.x-A.x,B.z-A.z);
      if(d<3.6 && d>1e-3){ const nx=(B.x-A.x)/d, nz=(B.z-A.z)/d, push=(3.6-d)/2; A.x-=nx*push; A.z-=nz*push; B.x+=nx*push; B.z+=nz*push;
        // brzdí len to, ktoré je vzadu – keď brzdili obe, dvojica sa po spoločnej trase vliekla 10 km/h
        const fa=nx*Math.cos(A.h)+nz*Math.sin(A.h), fb=-nx*Math.cos(B.h)-nz*Math.sin(B.h); if(fa>.25) A.v*=.9; if(fb>.25 || fa<=.25 && fb>-.25) B.v*=.9; } }
    // zatknutie / útek (podľa najbližšieho auta)
    // pešo sa nezatýka (strieľajú policajti); zatknutie len keď hráč stojí alebo sa plazí (do ~20 km/h, na bicykli do 8 km/h) pri hliadke – za jazdy sa nedá (kto ide, môže ujsť)
    if(dist<=8 && !P.yard && !safeHidden() && psp<(CAR.light? 2.2 : 5.5) && !FOOT.on && !carAloft()){ P.caughtT+=dt; if(P.caughtT>3){ arrestSequence(); return; } }
    else P.caughtT=Math.max(0,P.caughtT-dt*1.5);
    // útek: autá ďalej ako 350 m počas 5 s; keď letí vrtuľník, musí byť aj on ďalej ako 1 000 m (inak ťa stále vidí)
    const heliSees=HELI.on && (HELI.dist===undefined || HELI.dist<=1000);
    // prvá hliadka sa objaví aj 300 m ďaleko: kým hráča nedobehne na 130 m, útek sa prvých 25 s neráta (inak sa naháňačka skončila skôr, než začala)
    if(P.met<25) P.met= dist<130? 99 : P.met+dt; if(dist>350 && !heliSees && P.met>=25) P.lostT+=dt; else P.lostT=0;
    if(P.lostT>5 || (dist>1000 && !heliSees && P.met>=25) || (P.hide && policeSight(dt))){ P.next=hits+5; stopPolice(); showMsg('Ušiel si polícii'+(STO.on? '' : ' Ďalšia naháňačka po '+P.next+' obetiach.'), 3500); return; }
  }
  const el=document.getElementById('chase'), n=P.units.length; el.classList.add('on');
  el.textContent= P.caughtT>.3? 'Stoj, polícia ťa má – '+Math.max(0,3-P.caughtT).toFixed(1)+' s'
    : 'Polícia'+(n>1? ' ×'+n : '')+' – '+Math.round(dist)+' m'+(P.lostT>0? ' · strácaš ju '+Math.ceil(5-P.lostT)+' s' : P.hide && P.hidT>.6? ' · nevidia ťa, vydrž '+Math.ceil(P.hide-P.hidT)+' s' : '')+(HELI.on? ' · vrtuľník '+Math.round(HELI.dist)+' m' : '');
  // siréna (podľa najbližšieho auta)
  const S=P.siren; if(S){ const t=audio.ctx.currentTime, dx=car.x-near.x, dz=car.z-near.z; S.t-=dt;
    if(S.t<=0){ S.t=.55; S.hi=!S.hi; S.o.frequency.setTargetAtTime(S.hi?587:440,t,.01); }
    // tichšia zblízka a pri plyne ustúpi, aby bolo počuť vlastný motor
    const gas=keys['ArrowUp']||keys['KeyW']||TOUCH.up||NITRO.active;
    const vol= state==='drive'&&!audio.muted? .032*Math.min(1,22/(dist+8))*(gas? .6 : 1) : 0; S.g.gain.setTargetAtTime(vol,t,.1);
    if(S.pn){ const rx=Math.cos(car.h+Math.PI/2), rz=Math.sin(car.h+Math.PI/2); S.pn.pan.setTargetAtTime(Math.max(-1,Math.min(1,-(dx*rx+dz*rz)/(dist+1)*.8)),t,.1); } }
}
/* Úkryt (misie príbehu, startPolice({ hide:sekundy, see:dosah })): hliadky vedia o hráčovi len to, čo vidia. Idú na miesto, kde ho videli
   naposledy, potom prehľadávajú okolie; keď ho `hide` sekúnd nevidí žiadna (ani vrtuľník), naháňačka sa skončí. */
function policeSight(dt){
  const P=POLICE; P.seeT-=dt; if(P.seeT<=0){ P.seeT=.2; const hid=safeHidden(); let s=!hid && HELI.on && HELI.dist<420; for(const U of P.units){ if(s || hid) break; const d=Math.hypot(U.x-car.x,U.z-car.z); s=d<10 || (d<P.seeR && policeClear(U,d)); } P.seen=s; }
  if(P.seen){ P.hidT=0; P.last={ x:car.x+car.vx*.6, z:car.z+car.vz*.6 }; for(const U of P.units) U.srch=null; if(P.seeT<.2) P.got=true; } else if(P.got || (P.noT+=dt)>25) P.hidT+=dt;   // kým ho hliadka prvý raz nezbadá, ide priamo za ním
  return P.hidT>P.hide;
}
function policeClear(U, d){ const n=Math.ceil(d/6); for(let k=1;k<n;k++) if(inBuildingY(U.x+(car.x-U.x)*k/n,U.z+(car.z-U.z)*k/n,1e9)) return false; return true; }
// kam hliadka ide: k hráčovi, alebo (pri úkryte) na posledné známe miesto a potom hľadá v okolí 60–230 m
function policeAim(U){
  const P=POLICE; if(!P.hide || P.seen || !P.last) return car; const T=U.srch||P.last; if(Math.hypot(T.x-U.x,T.z-U.z)>28) return T;
  for(let k=0;k<40;k++){ const n=Math.random()*ROADG.X.length|0, d=Math.hypot(ROADG.X[n]-P.last.x,ROADG.Z[n]-P.last.z); if(k<36 && (d<60 || d>230 || !ROADG.adj[n].length)) continue; if(d<400){ U.srch={ x:ROADG.X[n], z:ROADG.Z[n] }; break; } }
  if(!U.srch){ const G=ROADG; let b=-1, bd=1e9; for(let i=0;i<G.X.length;i++){ const d=Math.hypot(G.X[i]-P.last.x,G.Z[i]-P.last.z), q=Math.abs(d-120)+Math.random()*90; if(G.adj[i].length && q<bd){ bd=q; b=i; } } if(b>=0) U.srch={ x:G.X[b], z:G.Z[b] }; }
  return U.srch||P.last;
}
// vidí hráč hliadku? (pred autom do 220 m v uhle ±63°, alebo do 30 m kdekoľvek)
function unitVisible(U, dist){
  if(dist<30) return true; if(dist>220) return false;
  return ((U.x-car.x)*Math.cos(car.h)+(U.z-car.z)*Math.sin(car.h))/dist > .45;
}
// zaseknutá hliadka mimo výhľadu: posun na najbližší uzol cesty do 25 m od nej (nie k hráčovi), nová trasa
function unstickUnit(U){
  const G=ROADG; let best=-1, bd=25;
  for(let n=0;n<G.X.length;n++){ if(!G.adj[n].length) continue; const d=Math.hypot(G.X[n]-U.x,G.Z[n]-U.z); if(d<bd && d>1 && !inBuilding(G.X[n],G.Z[n])){ bd=d; best=n; } }
  if(best>=0){ U.x=G.X[best]; U.z=G.Z[best]; const m=G.adj[best][0], nb=typeof m==='object'? (m.n??m.to??m[0]) : m;
    if(nb!==undefined && G.X[nb]!==undefined) U.h=Math.atan2(G.Z[nb]-U.z,G.X[nb]-U.x); }
  U.v=0; U.path=null; U.replanT=0; U.stuckT=0; U.revT=0;
}
// (už sa nepoužíva) presun hliadky mimo výhľadu: po jej trase od hráča späť, kým nie je ~`far` m od neho; inak nové miesto
function warpUnit(U, far){
  const pts=U.path || planPolice(U);
  if(pts && pts.length>2){ let k=pts.length-1;
    while(k>0 && Math.hypot(pts[k].x-car.x,pts[k].z-car.z)<far) k--;
    const A=pts[k], B=pts[Math.min(k+1,pts.length-1)], d=Math.hypot(A.x-car.x,A.z-car.z);
    if(k>0 && d<far+80 && !unitVisible({x:A.x,z:A.z}, d) && !inBuilding(A.x,A.z)){
      U.x=A.x; U.z=A.z; if(B!==A) U.h=Math.atan2(B.z-A.z,B.x-A.x); U.v=Math.max(U.v,20); U.path=null; U.replanT=0; U.stuckT=0; U.revT=0; return; } }
  // náhradne: uzol cesty 120–190 m za hráčom
  const G=ROADG, fx=Math.cos(car.h), fz=Math.sin(car.h); let best=-1, bs=-1e9;
  for(let n=0;n<G.X.length;n+=2){ const dx=G.X[n]-car.x, dz=G.Z[n]-car.z, d=Math.hypot(dx,dz); if(d<120||d>190||!G.adj[n].length) continue;
    const sc=-(dx*fx+dz*fz)/d+Math.random()*.4; if(sc>bs){ bs=sc; best=n; } }
  if(best<0) return;
  U.x=G.X[best]; U.z=G.Z[best]; U.h=Math.atan2(car.z-U.z,car.x-U.x); U.v=15; U.path=null; U.replanT=0; U.stuckT=0; U.revT=0;
}
// jazda jednej hliadky: zblízka priamo na hráča (s predstihom), inak po ceste (pure pursuit), pred zákrutou spomalí
function driveUnit(P, dt, dist, psp){
  const seen=unitVisible(P, dist);
  if(!seen){
    if(P.stuckT>1.2) unstickUnit(P);   // zaseknutá: len na najbližšiu cestu pri sebe (žiadny skok k hráčovi; keď im ujdeš, ostanú pozadu)
  }
  let tx=car.x+car.vx*.35, tz=car.z+car.vz*.35, turn=0;
  const sight=dist<40 && !POLICE.yard && !losBlocked(P.x,P.z,car.x,car.z); let wait=false;
  if(!sight){
    P.replanT-=dt;
    if(P.replanT<=0 || !P.path){ P.replanT=1.2; P.path=planPolice(P); P.pi=0; }
    if(P.path){ const f=followPath(P, P.path, 4+Math.abs(P.v)*.35, 12+Math.abs(P.v)*1.1); tx=f.x; tz=f.z; turn=f.turn; const E=P.path[P.path.length-1]; wait=POLICE.yard && Math.hypot(E.x-P.x,E.z-P.z)<9; }
  } else P.path=null;
  let a=Math.atan2(tz-P.z,tx-P.x)-P.h; a=Math.atan2(Math.sin(a),Math.cos(a));
  const rev=P.revT>0; if(rev){ P.revT-=dt; a=-a; }
  const smax=.62; P.steer+=(Math.max(-smax,Math.min(smax,a*1.6))-P.steer)*Math.min(1,dt*7);
  // rýchlosť: na dohľad ~137 km/h (ďaleko až ~150), mimo výhľadu ~166 km/h – Peugeot (187 km/h) im na rovinke ujde, BMW ľahko
  const vmax=(P.bvp? 18 : seen? 38+Math.max(0,Math.min(4,(dist-90)/15)) : 46)*(POLICE.vk||1)*(ZIM.on? .88 : 1);   // vk: pomalšie hliadky v misiách (startPolice({ v }))
  let vt= rev? -6 : Math.min(vmax, 7+(vmax-6)*Math.max(0,1-Math.abs(a)/1.1), 8+(vmax-2)*Math.max(0,1-turn/1.4));   // pred zákrutou spomalí
  if(P.bvp && sight && dist<24) wait=true;                 // BVP si drží odstup na streľbu
  if(wait) vt=0; if(!rev && sight) vt=Math.min(vt, psp+5+dist*.3);   // dobiehajú pomalšie
  if(!rev && sight && dist<10) vt=Math.min(vt, psp+Math.max(0,(dist-5)*1.8));     // pri aute drží rýchlosť (nevrazí doňho)
  P.v+=Math.max(-14*dt, Math.min((seen?6:9)*dt, vt-P.v));
  const ox=P.x, oz=P.z;
  P.h+=P.v*Math.tan(P.steer)/2.54*dt;
  P.x+=Math.cos(P.h)*P.v*dt; P.z+=Math.sin(P.h)*P.v*dt;
  // budovy (len keď to hráč vidí): späť a spomaliť; zaseknutá polícia chvíľu cúva
  if(seen && (inBuildingY(P.x+Math.cos(P.h)*2,P.z+Math.sin(P.h)*2,P.y) || inBuildingY(P.x,P.z,P.y) || safeBlock(P.x+Math.cos(P.h)*2,P.z+Math.sin(P.h)*2))){ P.x=ox; P.z=oz; P.v*=-.2; P.stuckT+=dt*3; }
  if(Math.abs(P.v)<1.5 && !rev && !wait && !(sight && dist<9)) P.stuckT+=dt; else P.stuckT=Math.max(0,P.stuckT-dt);
  if(P.stuckT>1.5 && seen){ P.stuckT=0; P.revT=1.0; P.replanT=0; }
  policeBump(P);
}
// zrážka hliadky s hráčom (dva kruhy)
function policeBump(P){
  if(Math.abs(car.y-P.y)>2.5) return;   // hliadka pod mostom / nad ním
  const d2=Math.hypot(car.x-P.x,car.z-P.z), R=(CAR_HL<1.2? 2.4 : 3.3)+(P.bvp? 1 : 0);   // bicykel a chodec sú kratší
  if(d2<R && d2>1e-3){
    const nx=(car.x-P.x)/d2, nz=(car.z-P.z)/d2, PM=physPlayerMass()/(P.bvp? 13 : 1), pk=1/(PM+1);   // ťažké vozidlo hráča policajta odtlačí
    car.x+=nx*(R-d2)*pk; car.z+=nz*(R-d2)*pk; P.x-=nx*(R-d2)*(1-pk); P.z-=nz*(R-d2)*(1-pk);
    const rv=(car.vx-Math.cos(P.h)*P.v)*nx+(car.vz-Math.sin(P.h)*P.v)*nz;
    const k=PM<1? 1.2/(1+PM) : 1/PM;   // ľahké vozidlo (BMX) dostane najviac rýchlosť nárazu – delenie malou hmotnosťou ho pri ťuknutí odhodilo
    if(rv<0){ car.vx-=rv*nx*k; car.vz-=rv*nz*k; P.v*=.5; if(-rv>3) thud(Math.min(1,-rv/15)); if(!P.bvp) dmgHit(P.K.group,P.h,nx,nz,-rv*(PM<1? .3 : .7),0,0,P.y); }
  }
}
