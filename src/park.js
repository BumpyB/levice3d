'use strict';
// Levice 3D – Mestský park: altánok (v ňom díler, pervitin.js), jazierko s kamenným brehom, mostík, fontána a mozaiková ryba
/* Predloha: fotky používateľa. Obrys jazierka, os mostíka, bod fontány a chodník okolo ryby sú z OpenStreetMap (270533109, 270533087, amenity=fountain,
   1491879109), pôdorys altánku z leteckého merania (lls3445). Odhad: hĺbka a výška hladiny, polomer kruhovej časti mostíka, poloha kamenného
   múrika pri fontáne, rozmery ryby a výška altánku. */
const PRK={ L:0, pond:null, bb:null, deck:null, jets:null, t:0, near:null };
const PRK_POND=[[312.2,82.5],[309.2,80.7],[307.1,78.9],[307.5,75.1],[309.8,71.4],[313.2,65.5],[314.5,59],[313.1,55.1],[309.9,51.4],[307.9,47.3],[308.2,42.1],[311.6,37.6],[317.6,35],[322.3,35.8],[327.9,38.7],[330.8,43.6],[331.4,50.5],[332.9,57],[337.5,61],[343.6,62.9],[349.1,63.8],[353,66.9],[354.6,72.2],[354.2,77.2],[353.7,81],[354.5,84],[358.3,88.8],[363.4,92],[366.1,96.6],[366.5,100.6],[363.7,103.6],[360.1,104.6],[356.5,104.6],[353.1,103.5],[349.6,100.6],[347.3,97.2],[344.4,89],[340.2,83.6],[335.9,81.3],[331.4,79.4],[327.6,79.5],[324,80.3],[320,81.4],[316.1,82.6]];
const PRK_BR={ ax:358.8, az:81.1, bx:337.7, bz:87.6, w:1.75, r:4.3, ext:1.6 };   // mostík: polovičná šírka, polomer kruhovej časti v strede, presah na breh
const PRK_JET={ x:356.9, z:98.3 }, PRK_FISH={ x:322.4, z:106.1, dx:.97, dz:.25 }, PRK_BANK=2.6;                // ryba: hlava smerom na východ; šírka svahu brehu

/* ---------- jazierko: obrys, hladina, dno ---------- */
function prkPrepare(){
  const P=PRK_POND, n=P.length, out=[]; for(let i=0;i<n;i++){ const a=P[(i+n-1)%n], b=P[i], c=P[(i+1)%n], d=P[(i+2)%n], K=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/1.1));      // Catmull–Rom: hladký breh
    for(let k=0;k<K;k++){ const t=k/K, q=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t); out.push({ x:q(0), z:q(1) }); } }
  if(polyArea(out)<0) out.reverse(); let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,m=1e9; for(const p of out){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); m=Math.min(m,groundH(p.x,p.z)); }
  PRK.pond=out; PRK.bb=[x0,x1,z0,z1]; PRK.L=m-.38; const a={ pts:out, kind:'pond', name:null, own:true }; WORLD.waterAreas.push(a); const cx=(x0+x1)/2, cz=(z0+z1)/2, c=WATER_FLOW.lake, [wx,wz]=WATER_WIND;
  WATER.recs.push({ a, y:()=>PRK.L, uv:(x,z)=>[wx*c, wz*c, (x-cx)*wx+(z-cz)*wz, (x-cx)*wz-(z-cz)*wx], sink:true, level:PRK.L });
  const B=PRK_BR, l=Math.hypot(B.bx-B.ax,B.bz-B.az); PRK.deck={ mx:(B.ax+B.bx)/2, mz:(B.az+B.bz)/2, ux:(B.bx-B.ax)/l, uz:(B.bz-B.az)/l, hl:l/2, ya:groundH(B.ax,B.az)+.13, yb:groundH(B.bx,B.bz)+.13 };
}
// stromy, ktoré by rástli z vody, z dlažby okolo ryby alebo cez strechu altánku
function prkClear(){ const b=PRK.bb; for(let x=b[0];x<=b[1];x+=3) for(let z=b[2];z<=b[3];z+=3) if(prkIn(x,z)) treesClearNear(x,z,2.6); for(let k=-1;k<=1;k++) treesClearNear(270.4,42.8+k*3,2.6); treesClearNear(PRK_JET.x,PRK_JET.z,5); }
function prkIn(x,z){ const b=PRK.bb; return !!b && x>b[0] && x<b[1] && z>b[2] && z<b[3] && pointInPoly(x,z,PRK.pond); }
function prkEdge(x,z){ let d=1e9; const P=PRK.pond; for(let i=0,j=P.length-1;i<P.length;j=i++) d=Math.min(d,pointSegDist(x,z,P[j].x,P[j].z,P[i].x,P[i].z)); return d; }
function prkDeckY(x,z){ const D=PRK.deck; if(!D) return null; const u=(x-D.mx)*D.ux+(z-D.mz)*D.uz, v=-(x-D.mx)*D.uz+(z-D.mz)*D.ux, B=PRK_BR; if(!(Math.abs(u)<D.hl+B.ext && Math.abs(v)<B.w || u*u+v*v<B.r*B.r)) return null; return D.ya+(D.yb-D.ya)*Math.max(0,Math.min(1,u/D.hl/2+.5)); }
// výška povrchu pre surfaceH (bridges.js): mostík alebo svah a dno jazierka; null = obyčajný terén
function prkH(x,z){ const b=PRK.bb; if(!b || x<b[0]-4 || x>b[1]+4 || z<b[2]-4 || z>b[3]+4 || HIST.on) return null; const y=prkDeckY(x,z); if(y!==null) return y; const T=PRK.ter; if(T && pointInPoly(x,z,T.pts)) return T.y; if(!prkIn(x,z)) return null; const k=Math.min(1,prkEdge(x,z)/PRK_BANK), g=groundH(x,z), f=PRK.L-.55; return g+(f-g)*k; }
// otvor v textúre terénu (scene.js) ako pri korytách potokov
function prkGroundCut(g, X, Z){
  const b=PRK.bb; if(!b) return; const P=PRK.pond, path=()=>{ g.beginPath(); P.forEach((p,i)=> i? g.lineTo(X(p.x),Z(p.z)) : g.moveTo(X(p.x),Z(p.z))); g.closePath(); };
  g.save(); g.globalAlpha=1; g.fillStyle='#b9b5a6'; g.strokeStyle='#b9b5a6'; g.lineJoin='round'; g.lineWidth=Math.abs(X(1.1)-X(0)); path(); g.fill(); g.stroke(); g.globalCompositeOperation='destination-out'; g.globalAlpha=.8; g.fill(); g.stroke(); g.restore();      // o pol metra širší: hranu textúry prekryje kameň
}
function prkStoneTex(){
  const t=new THREE.CanvasTexture(texCanvas(256,256,(g,W,H)=>{ const r=artRnd(77); g.fillStyle='#8d897c'; g.fillRect(0,0,W,H); for(let i=0;i<620;i++){ const x=r()*W, y=r()*H, s=6+r()*9, v=198+r()*50|0; for(const [ox,oy] of [[0,0],[W,0],[-W,0],[0,H],[0,-H]]){ g.fillStyle='rgb('+v+','+(v-3)+','+(v-12)+')'; g.beginPath(); for(let k=0;k<6;k++){ const a=k/6*6.283+i, q=s*(.62+.38*Math.abs(Math.sin(i*3.1+k*2.3))); k? g.lineTo(x+ox+Math.cos(a)*q,y+oy+Math.sin(a)*q) : g.moveTo(x+ox+Math.cos(a)*q,y+oy+Math.sin(a)*q); } g.closePath(); g.fill(); g.strokeStyle='rgba(90,86,74,.55)'; g.stroke(); } } }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return t;
}
function prkGeo(pos, uv, idx){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); if(idx) g.setIndex(idx); g.computeVertexNormals(); return g; }
function prkMesh(g, m, par){ const o=new THREE.Mesh(g,m); o.castShadow=o.receiveShadow=true; (par||scene).add(o); return o; }
function prkPondBuild(){
  const P=PRK.pond, n=P.length, f=PRK.L-.55, pos=[], uv=[], idx=[]; let s=0;
  for(let i=0;i<=n;i++){ const p=P[i%n], a=P[(i+n-1)%n], b=P[(i+1)%n], l=Math.hypot(b.x-a.x,b.z-a.z)||1; let nx=-(b.z-a.z)/l, nz=(b.x-a.x)/l; if(!prkIn(p.x+nx*.4,p.z+nz*.4)){ nx=-nx; nz=-nz; } if(i) s+=Math.hypot(p.x-a.x,p.z-a.z); const g=groundH(p.x,p.z);      // (nx, nz) = do vody
    for(const [o,y] of [[-1.4,null],[-.7,null],[-.1,null],[PRK_BANK*.5,g+(f-g)*.5],[PRK_BANK,f]]){ const x=p.x+nx*o, z=p.z+nz*o; pos.push(x, y===null? groundH(x,z)+(o<-1? -.12 : .05) : y, z); uv.push(s/2.6,o/2.6); } }
  const tr=(a,b,c)=>{ const p=pos, up=(p[b*3+2]-p[a*3+2])*(p[c*3]-p[a*3])-(p[b*3]-p[a*3])*(p[c*3+2]-p[a*3+2]); up>0? idx.push(a,b,c) : idx.push(a,c,b); };      // každý trojuholník lícom hore, inak na ňom v zime nedrží sneh
  for(let i=0;i<n;i++) for(let k=0;k<4;k++){ const a=i*5+k, b=a+5; tr(a,b,a+1); tr(a+1,b,b+1); }
  const st=new THREE.MeshLambertMaterial({ map:prkStoneTex() }), bank=prkMesh(prkGeo(pos,uv,idx),st); bank.castShadow=false; bank.userData.noBatch=true;
  const tri=THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(p.x,p.z)),[]), bed=new THREE.MeshLambertMaterial({ color:0x4c5444, side:THREE.DoubleSide }); prkMesh(prkGeo(P.flatMap(p=>[p.x,f-.02,p.z]),P.flatMap(p=>[p.x,p.z]),tri.flat()),bed).castShadow=false;
}

