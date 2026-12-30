'use strict';
const MEM_SMALL=('ontouchstart' in window) || (window.matchMedia && matchMedia('(pointer:coarse)').matches) || /[?&]texmem\b/.test(location.search);   // mobil (na PC ?texmem): úsporný režim pamäte
// Levice 3D – menej pamäte. Telefón kartu s hrou ukončí a načíta znova, keď zaberá priveľa pamäte (na PC sa veľká halda
// prejaví sekaním pri upratovaní pamäte – GC).
// 1. memReleaseData(): zdrojové dáta mapy (LEVICE_*), ktoré sa čítajú len pri štarte, sa hneď po použití pustia.
//    memDropScripts(): značky <script> vykonaných dátových súborov držia ich text (58 MB).
// 2. texMem* (len mobil, na PC ?texmem): pamätihodnosti po celej mape majú ~950 plátien textúr (~380 MB nekomprimovaných), hoci hráč
//    vidí zlomok. Plátno sa na pozadí zabalí do PNG (bezstratovo) a pustí; textúra sa rozbalí až v blízkosti hráča, po nahratí
//    do grafiky sa obrázok zas pustí a ďaleko od hráča sa uvoľní aj z grafiky. Po strate kontextu WebGL sa obnoví z PNG.
const MEM_DATA={ osm:['LEVICE_OSM','LEVICE_REGION_OSM','LEVICE_REGION_BLD','LEVICE_LIDAR_BLD','LEVICE_REGION_LIDAR_BLD'], dem:['LEVICE_DEM','LEVICE_REGION_DEM'], trees:['LEVICE_TREES','LEVICE_REGION_TREES'] };
function memReleaseData(k){ for(const n of MEM_DATA[k]) if(window[n]) window[n]=null; }   // hneď po použití – znižuje špičku pri načítaní

function memDropScripts(){ for(const s of document.querySelectorAll('script[src*="data/"]')) s.remove(); }

const TEXMEM={ on:false, frames:0, list:[], canv:new Map(), seen:new WeakSet(), queue:[], busy:false, open:0, i:0, loads:0, packed:0, mb:0, scanT:0 };
// three.js zmaže shader, keď sa uvoľní posledný materiál, ktorý ho používa (dlaždica za autom), a pri ďalšej takej dlaždici ho
// skladá znova (14–90 ms = seknutie). Pár desiatok shaderov sa preto drží natrvalo.
function memKeepPrograms(){ for(const q of renderer.info.programs) if(!q._kept){ q._kept=true; q.usedTimes++; } }

const TEXMEM_FULL=190;   // m: bližšie má textúra plné rozlíšenie
let TEXMEM_WAIT=null;   // sivý štvorček 4 × 4 na pár snímok, kým sa textúra rozbalí (tmavší ako 0,5 – maska okien by inak svietila)
const TEXMEM_KEYS=['map','emissiveMap','bumpMap','alphaMap','normalMap','specularMap','roughnessMap','metalnessMap'];

