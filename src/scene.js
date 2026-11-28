'use strict';
// Levice 3D – Three.js scéna, 3D pásy ciest, čiar a koľají
/* ---------------- 5. Three.js scéna ---------------- */
let renderer, scene, camera, sun, carGroup, bodyGroup, wheels=[], skidMat;
const SKIDS=[]; const MAX_SKIDS=900;
let groundTex=null;

function initThree(){
  renderer=new THREE.WebGLRenderer({ canvas:document.getElementById('game'), antialias:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, IS_TOUCH? 1.5 : 2));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();
  const sky=0xbfd9e8; scene.background=new THREE.Color(sky); scene.fog=new THREE.Fog(sky,260,950);
  camera=new THREE.PerspectiveCamera(60, innerWidth/innerHeight, .5, 2000);
  camera.position.set(0,10,-18);
  const hemi=new THREE.HemisphereLight(0xdfeaf5, 0x9a9080, .62); scene.add(hemi);
  sun=new THREE.DirectionalLight(0xfff2d8, .75);
  sun.position.set(60,90,40); sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048); sun.shadow.bias=-0.0006;
  const sc=sun.shadow.camera; sc.left=-90; sc.right=90; sc.top=90; sc.bottom=-90; sc.near=10; sc.far=400;
  scene.add(sun); scene.add(sun.target);
  window.addEventListener('resize', ()=>{
    camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight);
  });
}

function buildGroundTexture(){
  const w=WORLD;
  const maxTex=Math.min(4096, renderer.capabilities.maxTextureSize||2048);
  const ppm=Math.min(maxTex/Math.max(w.maxX-w.minX,w.maxZ-w.minZ), 2);
  const cw=Math.round((w.maxX-w.minX)*ppm), ch=Math.round((w.maxZ-w.minZ)*ppm);
  const cv=document.createElement('canvas'); cv.width=cw; cv.height=ch;
  const g=cv.getContext('2d');
  const X=x=>(x-w.minX)*ppm, Z=z=>(z-w.minZ)*ppm;
  const path=(pts,close)=>{ g.beginPath(); pts.forEach((pt,i)=> i? g.lineTo(X(pt.x),Z(pt.z)) : g.moveTo(X(pt.x),Z(pt.z))); if(close) g.closePath(); };
  // tráva + jemný šum
  g.fillStyle='#8fae6e'; g.fillRect(0,0,cw,ch);
  for(let i=0;i<cw*ch/90;i++){
    g.fillStyle=Math.random()<.5?'rgba(80,110,60,.10)':'rgba(220,230,180,.10)';
    g.fillRect(Math.random()*cw, Math.random()*ch, 2+Math.random()*4, 2+Math.random()*4);
  }
  // tieňovanie reliéfu
  if(DEM.ok){ g.save(); g.globalCompositeOperation='multiply'; g.imageSmoothingEnabled=true; g.drawImage(demShade(1.6),0,0,cw,ch); g.restore(); }
  // polia, parky, trávniky, cintoríny, záhradky, lesíky, ihriská, parkoviská (OSM)
  const GC={ park:'#7dac5a', garden:'#84b05f', village_green:'#86b35f', recreation_ground:'#88b462', grass:'#8bb866', meadow:'#9cbd71',
    cemetery:'#8da37b', allotments:'#98b26a', farmland:'#c8bd84', vineyard:'#a8ae6e', plant_nursery:'#8fb062' };
  for(const p of w.parks){
    g.fillStyle=GC[p.kind]||'#86b260'; path(p.pts,true); g.fill();
    if(p.kind==='cemetery'){                     // hroby: malé sivé obdĺžniky v riadkoch (bez orezávania – rýchle)
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const q of p.pts){ x0=Math.min(x0,q.x); x1=Math.max(x1,q.x); z0=Math.min(z0,q.z); z1=Math.max(z1,q.z); }
      g.fillStyle='#b9b4aa';
      for(let z=z0;z<z1;z+=3.2) for(let x=x0+(Math.round(z)%2);x<x1;x+=2.2) if(pointInPoly(x,z,p.pts)) g.fillRect(X(x),Z(z),1*ppm,1.9*ppm);
    }
  }
  for(const wd of w.woods){ g.fillStyle=wd.kind==='scrub'||wd.kind==='heath'?'#6f9851':'#5d8946'; path(wd.pts,true); g.fill(); }
  for(const sp of w.sports){
    g.fillStyle=sp.kind==='playground'?'#d7c79e':sp.kind==='pitch'?'#5c9c4b':'#78a658'; path(sp.pts,true); g.fill();
    if(sp.kind==='pitch'){ g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=Math.max(1,.12*ppm); path(sp.pts,true); g.stroke(); }
  }
  g.fillStyle='#9a9a97'; for(const pv of w.paved){ path(pv.pts,true); g.fill(); }
  // dvory / chodníky okolo budov
  g.fillStyle='#c9c3b3'; g.strokeStyle='#c9c3b3'; g.lineWidth=4*ppm; g.lineJoin='round';
  for(const b of w.buildings){ if(b.noRender) continue; path(b.pts,true); g.fill(); g.stroke(); }
  // voda
  g.lineCap='round'; g.lineJoin='round';
  for(const wtr of w.waters){
    const wd=(WATER_HW[wtr.kind]||4)*2*ppm;
    g.strokeStyle='#6b9a6a'; g.lineWidth=wd+5*ppm; path(wtr.pts); g.stroke();
    g.strokeStyle='#5f9fc6'; g.lineWidth=wd; path(wtr.pts); g.stroke();
  }
  // štrkové lôžko železnice
  for(const r of w.rails){ g.strokeStyle='#8d8780'; g.lineWidth=Math.max(2,3.6*ppm); path(r.pts); g.stroke(); }
  groundTex=new THREE.CanvasTexture(cv);
  groundTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
}

