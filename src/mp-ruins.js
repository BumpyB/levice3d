'use strict';
// Levice 3D – zbúrané budovy a policajné stíhačky a vrtuľník v online voľnej jazde (mpr*)
/* Každá diera po náraze BVP a každé zrútenie je jeden záznam v zozname MPR.log. Kto budovu poškodí, pošle záznam ostatným, tí ju poškodia rovnako
   (tvar diery je zo semienka, ruins.js) – bez hviezd, hlášok a zranených, tie patria tomu, kto búral.
   Server si nič nepamätá, preto si hráči porovnávajú odtlačok zoznamu (počet a súčet): po pripojení, po zmene a každých 20 s. Pri nezhode pošle
   celý svoj zoznam hráč s najmenším id spomedzi tých, čo ho majú rovnaký. Tak sa škody dostanú k neskôr pripojeným aj po výpadku spojenia.
   Zrútenie ruší diery tej istej budovy. Príznak 8 = kus vyrazený strelou, namiesto polomeru má veľkosť + 10 a za ňou výšku. Položky sú poddruhy druhu 8 (mp-damage.js), server ich len prepúšťa a staršia verzia hry ich ignoruje:
   [id, 1, 8, stred budovy x, z, 0, 7, príznaky, x, z, smer, semienko, polomer] diera alebo zrútenie; príznaky 1 zrútenie, 2 staršia škoda (bez pádu a zvuku), 4 zvalený totem (topple.js)
   [id, 1, 8, stred budovy x, z, 0, 8, sila] zásah, aby budovu spolu zbúrali aj viacerí · [id, 1, 8, 0, 0, 0, 10, počet, súčet] odtlačok
   [id, 1, 8, x, z, 0, 9, číslo, y, vx, vy, vz, náklon, padá] stíhačka z hviezdičiek (wanted.js), ktorá ide po odosielateľovi;
   číslo 2 = policajný vrtuľník (helicopter.js), namiesto náklonu má smer letu
   [id, 1, 8, x, z, 0, 11, číslo, smer, postoj, sklon zbrane, druh] policajt alebo vojak pešo (police-cops.js), postoj 0 stojí, 1 beží, 2 mieri, 3 leží; druh 0 vojak, 1 policajt, 2 policajt bez zbrane
   [id, 1, 8, x, z, komu, 12, sila, číslo, smer x, smer z] zásah do cudzieho policajta alebo vojaka; výdrž mu odpočíta ten, po kom ide */
const MPR={ log:new Map(), sum:0, chT:-1e9, helloT:0, hm:[], snd:null, q:[], out:[], todo:[], hit:new Map(), hitT:0, idx:null, jm:[] };
const MPR_MAX=800, MPR_REP=4, MPR_BATCH=10;      // najviac záznamov; koľkokrát sa položka zopakuje (server z hráča posiela ďalej len poslednú správu); položiek v správe
const MPR_MIL=24;      // najviac cudzích policajtov a vojakov naraz; miesta v dave za záchranármi (initPeds)
const mprC=v=>Math.round(v*100)/100;

