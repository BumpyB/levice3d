'use strict';
// Levice 3D – menej pamäte. Telefón kartu s hrou ukončí a načíta znova, keď zaberá priveľa pamäte (na PC sa veľká halda
// prejaví sekaním pri upratovaní pamäte – GC).
// 1. memReleaseData(): zdrojové dáta mapy (LEVICE_*), ktoré sa čítajú len pri štarte, sa po postavení sveta pustia.
// 2. texMem* (len mobil, na PC ?texmem): pamätihodnosti po celej mape majú ~950 plátien textúr (~380 MB nekomprimovaných), hoci hráč
//    vidí zlomok. Plátno sa na pozadí zabalí do PNG (bezstratovo) a pustí; textúra sa rozbalí až v blízkosti hráča, po nahratí
//    do grafiky sa obrázok zas pustí a ďaleko od hráča sa uvoľní aj z grafiky. Po strate kontextu WebGL sa obnoví z PNG.
function memReleaseData(){
  for(const k of ['LEVICE_OSM','LEVICE_REGION_OSM','LEVICE_REGION_BLD','LEVICE_TREES','LEVICE_REGION_TREES','LEVICE_LIDAR_BLD','LEVICE_REGION_LIDAR_BLD','LEVICE_DEM','LEVICE_REGION_DEM'])
    if(window[k]) window[k]=null;
}

const TEXMEM={ on:false, list:[], canv:new Map(), seen:new Set(), queue:[], busy:false, open:0, i:0, loads:0, packed:0, mb:0, scanT:0 };
// three.js zmaže shader, keď sa uvoľní posledný materiál, ktorý ho používa (dlaždica za autom), a pri ďalšej takej dlaždici ho
// skladá znova (14–90 ms = seknutie). Pár desiatok shaderov sa preto drží natrvalo.
function memKeepPrograms(){ for(const q of renderer.info.programs) if(!q._kept){ q._kept=true; q.usedTimes++; } }

let TEXMEM_WAIT=null;   // sivý štvorček 4 × 4 na pár snímok, kým sa textúra rozbalí (tmavší ako 0,5 – maska okien by inak svietila)
const TEXMEM_KEYS=['map','emissiveMap','bumpMap','alphaMap','normalMap','specularMap','roughnessMap','metalnessMap'];

