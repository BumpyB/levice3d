'use strict';
// Levice 3D – Rolls-Royce Phantom (VIII) čierny: procedurálny model, najvzácnejšie NPC auto (src/traffic.js, najviac 1).
// Náraz doň = hneď naháňačka s 5 hliadkami a vrtuľníkom (phantomHit); keď ťa chytia, skončíš v nemocnici (arrestSequence).
// Rozmery Phantom VIII: dĺžka 5,76 m, šírka 2,02 m, výška 1,65 m, rázvor 3,55 m, kolesá 22" (~0,80 m). Predok +z, zem y = 0.
const PHANTOM_L=5.76, PHANTOM_W=1.98, PHANTOM_WR=.40;
const PHANTOM_AX=[1.86,-1.69];   // nápravy (z): rázvor 3,55 m, krátky predný previs
// bočný profil (x = dĺžka od zadku k predku, y = výška): dlhá kapota, zvislá maska, vysoká strecha, krátky kufor
function phantomProfile(){
  const pts=[[-2.86,.36]], arch=(cx)=>{ const r=.47, cy=.40, a0=Math.asin((.36-cy)/r);
    for(let k=0;k<=14;k++){ const a=Math.PI-a0-(Math.PI-2*a0)*k/14; pts.push([cx+Math.cos(a)*r, cy+Math.sin(a)*r]); } };
  arch(PHANTOM_AX[1]); arch(PHANTOM_AX[0]);
  pts.push([2.84,.36],[2.88,.62],[2.86,1.0],[2.70,1.06],[1.30,1.10],[1.12,1.13],[.38,1.62],[-1.30,1.64],[-1.92,1.20],[-2.62,1.12],[-2.86,1.02]);
  return new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1])));
}
// bok na plátne (u = (x+2.9)/5,8, v = y/1,7): čierny lak, okná s chrómovým rámom, chrómová lišta, škáry dverí (zadné proti smeru)
function phantomSideTex(){
  const W=1024, H=300, X=x=>(x+2.9)/5.8*W, Y=y=>(1-y/1.7)*H;
  const cv=texCanvas(W,H,g=>{
    const poly=(P,fill)=>{ g.beginPath(); P.forEach(([x,y],i)=>i? g.lineTo(X(x),Y(y)) : g.moveTo(X(x),Y(y))); g.closePath(); g.fillStyle=fill; g.fill(); };
    const lg=g.createLinearGradient(0,0,0,H); lg.addColorStop(0,'#1c1d22'); lg.addColorStop(.45,'#0b0b0e'); lg.addColorStop(.62,'#2a2b31'); lg.addColorStop(1,'#08080a');
    g.fillStyle=lg; g.fillRect(0,0,W,H);
    // okná: predné, zadné (dvere „coach“) a malé za C-stĺpikom; chrómový rám okolo celého pásu
    const band=[[1.08,1.16],[.40,1.58],[-1.26,1.60],[-1.82,1.20]];
    poly(band,'#c9ccd1');
    const glass=P=>{ const gr=g.createLinearGradient(0,Y(1.58),0,Y(1.16)); gr.addColorStop(0,'#3a4550'); gr.addColorStop(1,'#10151a'); poly(P,gr); };
    glass([[.98,1.19],[.44,1.55],[.08,1.55],[.08,1.19]]);
    glass([[-.02,1.19],[-.02,1.55],[-1.0,1.56],[-1.0,1.19]]);
    glass([[-1.08,1.19],[-1.08,1.56],[-1.22,1.56],[-1.70,1.21]]);
    // chrómová lišta pod oknami a pri prahoch
    g.fillStyle='#d4d7dc'; g.fillRect(X(-2.6),Y(1.135),X(2.6)-X(-2.6),3); g.fillRect(X(-1.2),Y(.47),X(1.4)-X(-1.2),3);
    // škáry dverí: predné od A-stĺpika, zadné (otvárajú sa proti smeru) – spoločný B-stĺpik
    g.strokeStyle='rgba(0,0,0,.6)'; g.lineWidth=2;
    for(const x of [1.12,.04,-1.06]){ g.beginPath(); g.moveTo(X(x),Y(1.15)); g.lineTo(X(x),Y(.46)); g.stroke(); }
    g.fillStyle='#c9ccd1'; for(const x of [.14,-.9]) g.fillRect(X(x),Y(1.02),.16/5.8*W,4);   // kľučky
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  t.repeat.set(1/5.8,1/1.7); t.offset.set(2.9/5.8,0);
  return t;
}
// disk kolesa: lesklý strieborný s jemnými lúčmi, v strede tmavý kruh s RR (stredové veko sa neotáča – detail stačí nakresliť)
function phantomRimTex(){
  const cv=texCanvas(128,128,g=>{ g.fillStyle='#111'; g.fillRect(0,0,128,128);
    const gr=g.createRadialGradient(64,64,10,64,64,60); gr.addColorStop(0,'#f2f3f5'); gr.addColorStop(1,'#9aa0a8'); g.fillStyle=gr; g.beginPath(); g.arc(64,64,58,0,Math.PI*2); g.fill();
    g.strokeStyle='rgba(40,44,50,.55)'; g.lineWidth=3; for(let k=0;k<14;k++){ const a=k/14*Math.PI*2; g.beginPath(); g.moveTo(64+Math.cos(a)*18,64+Math.sin(a)*18); g.lineTo(64+Math.cos(a)*55,64+Math.sin(a)*55); g.stroke(); }
    g.fillStyle='#1a1a1e'; g.beginPath(); g.arc(64,64,14,0,Math.PI*2); g.fill();
    g.fillStyle='#d8dadf'; g.font='bold 11px serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('RR',64,65); });
  return new THREE.CanvasTexture(cv);
}
function buildPhantomModel(){
  const g=new THREE.Group(), body=new THREE.Group(); g.add(body);
  const paint=new THREE.MeshPhongMaterial({ color:0x0c0c0f, specular:0x9a9aa8, shininess:95 });
  const side=new THREE.MeshPhongMaterial({ map:phantomSideTex(), specular:0x9a9aa8, shininess:95 });
  const chrome=new THREE.MeshPhongMaterial({ color:0xd2d6dc, specular:0xffffff, shininess:130 });
  const black=new THREE.MeshLambertMaterial({ color:0x111214 });
  const glassM=new THREE.MeshPhongMaterial({ color:0x18222a, specular:0xaab4bc, shininess:120 }); glassM.name='glass';
  const head=new THREE.MeshPhongMaterial({ color:0xf4f8fb, specular:0xffffff, shininess:120, emissive:0xfff8ea, emissiveIntensity:0 });
  const tail=new THREE.MeshPhongMaterial({ color:0xa8101a, specular:0xff9a9a, shininess:90, emissive:0xff1010, emissiveIntensity:.12 });
  const box=(w,h,d,mat,x,y,z,par)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); (par||body).add(m); return m; };
  // karoséria: profil vytiahnutý na šírku so zaoblenými hranami
  const geo=new THREE.ExtrudeGeometry(phantomProfile(), { depth:PHANTOM_W-.16, bevelEnabled:true, bevelThickness:.08, bevelSize:.06, bevelSegments:3, curveSegments:5 });
  geo.rotateY(-Math.PI/2); geo.translate((PHANTOM_W-.16)/2,0,0);
  body.add(new THREE.Mesh(geo,[side,paint]));
  // čelné a zadné sklo
  { const a={y:1.13,z:1.12}, b={y:1.62,z:.38}, len=Math.hypot(b.y-a.y,b.z-a.z);
    const ws=new THREE.Mesh(new THREE.PlaneGeometry(1.68,len-.04),glassM); ws.position.set(0,(a.y+b.y)/2+.02,(a.z+b.z)/2+.02); ws.rotation.x=-Math.atan2(a.z-b.z,b.y-a.y); body.add(ws); }
  { const a={y:1.20,z:-1.92}, b={y:1.64,z:-1.30}, len=Math.hypot(b.y-a.y,b.z-a.z);
    const rw=new THREE.Mesh(new THREE.PlaneGeometry(1.5,len-.06),glassM); rw.position.set(0,(a.y+b.y)/2+.02,(a.z+b.z)/2-.02); rw.rotation.x=Math.PI+Math.atan2(b.z-a.z,b.y-a.y); body.add(rw); }
  // maska „Pantheon“: vysoký chrómový rám so zvislými lamelami, nad ňou soška Spirit of Ecstasy
  box(.78,.5,.05,chrome,0,.78,2.93); box(.66,.4,.03,black,0,.78,2.955);
  for(let k=-6;k<=6;k++) box(.025,.38,.04,chrome,k*.05,.78,2.965);
  box(.8,.04,.12,chrome,0,1.05,2.9);
  { const s=new THREE.Group(); s.position.set(0,1.07,2.88); body.add(s);
    box(.025,.11,.025,chrome,0,.055,0,s); box(.12,.035,.015,chrome,0,.1,-.03,s).rotation.x=-.5;   // stojaca postavička s krídlami
    box(.05,.02,.06,chrome,0,.0,.0,s); }
  // svetlomety: úzke vodorovné pásy LED nad smerovkami, denné svietenie
  for(const s of [-1,1]){ box(.42,.1,.05,black,s*.72,.92,2.9); const hl=box(.38,.07,.03,head,s*.72,.93,2.93); hl.userData.head=true;
    box(.36,.02,.03,chrome,s*.72,.87,2.92);
    box(.08,.32,.05,tail,s*.9,.98,-2.88);                                       // zvislé koncové svetlá
    box(.06,.14,.22,paint,s*1.05,1.18,1.0);                                     // spätné zrkadlá
    box(.14,.04,.04,paint,s*.98,1.15,1.06); }
  // nárazníky, spodok, chrómové pásy vzadu, výfuky
  box(1.98,.2,.14,paint,0,.46,2.86); box(1.6,.06,.1,chrome,0,.56,2.92);
  box(1.98,.22,.14,paint,0,.48,-2.86); box(1.4,.04,.06,chrome,0,.86,-2.92);
  box(1.7,.24,5.2,black,0,.30,0);
  for(const s of [-1,1]){ const ex=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.12,12),chrome); ex.rotation.x=Math.PI/2; ex.position.set(s*.5,.3,-2.9); body.add(ex); }
  // kolesá 22": uzol natáčania (y) → otáčanie (x)
  const tireM=new THREE.MeshLambertMaterial({ color:0x18191b }), rimM=new THREE.MeshPhongMaterial({ map:phantomRimTex(), specular:0xffffff, shininess:90 });
  const wheels=[], steer=[];
  for(const z of PHANTOM_AX) for(const s of [-1,1]){
    const node=new THREE.Group(), spin=new THREE.Group(); node.position.set(s*.86,PHANTOM_WR,z); node.add(spin); g.add(node);
    const t=new THREE.Mesh(new THREE.CylinderGeometry(PHANTOM_WR,PHANTOM_WR,.28,24),[tireM, s<0? rimM : tireM, s>0? rimM : tireM]); t.rotation.z=Math.PI/2; spin.add(t);
    wheels.push(spin); if(z>0) steer.push(node); }
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  // bočné okná sú namaľované (phantomSideTex) – pri náraze ich nahradia skryté tabule skla
  const win=[[[.98,1.19],[.44,1.55],[.08,1.55],[.08,1.19]],[[-.02,1.19],[-.02,1.55],[-1.0,1.56],[-1.0,1.19]],[[-1.08,1.19],[-1.08,1.56],[-1.22,1.56],[-1.70,1.21]]];
  for(const s of [-1,1]) dmgPane(body,dmgPaneGeo(win.map(q=>q.map(([z,y])=>[s*(PHANTOM_W/2+.012),y,z]))),0x18222a);
  dmgMark(g,'s',false,wheels);
  return { g, wheels, steer, paint, tail, head, wr:PHANTOM_WR, hl:PHANTOM_L/2+.06, hw:1.03 };
}

