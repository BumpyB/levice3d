'use strict';
// Levice 3D – úkryty pred políciou: garáže s bránou
/* Brána sa otvorí, keď k nej hráč príde (vozidlom aj pešo), a keď je celý dnu, zavrie sa za ním. Za zavretou bránou ho hliadky ani vrtuľník
   nevidia: po SAFE_HIDE.NEED sekundách sa naháňačka skončí a vozidlo je opravené. Von sa ide jednoducho – hráč sa pohne a brána sa otvorí.
   Garáže stoja na koncoch slepých obslužných ciest za domami, aby sa do nich dalo vojsť rovno. Sú vymyslené, v skutočnosti tam nestoja. */
const SAFE_SPOTS=[                                             // [x, z] stred brány, h = smer dnu
  [15.8,701,-.615], [-452.6,334.9,2.622], [444.2,519.4,-2.169], [616.7,-374.8,-.993], [294.8,-488.8,.806], [63.5,115.7,.897],
  [1861.2,-144.9,-2.471], [1411,233.4,2.825], [961,150.6,.966], [-820,534.4,1.141], [-5878.3,2005.2,2.998], [-5462.8,-8751.4,-1.311],
  [698.76,-467.81,-2.4276,{ D:8.4, srv:true }] ];      // autoservis na Kasárenskej (dvor a priečelie stavia story-places.js)
const SFG={ W:6.4, D:9.8, H:4.2, gw:4.6, gh:3.65, t:.28, n:7, back:.95, ramp:2.4 };      // šírka, hĺbka, výška stien, brána š × v, hrúbka steny, diely brány, hĺbka ponku, nájazd
const SAFE_MARKERS=[], SAFE_HIDE={ NEED:2, g:null, t:0, mv:false, cam:null, blob:null, snd:null, msgT:0 };

