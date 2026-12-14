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
  g.fill(); facWinMark(g,x,t+(arch? W*.5 : 0),W,b-t-(arch? W*.5 : 0));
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
  // auto stojí pred kostolom a pozerá od neho (kostol za autom)
  if((K.c.x-best.x)*dx+(K.c.z-best.z)*dz>0){ dx=-dx; dz=-dz; }
  const back=-28, x=best.x-dx*back, z=best.z-dz*back;
  const nr=nearestRoad(x,z), p= nr && nr.d<12? { x:nr.x, z:nr.z } : { x:best.x, z:best.z };
  return { x:p.x, z:p.z, h:Math.atan2(dz,dx) };
}

/* ---------------- ďalšie stavby pri kostole (podľa fotiek): DUO, COOP Jednota, škola, obecný úrad, zastávka ---------------- */
// budova ako kváder v smere priečelia F (vonkajšia normála čela); rozmery z pôdorysu (priemet bodov)
function klcFrame(b, F){
  const fl=Math.hypot(F.x,F.z); F={ x:F.x/fl, z:F.z/fl }; const S={ x:-F.z, z:F.x };
  let f0=1e9,f1=-1e9,s0=1e9,s1=-1e9;
  for(const p of b.pts){ const f=p.x*F.x+p.z*F.z, s=p.x*S.x+p.z*S.z; f0=Math.min(f0,f); f1=Math.max(f1,f); s0=Math.min(s0,s); s1=Math.max(s1,s); }
  const fm=(f0+f1)/2, sm=(s0+s1)/2, c={ x:F.x*fm+S.x*sm, z:F.z*fm+S.z*sm };
  let g0=1e9; for(const p of b.pts) g0=Math.min(g0,groundH(p.x,p.z));
  // P(f,s): f dopredu od stredu, s doprava pri pohľade na čelo zvonka = −S
  return { F, S, c, d:(f1-f0)/2, w:(s1-s0)/2, g0, P:(f,s)=>({ x:c.x+F.x*f-S.x*s, z:c.z+F.z*f-S.z*s }) };
}
// 4 steny kvádra: painters = { front, back, left, right } (g,W,H,sx,R,L) – ľavá/pravá pri pohľade na čelo
function klcBoxWalls(K, y0, y1, pt, PX){
  const { d, w, P }=K;
  klcWall(P(d,w), P(d,-w), y0, y1, PX||30, pt.front||pt.side);    // čelo: zľava (s=−w) doprava (s=+w)
  klcWall(P(-d,-w), P(-d,w), y0, y1, PX||30, pt.back||pt.side);
  klcWall(P(d,-w), P(-d,-w), y0, y1, PX||30, pt.left||pt.side);
  klcWall(P(-d,w), P(d,w), y0, y1, PX||30, pt.right||pt.side);
}
function klcFlatTop(K, y, color, ov){ ov=ov||0; const { d, w, P }=K;
  return flatRoof([P(d+ov,-w-ov),P(d+ov,w+ov),P(-d-ov,w+ov),P(-d-ov,-w-ov)], y, color); }
function klcBox3(K, f, s, y, bf, bs, h, mat){   // 3D kváder v osiach budovy (stred f,s; spodok y; hĺbka bf, šírka bs)
  const p=K.P(f,s), m=new THREE.Mesh(new THREE.BoxGeometry(bs,h,bf), mat); m.position.set(p.x,y+h/2,p.z);
  m.rotation.y=Math.atan2(K.F.x,K.F.z); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; }
// plátno s nápisom na tabuľu (mesh = rovina pred stenou)
function klcSign(K, f, s, y, wdt, hgt, draw, PX){
  PX=PX||80; const W=Math.round(wdt*PX), H=Math.round(hgt*PX), cv=texCanvas(W,H,g=>draw(g,W,H));
  const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const m=new THREE.Mesh(new THREE.PlaneGeometry(wdt,hgt), new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide, transparent:true, alphaTest:.1 }));
  const p=K.P(f,s); m.position.set(p.x,y+hgt/2,p.z); m.rotation.y=Math.atan2(K.F.x,K.F.z); scene.add(m); return m; }
