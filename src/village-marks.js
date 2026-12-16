// ================================================================
//  Pamätihodnosti okolia podľa fotiek (Wikimedia Commons) a OSM
//  Kalvária v Leviciach (veža s krížom, ruina kaplnky, krížová cesta), synagóga,
//  sochy sv. Jána Nepomuckého, pomník bitky z roku 1849, prícestné kríže a božie muky.
//  Polohy sú skutočné (OSM / súradnice fotiek); čo je odhad, je uvedené pri diele.
// ================================================================
'use strict';

// © OpenStreetMap contributors – zastavenia krížovej cesty I–XIV
const VM_STATIONS=[[48.2244323,18.6055494],[48.2245114,18.6056689],[48.2244654,18.605816],[48.2245289,18.6059321],[48.224477,18.6060767],[48.224545,18.6062032],[48.2244906,18.6063384],
  [48.2245645,18.6064652],[48.2245127,18.6066122],[48.2245904,18.606723],[48.2245273,18.6068412],[48.2245019,18.6069251],[48.2244663,18.6070306],[48.224461,18.607132]];
const VM_TOWER=[48.2245354,18.6073225], VM_KALV_ID=947491787, VM_SYN_ID=58398452, VM_BOROS_ID=58388779, VM_DREX_ID=58382373, VM_CB_ID=58323770;
// bankomaty Slovenskej sporiteľne (polohy OSM): Mlynská pri pobočke, Námestie hrdinov, Vinohrady
const VM_ATMS=[[48.217125,18.6050749],[48.219926,18.6079192],[48.2156829,18.6243258]];
// farby historických domov podľa fotiek (stavia ich všeobecný kód): kaštieľ Kalinčiakovo, kúria Krškany
const VM_WALLS={ 863233378:0xe9dfbb, 159851119:0xd3d3a6 };
// sochy sv. Jána Nepomuckého: ped = výška podstavca, pw = šírka; farby plášťa/rochety/kleriky; stone = nemaľovaný kameň
const VM_NEPOMUK=[
  { ll:[48.13437,18.50759], ped:2.3, pw:.62, pc:0x9a968c, cape:0x8a6a48, alb:0xe9e6dc, cass:0x3f78b0, fence:1.5 },           // Ondrejovce (fotka Barsendréd 2024)
  { ll:[48.25861,18.60348], ped:1.7, pw:.8, pc:0xb9b4a8, cape:0x7d6f60, alb:0xa9adb0, cass:0x8d99a6, halo:true },            // Podlužany (Berekalja 2024); podstavec odhad
  { ll:[48.24033,18.57096], ped:1.7, pw:.95, pc:0xe4e4e0, cape:0xb59a4e, alb:0xf0efe9, cass:0x27365a },                        // Hronské Kľačany, most cez Perec
  { ll:[48.27514,18.63408], ped:1.8, pw:.8, pc:0xc9c4b8, cape:0x8a3a34, alb:0xf1ebdc, cass:0x25262a, stole:0xb5382c, palm:true },   // Nová Dedina, pred kostolom; podstavec odhad
  { ll:[48.29309,18.5606], ped:1.5, pw:.7, pc:0xb3ab98, stone:0xbdb5a2, fence:1.2 },                                            // Rybník, pri potoku
  { ll:[48.20019,18.66001], ped:1.6, pw:.75, pc:0xaaa598, stone:0xb1aa9a },                                                        // Kalinčiakovo – z OSM len „kameň, socha“, tvar je odhad
];
// pomník honvédov zranených v bitke pri Tekovských Lužanoch (Nagysalló, 19. 4. 1849), postavený 1871 – cintorín v Leviciach
const VM_OBELISK=[48.22424,18.61324];
// prícestné kríže a božie muky z OSM: 's' kameň, 'w' drevo, 'm' kov, 'k' kaplnka/božia muka. Polohy skutočné, tvar je odhad.
const VM_CROSSES=[
  [48.1165,18.70261,'s'],[48.12577,18.70229,'s'],[48.15067,18.60445,'s'],[48.19279,18.51107,'s'],[48.21146,18.45878,'s'],[48.21588,18.46707,'s'],
  [48.23718,18.60666,'s'],[48.24101,18.54112,'s'],[48.24353,18.53111,'s'],[48.24377,18.56261,'s'],[48.24583,18.55749,'s'],[48.2472,18.58251,'s'],
  [48.24951,18.68662,'s'],[48.25375,18.66844,'s'],[48.25383,18.5331,'s'],[48.26132,18.70493,'s'],[48.26851,18.65618,'s'],[48.26949,18.53965,'s'],
  [48.27039,18.53951,'s'],[48.28658,18.56646,'s'],[48.28839,18.45428,'s'],[48.28942,18.6595,'s'],[48.28962,18.53108,'m'],[48.29227,18.52681,'s'],
  [48.29341,18.66256,'s'],[48.29985,18.6512,'s'],[48.30517,18.60372,'s'],[48.3066,18.53502,'s'],[48.30785,18.46203,'w'],[48.30828,18.45526,'s'],
  [48.30939,18.59548,'s'],[48.31147,18.44474,'s'],[48.31688,18.70616,'s'],[48.32702,18.54174,'s'],[48.32815,18.50435,'w'],[48.33363,18.5571,'m'],
  [48.33732,18.5571,'w'],[48.34405,18.55828,'s'],[48.34438,18.55449,'w'],[48.34444,18.54362,'s'],[48.34502,18.7074,'w'],[48.35373,18.56913,'s'],
  [48.35702,18.5048,'s'],[48.21902,18.60476,'s'],[48.31355,18.53154,'w'],[48.31601,18.52317,'m'],[48.11645,18.70273,'k'],[48.18882,18.66946,'k'],
  [48.21148,18.67394,'k'],[48.22937,18.63571,'k'],[48.22985,18.54363,'k'],[48.2351,18.6821,'k'],[48.26591,18.61511,'k'],[48.27732,18.53233,'k'],
  [48.28277,18.59398,'k'],[48.28523,18.60477,'k'],[48.28785,18.65626,'k'],[48.29154,18.55246,'k'],[48.29601,18.60651,'k'],[48.29659,18.43986,'k'],
  [48.29812,18.49509,'k'],[48.3015,18.59078,'k'],[48.303,18.45675,'k'],[48.30939,18.5076,'k'],[48.3142,18.51391,'k'],[48.31823,18.51995,'k'],
  [48.31917,18.52055,'k'],[48.32823,18.5497,'k'],[48.33773,18.55813,'k'],[48.21412,18.69699,'s'],[48.21475,18.67576,'s'],[48.32612,18.55777,'m'],
  [48.34166,18.55618,'w'],[48.3588,18.51402,'s']];

const VM={ M:{}, n:0 };
function vmMat(key, hex, o){ return VM.M[key]||(VM.M[key]=new THREE.MeshLambertMaterial(Object.assign({ color:hex }, o||{}))); }
function vmLL(a){ return project(a[0],a[1]); }
function vmRockMat(key, hex, rep){ if(VM.M[key]) return VM.M[key];
  const cv=texCanvas(256,256,(g,w,h)=>{ g.fillStyle='#8d867a'; g.fillRect(0,0,w,h); const r=artRnd(91);   // lomový kameň v svetlej malte
    for(let y=0;y<8;y++) for(let x=-1;x<7;x++){ const v=.78+r()*.4, ww=34+r()*10, hh=25+r()*6, cx=x*40+(y%2)*20+r()*6, cy=y*32+r()*4;
      g.fillStyle='rgb('+[158,148,130].map(c=>Math.min(255,c*v)|0).join(',')+')'; g.beginPath(); g.ellipse(cx+20,cy+15,ww/2,hh/2,r()*.3-.15,0,7); g.fill(); g.fillRect(cx+4,cy+4,ww-8,hh-8); } });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rep||1,rep||1); t.anisotropy=4;
  return VM.M[key]=new THREE.MeshLambertMaterial({ map:t, color:hex }); }
function vmPut(P,x,y,z,ry){ const G=P.build(); G.position.set(x,y,z); G.rotation.y=ry||0; G.traverse(m=>{ if(m.isMesh){ m.castShadow=true; m.receiveShadow=true; } }); scene.add(G); return G; }

