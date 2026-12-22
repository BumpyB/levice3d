'use strict';
// ================================================================
//  Kláštor Hronský Beňadik podľa ~60 fotiek z Wikimedia Commons (2008 – 2019), pôdorysov OSM a ortofota ZBGIS (2023).
//  Bazilika: loď so zeleným plechom, trojstranný záver s opornými piliermi, dve veže s galériou, nárožnými vežičkami a ihlanom,
//  portál, balkónik, krížová chodba. Areál: západné krídlo (sýpka), vstupné krídlo s prejazdom, južné krídlo s portálom,
//  východné krídlo s arkádami, dve delové bašty, dlažba. Severnú bránu a hradby kreslí buildHbAbbey (churches.js).
//  Výšky veží a hrebeňa sú z LLS (45 a 28 m od päty svahu), ostatné odčítané z fotiek. Odhad: terén (voľné dáta majú len 25 m),
//  vzdialenosti okien, zadné steny, ktoré na fotkách nevidno.
//  Volania v main.js: hbLevel() pred roadTerrainShape(), hbMark() pred churchesMark(), hbClear() po tilesInit(), hbBuild() v staticBuild().
// ================================================================
const HBN={ Y:53, ids:{ 58997928:'hb-bazilika', 58997268:'hb-juh', 58997640:'hb-sypka', 58997734:'hb-vjazd' }, on:false,
  O:{ x:-3142, z:-14326 }, ux:.936, uz:-.352,                       // osi baziliky: s = od veží k záveru, t = od severnej steny na juh
  P1:{ x:-3148, z:-14309.4 }, P2:{ x:-3141.5, z:-14295.4 }, PW:1.75 };   // os prejazdu do nádvoria a polovičná šírka
function hbLevel(){
  if(typeof RDEM==='undefined' || !RDEM.ok) return;
  const N={ '-3150,-14350':50.5, '-3175,-14325':52.5, '-3150,-14325':52.3, '-3125,-14325':51.5, '-3100,-14325':47.2, '-3175,-14300':54, '-3150,-14300':53, '-3125,-14300':53, '-3100,-14300':51.5,
    '-3175,-14275':55.5, '-3150,-14275':53.2, '-3125,-14275':53, '-3100,-14275':52.4, '-3175,-14250':57.5, '-3150,-14250':55.5, '-3125,-14250':53, '-3100,-14250':48, '-3150,-14225':56, '-3125,-14225':54 };   // nádvorie je rovina, od neho svah k ceste
  biedLevelGrid(RDEM,RDEM.nx,-3180,-3095,-14355,-14220,(x,z)=>{ const v=N[Math.round(x)+','+Math.round(z)]; return v===undefined? null : v; });
}
// po vyrovnaní ciest: slepá cesta za sýpkou zdvihla aj uzol v rohu nádvoria
function hbLevel2(){ if(typeof RDEM==='undefined' || !RDEM.ok) return; biedLevelGrid(RDEM,RDEM.nx,-3155,-3120,-14280,-14245,(x,z)=> x<-3130? (z<-14260? 53.3 : null) : 53); }
// nádvorie: rovná plocha – uzol terénu za južným krídlom musí byť dolu pri ceste a roh nádvoria by sa prepadol o 5 m
const HB_YARD=[[-3146,-14293.3],[-3126,-14255.5],[-3098.1,-14282.6],[-3114.3,-14304.1],[-3120.7,-14308],[-3133,-14303.5],[-3139.5,-14296.3]].map(p=>({ x:p[0], z:p[1] }));
function hbYardH(x,z){ const g=groundH(x,z); if(g>=HBN.Y || x<-3147 || x>-3097 || z<-14309 || z>-14255) return g; const dx=-3121-x, dz=-14285-z, l=Math.hypot(dx,dz)||1; return pointInPoly(x+dx/l*.15,z+dz/l*.15,HB_YARD)? HBN.Y : g; }   // skúša bod kúsok dnu, aby platili aj body na okraji
// chodníky z OSM v nádvorí a prejazde nahrádza vlastná dlažba
function hbFootSkip(pts){ return HBN.on && pts.every(p=>p.x>-3154 && p.x<-3090 && p.z>-14312 && p.z<-14244); }
function hbMark(){
  let n=0; for(const b of WORLD.buildings){ const c=HBN.ids[b.id]; if(!c || b.custom) continue; b.custom=c; b.namSigns=true; b.shopPts=b.pts; if(!b.obb) b.obb=footprintOBB(b.pts,b.area);
    b.yT=HBN.Y+(c==='hb-bazilika'? 22 : c==='hb-sypka'? 16 : 10); b.yG=HBN.Y; if(c==='hb-vjazd') b.ghost=true; n++; }
  if(n===4){ const X=HB_YARD.map(p=>p.x), Z=HB_YARD.map(p=>p.z); SURF_PADS.push({ pts:HB_YARD, y:HBN.Y, cx:-3119, cz:-14284, x0:Math.min(...X), x1:Math.max(...X), z0:Math.min(...Z), z1:Math.max(...Z) }); }
  HBN.on=n===4; if(!HBN.on) console.warn('Hronský Beňadik: chýbajú budovy kláštora ('+n+'/4)');
}
function hbClear(){ if(!HBN.on) return; for(const [x,z,r] of [[-3128,-14290,9],[-3118,-14280,9],[-3132,-14278,7],[-3125,-14268,6],[-3112,-14292,7],[-3160,-14314,8],[-3168,-14310,6],[-3156,-14320,7],[-3128,-14337,3],[-3104,-14330,3],[-3159,-14338,4],[-3082,-14283,10],[-3131,-14231,9],[-3097,-14305,4]]) artClear(x,z,r); }

/* ---------- textúry ---------- */
function hbTex(key,w,h,draw,o){ return churchMat('hbn'+key,()=>{ const t=new THREE.CanvasTexture(texCanvas(w,h,draw)); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return new THREE.MeshLambertMaterial(Object.assign({ map:t, side:THREE.DoubleSide },o||{})); }); }
// kvádre: riadky 0,42 m, kvádre ~0,95 m; cols = odtiene, jo = škára
function hbAshlar(g,x0,y0,w,h,sx,sy,cols,jo,seed,rh){ const r=artRnd(seed||11), H=(rh||.42)*sy; g.save(); g.beginPath(); g.rect(x0,y0,w,h); g.clip(); g.fillStyle=jo; g.fillRect(x0,y0,w,h);
  let k=0; for(let y=y0+h;y>y0-H;y-=H,k++) for(let x=x0-(k%2)*.45*sx;x<x0+w;){ const ww=(.7+r()*.55)*sx; g.fillStyle=cols[r()*cols.length|0]; g.fillRect(x+.6,y-H+.6,ww-1.2,H-1.2); if(r()<.3){ g.fillStyle='rgba(0,0,0,.07)'; g.fillRect(x+r()*ww*.5,y-H*r(),ww*.4,H*.3); } x+=ww; } g.restore(); }
const HB_GREY=['#77726b','#6a655f','#827b72','#5e5a55','#8a7a6e','#7b6a60'], HB_ROSE=['#b98765','#c2906c','#ad7d5e','#bb8a6d','#b58a70','#c49a7a'], HB_CREAM=['#dcc894','#e0cd9b','#d8c48e','#e3d1a2'], HB_BEIGE=['#c9bd9f','#cec3a6','#c5b999','#cbbfa2'];
// opadaná omietka: base + fľaky kameňa a tehly
function hbPatch(g,W,H,sx,sy,base,n,cols,seed){ const r=artRnd(seed); facPlaster(g,W,H,base); for(let i=0;i<n;i++){ const x=r()*W, y=r()*H, a=(.3+r()*1.5)*sx, b=(.2+r()*.7)*sy; g.fillStyle=cols[r()*cols.length|0]; g.globalAlpha=.35+r()*.5; g.beginPath(); for(let k=0;k<9;k++){ const q=k/9*6.283, d=.6+r()*.5; g.lineTo(x+Math.cos(q)*a*d,y+Math.sin(q)*b*d); } g.fill(); } g.globalAlpha=1; }
// hrotitý oblúk: x stred, yb spodok, yt vrchol, w šírka (px)
function hbArchPath(g,x,yb,yt,w){ const s=yt+w*.8; g.beginPath(); g.moveTo(x-w/2,yb); g.lineTo(x-w/2,s); g.quadraticCurveTo(x-w/2,yt+w*.28,x,yt); g.quadraticCurveTo(x+w/2,yt+w*.28,x+w/2,s); g.lineTo(x+w/2,yb); g.closePath(); }
function hbLancet(g,x,yb,yt,w,frame,mull){ const e=w*.16; g.fillStyle=frame; hbArchPath(g,x,yb+e*.6,yt-e*1.5,w+2*e); g.fill(); g.fillStyle='rgba(0,0,0,.35)'; hbArchPath(g,x,yb,yt-e*.4,w+e*.7); g.fill();
  const gr=g.createLinearGradient(0,yt,0,yb); gr.addColorStop(0,'#3d4850'); gr.addColorStop(1,'#1e252b'); g.fillStyle=gr; hbArchPath(g,x,yb,yt,w); g.fill(); if(!mull) return; g.save(); hbArchPath(g,x,yb,yt,w); g.clip();
  facWinMark(g,x-w/2,yt+w*.85,w,yb-yt-w*.85); g.strokeStyle=frame; g.lineWidth=Math.max(1.2,w*.05); for(let k=1;k<mull;k++){ const xx=x-w/2+w*k/mull; g.beginPath(); g.moveTo(xx,yb); g.lineTo(xx,yt+w*.95); g.stroke(); }
  for(const [cx,cy,r] of [[0,.42,.17],[-.24,.75,.15],[.24,.75,.15]]){ g.beginPath(); g.arc(x+cx*w,yt+cy*w,r*w,0,7); g.stroke(); } g.strokeStyle='rgba(150,150,145,.35)'; g.lineWidth=1; for(let y=yt+w;y<yb;y+=w*.5){ g.beginPath(); g.moveTo(x-w/2,y); g.lineTo(x+w/2,y); g.stroke(); } g.restore(); }

