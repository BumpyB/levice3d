'use strict';
// Sídliská Levíc: opravy zástavby (dáta data/estates.js z tools/estates.py), farby blokov, schodiskové veže a krčma Varadero.
//  • Preč idú budovy, ktoré už nestoja (tráva na ortofote 2023) a parkoviská omylom označené v OSM ako budova; pribudli školy
//    a domy s átriom (OSM relácie) a výšky panelákov, ktoré v lidare chýbajú – predtým mali predvolených 5 podlaží („zarezané“).
//  • Farby Vinohradov podľa fotiek z Commons (2013 – 2014): spodok biely, horné tri podlažia bordové / okrové; bloky bez fotky sú ODHAD.
//    Farby ostatných sídlisk: palety zo štyroch fotiek (Saratovská, Perec), priradenie k blokom je ODHAD.
//  • Schodiskové veže: výstupky na pôdoryse OSM (3 × 2 m), podľa fotiek prečnievajú asi 2,6 m nad strechu.
//  • Varadero (Hlboká 34): pôdorys OSM, výška LLS, strecha, terasa so stolmi a živý plot z ortofota; fasáda a nápis sú ODHAD.
const EST={ D:null, gone:null, add:0, groups:0, towers:0, top:2.6, c:new THREE.Color(), c2:new THREE.Color() };
function estData(){ if(!EST.D){ EST.D=window.LEVICE_ESTATES||{ gone:[], lv:{}, kind:{}, add:[] }; EST.gone=new Set(EST.D.gone.map(String).concat(KPX_LLS)); } return EST.D; }
function estGone(id){ estData(); return EST.gone.has(String(id)); }
// pred priradením LLS (buildWorld): vyhodí zbúrané budovy, opraví typy, pridá budovy s átriom
function estPatchOsm(L){ const D=estData();
  for(let i=L.length-1;i>=0;i--){ const b=L[i]; if(EST.gone.has(String(b.id))){ L.splice(i,1); continue; } if(D.kind[b.id]) b.kind=D.kind[b.id]; }
  const has=new Set(L.map(b=>b.id));
  for(const a of D.add){ if(has.has(a.id)) continue; const pts=a.p.map(q=>({ x:q[0], z:q[1] })); if(polyArea(pts)<0) pts.reverse(); const c=centroid(pts), area=Math.abs(polyArea(pts));
    L.push({ pts, cx:c.x, cz:c.z, area, levels:a.lv||(area>350? 4:2), lv:a.lv, kind:a.k, name:a.n||null, historic:null, type:a.k==='apartments'?'apt':'house', id:a.id, man:null, tower:null, hgt:0, atrium:true }); EST.add++; } }
// po priradení LLS: výšky panelákov, ktoré lidar nemá
function estPatchHeights(L){ const D=estData(); mzdBlockHeight(L);      // blok vedľa budovy s mozaikou (mosaic-house.js)
  for(const b of L){ const v=D.lv[b.id]; if(!v || b.lid) continue; b.lv=v[0]; b.levels=v[0]; if(v[1]) b.lid={ h:v[1], rs:'flat', rh:0, across:false, towers:[] }; } }

/* ---------- farby ---------- */
// [spodok, vrch, podiel spodku, veža, štít]
const EST_VIN_PAL={ bordo:[0xeceae4,0x7c2b35,.62], okr:[0xefede6,0xb9854a,.6], zlta:[0xf3f1ea,0xd9a441,.62], tyrkys:[0xf0dd95,0x86c5b6,.7], oranz:[0xf3e6b8,0xf0d48a,.6,0xe8661f] };
const EST_VIN={ 124093966:'bordo', 124093969:'bordo', 124093971:'bordo', 124209662:'bordo', 124209646:'bordo', 124209608:'bordo',   // podľa fotiek
  124209681:'okr', 144189539:'okr', 124093970:'zlta', 124093965:'zlta', 124093948:'zlta', 124209595:'okr', 124209610:'tyrkys', 124209628:'okr', 124209615:'oranz' };