// pred tilesInit: budovy s vlastným modelom a farby domov podľa fotiek (volať pred churchesMark)
function vmMark(){
  for(const b of WORLD.buildings){
    if(b.id===VM_KALV_ID){ b.custom='vm-kalvaria'; b.ghost=true; VM.kalv=b; }                // prístrešok je priechodný, kolízie má len murivo a veža
    else if(b.id===VM_SYN_ID){ b.custom='vm-synagoga'; VM.syn=b; }
    else if(b.id===VM_BOROS_ID){ b.custom='vm-boros'; VM.boros=b; }
    else if(b.id===VM_DREX_ID){ b.custom='vm-drexler'; b.namSigns=true; VM.drex=b; }       // súčasné vývesky nepoznáme
    else if(b.id===VM_CB_ID){ b.custom='vm-cb'; b.namSigns=true; VM.cb=b; }
    else if(VM_WALLS[b.id] && !b.custom) b.wallHex=VM_WALLS[b.id];
    else continue;
    if(!b.obb) b.obb=footprintOBB(b.pts,b.area); }
}
// čistiny bez stromov (s artClearAll, pred stavbou dlaždíc)
function vmClear(){
  for(const s of VM_STATIONS){ const p=vmLL(s); artClear(p.x,p.z,5); }
  const t=vmLL(VM_TOWER); artClear(t.x,t.z,9); if(VM.kalv) artClear(VM.kalv.cx,VM.kalv.cz,12);
  for(const s of VM_NEPOMUK){ const p=vmLL(s.ll); artClear(p.x,p.z,3.5); }
  const o=vmLL(VM_OBELISK); artClear(o.x,o.z,4);
  for(const c of VM_CROSSES){ const p=vmLL(c); artClear(p.x,p.z,2.5); }
}

/* ---------------- Kalvária v Leviciach ----------------
   Fotky: Levice-Calvary(1–3).jpg, Calvary Hill in Levice.jpg. Komplex z rokov 2006–2013 na mieste zaniknutej
   kalvárie. Výška veže nie je nikde uvedená – asi 21 m je odhad z pomerov na fotkách. */
function vmBuildKalvaria(){
  const steel=vmMat('steel',0x59636d), steelD=vmMat('steelD',0x3c444c), crossM=vmMat('cross',0x8b98a5), rock=vmRockMat('rock',0xffffff,1);
  // --- veža s krížom ---
  const t=vmLL(VM_TOWER), gy=groundH(t.x,t.z), P=farmParts(), hw=1.15, H=15, n=10;
  P.box(vmMat('conc',0xa9a7a0),3.4,1.0,3.4,0,-.3,0);
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) P.box(steel,.2,H,.2,a*hw,H/2,b*hw);
  for(let k=0;k<=n;k++){ const y=.3+k*(H-.5)/n; for(const s of [-1,1]){ P.box(steel,hw*2,.1,.1,0,y,s*hw); P.box(steel,.1,.1,hw*2,s*hw,y,0); }
    if(k<n){ const y1=y+(H-.5)/n, d=k%2? 1 : -1; for(const s of [-1,1]){ P.rod(steel,.045,[-hw*d,y,s*hw],[hw*d,y1,s*hw],4); P.rod(steel,.045,[s*hw,y,-hw*d],[s*hw,y1,hw*d],4); }
      // schodisko: striedavé ramená a podesty vnútri veže
      for(let j=0;j<6;j++) P.box(steelD,.8,.05,.26,(k%2? .5 : -.5),y+(j+.5)*(y1-y)/6,(-.75+j*.3)*d);
      P.box(steelD,1.9,.05,.4,0,y1,.85*d); } }
  const pw=2.0;                                                                                     // plošina s konzolami a zábradlím
  P.box(steelD,pw*2,.22,pw*2,0,H,0);
  for(const a of [-1,1]) for(const b of [-1,1]) P.rod(steel,.07,[a*hw,H-1.6,b*hw],[a*pw,H-.1,b*pw],4);
  for(const h of [.4,.75,1.12]) for(const s of [-1,1]){ P.box(steel,pw*2,.05,.05,0,H+h,s*pw); P.box(steel,.05,.05,pw*2,s*pw,H+h,0); }
  for(let k=0;k<=4;k++) for(const s of [-1,1]){ P.box(steel,.05,1.12,.05,-pw+k*pw/2,H+.56,s*pw); P.box(steel,.05,1.12,.05,s*pw,H+.56,-pw+k*pw/2); }
  P.box(crossM,1.9,1.5,1.9,0,H+.85,0); P.box(crossM,1.4,.35,1.4,0,H+1.75,0);                         // plechový sokel kríža
  P.box(crossM,.52,4.6,.52,0,H+4.1,0); P.box(crossM,2.9,.52,.52,0,H+4.95,0);
  // rameno kríža je natočené čelom ku krížovej ceste (smer I → XIV)
  const s0=vmLL(VM_STATIONS[0]), ry=Math.atan2(s0.x-t.x,s0.z-t.z);
  vmPut(P,t.x,gy,t.z,ry); artBarrier(t.x,t.z,2.6,2.6,-ry,'vm-veza',gy+H+6);
  // --- prístrešok nad ruinou pôvodného kostolíka ---
  const b=VM.kalv; if(b){ const o=b.obb; let g0=-1e9; for(const p of b.pts) g0=Math.max(g0,groundH(p.x,p.z));
    const R=farmParts(), A=o.a+.6, B=o.b+.6, e=3.0, r=4.7, roof=vmMat('kroof',0x3d4246,{ side:THREE.DoubleSide }), wood=vmMat('kwood',0xa8713f,{ side:THREE.DoubleSide }), hip=B*.9;
    const tri=(m,pts)=>{ const g=new THREE.BufferGeometry(), v=[], u=[]; for(const q of pts){ v.push(...q); u.push(q[0]*.3,q[2]*.3); } g.setAttribute('position',new THREE.Float32BufferAttribute(v,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2)); g.computeVertexNormals(); R.geo(g,m,0,0,0); };
    const c=[[-A,e,-B],[A,e,-B],[A,e,B],[-A,e,B]], h0=[-A+hip,r,0], h1=[A-hip,r,0];
    tri(roof,[c[1],c[0],h0, c[1],h0,h1]); tri(roof,[c[3],c[2],h1, c[3],h1,h0]); tri(roof,[c[0],c[3],h0]); tri(roof,[c[2],c[1],h1]);
    tri(wood,[c[0],c[1],[A-hip,r-.3,0], c[0],[A-hip,r-.3,0],[-A+hip,r-.3,0]]); tri(wood,[c[2],c[3],[-A+hip,r-.3,0], c[2],[-A+hip,r-.3,0],[A-hip,r-.3,0]]); tri(wood,[c[3],c[0],[-A+hip,r-.3,0]]); tri(wood,[c[1],c[2],[A-hip,r-.3,0]]);
    for(const s of [-1,1]){ R.box(roof,A*2,.3,.08,0,e+.02,s*B); R.box(roof,.08,.3,B*2,s*A,e+.02,0); }
    for(const x of [-1,-.33,.33,1]) for(const s of [-1,1]) R.cyl(steel,.09,.09,e+1.6,8,x*(A-1.1),(e-1.6)/2,s*(B-.9));
    // ruina: nízke kamenné múry, na konci vyššia stena s krížovým otvorom (svieti cezeň obloha)
    const L=A-2.4, W=B-1.9;
    R.box(rock,L*2,2.2,.6,0,-.2,-W); R.box(rock,L*1.1,2.2,.6,-L*.45,-.2,W); R.box(rock,.6,2.9,W*2,-L,.1,0);
    const z0=.9, yb=1.5, yt=3.35, cw=.13, aw=.42, ay=2.72;                                            // pilier 1,8 m široký, otvor v tvare kríža
    R.box(rock,.6,yt-yb,z0-aw,-L,(yb+yt)/2,(z0+aw)/2); R.box(rock,.6,yt-yb,z0-aw,-L,(yb+yt)/2,-(z0+aw)/2);
    for(const s of [-1,1]){ const zc=s*(aw+cw)/2, zw=aw-cw; R.box(rock,.6,ay-.13-yb,zw,-L,(yb+ay-.13)/2,zc); R.box(rock,.6,yt-ay-.13,zw,-L,(yt+ay+.13)/2,zc); }
    R.box(rock,.6,.18,cw*2,-L,yt-.09,0); R.box(rock,.6,.25,cw*2,-L,yb+.1,0);
    R.box(rock,.9,1.0,1.9,-L+2.2,.5,0); R.box(vmMat('conc',0xa9a7a0),1.1,.12,2.1,-L+2.2,1.05,0);     // oltár – odhad
    const ry2=Math.atan2(-o.uz,o.ux), Q=(u,v)=>({ x:o.cx+o.ux*u-o.uz*v, z:o.cz+o.uz*u+o.ux*v }), a2=Math.atan2(o.uz,o.ux);
    vmPut(R,o.cx,g0,o.cz,ry2); b.yG=g0; b.yT=g0+r;
    let q=Q(-L,0); artBarrier(q.x,q.z,.7,W*2,a2,'vm-kalv-a',g0+3.4); q=Q(0,-W); artBarrier(q.x,q.z,L*2,.7,a2,'vm-kalv-b',g0+1); q=Q(-L*.45,W); artBarrier(q.x,q.z,L*1.1,.7,a2,'vm-kalv-c',g0+1); }
  // --- krížová cesta: biele stĺpy so šikmou strieškou a keramickým reliéfom ---
  const S=VM_STATIONS.map(vmLL), white=vmMat('white',0xf1efe8), dark=vmMat('kroof2',0x4a4d50), rel=vmMat('relief',0xa5694a);
  const mid=k=>{ const a=S[Math.max(0,k-1)], c=S[Math.min(S.length-1,k+1)], m=S[k]; return { x:(a.x+c.x)/4+m.x/2, z:(a.z+c.z)/4+m.z/2 }; };
  S.forEach((p,k)=>{ const m= k===0? { x:p.x, z:p.z-4 } : k===S.length-1? { x:p.x, z:p.z-4 } : mid(k), K=farmParts();
    K.box(white,.62,2.3,.5,0,1.0,0); K.box(white,.8,.3,.7,0,.05,0); K.box(dark,.95,.1,.85,0,2.24,.02,.28); K.box(rel,.4,.5,.04,0,1.62,.26); K.box(dark,.05,.32,.02,0,1.64,.29); K.box(dark,.2,.05,.02,0,1.7,.29);
    vmPut(K,p.x,groundH(p.x,p.z),p.z,Math.atan2(m.x-p.x,m.z-p.z)); artBarrier(p.x,p.z,.7,.7,0,'vm-st'+k,groundH(p.x,p.z)+2.3); });
  // kamenistý chodník medzi zastaveniami (pás po teréne)
  const pathM=vmRockMat('path',0xb3a78f,1); pathM.polygonOffset=true; pathM.polygonOffsetFactor=-2; pathM.polygonOffsetUnits=-2;
  const C=[{ x:S[0].x-5, z:(S[0].z+S[1].z)/2 }]; for(let k=0;k<S.length-1;k++) C.push({ x:(S[k].x+S[k+1].x)/2, z:(S[k].z+S[k+1].z)/2 });
  const F=[]; for(let k=0;k<C.length-1;k++){ const a=C[k], c=C[k+1], m=Math.max(1,Math.ceil(Math.hypot(c.x-a.x,c.z-a.z)/2)); for(let j=0;j<m;j++) F.push({ x:a.x+(c.x-a.x)*j/m, z:a.z+(c.z-a.z)*j/m }); } F.push(C[C.length-1]);
  const BF=chBuf(), row=F.map((p,k)=>{ const a=F[Math.max(0,k-1)], c=F[Math.min(F.length-1,k+1)], l=Math.hypot(c.x-a.x,c.z-a.z)||1, nx=-(c.z-a.z)/l, nz=(c.x-a.x)/l;
    return [-1.1,0,1.1].map(w=>{ const x=p.x+nx*w, z=p.z+nz*w; return [x,groundH(x,z)+.06,z]; }); });
  for(let k=0;k<row.length-1;k++) for(let j=0;j<2;j++){ const v=k, u=j*.5; chQuad(BF,row[k][j],row[k][j+1],row[k+1][j+1],row[k+1][j],[0,1,0],[[u,v],[u+.5,v],[u+.5,v+1],[u,v+1]]); }
  pathM.side=THREE.DoubleSide; const pm=chMesh(BF,pathM); if(pm) pm.castShadow=false;
}

