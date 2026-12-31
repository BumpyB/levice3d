'use strict';
// Levice 3D – Námestie hrdinov: dlažba, kruh so sústrednými pásmi, suchá fontána, dva bazény, pergoly s bránami, pamätník, lavičky
/* Pôdorys je odčítaný z ortofota ZBGIS (cykly 2017–2019, 2020–2022 a 2023) a z plôch highway=pedestrian v OSM – obe sedia na seba do pol metra.
   Súradnice sú svetové (x = východ, z = juh). Pamätník stojí na okraji kruhu, nie v jeho strede (bod memorial v OSM je pamätník).
   Pergoly (sivé hranolové piliere s tmavými pásmi, súvislý trám, na konci pri kruhu vyššia brána) a obelisk podľa fotiek.
   Odhad: výšky pergol (3,2 a 5,6 m podľa dĺžky tieňov), obrubníky bazénov, tvar lavičiek a trojbokých informačných stĺpov, výšky trysiek. */
const SQR={ c:{ x:513.8, z:-423.25 }, R:17.2, mem:{ x:527.4, z:-443 }, nw:{ x:489.2, z:-434.1 }, se:{ x:532, z:-403.05 }, on:false, jets:null, bells:[], t:0, near:false, night:-1 };
// svetlá dlažba: plocha okolo kruhu, rampa so suchou fontánou, plocha pri severozápadnom a juhovýchodnom bazéne (OSM)
const SQR_LIGHT=[[481.7,-377.7],[479.2,-382],[476.3,-386.5],[483.7,-395.1],[481.6,-397.5],[482.9,-399.2],[497.8,-416.7],[497,-421.7],[498.1,-428.3],[491.8,-433.5],[492,-435.6],[494.8,-438.9],[492.1,-441.4],[487.9,-436.5],[483.8,-440.1],[474,-448.7],[479.6,-453.8],[484,-456.3],[505.7,-437.5],[510.3,-440.2],[514.7,-439.5],[516.8,-439.3],[530,-428.4],[530.3,-421.3],[529.4,-417.2],[546.4,-402.6],[545.8,-399.1],[540.9,-391.9],[536.2,-395.2],[529.9,-389.4],[525.2,-386.8],[518.3,-384],[512.4,-383.2],[514.1,-393.7],[518.1,-394.5],[525.1,-398.5],[528.7,-401.9],[532.3,-398.8],[536.2,-403.4],[531.7,-407.3],[527.8,-402.7],[521.3,-408.3],[515.5,-406],[510.2,-406.5],[495,-388.2],[494.1,-386.8],[490.8,-388.6]];
// staré žulové kocky: pole od Mestského úradu a pole smerom k ulici Čsl. armády (OSM); trávniky pri bazénoch a pri Družbe ostávajú
const SQR_COBBLE=[[[476.3,-386.5],[450.2,-426.2],[451.9,-428.6],[474,-448.7],[483.8,-440.1],[482.4,-438.4],[478.8,-431.6],[477.2,-425.4],[490,-424.6],[497,-421.7],[497.8,-416.7],[482.9,-399.2],[481.6,-397.5],[483.7,-395.1]],
  [[540.9,-391.9],[510.9,-348.1],[504.7,-345.9],[499.5,-346.3],[481.7,-377.7],[490.8,-388.6],[494.1,-386.8],[510.2,-406.5],[515.5,-406],[517.2,-402],[514.1,-393.7],[512.4,-383.2],[518.3,-384],[525.2,-386.8],[529.9,-389.4],[536.2,-395.2]]];
