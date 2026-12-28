'use strict';
// Levice 3D – nahraté zvuky (czv*): nárazy, kroky a ruch okolia (doprava, noc, vtáky, dav). Dáta: data/sfx-city.js z tools/city_sounds.py.
// Kým sa nahrávky nerozbalia (alebo chýbajú), hrajú pôvodné umelé zvuky v audio.js a onfoot.js.
const CZV={ ctx:null, buf:{}, amb:{}, bus:null, t:0, last:0, lastK:0, prev:'', bld:0, q:[] };
// nahrávky sa rozbaľujú po jednej na pozadí, aby štart jazdy nesekol
function czvLoad(){
  const D=window.LEVICE_SFX_CITY, c=audio.ctx; if(!D || !c || CZV.ctx===c) return; CZV.ctx=c; CZV.buf={}; CZV.amb={};
  CZV.bus=c.createGain(); CZV.bus.gain.value=1; CZV.bus.connect(audio.master);
  (async()=>{ for(const k in D.b64){ try{ const s=atob(D.b64[k]), u=new Uint8Array(s.length); for(let i=0;i<u.length;i++) u[i]=s.charCodeAt(i); CZV.buf[k]=await c.decodeAudioData(u.buffer); }catch(e){} await new Promise(r=>setTimeout(r,15)); } })();
}
function czvPlay(k, vol, rate, lp){
  const b=CZV.buf[k], c=audio.ctx; if(!b || !c || CZV.ctx!==c || audio.muted) return false;
  const s=c.createBufferSource(), g=c.createGain(); s.buffer=b; s.playbackRate.value=rate||1; g.gain.value=vol;
  if(lp){ const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=lp; s.connect(f); f.connect(g); } else s.connect(g);
  g.connect(CZV.bus); s.start(); return true;
}
// náhodný z viacerých, nie dvakrát za sebou ten istý
function czvPick(L){ const A=L.filter(k=>k!==CZV.prev && CZV.buf[k]); const k=A.length? A[Math.random()*A.length|0] : L[0]; CZV.prev=k; return k; }
/* náraz sily k 0–1; kind: 'car' plechy (predvolené), 'body' človek, 'door' dvere, 'metal' kov, 'heavy' ťažké vozidlo. Vráti false, keď má zahrať umelý zvuk */
function czvHit(k, kind){
  if(!kind && JET.on || !CZV.buf.bump1) return false; const now=performance.now(), r=.93+Math.random()*.14; k=Math.max(0,Math.min(1,k));
  if(kind==='body') return czvPlay(czvPick(['body1','body2']),.5+.7*k,r);
  if(kind==='door') return czvPlay('door',.35+.4*k,r);
  if(now-CZV.last<160 && k<CZV.lastK+.25) return true; CZV.last=now; CZV.lastK=k;                 // odieranie o stenu hlási náraz každú chvíľu – jeden zvuk stačí
  if(kind==='metal') return czvPlay('metal',.35+.5*k,r);
  if(kind==='heavy') return czvPlay('heavy',.6+.6*k,r);
  if(k<.3) return czvPlay(czvPick(['bump1','bump2','bump3']),.4+k,r);
  if(k<.55){ czvPlay(czvPick(['bump1','bump2','bump3']),.7,r); return czvPlay(czvPick(['plast','metal']),.3+.6*k,r); }
  if(k<.8) return czvPlay(czvPick(['mid','car2','car3']),.45+.6*k,r);
  czvPlay('heavy',.45*k,r); return czvPlay(czvPick(['car1','car2','mid']),.5+.6*k,r);
}
// krok podľa povrchu; vráti false, keď má zahrať umelý (voda, nahrávky ešte nie sú)
function czvStep(kind, run, land){
  const n={ tvrd:6, trava:5, sneh:5, strk:1 }[kind]; if(!n || !CZV.buf[kind+(n-1)]) return false; const r=.92+Math.random()*.16, v=(run? .5 : .3)*(.85+Math.random()*.3);
  if(land) czvPlay('dopad0',.5,r); return czvPlay(kind==='strk'? 'strk0' : czvPick(Array.from({ length:n },(_,i)=>kind+i)),v,r);
}
/* ---------- ruch okolia ---------- */
// hustota zástavby okolo hráča 0–1 (raz za sekundu)
const _czvQ=[];
function czvTown(x, z){ let n=0; for(const ox of [-40,0,40]) for(const oz of [-40,0,40]){ WORLD.bldGrid.query(x+ox,z+oz,_czvQ); for(const b of _czvQ) if(!b.noRender && Math.hypot(b.cx-x,b.cz-z)<90){ n++; break; } } return Math.min(1,n/6); }
function czvGoal(){
  const G={ auta:0, noc:0, garden:0, drozd:0, dav:0 }; if(state!=='drive' && state!=='cine' || JET.on || carAloft() || audio.muted) return G;
  const N=DN.N, S=DN.S, T=CZV.bld, old=HIST.on, win=ZIM.on, sp=FOOT.on? 0 : Math.hypot(car.vx,car.vz), big=inCity(car.x,car.z)? 1 : .45, bird=win? 0 : 1-N;
  // v aute je okolie tlmené a motor ho pri rýchlosti prekryje; v interiéri ho takmer nepočuť
  const k=(FOOT.on || state==='cine' || CAR.light? .8 : .28*Math.max(.15,1-sp/16))*(STP.in? .12 : 1);
  if(!old) G.auta=T*big*(1-.7*N)*.5; G.noc=N*(.25+.3*T)*(old? .4 : 1); G.garden=bird*(1-S)*(.42-.2*T); G.drozd=bird*S*.45+bird*(1-S)*.1*(1-T);
  if(!old){ const d=Math.hypot(car.x-SQR.c.x,car.z-SQR.c.z); G.dav=Math.max(0,1-Math.max(0,d-35)/75)*(win? .55-.2*N : .4*(1-N)); }      // námestie, v zime vianočné trhy
  for(const q in G) G[q]*=k; return G;
}
function czvUpdate(dt){
  if(!audio.ctx) return; czvLoad(); CZV.t-=dt; if(CZV.t>0) return; CZV.t=.25; const c=audio.ctx, D=window.LEVICE_SFX_CITY; if(!D) return;
  if((CZV.n=(CZV.n||0)+1)%4===1 && WORLD && WORLD.bldGrid) CZV.bld=czvTown(car.x,car.z);
  const G=czvGoal(); for(const k in G){ let A=CZV.amb[k]; const v=G[k];
    if(!A){ if(v<.01 || !CZV.buf[k]) continue; const s=c.createBufferSource(), g=c.createGain(); s.buffer=CZV.buf[k]; s.loop=true; s.loopStart=.15; s.loopEnd=.15+D.loops[k]; g.gain.value=0; s.connect(g); g.connect(CZV.bus); s.start(0,.15+Math.random()*(D.loops[k]-1)); A=CZV.amb[k]={ s, g, v:0, off:0 }; }
    if(Math.abs(v-A.v)>.004 || (v===0 && A.v)){ A.v=v; A.g.gain.setTargetAtTime(v,c.currentTime,state==='drive'||state==='cine'? .9 : .15); }
    if(v<.01){ if((A.off+=.25)>8){ try{ A.s.stop(); }catch(e){} delete CZV.amb[k]; } } else A.off=0; }      // dlho ticho: slučka nebeží
}
