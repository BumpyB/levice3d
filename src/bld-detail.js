// ================================================================
//  Detaily bežných budov: ďalšie fasády (dvere, široké okná, vchod paneláka, obyčajné prízemie), odkvapy s podhľadom, komíny,
//  strešné okná, rímsy, atiky, schody a striešky nad vchodom, strojovne výťahov. Všetko ide do spoločnej siete budov dlaždice
//  (jedno volanie kreslenia), vzdialené zjednodušené dlaždice detaily nemajú.
//  Všeobecné tvary – kde presne má konkrétny dom dvere či komín, nevieme (odhad: dvere k najbližšej ceste).
// ================================================================
'use strict';
const M_HOUSE2G=18, M_HOUSE2U=19, M_HDOOR=20, M_TOWNG=21, M_PDOOR=22, M_SKYL=23, M_TDOOR=24, M_EAVE=25;   // M_EAVE = ako plochá strecha, ale nevrhá tieň (bdDepthMat)
const BD={ lite:false, c:new THREE.Color(), c2:new THREE.Color(), q:[], front:new Set([1,3,5,7,8,12,15,16,18,20,21,22,24]) };   // front = vrstvy prízemia (textúra sa pod soklom neopakuje)
// loggia paneláka na textúre 2 (podiel šírky a výšky poľa) – v shaderi má hĺbku 1,1 m
const BD_LOG=[286/512, 484/512, 1-155/256, 1-16/256];

/* ---------- textúry ---------- */
// plátno s dvojnásobným rozlíšením, kreslí sa v pôvodných súradniciach
function bdCanvas(w,h,draw){ return texCanvas(w*2,h*2,g=>{ g.scale(2,2); g._k=2; draw(g,w,h); }); }
function bdDirt(g,w,h,y){ const gr=g.createLinearGradient(0,y,0,h); gr.addColorStop(0,'rgba(70,62,50,0)'); gr.addColorStop(1,'rgba(70,62,50,.28)'); g.fillStyle=gr; g.fillRect(0,y,w,h-y); }
function bdPlinth(g,w,h,y,c){ g.fillStyle=c; g.fillRect(0,y,w,h-y); for(let i=0;i<w*(h-y)/14;i++){ g.fillStyle=Math.random()<.5? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.09)'; g.fillRect(Math.random()*w,y+Math.random()*(h-y),1.5,1.5); }
  g.fillStyle='rgba(255,255,255,.35)'; g.fillRect(0,y,w,1.5); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(0,y-2,w,2); }
// šambrána okna (svetlý pás okolo)
function bdTrim(g,x,y,w,h,t,c){ g.fillStyle=c||'rgba(255,255,255,.75)'; g.fillRect(x-t,y-t,w+2*t,h+2*t); g.fillStyle='rgba(0,0,0,.16)'; g.fillRect(x-t,y+h+t,w+2*t,1.5); g.fillRect(x+w+t,y-t,1.2,h+2*t); }
function bdDoor(g,x,y,w,h,c,glass){ g.fillStyle='rgba(0,0,0,.4)'; g.fillRect(x-3,y-3,w+6,h+3); g.fillStyle=c; g.fillRect(x,y,w,h); g.fillStyle='rgba(255,255,255,.14)'; g.fillRect(x,y,w,2); g.fillRect(x,y,2,h);
  if(glass){ const m=w*.2; win(g,x+m,y+h*.1,w-2*m,h*(glass===2? .72 : .34),{ cols:1, sill:false, frame:'rgba(0,0,0,.35)', fw:1.5 }); }
  g.strokeStyle='rgba(0,0,0,.22)'; g.lineWidth=1.5; g.strokeRect(x+w*.18,y+h*(glass===2? .86 : .54),w*.64,h*(glass===2? .08 : .36)); g.fillStyle='#d9d4c4'; g.fillRect(x+w*.84,y+h*.5,w*.07,h*.05); }