/* ---------------- Synagóga v Leviciach ----------------
   Fotky: Synagoga-2012-03-05-Levice-ex*.jpg, Lévai zsinagóga (2009, 2012) – po obnove krémová omietka, štít s reliéfmi,
   kruhové okno, dve vysoké okná a portál s frontónom. Pôdorys OSM, hrebeň 13,4 m z LLS. Farba strechy je odhad. */
function vmSynFrontTex(W,E,R){
  const ppm=40, w=Math.round(W*ppm), h=Math.round(R*ppm);
  const cv=texCanvas(w,h,(g)=>{ const X=m=>w/2+m*ppm, Y=m=>h-m*ppm;
    plaster(g,w,h,'#ece3d0'); g.strokeStyle='rgba(120,105,80,.22)'; g.lineWidth=1.5;
    for(let y=.9;y<E-.6;y+=.55){ g.beginPath(); g.moveTo(0,Y(y)); g.lineTo(w,Y(y)); g.stroke(); }                  // pásová bosáž
    const pil=(x,pw)=>{ g.fillStyle='#f3ecdc'; g.fillRect(X(x-pw/2),Y(E),pw*ppm,E*ppm); g.fillStyle='rgba(0,0,0,.14)'; g.fillRect(X(x+pw/2)-3,Y(E),3,E*ppm); g.fillStyle='#f8f2e4'; g.fillRect(X(x-pw/2-.12),Y(E-.5),(pw+.24)*ppm,.35*ppm); };
    pil(-W/2+.7,1.4); pil(W/2-.7,1.4);
    namCornice(g,w,Y(E+.35),.35*ppm,'#f8f2e4');
    g.fillStyle='#cfc4ad'; g.fillRect(0,Y(.7),w,.7*ppm);
    const arch=(x,y0,ww,hh,fr)=>{ const p=(d)=>{ g.beginPath(); g.moveTo(X(x-ww/2-d),Y(y0-d*.6)); g.lineTo(X(x-ww/2-d),Y(y0+hh-ww/2)); g.arc(X(x),Y(y0+hh-ww/2),(ww/2+d)*ppm,Math.PI,0); g.lineTo(X(x+ww/2+d),Y(y0-d*.6)); g.closePath(); g.fill(); };
      g.fillStyle='#f8f2e4'; p(.2); g.fillStyle=fr||'#2b3a4a'; p(0); };
    for(const s of [-1,1]){ arch(s*4.6,2.1,1.5,4.6); facWinMark(g,X(s*4.6-.7),Y(6.1),1.4*ppm,4*ppm);
      g.strokeStyle='#5a3a2c'; g.lineWidth=4; for(let y=2.9;y<6;y+=.75){ g.beginPath(); g.moveTo(X(s*4.6-.72),Y(y)); g.lineTo(X(s*4.6+.72),Y(y)); g.stroke(); } for(const d of [-.25,.25]){ g.beginPath(); g.moveTo(X(s*4.6+d),Y(2.1)); g.lineTo(X(s*4.6+d),Y(6.5)); g.stroke(); } }
    arch(0,.5,1.9,3.3,'#5b3a26'); g.strokeStyle='#3c2618'; g.lineWidth=3; g.beginPath(); g.moveTo(X(0),Y(.5)); g.lineTo(X(0),Y(3.7)); g.stroke();      // portál s trojuholníkovým frontónom
    g.fillStyle='#f8f2e4'; g.fillRect(X(-2),Y(4.35),4*ppm,.28*ppm); g.beginPath(); g.moveTo(X(-2.1),Y(4.35)); g.lineTo(X(0),Y(5.3)); g.lineTo(X(2.1),Y(4.35)); g.closePath(); g.fill();
    g.fillStyle='#ddd2ba'; g.beginPath(); g.moveTo(X(-1.4),Y(4.45)); g.lineTo(X(0),Y(5.05)); g.lineTo(X(1.4),Y(4.45)); g.closePath(); g.fill();
    g.fillStyle='#f8f2e4'; g.beginPath(); g.arc(X(0),Y(6.6),.85*ppm,0,7); g.fill(); g.fillStyle='#2b4468'; g.beginPath(); g.arc(X(0),Y(6.6),.65*ppm,0,7); g.fill(); facWinMark(g,X(-.45),Y(7.05),.9*ppm,.9*ppm);
    g.strokeStyle='#c9c2b2'; g.lineWidth=3; for(let k=0;k<6;k++){ g.beginPath(); g.moveTo(X(0),Y(6.6)); g.lineTo(X(Math.cos(k*Math.PI/3)*.65),Y(6.6+Math.sin(k*Math.PI/3)*.65)); g.stroke(); }
    // štít: okienko, rozety a volúty (reliéf v omietke)
    const yg=E+.9; g.strokeStyle='#fbf6ea'; g.lineWidth=7;
    for(const s of [-1,1]){ g.beginPath(); g.arc(X(s*3.6),Y(yg+.55),.6*ppm,0,7); g.stroke(); for(let k=0;k<6;k++){ g.beginPath(); g.arc(X(s*3.6+Math.cos(k*1.047)*.3),Y(yg+.55+Math.sin(k*1.047)*.3),.15*ppm,0,7); g.stroke(); }
      for(let k=0;k<5;k++){ g.beginPath(); g.arc(X(s*1.35),Y(yg+.1),(.45+k*.22)*ppm,s>0?-Math.PI/2:Math.PI,s>0?0:-Math.PI/2); g.stroke(); }
      g.beginPath(); g.arc(X(s*5.6),Y(yg+.1),.35*ppm,0,5); g.stroke(); }
    g.fillStyle='#f8f2e4'; g.fillRect(X(-.75),Y(R-.3),1.5*ppm,2.2*ppm); g.fillStyle='#3a4550'; g.beginPath(); g.moveTo(X(-.42),Y(R-2.3)); g.lineTo(X(-.42),Y(R-1.1)); g.arc(X(0),Y(R-1.1),.42*ppm,Math.PI,0); g.lineTo(X(.42),Y(R-2.3)); g.closePath(); g.fill(); });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=8; return t;
}
function vmSynSideTex(E){   // jedno pole boku: dve vysoké okná a kruhové okno nad nimi, pilaster na kraji
  const ppm=48, W=5.2, w=Math.round(W*ppm), h=Math.round(E*ppm);
  const cv=texCanvas(w,h,g=>{ const X=m=>m*ppm, Y=m=>h-m*ppm; plaster(g,w,h,'#ece3d0'); g.fillStyle='#cfc4ad'; g.fillRect(0,Y(.7),w,.7*ppm);
    g.fillStyle='#f3ecdc'; g.fillRect(0,0,.35*ppm,h); g.fillRect(w-.35*ppm,0,.35*ppm,h); namCornice(g,w,Y(E-.05),.35*ppm,'#f8f2e4');
    for(const x of [1.7,3.5]){ for(const [d,c] of [[.16,'#f8f2e4'],[0,'#2b3440']]){ g.fillStyle=c; g.beginPath(); g.moveTo(X(x-.5-d),Y(1.7-d)); g.lineTo(X(x-.5-d),Y(4.5)); g.arc(X(x),Y(4.5),(.5+d)*ppm,Math.PI,0); g.lineTo(X(x+.5+d),Y(1.7-d)); g.closePath(); g.fill(); }
      facWinMark(g,X(x-.48),Y(4.6),.96*ppm,2.85*ppm); g.strokeStyle='#6a3326'; g.lineWidth=4; g.beginPath(); g.moveTo(X(x),Y(1.7)); g.lineTo(X(x),Y(5)); for(const y of [2.5,3.4,4.3]){ g.moveTo(X(x-.5),Y(y)); g.lineTo(X(x+.5),Y(y)); } g.stroke(); }
    for(const [r,c] of [[.72,'#f8f2e4'],[.54,'#2b3440']]){ g.fillStyle=c; g.beginPath(); g.arc(X(2.6),Y(6.5),r*ppm,0,7); g.fill(); } facWinMark(g,X(2.22),Y(6.88),.76*ppm,.76*ppm); });
  const t=new THREE.CanvasTexture(cv); t.wrapS=THREE.RepeatWrapping; t.anisotropy=8; return t;
}
function vmBuildSynagoga(){
  const b=VM.syn; if(!b) return; const o=b.obb, ux=o.ux, uz=o.uz, vx=-uz, vz=ux; let g0=1e9; for(const p of b.pts) g0=Math.min(g0,groundH(p.x,p.z));
  const E=8.6, R=b.lid? b.lid.h : 13.4, y0=g0-.6, yE=g0+E, yR=g0+R, P=(u,v,y)=>[o.cx+ux*u+vx*v,y,o.cz+uz*u+vz*v], Q=(u,v)=>({ x:o.cx+ux*u+vx*v, z:o.cz+uz*u+vz*v });
  const plain=vmMat('synw',0xece3d0,{ side:THREE.DoubleSide }), roof=vmMat('synr',0x8f4a38,{ side:THREE.DoubleSide }), side=new THREE.MeshLambertMaterial({ map:vmSynSideTex(E), side:THREE.DoubleSide });
  const BP=chBuf(), BS=chBuf(), BR=chBuf(), uF=11.35, uK=6.6, uB=-11.4, W=7.3, WF=9.2;
  chWalls(BP,[Q(uF,-WF),Q(uK,-WF),Q(uK,WF),Q(uF,WF)],y0,yE,50,0); chWalls(BP,[Q(uK,-W),Q(uB,-W),Q(uB,W),Q(uK,W)],y0,yE,50,0);
  for(const s of [-1,1]){ const v=s*(W+.04), n=[vx*s,0,vz*s]; chQuad(BS,P(uK,v,g0),P(uB,v,g0),P(uB,v,yE),P(uK,v,yE),n,[[0,0],[3,0],[3,1],[0,1]]);
    for(const u of [uK-6,uK-12]){ const q=P(u,s*(W+.35),0), m=new THREE.Mesh(new THREE.BoxGeometry(.8,E-1.2,.8),plain); m.position.set(q[0],g0+(E-1.2)/2,q[2]); m.rotation.y=Math.atan2(ux,uz); m.castShadow=true; scene.add(m);
      const c=new THREE.Mesh(new THREE.ConeGeometry(.66,.7,4),roof); c.geometry.rotateY(Math.PI/4); c.position.set(q[0],g0+E-.85,q[2]); c.rotation.y=Math.atan2(ux,uz); scene.add(c); } }          // opory s červenou strieškou
  const slope=(u0,u1,hw,ov)=>{ const k=(R-E)/hw; for(const s of [-1,1]){ const a=[P(u0,s*(hw+ov),yE-ov*k),P(u1,s*(hw+ov),yE-ov*k),P(u1,0,yR),P(u0,0,yR)]; let n=chNormal(a[0],a[1],a[2]); if(n[1]<0) n=n.map(x=>-x); chQuad(BR,...a,n,[[0,0],[1,0],[1,1],[0,1]]); } };
  slope(uF-.35,uK,WF,.35); slope(uK,uB-.3,W,.4);
  for(const [u,hw,s] of [[uK,WF,-1],[uB,W,-1]]) chTri(BP,P(u,-hw,yE),P(u,hw,yE),P(u,0,yR),[ux*s,0,uz*s],[0,0],[1,0],[.5,1]);
  chMesh(BP,plain); chMesh(BS,side); chMesh(BR,roof);
  // priečelie so štítom ako jedna plocha (štít o kúsok prevyšuje strechu)
  const top=R+1.1, pts=[[-WF,0],[WF,0],[WF,E+.35],[1.3,R+.35],[.8,top],[-.8,top],[-1.3,R+.35],[-WF,E+.35]], sh=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1])));
  const g=new THREE.ExtrudeGeometry(sh,{ depth:.45, bevelEnabled:false }), pa=g.attributes.position, uv=g.attributes.uv; for(let k=0;k<pa.count;k++) uv.setXY(k,(pa.getX(k)+WF)/(2*WF),pa.getY(k)/top);
  const fm=new THREE.MeshLambertMaterial({ map:vmSynFrontTex(WF*2,E,top) }), m=new THREE.Mesh(g,[fm,plain]), q=P(uF-.3,0,g0); m.position.set(...q); m.rotation.y=Math.atan2(ux,uz); m.castShadow=m.receiveShadow=true; scene.add(m);
  b.yG=g0; b.yT=yR;
}

