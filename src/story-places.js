'use strict';
// Levice 3D – miesta príbehu: autoservis na Kasárenskej (dvor s rozobratými autami) a predajňa Lidl zvnútra
/* Autoservis stojí vo dvore pri Kasárenskej ulici. V príbehu je to dielňa hrdinovho otca, ktorú kúpila Riťúlia a Joško s Kikou si ju prenajímajú:
   začínajú sa tu Joškove misie. Je vymyslený: skutočné sú len pôdorysy domov okolo dvora a vjazd z ulice, dielňa, nápisy ani to, čo sa v nej deje,
   nemajú so skutočnou budovou nič spoločné. Pravá brána je zároveň úkryt pred políciou (safehouses.js, srv). */

/* ================= AUTOSERVIS ================= */
// priečelie a prístavba dielne v súradniciach garáže (x = dnu od brány, z = vpravo): zalepí dvor od steny po stenu
const STP_SRV={ z0:-7.8, z1:4.15, a0:-7.1, a1:-3.9, ah:3.2, dep:6 };
function stpServisShell(o, i, D){
  const { W,H,gw,gh,t }=SFG, A=STP_SRV, w2=W/2, wh=0xe4e2da, bl=0x2f5f9e, rf=0x474b51, fr=0x2c3036, dk=0x3b3f45, zc=(A.z0-w2)/2, aw=-w2-A.z0, hh=H+.6, hy=H/2-.3;
  // prístavba vľavo (otvorená dielňa so zdvihákom) a výplň vpravo
  o.push([D,hh,t,wh,D/2,hy,A.z0+t/2],[t,hh,aw,wh,D-t/2,hy,zc],[t,hh,A.a0-A.z0,wh,t/2,hy,(A.a0+A.z0)/2],[t,hh,-w2-A.a1,wh,t/2,hy,(-w2+A.a1)/2],[t,H-A.ah,A.a1-A.a0,wh,t/2,(H+A.ah)/2,(A.a0+A.a1)/2],[D+.7,.2,aw+.3,rf,D/2,H+.1,zc-.1]);
  o.push([D,hh,A.z1-w2,wh,D/2,hy,(A.z1+w2)/2],[D+.7,.2,A.z1-w2+.1,rf,D/2,H+.1,(A.z1+w2)/2+.1],[.05,.45,A.a0-A.z0,bl,-.005,.1,(A.a0+A.z0)/2],[.05,.45,-w2-A.a1,bl,-.005,.1,(-w2+A.a1)/2],[.05,.45,A.z1-w2,bl,-.005,.1,(A.z1+w2)/2]);
  for(const z of [A.a0,A.a1]) o.push([.1,A.ah+.1,.12,fr,0,A.ah/2,z]); o.push([.1,.12,A.a1-A.a0+.24,fr,0,A.ah+.05,(A.a0+A.a1)/2]);
  o.push([.22,1.05,8.6,0x1f3f73,-.02,H+.62,-1.9],[.26,.07,8.7,0xe9c23a,-.02,H+1.17,-1.9],[.26,.07,8.7,0xe9c23a,-.02,H+.09,-1.9]);                     // tabuľa s nápisom nad bránami
  o.push([.07,.12,A.a1-A.a0,0xd8d4ca,-.12,.95,(A.a0+A.a1)/2]); for(let k=0;k<5;k++) o.push([.075,.125,.32,0xc23a2a,-.12,.95,A.a0+.32+k*.64]);                 // červeno-biele brvno: ďalej len zamestnanci
  // vnútro prístavby
  const wa=0xe9e3d5, z0=A.z0+t, z1=-w2, L=A.dep, zm=(z0+z1)/2, zw=z1-z0; i.push([L,.1,zw,0x8b8984,L/2,-.05,zm,{ k:.78 }],[.02,H,zw,wa,L,H/2,zm],[L,H,.02,wa,L/2,H/2,z0],[L,H,.02,wa,L/2,H/2,z1],[L,.03,zw,wa,L/2,H-.02,zm,{ k:1.3 }],[L,.5,.025,0x7e8a92,L/2,.25,z0+.02],[L,.5,.025,0x7e8a92,L/2,.25,z1-.02],[.1,.05,2.2,0xfff6dd,3,H-.08,zm,{ k:2 }]);
  for(const s of [-1,1]) i.push([.3,3.5,.26,0x2f5f9e,3.1,1.75,zm+s*1.72],[.6,.08,.5,0x2a2e34,3.1,.04,zm+s*1.72],[.14,.1,1.1,0xd8a52a,2.7,1.02,zm+s*1.15],[.14,.1,1.1,0xd8a52a,3.5,1.02,zm+s*1.15]);                 // dvojstĺpový zdvihák
  for(let q=0;q<4;q++) i.push([.4,.04,3.4,0x8b9096,L-.24,.5+q*.8,zm]); for(const s of [-1.7,0,1.7]) i.push([.04,3,.04,dk,L-.05,1.5,zm+s],[.04,3,.04,dk,L-.42,1.5,zm+s]);
  const C=[0x8a2a22,0x2f6b4f,0xc9ccd0,0x2f5f9e,0xd8a52a,0x22262c]; for(let q=0;q<3;q++) for(let k=0;k<7;k++) i.push([.3,.3+.16*((k*3+q)%3),.36,C[(k*2+q)%6],L-.24,.67+q*.8+.08*((k*3+q)%3),zm-1.5+k*.5]);                 // svetlá, zrkadlá, škatule
  for(let k=0;k<5;k++) i.push([.3,.19,0,0x17191c,1.1,.1+k*.2,z0+.45,{ cyl:1, k:1.25 }],[.16,.195,0,0x8d9298,1.1,.105+k*.2,z0+.45,{ cyl:1 }]);
}
function stpServisSign(){ return new THREE.CanvasTexture(texCanvas(1024,124,(g,w,h)=>{ g.fillStyle='#1f3f73'; g.fillRect(0,0,w,h); g.textAlign='center'; g.textBaseline='middle'; g.fillStyle='#ffd23f'; g.font='900 92px Segoe UI, Arial, sans-serif'; g.fillText('AUTOSERVIS',w*.5,h*.54,w*.72); g.fillStyle='#fff'; for(const s of [-1,1]){ g.save(); g.translate(w/2+s*w*.42,h/2); g.rotate(s*.7); g.fillRect(-9,-40,18,62); g.beginPath(); g.arc(0,-40,24,0,7); g.fill(); g.fillStyle='#1f3f73'; g.fillRect(-9,-66,18,28); g.fillStyle='#fff'; g.beginPath(); g.arc(0,26,14,0,7); g.fill(); g.restore(); } })); }
function stpBoardTex(){ return new THREE.CanvasTexture(texCanvas(256,190,(g,w,h)=>{ g.fillStyle='#b98f57'; g.fillRect(0,0,w,h); g.strokeStyle='rgba(80,50,20,.35)'; for(let y=9;y<h;y+=13){ g.beginPath(); g.moveTo(0,y); g.bezierCurveTo(w*.3,y+5,w*.6,y-6,w,y+2); g.stroke(); } g.fillStyle='#7c1a12'; g.textAlign='center'; g.font='800 40px Segoe Print, Comic Sans MS, Arial, sans-serif'; g.fillText('NÁHRADNÉ',w/2,56,w*.9); g.fillText('DIELY',w/2,104,w*.9); g.fillStyle='#1d1d1d'; g.font='700 27px Segoe Print, Comic Sans MS, Arial, sans-serif'; g.fillText('skoro nové',w/2,154,w*.86); })); }
// vrak: karoséria Patrície bez kolies, svetiel a skiel, ošúchaný lak
function stpWreck(col){
  const K=CAR_MODELS.felicia.kit, g=K.group.clone(true), A=[], B=[], C=new Map(); K.group.traverse(o=>A.push(o)); g.traverse(o=>B.push(o)); for(const w of K.wheels) B[A.indexOf(w)].visible=false; for(const f of [K.flame,K.modelFlame,K.pops]) if(f && A.includes(f)) B[A.indexOf(f)].visible=false;
  for(const o of B) if(o.isSprite || o.isLight) o.visible=false; g.traverse(o=>{ if(!o.isMesh) return; const m=o.material; if(!C.has(m)){ const c=m.clone(); if(m===K.mats.paint){ c.color.setHex(col); if('roughness' in c) c.roughness=.95; if('metalness' in c) c.metalness=0; if('envMapIntensity' in c) c.envMapIntensity=.12; } if(c.emissive) c.emissiveIntensity=0; C.set(m,c); } o.material=C.get(m); }); g.visible=true; return g;
}
// dvor: F = od zadnej steny k ulici, S = vpravo pri pohľade dnu; počiatok v strede zadnej steny
const STP_YARD={ x:691.25, z:-472.2, c:.7558, s:.6548 };
function stpYard(F, S){ const Y=STP_YARD; return { x:Y.x+Y.c*F+Y.s*S, z:Y.z+Y.s*F-Y.c*S }; }
const STP_YARD_H=Math.atan2(STP_YARD.s,STP_YARD.c);      // smer von na ulicu
// kde čaká Joško (vedľa vjazdu, aby nestál v ceste do brány) a scény pri ňom: f = k ulici, s = vpravo pri pohľade na ulicu; vľavo od Joška sú vraky a pneumatiky (s > 3,3)
const STP_DODO=Object.assign(stpYard(16.2,-1.3),{ h:STP_YARD_H-.5 });
function stpScene(C){ const p=stpYard(16.2,.3); return C.at(p.x,p.z,STP_YARD_H); }
function stpServisYard(g){
  const G=g.G, Y=STP_YARD, L=[], inv=new THREE.Matrix4(), sh=m=>{ m.userData.shared=true; return m; }; G.updateMatrixWorld(true); inv.copy(G.matrixWorld).invert();
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(8.4,1.0),sh(new THREE.MeshBasicMaterial({ map:stpServisSign() }))); sign.material.userData.glow=true; sign.position.set(-.14,SFG.H+.62,-1.9); sign.rotation.y=-Math.PI/2; G.add(sign); g.shell.push(sign);
  // pevná prístavba a výplň; do otvorenej dielne sa vojsť nedá (brvno)
  safeSolid(g,0,g.D,STP_SRV.z0,-SFG.W/2,g.id+'p'); safeSolid(g,0,g.D,SFG.W/2,STP_SRV.z1,g.id+'v');
  // spevnená plocha po oboch stranách vjazdu (vjazd je cesta z OSM), kopíruje terén
  { const P=[], I=[], C=[]; const col=new THREE.Color(); for(const [s0,s1,f0,f1] of [[-5.15,-.42,8.6,20.8],[3.5,5.75,8.6,21.2]]){ const nf=12, ns=Math.max(2,Math.round((s1-s0)/.9)), b=P.length/3; for(let i=0;i<=nf;i++) for(let j=0;j<=ns;j++){ const F=f0+(f1-f0)*i/nf, S=s0+(s1-s0)*j/ns, p=stpYard(F,S), k=.9+.14*Math.sin(F*2.1+S*3.3)*Math.sin(F*.9-S*1.7); P.push(p.x,groundH(p.x,p.z)+.05,p.z); col.setHex(0x77787a).multiplyScalar(k); C.push(col.r,col.g,col.b); } for(let i=0;i<nf;i++) for(let j=0;j<ns;j++){ const a=b+i*(ns+1)+j, c=a+ns+1; I.push(a,a+1,c,a+1,c+1,c); } }
    const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); q.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); q.setIndex(I); q.applyMatrix4(inv); q.computeVertexNormals(); const m=new THREE.Mesh(q,sh(new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 }))); m.receiveShadow=true; G.add(m); }
  // veci v súradniciach garáže: at(F,S) → [x,z], y podľa terénu
  const at=(F,S)=>{ const p=stpYard(F,S), q=safeLocal(g,p.x,p.z); return { x:q.f, z:q.s, y:groundH(p.x,p.z)-g.y }; }, solid=(F0,F1,S0,S1,ht)=>{ const a=at(F0,S0), b=at(F1,S1), c=safeSolid(g,Math.min(a.x,b.x),Math.max(a.x,b.x),Math.min(a.z,b.z),Math.max(a.z,b.z),g.id+'d'+L.length); c.yT=g.y+Math.max(a.y,b.y)+ht; return c; };
  const tyres=(F,S,n)=>{ const p=at(F,S); for(let k=0;k<n;k++) L.push([.31,.19,0,k%2? 0x1b1d20 : 0x15171a,p.x+.03*Math.sin(k*2.3),p.y+.1+k*.2,p.z+.03*Math.cos(k*1.9),{ cyl:1 }],[.15,.194,0,0x3a3d42,p.x+.03*Math.sin(k*2.3),p.y+.102+k*.2,p.z+.03*Math.cos(k*1.9),{ cyl:1 }]); };
  tyres(18.6,-4.7,6); tyres(18.1,-4.05,5); tyres(18.9,-4.0,3); tyres(18.45,-3.4,6); solid(17.75,19.25,-5.05,-3.05,1.15); tyres(9.3,-4.4,4); tyres(9.35,-3.7,2);
  // dvere opreté o ľavú stenu, kopa kapôt, sudy, motor na žeriave
  { const C=[0x8a2a22,0xc9ccd0,0x2f6b4f,0x2f5f9e,0xd8a52a]; C.forEach((c,k)=>{ const p=at(15.1+k*.42,-4.92+k*.02); L.push([.98,.62,.05,c,p.x,p.y+.36,p.z+.12,{ rx:.16 }],[.98,.05,.045,c,p.x,p.y+1.05,p.z-.0,{ rx:.16 }],[.05,.46,.045,c,p.x-.46,p.y+.85,p.z+.03,{ rx:.16 }],[.05,.46,.045,c,p.x+.46,p.y+.85,p.z+.03,{ rx:.16 }],[.12,.03,.02,0x1b1d20,p.x+.3,p.y+.52,p.z+.16,{ rx:.16 }]); }); }
  { const p=at(16.6,5.1); [[0x2f6b4f,0],[0x8a2a22,.1],[0xc9ccd0,.2],[0x2f5f9e,.3]].forEach(([c,y],k)=>L.push([1.15,.05,1.3,c,p.x+.05*k,p.y+.12+y,p.z-.04*k,{ rz:.03*(k%2? 1 : -1) }])); }
  for(const [F,S,c] of [[9.4,5.2,0x2f5f9e],[10.05,5.25,0x8a2a22],[9.75,4.7,0x2f5f9e]]){ const p=at(F,S); L.push([.29,.86,0,c,p.x,p.y+.43,p.z,{ cyl:1 }],[.3,.03,0,0x9a9da2,p.x,p.y+.3,p.z,{ cyl:1 }],[.3,.03,0,0x9a9da2,p.x,p.y+.6,p.z,{ cyl:1 }]); } solid(9.1,10.4,4.4,5.7,.9);
  { const p=at(13.4,4.9), r=0xc23a2a; L.push([1.7,.1,.1,r,p.x,p.y+.1,p.z-.42],[1.7,.1,.1,r,p.x,p.y+.1,p.z+.42],[.12,2,.12,r,p.x+.75,p.y+1.05,p.z],[1.6,.11,.11,r,p.x+.05,p.y+2.05,p.z,{ rz:-.12 }],[.025,.62,.025,0x3a3d42,p.x-.66,p.y+1.82,p.z],[.5,.42,.42,0x6d7176,p.x-.66,p.y+1.3,p.z],[.42,.2,.3,0x2a2d32,p.x-.66,p.y+1.6,p.z],[.2,.24,.2,0x8d5a2c,p.x-.36,p.y+1.22,p.z+.12]); solid(12.5,14.3,4.4,5.5,2); }
  // vraky: dva na sebe, jeden vo vzduchu na zdviháku
  const put=(col,F,S,y,rot)=>{ const w=stpWreck(col), p=at(F,S); w.position.set(p.x,p.y+y,p.z); w.rotation.set(0,rot,0); G.add(w); return w; }; const lift=stpWreck(0x7a8086); lift.position.set(3.1,1.02,(STP_SRV.z0+SFG.t-SFG.W/2)/2); lift.rotation.y=-Math.PI/2; G.add(lift); g.shell.push(lift);
  put(0x8a6a4a,12.1,-4.0,-.02,Math.PI/2+.03); put(0x5c6b78,12.2,-4.05,1.24,-Math.PI/2-.06); { const p=at(12.1,-4); for(const [a,b] of [[-1.3,-.6],[-1.3,.6],[1.3,-.6],[1.3,.6]]) L.push([.36,.2,.3,0x9b6a4a,p.x+a,p.y+.1,p.z+b]); } solid(10.05,14.2,-5.0,-3.05,2.5);
  const m=new THREE.Mesh(safeGeo(L),sh(new THREE.MeshLambertMaterial({ vertexColors:true }))); m.castShadow=!IS_TOUCH; m.receiveShadow=true; G.add(m);
  { const p=at(20.3,-4.6), b=new THREE.Mesh(new THREE.PlaneGeometry(1.25,.93),sh(new THREE.MeshLambertMaterial({ map:stpBoardTex(), side:THREE.DoubleSide }))); b.position.set(p.x,p.y+.55,p.z); b.rotation.set(0,-Math.PI/2+.25,0); G.add(b); }
  WORLD.stpServis=g;
}
// lak vozidla len na misiu; pôvodnú farbu vráti stpClean
function stpPaint(key, col){ const K=CAR_MODELS[key].kit, m=K.mats && K.mats.paint; if(!m) return; if(!STP.paint) STP.paint={ m, c:m.color.getHex() }; m.color.setHex(col); }
// rozobraná Patrícia v pravej garáži: diely v radoch na podlahe (súradnice garáže: x = dnu, z = vpravo)
function stpParts(g){
  if(!STP.parts){ const L=[], r=STM_PAT.col, dk=0x1b1d20, gy=0x8d9298, b=(...a)=>L.push(a), tyre=(x,z)=>b(.29,.18,0,0x17191c,x,.1,z,{ cyl:1, k:1.25 },b(.16,.185,0,gy,x,.103,z,{ cyl:1 }));
    for(let k=0;k<4;k++) tyre(1.75+k*.68,-2.5); for(let k=0;k<4;k++){ const x=1.75+k*1.06; b(.95,.05,.58,r,x,.035,-1.62); b(.95,.045,.05,r,x,.033,-1.2); b(.05,.045,.42,r,x-.45,.033,-1.4); b(.05,.045,.42,r,x+.45,.033,-1.4); b(.13,.03,.04,dk,x+.3,.07,-1.75); }      // kolesá, dvere
    b(1.15,.05,1.3,r,2.0,.04,-.35); b(.5,.02,.9,0xb02a22,2.0,.07,-.35); b(1.0,.05,1.3,r,3.35,.04,-.35); b(.7,.03,.95,0x26313a,3.35,.06,-.35);                      // kapota, piate dvere so sklom
    b(1.2,.12,.8,0xa9773f,4.75,.06,-.5); b(.62,.44,.44,0x6d7176,4.75,.36,-.5); b(.5,.16,.32,0x2a2d32,4.75,.66,-.5); b(.18,.2,.2,0x8d5a2c,5.15,.34,-.3); b(.1,.1,.62,gy,4.4,.42,-.5);                 // motor na palete
    for(const z of [-2.25,-1.6]){ b(.5,.16,.5,0x3a4450,6.35,.2,z); b(.14,.62,.48,0x3a4450,6.62,.5,z); b(.12,.16,.26,0x3a4450,6.66,.88,z); } b(.52,.18,1.2,0x3a4450,6.35,.2,-.5); b(.14,.56,1.2,0x3a4450,6.62,.46,-.5);                 // sedadlá a zadná lavica
    b(.22,.16,1.45,0x2a2d32,1.35,.09,.6); b(.22,.16,1.45,0x2a2d32,1.75,.09,.6); for(const z of [.2,.55]){ b(.16,.16,.3,0xe8eef2,2.2,.09,z); b(.16,.18,.2,0xc23a2a,2.5,.1,z); } b(.36,.04,.36,dk,2.9,.03,.5); b(.24,.045,.24,0x8f8e8a,2.9,.032,.5); b(.5,.18,.24,0x2f3338,3.4,.1,.5);      // nárazníky, svetlá, volant, batéria
    const m=new THREE.MeshBasicMaterial({ vertexColors:true }); m.userData.glow=m.userData.shared=true; STP.parts=[safeGeo(L,true),m]; }
  const o=new THREE.Mesh(STP.parts[0],STP.parts[1]); o.position.set(g.x,g.y+ROAD_Y,g.z); o.rotation.y=-g.h; scene.add(o); STO.props.push(o); return o;
}
// zvuky dielne za čiernou obrazovkou: uťahovačka, kladivo, padajúci plech
function stpTools(){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, t0=c.currentTime+.05, n=(f,a,d,v,ty)=>{ const o=c.createOscillator(), g=c.createGain(); o.type=ty||'square'; o.frequency.setValueAtTime(f,t0+a); o.frequency.exponentialRampToValueAtTime(f*.82,t0+a+d); g.gain.setValueAtTime(0,t0+a); g.gain.linearRampToValueAtTime(v,t0+a+.004); g.gain.exponentialRampToValueAtTime(.0005,t0+a+d); o.connect(g); g.connect(audio.master); o.start(t0+a); o.stop(t0+a+d+.02); };
  for(const s of [0,1.25]) for(let k=0;k<16;k++) n(150+k*3,s+k*.032,.03,.05,'sawtooth'); for(const s of [.68,.86,1.04]){ n(1870,s,.16,.045,'triangle'); n(2630,s,.1,.03,'triangle'); } for(const [f,a] of [[610,1.86],[940,1.88],[1430,1.93],[720,2.02]]) n(f,a,.34,.04,'triangle');
}

