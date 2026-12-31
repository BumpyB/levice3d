'use strict';
// Levice 3D – motory cudzích vozidiel pri prejazde okolo hráča (pby*): NPC autá, hliadky, záchranári a vozidlá online hráčov
/* Štyri najbližšie vozidlá (na mobile dve) znejú naraz, každé svojím motorom (ENGINE_PROFILES, EVC). Hlas = generátor motora + hluk pneumatík
   → oneskorenie podľa vzdialenosti → útlm výšok a hlasitosť → strana. Oneskorenie (cesta zvuku 343 m/s) dáva zmenu výšky tónu pri míňaní samo.
   Lietadlá a vrtuľníky hráčov majú vlastné hlasy s ďalekým dosahom (PBY.air). Hlasitosti a dosahy sú herný odhad.
   Prímestský autobus, kamión, traktor, kombajn a vlaky majú vlastné slučky inde, mestské autobusy sú elektrické – počuť len pneumatiky. */
const PBY={ v:[], air:[], tb:{}, t:0, L:{ x:0, y:0, z:0 }, noise:null, ready:false };
const PBY_R=120, PBY_AIR_R=4500, PBY_C=343;

/* ---------- hlasy ---------- */
function pbyNoise(c){ if(PBY.noise) return PBY.noise; const n=c.sampleRate*2, b=PBY.noise=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=Math.random()*2-1; return b; }
function pbyLoop(c, buf, type, f, q, out){
  const s=c.createBufferSource(), fl=c.createBiquadFilter(), g=c.createGain(); s.buffer=buf; s.loop=true; fl.type=type; fl.frequency.value=f; fl.Q.value=q; g.gain.value=0;
  s.connect(fl); fl.connect(g); g.connect(out); s.start(0,Math.random()*buf.duration*.9); return { s, f:fl, g };
}
function pbyChain(c, maxDelay){
  const dl=c.createDelay(maxDelay), lp=c.createBiquadFilter(), g=c.createGain(), pan=c.createStereoPanner? c.createStereoPanner() : null;
  lp.type='lowpass'; lp.frequency.value=8000; g.gain.value=0; dl.connect(lp); lp.connect(g); if(pan){ g.connect(pan); pan.connect(audio.master); } else g.connect(audio.master);
  return { in:dl, dl, lp, g, pan, src:null, busy:0, maxD:maxDelay-.05 };
}
// volá initEngineSound, keď je AudioWorklet pripravený
function pbyInit(c){
  for(let i=0;i<(IS_TOUCH? 2 : 4);i++){
    const V=pbyChain(c,.6), n=V.n=new AudioWorkletNode(c,'engine-gen',{ numberOfInputs:0, outputChannelCount:[1] }), eq=V.eq=c.createBiquadFilter();
    eq.type='lowshelf'; eq.frequency.value=160; eq.gain.value=0; n.connect(eq); n.port.postMessage({ off:true });
    V.eng=c.createGain(); eq.connect(V.eng); V.eng.connect(V.in);
    V.tyre=pbyLoop(c,pbyNoise(c),'bandpass',800,.6,V.in); V.has={}; V.P=null; PBY.v.push(V);
  }
  PBY.ready=true;
}
// tabuľky motora: počítajú sa raz, každý hlas dostane svoju kópiu
function pbyTables(P){
  const k=P.sample; if(PBY.tb[k]!==undefined) return PBY.tb[k];
  const b=ENGINE_BANKS().find(q=>q[0]===k); return PBY.tb[k]= P.voice? evcTables(P.voice) : b? engineTables(k,b[1]) : null;
}
function pbyProfile(V, P){
  if(V.P===P) return; V.P=P; if(!P){ V.n.port.postMessage({ off:true }); return; }
  if(P.sample && !V.has[P.sample]){ const tb=pbyTables(P); if(tb) V.n.port.postMessage({ tables:tb }); V.has[P.sample]=true; }
  V.n.port.postMessage({ profile:P, off:false }); V.eq.gain.value=P.bassDb||0;
}