/* ---------------- Borosov dom v Leviciach ----------------
   Fotka: Borosov dom v Leviciach.JPG – nárožný poschodový dom: zelenkavé bosované prízemie s výkladmi, krémové poschodie so šambránami,
   tmavá manzardová strecha a okrúhly arkier nad vchodom na skosenom nároží. Výšky sú odhad z fotky (LLS 16,5 m nesedí s dvoma podlažiami). */
function vmBuildBoros(){
  const b=VM.boros; if(!b) return; const pts=namCcw(b.pts), { g0, g1 }=namGround(pts), E=9.6, yE=g1+E, y0=g0-.6;
  const bay=(g,W,H,sx,sy,hy)=>{ facPlaster(g,W,H,'#e6dcb0'); namNoise(g,W,H,60);
    g.fillStyle='#c3cc83'; g.fillRect(0,hy(4.6),W,H-hy(4.6)); g.strokeStyle='rgba(70,80,30,.28)'; g.lineWidth=1.5; for(let y=.9;y<4.5;y+=.45){ g.beginPath(); g.moveTo(0,hy(y)); g.lineTo(W,hy(y)); g.stroke(); }
    g.fillStyle='#a3a39a'; g.fillRect(0,hy(.5),W,H-hy(.5)); namCornice(g,W,hy(4.85),.28*sy,'#efe8c8'); namCornice(g,W,hy(E)+.05*sy,.45*sy,'#f2ecd2');
    const vw=1.5*sx, vx=(W-vw)/2; g.fillStyle='#6b3a26'; g.fillRect(vx-.1*sx,hy(4.1),vw+.2*sx,3.7*sy); g.fillStyle='#37424b'; g.fillRect(vx+.08*sx,hy(3.95),vw-.16*sx,.85*sy); g.fillRect(vx+.08*sx,hy(2.9),vw-.16*sx,2.2*sy); facWinMark(g,vx+.08*sx,hy(2.9),vw-.16*sx,2.2*sy,true);
    const ww=1.05*sx, x=(W-ww)/2; g.fillStyle='#f4eed6'; g.fillRect(x-.2*sx,hy(8.35),ww+.4*sx,2.7*sy); g.beginPath(); g.ellipse(W/2,hy(8.35),ww/2+.25*sx,.42*sy,0,Math.PI,0); g.fill(); namWin(g,x,hy(8.05),ww,2.1*sy,'#efe6cc'); };
  // skosené nárožie = krátka hrana (1–3,2 m) najďalej od stredu pôdorysu (krátke hrany sú aj vo dvore)
  let best=null; for(const e of namEdges(pts,b.cx,b.cz)){ if(e.L<1||e.L>3.2) continue; const d=-Math.hypot((e.a.x+e.c.x)/2-b.obb.cx,(e.a.z+e.c.z)/2-b.obb.cz); if(!best||d<best.d) best={ e, d }; }
  namWalls(pts,y0,yE,2.9,namBayMat(2.9,y0,yE,g1,40,bay));
  b.yG=g1+4.6; b.yT=namRoof(pts,yE,4,56,0x4b4a4a,.35);
  if(!best) return; const e=best.e, P=farmParts(), cream=vmMat('brc',0xeee5c2), green=vmMat('brg',0xc3cc83), brown=vmMat('brb',0x5f3322), glass=vmMat('brw',0x37424b), roof=vmMat('brr',0x4b4a4a), r=1.35;
  P.box(green,e.L,5.2,.12,0,2.0,.02); P.box(cream,1.9,3.5,.1,0,1.6,.09); P.box(brown,1.5,3.1,.1,0,1.5,.13); for(const s of [-1,1]) P.box(glass,.5,1.9,.04,s*.36,1.8,.19);
  P.cyl(cream,r,.35,1.1,18,0,4.5,.2); P.cyl(green,r,r,1.2,18,0,5.6,.2); P.cyl(cream,r,r,3.6,18,0,8,.2); P.cyl(cream,r+.22,r+.12,.35,18,0,E+.15,.2); P.cyl(roof,r*.3,r+.2,.9,18,0,E+.75,.2);
  for(const a of [-.95,0,.95]) P.box(glass,.72,2.1,.06,Math.sin(a)*(r+.01),7.55,.2+Math.cos(a)*(r+.01),0,a,0);
  vmPut(P,(e.a.x+e.c.x)/2,g1,(e.a.z+e.c.z)/2,Math.atan2(e.nx,e.nz));
}

