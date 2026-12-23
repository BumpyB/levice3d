'use strict';
// Levice 3D – vlaky, trakčné vedenie, cestujúci na stanici
/* ---------------- 7b2. vlaky ---------------- */
// Trate cez Levice: Nové Zámky – Levice – Zvolen (150) a Levice – Štúrovo. Osobné vlaky ZSSK: motorové jednotky
// 861 (3 vozne) a 813+913 (2 vozne), elektrická lokomotíva 362 „Eso“ s vozňami (Šurany – Levice); sem-tam nákladný vlak
// s lokomotívou 753 (ZSSK Cargo). Osobné zastavia v stanici, nákladné prejdú. Na bočných koľajach stoja odstavené súpravy.
// Modely sú jednoduché kvádre a valce (jedna sieť na vozeň), lokálne +z = dopredu.
const TRAINS={ routes:[], moving:[], parked:[], spawnT:8, mats:null, geo:{}, stopS:null };
// stanice a zastávky okolia (OSM railway=station|halt): [meno, x, z] – osobné vlaky na nich zastavia
const RAIL_STOPS=[['Kalná nad Hronom',-6180,1359],['Psiare',-3625,-12561],['Hronský Beňadik',-2856,-14254],['Tekovský Hrádok',-3350,6399],
  ['Dolná Seč',-2302,4825],['Tlmače',-4396,-8240],['Kozárovce',-4740,-10509],['Veľké Kozmálovce',-3775,-7147],['Hronské Kľačany',-1325,-3396],
  ['Tekovské Lužany',-2716,12915],['Volkovce',-10169,-14515],['Kozárovce zastávka',-6078,-10708],['Beša',-14681,8674],['Horný Pial',-11160,6312],
  ['Lok',-9438,3445],['Jesenské údolie',-13502,6179]];
const TC={ red:0xc8161e, lgrey:0xc3c7ca, dgrey:0x3a3e44, white:0xf0f0ec, cream:0xe6dcc2, grey:0x8a8f94, roof:0x6f747a, dark:0x1d262e, black:0x26272a,
  blue:0x1f4e9c, yellow:0xf2c200, brown:0x6b3a26, rust:0x7c4a2d, silver:0xa9afb5, orange:0xe0661c };