const SQR_ARC=[[484.6,-441],[481.9,-437.7],[478.2,-431.1],[476.9,-426.4],[476.2,-421.5],[476.1,-417],[476.4,-412.4],[477.7,-407.2],[479.8,-402.6],[482.4,-398.4],[485.2,-395.3],[488.2,-392.9],[493.2,-389.2],[498.3,-386.6],[505.3,-384.9],[511.6,-384.5],[518.7,-385.3]];
const SQR_PATHS=[ // [os, polovičná šírka na začiatku a na konci]
  [[[450.4,-430.4],[455.5,-428.9],[463,-426.9],[472,-425.6],[481,-424.4],[490,-424],[498.4,-424.3]],1.9,3.4],          // západný chodník popri pergole
  [[[512.7,-405.6],[511.7,-395],[510.3,-385],[508.6,-372],[507,-360],[505.6,-349.4]],1.9,1.7],                          // južný chodník popri pergole
  [[[511.6,-439.6],[511.2,-446],[511.3,-455],[512.6,-468],[513.8,-479],[514.2,-484.6]],2.4,1.6],                        // k Družbe a hotelu
  [[[529.8,-421.5],[540,-425.2],[550,-429.8],[560.4,-434.6]],2.1,1.5], [[[518.4,-484.8],[524,-478],[533,-469.3],[543.5,-460],[553,-451],[560.4,-443],[567.5,-435.2]],1.8,1.9] ];   // k rohu pri Družbe a popred Družbu
const SQR_PERG=[ // os trámu od brány von
  [[497.4,-429.6],[493,-427.4],[488.4,-426.4],[482.5,-426.6],[476.4,-427.9],[469,-429],[461,-430.3]], [[520.6,-407.4],[517.5,-402],[515.7,-396.4],[514.3,-390.4],[513.2,-384.6],[512.1,-378.6],[511.2,-372.4],[510.2,-365]] ];
const SQR_GATE=[[499.3,-431,504,-437.3],[523.4,-410,528,-415.7]];                                                       // brány medzi kruhom a plochou pri bazéne

