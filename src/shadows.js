'use strict';
// Levice 3D – lacnejšie tiene
// 1) Stromy: dlaždica má stromy v jednom InstancedMesh, takže do tieňovej mapy (±90 m okolo auta) išli všetky stromy celej dlaždice
//    400 × 400 m. Tieň preto vrhajú len pomocné siete TREE_SH s kópiami stromov, ktoré do tieňovej mapy naozaj zasahujú.
// 2) Mobil: tieňová mapa sa kreslí každý druhý snímok. Tieň auta hráča by pri tom poskakoval, preto má namiesto neho
//    mäkkú škvrnu pod autom (CARBLOB), ktorá sa hýbe s autom každý snímok.
const TREE_SH={ grps:new Set(), im:null, CAP:4096, x:1e9, y:0, z:1e9, d:new THREE.Vector3(), t:0, anim:false, dirty:true, n:0, over:0 };
const TREE_SH_STEP=8;    // o koľko metrov sa smie posunúť stred tieňov, kým sa výber stromov prepočíta
const _shD=new THREE.Vector3(), _shR=new THREE.Vector3(), _shU=new THREE.Vector3(), _shC=new THREE.Vector3();

// volá buildTreesTile: skupina so stromami dlaždice (list = [[druh, InstancedMesh]…])
function treeShadowAdd(grp, list){ grp.userData.treeSh=list; TREE_SH.grps.add(grp); TREE_SH.dirty=true; }
function treeShadowInit(){
  const T=TREE_SH, mat=new THREE.MeshBasicMaterial(); T.im={};
  for(const k of ['crown','cone','bush','poplar']){
    const m=T.im[k]=new THREE.InstancedMesh(TREE_KIT.shadow[k],mat,T.CAP); m.name='tiene stromov'; m.count=0; m.castShadow=true; m.frustumCulled=false;
    // len do tieňovej mapy: tá onBeforeRender nevolá, pri kreslení na obrazovku je počet kópií 0
    m.onBeforeRender=()=>{ m.userData.n=m.count; m.count=0; }; m.onAfterRender=()=>{ m.count=m.userData.n; };
    scene.add(m); }
}
function treeShadowUpdate(){
  const T=TREE_SH; if(!TREE_KIT) return; if(!T.im) treeShadowInit();
  const c=sun.target.position, now=performance.now(), anim=KNOCK.anim.length>0;
  _shD.subVectors(sun.position,c).normalize();
  const moved=Math.abs(c.x-T.x)>TREE_SH_STEP || Math.abs(c.z-T.z)>TREE_SH_STEP || Math.abs(c.y-T.y)>TREE_SH_STEP || _shD.dot(T.d)<.99995;
  if(!moved && !T.dirty && !anim && !T.anim && now-T.t<2000) return;   // padajúci strom (knock.js) každý raz, aj raz po dopade
  T.x=c.x; T.y=c.y; T.z=c.z; T.d.copy(_shD); T.t=now; T.anim=anim; T.dirty=false; T.n=0;
  _shR.set(0,1,0).cross(_shD).normalize(); _shU.crossVectors(_shD,_shR);   // osi tieňovej mapy
  const R=sun.shadow.camera.right+TREE_SH_STEP*1.5, rx=_shR.x, rz=_shR.z, ux=_shU.x, uy=_shU.y, uz=_shU.z, dx=_shD.x, dy=_shD.y, dz=_shD.z, N={};
  const hi=sun.position.distanceTo(c)-sun.shadow.camera.near, lo=hi-sun.shadow.camera.far;   // hĺbka tieňovej kamery (od slnka)
  for(const k in T.im) N[k]=0;
  for(const g of T.grps){
    if(!g.parent || !g.parent.parent){ T.grps.delete(g); continue; }        // dlaždica alebo les už uvoľnené
    const gx=g.position.x-c.x, gy=g.position.y-c.y, gz=g.position.z-c.z;
    for(const [k,im] of g.userData.treeSh){
      const bs=im.userData.cullBS; if(!bs) continue;
      _shC.set(bs.center.x+gx,bs.center.y+gy,bs.center.z+gz); if(Math.abs(_shC.dot(_shR))>R+bs.radius || Math.abs(_shC.dot(_shU))>R+bs.radius) continue;
      const a=im.instanceMatrix.array, o=T.im[k].instanceMatrix.array, gr=im.geometry.boundingSphere.radius+im.geometry.boundingSphere.center.length(); let n=N[k];
      for(let i=0,e=im.count*16;i<e;i+=16){
        const x=a[i+12]+gx, y=a[i+13]+gy, z=a[i+14]+gz, r=R+gr*Math.max(Math.abs(a[i+5]),Math.hypot(a[i],a[i+1],a[i+2]));
        const p=x*rx+z*rz, q=x*ux+y*uy+z*uz; if(p>r || p<-r || q>r || q<-r) continue;
        const w=x*dx+y*dy+z*dz, e2=r-R+TREE_SH_STEP; if(w>hi+e2 || w<lo-e2) continue;
        if(n>=T.CAP){ T.over++; break; }
        const j=n++*16; for(let m=0;m<16;m++) o[j+m]=a[i+m];
        o[j+12]=a[i+12]+g.position.x; o[j+13]=a[i+13]+g.position.y; o[j+14]=a[i+14]+g.position.z; }
      N[k]=n; } }
  for(const k in T.im){ const m=T.im[k], n=N[k]; m.count=n; m.visible=n>0; T.n+=n; if(n){ m.instanceMatrix.updateRange.count=n*16; m.instanceMatrix.needsUpdate=true; } }
}