function texMemReady(){
  if(TEXMEM_WAIT) return true;
  if(!MEM_SMALL || !HTMLCanvasElement.prototype.toBlob || typeof createImageBitmap==='undefined') return false;
  TEXMEM_WAIT=document.createElement('canvas'); TEXMEM_WAIT.width=TEXMEM_WAIT.height=4; const g=TEXMEM_WAIT.getContext('2d'); g.fillStyle='#5a5a5a'; g.fillRect(0,0,4,4);
  return true;
}
// po načítaní: polohy textúr nanovo (počas štarta sa objekty presúvali a zlučovali), balenie ďalej beží po jednej za snímku
function texMemInit(){
  if(!texMemReady()) return;
  // systém vzal karte grafiku (telefón na pozadí) a vrátil ju: plátna zeme sú už pustené → dlaždice postaviť nanovo
  renderer.domElement.addEventListener('webglcontextrestored',()=>{ for(const t of TILES.list) if(t.state) tileUnload(t); });
  for(const E of TEXMEM.list){ E.at.length=0; E.any=false; } TEXMEM.seen=new WeakSet();
  TEXMEM.on=true; texMemScan();
}
// počas načítania (bootYield): zabalí textúry práve postavených pamätihodností, aby ich naraz neexistovalo ~1 500 nezabalených
// (670 MB – v tej chvíli telefón kartu ukončil najskôr)
async function texMemBoot(){
  if(!WORLD || !texMemReady()) return; texMemScan();
  const M=TEXMEM; if(M.queue.length<12 && !M.wait) return;
  // balia pracovné vlákna, stavba sveta beží ďalej; čaká sa len vtedy, keď je rozrobených priveľa plátien (špička pamäte)
  if(texMemPool().length){ while(M.queue.length){ if(M.wait>TEXMEM_PEND) await new Promise(r=>M.wake=r); if(M.queue.length) texMemPack(M.queue.shift()); } return; }
  await new Promise(res=>{ let open=0; const next=()=>{ while(open<8 && M.queue.length){ open++; texMemPack(M.queue.shift(),()=>{ open--; next(); }); } if(!open && !M.queue.length) res(); }; next(); });
}
const TEXMEM_PEND=120;   // MB nezabalených plátien, ktoré smú naraz čakať vo vláknach
// vlákna na balenie do PNG (Blob, aby išli aj z file://): toBlob kóduje na hlavnom vlákne a na telefóne tak načítanie stálo sekundy
function texMemPool(){
  const M=TEXMEM; if(M.pool) return M.pool; M.pool=[]; M.jobs=new Map(); M.wait=0; M.id=0;
  if(typeof OffscreenCanvas==='undefined' || !OffscreenCanvas.prototype.convertToBlob) return M.pool;
  try{ const src='onmessage=async e=>{ const { id, b }=e.data; try{ const c=new OffscreenCanvas(b.width,b.height); c.getContext("bitmaprenderer").transferFromImageBitmap(b); postMessage({ id, blob:await c.convertToBlob({ type:"image/png" }) }); }catch(x){ postMessage({ id, blob:null }); } };';
    const url=URL.createObjectURL(new Blob([src],{ type:'application/javascript' })), n=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-2));
    for(let i=0;i<n;i++){ const w=new Worker(url); w.onmessage=e=>{ const f=M.jobs.get(e.data.id); M.jobs.delete(e.data.id); if(f) f(e.data.blob); };
      w.onerror=()=>{ for(const x of M.pool) x.terminate(); M.pool=[]; const J=[...M.jobs.values()]; M.jobs.clear(); for(const f of J) f(null); };      // ďalej sa balí na hlavnom vlákne
      M.pool.push(w); } }catch(e){ M.pool=[]; }
  return M.pool;
}
function texMemPng(cv, cb){
  const M=TEXMEM, P=texMemPool(), main=()=>{ try{ cv.toBlob(cb,'image/png'); }catch(e){ console.debug('texmem',e); cb(null); } }; if(!P.length){ main(); return; }
  const mb=cv.width*cv.height*4/1e6; M.wait+=mb; const end=b=>{ M.wait-=mb; if(M.wake && M.wait<=TEXMEM_PEND){ const w=M.wake; M.wake=null; w(); } if(b) cb(b); else main(); };
  createImageBitmap(cv).then(b=>{ if(!M.pool.length){ b.close(); end(null); return; } const id=++M.id; M.jobs.set(id,end); M.pool[id%M.pool.length].postMessage({ id, b },[b]); }).catch(()=>end(null));
}
// plátno textúry na čítanie rozmerov a okien: zabalená textúra vráti len údaje o plátne (getter image by ju zbytočne rozbalil)
function texMemSrc(t){ return !t? null : t._tm && t._tm.C.info? t._tm.C.info : t.image; }
// nájde textúry z plátna na pevných objektoch mimo dlaždíc a zaradí ich na zabalenie
function texMemScan(){
  const M=TEXMEM, c=new THREE.Vector3();
  for(const root of scene.children){
    if(root.isLight || (root.name && root.name.startsWith('tile ')) || root.userData.sat) continue;   // satelitné objekty vidno na kilometre
    root.updateWorldMatrix(true,true);
    root.traverse(o=>{ if(!o.isMesh || !o.material || TEXMEM.seen.has(o)) return; TEXMEM.seen.add(o);
      for(const m of Array.isArray(o.material)? o.material : [o.material]){
        if(m.fog===false) continue;   // bez hmly (obzor) vidno z diaľky
        const im=texMemSrc(m.map); if(im && im._win) dnPatchFacade(m);   // maska okien sa kreslí podľa plátna – pred zabalením
        if(BLD_MATS && BLD_MATS.includes(m)) continue;   // bežné budovy sú v každej dlaždici
        for(const k of TEXMEM_KEYS){ const t=m[k]; if(!t || !t.isTexture) continue;
          const cv=texMemSrc(t); if(!cv || !t._tm && cv.tagName!=='CANVAS') continue;
          texMemAdd(t,cv,o,root,c); const wm=cv._winMask; if(wm && (wm._tm || wm.image)) texMemAdd(wm,wm._tm? null : wm.image,o,root,c); } } }); }
}
function texMemAdd(t,cv,o,root,c){
  const M=TEXMEM; if(!t._tm && cv.width*cv.height<16384) return;   // malé nestoja za to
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
    get(){ if(C.img) return C.img; if(TEXMEM.frames<60){ E.ph=true; return TEXMEM_WAIT; }   // skúšobné kreslenie a prvé snímky: ďaleké bunky ešte nie sú skryté – nepripínať
      if(!texMemNear(E,texMemDist())) E.pin=true; texMemLoad(C); E.ph=true; return TEXMEM_WAIT; },   // kreslí sa, hoci má byť ďaleko (hýbe sa) → ostane natrvalo
    set(i){ Object.defineProperty(E.t,'image',{ configurable:true, enumerable:true, writable:true, value:i }); } });
}
// plátno → PNG; textúra potom číta obrázok cez getter (rozbalí sa, keď ho treba)
function texMemPack(C, done){
  const M=TEXMEM, cv=C.cv; M.busy=true;
  const v=C.ents.map(E=>E.t.version);      // textúra pridaná počas balenia je z toho istého plátna, jej verzia sa neporovnáva
  texMemPng(cv,b=>{ M.busy=false; if(done) Promise.resolve().then(done);
    if(!b || C.ents.some((E,i)=>(i<v.length && E.t.version!==v[i]) || E.t.image!==cv)) return;   // plátno sa medzitým prekreslilo – nechať
    if(C.ents.some(E=>E.t.flipY!==C.ents[0].t.flipY || E.t.premultiplyAlpha)) return;   // jeden obrázok nemôže byť naraz prevrátený aj nie
    C.flip=C.ents[0].t.flipY; C.blob=b; C.cv=null; C.info={ width:cv.width, height:cv.height, _win:cv._win, _winMask:cv._winMask }; M.canv.delete(cv); M.packed++; M.mb+=cv.width*cv.height*4/1e6;
    for(const E of C.ents) texMemLazyImage(E,C);
  });
}
function texMemDist(){ return (scene.fog? scene.fog.far : 950)+150; }
// ImageBitmap (nie <img>): po nahratí do grafiky sa dá hneď uvoľniť cez close(), rozbalený <img> si prehliadač drží vo vlastnej pamäti.
// Prevrátenie (flipY) WebGL pri ImageBitmap neberie do úvahy – prevráti sa už pri rozbalení.
function texMemLoad(C){
  if(C.state || !C.blob) return; C.state='load'; TEXMEM.loads++;
  // ďaleko od hráča stačí polovičné rozlíšenie (štvrtina pamäte grafiky); pri priblížení ju texMemUpdate vymení za plnú
  const o={ imageOrientation: C.flip? 'flipY' : 'none', premultiplyAlpha:'none' }, w=C.info.width, h=C.info.height;
  C.half= Math.min(w,h)>=128 && !C.ents.some(E=>texMemNear(E,TEXMEM_FULL+60)); if(C.half){ o.resizeWidth=w>>1; o.resizeHeight=h>>1; o.resizeQuality='medium'; }
  createImageBitmap(C.blob,o).then(b=>{ C.img=b; C.state=''; TEXMEM.open++;
    for(const E of C.ents) if(E.ph){ E.ph=false; E.t.needsUpdate=true; } }, e=>{ C.state='chyba'; console.debug('texmem', e); });
}
function texMemDrop(C){ if(C.img){ C.img.close(); C.img=null; TEXMEM.open--; } }
function texMemUp(t){ const p=renderer.properties.get(t); return !(t._tm && t._tm.ph) && p.__webglTexture!==undefined && p.__version===t.version; }
// každú snímku: najviac jedno nahratie do grafiky, jedno balenie a 1/20 zoznamu (blízke rozbaliť, ďaleké uvoľniť)
function texMemUpdate(){
  const M=TEXMEM; if(!M.on) return; M.frames++;
  if(!M.busy && M.queue.length) texMemPack(M.queue.shift());
  const n=M.list.length; if(!n) return; const D=texMemDist(); let up=false;
  // prednosť má okolie hráča: po štarte alebo presune je v dohľade ~600 textúr a v poradí zoznamu by blízka stavba ostala sivá aj minútu
  if(M.frames%6===0 && M.open<24){ let k=4; for(let i=0;i<n && k;i++){ const E=M.list[i], C=E.C; if(!C.blob || C.img || C.state || texMemUp(E.t) || !texMemNear(E,250)) continue; E.ph=true; texMemLoad(C); k--; } }
  for(let q=Math.ceil(n/20);q>0;q--){ const E=M.list[M.i=(M.i+1)%n], C=E.C; if(!C.blob) continue;
    if(texMemNear(E,D)){
      if(C.half && !C.img && !C.state && M.open<12 && texMemUp(E.t) && texMemNear(E,TEXMEM_FULL)){ for(const e of C.ents) if(texMemUp(e.t)) e.ph=true; texMemLoad(C); }   // kým sa rozbalí plná, ostáva v grafike polovičná
      else if(texMemUp(E.t)){ if(C.img && C.ents.every(e=>texMemUp(e.t) || !texMemNear(e,D))) texMemDrop(C); }
      else if(!C.img){ if(M.open<12) texMemLoad(C); }   // najviac ~12 rozbalených naraz (presun na iné miesto mapy)
      else if(!up){ up=true; renderer.initTexture(E.t); }   // vopred, kým je objekt ešte v hmle – bez čierneho bliknutia
    }else{ if(C.img && !C.ents.some(e=>texMemNear(e,D))) texMemDrop(C);
      if(texMemUp(E.t) && !texMemNear(E,D+350)){ const m=E.root.matrixWorld.elements;
        if(Math.hypot(m[12]-E.rx,m[14]-E.rz)>5) E.pin=true; else E.t.dispose(); } }
  }
}

