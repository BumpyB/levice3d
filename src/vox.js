'use strict';
// Levice 3D – hovorené slovo: hlasy postáv príbehu, chodcov, cyklistov a policajného amplióna + titulky
/* Nahrávky sú v data/vox.js (window.LEVICE_VOX = { kľúč: mp3 base64 }), kľúč je odtlačok „hlas|text“, takže zmena textu len vyžaduje
   novú nahrávku tej jednej vety (tools/voices.py, bez modelov tools/vox_espeak.py). Keď nahrávka chýba, beží aspoň titulok s dĺžkou podľa textu. */
const VOX={ D:window.LEVICE_VOX||{}, buf:new Map(), src:null, sub:null, subT:0, last:0, duck:1, busyT:0 };
function voxKey(who, text){
  const s=unescape(encodeURIComponent(who+'|'+text)); let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h.toString(36);
}
function voxHas(who, text){ return !!VOX.D[voxKey(who,text)]; }
// odhad dĺžky vety bez nahrávky
function voxLen(text){ return 1+text.length*.064; }
// dekódovaná nahrávka (posledných 60 ostáva v pamäti)
async function voxBuf(who, text){
  const k=voxKey(who,text), B=VOX.buf; if(B.has(k)) return B.get(k); const d=VOX.D[k]; if(!d || !audio.ctx) return null;
  const s=atob(d), a=new Uint8Array(s.length); for(let i=0;i<s.length;i++) a[i]=s.charCodeAt(i); let b=null; try{ b=await audio.ctx.decodeAudioData(a.buffer); }catch(e){ delete VOX.D[k]; return null; }
  B.set(k,b); if(B.size>60) B.delete(B.keys().next().value); return b;
}
let VOX_CURVE=null;
/* fx: null (priamo), 'radio' (telefón, vysielačka), 'amp' (policajný amplión s ozvenou); at: { x,z } – hlasitosť a smer podľa polohy */
async function voxPlay(who, text, o){
  o=o||{}; if(!audio.ctx || audio.muted) return 0; const b=await voxBuf(who,text); if(!b) return 0; const c=audio.ctx, s=c.createBufferSource(), g=c.createGain(); s.buffer=b; if(o.rate) s.playbackRate.value=o.rate;
  let v=(o.vol||1)*.95, out=s; const link=n=>{ out.connect(n); out=n; };
  if(o.at){ const dx=o.at.x-camera.position.x, dz=o.at.z-camera.position.z, d=Math.hypot(dx,dz), R=o.ref||9; v*=Math.min(1,R/(d+R*.45)); if(d>R*14) return 0; if(c.createStereoPanner){ const p=c.createStereoPanner(), e=camera.matrixWorld.elements; p.pan.value=Math.max(-.8,Math.min(.8,(dx*e[0]+dz*e[2])/(d+2))); link(p); } }
  if(o.fx){ const hp=c.createBiquadFilter(), lp=c.createBiquadFilter(), ws=c.createWaveShaper(); hp.type='highpass'; lp.type='lowpass'; hp.frequency.value=o.fx==='amp'? 420 : 480; lp.frequency.value=o.fx==='amp'? 3300 : 2900;
    if(!VOX_CURVE){ VOX_CURVE=new Float32Array(257); for(let i=0;i<257;i++) VOX_CURVE[i]=Math.tanh((i/128-1)*3.2)*.8; } ws.curve=VOX_CURVE; link(hp); link(ws); link(lp); }
  g.gain.value=v; link(g); g.connect(audio.master); if(o.fx==='amp'){ const dl=c.createDelay(.5), dg=c.createGain(); dl.delayTime.value=.19; dg.gain.value=.3; g.connect(dl); dl.connect(dg); dg.connect(audio.master); dg.connect(dl); setTimeout(()=>{ try{ dg.disconnect(); }catch(_){} },(b.duration+2)*1000); }
  s.start(); if(o.main){ voxStop(); VOX.src=s; s.onended=()=>{ if(VOX.src===s) VOX.src=null; }; } return b.duration/(o.rate||1);
}
function voxStop(){ if(VOX.src){ try{ VOX.src.onended=null; VOX.src.stop(); }catch(_){} VOX.src=null; } }
/* ---------- titulky ---------- */
function voxSubInit(){
  const st=document.createElement('style'); st.textContent=`#voxSub{position:absolute;left:50%;bottom:7%;transform:translateX(-50%);max-width:min(860px,86vw);text-align:center;font:500 20px/1.38 system-ui,"Segoe UI",sans-serif;color:#fff;background:rgba(8,12,18,.66);padding:7px 16px 9px;border-radius:9px;text-shadow:0 1px 2px #000;pointer-events:none;opacity:0;transition:opacity .16s;z-index:61}
#voxSub.on{opacity:1}#voxSub b{color:#ffd05a;font-weight:700;margin-right:7px}body.touch #voxSub{font-size:15px;bottom:4%;max-width:46vw}body.touch.armedVeh:not(.stoCine) #voxSub,body.touch.foot:not(.stoCine) #voxSub{bottom:calc(4% + 40px)}@media(max-width:560px){body.touch:not(.stoCine) #voxSub,body.touch.armedVeh:not(.stoCine) #voxSub,body.touch.foot:not(.stoCine) #voxSub{bottom:276px;max-width:72vw}}body.stoCine #voxSub{bottom:2.6vh;background:none;max-width:min(1180px,94vw);font-size:min(20px,2.6vh)}`;
  document.head.appendChild(st); VOX.sub=document.createElement('div'); VOX.sub.id='voxSub'; document.body.appendChild(VOX.sub);
}
function voxSub(name, text, t){ if(!VOX.sub) voxSubInit(); VOX.sub.innerHTML=(name? '<b>'+name+'</b>' : '')+text; VOX.sub.classList.add('on'); VOX.subT=t; }
function voxSubOff(){ if(VOX.sub) VOX.sub.classList.remove('on'); VOX.subT=0; }
function voxUpdate(dt){
  if(VOX.subT>0 && (VOX.subT-=dt)<=0) voxSubOff();
  const want= VOX.src? .35 : 1; if(Math.abs(want-VOX.duck)>.005){ VOX.duck+=(want-VOX.duck)*Math.min(1,dt*5); musicDuck(VOX.duck); }   // hudba pod rečou stíchne
}
/* ---------- krátke výkriky podľa situácie: chodci, cyklisti, hrdina ---------- */
const VOX_FEM=p=>{ const L=p && p.k!==undefined && PRS.rec[p.k] && PRS.rec[p.k].L; return !!(L && L.fem); };
function voxPed(p, text){   // hlas k bubline chodca (peds.js say): jazyk + pohlavie, dvaja rôzni hovoriaci
  const t=performance.now(); if(t-VOX.last<350 || !p) return; const w=(p.lang||'sk')+(VOX_FEM(p)? 'F' : 'M')+((p.k||0)%2); VOX.last=t; voxPlay(w,text,{ at:p, ref:11, rate:.96+((p.k||0)%5)*.022, vol:1.1 });
}
const VOX_HERO={ ow1:'Au!', ow2:'Do kelu!', ow3:'To bolelo.', ok1:'To je ono!', ok2:'Paráda!' };
function voxSay(who, keys, o){ const k=keys[Math.random()*keys.length|0]; if(who==='hero') voxPlay('hero',VOX_HERO[k],{ vol:.9 }); }

