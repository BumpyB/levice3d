'use strict';
// Levice 3D – načítavacia obrazovka: zábery priamo z hry (nahráva ich tools/loadclips.js): v lete media/nacitanie.mp4, v zime media/nacitanie-zima.mp4.
// Kreslené animácie (#ldStage v levice-3d.html) ostávajú ako záloha: ukazujú sa, kým video nie je pripravené, keď chýba
// (jednosúborová verzia), keď ho prehliadač nevie prehrať, pri šetrení dát a s ?kreslene v adrese.
// Video dekóduje prehliadač mimo hlavného vlákna, preto beží aj počas dlhých úsekov boot().
// Skript sa načíta hneď za #ldStage (pred hrou) – nesmie používať nič z ostatných súborov.
const LV={ slot:4.5, el:null, on:false, want:false, off:false, at:0, zima:false, src:'',
  // klipy v poradí ako vo videu: číslo kreslenej scény s rovnakým námetom (podľa neho hrá zvuk – LD_ORDER, load-sound.js);
  // drift BMW (10) a vianočné trhy (9) kreslený námet nemajú, zvuk pre ne má load-sound.js zvlášť; v zime stojí namiesto žatvy (2) zasnežený kombajn;
  // vzlet z letiska má zvuk scény 11 (prelet MiG-29), scéna 6 znie ako vrtuľový hornoplošník
  order:null, orders:{ leto:[0,4,12,2,1,8,3,11,13,5,7,15,14,18,10], zima:[0,4,12,2,1,8,3,11,9,5,7,15,14,18,10] } };
// ročné obdobie: adresa (?zima / ?leto), voľba hráča v menu, inak kalendár (december až február). Používa ho aj winter.js.
function loadVideoSeason(){
  const m=new Date().getMonth(); let z=m===11 || m<2;
  try{ const s=localStorage.getItem('levice3dSezona'); if(s) z=s==='zima'; }catch(e){}
  const q=/[?&](zima|leto)(?=&|$)/.exec(location.search); if(q) z=q[1]==='zima';
  LV.zima=z; LV.order=LV.orders[z? 'zima' : 'leto']; LV.src='media/nacitanie'+(z? '-zima' : '')+'.mp4';
}
loadVideoSeason();
function loadVideoInit(){
  const v=document.getElementById('ldVideo'), sc=document.querySelectorAll('#ldStage .ldScene');
  if(!v || /[?&]kreslene\b/.test(location.search) || (navigator.connection && navigator.connection.saveData)) return;
  // kreslené scény dostanú rovnaké poradie ako klipy – zvuk potom sedí, aj keby video zlyhalo
  const P=[]; LV.order.forEach((j,k)=>P[j]=k); let n=LV.order.length; for(let j=0;j<sc.length;j++) if(P[j]===undefined) P[j]=n++;
  sc.forEach((el,j)=>el.style.setProperty('--i',P[j])); window.LD_ORDER=P;
  // prvé načítanie začína Mochovcami, každé ďalšie pokračuje tam, kde minulé skončilo (načítanie trvá len 2–4 klipy)
  try{ LV.at=(parseInt(localStorage.getItem('levice3dNacitanie'),10)||0)%LV.order.length; }catch(e){}
  LV.el=v; LV.want=true; document.body.classList.toggle('ldzima',LV.zima);   // v zime sa kým video nenabehne neukážu letné kreslené scény
  const ready=()=>{ if(LV.off || LV.on || v.readyState<2 || v.seeking) return; LV.on=true; document.body.classList.add('ldvid'); };
  v.addEventListener('loadedmetadata',()=>{ if(LV.at) v.currentTime=LV.at*LV.slot; });
  for(const e of ['loadeddata','seeked','playing']) v.addEventListener(e,ready);
  v.addEventListener('error',()=>{ if(!LV.off) loadVideoFail(); });
  v.muted=true; v.src=LV.src;
}
function loadVideoFail(){ LV.want=LV.on=false; document.body.classList.remove('ldvid','ldzima'); }
// volá boot(): kým hráč nestlačí HRAJ, stojí prvá snímka
function loadVideoPlay(){ if(LV.want){ const p=LV.el.play(); if(p) p.catch(()=>{ if(!LV.off) loadVideoFail(); }); } }
// miesto v zvukovej slučke (s); null = video nebeží, platí fáza kreslených scén. Klip k je celý viditeľný od k·4,5 s, zvuk nabieha o 0,5 s skôr.
function loadVideoPhase(){ return LV.want? ((LV.el.readyState? LV.el.currentTime : LV.at*LV.slot)+.5)%(LV.order.length*LV.slot) : null; }
// koniec načítania: zapamätá ďalší klip a uvoľní pamäť videa
function loadVideoStop(){
  if(LV.off) return; LV.off=true; if(!LV.el) return;
  if(LV.on) try{ localStorage.setItem('levice3dNacitanie',(Math.floor(LV.el.currentTime/LV.slot)+1)%LV.order.length); }catch(e){}
  LV.want=LV.on=false; document.body.classList.remove('ldvid','ldzima'); LV.el.pause(); LV.el.removeAttribute('src'); LV.el.load();
}