// zlúči kvádre/valce do jednej geometrie s farbami vrcholov: [typ, šírka, výška, dĺžka, x, y, z, farba]
function trainGeo(parts){
  const pos=[], nrm=[], col=[], c=new THREE.Color();
  for(const [t,w,h,l,x,y,z,hex] of parts){
    let g= t==='c'? new THREE.CylinderGeometry(w/2,w/2,l,14,1).rotateX(Math.PI/2) : new THREE.BoxGeometry(w,h,l);
    g=g.toNonIndexed(); g.translate(x,y,z); c.setHex(hex);
    pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.position.count;i++) col.push(c.r,c.g,c.b);
  }
  const G=new THREE.BufferGeometry();
  G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));
  G.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); G.computeBoundingSphere(); return G;
}
// spoločné časti: podvozky, rám, rad okien (okná po `step` m), dvere
const tBogies=(L,w)=>[['b',2.3,.75,2.8,0,.55,L/2-3.2,TC.black],['b',2.3,.75,2.8,0,.55,-L/2+3.2,TC.black],['b',w-.2,.35,L-1,0,1.0,0,TC.black]];
function tWindows(L,w,y0,y1,step,gap,skipEnds,hex){
  const out=[]; const n=Math.floor((L-2*skipEnds)/step);
  for(let k=0;k<n;k++){ const z=-L/2+skipEnds+(k+.5)*((L-2*skipEnds)/n);
    for(const s of [-1,1]) out.push(['b',.06,y1-y0,step-gap,s*w/2,(y0+y1)/2,z,hex]); }
  return out;
}
// tvary vozidiel (dĺžka L cez nárazníky)
const TRAIN_TYPES={
  // farby ZSSK podľa fotiek: červená skriňa, biely/strieborný spodný pás, svetlosivá strecha, žltý spodok čela
  // 861: nízkopodlažná motorová jednotka
  m861:{ L:19.5, parts:L=>{ const w=2.9; return [...tBogies(L,w),
    ['b',w,2.2,L-.4,0,2.75,0,TC.red], ['b',w,.7,L-.4,0,1.35,0,TC.white], ['b',w-.5,.35,L-2,0,4.0,0,TC.lgrey],
    ...tWindows(L,w+.02,2.15,3.3,2.1,.35,2.6,TC.dark),
    ['b',w-.6,1.0,.08,0,3.0,L/2-.08,TC.dark], ['b',w-.6,.3,.1,0,3.7,L/2-.1,TC.dgrey], ['b',w-.3,.6,.12,0,1.35,L/2-.12,TC.white], ['b',w-.4,.25,.2,0,.95,L/2-.15,TC.yellow],
    ['b',.07,2.1,1.3,-w/2,2.1,L/2-3.2,TC.grey], ['b',.07,2.1,1.3,w/2,2.1,L/2-3.2,TC.grey] ]; } },
  m861m:{ L:17, parts:L=>{ const w=2.9; return [...tBogies(L,w),
    ['b',w,2.2,L-.4,0,2.75,0,TC.red], ['b',w,.7,L-.4,0,1.35,0,TC.white], ['b',w-.5,.35,L-1,0,4.0,0,TC.lgrey],
    ...tWindows(L,w+.02,2.15,3.3,2.1,.35,1.4,TC.dark), ['b',.07,2.1,1.3,-w/2,2.1,0,TC.grey], ['b',.07,2.1,1.3,w/2,2.1,0,TC.grey] ]; } },
  // 813/913 (fotka z Levíc): hore červený, dole biely pás; čelo so striebornou čiapkou, svetlosivý nárazník, žltý spodok
  m813:{ L:14.2, parts:L=>{ const w=2.95; return [...tBogies(L,w),
    ['b',w,1.95,L-.4,0,3.05,0,TC.red], ['b',w,.95,L-.4,0,1.6,0,TC.white], ['b',w-.3,.45,L-1.4,0,4.12,0,TC.lgrey],
    ['b',w-.2,.55,L-6,0,.95,-.5,TC.dgrey],
    ...tWindows(L-3.5,w+.02,2.5,3.45,1.6,.3,.4,TC.dark).map(q=>{ q=q.slice(); q[6]-=1.4; return q; }),
    ...[-1,1].map(sd=>['b',.07,2.3,.9,sd*w/2,2.35,L/2-3.0,TC.grey]),
    ['b',w-.5,1.0,.08,0,3.05,L/2-.1,TC.dark], ['b',w-.2,.5,.12,0,3.85,L/2-.12,TC.lgrey],                                       // čelo
    ['b',w-.1,.8,.14,0,1.6,L/2-.12,TC.white], ['b',w-.3,.4,.2,0,1.05,L/2-.12,TC.lgrey], ['b',w-.3,.18,.22,0,.78,L/2-.12,TC.yellow] ]; } },
  // 362 „Eso“: elektrická lokomotíva – červená, spodný strieborný pás, žltý spodok čela, zberače na streche
  l362:{ L:16.8, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',w,1.8,L-.6,0,3.1,0,TC.red], ['b',w,.95,L-.6,0,1.75,0,TC.silver], ['b',w+.02,.12,L-.6,0,2.24,0,TC.red],
    ['b',w-.3,.35,L-1.2,0,4.15,0,TC.lgrey],
    ...[1,-1].flatMap(sd=>[['b',w-.4,.75,.08,0,3.35,sd*(L/2-.3),TC.dark], ['b',w-.2,.45,.1,0,2.6,sd*(L/2-.3),TC.white],
      ['b',w-.2,.3,.2,0,1.1,sd*(L/2-.25),TC.yellow], ['b',1.7,.08,1.8,0,4.6,sd*(L/2-4.2),TC.dgrey], ['b',.08,.5,.08,0,4.4,sd*(L/2-4.2),TC.dgrey]]),
    ...[-1,1].flatMap(sd=>[-1.2,0,1.2].map(z=>['b',.06,.5,.5,sd*w/2,3.2,z,TC.dark])),                                       // okrúhle okienka
    ...[-1,1].map(sd=>['b',.06,.8,2.2,sd*w/2,3.3,-3,TC.dgrey]) ]; } },
  // 754 „Okuliarnik“ (odstavená): rovnaké farby ZSSK, tmavé „okuliare“ na oboch čelách
  l754:{ L:16.5, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',w,1.9,L-.6,0,3.0,0,TC.red], ['b',w,.95,L-.6,0,1.6,0,TC.white], ['b',w-.4,.45,L-4,0,4.15,0,TC.lgrey],
    ...[1,-1].flatMap(sd=>[['b',w-.3,.8,.08,0,3.35,sd*(L/2-.3),TC.dark], ['b',w-.2,.6,1.4,0,3.45,sd*(L/2-1),TC.red],
      ['b',.06,.75,1.0,-w/2,3.3,sd*(L/2-1.2),TC.dark], ['b',.06,.75,1.0,w/2,3.3,sd*(L/2-1.2),TC.dark], ['b',w-.2,.3,.2,0,1.0,sd*(L/2-.25),TC.yellow]]),
    ...tWindows(L-5,w+.02,2.9,3.4,1.3,.5,.5,TC.grey) ]; } },
  // 753 (ZSSK Cargo): skriňa „Okuliarnika“ v modrom so žltým pásom
  l753:{ L:16.5, parts:L=>TRAIN_TYPES.l754.parts(L).map(p=>{ const q=p.slice(); if(q[7]===TC.red) q[7]=TC.blue; if(q[7]===TC.white) q[7]=TC.yellow; return q; }) },
  // osobný vozeň ZSSK: červený s pásom okien, pod oknami biely pás, svetlosivá strecha
  coach:{ L:24.5, parts:L=>{ const w=2.9; return [...tBogies(L,w),
    ['b',w,2.1,L-.6,0,3.0,0,TC.red], ['b',w,.75,L-.6,0,1.6,0,TC.white], ['b',w-.4,.4,L-1,0,4.15,0,TC.lgrey],
    ...tWindows(L,w+.02,2.45,3.35,1.25,.3,2.6,TC.dark),
    ...[1,-1].flatMap(sd=>[['b',.07,2.4,.9,-w/2,2.4,sd*(L/2-1.4),TC.red],['b',.07,2.4,.9,w/2,2.4,sd*(L/2-1.4),TC.red],
      ['b',.075,.5,.6,-w/2,3.5,sd*(L/2-2.4),TC.white]]) ]; } },
  // 742 „Kocúr“: posunovacia lokomotíva – dlhá kapota a kabína, červeno-žltá
  l742:{ L:13.6, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',2.2,2.1,L-4.6,0,2.2,-1.6,TC.red], ['b',w,2.9,2.8,0,2.55,L/2-2.2,TC.red], ['b',w+.02,.9,2.0,0,3.35,L/2-2.2,TC.dark],
    ['b',w-.2,.2,3.0,0,4.1,L/2-2.2,TC.roof], ['b',2.22,.25,L-4.6,0,1.55,-1.6,TC.yellow], ['b',w,.3,L-.5,0,1.2,0,TC.yellow] ]; } },
  // nákladné vozne
  eas:{ L:14, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',w,.25,L-.6,0,1.3,0,TC.brown], ['b',.12,1.7,L-.6,-w/2+.06,2.25,0,TC.brown], ['b',.12,1.7,L-.6,w/2-.06,2.25,0,TC.brown],
    ['b',w,1.7,.12,0,2.25,L/2-.36,TC.brown], ['b',w,1.7,.12,0,2.25,-L/2+.36,TC.brown], ['b',w-.3,.2,L-1,0,2.85,0,0x1b1b1b],
    ...[-4,-1.3,1.3,4].flatMap(z=>[['b',.16,1.7,.2,-w/2,2.25,z,TC.rust],['b',.16,1.7,.2,w/2,2.25,z,TC.rust]]) ]; } },
  tank:{ L:16, parts:L=>{ const w=2.9; return [...tBogies(L,w), ['b',w-.2,.3,L-.6,0,1.3,0,TC.black],
    ['c',2.8,0,L-2.4,0,2.85,0,0x2b2d30], ['c',2.84,0,.3,0,2.85,L/2-1.2,0x3a3c40], ['c',2.84,0,.3,0,2.85,-L/2+1.2,0x3a3c40],
    ['b',.8,.4,.8,0,4.35,0,0x2b2d30], ['b',w,.12,L-3,0,4.1,0,0x55585c] ]; } },
  cont:{ L:19.7, parts:L=>{ const w=2.9, c=[0x2e6db4,0xc0392b,0x27ae60,0xd35400,0x7f8c8d,0x8e44ad][(Math.random()*6)|0], c2=[0x2e6db4,0xc0392b,0x7f8c8d,0xd4ac0d][(Math.random()*4)|0];
    return [...tBogies(L,w), ['b',w,.3,L-.6,0,1.3,0,0x3b3f44], ['b',2.45,2.6,12.1,0,2.75,-3.2,c], ['b',2.45,2.6,6.0,0,2.75,6.2,c2]]; } },
  hab:{ L:23, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',w,3.0,L-.8,0,2.85,0,TC.silver], ['b',w-.3,.5,L-1,0,4.35,0,TC.silver], ['b',w+.02,.35,L-.8,0,2.2,0,TC.blue],
    ...[-1,0,1].flatMap(k=>[['b',w+.03,2.6,.12,0,2.8,k*6.6,0x8a9096]]) ]; } },
};
function trainMat(){ return TRAINS.mats || (TRAINS.mats=new THREE.MeshLambertMaterial({ vertexColors:true })); }
function trainCarMesh(type){
  const T=TRAIN_TYPES[type]; let G=TRAINS.geo[type];
  if(!G || type==='cont'){ G=trainGeo(T.parts(T.L)); if(type!=='cont') TRAINS.geo[type]=G; }   // kontajnery: zakaždým iné farby
  const m=new THREE.Mesh(G,trainMat()); m.castShadow=true; m.receiveShadow=true; m.matrixAutoUpdate=false; scene.add(m); return m;
}
// súprava: zoznam [typ, otočený?]
function trainConsist(kind){
  if(kind==='861') return [['m861',0],['m861m',0],['m861',1]];
  if(kind==='813') return [['m813',0],['m813',1]];
  if(kind==='362' || kind==='754'){ const n=2+((Math.random()*3)|0), c=[[kind==='362'? 'l362' : 'l754',0]]; for(let i=0;i<n;i++) c.push(['coach',0]); return c; }
  if(kind==='freight'){ const n=10+((Math.random()*10)|0), pick=['eas','eas','tank','cont','cont','hab'], kind2=pick[(Math.random()*pick.length)|0], c=[['l753',0]];
    if(Math.random()<.3) c.push(['l753',0]);                                        // občas dvojica lokomotív
    for(let i=0;i<n;i++) c.push([Math.random()<.65? kind2 : pick[(Math.random()*pick.length)|0],0]); return c; }
  if(kind==='shunt'){ const c=[['l742',0]]; for(let i=0;i<4;i++) c.push([['eas','tank','eas','hab'][i],0]); return c; }
  return [['m813',0],['m813',1]];
}
// koľajový graf (ako cestný: konce koľají sa dopoja na susednú koľaj priemetom) a výška koľaje (most/nájazd/terén)
function railGraph(){
  const idx=new Map(), X=[], Z=[], Y=[], adj=[];
  const id=(p,y)=>{ const k=Math.round(p.x*2)+','+Math.round(p.z*2); let i=idx.get(k);
    if(i===undefined){ i=X.length; idx.set(k,i); X.push(p.x); Z.push(p.z); Y.push(y); adj.push([]); } return i; };
  const link=(a,b,pen)=>{ if(a===b) return; const d=Math.hypot(X[a]-X[b],Z[a]-Z[b])+(pen||0); adj[a].push(b,d); adj[b].push(a,d); };
  const lines=[];
  for(const r of WORLD.rails){
    const hf=r.deckH? (x,z)=>deckAtRoad(r,x,z) : xcH, pts=[];
    for(let i=0;i<r.pts.length;i++){ const a=r.pts[i]; pts.push(a);                       // zhustenie po ~4 m (body na výhybky)
      if(i<r.pts.length-1){ const b=r.pts[i+1], n=Math.floor(Math.hypot(b.x-a.x,b.z-a.z)/4); for(let k=1;k<n;k++) pts.push({ x:a.x+(b.x-a.x)*k/n, z:a.z+(b.z-a.z)*k/n }); } }
    let prev=-1; const ids=pts.map(p=>{ const i=id(p, hf(p.x,p.z)+ROAD_Y+.08); if(prev>=0) link(prev,i); prev=i; return i; });
    lines.push({ r, pts, ids });
  }
  // konce koľají do 3 m od inej koľaje = výhybka (malá prirážka, aby vlak zbytočne nekľučkoval medzi koľajami)
  // úseky v mriežke 20 m (konce aj stred – úsek má najviac ~8 m), konce sa porovnajú len s úsekmi okolia (predtým so všetkými ~0,4 s)
  const segG=makeGrid(20), _sq=[];
  for(const M of lines) for(let j=0;j<M.pts.length-1;j++){ const A=M.pts[j], B=M.pts[j+1], S={ M, j };
    segG.add(A.x,A.z,S); segG.add(B.x,B.z,S); segG.add((A.x+B.x)/2,(A.z+B.z)/2,S); }
  for(const L of lines) for(const k of [0,L.pts.length-1]){ const p=L.pts[k]; let best=null, bd=3;
    for(const S of segG.query(p.x,p.z,_sq)){ const M=S.M, j=S.j; if(M===L) continue; const A=M.pts[j], B=M.pts[j+1], d=pointSegDist(p.x,p.z,A.x,A.z,B.x,B.z); if(d<bd || (d===bd && best && (lines.indexOf(M)<lines.indexOf(best[0]) || (M===best[0] && j<best[1])))){ bd=d; best=[M,j]; } }
    if(best){ const [M,j]=best, A=M.pts[j], B=M.pts[j+1], c=segClosest(p.x,p.z,A.x,A.z,B.x,B.z);
      const q=id({x:c.x,z:c.z}, (L.r.deckH? deckAtRoad(L.r,c.x,c.z) : xcH(c.x,c.z))+ROAD_Y+.08);
      link(L.ids[k],q,8); link(q,M.ids[j]); link(q,M.ids[j+1]); } }
  return { X, Z, Y, adj, lines };
}
// trasa ako hladká krivka bodov po 2 m s kumulovanou dĺžkou s a výškou y
function railCurve(G, nodes){
  let P=nodes.map(i=>({ x:G.X[i], z:G.Z[i], y:G.Y[i] }));
  for(let it=0;it<3;it++){ const Q=[P[0]];                                                   // vyhladenie zlomov na výhybkách
    for(let i=1;i<P.length-1;i++) Q.push({ x:(P[i-1].x+2*P[i].x+P[i+1].x)/4, z:(P[i-1].z+2*P[i].z+P[i+1].z)/4, y:P[i].y });
    Q.push(P[P.length-1]); P=Q; }
  const out=[{...P[0], s:0}]; let s=0, acc=0;
  for(let i=1;i<P.length;i++){ const a=P[i-1], b=P[i], L=Math.hypot(b.x-a.x,b.z-a.z); if(L<1e-6) continue;
    let t=(2-acc)/L; while(t<=1){ s+=2; out.push({ x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, y:a.y+(b.y-a.y)*t, s }); t+=2/L; }
    acc=(acc+L)%2; }
  return out;
}
function curveAt(C, s){                          // poloha na trase v dĺžke s (lineárne medzi bodmi po 2 m)
  const n=C.length-1, f=Math.max(0,Math.min(n-1e-6,s/2)), i=Math.floor(f), t=f-i, a=C[i], b=C[i+1];
  return { x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, y:a.y+(b.y-a.y)*t };
}
function buildTrains(){
  if(!WORLD.rails || !WORLD.rails.length) return;
  const G=railGraph(), st=WORLD.buildings.find(b=>b.station), sx=st? st.cx : -526, sz=st? st.cz : 560;
  TRAINS.G=G;
  // konce koľají na okraji sveta → trasy medzi nimi cez stanicu Levice (A* od každého konca k stanici, potom spojenie dvojíc)
  const W=WORLD, edgeD=p=>Math.min(p.x-W.minX, W.maxX-p.x, p.z-W.minZ, W.maxZ-p.z);
  // len skutočné konce tratí na okraji sveta (nie vlečky v poli za hranicou mapy); blízke konce (súbežné koľaje) len raz
  const ends=[];
  const outer=p=>edgeD(p)<120 || (W.bounds && !pointInPoly(p.x,p.z,W.bounds));
  const endCount=new Map(); for(const L of G.lines) for(const k of [0,L.pts.length-1]) endCount.set(L.ids[k],(endCount.get(L.ids[k])||0)+1);
  for(const L of G.lines) for(const k of [0,L.pts.length-1]){ const p=L.pts[k]; if(!outer(p)) continue;
    if(L.r.usage && !/^(main|branch)$/.test(L.r.usage) && edgeD(p)>=120) continue;          // vlečky a koľajiská za hranicou mapy nie
    if(endCount.get(L.ids[k])>1) continue;                                              // len skutočný koniec koľaje (nie spoj dvoch úsekov)
    if(ends.some(e=>Math.hypot(G.X[e]-p.x,G.Z[e]-p.z)<600)) continue; ends.push(L.ids[k]); }
  let sn=-1, sd=1e9; for(let i=0;i<G.X.length;i++){ const d=Math.hypot(G.X[i]-sx,G.Z[i]-sz); if(d<sd){ sd=d; sn=i; } }
  const toSt=ends.map(e=>{ const nodes=roadPath(e,sn,G,600000); return nodes && nodes.length>20? { e, nodes } : null; }).filter(Boolean);
  for(let a=0;a<toSt.length;a++) for(let b=a+1;b<toSt.length;b++){
    const A=toSt[a].nodes, B=toSt[b].nodes;
    // spoločný úsek pri stanici (obe idú po tej istej koľaji) → spoj v mieste, kde sa rozchádzajú
    let k=0; while(k<A.length && k<B.length && A[A.length-1-k]===B[B.length-1-k]) k++;
    const nodes=A.slice(0,A.length-k+1).concat(B.slice(0,B.length-k).reverse());
    if(nodes.length<40) continue;
    const C=railCurve(G,nodes); let near=1e9, si=0, sharp=false;
    for(let i=0;i<C.length;i++){ const d=Math.hypot(C[i].x-sx,C[i].z-sz); if(d<near){ near=d; si=i; } }
    for(let i=4;i<C.length-4;i+=2){ const a1=Math.atan2(C[i].z-C[i-4].z,C[i].x-C[i-4].x), a2=Math.atan2(C[i+4].z-C[i].z,C[i+4].x-C[i].x);
      if(Math.abs(Math.atan2(Math.sin(a2-a1),Math.cos(a2-a1)))>.6){ sharp=true; break; } }
    if(near>90 || sharp) continue;
    const e0=C[0], e1=C[C.length-1];
    if(TRAINS.routes.some(R=>Math.hypot(R.C[0].x-e0.x,R.C[0].z-e0.z)<30 && Math.hypot(R.C[R.C.length-1].x-e1.x,R.C[R.C.length-1].z-e1.z)<30)) continue;
    // zastávky na trase: Levice + stanice a zastávky okolia (OSM railway=station|halt) do 60 m od koľaje
    const stops=[C[si].s];
    for(const [nm,x,z] of RAIL_STOPS){ if(Math.hypot(x-sx,z-sz)<200) continue; let bd=60, bs=-1;
      for(let i=0;i<C.length;i+=2){ const d=Math.hypot(C[i].x-x,C[i].z-z); if(d<bd){ bd=d; bs=C[i].s; } } if(bs>=0) stops.push(bs); }
    stops.sort((p,q)=>p-q);
    TRAINS.routes.push({ C, len:C[C.length-1].s, stopS:C[si].s, stops });
  }
  console.log('Vlaky: '+TRAINS.routes.length+' trás, '+(TRAINS.routes.reduce((s2,R)=>s2+R.len,0)/1000).toFixed(0)+' km');
  // trať na Šurany (elektrifikovaná) = koniec najviac na západ; trolejové vedenie: stanica + táto trať
  let west=null; for(const R of TRAINS.routes) for(const e of [R.C[0],R.C[R.C.length-1]]) if(!west || e.x<west.x) west=e;
  TRAINS.westEnd=west;
  buildCatenary(G, sx, sz);
  // odstavené súpravy: bočné koľaje pri stanici, ktoré nie sú na žiadnej trase
  const onRoute=(x,z)=>TRAINS.routes.some(R=>R.C.some((p,i)=>i%3===0 && Math.hypot(p.x-x,p.z-z)<2.5));
  const sides=G.lines.map(L=>{ let len=0; for(let i=1;i<L.pts.length;i++) len+=Math.hypot(L.pts[i].x-L.pts[i-1].x,L.pts[i].z-L.pts[i-1].z);
      const m=L.pts[L.pts.length>>1]; return { L, len, d:Math.hypot(m.x-sx,m.z-sz), m }; })
    .filter(o=>o.d<320 && o.len>45 && !onRoute(o.m.x,o.m.z)).sort((a,b)=>a.d-b.d);
  const want=['813','shunt','754','861','362'], used=[];
  for(const o of sides){ if(used.length>=want.length) break;
    if(used.some(u=>Math.hypot(u.m.x-o.m.x,u.m.z-o.m.z)<6)) continue;
    const C=railCurve(G,o.L.ids), kind=want[used.length], cons=trainConsist(kind), len=cons.reduce((s,c)=>s+TRAIN_TYPES[c[0]].L,0);
    if(len>C[C.length-1].s-4) continue;
    used.push(o); const T=makeTrain(kind, cons, { C, len:C[C.length-1].s }, (C[C.length-1].s+len)/2);
    T.parked=true; placeTrain(T); TRAINS.parked.push(T);
  }
}
// trakčné vedenie: na stanici portály cez všetky elektrifikované koľaje, na trati na Šurany stožiare s ramenom;
// nad každou koľajou trolejový drôt (5,6 m) a nosné lano (6,9 m) ako čiary
// materiál drôtov trakčného vedenia: čiara má vždy 1 px, takže by na diaľku bola rovnako „hrubá“ ako zblízka – priehľadnosť
// klesá so vzdialenosťou (plná do 30 m, zmizne okolo 240 m), farba ako tmavá oceľ; jeden zdieľaný materiál
let CATENARY_WIRE_MAT=null;
function catenaryWireMat(){
  if(CATENARY_WIRE_MAT) return CATENARY_WIRE_MAT;
  const m=new THREE.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{ uCol:{ value:new THREE.Color(0x2b2b2b) } },
    vertexShader:'varying float vD; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vD=-mv.z; gl_Position=projectionMatrix*mv; }',
    fragmentShader:'uniform vec3 uCol; varying float vD; void main(){ float a=.9*(1.0-smoothstep(30.0,240.0,vD)); if(a<.01) discard; gl_FragColor=vec4(uCol,a); }' });
  m.userData.shared=true; m.userData.glow=true;   // farba sa v noci nemení cez dnScanTint (ShaderMaterial nemá .color)
  return CATENARY_WIRE_MAT=m;
}
// voľné miesto stožiara: vzdialenosť bodu od okraja najbližšej vozovky (záporná = vo vozovke); CAT_CLEAR = chodník a rezerva
const CAT_CLEAR=1.8, _catQ=[];
function catRoadGap(x,z){ let m=1e9; for(const s of WORLD.roadGrid.query(x,z,_catQ)) m=Math.min(m, pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)-s.hw); return m; }
// stožiar (portál), ktorý by stál v ceste, sa posunie pozdĺž koľaje: at(d) → { gap, … } alebo null pre posun d (m); najbližší voľný posun,
// inak ten s najväčšou medzerou; ak by aj tak stál vo vozovke, null (stožiar sa vynechá)
function catPlace(at){ let best=null;
  for(const d of [0,4,-4,8,-8,12,-12,16,-16,20,-20]){ const c=at(d); if(!c) continue; if(c.gap>=CAT_CLEAR) return c; if(!best || c.gap>best.gap) best=c; }
  return best && best.gap>.3? best : null; }
