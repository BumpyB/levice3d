'use strict';
// Levice 3D – vrtuľník MI-8 (zvuk, zatýkanie); parkuje na heliporte v areáli nemocnice, pri naháňačke odtiaľ vzlieta a po nej sa vracia
// --- vrtuľník MI-8, bezpečné domy, cyklisti (podľa vetvy linca – lalovgadzo) ---
// vrtuľník MI-8: pridá sa k naháňačke po ďalších HELI_AT zrazených od jej začiatku (prvá naháňačka po 5 → vrtuľník po 10);
// nezatýka – letí za hráčom a guľometom mu prestreľuje pneumatiky, kým auto nie je znehybnené (zatknú ho hliadky)
const HELI_AT=5, HELI_STANDOFF=55;   // HELI_STANDOFF: odstup (m) vodorovne od auta, z ktorého strieľa
// model Mi-8 zo SketchUpu zjednodušený na ~2 100 trojuholníkov (tools/heli_mi8.py) v nátere policajnej Felicie: trup, hlavný rotor (os y) a chvostový rotor (os x)
function heliMi8Build(){
  const D=window.LEVICE_HELI_MI8; if(!D) return false;
  const mat=new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide });
  const part=d=>{ const pb=atob(d.p), cb=atob(d.c), n=d.n*9, pos=new Float32Array(n), col=new Float32Array(n);
    const dv=new DataView(new ArrayBuffer(pb.length)); for(let i=0;i<pb.length;i++) dv.setUint8(i,pb.charCodeAt(i));
    for(let i=0;i<n;i++){ pos[i]=dv.getInt16(i*2,true)/100; col[i]=cb.charCodeAt(i)/255; }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('color',new THREE.BufferAttribute(col,3));
    geo.computeVertexNormals(); return new THREE.Mesh(geo,mat); };
  const g=new THREE.Group(); g.add(part(D.body));
  const rotor=new THREE.Group(); rotor.position.fromArray(D.rotorAt); rotor.add(part(D.rotor)); g.add(rotor);
  const tail=new THREE.Group(); tail.position.fromArray(D.tailAt); tail.add(part(D.tail)); g.add(tail);
  if(D.decal) D.decal.quads.forEach((q,i)=>g.add(heliMi8Decal(D.decal.text,q,i===0)));
  // svetlá (daynight.js): pozičné – červené vľavo (+x), zelené vpravo, biele na chvoste; zábleskové majáky hore/dole; svetlomet pod nosom
  HELI.lightPts={ red:[1.34,-3.2,3], green:[-1.3,-3.2,3], tail:[.04,-1.6,-14.35], top:[.03,-1.6,-5], bottom:[.03,-4.5,-.5], search:[.03,-4.35,4.6],
    blueL:[1.4,-2.35,3.6], blueR:[-1.4,-2.35,3.6], blueB:[.03,-4.25,1.2] };   // modré policajné majáky: boky kabíny pred pásom, pod trupom
  heliGunBuild(g,[.03,-4.2,5.4]);   // guľomet pod nosom za svetlometom (odhad)
  HELI.group=g; HELI.rotor=rotor; HELI.tail=tail; return true;
}
// nápis POLÍCIA so znakom polície (ako na Felicii, tools/felicia/convert.js) – nálepka na boku kabíny, znak vždy bližšie k predku
function heliMi8Decal(text,q,frontLeft){
  const W=1024, H=144, cv=document.createElement('canvas'); cv.width=W; cv.height=H; const c=cv.getContext('2d');
  const er=H*.36, ex=frontLeft? er+8 : W-er-8, ey=H/2;
  c.fillStyle='#fff'; c.beginPath(); c.arc(ex,ey,er,0,7); c.fill(); c.lineWidth=er*.16; c.strokeStyle='#1d3f9c'; c.stroke();
  c.save(); c.translate(ex,ey); c.fillStyle='#d21f26'; c.beginPath(); c.moveTo(-er*.42,-er*.5); c.lineTo(er*.42,-er*.5); c.lineTo(er*.42,er*.1);
  c.quadraticCurveTo(er*.42,er*.5,0,er*.62); c.quadraticCurveTo(-er*.42,er*.5,-er*.42,er*.1); c.closePath(); c.fill();
  c.fillStyle='#fff'; c.fillRect(-er*.05,-er*.4,er*.1,er*.75); c.fillRect(-er*.22,-er*.25,er*.44,er*.08); c.fillRect(-er*.28,-er*.08,er*.56,er*.08); c.restore();
  c.fillStyle='#111'; c.font='900 '+(H*.78)+'px "Arial Black", Arial, sans-serif'; c.textAlign='center'; c.textBaseline='middle';
  const tw=W-2*er-40, mw=c.measureText(text).width, tx=frontLeft? 2*er+20+tw/2 : W-2*er-20-tw/2;
  c.save(); c.translate(tx,ey+H*.04); c.scale(Math.min(1.4,tw/mw),1); c.fillText(text,0,0); c.restore();
  const tex=new THREE.CanvasTexture(cv); tex.anisotropy=4;
  const geo=new THREE.BufferGeometry(), p=[...q[0],...q[1],...q[2],...q[0],...q[2],...q[3]];
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));
  geo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0, 1,0, 1,1, 0,0, 1,1, 0,1]),2)); geo.computeVertexNormals();
  return new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex, transparent:true, alphaTest:.05, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4 }));
}
const HELI={ hp:80, shot:false, vx:0, vz:0, on:false, x:0, z:0, y:60, h:0, v:42, group:null, rotor:null, tail:null, dist:0,
  phase:'none', t:0, rotW:0, gear:5.38, parked:false, air:false };