function klcPaint(col){ return (g,W,H)=>{ g.fillStyle=col; g.fillRect(0,0,W,H);
  for(let i=0;i<W*H/40;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.03)':'rgba(255,255,255,.05)'; g.fillRect(Math.random()*W,Math.random()*H,2,2); } }; }
function klcGlass(g,x,y,w,h,frame,cols,rows){
  const gr=g.createLinearGradient(x,y,x+w,y+h); gr.addColorStop(0,'#5d7383'); gr.addColorStop(.45,'#9fb4c2'); gr.addColorStop(1,'#3f4d58');
  g.fillStyle=gr; g.fillRect(x,y,w,h); facWinMark(g,x,y,w,h); g.fillStyle=frame; const f=Math.max(2,Math.min(w,h)*.04);
  for(let k=0;k<=cols;k++) g.fillRect(Math.min(x+w-f,x+k*w/cols-f/2),y,f,h);
  for(let k=0;k<=rows;k++) g.fillRect(x,Math.min(y+h-f,y+k*h/rows-f/2),w,f);
}
// erb Hronských Kľačian: zelený štít, hore dve strieborné vlnité brvná (Hron), pod nimi zlatý list rozdelený úzkou zelenou
// stopkou s háčikom (ľavá časť úzka kosáková, pravá široká oblá so zárezom hore vľavo); w = šírka štítu, výška 1,2·w
function klcErb(g, x, y, w){
  const h=w*1.2, X=u=>x+u*w, Y=v=>y+v*h;
  const shield=()=>{ g.beginPath(); g.moveTo(X(0),Y(0)); g.lineTo(X(1),Y(0)); g.lineTo(X(1),Y(.55)); g.bezierCurveTo(X(1),Y(.85),X(.7),Y(.93),X(.5),Y(1)); g.bezierCurveTo(X(.3),Y(.93),X(0),Y(.85),X(0),Y(.55)); g.closePath(); };
  g.save(); shield(); g.fillStyle='#2f9a3e'; g.fill(); g.clip();
  // dve vlnité brvná
  for(const v0 of [.07,.19]){ g.beginPath(); const th=.06;
    g.moveTo(X(-.05),Y(v0+.03)); for(let k=0;k<=20;k++){ const u=-.05+k*1.1/20; g.lineTo(X(u),Y(v0+.03*Math.sin(u*Math.PI*2.4))); }
    for(let k=20;k>=0;k--){ const u=-.05+k*1.1/20; g.lineTo(X(u),Y(v0+th+.03*Math.sin(u*Math.PI*2.4))); } g.closePath();
    g.fillStyle='#ffffff'; g.fill(); g.strokeStyle='#1d5a26'; g.lineWidth=Math.max(1,w*.012); g.stroke(); }
  // zlatý list: ľavá úzka časť a pravá široká, medzi nimi zelená stopka s háčikom
  g.fillStyle='#f2e600'; g.strokeStyle='#1d5a26'; g.lineWidth=Math.max(1,w*.012);
  g.beginPath(); g.moveTo(X(.27),Y(.33)); g.bezierCurveTo(X(.1),Y(.5),X(.12),Y(.8),X(.36),Y(.95)); g.lineTo(X(.34),Y(.5)); g.bezierCurveTo(X(.34),Y(.43),X(.31),Y(.37),X(.27),Y(.33)); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(X(.41),Y(.4)); g.lineTo(X(.45),Y(.39)); g.lineTo(X(.45),Y(.47)); g.lineTo(X(.51),Y(.47)); g.lineTo(X(.51),Y(.37));
  g.bezierCurveTo(X(.76),Y(.29),X(.93),Y(.4),X(.88),Y(.6)); g.bezierCurveTo(X(.82),Y(.8),X(.6),Y(.9),X(.42),Y(.96)); g.closePath(); g.fill(); g.stroke();
  g.restore(); shield(); g.strokeStyle='#1d3a22'; g.lineWidth=Math.max(1,w*.02); g.stroke();
}
function klcFind(id){ return WORLD.buildings.find(q=>q.id===id); }

// DUO Podsedník – potraviny: biela prízemná budova so zelenými rohmi, zelený vstupný blok s veľkou tabuľou, výklady s fóliou
function buildKlcDuo(b){
  const K=klcFrame(b,{x:-.5,z:-.87}), Y=h=>K.g0+h, H=4.4, Wm=2*K.w, ent=5.6;
  const side=(g,W,H2,sx,R,L)=>{ klcPaint('#f1f1ee')(g,W,H2);
    g.fillStyle='#4a2f26'; g.fillRect(0,R(Y(.45)),W,R(Y(-.6))-R(Y(.45)));                         // hnedý sokel
    g.fillStyle='#2e8b3e'; g.fillRect(0,0,.5*sx,H2); g.fillRect(W-.5*sx,0,.5*sx,H2); };              // zelené rohy
  klcBoxWalls(K, Y(-.6), Y(H), { side, front:(g,W,H2,sx,R)=>{ side(g,W,H2,sx,R);
    const s=x=>x*sx, mid=Wm/2;
    for(const [a,bw,txt] of [[mid-ent/2-8.2,7.4,false],[mid+ent/2+.8,6.4,true]]){
      klcGlass(g,s(a),R(Y(2.9)),s(bw),R(Y(1.15))-R(Y(2.9)),'#e8e8e4',4,2);
      g.fillStyle='rgba(150,200,60,.85)'; g.beginPath(); g.moveTo(s(a),R(Y(1.15))); g.lineTo(s(a+bw),R(Y(1.15))); g.lineTo(s(a+bw),R(Y(2.1))); g.quadraticCurveTo(s(a+bw/2),R(Y(1.4)),s(a),R(Y(2.0))); g.fill();
      if(txt){ g.fillStyle='#2e8b3e'; g.fillRect(s(a+bw*.45),R(Y(1.95)),s(bw*.5),s(.5)); g.fillStyle='#fff'; g.font=`800 ${s(.36)}px Arial`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('POTRAVINY',s(a+bw*.7),R(Y(1.7))); } }
    // vchod: presklené dvere pod strieškou
    klcGlass(g,s(mid-ent/2+.3),R(Y(2.75)),s(ent-.6),R(Y(0))-R(Y(2.75)),'#f4f4f2',4,2); } }, 34);
  klcFlatTop(K, Y(H), 0x8a8c8e, .05);
  const green=new THREE.MeshLambertMaterial({ color:0x2e8b3e });
  // zelený vstupný blok nad strechou a pred čelom
  klcBox3(K, K.d-.2, 0, Y(3.0), 1.2, ent, 4.2, green);
  klcBox3(K, K.d-2.5, 0, Y(H-.1), 4.0, ent, 2.8, green);
  // strieška nad vchodom (zelená)
  klcBox3(K, K.d+.55, 0, Y(2.85), 1.3, ent+1.2, .18, green);
  // tabuľa DUO
  klcSign(K, K.d+.43, 0, Y(4.1), ent-.8, 2.3, (g,W,H2)=>{
    const gr=g.createLinearGradient(0,0,W,0); gr.addColorStop(0,'#f6f37a'); gr.addColorStop(.5,'#eaf06a'); gr.addColorStop(1,'#d7e85a');
    g.fillStyle='#ffffff'; g.fillRect(0,0,W,H2); g.fillStyle=gr; g.fillRect(6,6,W-12,H2-12);
    g.strokeStyle='#2e8b3e'; g.lineWidth=H2*.05; g.beginPath(); g.ellipse(W/2,H2*.36,W*.16,H2*.2,0,0,Math.PI*2); g.stroke();
    g.fillStyle='#24713a'; g.textAlign='center'; g.textBaseline='middle';
    g.font=`900 ${H2*.26}px Georgia, serif`; g.fillText('DUO',W/2,H2*.37);
    g.font=`700 ${H2*.07}px Arial`; g.fillText('PODSEDNÍK s.r.o.',W/2,H2*.6);
    g.font=`800 ${H2*.12}px Arial`; g.fillText('POTRAVINY - ROZLIČNÝ TOVAR',W/2,H2*.82); });
}

// COOP Jednota – potraviny: dlhá prízemná budova s nízkou valbovou plechovou strechou, okná v rade, vstup so štítkom z dreva
function buildKlcCoop(b){
  const K=klcFrame(b,{x:.88,z:.48}), Y=h=>K.g0+h, H=3.6, Wm=2*K.w;
  const wall=(g,W,H2,sx,R,L)=>{ klcPaint('#ece9e1')(g,W,H2); g.fillStyle='#c9c4ba'; g.fillRect(0,R(Y(.35)),W,R(Y(-.6))-R(Y(.35)));
    g.fillStyle='#d9d6cf'; g.fillRect(0,R(Y(H)),W,R(Y(H-.35))-R(Y(H)));
    const n=Math.max(1,Math.floor((W/sx-1)/2.4)), st=(W/sx)/n;
    for(let k=0;k<n;k++){ const x=(k+.5)*st-.65; klcGlass(g,x*sx,R(Y(2.75)),1.3*sx,R(Y(.95))-R(Y(2.75)),'#f6f6f3',1,2); } };
  klcBoxWalls(K, Y(-.6), Y(H), { side:wall, front:(g,W,H2,sx,R)=>{ klcPaint('#ece9e1')(g,W,H2); const s=x=>x*sx, mid=Wm/2;
    g.fillStyle='#c9c4ba'; g.fillRect(0,R(Y(.35)),W,R(Y(-.6))-R(Y(.35))); g.fillStyle='#d9d6cf'; g.fillRect(0,R(Y(H)),W,R(Y(H-.35))-R(Y(H)));
    for(let x=1.2; x<Wm-1.4; x+=2.35){ if(Math.abs(x+.6-mid)<3.2) continue;
      klcGlass(g,s(x),R(Y(2.75)),s(1.3),R(Y(.95))-R(Y(2.75)),'#f6f6f3',1,2);
      if(((x/2.35)|0)%3===1){ g.fillStyle='#fff'; g.fillRect(s(x+.4),R(Y(2.55)),s(.5),s(.25)); g.fillStyle='#e2001a'; g.font=`800 ${s(.18)}px Arial`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('coop',s(x+.65),R(Y(2.43))); } }
    g.fillStyle='#4a4f55'; g.fillRect(s(mid-1),R(Y(2.3)),s(2),R(Y(0))-R(Y(2.3))); klcGlass(g,s(mid-.95),R(Y(2.25)),s(1.9),R(Y(0))-R(Y(2.25)),'#e9e9e6',2,1); } }, 30);
  // nízka valbová strecha z plechu
  { const { d, w, P }=K, ov=.5, rh=1.1, y0=Y(H), pos=[], A=[P(d+ov,-w-ov),P(d+ov,w+ov),P(-d-ov,w+ov),P(-d-ov,-w-ov)], r1=P(0,-w+d), r2=P(0,w-d);
    const t=(a,b2,c,ya,yb,yc)=>pos.push(a.x,ya,a.z,b2.x,yb,b2.z,c.x,yc,c.z);
    t(A[0],A[1],r2,y0,y0,y0+rh); t(A[0],r2,r1,y0,y0+rh,y0+rh); t(A[2],A[3],r1,y0,y0,y0+rh); t(A[2],r1,r2,y0,y0+rh,y0+rh); t(A[1],A[2],r2,y0,y0,y0+rh); t(A[3],A[0],r1,y0,y0,y0+rh);
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:0x5f6469, side:THREE.DoubleSide })); m.castShadow=true; m.receiveShadow=true; scene.add(m); }
  // vstup: prístrešok so sedlovou strieškou a dreveným štítom
  { const { d }=K, wd=new THREE.MeshLambertMaterial({ color:0x7a4a2a }), wh=new THREE.MeshLambertMaterial({ color:0xeeeeea });
    klcBox3(K, d+1.2, -1.35, Y(0), .25, .25, 2.9, wh); klcBox3(K, d+1.2, 1.35, Y(0), .25, .25, 2.9, wh);
    const ya=Y(2.9), yb=Y(4.0), p=(f,s)=>K.P(f,s), pos=[];
    for(const [f0,f1] of [[d-.2,d+1.6]]){ const L0=p(f0,-1.7), L1=p(f1,-1.7), R0=p(f0,1.7), R1=p(f1,1.7), T0=p(f0,0), T1=p(f1,0);
      pos.push(L0.x,ya,L0.z, L1.x,ya,L1.z, T1.x,yb,T1.z, L0.x,ya,L0.z, T1.x,yb,T1.z, T0.x,yb,T0.z,
               R1.x,ya,R1.z, R0.x,ya,R0.z, T0.x,yb,T0.z, R1.x,ya,R1.z, T0.x,yb,T0.z, T1.x,yb,T1.z); }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
    const rf=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:0x4e5358, side:THREE.DoubleSide })); rf.castShadow=true; scene.add(rf);
    const a=p(d+1.62,-1.6), c=p(d+1.62,1.6), tri=new THREE.BufferGeometry();
    tri.setAttribute('position',new THREE.Float32BufferAttribute([a.x,ya,a.z, c.x,ya,c.z, (a.x+c.x)/2,yb-.05,(a.z+c.z)/2],3)); tri.computeVertexNormals();
    scene.add(new THREE.Mesh(tri,new THREE.MeshLambertMaterial({ color:0x7a4a2a, side:THREE.DoubleSide })));
    klcBox3(K, d+1.6, 0, Y(2.75), .2, 3.4, .18, wd); }
  // tabuľa coop POTRAVINY
  klcSign(K, K.d+.08, -4.6, Y(2.95), 4.2, .62, (g,W,H2)=>{ g.fillStyle='#e2001a'; g.fillRect(0,0,W,H2); g.fillStyle='#fff'; g.fillRect(4,4,H2*1.6,H2-8);
    g.fillStyle='#e2001a'; g.font=`800 ${H2*.45}px Arial`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('coop',4+H2*.8,H2/2);
    g.fillStyle='#fff'; g.font=`800 ${H2*.5}px Arial`; g.fillText('POTRAVINY',H2*1.6+(W-H2*1.6)/2,H2/2); });
}

