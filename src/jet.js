'use strict';
// Levice 3D – stíhačka MiG-29 (štart na letisku Tekovský Hrádok): jednoduchý model v slovenskej digitálnej kamufláži
// (3 odtiene sivej v štvorčekoch, nízkoviditeľné štátne znaky, číslo 0921 podľa fotky), arkádový let.
// Ovládanie: PgUp/PgDn plyn, Shift forsáž, W/S alebo ↑/↓ výškovka (nos dole/hore, ako knipel), ←/→ alebo A/D náklon,
// Q/E smerovka (na zemi predné koleso),
// medzerník brzdy, G podvozok, R raketa. Dotyk: joystick = knipel, NITRO = forsáž, RUČNÁ = brzdy, plyn sám.
// Model: predok +z, hore +y, vpravo −x; počiatok 2 m nad zemou pri vysunutom podvozku (kolesá na y = −2).
const JET={ on:false, built:false, group:null, pos:new THREE.Vector3(), q:new THREE.Quaternion(), V:0, thr:0, ab:false, gear:true, ground:true,
  sink:0, crashT:0, gearH:2.0, cam:new THREE.Vector3(), camUp:new THREE.Vector3(0,1,0), flames:[], gearParts:[], lights:[] };
const JET_VS=62, JET_VROT=58, JET_VMAX=250, JET_VAB=403, JET_MACH=343;   // pádová rýchlosť, zdvihnutie predného kolesa, maximálka plným plynom (900 km/h), s forsážou (1 450 km/h), rýchlosť zvuku (m/s)

