'use strict';
// Pamätníky okolia podľa fotiek (Wikimedia Commons) a ortofota ZBGIS:
//  - Šiklóš na vrchu Vápnik pri Mýtnych Ludanoch (OSM „Rozhľadňa Šiklóš“, 48.182837 N, 18.643163 E): betónový pamätník
//    tvaru pravouhlého trojuholníka – zvislá hrana na západe (~12 m), šikmá hrana k východu je schodisko na vyhliadku,
//    v stene oblúkový otvor, navrchu plošinka s anténami. Rozmery a natočenie z ortofota (11 m dlhý, ~1,8 m široký).
//  - Tank T-34-85 s číslom 253 v Kalnej nad Hronom (OSM historic=tank, 48.201517 N, 18.523911 E) na nízkom betónovom
//    podstavci pri galérii neďaleko Hrona; hlaveň mieri na západ (fotky + ortofoto).
// Sídlisko Vinohrady (Levice): paneláky dvojfarebne – spodné poschodia biele, horné bordové / okrové (vinohradyMark, bldEmit).

// --- Šiklóš ---
const SIKLOS_K=2;          // zväčšenie oproti odhadu z ortofota a fotky (na želanie používateľa; schody a zábradlie ostávajú v ľudskej mierke)
const SIKLOS_CLEAR=38;     // m – čistina okolo pamätníka (les OSM aj stromy DMP)
function siklosClearTrees(){
  const c=project(48.182837,18.643163);
  FOREST_CLEAR.push({ x:c.x, z:c.z, r:SIKLOS_CLEAR });
  if(WORLD.treeGrid) for(const a of WORLD.treeGrid.m.values()) for(let i=a.length-1;i>=0;i--) if(Math.hypot(a[i].x-c.x,a[i].z-c.z)<=SIKLOS_CLEAR) a.splice(i,1);
  if(typeof TILES!=='undefined' && TILES.list) tilesInRect(c.x-SIKLOS_CLEAR,c.x+SIKLOS_CLEAR,c.z-SIKLOS_CLEAR,c.z+SIKLOS_CLEAR,T=>{ if(T.trees) T.trees=T.trees.filter(t=>Math.hypot(t.x-c.x,t.z-c.z)>SIKLOS_CLEAR); });
}
function buildSiklos(){
  const c=project(48.182837,18.643163), K=SIKLOS_K;
  // os pamätníka: od zvislej hrany (3,6·K m západne od bodu OSM) k päte schodiska, mierne na sever
  const ux=245/Math.hypot(245,18), uz=-18/Math.hypot(245,18), L=11.2*K, H=12*K, Wd=1.8*K;
  const x0=c.x-ux*3.6*K, z0=c.z-uz*3.6*K;
  let gy=1e9; for(let s=0;s<=L;s+=2) gy=Math.min(gy,groundH(x0+ux*s,z0+uz*s));
  const conc=new THREE.MeshLambertMaterial({ color:0xd2cec4 }), dark=new THREE.MeshLambertMaterial({ color:0x8f8a80 }), steel=new THREE.MeshLambertMaterial({ color:0x5a5f63 });
  const G=new THREE.Group(); G.position.set(x0,gy-.3,z0); G.rotation.y=Math.atan2(-uz,ux);   // lokálne +x = smer k päte schodiska
  // stena: trojuholník (0,0)–(L,0)–(0,H) s oblúkovým otvorom; vytiahnutá na šírku (lokálne z)
  const sh=new THREE.Shape(); sh.moveTo(0,0); sh.lineTo(L,0); sh.lineTo(1.0*K,H); sh.lineTo(0,H); sh.lineTo(0,0);
  const hole=new THREE.Path(); const ha=1.9*K, hb=5.6*K, hh=6.4*K;   // otvor: lomený oblúk (podľa fotky)
  hole.moveTo(ha,0.3); hole.lineTo(hb,0.3); hole.quadraticCurveTo(hb-.4*K,hh*.75,(ha+hb)/2-.3*K,hh); hole.quadraticCurveTo(ha+.1*K,hh*.7,ha,0.3);
  sh.holes.push(hole);
  const wg=new THREE.ExtrudeGeometry(sh,{ depth:Wd, bevelEnabled:false, curveSegments:10 }); wg.translate(0,0,-Wd/2);
  const wall=new THREE.Mesh(wg,conc); wall.castShadow=true; wall.receiveShadow=true; G.add(wall);
  // schody po šikmej hrane (od päty po plošinu), zábradlie po oboch stranách
  const P1=1*K, n=Math.round(H/.2), slope=Math.atan2(H,L-P1);
  for(let i=0;i<n;i++){ const t=(i+.5)/n, x=L-(L-P1)*t, y=H*t;
    const st=new THREE.Mesh(new THREE.BoxGeometry((L-P1)/n+.02,.06,Wd-.1),dark); st.position.set(x,y+.03,0); G.add(st); }
  for(const s of [-1,1]){
    const len=Math.hypot(L-P1,H), rail=new THREE.Mesh(new THREE.BoxGeometry(len,.05,.05),steel);
    rail.position.set((L+P1)/2,H/2+1.0,s*(Wd/2-.05)); rail.rotation.z=-slope+Math.PI; G.add(rail);
    const NP=8*K; for(let k=0;k<=NP;k++){ const t=k/NP, p=new THREE.Mesh(new THREE.BoxGeometry(.04,1,.04),steel); p.position.set(L-(L-P1)*t,H*t+.5,s*(Wd/2-.05)); G.add(p); }
    const top=new THREE.Mesh(new THREE.BoxGeometry(P1+.2,.05,.05),steel); top.position.set(P1/2,H+1,s*(Wd/2-.05)); G.add(top);
  }
  const back=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,Wd),steel); back.position.set(.02,H+1,0); G.add(back);
  // antény na vrchu
  for(const [x,z,h] of [[.25*K,.5*K,3.2],[.4*K,-.4*K,2.4],[.15*K,0,4.2]]){ const a=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,h,5),steel); a.position.set(x,H+h/2,z); G.add(a); }
  const dish=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.12,12),new THREE.MeshLambertMaterial({ color:0xdedede })); dish.rotation.z=Math.PI/2; dish.position.set(-.1,H-1.2,0); G.add(dish);
  scene.add(G); G.userData.sat=true;   // vidno aj v satelitnom pohľade
  // kolízia: obdĺžnik pôdorysu
  const P=(s,w)=>({ x:x0+ux*s-uz*w, z:z0+uz*s+ux*w });
  const pts=[P(0,-Wd/2),P(L,-Wd/2),P(L,Wd/2),P(0,Wd/2)];
  const b={ pts, cx:x0+ux*L/2, cz:z0+uz*L/2, area:L*Wd, levels:0, type:'barrier', noRender:true, id:'siklos', rad:L/2+2, yT:gy+H };
  WORLD.buildings.push(b); WORLD.bldGrid.add(b.cx,b.cz,b);
}

