'use strict';
// Levice 3D – statické zlučovanie sietí (static batching): pamätihodnosti (stanica, hrad, námestie, Kľačany, mosty, letisko…)
// sú poskladané zo stoviek malých sietí – každá je jedno volanie kreslenia (v meste ~940 z ~1 300). Pri štarte sa siete s rovnakým
// materiálom, atribútmi a nastavením tieňov v bunke 250 × 250 m zlúčia do jednej (svetové súradnice). Zlučujú sa len stavebné funkcie,
// ktoré po postavení nič nemenia (staticBuild v main.js) – nie protestujúci, fontána, závory, Mochovce (veže sa skrývajú podľa vzdialenosti).
const STATIC_BATCH={ roots:[], before:0, after:0 };
const STATIC_CELL=250;
// objekty mimo dlaždíc, ktoré za hmlou netreba kresliť (napr. zaparkované auto v Kľačanoch – 49 volaní kreslenia aj z 3 km)
const FOG_CULL=[];
function fogFarTiles(){ return FARV.on? TILES.R_LOAD-100 : scene.fog? scene.fog.far : 950; }   // pokiaľ vidno 3D stavby (v lietadle aj pri zemi po koniec dlaždíc)
function fogCullUpdate(){   // každú snímku: hrubé orezanie raz za 10 snímok, drobnosti po desatinách (naraz to bolo 3–7 ms = seknutie)
  FOG_CULL.frame=(FOG_CULL.frame|0)+1;
  if(FOG_CULL.frame%10===0){
    const c=camera.position, F=fogFarTiles()+50, FF=SAT.on? Infinity : fogFarView()+50;
    for(const o of FOG_CULL){ const r=o.userData.cullR||20; o.visible=Math.hypot(o.position.x-c.x,o.position.z-c.z)-r<(o.userData.farv && (FARV.on || SAT.on)? FF : F); }
    for(const G of STATIC_CELLS){ const b=G.userData.bs; G.visible=Math.hypot(b.center.x-c.x,b.center.z-c.z)-b.radius<F; }
    if(typeof waterCull==='function') waterCull(F);   // hladina Hrona (water.js) – aj podľa postavených dlaždíc
  }
  detailCullUpdate();
}
// drobné objekty mimo dlaždíc (stroje, postavy, autá, diely pamätihodností), ktoré by na obrazovke mali menej ako DETAIL_CULL.px:
// nekreslia sa. Nemení sa im visible (to riadia ich vlastné systémy) – vypnú sa im vrstvy kamery a potom sa vrátia (OR, satelitná vrstva
// sa medzitým mohla pridať). Hlavne stíhačka s dohľadom 4 km: kombajny, traktory, protestujúci… kreslili stovky dielov aj na kilometre.
// Navyše za hmlou: objekt celý za koncom hmly (materiál s hmlou) by mal farbu oblohy – nekreslí sa ani do tieňov (napr. rozvodňa
// SEPS 182 tis. trojuholníkov z 1,3 km, plot Mochoviec z Levíc). Pri satelitnom pohľade nie (iná hmla, satelitná vrstva).
const DETAIL_CULL={ list:[], t:0, px:1.4, rMax:30, fogRMax:1500, i:0, job:null };
const _dcV=new THREE.Vector3();
function* detailCullCollect(){   // generátor – prechod celou scénou (~6 500 uzlov) po kúskoch
  const L=[], seen=new Set(); let n=0;
  for(const r of scene.children.slice()){ if(r.isLight || (r.name && r.name.startsWith('tile '))) continue;   // dlaždice majú vlastné LOD
    r.traverse(o=>{ n++; if(o.isInstancedMesh){ if(o.userData.cullBS){ L.push(o); seen.add(o); } return; }   // len statické s guľou od stavby (detailCullIMSphere), len za hmlou
      if(!(o.isMesh||o.isLine||o.isPoints) || o.frustumCulled===false) return;   // sprity nie: svetlá v noci, dym a žiara rakiet, obloha
      const g=o.geometry; if(!g || !g.attributes || !g.attributes.position) return;
      if(!g.boundingSphere) g.computeBoundingSphere();
      if(g.boundingSphere && g.boundingSphere.radius<DETAIL_CULL.fogRMax){ L.push(o); seen.add(o); } });
    if(n>250){ n=0; yield; } }
  for(const o of DETAIL_CULL.list) if(o.userData._dc && !seen.has(o)){ o.layers.mask|=o.userData._dc; o.userData._dc=0; }   // vypadol zo scény – vrátiť
  DETAIL_CULL.list=L; DETAIL_CULL.i=0;
}
// guľa okolo všetkých kópií statického InstancedMesh (súradnice objektu) – volá stavba, keď sú matice hotové; potom ho detailCull skryje za hmlou.
// (Three r128 InstancedMesh vôbec neoreže – frustumCulled=false – a jeho guľa geometrie je len jedna kópia.)
function detailCullIMSphere(o){
  const n=o.count; if(!n) return null; const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere();
  const a=o.instanceMatrix.array, B=new THREE.Box3(); let s2=0;
  for(let i=0;i<n;i++){ const j=i*16; B.expandByPoint(_dcV.set(a[j+12],a[j+13],a[j+14]));
    s2=Math.max(s2, a[j]*a[j]+a[j+1]*a[j+1]+a[j+2]*a[j+2], a[j+4]*a[j+4]+a[j+5]*a[j+5]+a[j+6]*a[j+6], a[j+8]*a[j+8]+a[j+9]*a[j+9]+a[j+10]*a[j+10]); }
  // najväčšia mierka kópie (stromy, stožiare majú rôznu veľkosť)
  const S=B.getBoundingSphere(new THREE.Sphere()); S.radius+=(g.boundingSphere.radius+g.boundingSphere.center.length())*Math.sqrt(s2);
  return S;
}
// statický InstancedMesh: guľa všetkých kópií + orezanie záberom aj tieňovou kamerou (volať, keď sú matice hotové)
function imCullOn(o){ o.userData.cullBS=detailCullIMSphere(o); o.frustumCulled=!!o.userData.cullBS; return o; }
// Three r128 orezáva InstancedMesh podľa gule jednej kópie (preto mu vypína frustumCulled) – s userData.cullBS podľa gule všetkých kópií
const _cullS=new THREE.Sphere(), _frustIO=THREE.Frustum.prototype.intersectsObject;
THREE.Frustum.prototype.intersectsObject=function(o){ const bs=o.userData.cullBS; return bs? this.intersectsSphere(_cullS.copy(bs).applyMatrix4(o.matrixWorld)) : _frustIO.call(this,o); };
// priehľadný materiál s nulovou nepriehľadnosťou bez zápisu hĺbky (žiary lámp a svetiel áut cez deň) je neviditeľný – Three r128 ho
// inak kreslí (desiatky zbytočných volaní); vlastné visible=false platí ďalej
Object.defineProperty(THREE.Material.prototype,'visible',{ configurable:true,
  get(){ return this._vis!==false && !(this.transparent && this.opacity<.004 && !this.depthWrite); },
  set(v){ this._vis=!!v; } });
{ const cp=THREE.Material.prototype.copy; THREE.Material.prototype.copy=function(src){ cp.call(this,src); this._vis=src._vis; return this; }; }
// Three r128 každý snímok prepočíta matice všetkých ~8 500 objektov (scéna má matrixAutoUpdate → vynúti prepočet celého stromu),
// hoci sa hýbu len stovky – na mobile ~20 % času procesora. Prepočet len pri zmene polohy, natočenia, mierky, vlastnej matice
// (matrixAutoUpdate=false, napr. vagóny), rodiča alebo pri matrixWorldNeedsUpdate; inak sa matrixWorld nechá tak. Skryté vetvy sa
// preskočia (kód, ktorý číta polohu skrytého objektu, si ju prepočíta sám – updateWorldMatrix, getWorldPosition).
THREE.Object3D.prototype.updateMatrixWorld=function(force){
  if(this.visible===false){ this._mwSkip=true; return; }   // skrytú vetvu (~30 % uzlov) netreba – po zobrazení sa prepočíta celá
  if(this._mwSkip===true){ this._mwSkip=false; force=true; }
  let c=this._mwc, dirty=false;
  if(c===undefined){ c=this._mwc=new Float64Array(16); dirty=true; }
  if(this.matrixAutoUpdate){ const p=this.position, q=this.quaternion, s=this.scale;
    if(dirty || c[0]!==p.x || c[1]!==p.y || c[2]!==p.z || c[3]!==q._x || c[4]!==q._y || c[5]!==q._z || c[6]!==q._w || c[7]!==s.x || c[8]!==s.y || c[9]!==s.z){
      c[0]=p.x; c[1]=p.y; c[2]=p.z; c[3]=q._x; c[4]=q._y; c[5]=q._z; c[6]=q._w; c[7]=s.x; c[8]=s.y; c[9]=s.z; c[10]=NaN;
      this.updateMatrix(); } }
  else { const e=this.matrix.elements; for(let i=0;i<16;i++) if(c[i]!==e[i]){ c.set(e); this.matrixWorldNeedsUpdate=true; break; } }
  if(this._mwp!==this.parent){ this._mwp=this.parent; this.matrixWorldNeedsUpdate=true; }   // presunutý k inému rodičovi
  if(this.matrixWorldNeedsUpdate || force){
    if(this.parent===null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);
    this.matrixWorldNeedsUpdate=false; force=true; }
  const ch=this.children; for(let i=0,n=ch.length;i<n;i++) ch[i].updateMatrixWorld(force);
};
function detailCullFogOk(o){ const m=o.material; return Array.isArray(m)? m.every(x=>x.fog) : !!(m && m.fog); }   // bez hmly (obzor, obloha, veže) sa vidí aj ďalej
function detailCullUpdate(){
  const D=DETAIL_CULL, now=performance.now();
  if(!D.job && now-D.t>(JET.on? 2000 : 4000)) D.job=detailCullCollect();
  if(D.job && D.job.next().done){ D.job=null; D.t=now; }
  const c=camera.position, K=(innerHeight/2)/Math.tan(camera.fov*Math.PI/360);
  // v lietadle: objekty satelitného pohľadu (Mochovce…) vidno až po koniec ďalekej hmly, ostatné len po dohľad dlaždíc
  const F0=scene.fog? fogFarTiles()+50 : Infinity, FS=SAT.on? Infinity : fogFarView()+50;
  const end=Math.min(D.list.length, D.i+Math.ceil(D.list.length/(JET.on? 10 : 20)));   // celý zoznam za 20 snímok, v rýchlom lietadle za 10
  for(;D.i<end;D.i++){ const o=D.list[D.i], bs=o.userData.cullBS||o.geometry.boundingSphere;
    _dcV.copy(bs.center).applyMatrix4(o.matrixWorld); const r=bs.radius*o.matrixWorld.getMaxScaleOnAxis(), d=_dcV.distanceTo(c);
    const F=(o.layers.mask|o.userData._dc)&(1<<SAT_LAYER)? FS : F0;
    const cull=(!o.isInstancedMesh && r<D.rMax && d>150 && r/d*K<D.px) || (d-r>F && detailCullFogOk(o) && !(FARV.on && mochHazed(o.material)));
    if(cull){ if(!o.userData._dc && o.layers.mask){ o.userData._dc=o.layers.mask; o.layers.mask=0; } }
    else if(o.userData._dc){ o.layers.mask|=o.userData._dc; o.userData._dc=0; } }
  if(D.i>=D.list.length) D.i=0;
}
// celomapovú sieť (nezaindexované trojuholníky) rozdelí na bunky CELL m podľa ťažiska trojuholníka – každá bunka má vlastnú guľu,
// takže sa oreže mimo záberu, mimo tieňovej kamery aj za hmlou (inak sa kreslí celá vrátane tieňov)
function cellSplitMeshes(pos, mat, CELL){
  const cells=new Map();
  for(let i=0;i<pos.length;i+=9){ const k=Math.floor((pos[i]+pos[i+3]+pos[i+6])/3/CELL)+','+Math.floor((pos[i+2]+pos[i+5]+pos[i+8])/3/CELL);
    let a=cells.get(k); if(!a) cells.set(k,a=[]); for(let j=0;j<9;j++) a.push(pos[i+j]); }
  const out=[];
  for(const a of cells.values()){ const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(a,3)); geo.computeVertexNormals(); geo.computeBoundingSphere();
    out.push(new THREE.Mesh(geo,mat)); }
  return out;
}
// pevné stavby po celej mape (tisíce uzlov) do skupín po bunkách 500 m: celá bunka za hmlou má visible=false, takže ju three.js
// neprechádza (matice, záber kamery, tiene) – predtým sa každú snímku trikrát prešlo ~3 600 uzlov, ktoré sa aj tak nekreslili
const STATIC_CELLS=[];
function staticCells(){
  const C=500, M=new Map(), B=new THREE.Box3(), S=new THREE.Sphere();
  for(const r of STATIC_BATCH.roots){ if(r.parent!==scene || r.isLight) continue; if(r.userData.sat || FOG_CULL.includes(r)){ r.userData.stc=true; continue; }      // stc: pevná stavba mimo buniek, dá sa zbúrať (ruins.js)
    let ok=true; r.traverse(o=>{ if(o.isLight || o.frustumCulled===false && !o.isInstancedMesh && o.isMesh || (o.material && !detailCullFogOk(o))) ok=false; }); if(!ok) { r.userData.stc=true; continue; }   // bez hmly vidno aj z diaľky
    B.makeEmpty(); r.traverse(o=>{ if(!o.geometry) return; if(o.isInstancedMesh){ const q=detailCullIMSphere(o); if(q) B.union(q.applyMatrix4(o.matrixWorld).getBoundingBox(new THREE.Box3())); return; }
      if(!o.geometry.boundingBox) o.geometry.computeBoundingBox(); B.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); });
    if(B.isEmpty()) continue; B.getBoundingSphere(S); if(S.radius>1500) continue;
    const k=Math.floor(S.center.x/C)+','+Math.floor(S.center.z/C); let G=M.get(k);
    if(!G){ G=new THREE.Group(); G.name='static cell'; G.userData.box=new THREE.Box3(); M.set(k,G); scene.add(G); STATIC_CELLS.push(G); }
    G.add(r); G.userData.box.union(B); }
  for(const G of STATIC_CELLS){ G.userData.bs=G.userData.box.getBoundingSphere(new THREE.Sphere()); G.updateMatrixWorld(true); }
}
// zavolá stavebnú funkciu a zapamätá si, čo pridala do scény
function staticBuild(fn){
  const before=new Set(scene.children); fn();
  const old=ch=>histOldPart(fn.name,ch);                                                   // stálo už pred vojnou – ostáva aj v historických misiách (history.js)
  for(const ch of scene.children) if(!before.has(ch)){ if(old(ch)) ch.userData.hist=true; STATIC_BATCH.roots.push(ch); }
}
function staticBatchable(o){
  if(!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry || !o.geometry.isBufferGeometry) return false;
  const m=o.material; if(!m || Array.isArray(m) || m.transparent || o.userData.noBatch) return false;
  const g=o.geometry; if(g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
  for(const k in g.attributes) if(g.attributes[k].isInterleavedBufferAttribute) return false;
  if(!g.attributes.position) return false;
  let vis=true; o.traverseAncestors(a=>{ if(!a.visible) vis=false; }); return vis && o.visible;
}
// obyčajný jednofarebný Lambert (v pamätihodnostiach ich je ~900, líšia sa len farbou): spoločný materiál, farba ide do vrcholov.
// Nie materiály, ktoré sa neskôr menia (svetlá čerpacej stanice v noci) alebo majú vlastný shader či značku v userData.
const STATIC_FLAT={};
// diely pod uzlom `node` (jednofarebný Lambert, navzájom sa nehýbu) zlúči do jednej siete s farbou vo vrcholoch; kľúč = spoločná geometria kópií
const FLAT_GEO=new Map();
function flatMergeNode(node, key){
  node.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(node.matrixWorld).invert(), L=[];
  node.traverse(o=>{ if(o!==node && o.isMesh && !o.isInstancedMesh && staticFlatMat(o.material)) L.push(o); }); if(L.length<2) return;
  let geo=key && FLAT_GEO.get(key);
  if(!geo){ const P=[], N=[], C=[], v=new THREE.Vector3(), M=new THREE.Matrix4(), nm=new THREE.Matrix3();
    for(const o of L){ const g=o.geometry.index? o.geometry.toNonIndexed() : o.geometry, p=g.attributes.position, q=g.attributes.normal, c=o.material.color; M.multiplyMatrices(inv,o.matrixWorld); nm.getNormalMatrix(M);
      for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i).applyMatrix4(M); P.push(v.x,v.y,v.z); v.fromBufferAttribute(q,i).applyMatrix3(nm).normalize(); N.push(v.x,v.y,v.z); C.push(c.r,c.g,c.b); } }
    geo=new THREE.BufferGeometry(); for(const [k,a] of [['position',P],['normal',N],['color',C]]) geo.setAttribute(k,new THREE.Float32BufferAttribute(a,3)); geo.computeBoundingSphere(); if(key) FLAT_GEO.set(key,geo); }
  const m=new THREE.Mesh(geo,staticFlatMat(L[0].material)); m.castShadow=L.some(o=>o.castShadow); m.receiveShadow=L.some(o=>o.receiveShadow);
  for(const o of L) o.parent.remove(o); node.add(m); return m;
}
function staticFlatMat(m){
  if(m.type!=='MeshLambertMaterial' || m.map || m.emissiveMap || m.alphaMap || m.aoMap || m.lightMap || m.envMap || m.vertexColors || m.transparent || m.opacity<1 || m.alphaTest || m.polygonOffset || m.wireframe
    || !m.fog || !m.visible || !m.depthWrite || !m.depthTest || m.emissive.getHex() || m.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile) return null;
  for(const k in m.userData) if(k!=='shared') return null;
  if(typeof FUEL_ST!=='undefined' && (Object.values(FUEL_ST.M||{}).includes(m) || (FUEL_ST.lit||[]).some(q=>q[0]===m))) return null;
  return STATIC_FLAT[m.side]||(STATIC_FLAT[m.side]=Object.assign(new THREE.MeshLambertMaterial({ vertexColors:true, side:m.side }),{ name:'farba vrcholov', userData:{ shared:true } }));
}
function staticBatchRun(){
  const buckets=new Map(), _c=new THREE.Vector3();
  for(const r of STATIC_BATCH.roots){ r.updateMatrixWorld(true);
    r.traverse(o=>{ if(!staticBatchable(o)) return;
      const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere();
      _c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const sig=Object.keys(g.attributes).sort().map(k=>k+g.attributes[k].itemSize).join(',');
      const fm=staticFlatMat(o.material), key=[fm? 'farba'+o.material.side : o.material.uuid, fm? '' : sig,r.userData.sat?1:0,r.userData.hist?1:0,o.castShadow?1:0,o.receiveShadow?1:0,o.renderOrder,o.frustumCulled?1:0,Math.floor(_c.x/STATIC_CELL),Math.floor(_c.z/STATIC_CELL)].join('|');
      let B=buckets.get(key); if(!B) buckets.set(key,B={ mat:fm||o.material, flat:!!fm, list:[], o0:o, sat:!!r.userData.sat, hist:!!r.userData.hist }); B.list.push(o); }); }
  STATIC_BATCH.before=0; STATIC_BATCH.after=0;
  const nm=new THREE.Matrix3(), v=new THREE.Vector3();
  for(const B of buckets.values()){
    STATIC_BATCH.before+=B.list.length;
    if(B.list.length<2){ STATIC_BATCH.after++; continue; }
    const names=B.flat? ['position','normal'] : Object.keys(B.o0.geometry.attributes); let nv=0, ni=0;
    for(const o of B.list){ const g=o.geometry; nv+=g.attributes.position.count; ni+=g.index? g.index.count : g.attributes.position.count; }
    const out={}; for(const k of names) out[k]=new Float32Array(nv*B.o0.geometry.attributes[k].itemSize);
    const idx=nv>65535? new Uint32Array(ni) : new Uint16Array(ni);
    const col=B.flat? out.color=new Float32Array(nv*3) : null;
    let vo=0, io=0;
    for(const o of B.list){ const g=o.geometry, n=g.attributes.position.count, M=o.matrixWorld, flip=M.determinant()<0; nm.getNormalMatrix(M);
      for(const k of names){ const a=g.attributes[k], s=a.itemSize, dst=out[k];
        for(let i=0;i<n;i++){
          if(k==='position'){ v.fromBufferAttribute(a,i).applyMatrix4(M); dst[(vo+i)*3]=v.x; dst[(vo+i)*3+1]=v.y; dst[(vo+i)*3+2]=v.z; }
          else if(k==='normal'){ v.fromBufferAttribute(a,i).applyMatrix3(nm).normalize(); dst[(vo+i)*3]=v.x; dst[(vo+i)*3+1]=v.y; dst[(vo+i)*3+2]=v.z; }
          else for(let c=0;c<s;c++) dst[(vo+i)*s+c]=a.array[i*s+c]; } }
      if(col){ const c=o.material.color; for(let i=vo;i<vo+n;i++){ col[i*3]=c.r; col[i*3+1]=c.g; col[i*3+2]=c.b; } }
      const src=g.index? g.index.array : null, cnt=src? src.length : n;
      for(let i=0;i<cnt;i+=3){ const a=src? src[i] : i, b=src? src[i+1] : i+1, c=src? src[i+2] : i+2;   // zrkadlený diel: opačné poradie
        idx[io++]=vo+a; idx[io++]=vo+(flip? c : b); idx[io++]=vo+(flip? b : c); }
      vo+=n;
      o.parent.remove(o);
    }
    const geo=new THREE.BufferGeometry();
    if(col) geo.setAttribute('color',new THREE.BufferAttribute(col,3));
    for(const k of names) geo.setAttribute(k,new THREE.BufferAttribute(out[k],B.o0.geometry.attributes[k].itemSize));
    geo.setIndex(new THREE.BufferAttribute(idx,1)); geo.computeBoundingSphere(); if(MEM_SMALL) memCompactGeo(geo);
    const m=new THREE.Mesh(geo,B.mat); m.castShadow=B.o0.castShadow; m.receiveShadow=B.o0.receiveShadow; m.renderOrder=B.o0.renderOrder; m.frustumCulled=B.o0.frustumCulled;
    if(B.sat) m.userData.sat=true;   // viditeľné z diaľky a v satelitnom pohľade ako pôvodné diely
    if(B.hist) m.userData.hist=true;
    m.name='static batch'; scene.add(m); STATIC_BATCH.roots.push(m); STATIC_BATCH.after++;
  }
  console.log('Statické zlúčenie: '+STATIC_BATCH.before+' sietí → '+STATIC_BATCH.after);
  if(MEM_SMALL) for(const r of STATIC_BATCH.roots) memCompact(r);
  for(const r of STATIC_BATCH.roots) zimPatchTree(r);   // sneh na pevných stavbách (winter.js) – až po zlúčení, ktoré vlastné shadery vynecháva
  staticCells(); STATIC_BATCH.roots.length=0;
}
