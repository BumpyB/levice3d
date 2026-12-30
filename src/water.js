'use strict';
// Levice 3D – vodné hladiny: Hron, jazerá a nádrže (siete z OSM plôch) a potoky/kanály (pásy po teréne) + vlny v shaderi.
// Hron: hladina naprieč vodorovná, pozdĺž toku klesá (z výšok brehu, len smerom dole po prúde). Jazerá: jedna rovná hladina.
// Pod plochami je terén vyhĺbený (koryto), brehy hladinu samé orežú. Potoky majú koryto: otvor v textúre terénu a pod ním svahy a hladina (dlaždice).
// Vlny = súčet sínusov v súradniciach toku (u po prúde, v naprieč) – vzorec sa dá vyladiť v Desmose:
// h(u,v,t) = Σ A·sin(k·(d_u·(u − c·t) + d_v·v) − ω·t), ω = √(9,81·k); shader berie len deriváciu (normálu), c = rýchlosť prúdu.
const WATER={ meshes:[], mat:null, matLine:null, uTime:{ value:0 }, recs:[], lines:[] };
const WATER_FLOW={ hron:.9, line:.5, lake:.02 };   // rýchlosť prúdu [m/s] – dĺžka vektora smeru v atribúte aFlow
const WATER_WIND=[.94,.34];                         // smer vĺn na jazerách (vietor)

// os Hrona zreťazená po prúde (OSM waterway ide v smere toku)
function waterHronAxis(){
  const rv=WORLD.waters.filter(w=>w.kind==='river' && /Hron/.test(w.name||'')); if(!rv.length) return null;
  const ends=new Set(rv.map(w=>{ const e=w.pts[w.pts.length-1]; return Math.round(e.x)+','+Math.round(e.z); }));
  let pts=[];   // z každého úseku, do ktorého nič nevteká, reťaz po prúde – najdlhšia je hlavný tok (nie bočné rameno)
  for(const st of rv.filter(w=>!ends.has(Math.round(w.pts[0].x)+','+Math.round(w.pts[0].z)))){
    const P=st.pts.slice(), used=new Set([st]);
    for(;;){ const e=P[P.length-1];
      const nx=rv.find(w=>!used.has(w) && Math.hypot(w.pts[0].x-e.x,w.pts[0].z-e.z)<1); if(!nx) break;
      used.add(nx); P.push(...nx.pts.slice(1)); }
    if(P.length>pts.length) pts=P; }
  if(pts.length<2) return null;
  const s=[0]; for(let i=1;i<pts.length;i++) s.push(s[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));
  return { pts, s, len:s[s.length-1] };
}
// najbližší bod osi: staničenie s a smer toku
function waterAxisNear(A,x,z){
  let best=1e18, bs=0, fx=1, fz=0;
  for(let i=1;i<A.pts.length;i++){ const a=A.pts[i-1], b=A.pts[i];
    const ex=Math.max(Math.min(a.x,b.x)-x,0,x-Math.max(a.x,b.x)), ez=Math.max(Math.min(a.z,b.z)-z,0,z-Math.max(a.z,b.z));
    if(ex*ex+ez*ez>=best) continue;   // obdĺžnik úseku je ďalej ako doterajší najbližší
    const dx=b.x-a.x, dz=b.z-a.z, L2=dx*dx+dz*dz||1;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/L2)), px=a.x+dx*t-x, pz=a.z+dz*t-z, d=px*px+pz*pz;
    if(d<best){ best=d; const L=Math.sqrt(L2); bs=A.s[i-1]+t*L; fx=dx/L; fz=dz/L; } }
  return { s:bs, d:Math.sqrt(best), fx, fz };
}
// súradnice toku pre vlny: u = staničenie po prúde, v = vzdialenosť od osi (vľavo +) – spojité naprieč trojuholníkmi
function waterFlowUV(A,x,z){ const a=waterAxisNear(A,x,z); let i=1; while(i<A.s.length-1 && A.s[i]<a.s) i++;
  const p=A.pts[i-1], sx=p.x+a.fx*(a.s-A.s[i-1]), sz=p.z+a.fz*(a.s-A.s[i-1]);
  return { a, v:(x-sx)*a.fz-(z-sz)*a.fx };
}
// výšky brehu: body obrysu každých `step` m
function waterBankSamples(pts, step, fn){
  for(let i=0;i<pts.length;i++){ const p=pts[i], q=pts[(i+1)%pts.length], n=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/step));
    for(let k=0;k<n;k++){ const x=p.x+(q.x-p.x)*k/n, z=p.z+(q.z-p.z)*k/n; fn(x,z,groundH(x,z)); } }
}
function waterBBox(pts){ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(const p of pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); }
  return [x0,x1,z0,z1]; }
// ostrovy plochy (a.holes z world.js – vnútorné obrysy multipolygónu): bod na ostrove nie je voda
function waterInHoles(a,x,z){
  if(!a.holes) return false;
  const H=a.holesPB||(a.holesPB=a.holes.map(h=>({ pb:polyBands(h,5), bb:waterBBox(h) })));
  for(const h of H) if(x>=h.bb[0] && x<=h.bb[1] && z>=h.bb[2] && z<=h.bb[3] && pointInPolyBands(x,z,h.pb)) return true;
  return false;
}
function waterInRec(r,x,z){ return pointInPolyBands(x,z,r.pb) && !waterInHoles(r.a,x,z); }
// koryto/dno: uzly terénu vnútri plochy znížené na yFn(x,z) – mestský DMR (8 m) aj terén okolia (25 m); vráti počet uzlov
// a = plocha (ostrovy a.holes sa nevyhlbujú – uzly na ostrove sa naopak zdvihnú na lift(x,z), aby ich hladina nezaliala)
function waterCarve(pts, yFn, a, lift){
  const [x0,x1,z0,z1]=waterBBox(pts); let n=0;
  const grid=(G,nx,nz,skip)=>{ const S=G.step, PB=polyBands(pts,S);
    const i0=Math.max(0,Math.ceil((x0-G.x0)/S)), i1=Math.min(nx-1,Math.floor((x1-G.x0)/S)), j0=Math.max(0,Math.ceil((z0-G.z0)/S)), j1=Math.min(nz-1,Math.floor((z1-G.z0)/S));
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=G.x0+i*S, z=G.z0+j*S;
      if(skip(x,z) || !pointInPolyBands(x,z,PB)) continue;
      const k=j*nx+i;
      if(a && waterInHoles(a,x,z)){ if(lift){ const y=lift(x,z); if(G.H[k]<y) G.H[k]=y; } continue; }
      const y=yFn(x,z); if(G.H[k]>y){ G.H[k]=y; n++; } } };
  const inCity=(x,z)=>Math.abs(x)<WORLD_HALF && Math.abs(z)<WORLD_HALF;
  if(DEM.ok) grid(DEM, DEM.n, DEM.n, (x,z)=>!inCity(x,z));
  if(RDEM.ok) grid(RDEM, RDEM.nx, RDEM.nz, (x,z)=>DEM.ok && inCity(x,z));
  return n;
}

