'use strict';
// Levice 3D – spoločná premávka v online voľnej jazde (mpn*): NPC autá, autobusy, kamióny, vlaky, policajné hliadky a semafory
/* Každé NPC počíta práve jeden hráč (majiteľ) tak ako v hre bez siete; ostatným hráčom v jeho okolí posiela polohu v spoločnej správe so svojou.
   U nich je NPC „cudzie“: stojí v tých istých zoznamoch (TRAFFIC.cars, BUSES, TRUCKS.list, TRAINS.moving) s príznakom o.mpg, takže ho vidia
   kolízie, mapa, zvuk aj ostatná premávka, len ho nehýbe jazdný model, ale mpnCar / mpnBus / mpnTruck / mpnTrain.
   Majiteľ sa mení: do cudzieho auta narazím → prevezmem ho; majiteľ odíde alebo prepne kartu → prevezme ho najbližší hráč. Každé prevzatie zvýši
   číslo mpE; platí vyššie, pri zhode hráč s menším id. Zničené alebo ukradnuté cudzie NPC sa ohlási položkou druhu 9.
   Trasy autobusov a vlakov aj graf ciest vznikajú z tých istých dát, majú teda u všetkých rovnaké poradie – posiela sa len číslo trasy a dĺžka na nej.
   Chodci, cyklisti, poľné stroje a zrazené veci ostávajú každému vlastné.
   Položka: [gid, mpE, druh, x, z, …] – auto 0: y,h,v,volant,brzda,typ,farba · autobus 1: linka,s,v · kamión 2: y,h,hT,v,volant,brzda,náves,farba ·
   vlak 3: trasa,s,v,príznaky,druh,súprava · hliadka 4: y,h,v,volant, pri BVP z hviezdičiek (wanted.js) ešte 1, natočenie veže, sklon hlavne · náraz do hráča 5 (mp-hit.js) · strela 6 a raketa 7 (mp-shots.js) · zrušené 9 */
const MPN={ seq:0, obj:new Map(), rec:new Map(), dead:new Map(), pol:[], sent:new Set(), pruneT:0, sweepT:0 };
const MPN_R=700, MPN_AIR=1400, MPN_TR=4000;      // dosah posielania (m): premávka, hráč v lietadle, vlaky
const mpnR=(v,k)=>Math.round(v*k)/k, mpnLerpA=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*Math.min(1,k);

/* ---------- otázky z premávky (bez spojenia vždy „nie“) ---------- */
// iný hráč do r metrov od bodu: vozidlo nesmie zmiznúť, hoci od jeho majiteľa je ďaleko
function mpnKeep(x, z, r){ if(!MP.ok) return false; for(const P of MP.P.values()) if(P.has && !P.pause && Math.abs(P.x-x)<r && Math.abs(P.z-z)<r) return true; return false; }
// vznik na tomto mieste by iný hráč videl
function mpnSees(x, z){ if(!MP.ok) return false; for(const P of MP.P.values()){ if(!P.has) continue; const d=Math.hypot(P.x-x,P.z-z); if(d<110 || d<330 && !losBlocked(P.x,P.z,x,z)) return true; } return false; }
// nadbytočné vozidlá uberajú všetci hráči – po jednom a v náhodnom čase, inak by ich spolu ubrali priveľa
function mpnPrune(x, z){ if(!MP.ok) return true; if(performance.now()<MPN.pruneT || mpnKeep(x,z,250)) return false; MPN.pruneT=performance.now()+700+Math.random()*1500; return true; }
function mpnNear(x, z){ return !MP.ok || Math.abs(x-car.x)<650 && Math.abs(z-car.z)<650; }      // do počtu sa rátajú len vozidlá pri mne
// ostatní hráči na zemi ako prekážky pre premávku
function mpBodies(){
  const L=MPN.bod||(MPN.bod=[]), now=performance.now(); if(now-(MPN.bodT||0)<30) return L; MPN.bodT=now; L.length=0; if(!MP.ok) return L;
  for(const P of MP.P.values()){ if(!P.has || !P.key || !P.g || !P.g.visible || P.key==='vlak' || P.air && P.y-groundH(P.x,P.z)>4) continue; const K=!P.A && CAR_MODELS[P.key] && CAR_MODELS[P.key].kit, foot=!!P.A; L.push({ x:P.x, z:P.z, y:P.y, h:P.h, hl:foot? .4 : K? K.hl : 6, hw:foot? .4 : K? K.hw : 2, P }); }
  return L;
}