/* ---------- policajný amplión pri naháňačke ---------- */
const VOX_POL=['Stoj, polícia!','V mene zákona, stojte!','Zastavte vozidlo!','Zastavte vozidlo pri krajnici!','Okamžite zastavte!','Vypnite motor a vystúpte s rukami nad hlavou!','Polícia! Zastavte, lebo použijeme donucovacie prostriedky!','Vodič, zastavte! Nemáte kam ujsť!','Toto je posledná výzva, zastavte!','Uvoľnite cestu! Polícia!'];
const VOX_POLF=['Stoj, polícia!','Ruky hore!','Zahoďte zbraň!','Ľahnite si na zem!','Stoj, lebo strelím!'], VOX_POLB=['Zosadnite z bicykla!','Cyklista, zastavte!'], VOX_POLH=['Tu polícia, vo vrtuľníku! Zastavte vozidlo!','Vidíme vás zhora, zastavte!'];
const VOX_POLA=['Držte sa za nami, kolegovia!','Nemocnica je opačným smerom!','Uvoľnite cestu záchranke!','Kolegovia, čo ten pacient tak vonia?','Kolegovia, kam to idete?'];   // hliadka chce sanitku odprevadiť (misia Mestská zeleň)
const VOXP={ t:2.5, last:'' };
function voxPolice(dt){
  if(!POLICE.on || state!=='drive'){ VOXP.t=Math.min(VOXP.t,2.2); return; } VOXP.t-=dt; if(VOXP.t>0 || VOX.src) return;
  let U=null, bd=130; for(const q of POLICE.units){ const d=Math.hypot(q.x-car.x,q.z-car.z); if(d<bd){ bd=d; U=q; } } const heli=HELI.on && HELI.phase==='chase' && HELI.dist<160 && Math.random()<.3; if(!U && !heli){ VOXP.t=1; return; }
  const L=POLICE.lines && !heli? POLICE.lines : heli? VOX_POLH : FOOT.on? VOX_POLF : bmxOn() && Math.random()<.6? VOX_POLB : VOX_POL; let s; do s=pick(L); while(s===VOXP.last && L.length>1); VOXP.last=s; VOXP.t=5.5+Math.random()*5;
  voxPlay(heli? 'pol2' : 'pol'+(U.vx0??(U.vx0=Math.random()*3|0)),s,{ fx:'amp', at:heli? HELI : U, ref:34, vol:1.15 }); voxSub(heli? '🚁 POLÍCIA' : '📢 POLÍCIA',s,voxLen(s)+.4);
}
