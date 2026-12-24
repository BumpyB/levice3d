'use strict';
// Levice 3D – zvuk načítavacej obrazovky: 85,5 s slučka zladená s 19 kreslenými scénami po 4,5 s (#overlayLoad)
// Mochovce – forsáž stíhačky, Levice – autá (motor Felicie), klaksóny a motor autobusu, žatva – diesel kombajnu,
// Kľačany – vlak a zvonček priecestia, naháňačka – siréna a vrtuľník, Šiklóš – vietor, vtáky a auto,
// letisko – motor hornoplošníka pri vzlete, SES Tlmače – hukot závodu, autobus a auto, výbuch Mochoviec, Zetor na zadných,
// skok cez kruhový objazd, raketa, Hronský Beňadik (zvony), námestie (dav), Mochovce v noci (svrčky), Deska bar,
// Phantom (facky), kombajn v Kľačanoch (autobus), chlapci pri panelákoch (rapový beat).
// Slučka sa vopred vyrenderuje (OfflineAudioContext) a hrá ako jeden zdroj na zvukovom vlákne – nesekne sa ani počas
// dlhých synchrónnych úsekov boot(). Prehliadač pustí zvuk až po prvom kliknutí / klávese (pravidlá autoplay).
const LD_SND={ T:85.5, scene:4.5, ctx:null, buf:null, src:null, gain:null, on:false, done:false };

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
function ldLaneX(a, b, off, lag){ const D=LD_SND.scene*1.15; return t=>a+(b-a)*Math.max(0,Math.min(1,(t+(lag||0))/D))+off; }