/* ---------- mostík: dlažba z kociek, ružovkastá žula, stĺpiky zábradlia ---------- */
function prkGranite(){ if(PRK.gr) return PRK.gr; const t=new THREE.CanvasTexture(texCanvas(128,128,(g,W,H)=>{ const r=artRnd(19); g.fillStyle='#c2aca2'; g.fillRect(0,0,W,H); for(let i=0;i<1500;i++){ const v=r(); g.fillStyle=v<.4? 'rgba(236,222,212,.6)' : v<.75? 'rgba(160,126,116,.5)' : 'rgba(96,84,82,.4)'; g.fillRect(r()*W,r()*H,1+r()*2.4,1+r()*2); } })); t.wrapS=t.wrapT=THREE.RepeatWrapping; return PRK.gr=new THREE.MeshLambertMaterial({ map:t }); }
function prkBridgeBuild(){
  const D=PRK.deck, B=PRK_BR, gr=prkGranite(), rot=-Math.atan2(D.uz,D.ux), G=new THREE.Group(), L=(D.hl+B.ext)*2, sl=(D.yb-D.ya)/(D.hl*2); G.position.set(D.mx,(D.ya+D.yb)/2,D.mz); G.rotation.y=rot; scene.add(G);      // miestne x = pozdĺž mostíka
  const st=artSettTex().clone(); st.needsUpdate=true; st.repeat.set(1,1); const sm=new THREE.MeshLambertMaterial({ map:st, color:0xa9a7a6 });
  const box=(w,h,d,x,y,z,ry,m)=>{ const g=new THREE.BoxGeometry(w,h,d), o=prkMesh(g,m||gr,G); o.position.set(x,y+x*sl,z); o.rotation.set(0,ry||0,ry? 0 : Math.atan(sl)); return o; };
  const top=[], tu=[], v3=(x,z)=>{ top.push(x,x*sl,z); tu.push(x/1.7,z/1.7); }, tri=(a,b,c)=>{ v3(...a); v3(...b); v3(...c); };      // vrch: pás a kruh v jednej rovine
  const a0=Math.asin(B.w/B.r), xk=B.r*Math.cos(a0); for(const s of [-1,1]){ const p=s*xk, q=s*L/2; if(s>0){ tri([p,-B.w],[p,B.w],[q,B.w]); tri([p,-B.w],[q,B.w],[q,-B.w]); } else { tri([q,-B.w],[q,B.w],[p,B.w]); tri([q,-B.w],[p,B.w],[p,-B.w]); } }
  for(let i=0;i<40;i++){ const a=i/40*Math.PI*2, b=(i+1)/40*Math.PI*2; tri([0,0],[Math.cos(b)*B.r,Math.sin(b)*B.r],[Math.cos(a)*B.r,Math.sin(a)*B.r]); } prkMesh(prkGeo(top,tu),sm,G).castShadow=false;
  box(L,.42,B.w*2+.24,0,-.235,0,0); const disc=prkMesh(new THREE.CylinderGeometry(B.r+.1,B.r+.1,.42,40),gr,G); disc.position.y=-.235; for(let i=0;i<6;i++){ const a=i/6*Math.PI*2+.4, c=prkMesh(new THREE.CylinderGeometry(.2,.2,1.9,10),gr,G); c.position.set(Math.cos(a)*3.1,-1.3,Math.sin(a)*3.1); }
  // zábradlie: rovné kusy na nájazdoch, medzi nimi oblúky okolo kruhovej časti
  const spots=[], wr=(x,z)=>({ x:D.mx+D.ux*x-D.uz*z, z:D.mz+D.uz*x+D.ux*z }); let id=-9400; const rail=(x0,z0,x1,z1)=>{ const l=Math.hypot(x1-x0,z1-z0), ry=-Math.atan2(z1-z0,x1-x0), mx=(x0+x1)/2, mz=(z0+z1)/2, n=Math.max(1,Math.round(l/.27)); box(l+.06,.14,.3,mx,.08,mz,ry||1e-4); box(l+.06,.12,.32,mx,.97,mz,ry||1e-4); for(let i=0;i<n;i++) spots.push([x0+(x1-x0)*(i+.5)/n,z0+(z1-z0)*(i+.5)/n]); const w=wr(mx,mz); sqrSolid(sqrRect(w.x,w.z,rot+ry,l/2,.14),1.1,id--); };
  const v=B.w-.1, R=B.r-.12, b0=Math.asin(v/R), xe=R*Math.cos(b0), post=(x,z)=>box(.34,1.06,.34,x,.5,z,1e-4); for(const s of [-1,1]){ for(const e of [-1,1]){ rail(e*(D.hl+.5),s*v,e*xe,s*v); post(e*(D.hl+.5),s*v); post(e*xe,s*v); } const N=10; for(let i=0;i<N;i++){ const a=b0+(Math.PI-2*b0)*i/N, b=b0+(Math.PI-2*b0)*(i+1)/N; rail(Math.cos(a)*R,s*Math.sin(a)*R,Math.cos(b)*R,s*Math.sin(b)*R); } }
  const g=new THREE.LatheGeometry([[.085,0],[.085,.07],[.05,.12],[.055,.2],[.082,.33],[.06,.5],[.05,.62],[.082,.7],[.082,.76]].map(q=>new THREE.Vector2(q[0],q[1])),IS_TOUCH? 6 : 9), I=new THREE.InstancedMesh(g,gr,spots.length), M=new THREE.Matrix4(); spots.forEach(([x,z],i)=>{ M.makeTranslation(x,.15+x*sl,z); I.setMatrixAt(i,M); }); I.castShadow=I.receiveShadow=true; I.frustumCulled=false; I.userData.noBatch=true; G.add(I);
}