/* ---------- model ---------- */
// kvádre s farbou vo vrcholoch do jednej geometrie; lit = zapečené tiene stien (vnútrajšok svieti aj v noci)
function safeGeo(L, lit){
  const P=[], N=[], C=[], c=new THREE.Color(), SH=[.93,.8,1.02,.6,.88,.86];
  for(const [w,h,d,col,x,y,z,o] of L){ let g=o&&o.cyl? new THREE.CylinderGeometry(w,w,h,14) : new THREE.BoxGeometry(w,h,d); if(o&&o.rz) g.rotateZ(o.rz); if(o&&o.rx) g.rotateX(o.rx); g.translate(x,y,z); g=g.toNonIndexed(); const p=g.attributes.position, n=g.attributes.normal;
    for(let i=0;i<p.count;i++){ const nx=n.getX(i), ny=n.getY(i), nz=n.getZ(i), k=!lit? 1 : (o&&o.k||1)*(Math.abs(ny)>.7? SH[ny>0? 2 : 3] : Math.abs(nx)>.7? SH[nx>0? 0 : 1] : SH[nz>0? 4 : 5]); c.setHex(col); P.push(p.getX(i),p.getY(i),p.getZ(i)); N.push(nx,ny,nz); C.push(c.r*k,c.g*k,c.b*k); } }
  const G=new THREE.BufferGeometry(); for(const [k,a] of [['position',P],['normal',N],['color',C]]) G.setAttribute(k,new THREE.Float32BufferAttribute(a,3)); G.computeBoundingSphere(); G.userData.shared=true; return G;
}
function safeModel(D, srv){
  const { W,H,gw,gh,t }=SFG, w2=W/2, pw=(W-gw)/2, pl=srv? 0xe4e2da : 0xcfc5b2, ba=srv? 0x2f5f9e : 0x77736c, rf=0x474b51, fr=0x2c3036, o=[], i=[];
  // zvonku: omietka, sokel, strecha s oplechovaním, rám brány
  for(const s of [-1,1]){ o.push([D,H+.6,t,pl,D/2,H/2-.3,s*(w2-t/2)],[D+.05,.45,.05,ba,D/2,.1,s*(w2+.005)],[t,H+.6,pw,pl,t/2,H/2-.3,s*(gw/2+pw/2)],[.05,.45,pw,ba,-.005,.1,s*(gw/2+pw/2)],[.1,gh+.1,.12,fr,.0,gh/2,s*(gw/2+.02)]); }
  o.push([t,H+.6,W-2*t,pl,D-t/2,H/2-.3,0],[.05,.45,W+.05,ba,D+.005,.1,0],[t,H-gh,gw,pl,t/2,(H+gh)/2,0],[.1,.12,gw+.2,fr,0,gh+.05,0],[D+.7,.2,W+.6,rf,D/2,H+.1,0],[D+.8,.1,.1,0x33363b,D/2,H+.23,w2+.28],[D+.8,.1,.1,0x33363b,D/2,H+.23,-w2-.28],[.1,.1,W+.66,0x33363b,-.34,H+.23,0]);
  o.push([.07,H,.07,0x8d9094,D+.05,H/2,w2-.5],[.16,.3,.3,0x3a3e44,-.1,gh+.36,-1.5]);      // odkvapová rúra, držiak lampy
  // vnútri: podlaha, obklad stien, strop, ponk s náradím, police, pneumatiky, kanister, žiarivky
  const wa=0xe9e3d5, gy=0x9a9892, wo=0xa9773f, dk=0x3b3f45, e=.012, f1=D-t-e;
  i.push([D-t,.2,W-2*t,gy,(D-t)/2+.0,-.1,0,{ k:.78 }],[D-2*t,.03,W-2*t,wa,D/2,H-.02,0,{ k:1.35 }],[.02,H,W-2*t,wa,f1,H/2,0]);
  for(const s of [-1,1]) i.push([D-2*t,H,.02,wa,D/2,H/2,s*(w2-t-e)],[D-2*t,.5,.025,0x7e8a92,D/2,.25,s*(w2-t-e-.004)],[.02,H,pw-t,wa,t+e,H/2,s*(gw/2+(pw-t)/2)],[.07,gh+.3,.07,dk,t+.09,gh/2,s*(gw/2+.09)],[3.3,.06,.06,dk,1.95,gh+.28,s*(gw/2+.09)]);
  i.push([.02,H-gh,gw,wa,t+e,(H+gh)/2,0]);
  const x=D-t; i.push([.62,.07,3.3,wo,x-.33,.92,-.75],[.52,.86,.75,0x4d6b86,x-.3,.45,-2.0],[.52,.86,.75,0x4d6b86,x-.3,.45,.5]); for(let q=0;q<3;q++) i.push([.02,.02,.4,0xd8dade,x-.57,.25+q*.26,-2.0],[.02,.02,.4,0xd8dade,x-.57,.25+q*.26,.5]);
  i.push([.03,1.0,2.9,0x6f5a41,x-.03,1.75,-.75],[.16,.16,.22,0x3f6db0,x-.42,1.04,-1.9],[.3,.22,.44,0xb3261e,x-.32,1.07,.35],[.2,.05,.06,0x9da2a8,x-.32,1.2,.35]);      // doska na náradie, zverák, kufrík
  [[-1.95,.42,.05],[-1.7,.5,.045],[-1.45,.36,.06],[-1.2,.55,.04],[-.95,.32,.07],[-.55,.46,.05],[-.25,.4,.05],[.1,.5,.06],[.4,.3,.09]].forEach(([s,h,b],q)=>i.push([.03,h,b,[0xc9ccd0,0xc23a2a,0x2c3036][q%3],x-.06,1.85-h*.1,s],[.035,.12,b+.03,[0xd8a52a,0x2c3036,0xc23a2a][q%3],x-.062,1.62-h*.32,s]));
  for(let q=0;q<4;q++) i.push([.42,.04,1.35,0x8b9096,x-.24,.35+q*.62,2.1]); for(const s of [1.45,2.75]) i.push([.04,2.4,.04,0x8b9096,x-.05,1.2,s],[.04,2.4,.04,0x8b9096,x-.43,1.2,s]);
  [[1.7,.37,.26,.3,0xb58a52],[2.15,.37,.32,.34,0xb58a52],[2.55,.37,.2,.2,0x2f7a4a],[1.75,.99,.24,.24,0xc23a2a],[2.05,.99,.3,.18,0xd8a52a],[2.45,.99,.24,.36,0xb58a52],[1.8,1.61,.2,.4,0x4d6b86],[2.35,1.61,.3,.3,0xe0dccf],[2.0,2.23,.26,.5,0xb58a52]].forEach(([s,y,h,b,c])=>i.push([.3,h,b,c,x-.24,y+h/2,s]));
  for(let q=0;q<4;q++) i.push([.33,.2,0,0x17191c,x-.45,.1+q*.205,-2.62,{ cyl:1, k:1.25 }],[.17,.205,0,0x8d9298,x-.45,.105+q*.205,-2.62,{ cyl:1 }]); i.push([.2,.42,.32,0xb3261e,x-.75,.21,1.12]);
  const slat=[], h=gh/SFG.n; slat.push([.06,h-.02,gw-.02,0xd5d9dc,0,0,0],[.068,.022,gw-.02,0xaeb4b9,0,h*.18,0],[.068,.022,gw-.02,0xaeb4b9,0,-h*.18,0],[.05,.02,gw-.02,0x7c8288,0,-h/2+.004,0]);
  if(srv) stpServisShell(o,i,D);
  return { out:safeGeo(o), in:safeGeo(i,true), slat:safeGeo(slat) };
}
function safeSignTex(){ return new THREE.CanvasTexture(texCanvas(256,96,(g,w,h)=>{ g.fillStyle='#17222f'; g.fillRect(0,0,w,h); g.strokeStyle='#ffd23f'; g.lineWidth=5; g.strokeRect(5,5,w-10,h-10); g.fillStyle='#ffd23f'; g.beginPath(); g.moveTo(22,50); g.lineTo(50,24); g.lineTo(78,50); g.lineTo(70,50); g.lineTo(70,74); g.lineTo(30,74); g.lineTo(30,50); g.closePath(); g.fill(); g.fillStyle='#17222f'; for(let i=0;i<3;i++) g.fillRect(38,54+i*7,24,4); g.fillStyle='#fff'; g.font='800 38px Segoe UI, Arial, sans-serif'; g.textAlign='left'; g.textBaseline='middle'; g.fillText('GARÁŽ',94,h/2+2,140); })); }