// základná škola: trojpodlažná, biela s ružovými piliermi medzi oknami, tmavá plechová mansarda, vpredu prístrešok na stĺpoch
function buildKlcSchool(b){
  const K=klcFrame(b,{x:.52,z:-.85}), Y=h=>K.g0+h, FH=3.3, H=3*FH+.6;
  const facade=(g,W,H2,sx,R,L)=>{ klcPaint('#f2f1ee')(g,W,H2); const Lm=W/sx, n=Math.max(2,Math.round((Lm-1.6)/3.05)), st=(Lm-1.6)/n;
    g.fillStyle='#d9d7d2'; g.fillRect(0,R(Y(.4)),W,R(Y(-.6))-R(Y(.4)));
    for(let k=0;k<=n;k++){ g.fillStyle='#ef9fbf'; g.fillRect((.8+k*st-.35)*sx, R(Y(3*FH-.3)), .7*sx, R(Y(.4))-R(Y(3*FH-.3))); }   // ružové piliere
    for(let f=0;f<3;f++) for(let k=0;k<n;k++){ const x=.8+k*st+.4, ww=st-.8, y0=Y(f*FH+.95), y1=Y(f*FH+2.75);
      g.fillStyle='#e8e8e8'; g.fillRect(x*sx-2,R(y1)-2,ww*sx+4,R(y0)-R(y1)+4);
      g.fillStyle='#5f646a'; g.fillRect(x*sx,R(y1),ww*sx,R(y0)-R(y1)); facWinMark(g,x*sx,R(y1),ww*sx,R(y0)-R(y1));   // žalúzie (v noci presvitajú)
      g.fillStyle='#7c8288'; for(let y=y1-.12;y>y0;y-=.16) g.fillRect(x*sx,R(y),ww*sx,Math.max(1,.04*sx)); } };
  klcBoxWalls(K, Y(-.6), Y(H), { side:facade, front:(g,W,H2,sx,R,L)=>{ facade(g,W,H2,sx,R,L); g.fillStyle='#34495e'; g.fillRect(W/2-.8*sx,R(Y(2.4)),1.6*sx,R(Y(0))-R(Y(2.4))); } }, 26);
  // mansarda z tmavého plechu
  { const { d, w, P }=K, ov=.35, y0=Y(H), y1=Y(H+1.4), inn=1.1;
    const outer=[P(d+ov,-w-ov),P(d+ov,w+ov),P(-d-ov,w+ov),P(-d-ov,-w-ov)], inner=[P(d-inn,-w+inn),P(d-inn,w-inn),P(-d+inn,w-inn),P(-d+inn,-w+inn)];
    slopedRim(outer,inner,y0,y1,0x3c4246); flatRoof(inner,y1,0x4a5055); klcFlatTop(K,Y(H)-.02,0xdcdcdc,.3); }
  // prístrešok pred vchodom na stĺpoch
  { const gray=new THREE.MeshLambertMaterial({ color:0xc4c6c8 }), wh=new THREE.MeshLambertMaterial({ color:0xf0f0ee }), d=K.d, ext=4.2, wd=Math.min(2*K.w-2,16);
    klcBox3(K, d+ext/2, 0, Y(3.05), ext, wd, .45, wh);
    for(let k=0;k<5;k++) klcBox3(K, d+ext-.4, -wd/2+.4+k*(wd-.8)/4, Y(0), .5, .5, 3.05, gray); }
}

// obecný úrad: dvojpodlažný sivý, prízemie s presklením, poschodie s bielymi piliermi; na konci pri ceste vyšší biely blok,
// na jeho čele k ceste nápis OBECNÝ ÚRAD HRONSKÉ KĽAČANY s erbom SR a obce; vchod so strieškou zarovno s prechodom pre chodcov medzi
// školou a úradom (podľa používateľa; prechod z OSM 3453864591 je 10,7 m od stredu úradu smerom ku škole), zástavy pri ňom
// prechod pre chodcov medzi školou a úradom (OSM 3453864591, zebra) – dáta okolia priechody nemajú; vchod úradu je zarovno s ním
const KLC_XINGS=[[48.2407521,18.5693678]], KLC_URAD_DOOR_S=-10.7;   // s = vzdialenosť pozdĺž čela úradu od stredu (− = k ľavému koncu, ku škole)
function klcAddCrossings(){ for(const [la,lo] of KLC_XINGS){ const p=project(la,lo); WORLD.crossings.push({ x:p.x, z:p.z }); } }
function buildKlcUrad(b){
  const K=klcFrame(b,{x:-.53,z:.85}), Y=h=>K.g0+h, H=8.6, Wm=2*K.w, WB=8, gray='#a6abaf';   // biely blok vpravo (s = +w) s nápisom na čele
  const upper=(g,sx,R,x0,x1)=>{ for(let x=x0; x<x1-1; x+=1.45){ g.fillStyle='#f4f4f2'; g.fillRect(x*sx,R(Y(7.6)),.35*sx,R(Y(4.6))-R(Y(7.6)));
      klcGlass(g,(x+.35)*sx,R(Y(7.4)),1.1*sx,R(Y(4.8))-R(Y(7.4)),'#f4f4f2',1,2); } };
  const bands=(g,sx,R,x0,x1)=>{ g.fillStyle='#bfc3c6'; g.fillRect(x0*sx,R(Y(4.3)),(x1-x0)*sx,R(Y(3.8))-R(Y(4.3))); g.fillRect(x0*sx,R(Y(H)),(x1-x0)*sx,R(Y(H-.5))-R(Y(H))); };
  const white=(g,sx,R,x0,x1,H2)=>{ g.fillStyle='#f3f3f1'; g.fillRect(x0*sx,0,(x1-x0)*sx,H2); g.fillStyle='#d8d8d6'; g.fillRect(x0*sx,R(Y(.4)),(x1-x0)*sx,R(Y(-.6))-R(Y(.4))); };
  const front=(g,W,H2,sx,R)=>{ klcPaint(gray)(g,W,H2); const s=x=>x*sx;
    const xb=Wm-WB; white(g,sx,R,xb,Wm,H2); for(let f=0;f<2;f++) klcGlass(g,s(xb+WB/2-.5),R(Y(3.0+f*3.6)),s(1),R(Y(1.6+f*3.6))-R(Y(3.0+f*3.6)),'#eeeeec',1,1);
    bands(g,sx,R,0,xb); upper(g,sx,R,1,xb);
    const xe=K.w+KLC_URAD_DOOR_S;                                                                           // vchod oproti prechodu pre chodcov (podľa používateľa)
    g.fillStyle='#4b5157'; g.fillRect(s(xe-.9),R(Y(2.6)),s(1.8),R(Y(0))-R(Y(2.6))); klcGlass(g,s(xe-.8),R(Y(2.5)),s(1.6),R(Y(0))-R(Y(2.5)),'#e8e8e6',2,1);
    for(let x=xb-11; x<xb-1.5; x+=2.3) klcGlass(g,s(x),R(Y(2.8)),s(1.3),R(Y(1))-R(Y(2.8)),'#eeeeec',1,2);
    for(const [x0,x1] of [[1,xe-1.3],[xe+1.3,xb-13]]) if(x1-x0>1)                                         // presklené prízemie po oboch stranách vchodu
      klcGlass(g,s(x0),R(Y(3.6)),s(x1-x0),R(Y(.4))-R(Y(3.6)),'#eeeeec',Math.max(1,Math.round((x1-x0)/1.6)),3); };
  const back=(g,W,H2,sx,R)=>{ klcPaint(gray)(g,W,H2); white(g,sx,R,0,WB,H2); bands(g,sx,R,WB,Wm); upper(g,sx,R,WB+1,Wm);
    for(let x=WB+1.5; x<Wm-1.5; x+=2.6) klcGlass(g,x*sx,R(Y(2.8)),1.3*sx,R(Y(1))-R(Y(2.8)),'#eeeeec',1,2); };
  const endRoad=(g,W,H2,sx,R)=>{ klcPaint('#f3f3f1')(g,W,H2); const s=x=>x*sx, Lm=W/sx;
    g.fillStyle='#d8d8d6'; g.fillRect(0,R(Y(.4)),W,R(Y(-.6))-R(Y(.4)));
    const ex=s(Lm*.5-4.4), ey=R(Y(5.3)), eh=s(1.0);
    g.fillStyle='#ee1c25'; g.beginPath(); g.moveTo(ex,ey); g.lineTo(ex+eh*.8,ey); g.lineTo(ex+eh*.8,ey+eh*.6); g.quadraticCurveTo(ex+eh*.4,ey+eh*1.05,ex,ey+eh*.6); g.closePath(); g.fill();
    g.fillStyle='#fff'; g.fillRect(ex+eh*.36,ey+eh*.1,eh*.08,eh*.55); g.fillRect(ex+eh*.22,ey+eh*.22,eh*.36,eh*.07); g.fillRect(ex+eh*.26,ey+eh*.36,eh*.28,eh*.07);
    g.fillStyle='#0b4ea2'; g.beginPath(); g.arc(ex+eh*.4,ey+eh*.85,eh*.22,Math.PI,0); g.fill();
    g.fillStyle='#4a5058'; g.textAlign='left'; g.textBaseline='middle'; g.font=`700 ${s(.36)}px Arial`;
    g.fillText('OBECNÝ ÚRAD',ex+eh*1.1,R(Y(5.0))); g.fillText('HRONSKÉ KĽAČANY',ex+eh*1.1,R(Y(4.5)));
    klcErb(g, ex+eh*1.1+s(4.4), ey, eh*.82);
    for(const x of [Lm-2.4,Lm-1.3]) klcGlass(g,s(x),R(Y(2.4)),s(.8),R(Y(1.4))-R(Y(2.4)),'#eeeeec',1,1); };
  klcBoxWalls(K, Y(-.6), Y(H), { front, back, right:endRoad, left:(g,W,H2,sx,R)=>{ klcPaint(gray)(g,W,H2); } }, 30);
  klcFlatTop(K, Y(H), 0x8d9295, .1);
  klcBox3(K, 0, K.w-WB/2, Y(H), 2*K.d+.2, WB+.1, .9, new THREE.MeshLambertMaterial({ color:0xf3f3f1 }));   // biely blok o kúsok vyšší
  // vstupná strieška a stožiare so zástavami (EÚ, SR)
  const wh=new THREE.MeshLambertMaterial({ color:0xeeeeec });
  klcBox3(K, K.d+1.3, KLC_URAD_DOOR_S, Y(2.9), 2.6, 3.4, .35, wh);   // strieška nad vchodom
  for(const [s,cols] of [[KLC_URAD_DOOR_S-2.9,['#0b3d91']],[KLC_URAD_DOOR_S-4.2,['#ffffff','#0b4ea2','#ee1c25']]]){
    klcBox3(K, K.d+3.5, s, Y(0), .08, .08, 7.5, new THREE.MeshLambertMaterial({ color:0xd0d0d0 }));
    const fl=klcSign(K, K.d+3.5, s+.62, Y(5.6), 1.2, 1.5, (g,W,H2)=>{ if(cols.length===1){ g.fillStyle=cols[0]; g.fillRect(0,0,W,H2); g.fillStyle='#ffd700';
        for(let k=0;k<12;k++){ const a=k/12*Math.PI*2; g.beginPath(); g.arc(W/2+Math.cos(a)*W*.28,H2/2+Math.sin(a)*W*.28,W*.035,0,Math.PI*2); g.fill(); } }
      else cols.forEach((c,i)=>{ g.fillStyle=c; g.fillRect(0,i*H2/3,W,H2/3); }); }, 60);
  }
}