// --- režim vývojára: prehliadanie záberov (tlačidlo „Zábery z hry“, DEV.ldVideo()) – výber záberu, pauza, zvuk; Esc zatvorí ---
const LV_NAMES=['Mochovce – MiG-29','Naháňačka','Hronský Beňadik',LV.zima? 'Kľačany – kombajn pod snehom' : 'Žatva','Levice – hrad','Výbuch Mochoviec','Kľačany – vlak','Vzlet z letiska',
  LV.zima? 'Vianočné trhy' : 'Námestie – protest','Šiklóš','SES Tlmače','Deska bar','Mochovce v noci','Sídlisko','Drift BMW'];
const LVS={ el:null, v:null, btn:[], ctx:null, src:null };
function loadVideoShow(){
  if(LVS.el) return;
  const css='font:13px "Segoe UI",Arial,sans-serif;padding:4px 9px;border:1px solid #556;border-radius:5px;color:#e8eaec;cursor:pointer;background:#2b3138';
  const el=document.createElement('div'), v=document.createElement('video'), bar=document.createElement('div');
  el.style.cssText='position:fixed;inset:0;z-index:70;background:#000';
  v.style.cssText='width:100%;height:100%;object-fit:contain;display:block'; v.muted=true; v.loop=true; v.playsInline=true; v.src=LV.src;
  bar.style.cssText='position:absolute;left:0;right:0;bottom:0;display:flex;flex-wrap:wrap;gap:5px;justify-content:center;padding:10px;background:rgba(14,18,24,.8)';
  const add=(t,fn)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=t; b.style.cssText=css; b.addEventListener('click',()=>{ fn(); b.blur(); }); bar.appendChild(b); return b; };
  LVS.btn=LV_NAMES.map((n,k)=>add((k+1)+'. '+n,()=>{ v.currentTime=k*LV.slot+.02; v.play().catch(()=>{}); }));
  const pb=add('⏸ Pauza',()=>{ if(v.paused) v.play().catch(()=>{}); else v.pause(); });
  add('✕ Zavrieť (Esc)',loadVideoShowStop);
  v.addEventListener('timeupdate',()=>{ const k=Math.floor(v.currentTime/LV.slot)%LV_NAMES.length; LVS.btn.forEach((b,i)=>b.style.background= i===k? '#2f6f4e' : '#2b3138'); });
  v.addEventListener('playing',()=>{ pb.textContent='⏸ Pauza'; loadVideoShowSound(); });
  v.addEventListener('pause',()=>{ pb.textContent='▶ Prehrať'; loadVideoShowMute(); });
  v.addEventListener('seeking',loadVideoShowMute);
  v.addEventListener('error',()=>{ if(LVS.el===el){ const m=document.createElement('div'); m.textContent='Video '+LV.src+' sa nepodarilo prehrať.'; m.style.cssText='position:absolute;top:45%;left:0;right:0;text-align:center;color:#ff9d9d;font:18px sans-serif'; el.appendChild(m); } });
  el.append(v,bar); document.body.appendChild(el); LVS.el=el; LVS.v=v;
  window.addEventListener('keydown',loadVideoShowKey,{ capture:true });
  v.play().catch(()=>{});
}
function loadVideoShowKey(e){ if(e.code!=='Escape') return; e.preventDefault(); e.stopPropagation(); loadVideoShowStop(); }
// zvuková slučka načítavania od miesta, kde je video (len ak je zoradená podľa klipov – s ?kreslene nie je)
function loadVideoShowSound(){
  loadVideoShowMute(); if(!LV.el || !LD_SND.buf) return;
  try{ const C=window.AudioContext||window.webkitAudioContext, c=LVS.ctx||(LVS.ctx=new C()), s=c.createBufferSource(), g=c.createGain(), T=LV.order.length*LV.slot;
    c.resume(); g.gain.value=.8; s.buffer=LD_SND.buf; s.loop=true; s.loopEnd=T; s.connect(g); g.connect(c.destination); s.start(0,(LVS.v.currentTime+.5)%T); LVS.src=s; }catch(e){ console.debug('zábery – zvuk:',e); }
}
function loadVideoShowMute(){ if(LVS.src){ try{ LVS.src.stop(); }catch(e){} LVS.src=null; } }
function loadVideoShowStop(){
  if(!LVS.el) return; const { el, v }=LVS; LVS.el=null;
  window.removeEventListener('keydown',loadVideoShowKey,{ capture:true });
  loadVideoShowMute(); if(LVS.ctx){ LVS.ctx.close().catch(()=>{}); LVS.ctx=null; }
  v.pause(); v.removeAttribute('src'); v.load(); el.remove(); LVS.v=null;
}
loadVideoInit();
