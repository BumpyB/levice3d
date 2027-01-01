'use strict';
// Levice 3D – deň a noc: plynulý cyklus (deň → západ slnka → noc → svitanie, 20 min), stmievanie svetiel a oblohy,
// hviezdy a mesiac, reflektory auta, svetlá autobusov a vlakov, pouličné lampy (podľa dlaždíc) a rozsvietené okná

const DN={
  T:1200, t:60,                  // dĺžka cyklu (s) a čas v ňom – hra začína dopoludnia
  L:1, S:0, N:0,                 // svetlo dňa 0–1, západ/svitanie 0–1, noc 0–1
  uNight:{ value:0 },            // spoločná uniforma pre okná budov a vlakov
  off:new THREE.Vector3(60,90,40), // smer svetla od auta (slnko / mesiac)
  tinted:[], seen:new WeakSet(), scanT:0, lastTint:-1,
  head:null, stars:null, moon:null, lampMats:null, lastKitN:-1
};
// fázy cyklu (podiel z T): deň do .55, súmrak do .63, noc do .92, svitanie do 1
const DN_PH=[.55,.63,.92];
const DN_PAL={
  day:   { bg:0xbfd9e8, hs:0xdfeaf5, hg:0x9a9080, hi:.62, sc:0xfff2d8, si:.75, tint:[1,1,1],       cloud:0xffffff },
  dusk:  { bg:0xf0b48c, hs:0xf2c9a6, hg:0x86705e, hi:.5,  sc:0xff9a55, si:.55, tint:[1,.8,.68],    cloud:0xffc39c },
  night: { bg:0x0c1324, hs:0x34466a, hg:0x15161c, hi:.26, sc:0x9db2e2, si:.14,  tint:[.17,.2,.3],  cloud:0x2d3549 } };
const dnC=(()=>{ const o={}; for(const k in DN_PAL){ const P=DN_PAL[k]; o[k]={ bg:new THREE.Color(P.bg), hs:new THREE.Color(P.hs), hg:new THREE.Color(P.hg), sc:new THREE.Color(P.sc), cloud:new THREE.Color(P.cloud) }; } return o; })();
const dnTmp={ a:new THREE.Color(), b:new THREE.Color() };
function dnSm(x){ return x*x*(3-2*x); }
function dnPhase(f){
  if(f<DN_PH[0]) return [1,0];
  if(f<DN_PH[1]){ const p=(f-DN_PH[0])/(DN_PH[1]-DN_PH[0]); return [1-dnSm(p), Math.sin(Math.PI*p)]; }
  if(f<DN_PH[2]) return [0,0];
  const p=(f-DN_PH[2])/(1-DN_PH[2]); return [dnSm(p), Math.sin(Math.PI*p)];
}
// farba podľa dňa/noci a západu: deň↔noc podľa L, k tomu príchuť západu podľa S
function dnMix(key, out){ out.copy(dnC.night[key]).lerp(dnC.day[key],DN.L); return out.lerp(dnC.dusk[key],DN.S*.85); }
function dnNum(key){ const n=DN_PAL.night[key], d=DN_PAL.day[key], s=DN_PAL.dusk[key]; const v=n+(d-n)*DN.L; return v+(s-v)*DN.S*.85; }

/* ---------- obloha: mesiačik a hviezdičky ako detská kresba (ako slniečko a obláčiky v sky.js) ---------- */
// kosák mesiačika: veľký kruh bez posunutého kruhu; obrys len po okrajoch kosáka
function moonTexture(){
  return texCanvas(512,512,g=>{
    const O=[250,262,178], I=[372,196,160];
    const inO=(x,y)=>Math.hypot(x-O[0],y-O[1])<=O[2]+1, inI=(x,y)=>Math.hypot(x-I[0],y-I[1])<I[2]-1;
    crayonFill(g,()=>{ g.beginPath(); g.arc(O[0],O[1],O[2],0,Math.PI*2); },'#ffe37a',9);
    g.globalCompositeOperation='destination-out'; g.beginPath(); g.arc(I[0],I[1],I[2],0,Math.PI*2); g.fill(); g.globalCompositeOperation='source-over';   // vykrojenie kosáka
    const edge=(C,keep)=>{ const run=[], out=[]; for(const p of circlePts(C[0],C[1],C[2],72,.03)){ if(keep(p[0],p[1])) run.push(p); else if(run.length){ out.push(run.splice(0)); } } if(run.length) out.push(run); return out; };
    for(const r of edge(O,(x,y)=>!inI(x,y))) if(r.length>1) crayonLine(g,r,'#e0a316',11,3);
    for(const r of edge(I,(x,y)=>inO(x,y))) if(r.length>1) crayonLine(g,r,'#e0a316',11,3);
    // ospalá tvárička z profilu: zavreté očko s mihalnicami, líčko, úsmev
    const eye=[]; for(let i=0;i<=10;i++){ const a=Math.PI*(.12+.76*i/10); eye.push([150+Math.cos(a)*24, 218+Math.sin(a)*13]); }
    crayonLine(g,eye,'#5a3a14',8,3);
    for(const k of [-1,0,1]) crayonLine(g,[[150+k*15,234],[150+k*20,247]],'#5a3a14',5,2);
    g.fillStyle='rgba(255,130,120,.5)'; g.beginPath(); g.ellipse(176,282,24,15,0,0,Math.PI*2); g.fill();
    const sm=[]; for(let i=0;i<=12;i++){ const a=Math.PI*(.25+.55*i/12); sm.push([132+Math.cos(a)*42, 300+Math.sin(a)*30]); }
    crayonLine(g,sm,'#7a3a12',8,3);
    // „zzz" – mesiačik spinká
    g.fillStyle='#6f8fb8'; g.font='bold 54px "Comic Sans MS", "Segoe Print", sans-serif'; g.fillText('z',398,370); g.font='bold 40px "Comic Sans MS", sans-serif'; g.fillText('z',440,325); g.font='bold 30px "Comic Sans MS", sans-serif'; g.fillText('z',470,290);
  });
}
// hviezdička: päťcípa, vyfarbená voskovkou, niektoré s tváričkou
function starTexture(face, col){
  return texCanvas(256,256,g=>{
    const c=128, pts=[]; for(let i=0;i<=10;i++){ const a=-Math.PI/2+i*Math.PI/5, r=i%2? 46 : 108; pts.push([c+Math.cos(a)*r, c+8+Math.sin(a)*r]); }
    crayonFill(g,()=>{ g.beginPath(); pts.forEach(([x,y],i)=>i? g.lineTo(x,y) : g.moveTo(x,y)); g.closePath(); },col[0],8);
    crayonLine(g,pts,col[1],9,3);
    if(face){ for(const sx of [-1,1]){ g.fillStyle='#3a2a1a'; g.beginPath(); g.arc(c+sx*18,c+2,6,0,Math.PI*2); g.fill(); }
      const sm=[]; for(let i=0;i<=8;i++){ const a=Math.PI*(.2+.6*i/8); sm.push([c+Math.cos(a)*18, c+14+Math.sin(a)*12]); } crayonLine(g,sm,'#7a3a12',5,2); }
  });
}
function dnBuildSky(){
  const mk=tex=>{ const m=new THREE.SpriteMaterial({ map:tex, fog:false, transparent:true, depthWrite:false, opacity:0 }); m.userData.glow=true;
    const sp=new THREE.Sprite(m); sp.frustumCulled=false; sp.renderOrder=-3; sp.visible=false; scene.add(sp); return sp; };
  // hviezdičky: rozhodené po oblohe, rôzne veľké, niektoré s tváričkou; jemne blikajú
  const cols=[['#fff07a','#e8b21c'],['#fff7b8','#e6c34a'],['#ffe58a','#f0a020']];
  const texs=[0,1,2,3,4,5].map(i=>new THREE.CanvasTexture(starTexture(i%3===0, cols[i%3])));
  DN.stars=[];
  for(let i=0;i<70;i++){ const s=mk(texs[i%texs.length]), big=i%6===0, w=big? 150+Math.random()*40 : 70+Math.random()*50;
    s.userData={ az:Math.random()*Math.PI*2, el:(8+Math.pow(Math.random(),1.3)*50)*Math.PI/180, d:2000+Math.random()*120, w, ph:Math.random()*6.3, sp:1.2+Math.random()*2.2 };
    s.scale.set(w,w,1); s.material.rotation=(Math.random()-.5)*.6; DN.stars.push(s); }
  DN.moon=mk(new THREE.CanvasTexture(moonTexture())); DN.moon.scale.set(400,400,1); DN.moon.renderOrder=-2;
  if(SKY.sun) SKY.sun.material.userData.glow=true;
}