/* ================= LIDL ZVNÚTRA ================= */
/* Predajňa má skutočný pôdorys (OSM), rozloženie vo vnútri je vymyslené. Interiér je škatuľa vnútri budovy: vojde sa do nej dverami so strihom,
   kým je hráč dnu, obvod budovy neprekáža (ghost) a platia steny, regály a pokladne z STP.sol. Súradnice: f = dnu od vchodu, s = vpravo. */
const STP_LID={ id:45258829, x:-102.917, z:228.93, h:-.5611, f0:.7, f1:29.7, w:21, H:4.3, door:2.2 };
const STP={ in:false, ready:false, b:null, G:null, y:0, sol:[], men:[], allow:false, lock:'', busy:false, cash:0, q:null, msgT:0, can:null, bars:[], blob:null, scan:true, scT:2, mu:0, muI:0, hint:false };
function stpLid(f, s){ const c=Math.cos(STP_LID.h), n=Math.sin(STP_LID.h); return { x:STP_LID.x+c*f-n*s, z:STP_LID.z+n*f+c*s }; }
function stpLidQ(x, z){ const c=Math.cos(STP_LID.h), n=Math.sin(STP_LID.h), a=x-STP_LID.x, b=z-STP_LID.z; return { f:a*c+b*n, s:-a*n+b*c }; }
// zapisovač kvádrov a hranolov s farbou vo vrcholoch a zapečeným tieňom; F = ktoré steny (x X y Y z Z = − a + strana osi)
function stpBox(B, x0, x1, y0, y1, z0, z1, col, F, k){
  const r=(col>>16&255)/255*(k||1), g=(col>>8&255)/255*(k||1), b=(col&255)/255*(k||1), q=(s,...v)=>{ for(const i of [0,1,2,0,2,3]){ B.p.push(v[i*3],v[i*3+1],v[i*3+2]); B.c.push(r*s,g*s,b*s); } }; F=F||'xXYzZ';
  if(F.includes('x')) q(.92,x0,y0,z0,x0,y0,z1,x0,y1,z1,x0,y1,z0); if(F.includes('X')) q(.8,x1,y0,z1,x1,y0,z0,x1,y1,z0,x1,y1,z1); if(F.includes('Y')) q(1.03,x0,y1,z0,x0,y1,z1,x1,y1,z1,x1,y1,z0);
  if(F.includes('y')) q(.62,x0,y0,z1,x0,y0,z0,x1,y0,z0,x1,y0,z1); if(F.includes('Z')) q(.88,x0,y0,z1,x1,y0,z1,x1,y1,z1,x0,y1,z1); if(F.includes('z')) q(.85,x1,y0,z0,x0,y0,z0,x0,y1,z0,x1,y1,z0);
}
function stpCyl(B, x, z, y0, y1, r, col, n, cap){
  n=n||7; const R=(col>>16&255)/255, G=(col>>8&255)/255, H=(col&255)/255, C=cap===undefined? col : cap, U=(C>>16&255)/255, V=(C>>8&255)/255, W=(C&255)/255;
  for(let i=0;i<n;i++){ const a=i/n*6.2832, b=(i+1)/n*6.2832, s=.84+.14*Math.cos(a+2.4), xa=x+Math.cos(a)*r, za=z+Math.sin(a)*r, xb=x+Math.cos(b)*r, zb=z+Math.sin(b)*r; for(const v of [[xa,y0,za],[xa,y1,za],[xb,y1,zb],[xa,y0,za],[xb,y1,zb],[xb,y0,zb]]){ B.p.push(...v); B.c.push(R*s,G*s,H*s); } for(const v of [[x,y1,z],[xb,y1,zb],[xa,y1,za]]){ B.p.push(...v); B.c.push(U,V,W); } }
}
function stpGeo(B){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(B.c,3)); g.computeBoundingSphere(); return g; }
const STP_PAL=[[0xc8352b,0xf2efe6],[0x2f7a46,0xe9d9a0],[0x2f5fa8,0xf4f4f0],[0xe0a52a,0x7a3b1c],[0x7a4a9a,0xf0e6f4],[0xd9d4c6,0x9a3a2a],[0x3a8fb0,0xffffff],[0xb8602a,0xf6e2b8],[0x4a4f57,0xd8dce0],[0xd86a8a,0xfff0f4],[0x8aa63a,0xf4f0d8],[0xa82a4a,0xf0d8a0]];
// tovar v regáli: úseky rovnakého výrobku ako v obchode (škatuľa, konzerva, vrecko, fľaša)
function stpGoods(B, f0, f1, y, dep, z, dir, hmax, rnd, skip){
  let f=f0; while(f<f1-.12){ const T=rnd()*4|0, w=[.19,.115,.17,.1][T]*(.9+rnd()*.35), h=Math.min(hmax,[.26,.12,.21,.29][T]*(.85+rnd()*.3)), n=Math.max(2,Math.round((.55+rnd()*.7)/w)), C=STP_PAL[rnd()*STP_PAL.length|0], F=dir>0? 'xXYZ' : 'xXYz', z0=dir>0? z-dep : z, z1=dir>0? z : z+dep;
    for(let i=0;i<n && f+w<f1;i++,f+=w){ if(rnd()<.05 || (skip && f+w>skip[0] && f<skip[1])) continue; const g=.012, a=dir>0? z-.03*rnd() : z+.03*rnd();
      if(T===1){ const r=w/2-.006; for(let q=0;q<(hmax>.27? 2 : 1);q++) stpCyl(B,f+w/2,a-dir*r,y+q*h,y+(q+1)*h-.004,r,C[0],7,0xc9ccd0); }
      else if(T===3){ const r=w/2-.008; stpCyl(B,f+w/2,a-dir*r,y,y+h*.72,r,C[0],6); stpCyl(B,f+w/2,a-dir*r,y+h*.72,y+h,r*.42,C[1],5); }
      else{ stpBox(B,f+g,f+w-g,y,y+h,dir>0? z0 : a,dir>0? a : z1,C[0],F,.94+.1*rnd()); const e=dir>0? a+.002 : a-.002; stpBox(B,f+w*.2,f+w*.8,y+h*.35,y+h*.72,e,e,C[1],dir>0? 'Z' : 'z'); } }
    f+=.03; }
}
function stpSignTex(L){ return new THREE.CanvasTexture(texCanvas(512,512,(g)=>{ L.forEach(([t,bg,fg,sub],i)=>{ const y=i*64; g.fillStyle=bg; g.fillRect(0,y,512,64); g.fillStyle=fg; g.textAlign='center'; g.textBaseline='middle'; g.font='800 '+(sub? 34 : 40)+'px Segoe UI, Arial, sans-serif'; g.fillText(t,256,y+(sub? 25 : 34),490); if(sub){ g.font='700 19px Segoe UI, Arial, sans-serif'; g.fillText(sub,256,y+51,480); } }); })); }
function stpLidBuild(){
  const S=STP, L=STP_LID; if(S.ready) return; S.ready=true; S.b=WORLD.buildings.find(b=>b.id===L.id); const t0=performance.now(), W=L.w, F0=L.f0, F1=L.f1, H=L.H; let y=-1e9; for(let f=0;f<=F1;f+=1.5) for(let s=-W;s<=W;s+=2){ const p=stpLid(f,s); y=Math.max(y,groundH(p.x,p.z)); } S.y=y+.05;
  let sd=77123; const rnd=()=>{ sd=(sd*16807)%2147483647; return (sd&0xfffffff)/0x10000000; }, B={ p:[], c:[] }, bx=(...a)=>stpBox(B,...a), solid=(f0,f1,s0,s1,h)=>{ let pts=[[f0,s0],[f1,s0],[f1,s1],[f0,s1]].map(q=>stpLid(q[0],q[1])); if(polyArea(pts)<0) pts.reverse(); const c=stpLid((f0+f1)/2,(s0+s1)/2), b={ pts, cx:c.x, cz:c.z, area:(f1-f0)*(s1-s0), levels:0, type:'barrier', id:'lid'+S.sol.length, rad:Math.hypot(f1-f0,s1-s0)/2+.4, yT:S.y+h, ghost:true, noRender:true }; for(let a=f0;;a=Math.min(f1,a+14)){ for(let e=s0;;e=Math.min(s1,e+14)){ const p=stpLid(a,e); WORLD.bldGrid.add(p.x,p.z,b); if(e>=s1) break; } if(a>=f1) break; } S.sol.push(b); return b; };
  // plášť: steny s modro-žltým pásom, strop so svietidlami, svetlé výklady do ulice, dvere
  const wl=0xf1efe8, cl=0xdfe2e4; bx(F0,F0,0,H,-W,W,wl,'X',1.12); bx(F1,F1,0,H,-W,W,wl,'x'); bx(F0,F1,0,H,-W,-W,wl,'Z'); bx(F0,F1,0,H,W,W,wl,'z'); bx(F0,F1,H,H,-W,W,cl,'y',1.45);
  for(const [a,b,c] of [[3.2,3.62,0x1f4f9e],[3.62,3.72,0xf2c52a],[0,.22,0x8a9096]]){ bx(F0+.02,F0+.02,a,b,-W,W,c,'X',1.12); bx(F1-.02,F1-.02,a,b,-W,W,c,'x'); bx(F0,F1,a,b,-W+.02,-W+.02,c,'Z'); bx(F0,F1,a,b,W-.02,W-.02,c,'z'); }
  for(let s=-18.6;s<19;s+=2.7){ if(Math.abs(s+1.1)<5.4) continue; bx(F0+.03,F0+.03,1.0,2.9,s,s+2.2,0xcfe4f2,'X',1.25); bx(F0+.035,F0+.035,1.0,2.9,s+1.07,s+1.13,0x9aa2a8,'X'); }
  bx(F0+.03,F0+.03,0,2.95,-4.5,4.5,0xbfd8e8,'X',1.25); for(const s of [-4.5,-3.3,-2.2,-1.1,0,1.1,2.2,3.3,4.5]) bx(F0+.03,F0+.1,0,2.95,s-.04,s+.04,0x5d666e); bx(F0+.03,F0+.14,2.75,3.0,-4.6,4.6,0x4a5158); for(const [s,c] of [[-2.2,0x2f9a4a],[2.2,0xc8352b]]) bx(F0+.15,F0+.15,2.78,2.97,s-.7,s+.7,c,'X',1.2);
  for(let s=-18.8;s<20;s+=3.9) for(let f=3;f<F1-2;f+=5.2) bx(f,f+3.9,H-.09,H-.03,s-.13,s+.13,0xffffff,'yxXzZ',1.7);
  // regály: tri krátke steny medzi úsekmi, päť poličiek po oboch stranách
  const GO=[-11.5,-7.6,-3.7,.2,8.2,12.1,16], g0=13, g1=25; S.go=GO; for(const s of GO){ solid(g0,g1,s-.5,s+.5,2.6); bx(g0,g1,0,1.85,s-.03,s+.03,0xb9bdc0,'zZY'); for(const f of [g0,g1]) bx(f-.03,f+.03,0,1.95,s-.5,s+.5,0xd5d8da); bx(g0,g1,0,.14,s-.48,s+.48,0x5d6266,'zZ');
    for(let k=0;k<5;k++){ const yb=.14+k*.36, d=k? .36 : .46; bx(g0+.03,g1-.03,yb-.02,yb,s-d-.02,s+d+.02,0xe4e6e6,'zZYy'); bx(g0+.03,g1-.03,yb-.055,yb-.005,s-d-.03,s-d-.03,k===3? 0xf2c52a : 0xf7f7f3,'z'); bx(g0+.03,g1-.03,yb-.055,yb-.005,s+d+.03,s+d+.03,k===1? 0xf2c52a : 0xf7f7f3,'Z'); for(let f=g0+.4;f<g1;f+=.9){ const e=f+rnd()*.3; bx(e,e+.09,yb-.05,yb-.01,s-d-.034,s-d-.034,0xc8352b,'z'); bx(e,e+.09,yb-.05,yb-.01,s+d+.034,s+d+.034,0xc8352b,'Z'); }
      stpGoods(B,g0+.08,g1-.08,yb,d-.05,s+d,1,.3,rnd); stpGoods(B,g0+.08,g1-.08,yb,d-.05,s-d,-1,.3,rnd,s===.2 && k===2? [18.2,19.7] : null); } }
  for(const [i,s] of GO.entries()){ solid(g0-.62,g0,s-.45,s+.45,1.3); bx(g0-.6,g0-.02,0,.13,s-.44,s+.44,0xa9773f); const C=STP_PAL[(i*5+2)%12]; for(let k=0;k<4-(i%2);k++) for(let u=0;u<2;u++) for(let v=0;v<3;v++){ if(k===3-(i%2) && (u+v+i)%3===0) continue; const a=g0-.58+u*.28, z=s-.42+v*.285, y0=.14+k*.3; bx(a,a+.26,y0,y0+.285,z,z+.27,C[0],'xXYzZ',.9+.12*rnd()); bx(a-.003,a-.003,y0+.09,y0+.2,z+.05,z+.22,C[1],'x'); } }
  // chladničky po celej zadnej stene
  solid(F1-1,F1,-W,W,2.3); bx(F1-.95,F1-.95,2.05,2.35,-W+.3,W-.3,0x1f4f9e,'x',1.1); bx(F1-.95,F1,2.35,2.35,-W+.3,W-.3,0xd5d8da,'Y'); bx(F1-.12,F1-.12,.35,2.05,-W+.3,W-.3,0xe8f3fb,'x',1.12); bx(F1-.95,F1-.95,0,.35,-W+.3,W-.3,0xe6e8ea,'x'); bx(F1-.95,F1-.1,.35,.35,-W+.3,W-.3,0xf4f8fb,'Y');
  for(let s=-W+.3;s<W-.2;s+=2.07) bx(F1-.97,F1-.1,0,2.35,s-.03,s+.03,0xc9ced2,'xzZ'); { const Z={ p:[], c:[] }; for(let k=0;k<4;k++){ const yb=.36+k*.42; if(k) bx(F1-.8,F1-.12,yb-.025,yb,-W+.3,W-.3,0xf4f8fb,'xYy'); stpGoods(Z,-W+.4,W-.4,yb,.4,-(F1-.78),1,.34,rnd); } for(let i=0;i<Z.p.length;i+=3){ B.p.push(-Z.p[i+2],Z.p[i+1],Z.p[i]); B.c.push(Z.c[i]*1.05,Z.c[i+1]*1.05,Z.c[i+2]*1.05); } }
  // pekáreň pri ľavej stene: drevený regál, koše zívajú prázdnotou
  solid(5.2,12.2,-W,-W+.95,2.2); bx(5.2,12.2,0,2.2,-W+.03,-W+.12,0x8a5a2c,'Z'); for(const f of [5.2,8.7,12.2]) bx(f-.05,f+.05,0,2.25,-W+.02,-W+.92,0xa9773f); for(let k=0;k<4;k++){ const yb=.5+k*.45; bx(5.2,12.2,yb-.04,yb,-W+.1,-W+.9,0xc08a4c,'ZYy'); for(let q=0;q<8;q++){ const f=5.35+q*.86+(q>3? .1 : 0); bx(f,f+.66,yb,yb+.13,-W+.22,-W+.8,0xd9b27a,'xXzZ'); bx(f+.03,f+.63,yb+.02,yb+.02,-W+.25,-W+.77,0x8a6236,'Y'); if((q*3+k)%7===2) for(let e=0;e<2;e++) bx(f+.12+e*.2,f+.27+e*.2,yb+.02,yb+.09,-W+.4,-W+.58,0xd89a4a); bx(f+.2,f+.46,yb-.035,yb+.05,-W+.91,-W+.91,0xffffff,'Z'); } }
  // ovocie a zelenina: tri ostrovčeky s debničkami
  for(const f of [15,18.6,22.2]){ solid(f,f+2.6,-18.6,-15.6,1); bx(f,f+2.6,0,.62,-18.6,-15.6,0x2f7a46,'xXzZ'); for(let i=0;i<4;i++) for(let j=0;j<2;j++){ const a=f+.04+i*.64, z=-18.56+j*1.5, c=[[0xc8352b,0xe0a52a],[0xf0c83a,0xe8b830],[0x5a9a3a,0x7ab04a],[0xe07a2a,0xd86a1a],[0x8a3a6a,0x6a2a5a],[0xc9a06a,0xb88a54],[0xd8443a,0xb8302a],[0x9ac04a,0x86b03a]][(i*2+j+(f|0))%8]; bx(a,a+.58,.62,.84,z,z+1.44,0xb98a50,'xXzZ',.95); for(let u=0;u<4;u++) for(let v=0;v<9;v++) stpCyl(B,a+.09+u*.133,z+.09+v*.157,.72,.86+.05*rnd(),.07,c[(u+v)&1],6); } }
  // akčné koše v strednej uličke: zváračky, neoprény, člny
  for(let q=0;q<7;q++){ const f=13.4+q*1.62; solid(f,f+1.35,3.6,4.8,.9); for(const [a,b] of [[f,3.6],[f+1.31,3.6],[f,4.76],[f+1.31,4.76]]) bx(a,a+.04,0,.9,b,b+.04,0x9aa0a6); for(const e of [.25,.5,.86]){ bx(f,f+1.35,e,e+.03,3.6,3.62,0xb9bdc0,'zZ'); bx(f,f+1.35,e,e+.03,4.78,4.8,0xb9bdc0,'zZ'); bx(f,f+.02,e,e+.03,3.6,4.8,0xb9bdc0,'xX'); bx(f+1.33,f+1.35,e,e+.03,3.6,4.8,0xb9bdc0,'xX'); } bx(f+.02,f+1.33,.22,.24,3.62,4.78,0xd5d8da,'Y');
    for(let u=0;u<3;u++) for(let v=0;v<3;v++){ const a=f+.07+u*.42, z=3.67+v*.38, c=[[0xe07a2a,0x2a2d32],[0x1d1f24,0x3a8fb0],[0x2f5fa8,0xf2c52a],[0x2f7a46,0xd9d4c6]][q%4], h=.6+.3*rnd(); bx(a,a+.38,.24,h,z,z+.34,c[(u+v)&1]); bx(a+.06,a+.32,h+.002,h+.002,z+.06,z+.28,c[(u+v+1)&1],'Y'); } }
  // nápoje na paletách pri pravej stene
  for(let q=0;q<5;q++){ const f=11.5+q*3.3; solid(f,f+2.6,W-1.7,W,1.5); bx(f,f+2.6,0,.14,W-1.7,W-.1,0xa9773f); for(let u=0;u<6;u++) for(let v=0;v<4;v++) for(let k=0;k<4-((u+v+q)%3===0? 1 : 0);k++) bx(f+.03+u*.425,f+.43+u*.425,.15+k*.33,.46+k*.33,W-1.66+v*.4,W-1.29+v*.4,[0x3a8fb0,0xc8352b,0x5a9a3a,0xe0a52a,0x9ad0e6][(q+(k>1? 1 : 0))%5],'xYzZ',.9+.12*rnd()); }
  // pokladne: pás, konzola, číslo na stĺpiku; otvorená je len prvá, neskôr tretia
  S.reg=[3.4,6.4,9.4,12.4,15.4]; S.lamp=[]; for(const [i,s] of S.reg.entries()){ solid(5.2,9.6,s-.6,s+.62,1.15); bx(5.2,9.6,0,.86,s-.55,s+.05,0xc9ced2); bx(6.9,9.55,.86,.9,s-.5,s,0x24272b,'Yx'); bx(5.25,6.8,.86,.89,s-.5,s,0xaeb4ba,'Y'); bx(5.6,7.2,.0,1.0,s+.5,s+.6,0x1f4f9e); bx(6.5,6.7,.9,1.35,s-.02,s+.02,0x33383d); bx(6.42,6.78,1.2,1.45,s-.06,s-.02,0x1a1d21); bx(6.0,6.9,.42,.5,s+.12,s+.45,0x2f3338); bx(9.45,9.52,.9,2.6,s-.52,s-.46,0x9aa0a6);
    for(let q=0;q<3;q++) bx(7.3+q*.7,7.5+q*.7,.905,.98+.14*rnd(),s-.42,s-.24+.1*rnd(),STP_PAL[(i*3+q)%12][0]); }
  solid(F0,10.2,.95,1.1,1.05); for(const h of [.35,.7,1.02]) bx(F0,10.2,h,h+.04,1.0,1.04,0x9aa0a6); for(let f=1;f<10.3;f+=1.53) bx(f,f+.05,0,1.05,1,1.05,0x9aa0a6);            // zábradlie medzi vchodom a pokladňami
  solid(3.6,3.7,1.05,1.32,1.5); solid(3.6,3.7,4.1,4.4,1.5); for(const [a,b] of [[1.05,1.32],[4.1,4.4]]){ bx(3.55,3.95,0,1.5,a,b,0xe6e8ea); bx(3.53,3.97,1.5,1.56,a-.02,b+.02,0xc8352b); }            // brány so senzorom pri východe
  // obvod
  solid(-.4,F0,-W-.5,W+.5,H); solid(F1,F1+.5,-W-.5,W+.5,H); solid(F0,F1,-W-.5,-W,H); solid(F0,F1,W,W+.5,H);
  const G=new THREE.Group(), m=new THREE.MeshBasicMaterial({ vertexColors:true }); m.userData.glow=true; const main=new THREE.Mesh(stpGeo(B),m); G.add(main);
  // podlaha: dlaždice so škárami
  { const tx=new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ g.fillStyle='#d9d6cd'; g.fillRect(0,0,w,h); for(let i=0;i<900;i++){ g.fillStyle=i%2? 'rgba(120,112,96,.10)' : 'rgba(255,255,255,.16)'; g.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*3,2); } g.strokeStyle='#bdb8ab'; g.lineWidth=2; for(let k=0;k<=4;k++){ g.strokeRect(0,k*64,w,64); g.strokeRect(k*64,0,64,h); } })); tx.wrapS=tx.wrapT=THREE.RepeatWrapping; const p=new THREE.PlaneGeometry(F1-F0,2*W), u=p.attributes.uv; for(let i=0;i<u.count;i++) u.setXY(i,u.getX(i)*(F1-F0)/2.4,u.getY(i)*2*W/2.4); p.rotateX(-Math.PI/2); const fm=new THREE.MeshBasicMaterial({ map:tx }); fm.userData.glow=true; const f=new THREE.Mesh(p,fm); f.position.set((F0+F1)/2,0,0); G.add(f); }
  // tabule: jeden atlas
  { const T=[['PEKÁREŇ','#7a4a20','#fff3d8'],['OVOCIE A ZELENINA','#2f7a46','#ffffff'],['MLIEČNE VÝROBKY A MÄSO','#1f4f9e','#ffffff'],['AKCIA TÝŽDŇA','#f2c52a','#b3201a','zváračka · neoprén · nafukovací čln'],['KONZERVY A PAŠTÉTY','#1f4f9e','#ffffff'],['POKLADNE','#1f4f9e','#f2c52a'],['PAŠTÉTA 0,59','#f2c52a','#b3201a','posledný kus'],['ŠUNKA 7,99','#ffffff','#b3201a','100 g · akcia']], tx=stpSignTex(T), mt=new THREE.MeshBasicMaterial({ map:tx, side:THREE.DoubleSide }); mt.userData.glow=true;
    const sg=(i,w,h,f,yy,s,ry)=>{ const p=new THREE.PlaneGeometry(w,h), u=p.attributes.uv; for(let k=0;k<4;k++) u.setY(k,1-(i+1-u.getY(k))/8); const q=new THREE.Mesh(p,mt); q.position.set(f,yy,s); q.rotation.y=ry; G.add(q); return q; };
    sg(0,4,.5,8.7,2.6,-W+.5,0); sg(1,4,.5,14.2,3.15,-17.1,-Math.PI/2); sg(2,6,.75,F1-1.0,2.75,-7,-Math.PI/2); sg(2,6,.75,F1-1.0,2.75,9,-Math.PI/2); sg(3,3.6,.62,13.1,2.75,4.2,-Math.PI/2); sg(3,3.6,.62,19,2.75,4.2,-Math.PI/2); sg(4,2.4,.32,12.9,2.35,.2,-Math.PI/2); sg(5,5,.62,10,3.05,9.4,Math.PI/2); sg(6,.5,.11,18.95,.80,-.21,Math.PI); sg(7,.62,.13,F1-.99,1.24,-3.1,-Math.PI/2); S.signs=sg; }
  // posledná paštéta v regáli
  { const c={ p:[], c:[] }; stpCyl(c,0,0,0,.05,.055,0xc83a2a,12,0xe8c860); S.can=new THREE.Mesh(stpGeo(c),m); S.can.position.set(18.95,.862,-.1); G.add(S.can); }
  // čísla pokladní: svieti len otvorená
  for(const [i,s] of S.reg.entries()){ const tx=new THREE.CanvasTexture(texCanvas(64,64,(g,w,h)=>{ g.fillStyle='#fff'; g.fillRect(0,0,w,h); g.fillStyle='#14202e'; g.font='900 52px Segoe UI, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(String(i+1),32,36); })), q=new THREE.Mesh(new THREE.BoxGeometry(.1,.36,.36),new THREE.MeshBasicMaterial({ map:tx })); q.material.userData.glow=true; q.position.set(9.48,2.72,s-.49); G.add(q); S.lamp.push(q);
    if(i){ const c={ p:[], c:[] }; stpBox(c,9.7,9.73,.76,.84,s-1.76,s-.6,0xc8352b,'xXYy',1.1); const z=new THREE.Mesh(stpGeo(c),m); G.add(z); S.bars[i]=z; } }
  // tiene pod nohami: stenové svetlo tiene nevrhá, bez škvrny by ľudia vyzerali, že sa vznášajú
  { const tx=new THREE.CanvasTexture(texCanvas(64,64,(g,w,h)=>{ const q=g.createRadialGradient(32,32,3,32,32,31); q.addColorStop(0,'rgba(20,18,14,.5)'); q.addColorStop(1,'rgba(20,18,14,0)'); g.fillStyle=q; g.fillRect(0,0,w,h); })), p=new THREE.PlaneGeometry(1,.8); p.rotateX(-Math.PI/2); const q=S.blob=new THREE.InstancedMesh(p,new THREE.MeshBasicMaterial({ map:tx, transparent:true, depthWrite:false }),32); q.material.userData.glow=true; q.frustumCulled=false; q.count=0; q.renderOrder=1; G.add(q); }
  const c0=stpLid(0,0); G.position.set(c0.x,S.y+ROAD_Y,c0.z); G.rotation.y=-L.h; G.visible=false; G.name='Lidl – interiér'; scene.add(G); S.G=G; stpLidOpen(0);
  { const P=[[F0,-W],[F1,-W],[F1,W],[F0,W]].map(q=>stpLid(q[0],q[1])), X=P.map(p=>p.x), Z=P.map(p=>p.z), c=stpLid((F0+F1)/2,0); SURF_PADS.push({ pts:P, y:S.y, cx:c.x, cz:c.z, x0:Math.min(...X), x1:Math.max(...X), z0:Math.min(...Z), z1:Math.max(...Z) }); }
  console.log('Lidl zvnútra: '+(B.p.length/9|0)+' trojuholníkov za '+(performance.now()-t0|0)+' ms');
}
// ktorá pokladňa je otvorená (i), ostatné majú číslo zhasnuté
function stpLidOpen(i){ STP.cash=i; STP.lamp.forEach((q,k)=>q.material.color.setHex(k===i? 0x9af0a8 : 0x6a7076)); STP.bars.forEach((q,k)=>{ if(q) q.visible=k!==i; }); }
function stpLidWalls(on){ const S=STP; for(const b of S.sol) b.ghost=b.noRender=!on; if(on){ S.nr=S.b.noRender; S.b.ghost=S.b.noRender=true; } else { S.b.ghost=false; S.b.noRender=S.nr; } }
function stpDing(L){ if(!audio.ctx || audio.muted) return; const c=audio.ctx, t0=c.currentTime+.02; for(const [f,a,d,v] of L){ const o=c.createOscillator(), g=c.createGain(); o.type='sine'; o.frequency.value=f; g.gain.setValueAtTime(0,t0+a); g.gain.linearRampToValueAtTime(v||.05,t0+a+.01); g.gain.exponentialRampToValueAtTime(.0006,t0+a+d); o.connect(g); g.connect(audio.master); o.start(t0+a); o.stop(t0+a+d+.03); } }
// hráč na miesto [f, s] v predajni alebo pred ňou
function stpStand(f, s, out){ const p=stpLid(f,s), h=STP_LID.h+(out? Math.PI : 0), F=FOOT; car.x=p.x; car.z=p.z; car.vx=car.vz=F.vx=F.vz=0; car.y= STP.in? STP.y : stoSpotY(p.x,p.z); car.h=h; Object.assign(F,{ aim:h, body:h, pitch:-.1, air:false, vy:0 }); camPos.set(p.x-Math.cos(h)*3,car.y+2.2,p.z-Math.sin(h)*3); }
async function stpLidEnter(quick){ const S=STP; if(S.in || S.busy) return; S.busy=true; try{ await stoFade(true); stpLidBuild(); stpLidOn(); stpStand(2.1,-STP_LID.door); stpDing([[880,0,.5],[659,.24,.8]]); await stoWait0(.12); }finally{ S.busy=false; stoFade(false); } }
async function stpLidLeave(){ const S=STP; if(!S.in || S.busy) return; S.busy=true; const s=stpLidQ(car.x,car.z).s>0? STP_LID.door : -STP_LID.door; try{ await stoFade(true); stpLidOff(); stpStand(-1.9,s,true); await stoWait0(.1); }finally{ S.busy=false; stoFade(false); } }
function stoWait0(t){ return new Promise(r=>setTimeout(r,t*1000)); }
/* Hráč je v interiéri: menovky miest sa schovajú a dohľad kamery skráti. top = výška stropu pre kameru, step = krok interiéru každú snímku, leave = ako hráča
   dostať von, keď sa misia preruší. Druhý interiér je fabrika (story-factory.js). */
function stpInside(on, top, step, leave){ const S=STP; S.in=on; S.top=top; S.step=step; S.leave=leave; for(const l of LABELS) l.material.opacity= on || STO.cine? 0 : 1; camera.far= on? 85 : satTileFar(); camera.updateProjectionMatrix(); }
function stpLidOn(){ const S=STP; stpInside(true,S.y+STP_LID.H,stpLidStep,()=>{ stpLidOff(); if(FOOT.on) stpStand(-1.9,STP_LID.door,true); }); S.G.visible=true; S.can.visible=true; S.scan=true; S.mu=0; S.lock=''; stpLidOpen(0); stpLidWalls(true); }
function stpLidOff(){ const S=STP; if(!S.in || S.step!==stpLidStep) return; S.G.visible=false; stpLidWalls(false); stpCrowdClear(); stpInside(false); }
function stpCrowdClear(){ for(const A of STP.men) actFree(A); STP.men.length=0; STP.q=null; }
function stpMan(i, f, s, a, mode){ const A=actMake(STO_LOOKS.cit(i)), p=stpLid(f,s); actPut(A,p.x,p.z,STP_LID.h+(a||0)); A.mode=mode||'idle'; STP.men.push(A); return A; }
/* Rad pri pokladni: ľudia stoja na miestach stpQPos(pokladňa, poradie), po čase sa prvý zaplatí a odíde, ostatní sa posunú. */
function stpQPos(i, k){ const s=STP.reg[i]-1.15; return k<4? [6.9+k*.98,s] : [11.35,s-(k-3)*.95]; }
function stpQueue(n, first){ const L=[]; for(let k=0;k<n;k++){ const [f,s]=stpQPos(STP.cash,k); if(!k && first){ const p=stpLid(f,s); actPut(first,p.x,p.z,STP_LID.h+Math.PI); L.push(first); continue; } const A=stpMan(k*3+1,f,s,k<4? Math.PI : Math.PI/2); if(k%3===1) actHold(A,actProp('bag'),-1); L.push(A); } return STP.q={ L, i:STP.cash }; }
// miesto v rade s poradím k ako bod mapy; h = kam sa stojaci pozerá
function stpQSpot(k){ const [f,s]=stpQPos(STP.cash,k), p=stpLid(f,s); p.y=STP.y; p.h=STP_LID.h+(k<4? Math.PI : Math.PI/2); return p; }
function stpQueueMove(run){ const Q=STP.q, o=Q.i; Q.i=STP.cash; Q.L.forEach((A,k)=>{ const [f,s]=stpQPos(STP.cash,k), q=stpLidQ(A.x,A.z), P=[]; A.look=null; if(o!==STP.cash || Math.abs(q.s-s)>1.2){ if(q.f<10.4) P.push(stpLid(10.6,q.s)); if(k<4) P.push(stpLid(10.6,s)); } P.push(stpLid(f,s)); actGo(A,P,run? 3.1+(k*7%5)*.22 : 1.1,B=>{ B.h=STP_LID.h+(k<4? Math.PI : Math.PI/2); }); }); }
function stpQueueNext(){ const Q=STP.q, A=Q.L.shift(); if(A){ const s=STP.reg[STP.cash]-1.15; actGo(A,[stpLid(4.6,s),stpLid(2.6,STP_LID.door),stpLid(1.1,STP_LID.door)],1.35,B=>{ B.g.visible=false; }); } stpQueueMove(); stpDing([[1318,0,.12,.03]]); }
/* Tichá hudba z reproduktorov v strope (bossa nova, štyri takty dokola) a pípanie pokladne */
const STP_MU=[[131,[262,330,392,494],[784,0,659,0,587,659,0,494]],[110,[220,262,330,392],[523,0,587,0,659,0,440,0]],[147,[262,294,349,440],[698,0,587,0,523,587,0,440]],[98,[247,294,349,392],[494,0,587,0,698,0,659,587]]];
function stpMuzak(){
  const S=STP, c=audio.ctx; if(!c || audio.muted || c.state!=='running') return; if(!S.mu || S.mu<c.currentTime) S.mu=c.currentTime+.08; if(S.mu>c.currentTime+.4) return; const B=STP_MU[S.muI++%4], t0=S.mu, q=.27; S.mu=t0+q*8;
  const n=(f,t,d,v,ty)=>{ const o=c.createOscillator(), g=c.createGain(); o.type=ty; o.frequency.value=f; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.015); g.gain.exponentialRampToValueAtTime(.0004,t+d); o.connect(g); g.connect(audio.master); o.start(t); o.stop(t+d+.03); };
  for(const k of [0,3,4,7]) n(B[0]/(k===3 || k===7? 1.335 : 1),t0+k*q,.34,.016,'triangle'); for(const k of [0,3,6]) for(const f of B[1]) n(f,t0+k*q,.3,.0045,'triangle'); B[2].forEach((f,k)=>{ if(f && S.muI%8<6) n(f,t0+k*q,.42,.0065,'sine'); });
}
function stpUpdate(dt){
  const S=STP; stiGate(); if(S.msgT>0) S.msgT-=dt; if(HIST.on) return; if(S.in){ S.step(dt); return; }
  if(!FOOT.on || state!=='drive' || S.busy || Math.abs(car.x-STP_LID.x)>14 || Math.abs(car.z-STP_LID.z)>14) return; const q=stpLidQ(car.x,car.z), open=!STO.on && !POLICE.on && DN.N<=.35; if(open && !S.hint && Math.abs(q.s)<11){ S.hint=true; showMsg('🛒 Do predajne sa dá vojsť – prejdi dverami',2600); }
  if(q.f<-1.3 || q.f>.6 || Math.abs(q.s)>4.4 || FOOT.vx*Math.cos(STP_LID.h)+FOOT.vz*Math.sin(STP_LID.h)<.3) return;
  const why= STO.on? (S.allow? '' : ' ') : POLICE.on? 'S políciou v pätách ťa dnu nepustia' : DN.N>.35? 'Zatvorené – príď cez deň' : ''; if(why){ if(why!==' ' && S.msgT<=0){ S.msgT=4; showMsg('🛒 '+why,1900); } return; }
  stpLidEnter().then(()=>{ if(STO.on || !S.in) return; stpQueue(5); stpShoppers(); const A=actMake(STP_CASH); stpCashier(A); S.men.push(A); });
}
const STP_CASH={ fem:true, shirt:0x1f4f9e, pants:0x23262c, skin:0xe6b994, hair:0x5a3a20, hs:'hairB', torso:'torsoF' };
function stpCashier(A){ const p=stpLid(6.4,STP.reg[STP.cash]+.3); actPut(A,p.x,p.z,STP_LID.h-Math.PI/2); A.mode='sit'; return A; }
function stpShoppers(){ return [[2,14.5,-9.6,0],[5,22,-1.7,Math.PI/2],[8,27,6.1,0],[4,16.8,-14.4,Math.PI/2],[11,20,10.1,-Math.PI/2]].map(q=>{ const A=stpMan(...q); A.sh=q[2]; A.wt=2+Math.random()*5; return A; }); }
const _stpM=new THREE.Matrix4();
function stpLidStep(dt){
  const S=STP, L=STP_LID, q=stpLidQ(car.x,car.z); if(!FOOT.on || q.f<-3 || q.f>L.f1+3 || Math.abs(q.s)>L.w+3){ stpLidOff(); return; }
  if(state!=='drive' && state!=='cine') return; for(const A of S.men) if(A.g.visible) actStep(A,dt); stpMuzak(); if(S.scan && (S.scT-=dt)<=0){ S.scT=1.1+Math.random()*3.2; const d=Math.hypot(q.f-6.4,q.s-S.reg[S.cash]); stpDing([[1244,0,.11,.05/(1+d*.12)]]); }
  // ľuďom sa treba vyhnúť; škvrny pod nohami
  for(const A of S.men) if(A.sh && !A.path && state==='drive' && (A.wt-=dt)<=0){ A.wt=3+Math.random()*7; actGo(A,[stpLid(13.6+Math.random()*13,A.sh)],.9,B=>{ if(B.sh) B.h=L.h+(Math.random()<.5? 1 : -1)*Math.PI/2; }); }      // nakupujúci chodia po svojej uličke a pozerajú do regálov
  let n=0; for(const A of S.men.concat(STO.men)) if(A.g.visible){ const dx=car.x-A.x, dz=car.z-A.z, d=Math.hypot(dx,dz); if(d<.55 && d>.001 && state==='drive'){ car.x+=dx/d*(.55-d); car.z+=dz/d*(.55-d); } if(n<31){ const g=stpLidQ(A.x,A.z); S.blob.setMatrixAt(n++,_stpM.makeTranslation(g.f,.012,g.s)); } }
  if(state==='drive') S.blob.setMatrixAt(n++,_stpM.makeTranslation(q.f,.012,q.s)); S.blob.count=n; S.blob.instanceMatrix.needsUpdate=true;
  if(state!=='drive' || S.busy || q.f>1.45 || Math.abs(q.s)>4.4 || FOOT.vx*Math.cos(L.h)+FOOT.vz*Math.sin(L.h)>-.3) return; if(S.lock){ if(S.msgT<=0){ S.msgT=5; showMsg(S.lock,2000); } return; } stpLidLeave();
}
// kamera pešieho hráča pod stropom interiéru
function stpCamClamp(v){ if(!STP.in) return; v.y=Math.min(v.y,STP.top-.25); if(SRM.on) srmCam(v); }
// upratanie po misii: hráč nesmie ostať v zatvorenej predajni ani vo fabrike
function stpClean(){ const S=STP; S.allow=S.fight=false; if(S.paint){ S.paint.m.color.setHex(S.paint.c); S.paint=null; } if(S.in) S.leave(); }