/* ---------- evidencia ---------- */
function mpnTag(o){ if(!o.mpId){ o.mpId=MP.id*1e5+(++MPN.seq%1e5); o.mpE=1; MPN.obj.set(o.mpId,o); MPN.rec.set(o.mpId,{ ep:1, own:MP.id, t:performance.now() }); } return o.mpId; }
function mpnUntag(o){ if(o.mpId && MPN.obj.get(o.mpId)===o) MPN.obj.delete(o.mpId); o.mpId=0; o.mpg=null; }
// miesto v zozname sa použije pre iné vozidlo: cudzie, ktoré zmizlo mojím pričinením, treba zrušiť aj u majiteľa
function mpnDrop(o){ if(!o.mpId) return; if(MP.ok && o.mpg){ const e=o.mpE+1; MPN.dead.set(o.mpId,{ e, t:performance.now(), x:o.x??o.mpg.x, z:o.z??o.mpg.z }); MPN.rec.set(o.mpId,{ ep:e, own:MP.id, dead:true, t:performance.now() }); } mpnUntag(o); }
function mpnAlive(o){ return o.R && o.cars? TRAINS.moving.includes(o) : !!o.active; }
// druh NPC podľa zoznamu, v ktorom stojí
function mpnKind(o){ return o.cars? 3 : o.trail? 1 : o.tg!==undefined && o.free!==undefined? 2 : 0; }