function buildGround(){
  const w=WORLD, mat=new THREE.MeshLambertMaterial({ map:groundTex });
  let ground;
  if(DEM.ok){   // zvlnený terén: vrchol v každom bode mriežky DMR, v dieloch 40×40 polí (kreslia sa len viditeľné)
    const n=DEM.n, H=DEM.H, S=DEM.step, C=40;
    const hAt=(i,j)=>H[Math.max(0,Math.min(n-1,j))*n+Math.max(0,Math.min(n-1,i))];
    for(let cj=0;cj<n-1;cj+=C) for(let ci=0;ci<n-1;ci+=C){
      const ni=Math.min(C,n-1-ci)+1, nj=Math.min(C,n-1-cj)+1;
      const pos=new Float32Array(ni*nj*3), nrm=new Float32Array(ni*nj*3), uv=new Float32Array(ni*nj*2), idx=[];
      for(let j=0;j<nj;j++) for(let i=0;i<ni;i++){
        const gi=ci+i, gj=cj+j, k=j*ni+i, x=DEM.x0+gi*S, z=DEM.z0+gj*S;
        pos[3*k]=x; pos[3*k+1]=H[gj*n+gi]; pos[3*k+2]=z;
        const hx=(hAt(gi+1,gj)-hAt(gi-1,gj))/(2*S), hz=(hAt(gi,gj+1)-hAt(gi,gj-1))/(2*S), l=Math.hypot(hx,1,hz);
        nrm[3*k]=-hx/l; nrm[3*k+1]=1/l; nrm[3*k+2]=-hz/l;          // normála zo spoločnej mriežky → bez švov medzi dielmi
        uv[2*k]=(x-w.minX)/(w.maxX-w.minX); uv[2*k+1]=1-(z-w.minZ)/(w.maxZ-w.minZ);
      }
      for(let j=0;j<nj-1;j++) for(let i=0;i<ni-1;i++){ const a=j*ni+i, b=a+1, c=a+ni, d=c+1; idx.push(a,c,b, b,c,d); }   // uhlopriečka b–c ako v groundH()
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('normal',new THREE.BufferAttribute(nrm,3));
      geo.setAttribute('uv',new THREE.BufferAttribute(uv,2)); geo.setIndex(idx); geo.computeBoundingSphere();
      const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; scene.add(m);
    }
    return;
  }else{
    ground=new THREE.Mesh(new THREE.PlaneGeometry(w.maxX-w.minX, w.maxZ-w.minZ), mat);
    ground.rotation.x=-Math.PI/2;
    ground.position.set((w.minX+w.maxX)/2, 0, (w.minZ+w.maxZ)/2);
  }
  ground.receiveShadow=true;
  scene.add(ground);
}

