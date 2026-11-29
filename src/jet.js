'use strict';
// Levice 3D – stíhačka MiG-29 (štart na letisku Tekovský Hrádok): jednoduchý model v slovenskej digitálnej kamufláži
// (3 odtiene sivej v štvorčekoch, nízkoviditeľné štátne znaky, číslo 0921 podľa fotky), arkádový let.
// Ovládanie: PgUp/PgDn plyn, Shift forsáž, W/S alebo ↑/↓ výškovka (nos dole/hore, ako knipel), ←/→ alebo A/D náklon,
// Q/E smerovka (na zemi predné koleso),
// medzerník brzdy, G podvozok, R späť na dráhu. Dotyk: joystick = knipel, NITRO = forsáž, RUČNÁ = brzdy, plyn sám.
// Model: predok +z, hore +y, vpravo −x; počiatok 2 m nad zemou pri vysunutom podvozku (kolesá na y = −2).
const JET={ on:false, built:false, group:null, pos:new THREE.Vector3(), q:new THREE.Quaternion(), V:0, thr:0, ab:false, gear:true, ground:true,
  sink:0, crashT:0, gearH:2.0, cam:new THREE.Vector3(), camUp:new THREE.Vector3(0,1,0), flames:[], gearParts:[], lights:[] };
const JET_VS=62, JET_VROT=58, JET_VMAX=235;   // pádová rýchlosť, rýchlosť zdvihnutia predného kolesa, maximálka (m/s)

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
  // predný trup s kokpitom a chrbát až po chvost
  add(jetLoft([{z:8.7,w:.04,h:.04,y:.2},{z:8.0,w:.3,h:.3,y:.2},{z:7.2,w:.48,h:.5,y:.22}],14,2),nose);
  add(jetLoft([{z:7.2,w:.48,h:.5,y:.22},{z:6.0,w:.68,h:.7,y:.25},{z:4.6,w:.8,h:.82,y:.3},{z:3.0,w:.92,h:.85,y:.32},{z:1.5,w:1.0,h:.78,y:.35},
    {z:0,w:1.0,h:.7,y:.4},{z:-3,w:.85,h:.58,y:.42},{z:-6,w:.65,h:.48,y:.42},{z:-8.3,w:.4,h:.35,y:.42}],18,2.4),M);
  // nosný trup medzi motormi (plochý)
  add(jetLoft([{z:4.6,w:.6,h:.2,y:-.05},{z:3.2,w:1.9,h:.32,y:-.05},{z:-1,w:2.1,h:.36,y:0},{z:-6,w:2.0,h:.32,y:0},{z:-7.8,w:1.6,h:.22,y:0}],16,4),M);
  // gondoly motorov s nasávaním (vpredu tmavý otvor) a dýzami
  for(const sx of [-1,1]){
    add(jetLoft([{z:3.3,w:.6,h:.62,y:-.62},{z:1.5,w:.62,h:.64,y:-.6},{z:-3,w:.6,h:.6,y:-.5},{z:-7,w:.55,h:.55,y:-.4},{z:-8.3,w:.52,h:.52,y:-.35}],14,3.2),M,m=>m.position.x=sx*1.25);
    add(new THREE.PlaneGeometry(1.1,1.15),dark,m=>{ m.position.set(sx*1.25,-.62,3.32); });
    add(new THREE.CylinderGeometry(.5,.46,.9,14,1,true).rotateX(Math.PI/2),metal,m=>{ m.position.set(sx*1.25,-.35,-8.7); m.material=metal; });
    add(new THREE.CircleGeometry(.44,14).rotateY(Math.PI),dark,m=>m.position.set(sx*1.25,-.35,-8.75));
    // forsáž: dva kužele (vonkajší oranžový, vnútorný bledý), aditívne
    const fl=new THREE.Group(); fl.position.set(sx*1.25,-.35,-9.15); G.add(fl); JET.flames.push(fl);
    for(const [r,l,c,o] of [[.42,3.6,0xff7a20,.75],[.26,2.2,0xffe9b0,.9]]){ const cg=new THREE.ConeGeometry(r,l,14,1,true); cg.rotateX(-Math.PI/2); cg.translate(0,0,-l/2);
      const fm=new THREE.MeshBasicMaterial({ color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false }); fm.userData.glow=true; fl.add(new THREE.Mesh(cg,fm)); }
  }
  // krídla s nábehovými prechodmi (LERX), vodorovné stabilizátory, dve kýlové plochy (mierne vyklonené von)
  for(const sx of [-1,1]){
    add(jetSlab([[.8,5.4],[2.1,1.2],[5.7,-2.6],[5.7,-3.7],[2.0,-4.3],[.9,-1]],.16,(a,b,c)=>[sx*a,.05+c,b]),M);
    add(jetSlab([[1.6,-6.0],[4.0,-7.9],[4.0,-8.6],[1.6,-8.7]],.12,(a,b,c)=>[sx*a,.08+c,b]),M);
    add(jetSlab([[-4.2,.3],[-7.0,3.5],[-8.3,3.5],[-7.8,.3]],.14,(a,b,c)=>[c,b,a],true),M,m=>{ m.position.set(sx*1.6,.45,0); m.rotation.z=-sx*.12; });
  }
  // kabína: kryt, rám, pilot
  add(new THREE.SphereGeometry(1,16,10,0,Math.PI*2,0,Math.PI/2),glass,m=>{ m.scale.set(.5,.55,1.55); m.position.set(0,.95,4.6); });
  add(new THREE.SphereGeometry(.2,10,8),dark,m=>m.position.set(0,1.18,4.45));
  // podvozok: predné koleso pod kabínou, hlavné za ťažiskom (kolesá končia na y = −2)
  for(const [x,z,r,strut] of [[0,5.6,.32,1.6],[1.55,-1.6,.42,1.35],[-1.55,-1.6,.42,1.35]]){
    const s=add(new THREE.CylinderGeometry(.07,.07,strut,6),metal,m=>m.position.set(x,-2+r+strut/2-.1,z));
    const w=add(new THREE.CylinderGeometry(r,r,.28,14).rotateZ(Math.PI/2),tyre,m=>m.position.set(x,-2+r,z));
    JET.gearParts.push(s,w); }
  // znaky: štátny znak navrchu krídel a na vonkajšej strane kýlov, číslo na kýloch
  const ems=new THREE.MeshBasicMaterial({ map:jetDecalTex('emblem'), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
  const num=new THREE.MeshBasicMaterial({ map:jetDecalTex('num'), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
  for(const sx of [-1,1]){
    add(new THREE.PlaneGeometry(1.2,1.2).rotateX(-Math.PI/2),ems,m=>m.position.set(sx*4.4,.15,-2.6));
    add(new THREE.PlaneGeometry(1.0,1.0).rotateY(sx*Math.PI/2),ems,m=>{ m.position.set(sx*(1.6+.08+.2*.12*2),2.3,-7.0); m.rotation.z=-sx*.12; });
    add(new THREE.PlaneGeometry(1.4,1.4).rotateY(sx*Math.PI/2),num,m=>{ m.position.set(sx*(1.6+.08+.1*.12),1.2,-6.6); m.rotation.z=-sx*.12; });
  }
  // pozičné svetlá: červené vľavo (+x), zelené vpravo, biele vzadu
  for(const [x,y,z,c] of [[5.75,.1,-3.2,0xff2020],[-5.75,.1,-3.2,0x20ff40],[0,.45,-8.6,0xffffff]]){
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
    hint.innerHTML= on? '<b>PgUp / PgDn</b> – plyn · <b>L-Shift</b> – forsáž<br><b>W / S</b> alebo <b>↑ / ↓</b> – nos dole / hore<br><b>A / D</b> alebo <b>← / →</b> – náklon · <b>Q / E</b> – smerovka<br><b>Medzerník</b> – brzdy · <b>G</b> – podvozok · <b>R</b> – späť na dráhu<br><b>Myš</b> (drž a ťahaj) – rozhliadanie · <b>koliesko</b> – priblíženie' : JET.hintCar; }
  document.body.classList.toggle('jet',on);   // panel vľavo dole: ukazovateľ plynu namiesto žltého pásu (levice-3d.html)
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
  JET.cam.set(s.x-Math.cos(s.h)*30, JET.pos.y+8, s.z-Math.sin(s.h)*30);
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
  const thrust=JET.thr*13+(JET.ab?13:0), drag=26/(JET_VMAX*JET_VMAX)*JET.V*JET.V*(JET.gear?1.25:1);
  JET.V+=(thrust-drag-9.81*_jF.y-(JET.ground? (brake?7:.3)*Math.sign(JET.V) : 0))*dt;
  JET.V=Math.max(0,JET.V);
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
    // strop ~600 m nad terénom: vyššie sa zem stráca v hmle (dlaždice sú postavené len do ~1,3 km) – stíhačku mäkko stiahne dole
    const agl=JET.pos.y-groundH(JET.pos.x,JET.pos.z);
    if(agl>600){ JET.pos.y-=Math.min(40,(agl-600)*.8)*dt; if(_jF.y>0) jetRot(_jR.x,_jR.y,_jR.z,-Math.min(.6,(agl-600)*.01)*dt,false);
      if(!JET.ceilMsg){ JET.ceilMsg=true; showMsg('Výškový strop 600 m – vyššie by zem zmizla v hmle',2200); } } else if(agl<450) JET.ceilMsg=false;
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
  // hmla ďalej s výškou (dlaždice sú postavené do ~1,3 km)
  if(scene.fog){ const alt=JET.pos.y-gH, k=Math.min(1,Math.max(0,alt-60)/400); scene.fog.far=950+k*330; scene.fog.near=260+k*380; }   // zem pod stíhačkou čistejšia
  jetMesh(dt); jetSound(JET.thr,JET.ab); jetThrottleHud();
}
// zrážka s budovou (výška z postavenej dlaždice), chladiacou vežou alebo komínom
function jetHitObstacle(){
  const p=JET.pos, q=[]; WORLD.bldGrid.query(p.x,p.z,q);
  for(const b of q){ if(b.yT===undefined || b.noRender || !b.pts || p.y-1>b.yT) continue; if(pointInPoly(p.x,p.z,b.pts)){
    JET.pos.addScaledVector(_jF.set(0,0,1).applyQuaternion(JET.q),-(6+JET.V*.05));   // výbuch pred stenou (inak ho zakryje budova)
    if(typeof MOCH_REACTOR_IDS!=='undefined' && MOCH_REACTOR_IDS.has(b.id)){ jetCrash('💥 Náraz do reaktorovej budovy!'); JET.reactor=b; return true; }   // najprv výbuch stíhačky, potom cutscéna
    jetCrash('💥 Havária – náraz do budovy'); return true; } }
  if(typeof MOCH!=='undefined'){ for(const T of MOCH.towers) if(Math.hypot(p.x-T.x,p.z-T.z)<T.r*.75 && p.y<(T.gy||0)+T.h){ jetCrash('💥 Havária – chladiaca veža'); return true; }
    for(const C of MOCH.chims) if(Math.hypot(p.x-C.x,p.z-C.z)<C.r+4 && p.y<groundH(C.x,C.z)+C.h){ jetCrash('💥 Havária – komín'); return true; } }
  return false;
}
// ukazovateľ plynu v paneli vľavo dole (zvislý pás; na mobile vodorovný navrchu)
const JET_HUD={ bar:document.getElementById('thrBar'), fill:document.getElementById('thrFill'), pct:document.getElementById('thrPct'), last:-1 };
function jetThrottleHud(){
  const v=Math.round(JET.thr*100)+(JET.ab? 1000 : 0); if(v===JET_HUD.last || !JET_HUD.fill) return; JET_HUD.last=v;
  const p=Math.round(JET.thr*100)+'%'; JET_HUD.fill.style[IS_TOUCH? 'width' : 'height']=p;
  JET_HUD.bar.classList.toggle('ab',JET.ab); JET_HUD.pct.textContent=JET.ab? 'FORSÁŽ' : Math.round(JET.thr*100)+' %';
}
function jetMesh(dt){
  const G=JET.group; G.position.copy(JET.pos); G.quaternion.copy(JET.q);
  for(const f of JET.flames){ f.visible=JET.ab; if(JET.ab){ const s=.85+Math.random()*.3; f.scale.set(s,s,.8+JET.thr*.4+Math.random()*.2); } }
  const night=typeof DN!=='undefined' && DN.L<.5; for(const l of JET.lights) l.visible=night || !JET.ground;
}
// havária: výbuch (záblesk + dym), po 3,5 s nová stíhačka na dráhe
const JET_BOOM={ g:null, parts:[] };
function jetCrash(msg){
  JET.crashT=3.5; JET.group.visible=false; JET.V=0; showMsg(msg,2500);
  if(!JET_BOOM.g){ JET_BOOM.g=new THREE.Group(); scene.add(JET_BOOM.g);
    const tex=new THREE.CanvasTexture(texCanvas(64,64,g=>{ const gr=g.createRadialGradient(32,32,2,32,32,31); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); }));
    for(let i=0;i<14;i++){ const fire=i<5, m=new THREE.SpriteMaterial({ map:tex, color:fire? 0xffa040 : 0x3a3633, transparent:true, depthWrite:false, blending:fire? THREE.AdditiveBlending : THREE.NormalBlending, fog:false });
      if(fire) m.userData.glow=true; const s=new THREE.Sprite(m); s.userData={ fire, dx:(Math.random()-.5)*2, dz:(Math.random()-.5)*2, up:4+Math.random()*8 }; JET_BOOM.g.add(s); JET_BOOM.parts.push(s); } }
  JET_BOOM.g.position.copy(JET.pos); JET_BOOM.g.visible=true; JET_BOOM.t=0;
}
function jetBoom(dt){
  if(!JET_BOOM.g) return; JET_BOOM.t+=dt; const t=JET_BOOM.t;
  for(const s of JET_BOOM.parts){ const u=s.userData, sz=u.fire? 6+t*30 : 4+t*14; s.scale.set(sz,sz,1);
    s.position.set(u.dx*t*8, u.up*t+(u.fire?0:t*t*2), u.dz*t*8); s.material.opacity=u.fire? Math.max(0,1-t*1.2) : Math.max(0,.8-t*.22); }
  if(t>3.4) JET_BOOM.g.visible=false;
}
// kamera za stíhačkou: pri rozhliadaní myšou obieha (look z main.js), mierne sa nakláňa s krídlami
function jetCamera(dt){
  if(typeof BOOM!=='undefined' && BOOM.on){ mochBoomCamera(dt); return; }
  if(JET.crashT>0 && JET_BOOM.g){ camera.lookAt(JET_BOOM.g.position); return; }   // pri havárii kamera stojí a pozerá na výbuch
  const F=_jF.set(0,0,1).applyQuaternion(JET.q), U=_jU.set(0,1,0).applyQuaternion(JET.q);
  const hd=Math.atan2(F.x,F.z)+look.yaw, cp=Math.cos(Math.asin(Math.max(-1,Math.min(1,F.y)))), dist=26*look.zoom;
  const tx=JET.pos.x-Math.sin(hd)*dist*cp, tz=JET.pos.z-Math.cos(hd)*dist*cp, ty=JET.pos.y-F.y*dist+6*look.zoom+look.pitch*15;
  if(!look.drag){ look.idle+=dt; if(look.idle>1.1){ const kk=1-Math.exp(-dt*2.5); look.yaw-=look.yaw*kk; look.pitch-=look.pitch*kk; } }
  const k=1-Math.pow(.0009,dt); JET.cam.x+=(tx-JET.cam.x)*k; JET.cam.y+=(ty-JET.cam.y)*k; JET.cam.z+=(tz-JET.cam.z)*k;
  JET.cam.y=Math.max(JET.cam.y, groundH(JET.cam.x,JET.cam.z)+1.5);
  camera.position.copy(JET.cam);
  JET.camUp.lerp(_jA.set(0,1,0).lerp(U,.35).normalize(),Math.min(1,dt*3)); camera.up.copy(JET.camUp);
  camera.lookAt(JET.pos.x+F.x*25, JET.pos.y+F.y*25+2, JET.pos.z+F.z*25);
  const fov=62+Math.min(16,JET.V*.06)+(JET.ab?4:0); camera.fov+=(fov-camera.fov)*.05; camera.updateProjectionMatrix();
  const cy=JET.pos.y; sun.position.set(JET.pos.x+DN.off.x,cy+DN.off.y,JET.pos.z+DN.off.z); sun.target.position.set(JET.pos.x,cy,JET.pos.z);
}
function jetCameraOff(){ camera.up.set(0,1,0); if(scene.fog){ scene.fog.far=950; scene.fog.near=260; } }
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
