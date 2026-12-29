'use strict';
// Levice 3D – Jadrová elektráreň Mochovce (pri Kalnej nad Hronom) na skutočnom mieste z OSM:
// 8 chladiacich veží v plnej veľkosti (hyperboloid 125 m, OSM shape=hyperboloid, betón z modelu veze.skp), para nad vežami
// blokov v prevádzke, 2 komíny 100 m (pruhy z modelu mochovce.skp), výšky a farby hlavných budov podľa leteckých fotiek
// (LLS ÚGKK SR v areáli elektrárne nie je). Zďaleka (> MOCH_NEAR) kreslí veže silueta na horizonte (sky.js).
const MOCH={ towers:[], chims:[], puffs:[], t:0, sil:[] };
const MOCH_NEAR=1700;     // m: bližšie skutočné veže, ďalej silueta na horizonte (za hmlou sa skutočné nedajú kresliť)
const MOCH_SITE_R=3200;   // m od stredu areálu: budovy areálu, plot a brány sa kreslia len bližšie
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
  m.customProgramCacheKey=()=>'mochHaze'; m.userData.haze=true;
  return m;
}
// celá za kopcom (horizonTowers) – kopec medzi 950 m a vežou môže byť skrytý v hmle, takže by ju hĺbka nezakryla
function mochBehindHill(T){ return !!T.hz && T.hz.hid>=1 && !FARV.on; }
function mochHazed(m){ return !Array.isArray(m) && !!m.userData.haze; }   // vlastný opar: vidno ju aj za koncom hmly