const EST_PITCH={ 124209783:[0xebe6d6,0x3d4a5e], 124209799:[0xebe6d6,0x3d4a5e], 124209652:[0xf1eee6,0x3d4a5e], 124209659:[0xf1eee6,0x5d4a43] };   // bytovky so šikmou strechou (farby striech z ortofota)
const EST_PAL=[[0xf0e8b8,0xb9b08e,.86],[0xf3f1ec,null,0,null,0x8c313b],[0xf1e1b4,0xeab596,.72],[0xd2d8dd,0x95a9bf,.8],[0xf3dc93,0xa3c283,.6],[0xf4f2ec,0xe0923f,.88],[0xe3e1da,null,0],[0xf2efe6,0xc7705f,.8],[0xdedfdb,0x9b8fa9,.7]];
function estTouch(b,c){ let n=0; const T=(P,Q)=>{ for(const p of P) for(let i=0;i<Q.length;i++){ const a=Q[i], e=Q[(i+1)%Q.length]; if(pointSegDist(p.x,p.z,a.x,a.z,e.x,e.z)<1.3){ n++; break; } } }; T(b.pts,c.pts); T(c.pts,b.pts); return n>1; }
// podlhovastá budova nižšia než 9,5 m (LLS) nie je panelák s loggiami: v priemyselnej zóne hala, inde obyčajný dom (škôlka, dielňa, sociálka);
// v zóne je halou aj budova do 13 m – okrem úzkej viacpodlažnej, to je administratíva a okná jej ostanú
function estLowKinds(){ const Z=WORLD.parks.filter(p=>/^(industrial|commercial|railway|garages|military)$/.test(p.kind||'')).map(p=>{ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const q of p.pts){ x0=Math.min(x0,q.x); x1=Math.max(x1,q.x); z0=Math.min(z0,q.z); z1=Math.max(z1,q.z); } return { p:p.pts, x0, x1, z0, z1 }; });
  for(const b of WORLD.buildings){ if(!b.pts || b.custom || b.noRender || !b.lid || b.lid.h>=13 || b.kind!=='yes') continue;
    const o=b.obb; if(!o && b.area>=260) b.obb=footprintOBB(b.pts,b.area);   // rozmery sa inak počítajú až pri stavaní dlaždice a bez nich buildingStyle podlhovastú budovu nespozná
    const st=buildingStyle(b,BLD_CEN)[0]; b.obb=o; if(st!=='panel') continue;
    const ind=Z.some(z=>b.cx>z.x0 && b.cx<z.x1 && b.cz>z.z0 && b.cz<z.z1 && pointInPoly(b.cx,b.cz,z.p)); if(b.lid.h>=9.5 && (!ind || b.lv>=3 && b.area>=200 && estWing(b)<17)) continue;
    b.kind=ind? 'warehouse' : 'house'; EST.low=(EST.low||0)+1; } }
// šírka krídla z plochy a obvodu – pôdorys v tvare L má široký obalový obdĺžnik, hoci krídla sú úzke
function estWing(b){ const p=b.pts; let s=0; for(let i=0;i<p.length;i++){ const c=p[(i+1)%p.length]; s+=Math.hypot(c.x-p[i].x,c.z-p[i].z)/2; } const D=s*s-4*b.area; return D>0? (s-Math.sqrt(D))/2 : Math.sqrt(b.area); }
// skutočné farby striech z ortofota (data/roof-colors.js); trochu tmavšie, ortofoto je presvetlené
function estRoofs(){ const R=window.LEVICE_ROOFS; if(!R) return; let n=0; for(const b of WORLD.buildings){ const s=R[b.id]; if(!s || b.roofHex!==undefined || b.custom) continue; const v=k=>Math.round(parseInt(s[k],16)*17*.9); b.roofHex=v(0)<<16|v(1)<<8|v(2); n++; } EST.roofs=n; window.LEVICE_ROOFS=null; }
// farby po celých blokoch (dotýkajúce sa sekcie), nie po jednotlivých pôdorysoch
function estatesMark(){ estLowKinds();
  const v=project(VINOHRADY.lat,VINOHRADY.lon), P=WORLD.buildings.filter(b=>b.pts && !b.noRender && !b.custom && b.wallHex===undefined && buildingStyle(b,BLD_CEN)[0]==='panel');
  const G=new Map(), key=(x,z)=>Math.floor(x/60)+','+Math.floor(z/60), seen=new Set(); for(const b of P){ const k=key(b.cx,b.cz); (G.get(k)||G.set(k,[]).get(k)).push(b); }
  const near=b=>{ const o=[], i=Math.floor(b.cx/60), j=Math.floor(b.cz/60); for(let a=-2;a<=2;a++) for(let c=-2;c<=2;c++) for(const q of G.get((i+a)+','+(j+c))||[]) if(q!==b && !seen.has(q) && Math.hypot(q.cx-b.cx,q.cz-b.cz)<95) o.push(q); return o; };
  for(const s of P){ if(seen.has(s)) continue; seen.add(s); const grp=[s]; for(let i=0;i<grp.length;i++) for(const q of near(grp[i])) if(estTouch(grp[i],q)){ seen.add(q); grp.push(q); }
    EST.groups++; const h=hashStr(grp.map(b=>String(b.id)).sort()[0]), vin=Math.hypot(s.cx-v.x,s.cz-v.z)<VINOHRADY.r;
    for(const b of grp){ const lv=b.lid? Math.round(b.lid.h/3) : b.lv||5; let S=null;
      if(EST_PITCH[b.id]){ b.wallHex=EST_PITCH[b.id][0]; b.roofHex=EST_PITCH[b.id][1]; continue; }
      if(vin){ if(lv<7) continue; S=EST_VIN_PAL[EST_VIN[b.id]||(h&1? 'bordo' : 'okr')]; }
      else if(lv>=5) S=EST_PAL[(h>>>3)%EST_PAL.length];
      if(!S) continue;
      b.wallHex=S[0]; if(S[1]!==null && S[1]!==undefined){ b.wallHex2=S[1]; b.split2=S[2]; } if(S[3]) b.twrHex=S[3]; if(S[4]) b.gableHex=S[4]; } }
  for(const b of P){ const lv=b.lid? b.lid.h/3 : b.lv||0; if(lv>=6 && b.pts.length>=8) estTowers(b); }
  estRoofs();
  console.log('Sídliská: '+P.length+' panelákov v '+EST.groups+' blokoch, '+EST.towers+' schodiskových veží, '+EST.gone.size+' budov preč, '+EST.add+' s átriom pridaných, '+EST.low+' nízkych budov nie je panelák, '+EST.roofs+' striech z ortofota');
}

