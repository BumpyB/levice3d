'use strict';
// Levice 3D – rozbíjanie budov (rub*): kanón a strela BVP, rakety Mi-8, bomby; náraz BVP vylomí z budovy kus
/* Budovy dlaždice sú jedna zlúčená sieť. buildBuildingsTile (buildings.js) si zapíše, ktoré vrcholy patria ktorej budove (userData.bld),
   pri zrútení sa jej trojuholníky vystrihnú do vlastnej siete, tá sa prepadne do prachu a na mieste ostane kopa trosiek.
   Tabule, klimatizácie a iné drobnosti sú v pevných sieťach, tie sa hľadajú podľa pôdorysu. Na mobile sa vrcholy po nahratí do grafiky
   zahadzujú, tam sa dlaždica postaví znova bez budovy. Pamätihodnosti (b.rubU) sú tiež v pevných sieťach,
   rubTakeBld ich z nich vystrihne podľa pôdorysu. Nezrútia sa chladiace veže a komíny Mochoviec, priehrada a prístrešky. Výdrž je herný odhad.
   Troskami sa dá prejsť. Online diery a zrútenia dostanú aj ostatní hráči a neskôr pripojení (mp-ruins.js); tvar je zo semienka, preto je u všetkých rovnaký. */
const RUB={ fall:[], dec:[], di:0, mat:null, n:0, g:null, ramT:0 };
const RUB_COL=[0x9a8f84,0xa8a39b,0x8d4f3d,0x7a746c,0xb9b2a6,0x5b4636];
const _rbV=new THREE.Vector3(), _rbC=new THREE.Color(), _rbM=new THREE.Matrix4(), _rbQ=new THREE.Quaternion(), _rbE=new THREE.Euler(), _rbS=new THREE.Vector3(), _rbP=new THREE.Vector3();
// náhoda zo semienka
function rubSeed(n){ RUB.rs=Math.abs(Math.round(n))%2147483646+1; }
function rubRnd(){ RUB.rs=RUB.rs*16807%2147483647; return RUB.rs/2147483647; }
const rubPick=L=>L[rubRnd()*L.length|0];
// v misiách sa nerúca nič, ich scény budovy potrebujú
function rubBusy(){ return STO.on || HIST_ON() || typeof MIS!=='undefined' && MIS.phase==='run'; }
function rubOk(b){ return !!b && !b.ruined && !b.canopy && (b.rubU || !b.station && b.yT!==undefined && bldListed(b)) && !rubBusy(); }
// areál mimo staticBuild (Mochovce, SES): označí, čo stavba pridala do scény, aby sa z toho dalo vystrihovať
function rubMark(fn){ const was=new Set(scene.children); fn(); for(const o of scene.children) if(!was.has(o)) o.userData.stc=true; }
function rubReady(b){ if(b.yT===undefined) b.yT=b.rubT; }
// pamätihodnosti s vlastným modelom (boot, po zlúčení pevných stavieb); rubT = výška strechy, ktorá v b.yT chýba – tam ju nedopĺňame, menila by nárazy lietadiel
function rubInit(){
  for(const b of WORLD.buildings){ if(!b.pts || b.noRender || b.ghost || b.canopy || !(b.custom || b.station || b.ruin || b.rotunda || b.pool || b.vez || b.poli || b.druzba) || /^(heli|l39|jet)-park|^moch-tower|^siklos|^prk-pris|^rw-dam/.test(b.custom||'')) continue;
    b.rubU=true; const g=groundH(b.cx,b.cz); b.rubT=Math.max(b.yT!==undefined? b.yT : g+3,b.chTop||-1e9,b.lid && b.lid.h>2? g+b.lid.h : b.yT!==undefined? -1e9 : g+6); }
  tplInit();
  RUB.anx=WORLD.buildings.filter(q=>q.noRender && q.type==='barrier' && !q.tpl && q.pts && q.rad<8 && q.yT!==undefined && !/^(fuel|vin-net)/.test(q.id));
  for(const b of WORLD.buildings) if(b.rubU && !b.noRender) for(const q of rubAnnex(b)) if(!q.rubU){ q.rubU=true; q.rubT=q.yT; q.rubHp=q.rubMax=15; }      // terasa, prístavba: BVP ju zvalí prvým nárazom
}
function rubHp(b){ const H=Math.max(3,b.yT-groundH(b.cx,b.cz)); return Math.min(600,40+Math.pow(Math.abs(b.area||60)*H,.6)*1.5); }      // rodinný dom okolo 110 (16 rán kanóna, 2 strely), panelák do 600
function rubDist(x, z, pts){ let d=1e9; for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length]; d=Math.min(d,pointSegDist(x,z,a.x,a.z,c.x,c.z)); } return d; }

/* ---------- zásah ---------- */
// volá armsTest: strela hráča skončila v budove
function rubHit(b, dmg, at, d){      // d = smer letu strely
  if(dmg<5 || !rubOk(b)) return; rubReady(b);
  const k=dmg>=20? 1.5 : .8; for(let i=0;i<(dmg>=20? 5 : 2);i++) armsPuff(at.x+(Math.random()-.5)*k,at.y+(Math.random()-.5)*k,at.z+(Math.random()-.5)*k,0x9b9186,.7*k,3.2*k,1.6+Math.random(),.4,.7);
  if(b.rubHp===undefined) b.rubHp=rubHp(b); const h0=b.rubMax||(b.rubMax=b.rubHp); b.rubHp-=dmg;
  if(b.rubHp<=0){ rubCollapse(b); return; } const w=d? rubShotHole(b,dmg,at,d) : 0; if(!w) rubScar(b,at,dmg>=20? 2.6 : 1.1); mprHit(b,w===2? dmg-RUB_BITE_HP : dmg);      // za chodbu si výdrž ostatní uberú sami (mprApply)
  if(!b.rubSay && b.rubHp<h0*.4){ b.rubSay=true; showMsg('Budova sa čoskoro zrúti',1300); }
}
// začiernená diera v omietke na najbližšej stene
function rubScar(b, at, s){
  let bd=1e9, e=null; for(let i=0;i<b.pts.length;i++){ const a=b.pts[i], c=b.pts[(i+1)%b.pts.length], q=segClosest(at.x,at.z,a.x,a.z,c.x,c.z); if(q.d<bd){ bd=q.d; e={ q, a, c }; } } if(!e || bd>1.5 || at.y>b.yT-.3) return;
  const L=Math.hypot(e.c.x-e.a.x,e.c.z-e.a.z)||1; let nx=(e.c.z-e.a.z)/L, nz=-(e.c.x-e.a.x)/L; if(pointInPoly(e.q.x+nx*.3,e.q.z+nz*.3,b.pts)){ nx=-nx; nz=-nz; }
  let D=RUB.dec[RUB.di]; if(!D){ const m=RUB.dm||(RUB.dm=new THREE.MeshBasicMaterial({ map:jetPuffTex(), color:0x14110e, transparent:true, opacity:.9, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-6 })); D=RUB.dec[RUB.di]=new THREE.Mesh(RUB.dg||(RUB.dg=new THREE.PlaneGeometry(1,1)),m); scene.add(D); }
  RUB.di=(RUB.di+1)%50; D.visible=true; D.userData.b=b; D.position.set(e.q.x+nx*.06,at.y,e.q.z+nz*.06); D.rotation.set(0,Math.atan2(nx,nz),Math.random()*6); D.scale.set(s*(.8+Math.random()*.5),s,1);
}

