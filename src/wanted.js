'use strict';
// Levice 3D – hviezdičky naháňačky (want*): čím dlhšie a čím horšie, tým silnejšie jednotky
/* Trestné body (WANT.heat) pribúdajú za zločiny aj za čas naháňačky, z nich je 1 až 5 hviezd:
   1 = jedna hliadka · 2 = až tri hliadky · 3 = vrtuľník · 4 = BVP · 5 = dve BVP a dve stíhačky. Po úteku, zatknutí alebo smrti sa vynulujú.
   V misiách príbehu a v historickom svete hviezdy nie sú, tam políciu riadi misia. Všetky čísla sú herný odhad. */
const WANT_LV=[0,0,5,12,22,35], WANT_T=15;      // body pre 1.–5. hviezdu; za každých WANT_T s naháňačky 1 bod
const WANT={ heat:0, s:0, el:null, kits:[], bvpT:0, jets:[], jetT:0, snd:null };
const WANT_MSG=['','','Dve hviezdy – prichádzajú posily','Tri hviezdy – pridáva sa vrtuľník','Štyri hviezdy – ide po tebe BVP','Päť hviezd – letia na teba stíhačky'];
const _wnA=new THREE.Vector3(), _wnB=new THREE.Vector3(), _wnE=new THREE.Euler();
function wantOn(){ return POLICE.on && !STO.on && !HIST_ON(); }
// zločin za k bodov; ťažký (od 4 bodov) privolá políciu, aj keď ešte nikoho nehľadá
function wantCrime(k, crime, txt){
  if(STO.on || HIST_ON()) return; if(!POLICE.on){ if(k<4 || !crime || state!=='drive' || JET.on || ARMS.noAlarm) return; startPolice({ crime, why:txt||'Páchaš zločiny' }); if(!POLICE.on) return; }
  WANT.heat+=k;
}
// volá startPolice
function wantStart(opt){ WANT.heat=opt && opt.phantom? WANT_LV[3] : opt && opt.max===1? 0 : WANT_LV[2]; WANT.s=1; if(WANT.heat) WANT.s=wantLevel(); WANT.bvpT=0; WANT.jetT=6; WANT.radio=null; }
function wantLevel(){ let s=1; for(let i=2;i<=5;i++) if(WANT.heat>=WANT_LV[i]) s=i; return s; }
// volá loop po updatePolice
function wantStep(dt, live){
  const W=WANT, on=wantOn(); if(!on && W.s){ W.s=0; W.heat=0; W.radio=null; }
  if(on && live){ W.heat+=dt/WANT_T; const s=wantLevel(); if(s>W.s) showMsg(WANT_MSG[s],2600); if(s>=4 && W.s<4) W.radio={ i:0, t:.8 }; W.s=s; if(W.radio && prdTalk(W.radio,dt)) W.radio=null; if(!POLICE.phantom) POLICE.MAX=s>1? 3 : 1;
    const n=s>=5? 2 : s>=4? 1 : 0; if(POLICE.units.filter(U=>U.bvp).length<n && !W.radio && (W.bvpT-=dt)<=0){ W.bvpT=25; wantBvpSpawn(); }
    for(const U of POLICE.units) if(U.bvp) wantBvpStep(U,dt); }
  wantJets(on && live && W.s>=5,dt,live); wantHud(on? W.s : 0);
}
function wantHud(s){
  let e=WANT.el; if(!e){ if(!s) return; e=WANT.el=document.createElement('div'); e.id='wanted'; for(let i=0;i<5;i++) e.innerHTML+=uiIcon('star'); document.getElementById('chase').after(e); }
  if(e._s===s) return; e._s=s; e.classList.toggle('on',s>0); [...e.children].forEach((c,i)=>c.classList.toggle('full',i<s)); e.setAttribute('aria-label','Hviezdy: '+s+' z 5');
}