function bdTextures(T){
  // 0/1 rodinný dom: okno so šambránou, sokel
  const house=(g,w,h,gf,alt)=>{ plaster(g,w,h); if(alt){ bdTrim(g,66,66,124,104,5,'rgba(255,255,255,.55)'); win(g,66,66,124,104,{ cols:3, curtain:true, frame:'#8a5a36', fw:4 }); }
    else { bdTrim(g,86,57,84,112,6); win(g,86,57,84,112,{ cols:2, transom:.28, curtain:true }); }
    if(gf){ bdDirt(g,w,h,150); bdPlinth(g,w,h,216,alt? '#9d958a' : '#b1a99c'); } };
  T[0]=bdCanvas(256,256,g=>house(g,256,256,false,false)); T[1]=bdCanvas(256,256,g=>house(g,256,256,true,false));
  T[M_HOUSE2G]=bdCanvas(256,256,g=>house(g,256,256,true,true)); T[M_HOUSE2U]=bdCanvas(256,256,g=>house(g,256,256,false,true));
  // 20 rodinný dom: vchodové dvere a malé okno
  T[M_HDOOR]=bdCanvas(256,256,g=>{ plaster(g,256,256); bdTrim(g,72,64,62,152,5); bdDoor(g,72,64,62,152,'#6b4a33',1); bdTrim(g,168,74,40,46,4); win(g,168,74,40,46,{ cols:1 });
    bdDirt(g,256,256,150); bdPlinth(g,72-5,256,216,'#b1a99c'); g.save(); g.translate(139,0); bdPlinth(g,117,256,216,'#b1a99c'); g.restore(); g.fillStyle='#8f8a82'; g.fillRect(66,216,74,40);
    g.fillStyle='#e8d9a0'; g.fillRect(146,84,7,10); });
  // 2 panelák – poschodie: okno a loggia (dno loggie sa v shaderi posúva do hĺbky)
  T[2]=bdCanvas(512,256,g=>{ plaster(g,512,256,'#f5f5f3'); win(g,43,37,170,132,{ cols:3, frame:'#fdfdfd', curtain:true });
    g.fillStyle='#8f9094'; g.fillRect(286,16,198,146); win(g,304,42,74,112,{ cols:1, sill:false, curtain:true }); win(g,392,42,64,118,{ cols:1, sill:false });
    const gr=g.createLinearGradient(0,16,0,70); gr.addColorStop(0,'rgba(10,12,16,.55)'); gr.addColorStop(1,'rgba(10,12,16,0)'); g.fillStyle=gr; g.fillRect(286,16,198,54);
    g.fillStyle='#e9e6df'; g.fillRect(282,158,206,90); g.fillStyle='rgba(0,0,0,.10)'; for(let x=290;x<486;x+=12) g.fillRect(x,164,1.6,80); g.fillStyle='#8b8f93'; g.fillRect(280,154,210,5); g.fillStyle='rgba(0,0,0,.22)'; g.fillRect(282,248,206,8);
    g.fillStyle='rgba(0,0,0,.30)'; g.fillRect(0,0,512,2); g.fillRect(0,0,2,256); g.fillRect(256,0,1.6,256); g.fillStyle='rgba(255,255,255,.4)'; g.fillRect(0,2,512,1.5);
    for(let i=0;i<9;i++){ g.fillStyle='rgba(80,75,65,.05)'; g.fillRect(Math.random()*280,170+Math.random()*20,3+Math.random()*8,70); } });
  T[2]._log=[286,16,198,138];
  T[3]=bdCanvas(512,256,g=>{ plaster(g,512,256,'#f5f5f3'); for(const x of [40,150,296,406]) win(g,x,60,70,56,{ cols:1, sill:false });
    bdDirt(g,512,256,120); bdPlinth(g,512,256,200,'#a19d95'); g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,0,512,3); g.fillRect(0,0,3,200); });
  // 22 panelák – vchod
  T[M_PDOOR]=bdCanvas(512,256,g=>{ plaster(g,512,256,'#f5f5f3'); for(const x of [36,406]) win(g,x,60,70,56,{ cols:1, sill:false }); bdDirt(g,512,256,120); bdPlinth(g,512,256,200,'#a19d95');
    g.fillStyle='#c9cbc8'; g.fillRect(148,26,216,230); win(g,156,40,76,214,{ cols:1, transom:.2, sill:false, frame:'#5d6469', fw:5 }); win(g,232,40,60,214,{ cols:1, transom:.2, sill:false, frame:'#5d6469', fw:5 }); win(g,292,40,64,214,{ cols:1, transom:.2, sill:false, frame:'#5d6469', fw:5 });
    g.fillStyle='#3f6fa8'; g.fillRect(370,120,20,16); g.fillStyle='#d3d3cf'; g.fillRect(120,110,22,40); g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,0,512,3); });
  // 4 mestský dom – poschodie, 5 výklad, 21 obyčajné prízemie, 24 brána
  T[4]=bdCanvas(256,256,g=>{ plaster(g,256,256); g.fillStyle='rgba(255,255,255,.55)'; g.fillRect(0,0,256,9); g.fillStyle='rgba(0,0,0,.2)'; g.fillRect(0,9,256,3); g.fillStyle='rgba(0,0,0,.10)'; g.fillRect(0,12,256,3);
    bdTrim(g,79,44,98,142,8,'rgba(255,255,255,.6)'); g.fillStyle='rgba(255,255,255,.75)'; g.fillRect(64,25,128,8); g.fillStyle='rgba(0,0,0,.24)'; g.fillRect(64,33,128,3); win(g,79,44,98,142,{ transom:.3, curtain:true }); });
  T[5]=bdCanvas(256,320,g=>{ plaster(g,256,320); g.fillStyle='#4b4f55'; g.fillRect(12,28,232,36); g.fillStyle='rgba(255,255,255,.16)'; g.fillRect(12,28,232,2); g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(12,64,232,4);
    win(g,24,78,208,206,{ light:true, cols:3, transom:.18, sill:false, frame:'#3a3d42', fw:6 }); g.fillStyle='rgba(255,236,200,.13)'; g.fillRect(30,118,196,160); for(const x of [44,92,150,196]){ g.fillStyle='rgba(225,215,195,.20)'; g.fillRect(x,196+Math.random()*30,22,60); }
    bdPlinth(g,256,320,288,'#a39d92'); });
  T[M_TOWNG]=bdCanvas(256,320,g=>{ plaster(g,256,320); g.fillStyle='rgba(0,0,0,.06)'; for(let y=30;y<270;y+=30) g.fillRect(0,y,256,2); bdTrim(g,82,88,92,128,8,'rgba(255,255,255,.6)'); win(g,82,88,92,128,{ transom:.3, curtain:true }); bdDirt(g,256,320,200); bdPlinth(g,256,320,272,'#a39d92'); });
  T[M_TDOOR]=bdCanvas(256,320,g=>{ plaster(g,256,320); g.fillStyle='rgba(0,0,0,.06)'; for(let y=30;y<270;y+=30) g.fillRect(0,y,256,2); bdPlinth(g,256,320,272,'#a39d92'); bdTrim(g,74,70,108,250,9,'rgba(255,255,255,.6)');
    win(g,74,70,108,44,{ cols:3, sill:false, frame:'#5b4030', fw:4 }); bdDoor(g,74,116,53,204,'#6a4a36',1); bdDoor(g,129,116,53,204,'#6a4a36',1); });
  T[M_EAVE]=T[9];
  // 23 strešné okno / svetlík
  T[M_SKYL]=bdCanvas(128,128,g=>{ g.fillStyle='#5a5d60'; g.fillRect(0,0,128,128); win(g,10,10,108,108,{ cols:1, sill:false, frame:'#3c3f42', fw:6 }); });
}

