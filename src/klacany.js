'use strict';
// Levice 3D – Hronské Kľačany: kostol Najsvätejšieho Božského Srdca Ježišovho (podľa dobových pohľadníc a dnešnej fotky)
// svetlá omietka s kamennými kvádrami na rohoch, predný štít s oblúkom, tromi vysokými oknami, strieškou nad vchodom,
// tehlovým krížom a dvoma sochami; vysoká štvorhranná veža vpravo vpredu (zvonica, balkónik, medená zelená ihla s krížom),
// nižšie bočné lode, priečna zadná časť s valbovou strechou a polkruhová apsida; vľavo vpredu nízka prístavba
// rozmery v metroch v osi kostola (u = dopredu k vchodu, v = naprieč), odčítané z pôdorysu OSM
const KLC_COL={ plaster:'#e9dcab', stone:'#9a8a84', joint:'#7d6e69', roof:0xa04f3a, copper:0x5f9c88, dark:'#2b2a2c' };

// stena s textúrou (ako facadeWall), voliteľne s priehľadnosťou (štíty)
function klcWall(a, c, y0, y1, PX, draw, alpha){
  const dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<.05 || y1-y0<.05) return null;
  const nx=dz/L, nz=-dx/L, W=Math.max(8,Math.min(2048,Math.round(L*PX))), H=Math.max(8,Math.min(2048,Math.round((y1-y0)*PX))), sx=W/L, sy=H/(y1-y0);
  const cv=texCanvas(W,H,g=>draw(g,W,H,sx,y=>H-(y-y0)*sy,sy,L));
  const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute([c.x,y0,c.z, a.x,y0,a.z, a.x,y1,a.z, c.x,y1,c.z],3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute([nx,0,nz, nx,0,nz, nx,0,nz, nx,0,nz],3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1],2));
  geo.setIndex([0,1,2, 0,2,3]);
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial(Object.assign({ map:tex, side:THREE.DoubleSide }, alpha? { alphaTest:.5 } : {})));
  m.castShadow=true; m.receiveShadow=true; scene.add(m); return m;
}
// kvádre na rohu (striedavo dlhé a krátke), x = hrana v px, dir = +1 doprava / −1 doľava
function klcQuoins(g, x, dir, ya, yb, sx, R){
  const h=.55;
  for(let y=ya, k=0; y<yb-.05; y+=h, k++){
    const w=(k%2? .42 : .72)*sx, t=R(Math.min(yb,y+h)), b=R(y);
    g.fillStyle=KLC_COL.stone; g.fillRect(dir>0? x : x-w, t, w, b-t);
    g.fillStyle=KLC_COL.joint; g.fillRect(dir>0? x : x-w, t, w, Math.max(1,.05*sx)); g.fillRect(dir>0? x+w-1 : x-w, t, Math.max(1,.04*sx), b-t);
  }
}
function klcPlinth(g, W, ya, yb, sx, R){   // kamenný sokel (kvádre)
  const t=R(yb), b=R(ya); g.fillStyle=KLC_COL.stone; g.fillRect(0,t,W,b-t);
  g.fillStyle=KLC_COL.joint; const rh=Math.max(3,.5*sx);
  for(let y=b, r=0; y>t; y-=rh, r++){ g.fillRect(0,y-1,W,Math.max(1,.04*sx)); for(let x=(r%2)*.6*sx; x<W; x+=1.2*sx) g.fillRect(x,y-rh,Math.max(1,.04*sx),rh); }
}
function klcWindow(g, x, ya, w, h, sx, R, arch, frame){   // okno (x = ľavý okraj v px), voliteľne s oblúkom
  const t=R(ya+h), b=R(ya), W=w*sx;
  if(frame){ g.fillStyle=KLC_COL.stone; g.fillRect(x-.12*sx, t-.12*sx, W+.24*sx, b-t+.24*sx); }
  g.fillStyle='#3b4652'; g.beginPath();
  if(arch){ const r=W/2; g.moveTo(x,b); g.lineTo(x,t+r); g.arc(x+r,t+r,r,Math.PI,0); g.lineTo(x+W,b); g.closePath(); }
  else g.rect(x,t,W,b-t);
  g.fill();
  g.strokeStyle='#d9d4c4'; g.lineWidth=Math.max(1,.05*sx);       // priečky
  for(let k=1;k<3;k++){ g.beginPath(); g.moveTo(x+W*k/3,t+(arch?W/2:0)); g.lineTo(x+W*k/3,b); g.stroke(); }
  for(let y=b-.45*sx; y>t+(arch?W/2:0); y-=.45*sx){ g.beginPath(); g.moveTo(x,y); g.lineTo(x+W,y); g.stroke(); }
}
function klcPlaster(g,W,H){ g.fillStyle=KLC_COL.plaster; g.fillRect(0,0,W,H);
  for(let i=0;i<W*H/40;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.035)':'rgba(255,255,255,.06)'; g.fillRect(Math.random()*W,Math.random()*H,2,2); } }

function buildKlacanyChurch(){
  const b=WORLD.buildings.find(q=>q.custom==='klacany'); if(!b) return;
  // os kostola (z pôdorysu OSM): U k vchodu, V naprieč; posun tak, aby čelo a bok veže sedeli na obrys
  const U={ x:.874, z:-.487 }, V={ x:-U.z, z:U.x };
  let uMax=-1e9, vMin=1e9; for(const p of b.pts){ const u=(p.x-b.cx)*U.x+(p.z-b.cz)*U.z, v=(p.x-b.cx)*V.x+(p.z-b.cz)*V.z; uMax=Math.max(uMax,u); vMin=Math.min(vMin,v); }
  const du=uMax-18.67, dv=vMin+9.3;
  const P=(u,v)=>({ x:b.cx+U.x*(u+du)+V.x*(v+dv), z:b.cz+U.z*(u+du)+V.z*(v+dv) });
  let g0=1e9; for(const p of b.pts) g0=Math.min(g0,groundH(p.x,p.z));
  const Y=h=>g0+h, base=Y(-.6), PX=36;
  const tileTex=BLD_TEX? BLD_TEX[M_TILE] : null;
  const roofMat=new THREE.MeshLambertMaterial({ map:tileTex, color:KLC_COL.roof, side:THREE.DoubleSide });
  // strecha: trojuholníky v osi kostola (u,v,výška), uv z dĺžky (textúra škridiel ~2 m)
  const roofPos=[], roofUv=[];
  const rTri=(a,b2,c)=>{ for(const q of [a,b2,c]){ const w=P(q[0],q[1]); roofPos.push(w.x,q[2],w.z); }
    const e=[b2[0]-a[0],b2[1]-a[1]], el=Math.hypot(...e)||1, ex=e[0]/el, ey=e[1]/el;
    for(const q of [a,b2,c]){ const s=(q[0]-a[0])*ex+(q[1]-a[1])*ey, t=Math.hypot((q[0]-a[0])-s*ex,(q[1]-a[1])-s*ey)+(q[2]-a[2]); roofUv.push(s/2,t/2); } };
  const rQuad=(a,b2,c,d)=>{ rTri(a,b2,c); rTri(a,c,d); };
  // sedlová strecha nad obdĺžnikom u0..u1 × v0..v1, hrebeň pozdĺž u (alongU) alebo v; hip = valba na koncoch
  const gable=(u0,u1,v0,v1,eave,ridge,alongU,hip,ov)=>{ ov=ov||.4;
    if(alongU){ const vm=(v0+v1)/2, hu=hip? (v1-v0)/2 : 0;
      rQuad([u0-ov,v0-ov,eave],[u1+ov,v0-ov,eave],[u1+ov-hu,vm,ridge],[u0-ov+hu,vm,ridge]);
      rQuad([u1+ov,v1+ov,eave],[u0-ov,v1+ov,eave],[u0-ov+hu,vm,ridge],[u1+ov-hu,vm,ridge]);
      if(hip){ rTri([u0-ov,v1+ov,eave],[u0-ov,v0-ov,eave],[u0-ov+hu,vm,ridge]); rTri([u1+ov,v0-ov,eave],[u1+ov,v1+ov,eave],[u1+ov-hu,vm,ridge]); } }
    else{ const um=(u0+u1)/2, hv=hip? (u1-u0)/2 : 0;
      rQuad([u1+ov,v0-ov,eave],[u1+ov,v1+ov,eave],[um,v1+ov-hv,ridge],[um,v0-ov+hv,ridge]);
      rQuad([u0-ov,v1+ov,eave],[u0-ov,v0-ov,eave],[um,v0-ov+hv,ridge],[um,v1+ov-hv,ridge]);
      if(hip){ rTri([u0-ov,v0-ov,eave],[u1+ov,v0-ov,eave],[um,v0-ov+hv,ridge]); rTri([u1+ov,v1+ov,eave],[u0-ov,v1+ov,eave],[um,v1+ov-hv,ridge]); } } };
  const shed=(u0,u1,vLow,vHigh,yLow,yHigh)=>rQuad([u0,vLow,yLow],[u1,vLow,yLow],[u1,vHigh,yHigh],[u0,vHigh,yHigh]);
  // stena podľa vonkajšej normály: od bodu A po C (A vľavo pri pohľade zvonka)
  const wall=(uA,vA,uC,vC,y0,y1,draw,alpha)=>klcWall(P(uC,vC),P(uA,vA),y0,y1,PX,draw,alpha);

  // ---------------- loď ----------------
  const NV0=-4.96, NV1=3.99, NU0=-6.6, NU1=18.67, E=Y(10.2), RG=Y(14.2);
  const AE=Y(4.3), AH=Y(6.4);           // bočné lode: odkvap a napojenie na loď
  // predný štít (pohľad zvonka: ľavá hrana pri v=NV1)
  wall(NU1,NV1, NU1,NV0, base, RG, (g,W,H,sx,R)=>{
    klcPlaster(g,W,H); const s=x=>x*sx, Wm=W/sx, mid=Wm/2;
    klcPlinth(g,W,base,Y(1.1),sx,R);
    klcQuoins(g,0,1,Y(1.1),E,sx,R); klcQuoins(g,W,-1,Y(1.1),E,sx,R);
    // kvádre po šikmých hranách štítu (schodovito)
    for(let k=0;k<14;k++){ const f=k/14, f2=(k+1)/14, w=(k%2? .45 : .75);
      for(const side of [0,1]){ const x=side? Wm-f*mid : f*mid, y=E+(RG-E)*f, y2=E+(RG-E)*f2;
        g.fillStyle=KLC_COL.stone; g.fillRect(side? s(x)-s(w)-s(.15) : s(x)+s(.15), R(y2)+s(.35), s(w), R(y)-R(y2)); } }
    // veľký kamenný oblúk nad tromi oknami
    const ac=Y(8.0), ar=2.15; g.strokeStyle=KLC_COL.stone; g.lineWidth=s(.42);
    g.beginPath(); g.arc(s(mid),R(ac),s(ar),Math.PI,0); g.stroke();
    g.strokeStyle=KLC_COL.joint; g.lineWidth=Math.max(1,s(.05));
    for(let k=0;k<=12;k++){ const a=Math.PI+k/12*Math.PI; g.beginPath(); g.moveTo(s(mid)+Math.cos(a)*s(ar-.21),R(ac)+Math.sin(a)*s(ar-.21)); g.lineTo(s(mid)+Math.cos(a)*s(ar+.21),R(ac)+Math.sin(a)*s(ar+.21)); g.stroke(); }
    for(const x of [mid-1.0,mid,mid+1.0]) klcWindow(g,s(x-.3),Y(4.5),.6,3.7,sx,R,true,false);
    g.fillStyle=KLC_COL.stone; g.fillRect(s(mid-1.7),R(Y(4.45)),s(3.4),s(.3));          // parapet
    // vchod: dvojkrídlové dvere v kamennom ráme, strieška nad nimi
    g.fillStyle=KLC_COL.stone; g.fillRect(s(mid-1.55),R(Y(3.3)),s(3.1),R(Y(0))-R(Y(3.3)));
    g.fillStyle='#2d2421'; g.fillRect(s(mid-1.2),R(Y(2.9)),s(2.4),R(Y(0))-R(Y(2.9)));
    g.strokeStyle='#8f8a7e'; g.lineWidth=Math.max(1,s(.04)); for(let k=1;k<6;k++){ g.beginPath(); g.moveTo(s(mid-1.2+k*.4),R(Y(2.9))); g.lineTo(s(mid-1.2+k*.4),R(Y(0))); g.stroke(); }
    g.fillStyle='#8c3b2c'; g.fillRect(s(mid-1.9),R(Y(3.7)),s(3.8),s(.35));
    // sochy na konzolách
    for(const x of [mid-2.55,mid+2.55]){ g.fillStyle=KLC_COL.stone; g.fillRect(s(x-.3),R(Y(3.9)),s(.6),s(.35));
      g.fillStyle='#b9b3a8'; g.beginPath(); g.ellipse(s(x),R(Y(4.6)),s(.27),s(.75),0,0,Math.PI*2); g.fill(); g.beginPath(); g.arc(s(x),R(Y(5.55)),s(.17),0,Math.PI*2); g.fill(); }
    // tehlový kríž v štíte
    g.fillStyle='#a3452e'; const cy=Y(11.8);
    g.fillRect(s(mid-.13),R(cy+1.2),s(.26),s(2.3)); g.fillRect(s(mid-.55),R(cy+.65),s(1.1),s(.24)); g.fillRect(s(mid-.55),R(cy),s(1.1),s(.24));
    // nad strechou priehľadné
    g.globalCompositeOperation='destination-out'; g.fillStyle='#000'; g.beginPath(); g.moveTo(0,R(E)+1); g.lineTo(s(mid),R(RG)); g.lineTo(W,R(E)+1); g.lineTo(W,0); g.lineTo(0,0); g.closePath(); g.fill();
    g.globalCompositeOperation='source-over';
  }, true);
  // strieška nad vchodom (3D)
  { const c=P(NU1+.45,(NV0+NV1)/2), m=new THREE.Mesh(new THREE.BoxGeometry(.9,.18,3.9), new THREE.MeshLambertMaterial({ color:0x8c3b2c }));
    m.position.set(c.x,Y(3.85),c.z); m.rotation.y=Math.atan2(U.x,U.z)+Math.PI/2; m.castShadow=true; scene.add(m); }
  // bočné steny lode nad strechami bočných lodí: dvojice oblúkových okien
  const clere=(g,W,H,sx,R)=>{ klcPlaster(g,W,H); const Lm=W/sx;
    for(let x=3.5; x<Lm-2; x+=3.4) for(const o of [-.45,.45]) klcWindow(g,(x+o-.22)*sx,Y(7.4),.44,1.6,sx,R,true,false); };
  wall(NU0,NV0, NU1-6.1,NV0, AH-.3, E, clere);
  wall(NU1-6.1,NV1, NU0,NV1, AH-.3, E, clere);
  // predná časť lode medzi vežou a prístavbou (pod odkvapom)
  const frontSide=(g,W,H,sx,R)=>{ klcPlaster(g,W,H); klcPlinth(g,W,base,Y(1.1),sx,R); klcWindow(g,W*.5-.3*sx,Y(5.4),.6,2.2,sx,R,true,true); };
  wall(NU1-6.1,NV0, NU1,NV0, base, E, frontSide);
  wall(NU1,NV1, NU1-6.1,NV1, base, E, frontSide);
  gable(NU0,NU1,NV0,NV1,E,RG,true,false,.35);
  // zadný štít lode (nad priečnou časťou)
  wall(NU0,NV0, NU0,NV1, Y(8), RG, (g,W,H,sx,R)=>{ klcPlaster(g,W,H); const mid=W/2;
    g.globalCompositeOperation='destination-out'; g.fillStyle='#000'; g.beginPath(); g.moveTo(0,R(E)+1); g.lineTo(mid,R(RG)); g.lineTo(W,R(E)+1); g.lineTo(W,0); g.lineTo(0,0); g.closePath(); g.fill(); g.globalCompositeOperation='source-over'; }, true);
  // vikiere (malé trojuholníkové okienka na streche)
  for(let u=NU0+3; u<NU1-3; u+=4.2) for(const side of [-1,1]){
    const vm=(NV0+NV1)/2, hv=(NV1-NV0)/2, f=.3, v=vm+side*hv*(1-f), y=E+(RG-E)*f+.05;
    const a=P(u-.5,v), c=P(u+.5,v), t=P(u,v), geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([a.x,y,a.z, c.x,y,c.z, t.x,y+.6,t.z],3)); geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:0x3a3430, side:THREE.DoubleSide }))); }

  // ---------------- bočné lode ----------------
  const aisle=(g,W,H,sx,R)=>{ klcPlaster(g,W,H); klcPlinth(g,W,base,Y(1.1),sx,R); const Lm=W/sx;
    for(let x=2; x<Lm-2.2; x+=3.6) for(let k=0;k<3;k++) klcWindow(g,(x+k*.62)*sx,Y(1.7),.5,1.5,sx,R,false,k===0);
    klcQuoins(g,0,1,Y(1.1),AE,sx,R); klcQuoins(g,W,-1,Y(1.1),AE,sx,R); };
  const plain=(g,W,H,sx,R)=>{ klcPlaster(g,W,H); klcPlinth(g,W,base,Y(1.1),sx,R); };
  // pravá (pri veži) v −7,31…−4,96, ľavá v 3,99…8,12
  wall(NU0,-7.31, 12.5,-7.31, base, AE, aisle);
  wall(12.5,-7.31, 12.5,NV0, base, AH, plain);
  shed(NU0,12.5,-7.31-.35,NV0,AE-.1,AH);
  wall(12.6,8.12, NU0,8.12, base, AE, aisle);
  wall(12.6,NV1, 12.6,8.12, base, AH, plain);
  shed(12.6,NU0,8.12+.35,NV1,AE-.1,AH);
  // priečne štíty na bočnej lodi (ako na pohľadnici)
  for(const [vs,vo] of [[-7.31,-1],[8.12,1]]){ const um=1.2, hw=1.8, ye=AE, yr=AE+2.2;
    wall(um+hw*vo*-1, vs, um+hw*vo, vs, base, yr, (g,W,H,sx,R)=>{ klcPlaster(g,W,H); klcPlinth(g,W,base,Y(1.1),sx,R);
      klcWindow(g,W/2-.4*sx,Y(1.6),.8,1.6,sx,R,false,true);
      g.globalCompositeOperation='destination-out'; g.fillStyle='#000'; g.beginPath(); g.moveTo(0,R(ye)+1); g.lineTo(W/2,R(yr)); g.lineTo(W,R(ye)+1); g.lineTo(W,0); g.lineTo(0,0); g.closePath(); g.fill(); g.globalCompositeOperation='source-over'; }, true);
    const v2=vs+vo*-.01, vin=vs-vo*1.6;
    rQuad([um-hw-.25,vs+vo*.3,ye],[um-hw-.25,vin,yr-.4],[um,vin,yr],[um,vs+vo*.3,yr]);
    rQuad([um+hw+.25,vs+vo*.3,ye],[um,vs+vo*.3,yr],[um,vin,yr],[um+hw+.25,vin,yr-.4]); }

  // ---------------- zadná priečna časť a apsida ----------------
  const TU0=-12.0, TU1=-6.5, TV0=-8.9, TV1=10.3, TE=Y(8.2), TR=Y(11.6);
  const trans=(g,W,H,sx,R)=>{ klcPlaster(g,W,H); klcPlinth(g,W,base,Y(1.1),sx,R); const Lm=W/sx;
    for(let x=1.6; x<Lm-1; x+=2.2) klcWindow(g,(x-.3)*sx,Y(4.6),.6,1.9,sx,R,true,false);
    klcQuoins(g,0,1,Y(1.1),TE,sx,R); klcQuoins(g,W,-1,Y(1.1),TE,sx,R); };
  wall(TU1,TV0, TU0,TV0, base, TE, trans);
  wall(TU0,TV1, TU1,TV1, base, TE, trans);
  wall(TU1,TV1, TU1,NV1+4.13, base, TE, trans);
  wall(TU1,-7.31, TU1,TV0, base, TE, trans);
  wall(TU0,TV0, TU0,-4.2, base, TE, trans);
  wall(TU0,4.8, TU0,TV1, base, TE, trans);
  gable(TU0,TU1,TV0,TV1,TE,TR,false,true,.35);
  // apsida: polvalec so strechou (polkužeľ)
  { const c=P(TU0,.3), r=4.1, h=TE-.8-base, n=14, rot=Math.atan2(U.x,U.z);
    const cv=texCanvas(512,256,g=>{ klcPlaster(g,512,256); const R=y=>256-(y-base)/h*256, sx=512/(Math.PI*r);
      klcPlinth(g,512,base,Y(1.1),sx,R); for(let k=0;k<4;k++) klcWindow(g,(k+.5)*128-.3*sx,Y(4.2),.6,1.9,sx,R,true,false); });
    const geo=new THREE.CylinderGeometry(r,r,h,n,1,true,Math.PI/2,Math.PI); const tex=new THREE.CanvasTexture(cv);
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide })); m.position.set(c.x,base+h/2,c.z); m.rotation.y=rot+Math.PI; m.castShadow=true; m.receiveShadow=true; scene.add(m);
    const cone=new THREE.Mesh(new THREE.ConeGeometry(r+.35,2.6,n,1,true,Math.PI/2,Math.PI), roofMat); cone.position.set(c.x,base+h+1.3,c.z); cone.rotation.y=rot+Math.PI; cone.castShadow=true; scene.add(cone); }

  // ---------------- prístavba vľavo vpredu ----------------
  { const u0=12.6, u1=17.9, v0=3.99, v1=8.8, ye=Y(4.4), yr=Y(6.6);
    const ann=(g,W,H,sx,R)=>{ klcPlaster(g,W,H); klcPlinth(g,W,base,Y(1.1),sx,R); klcQuoins(g,0,1,Y(1.1),ye,sx,R); klcQuoins(g,W,-1,Y(1.1),ye,sx,R); };
    wall(u1,v1, u1,v0, base, ye, (g,W,H,sx,R)=>{ ann(g,W,H,sx,R);       // čelo: veľký kríž na stene
      g.fillStyle='#3a2e28'; g.fillRect(W/2-.08*sx,R(Y(3.6)),.16*sx,R(Y(.8))-R(Y(3.6))); g.fillRect(W/2-.55*sx,R(Y(3.0)),1.1*sx,.14*sx); });
    wall(u0,v1, u1,v1, base, ye, ann);
    gable(u0,u1,v0,v1,ye,yr,true,false,.35); }

  // ---------------- veža ----------------
  { const u0=12.51, u1=17.86, v0=-9.3, v1=-4.97, TT=Y(27), SP=Y(39.5), um=(u0+u1)/2, vm=(v0+v1)/2;
    const face=(belfryH)=>(g,W,H,sx,R)=>{ klcPlaster(g,W,H); klcPlinth(g,W,base,Y(1.2),sx,R);
      klcQuoins(g,0,1,Y(1.2),TT,sx,R); klcQuoins(g,W,-1,Y(1.2),TT,sx,R);
      // rímsa pod strechou
      g.fillStyle=KLC_COL.stone; g.fillRect(0,R(TT),W,R(TT-.5)-R(TT));
      // zvonica: žalúzie v kamennom ráme
      const bw=Math.min(2.2,W/sx-1.6), bx=W/2-bw/2*sx, y0=TT-4.3;
      g.fillStyle=KLC_COL.stone; g.fillRect(bx-.25*sx,R(y0+3.3),(bw+.5)*sx,R(y0-.25)-R(y0+3.3));
      g.fillStyle='#e9e2c6'; g.fillRect(bx-.08*sx,R(y0+3.08),(bw+.16)*sx,R(y0-.08)-R(y0+3.08));
      g.fillStyle='#2e2a28'; g.fillRect(bx,R(y0+3),bw*sx,R(y0)-R(y0+3));
      g.fillStyle='#5a524c'; for(let y=y0+.15;y<y0+3;y+=.22) g.fillRect(bx,R(y),bw*sx,Math.max(1,.07*sx));
      // menšie okná nižšie
      for(const yy of [Y(13.6),Y(9.2)]) klcWindow(g,W/2-.3*sx,yy,.6,1.0,sx,R,false,true);
      if(belfryH) for(const o of [-.55,.55]) klcWindow(g,W/2+(o-.28)*sx,Y(1.9),.56,1.0,sx,R,false,true); };
    wall(u1,v1, u1,v0, base, TT, face(true));      // čelo (k ulici)
    wall(u0,v0, u1,v0, base, TT, face(false));     // bok vonku
    wall(u0,v1, u0,v0, base, TT, face(false));     // zadná
    wall(u1,v1, u0,v1, AH, TT, face(false));       // k lodi (nad strechou)
    // ihla: štvorboký ihlan z medeného plechu (zelený), mierne presahuje
    const ov=.35, c=P(um,vm), pts=[P(u0-ov,v0-ov),P(u1+ov,v0-ov),P(u1+ov,v1+ov),P(u0-ov,v1+ov)], pos=[];
    for(let i=0;i<4;i++){ const a=pts[i], d=pts[(i+1)%4]; pos.push(a.x,TT,a.z, d.x,TT,d.z, c.x,SP,c.z); }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
    const spire=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:KLC_COL.copper, side:THREE.DoubleSide })); spire.castShadow=true; scene.add(spire);
    // guľa a kríž
    const dk=new THREE.MeshLambertMaterial({ color:0x2a2a2a });
    const ball=new THREE.Mesh(new THREE.SphereGeometry(.28,10,8),new THREE.MeshLambertMaterial({ color:0x6a9e8c })); ball.position.set(c.x,SP+.15,c.z); scene.add(ball);
    const cr1=new THREE.Mesh(new THREE.BoxGeometry(.12,2.0,.12),dk); cr1.position.set(c.x,SP+1.3,c.z); scene.add(cr1);
    const cr2=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,1.1),dk); cr2.position.set(c.x,SP+1.75,c.z); cr2.rotation.y=Math.atan2(U.x,U.z); scene.add(cr2);
    // balkónik na boku veže
    const bp=P(um+.9,v0-.45), bal=new THREE.Mesh(new THREE.BoxGeometry(1.6,.15,.9),new THREE.MeshLambertMaterial({ color:0x9a8a84 }));
    bal.position.set(bp.x,Y(17.2),bp.z); bal.rotation.y=Math.atan2(U.x,U.z)+Math.PI/2; bal.castShadow=true; scene.add(bal);
    // zábradlie: madlo a priečky z tenkých hranolov
    const rm=new THREE.MeshLambertMaterial({ color:0x2a2a2a }), rot=bal.rotation.y, ca=Math.cos(rot), sa=Math.sin(rot);
    const bar=(lx,ly,lz,w,h,d)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),rm); m.position.set(bp.x+lx*ca+lz*sa, Y(17.2)+ly, bp.z-lx*sa+lz*ca); m.rotation.y=rot; scene.add(m); };
    bar(0,.95,-.43,1.6,.05,.05); bar(.78,.95,0,.05,.05,.9); bar(-.78,.95,0,.05,.05,.9);
    for(let k=0;k<=8;k++) bar(-.78+k*.195,.5,-.43,.03,.9,.03);
    for(const sx of [-.78,.78]) for(let k=1;k<4;k++) bar(sx,.5,-.43+k*.215,.03,.9,.03);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(roofPos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(roofUv,2)); geo.computeVertexNormals();
  const roofs=new THREE.Mesh(geo,roofMat); roofs.castShadow=true; roofs.receiveShadow=true; scene.add(roofs);
  b.yT=RG; b.yG=Y(3.5);
  WORLD.klacany={ front:P(NU1+4,(NV0+NV1)/2), c:P(3,0) };   // miesto štartu „pred kostolom“ (klacanySpawn)
}
// štart pred kostolom: na najbližšej ceste pred priečelím, ~28 m od neho, smerom ku kostolu
function klacanySpawn(){
  const K=WORLD.klacany; if(!K) return null;
  let best=null;
  for(const s of WORLD.roadGrid.query(K.front.x,K.front.z,[])){ const q=segClosest(K.front.x,K.front.z,s.ax,s.az,s.bx,s.bz); if(!best || q.d<best.d) best={ ...q, s }; }
  if(!best) return null;
  const s=best.s, L=Math.hypot(s.bx-s.ax,s.bz-s.az)||1; let dx=(s.bx-s.ax)/L, dz=(s.bz-s.az)/L;
  // pozdĺž cesty tak, aby bol kostol vpredu (a na boku)
  if((K.c.x-best.x)*dx+(K.c.z-best.z)*dz<0){ dx=-dx; dz=-dz; }
  const back=28, x=best.x-dx*back, z=best.z-dz*back;
  const nr=nearestRoad(x,z), p= nr && nr.d<12? { x:nr.x, z:nr.z } : { x:best.x, z:best.z };
  return { x:p.x, z:p.z, h:Math.atan2(dz,dx) };
}