/* ---------- BVP v naháňačke: hliadka v POLICE.units s vlastným modelom (U.bvp), jazdí cez driveUnit ---------- */
function wantBvpSpawn(){
  const i=[0,1].find(i=>!POLICE.units.some(U=>U.K===WANT.kits[i])); if(i===undefined) return; let K=WANT.kits[i];
  if(!K){ const M=bvpModel(), g=new THREE.Group(); g.add(M.g); g.visible=false; scene.add(g); const no=()=>({ visible:false }); K=WANT.kits[i]={ group:g, M, wheels:[], steer:[], mats:{}, glow:[no(),no()] }; }
  const U=spawnPoliceUnit(K); if(!U) return; Object.assign(U,{ bvp:true, hp:60, cd:3, n:0, ty:0, gp:0, off:[0,0], v:3 });
}
function wantBvpStep(U, dt){
  const M=U.K.M, dx=car.x-U.x, dz=car.z-U.z, d=Math.hypot(dx,dz); if(d<250){ const w=U.v*Math.tan(U.steer)/2.54*1.33; U.off[0]+=(U.v-w)*dt; U.off[1]+=(U.v+w)*dt; bvpTracks(M,U.off); }
  const y=(FOOT.on? 1 : .9), lead=d/300, tx=dx+car.vx*lead, tz=dz+car.vz*lead, mx=dt*1.3, dY=angWrap(angWrap(U.h-Math.atan2(tz,tx))-U.ty), wp=Math.max(-.12,Math.min(1.1,Math.atan2(car.y+y-U.y-2.1,d)));      // pomalšia veža ako hráčova: dá sa jej uhnúť
  if(!U.sq && d<75 && d>8 && !JET.on && !FOOT.dead && !safeHidden() && Math.hypot(car.vx,car.vz)<14 && policeClear(U,d)){ U.sq=1; U.sqT=.5; U.hold=7; }      // výsadok raz z každého BVP; za rýchlym autom nezastaví
  if(U.hold>0){ U.hold-=dt; if(Math.abs(U.v)<.3 && U.sq<=MIL_N && (U.sqT-=dt)<=0){ U.sqT=.5; copTroop(U,U.sq-1); if(U.sq++>=MIL_N) U.hold=2.5; } }
  U.ty+=Math.max(-mx,Math.min(mx,dY)); U.gp+=Math.max(-mx,Math.min(mx,wp-U.gp)); M.tur.rotation.y=U.ty; M.gun.rotation.x=-U.gp;
  U.cd-=dt; if(U.cd>0 || Math.abs(dY)>.08 || JET.on || FOOT.dead) return; if(!U.n){ if(d>200 || d<6 || safeHidden() || !policeClear(U,d)){ U.cd=.4; return; } U.n=4; }
  U.n--; U.cd=U.n? .24 : 3.2+Math.random()*1.5; M.muz[0].getWorldPosition(_wnA); _wnB.set(car.x+car.vx*lead,car.y+y,car.z+car.vz*lead).sub(_wnA).normalize();
  const R=armsFire({ x:_wnA.x, y:_wnA.y, z:_wnA.z, d:_wnB, v:300, g:0, dmg:4, blast:2, own:'enemy', spr:.03+Math.min(.03,Math.hypot(car.vx,car.vz)*.0012), life:1.4, col:0xff9a50, len:14, safe:.024, who:'granát z BVP' }); R.car=5; R.foot=13; mpsPolice('cannon',R);
  armsFlash(_wnA.x,_wnA.y,_wnA.z,2,.05); armsSound('cannon',U.x,U.z,1);
}
// zásah zbraňou hráča (arms.js); pištoľ pancier neprestrelí
function wantBvpHit(U, dmg, at, own){
  if(own==='enemy' || dmg<1.5 || !POLICE.units.includes(U)) return; U.hp-=dmg; if(U.hp>0) return;
  POLICE.units.splice(POLICE.units.indexOf(U),1); const W=rescueWreck([U.K.group],{ x:U.x, z:U.z, y:U.y, h:U.h, hl:3.4, hw:1.58, ht:2.2 },1); if(W) W.burn=.6; U.K.group.visible=false;
  footBoom(new THREE.Vector3(U.x,U.y+1,U.z)); mpsBoom(U.x,U.y+1,U.z); WANT.bvpT=30; showMsg('BVP zničené',1800); wantCrime(6);
}

