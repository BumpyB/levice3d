'use strict';
// Levice 3D – cutscéna: stíhačka narazí do reaktorovej budovy Mochoviec → pohľad zo strechy nemocnice v Leviciach
// (najvyššia budova areálu nemocnice – poliklinika, 75 m) na Mochovce na horizonte, záblesk a jadrový hríb (sprity, rastie a valí sa),
// po ~4 s dunenie s otrasom kamery, na konci stmavnutie a nová stíhačka na dráhe. Medzerník / Enter / Esc preskočí.
// Hríb stojí v smere siluety reaktorovej budovy na horizonte (sky.js) – rovnaká projekcia ~935 m pred kamerou, mimo hmly.
const MOCH_REACTOR_IDS=new Set([294207973, 356040440, 356040435]);   // hlavné výrobné bloky 3+4 a 1+2 (MOCH_BLD)
const BOOM={ on:false, t:0, T0:1.6, END:15.5, grp:null, smoke:[], glow:[], fire:null, el:{} };

function mochBoomStart(hit){
  // najvyššia budova areálu nemocnice (poliklinika – jej strecha je nad lamelami fasády, výhľad na západ je voľný)
  let H=null; for(const b of WORLD.buildings){ if(b.kind!=='hospital' || !inCity(b.cx,b.cz)) continue; bldProps(b); const top=b.yT!==undefined? b.yT : b.poli? groundH(b.cx,b.cz)+(b.lid? b.lid.h : 30) : -1e9;
    if(!H || top>H.top) H={ b, top }; }
  if(!H){ jetCrash('💥 Havária – reaktorová budova'); return; }
  const top=H.top; H=H.b;
  // miesto na streche: okraj strechy smerom k Mochovciam, 4 m od neho; výška strechy + oči
  const tx=hit.cx, tz=hit.cz, d0=Math.hypot(tx-H.cx,tz-H.cz), ux=(tx-H.cx)/d0, uz=(tz-H.cz)/d0;
  let ext=0; for(const p of H.pts) ext=Math.max(ext,(p.x-H.cx)*ux+(p.z-H.cz)*uz);
  const cx=H.cx+ux*(ext-3), cz=H.cz+uz*(ext-3), cy=top+2.6;   // oči nad atikou a lamelami
  Object.assign(BOOM,{ on:true, t:0, cam:{ x:cx, y:cy, z:cz }, target:{ x:tx, z:tz, gy:groundH(tx,tz) }, ux, uz, boomed:false, placed:false, fov0:camera.fov });
  JET.group.visible=false; JET.V=0; jetSound(0,false); jetFogReset();   // bežná hmla (silueta veží stojí pred jej koncom)
  car.x=cx; car.z=cz; car.vx=car.vz=0; car.y=groundH(cx,cz);
  // dohľad dlaždíc ako pri aute: so stíhačkou (4 km) by sa okolo nemocnice postavilo takmer celé mesto – snímky sa pri hríbe sekali
  BOOM.tilesR=[TILES.R_LOAD,TILES.R_KEEP,TILES.R_FULL]; if(JET.tilesR){ TILES.R_LOAD=JET.tilesR[0]; TILES.R_KEEP=JET.tilesR[1]; TILES.R_FULL=qualFull(false); }
  if(TILES.list.length) tilesEnsure(cx,cz,450);
  mochBoomBuild(); BOOM.grp.visible=false;
  document.body.classList.add('cutscene');
  BOOM.el.cap.textContent='Levice – strecha nemocnice'; BOOM.el.cap.style.opacity=1;
}
// sprity hríbu (dym + oranžová žiara) a prekrytia obrazovky (pruhy, záblesk, titulok)
function mochBoomBuild(){
  if(BOOM.grp) return;
  // 26 prekrývajúcich sa mäkkých kruhov (alfa .55 → 0), skladané ako source-over; po pixeloch bez canvasu – v Safari bol hríb pestrofarebný šum
  const blobs=[]; for(let i=0;i<26;i++) blobs.push([40+Math.random()*48, 40+Math.random()*48, 18+Math.random()*26]);
  const tex=fxPixelTex(128,(x,y,o)=>{ let tr=1; for(const [bx,by,r] of blobs){ const t=Math.min(1,Math.max(0,(Math.hypot(x-bx,y-by)-1)/(r-1))); tr*=1-.55*(1-t); } o[3]=1-tr; });
  const G=new THREE.Group(); G.visible=false; scene.add(G); BOOM.grp=G;   // skrytý až do cutscény (165 spritov)
  const mk=(add,color)=>{ const m=new THREE.SpriteMaterial({ map:tex, color, transparent:true, depthWrite:false, fog:false, blending:add? THREE.AdditiveBlending : THREE.NormalBlending });
    if(add) m.userData.glow=true; const s=new THREE.Sprite(m); s.frustumCulled=false; s.renderOrder=add? 3 : 2; G.add(s); return s; };   // renderOrder: nad obláčikmi oblohy (−2)
  // úlohy obláčikov: stĺp, prstenec klobúka (2 vrstvy), kupola, prízemný prstenec
  const roles=[]; for(let i=0;i<16;i++) roles.push({ r:'stem', k:i/16 });
  for(let i=0;i<26;i++) roles.push({ r:'cap', k:i/26 }); for(let i=0;i<14;i++) roles.push({ r:'cap2', k:i/14 });
  for(let i=0;i<7;i++) roles.push({ r:'dome', k:i/7 }); for(let i=0;i<18;i++) roles.push({ r:'skirt', k:i/18 });
  for(const R of roles){ R.j=Math.random(); R.smoke=mk(false,0xb9a896); R.glow=mk(true,0xff7a1a); BOOM.smoke.push(R); }
  BOOM.fire=[mk(true,0xffffff),mk(true,0xffc060),mk(true,0xff6010)];
  const css=document.createElement('style'); css.textContent=
    'body.cutscene #hud,body.cutscene #hint,body.cutscene #miniWrap,body.cutscene #logo,body.cutscene #msg,body.cutscene #touch{visibility:hidden}'+
    '.cutbar{position:fixed;left:0;right:0;height:10vh;background:#000;z-index:50;display:none}body.cutscene .cutbar{display:block}'+
    '#cutFlash{position:fixed;inset:0;z-index:49;pointer-events:none;opacity:0}'+
    '#cutCap{position:fixed;left:0;right:0;bottom:3vh;text-align:center;color:#eee;font:600 22px sans-serif;letter-spacing:.05em;z-index:51;opacity:0;transition:opacity .8s;display:none}body.cutscene #cutCap{display:block}';
  document.head.appendChild(css);
  const div=(id,cls,st)=>{ const e=document.createElement('div'); if(id) e.id=id; if(cls) e.className=cls; Object.assign(e.style,st||{}); document.body.appendChild(e); return e; };
  div(null,'cutbar',{ top:0 }); div(null,'cutbar',{ bottom:0 }); BOOM.el.flash=div('cutFlash'); BOOM.el.cap=div('cutCap');
}
const _bE=t=>1-Math.exp(-t);
function mochBoomUpdate(dt){
  BOOM.t+=dt; const t=BOOM.t, tau=t-BOOM.T0;
  if(t>3.2) BOOM.el.cap.style.opacity=0;
  // poloha hríbu 935 m pred kamerou na streche (BOOM.cam – kamera sa sem presunie až po tomto výpočte) v smere reaktorovej budovy
  // smer = skutočná reaktorová budova (silueta veží na horizonte leží v tom istom smere). Predtým sa brala poloha siluety –
  // rátala sa od kamery, ktorá v prvej snímke ešte stála pri stíhačke – hríb skončil 7 km bokom za dohľadom (cutscéna „zamrzla“)
  if(!BOOM.placed){ const c=BOOM.cam, Rm=935, dx=BOOM.target.x-c.x, dz=BOOM.target.z-c.z, d=Math.hypot(dx,dz);
    const px=c.x+dx/d*Rm, pz=c.z+dz/d*Rm, py=c.y+Rm*(BOOM.target.gy-c.y)/d;
    BOOM.grp.position.set(px,py,pz); BOOM.grp.scale.setScalar(Rm/d); BOOM.placed=true; }
  // záblesk a oranžový opar
  const F=BOOM.el.flash;
  if(tau>=0){ BOOM.grp.visible=true; const w=Math.max(0,1-tau/1.1), o=.32*Math.exp(-tau/3);
    F.style.background= w>.02? 'rgba(255,255,250,'+w.toFixed(3)+')' : 'radial-gradient(ellipse at 30% 55%, rgba(255,170,90,'+(o*1.6).toFixed(3)+'), rgba(255,140,60,'+o.toFixed(3)+'))'; F.style.opacity=1; }
  // hríb (v metroch skutočnej veľkosti, skupina je zmenšená na vzdialenosť)
  if(tau>=0){
    const Hc=300+3400*_bE(tau/3.4), Rc=150+1250*_bE(tau/3), glow=Math.exp(-tau/3.5), sm=Math.min(1,tau*1.5), fade=t>BOOM.END-1.5? Math.max(0,(BOOM.END-t)/1.5) : 1;
    for(const R of BOOM.smoke){ const S=R.smoke, L=R.glow, j=R.j; let x=0, y=0, z=0, sz=500;
      if(R.r==='stem'){ y=Hc*R.k*.92; x=Math.sin(j*20+t*.3)*120; z=Math.cos(j*13)*120; sz=(420+260*(1-R.k))*(.5+.5*_bE(tau)); }
      else if(R.r==='cap'||R.r==='cap2'){ const r2=R.r==='cap'? Rc : Rc*.55, a=R.k*Math.PI*2+tau*.12*(R.r==='cap'?1:-1); x=Math.cos(a)*r2; z=Math.sin(a)*r2*.6; y=Hc+(R.r==='cap'? 0 : 320)+Math.sin(a*3+t)*60; sz=(R.r==='cap'? 900 : 800)*(.35+.65*_bE(tau/2.4)); }
      else if(R.r==='dome'){ const a=R.k*Math.PI*2; x=Math.cos(a)*Rc*.25; z=Math.sin(a)*Rc*.2; y=Hc+520; sz=850*(.3+.7*_bE(tau/2.6)); }
      else { const rr=300+2400*_bE(tau/2.2), a=R.k*Math.PI*2; x=Math.cos(a)*rr; z=Math.sin(a)*rr*.5; y=80; sz=500*(.5+_bE(tau/2)); }
      S.position.set(x,y,z); L.position.set(x,y-20,z+5); S.scale.set(sz*1.25,sz,1); L.scale.set(sz*1.1,sz*.9,1);
      const low=R.r==='stem'||R.r==='skirt'? 1 : .7;
      S.material.opacity=Math.min(1,sm)*.9*fade*(R.r==='skirt'? Math.max(0,1-tau/9) : 1); L.material.opacity=glow*low*.85*fade; }
    const fb=420+900*_bE(tau*1.4);
    BOOM.fire.forEach((s,i)=>{ s.position.set(0,250+tau*260+i*30,0); const k=[1,.8,.6][i]; s.scale.set(fb*k*1.2,fb*k*1.2,1); s.material.opacity=Math.max(0,(i? 1 : .9)-tau/(i? 5 : 2.2))*fade; });
    // dunenie s oneskorením (zvuk ide z 12 km – skrátené pre film)
    if(!BOOM.boomed && tau>3.6){ BOOM.boomed=true; mochBoomSound(); }
  }
  if(t>BOOM.END-1.1) { F.style.background='#000'; F.style.opacity=Math.min(1,(t-(BOOM.END-1.1))/1.1); }
  if(t>=BOOM.END) mochBoomEnd();
}
function mochBoomCamera(dt){
  // obláčiky oblohy v smere hríbu skryť (stĺp hríbu je tenký a polopriehľadný – presvitali by cezeň)
  if(BOOM.placed && SKY.clouds) for(const cl of SKY.clouds){ const gp=BOOM.grp.position, c=BOOM.cam;
    const a=Math.atan2(cl.position.x-c.x,cl.position.z-c.z)-Math.atan2(gp.x-c.x,gp.z-c.z); cl.visible=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))>.32; }
  const c=BOOM.cam, tau=BOOM.t-BOOM.T0;
  camera.up.set(0,1,0); camera.position.set(c.x,c.y,c.z);
  // pozerá na horizont, s rastom hríbu dvíha pohľad; pomalé priblíženie
  const g=BOOM.grp, gp=g.position, s=g.scale.x, Hc=tau>0? 300+3400*_bE(tau/3.4) : 0;
  const lx=BOOM.placed? gp.x : c.x+BOOM.ux*900, lz=BOOM.placed? gp.z : c.z+BOOM.uz*900, ly=(BOOM.placed? gp.y : c.y-20)+Hc*s*.45;
  let sx=0, sy=0; if(BOOM.boomed && tau<5.4){ const a=(5.4-tau)/1.8*2.2; sx=(Math.random()-.5)*a; sy=(Math.random()-.5)*a; }
  camera.lookAt(lx+sx, ly+sy, lz);
  camera.fov=48-Math.min(14,Math.max(0,tau)*1.1); camera.updateProjectionMatrix();
  sun.position.set(c.x+DN.off.x,c.y+DN.off.y,c.z+DN.off.z); sun.target.position.set(c.x,c.y,c.z);
}
function mochBoomSound(){
  if(!audio.ctx || audio.muted) return;
  const c=audio.ctx, n=c.sampleRate*7, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); let last=0;
  for(let i=0;i<n;i++){ const w=Math.random()*2-1; last=last*.92+w*.08; d[i]=last*Math.exp(-i/c.sampleRate/1.6)*(i<c.sampleRate*.04? i/(c.sampleRate*.04) : 1)*3; }
  const s=c.createBufferSource(); s.buffer=b; const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=160; const g=c.createGain(); g.gain.value=1.4;
  s.connect(lp); lp.connect(g); g.connect(audio.master); s.start();
}
function mochBoomEnd(){
  if(!BOOM.on) return;
  BOOM.on=false; BOOM.grp.visible=false;
  if(BOOM.tilesR){ [TILES.R_LOAD,TILES.R_KEEP,TILES.R_FULL]=BOOM.tilesR; BOOM.tilesR=null; }   // späť dohľad stíhačky
  if(SKY.clouds) for(const cl of SKY.clouds) cl.visible=true;
  document.body.classList.remove('cutscene');
  BOOM.el.flash.style.opacity=0; BOOM.el.cap.style.opacity=0; camera.fov=BOOM.fov0||62; camera.updateProjectionMatrix();
  JET.reactorHit=null; for(const M of JET_MIS.list){ M.on=false; M.g.visible=false; }
  jetReset(); showMsg('✈️ Nová stíhačka na dráhe',1800);
}
window.addEventListener('keydown',e=>{ if(BOOM.on && BOOM.t>1 && /^(Space|Enter|Escape)$/.test(e.code)){ e.preventDefault(); BOOM.t=Math.max(BOOM.t,BOOM.END-1.1); } });