/* ---------- zoznam škôd ---------- */
// záznam E = [0 diera, 1 zrútenie, 2 zvalený totem; stred x, z, x, z, smer, semienko, polomer]
function mprHash(k){ let h=0x811c9dc5; for(let i=0;i<k.length;i++) h=Math.imul(h^k.charCodeAt(i),0x01000193); return (h^h>>>24)&0xffffff; }      // 24 bitov: server väčšie čísla neprepustí
function mprAdd(E){
  const c='1,'+E[1]+','+E[2], k=E[0]===1? c : E[0]===2? '2,'+E[1]+','+E[2] : E.join(','); if(MPR.log.has(k) || MPR.log.has(c)) return false;
  if(E[0]===1) for(const [o,e] of MPR.log) if((!e[0] || e[0]===3) && e[1]===E[1] && e[2]===E[2]){ MPR.log.delete(o); MPR.sum^=mprHash(o); }
  if(MPR.log.size>=MPR_MAX) return false; MPR.log.set(k,E); MPR.sum^=mprHash(k); MPR.chT=performance.now(); mprHello(2000); return true;
}
function mprEvItem(E, old){ return [mpdItem(0,0,0)[0],1,8,E[1],E[2],0,7,[0,1,4,8][E[0]]|(old? 2 : 0),E[3],E[4],E[5],E[6],...(E[0]===3? [E[7]+10,E[8]] : [E[7]])]; }      // veľkosť + 10: staršia verzia hry ju odmietne ako polomer a nevyreže chodbu
// moja diera alebo zrútenie (volá ruins.js); zoznam sa vedie aj bez spojenia, na server sa môžem pripojiť neskôr
function mprOwn(down, b, x, z, a, seed, R, y){ const E= down===3? [3,mprC(b.cx),mprC(b.cz),x,z,a,seed,R,y] : down===2? [2,mprC(b.cx),mprC(b.cz),0,0,a,0,0] : down? [1,mprC(b.cx),mprC(b.cz),0,0,0,0,0] : [0,mprC(b.cx),mprC(b.cz),x,z,a,seed,R]; if(mprAdd(E) && MP.ok && MP.P.size){ MPR.hit.delete(down===1? b : null); MPR.q.unshift({ q:mprEvItem(E,false), n:0 }); } }
function mprHit(b, dmg){ if(MP.ok && MP.P.size) MPR.hit.set(b,(MPR.hit.get(b)||0)+dmg); }
function mprHello(ms){ MPR.helloT=performance.now()+ms; }

/* ---------- odosielanie ---------- */
// volá mpnItems
function mprItems(out, now){
  if(!MP.P.size){ MPR.q.length=0; MPR.hit.clear(); MPR.out.length=0; return; }
  if(MPR.hit.size && now>MPR.hitT){ MPR.hitT=now+300; for(const [b,d] of MPR.hit) MPR.q.unshift({ q:[mpdItem(0,0,0)[0],1,8,mprC(b.cx),mprC(b.cz),0,8,mprC(d)], n:0 }); MPR.hit.clear(); }
  if(now>MPR.helloT){ mprHello(20000); MPR.q.unshift({ q:[mpdItem(0,0,0)[0],1,8,0,0,0,10,MPR.log.size,MPR.sum], n:0 }); }
  MPR.out=MPR.q.slice(0,MPR_BATCH); for(const o of MPR.out) out.push(o.q);
  WANT.jets.forEach((J,i)=>{ if(J.st==='off' || !mpsSee(J.pos.x,J.pos.z)) return; const p=J.pos, v=J.vel, f=J.st==='fall'; out.push([mpdItem(0,0,0)[0],1,8,mprC(p.x),mprC(p.z),0,9,i,mprC(p.y),mpnR(v.x,10),mpnR(v.y,10),mpnR(v.z,10),f? mpnR((J.roll||0)%(Math.PI*2),100) : 0,f? 1 : 0]); });
  let n=0; for(const c of COPS) if(c.gy!==undefined && n<12 && mpnKeep(c.x,c.z,600)){ n++; out.push([mpdItem(0,0,0)[0],1,8,mprC(c.x),mprC(c.z),0,11,c.k-PED_N-PAX_N-CYC_N,mpnR(Math.atan2(Math.sin(c.h),Math.cos(c.h)),100),c.st==='fly' || c.st==='down'? 3 : c.mv? 1 : c.st==='act' && !c.run? 2 : 0,mpnR(c.pit,100),c.mil? 0 : PRS.rec[c.k].L.gun? 1 : 2]); }
  const H=HELI, f=H.phase==='fall'; if(H.air && H.phase!=='spool' && H.phase!=='spindown' && mpsSee(H.x,H.z)) out.push([mpdItem(0,0,0)[0],1,8,mprC(H.x),mprC(H.z),0,9,2,mprC(H.y),mpnR(H.vx||0,10),f? mpnR(H.vy||0,10) : 0,mpnR(H.vz||0,10),mpnR(Math.atan2(Math.sin(H.h),Math.cos(H.h)),100),f? 1 : 0]);
}
// správa naozaj odišla (volá mpSend)
function mprSent(){ if(!MPR.out.length) return; for(const o of MPR.out) o.n++; MPR.out.length=0; MPR.q=MPR.q.filter(o=>o.n<MPR_REP); }