/* ---------- schodiskové veže ---------- */
// výstupok na obryse: von 1,2–3,2 m, pozdĺž 2,2–4,6 m, dnu – v b.twr je pre každú z troch stien jej poradie, v b.stairs celé veže
function estTowers(b){ const p=b.pts, n=p.length, T=[], W=new Map(), d=(i,j)=>{ const a=p[(i+n)%n], c=p[(j+n)%n]; return { x:c.x-a.x, z:c.z-a.z, L:Math.hypot(c.x-a.x,c.z-a.z) }; };
  for(let i=0;i<n;i++){ const e=d(i,i+1), f=d(i+1,i+2), g=d(i+2,i+3); if(e.L<1.2||e.L>3.4||g.L<1.2||g.L>3.4||f.L<2.2||f.L>4.8) continue;
    if(Math.abs(e.x*f.x+e.z*f.z)>.3*e.L*f.L || (e.x*g.x+e.z*g.z)>-.85*e.L*g.L) continue;
    if((f.z*e.x-f.x*e.z)<0) continue;                         // výklenok dovnútra nie je veža (obrys ide kladným smerom, normála von je (dz,−dx))
    if(W.has(i)||W.has((i+1)%n)||W.has((i+2)%n)) continue;
    const t={ a:p[i], b:p[(i+1)%n], c:p[(i+2)%n], d:p[(i+3)%n], ex:e.x/e.L, ez:e.z/e.L }; T.push(t); for(let k=0;k<3;k++) W.set((i+k)%n,{ t, k }); }
  if(T.length){ b.twr=W; b.stairs=T; EST.towers+=T.length; } }