/* ---------- odosielanie ---------- */
function mpnCarType(C){ return C.phantom? 3 : C.hummer? (C.scheme==='yellow'? 2 : 1) : 0; }
function mpnRouteId(R){ const L=TRAINS.routes; for(let i=0;i<L.length;i++){ const A=L[i]; if(A===R) return i*4; if(A.rev===R) return i*4+1; if(A.back===R) return i*4+2; if(A.rev && A.rev.back===R) return i*4+3; } return -1; }
function mpnRoute(id){ const A=TRAINS.routes[id>>2]; if(!A) return null; const k=id&3; if(k===0) return A; if(k===2) return trainBack(A); if(!A.rev) return null; return k===1? A.rev : trainBack(A.rev); }
const mpnTypes=()=>MPN.types||(MPN.types=Object.keys(TRAIN_TYPES));      // vozeň = znak a–z podľa poradia typu, veľké písmeno = otočený
function mpnCons(T){ const L=mpnTypes(); return T.cars.map(c=>{ const s=String.fromCharCode(97+L.indexOf(c.type)); return c.flip? s.toUpperCase() : s; }).join(''); }
// moje NPC, ktoré má vidieť niekto iný; null = žiadne
function mpnItems(){
  const O=[]; for(const P of MP.P.values()) if(P.has && !P.pause) O.push([P.x,P.z,P.air? MPN_AIR : MPN_R]); const out=[], S=MPN.sent, now=performance.now(); mphItems(out,now); mprItems(out,now); mpsItems(out,now); mpdItems(out,now);
  for(const [g,D] of MPN.dead){ if(now-D.t>3000) MPN.dead.delete(g); else out.push([g,D.e,9,mpnR(D.x||0,10),mpnR(D.z||0,10)]); }
  if(!O.length){ S.clear(); return out.length? out : 0; }
  // kto už položku dostáva, dostáva ju o 100 m ďalej – na hranici by vozidlo blikalo
  const near=(o,x,z,tr)=>{ const e=S.has(o)? 100 : 0; let ok=false; for(const [px,pz,r] of O){ const d=(tr||r)+e; if(Math.abs(px-x)<d && Math.abs(pz-z)<d && Math.hypot(px-x,pz-z)<d){ ok=true; break; } } if(ok) S.add(o); else S.delete(o); return ok; };
  for(const T of TRAINS.moving){ const c=T.cars[0]; if(T.mpg || T.gone || c.cx===undefined || !near(T,c.cx,c.cz,MPN_TR)) continue; const r=mpnRouteId(T.R); if(r<0) continue;
    out.push([mpnTag(T),T.mpE,3,mpnR(c.cx,1),mpnR(c.cz,1),r,mpnR(T.s,10),mpnR(T.v,100),(T.state==='wait'? 1 : 0)|(T.atLevice? 2 : 0)|(T.drv? 4 : 0),T.kind,mpnCons(T)]); }
  if(TRAFFIC.ok) for(const C of TRAFFIC.cars){ if(!C.active || C.mpg || C.park || C.pkd || C.sto || C.rival || C.jacked || !near(C,C.x,C.z)) continue;
    out.push([mpnTag(C),C.mpE,0,mpnR(C.x,100),mpnR(C.z,100),mpnR(C.y,10),mpnR(C.h,1e3),mpnR(C.v,10),mpnR(C.steerA||0,100),C.brake? 1 : 0,mpnCarType(C),C.fixed && !C.recolor? 0 : C.paint.color.getHex()&0xffffff]); }
  if(busNet) for(const B of BUSES) if(B.active && !B.mpg && near(B,B.x,B.z)) out.push([mpnTag(B),B.mpE,1,mpnR(B.x,10),mpnR(B.z,10),busNet.lines.indexOf(B.L),mpnR(B.s,10),mpnR(B.v,100)]);
  if(TRUCKS.ok) for(const t of TRUCKS.list) if(t.active && !t.mpg && near(t,t.x,t.z)) out.push([mpnTag(t),t.mpE,2,mpnR(t.x,100),mpnR(t.z,100),mpnR(t.y,10),mpnR(t.h,1e3),mpnR(t.hT,1e3),mpnR(t.v,10),mpnR(t.steerA||0,100),t.brake? 1 : 0,t.M.style,t.M.M.paintHex]);
  for(const U of POLICE.on? POLICE.units.concat(POLICE.left) : POLICE.left) if(near(U,U.x,U.z)) out.push([mpnTag(U),U.mpE,4,mpnR(U.x,100),mpnR(U.z,100),mpnR(U.y,10),mpnR(U.h,1e3),mpnR(U.v||0,10),mpnR(U.steer||0,100),...(U.bvp? [1,mpnR(U.ty,100),mpnR(U.gp,100)] : [])]);
  return out.length? out.slice(0,60) : 0;
}

/* ---------- príjem ---------- */
// hneď po doručení sa rozhodne, komu NPC patrí; kreslí sa až mpnApply s oneskorením
function mpnRecv(R, s){
  s.nm=new Map(); if(!Array.isArray(s.npc)) return; const now=performance.now();
  for(const q of s.npc){ const [g,e,k]=q; if(k===5){ mphRecv(R,q); continue; } if(k===6 || k===7){ mpsRecv(R,q,s); continue; } if(k===8){ mpdRecv(R,q,s); continue; } let r=MPN.rec.get(g);
    if(!r || e>r.ep || e===r.ep && r.own!==R.id && R.id<r.own){ const o=MPN.obj.get(g); MPN.rec.set(g,r={ ep:e, own:R.id, dead:k===9, t:now }); if(o){ if(k===9) mpnRemove(o); else{ if(!o.mpg) mpnLose(o); o.mpE=e; } } }
    if(r.own!==R.id || r.ep!==e || r.dead) continue; r.t=now; s.nm.set(g,q); }
}
// moje NPC prevzal iný hráč
function mpnLose(o){ o.mpg={ at:performance.now(), a:null, b:null, k:0, x:o.x, z:o.z }; o.kn=null; o.shockT=0; o.crashV=0; o.pts=null; if(MPN.sent) MPN.sent.delete(o); }
function mpnRemove(o){ const k=o.pol? 4 : mpnKind(o); mpnUntag(o);
  if(k===0){ if(o.active) trafficDespawn(o); } else if(k===1){ o.active=false; o.mesh.visible=false; } else if(k===2) truckDespawn(o); else if(k===3) trainRemove(o); else{ o.active=false; o.K.group.visible=false; } }