/* ---------- zrútenie ---------- */
// far: 0 zbúral som ju ja, 1 iný hráč práve teraz, 2 zbúraná skôr – len výsledok, bez pádu a zvuku
function rubCollapse(b, far){
  rubReady(b); let H=Math.max(3,b.yT-groundH(b.cx,b.cz)); const g=groundH(b.cx,b.cz), r=Math.sqrt(Math.abs(b.area||60)), G=new THREE.Group(); G.position.set(b.cx,g,b.cz);
  b.ruined=b.noRender=b.ghost=true; RUB.n++;                                  // ghost a noRender: nenaráža sa do nej a nezastaví strelu
  let again=null; for(const t of TILES.list){ if(!t.group || !t.blds || !t.blds.includes(b)) continue; if(t.state===1) again=t;
    t.group.traverse(o=>{ const R=o.isMesh && o.userData.bld && o.userData.bld.get(b); if(!R) return; if(!o.geometry.attributes.position.array.length){ again=t; return; } const I=[]; for(const [s,e] of R) for(let i=s;i<e;i++) I.push(i); rubCut(o,I,G); rubFlatten(o,I); }); if(MEM_SMALL) again=t; }
  if(b.rubM){ for(const k in b.rubM){ const M=b.rubM[k]; if(k==='in') continue; M.updateMatrixWorld(true); rubCut(M,[...Array(M.geometry.attributes.position.count).keys()],G); } rubCutDrop(b); }
  if(b.rubU){ rubTakeBld(b,G); for(const q of rubAnnex(b)){ q.ghost=true; } const X=new THREE.Box3(); for(const m of G.children){ m.geometry.computeBoundingBox(); X.union(m.geometry.boundingBox); } if(!X.isEmpty()) H=Math.max(H,X.max.y); }
  rubDetails(b,g,G); if(again) rubTileAgain(again);
  if(far===2) for(const m of G.children) m.geometry.dispose(); else{ scene.add(G); RUB.fall.push({ G, b, H, r, t:0, T:1.2+Math.sqrt(H)*.35, rx:(Math.random()-.5)*.16, rz:(Math.random()-.5)*.16, em:0 }); }
  for(const D of RUB.dec) if(D && D.userData.b===b) D.visible=false;
  rubSeed(b.cx*100+b.cz*7919); rubHeap(b,g,H); if(far===2) return;
  const d=Math.hypot(b.cx-camera.position.x,b.cz-camera.position.z); jetSfx('boom',Math.max(.15,1-d/500)); thud(Math.max(.2,1-d/200),'heavy'); look.shake=Math.max(look.shake||0,Math.max(0,1-d/130)); footPanic(b.cx,b.cz,70); if(far) return; mprOwn(1,b);
  for(const Q of footHumans()) if(Math.hypot(Q.x-b.cx,Q.z-b.cz)<b.rad+8 && (pointInPoly(Q.x,Q.z,b.pts) || rubDist(Q.x,Q.z,b.pts)<4)){ const l=Math.hypot(Q.x-b.cx,Q.z-b.cz)||1; footHitHuman(Q,_rbV.set((Q.x-b.cx)/l,0,(Q.z-b.cz)/l),2); }
  showMsg('Budova zrútená',1500); wantCrime(5,'zbúranie domu','Zbúral si dom');
}
// vystrihne vrcholy I (po trojiciach) zo siete o do novej siete v G; v pôvodnej z nich ostanú body bez plochy
function rubCut(o, I, G){
  if(!I.length) return; const A=o.geometry.attributes, geo=new THREE.BufferGeometry();
  for(const k in A){ const a=A[k], s=a.itemSize, out=new a.array.constructor(I.length*s); for(let j=0;j<I.length;j++) for(let c=0;c<s;c++) out[j*s+c]=a.array[I[j]*s+c];
    if(k==='position') for(let j=0;j<I.length;j++){ _rbV.set(out[j*3],out[j*3+1],out[j*3+2]).applyMatrix4(o.matrixWorld); out[j*3]=_rbV.x-G.position.x; out[j*3+1]=_rbV.y-G.position.y; out[j*3+2]=_rbV.z-G.position.z; }
    geo.setAttribute(k,new THREE.BufferAttribute(out,s,a.normalized)); }
  if(geo.attributes.normal){ const n=geo.attributes.normal, M=new THREE.Matrix3().getNormalMatrix(o.matrixWorld), k=n.array instanceof Float32Array? 1 : 127; for(let j=0;j<I.length;j++){ _rbV.set(n.getX(j),n.getY(j),n.getZ(j)).applyMatrix3(M).normalize().multiplyScalar(k); n.setXYZ(j,_rbV.x,_rbV.y,_rbV.z); } }
  let mat=o.material; if(Array.isArray(mat)){ for(let j=0;j<I.length;){ const q=o.geometry.groups.find(q=>I[j]>=q.start && I[j]<q.start+q.count), m=q? q.materialIndex : 0; let n=j; while(n<I.length && (!q || I[n]>=q.start && I[n]<q.start+q.count)) n++; geo.addGroup(j,n-j,m); j=n; } }
  const m=new THREE.Mesh(geo,mat); if(o.customDepthMaterial) m.customDepthMaterial=o.customDepthMaterial; m.castShadow=o.castShadow; m.receiveShadow=o.receiveShadow; G.add(m);
}
function rubFlatten(o, I){ const a=o.geometry.attributes.position; for(let j=0;j<I.length;j+=3) for(let k=0;k<3;k++) a.setXYZ(I[j+k],a.getX(I[j]),a.getY(I[j])-60,a.getZ(I[j])); a.needsUpdate=true; }
// z pevných sietí v obdĺžniku B = [x0,x1,z0,z1] vystrihne do G trojuholníky, ktoré vyberie test(ťažisko x, y, z, najvyšší bod, normála nx, nz)
// grow = o koľko metrov ďalej sa doberú zvyšky plôch, z ktorých už kus patrí do výberu (strecha presahujúca nad susednú prístavbu)
function rubTake(G, B, test, grow, only){      // only: len siete s týmto materiálom
  const E0=grow||0;
  const S=new THREE.Sphere(), A=new THREE.Vector3(), C=new THREE.Vector3(), D=new THREE.Vector3(), cx=(B[0]+B[1])/2, cz=(B[2]+B[3])/2, R=Math.hypot(B[1]-B[0],B[3]-B[2])/2;
  const one=o=>{ if(!o.isMesh || o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position || o.userData.rub || only && o.material!==only || RUB.dec.includes(o)) return; let geo=o.geometry; const p=geo.attributes.position; if(!(p.array instanceof Float32Array) || !p.array.length) return;
    if(!geo.boundingSphere) geo.computeBoundingSphere(); S.copy(geo.boundingSphere).applyMatrix4(o.matrixWorld); if(Math.hypot(S.center.x-cx,S.center.z-cz)>S.radius+R) return;
    const ix=geo.index && geo.index.array, n=ix? ix.length : p.count, I=[], T=[], Q=[], M=o.matrixWorld;
    for(let i=0;i<n;i+=3){ const a=ix? ix[i] : i, c=ix? ix[i+1] : i+1, d=ix? ix[i+2] : i+2; A.fromBufferAttribute(p,a).applyMatrix4(M); if(A.x<B[0]-60 || A.x>B[1]+60 || A.z<B[2]-60 || A.z>B[3]+60) continue;
      C.fromBufferAttribute(p,c).applyMatrix4(M); D.fromBufferAttribute(p,d).applyMatrix4(M); const x=(A.x+C.x+D.x)/3, z=(A.z+C.z+D.z)/3; if(x<B[0]-E0 || x>B[1]+E0 || z<B[2]-E0 || z>B[3]+E0) continue;
      const nx=(C.y-A.y)*(D.z-A.z)-(C.z-A.z)*(D.y-A.y), ny=(C.z-A.z)*(D.x-A.x)-(C.x-A.x)*(D.z-A.z), nz=(C.x-A.x)*(D.y-A.y)-(C.y-A.y)*(D.x-A.x), l=Math.hypot(nx,ny,nz); if(l<1e-9) continue;
      const ok=x>=B[0] && x<=B[1] && z>=B[2] && z<=B[3] && test(x,(A.y+C.y+D.y)/3,z,Math.max(A.y,C.y,D.y),nx/l,nz/l); if(ok){ I.push(a,c,d); T.push(i); }
      if(E0 && Math.max(A.y,C.y,D.y)-groundH(x,z)>.7){ const k=p=>Math.round(p.x*50)+','+Math.round(p.y*50)+','+Math.round(p.z*50), u=k(A), v=k(C), w=k(D), e=(p,q)=>p<q? p+'|'+q : q+'|'+p; Q.push({ i, v:[a,c,d], ok, n:[nx/l,ny/l,nz/l], e:[e(u,v),e(v,w),e(w,u)] }); } }
    if(E0 && I.length){ const M2=new Map(); for(const q of Q) for(const k of q.e){ const L=M2.get(k); if(L) L.push(q); else M2.set(k,[q]); }
      const W=Q.filter(q=>q.ok); while(W.length){ const q=W.pop(); for(const k of q.e) for(const r of M2.get(k)) if(!r.ok && r.n[0]*q.n[0]+r.n[1]*q.n[1]+r.n[2]*q.n[2]>.995){ r.ok=true; I.push(...r.v); T.push(r.i); W.push(r); } } }
    if(!I.length) return; rubCut(o,I,G); if(o.name!=='static batch' && !geo.userData.rubOwn){ geo=o.geometry=geo.clone(); geo.userData={ rubOwn:true }; }      // geometriu môžu zdieľať aj iné kópie modelu
    if(geo.index){ const q=geo.index.array; for(const i of T) q[i+1]=q[i+2]=q[i]; geo.index.needsUpdate=true; } else rubFlatten(o,I); };
  for(const c of STATIC_CELLS){ const X=c.userData.box; if(!X || (X.min.x<B[1] && X.max.x>B[0] && X.min.z<B[3] && X.max.z>B[2])) c.traverse(one); } for(const o of scene.children) if(o.name==='static batch' || o.userData.stc) o.traverse(one);
}
// prístavby s vlastnou prekážkou, ktoré sa budovy dotýkajú (terasa a veža McDonald's…)
function rubAnnex(b){ return RUB.anx.filter(q=>q!==b && !q.ghost && Math.hypot(q.cx-b.cx,q.cz-b.cz)<b.rad+q.rad+1 && q.pts.some(p=>pointInPoly(p.x,p.z,b.pts) || rubDist(p.x,p.z,b.pts)<1.3)); }
// celý model pamätihodnosti; pri spoločnej stene rozhodne, ktorej budovy je – za jej lícom je vnútro majiteľa
function rubTakeBld(b, G){
  const Ps=[b.pts,...rubAnnex(b).map(q=>q.pts)], m=1.6, B=[1e9,-1e9,1e9,-1e9]; for(const P of Ps) for(const p of P){ B[0]=Math.min(B[0],p.x-m); B[1]=Math.max(B[1],p.x+m); B[2]=Math.min(B[2],p.z-m); B[3]=Math.max(B[3],p.z+m); }
  const N=WORLD.buildings.filter(q=>q!==b && !q.noRender && !q.ruined && q.pts && q.cx+q.rad>B[0] && q.cx-q.rad<B[1] && q.cz+q.rad>B[2] && q.cz-q.rad<B[3]);
  rubTake(G,B,(x,y,z,top,nx,nz)=>{ if(top-groundH(x,z)<.7) return false; const px=x-nx*.3, pz=z-nz*.3; if(Ps.some(P=>pointInPoly(px,pz,P))) return true; if(N.some(q=>pointInPoly(px,pz,q.pts))) return false;
    let d=1e9; for(const P of Ps) d=Math.min(d,rubDist(x,z,P)); return d<m && !N.some(q=>rubDist(x,z,q.pts)<d); },30);
}
// drobnosti na budove z pevných sietí: trojuholníky celé v pôdoryse (+1 m) a nad zemou
function rubDetails(b, g, G, hole){      // hole: len to, čo je vo vylomenej diere
  const B=bboxOf(b,1), R=b.rad+2, inP=(x,z)=>x>B[0] && x<B[1] && z>B[2] && z<B[3] && (pointInPoly(x,z,b.pts) || rubDist(x,z,b.pts)<1), y0=g+.7, y1=b.yT+(b.rubU? 60 : 14), S=new THREE.Sphere();
  const one=o=>{ if(!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position || RUB.dec.includes(o) || o.userData.rub) return; const geo=o.geometry;
    if(o.isInstancedMesh && !hole){ let ch=false; for(let i=0;i<o.count;i++){ o.getMatrixAt(i,_rbM); _rbV.setFromMatrixPosition(_rbM).applyMatrix4(o.matrixWorld); if(_rbV.y>y0 && _rbV.y<y1 && inP(_rbV.x,_rbV.z)){ _rbM.scale(_rbS.set(0,0,0)); o.setMatrixAt(i,_rbM); ch=true; } } if(ch) o.instanceMatrix.needsUpdate=true; return; }
    const p=geo.attributes.position; if(hole && o.isInstancedMesh || !(p.array instanceof Float32Array) || !p.array.length || geo.userData.shared) return; if(!geo.boundingSphere) geo.computeBoundingSphere(); S.copy(geo.boundingSphere).applyMatrix4(o.matrixWorld); if(Math.hypot(S.center.x-b.cx,S.center.z-b.cz)>S.radius+R) return;
    const ix=geo.index && geo.index.array, n=ix? ix.length : p.count, I=[], T=[], v=(i)=>{ _rbV.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld); return _rbV.y>y0 && _rbV.y<y1 && (!hole || rubInCell(hole,_rbV.x,_rbV.y,_rbV.z)) && inP(_rbV.x,_rbV.z); };
    for(let i=0;i<n;i+=3){ const a=ix? ix[i] : i, c=ix? ix[i+1] : i+1, d=ix? ix[i+2] : i+2; if(v(a) && v(c) && v(d)){ I.push(a,c,d); T.push(i); } }
    if(!I.length) return; rubCut(o,I,G); if(ix){ for(const i of T) ix[i+1]=ix[i+2]=ix[i]; geo.index.needsUpdate=true; } else rubFlatten(o,I); };
  for(const C of STATIC_CELLS) if(!C.userData.box || (C.userData.box.min.x<B[1] && C.userData.box.max.x>B[0] && C.userData.box.min.z<B[3] && C.userData.box.max.z>B[2])) C.traverse(one);
  for(const o of scene.children) if(o.name==='static batch') one(o);
}
function rubTileAgain(t){      // ako prestavba zjednodušenej dlaždice v updateTiles: stará ostane, kým nie je nová hotová
  if(t.gen){ t.gen.return(); t.gen=null; } if(t.ftrees) forestTreesOff(t); treesTileOff(t); if(t.oldGroup) tileDisposeGroup(t.group); else t.oldGroup=t.group; t.group=null; t.lod=null; t.lodOn=undefined; t.canopy=null; t.state=0; }