// zvislé teleso z pôdorysu [[x,z],…] v miestnych súradniciach stavby
function vmPrism(P,mat,pts,y0,y1){ const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],-p[1]))); P.geo(new THREE.ExtrudeGeometry(s,{ depth:y1-y0, bevelEnabled:false }).rotateX(-Math.PI/2),mat,0,y0,0); }
// mriežka okna na zvislej ploche: sklo + priečky; (x,z) stred, ry natočenie von
function vmGlassBox(P,glass,frame,x,y,z,w,h,ry,nx,ny){ const c=Math.cos(ry), s=Math.sin(ry), at=(a,d)=>[x+a*c+d*s,z-a*s+d*c]; let q=at(0,0); P.box(glass,w,h,.08,q[0],y,q[1],0,ry,0);
  for(let k=0;k<=nx;k++){ q=at(-w/2+k*w/nx,.03); P.box(frame,.08,h+.08,.1,q[0],y,q[1],0,ry,0); } for(let k=0;k<=ny;k++){ q=at(0,.03); P.box(frame,w+.08,.08,.1,q[0],y-h/2+k*h/ny,q[1],0,ry,0); } }

/* ---------------- Obytný dom s obchodmi, Nám. E. M. Šoltésovej 2 ----------------
   Adolf Drexler, projekt 1937, stavba 1938. Podľa priečelia, rezu a pôdorysov z Registra modernej architektúry (objekt 313):
   zaoblené nárožia s pásovými oknami, terasy nad krídlami, uprostred lodžia s preskleným polkruhovým schodiskom.
   Fotka je čiernobiela – biela omietka je odhad; dobové nápisy obchodov sa nekreslia. */