/* ---------- fontána: prúdy do oblúka zo stredu a kamenný múrik v tvare podkovy ---------- */
function prkFountainBuild(){
  const y=PRK.L, gr=prkGranite(), F=PRK_JET, W=[], Wu=[], c={ x:F.x-3.9, z:F.z-.7 }, K=26, q=k=>{ const a=.55+(Math.PI*2-1.1)*k/K; return [Math.cos(a)*3.15,Math.sin(a)*2.5]; };      // podkova otvorená k fontáne
  for(let k=0;k<K;k++){ const a=q(k), b=q(k+1), e=(p,s)=>{ const l=Math.hypot(p[0],p[1]); return [c.x+p[0]*(1+s*.24/l),c.z+p[1]*(1+s*.24/l)]; }, A=e(a,-1), B=e(a,1), C=e(b,1), D=e(b,-1), h=y+.52, f=y-.6, quad=(p,r,s,t)=>{ for(const [v,u] of [[p,[0,0]],[r,[1,0]],[s,[1,1]],[p,[0,0]],[s,[1,1]],[t,[0,1]]]){ W.push(...v); Wu.push(...u); } };
    quad([B[0],f,B[1]],[B[0],h,B[1]],[C[0],h,C[1]],[C[0],f,C[1]]); quad([D[0],f,D[1]],[D[0],h,D[1]],[A[0],h,A[1]],[A[0],f,A[1]]); quad([A[0],h,A[1]],[D[0],h,D[1]],[C[0],h,C[1]],[B[0],h,B[1]]); if(k===0) quad([A[0],f,A[1]],[A[0],h,A[1]],[B[0],h,B[1]],[B[0],f,B[1]]); if(k===K-1) quad([C[0],f,C[1]],[C[0],h,C[1]],[D[0],h,D[1]],[D[0],f,D[1]]); }
  const gd=gr.clone(); gd.side=THREE.DoubleSide; prkMesh(prkGeo(W,Wu),gd);
  const tx=new THREE.CanvasTexture(texCanvas(32,256,(g,w,h)=>{ const r=artRnd(9); g.clearRect(0,0,w,h); for(let i=0;i<120;i++){ g.fillStyle='rgba(255,255,255,'+(.45+r()*.55)+')'; g.fillRect(r()*w,r()*h,3+r()*9,3+r()*9); } })); tx.wrapS=tx.wrapT=THREE.RepeatWrapping;
  const mat=new THREE.MeshBasicMaterial({ map:tx, color:0xf2f8fb, transparent:true, opacity:.85, depthWrite:false, side:THREE.DoubleSide }), pos=[], uv=[], idx=[], S=16, N=22;
  const strip=(a,r,h,w0,w1)=>{ for(const [ex,ez] of [[-Math.sin(a),Math.cos(a)],[0,0]]){ const b=pos.length/3; for(let k=0;k<=S;k++){ const t=k/S, d=.12+r*t, yy=4*h*t*(1-t), w=w0+(w1-w0)*t; const up=ex===0 && ez===0; pos.push(Math.cos(a)*d-ex*w,yy-(up? w : 0),Math.sin(a)*d-ez*w, Math.cos(a)*d+ex*w,yy+(up? w : 0),Math.sin(a)*d+ez*w); uv.push(0,t*2.4,1,t*2.4); if(k<S){ const i=b+k*2; idx.push(i,i+1,i+2,i+1,i+3,i+2); } } } };      // dva skrížené pásy: prúd je vidieť z boku aj zhora
  for(let i=0;i<N;i++) strip(i/N*Math.PI*2,3.9,2.9,.02,.05); for(let i=0;i<9;i++) strip(i/9*Math.PI*2+.2,.55,1.5+.5*(i%3),.04,.09);
  const J=new THREE.Mesh(prkGeo(pos,uv,idx),mat), foam=new THREE.Mesh(new THREE.CircleGeometry(1.15,20),new THREE.MeshBasicMaterial({ map:tx, color:0xffffff, transparent:true, opacity:.7, depthWrite:false })); foam.rotation.x=-Math.PI/2; foam.position.y=.05; J.position.set(F.x,y+.04,F.z); J.renderOrder=3; foam.renderOrder=3; J.add(foam); J.userData.noBatch=foam.userData.noBatch=true; scene.add(J); PRK.jets={ J, tx, foam };
}
function prkUpdate(dt){
  const S=PRK.jets; if(!S) return; const on=!ZIM.on && !HIST.on && Math.hypot(camera.position.x-PRK_JET.x,camera.position.z-PRK_JET.z)<(IS_TOUCH? 140 : 280); if(S.J.visible!==on) S.J.visible=on; if(!on || !dt) return;      // v zime netečie
  PRK.t+=dt; S.tx.offset.y=-(PRK.t*1.5)%1; S.J.scale.set(1,1+.03*Math.sin(PRK.t*2.1),1); S.foam.rotation.z=PRK.t*.7;
}