// volá loop
function rubStep(dt){
  if(RUB.g) RUB.g.visible=!HIST_ON(); tplStep(dt);
  for(let i=RUB.fall.length-1;i>=0;i--){ const F=RUB.fall[i]; F.t+=dt; const k=Math.min(1,F.t/F.T), q=k*k; F.G.position.y=groundH(F.b.cx,F.b.cz)-(F.H+3)*q; F.G.rotation.set(F.rx*q,0,F.rz*q);
    if((F.em-=dt)<=0){ F.em=.07; for(let n=0;n<2;n++){ const e=F.b.pts[Math.random()*F.b.pts.length|0], c=F.b.pts[(F.b.pts.indexOf(e)+1)%F.b.pts.length], u=Math.random(), s=Math.min(9,2+F.r*.35); armsPuff(e.x+(c.x-e.x)*u,groundH(e.x,e.z)+.6+Math.random()*F.H*.35*(1-k),e.z+(c.z-e.z)*u,n? 0x9d948a : 0xb3aba0,s*.5,s*1.9,2.6+Math.random()*1.6,.9,.8); } }
    if(k>=1){ scene.remove(F.G); for(const m of F.G.children) m.geometry.dispose(); RUB.fall.splice(i,1); } }
}
/* ---------- trosky: základová doska, zvyšky múrov a kusy muriva v jednej sieti ---------- */
// všetko, čo po ruinách ostáva; v historickej mape sa nekreslí
function rubGroup(){ if(!RUB.g){ RUB.g=new THREE.Group(); RUB.g.name='ruiny'; scene.add(RUB.g); } return RUB.g; }
function rubTri(P, C, p, q, r){ P.push(...p,...q,...r); for(let k=0;k<3;k++) C.push(_rbC.r,_rbC.g,_rbC.b); }
function rubBox(P, C, x, y, z, w, h, d, rx, ry, rz){
  _rbM.compose(_rbP.set(x,y,z),_rbQ.setFromEuler(_rbE.set(rx,ry,rz)),_rbS.set(w/2,h/2,d/2)); const V=[]; for(let i=0;i<8;i++){ _rbV.set(i&1? 1 : -1,i&2? 1 : -1,i&4? 1 : -1).applyMatrix4(_rbM); V.push([_rbV.x,_rbV.y,_rbV.z]); }
  for(const [a,q,c,e] of [[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6]]){ rubTri(P,C,V[a],V[q],V[c]); rubTri(P,C,V[a],V[c],V[e]); }
}
function rubHeap(b, g, H){
  const P=[], C=[], pts=b.pts, area=Math.abs(b.area||60), top=Math.min(3.4,.6+H*.13), rnd1=rubRnd;
  const tri=(p,q,r)=>rubTri(P,C,p,q,r), col=(h,k)=>_rbC.setHex(h).multiplyScalar(k||.75+rnd1()*.35);
  const box=(...a)=>rubBox(P,C,...a);
  let g1=-1e9; for(const p of pts) g1=Math.max(g1,groundH(p.x,p.z)); const B=bboxOf(b,0); { const m=g1+1.5; for(let i=1;i<10;i++) for(let j=1;j<10;j++){ const x=B[0]+(B[1]-B[0])*i/10, z=B[2]+(B[3]-B[2])*j/10; if(pointInPoly(x,z,pts)) g1=Math.max(g1,Math.min(m,groundH(x,z))); } } const y=g1+.12; col(0x7d766d,.8);
  for(const f of THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[])){ let [p,q,r]=f.map(i=>pts[i]); if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; } tri([p.x,y,p.z],[q.x,y,q.z],[r.x,y,r.z]); }
  const wall=rubPick(RUB_COL.slice(0,2)); for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.4) continue; const n=Math.max(1,Math.round(L/1.4)), ry=-Math.atan2(c.z-a.z,c.x-a.x);
    for(let k=0;k<n;k++){ const u=(k+.5)/n, x=a.x+(c.x-a.x)*u, z=a.z+(c.z-a.z)*u, gy=groundH(x,z), h=rnd1()<.45? .25 : .4+rnd1()*rnd1()*Math.min(3,H*.35); col(wall); box(x,(gy-.3+y+h)/2,z,L/n+.02,y+h-gy+.3,.32,0,ry,0); } }
  const N=Math.max(24,Math.min(IS_TOUCH? 90 : 220,area*.5|0)+(IS_TOUCH? 0 : Math.min(500,area*.03|0))), big=Math.min(2.6,Math.max(1,Math.sqrt(area)/45)); let m=0;
  for(let k=0;k<N*6 && m<N;k++){ const x=B[0]+rnd1()*(B[1]-B[0]), z=B[2]+rnd1()*(B[3]-B[2]); if(!pointInPoly(x,z,pts)) continue; m++; const e=Math.min(1,rubDist(x,z,pts)/Math.max(2,Math.sqrt(area)*.3)), s=(.5+rnd1()*1.5)*big; col(rubPick(RUB_COL)); box(x,y+rnd1()*top*(.25+.75*e),z,s,(.18+rnd1()*.5)*big,s*(.4+rnd1()*.6),(rnd1()-.5)*1.1,rnd1()*6,(rnd1()-.5)*1.1); }
  for(let k=0;k<N*.2;k++){ const i=rnd1()*pts.length|0, a=pts[i], c=pts[(i+1)%pts.length], u=rnd1(), x=a.x+(c.x-a.x)*u, z=a.z+(c.z-a.z)*u, l=Math.hypot(x-b.cx,z-b.cz)||1, o=.4+rnd1()*2.2, X=x+(x-b.cx)/l*o, Z=z+(z-b.cz)/l*o, s=.25+rnd1()*.6; if(inBuilding(X,Z)) continue; col(rubPick(RUB_COL)); box(X,groundH(X,Z)+s*.2,Z,s,s*.6,s*.8,rnd1(),rnd1()*6,rnd1()); }      // odletené kusy okolo
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); geo.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); geo.computeVertexNormals(); geo.computeBoundingSphere();
  if(!RUB.mat) RUB.mat=new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }); const M=new THREE.Mesh(geo,RUB.mat); M.name='trosky'; M.userData.rub=true; M.castShadow=M.receiveShadow=true; rubGroup().add(M);
}

