'use strict';
// Levice 3D – Jadrová elektráreň Mochovce (pri Kalnej nad Hronom) na skutočnom mieste z OSM:
// 8 chladiacich veží v plnej veľkosti (hyperboloid 125 m, OSM shape=hyperboloid, betón z modelu veze.skp), para nad vežami
// blokov v prevádzke, 2 komíny 100 m (pruhy z modelu mochovce.skp), výšky a farby hlavných budov podľa leteckých fotiek
// (LLS ÚGKK SR v areáli elektrárne nie je). Zďaleka (> MOCH_NEAR) kreslí veže silueta na horizonte (sky.js).
const MOCH={ towers:[], chims:[], puffs:[], t:0, sil:[] };
const MOCH_NEAR=1700;   // m: bližšie skutočné veže, ďalej silueta na horizonte (za hmlou sa skutočné nedajú kresliť)
const MOCH_RED=0xb23b2f, MOCH_WHITE=0xecece8, MOCH_GREY=0xcfcfc8;
// výška nad terénom (m) a farba hlavných budov podľa OSM id – odhad z leteckých fotiek
const MOCH_BLD={
  294207973:[44,MOCH_WHITE],   // hlavný výrobný blok 3 a 4 (reaktorová budova, nová – biela)
  356040440:[44,MOCH_GREY],    // reaktorová budova blokov 1 a 2 (betón)
  356040435:[30,MOCH_RED],     // blok 1 a 2 – prístavby okolo reaktorovej budovy
  110430528:[28,MOCH_RED],     // strojovňa blokov 3 a 4 (červený vlnitý plech)
  356040438:[28,MOCH_RED],     // strojovňa blokov 1 a 2
  110430352:[24,MOCH_WHITE], 110430561:[22,MOCH_WHITE], 110430553:[22,MOCH_WHITE], 110430532:[20,MOCH_WHITE],
  110430453:[16,MOCH_WHITE],   // pomocné prevádzky (východ)
  110430587:[30,0x9c3428],     // administratívna budova (vysoká, červená)
  110430393:[12,MOCH_RED], 294207959:[10,MOCH_WHITE], 110430478:[14,MOCH_WHITE], 110430441:[14,MOCH_WHITE]
};
// areál elektrárne (herné metre) – tu sú budovy bielo-červené ako na fotkách
const MOCH_AREA={ x0:-11300, x1:-9900, z0:-6200, z1:-3800 };
function mochInArea(x,z){ const A=MOCH_AREA; return x>A.x0 && x<A.x1 && z>A.z0 && z<A.z1; }

// textúra z data/mochovce-tex.js (data URL → funguje aj offline zo súboru)
function mochTex(key, rx, ry){
  const t=new THREE.Texture(), src=window.LEVICE_MOCH_TEX && window.LEVICE_MOCH_TEX[key];
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx,ry);
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  if(src){ const im=new Image(); im.onload=()=>{ t.image=im; t.needsUpdate=true; }; im.src=src; }
  return t;
}
// hmla len slabší opar: veže musia byť vidieť aj za bežným dohľadom hmly (do MOCH_NEAR), farba ako silueta na horizonte
function mochHaze(m){
  m.onBeforeCompile=sh=>{ sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>',
    '#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(150.0,'+MOCH_NEAR.toFixed(1)+',fogDepth)*.45);\n#endif'); };
  m.customProgramCacheKey=()=>'mochHaze';
  return m;
}

// pred stavbou dlaždíc: veže a komíny z OSM, výšky a farby budov areálu
function mochInit(){
  if(!WORLD) return;
  for(const b of WORLD.buildings){
    if(b.man==='tower' && b.tower==='cooling'){
      b.custom='moch-tower'; let r=0; for(const p of b.pts) r=Math.max(r,Math.hypot(p.x-b.cx,p.z-b.cz));
      MOCH.towers.push({ b, x:b.cx, z:b.cz, r, h:b.hgt||125 }); continue; }
    if(!mochInArea(b.cx,b.cz)) continue;
    const M=MOCH_BLD[b.id], hs=hashStr(String(b.id));
    if(M){ b.lid={ h:M[0], rs:'flat', rh:0, across:false, towers:[] }; b.wallHex=M[1]; }
    else b.wallHex= hs%4===0? MOCH_RED : MOCH_WHITE;
  }
  for(const c of WORLD.chimneys||[]) if(c.h>=50) MOCH.chims.push(c);
}
// para stúpa z veží blokov v prevádzke (bloky 1, 2, 3 – južná štvorica a dve severné veže najbližšie k bloku 3)
function mochSteams(x,z){
  if(!MOCH.towers.length) return true;
  let best=null, bd=1e9; for(const T of MOCH.towers){ const d=Math.hypot(T.x-x,T.z-z); if(d<bd){ bd=d; best=T; } }
  return best.steam;
}