/* ---------- telesá ---------- */
// rovinná plocha P[] (body [x,y,z], prvá hrana = odkvap); uv v metroch / 2
function hbFace(B,P,up){ let n=chNormal(P[0],P[1],P[2]); if(up? n[1]<0 : false) n=n.map(v=>-v); const d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], s=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]; let e=s(P[1],P[0]); const l=Math.hypot(...e)||1; e=e.map(v=>v/l);
  const q=[n[1]*e[2]-n[2]*e[1],n[2]*e[0]-n[0]*e[2],n[0]*e[1]-n[1]*e[0]], uv=p=>{ const r=s(p,P[0]); return [d(r,e)/2,Math.abs(d(r,q))/2]; };
  for(let i=1;i+1<P.length;i++) chTri(B,P[0],P[i],P[i+1],n,uv(P[0]),uv(P[i]),uv(P[i+1])); }
// hranol: pts = body {x,z}, y0 spodok, top = výška alebo pole výšok; steny do B, vrch do C
function hbPrism(B,C,pts,y0,top){ const T=i=>Array.isArray(top)? top[i] : top; let cx=0,cz=0; for(const p of pts){ cx+=p.x/pts.length; cz+=p.z/pts.length; }
  for(let i=0;i<pts.length;i++){ const j=(i+1)%pts.length, a=pts[i], c=pts[j], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.02) continue; let n=[(c.z-a.z)/L,0,-(c.x-a.x)/L]; if(n[0]*((a.x+c.x)/2-cx)+n[2]*((a.z+c.z)/2-cz)<0) n=n.map(v=>-v);
    chQuad(B,[a.x,y0,a.z],[c.x,y0,c.z],[c.x,T(j),c.z],[a.x,T(i),a.z],n,[[0,y0/2],[L/2,y0/2],[L/2,T(j)/2],[0,T(i)/2]]); }
  if(C) hbFace(C,pts.map((p,i)=>[p.x,T(i),p.z]),true); }
// valbová / sedlová strecha nad štvoruholníkom q (q0→q1 a q2→q3 sú odkvapy); in0, in1 = odsadenie hrebeňa od koncov (0 = štít do stien G)
function hbHip(B,G,q,ye,h,in0,in1,ov){ const m=(a,b)=>({ x:(a.x+b.x)/2, z:(a.z+b.z)/2 }), M0=m(q[3],q[0]), M1=m(q[1],q[2]), L=Math.hypot(M1.x-M0.x,M1.z-M0.z), dx=(M1.x-M0.x)/L, dz=(M1.z-M0.z)/L, o=ov===undefined? .45 : ov;
  const c={ x:(M0.x+M1.x)/2, z:(M0.z+M1.z)/2 }, off=(p,e)=>{ let nx=-dz, nz=dx; if((p.x-c.x)*nx+(p.z-c.z)*nz<0){ nx=-nx; nz=-nz; } return [p.x+nx*o+dx*o*e,ye-o*.3,p.z+nz*o+dz*o*e]; }, a=off(q[0],-1), b=off(q[1],1), d=off(q[2],1), e=off(q[3],-1);
  const g0=in0? in0 : -o, g1=in1? in1 : -o, r0=[M0.x+dx*g0,ye+h,M0.z+dz*g0], r1=[M1.x-dx*g1,ye+h,M1.z-dz*g1];
  hbFace(B,[a,b,r1,r0],true); hbFace(B,[d,e,r0,r1],true);
  if(in1) hbFace(B,[b,d,r1],true); else hbFace(G,[[q[1].x,ye,q[1].z],[q[2].x,ye,q[2].z],[M1.x,ye+h,M1.z]]);
  if(in0) hbFace(B,[e,a,r0],true); else hbFace(G,[[q[3].x,ye,q[3].z],[q[0].x,ye,q[0].z],[M0.x,ye+h,M0.z]]); return [r0,r1]; }
function hbSolid(pts,id,yT){ if(polyArea(pts)<0) pts=pts.slice().reverse(); const c=centroid(pts); let r=0; for(const p of pts) r=Math.max(r,Math.hypot(p.x-c.x,p.z-c.z)); const b={ pts, cx:c.x, cz:c.z, area:Math.abs(polyArea(pts)), levels:0, type:'barrier', noRender:true, id, rad:r+.5, yT }; WORLD.buildings.push(b); for(const p of pts) WORLD.bldGrid.add(p.x,p.z,b); WORLD.bldGrid.add(c.x,c.z,b); }
// plocha po teréne (trojuholníky delené na ~2 m), uv v metroch / 2
function hbDrape(P,dy,mat){ const B=chBuf(), V=P.map(p=>new THREE.Vector2(p[0],p[1])), mid=(a,b)=>({ x:(a.x+b.x)/2, y:(a.y+b.y)/2 }), S=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), pt=p=>[p.x,hbYardH(p.x,p.y)+dy,p.y], uv=p=>[(p.x+3100)/2,(p.y+14300)/2];
  const sub=(a,b,c)=>{ const x=S(a,b), y=S(b,c), z=S(c,a), m=Math.max(x,y,z); if(m>2.2){ if(m===x){ const q=mid(a,b); sub(a,q,c); sub(q,b,c); } else if(m===y){ const q=mid(b,c); sub(a,b,q); sub(a,q,c); } else { const q=mid(c,a); sub(a,b,q); sub(q,b,c); } return; }
    const n=chNormal(pt(a),pt(b),pt(c)); if(n[1]<0) chTri(B,pt(a),pt(c),pt(b),n.map(v=>-v),uv(a),uv(c),uv(b)); else chTri(B,pt(a),pt(b),pt(c),n,uv(a),uv(b),uv(c)); };
  for(const t of THREE.ShapeUtils.triangulateShape(V,[])) sub(V[t[0]],V[t[1]],V[t[2]]); const m=chMesh(B,mat); if(m) m.castShadow=false; }