// heliport v areáli nemocnice AGEL Levice – v OSM nie je; ortofoto: svetlá betónová plocha ~23 × 23 m východne od pavilónu B
const HELIPAD={ lat:48.222697, lon:18.616415, x:0, z:0, y:0, h:0, ok:false };
function heliEnsureModel(){
  if(!HELI.group && heliMi8Build()){ scene.add(HELI.group); HELI.gear=5.38; }   // kolesá Mi-8 sú 5,38 m pod osou rotora
  if(!HELI.group){   // záložný procedurálny model (bez dát data/heli-mi8.js)
    const g=new THREE.Group(), green=new THREE.MeshLambertMaterial({ color:0x4a5d3a }), dark=new THREE.MeshLambertMaterial({ color:0x2e2e2e });
    const fus=new THREE.Mesh(new THREE.CylinderGeometry(1.8,2.2,14,12).rotateX(Math.PI/2),green); g.add(fus);                    // trup
    const cab=new THREE.Mesh(new THREE.SphereGeometry(1.6,10,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshLambertMaterial({ color:0x88bbdd }));
    cab.rotation.x=Math.PI/2; cab.position.set(0,.2,7); g.add(cab);                                                                // kabína
    const tail=new THREE.Mesh(new THREE.CylinderGeometry(.4,.7,9,8).rotateX(Math.PI/2),green); tail.position.set(0,1.2,-11); g.add(tail);
    const fin=new THREE.Mesh(new THREE.BoxGeometry(.2,2.4,1.4),green); fin.position.set(0,2.2,-15.2); g.add(fin);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.9,8),dark); hub.position.set(0,2.6,0); g.add(hub);
    const rotor=new THREE.Group(); rotor.position.set(0,3,0); g.add(rotor);                                                       // hlavná vrtuľa (5 listov)
    for(let i=0;i<5;i++){ const b=new THREE.Mesh(new THREE.BoxGeometry(10.5,.08,.55),dark); b.position.x=5.25; const a=new THREE.Group(); a.rotation.y=i*Math.PI*2/5; a.add(b); rotor.add(a); }
    const trot=new THREE.Group(); trot.position.set(.35,2.4,-15.2); g.add(trot);                                                  // chvostová vrtuľa
    for(let i=0;i<3;i++){ const b=new THREE.Mesh(new THREE.BoxGeometry(.06,1.9,.3),dark); b.rotation.x=i*Math.PI*2/3; trot.add(b); }
    for(const s of [-1,1]){ const sk=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,6,6).rotateX(Math.PI/2),dark); sk.position.set(s*1.6,-2.3,1); g.add(sk); }   // podvozok
    HELI.lightPts={ red:[1.9,0,6], green:[-1.9,0,6], tail:[0,1.2,-15.6], top:[0,2.3,-2], bottom:[0,-2.3,0], search:[0,-1.9,7], blueL:[1.8,.6,5.5], blueR:[-1.8,.6,5.5], blueB:[0,-2.3,3] };
    heliGunBuild(g,[0,-1.8,6.5]);
    HELI.group=g; HELI.rotor=rotor; HELI.tail=trot; HELI.gear=2.4; scene.add(g);
  }
}
/* ---------- zostrelenie: strely a rakety z BVP (a ďalších vozidiel, ktoré strieľajú cez arms.js) ---------- */
// výdrž je herný odhad: riadená strela stačí jedna, kanón asi 6 zásahov, guľomet okolo 55
const HELI_HP=80, HELI_T={ side:'enemy', off:true, x:0, y:0, z:0, h:0, hl:10, hw:1.7, ht:5, hit:(dmg,at,d,R)=>heliHurt(dmg,R) };
// cieľ pre arms.js; na zemi (heliport) ho kryje kolízia budovy, preto len vo vzduchu
function heliTarget(){
  const T=HELI_T, H=HELI; T.off=!H.air || !H.group || !H.group.visible || H.phase==='none' || H.phase==='parked' || H.phase==='fall' || HIST_ON(); if(T.off) return T;
  T.x=H.x-Math.cos(H.h)*4; T.z=H.z-Math.sin(H.h)*4; T.y=H.y-H.gear+.5; T.h=H.h; return T;   // stred trupu je 4 m za osou rotora
}
function heliHurt(dmg, R){
  const H=HELI; if(H.phase==='fall' || R && R.own==='enemy') return; const was=H.hp; H.hp-=dmg;
  if(H.hp>0){ if(was>HELI_HP/2 && H.hp<=HELI_HP/2) showMsg('Vrtuľník dymí, ešte chvíľu',1600); return; }
  Object.assign(H,{ on:false, shot:true, phase:'fall', t:0, vy:0, spin:0, smk:0 }); showMsg('Policajný vrtuľník zostrelený',2600); wantCrime(6);
}
// pád: roztočí sa (chvostová vrtuľa nedrží smer), kĺže ďalej svojou rýchlosťou a pri dopade vybuchne
function heliFall(dt){
  const H=HELI, g=H.group; H.t+=dt; H.vy=Math.max(-45,H.vy-7.5*dt); H.spin=Math.min(5,H.spin+2.4*dt); H.h+=H.spin*dt; const k=Math.exp(-dt*.35); H.vx*=k; H.vz*=k; H.x+=H.vx*dt; H.z+=H.vz*dt; H.y+=H.vy*dt; H.rotW=Math.max(8,H.rotW-4*dt);
  const y=H.y-H.gear+.6; g.position.set(H.x,H.y,H.z); g.rotation.set(Math.min(.5,H.t*.22),Math.PI/2-H.h,Math.min(.35,H.t*.15),'YXZ'); H.rotor.rotation.y+=H.rotW*dt; heliSoundUpdate();
  H.smk-=dt; if(H.smk<=0){ H.smk=.05; armsPuff(H.x,H.y-1.5,H.z,0x1d1b1a,1.5,6,2.2,1.5,.75); if(Math.random()<.5) armsFlash(H.x,H.y-1.5,H.z,3.5,.08); }
  if(y>groundH(H.x,H.z) && !l39GunHitAt(H.x,y,H.z) && H.t<25) return;
  const at=new THREE.Vector3(H.x,Math.max(y,groundH(H.x,H.z))+1,H.z); footBoomFx(at,1.6); mpsBoom(at.x,at.y,at.z); for(let i=0;i<10;i++) armsPuff(at.x+(Math.random()-.5)*9,at.y+Math.random()*3,at.z+(Math.random()-.5)*9,0x24211f,4,13,4+Math.random()*3,2.4,.8);
  footPanic(at.x,at.z,120); g.visible=false; g.rotation.order='XYZ'; H.phase='none'; H.air=false; H.parked=false; heliSoundStop();   // na heliport sa vráti sám, keď je hráč ďaleko (hflParkBack)
}
function spawnHelicopter(){
  if(HELI.on || HELI.phase==='fall') return; HELI.hp=HELI_HP; HELI.shot=false;
  heliEnsureModel(); HELI.group.visible=true;
  Object.assign(HELI,{ on:true, parked:false, air:true });
  if(!HELIPAD.ok){ Object.assign(HELI,{ x:car.x+800, z:car.z+800, y:groundH(car.x+800,car.z+800)+60, phase:'chase', rotW:30 });   // bez heliportu ako predtým
    showMsg('MI-8 vrtuľník sa pripája k naháňačke', 3500); }
  else if(HELI.phase==='parked' || HELI.phase==='spindown' || HELI.phase==='none'){
    if(HELI.phase!=='spindown') Object.assign(HELI,{ x:HELIPAD.x, z:HELIPAD.z, y:HELIPAD.y+HELI.gear, h:HELIPAD.h, rotW:0 });
    HELI.phase='spool'; HELI.t=0;
    showMsg('MI-8 vzlieta z heliportu nemocnice', 3500); }
  else HELI.phase='chase';   // ešte letí späť – rovno sa otočí za hráčom
  heliSoundStart();
}
// koniec naháňačky: vrtuľník letí späť na heliport (bez heliportu zmizne ako predtým)
function removeHelicopter(){
  HELI.on=false; HELI.shot=false; if(HELI.phase==='fall') return;   // padajúci dopadne sám
  if(!HELIPAD.ok){ HELI.air=false; HELI.phase='none'; if(HELI.group) HELI.group.visible=false; heliSoundStop(); return; }
  if(HELI.phase==='spool') HELI.phase='spindown';
  else if(HELI.phase==='chase' || HELI.phase==='climb') HELI.phase='return';
}
// heliport: betónová plocha s bielym okrajom, kruhom a písmenom H, zelené svetlá po obvode, veterný rukáv; Mi-8 na ňom parkuje
function heliPadInit(){
  const P=project(HELIPAD.lat,HELIPAD.lon); HELIPAD.x=P.x; HELIPAD.z=P.z;
  const S=22, N=8, pos=[], uv=[], idx=[];
  let gy=-1e9; for(let i=0;i<=N;i++) for(let j=0;j<=N;j++) gy=Math.max(gy,groundH(P.x-S/2+S*i/N,P.z-S/2+S*j/N));
  HELIPAD.y=gy+.12; HELIPAD.h=0; HELIPAD.ok=true;   // plocha vodorovná (na svahu ju drží betónový okraj)
  for(let j=0;j<=N;j++) for(let i=0;i<=N;i++){ pos.push(P.x-S/2+S*i/N,HELIPAD.y,P.z-S/2+S*j/N); uv.push(i/N,1-j/N); }
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const a=j*(N+1)+i, b=a+1, c=a+N+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.setIndex(idx); geo.computeVertexNormals();
  const tex=new THREE.CanvasTexture(texCanvas(512,512,(g,w,h)=>{ g.fillStyle='#b9b8b2'; g.fillRect(0,0,w,h);
    for(let i=0;i<900;i++){ g.fillStyle='rgba(0,0,0,'+(Math.random()*.06)+')'; g.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*4,2+Math.random()*4); }
    g.strokeStyle='rgba(0,0,0,.18)'; g.lineWidth=2; for(let k=1;k<4;k++){ g.beginPath(); g.moveTo(k*w/4,0); g.lineTo(k*w/4,h); g.moveTo(0,k*h/4); g.lineTo(w,k*h/4); g.stroke(); }
    g.strokeStyle='#f4f4f0'; g.lineWidth=12; g.strokeRect(14,14,w-28,h-28);
    g.lineWidth=14; g.beginPath(); g.arc(w/2,h/2,w*.36,0,7); g.stroke();
    g.fillStyle='#f4f4f0'; const hw=w*.2, hh=h*.27, t=w*.055; g.fillRect(w/2-hw/2,h/2-hh/2,t,hh); g.fillRect(w/2+hw/2-t,h/2-hh/2,t,hh); g.fillRect(w/2-hw/2,h/2-t/2,hw,t); }));
  tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const pad=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex, polygonOffset:true, polygonOffsetFactor:-2 })); pad.receiveShadow=true; scene.add(pad);
  // betónový okraj (na svahu plocha stojí na ňom)
  const rimM=new THREE.MeshLambertMaterial({ color:0xa9a8a2 });
  for(const [dx,dz,w,d] of [[0,-S/2,S+.6,.3],[0,S/2,S+.6,.3],[-S/2,0,.3,S],[S/2,0,.3,S]]){ const x=P.x+dx, z=P.z+dz, g0=groundH(x,z), hgt=Math.max(.2,HELIPAD.y-g0+.6);
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,hgt,d),rimM); m.position.set(x,HELIPAD.y+.1-hgt/2,z); m.receiveShadow=true; scene.add(m); }
  // zelené svetlá po obvode (svietia stále), veterný rukáv v rohu
  const lm=new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(texCanvas(32,32,g=>{ const gr=g.createRadialGradient(16,16,1,16,16,15);
    gr.addColorStop(0,'rgba(190,255,190,1)'); gr.addColorStop(.35,'rgba(60,230,90,.85)'); gr.addColorStop(1,'rgba(0,200,60,0)'); g.fillStyle=gr; g.fillRect(0,0,32,32); })), transparent:true, depthWrite:false });
  lm.userData.glow=true;
  for(let k=0;k<12;k++){ const a=k/12*Math.PI*2, r=S/2+.2, cx=Math.max(-r,Math.min(r,Math.cos(a)*r*1.42)), cz=Math.max(-r,Math.min(r,Math.sin(a)*r*1.42));
    const sp=new THREE.Sprite(lm); sp.scale.set(.7,.7,1); sp.position.set(P.x+cx,HELIPAD.y+.35,P.z+cz); scene.add(sp); }
  const wx=P.x+S/2+3, wz=P.z-S/2-3, wg=groundH(wx,wz);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,5.5,8),new THREE.MeshLambertMaterial({ color:0xd8d8d4 })); pole.position.set(wx,wg+2.75,wz); scene.add(pole);
  const st=new THREE.CanvasTexture(texCanvas(64,8,g=>{ for(let i=0;i<5;i++){ g.fillStyle=i%2? '#f4f4f0' : '#ef6a1f'; g.fillRect(0,0,64,8); } for(let i=0;i<5;i++){ g.fillStyle=i%2? '#f4f4f0' : '#ef6a1f'; g.fillRect(i*64/5,0,64/5,8); } }));
  const sock=new THREE.Mesh(new THREE.CylinderGeometry(.35,.18,2.4,12,1,true).rotateZ(Math.PI/2),new THREE.MeshLambertMaterial({ map:st, side:THREE.DoubleSide }));
  sock.position.set(wx+1.3,wg+5.3,wz); sock.rotation.z=-.15; scene.add(sock);
  // Mi-8 na heliporte; kolízia trupu len kým parkuje (physics.js, jet.js – b.heliPark)
  heliEnsureModel(); Object.assign(HELI,{ x:P.x, z:P.z, y:HELIPAD.y+HELI.gear, h:HELIPAD.h, phase:'parked', parked:true, air:false, rotW:0 });
  HELI.group.visible=true; HELI.group.position.set(HELI.x,HELI.y,HELI.z); HELI.group.rotation.set(0,Math.PI/2-HELI.h,0);
  const ux=Math.cos(HELIPAD.h), uz=Math.sin(HELIPAD.h), vx=-uz, vz=ux;
  const pts=[[-14.3,-2.9],[6.2,-2.9],[6.2,2.9],[-14.3,2.9]].map(([u,v])=>({ x:P.x+ux*u+vx*v, z:P.z+uz*u+vz*v }));
  const hb={ pts, cx:P.x-ux*4, cz:P.z-uz*4, area:120, levels:0, lv:0, kind:'yes', type:'house', custom:'heli-park', id:'heliPark', heliPark:true, yT:HELIPAD.y+5.5, rad:11 };
  WORLD.buildings.push(hb); WORLD.bldGrid.add(hb.cx,hb.cz,hb);
}
// zvuk vrtuľníka: 1 s slučka – údery listov hlavnej vrtule 16×/s (5 listov × 192 ot/min), hlboký šum, dunenie, pískanie turbín;
// hlasitosť, farba (ďalej = tlmenejšie) a smer podľa polohy
function heliRotorBuf(c){
  if(HELI.buf) return HELI.buf; const sr=c.sampleRate, n=sr, buf=c.createBuffer(1,n,sr), d=buf.getChannelData(0);
  let lp=0, lp2=0, ph=0;
  for(let i=0;i<n;i++){ const t=i/sr, bp=(t*16)%1;
    const slap=Math.exp(-bp*22)*(1-Math.exp(-bp*400));                       // úder listu
    const w=Math.random()*2-1; lp+=(w-lp)*.06; lp2+=(lp-lp2)*.06;              // hlboký šum
    ph+=2*Math.PI*2350/sr;
    d[i]=lp2*(2.2+7*slap) + Math.sin(2*Math.PI*16*t)*.12*slap + Math.sin(2*Math.PI*48*t)*.05 + Math.sin(ph)*.012; }
  let pk=0; for(let i=0;i<n;i++) pk=Math.max(pk,Math.abs(d[i])); for(let i=0;i<n;i++) d[i]/=pk; return HELI.buf=buf;
}
function heliSoundStart(){ if(audio.ctx && !HELI.snd) HELI.snd=heliSoundMake(); }
function heliSoundMake(){
  const c=audio.ctx, src=c.createBufferSource(); src.buffer=heliRotorBuf(c); src.loop=true;
  const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1500;
  const g=c.createGain(); g.gain.value=0; const pn=c.createStereoPanner? c.createStereoPanner() : null;
  src.connect(f); f.connect(g); if(pn){ g.connect(pn); pn.connect(audio.master); } else g.connect(audio.master); src.start();
  return { src, f, g, pn };
}
function heliSoundStop(){ const S=HELI.snd; if(!S) return; HELI.snd=null; const t=audio.ctx.currentTime; S.g.gain.setTargetAtTime(0,t,.15); S.src.stop(t+.8); }
function heliSoundUpdate(){ if(HELI.snd) heliSoundMix(HELI.snd,HELI.x,HELI.y,HELI.z,HELI.rotW); }
// aj pre vrtuľník, ktorý ide po inom hráčovi (mp-ruins.js)
function heliSoundMix(S, x, y, z, rotW){
  const t=audio.ctx.currentTime, dx=x-car.x, dz=z-car.z, dy=y-(car.y||groundH(car.x,car.z)), d=Math.hypot(dx,dy,dz);
  const vol= state==='drive'&&!audio.muted? .5*Math.min(1,240/(d+60))*Math.min(1,rotW/30) : 0;   // hlasný, počuť ho už z ~1 km; pri roztáčaní tichší
  S.g.gain.setTargetAtTime(vol,t,.1); S.f.frequency.setTargetAtTime(Math.max(450,2200-d*1.1),t,.1);
  if(S.pn){ const rx=Math.cos(car.h+Math.PI/2), rz=Math.sin(car.h+Math.PI/2); S.pn.pan.setTargetAtTime(Math.max(-1,Math.min(1,(dx*rx+dz*rz)/(Math.hypot(dx,dz)+1)*.8)),t,.1); }
}
// najvyššia strecha do ~50 m od bodu (výška z LLS, z OSM, inak odhad z počtu podlaží)
const HELI_BLD=[];
function heliRoofClear(x,z){
  let top=-1e9; WORLD.bldGrid.query(x,z,HELI_BLD);
  for(const b of HELI_BLD){ if(b.noRender && !b.hgt) continue; if(Math.hypot(b.cx-x,b.cz-z)>b.rad+30) continue;
    const L=b.lid, h=L? Math.max(L.h, ...L.towers.map(t=>t.h)) : b.hgt || ((b.levels||b.lv)? (b.levels||b.lv)*3.1+3 : 10); top=Math.max(top, groundH(b.cx,b.cz)+h); }
  return top;
}
function updateHelicopter(dt, live){
  if(!HELI.group || HELI.phase==='none' || HELI.phase==='parked') return;
  if(HELI.phase==='fall'){ if(live) heliFall(dt); return; }
  const P=HELIPAD, padY=P.y+HELI.gear, g=HELI.group, ox=HELI.x, oz=HELI.z;
  const dx=car.x-HELI.x, dz=car.z-HELI.z, d=Math.hypot(dx,dz); HELI.dist=d;
  // výška letu: nízko (nad hráčom 25 m, inak 60 m), ale aspoň 14 m nad strechami a komínmi okolo; stúpa rýchlejšie ako klesá
  const cruise=near=>{ const gy=groundH(HELI.x,HELI.z), ty=Math.max(gy+(near? 25 : 60), heliRoofClear(HELI.x,HELI.z)+14);
    HELI.y+=(ty-HELI.y)*Math.min(1,dt*(ty>HELI.y? 2 : .7)); };
  if(HELI.phase==='spool'){ HELI.t+=dt; HELI.rotW=Math.min(30,HELI.rotW+11*dt); if(HELI.t>3 && HELI.rotW>=29) HELI.phase='climb'; }   // roztáčanie rotora na heliporte
  else if(HELI.phase==='climb'){ HELI.y+=6*dt; if(HELI.y>padY+35) HELI.phase='chase'; }                                          // zvislý vzlet
  else if(HELI.phase==='chase'){
    // ďaleko (iná obec) letí rýchlejšie, aby naháňačka nečakala minúty
    const v= d>1500? 80 : d>600? 60 : HELI.v;
    if(live && d>HELI_STANDOFF){ const s=Math.min(d-HELI_STANDOFF,v*dt); HELI.x+=dx/d*s; HELI.z+=dz/d*s; HELI.h=Math.atan2(dz,dx); }
    if(live && d>1) HELI.h=Math.atan2(dz,dx);   // nos stále k autu (guľomet)
    cruise(d<150);
  } else if(HELI.phase==='return'){                                                                                            // let späť na heliport
    const rx=P.x-HELI.x, rz=P.z-HELI.z, rd=Math.hypot(rx,rz);
    if(rd<3){ HELI.x=P.x; HELI.z=P.z; HELI.phase='land'; }
    else { const s=Math.min(rd,(rd>600? 60 : 30)*dt); HELI.x+=rx/rd*s; HELI.z+=rz/rd*s; HELI.h=Math.atan2(rz,rx); if(rd<60) HELI.y+=(Math.max(padY+20,HELI.y-8*dt)-HELI.y); else cruise(false); }
  } else if(HELI.phase==='land'){                                                                                              // pristátie: natočenie a zvislé klesanie
    let dh=P.h-HELI.h; dh=Math.atan2(Math.sin(dh),Math.cos(dh)); HELI.h+=Math.sign(dh)*Math.min(Math.abs(dh),.6*dt);
    HELI.y=Math.max(padY,HELI.y-Math.max(1.2,Math.min(6,(HELI.y-padY)*.4))*dt);   // zhora rýchlo, pri zemi jemne
    if(HELI.y<=padY+.01 && Math.abs(dh)<.01) HELI.phase='spindown';
  } else if(HELI.phase==='spindown'){                                                                                          // dobeh rotora
    HELI.rotW=Math.max(0,HELI.rotW-5*dt); if(HELI.rotW<=0){ HELI.phase='parked'; HELI.parked=true; HELI.air=false; heliSoundStop(); }
  }
  if(dt>0){ HELI.vx=(HELI.x-ox)/dt; HELI.vz=(HELI.z-oz)/dt; }   // rýchlosť pre predsun strelca a pre pád
  if(HELI.on && HELI.hp<=HELI_HP/2 && Math.random()<dt*14) armsPuff(HELI.x,HELI.y-1,HELI.z,0x3a3634,1,4,1.6,1.2,.55);
  g.position.set(HELI.x,HELI.y,HELI.z); g.rotation.set(0,Math.PI/2-HELI.h,0);
  HELI.rotor.rotation.y+=HELI.rotW*dt; HELI.tail.rotation.x+=HELI.rotW*1.67*dt; heliSoundUpdate();
  const chasing=HELI.on && HELI.phase==='chase';
  heliGunUpdate(dt, chasing && live);
}
// --- palubný guľomet 12,7 mm (A-12,7 v nose ako na Mi-8MTV / Mi-17; policajné Mi-171 ho v skutočnosti nemajú – herná úprava) ---
// pri naháňačke strieľa dávky po aute s veľkým rozptylom; dopad blízko kolesa prestrelí pneumatiku (car.flat, physics.js)
const HELI_GUN={ rate:13, v0:820, life:2.2, burst:1.4, rounds:[], ri:0, tr:null, fx:[], fi:0, gun:null, flash:null,
  t:0, fire:false, acc:0, inRange:0, warned:false, buf:null, out:null, popCD:0 };