// hyperboloid podľa OSM: polomer päty r0, vrch r0·0,67, hrdlo vo ~76 % výšky
function mochTowerProfile(r0, H){
  const yw=H*.76, a=r0*.622, c=yw/Math.sqrt((r0/a)**2-1), out=[];
  const R=y=>a*Math.sqrt(1+((y-yw)/c)**2), y0=H*.065;      // plášť začína nad stĺpmi (otvor pre nasávanie vzduchu)
  for(let i=0;i<=26;i++){ const y=y0+(H-y0)*i/26; out.push(new THREE.Vector2(R(y),y)); }
  return { pts:out, y0, rb:R(y0) };
}
function buildMochovce(){
  if(!MOCH.towers.length) return;
  const conc=mochTex('concrete',14,1), outer=mochHaze(new THREE.MeshPhongMaterial({ map:conc, color:0xe4e2dc, shininess:0 }));
  const inner=mochHaze(new THREE.MeshPhongMaterial({ map:conc, color:0x8d8f8c, shininess:0, side:THREE.BackSide }));
  const colM=mochHaze(new THREE.MeshPhongMaterial({ color:0xb7b6b0, shininess:0 })), dark=mochHaze(new THREE.MeshPhongMaterial({ color:0x3c4043, shininess:0 }));
  const water=mochHaze(new THREE.MeshPhongMaterial({ color:0x47595e, shininess:40 }));
  // poradie veží: bloky 3+4 sú severnejšie (menšie z) – para z južnej štvorice a 2 severných najbližšie k bloku 3
  const north=MOCH.towers.filter(T=>T.z<-5000).sort((a,b)=>b.z-a.z);
  for(const T of MOCH.towers) T.steam= T.z>=-5000 || north.indexOf(T)<2;
  const lightMat=new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(texCanvas(32,32,g=>{ const gr=g.createRadialGradient(16,16,1,16,16,15);
    gr.addColorStop(0,'rgba(255,90,70,1)'); gr.addColorStop(.35,'rgba(255,40,30,.8)'); gr.addColorStop(1,'rgba(255,0,0,0)'); g.fillStyle=gr; g.fillRect(0,0,32,32); })),
    transparent:true, depthWrite:false, fog:false }); lightMat.userData.glow=true;   // prekážkové svetlá (svietia aj v noci)
  const pcv=texCanvas(64,64,g=>{ const gr=g.createRadialGradient(32,32,2,32,32,31); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.55,'rgba(250,251,252,.75)'); gr.addColorStop(1,'rgba(245,247,250,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); });
  const ptex=new THREE.CanvasTexture(pcv);
  for(const T of MOCH.towers){
    const P=mochTowerProfile(T.r, T.h), geo=new THREE.LatheGeometry(P.pts,56);
    let gy=1e9; for(let k=0;k<12;k++){ const a=k/12*Math.PI*2; gy=Math.min(gy,groundH(T.x+Math.cos(a)*T.r,T.z+Math.sin(a)*T.r)); }
    const grp=new THREE.Group(); grp.position.set(T.x,gy,T.z); scene.add(grp); T.grp=grp; T.gy=gy;
    grp.add(new THREE.Mesh(geo,outer), new THREE.Mesh(geo,inner));
    // stĺpy pod plášťom: dvojice šikmých stĺpov (tvar X) po obvode
    const n=44, hC=P.y0+.6, cg=new THREE.BoxGeometry(.9,1,.9), cols=new THREE.InstancedMesh(cg,colM,n*2), m4=new THREE.Matrix4(), q=new THREE.Quaternion(), ax=new THREE.Vector3();
    for(let i=0;i<n;i++) for(let s=0;s<2;s++){ const a=(i+.5)/n*Math.PI*2, r=(T.r-.8+P.rb)/2, lean=(s? 1 : -1)*Math.atan2(Math.PI*r/n,hC);
      q.setFromAxisAngle(ax.set(Math.cos(a),0,Math.sin(a)),lean);   // náklon do strany (po obvode) → dvojica tvorí X
      m4.compose(new THREE.Vector3(Math.cos(a)*r,hC/2-.8,Math.sin(a)*r), q, new THREE.Vector3(1,hC/Math.cos(lean)+1.2,1)); cols.setMatrixAt(i*2+s,m4); }
    grp.add(cols);
    // nádrž pod vežou: múrik po obvode a hladina
    const rim=new THREE.Mesh(new THREE.CylinderGeometry(T.r,T.r,2.2,56,1,true),dark); rim.position.y=.3; grp.add(rim);
    const wat=new THREE.Mesh(new THREE.CircleGeometry(T.r-.3,48),water); wat.rotation.x=-Math.PI/2; wat.position.y=.9; grp.add(wat);
    // prekážkové svetlá na korune
    for(let k=0;k<4;k++){ const a=k/4*Math.PI*2+.4, rt=P.pts[P.pts.length-1].x, sp=new THREE.Sprite(lightMat); sp.scale.set(5,5,1);
      sp.position.set(Math.cos(a)*rt,T.h+1,Math.sin(a)*rt); grp.add(sp); }
    // para: obláčiky stúpajú z koruny, vietor ich unáša na východ (ako na siluete)
    if(T.steam) for(let k=0;k<12;k++){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:ptex, fog:false, transparent:true, depthWrite:false }));
      sp.userData={ T, ph:k/12+Math.random()*.04, w:.85+Math.random()*.3 }; sp.frustumCulled=false; scene.add(sp); MOCH.puffs.push(sp); }
  }
  // komíny: kužeľ s červeno-bielymi pruhmi (textúra z mochovce.skp), navrchu prekážkové svetlá
  const chTex=mochTex('chimney',3,1), chM=mochHaze(new THREE.MeshPhongMaterial({ map:chTex, shininess:0 }));
  for(const C of MOCH.chims){
    const gy=groundH(C.x,C.z), rb=Math.min(C.r,4.6), rt=rb*.55, g=new THREE.CylinderGeometry(rt,rb,C.h,28,1,true);
    const m=new THREE.Mesh(g,chM); m.position.set(C.x,gy+C.h/2-.5,C.z); scene.add(m);
    const cap=new THREE.Mesh(new THREE.CircleGeometry(rt,20),dark); cap.rotation.x=-Math.PI/2; cap.position.set(C.x,gy+C.h-.5,C.z); scene.add(cap);
    for(let k=0;k<3;k++){ const a=k/3*Math.PI*2, sp=new THREE.Sprite(lightMat); sp.scale.set(3,3,1); sp.position.set(C.x+Math.cos(a)*rt,gy+C.h,C.z+Math.sin(a)*rt); scene.add(sp); }
    C.mesh=m;
    const pb={ pts:[0,1,2,3,4,5,6,7].map(k=>({ x:C.x+Math.cos(k/8*Math.PI*2)*rb, z:C.z+Math.sin(k/8*Math.PI*2)*rb })), cx:C.x, cz:C.z, area:3*rb*rb, levels:0, type:'column', noRender:true, id:'chim'+C.id, rad:rb+2 };
    WORLD.buildings.push(pb); WORLD.bldGrid.add(C.x,C.z,pb);
  }
  // pre siluetu na horizonte: hlavné výrobné bloky (obrys natočený podľa budovy)
  for(const b of WORLD.buildings){ const M=MOCH_BLD[b.id]; if(!M || M[0]<40) continue;
    const o=footprintOBB(b.pts,b.area); if(o) MOCH.sil.push({ x:o.cx, z:o.cz, w:2*o.a, d:2*o.b, h:M[0], rot:Math.atan2(o.uz,o.ux), col:M[1] }); }
  console.log('Mochovce: '+MOCH.towers.length+' veží, '+MOCH.chims.length+' komíny');
}
// každý snímok: skutočné veže len nablízku (ďalej silueta), para
function updateMochovce(dt){
  if(!MOCH.towers.length) return;
  const c=camera.position; MOCH.t+=dt;
  for(const T of MOCH.towers) T.grp.visible=Math.hypot(T.x-c.x,T.z-c.z)<MOCH_NEAR;
  for(const C of MOCH.chims) C.mesh.visible=Math.hypot(C.x-c.x,C.z-c.z)<MOCH_NEAR+400;
  for(const sp of MOCH.puffs){ const u=sp.userData, T=u.T; sp.visible=T.grp.visible; if(!sp.visible) continue;
    const k=(MOCH.t*.022*u.w+u.ph)%1;   // životnosť obláčika 0…1
    sp.position.set(T.x+k*k*260, T.gy+T.h+8+k*300, T.z+k*k*90);
    const sz=(55+220*k); sp.scale.set(sz*1.2,sz,1); sp.material.opacity=.85*Math.min(1,k*6)*(1-k); }
}
// štart pri elektrárni: cesta západne od veží blokov 1 a 2, auto otočené k nim
function mochSpawn(){
  if(!MOCH.towers.length) return null;
  const s=roadSpawnAt(CENTER.lat+4300/M_LAT, CENTER.lon-10830/M_LON); if(!s) return null;
  const tx=-10615-s.x, tz=-4020-s.z; if(Math.cos(s.h)*tx+Math.sin(s.h)*tz<0) s.h+=Math.PI;
  return s;
}
