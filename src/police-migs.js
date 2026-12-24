'use strict';
// Levice 3D – dva policajné MiG-29: vzlietnu, keď hráč zostrelí dopravné lietadlo (volá alnKill v airliners.js)
// Najprv vyzývajú na pristátie, po PMG_WARN s strieľajú tepelné rakety (stav a let rakety robí sam.js – platia svetlice F).
// Koniec: pristátie a zastavenie (zatknutie), havária, zostrelenie oboch, alebo útek – ďaleko, alebo nízko nad zemou mimo dohľadu.
// Slovenská polícia stíhačky nemá, náter je vymyslený.
const PMG={ on:false, wait:0, list:[], t:0, near:1e9, cd:0, lost:0, caught:0, reset:0, warned:0 };
const PMG_WARN=14, PMG_VMAX=375, PMG_FAR=9000;   // s výzvy, m/s (forsáž MiG-29 hráča je rýchlejšia), m pre útek
// raketa: slabšia než PVO; na L-39, ktorý svetlice nemá, ešte slabšia – dá sa jej uhnúť zákrutou
const PMG_K={ mig:{ air:true, vmax:680, burn:3, acc:260, gmax:11, life:9, L:2.9, d:.13, ign:0, smoke:.45 }, l39:{ air:true, vmax:520, burn:2.5, acc:220, gmax:5, life:8, L:2.9, d:.13, ign:0, smoke:.45 } };
const _pmA=new THREE.Vector3(), _pmB=new THREE.Vector3(), _pmC=new THREE.Vector3(), _pmE=new THREE.Euler();