/* ---------- plochy na teréne ---------- */
const sqrBuf=()=>({ p:[], u:[] });
function sqrVert(B, x, z, dy, u, v){ B.p.push(x,groundH(x,z)+dy,z); B.u.push(u,v); }
function sqrTri(B, a, b, c, dy, d){   // delí na kusy do 3 m, aby dlažba kopírovala terén
  const l=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z), m=(p,q)=>({ x:(p.x+q.x)/2, z:(p.z+q.z)/2, u:(p.u+q.u)/2, v:(p.v+q.v)/2 });
  if(d<7 && Math.max(l(a,b),l(b,c),l(c,a))>3){ const p=m(a,b), q=m(b,c), r=m(c,a); sqrTri(B,a,p,r,dy,d+1); sqrTri(B,p,b,q,dy,d+1); sqrTri(B,r,q,c,dy,d+1); sqrTri(B,p,q,r,dy,d+1); return; }
  const up=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z); if(up<0){ const t=b; b=c; c=t; } for(const q of [a,b,c]) sqrVert(B,q.x,q.z,dy,q.u,q.v);
}
function sqrUV(T, rot){ const c=Math.cos(rot||0)/T, s=Math.sin(rot||0)/T; return (x,z)=>({ x, z, u:x*c+z*s, v:-x*s+z*c }); }
function sqrFill(B, pts, dy, T, rot){
  const f=sqrUV(T,rot), P=pts.map(q=>f(q[0],q[1])), V=P.map(q=>new THREE.Vector2(q.x,q.z)); if(THREE.ShapeUtils.isClockWise(V)){ V.reverse(); P.reverse(); }
  for(const t of THREE.ShapeUtils.triangulateShape(V,[])) sqrTri(B,P[t[0]],P[t[1]],P[t[2]],dy,0);
}
// pás pozdĺž osi; u beží pozdĺž pásu
function sqrStrip(B, L, w0, w1, dy, T){
  const n=L.length; let s=0, pr=null; for(let k=0;k<n;k++){ const a=L[Math.max(0,k-1)], b=L[Math.min(n-1,k+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, nx=-(b[1]-a[1])/l, nz=(b[0]-a[0])/l, w=w0+(w1-w0)*k/(n-1); if(k) s+=Math.hypot(L[k][0]-L[k-1][0],L[k][1]-L[k-1][1]);
    const c=[{ x:L[k][0]+nx*w, z:L[k][1]+nz*w, u:s/T, v:w/T },{ x:L[k][0]-nx*w, z:L[k][1]-nz*w, u:s/T, v:-w/T }]; if(pr){ sqrTri(B,pr[0],pr[1],c[0],dy,0); sqrTri(B,pr[1],c[1],c[0],dy,0); } pr=c; }
}
function sqrRing(B, c, r0, r1, dy, T){ const n=72, rn=Math.max(1,Math.ceil((r1-r0)/3)); for(let j=0;j<rn;j++){ const a0=r0+(r1-r0)*j/rn, a1=r0+(r1-r0)*(j+1)/rn, k=Math.max(6,Math.round(a1*Math.PI*2/T)); for(let i=0;i<n;i++){ const p=i/n*Math.PI*2, q=(i+1)/n*Math.PI*2, P=(r,a,u)=>({ x:c.x+Math.cos(a)*r, z:c.z+Math.sin(a)*r, u:u*k, v:r/T }), a=P(a0,p,i/n), b=P(a1,p,i/n), e=P(a1,q,(i+1)/n), f=P(a0,q,(i+1)/n); if(a0>.01) sqrTri(B,a,b,f,dy,6); sqrTri(B,b,e,a0>.01? f : a,dy,6); } } }
function sqrLine(B, a, b, w, dy){ sqrStrip(B,[[a[0],a[1]],[(a[0]+b[0])/2,(a[1]+b[1])/2],[b[0],b[1]]],w,w,dy,1); }
function sqrFlat(B, mat, order){
  const g=new THREE.BufferGeometry(), n=B.p.length, N=new Float32Array(n); for(let i=1;i<n;i+=3) N[i]=1; g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3)); g.setAttribute('normal',new THREE.BufferAttribute(N,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));
  const m=new THREE.Mesh(g,mat); m.renderOrder=order; m.receiveShadow=true; scene.add(m); return m;
}
// vzory dlažby: d = dláždice [šírka, výška] v px, farba, škára
function sqrPave(px, W, H, bw, bh, base, vary, joint, jw){
  const t=new THREE.CanvasTexture(texCanvas(W,H,g=>{ g.fillStyle=joint; g.fillRect(0,0,W,H); const r=artRnd(px); for(let y=0,k=0;y<H;y+=bh,k++) for(let x=-(k%2)*bw/2;x<W;x+=bw){ const v=(r()-.5)*vary, c=q=>Math.max(0,Math.min(255,q+v|0)); g.fillStyle='rgb('+c(base[0])+','+c(base[1])+','+c(base[2])+')'; g.fillRect(x+jw/2,y+jw/2,bw-jw,bh-jw); }
    for(let i=0;i<W*H/26;i++){ g.fillStyle=r()<.5? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.055)'; g.fillRect(r()*W,r()*H,2,2); } })); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
function sqrGroundMat(map, color, k){ return new THREE.MeshLambertMaterial({ map, color, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1-k*.4, polygonOffsetUnits:-3-k }); }

/* ---------- drobnosti ---------- */
function sqrFacet(g){ const q=g.toNonIndexed(); q.computeVertexNormals(); return q; }   // ostré hrany (Lambert ráta svetlo vo vrcholoch)
function sqrBox(w, h, d, x, y, z, rot, mat){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); m.rotation.y=rot; m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; }
// pevná prekážka nižšia než výhľad (type pier: neblokuje pohľad ani strely)
function sqrSolid(pts, ht, id){ if(polyArea(pts)<0) pts.reverse(); let cx=0, cz=0; for(const p of pts){ cx+=p.x/pts.length; cz+=p.z/pts.length; } const b={ pts, cx, cz, area:Math.abs(polyArea(pts)), levels:0, type:'pier', noRender:true, id, rad:Math.max(...pts.map(p=>Math.hypot(p.x-cx,p.z-cz)))+.3, yT:groundH(cx,cz)+Math.max(1.7,ht) }; WORLD.buildings.push(b); WORLD.bldGrid.add(cx,cz,b); return b; }
const sqrRect=(x,z,rot,hx,hz)=>[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]].map(([a,b])=>({ x:x+a*Math.cos(rot)+b*Math.sin(rot), z:z-a*Math.sin(rot)+b*Math.cos(rot) }));
// lavička: predok (sedenie) smerom +z modelu
function sqrBench(x, z, rot, M){
  const y=groundH(x,z)+.05, c=Math.cos(rot), s=Math.sin(rot), at=(a,b)=>[x+a*c+b*s,z-a*s+b*c]; for(const a of [-.72,.72]){ const p=at(a,0); sqrBox(.14,.42,.5,p[0],y+.21,p[1],rot,M.conc); } for(const b of [-.17,0,.17]){ const p=at(0,b); sqrBox(2,.05,.13,p[0],y+.45,p[1],rot,M.wood); }
  const q=at(0,-.29); for(const h of [.62,.8]) sqrBox(2,.12,.05,q[0],y+h,q[1],rot,M.wood);
}
function sqrBin(x, z, M){ const y=groundH(x,z)+.05, m=new THREE.Mesh(new THREE.CylinderGeometry(.24,.2,.8,12),M.dark); m.position.set(x,y+.4,z); m.castShadow=true; scene.add(m); }
// bazén: obrubník z hranolov po obvode, dno a hladina
function sqrPool(P, h, M, id){
  const y0=Math.max(...P.map(p=>groundH(p[0],p[1]))), n=P.length; for(let i=0;i<n;i++){ const a=P[i], b=P[(i+1)%n], l=Math.hypot(b[0]-a[0],b[1]-a[1]); sqrBox(l+.3,h+.5,.34,(a[0]+b[0])/2,y0+(h-.5)/2+.05,(a[1]+b[1])/2,-Math.atan2(b[1]-a[1],b[0]-a[0]),M.rim); }
  const g=new THREE.ShapeGeometry(new THREE.Shape(P.map(p=>new THREE.Vector2(p[0],-p[1])))); g.rotateX(-Math.PI/2); const w=new THREE.Mesh(g,M.water); w.position.y=y0+h-.1; w.receiveShadow=true; scene.add(w); sqrSolid(P.map(p=>({ x:p[0], z:p[1] })),h,id); return y0+h-.1;
}
// pergola: piliere po ~5,6 m, súvislý trám, miestami popínavé rastliny
function sqrPergola(L, M, seed, id){
  const top=Math.max(...L.map(p=>groundH(p[0],p[1])))+3.2, r=artRnd(seed); let s=0, next=.3; const leaf=[], all=L.reduce((q,p,i)=>i? q+Math.hypot(p[0]-L[i-1][0],p[1]-L[i-1][1]) : 0,0), N=Math.floor((all-.3)/5.55);      // trám je po poliach okolo pilierov, aby sa dalo zvaliť každé zvlášť (topple.js)
  for(let k=0;k<L.length-1;k++){ const a=L[k], b=L[k+1], l=Math.hypot(b[0]-a[0],b[1]-a[1]), ux=(b[0]-a[0])/l, uz=(b[1]-a[1])/l, rot=Math.atan2(ux,uz);
    for(let u=0;u<l-1e-6;){ const j=Math.floor((s+u-.3+2.775+1e-6)/5.55), e=j>=N? l : Math.min(l,.3+j*5.55+2.775-s), w0=u===0? u-.17 : u, w1=e===l? e+.17 : e, m=(w0+w1)/2; sqrBox(.8,.5,w1-w0,a[0]+ux*m,top+.25,a[1]+uz*m,rot,M.beam); u=e; }
    while(next<=s+l){ const t=next-s, x=a[0]+ux*t, z=a[1]+uz*t, g=groundH(x,z); sqrBox(.55,top-g+.1,.95,x,(g+top)/2,z,rot,M.pillar); const B=sqrSolid(sqrRect(x,z,rot,.28,.48),3.2,id--), j=Math.round((next-.3)/5.55); tplShape([B],x,z,top-g+.5,ux,uz,j? -2.78 : -.8,j===N? all-next+.4 : 2.78,1.3); next+=5.55; }
    for(let t=.6;t<l;t+=.8) if(Math.sin((s+t)*.33+seed)>.15) leaf.push([a[0]+ux*t+(r()-.5)*.5,top+.42+r()*.2,a[1]+uz*t+(r()-.5)*.5,.42+r()*.3]); s+=l; }
  for(const [x,y,z,q] of leaf){ const m=new THREE.Mesh(M.leafG,M.leaf); m.position.set(x,y,z); m.scale.set(q*1.25,q*.62,q*1.25); m.rotation.y=r()*6; m.castShadow=true; scene.add(m); if(r()<.4){ const d=m.clone(); d.position.y-=.5+r()*.6; d.scale.set(q*.7,q*1.1,q*.7); scene.add(d); } }
}
function sqrGate(G, M, id){ const [ax,az,bx,bz]=G, l=Math.hypot(bx-ax,bz-az), rot=Math.atan2(bx-ax,bz-az), g=Math.max(groundH(ax,az),groundH(bx,bz)), H=5.6, S=[]; for(const [x,z] of [[ax,az],[bx,bz]]){ const y=groundH(x,z); sqrBox(.9,g+H-y,1.1,x,(y+g+H)/2,z,rot,M.pillar); S.push(sqrSolid(sqrRect(x,z,rot,.46,.56),H,id--)); } tplShape(S,(ax+bx)/2,(az+bz)/2,H+.5,(bx-ax)/l,(bz-az)/l,-l/2-.7,l/2+.7,.75,true); sqrBox(1.05,.85,l+1.1,(ax+bx)/2,g+H+.1,(az+bz)/2,rot,M.beam); }

// lampy: [x, z, kam mieri rameno]; dva stožiare východne od kruhu sú na snímke, ostatné sú odhad (rozstup ako tiene v okolí); stavia ich dnInitLamps
const SQR_LAMPS=[[532.4,-424.2,513.8,-423.2],[534.2,-432.6,513.8,-423.2],[489.2,-409.5,492.4,-406.8],[504,-396.1,500.7,-398.9],[457,-424.9,457.4,-428.4],[473.6,-422.2,474,-425.4],[503.1,-354.4,506.2,-354.7],[505.8,-371.6,508.6,-372],[508.2,-389.7,511,-390],[508,-455.6,511.3,-455],[509.9,-472.2,513,-472],[531,-467.2,533,-469.3],[551,-448.9,553,-451],[546.4,-424.6,545,-427.5],[496.2,-448.2,493.6,-445.2],[540.1,-410.5,537.5,-407.4]];
function sqrLamps(){ return SQR_LAMPS.map(([x,z,tx,tz])=>{ const l=Math.hypot(tx-x,tz-z); return { x, z, ax:(tx-x)/l, az:(tz-z)/l, rx:tx, rz:tz }; }); }
function sqrFootSkip(pts){ return pts.every(p=>p.x>474 && p.x<541 && p.z>-447 && p.z<-384) && !pts.some(p=>p.x>539.5 && p.z>-400); }   // oblúkový chodník má vlastnú dlažbu

function buildSquare(){
  const C=SQR.c, rampRot=Math.atan2(17.5,-14.9); SQR.on=true; treesClearNear(C.x,C.z,SQR.R-.5); for(const L of SQR_PERG) for(const p of L) treesClearNear(p[0],p[1],2.2); treesClearNear(SQR.nw.x,SQR.nw.z,4.5); treesClearNear(SQR.se.x,SQR.se.z,4.5); treesClearNear(496.2,-402.6,8);
  const slab=sqrPave(31,512,512,128,64,[226,221,209],14,'#c0baad',4), sett=sqrPave(47,512,512,32,32,[170,163,151],40,'#8b8478',5), ringT=sqrPave(59,512,512,64,64,[193,184,166],18,'#a59d88',4);
  const cob=sqrBuf(), li=sqrBuf(), ring=sqrBuf(), ln=sqrBuf(), dk=sqrBuf(), me=sqrBuf();
  for(const P of SQR_COBBLE) sqrFill(cob,P,.05,1.7,.72);
  sqrFill(li,SQR_LIGHT,.055,2.4,rampRot); for(const [L,a,b] of SQR_PATHS) sqrStrip(li,L,a,b,.055,2.4); sqrStrip(li,SQR_ARC,.95,.95,.055,2.4); sqrRing(li,C,0,SQR.R,.06,2.4);
  for(let k=0;k<14;k++){ const t=k/13; sqrStrip(li,[[511.4+56*t,-350.2-81*t],[512.3+56*t,-351.6-81*t],[513.2+56*t,-353-81*t]],1.25,1.25,.055,2.4); }   // svetlé polia medzi stromami pri východnej ceste (odhad rozstupu)
  for(const [a,b] of [[10.6,11.8],[6.9,8.2]]) sqrRing(ring,C,a,b,.065,1.2);
  // tenké tmavé škáry: lúče od stredu k bránam, bazénom a okolo suchej fontány
  for(const [a,b] of [[[506.2,-433.2],[496.1,-445.5]],[[507.3,-427.5],[492.6,-435]],[[518.6,-419.6],[543.2,-407]],[[516.6,-417.6],[528.6,-404.2]],[[509.6,-419.7],[482.9,-399.4]],[[511.4,-418.2],[495.3,-388.8]],[[498.6,-410.3],[503.7,-406]],[[503.7,-406],[493.9,-394.5]],[[493.9,-394.5],[488.7,-399]],[[488.7,-399],[498.6,-410.3]]]) sqrLine(ln,a,b,.085,.068);
  sqrRing(ln,C,5.25,5.4,.068,1);
  // rad tmavých kociek v dlažbe pozdĺž chodníkov a kruhu
  const dot=(x,z,r)=>sqrStrip(dk,[[x-r,z],[x,z],[x+r,z]],r,r,.07,1); for(let k=0;k<46;k++){ const a=k/46*Math.PI*2; if(a>.85 && a<2.4) continue; dot(C.x+Math.cos(a)*14.4,C.z+Math.sin(a)*14.4,.1); }
  for(const L of [SQR_PATHS[0][0],SQR_PATHS[1][0]]) for(let k=0;k<L.length-1;k++){ const a=L[k], b=L[k+1], l=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.round(l/1.75); for(let i=0;i<n;i++) dot(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,.1); }
  // trysky suchej fontány: dva rady po desať
  const J=[]; for(let i=0;i<10;i++){ const t=i/9; for(const [a,b,q] of [[[498.6,-408.6],[490.2,-398.8],0],[[501.6,-405.8],[493.3,-396.2],1]]){ const x=a[0]+(b[0]-a[0])*t, z=a[1]+(b[1]-a[1])*t; sqrRing(dk,{ x, z },0,.34,.07,1); J.push({ x, z, y:groundH(x,z)+.08, h:1.6, k:i+q*.5, q }); } }
  sqrFill(me,[[516.8,-439.6],[518.6,-442.4],[523.4,-443.4],[527.6,-446.2],[530.3,-444.4],[533.4,-440.4],[529.6,-435],[531,-432.8],[526.6,-429.8],[524.8,-430.4],[520.4,-435.8]],.06,2,.6);
  sqrFlat(cob,sqrGroundMat(sett,0xf2efe9,0),.5); sqrFlat(li,sqrGroundMat(slab,0xffffff,1),.52); sqrFlat(me,sqrGroundMat(slab,0xfff2da,1),.53); sqrFlat(ring,sqrGroundMat(ringT,0xffffff,2),.54); sqrFlat(ln,sqrGroundMat(null,0x6a665d,3),.56); sqrFlat(dk,sqrGroundMat(null,0x4b4944,4),.57);

  const pilT=new THREE.CanvasTexture(texCanvas(64,256,(g,W,H)=>{ g.fillStyle='#c9c7c1'; g.fillRect(0,0,W,H); const r=artRnd(7); for(let i=0;i<2500;i++){ g.fillStyle=r()<.5? 'rgba(0,0,0,.04)' : 'rgba(255,255,255,.05)'; g.fillRect(r()*W,r()*H,2,2); } g.fillStyle='#2f3133'; for(let k=0;k<5;k++) g.fillRect(0,H*(.42+k*.1),W,H*.035); }));
  const L=c=>new THREE.MeshLambertMaterial({ color:c }), M={ pillar:new THREE.MeshLambertMaterial({ map:pilT }), beam:L(0xcfcdc7), leaf:L(0x4f7f36), leafG:new THREE.IcosahedronGeometry(1,1), conc:L(0xbdb9b0), wood:L(0x8a5a34), dark:L(0x3a3d40), rim:L(0xd9d5cb), water:new THREE.MeshPhongMaterial({ color:0x4b7a86, shininess:90, specular:0x9fb6c0 }) };
  SQR_PERG.forEach((P,k)=>sqrPergola(P,M,k*3+2,-7920-k*20)); SQR_GATE.forEach((G,k)=>sqrGate(G,M,-7960-k*4));
  // bazény: severozápadný (štvorec s vodným zvonom + šikmý obdĺžnik s tromi tryskami), juhovýchodný otočený na roh
  const y1=sqrPool([[486.9,-436.6],[486.4,-431.6],[491.6,-431.2],[491.95,-435.6]],.62,M,-7902), y2=sqrPool([[492.1,-435.9],[494.8,-438.9],[492.1,-441.4],[488.2,-436.8]],.62,M,-7904), y3=sqrPool([[527.8,-402.7],[531.7,-407.3],[536.2,-403.4],[532.3,-398.8]],.62,M,-7905);
  for(const [x,z] of [[490.8,-437.9],[491.5,-438.7],[492.2,-439.5]]) J.push({ x, z, y:y2, h:.7, k:0, q:2 });
  // pamätník: obelisk na stupňovitom podstavci, čelom ku kruhu
  { const O=SQR.mem, gy=groundH(O.x,O.z), rot=Math.atan2(C.x-O.x,C.z-O.z), ob=L(0xe6e1d5), st=L(0xd4d0c6); for(const [w,h,y] of [[6.6,.3,0],[5.4,.3,.3],[4.3,.35,.6]]) sqrBox(w,h,w*.8,O.x,gy+y+h/2+.04,O.z,rot,st); sqrBox(3,1.5,2.2,O.x,gy+.95+.75,O.z,rot,ob);
    const sh=new THREE.CylinderGeometry(.85,1.25,15,4,1); sh.rotateY(Math.PI/4); sh.scale(1.3,1,.85); const m=new THREE.Mesh(sqrFacet(sh),ob); m.position.set(O.x,gy+2.45+7.5,O.z); m.rotation.y=rot; m.castShadow=true; scene.add(m);
    const cp=new THREE.ConeGeometry(1.05,1.4,4); cp.rotateY(Math.PI/4); cp.scale(1.15,1,.75); const c=new THREE.Mesh(sqrFacet(cp),ob); c.position.set(O.x,gy+2.45+15.7,O.z); c.rotation.y=rot; scene.add(c); const q=sqrSolid(sqrRect(O.x,O.z,rot,3.3,2.7),18,-7903); q.type='pylon'; q.yT=gy+18; }
  // lavičky: popri rampe, na oblúku a pri bazénoch
  const row=(ax,az,bx,bz,off,T,flip)=>{ const l=Math.hypot(bx-ax,bz-az), ux=(bx-ax)/l, uz=(bz-az)/l, nx=-uz*off, nz=ux*off, rot=Math.atan2(-nx,-nz)+(flip? Math.PI : 0); T.forEach((t,i)=>{ sqrBench(ax+ux*t+nx,az+uz*t+nz,rot,M); if(i%2===0) sqrBin(ax+ux*(t+1.7)+nx,az+uz*(t+1.7)+nz,M); }); };
  row(497.8,-416.7,482.9,-399.2,.95,[3.4,8,12.6,17.4]); row(510.2,-406.5,495,-388.2,-.95,[4.2,9.4,14.6,19.6]); row(518.3,-384,525.2,-386.8,.85,[1.6,5]); row(525.2,-386.8,536.2,-395.2,.95,[2.2,5.6,9]); row(480.6,-438.2,477.2,-431.4,1.4,[1,3.4,5.8],false); row(484,-456.3,505.7,-437.5,.9,[8.5,12.5,16.5,20.5,24.5]); row(529.4,-417.2,546.4,-402.6,.9,[5,10,15]);
  // trojboké informačné stĺpy (biely rám, tmavá výplň bez textu)
  for(const [x,z] of [[463,-422.6],[509.9,-359.4]]){ const y=groundH(x,z)+.05, a=new THREE.Mesh(new THREE.CylinderGeometry(.95,.95,2.3,3),M.rim), b=new THREE.Mesh(new THREE.CylinderGeometry(.99,.99,1.75,3,1,true),M.dark); a.position.set(x,y+1.15,z); b.position.set(x,y+1.2,z); a.castShadow=true; for(const m of [a,b]){ m.rotation.y=.4; scene.add(m); } tplShape([sqrSolid(sqrRect(x,z,0,.7,.7),2.3,-7970-(x|0)%7)],x,z,2.3,1,0,-1.1,1.1,1.1,true); }
  sqrWater(J,[[SQR.nw.x,y1,SQR.nw.z,2.05],[SQR.se.x,y3,SQR.se.z,1.4]]);
}

/* ---------- voda: trysky a vodné zvony ---------- */
function sqrWater(J, bells){
  const st=texCanvas(64,128,(g,W,H)=>{ const r=artRnd(5); g.clearRect(0,0,W,H); for(let i=0;i<46;i++){ const x=r()*W; g.fillStyle='rgba(255,255,255,'+(.25+r()*.6)+')'; g.fillRect(x,r()*H*.3,1+r()*2,H*(.4+r()*.6)); } }), map=new THREE.CanvasTexture(st); map.wrapS=map.wrapT=THREE.RepeatWrapping;
  const mat=SQR.mat=new THREE.MeshBasicMaterial({ map, color:0xeaf6fb, transparent:true, opacity:.62, depthWrite:false, side:THREE.DoubleSide }); mat.userData.glow=true;                              // v noci sú fontány osvetlené
  const g=new THREE.CylinderGeometry(.03,.085,1,7,1,true); g.translate(0,.5,0); const I=new THREE.InstancedMesh(g,mat,J.length); I.frustumCulled=false; I.renderOrder=3; I.userData.noBatch=true; scene.add(I); SQR.jets={ I, J };
  const s=new THREE.CylinderGeometry(.32,.5,1,12,1,true); s.translate(0,.5,0); const F=new THREE.InstancedMesh(s,mat,J.length); F.frustumCulled=false; F.renderOrder=3; F.userData.noBatch=true; scene.add(F); SQR.jets.F=F;
  for(const [x,y,z,r] of bells){ const b=new THREE.SphereGeometry(r,26,9,0,Math.PI*2,0,Math.PI*.5), m=new THREE.Mesh(b,mat), p=new THREE.Mesh(new THREE.CylinderGeometry(.06,.09,r*.9,8),new THREE.MeshLambertMaterial({ color:0x8a9094 })); b.scale(1,.82,1); m.position.set(x,y,z); m.renderOrder=3; p.position.set(x,y+r*.42,z); m.userData.noBatch=p.userData.noBatch=true; scene.add(m); scene.add(p); SQR.bells.push({ m, r }); }
  sqrUpdate(0,true);
}
const _sqM=new THREE.Matrix4();
function sqrUpdate(dt, force){
  const S=SQR; if(!S.jets) return; const near=force || Math.hypot(camera.position.x-S.c.x,camera.position.z-S.c.z)<(IS_TOUCH? 150 : 260);
  if(S.wOff!==ZIM.on){ S.wOff=ZIM.on; S.near=null; for(const b of S.bells) b.m.visible=!ZIM.on; }                     // v zime netečú (winter.js)
  if(near!==S.near){ S.near=near; S.jets.I.visible=S.jets.F.visible=near && !ZIM.on; } if(!near || ZIM.on && !force) return;
  S.t+=dt; S.mat.map.offset.y-=dt*1.7; const t=S.t, J=S.jets.J, m=(t/14|0)%4;                       // suchá fontána strieda štyri obrazce
  for(let i=0;i<J.length;i++){ const j=J[i]; let h=j.h; if(j.q<2){ const w=t*1.6; h= m===0? 1.1+.9*Math.sin(w+j.k*.7) : m===1? (Math.sin(w*.9+j.q*Math.PI)>0? 2.3 : .25) : m===2? 2.6*Math.max(.08,1-Math.abs(((w*1.5+j.k)%11)-5)*.34) : 1.5+.25*Math.sin(w*3+j.k*2.3); } else h=.7+.12*Math.sin(t*3+i);
    j.v=(j.v||0)+(h-(j.v||0))*Math.min(1,dt*4+(dt? 0 : 1)); const v=Math.max(.05,j.v); _sqM.makeScale(1,v,1); _sqM.setPosition(j.x,j.y,j.z); S.jets.I.setMatrixAt(i,_sqM); _sqM.makeScale(.5+v*.25,Math.min(.35,v*.2),.5+v*.25); _sqM.setPosition(j.x,j.y,j.z); S.jets.F.setMatrixAt(i,_sqM); }
  S.jets.I.instanceMatrix.needsUpdate=S.jets.F.instanceMatrix.needsUpdate=true; S.bells.forEach((b,i)=>{ const q=1+.03*Math.sin(t*2.3+i*2); b.m.scale.set(q,1.02-.03*Math.sin(t*2.9+i),q); b.m.rotation.y+=dt*.4; });
}
