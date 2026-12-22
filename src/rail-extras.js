'use strict';
// Levice 3D – železnica na celej mape: závory na priecestiach a trakčné vedenie elektrifikovaných tratí
// (vedenie v staničnom obvode Levíc a na trati na Šurany kreslí buildCatenary v trains.js; tu zvyšok podľa OSM electrified)

/* ---------------- závory (podľa fotky: sivý mechanizmus, zdvihnuté bielo-červené rameno s odrazkami,
   návestidlo s 2 červenými a 1 bielym svetlom, výstražný kríž, tabuľka POZOR VLAK) ---------------- */
// priesečníky koľají s cestami zoskupené do priecestí (raz; potrebujú ich závory aj vyvýšenie cesty v rail-humps.js)
let _crossGroups=null;
function crossingGroups(){
  if(_crossGroups) return _crossGroups;
  const W=WORLD, found=[];
  for(const r of W.rails){ if(r.bridge || r.deckH) continue;
    for(let i=1;i<r.pts.length;i++){ const A=r.pts[i-1], B=r.pts[i], L=Math.hypot(B.x-A.x,B.z-A.z); if(L<1e-6) continue;
      const cand=new Set(); for(let t=0;t<=L;t+=15) for(const sg of W.roadGrid.query(A.x+(B.x-A.x)*t/L, A.z+(B.z-A.z)*t/L, [])) cand.add(sg);
      for(const sg of cand){ const rd=sg.road; if(!rd || rd.bridge || rd.deckH || rd.ramp || rd.hw==='track') continue;
        const d=(B.x-A.x)*(sg.bz-sg.az)-(B.z-A.z)*(sg.bx-sg.ax); if(Math.abs(d)<1e-9) continue;
        const t=((sg.ax-A.x)*(sg.bz-sg.az)-(sg.az-A.z)*(sg.bx-sg.ax))/d, u=((sg.ax-A.x)*(B.z-A.z)-(sg.az-A.z)*(B.x-A.x))/d;
        if(t<0||t>1||u<0||u>1) continue;
        const sl=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1, sin=Math.abs(((B.x-A.x)*(sg.bz-sg.az)-(B.z-A.z)*(sg.bx-sg.ax))/(L*sl));
        found.push({ x:A.x+(B.x-A.x)*t, z:A.z+(B.z-A.z)*t, sg, sin, rail:r, ri:i-1 }); } } }
  // priecestie = zhluk priesečníkov na tej istej ceste (viac koľají vedľa seba)
  const groups=[];
  for(const f of found){ let g=groups.find(G=>G.road===f.sg.road && Math.hypot(G.x-f.x,G.z-f.z)<30);
    if(!g){ g={ road:f.sg.road, sg:f.sg, x:f.x, z:f.z, pts:[], sin:1 }; groups.push(g); } g.pts.push(f); g.sin=Math.min(g.sin,Math.max(.25,f.sin)); }
  return _crossGroups=groups;
}
function buildCrossingBarriers(){
  const W=WORLD, groups=crossingGroups();
  const items=[];
  groups.forEach((G,gi)=>{ G.ddd=0; const sg=G.sg, L=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1, ux=(sg.bx-sg.ax)/L, uz=(sg.bz-sg.az)/L, rx=-uz, rz=ux;
    const ts=G.pts.map(p=>(p.x-G.x)*ux+(p.z-G.z)*uz), t0=Math.min(...ts), t1=Math.max(...ts), dd=Math.min(9, 2.6+1.5/G.sin), off=sg.hw+1.1;
    G.t0=t0-dd; G.t1=t1+dd; G.ux=ux; G.uz=uz;
    items.push({ x:G.x+ux*(t0-dd)+rx*off, z:G.z+uz*(t0-dd)+rz*off, fx:-ux, fz:-uz, g:gi });     // pre autá idúce v smere +u (vpravo)
    items.push({ x:G.x+ux*(t1+dd)-rx*off, z:G.z+uz*(t1+dd)-rz*off, fx:ux, fz:uz, g:gi }); });   // opačný smer
  if(!items.length) return;
  // textúry
  const boomTex=new THREE.CanvasTexture(texCanvas(32,512,g=>{ g.fillStyle='#f4f4f2'; g.fillRect(0,0,32,512);
    for(let k=0;k<6;k++){ const y=8+k*84; g.fillStyle='#d92b22'; g.fillRect(0,y,32,44); g.fillStyle='#b01810'; g.beginPath(); g.arc(16,y+22,6,0,Math.PI*2); g.fill(); g.fillStyle='#ff5a4a'; g.beginPath(); g.arc(15,y+21,3,0,Math.PI*2); g.fill(); } }));
  const panelTex=new THREE.CanvasTexture(texCanvas(128,256,g=>{ g.clearRect(0,0,128,256);
    g.fillStyle='#ffffff'; g.fillRect(8,4,112,72); g.strokeStyle='#222'; g.lineWidth=3; g.strokeRect(9,5,110,70);
    g.strokeStyle='#d62b20'; g.lineWidth=7; g.beginPath(); g.moveTo(20,16); g.lineTo(108,64); g.moveTo(108,16); g.lineTo(20,64); g.stroke();   // výstražný kríž
    g.fillStyle='#2a2d30'; g.fillRect(14,88,100,96);                                                                                           // návestidlo
    for(const [x,y,c] of [[38,118,'#c0251c'],[90,118,'#c0251c'],[64,158,'#e8eef8']]){ g.fillStyle='#111'; g.beginPath(); g.arc(x,y,17,0,Math.PI*2); g.fill(); g.fillStyle=c; g.beginPath(); g.arc(x,y,12,0,Math.PI*2); g.fill(); }
    g.fillStyle='#ffffff'; g.fillRect(14,196,100,30); g.strokeStyle='#d62b20'; g.lineWidth=3; g.strokeRect(15,197,98,28);
    g.fillStyle='#d62b20'; g.font='800 17px Arial'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('POZOR VLAK',64,212); }));
  const grey=new THREE.MeshLambertMaterial({ color:0xaeb4b8 }), dark=new THREE.MeshLambertMaterial({ color:0x2c2f32 });
  const parts=[   // [geometria, materiál, lokálna transformácia]   lokálne: +z = k prichádzajúcim autám, +x = od cesty
    [new THREE.CylinderGeometry(.07,.08,1.3,8), grey, new THREE.Matrix4().makeTranslation(0,.65,0)],
    [new THREE.BoxGeometry(.38,.55,.42), grey, new THREE.Matrix4().makeTranslation(0,1.1,0)],
    [new THREE.BoxGeometry(.12,6.0,.09), new THREE.MeshLambertMaterial({ map:boomTex }), crossingBoomLocal(.07)],
    [new THREE.BoxGeometry(.75,.06,.06), grey, new THREE.Matrix4().makeTranslation(.45,1.42,0)],
    [new THREE.BoxGeometry(.5,.55,.18), dark, new THREE.Matrix4().makeTranslation(.95,1.55,-.1)],
    [new THREE.PlaneGeometry(.55,1.1), new THREE.MeshLambertMaterial({ map:panelTex, transparent:true, alphaTest:.1, side:THREE.DoubleSide }), new THREE.Matrix4().makeTranslation(.95,1.6,.0)] ];
  const q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), one=new THREE.Vector3(1,1,1), m=new THREE.Matrix4();
  for(const it of items){ q.setFromAxisAngle(up,Math.atan2(it.fx,it.fz)); it.base=new THREE.Matrix4().compose(new THREE.Vector3(it.x,xcH(it.x,it.z),it.z),q,one); }
  const IMs=[];
  for(const [geo,mat,loc] of parts){
    const IM=new THREE.InstancedMesh(geo,mat,items.length); IM.castShadow=true;
    items.forEach((it,i)=>{ m.multiplyMatrices(it.base,loc); IM.setMatrixAt(i,m); });
    IM.instanceMatrix.needsUpdate=true; IM.frustumCulled=false; scene.add(IM); IMs.push(IM); }
  // výstražné svetlá (2 na závoru, striedavo blikajú) – vypnuté = mierka 0
  const lamp=new THREE.InstancedMesh(new THREE.CircleGeometry(.06,12), (()=>{ const m=new THREE.MeshBasicMaterial({ color:0xff2a1a }); m.userData.glow=true; return m; })(), items.length*2);
  const Z0=new THREE.Matrix4().makeScale(0,0,0); for(let i=0;i<items.length*2;i++) lamp.setMatrixAt(i,Z0);
  lamp.frustumCulled=false; scene.add(lamp);
  CROSSINGS.items=items; CROSSINGS.boom=IMs[2]; CROSSINGS.lamp=lamp;
  CROSSINGS.groups=groups.map((G,gi)=>({ x:G.x, z:G.z, road:G.road, t0:G.t0, t1:G.t1, ux:G.ux, uz:G.uz, items:items.map((it,i)=>it.g===gi? i : -1).filter(i=>i>=0), a:.07, closed:false, t:0, prevD:1e9, blink:false, upT:9 }));
  // kolízie (stĺpik)
  for(const it of items){ const pb={ pts:[0,1,2,3].map(k=>({ x:it.x+Math.cos(k*Math.PI/2)*.3, z:it.z+Math.sin(k*Math.PI/2)*.3 })), cx:it.x, cz:it.z, area:.3, levels:0, type:'barrier', noRender:true, id:'zav'+Math.round(it.x)+'_'+Math.round(it.z), rad:2 };
    W.buildings.push(pb); W.bldGrid.add(it.x,it.z,pb); }
  console.log('Závory: '+groups.length+' priecestí, '+items.length+' závor');
}