/* ---------- stavba (volá main.js pri štarte) ---------- */
function safeLocal(g,x,z){ const dx=x-g.x, dz=z-g.z; return { f:dx*g.c+dz*g.s, s:-dx*g.s+dz*g.c }; }
function safePt(g,f,s){ return { x:g.x+g.c*f-g.s*s, z:g.z+g.s*f+g.c*s }; }
function safeSolid(g,f0,f1,s0,s1,id){
  let pts=[[f0,s0],[f1,s0],[f1,s1],[f0,s1]].map(q=>safePt(g,q[0],q[1])); if(polyArea(pts)<0) pts.reverse(); const c=safePt(g,(f0+f1)/2,(s0+s1)/2);
  // nie noRender: strely a kamera pešieho hráča majú stenu cítiť; do WORLD.buildings nepatrí, dom sa z nej nestavia
  const b={ pts, cx:c.x, cz:c.z, area:(f1-f0)*(s1-s0), levels:1, hgt:SFG.H, type:'barrier', id:'ukryt'+id, rad:Math.hypot(f1-f0,s1-s0)/2+.4, yT:g.y+SFG.H }; WORLD.bldGrid.add(c.x,c.z,b); for(const p of pts) WORLD.bldGrid.add(p.x,p.z,b); return b;
}
function createSafeHouseMarkers(){
  const { W,H,gw,gh,t,n,back,ramp }=SFG, w2=W/2, MD={}, sh=m=>{ m.userData.shared=true; return m; };
  const mo=sh(new THREE.MeshLambertMaterial({ vertexColors:true })), mi=sh(new THREE.MeshBasicMaterial({ vertexColors:true })), mf=sh(new THREE.MeshLambertMaterial({ color:0x8f8e8a, side:THREE.DoubleSide })), ms=sh(new THREE.MeshBasicMaterial({ map:safeSignTex() })), ml=sh(new THREE.MeshBasicMaterial({ color:0xfff3cf })), mb=sh(new THREE.MeshBasicMaterial({ color:0xffdd44, transparent:true, opacity:.16, side:THREE.DoubleSide, depthWrite:false }));
  for(const m of [mi,ms,ml,mb]) m.userData.glow=true; const beamGeo=new THREE.CylinderGeometry(1.4,2.2,70,14,1,true), tube=new THREE.BoxGeometry(1.5,.07,.14), lampG=new THREE.BoxGeometry(.18,.12,.24), signG=new THREE.PlaneGeometry(1.5,.5);
  SAFE_SPOTS.forEach(([x,z,h,o],id)=>{
    o=o||{}; const D=o.D||SFG.D, M=MD[D]||(MD[D]=safeModel(D,o.srv)), g={ x, z, h, D, srv:!!o.srv, c:Math.cos(h), s:Math.sin(h), id, k:0, tg:0, rel:false, kd:-1 }; let y=-1e9, nm=null, nd=1e9;
    for(let f=-.4;f<=D+.2;f+=.6) for(let s=-w2;s<=w2+.01;s+=.64){ const p=safePt(g,f,s); y=Math.max(y,groundH(p.x,p.z)); } g.y=y+.08;
    for(const q of WORLD.roadSegs){ if(!q.name) continue; const c=segClosest(x,z,q.ax,q.az,q.bx,q.bz); if(c.d<nd){ nd=c.d; nm=q.name; } } g.name='Garáž – '+(nm||'dvor');
    treesClear(x-14,x+14,z-14,z+14,(a,b)=>{ const q=safeLocal(g,a,b); return q.f>-ramp-1 && q.f<D+1.2 && Math.abs(q.s)<w2+1.2; });
    g.walls=[safeSolid(g,0,D,-w2,-w2+t,id+'a'),safeSolid(g,0,D,w2-t,w2,id+'b'),safeSolid(g,D-back,D,-w2,w2,id+'c'),safeSolid(g,0,.34,-w2,-gw/2,id+'d'),safeSolid(g,0,.34,gw/2,w2,id+'e')]; g.gate=safeSolid(g,.04,.34,-gw/2,gw/2,id+'g');
    // podlaha a nájazd v jednej výške, aj keď je terén šikmý
    const P=[[-ramp,-w2],[D,-w2],[D,w2],[-ramp,w2]].map(q=>safePt(g,q[0],q[1])), X=P.map(p=>p.x), Z=P.map(p=>p.z), rs=gw/2+.3;
    SURF_PADS.push({ pts:P, y:g.y, cx:x+g.c*D/2, cz:z+g.s*D/2, x0:Math.min(...X), x1:Math.max(...X), z0:Math.min(...Z), z1:Math.max(...Z), hf:(a,b)=>{ const q=safeLocal(g,a,b); return q.f>=0? g.y : Math.abs(q.s)<rs? groundH(a,b)+(g.y-groundH(a,b))*(1+q.f/ramp) : -1e9; } });
    const G=new THREE.Group(); G.position.set(x,g.y+ROAD_Y,z); G.rotation.y=-h; G.name='garáž – úkryt'; const add=(geo,m,px,py,pz,ry)=>{ const o=new THREE.Mesh(geo,m); o.position.set(px||0,py||0,pz||0); if(ry) o.rotation.y=ry; G.add(o); return o; };
    const a=add(M.out,mo); a.castShadow=a.receiveShadow=true; add(M.in,mi); add(signG,ms,-.03,gh+.31,0,-Math.PI/2); add(lampG,ml,-.22,gh+.32,-1.5); for(const s of [-1.35,1.35]) add(tube,ml,6.3,H-.08,s);
    { const V=[], I=[], N=6; for(let i=0;i<=N;i++) for(const s of [-rs,rs]){ const f=-ramp+ramp*i/N, p=safePt(g,f,s), e=groundH(p.x,p.z)-g.y, top=e+.03+(0-e)*(i/N); V.push(f,top,s,f,Math.min(top,e)-.35,s); } for(let i=0;i<N;i++){ const a=i*4; I.push(a,a+2,a+4, a+2,a+6,a+4, a,a+4,a+1, a+1,a+4,a+5, a+2,a+3,a+6, a+3,a+7,a+6); } I.push(0,1,2,2,1,3);
      const r=new THREE.BufferGeometry(); r.setAttribute('position',new THREE.Float32BufferAttribute(V,3)); r.setIndex(I); r.computeVertexNormals(); add(r,mf).receiveShadow=true; }
    g.im=new THREE.InstancedMesh(M.slat,mo,n); g.im.frustumCulled=false; g.im.castShadow=g.im.receiveShadow=true; G.add(g.im); scene.add(G); g.G=G; g.shell=G.children.slice(); g.back=g.walls[2]; if(o.srv) stpServisYard(g); safeGatePose(g);
    g.beam=new THREE.Mesh(beamGeo,mb); g.beam.position.set(x+g.c*D/2,g.y+H+35,z+g.s*D/2); g.beam.visible=false; scene.add(g.beam); SAFE_MARKERS.push(g); });
  SAFE_HIDE.beamM=mb; const bt=new THREE.CanvasTexture(texCanvas(64,64,c=>{ const r=c.createRadialGradient(32,32,4,32,32,32); r.addColorStop(0,'rgba(0,0,0,.62)'); r.addColorStop(.55,'rgba(0,0,0,.4)'); r.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=r; c.fillRect(0,0,64,64); }));
  const bl=SAFE_HIDE.blob=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({ map:bt, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 })); bl.material.userData.glow=true; bl.rotation.order='YXZ'; bl.visible=false; scene.add(bl);      // tieň pod vozidlom (podlaha svieti sama, tieň zo slnka na nej nie je)
  console.log('Garáže – úkryty: '+SAFE_MARKERS.length);
}
// diely brány idú po koľajničkách: zvislo, oblúkom a pod strop (g.k = 0 zavretá, 1 otvorená)
const _sfM=new THREE.Matrix4(), _sfQ=new THREE.Quaternion(), _sfP=new THREE.Vector3(), _sfS=new THREE.Vector3(1,1,1), _sfZ=new THREE.Vector3(0,0,1);
function safeGatePose(g){
  if(g.kd===g.k) return; g.kd=g.k; const { gh,n }=SFG, h=gh/n, r=.26, q=r*Math.PI/2, x0=.2;
  for(let i=0;i<n;i++){ const u=(i+.5)*h+g.k*(gh+.12); let a=0, x=x0, y=u; if(u>gh){ if(u<gh+q){ a=(u-gh)/r; x=x0+r*(1-Math.cos(a)); y=gh+r*Math.sin(a); } else { a=Math.PI/2; x=x0+r+(u-gh-q); y=gh+r; } } _sfQ.setFromAxisAngle(_sfZ,-a); _sfP.set(x,y,0); g.im.setMatrixAt(i,_sfM.compose(_sfP,_sfQ,_sfS)); }
  g.im.instanceMatrix.needsUpdate=true; const open=g.k>.35; g.gate.ghost=g.gate.noRender=open;      // otvorená brána neprekáža vozidlám, strelám ani kamere
}