/* ---------- mozaiková ryba (ihrisko Čarovná rybka) ---------- */
// prierezy tela: x, stred y, polovičná výška, polovičná šírka; chvost je nízky jazyk na dlažbe, hlava sa končí okrúhlou tlamou
const PRK_BODY=[[-3.3,0,.1,.75],[-2.5,0,.36,1.05],[-1.6,0,.95,1.35],[-.8,0,1.6,1.6],[0,0,2.02,1.72],[.7,.05,2.05,1.64],[1.3,.3,1.7,1.36],[1.75,.62,1.2,1.02],[2.05,.84,.76,.74]];
function prkBody(x){ const B=PRK_BODY; let i=0; while(i<B.length-2 && x>B[i+1][0]) i++; const a=B[i], b=B[i+1]; let t=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0]))); const p=B[Math.max(0,i-1)], q=B[Math.min(B.length-1,i+2)]; return [1,2,3].map(j=>{ const v=a[j]+(b[j]-a[j])*t, m0=(b[j]-p[j])/(b[0]-p[0])*(b[0]-a[0]), m1=(q[j]-a[j])/(q[0]-a[0])*(b[0]-a[0]), t2=t*t, t3=t2*t; return t<=0 || t>=1? v : (2*t3-3*t2+1)*a[j]+(t3-2*t2+t)*m0+(3*t2-2*t3)*b[j]+(t3-t2)*m1; }); }
function prkFishTex(){      // u = pozdĺž tela (chvost 0, tlama 1), v = okolo; svetlé črepy, na bokoch modrá vlna so žltým lemom
  const t=new THREE.CanvasTexture(texCanvas(1024,1024,(g,W,H)=>{ const r=artRnd(31), pale=['#d9d6cc','#c3cbd2','#aebccb','#cfc3b4','#e4e0d6','#b7aca4','#c9b2a6','#9fb0c2','#d3d8da'], blue=['#2c49a0','#3b5fbd','#24397f','#4a74c8'], yel=['#d9b04a','#e3c260','#c99a3a']; g.fillStyle='#8f8a80'; g.fillRect(0,0,W,H); const n=46, s=W/n, P=[]; for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) P.push([(i+(i%n? r()*.7-.35 : 0))*s,(j+(j%n? r()*.7-.35 : 0))*s]);
    const tri=(a,b,c)=>{ const x=(a[0]+b[0]+c[0])/3/W, y=(a[1]+b[1]+c[1])/3/H; let L=pale; for(const m of [.055,.445]){ const w=m+(m<.2? 1 : -1)*(.03*Math.sin(x*15)+.02), d=Math.abs(y-w); if(x>.16 && x<.74){ if(d<.017+.012*x) L=blue; else if(d<.035+.012*x) L=yel; } } g.fillStyle=L[(r()*L.length)|0]; g.strokeStyle='#8f8a80'; g.lineWidth=2.2; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath(); g.fill(); g.stroke(); };
    for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const a=P[j*(n+1)+i], b=P[j*(n+1)+i+1], c=P[(j+1)*(n+1)+i+1], d=P[(j+1)*(n+1)+i]; if(r()<.5){ tri(a,b,c); tri(a,c,d); } else { tri(a,b,d); tri(b,c,d); } } })); t.flipY=false; t.anisotropy=8; return t;
}
function prkFishBuild(){
  const F=PRK_FISH, y=Math.max(...[[0,0],[5,0],[-5,0],[0,5],[0,-5]].map(q=>groundH(F.x+q[0],F.z+q[1])))+.1, G=new THREE.Group(); G.position.set(F.x,y,F.z); G.rotation.y=-Math.atan2(F.dz,F.dx); scene.add(G);
  const pv=artSettTex().clone(); pv.needsUpdate=true; pv.repeat.set(7,7); const pave=prkMesh(new THREE.CylinderGeometry(5.6,5.6,.9,40),[new THREE.MeshLambertMaterial({ color:0xb0a79c }),new THREE.MeshLambertMaterial({ map:pv, color:0xe0ac9e }),new THREE.MeshLambertMaterial({ color:0xb0a79c })],G); pave.position.y=-.45; pave.castShadow=false; pave.userData.noBatch=true;
  { const Q=Array.from({ length:20 },(_,k)=>({ x:F.x+Math.cos(k*.314159)*5.6, z:F.z+Math.sin(k*.314159)*5.6 })); if(polyArea(Q)<0) Q.reverse(); SURF_PADS.push({ pts:Q, y, cx:F.x, cz:F.z, x0:F.x-5.6, x1:F.x+5.6, z0:F.z-5.6, z1:F.z+5.6 }); }
  const H={ x:.62, y:.98, r:.52 }, U=72, V=64, pos=[], uv=[], idx=[], at=(x,a)=>{ const [c,ry,rz]=prkBody(x); return [x,c+ry*Math.sin(a),rz*Math.cos(a)]; };      // H = bočné otvory, cez ktoré deti preliezajú
  for(let i=0;i<=U;i++) for(let j=0;j<=V;j++){ const x=-3.3+5.35*i/U; pos.push(...at(x,j/V*Math.PI*2)); uv.push(i/U,j/V); }
  for(let i=0;i<U;i++) for(let j=0;j<V;j++){ const a=i*(V+1)+j, b=a+V+1, mx=(pos[a*3]+pos[(b+1)*3])/2, my=(pos[a*3+1]+pos[(b+1)*3+1])/2; if(Math.hypot(mx-H.x,my-H.y)<H.r) continue; idx.push(a,a+1,b, a+1,b+1,b); }
  prkMesh(prkGeo(pos,uv,idx),new THREE.MeshLambertMaterial({ map:prkFishTex(), side:THREE.DoubleSide }),G);
  const mos=(seed,c,rx,ry)=>{ const t=artMosaicTex(seed,c,260,[rx,ry]); return new THREE.MeshLambertMaterial({ map:t }); }, blue=mos(251,['#2c49a0','#3b5fbd','#24397f','#5d86d0'],7,1), brown=mos(252,['#8a3f2c','#a4553a','#6e2f24','#b97a4e'],7,1), ring=(L,r,m)=>prkMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map(q=>new THREE.Vector3(...q)),true),44,r,8,true),m,G);
  for(const s of [-1,1]){ const L=[]; for(let k=0;k<24;k++){ const a=k/24*Math.PI*2, x=H.x+Math.cos(a)*H.r, yy=H.y+Math.sin(a)*H.r, [c,ry,rz]=prkBody(x); L.push([x,yy,s*rz*Math.sqrt(Math.max(0,1-((yy-c)/ry)**2))]); } ring(L,.13,blue); }
  { const [c,ry,rz]=prkBody(2.05), L=[]; for(let k=0;k<24;k++){ const a=k/24*Math.PI*2; L.push([2.05,c+Math.sin(a)*ry,Math.cos(a)*rz]); } ring(L,.14,brown); }
  // koruna: okrový pás so zubami na temene, od neho dozadu červené oceľové rebrá
  const red=new THREE.MeshLambertMaterial({ color:0x9c2f2a, side:THREE.DoubleSide }), och=new THREE.MeshLambertMaterial({ color:0xb8913c, side:THREE.DoubleSide }), cp=[], cu=[]; { const [c,ry,rz]=prkBody(-.25), n=18; for(let k=0;k<n;k++){ const a=.5+(Math.PI-1)*k/n, b=.5+(Math.PI-1)*(k+1)/n, m=(a+b)/2, q=(t,h,o)=>[-.25+o,c+(ry+h)*Math.sin(t),(rz+h)*Math.cos(t)]; for(const o of [0,.3]){ cp.push(...q(a,-.05,o),...q(b,-.05,o),...q(b,.22,o), ...q(a,-.05,o),...q(b,.22,o),...q(a,.22,o), ...q(a,.22,o),...q(b,.22,o),...q(m,.44,o)); } cp.push(...q(a,.22,0),...q(b,.22,0),...q(b,.22,.3), ...q(a,.22,0),...q(b,.22,.3),...q(a,.22,.3)); } for(let i=0;i<cp.length/3;i++) cu.push(0,0); prkMesh(prkGeo(cp,cu),och,G); }
  const sweep=(pt,n,w,h,m)=>{ const p=[], u=[], ix=[]; for(let k=0;k<=n;k++){ const q=pt(k/n), a=pt(Math.max(0,k/n-.01)), b=pt(Math.min(1,k/n+.01)), t=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(), side=pt.side||new THREE.Vector3(1,0,0), nn=new THREE.Vector3().crossVectors(t,side).normalize(); for(const [e,f] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ p.push(q[0]+side.x*e*w+nn.x*f*h,q[1]+side.y*e*w+nn.y*f*h,q[2]+side.z*e*w+nn.z*f*h); u.push(0,0); } if(k<n) for(let j=0;j<4;j++){ const a0=k*4+j, a1=k*4+(j+1)%4; ix.push(a0,a1,a0+4, a1,a1+4,a0+4); } } const g=prkGeo(p,u,ix).toNonIndexed(); g.computeVertexNormals(); prkMesh(g,m,G); };
  const RB=[[-1.15,2.3,2.15],[-2.1,2.1,2.05],[-3.05,1.72,1.75],[-3.95,1.2,1.3]]; for(const [x,h,w] of RB) sweep(t=>[x-.35*Math.sin(t*Math.PI)*-1,h*Math.sin(t*Math.PI),w*Math.cos(t*Math.PI)],22,.13,.05,red);
  { const f=t=>{ const x=-.1-4.55*t; return [x,2.3*Math.sqrt(Math.max(0,1-(Math.max(0,-x-.6)/4.05)**2))+.04,0]; }; f.side=new THREE.Vector3(0,0,1); sweep(f,26,.11,.05,red); }
  for(const [x,h,w] of [[-1.7,3.15,1],[-2.6,2.85,.85],[-3.45,2.25,.65]]) for(const s of [-1,1]) sweep(t=>[x,1.1+(h-1.1)*Math.sin(t*Math.PI/2),s*w*Math.cos(t*Math.PI/2)**.8],10,.03,.03,red);      // tenké hroty chrbtovej plutvy
  // nízke betónové múriky so záhonmi (zlatý dážď) okolo dlažby; vstupy sú tam, kde sa pripájajú chodníky
  const con=new THREE.MeshLambertMaterial({ color:0xcfcac0 }), soil=new THREE.MeshLambertMaterial({ color:0x5d5140 }), gn=new THREE.MeshLambertMaterial({ color:0x4f7a35, flatShading:true }), yl=new THREE.MeshLambertMaterial({ color:0xe3c21f, flatShading:true }), wa=(a,b)=>{ const n=Math.ceil((b-a)/.2); for(let i=0;i<n;i++){ const m=a+(b-a)*(i+.5)/n, l=(b-a)/n; for(const [r,h,w,mt] of [[6,.42,.24,con],[7.7,.42,.24,con],[6.85,.3,1.5,soil]]){ const o=prkMesh(new THREE.BoxGeometry(w,h+.9,l*r+.05),mt,G), x=Math.cos(m)*r, z=Math.sin(m)*r; o.position.set(x,(h-.9)/2,z); o.rotation.y=-m; } const c=Math.cos(m), s=Math.sin(m), X=F.x+(c*6.85)*F.dx-(s*6.85)*F.dz, Z=F.z+(c*6.85)*F.dz+(s*6.85)*F.dx; sqrSolid(sqrRect(X,Z,-Math.atan2(F.dz,F.dx)-m,.95,l*6.85/2),.5,-9450-Math.round(m*100)); for(let q=0;q<3;q++){ const h=artRnd(i*31+q*7+(a*100|0)), k=.2+h()*.24, rr=6.4+h()*.9, aa=m+(h()-.5)*l, o=prkMesh(new THREE.IcosahedronGeometry(k,0),h()<.4? yl : gn,G); o.position.set(Math.cos(aa)*rr,.3+k*.5,Math.sin(aa)*rr); o.scale.set(1,.8+h()*.9,1); o.rotation.y=h()*6; } } };
  wa(.55,1.9); wa(3.2,4.9);
  const cx=F.x-.4*F.dx, cz=F.z-.4*F.dz; sqrSolid(sqrRect(cx,cz,-Math.atan2(F.dz,F.dx),2.35,1.5),2.1,-9440);
}

