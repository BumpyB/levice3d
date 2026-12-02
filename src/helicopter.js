'use strict';
// Levice 3D – vrtuľník MI-8 (zvuk, zatýkanie); parkuje na heliporte v areáli nemocnice, pri naháňačke odtiaľ vzlieta a po nej sa vracia
// --- vrtuľník MI-8, bezpečné domy, cyklisti (podľa vetvy linca – lalovgadzo) ---
// vrtuľník MI-8: pridá sa k naháňačke po ďalších HELI_AT zrazených od jej začiatku (prvá naháňačka po 5 → vrtuľník po 10); letí za hráčom, keď je do HELI_R 3 s, zatkne ho
const HELI_AT=5, HELI_R=80;   // HELI_R: do akej vodorovnej vzdialenosti (m) ťa vrtuľník zatýka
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
const HELI={ on:false, x:0, z:0, y:60, h:0, v:42, group:null, rotor:null, tail:null, dist:0, arrestT:0,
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
    HELI.group=g; HELI.rotor=rotor; HELI.tail=trot; HELI.gear=2.4; scene.add(g);
  }
}
function spawnHelicopter(){
  if(HELI.on) return;
  heliEnsureModel(); HELI.group.visible=true;
  Object.assign(HELI,{ on:true, arrestT:0, parked:false, air:true });
  if(!HELIPAD.ok){ Object.assign(HELI,{ x:car.x+800, z:car.z+800, y:groundH(car.x+800,car.z+800)+60, phase:'chase', rotW:30 });   // bez heliportu ako predtým
    showMsg('🚁 MI-8 vrtuľník sa pripája k naháňačke!', 3500); }
  else if(HELI.phase==='parked' || HELI.phase==='spindown' || HELI.phase==='none'){
    if(HELI.phase!=='spindown') Object.assign(HELI,{ x:HELIPAD.x, z:HELIPAD.z, y:HELIPAD.y+HELI.gear, h:HELIPAD.h, rotW:0 });
    HELI.phase='spool'; HELI.t=0;
    showMsg('🚁 MI-8 vzlieta z heliportu nemocnice!', 3500); }
  else HELI.phase='chase';   // ešte letí späť – rovno sa otočí za hráčom
  heliSoundStart();
}
// koniec naháňačky: vrtuľník letí späť na heliport (bez heliportu zmizne ako predtým)
function removeHelicopter(){
  HELI.on=false; HELI.arrestT=0;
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
function heliSoundStart(){
  if(!audio.ctx || HELI.snd) return;
  const c=audio.ctx, sr=c.sampleRate, n=sr, buf=c.createBuffer(1,n,sr), d=buf.getChannelData(0);
  let lp=0, lp2=0, ph=0;
  for(let i=0;i<n;i++){ const t=i/sr, bp=(t*16)%1;
    const slap=Math.exp(-bp*22)*(1-Math.exp(-bp*400));                       // úder listu
    const w=Math.random()*2-1; lp+=(w-lp)*.06; lp2+=(lp-lp2)*.06;              // hlboký šum
    ph+=2*Math.PI*2350/sr;
    d[i]=lp2*(2.2+7*slap) + Math.sin(2*Math.PI*16*t)*.12*slap + Math.sin(2*Math.PI*48*t)*.05 + Math.sin(ph)*.012; }
  let pk=0; for(let i=0;i<n;i++) pk=Math.max(pk,Math.abs(d[i])); for(let i=0;i<n;i++) d[i]/=pk;
  const src=c.createBufferSource(); src.buffer=buf; src.loop=true;
  const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1500;
  const g=c.createGain(); g.gain.value=0; const pn=c.createStereoPanner? c.createStereoPanner() : null;
  src.connect(f); f.connect(g); if(pn){ g.connect(pn); pn.connect(audio.master); } else g.connect(audio.master); src.start();
  HELI.snd={ src, f, g, pn };
}
function heliSoundStop(){ const S=HELI.snd; if(!S) return; HELI.snd=null; const t=audio.ctx.currentTime; S.g.gain.setTargetAtTime(0,t,.15); S.src.stop(t+.8); }
function heliSoundUpdate(){
  const S=HELI.snd; if(!S) return; const t=audio.ctx.currentTime;
  const dx=HELI.x-car.x, dz=HELI.z-car.z, dy=HELI.y-(car.y||groundH(car.x,car.z)), d=Math.hypot(dx,dy,dz);
  const vol= state==='drive'&&!audio.muted? .5*Math.min(1,240/(d+60))*Math.min(1,HELI.rotW/30) : 0;   // hlasný, počuť ho už z ~1 km; pri roztáčaní tichší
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
  const P=HELIPAD, padY=P.y+HELI.gear, g=HELI.group;
  const dx=car.x-HELI.x, dz=car.z-HELI.z, d=Math.hypot(dx,dz); HELI.dist=d;
  // výška letu: nízko (nad hráčom 25 m, inak 60 m), ale aspoň 14 m nad strechami a komínmi okolo; stúpa rýchlejšie ako klesá
  const cruise=near=>{ const gy=groundH(HELI.x,HELI.z), ty=Math.max(gy+(near? 25 : 60), heliRoofClear(HELI.x,HELI.z)+14);
    HELI.y+=(ty-HELI.y)*Math.min(1,dt*(ty>HELI.y? 2 : .7)); };
  if(HELI.phase==='spool'){ HELI.t+=dt; HELI.rotW=Math.min(30,HELI.rotW+11*dt); if(HELI.t>3 && HELI.rotW>=29) HELI.phase='climb'; }   // roztáčanie rotora na heliporte
  else if(HELI.phase==='climb'){ HELI.y+=6*dt; if(HELI.y>padY+35) HELI.phase='chase'; }                                          // zvislý vzlet
  else if(HELI.phase==='chase'){
    // ďaleko (iná obec) letí rýchlejšie, aby naháňačka nečakala minúty
    const v= d>1500? 80 : d>600? 60 : HELI.v;
    if(live && d>8){ const s=Math.min(d-8,v*dt); HELI.x+=dx/d*s; HELI.z+=dz/d*s; HELI.h=Math.atan2(dz,dx); }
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
  g.position.set(HELI.x,HELI.y,HELI.z); g.rotation.set(0,Math.PI/2-HELI.h,0);
  HELI.rotor.rotation.y+=HELI.rotW*dt; HELI.tail.rotation.x+=HELI.rotW*1.67*dt; heliSoundUpdate();
  const chasing=HELI.on && HELI.phase==='chase';
  if(chasing && live && state==='drive' && d<HELI_R){ HELI.arrestT+=dt; if(HELI.arrestT>3) arrestSequence(); }
  else HELI.arrestT=Math.max(0,HELI.arrestT-dt);
  // odpočet zatknutia vrtuľníkom v pruhu naháňačky (ako pri policajnom aute; ak ťa má aj auto, ostane jeho odpočet)
  if(chasing && HELI.arrestT>.3 && state==='drive' && !(POLICE.on && POLICE.caughtT>.3)){ const el=document.getElementById('chase'); el.classList.add('on');
    el.textContent='🚁 STOJ! Vrtuľník ťa má – '+Math.max(0,3-HELI.arrestT).toFixed(1)+' s'; }
}