// textúra vlnitého plechu (zvislé vlny, šmuhy hrdze a špiny) – spoločná pre všetky plechové búdy
let PLECH_TEX=null;
function plechTexture(){
  if(PLECH_TEX) return PLECH_TEX;
  const cv=texCanvas(256,256,g=>{
    for(let x=0;x<256;x++){ const t=(x%16)/16, v=Math.round(150+55*Math.sin(t*Math.PI*2)); g.fillStyle=`rgb(${v},${v+3},${v+6})`; g.fillRect(x,0,1,256); }
    for(let i=0;i<60;i++){ g.fillStyle=Math.random()<.5? 'rgba(120,80,50,.10)' : 'rgba(40,40,40,.08)'; g.fillRect(Math.random()*256,Math.random()*256,2+Math.random()*10,6+Math.random()*50); }
    const gr=g.createLinearGradient(0,180,0,256); gr.addColorStop(0,'rgba(90,70,50,0)'); gr.addColorStop(1,'rgba(90,70,50,.35)'); g.fillStyle=gr; g.fillRect(0,180,256,76); });
  PLECH_TEX=new THREE.CanvasTexture(cv); PLECH_TEX.wrapS=PLECH_TEX.wrapT=THREE.RepeatWrapping;
  return PLECH_TEX;
}
// plechová búda z vlnitého plechu (čakáreň na zastávke, kôlňa, garáž…): stred x,z, natočenie rot (ako rotation.y; čelo = lokálne +z),
// šírka w (lokálne x), hĺbka d (lokálne z), výška h
// opt: { open:true (čelo otvorené – čakáreň, s rámom a lavičkami v rohoch), door:true (tmavý otvor v čele), roof:farba, tint:farba plechu,
//        sign:'text' (žltá tabuľa na hrane strechy, napr. meno obce), erb:true (erby obce na koncoch tabule – klcErb) }
function plechBuda(x, z, rot, w, d, h, opt){
  opt=opt||{};
  const g0=Math.min(groundH(x,z), groundH(x+w/2,z+d/2), groundH(x-w/2,z-d/2)), grp=new THREE.Group();
  grp.position.set(x,g0,z); grp.rotation.y=rot;
  const tex=plechTexture(), mat=new THREE.MeshLambertMaterial({ map:tex, color:opt.tint||0xd6dadd, side:THREE.DoubleSide });
  const wall=(len,cx,cz,ry,hh,y0)=>{ hh=hh||h+.3; y0=y0===undefined? -.3 : y0; const geo=new THREE.PlaneGeometry(len,hh), uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*len/1.2,uv.getY(i)*hh/1.2);   // vlny po ~7,5 cm
    const m=new THREE.Mesh(geo,mat); m.position.set(cx,y0+hh/2,cz); m.rotation.y=ry; m.castShadow=true; m.receiveShadow=true; grp.add(m); return m; };
  const dark=new THREE.MeshLambertMaterial({ color:0x4a4038 }), bx=(a,b2,c,px,py,pz,m)=>{ const o=new THREE.Mesh(new THREE.BoxGeometry(a,b2,c),m||dark); o.position.set(px,py,pz); o.castShadow=true; grp.add(o); return o; };
  wall(w,0,-d/2,Math.PI);
  if(opt.open){   // čakáreň: bočné steny len po spodok, vpredu rám, v rohoch drevené lavičky
    const gR=wall(d,w/2,0,Math.PI/2,h-.35,.05), gL=wall(d,-w/2,0,-Math.PI/2,h-.35,.05);
    if(opt.graffiti) (opt.graffiti==='left'? gL : gR).material=plechGraffiti(d,h-.35);
    for(const sx of [-1,1]){ bx(.1,h,.1,sx*(w/2-.05),h/2,d/2-.05); bx(.1,h,.1,sx*(w/2-.05),h/2,-d/2+.05);
      bx(w*.32,.05,.38,sx*(w/2-w*.18),.48,-d/2+.25,new THREE.MeshLambertMaterial({ color:0x6b5139 }));
      bx(.05,.45,.05,sx*(w/2-w*.3),.24,-d/2+.3); }
    bx(w,.12,.1,0,h-.06,d/2-.05);
  }else{ wall(w,0,d/2,0); wall(d,w/2,0,Math.PI/2); wall(d,-w/2,0,-Math.PI/2); }
  // strecha z vlnitého plechu, mierne spádovaná dozadu, s bielou hranou
  { const rg=new THREE.PlaneGeometry(w+.35,d+.45), uv=rg.attributes.uv; for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*(w+.35)/1.2,uv.getY(i)*(d+.45)/1.2);
    const rm=new THREE.Mesh(rg,new THREE.MeshLambertMaterial({ map:tex, color:opt.roof||0x6c7176, side:THREE.DoubleSide })); rm.rotation.x=-Math.PI/2+.08; rm.position.set(0,h+.06,0); rm.castShadow=true; grp.add(rm);
    bx(w+.4,.06,.05,0,h+.1+(d+.45)/2*.08,d/2+.22,new THREE.MeshLambertMaterial({ color:0xe8e8e8 })); }
  if(opt.door){ const dm=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1,w*.4),Math.min(2,h-.2)), new THREE.MeshLambertMaterial({ color:0x2a2c2e }));
    dm.position.set(w*.22,Math.min(2,h-.2)/2,d/2+.01); grp.add(dm); }
  if(opt.sign){ const sw=Math.min(w-.3,Math.max(1.6,opt.sign.length*.19)), cw=Math.round(sw*120), ch=48;
    const cv=texCanvas(cw,ch,g=>{ g.fillStyle='#f2e21c'; g.fillRect(0,0,cw,ch); g.strokeStyle='#3a3a3a'; g.lineWidth=3; g.strokeRect(1.5,1.5,cw-3,ch-3);
      if(opt.erb) for(const ex of [8,cw-8-ch*.62]) klcErb(g,ex,ch*.12,ch*.62);
      const room=cw-(opt.erb? 2*(ch*.62+16) : 16); let fs=ch*.52; g.font=`800 ${fs}px Arial`;
      while(g.measureText(opt.sign.toUpperCase()).width>room && fs>10){ fs-=1; g.font=`800 ${fs}px Arial`; }
      g.fillStyle='#2a2a2a'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(opt.sign.toUpperCase(),cw/2,ch*.54); });
    const sm=new THREE.Mesh(new THREE.PlaneGeometry(sw,.4), new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv) }));
    sm.position.set(-(w-sw)/2+.15,h-.2,d/2+.04); grp.add(sm); }
  scene.add(grp);
  // kolízia (pri otvorenej čakárni len zadná a bočné steny)
  const c=Math.cos(rot), sn=Math.sin(rot), P=(u,v)=>({ x:x+u*c+v*sn, z:z-u*sn+v*c });
  const add=(pts,id)=>{ const pb={ pts, cx:x, cz:z, area:w*d, levels:0, type:'shed', noRender:true, id, rad:Math.hypot(w,d)/2+2 }; if(polyArea(pb.pts)<0) pb.pts.reverse(); WORLD.buildings.push(pb); WORLD.bldGrid.add(x,z,pb); };
  const key='plech'+Math.round(x)+'_'+Math.round(z);
  if(opt.open){ add([P(-w/2,-d/2),P(w/2,-d/2),P(w/2,-d/2+.15),P(-w/2,-d/2+.15)],key+'b'); add([P(-w/2,-d/2),P(-w/2+.15,-d/2),P(-w/2+.15,d/2),P(-w/2,d/2)],key+'l'); add([P(w/2-.15,-d/2),P(w/2,-d/2),P(w/2,d/2),P(w/2-.15,d/2)],key+'r'); }
  else add([P(-w/2,-d/2),P(w/2,-d/2),P(w/2,d/2),P(-w/2,d/2)],key);
  return grp;
}
// dva kontajnery na odpad (sivé, zelené veko) vedľa seba, rot = natočenie (čelo k ceste)
function kontajnery(x, z, rot){
  const grey=new THREE.MeshLambertMaterial({ color:0xa8adb0 }), lid=new THREE.MeshLambertMaterial({ color:0x3f8f45 }), wh=new THREE.MeshLambertMaterial({ color:0x2a2a2a });
  const c=Math.cos(rot), sn=Math.sin(rot);
  for(const o of [-.7,.7]){ const px=x+o*c, pz=z-o*sn, g=groundH(px,pz), grp=new THREE.Group(); grp.position.set(px,g,pz); grp.rotation.y=rot;
    const body=new THREE.Mesh(new THREE.BoxGeometry(1.25,1.05,1.0),grey); body.position.y=.72; body.castShadow=true; grp.add(body);
    const top=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,1.27,12,1,false,0,Math.PI),lid); top.rotation.z=Math.PI/2; top.position.y=1.25; grp.add(top);
    for(const [wx,wz] of [[-.5,-.4],[.5,-.4],[-.5,.4],[.5,.4]]){ const w=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.06,8),wh); w.rotation.z=Math.PI/2; w.position.set(wx,.1,wz); grp.add(w); }
    scene.add(grp); }
  const pb={ pts:[[-1.4,-.55],[1.4,-.55],[1.4,.55],[-1.4,.55]].map(([u,v])=>({ x:x+u*c+v*sn, z:z-u*sn+v*c })), cx:x, cz:z, area:3, levels:0, type:'bins', noRender:true, id:'kont'+Math.round(x)+'_'+Math.round(z), rad:3 };
  if(polyArea(pb.pts)<0) pb.pts.reverse(); WORLD.buildings.push(pb); WORLD.bldGrid.add(x,z,pb);
}
// betónová lavička s drevenou doskou
function betonLavicka(x, z, rot, len){
  const g0=groundH(x,z), grp=new THREE.Group(); grp.position.set(x,g0,z); grp.rotation.y=rot;
  const cv=texCanvas(64,64,g=>{ g.fillStyle='#bdb8ad'; g.fillRect(0,0,64,64); for(let i=0;i<500;i++){ const v=150+Math.random()*80|0; g.fillStyle=`rgb(${v},${v-4},${v-12})`; g.fillRect(Math.random()*64,Math.random()*64,2,2); } });
  const conc=new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv) }), wood=new THREE.MeshLambertMaterial({ color:0x9a7650 });
  for(const sx of [-1,1]){ const m=new THREE.Mesh(new THREE.BoxGeometry(.4,.42,.5),conc); m.position.set(sx*(len/2-.3),.21,0); m.castShadow=true; grp.add(m); }
  const t=new THREE.Mesh(new THREE.BoxGeometry(len,.08,.52),wood); t.position.set(0,.46,0); t.castShadow=true; grp.add(t);
  scene.add(grp);
}
// bočná stena čakárne s grafitom (ružové bublinkové písmená s bielymi bodkami, čierny obrys) na vlnitom plechu
function plechGraffiti(len, hh){
  const W=256, H=Math.round(256*hh/len), cv=texCanvas(W,H,g=>{
    for(let x=0;x<W;x++){ const t=(x%(W*1.2/len/16*16/16*16))/16, v=Math.round(150+55*Math.sin((x%16)/16*Math.PI*2)); g.fillStyle=`rgb(${v},${v+3},${v+6})`; g.fillRect(x,0,1,H); }
    g.lineJoin='round'; const letters=['R','T','B']; g.font=`900 ${H*.42}px Arial Black, Arial`; g.textBaseline='middle';
    letters.forEach((c,i)=>{ const x=W*.1+i*W*.27, y=H*.5+(i%2? -H*.05 : H*.04);
      g.lineWidth=H*.06; g.strokeStyle='#1a1a1a'; g.strokeText(c,x,y); g.fillStyle='#d77fc4'; g.fillText(c,x,y); });
    g.fillStyle='rgba(255,255,255,.9)'; for(let k=0;k<26;k++){ g.beginPath(); g.arc(W*.1+Math.random()*W*.8,H*.32+Math.random()*H*.38,H*.018,0,7); g.fill(); }
    g.strokeStyle='#1a1a1a'; g.lineWidth=2; g.beginPath(); g.moveTo(W*.12,H*.2); for(let k=0;k<10;k++) g.lineTo(W*(.14+k*.05),H*(.17+Math.random()*.06)); g.stroke(); });
  return new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv), side:THREE.DoubleSide });
}
// reklamný stĺp (betónový valec s plagátmi a grafitmi)
function plagatStlp(x, z, r, h){
  const cv=texCanvas(256,128,g=>{ g.fillStyle='#e9e7e1'; g.fillRect(0,0,256,128);
    for(let i=0;i<14;i++){ g.fillStyle=['#f2d23c','#ffffff','#e7a23a','#d9d9d9','#f5e7a1','#c9d9e8'][i%6]; const w=14+Math.random()*26, hh=18+Math.random()*30; g.fillRect(Math.random()*(256-w),10+Math.random()*60,w,hh);
      g.fillStyle='rgba(40,40,40,.6)'; for(let k=0;k<3;k++) g.fillRect(Math.random()*240,30+Math.random()*50,8+Math.random()*12,2); }
    g.strokeStyle='#222'; g.lineWidth=2.5; for(let k=0;k<3;k++){ g.beginPath(); let px=Math.random()*230, py=95+Math.random()*20; g.moveTo(px,py);
      for(let j=0;j<8;j++){ px+=3+Math.random()*5; py+=(Math.random()-.5)*14; g.lineTo(px,py); } g.stroke(); }   // grafity
    g.fillStyle='rgba(0,0,0,.08)'; g.fillRect(0,118,256,10); });
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,18), [new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv) }), new THREE.MeshLambertMaterial({ color:0xdedcd6 }), new THREE.MeshLambertMaterial({ color:0xdedcd6 })]);
  const g0=groundH(x,z); m.position.set(x,g0+h/2,z); m.castShadow=true; m.receiveShadow=true; scene.add(m);
  const pb={ pts:[0,1,2,3,4,5].map(k=>({ x:x+Math.cos(k/6*Math.PI*2)*r, z:z+Math.sin(k/6*Math.PI*2)*r })), cx:x, cz:z, area:3*r*r, levels:0, type:'column', noRender:true, id:'stlp'+Math.round(x)+'_'+Math.round(z), rad:r+2 };
  WORLD.buildings.push(pb); WORLD.bldGrid.add(x,z,pb);
}
// opravy OSM: záliv zastávky „nám.“ je v OSM jedna čiara cez prístrešok – posun do južného pruhu (prístrešok stojí na ostrovčeku v strede)
const KLC_OSM_PATCH={ 39975210:(geo)=>{ const sh=[0,3,5,5,0]; geo.forEach((q,i)=>{ q.lat-=(sh[i]||0)/111320; }); } };
// zastávka v dedine: plechová čakáreň s menom obce čelom k ceste, betónová lavička a značka (opakovateľné pre ďalšie obce)
// lat, lon = bod zastávky z OSM; obec = text tabule; erb = kresliť erb obce (klcErb) – len pre Kľačany
// toward = [lat,lon] bodu, ku ktorému idú autobusy z tejto strany – čakáreň vpravo v smere jazdy k nemu (napr. smer do Levíc)
function villageStop(lat, lon, obec, erb, toward){
  const S=project(lat,lon), nr=nearestRoad(S.x,S.z); if(!nr) return;
  const sg=nr.seg, L=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1; let ux=(sg.bx-sg.ax)/L, uz=(sg.bz-sg.az)/L;
  let nx=-uz, nz=ux, d=sg.hw+2.4;
  if(toward){ const T=project(...toward); if((T.x-nr.x)*ux+(T.z-nr.z)*uz<0){ ux=-ux; uz=-uz; } nx=-uz; nz=ux; }   // vpravo v smere jazdy
  else if(nr.d>1) { if((S.x-nr.x)*nx+(S.z-nr.z)*nz<0){ nx=-nx; nz=-nz; } }          // na strane bodu zastávky
  else if(!isFree(nr.x+nx*d,nr.z+nz*d,1.5)){ nx=-nx; nz=-nz; }                       // bod na ceste: strana, kde je miesto
  const cx=nr.x+nx*d, cz=nr.z+nz*d, face=Math.atan2(-nx,-nz);
  plechBuda(cx,cz,face,3.6,1.6,2.3,{ open:true, sign:obec, erb });   // sivý vlnitý plech
  kontajnery(nr.x+nx*(sg.hw+1.4)+ux*-4.6, nr.z+nz*(sg.hw+1.4)+uz*-4.6, face);
  betonLavicka(nr.x+nx*(sg.hw+.9)+ux*3.2, nr.z+nz*(sg.hw+.9)+uz*3.2, face, 2.0);
  klcStopSign(nr.x+nx*(sg.hw+.7)-ux*2.6, nr.z+nz*(sg.hw+.7)-uz*2.6, face);
}
function klcStopSign(x, z, rot){
  const g=groundH(x,z), pole=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,2.6,8),new THREE.MeshLambertMaterial({ color:0x9a9a9a })); pole.position.set(x,g+1.3,z); pole.castShadow=true; scene.add(pole);
  if(!klcStopSign.tex) klcStopSign.tex=new THREE.CanvasTexture(texCanvas(128,128,g2=>{ g2.fillStyle='#f5c400'; g2.fillRect(0,0,128,128); g2.fillStyle='#1d3f8f'; g2.fillRect(8,8,112,112); g2.fillStyle='#fff'; g2.font='900 80px Arial'; g2.textAlign='center'; g2.textBaseline='middle'; g2.fillText('A',64,68); }));
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(.55,.55),new THREE.MeshLambertMaterial({ map:klcStopSign.tex, side:THREE.DoubleSide })); sign.position.set(x,g+2.45,z); sign.rotation.y=rot; scene.add(sign);
}
// samotný označník zastávky bez búdy (vpravo v smere jazdy k bodu toward)
function villageStopSign(lat, lon, toward){
  const S=project(lat,lon), nr=nearestRoad(S.x,S.z); if(!nr) return;
  const sg=nr.seg, L=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1; let ux=(sg.bx-sg.ax)/L, uz=(sg.bz-sg.az)/L;
  if(toward){ const T=project(...toward); if((T.x-nr.x)*ux+(T.z-nr.z)*uz<0){ ux=-ux; uz=-uz; } }
  const nx=-uz, nz=ux, face=Math.atan2(-nx,-nz);
  klcStopSign(nr.x+nx*(sg.hw+.7)-ux*2.6, nr.z+nz*(sg.hw+.7)-uz*2.6, face);
}
// hlavná zastávka „Hronské Kľačany, nám.“ (podľa fotky a leteckej snímky): záliv pri ceste 1545, v strede na ostrovčeku dlhý prístrešok
// so zaoblenou zelenou plechovou strechou (autobus zastaví z oboch strán), lavičky na oboch stranách, reklamné stĺpy;
// za ním plechová čakáreň s menom obce a betónová lavička
function buildKlcBusStop(){
  const C={ x:-2190, z:-2692.3 }, ux=.9994, uz=.035, nx=-uz, nz=ux, len=24;    // stred prístrešku a smer zálivu (z LLS)
  const W=(u,v)=>({ x:C.x+ux*u+nx*v, z:C.z+uz*u+nz*v }), rot=Math.atan2(ux,uz);
  // asfaltová plocha zálivu (mriežka po 2 m kopíruje terén)
  { const U0=-36, U1=34, V0=-10.5, V1=9.5, nu=Math.ceil((U1-U0)/2), nv=Math.ceil((V1-V0)/2), pos=[], idx=[];
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const p=W(U0+(U1-U0)*i/nu, V0+(V1-V0)*j/nv); pos.push(p.x,groundH(p.x,p.z)+.045,p.z); }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b2=a+1, c=a+nu+1, d=c+1; idx.push(a,c,b2, b2,c,d); }
    const gg=new THREE.BufferGeometry(); gg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); gg.setIndex(idx); gg.computeVertexNormals();
    if(gg.attributes.normal.array[1]<0){ gg.setIndex(idx.map((_,k)=>idx[k-k%3+[0,2,1][k%3]])); gg.computeVertexNormals(); }
    const ap=new THREE.Mesh(gg,new THREE.MeshLambertMaterial({ color:0x7d7f82, polygonOffset:true, polygonOffsetFactor:-1 })); ap.receiveShadow=true; scene.add(ap); }
  const green=new THREE.MeshLambertMaterial({ color:0x4f7a4e }), conc=new THREE.MeshLambertMaterial({ color:0xb8b4aa }), wood=new THREE.MeshLambertMaterial({ color:0x6b5a45 });
  const gy=groundH(C.x,C.z)+.2;
  const box=(u,v,y,a,b2,d,mat)=>{ const p=W(u,v), m=new THREE.Mesh(new THREE.BoxGeometry(a,b2,d),mat); m.position.set(p.x,y,p.z); m.rotation.y=rot; m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; };
  box(0,0,gy-.1,4.2,.22,len+2.5,conc);                                                    // ostrovček – nástupište
  // prístrešok v štýle autobusovej stanice v Leviciach: tyrkysové stĺpy a priečniky, sivá strecha s modrým vrchom, tyrkysový lem
  { const teal=new THREE.MeshLambertMaterial({ color:0x1f9e98 }), roofM=new THREE.MeshLambertMaterial({ color:0xa7b2b3 }), topM=new THREE.MeshLambertMaterial({ color:0x5ab4cc });
    const n=Math.round(len/5);
    for(let k=0;k<=n;k++){ const u=-len/2+k*len/n; box(u,0,gy+1.85,.28,3.7,.28,teal); box(u,0,gy+3.75,.18,.22,4.4,teal); }
    box(0,0,gy+3.62,.25,.2,len,teal);
    box(0,0,gy+3.92,4.6,.12,len+.6,roofM); box(0,0,gy+3.995,4.55,.03,len+.55,topM);
    for(const sd of [-1,1]) box(0,sd*2.3,gy+3.87,.12,.3,len+.6,teal);
    for(let k=0;k<n;k++) for(const v of [-.5,.5]) box(-len/2+(k+.5)*len/n,v,gy+.45,.38,.06,len/n-.8,wood); }   // lavičky z oboch strán
  // reklamné stĺpy na západnom konci ostrovčeka
  { const p1=W(-len/2-.6,-.9), p2=W(-len/2-.6,.9); plagatStlp(p1.x,p1.z,.45,2.3); plagatStlp(p2.x,p2.z,.45,2.3); }
  // za prístreškom (sever) plechová čakáreň s menom obce, čelom k zálivu, a betónová lavička
  { const p={ x:-2197.5, z:-2699.6 }, face=0; plechBuda(p.x,p.z,face,3.6,1.6,2.3,{ open:true, sign:'Hronské Kľačany', erb:true });
    betonLavicka(p.x+3.4,p.z+.2,face,2.0); }   // vedľa čakárne (severným pruhom zálivu jazdia autobusy do Tlmáč)
  for(const sd of [-1,1]){ const p=W(sd*(len/2+.6),sd*1.6); klcStopSign(p.x,p.z,rot+Math.PI/2*sd); }
  // kolízia: ostrovček
  const pb={ pts:[W(-len/2-1.2,-2.1),W(len/2+1.2,-2.1),W(len/2+1.2,2.1),W(-len/2-1.2,2.1)], cx:C.x, cz:C.z, area:len*4, levels:0, type:'busstop', noRender:true, id:-7900, rad:len/2+3 };
  if(polyArea(pb.pts)<0) pb.pts.reverse();
  WORLD.buildings.push(pb); for(const u of [-len/2,0,len/2]){ const q=W(u,0); WORLD.bldGrid.add(q.x,q.z,pb); }
  // ostatné zastávky v obci
  villageStop(48.2426131,18.5762368,'Hronské Kľačany',true);                       // ul. M. Kukučína
  villageStop(48.2431925,18.5635148,'Hronské Kľačany',true,[48.2405406,18.5705761]);   // č. d. 530 – čakáreň v smere do Levíc (k námestiu)
  villageStopSign(48.2468357,18.5811563,[48.2426131,18.5762368]);                    // ŽST za koľajnicami – označník v smere do dediny
}
// kváder v zadanom smere: stred (x,z), F = vonkajšia normála čela, d = polovičná hĺbka, w = polovičná šírka (ako klcFrame)
function klcBoxAt(cx, cz, F, d, w){
  const fl=Math.hypot(F.x,F.z); F={ x:F.x/fl, z:F.z/fl }; const S={ x:-F.z, z:F.x }, c={ x:cx, z:cz };
  const P=(f,s)=>({ x:c.x+F.x*f-S.x*s, z:c.z+F.z*f-S.z*s });
  let g0=1e9; for(const f of [-d,d]) for(const s2 of [-w,w]){ const q=P(f,s2); g0=Math.min(g0,groundH(q.x,q.z)); }
  return { F, S, c, d, w, g0, P };
}
// železničná stanica Hronské Kľačany (podľa fotiek): prízemná budova s plochou strechou pri koľaji – podlubie na stĺpoch, rad okien
// s červenohnedými rámami, logo ŽSR a modrá tabuľa s menom; za ňou poschodový dom so sedlovou strechou a komínmi; nástupište, lampy, závory
function buildKlcStation(b){
  const F={ x:.984, z:-.177 };                                  // k trati (východ), trať vedie zhruba na sever
  const cream='#e2cf91', plinth='#8f6f58', frame='#8b3a2a';
  const win=(g,x,y0,y1,ww,sx,R)=>{ g.fillStyle=frame; g.fillRect(x-.06*sx,R(y1)-.06*sx,ww*sx+.12*sx,R(y0)-R(y1)+.12*sx); klcGlass(g,x,R(y1),ww*sx,R(y0)-R(y1),frame,2,2); };
  const plaster=(g,W,H,sx,R,Y)=>{ klcPaint(cream)(g,W,H); for(let i=0;i<W*H/300;i++){ g.fillStyle='rgba(90,80,50,.06)'; g.fillRect(Math.random()*W,Math.random()*H,4+Math.random()*16,6+Math.random()*30); }
    g.fillStyle=plinth; g.fillRect(0,R(Y(.5)),W,R(Y(-.6))-R(Y(.5))); };
  // --- prízemná budova pri koľaji ---
  const K=klcBoxAt(-1336.8,-3407.7,F,3.6,10.45), Y=h=>K.g0+h, H=4.3, Wm=2*K.w;
  klcBoxWalls(K, Y(-.6), Y(H), {
    front:(g,W,H2,sx,R)=>{ plaster(g,W,H2,sx,R,Y); const s=x=>x*sx;
      for(let k=0;k<5;k++) win(g,s(.6+k*.75),Y(1.0),Y(2.9),.45,sx,R);                       // rad úzkych okien (južný koniec)
      g.fillStyle='#7a2f22'; g.fillRect(s(5.2),R(Y(2.4)),s(1.1),R(Y(0))-R(Y(2.4))); g.fillRect(s(7.6),R(Y(2.4)),s(1.0),R(Y(0))-R(Y(2.4)));   // dvere v podlubí
      g.fillStyle='#b06a55'; g.fillRect(s(4.6),R(Y(1.1)),s(5),R(Y(0))-R(Y(1.1)));                // obklad v podlubí
      for(const x of [13.2,14.5,16.0]) win(g,s(x),Y(1.4),Y(2.5),.7,sx,R);
      g.fillStyle='#d9c58a'; g.fillRect(0,R(Y(H)),W,R(Y(H-.45))-R(Y(H))); },
    side:(g,W,H2,sx,R)=>{ plaster(g,W,H2,sx,R,Y); const Lm=W/sx; for(let x=1.2; x<Lm-1; x+=2.2) win(g,x*sx,Y(1.4),Y(2.6),.7,sx,R); } }, 34);
  klcFlatTop(K, Y(H), 0x8e8c88, .25);
  // podlubie: plochá strieška na stĺpoch pred južnou polovicou
  { const pill=new THREE.MeshLambertMaterial({ color:0xc98f7a }), roofM=new THREE.MeshLambertMaterial({ color:0xd9c58a });
    klcBox3(K, K.d+1.3, -K.w+7.0, Y(3.35), 2.6, 7.2, .3, roofM);
    for(const s2 of [-K.w+3.6,-K.w+6.2,-K.w+8.8,-K.w+10.4]) klcBox3(K, K.d+2.35, s2, Y(0), .32, .32, 3.35, pill); }
  // logo ŽSR a tabuľa s menom stanice
  klcSign(K, K.d+.06, 1.2, Y(2.95), 1.1, 1.0, (g,W,H2)=>{ g.fillStyle='#ffffff'; g.fillRect(0,0,W,H2); g.strokeStyle='#1d3f8f'; g.lineWidth=W*.04; g.strokeRect(W*.04,H2*.04,W*.92,H2*.92);
    g.fillStyle='#1d3f8f'; g.beginPath(); g.ellipse(W*.55,H2*.4,W*.16,H2*.16,0,0,Math.PI*2); g.lineWidth=W*.05; g.stroke();
    for(let k=0;k<3;k++){ g.beginPath(); g.moveTo(W*.2,H2*(.3+k*.08)); g.lineTo(W*.45,H2*(.36+k*.06)); g.stroke(); }
    g.font=`900 ${H2*.24}px Arial`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('ZSR',W/2,H2*.8); });
  klcSign(K, K.d+.06, 5.4, Y(3.05), 6.2, .8, (g,W,H2)=>{ g.fillStyle='#1d3f8f'; g.fillRect(0,0,W,H2); g.strokeStyle='#ffffff'; g.lineWidth=H2*.05; g.strokeRect(H2*.06,H2*.06,W-H2*.12,H2*.88);
    g.fillStyle='#ffffff'; g.font=`700 ${H2*.55}px Arial`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('Hronské Kľačany',W/2,H2*.54); });
  // --- poschodový dom so sedlovou strechou (severné krídlo) ---
  const D=klcBoxAt(-1340.0,-3397.8,F,3.8,5.5), YD=h=>D.g0+h, HD=6.4;
  klcBoxWalls(D, YD(-.6), YD(HD), { side:(g,W,H2,sx,R)=>{ plaster(g,W,H2,sx,R,YD); const Lm=W/sx;
    for(const fl of [0,3.1]) for(let x=1.0; x<Lm-1; x+=2.0) win(g,x*sx,YD(1.2+fl),YD(2.5+fl),.75,sx,R); } }, 30);
  { const { d, w, P }=D, y0=YD(HD), rh=2.0, ov=.35, pos=[];
    const a=P(d+ov,-w-ov), bq=P(d+ov,w+ov), c=P(-d-ov,w+ov), e=P(-d-ov,-w-ov), r1=P(0,-w-ov), r2=P(0,w+ov);
    const t=(p,q,r,yp,yq,yr)=>pos.push(p.x,yp,p.z,q.x,yq,q.z,r.x,yr,r.z);
    t(a,bq,r2,y0,y0,y0+rh); t(a,r2,r1,y0,y0+rh,y0+rh); t(c,e,r1,y0,y0,y0+rh); t(c,r1,r2,y0,y0+rh,y0+rh);
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:0x8d8a85, side:THREE.DoubleSide })); m.castShadow=true; scene.add(m);
    // štíty
    for(const sd of [-1,1]){ const p0=P(-d,sd*w), p1=P(d,sd*w), pm=P(0,sd*w), tri=new THREE.BufferGeometry();
      tri.setAttribute('position',new THREE.Float32BufferAttribute([p0.x,y0,p0.z, p1.x,y0,p1.z, pm.x,y0+rh-.05,pm.z],3)); tri.computeVertexNormals();
      scene.add(new THREE.Mesh(tri,new THREE.MeshLambertMaterial({ color:0xd9c27a, side:THREE.DoubleSide }))); }
    const brick=new THREE.MeshLambertMaterial({ color:0x9a4a35 });
    for(const s2 of [-w*.6,0,w*.6]) klcBox3(D, -.4, s2, YD(HD+rh-.6), .5, .5, 1.6, brick); }
  // nástupište (betónový pás medzi budovou a traťou) a lampy
  { const a=K.P(K.d+.1,-K.w-6), c=K.P(K.d+.1,K.w+4), n=K.F, pos=[], gy=x=>groundH(x.x,x.z)+.12;
    const q=[a, c, { x:c.x+n.x*4.3, z:c.z+n.z*4.3 }, { x:a.x+n.x*4.3, z:a.z+n.z*4.3 }];
    pos.push(q[0].x,gy(q[0]),q[0].z, q[2].x,gy(q[2]),q[2].z, q[1].x,gy(q[1]),q[1].z, q[0].x,gy(q[0]),q[0].z, q[3].x,gy(q[3]),q[3].z, q[2].x,gy(q[2]),q[2].z);
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
    if(geo.attributes.normal.array[1]<0){ const P2=geo.attributes.position.array; for(let i=0;i<P2.length;i+=9){ for(let k=0;k<3;k++){ const t=P2[i+3+k]; P2[i+3+k]=P2[i+6+k]; P2[i+6+k]=t; } } geo.computeVertexNormals(); }
    const pm=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:0x9c958a, polygonOffset:true, polygonOffsetFactor:-2 })); pm.receiveShadow=true; scene.add(pm);
    const lampM=new THREE.MeshLambertMaterial({ color:0xb5b5b0 });
    for(const s2 of [-K.w-3,K.w+2]){ const p=K.P(K.d+3.2,s2), g=groundH(p.x,p.z);
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.08,.14,6,8),lampM); pole.position.set(p.x,g+3,p.z); pole.castShadow=true; scene.add(pole);
      const head=new THREE.Mesh(new THREE.BoxGeometry(.25,.15,.7),lampM); head.position.set(p.x-K.F.x*.3,g+6,p.z-K.F.z*.3); head.rotation.y=Math.atan2(K.F.x,K.F.z); scene.add(head); } }
}