// položky hráča R medzi stavmi a, b (k = podiel); volá mpRemote
function mpnApply(R, a, b, k){
  const N=b||a, M=N.nm, now=performance.now(); R.drv=false; if(!M || !M.size || R.pause) return; const L=JET.on || camera.position.y-groundH(car.x,car.z)>120? MPN_AIR+150 : MPN_R+150;
  for(const [g,q] of M){ const r=MPN.rec.get(g); if(!r || r.own!==R.id || r.ep!==q[1]) continue; const t=q[2], p=a && a.nm && a.nm.get(g)||q, d=Math.hypot(q[3]-car.x,q[4]-car.z); if(t===3 && q[8]&4) R.drv=true;
    if(d>(t===3? MPN_TR+300 : L)) continue; let o=MPN.obj.get(g); if(o && !o.mpg) continue;
    if(!o){ o=mpnMake(q); if(!o) continue; o.mpId=g; o.mpg={ x:q[3], z:q[4] }; MPN.obj.set(g,o); }
    o.mpE=q[1]; const G=o.mpg; G.a=p; G.b=q; G.k=Math.min(k,2.5); G.at=now; G.x=q[3]; G.z=q[4]; }
}
// cudzie NPC, ktoré u mňa ešte nestojí: voľné miesto v zozname, inak nové
function mpnMake(q){
  const t=q[2], x=q[3], z=q[4];
  if(t===0){ if(!TRAFFIC.ok) return null; const ty=q[10]; let C=TRAFFIC.cars.find(c=>!c.active && !c.park && !c.rival && !c.jacked && !c.sto && !c.mpId && mpnCarType(c)===ty); if(!C){ C=mpnNewCar(ty); if(!C) return null; }
    if(C.recolor){ if(q[11]) C.recolor(q[11]&0xffffff); } else if(!C.fixed) C.paint.color.setHex(q[11]&0xffffff);      // staršia verzia hry posiela pri Hummeri a Phantome 0
    dmgRepair(C.g); Object.assign(C,{ x, z, y:q[5], h:q[6], v:q[7], s:0, prevN:-1, lastN:-1, pts:null, kn:null, flat:null, crashV:0, yo:0, stuckT:0, shockT:0, brake:false, active:true }); C.g.visible=true; return C; }
  if(t===1){ const L=busNet && busNet.lines[q[5]]; if(!L) return null; let B=BUSES.find(b=>!b.active && !b.mpId); if(!B){ if(BUSES.length>=12) return null; B={ id:BUSES.length, mesh:makeBusMesh() }; BUSES.push(B); } busPlace(B,L,Math.max(0,Math.min(L.len,q[6]))); return B; }
  if(t===2){ if(!TRUCKS.ok) return null; let o=TRUCKS.list.find(u=>u.free && !u.mpId && u.M && u.M.style===q[11]); if(!o){ if(!TRUCK_STYLE.includes(q[11]) && q[11]!=='rampa' || TRUCKS.list.length>=14) return null; o=TRUCKS.list.find(u=>u.free && !u.M && !u.mpId); if(!o){ o={}; TRUCKS.list.push(o); } o.M=truckMakeModel(q[11]); o.g=o.M.g; o.tg=o.M.tg; truckRecolor(o.M.M); }
    const P=o.M.M; P.paint.color.setHex(q[12]&0xffffff); P.paintD.color.copy(truckShade(q[12]&0xffffff,.78)); P.paintHex=q[12]&0xffffff;
    Object.assign(o,{ free:false, active:true, R:null, s:0, k:0, x, z, y:q[5], h:q[6], hT:q[7], v:q[8], steerA:0, stuckT:0, brake:false, softT:0, avoidT:0, avoidA:0, near:1e9, my:undefined }); dmgRepair(o.g); dmgRepair(o.tg); o.g.visible=o.tg.visible=true; return o; }
  if(t===3){ const R=mpnRoute(q[5]), L=mpnTypes(); if(!R || typeof q[10]!=='string') return null; const cons=[...q[10]].map(c=>[L[c.toLowerCase().charCodeAt(0)-97],c<'a'? 1 : 0]); if(!cons.length || cons.length>26 || cons.some(c=>!c[0])) return null;
    const T=makeTrain(['861','813','362','754','freight','shunt'].includes(q[9])? q[9] : 'freight',cons,R,q[6]); T.v=q[7]; T.ns=0; TRAINS.moving.push(T); return T; }
  if(t===4){ const bvp=!!q[9]; let U=MPN.pol.find(u=>!u.active && !!u.bvp===bvp); if(!U){ if(MPN.pol.filter(u=>!!u.bvp===bvp).length>=(bvp? 4 : 12)) return null; U=bvp? mpnPolBvp() : mpnPolice(); if(!U) return null; MPN.pol.push(U); } Object.assign(U,{ active:true, x, z, y:q[5], h:q[6] }); U.K.group.visible=true; return U; }
  return null;
}
function mpnNewCar(ty){ if(TRAFFIC.cars.length>=60) return null; const C= ty===3? trafficMakePhantom() : ty===0? trafficMakeCar(CAR_MODELS.police.kit,TRAFFIC.cars.length) : trafficMakeHummer(ty===2? 'yellow' : 'eagle'); TRAFFIC.cars.push(C); return C; }
// hliadka, ktorá naháňa iného hráča: len model s majákmi, mňa si nevšíma
function mpnPolice(){
  const K=policeKit(); if(!K) return null; const map=new Map(), g=mpClone(K.group,map); g.visible=false; scene.add(g); dmgRepair(g);
  return { pol:true, active:false, K:{ group:g, mats:K.mats, wheels:K.wheels.map(w=>map.get(w)).filter(Boolean), steer:K.steer.map(w=>map.get(w)).filter(Boolean), wr:K.wr||.3, glow:null } };
}