/* --- geometria: normály a farby vrcholov stačia po bajtoch (12 → 3 B), na obrazovke je rozdiel pod jeden odtieň --- */
function memCompactGeo(g){
  if(!g || !g.isBufferGeometry || g.userData.small) return; g.userData.small=true;
  for(const k of ['normal','color','aLay']){ const a=g.attributes[k];
    if(!a || !a.isBufferAttribute || a.isInstancedBufferAttribute || !(a.array instanceof Float32Array) || a.usage!==THREE.StaticDrawUsage || a.version>1) continue;
    const s=a.array, n=s.length, sc=k==='normal'? 127 : k==='color'? 255 : 1, d=k==='normal'? new Int8Array(n) : new Uint8Array(n); let ok=true;
    for(let i=0;i<n;i++){ const v=s[i]; if(v>(k==='aLay'? 255 : 1.0001) || v<(k==='normal'? -1.0001 : 0)){ ok=false; break; } d[i]=Math.round(v*sc); }
    if(ok) g.setAttribute(k,new THREE.BufferAttribute(d,a.itemSize,k!=='aLay')); }
}
function memCompact(o){ if(o.traverse) o.traverse(q=>{ if(q.isMesh && q.geometry && !q.geometry.userData.shared && !q.isSkinnedMesh) memCompactGeo(q.geometry); }); }
// dlaždica: po nahratí do grafiky netreba kópiu vrcholov v pamäti (po strate kontextu sa dlaždice stavajú nanovo).
// Obal sa musí vypočítať predtým – kreslenie aj tileFogBox ho neskôr berú z geometrie.
function memGeoOnce(g){
  if(!g || !g.isBufferGeometry || g.userData.once || g.userData.shared || !g.attributes.position) return; g.userData.once=true;
  g.computeBoundingSphere(); g.computeBoundingBox();
  for(const a of [...Object.values(g.attributes), g.index]) if(a && a.isBufferAttribute && !a.isInstancedBufferAttribute && a.usage===THREE.StaticDrawUsage && !a.version) a.onUploadCallback=memArrDrop;
}
function memArrDrop(){ this.array=new this.array.constructor(0); }
function memTile(o){ memCompact(o); o.traverse(q=>{ if(q.isMesh && !q.isSkinnedMesh) memGeoOnce(q.geometry); }); }
// čo fn pridá do scény, sa zmenší až po staticBatchRun (zlučovanie číta pôvodné hodnoty a geometrie môžu byť spoločné)
const MEM_LATE=[];
function memCompactNew(fn){ if(!MEM_SMALL) return fn(); const before=new Set(scene.children); fn(); for(const ch of scene.children) if(!before.has(ch)) MEM_LATE.push(ch); }
function memCompactLate(){ for(const r of MEM_LATE) memCompact(r); MEM_LATE.length=0; }
// textúry modelov áut 2 048 px → 1 024 px (na displeji telefónu to nevidno); dekódovaný obrázok sa hneď pustí
function memShrinkTex(root, max){
  if(!MEM_SMALL) return; const done=new Map();
  root.traverse(o=>{ for(const m of [].concat(o.material||[])) for(const k of TEXMEM_KEYS){ const t=m[k], im=t && t.image; if(!im || typeof ImageBitmap==='undefined' || !(im instanceof ImageBitmap) || im.width<=max && im.height<=max) continue;
    let cv=done.get(im); if(!cv){ const q=max/Math.max(im.width,im.height); cv=document.createElement('canvas'); cv.width=Math.round(im.width*q); cv.height=Math.round(im.height*q);
      const g=cv.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(im,0,0,cv.width,cv.height); done.set(im,cv); }
    t.image=cv; t.needsUpdate=true; } });
  for(const im of done.keys()) im.close();
}
// plátna fasád, ktoré sú už v spoločnom poli (bldArrayMat) a nepoužíva ich žiadna pamätihodnosť
function memFreeBldTex(){
  if(!BLD_ARR || !MEM_SMALL) return; const used=new Set(); scene.traverse(o=>{ for(const m of [].concat(o.material||[])) if(m.map) used.add(m.map); });
  used.add(BLD_TEX[13]);   // kaštiele a ruiny si ju berú až s dlaždicou (buildings.js)
  for(const t of BLD_TEX) if(!used.has(t) && !t._tm && t.image){ t.image.width=t.image.height=1; }
}
/* --- ortofoto polí: jas v plnom, farba v polovičnom rozlíšení (tak je uložené aj v JPEG) – 22 MB namiesto 58 MB plátna --- */
// cez ImageBitmap: rozbalený <img> (58 MB) si prehliadač drží vo vlastnej vyrovnávacej pamäti aj po jeho zahodení
async function memOrthoLoad(url, grade){
  const s=atob(url.slice(url.indexOf(',')+1)), u=new Uint8Array(s.length); for(let i=0;i<u.length;i++) u[i]=s.charCodeAt(i);
  const im=await createImageBitmap(new Blob([u],{ type:url.slice(5,url.indexOf(';')) })); GROUND_ORTHO.img=memOrthoPack(im,grade); GROUND_ORTHO.graded=true; im.close();
}
function memOrthoPack(im, grade){
  const W=im.width, H=im.height, w2=(W+1)>>1, h2=(H+1)>>1, Y=new Uint8Array(W*H), U=new Uint8Array(w2*h2), V=new Uint8Array(w2*h2), S=256;   // po pásoch – nikdy nie je celé plátno v pamäti
  const cv=document.createElement('canvas'); cv.width=W; cv.height=S; const g=cv.getContext('2d',{ willReadFrequently:true });
  for(let y0=0;y0<H;y0+=S){ const h=Math.min(S,H-y0); g.drawImage(im,0,-y0); const d=g.getImageData(0,0,W,h), a=d.data; grade(a);
    for(let y=0;y<h;y++) for(let x=0,o=y*W*4,q=(y0+y)*W;x<W;x++,o+=4){ const r=a[o], gg=a[o+1], b=a[o+2], l=.299*r+.587*gg+.114*b; Y[q+x]=l+.5;
      if(!(x&1) && !((y0+y)&1)){ const o1=x+1<W? o+4 : o, dn=y+1<h? W*4 : 0, e=(a[o]+a[o1]+a[o+dn]+a[o1+dn])/4, f=(a[o+1]+a[o1+1]+a[o+dn+1]+a[o1+dn+1])/4, c=(a[o+2]+a[o1+2]+a[o+dn+2]+a[o1+dn+2])/4, m=.299*e+.587*f+.114*c, p=((y0+y)>>1)*w2+(x>>1);
        U[p]=Math.max(0,Math.min(255,128.5+(c-m)*.564)); V[p]=Math.max(0,Math.min(255,128.5+(e-m)*.713)); } } }
  cv.width=1; return { width:W, height:H, w2, Y, U, V, cv:null };
}
// výrez ortofota na plátno; vráti plátno (spoločné, hneď sa kreslí) – celočíselný roh x0, y0
function memOrthoCrop(O, x0, y0, w, h){
  if(!O.cv || O.cv.width<w || O.cv.height<h){ O.cv=document.createElement('canvas'); O.cv.width=w; O.cv.height=h; O.g=O.cv.getContext('2d',{ willReadFrequently:true }); }
  const d=O.g.createImageData(w,h), a=d.data;
  for(let j=0,o=0;j<h;j++) for(let i=0;i<w;i++,o+=4){ const x=x0+i, y=y0+j, l=O.Y[y*O.width+x], p=(y>>1)*O.w2+(x>>1), u=O.U[p]-128, v=O.V[p]-128;
    a[o]=l+1.402*v; a[o+1]=l-.344*u-.714*v; a[o+2]=l+1.772*u; a[o+3]=255; }
  O.g.putImageData(d,0,0); return O.cv;
}
// satelitný pohľad na mobile: plátno v polovičnom rozlíšení vznikne až pri prvom výstupe nad satAlt()
function memOrthoSat(O){
  const w=O.width>>1, h=O.height>>1, cv=document.createElement('canvas'); cv.width=w; cv.height=h; const g=cv.getContext('2d'), S=512; g.imageSmoothingQuality='high';
  for(let y=0;y<O.height;y+=S) for(let x=0;x<O.width;x+=S){ const cw=Math.min(S,O.width-x), ch=Math.min(S,O.height-y); g.drawImage(memOrthoCrop(O,x,y,cw,ch),0,0,cw,ch,x/2,y/2,cw/2,ch/2); }
  return cv;
}