/* ---------- príjem ---------- */
// volá mpdRecv; všetky hodnoty sú čísla
function mprRecv(R, q, s, now){
  const k=q[6];
  if(k===7 && q.length>=13){ const E= q[7]&8? [3,q[3],q[4],q[8],q[9],q[10],q[11],q[12]-10,q[13]] : q[7]&4? [2,q[3],q[4],0,0,q[10],0,0] : q[7]&1? [1,q[3],q[4],0,0,0,0,0] : [0,q[3],q[4],q[8],q[9],q[10],q[11],q[12]]; if(E[0]===3 && (![0,1,2].includes(E[7]) || !(Math.abs(E[8])<3000) || Math.hypot(E[3]-E[1],E[4]-E[2])>400)) return; if(!E[0] && (E[7]<.3 || E[7]>4 || Math.hypot(E[3]-E[1],E[4]-E[2])>400)) return; if(mprAdd(E)) MPR.todo.push({ E, t:q[7]&2? -1e9 : now }); }
  else if(k===8){ const b=mprFind(q[3],q[4]); if(!b || b.ruined || !(q[7]>0)) return; bldProps(b); rubReady(b); if(b.yT!==undefined) mprWear(b,q[7]); }
  else if(k===9 && q.length>=14 && [0,1,2].includes(q[7]) && s){ const L=R.jets||(R.jets=[]), J=L[q[7]]||(L[q[7]]={ buf:[], g:null, em:0, at:0, pos:new THREE.Vector3(), vel:new THREE.Vector3() }), B=J.buf, l=B[B.length-1]; if(l && s[0]<=l.t) return;
    if(l && s[0]-l.t>1500) B.length=0; J.at=now; B.push({ t:s[0], x:q[3], z:q[4], y:q[8], vx:q[9], vy:q[10], vz:q[11], r:q[12], f:q[13] }); if(B.length>30) B.shift(); }
  else if(k===11 && q.length>=11 && s && Number.isInteger(q[7]) && q[7]>=0 && q[7]<COP_N){ const L=R.mil||(R.mil=new Map()); let m=L.get(q[7]); if(!m) L.set(q[7],m={ n:q[7], buf:[], k:-1, at:0 }); const B=m.buf, l=B[B.length-1]; if(l && s[0]<=l.t) return;
    if(l && (s[0]-l.t>1500 || Math.hypot(q[3]-l.x,q[4]-l.z)>8)) B.length=0; m.at=now; B.push({ t:s[0], x:q[3], z:q[4], h:q[8], st:q[9], ty:q[11]||0, p:Math.max(-1.4,Math.min(1.4,q[10])) }); if(B.length>30) B.shift(); }
  else if(k===12 && q.length>=11 && q[5]===MP.id){ const c=COPS.find(c=>c.k===PED_N+PAX_N+CYC_N+q[8]), l=Math.hypot(q[9],q[10])||1; if(c && c.st!=='fly' && c.st!=='down' && q[7]>0) copKnock(c,{ x:q[9]/l, z:q[10]/l },Math.min(3,q[7]),true); }
  else if(k===10 && q.length>=9) mprSync(R,q[7],q[8],now);
}
function mprSync(R, n, sum, now){
  const same=P=>P.rubN===MPR.log.size && P.rubS===MPR.sum; R.rubN=n; R.rubS=sum; if(same(R)){ R.rubTry=0; return; }
  if(!(R.rubTry>=3) && MPR.helloT>now+2500) mprHello(2500);      // nech aj on skoro zistí, že sa líšime
  if(!MPR.log.size || now-MPR.chT<1500 || now<(R.rubT||0) || MPR.q.length>MPR_BATCH) return;      // práve sa niečo mení alebo posiela, počká sa na ďalší odtlačok
  for(const P of MP.P.values()) if(P!==R && !P.pause && P.id<MP.id && same(P)) return;      // pošle ho iný
  const st=MPR.sum+':'+sum; if(R.rubSt!==st){ R.rubSt=st; R.rubTry=0; } if(R.rubTry>=3) return; R.rubTry++; R.rubT=now+8000;      // po troch pokusoch bez zmeny dosť
  for(const E of MPR.log.values()) MPR.q.push({ q:mprEvItem(E,true), n:0 });
}
// budova podľa stredu – id z OSM a LLS sú raz číslo, raz text
function mprFind(x, z){ if(!MPR.idx){ MPR.idx=new Map(); for(const b of WORLD.buildings) if(bldListed(b) || b.ruined || b.rubU){ const k=mprC(b.cx)+','+mprC(b.cz); if(!MPR.idx.has(k)) MPR.idx.set(k,b); } } return MPR.idx.get(x+','+z); }
function mprWear(b, d){ if(b.rubHp===undefined) b.rubHp=b.rubMax=rubHp(b); b.rubHp=Math.max(1,b.rubHp-d); }      // zrútenie ohlási ten, kto dal poslednú ranu
// volá mpUpdate; po troškách, aby sa hra nezasekla, aj po odpojení. V misii a v historickej mape počká
function mprApply(now){
  const L=MPR.todo; if(!L.length || rubBusy()) return; const t0=performance.now();
  while(L.length && performance.now()-t0<4){ const { E, t }=L.shift(), old=now-t>4000, c='1,'+E[1]+','+E[2]; if((!E[0] || E[0]===3) && MPR.log.has(c)) continue;
    if(E[0]===2){ const T=tplFind(E[1],E[2]); if(T) tplDrop(T,E[5],old? 2 : 1); continue; }
    const b=mprFind(E[1],E[2]); if(!b) continue; bldProps(b); if(rubOk(b)) rubReady(b); if(!rubOk(b)) continue;
    if(E[0]===3){ if(old) mprWear(b,[7,18,60][E[7]]); rubChip(b,E[3],E[8],E[4],E[5],E[7],E[6]); if(!old) for(let i=0;i<3+E[7]*2;i++) armsPuff(E[3]+Math.random()-.5,E[8]+Math.random()-.5,E[4]+Math.random()-.5,0x9b9186,.7,3+E[7],1.6,.4,.7); continue; }      // čerstvé zásahy výdrž uberú položkou 8
    if(E[0]){ rubCollapse(b,old? 2 : 1); continue; }
    const ux=Math.cos(E[5]), uz=Math.sin(E[5]); mprWear(b,RUB_BITE_HP); rubBite(b,E[3],E[4],ux,uz,E[7],E[6]); if(old) continue;
    const x=E[3]+ux*E[7], z=E[4]+uz*E[7], d=Math.hypot(x-camera.position.x,z-camera.position.z); if(d<600) rubDust(x,z); if(d<250) thud(Math.max(.1,1-d/250),'heavy'); }
}