/* ---------- pre políciu ---------- */
// hráč je za (takmer) zavretou bránou: nezatknú ho, nestrieľajú, vrtuľník ho nevidí
function safeHidden(){ const g=SAFE_HIDE.g; return !!g && g.k<.35; }
// hliadky ani policajti do garáže nevojdú, inak by sa brána za hráčom nestihla zavrieť
function safeBlock(x,z){ for(const g of SAFE_MARKERS){ if(Math.abs(x-g.x)>13 || Math.abs(z-g.z)>13) continue; const q=safeLocal(g,x,z); if(q.f>-.5 && q.f<g.D+.2 && Math.abs(q.s)<SFG.W/2+.2) return true; } return false; }
function safeFits(g){ return FOOT.on || (CAR_HL<=(g.D-1.75)/2 && CAR_HW<=1.75 && carKey!=='truck' && carKey!=='vlak' && !(CAR.phys && CAR.phys.heli)); }

/* ---------- krok hry ---------- */
// pomoc pri vjazde: vozidlo zastaví samo pred ponkom (aj z plnej rýchlosti pri úteku) a pri bráne sa jemne vyrovná do jej stredu
function safeAssist(g, q, dt){
  const fw=car.vx*g.c+car.vz*g.s; if(fw<.5 || q.f<-6 || q.f>g.D || Math.abs(q.s)>SFG.gw/2+.6) return; const a=angWrap(car.h-g.h), k=Math.abs(a)<1.2? a : Math.abs(a)>1.94? angWrap(a+Math.PI) : 0;
  if(q.f<3 && k!==0 && !CAR.light && fw>2){ const w=Math.min(1,dt*2.6); car.h-=k*w; car.x+=g.s*q.s*w; car.z-=g.c*q.s*w; }
  const vm=Math.sqrt(48*Math.max(0,Math.min(g.D/2+.1,g.D-SFG.back-.3-CAR_HL)-q.f));      // kratšie vozidlo ostane uprostred, celé v zábere
  if(q.f>-1.5 && fw>vm){ car.vx-=g.c*(fw-vm); car.vz-=g.s*(fw-vm); if(carKey==='bmx' && BMX.s>vm) BMX.s=vm; }
}
function safeMoveKey(){ return !!(keys['KeyW']||keys['KeyS']||keys['ArrowUp']||keys['ArrowDown']||TOUCH.up||TOUCH.down||(FOOT.on && (keys['KeyA']||keys['KeyD'])) || (TOUCH.joy && TOUCH.joy.on)); }
function updateSafeHouses(dt){
  const S=SAFE_HIDE, live=state==='drive', fly=JET.on || carAloft(), chase=POLICE.on, foot=FOOT.on, HL=foot? .35 : CAR_HL, HW=foot? .35 : CAR_HW, v=foot? 3 : Math.hypot(car.vx,car.vz), now=performance.now()*.002; let inG=null;
  if(S.beamM && chase) S.beamM.opacity=.12+.07*Math.sin(now); if(S.msgT>0) S.msgT-=dt;
  for(const g of SAFE_MARKERS){
    const dx=car.x-g.x, dz=car.z-g.z, far=Math.abs(dx)+Math.abs(dz); g.G.visible=far<900; g.beam.visible=chase && live && !g.lock && far>26 && far<2500; if(far>90 && g.k===0) continue; if(far<40) safeBackWall(g);
    if(live){
      const q=safeLocal(g,car.x,car.z), a=foot? 0 : car.h-g.h, ca=Math.abs(Math.cos(a)), sa=Math.abs(Math.sin(a)), ef=ca*HL+sa*HW, on=!fly && Math.abs(car.y-g.y)<2.5, w=on && Math.abs(q.s)<SFG.W/2, door=w && q.f+ef>-.25 && q.f-ef<.45 && Math.abs(q.s)<SFG.gw/2+.6, inside=w && q.f-ef>=.45 && q.f<g.D;
      const front=on && q.f<.6 && q.f>-(13+v*.6) && Math.abs(q.s)<3.4+Math.max(0,-q.f)*.42, fit=safeFits(g);
      if(inside) inG=g; else if(!door) g.rel=false; if(w && !foot) safeAssist(g,q,dt);
      g.tg= g.lock? 0 : inside? (g.rel? 1 : 0) : door && (fit || g.k>0) || front && fit? 1 : 0;
      if(front && !fit && chase && v<7 && S.msgT<=0){ S.msgT=9; showMsg('🏠 Toto vozidlo sa do garáže nezmestí – choď dnu pešo',2600); }
    }
    if(g.k!==g.tg && state!=='paused'){ const was=g.k; g.k=g.tg>g.k? Math.min(g.tg,g.k+dt/1.05) : Math.max(g.tg,g.k-dt/1.25); safeGatePose(g); safeSound(g,was===0 || was===1,g.k===g.tg); }
  }
  if(S.g!==inG){ S.g=inG; S.t=0; S.mv=true; S.done=false; S.fc=foot; }
  safeInside(dt,live); }