function vmBuildDrexler(){
  const b=VM.drex; if(!b) return; const fx=b.cx+6.85, fz=b.cz+5.75, ry=Math.atan2(.812,.584);                       // stred priečelia (hrana pôdorysu k námestiu)
  let g0=1e9, g1=-1e9; for(const p of b.pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); }
  const P=farmParts(), white=vmMat('dxw',0xeeebe2), slab=vmMat('dxs',0xd6d2c6), glass=vmMat('dxg',0x33414c), fr=vmMat('dxf',0xf6f4ee), dk=vmMat('dxd',0x4a4742), y0=g0-g1-.6;
  const D=14.9, Lz=-D, out=(o,x0,x1)=>{ const r=2+o, A=[]; // obrys krídla so zaobleným nárožím; x1 = vonkajšia strana
    const s=Math.sign(x1-x0), xe=x1+s*o, xr=(s>0? 12 : -9.6)+s*o; A.push([x0,Lz-o],[x0,o]); for(let k=0;k<=6;k++){ const a=k/6*Math.PI/2; A.push([xe-s*r+s*r*Math.sin(a),o-r+r*Math.cos(a)]); } A.push([xr,Lz-o]); return s>0? A : A.reverse(); };
  const C=5.2;
  for(const s of [-1,1]){ const O=o=>out(o,s*C,s*10);
    vmPrism(P,white,O(-.12),y0,.55); vmPrism(P,glass,O(-.2),.55,3.0); vmPrism(P,white,O(.06),3.0,3.65); vmPrism(P,slab,O(.22),3.65,3.8);      // výklady a markíza
    vmPrism(P,white,O(0),3.8,5.0); vmPrism(P,glass,O(-.1),5.0,6.5); vmPrism(P,white,O(0),6.5,8.1); vmPrism(P,slab,O(.1),8.1,8.2);             // pásové okná a zábradlie terasy
    // rímsa nad terasou na stĺpikoch
    const pr=O(.12), n=pr.length; vmPrism(P,slab,O(.12),6.9,6.95);
    for(let k=0;k<n;k++){ const a=pr[k], c=pr[(k+1)%n], L=Math.hypot(c[0]-a[0],c[1]-a[1]); if(L<.05 || (Math.abs(a[0]-s*C)<.01&&Math.abs(c[0]-s*C)<.01) || (a[1]<Lz&&c[1]<Lz)) continue;
      const rot=Math.atan2(-(c[1]-a[1]),c[0]-a[0]); P.box(slab,L+.1,.22,.55,(a[0]+c[0])/2,9.15,(a[1]+c[1])/2,0,rot,0); }
    for(const [x,z] of [[s*9.7,-2.2],[s*8,-.15],[s*(s>0?10.5:9.6),-6],[s*(s>0?11:9.5),-10]]) P.box(white,.22,1,.22,x,8.65,z);
    // biele stĺpiky v pásových oknách (čelo, oblúk, bok) a vo výkladoch
    const gp=O(.0); for(let k=0;k<gp.length;k++){ const a=gp[k], c=gp[(k+1)%gp.length], L=Math.hypot(c[0]-a[0],c[1]-a[1]); if((Math.abs(a[0]-s*C)<.01&&Math.abs(c[0]-s*C)<.01)||(a[1]<=Lz&&c[1]<=Lz)) continue;
      const rot=Math.atan2(-(c[1]-a[1]),c[0]-a[0]), side=L>8, m=Math.max(1,Math.round(L/1.05)); for(let j=0;j<m;j++){ const t=(j+.5)/m, x=a[0]+(c[0]-a[0])*t, z=a[1]+(c[1]-a[1])*t; P.box(fr,.09,1.5,.16,x,5.75,z,0,rot,0); if(side&&j%4===3) P.box(white,1.3,1.5,.2,x,5.75,z,0,rot,0); if(j%2===0) P.box(dk,.1,2.5,.1,x,1.78,z,0,rot,0); } } }
  // stredná časť: prízemie s výkladmi a vchodom, dve podlažia lodžie pod strešnou doskou
  P.box(white,C*2,4.8,D-.3,0,y0+(5.3-.6)/2-.1,Lz/2-.35); P.box(white,C*2,7.0,D-1.6,0,7.3,Lz/2-.8);
  vmGlassBox(P,glass,dk,-3.2,1.75,-.15,3.3,2.4,0,2,1); vmGlassBox(P,glass,dk,3.2,1.75,-.15,3.3,2.4,0,2,1); vmGlassBox(P,glass,dk,0,1.4,-.2,2.5,2.7,0,4,1);
  P.box(white,C*2,.65,.5,0,3.33,-.1);
  const bal=[]; for(let k=0;k<=10;k++){ const x=-C+k*C/5; bal.push([x,.15+1.0*(1-(x/C)*(x/C))]); } bal.push([C,-1.7],[-C,-1.7]); vmPrism(P,white,bal,3.7,5.05);      // vypuklý balkón
  for(const s of [-1,1]){ P.box(white,.28,7.1,1.9,s*(C-.14),7.35,-.8); for(const y of [6.2,9.2]) vmGlassBox(P,glass,fr,s*3.3,y,-1.58,2.1,1.45,0,3,1); }
  P.cyl(glass,1.35,1.35,5.7,20,0,7.9,-1.6); for(let k=0;k<=8;k++){ const a=-Math.PI/2+k*Math.PI/8; P.box(dk,.06,5.7,.06,Math.sin(a)*1.37,7.9,-1.6+Math.cos(a)*1.37); } for(let k=0;k<=6;k++) P.cyl(dk,1.39,1.39,.06,20,0,5.1+k*.93,-1.6);
  P.box(slab,C*2+.3,.3,D+.4,0,10.9,Lz/2+.1); P.box(dk,C*2+.34,.06,D+.44,0,11.07,Lz/2+.1);
  vmPut(P,fx,g1,fz,ry); b.yG=g1+3.8; b.yT=g1+11;
}

/* ---------------- Zborový dom Cirkvi bratskej, S. Chalupku 7 ----------------
   Márius Žitňanský, 1983–1985. Podľa fotiek z Registra modernej architektúry (objekt 164): biele hranoly, medzi nimi vydutý (konkávny)
   vstup s tmavým plechovým lemom, ktorý klesá k stredu, vysoké okná s tmavými rámami, schodisko a oblúkový múrik.
   Pôdorys OSM, najvyššia časť 11,6 m z LLS; výška nižších častí (8 m) a rozmiestnenie bočných okien sú odhad. */
function vmBuildCb(){
  const b=VM.cb; if(!b) return; const o=b.obb; let ux=o.ux, uz=o.uz; const nr0=nearestRoad(b.cx,b.cz); if(nr0 && (nr0.x-b.cx)*ux+(nr0.z-b.cz)*uz<0){ ux=-ux; uz=-uz; }          // +z = k ulici
  const ry=Math.atan2(ux,uz), loc=p=>{ const x=p.x-o.cx, z=p.z-o.cz; return [x*uz-z*ux,x*ux+z*uz]; }, pts=b.pts.map(loc), zF=Math.max(...pts.map(p=>p[1]));
  let g0=1e9, g1=-1e9; for(const p of b.pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); }
  const P=farmParts(), white=vmMat('cbw',0xf1eee8), dark=vmMat('cbd',0x3c3230), glass=vmMat('cbg',0x36424d), wood=vmMat('cbo',0x7a4426), step=vmMat('cbs',0xa19d94), y0=g0-g1-.6, fl=1.1, H=8, R=4.6;
  const front=pts.filter(p=>p[1]>zF-2.5), xm=(Math.min(...front.map(p=>p[0]))+Math.max(...front.map(p=>p[0])))/2, N=12, zc=zF+.4;
  // pôdorys s vykrojeným oblúkom v strede priečelia
  const body=()=>{ const s=[], cc=pts.slice(); if(polyArea(cc.map(p=>({ x:p[0], z:p[1] })))<0) cc.reverse();
    for(let i=0;i<cc.length;i++){ const a=cc[i], c=cc[(i+1)%cc.length]; s.push(a); if((a[0]-xm)*(c[0]-xm)<0 && a[1]>0 && c[1]>0){ const d=Math.sign(c[0]-a[0]), e=x=>a[1]+(c[1]-a[1])*(x-a[0])/(c[0]-a[0]), xa=xm-d*R, xb=xm+d*R;
        s.push([xa,e(xa)]); for(let k=1;k<N;k++){ const t=Math.PI*k/N; s.push([xm-d*R*Math.cos(t),zc-.6-R*Math.sin(t)]); } s.push([xb,e(xb)]); } } return s; };
  vmPrism(P,white,body(),y0,H-1.9);
  // nad nižším oblúkom pokračujú hranoly po oboch stranách, stred je otvorený do neba
  const back=zc-.6-R-.4, clip=(f)=>{ const q=[]; const cc=pts; for(let i=0;i<cc.length;i++){ const a=cc[i], c=cc[(i+1)%cc.length], fa=f(a), fc=f(c); if(fa>=0) q.push(a); if(fa*fc<0){ const t=fa/(fa-fc); q.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t]); } } return q; };
  for(const s of [-1,1]){ const q=clip(p=>s*(p[0]-xm)-R); if(q.length>2) vmPrism(P,white,q,H-1.9,H); }
  const mid=clip(p=>back-p[1]); if(mid.length>2) vmPrism(P,white,mid,H-1.9,H-.01);
  const hall=clip(p=>back-4-p[1]).map(p=>[p[0]*.82+xm*.18,p[1]*.86+(back-14)*.14]); if(hall.length>2) vmPrism(P,white,hall,H-.1,11.6);                     // sála – vyššia časť vzadu
  // oblúkový vstup: okná, dvere so strieškou a klesajúci plechový lem
  for(let k=0;k<N;k++){ const t=Math.PI*(k+.5)/N, x=xm-R*Math.cos(t), z=zc-.6-R*Math.sin(t), r=Math.atan2(xm-x,zc-.6-z), w=R*Math.PI/N+.06, rise=Math.abs(Math.cos(t)), yl=H-1.75+1.75*rise*rise;
    const at=d=>[x+Math.sin(r)*d,z+Math.cos(r)*d]; let q=at(-.15); P.box(white,w,yl-H+1.95,.3,q[0],(yl+H-1.95)/2,q[1],0,r,0);
    if(k===2||k===3||k===8||k===9){ q=at(.06); vmGlassBox(P,glass,dark,q[0],fl+1.75,q[1],w*.97,2.9,r,1,4); vmGlassBox(P,glass,dark,q[0],fl+4.2,q[1],w*.97,1.2,r,1,2); }
    if(k===5||k===6){ q=at(.1); P.box(wood,w*.95,2.5,.12,q[0],fl+1.25,q[1],0,r,0); vmGlassBox(P,glass,dark,q[0],fl+3.95,q[1],w*.9,1.3,r,1,1); } }
  for(let k=0;k<40;k++){ const t=Math.PI*(k+.5)/40, x=xm-(R-.18)*Math.cos(t), z=zc-.6-(R-.18)*Math.sin(t), c=Math.cos(t); P.box(dark,R*Math.PI/40+.05,.8,.5,x,H-2+1.75*c*c,z,0,Math.atan2(xm-x,zc-.6-z),0); }   // plechový lem klesajúci k stredu
  const zd=zc-.6-R; for(const s of [-1,1]) P.box(dark,1.6,.12,1.7,xm+s*.68,fl+3.05,zd+.9,0,0,-s*.6);                                                                   // sedlová strieška nad dverami
  // plošina, schody a oblúkový múrik
  const pl=[[xm-R,zF+.25],[xm+R,zF+.25]]; for(let k=0;k<=N;k++){ const t=Math.PI*k/N; pl.push([xm+R*Math.cos(t),zc-.6-R*Math.sin(t)]); } vmPrism(P,step,pl,y0,fl); for(let k=0;k<6;k++) P.box(step,7.2,.2+fl-k*.18,.4,xm+1,(fl-k*.18)/2-.1,zF+.4+k*.36);
  for(let k=0;k<9;k++){ const a=-1.5+k*.3, x=xm-R-.4+2.6*Math.sin(a), z=zF+1.2+2.2*Math.cos(a)*.8; P.box(white,.95,2.3,.28,x,.7,z,0,a,0); }
  // bočné vysoké okná s krížovým rámom
  for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c[0]-a[0],c[1]-a[1]); if(L<5) continue; const mx=(a[0]+c[0])/2, mz=(a[1]+c[1])/2; if(Math.abs(mx-xm)<R && mz>0) continue;
    let nx=(c[1]-a[1])/L, nz=-(c[0]-a[0])/L; if(nx*mx+nz*mz<0){ nx=-nx; nz=-nz; } const r=Math.atan2(nx,nz), n=Math.max(1,Math.floor(L/6));
    for(let k=0;k<n;k++){ const t=(k+.5)/n, x=a[0]+(c[0]-a[0])*t+nx*.02, z=a[1]+(c[1]-a[1])*t+nz*.02; P.box(glass,1.8,4.6,.1,x,3.6,z,0,r,0); P.box(dark,.22,4.7,.2,x,3.6,z,0,r,0); P.box(dark,1.9,.22,.2,x,4.5,z,0,r,0); } }
  vmPut(P,o.cx,g1,o.cz,ry); b.yG=g1+3; b.yT=g1+11.6;
}