/* ---------- pomôcky geometrie ---------- */
// hranol so stredom cx,cz natočený smerom ux,uz (polovičné rozmery a pozdĺž, b naprieč)
function bdBox(B,cx,cz,ux,uz,a,b,y0,y1,C,opt){ const vx=-uz, vz=ux, P=(u,v)=>({ x:cx+ux*u+vx*v, z:cz+uz*u+vz*v }), Q=[P(-a,-b),P(a,-b),P(a,b),P(-a,b)], N=[[-vx,-vz],[ux,uz],[vx,vz],[-ux,-uz]];
  for(let i=0;i<4;i++){ if(opt && opt.skip===i) continue; bWallQuad(B,Q[i],Q[(i+1)%4],y0,y1,(i%2? b : a)/4,.1,.1+(y1-y0)/8,[N[i][0],0,N[i][1]],C); }
  bdFlat(B,Q,y1,1,C); if(opt && opt.under) bdFlat(B,Q,y0,-1,C); }
function bdFlat(B,Q,y,s,C){ const p=Q.map(q=>[q.x,y,q.z]), uv=Q.map(q=>[q.x/8,q.z/8]), n=[0,s,0]; if(s>0){ bTri(B,p[0],p[2],p[1],n,uv[0],uv[2],uv[1],C); bTri(B,p[0],p[3],p[2],n,uv[0],uv[3],uv[2],C); } else { bTri(B,p[0],p[1],p[2],n,uv[0],uv[1],uv[2],C); bTri(B,p[0],p[2],p[3],n,uv[0],uv[2],uv[3],C); } }