// zadná prekážka podľa vozidla: kolízia vozidla sú kruhy kratšie ako karoséria, nos by inak vošiel do ponku
function safeBackWall(g){
  const HL=FOOT.on? 0 : CAR_HL, rc=FOOT.on? 0 : Math.max(...(CAR.colOffs||[0]).map(Math.abs))+(CAR.colR||1.35), k=Math.max(0,HL-rc); if(g.bk===k) return; g.bk=k;
  const f0=g.D-SFG.back-k, w=SFG.W/2, P=[[f0,-w],[g.D,-w],[g.D,w],[f0,w]].map(q=>safePt(g,q[0],q[1])); if(polyArea(P)<0) P.reverse(); const c=safePt(g,(f0+g.D)/2,0); Object.assign(g.back,{ pts:P, cx:c.x, cz:c.z, rad:Math.hypot(g.D-f0,SFG.W)/2+.4 });
}
// hráč je dnu: úkryt, oprava, otvorenie
function safeInside(dt, live){
  const S=SAFE_HIDE, g=S.g; if(!live) return; if(!g || g.k>0){ if(!g || !g.rel) S.t=0; if(g) S.mv=safeMoveKey(); return; }
  S.t+=dt; const el=document.getElementById('chase'), mv=safeMoveKey();
  if(POLICE.on){ el.classList.add('on'); el.textContent='🏠 Ukrývaš sa – '+Math.max(0,S.NEED-S.t).toFixed(1)+' s'; if(S.t<S.NEED) return;
    hits=0; POLICE.next=5; document.getElementById('hits').textContent='0'; document.getElementById('hitsT').textContent='0'; stopPolice(); S.done=true; safeRepair(); showMsg('🏠 Si v bezpečí. '+safeOutTxt(),3600); S.mv=true; return; }
  if(S.t>.7 && !S.done){ S.done=true; showMsg((safeRepair()? '🔧 Vozidlo je opravené. ' : '🏠 ')+safeOutTxt(),2800); }
  if(S.t>.4 && mv && !S.mv) S.fc=false; if(FOOT.on? mv && !S.fc && safeLocal(g,car.x,car.z).f<2.6 : S.t>.4 && mv && !S.mv) g.rel=true; S.mv=mv;      // nové stlačenie, nie plyn držaný ešte z príchodu; pešo až pri bráne
}
function safeOutTxt(){ return FOOT.on? 'Keď pôjdeš k bráne, otvorí sa.' : 'Keď sa pohneš, brána sa otvorí.'; }
function safeRepair(){ const flat=Array.isArray(car.flat) && car.flat.some(k=>k), bad=!FOOT.on && (VHP.hp<100 || flat); if(FOOT.on){ FOOT.hp=100; footAmmoHud(); } else if(bad){ VHP.hp=100; vehHpHud(); if(flat) car.flat=[0,0,0,0]; } return bad; }
// motor brány: tiché bzučanie počas pohybu, cvaknutie pri rozbehu a tupý dosad pri zavretí
function safeSound(g, start, end){
  if(!audio.ctx || audio.muted || Math.abs(car.x-g.x)+Math.abs(car.z-g.z)>60) return; const c=audio.ctx, t=c.currentTime, S=SAFE_HIDE;
  if(!S.snd){ const o=c.createOscillator(), o2=c.createOscillator(), f=c.createBiquadFilter(), v=c.createGain(); o.type='triangle'; o.frequency.value=92; o2.type='triangle'; o2.frequency.value=138.6; f.type='lowpass'; f.frequency.value=420; v.gain.value=0; o.connect(f); o2.connect(f); f.connect(v); v.connect(audio.master); o.start(); o2.start(); S.snd={ v }; }
  if(end){ S.snd.v.gain.setTargetAtTime(0,t,.04); if(g.k===0) thud(.3); } else { S.snd.v.gain.cancelScheduledValues(t); S.snd.v.gain.setTargetAtTime(.05,t,.05); S.snd.v.gain.setTargetAtTime(0,t+.25,.06); }      // keby sa hra zastavila uprostred, bzučanie samo dohasne
}
// kamera v rohu garáže: vidno vozidlo aj bránu, ako sa za ním zatvára; pešo len kým je brána zavretá alebo sa zatvára
function safeCamera(){
  const S=SAFE_HIDE, B=S.blob; let g=null; if((state==='drive' || state==='paused') && !JET.on && !STO.cine) for(const q of SAFE_MARKERS){ if(Math.abs(car.x-q.x)+Math.abs(car.z-q.z)>34 || Math.abs(car.y-q.y)>2.5) continue; const L=safeLocal(q,car.x,car.z), out=!FOOT.on && Math.cos(car.h-q.h)<0? -8 : -.6;
    if(Math.abs(L.s)>=SFG.W/2) continue; if(FOOT.on? S.g===q && S.fc : S.cam===q? L.f>out && L.f<q.D : L.f>1 && L.f<q.D){ g=q; break; } }
  if(S.cam!==g){ S.cam=g; S.side=g && safeLocal(g,car.x,car.z).s>.6? -1 : 1; for(const l of LABELS) l.material.opacity=g? 0 : 1; if(!g){ B.visible=false; camera.fov=58; camera.updateProjectionMatrix(); } } if(!g) return;
  const p=safePt(g,g.D-SFG.back-.28,S.side*(SFG.W/2-1.05)), L=safeLocal(g,car.x,car.z), f=Math.max(1.6,Math.min(4.6,L.f*.55+.6)), q=safePt(g,f,L.s*.4); camera.up.set(0,1,0); camera.position.set(p.x,g.y+3.4,p.z); lookPos.set(q.x,g.y+(FOOT.on? .95 : .8),q.z); camera.lookAt(lookPos);
  if(Math.abs(camera.fov-76)>.1){ camera.fov=76; camera.updateProjectionMatrix(); } B.visible=L.f>.2; const hl=FOOT.on? .42 : CAR_HL, hw=FOOT.on? .42 : CAR_HW; B.position.set(car.x,g.y+ROAD_Y+.012,car.z); B.rotation.set(-Math.PI/2,Math.PI/2-car.h,0); B.scale.set(hw*2.7,hl*2.35,1);
}
// kamera za vozidlom môže vo dvore skončiť v garáži alebo nad jej strechou, ktorá vozidlo zakryje – vtedy sa garáž nekreslí (volá main.js po všetkých kamerách)
function safeCull(){
  const c=camera.position; for(const g of SAFE_MARKERS){ if(!g.G.visible) continue; let hid=false; if(SAFE_HIDE.g!==g && Math.abs(c.x-g.x)+Math.abs(c.z-g.z)<26 && c.y<g.y+SFG.H+5){ const q=safeLocal(g,c.x,c.z), a=g.srv? STP_SRV.z0 : -SFG.W/2, b=g.srv? STP_SRV.z1 : SFG.W/2; hid=q.f>-.3 && q.f<g.D+.4 && q.s>a-.3 && q.s<b+.3 && safeLocal(g,car.x,car.z).f<.3; }
    if(hid!==!!g.hid){ g.hid=hid; for(const o of g.shell) o.visible=!hid; } }
}
// ikona na minimape (počas naháňačky; najbližšia garáž ostane pri okraji) a na veľkej mape
function safeMapDraw(g, s, rot, R, big){
  let near=null, nd=1e9; for(const M of SAFE_MARKERS){ const d=M.lock? 1e9 : Math.hypot(M.x-car.x,M.z-car.z); if(d<nd){ nd=d; near=M; } }
  for(const M of SAFE_MARKERS){ if(M.lock) continue; let X=(M.x-car.x)*s, Z=(M.z-car.z)*s; const d=Math.hypot(X,Z); if(d>R){ if(big || M!==near) continue; X*=R/d; Z*=R/d; } g.save(); g.translate(X,Z); g.rotate(-rot); const k=big? .8 : 1; g.scale(k,k); g.fillStyle='#ffd400'; g.strokeStyle='#4a3c00'; g.lineWidth=1.6; g.beginPath(); g.moveTo(-9,-1); g.lineTo(0,-9); g.lineTo(9,-1); g.lineTo(6.5,-1); g.lineTo(6.5,7.5); g.lineTo(-6.5,7.5); g.lineTo(-6.5,-1); g.closePath(); g.fill(); g.stroke(); g.fillStyle='#4a3c00'; g.fillRect(-3.6,1.2,7.2,1.5); g.fillRect(-3.6,3.6,7.2,1.5); g.fillRect(-3.6,6,7.2,1.5); g.restore(); }
}