function mpnPolBvp(){ const M=bvpModel(), g=new THREE.Group(); g.add(M.g); g.visible=false; scene.add(g); return { pol:true, bvp:true, active:false, off:[0,0], K:{ group:g, M } }; }

/* ---------- pohyb cudzích NPC (volajú ich slučky premávky) ---------- */
// i = index prvej hodnoty y v položke; poloha medzi dvoma správami, y podľa vozovky u mňa
function mpnPos(o, iy, ih, dt){ const G=o.mpg, a=G.a, b=G.b; if(!b) return false; const k=G.k, f=i=>a[i]+(b[i]-a[i])*k; o.x=f(3); o.z=f(4); o.h=mpnLerpA(a[ih],b[ih],k); if(Math.abs(o.y-b[iy])>3) o.y=b[iy]; o.y+=(surfaceH(o.x,o.z,o.y).h-o.y)*Math.min(1,dt*10); return true; }
function mpnCar(C, dt){
  if(C.kn || C.shockT>0 || C.crashV || C.flat){ mpnTake(C); return; }      // náraz alebo zásah u mňa: ďalej ho počítam ja
  if(!mpnPos(C,5,6,dt)) return; const b=C.mpg.b; C.v=b[7]; C.steerA=b[8]; C.brake=!!b[9];
}
function mpnBus(B, dt){
  const b=B.mpg.b; if(!b) return; const L=busNet.lines[b[5]]; if(!L) return; const G=B.mpg, a=G.a, same=a[5]===b[5], s=same? a[6]+(b[6]-a[6])*G.k : b[6];
  if(L!==B.L || Math.abs(s-B.s)>40) busPlace(B,L,Math.max(0,Math.min(L.len,s))); B.v=b[7]; B.s=Math.max(0,Math.min(L.len,s));
  const P=lineAt(L,B.s), T=B.trail, last=T[T.length-1], kx=1-Math.exp(-dt*5); B.x+=(P.x-B.x)*kx; B.z+=(P.z-B.z)*kx; if(Math.hypot(B.x-last.x,B.z-last.z)>.5){ T.push({ x:B.x, z:B.z }); if(T.length>40) T.shift(); }
}
function mpnTruck(t, dt){
  if(!mpnPos(t,5,6,dt)) return; const a=t.mpg.a, b=t.mpg.b; t.hT=mpnLerpA(a[7],b[7],t.mpg.k); t.v=b[8]; t.steerA=b[9]; t.brake=!!b[10];
  const kx=t.x-Math.cos(t.h)*TRC.KING, kz=t.z-Math.sin(t.h)*TRC.KING; t.tx=kx-Math.cos(t.hT)*TRV.AXLE; t.tz=kz-Math.sin(t.hT)*TRV.AXLE; t.mx=kx-Math.cos(t.hT)*TRV.KING; t.mz=kz-Math.sin(t.hT)*TRV.KING; truckPose(t,dt);
}
function mpnTrain(T, dt){
  if(T.gone || T.drv){ mpnTake(T); return; }      // zasiahnutý raketou, alebo som doň nastúpil
  const G=T.mpg, b=G.b; if(!b) return; const R=mpnRoute(b[5]); if(!R) return; const a=G.a, s= a[5]===b[5]? a[6]+(b[6]-a[6])*G.k : b[6], w=!!(b[8]&1), lev=!!(b[8]&2);
  if(R!==T.R){ T.R=R; T.s=s; if(b[10]!==mpnCons(T)){ T.cars.reverse(); for(const c of T.cars) c.flip=c.flip? 0 : 1; } }      // 362 v Leviciach obracia
  T.s=s; T.v=b[7]; T.other=!!(b[8]&4); const was=T.state; T.state=w? 'wait' : 'run';
  if(w && was!=='wait' && lev){ T.atLevice=true; paxArrive(T); } else if(!w && was==='wait' && T.atLevice){ T.atLevice=false; paxDepart(T); }      // cestujúci na stanici sú u každého vlastní
}
function mpnPolStep(dt){
  for(const U of MPN.pol){ if(!U.active || !U.mpg || !mpnPos(U,5,6,dt)) continue; const K=U.K, b=U.mpg.b, a=U.mpg.a; K.group.position.set(U.x,U.y,U.z); K.group.rotation.set(0,Math.PI/2-U.h,0);
    if(U.bvp){ const w=b[7]*Math.tan(b[8])/2.54*1.33, k=U.mpg.k; U.off[0]+=(b[7]-w)*dt; U.off[1]+=(b[7]+w)*dt; bvpTracks(K.M,U.off); K.M.tur.rotation.y=mpnLerpA(a[10],b[10],k); K.M.gun.rotation.x=-(a[11]+(b[11]-a[11])*Math.min(1,k)); continue; }
    if(!K.glow) policeGlow(K); policeBeacons(K); for(const w of K.wheels) w.rotation.x+=b[7]/K.wr*dt; for(const s of K.steer) s.rotation.y=-b[8]; }
}