/* ---------- stena k ulici ---------- */
// index steny s vchodom (k najbližšej ceste) a množina stien obrátených k ceste do 16 m (výklady)
function bdFronts(b){ if(b._fr) return b._fr; const pts=b.pts, R=WORLD.roadGrid.query(b.cx,b.cz,BD.q), F=b._fr={ door:-1, shop:new Set() }; let best=-1e9;
  for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<2.6) continue; const nx=(c.z-a.z)/L, nz=-(c.x-a.x)/L, mx=(a.x+c.x)/2, mz=(a.z+c.z)/2; let sc=L*.2-40, near=1e9;
    for(const s of R){ const dx=s.bx-s.ax, dz=s.bz-s.az, l2=dx*dx+dz*dz||1, t=Math.max(0,Math.min(1,((mx-s.ax)*dx+(mz-s.az)*dz)/l2)), px=s.ax+dx*t-mx, pz=s.az+dz*t-mz, d=Math.hypot(px,pz)||.1, cs=(px*nx+pz*nz)/d; if(cs<.5) continue;
      const v=cs*14-d*.8+Math.min(L,14)*.4-(s.road.hw==='service'? 6 : 0); if(v>sc) sc=v; if(cs>.7 && s.road.hw!=='track' && d<near) near=d; }
    if(near<16) F.shop.add(i); if(sc>best){ best=sc; F.door=i; } }
  return F; }