// pred stavbou mostov a dlaždíc (main.js po initRegionDEM): hladiny plôch a vyhĺbené koryto/dno v teréne.
// WATER.recs: { a (plocha), y(x,z) hladina, uv(x,z) → [fx,fz,u,v], sink (okraj pod terén) }
function waterPrepare(){
  const W=WORLD, A=waterHronAxis(), hron=new Set(); let carved=0;
  if(A){
    const BIN=50, nb=Math.ceil(A.len/BIN)+1;
    // plochy patriace k Hronu: os prechádza plochou, alebo je jej obrys do 150 m od osi (rieka, vodné dielo, ramená)
    for(const a of W.waterAreas){ if(a.pts.length<3) continue;
      let ok=A.pts.some(p=>pointInPoly(p.x,p.z,a.pts));
      if(!ok && /^(river|reservoir|oxbow)$/.test(a.kind)) for(let i=0;i<a.pts.length && !ok;i+=Math.max(1,a.pts.length>>4)) ok=waterAxisNear(A,a.pts[i].x,a.pts[i].z).d<150;
      if(ok) hron.add(a); }
    // výška hladiny pozdĺž toku z výšok brehu (body obrysu každých 10 m): 40. percentil v okne ±100 m − 30 cm,
    // potom nesmie stúpať po prúde (prah vodného diela = skok nadol)
    const bankS=Array.from({length:nb},()=>[]);
    for(const a of hron) waterBankSamples(a.pts,10,(x,z,h)=>{ const ax=waterAxisNear(A,x,z); if(ax.d<400) bankS[Math.min(nb-1,Math.max(0,Math.round(ax.s/BIN)))].push(h); });
    const lvl=new Float32Array(nb);
    for(let b=0;b<nb;b++){ let v=[]; for(let r=2;r<40 && v.length<6;r+=2){ v=[]; for(let j=Math.max(0,b-r);j<=Math.min(nb-1,b+r);j++) v.push(...bankS[j]); }
      v.sort((p,q)=>p-q); lvl[b]=(v.length? v[Math.floor(v.length*.4)] : (b? lvl[b-1]+.3 : 0))-.3; }
    for(let b=1;b<nb;b++) lvl[b]=Math.min(lvl[b],lvl[b-1]);
    const lvlAt=s=>{ const f=Math.max(0,Math.min(nb-1.001,s/BIN)), i=f|0; return lvl[i]+(lvl[i+1]-lvl[i])*(f-i); };
    const memo=new Map(), fu=(x,z)=>{ const k=x+','+z; let r=memo.get(k); if(!r){ r=waterFlowUV(A,x,z); memo.set(k,r); } return r; };   // vrchol je spoločný ~6 trojuholníkom
    const y=(x,z)=>lvlAt(fu(x,z).a.s), uv=(x,z)=>{ const r=fu(x,z), c=WATER_FLOW.hron; return [r.a.fx*c, r.a.fz*c, r.a.s, r.v]; };
    // koryto 2 m pod hladinu (auto v strede rieky utopí – waterCarTick) – terén 25 m má rieku len ako plytké V a brehy by hladinu prekryli v širokých pásoch
    for(const a of hron){ carved+=waterCarve(a.pts,(x,z)=>lvlAt(waterAxisNear(A,x,z).s)-2.0, a, (x,z)=>lvlAt(waterAxisNear(A,x,z).s)+.3); WATER.recs.push({ a, y, uv, sink:true }); }
    WATER.axis=A; WATER.lvlAt=lvlAt;
  }
  // jazerá, nádrže, štrkoviská, rybníky: rovná hladina = 30. percentil výšok brehu − 20 cm, dno 1 m pod ňou.
  // Jazierko pod 3 000 m² (zopár uzlov mriežky 25 m) sa vyhĺbiť nedá – hladina tesne nad najvyšším bodom, okraj sa nezapúšťa.
  // Ak by po vyhĺbení terén prekrýval viac ako 20 % hladiny (medzi uzlami), hladina sa zdvihne na 80. percentil terénu vnútri.
  const [wx,wz]=WATER_WIND;
  for(const a of W.waterAreas){ if(hron.has(a) || a.pts.length<3) continue;
    const bank=[]; waterBankSamples(a.pts,5,(x,z,h)=>bank.push(h)); bank.sort((p,q)=>p-q);
    let L=bank[Math.floor(bank.length*.3)]-.2, n=0;
    const inner=()=>{ const [x0,x1,z0,z1]=waterBBox(a.pts), PB=polyBands(a.pts,5), H=[];
      for(let x=x0+2.5;x<x1;x+=5) for(let z=z0+2.5;z<z1;z+=5) if(pointInPolyBands(x,z,PB) && !waterInHoles(a,x,z)) H.push(groundH(x,z));   // ostrovy nie
      return H.sort((p,q)=>p-q); };
    if(Math.abs(polyArea(a.pts))>=3000){ n=waterCarve(a.pts,()=>L-1.0, a, ()=>L+.3); carved+=n; }
    const H=inner();
    if(!n) L=Math.max(bank[bank.length-1], H.length? H[H.length-1] : -1e9)+.05;
    else if(H.length && H.filter(h=>h<L).length<.8*H.length) L=H[Math.floor(H.length*.8)]+.05;
    const cx=a.pts.reduce((s,p)=>s+p.x,0)/a.pts.length, cz=a.pts.reduce((s,p)=>s+p.z,0)/a.pts.length, c=WATER_FLOW.lake;
    WATER.recs.push({ a, y:()=>L, uv:(x,z)=>[wx*c, wz*c, (x-cx)*wx+(z-cz)*wz, (x-cx)*wz-(z-cz)*wx], sink:n>0, level:L });
  }
  WATER.carved=carved;
}