async function ldRenderLoop(){
  const sr=44100, ext=.7, len=LD_SND.T+ext, ctx=new OfflineAudioContext(2, Math.round(len*sr), sr), S=LD_SND.scene;
  const noise=ldNoiseBuf(ctx, 2);
  // scéna j hrá na mieste slučky, kde ju ukazuje náhodné poradie (LD_ORDER z levice-3d.html)
  const zab=typeof LV!=='undefined' && LV.want;      // hrajú zábery z hry, nie kreslené scény
  const slot=j=>(window.LD_ORDER && window.LD_ORDER[j]!=null)? window.LD_ORDER[j] : j;
  // scéna má hlasitosť len kým je viditeľná (ldShow: nábeh 0,5 s, doznenie 4,5–5,06 s)
  const sceneEnv=(V, i, vol)=>{ const a=slot(i)*S; V.g.gain.setValueAtTime(0,a); V.g.gain.linearRampToValueAtTime(vol,a+.5); V.g.gain.setValueAtTime(vol,a+S); V.g.gain.linearRampToValueAtTime(0,a+S+.56); };

  // 1) Mochovce: stíhačka s forsážou zľava doprava (ldJet, stred lietadla 8,5 % šírky pruhu)
  { const x=ldLaneX(-.3,1.05,.085), t0=slot(0)*S, t1=t0+S+.5;
    const roar=ldVoice(ctx, noise, t0, t1, { loop:true, lp:900 }); roar.fAt=dx=>dx<0? 1500 : 650;   // pred stredom ostrejšie, za ním tlmené
    ldPass(roar, t0, t1, x, .9, .22, .12);
    const rum=ldVoice(ctx, noise, t0, t1, { loop:true, lp:110, rate:.5 }); ldPass(rum, t0, t1, x, 1.6, .3, .2);
    const hiss=ldVoice(ctx, noise, t0, t1, { loop:true, hp:3500, off:.7 }); ldPass(hiss, t0, t1, x, .12, .14, 0);
    // praskanie forsáže
    for(let t=.4;t<4.6;t+=.035+Math.random()*.05){ const dx=x(t)-.5, k=Math.exp(-dx*dx/.08); if(k<.15) continue;
      const u=t0+t, v=ldVoice(ctx, noise, u, u+.03, { bp:900+Math.random()*1200, q:2, off:Math.random() }); v.g.gain.setValueAtTime(.5*k*Math.random(),u); v.g.gain.exponentialRampToValueAtTime(.001,u+.03); v.p.pan.value=dx*1.6; }
  }

  // 2) Levice: autobus a autá (motor Felicie), klaksóny
  { const a=slot(1)*S;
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

  const zima=zab && LV.zima;      // zimné video: bez vtákov, svrčkov a obilia
  // 3) žatva: diesel kombajnu a Zetora (tabuľky P307 v nízkych otáčkach), šuchot obilia; v zime kombajn len stojí pod snehom – vietor a auto na ceste
  if(zima){ const a=slot(2)*S, w=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:430, q:.9, off:.4 }); sceneEnv(w, 2, .2);
    const B=ldEngineBuf(ctx, window.LEVICE_ENGINE_FEL, S+.6, t=>2300); if(B){ const V=ldVoice(ctx, B, a, a+S+.6, { lp:1500 }); ldPass(V, a, a+S+.6, ldLaneX(1.1,-.2,.04), .3, .2, 0); } }
  else { const a=slot(2)*S, p=window.LEVICE_ENGINE_P307;
    const B=ldEngineBuf(ctx, p, S+.6, t=>1250+60*Math.sin(t*1.7));
    if(B){ const V=ldVoice(ctx, B, a, a+S+.6, { lp:900 }); sceneEnv(V, 2, .5); V.p.pan.value=-.15; }
    const T=ldEngineBuf(ctx, p, S+.6, t=>1500+80*Math.sin(t*.9+1));
    if(T){ const V=ldVoice(ctx, T, a, a+S+.6, { lp:1300 }); sceneEnv(V, 2, .22); V.p.pan.value=.3; }
    const rus=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:2400, q:.6, off:1 }); sceneEnv(rus, 2, .05);
  }

  // 4) Hronské Kľačany: vlak sprava doľava (ldTrain), zvonček priecestia vpravo
  { const a=slot(3)*S, d=window.LEVICE_SFX_TRAIN;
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
  { const a=slot(4)*S, x=ldLaneX(-.3,.95,.17);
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

  // 6) Šiklóš: vietor na vrchu, vtáky, auto zľava doprava (ldR1)
  { const a=slot(5)*S;
    const wind=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:520, q:.7, off:.2 }); sceneEnv(wind, 5, .16);
    if(!zima) for(let t=.3;t<S;t+=.7+Math.random()*.9){ const o=ctx.createOscillator(), g=ctx.createGain(), pn=ctx.createStereoPanner(), u=a+t, f0=2600+Math.random()*1400;
      o.type='sine'; o.frequency.setValueAtTime(f0,u); o.frequency.exponentialRampToValueAtTime(f0*1.35,u+.07); o.frequency.exponentialRampToValueAtTime(f0*.9,u+.14);
      g.gain.setValueAtTime(0,u); g.gain.linearRampToValueAtTime(.035,u+.02); g.gain.linearRampToValueAtTime(0,u+.15); pn.pan.value=Math.random()*1.4-.7;
      o.connect(g); g.connect(pn); pn.connect(ctx.destination); o.start(u); o.stop(u+.16); }
    const fel=window.LEVICE_ENGINE_FEL, B=ldEngineBuf(ctx, fel, S+.6, t=>2600+300*Math.min(1,t/3));
    if(B){ const V=ldVoice(ctx, B, a, a+S+.6, { lp:2400 }); ldPass(V, a, a+S+.6, ldLaneX(-.2,1.1,.0375), .5, .16, 0); }
  }

  // 7) letisko: hornoplošník – motor naplno, rozjazd po dráhe a stúpanie (ldTakeoff, ldClimb)
  { const a=slot(6)*S, D=LD_SND.T, t1=.075*D, t2=.14375*D;
    const xp=t=>(t<t1? -.15+.5*t/t1 : t<t2? .35+.75*(t-t1)/(t2-t1) : 1.1)+.055;
    const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1100;
    const g=ctx.createGain(); g.gain.value=0; const p=ctx.createStereoPanner(); f.connect(g); g.connect(p); p.connect(ctx.destination);
    for(const [fr,typ,v] of [[92,'sawtooth',1],[184,'square',.35],[46,'triangle',.6]]){ const o=ctx.createOscillator(), og=ctx.createGain(); o.type=typ; og.gain.value=v;
      o.frequency.setValueAtTime(fr*.92,a); o.frequency.linearRampToValueAtTime(fr*1.08,a+t1); o.frequency.linearRampToValueAtTime(fr*1.12,a+S+.6);
      o.connect(og); og.connect(f); o.start(a); o.stop(a+S+.6); }
    ldPass({ g, p }, a, a+S+.6, xp, .17, .32, .2);
    const prop=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:1800, q:.8, off:.4 }); ldPass(prop, a, a+S+.6, xp, .06, .25, .05);
    const wind=ldVoice(ctx, noise, a, a+S+.6, { loop:true, lp:400, off:1.1 }); sceneEnv(wind, 6, .06);
  }

  // 8) SES Tlmače: hukot závodu, autobus doľava (ldL1), auto doprava (ldR2)
  { const a=slot(7)*S;
    const hum=ldVoice(ctx, noise, a, a+S+.6, { loop:true, lp:180, off:.8 }); sceneEnv(hum, 7, .22);
    const o=ctx.createOscillator(), og=ctx.createGain(); o.type='triangle'; o.frequency.value=100; og.gain.value=0; o.connect(og); og.connect(ctx.destination);
    og.gain.setValueAtTime(0,a); og.gain.linearRampToValueAtTime(.025,a+.5); og.gain.setValueAtTime(.025,a+S); og.gain.linearRampToValueAtTime(0,a+S+.56); o.start(a); o.stop(a+S+.6);
    const bd=window.LEVICE_ENGINE_BUS;
    if(bd && bd.b64){ const bb=ldBufFrom(ctx, ldPcm(bd.b64), bd.sr);
      const V=ldVoice(ctx, bb, a, a+S+.6, { loop:true, lp:1800, rate:1.2, off:.7 }); ldPass(V, a, a+S+.6, ldLaneX(1.05,-.3,.145), .75, .28, .05); }
    const fel=window.LEVICE_ENGINE_FEL, B=ldEngineBuf(ctx, fel, S+.6, t=>2800+200*Math.min(1,t/3));
    if(B){ const V=ldVoice(ctx, B, a, a+S+.6, { lp:2600 }); ldPass(V, a, a+S+.6, ldLaneX(-.6,.8,.0375,.4), .45, .16, 0); }
    ldHorn(ctx, a+2.9, [233,277], [[0,.5]], .08, .2, 'sawtooth');
  }

  // pomocné: krátky úder (dopad, facka, výbuch) a tón so zánikom (zvon)
  const ldHit=(t, dur, vol, o)=>{ const V=ldVoice(ctx, noise, t, t+dur+.05, Object.assign({ off:Math.random() }, o)); V.g.gain.setValueAtTime(vol,t); V.g.gain.exponentialRampToValueAtTime(.001,t+dur); if(o && o.pan) V.p.pan.value=o.pan; return V; };
  const ldTone=(t, f, dur, vol, pan)=>{ const o=ctx.createOscillator(), g=ctx.createGain(), pn=ctx.createStereoPanner(); o.frequency.value=f; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.01); g.gain.exponentialRampToValueAtTime(.0005,t+dur); pn.pan.value=pan||0; o.connect(g); g.connect(pn); pn.connect(ctx.destination); o.start(t); o.stop(t+dur+.05); };

  // 1b) Mochovce: batéria S-300 vpravo – studený štart (1,0 s), zapálenie a rev motora (1,4–3,2 s, sprava doľava), svetlice (2,5–2,9 s), výbuch vľavo (3,2 s)
  { const a=slot(0)*S;
    ldHit(a+1.0, .5, .55, { lp:260, pan:.7 }); ldHit(a+1.0, .25, .25, { hp:1500, pan:.7 });
    const r=ldVoice(ctx, noise, a+1.4, a+3.25, { bp:650, q:.7, off:.4 });
    r.g.gain.setValueAtTime(0,a+1.4); r.g.gain.linearRampToValueAtTime(.75,a+1.5); r.g.gain.linearRampToValueAtTime(.35,a+3.1); r.g.gain.linearRampToValueAtTime(0,a+3.22);
    r.p.pan.setValueAtTime(.7,a+1.4); r.p.pan.linearRampToValueAtTime(.55,a+2.0); r.p.pan.linearRampToValueAtTime(-.6,a+3.2);
    ldHit(a+1.4, .6, .5, { lp:500, pan:.7 });
    for(const t of [2.5,2.6,2.7,2.8,2.9]){ ldHit(a+t, .07, .22, { hp:2500, pan:-.55 }); }
    ldHit(a+3.2, 1.3, 1.0, { lp:220, pan:-.6 }); ldHit(a+3.2, .4, .4, { lp:2500, pan:-.6 });
  }

  // 9) výbuch Mochoviec: ticho mesta, záblesk (1,45 s), dunenie s oneskorením a dlhé hrmenie
  { const a=slot(8)*S;
    const amb=ldVoice(ctx, noise, a, a+S+.6, { loop:true, lp:400, off:.2 }); sceneEnv(amb, 8, .09);
    const rum=ldVoice(ctx, noise, a+2.1, a+S+.6, { loop:true, lp:90, off:.6 }); rum.g.gain.setValueAtTime(0,a+2.1); rum.g.gain.linearRampToValueAtTime(1.6,a+2.4); rum.g.gain.linearRampToValueAtTime(.9,a+4.2); rum.g.gain.linearRampToValueAtTime(0,a+S+.56); rum.p.pan.value=.3;
    ldHit(a+2.1, 2.2, 1.1, { lp:160 });
  }

  // 10) Zetor na zadných: motor traktora, pri plyne vytočený, dopad predku (2,85 s)
  if(!zab){ const a=slot(9)*S, z=window.LEVICE_ENGINE_ZETOR;
    const B=ldEngineBuf(ctx, z, S+.6, t=>t<.9? 1300 : t<2.8? 2200 : 1700);
    if(B){ const V=ldVoice(ctx, B, a, a+S+.6, { lp:2200 }); ldPass(V, a, a+S+.6, ldLaneX(.06,.3,.39), .55, .4, .3); }
    ldHit(a+2.85, .35, .7, { lp:220 });
  }

  // 11) skok cez kruhový objazd: motor auta, odraz z rampy, dopad s iskrami (3,1 s)
  if(!zab){ const a=slot(10)*S, fel=window.LEVICE_ENGINE_FEL, x=ldLaneX(-.2,1.1,.04);
    const B=ldEngineBuf(ctx, fel, S+.6, t=>t<1.8? 3800+300*t/1.8 : t<3.1? 4300 : 3500);
    if(B){ const V=ldVoice(ctx, B, a, a+S+.6, { lp:2800 }); ldPass(V, a, a+S+.6, x, .55, .22, .05); }
    ldHit(a+1.8, .2, .35, { lp:300, pan:-.2 });
    ldHit(a+3.1, .45, .9, { lp:250, pan:.1 }); ldHit(a+3.1, .5, .25, { hp:3000, pan:.1 });
  }

  // drift a trhy nemajú kreslenú scénu, preto hrajú na mieste scén 9 a 10, ktoré vo videu nie sú (load-video.js)
  if(zab){
    // drift troch BMW: vytáčaný V10, v zime sykot snehu od kolies a tiché pískanie pneumatík, v lete hlasné pískanie; autá idú zľava doprava
    { const a=slot(10)*S, x=t=>-.05+1.1*Math.min(1,t/5), eng=window.LEVICE_ENGINE_M5;
      [[0,0,.5],[.55,900,.34]].forEach(([lag,d,vol])=>{ const B=ldEngineBuf(ctx, eng, S+.6, t=>5600+d*.6+900*Math.sin(t*4.1+d)+420*Math.sin(t*9.7+lag)); if(B){ const V=ldVoice(ctx, B, a, a+S+.6, { lp:3600 }); ldPass(V, a, a+S+.6, t=>x(t-lag), vol, .26, .16); } });
      const sn=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:2600, q:.5, off:.3 }); ldPass(sn, a, a+S+.6, x, zima? .34 : .14, .26, .12);
      const sq=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:1150, q:14, off:.7 }); ldPass(sq, a, a+S+.6, t=>x(t)+.05*Math.sin(t*7), zima? .5 : 1.3, .2, .05); }
    // vianočné trhy (len v zimnom videu): vrava ľudí, cinkanie pohárov a zvonkohra (Jingle Bells, 1857, voľné dielo)
    if(zima){ const a=slot(9)*S, crowd=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:640, q:.8, off:.6 }); sceneEnv(crowd, 9, .2);
      const E=1318.5, G=1568, C=1046.5, D=1174.7; [[0,E],[1,E],[2,E],[4,E],[5,E],[6,E],[8,E],[9,G],[10,C],[11.5,D],[12,E]].forEach(([b,f],k)=>{ for(const [m,v] of [[1,.11],[2.76,.035],[5.4,.012]]) ldTone(a+.45+b*.27, f*m, .9, v, k&1? .25 : -.25); });
      for(let t=.45;t<S;t+=.27) ldHit(a+t, .07, .035, { hp:7000 }); for(const t of [1.7,3.6]) ldTone(a+t, 3100, .35, .03, .6); }
  }

  // 12) raketa: forsáž stíhačky, klepot vlaku vpravo (do zásahu), odpálenie (1,05 s) a výbuch lokomotívy (2,25 s)
  { const a=slot(11)*S, x=t=>-.05+1.15*Math.min(1,t/5.175)+.085;
    const roar=ldVoice(ctx, noise, a, a+S+.6, { loop:true, lp:900 }); ldPass(roar, a, a+S+.6, x, .7, .25, .1);
    const w=ldVoice(ctx, noise, a+1.05, a+2.3, { bp:1200, q:1.2, off:.3 }); w.g.gain.setValueAtTime(0,a+1.05); w.g.gain.linearRampToValueAtTime(.5,a+1.15); w.g.gain.linearRampToValueAtTime(.2,a+2.2); w.g.gain.linearRampToValueAtTime(0,a+2.25);
    w.p.pan.setValueAtTime(-.4,a+1.05); w.p.pan.linearRampToValueAtTime(.4,a+2.2);
    ldHit(a+2.25, 1.6, 1.2, { lp:200, pan:.4 }); ldHit(a+2.25, .5, .5, { lp:2500, pan:.4 });
    for(let t=.1;t<2.2;t+=.36){ ldHit(a+t, .06, .16, { bp:1800, q:2, pan:.35 }); ldHit(a+t+.11, .06, .12, { bp:1500, q:2, pan:.35 }); }   // klik-klak kolies
    const rum=ldVoice(ctx, noise, a, a+2.3, { loop:true, lp:160, off:.8 }); rum.g.gain.setValueAtTime(.25,a); rum.g.gain.linearRampToValueAtTime(0,a+2.3); rum.p.pan.value=.35;
  }

  // 13) Hronský Beňadik: zvony baziliky, šum Hronu
  { const a=slot(12)*S;
    const riv=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:900, q:.5, off:.9 }); sceneEnv(riv, 12, .14);
    for(let t=.3, k=0;t<S;t+=1.05, k++){ const f=k%2? 392 : 330;
      for(const [m,v] of [[1,.16],[2.01,.09],[2.76,.055],[5.4,.025]]) ldTone(a+t, f*m, 2.6, v, k%2? .25 : -.15); }
  }

  // 14) Námestie hrdinov: dav, fontána, skandovanie
  { const a=slot(13)*S;
    const crowd=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:700, q:.9, off:.1 }); sceneEnv(crowd, 13, .32);
    const fnt=ldVoice(ctx, noise, a, a+S+.6, { loop:true, hp:2500, off:.5 }); sceneEnv(fnt, 13, .1); fnt.p.pan.value=.6;
    for(const t of [.8,1.4,2.6,3.2]){ const V=ldVoice(ctx, noise, a+t, a+t+.45, { bp:520, q:3, off:Math.random() }); V.g.gain.setValueAtTime(0,a+t); V.g.gain.linearRampToValueAtTime(.6,a+t+.06); V.g.gain.linearRampToValueAtTime(0,a+t+.42); }
  }

  // 15) Mochovce v noci: hukot elektrárne, svrčky
  { const a=slot(14)*S;
    const hum=ldVoice(ctx, noise, a, a+S+.6, { loop:true, lp:140, off:.4 }); sceneEnv(hum, 14, .55);
    if(!zima) for(let t=.2;t<S;t+=.32+Math.random()*.25){ const pan=Math.random()*1.6-.8, f=4300+Math.random()*500;
      for(let k=0;k<3;k++) ldTone(a+t+k*.045, f, .03, .035, pan); }
  }

  // 16) Deska bar: hlasy z terasy, cinknutie pohárov
  { const a=slot(15)*S;
    const talk=ldVoice(ctx, noise, a, a+S+.6, { loop:true, bp:850, q:1.4, off:.7 }); sceneEnv(talk, 15, .15); talk.p.pan.value=.35;
    for(const t of [.9,2.3,3.6]){ ldTone(a+t, 2900, .5, .03, .4); ldTone(a+t+.01, 4100, .4, .02, .4); }
  }

  // 17) Phantom: siréna, tri facky (1,2 / 2,0 / 2,8 s)
  { const a=slot(16)*S;
    const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1500;
    const g=ctx.createGain(); g.gain.value=0; const pn=ctx.createStereoPanner(); pn.pan.value=-.5; f.connect(g); g.connect(pn); pn.connect(ctx.destination);
    const o=ctx.createOscillator(); o.type='sawtooth'; o.connect(f); o.start(a); o.stop(a+S+.6);
    for(let t=0, hi=false;t<S+.6;t+=.55, hi=!hi) o.frequency.setTargetAtTime(hi? 587 : 440, a+t, .01);
    g.gain.setValueAtTime(0,a); g.gain.linearRampToValueAtTime(.05,a+.4); g.gain.setValueAtTime(.05,a+S); g.gain.linearRampToValueAtTime(0,a+S+.56);
    for(const [t,pan] of [[1.2,-.35],[2.0,0],[2.8,.35]]){ ldHit(a+t, .12, .45, { hp:900, pan }); ldHit(a+t, .08, .25, { lp:400, pan }); }
  }

  // 18) Kľačany: autobus prichádza sprava, zastaví pri zastávke (dvere), odchádza doľava; vtáky
  { const a=slot(17)*S, bd=window.LEVICE_ENGINE_BUS;
    const xb=t=>(t<1.6? 1.05-.65*t/1.6 : t<3.2? .4 : .4-.7*(t-3.2)/1.975)+.285;
    if(bd && bd.b64){ const bb=ldBufFrom(ctx, ldPcm(bd.b64), bd.sr);
      const V=ldVoice(ctx, bb, a, a+S+.6, { loop:true, lp:1600, rate:1.1 }); ldPass(V, a, a+S+.6, xb, .7, .3, .08); }
    ldHit(a+1.75, .5, .25, { bp:2500, q:.8, pan:.2 }); ldHit(a+3.0, .5, .25, { bp:2500, q:.8, pan:.2 });   // dvere (syknutie)
    for(let t=.4;t<S;t+=.9+Math.random()*.8){ const f0=2800+Math.random()*1200; ldTone(a+t, f0, .1, .025, -.5); ldTone(a+t+.12, f0*1.2, .1, .02, -.5); }
  }

  // 19) chlapci pri panelákoch: rapový beat 105 BPM z rádia (kopák, virbel, hi-hat, bas) – bez hlasu
  { const a=slot(18)*S, b=60/105;
    const bus=ctx.createBiquadFilter(); bus.type='lowpass'; bus.frequency.value=5200; const bg=ctx.createGain(); bg.gain.value=1; const bp=ctx.createStereoPanner(); bp.pan.value=-.1;
    bus.connect(bg); bg.connect(bp); bp.connect(ctx.destination);
    const kick=t=>{ const o=ctx.createOscillator(), g=ctx.createGain(); o.frequency.setValueAtTime(130,t); o.frequency.exponentialRampToValueAtTime(42,t+.14);
      g.gain.setValueAtTime(.55,t); g.gain.exponentialRampToValueAtTime(.001,t+.32); o.connect(g); g.connect(bus); o.start(t); o.stop(t+.34); };
    const hit=(t, dur, vol, o)=>{ const V=ldVoice(ctx, noise, t, t+dur+.05, Object.assign({ off:Math.random() }, o)); V.g.gain.setValueAtTime(vol,t); V.g.gain.exponentialRampToValueAtTime(.001,t+dur); V.p.disconnect(); V.p.connect(bus); };
    const BASS=[55,55,65.4,49];
    for(let k=0;k*b/2<S-.05;k++){ const t=a+.05+k*b/2, beat=k>>1, half=k&1;
      if(!half && (beat%4===0 || beat%4===2)) kick(t);
      if(half && beat%4===3) kick(t);
      if(!half && (beat%4===1 || beat%4===3)) hit(t, .18, .4, { bp:1800, q:.7 });
      hit(t, .05, half? .05 : .07, { hp:7000 });
      if(!half){ const o=ctx.createOscillator(), g=ctx.createGain(); o.type='triangle'; o.frequency.value=BASS[(beat>>1)%4];
        g.gain.setValueAtTime(.28,t); g.gain.exponentialRampToValueAtTime(.01,t+b*.9); o.connect(g); g.connect(bus); o.start(t); o.stop(t+b); } }
    bg.gain.setValueAtTime(1,a+S); bg.gain.linearRampToValueAtTime(0,a+S+.5);
  }

  const R=await ctx.startRendering();
  // presah poslednej scény (za 85,5 s) sa pripočíta na začiatok – slučka je plynulá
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
  const v=loadVideoPhase(); if(v!==null) return v;   // hrajú zábery z hry (load-video.js)
  try{ const el=document.querySelector('#ldStage .ldScene');
    const A=el && el.getAnimations? el.getAnimations().find(a=>a.animationName==='ldShow') : null;
    if(A && A.currentTime!=null) return ((A.currentTime%(LD_SND.T*1000))+LD_SND.T*1000)%(LD_SND.T*1000)/1000;
  }catch(e){}
  return 0;
}
function ldSoundPlay(){
  const L=LD_SND; if(!L.ctx || !L.buf || L.src || L.done || L.ctx.state!=='running') return;
  const c=L.ctx, s=c.createBufferSource(); s.buffer=L.buf; s.loop=true; if(LV.want) s.loopEnd=LV.order.length*LV.slot; s.connect(L.gain);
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
  ldSoundPrepare().then(()=>{ if(L.ctx.state==='running') ldSoundPlay(); else L.ctx.resume().then(ldSoundPlay).catch(()=>{}); }).catch(e=>console.debug('zvuk načítavania:', e));
}
// slučka sa renderuje vopred (OfflineAudioContext nepotrebuje gesto) – už kým úvodná obrazovka čaká na HRAJ,
// takže po kliknutí zvuk zaznie hneď (render 85,5 s trvá niekoľko sekúnd)
function ldSoundPrepare(){
  const L=LD_SND;
  if(!L.prep){ if(typeof OfflineAudioContext==='undefined') return Promise.reject(new Error('bez OfflineAudioContext'));
    const t0=performance.now(); L.prep=ldRenderLoop().then(b=>{ L.buf=b; console.debug('zvuk načítavania vyrenderovaný za', Math.round(performance.now()-t0), 'ms'); return b; }); }
  return L.prep;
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

// režim vývojára: prehrá všetky scény načítavacej obrazovky za sebou (so zvukom), Esc / tlačidlo ukončí
const LD_SCENE_NAMES=['Mochovce – stíhačka nad vežami','Levice – premávka pod hradom','Žatva – kombajn a traktor','Hronské Kľačany – vlak','Naháňačka v noci – Mi-8',
  'Šiklóš na Vápniku','Letisko Tekovský Hrádok','SES Tlmače','Výbuch Mochoviec','Traktor na zadných','Skok cez kruhový objazd','MiG-29 a raketa',
  'Hronský Beňadik','Námestie hrdinov – protest','Mochovce v noci','Deska bar','Phantom a facky','Kombajn v Kľačanoch','Chlapci zo sídliska'];
const LD_SHOW={ on:false, ctx:null, timer:0, bar:null, t0:0, key:null };
function ldShowcaseStart(){
  if(LD_SHOW.on) return;
  const ov=document.getElementById('overlayLoad'); if(!ov) return;
  LD_SHOW.on=true; ov.style.display='flex'; ov.style.zIndex='70';
  const card=document.getElementById('loadcard'); if(card) card.style.display='none';
  let bar=LD_SHOW.bar;
  if(!bar){ bar=document.createElement('div'); bar.id='ldShowBar';
    bar.style.cssText='position:relative;z-index:3;display:flex;gap:12px;align-items:center;background:rgba(14,18,24,.88);color:#e8eaec;font:13px "Segoe UI",Arial,sans-serif;padding:8px 14px;border-radius:10px;box-shadow:0 2px 10px rgba(0,0,0,.45)';
    bar.innerHTML='<span data-k="t" style="min-width:300px"></span><button style="font:inherit;padding:3px 10px;border:1px solid #556;border-radius:5px;background:#2b3138;color:#e8eaec;cursor:pointer">Zavrieť (Esc)</button>';
    bar.querySelector('button').addEventListener('click',ldShowcaseStop); ov.appendChild(bar); LD_SHOW.bar=bar; }
  bar.style.display='flex';
  // všetky animácie od začiatku: scéna v slote 0 hneď, potom ďalšie po 4,5 s
  for(const a of ov.getAnimations({ subtree:true })){ a.currentTime=0; a.play(); }
  LD_SHOW.t0=performance.now();
  try{ const C=window.AudioContext||window.webkitAudioContext;
    if(LD_SND.buf){ const c=new C(), s=c.createBufferSource(), g=c.createGain(); g.gain.value=.8; s.buffer=LD_SND.buf; s.connect(g); g.connect(c.destination); s.start(c.currentTime+.02); LD_SHOW.ctx=c; } }catch(e){ console.debug('ukážka načítania – zvuk:', e); }
  const lbl=bar.querySelector('[data-k="t"]'), N=LD_SCENE_NAMES.length;
  const tick=()=>{ const t=(performance.now()-LD_SHOW.t0)/1000; if(t>=LD_SND.T){ ldShowcaseStop(); return; }
    const slot=Math.min(N-1,Math.floor(t/LD_SND.scene)), j=window.LD_ORDER? window.LD_ORDER.indexOf(slot) : slot;
    lbl.textContent='🎬 '+(slot+1)+' / '+N+' · '+(LD_SCENE_NAMES[j]||'')+' · '+t.toFixed(1)+' s'; };
  tick(); LD_SHOW.timer=setInterval(tick,200);
  LD_SHOW.key=e=>{ if(e.code==='Escape'){ e.preventDefault(); e.stopPropagation(); ldShowcaseStop(); } };
  window.addEventListener('keydown',LD_SHOW.key,{ capture:true });
}
function ldShowcaseStop(){
  if(!LD_SHOW.on) return; LD_SHOW.on=false;
  clearInterval(LD_SHOW.timer); window.removeEventListener('keydown',LD_SHOW.key,{ capture:true });
  if(LD_SHOW.ctx){ try{ LD_SHOW.ctx.close(); }catch(e){} LD_SHOW.ctx=null; }
  const ov=document.getElementById('overlayLoad'); if(ov){ ov.style.display='none'; ov.style.zIndex=''; }
  const card=document.getElementById('loadcard'); if(card) card.style.display='';
  if(LD_SHOW.bar) LD_SHOW.bar.style.display='none';
}