/* --- poistka: telefón kartu ukončil (málo pamäte) a načítal znova ---
   Kým hra beží v popredí, je v localStorage značka; pri riadnom odchode (pagehide, skrytie karty) sa zmaže. Ak ju nový štart nájde,
   minulý beh neskončil riadne → kvalita o stupeň nižšie, aby sa reštart neopakoval dookola. */
const MEM_RUN='levice3dBeh';
let MEM_CRASH=false;
function memCrashInit(){
  if(!IS_TOUCH) return; const put=v=>{ try{ v? localStorage.setItem(MEM_RUN,v) : localStorage.removeItem(MEM_RUN); }catch(e){} };
  try{ MEM_CRASH=!!localStorage.getItem(MEM_RUN); }catch(e){}
  if(MEM_CRASH){ const i=QUAL_NAMES.findIndex(q=>qualLevels()[q[0]]===qual()); if(i>0){ QUAL.key=QUAL_NAMES[i-1][0]; try{ localStorage.setItem('levice3dKvalita',QUAL.key); }catch(e){} } }
  put('1'); addEventListener('pagehide',()=>put(null)); addEventListener('pageshow',e=>{ if(e.persisted) put('1'); });
  document.addEventListener('visibilitychange',()=>put(document.hidden? null : '1'));   // kartu na pozadí smie systém zavrieť kedykoľvek
}