function buildWater(){
  const W=WORLD; if(!WATER.recs.length && !W.waters.length) return;
  // trojuholníky plôch rozdelené na hrany ≤ 30 m (hladina Hrona klesá pozdĺž toku), zoradené po dlaždiciach (kreslia sa, až keď dlaždica stojí)
  const cells=new Map();
  // e* = hrana leží na obryse plochy (aj jej polovice) – vrcholy na obryse idú pod terén, okraj hladiny tak nikde nevisí nad nízkym brehom
  const mid=(p,q,e)=>({ x:(p.x+q.x)/2, z:(p.z+q.z)/2, b:e, r:p.r });
  for(const rec of WATER.recs){
    const a=rec.a; a.wmesh=true;   // textúra zeme (scene.js) tu namiesto modrej kreslí breh
    const emit=(p,q,s)=>{ const cx=(p.x+q.x+s.x)/3, cz=(p.z+q.z+s.z)/3;
      if(cx<W.minX || cx>W.maxX || cz<W.minZ || cz>W.maxZ) return;
      const t=tileAt(cx,cz); let L=cells.get(t); if(!L){ L=[]; cells.set(t,L); } L.push(p,q,s); };
    const split=(p,q,s,eab,ebc,eca,d)=>{ const ab=Math.hypot(q.x-p.x,q.z-p.z), bc=Math.hypot(s.x-q.x,s.z-q.z), ca=Math.hypot(p.x-s.x,p.z-s.z), m=Math.max(ab,bc,ca);
      if(m<=30 || d>12){ emit(p,q,s); return; }
      if(m===ab){ const o=mid(p,q,eab); split(p,o,s,eab,false,eca,d+1); split(o,q,s,eab,ebc,false,d+1); }
      else if(m===bc){ const o=mid(q,s,ebc); split(p,q,o,eab,ebc,false,d+1); split(p,o,s,false,ebc,eca,d+1); }
      else { const o=mid(s,p,eca); split(p,q,o,eab,false,eca,d+1); split(o,q,s,false,ebc,eca,d+1); } };
    // obrys + ostrovy (diery): indexy trojuholníkov idú do spojeného zoznamu; hrana na obryse = susedné body toho istého kruhu
    const rings=[a.pts].concat(a.holes||[]), AP=[], ringOf=[], start=[];
    rings.forEach((r,ri)=>{ start.push(AP.length); for(const p of r){ AP.push(p); ringOf.push(ri); } });
    const P0=AP.map(p=>({ x:p.x, z:p.z, b:true, r:rec }));
    const tri=THREE.ShapeUtils.triangulateShape(a.pts.map(p=>new THREE.Vector2(p.x,p.z)), (a.holes||[]).map(h=>h.map(p=>new THREE.Vector2(p.x,p.z))));
    const edge=(i,j)=>{ if(ringOf[i]!==ringOf[j]) return false; const n=rings[ringOf[i]].length, d=Math.abs(i-j); return d===1 || d===n-1; };
    for(const [i,j,k] of tri){ const P=AP[i], Q=AP[j], R=AP[k];
      const cr=(Q.x-P.x)*(R.z-P.z)-(Q.z-P.z)*(R.x-P.x);   // normála (Q−P)×(R−P) má y = −cr → hore pri cr < 0
      if(cr<0) split(P0[i],P0[j],P0[k],edge(i,j),edge(j,k),edge(k,i),0); else split(P0[i],P0[k],P0[j],edge(i,k),edge(k,j),edge(j,i),0); }
  }
  WATER.mat=waterMaterial(false);
  for(const [tile,L] of cells){
    const ox=tile.x0+TILE_SIZE/2, oz=tile.z0+TILE_SIZE/2;
    const pos=new Float32Array(L.length*3), nrm=new Float32Array(L.length*3), flow=new Float32Array(L.length*4);
    L.forEach((p,k)=>{ const r=p.r, y=r.y(p.x,p.z), f=r.uv(p.x,p.z);
      pos[3*k]=p.x-ox; pos[3*k+1]=p.b && r.sink? Math.min(y,groundH(p.x,p.z)-.3) : y; pos[3*k+2]=p.z-oz; nrm[3*k+1]=1;   // okraj pod terénom (nie tesne nad ním – z-fighting so svahom)
      flow[4*k]=f[0]; flow[4*k+1]=f[1]; flow[4*k+2]=f[2]; flow[4*k+3]=f[3]; });
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('normal',new THREE.BufferAttribute(nrm,3));
    geo.setAttribute('aFlow',new THREE.BufferAttribute(flow,4));   // smer toku × rýchlosť (x, z), u, v
    geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,WATER.mat); m.position.set(ox,0,oz); m.receiveShadow=true; m.name='water '+tile.key;
    m.userData.tile=tile; m.onBeforeRender=waterTick; m.visible=false;
    scene.add(m); WATER.meshes.push(m);
  }
  waterLinesInit();
}

