'use strict';
// Levice 3D – strely, rakety a výbuchy ostatných hráčov v online voľnej jazde (mps*)
/* Kto strieľa, pošle len odkiaľ, kam a čím; u ostatných letí čisto obrazová strela (R.vis v arms.js) – zastaví ju dom, zem aj auto,
   ale nič nepoškodí, zásahy počíta len strelec (hráčom ich posiela mp-damage.js). Riadené rakety majú dráhu podľa cieľa strelca, tie posielajú priebežne svoju polohu a na konci výbuch.
   Položky idú medzi položkami premávky (server ich len prepustí) a opakujú sa pol sekundy, lebo server z jedného hráča posiela ďalej len poslednú správu.
   Strela 6: [id, 1, 6, x, z, y, druh, smer, sklon, rýchlosť, počet, trvanie dávky, vek] · raketa 7: [id, 1, 7, x, z, y, druh, smer, sklon, rýchlosť, vek, koniec]
   koniec: 0 letí, 1 výbuch, 2 zmizla. Pri pištoli a samopale je „rýchlosť“ dĺžka letu po miesto zásahu. */
const MPS={ q:[], own:[], rq:[], fly:new Map(), seen:new Map(), rk:[], seq:0, snd:{} };
const MPS_ID=6e11, MPS_FAR=7000, MPS_KEEP=500;      // MPS_ID: mimo čísel NPC, aby si ich ani staršia verzia hry s ničím nepomýlila
// snd [zvuk, hlasitosť], fl = veľkosť záblesku pri ústí, g = tiaž, foot = okamžitý zásah, mis = raketa s priebežnou polohou
const MPS_T=[
  { k:'pistol', foot:1, col:0xffd890, len:7, snd:['rifle',1], fl:.5 },
  { k:'smg', foot:1, col:0xffd890, len:7, snd:['mg',1], fl:.45 },
  { k:'mg', col:0xffe0a0, len:9, life:2.6, snd:['mg',1], fl:.8 },
  { k:'cannon', col:0xff9a50, len:16, life:2.6, blast:2.6, snd:['cannon',1], fl:2 },
  { k:'bmg', col:0xff7a48, len:14, life:2.6, snd:['bmg',1], fl:1.1 },
  { k:'rocket', col:0xffb070, len:7, life:6, g:2, blast:6, mesh:.3, snd:['launch',.8], fl:1.8 },
  { k:'wbd', col:0xffd890, len:16, life:1.7, snd:['mg',.8], fl:.55 },
  { k:'shell', col:0xff9a50, len:18, life:1.8, blast:2.2, snd:['bmg',1], fl:.8 },
  { k:'bomb', col:0, len:0, life:25, blast:12, bomb:1 },
  { k:'gsh23', col:0xffc870, len:15, life:2.8, snd:['bmg',1.2], fl:.9 },
  { k:'gsh30', col:0xffc870, len:17, life:2.8, snd:['cannon',1], fl:1.3 },
  { k:'atgm', mis:1, big:0, sc:.55, blast:.8, snd:['launch',1] },
  { k:'r73', mis:1, big:0, sc:1, blast:1.4, snd:['launch',1.4] },
  { k:'r27', mis:1, big:1, sc:1, blast:1.4, snd:['launch',1.4] } ];
const MPS_K={}; MPS_T.forEach((T,i)=>MPS_K[T.k]=i);
const _msP=new THREE.Vector3(), _msD=new THREE.Vector3(), _msZ=new THREE.Vector3(0,0,1);
const mpsId=()=>MPS_ID+MP.id*1e4+(MPS.seq=(MPS.seq+1)%1e4), mpsR=(v,k)=>Math.round(v*k)/k;