function hbBuild(){
  if(!HBN.on) return; const H=HBN, Y=H.Y, f=biedFrame(H.O,{ x:H.O.x+H.ux*10, z:H.O.z+H.uz*10 }), S=(s,t)=>biedPt(f,s,t), V=(x,z)=>({ x, z }), P3=(s,y,t)=>{ const p=S(s,t); return [p.x,Y+y,p.z]; };
  const wall=(l,r,y0,y1,px,draw)=>facadeWall(r,l,Y+y0,Y+y1,px,(g,W,Hh,sx,R,sy,L)=>draw(g,W,Hh,sx,v=>R(Y+v),sy,L));      // l, r = ľavý a pravý koniec pri pohľade zvonka; výšky od nádvoria
  const tile=c=>(g,w,h)=>{ g.fillStyle=c; g.fillRect(0,0,w,h); const r=artRnd(5); for(let y=0;y<h;y+=16) for(let x=(y/16%2)*8;x<w;x+=16){ g.fillStyle=r()<.5?'rgba(0,0,0,.09)':'rgba(255,255,255,.07)'; g.fillRect(x,y,15,14); } g.fillStyle='rgba(0,0,0,.28)'; for(let y=0;y<h;y+=16) g.fillRect(0,y,w,2); };
  const mStone=hbTex('grey',256,256,(g,w,h)=>hbAshlar(g,0,0,w,h,128,128,HB_GREY,'#4f4b47',7,.4)), mCream=hbTex('cream',256,256,(g,w,h)=>hbAshlar(g,0,0,w,h,128,128,HB_CREAM,'#efe2bd',9,.4)), mRose=hbTex('rose',256,256,(g,w,h)=>hbAshlar(g,0,0,w,h,128,128,HB_ROSE,'#cfa88a',13,.4)), mBeige=hbTex('beige',256,256,(g,w,h)=>hbAshlar(g,0,0,w,h,128,128,HB_BEIGE,'#ddd3ba',15,.4));
  const mRed=hbTex('red',128,128,tile('#b9523a')), mBrown=hbTex('brown',128,128,tile('#6d3a30')), mOld=hbTex('old',128,128,(g,w,h)=>{ g.fillStyle='#4c443c'; g.fillRect(0,0,w,h); const r=artRnd(3); for(let y=0;y<h;y+=10) for(let x=0;x<w;x+=8){ g.fillStyle=r()<.5?'rgba(0,0,0,.2)':'rgba(255,240,210,.10)'; g.fillRect(x,y,7,9); } });
  const seam=(c,l)=>(g,w,h)=>{ g.fillStyle=c; g.fillRect(0,0,w,h); const r=artRnd(8); for(let i=0;i<60;i++){ g.fillStyle=r()<.5?'rgba(20,50,45,.08)':'rgba(190,235,215,.08)'; g.fillRect(r()*w,0,r()*14,h); } g.fillStyle=l; for(let x=0;x<w;x+=32) g.fillRect(x,0,2,h); };
  const mCopper=hbTex('copper',128,128,seam('#4d7f72','rgba(20,45,42,.55)')), mLead=hbTex('lead',128,128,seam('#5c6468','rgba(25,30,34,.5)'));
  const mSlate=hbTex('slate',128,128,(g,w,h)=>{ g.fillStyle='#566066'; g.fillRect(0,0,w,h); for(let y=0;y<16;y++) for(let x=0;x<16;x++){ const d=(x+y)%8===0 || (x-y+16)%8===0; g.fillStyle=d?'#8b9a92':((x+y)%2?'#4d565c':'#5d676d'); g.fillRect(x*8,y*8,7.4,7.4); } });
  const mMix=churchMat('hbnMix',()=>new THREE.MeshLambertMaterial({ color:0xc9b58c, side:THREE.DoubleSide })), mIron=churchMat('hbnIron',()=>new THREE.MeshLambertMaterial({ color:0x2b2c2e })), mCor=churchMat('hbnCor',()=>new THREE.MeshLambertMaterial({ color:0x56504a, side:THREE.DoubleSide })), mWhite=churchMat('hbnWh',()=>new THREE.MeshLambertMaterial({ color:0xe9e6de }));
  const Bs=chBuf(), Bc=chBuf(), Br=chBuf(), Bb=chBuf(), Rr=chBuf(), Rb=chBuf(), Ro=chBuf(), Rc=chBuf(), Rl=chBuf(), Rs=chBuf(), Bm=chBuf(), Bk=chBuf();
  const rect=(s0,s1,t0,t1)=>[S(s0,t0),S(s1,t0),S(s1,t1),S(s0,t1)];
  const loc=biedKit(f,Y), cross=(s,y,t,h)=>{ loc.box(mIron,s-.05,s+.05,y,y+h,t-.05,t+.05); loc.box(mIron,s-.05,s+.05,y+h*.6,y+h*.6+.1,t-h*.22,t+h*.22); };

  /* ===== bazilika: loď a záver ===== */
  const EV=20.7, RD=25.6, AP=[[28,20.3],[31,16.5],[32.5,11],[31.5,6],[28.5,1.5],[22,0]], BAY=[2.7,10.2,17.7];
  const holes=(g,sx,R,sy,xs)=>{ for(const x of xs){ g.fillStyle='#8d6b54'; g.beginPath(); g.arc(x*sx,R(18.4),.42*sx,0,7); g.fill(); g.fillStyle='#22282c'; for(const [a,b] of [[-1,0],[1,0],[0,-1],[0,1]]){ g.beginPath(); g.arc(x*sx+a*.13*sx,R(18.4)+b*.13*sx,.15*sx,0,7); g.fill(); } } };
  const cornice=(g,W,R,sy,y)=>{ g.fillStyle='#5b5148'; g.fillRect(0,R(y),W,.35*sy); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(0,R(y)+.35*sy,W,.12*sy); };
  wall(S(-2,20.3),S(28,20.3),-1,EV,26,(g,W,Hh,sx,R,sy)=>{ hbAshlar(g,0,0,W,Hh,sx,sy,HB_ROSE,'#cda98c',21); cornice(g,W,R,sy,EV); for(const s of BAY) hbLancet(g,(s+2)*sx,R(6.6),R(15.2),1.9*sx,'#8f7a68',3); hbLancet(g,26*sx,R(9),R(15.2),1.6*sx,'#8f7a68',2); holes(g,sx,R,sy,[4.7,12.2,19.7,26]); });
  wall(S(22,0),S(-2,0),-7,EV,26,(g,W,Hh,sx,R,sy)=>{ hbAshlar(g,0,0,W,Hh,sx,sy,HB_ROSE,'#c4a48c',23); hbAshlar(g,0,R(15.5),W,Hh,sx,sy,HB_GREY,'#524e49',25); cornice(g,W,R,sy,EV); g.fillStyle='#4b4641'; g.fillRect(0,R(4.6),W,.3*sy); for(const s of BAY) hbLancet(g,(22-s)*sx,R(5),R(15.2),2*sx,'#7d746a',3); holes(g,sx,R,sy,[4.3,11.8,19.3]); });
  for(let i=0;i+1<AP.length;i++){ const a=S(...AP[i]), c=S(...AP[i+1]); wall(a,c,-7,EV,26,(g,W,Hh,sx,R,sy,L)=>{ hbAshlar(g,0,0,W,Hh,sx,sy,HB_BEIGE,'#8f877a',30+i); hbAshlar(g,0,R(15.8),W,Hh,sx,sy,HB_GREY,'#524e49',40+i); cornice(g,W,R,sy,EV); g.fillStyle='#4b4641'; g.fillRect(0,R(4),W,.3*sy); hbLancet(g,W/2,R(4.6),R(15.3),(L>6?1.9:1.6)*sx,'#8d857a',2); holes(g,sx,R,sy,[L/2]); }); }
  // strecha: hrebeň po os záveru, potom vejár na trojstranný záver
  { const o=.55, y=EV-.1, r0=P3(-2.2,RD,10.15), r1=P3(21.7,RD,10.15); hbFace(Rc,[P3(-2.2,y,-o),P3(22,y,-o),r1,r0],true); hbFace(Rc,[P3(-2.2,y,20.3+o),P3(28,y,20.3+o),r1,r0],true);
    const E=AP.map(([s,t])=>{ const dx=s-21.7, dz=t-10.15, l=Math.hypot(dx,dz); return P3(s+dx/l*o,y,t+dz/l*o); }); for(let i=0;i+1<E.length;i++) hbFace(Rc,[E[i],E[i+1],r1],true); cross(21.7,RD,10.15,1.6);
    hbFace(Br,[P3(-2,EV,0),P3(-2,EV,20.3),P3(-2,RD,10.15)]); }
  // oporné piliere: dva stupne so šikmými striškami; d = smer von v osiach s, t
  const butt=(s,t,ds,dt,B,C,w,d1,d2,y1,y2,yb)=>{ const px=-dt*w/2, pt=ds*w/2, Q=d=>[S(s+px,t+pt),S(s+px+ds*d,t+pt+dt*d),S(s-px+ds*d,t-pt+dt*d),S(s-px,t-pt)]; hbPrism(B,C,Q(d1),Y+yb,[Y+y1+.9,Y+y1,Y+y1,Y+y1+.9]); hbPrism(B,C,Q(d2),Y+y1-.5,[Y+y2+1,Y+y2,Y+y2,Y+y2+1]); };
  for(const s of [-1,6.3,13.9,21.4]) butt(s,0,0,-1,Bs,Rr,1.3,2.5,1.7,9.5,15.8,-7);
  for(const s of [6.5,13.9,21.4]) butt(s,20.3,0,1,Br,Rl,1.15,s<13? 1.5 : 1.7,1.1,11,15.6,s<13? 5 : -1);
  for(let i=0;i+1<AP.length;i++){ if(i===0) continue; const [s,t]=AP[i], dx=s-21.7, dz=t-10.15, l=Math.hypot(dx,dz); butt(s,t,dx/l,dz/l,Bs,Rl,1.15,2.3,1.5,9,15.6,-7.5); }

  /* ===== veže ===== */
  const TW=6.7, TS=[[0,'N'],[13.6,'S']], s0=-9, s1=-2, HT=35;
  const louver=(g,x,R,sx,sy,a,b)=>{ hbLancet(g,x,R(a),R(b),.95*sx,'#bfa878',0); g.fillStyle='rgba(120,120,115,.4)'; for(let y=R(b)+.9*sy;y<R(a);y+=.28*sy) g.fillRect(x-.45*sx,y,.9*sx,1.4); };
  for(const [t0,nm] of TS){ const t1=t0+TW, c=[[s0,t1],[s1,t1],[s1,t0],[s0,t0]];
    for(let k=0;k<4;k++){ const a=S(...c[k]), d=S(...c[(k+1)%4]), yb= k===1? EV-1 : -7; wall(a,d,yb,HT,26,(g,W,Hh,sx,R,sy)=>{
        hbAshlar(g,0,0,W,Hh,sx,sy,HB_CREAM,'#eadcb4',50+k); g.fillStyle='#e2d09f'; g.fillRect(0,0,W,R(29.6)); g.globalAlpha=1;
        if(k===0||k===2) hbAshlar(g,0,R(k===2? 24.2 : 24),W,R(k===2? 17 : 18.6)-R(24.2),sx,sy,k===2? HB_GREY : ['#a08a72','#8d7c6a','#b39878','#7d7469'],'#6b6259',60);   // tmavší pás kameňa (sever, juh)
        if(nm==='N' && k>1) hbAshlar(g,0,R(k===2? 17.2 : 14.5),W,Hh,sx,sy,HB_GREY,'#524e49',61+k);
        g.fillStyle='#5d5650'; for(const y of [29.6,24.2,18.6]) g.fillRect(0,R(y),W,.28*sy); if(k!==1) for(const y of [12.5]) g.fillRect(0,R(y),W,.2*sy);
        louver(g,W/2,R,sx,sy,30.2,33.7); louver(g,W/2,R,sx,sy,24.9,28.2); if(k===3) louver(g,W/2,R,sx,sy,19,22.6); if(k===2) hbLancet(g,W/2,R(6.5),R(10.8),1*sx,'#6b625a',0); }); }
    // galéria: vysadené nárožné vežičky, arkády z tmavého kameňa, ihlanová strecha s rybinovým vzorom
    const m=[(s0+s1)/2,(t0+t1)/2], hs=(s1-s0)/2, ht=TW/2; hbPrism(Bk,Bk,rect(s0-.35,s1+.35,t0-.35,t1+.35),Y+HT-.35,Y+HT+.05);
    const gal=[[s0-.1,t1+.1],[s1+.1,t1+.1],[s1+.1,t0-.1],[s0-.1,t0-.1]]; for(let k=0;k<4;k++) wall(S(...gal[k]),S(...gal[(k+1)%4]),HT,HT+2.6,30,(g,W,Hh,sx,R,sy,L)=>{ hbAshlar(g,0,0,W,Hh,sx,sy,['#8a6a56','#7c6050','#977560'],'#5c4a40',70+k); for(let i=0;i<3;i++){ const x=(L/2+(i-1)*1.35)*sx; g.fillStyle= i===1?'#4a4038':'#d9c692'; g.beginPath(); g.moveTo(x-.45*sx,R(HT+.4)); g.lineTo(x-.45*sx,R(HT+1.4)); g.arc(x,R(HT+1.4),.45*sx,Math.PI,0); g.lineTo(x+.45*sx,R(HT+.4)); g.fill(); } });
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ const s=m[0]+a*hs, t=m[1]+b*ht, q=.75; hbPrism(Bk,Bk,rect(s-q-.1,s+q+.1,t-q-.1,t+q+.1),Y+HT-.6,Y+HT+.3); hbPrism(Bc,null,rect(s-q,s+q,t-q,t+q),Y+HT+.3,Y+HT+3.1);
      loc.box(mIron,s+a*q-.03,s+a*q+.03,HT+1.2,HT+2.4,t-.2,t+.2); loc.box(mIron,s-.2,s+.2,HT+1.2,HT+2.4,t+b*q-.03,t+b*q+.03);
      const C=rect(s-q-.2,s+q+.2,t-q-.2,t+q+.2), tip=P3(s,HT+6,t); for(let i=0;i<4;i++){ const u=C[i], v=C[(i+1)%4]; hbFace(Rs,[[u.x,Y+HT+3.1,u.z],[v.x,Y+HT+3.1,v.z],tip],true); } loc.add(new THREE.SphereGeometry(.13,8,6),mIron,s,HT+6.05,t); }
    const C=rect(s0+.1,s1-.1,t0+.1,t1-.1), tip=P3(m[0],HT+9.4,m[1]); for(let i=0;i<4;i++){ const u=C[i], v=C[(i+1)%4]; hbFace(Rs,[[u.x,Y+HT+2.6,u.z],[v.x,Y+HT+2.6,v.z],tip],true); } loc.add(new THREE.SphereGeometry(.24,10,8),mIron,m[0],HT+9.45,m[1]); cross(m[0],HT+9.6,m[1],1.8); }
  // stred priečelia: okno s kružbou, portál, balkónik
  wall(S(s0+.3,TW-.1),S(s0+.3,13.7),-1.5,22.4,36,(g,W,Hh,sx,R,sy)=>{ const x=W/2; hbAshlar(g,0,0,W,Hh,sx,sy,HB_CREAM,'#eadcb4',80); g.fillStyle='#5d5650'; g.fillRect(0,0,W,.3*sy); g.fillRect(0,R(8.7),W,.35*sy);
    hbLancet(g,x,R(9.1),R(15.2),2.7*sx,'#6f625b',4);
    g.fillStyle='#8a7469'; hbArchPath(g,x,R(0),R(8.1),5*sx); g.fill(); for(let i=0;i<4;i++){ g.fillStyle=['#5f5049','#9b8579','#54463f','#8a756a'][i]; hbArchPath(g,x,R(0),R(7.6-i*.35),(4.5-i*.42)*sx); g.fill(); }                // odstupňované ostenie
    g.fillStyle='#a08c80'; hbArchPath(g,x,R(0),R(6.1),2.85*sx); g.fill(); g.strokeStyle='#6d5d54'; g.lineWidth=2; for(let i=-3;i<=3;i++){ g.beginPath(); g.moveTo(x+i*.36*sx,R(3.5)); g.lineTo(x+i*.36*sx,R(5.4-Math.abs(i)*.45)); g.stroke(); }
    for(const s of [-1,1]){ g.fillStyle='#2a1512'; g.fillRect(x+(s>0?.14:-1.24)*sx,R(3.1),1.1*sx,3.1*sy); g.fillStyle='#6e221c'; g.fillRect(x+(s>0?.2:-1.18)*sx,R(3),.98*sx,3*sy); g.fillStyle='#d8cdbd'; for(const k of [1.55,1.95]){ g.fillRect(x+s*k*sx-.11*sx,R(3.4),.22*sx,1.15*sy); } g.fillStyle='#c5b497'; g.fillRect(x+s*2.75*sx-.1*sx,R(7.4),.2*sx,4*sy); }
    g.fillStyle='#d8cdbd'; g.fillRect(x-.12*sx,R(4.4),.24*sx,1.3*sy); g.fillStyle='#b3261e'; g.fillRect(x-.35*sx,R(16.7),.7*sx,.8*sy); g.fillStyle='#e8d9a0'; g.fillRect(x-.14*sx,R(16.5),.28*sx,.4*sy); });   // erb baziliky
  hbPrism(Bc,Rl,rect(s0+.3,s1,TW-.1,13.7),Y+EV-2,Y+22.4); hbPrism(Bk,Rl,rect(s0-.35,s0+.35,TW,13.6),Y+8.6,[Y+8.7,Y+9.1,Y+9.1,Y+8.7]); cross(s0+.2,22.4,8.2,1.3);
  hbPrism(Bk,Bk,rect(s0-1,s0+.3,9.2,11.1),Y+18.6,Y+19); hbPrism(Bk,Bk,rect(s0-.6,s0+.3,9.6,10.7),Y+17.7,Y+18.6); hbPrism(Bb,null,rect(s0-1,s0+.3,9.2,11.1),Y+19,Y+19.8); hbPrism(Bb,Rs,rect(s0-.6,s0+.6,9.6,10.7),Y+20.4,Y+24); { const C=rect(s0-.7,s0+.7,9.5,10.8), q=P3(s0,26.6,10.15); for(let i=0;i<4;i++) hbFace(Rs,[[C[i].x,Y+24,C[i].z],[C[(i+1)%4].x,Y+24,C[(i+1)%4].z],q],true); }
  // severozápadné nárožie: mohutné piliere a schodisková vežička
  butt(s0,.4,-1,0,Bs,Rc,1.7,2.4,1.4,11.5,17.5,-7); butt(s0+.8,0,0,-1,Bs,Rc,1.7,2.4,1.4,11.5,17.5,-7); butt(s0,6.3,-1,0,Bs,Rl,1.3,2,1.3,9.5,15.8,-4); butt(s0,13.1,-1,0,Bc,Rl,.8,1.2,.8,9,15.6,-4);
  { const oc=(s,t,r,k)=>Array.from({ length:8 },(_,i)=>S(s+Math.cos((i+.5)*Math.PI/4)*r,t+Math.sin((i+.5)*Math.PI/4)*r)), s=s0-.9, t=2.9; hbPrism(Bs,null,oc(s,t,1.55),Y-5,Y+13); hbPrism(Bk,Bk,oc(s,t,1.68),Y+8.6,Y+8.9); hbPrism(Bc,null,oc(s,t,1.45),Y+13,Y+16.6); const C=oc(s,t,1.75), q=P3(s,20.4,t); for(let i=0;i<8;i++) hbFace(Rs,[[C[i].x,Y+16.6,C[i].z],[C[(i+1)%8].x,Y+16.6,C[(i+1)%8].z],q],true); cross(s,20.4,t,1.4); for(const y of [3,7,14.4]) loc.box(mIron,s-1.6,s-1.4,y,y+1.1,t-.16,t+.16);
    hbSolid(oc(s,t,1.6),'hb-vezicka',Y+20); }
  for(let i=0;i<4;i++) loc.box(mWhite,s0-.4-(4-i)*.36,s0+.3,-1.6,-.62+i*.16,7.4,12.9);                                                            // schody pred portálom

  /* ===== krížová chodba, bočné prístavby, vežička v nádvorí ===== */
  wall(S(-.3,24.5),S(14,24.5),-1,5.6,34,(g,W,Hh,sx,R,sy)=>{ hbAshlar(g,0,0,W,Hh,sx,sy,['#9c907e','#8b8071','#a89a86','#7f766a'],'#6d655b',90); for(const s of [2,5.1,8.7,11.8]){ const x=(s+.3)*sx; g.fillStyle='#b8a78f'; hbArchPath(g,x,R(.9),R(4.75),2.65*sx); g.fill(); const gr=g.createLinearGradient(0,R(4.4),0,R(.9)); gr.addColorStop(0,'#5a5248'); gr.addColorStop(.45,'#1c1a18'); gr.addColorStop(1,'#2a2521'); g.fillStyle=gr; hbArchPath(g,x,R(.9),R(4.4),2.25*sx); g.fill();
        g.fillStyle='#9a9d9c'; for(let k=-4;k<=4;k++) g.fillRect(x+k*.24*sx,R(2),Math.max(1,.03*sx),1.1*sy); g.fillRect(x-1.1*sx,R(1.8),2.2*sx,2); } });
  hbFace(Rl,[P3(-.5,5.5,24.9),P3(14.2,5.5,24.9),P3(14.2,7,20.3),P3(-.5,7,20.3)],true); for(const s of [3.5,10.3]) butt(s,24.5,0,1,Bs,Rl,.7,.7,.5,3,4.6,-1);
  butt(6.9,24.5,0,1,Bs,Rl,1.5,2,1.1,5.4,7.6,-1); hbPrism(Bs,null,rect(6.2,7.6,24.4,25.5),Y+7.6,Y+11); { const C=rect(6.1,7.7,24.3,25.6), q=P3(6.9,13.6,25); for(let i=0;i<4;i++) hbFace(Rl,[[C[i].x,Y+11,C[i].z],[C[(i+1)%4].x,Y+11,C[(i+1)%4].z],q],true); } cross(6.9,13.5,25,.9);
  const box4=(p,y0,tops,px,draw)=>{ const n=p.length; for(let i=0;i<n;i++) if(draw[i]) wall(p[i],p[(i+1)%n],y0,Math.min(tops[i],tops[(i+1)%n]),px,draw[i]); };      // steny s maľbou po spoločnú výšku; šikmé klíny dopĺňa hranol
  const plain=(cols,jo,sd,fn)=>(g,W,Hh,sx,R,sy,L)=>{ hbAshlar(g,0,0,W,Hh,sx,sy,cols,jo,sd); if(fn) fn(g,W,Hh,sx,R,sy,L); };
  hbPrism(Bb,Rb,[S(-8.3,25.9),S(-.3,25.9),S(-.3,20.3),S(-8.3,20.3)],Y-1,[Y+12,Y+12,Y+17,Y+17]); wall(S(-8.3,25.93),S(-.3,25.93),-1,12,26,plain(HB_BEIGE,'#ddd3ba',91,(g,W,Hh,sx,R,sy)=>{ g.fillStyle='#7a6f5e'; g.fillRect(4.7*sx,R(10.7),1*sx,1.4*sy); g.fillStyle='#262c30'; g.fillRect(4.85*sx,R(10.55),.7*sx,1.1*sy); }));
  hbPrism(Bb,Rb,[S(-7.6,30.6),S(-2.4,30.6),S(-2.4,25.9),S(-7.6,25.9)],Y-1,[Y+5.8,Y+5.8,Y+9.2,Y+9.2]); wall(S(-7.6,30.63),S(-2.4,30.63),-1,5.8,30,plain(HB_BEIGE,'#ddd3ba',92,(g,W,Hh,sx,R)=>hbLancet(g,W*.55,R(1.1),R(4.3),.8*sx,'#968a75',2)));
  hbPrism(Br,null,rect(14.2,18.2,25,29),Y-1,Y+9.2); wall(S(14.2,29.03),S(18.2,29.03),-1,9.2,30,plain(HB_ROSE,'#cda98c',93,(g,W,Hh,sx,R,sy)=>{ hbLancet(g,W/2,R(3.6),R(6.9),.9*sx,'#8f7a68',2); cornice(g,W,R,sy,9.2); })); { const C=rect(13.9,18.5,24.7,29.3), q=P3(16.2,11.6,27); for(let i=0;i<4;i++) hbFace(Rr,[[C[i].x,Y+9.1,C[i].z],[C[(i+1)%4].x,Y+9.1,C[(i+1)%4].z],q],true); } hbSolid(rect(14.2,18.2,24.5,29),'hb-vezicka2',Y+10);

  /* ===== vstupné krídlo s prejazdom ===== */
  const mull=(g,x,y,w,h,sx,R,sy,fr)=>{ g.fillStyle=fr||'#b3a686'; g.fillRect((x-w/2-.16)*sx,R(y+h+.16),(w+.32)*sx,(h+.32)*sy); g.fillRect((x-w/2-.32)*sx,R(y),(w+.64)*sx,.18*sy); g.fillStyle='#242a2f'; g.fillRect((x-w/2)*sx,R(y+h),w*sx,h*sy); facWinMark(g,(x-w/2)*sx,R(y+h),w*sx,h*sy); g.fillStyle=fr||'#b3a686'; g.fillRect((x-.05)*sx,R(y+h),.1*sx,h*sy); if(h>1.3) g.fillRect((x-w/2)*sx,R(y+h*.62),w*sx,.1*sy); };
  const A1=V(-3145.5,-14310.2), A2=V(-3153.6,-14307.5), A3=V(-3146,-14293.3), A4=V(-3139.5,-14296.3), PW=H.PW, hole=(m)=>{ if(m) m.material.alphaTest=.5; };
  const arch=(g,x,R,sx,sy,yb,ys)=>{ g.beginPath(); g.moveTo(x-PW*sx,R(yb)); g.lineTo(x-PW*sx,R(ys)); g.ellipse(x,R(ys),PW*sx,PW*sy,0,Math.PI,0); g.lineTo(x+PW*sx,R(yb)); g.closePath(); };
  const cut=(g,x,R,sx,sy)=>{ g.globalCompositeOperation='destination-out'; g.fillStyle='#000'; arch(g,x,R,sx,sy,-2,2); g.fill(); g.globalCompositeOperation='source-over'; };
  hole(wall(A1,A2,-2,8.6,34,plain(HB_BEIGE,'#ddd3ba',94,(g,W,Hh,sx,R,sy)=>{ const x=2.63*sx; g.fillStyle='#d8ccb0'; g.fillRect(x-2.35*sx,R(4.6),4.7*sx,6.6*sy); g.strokeStyle='#a3977d'; g.lineWidth=2; g.strokeRect(x-2.2*sx,R(4.45),4.4*sx,6.5*sy); g.fillStyle='#d8ccb0'; g.beginPath(); g.ellipse(x,R(4.6),1.2*sx,.65*sy,0,Math.PI,0); g.fill(); g.fillStyle='#8d8371'; g.beginPath(); g.arc(x,R(4.5),.3*sx,0,7); g.fill(); mull(g,1.5,5.7,.95,1.7,sx,R,sy); mull(g,6.3,5.7,.95,1.7,sx,R,sy); cut(g,x,R,sx,sy); })));
  hole(wall(A3,A4,-2,8.6,34,plain(HB_BEIGE,'#d6cbb0',95,(g,W,Hh,sx,R,sy)=>{ for(const u of [1.5,4.9]){ g.fillStyle='#b9ac8d'; g.beginPath(); g.moveTo((u-1.05)*sx,R(4.9)); g.lineTo((u-1.05)*sx,R(6.1)); g.arc(u*sx,R(6.1),1.05*sx,Math.PI,0); g.lineTo((u+1.05)*sx,R(4.9)); g.fill(); g.fillStyle='#5a3524'; g.fillRect((u-.5)*sx,R(6.6),1*sx,1.6*sy); g.fillStyle='#272d32'; g.fillRect((u-.4)*sx,R(6.5),.8*sx,1.4*sy); facWinMark(g,(u-.4)*sx,R(6.5),.8*sx,1.4*sy); } g.fillStyle='#a3977d'; g.fillRect(0,R(4.8),W,.14*sy); cut(g,5*sx,R,sx,sy); })));
  { const p=H.P1, q=H.P2, L=Math.hypot(q.x-p.x,q.z-p.z), dx=(q.x-p.x)/L, dz=(q.z-p.z)/L, nx=-dz, nz=dx, W1=[-.949,.316], W2=[-.908,.419], T=(P,h,y)=>{ const w=P===p? W1 : W2; return [P.x+w[0]*h,Y+y,P.z+w[1]*h]; };   // čelá prejazdu ležia v rovine stien, nie kolmo na os
    const pr=[[-PW,-2]]; for(let k=0;k<=12;k++){ const a=Math.PI-k/12*Math.PI; pr.push([Math.cos(a)*PW,2+Math.sin(a)*PW]); } pr.push([PW,-2]);   // klenba prejazdu
    for(let k=0;k+1<pr.length;k++) hbFace(Bm,[T(p,...pr[k]),T(q,...pr[k]),T(q,...pr[k+1]),T(p,...pr[k+1])]); const e=PW+.05; hbSolid([V(p.x+nx*e,p.z+nz*e),V(q.x+nx*e,q.z+nz*e),A3,A2],'hb-vjazd-z',Y+9); hbSolid([V(p.x-nx*e,p.z-nz*e),V(q.x-nx*e,q.z-nz*e),A4,A1],'hb-vjazd-v',Y+9); }
  hbHip(Rb,Bb,[A3,A2,A1,A4],Y+8.6,3.6,0,0,.3);

  /* ===== západné krídlo (sýpka) ===== */
  const G=[A2,V(-3119.6,-14243.6),V(-3126.5,-14234.9),V(-3135,-14236.6),V(-3164.3,-14295.4),V(-3169.6,-14293.7),V(-3172.9,-14301.9),V(-3166.1,-14304.4)], GE=14.6, ruin=['#8d7d6c','#a15f45','#7f7264','#95593f','#a89a86','#6f655a'];
  const barn=(sd,big)=>(g,W,Hh,sx,R,sy,L)=>{ hbPatch(g,W,Hh,sx,sy,'#a89a84',L*9,ruin,sd); g.fillStyle='rgba(80,60,45,.8)'; g.fillRect(0,R(GE),W,.35*sy); const n=Math.max(1,Math.round(L/3.1));
    for(let i=0;i<n;i++){ const u=(i+.5)*L/n; for(const y of [5.2,7.6,10,12.3]){ g.fillStyle='#8f4f38'; g.fillRect((u-.62)*sx,R(y+.95),1.24*sx,1.15*sy); g.fillStyle='#1f1c1a'; g.fillRect((u-.42)*sx,R(y+.8),.84*sx,.75*sy); } g.fillStyle='#b5a68e'; g.fillRect((u-.62)*sx,R(3.1),1.24*sx,1.9*sy); g.fillStyle='#262b2f'; g.fillRect((u-.45)*sx,R(2.95),.9*sx,1.6*sy); facWinMark(g,(u-.45)*sx,R(2.95),.9*sx,1.6*sy); }
    if(big) for(const u of big){ for(const y of [4.6,7,9.6,12]){ g.fillStyle='#776b5e'; g.fillRect((u-.75)*sx,R(y+2),1.5*sx,2.1*sy); g.fillStyle='#24211f'; g.fillRect((u-.52)*sx,R(y+1.8),1.04*sx,1.7*sy); } } g.strokeStyle='#6f3a2e'; g.lineWidth=Math.max(2,.12*sx); for(let u=9;u<L;u+=18){ g.beginPath(); g.moveTo(u*sx,0); g.lineTo(u*sx,Hh); g.stroke(); } };
  const wx=(a,c,y0,y1,px,d)=>wall(a,c,y0,y1,px,d);
  wx(A3,V(-3119.6,-14243.6),-1,GE,22,(g,W,Hh,sx,R,sy,L)=>{ barn(101,[22,37])(g,W,Hh,sx,R,sy,L); const x=9*sx; g.fillStyle='#b5a68e'; g.beginPath(); g.moveTo(x-1.4*sx,R(0)); g.lineTo(x-1.4*sx,R(1.9)); g.arc(x,R(1.9),1.4*sx,Math.PI,0); g.lineTo(x+1.4*sx,R(0)); g.fill(); g.fillStyle='#1f1c1a'; g.beginPath(); g.moveTo(x-1.05*sx,R(.4)); g.lineTo(x-1.05*sx,R(1.9)); g.arc(x,R(1.9),1.05*sx,Math.PI,0); g.lineTo(x+1.05*sx,R(.4)); g.fill(); });
  wx(A2,A3,8,GE,22,barn(103)); wx(V(-3119.6,-14243.6),V(-3126.5,-14234.9),-3,GE,22,barn(104)); wx(V(-3126.5,-14234.9),V(-3135,-14236.6),-2,GE,18,barn(105)); wx(V(-3135,-14236.6),V(-3164.3,-14295.4),-1,GE,22,barn(106)); wx(V(-3164.3,-14295.4),V(-3169.6,-14293.7),-1,GE,22,barn(107));
  const front=(us,door)=>(g,W,Hh,sx,R,sy,L)=>{ hbAshlar(g,0,0,W,Hh,sx,sy,HB_BEIGE,'#ddd3ba',110); g.fillStyle='#f3f3f1'; g.fillRect(0,R(GE-.8),W,R(8.9)-R(GE-.8)); g.fillStyle='#b9ac8d'; g.fillRect(0,R(GE),W,.8*sy); g.fillRect(0,R(9),W,.3*sy); g.fillStyle='#d3c8ab'; g.fillRect(0,R(.9),W,3*sy);     // obnovené severné priečelie: dole kvádre, hore biela
    for(const u of us){ mull(g,u,12.2,1,.6,sx,R,sy); mull(g,u,9.5,1,1.3,sx,R,sy); mull(g,u,5.7,1.05,1.9,sx,R,sy); if(!door) mull(g,u,1.9,1.05,2.1,sx,R,sy); } if(door){ g.fillStyle='#2a2320'; g.fillRect(3*sx,R(2.5),1.5*sx,3.2*sy); } };
  wx(A2,V(-3166.1,-14304.4),-1,GE,30,front([3,9.6])); wx(V(-3166.1,-14304.4),V(-3172.9,-14301.9),-1,GE,30,front([2,5.4],true)); wx(V(-3172.9,-14301.9),V(-3169.6,-14293.7),-1,GE,30,front([4.4]));
  hbHip(Rr,Bb,[A2,V(-3119.6,-14243.6),V(-3135,-14236.6),V(-3168,-14303.4)],Y+GE,6.4,8,8); hbHip(Rr,Bb,[V(-3157,-14305.6),V(-3172.9,-14301.9),V(-3169.6,-14293.7),V(-3157,-14296)],Y+GE,4.4,0,4.5);
  hbPrism(Bb,Rl,[V(-3172.9,-14301.9),V(-3174.6,-14301.3),V(-3174,-14299.9),V(-3172.4,-14300.5)],Y-2,[Y+6.4,Y+5.2,Y+5.2,Y+6.4]);

  /* ===== južné a východné krídlo, pavilón nad baštou ===== */
  const D1=V(-3126,-14255.5), D2=V(-3098.1,-14282.6), D3=V(-3087.6,-14275.6), D4=V(-3119.3,-14245.2), SE=9, okra=['#d9c9a8','#c8a873','#b98d55','#cfc0a4','#a2765e'];
  const wn=(g,u,y,w,h,sx,R,sy,fr)=>{ g.fillStyle=fr||'#d6bd8d'; g.fillRect((u-w/2-.18)*sx,R(y+h+.18),(w+.36)*sx,(h+.3)*sy); g.fillStyle='#5a2f22'; g.fillRect((u-w/2)*sx,R(y+h),w*sx,h*sy); const q=w/2-.12; for(const a of [-1,1]) for(const b of [0,1]){ g.fillStyle='#2b3238'; const xx=(u+(a<0? -w/2+.06 : .04))*sx, yy=R(y+h-.06-b*(h/2)), ww=q*sx, hh=(h/2-.1)*sy; g.fillRect(xx,yy,ww,hh); facWinMark(g,xx,yy,ww,hh); } };
  const ochre=(sd,fn)=>(g,W,Hh,sx,R,sy,L)=>{ hbPatch(g,W,Hh,sx,sy,'#d0a765',L*2.2,okra,sd); g.fillStyle='#b8985f'; g.fillRect(0,R(SE),W,.55*sy); g.fillStyle='#a9a49a'; g.fillRect(0,R(.75),W,1.8*sy+Hh); fn(g,W,Hh,sx,R,sy,L); };
  wall(D1,D2,-1,SE,28,ochre(120,(g,W,Hh,sx,R,sy,L)=>{ g.fillStyle='#b8985f'; g.fillRect(0,R(4.7),W,.2*sy); const n=11; for(let i=0;i<n;i++){ const u=(i+.5)*L/n; wn(g,u,5.4,1.1,1.8,sx,R,sy); if(i!==5) wn(g,u,1.6,1.05,1.4,sx,R,sy); }
      const x=L/2*sx; g.fillStyle='#b9b0a0'; g.fillRect(x-1.25*sx,R(3.2),2.5*sx,3.3*sy); g.beginPath(); g.ellipse(x,R(3.2),1.45*sx,1.25*sy,0,Math.PI,0); g.fill(); g.fillStyle='#343a3e'; g.beginPath(); g.ellipse(x,R(3.35),.85*sx,.75*sy,0,Math.PI,0); g.fill(); g.fillStyle='#7c3320'; g.fillRect(x-.9*sx,R(2.85),1.8*sx,2.85*sy); g.strokeStyle='#5a2216'; g.lineWidth=1.5; for(let k=0;k<7;k++) for(const s of [-1,1]){ g.beginPath(); g.moveTo(x,R(.2+k*.38)); g.lineTo(x+s*.88*sx,R(.6+k*.38)); g.stroke(); } }));   // portál južného krídla
  wall(D3,D4,-10,SE,24,(g,W,Hh,sx,R,sy,L)=>{ hbPatch(g,W,Hh,sx,sy,'#d6c39a',L*4,['#c9b083','#b9a88c','#a89a86','#d9cbaa','#9c8b78'],121); g.fillStyle='#b8985f'; g.fillRect(0,R(SE),W,.55*sy); g.fillRect(0,R(4.7),W,.2*sy); const n=12; for(let i=0;i<n;i++){ const u=(i+.5)*L/n; wn(g,u,5.4,1.05,1.8,sx,R,sy); wn(g,u,1.9,1.05,1.7,sx,R,sy); if(i%2) wn(g,u,-1.5,.8,.9,sx,R,sy); } });
  hbHip(Rr,Bm,[D1,D2,D3,D4],Y+SE,5.2,0,0); for(const k of [.2,.45,.72]){ const x=D4.x+(D3.x-D4.x)*k-1.6, z=D4.z+(D3.z-D4.z)*k-2.4; hbPrism(Bm,Bm,[V(x-.5,z-.4),V(x+.5,z-.4),V(x+.5,z+.4),V(x-.5,z+.4)],Y+SE+1,Y+SE+7); }
  // východné krídlo: pultová strecha stúpa od nádvoria k vyššej vonkajšej stene
  const E1=V(-3115.6,-14305.2), E2=D2, E3=V(-3088,-14290.5), E4=V(-3105,-14313); hbPrism(Bm,Rr,[E2,E3,E4,E1],Y-8,[Y+7.3,Y+12,Y+12,Y+7.3]);
  { const u=(E2.x-E1.x)/Math.hypot(E2.x-E1.x,E2.z-E1.z), w=(E2.z-E1.z)/Math.hypot(E2.x-E1.x,E2.z-E1.z), o=.04, sh=p=>V(p.x-w*o,p.z+u*o), out=p=>V(p.x+w*o,p.z-u*o);
    wall(sh(E1),sh(E2),-1,7.3,28,ochre(122,(g,W,Hh,sx,R,sy,L)=>{ g.fillStyle='#d0a765'; g.fillRect(0,0,W,R(6.9)); g.fillStyle='#b8985f'; g.fillRect(0,R(7.3),W,.35*sy); g.fillRect(0,R(4.5),W,.16*sy); for(let i=0;i<6;i++) wn(g,2.4+i*(L-4.4)/5.4,4.9,.9,1.3,sx,R,sy); for(let i=0;i<5;i++){ const x=(3.2+i*(L-9)/4)*sx, r=(1.15+i*.12)*sx; g.fillStyle='#e0c48c'; g.beginPath(); g.moveTo(x-r-3,R(.75)); g.lineTo(x-r-3,R(1.9)); g.arc(x,R(1.9),r+3,Math.PI,0); g.lineTo(x+r+3,R(.75)); g.fill(); g.save(); g.beginPath(); g.moveTo(x-r,R(.75)); g.lineTo(x-r,R(1.9)); g.arc(x,R(1.9),r,Math.PI,0); g.lineTo(x+r,R(.75)); g.clip(); g.fillStyle='#59636a'; g.fillRect(x-r,0,2*r,Hh); g.fillStyle='#a9adab'; for(let k=0;k<6;k++) g.fillRect(x-r+k*r/3,0,1.5,Hh); for(let y=.75;y<4;y+=.55) g.fillRect(x-r,R(y),2*r,1.5); g.restore(); } wn(g,L-2,1.3,1.2,1.7,sx,R,sy); }));
    wall(out(E3),out(E4),-8,12,24,(g,W,Hh,sx,R,sy,L)=>{ hbPatch(g,W,Hh,sx,sy,'#a39a88',L*6,HB_GREY.concat('#8f5a44'),123); for(const x of [L*.4,L*.52,L*.84]) hbLancet(g,x*sx,R(4.4),R(7),1*sx,'#9a6a52',2); for(const x of [L*.3,L*.75]) hbLancet(g,x*sx,R(-1.4),R(1.8),1.2*sx,'#6d655b',2); }); }
  { const c=V(-3094.5,-14304), r=3.4, P=[0,1,2,3,4,5,6,7].map(i=>V(c.x+Math.cos((i+.5)*Math.PI/4)*r,c.z+Math.sin((i+.5)*Math.PI/4)*r)); hbPrism(Bs,null,P,Y-9,Y+6.6); for(let i=0;i<8;i++) hbFace(Rl,[[P[i].x,Y+6.6,P[i].z],[P[(i+1)%8].x,Y+6.6,P[(i+1)%8].z],[c.x,Y+8.4,c.z]],true); hbSolid(P,'hb-kaplnka',Y+8); }   // polygónová prístavba pri ceste okolo záveru
  const Q1=V(-3092,-14287.5), Q2=V(-3081,-14291), Q3=V(-3077,-14278.5), Q4=V(-3088,-14275), pav=(sd,n)=>(g,W,Hh,sx,R,sy,L)=>{ hbPatch(g,W,Hh,sx,sy,'#dcc793',L*3,['#cdb88c','#b9a88c','#e3d3ab','#a89a86'],sd); g.fillStyle='#b8985f'; g.fillRect(0,R(SE+.6),W,.6*sy); g.fillRect(0,R(4.8),W,.2*sy); for(let i=0;i<n;i++) wn(g,(i+.5)*L/n,5.7,1.15,1.8,sx,R,sy); };
  wall(Q4,Q3,-9,SE+.6,26,pav(130,3)); wall(Q3,Q2,-6,SE+.6,26,pav(131,3)); wall(Q2,Q1,-9,SE+.6,26,pav(132,3)); wall(Q1,Q4,SE-4,SE+.6,20,pav(133,0)); hbHip(Rr,Bm,[Q1,Q2,Q3,Q4],Y+SE+.6,4.6,5,5);

  /* ===== delové bašty ===== */
  const bast=(cx,cz,r,yt,roof,id)=>{ let gl=1e9; for(let k=0;k<16;k++) gl=Math.min(gl,groundH(cx+Math.cos(k/8*Math.PI)*r,cz+Math.sin(k/8*Math.PI)*r)); const yb=gl-1.2, h=Y+yt-yb, L=2*Math.PI*r;
    const tx=new THREE.CanvasTexture(texCanvas(1400,Math.min(900,Math.round(h/L*1400)),(g,W,Hh)=>{ const sx=W/L, sy=Hh/h, R=v=>Hh-(Y+v-yb)*sy; hbPatch(g,W,Hh,sx,sy,'#cfc6b2',150,['#a89e8e','#9c9182','#b4a894','#a2765e','#8b8376','#ddd5c4'],Math.round(r*100)); hbAshlar(g,0,Hh-1.6*sy,W,1.6*sy,sx,sy,HB_GREY,'#8b857b',5); g.fillStyle='#8b8376'; g.fillRect(0,0,W,.3*sy);
      const emb=(x,y)=>{ g.fillStyle='#9a8f7e'; g.beginPath(); g.moveTo(x-1.05*sx,R(y)); g.lineTo(x-1.05*sx,R(y+.7)); g.ellipse(x,R(y+.7),1.05*sx,.65*sy,0,Math.PI,0); g.lineTo(x+1.05*sx,R(y)); g.fill(); g.fillStyle='#2a2522'; g.beginPath(); g.moveTo(x-.65*sx,R(y+.12)); g.lineTo(x-.65*sx,R(y+.7)); g.ellipse(x,R(y+.7),.65*sx,.4*sy,0,Math.PI,0); g.lineTo(x+.65*sx,R(y+.12)); g.fill(); };
      for(let i=0;i<8;i++) emb((i+.5)*W/8,yt-2.6); for(let i=0;i<8;i++) emb((i+1)%8*W/8+4,yt-7.2); if(h>16) for(let i=0;i<8;i++) emb((i+.5)*W/8,yt-11.6); })); tx.anisotropy=8;
    const c=new THREE.Mesh(new THREE.CylinderGeometry(r,r*1.07,h,40,1,true),new THREE.MeshLambertMaterial({ map:tx })); c.position.set(cx,yb+h/2,cz); c.castShadow=c.receiveShadow=true; scene.add(c);
    const P=[]; for(let i=0;i<24;i++) P.push(V(cx+Math.cos(i/12*Math.PI)*(r+.4),cz+Math.sin(i/12*Math.PI)*(r+.4))); for(let i=0;i<24;i++){ const a=P[i], d=P[(i+1)%24]; hbFace(roof.B,[[a.x,Y+yt-.05,a.z],[d.x,Y+yt-.05,d.z],[cx,Y+yt+roof.h,cz]],true); }
    hbSolid(Array.from({ length:10 },(_,i)=>V(cx+Math.cos(i/5*Math.PI)*r,cz+Math.sin(i/5*Math.PI)*r)),id,Y+yt); };
  bast(-3083,-14283.5,8.3,4,{ B:Rl, h:1.6 },'hb-basta-jv'); bast(-3131.5,-14231.5,6.4,16,{ B:Ro, h:5 },'hb-basta-j');

  for(const [B,m] of [[Bs,mStone],[Bc,mCream],[Br,mRose],[Bb,mBeige],[Bk,mCor],[Bm,mMix],[Rr,mRed],[Rb,mBrown],[Ro,mOld],[Rc,mCopper],[Rl,mLead],[Rs,mSlate]]) chMesh(B,m);

  /* ===== dlažba, chodník, záhon, kríž ===== */
  const mCob=hbTex('cob',256,256,(g,w,h)=>{ g.fillStyle='#5f5d59'; g.fillRect(0,0,w,h); const r=artRnd(17); for(let y=0;y<16;y++) for(let x=0;x<16;x++){ const v=.8+r()*.4; g.fillStyle='rgb('+[128,125,118].map(c=>c*v|0).join(',')+')'; g.fillRect(x*16+(y%2)*5+1,y*16+1,14,14); } }), mPink=hbTex('pink',128,128,(g,w,h)=>{ g.fillStyle='#8d7568'; g.fillRect(0,0,w,h); const r=artRnd(19); for(let y=0;y<16;y++) for(let x=-1;x<8;x++){ const v=.88+r()*.22; g.fillStyle='rgb('+[186,150,134].map(c=>c*v|0).join(',')+')'; g.fillRect(x*16+(y%2)*8+.7,y*8+.7,14.6,6.6); } }), mGrav=hbTex('grav',128,128,(g,w,h)=>{ g.fillStyle='#8f897d'; g.fillRect(0,0,w,h); const r=artRnd(23); for(let i=0;i<2600;i++){ g.fillStyle=r()<.5?'rgba(60,55,48,.4)':'rgba(215,208,192,.4)'; g.fillRect(r()*w,r()*h,2,2); } });
  const mGrass=hbTex('grass',256,256,(g,w,h)=>{ g.fillStyle='#5f7848'; g.fillRect(0,0,w,h); const r=artRnd(29); for(let i=0;i<9000;i++){ g.fillStyle=['rgba(40,70,25,.3)','rgba(150,165,110,.22)','rgba(95,125,55,.35)'][i%3]; g.fillRect(r()*w,r()*h,1.5,3+r()*3); } });
  hbDrape(HB_YARD.map(p=>[p.x,p.z]),.05,mGrass);
  hbDrape([[-3152.5,-14327.5],[-3151.8,-14317],[-3145.8,-14310.4],[-3153.6,-14307.8],[-3166.1,-14304.8],[-3174.5,-14302],[-3176,-14309],[-3167,-14322],[-3160,-14327]],.05,mCob);
  const pd=[(H.P2.x-H.P1.x)/15.4,(H.P2.z-H.P1.z)/15.4], pn=[-pd[1]*1.7,pd[0]*1.7], p1=H.P1, p2=H.P2, pe=[p2.x+pd[0]*2,p2.z+pd[1]*2]; hbDrape([[p1.x+pn[0],p1.z+pn[1]],[p1.x-pn[0],p1.z-pn[1]],[p2.x-pn[0],p2.z-pn[1]],[p2.x+pn[0],p2.z+pn[1]]],.1,mCob);
  const door=[(D1.x+D2.x)/2,(D1.z+D2.z)/2], ln=(a,c,w)=>{ const L=Math.hypot(c[0]-a[0],c[1]-a[1]), x=-(c[1]-a[1])/L*w, z=(c[0]-a[0])/L*w; return [[a[0]+x,a[1]+z],[c[0]+x,c[1]+z],[c[0]-x,c[1]-z],[a[0]-x,a[1]-z]]; };
  hbDrape(ln([p2.x+.3,p2.z+.4],[door[0]-.4,door[1]-.4],1.5),.16,mPink); hbDrape([[-3142.6,-14292],[-3138.5,-14292],[-3120.5,-14267.5],[-3125.4,-14257.5]],.12,mGrav);   // vedľa chodníka štrkový pás na parkovanie
  { const c=[-3121.5,-14285], y=hbYardH(c[0],c[1]), hr=vmMat('hbHedge',0x2f5a2a), gb=(r,h,x,z,m)=>{ const o=new THREE.Mesh(new THREE.IcosahedronGeometry(r,1),m); o.scale.y=h; o.position.set(x,hbYardH(x,z)+r*h*.7,z); o.castShadow=o.receiveShadow=true; scene.add(o); }; for(let i=0;i<14;i++) gb(.5,.8,c[0]+Math.cos(i/7*Math.PI)*2.8,c[1]+Math.sin(i/7*Math.PI)*2.8,hr); gb(1.6,1.25,-3127.5,-14296,hr); gb(1.2,1.3,-3124.6,-14294.5,hr);
    const st=vmMat('hbSt',0xa9a49a), B=(m,x0,w,y0,h,z0,d)=>{ const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x0,y0+h/2,z0); o.castShadow=o.receiveShadow=true; scene.add(o); }; B(st,c[0],.9,y,.5,c[1],.9); B(st,c[0],.5,y+.5,1.1,c[1],.5);
    const k=[-3159,-14338], ky=groundH(k[0],k[1])-.1; B(st,k[0],2.4,ky,.35,k[1],2.4); B(st,k[0],1,ky+.35,1.5,k[1],.8); B(st,k[0],.26,ky+1.85,3,k[1],.22); B(st,k[0],1.4,ky+3.7,.24,k[1],.2); for(const s of [-1,1]){ B(mWhite,k[0],3.6,ky+.95,.06,k[1]+s*1.8,.05); B(mWhite,k[0]+s*1.8,.05,ky+.95,.06,k[1],3.6); for(let i=-6;i<=6;i++){ B(mWhite,k[0]+i*.3,.04,ky,1.1,k[1]+s*1.8,.04); B(mWhite,k[0]+s*1.8,.04,ky,1.1,k[1]+i*.3,.04); } } artBarrier(k[0],k[1],3.6,3.6,0,'hb-kriz',ky+4.8); }   // kamenný kríž s ohrádkou pri príchode (poloha z ortofota)
  console.log('Hronský Beňadik: bazilika, 3 krídla, 2 bašty');
}
