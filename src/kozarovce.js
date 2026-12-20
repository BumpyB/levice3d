'use strict';
// ================================================================
//  Námestie v Kozárovciach: vydláždená plocha s parkovacími miestami a kvetináčmi.
//  Pomník (memorials.js) a zástavka (buses.js) sú už v hre; tu pribúda povrch namiesto trávnika.
//  Obrys plochy, parkovacie čiary a kvetináče sú odčítané z ortofota ZBGIS 2023 (výrez 120 m, 1200 px → 10 px na meter).
//  Odhad: výška kvetináčov a stromov, tvar koruny. Stĺpiky a stojany vľavo na ortofote sa nekreslia (nie sú isté).
// ================================================================

// ortofoto: stred výrezu (x,z) v herných metroch a mierka; piksel (600,600) je stred výrezu
const KOZ_VIEW={ x:-5864, z:-11440, s:10 };
const KOZ_PLAZA_PX=[[245,430],[480,190],[555,175],[725,300],[520,775],[380,760],[250,640]];   // obrys vydláždenej plochy (piksle)
const KOZ_STRIPES_PX=[[660,395],[640,432],[620,470],[600,508],[580,546],[560,584]];           // parkovacie čiary (stred)
const KOZ_PLANTERS_PX=[[480,405],[430,430],[490,460],[435,485]];                              // kvetináče so stromami

function kozPt(px,py){ return { x:KOZ_VIEW.x+(px-600)/KOZ_VIEW.s, z:KOZ_VIEW.z+(py-600)/KOZ_VIEW.s }; }

// stromy z DMP a čistina: plocha a kvetináče nesmú mať stromy v dlažbe
function kozClear(){
  for(const q of KOZ_PLAZA_PX){ const p=kozPt(q[0],q[1]); artClear(p.x,p.z,3); }
  for(const q of KOZ_PLANTERS_PX){ const p=kozPt(q[0],q[1]); artClear(p.x,p.z,2.5); }
}

// dlažba: trojuholníky jemne delené, aby kopírovali terén (ako asfalt na kasárenskom plci)
function kozPaveMesh(pts){
  const tri=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]), pos=[], uv=[];
  const put=q=>{ pos.push(q.x,groundH(q.x,q.z)+.06,q.z); uv.push(q.x*.25,q.z*.25); };
  const sub=(a,b,c,d)=>{ if(d===0){ put(a); put(b); put(c); return; }
    const m=(p,q)=>({ x:(p.x+q.x)/2, z:(p.z+q.z)/2 }), ab=m(a,b), bc=m(b,c), ca=m(c,a); sub(a,ab,ca,d-1); sub(ab,b,bc,d-1); sub(ca,bc,c,d-1); sub(ab,bc,ca,d-1); };
  for(const t of tri){ let a=pts[t[0]], b=pts[t[1]], c=pts[t[2]]; if(((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))>0){ const x=b; b=c; c=x; } sub(a,b,c,4); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.computeVertexNormals();
  const pt=artSettTex().clone(); pt.needsUpdate=true; pt.wrapS=pt.wrapT=THREE.RepeatWrapping;
  const mat=new THREE.MeshLambertMaterial({ map:pt, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }); mat.userData.shared=true;
  const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; scene.add(m);
}

// kvetináč: betónová nádoba, kmienok a zelená koruna (odhad)
function kozPlanter(x,z){
  const g=groundH(x,z)+.06, con=vmMat('kozC',0xc3c0b7), trunk=vmMat('kozT',0x5c4632), crown=vmMat('kozK',0x4f7f3c);
  const add=(geo,mat,y)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,g+y,z); m.castShadow=true; m.receiveShadow=true; scene.add(m); };
  add(new THREE.CylinderGeometry(1.2,1.2,.45,16),con,.225);
  add(new THREE.CylinderGeometry(.15,.2,1.5,8),trunk,.45+.75);
  add(new THREE.SphereGeometry(1.3,10,8),crown,.45+1.5+.7);
}

function kozBuild(){
  kozPaveMesh(KOZ_PLAZA_PX.map(q=>{ const p=kozPt(q[0],q[1]); return p; }));
  const white=vmMat('kozW',0xe8e8e2);
  for(const q of KOZ_STRIPES_PX){
    const p=kozPt(q[0],q[1]), dx=1, dz=-.35, L=Math.hypot(dx,dz);   // čiara ide kolmo na cestu, smer z ortofota (odhad)
    const m=new THREE.Mesh(new THREE.BoxGeometry(.15,.03,4),white);
    m.position.set(p.x,groundH(p.x,p.z)+.08,p.z); m.rotation.y=Math.atan2(dx/L,dz/L); m.receiveShadow=true; scene.add(m);
  }
  for(const q of KOZ_PLANTERS_PX){ const p=kozPt(q[0],q[1]); kozPlanter(p.x,p.z); }
}