/* ---------- stíhačky: dva MiG-29 v náteroch z police-migs.js striedavo nalietavajú na hráča ---------- */
const WANT_V=190, WANT_S=2600;      // m/s, polovica dĺžky náletu (m)
function wantJetsBuild(){
  if(WANT.jets.length || !JET.group) return; pmgBuild();
  PMG.list.forEach((T,i)=>{ const g=T.g.clone(true); g.visible=false; g.name='stíhačka naháňačky '+(i+1); scene.add(g); const J={ g, st:'off', t:0, s:0, h:0, x:0, z:0, y:0, rk:i, n:0, cd:0, hp:14, pos:new THREE.Vector3(), prev:new THREE.Vector3(), vel:new THREE.Vector3() };
    J.T={ side:'enemy', off:true, x:0, y:0, z:0, h:0, hl:8, hw:4.5, ht:3, hit:(dmg,at,d,R)=>{ if(R && R.own==='enemy' || J.st!=='run') return; J.hp-=dmg; if(J.hp<=0){ J.st='fall'; J.T.off=true; footBoomFx(J.pos,1.4); mpsBoom(J.pos.x,J.pos.y,J.pos.z); showMsg('Stíhačka zostrelená',2200); wantCrime(6); } } }; WANT.jets.push(J); });
}
function wantJets(on, dt, live){
  const W=WANT; if(on && !JET.on && !wbdOn()){ if(!W.jets.length) wantJetsBuild(); W.jetT-=dt; if(W.jetT<=0){ const J=W.jets.find(J=>J.st==='off'); if(J){ W.jetT=6; wantRun(J); } } }
  let near=mprJetNear(); if(!W.jets.length && near>1e8 && !W.snd) return;      // aj stíhačky, ktoré idú po inom hráčovi
  for(const J of W.jets){ if(J.st==='off') continue; if(state==='menu'){ J.st='off'; J.g.visible=false; J.T.off=true; continue; } if(state!=='paused') wantFly(J,dt,on && live); if(J.st!=='off') near=Math.min(near,J.pos.distanceTo(camera.position)); }
  wantJetSound(state==='paused' || state==='menu'? 1e9 : near);
}
function wantRun(J){ J.h=Math.random()*Math.PI*2; J.s=-WANT_S; J.x=car.x; J.z=car.z; J.y=car.y; J.hp=14; J.rk++; J.n=J.rk%2? 2 : 30; J.cd=0; J.st='run'; J.first=true; J.g.visible=true; J.T.off=false; ARMS.targets.add(J.T); }
function wantFly(J, dt, fire){
  if(J.st==='fall'){ J.vel.y-=9.81*dt; J.pos.addScaledVector(J.vel,dt); J.roll=(J.roll||0)+dt*3; if((J.em=(J.em||0)-dt)<=0){ J.em=.05; armsPuff(J.pos.x,J.pos.y,J.pos.z,0x2a2624,2,6,2,.5,.7); }
    if(J.pos.y<groundH(J.pos.x,J.pos.z)+1){ footBoomFx(J.pos,2); mpsBoom(J.pos.x,J.pos.y,J.pos.z); J.st='off'; J.g.visible=false; ARMS.targets.delete(J.T); WANT.jetT=Math.max(WANT.jetT,20); return; } wantPose(J,J.roll); return; }
  const c=Math.cos(J.h), z=Math.sin(J.h); J.s+=WANT_V*dt; if(J.s<-900){ const k=Math.min(1,dt*1.5); J.x+=(car.x+car.vx*4-J.x)*k; J.z+=(car.z+car.vz*4-J.z)*k; J.y+=(car.y-J.y)*k; }      // do 900 m sa ešte stáča za hráčom
  const x=J.x+c*J.s, q=J.z+z*J.s; let gr=J.y; for(const a of [0,250,600]) gr=Math.max(gr,groundH(x+c*a,q+z*a)); const want=gr+75+300*Math.min(1,Math.pow(Math.abs(J.s)/1700,1.4));
  J.prev.copy(J.pos); J.pos.set(x,J.first? want : J.pos.y+Math.max(-70*dt,Math.min(110*dt,want-J.pos.y)),q); if(J.first){ J.first=false; J.prev.copy(J.pos).addScaledVector(_wnA.set(c,0,z),-1); } if(dt>0) J.vel.subVectors(J.pos,J.prev).divideScalar(dt); if(J.vel.lengthSq()>9e4) J.vel.set(c*WANT_V,0,z*WANT_V);
  Object.assign(J.T,{ x:J.pos.x, y:J.pos.y-1.4, z:J.pos.z, h:J.h }); ARMS.targets.add(J.T); wantPose(J,0);
  if(J.s>WANT_S){ J.st='off'; J.g.visible=false; J.T.off=true; ARMS.targets.delete(J.T); return; }
  if(!fire || JET.on || J.n<=0 || J.s<(J.rk%2? -760 : -620) || J.s>-140 || FOOT.dead || safeHidden() || (J.cd-=dt)>0) return;
  const rk=J.rk%2===1; J.n--; J.cd=rk? .7 : .07; _wnA.set(J.pos.x+c*9,J.pos.y-1,J.pos.z+z*9); const v=rk? 330 : 700, t=_wnA.distanceTo(_wnB.set(car.x,car.y+1,car.z))/v*.9; _wnB.x+=car.vx*t; _wnB.z+=car.vz*t; _wnB.sub(_wnA).normalize();      // predsun len čiastočný – kto ide rýchlo, ujde
  const R=armsFire({ x:_wnA.x, y:_wnA.y, z:_wnA.z, d:_wnB, v, g:0, dmg:rk? 14 : 2, blast:rk? 6 : 0, own:'enemy', spr:rk? .006 : .009, life:4, col:rk? 0xffb070 : 0xffc870, len:rk? 7 : 16, kind:rk? 'rocket' : 'gun', mesh:rk? jetMissileMesh(false) : null, who:'stíhačka' }); R.car=rk? 20 : 4; R.foot=rk? 38 : 12; mpsPolice(rk? 'rocket' : 'gsh30',R);
  armsFlash(_wnA.x,_wnA.y,_wnA.z,rk? 4 : 2.5,.06); armsSound(rk? 'launch' : 'cannon',J.pos.x,J.pos.z,rk? 3 : 2); if(rk) showMsg('Stíhačka odpálila raketu, uhni',1400);
}
function wantPose(J, roll){ const v=J.vel, l=v.length()||1; J.g.position.copy(J.pos); J.g.quaternion.setFromEuler(_wnE.set(-Math.asin(Math.max(-1,Math.min(1,v.y/l))),Math.atan2(v.x,v.z),roll,'YXZ')); }
// hukot prúdového motora podľa vzdialenosti: jedna slučka šumu pre obe
function wantJetSound(d){
  const c=audio.ctx; if(!c) return; let S=WANT.snd; const vol=d>2500 || audio.muted? 0 : .5*Math.min(1,130/(d+40));
  if(!S){ if(!vol) return; const n=c.sampleRate*2, b=c.createBuffer(1,n,c.sampleRate), a=b.getChannelData(0); let l=0; for(let i=0;i<n;i++){ l=l*.93+(Math.random()*2-1)*.07; a[i]=l*3.2; } for(let i=0;i<2000;i++) a[i]=a[i]*i/2000+a[n-2000+i]*(1-i/2000);
    const s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); s.buffer=b; s.loop=true; s.loopEnd=2-2000/c.sampleRate; f.type='lowpass'; g.gain.value=0; s.connect(f); f.connect(g); g.connect(audio.master); s.start(); S=WANT.snd={ s, f, g }; }
  S.g.gain.setTargetAtTime(vol,c.currentTime,.08); S.f.frequency.setTargetAtTime(500+2600*Math.min(1,220/(d+60)),c.currentTime,.1);
  if(!vol){ S.t=(S.t||0)+1; if(S.t>120){ S.s.stop(); S.g.disconnect(); WANT.snd=null; } } else S.t=0;
}