const BD_DOORK=/^(retail|commercial|yes|apartments|office|hotel)$/;
// prízemie jednej steny: výber vrstvy, dvere v prostrednom poli, schod a strieška nad vchodom
function bdGround(b,bucket,st,S,hs,i,a,c,L,n,nb,y0,yG,gf,wall,lv){
  const v0=1-(yG-y0)/gf, put=(m,t0,t1,k)=>bWallQuad(bucket(b,m),{ x:a.x+(c.x-a.x)*t0, z:a.z+(c.z-a.z)*t0 },{ x:a.x+(c.x-a.x)*t1, z:a.z+(c.z-a.z)*t1 },y0,yG,k,v0,1,n,wall);
  let gr=S.gr, door=-1, every=0;
  if(st==='house'){ if(hs&8) gr=M_HOUSE2G; door=M_HDOOR; }
  else if(st==='town'){ const F=bdFronts(b); if(!F.shop.has(i) || !BD_DOORK.test(b.kind||'yes') || b.station) gr=M_TOWNG; door=b.station? -1 : M_TDOOR; }
  else if(st==='panel'){ door=M_PDOOR; every=3; }
  if(door<0 || nb<1 || bdFronts(b).door!==i){ put(gr,0,1,nb); return; }
  const D=[]; if(every && nb>=3) for(let k=1;k<nb;k+=every) D.push(k); else D.push(Math.floor(nb/2)); let at=0;
  for(const k of D){ if(k>at) put(gr,at/nb,k/nb,k-at); put(door,k/nb,(k+1)/nb,1); at=k+1; } if(at<nb) put(gr,at/nb,1,nb-at);
  if(BD.lite) return;
  const W=L/nb, ux=(c.x-a.x)/L, uz=(c.z-a.z)/L, B=bucket(b,M_FLAT), gE=yG-gf;   // gE = úroveň podlahy
  for(const k of D){ const u= (door===M_HDOOR? .402 : door===M_PDOOR? .5 : .5)*W+k*W, hw= door===M_HDOOR? .75 : door===M_PDOOR? 1.7 : 1.1, px=a.x+ux*u, pz=a.z+uz*u, gy=groundH(px+n[0]*.8,pz+n[2]*.8); if(bdBuried(b,px+n[0]*.35,pz+n[2]*.35)) continue; const dp= door===M_PDOOR? 1.7 : 1.1;
    BD.c.setHex(0xb9b5ac); const top=gE+(door===M_HDOOR? .44 : .06), rise=top-gy;
    if(rise>.08 && rise<2.2){ const m=Math.max(1,Math.min(IS_TOUCH? 2 : 5,Math.round(rise/.18))); for(let e=0;e<m;e++){ const d=(door===M_HDOOR? .8 : .6)+(m-1-e)*.3; bdBox(B,px+n[0]*d/2,pz+n[2]*d/2,ux,uz,hw,d/2,e? gy+rise*e/m-.02 : gy-.4,gy+rise*(e+1)/m,BD.c,{ skip:2 }); } }
    if(door===M_TDOOR) continue;                                   // meštiansky dom: brána v rovine fasády
    BD.c.setHex(door===M_PDOOR? 0xc9cac6 : [0x7c4f40,0x8a8d90,0x6e5a48][hs%3]); const yc= door===M_PDOOR? gE+2.62 : gE+(gf>2.7? 2.42 : 2.3); bdBox(B,px+n[0]*dp/2,pz+n[2]*dp/2,ux,uz,hw+.15,dp/2,yc,yc+(door===M_PDOOR? .2 : .1),BD.c,{ under:true, skip:2 });
    if(door===M_PDOOR){ BD.c.setHex(0x8d9094); for(const s of [-1,1]) bdBox(B,px+n[0]*(dp-.15)+ux*s*(hw-.05),pz+n[2]*(dp-.15)+uz*s*(hw-.05),ux,uz,.05,.05,gy-.2,yc,BD.c); } }
}
// leží bod v inej budove? (dvojitý pôdorys OSM + LLS, rad domov) – schody a strieška by trčali z cudzej steny
function bdBuried(b,x,z){ for(const o of WORLD.bldGrid.query(x,z,BD.q)) if(o!==b && !o.noRender && o.pts && Math.abs(o.cx-x)<80 && Math.abs(o.cz-z)<80 && pointInPoly(x,z,o.pts)) return true; return false; }
/* ---------- strecha ---------- */
// podhľad a čelo odkvapu: obrys strechy O a stien I s rovnakým počtom bodov (polyArea>0), vo výške y
function bdEaves(B,O,I,y,hs){ BD.c.setHex([0x5b4636,0xe4e0d6,0x6e6f70][hs%3]); BD.c2.copy(BD.c).multiplyScalar(.8); const h=.15;
  for(let i=0;i<O.length;i++){ const j=(i+1)%O.length, a=O[i], c=O[j], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.05) continue; const n=[(c.z-a.z)/L,0,-(c.x-a.x)/L]; bWallQuad(B,a,c,y-h,y+.01,L/8,.1,.12,n,BD.c);
    const p=[[a.x,y-h,a.z],[c.x,y-h,c.z],[I[j].x,y-h,I[j].z],[I[i].x,y-h,I[i].z]], z=[0,-1,0], u=[.1,.1]; bTri(B,p[0],p[1],p[2],z,u,u,u,BD.c2); bTri(B,p[0],p[2],p[3],z,u,u,u,BD.c2); } }
