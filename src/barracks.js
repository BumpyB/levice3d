'use strict';
// Levice 3D – Duklianske kasárne (Mierová ul., pri Gymnáziu A. Vrábla). Fotky fasád sa nenašli (Commons nič, web mesta opisuje
// iné – zbúrané kasárne na Kasárenskej ul.); podklady: OSM (areál landuse=military „Duklianske kasárne“, ploty, brány,
// asfaltový nástupný plac, vystavená technika historic=tank/cannon), ortofoto ZBGIS (farby striech, natočenie techniky,
// čiary na placi), dokumenty MO SR (budova č. 1 – ubytovňa tvaru E, 3 NP, valbová strecha z pozinkovanej vlnovky; č. 25 –
// kuchyňa a jedáleň, 3 NP, plochá strecha). Budovy kreslí všeobecný kód, farba strechy z ortofota (b.roofHex).
// Typ vystavených tankov ani diel OSM neuvádza – tanky sú model T-34-85 (monuments.js), delá všeobecný poľný kanón.
const KAS_ROOF={58380312:0x90acb5,58380501:0x627074,58380575:0xc1c5bb,58380688:0x7ea9bb,58380893:0x90968f,58380939:0xbac6c2,58381177:0xc1c6ba,58381227:0x8b9487,58381324:0xb56e65,58381482:0x9cb3b8,58381523:0xa1b9c0,58381705:0xc1c6b9,58381719:0xb6c2c0,58381745:0x86928d,58381780:0xb1cdcf,58381843:0x98b1b4,58381937:0xc1c5bb,58381979:0xbec4bc,58381985:0xbbc7b9,58382130:0xd98a65,58382286:0x667d86,58382331:0xa19990,58382377:0x899b9a,58382552:0x3f5e4f,58382601:0x33494b,58382636:0xc1c5ba,58387800:0xc2c7b9,58387902:0xc1c6ba,58387994:0x876063,58388319:0xc1c6ba,58388385:0xa6b1ad,58388489:0x697b7e,58388645:0xa1d0df,58388658:0x6c8083,58388732:0xc1c6ba,58388745:0x687b81,58388751:0x617479,58388790:0xaca8a2,58388974:0xbac6bc,58389143:0xa6a99e,58396297:0xee4e2c,58396482:0xec673c,58396593:0x6b7c7f,58396634:0x9cb0b0,58396648:0xc1c6ba,58396852:0xb5c5ca,58396892:0xb6c7ca,58396943:0xbdc4bc,58397020:0xc1c6ba,58397304:0x6e7b7e,58397357:0xa4babd,58397462:0x8e595c,58397746:0x9eb8be,58397889:0x92534e,58397947:0xbbc5bd,58398153:0x98a39d,58398198:0xc4c5ba,58398207:0xbfc3ba,58398425:0xb1b9b6,58398454:0xc3c5b4,58398528:0x9ab9be,58398690:0xbbc5c1,58398702:0xbcc4bd,58398755:0x94959b,1375971150:0x78715c};
const KAS_FENCES=[[[48.2174461,18.5943732],[48.2178172,18.5946351],[48.2205045,18.5923923],[48.2205309,18.5922963],[48.2205561,18.5922699],[48.2205739,18.5922554],[48.2206274,18.5922988],[48.2206289,18.5922232],[48.2205993,18.5921845],[48.2192971,18.5888046],[48.2181568,18.5898016],[48.2175994,18.5883913],[48.21674,18.5890228],[48.2163786,18.5904586],[48.2155904,18.5911096],[48.2155722,18.5912457],[48.2158427,18.5918849],[48.2158228,18.5920104],[48.2160458,18.592524],[48.2164756,18.5935351],[48.2166636,18.5934381]],[[48.214242,18.5912907],[48.2142323,18.5912647],[48.2143268,18.5912579],[48.2144437,18.5912714],[48.2145236,18.5913237],[48.2145988,18.591403],[48.214673,18.5915178],[48.2147652,18.591727],[48.2148116,18.5918451],[48.214863,18.5919703],[48.214568,18.5922689],[48.214555,18.5922101]],[[48.2193698,18.6033745],[48.2192911,18.6032378],[48.2193313,18.6031882],[48.2192853,18.6031158],[48.2192468,18.6031567],[48.2190927,18.6028827],[48.219241,18.6027452],[48.2192273,18.6027202],[48.2189612,18.6021036],[48.2190967,18.601952],[48.2195527,18.6015044],[48.2199052,18.6010924],[48.220263,18.6020428],[48.2202149,18.6020859],[48.2201528,18.6021497],[48.2200664,18.6022358]],[[48.2180148,18.5947249],[48.2178414,18.5948668],[48.2176416,18.5950303],[48.2171854,18.5954118],[48.2171578,18.5954884],[48.217418,18.5962782],[48.2175486,18.5961775],[48.2175772,18.5962573],[48.2179648,18.595949],[48.2180881,18.5958509],[48.2179686,18.5955205],[48.2182306,18.5953146],[48.2180148,18.5947249]],[[48.2192002,18.5946504],[48.2193563,18.5950155],[48.2189725,18.595332],[48.2189904,18.5953984],[48.2190054,18.5954475],[48.2190154,18.5954802],[48.2188752,18.5955758]],[[48.2172907,18.5909762],[48.2173921,18.5912418]],[[48.2184729,18.59261],[48.2184299,18.5925212],[48.2184194,18.5924935],[48.2183202,18.5924325],[48.2182644,18.59234],[48.2182407,18.5923584],[48.2182197,18.5923742],[48.2181951,18.5924399],[48.2180325,18.5925753],[48.2178363,18.5920335],[48.2179498,18.5919303],[48.2179057,18.5918071]],[[48.216914,18.5935611],[48.2169557,18.5935731],[48.2169909,18.5936623],[48.2170267,18.5937522],[48.2169967,18.5937765],[48.2170589,18.5939411]],[[48.2131103,18.5876298],[48.2128048,18.5864827],[48.2130246,18.5864601],[48.2133588,18.5864197],[48.2134094,18.5864136],[48.2134424,18.5864113],[48.2135617,18.5864002],[48.2136708,18.5863499],[48.2137011,18.5863633],[48.213736,18.5863828],[48.2137414,18.5865129]],[[48.2170589,18.589818],[48.2172031,18.5901946],[48.2173569,18.5906046],[48.2181652,18.5899086],[48.2176532,18.5886285],[48.2168632,18.5893004],[48.2169226,18.5894548],[48.2170589,18.589818],[48.2171215,18.5897657]],[[48.2180857,18.5916535],[48.2181245,18.5917496],[48.2181464,18.5918123],[48.2181419,18.5918907],[48.2182804,18.5923051]],[[48.218798,18.5914784],[48.2188603,18.5914626]],[[48.2187088,18.5920546],[48.2186497,18.5921078]],[[48.2190585,18.5919502],[48.2189551,18.5919497],[48.2189001,18.5918947],[48.2188662,18.5919224]],[[48.2196205,18.5996729],[48.2189698,18.6005609],[48.2189877,18.6010692],[48.2189797,18.6013938],[48.2191731,18.6017217]],[[48.2169142,18.6003733],[48.2169239,18.600451],[48.2169338,18.6005298],[48.2168496,18.6008242],[48.2163282,18.6009839],[48.2160485,18.6005428],[48.2161577,18.5999737],[48.2167339,18.5997915],[48.2169442,18.6001353],[48.2168892,18.600194]],[[48.2164856,18.5865582],[48.2158911,18.5849162],[48.2154147,18.5853012],[48.2156067,18.586023],[48.2154424,18.5861595]],[[48.2107355,18.5850338],[48.210694,18.5850404],[48.2107685,18.5865109],[48.2122449,18.5863365],[48.2122042,18.585463],[48.2120644,18.582741],[48.211958,18.5827437],[48.2118365,18.582745],[48.2114289,18.5830294],[48.2106238,18.5836101],[48.2106735,18.5846356],[48.2106894,18.5849486],[48.2107958,18.5849384],[48.2107998,18.5850269]]];
const KAS_PARADE=[[48.2174687,18.5917811],[48.2178535,18.592815],[48.2174242,18.5931768],[48.2170304,18.5921523],[48.2174687,18.5917811]];
// brány (OSM barrier=gate) a vystavená technika: [lat, lon, smer] – smer ako car.h (tanky čelom k placu podľa ortofota)
const KAS_GATES=[[48.2169909,18.5936623],[48.2184299,18.5925212],[48.2172031,18.5901946],[48.2169226,18.5894548],[48.2181245,18.5917496]];
const KAS_TANKS=[[48.2173333,18.5933653,2.68],[48.2170098,18.5921127,-.46],[48.2171438,18.5920054,-.46],[48.2172636,18.5918833,-.46]];
const KAS_CANNONS=[[48.216924,18.5921971],[48.2178194,18.5929522],[48.2173681,18.5917774]];
const KAS_PARADE_LINE=[[48.217033,18.592163],[48.217417,18.593175]];   // prerušovaná biela čiara na placi (ortofoto)
function kasMark(){
  for(const b of WORLD.buildings){ const h=KAS_ROOF[b.id]; if(h===undefined) continue;
    const r=(h>>16)&255, g=(h>>8)&255, bl=h&255; if(r+g+bl<3*85) continue;   // tmavé = koruny stromov na ortofote – nechať pôvodnú farbu
    b.roofHex=h; }
}
// poľný kanón: lafeta s dvoma kolesami, štít, hlaveň, roztvorené nohy lafety
function kasCannonModel(){
  const g=new THREE.Group(), olive=new THREE.MeshLambertMaterial({ color:0x4c5a3c }), dark=new THREE.MeshLambertMaterial({ color:0x26291f });
  const add=(geo,m,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); o.rotation.set(rx||0,ry||0,rz||0); o.castShadow=true; g.add(o); return o; };
  for(const s of [-1,1]){ add(new THREE.CylinderGeometry(.55,.55,.22,16),dark,s*.85,.55,0,0,0,Math.PI/2); add(new THREE.CylinderGeometry(.2,.2,.24,10),olive,s*.85,.55,0,0,0,Math.PI/2); }
  add(new THREE.BoxGeometry(1.5,.18,.3),olive,0,.6,0);                                  // náprava
  add(new THREE.BoxGeometry(1.9,1.15,.06),olive,0,1.15,.35,-.12,0,0);                    // štít
  add(new THREE.CylinderGeometry(.08,.11,3.6,12),olive,0,1.1,1.6,Math.PI/2-.08,0,0);     // hlaveň
  add(new THREE.CylinderGeometry(.16,.16,.9,12),olive,0,1.0,.1,Math.PI/2-.08,0,0);       // kolíska
  for(const s of [-1,1]) add(new THREE.BoxGeometry(.14,.14,2.6),olive,s*.55,.32,-1.35,.15,s*.32,0);   // nohy lafety
  return g;
}
function buildBarracks(){
  const P=(la,lo)=>project(la,lo);
  // --- nástupný plac: asfalt (OSM leisure=pitch, surface=asphalt) a biele prerušované čiary ---
  { const pts=KAS_PARADE.slice(0,-1).map(q=>P(q[0],q[1])); let cx=0, cz=0; for(const p of pts){ cx+=p.x; cz+=p.z; } cx/=pts.length; cz/=pts.length;
    const tri=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]), pos=[];
    // jemné delenie trojuholníkov, nech asfalt kopíruje terén
    const sub=(a,b,c,d)=>{ if(d===0){ for(const q of [a,b,c]) pos.push(q.x,groundH(q.x,q.z)+.06,q.z); return; }
      const m=(p,q)=>({ x:(p.x+q.x)/2, z:(p.z+q.z)/2 }), ab=m(a,b), bc=m(b,c), ca=m(c,a); sub(a,ab,ca,d-1); sub(ab,b,bc,d-1); sub(ca,bc,c,d-1); sub(ab,bc,ca,d-1); };
    for(const t of tri){ let a=pts[t[0]], b=pts[t[1]], c=pts[t[2]]; if(((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))>0){ const x=b; b=c; c=x; } sub(a,b,c,4); }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:0x6e7173, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 })); m.receiveShadow=true; scene.add(m);
    const A=P(...KAS_PARADE_LINE[0]), B=P(...KAS_PARADE_LINE[1]), L=Math.hypot(B.x-A.x,B.z-A.z), ux=(B.x-A.x)/L, uz=(B.z-A.z)/L;
    const dm=new THREE.MeshLambertMaterial({ color:0xe8e8e2, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4 }), dg=new THREE.PlaneGeometry(.25,2.4); dg.rotateX(-Math.PI/2);
    for(let s=1.5;s<L;s+=5){ const x=A.x+ux*s, z=A.z+uz*s, d=new THREE.Mesh(dg,dm); d.position.set(x,groundH(x,z)+.08,z); d.rotation.y=Math.atan2(ux,uz); scene.add(d); } }
  // dve BVP na okraji nástupného placu (herné doplnenie) – pešo sa do nich dá nastúpiť (bvp.js)
  { const a=P(48.21752,18.59238), b=P(48.21746,18.59222), h=Math.atan2(P(48.217417,18.593175).z-P(48.217033,18.592163).z,P(48.217417,18.593175).x-P(48.217033,18.592163).x)+Math.PI/2; WORLD.kasPlac=[[a.x,a.z,h],[b.x,b.z,h]]; }
  // --- ploty (OSM barrier=fence): pletivo s ostnatým drôtom, stĺpiky, kolízia; pri bránach otvor ---
  const gates=KAS_GATES.map(g=>P(g[0],g[1])), nearGate=(x,z)=>gates.some(g=>Math.hypot(g.x-x,g.z-z)<3.2);
  const fTex=mochFenceTex(), fMat=new THREE.MeshLambertMaterial({ map:fTex, transparent:true, alphaTest:.08, side:THREE.DoubleSide, depthWrite:false });
  const FK={}, FB=mochMeshBuf(), posts=[], FH=2.4, PIECE=3;
  for(const f of KAS_FENCES){ const pts=f.map(q=>P(q[0],q[1]));
    for(let i=0;i+1<pts.length;i++){ const a=pts[i], c=pts[i+1], dx=c.x-a.x, dz=c.z-a.z, len=Math.hypot(dx,dz); if(len<.1) continue;
      const n=Math.max(1,Math.ceil(len/PIECE)), ux=dx/len, uz=dz/len, nn=[uz,0,-ux];
      for(let k=0;k<n;k++){ const A={ x:a.x+dx*k/n, z:a.z+dz*k/n }, C={ x:a.x+dx*(k+1)/n, z:a.z+dz*(k+1)/n }, mx=(A.x+C.x)/2, mz=(A.z+C.z)/2;
        if(nearGate(mx,mz)) continue;
        const ga=groundH(A.x,A.z), gc=groundH(C.x,C.z), pl=len/n;
        const v=[[A.x,ga-.05,A.z],[C.x,gc-.05,C.z],[C.x,gc+FH,C.z],[A.x,ga+FH,A.z]], U=[[0,0],[pl/2,0],[pl/2,1],[0,1]];
        for(const j of [0,1,2,0,2,3]){ FB.pos.push(...v[j]); FB.uv.push(...U[j]); FB.nrm.push(...nn); FB.col.push(1,1,1); }
        posts.push(A.x,ga,A.z); const kn=knockFence(FK,FB.pos.length/3-6,posts.length/3-1,mx,mz,uz,-ux);      // auto ho prerazí (knock.js)
        const hw=.15, pb={ pts:[{x:A.x+uz*hw,z:A.z-ux*hw},{x:C.x+uz*hw,z:C.z-ux*hw},{x:C.x-uz*hw,z:C.z+ux*hw},{x:A.x-uz*hw,z:A.z+ux*hw}],
          cx:mx, cz:mz, area:pl*.3, levels:0, type:'barrier', noRender:true, id:'kplot'+Math.round(mx)+'_'+Math.round(mz), rad:pl/2+1, knock:kn, knockKind:'fence' };
        WORLD.bldGrid.add(mx,mz,pb); } } }
  if(FB.pos.length){ const m=FK.mesh=mochBufMesh(FB,fMat); m.castShadow=false; m.userData.noBatch=true; scene.add(m); }
  const postM=new THREE.MeshLambertMaterial({ color:0x5d6460 }), pg=new THREE.BoxGeometry(.08,FH+.3,.08); pg.translate(0,(FH+.3)/2-.2,0);
  if(posts.length){ const PI=new THREE.InstancedMesh(pg,postM,posts.length/3), m4=new THREE.Matrix4();
    for(let i=0;i<posts.length;i+=3){ m4.makeTranslation(posts[i],posts[i+1],posts[i+2]); PI.setMatrixAt(i/3,m4); } FK.im=PI; scene.add(PI); }
  // brány: dva stĺpy pri otvore (otvorené – krídlo odsunuté)
  const gM=new THREE.MeshLambertMaterial({ color:0x3f4a3a });
  for(const G of gates){ const nr=nearestRoad(G.x,G.z); if(!nr || nr.d>6) continue;
    const s=nr.seg, sl=Math.hypot(s.bx-s.ax,s.bz-s.az)||1, ux=(s.bx-s.ax)/sl, uz=(s.bz-s.az)/sl, W=(s.hw||3)+.6, gy=groundH(G.x,G.z);
    for(const sd of [-1,1]){ const c=new THREE.Mesh(new THREE.BoxGeometry(.3,FH+.6,.3),gM); c.position.set(G.x-uz*W*sd,gy+(FH+.6)/2-.1,G.z+ux*W*sd); scene.add(c); }
    const leaf=new THREE.Mesh(new THREE.BoxGeometry(2*W,2,.08),fMat); const lx=G.x-uz*(W*2.05)+ux*.5, lz=G.z+ux*(W*2.05)+uz*.5;
    leaf.position.set(lx,groundH(lx,lz)+1.05,lz); leaf.rotation.y=Math.atan2(-ux,-uz); scene.add(leaf); }
  // --- vystavená technika: tanky (T-34-85 na betónovej doske) a delá ---
  for(const [la,lo,h] of KAS_TANKS){ const c=P(la,lo); let gy=1e9; for(const [ox,oz] of [[-3,-3],[3,-3],[-3,3],[3,3],[0,0]]) gy=Math.min(gy,groundH(c.x+ox,c.z+oz));
    const G=new THREE.Group(); G.position.set(c.x,gy,c.z); G.rotation.y=Math.PI/2-h; scene.add(G);
    const slab=new THREE.Mesh(new THREE.BoxGeometry(3.6,.35,7),new THREE.MeshLambertMaterial({ color:0xc2beb4 })); slab.position.y=.1; slab.receiveShadow=true; G.add(slab);
    const T=t34Model(); T.position.y=.28; G.add(T);
    const fx=Math.cos(h), fz=Math.sin(h), pts=[[-3.4,-1.6],[3.4,-1.6],[3.4,1.6],[-3.4,1.6]].map(([s,w])=>({ x:c.x+fx*s-fz*w, z:c.z+fz*s+fx*w }));
    const pb={ pts, cx:c.x, cz:c.z, area:22, levels:0, type:'barrier', noRender:true, id:'ktank'+Math.round(c.x), rad:4.5, yT:gy+2.8 }; WORLD.bldGrid.add(c.x,c.z,pb); }
  const pc=P(48.21737,18.5925);   // stred placu – delá mieria naň
  for(const [la,lo] of KAS_CANNONS){ const c=P(la,lo), G=kasCannonModel(); G.position.set(c.x,groundH(c.x,c.z),c.z); G.rotation.y=Math.atan2(pc.x-c.x,pc.z-c.z); scene.add(G); }
  console.log('Duklianske kasárne: plac, '+(posts.length/3)+' polí plota, '+gates.length+' brán, '+KAS_TANKS.length+' tanky, '+KAS_CANNONS.length+' delá');
}