/* ---------- moje výstrely ---------- */
// kým nikto nie je na dohľad, nič sa neposiela
function mpsSee(x, z){ if(!MP.ok) return false; for(const P of MP.P.values()) if(P.has && !P.pause && Math.abs(P.x-x)<MPS_FAR && Math.abs(P.z-z)<MPS_FAR) return true; return false; }
function mpsAng(d){ const l=Math.hypot(d.x,d.y,d.z)||1; return [mpsR(Math.atan2(d.z,d.x),1e4),mpsR(Math.asin(Math.max(-1,Math.min(1,d.y/l))),1e4)]; }
// rany toho istého druhu od posledného odoslania sa spoja do jednej dávky
function mpsAdd(ty, p, d, v, join){
  if(!mpsSee(p.x,p.z)) return; const now=performance.now(), L=MPS.q[MPS.q.length-1];
  if(join && L && !L.sent && L.ty===ty && now-L.t<250){ L.n++; L.dur=now-L.t; return; }
  MPS.q.push({ t:now, ty, n:1, dur:0, sent:false, q:[mpsId(),1,6,mpsR(p.x,100),mpsR(p.z,100),mpsR(p.y,100),ty,...mpsAng(d),mpsR(v,10)] }); if(MPS.q.length>40) MPS.q.shift();
}
// volá armsFire: zbrane BVP, vrtuľníka a historických lietadiel
function mpsShot(R){
  if(!MP.ok) return; if(R.kind==='atgm'){ mpsLaunch(R,'atgm'); return; }
  const k= R.kind==='bomb' || R.kind==='rocket' || R.kind==='shell'? R.kind : carKey==='mi8'? 'bmg' : carKey==='bvp'? (R.blast? 'cannon' : 'mg') : 'wbd';
  mpsAdd(MPS_K[k],R.p,R.v,R.v.length(),!R.blast);
}
function mpsFoot(wpn, a, b){ if(MP.ok) mpsAdd(wpn==='smg'? 1 : 0,a,_msD.subVectors(b,a),a.distanceTo(b)); }      // volá footShoot: z ústia do miesta zásahu
function mpsGun(mig, p, v, age){ if(MP.ok) mpsAdd(MPS_K[mig? 'gsh30' : 'gsh23'],_msP.copy(p).addScaledVector(v,-age),v,v.length(),true); }      // volá l39GunShot
// výstrel policajného BVP, vrtuľníka alebo stíhačky, ktoré idú po mne
function mpsPolice(k, R){ if(MP.ok) mpsAdd(MPS_K[k],R.p,R.v,R.v.length(),k==='gsh30' || k==='bmg'); }
// výbuch na mieste (zničené policajné BVP, zostrelená stíhačka): posiela sa ako raketa, ktorá práve dopadla
function mpsBoom(x, y, z){ if(!mpsSee(x,z)) return; const id=mpsId(), ty=MPS_K.r73; MPS.own.push({ M:null, id, ty, end:1, t:performance.now(), last:[id,1,7,mpsR(x,100),mpsR(z,100),mpsR(y,100),ty,0,0,0] }); }
// raketa s priebežnou polohou: M = { pos, dir, V, on } z jet.js alebo strela { p, v, dead } z arms.js
function mpsLaunch(M, k){ if(!mpsSee(car.x,car.z) && !(JET.on && mpsSee(JET.pos.x,JET.pos.z))) return; mpsEnd(M,null); MPS.own.push({ M, id:mpsId(), ty:MPS_K[k], end:0, t:0, last:null }); }
function mpsEnd(M, p){ for(const F of MPS.own) if(F.M===M && !F.end){ F.end=p? 1 : 2; F.t=performance.now(); if(p && F.last){ F.last[3]=mpsR(p.x,100); F.last[4]=mpsR(p.z,100); F.last[5]=mpsR(p.y,100); } else if(p){ F.last=[F.id,1,7,mpsR(p.x,100),mpsR(p.z,100),mpsR(p.y,100),F.ty,0,0,0]; } } }
// volá mpnItems pri každom odosielaní
function mpsItems(out, now){
  MPS.q=MPS.q.filter(S=>now-S.t-S.dur<MPS_KEEP); for(const S of MPS.q.slice(-24)){ S.sent=true; out.push([...S.q,Math.min(30,S.n),Math.round(S.dur),Math.max(0,Math.round(now-S.t))]); }
  MPS.own=MPS.own.filter(F=>!F.end || now-F.t<MPS_KEEP);
  for(const F of MPS.own.slice(-12)){ const M=F.M;
    if(!F.end){ if(M.pos? !M.on : M.dead){ F.end=2; F.t=now; } else{ const p=M.pos||M.p, d=M.dir||M.v; F.last=[F.id,1,7,mpsR(p.x,100),mpsR(p.z,100),mpsR(p.y,100),F.ty,...mpsAng(d),mpsR(M.pos? M.V : M.v.length(),10)]; } }
    if(F.last) out.push([...F.last,F.end? Math.max(0,Math.round(now-F.t)) : 0,F.end]); }
}

