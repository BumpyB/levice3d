'use strict';
// ================================================================
//  Fontána so súsoším anjelov v Kozárovciach (OSM node 2971728152: amenity=fountain,
//  name=„Súsošie štyroch archanjelov“). Polohu a priemer obruča odmerali z ortofota ZBGIS 2023.
//  Tvar podľa fotiek od používateľa: tmavý kamenný obklad, svetlá dlažba na okraji, vodná hladina,
//  štyri biele anjeli s krídlami a ženská postava v strede na podstavcoch.
//  Odhad: výšky (obruč, podstavce, postavy), tvar tváre a rúcha, hĺbka vody, rozmiestnenie
//  (fotky ukazujú pohľad spredu, zadná časť s terasami a schodmi sa nemodeluje – nie je v podkladoch).
//  Nápis na mosadznej tabuľke pred fontánou sa nekreslí.
// ================================================================

const FNT_KOZAR={ lat:48.3182021, lon:18.5190345 };
const FNT_R_OUT=7.5, FNT_R_IN=6.0, FNT_RIM_H=.75, FNT_WATER_H=.45, FNT_FLOOR_H=.05;   // polomery obruča a vody, výšky (odhad)
const FNT_PED_H=.6;                                                                    // výška podstavca nad dnom (odhad)
const FNT={ built:false, x:0, z:0 };

// anjel s krídlami, ruka s trúbou – predok +z; stojí na podstavci, celá postava sa škáluje
function fntAngel(parent,marble,stone,x,z,ry,sc){
  const F=new THREE.Group(); F.position.set(x,FNT_FLOOR_H,z); F.rotation.y=ry; F.scale.set(sc,sc,sc); parent.add(F);
  const add=(geo,mat,px,py,pz,rx,rz)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(px,py,pz); if(rx) m.rotation.x=rx; if(rz) m.rotation.z=rz; m.castShadow=true; m.receiveShadow=true; F.add(m); return m; };
  add(new THREE.BoxGeometry(1.0,FNT_PED_H,1.0),stone,0,FNT_PED_H/2-FNT_FLOOR_H,0);       // podstavec z tmavého kameňa
  const b=FNT_PED_H-FNT_FLOOR_H;
  add(new THREE.CylinderGeometry(.2,.33,1.35,14),marble,0,b+.675,0);                    // rúcho
  add(new THREE.SphereGeometry(.16,12,10),marble,0,b+1.35+.16,0);                        // hlava
  for(const s of [-1,1]) add(new THREE.BoxGeometry(.05,.95,.5),marble,s*.25,b+1.25,-.28,0,-s*.4);   // krídla dozadu a von (odhad)
  add(new THREE.BoxGeometry(.07,.55,.07),marble,.3,b+1.45,.12,0,-.5);                   // ruka s trúbou/ predmetom (odhad)
}

// ženská postava v strede: dlhé rúcho, závoj a koruna nad hlavou, bez krídel (odhad)
function fntCentral(parent,marble,stone,x,z,sc){
  const F=new THREE.Group(); F.position.set(x,FNT_FLOOR_H,z); F.scale.set(sc,sc,sc); parent.add(F);
  const add=(geo,mat,px,py,pz)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(px,py,pz); m.castShadow=true; m.receiveShadow=true; F.add(m); return m; };
  add(new THREE.BoxGeometry(1.0,FNT_PED_H,1.0),stone,0,FNT_PED_H/2-FNT_FLOOR_H,0);
  const b=FNT_PED_H-FNT_FLOOR_H;
  add(new THREE.CylinderGeometry(.22,.42,1.9,14),marble,0,b+.95,0);
  add(new THREE.SphereGeometry(.17,12,10),marble,0,b+1.9+.17,0);
  add(new THREE.CylinderGeometry(.25,.25,.06,14),marble,0,b+1.95+.17,0);                 // koruna (odhad)
  add(new THREE.BoxGeometry(.08,.08,.7),marble,0,b+1.55,.35);                            // ruky vpredu
}

// celá fontána: obruč, dlažba, voda a päť postáv (štyri anjeli a stredná postava)
function fntBuild(){
  const c=project(FNT_KOZAR.lat,FNT_KOZAR.lon);
  const P=artPlace(c,{ x:0, z:1 }), G=P.G;
  FNT.x=c.x; FNT.z=c.z; FNT.built=true;
  const wallT=artRockTex(53,'#55605c',['#434d4a','#6d7874','#39423f','#7f8a86'],1.2);
  const wall=new THREE.MeshLambertMaterial({ map:wallT }); wall.userData.shared=true;
  const wallD=new THREE.MeshLambertMaterial({ map:wallT, side:THREE.DoubleSide }); wallD.userData.shared=true;
  const pave=vmMat('fntP',0xe6dfcd), water=new THREE.MeshLambertMaterial({ color:0x8fd6d2, transparent:true, opacity:.82 }); water.userData.shared=true; zimPatch(water,'R');   // v zime ju zakryje sneh
  const marble=vmMat('fntM',0xf1efe8), stone=vmMat('fntD',0x4a524f);
  const add=(geo,mat,x,y,z,rx)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); if(rx) m.rotation.x=rx; m.castShadow=true; m.receiveShadow=true; G.add(m); return m; };
  add(new THREE.CylinderGeometry(FNT_R_OUT,FNT_R_OUT,FNT_RIM_H,64,1,true),wall,0,FNT_RIM_H/2,0);              // vonkajší obklad
  add(new THREE.RingGeometry(FNT_R_IN,FNT_R_OUT,64),pave,0,FNT_RIM_H+.01,0,-Math.PI/2);                       // svetlá dlažba na okraji
  add(new THREE.CylinderGeometry(FNT_R_IN,FNT_R_IN,FNT_WATER_H-FNT_FLOOR_H,64,1,true),wallD,0,(FNT_WATER_H+FNT_FLOOR_H)/2,0);   // vnútorná stena nad vodou
  add(new THREE.CircleGeometry(FNT_R_IN,64),water,0,FNT_WATER_H,0,-Math.PI/2);                            // hladina
  // štyri anjeli na okraji, stredná postava v zadnej časti (rozmiestnenie podľa fotiek, odhad)
  const angels=[[-3.9,2.2,0],[3.9,2.2,0],[-3.6,-1.9,0],[3.6,-1.9,0]];
  for(const [x,z] of angels) fntAngel(G,marble,stone,x,z,Math.atan2(-x,-z),1.15);
  fntCentral(G,marble,stone,0,-3.2,1.1);
}

// stromy a les nesmú stáť v obruči ani pri ňom
function fntClear(){
  const c=project(FNT_KOZAR.lat,FNT_KOZAR.lon);
  artClear(c.x,c.z,FNT_R_OUT+2);
}

// fyzika: obruč je pre auto pevná kruhová prekážka (strom s polomerom obruča)
function fntCollide(R){
  if(!FNT.built) return;
  const nx0=car.x-FNT.x, nz0=car.z-FNT.z, d=Math.hypot(nx0,nz0), Rt=FNT_R_OUT+R;
  if(d<Rt && d>1e-6){
    const nx=nx0/d, nz=nz0/d; car.x=FNT.x+nx*Rt; car.z=FNT.z+nz*Rt;
    const vn=car.vx*nx+car.vz*nz; if(vn<0){ const k=physWallK(vn); car.vx-=vn*k*nx; car.vz-=vn*k*nz; }
  }
}
