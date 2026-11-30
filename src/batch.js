'use strict';
// Levice 3D – statické zlučovanie sietí (static batching): pamätihodnosti (stanica, hrad, námestie, Kľačany, mosty, letisko…)
// sú poskladané zo stoviek malých sietí – každá je jedno volanie kreslenia (v meste ~940 z ~1 300). Pri štarte sa siete s rovnakým
// materiálom, atribútmi a nastavením tieňov v bunke 250 × 250 m zlúčia do jednej (svetové súradnice). Zlučujú sa len stavebné funkcie,
// ktoré po postavení nič nemenia (staticBuild v main.js) – nie protestujúci, fontána, závory, Mochovce (veže sa skrývajú podľa vzdialenosti).
const STATIC_BATCH={ roots:[], before:0, after:0 };
const STATIC_CELL=250;
// objekty mimo dlaždíc, ktoré za hmlou netreba kresliť (napr. zaparkované auto v Kľačanoch – 49 volaní kreslenia aj z 3 km)
const FOG_CULL=[];
function fogCullUpdate(){
  const c=camera.position, F=(scene.fog? scene.fog.far : 950)+50;
  for(const o of FOG_CULL){ const r=o.userData.cullR||20; o.visible=Math.hypot(o.position.x-c.x,o.position.z-c.z)-r<F; }
}
// zavolá stavebnú funkciu a zapamätá si, čo pridala do scény
function staticBuild(fn){
  const before=new Set(scene.children); fn();
  for(const ch of scene.children) if(!before.has(ch)) STATIC_BATCH.roots.push(ch);
}
function staticBatchable(o){
  if(!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry || !o.geometry.isBufferGeometry) return false;
  const m=o.material; if(!m || Array.isArray(m) || m.transparent || o.userData.noBatch) return false;
  const g=o.geometry; if(g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
  for(const k in g.attributes) if(g.attributes[k].isInterleavedBufferAttribute) return false;
  if(!g.attributes.position) return false;
  let vis=true; o.traverseAncestors(a=>{ if(!a.visible) vis=false; }); return vis && o.visible;
}
function staticBatchRun(){
  const buckets=new Map(), _c=new THREE.Vector3();
  for(const r of STATIC_BATCH.roots){ r.updateMatrixWorld(true);
    r.traverse(o=>{ if(!staticBatchable(o)) return;
      const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere();
      _c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const sig=Object.keys(g.attributes).sort().map(k=>k+g.attributes[k].itemSize).join(',');
      const key=[o.material.uuid,sig,o.castShadow?1:0,o.receiveShadow?1:0,o.renderOrder,o.frustumCulled?1:0,Math.floor(_c.x/STATIC_CELL),Math.floor(_c.z/STATIC_CELL)].join('|');
      let B=buckets.get(key); if(!B) buckets.set(key,B={ mat:o.material, list:[], o0:o }); B.list.push(o); }); }
  STATIC_BATCH.before=0; STATIC_BATCH.after=0;
  const nm=new THREE.Matrix3(), v=new THREE.Vector3();
  for(const B of buckets.values()){
    STATIC_BATCH.before+=B.list.length;
    if(B.list.length<2){ STATIC_BATCH.after++; continue; }
    const names=Object.keys(B.o0.geometry.attributes); let nv=0, ni=0;
    for(const o of B.list){ const g=o.geometry; nv+=g.attributes.position.count; ni+=g.index? g.index.count : g.attributes.position.count; }
    const out={}; for(const k of names) out[k]=new Float32Array(nv*B.o0.geometry.attributes[k].itemSize);
    const idx=nv>65535? new Uint32Array(ni) : new Uint16Array(ni);
    let vo=0, io=0;
    for(const o of B.list){ const g=o.geometry, n=g.attributes.position.count, M=o.matrixWorld, flip=M.determinant()<0; nm.getNormalMatrix(M);
      for(const k of names){ const a=g.attributes[k], s=a.itemSize, dst=out[k];
        for(let i=0;i<n;i++){
          if(k==='position'){ v.fromBufferAttribute(a,i).applyMatrix4(M); dst[(vo+i)*3]=v.x; dst[(vo+i)*3+1]=v.y; dst[(vo+i)*3+2]=v.z; }
          else if(k==='normal'){ v.fromBufferAttribute(a,i).applyMatrix3(nm).normalize(); dst[(vo+i)*3]=v.x; dst[(vo+i)*3+1]=v.y; dst[(vo+i)*3+2]=v.z; }
          else for(let c=0;c<s;c++) dst[(vo+i)*s+c]=a.array[i*s+c]; } }
      const src=g.index? g.index.array : null, cnt=src? src.length : n;
      for(let i=0;i<cnt;i+=3){ const a=src? src[i] : i, b=src? src[i+1] : i+1, c=src? src[i+2] : i+2;   // zrkadlený diel: opačné poradie
        idx[io++]=vo+a; idx[io++]=vo+(flip? c : b); idx[io++]=vo+(flip? b : c); }
      vo+=n;
      o.parent.remove(o);
    }
    const geo=new THREE.BufferGeometry();
    for(const k of names) geo.setAttribute(k,new THREE.BufferAttribute(out[k],B.o0.geometry.attributes[k].itemSize));
    geo.setIndex(new THREE.BufferAttribute(idx,1)); geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,B.mat); m.castShadow=B.o0.castShadow; m.receiveShadow=B.o0.receiveShadow; m.renderOrder=B.o0.renderOrder; m.frustumCulled=B.o0.frustumCulled;
    m.name='static batch'; scene.add(m); STATIC_BATCH.after++;
  }
  console.log('Statické zlúčenie: '+STATIC_BATCH.before+' sietí → '+STATIC_BATCH.after);
  STATIC_BATCH.roots.length=0;
}
