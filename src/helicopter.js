'use strict';
// Levice 3D – vrtuľník MI-8 (zvuk, zatýkanie)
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
const HELI={ on:false, x:0, z:0, y:60, h:0, v:42, group:null, rotor:null, tail:null, dist:0, arrestT:0 };
function spawnHelicopter(){
  if(HELI.on) return;
  if(!HELI.group && heliMi8Build()) scene.add(HELI.group);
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
    HELI.group=g; HELI.rotor=rotor; HELI.tail=trot; scene.add(g);
  }
  Object.assign(HELI,{ on:true, x:car.x+800, z:car.z+800, y:groundH(car.x+800,car.z+800)+60, arrestT:0 }); HELI.group.visible=true; heliSoundStart();
  showMsg('🚁 MI-8 vrtuľník sa pripája k naháňačke!', 3500);
}
function removeHelicopter(){ HELI.on=false; HELI.arrestT=0; if(HELI.group) HELI.group.visible=false; heliSoundStop(); }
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
  const vol= state==='drive'&&!audio.muted? .5*Math.min(1,240/(d+60)) : 0;   // hlasný, počuť ho už z ~1 km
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
  if(!HELI.on) return;
  const dx=car.x-HELI.x, dz=car.z-HELI.z, d=Math.hypot(dx,dz); HELI.dist=d;
  if(live && d>8){ const s=Math.min(d-8,HELI.v*dt); HELI.x+=dx/d*s; HELI.z+=dz/d*s; HELI.h=Math.atan2(dz,dx); }
  // letí nízko (nad hráčom 25 m, inak 60 m), ale aspoň 14 m nad strechami a komínmi okolo; stúpa rýchlejšie ako klesá
  const gy=groundH(HELI.x,HELI.z), ty=Math.max(gy+(d<150? 25 : 60), heliRoofClear(HELI.x,HELI.z)+14);
  HELI.y+=(ty-HELI.y)*Math.min(1,dt*(ty>HELI.y? 2 : .7));
  const g=HELI.group; g.position.set(HELI.x,HELI.y,HELI.z); g.rotation.set(0,Math.PI/2-HELI.h,0);
  HELI.rotor.rotation.y+=30*dt; HELI.tail.rotation.x+=50*dt; heliSoundUpdate();
  if(live && state==='drive' && d<HELI_R){ HELI.arrestT+=dt; if(HELI.arrestT>3) arrestSequence(); }
  else HELI.arrestT=Math.max(0,HELI.arrestT-dt);
  // odpočet zatknutia vrtuľníkom v pruhu naháňačky (ako pri policajnom aute; ak ťa má aj auto, ostane jeho odpočet)
  if(HELI.arrestT>.3 && state==='drive' && !(POLICE.on && POLICE.caughtT>.3)){ const el=document.getElementById('chase'); el.classList.add('on');
    el.textContent='🚁 STOJ! Vrtuľník ťa má – '+Math.max(0,3-HELI.arrestT).toFixed(1)+' s'; }
}