// komín: stĺp s tmavým vencom
function bdChimney(B,x,z,ux,uz,y0,y1,hs){ const w=.24+(hs%3)*.05; BD.c.setHex([0x9a5a44,0xd8d2c6,0x8d4f3d,0xb9b2a6][(hs>>>3)%4]); bdBox(B,x,z,ux,uz,w,w*1.3,y0,y1,BD.c); BD.c.setHex(0x5f5c58); bdBox(B,x,z,ux,uz,w+.06,w*1.3+.06,y1-.02,y1+.1,BD.c); }
// šikmá strecha nad obdĺžnikom: o = stred, u pozdĺž hrebeňa, A/Bw polovičné rozmery s presahom, ra polovica hrebeňa
function bdPitched(b,bucket,st,hs,o,ux,uz,A,Bw,ra,yT,yr,farm){ if(BD.lite) return;
  const vx=-uz, vz=ux, P=(u,v)=>({ x:o.cx+ux*u+vx*v, z:o.cz+uz*u+vz*v }), B=bucket(b,M_FLAT), ov=.42;
  bdEaves(bucket(b,M_EAVE),[P(-A,-Bw),P(A,-Bw),P(A,Bw),P(-A,Bw)],[P(-A+ov,-Bw+ov),P(A-ov,-Bw+ov),P(A-ov,Bw-ov),P(-A+ov,Bw-ov)],yT,hs); if(farm || st==='manor') return;
  const rise=yr-yT, at=v=>yr-rise*Math.abs(v)/Bw;
  if(rise>1.2 && b.area>45){ const cu=(hs&16? .55 : -.45)*Math.max(ra,A*.3), cv=(hs&32? .16 : -.16)*Bw, q=P(cu,cv); bdChimney(B,q.x,q.z,ux,uz,at(cv)-.7,yr+.55+(hs%4)*.12,hs); if(st==='town' && A>9){ const r=P(-cu*1.1,-cv); bdChimney(B,r.x,r.z,ux,uz,at(cv)-.7,yr+.7,hs>>>5); } }
  // strešné okná na dlhých stranách
  if(rise>2 && Bw>3.4 && ra>1.2 && (hs>>>7)%5<2){ const n=Math.min(4,Math.max(1,Math.floor(ra/2.2))), W=bucket(b,M_SKYL), sl=Math.hypot(Bw,rise), nu=Bw/sl, nh=rise/sl; BD.c.setHex(0xffffff);
    for(const s of (hs&64? [1,-1] : [1])) for(let i=0;i<n;i++){ const u=(i-(n-1)/2)*2*ra/n, v0=Bw*.62, v1=v0-1.15*nu, e=.05, p=(uu,v,y)=>{ const q=P(uu,v*s); return [q.x+vx*s*nh*e,y+nu*e,q.z+vz*s*nh*e]; };
      const a=p(u-.4*s,v0,at(v0)), c=p(u+.4*s,v0,at(v0)), d=p(u+.4*s,v1,at(v1)), f=p(u-.4*s,v1,at(v1)), N=[vx*s*nh,nu,vz*s*nh]; bTri(W,a,d,c,N,[0,0],[1,1],[1,0],BD.c); bTri(W,a,f,d,N,[0,0],[0,1],[1,1],BD.c); } }
}
function bdHip(b,bucket,st,hs,out,rp,inset,yT,yt2,farm){ if(BD.lite) return; const B=bucket(b,M_FLAT); bdEaves(bucket(b,M_EAVE),out,rp,yT,hs); if(farm || st==='manor' || yt2-yT<1) return; const o=b.obb, c=centroid(inset);
  if(pointInPoly(c.x,c.z,inset)) bdChimney(B,c.x,c.z,o? o.ux : 1,o? o.uz : 0,yt2-.4,yt2+1+(hs%4)*.12,hs); }