// bankomaty Slovenskej sporiteľne: skrinka pri najbližšej stene (tvar je odhad, nápis = skutočný prevádzkovateľ z OSM)
function vmBuildAtms(){
  const tex=farmTextTex(256,96,(g,w,h)=>{ g.fillStyle='#ffffff'; g.fillRect(0,0,w,h); g.fillStyle='#1f4f9c'; g.textAlign='center'; g.font='bold 30px sans-serif'; g.fillText('SLOVENSKÁ',w/2,38); g.fillText('SPORITEĽŇA',w/2,74); });
  for(const c of VM_ATMS){ const p=vmLL(c); let best=null; const q=[]; WORLD.bldGrid.query(p.x,p.z,q);
    for(const b of new Set(q)){ if(!b.pts||b.ghost||b.type==='barrier') continue; const n=b.pts.length; for(let i=0;i<n;i++){ const a=b.pts[i], e=b.pts[(i+1)%n], dx=e.x-a.x, dz=e.z-a.z, l2=dx*dx+dz*dz; if(l2<2.5) continue; const l=Math.sqrt(l2), t=Math.max(.8/l,Math.min(1-.8/l,((p.x-a.x)*dx+(p.z-a.z)*dz)/l2)), x=a.x+dx*t, z=a.z+dz*t, d=Math.hypot(p.x-x,p.z-z);
        if(!best||d<best.d){ let nx=dz/l, nz=-dx/l; if(pointInPoly(x+nx*.4,z+nz*.4,b.pts)){ nx=-nx; nz=-nz; } best={ d, x, z, nx, nz }; } } }
    let ry=0; if(best && best.d<14){ p.x=best.x+best.nx*.32; p.z=best.z+best.nz*.32; ry=Math.atan2(best.nx,best.nz); }
    const P=farmParts(), blue=vmMat('atb',0x1f4f9c), wh=vmMat('atw',0xf2f3f4), dk=vmMat('atd',0x2a2e33); P.box(blue,.95,2.3,.6,0,1.05,0); P.box(wh,.8,.95,.05,0,1.2,.3); P.box(dk,.42,.32,.04,0,1.42,.33); P.box(dk,.5,.05,.2,0,1.0,.36); P.box(dk,.36,.06,.04,0,.86,.33);
    const gy=groundH(p.x,p.z), G=vmPut(P,p.x,gy,p.z,ry), s=farmDecal(tex,.88,.33,0,2.0,.31,0); s.material.userData.glow=true; G.add(s); artBarrier(p.x,p.z,.95,.6,-ry,'vm-atm'+(VM.n++),gy+2.2); }
}

/* ---------------- sochy sv. Jána Nepomuckého ----------------
   Klerika, rochetka, mozeta, biret a krucifix v náručí; farby podľa fotiek z Commons. Postava asi 1,7 m – odhad. */