// rameno závory: otočné na vrchu mechanizmu, a = uhol od zvislice (0,07 hore, π/2 dole cez cestu – cesta je v lokálnom −x)
function crossingBoomLocal(a){ return new THREE.Matrix4().makeTranslation(-.16,1.25,0).multiply(new THREE.Matrix4().makeRotationZ(a)).multiply(new THREE.Matrix4().makeTranslation(0,3.0,0)); }
const CROSSINGS={ groups:[], items:[], boom:null, lamp:null, t:0 };
// zvonček priecestia: slučka nahrávky (LEVICE_SFX_CROSSING) s plynulou hlasitosťou; vol 0 = stíšiť a zastaviť
const XBELL={ buf:null, src:null, gain:null, loading:false };
function crossingBell(vol){
  if(!audio.ctx || audio.muted){ vol=0; }
  const X=XBELL, c=audio.ctx; if(!c) return;
  if(vol>0 && !X.buf && !X.loading && window.LEVICE_SFX_CROSSING){ X.loading=true;
    const bin=atob(LEVICE_SFX_CROSSING.b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
    c.decodeAudioData(u.buffer).then(b=>{ X.buf=b; }).catch(()=>{}); }
  if(vol>0 && X.buf && !X.src){ X.gain=c.createGain(); X.gain.gain.value=0; X.gain.connect(audio.master);
    X.src=c.createBufferSource(); X.src.buffer=X.buf; X.src.loop=true; X.src.connect(X.gain); X.src.start(); }
  if(X.src){ X.gain.gain.setTargetAtTime(vol, c.currentTime, vol>0? .05 : .15);
    if(vol===0){ X.idle=(X.idle||0)+1; if(X.idle>90){ X.src.stop(); X.src.disconnect(); X.gain.disconnect(); X.src=null; X.idle=0; } } else X.idle=0; }
}
// závory podľa vlakov: blíži sa vlak (do 260 m a približuje sa, alebo je na priecestí) → svetlá blikajú, po 3 s sa ramená sklopia;
// keď vlak prejde → ramená sa zdvihnú, svetlá zhasnú
// priecestia na trase vlaku: poloha s pozdĺž trasy (body trasy C sú po 2 m), počíta sa raz pre každú trasu
function railCrossingsOnRoute(R){
  if(R.xings) return R.xings;
  R.xings=[];
  for(const G of CROSSINGS.groups){ let best=1e9, bi=-1;
    for(let i=0;i<R.C.length;i++){ const p=R.C[i], d=(p.x-G.x)**2+(p.z-G.z)**2; if(d<best){ best=d; bi=i; } }
    if(best<12*12) R.xings.push({ G, s:bi*2 }); }
  return R.xings;
}
function updateCrossings(dt){
  const C=CROSSINGS; if(!C.groups.length) return;
  C.acc=(C.acc||0)+dt; if(C.acc<.045 && dt>0) return; dt=C.acc; C.acc=0;   // závory sa hýbu pomaly – stačí ~20× za sekundu
  C.t+=dt; const cars=[];
  for(const T of TRAINS.moving) for(const c of T.cars) if(c.cx!==undefined && c.mesh.visible) cars.push(c);
  const m=new THREE.Matrix4(), Z0=new THREE.Matrix4().makeScale(0,0,0), on=(C.t%1)<.5;
  let boomDirty=false, lampDirty=false;
  // vlak stojaci v zastávke pred priecestím: závory ostanú dole, kým neodíde (priecestie do 300 m pred čelom)
  const hold=new Set();
  for(const T of TRAINS.moving){ if(T.state!=='wait') continue;
    const xs=railCrossingsOnRoute(T.R); for(const x of xs) if(x.s>T.s-T.len-5 && x.s<T.s+300) hold.add(x.G); }
  for(const G of C.groups){
    let d=1e9; for(const c of cars){ const e=Math.hypot(c.cx-G.x,c.cz-G.z)-c.L/2; if(e<d) d=e; }
    const want= d<20 || (d<260 && d<G.prevD-.05) || hold.has(G);
    G.prevD=d;
    if(want){ G.closed=true; G.t=0; } else if(G.closed){ G.t+=dt; if(G.t>2) G.closed=false; }
    // svetlá blikajú, kým je priecestie zatvorené alebo sa rameno ešte nezdvihlo
    const blink=G.closed || G.a>.08;
    if(blink!==G.blink || blink){ G.blink=blink; lampDirty=true; }
    if(G.closed){ G.wait=(G.wait||0)+dt; } else G.wait=0;
    // čas od úplného zdvihnutia závor (autobusy vyrazia až chvíľu po ňom)
    G.upT= !G.closed && G.a<.0705? (G.upT||0)+dt : 0;
    const target= G.closed && G.wait>3? Math.PI/2 : .07, sp=dt*Math.PI/2/4;   // sklopenie/zdvihnutie ~4 s
    if(Math.abs(G.a-target)>1e-4){ G.a+= Math.max(-sp,Math.min(sp,target-G.a)); boomDirty=true;
      for(const i of G.items){ m.multiplyMatrices(C.items[i].base,crossingBoomLocal(G.a)); C.boom.setMatrixAt(i,m); } }
    if(lampDirty) for(const i of G.items) for(let k=0;k<2;k++){
      if(!G.blink || (k===0)!==on){ C.lamp.setMatrixAt(2*i+k,Z0); continue; }
      m.multiplyMatrices(C.items[i].base,new THREE.Matrix4().makeTranslation(k? 1.062 : .838,1.643,.012)); C.lamp.setMatrixAt(2*i+k,m); }
  }
  // zvonček (nahrávka z Hronských Kľačian) len kým idú závory dole – pri najbližšom takom priecestí do 260 m, hlasitosť podľa vzdialenosti
  let nd=1e9; for(const G of C.groups) if(G.closed && G.wait>3 && G.a<Math.PI/2-.01){ const d=Math.hypot(G.x-car.x,G.z-car.z); if(d<nd) nd=d; }
  crossingBell(nd<260 && state!=='paused'? Math.min(.9, 9/(8+nd)) : 0);
  if(boomDirty) C.boom.instanceMatrix.needsUpdate=true;
  if(lampDirty) C.lamp.instanceMatrix.needsUpdate=true;
}

/* ---------------- trakčné vedenie mimo staničného obvodu Levíc (podľa fotky: betónový stožiar, konzola
   so šikmou vzperou a vodorovným ramenom, nosné lano a trolejový drôt so závesmi) ---------------- */
function buildRailCatenary(){
  const W=WORLD, covered=TRAINS.catCovered||(()=>false), masts=[], wires=[];
  const railY=(r,x,z)=>(r.deckH? deckAtRoad(r,x,z) : xcH(x,z))+ROAD_Y+.08;
  const otherRail=(r,x,z,d)=>{ for(const o of W.rails){ if(o===r) continue; for(let i=1;i<o.pts.length;i++){ const a=o.pts[i-1], b=o.pts[i];
      if(Math.max(a.x,b.x)<x-d-50 || Math.min(a.x,b.x)>x+d+50 || Math.max(a.z,b.z)<z-d-50 || Math.min(a.z,b.z)>z+d+50) continue;
      if(pointSegDist(x,z,a.x,a.z,b.x,b.z)<d) return true; } } return false; };
  for(const r of W.rails){ if(!r.elec) continue;
    // drôty: po úsekoch ~8 m, len kde vedenie ešte nie je
    walkPolyline(r.pts, 8, 0, (x,z,dx,dz)=>{ const x2=x+dx*8, z2=z+dz*8; if(covered({x,z}) && covered({x:x2,z:z2})) return;
      const y1=railY(r,x,z), y2=railY(r,x2,z2); wires.push(x,y1+5.6,z, x2,y2+5.6,z2, x,y1+6.9,z, x2,y2+6.9,z2, x2,y2+5.6,z2, x2,y2+6.9,z2); });
    // stožiare po ~60 m na strane bez susednej koľaje
    // a mimo ciest (catPlace v trains.js – pri priecestí sa stožiar posunie pozdĺž koľaje)
    const W4=[]; walkPolyline(r.pts, 4, 1, (x,z,dx,dz)=>W4.push([x,z,dx,dz]));
    for(let k=6;k<W4.length;k+=15){ if(covered({ x:W4[k][0], z:W4[k][1] })) continue;
      const M=catPlace(d=>{ const w=W4[k+d/4]; if(!w || covered({ x:w[0], z:w[1] })) return null; const [x,z,dx,dz]=w; let b=null;
        for(const sd of [1,-1]){ const nx=-dz*sd, nz=dx*sd, mx=x+nx*3.3, mz=z+nz*3.3, gap=catRoadGap(mx,mz); if(b && (b.gap>=CAT_CLEAR || gap<=b.gap) || otherRail(r,mx,mz,2.4)) continue;
          b={ gap, x:mx, z:mz, y:groundH(mx,mz), ry:railY(r,x,z), tx:-nx, tz:-nz }; }
        return b; });
      if(M) masts.push(M); }
  }
  if(wires.length){ const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute(wires,3));
    scene.add(new THREE.LineSegments(wg,catenaryWireMat())); }
  if(!masts.length) return;
  const conc=new THREE.MeshLambertMaterial({ color:0x9fa29e }), steel=new THREE.MeshLambertMaterial({ color:0x8a8f93 }), ins=new THREE.MeshLambertMaterial({ color:0x3a2f2a });
  const parts=[   // lokálne: +x = smer ku koľaji
    [new THREE.CylinderGeometry(.13,.2,9.2,8), conc, (h)=>new THREE.Matrix4().makeTranslation(0,4.6,0)],
    [new THREE.BoxGeometry(3.6,.07,.07), steel, (h)=>new THREE.Matrix4().makeTranslation(1.8,h+6.95,0)],                                     // vodorovné rameno (nosné lano)
    [new THREE.BoxGeometry(3.9,.07,.07), steel, (h)=>new THREE.Matrix4().makeTranslation(1.75,h+6.25,0).multiply(new THREE.Matrix4().makeRotationZ(.3))],   // šikmá vzpera
    [new THREE.BoxGeometry(1.4,.05,.05), steel, (h)=>new THREE.Matrix4().makeTranslation(2.75,h+5.7,0)],                                     // ramienko troleja
    [new THREE.BoxGeometry(.28,.1,.1), ins, (h)=>new THREE.Matrix4().makeTranslation(.25,h+6.95,0)],                                         // izolátory
    [new THREE.BoxGeometry(.28,.1,.1), ins, (h)=>new THREE.Matrix4().makeTranslation(.25,h+5.75,0).multiply(new THREE.Matrix4().makeRotationZ(.3))] ];
  const base=new THREE.Matrix4(), q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), one=new THREE.Vector3(1,1,1), m=new THREE.Matrix4();
  // po bunkách 600 m: každá bunka má vlastnú geometriu s guľou celej bunky, takže ju Three oreže mimo záberu a tieňov (detailCull za hmlou);
  // jedna kópia na celú trať sa kreslila vždy, aj do tieňov
  const CELL=600, cells=new Map();
  for(const M of masts){ const k=Math.floor(M.x/CELL)+','+Math.floor(M.z/CELL); let a=cells.get(k); if(!a) cells.set(k,a=[]); a.push(M); }
  for(const [geo,mat,locF] of parts) for(const list of cells.values()){
    const B=new THREE.Box3(); for(const M of list) B.expandByPoint(new THREE.Vector3(M.x,M.y+5,M.z));
    const g=geo.clone(); g.boundingSphere=B.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius+=6;   // Three oreže InstancedMesh podľa gule geometrie
    const IM=new THREE.InstancedMesh(g,mat,list.length); IM.castShadow=true; IM.frustumCulled=true; IM.userData.cullBS=g.boundingSphere;   // guľa už vo svete: orezanie záberom aj tieňmi (Three r128 ho InstancedMesh vypína) a za hmlou (detailCull)
    list.forEach((M,i)=>{ q.setFromAxisAngle(up,Math.atan2(-M.tz,M.tx)); base.compose(new THREE.Vector3(M.x,M.y,M.z),q,one); m.multiplyMatrices(base,locF(M.ry-M.y)); IM.setMatrixAt(i,m); });
    IM.instanceMatrix.needsUpdate=true; scene.add(IM); }
  for(const M of masts){ const pb={ pts:[0,1,2,3].map(k=>({ x:M.x+Math.cos(k*Math.PI/2)*.25, z:M.z+Math.sin(k*Math.PI/2)*.25 })), cx:M.x, cz:M.z, area:.2, levels:0, type:'mast', noRender:true, id:'tr'+Math.round(M.x)+'_'+Math.round(M.z), rad:2 };
    W.buildings.push(pb); W.bldGrid.add(M.x,M.z,pb); }
  console.log('Trakčné vedenie: '+masts.length+' stožiarov, '+Math.round(wires.length/18*8/1000)+' km drôtov');
}