// tvar stromov podľa vzdialenosti dlaždice: 0 blízko (near – hrčovité koruny), 1 bežný, 2 jednoduchý; s rezervou proti preblikávaniu
function treesFarLod(x,z){
  const D=qual().tree, D0=Math.min(90,D*.3); for(const g of TREE_SH.grps){ if(!g.parent) continue;
    const d=Math.hypot(Math.max(0,Math.abs(g.position.x-x)-TILE_SIZE/2),Math.max(0,Math.abs(g.position.z-z)-TILE_SIZE/2)), was=g.userData.lodT===undefined? 1 : g.userData.lodT;
    const lv= d>D-(was===2? 40 : 0)? 2 : d<D0+(was===0? 30 : 0)? 0 : 1;
    if(lv===was) continue; g.userData.lodT=lv; const K= lv===2? TREE_KIT.low : lv===0? TREE_KIT.near : TREE_KIT;
    for(const [k,im] of g.userData.treeSh) im.geometry=K[k]; }
}

/* --- mobil: škvrna pod autom hráča --- */
const CARBLOB={ o:null, grp:null, off:new Map() };   // off: vozidlo → siete, ktorým sa vypol tieň
function carBlobOff(){ const B=CARBLOB; if(B.o) B.o.visible=false; if(B.grp){ for(const L of B.off.values()) for(const o of L) o.castShadow=true; B.off.clear(); B.grp=null; } }
function carBlobInit(){
  const cv=document.createElement('canvas'); cv.width=64; cv.height=128; const g=cv.getContext('2d');
  g.filter='blur(7px)'; g.fillStyle='#000'; g.fillRect(13,13,38,102);
  const m=new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(cv), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-8 });
  const o=CARBLOB.o=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),m); o.name='tieň auta'; o.renderOrder=1; o.rotation.order='YXZ'; scene.add(o);
}
function carBlobUpdate(){
  const B=CARBLOB; if(!B.o) carBlobInit();
  if(!carGroup || !carGroup.visible){ B.o.visible=false; return; }
  if(B.grp!==carGroup){ B.grp=carGroup; if(!B.off.has(carGroup)){ const L=[]; carGroup.traverse(o=>{ if(o.isMesh && o.castShadow){ o.castShadow=false; L.push(o); } }); B.off.set(carGroup,L); } }   // nové vozidlo: do tieňovej mapy nejde
  const p=carGroup.position, y=surfaceH(p.x,p.z,p.y+1).h+ROAD_Y+(KERBW.y[0]+KERBW.y[1]+KERBW.y[2]+KERBW.y[3])/4, up=Math.max(0,p.y-y), el=Math.max(.35,_shD.y), k=.45/el;
  B.o.position.set(p.x-_shD.x*k, y+.05, p.z-_shD.z*k);        // posunutá od slnka
  B.o.rotation.set(up>.3? 0 : carGroup.rotation.x, carGroup.rotation.y, up>.3? 0 : carGroup.rotation.z);
  B.o.scale.set((CAR_HW*2+.5)*64/40, 1, (CAR_HL*2+.5)*128/104);
  B.o.material.opacity=(.2+.35*DN.L)*Math.max(0,1-up/4); B.o.visible=true;
}

/* --- pred vykreslením scény (loop v main.js, devLoop v dev.js) --- */
const SHSTEP={ n:0, x:1e9, z:1e9, cleared:false };
const _shCol=new THREE.Color();
function shadowStep(){
  const M=renderer.shadowMap, S=SHSTEP, mode=qual().shadow;
  if(mode===2){ M.autoUpdate=true; if(CARBLOB.grp) carBlobOff(); }
  else {
    const c=sun.target.position, far=Math.hypot(c.x-S.x,c.z-S.z)>6;          // presun auta alebo otočenie kamery: hneď
    M.autoUpdate=false; _shD.subVectors(sun.position,c).normalize(); carBlobUpdate();
    if(mode===0){ const T=sun.shadow.map;                                     // bez tieňov: mapa sa raz vymaže na „všade svetlo“ (biela = najväčšia hĺbka)
      if(!T) M.needsUpdate=true;
      else if(!S.cleared){ const a=renderer.getClearAlpha(), t=renderer.getRenderTarget(); renderer.getClearColor(_shCol); renderer.setClearColor(0xffffff,1); renderer.setRenderTarget(T); renderer.clear(); renderer.setRenderTarget(t); renderer.setClearColor(_shCol,a); S.cleared=true; }
      return; }
    if(!far && (++S.n&1)) return;
    S.x=c.x; S.z=c.z; M.needsUpdate=true; }
  treeShadowUpdate();
}