/* --- 3D pásy (cesty, čiary, koľajnice) položené na teréne --- */
const ROAD_Y=0.06;   // výška nad terénom
// na teréne treba body navyše tam, kde sa terén pod cestou láme (stred aj okraje pásu, presnosť 4 cm)
function densify(pts, hw){
  if(!DEM.ok) return pts;
  const out=[pts[0]];
  const dev=(a,b)=>{ const L=Math.hypot(b.x-a.x,b.z-a.z)||1, nx=-(b.z-a.z)/L*hw, nz=(b.x-a.x)/L*hw; let m=0;
    for(const o of [-1,0,1]){ const ax=a.x+nx*o, az=a.z+nz*o, bx=b.x+nx*o, bz=b.z+nz*o, ha=groundH(ax,az), hb=groundH(bx,bz);
      for(const t of [.2,.4,.5,.6,.8]) m=Math.max(m, Math.abs(groundH(ax+(bx-ax)*t, az+(bz-az)*t)-(ha+(hb-ha)*t))); }
    return m; };
  const rec=(a,b,d)=>{ const L=Math.hypot(b.x-a.x,b.z-a.z);
    if(d<10 && L>3 && (L>24 || dev(a,b)>.04)){ const m={ x:(a.x+b.x)/2, z:(a.z+b.z)/2 }; rec(a,m,d+1); rec(m,b,d+1); }
    else out.push(b); };
  for(let i=1;i<pts.length;i++) rec(pts[i-1],pts[i],0);
  return out;
}
function newBuilder(){ return { pos:[], idx:[] }; }
function addRibbon(B, pts, hw, y, hf){
  hf=hf||groundH;
  const n=pts.length; if(n<2) return;
  const base=B.pos.length/3, V=[]; let need3=false;
  for(let i=0;i<n;i++){
    let dx0=0,dz0=0,dx1=0,dz1=0;
    if(i>0){ dx0=pts[i].x-pts[i-1].x; dz0=pts[i].z-pts[i-1].z; const l=Math.hypot(dx0,dz0)||1; dx0/=l; dz0/=l; }
    if(i<n-1){ dx1=pts[i+1].x-pts[i].x; dz1=pts[i+1].z-pts[i].z; const l=Math.hypot(dx1,dz1)||1; dx1/=l; dz1/=l; }
    if(i===0){ dx0=dx1; dz0=dz1; } if(i===n-1){ dx1=dx0; dz1=dz0; }
    let mx=-dz0-dz1, mz=dx0+dx1; const ml=Math.hypot(mx,mz);
    let sc=1;
    if(ml<1e-3){ mx=-dz0; mz=dx0; } else { mx/=ml; mz/=ml; sc=1/Math.max(.5, mx*-dz0+mz*dx0); }
    const ox=mx*hw*sc, oz=mz*hw*sc, x=pts[i].x, z=pts[i].z;
    const hl=hf(x+ox,z+oz), hc=hf(x,z), hr=hf(x-ox,z-oz);
    if(Math.abs(hc-(hl+hr)/2)>.03) need3=true;                 // priečny zlom terénu → aj stredový bod
    V.push(x+ox,hl+y,z+oz, x,hc+y,z, x-ox,hr+y,z-oz);
  }
  if(need3){                                                   // okraj – stred – okraj
    for(const v of V) B.pos.push(v);
    for(let i=0;i<n-1;i++){ const a=base+i*3; B.idx.push(a,a+3,a+1, a+1,a+3,a+4,  a+1,a+4,a+2, a+2,a+4,a+5); }   // CCW zhora
  }else{
    for(let i=0;i<n;i++) B.pos.push(V[9*i],V[9*i+1],V[9*i+2], V[9*i+6],V[9*i+7],V[9*i+8]);
    for(let i=0;i<n-1;i++){ const a=base+i*2; B.idx.push(a,a+2,a+1, a+1,a+2,a+3); }
  }
}
function addDisc(B,x,z,r,y,seg,hf){
  hf=hf||groundH; seg=seg||10; const c=B.pos.length/3, hc=hf(x,z); B.pos.push(x,hc+y,z);
  const ring=f=>{ const R=[]; for(let k=0;k<seg;k++){ const a=k/seg*Math.PI*2, px=x+Math.cos(a)*r*f, pz=z+Math.sin(a)*r*f; R.push([px,hf(px,pz),pz]); } return R; };
  const outer=ring(1), inner=ring(.5);
  const two=inner.some((p,k)=>Math.abs(p[1]-(hc+outer[k][1])/2)>.03);   // vnútorný kruh len na zlomenom teréne
  if(!two){ for(const p of outer) B.pos.push(p[0],p[1]+y,p[2]); for(let k=0;k<seg;k++) B.idx.push(c, c+1+(k+1)%seg, c+1+k); return; }
  for(const p of inner) B.pos.push(p[0],p[1]+y,p[2]); for(const p of outer) B.pos.push(p[0],p[1]+y,p[2]);
  for(let k=0;k<seg;k++){ const k1=(k+1)%seg, i0=c+1+k, i1=c+1+k1, o0=c+1+seg+k, o1=c+1+seg+k1;
    B.idx.push(c,i1,i0, i0,i1,o0, o0,i1,o1); }
}
function addQuad(B, x,z, dx,dz, hl,hw, y, hf){   // obdĺžnik so stredom x,z, smer dx,dz (jednotkový)
  hf=hf||groundH;
  const nx=-dz, nz=dx, c=B.pos.length/3;
  for(const [px,pz] of [[x-dx*hl+nx*hw,z-dz*hl+nz*hw],[x-dx*hl-nx*hw,z-dz*hl-nz*hw],[x+dx*hl+nx*hw,z+dz*hl+nz*hw],[x+dx*hl-nx*hw,z+dz*hl-nz*hw]])
    B.pos.push(px,hf(px,pz)+y,pz);
  B.idx.push(c,c+2,c+1, c+1,c+2,c+3);
}
function builderMesh(B, color, order, opts){
  if(!B.idx.length) return null;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos,3));
  geo.setIndex(B.pos.length/3>65535 ? new THREE.Uint32BufferAttribute(B.idx,1) : new THREE.Uint16BufferAttribute(B.idx,1));
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  // vrstvy ciest sa kreslia v poradí (renderOrder), so zdvihnutím hĺbky nad terén
  const mat=new THREE.MeshLambertMaterial(Object.assign({ color, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6 }, opts||{}));
  const m=new THREE.Mesh(geo,mat); m.renderOrder=order; m.receiveShadow=true;
  scene.add(m); return m;
}
// po polyline každých `step` m zavolá fn(x,z,dx,dz)
function walkPolyline(pts, step, offset, fn){
  let acc=-offset;
  for(let i=0;i<pts.length-1;i++){
    const a=pts[i], b=pts[i+1], L=Math.hypot(b.x-a.x,b.z-a.z); if(L<1e-6) continue;
    const dx=(b.x-a.x)/L, dz=(b.z-a.z)/L;
    let t=-acc;
    while(t<L){ if(t>=0) fn(a.x+dx*t, a.z+dz*t, dx, dz); t+=step; }
    acc=L-(t-step);
  }
}

