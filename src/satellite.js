'use strict';
// Satelitný pohľad zo stíhačky: vyššie ako satAlt() nad terénom sa namiesto dlaždíc (budovy, stromy, cesty, polia…) kreslí
// terén z výšok groundH po SAT_STEP m (kopce ostanú) potiahnutý ortofotom ZBGIS (data/sat-ortho.js, tools/sat_ortho.py)
// a z 3D len vysoké stavby: veže, komíny a budovy Mochoviec, komín Textilky, ostatné komíny z OSM.
// Prepína sa vrstvou kamery (SAT_LAYER): dlaždice sa ďalej stavajú (pri klesaní sú hneď hotové), len sa nekreslia;
// okolo satAlt() sa oba pohľady plynulo prelínajú (satRender).
// Do vrstvy patrí: svetlá (počet svetiel sa nesmie meniť – prekompilovali by sa materiály), obloha (sprity s renderOrder < 0)
// a objekty s userData.sat = true na najvyššej úrovni scény (stíhačka, rakety, výbuchy, Mochovce, svetlá letiska).
const SAT_LAYER=1, SAT_STEP=50, SAT_SKIRT=[3000,10000,40000];   // okraj mapy: rovný terén predĺžený von, ortofoto zrkadlené (vyzerá ako ďalšia krajina, v diaľke ho skryje hmla)
const SAT_FOG=16000;   // m: koniec hmly satelitného pohľadu vo výške satAlt()
const SAT_BAND=150;   // m: prelínanie dlaždíc a satelitu v pásme satAlt() ± SAT_BAND
const SAT={ on:false, mix:0, built:false, grp:null, mat:null, nKids:-1, scanT:0, ceil:11000, fogT:[0,0], fogS:[0,0], farS:4500 };
function satAlt(){ return IS_TOUCH? 600 : 1000; }
function satAvailable(){ return !!window.LEVICE_SAT; }