// --- tank T-34-85 ---
// predok +z; rozmery: korba 6,1 × 3,0 m (s blatníkmi), výška 2,7 m, hlaveň 85 mm presahuje ~2 m pred korbu
function t34Model(){
  const g=new THREE.Group();
  const cv=texCanvas(256,128,c=>{ c.fillStyle='#4f5d3a'; c.fillRect(0,0,256,128);
    let s=11; const r=()=>{ s=(s*16807)%2147483647; return s/2147483647; };
    for(let i=0;i<14;i++){ c.fillStyle= r()<.5? 'rgba(120,70,50,.45)' : 'rgba(80,95,60,.6)'; c.beginPath(); c.ellipse(r()*256,r()*128,10+r()*24,6+r()*14,r()*3,0,Math.PI*2); c.fill(); } });
  const tex=new THREE.CanvasTexture(cv); tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  const paint=new THREE.MeshLambertMaterial({ map:tex }), dark=new THREE.MeshLambertMaterial({ color:0x2e3328 }), wheelM=new THREE.MeshLambertMaterial({ color:0x48553a }), rubber=new THREE.MeshLambertMaterial({ color:0x222222 });
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); if(rx) o.rotation.x=rx; if(ry) o.rotation.y=ry; if(rz) o.rotation.z=rz; o.castShadow=true; g.add(o); return o; };
  // korba: bočný profil (z, y) so šikmým čelom a zadkom, vytiahnutý na šírku 2,4 m
  const hs=new THREE.Shape([[-3.0,.45],[2.15,.45],[3.05,1.0],[2.35,1.5],[-2.55,1.5],[-3.0,1.05]].map(p=>new THREE.Vector2(p[0],p[1])));
  const hg=new THREE.ExtrudeGeometry(hs,{ depth:2.4, bevelEnabled:false }); hg.rotateY(-Math.PI/2); hg.translate(1.2,0,0);
  add(hg,paint,0,0,0);
  // šikmé boky nad pásmi (blatníky) a nadstavba
  for(const s of [-1,1]){ add(new THREE.BoxGeometry(.32,.06,5.9),paint,s*1.34,1.18,.05);
    const sp=add(new THREE.BoxGeometry(.05,.35,5.0),paint,s*1.22,1.32,0); sp.rotation.z=s*.7; }
  // pásy a 5 veľkých pojazdových kolies na stranu, hnacie koleso vzadu, napínacie vpredu
  for(const s of [-1,1]){
    add(new THREE.BoxGeometry(.5,.08,5.6),rubber,s*1.25,.04,0); add(new THREE.BoxGeometry(.5,.08,5.2),rubber,s*1.25,.92,-.05);
    for(let k=0;k<5;k++){ const z=-2.1+k*1.03; add(new THREE.CylinderGeometry(.41,.41,.42,18),wheelM,s*1.25,.43,z,0,0,Math.PI/2);
      add(new THREE.CylinderGeometry(.16,.16,.44,10),dark,s*1.25,.43,z,0,0,Math.PI/2); }
    add(new THREE.CylinderGeometry(.32,.32,.4,12),dark,s*1.25,.55,-2.75,0,0,Math.PI/2);
    add(new THREE.CylinderGeometry(.27,.27,.4,12),dark,s*1.25,.55,2.75,0,0,Math.PI/2);
    // zadné prídavné nádrže na boku
    add(new THREE.CylinderGeometry(.2,.2,1.0,12),paint,s*1.3,1.42,-2.3,Math.PI/2);
  }
  // veža (liata, zaoblená): zrezaný ihlan + kupola, poklop veliteľa, hlaveň s plášťom
  const tw=new THREE.Group(); tw.position.set(0,1.5,.35); g.add(tw);
  const tb=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.25,.72,12),paint); tb.scale.set(1,1,1.25); tb.position.y=.36; tb.castShadow=true; tw.add(tb);
  const cu=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.24,12),paint); cu.position.set(-.45,.84,-.45); tw.add(cu);
  const mant=new THREE.Mesh(new THREE.BoxGeometry(.7,.5,.4),paint); mant.position.set(0,.35,1.45); tw.add(mant);
  const gun=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,4.6,10),paint); gun.rotation.x=Math.PI/2; gun.position.set(0,.38,3.6); gun.castShadow=true; tw.add(gun);
  // číslo 253 na bokoch veže (biele, podľa fotky)
  const nc=texCanvas(256,128,c=>{ c.clearRect(0,0,256,128); c.fillStyle='#f2f2ec'; c.font='bold 96px sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText('253',128,68); });
  const nm=new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(nc), transparent:true, alphaTest:.3 });
  for(const s of [-1,1]){ const p=new THREE.Mesh(new THREE.PlaneGeometry(.9,.45),nm); p.position.set(s*1.16,.38,-.1); p.rotation.y=s*Math.PI/2; p.rotation.x=0; tw.add(p); }
  return g;
}
function buildT34Kalna(){
  const c=project(48.201517,18.523911), h=Math.PI;   // hlaveň na západ (−x)
  let gy=1e9; for(const [ox,oz] of [[-4,-2],[4,-2],[-4,2],[4,2],[0,0]]) gy=Math.min(gy,groundH(c.x+ox,c.z+oz));
  const G=new THREE.Group(); G.position.set(c.x,gy,c.z); G.rotation.y=Math.PI/2-h; scene.add(G);   // predok modelu (+z) = smer h
  const slab=new THREE.Mesh(new THREE.BoxGeometry(3.6,.45,7.2),new THREE.MeshLambertMaterial({ color:0xc9c4b8 })); slab.position.y=.1; slab.receiveShadow=true; G.add(slab);
  const T=t34Model(); T.position.y=.33; G.add(T);
  const fx=Math.cos(h), fz=Math.sin(h), P=(s,w)=>({ x:c.x+fx*s-fz*w, z:c.z+fz*s+fx*w });
  const b={ pts:[P(-3.6,-1.8),P(3.6,-1.8),P(3.6,1.8),P(-3.6,1.8)], cx:c.x, cz:c.z, area:26, levels:0, type:'barrier', noRender:true, id:'t34kalna', rad:5, yT:gy+3 };
  WORLD.buildings.push(b); WORLD.bldGrid.add(c.x,c.z,b);
}