// zastávka ŽST na Tlmačskej ceste (smer Levice): plechová čakáreň s grafitom, chlapík v červenom tričku pri jej stene
// a zaparkovaný strieborný Peugeot 307 (podľa fotky) – auto pridá buildKlcParkedCar() po načítaní modelov áut
function buildKlcZstStop(){
  const st={ x:-1336, z:-3405 }; let best=null;
  for(const r of WORLD.roads){ if(r.name!=='Tlmačská cesta') continue;
    for(let i=1;i<r.pts.length;i++){ const a=r.pts[i-1], b=r.pts[i], q=segClosest(st.x,st.z,a.x,a.z,b.x,b.z); if(!best || q.d<best.d) best={ ...q, a, b, hw:HW_CLASS[r.hw]||4 }; } }
  if(!best || best.d>120) return;
  const L=Math.hypot(best.b.x-best.a.x,best.b.z-best.a.z)||1; let ux=(best.b.x-best.a.x)/L, uz=(best.b.z-best.a.z)/L;
  const AS=WORLD.busStation||{ x:0, z:0 }; if((AS.x-best.x)*ux+(AS.z-best.z)*uz<0){ ux=-ux; uz=-uz; }      // smer do Levíc
  const rx=-uz, rz=ux, hw=best.hw, d=hw+2.6, cx=best.x+rx*d, cz=best.z+rz*d, face=Math.atan2(-rx,-rz);
  plechBuda(cx,cz,face,3.6,1.6,2.3,{ open:true, sign:'Hronské Kľačany', erb:true, graffiti:'left' });
  klcStopSign(best.x+rx*(hw+.8)-ux*2.8, best.z+rz*(hw+.8)-uz*2.8, face);
  // chlapík pri bočnej stene s grafitom (lokálne +x čakárne = bok so stenou plechGraffiti), čelom k stene
  const c=Math.cos(face), sn=Math.sin(face), lx=-(1.8+.55), lz=.25, gx=cx+lx*c+lz*sn, gz=cz-lx*sn+lz*c;   // pri ľavej stene (strana od Levíc)
  klcPeeGuy(gx, gz, Math.atan2(c, -sn));
  // zastávka smer Tlmače je za križovatkou (len značka – bez búdy)
  { const q={ x:-1315, z:-3489 }, nr=nearestRoad(q.x,q.z); if(nr){ const sg=nr.seg, l=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1; let vx=(sg.bx-sg.ax)/l, vz=(sg.bz-sg.az)/l;
      if(vx*-.41+vz*-.91<0){ vx=-vx; vz=-vz; } klcStopSign(nr.x-vz*(sg.hw+.8), nr.z+vx*(sg.hw+.8), Math.atan2(-vz,vx)); } }
  WORLD.klcParked={ x:best.x+rx*(hw+.5)+ux*7, z:best.z+rz*(hw+.5)+uz*7, h:Math.atan2(uz,ux) };   // napoly na krajnici, v smere do Levíc
}
// postavička z kvádrov: džínsy, červené tričko, holá hlava; ruky vpred – čurá na stenu (tenký žltý prúd)
function klcPeeGuy(x, z, rot){
  const g0=groundH(x,z), grp=new THREE.Group(); grp.position.set(x,g0,z); grp.rotation.y=rot;
  const M=c=>new THREE.MeshLambertMaterial({ color:c }), skin=M(0xe6b996), red=M(0xd8282a), jeans=M(0x34466e), shoe=M(0x222222);
  const bx=(w,h,d,x2,y,z2,m,rxa)=>{ const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x2,y,z2); if(rxa) o.rotation.x=rxa; o.castShadow=true; grp.add(o); return o; };
  for(const sx of [-.11,.11]){ bx(.15,.84,.17,sx,.44,0,jeans); bx(.15,.08,.26,sx,.04,.04,shoe); }
  bx(.46,.62,.27,0,1.17,0,red); bx(.48,.16,.28,0,.92,0,red);
  for(const sx of [-.27,.27]){ bx(.12,.24,.13,sx,1.33,0,red); bx(.09,.3,.09,sx*.95,1.1,.06,skin,-.35); bx(.085,.3,.085,sx*.45,.96,.24,skin,-1.25); }   // rukávy, ramená a predlaktia vpred k pásu
  const head=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),skin); head.position.set(0,1.62,0); head.castShadow=true; grp.add(head);
  bx(.11,.08,.1,0,1.5,0,skin);
  const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,.9,.25), new THREE.Vector3(0,1.0,.45), new THREE.Vector3(0,.3,.53));   // zlatý prúd od pása k stene
  const stream=new THREE.Mesh(new THREE.TubeGeometry(curve,16,.018,6,false), new THREE.MeshBasicMaterial({ color:0xf2c218, transparent:true, opacity:.85 })); grp.add(stream);
  const wet=new THREE.Mesh(new THREE.CircleGeometry(.22,14), new THREE.MeshBasicMaterial({ color:0x6b6146, transparent:true, opacity:.45 })); wet.rotation.x=-Math.PI/2; wet.position.set(0,.03,.45);
  scene.add(grp);
  // mláka ostane na zemi; postavička sa dá zastreliť / zraziť ako protestujúci (landmarks.js updateProtesters)
  const wg=new THREE.Group(); wg.position.copy(grp.position); wg.rotation.y=rot; wg.add(wet); scene.add(wg);
  grp.rotation.order='YXZ'; grp.traverse(o=>{ if(o.isMesh) o.userData.noBatch=true; });   // staticBuild by ju zlial do statickej siete – musí sa hýbať
  PROTEST.push({ g:grp, x, z, x0:x, z0:z, h0:rot, gy:g0, y:0, st:'stand', t:0, vx:0, vz:0, vy:0, tilt:0, active:true, lang:'sk', hideDown:[stream],
    sayList:['Au! Veď len čúram!','Nevidíš, že som zaneprázdnený?!','Toto si zapamätám!'] });
  const pb={ pts:[[-.3,-.25],[.3,-.25],[.3,.25],[-.3,.25]].map(([u,v])=>({ x:x+u*Math.cos(rot)+v*Math.sin(rot), z:z-u*Math.sin(rot)+v*Math.cos(rot) })), cx:x, cz:z, area:.3, levels:0, type:'npc', noRender:true, id:'cikac', rad:2 };
  if(polyArea(pb.pts)<0) pb.pts.reverse(); WORLD.buildings.push(pb); WORLD.bldGrid.add(x,z,pb);
}
// zaparkovaný strieborný Peugeot 307 (kópia modelu z hry) pri zastávke ŽST
function buildKlcParkedCar(){
  const P=WORLD.klcParked, M=CAR_MODELS.p307; if(!P || !M || !M.kit) return;
  const g=M.kit.group.clone(true); g.traverse(o=>{ if(o.isSprite || o.isLight) o.visible=false; });
  g.visible=true; g.position.set(P.x,groundH(P.x,P.z),P.z); g.rotation.set(0,Math.PI/2-P.h,0); scene.add(g); g.userData.cullR=5; FOG_CULL.push(g);   // za hmlou sa nekreslí
  const hl=M.kit.hl||2.2, hw=M.kit.hw||.9, c=Math.cos(P.h), sn=Math.sin(P.h);
  const pb={ pts:[[-hl,-hw],[hl,-hw],[hl,hw],[-hl,hw]].map(([a,b])=>({ x:P.x+a*c-b*sn, z:P.z+a*sn+b*c })), cx:P.x, cz:P.z, area:4*hl*hw, levels:0, type:'parked', noRender:true, id:'pezo', rad:4 };
  if(polyArea(pb.pts)<0) pb.pts.reverse(); WORLD.buildings.push(pb); WORLD.bldGrid.add(P.x,P.z,pb);
}
// zaparkovaný kombajn CLAAS pri zastávke ul. M. Kukučína (podľa fotky zo Street View – stojí na trávniku pred domom pri ceste 1545);
// miesto: najbližšie voľné na tráve pri zastávke (≥ 3 m od cesty a budov), rovnobežne s cestou
function buildKlcParkedCombine(){
  if(typeof buildCombineModel!=='function' || !FARM.glowTex) return;
  const S=project(48.2426131,18.5762368), nr=nearestRoad(S.x,S.z); if(!nr) return;
  const sg=nr.seg, L=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1, ux=(sg.bx-sg.ax)/L, uz=(sg.bz-sg.az)/L, nx=-uz, nz=ux;
  // obdĺžniky kombajnu (ako farmBodies): telo a lišta, počiatok = predná náprava, predok +u
  const boxes=(x,z,fx,fz)=>[[-.6,4.6,1.55],[3.6,1.05,2.15]].map(([c,hl,hw])=>({ x:x+fx*c, z:z+fz*c, fx, fz, hl, hw }));
  const free=(x,z,fx,fz)=>boxes(x,z,fx,fz).every(B=>{ for(let a=-1;a<=1;a+=.5) for(const b of [-1,0,1]){ const px=B.x+B.fx*a*B.hl-B.fz*b*B.hw, pz=B.z+B.fz*a*B.hl+B.fx*b*B.hw; if(!isFree(px,pz,2.5)) return false; } return true; });
  let best=null;
  for(let a=-40;a<=40;a+=2) for(const sd of [1,-1]) for(let v=sg.hw+6;v<=sg.hw+26;v+=1.5) for(const dir of [1,-1]){
    const x=nr.x+ux*a+nx*v*sd, z=nr.z+uz*a+nz*v*sd, d=Math.hypot(x-S.x,z-S.z)+Math.abs(v-sg.hw-8)*.5;
    if(best && d>=best.d) continue;
    if(free(x,z,ux*dir,uz*dir)) best={ x, z, fx:ux*dir, fz:uz*dir, d }; }
  if(!best) return;
  const M=buildCombineModel(), g=M.g, h=Math.atan2(best.fz,best.fx);
  if(M.beacon) M.beacon.visible=true;
  g.visible=true; g.position.set(best.x,groundH(best.x,best.z),best.z); g.rotation.set(0,Math.PI/2-h,0);
  g.userData.cullR=9; scene.add(g); FOG_CULL.push(g);   // za hmlou sa nekreslí
  KLC_COMBINE.at={ x:best.x, z:best.z, h };
  boxes(best.x,best.z,best.fx,best.fz).forEach((B,k)=>{
    const pb={ pts:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>({ x:B.x+B.fx*a*B.hl-B.fz*b*B.hw, z:B.z+B.fz*a*B.hl+B.fx*b*B.hw })), cx:B.x, cz:B.z, area:4*B.hl*B.hw, levels:0, type:'parked', noRender:true, id:'klckomb'+k, rad:B.hl+1, yT:g.position.y+(k? 1.6 : 4) };
    if(polyArea(pb.pts)<0) pb.pts.reverse(); WORLD.buildings.push(pb); WORLD.bldGrid.add(B.x,B.z,pb); });
}
const KLC_COMBINE={ at:null };
function buildKlacanyLandmarks(){
  const map={ duo:buildKlcDuo, coop:buildKlcCoop, school:buildKlcSchool, urad:buildKlcUrad, zst:buildKlcStation };
  for(const b of WORLD.buildings){ const f=map[(b.custom||'').replace('klc-','')]; if(f) f(b); }
  buildKlcBusStop();
  buildKlcZstStop();
}