function satBuild(){
  const D=window.LEVICE_SAT; if(SAT.built || !D) return; SAT.built=true;
  const img=GROUND_ORTHO.img? (GROUND_ORTHO.img.Y? memOrthoSat(GROUND_ORTHO.img) : GROUND_ORTHO.img) : new Image(), tex=new THREE.Texture(img);   // ten istý dekódovaný obrázok ako farby polí (scene.js)
  if(GROUND_ORTHO.img) tex.needsUpdate=true; else { img.onload=()=>{ tex.needsUpdate=true; }; img.src=D.jpg; }
  tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  tex.wrapS=tex.wrapT=THREE.MirroredRepeatWrapping;
  // ortofoto už má tiene a jas zo slnka – Lambert ho len jemne tieňuje podľa sklonu (kopce) a stmaví v noci
  SAT.mat=new THREE.MeshLambertMaterial({ map:tex, color:GROUND_ORTHO.graded? 0xffffff : 0xc0c0c0,   // zosvetlené ortofoto (scene.js) – ako polia dlaždíc
    emissiveMap:satNightLights(D), emissive:0x000000 });
  const grp=new THREE.Group(); grp.userData.sat=true; SAT.grp=grp; scene.add(grp);
  // mriežka: vnútri po SAT_STEP m, za okrajom ortofota niekoľko veľkých krokov von
  const xs=[], zs=[];
  for(const s of SAT_SKIRT.slice().reverse()) xs.push(D.x0-s);
  for(let x=D.x0; x<D.x1; x+=SAT_STEP) xs.push(x); xs.push(D.x1);
  for(const s of SAT_SKIRT) xs.push(D.x1+s);
  for(const s of SAT_SKIRT.slice().reverse()) zs.push(D.z0-s);
  for(let z=D.z0; z<D.z1; z+=SAT_STEP) zs.push(z); zs.push(D.z1);
  for(const s of SAT_SKIRT) zs.push(D.z1+s);
  const nx=xs.length, nz=zs.length, H=new Float32Array(nx*nz);
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++) H[j*nx+i]=groundH(xs[i],zs[j]);
  const hAt=(i,j)=>H[Math.max(0,Math.min(nz-1,j))*nx+Math.max(0,Math.min(nx-1,i))];
  const xAt=i=>xs[Math.max(0,Math.min(nx-1,i))], zAt=j=>zs[Math.max(0,Math.min(nz-1,j))];
  const CH=64;   // kúsky po 64 × 64 políčok – orezanie mimo záberu kamery
  for(let j0=0;j0<nz-1;j0+=CH) for(let i0=0;i0<nx-1;i0+=CH){
    const i1=Math.min(nx-1,i0+CH), j1=Math.min(nz-1,j0+CH), w=i1-i0+1, h=j1-j0+1;
    const pos=new Float32Array(w*h*3), nrm=new Float32Array(w*h*3), uv=new Float32Array(w*h*2);
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){
      const k=(j-j0)*w+(i-i0), x=xs[i], z=zs[j];
      pos[k*3]=x; pos[k*3+1]=H[j*nx+i]; pos[k*3+2]=z;
      const dx=(hAt(i+1,j)-hAt(i-1,j))/Math.max(1,xAt(i+1)-xAt(i-1)), dz=(hAt(i,j+1)-hAt(i,j-1))/Math.max(1,zAt(j+1)-zAt(j-1)), l=Math.hypot(dx,1,dz);
      nrm[k*3]=-dx/l; nrm[k*3+1]=1/l; nrm[k*3+2]=-dz/l;
      uv[k*2]=(x-D.x0)/(D.x1-D.x0); uv[k*2+1]=1-(z-D.z0)/(D.z1-D.z0);
    }
    const idx=[];
    for(let j=0;j<h-1;j++) for(let i=0;i<w-1;i++){ const a=j*w+i, b=a+1, c=a+w, d=c+1; idx.push(a,c,b, b,c,d); }   // ako terén: uhlopriečka b–c
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.BufferAttribute(nrm,3));
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2)); g.setIndex(idx); g.computeBoundingSphere();
    grp.add(new THREE.Mesh(g,SAT.mat));
  }
  satBuildChimneys(grp);
  grp.traverse(c=>c.layers.set(SAT_LAYER)); grp.userData.satL=true;   // len vo vrstve satelitu – v pohľade s dlaždicami by sa kreslil navyše
  console.log('Satelitný pohľad: '+nx+' × '+nz+' vrcholov, ortofoto '+D.w+' × '+D.h+' px, nočné svetlá '+SAT.nLights);
}
// nočné svetlá na satelitnom teréne: plátno 12 m/px – pouličné lampy z hry (dnInitLamps, priradené dlaždiciam) ako oranžové
// body so žiarou, lampy areálu Mochoviec studené biele, budovy slabé teplé svetielka (okná). V noci emissiveMap (satUpdate)
function satNightLights(D){
  const M=12, W=Math.ceil((D.x1-D.x0)/M), H=Math.ceil((D.z1-D.z0)/M);
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const g=cv.getContext('2d');
  g.fillStyle='#000'; g.fillRect(0,0,W,H); g.globalCompositeOperation='lighter';
  const px=x=>(x-D.x0)/M, pz=z=>(z-D.z0)/M;
  let h=12345; const rnd=()=>((h=(h*1103515245+12345)&0x7fffffff)/0x7fffffff);   // deterministické
  // budovy: okná – viac pri väčších, nie každá svieti
  for(const b of WORLD.buildings){ if(b.noRender || !b.pts || !b.area || b.area<25 || rnd()>.55) continue;
    const a=Math.min(.55,.12+Math.sqrt(b.area)/90); g.fillStyle=rnd()<.8? 'rgba(255,205,140,'+a.toFixed(2)+')' : 'rgba(215,228,255,'+a.toFixed(2)+')';
    const r=Math.max(.7,Math.min(2.2,Math.sqrt(b.area)/M*.6)); g.fillRect(px(b.cx)-r/2,pz(b.cz)-r/2,r,r); }
  const lamps=[]; for(const t of (TILES.list||[])) if(t.lamps) for(const l of t.lamps) lamps.push(l);
  const dot=(x,z,col,core)=>{ g.fillStyle=col; g.fillRect(px(x)-1,pz(z)-1,2,2); g.fillStyle=core; g.fillRect(px(x)-.5,pz(z)-.5,1,1); };
  for(const l of lamps) dot(l.x,l.z,'rgba(255,150,50,.45)','rgba(255,215,150,.9)');
  const ML=(typeof MOCH!=='undefined' && MOCH.lampPts)||[]; for(const l of ML) dot(l.x,l.z,'rgba(190,215,255,.45)','rgba(235,245,255,.95)');
  // žiara nad sídlami: rozmazaná kópia cez seba (mestá a obce majú z výšky oranžový opar)
  const b2=document.createElement('canvas'); b2.width=W; b2.height=H; const g2=b2.getContext('2d');
  g2.filter='blur(6px)'; g2.drawImage(cv,0,0); g.drawImage(b2,0,0); g.drawImage(b2,0,0);
  const tex=new THREE.CanvasTexture(cv); tex.wrapS=tex.wrapT=THREE.MirroredRepeatWrapping;   // ako ortofoto (UV mimo 0–1 za okrajom)
  tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  SAT.nLights=lamps.length+ML.length;
  return tex;
}
// komíny mimo Mochoviec (tie kreslí mochovce.js aj vo vrstve satelitu): komín Textilky z LLS a nižšie komíny z OSM
function satBuildChimneys(grp){
  const brick=new THREE.MeshLambertMaterial({ color:0x9c5f48 }), grey=new THREE.MeshLambertMaterial({ color:0xb8b4ac });
  const add=(x,z,r0,h,mat)=>{ const gy=groundH(x,z), m=new THREE.Mesh(new THREE.CylinderGeometry(r0*.55,r0,h,16,1),mat); m.position.set(x,gy+h/2-.5,z); grp.add(m); };
  let n=0;
  if(typeof bldIsChimney==='function') for(const b of WORLD.buildings) if(b.lid && b.pts && bldIsChimney(b)){ add(b.cx,b.cz,Math.sqrt(b.area/Math.PI)*.85,b.lid.h,brick); n++; }
  const moch=typeof MOCH!=='undefined'? MOCH.chims : [];
  for(const C of WORLD.chimneys||[]) if(!moch.includes(C)){ add(C.x,C.z,Math.min(C.r,4),C.h,grey); n++; }
  SAT.nChim=n;
}
// vrstva satelitu pre objekty, ktoré majú ostať: svetlá kdekoľvek v scéne, obloha a označené objekty na najvyššej úrovni
function satScan(force){
  const ch=scene.children;
  if(!force && ch.length===SAT.nKids && SAT.scanT>0) return; SAT.nKids=ch.length; SAT.scanT=1;
  if(force) scene.traverse(o=>{ if(o.isLight) o.layers.enable(SAT_LAYER); });
  for(const o of ch){
    if(o.userData.satL) continue;
    if(o.isLight || o.userData.sat || (o.isSprite && o.renderOrder<0)){ o.userData.satL=true; o.traverse(c=>c.layers.enable(SAT_LAYER)); }
  }
}
// hmla, dohľad a viditeľnosť Mochoviec pre jeden z dvoch pohľadov (dlaždice / satelit)
function satTileFar(){ return JET.on && !IS_TOUCH? 4500 : 4000; }
function satView(sat){
  camera.layers.set(sat? SAT_LAYER : 0);
  const f=sat? SAT.fogS : SAT.fogT; if(scene.fog){ scene.fog.near=f[0]; scene.fog.far=f[1]; }
  camera.far=sat? SAT.farS : satTileFar(); camera.updateProjectionMatrix();
  if(typeof mochSatVisible==='function') mochSatVisible(sat);
}
// každý snímok po konečnej polohe kamery: podiel satelitného pohľadu podľa výšky kamery nad terénom
// (prelínanie v pásme satAlt() ± SAT_BAND), hmla a dohľad oboch pohľadov
function satUpdate(dt){
  if(!satAvailable()) return;
  const T=satAlt(), cagl=camera.position.y-groundH(camera.position.x,camera.position.z);
  const ok= JET.on && state!=='menu' && !(typeof BOOM!=='undefined' && BOOM.on);
  let m= ok? Math.max(0,Math.min(1,(cagl-(T-SAT_BAND))/(2*SAT_BAND))) : 0; m=m*m*(3-2*m);
  if(m>0 && !SAT.built) satBuild();
  if(m>0 && !SAT.on) satScan(true);
  SAT.on=m>0; SAT.mix=m;
  if(!SAT.on){ if(camera.layers.mask!==1){ camera.layers.set(0); camera.far=satTileFar(); camera.updateProjectionMatrix(); } return; }
  SAT.scanT-=dt; satScan(false);
  // hmla satelitu: na začiatku pásma nadväzuje na hmlu dlaždíc (TILES.R_LOAD−100), do satAlt() sa odsunie na SAT_FOG
  // (z 1 km je vidieť ~15 km krajiny), potom ďalej s výškou (v 6 km ~41 km)
  // nočné svetlá ako pouličné lampy (rovnaký nábeh), za súmraku slabšie
  const lo=typeof DN!=='undefined'? Math.max(0,Math.min(1,(DN.N-.3)/.45)) : 0; SAT.mat.emissive.setScalar(lo*1.15);
  const fg=scene.fog; SAT.fogT=fg? [fg.near,fg.far] : [0,0];
  const R0=TILES.R_LOAD-100, u=Math.max(0,Math.min(1,(cagl-(T-SAT_BAND))/SAT_BAND)), uu=u*u*(3-2*u);
  const F=Math.min(42000,R0+(SAT_FOG-R0)*uu+Math.max(0,cagl-T)*5); SAT.fogS=[F*.45,F]; SAT.farS=F+3000;
}
// vykreslenie namiesto renderer.render (main.js): celý satelit, alebo prelínanie – satelitný pohľad do cieľa vykreslenia,
// pohľad s dlaždicami na obrazovku a cez neho satelit s priehľadnosťou SAT.mix (stíhačka a obloha sú v oboch rovnaké).
// Potom vráti hmlu a dohľad dlaždíc (jetUpdate ich počíta každý snímok, v pauze by inak ostali satelitné). false = nekreslí.
function satRender(){
  if(!SAT.on) return false;
  if(SAT.mix>=1){ satView(true); renderer.render(scene,camera); satView(false); return true; }
  const sz=renderer.getDrawingBufferSize(SAT.sz||(SAT.sz=new THREE.Vector2()));
  if(!SAT.rt){
    const RT=renderer.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget? THREE.WebGLMultisampleRenderTarget : THREE.WebGLRenderTarget;
    SAT.rt=new RT(sz.x,sz.y); if(SAT.rt.samples!==undefined) SAT.rt.samples=4;
    SAT.quadM=new THREE.ShaderMaterial({ uniforms:{ map:{ value:SAT.rt.texture }, op:{ value:0 } }, transparent:true, depthTest:false, depthWrite:false,
      vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader:'uniform sampler2D map; uniform float op; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(map,vUv).rgb,op); }' });
    const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),SAT.quadM); q.frustumCulled=false;
    SAT.quadS=new THREE.Scene(); SAT.quadS.add(q); SAT.quadC=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  }
  if(SAT.rt.width!==sz.x || SAT.rt.height!==sz.y) SAT.rt.setSize(sz.x,sz.y);
  satView(true); renderer.setRenderTarget(SAT.rt); renderer.clear(); renderer.render(scene,camera); renderer.setRenderTarget(retroTarget());   // späť do cieľa retra (mobil) alebo na plátno
  satView(false); renderer.render(scene,camera);
  SAT.quadM.uniforms.op.value=SAT.mix;
  const ac=renderer.autoClear; renderer.autoClear=false; renderer.render(SAT.quadS,SAT.quadC); renderer.autoClear=ac;
  return true;
}
