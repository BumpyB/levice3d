'use strict';
// Levice 3D – zvuk načítavacej obrazovky: 22,5 s slučka zladená s 5 kreslenými scénami (#overlayLoad)
// Mochovce – forsáž stíhačky, Levice – autá (motor Felicie), klaksóny a motor autobusu, žatva – diesel kombajnu,
// Kľačany – vlak a zvonček priecestia, naháňačka – siréna a vrtuľník.
// Slučka sa vopred vyrenderuje (OfflineAudioContext) a hrá ako jeden zdroj na zvukovom vlákne – nesekne sa ani počas
// dlhých synchrónnych úsekov boot(). Prehliadač pustí zvuk až po prvom kliknutí / klávese (pravidlá autoplay).
const LD_SND={ T:22.5, scene:4.5, ctx:null, buf:null, src:null, gain:null, on:false, done:false };

// Int16 base64 → Float32Array
function ldPcm(b64){
  const bin=atob(b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
  const a=new Int16Array(u.buffer), f=new Float32Array(a.length); for(let i=0;i<a.length;i++) f[i]=a[i]/32768; return f;
}
function ldBufFrom(ctx, data, sr){ const b=ctx.createBuffer(1,data.length,sr); b.getChannelData(0).set(data); return b; }
function ldNoiseBuf(ctx, sec){ const b=ctx.createBuffer(1,Math.round(ctx.sampleRate*sec),ctx.sampleRate), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; return b; }
// motor z tabuliek pracovného cyklu (LEVICE_ENGINE_FEL / P307) pri premenlivých otáčkach rpmAt(t)
function ldEngineBuf(ctx, d, dur, rpmAt){
  if(!d || !d.b64) return null;
  const T=ldPcm(d.b64), L=d.L, R=d.rpm, N=R.length, sr=ctx.sampleRate, n=Math.round(dur*sr), out=new Float32Array(n);
  let th=0;
  for(let i=0;i<n;i++){
    const r=rpmAt(i/sr); let j=0; while(j<N-2 && R[j+1]<r) j++;
    const w=Math.max(0,Math.min(1,(r-R[j])/(R[j+1]-R[j]))), ps=th*L/2, k=ps|0, f=ps-k, k1=k+1<L? k+1 : 0, o0=j*L, o1=o0+L;
    const a=T[o0+k]+(T[o0+k1]-T[o0+k])*f, b=T[o1+k]+(T[o1+k1]-T[o1+k])*f;
    out[i]=a+(b-a)*w; th+=r/60/sr; if(th>=2) th-=2;
  }
  return ldBufFrom(ctx, out, sr);
}
// zdroj → filter → hlasitosť → strana (všetko s automatizáciou); vráti uzly na plánovanie
function ldVoice(ctx, buf, t0, t1, o){
  o=o||{};
  const s=ctx.createBufferSource(); s.buffer=buf; s.loop=!!o.loop; if(o.rate) s.playbackRate.value=o.rate;
  let last=s;
  if(o.lp){ const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=o.lp; last.connect(f); last=f; o.lpN=f; }
  if(o.hp){ const f=ctx.createBiquadFilter(); f.type='highpass'; f.frequency.value=o.hp; last.connect(f); last=f; }
  if(o.bp){ const f=ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=o.bp; f.Q.value=o.q||1; last.connect(f); last=f; }
  const g=ctx.createGain(); g.gain.value=0; last.connect(g);
  const p=ctx.createStereoPanner(); g.connect(p); p.connect(ctx.destination);
  s.start(t0, o.off||0); s.stop(t1);
  return { s, g, p, f:o.lpN };
}
// priebeh prechodu objektu cez scénu: x(t) = poloha stredu na obrazovke (0–1) → hlasitosť a strana po krokoch 50 ms
function ldPass(V, t0, t1, xAt, vol, width, floor){
  V.g.gain.setValueAtTime(0, t0); V.p.pan.setValueAtTime(Math.max(-.9,Math.min(.9,(xAt(0)-.5)*1.6)), t0);
  if(V.f && V.fAt) V.f.frequency.setValueAtTime(V.fAt(xAt(0)-.5), t0);
  for(let t=t0;t<=t1+1e-6;t+=.05){
    const x=xAt(t-t0), dx=x-.5, k=Math.max(floor||0, Math.exp(-dx*dx/(2*width*width)));
    V.g.gain.linearRampToValueAtTime(vol*k, t); V.p.pan.linearRampToValueAtTime(Math.max(-.9,Math.min(.9,dx*1.6)), t);
    if(V.f && V.fAt) V.f.frequency.linearRampToValueAtTime(V.fAt(dx), t);
  }
  V.g.gain.linearRampToValueAtTime(0, t1+.05);
}
// klaksón auta / autobusu (dvojtón, krátke zatrúbenia [od, do])
function ldHorn(ctx, t0, tones, beeps, vol, pan, type){
  const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=2000;
  const g=ctx.createGain(); g.gain.value=0; const p=ctx.createStereoPanner(); p.pan.value=pan;
  f.connect(g); g.connect(p); p.connect(ctx.destination);
  for(const [a,b] of beeps){ g.gain.setValueAtTime(0,t0+a); g.gain.linearRampToValueAtTime(vol,t0+a+.02); g.gain.setValueAtTime(vol,t0+b-.03); g.gain.linearRampToValueAtTime(0,t0+b); }
  const end=beeps[beeps.length-1][1];
  for(const fr of tones){ const o=ctx.createOscillator(); o.type=type||'square'; o.frequency.value=fr; o.connect(f); o.start(t0); o.stop(t0+end+.05); }
}
// lane: translateX od a do b za 23 % periódy (5,18 s) – ako @keyframes ldR1, ldL1… v levice-3d.html
function ldLaneX(a, b, off, lag){ const D=LD_SND.T*.23; return t=>a+(b-a)*Math.max(0,Math.min(1,(t+(lag||0))/D))+off; }

async function ldRenderLoop(){
  const sr=44100, ext=.7, len=LD_SND.T+ext, ctx=new OfflineAudioContext(2, Math.round(len*sr), sr), S=LD_SND.scene;
  const noise=ldNoiseBuf(ctx, 2);
  // scéna má hlasitosť len kým je viditeľná (ldShow: nábeh 0–2,5 %, doznenie 20–22,5 % periódy)
  const sceneEnv=(V, i, vol)=>{ const a=i*S; V.g.gain.setValueAtTime(0,a); V.g.gain.linearRampToValueAtTime(vol,a+.5); V.g.gain.setValueAtTime(vol,a+S); V.g.gain.linearRampToValueAtTime(0,a+S+.56); };

  // 1) Mochovce: stíhačka s forsážou zľava doprava (ldJet, stred lietadla 8,5 % šírky pruhu)
  { const x=ldLaneX(-.3,1.05,.085), t0=0, t1=S+.5;
    const roar=ldVoice(ctx, noise, t0, t1, { loop:true, lp:900 }); roar.fAt=dx=>dx<0? 1500 : 650;   // pred stredom ostrejšie, za ním tlmené
    ldPass(roar, t0, t1, x, .9, .22, .12);
    const rum=ldVoice(ctx, noise, t0, t1, { loop:true, lp:110, rate:.5 }); ldPass(rum, t0, t1, x, 1.6, .3, .2);
    const hiss=ldVoice(ctx, noise, t0, t1, { loop:true, hp:3500, off:.7 }); ldPass(hiss, t0, t1, x, .12, .14, 0);
    // praskanie forsáže
    for(let t=.4;t<4.6;t+=.035+Math.random()*.05){ const dx=x(t)-.5, k=Math.exp(-dx*dx/.08); if(k<.15) continue;
      const v=ldVoice(ctx, noise, t, t+.03, { bp:900+Math.random()*1200, q:2, off:Math.random() }); v.g.gain.setValueAtTime(.5*k*Math.random(),t); v.g.gain.exponentialRampToValueAtTime(.001,t+.03); v.p.pan.value=dx*1.6; }
  }

  // 2) Levice: autobus a autá (motor Felicie), klaksóny
  { const a=S;
    const bd=window.LEVICE_ENGINE_BUS;
    if(bd && bd.b64){ const bb=ldBufFrom(ctx, ldPcm(bd.b64), bd.sr);
      const V=ldVoice(ctx, bb, a, a+S+.6, { loop:true, lp:1800, rate:1.25 }); ldPass(V, a, a+S+.6, ldLaneX(1.05,-.3,.205), .75, .28, .05); }
    const fel=window.LEVICE_ENGINE_FEL;
    const car=(xf, vol, rpm0, rpm1)=>{ const B=ldEngineBuf(ctx, fel, S+.6, t=>rpm0+(rpm1-rpm0)*Math.min(1,t/3)); if(!B) return;
      const V=ldVoice(ctx, B, a, a+S+.6, { lp:2600 }); ldPass(V, a, a+S+.6, xf, vol, .16, 0); };
    car(ldLaneX(1.05,-.3,.035), .55, 2700, 3000);   // Felicia pred autobusom (doľava)
    car(ldLaneX(1.05,-.3,.435), .5, 2300, 2600);    // za autobusom
    car(ldLaneX(-.2,1.1,.037), .6, 2500, 3300);     // červené doprava
    car(ldLaneX(-.2,1.1,.177), .55, 2900, 3400);    // žlté doprava
    car(ldLaneX(-.6,.8,.037,.6), .5, 2400, 2800);   // zelené
    ldHorn(ctx, a+1.25, [415,523], [[0,.15],[.23,.45]], .09, -.3);   // pípnutie
    ldHorn(ctx, a+2.45, [233,277], [[0,.6]], .1, .1, 'sawtooth');    // autobus (hlboký)
    ldHorn(ctx, a+3.3, [370,466], [[0,.85]], .085, .45);             // dlhé trúbenie
    ldHorn(ctx, a+4.05, [415,523], [[0,.12],[.18,.3]], .07, -.5);
    const amb=ldVoice(ctx, noise, a, a+S+.6, { loop:true, lp:500, off:.3 }); sceneEnv(amb, 1, .05);   // šum mesta
  }

  // 3) žatva: diesel kombajnu a Zetora (tabuľky P307 v nízkych otáčkach), šuchot obilia
  { const a=2*S, p=window.LEVICE_ENGINE_P307;
    const B=ldEngineBuf(ctx, p, S+.6, t=>1250+60*Math.sin(t*1.7));
    if(B){ const V=ldVoice(ctx, B, a, a+S+.6, { lp:900 }); sceneEnv(V, 2, .5); V.p.pan.value=-.15; }
    const T=ldEngineBuf(ctx, p, S+.6, t=>1500+80*Math.sin(t*.9+1));
    if(T){ const V=ldVoice(ctx, T, a, a+S+.6, { lp:1300 }); sceneEnv(V, 2, .22); V.p.pan.value=.3; }
    const rus=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:2400, q:.6, off:1 }); sceneEnv(rus, 2, .05);
  }

  // 4) Hronské Kľačany: vlak sprava doľava (ldTrain), zvonček priecestia vpravo
  { const a=3*S, d=window.LEVICE_SFX_TRAIN;
    if(d && d.loco){
      const lb=ldBufFrom(ctx, ldPcm(d.loco), d.sr), wb=ldBufFrom(ctx, ldPcm(d.wagons), d.sr);
      const loco=ldVoice(ctx, lb, a, a+S+.6, { loop:true, lp:2400 }); ldPass(loco, a, a+S+.6, ldLaneX(1,-1.5,.065), .8, .25, .05);
      // klepot: vagóny od 13 do 72 % pruhu – nahlas, kým je nejaký pri strede obrazovky
      const wag=ldVoice(ctx, wb, a, a+S+.6, { loop:true, lp:3000, rate:1.15 }), xw=ldLaneX(1,-1.5,0); wag.g.gain.setValueAtTime(0,a);
      for(let t=0;t<=S+.6;t+=.05){ const L=xw(t), x0=L+.13, x1=L+.72, c=Math.max(x0,Math.min(x1,.5)), dx=c-.5;
        wag.g.gain.linearRampToValueAtTime(.7*Math.exp(-dx*dx/.03), a+t); wag.p.pan.linearRampToValueAtTime(Math.max(-.9,Math.min(.9,dx*1.6)), a+t); }
      wag.g.gain.linearRampToValueAtTime(0, a+S+.65);
    }
    ldHorn(ctx, a+.35, [311,370], [[0,.7]], .06, .8, 'sawtooth');   // húkačka lokomotívy pred priecestím
    const xb=window.LEVICE_SFX_CROSSING;
    if(xb && xb.b64){ try{
      const bin=atob(xb.b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
      const bell=await ctx.decodeAudioData(u.buffer), V=ldVoice(ctx, bell, a, a+S+.6, { loop:true });
      sceneEnv(V, 3, .5); V.p.pan.value=.55; }catch(e){} }
  }

  // 5) naháňačka v noci: siréna policajnej Felicie (zľava doprava, ldChase) a rotor Mi-8
  { const a=4*S, x=ldLaneX(-.3,.95,.17);
    const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1500;
    const g=ctx.createGain(); g.gain.value=0; const p=ctx.createStereoPanner(); f.connect(g); g.connect(p); p.connect(ctx.destination);
    const o=ctx.createOscillator(); o.type='sawtooth'; o.connect(f); o.start(a); o.stop(a+S+.6);
    for(let t=0, hi=false;t<S+.6;t+=.55, hi=!hi) o.frequency.setTargetAtTime(hi? 587 : 440, a+t, .01);
    ldPass({ g, p }, a, a+S+.6, x, .085, .3, .25);
    const fel=window.LEVICE_ENGINE_FEL, B=ldEngineBuf(ctx, fel, S+.6, t=>3600+300*Math.min(1,t/2));
    if(B){ const V=ldVoice(ctx, B, a, a+S+.6, { lp:3000 }); ldPass(V, a, a+S+.6, x, .55, .2, 0); }
    // rotor: dunenie šumu modulované ~4,7 Hz, vrtuľník sa posúva doprava (ldHeli)
    const rot=ldVoice(ctx, noise, a, a+S+.6, { loop:true, lp:320, off:.5 }), xh=ldLaneX(-.1,.55,.3);
    for(let t=0;t<S+.6;t+=1/4.7){ const dx=xh(t)-.5, v=.9*Math.max(.35,Math.exp(-dx*dx/.18))*Math.min(1,t/.5)*Math.min(1,(S+.6-t)/.6);
      rot.g.gain.setValueAtTime(v*.25, a+t); rot.g.gain.linearRampToValueAtTime(v, a+t+.03); rot.g.gain.exponentialRampToValueAtTime(Math.max(.001,v*.2), a+t+.18);
      rot.p.pan.setValueAtTime(Math.max(-.9,Math.min(.9,dx*1.4)), a+t); }
  }

  const R=await ctx.startRendering();
  // presah poslednej scény (za 22,5 s) sa pripočíta na začiatok – slučka je plynulá
  const n=Math.round(LD_SND.T*sr), out=new AudioBuffer({ numberOfChannels:2, length:n, sampleRate:sr }), ch=[];
  let peak=1e-6;
  for(let c=0;c<2;c++){ const src=R.getChannelData(c), dst=new Float32Array(n); dst.set(src.subarray(0,n));
    for(let i=n;i<src.length;i++) dst[i-n]+=src[i];
    for(let i=0;i<n;i++) peak=Math.max(peak,Math.abs(dst[i])); ch.push(dst); }
  const k=Math.min(1.5,.9/peak); LD_SND.peak=peak;   // bez orezania
  for(let c=0;c<2;c++){ const d=ch[c]; for(let i=0;i<n;i++) d[i]*=k; out.copyToChannel(d, c); }
  return out;
}
// fáza animácie scén (ms) – zvuk začne v rovnakom mieste slučky ako obraz
function ldAnimPhase(){
  try{ const el=document.querySelector('#ldStage .ldScene');
    const A=el && el.getAnimations? el.getAnimations().find(a=>a.animationName==='ldShow') : null;
    if(A && A.currentTime!=null) return ((A.currentTime%(LD_SND.T*1000))+LD_SND.T*1000)%(LD_SND.T*1000)/1000;
  }catch(e){}
  return 0;
}
function ldSoundPlay(){
  const L=LD_SND; if(!L.ctx || !L.buf || L.src || L.done || L.ctx.state!=='running') return;
  const c=L.ctx, s=c.createBufferSource(); s.buffer=L.buf; s.loop=true; s.connect(L.gain);
  const t=c.currentTime+.05; s.start(t, (ldAnimPhase()+.05)%L.T); L.src=s;
  L.gain.gain.setValueAtTime(0,t); L.gain.gain.linearRampToValueAtTime(.8,t+.4);
  const h=document.getElementById('ldSndHint'); if(h) h.style.display='none';
}
function ldSoundUnlock(){
  const L=LD_SND; if(!L.ctx || L.done) return;
  L.ctx.resume().then(ldSoundPlay).catch(()=>{});
}
// spustenie na začiatku boot(); ak prehliadač zvuk nepustí, ukáže výzvu a čaká na klik / kláves
function ldSoundStart(){
  const L=LD_SND; if(L.ctx || typeof OfflineAudioContext==='undefined') return;
  try{
    const C=window.AudioContext||window.webkitAudioContext; L.ctx=new C();
    L.gain=L.ctx.createGain(); L.gain.gain.value=0; L.gain.connect(L.ctx.destination);
  }catch(e){ L.ctx=null; return; }
  for(const ev of ['pointerdown','keydown','touchstart']) window.addEventListener(ev, ldSoundUnlock, { capture:true });
  if(L.ctx.state!=='running'){ const h=document.getElementById('ldSndHint'); if(h) h.style.display=''; }
  ldRenderLoop().then(b=>{ L.buf=b; ldSoundPlay(); }).catch(e=>console.debug('zvuk načítavania:', e));
}
// koniec načítania: stíšiť a zavrieť kontext
function ldSoundStop(){
  const L=LD_SND; if(L.done) return; L.done=true;
  for(const ev of ['pointerdown','keydown','touchstart']) window.removeEventListener(ev, ldSoundUnlock, { capture:true });
  const h=document.getElementById('ldSndHint'); if(h) h.style.display='none';
  if(!L.ctx) return;
  const c=L.ctx, t=c.currentTime; L.gain.gain.cancelScheduledValues(t); L.gain.gain.setValueAtTime(L.gain.gain.value,t); L.gain.gain.linearRampToValueAtTime(0,t+.5);
  setTimeout(()=>{ try{ c.close(); }catch(e){} }, 700);
}