// --- sídlisko Vinohrady (Levice): paneláky okolo bodu od používateľa (48.2154082 N, 18.6240723 E) ---
// farby podľa fotiek: spodná časť biela / svetlosivá, horné poschodia bordové alebo okrové (b.wallHex2 od poschodia b.split2)
const VINOHRADY={ lat:48.2154082, lon:18.6240723, r:420, schemes:[[0xeeece6,0x7d2a36,.6],[0xf1efe8,0xd5a050,.5],[0xe9e8e2,0x8a2f38,.6],[0xf0eee8,0xc9963e,.5],[0xf2f0ea,0xdb8a2e,.5]] };
function vinohradyMark(){
  const c=project(VINOHRADY.lat,VINOHRADY.lon); let n=0;
  for(const b of WORLD.buildings){ if(!b.pts || b.noRender || b.custom || Math.hypot(b.cx-c.x,b.cz-c.z)>VINOHRADY.r) continue;
    const st=buildingStyle(b,BLD_CEN)[0]; if(st!=='panel') continue;
    const S=VINOHRADY.schemes[hashStr(String(b.id))%VINOHRADY.schemes.length];
    b.wallHex=S[0]; b.wallHex2=S[1]; b.split2=S[2]; n++; }
  VINOHRADY.n=n; console.log('Sídlisko Vinohrady: '+n+' panelákov');
}