// plochá strecha: atika s oplechovaním okolo okraja, rímsa mestského domu, strojovne výťahov na paneláku
function bdFlatRoof(b,bucket,st,hs,pts,yT,wall,lv){ if(BD.lite || st==='garage' || pts.length>80) return;
  const B=bucket(b,M_FLAT), h= st==='panel'? .45 : .32, I=insetPolygon(pts,.28);
  if(I && I.length===pts.length){ BD.c.copy(wall).multiplyScalar(.96); BD.c2.setHex(0x9a9c9d); for(let i=0;i<pts.length;i++){ const j=(i+1)%pts.length, a=pts[i], c=pts[j], p=I[i], q=I[j], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<1e-3) continue; const n=[(c.z-a.z)/L,0,-(c.x-a.x)/L];
      bWallQuad(B,a,c,yT-.01,yT+h,L/8,.1,.14,n,BD.c); bWallQuad(B,q,p,yT-.01,yT+h,L/8,.1,.14,[-n[0],0,-n[2]],BD.c); const u=[.1,.1], z=[0,1,0], y=yT+h; bTri(B,[a.x,y,a.z],[q.x,y,q.z],[c.x,y,c.z],z,u,u,u,BD.c2); bTri(B,[a.x,y,a.z],[p.x,y,p.z],[q.x,y,q.z],z,u,u,u,BD.c2); } }
  if(st==='panel' && b.obb && b.area>150 && !b.stairs){ const o=b.obb, n=Math.max(1,Math.round(o.a/11)); BD.c.copy(wall).multiplyScalar(.92); for(let i=0;i<n;i++){ const u=(i-(n-1)/2)*2*o.a/n, x=o.cx+o.ux*u, z=o.cz+o.uz*u; if(!pointInPoly(x,z,pts)) continue; bdBox(B,x,z,o.ux,o.uz,1.9,Math.min(2.1,o.b*.5),yT-.05,yT+2.3,BD.c); BD.c2.setHex(0x8f9293); bdBox(B,x+o.ux*3.2,z+o.uz*3.2,o.ux,o.uz,.3,.3,yT-.05,yT+.9,BD.c2); } }
}
// rímsa pod strechou mestského domu (vystupuje 22 cm)
function bdCornice(b,bucket,pts,y,wall){ if(BD.lite || pts.length>60) return; const O=insetPolygon(pts,-.22); if(!O || O.length!==pts.length) return; const B=bucket(b,M_FLAT); BD.c.copy(wall).lerp(BD.c2.setHex(0xffffff),.45); const h=.34;
  for(let i=0;i<pts.length;i++){ const j=(i+1)%pts.length, a=O[i], c=O[j], p=pts[i], q=pts[j], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.05) continue; const n=[(c.z-a.z)/L,0,-(c.x-a.x)/L], u=[.1,.1]; bWallQuad(B,a,c,y-h,y,L/8,.1,.13,n,BD.c);
    BD.c2.copy(BD.c).multiplyScalar(.7); bTri(B,[a.x,y-h,a.z],[c.x,y-h,c.z],[q.x,y-h-.12,q.z],[0,-1,0],u,u,u,BD.c2); bTri(B,[a.x,y-h,a.z],[q.x,y-h-.12,q.z],[p.x,y-h-.12,p.z],[0,-1,0],u,u,u,BD.c2);
    bTri(B,[a.x,y,a.z],[q.x,y,q.z],[c.x,y,c.z],[0,1,0],u,u,u,BD.c); bTri(B,[a.x,y,a.z],[p.x,y,p.z],[q.x,y,q.z],[0,1,0],u,u,u,BD.c); } }