/* ---------- náraz BVP: vylomený kus ----------
   Prvý náraz vyberie budovu zo siete dlaždice do vlastnej (b.cutout, b.rubM). Diera je konvexný mnohosten z rovín { n, d } (vnútri n·p < d):
   trojuholníky stien sa ním orežú, vnútro diery dostane vlastné steny a podlahu, aby nebolo vidno do prázdnej budovy.
   b.bites sú chodby, ktorými sa dá prejsť; koniec chodby je zase stena, takže ďalší náraz vylomí ďalší kus. */
const RUB_RAM=2, RUB_BITE_HP=18, RUB_HW=2.2, RUB_DEEP=2.6, RUB_TOP=3.4;      // m/s kolmo na stenu, úbytok výdrže, pol šírky, hĺbka a výška diery (m)
function rubInCell(P, x, y, z){ for(const q of P) if(q.n[0]*x+q.n[1]*y+q.n[2]*z>=q.d) return false; return true; }
// je bod v diere? Bez y sa skúša meter nad zemou a len chodby, ktorými sa dá prejsť (inBuilding, inBuildingY); s y aj diery po strelách (l39GunHitAt)
function rubHole(b, x, z, y){ const all=y!==undefined; if(!all) y=groundH(x,z)+1; return b.bites.some(B=>(all || !B.chip) && rubInCell(B.P,x,y,z)); }
// mnohouholník (vrcholy sú polia čísel, prvé tri = poloha) rozdelí rovinou na [vnútri, vonku]
function rubSplit(V, q){
  const I=[], O=[], s=V.map(v=>v[0]*q.n[0]+v[1]*q.n[1]+v[2]*q.n[2]-q.d);
  for(let i=0;i<V.length;i++){ const j=(i+1)%V.length, a=V[i], c=V[j]; (s[i]<0? I : O).push(a); if((s[i]<0)!==(s[j]<0)){ const t=s[i]/(s[i]-s[j]), m=a.map((v,k)=>v+(c[k]-v)*t); I.push(m); O.push(m); } }
  return [I,O];
}
// zasahuje mnohosten aspoň do jedného trojuholníka?
function rubTouch(S, P){ const n=S.n, A=S.v; for(let i=0;i<A.length;i+=n*3){ let far=false; for(const q of P){ let m=0; for(let k=0;k<3;k++){ const o=i+k*n; if(A[o]*q.n[0]+A[o+1]*q.n[1]+A[o+2]*q.n[2]>=q.d) m++; } if(m===3){ far=true; break; } } if(!far) return true; } return false; }
// z trojuholníkov S.v (za sebou, S.n čísel na vrchol) odstráni všetko vnútri mnohostena
function rubClip(S, P){
  const n=S.n, A=S.v; if(!rubTouch(S,P)) return false; const out=[], put=V=>{ for(let k=1;k+1<V.length;k++) for(const v of [V[0],V[k],V[k+1]]) for(let c=0;c<n;c++) out.push(v[c]); };
  for(let i=0;i<A.length;i+=n*3){
    let far=false; for(const q of P){ let m=0; for(let k=0;k<3;k++){ const o=i+k*n; if(A[o]*q.n[0]+A[o+1]*q.n[1]+A[o+2]*q.n[2]>=q.d) m++; } if(m===3){ far=true; break; } }
    if(far){ for(let k=0;k<n*3;k++) out.push(A[i+k]); continue; }
    let V=[A.slice(i,i+n),A.slice(i+n,i+2*n),A.slice(i+2*n,i+3*n)]; for(const q of P){ const [I,O]=rubSplit(V,q); if(O.length>2) put(O); V=I; if(V.length<3) break; } }
  S.v=out; return S.ch=true;
}
function rubCutDrop(b){ for(const k in b.rubM){ const m=b.rubM[k]; if(m){ rubGroup().remove(m); m.geometry.dispose(); } } b.rubM=null; b.rubS=null; }
// pamätihodnosť: vystrihnuté diely s ich vlastnými materiálmi, vrchol = poloha a za ňou ostatné atribúty
function rubTakeUni(b){
  const G=new THREE.Group(); rubTakeBld(b,G); b.cutout=true; b.bites=[]; b.rubM={}; b.rubS={ in:{ n:6, v:[] }, L:[], uni:true };
  for(const m of G.children){ const A=m.geometry.attributes, at=['position',...Object.keys(A).filter(k=>k!=='position')].map(k=>[k,A[k].itemSize,A[k].array instanceof Float32Array || !A[k].normalized? 1 : A[k].array instanceof Int8Array? 127 : 255]), n=at.reduce((s,q)=>s+q[1],0);
    for(const g of Array.isArray(m.material)? m.geometry.groups : [{ start:0, count:A.position.count, materialIndex:-1 }]){ const v=[]; for(let i=g.start;i<g.start+g.count;i++) for(const [k,s,d] of at) for(let c=0;c<s;c++) v.push(A[k].array[i*s+c]/d); b.rubS.L.push({ n, v, at, mat:g.materialIndex<0? m.material : m.material[g.materialIndex], src:m, ch:true }); }
    m.geometry.dispose(); }
}
function rubRemeshUni(b, mk){
  b.rubS.L.forEach((L,i)=>{ if(!L.ch) return; L.ch=false; const geo=new THREE.BufferGeometry(), c=L.v.length/L.n; let o=0; for(const [k,s] of L.at){ const a=new Float32Array(c*s); for(let j=0;j<c;j++) for(let q=0;q<s;q++) a[j*s+q]=L.v[j*L.n+o+q]; geo.setAttribute(k,new THREE.BufferAttribute(a,s)); o+=s; } const m=mk('p'+i,geo,L.mat); m.castShadow=L.src.castShadow; m.receiveShadow=L.src.receiveShadow; });
}
// prvý náraz: budova z dlaždice do vlastných trojuholníkov po vrstvách textúr
function rubTakeOut(b){
  if(b.rubU){ rubTakeUni(b); return; }
  const parts=BLD_TEX.map(()=>({ pos:[], nrm:[], uv:[], col:[] })), lite=BD.lite; BD.lite=false; bldEmit(b,(q,m)=>parts[m]); BD.lite=lite; b.cutout=true; b.bites=[]; b.rubM={};
  b.rubS={ in:{ n:6, v:[] }, L:[] }; parts.forEach((B,m)=>{ const n=B.pos.length/3; if(!n) return; const v=[]; for(let i=0;i<n;i++) v.push(B.pos[i*3],B.pos[i*3+1],B.pos[i*3+2],B.nrm[i*3],B.nrm[i*3+1],B.nrm[i*3+2],B.uv[i*2],B.uv[i*2+1],B.col[i*3],B.col[i*3+1],B.col[i*3+2]); b.rubS.L.push({ n:11, v, m }); });
  for(const t of TILES.list){ if(!t.group || !t.blds || !t.blds.includes(b)) continue; let again=MEM_SMALL || t.state===1;
    t.group.traverse(o=>{ const R=o.isMesh && o.userData.bld && o.userData.bld.get(b); if(!R) return; if(!o.geometry.attributes.position.array.length){ again=true; return; } const I=[]; for(const [s,e] of R) for(let i=s;i<e;i++) I.push(i); rubFlatten(o,I); });
    if(again) rubTileAgain(t); }
}
function rubRemesh(b){
  const S=b.rubS, G=rubGroup(), mk=(k,geo,mat)=>{ const old=b.rubM[k]; if(old){ G.remove(old); old.geometry.dispose(); } const m=b.rubM[k]=new THREE.Mesh(geo,mat); m.userData.rub=true; m.castShadow=m.receiveShadow=true; geo.computeBoundingSphere(); G.add(m); return m; };
  if(S.uni) rubRemeshUni(b,mk); else{
  let n=0; for(const L of S.L) n+=L.v.length/11; const A={ position:new Float32Array(n*3), normal:new Float32Array(n*3), uv:new Float32Array(n*2), color:new Float32Array(n*3) }, Y=BLD_ARR? new Float32Array(n) : null, geo=new THREE.BufferGeometry(); let o=0;
  for(const L of S.L){ const c=L.v.length/11, v=L.v; if(!c) continue; for(let i=0;i<c;i++){ const p=i*11, q=o+i; for(let k=0;k<3;k++){ A.position[q*3+k]=v[p+k]; A.normal[q*3+k]=v[p+3+k]; A.color[q*3+k]=v[p+8+k]; } A.uv[q*2]=v[p+6]; A.uv[q*2+1]=v[p+7]; } if(Y) Y.fill(BD.front.has(L.m)? L.m+.25 : L.m,o,o+c); else geo.addGroup(o,c,L.m); o+=c; }
  for(const k in A) geo.setAttribute(k,new THREE.BufferAttribute(A[k],k==='uv'? 2 : 3)); if(Y) geo.setAttribute('aLay',new THREE.BufferAttribute(Y,1)); const w=mk('wall',geo,BLD_ARR||BLD_MATS); if(Y) w.customDepthMaterial=bdDepthMat(); }
  const v=S.in.v, c=v.length/6, P=new Float32Array(c*3), C=new Float32Array(c*3), g2=new THREE.BufferGeometry(); for(let i=0;i<c;i++) for(let k=0;k<3;k++){ P[i*3+k]=v[i*6+k]; C[i*3+k]=v[i*6+3+k]; } g2.setAttribute('position',new THREE.BufferAttribute(P,3)); g2.setAttribute('color',new THREE.BufferAttribute(C,3)); g2.computeVertexNormals();
  if(!RUB.mat) RUB.mat=new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide }); mk('in',g2,RUB.mat);
}
// pridá do T, C steny diery z rovín P okolo bodu x, y0, z; fl = najnižšia výška
function rubWalls(b, P, x, y0, z, fl, old, T, C){
  // steny diery: plocha každej roviny orezaná ostatnými, po kúskoch len vnútri budovy
  const y=b.yT-.15, col=(h,k)=>_rbC.setHex(h).multiplyScalar(k), keep=(px,py,pz)=>py<y && pointInPoly(px,pz,b.pts) && !old.some(B=>rubInCell(B.P,px,py,pz)), mid=(a,c)=>[(a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2];
  const snap=p=>{ if(pointInPoly(p[0],p[2],b.pts)) return p; let q=null; for(let i=0;i<b.pts.length;i++){ const e=b.pts[i], f=b.pts[(i+1)%b.pts.length], g=segClosest(p[0],p[2],e.x,e.z,f.x,f.z); if(!q || g.d<q.d) q=g; } return [q.x,p[1],q.z]; };      // aby steny diery netrčali z fasády
  const cut=(a,c,d,k)=>{ const m=Math.max(Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2]),Math.hypot(c[0]-d[0],c[1]-d[1],c[2]-d[2]),Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2])); if(m>.75 && k<7){ const p=mid(a,c), q=mid(c,d), s=mid(d,a); cut(a,p,s,k+1); cut(p,c,q,k+1); cut(s,q,d,k+1); cut(p,q,s,k+1); return; }
    if(!keep((a[0]+c[0]+d[0])/3,(a[1]+c[1]+d[1])/3,(a[2]+c[2]+d[2])/3)) return; col(rubRnd()<.25? 0x8d4f3d : 0x8b837a,.5+rubRnd()*.3); rubTri(T,C,snap(a),snap(c),snap(d)); };
  for(let i=1;i<P.length;i++){ const q=P[i], n=new THREE.Vector3(...q.n), u=new THREE.Vector3(Math.abs(n.y)>.9? 1 : 0,Math.abs(n.y)>.9? 0 : 1,0).cross(n).normalize(), w=n.clone().cross(u), c=new THREE.Vector3(x,y0,z); c.addScaledVector(n,q.d-n.dot(c));
    let V=[[-9,-9],[9,-9],[9,9],[-9,9]].map(([e,f])=>[c.x+u.x*e+w.x*f,c.y+u.y*e+w.y*f,c.z+u.z*e+w.z*f]); for(let k=0;k<P.length && V.length>2;k++) if(k!==i) V=rubSplit(V,P[k])[0]; if(V.length>2) V=rubSplit(V,{ n:[0,-1,0], d:-fl })[0]; for(let k=1;k+1<V.length;k++) cut(V[0],V[k],V[k+1],0); }
}
// kus muriva vyrazený strelou: k = 0 kanón, 1 raketa vrtuľníka, 2 riadená strela a raketa lietadla. Neprechádza sa ním, len strely letia ďalej dnu
const RUB_CHIP=[[.8,.75,.95],[1.4,1.3,1.6],[2,1.8,2.4]], RUB_CHIP_MAX=60, RUB_LOG_MAX=600;      // pol šírky, pol výšky, hĺbka; najviac dier na budovu a záznamov v MPR.log (zvyšok ostane na zrútenia)
function rubChip(b, x, y, z, a, k, seed){
  if(!b.cutout) rubTakeOut(b); rubSeed(seed); const S=b.rubS, ux=Math.cos(a), uz=Math.sin(a), [W,H,D]=RUB_CHIP[k], r=q=>(rubRnd()-.5)*q, old=b.bites.slice(), g=groundH(x,z);
  const pl=(e,o,h,t0,o0,h0)=>{ const l=Math.hypot(e,o,h), n=[(ux*e-uz*o)/l,h/l,(uz*e+ux*o)/l]; return { n, d:n[0]*(x+ux*t0-uz*o0)+n[1]*(y+h0)+n[2]*(z+uz*t0+ux*o0) }; };
  const P=[pl(-1,0,0,-1.2,0,0),pl(1,r(.5),r(.5),D,0,0)]; for(let i=0;i<7;i++){ const q=(i+rubRnd()*.6)/7*Math.PI*2, c=Math.cos(q), s=Math.sin(q), m=.85+rubRnd()*.3; P.push(pl(.25+r(.3),c/W,s/H,0,c*W*m,s*H*m)); }      // zúžený hranol so siedmimi nerovnými bokmi
  for(const L of S.L) rubClip(L,P); rubClip(S.in,P); const T=[], C=[]; rubWalls(b,P,x,y,z,g,old,T,C);
  for(let i=0;i<3+k*3;i++){ const t=-.5-rubRnd()*(1.2+k), o=r(W*2.6), X=x+ux*t-uz*o, Z=z+uz*t+ux*o, s=.14+rubRnd()*(.14+k*.14); _rbC.setHex(rubPick(RUB_COL)).multiplyScalar(.75+rubRnd()*.3); if(!pointInPoly(X,Z,b.pts)) rubBox(T,C,X,groundH(X,Z)+s*.25,Z,s,s*.6,s*.8,r(1),r(6),r(1)); }      // odpadnuté kusy pod stenou
  for(let i=0;i<T.length;i+=3) S.in.v.push(T[i],T[i+1],T[i+2],C[i],C[i+1],C[i+2]);
  rubDetails(b,g,new THREE.Group(),P); b.bites.push({ P, x, z, ux, uz, t1:D, chip:true }); rubRemesh(b);
  for(const D of RUB.dec) if(D && D.visible && D.userData.b===b && rubInCell(P,D.position.x,D.position.y,D.position.z)) D.visible=false;
}
// strela hráča: 0 nič, 1 vyrazený kus, 2 chodba, ktorou sa dá prejsť (silná strela pri zemi)
function rubShotHole(b, dmg, at, d){
  if(MPR.log.size>=RUB_LOG_MAX || b.bites && b.bites.length>=RUB_CHIP_MAX) return 0; const k=dmg>=40? 2 : dmg>=15? 1 : 0, c=v=>Math.round(v*100)/100; let q=null, e=null, f=null;
  for(let i=0;i<b.pts.length;i++){ const A=b.pts[i], B=b.pts[(i+1)%b.pts.length], s=segClosest(at.x,at.z,A.x,A.z,B.x,B.z); if(!q || s.d<q.d){ q=s; e=A; f=B; } }
  const l=Math.hypot(f.x-e.x,f.z-e.z)||1; let nx=(f.z-e.z)/l, nz=-(f.x-e.x)/l; if(!pointInPoly(q.x+nx*.3,q.z+nz*.3,b.pts)){ nx=-nx; nz=-nz; }      // dovnútra
  const h=Math.hypot(d.x,d.z), in0=h>.3 && (d.x*nx+d.z*nz)/h>.45, a=Math.round((in0 || q.d>2? Math.atan2(d.z,d.x) : Math.atan2(nz,nx))*1e4)/1e4, x=c(at.x), y=c(at.y), z=c(at.z), seed=1+Math.floor(Math.random()*1e6);      // šikmý zásah vylomí stenu kolmo
  if(k===2 && y-groundH(x,z)<2.4){ rubBite(b,x,z,Math.cos(a),Math.sin(a),.3,seed); mprOwn(0,b,x,z,a,seed,.3); rubDust(x,z); return 2; }
  rubChip(b,x,y,z,a,k,seed); mprOwn(3,b,x,z,a,seed,k,y); return 1;
}
// diera od bodu x,z v smere ux,uz; seed = semienko tvaru
function rubBite(b, x, z, ux, uz, R, seed){
  if(!b.cutout) rubTakeOut(b); rubSeed(seed); const S=b.rubS, r=k=>(rubRnd()-.5)*k, y0=groundH(x,z), old=b.bites.slice(); let t1=R+RUB_DEEP; const at=t=>pointInPoly(x+ux*t,z+uz*t,b.pts); if(!at(t1+.6) && !at(t1+1.6)) t1+=R+1.5;      // na druhej strane von
  const pl=(a,o,h,t0,o0,h0)=>{ const l=Math.hypot(a,o,h), n=[(ux*a-uz*o)/l,h/l,(uz*a+ux*o)/l]; return { n, d:n[0]*(x+ux*t0-uz*o0)+n[1]*(y0+h0)+n[2]*(z+uz*t0+ux*o0) }; };      // rovina v súradniciach diery: dopredu, bokom, hore
  const W=RUB_HW, H=RUB_TOP, P=[pl(-1,0,0,-3,0,0),pl(1,r(.2),r(.3),t1,0,1.5),pl(r(.1),1,r(.16),0,W,1.2),pl(r(.1),-1,r(.16),0,-W,1.2),pl(r(.2),r(.3),1,t1/2,0,H),pl(0,1,1.1+r(.5),0,W,H-.9),pl(0,-1,1.1+r(.5),0,-W,H-.9)];
  for(const L of S.L) rubClip(L,P); rubClip(S.in,P);
  const T=[], C=[], col=(h,k)=>_rbC.setHex(h).multiplyScalar(k); rubWalls(b,P,x,y0,z,y0-.6,old,T,C);
  for(let t=-3;t<t1;t+=.6) for(let o=-W;o<W;o+=.55){ const c=(a,e)=>{ const X=x+ux*a-uz*e, Z=z+uz*a+ux*e; return [X,groundH(X,Z)+.07,Z]; }, m=c(t+.3,o+.27); if(!pointInPoly(m[0],m[2],b.pts) || old.some(B=>rubInCell(B.P,m[0],m[1]+.5,m[2]))) continue; col(0x7d766d,.7+rubRnd()*.25); const q=[c(t,o),c(t+.6,o),c(t+.6,o+.55),c(t,o+.55)]; rubTri(T,C,q[0],q[2],q[1]); rubTri(T,C,q[0],q[3],q[2]); }
  for(let k=0;k<18;k++){ const e=k%2? 1 : -1, t=-2+rubRnd()*(t1+1.5), o=e*(W-.1-rubRnd()*rubRnd()*1.6), X=x+ux*t-uz*o, Z=z+uz*t+ux*o, s=.25+rubRnd()*.6; col(rubPick(RUB_COL),.75+rubRnd()*.3); rubBox(T,C,X,groundH(X,Z)+s*.22,Z,s,s*.55,s*.8,r(1),r(6),r(1)); }      // kusy muriva popri stenách
  for(let i=0;i<T.length;i+=3) S.in.v.push(T[i],T[i+1],T[i+2],C[i],C[i+1],C[i+2]);
  rubDetails(b,y0-1,new THREE.Group(),P); b.bites.push({ P, x, z, ux, uz, t1 }); rubRemesh(b);
  for(const D of RUB.dec) if(D && D.visible && D.userData.b===b && rubInCell(P,D.position.x,D.position.y,D.position.z)) D.visible=false;
}
// kruh vozidla (stred car.x,z) v budove s dierami; true = vyriešené, physBldCollide už nič nerobí
function rubTunnel(b, R){
  let be=1e9, N=null; for(const B of b.bites){ if(B.chip) continue; const dx=car.x-B.x, dz=car.z-B.z, t=dx*B.ux+dz*B.uz, o=-dx*B.uz+dz*B.ux, w=Math.max(.15,RUB_HW-R), T=Math.max(-3,Math.min(B.t1-R,t)), O=Math.max(-w,Math.min(w,o)), e=Math.hypot(t-T,o-O); if(e<be){ be=e; N={ x:B.x+B.ux*T-B.uz*O, z:B.z+B.uz*T+B.ux*O }; } }
  if(be<1e-3) return true; if(be>2.5 || !pointInPoly(car.x,car.z,b.pts)) return false;
  const nx=(N.x-car.x)/be, nz=(N.z-car.z)/be, vn=car.vx*nx+car.vz*nz; car.x=N.x; car.z=N.z; if(vn<0 && !rubRam(b,-vn,R)){ const k=physWallK(vn); car.vx-=vn*k*nx; car.vz-=vn*k*nz; } return true;
}
// náraz hráčovho BVP rýchlosťou v (m/s kolmo na stenu); true = vylomil kus a ide ďalej
function rubRam(b, v, R){
  if(carKey!=='bvp' || FOOT.on || JET.on || state!=='drive' || v<RUB_RAM || !rubOk(b)) return false; rubReady(b); const now=performance.now(); if(now-RUB.ramT<110) return true; RUB.ramT=now;
  const sp=Math.hypot(car.vx,car.vz)||1, ux=car.vx/sp, uz=car.vz/sp, x=car.x+ux*R, z=car.z+uz*R, first=!b.cutout; if(b.rubHp===undefined) b.rubHp=b.rubMax=rubHp(b); b.rubHp-=RUB_BITE_HP;
  if(b.rubHp<=0) rubCollapse(b); else{ const c=Math.round(car.x*100)/100, d=Math.round(car.z*100)/100, a=Math.round(Math.atan2(uz,ux)*1e4)/1e4, r=Math.round(R*100)/100, seed=1+Math.floor(Math.random()*1e6); rubBite(b,c,d,Math.cos(a),Math.sin(a),r,seed); mprOwn(0,b,c,d,a,seed,r); wantCrime(first? 4 : .5,'búranie domov','Vrazil si BVP do domu'); if(!b.rubSay && b.rubHp<b.rubMax*.4){ b.rubSay=true; showMsg('Budova sa čoskoro zrúti',1300); } }
  car.vx*=.62; car.vz*=.62; thud(1,'heavy'); look.shake=Math.max(look.shake||0,Math.min(.6,.2+sp*.03)); rubDust(x,z); return true;
}
// prach pri vylomení kusu
function rubDust(x, z){ const g=groundH(x,z);
  for(let i=0;i<9;i++) armsPuff(x+(Math.random()-.5)*3.5,g+.4+Math.random()*2.8,z+(Math.random()-.5)*3.5,i%2? 0x9d948a : 0xb3aba0,1.2,4+Math.random()*2,1.5+Math.random(),.5,.75);
}