/* ---------- prevzatie ---------- */
function mpnTake(o){
  const k=mpnKind(o), G=o.mpg; o.mpg=null; const r=MPN.rec.get(o.mpId), e=Math.max(o.mpE,r? r.ep : 0)+1; o.mpE=e; MPN.rec.set(o.mpId,{ ep:e, own:MP.id, t:performance.now() });
  if(k===0){ o.stuckT=0; if(!o.kn && !o.crashV && !trafficRejoin(o)) o.kn={ vx:Math.cos(o.h)*o.v, vz:Math.sin(o.h)*o.v, w:0, t:0 }; else if(o.crashV && !o.kn) o.kn={ vx:0, vz:0, w:0, t:0 }; }      // bez cesty v okolí sa zastaví a pokračuje ako po náraze
  else if(k===1){ const S=o.L.stops; o.ns=0; while(o.ns<S.length && S[o.ns]<o.s+(o.v<.5? -1.5 : 2)) o.ns++; o.stopT=0; o.layT=0; }
  else if(k===3){ const S=o.R.stops||[o.R.stopS], wait=o.state==='wait'; o.ns=0; while(o.ns<S.length && S[o.ns]+o.len/2<o.s-1) o.ns++; if(wait){ o.wait=6; o.extra=0; } }
}
// auto pokračuje po najbližšej hrane grafu ciest v smere, ktorým ide; false = nablízku žiadna nie je
function trafficRejoin(C){
  const G=TRAFFIC.G, fx=Math.cos(C.h), fz=Math.sin(C.h); let A=-1, B=-1, bs=7;
  for(let a=0;a<G.X.length;a++){ if(Math.abs(G.X[a]-C.x)>500 || Math.abs(G.Z[a]-C.z)>500) continue; const L=G.adj[a];
    for(let i=0;i<L.length;i+=2){ const b=L[i], dx=G.X[b]-G.X[a], dz=G.Z[b]-G.Z[a], l=Math.hypot(dx,dz)||1, c=(dx*fx+dz*fz)/l; if(c<.4) continue; const s=pointSegDist(C.x,C.z,G.X[a],G.Z[a],G.X[b],G.Z[b])+(1-c)*3; if(s<bs){ bs=s; A=a; B=b; } } }
  if(A<0) return false; const E=trafficEdgeInfo(G.X[A],G.Z[A],G.X[B],G.Z[B]), dx=G.X[B]-G.X[A], dz=G.Z[B]-G.Z[A], l=Math.hypot(dx,dz)||1, x=G.X[B]-dz/l*E.lane, z=G.Z[B]+dx/l*E.lane, d=Math.hypot(x-C.x,z-C.z);
  C.pts=[{ x:C.x, z:C.z, c:0, v:E.v, vmax:99 },{ x:d>1? x : C.x+fx, z:d>1? z : C.z+fz, c:Math.max(1,d), v:E.v, vmax:99 }]; C.prevN=A; C.lastN=B; C.s=0; C.kn=null;
  for(let i=0;i<4;i++) if(!trafficExtend(C)) break; return true;
}
// raz za snímku: zrušené a opustené NPC, čas semaforov
function mpnUpdate(dt){
  const now=performance.now(); SIG.t=((Date.now()+MP.skew)/1000)%(SIG_T*1000);
  for(const [g,o] of MPN.obj){
    if(o.pol){ if(!o.mpg) MPN.obj.delete(g); }
    else if(o.K && o.K.group && o.path!==undefined){ if(!POLICE.units.includes(o) && !POLICE.left.includes(o)) mpnUntag(o); continue; }      // moja hliadka, ktorá už nejde
    else if(!mpnAlive(o)){ mpnDrop(o); continue; }
    const G=o.mpg; if(!G || now-G.at<400) continue;
    const r=MPN.rec.get(g), P=r && MP.P.get(r.own); if(P && !P.pause){ mpnRemove(o); continue; }      // majiteľ ho už neposiela
    if(o.pol || mpnKind(o)===2){ if(now-G.at>1200) mpnRemove(o); continue; }      // kamión má trasu len u majiteľa, hliadka patrí k nemu
    const x=o.cars? o.cars[0].cx : o.x, z=o.cars? o.cars[0].cz : o.z, me=Math.hypot(car.x-x,car.z-z); let mine=me<(o.cars? MPN_TR : MPN_R);
    if(mine) for(const Q of MP.P.values()) if(Q.has && !Q.pause){ const d=Math.hypot(Q.x-x,Q.z-z); if(d<me-.01 || Math.abs(d-me)<=.01 && Q.id<MP.id){ mine=false; break; } }
    if(mine) mpnTake(o); else if(now-G.at>2500) mpnRemove(o); }
  if(now>MPN.sweepT){ MPN.sweepT=now+5000; for(const [g,r] of MPN.rec) if(now-r.t>30000 && !MPN.obj.has(g)) MPN.rec.delete(g); }
  mpnPolStep(dt);
}
// koniec spojenia: autá, autobusy a vlaky jazdia ďalej ako moje, kamióny a hliadky zmiznú
function mpnReset(){
  for(const o of [...MPN.obj.values()]){ if(o.mpg){ if(o.pol || mpnKind(o)===2) mpnRemove(o); else mpnTake(o); } o.mpId=0; }
  MPN.obj.clear(); MPN.rec.clear(); MPN.dead.clear(); MPN.sent.clear();
}