/* ---------- kto znie ---------- */
// druh NPC auta → vozidlo v CAR_MODELS
function pbyNpcKey(C){ return C.hummer? 'hummer' : C.phantom? 'phantom' : CAR_MODELS[C.key]? C.key : CAR_MODELS[C.kind]? C.kind : 'felicia'; }
function pbyList(){
  const L=PBY.L, out=[], add=(o,key,x,y,z,pen)=>{ const d=Math.hypot(x-L.x,(y-L.y)||0,z-L.z); if(d<PBY_R) out.push({ o, key, d:d+(pen||0) }); };
  if(!JET.on){
    for(const C of TRAFFIC.cars) if(C.active && !C.park && !C.jacked && !(C.pkd && Math.abs(C.v||0)<1)) add(C,pbyNpcKey(C),C.x,C.y,C.z);
    if(POLICE.on) for(const U of POLICE.units) add(U,U.bvp? 'bvp' : 'policia',U.x,U.y,U.z);
    for(const U of MPN.pol) if(U.active) add(U,U.bvp? 'bvp' : 'policia',U.x,U.y,U.z);
    for(const k in RESCUE.U){ const U=RESCUE.U[k]; if(U.st!=='off') add(U,k==='med'? 'ambul' : 'hasici',U.x,U.y,U.z); }
    for(const B of BUSES) if(B.active && B.L && !B.L.region) add(B,'ebus',B.x,B.y,B.z,15);
    for(const R of MP.P.values()) if(R.has && R.key && R.key[0]!=='@' && !R.air && !R.gone && R.key!=='vlak' && R.key!=='bmx') add(R,R.key,R.x,R.y,R.z,R.pause? 40 : 0);
  }
  return out;
}
function pbyAirList(){
  const L=PBY.L, out=[]; for(const R of MP.P.values()){ if(!R.has || !R.air || R.gone || R.pause || !R.key) continue; const d=Math.hypot(R.x-L.x,R.y-L.y,R.z-L.z); if(d<PBY_AIR_R) out.push({ o:R, key:R.key, d }); }
  return out;
}
// rozdelí hlasy najbližším; kto už znie, má prednosť, aby sa zvuk neprehadzoval
function pbyAssign(pool, list, now){
  for(const q of list) if(pool.some(V=>V.src===q.o)) q.d*=.7;
  list.sort((a,b)=>a.d-b.d); const pick=list.slice(0,pool.length);
  for(const V of pool) if(V.src && !pick.some(q=>q.o===V.src && q.key===V.key)) pbyFree(V,now);
  for(const q of pick){ if(pool.some(V=>V.src===q.o)) continue;
    const E=pool.filter(V=>!V.src && now>=V.busy); if(!E.length) break; const P=pbyProf(q.key), V=E.find(V=>V.P && V.P===P)||E[0];
    V.src=q.o; V.key=q.key; V.fresh=true; V.acc=0; V.gear=-1; V.st=0; V.hard=false; V.sp=0; V.load=-1; V.rpm=-1; }
}
function pbyFree(V, now){ V.src=null; V.busy=now+350; V.g.gain.setTargetAtTime(0,audio.ctx.currentTime,.07); }
function pbyProf(key){ const M=CAR_MODELS[key]; return M && ENGINE_PROFILES[M.engine]||null; }

