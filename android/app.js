'use strict';
// Levice 3D – doplnok len pre Android appku (do kópie levice-3d.html ho ako prvý skript vloží tools/apk.py)
(()=>{
  // zvuky: appka na pozadí má byť ticho, WebView sám Web Audio nestíši
  const all=[], C=window.AudioContext; let held=[], hid=false;
  if(C) window.AudioContext=class extends C{ constructor(...a){ super(...a); all.push(this); } };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){ hid=typeof state!=='undefined' && (state==='drive' || state==='paused'); held=all.filter(c=>c.state==='running'); for(const c of held) c.suspend(); }
    else { for(const c of held) if(c.state==='suspended') c.resume(); held=[]; if(hid && state==='paused') showMsg('Pauza – ťukni na obrazovku',3000); } });
  // po návrate do appky stačí ťuknúť, telefón nemá kláves P
  addEventListener('pointerdown',e=>{ if(!hid || document.hidden) return; hid=false; if(state==='paused' && e.target.tagName==='CANVAS') gameResume(); },true);
  const key=c=>{ for(const t of ['keydown','keyup']) dispatchEvent(new KeyboardEvent(t,{ code:c, key:c==='KeyP'? 'p' : c, cancelable:true })); };
  // tlačidlo Späť: 'exit' = appka odíde na pozadie
  window.appBack=()=>{
    if(typeof state==='undefined' || state==='loading' || document.getElementById('startGate')) return 'exit';
    if(BIGMAP.touchOn){ BIGMAP.touchOn=false; return 'ok'; }
    if(ASK.on){ askClose(false); return 'ok'; }
    if(state==='menu' && MENU.phase==='mode'){ const c=document.getElementById('modeCred'); if(!c.classList.contains('on')) return 'exit'; c.classList.remove('on'); return 'ok'; }
    const was=state; key('Escape'); if(was==='paused' && state==='paused' && !ASK.on) key('KeyP');
    return 'ok'; };
})();