// kužeľ lúča: vrchol v reflektore, otvára sa do +z
function dnBeamGeo(r, len){ const g=new THREE.ConeGeometry(r, len, 28, 1, true); g.translate(0,-len/2,0); g.rotateX(-Math.PI/2); return g; }
// lúč slabne do diaľky a k okrajom (stred lúča – kolmo na pohľad – hustejší)
function dnBeamMat(len){
  const m=new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false,
    uniforms:{ uI:{ value:0 }, uL:{ value:len }, uC:{ value:new THREE.Color(0xfff1d6) } },
    vertexShader:`uniform float uL; varying float vT; varying vec3 vN, vV;
      void main(){ vT=position.z/uL; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader:`uniform float uI; uniform vec3 uC; varying float vT; varying vec3 vN, vV;
      void main(){ float e=pow(abs(dot(normalize(vN),normalize(vV))),1.6);
        float a=uI*e*pow(1.-clamp(vT,0.,1.),1.7)*smoothstep(0.,.06,vT); gl_FragColor=vec4(uC*a,1.); }` });
  m.userData.glow=true; return m;
}
/* ---------- reflektory vlakov: 2 sady vopred (najviac 2 idúce vlaky), väčší kužeľ ako auto ---------- */
function dnBuildTrainLights(){
  const len=95, g=dnBeamGeo(10,len), glowTex=new THREE.CanvasTexture(texCanvas(64,64,c=>{ const gr=c.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,250,235,1)'); gr.addColorStop(.3,'rgba(255,240,200,.55)'); gr.addColorStop(1,'rgba(255,230,180,0)'); c.fillStyle=gr; c.fillRect(0,0,64,64); }));
  DN.trainLights=[0,1].map(()=>{
    const L=new THREE.SpotLight(0xfff4e0, 0, 320, .32, .5, .4); L.castShadow=false; scene.add(L); scene.add(L.target);
    const m=dnBeamMat(len), grp=new THREE.Group(); grp.visible=false;
    const gm=new THREE.SpriteMaterial({ map:glowTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); gm.userData.glow=true;
    for(const sd of [-1,1]){ const c=new THREE.Mesh(g,m); c.position.set(sd*.62,1.45,.2); c.rotation.x=.01; c.frustumCulled=false; c.renderOrder=5; grp.add(c);
      const sp=new THREE.Sprite(gm); sp.position.set(sd*.62,1.45,.25); sp.scale.set(1.3,1.3,1); grp.add(sp); }
    const top=new THREE.Sprite(gm); top.position.set(0,3.55,.25); top.scale.set(1.1,1.1,1); grp.add(top);   // horné svetlo nad oknami
    scene.add(grp); return { L, m, grp, T:null, car:null };
  });
}
function dnUpdateTrainLights(on){
  const P=DN.trainLights; if(!P || typeof TRAINS==='undefined') return;
  const list=TRAINS.moving.filter(T=>T.cars[0] && T.cars[0].mesh.visible);
  for(const S of P) if(S.T && !list.includes(S.T)) S.T=null;              // vlak zmizol → sada sa uvoľní
  for(const T of list) if(!P.some(S=>S.T===T)){ const S=P.find(S=>!S.T); if(S) S.T=T; }
  for(const S of P){ const T=S.T;
    if(!T || on<=.01){ S.grp.visible=false; S.L.intensity=0; continue; }
    const a=curveAt(T.R.C,T.s-.3), b=curveAt(T.R.C,T.s+3);                // čelo vlaku a smer jazdy
    let dx=b.x-a.x, dz=b.z-a.z; const l=Math.hypot(dx,dz)||1; dx/=l; dz/=l;
    if(S.car!==T.cars[0]){ S.car=T.cars[0]; const l=(TRAIN_TYPES[S.car.type]||{}).lamp||[.62,1.45,.1,3.55,.1];     // svetlá presne na lampách vedúceho vozidla
      S.grp.children.forEach((o,i)=>{ if(i===4) o.position.set(0,l[3],.42-l[4]); else o.position.set((i<2? -1 : 1)*l[0],l[1],.42-l[2]); }); }
    S.grp.visible=true; S.grp.position.set(a.x,a.y,a.z); S.grp.rotation.y=Math.atan2(dx,dz);
    S.m.uniforms.uI.value=on*.3;
    S.L.intensity=on*6; S.L.position.set(a.x,a.y+2.2,a.z); S.L.target.position.set(a.x+dx*90,a.y-1,a.z+dz*90); S.L.target.updateMatrixWorld(); }
}
/* ---------- vrtuľník: pozičné svetlá, zábleskové majáky, modré policajné majáky a svetlomet na hráča (svetlo je v scéne stále – počet svetiel sa nemení) ---------- */
function dnBuildHeliLights(){
  const L=new THREE.SpotLight(0xf4f8ff, 0, 420, .085, .45, .3); L.castShadow=false; scene.add(L); scene.add(L.target);
  const beamM=dnBeamMat(1); beamM.uniforms.uC.value.set(0xeef4ff);
  const beam=new THREE.Mesh(dnBeamGeo(.075,1),beamM); beam.visible=false; beam.frustumCulled=false; beam.renderOrder=5; scene.add(beam);
  const tex=new THREE.CanvasTexture(texCanvas(64,64,c=>{ const gr=c.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.25,'rgba(255,255,255,.6)'); gr.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=gr; c.fillRect(0,0,64,64); }));
  const spr=(col,sz)=>{ const m=new THREE.SpriteMaterial({ map:tex, color:col, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, opacity:0 });
    m.userData.glow=true; const sp=new THREE.Sprite(m); sp.scale.set(sz,sz,1); return sp; };
  DN.heli={ L, beam, beamM, on:false, t:0, s:{ red:spr(0xff2a20,1.5), green:spr(0x30ff60,1.5), tail:spr(0xffffff,1.1), top:spr(0xff1a10,2.6), bottom:spr(0xff1a10,2.6), search:spr(0xf4f8ff,3.4) } };
  // modré policajné majáky: bežné (nie aditívne) prelínanie – vidno ich aj cez deň proti svetlej oblohe
  const blue=sz=>{ const sp=spr(0x2a5cff,sz); sp.material.blending=THREE.NormalBlending; return sp; };
  Object.assign(DN.heli.s,{ blueL:blue(3.4), blueR:blue(3.4), blueB:blue(3) });
}
function dnUpdateHeliLights(dt, on){
  const H=DN.heli; if(!H || typeof HELI==='undefined') return;
  const g=HELI.group, live=HELI.air && g && g.visible;   // svetlá len vo vzduchu a pri roztáčaní (nie na heliporte)
  if(live && !H.on && HELI.lightPts){ for(const k in H.s) if(HELI.lightPts[k]){ H.s[k].position.fromArray(HELI.lightPts[k]); g.add(H.s[k]); } H.on=true; }
  if(!live){ H.L.intensity=0; H.beam.visible=false; for(const k in H.s) H.s[k].material.opacity=0; return; }
  H.t+=dt;
  const flash=(H.t%1.1)<.09, flash2=((H.t+.55)%1.1)<.09;               // majáky blikajú striedavo ~1× za sekundu
  H.s.red.material.opacity=H.s.green.material.opacity=H.s.tail.material.opacity=on;
  H.s.top.material.opacity=flash? Math.max(.6,on) : 0; H.s.bottom.material.opacity=flash2? Math.max(.6,on) : 0;
  // modré majáky: dvojité zábleskovanie vľavo/vpravo ako policajné auto (policeBeacons, police.js), spodný s oboma
  const ph=(H.t*1.6)%1, Lon=ph<.12||(ph>.2&&ph<.32), Ron=(ph>.5&&ph<.62)||(ph>.7&&ph<.82);
  H.s.blueL.material.opacity=Lon? 1 : 0; H.s.blueR.material.opacity=Ron? 1 : 0; H.s.blueB.material.opacity=Lon||Ron? .9 : 0;
  // svetlomet: v noci, keď je hráč do 450 m, mieri na auto
  const P=HELI.lightPts.search, src=g.localToWorld(new THREE.Vector3(P[0],P[1],P[2]));
  const ty=(car.y||groundH(car.x,car.z))+.5, dx=car.x-src.x, dy=ty-src.y, dz=car.z-src.z, d=Math.hypot(dx,dy,dz);
  const sOn=on*Math.max(0,Math.min(1,(450-HELI.dist)/80));
  H.s.search.material.opacity=sOn;
  const cine=typeof STO!=='undefined' && STO.cine && STO.cine.cam;
  H.L.intensity=sOn*(cine? 1.4 : 1.6+7.4*DN.uNight.value**4); H.beam.visible=sOn>.01;   // plná sila patrí tme: za súmraku a zblízka vo filmovej scéne by hráča presvetlil do biela
  if(sOn>0){ H.L.position.copy(src); H.L.target.position.set(car.x,ty,car.z); H.L.target.updateMatrixWorld();
    const len=Math.min(d,200); H.beam.position.copy(src); H.beam.scale.set(len,len,len); H.beam.lookAt(car.x,ty,car.z); H.beamM.uniforms.uI.value=sOn*.35; }
}
/* ---------- reflektory auta (jedno kužeľové svetlo pred autom – počet svetiel v scéne sa nemení) ---------- */
function dnBuildHeadlight(){
  const L=new THREE.SpotLight(0xfff1d6, 0, 200, .4, .5, .5); L.castShadow=false;
  scene.add(L); scene.add(L.target); DN.head=L;
  // viditeľný lúč v ovzduší: dva aditívne kužele z reflektorov, slabnú do diaľky a k okrajom
  const len=38, g=dnBeamGeo(4.2,len), m=dnBeamMat(len);
  const beams=new THREE.Group(); beams.visible=false;
  for(const s of [-1,1]){ const c=new THREE.Mesh(g,m); c.userData.side=s; c.rotation.x=.012; c.frustumCulled=false; c.renderOrder=5; beams.add(c); }
  DN.beams=beams; DN.beamM=m;
}

/* ---------- materiály, ktoré nesvietia samy (MeshBasic, sprity): stmavia sa farbou ---------- */
function dnScanTint(){
  scene.traverse(o=>{ const ms=o.material; if(!ms) return;
    for(const m of Array.isArray(ms)? ms : [ms]){
      if(DN.seen.has(m)) continue; DN.seen.add(m);
      const im=texMemSrc(m.map); if(im && im._win) dnPatchFacade(m);   // okná vlastných fasád v noci
      if(!(m.isMeshBasicMaterial || m.isSpriteMaterial) || !m.color) continue;
      if(m.userData.glow || m.blending===THREE.AdditiveBlending || m.depthTest===false) continue;   // svetlá, bubliny, žiara
      m.userData.dnBase=m.color.clone(); DN.tinted.push(m); DN.lastTint=-1; } });
}
function dnApplyTint(){
  const t=DN_PAL, k=[0,1,2].map(i=>{ const v=t.night.tint[i]+(1-t.night.tint[i])*DN.L; return v+(t.dusk.tint[i]-v)*DN.S*.85; });
  const key=Math.round(k[0]*200)+Math.round(k[2]*200)*1000; if(key===DN.lastTint) return; DN.lastTint=key;
  for(const m of DN.tinted) m.color.setRGB(m.userData.dnBase.r*k[0], m.userData.dnBase.g*k[1], m.userData.dnBase.b*k[2]);
}

/* ---------- okná budov: maska okien z textúr fasád, v noci náhodne rozsvietené (podľa modulu fasády a miesta) ---------- */
function dnWindowMask(cv){
  const m=document.createElement('canvas'); m.width=cv.width; m.height=cv.height; const g=m.getContext('2d');
  g.fillStyle='#000'; g.fillRect(0,0,m.width,m.height);
  for(const [x,y,w,h,shop] of cv._win){ g.fillStyle=shop? '#ffff00' : '#ff0000'; g.fillRect(x+4,y+4,w-8,h-8); }
  const t=new THREE.CanvasTexture(m); return t;
}
function dnPatchBuildings(){
  if(typeof BLD_MATS==='undefined' || !BLD_MATS || BLD_ARR) return;   // pole textúr má okná v alfe
  BLD_MATS.forEach((mat,i)=>{ const tex=BLD_TEX[i], cv=tex && tex.image; if(!cv || !cv._win) return;
    const mask=dnWindowMask(cv); mask.wrapS=tex.wrapS; mask.wrapT=tex.wrapT;
    mat.onBeforeCompile=sh=>{
      sh.uniforms.uDnNight=DN.uNight; sh.uniforms.uDnMask={ value:mask };
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vDnW;')
        .replace('#include <project_vertex>','#include <project_vertex>\nvDnW=(modelMatrix*vec4(transformed,1.0)).xyz;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDnNight; uniform sampler2D uDnMask; varying vec3 vDnW;')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  if(uDnNight>.01){ vec4 wm=texture2D(uDnMask,vUv);
    if(wm.r>.5){ vec2 blk=floor(vDnW.xz/23.0);
      float h=fract(sin(dot(vec4(floor(vUv),blk),vec4(12.9898,78.233,37.719,4.581)))*43758.5453);
      float p=wm.g>.5? .85 : .34;
      if(h<p) totalEmissiveRadiance+=uDnNight*(h<p*.72? vec3(1.0,.78,.46) : vec3(.72,.82,1.0))*.9; } }`); };
    mat.needsUpdate=true; });
  for(const m of BLD_MATS) zimPatch(m,'R');   // sneh na strechách (winter.js)
}
// vlastné fasády z plátna (stanica, plaváreň, vežiaky, poliklinika, Družba, Kľačany…): okná zapísané cez facWinMark;
// maska: R = okno, G = náhoda pre každé okno zvlášť (svieti ~38 %, výklady/sklo foyer ~85 %), B = výklad
function dnFacadeMask(cv){
  if(cv._winMask) return cv._winMask;
  const m=document.createElement('canvas'); m.width=cv.width; m.height=cv.height; const g=m.getContext('2d');
  g.fillStyle='#000'; g.fillRect(0,0,m.width,m.height);
  cv._win.forEach(([x,y,w,h,shop],i)=>{ const r=Math.floor((Math.sin((i+1)*12.9898+cv.width*.731+cv.height*1.37)*43758.5453%1+1)%1*255), ins=Math.min(2,w*.08,h*.08);
    g.fillStyle='rgb(255,'+r+','+(shop?255:0)+')'; g.fillRect(x+ins,y+ins,w-2*ins,h-2*ins); });
  return cv._winMask=new THREE.CanvasTexture(m);
}
function dnPatchFacade(mat){
  const tex=mat.map, cv=texMemSrc(tex); if(!cv || !cv._win || !cv._win.length || mat.userData.dnWin) return;
  if(!(mat.isMeshLambertMaterial || mat.isMeshPhongMaterial || mat.isMeshStandardMaterial)) return;
  if(typeof BLD_MATS!=='undefined' && BLD_MATS && (BLD_MATS.includes(mat) || BLD_TEX.includes(tex))) return;   // bežné budovy a ich textúry má dnPatchBuildings
  mat.userData.dnWin=true; const mask=dnFacadeMask(cv); mask.flipY=tex.flipY; mask.wrapS=tex.wrapS; mask.wrapT=tex.wrapT;
  mask.minFilter=mask.magFilter=THREE.NearestFilter; mask.generateMipmaps=false;   // bez prelínania masky: inak by pri zhasnutých oknách svietili okraje   // vUv už obsahuje posun/opakovanie textúry
  const prev=mat.onBeforeCompile, pk=Object.prototype.hasOwnProperty.call(mat,'customProgramCacheKey')? mat.customProgramCacheKey() : '';   // kľúč pôvodnej úpravy (sneh vo winter.js), inak by sa zdieľal nesprávny shader
  mat.onBeforeCompile=(sh,r)=>{ if(prev) prev(sh,r);
    sh.uniforms.uDnNight=DN.uNight; sh.uniforms.uDnFac={ value:mask };
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDnNight; uniform sampler2D uDnFac;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  if(uDnNight>.01){ vec4 wm=texture2D(uDnFac,vUv);
    if(wm.r>.5){ float p=wm.b>.5? .85 : .38;
      if(wm.g<p) totalEmissiveRadiance+=uDnNight*(wm.g<p*.72? vec3(1.0,.78,.46) : vec3(.72,.82,1.0))*.9; } }`); };
  mat.customProgramCacheKey=()=>'dnFacade'+(prev? '+' : '')+pk;
  mat.needsUpdate=true;
}
// okná vlakov (tmavé sklo vo farbách vrcholov) v noci svietia
function dnPatchTrains(){
  if(typeof trainMat!=='function') return;
  const m=trainMat(), dark=new THREE.Color(TC.dark);
  m.onBeforeCompile=sh=>{
    sh.uniforms.uDnNight=DN.uNight; sh.uniforms.uDnDark={ value:dark };
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDnNight; uniform vec3 uDnDark;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  #ifdef USE_COLOR
  if(uDnNight>.01 && distance(vColor.rgb,uDnDark)<.03) totalEmissiveRadiance+=uDnNight*vec3(1.0,.88,.62)*.8;
  #endif`); };
  zimPatch(m,'V');       // sneh až po oknách – pôvodný onBeforeCompile sa zavolá prvý
  m.needsUpdate=true;
}