/* ---------- jeden hlas ---------- */
// vzdialenosť, strana a oneskorenie; vráti vzdialenosť alebo -1, keď zdroj skočil na iné miesto
function pbyPlace(V, o, dt){
  const L=PBY.L, t=audio.ctx.currentTime, e=camera.matrixWorld.elements, dx=o.x-L.x, dy=(o.y-L.y)||0, dz=o.z-L.z, d=Math.hypot(dx,dy,dz), del=Math.min(V.maxD,d/PBY_C);
  const pan=Math.max(-.85,Math.min(.85,(dx*e[0]+dy*e[1]+dz*e[2])/Math.max(8,d)));
  if(V.fresh){ V.dl.delayTime.cancelScheduledValues(t); V.dl.delayTime.setValueAtTime(del,t); if(V.pan){ V.pan.pan.cancelScheduledValues(t); V.pan.pan.setValueAtTime(pan,t); } }
  else{ if(Math.abs(d-V.d)>40+700*dt) return -1; V.dl.delayTime.setTargetAtTime(del,t,.05); if(V.pan) V.pan.pan.setTargetAtTime(pan,t,.06); }
  V.d=d; return d;
}
// otáčky z rýchlosti: rovnaké prevody ako vozidlo hráča (updateTransmission), radí podľa zrýchlenia
function pbyRpm(V, key, P, v){
  const M=CAR_MODELS[key]; if(key==='felicia') return felRpm(v);
  if(!M.gears){ const w=v*52/M.maxSpeed; return Math.min(M.rpmMax,P.idle+(engineRpm(w)-850)*(M.rpmMax-P.idle)/(6400-850)); }
  const G=M.gears, R=M.rpmMax, at=g=>g===0? P.idle+Math.min(1,v/G[0])*(R-P.idle) : v/G[g]*R, g0=V.gear; V.hard= V.acc>2.5 || V.hard && V.acc>.6; const up=V.hard? .85 : .5, dn=V.hard? .45 : .2;
  if(V.st<=0 || V.gear<0){ if(V.gear<0) V.gear=0; while(V.gear<G.length-1 && at(V.gear)>R*up) V.gear++; while(V.gear>0 && at(V.gear)<R*dn && at(V.gear-1)<R*up*.95) V.gear--; if(V.gear!==g0) V.st=.9; }      // po preradení chvíľu drží stupeň, poloha zo siete trochu kolíše
  return Math.max(P.idle,Math.min(R,at(V.gear)));
}
function pbyCar(V, dt, k, now){
  const o=V.src, t=audio.ctx.currentTime, d=pbyPlace(V,o,dt); if(d<0 || d>PBY_R*1.1){ pbyFree(V,now); return; }
  const P=pbyProf(V.key), v=o.kn? 0 : o.has? Math.hypot(o.vx,o.vz) : Math.abs(o.v||0); if(V.fresh){ V.sp=v; V.fresh=false; pbyProfile(V,P); }
  V.sp0=V.sp; V.sp+=(v-V.sp)*Math.min(1,dt*8); if(dt>0) V.acc+=((V.sp-V.sp0)/dt-V.acc)*Math.min(1,dt*2.5); V.st-=dt;
  const q=Math.max(0,1-d/PBY_R), fall=20/(20+Math.max(0,d-4))*q;
  V.lp.frequency.setTargetAtTime(1200+9000*Math.exp(-d/45),t,.08);
  V.g.gain.setTargetAtTime(k*fall,t,.06);
  if(P){
    const load=Math.max(P.minLoad||0, o.brake || V.acc<-1.5? 0 : V.acc>.5? .9 : V.sp>1? .45 : .15), rpm=pbyRpm(V,V.key,P,V.sp);
    if(Math.abs(rpm-V.rpm)>4 || load!==V.load){ V.rpm=rpm; V.load=load; V.n.port.postMessage({ rpm, load }); }
    V.eng.gain.setTargetAtTime(P.vol*3*(.65+.35*load),t,.1);
  } else V.eng.gain.setTargetAtTime(0,t,.1);
  // pneumatiky a vzduch: rastú s rýchlosťou, pri míňaní v rýchlosti prekryjú motor
  const w=Math.min(2,V.sp/22); V.tyre.g.gain.setTargetAtTime(.34*Math.pow(w,1.6),t,.1); V.tyre.f.frequency.setTargetAtTime(500+420*w,t,.1);
}
function pbyAirBuild(V, key){
  const c=audio.ctx; V.jet=key==='mig'||key==='l39'; V.kind=key;
  if(V.jet) V.parts=[pbyLoop(c,pbyNoise(c),'lowpass',420,.7,V.in),pbyLoop(c,pbyNoise(c),'bandpass',key==='l39'? 2300 : 1700,2.2,V.in)];
  else V.parts=[pbyLoop(c,key==='mi8'? heliRotorBuf(c) : wbdBuf(c),'lowpass',2200,.7,V.in)];
  if(!V.jet && key!=='mi8') V.parts[0].s.loopEnd=1-400/c.sampleRate;      // koniec slučky vrtuľového motora je prelínaný (wbdNode)
}
function pbyAirDrop(V){ if(V.parts){ for(const p of V.parts){ p.s.stop(); p.g.disconnect(); } V.parts=null; V.kind=''; } }
function pbyPlane(V, dt, k, now){
  const o=V.src, t=audio.ctx.currentTime, d=pbyPlace(V,o,dt); if(d<0 || d>PBY_AIR_R*1.1){ pbyFree(V,now); return; }
  if(V.kind!==V.key){ pbyAirDrop(V); pbyAirBuild(V,V.key); } V.fresh=false; const sp=Math.hypot(o.vx,o.vy,o.vz), L=PBY.L, S=V.parts;
  let vol, far;
  if(V.jet){
    const thr=Math.max(.25,Math.min(1,sp/220)), back=sp>5? (o.vx*(o.x-L.x)+o.vy*(o.y-L.y)+o.vz*(o.z-L.z))/(sp*Math.max(1,d)) : 0;      // 1 = odlieta, počuť výfuk; -1 = letí na nás, počuť viac hvizd
    S[0].g.gain.setTargetAtTime(2.2*thr*(1+.35*back),t,.15); S[0].f.frequency.setTargetAtTime(260+520*thr,t,.2); S[1].g.gain.setTargetAtTime(.8*(.4+.6*thr)*(1-.6*back),t,.15);
    vol=.75*Math.pow(200/(200+d),1.35); far=900;
  } else if(V.key==='mi8'){ S[0].g.gain.setTargetAtTime(1,t,.1); vol=.5*Math.min(1,240/(d+60)); far=1100; }      // ako policajný vrtuľník (heliSoundMix)
  else{ S[0].g.gain.setTargetAtTime(1,t,.1); S[0].s.playbackRate.setTargetAtTime(.6+.45*Math.min(1.3,sp/100),t,.15); vol=.95*Math.pow(110/(110+d),1.2)*(sp<2? .5 : 1); far=700; }
  V.lp.frequency.setTargetAtTime(350+7000*Math.exp(-d/far),t,.1); V.g.gain.setTargetAtTime(vol*k*Math.min(1,(1-d/(PBY_AIR_R*1.1))*4),t,.08);
}