// digitálna kamufláž: štvorčeky 8 px v 3 odtieňoch na svetlosivom podklade (zhluky rastú náhodnou prechádzkou)
function jetCamoTex(){
  const N=64, cell=8, C=['#a7b1b6','#7f8a92','#56616a','#c2c8cb'], grid=new Uint8Array(N*N);
  let seed=921; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
  for(const [col,blobs,len] of [[1,26,60],[2,22,45],[3,10,25]]) for(let b=0;b<blobs;b++){
    let x=rnd()*N|0, y=rnd()*N|0; for(let k=0;k<len;k++){ grid[((y+N)%N)*N+(x+N)%N]=col; const d=rnd()*4|0; x+=d===0?1:d===1?-1:0; y+=d===2?1:d===3?-1:0; } }
  const t=new THREE.CanvasTexture(texCanvas(N*cell,N*cell,g=>{ for(let y=0;y<N;y++) for(let x=0;x<N;x++){ g.fillStyle=C[grid[y*N+x]]; g.fillRect(x*cell,y*cell,cell,cell); } }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.NearestFilter; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return t;
}
// trup z prierezov (superelipsa): S = [{ z, w, h, y }], uv = pozdĺž a okolo (kamufláž ~8 m na textúru)
function jetLoft(S, n, ex){
  const pos=[], uv=[], idx=[];
  for(const s of S) for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2, c=Math.cos(a), si=Math.sin(a), e=2/(ex||2.6);
    const x=s.w*Math.sign(c)*Math.abs(c)**e, y=s.y+s.h*Math.sign(si)*Math.abs(si)**e; pos.push(x,y,s.z); uv.push(s.z/8, i/n*(s.w+s.h)*4/8); }
  for(let k=0;k+1<S.length;k++) for(let i=0;i<n;i++){ const a=k*(n+1)+i, b=a+n+1; idx.push(a,a+1,b, a+1,b+1,b); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// plochý diel (krídlo, chvost): obrys v rovine (a, b), hrúbka t, map(a,b,c) → [x,y,z]
function jetSlab(poly, t, map, side){   // side: zvislý diel (kýl) – uv z (z, y), inak z (z, x)
  const shape=new THREE.Shape(poly.map(([a,b])=>new THREE.Vector2(a,b))), g=new THREE.ExtrudeGeometry(shape,{ depth:t, bevelEnabled:false });
  const p=g.attributes.position, uv=[]; for(let i=0;i<p.count;i++){ const a=p.getX(i), b=p.getY(i), c=p.getZ(i)-t/2, v=map(a,b,c); p.setXYZ(i,v[0],v[1],v[2]); uv.push(v[2]/8, (side? v[1] : v[0])/8); }
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.computeVertexNormals(); return g;
}
// nízkoviditeľný štátny znak SR (obrys štítu, dvojkríž na trojvrší) a číslo lietadla – plátno s priehľadným pozadím
function jetDecalTex(kind){
  return new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.clearRect(0,0,w,h); g.strokeStyle=g.fillStyle='#3f4a52'; g.lineWidth=5;
    if(kind==='num'){ g.font='bold 54px sans-serif'; g.textAlign='center'; g.fillText('0921',w/2,h/2+18); return; }
    g.beginPath(); g.moveTo(20,16); g.lineTo(108,16); g.lineTo(108,70); g.quadraticCurveTo(106,104,64,118); g.quadraticCurveTo(22,104,20,70); g.closePath(); g.stroke();
    g.lineWidth=7; g.beginPath(); g.moveTo(64,28); g.lineTo(64,92); g.moveTo(46,44); g.lineTo(82,44); g.moveTo(40,62); g.lineTo(88,62); g.stroke();
    g.lineWidth=4; g.beginPath(); g.arc(42,104,14,Math.PI,0); g.arc(64,98,16,Math.PI,0); g.arc(86,104,14,Math.PI,0); g.stroke(); }));
}
function buildJet(){
  const camo=jetCamoTex(), M=new THREE.MeshLambertMaterial({ map:camo }), dark=new THREE.MeshLambertMaterial({ color:0x2c3237 }),
    nose=new THREE.MeshLambertMaterial({ color:0x5f686e }), metal=new THREE.MeshLambertMaterial({ color:0x55585a }),
    glass=new THREE.MeshPhongMaterial({ color:0x24323c, shininess:80, specular:0x99aabb, transparent:true, opacity:.82 }), tyre=new THREE.MeshLambertMaterial({ color:0x1c1d1e });
  for(const m of [M,dark,nose,metal]) m.side=THREE.DoubleSide;   // zrkadlené diely (−x) majú otočené trojuholníky
  const G=new THREE.Group(), add=(geo,m,o)=>{ const me=new THREE.Mesh(geo,m); if(o) o(me); me.castShadow=true; G.add(me); return me; };
  // rozmery podľa trojpohľadu MiG-29 (dĺžka so sondou 17,4 m, rozpätie 11,36 m, výška 4,73 m); z = 0 pri koreni krídla,
  // y = 0 os trupu (zem y = −2); predok +z, ľavé krídlo +x
  // radóm so sondou a predný trup s kabínou (prierez sa smerom dozadu splošťuje do chrbta)
  add(jetLoft([{z:9.82,w:.03,h:.03,y:-.28},{z:9.3,w:.2,h:.19,y:-.18},{z:8.6,w:.34,h:.34,y:-.06},{z:8.1,w:.42,h:.43,y:0}],14,2),nose);
  add(new THREE.CylinderGeometry(.025,.04,1.3,6).rotateX(Math.PI/2),metal,m=>m.position.set(0,-.28,10.45));
  add(jetLoft([{z:8.1,w:.42,h:.43,y:0},{z:7.0,w:.52,h:.55,y:.08},{z:6.0,w:.6,h:.62,y:.12},{z:4.6,w:.66,h:.6,y:.16},{z:3.4,w:.7,h:.52,y:.18},
    {z:2.0,w:.7,h:.46,y:.18},{z:0,w:.66,h:.4,y:.15},{z:-1.5,w:.56,h:.3,y:.12},{z:-3.5,w:.42,h:.2,y:.1},{z:-4.6,w:.25,h:.12,y:.1}],18,2.3),M);
  // plochý nosný trup medzi chvostovými nosníkmi
  add(jetLoft([{z:3.0,w:.7,h:.14,y:0},{z:1.5,w:1.45,h:.2,y:0},{z:-1,w:1.72,h:.24,y:0},{z:-4.4,w:1.66,h:.2,y:0},{z:-5.1,w:1.25,h:.12,y:0}],16,6),M);
  // gondoly motorov pod trupom (osi ±0,79 m), šikmé nasávania pod LERX, dýzy
  for(const sx of [-1,1]){ const X=sx*.79;
    add(jetLoft([{z:3.75,w:.48,h:.48,y:-.56},{z:2.6,w:.55,h:.53,y:-.54},{z:-1,w:.56,h:.54,y:-.5},{z:-3.0,w:.52,h:.5,y:-.48},{z:-3.75,w:.48,h:.47,y:-.48}],14,3.4),M,m=>m.position.x=X);
    add(new THREE.PlaneGeometry(.98,1.02),dark,m=>{ m.position.set(X,-.6,3.7); m.rotation.x=-.5; });   // nasávanie (horná hrana vpredu)
    add(new THREE.BoxGeometry(1.0,.06,.9),M,m=>{ m.position.set(X,-.02,3.75); });                      // horný klin nad nasávaním
    add(new THREE.CylinderGeometry(.47,.44,1.25,16,1,true).rotateX(Math.PI/2),metal,m=>m.position.set(X,-.48,-4.35));
    add(new THREE.CircleGeometry(.42,16).rotateY(Math.PI),dark,m=>m.position.set(X,-.48,-4.95));
    // forsáž: dva kužele (vonkajší oranžový, vnútorný bledý), aditívne
    const fl=new THREE.Group(); fl.position.set(X,-.48,-5.0); G.add(fl); JET.flames.push(fl);
    for(const [r,l,c,o] of [[.4,3.4,0xff7a20,.75],[.25,2.1,0xffe9b0,.9]]){ const cg=new THREE.ConeGeometry(r,l,14,1,true); cg.rotateX(-Math.PI/2); cg.translate(0,0,-l/2);
      const fm=new THREE.MeshBasicMaterial({ color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false }); fm.userData.glow=true; fl.add(new THREE.Mesh(cg,fm)); }
  }
  // krídlo s nábehovým prechodom (LERX od kabíny), chvostové nosníky, stabilizátory, kýly na nosníkoch (vyklonené von 8°)
  for(const sx of [-1,1]){
    add(jetSlab([[.45,7.4],[.81,5.64],[1.3,3.39],[1.69,1.98],[5.59,-1.02],[5.66,-2.88],[1.69,-2.82],[.55,-2.6]],.13,(a,b,c)=>[sx*a,.08+c,b]),M);
    add(jetLoft([{z:-.3,w:.1,h:.1,y:.06},{z:-1.8,w:.16,h:.16,y:.07},{z:-5.0,w:.15,h:.15,y:.07},{z:-5.35,w:.05,h:.05,y:.07}],10,2.4),M,m=>m.position.x=sx*1.69);
    add(jetSlab([[1.6,-3.27],[3.84,-5.45],[3.84,-6.43],[1.6,-5.05]],.1,(a,b,c)=>[sx*a,-.04+c,b]),M);
    add(jetSlab([[-1.9,0],[-4.25,2.62],[-4.98,2.62],[-5.08,0]],.12,(a,b,c)=>[c,b,a],true),M,m=>{ m.position.set(sx*1.69,.15,0); m.rotation.z=-sx*.14; });
  }
  // kabína: kryt (od 6,9 m po 4,35 m), pilot
  add(new THREE.SphereGeometry(1,16,10,0,Math.PI*2,0,Math.PI/2),glass,m=>{ m.scale.set(.42,.5,1.3); m.position.set(0,.7,5.65); });
  add(new THREE.SphereGeometry(.18,10,8),dark,m=>m.position.set(0,.98,5.4));
  // podvozok: predné koleso pod nasávaniami, hlavné pod koreňom krídla (rozchod 3,1 m); kolesá končia na y = −2
  for(const [x,z,r,strut] of [[0,3.7,.3,1.5],[1.55,-.1,.42,1.0],[-1.55,-.1,.42,1.0]]){
    const s2=add(new THREE.CylinderGeometry(.07,.07,strut,6),metal,m=>m.position.set(x,-2+r+strut/2-.1,z));
    const w=add(new THREE.CylinderGeometry(r,r,.28,14).rotateZ(Math.PI/2),tyre,m=>m.position.set(x,-2+r,z));
    JET.gearParts.push(s2,w); }
  // znaky: štátny znak navrchu krídel a na vonkajšej strane kýlov, číslo na kýloch
  const ems=new THREE.MeshBasicMaterial({ map:jetDecalTex('emblem'), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
  const num=new THREE.MeshBasicMaterial({ map:jetDecalTex('num'), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
  const finX=h=>1.69+Math.sin(.14)*h+.08;   // vonkajšia strana vykloneného kýlu vo výške h nad koreňom
  for(const sx of [-1,1]){
    add(new THREE.PlaneGeometry(1.1,1.1).rotateX(-Math.PI/2),ems,m=>m.position.set(sx*3.9,.16,-1.25));
    add(new THREE.PlaneGeometry(.8,.8).rotateY(sx*Math.PI/2),ems,m=>{ m.position.set(sx*finX(2.0),.15+2.0,-4.55); m.rotation.z=-sx*.14; });
    add(new THREE.PlaneGeometry(1.15,1.15).rotateY(sx*Math.PI/2),num,m=>{ m.position.set(sx*finX(.85),.15+.85,-4.2); m.rotation.z=-sx*.14; });
  }
  // parný kužeľ (Prandtl–Glauertova singularita) okolo trupu a hmla nad krídlami – viditeľné okolo M 1 (jetMesh)
  const vtex=new THREE.CanvasTexture(texCanvas(64,128,(g,w,h)=>{ const gr=g.createLinearGradient(0,0,0,h);
    gr.addColorStop(0,'rgba(255,255,255,0)'); gr.addColorStop(.25,'rgba(255,255,255,.95)'); gr.addColorStop(.55,'rgba(255,255,255,.55)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr; g.fillRect(0,0,w,h); g.globalCompositeOperation='destination-out';
    for(let i=0;i<40;i++){ g.fillStyle='rgba(0,0,0,'+(.15+Math.random()*.35)+')'; g.fillRect(Math.random()*w,0,1+Math.random()*3,h); } }));   // pozdĺžne prúžky
  vtex.wrapS=THREE.RepeatWrapping; vtex.repeat.set(3,1);
  const vm=new THREE.MeshBasicMaterial({ map:vtex, color:0xffffff, transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide });
  const cone=new THREE.CylinderGeometry(.9,4.6,6.5,40,1,true); cone.rotateX(Math.PI/2);   // užší koniec vpredu (+z)
  JET.vapor=add(cone,vm,m=>{ m.position.set(0,.1,-1.2); m.castShadow=false; m.visible=false; });
  const wtex=new THREE.CanvasTexture(texCanvas(128,64,(g,w,h)=>{ for(let i=0;i<60;i++){ const x=Math.random()*w, y=Math.random()*h, r=6+Math.random()*14, gr=g.createRadialGradient(x,y,1,x,y,r);
    gr.addColorStop(0,'rgba(255,255,255,.5)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,w,h); } }));
  const wm=new THREE.MeshBasicMaterial({ map:wtex, transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide });
  JET.wingVapor=[];
  for(const sx of [-1,1]) JET.wingVapor.push(add(jetSlab([[1.3,3.0],[1.69,1.98],[5.4,-.9],[5.5,-2.6],[1.69,-2.5],[1.1,-1.5]],.02,(a,b,c)=>[sx*a,.34+c+(Math.abs(a)-1)*.04,b]),wm,m=>{ m.castShadow=false; m.visible=false; }));
  // pozičné svetlá: červené vľavo (+x), zelené vpravo, biele vzadu
  for(const [x,y,z,c] of [[5.66,.1,-2.0,0xff2020],[-5.66,.1,-2.0,0x20ff40],[0,.15,-5.4,0xffffff]]){
    const sm=new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(texCanvas(32,32,g=>{ const gr=g.createRadialGradient(16,16,1,16,16,15); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,32,32); })),
      color:c, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); sm.userData.glow=true;
    const sp=new THREE.Sprite(sm); sp.position.set(x,y,z); sp.scale.set(1.2,1.2,1); G.add(sp); JET.lights.push(sp); }
  G.visible=false; scene.add(G); JET.group=G; JET.built=true;
}

// stíhačka namiesto auta (štart Tekovský Hrádok)
function jetEnable(on){
  if(!JET.built) return;
  JET.on=on; JET.group.visible=on; if(carGroup) carGroup.visible=!on;
  const hint=document.getElementById('hint');   // nápoveda ovládania vpravo dole: pre stíhačku iná (pôvodnú si odloží)
  if(hint){ if(!JET.hintCar) JET.hintCar=hint.innerHTML;
    hint.innerHTML= on? '<b>PgUp / PgDn</b> – plyn · <b>L-Shift</b> – forsáž<br><b>W / S</b> alebo <b>↑ / ↓</b> – nos dole / hore<br><b>A / D</b> alebo <b>← / →</b> – náklon · <b>Q / E</b> – smerovka<br><b>Medzerník</b> – brzdy · <b>G</b> – podvozok · <b>R</b> – raketa<br><b>Myš</b> (drž a ťahaj) – rozhliadanie · <b>koliesko</b> – priblíženie' : JET.hintCar; }
  document.body.classList.toggle('jet',on);   // panel vľavo dole: ukazovateľ plynu namiesto žltého pásu (levice-3d.html)
  // väčší dohľad v lietadle: dlaždice ďalej (hmla v jetUpdate podľa výšky), auto má pôvodné polomery
  if(!JET.tilesR) JET.tilesR=[TILES.R_LOAD,TILES.R_KEEP];
  TILES.R_LOAD= on? (IS_TOUCH? 1500 : 2500) : JET.tilesR[0]; TILES.R_KEEP= on? TILES.R_LOAD+300 : JET.tilesR[1];
  if(on){ jetReset(); if(audio.engGain && audio.ctx) audio.engGain.gain.setTargetAtTime(0,audio.ctx.currentTime,.05); }
  else { jetSound(0,false); jetCameraOff(); }
}
function jetReset(){
  if(typeof BOOM!=='undefined' && BOOM.on){ mochBoomEnd(); return; }   // R počas cutscény ju ukončí (mochBoomEnd zavolá jetReset znova)
  JET.reactor=null;
  const s=letiskoSpawn(); if(!s) return;
  JET.pos.set(s.x, groundH(s.x,s.z)+JET.gearH, s.z); JET.q.setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2-s.h);
  JET.V=0; JET.thr=0; JET.ab=false; JET.gear=true; JET.ground=true; JET.sink=0; JET.crashT=0; JET.group.visible=true;
  for(const p of JET.gearParts) p.visible=true;
  car.x=s.x; car.z=s.z; car.h=s.h; car.vx=car.vz=0; car.y=JET.pos.y-JET.gearH;
  JET.cam.set(s.x-Math.cos(s.h)*30, JET.pos.y+8, s.z-Math.sin(s.h)*30); JET.camOff=null; JET.superS=false; JET.vaporT=0; JET.shake=0;
  if(TILES.list.length) tilesEnsure(s.x,s.z,450);
  jetMesh(0); jetThrottleHud();
}
window.addEventListener('keydown',e=>{
  if(JET.on && (e.code==='PageUp' || e.code==='PageDown')) e.preventDefault();   // plyn – stránka sa neposúva
  if(!JET.on || state!=='drive' || e.repeat) return;
  if(e.code==='KeyG' && !JET.ground){ JET.gear=!JET.gear; for(const p of JET.gearParts) p.visible=JET.gear; showMsg(JET.gear? 'Podvozok vysunutý' : 'Podvozok zasunutý',1000); }
});
const _jF=new THREE.Vector3(), _jU=new THREE.Vector3(), _jR=new THREE.Vector3(), _jQ=new THREE.Quaternion(), _jA=new THREE.Vector3();
function jetRot(ax,ay,az,ang,local){ _jQ.setFromAxisAngle(_jA.set(ax,ay,az),ang); if(local) JET.q.multiply(_jQ); else JET.q.premultiply(_jQ); }
// arkádový let: rýchlosť pozdĺž nosa, ťah − odpor − tiaž do kopca; pod pádovou rýchlosťou klesá a nos padá;
// v náklone koordinovaná zákruta (ω = g·tan φ / V); na zemi len nos hore od JET_VROT a riadenie predným kolesom
function jetUpdate(dt){
  if(typeof BOOM!=='undefined' && BOOM.on){ mochBoomUpdate(dt); return; }
  jetMissilesUpdate(dt);
  if(JET.reactorHitT>0 && (JET.reactorHitT-=dt)<=0){ const b=JET.reactorHit; JET.reactorHit=null; mochBoomStart(b); return; }   // raketa v reaktore → cutscéna
  if(JET.crashT>0){ JET.crashT-=dt; jetBoom(dt);
    if(JET.reactor && JET.crashT<1.4){ const b=JET.reactor; JET.reactor=null; JET.crashT=0; if(JET_BOOM.g) JET_BOOM.g.visible=false; mochBoomStart(b); return; }   // po ~2 s výbuchu cutscéna z Levíc
    if(JET.crashT<=0){ jetReset(); showMsg('✈️ Nová stíhačka na dráhe',1500); } jetSound(0,false); return; }
  const k=keys, stickY=(k['ArrowDown']||k['KeyS']?1:0)-(k['ArrowUp']||k['KeyW']?1:0)+(IS_TOUCH? -(TOUCH.up?1:0)+(TOUCH.down?1:0) : 0);   // + = nos hore
  const stickX=(k['ArrowRight']||k['KeyD']?1:0)-(k['ArrowLeft']||k['KeyA']?1:0)+(IS_TOUCH? TOUCH.steer : 0), rud=(k['KeyE']?1:0)-(k['KeyQ']?1:0);
  if(k['PageUp']) JET.thr=Math.min(1,JET.thr+dt*.6);
  if(k['PageDown']) JET.thr=Math.max(0,JET.thr-dt*.6);
  if(IS_TOUCH && JET.thr<.85) JET.thr=Math.min(.85,JET.thr+dt*.5);
  JET.ab=!!k['ShiftLeft'] && JET.thr>.5;
  const brake=k['Space']||k['KeyB'];
  _jF.set(0,0,1).applyQuaternion(JET.q); _jU.set(0,1,0).applyQuaternion(JET.q); _jR.set(-1,0,0).applyQuaternion(JET.q);
  const eff=Math.max(.15,Math.min(1,JET.V/90));
  // rýchlosť
  // ťah a odpor: plný plyn vyrovná odpor pri JET_VMAX, s forsážou pri JET_VAB (nad rýchlosťou zvuku)
  const kd=13/(JET_VMAX*JET_VMAX), thrust=JET.thr*13+(JET.ab? kd*JET_VAB*JET_VAB-13 : 0), drag=kd*JET.V*JET.V*(JET.gear?1.25:1);
  JET.V+=(thrust-drag-9.81*_jF.y-(JET.ground? (brake?7:.3)*Math.sign(JET.V) : 0))*dt;
  JET.V=Math.max(0,JET.V);
  // zvuková bariéra: pri prekonaní tresk, otras a parný kužeľ (hysterézia, aby pri M ≈ 1 netreskalo stále)
  if(!JET.superS && JET.V>JET_MACH && !JET.ground){ JET.superS=true; JET.vaporT=1.6; JET.shake=1; jetSfx('sonic',1); showMsg('💥 Zvuková bariéra prekonaná! M 1',1800); }
  else if(JET.superS && JET.V<JET_MACH-15) JET.superS=false;
  JET.vaporT=Math.max(0,(JET.vaporT||0)-dt); JET.shake=Math.max(0,(JET.shake||0)-dt*1.4);
  const gH=groundH(JET.pos.x,JET.pos.z);
  if(JET.ground){
    // na zemi: riadenie predným kolesom (Q/E aj náklon ←/→, A/D), krídla vodorovne, nos hore až od rýchlosti zdvihnutia
    const steer=(rud||stickX)*Math.min(.7,6/Math.max(4,JET.V))*Math.min(1,JET.V/3);
    jetRot(0,1,0,-steer*dt,false);
    const yaw=Math.atan2(_jF.x,_jF.z); let pitch=Math.asin(Math.max(-1,Math.min(1,_jF.y)));
    if(stickY>0 && JET.V>JET_VROT) pitch=Math.min(.32,pitch+stickY*.45*dt); else pitch=Math.max(0,pitch-.6*dt);
    JET.q.setFromEuler(new THREE.Euler(-pitch,yaw,0,'YXZ'));
    _jF.set(0,0,1).applyQuaternion(JET.q);
    JET.pos.addScaledVector(_jF,JET.V*dt);
    const lift=JET.V>JET_VS && _jF.y>.05;
    if(!lift){ JET.pos.y=groundH(JET.pos.x,JET.pos.z)+JET.gearH; }
    else { JET.ground=false; showMsg('🛫 Vzlet! G zasunie podvozok',1600); }
  } else {
    // vo vzduchu: knipel a smerovka v lokálnych osiach, koordinovaná zákruta okolo zvislej osi sveta
    jetRot(1,0,0,-stickY*1.15*eff*dt,true);
    jetRot(0,0,1,stickX*2.6*eff*dt,true);
    jetRot(0,1,0,-rud*.35*eff*dt,true);
    const bank=Math.asin(Math.max(-1,Math.min(1,-_jR.y))), horiz=Math.hypot(_jF.x,_jF.z);
    const w=Math.max(-.6,Math.min(.6,9.81*Math.tan(Math.max(-1.3,Math.min(1.3,bank)))/Math.max(40,JET.V)))*horiz*Math.min(1,JET.V/JET_VS);
    jetRot(0,1,0,-w*dt,false);
    // pod pádovou rýchlosťou: klesanie a nos padá k zemi
    const L=Math.min(1,(JET.V/JET_VS)**2);
    JET.sink+=((1-L)*30-JET.sink)*Math.min(1,dt*1.5);
    if(L<1 && _jF.y>-.7) jetRot(_jR.x,_jR.y,_jR.z,-(1-L)*.8*dt,false);
    _jF.set(0,0,1).applyQuaternion(JET.q);
    JET.pos.addScaledVector(_jF,JET.V*dt); JET.pos.y-=JET.sink*dt;
    // strop ~1 000 m nad terénom: vyššie sa zem stráca v hmle (dlaždice sú postavené do ~2,5 km) – stíhačku mäkko stiahne dole
    const agl=JET.pos.y-groundH(JET.pos.x,JET.pos.z), CEIL=IS_TOUCH? 600 : 1000;
    if(agl>CEIL){ JET.pos.y-=Math.min(40,(agl-CEIL)*.8)*dt; if(_jF.y>0) jetRot(_jR.x,_jR.y,_jR.z,-Math.min(.6,(agl-CEIL)*.01)*dt,false);
      if(!JET.ceilMsg){ JET.ceilMsg=true; showMsg('Výškový strop '+CEIL+' m – vyššie by zem zmizla v hmle',2200); } } else if(agl<CEIL*.75) JET.ceilMsg=false;
    // dotyk so zemou: pristátie (podvozok, malý náklon a klesanie) alebo havária
    const gh=groundH(JET.pos.x,JET.pos.z);
    if(JET.pos.y<gh+JET.gearH){
      const vs=-(_jF.y*JET.V)+JET.sink, roll=Math.abs(Math.asin(Math.max(-1,Math.min(1,_jR.y)))), pitch=Math.asin(Math.max(-1,Math.min(1,_jF.y)));
      if(JET.gear && vs<7 && roll<.3 && pitch>-.12 && pitch<.4){ JET.ground=true; JET.sink=0; JET.pos.y=gh+JET.gearH; showMsg('🛬 Pristátie',1300); }
      else { jetCrash('💥 Havária – náraz do zeme'); return; }
    }
    if(jetHitObstacle()) return;
  }
  // svet okolo: dlaždice, chodci a ostatné moduly berú polohu „auta“ (bez rýchlosti – nikoho nezrazí)
  car.x=JET.pos.x; car.z=JET.pos.z; car.y=JET.pos.y-JET.gearH; car.h=Math.atan2(_jF.z,_jF.x); car.vx=car.vz=0;
  odo+=JET.V*dt;
  // hmla podľa výšky: dlaždice sú v lietadle postavené do TILES.R_LOAD (2,5 km), vo výške sa hmla odsúva až k nim
  if(scene.fog){ const alt=JET.pos.y-gH, k=Math.min(1,Math.max(0,alt-40)/300), F=TILES.R_LOAD-100;
    scene.fog.far=Math.min(F,1500+k*(F-1500)); scene.fog.near=500+k*(F*.45-500); }
  jetMesh(dt); jetSound(JET.thr,JET.ab); jetThrottleHud();
}
// zrážka s budovou (výška z postavenej dlaždice), chladiacou vežou alebo komínom
// prekážka v bode: { kind:'bld'|'tower'|'chim', b } alebo null (budovy s výškou z dlaždice / areálu Mochoviec)
const _jQB=[];
function jetObstacleAt(x,y,z){
  _jQB.length=0; WORLD.bldGrid.query(x,z,_jQB);
  for(const b of _jQB){ if(b.yT===undefined || b.noRender || !b.pts || y-1>b.yT) continue; if(pointInPoly(x,z,b.pts)) return { kind:'bld', b }; }
  if(typeof MOCH!=='undefined'){ for(const T of MOCH.towers) if(Math.hypot(x-T.x,z-T.z)<T.r*.75 && y<(T.gy||0)+T.h) return { kind:'tower' };
    for(const C of MOCH.chims) if(Math.hypot(x-C.x,z-C.z)<C.r+4 && y<groundH(C.x,C.z)+C.h) return { kind:'chim' }; }
  return null;
}
function jetIsReactor(h){ return h && h.kind==='bld' && typeof MOCH_REACTOR_IDS!=='undefined' && MOCH_REACTOR_IDS.has(h.b.id); }
function jetHitObstacle(){
  const p=JET.pos, h=jetObstacleAt(p.x,p.y,p.z); if(!h) return false;
  if(h.kind==='bld') JET.pos.addScaledVector(_jF.set(0,0,1).applyQuaternion(JET.q),-(6+JET.V*.05));   // výbuch pred stenou (inak ho zakryje budova)
  if(jetIsReactor(h)){ jetCrash('💥 Náraz do reaktorovej budovy!'); JET.reactor=h.b; return true; }   // najprv výbuch stíhačky, potom cutscéna
  jetCrash(h.kind==='tower'? '💥 Havária – chladiaca veža' : h.kind==='chim'? '💥 Havária – komín' : '💥 Havária – náraz do budovy'); return true;
}
// ukazovateľ plynu v paneli vľavo dole (zvislý pás; na mobile vodorovný navrchu)
const JET_HUD={ bar:document.getElementById('thrBar'), fill:document.getElementById('thrFill'), pct:document.getElementById('thrPct'), last:-1 };
function jetThrottleHud(){
  const M=(JET.V/JET_MACH).toFixed(2), v=Math.round(JET.thr*100)+(JET.ab? 1000 : 0)+M; if(v===JET_HUD.last || !JET_HUD.fill) return; JET_HUD.last=v;
  const p=Math.round(JET.thr*100)+'%'; JET_HUD.fill.style[IS_TOUCH? 'width' : 'height']=p;
  JET_HUD.bar.classList.toggle('ab',JET.ab); JET_HUD.pct.textContent=(JET.ab? 'FORSÁŽ' : Math.round(JET.thr*100)+' %')+' · M '+M.replace('.',',');
}
function jetMesh(dt){
  const G=JET.group; G.position.copy(JET.pos); G.quaternion.copy(JET.q);
  // para: transonická oblasť (M 0,93–1,08) + krátky záblesk pri prekonaní bariéry
  if(JET.vapor){ const M=JET.V/JET_MACH, tr=JET.ground? 0 : Math.exp(-(((M-1)/.06)**2)), o=Math.min(1,Math.max(tr,(JET.vaporT||0)/1.6));
    const on=o>.02; JET.vapor.visible=on; JET.vapor.material.opacity=o*.8; JET.vapor.scale.set(1+(1-o)*.25,1+(1-o)*.25,1);
    if(on) JET.vapor.material.map.offset.x+=dt*.6;   // prúžky sa pohybujú
    for(const w of JET.wingVapor){ w.visible=on; w.material.opacity=o*.9; } }
  for(const f of JET.flames){ f.visible=JET.ab; if(JET.ab){ const s=.85+Math.random()*.3; f.scale.set(s,s,.8+JET.thr*.4+Math.random()*.2); } }
  const night=typeof DN!=='undefined' && DN.L<.5; for(const l of JET.lights) l.visible=night || !JET.ground;
}
// havária: výbuch (záblesk + dym), po 3,5 s nová stíhačka na dráhe
// výbuch: ohnivé gule (aditívne) a dym zo spritov; jeden pre haváriu stíhačky, ďalšie z bazéna pre rakety
let JET_PUFF_TEX=null;
function jetPuffTex(){ return JET_PUFF_TEX||(JET_PUFF_TEX=new THREE.CanvasTexture(texCanvas(64,64,g=>{ const gr=g.createRadialGradient(32,32,2,32,32,31); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); }))); }
function jetMakeBoom(){
  const B={ g:new THREE.Group(), parts:[], t:9, k:1 }; scene.add(B.g); B.g.visible=false;
  for(let i=0;i<14;i++){ const fire=i<5, m=new THREE.SpriteMaterial({ map:jetPuffTex(), color:fire? 0xffa040 : 0x3a3633, transparent:true, depthWrite:false, blending:fire? THREE.AdditiveBlending : THREE.NormalBlending, fog:false });
    if(fire) m.userData.glow=true; const s=new THREE.Sprite(m); s.userData={ fire, dx:(Math.random()-.5)*2, dz:(Math.random()-.5)*2, up:4+Math.random()*8 }; B.g.add(s); B.parts.push(s); }
  return B;
}
function jetBoomStart(B,pos,k){ B.g.position.copy(pos); B.g.visible=true; B.t=0; B.k=k||1; jetBoomStep(B,0); }
function jetBoomStep(B,dt){
  if(!B.g.visible) return; B.t+=dt; const t=B.t, k=B.k;
  for(const s of B.parts){ const u=s.userData, sz=(u.fire? 6+t*30 : 4+t*14)*k; s.scale.set(sz,sz,1);
    s.position.set(u.dx*t*8*k, (u.up*t+(u.fire?0:t*t*2))*k, u.dz*t*8*k); s.material.opacity=u.fire? Math.max(0,1-t*1.2) : Math.max(0,.8-t*.22); }
  if(t>3.4) B.g.visible=false;
}
const JET_BOOM={ g:null, parts:[] };
function jetCrash(msg){
  JET.crashT=3.5; JET.group.visible=false; JET.V=0; showMsg(msg,2500);
  if(!JET_BOOM.B){ JET_BOOM.B=jetMakeBoom(); JET_BOOM.g=JET_BOOM.B.g; }
  jetBoomStart(JET_BOOM.B, JET.pos, 1); jetSfx('boom',1);
}
function jetBoom(dt){ if(JET_BOOM.B) jetBoomStep(JET_BOOM.B,dt); }

/* ---------- rakety (R): odpálenie spod krídel striedavo, raketový motor zrýchľuje do 700 m/s, dymová stopa, zásah zeme,
   budovy, veže alebo komína = výbuch; zásah reaktorovej budovy Mochoviec → po 1,8 s cutscéna s hríbom ---------- */
const JET_MIS={ list:[], booms:[], puffs:[], pi:0, side:1, cd:0, geo:null };
function jetMissileMesh(){
  const g=new THREE.Group(), body=new THREE.MeshLambertMaterial({ color:0xd9dbd6 }), dark=new THREE.MeshLambertMaterial({ color:0x3a3d40 });
  const tube=new THREE.CylinderGeometry(.09,.09,2.9,8); tube.rotateX(Math.PI/2); g.add(new THREE.Mesh(tube,body));
  const nose=new THREE.ConeGeometry(.09,.4,8); nose.rotateX(Math.PI/2); nose.translate(0,0,1.65); g.add(new THREE.Mesh(nose,dark));
  for(let i=0;i<4;i++){ const f=new THREE.Mesh(new THREE.BoxGeometry(.02,.42,.38),dark); f.position.z=-1.2; f.rotation.z=i*Math.PI/2; f.position.x=Math.sin(i*Math.PI/2)*.18; f.position.y=Math.cos(i*Math.PI/2)*.18; g.add(f); }
  const fm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffb050, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); fm.userData.glow=true;
  const fl=new THREE.Sprite(fm); fl.position.z=-1.7; fl.scale.set(1.6,1.6,1); g.add(fl);
  scene.add(g); return g;
}
function jetFire(){
  if(!JET.on || JET.crashT>0 || (typeof BOOM!=='undefined' && BOOM.on) || JET_MIS.cd>0) return;
  JET_MIS.cd=.35; JET_MIS.side=-JET_MIS.side;
  _jF.set(0,0,1).applyQuaternion(JET.q); _jU.set(0,1,0).applyQuaternion(JET.q); _jR.set(-1,0,0).applyQuaternion(JET.q);
  let M=JET_MIS.list.find(m=>!m.on); if(!M){ M={ g:jetMissileMesh(), pos:new THREE.Vector3(), dir:new THREE.Vector3() }; JET_MIS.list.push(M); }
  M.on=true; M.t=0; M.V=JET.V+25; M.emit=0;
  M.pos.copy(JET.pos).addScaledVector(_jR,JET_MIS.side*2.6).addScaledVector(_jU,-.5).addScaledVector(_jF,-1);
  M.dir.copy(_jF); M.g.visible=true; M.g.position.copy(M.pos); M.g.quaternion.copy(JET.q);
  jetSfx('launch',1);
}
function jetMissilesUpdate(dt){
  JET_MIS.cd=Math.max(0,JET_MIS.cd-dt);
  for(const M of JET_MIS.list){ if(!M.on) continue;
    M.t+=dt; M.V=Math.min(700,M.V+(M.t>.25? 160 : 20)*dt);   // krátko padá, potom zapáli motor
    const step=M.V*dt, n=Math.max(1,Math.ceil(step/3)); let hit=null;
    for(let i=0;i<n && !hit;i++){ M.pos.addScaledVector(M.dir,step/n); if(M.t<.25) M.pos.y-=4*dt/n;
      const gh=groundH(M.pos.x,M.pos.z);
      if(M.pos.y<gh+.3){ M.pos.y=gh+.5; hit={ kind:'ground' }; } else hit=jetObstacleAt(M.pos.x,M.pos.y,M.pos.z); }
    if(!hit && (M.t>7 || !pointInPoly(M.pos.x,M.pos.z,WORLD.bounds||[{x:-1e9,z:-1e9},{x:1e9,z:-1e9},{x:1e9,z:1e9},{x:-1e9,z:1e9}]))){ M.on=false; M.g.visible=false; continue; }
    M.g.position.copy(M.pos);
    if((M.emit-=dt)<=0 && M.t>.2){ M.emit=.025; jetMisPuff(M.pos); }
    if(hit){ M.on=false; M.g.visible=false;
      if(hit.kind!=='ground') M.pos.addScaledVector(M.dir,-4);   // výbuch pred stenou
      let B=JET_MIS.booms.find(b=>!b.g.visible); if(!B){ B=jetMakeBoom(); JET_MIS.booms.push(B); }
      jetBoomStart(B,M.pos,1.4); jetSfx('boom', Math.max(.25,1-Math.hypot(M.pos.x-JET.pos.x,M.pos.z-JET.pos.z)/3000));
      if(jetIsReactor(hit) && !JET.reactorHit){ JET.reactorHit=hit.b; JET.reactorHitT=1.8; showMsg('🎯 Zásah reaktorovej budovy!',2000); }
      else if(hit.kind!=='ground') showMsg('🎯 Zásah!',900); }
  }
  for(const B of JET_MIS.booms) jetBoomStep(B,dt);
  for(const P of JET_MIS.puffs){ if(!P.visible) continue; const u=P.userData; u.t+=dt;
    const k=u.t/2.4; if(k>=1){ P.visible=false; continue; } const sz=1.6+k*7; P.scale.set(sz,sz,1); P.material.opacity=.55*(1-k); P.position.y+=dt*.6; }
}
function jetMisPuff(p){
  let P=JET_MIS.puffs[JET_MIS.pi];
  if(!P){ P=new THREE.Sprite(new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xe6e6e2, transparent:true, depthWrite:false })); P.userData={ t:0 }; scene.add(P); JET_MIS.puffs.push(P); }
  JET_MIS.pi=(JET_MIS.pi+1)%400; P.position.copy(p); P.userData.t=0; P.visible=true; P.material.opacity=.55; P.scale.set(1.6,1.6,1);
}
// zvuky: odpálenie (syčanie šumu), výbuch (hlboký šum s doznievaním)
function jetSfx(kind, vol){
  if(!audio.ctx || audio.muted) return;
  if(kind==='sonic') return jetSonicBoom(vol);
  const c=audio.ctx, len=kind==='boom'? 2.2 : 1.1, n=c.sampleRate*len|0, b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); let last=0;
  for(let i=0;i<n;i++){ const t=i/c.sampleRate, w=Math.random()*2-1; last=kind==='boom'? last*.85+w*.15 : w;
    d[i]=last*(kind==='boom'? Math.exp(-t/.5)*Math.min(1,t/.01)*2.5 : Math.min(1,t/.03)*Math.exp(-t/.35)); }
  const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type=kind==='boom'? 'lowpass' : 'bandpass'; f.frequency.value=kind==='boom'? 260 : 1800; f.Q.value=.8;
  const g=c.createGain(); g.gain.value=(kind==='boom'? 1.1 : .35)*(vol||1); s.connect(f); f.connect(g); g.connect(audio.master); s.start();
}
// kamera za stíhačkou: pri rozhliadaní myšou obieha (look z main.js), mierne sa nakláňa s krídlami
function jetCamera(dt){
  if(typeof BOOM!=='undefined' && BOOM.on){ mochBoomCamera(dt); return; }
  if(JET.crashT>0 && JET_BOOM.g){ camera.lookAt(JET_BOOM.g.position); return; }   // pri havárii kamera stojí a pozerá na výbuch
  const F=_jF.set(0,0,1).applyQuaternion(JET.q), U=_jU.set(0,1,0).applyQuaternion(JET.q);
  const hd=Math.atan2(F.x,F.z)+look.yaw, cp=Math.cos(Math.asin(Math.max(-1,Math.min(1,F.y)))), dist=26*look.zoom;
  const tx=JET.pos.x-Math.sin(hd)*dist*cp, tz=JET.pos.z-Math.cos(hd)*dist*cp, ty=JET.pos.y-F.y*dist+6*look.zoom+look.pitch*15;
  if(!look.drag){ look.idle+=dt; if(look.idle>1.1){ const kk=1-Math.exp(-dt*2.5); look.yaw-=look.yaw*kk; look.pitch-=look.pitch*kk; } }
  // uhladzuje sa len poloha kamery voči stíhačke (inak by pri 1 400 km/h zaostávala o desiatky metrov)
  if(!JET.camOff) JET.camOff=new THREE.Vector3(tx-JET.pos.x,ty-JET.pos.y,tz-JET.pos.z);
  const k=1-Math.pow(.0009,dt), O=JET.camOff; O.x+=(tx-JET.pos.x-O.x)*k; O.y+=(ty-JET.pos.y-O.y)*k; O.z+=(tz-JET.pos.z-O.z)*k;
  JET.cam.set(JET.pos.x+O.x,JET.pos.y+O.y,JET.pos.z+O.z);
  JET.cam.y=Math.max(JET.cam.y, groundH(JET.cam.x,JET.cam.z)+1.5);
  camera.position.copy(JET.cam);
  JET.camUp.lerp(_jA.set(0,1,0).lerp(U,.35).normalize(),Math.min(1,dt*3)); camera.up.copy(JET.camUp);
  const sh=(JET.shake||0)*1.2; if(sh>0) camera.position.add(_jA.set((Math.random()-.5)*sh,(Math.random()-.5)*sh,(Math.random()-.5)*sh));   // otras pri tresku
  camera.lookAt(JET.pos.x+F.x*25, JET.pos.y+F.y*25+2, JET.pos.z+F.z*25);
  const fov=62+Math.min(16,JET.V*.06)+(JET.ab?4:0); camera.fov+=(fov-camera.fov)*.05; camera.updateProjectionMatrix();
  const cy=JET.pos.y; sun.position.set(JET.pos.x+DN.off.x,cy+DN.off.y,JET.pos.z+DN.off.z); sun.target.position.set(JET.pos.x,cy,JET.pos.z);
}
function jetCameraOff(){ camera.up.set(0,1,0); if(scene.fog){ scene.fog.far=950; scene.fog.near=260; } }
function jetFogReset(){ if(scene.fog){ scene.fog.far=950; scene.fog.near=260; } }
// zvuk motora: šum cez dolnú priepusť (hukot podľa plynu) + hlboké dunenie forsáže
function jetSound(thr, ab){
  if(!audio.ctx) return;
  const c=audio.ctx;
  if(!JET.snd){
    const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate), d=b.getChannelData(0); let last=0;
    for(let i=0;i<d.length;i++){ const w=Math.random()*2-1; last=last*.6+w*.4; d[i]=last; }
    const mk=(type,f,q)=>{ const s=c.createBufferSource(); s.buffer=b; s.loop=true; const fl=c.createBiquadFilter(); fl.type=type; fl.frequency.value=f; fl.Q.value=q;
      const g=c.createGain(); g.gain.value=0; s.connect(fl); fl.connect(g); g.connect(audio.master); s.start(); return { fl, g }; };
    JET.snd={ turb:mk('bandpass',900,1.2), roar:mk('lowpass',300,.7), ab:mk('lowpass',140,.9) };
  }
  const on=JET.on && state==='drive' && !audio.muted, t=c.currentTime, S=JET.snd;
  S.turb.g.gain.setTargetAtTime(on? .04+thr*.12 : 0, t, .2); S.turb.fl.frequency.setTargetAtTime(700+thr*1800, t, .3);
  S.roar.g.gain.setTargetAtTime(on? .08+thr*.3 : 0, t, .2); S.roar.fl.frequency.setTargetAtTime(220+thr*500, t, .3);
  S.ab.g.gain.setTargetAtTime(on&&ab? .55 : 0, t, ab? .08 : .3);
}
// zvukový tresk: dve N-vlny (od nosa a od chvosta, 0,1 s po sebe) – ostrý nástup, lineárny pokles, skok späť; + doznievajúce dunenie
function jetSonicBoom(vol){
  const c=audio.ctx, sr=c.sampleRate, n=sr*2.5|0, b=c.createBuffer(1,n,sr), d=b.getChannelData(0); let last=0;
  for(const t0 of [0,.1]){ const i0=t0*sr|0, L=.09*sr|0; for(let i=0;i<L;i++) d[i0+i]+=1-2*i/L; }
  for(let i=0;i<n;i++){ const t=i/sr, w=Math.random()*2-1; last=last*.97+w*.03; d[i]=d[i]*.9+last*6*Math.exp(-t/.8)*Math.min(1,t/.02); }
  const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1800;
  const g=c.createGain(); g.gain.value=1.3*(vol||1); s.connect(f); f.connect(g); g.connect(audio.master); s.start();
}