// pred stavbou dlaždíc: veže a komíny z OSM, výšky a farby budov areálu
function mochInit(){
  if(!WORLD) return;
  // obrys elektrárne z OSM (data/moch-site.js) – budovy v ňom dostanú priemyselné fasády (buildMochBuildings)
  const SITE=window.LEVICE_MOCH_SITE;
  if(SITE) MOCH.plant=SITE.plant.map(r=>{ const o=[]; for(let i=0;i<r.length;i+=2) o.push(project(r[i],r[i+1])); return o; });
  for(const b of WORLD.buildings){
    if(b.man==='tower' && b.tower==='cooling'){
      b.custom='moch-tower'; let r=0; for(const p of b.pts) r=Math.max(r,Math.hypot(p.x-b.cx,p.z-b.cz));
      MOCH.towers.push({ b, x:b.cx, z:b.cz, r, h:b.hgt||125 }); continue; }
    if(b.kind==='guardhouse' && !b.custom && Math.hypot(b.cx+10600,b.cz+5000)<2500){ b.custom='moch-guard'; continue; }   // vrátnica (aj pri stavebnom dvore mimo obdĺžnika)
    if(!mochInArea(b.cx,b.cz)) continue;
    const M=MOCH_BLD[b.id], hs=hashStr(String(b.id));
    if(M){ b.lid={ h:M[0], rs:'flat', rh:0, across:false, towers:[] }; b.wallHex=M[1]; }
    else b.wallHex= hs%4===0? MOCH_RED : MOCH_WHITE;
    if(!b.noRender && !b.custom && b.pts && mochIndustrial(b)) b.custom= b.kind==='guardhouse'? 'moch-guard' : 'moch-bld';
  }
  for(const c of WORLD.chimneys||[]) if(c.h>=50) MOCH.chims.push(c);
}
// priemyselná budova areálu: v obryse elektrárne, alebo väčšia budova v okolí (stavebný dvor, sklady); nie prístrešky a domy
function mochInPlant(x,z){ return (MOCH.plant||[]).some(r=>pointInPoly(x,z,r)); }
function mochIndustrial(b){
  if(/^(roof|church|chapel|house|residential|apartments|detached|semidetached_house|garage|garages|cabin)$/.test(b.kind||'')) return false;
  if(b.kind==='guardhouse') return true;
  return mochInPlant(b.cx,b.cz) || b.area>150;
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
    const grp=new THREE.Group(); grp.position.set(T.x,gy,T.z); grp.userData.sat=true; scene.add(grp); T.grp=grp; T.gy=gy;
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
      sp.userData={ T, ph:k/12+Math.random()*.04, w:.85+Math.random()*.3, sat:true }; sp.frustumCulled=false; MOCH.puffs.push(sp); }
  }
  if(MOCH.puffs.length){ MOCH.steam=puffMesh(ptex,MOCH.puffs); MOCH.steam.userData.sat=true; }   // celá para jedným volaním kreslenia (sky.js); sprity sú len nosiče polohy
  // komíny: kužeľ s červeno-bielymi pruhmi (textúra z mochovce.skp), navrchu prekážkové svetlá
  const chTex=mochTex('chimney',3,1), chM=mochHaze(new THREE.MeshPhongMaterial({ map:chTex, shininess:0 }));
  for(const C of MOCH.chims){
    const gy=groundH(C.x,C.z), rb=Math.min(C.r,4.6), rt=rb*.55, g=new THREE.CylinderGeometry(rt,rb,C.h,28,1,true);
    const m=new THREE.Mesh(g,chM); m.position.set(C.x,gy+C.h/2-.5,C.z); m.userData.sat=true; scene.add(m);
    const cap=new THREE.Mesh(new THREE.CircleGeometry(rt,20),dark); cap.rotation.x=-Math.PI/2; cap.position.set(C.x,gy+C.h-.5,C.z); cap.userData.sat=true; scene.add(cap);
    for(let k=0;k<3;k++){ const a=k/3*Math.PI*2, sp=new THREE.Sprite(lightMat); sp.scale.set(3,3,1); sp.position.set(C.x+Math.cos(a)*rt,gy+C.h,C.z+Math.sin(a)*rt); sp.userData.sat=true; scene.add(sp); }
    C.mesh=m;
    const pb={ pts:[0,1,2,3,4,5,6,7].map(k=>({ x:C.x+Math.cos(k/8*Math.PI*2)*rb, z:C.z+Math.sin(k/8*Math.PI*2)*rb })), cx:C.x, cz:C.z, area:3*rb*rb, levels:0, type:'column', noRender:true, id:'chim'+C.id, rad:rb+2 };
    WORLD.buildings.push(pb); WORLD.bldGrid.add(C.x,C.z,pb);
  }
  // pre siluetu na horizonte: hlavné výrobné bloky (obrys natočený podľa budovy)
  for(const b of WORLD.buildings){ const M=MOCH_BLD[b.id]; if(!M || M[0]<40) continue;
    const o=footprintOBB(b.pts,b.area); if(o) MOCH.sil.push({ x:o.cx, z:o.cz, w:2*o.a, d:2*o.b, h:M[0], rot:Math.atan2(o.uz,o.ux), col:M[1] }); }
  buildMochBuildings(); buildMochSite();
  console.log('Mochovce: '+MOCH.towers.length+' veží, '+MOCH.chims.length+' komíny, '+MOCH.nBld+' budov areálu, plot '+(MOCH.fenceLen|0)+' m, '+MOCH.nGates+' brán, '+MOCH.nLift+' závor, '+(MOCH.nLamps|0)+' lámp');
}
// odkiaľ bližšie sa kreslia skutočné veže – pri ďalekom dohľade v lietadle (satellite.js) vždy: zveličená silueta stojí pred kopcami,
// takže by ju bolo vidno celú aj cez kopec; skutočné veže zakryje terén
function mochNearR(){ return FARV.on? FARV_CAM : MOCH_NEAR; }
// skutočné veže, komíny a budovy len nablízku (ďalej silueta); v satelitnom pohľade zo stíhačky z celej mapy (silueta je skrytá).
// satRender (satellite.js) to pri prelínaní prepína pre každý z dvoch pohľadov zvlášť
function mochSatVisible(sat){
  if(!MOCH.towers.length) return;
  const c=camera.position, R=mochNearR();
  for(const T of MOCH.towers) { const d=Math.hypot(T.x-c.x,T.z-c.z); T.grp.visible=sat || (d<R && !(d>900 && mochBehindHill(T))); }
  for(const C of MOCH.chims) C.mesh.visible=sat || Math.hypot(C.x-c.x,C.z-c.z)<R+400;
  if(MOCH.site){ const d=Math.hypot(MOCH.cx-c.x,MOCH.cz-c.z), v=d<MOCH_SITE_R; MOCH.site.visible=v; if(MOCH.bldGrp) MOCH.bldGrp.visible=v || sat || (FARV.on && d<R); }
  for(const sp of MOCH.puffs) sp.visible=sp.userData.T.grp.visible;
  if(MOCH.steam) puffFlush(MOCH.steam);   // aj pri prelínaní so satelitom – každý pohľad má viditeľné iné veže
}
// každý snímok: viditeľnosť (mochSatVisible), lampy, para
function updateMochovce(dt){
  if(!MOCH.towers.length) return;
  const c=camera.position; MOCH.t+=dt;
  mochSatVisible(typeof SAT!=='undefined' && SAT.on);
  if(MOCH.lampM && typeof DN!=='undefined'){ const K=MOCH.lampM, lo=Math.max(0,Math.min(1,(DN.N-.3)/.45));   // ako pouličné lampy
    K.poolM.visible=K.haloM.visible=lo>.01; K.poolM.opacity=lo*.75; K.haloM.opacity=lo; K.headM.color.setRGB(.6+.38*lo,.63+.35*lo,.64+.36*lo); }
  for(const sp of MOCH.puffs){ const u=sp.userData, T=u.T; sp.visible=T.grp.visible; if(!sp.visible) continue;
    const k=(MOCH.t*.022*u.w+u.ph)%1;   // životnosť obláčika 0…1
    sp.position.set(T.x+k*k*260, T.gy+T.h+8+k*300, T.z+k*k*90);
    const sz=(55+220*k); sp.scale.set(sz*1.2,sz,1); sp.material.opacity=.85*Math.min(1,k*6)*(1-k); }
}
// štart pri elektrárni: pri Energolande (návštevnícke centrum pri hlavnom vstupe – v OSM len smerovník „Mochovce, Energoland“),
// auto otočené k vežiam blokov 1 a 2
function mochSpawn(){
  if(!MOCH.towers.length) return null;
  const s=roadSpawnAt(48.2561974,18.4545497); if(!s) return null;
  const tx=-10615-s.x, tz=-4020-s.z; if(Math.cos(s.h)*tx+Math.sin(s.h)*tz<0) s.h+=Math.PI;
  return s;
}