// tieňová mapa budov bez odkvapov: na stene takmer rovnobežnej so slnkom robil úzky presah zubatý tieň (tieň pod strechou je v stene, eaveK)
function bdDepthMat(){ if(BD.dm) return BD.dm; const m=BD.dm=new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking }); m.userData.shared=true;
  m.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aLay;').replace('#include <project_vertex>','#include <project_vertex>\nif(abs(aLay-'+M_EAVE+'.0)<.1) gl_Position=vec4(2.0,2.0,2.0,1.0);'); }; return m; }

/* ---------- shader: hĺbka okien a loggií ---------- */
// lúč pohľadu sa posunie za rovinu steny o hĺbku ostenia: kde vyjde mimo okna, vidno ostenie. Alfa textúry: 0 stena, 48 rám, 128 okno, 255 výklad.
const BD_GLSL=`
vec4 bdSample(sampler2DArray T, vec3 uvw, vec3 P, vec3 N, vec3 E, vec3 wallC){
  vec4 b=texture(T,uvw); float dist=distance(P,E); if(dist>150.0 || abs(N.y)>.3) return b;
  vec3 q1=dFdx(P), q2=dFdy(P); vec2 d1=dFdx(vBuv.xy), d2=dFdy(vBuv.xy); vec3 a=cross(q2,N), c=cross(N,q1); float det=dot(q1,a); if(abs(det)<1e-12) return b;
  vec3 gu=(a*d1.x+c*d2.x)/det, gv=(a*d1.y+c*d2.y)/det, r=(P-E)/dist; float rn=max(.12,abs(dot(r,N))); vec3 s=(r-N*dot(r,N))/rn;
  vec2 f=fract(uvw.xy), k=vec2(dot(gu,s),dot(gv,s)); float fade=smoothstep(150.0,90.0,dist);
  if(uvw.z>1.5 && uvw.z<2.5 && f.x>LX0 && f.x<LX1 && f.y>LY0 && f.y<LY1){ vec2 g=f+k*1.1*fade; vec3 w=wallC;
    if(g.y>LY1) return vec4(w*.42,0.0); if(g.x<LX0 || g.x>LX1) return vec4(w*.55,0.0); if(g.y<LY0) return vec4(vec3(.36),0.0);
    vec4 o=textureLod(T,vec3(floor(uvw.xy)+g,uvw.z),textureQueryLodBd(d1,d2)); o.rgb*=.78; return o; }
  if(b.a>.12){ vec4 o=textureLod(T,vec3(uvw.xy+k*.15*fade,uvw.z),textureQueryLodBd(d1,d2)); if(o.a<.1) return vec4(wallC*(k.y*dot(gv,vec3(0.,1.,0.))>0.0 && abs(dot(gv,s))>abs(dot(gu,s))? .5 : .7),0.0); return o; }
  return b; }
`;
function bdGlsl(W,H){ const f=x=>x.toFixed(4); return 'float textureQueryLodBd(vec2 a, vec2 b){ a*=vec2('+W+'.,'+H+'.); b*=vec2('+W+'.,'+H+'.); return max(0.0,.5*log2(max(dot(a,a),dot(b,b)))-.5); }\n'+
  BD_GLSL.replace(/LX0/g,f(BD_LOG[0])).replace(/LX1/g,f(BD_LOG[1])).replace(/LY0/g,f(BD_LOG[2])).replace(/LY1/g,f(BD_LOG[3])); }