function buildCatenary(G, sx, sz){
  const RAD=430, west=TRAINS.westEnd; if(!west) return;
  const WR=TRAINS.routes.find(R=>Math.hypot(R.C[0].x-west.x,R.C[0].z-west.z)<30 || Math.hypot(R.C[R.C.length-1].x-west.x,R.C[R.C.length-1].z-west.z)<30);
  if(!WR) return;
  const onW=(x,z)=>{ for(let i=0;i<WR.C.length;i+=2){ const p=WR.C[i]; if(Math.abs(p.x-x)<4 && Math.abs(p.z-z)<4) return true; } return false; };
  // elektrifikované úseky koľají: v staničnom obvode alebo priamo na trati na Šurany (po úsekoch – odbočky bez drôtu)
  const elec=p=>Math.hypot(p.x-sx,p.z-sz)<RAD || (inCity(p.x,p.z) && onW(p.x,p.z));   // mimo mesta vedenie kreslí buildRailCatenary
  TRAINS.catCovered=elec;                                   // zvyšok elektrifikovaných koľají: buildRailCatenary (rail-extras.js)
  const segs=[], wp=[];
  for(const L of G.lines) for(let i=1;i<L.pts.length;i++){ const a=L.pts[i-1], b=L.pts[i]; if(!elec(a) || !elec(b)) continue;
    const ya=G.Y[L.ids[i-1]], yb=G.Y[L.ids[i]]; segs.push([a,b]);
    wp.push(a.x,ya+5.6,a.z, b.x,yb+5.6,b.z, a.x,ya+6.9,a.z, b.x,yb+6.9,b.z);
    if(i%3===0) wp.push(b.x,yb+5.6,b.z, b.x,yb+6.9,b.z); }                                 // závesy
  if(!segs.length) return;
  const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));
  scene.add(new THREE.LineSegments(wg,catenaryWireMat()));
  // stožiare a priečniky (jedna InstancedMesh kvádrov s mierkou a farbou)
  const box=[], add=(x,y,z,sxx,syy,szz,h,col)=>box.push([x,y,z,sxx,syy,szz,h,col]);
  const mast=(x,z,h)=>{ const g=groundH(x,z); add(x,g+4.3,z,.35,8.8,.35,h,0x8d9296); };
  for(const R of [WR]){
    const C=R.C;
    const at=s0=>{ if(s0<2 || s0>R.len-4) return null;
      const P=curveAt(C,s0), Q=curveAt(C,s0+2), tx=Q.x-P.x, tz=Q.z-P.z, tl=Math.hypot(tx,tz)||1, ux=tx/tl, uz=tz/tl, nx=-uz, nz=ux, h=Math.atan2(uz,ux);
      if(Math.max(Math.abs(P.x),Math.abs(P.z))>1560) return null;
      if(Math.hypot(P.x-sx,P.z-sz)<RAD){
        // portál: nájdi všetky elektrifikované koľaje na priečke ±70 m
        const us=[];
        for(const [a,b] of segs){ const dx=b.x-a.x, dz=b.z-a.z, den=dx*nz-dz*nx; if(Math.abs(den)<1e-6) continue;
          const t=((P.x-a.x)*nz-(P.z-a.z)*nx)/den; if(t<0||t>1) continue; const u=((a.x-P.x)*dz-(a.z-P.z)*dx)/(-den);
          if(Math.abs(u)<70) us.push(u); }
        if(us.length<2) return null;
        const u0=Math.min(...us)-3.3, u1=Math.max(...us)+3.3;
        return { P, nx, nz, h, u0, u1, gap:Math.min(...[u0,u1].map(u=>catRoadGap(P.x+nx*u,P.z+nz*u))) };
      }
      const g=[3.3,-3.3].map(u=>catRoadGap(P.x+nx*u,P.z+nz*u)), u=g[0]>=CAT_CLEAR || !(g[1]>=CAT_CLEAR) || segs.some(([a,b])=>pointSegDist(P.x-nx*3.3,P.z-nz*3.3,a.x,a.z,b.x,b.z)<2.4)? 3.3 : -3.3;   // druhá strana, len ak tam nie je koľaj
      return { P, nx, nz, h, u, gap:u>0? g[0] : g[1] }; };
    for(let s0=10;s0<R.len-10;s0+=55){ const M=catPlace(d=>at(s0+d)); if(!M) continue;
      const { P, nx, nz, h }=M;
      if(M.u===undefined){ const { u0, u1 }=M, y=P.y+8.0;
        for(const u of [u0,u1]) mast(P.x+nx*u,P.z+nz*u,h);
        const cu=(u0+u1)/2, L=u1-u0;
        for(const dy of [0,.7]) add(P.x+nx*cu,y+dy,P.z+nz*cu,.22,.22,L,h+Math.PI/2,0x707579);           // priečnik (dva pásy)
        for(let k=0;k<L;k+=1.4) add(P.x+nx*(u0+k),y+.35,P.z+nz*(u0+k),.08,.7,.08,h,0x707579);            // mrežovina
      } else {
        const u=M.u, L=Math.abs(u); mast(P.x+nx*u,P.z+nz*u,h);
        add(P.x+nx*u/2,P.y+6.3,P.z+nz*u/2,.12,.12,L,h+Math.PI/2,0x707579);                                // rameno
        add(P.x+nx*u/2,P.y+7.0,P.z+nz*u/2,.1,.1,L,h+Math.PI/2,0x707579);
      }
    }
  }
  if(!box.length) return;
  const IM=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshLambertMaterial({ color:0xffffff }), box.length);
  const m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), v=new THREE.Vector3(), sc=new THREE.Vector3(), c=new THREE.Color();
  box.forEach(([x,y,z,a,b,d,h,col],i)=>{ e.set(0,Math.PI/2-h,0); q.setFromEuler(e); v.set(x,y,z); sc.set(a,b,d); m.compose(v,q,sc); IM.setMatrixAt(i,m); IM.setColorAt(i,c.setHex(col)); });
  IM.castShadow=true; scene.add(IM);
}
// prístrešky autobusovej stanice (fotka: tyrkysové oceľové stĺpy, dlhá strecha nad každým nástupišťom, svetlá krytina)
// rady stojísk = zastávky „… AS“ do 120 m od bodu autobusovej stanice, zoskupené podľa priamky
function buildBusStation(){
  const B=WORLD.busStation; if(!B) return;
  const pts=WORLD.busStops.filter(s=>Math.hypot(s.x-B.x,s.z-B.z)<120 && /AS\b|autobus/i.test(s.name||'') && !/železn/i.test(s.name||''));
  if(pts.length<3) return;
  // smer radov = smer pruhov pre autobusy (dlhé priame úseky obslužných ciest v areáli), ako na ortofote – takmer rovnobežne so železnicou
  const lanes=[];
  for(const r of WORLD.roads){ if(r.hw!=='service') continue;
    for(let i=1;i<r.pts.length;i++){ const a=r.pts[i-1], b=r.pts[i], L=Math.hypot(b.x-a.x,b.z-a.z);
      if(L>=40 && Math.hypot((a.x+b.x)/2-B.x,(a.z+b.z)/2-B.z)<=70) lanes.push({ ux:(b.x-a.x)/L, uz:(b.z-a.z)/L, L }); } }
  let dx=0, dz=0; const main=lanes.reduce((m,l)=>!m||l.L>m.L? l : m, null);
  for(const l of lanes){ const c=l.ux*main.ux+l.uz*main.uz; if(Math.abs(c)<.97) continue;           // len pruhy rovnobežné s najdlhším (nie priečne spojky)
    const sg=c<0? -1 : 1; dx+=l.ux*l.L*sg; dz+=l.uz*l.L*sg; }
  if(Math.hypot(dx,dz)<1){ const st=WORLD.buildings.find(q=>q.station); if(st&&st.obb){ dx=st.obb.ux; dz=st.obb.uz; } else { dx=1; dz=2; } }
  const L0=Math.hypot(dx,dz)||1, ux=dx/L0, uz=dz/L0, nx=-uz, nz=ux;
  // zoskupenie do radov podľa priečnej súradnice
  const rows=[]; for(const p of pts.slice().sort((a,b)=>(a.x*nx+a.z*nz)-(b.x*nx+b.z*nz))){ const v=p.x*nx+p.z*nz, r=rows[rows.length-1];
    if(r && Math.abs(v-r.v)<4){ r.p.push(p); r.v=(r.v*(r.p.length-1)+v)/r.p.length; } else rows.push({ v, p:[p] }); }
  const R=[];
  for(const r of rows){ if(r.p.length<2) continue;
    const us=r.p.map(p=>p.x*ux+p.z*uz), u0=Math.min(...us)-7, u1=Math.max(...us)+7, um=(u0+u1)/2;
    R.push({ cx:ux*um+nx*r.v, cz:uz*um+nz*r.v, ux, uz, len:u1-u0 }); }
  busShelterRows(R, 14, 9);
}
// rady prístreškov ako na AS Levice (tyrkysové oceľové stĺpy, dlhá strecha – vrch modrý, spodok sivý, nástupište) a asfaltová plocha
// okolo nich; rad = { cx, cz (stred), ux, uz (smer radu), len }; padU/padV = presah asfaltu za konce radov / do strán (m).
// Používa ho AS Levice (buildBusStation) aj autobusová stanica Tlmače (ses.js)
function busShelterRows(rows, padU, padV){
  if(!rows.length) return;
  const teal=new THREE.MeshLambertMaterial({ color:0x1f9e98 }), roofM=new THREE.MeshLambertMaterial({ color:0xa7b2b3 }), plat=new THREE.MeshLambertMaterial({ color:0xb9b6ae });
  const parts={ col:[], beam:[], roof:[], plat:[] };
  for(const r of rows){
    const len=r.len, h=Math.atan2(r.uz,r.ux), nx=-r.uz, nz=r.ux, g=groundH(r.cx,r.cz), n=Math.max(1,Math.floor(len/5));
    parts.plat.push([r.cx,g+.09,r.cz,2.6,.18,len,h]);
    for(let k=0;k<=n;k++){ const u=-len/2+k*(len/n), x=r.cx+r.ux*u, z=r.cz+r.uz*u, gy=groundH(x,z);
      parts.col.push([x,gy+1.85,z,.28,3.7,.28,h]); parts.beam.push([x,gy+3.75,z,4.4,.22,.18,h]); }
    parts.beam.push([r.cx,g+3.62,r.cz,.2,.25,len,h]);
    parts.roof.push([r.cx,g+3.92,r.cz,4.6,.12,len+.6,h]);
  }
  const mk=(list,mat)=>{ if(!list.length) return; const IM=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,list.length);
    const m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), v=new THREE.Vector3(), sc=new THREE.Vector3();
    list.forEach(([x,y,z,a,b,d,h],i)=>{ e.set(0,Math.PI/2-h,0); q.setFromEuler(e); v.set(x,y,z); sc.set(a,b,d); m.compose(v,q,sc); IM.setMatrixAt(i,m); });
    IM.castShadow=true; IM.receiveShadow=true; scene.add(IM); };
  // tyrkysový lem strechy po dlhých stranách
  const edge=[]; for(const [x,y,z,a,b,d,h] of parts.roof){ const ex=-Math.sin(h), ez=Math.cos(h);
    for(const sd of [-1,1]) edge.push([x+ex*sd*a/2,y-.05,z+ez*sd*a/2,.12,.3,d,h]); }
  mk(parts.col,teal); mk(parts.beam,teal); mk(parts.roof,roofM); mk(parts.plat,plat); mk(edge,teal);
  mk(parts.roof.map(([x,y,z,a,b,d,h])=>[x,y+.075,z,a-.05,.03,d-.05,h]), new THREE.MeshLambertMaterial({ color:0x5ab4cc }));   // vrch strechy modrý (ortofoto), spodok sivý
  // asfaltová plocha stanice (mriežka po 4 m kopíruje terén) – obdĺžnik okolo radov v smere prvého radu
  const ux=rows[0].ux, uz=rows[0].uz, nx=-uz, nz=ux, allU=[], allV=[];
  for(const r of rows) for(const s of [-1,1]){ const x=r.cx+r.ux*s*r.len/2, z=r.cz+r.uz*s*r.len/2; allU.push(x*ux+z*uz); allV.push(x*nx+z*nz); }
  const U0=Math.min(...allU)-padU+7, U1=Math.max(...allU)+padU-7, V0=Math.min(...allV)-padV, V1=Math.max(...allV)+padV;
  const nu=Math.ceil((U1-U0)/4), nv=Math.ceil((V1-V0)/4), pos=[], idx=[];
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const u=U0+(U1-U0)*i/nu, v=V0+(V1-V0)*j/nv, x=ux*u+nx*v, z=uz*u+nz*v; pos.push(x,groundH(x,z)+.035,z); }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+1, c=a+nu+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const gg=new THREE.BufferGeometry(); gg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); gg.setIndex(idx); gg.computeVertexNormals();
  if(gg.attributes.normal.array[1]<0) gg.setIndex(idx.map((_,k)=>idx[k-k%3+[0,2,1][k%3]])), gg.computeVertexNormals();
  const ap=new THREE.Mesh(gg,new THREE.MeshLambertMaterial({ color:0x77797c, polygonOffset:true, polygonOffsetFactor:-1 })); ap.receiveShadow=true; scene.add(ap);
}
function makeTrain(kind, cons, R, head){
  const cars=cons.map(([type,flip])=>({ type, flip, L:TRAIN_TYPES[type].L, mesh:trainCarMesh(type) }));
  const T={ kind, R, cars, s:head, v:0, len:cars.reduce((s,c)=>s+c.L,0), state:'run', wait:0, horned:false };
  return T;
}
const _tm=new THREE.Matrix4(), _tq=new THREE.Quaternion(), _te=new THREE.Euler(0,0,0,'YXZ'), _tv=new THREE.Vector3(), _ts=new THREE.Vector3(1,1,1);
function placeTrain(T){
  let off=0;
  for(const c of T.cars){
    const sc=T.s-off-c.L/2; off+=c.L;
    const vis= sc>c.L/2 && sc<T.R.len-c.L/2;
    c.mesh.visible=vis; if(!vis) continue;
    const f=curveAt(T.R.C, sc+c.L/2-3.2), b=curveAt(T.R.C, sc-c.L/2+3.2), m=curveAt(T.R.C, sc);   // podvozky
    let h=Math.atan2(f.z-b.z,f.x-b.x); const pitch=-Math.atan2(f.y-b.y, Math.hypot(f.x-b.x,f.z-b.z));
    if(c.flip) h+=Math.PI;
    _te.set(c.flip? -pitch : pitch, Math.PI/2-h, 0); _tq.setFromEuler(_te); _tv.set(m.x,(f.y+b.y)/2,m.z);
    c.mesh.matrix.compose(_tv,_tq,_ts); c.cx=m.x; c.cz=m.z; c.cy=_tv.y; c.h=h;
  }
}
function trainHorn(x,z){
  if(!audio.ctx || audio.muted) return;
  const d=Math.hypot(x-car.x,z-car.z); if(d>450) return;
  const c=audio.ctx, t=c.currentTime+.02, g=c.createGain(), f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1400;
  const v=.11*Math.min(1,60/(d+20)); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.08); g.gain.setValueAtTime(v,t+1.0); g.gain.linearRampToValueAtTime(0,t+1.3);
  for(const fr of [311,370]){ const o=c.createOscillator(); o.type='sawtooth'; o.frequency.value=fr; o.connect(f); o.start(t); o.stop(t+1.35); }
  f.connect(g); g.connect(audio.master);
}
// otočené trasy (vlak z druhého konca) sa stavajú po kúskoch počas jazdy – naraz (22 tis. bodov) to bola ~70 ms špička na mobile
function trainsRevStep(){
  for(const R0 of TRAINS.routes){ if(R0.rev) continue;
    const n=R0.C.length, B=R0.revB||(R0.revB={ C:new Array(n), i:0 }), end=Math.min(n,B.i+1500);
    for(let i=B.i;i<end;i++){ const p=R0.C[n-1-i]; B.C[i]={...p, s:R0.len-p.s}; }
    B.i=end;
    if(end===n){ R0.rev={ C:B.C, len:R0.len, stopS:R0.len-R0.stopS, stops:R0.stops.map(q=>R0.len-q).sort((a,b)=>a-b) }; R0.revB=null; }
    return false; }
  return true;
}
function updateTrains(dt, live){
  if(!TRAINS.routes.length) return;
  if(live){
    // nový vlak každých ~40–70 s: väčšinou osobný, sem-tam nákladný. Druhý naraz len vtedy, keď prvý už prešiel
    // stanicou, a to z rovnakého konca (ide za ním – nikdy proti nemu) a nie rýchlejší než on
    TRAINS.spawnT-=dt;
    const M=TRAINS.moving, revOk=trainsRevStep();
    if(revOk && TRAINS.spawnT<=0 && M.length<2){
      const r=Math.random(); let kind= r<.4? '861' : r<.66? '813' : r<.84? '362' : 'freight';
      const rev=R0=>R0.rev;
      const all=[]; for(const R0 of TRAINS.routes){ all.push(R0); all.push(rev(R0)); }
      let ok=all;
      if(kind==='362'){ const W0=TRAINS.westEnd; ok= W0? ok.filter(R=>Math.hypot(R.C[0].x-W0.x,R.C[0].z-W0.z)<30) : []; if(!ok.length) kind='861', ok=all; }
      // trasy, ktoré idú do 1,5 km od auta; vlak sa objaví ~1,8 km pred tým miestom (mimo dohľadu) a ide k autu
      const cand=[]; for(const R of ok){ let bd=1e9, bs=0; for(let i=0;i<R.C.length;i+=5){ const d=Math.hypot(R.C[i].x-car.x,R.C[i].z-car.z); if(d<bd){ bd=d; bs=R.C[i].s; } }
        if(bd<1500) cand.push({ R, s:bs }); }
      const pickR= cand.length? cand[(Math.random()*cand.length)|0] : null;
      const far=p=>M.every(O=>{ const c0=O.cars[0]; return c0.cx===undefined || Math.hypot(c0.cx-p.x,c0.cz-p.z)>2500; });
      if(pickR){ const cons=trainConsist(kind), len=cons.reduce((s2,c)=>s2+TRAIN_TYPES[c[0]].L,0), R=pickR.R;
        let head=Math.max(len+2, pickR.s-1800); if(kind==='362') head=Math.min(head, R.stopS-200);   // 362 musí doraziť do Levíc (tam obráti)
        head=Math.max(len+2, head);
        const p0=curveAt(R.C, head);
        if(far(p0) && Math.hypot(p0.x-car.x,p0.z-car.z)>600){ TRAINS.spawnT=35+Math.random()*30;
          const T=makeTrain(kind, cons, R, head); T.v= kind==='freight'? 16 : 20; T.ns=0; while(T.ns<R.stops.length && R.stops[T.ns]+len/2<head+5) T.ns++; M.push(T); }
        else TRAINS.spawnT=3; }
      else TRAINS.spawnT=5;
    }
  }
  for(let i=TRAINS.moving.length-1;i>=0;i--){ const T=TRAINS.moving[i];
    if(T.drv){ placeTrain(T); continue; }   // riadi hráč (train-drive.js)
    if(live){
      const freight=T.kind==='freight', vmax=freight? 16 : 22;
      // najbližšia zastávka pred vlakom (Levice: pri budove stanice, cestujúci; okolie: krátka zastávka)
      const R=T.R, stops=R.stops||[R.stopS]; if(T.ns===undefined) T.ns=0;
      const stopAt= T.ns<stops.length? stops[T.ns]+T.len/2 : Infinity, atLevice= T.ns<stops.length && Math.abs(stops[T.ns]-R.stopS)<1;
      if(T.state==='run'){
        let vt=vmax;
        if(!freight && stopAt<Infinity){ const rem=stopAt-T.s;
          if(rem<=0){ T.v=0; T.state='wait'; T.wait= atLevice? 28+Math.random()*14 : 12+Math.random()*8; T.extra=0; T.atLevice=atLevice; if(atLevice) paxArrive(T); }
          else vt=Math.min(vmax, Math.sqrt(2*.55*rem)+.3); }                              // brzdenie pred stanicou
        if(T.state==='run') T.v+=Math.max(-1.2*dt, Math.min(.5*dt, vt-T.v));
      } else if(T.state==='wait'){ T.wait-=dt;
        if(T.atLevice && T.wait<=0 && T.extra<15 && PAX.list.some(p=>p.st==='board' && p.T===T)){ T.extra+=dt; T.wait=.01; }   // počká na nastupujúcich
        if(T.wait<=0){ T.state='run'; T.stopped=true; T.ns++; if(T.atLevice) paxDepart(T);
          if(T.kind==='362' && T.atLevice){                                                       // osobný zo Šurian končí v Leviciach – ide späť
            const R0=T.R, R=R0.back || (R0.back={ C:R0.C.slice().reverse().map(p=>({...p, s:R0.len-p.s})), len:R0.len, stopS:R0.len-R0.stopS, stops:(R0.stops||[R0.stopS]).map(q=>R0.len-q).sort((a,b)=>a-b) });
            T.s=R.len-(T.s-T.len); T.R=R; T.cars.reverse(); for(const c of T.cars) c.flip=c.flip? 0 : 1;
            T.ns=0; while(T.ns<R.stops.length && R.stops[T.ns]+T.len/2<T.s+5) T.ns++; }
          trainHorn(T.cars[0].cx||0, T.cars[0].cz||0); } }
      if(freight && !T.horned && Math.abs(T.s-T.R.stopS)<120){ T.horned=true; trainHorn(T.cars[0].cx||0, T.cars[0].cz||0); }
      T.s+=T.v*dt;
      // koniec trasy, alebo ďaleko od auta a vzďaľuje sa → zmizne (uvoľní miesto pre ďalší vlak pri aute)
      const c0=T.cars[0], dCar=c0.cx===undefined? 0 : Math.hypot(c0.cx-car.x,c0.cz-car.z); if(dCar>(T.dPrev||0)+.01 && dCar>camera.far+200) T.gone=true; T.dPrev=dCar;   // až za dohľadom kamery (vidno ho aj ako siluetu na horizonte)
      if(T.s-T.len>T.R.len || T.gone){ for(const c of T.cars){ scene.remove(c.mesh); if(c.type==='cont') c.mesh.geometry.dispose(); } TRAINS.moving.splice(i,1); continue; }
    }
    placeTrain(T);
  }
  if(live && state==='drive') trainCollide();
  updatePax(dt, live);
}
/* --- cestujúci na stanici: čakajú na nástupišti, pri zastavení vlaku vystupujú (odídu do budovy) a nastupujú --- */
const PAX={ list:[], ready:false, spots:[], exit:null, refillT:0 };
function setupPax(){
  if(PAX.ready || !pedIM || !TRAINS.routes.length) return; PAX.ready=true;
  const st=WORLD.buildings.find(b=>b.station); if(!st) return;
  // nástupište = trasa najbližšie k budove stanice v mieste zastavenia, odsadené smerom k budove
  let best=null, bd=1e9;
  for(const R of TRAINS.routes){ const P=curveAt(R.C,R.stopS), d=Math.hypot(P.x-st.cx,P.z-st.cz); if(d<bd){ bd=d; best=R; } }
  const R=best, P=curveAt(R.C,R.stopS), Q=curveAt(R.C,R.stopS+2), ux=(Q.x-P.x)/2, uz=(Q.z-P.z)/2;
  let nx=-uz, nz=ux; if(nx*(st.cx-P.x)+nz*(st.cz-P.z)<0){ nx=-nx; nz=-nz; }
  // priečny rez koľajiskom v mieste s: polohy koľají (u > 0 = smerom k budove), len medzi budovou a ±45 m
  const G=TRAINS.G;
  const section=sv=>{ const A=curveAt(R.C,sv), B2=curveAt(R.C,sv+2), tx=(B2.x-A.x)/2, tz=(B2.z-A.z)/2; let mx=-tz, mz=tx;
    if(mx*(st.cx-A.x)+mz*(st.cz-A.z)<0){ mx=-mx; mz=-mz; }
    const us=[]; for(const L of G.lines) for(let i=1;i<L.pts.length;i++){ const a=L.pts[i-1], c=L.pts[i], dx=c.x-a.x, dz=c.z-a.z, den=dx*mz-dz*mx; if(Math.abs(den)<1e-6) continue;
      const t=((A.x-a.x)*mz-(A.z-a.z)*mx)/den; if(t<0||t>1) continue; const u=((a.x-A.x)*dz-(a.z-A.z)*dx)/(-den); if(Math.abs(u)<45) us.push(u); }
    let bu=60; for(let u=0;u<60;u+=.5) if(inBuilding(A.x+mx*u,A.z+mz*u)){ bu=u; break; }
    us.sort((a,b)=>b-a); const q=[]; for(const u of us) if(u<bu-1 && (!q.length || q[q.length-1]-u>1.5)) q.push(u);
    return { A, mx, mz, h:Math.atan2(tz,tx), us:q }; };
  const gapNear=(sec,c0)=>{ let g=null; for(let k=0;k+1<sec.us.length;k++){ const c=(sec.us[k]+sec.us[k+1])/2; if(Math.abs(c-c0)<1.6 && (!g || Math.abs(c-c0)<Math.abs(g.c-c0))) g={ c, w:sec.us[k]-sec.us[k+1] }; } return g; };
  // 4 nízke nástupištia, každé medzi dvoma koľajami (1.–2., 3.–4., 5.–6., 7.–8. od budovy)
  const ref=section(R.stopS), plats=[];
  for(const k of [0,2,4,6]) if(k+1<ref.us.length) plats.push((ref.us[k]+ref.us[k+1])/2);
  const slabs=[], edgesY=[];
  for(let sv=R.stopS-62;sv<R.stopS+62;sv+=4){ const sec=section(sv+2);
    for(const c0 of plats){ const g=gapNear(sec,c0); if(!g) continue; const w=Math.max(1.6,Math.min(4,g.w-2.5)), y=sec.A.y-ROAD_Y-.06;
      const X=sec.A.x+sec.mx*g.c, Z=sec.A.z+sec.mz*g.c;
      slabs.push([X,y+.03,Z,w,.16,4.05,sec.h]);
      for(const sd of [-1,1]) edgesY.push([X+sec.mx*sd*(w/2-.12),y+.05,Z+sec.mz*sd*(w/2-.12),.2,.16,4.05,sec.h]); } }
  { const mk=(list,col)=>{ if(!list.length) return; const IM=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshLambertMaterial({ color:col }), list.length);
      const m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), v=new THREE.Vector3(), sc=new THREE.Vector3();
      list.forEach(([x,y,z,a,bb,d,h],i)=>{ e.set(0,Math.PI/2-h,0); q.setFromEuler(e); v.set(x,y,z); sc.set(a,bb,d); m.compose(v,q,sc); IM.setMatrixAt(i,m); });
      IM.receiveShadow=true; scene.add(IM); };
    mk(slabs,0xbdbab3); mk(edgesY,0xe8c21a); }
  // čakajúci stoja na nástupišti pri koľaji, kde vlaky zastavujú (u = 0)
  const myP=plats.length? plats.reduce((a,c)=>Math.abs(c)<Math.abs(a)? c : a) : null;
  for(let k=0;k<60 && PAX.spots.length<26 && myP!==null;k++){ const sec=section(R.stopS+rnd(-42,42)), g=gapNear(sec,myP); if(!g) continue;
    const w=Math.max(1.6,Math.min(4,g.w-2.5)), u=g.c+rnd(-(w/2-.45),w/2-.45), x=sec.A.x+sec.mx*u, z=sec.A.z+sec.mz*u;
    if(!inBuilding(x,z)) PAX.spots.push({ x, z }); }
  if(!PAX.spots.length) return;
  // vchod do budovy: bod na stene budovy najbližší k stredu nástupišťa (o kúsok pred ňou)
  const M={ x:P.x+nx*3.5, z:P.z+nz*3.5 }; let ex=null, ed=1e9;
  for(let i=0;i<st.pts.length;i++){ const a=st.pts[i], b=st.pts[(i+1)%st.pts.length], c=segClosest(M.x,M.z,a.x,a.z,b.x,b.z); if(c.d<ed){ ed=c.d; ex=c; } }
  PAX.exit=ex? { x:ex.x+(M.x-ex.x)/(ed||1)*.6, z:ex.z+(M.z-ex.z)/(ed||1)*.6 } : M;
  for(let i=0;i<PAX_N;i++) PAX.list.push({ k:PED_N+i, active:false });
  for(let i=0;i<10;i++) paxSpawnWaiting(true);
}
function paxFree(){ return PAX.list.find(p=>!p.active && !p.pending); }
function paxInit(p, x, z){
  Object.assign(p,{ active:true, x, z, y:0, vy:0, vx:0, vz:0, shot:false, gy:groundH(x,z), h:Math.random()*7, spd:rnd(1.1,1.5), t:0, ph:Math.random()*7, sw:0, armS:.06, tilt:0,
    sc:rnd(.9,1.08), wd:rnd(.9,1.18), T:null, tx:x, tz:z });
  colorPed(p);
}
// nový čakajúci: hneď na mieste (pri štarte), inak príde z budovy stanice
function paxSpawnWaiting(now){
  const p=paxFree(); if(!p) return; const sp=pick(PAX.spots), j=()=>rnd(-.6,.6);
  if(now){ paxInit(p, sp.x+j(), sp.z+j()); p.st='wait'; p.t=rnd(2,8); }
  else { paxInit(p, PAX.exit.x, PAX.exit.z); p.st='go'; p.tx=sp.x+j(); p.tz=sp.z+j(); p.then='wait'; }
}
// dvere vozňa najbližšie k bodu (na strane, kde je bod)
function trainDoor(T, x, z){
  let best=null, bd=1e9;
  for(const c of T.cars){ if(!c.mesh.visible || c.cx===undefined || /^l/.test(c.type)) continue;           // lokomotíva nemá dvere pre cestujúcich
    const ux=Math.cos(c.h), uz=Math.sin(c.h), rx=-uz, rz=ux, sd=((x-c.cx)*rx+(z-c.cz)*rz)<0? -1 : 1;
    for(const a of [c.L/2-2.6, -(c.L/2-2.6)]){ const dx=c.cx+ux*a+rx*sd*2.0, dz=c.cz+uz*a+rz*sd*2.0, d=Math.hypot(dx-x,dz-z);
      if(d<bd){ bd=d; best={ x:dx, z:dz, ix:c.cx+ux*a, iz:c.cz+uz*a }; } } }
  return best;
}
function paxArrive(T){
  if(!PAX.ready) return; const st=WORLD.buildings.find(b=>b.station); if(!st || !T.cars[0].cx) return;
  if(Math.hypot(T.cars[0].cx-st.cx,T.cars[0].cz-st.cz)>250) return;
  // vystupujúci: 3–8 ľudí z dverí, postupne, potom do budovy
  const n=3+((Math.random()*6)|0);
  for(let i=0;i<n;i++){ const p=paxFree(); if(!p) break; const c=T.cars[(Math.random()*T.cars.length)|0];
    paxInit(p, 0, 0); p.active=false; p.st='alight'; p.T=T; p.t=1.5+i*rnd(.6,1.4); p.pending=true; }
  // nastupujúci: väčšina čakajúcich (zvyšok čaká na iný vlak)
  for(const p of PAX.list) if(p.active && p.st==='wait' && Math.random()<.75){ p.st='board'; p.T=T; p.t=rnd(.5,4); p.door=null; }
}
function paxDepart(T){
  for(const p of PAX.list){ if(p.T!==T) continue;
    if(p.st==='board' || (p.st==='go' && p.then==='enter')){ const sp=pick(PAX.spots); p.st='go'; p.tx=sp.x; p.tz=sp.z; p.then='wait'; p.T=null; }   // nestihol – čaká ďalej
    else if(p.st==='alight' && p.pending){ p.active=false; p.st=null; p.T=null; } }
  PAX.refillT=rnd(6,14);
}
function updatePax(dt, live){
  if(!PAX.ready){ setupPax(); if(!PAX.ready) return; }
  if(!live || !PAX.exit) return;
  // doplňovanie čakajúcich z budovy
  const waiting=PAX.list.filter(p=>p.active && (p.st==='wait' || (p.st==='go' && p.then==='wait'))).length;
  PAX.refillT-=dt; if(PAX.refillT<=0){ PAX.refillT=rnd(4,10); if(waiting<12) paxSpawnWaiting(false); }
  const far=Math.hypot(car.x-PAX.exit.x, car.z-PAX.exit.z)>700;
  for(const p of PAX.list){
    if(p.st==='alight' && p.pending){ p.t-=dt; if(p.t<=0){ const d=trainDoor(p.T, PAX.exit.x+rnd(-20,20), PAX.exit.z+rnd(-20,20)); p.pending=false;
        if(!d){ p.st=null; continue; } paxInit(p, d.ix, d.iz); p.st='go'; p.T=null; p.tx=d.x; p.tz=d.z; p.then='toexit'; p.spd=rnd(1.2,1.6); } continue; }
    if(!p.active) continue;
    if(p.st==='fly' || p.st==='down'){   // zasiahnutý pištoľou (onfoot.js): leží, kým hráč neodíde
      footRagStep(p,dt); if(far || Math.hypot(p.x-car.x,p.z-car.z)>250){ p.active=false; p.st=null; p.shot=false; p.tilt=0; hidePed(p.k); } else drawPed(p); continue; }
    let moved=0, mx=0, mz=0;
    if(p.st==='wait'){ p.t-=dt; if(p.t<=0){ p.t=rnd(3,9); if(Math.random()<.35){ const sp=pick(PAX.spots); p.st='go'; p.tx=sp.x+rnd(-.5,.5); p.tz=sp.z+rnd(-.5,.5); p.then='wait'; } else p.h+=rnd(-1.2,1.2); } }
    else if(p.st==='board'){
      if(p.t>0) p.t-=dt;
      else { if(!p.door) p.door=trainDoor(p.T,p.x,p.z); if(!p.door){ p.st='wait'; p.T=null; }
        else { p.st='go'; p.tx=p.door.x; p.tz=p.door.z; p.then='enter'; p.spd=rnd(1.5,2.1); } }
    }
    if(p.st==='go'){
      const dx=p.tx-p.x, dz=p.tz-p.z, d=Math.hypot(dx,dz), step=p.spd*dt;
      if(d<=step){ p.x=p.tx; p.z=p.tz; moved=d;
        if(p.then==='wait'){ p.st='wait'; p.t=rnd(2,8); }
        else if(p.then==='enter'){ p.st='go'; p.tx=p.door.ix; p.tz=p.door.iz; p.then='gone'; p.spd=1.2; p.T=null; }   // vojde do vozňa
        else if(p.then==='toexit'){ p.st='go'; p.tx=PAX.exit.x+rnd(-.8,.8); p.tz=PAX.exit.z+rnd(-.8,.8); p.then='gone'; }
        else if(p.then==='gone'){ p.active=false; p.st=null; p.T=null; hidePed(p.k); continue; } }
      else { mx=dx/d; mz=dz/d; p.x+=mx*step; p.z+=mz*step; moved=step; }
    }
    if(moved>0){ const want=Math.atan2(mz,mx); p.h+=angWrap(want-p.h)*Math.min(1,dt*9); }
    p.ph+=moved/1.25*Math.PI; const amp=moved>0? .5 : 0; p.sw+=(Math.sin(p.ph)*amp-p.sw)*Math.min(1,dt*14);
    if(far) hidePed(p.k); else drawPed(p);
  }
}
// auto vs. vozne (obdĺžniky): vytlačí auto von, náraz pribrzdí
function trainCollide(){
  if(carKey==='vlak' && !FOOT.on) return;   // hráč sedí vo vlaku
  for(const T of TRAINS.moving.concat(TRAINS.parked)) for(const c of T.cars){
    if(!c.mesh.visible || c.cx===undefined) continue;
    const dx=car.x-c.cx, dz=car.z-c.cz; if(dx*dx+dz*dz>(c.L/2+4)**2) continue;
    if(Math.abs(car.y-c.cy)>3) continue;   // vlak pod nadjazdom (alebo na moste nad autom) – inak neviditeľná bariéra na mostovke
    const ux=Math.cos(c.h), uz=Math.sin(c.h), u=dx*ux+dz*uz, v=-dx*uz+dz*ux, hu=c.L/2+CAR_HW*.6, hv=1.5+CAR_HW;
    if(Math.abs(u)>=hu || Math.abs(v)>=hv) continue;
    const pu=hu-Math.abs(u), pv=hv-Math.abs(v); let nx, nz, push;
    if(pv<pu){ const s=Math.sign(v)||1; nx=-uz*s; nz=ux*s; push=pv; } else { const s=Math.sign(u)||1; nx=ux*s; nz=uz*s; push=pu; }
    car.x+=nx*push; car.z+=nz*push;
    const tv=T.parked? 0 : T.v*(c.flip? -1 : 1), rvx=car.vx-ux*tv, rvz=car.vz-uz*tv, vn=rvx*nx+rvz*nz;
    if(vn<0){ car.vx-=vn*1.3*nx; car.vz-=vn*1.3*nz; if(-vn>3) thud(Math.min(1,-vn/15)); }
  }
}