// stena veže: hladká, v čele okienka podestí, dole vchod so strieškou
function estTowerWall(b,bucket,w,a,c,L,n,y0,yG,gf,yS,yT,fh,lv,wall,w2){ const B=bucket(b,M_FLAT), top=yT+EST.top, C=EST.c, hi=b.twrHex? C.setHex(b.twrHex) : w2||wall;
  if(yS>y0 && !b.twrHex && w2) { bWallQuad(B,a,c,y0,yS,L/4,.1,.1+(yS-y0)/8,n,wall); bWallQuad(B,a,c,yS,top,L/4,.1,.1+(top-yS)/8,n,hi); } else bWallQuad(B,a,c,y0,top,L/4,.1,.1+(top-y0)/8,n,hi);
  if(w.k!==1 || BD.lite) return;
  const ux=(c.x-a.x)/L, uz=(c.z-a.z)/L, mx=(a.x+c.x)/2, mz=(a.z+c.z)/2, quad=(hw,ya,yb,off,hex)=>{ EST.c2.setHex(hex); bWallQuad(B,{ x:mx-ux*hw+n[0]*off, z:mz-uz*hw+n[2]*off },{ x:mx+ux*hw+n[0]*off, z:mz+uz*hw+n[2]*off },ya,yb,.1,.1,.12,n,EST.c2); };
  for(let k=1;k<lv;k++){ const y=yG+(k-1)*fh-.35; quad(.62,y-.06,y+1.02,.02,0xe9e9e4); quad(.54,y,y+.94,.035,0x4b5c6b); }                                    // okno medzipodesty
  const gy=Math.max(y0+.6, groundH(mx+n[0],mz+n[2])); quad(.95,gy,gy+2.25,.03,0x5c4a3c); quad(.8,gy+.1,gy+2.1,.045,0x39454e);
  EST.c2.setHex(0xb9bab6); bdBox(B,mx+n[0]*.65,mz+n[2]*.65,ux,uz,1.35,.65,gy+2.42,gy+2.56,EST.c2,{ under:true }); }
// časť veže nad strechou: zadná a bočné steny a vrch (2,2 m dovnútra od čela budovy)
function estTowerRoof(b,bucket,yT,wall,w2){ const B=bucket(b,M_FLAT), y1=yT+EST.top, C=b.twrHex? EST.c.setHex(b.twrHex) : w2||wall;
  for(const t of b.stairs){ const q=(p,s)=>({ x:p.x-t.ex*s, z:p.z-t.ez*s }), A=q(t.a,2.2), D=q(t.d,2.2), S=(u,v)=>{ const dx=v.x-u.x, dz=v.z-u.z, L=Math.hypot(dx,dz)||1; bWallQuad(B,u,v,yT-.05,y1,L/4,.1,.35,[dz/L,0,-dx/L],C); };
    S(t.d,D); S(D,A); S(A,t.a); EST.c2.setHex(0x8d9092); const Q=[A,t.b,t.c,D], u=[.1,.1], z=[0,1,0], p=Q.map(o=>[o.x,y1,o.z]), T=(i,j,k)=>{ const s=(p[j][2]-p[i][2])*(p[k][0]-p[i][0])-(p[j][0]-p[i][0])*(p[k][2]-p[i][2]); s>0? bTri(B,p[i],p[j],p[k],z,u,u,u,EST.c2) : bTri(B,p[i],p[k],p[j],z,u,u,u,EST.c2); }; T(0,1,2); T(0,2,3); } }
// štít paneláka je bez okien (dlhé strany majú okná a loggie)
function estGable(b,n,L,hs){ const o=b.obb; return !!(o && L>6 && o.a>o.b*1.25 && Math.abs(n[0]*o.ux+n[2]*o.uz)>.93 && (b.twr || hs%3)); }