// potoky, kanály a ostatné toky (okrem Hrona): koryto – otvor v textúre terénu (alphaTest), pod ním svahy brehov a hladina.
// Stavia ich dlaždica (buildWaterTile, waterGroundCut); úseky vnútri plôch s hladinou sa vynechajú.
const WATER_LIP=.8;   // svah pokračuje pod terénom za hranou otvoru – hrana z textúry (0,8 m na texel) nie je presná
const WATER_DEPTH={ river:1.6, canal:1.2, stream:.9 };   // hladina pod terénom brehu [m] (ostatné .8)
function waterLinesInit(){
  const W=WORLD, C=200, cellAreas=new Map();
  for(const rec of WATER.recs){ const [x0,x1,z0,z1]=waterBBox(rec.a.pts); rec.pb=rec.pb||polyBands(rec.a.pts,20);
    for(let i=Math.floor(x0/C);i<=Math.floor(x1/C);i++) for(let j=Math.floor(z0/C);j<=Math.floor(z1/C);j++){ const k=i+','+j; let L=cellAreas.get(k); if(!L){ L=[]; cellAreas.set(k,L); } L.push(rec); } }
  // lake = len jazerá a nádrže; ostrovy (a.holes) nie sú voda
  WATER.areaCell=(x,z)=>cellAreas.get(Math.floor(x/C)+','+Math.floor(z/C));
  WATER.inArea=(x,z,lake)=>{ const L=cellAreas.get(Math.floor(x/C)+','+Math.floor(z/C)); return !!L && L.some(r=>(!lake || r.level!==undefined) && waterInRec(r,x,z)); };
  WATER.matLine=waterMaterial(true);
  WATER.matBank=new THREE.MeshPhongMaterial({ vertexColors:true, specular:0x000000, shininess:1, side:THREE.DoubleSide }); WATER.matBank.userData.shared=true; zimPatch(WATER.matBank,'R');   // obojstranný – koncové steny
  // koncové body tokov: voľný koniec (prameň, koniec v poli) má koryto vytiahnuté na terén, sútok nie
  const ends=new Map(), key=p=>Math.round(p.x*2)+','+Math.round(p.z*2);
  for(const w of W.waters) w.pts.forEach(p=>ends.set(key(p),(ends.get(key(p))||0)+1));
  const SC=50; WATER.segGrid=new Map(); WATER.recOf=new Map();   // úseky korýt po bunkách 50 m (stromy v koryte sa vynechajú)
  for(const w of W.waters){
    w.wmesh=true;   // textúra úplnej dlaždice tu kreslí breh (zjednodušená vzdialená dlaždica ostáva modrá – koryto nemá)
    if(w.kind==='river' && /Hron/.test(w.name||'')) continue;   // Hron má plochy
    const hw=waterHW(w), D=hw<WATER_HW.river? Math.min(WATER_DEPTH[w.kind]||.8, 1.1) : WATER_DEPTH[w.kind]||.8, R=w.hr||hw+1.4*D;   // w.hr = murované koryto s takmer zvislou stenou (castle-park.js); R = polovičná šírka otvoru (svah 1 : 1,4); užšia rieka plytšia
    const rec={ w, hw, D, R, dp:null, free:[ends.get(key(w.pts[0]))===1, ends.get(key(w.pts[w.pts.length-1]))===1] };   // sútok cez spoločný bod
    const [x0,x1,z0,z1]=waterBBox(w.pts), m=R+WATER_LIP+2;
    tilesInRect(x0-m,x1+m,z0-m,z1+m,t=>(t.wlines||(t.wlines=[])).push(rec));
    WATER.lines.push(rec); WATER.recOf.set(w,rec);
    for(let i=1;i<w.pts.length;i++){ const a=w.pts[i-1], b=w.pts[i], sg={ a, b, r:R+.5, w, first:i===1, last:i===w.pts.length-1 };   // konce toku: otvor je rovno zrezaný (nie polkruh)
      for(let gx=Math.floor((Math.min(a.x,b.x)-R)/SC);gx<=Math.floor((Math.max(a.x,b.x)+R)/SC);gx++)
        for(let gz=Math.floor((Math.min(a.z,b.z)-R)/SC);gz<=Math.floor((Math.max(a.z,b.z)+R)/SC);gz++){ const k=gx+','+gz; let L=WATER.segGrid.get(k); if(!L){ L=[]; WATER.segGrid.set(k,L); } L.push(sg); } }
  }
  for(const rec of WATER.lines) [0,rec.w.pts.length-1].forEach((i,k)=>{ if(rec.free[k] && waterInStream(rec.w.pts[i].x,rec.w.pts[i].z,rec.w)) rec.free[k]=false; });   // koniec v koryte iného toku = sútok bez spoločného bodu
  // pokračovanie toku (OSM ho delí na úseky): v uzle sa spárujú dva konce, ktoré na seba nadväzujú najrovnejšie – tie sa neorezávajú
  const node=new Map();
  for(const rec of WATER.lines){ const P=rec.w.pts; rec.cont=[false,false];
    [[P[0],P[1]],[P[P.length-1],P[P.length-2]]].forEach(([e,q],k)=>{ const L=Math.hypot(q.x-e.x,q.z-e.z)||1, kk=key(e);
      let A=node.get(kk); if(!A){ A=[]; node.set(kk,A); } A.push({ rec, k, dx:(q.x-e.x)/L, dz:(q.z-e.z)/L }); }); }
  for(const A of node.values()){ if(A.length<2) continue; let best=-.5, bi=-1, bj=-1;   // smery od uzla opačné (dot < −0,5 → odchýlka pod 60°)
    for(let i=0;i<A.length;i++) for(let j=i+1;j<A.length;j++){ const d=A[i].dx*A[j].dx+A[i].dz*A[j].dz+(A[i].rec.hw===A[j].rec.hw? 0 : .3);
      if(d<best){ best=d; bi=i; bj=j; } }
    if(bi>=0){ A[bi].rec.cont[A[bi].k]=true; A[bj].rec.cont[A[bj].k]=true; } }
  // body sútokov (konce prítokov): tam sa prierezy zahustia – zníženie brehu v cudzom otvore by sa inak rozťahovalo pod neprerezaný terén
  WATER.joinPts=[]; for(const rec of WATER.lines) [0,rec.w.pts.length-1].forEach((i,k)=>{ if(!rec.free[k] && !rec.cont[k]) WATER.joinPts.push(rec.w.pts[i]); });
  // stromy v koryte sa nekreslia (buildTreesTile) – preč aj z kolíznej mriežky, inak auto v potoku naráža do neviditeľných kmeňov
  if(W.treeGrid) for(const [k,L] of W.treeGrid.m) if(L.some(t=>waterInStream(t.x,t.z))) W.treeGrid.m.set(k, L.filter(t=>!waterInStream(t.x,t.z))); if(W.treeGrid) W.treeGrid.k=-1;
}
// bod v otvore koryta? (stromy by viseli nad vodou)
function waterInStream(x,z,not,pad){
  const L=WATER.segGrid && WATER.segGrid.get(Math.floor(x/50)+','+Math.floor(z/50)); if(!L) return false;
  for(const s of L){ if(s.w===not) continue; const dx=s.b.x-s.a.x, dz=s.b.z-s.a.z, L2=dx*dx+dz*dz||1, t=Math.max(0,Math.min(1,((x-s.a.x)*dx+(z-s.a.z)*dz)/L2));
    if(Math.hypot(s.a.x+dx*t-x, s.a.z+dz*t-z)<s.r-(pad||0)) return true; }
  return false;
}
// hladina toku, do ktorého sa prítok vlieva (v bode sútoku); pri vzájomnej závislosti (cyklus) null
function waterJoinLevel(rec,p){
  const L=WATER.segGrid.get(Math.floor(p.x/50)+','+Math.floor(p.z/50)); if(!L) return null;
  let best=1e9, w=null;
  for(const s of L){ if(s.w===rec.w) continue; const dx=s.b.x-s.a.x, dz=s.b.z-s.a.z, L2=dx*dx+dz*dz||1, t=Math.max(0,Math.min(1,((p.x-s.a.x)*dx+(p.z-s.a.z)*dz)/L2));
    const d=Math.hypot(s.a.x+dx*t-p.x, s.a.z+dz*t-p.z); if(d<s.r && d<best){ best=d; w=s.w; } }
  const r2=w && WATER.recOf.get(w); if(!r2 || r2.preparing) return null;
  const dp=r2.dp||(r2.dp=waterLinePrep(r2)); let bd=1e18, y=null;
  for(const q of dp){ const d=(q.x-p.x)**2+(q.z-p.z)**2; if(d<bd){ bd=d; y=q.join!==undefined? q.join : q.y; } }
  return y;
}
// najnižšia hladina iných tokov, v ktorých otvore bod leží (sútok); null mimo nich
function waterOtherLevel(x,z,w){
  const L=WATER.segGrid.get(Math.floor(x/50)+','+Math.floor(z/50)); if(!L) return null;
  let y=null;
  for(const s of L){ if(s.w===w) continue; const dx=s.b.x-s.a.x, dz=s.b.z-s.a.z, L2=dx*dx+dz*dz||1, t=Math.max(0,Math.min(1,((x-s.a.x)*dx+(z-s.a.z)*dz)/L2));
    const t0=((x-s.a.x)*dx+(z-s.a.z)*dz)/L2; if((s.first && t0<0) || (s.last && t0>1)) continue;   // za koncom toku terén nie je prerezaný
    if(Math.hypot(s.a.x+dx*t-x, s.a.z+dz*t-z)>=s.r-.5) continue;   // s.r = otvor + 0,5 m
    const r2=WATER.recOf.get(s.w); if(!r2 || r2.preparing) continue;
    const dp=r2.dp||(r2.dp=waterLinePrep(r2)); let bd=1e18, yy=null;
    for(const q of dp){ const d=(q.x-x)**2+(q.z-z)**2; if(d<bd){ bd=d; yy=q.join!==undefined? q.join : q.end? groundH(q.x,q.z)-.05 : q.y; } }
    if(yy!==null && (y===null || yy<y)) y=yy; }
  return y;
}
// zhustená os toku, smer a rozšírenie v zákrute, staničenie u, úseky vnútri plôch (skip) a hladina – raz, pri prvej dlaždici
function waterLinePrep(rec){
  rec.preparing=true;
  const d0=densify(rec.w.pts, rec.R+WATER_LIP), dp=[{ x:d0[0].x, z:d0[0].z, u:0 }];
  for(let i=1;i<d0.length;i++){ const a=d0[i-1], b=d0[i], mx=(a.x+b.x)/2, mz=(a.z+b.z)/2, L=Math.hypot(b.x-a.x,b.z-a.z);
    const near=WATER.joinPts.some(j=>Math.abs(j.x-mx)<L/2+25 && Math.abs(j.z-mz)<L/2+25 && Math.hypot(j.x-mx,j.z-mz)<L/2+25);   // úsek do 25 m od sútoku
    const k=near? Math.ceil(L/1.5) : 1;
    for(let q=1;q<=k;q++) dp.push({ x:a.x+(b.x-a.x)*q/k, z:a.z+(b.z-a.z)*q/k, u:0 }); }
  const n=dp.length;
  for(let i=1;i<n;i++){ const a=dp[i-1], b=dp[i]; b.u=a.u+Math.hypot(b.x-a.x,b.z-a.z); a.skip=WATER.inArea((a.x+b.x)/2,(a.z+b.z)/2); }
  const raw=new Float32Array(n);
  for(let i=0;i<n;i++){ const p=dp[i], a=dp[Math.max(0,i-1)], b=dp[Math.min(n-1,i+1)];
    // smer v bode = priemer susedných úsekov, šírka v zákrute ako pri cestách (spoj na hranici dlaždice sedí)
    let d0x=p.x-a.x, d0z=p.z-a.z, d1x=b.x-p.x, d1z=b.z-p.z; const l0=Math.hypot(d0x,d0z), l1=Math.hypot(d1x,d1z);
    if(l0<1e-6){ d0x=d1x; d0z=d1z; } else { d0x/=l0; d0z/=l0; }
    if(l1<1e-6){ d1x=d0x; d1z=d0z; } else { d1x/=l1; d1z/=l1; }
    let fx=d0x+d1x, fz=d0z+d1z; const fl=Math.hypot(fx,fz)||1; fx/=fl; fz/=fl;
    p.fx=fx; p.fz=fz; p.sc=1/Math.max(.5, fx*d1x+fz*d1z);
    const ox=-fz*rec.R*p.sc, oz=fx*rec.R*p.sc;
    raw[i]=Math.min(groundH(p.x,p.z), groundH(p.x+ox,p.z+oz), groundH(p.x-ox,p.z-oz))-rec.D;
    const prevSkip=i>0 && dp[i-1].skip, nextSkip=i<n-1 && p.skip;   // úsek pred / za bodom je vnútri jazera
    p.end=!WATER.inArea(p.x,p.z) && ((i===0 && rec.free[0]) || (i===n-1 && rec.free[1]) || prevSkip || nextSkip);   // otvorený koniec → plytko
  }
  // hladina nestúpa po prúde (cez násyp cesty ide koryto zarezané – priepust); smer OSM sa berie ten, ktorý menej zarezáva
  const run=(dir)=>{ const y=new Float32Array(n); let cut=0, prev=1e9;
    for(let k=0;k<n;k++){ const i=dir>0? k : n-1-k; prev=Math.max(raw[i]-5, Math.min(prev, raw[i])); y[i]=prev; cut+=raw[i]-prev; }
    return { y, cut }; };
  const f=run(1), b=run(-1), Y=f.cut<=b.cut? f.y : b.y, c=WATER_FLOW.line*(f.cut<=b.cut? 1 : -1);
  for(let i=0;i<n;i++){ dp[i].y=Y[i]; dp[i].c=c; }
  // sútok: prítok dobehne k osi hlavného toku a na poslednom úseku sa hladina aj brehy znížia pod jeho hladinu
  // (koniec prítoku pod ostrým uhlom by inak v otvore hlavného koryta visel ako polica so zvislým čelom)
  for(const [k,i] of [[0,0],[1,n-1]]) if(!rec.free[k] && !rec.cont[k] && !dp[i].end){ const y=waterJoinLevel(rec,dp[i]); if(y!==null){ dp[i].join=Math.min(y-.15, dp[i].y); rec.joins=true; } }
  rec.preparing=false;
  waterDpGridAdd(rec,dp);
  return dp;
}
// úsek patrí dlaždici, ak jej obdĺžnik zasahuje (aj so svahmi) – susedné dlaždice ho majú obe (rovnaké vrcholy, bez dier na šve)
function waterSegInTile(a,b,t,m){ return Math.max(a.x,b.x)+m>=t.x0 && Math.min(a.x,b.x)-m<=t.x0+TILE_SIZE && Math.max(a.z,b.z)+m>=t.z0 && Math.min(a.z,b.z)-m<=t.z0+TILE_SIZE; }
function waterRuns(rec,t){
  const dp=rec.dp||(rec.dp=waterLinePrep(rec)), m=rec.R+WATER_LIP+1, runs=[]; let run=null;
  for(let i=1;i<dp.length;i++){ const a=dp[i-1], b=dp[i];
    if(!a.skip && waterSegInTile(a,b,t,m)){ if(!run){ run={ i0:i-1, i1:i }; runs.push(run); } else run.i1=i; }
    else run=null; }
  return { dp, runs };
}
// otvor v textúre terénu (scene.js, úplná dlaždica): priehľadnosť 0,2 → alphaTest ho vyreže, zďaleka (mipmapy) ostane farba brehu
function waterGroundCut(g,t,X,Z,ppm){
  if(!t.wlines || !WATER.matBank) return;
  g.save(); g.lineCap='butt'; g.lineJoin='miter'; g.miterLimit=2.2; g.strokeStyle='#57624a';
  for(const rec of t.wlines){ const { dp, runs }=waterRuns(rec,t);
    for(const R of runs){ g.beginPath(); for(let i=R.i0;i<=R.i1;i++) i===R.i0? g.moveTo(X(dp[i].x),Z(dp[i].z)) : g.lineTo(X(dp[i].x),Z(dp[i].z));
      g.lineWidth=2*rec.R*ppm; g.globalCompositeOperation='source-over'; g.globalAlpha=1; g.stroke();
      g.globalCompositeOperation='destination-out'; g.globalAlpha=.8; g.stroke(); } }
  g.restore();
}
function buildWaterTile(t){
  if(!t.wlines || !WATER.matLine) return;
  const pos=[], flow=[], idx=[], bp=[], bc=[], bi=[], ep=[], ei=[];   // ep/ei = dno pod celou šírkou otvoru
  const cTop=new THREE.Color(0x66804a), cBot=new THREE.Color(0x4f4a36), cRip=[new THREE.Color(0x8f8b7b),new THREE.Color(0x77745f)];   // tráva na hrane, bahno pri vode
  for(const rec of t.wlines){
    const { dp, runs }=waterRuns(rec,t), hw=rec.hw, R=rec.R;
    for(const Rn of runs){ const base=pos.length/3, bbase=bp.length/3, ebase=ep.length/3;
      for(let i=Rn.i0;i<=Rn.i1;i++){ const p=dp[i], fx=p.fx, fz=p.fz, nx=-fz*p.sc, nz=fx*p.sc, c=p.c;
        const at=(o,dy)=>{ const x=p.x+nx*o, z=p.z+nz*o; return [x, groundH(x,z)+dy, z]; };
        const J=p.join, yW=J!==undefined? J : p.end? groundH(p.x,p.z)-.05 : p.y;
        // v otvore iného toku (sútok) idú breh aj hladina pod jeho hladinu – inak by tam visel ako polica alebo hrádza cez ústie
        // breh pod nižšiu z oboch hladín (ústie sa otvorí), hladina len pri prítoku, ktorý tu končí (priebežný tok nesmie mať jamu)
        const low=(x,z,y,d,wat)=>{ if(wat && !rec.joins) return y; const o=waterOtherLevel(x,z,rec.w); return o===null? y : Math.min(y,(wat? o : rec.joins? Math.min(o,yW) : yW)-d); };   // priebežný tok len pod vlastnú hladinu (nižšie rameno → prah, nie jama)
        for(const s of [1,0,-1]){ const x=p.x+nx*hw*s, z=p.z+nz*hw*s; pos.push(x, low(x,z, s? Math.min(yW, groundH(x,z)-.05) : yW, .05, true), z); flow.push(fx*c, fz*c, p.u*Math.sign(c), -hw*p.sc*s*Math.sign(c)); }   // tok proti smeru OSM: u aj v otočené (smer vĺn sedí s u)
        // svah: okraj pod terénom (R+lip), hrana otvoru (R), päta pod hladinou (hw−0,6)
        const bw=Math.max(.4,hw-.6);
        for(const s of [1,-1]){ const sec=[at(s*(R+WATER_LIP),-.08), at(s*R,-.03)], x=p.x+nx*bw*s, z=p.z+nz*bw*s;
          sec.push([x, p.end? groundH(x,z)-.1 : yW-.35, z]);
          for(const v of sec) v[1]=low(v[0],v[2],v[1],.1);
          { const x=p.x+nx*(R+WATER_LIP)*s, z=p.z+nz*(R+WATER_LIP)*s; ep.push(x, low(x,z,yW-1.2,1.2), z); }   // dno: na sútoku s inou hladinou by inak pod medzerami bolo prázdno
          if(s<0) sec.reverse();
          sec.forEach((v,k)=>{ bp.push(v[0],v[1],v[2]); const e=(s>0? k : 2-k)===2, cc=rec.w.rip && rec.w.rip(p)? cRip[+e] : e? cBot : cTop; bc.push(cc.r,cc.g,cc.b); }); } }
      // koniec toku pri sútoku (hladiny sa líšia): stena z profilu brehu 3 m nadol, inak by pod koncom koryta bolo vidieť prázdno
      for(const i of [Rn.i0,Rn.i1]) if((i===0 || i===dp.length-1) && !dp[i].end){ const b=bbase+(i-Rn.i0)*6, w0=bp.length/3;
        for(let k=0;k<6;k++){ const x=bp[3*(b+k)], y=bp[3*(b+k)+1], z=bp[3*(b+k)+2]; bp.push(x,y,z, x,y-3,z); bc.push(cBot.r,cBot.g,cBot.b, cBot.r,cBot.g,cBot.b); }
        for(let k=0;k<5;k++){ const q=w0+k*2; bi.push(q,q+1,q+2, q+2,q+1,q+3); } }
      for(let i=0;i<Rn.i1-Rn.i0;i++){ const q=base+i*3; idx.push(q,q+3,q+1, q+1,q+3,q+4, q+1,q+4,q+2, q+2,q+4,q+5);   // CCW zhora (ako addRibbon)
        const b=bbase+i*6; for(const c of [0,1,3,4]) bi.push(b+c,b+6+c,b+c+1, b+c+1,b+6+c,b+7+c);
        const e=ebase+i*2; ei.push(e,e+2,e+1, e+1,e+2,e+3); }   // stĺpce lip–hrana–päta | päta–hrana–lip
    }
  }
  if(!idx.length) return;
  const ix=(a,n)=>n>65535? new THREE.Uint32BufferAttribute(a,1) : new THREE.Uint16BufferAttribute(a,1);
  const geo=new THREE.BufferGeometry(), nrm=new Float32Array(pos.length); for(let i=1;i<nrm.length;i+=3) nrm[i]=1;
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('normal',new THREE.BufferAttribute(nrm,3));
  geo.setAttribute('aFlow',new THREE.Float32BufferAttribute(flow,4));
  geo.setIndex(ix(idx,pos.length/3)); geo.computeBoundingSphere();
  const m=new THREE.Mesh(geo,WATER.matLine); m.receiveShadow=true; m.onBeforeRender=waterTick; m.name='potoky';
  sceneAdd(m);
  { const o=bp.length/3; for(let k=0;k<ep.length;k++){ bp.push(ep[k]); if(k%3===0) bc.push(cBot.r*.7,cBot.g*.7,cBot.b*.7); } for(const k of ei) bi.push(k+o); }
  const bg=new THREE.BufferGeometry();
  bg.setAttribute('position',new THREE.Float32BufferAttribute(bp,3)); bg.setAttribute('color',new THREE.Float32BufferAttribute(bc,3));
  bg.setIndex(ix(bi,bp.length/3)); bg.computeVertexNormals(); bg.computeBoundingSphere();
  const mb=new THREE.Mesh(bg,WATER.matBank); mb.receiveShadow=true; mb.name='brehy potokov';
  sceneAdd(mb);
}