/* ---------- výstrely ostatných ---------- */
// volá mpnRecv; s = stav, s ktorým položka prišla (jeho čas je podľa hodín strelca)
function mpsRecv(R, q, s){
  const T=MPS_T[q[6]], now=performance.now(); if(!T || document.hidden || q.length<12 || q.some(v=>typeof v!=='number')) return;
  if(q[2]===6){
    if(T.mis || q.length<13 || MPS.seen.has(q[0])) return; for(const [g,t] of MPS.seen) if(now-t>5000) MPS.seen.delete(g); else break; MPS.seen.set(q[0],now);
    if(MPS.rq.length<120) MPS.rq.push({ R, T, q, t:s[0]-q[12], i:0, n:Math.max(1,Math.min(30,q[10]|0)), dur:Math.max(0,Math.min(400,q[11])) }); return; }
  if(!T.mis) return; let F=MPS.fly.get(q[0]); if(!F){ if(MPS.fly.size>=40) return; MPS.fly.set(q[0],F={ R, T, buf:[], m:null, em:0, at:now, done:false }); }
  if(F.done) return; const t=s[0]-q[10], L=F.buf[F.buf.length-1]; if(L && (t<=L.t || L.end)) return; F.at=now; F.buf.push({ t, x:q[3], z:q[4], y:q[5], a:q[7], p:q[8], v:Math.max(0,Math.min(1200,q[9])), end:q[11] }); if(F.buf.length>30) F.buf.shift();
}
function mpsDir(a, p){ return _msD.set(Math.cos(a)*Math.cos(p),Math.sin(p),Math.sin(a)*Math.cos(p)); }
// modely rakiet sa po dopade použijú znova
function mpsMesh(big, sc){ let m=MPS.rk.find(o=>!o.parent && o.userData.big===big); if(!m){ m=jetMissileMesh(!!big); m.userData.big=big; MPS.rk.push(m); } m.scale.setScalar(sc); scene.add(m); m.visible=true; return m; }
function mpsSound(T, x, z){ const now=performance.now(), k=T.snd[0]; if(now-(MPS.snd[k]||0)<55) return; MPS.snd[k]=now; armsSound(k,x,z,T.snd[1]); }
function mpsOne(S, k){
  const { R, T, q }=S; if(!k){ S.ox=R.x; S.oy=R.y; S.oz=R.z; } const x=q[3]+R.x-S.ox, y=q[5]+R.y-S.oy, z=q[4]+R.z-S.oz;      // ďalšie rany dávky vychádzajú z miesta, kam sa strelec medzitým posunul
  if(Math.hypot(x-camera.position.x,z-camera.position.z)>MPS_FAR) return; const d=mpsDir(q[7],q[8]), v=Math.max(1,Math.min(1500,q[9])), V=T.foot? 420 : v;
  const o=armsFire({ x, y, z, d, v:V, g:T.foot? 0 : T.g===undefined? 9.81 : T.g, own:'friend', blast:T.blast||0, spr:S.n>1? .005 : 0, life:T.foot? Math.min(v+1.5,330)/V : T.life, col:T.col, len:T.len, kind:T.bomb? 'bomb' : T.mesh? 'rocket' : 'gun', trace:!T.bomb, mesh:T.mesh? mpsMesh(0,T.mesh) : T.bomb? wbdBombMesh(1) : null, safe:.012 }); o.vis=true;
  if(T.fl) armsFlash(x,y,z,T.fl,.06); if(T.snd) mpsSound(T,x,z);
}
function mpsFree(F){ if(F.m){ scene.remove(F.m); F.m=null; } }
// volá mpUpdate po posunutí ostatných hráčov
function mpsUpdate(dt, now){
  const Q=MPS.rq; for(let i=Q.length-1;i>=0;i--){ const S=Q[i], R=S.R, t=now-R.off-(R.near? 0 : MP_LAG)-S.t; if(t>1500 || !R.has || MP.P.get(R.id)!==R){ Q.splice(i,1); continue; }      // strelec sa kreslí s oneskorením, výstrel tiež
    while(S.i<S.n && t>=(S.n>1? S.dur*S.i/(S.n-1) : 0)){ mpsOne(S,S.i); S.i++; } if(S.i>=S.n) Q.splice(i,1); }
  for(const [id,F] of MPS.fly){
    if(now-F.at>1500){ mpsFree(F); MPS.fly.delete(id); continue; } if(F.done) continue; const B=F.buf, t=now-F.R.off-MP_LAG; if(t<B[0].t) continue;
    while(B.length>1 && B[1].t<=t) B.shift(); const a=B[0], b=B[1];
    if(a.end){ mpsFree(F); F.done=true; if(a.end===1){ footBoomFx(_msP.set(a.x,a.y,a.z),F.T.blast); fuelBlastNear(_msP,12,true); } continue; }      // záznam ostane, kým sa koniec opakuje
    if(b){ const k=(t-a.t)/(b.t-a.t); _msP.set(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,a.z+(b.z-a.z)*k); _msD.set(b.x-a.x,b.y-a.y,b.z-a.z); if(_msD.lengthSq()<.01) mpsDir(a.a,a.p); }
    else{ const e=Math.min(.4,(t-a.t)/1000); _msP.set(a.x,a.y,a.z).addScaledVector(mpsDir(a.a,a.p),a.v*e); }      // správa mešká: chvíľu ide rovno
    if(!F.m){ F.m=mpsMesh(F.T.big,F.T.sc); mpsSound(F.T,_msP.x,_msP.z); }
    F.m.position.copy(_msP); F.m.quaternion.setFromUnitVectors(_msZ,_msD.normalize());
    if((F.em-=dt)<=0){ F.em=.06; const s=F.T.sc; armsPuff(_msP.x,_msP.y,_msP.z,0xe6e6e2,1.6*s,6*s,1.6,.5,.55); } }
}
function mpsReset(){ for(const F of MPS.fly.values()) mpsFree(F); MPS.fly.clear(); MPS.rq.length=0; MPS.q.length=0; MPS.own.length=0; MPS.seen.clear(); }