/* ---------- krčma Varadero ---------- */
const VAR={ id:285180209, b:null, F:0 };
function varMark(){ const b=WORLD.buildings.find(q=>q.id===VAR.id); if(!b || b.custom) return; b.custom='varadero'; VAR.b=b; let g=-1e9; for(const p of b.pts) g=Math.max(g,groundH(p.x,p.z)); VAR.F=g+.12; b.yT=VAR.F+3.1; }
function varClear(){ if(VAR.b) artClear(VAR.b.cx,VAR.b.cz,13); }
function varBuild(){ const b=VAR.b; if(!b) return;
  // rohy: 0 = SZ-západ … podľa OSM; os u pozdĺž dlhej strany (JZ → SV), v = na juhovýchod k terase
  const p=b.pts, f=biedFrame(p[2],p[1]), K=biedKit(f,VAR.F), L=f.L, D=Math.hypot(p[3].x-p[2].x,p[3].z-p[2].z);   // x pozdĺž terasy, z = od budovy k terase
  const M=(c,o)=>{ const m=new THREE.MeshLambertMaterial(Object.assign({ color:c },o||{})); return m; };
  const wall=M(0xe9dcc0), base=M(0x8f6a4a), wood=M(0x6f4a2e), wood2=M(0x8a6040), red=M(0xb8402f), redD=M(0x8e2f24), slab=M(0xaaa79f), white=M(0xf2efe8), green=M(0x2f5a30), dark=M(0x2b2f33);
  K.box(wall,0,L,-.6,3.0,-D,0); K.box(base,-.03,L+.03,-.6,.55,-D-.03,.03);
  // sedlová strecha s hrebeňom pozdĺž, presah 0,6 m (nad terasou 1 m)
  const s=new THREE.Shape([[-D-.6,2.85],[1.0,2.85],[1.0,2.98],[-D/2+.4,4.45],[-D-.6,2.98]].map(q=>new THREE.Vector2(q[0],q[1]))), g=new THREE.ExtrudeGeometry(s,{ depth:L+1.2, bevelEnabled:false }); g.rotateY(-Math.PI/2); g.translate(L+.6,0,0); K.add(g,red,0,0,0);
  K.box(redD,-.62,L+.62,4.4,4.54,-D/2+.25,-D/2+.55); K.box(M(0xa3553f),L*.22,L*.22+.5,3.4,5.0,-D*.35-.5,-D*.35);   // hrebenáč a komín
  // okná a dvere na terasu
  const win=(g,W,H)=>{ g.fillStyle='#f4f1ea'; g.fillRect(0,0,W,H); if(typeof glassRect==='function') glassRect(g,W*.06,H*.08,W*.88,H*.84); else { g.fillStyle='#39464f'; g.fillRect(W*.06,H*.08,W*.88,H*.84); } g.fillStyle='#f4f1ea'; g.fillRect(W*.48,H*.08,W*.04,H*.84); };
  const pl=(w,h,x,y,z,ry,draw,basic)=>{ const m=shPlane(w,h,draw,false,90,basic); m.position.set(x,y,z); m.rotation.y=ry; K.G.add(m); return m; };
  for(const x of [2,4.6,10.4,13]) if(x<L-1) pl(1.7,1.25,x,1.75,.03,0,win);
  for(const x of [3,6.5,10,13]) if(x<L-1) pl(1.3,1.0,x,1.85,-D-.03,Math.PI,win);
  pl(1.5,2.2,L/2,1.12,.04,0,(g,W,H)=>{ g.fillStyle='#5a3a24'; g.fillRect(0,0,W,H); g.fillStyle='#3b4a52'; g.fillRect(W*.1,H*.08,W*.36,H*.5); g.fillRect(W*.54,H*.08,W*.36,H*.5); g.fillStyle='#d8c9a0'; g.fillRect(W*.47,H*.55,W*.02,H*.06); });
  // nápis (názov podľa stránky podniku, vzhľad je odhad)
  const sign=(g,W,H)=>{ g.fillStyle='#1d3d2c'; g.fillRect(0,0,W,H); g.strokeStyle='#e6b84a'; g.lineWidth=H*.05; g.strokeRect(H*.06,H*.06,W-H*.12,H-H*.12); g.fillStyle='#f4e6bd'; g.textAlign='center'; g.textBaseline='middle'; g.font='bold '+(H*.46|0)+'px Georgia,serif'; g.fillText('VARADERO',W/2,H*.42); g.font='italic '+(H*.2|0)+'px Georgia,serif'; g.fillText('u Pištu N.2',W/2,H*.78); };
  pl(5.2,1.0,L/2,2.42+.55,1.06,0,sign); pl(4.4,.95,-.05,2.1,-D/2,-Math.PI/2,sign);
  // terasa: dlažba, trámy, stoly s lavicami, živý plot
  K.box(slab,-.4,L+.4,-.5,-.02,0,4.4); for(let x=.4;x<L;x+=3.3) K.box(wood,x-.07,x+.07,0,2.75,3.6,3.74); K.box(wood,.2,L-.2,2.7,2.84,3.55,3.79);
  for(let x=1.6;x<L-1;x+=2.6){ if(Math.abs(x-L/2)<1.2) continue; K.box(wood2,x-.8,x+.8,.7,.76,1.9,2.6); for(const z of [1.45,3.05]) K.box(wood2,x-.8,x+.8,.42,.47,z-.15,z+.15); for(const q of [-.65,.65]) K.box(wood,x+q-.05,x+q+.05,0,.7,2.0,2.5); }
  for(let x=0;x<L;x+=1.05){ const h=1.5+((x*7.3)%1)*.35; K.add(new THREE.ConeGeometry(.5,h,7),green,x+.3,h/2-.05,4.9); }
  K.box(white,L+.05,L+.12,1.1,1.9,-3.2,-2.4); K.box(dark,L+.12,L+.14,1.2,1.8,-3.1,-2.5);      // skrinka plynu na štíte
}