// priechody pre chodcov: bod z OSM → os najbližšej cesty, jej smer a šírka
function prepCrossings(){
  const W=WORLD, out=[];
  for(const c of W.crossings||[]){
    const nr=nearestRoad(c.x,c.z); if(!nr || nr.d>3) continue;
    const sg=nr.seg, L=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1;
    if(out.some(o=>o.road===sg.road && Math.hypot(o.x-nr.x,o.z-nr.z)<7)) continue;
    out.push({ id:out.length, x:nr.x, z:nr.z, dx:(sg.bx-sg.ax)/L, dz:(sg.bz-sg.az)/L, hw:sg.hw, road:sg.road });
  }
  W.xings=out; W.xingGrid=makeGrid(30); for(const c of out) W.xingGrid.add(c.x,c.z,c);
}
function buildRoads3D(){
  const w=WORLD;
  const curb=newBuilder(), minor=newBuilder(), resid=newBuilder(), main=newBuilder(), marks=newBuilder();
  prepCrossings();
  const nearXing=(x,z,r)=>w.xingGrid.query(x,z,[]).some(c=>Math.hypot(c.x-x,c.z-z)<r);
  for(const r of w.roads){
    const hw=HW_CLASS[r.hw]||3, rank=RANK[r.hw]??5;
    const B= rank<=4? main : (rank<=6? resid : minor);
    const hf=r.deckH? (x,z)=>deckAtRoad(r,x,z) : groundH;          // most: výška mostovky
    const dp=r.deckH? r.pts : densify(r.pts, hw+1.3);
    addRibbon(curb, dp, hw+1.3, ROAD_Y, hf);
    addRibbon(B, dp, hw, ROAD_Y, hf);
    // zaoblené konce a ostré zákruty (križovatky)
    const n=r.pts.length;
    addDisc(curb, r.pts[0].x, r.pts[0].z, hw+1.3, ROAD_Y, 0, hf); addDisc(curb, r.pts[n-1].x, r.pts[n-1].z, hw+1.3, ROAD_Y, 0, hf);
    addDisc(B, r.pts[0].x, r.pts[0].z, hw, ROAD_Y, 0, hf);         addDisc(B, r.pts[n-1].x, r.pts[n-1].z, hw, ROAD_Y, 0, hf);
    for(let i=1;i<n-1;i++){
      const a=r.pts[i-1], p=r.pts[i], b=r.pts[i+1];
      const d0x=p.x-a.x, d0z=p.z-a.z, d1x=b.x-p.x, d1z=b.z-p.z;
      const cos=(d0x*d1x+d0z*d1z)/((Math.hypot(d0x,d0z)*Math.hypot(d1x,d1z))||1);
      if(cos<0.3){ addDisc(curb,p.x,p.z,hw+1.3,ROAD_Y,0,hf); addDisc(B,p.x,p.z,hw,ROAD_Y,0,hf); }
    }
    // prerušovaná stredová čiara na hlavných cestách
    if(rank<=4 && (r.len>60 || r.ramp)) walkPolyline(r.pts, 9, 4, (x,z,dx,dz)=>{ if(!nearXing(x+dx*1.5,z+dz*1.5,3.6)) addQuad(marks, x+dx*1.5, z+dz*1.5, dx,dz, 1.5,.1, ROAD_Y, hf); });
  }
  // zebry: biele pásy (0,5 m) rovnobežné so smerom jazdy, cez celú šírku vozovky
  for(const c of w.xings){
    const hf=c.road.deckH? (x,z)=>deckAtRoad(c.road,x,z) : groundH, nx=-c.dz, nz=c.dx;
    const n=Math.max(2, Math.floor(2*c.hw-.2));
    for(let k=0;k<n;k++){ const o=k-(n-1)/2; addQuad(marks, c.x+nx*o, c.z+nz*o, c.dx, c.dz, 1.6, .25, ROAD_Y, hf); }
  }
  builderMesh(curb, 0xbdb8ae, 1);
  builderMesh(minor, 0x7a7d82, 2);
  builderMesh(resid, 0x65686e, 3);
  builderMesh(main, 0x56595f, 4);
  builderMesh(marks, 0xf4f4f0, 5);

  // koľajnice
  const rails=newBuilder();
  for(const r0 of w.rails){
    const r={ pts:r0.deckH? r0.pts : densify(r0.pts,1.5) }, hfr=r0.deckH? (x,z)=>deckAtRoad(r0,x,z) : groundH;
    for(const off of [-.75,.75]){
      const sh=r.pts.map((p,i)=>{ const a=r.pts[Math.max(0,i-1)], b=r.pts[Math.min(r.pts.length-1,i+1)];
        const L=Math.hypot(b.x-a.x,b.z-a.z)||1; return { x:p.x-(b.z-a.z)/L*off, z:p.z+(b.x-a.x)/L*off }; });
      addRibbon(rails, sh, .07, ROAD_Y, hfr);
    }
  }
  builderMesh(rails, 0x3d3a38, 6);
}

// voľné miesto (mimo ciest a budov)
function isFree(x,z,margin){
  const nr=nearestRoad(x,z); if(nr && nr.d < nr.seg.hw+margin) return false;
  const out=[]; WORLD.bldGrid.query(x,z,out);
  for(const b of out){
    if(Math.hypot(b.cx-x,b.cz-z)>b.rad+margin) continue;
    if(pointInPoly(x,z,b.pts)) return false;
    for(let i=0;i<b.pts.length;i++){ const a=b.pts[i], c=b.pts[(i+1)%b.pts.length];
      if(pointSegDist(x,z,a.x,a.z,c.x,c.z)<margin) return false; }
  }
  return true;
}