function vmBuildNepomuk(){
  for(const S of VM_NEPOMUK){ const p=vmLL(S.ll), gy=groundH(p.x,p.z), P=farmParts(), st=S.stone;
    const mk=(k,h)=>vmMat('n'+(st||h), st||h), cass=mk('c',S.cass), alb=mk('a',S.alb), cape=mk('p',S.cape), skin=mk('s',0xd3a886), hair=mk('h',0x3a2b22), black=mk('b',0x2a2a2e), wood=mk('w',0x9a7a4c), ped=vmMat('np'+S.pc,S.pc), y=S.ped, w=S.pw;
    P.box(ped,w+.35,.5,w+.35,0,.05,0); P.box(ped,w,y-.3,w,0,(y-.3)/2+.1,0); P.box(ped,w+.2,.14,w+.2,0,y-.1,0);
    P.cyl(cass,.2,.31,.75,10,0,y+.36,0); P.cyl(alb,.2,.28,.62,10,0,y+.82,0); P.cyl(cape,.15,.29,.46,10,0,y+1.2,-.02); P.cyl(cape,.1,.16,.1,10,0,y+1.46,0);
    P.geo(new THREE.SphereGeometry(.125,10,8),skin,0,y+1.6,.02); P.geo(new THREE.SphereGeometry(.13,10,8),hair,0,y+1.61,-.025); P.geo(new THREE.SphereGeometry(.075,8,6),hair,0,y+1.52,.085); P.box(black,.25,.13,.25,0,y+1.76,0); P.box(black,.05,.05,.26,0,y+1.84,0);
    P.rod(cape,.075,[-.24,y+1.34,0],[-.27,y+1.02,.14],6); P.rod(cape,.075,[.24,y+1.34,0],[.27,y+1.02,.14],6); P.rod(alb,.05,[-.27,y+1.02,.14],[-.04,y+1.08,.27],6); P.rod(alb,.05,[.27,y+1.02,.14],[.06,y+1.18,.27],6);
    P.geo(new THREE.SphereGeometry(.05,6,5),skin,-.02,y+1.08,.29); P.geo(new THREE.SphereGeometry(.05,6,5),skin,.07,y+1.19,.29);
    if(S.palm){ const gr=mk('g',0x6f8d62); P.rod(gr,.02,[-.24,y+1.0,.2],[-.34,y+1.6,.16],4); for(let k=0;k<5;k++) P.box(gr,.16,.03,.02,-.3-k*.012,y+1.2+k*.09,.18,0,0,.5); }
    else { P.rod(wood,.025,[-.22,y+.98,.3],[.2,y+1.46,.27],5); P.rod(wood,.022,[-.04,y+1.42,.29],[.2,y+1.22,.29],5); }                // krucifix šikmo v náručí
    if(S.stole) for(const s of [-1,1]) P.box(mk('t',S.stole),.07,.85,.02,s*.09,y+.98,.275,-.06);
    if(S.halo){ const gold=vmMat('gold',0xe0b536); P.geo(new THREE.TorusGeometry(.26,.012,5,20),gold,0,y+1.68,-.08); for(let k=0;k<5;k++){ const a=Math.PI*(k/4); P.geo(new THREE.OctahedronGeometry(.055),gold,Math.cos(a)*.26,y+1.68+Math.sin(a)*.26,-.08); } }
    if(S.fence){ const f=S.fence, iron=vmMat('iron',0x35383a); for(const s of [-1,1]){ for(const h of [.25,.95]){ P.box(iron,f*2,.04,.04,0,h,s*f); P.box(iron,.04,.04,f*2,s*f,h,0); } for(let k=0;k<=8;k++){ P.box(iron,.03,1.2,.03,-f+k*f/4,.5,s*f); P.box(iron,.03,1.2,.03,s*f,.5,-f+k*f/4); } } }
    const nr=nearestRoad(p.x,p.z), ry=nr? Math.atan2(nr.x-p.x,nr.z-p.z) : 0;                                                              // čelom k ceste – odhad
    vmPut(P,p.x,gy,p.z,ry); artBarrier(p.x,p.z,w+.3,w+.3,-ry,'vm-nep'+(VM.n++),gy+y+1.8); }
}

// obelisk honvédov (1871): stupňovitý podstavec, ihlan so stuhou, mramorová doska s pôvodným maďarským textom (Léva-Nagysallói csata emlékműve-3.jpg)
function vmBuildObelisk(){
  const p=vmLL(VM_OBELISK), gy=groundH(p.x,p.z), P=farmParts(), st=vmMat('obel',0xa39a85);
  P.box(st,1.5,.7,1.5,0,.2,0); P.box(st,1.15,.2,1.15,0,.65,0); P.box(st,.95,1.35,.95,0,1.4,0); P.box(st,1.2,.18,1.2,0,2.15,0); P.box(st,.8,.5,.8,0,2.45,0); P.box(st,.92,.1,.92,0,2.74,0);
  P.geo(new THREE.CylinderGeometry(.24,.46,2.5,4,1).rotateY(Math.PI/4),st,0,4.0,0); P.geo(new THREE.ConeGeometry(.24,.3,4).rotateY(Math.PI/4),st,0,5.4,0);
  for(const [k,c] of [[0,0xb8343a],[1,0xeeeeea],[2,0x3f7a4c]]) P.geo(new THREE.CylinderGeometry(.265+k*.006,.271+k*.006,.06,4,1).rotateY(Math.PI/4),vmMat('rib'+k,c),0,5.14-k*.06,0);
  const nr=nearestRoad(p.x,p.z), ry=nr? Math.atan2(nr.x-p.x,nr.z-p.z) : 0, G=vmPut(P,p.x,gy,p.z,ry);
  const tex=farmTextTex(360,512,(g,w,h)=>{ g.fillStyle='#e6e2d8'; g.fillRect(0,0,w,h); g.strokeStyle='#4a4b48'; g.lineWidth=8; g.strokeRect(4,4,w-8,h-8); g.fillStyle='#4d6a5c'; g.textAlign='center';
    const T=['AZ 1849 ÉVI APRIL HÓ 19-KÉN','NAGY-SALLÓNÁL','VIVOTT CSATÁBAN MEGSEBESÜLT','ʼS LÉVÁN ELHALT HONVÉDEK','EMLÉKÉRE ÁLLITÁK','LÉVA HÖLGYEI','1871-ÉVBEN','Csatájok a védelmezett','Népjog csatája volt,','Melyet szent eskü, szent kötés','Ellen zsarnok tiport.'];
    T.forEach((s,k)=>{ g.font=(k===1||k===6? 'bold 26px' : k>6? 'italic 21px' : '20px')+' serif'; g.fillText(s,w/2,52+k*42,w-36); }); });
  const d=farmDecal(tex,.72,1.05,0,1.42,.485,0); G.add(d); artBarrier(p.x,p.z,1.5,1.5,-ry,'vm-obelisk',gy+5.4);
}

// prícestné kríže a božie muky – poloha z OSM, jednoduchý miestny tvar (odhad); v budove a na ceste sa nestavajú
function vmBuildCrosses(){
  const stone=vmMat('cs',0xa8a294), wood=vmMat('cw',0x6b4a30), iron=vmMat('iron',0x35383a), fig=vmMat('cf',0xc9c5ba), white=vmMat('white',0xf1efe8), tile=vmMat('ct',0x94472f), niche=vmMat('cn',0x4d5f78), q=[];
  for(const c of VM_CROSSES){ const p=vmLL(c); let nr=nearestRoad(p.x,p.z), fx=0, fz=1;
    if(nr){ const d=Math.hypot(p.x-nr.x,p.z-nr.z)||1, need=nr.seg.hw+1.6; fx=(nr.x-p.x)/d; fz=(nr.z-p.z)/d; if(d<need){ p.x-=fx*(need-d); p.z-=fz*(need-d); } }     // bod tesne pri ceste posunúť na krajnicu
    q.length=0; WORLD.bldGrid.query(p.x,p.z,q); if(q.some(b=>b.pts && pointInPoly(p.x,p.z,b.pts))) continue;
    const P=farmParts(), k=c[2]; let top=3.4;
    if(k==='k'){ P.box(white,1.0,.4,.95,0,.05,0); P.box(white,.8,2.1,.75,0,1.15,0); P.box(niche,.46,.72,.03,0,1.6,.37); P.box(fig,.13,.48,.05,0,1.52,.385); P.geo(new THREE.ConeGeometry(.75,.6,4).rotateY(Math.PI/4),tile,0,2.5,0); P.box(iron,.04,.45,.04,0,2.98,0); P.box(iron,.24,.04,.04,0,3.05,0); top=3; }
    else { const m= k==='w'? wood : k==='m'? iron : stone, t= k==='m'? .09 : .17, y0= k==='w'? -.3 : 1.15, yt= k==='w'? 3.7 : 3.4, ya=yt-.65;
      if(k!=='w'){ P.box(stone,1.0,.45,.8,0,.05,0); P.box(stone,.68,.85,.52,0,.68,0); P.box(stone,.8,.1,.62,0,1.12,0); }
      P.box(m,t,yt-y0,t,0,(yt+y0)/2,0); P.box(m,1.25,t,t,0,ya,0);
      const z=t/2+.05; P.box(fig,.12,.5,.08,0,ya-.22,z); P.box(fig,.08,.45,.07,0,ya-.66,z); P.geo(new THREE.SphereGeometry(.075,7,5),fig,0,ya+.1,z+.02); P.rod(fig,.028,[0,ya-.03,z],[-.5,ya+.04,z],4); P.rod(fig,.028,[0,ya-.03,z],[.5,ya+.04,z],4); }
    const gy=groundH(p.x,p.z); vmPut(P,p.x,gy,p.z,Math.atan2(fx,fz)); artBarrier(p.x,p.z,.8,.8,0,'vm-kriz'+(VM.n++),gy+top); }
}
function vmBuild(){ for(const f of [vmBuildKalvaria,vmBuildSynagoga,vmBuildBoros,vmBuildDrexler,vmBuildCb,vmBuildAtms,vmBuildNepomuk,vmBuildObelisk,vmBuildCrosses]){ try{ f(); }catch(e){ console.warn('Pamätihodnosti '+f.name+': '+e.message); } } }