function texMemInit(){
  if(!(IS_TOUCH || /[?&]texmem\b/.test(location.search)) || !HTMLCanvasElement.prototype.toBlob || typeof createImageBitmap==='undefined') return;
  TEXMEM_WAIT=document.createElement('canvas'); TEXMEM_WAIT.width=TEXMEM_WAIT.height=4; const g=TEXMEM_WAIT.getContext('2d'); g.fillStyle='#5a5a5a'; g.fillRect(0,0,4,4);
  TEXMEM.on=true; texMemScan();
}
// nájde textúry z plátna na pevných objektoch mimo dlaždíc a zaradí ich na zabalenie
function texMemScan(){
  const M=TEXMEM, c=new THREE.Vector3();
  for(const root of scene.children){
    if(root.isLight || (root.name && root.name.startsWith('tile ')) || root.userData.sat) continue;   // satelitné objekty vidno na kilometre
    root.updateWorldMatrix(true,true);
    root.traverse(o=>{ if(!o.isMesh || !o.material) return;
      for(const m of Array.isArray(o.material)? o.material : [o.material]){
        if(m.fog===false || !DN.seen.has(m)) continue;   // bez hmly (obzor) vidno z diaľky; DN.seen = okná fasády už má spracované (daynight.js číta plátno)
        if(BLD_MATS && BLD_MATS.includes(m)) continue;   // bežné budovy sú v každej dlaždici
        for(const k of TEXMEM_KEYS){ const t=m[k]; if(!t || !t.isTexture) continue;
          const cv=t.image; if(!cv || cv.tagName!=='CANVAS') continue;
          texMemAdd(t,cv,o,root,c); if(cv._winMask && cv._winMask.image) texMemAdd(cv._winMask,cv._winMask.image,o,root,c); } } }); }
}
function texMemAdd(t,cv,o,root,c){
  const M=TEXMEM; if(cv.width*cv.height<16384) return;   // malé nestoja za to
  let E=t._tm;
  if(!E){ let C=M.canv.get(cv); if(!C){ C={ cv, img:null, blob:null, ents:[], state:'' }; M.canv.set(cv,C); M.queue.push(C); }
    E=t._tm={ t, C, at:[], any:false, pin:false, root, rx:root.matrixWorld.elements[12], rz:root.matrixWorld.elements[14] }; C.ents.push(E); M.list.push(E); }
  let bs=o.userData.cullBS; if(!bs){ if(o.isInstancedMesh){ E.any=true; return; } const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere(); bs=g.boundingSphere; }
  c.copy(bs.center).applyMatrix4(o.matrixWorld); E.at.push(c.x, c.z, bs.radius*o.matrixWorld.getMaxScaleOnAxis());
}
function texMemNear(E, D){
  if(E.any || E.pin) return true;
  const x=camera.position.x, z=camera.position.z, A=E.at; for(let i=0;i<A.length;i+=3) if(Math.hypot(A[i]-x,A[i+1]-z)-A[i+2]<D) return true;
  return false;
}
// samostatná funkcia: getter nesmie mať v rozsahu premennú s plátnom (cv), inak by ho držal v pamäti navždy
function texMemLazyImage(E,C){
  Object.defineProperty(E.t,'image',{ configurable:true, enumerable:true,
    get(){ if(C.img) return C.img; if(!texMemNear(E,texMemDist())) E.pin=true; texMemLoad(C); E.ph=true; return TEXMEM_WAIT; },   // kreslí sa, hoci má byť ďaleko (hýbe sa) → ostane natrvalo
    set(i){ Object.defineProperty(E.t,'image',{ configurable:true, enumerable:true, writable:true, value:i }); } });
}
// plátno → PNG; textúra potom číta obrázok cez getter (rozbalí sa, keď ho treba)
function texMemPack(C){
  const M=TEXMEM, cv=C.cv; M.busy=true;
  const v=C.ents.map(E=>E.t.version);
  try{ cv.toBlob(b=>{ M.busy=false;
    if(!b || C.ents.some((E,i)=>E.t.version!==v[i] || E.t.image!==cv)) return;   // plátno sa medzitým prekreslilo – nechať
    if(C.ents.some(E=>E.t.flipY!==C.ents[0].t.flipY || E.t.premultiplyAlpha)) return;   // jeden obrázok nemôže byť naraz prevrátený aj nie
    C.flip=C.ents[0].t.flipY; C.blob=b; C.cv=null; M.canv.delete(cv); M.packed++; M.mb+=cv.width*cv.height*4/1e6;
    for(const E of C.ents) texMemLazyImage(E,C);
  },'image/png'); }catch(e){ M.busy=false; console.debug('texmem', e); }
}
function texMemDist(){ return (scene.fog? scene.fog.far : 950)+150; }
// ImageBitmap (nie <img>): po nahratí do grafiky sa dá hneď uvoľniť cez close(), rozbalený <img> si prehliadač drží vo vlastnej pamäti.
// Prevrátenie (flipY) WebGL pri ImageBitmap neberie do úvahy – prevráti sa už pri rozbalení.
function texMemLoad(C){
  if(C.state || !C.blob) return; C.state='load'; TEXMEM.loads++;
  createImageBitmap(C.blob,{ imageOrientation: C.flip? 'flipY' : 'none', premultiplyAlpha:'none' }).then(b=>{ C.img=b; C.state=''; TEXMEM.open++;
    for(const E of C.ents) if(E.ph){ E.ph=false; E.t.needsUpdate=true; } }, e=>{ C.state='chyba'; console.debug('texmem', e); });
}
function texMemDrop(C){ if(C.img){ C.img.close(); C.img=null; TEXMEM.open--; } }
function texMemUp(t){ const p=renderer.properties.get(t); return !(t._tm && t._tm.ph) && p.__webglTexture!==undefined && p.__version===t.version; }
// každú snímku: najviac jedno nahratie do grafiky, jedno balenie a 1/20 zoznamu (blízke rozbaliť, ďaleké uvoľniť)
function texMemUpdate(){
  const M=TEXMEM; if(!M.on) return;
  if(!M.busy && M.queue.length) texMemPack(M.queue.shift());
  const n=M.list.length; if(!n) return; const D=texMemDist(); let up=false;
  for(let q=Math.ceil(n/20);q>0;q--){ const E=M.list[M.i=(M.i+1)%n], C=E.C; if(!C.blob) continue;
    if(texMemNear(E,D)){
      if(texMemUp(E.t)){ if(C.img && C.ents.every(e=>texMemUp(e.t) || !texMemNear(e,D))) texMemDrop(C); }
      else if(!C.img){ if(M.open<12) texMemLoad(C); }   // najviac ~12 rozbalených naraz (presun na iné miesto mapy)
      else if(!up){ up=true; renderer.initTexture(E.t); }   // vopred, kým je objekt ešte v hmle – bez čierneho bliknutia
    }else{ if(C.img && !C.ents.some(e=>texMemNear(e,D))) texMemDrop(C);
      if(texMemUp(E.t) && !texMemNear(E,D+350)){ const m=E.root.matrixWorld.elements;
        if(Math.hypot(m[12]-E.rx,m[14]-E.rz)>5) E.pin=true; else E.t.dispose(); } }
  }
}
