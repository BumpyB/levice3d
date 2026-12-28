'use strict';
// Levice 3D – svet po dlaždiciach 400 × 400 m: terén, cesty, budovy a stromy sa stavajú okolo auta
// (časovo rozložené na viac snímok), vzdialené dlaždice sa uvoľnia. Kolízie, graf ciest a ostatné
// dáta (WORLD) sú pre celú mapu naraz; jedinečné stavby (stanica, hrad, mosty…) sa stavajú raz pri štarte.
const TILE_SIZE=400;
const TILES={ list:[], nx:0, nz:0, x0:0, z0:0, cur:null, R_LOAD:1300, R_KEEP:1600, R_FULL:Infinity, frame:0, built:0, sync:false, lodNow:false };   // R_FULL: ďalej len zjednodušené dlaždice (lietadlo)
let TILE_PARENT=null;              // kam pridávajú siete stavebné funkcie (dlaždica, inak scéna)
function sceneAdd(o){ (TILE_PARENT||scene).add(o); if(TILE_PARENT && MEM_SMALL) memTile(o); }

function tileIsCity(t){ return t.x0>=-WORLD_HALF && t.x0+TILE_SIZE<=WORLD_HALF && t.z0>=-WORLD_HALF && t.z0+TILE_SIZE<=WORLD_HALF; }
function tileAt(x,z){
  const T=TILES, i=Math.max(0,Math.min(T.nx-1,Math.floor((x-T.x0)/TILE_SIZE))), j=Math.max(0,Math.min(T.nz-1,Math.floor((z-T.z0)/TILE_SIZE)));
  return T.list[j*T.nx+i];
}
// vzdialenosť bodu od obdĺžnika dlaždice
function tileDist(t,x,z){
  const dx=Math.max(t.x0-x,0,x-t.x0-TILE_SIZE), dz=Math.max(t.z0-z,0,z-t.z0-TILE_SIZE);
  return Math.hypot(dx,dz);
}
// dlaždice, ktoré pretína obdĺžnik [x0,x1]×[z0,z1]
function tilesInRect(x0,x1,z0,z1,fn){
  const T=TILES, i0=Math.max(0,Math.floor((x0-T.x0)/TILE_SIZE)), i1=Math.min(T.nx-1,Math.floor((x1-T.x0)/TILE_SIZE));
  const j0=Math.max(0,Math.floor((z0-T.z0)/TILE_SIZE)), j1=Math.min(T.nz-1,Math.floor((z1-T.z0)/TILE_SIZE));
  for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++) fn(T.list[j*T.nx+i]);
}

// rozdelí obsah mapy do dlaždíc (len zoznamy – nič sa ešte nestavia)
function tilesInit(){
  const W=WORLD, T=TILES;
  T.x0=W.minX; T.z0=W.minZ;
  T.nx=Math.max(1,Math.ceil((W.maxX-W.minX)/TILE_SIZE-1e-6)); T.nz=Math.max(1,Math.ceil((W.maxZ-W.minZ)/TILE_SIZE-1e-6));
  T.list=[];
  for(let j=0;j<T.nz;j++) for(let i=0;i<T.nx;i++)
    T.list.push({ i, j, key:i+','+j, x0:T.x0+i*TILE_SIZE, z0:T.z0+j*TILE_SIZE, blds:[], roads:[], rails:[], trees:null, woods:[], state:0, group:null, gen:null });
  for(const b of W.buildings) if(bldListed(b) && !b.ghost) tileAt(b.cx,b.cz).blds.push(b);
  for(const r of W.roads){ const m=(roadHW(r)||3)+3, bb=bboxOf(r,m); tilesInRect(bb[0],bb[1],bb[2],bb[3],t=>t.roads.push(r)); }
  for(const r of W.rails){ const bb=bboxOf(r,3); tilesInRect(bb[0],bb[1],bb[2],bb[3],t=>t.rails.push(r)); }
  treesSort();   // rozsahy stromov dlaždíc (buildings.js)
  // lesy okolia (v meste sú stromy z lidaru)
  for(const wd of W.woods){ const bb=bboxOf(wd,FOREST_CELL); tilesInRect(bb[0],bb[1],bb[2],bb[3],t=>{ if(!tileIsCity(t)) t.woods.push(wd); }); }
  qualApply();      // dohľad podľa kvality obrazu (quality.js); mobil kratší
}