// každú snímku z fogCullUpdate (batch.js): len pred hmlou a len nad postavenou dlaždicou (inak by pás vody visel nad prázdnom)
/* --- auto a chodci vo vode: výška dna koryta, hladina, odpor, špliechanie --- */
const WATER_DPC=25;   // bunka mriežky úsekov korýt [m]
const waterDpKey=(gx,gz)=>(gx+30000)*60000+gz+30000;
// úseky zhustenej osi (mimo jazier) do mriežky – volá waterLinePrep; fyzika vidí len pripravené toky (tie, ktorých dlaždica stojí)
function waterDpGridAdd(rec,dp){
  const G=WATER.dpGrid||(WATER.dpGrid=new Map()), m=rec.R+.5;
  for(let i=1;i<dp.length;i++){ const a=dp[i-1], b=dp[i]; if(a.skip) continue;
    const sg={ rec, a, b, first:i===1, last:i===dp.length-1 };
    for(let gx=Math.floor((Math.min(a.x,b.x)-m)/WATER_DPC);gx<=Math.floor((Math.max(a.x,b.x)+m)/WATER_DPC);gx++)
      for(let gz=Math.floor((Math.min(a.z,b.z)-m)/WATER_DPC);gz<=Math.floor((Math.max(a.z,b.z)+m)/WATER_DPC);gz++){ const k=waterDpKey(gx,gz); let L=G.get(k); if(!L){ L=[]; G.set(k,L); } L.push(sg); } }
}
const waterPtLevel=p=>p.join!==undefined? p.join : p.end? groundH(p.x,p.z)-.05 : p.y;
// koryto v bode: { h výška svahu/dna, level hladina } alebo null; na ceste a chodníku (priepust, lávka) nie je
// under = volá auto: pod mostom koryto pokračuje (inak by auto v potoku vyskočilo na mostík a ostalo medzi zábradliami)
function waterChannelAt(x,z,under){
  const G=WATER.dpGrid; if(!G) return null;
  const L=G.get(waterDpKey(Math.floor(x/WATER_DPC),Math.floor(z/WATER_DPC))); if(!L) return null;
  let best=null;
  for(const s of L){ const a=s.a, b=s.b, dx=b.x-a.x, dz=b.z-a.z, L2=dx*dx+dz*dz||1, t0=((x-a.x)*dx+(z-a.z)*dz)/L2;
    if((s.first && t0<0) || (s.last && t0>1)) continue;   // za koncom toku otvor nie je (rovno zrezaný)
    const t=t0<0? 0 : t0>1? 1 : t0, d=Math.hypot(a.x+dx*t-x, a.z+dz*t-z), r=s.rec; if(d>=r.R) continue;
    const yW=waterPtLevel(a)+(waterPtLevel(b)-waterPtLevel(a))*t, bw=Math.max(.4,r.hw-.6), yB=yW-.35;
    const h= d<=bw? yB : yB+(groundH(x,z)-.03-yB)*(d-bw)/(r.R-bw);   // ten istý prierez ako buildWaterTile
    if(!best || h<best.h) best={ h, level:yW }; }
  if(best){ const nr=nearestRoad(x,z); if(nr && nr.d<(nr.seg? nr.seg.hw : 3)+3 && !(under && nr.seg.road && nr.seg.road.bridge)) return null; }
  return best;
}
// hladina v bode (koryto, jazero, Hron) alebo null
function waterLevelAt(x,z,under){
  const c=waterChannelAt(x,z,under); if(c) return c.level;
  const L=WATER.areaCell && WATER.areaCell(x,z); if(!L) return null;
  for(const r of L){ if(!waterInRec(r,x,z)) continue;
    if(r.level!==undefined) return r.level;
    if(WATER.axis) return WATER.lvlAt(waterAxisNear(WATER.axis,x,z).s); }   // Hron: hladina klesá po prúde
  return null;
}
// hĺbka vody nad povrchom (dno koryta, vyhĺbené dno jazera) – 0 na suchu
function waterDepthAt(x,z){ const l=waterLevelAt(x,z); if(l===null) return 0; return Math.max(0, l-surfaceH(x,z).h); }