// náraz hráča do Phantomu: hneď naháňačka s 5 hliadkami (výnimka z bežného limitu 3) a vrtuľník
function phantomHit(){
  if(typeof JET!=='undefined' && JET.on) return;
  if(state!=='drive' || arrestBusy) return;
  const P=POLICE;
  if(P.on && (P.phantom || P.caught)) return;   // caught: naháňačka z misie s vlastným koncom sa neprepíše
  if(P.on) stopPolice();
  startPolice({ phantom:true });
}
// po zatknutí za Phantom: hráč sa preberie pred nemocnicou (najväčšia budova nemocnice v meste – poliklinika, na ceste pri nej)
function phantomHospitalRelease(){
  hits=0; POLICE.next=5; document.getElementById('hits').textContent='0'; document.getElementById('hitsT').textContent='0';
  let H=null; for(const b of WORLD.buildings){ if(b.kind!=='hospital' || !inCity(b.cx,b.cz)) continue; if(!H || (b.poli && !H.poli) || (b.poli===H.poli && b.area>H.area)) H=b; }
  const ref=H? { x:H.cx, z:H.cz } : project(48.2165,18.6125);
  let best=null, bd=1e9;
  for(const r of WORLD.roads){ if((RANK[r.hw]??9)>7 || r.bridge || r.deckH) continue;
    for(let i=1;i<r.pts.length;i++){ const A=r.pts[i-1], B=r.pts[i], q=segClosest(ref.x,ref.z,A.x,A.z,B.x,B.z); if(q.d<bd){ bd=q.d; best={ x:q.x, z:q.z, h:Math.atan2(B.z-A.z,B.x-A.x) }; } } }
  if(!best) best={ x:ref.x, z:ref.z, h:0 };
  placeCar(best.x, best.z, best.h); car.y=surfaceH(car.x,car.z,groundH(car.x,car.z)).h;
  look.yaw=0; look.pitch=0;
}