/* ---------- altánok ---------- */
function prkMark(){ const b=WORLD.buildings.find(b=>b.id==='lls3445' && !b.custom); if(!b) return; b.custom='prk-altanok'; b.noRender=b.ghost=true; PRK.alt=b; prkKlubMark(); }
// pôdorys ako polovica osemuholníka: rovné čelo so schodmi na západ, dozadu tri šikmé steny; s = pozdĺž čela, d = do hĺbky
function prkGazeboBuild(){
  if(!PRK.alt) return; const O={ x:268, z:42.85 }, f={ x:.023, z:1 }, W=(s,d)=>({ x:O.x+f.x*s+f.z*d, z:O.z+f.z*s-f.x*d }), E=[[-4.4,0],[4.4,0],[4.4,1.8],[2.2,4.9],[-2.2,4.9],[-4.4,1.8]], S=E.map(([s,d])=>[s*.925,d*.87+.32]);      // E = odkvap, S = stĺpy a múrik
  const gy=Math.max(...E.map(q=>{ const p=W(...q); return groundH(p.x,p.z); })), y=gy+.42, G=new THREE.Group(); G.position.set(O.x,y,O.z); G.rotation.y=Math.atan2(f.x,f.z); scene.add(G);      // miestne: z = s, x = d
  const M=c=>new THREE.MeshLambertMaterial({ color:c }), white=M(0xeeeeea), grey=M(0x6d747a), flo=M(0xa7a49b), wall=M(0xd6d9d8), sof=M(0x8d8f8e), box=(w,h,l,s,yy,d,ry,m)=>{ const o=prkMesh(new THREE.BoxGeometry(w,h,l),m,G); o.position.set(d,yy,s); o.rotation.y=ry||0; return o; };
  const rib=new THREE.CanvasTexture(texCanvas(64,32,(g,w,h)=>{ g.fillStyle='#efefeb'; g.fillRect(0,0,w,h); for(let x=0;x<w;x+=8){ g.fillStyle='#c6c8c6'; g.fillRect(x,0,1.6,h); } })); rib.wrapS=THREE.RepeatWrapping; const ribM=new THREE.MeshLambertMaterial({ map:rib, side:THREE.DoubleSide });
  const shn=new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ const r=artRnd(5); g.fillStyle='#7d4a40'; g.fillRect(0,0,w,h); for(let j=0;j<8;j++) for(let i=0;i<8;i++){ const v=r()*34-17; g.fillStyle='rgb('+(134+v|0)+','+(80+v*.7|0)+','+(70+v*.6|0)+')'; g.fillRect(i*16+(j%2)*8,j*16,15,14.5); } })); shn.wrapS=shn.wrapT=THREE.RepeatWrapping; const roofM=new THREE.MeshLambertMaterial({ map:shn, side:THREE.DoubleSide });
  const H=2.3, FH=.5, flat=(P,yy,m)=>{ const tr=THREE.ShapeUtils.triangulateShape(P.map(q=>new THREE.Vector2(q[1],q[0])),[]); const g=prkGeo(P.flatMap(q=>[q[1],yy,q[0]]),P.flatMap(q=>[q[1],q[0]]),tr.flat()); m.side=THREE.DoubleSide; return prkMesh(g,m,G); };
  const wallAt=(a,b,y0,y1,t,m)=>{ const l=Math.hypot(b[0]-a[0],b[1]-a[1]), o=box(t,y1-y0,l+t*.5,(a[0]+b[0])/2,(y0+y1)/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]),m); return o; };
  flat(S.map(([s,d])=>[s*1.02,d]),0,flo).castShadow=false; flat(E,H+FH*.5,sof); const n=E.length, ap=[0,2.15], top=H+FH+1.15, rp=[], ru=[], fp=[], fu=[]; let id=-9300;
  for(let i=0;i<n;i++){ const a=E[i], b=E[(i+1)%n], l=Math.hypot(b[0]-a[0],b[1]-a[1]), h=Math.hypot((a[0]+b[0])/2-ap[0],(a[1]+b[1])/2-ap[1]); rp.push(a[1],H+FH,a[0], b[1],H+FH,b[0], ap[1],top,ap[0]); ru.push(0,0,l/1.6,0,l/3.2,h/1.6);
    fp.push(a[1]*1,H,a[0]*.985, b[1],H,b[0]*.985, b[1],H+FH,b[0]*.985, a[1],H,a[0]*.985, b[1],H+FH,b[0]*.985, a[1],H+FH,a[0]*.985); fu.push(0,0,l/.8,0,l/.8,1,0,0,l/.8,1,0,1); wallAt(a,b,H+FH-.05,H+FH+.03,.12,grey); }
  prkMesh(prkGeo(rp,ru),roofM,G); prkMesh(prkGeo(fp,fu),ribM,G);
  const fr=S[0][1], posts=S.concat([[-1.45,fr],[1.45,fr]]), solid=(a,b,h)=>{ const p=W((a[0]+b[0])/2,(a[1]+b[1])/2), l=Math.hypot(b[0]-a[0],b[1]-a[1]); sqrSolid(sqrRect(p.x,p.z,G.rotation.y+Math.atan2(b[1]-a[1],b[0]-a[0]),.12,l/2+.05),h,id--); }, seg=(a,b,m)=>{ wallAt(a,b,-1,.72,.12,m); wallAt(a,b,.72,.8,.2,white); solid(a,b,1.2); };
  for(const [s,d] of posts) box(.15,H+.2,.15,s,(H+.2)/2,d,0,white);
  for(let i=1;i<n;i++) seg(S[i],S[(i+1)%n],wall); seg(S[0],[-1.45,fr],grey); seg([1.45,fr],S[1],grey);
  const lines=S.map((q,i)=>[q,S[(i+1)%n]]).slice(1).concat([[S[0],[-1.45,fr]],[[-1.45,fr],[1.45,fr]],[[1.45,fr],S[1]]]); for(const [a,b] of lines){ const l=Math.hypot(b[0]-a[0],b[1]-a[1]), k=.55/l; for(const [p,q] of [[a,b],[b,a]]){ const o=prkMesh(new THREE.BoxGeometry(.09,.09,.8),white,G), us=(q[0]-p[0])/l, ud=(q[1]-p[1])/l; o.position.set(p[1]+(q[1]-p[1])*k/2,H-.27,p[0]+(q[0]-p[0])*k/2); o.lookAt(G.localToWorld(new THREE.Vector3(o.position.x+ud,o.position.y+1,o.position.z+us))); } }      // vzpery pod vlysom
  for(let k=0;k<3;k++) box(.34,.14*(3-k)+.6,2.7,0,-.14*(k+1)+.07-(.14*(3-k)+.6)/2+.07,fr-.2-k*.32,0,flo); for(const s of [-1,1]) box(.55,.95,1.9,s*2.75,-.12,fr-.42,0,grey);      // schody a debnenie na kvety po stranách
  for(const [a,b] of [[S[3],S[4]]]) box(.4,.07,Math.abs(a[0]-b[0])-.5,0,.45,a[1]-.42,0,white);      // lavička pri zadnej stene
  const pad=(P,o)=>{ const Q=P.map(q=>W(...q)); if(polyArea(Q)<0) Q.reverse(); const xs=Q.map(p=>p.x), zs=Q.map(p=>p.z); SURF_PADS.push(Object.assign({ pts:Q, lo:true, cx:(Math.min(...xs)+Math.max(...xs))/2, cz:(Math.min(...zs)+Math.max(...zs))/2, x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs) },o)); };
  pad(S,{ y }); { const p=W(0,fr), q=W(0,fr-1.1), dx=q.x-p.x, dz=q.z-p.z, l2=dx*dx+dz*dz; pad([[-1.4,fr],[1.4,fr],[1.4,fr-1.1],[-1.4,fr-1.1]],{ y, hf:(x,z)=>{ const t=Math.max(0,Math.min(1,((x-p.x)*dx+(z-p.z)*dz)/l2)); return y+(groundH(q.x,q.z)-y)*t; } }); }
  const c=W(0,2); Object.assign(PRV,{ x:c.x, z:c.z, y, h:Math.PI });
}