// auto vo vode (physics.js po zrážkach): odpor podľa hĺbky, špliechanie spod kolies, správa pri hlbokej vode
function waterCarTick(dt){
  const lvl=waterLevelAt(car.x,car.z,true), depth=lvl===null? 0 : Math.max(0, lvl-car.y);
  car.wDepth=depth;
  const sp=Math.hypot(car.vx,car.vz);
  if(depth>.03){
    const k=Math.min(1.6, depth/.8), damp=Math.exp(-dt*(.1+3*k*k)*Math.min(1,sp/4+.3));   // brodenie potokom (0,35 m) ~13 km/h, jazero takmer stojí (lineárny odpor dával v potoku len 5 km/h)
    car.vx*=damp; car.vz*=damp;
    if(sp>1.5) waterSpray(dt, lvl, sp, depth);
    if(depth>.9 && depth<=1.1 && (!WATER.deepMsg || performance.now()-WATER.deepMsg>6000)){ WATER.deepMsg=performance.now(); showMsg('Auto je v hlbokej vode – cúvaj späť', 2200); }
  }
  // voda nad kapotou (Hron, hlboké miesto) – motor zhasne, po chvíli späť na cestu
  car.wDrown=depth>1.1? (car.wDrown||0)+dt : 0;
  if(car.wDrown>2.2){ car.wDrown=0; showMsg('Auto sa utopilo – odtiahnuté späť na cestu', 2600); if(typeof resetCar==='function') resetCar(); }
  waterSprayTick(dt);
}
// špliechanie: jeden systém bodov (vopred, bez svetiel), kvapky letia od kolies a padajú
const WATER_SPRAY_N=160;
function waterSprayInit(){
  if(WATER.spray) return WATER.spray;
  const pos=new Float32Array(WATER_SPRAY_N*3).fill(-1e4), geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e7);   // poloha sa mení každú snímku
  const N=16, px=new Uint8Array(N*N*4);   // mäkká okrúhla kvapka – počítaná bez canvasu (Safari)
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const r=Math.hypot(i-7.5,j-7.5)/7.5, k=4*(j*N+i); px[k]=px[k+1]=px[k+2]=255; px[k+3]=Math.round(255*Math.max(0,1-r*r)); }
  const tex=new THREE.DataTexture(px,N,N,THREE.RGBAFormat); tex.needsUpdate=true;
  const mat=new THREE.PointsMaterial({ color:0xdde8ec, size:.32, map:tex, transparent:true, opacity:.9, depthWrite:false });
  const pts=new THREE.Points(geo,mat); pts.frustumCulled=false; pts.name='špliechanie'; scene.add(pts);
  return WATER.spray={ pts, pos, vel:new Float32Array(WATER_SPRAY_N*3), life:new Float32Array(WATER_SPRAY_N), next:0, acc:0 };
}
function waterSpray(dt, lvl, sp, depth){
  const S=waterSprayInit(), ch=Math.cos(car.h), sh=Math.sin(car.h), wx=CAR.wx||.8, wf=(CAR.wz&&CAR.wz[0])||1.3, wr=(CAR.wz&&CAR.wz[1])||-1.3;
  S.acc+=dt*Math.min(140, sp*9*Math.min(1,depth*4+.3));
  while(S.acc>=1){ S.acc-=1; const i=S.next; S.next=(S.next+1)%WATER_SPRAY_N;
    const lx=(Math.random()<.5? wx : -wx)*1.05, lz=Math.random()<.5? wf : wr, side=Math.sign(lx);
    S.pos[3*i]=car.x+ch*lz+sh*lx; S.pos[3*i+1]=lvl+.05; S.pos[3*i+2]=car.z+sh*lz-ch*lx;
    const out=1.5+Math.random()*2.5+sp*.12;   // do strán a dozadu
    S.vel[3*i]=sh*side*out-ch*sp*.25+car.vx*.4; S.vel[3*i+1]=1.5+Math.random()*2+sp*.08; S.vel[3*i+2]=-ch*side*out-sh*sp*.25+car.vz*.4;
    S.life[i]=.5+Math.random()*.5; }
}
function waterSprayTick(dt){
  const S=WATER.spray; if(!S) return; let any=false;
  for(let i=0;i<WATER_SPRAY_N;i++){ if(S.life[i]<=0) continue; any=true;
    S.life[i]-=dt; if(S.life[i]<=0){ S.pos[3*i+1]=-1e4; continue; }
    S.vel[3*i+1]-=9.81*dt; S.pos[3*i]+=S.vel[3*i]*dt; S.pos[3*i+1]+=S.vel[3*i+1]*dt; S.pos[3*i+2]+=S.vel[3*i+2]*dt; }
  S.pts.visible=any; if(!any) return;
  S.pts.geometry.attributes.position.needsUpdate=true;
  const n=DN.uNight.value; S.pts.material.color.setRGB(.87-.65*n,.91-.65*n,.93-.62*n);   // v noci kvapky stmavnú (materiál nie je osvetlený)
}
// chodec: výška nôh vo vode (hlboko pláva, zrazený leží na hladine) a či môže vbehnúť (pri úteku nie do hlbokej vody)
function waterPedY(p, gy){
  const l=waterLevelAt(p.x,p.z); if(l===null) return gy;
  return Math.max(gy, l-((p.st==='down' || p.st==='fly' || p.st==='getup')? .12 : 1.25));
}
function waterPedBlocked(x,z){ return waterDepthAt(x,z)>.45; }