/* ---------- budovy areálu: červený / biely vlnitý plech, pásy priemyselných okien (textúra z mochovce.skp), betónový sokel,
   pás pod strechou v druhej farbe (ako na náhľade mochovce.skp), plochá strecha; všetky budovy v 4 zlúčených sieťach ---------- */
function mochPlateTex(){   // vlnitý plech (zvislé vlny), šedý – farbu dáva farba vrcholu; dlaždica 4 × 4 m
  const t=new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ g.fillStyle='#f3f3f0'; g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=16){ const gr=g.createLinearGradient(x,0,x+16,0); gr.addColorStop(0,'rgba(0,0,0,.16)'); gr.addColorStop(.35,'rgba(255,255,255,.12)');
      gr.addColorStop(.6,'rgba(0,0,0,0)'); gr.addColorStop(1,'rgba(0,0,0,.16)'); g.fillStyle=gr; g.fillRect(x,0,16,h); }
    for(let i=0;i<500;i++){ g.fillStyle='rgba(60,40,30,'+(Math.random()*.05)+')'; g.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*3,2+Math.random()*14); }   // šmuhy
    g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(0,h-2,w,2); }));   // spoj tabúľ
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
// pásy okien v noci svietia (DN.uNight z daynight.js): po úsekoch 6 m (jedna dlaždica textúry) náhodne podľa miesta a výšky –
// prevažne studené žiarivky, niekde teplé; sklo je stred textúry (hore a dole je plech); vrátnica svieti vždy (strážnik)
function mochWinMat(tex, always){
  const m=new THREE.MeshLambertMaterial({ map:tex, vertexColors:true });
  m.onBeforeCompile=sh=>{
    sh.uniforms.uDnNight=DN.uNight;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMwW;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvMwW=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDnNight; varying vec3 vMwW;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  if(uDnNight>.01){ float gv=fract(vUv.y), glass=smoothstep(.1,.15,gv)*(1.-smoothstep(.85,.9,gv));
    float h=fract(sin(dot(vec4(floor(vUv.x),floor(vMwW.y/2.6),floor(vMwW.xz/40.0)),vec4(12.9898,78.233,37.719,4.581)))*43758.5453);
    float on=${always? '1.0' : 'step(h,.42)'};
    vec3 lc=h<.08? vec3(1.0,.8,.5) : vec3(.82,.9,1.0);
    totalEmissiveRadiance+=uDnNight*on*glass*lc*(.55+.5*diffuseColor.g); }`);
  };
  m.customProgramCacheKey=()=>'mochWin'+(always?1:0);
  return m;
}
// zoznam čísel rastúci v typovanom poli (push 1–3 hodnôt ako Array) – rozvodne majú státisíce vrcholov, obyčajné polia stáli pri stavbe stovky MB
class MochFloats{
  constructor(){ this.a=new Float32Array(1536); this.length=0; }
  push(x,y,z){ const n=arguments.length; if(this.length+3>this.a.length){ const b=new Float32Array(this.a.length*2); b.set(this.a); this.a=b; }
    this.a[this.length++]=x; if(n>1) this.a[this.length++]=y; if(n>2) this.a[this.length++]=z; }
  attr(k){ const r=new THREE.BufferAttribute(this.a.slice(0,this.length),k); return r; }
}
function mochMeshBuf(){ return { pos:new MochFloats(), nrm:new MochFloats(), uv:new MochFloats(), col:new MochFloats() }; }
function mochQuad(B,a,c,ya,yb,n,u0,u1,va,vb,C,yaC,ybC){   // zvislá stena a→c od ya po yb (pri c voliteľne yaC/ybC), n = vonkajšia normála
  const y0c=yaC??ya, y1c=ybC??yb, P=[[a.x,ya,a.z],[c.x,y0c,c.z],[c.x,y1c,c.z],[a.x,yb,a.z]], U=[[u0,va],[u1,y0c===ya? va : va+(y0c-ya)/4],[u1,y1c===yb? vb : vb+(y1c-yb)/4],[u0,vb]];
  // trojuholník (0,1,2) má normálu (−dz, 0, dx) – keď n mieri opačne (vonkajšia normála pôdorysu), poradie sa otočí, inak by bola stena zvonku orezaná
  const ord= ((c.x-a.x)*n[2]-(c.z-a.z)*n[0])<0? [0,2,1,0,3,2] : [0,1,2,0,2,3];
  for(const i of ord){ B.pos.push(...P[i]); B.uv.push(...U[i]); B.nrm.push(...n); B.col.push(C.r,C.g,C.b); }
}
function mochBufMesh(B,mat){
  const g=new THREE.BufferGeometry(); g.setAttribute('position',B.pos.attr(3)); g.setAttribute('normal',B.nrm.attr(3));
  if(mat.map) g.setAttribute('uv',B.uv.attr(2));   // bez textúry je uv zbytočné
  g.setAttribute('color',B.col.attr(3));
  const m=new THREE.Mesh(g,mat); m.castShadow=true; m.receiveShadow=true; return m;
}
// výška budovy nad terénom: hlavné budovy z MOCH_BLD (b.lid), inak OSM height/podlažia, inak podľa plochy
function mochBldHeight(b){
  if(b.lid) return b.lid.h;
  if(b.hgt) return b.hgt;
  if(b.levels) return b.levels*(b.kind==='office'? 3.6 : 4.5)+1;
  const hs=hashStr(String(b.id))%5;
  return b.area<25? 3 : b.area<120? 4.5+hs*.4 : b.area<600? 7+hs : b.area<2500? 10+hs*1.5 : 14+hs*2;
}
function buildMochBuildings(){
  const L=[]; for(const b of WORLD.buildings) if(b.custom==='moch-bld' || b.custom==='moch-guard') L.push(b);
  MOCH.nBld=L.length; if(!L.length) return;
  const plate=mochPlateTex(), win=mochTex('windows',1,1), conc=mochTex('concrete',1,1);
  const mPlate=new THREE.MeshLambertMaterial({ map:plate, vertexColors:true }), mWin=mochWinMat(win,false), mGuard=mochWinMat(win,true);
  const mConc=new THREE.MeshLambertMaterial({ map:conc, vertexColors:true });
  const BP=mochMeshBuf(), BW=mochMeshBuf(), BG=mochMeshBuf(), BC=mochMeshBuf(), BR=mochMeshBuf();
  const red=new THREE.Color(MOCH_RED), white=new THREE.Color(0xe9e9e4), grey=new THREE.Color(0xb9b8b2), roofC=new THREE.Color(0x77736d), one=new THREE.Color(1,1,1);
  for(const b of L){
    let pts=b.pts; if(polyArea(pts)<0) pts=pts.slice().reverse();      // jedno poradie → normála von = (dz, 0, −dx)
    let g0=1e9, g1=-1e9; for(const p of pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); }
    const guard=b.custom==='moch-guard', H=guard? 3.2 : mochBldHeight(b), yB=g0-.8, yT=g1+H, office=b.kind==='office';
    b.yT=yT;   // výška strechy – zrážka so stíhačkou (jet.js)
    const body= b.wallHex===MOCH_RED || (b.wallHex && b.wallHex!==MOCH_WHITE && b.wallHex!==MOCH_GREY)? new THREE.Color(b.wallHex) : b.wallHex===MOCH_GREY? grey : white;
    const trim= body===white||body===grey? red : white, plinth=g1+(H>5? 1 : .6), fas=H>5? Math.min(1.6,H*.1) : 0;
    // pásy okien: hala každých 8 m (pás 2,6 m), kancelárie každé podlažie, vrátnica dookola presklená
    const bands=[];
    if(guard) bands.push([g1+1,g1+2.6]);
    else if(office) for(let y=g1+1.1; y+1.5<yT-fas-.3; y+=3.6) bands.push([y,y+1.5]);
    else if(H>=6) for(let y=g1+3; y+2.6<yT-fas-.8; y+=8) bands.push([y,y+2.6]);
    else if(H>=3.5 && b.area>=20) bands.push([g1+1.1,g1+2.3]);
    for(let i=0;i<pts.length;i++){
      const a=pts[i], c=pts[(i+1)%pts.length], dx=c.x-a.x, dz=c.z-a.z, len=Math.hypot(dx,dz); if(len<.05) continue;
      const n=[dz/len,0,-dx/len];
      // betónový sokel sleduje terén pri každom rohu (veľké haly stoja na svahu – inak by bol sokel vysoký niekoľko metrov)
      const pa=Math.min(groundH(a.x,a.z)+(H>5? 1 : .6), plinth), pc=Math.min(groundH(c.x,c.z)+(H>5? 1 : .6), plinth);
      mochQuad(BC,a,c,yB,pa,n,0,len/4,0,(pa-yB)/4,one,yB,pc);
      const hasWin=len>=(guard? 1 : 4);                                               // plech medzi pásmi okien
      let y=null; for(const [w0,w1] of (hasWin? bands : [])){
        if(y===null) mochQuad(BP,a,c,pa,w0,n,0,len/4,pa/4,w0/4,body,pc,w0); else if(w0>y) mochQuad(BP,a,c,y,w0,n,0,len/4,y/4,w0/4,body);
        mochQuad(guard? BG : BW,a,c,w0,w1,n,0,Math.max(1,Math.round(len/(guard?2:6))),0,1,one); y=w1; }
      if(y===null) mochQuad(BP,a,c,pa,yT-fas,n,0,len/4,pa/4,(yT-fas)/4,body,pc,yT-fas);
      else if(yT-fas>y) mochQuad(BP,a,c,y,yT-fas,n,0,len/4,y/4,(yT-fas)/4,body);
      if(fas>0) mochQuad(BP,a,c,yT-fas,yT,n,0,len/4,0,fas/4,trim);
    }
    // plochá strecha (vrátnica s presahom)
    const rp= guard? pts.map(p=>({ x:b.cx+(p.x-b.cx)*1.35, z:b.cz+(p.z-b.cz)*1.35 })) : pts;
    const tri=THREE.ShapeUtils.triangulateShape(rp.map(p=>new THREE.Vector2(p.x,p.z)),[]);
    for(const t of tri){ const A=rp[t[0]], Bq=rp[t[1]], C2=rp[t[2]], up=((Bq.x-A.x)*(C2.z-A.z)-(Bq.z-A.z)*(C2.x-A.x))<0;
      for(const q of up? [A,Bq,C2] : [A,C2,Bq]){ BR.pos.push(q.x,yT+(guard?.15:0),q.z); BR.nrm.push(0,1,0); BR.uv.push(q.x/6,q.z/6); BR.col.push(roofC.r,roofC.g,roofC.b); } }
    if(guard) for(let i=0;i<rp.length;i++){ const a=rp[i], c=rp[(i+1)%rp.length], dx=c.x-a.x, dz=c.z-a.z, len=Math.hypot(dx,dz)||1;   // hrana strechy
      mochQuad(BP,a,c,yT-.15,yT+.15,[dz/len,0,-dx/len],0,len/4,0,.08,white); }
  }
  const grp=new THREE.Group(); grp.add(mochBufMesh(BP,mPlate), mochBufMesh(BW,mWin), mochBufMesh(BC,mConc), mochBufMesh(BR,mConc));
  if(BG.pos.length) grp.add(mochBufMesh(BG,mGuard)); grp.userData.sat=true; scene.add(grp); MOCH.bldGrp=grp;
}

/* ---------- plot (pletivo s ostnatým drôtom), betónové múry, brány a závory z OSM; plot má kolíziu, pri bránach a cestách je otvor ---------- */
function mochFenceTex(){   // pletivo 2 × 3 m: oká, navrchu 3 ostnaté drôty
  const t=new THREE.CanvasTexture(texCanvas(128,192,(g,w,h)=>{ g.clearRect(0,0,w,h); g.strokeStyle='rgba(150,155,152,.95)'; g.lineWidth=1.4;
    const top=h*.17; for(let k=-h;k<w+h;k+=8){ g.beginPath(); g.moveTo(k,top); g.lineTo(k+(h-top),h); g.stroke(); g.beginPath(); g.moveTo(k,h); g.lineTo(k+(h-top),top); g.stroke(); }
    g.lineWidth=2.4; g.strokeStyle='rgba(120,124,122,1)'; g.beginPath(); g.moveTo(0,top); g.lineTo(w,top); g.stroke();
    g.lineWidth=1.3; g.strokeStyle='rgba(90,92,92,1)'; for(const y of [top*.18,top*.5,top*.82]){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke();
      for(let x=6;x<w;x+=16){ g.beginPath(); g.moveTo(x-3,y-3); g.lineTo(x+3,y+3); g.moveTo(x+3,y-3); g.lineTo(x-3,y+3); g.stroke(); } } }));
  t.wrapS=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
function buildMochSite(){
  const D=window.LEVICE_MOCH_SITE; MOCH.fenceLen=0; MOCH.nGates=0; MOCH.nLift=0; if(!D) return;
  const site=new THREE.Group(); MOCH.site=site; scene.add(site);
  // stred areálu (pre viditeľnosť)
  let sx=0, sz=0, sn=0; for(const r of MOCH.plant||[]) for(const p of r){ sx+=p.x; sz+=p.z; sn++; } MOCH.cx=sn? sx/sn : -10600; MOCH.cz=sn? sz/sn : -5000;
  const P=(la,lo)=>project(la,lo);
  const gates=D.gates.map(g=>({ ...P(g[0],g[1]), lift:g[2]===1 }));
  // cesty okolo (otvor v plote, kde ho cesta pretína)
  const roads=[]; for(const r of WORLD.roads){ if(!r.pts.some(q=>Math.hypot(q.x-MOCH.cx,q.z-MOCH.cz)<MOCH_SITE_R)) continue;
    const hw=(roadHW(r)||3); for(let i=0;i+1<r.pts.length;i++) roads.push({ a:r.pts[i], b:r.pts[i+1], hw }); }
  // úseky ciest v mriežke: susedné bunky dajú každú cestu do 40 m, ďalej na výsledku nezáleží (porovnáva sa s ≤ 6 m)
  const rg=makeGrid(40), rq=[]; for(const s of roads){ const n=Math.max(1,Math.ceil(Math.hypot(s.b.x-s.a.x,s.b.z-s.a.z)/20)); for(let k=0;k<=n;k++) rg.add(s.a.x+(s.b.x-s.a.x)*k/n, s.a.z+(s.b.z-s.a.z)*k/n, s); }
  const roadDist=(x,z)=>{ let bd=1e9, best=null; for(const s of rg.query(x,z,rq)){ const d=pointSegDist(x,z,s.a.x,s.a.z,s.b.x,s.b.z)-s.hw; if(d<bd){ bd=d; best=s; } } return { d:bd, s:best }; };
  const nearGate=(x,z,r)=>gates.some(g=>Math.hypot(g.x-x,g.z-z)<r);
  const fTex=mochFenceTex(), fMat=new THREE.MeshLambertMaterial({ map:fTex, transparent:true, alphaTest:.08, side:THREE.DoubleSide, depthWrite:false });
  // nízky prah: zmenšená textúra (mipmapa) má priehľadnosť pletiva ~0,28 – pri vyššom prahu by plot zďaleka zmizol, takto je z diaľky ako sivý závoj
  const wallMat=new THREE.MeshLambertMaterial({ map:mochTex('concrete',1,1), vertexColors:true });
  const FK={}, FB=mochMeshBuf(), WB=mochMeshBuf(), posts=[], one=new THREE.Color(1,1,1), wallC=new THREE.Color(0xd4d1c8);
  const FH=3, WH=2.6, PIECE=3;
  for(const f of D.barriers){
    const wall=f[0]===1, pts=[]; for(let i=1;i<f.length;i+=2) pts.push(P(f[i],f[i+1]));
    for(let i=0;i+1<pts.length;i++){ const a=pts[i], c=pts[i+1], dx=c.x-a.x, dz=c.z-a.z, len=Math.hypot(dx,dz); if(len<.1) continue;
      const n=Math.max(1,Math.ceil(len/PIECE)), ux=dx/len, uz=dz/len, nn=[uz,0,-ux];
      for(let k=0;k<n;k++){ const t0=k/n, t1=(k+1)/n, A={ x:a.x+dx*t0, z:a.z+dz*t0 }, C={ x:a.x+dx*t1, z:a.z+dz*t1 }, mx=(A.x+C.x)/2, mz=(A.z+C.z)/2;
        if(nearGate(mx,mz,3.4) || roadDist(mx,mz).d<.6) continue;                // otvor: brána alebo cesta
        const ga=groundH(A.x,A.z), gc=groundH(C.x,C.z), pl=len/n; let kn=null;
        if(wall){ for(const sd of [-1,1]){ const o=.13*sd, A2={ x:A.x+uz*o, z:A.z-ux*o }, C2={ x:C.x+uz*o, z:C.z-ux*o }, nv=[uz*sd,0,-ux*sd];
            mochQuad(WB,A2,C2,Math.min(ga,gc)-.4,Math.min(ga,gc)+WH,nv,0,pl/3,0,(WH+.4)/3,wallC); } }
        else { // pletivo sleduje terén: dva trojuholníky medzi spodnou a hornou hranou
          const v=[[A.x,ga-.05,A.z],[C.x,gc-.05,C.z],[C.x,gc+FH,C.z],[A.x,ga+FH,A.z]], U=[[0,0],[pl/2,0],[pl/2,1],[0,1]];
          for(const j of [0,1,2,0,2,3]){ FB.pos.push(...v[j]); FB.uv.push(...U[j]); FB.nrm.push(...nn); FB.col.push(1,1,1); }
          posts.push(A.x,ga,A.z); kn=knockFence(FK,FB.pos.length/3-6,posts.length/3-1,mx,mz,uz,-ux); }      // auto pletivo prerazí (knock.js), múr nie
        MOCH.fenceLen+=pl;
        const hw=.15, pb={ pts:[{x:A.x+uz*hw,z:A.z-ux*hw},{x:C.x+uz*hw,z:C.z-ux*hw},{x:C.x-uz*hw,z:C.z+ux*hw},{x:A.x-uz*hw,z:A.z+ux*hw}],
          cx:mx, cz:mz, area:pl*.3, levels:0, type:'barrier', noRender:true, id:'mplot'+Math.round(mx)+'_'+Math.round(mz), rad:pl/2+1 }; if(kn){ pb.knock=kn; pb.knockKind='fence'; }
        WORLD.bldGrid.add(mx,mz,pb);
      } } }
  if(FB.pos.length){ const m=FK.mesh=mochBufMesh(FB,fMat); m.castShadow=false; m.userData.noBatch=true; site.add(m); }
  if(WB.pos.length) site.add(mochBufMesh(WB,wallMat));
  // stĺpiky plotu
  const postM=new THREE.MeshLambertMaterial({ color:0x7d817f }), pg=new THREE.BoxGeometry(.09,FH+.35,.09); pg.translate(0,(FH+.35)/2-.2,0);
  const PI=new THREE.InstancedMesh(pg,postM,Math.max(1,posts.length/3)), m4=new THREE.Matrix4();
  for(let i=0;i<posts.length;i+=3){ m4.makeTranslation(posts[i],posts[i+1],posts[i+2]); PI.setMatrixAt(i/3,m4); } imCullOn(PI); FK.im=PI; site.add(PI);   // za hmlou sa nekreslí (7 tis. stĺpikov aj z Levíc)
  // brány na plote: dva stĺpy a posuvné krídlo odsunuté vedľa otvoru; závory: stĺpik a červeno-biele rameno zdvihnuté (otvorené)
  const gateM=new THREE.MeshLambertMaterial({ color:0x5f6764 }), gTex=new THREE.CanvasTexture(texCanvas(64,8,(g,w,h)=>{ for(let i=0;i<8;i++){ g.fillStyle=i%2?'#f4f4f0':'#d21f26'; g.fillRect(i*w/8,0,w/8,h); } }));
  const armM=new THREE.MeshLambertMaterial({ map:gTex }), boxM=new THREE.MeshLambertMaterial({ color:0xe9e9e4 });
  for(const G of gates){
    const rd=roadDist(G.x,G.z); if(!rd.s || rd.d>6) continue;
    const s=rd.s, sl=Math.hypot(s.b.x-s.a.x,s.b.z-s.a.z)||1, ux=(s.b.x-s.a.x)/sl, uz=(s.b.z-s.a.z)/sl, gy=groundH(G.x,G.z), W=s.hw+.8;
    if(G.lift){ MOCH.nLift++;
      const px=G.x-uz*W, pz=G.z+ux*W, gp=new THREE.Group(); gp.position.set(px,gy,pz); gp.rotation.y=Math.atan2(uz,-ux); site.add(gp);   // lokálne +z = cez cestu
      const post=new THREE.Mesh(new THREE.BoxGeometry(.35,1.1,.35),boxM); post.position.y=.55; gp.add(post);
      const arm=new THREE.Mesh(new THREE.BoxGeometry(.09,.09,2*W-.4),armM); arm.geometry.translate(0,0,(2*W-.4)/2); arm.position.set(0,1.0,0); arm.rotation.x=-1.35; gp.add(arm);
      continue; }
    // brána len tam, kde je plot (stĺpy po stranách cesty), krídlo odsunuté pozdĺž plotu
    let onFence=false; for(const f of D.barriers){ for(let i=1;i+3<f.length && !onFence;i+=2){ const a=P(f[i],f[i+1]), c=P(f[i+2],f[i+3]); if(pointSegDist(G.x,G.z,a.x,a.z,c.x,c.z)<3) onFence=true; } if(onFence) break; }
    if(!onFence) continue; MOCH.nGates++;
    for(const sd of [-1,1]){ const c=new THREE.Mesh(new THREE.BoxGeometry(.3,FH+.5,.3),gateM); c.position.set(G.x-uz*W*sd,gy+(FH+.5)/2-.1,G.z+ux*W*sd); site.add(c); }
    const leaf=new THREE.Mesh(new THREE.BoxGeometry(2*W,2.2,.08),fMat.clone()); leaf.material.map=fTex.clone(); leaf.material.map.needsUpdate=true; leaf.material.map.repeat.set(W,.85);
    const lx=G.x-uz*(W*2.05)+ux*.5, lz=G.z+ux*(W*2.05)+uz*.5; leaf.position.set(lx,groundH(lx,lz)+1.15,lz); leaf.rotation.y=Math.atan2(-ux,-uz); site.add(leaf);   // lokálne x = pozdĺž plotu
    const fr=new THREE.Mesh(new THREE.BoxGeometry(2*W,.12,.12),gateM); fr.position.copy(leaf.position); fr.position.y+=1.1; fr.rotation.y=leaf.rotation.y; site.add(fr);
  }
  buildMochLamps(site, roads, roadDist);
}

/* ---------- osvetlenie areálu v noci: reflektory na vysokých stožiaroch po obvode (svietia dnu) a lampy pri cestách vnútri;
   studené biele LED, svetelný kruh na zemi a žiara (ako pouličné lampy v daynight.js, vlastné materiály) ---------- */
function buildMochLamps(site, roads, roadDist){
  const L=[], q=[];
  const inBld=(x,z)=>{ WORLD.bldGrid.query(x,z,q); return q.some(b=>!b.noRender && b.pts && pointInPoly(x,z,b.pts)); };
  const free=(x,z)=>!inBld(x,z) && roadDist(x,z).d>.6 && !L.some(l=>Math.hypot(l.x-x,l.z-z)<14);
  // obvod: každých 45 m, 5 m dnu od obrysu elektrárne, reflektor otočený dnu
  for(const ring of MOCH.plant||[]){ const sg=polyArea(ring)>0? 1 : -1; let acc=0;
    for(let i=0;i<ring.length;i++){ const A=ring[i], B=ring[(i+1)%ring.length], len=Math.hypot(B.x-A.x,B.z-A.z); if(len<1e-3) continue;
      const ux=(B.x-A.x)/len, uz=(B.z-A.z)/len, ix=-uz*sg, iz=ux*sg;           // normála dnu
      for(let d=45-acc; d<len; d+=45){ const x=A.x+ux*d+ix*5, z=A.z+uz*d+iz*5;
        if(!mochInPlant(x,z)){ continue; } if(free(x,z)) L.push({ x, z, ax:ix, az:iz, flood:true }); }
      acc=(acc+len)%45; } }
  // cesty vnútri areálu: každých 34 m vpravo
  for(const R of roads){ const A=R.a, B=R.b, len=Math.hypot(B.x-A.x,B.z-A.z); if(len<1) continue;
    const ux=(B.x-A.x)/len, uz=(B.z-A.z)/len, rx=-uz, rz=ux, off=R.hw+1.2;
    for(let d=17; d<len; d+=34){ const cx=A.x+ux*d, cz=A.z+uz*d; if(!mochInPlant(cx,cz)) continue;
      const x=cx+rx*off, z=cz+rz*off; if(free(x,z)) L.push({ x, z, ax:-rx, az:-rz, flood:false }); } }
  MOCH.nLamps=L.length; MOCH.lampPts=L; if(!L.length) return;   // polohy aj pre nočnú svetelnú mapu satelitu
  const glowTex=new THREE.CanvasTexture(texCanvas(128,128,g=>{ const gr=g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,'rgba(245,250,255,1)'); gr.addColorStop(.25,'rgba(215,232,255,.6)'); gr.addColorStop(1,'rgba(200,220,255,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128); }));
  const poolTex=new THREE.CanvasTexture(texCanvas(128,128,g=>{ const gr=g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,'rgba(225,238,255,.9)'); gr.addColorStop(.45,'rgba(200,222,255,.42)'); gr.addColorStop(1,'rgba(190,210,255,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128); }));
  const poleM=new THREE.MeshLambertMaterial({ color:0x8c9296 }), headM=new THREE.MeshBasicMaterial({ color:0x9aa0a4 }); headM.userData.glow=true;
  const poolM=new THREE.MeshBasicMaterial({ map:poolTex, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, polygonOffset:true, polygonOffsetFactor:0, polygonOffsetUnits:-8 });
  const haloM=new THREE.PointsMaterial({ map:glowTex, size:4, sizeAttenuation:true, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false });
  poolM.userData.glow=haloM.userData.glow=true; poolM.visible=haloM.visible=false;
  MOCH.lampM={ poolM, haloM, headM };
  const kinds=[L.filter(l=>l.flood), L.filter(l=>!l.flood)];
  const m=new THREE.Matrix4(), qt=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), one=new THREE.Vector3(1,1,1), v=new THREE.Vector3(), halo=[];
  kinds.forEach((Ls,k)=>{ if(!Ls.length) return; const flood=k===0, PH=flood? 14 : 8, n=Ls.length;
    const pole=new THREE.CylinderGeometry(flood?.1:.065,flood?.16:.1,PH,7), arm=new THREE.BoxGeometry(.07,.07,flood? .9 : 1.5);
    const head=flood? new THREE.BoxGeometry(.9,.45,.25) : new THREE.BoxGeometry(.32,.13,.6);
    const P=new THREE.InstancedMesh(pole,poleM,n), A=new THREE.InstancedMesh(arm,poleM,n), H=new THREE.InstancedMesh(head,headM,n);
    const AL=flood? .45 : .72, HL=flood? .95 : 1.45, PO=flood? 12 : 2.6;
    Ls.forEach((l,i)=>{ const gy=groundH(l.x,l.z); qt.setFromAxisAngle(up,Math.atan2(l.ax,l.az));
      m.compose(v.set(l.x,gy+PH/2,l.z),qt,one); P.setMatrixAt(i,m);
      m.compose(v.set(l.x+l.ax*AL,gy+PH-.1,l.z+l.az*AL),qt,one); A.setMatrixAt(i,m);
      const hx=l.x+l.ax*HL, hz=l.z+l.az*HL; m.compose(v.set(hx,gy+PH-.2,hz),qt,one); H.setMatrixAt(i,m);
      halo.push(hx,gy+PH-.4,hz);
      const pb={ pts:[0,1,2,3].map(j=>({ x:l.x+Math.cos(j*Math.PI/2)*.25, z:l.z+Math.sin(j*Math.PI/2)*.25 })), cx:l.x, cz:l.z, area:.2, levels:0, type:'barrier', noRender:true, id:'mlamp'+Math.round(l.x)+'_'+Math.round(l.z), rad:1.5 };
      WORLD.bldGrid.add(l.x,l.z,pb); });
    site.add(lampPools(Ls.map(l=>[l.x+l.ax*PO,l.z+l.az*PO]),flood? 34 : 18,poolM));      // kruhy svetla po teréne (daynight.js)
    for(const IM of [P,A,H]){ IM.instanceMatrix.needsUpdate=true; imCullOn(IM); site.add(IM); } P.castShadow=true; });   // za hmlou sa nekreslia (cullBS)
  const hg=new THREE.BufferGeometry(); hg.setAttribute('position',new THREE.Float32BufferAttribute(halo,3));
  const pts=new THREE.Points(hg,haloM); pts.frustumCulled=false; site.add(pts);
}