const _hgA=new THREE.Vector3(), _hgB=new THREE.Vector3(), _hgM=new THREE.Vector3();
// otočný guľomet pod nosom (pivot mieri +z na cieľ cez lookAt); poloha pod svetlometom, odhad
function heliGunBuild(g, at){
  const G=HELI_GUN, piv=new THREE.Group(); piv.position.fromArray(at); g.add(piv);
  const dark=new THREE.MeshLambertMaterial({ color:0x1c1d1f });
  const body=new THREE.Mesh(new THREE.BoxGeometry(.18,.2,.6),dark); body.position.z=.1; piv.add(body);
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.035,.04,1.1,8).rotateX(Math.PI/2),dark); bar.position.z=.9; piv.add(bar);
  const fm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffb060, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  fm.userData.glow=true; G.flash=new THREE.Sprite(fm); G.flash.position.z=1.6; G.flash.visible=false; piv.add(G.flash);
  G.gun=piv;
}
function heliGunInit(){
  const G=HELI_GUN;
  for(let i=0;i<60;i++) G.rounds.push({ on:false, pos:new THREE.Vector3(), vel:new THREE.Vector3(), t:0, tracer:false });
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(60*6),3));
  const m=new THREE.LineBasicMaterial({ color:0xff7a48, transparent:true, opacity:.95, blending:THREE.AdditiveBlending, depthWrite:false, fog:false });
  m.userData.glow=true;   // stopovky 12,7 mm svietia načerveno
  G.tr=new THREE.LineSegments(geo,m); G.tr.frustumCulled=false; G.tr.visible=false; scene.add(G.tr);
  for(let i=0;i<40;i++){ const fl=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffb060, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
    fl.userData.glow=true; const F=new THREE.Sprite(fl); F.visible=false; scene.add(F);
    const D=new THREE.Sprite(new THREE.SpriteMaterial({ map:jetPuffTex(), color:0x8d806c, transparent:true, depthWrite:false })); D.visible=false; scene.add(D);
    G.fx.push({ F, D, t:9 }); }
}
// zvuk: jedna rana 12,7 mm (vypočíta sa raz), hlasitosť a farba podľa vzdialenosti vrtuľníka
function heliGunShotSound(d){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, G=HELI_GUN;
  if(!G.buf){ const n=c.sampleRate*.12|0, b=G.buf=c.createBuffer(1,n,c.sampleRate), x=b.getChannelData(0); let lp=0;
    for(let i=0;i<n;i++){ const t=i/c.sampleRate; lp=lp*.55+(Math.random()*2-1)*.45; x[i]=lp*Math.exp(-t/.012)*1.6+Math.sin(t*2*Math.PI*75)*Math.exp(-t/.03)*.6; }
    G.out=c.createBiquadFilter(); G.out.type='lowpass'; G.out.connect(audio.master); }
  const s=c.createBufferSource(), g=c.createGain(); s.buffer=G.buf; g.gain.value=.55*Math.min(1,120/(d+40));
  G.out.frequency.setTargetAtTime(Math.max(500,3000-d*6),c.currentTime,.05); s.connect(g); g.connect(G.out); s.start();
}
// prestrelená pneumatika: výbuch vzduchu a syčanie
function heliTirePopSound(){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, n=c.sampleRate*.9|0, b=c.createBuffer(1,n,c.sampleRate), x=b.getChannelData(0);
  for(let i=0;i<n;i++){ const t=i/c.sampleRate; x[i]=(Math.random()*2-1)*(Math.exp(-t/.02)*1.2+.25*Math.exp(-t/.35)); }
  const s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); s.buffer=b; f.type='highpass'; f.frequency.value=700; g.gain.value=.7;
  s.connect(f); f.connect(g); g.connect(audio.master); s.start();
}
// rohy auta (lokálne: +x = vľavo, +z = dopredu): 0 ľavé predné, 1 pravé predné, 2 ľavé zadné, 3 pravé zadné
function heliTireAt(px,pz,i){
  const ch=Math.cos(car.h), sh=Math.sin(car.h), lx= i%2? -CAR.wx : CAR.wx, lz= i<2? CAR.wz[0] : CAR.wz[1];
  return Math.hypot(car.x+ch*lz+sh*lx-px, car.z+sh*lz-ch*lx-pz);
}
function heliTirePuncture(p, direct){
  if(!car.flat) car.flat=[0,0,0,0];
  if(Math.abs(p.y-car.y)>2.2) return;
  let bi=-1, bd=1e9; for(let i=0;i<4;i++){ const d=heliTireAt(p.x,p.z,i); if(d<bd){ bd=d; bi=i; } }
  if(HELI_GUN.popCD>0 || car.flat[bi] || bd>(direct? 1.6 : 1.3) || Math.random()>(direct? .3 : .4)) return;   // tesne vedľa kolesa: črepiny / odraz od asfaltu
  car.flat[bi]=1; HELI_GUN.popCD=2.5;                          // najviac jeden defekt za dávku
  heliTirePopSound(); if(typeof look!=='undefined') look.shake=Math.max(look.shake||0,.45);
  const n=car.flat.reduce((a,b)=>a+b,0), nm=['ľavá predná','pravá predná','ľavá zadná','pravá zadná'][bi];
  if(n>=4) showMsg('Všetky pneumatiky prestrelené – auto ide len na diskoch',3000);
  else showMsg('Prestrelená pneumatika ('+nm+') – defektov: '+n+' / 4',2200);
}
const HELI_NOTIRE={ bmx:14, bvp:1.5, vlak:0, mi8:5 };                                   // vozidlá bez pneumatík: guľomet uberá zo stavu vozidla (jazdec na bicykli najviac)
function heliGunImpact(p,kind){
  const G=HELI_GUN, E=G.fx[G.fi]; G.fi=(G.fi+1)%G.fx.length;
  E.t=0; E.F.position.copy(p); E.D.position.copy(p); E.F.visible=E.D.visible=true;
  E.D.material.color.setHex(kind==='car'? 0x3d3a38 : kind==='ground'? 0x8d806c : 0x9a9690);
  if(kind==='foot'){ E.D.material.color.setHex(0x7a1010); footHeliHit(); return; }   // zásah hráča pešo (onfoot.js)
  if(FOOT.on) return;                                                                  // pešo nestrieľa pneumatiky zaparkovaného auta
  const nt=HELI_NOTIRE[carKey]; if(nt!==undefined){ if(kind==='car' && nt) vehHurt(nt,'guľomet policajného vrtuľníka'); return; }
  if(kind==='car' || kind==='ground') heliTirePuncture(p, kind==='car');
}
function heliGunShot(age, muz){
  const G=HELI_GUN, R=G.rounds[G.ri]; G.ri=(G.ri+1)%G.rounds.length;
  const ay=car.y+(FOOT.on? footChest() : .5), r=Math.hypot(car.x-muz.x,ay-muz.y,car.z-muz.z), tf=r/G.v0;
  const sig=(2.2+r*.022)*(FOOT.on? .6 : 1), gs=()=>(Math.random()+Math.random()+Math.random()-1.5)*1.4;   // veľký rozptyl: ~6 m na 180 m (dávka z kývajúceho sa vrtuľníka)
  _hgA.set(car.x+car.vx*tf+gs()*sig, ay+gs()*sig*.25, car.z+car.vz*tf+gs()*sig);       // predsun podľa rýchlosti auta
  R.vel.subVectors(_hgA,muz).normalize().multiplyScalar(G.v0); R.vel.y+=9.81*tf*.5;
  R.pos.copy(muz).addScaledVector(R.vel,age); R.t=age; R.on=true; mpsPolice('bmg',{ p:muz, v:R.vel }); R.tracer=(G.ri%3)===0;   // každá tretia stopovka (odhad)
  heliGunShotSound(r);
}
function heliGunUpdate(dt, chasing){
  const G=HELI_GUN; if(!G.tr) heliGunInit();
  G.popCD-=dt;
  // mieri a strieľa len pri naháňačke za autom (nie v lietadle), 20–330 m, v dávkach 1,4 s s pauzou 2–3,5 s
  const can=chasing && !POLICE.noGun && !safeHidden() && state==='drive' && !JET.on && G.gun && HELI.group.visible;
  let r=1e9;
  if(can){ G.gun.getWorldPosition(_hgM); r=Math.hypot(car.x-_hgM.x,car.y-_hgM.y,car.z-_hgM.z);
    _hgA.set(car.x,car.y+(FOOT.on? footChest() : .5),car.z); G.gun.lookAt(_hgA); }
  else if(G.gun) G.gun.rotation.set(.35,0,0);
  const ok=can && r>20 && r<330 && (FOOT.on? !FOOT.dead : !(car.flat && car.flat.every(f=>f)));   // cieľ splnený – všetky 4 prestrelené / hráč pešo zastrelený
  G.inRange= ok? G.inRange+dt : 0;
  if(ok && G.inRange>2){
    if(!G.warned){ G.warned=true; showMsg('Vrtuľník po tebe strieľa z guľometu. '+(FOOT.on || HELI_NOTIRE[carKey]? 'Schovaj sa' : 'Mieri na pneumatiky'),2600); }
    G.t-=dt; if(G.t<=0){ G.fire=!G.fire; G.t= G.fire? G.burst : 2+Math.random()*1.5; }
  } else { G.fire=false; G.t=.3; }
  if(!chasing) G.warned=false;
  if(G.fire){ G.gun.updateWorldMatrix(true,false); _hgM.set(0,0,1.6).applyMatrix4(G.gun.matrixWorld);
    G.acc+=dt*G.rate; while(G.acc>=1){ G.acc-=1; heliGunShot(G.acc/G.rate,_hgM); } }
  else G.acc=0;
  if(G.flash){ G.flash.visible=G.fire && Math.random()<.6; if(G.flash.visible){ const s=.8+Math.random()*.6; G.flash.scale.set(s,s,1); } }
  // let striel: krok ≤ 3 m; zásah zeme, budovy (l39GunHitAt) alebo auta hráča
  let nTr=0; const P=G.tr.geometry.attributes.position.array;
  for(const R of G.rounds){ if(!R.on) continue;
    R.t+=dt; const n=Math.max(1,Math.ceil(R.vel.length()*dt/3)), h=dt/n; let hit=null; _hgB.copy(R.pos);
    for(let i=0;i<n && !hit;i++){ R.pos.addScaledVector(R.vel,h); R.vel.y-=9.81*h;
      if(R.pos.y<groundH(R.pos.x,R.pos.z)+.15) hit='ground'; else if(typeof l39GunHitAt==='function'){ const H=l39GunHitAt(R.pos.x,R.pos.y,R.pos.z); if(H) hit=H.kind==='ground'? 'ground' : 'bld'; } }
    if(Math.abs(car.x-R.pos.x)<40 && Math.abs(car.z-R.pos.z)<40){
      const t= FOOT.on? l39GunSegBox(_hgB,R.pos,car.x,car.z,car.h,.32,.32,car.y,footTop())   // pešo: postava hráča
                     : l39GunSegBox(_hgB,R.pos,car.x,car.z,car.h,(CAR_HL||2.2)+.1,(CAR_HW||.9)+.1,car.y,1.5);
      if(t>=0){ hit= FOOT.on? 'foot' : 'car'; R.pos.lerpVectors(_hgB,R.pos,t); } }
    if(hit){ R.on=false; if(hit==='ground') R.pos.y=Math.max(R.pos.y,groundH(R.pos.x,R.pos.z)+.2); heliGunImpact(R.pos,hit); continue; }
    if(R.t>G.life){ R.on=false; continue; }
    if(R.tracer && R.t>.02){ const k=.018, o=nTr*6; P[o]=R.pos.x; P[o+1]=R.pos.y; P[o+2]=R.pos.z; P[o+3]=R.pos.x-R.vel.x*k; P[o+4]=R.pos.y-R.vel.y*k; P[o+5]=R.pos.z-R.vel.z*k; nTr++; } }
  G.tr.visible=nTr>0; G.tr.geometry.setDrawRange(0,nTr*2); if(nTr) G.tr.geometry.attributes.position.needsUpdate=true;
  for(const E of G.fx){ if(E.t>=1.5) continue; E.t+=dt; const t=E.t;
    E.F.visible=t<.1; if(E.F.visible){ const s=1.2+t*14; E.F.scale.set(s,s,1); E.F.material.opacity=1-t/.1; }
    if(t>=1.5){ E.D.visible=false; continue; } const s=1+t*2.5; E.D.scale.set(s,s,1); E.D.material.opacity=.75*(1-t/1.5); E.D.position.y+=dt; }
}
// iskry z diskov prestrelených kolies (body s aditívnym miešaním) a škrípanie kovu po asfalte; volá loop() po polohe auta
const FLAT_SPARK={ n:400, pts:null, p:[], i:0, acc:[0,0,0,0], snd:null };
function flatSparksInit(){
  const S=FLAT_SPARK, geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(S.n*3),3)); geo.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(S.n*3),3));
  const m=new THREE.PointsMaterial({ size:.42, map:jetPuffTex(), vertexColors:true, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  m.userData.glow=true; S.pts=new THREE.Points(geo,m); S.pts.frustumCulled=false; scene.add(S.pts);
  for(let i=0;i<S.n;i++) S.p.push({ x:0, y:0, z:0, vx:0, vy:0, vz:0, t:9, L:.4 });
}
function flatSparksSound(k){
  if(!audio.ctx) return; const c=audio.ctx;
  if(!FLAT_SPARK.snd){ const n=c.sampleRate, b=c.createBuffer(1,n,c.sampleRate), x=b.getChannelData(0);
    for(let i=0;i<n;i++) x[i]=(Math.random()*2-1)*(.6+.4*Math.sin(i/c.sampleRate*2*Math.PI*37));   // drsný šum s chvením
    const src=c.createBufferSource(); src.buffer=b; src.loop=true; const f=c.createBiquadFilter(); f.type='bandpass'; f.frequency.value=3200; f.Q.value=1.2;
    const g=c.createGain(); g.gain.value=0; src.connect(f); f.connect(g); g.connect(audio.master); src.start(); FLAT_SPARK.snd={ g, f }; }
  const t=c.currentTime; FLAT_SPARK.snd.g.gain.setTargetAtTime(audio.muted? 0 : k*.22,t,.08); FLAT_SPARK.snd.f.frequency.setTargetAtTime(2400+k*2200,t,.1);
}
function flatSparksUpdate(dt){
  const S=FLAT_SPARK; if(!S.pts) flatSparksInit();
  const F=car.flat, nf= F? F[0]+F[1]+F[2]+F[3] : 0, sp=Math.hypot(car.vx,car.vz), live=state==='drive' && !JET.on && nf>0 && sp>1.5;   // pole [0,0,0,0] je pravdivé – rozhoduje počet defektov
  if(live){ const ch=Math.cos(car.h), sh=Math.sin(car.h), rate=Math.min(220,sp*11);   // viac iskier pri vyššej rýchlosti
    for(let w=0;w<4;w++){ if(!F[w]) continue; S.acc[w]+=dt*rate;
      const lx= w%2? -CAR.wx : CAR.wx, lz= w<2? CAR.wz[0] : CAR.wz[1], wx=car.x+ch*lz+sh*lx, wz=car.z+sh*lz-ch*lx, wy=car.y+ROAD_Y+.04;
      while(S.acc[w]>=1){ S.acc[w]-=1; const P=S.p[S.i]; S.i=(S.i+1)%S.n;
        P.x=wx+(Math.random()-.5)*.2; P.y=wy; P.z=wz+(Math.random()-.5)*.2; P.t=0; P.L=.18+Math.random()*.35;
        const back=.25+Math.random()*.35, side=(Math.random()-.5)*3;   // odletujú dozadu a do strán, odrážajú sa nahor
        P.vx=car.vx*(1-back)-car.vx*back*.6+sh*side; P.vz=car.vz*(1-back)-car.vz*back*.6-ch*side; P.vy=.8+Math.random()*2.6; } } }
  else S.acc.fill(0);
  const pos=S.pts.geometry.attributes.position.array, col=S.pts.geometry.attributes.color.array; let n=0;
  for(const P of S.p){ if(P.t>=P.L) continue; P.t+=dt; if(P.t>=P.L) continue;
    P.vy-=9.81*dt; P.x+=P.vx*dt; P.y+=P.vy*dt; P.z+=P.vz*dt;
    const k=1-P.t/P.L, o=n*3; pos[o]=P.x; pos[o+1]=P.y; pos[o+2]=P.z; col[o]=Math.min(1,.4+k); col[o+1]=.2+k*.75; col[o+2]=k*k*.45; n++; }   // žltobiele → oranžové
  S.pts.geometry.setDrawRange(0,n); S.pts.visible=n>0;
  if(n){ S.pts.geometry.attributes.position.needsUpdate=true; S.pts.geometry.attributes.color.needsUpdate=true; }
  flatSparksSound(live? Math.min(1,sp/25)*Math.min(1,.5+nf*.2) : 0);
}