function waterCull(F){
  const c=camera.position, R=TILE_SIZE*.71;
  for(const m of WATER.meshes){ const t=m.userData.tile; m.visible=(t.state===2 || !!t.oldGroup) && Math.hypot(m.position.x-c.x,m.position.z-c.z)-R<F; }   // pri prestavbe dlaždice (zjednodušená → úplná) stojí stará
}
function waterTick(){ WATER.uTime.value=performance.now()/1000%3600; }

// Phong s vlnami: normála zo súčtu sínusov, Fresnel odráža farbu oblohy (hmly) – v noci tmavne sama.
// line = hladina potoka v koryte, zdieľaný materiál dlaždíc
function waterMaterial(line){
  const m=new THREE.MeshPhongMaterial(Object.assign({ color:0x2e4a42, specular:0x48504f, shininess:420 },   // menší a užší odlesk slnka (inak biela škvrna)
    line? { color:0x34503f, specular:0x4a5252, shininess:90 } : {}));
  if(line) m.userData.shared=true;
  m.onBeforeCompile=sh=>{
    sh.uniforms.uWTime=WATER.uTime; sh.uniforms.uDnNight=DN.uNight;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aFlow; varying vec4 vWFlow; varying vec3 vWPos;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvWFlow=aFlow; vWPos=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uWTime; uniform float uDnNight; varying vec4 vWFlow; varying vec3 vWPos;
// jedna vlna: A, k (2π/λ), smer (du,dv) v súradniciach toku; vracia deriváciu (∂h/∂u, ∂h/∂v)
vec2 wWave(vec2 p, float A, float k, vec2 d, float c, float t, float foot){
  float w=sqrt(9.81*k), ph=k*dot(d,p-vec2(c*t,0.0))-w*t;
  float fade=smoothstep(4.0,10.0,6.2832/k/foot);     // vlna kratšia ako ~6 pixelov by robila šum (moiré) – zmizne
  return A*k*cos(ph)*d*fade;
}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  { float c=length(vWFlow.xy); vec2 f=vWFlow.xy/max(c,1e-5), q=vec2(f.y,-f.x);   // c = rýchlosť prúdu, q = smer rastúceho v (vľavo od toku)
    vec2 p=vWFlow.zw;                                   // u po prúde, v naprieč – z vrcholov (otáčanie svetových súradníc by pri meniacom sa smere toku robilo kruhy)
    vec3 vd=vWPos-cameraPosition; float dist=length(vd), t=uWTime;
    float foot=dist*.0022/max(abs(vd.y)/dist,.08);    // veľkosť pixelu na hladine [m] (zorné pole ~70°, šikmý pohľad ho naťahuje)
    vec2 g=vec2(0.0);                                   // ∂h/∂u, ∂h/∂v – súčet vĺn (A [m], k [rad/m], smer, rýchlosť prúdu [m/s])
    g+=wWave(p, .070, .45, normalize(vec2( 1.0, .35)), c, t, foot);
    g+=wWave(p, .045, .80, normalize(vec2( .8,-.60)), c, t, foot);
    g+=wWave(p, .020, 1.90, normalize(vec2( 1.0, .90)), c, t, foot);
    g+=wWave(p, .010, 3.70, normalize(vec2( .6,-1.0)), c, t, foot);
    g+=wWave(p, .005, 7.30, normalize(vec2( 1.0,-.15)), c, t, foot);
    vec2 gw=g.x*f+g.y*q;                                // gradient vo svete (x, z)
    vec3 nW=normalize(vec3(-gw.x,1.0,-gw.y));
    normal=normalize((viewMatrix*vec4(nW,0.0)).xyz); }`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  { float fr=.02+.98*pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),5.0);
    #ifdef USE_FOG
    vec3 sky=fogColor;
    #else
    vec3 sky=vec3(.6,.7,.8);
    #endif
    // odraz: lúč odrazený nízko nad obzor trafí protiľahlý breh (stromy) – tmavozelený, vyššie obloha. Inak bola rieka pri pohľade
    // z brehu biela ako ľad (Fresnel ~1 a odrážala len farbu hmly)
    vec3 rW=reflect(normalize(vWPos-cameraPosition), (vec4(normal,0.0)*viewMatrix).xyz);   // transpozícia = inverzia (ortonormálna), bez inverse() – WebGL1
    vec3 bank=sky*vec3(.30,.38,.30);
    vec3 refl=mix(bank, sky, smoothstep(.04,.30,rW.y));
    totalEmissiveRadiance+=refl*fr*.8*(1.0-.6*uDnNight);
    diffuseColor.rgb*=1.0-.7*fr; }`);
  };
  m.customProgramCacheKey=()=>line? 'waterLine' : 'water';
  return m;
}