// stavba dlaždice po krokoch (generátor – každé yield = kúsok práce na jednu snímku)
function* tileJobs(t){
  if(HIST.on){ yield* histTileJobs(t); return; }   // historické misie (history.js)
  yield* buildGroundTile(t); yield;
  if(!t.lite){ yield* buildRoadsTile(t); yield; }   // vzdialená dlaždica má cesty v textúre terénu (groundLiteRoads)
  if(!t.lite) buildWaterTile(t);   // potoky a kanály – pásy vody po teréne (water.js); vzdialená dlaždica ich má v textúre
  buildPowerTile(t, !!t.lite);   // stožiare a vodiče (power.js); zjednodušená dlaždica len vysoké stožiare
  if(t.lite){ yield* buildBuildingsTile(t); if(IS_TOUCH) buildTreesTile(t); if(t.woods.length){ yield; yield* buildForestTile(t); } return; }   // ďaleko: bez lámp a tabúľ, na počítači (z lietadla) aj bez stromov
  buildLampsTile(t);
  buildCitySignsTile(t);
  buildTrafficSignsTile(t);
  yield* buildBuildingsTile(t); yield;
  buildTreesTile(t);
  if(t.woods.length){ yield; yield* buildForestTile(t); }
}
// skupina je v scéne hneď – siete pribúdajú postupne a grafika ich nahráva po jednej (dlaždica sa stavia ďaleko v hmle)
function tileStart(t){ t.group=new THREE.Group(); t.group.name='tile '+t.key; scene.add(t.group); t.gen=tileJobs(t); t.state=1; }
function tileStep(t){
  TILE_PARENT=t.group;
  try{ if(t.gen.next().done){ t.gen=null; t.state=2; TILES.built++; if(t.oldGroup){ tileDisposeGroup(t.oldGroup); t.oldGroup=null; } } }   // stará (zjednodušená) verzia zmizne až keď je nová hotová
  finally{ TILE_PARENT=null; }
}
function tileFinish(t, lite){ if(t.state===2 && (!t.lite || lite)) return; if(t.state===2) tileUnload(t); if(t.state===0){ t.lite=!!lite; tileStart(t); } TILES.sync=true; try{ while(t.state===1) tileStep(t); }finally{ TILES.sync=false; } }
function tileDisposeGroup(g){
  scene.remove(g);
  g.traverse(o=>{
    if(o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if(o.isInstancedMesh && o.dispose) o.dispose();
    const ms=o.material? (Array.isArray(o.material)? o.material : [o.material]) : [];
    for(const m of ms) if(!m.userData.shared){ if(m.map) m.map.dispose(); m.dispose(); }
  });
}
function tileUnload(t){
  if(t.oldGroup){ tileDisposeGroup(t.oldGroup); t.oldGroup=null; }
  if(t.state===0) return;
  if(t.gen){ t.gen.return(); t.gen=null; }
  const g=t.group; scene.remove(g);
  g.traverse(o=>{
    if(o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if(o.isInstancedMesh && o.dispose) o.dispose();
    const ms=o.material? (Array.isArray(o.material)? o.material : [o.material]) : [];
    for(const m of ms) if(!m.userData.shared){ if(m.map) m.map.dispose(); m.dispose(); }
  });
  treesTileOff(t);
  t.group=null; t.kerbs=null; t.fogG=null; t.fogB=null; t.ftrees=null; t.canopy=null; t.lod=null; t.lodOn=undefined; t.state=0; if(TILES.cur===t) TILES.cur=null;
}
// hneď postav všetko do vzdialenosti r (štart, presun auta)
function tilesEnsure(x,z,r){
  for(const t of TILES.list) if(tileDist(t,x,z)<r) tileFinish(t);
}
// pri štarte: dlaždice v dohľade od najbližšej, s priebehom na načítavacej lište
async function tilesBoot(x,z,onProgress){
  const need=TILES.list.filter(t=>tileDist(t,x,z)<TILES.R_LOAD).sort((a,b)=>tileDist(a,x,z)-tileDist(b,x,z));
  let t0=performance.now();
  for(let k=0;k<need.length;k++){
    tileFinish(need[k], tileDist(need[k],x,z)>TILES.R_FULL);
    if(performance.now()-t0>60){ onProgress && onProgress(k+1,need.length); await new Promise(r=>requestAnimationFrame(()=>r())); t0=performance.now(); }
  }
}
// každú snímku: dostav najbližšiu chýbajúcu dlaždicu (kúsky práce, kým neminie `budget` ms), vzdialené uvoľni
// drobnosti dlaždice (stromy, lampy) sa ďaleko skryjú – za hmlou ich takmer nevidno a stoja veľa trojuholníkov a volaní kreslenia
// (hlavne v lietadle, kde je postavených ~160 dlaždíc); hranica = koniec hmly + 100 m, najviac 1 150 m od okraja dlaždice
function tilesLod(x,z){
  const c= state==='cine'? camera.position : null;   // filmový záber môže byť ďaleko od auta – vtedy rozhoduje aj kamera
  treesFarLod(c? c.x : x, c? c.z : z);
  const R=Math.min(1150,(scene.fog? scene.fog.far : 950)+100);
  for(const t of TILES.list){ if(!t.lod) continue; const on=tileDist(t,x,z)<R || (c!==null && tileDist(t,c.x,c.z)<R); if(t.lodOn===on) continue; t.lodOn=on; for(const o of t.lod) o.visible=on; }
}
// Celá dlaždica za koncom hmly má farbu oblohy – nekreslí sa. Hmla sa počíta podľa hĺbky pred kamerou (nie podľa vzdialenosti),
// takže na krajoch obrazu je vidieť ďalej; preto sa porovnáva najmenšia hĺbka obalu dlaždice. Volá sa pred vykreslením, po kamere.
const _tfD=new THREE.Vector3();
function tileFogBox(t){   // obal zo sietí (dlhé budovy a vodiče presahujú okraj dlaždice)
  const B=new THREE.Box3(), b=new THREE.Box3(), g=groundH(t.x0+TILE_SIZE/2,t.z0+TILE_SIZE/2);
  B.min.set(t.x0,g-40,t.z0); B.max.set(t.x0+TILE_SIZE,g+60,t.z0+TILE_SIZE);
  t.group.updateMatrixWorld(true);
  t.group.traverse(o=>{ if(!o.geometry || o.isInstancedMesh) return; if(!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); if(!b.isEmpty()) B.union(b.applyMatrix4(o.matrixWorld)); });
  return B;
}
function tilesFogCull(){
  const F=scene.fog && !(typeof SAT!=='undefined' && SAT.on)? fogFarView()+10 : Infinity, c=camera.position; let made=0;
  camera.getWorldDirection(_tfD); const dx=_tfD.x, dy=_tfD.y, dz=_tfD.z;
  for(const t of TILES.list){ const g=t.group; if(!g) continue;
    if(t.state!==2){ g.visible=true; continue; }
    if(t.fogG!==g){ if(made++) continue; t.fogG=g; t.fogB=tileFogBox(t); }   // najviac jeden obal za snímku
    const a=t.fogB.min, b=t.fogB.max;
    g.visible=((dx>0? a.x : b.x)-c.x)*dx+((dy>0? a.y : b.y)-c.y)*dy+((dz>0? a.z : b.z)-c.z)*dz<F; }
}
function updateTiles(x,z,budget){
  const T=TILES;
  if(T.frame%10===0 || T.lodNow){ T.lodNow=false; tilesLod(x,z); }   // lodNow: strih vo filmovej scéne (story.js)
  if(++T.frame%20===0) for(const t of T.list){ const d=tileDist(t,x,z); if(t.state && d>T.R_KEEP) tileUnload(t); else if(t.state===2 && t.lite && d<T.R_FULL-(IS_TOUCH? 60 : 150) && !t.oldGroup){ if(t.ftrees) forestTreesOff(t); treesTileOff(t); t.oldGroup=t.group; t.group=null; t.lod=null; t.lodOn=undefined; t.canopy=null; t.state=0; t.lite=false; } }   // zjednodušenú prestav naplno – stará ostane, kým nie je nová hotová (inak by preblikla)   // zjednodušenú blízko prestav naplno
  const t0=performance.now();
  // lesy: stromy zblízka / plocha korún zďaleka (jedna zmena za snímku)
  if(T.frame%5===0){
    const nearR=IS_TOUCH? 300 : FOREST_R.near, farR=nearR+170;
    for(const t of T.forestOn||[]) if(t.ftrees && (t.state!==2 || tileDist(t,x,z)>farR)){ forestTreesOff(t); break; }
    T.forestOn=(T.forestOn||[]).filter(t=>t.ftrees);
    let best=null, bd=nearR;
    for(const t of T.list){ if(t.state!==2 || t.ftrees || !t.fspots || !t.fspots.length) continue; const d=tileDist(t,x,z); if(d<bd){ bd=d; best=t; } }
    if(best){ forestTreesOn(best); T.forestOn.push(best); }
  }
  const waits=t=>t.fwait && !t.fwait.res && !t.fwait.fail;      // les sa počíta v pracovnom vlákne (forest.js) – zatiaľ sa stavia iná dlaždica
  do{
    if(!T.cur || T.cur.state!==1 || waits(T.cur)){
      let best=null, bd=T.R_LOAD;
      for(const t of T.list){ if(t.state===2 || waits(t)) continue; const d=tileDist(t,x,z); if(d<bd){ bd=d; best=t; } }
      T.cur=best; if(!best) return;
      if(best.state===0){ best.lite=bd>T.R_FULL; tileStart(best); }
    }
    tileStep(T.cur);
  }while(performance.now()-t0<budget);
}