/* ---------- policajné stíhačky, ktoré idú po inom hráčovi ---------- */
function mprJetModel(){ let m=MPR.jm.find(m=>!m.used); if(!m){ if(MPR.jm.length>=4 || !JET.group) return null; pmgBuild(); const T=PMG.list[MPR.jm.length%2]; if(!T) return null; m={ g:T.g.clone(true), used:false }; m.g.name='stíhačka iného hráča'; scene.add(m.g); MPR.jm.push(m); } m.used=true; return m; }
// kópia vrtuľníka s točiacimi sa vrtuľami
function mprHeliModel(){ let m=MPR.hm.find(m=>!m.used); if(!m){ if(MPR.hm.length>=4) return null; heliEnsureModel(); if(!HELI.group) return null; const map=new Map(), g=mpClone(HELI.group,map); g.name='vrtuľník iného hráča'; g.rotation.order='YXZ'; m={ g, rotor:map.get(HELI.rotor), tail:map.get(HELI.tail), used:false }; const fl=map.get(HELI_GUN.flash); if(fl) fl.visible=false; scene.add(g); MPR.hm.push(m); } m.used=true; return m; }
function mprJetOff(J){ if(J.g){ J.g.g.visible=false; J.g.used=false; J.g=null; } }
function mprFree(R){ if(R.mil) for(const m of R.mil.values()) mprMilOff(m); R.mil=null; if(R.jets) for(const J of R.jets) if(J) mprJetOff(J); R.jets=null; }
function mprUpdate(dt, now){
  let hd=1e9, H=null; for(const R of MP.P.values()) if(R.jets) for(const J of R.jets){
    if(!J || !J.buf.length) continue; if(now-J.at>800){ mprJetOff(J); J.buf.length=0; continue; } const B=J.buf, t=now-R.off-MP_LAG; if(t<B[0].t) continue;      // kreslí sa s rovnakým oneskorením ako hráč
    while(B.length>1 && B[1].t<=t) B.shift(); const a=B[0], b=B[1]; let r=a.r;
    if(b){ const k=(t-a.t)/(b.t-a.t); J.pos.set(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,a.z+(b.z-a.z)*k); r=mpnLerpA(a.r,b.r,k); } else{ const e=Math.min(.5,(t-a.t)/1000); J.pos.set(a.x+a.vx*e,a.y+a.vy*e,a.z+a.vz*e); }
    J.vel.set(a.vx,a.vy,a.vz);
    if(J===R.jets[2]){ if(!J.g && !(J.g=mprHeliModel())) continue; const m=J.g; m.g.visible=J.pos.y>groundH(J.pos.x,J.pos.z); m.g.position.copy(J.pos); m.g.rotation.set(a.f? .4 : 0,Math.PI/2-r,a.f? .25 : 0); if(m.rotor) m.rotor.rotation.y+=30*dt; if(m.tail) m.tail.rotation.x+=50*dt;
      const d=J.pos.distanceTo(camera.position); if(m.g.visible && d<hd){ hd=d; H=J; } if(a.f && (J.em-=dt)<=0){ J.em=.06; armsPuff(J.pos.x,J.pos.y-1.5,J.pos.z,0x1d1b1a,1.5,6,2.2,1.5,.75); } continue; }
    if(!J.g && !(J.g=mprJetModel())) continue; const g=J.g.g; g.visible=J.pos.y>groundH(J.pos.x,J.pos.z); wantPose({ g, pos:J.pos, vel:J.vel },r);
    if(a.f && g.visible && (J.em-=dt)<=0){ J.em=.05; armsPuff(J.pos.x,J.pos.y,J.pos.z,0x2a2624,2,6,2,.5,.7); } }
  mprHeliSound(H); mprMilUpdate(dt,now);
}
function mprHeliSound(J){ let S=MPR.snd; if(!J || !audio.ctx){ if(S){ MPR.snd=null; S.g.gain.setTargetAtTime(0,audio.ctx.currentTime,.15); S.src.stop(audio.ctx.currentTime+.8); } return; } if(!S) S=MPR.snd=heliSoundMake(); heliSoundMix(S,J.pos.x,J.pos.y,J.pos.z,30); }      // najbližší z nich
/* ---------- policajti pešo a vojaci z BVP, ktorí idú po inom hráčovi ---------- */
function mprMilOff(m){ if(m.k>=0) hidePed(m.k); m.k=-1; }
function mprMilSlot(){ const o=PED_N+PAX_N+CYC_N+COP_N+RES_N; for(let k=o;k<o+MPR_MIL;k++) if(!PRS.rec[k].on) return k; return -1; }
function mprMilUpdate(dt, now){
  const csp=Math.hypot(car.vx,car.vz); for(const R of MP.P.values()) if(R.mil) for(const [n,m] of R.mil){
    if(now-m.at>800){ mprMilOff(m); R.mil.delete(n); continue; } const B=m.buf, t=now-R.off-MP_LAG; if(!B.length || t<B[0].t) continue;      // kreslí sa s rovnakým oneskorením ako hráč
    while(B.length>1 && B[1].t<=t) B.shift(); const a=B[0], b=B[1], k=b? (t-a.t)/(b.t-a.t) : 0, x=b? a.x+(b.x-a.x)*k : a.x, z=b? a.z+(b.z-a.z)*k : a.z;
    if(Math.hypot(x-camera.position.x,z-camera.position.z)>500){ mprMilOff(m); continue; }
    if(m.k>=0 && m.ty!==a.ty) mprMilOff(m);      // číslo už patrí inému
    if(m.k<0){ const s=mprMilSlot(); if(s<0) continue; Object.assign(m,{ k:s, ty:a.ty, x, z, y:0, gy:undefined, h:a.h, ph:Math.random()*7, sw:0, ke:0, armS:.06, tilt:0, pit:0, sc:rnd(.98,1.06), wd:rnd(1.02,1.12), st:'act', hitT:0 }); PRS.rec[s].L= a.ty? copLook(a.ty===1) : milLook(); }
    const lie=a.st===3, run=a.st===1, aim=a.st===2, e=Math.min(1,dt*10); m.x=x; m.z=z; m.h=b? mpnLerpA(a.h,b.h,k) : a.h; m.pit+=(a.p-m.pit)*e; m.tilt+=((lie? -Math.PI/2 : 0)-m.tilt)*e; m.armS+=((lie? 1.25 : .06)-m.armS)*e;
    if(run) m.ph+=COP_RUN*dt/1.9*Math.PI; m.sw+=((run? Math.sin(m.ph)*.85 : 0)-m.sw)*Math.min(1,dt*14); m.st=lie? 'down' : run? 'run' : 'act'; copPose(m,aim);
    // zrazím ho ja
    if(!lie && !FOOT.on && !JET.on && csp>3.2 && now>m.hitT && Math.abs(car.y-m.gy)<1.5){ const dx=x-car.x, dz=z-car.z, c=Math.cos(car.h), s=Math.sin(car.h); if(Math.abs(dx*c+dz*s)<CAR_HL+.3 && Math.abs(dz*c-dx*s)<CAR_HW+.3){ m.hitT=now+1500; mprMilHit(R,m,{ x:car.vx/csp, z:car.vz/csp },3); thud(.6,'body'); addHit(); } } }
}
function mprMilHit(R, m, d, k){ if(MP.ok) MPD.q.push({ t:performance.now(), q:[...mpdItem(12,R.id,k),m.n,mpnR(d.x,100),mpnR(d.z,100)] }); }
// ciele pre moje zbrane (volá copHumans)
function mprMilHumans(L){ if(MP.ok) for(const R of MP.P.values()) if(R.mil) for(const m of R.mil.values()) if(m.k>=0 && m.st!=='down' && m.gy!==undefined) L.push({ x:m.x, z:m.z, y:m.gy+ROAD_Y, ht:1.88*m.sc, who:m.ty? 'policajt' : 'vojak', hit:(d,k)=>mprMilHit(R,m,d,k) }); }
// najbližšia z nich pre hukot motora (volá wantJets)
function mprJetNear(){ let d=1e9; if(MP.ok) for(const R of MP.P.values()) if(R.jets) for(const J of R.jets) if(J && J!==R.jets[2] && J.g && J.g.g.visible) d=Math.min(d,J.pos.distanceTo(camera.position)); return d; }
// koniec spojenia: škody aj ich zoznam ostávajú
function mprReset(){ mprHeliSound(null); MPR.q.length=0; MPR.out.length=0; MPR.hit.clear(); }