function pmgBuild(){
  if(PMG.list.length) return;
  const src=[]; JET.group.traverse(o=>src.push(o)); const off=new Set([...JET.gearParts,...JET.flames,...JET.lights,...(JET.landLights||[]),JET.vapor,...JET.wingVapor]), mats=new Map();
  // biely trup, modré diely; sklo, dýzy a pneumatiky ostávajú
  const mat=m=>{ if(!m || !m.isMeshLambertMaterial) return m; let n=mats.get(m); if(!n){ n=m; const c=m.color.getHex(); if(m.map && c===0xffffff && m.map!==null && !mats.done){ mats.done=true; n=new THREE.MeshLambertMaterial({ color:0xf1f4f6, side:m.side }); } else if(!m.map && (c===0x2c3237 || c===0x5f686e)) n=new THREE.MeshLambertMaterial({ color:0x1746a2, side:m.side }); mats.set(m,n); } return n; };
  const tex=new THREE.CanvasTexture(texCanvas(512,128,g=>{ g.fillStyle='#1746a2'; g.fillRect(0,0,512,128); g.fillStyle='#fff'; g.font='800 98px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('POLÍCIA',256,70,480); }));
  tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); const sign=new THREE.MeshLambertMaterial({ map:tex, side:THREE.FrontSide });
  for(let i=0;i<2;i++){
    const g=JET.group.clone(true), D=[], rm=[]; g.traverse(o=>D.push(o));
    src.forEach((o,k)=>{ if(off.has(o)) D[k].visible=false; else D[k].visible=true; if(D[k].isLight) rm.push(D[k]); if(D[k].isMesh){ D[k].material=Array.isArray(o.material)? o.material.map(mat) : mat(o.material); } });
    for(const l of rm) l.parent.remove(l);   // počet svetiel v scéne sa nesmie zmeniť
    for(const s of [-1,1]) for(const up of [1,-1]){ const p=new THREE.Mesh(new THREE.PlaneGeometry(3,.75),sign); p.rotation.set(-up*Math.PI/2,0,up>0? Math.PI : 0,'XYZ'); p.position.set(s*3.35,up>0? .1 : -.2,-.75); p.rotation.y=0; g.add(p); }   // nápis na krídlach zhora aj zdola
    const B=[]; for(const [c,x] of [[0xff2020,-.55],[0x2f6bff,.55]]) for(const y of [.95,-.6]){ const m=new THREE.SpriteMaterial({ map:jetPuffTex(), color:c, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); m.userData.glow=true;
      const s=new THREE.Sprite(m); s.position.set(x,y,.6); g.add(s); B.push(s); }
    g.name='policajný MiG '+(i+1); g.userData={ sat:true }; g.visible=false; g.traverse(o=>o.layers.enable(SAT_LAYER)); scene.add(g);
    PMG.list.push({ pm:true, g, B, side:i? 1 : -1, pos:new THREE.Vector3(), vel:new THREE.Vector3(), dir:new THREE.Vector3(), V:0, h:0, bank:0, hp:6, alive:false, on:false }); }
}
// hráč zostrelil dopravné lietadlo; počas misie polícia nelieta
function pmgAlert(){ if(PMG.on || PMG.wait>0 || !JET.on || MIS.phase==='run') return; PMG.wait=3; }
function pmgSpawn(){
  pmgBuild(); _pmA.copy(SAM.jv); if(_pmA.lengthSq()<400) _pmA.set(0,0,1).applyQuaternion(JET.q); _pmA.y=0; _pmA.normalize();
  for(const T of PMG.list){ T.pos.copy(JET.pos).addScaledVector(_pmA,-5200); T.pos.x+=_pmA.z*T.side*260; T.pos.z-=_pmA.x*T.side*260; T.pos.y=Math.max(JET.pos.y+150,groundH(T.pos.x,T.pos.z)+500);
    T.dir.copy(_pmA); T.V=300; T.h=Math.atan2(_pmA.x,_pmA.z); T.bank=0; T.turn=0; T.hp=6; T.alive=T.on=true; T.em=0; T.g.visible=true; }
  Object.assign(PMG,{ on:true, t:0, cd:0, lost:0, caught:0, warned:0, near:5200 });
  if(audio.ctx) chaseMusic(true); showMsg('🚨 Zostrelil si civilné lietadlo! Idú po tebe dva policajné MiGy',3600);
}
function pmgEnd(msg){
  PMG.wait=0; if(!PMG.on) return; PMG.on=false;
  for(const T of PMG.list) if(T.alive){ T.alive=T.on=false; T.g.visible=false; }   // horiace vraky ešte dopadnú
  if(!POLICE.on){ chaseMusic(false); const el=document.getElementById('chase'); if(el) el.classList.remove('on'); }
  if(msg) showMsg(msg,3200);
}
function pmgKill(T){
  if(!T.alive) return; T.alive=T.on=false; T.vel.copy(T.dir).multiplyScalar(T.V); misBlast(T.pos,1.4);
  if(!PMG.list.some(q=>q.alive)) pmgEnd('😎 Oba policajné MiGy sú dole'); else showMsg('💥 Policajný MiG zostrelený, ešte jeden',2000);
}
function pmgStep(dt){
  if(PMG.reset>0 && (PMG.reset-=dt)<=0 && JET.on && state==='drive') jetReset();   // po zatknutí nový štart z dráhy
  if(!PMG.on && !(PMG.wait>0) && !PMG.list.some(T=>T.g.visible)) return;
  const gone=!JET.on || state==='menu';
  if(gone || JET.crashT>0 || MIS.phase==='run' || typeof BOOM!=='undefined' && BOOM.on) pmgEnd(!gone && PMG.on && JET.crashT>0? '🚔 Policajné MiGy ťa dostali' : '');
  if(dt<=0) return;
  if(PMG.wait>0 && (PMG.wait-=dt)<=0) pmgSpawn();
  let near=1e9; for(const T of PMG.list){ if(T.alive){ pmgFly(T,dt); near=Math.min(near,T.d); } else if(T.g.visible) pmgFall(T,dt); if(T.g.visible) pmgPose(T); }
  if(!PMG.on) return; PMG.near=near; PMG.t+=dt; PMG.cd-=dt;
  // výzva: prvá, keď sa priblížia, druhá tesne pred paľbou
  if(near<3500 && PMG.warned===0){ PMG.warned=1; PMG.t=0; showMsg('📻 Tu polícia! Okamžite pristaň a zastav!',3000); jetSay('Tu polícia. Okamžite pristaň.',true); }
  if(PMG.warned===1 && PMG.t>PMG_WARN){ PMG.warned=2; PMG.cd=2; showMsg('📻 Posledná výzva! Začíname paľbu'+(JET.type==='mig'? (IS_TOUCH? ' (✨ svetlice)' : ' (F = svetlice)') : ' – uhýbaj zákrutami'),3000); }
  const agl=JET.pos.y-groundH(JET.pos.x,JET.pos.z);
  // odpálenie: cieľ pred nosom, naraz jedna raketa
  if(PMG.warned===2 && PMG.cd<=0 && !JET.ground && agl>40 && !SAM.mis.some(M=>M.on && M.pmg)) for(const T of PMG.list){
    if(!T.alive || T.d<700 || T.d>3200 || _pmA.copy(JET.pos).sub(T.pos).normalize().dot(T.dir)<.9) continue; pmgFire(T); PMG.cd=15+Math.random()*7; break; }
  if(JET.ground && JET.V<3 && near<4000){ if((PMG.caught+=dt)>3){ PMG.reset=2.8; pmgEnd('🚔 Pristál si a polícia ťa zatkla'); return; } } else PMG.caught=0;
  // útek: ďaleko od oboch, alebo nízko nad terénom a aspoň 2,5 km – radar ho stratí v odrazoch od zeme
  if((PMG.warned || PMG.t>15) && (near>PMG_FAR || near>2500 && agl<150 && !JET.ground)) PMG.lost+=dt; else PMG.lost=Math.max(0,PMG.lost-dt*2);
  if(PMG.lost>12){ pmgEnd('😎 Policajné MiGy ťa stratili'); return; }
  const el=document.getElementById('chase'); if(el && !POLICE.on){ el.classList.add('on'); const n=PMG.list.filter(T=>T.alive).length;
    const s=PMG.caught>.3? '🚔 Zatýkajú ťa – '+Math.max(0,3-PMG.caught).toFixed(1).replace('.',',')+' s' : '🚨 POLICAJNÝ MiG'+(n>1? ' ×2' : '')+' – '+(near/1000).toFixed(1).replace('.',',')+' km'+(PMG.lost>0? ' · strácajú ťa '+Math.ceil(12-PMG.lost)+' s' : ''); if(el.textContent!==s) el.textContent=s; }
}
function pmgFly(T,dt){
  const J=JET.pos, jv=SAM.jv, V=jv.length(), d=T.d=T.pos.distanceTo(J);
  // miesto za hráčom (každý na svojej strane), zďaleka s predstihom; hráč na zemi: krúžia nad ním
  if(JET.ground || V<40){ const a=PMG.t*.16+(T.side>0? Math.PI : 0); _pmA.set(J.x+Math.cos(a)*1100,groundH(J.x,J.z)+420,J.z+Math.sin(a)*1100); }
  else { _pmB.copy(jv).divideScalar(V); _pmA.copy(J).addScaledVector(jv,Math.min(6,Math.max(0,d-900)/400)).addScaledVector(_pmB,PMG.warned===2? -1100 : -420); _pmA.x+=_pmB.z*T.side*130; _pmA.z-=_pmB.x*T.side*130; _pmA.y+=25;
    // hráč ho má pred nosom: otočí sa a ide proti nemu (tesne popri ňom), až potom za chvost
    if(d<4500 && _pmC.copy(T.pos).sub(J).dot(_pmB)>d*.3) _pmA.set(J.x+_pmB.z*T.side*70,J.y+25,J.z-_pmB.x*T.side*70); }
  const dw=_pmA.distanceTo(T.pos), Vw=Math.max(110,Math.min(PMG_VMAX,JET.ground? 170 : V+Math.max(-45,Math.min(150,(dw-60)*.12))));
  _pmA.sub(T.pos).normalize(); if(dw<90 && V>40) _pmA.lerp(_pmB,.8).normalize();
  // terén pred nosom má prednosť pred cieľom
  let up=-1; for(const s of [0,500,1100,1900]) up=Math.max(up,(groundH(T.pos.x+T.dir.x*s,T.pos.z+T.dir.z*s)+140-T.pos.y)/Math.max(350,s));
  _pmA.y=Math.max(Math.min(.8,up),Math.max(-.7,Math.min(.8,_pmA.y))); _pmA.normalize();
  // zákruta najviac ~7,5 g, kurz a sklon zvlášť: pri cieli presne za chvostom (hráč ho má pred nosom) by miešanie dvoch opačných
  // smerov smer nezmenilo a MiG by odlietal rovno preč. Raz začatá strana otočky platí, kým cieľ nie je pred krídlami.
  const p0=Math.asin(Math.max(-1,Math.min(1,T.dir.y))), p1=Math.asin(Math.max(-1,Math.min(1,_pmA.y))), h0=Math.atan2(T.dir.x,T.dir.z), w=Math.min(.6,75/T.V)*dt;
  let da=angWrap(Math.atan2(_pmA.x,_pmA.z)-h0); if(Math.abs(da)>2){ if(!T.turn) T.turn=Math.abs(da)>3? T.side : Math.sign(da); if(da*T.turn<0) da+=2*Math.PI*T.turn; } else T.turn=0;
  const step=(e,m)=>Math.max(-m,Math.min(m,Math.abs(e)<.15? e*Math.min(1,dt*2.2) : e)), h=h0+step(da,w/Math.max(.5,Math.cos(p0))), p=p0+step(p1-p0,w*.7);
  T.dir.set(Math.sin(h)*Math.cos(p),Math.sin(p),Math.cos(h)*Math.cos(p));
  // v ostrej otočke uberie, aby sa otočil na menšom priestore; inak doháňa
  T.V+=Math.max(-28*dt,Math.min(24*dt,(Math.abs(da)>1? Math.min(Vw,230) : Vw)-T.V));
  const dh=angWrap(h-T.h)/dt; T.h=h; T.bank+=(Math.max(-1.35,Math.min(1.35,-Math.atan(dh*T.V/9.81)))-T.bank)*Math.min(1,dt*2.5);
  T.vel.copy(T.dir).multiplyScalar(T.V); T.pos.addScaledVector(T.vel,dt); const gy=groundH(T.pos.x,T.pos.z)+25; if(T.pos.y<gy) T.pos.y=gy;
}
function pmgFall(T,dt){
  T.vel.multiplyScalar(1-.12*dt); T.vel.y-=9.81*dt; T.pos.addScaledVector(T.vel,dt); T.dir.copy(T.vel).normalize(); T.bank+=dt*3.2;
  if((T.em-=dt)<=0){ T.em=.05; alnSmoke(T.pos,1.1); }
  const gy=groundH(T.pos.x,T.pos.z); if(T.pos.y<gy+1){ T.pos.y=gy+1; misBlast(T.pos,2); T.g.visible=false; }
}
function pmgPose(T){
  T.g.position.copy(T.pos); T.g.quaternion.setFromEuler(_pmE.set(-Math.asin(Math.max(-1,Math.min(1,T.dir.y))),T.h,T.bank,'YXZ'));
  const q=(performance.now()/1000*2.2+(T.side>0? .3 : 0))%1, d=T.pos.distanceTo(camera.position), z=Math.max(1.6,d*.011);   // majáky vidno aj z diaľky
  T.B.forEach((s,i)=>{ s.visible=T.alive && (i<2? q<.25 || q>.3 && q<.45 : q>.5 && q<.75 || q>.8 && q<.95); s.scale.set(z,z,1); });
}
function pmgFire(T){
  samFxInit(); const K=PMG_K[JET.type==='l39'? 'l39' : 'mig']; let M=SAM.mis.find(m=>!m.on && m.pmg);
  if(!M){ M={ g:samMissileMesh(K), kind:'ir', pmg:true, pos:new THREE.Vector3(), dir:new THREE.Vector3(), vel:new THREE.Vector3() }; SAM.mis.push(M); }
  M.pos.copy(T.pos).addScaledVector(T.dir,9); M.pos.y-=1.5; M.dir.copy(T.dir);
  Object.assign(M,{ on:true, t:0, V:T.V+30, lit:true, trailAcc:0, tgt:'jet', emit:0, other:false, site:T, K, tries:0, lostT:0 });
  M.g.visible=true; M.g.position.copy(M.pos); M.g.quaternion.setFromUnitVectors(_pmC.set(0,0,1),M.dir); samIgnite(M);
  jetSfx('launch',Math.max(.2,1-T.d/5000)); showMsg('🚀 Policajný MiG odpálil raketu!',1400);
}

/* ---------- zásahy hráča, HUD a mapa (volá airliners.js) ---------- */
function pmgNear(p,r){ return PMG.on? PMG.list.find(T=>T.alive && p.distanceTo(T.pos)<r)||null : null; }
function pmgHudDraw(g,W,H,S){
  if(!PMG.on || JET.crashT>0) return;
  g.save(); g.setLineDash([]); g.shadowColor='rgba(0,0,0,.7)'; g.shadowBlur=3; g.textAlign='center'; g.textBaseline='middle'; g.font='700 '+Math.round(Math.max(11,11*S))+'px Consolas,"DejaVu Sans Mono",monospace'; g.lineWidth=Math.max(1.5,1.8*S);
  for(const T of PMG.list){ if(!T.alive) continue; g.fillStyle=g.strokeStyle=(performance.now()+(T.side>0? 300 : 0))%600<300? '#ff4a3a' : '#5f93ff'; const km=(T.d/1000).toFixed(1).replace('.',',')+' km';
    const v=_pmA.copy(T.pos).applyMatrix4(camera.matrixWorldInverse), front=v.z<0, a=Math.atan2(-v.y,v.x); v.applyMatrix4(camera.projectionMatrix); const x=(v.x+1)/2*W, y=(1-v.y)/2*H, r=12*S;
    if(front && x>40 && x<W-40 && y>40 && y<H-40){ g.strokeRect(x-r,y-r,2*r,2*r); g.fillText('POLÍCIA '+km,x,y-r-9*S); }
    else { const R=Math.min(W,H)*.27, px=W/2+Math.cos(a)*R, py=H/2+Math.sin(a)*R; g.save(); g.translate(px,py); g.rotate(a); g.beginPath(); g.moveTo(12*S,0); g.lineTo(-5*S,-7*S); g.lineTo(-5*S,7*S); g.closePath(); g.fill(); g.restore(); g.fillText(km,W/2+Math.cos(a)*(R-30*S),H/2+Math.sin(a)*(R-20*S)); } }
  g.restore();
}
function pmgMapDraw(g,s,R){
  if(!PMG.on) return; g.save(); g.strokeStyle='#fff'; g.lineWidth=1.5;
  for(const T of PMG.list){ if(!T.alive) continue; let x=(T.pos.x-car.x)*s, z=(T.pos.z-car.z)*s; const d=Math.hypot(x,z), m=R-6; if(d>m){ x*=m/d; z*=m/d; } g.fillStyle=(performance.now()%500)<250? '#ff2a2a' : '#2a5bff'; g.beginPath(); g.arc(x,z,5,0,Math.PI*2); g.fill(); g.stroke(); }
  g.restore();
}