/* ---------- raz za snímku (updateNpcAudio) ---------- */
function pbyUpdate(dt){
  const c=audio.ctx; if(!c) return; const now=performance.now(), L=PBY.L, on=state==='drive' && !audio.muted && !HIST.on, J=JET.on? JET.pos : car;
  L.x=J.x; L.y=J.y||0; L.z=J.z;
  if(!PBY.air.length) for(let i=0;i<(IS_TOUCH? 1 : 2);i++) PBY.air.push(pbyChain(c,3));
  PBY.t-=dt; if(PBY.t<=0 || !on){ PBY.t=.15; pbyAssign(PBY.v,on? pbyList() : [],now); pbyAssign(PBY.air,on? pbyAirList() : [],now); }
  const k=(FOOT.on || CAR.light? 1 : .75)*(STP.in? .12 : 1);      // v aute je okolie tlmené, v interiéri ho takmer nepočuť
  for(const V of PBY.v){ if(V.src) pbyCar(V,dt,k,now); else if(V.P && now>V.busy) pbyProfile(V,null); }      // tichý generátor nepočíta
  for(const V of PBY.air){ if(V.src) pbyPlane(V,dt,k*(JET.on? .5 : 1),now); else if(V.parts && now>V.busy) pbyAirDrop(V); }
}
// zmena výšky tónu pre slučky s vlastným zvukom (prímestský autobus, kamión): násobok rýchlosti prehrávania
function pbyDop(o){
  const dx=car.x-o.x, dz=car.z-o.z, d=Math.hypot(dx,dz)||1, v=o.v||0, a=(v*(Math.cos(o.h)*dx+Math.sin(o.h)*dz)-((car.vx||0)*dx+(car.vz||0)*dz))/d; return PBY_C/(PBY_C-Math.max(-90,Math.min(90,a)));
}