/* ---------- pouličné lampy: polohy pre celú mapu (cesty v meste a v obciach), stavba po dlaždiciach ---------- */
const DN_LAMP_HW={ primary:34, secondary:34, tertiary:32, unclassified:32, residential:30, living_street:28, primary_link:34, secondary_link:34, tertiary_link:32 };
function dnInitLamps(){
  const W=WORLD, out=[], q=[], qb=[]; let n=0;
  const builtUp=(x,z)=>{ if(inCity(x,z)) return true; W.bldGrid.query(x,z,qb); let k=0; for(const b of qb) if(!b.noRender && Math.hypot(b.cx-x,b.cz-z)<45 && ++k>=2) return true; return false; };
  for(const r of W.roads){
    const step=DN_LAMP_HW[r.hw]; if(!step || r.id===POK.ID || r.bridge || r.deckH || r.ramp || r.tunnel || r.pts.length<2) continue;
    const hw=roadHW(r)||3;                                          // polovičná šírka cesty (ako úseky v roadGrid)
    let acc=(Math.abs((r.id|0)*7919)%997)/997*step;                     // posun podľa cesty (nie všetky začínajú na rovnakom mieste)
    for(let i=1;i<r.pts.length;i++){ const A=r.pts[i-1], B=r.pts[i], L=Math.hypot(B.x-A.x,B.z-A.z); if(L<1e-6) continue;
      const ux=(B.x-A.x)/L, uz=(B.z-A.z)/L, rx=-uz, rz=ux;
      for(let d=step-acc; d<L; d+=step){
        const cx=A.x+ux*d, cz=A.z+uz*d, side=1, off=hw+1.1, px=cx+rx*off*side, pz=cz+rz*off*side;
        if(!builtUp(cx,cz)) continue;
        // nie do inej cesty (križovatky), do vlastnej v ostrej zákrute ani do budovy
        let ok=true; W.roadGrid.query(px,pz,q); for(const sg of q) if(segClosest(px,pz,sg.ax,sg.az,sg.bx,sg.bz).d<(sg.hw||3)+(sg.road===r? .5 : .8)){ ok=false; break; }
        if(!ok) continue;
        W.bldGrid.query(px,pz,qb); if(qb.some(b=>!b.noRender && pointInPoly(px,pz,b.pts))) continue;
        out.push({ x:px, z:pz, ax:-rx*side, az:-rz*side, rx:cx, rz:cz }); }
      acc=(acc+L)%step; } }
  out.push(...hpkLamps());                                          // parkovisko pri hrade (hrad-park.js)
  out.push(...pokLamps());                                          // dvojramenné a jednoramenné lampy pri OD Pokrok (pokrok.js)
  out.push(...pkyLamps());                                          // guľové lampy za OD Pokrok (pokrok-yard.js)
  out.push(...pkaLamps());                                          // nízke lampy v parkoch (parks.js)
  out.push(...sqrLamps());                                          // lampy na Námestí hrdinov (square.js)
  for(const l of out){ const t=tileAt(l.x,l.z); if(!t) continue; (t.lamps||(t.lamps=[])).push(l); n++; if(l.fix) continue;      // stojí napevno, prekážku má vlastnú
    // stĺp – kolízia ako stĺpik závory
    const pb={ pts:[0,1,2,3].map(k=>({ x:l.x+Math.cos(k*Math.PI/2)*.22, z:l.z+Math.sin(k*Math.PI/2)*.22 })), cx:l.x, cz:l.z, area:.2, levels:0, type:'barrier', noRender:true, id:'lamp'+Math.round(l.x)+'_'+Math.round(l.z), rad:1.5, knock:l, knockKind:'lamp' };
    W.bldGrid.add(l.x,l.z,pb); }
  // spoločné geometrie a materiály (dlaždice ich pri uvoľnení nemažú)
  const sh=o=>{ o.userData.shared=true; return o; };
  const glowTex=new THREE.CanvasTexture(texCanvas(128,128,g=>{ const gr=g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,'rgba(255,236,190,1)'); gr.addColorStop(.25,'rgba(255,205,130,.6)'); gr.addColorStop(1,'rgba(255,180,90,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128); }));
  const poolTex=new THREE.CanvasTexture(texCanvas(128,128,g=>{ const gr=g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0,'rgba(255,214,150,.95)'); gr.addColorStop(.45,'rgba(255,190,110,.45)'); gr.addColorStop(1,'rgba(255,170,80,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128); }));
  const pole=sh(new THREE.CylinderGeometry(.065,.1,7.6,7)), arm=sh(new THREE.BoxGeometry(.07,.07,1.5)), head=sh(new THREE.BoxGeometry(.32,.13,.6));
  const poleM=sh(new THREE.MeshLambertMaterial({ color:0x8c9296 })), headM=sh(new THREE.MeshBasicMaterial({ color:0x9aa0a4 }));
  headM.userData.glow=true;
  const poolM=sh(new THREE.MeshBasicMaterial({ map:poolTex, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, polygonOffset:true, polygonOffsetFactor:0, polygonOffsetUnits:-8 }));
  const haloM=sh(new THREE.PointsMaterial({ map:glowTex, size:3.4, sizeAttenuation:true, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
  poolM.visible=haloM.visible=false;
  DN.lampKit={ pole, arm, head, poleM, headM, poolM, haloM };
  xmsLampInit(out);                                                 // vianočné ozdoby v okolí námestia (xmas.js)
  console.log('Pouličné lampy: '+n);
}
// svetelné kruhy pod lampami v jednej sieti: trojuholníky terénu orezané na štvorec kruhu, takže svetlo leží presne na zemi 2 cm pod úrovňou, na ktorej stoja kolesá a nohy
// (keby bolo vyššie, kreslilo by sa cez spodok pneumatík). Vozovky nezapisujú hĺbku, preto ho vidno aj na nich. pts = [x, z], S = strana (m); hide(i,on) kruh skryje (spadnutá lampa)
const POOL_Y=ROAD_Y-.02;
// konvexný mnohouholník [[x,z],…] rozrezaný po trojuholníkoch terénu: fn(časť) pre každý kus, ktorý leží v jednej rovine
function groundPieces(C, fn){
  let ar=0; for(let i=0;i<C.length;i++){ const a=C[i], b=C[(i+1)%C.length]; ar+=a[0]*b[1]-b[0]*a[1]; } const sg=ar<0? -1 : 1, X=C.map(p=>p[0]), Z=C.map(p=>p[1]), x0=Math.min(...X), x1=Math.max(...X), z0=Math.min(...Z), z1=Math.max(...Z), cx=(x0+x1)/2, cz=(z0+z1)/2;
  const city=DEM.ok && Math.abs(cx)<=WORLD_HALF && Math.abs(cz)<=WORLD_HALF, G=city? DEM : RDEM; if(!G.ok){ fn(sg>0? C.slice().reverse() : C); return; } const s=G.step;
  const cut=(L,a,b)=>{ const o=[], d=p=>((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))*sg; for(let i=0;i<L.length;i++){ const p=L[i], q=L[(i+1)%L.length], u=d(p), v=d(q); if(u>=0) o.push(p); if(u*v<0){ const t=u/(u-v); o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]); } } return o; };
  for(let j=Math.floor((z0-G.z0)/s);j*s+G.z0<z1;j++) for(let i=Math.floor((x0-G.x0)/s);i*s+G.x0<x1;i++){ const x=G.x0+i*s, z=G.z0+j*s;
    for(let L of [[[x,z],[x,z+s],[x+s,z]],[[x+s,z],[x,z+s],[x+s,z+s]]]){ for(let k=0;k<C.length && L.length>2;k++) L=cut(L,C[k],C[(k+1)%C.length]); if(L.length>2) fn(L); } }
}
function lampPools(pts, S, mat){
  const P=[], U=[], I=[], R=[], h=S/2;
  for(const [x,z,np] of pts){ const i0=I.length; if(!np) groundPieces([[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h]],L=>{ const b=P.length/3;
      for(const q of L){ P.push(q[0],groundH(q[0],q[1])+POOL_Y,q[1]); U.push((q[0]-x)/S+.5,(q[1]-z)/S+.5); } for(let k=1;k<L.length-1;k++) I.push(b,b+k,b+k+1); });
    R.push([i0,I.length]); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setIndex(P.length/3>65535? new THREE.Uint32BufferAttribute(I,1) : new THREE.Uint16BufferAttribute(I,1)); g.computeBoundingSphere();
  const o=new THREE.Mesh(g,mat), ix=g.index; o.hide=(k,on)=>{ for(let q=R[k][0];q<R[k][1];q++) ix.array[q]=on? 0 : I[q]; ix.needsUpdate=true; }; return o;
}
function buildLampsTile(t){
  const Ls=t.lamps, K=DN.lampKit; if(!Ls || !Ls.length || !K) return;
  const n=Ls.length, tw=Ls.filter(l=>l.dbl), mk=(g,m,k)=>{ const IM=new THREE.InstancedMesh(g,m,n+(k||0)); IM.frustumCulled=true; return IM; };
  const P=mk(K.pole,K.poleM), A=mk(K.arm,K.poleM,tw.length), H=mk(K.head,K.headM,tw.length), Q=lampPools(Ls.map(l=>[l.x+l.ax*2.6,l.z+l.az*2.6,l.np]),17,K.poolM);
  P.castShadow=true; const halo=new Float32Array(n*3);
  const m=new THREE.Matrix4(), qt=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), one=new THREE.Vector3(1,1,1), v=new THREE.Vector3();
  Ls.forEach((l,i)=>{ const gy=groundH(l.x,l.z), rot=Math.atan2(l.ax,l.az); qt.setFromAxisAngle(up,rot);
    if(l.fix){ m.makeScale(0,0,0); for(const I of [P,A,H]) I.setMatrixAt(i,m); halo[i*3]=l.x; halo[i*3+1]=gy+l.fix; halo[i*3+2]=l.z; return; }      // stĺp a guľu kreslí jej modul, tu je len svetlo
    if(l.low){ const s=new THREE.Vector3(.8,.5,.8); m.compose(v.set(l.x,gy+1.9,l.z),qt,s); P.setMatrixAt(i,m); m.compose(v.set(l.x,gy+3.78,l.z),qt,s.set(6,.6,.28)); A.setMatrixAt(i,m); m.compose(v.set(l.x,gy+3.98,l.z),qt,s.set(1,2.7,.53)); H.setMatrixAt(i,m); halo[i*3]=l.x; halo[i*3+1]=gy+4; halo[i*3+2]=l.z; return; }      // parková: 4 m stĺp, lampáš na vrchu
    m.compose(v.set(l.x,gy+3.8,l.z),qt,one); P.setMatrixAt(i,m);
    m.compose(v.set(l.x+l.ax*.72,gy+7.5,l.z+l.az*.72),qt,one); A.setMatrixAt(i,m);
    const hx=l.x+l.ax*1.45, hz=l.z+l.az*1.45; m.compose(v.set(hx,gy+7.42,hz),qt,one); H.setMatrixAt(i,m);
    halo[i*3]=hx; halo[i*3+1]=gy+7.25; halo[i*3+2]=hz; });
  tw.forEach((l,k)=>{ const gy=groundH(l.x,l.z); l._tw=n+k; qt.setFromAxisAngle(up,Math.atan2(-l.ax,-l.az)); m.compose(v.set(l.x-l.ax*.72,gy+7.5,l.z-l.az*.72),qt,one); A.setMatrixAt(n+k,m); m.compose(v.set(l.x-l.ax*1.45,gy+7.42,l.z-l.az*1.45),qt,one); H.setMatrixAt(n+k,m); });   // druhé rameno
  // InstancedMesh v r128 nemá vlastnú obálku – guľa všetkých lámp dlaždice (imCullOn), za kamerou sa nekreslia
  for(const IM of [P,A,H]){ IM.instanceMatrix.needsUpdate=true; imCullOn(IM); }
  for(const o of [P,A,H,Q]){ sceneAdd(o); (t.lod||(t.lod=[])).push(o); }
  const hg=new THREE.BufferGeometry(); hg.setAttribute('position',new THREE.BufferAttribute(halo,3));
  const pts=new THREE.Points(hg,K.haloM); sceneAdd(pts); (t.lod||(t.lod=[])).push(pts);
  if(typeof knockRegister==='function') Ls.forEach((l,i)=>l.fix || knockRegister(l,'lamp',[{ im:P, i },{ im:A, i },{ im:H, i },...(l.dbl? [{ im:A, i:l._tw },{ im:H, i:l._tw }] : []),...xmsLampParts(l)],{ x:l.x, y:groundH(l.x,l.z), z:l.z },[{ o:Q, i }],{ pts, i }));   // zraziteľná lampa
}

/* ---------- autobusy: svetlá vpredu a vzadu (sprity), okná cez emisnú masku textúry ---------- */
function dnBusGlow(mesh){
  if(!DN.busGlow){ const tx=c=>new THREE.CanvasTexture(texCanvas(64,64,g=>{ const gr=g.createRadialGradient(32,32,0,32,32,32);
      gr.addColorStop(0,c[0]); gr.addColorStop(.3,c[1]); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); }));
    const mm=t=>{ const m=new THREE.SpriteMaterial({ map:t, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0 }); m.userData.glow=true; return m; };
    DN.busGlow={ front:mm(tx(['rgba(255,250,235,1)','rgba(255,240,200,.5)'])), rear:mm(tx(['rgba(255,60,50,1)','rgba(255,30,20,.5)'])) }; }
  const body=mesh.children[0];
  for(const sx of [-1,1]){
    const f=new THREE.Sprite(DN.busGlow.front); f.scale.set(1.3,1.3,1); f.position.set(sx*(BUS_W/2-.38),.62,BUS_L/2+.08); body.add(f);
    const r=new THREE.Sprite(DN.busGlow.rear); r.scale.set(.9,.9,1); r.position.set(sx*(BUS_W/2-.2),1.0,-BUS_L/2-.06); body.add(r); }
}

/* ---------- hlavný krok ---------- */
function dnInit(){
  dnBuildSky(); dnBuildHeadlight(); dnBuildTrainLights(); dnBuildHeliLights(); dnPatchBuildings(); dnPatchTrains(); dnScanTint();
}
// dráha slnka pre Levice (48,2° s. š.): kompasový azimut východu, na poludnie juh, západ súmerne; v zime 126° → 234° a nízko, v lete 52° → 308° a vysoko.
// Zimná výška na poludnie je trochu väčšia než skutočná (18°), aby neboli celé ulice v tieni. V noci azimut plynulo pokračuje cez sever, mesiac je oproti slnku.
// Vráti [az, el] v radiánoch; az je v osiach sveta: x = sin az (východ), z = cos az (juh)
function dnSunAt(f, dayU){
  const w=typeof ZIM!=='undefined' && ZIM.on, rise=w? 126 : 52, top=w? 25 : 58, night=f>DN_PH[1] && f<DN_PH[2];
  const b= night? 360-rise+2*rise*(f-DN_PH[1])/(DN_PH[2]-DN_PH[1]) : rise+(360-2*rise)*Math.min(1,Math.max(0,dayU));
  return [Math.PI-b*Math.PI/180, (-7+(top+7)*Math.sin(Math.PI*Math.min(1,Math.max(0,dayU))))*Math.PI/180];
}
function dnUpdate(dt, run){
  if(run) DN.t=(DN.t+dt)%DN.T;
  const f=DN.t/DN.T, [L,S]=dnPhase(f); DN.L=L; DN.S=S; DN.N=1-L;
  const N=DN.N;
  // obloha, hmla, svetlá
  dnMix('bg',scene.background); if(scene.fog) scene.fog.color.copy(scene.background);
  if(typeof hemi!=='undefined' && hemi){ dnMix('hs',hemi.color); dnMix('hg',hemi.groundColor); hemi.intensity=dnNum('hi'); }
  dnMix('sc',sun.color); sun.intensity=dnNum('si');
  // slnko: cez deň oblúk z východu na západ; svetlo nikdy nižšie ako 18° (dlhé tiene by blikali), v noci svieti mesiac z druhej strany
  const dayU=((f<DN_PH[2]? f : f-1)-(DN_PH[2]-1))/(DN_PH[1]-(DN_PH[2]-1));        // 0 = začiatok svitania, 1 = koniec súmraku
  const [az,el]=dnSunAt(f,dayU);
  const lightEl= N>.5? 38*Math.PI/180 : Math.max(18*Math.PI/180, el), lightAz= N>.5? az+Math.PI : az, R=117;
  DN.off.set(Math.sin(lightAz)*Math.cos(lightEl)*R, Math.sin(lightEl)*R, Math.cos(lightAz)*Math.cos(lightEl)*R);
  if(SKY.sunDir){ SKY.sunDir.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)); SKY.sun.visible=el>-.06; }
  // mesiac a hviezdy
  const c=camera.position;
  if(DN.moon){ const mv=N>.02; DN.moon.visible=mv; if(!mv) for(const st of DN.stars) st.visible=false;
    if(mv){ const ma=az+Math.PI, me=16*Math.PI/180; DN.moon.position.set(c.x+Math.sin(ma)*Math.cos(me)*2150, c.y+Math.sin(me)*2150, c.z+Math.cos(ma)*Math.cos(me)*2150);
      DN.moon.material.opacity=Math.min(1,N*1.3); DN.moon.material.rotation=Math.sin(SKY.t*.4)*.05;   // jemne sa kolíše ako slniečko
      const so=Math.max(0,N*1.25-.25);
      for(const st of DN.stars){ const u=st.userData, k=1+.13*Math.sin(SKY.t*u.sp+u.ph); st.visible=so>0;
        st.position.set(c.x+Math.sin(u.az)*Math.cos(u.el)*u.d, c.y+Math.sin(u.el)*u.d, c.z-Math.cos(u.az)*Math.cos(u.el)*u.d);
        st.scale.set(u.w*k,u.w*k,1); st.material.opacity=so; } } }
  // obláčiky
  for(const s of SKY.clouds) dnMix('cloud',s.material.color);
  // stmavenie neosvetlených materiálov (nové pribúdajú s dlaždicami)
  DN.scanT-=dt; if(DN.scanT<=0){ DN.scanT=2; dnScanTint(); }
  dnApplyTint();
  // okná budov a vlakov
  DN.uNight.value=Math.max(0,(N-.35)/.65);
  // reflektory hráčovho auta
  const on=Math.max(0,Math.min(1,(N-.25)/.4));
  // stíhačka: pristávacie svetlá na vnútorných krytoch hlavného podvozku (walkaround MiG-29A) – svietia len s vysunutým podvozkom
  const jetOn=typeof JET!=='undefined' && JET.on;
  if(DN.head && jetOn){
    // vo výške zem nesvieti (skutočné pristávacie svetlo z desiatok metrov zem takmer neosvetlí): plné do 4 m nad zemou, nad ~35 m zhasne
    const agl=JET.pos.y-groundH(JET.pos.x,JET.pos.z)-JET.gearH, hk=Math.max(0,Math.min(1,1-(agl-4)/31));
    const lm=JET.landMode===2? 1 : JET.landMode===1? .45 : 0;   // prepínač: vyp / rolovacie (slabšie) / všetky
    const lo=(JET.gear && JET.crashT<=0 && !(typeof BOOM!=='undefined' && BOOM.on))? on*hk*lm : 0; DN.head.intensity=lo*5;
    if(lo>0){ const F=new THREE.Vector3(0,0,1).applyQuaternion(JET.q), U=new THREE.Vector3(0,1,0).applyQuaternion(JET.q), P=JET.pos;
      DN.head.position.set(P.x+F.x*.6-U.x*1.1, P.y+F.y*.6-U.y*1.1, P.z+F.z*.6-U.z*1.1);   // medzi krytmi hlavného podvozku
      DN.head.target.position.set(P.x+F.x*90-U.x*9, P.y+F.y*90-U.y*9, P.z+F.z*90-U.z*9); DN.head.target.updateMatrixWorld(); } }
  else if(DN.head && typeof STO!=='undefined' && STO.cine && STO.cine.cam) stoCineLight(DN.head,on);      // filmová scéna príbehu (story.js)
  else if(DN.head && typeof FOOT!=='undefined' && FOOT.on){ DN.head.intensity= on>0 && footLamp(DN.head)? on*2.5 : 0; }   // pešo: reflektor je baterka, svieti len v ruke (onfoot.js)
  else if(DN.head){ DN.head.intensity=on*(CAR.light? 2 : 5);
    if(on>0){ const fx=Math.cos(car.h), fz=Math.sin(car.h), hl=CAR_HL||2.2, y=car.y;
      DN.head.position.set(car.x+fx*hl,y+1.3,car.z+fz*hl); DN.head.target.position.set(car.x+fx*(hl+70),y-.9,car.z+fz*(hl+70)); DN.head.target.updateMatrixWorld(); } }   // vyššie a plochejšie → dosvieti ďalej
  if(DN.beams && typeof carGroup!=='undefined' && carGroup){
    if(DN.beams.parent!==carGroup){ carGroup.add(DN.beams);
      for(const c of DN.beams.children) c.position.set(c.userData.side*Math.max(.45,(CAR_HW||.93)-.28), .68, (CAR_HL||2.2)-.12); }
    DN.beams.visible=on>.01 && !CAR.light && !(typeof FOOT!=='undefined' && FOOT.on); DN.beamM.uniforms.uI.value=on*.4; }
  // svetlá všetkých modelov áut (hráč + polícia): reflektory a koncové svetlá
  const kn=Math.round(on*20); if(kn!==DN.lastKitN){ DN.lastKitN=kn;
    for(const k in CAR_MODELS){ const K=CAR_MODELS[k].kit; if(!K || !K.mats) continue; if(K.lights) K.lights.last=undefined;
      if(K.mats.headReflector) K.mats.headReflector.emissiveIntensity=on*2.6;
      if(K.mats.tail && K.lights!==carLights) K.mats.tail.emissiveIntensity=.12+on*.8;
      // odrazy dennej oblohy (envMap) by v noci svietili na chróme a laku
      K.group.traverse(o=>{ const m=o.isMesh && o.material; if(!m || m.envMapIntensity===undefined) return;
        if(m.userData.env0===undefined) m.userData.env0=m.envMapIntensity; m.envMapIntensity=m.userData.env0*(1-.8*on); }); } }
  dnUpdateTrainLights(on);
  dnUpdateHeliLights(dt, on);
  // tabule obcí: reflexná fólia cez deň svetlá, v noci len v reflektoroch
  if(typeof CITY_SIGNS!=='undefined') for(const m of CITY_SIGNS.tex.values()) m.emissiveIntensity=.4*L;
  // lampy
  if(DN.lampKit){ const K=DN.lampKit, lo=Math.max(0,Math.min(1,(N-.3)/.45));
    K.poolM.visible=K.haloM.visible=lo>.01; K.poolM.opacity=lo*.8; K.haloM.opacity=lo;
    if(typeof fuelNight==='function') fuelNight(lo);          // osvetlené prístrešky benzínok (fuel.js)
    K.headM.color.setRGB(.6+.4*lo, .63+.3*lo, .64+.0*lo);
    if(PKY.ballM) PKY.ballM.color.setRGB(.25+.65*L+.75*lo*(1-L), .25+.65*L+.68*lo*(1-L), .25+.62*L+.5*lo*(1-L)); }      // biele gule: cez deň biele, v noci svietia
  // autobusy: okná a svetlá
  if(typeof busGeo!=='undefined' && busGeo){ const bo=Math.max(0,Math.min(1,(N-.25)/.4));
    for(const k in busGeo.schemes) for(const m of busGeo.schemes[k].body) if(m.emissiveMap) m.emissive.setRGB(bo*.75,bo*.68,bo*.48);
    if(DN.busGlow){ DN.busGlow.front.opacity=bo; DN.busGlow.rear.opacity=bo*.8; } }
}