/* ---------- Klub 89: budova porastená brečtanom, otvorený prístrešok a terasa na stĺpoch nad jazierkom ---------- */
// Pôdorysy: budova z LLS (lls3444), prístrešok a terasa z OSM (1080246433, 429579549 – layer=1, teda nad vodou). Podľa fotky používateľa;
// odhad: výška odkvapu, rozmiestnenie okien, zadné steny (na fotke ich nevidno), počet stolov
function prkKlubMark(){ const K=PRK.klub={}; for(const b of WORLD.buildings){ const k={ 429579549:'terasa', 1080246433:'pristresok', lls3444:'budova' }[b.id]; if(!k || b.custom) continue; b.custom='prk-'+k; b.namSigns=true; b.obb=footprintOBB(b.pts,b.area); if(k!=='budova') b.ghost=true; if(k==='terasa') b.noRender=true; K[k]=b; } }
function prkTileTex(){ if(PRK.tile) return PRK.tile; const t=new THREE.CanvasTexture(texCanvas(128,128,(g,W,H)=>{ const r=artRnd(63); g.fillStyle='#a8492a'; g.fillRect(0,0,W,H); for(let j=0;j<8;j++) for(let i=0;i<8;i++){ const v=r()*26-13; g.fillStyle='rgb('+(206+v|0)+','+(96+v*.8|0)+','+(54+v*.6|0)+')'; g.fillRect(i*16+1,j*16,14,14); g.fillStyle='rgba(255,190,140,.25)'; g.fillRect(i*16+4,j*16,4,14); } })); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return PRK.tile=t; }
function prkHip(G, a, b, y, h, m){      // valbová strecha nad obdĺžnikom ±a × ±b (a ≥ b)
  const R=a-b, A=[-a,y,-b], B=[a,y,-b], C=[a,y,b], D=[-a,y,b], P=[-R,y+h,0], Q=[R,y+h,0], sl=Math.hypot(b,h)/2.4, pos=[], uv=[], F=(L,ax)=>{ const [p,q0,r]=L; if((q0[2]-p[2])*(r[0]-p[0])-(q0[0]-p[0])*(r[2]-p[2])<0) L=[p,r,q0]; for(const q of L){ pos.push(...q); uv.push(q[ax]/2.4,q[1]>y? sl : 0); } };
  F([D,C,Q],0); F([D,Q,P],0); F([B,A,P],0); F([B,P,Q],0); F([C,B,Q],2); F([A,D,P],2); prkMesh(prkGeo(pos,uv),m,G);
}
function prkUmbrella(x, y, z, col, s, rot){
  const U=PRK.umb||(PRK.umb={ pole:new THREE.MeshLambertMaterial({ color:0xd8d8d4 }), top:new THREE.MeshLambertMaterial({ color:0x8a5b38 }) }), mk=c=>new THREE.MeshLambertMaterial({ side:THREE.DoubleSide, map:new THREE.CanvasTexture(texCanvas(128,128,(g,W,H)=>{ g.fillStyle=c==='b'? '#2f86cf' : '#efeee8'; g.fillRect(0,0,W,H); if(c==='b'){ g.save(); g.beginPath(); g.arc(64,84,15,0,7); g.clip(); g.fillStyle='#f4f4f4'; g.fillRect(40,60,50,50); g.fillStyle='#d2333c'; g.fillRect(40,60,50,19); g.fillStyle='#1c4d9c'; g.fillRect(40,89,50,20); g.restore(); } g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(0,H-9,W,2); })) }), m=U[col]||(U[col]=mk(col));
  const G=new THREE.Group(), h=s/2, T=2.95, E=2.3, pos=[], uv=[]; G.position.set(x,y,z); G.rotation.y=rot||0; scene.add(G); const c=[[-h,-h],[h,-h],[h,h],[-h,h]]; for(let i=0;i<4;i++){ const a=c[i], b=c[(i+1)%4]; pos.push(a[0],E,a[1], 0,T,0, b[0],E,b[1], a[0],E,a[1], b[0],E,b[1], b[0],E-.2,b[1], a[0],E,a[1], b[0],E-.2,b[1], a[0],E-.2,a[1]); uv.push(0,.09,.5,1,1,.09, 0,.07,1,.07,1,0, 0,.07,1,0,0,0); }
  prkMesh(prkGeo(pos,uv),m,G); const cyl=(q,hh,yy,mt,X,Z)=>{ const o=prkMesh(new THREE.CylinderGeometry(q,q,hh,10),mt,G); o.position.set(X||0,yy,Z||0); }; cyl(.03,T,T/2,U.pole); cyl(.55,.05,.74,U.top); cyl(.3,.06,.03,U.pole);
  for(let i=0;i<4;i++){ const a=i*Math.PI/2+.78, cx=Math.cos(a)*.95, cz=Math.sin(a)*.95, b=(w,hh,d,X,Y,Z)=>{ const o=prkMesh(new THREE.BoxGeometry(w,hh,d),U.top,G); o.position.set(X,Y,Z); o.rotation.y=-a; }; b(.42,.05,.42,cx,.45,cz); b(.05,.5,.42,cx+Math.cos(a)*.2,.7,cz+Math.sin(a)*.2); b(.34,.43,.34,cx,.215,cz); }
}
function prkBush(G, x, y, z, k, m){ const o=prkMesh(new THREE.IcosahedronGeometry(k,0),m,G); o.position.set(x,y,z); o.rotation.y=x*7+z*3; return o; }
function prkKlubBuild(){
  const K=PRK.klub, h0=artRnd(89), M=c=>new THREE.MeshLambertMaterial({ color:c }), gn=[0x4f7a35,0x3f6a2e,0x6a8f3f].map(c=>new THREE.MeshLambertMaterial({ color:c, flatShading:true })), red=new THREE.MeshLambertMaterial({ color:0x9c3340, flatShading:true }), tile=new THREE.MeshLambertMaterial({ map:prkTileTex() }), wood=M(0x6e3f28), white=M(0xeceae4);
  const frame=b=>{ const o=b.obb, y=Math.max(...b.pts.map(q=>groundH(q.x,q.z))), G=new THREE.Group(); G.position.set(o.cx,y,o.cz); G.rotation.y=-Math.atan2(o.uz,o.ux); scene.add(G); return { o, y, G, box:(w,h,d,x,yy,z,m)=>{ const q=prkMesh(new THREE.BoxGeometry(w,h,d),m,G); q.position.set(x,yy,z); return q; }, W:(x,z)=>({ x:o.cx+o.ux*x-o.uz*z, z:o.cz+o.uz*x+o.ux*z }) }; };
  if(K.budova){      // miestne: +x = štít k prístrešku (JZ), −z = dlhá stena k mostíku (JV)
    const b=K.budova, { o, y, G, box }=frame(b), E=3, a=o.a, c=o.b, L=b.lparts && b.lparts[0], RH=Math.max(4.6,Math.min(6.2,(L? L.h : 8.4)-E)); b.yT=y+E+RH*.5; b.yG=y+E;
    const wall=(l,nx,nz,X,Z,wins,ivy,door)=>{ const P=64, tex=new THREE.CanvasTexture(texCanvas(Math.round(l*P),Math.round((E+.6)*P),(g,W,H)=>{ const r=artRnd(l*10|0), yy=m=>H-(m+.6)*P; facPlaster(g,W,H,'#d9a05f'); g.fillStyle='#8d6a4c'; g.fillRect(0,yy(.35),W,H);
        if(ivy>0) for(let i=0;i<l*ivy*230;i++){ const x=Math.pow(r(),.9)*W*ivy, q=x/(W*ivy), t=r(), top=t*(E+.6)*P; if(q>.86 && r()<(q-.86)*7) continue; const v=r(); g.fillStyle=v<.3? '#2f5424' : v<.62? '#40692c' : v<.88? '#547f36' : '#75994a'; const s=5+r()*9; g.beginPath(); g.ellipse(x,top,s,s*.72,r()*3,0,7); g.fill(); }
        for(const [x,w,h] of wins){ const X0=x*P, Y0=yy(.95+h); g.fillStyle='#f1efe9'; g.fillRect(X0-7,Y0-7,w*P+14,h*P+14); glassRect(g,X0,Y0,w*P,h*P,'#f1efe9',2); } if(door){ g.fillStyle='#f1efe9'; g.fillRect(door*P-6,yy(2.3),1.2*P+12,2.3*P); glassRect(g,door*P,yy(2.2),1.2*P,2.15*P,'#e4e1d8',1); } })); tex.anisotropy=8;
      const m=prkMesh(new THREE.PlaneGeometry(l,E+.6),new THREE.MeshLambertMaterial({ map:tex }),G); m.position.set(X,(E-.6)/2,Z); m.rotation.y=Math.atan2(nx,nz); };
    wall(a*2,0,-1,0,-c,[[1.6,1.5,1.25],[5,1.5,1.25],[8.4,1.5,1.25],[12,1.5,1.25],[15.6,1.5,1.25],[19.4,1.5,1.25],[22.4,1.5,1.25]],.8); wall(c*2,1,0,a,0,[[2,1.4,1.25],[5.6,1.4,1.25],[15,1.5,1.25]],1,12.2);
    wall(a*2,0,1,0,c,[[2.5,1.4,1.2],[7,1.4,1.2],[11.5,1.4,1.2],[16,1.4,1.2],[20.5,1.4,1.2]],0); wall(c*2,-1,0,-a,0,[[2.4,1.4,1.2],[7,1.4,1.2],[13.4,1.4,1.2]],0,10);
    prkHip(G,a+.65,c+.65,E-.05,RH,tile); box(a*2+1.3,.16,c*2+1.3,0,E-.12,0,M(0x7a4a34)).castShadow=false; const gl=new THREE.MeshPhongMaterial({ color:0x38505f, specular:0x8899a5, shininess:60 }), rb=c+.65, t=Math.atan2(RH,rb);
    for(const x of [7.4,4.2,1,-2.2,-5.4]){ const q=.34, f=box(.95,.12,1.3,x,E-.05+RH*q+.05,-rb*(1-q),white), w=box(.75,.14,1.1,x,E-.05+RH*q+.07,-rb*(1-q),gl); f.rotation.x=w.rotation.x=-t; }      // strešné okná
    for(const z of [-3.4,1.8]){ const q=.4, f=box(1.3,.12,.95,a+.65-rb*q,E-.05+RH*q+.05,z,white), w=box(1.1,.14,.75,a+.65-rb*q,E-.05+RH*q+.07,z,gl); f.rotation.z=w.rotation.z=-t; }
    box(.35,.6,.85,a+.18,2.45,-4.6,white);      // klimatizácia nad vchodom
    for(let i=0;i<13;i++) prkBush(G,-a+1+i*.95+h0()*.4,.3,-c-1.1-h0()*.5,.38+h0()*.3,gn[i%3]);
  }
  if(K.pristresok){ const b=K.pristresok, { o, y, G, box, W }=frame(b), a=o.a, c=o.b, E=2.35; prkHip(G,a+.35,c+.35,E,1.75,tile); box(a*2+.5,.14,c*2+.5,0,E-.06,0,wood).castShadow=false; box(a*2,.5,c*2,0,-.2,0,M(0xa89a88)).castShadow=false;
    let id=-9500; for(const z of [-c+.15,c-.15]) for(let i=0;i<=5;i++){ const x=-a+.15+(a*2-.3)*i/5; box(.18,E,.18,x,E/2,z,wood); const p=W(x,z); sqrSolid(sqrRect(p.x,p.z,G.rotation.y,.1,.1),E,id--); if(i<5) prkBush(G,x+1.35,E-.5,z,.2,gn[i%3]); }      // závesné kvetináče medzi stĺpmi
    const far=W(0,c).x+W(0,c).z>W(0,-c).x+W(0,-c).z? 1 : -1; for(let i=0;i<11;i++){ const q=prkBush(G,-a+.5+i*(a*2-1)/10,.32,far*(c+1.1),.62,gn[(i*2)%3]); q.scale.y=.8; }      // živý plot na strane od jazierka (JV)
    for(const x of [-4.6,-1.5,1.6,4.7]) for(const z of [-1.3,1.3]){ box(1.2,.06,.8,x,.78,z,wood); box(.1,.75,.5,x,.4,z,wood); for(const e of [-1,1]) box(1.2,.06,.32,x,.48,z+e*.68,wood),box(1,.42,.06,x,.25,z+e*.68,wood); }
    const p=[[-a-2.6,-c-1.6],[-a-2.6,c-.6]].map(q=>W(...q)); for(const q of p) if(!prkIn(q.x,q.z)) prkUmbrella(q.x,groundH(q.x,q.z)+.04,q.z,'w',3,.3); const q={ x:352.2, z:45.6 }; prkUmbrella(q.x,groundH(q.x,q.z)+.04,q.z,'b',3.2,.5);
  }
  if(K.terasa){ const P=K.terasa.pts, y=Math.max(...P.map(q=>groundH(q.x,q.z)))+.08, f=PRK.L-.7, bt=new THREE.CanvasTexture(texCanvas(128,64,(g,W,H)=>{ const r=artRnd(4); for(let j=0;j<4;j++){ const v=r()*20-10; g.fillStyle='rgb('+(176+v|0)+','+(166+v|0)+','+(152+v|0)+')'; g.fillRect(0,j*16,W,15); g.fillStyle='#6f665b'; g.fillRect(0,j*16+15,W,1); } })); bt.wrapS=bt.wrapT=THREE.RepeatWrapping; const bm=new THREE.MeshLambertMaterial({ map:bt, side:THREE.DoubleSide }), pos=[], uv=[], n=P.length, tri=THREE.ShapeUtils.triangulateShape(P.map(q=>new THREE.Vector2(q.x,q.z)),[]).flat();
    prkMesh(prkGeo(P.flatMap(q=>[q.x,y,q.z]),P.flatMap(q=>[q.x/1.2,q.z/.6]),tri),bm); prkMesh(prkGeo(P.flatMap(q=>[q.x,y-.55,q.z]),P.flatMap(q=>[q.x,q.z]),tri),new THREE.MeshLambertMaterial({ color:0x5c554b, side:THREE.DoubleSide }));
    let id=-9540; const G=new THREE.Group(), conc=M(0xb9b6ae), cx=320.6, cz=46.6; scene.add(G); for(let i=0;i<n;i++){ const p=P[i], q=P[(i+1)%n], l=Math.hypot(q.x-p.x,q.z-p.z), ux=(q.x-p.x)/l, uz=(q.z-p.z)/l; pos.push(p.x,y-.6,p.z, q.x,y-.6,q.z, q.x,y+.05,q.z, p.x,y-.6,p.z, q.x,y+.05,q.z, p.x,y+.05,p.z); uv.push(0,0,l/2,0,l/2,1, 0,0,l/2,1,0,1); if(i===n-1) continue;      // posledná hrana je vstup z brehu
      let nx=-uz, nz=ux; if(!pointInPoly((p.x+q.x)/2+nx*.3,(p.z+q.z)/2+nz*.3,P)){ nx=-nx; nz=-nz; } const rot=-Math.atan2(uz,ux), k=Math.max(1,Math.round(l/1.15)); sqrSolid(sqrRect((p.x+q.x)/2+nx*.3,(p.z+q.z)/2+nz*.3,rot,l/2,.22),y-groundH(p.x,p.z)+1,id--);
      for(let j=0;j<k;j++){ const t=l*(j+.5)/k, x=p.x+ux*t+nx*.3, z=p.z+uz*t+nz*.3, bx=prkMesh(new THREE.BoxGeometry(l/k-.12,.36,.36),white,G); bx.position.set(x,y+.2,z); bx.rotation.y=rot; prkBush(G,x-ux*.22,y+.52,z-uz*.22,.2+h0()*.16,gn[(i+j)%3]); prkBush(G,x+ux*.24,y+.5,z+uz*.24,.17+h0()*.13,h0()<.22? red : gn[(i+j+1)%3]); }
      for(const t of [.02,.52]){ const x=p.x+ux*l*t+nx*.75, z=p.z+uz*l*t+nz*.75; if(!prkIn(x,z)) continue; const c=prkMesh(new THREE.CylinderGeometry(.16,.16,y-.55-f,10),conc,G); c.position.set(x,(y-.55+f)/2,z); } }
    prkMesh(prkGeo(pos,uv),bm); { const c=prkMesh(new THREE.CylinderGeometry(.2,.2,y-.55-f,10),conc,G); c.position.set(cx,(y-.55+f)/2,cz); }
    for(const [x,z] of [[-2.2,-1.5],[2.2,-1.2],[-1.6,2.4],[2.4,2.6]]) prkUmbrella(cx+x,y,cz+z,'b',3.1,.2+x*.1);
    PRK.ter={ pts:P, y };      // výška podlahy pre prkH
  }
}
