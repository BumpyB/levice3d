'use strict';
// Levice 3D – železničná stanica, plaváreň, vežiaky, Tesco, poliklinika, Družba, Námestie hrdinov
/* --- Železničná stanica Levice: predná fasáda podľa fotografie (kreslená, nie fotka) –
   hnedé okná v dvoch podlažiach, modrý nápis ŽELEZNIČNÁ STANICA s logom, Bufet Perón,
   presklený vstup so strieškou a schodmi, klimatizácia, anténa na streche ---
   Budovu (obrys, výška, valbová strecha) kreslí bldEmit(); tu sa na predné steny
   (smerom k autobusovej stanici) prilepí fasáda a pridajú sa 3D detaily. */
function buildStation(){
  const b=WORLD.buildings.find(q=>q.station); if(!b || b.yT===undefined) return;
  const P=b.pts, n=P.length, PX=64;
  // predná strana = steny otočené k autobusovej stanici (inak na východ)
  let tx=b.cx+30, tz=b.cz; const bs=(WORLD.busStops||[]).filter(s=>/železn/i.test(s.name||''));
  if(bs.length){ tx=0; tz=0; for(const s of bs){ tx+=s.x; tz+=s.z; } tx/=bs.length; tz/=bs.length; }
  const dl=Math.hypot(tx-b.cx,tz-b.cz)||1, dirx=(tx-b.cx)/dl, dirz=(tz-b.cz)/dl;
  const edges=[];
  for(let i=0;i<n;i++){ const a=P[i], c=P[(i+1)%n], dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<4) continue;
    const nx=dz/L, nz=-dx/L; if(nx*dirx+nz*dirz<.45) continue; edges.push({ a, c, L, nx, nz }); }
  if(!edges.length) return;
  // hlavný vstup (presklený) je v strede celej prednej fasády: stena, na ktorú padne stred budovy (pozdĺž jej dlhej osi)
  let main=null, ucMid=0; const o=b.obb;
  if(o && !b.vestibule){ const ac=o.cx*o.ux+o.cz*o.uz;
    for(const e of edges){ const a1=e.a.x*o.ux+e.a.z*o.uz, a2=e.c.x*o.ux+e.c.z*o.uz; if(Math.abs(a2-a1)<1e-3 || (ac-a1)*(ac-a2)>0) continue;
      const t=(ac-a1)/(a2-a1); if(!main || e.L>main.L){ main=e; ucMid=(1-t)*e.L; } } }
  if(b.vestibule){ let bd=1e9;                                       // skutočná poloha vstupu z lidaru
    for(const e of edges){ const c=segClosest(b.vestibule.x,b.vestibule.z,e.a.x,e.a.z,e.c.x,e.c.z); if(c.d<bd){ bd=c.d; main=e; ucMid=(1-c.t)*e.L; } } }
  if(!main){ main=edges.reduce((m,e)=>e.L>m.L? e : m); ucMid=main.L/2; }
  // bufet: na najjužnejšej prednej stene (z = juh), keď nie je hlavná; inak na južnom konci hlavnej
  const south=edges.reduce((m,e)=>(e.a.z+e.c.z)>(m.a.z+m.c.z)? e : m);
  const yT=b.yT, ROOF=b.lid? b.lid.rh : 3.5;

  // okno: hnedý rám, sklo s odleskom, stredný stĺpik a nadsvetlík, parapet
  const win=(g,x,y,w,h)=>{
    g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(x-3,y-3,w+6,h+6);                     // špaleta
    g.fillStyle='#6b4024'; g.fillRect(x,y,w,h);
    const f=Math.max(4,w*.07), gr=g.createLinearGradient(x,y,x+w,y+h);
    gr.addColorStop(0,'#5d6d78'); gr.addColorStop(.45,'#8697a3'); gr.addColorStop(.55,'#55636e'); gr.addColorStop(1,'#3e4a54');
    g.fillStyle=gr; g.fillRect(x+f,y+f,w-2*f,h-2*f); facWinMark(g,x+f,y+f,w-2*f,h-2*f);
    g.fillStyle='#6b4024'; g.fillRect(x+w/2-f/2,y,f,h); g.fillRect(x,y+h*.3,w,f);
    g.fillStyle='#e6e1d6'; g.fillRect(x-5,y+h,w+10,Math.max(4,f*.9));               // parapet
  };
  const facade=(e, opt)=>{
    const g0=Math.min(groundH(e.a.x,e.a.z), groundH(e.c.x,e.c.z))-.3, H=yT-g0;
    const W=Math.min(2048,Math.round(e.L*PX)), Hh=Math.min(1024,Math.round(H*PX)), sx=W/e.L, sy=Hh/H;
    const Y=m=>Hh-(m+.3)*sy;                                    // výška nad terénom (m) → riadok plátna
    const cv=texCanvas(W,Hh,g=>{
      g.fillStyle='#efe5d1'; g.fillRect(0,0,W,Hh);
      for(let i=0;i<W*Hh/60;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.03)':'rgba(255,255,255,.05)'; g.fillRect(Math.random()*W,Math.random()*Hh,2,2); }
      g.fillStyle='#d8cab0'; g.fillRect(0,Y(.45),W,Hh-Y(.45));                     // sokel
      g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(0,Y(.45),W,3);
      g.fillStyle='#e2d5bb'; g.fillRect(0,0,W,.28*sy);                                // rímsa pod strechou
      g.fillStyle='rgba(0,0,0,.15)'; g.fillRect(0,.28*sy,W,3);
      // okná v poliach po ~3,3 m; vynechané úseky (vstup, nápis, bufet)
      const nb=Math.max(1,Math.round(e.L/3.3)), bw=e.L/nb, skip=(u,r)=>r && u>r[0]-.9 && u<r[1]+.9;
      for(let k=0;k<nb;k++){ const u=(k+.5)*bw;
        if(!skip(u,opt.gSkip)) win(g,(u-.65)*sx,Y(2.6),1.3*sx,1.6*sy);
        if(!skip(u,opt.uSkip) && H>5.6) win(g,(u-.7)*sx,Y(Math.min(H-1.2,6.2)),1.4*sx,1.55*sy); }
      // odkvapové zvody na koncoch
      g.fillStyle='#7a4a2e'; g.fillRect(.15*sx,0,.12*sx,Hh); g.fillRect(W-.27*sx,0,.12*sx,Hh);
      if(opt.entrance){ const [u0,u1]=opt.entrance;                                   // za presklením: tmavá hala
        g.fillStyle='#2f3437'; g.fillRect(u0*sx,Y(3.1),(u1-u0)*sx,Y(0)-Y(3.1)); }
      if(opt.sign){ const u=opt.sign, sw=6.4, y0=Math.min(H-1.9,5.4);                  // modrý nápis + logo
        g.fillStyle='#ffffff'; g.fillRect((u-sw/2-.06)*sx,Y(y0+.81),(sw+.12)*sx,.87*sy);
        g.fillStyle='#1d4f9e'; g.fillRect((u-sw/2)*sx,Y(y0+.75),sw*sx,.75*sy);
        g.fillStyle='#fff'; g.font='bold '+Math.round(.5*sy)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
        g.fillText('ŽELEZNIČNÁ STANICA', u*sx, Y(y0+.375), (sw-.3)*sx);
        const lw=.95, ly=y0+1.05;                                                     // logo ZSSK: modrý štvorec, biele krídlo
        g.fillStyle='#fff'; g.fillRect((u-lw/2-.05)*sx,Y(ly+.85),(lw+.1)*sx,.95*sy);
        g.fillStyle='#1d4f9e'; g.fillRect((u-lw/2)*sx,Y(ly+.8),lw*sx,.8*sy);
        g.strokeStyle='#fff'; g.lineWidth=Math.max(3,.09*sx); g.beginPath();
        g.ellipse(u*sx+.12*sx,Y(ly+.4),.22*sx,.2*sy,0,0,Math.PI*2); g.stroke();
        g.beginPath(); g.moveTo((u-.36)*sx,Y(ly+.5)); g.lineTo((u-.05)*sx,Y(ly+.5)); g.moveTo((u-.36)*sx,Y(ly+.32)); g.lineTo((u-.05)*sx,Y(ly+.32)); g.stroke(); }
      if(opt.bufet!==undefined){ const u=opt.bufet;                                  // Bufet Perón: červený štít, markíza, dvere
        g.fillStyle='#c4231c'; g.fillRect((u-1.4)*sx,Y(3.25),2.8*sx,.55*sy);
        g.fillStyle='#fff'; g.font='bold '+Math.round(.32*sy)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
        g.fillText('Bufet Perón', u*sx, Y(2.97), 2.6*sx);
        g.fillStyle='#a51d17'; g.fillRect((u-1.5)*sx,Y(2.68),3*sx,.18*sy);
        g.fillStyle='#6b4024'; g.fillRect((u+.15)*sx,Y(2.3),1*sx,2.3*sy);
        g.fillStyle='#8a5a36'; g.fillRect((u+.25)*sx,Y(2.2),.8*sx,1.1*sy); }
    });
    const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    // obdĺžnik 4 cm pred stenou; ľavý okraj plátna (u = 0) je pre diváka vľavo = koniec c
    const o=.04, ax=e.a.x+e.nx*o, az=e.a.z+e.nz*o, cx=e.c.x+e.nx*o, cz=e.c.z+e.nz*o;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([cx,g0,cz, ax,g0,az, ax,yT,az, cx,yT,cz],3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute([e.nx,0,e.nz, e.nx,0,e.nz, e.nx,0,e.nz, e.nx,0,e.nz],3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1],2));
    geo.setIndex([0,1,2, 0,2,3]);
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide }));
    m.receiveShadow=true; scene.add(m);
  };
  // hlavná stena: vstup v strede (u merané od ľavého konca pre diváka), nad ním nápis
  const VW=Math.min(9.5, main.L-4), uc=Math.max(VW/2+1, Math.min(main.L-VW/2-1, ucMid));
  for(const e of edges){
    const opt={};
    if(e===main){ opt.entrance=[uc-VW/2,uc+VW/2]; opt.gSkip=opt.entrance; opt.sign=uc; opt.uSkip=[uc-3.3,uc+3.3]; }
    if(e===south && e!==main){ opt.bufet=Math.min(e.L-1.6, 2.2); opt.gSkip=[opt.bufet-1,opt.bufet+1.4]; }
    else if(e===main && south===main){ opt.bufet=2.2; }
    facade(e,opt);
  }
  // presklený vstup so strieškou a schodmi pred hlavnou stenou
  const t=(main.L-uc)/main.L, px=main.a.x+(main.c.x-main.a.x)*t, pz=main.a.z+(main.c.z-main.a.z)*t, gy=groundH(px,pz);
  const G=new THREE.Group(); G.position.set(px,gy,pz); G.rotation.y=Math.atan2(main.nx,main.nz); scene.add(G);
  const D=2.6, gcv=texCanvas(512,192,g=>{                                    // sklo s hliníkovými profilmi
    const gr=g.createLinearGradient(0,0,512,192); gr.addColorStop(0,'#7f939f'); gr.addColorStop(.5,'#b4c3cc'); gr.addColorStop(1,'#6d808c');
    g.fillStyle=gr; g.fillRect(0,0,512,192); g.fillStyle='rgba(40,45,50,.35)'; g.fillRect(0,70,512,122);
    g.fillStyle='#c9ccce'; for(let x=0;x<=512;x+=64) g.fillRect(Math.min(x,508),0,4,192); g.fillRect(0,0,512,5); g.fillRect(0,50,512,4); g.fillRect(0,187,512,5); });
  const glass=new THREE.Mesh(new THREE.BoxGeometry(VW,3.1,D), new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(gcv) }));
  glass.position.set(0,1.55,D/2); glass.castShadow=true; G.add(glass);
  const canopy=new THREE.Mesh(new THREE.BoxGeometry(VW+2.4,.32,D+1.1), new THREE.MeshLambertMaterial({ color:0xebe7df }));
  canopy.position.set(0,3.3,(D+1.1)/2); canopy.castShadow=true; G.add(canopy);
  const stone=new THREE.MeshLambertMaterial({ color:0xb7b3ab });
  for(const [w,h,z] of [[VW+4,.3,D+.7],[VW+5,.15,D+1.4]]){ const st=new THREE.Mesh(new THREE.BoxGeometry(w,h+.4,.8),stone); st.position.set(0,h/2-.2,z); st.receiveShadow=true; G.add(st); }
  const rail=new THREE.MeshLambertMaterial({ color:0xd8dadc });                  // zábradlia na krajoch schodov
  for(const s of [-1,1]){ const r=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,2),rail); r.position.set(s*(VW/2+1.6),.95,D+1); G.add(r);
    for(const z of [D+.1,D+1.9]){ const p=new THREE.Mesh(new THREE.BoxGeometry(.05,.95,.05),rail); p.position.set(s*(VW/2+1.6),.48,z); G.add(p); } }
  const ac=new THREE.Mesh(new THREE.BoxGeometry(.85,.55,.3), new THREE.MeshLambertMaterial({ color:0xf3f3f1 }));   // klimatizácia vedľa nápisu
  ac.position.set(-(VW/2+.3),Math.min(yT-gy-2.2,4.9),.17); G.add(ac);
  // anténa na hrebeni strechy
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.04,.06,7,6), new THREE.MeshLambertMaterial({ color:0x3b3b3b }));
  mast.position.set(b.cx, yT+ROOF+3.3, b.cz); mast.castShadow=true; scene.add(mast);
}
// --- vlastné fasády (plaváreň, vežiaky): stena a→c od y0 po y1 s vlastným kresleným plátnom ---
// draw(g,W,H,sx,R): u = 0 je pre diváka vľavo (koniec c), R(y) = riadok plátna pre svetovú výšku y
function facadeWall(a, c, y0, y1, PX, draw){
  const dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<.05 || y1-y0<.05) return null;
  const nx=dz/L, nz=-dx/L, W=Math.max(8,Math.min(2048,Math.round(L*PX))), H=Math.max(8,Math.min(2048,Math.round((y1-y0)*PX))), sx=W/L, sy=H/(y1-y0);
  const cv=texCanvas(W,H,g=>draw(g,W,H,sx,y=>H-(y-y0)*sy,sy,L));
  const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute([c.x,y0,c.z, a.x,y0,a.z, a.x,y1,a.z, c.x,y1,c.z],3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute([nx,0,nz, nx,0,nz, nx,0,nz, nx,0,nz],3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1],2));
  geo.setIndex([0,1,2, 0,2,3]);
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide }));
  m.castShadow=true; m.receiveShadow=true; scene.add(m); return m;
}
function flatRoof(pts, y, color){   // vodorovný mnohouholník (strecha)
  const pos=[], faces=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]);
  for(const f of faces){ let p=pts[f[0]], q=pts[f[1]], r=pts[f[2]];
    if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
    pos.push(p.x,y,p.z, q.x,y,q.z, r.x,y,r.z); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color, side:THREE.DoubleSide })); m.receiveShadow=true; m.castShadow=true; scene.add(m); return m;
}
function slopedRim(outer, inner, y0, y1, color){   // šikmá obruba strechy (mansarda) medzi dvoma obrysmi
  const pos=[];
  for(let i=0;i<outer.length;i++){ const j=(i+1)%outer.length, a=outer[i], b=outer[j], c=inner[j], d=inner[i];
    pos.push(a.x,y0,a.z, b.x,y0,b.z, c.x,y1,c.z, a.x,y0,a.z, c.x,y1,c.z, d.x,y1,d.z); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color, side:THREE.DoubleSide })); m.castShadow=true; scene.add(m); return m;
}
// tehla (tmavohnedá, svetlejšia škárа) od výšky ya po yb
function brickFill(g,W,R,ya,yb,sx){
  const t=R(yb), bt=R(ya); g.fillStyle='#5a3024'; g.fillRect(0,t,W,bt-t);
  const rh=Math.max(3,(R(ya)-R(ya+.3))), bw=Math.max(6,.6*sx);
  g.fillStyle='rgba(150,110,95,.45)';
  for(let y=bt, r=0; y>t; y-=rh, r++){ g.fillRect(0,y-1,W,1); for(let x=(r%2)*bw/2; x<W; x+=bw) g.fillRect(x,y-rh,1,rh); }
  for(let i=0;i<W*(bt-t)/40;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.08)':'rgba(255,200,170,.05)'; g.fillRect(Math.random()*W,t+Math.random()*(bt-t),3,2); }
}
function facPlaster(g,W,H,col){ g.fillStyle=col; g.fillRect(0,0,W,H);
  for(let i=0;i<W*H/50;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.035)':'rgba(255,255,255,.05)'; g.fillRect(Math.random()*W,Math.random()*H,2,2); } }
function glassRect(g,x,y,w,h,frame,cols){   // presklenie s rámami (cols × riadky po ~1,3 m)
  const gr=g.createLinearGradient(x,y,x+w,y+h); gr.addColorStop(0,'#6f8798'); gr.addColorStop(.4,'#a9bcc8'); gr.addColorStop(.6,'#5d7181'); gr.addColorStop(1,'#43525e');
  g.fillStyle=gr; g.fillRect(x,y,w,h); facWinMark(g,x,y,w,h); g.fillStyle=frame; const f=Math.max(2,w/cols*.06);
  for(let k=0;k<=cols;k++) g.fillRect(Math.min(x+w-f,x+k*w/cols-f/2),y,f,h);
  const rows=Math.max(1,Math.round(h/(w/cols))); for(let k=0;k<=rows;k++) g.fillRect(x,Math.min(y+h-f,y+k*h/rows-f/2),w,f);
}

// Plaváreň (Turecký rad): časti z LLS – hala s oranžovým obkladom a pásom okien, béžové krídla s tehlovým prízemím,
// sklenená schodisková veža s nápisom, vstupný blok s nápisom PLAVÁREŇ, hrdzavé vzduchotechnické potrubie
function buildPool(){
  const b=WORLD.buildings.find(q=>q.pool); if(!b || !b.poolParts || !b.poolParts.length) return;
  const parts=b.poolParts.map(L=>{ let p=rdp(L.pts.concat([L.pts[0]]),.45); p.pop(); if(p.length<3 || polyArea(p)<=0) p=L.pts; return { ...L, p }; });
  let g0=1e9; for(const L of parts) for(const q of L.p) g0=Math.min(g0,groundH(q.x,q.z));
  const hall=parts.reduce((m,L)=>L.area>m.area? L : m);
  for(const L of parts){
    L.role= L===hall? 'hall' : L.area<90 && L.h>hall.h+2.5? 'tower' : L.h>=hall.h-.6? 'salmon' : 'beige';
    L.top=g0+(L.role==='tower'? Math.min(L.h,16.5) : L.h);
    L.rim= L.role==='hall'||L.role==='tower'? 1.5 : 0;            // šikmá hnedá obruba strechy
  }
  b.yT=hall.top; b.yG=g0+3.5; b.obb=footprintOBB(b.pts,b.area);
  const tower=parts.find(L=>L.role==='tower');
  const inside=(x,z,self)=>{ for(const L of parts) if(L!==self && pointInPoly(x,z,L.p)) return L; return null; };
  // vstup: východná stena béžového bloku najbližšia k veži (k Tureckému radu)
  let ent=null, entD=1e9;
  for(const L of parts) if(L.role==='beige') for(let i=0;i<L.p.length;i++){ const a=L.p[i], c=L.p[(i+1)%L.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<4) continue;
    const nx=(c.z-a.z)/Le; if(nx<.7 || !tower) continue; const d=Math.hypot((a.x+c.x)/2-tower.cx,(a.z+c.z)/2-tower.cz); if(d<entD){ entD=d; ent={ L, i }; } }
  let ductEdge=null;   // potrubie: najdlhšia severná stena béžových krídel
  const PX=22, BEIGE='#dcc08a', SALMON='#d9734f';
  for(const L of parts){
    const wallTop=L.top-L.rim;
    for(let i=0;i<L.p.length;i++){
      const a=L.p[i], c=L.p[(i+1)%L.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<.3) continue;
      const nx=(c.z-a.z)/Le, nz=-(c.x-a.x)/Le, mx=(a.x+c.x)/2+nx*.6, mz=(a.z+c.z)/2+nz*.6, nb=inside(mx,mz,L);
      if(nb && nb.top>=wallTop-.3) continue;                                    // stena celá skrytá za vyššou časťou
      const yb= nb? nb.top-.2 : Math.min(groundH(a.x,a.z),groundH(c.x,c.z))-.6;
      const isEnt= ent && ent.L===L && ent.i===i;
      if(L.role==='beige' && nz<-.7 && (!ductEdge || Le>ductEdge.Le)) ductEdge={ a, c, Le, nx, nz, top:wallTop };
      facadeWall(a,c,yb,wallTop,PX,(g,W,H,sx,R,sy,Lw)=>{
        const hy=m=>R(g0+m);                         // výška nad terénom → riadok
        if(L.role==='hall' || L.role==='salmon'){
          g.fillStyle=SALMON; g.fillRect(0,0,W,H);
          for(let x=0, k=0; x<W; x+=1.25*sx, k++) for(let y=hy(3.4), r=0; y>0; y-=1.5*sy, r++){   // obkladové panely
            g.fillStyle=['#d46c48','#dc7a55','#d0663f','#de8160'][(k*7+r*3)%4]; g.fillRect(x+1,y-1.5*sy+1,1.25*sx-2,1.5*sy-2); }
          brickFill(g,W,hy,-1,3.4,sx); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(0,hy(3.4),W,3);
          if(L.role==='hall' && nz>.7){                                              // južná stena: pás vysokých okien
            const y1=Math.max(4.2,wallTop-g0-1.2), x0=.8*sx, x1=W-.8*sx;
            g.fillStyle='#b8b3aa'; g.fillRect(x0-4,hy(y1)-4,x1-x0+8,hy(3.9)-hy(y1)+8);
            glassRect(g,x0,hy(y1),x1-x0,hy(3.9)-hy(y1),'#e8e6e0',Math.max(2,Math.round(Lw/1.25)));
          } else if(L.role==='hall'){                                               // dvere a žalúzie v tehle
            for(const f of [.3,.68]) if(Lw>8){ const u=f*Lw; g.fillStyle='#5b3a2c'; g.fillRect((u-1)*sx,hy(2.5),2*sx,hy(0)-hy(2.5)); g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(u*sx-1,hy(2.5),2,hy(0)-hy(2.5)); }
            for(const f of [.15,.5,.85]) if(Lw>6){ const u=f*Lw; g.fillStyle='#6b4434'; g.fillRect((u-.5)*sx,hy(2.4),sx,.9*sy); g.fillStyle='rgba(0,0,0,.3)'; for(let k=1;k<6;k++) g.fillRect((u-.5)*sx,hy(2.4)+k*.15*sy,sx,1); }
          }
          return;
        }
        if(L.role==='tower'){
          facPlaster(g,W,H,'#ebe2cc');
          if(nx>.7){                                                                  // sklenená stena schodiska + zelený nápis
            glassRect(g,.25*sx,hy(wallTop-g0-.2),W-.5*sx,hy(1.1)-hy(wallTop-g0-.2),'#dfe3e4',Math.max(3,Math.round(Lw/1.2)));
            brickFill(g,W,hy,-1,1.1,sx);
            const y0=7.2, bw=W-.6*sx; g.fillStyle='#2d9a3e'; g.fillRect(.3*sx,hy(y0+1.5),bw,1.5*sy); g.fillStyle='#e8f3e6'; g.fillRect(.3*sx,hy(y0+.78),bw,2);
            g.fillStyle='#fff'; g.textAlign='center'; g.textBaseline='middle';
            g.font='bold '+Math.round(.5*sy)+'px Arial, sans-serif'; g.fillText('S O L Á R I U M', W/2, hy(y0+1.13), bw*.95);
            g.font='bold '+Math.round(.34*sy)+'px Arial, sans-serif'; g.fillText('FITNESS · WELLNESS · MASÁŽE', W/2, hy(y0+.4), bw*.95);
          } else brickFill(g,W,hy,-1,1.1,sx);
          return;
        }
        // béžové krídla: tehlové prízemie, omietka, vetracie otvory pod atikou
        facPlaster(g,W,H,BEIGE); brickFill(g,W,hy,-1,3.6,sx); g.fillStyle='rgba(0,0,0,.22)'; g.fillRect(0,hy(3.6),W,3);
        const topM=wallTop-g0;
        g.fillStyle='rgba(120,90,50,.35)'; g.fillRect(0,hy(topM-1.6),W,2);
        if(isEnt){                                                                   // vstup: tmavý priestor pod blokom, presklené dvere, nápis
          g.fillStyle='#e9dcc0'; g.fillRect(0,0,W,hy(3.6)); facPlaster(g,W,hy(3.4),'#ece3cf');
          g.fillStyle='#3b3b39'; g.fillRect(.5*sx,hy(3.2),W-sx,hy(0)-hy(3.2));
          glassRect(g,1*sx,hy(2.6),W-2*sx,hy(.2)-hy(2.6),'#cfd3d4',Math.max(3,Math.round(Lw/1)));
          g.fillStyle='#d83a2e'; g.font='bold '+Math.round(1.05*sy)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
          g.fillText('PLAVÁREŇ', W/2, hy(Math.min(topM-1.4,7.6)), W-.6*sx);
          return;
        }
        if(nx<-.7){                                                                  // zadná (západná) stena: dvere, žalúzie
          for(const f of [.3,.72]) if(Lw>7){ const u=f*Lw; g.fillStyle='#5e3b2e'; g.fillRect((u-.95)*sx,hy(2.6),1.9*sx,hy(0)-hy(2.6));
            g.fillStyle='#2f3437'; g.fillRect((u-.75)*sx,hy(2.35),.6*sx,.5*sy); g.fillRect((u+.15)*sx,hy(2.35),.6*sx,.5*sy); g.fillStyle='rgba(0,0,0,.4)'; g.fillRect(u*sx-1,hy(2.6),2,hy(0)-hy(2.6)); }
          for(const f of [.48,.9]) if(Lw>7){ const u=f*Lw; g.fillStyle='#62402f'; g.fillRect((u-.55)*sx,hy(2.5),1.1*sx,1*sy); }
        } else if(nz<-.7 && Lw>8){                                                    // severná stena: veľké okenné pole a úzke okná
          const u0=.12*Lw, u1=Math.min(.42*Lw,u0+14);
          g.fillStyle='#9aa2a6'; g.fillRect(u0*sx-3,hy(8.6)-3,(u1-u0)*sx+6,hy(4.4)-hy(8.6)+6);
          glassRect(g,u0*sx,hy(8.6),(u1-u0)*sx,hy(4.4)-hy(8.6),'#8b9397',Math.round((u1-u0)/1.4));
          for(let u=u1+2.2; u<Lw-1.2; u+=2.6){ g.fillStyle='#8b9397'; g.fillRect((u-.45)*sx-2,hy(7.8)-2,.9*sx+4,hy(5.2)-hy(7.8)+4); glassRect(g,(u-.45)*sx,hy(7.8),.9*sx,hy(5.2)-hy(7.8),'#8b9397',1); }
          for(let u=1.5; u<Lw-1; u+=3.1){ glassRect(g,(u-.8)*sx,hy(2.8),1.6*sx,hy(1.2)-hy(2.8),'#cfd3d4',2); }
        } else if(Lw>5){
          for(let u=2; u<Lw-1.2; u+=3){ glassRect(g,(u-.6)*sx,hy(7.5),1.2*sx,hy(5.6)-hy(7.5),'#8b9397',1); }
        }
        if(topM>6) for(let u=.8; u<Lw-.4; u+=1.6){ g.fillStyle='#4a3a2a'; g.fillRect((u-.15)*sx,hy(topM-.6),.3*sx,.3*sy); }   // malé vetracie otvory
      });
    }
    // strecha: hala a veža so šikmou hnedou obrubou, ostatné ploché
    let inner=null, outer=null;
    if(L.rim){ inner=insetPolygon(L.p, L.role==='tower'? .9 : 1.2); outer=insetPolygon(L.p,-.25); }
    if(inner && outer){ slopedRim(outer,inner,wallTop,L.top,L.role==="tower"? 0x4f3326 : 0x5a3a2a); flatRoof(inner,L.top-.05,0x6d6862); }
    else { if(L.rim) slopedRim(L.p,L.p,wallTop,L.top,0x5a3a2a); flatRoof(L.p,L.top,0x77726b); }
  }
  // schody pred vstupom
  if(ent){ const a=ent.L.p[ent.i], c=ent.L.p[(ent.i+1)%ent.L.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z), nx=(c.z-a.z)/Le, nz=-(c.x-a.x)/Le;
    const mx=(a.x+c.x)/2, mz=(a.z+c.z)/2, gy=groundH(mx+nx*2,mz+nz*2), stone=new THREE.MeshLambertMaterial({ color:0xb4b0a8 });
    for(let k=0;k<3;k++){ const d=2.4-k*.7, s=new THREE.Mesh(new THREE.BoxGeometry(Le+1.2,.5,d),stone);
      s.position.set(mx+nx*d/2, gy-.25+(k+1)*.17, mz+nz*d/2); s.rotation.y=Math.atan2(nx,nz); s.receiveShadow=true; scene.add(s); } }
  // anténa na veži
  if(tower){ const mast=new THREE.Mesh(new THREE.CylinderGeometry(.04,.06,4,6), new THREE.MeshLambertMaterial({ color:0x3b3b3b }));
    mast.position.set(tower.cx+1.5, tower.top+2, tower.cz); scene.add(mast); }
  // hrdzavé potrubie vzduchotechniky: zo steny vo výške poschodia oblúkom dolu do zeme (2 skupiny po 3)
  if(ductEdge){ const e=ductEdge, rust=new THREE.MeshLambertMaterial({ color:0x8a4a2a }), R0=1.05, r=.55;
    const th=Math.atan2(-e.nz,e.nx);
    for(const f of [.6,.84]) for(let k=0;k<3;k++){
      const t=Math.min(.97,Math.max(.03,f+(k-1)*1.35/e.Le)), wx=e.c.x+(e.a.x-e.c.x)*t, wz=e.c.z+(e.a.z-e.c.z)*t, gy=groundH(wx+e.nx*R0,wz+e.nz*R0);
      const Hh=Math.min(e.top-.8, gy+7.4)-gy, G=new THREE.Group(); G.position.set(wx,gy,wz); G.rotation.y=th; scene.add(G);
      const tor=new THREE.Mesh(new THREE.TorusGeometry(R0,r,8,12,Math.PI/2),rust); tor.position.set(0,Hh-R0,0); tor.castShadow=true; G.add(tor);
      const cyl=new THREE.Mesh(new THREE.CylinderGeometry(r,r,Hh-R0+.3,12),rust); cyl.position.set(R0,(Hh-R0+.3)/2-.3,0); cyl.castShadow=true; G.add(cyl); }
  }
}

// Vežiaky pri Tureckom rade: 14 podlaží na stĺpoch; z cesty okenná stena s okrovým poľom, severný štít s modrými
// loggiami a lososovými parapetmi, zadná žltá stena s pásom lodžií, nad prízemím tmavá doska
function buildTowerBlocks(){
  for(const b of WORLD.buildings){ if(!b.vez) continue;
    const o=footprintOBB(b.pts,b.area); if(!o) continue; b.obb=o;
    const vx=-o.uz, vz=o.ux, P=(u,v)=>({ x:o.cx+o.ux*u+vx*v, z:o.cz+o.uz*u+vz*v });
    const C=[P(-o.a,-o.b),P(o.a,-o.b),P(o.a,o.b),P(-o.a,o.b)];
    let g=1e9; for(const p of C) g=Math.min(g,groundH(p.x,p.z));
    const yG=g+3.8, top=g+Math.min(b.lid? b.lid.h-2.5 : 44, 45), n=Math.max(8,Math.round((top-1-yG)/2.8)), fh=(top-1-yG)/n;
    b.yT=top; b.yG=yG;
    // steny s normálou von; okenná = dlhá stena najviac na západ (k ceste), lodžiová = oproti, modrý štít = kratšia na sever
    const faces=[]; for(let i=0;i<4;i++){ let a=C[i], c=C[(i+1)%4]; const L=Math.hypot(c.x-a.x,c.z-a.z);
      let nx=(c.z-a.z)/L, nz=-(c.x-a.x)/L; if(nx*((a.x+c.x)/2-o.cx)+nz*((a.z+c.z)/2-o.cz)<0){ const t=a; a=c; c=t; nx=-nx; nz=-nz; }
      faces.push({ a, c, L, nx, nz }); }
    const longF=faces.filter(f=>f.L>=Math.max(...faces.map(q=>q.L))-.1), shortF=faces.filter(f=>!longF.includes(f));
    const winF=longF.reduce((m,f)=>f.nx<m.nx? f : m), blueF=shortF.length? shortF.reduce((m,f)=>f.nz<m.nz? f : m) : null;
    const F=k=>yG+k*fh;
    for(const f of faces){
      const kind= f===winF? 'win' : longF.includes(f)? 'loggia' : f===blueF? 'blue' : 'end';
      facadeWall(f.a,f.c,yG,top,20,(gc,W,H,sx,R,sy,Lw)=>{
        const fy=k=>R(F(k));
        facPlaster(gc,W,H, kind==='win'? '#ece5d2' : kind==='blue'? '#e9e6df' : '#e5c552');
        if(kind==='win'){
          gc.fillStyle='#dcb767'; gc.fillRect(.55*sx,fy(n-3),.62*W,fy(0)-fy(n-3));                     // okrové pole
          gc.fillStyle='#7c8ea2'; gc.fillRect(0,0,.55*sx,H);                                             // modrosivý roh
          const nw=Math.max(3,Math.round((Lw-1)/3.3));
          for(let k=0;k<n;k++) for(let j=0;j<nw;j++){ const u=.8+(j+.5)*(Lw-1)/nw, y0=F(k)+.85;
            gc.fillStyle='#f4f2ee'; gc.fillRect((u-.65)*sx-2,R(y0+1.35)-2,1.3*sx+4,1.35*sy+4);
            glassRect(gc,(u-.65)*sx,R(y0+1.35),1.3*sx,1.35*sy,'#f4f2ee',2); }
        } else if(kind==='blue'){
          gc.fillStyle='#7c8ea2'; gc.fillRect(0,0,.7*sx,H); gc.fillRect(W-.7*sx,0,.7*sx,H);
          for(let k=0;k<n;k++){ const y0=F(k);
            gc.fillStyle='#3f5f8f'; gc.fillRect(.7*sx,R(y0+fh),W-1.4*sx,fh*sy);                           // tieň lodžie / modré rámy
            for(let u=1.2; u<Lw-1; u+=1.5){ gc.fillStyle= (k+Math.round(u))%3? '#f1efe9' : '#9fb3c8'; gc.fillRect((u-.55)*sx,R(y0+fh-.25),1.1*sx,(fh-1.3)*sy); facWinMark(gc,(u-.55)*sx,R(y0+fh-.25),1.1*sx,(fh-1.3)*sy); }
            gc.fillStyle='#d4705a'; gc.fillRect(.7*sx,R(y0+1.05),W-1.4*sx,.85*sy);                        // lososový parapet
            gc.fillStyle='rgba(0,0,0,.25)'; gc.fillRect(.7*sx,R(y0+.2),W-1.4*sx,2); }
        } else if(kind==='loggia'){
          const u0=.2*Lw, u1=.8*Lw;
          for(let k=0;k<n;k++){ const y0=F(k);
            gc.fillStyle='#8f7a4c'; gc.fillRect(u0*sx,R(y0+fh),(u1-u0)*sx,fh*sy);                         // hĺbka lodžie
            for(let u=u0+.9; u<u1-.6; u+=1.6){ const y1=y0+fh-.3; glassRect(gc,(u-.6)*sx,R(y1),1.2*sx,(fh-1.4)*sy,'#f3f1ec',2); }
            gc.fillStyle='#e2b244'; gc.fillRect(u0*sx,R(y0+1.1),(u1-u0)*sx,.95*sy);                       // parapet
            gc.fillStyle='rgba(0,0,0,.3)'; gc.fillRect(u0*sx,R(y0+.15),(u1-u0)*sx,2); }
          gc.fillStyle='rgba(0,0,0,.18)'; gc.fillRect(u0*sx-2,0,3,H); gc.fillRect(u1*sx,0,3,H);
        } else {
          for(let k=0;k<n;k++) glassRect(gc,(Lw/2-.5)*sx,R(F(k)+2),1*sx,1.1*sy,'#f4f2ee',1);
        }
        gc.fillStyle='#5d5f5c'; gc.fillRect(0,R(yG+.75),W,.75*sy);                                     // doska nad prízemím
        gc.fillStyle='#d9d7d0'; gc.fillRect(0,0,W,.35*sy);                                              // atika
      });
    }
    const conc=new THREE.MeshLambertMaterial({ color:0x8f908c }), Y=new THREE.MeshLambertMaterial({ color:0xe0bf4e });
    const rot=Math.atan2(-o.uz,o.ux);
    const box=(w,h,d,u,v,y,mat)=>{ const p=P(u,v), m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(p.x,y+h/2,p.z); m.rotation.y=rot; m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; };
    box(2*o.a-3,yG-g+.5,2*o.b-3,0,0,g-.5,Y);                       // ustúpené prízemie
    box(2*o.a,.5,2*o.b,0,0,yG-.5,conc);                            // podhľad dosky
    for(let u=-o.a+1.2; u<=o.a-1.1; u+=(2*o.a-2.4)/Math.max(1,Math.round((2*o.a-2.4)/5.5))) for(const v of [-o.b+.9,o.b-.9]) box(.75,yG-g+.5,.75,u,v,g-.5,conc);   // stĺpy
    flatRoof(C,top,0x7b7873);
    box(4.5,2.6,3.5,o.a*.3,0,top,new THREE.MeshLambertMaterial({ color:0xd9d6cf }));   // strojovňa výťahu
    const mast=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,5,6), new THREE.MeshLambertMaterial({ color:0x4a4a4a }));
    const mp=P(o.a*.3,1); mast.position.set(mp.x,top+2.6+2.5,mp.z); scene.add(mast);
  }
}

// Reklamný stožiar pred Tescom (modrá priehradová konštrukcia, tabuľa TESCO s lampami, 0–24, čerpacia stanica)
function buildTescoPylon(){
  // poloha podľa ortofota ZBGIS: trávnatý pás medzi parkoviskom a vjazdom z Tureckého radu (päta priehradového
  // driku; trojuholníkový vrch s tabuľami je na snímke kvôli sklonu posunutý o ~9 m na juh, tieň padá na parkovisko)
  if(!WORLD.pois || !WORLD.pois.some(p=>/tesco/i.test(p.name||''))) return;
  const clear=(x,z)=>{ const out=[]; WORLD.roadGrid.query(x,z,out); let m=1e9, seg=null;
    for(const s of out){ const c=segClosest(x,z,s.ax,s.az,s.bx,s.bz), d=c.d-s.hw; if(d<m){ m=d; seg=s; } } return { d:m, seg }; };
  const best={ x:-107, z:-740 }; best.seg=clear(best.x,best.z).seg;
  const { x, z }=best, gy=groundH(x,z);
  // tabule kolmo na Turecký rad (čitateľné z oboch smerov jazdy)
  let rd=null, rdD=1e9; { const out=[]; WORLD.roadGrid.query(x,z,out); for(const s of out){ if(s.rank===undefined || !/Tureck/.test(s.name||'')) continue; const c=segClosest(x,z,s.ax,s.az,s.bx,s.bz); if(c.d<rdD){ rdD=c.d; rd=s; } } }
  if(!rd) rd=best.seg; const L=Math.hypot(rd.bx-rd.ax,rd.bz-rd.az)||1, tx=(rd.bx-rd.ax)/L, tz=(rd.bz-rd.az)/L;
  const G=new THREE.Group(); G.position.set(x,gy,z); G.rotation.y=Math.atan2(tx,tz); scene.add(G);   // lokálne +z = smer cesty
  const blue=new THREE.MeshLambertMaterial({ color:0x1f4fa8 }), steel=new THREE.MeshLambertMaterial({ color:0x2b3d5a });
  const bar=(p,q,r,mat)=>{ const d=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]), l=d.length(), m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,l,6),mat);
    m.position.set((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()); m.castShadow=true; G.add(m); };
  const H=13.2, s=.75, legs=[[-s,-s],[s,-s],[s,s],[-s,s]];
  for(const [a,b] of legs) bar([a,-.3,b],[a,H,b],.11,blue);
  for(let y=0;y<H-.5;y+=1.6) for(let i=0;i<4;i++){ const [a,b]=legs[i], [c,d]=legs[(i+1)%4];
    bar([a,y,b],[c,y+1.6,d],.04,blue); bar([a,y+1.6,b],[c,y+1.6,d],.04,blue); }
  const sign=(w,h,draw)=>{ const cv=texCanvas(Math.round(w*90),Math.round(h*90),(g,W,Hc)=>draw(g,W,Hc)); const t=new THREE.CanvasTexture(cv); t.anisotropy=4;
    const fm=new THREE.MeshLambertMaterial({ map:t }), sm=new THREE.MeshLambertMaterial({ color:0xdedede }); return [sm,sm,sm,sm,fm,fm]; };
  // hlavná tabuľa
  const board=new THREE.Mesh(new THREE.BoxGeometry(6.4,3.2,.35), sign(6.4,3.2,(g,W,Hc)=>{
    g.fillStyle='#fbfbfb'; g.fillRect(0,0,W,Hc); g.fillStyle='#d8d8d8'; g.fillRect(0,0,W,6); g.fillRect(0,Hc-6,W,6);
    g.fillStyle='#e2231a'; g.font='bold '+Math.round(Hc*.42)+'px Arial Black, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText('TESCO', W/2, Hc*.42, W*.86);
    g.fillStyle='#0a4ea2'; for(let k=0;k<5;k++) g.fillRect(W*(.12+k*.155),Hc*.72,W*.13,Hc*.06); }));
  board.position.set(0,H+2.3,0); board.rotation.y=Math.PI/2; board.castShadow=true; G.add(board);
  const under=new THREE.Mesh(new THREE.BoxGeometry(.3,.8,5.6),steel); under.position.set(0,H+.35,0); G.add(under);   // nosník pod tabuľou
  for(const sd of [-1,1]) for(let k=-2;k<=2;k++){                                                                 // lampy na ramenách
    bar([0,H+3.9,k*1.3],[sd*1.1,H+4.25,k*1.3],.03,steel);
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.3,.12,.22),steel); lamp.position.set(sd*1.15,H+4.22,k*1.3); G.add(lamp); }
  const nonstop=new THREE.Mesh(new THREE.BoxGeometry(3,1,.4), sign(3,1,(g,W,Hc)=>{
    g.fillStyle='#d1202a'; g.fillRect(0,0,W,Hc); g.fillStyle='#fff'; g.font='bold '+Math.round(Hc*.62)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText('0 - 24', W/2, Hc*.53); }));
  nonstop.position.set(0,H-1.6,0); nonstop.rotation.y=Math.PI/2; G.add(nonstop);
  const fuel=new THREE.Mesh(new THREE.BoxGeometry(1.9,2,.3), sign(1.9,2,(g,W,Hc)=>{
    g.fillStyle='#f4f4f4'; g.fillRect(0,0,W,Hc); g.fillStyle='#1c58a8'; g.beginPath(); g.arc(W/2,Hc/2,W*.42,0,Math.PI*2); g.fill();
    g.fillStyle='#fff'; g.fillRect(W*.36,Hc*.3,W*.2,Hc*.42); g.fillRect(W*.33,Hc*.7,W*.26,Hc*.05);       // stojan
    g.fillStyle='#1c58a8'; g.fillRect(W*.39,Hc*.34,W*.14,Hc*.1);
    g.strokeStyle='#fff'; g.lineWidth=W*.03; g.beginPath(); g.moveTo(W*.56,Hc*.38); g.lineTo(W*.64,Hc*.42); g.lineTo(W*.64,Hc*.62); g.stroke(); }));
  fuel.position.set(0,H-4.6,0); fuel.rotation.y=Math.PI/2; G.add(fuel);
  const base=new THREE.Mesh(new THREE.BoxGeometry(2.4,.25,2.4),new THREE.MeshLambertMaterial({ color:0xa8a6a0 })); base.position.y=.05; base.receiveShadow=true; G.add(base);
  const pb={ pts:[[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]].map(([a,b])=>({ x:x+a, z:z+b })), cx:x, cz:z, area:4.8, levels:0, type:'pylon', noRender:true, id:-7900, rad:2 };
  WORLD.buildings.push(pb); WORLD.bldGrid.add(x,z,pb);
}
// Veľké Tesco na Tureckom rade (OSM way 86133771) – podľa fotiek z internetu
// (supernavigator.sk: nárožie s modrou tabuľou a Mc. KEBAB; plugshare.com: presklený vstup a parkovisko).
// Hala ~92 × 100 m s trapézovým plechovým obkladom (zvislé rebrovanie), biela obkladová páska
// pri juhovýchodnom nároží, modro orámovaná tabuľa TESCO EXTRA na východnej stene,
// presklený vstupný pavilón (LLS časť pred halou), dva potravinové bilbordy na južnej stene,
// prístavok Mc. KEBAB s pruhovanou markízou a slnečníkmi, severná nakladacia rampa.
// Odhady: presné tvary strešných jednotiek a rozmiestnenie bilbordov (fotky neukazujú celú fasádu).
const TESCO_ID=86133771;
function tescoRibTex(){
  if(tescoRibTex.t) return tescoRibTex.t;
  const cv=texCanvas(256,32,g=>{                                  // 8 trapézových rebier (2,24 m) sa opakuje
    for(let i=0;i<8;i++){ const x=i*32, gr=g.createLinearGradient(x,0,x+32,0);
      gr.addColorStop(0,'#c4cbd1'); gr.addColorStop(.16,'#e8ecef'); gr.addColorStop(.48,'#ffffff');
      gr.addColorStop(.60,'#dde2e6'); gr.addColorStop(.86,'#b2bac1'); gr.addColorStop(1,'#c4cbd1');
      g.fillStyle=gr; g.fillRect(x,0,32,32); }
  });
  const t=new THREE.CanvasTexture(cv); t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping;
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return tescoRibTex.t=t;
}
function buildTesco(){
  const b=WORLD.buildings.find(q=>q.id===TESCO_ID); if(!b) return;
  const P=b.pts, N=P.length;
  let g0=1e9; for(const p of P) g0=Math.min(g0, groundH(p.x,p.z));
  const roofY=g0+(b.lid? b.lid.h : 8.3);
  const RIB=2.24;                                                 // 8 rebier textúry
  const rib=tescoRibTex();
  const wallM=new THREE.MeshLambertMaterial({ map:rib, color:0xa2acb4, side:THREE.DoubleSide });
  const whiteM=new THREE.MeshLambertMaterial({ map:rib, color:0xfbfcfc, side:THREE.DoubleSide });
  const darkM=new THREE.MeshLambertMaterial({ map:rib, color:0x60676e, side:THREE.DoubleSide });
  const fasciaM=new THREE.MeshLambertMaterial({ color:0xd9dde0, side:THREE.DoubleSide });
  const plinthM=new THREE.MeshLambertMaterial({ color:0x787f85, side:THREE.DoubleSide });
  const roofM=new THREE.MeshLambertMaterial({ color:0x8b9094, side:THREE.DoubleSide });
  const steelM=new THREE.MeshLambertMaterial({ color:0x8f969c });
  const darkFrameM=new THREE.MeshLambertMaterial({ color:0x2b2e31 });
  for(const m of [wallM,whiteM,darkM,fasciaM,plinthM,roofM,steelM,darkFrameM]) m.userData.shared=true;
  // stena medzi dvoma bodmi pôdorysu + odsadenie po vonkajšej normále
  const wallQuad=(a,c,y0,y1,mat,off,us)=>{
    const dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<.05) return null;
    const nx=dz/L, nz=-dx/L, ax=a.x+nx*off, az=a.z+nz*off, cx=c.x+nx*off, cz=c.z+nz*off;
    const u=us||L/RIB;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([cx,y0,cz, ax,y0,az, ax,y1,az, cx,y1,cz],3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute([nx,0,nz,nx,0,nz,nx,0,nz,nx,0,nz],3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, u,0, u,(y1-y0)/2, 0,(y1-y0)/2],2));
    geo.setIndex([0,1,2,0,2,3]);
    const m=new THREE.Mesh(geo,mat); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m;
  };
  // ľubovoľný štvoruholník v 3D (markíza, valance)
  const quad3=(p0,p1,p2,p3,mat,uv)=>{
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([...p0,...p1,...p2,...p3],3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv||[0,0,1,0,1,1,0,1],2));
    geo.computeVertexNormals(); geo.setIndex([0,1,2,0,2,3]);
    const m=new THREE.Mesh(geo,mat); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m;
  };
  const canvasPlane=(w,h,draw,transp)=>{
    const t=new THREE.CanvasTexture(texCanvas(Math.round(w*96),Math.round(h*96),draw)); t.anisotropy=4;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({ map:t, side:THREE.DoubleSide, alphaTest:transp? .5 : 0, transparent:false }));
    m.castShadow=true; m.receiveShadow=true; return m;
  };
  // --- steny haly: plášť, sokel, atika ---
  for(let i=0;i<N;i++){
    const a=P[i], c=P[(i+1)%N], ga=Math.min(groundH(a.x,a.z),groundH(c.x,c.z));
    wallQuad(a,c,ga-.6,roofY,wallM,0);
    wallQuad(a,c,ga-.6,ga+.42,plinthM,.05);
    wallQuad(a,c,roofY-.5,roofY+.05,fasciaM,.10);
  }
  // rovná strecha podľa pôdorysu
  { const sh=new THREE.Shape(P.map(p=>new THREE.Vector2(p.x,-p.z)));
    const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),roofM); m.rotation.x=-Math.PI/2; m.position.y=roofY-.06;
    m.receiveShadow=true; scene.add(m); }
  // biela obkladová páska pri juhovýchodnom nároží (východná stena, z −803,4 … −791,7)
  let east=null, south=null, north=null;
  for(let i=0;i<N;i++){ const a=P[i], c=P[(i+1)%N], L=Math.hypot(c.x-a.x,c.z-a.z);
    if(L>50 && Math.abs(a.x-c.x)<4 && (a.x+c.x)/2>-142) east={a,c};
    if(L>30 && Math.abs(a.z-c.z)<2 && (a.z+c.z)/2>-793) south={a,c};
    if(L>70 && (a.z+c.z)/2<-888) north={a,c}; }
  if(east){ const at=z=>{ const t=(z-east.a.z)/(east.c.z-east.a.z); return { x:east.a.x+(east.c.x-east.a.x)*t, z }; };
    wallQuad(at(-803.4), at(-791.7), g0-.4, roofY-.02, whiteM, .06); }
  // --- vstupný pavilón (LLS časť 17 × 5 m pred halou) ---
  const V={ x0:-210.2, x1:-193.2, z0:-795.5, z1:-790.0, h:5.4 };
  { let vg=1e9; for(const [x,z] of [[V.x0,V.z0],[V.x1,V.z0],[V.x0,V.z1],[V.x1,V.z1]]) vg=Math.min(vg,groundH(x,z));
    const top=vg+V.h, w=V.x1-V.x0;
    const box=(x0,x1,z0,z1,y0,y1,mat)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0),mat);
      m.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; };
    box(V.x0,V.x1,V.z0,V.z1,top-.28,top,roofM);                         // strecha pavilónu
    box(V.x0,V.x1,V.z0,V.z1,vg-.5,vg+.35,plinthM);                      // sokel
    // tri viditeľné steny s tmavým rebrovaním
    const q=(ax,az,cx,cz,nx,nz)=>wallQuad({x:ax,z:az},{x:cx,z:cz},vg+.35,top-.28,darkM,0,(Math.hypot(cx-ax,cz-az))/RIB);
    q(V.x0,V.z1,V.x1,V.z1,0,1); q(V.x0,V.z0,V.x0,V.z1,-1,0); q(V.x1,V.z1,V.x1,V.z0,1,0);
    // presklenie s dverami na južnej strane
    const gl=canvasPlane(w-1.2,3.0,(g,W,H)=>{
      const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'#9fb0bd'); gr.addColorStop(.55,'#5d6c78'); gr.addColorStop(1,'#333d46');
      g.fillStyle=gr; g.fillRect(0,0,W,H);
      for(let x=0;x<W;x+=W/36){ g.fillStyle='rgba(255,255,255,.28)'; g.fillRect(x,0,Math.max(1,W*.004),H); }
      g.fillStyle='#c9ced3'; g.fillRect(0,H*.18,W,Math.max(2,H*.012));
      const dw=W*.16, dx=W*.42;                                            // dvojkrídlové dvere
      g.fillStyle='rgba(25,32,38,.55)'; g.fillRect(dx,0,dw,H);
      g.strokeStyle='#c9ced3'; g.lineWidth=Math.max(2,W*.004); g.strokeRect(dx,0,dw,H); g.beginPath(); g.moveTo(dx+dw/2,0); g.lineTo(dx+dw/2,H); g.stroke();
      g.fillStyle='#e8e8e8'; g.fillRect(dx+dw*.06,0,2,H*.9); g.fillRect(dx+dw*.94-2,0,2,H*.9);
      g.fillStyle='rgba(255,255,255,.12)'; for(let i=0;i<3;i++){ g.beginPath(); g.moveTo(W*(.05+i*.2),0); g.lineTo(W*(.18+i*.2),0); g.lineTo(W*(.02+i*.2),H); g.lineTo(-W*.05+i*.2*W,0); g.fill(); }
      g.fillStyle='#c8102e'; g.fillRect(W*.03,H*.3,W*.1,H*.5); g.fillStyle='#fff'; g.fillRect(W*.045,H*.38,W*.07,H*.12);   // plagát pri vchode
    });
    gl.position.set((V.x0+V.x1)/2, vg+.35+1.5, V.z1+.07); scene.add(gl);
    box(V.x0-.2,V.x1+.2,V.z1,V.z1+.9,vg+3.35,vg+3.95,darkFrameM);      // tmavá rímsa nad sklom
    const fas=(ax,az,cx,cz,nx,nz)=>wallQuad({x:ax,z:az},{x:cx,z:cz},top-.72,top-.28,fasciaM,.08);
    fas(V.x0,V.z1,V.x1,V.z1,0,1); fas(V.x0,V.z0,V.x0,V.z1,-1,0); fas(V.x1,V.z1,V.x1,V.z0,1,0);
    const sg1=canvasPlane(3.2,.62,(g,W,H)=>{ g.fillStyle='#2f353b'; g.fillRect(0,0,W,H);
      g.fillStyle='#fff'; g.font=`bold ${Math.round(H*.62)}px Arial Black, Arial, sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('TESCO',W/2,H*.54,W*.9); });
    sg1.position.set((V.x0+V.x1)/2, vg+3.65, V.z1+.92); scene.add(sg1);
    // kolízia pavilónu (auto ho nesmie prejsť)
    const cv=[[V.x0,V.z0],[V.x1,V.z0],[V.x1,V.z1],[V.x0,V.z1]].map(([x,z])=>({ x, z }));
    const pb={ pts:cv, cx:(V.x0+V.x1)/2, cz:(V.z0+V.z1)/2, area:w*5.5, levels:0, type:'tesco', noRender:true, id:-7901, rad:2 };
    WORLD.buildings.push(pb); WORLD.bldGrid.add(pb.cx,pb.cz,pb); }
  // --- potravinové bilbordy na južnej stene východnej (vysunutej) časti ---
  if(south){
    const zAt=x=>{ const t=(x-south.a.x)/(south.c.x-south.a.x); return south.a.z+(south.c.z-south.a.z)*t; };
    const panel=(cx,draw)=>{ const w=6.2,h=4.5, z=zAt(cx)+.10;
      const fr=new THREE.Mesh(new THREE.BoxGeometry(w+.3,h+.3,.16),darkFrameM); fr.position.set(cx,roofY-.75-h/2,z-.02); fr.castShadow=true; scene.add(fr);
      const m=canvasPlane(w,h,draw); m.position.set(cx,roofY-.75-h/2,z+.10); scene.add(m); };
    panel(-166.4,(g,W,H)=>{                                        // pečivo
      const gr=g.createLinearGradient(0,0,W,H); gr.addColorStop(0,'#221408'); gr.addColorStop(.55,'#4a2c14'); gr.addColorStop(1,'#1b1007');
      g.fillStyle=gr; g.fillRect(0,0,W,H);
      const loaf=(x,y,rx,ry,rot,c1,c2)=>{ g.save(); g.translate(x,y); g.rotate(rot);
        const lg=g.createLinearGradient(0,-ry,0,ry); lg.addColorStop(0,c1); lg.addColorStop(1,c2); g.fillStyle=lg;
        g.beginPath(); g.ellipse(0,0,rx,ry,0,0,7); g.fill();
        g.strokeStyle='rgba(90,45,10,.5)'; g.lineWidth=W*.006; for(let k=-2;k<=2;k++){ g.beginPath(); g.ellipse(k*rx*.28,0,rx*.09,ry*.8,0,0,7); g.stroke(); }
        g.restore(); };
      for(let i=0;i<5;i++) loaf(W*(.16+i*.17),H*(.32+(i%2)*.22),W*.09,H*.14,-.5+i*.3,'#e2b066','#8f5524');
      for(let i=0;i<16;i++){ g.fillStyle='rgba(245,220,160,.7)'; g.beginPath(); g.arc(Math.random()*W,Math.random()*H,W*.004,0,7); g.fill(); }
      g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,H*.82,W,H*.18);
    });
    panel(-159.0,(g,W,H)=>{                                        // jogurt s lesným ovocím
      const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'#2a1c12'); gr.addColorStop(1,'#120b07');
      g.fillStyle=gr; g.fillRect(0,0,W,H);
      g.fillStyle='#e9e5df'; g.beginPath(); g.ellipse(W*.52,H*.62,W*.36,H*.20,0,0,7); g.fill();      // miska
      g.fillStyle='#fbf8f2'; g.beginPath(); g.ellipse(W*.52,H*.585,W*.31,H*.145,0,0,7); g.fill();     // jogurt
      const berry=(x,y,r,c1,c2)=>{ const bg=g.createRadialGradient(x-r*.3,y-r*.3,r*.1,x,y,r); bg.addColorStop(0,c1); bg.addColorStop(1,c2);
        g.fillStyle=bg; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); };
      for(let i=0;i<9;i++) berry(W*(.22+Math.random()*.6),H*(.42+Math.random()*.26),W*.028,'#e8546a','#8f1226');   // maliny
      for(let i=0;i<7;i++) berry(W*(.25+Math.random()*.55),H*(.44+Math.random()*.22),W*.03,'#4a5d96','#1b2350');   // čučoriedky
      for(let i=0;i<40;i++){ g.fillStyle='rgba(214,176,120,.85)'; g.beginPath(); g.arc(Math.random()*W,H*(.5+Math.random()*.25),W*.006,0,7); g.fill(); }
      g.fillStyle='rgba(255,255,255,.5)'; g.fillRect(W*.05,H*.1,W*.16,H*.02);                        // lyžica
      g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(0,H*.86,W,H*.14);
    }); }
  /* --- Mc. KEBAB (prístavok pri nároží) --- */
  const K={ x0:-168.2, x1:-161.2, z0:-791.6, z1:-788.9, h:3.0 };
  { const kg=Math.min(groundH(K.x0,K.z0),groundH(K.x1,K.z1)), w=K.x1-K.x0;
    const brownM=new THREE.MeshLambertMaterial({ color:0x6b4a2e });
    const front=canvasPlane(w-.2,K.h-.15,(g,W,H)=>{
      g.fillStyle='#5c3d26'; g.fillRect(0,0,W,H);
      for(let x=0;x<W;x+=W/26){ g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(x,0,Math.max(1,W*.004),H); }        // drevené laty
      g.fillStyle='#f2f0e6'; g.fillRect(0,H*.06,W,H*.24);                                                   // biely pás nápisu
      g.fillStyle='#c8202a'; g.font=`bold ${Math.round(H*.19)}px Georgia, serif`; g.textAlign='left'; g.textBaseline='middle';
      g.fillStyle='#c8202a'; g.beginPath(); g.arc(H*.19,H*.18,H*.12,0,7); g.fill(); g.fillStyle='#fff'; g.font=`bold ${Math.round(H*.1)}px Georgia, serif`; g.textAlign='center'; g.fillText('Mc',H*.19,H*.185);
      g.fillStyle='#c8202a'; g.font=`bold ${Math.round(H*.19)}px Georgia, serif`; g.textAlign='left'; g.fillText('Mc.',H*.3,H*.19);
      g.fillStyle='#f2c400'; g.strokeStyle='#c8202a'; g.lineWidth=W*.008; g.font=`bold ${Math.round(H*.21)}px Arial Black, Arial, sans-serif`;
      g.strokeText('KEBAB',H*.45,H*.19); g.fillText('KEBAB',H*.45,H*.19);
      for(const x of [W*.08,W*.53]){                                                                        // výdajné okná
        g.fillStyle='#2a211a'; g.fillRect(x,H*.38,W*.36,H*.4); g.fillStyle='#f0bf77'; g.fillRect(x+W*.012,H*.40,W*.336,H*.34);
        g.fillStyle='rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(x+W*.05,H*.74); g.lineTo(x+W*.12,H*.40); g.lineTo(x+W*.18,H*.40); g.lineTo(x+W*.11,H*.74); g.fill();
        g.fillStyle='#3a2a1c'; g.fillRect(x,H*.72,W*.36,H*.05); }
      g.fillStyle='#7b2020'; g.fillRect(W*.93,H*.38,W*.06,H*.5);                                            // menu tabuľa
      g.fillStyle='#fff'; for(let y=H*.42;y<H*.85;y+=H*.055) g.fillRect(W*.94,y,W*.04,Math.max(1,H*.012));
    });
    front.position.set((K.x0+K.x1)/2, kg+.05+(K.h-.15)/2, K.z1+.05); scene.add(front);
    const body=new THREE.Mesh(new THREE.BoxGeometry(w,K.h,2.7),[brownM,brownM,brownM,brownM,brownM,brownM]);
    body.position.set((K.x0+K.x1)/2, kg+K.h/2, (K.z0+K.z1)/2); body.castShadow=true; body.receiveShadow=true; scene.add(body);
    const roofK=new THREE.Mesh(new THREE.BoxGeometry(w+.4,.22,3.1),darkFrameM);
    roofK.position.set((K.x0+K.x1)/2, kg+K.h+.11, (K.z0+K.z1)/2); roofK.castShadow=true; scene.add(roofK);
    // pruhovaná markíza (sklonená) a valance so zúbkovaným okrajom
    const awM=(()=>{ const t=new THREE.CanvasTexture(texCanvas(512,128,g=>{ for(let i=0;i<16;i++){ g.fillStyle=i%2? '#ffffff':'#2f5f9e'; g.fillRect(i*32,0,32,128); } })); t.anisotropy=4;
      const m=new THREE.MeshLambertMaterial({ map:t, side:THREE.DoubleSide }); m.userData.shared=true; return m; })();
    const awY0=kg+2.10, awY1=kg+1.84, awZ0=K.z1+.1, awZ1=K.z1+1.45, xa=K.x0-.3, xb=K.x1+.3;
    quad3([xa,awY0,awZ0],[xb,awY0,awZ0],[xb,awY1,awZ1],[xa,awY1,awZ1],awM,[0,0,1,0,1,1,0,1]);
    const val=canvasPlane(xb-xa,.34,(g,W,H)=>{
      const step=W/16; for(let i=0;i<16;i++){ g.fillStyle=i%2? '#ffffff':'#2f5f9e'; g.fillRect(i*step,0,step,H*.62);
        g.beginPath(); g.arc(i*step+step/2,H*.62,step/2,0,Math.PI); g.fill(); } },true);
    val.position.set((xa+xb)/2, awY1-.17, awZ1); scene.add(val);
    // menu tabuľa na stene vedľa kiosku
    const menu=canvasPlane(1.0,1.5,(g,W,H)=>{ g.fillStyle='#7b2020'; g.fillRect(0,0,W,H); g.fillStyle='#f2c400'; g.fillRect(0,0,W,H*.14);
      g.fillStyle='#fff'; g.font=`bold ${Math.round(H*.07)}px Arial, sans-serif`; g.textAlign='center'; g.fillText('MENU',W/2,H*.09);
      g.fillStyle='rgba(255,255,255,.8)'; for(let y=H*.2;y<H*.94;y+=H*.05) g.fillRect(W*.1,y,W*.8,Math.max(1,H*.008)); });
    menu.position.set(K.x1+.9, kg+1.55, K.z0+.09); scene.add(menu);
    // slnečníky a stolíky pred kioskom
    const umbM=new THREE.MeshLambertMaterial({ color:0xe7dcc3 }), poleM=new THREE.MeshLambertMaterial({ color:0x3a3a3a });
    const coneG=new THREE.ConeGeometry(1.55,.5,8), poleG=new THREE.CylinderGeometry(.045,.045,2.3,6), tableM=new THREE.MeshLambertMaterial({ color:0x8f1e24 });
    const topG=new THREE.CylinderGeometry(.36,.36,.05,10), legG=new THREE.CylinderGeometry(.05,.06,1.1,6);
    for(const g of [coneG,poleG,topG,legG]) g.userData.shared=true;
    for(const [ux,uz] of [[-158.5,-789.1],[-154.1,-789.1]]){
      const ug=groundH(ux,uz);
      const pole=new THREE.Mesh(poleG,poleM); pole.position.set(ux,ug+1.15,uz); pole.castShadow=true; scene.add(pole);
      const cone=new THREE.Mesh(coneG,umbM); cone.position.set(ux,ug+2.3,uz); cone.castShadow=true; scene.add(cone);
      const leg=new THREE.Mesh(legG,tableM); leg.position.set(ux+.9,ug+.55,uz+.5); scene.add(leg);
      const top=new THREE.Mesh(topG,tableM); top.position.set(ux+.9,ug+1.13,uz+.5); top.castShadow=true; scene.add(top); }
    // kolízia kiosku
    const kc=[[K.x0,K.z0],[K.x1,K.z0],[K.x1,K.z1],[K.x0,K.z1]].map(([x,z])=>({ x, z }));
    const pb={ pts:kc, cx:(K.x0+K.x1)/2, cz:(K.z0+K.z1)/2, area:w*2.7, levels:0, type:'tesco', noRender:true, id:-7902, rad:2 };
    WORLD.buildings.push(pb); WORLD.bldGrid.add(pb.cx,pb.cz,pb); }
  // menšia tabuľa pri vchode (biela s modrým rámom)
  if(south){
    const zAt=x=>{ const t=(x-south.a.x)/(south.c.x-south.a.x); return south.a.z+(south.c.z-south.a.z)*t; };
    const sm=canvasPlane(1.5,1.5,(g,W,H)=>{ g.fillStyle='#f6f7f8'; g.fillRect(0,0,W,H);
      g.strokeStyle='#1c4f9c'; g.lineWidth=W*.06; g.strokeRect(W*.03,H*.03,W*.94,H*.94);
      g.fillStyle='#e2231a'; g.font=`bold ${Math.round(H*.2)}px Arial Black, Arial, sans-serif`; g.textAlign='center'; g.textBaseline='middle';
      g.fillText('TESCO',W/2,H*.52,W*.84); });
    sm.position.set(-170.3, g0+3.3, zAt(-170.3)+.09); scene.add(sm); }
  // --- modro orámovaná tabuľa TESCO EXTRA na východnej stene ---
  if(east){
    const z=-826, t=(z-east.a.z)/(east.c.z-east.a.z), ex=east.a.x+(east.c.x-east.a.x)*t;
    const fr=new THREE.Mesh(new THREE.BoxGeometry(.16,4.7,5.5),new THREE.MeshLambertMaterial({ color:0x1c4f9c }));
    fr.position.set(ex+.06, g0+6.0, z); fr.castShadow=true; scene.add(fr);
    const sgn=canvasPlane(5.2,4.4,(g,W,H)=>{
      g.fillStyle='#1c4f9c'; g.fillRect(0,0,W,H);
      g.fillStyle='#eef0f2'; g.fillRect(W*.07,H*.07,W*.86,H*.86);
      g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(W*.07,H*.07,W*.86,H*.03);
      const drawText=(txt,y,size,col)=>{ g.font=`900 ${size}px Arial Black, Arial, sans-serif`; g.textAlign='center'; g.textBaseline='middle';
        g.fillStyle='rgba(0,0,0,.22)'; g.fillText(txt,W/2+size*.03,y+size*.04,W*.8); g.fillStyle=col; g.fillText(txt,W/2,y,W*.8); };
      drawText('TESCO',H*.40,H*.30,'#e2231a');
      drawText('EXTRA',H*.70,H*.135,'#1c4f9c');
    });
    sgn.rotation.y=Math.PI/2; sgn.position.set(ex+.16, g0+6.0, z); scene.add(sgn); }
  // --- severná nakladacia rampa (LLS časť 61 × 4 m za halou) ---
  if(north){
    const zAt=x=>{ const t=(x-north.a.x)/(north.c.x-north.a.x); return north.a.z+(north.c.z-north.a.z)*t; };
    const x0=-198, x1=-137, zc=zAt(-167.5);
    const canopy=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,.25,4.2),fasciaM);
    canopy.position.set((x0+x1)/2, g0+5.9, zc-2.1); canopy.castShadow=true; canopy.receiveShadow=true; scene.add(canopy);
    for(let x=x0+2;x<=x1-1;x+=6.5){ const z=zAt(x)-4.0, gy=groundH(x,z);
      const post=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,5.9,6),steelM); post.position.set(x,gy+2.95,z); post.castShadow=true; scene.add(post); }
    for(const x of [-192,-183,-174,-165,-156]){                    // vráta do haly
      const door=canvasPlane(3.6,4.0,(g,W,H)=>{ g.fillStyle='#cfd3d6'; g.fillRect(0,0,W,H);
        g.fillStyle='rgba(0,0,0,.08)'; for(let y=0;y<H;y+=H/22) g.fillRect(0,y,W,Math.max(1,H*.006));
        g.fillStyle='#a9aeb2'; g.fillRect(0,0,W,H*.08); });
      door.rotation.y=Math.PI; door.position.set(x, g0+2.0, zAt(x)-.07); scene.add(door); }
  }
  // západný technický prístavok (LLS časť 11 × 4 m pri vstupe) – nízka plochá strieška, bez okien
  { const A={ x0:-225.3, x1:-213.8, z0:-795.4, z1:-791.0, h:3.2 };
    let ag=1e9; for(const [x,z] of [[A.x0,A.z0],[A.x1,A.z0],[A.x0,A.z1],[A.x1,A.z1]]) ag=Math.min(ag,groundH(x,z));
    const annexM=new THREE.MeshLambertMaterial({ color:0x7d848a }); annexM.userData.shared=true;
    const m=new THREE.Mesh(new THREE.BoxGeometry(A.x1-A.x0,A.h,A.z1-A.z0),annexM);
    m.position.set((A.x0+A.x1)/2, ag+A.h/2, (A.z0+A.z1)/2); m.castShadow=true; m.receiveShadow=true; scene.add(m);
    const fr=new THREE.Mesh(new THREE.BoxGeometry(A.x1-A.x0+.3,.32,A.z1-A.z0+.3),fasciaM);
    fr.position.set((A.x0+A.x1)/2, ag+A.h+.1, (A.z0+A.z1)/2); fr.castShadow=true; scene.add(fr);
    const dr=canvasPlane(3.0,2.4,(g,W,H)=>{ g.fillStyle='#8a9096'; g.fillRect(0,0,W,H);
      g.fillStyle='rgba(0,0,0,.12)'; for(let y=0;y<H;y+=H/14) g.fillRect(0,y,W,Math.max(1,H*.006));
      g.fillStyle='#33383d'; g.fillRect(W*.46,H*.3,W*.08,H*.7); });
    dr.position.set((A.x0+A.x1)/2, ag+1.25, A.z1+.02); scene.add(dr); }
  // stĺpiky (bollardy) pozdĺž chodníka pred halou
  { const bolG=new THREE.CylinderGeometry(.055,.065,1.0,6), bolM=new THREE.MeshLambertMaterial({ color:0x9aa1a7 });
    bolG.userData.shared=true; bolM.userData.shared=true;
    for(let x=-209;x<=-138;x+=2.6){
      if(x>-204 && x<-199) continue;                                 // nechať voľný vchod do pavilónu
      const z=-787.3, m=new THREE.Mesh(bolG,bolM); m.position.set(x,groundH(x,z)+.5,z); m.castShadow=true; scene.add(m); } }
  // strešné jednotky a vetracie komíny
  { const hvM=new THREE.MeshLambertMaterial({ color:0x9ca2a7 }); hvM.userData.shared=true;
    for(const [x,z,w,d,h] of [[-202,-858,3.4,2.0,1.1],[-182,-846,3.0,1.8,1.0],[-158,-862,3.6,2.2,1.2],[-196,-822,2.6,1.6,1.0],[-148,-830,2.8,1.8,1.1]]){
      const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),hvM); m.position.set(x,roofY+h/2,z); m.castShadow=true; m.receiveShadow=true; scene.add(m); }
    for(const [x,z] of [[-212,-870],[-170,-875],[-150,-846]]){ const m=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,1.3,6),steelM);
      m.position.set(x,roofY+.65,z); m.castShadow=true; scene.add(m); } }
}
// Hypernova na Tureckom rade (OSM way 86133744) – pridavná hala severne od Tesca, prvý hypermarket
// v Leviciach. Ahold Retail Slovakia ju otvoril 24. 10. 2002 (2 950 m² predajnej plochy, 280
// parkovacích miest), v OSM mala do r. 2016 štítky name=Hypernova / operator=Hypernova.
// Dnes je tu nábytok a vlastné nákupné centrum, hra zobrazuje starší stav.
// Plášť podľa troch fotiek Hypernovy na Slovensku: spodný pás biely rebrovaný plech, tenký modrý
// pás, vrchný pás žltý. Na žltom páse modrá doska s logom (žlté „h" s hviezdou) a modrý nápis
// „hypernova" svietený lampami na ramienkach; v bielom páse malé okná a modré dvere.
// VCHOD JE V NÁROŽÍ (juh × východ, teda parkovisko × Turecký rad): z oboch strán stoja vysoké
// sklené steny s modrou oceľovou mriežkou, každá s veľkou modrou doskou s logom a lampami na
// dlhých ramenách nad sebou; nad stenami sa týči šikmá presklená strecha s priestorovým rámom.
// Okolo rohu vedie plochá modrá markíza na žltých valcoch (valec stojí priamo v nároží), pod ňou
// je na východnej stene presklené dvere s béžovými piliermi a žltá tabuľa „h hypernova" na
// tmavozelenom páse, pred nimi betónová plošina so stojačikmi a košmi.
// Totem pri križovatke s Tureckým radom: biely stĺp, žltá tabuľa s modrým logom a názvom, pod ňou modrý pás
// „Nákupné centrum" (podľa referenčnej fotky).
// Pôdorys 74 × 76 m podľa OSM (od r. 2010 bez zmeny). LLS diely: pás 51 × 2,8 m na severe =
// nakladacia rampa, diel 5,6 × 8,5 m (3,3 m) na parkovisku = prístrešok vozíkov, pás 30 × 2,4 m
// pri južnej stene je len súčasť pôdorysu haly (nekreslí sa).
// Odhady: výška haly 9,8 m (LLS udáva 7,9…8,3 m, ale na fotke je žltý pás rovnako vysoký ako
// biely), dĺžka sklených stien 12 m, šikmá strecha nad nárožím, markíza, rampa, strešné jednotky,
// grafika plagátov na fasáde (na fotkách sú nečitateľné).
const HYPERNOVA_ID=86133744;
const HN_BLUE='#1a68a8';                 // firemná modrá – logo, nápisy, oceľová konštrukcia
const HN_YEL='#e9d468';                  // žltá farba loga na modrej doske
const HN_C_BAND=0x3f7fbb;                // modrý pás na fasáde
const HN_C_YEL=0xf0d348;                 // žltý vrchný obklad
const HN_C_WHT=0xf5f7f9;                 // biely spodný obklad
// rebrovaný plech (zvislé profile) – biely podklad, odtieň dá farba materiálu
function hnRibTex(){
  if(hnRibTex.t) return hnRibTex.t;
  const cv=texCanvas(256,256,g=>{                                        // dlaždica 4 × 4 m
    g.fillStyle='#ffffff'; g.fillRect(0,0,256,256);
    for(let i=0;i<8;i++){ const x=i*32, gr=g.createLinearGradient(x,0,x+32,0);
      gr.addColorStop(0,'rgba(0,0,0,.16)'); gr.addColorStop(.2,'rgba(255,255,255,.6)');
      gr.addColorStop(.5,'rgba(0,0,0,.02)'); gr.addColorStop(.78,'rgba(0,0,0,.1)');
      gr.addColorStop(1,'rgba(0,0,0,.19)');
      g.fillStyle=gr; g.fillRect(x,0,32,256); }
    for(let i=0;i<2400;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.022)':'rgba(255,255,255,.05)';
      g.fillRect(Math.random()*256,Math.random()*256,2,3); }              // mastnota a poryvy
    for(const y of [0,128]){ g.fillStyle='rgba(0,0,0,.05)'; g.fillRect(0,y,256,1.4); }
  });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return hnRibTex.t=t;
}
// sklo s rámom: cols × rows polí, frame farba rámu, base podklad pri zemi
function hnGlassTex(cols,rows,frame,base){
  const k=cols+'x'+rows+'x'+(frame||'')+(base||''); hnGlassTex.m=hnGlassTex.m||{}; if(hnGlassTex.m[k]) return hnGlassTex.m[k];
  const cv=texCanvas(72*cols,72*rows,(g,W,H)=>{
    const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'#a6c4e2'); gr.addColorStop(.34,'#4f83b8');
    gr.addColorStop(.74,'#2f5f92'); gr.addColorStop(1,'#20405f'); g.fillStyle=gr; g.fillRect(0,0,W,H);
    g.fillStyle='rgba(255,255,255,.13)';                                  // šikmý odlesk
    for(let i=0;i<cols;i++){ const x=W*i/cols, w=W/cols;
      g.beginPath(); g.moveTo(x+w*.05,H); g.lineTo(x+w*.30,H); g.lineTo(x+w*.62,0); g.lineTo(x+w*.37,0); g.fill(); }
    for(let i=0;i<cols;i++) for(let j=0;j<rows;j++)                              // v noci svieti ako vnútro obchodu
      facWinMark(g,W*i/cols,H*.86*j/rows,W/cols,H*.86/rows,true);
    g.strokeStyle=frame||'rgba(228,234,240,.92)'; g.lineWidth=Math.max(2,W/cols*.05);
    for(let i=0;i<=cols;i++){ const x=W*i/cols; g.beginPath(); g.moveTo(x,0); g.lineTo(x,H*.86); g.stroke(); }
    for(let j=1;j<rows;j++){ const y=H*.86*j/rows; g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); }
    if(base){ g.fillStyle=base; g.fillRect(0,H*.86,W,H*.14); }
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=4; return hnGlassTex.m[k]=t;
}
// svetlá výplň nárožia: sklo, v ktorom je vidno konštrukciu a oblohu (nie tmavé zrkadlové sklo)
function hnPaleTex(cols,rows){
  const k=cols+'x'+rows; hnPaleTex.m=hnPaleTex.m||{}; if(hnPaleTex.m[k]) return hnPaleTex.m[k];
  const cv=texCanvas(80*cols,80*rows,(g,W,H)=>{
    const gr=g.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,'#e6eef4'); gr.addColorStop(.34,'#c9d9e6'); gr.addColorStop(.66,'#e0e0d3'); gr.addColorStop(1,'#ccd3cd');
    g.fillStyle=gr; g.fillRect(0,0,W,H);
    for(let i=0;i<cols;i++){ const x=W*i/cols, w=W/cols;                       // šikmý odlesk v každom poli
      g.fillStyle='rgba(255,255,255,.34)';
      g.beginPath(); g.moveTo(x+w*.10,H); g.lineTo(x+w*.34,H); g.lineTo(x+w*.66,0); g.lineTo(x+w*.42,0); g.fill(); }
    for(let i=0;i<cols;i++) for(let j=0;j<rows;j++) facWinMark(g,W*i/cols,H*j/rows,W/cols,H/rows,true);
    g.strokeStyle='rgba(26,104,168,.75)'; g.lineWidth=Math.max(2,W/cols*.055);   // tenké modré rámy
    for(let i=0;i<=cols;i++){ const x=W*i/cols; g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); }
    for(let j=0;j<=rows;j++){ const y=H*j/rows; g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); } });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=4; return hnPaleTex.m[k]=t;
}
// platná doska s vykresleným plátnom (transp = priehľadné pozadie, dpi = rozlíšenie)
function hnCanvasPlane(w,h,draw,transp,dpi){
  const t=new THREE.CanvasTexture(texCanvas(Math.round(w*(dpi||96)),Math.round(h*(dpi||96)),draw)); t.anisotropy=4;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({ map:t, side:THREE.DoubleSide, alphaTest:transp? .45 : 0 }));
  m.receiveShadow=true; return m;      // nápis tesne pri stene – tieň by kreslil obdĺžnik na fasáde
}
// osemcípa hviezdica (logo): n cípov, oneskorené otočenie pre nepravidelný tvar
function hnStar(g,x,y,r,col,rot,n){
  g.beginPath();
  for(let i=0;i<n*2;i++){ const a=(rot||0)-Math.PI/2+i*Math.PI/n, rr=i%2? r*.38 : r;
    const px=x+Math.cos(a)*rr, py=y+Math.sin(a)*rr; i? g.lineTo(px,py) : g.moveTo(px,py); }
  g.closePath(); g.fillStyle=col; g.fill();
}
// logo: modrá doska s žltým „h" a hviezdou (na fotke je doska o málo na výšku)
function hnMarkPlane(w,h){
  return hnCanvasPlane(w,h,(g,W,H)=>{
    g.fillStyle=HN_BLUE; g.fillRect(0,0,W,H);
    const fh=H*.84, cx=W*.575, cy=H*.855;
    g.textAlign='center'; g.textBaseline='alphabetic';
    g.font=`800 ${Math.round(fh)}px "Trebuchet MS", Verdana, sans-serif`;
    g.fillStyle=HN_YEL; g.fillText('h',cx,cy,W*.7);
    hnStar(g,cx-fh*.29,cy-fh*.63,fh*.30,HN_YEL,-.3,7);
    hnStar(g,cx+fh*.28,cy-fh*.74,fh*.12,HN_YEL,.2,6);
  });
}
// nápis „hypernova" malými písmenami (priehľadné pozadie – lepi sa na žltú stenu)
function hnWordPlane(w,h,col){
  return hnCanvasPlane(w,h,(g,W,H)=>{
    g.textAlign='center'; g.textBaseline='middle'; let s=H;
    do{ g.font=`700 ${Math.round(s)}px "Trebuchet MS", Verdana, sans-serif`; s-=2; }
    while(g.measureText('hypernova').width>W*.95 && s>8);
    g.fillStyle='rgba(0,0,0,.2)'; g.fillText('hypernova',W/2+s*.02,H*.55+s*.03,W*.97);
    g.fillStyle=col||HN_BLUE; g.fillText('hypernova',W/2,H*.52,W*.97);
  },true,140);
}
function buildHypernova(){
  const b=WORLD.buildings.find(q=>q.id===HYPERNOVA_ID); if(!b) return;
  const P=b.pts, N=P.length;
  let g0=1e9, gs=0; for(const p of P){ const gy=groundH(p.x,p.z); g0=Math.min(g0,gy); gs+=gy; }
  const gA=gs/N;                                          // priemerný terén okolo haly
  const roofY=gA+9.8, bandY=gA+4.35, bandT=bandY+.62;     // koruna, spodok a vrch modrého pásu
  const ZS=-967.8, ZN=-1043.8, XE=-116.0;              // južná/severná/východná stena; vchod je v nároží J × V
  const westX=z=> z>-976 ? -189.15 : (z>-1002.8 ? -184.6 : -189.3);
  const PANEL=4;
  b.yT=roofY; b.yG=g0;
  const rib=hnRibTex();
  const M=(c,extra)=>{ const m=new THREE.MeshLambertMaterial(Object.assign({ color:c, side:THREE.DoubleSide },extra||{})); m.userData.shared=true; return m; };
  const yelM=M(HN_C_YEL,{ map:rib }), whtM=M(HN_C_WHT,{ map:rib });
  const bandM=M(HN_C_BAND), capM=M(0xb9c0c6), roofM=M(0x7c8288);
  const steelM=M(0x9aa1a7,{ side:THREE.FrontSide }), concM=M(0x9c9a94,{ side:THREE.FrontSide });
  const darkM=M(0x2a3036,{ side:THREE.FrontSide }), greenM=M(0x2f5d3a,{ side:THREE.FrontSide });
  const blueSol=M(HN_C_BAND,{ side:THREE.FrontSide }), colM=M(0xd6ba3c,{ side:THREE.FrontSide });
  const wallQuad=(a,c,y0,y1,mat,off,us,vs)=>{                       // stena medzi dvoma bodmi pôdorysu
    const dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<.05) return null;
    const nx=dz/L, nz=-dx/L, ax=a.x+nx*off, az=a.z+nz*off, cx=c.x+nx*off, cz=c.z+nz*off, v=vs||(y1-y0)/PANEL;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([cx,y0,cz, ax,y0,az, ax,y1,az, cx,y1,cz],3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute([nx,0,nz,nx,0,nz,nx,0,nz,nx,0,nz],3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, us||L/PANEL,0, us||L/PANEL,v, 0,v],2));
    geo.setIndex([0,1,2,0,2,3]);
    const m=new THREE.Mesh(geo,mat); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; };
  const q=(ax,az,bx,bz,y0,y1,mat,off)=>wallQuad({ x:ax, z:az },{ x:bx, z:bz },y0,y1,mat,off);
  const box=(x0,x1,z0,z1,y0,y1,mat)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0),mat);
    m.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; };
  const mk=(geo,mat,x,y,z,rotY)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.rotation.y=rotY||0;
    m.receiveShadow=true; scene.add(m); return m; };
  // svietidlo na ramienku (nasvecuje nápis): držiak, rameno, hlava
  const lampArmG=new THREE.BoxGeometry(.08,.08,.5); lampArmG.userData.shared=true;
  const lampHeadG=new THREE.BoxGeometry(.38,.16,.24); lampHeadG.userData.shared=true;
  const lamp=(x,y,z,rotY,len,par)=>{ const L=len||.5, G=new THREE.Group(); G.position.set(x,y,z); G.rotation.y=rotY||0;
    const arm=new THREE.Mesh(lampArmG,darkM); arm.scale.z=L/.5; arm.position.set(0,0,L/2); G.add(arm);
    const head=new THREE.Mesh(lampHeadG,darkM); head.position.set(0,-.12*L,L+.02); head.rotation.x=.55; head.castShadow=true; G.add(head);
    (par||scene).add(G); return G; };
  // --- plášť haly: biely spodný pás, modrý pás, žltý vrchný pás, sivá obruba koruny ---
  // (južnú stenu staviám osobitne, aby nad vchodom mohla presahovať)
  const facade=(a,c,top)=>{
    const ga=Math.min(groundH(a.x,a.z),groundH(c.x,c.z));
    wallQuad(a,c,ga-.6,bandY,whtM,0);
    wallQuad(a,c,bandY,bandT,bandM,.03);
    wallQuad(a,c,bandT,top-.3,yelM,0);
    wallQuad(a,c,top-.3,top+.04,capM,.07);
  };
  const zSouth=x=> -967.6 + (x+189.1)/68.8*(-0.6);          // južná stena je o málo šikmá
  const southWall=(xW,xE,top)=> facade({ x:xE, z:zSouth(xE) },{ x:xW, z:zSouth(xW) },top);
  for(let i=0;i<N;i++){
    const a=P[i], c=P[(i+1)%N];
    if(Math.abs((a.z+c.z)/2-ZS)<1.2) continue;
    facade(a,c,roofY);
  }
  southWall(-189.1,-174,roofY);
  southWall(-174,-148,roofY);
  southWall(-148,-120.3,roofY);
  { const sh=new THREE.Shape(P.map(p=>new THREE.Vector2(p.x,-p.z)));   // rovná strecha podľa pôdorysu
    const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),roofM); m.rotation.x=-Math.PI/2; m.position.y=roofY-.04;
    m.receiveShadow=true; scene.add(m); }
  // --- okná a dvere v bielom páse (malé okná pod modrým pásom, modré dvere) ---
  { const wt=new THREE.CanvasTexture(texCanvas(240,90,(g,W,H)=>{
      const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'#8fa9c0'); gr.addColorStop(.5,'#3f5e7c'); gr.addColorStop(1,'#25384c');
      g.fillStyle=gr; g.fillRect(0,0,W,H);
      g.fillStyle='rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(W*.1,H); g.lineTo(W*.34,H); g.lineTo(W*.6,0); g.lineTo(W*.36,0); g.fill();
      g.strokeStyle='#c3cbd2'; g.lineWidth=7; g.strokeRect(3,3,W-6,H-6);
      g.beginPath(); g.moveTo(W*.5,3); g.lineTo(W*.5,H-3); g.stroke();
      facWinMark(g,6,6,W-12,H-12,true); }));
    wt.anisotropy=4;
    const wMat=new THREE.MeshLambertMaterial({ map:wt, side:THREE.DoubleSide }); wMat.userData.shared=true;
    const wGeo=new THREE.PlaneGeometry(2.5,.95); wGeo.userData.shared=true;
    const dt=new THREE.CanvasTexture(texCanvas(120,220,(g,W,H)=>{
      g.fillStyle='#1c6bb0'; g.fillRect(0,0,W,H);
      g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(0,0,3,H); g.fillRect(W-3,0,3,H); g.fillRect(0,H-3,W,3);
      g.fillStyle='rgba(255,255,255,.2)'; g.fillRect(W*.12,H*.08,W*.24,H*.3);
      g.fillStyle='#c9d2da'; g.fillRect(W*.72,H*.52,W*.07,H*.14); }));
    dt.anisotropy=4;
    const dMat=new THREE.MeshLambertMaterial({ map:dt, side:THREE.DoubleSide }); dMat.userData.shared=true;
    const dGeo=new THREE.PlaneGeometry(1.25,2.3); dGeo.userData.shared=true;
    const wy=bandY-.62;                                        // stred okien tesne pod modrým pásom
    for(const x of [-186,-180.6,-157,-149,-141,-133.5]) mk(wGeo,wMat,x,wy,zSouth(x)+.09,0);
    for(const z of [-990,-1006,-1022,-1036]) mk(wGeo,wMat,XE+.09,wy,z,Math.PI/2);
    for(const z of [-990,-1010,-1030]) mk(wGeo,wMat,westX(z)-.09,wy,z,-Math.PI/2);
    const dy0=gA-.35;
    mk(dGeo,dMat,-183.5,dy0+1.15,zSouth(-183.5)+.1,0);
    mk(dGeo,dMat,-134,dy0+1.15,zSouth(-134)+.1,0);
    for(const z of [-996,-1032]) mk(dGeo,dMat,XE+.1,dy0+1.15,z,Math.PI/2);
    mk(dGeo,dMat,westX(-1016)-.1,dy0+1.15,-1016,-Math.PI/2); }
  // --- plagáty: tri v bielom páse pri vstupe, jeden bilbord v žltom páse (grafika je nečitateľná) ---
  { const pt=new THREE.CanvasTexture(texCanvas(150,210,(g,W,H)=>{
      g.fillStyle='#b5262e'; g.fillRect(0,0,W,H); g.fillStyle='#f2efe9'; g.fillRect(6,6,W-12,H-12);
      const gr=g.createLinearGradient(0,0,W,H); gr.addColorStop(0,'#e8b9b2'); gr.addColorStop(.55,'#d5dee6'); gr.addColorStop(1,'#eee6d2');
      g.fillStyle=gr; g.fillRect(12,12,W-24,H-24);
      g.fillStyle='rgba(180,40,46,.55)'; g.beginPath(); g.arc(W*.62,H*.32,W*.2,0,Math.PI*2); g.fill();
      g.fillStyle='rgba(90,110,130,.35)'; g.fillRect(W*.16,H*.6,W*.5,H*.14); g.fillRect(W*.16,H*.78,W*.34,H*.1); }));
    pt.anisotropy=4;
    const pMat=new THREE.MeshLambertMaterial({ map:pt, side:THREE.DoubleSide }); pMat.userData.shared=true;
    const pGeo=new THREE.PlaneGeometry(1.05,1.5); pGeo.userData.shared=true;
    for(const x of [-152.6,-151.2,-149.8]) mk(pGeo,pMat,x,gA+2.1,zSouth(x)+.12,0);
    const bt=new THREE.CanvasTexture(texCanvas(420,260,(g,W,H)=>{
      g.fillStyle='#eceae6'; g.fillRect(0,0,W,H);
      const gr=g.createLinearGradient(0,0,W,0); gr.addColorStop(0,'#dfe6ee'); gr.addColorStop(.6,'#f4efe2'); gr.addColorStop(1,'#e9e3d2');
      g.fillStyle=gr; g.fillRect(8,8,W-16,H-16);
      g.fillStyle='rgba(70,90,115,.3)'; g.beginPath(); g.arc(W*.28,H*.42,W*.16,0,Math.PI*2); g.fill();
      g.fillStyle='rgba(120,95,60,.28)'; g.fillRect(W*.16,H*.66,W*.26,H*.16);
      g.fillStyle='#c8a02c'; g.fillRect(W*.52,H*.18,W*.4,H*.14);
      g.fillStyle='#b5262e'; g.fillRect(W*.52,H*.42,W*.4,H*.2);
      g.fillStyle='rgba(70,90,110,.4)'; g.fillRect(W*.52,H*.72,W*.3,H*.08); }));
    bt.anisotropy=4;
    const bbMat=new THREE.MeshLambertMaterial({ map:bt, side:THREE.DoubleSide }); bbMat.userData.shared=true;
    const bbGeo=new THREE.PlaneGeometry(4.2,2.6); bbGeo.userData.shared=true;
    mk(bbGeo,bbMat,-181.5,gA+6.9,zSouth(-181.5)+.14,0);
    mk(bbGeo,bbMat,XE+.14,gA+6.9,-1016,Math.PI/2); }
  // --- južná fasáda: logo a názov (vpravo od vstupu), lampy na ramienkach ---
  { const yC=(bandT+roofY)/2;
    const lg=hnMarkPlane(4.4,5.2); lg.position.set(-147,yC+.1,zSouth(-147)+.18); scene.add(lg);
    const wm=hnWordPlane(13,2.4); wm.position.set(-133.5,yC+.3,zSouth(-133.5)+.18); scene.add(wm);
    for(let i=0;i<4;i++) lamp(-139+i*3.7,yC+1.9,zSouth(-139+i*3.7)+.3,0);
    const e1=hnMarkPlane(4.4,5.2); e1.rotation.y=Math.PI/2; e1.position.set(XE+.18,yC+.1,-1006); scene.add(e1);
    const e2=hnWordPlane(13,2.4); e2.rotation.y=Math.PI/2; e2.position.set(XE+.18,yC+.3,-993); scene.add(e2);
    for(let i=0;i<4;i++) lamp(XE+.3,yC+1.9,-999+i*3.5,Math.PI/2);
    const w1=hnWordPlane(12.5,2.1); w1.rotation.y=-Math.PI/2; w1.position.set(westX(-1020)-.18,yC+.2,-1020); scene.add(w1);
    const w2=hnMarkPlane(3.6,4.3); w2.rotation.y=-Math.PI/2; w2.position.set(westX(-1035)-.18,yC+.1,-1035); scene.add(w2); }
  // --- nárožie: presklená „veža“ 12 × 12 m s pultovou strechou (podľa fotiek) ---
  // Najvyššia je pri rohu a pozdĺž východnej steny (z Tureckého radu je vrch vodorovný), smerom na západ
  // strecha klesá – južná stena je preto lichobežník so šikmou hornou hranou. Pomery z fotky (vzťažené na šírku
  // veže nad markízou): vrch pri rohu ≈ 1,04 × šírka, nízky koniec ≈ 0,75 × šírka; logo ≈ 0,55 × šírka v strede steny.
  const SCR=12, scrBot=gA+6.1, Hc=bandY+12.45, Hl=bandY+9.05, oH=1.5, ZE=ZS-SCR/2;
  const glassSc=M(0xffffff,{ map:hnPaleTex(5,3) });               // výplň nárožia (v noci svieti)
  const glassEn=M(0xffffff,{ map:hnGlassTex(6,1,HN_BLUE) });      // modré sklo vstupnej steny
  const barU=new THREE.BoxGeometry(.18,1,.18); barU.userData.shared=true;     // jednotkové tyče (natiahnu sa scale)
  const barX=new THREE.BoxGeometry(1,.18,.18); barX.userData.shared=true;
  const dg=new THREE.BoxGeometry(1,.15,.15); dg.userData.shared=true;
  // štvoruholník v rovine xy skupiny (ľavý dolný, pravý dolný, pravý horný, ľavý horný); UV podľa celej výšky výplne
  const trap=(x0,x1,ya0,yb0,ya1,yb1,z,mat,G)=>{ const vH=Hc-oH-scrBot, U=x=>(x+SCR/2)/SCR, V=y=>(y-scrBot)/vH;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([x0,ya0,z, x1,yb0,z, x1,yb1,z, x0,ya1,z],3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([U(x0),V(ya0), U(x1),V(yb0), U(x1),V(yb1), U(x0),V(ya1)],2));
    geo.setIndex([0,1,2,0,2,3]); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; G.add(m); return m; };
  const rod=(G,x0,y0,x1,y1,z,geo)=>{ const m=new THREE.Mesh(geo||barX,blueSol), L=Math.hypot(x1-x0,y1-y0);   // tyč medzi dvoma bodmi v rovine steny
    m.scale.x=L; m.position.set((x0+x1)/2,(y0+y1)/2,z); m.rotation.z=Math.atan2(y1-y0,x1-x0); m.castShadow=true; G.add(m); };
  // jedna stena nárožia: os je stred steny, rotY otočí sklo smerom od fasády, side ukazuje ku rohu, slope = šikmý vrch
  const cornerWall=(cx,cz,rotY,side,slope)=>{
    const G=new THREE.Group(); G.position.set(cx,0,cz); G.rotation.y=rotY; scene.add(G);
    const top=x=> slope? Hl+(Hc-Hl)*(side*x+SCR/2)/SCR : Hc, xa=-SCR/2, xb=SCR/2;
    // spodok otvoreného rámu: pri šikmej stene vodorovne nad logom (nad ním je na fotke trojuholník s výstuhami), inak pás oH pod vrchom
    const ob=x=> slope? Hl : top(x)-oH;
    trap(xa,xb, scrBot,scrBot, ob(xa),ob(xb), .45, glassSc, G);                    // výplň; hore ostáva otvorený rám
    for(let i=0;i<=4;i++){ const x=xa+SCR*i/4, h=top(x)-scrBot, m=new THREE.Mesh(barU,blueSol);   // zvislé stĺpiky
      m.scale.y=h; m.position.set(x,scrBot+h/2,.56); m.castShadow=true; G.add(m); }
    const yLow=Math.min(ob(xa),ob(xb));
    for(let j=0;j<3;j++) rod(G,xa,scrBot+(yLow-scrBot)*j/3,xb,scrBot+(yLow-scrBot)*j/3,.56);    // vodorovné priečle
    rod(G,xa,ob(xa),xb,ob(xb),.56); rod(G,xa,top(xa),xb,top(xb),.56);              // spodok a vrch otvoreného rámu
    for(let i=0;i<4;i++){ const x0=xa+SCR*i/4, x1=x0+SCR/4, up=i%2===0;            // výstuhy v otvorenom ráme (cik-cak)
      if(top(up? x1 : x0)-ob(up? x1 : x0)<.3) continue;                            // pri nízkom konci šikmej steny nie je miesto
      rod(G,x0,up? ob(x0) : top(x0),x1,up? top(x1) : ob(x1),.5,dg); }
    const lgS=6.6, lgTop=Hl-.2, lx=side*.3;
    const p=hnMarkPlane(lgS,lgS); p.position.set(lx,lgTop-lgS/2,.8); G.add(p);       // logo v strede steny, tesne pod nízkym koncom strechy
    for(let i=0;i<5;i++) lamp(lx-2.6+i*1.3,lgTop+.15,.75,0,1.1,G);                  // svietidlá nad logom (fotka)
    const roh=new THREE.Mesh(barU,blueSol); roh.scale.set(1.7,Hc-scrBot,1.7);        // rohový stĺp cez celú výšku
    roh.position.set(side*SCR/2,(scrBot+Hc)/2,.5); roh.castShadow=true; G.add(roh);
    return G; };
  cornerWall(XE-SCR/2,ZS,0,1,true);        // južná strana nárožia – hľadí na parkovisko, vrch stúpa k rohu
  cornerWall(XE,ZE,Math.PI/2,-1,false);    // východná strana nárožia – hľadí na Turecký rad, vrch vodorovný
  // zadné steny nad strechou haly (severná ako lichobežník, západná po nízky koniec) – veža je uzavretá
  { const xw=XE-SCR, xe=XE+.45, zn=ZS-SCR, zs=ZS+.45;
    const N=new THREE.Group(); N.position.set(XE-SCR/2,0,zn); scene.add(N);
    trap(-SCR/2,SCR/2, roofY,roofY, Hl,Hc, 0, glassSc, N);
    rod(N,-SCR/2,Hl,SCR/2,Hc,0); for(let i=0;i<=4;i++){ const x=-SCR/2+SCR*i/4, h=Hl+(Hc-Hl)*i/4-roofY, m=new THREE.Mesh(barU,blueSol);
      m.scale.y=h; m.position.set(x,roofY+h/2,0); N.add(m); }
    const W=new THREE.Group(); W.position.set(xw,0,ZE); W.rotation.y=Math.PI/2; scene.add(W);
    trap(-SCR/2,SCR/2, roofY,roofY, Hl,Hl, 0, glassSc, W); rod(W,-SCR/2,Hl,SCR/2,Hl,0);
    // pultová strecha: sklo a priestorový rám, od východnej hrany (Hc) k západnej (Hl)
    const trTex=(g,W2,H2)=>{ g.strokeStyle='#4f7ba9'; g.lineWidth=Math.max(2,W2/70);
      for(let i=0;i<=6;i++){ const x=W2*i/6; g.beginPath(); g.moveTo(x,0); g.lineTo(x,H2); g.stroke(); }
      for(let j=0;j<=6;j++){ const y=H2*j/6; g.beginPath(); g.moveTo(0,y); g.lineTo(W2,y); g.stroke(); }
      g.lineWidth=Math.max(1,W2/150);
      for(let i=0;i<6;i++) for(let j=0;j<6;j++){ g.beginPath(); g.moveTo(W2*i/6,H2*j/6); g.lineTo(W2*(i+1)/6,H2*(j+1)/6); g.stroke(); }
      g.lineWidth=Math.max(4,W2/40); g.strokeRect(g.lineWidth/2,g.lineWidth/2,W2-g.lineWidth,H2-g.lineWidth); };
    const trM=hnCanvasPlane(4,4,trTex,true,90).material; trM.userData.shared=true;
    const roofQ=(mat,dy)=>{ const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute([xe,Hc+dy,zs, xe,Hc+dy,zn, xw,Hl+dy,zn, xw,Hl+dy,zs],3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1],2));
      geo.setIndex([0,2,1,0,3,2]); geo.computeVertexNormals();
      const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; scene.add(m); return m; };
    roofQ(glassSc,0); roofQ(trM,.08); }
  // --- markíza okolo rohu: modrá rímsa na žltých valcoch, zastrešuje vchod z oboch strán ---
  { const D=4.3, top=bandY-.02, xW=XE-13.5, xF=XE+D, zN=ZS-14;
    box(xW,xF,ZS,ZS+D,top-.34,top,capM);                          // doska popri južnej stene cez nárožie
    box(XE,xF,zN,ZS,top-.34,top,capM);                            // doska popri východnej stene
    box(xW,xF,ZS+D,ZS+D+.16,top-.72,top,bandM);                   // modrá rímsa po obvode
    box(xF,xF+.16,zN,ZS+D,top-.72,top,bandM);
    box(xW-.16,xW,ZS,ZS+D,top-.72,top,bandM);
    box(XE,xF,zN-.16,zN,top-.72,top,bandM);
    const colG=new THREE.CylinderGeometry(.27,.3,top-.34-(gA-.4),10); colG.userData.shared=true;
    const col=(x,z)=>{ const c=new THREE.Mesh(colG,colM);
      c.position.set(x,(gA-.4+top-.34)/2,z); c.castShadow=true; scene.add(c); };
    col(xF-.7,ZS+D-.7);                                           // valec priamo v nároží (fotka)
    for(const x of [xW+.9,XE-7.5,XE-1.4]) col(x,ZS+D-.7);
    for(const z of [ZS-5.5,ZS-9.6,zN+.9]) col(xF-.7,z);
    const cbb={ pts:[[-.7,-.7],[.7,-.7],[.7,.7],[-.7,.7]].map(([a,b])=>({ x:xF-.7+a, z:ZS+D-.7+b })),
      cx:xF-.7, cz:ZS+D-.7, area:2, levels:0, type:'hypernova', noRender:true, id:-7911, rad:1.1 };
    WORLD.buildings.push(cbb); WORLD.bldGrid.add(cbb.cx,cbb.cz,cbb); }
  // --- presklený vstup na východnej stene: stena s modrým rámom, dvere, tabuľa nad dverami ---
  { const zA=ZS-11.2, zB=ZS-1.4, y0=gA-.3, y1=gA+3.0;
    q(XE,zA,XE,zB,y0,y1,glassEn,0);                                // normála ukazuje na východ
    const pilM=M(0xd9d4c7,{ side:THREE.FrontSide });
    for(const z of [zA-.4,zB+.4]) box(XE-.15,XE+.62,z-.55,z+.55,y0,y1+.3,pilM);
    const dr=hnCanvasPlane(6.4,2.45,(g,W,H)=>{
      const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'#9dc0e2'); gr.addColorStop(.6,'#3d6d9d'); gr.addColorStop(1,'#234467');
      g.fillStyle=gr; g.fillRect(0,0,W,H);
      g.fillStyle='rgba(255,255,255,.15)'; g.beginPath(); g.moveTo(W*.08,H); g.lineTo(W*.40,H); g.lineTo(W*.66,0); g.lineTo(W*.34,0); g.fill();
      g.fillStyle='rgba(14,22,30,.5)'; g.fillRect(W*.06,H*.08,W*.36,H*.9); g.fillRect(W*.58,H*.08,W*.36,H*.9);
      g.strokeStyle=HN_BLUE; g.lineWidth=Math.max(4,W*.014); g.strokeRect(W*.04,H*.05,W*.92,H*.93);
      for(const x of [W*.25,W*.5,W*.75]){ g.beginPath(); g.moveTo(x,H*.05); g.lineTo(x,H*.98); g.stroke(); }
      g.fillStyle='#c9d2da'; g.fillRect(W*.44,H*.42,W*.014,H*.3); g.fillRect(W*.55,H*.42,W*.014,H*.3); });
    dr.rotation.y=Math.PI/2; dr.position.set(XE+.2,y0+1.25,ZE); scene.add(dr);
    box(XE-.1,XE+.16,zA-.4,zB+.4,y1+.05,y1+1.45,greenM);           // tmavozelený pás nad dverami (fotka)
    const sb=hnCanvasPlane(4.9,.74,(g,W,H)=>{
      g.fillStyle='#1f5b46'; g.fillRect(0,0,W,H);
      g.fillStyle='#e6c843'; g.fillRect(W*.03,H*.14,W*.94,H*.72);
      g.fillStyle=HN_BLUE; g.fillRect(W*.055,H*.22,W*.11,H*.56);
      g.textAlign='center'; g.textBaseline='middle';
      hnStar(g,W*.092,H*.40,H*.16,HN_YEL,-.3,7);
      g.font=`800 ${Math.round(H*.44)}px "Trebuchet MS", Verdana, sans-serif`; g.fillStyle=HN_YEL;
      g.fillText('h',W*.11,H*.62);
      g.textAlign='left'; g.font=`700 ${Math.round(H*.5)}px "Trebuchet MS", Verdana, sans-serif`; g.fillStyle=HN_BLUE;
      g.fillText('hypernova',W*.19,H*.5,W*.76); });
    sb.rotation.y=Math.PI/2; sb.position.set(XE+.2,y1+.78,ZE); scene.add(sb); }
  // --- pred vchodom betónová plošina, stojačiky a koše ---
  { const xF=XE+7.4, zN=ZS-16;
    box(XE-.2,xF,zN,ZS+.4,gA-.45,gA+.1,concM);
    const bolG=new THREE.CylinderGeometry(.14,.17,.85,8); bolG.userData.shared=true;
    const bolM=M(0xe8e8e4,{ side:THREE.FrontSide });
    for(const z of [ZS-2.2,ZS-6.6,ZS-11,ZS-15.2]){ const b=new THREE.Mesh(bolG,bolM);
      b.position.set(xF-1,groundH(xF-1,z)+.42,z); b.castShadow=true; scene.add(b); }
    const binG=new THREE.BoxGeometry(.9,1.05,.75); binG.userData.shared=true;
    const binM=M(0x26548f,{ side:THREE.FrontSide });
    for(const z of [ZS-.9,ZS-11.8]){ const b=new THREE.Mesh(binG,binM);
      b.position.set(XE+1.2,groundH(XE+1.2,z)+.55,z); b.castShadow=true; scene.add(b); } }
  // --- prístrešok vozíkov na parkovisku (LLS diel 5,6 × 8,5 m, 3,3 m) ---
  { const xW=-164.2, xE=-158.6, zA=-964.2, zB=-955.7, tY=gA+3.3;
    box(xW,xE,zA,zB,tY-.2,tY,capM);
    box(xW,xE,zB,zB+.14,tY-.6,tY,bandM);
    box(xW-.14,xW,zA,zB,tY-.6,tY,bandM);
    box(xE,xE+.14,zA,zB,tY-.6,tY,bandM);
    const pG=new THREE.CylinderGeometry(.16,.18,tY-.2-(gA-.4),8); pG.userData.shared=true;
    for(const x of [xW+.3,xE-.3]) for(const z of [zA+.5,zB-.5]){ const c=new THREE.Mesh(pG,colM);
      c.position.set(x,(gA-.4+tY-.2)/2,z); c.castShadow=true; scene.add(c); } }
  // --- sever: betónová nakladacia rampa s prístreškom a sekčnými vratami (LLS pás 51 m) ---
  { const x0=-180, x1=-129, zA=-1043.7, zB=-1046.7;
    let dg=1e9; for(const [x,z] of [[x0,zA],[x1,zA],[x0,zB],[x1,zB]]) dg=Math.min(dg,groundH(x,z));
    box(x0,x1,zA,zB,dg-.5,dg+1.30,concM);
    box(x0,x1,zB-.14,zB,dg+1.15,dg+1.90,bandM);
    const cy=gA+5.2;
    box(x0-1,x1+1,zB-.6,zA,cy,cy+.26,capM);
    for(let x=x0+3;x<=x1-2;x+=7){ const z=zB-.3, gz=groundH(x,z);
      const p=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,cy-gz,6),steelM); p.position.set(x,(gz+cy)/2,z); p.castShadow=true; scene.add(p); }
    for(const x of [-172,-158.5,-145,-133]){                              // sekčné vráta
      const d=hnCanvasPlane(3.4,3.2,(g,W,H)=>{ g.fillStyle='#dde2e6'; g.fillRect(0,0,W,H);
        g.fillStyle='rgba(0,0,0,.11)'; for(let y=0;y<H;y+=H/11) g.fillRect(0,y,W,Math.max(1,H*.01));
        g.fillStyle='#2a3036'; g.fillRect(0,0,W,H*.05); g.fillStyle='#9aa1a7'; g.fillRect(0,H*.92,W,H*.08); });
      d.rotation.y=Math.PI; d.position.set(x, dg+1.30+1.62, zA-.06); scene.add(d); }
    const pd=hnCanvasPlane(1.2,2.2,(g,W,H)=>{ g.fillStyle='#cfd5da'; g.fillRect(0,0,W,H);
      g.fillStyle='#3a4148'; g.fillRect(W*.12,H*.1,W*.76,H*.5); g.fillStyle='#8f9aa4'; g.fillRect(W*.6,H*.72,W*.06,H*.16); });
    pd.rotation.y=Math.PI; pd.position.set(-176.5, dg+1.30+1.12, zA-.06); scene.add(pd);
    { const lx=-124.5, lz=zA-.14;                                         // obslužný rebrík na strechu
      const lad=new THREE.Mesh(new THREE.BoxGeometry(.5,roofY-dg,.07),steelM); lad.position.set(lx,(dg+roofY)/2,lz); lad.castShadow=true; scene.add(lad);
      const hoopG=new THREE.TorusGeometry(.36,.035,4,10,Math.PI); hoopG.userData.shared=true;
      for(let y=dg+1.4;y<roofY-.5;y+=1.15){ const t=new THREE.Mesh(hoopG,steelM); t.position.set(lx,y,lz); t.rotation.x=-Math.PI/2; scene.add(t); } }
    for(const x of [-186,-167,-152,-139]){                                // mriežky technického zázemia
      const l=hnCanvasPlane(2.2,.85,(g,W,H)=>{ g.fillStyle='#1b2025'; g.fillRect(0,0,W,H);
        g.fillStyle='#565f68'; for(let y=H*.15;y<H*.9;y+=H*.18) g.fillRect(W*.04,y,W*.92,H*.07); });
      l.rotation.y=Math.PI; l.position.set(x, gA+6.6, ZN-.08); scene.add(l); } }
  // --- strecha: vzduchotechnika, komíny, stožiare ---
  { for(const [x,z,w,d,h] of [[-176,-1030,3.6,2.2,1.2],[-152,-1016,3.2,2.0,1.1],[-166,-995,3.0,1.9,1.0],[-134,-1008,3.4,2.1,1.15],[-143,-980,2.6,1.7,.95]]){
      const m=box(x-w/2,x+w/2,z-d/2,z+d/2,roofY,roofY+h,M(0x8d9399,{ side:THREE.FrontSide }));
      box(x-w*.35,x+w*.35,z-d*.35,z+d*.35,roofY+h,roofY+h+.12,steelM); }
    for(const [x,z] of [[-172,-1041],[-131,-1041.5]]){
      const m=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,6.5,6),steelM); m.position.set(x,roofY+3.25,z); m.castShadow=true; scene.add(m);
      box(x-.6,x+.6,z-.6,z+.6,roofY,roofY+.14,concM); }
    for(const [x,z] of [[-158,-1035],[-146,-1027],[-160,-1005]]){
      const m=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,1.4,6),steelM); m.position.set(x,roofY+.7,z); m.castShadow=true; scene.add(m); } }
  // --- kontajnery v západnej nise ---
  { const lidG=new THREE.BoxGeometry(1.26,.1,1.96); lidG.userData.shared=true;
    for(const z of [-981,-984.2,-987.4]){ const x=-186.7, gz=groundH(x,z);
      box(x-.63,x+.63,z-.95,z+.95,gz,gz+1.15,greenM);
      const l=new THREE.Mesh(lidG,darkM); l.position.set(x,gz+1.2,z); l.castShadow=true; scene.add(l); } }
  // --- totem pri križovatke: biely stĺp, žltá tabuľa s logom, modrý pás „Nákupné centrum" ---
  // poloha podľa ortofota ZBGIS: trávnatý roh pri príjazdovej ceste od severnej križovatky Tureckého radu, južne od priechodu
  // (päta z tieňa a sklonu stožiara na snímke; tabuľa je natiahnutá V–Z, teda čelom k autám prichádzajúcim od križovatky)
  { const best={ x:-102.5, z:-1024 };
    if(best){ const { x, z }=best, gz=groundH(x,z);
      box(x-.8,x+.8,z-.8,z+.8,gz,gz+.3,concM);
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.3,.36,6.4,10),M(0xd6d5d0,{ side:THREE.FrontSide }));
      pole.position.set(x,gz+3.2,z); pole.castShadow=true; scene.add(pole);
      const t=new THREE.CanvasTexture(texCanvas(420,250,(g,W,H)=>{
        g.fillStyle='#e6c843'; g.fillRect(0,0,W,H*.68);
        g.fillStyle=HN_BLUE; g.textAlign='center'; g.textBaseline='alphabetic';
        g.font=`800 ${Math.round(H*.5)}px "Trebuchet MS", Verdana, sans-serif`;
        g.fillText('h',W*.16,H*.58);
        hnStar(g,W*.085,H*.24,H*.19,HN_BLUE,-.3,7);
        hnStar(g,W*.235,H*.16,H*.07,HN_BLUE,.2,6);
        g.textAlign='left'; g.font=`700 ${Math.round(H*.3)}px "Trebuchet MS", Verdana, sans-serif`;
        g.fillText('hypernova',W*.3,H*.52,W*.66);
        g.fillStyle=HN_BLUE; g.fillRect(0,H*.68,W,H*.32);
        g.fillStyle='#fff'; g.textAlign='center'; g.font=`700 ${Math.round(H*.2)}px "Trebuchet MS", Verdana, sans-serif`;
        g.fillText('Nákupné centrum',W/2,H*.885,W*.9); }));
      t.anisotropy=4;
      const fm=new THREE.MeshLambertMaterial({ map:t }); fm.userData.shared=true;
      const sd=new THREE.MeshLambertMaterial({ color:0x9aa1a7 }); sd.userData.shared=true;
      const board=new THREE.Mesh(new THREE.BoxGeometry(4.6,2.75,.3),[sd,sd,sd,sd,fm,fm]);
      board.position.set(x,gz+7.9,z); board.castShadow=true; scene.add(board);   // čelo na sever a juh
      box(x-2.3,x+2.3,z-.18,z+.18,gz+9.25,gz+9.42,sd);                    // rama nad tabuľou
      for(const s of [-1,1]) for(let i=0;i<2;i++) lamp(x-1.3+i*2.6,gz+9.56,z+s*.22,s>0? 0 : Math.PI);
      const pb={ pts:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([aq,bq])=>({ x:x+aq, z:z+bq })),
        cx:x, cz:z, area:4, levels:0, type:'hypernova', noRender:true, id:-7912, rad:1.6 };
      WORLD.buildings.push(pb); WORLD.bldGrid.add(x,z,pb); } }
}

// Pavilón A nemocnice (Nemocnica AGEL Levice, v kóde „poliklinika“) po rekonštrukcii – podľa fotiek z webu nemocnice
// (nemocnicalevice.agel.sk) a TASR: krídla so svetlosivými panelmi a pásovými oknami, predné konce krídel ako svetlosivé veže
// so stĺpcom okien, medzi nimi stred obložený drevom so zelenou stenou a nápisom POLIKLINIKA (na fotke AGEL – podľa želania
// používateľa ostáva pôvodný nápis), dole presklený parter a drevená strieška s nápisom POLIKLINIKA, na streche antény
function buildPoliklinika(){
  const b=WORLD.buildings.find(q=>q.poli); if(!b || !b.poliParts) return;
  const parts=b.poliParts.filter(L=>L.area>15).map(L=>{ let p=rdp(L.pts.concat([L.pts[0]]),.5); p.pop(); if(p.length<3 || polyArea(p)<=0) p=L.pts; return { ...L, p }; });
  if(!parts.length) return;
  let g0=1e9; for(const L of parts) for(const q of L.p) g0=Math.min(g0,groundH(q.x,q.z));
  const big=parts.filter(L=>L.area>150), cx=big.reduce((s,L)=>s+L.cx*L.area,0)/big.reduce((s,L)=>s+L.area,0), cz=big.reduce((s,L)=>s+L.cz*L.area,0)/big.reduce((s,L)=>s+L.area,0);
  // predok = smer k najbližšej zastávke „Poliklinika“ (parkovisko), inak na juh
  let fx=0, fz=1; { let bd=1e9; for(const s of WORLD.busStops||[]) if(/poliklin/i.test(s.name||'')){ const d=Math.hypot(s.x-cx,s.z-cz); if(d<bd){ bd=d; fx=s.x-cx; fz=s.z-cz; } }
    const l=Math.hypot(fx,fz)||1; fx/=l; fz/=l; }
  const dep=p=>(p.x-cx)*fx+(p.z-cz)*fz; let dMax=-1e9; for(const L of parts) for(const q of L.p) dMax=Math.max(dMax,dep(q));
  // stredná časť vpredu = najnižšia veľká časť, ktorej predná hrana je pri dMax
  const mid=big.filter(L=>L.p.some(q=>dep(q)>dMax-6)).reduce((m,L)=>!m || L.h<m.h? L : m, null);
  for(const L of parts){ L.top=g0+L.h; L.role= L===mid? 'mid' : L.area<60? 'white' : 'wing'; }
  b.yT=Math.max(...parts.map(L=>L.top)); b.yG=g0+4.5; b.obb=footprintOBB(b.pts,b.area);
  const inside=(x,z,self)=>{ for(const L of parts) if(L!==self && pointInPoly(x,z,L.p)) return L; return null; };
  const WHITE_D=dMax-13;                                         // biele veže: posledných ~13 m krídel vpredu
  // čelo stredu (zelená stena, strieška) = jeho stena najviac otočená k zastávke (zastávka je od čela šikmo)
  let midFace=null; if(mid) for(let i=0;i<mid.p.length;i++){ const a=mid.p[i], c=mid.p[(i+1)%mid.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<6) continue;
    const sc=((c.z-a.z)*fx-(c.x-a.x)*fz)/Le; if(!midFace || sc>midFace.sc) midFace={ a, sc, nx:(c.z-a.z)/Le, nz:-(c.x-a.x)/Le }; }
  const FX=midFace? midFace.nx : fx, FZ=midFace? midFace.nz : fz;   // smer čela budovy (veže a parter vpredu)
  const depF=p=>(p.x-cx)*FX+(p.z-cz)*FZ; let dMaxF=-1e9; for(const L of parts) for(const q of L.p) dMaxF=Math.max(dMaxF,depF(q));
  const WHITE_F=dMaxF-13;   // svetlosivé veže: posledných ~13 m krídel pri čele
  let midFront=null;
  for(const L of parts){
    for(let i=0;i<L.p.length;i++){
      const a=L.p[i], c=L.p[(i+1)%L.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<.4) continue;
      const nx=(c.z-a.z)/Le, nz=-(c.x-a.x)/Le, mx=(a.x+c.x)/2+nx*.6, mz=(a.z+c.z)/2+nz*.6, nb=inside(mx,mz,L);
      if(nb && nb.top>=L.top-.3) continue;
      const gb=Math.min(groundH(a.x,a.z),groundH(c.x,c.z)), yb= nb? nb.top-.2 : gb-.6, front=nx*FX+nz*FZ;
      const face=L.role==='mid' && midFace && a===midFace.a;
      if(face) midFront={ a, c, Le, nx, nz, gb };
      facadeWall(a,c,yb,L.top,14,(g,W,H,sx,R,sy,Lw)=>{
        const hy=m=>R(gb+m), topM=L.top-gb, P=u=>({ x:c.x+(a.x-c.x)*u/Lw, z:c.z+(a.z-c.z)*u/Lw });   // u od ľavého okraja (koniec c)
        const n=Math.max(4,Math.round((topM-4.6-1.2)/3.5)), fh=(topM-4.6-1.2)/n, F=k=>4.6+k*fh;
        // parter: presklený (vpredu obchody) / omietka
        g.fillStyle='#d6d1c6'; g.fillRect(0,hy(4.6),W,H-hy(4.6));
        if(L.role==='mid'){
          g.fillStyle='#d3ae84'; g.fillRect(0,0,W,hy(4.6));                                          // drevený obklad (zvislé lamely)
          for(let x=0;x<W;x+=Math.max(2,.2*sx)){ g.fillStyle=(Math.round(x/(.2*sx))%3)? 'rgba(90,55,25,.10)' : 'rgba(255,235,200,.12)'; g.fillRect(x,0,Math.max(1,.08*sx),hy(4.6)); }
          for(let y=0;y<hy(4.6);y+=Math.max(2,1.2*sy)){ g.fillStyle='rgba(80,50,20,.12)'; g.fillRect(0,y,W,1); }
          if(face){                                                                                      // zelená stena a nápis (fotka)
            const x0=Lw*.2*sx, x1=Lw*.8*sx, yT=hy(topM-6.5), yB=hy(6.2);
            g.fillStyle='#3f5e2c'; g.fillRect(x0,yT,x1-x0,yB-yT);
            for(let k=0;k<(x1-x0)*(yB-yT)/30;k++){ const x=x0+Math.random()*(x1-x0), y=yT+Math.random()*(yB-yT), r=1+Math.random()*3;
              g.fillStyle=['#5b7d38','#2f4a22','#76924a','#4c6b30','#6a5a35'][k%5]; g.beginPath(); g.arc(x,y,r,0,7); g.fill(); }
            const fy=hy(topM-3.4); let fs=3.2*sy; g.font='700 '+Math.round(fs)+'px Arial, sans-serif';   // nápis POLIKLINIKA (namiesto AGEL – želanie používateľa)
            const tw=g.measureText('POLIKLINIKA').width; if(tw>W*.92){ fs*=W*.92/tw; g.font='700 '+Math.round(fs)+'px Arial, sans-serif'; }
            g.textAlign='center'; g.textBaseline='middle'; g.fillStyle='#4f97c9'; g.fillText('POLIKLINIKA',W/2,fy);
            for(let k=0;k<4;k++) glassRect(g,(Lw*.3+k*Lw*.12)*sx,hy(topM-.9),Lw*.06*sx,.7*sy,'#e8eaea',1); }   // okienka pod atikou
          if(!face && front<.7){ for(let k=0;k<n;k++){ const y=F(k); g.fillStyle='#3b4247'; g.fillRect(.15*Lw*sx,hy(y+fh-.4),Math.min(3,Lw*.3)*sx,(fh-1.4)*sy);   // lodžie/balkóny schodiska
            g.fillStyle='#e4e4e0'; g.fillRect(.15*Lw*sx,hy(y+1.1),Math.min(3,Lw*.3)*sx,.12*sy); } }
        } else for(let u=0;u<Lw;u+=.5){ const q=P(u+.25), white= L.role==='white' || depF(q)>WHITE_F;
          if(!white){                                                                                  // pásové okná
            for(let k=0;k<n;k++){ const y=F(k);
              g.fillStyle='#d6d9da'; g.fillRect(u*sx,hy(y+1.25),.5*sx+1,1.25*sy);                       // parapetný panel
              g.fillStyle='rgba(0,0,0,.15)'; g.fillRect(u*sx,hy(y+1.25),.5*sx+1,1);
              g.fillStyle='#cdd1d2'; g.fillRect(u*sx,hy(y+fh),.5*sx+1,(fh-1.25-1.7)*sy);                // nadokenný panel
              const hs=(Math.floor(u/1.25)*31+k*17)%11, gl=hs<2? '#e9e9e4' : hs<4? '#5a6a75' : '#3c4a55';
              g.fillStyle=gl; g.fillRect(u*sx,hy(y+1.25+1.7),.5*sx+1,1.7*sy);
              if(Math.abs(u/1.25-Math.round(u/1.25))<.21) facWinMark(g,u*sx,hy(y+1.25+1.7),1.25*sx,1.7*sy);   // nočné okno po module 1,25 m
              g.fillStyle='#f2f2ef'; if(Math.abs(u/1.25-Math.round(u/1.25))<.21) g.fillRect(u*sx,hy(y+1.25+1.7),2,1.7*sy);
              if((Math.floor(u)*13+k*7)%19===0){ g.fillStyle='#f0f0ee'; g.fillRect(u*sx,hy(y+1.15),.45*sx,.35*sy); }   // klimatizácia
            }
          } else { g.fillStyle='#dcdfe0'; g.fillRect(u*sx,0,.5*sx+1,hy(4.6));                        // svetlosivé fasádne panely
            g.fillStyle='rgba(0,0,0,.07)'; if(Math.round(u*2)%6===0) g.fillRect(u*sx,0,1,hy(4.6));
            for(let k=0;k<=n;k++){ g.fillStyle='rgba(0,0,0,.06)'; g.fillRect(u*sx,hy(F(k)),.5*sx+1,1); } }
        }
        // biele veže vpredu: stĺpec okien uprostred čela
        if(L.role!=='mid' && front>.7 && Lw>6){ const uc=Lw/2;
          for(let k=0;k<n;k++){ const y=F(k); g.fillStyle='#c9cbcc'; g.fillRect((uc-1.1)*sx-3,hy(y+fh-.5)-3,2.2*sx+6,(fh-1.1)*sy+6);
            glassRect(g,(uc-1.1)*sx,hy(y+fh-.5),2.2*sx,(fh-1.1)*sy,'#eef0f0',2); } }
        // parter
        if(front>.7){ g.fillStyle='#bdb8ad'; g.fillRect(0,hy(4.6),W,hy(0)-hy(4.6));
          for(let u=.4;u<Lw-1;u+=3.2) glassRect(g,u*sx,hy(3.6),2.8*sx,3.4*sy,'#e0e2e2',3); }
        else { g.fillStyle='#cbc5b6'; g.fillRect(0,hy(4.6),W,hy(0)-hy(4.6)); for(let u=1;u<Lw-1;u+=2.6) glassRect(g,u*sx,hy(3.4),1.6*sx,1.5*sy,'#eeeeea',2); }
        g.fillStyle='#cfd0cc'; g.fillRect(0,0,W,.4*sy);                                               // atika
      });
    }
    flatRoof(L.p,L.top,0x7c7a76);
  }
  // drevená strieška s nápisom POLIKLINIKA, pod ňou tmavý pás „Pavilón A“ (fotky) a presklený vstup
  if(midFront){ const e=midFront, w=Math.min(e.Le+4,24), mx=(e.a.x+e.c.x)/2, mz=(e.a.z+e.c.z)/2, gy=e.gb;
    const G=new THREE.Group(); G.position.set(mx,gy,mz); G.rotation.y=Math.atan2(e.nx,e.nz); scene.add(G);   // lokálne +z = von
    const cv=texCanvas(1700,128,(g,W,Hc)=>{ g.fillStyle='#d3ae84'; g.fillRect(0,0,W,Hc*.74);
      for(let x=0;x<W;x+=10){ g.fillStyle=(x/10)%3? 'rgba(90,55,25,.10)' : 'rgba(255,235,200,.14)'; g.fillRect(x,0,4,Hc*.74); }
      g.fillStyle='#3a3d40'; g.fillRect(0,Hc*.74,W,Hc*.26); g.fillStyle='#f0f0ec'; g.font='600 20px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('Pavilón A',W/2,Hc*.87);
      g.fillStyle='#4f97c9'; g.textAlign='center'; g.font='700 84px Arial, sans-serif'; g.fillText('POLIKLINIKA',W/2,Hc*.39); });
    const t=new THREE.CanvasTexture(cv), pl=new THREE.MeshLambertMaterial({ color:0xd3ae84 }), sm=new THREE.MeshLambertMaterial({ map:t });
    const can=new THREE.Mesh(new THREE.BoxGeometry(w,1.6,3.2),[pl,pl,pl,pl,sm,pl]); can.position.set(0,4.6,1.6); can.castShadow=true; G.add(can);
    const gcv=texCanvas(512,160,g=>{ glassRect(g,0,0,512,160,'#c9ccce',8); g.fillStyle='rgba(30,35,40,.35)'; g.fillRect(0,40,512,120); });
    const gl=new THREE.Mesh(new THREE.BoxGeometry(Math.min(w-4,10),3.6,.3),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(gcv) })); gl.position.set(0,1.8,.2); G.add(gl);
    for(const s of [-1,1]){ const col=new THREE.Mesh(new THREE.BoxGeometry(.5,3.9,.5),pl); col.position.set(s*(w/2-.6),1.95,2.9); G.add(col); }
  }
  // antény na streche
  const mm=new THREE.MeshLambertMaterial({ color:0x8a8c8e });
  for(const L of big) for(let k=0;k<2;k++){ const q=L.p[(k*3+1)%L.p.length], ix=L.cx-q.x, iz=L.cz-q.z, il=Math.hypot(ix,iz)||1;
    const m=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,4+k*2,6),mm); m.position.set(q.x+ix/il*2.5,L.top+2+k,q.z+iz/il*2.5); scene.add(m); }
}
// Pavilóny B a C nemocnice AGEL Levice podľa pohľadov z projektu rekonštrukcie (nemocnicalevice.agel.sk, „Plán obnovy“, 2023):
// výšky od ±0 = vstup pavilónu A (B +10,88 m, schodisková veža B +13,72 m, C +17,8 m, nadstavba C +20,4 m) – LLS má pri B chybných 37 m.
// B: biela omietka, pásové okná na každom podlaží (na svahu na juh pribúdajú podlažia), vstup na severe, sivá schodisková veža na východe.
// C: sivé panely, dlhé strany s pásovými oknami medzi plnými koncami a tenkým dreveným lemom, čelá s drevenými nárožiami,
// presklenou stredovou časťou a stĺpcami okien, na streche sivá nadstavba s presklením.
const NSP_B_ID=58382175, NSP_C_ID=58389060;
function nspMark(){ for(const b of WORLD.buildings){ if(b.id===NSP_B_ID) b.custom='nsp-b'; else if(b.id===NSP_C_ID) b.custom='nsp-c'; } }
function nspRibbon(g,x0,x1,yT,h,pane){   // pásové okno: tmavé sklo s bielymi rámami po ~pane m (x v px, pane v px)
  g.fillStyle='#e9eae7'; g.fillRect(x0-2,yT-2,x1-x0+4,h+4);
  for(let x=x0;x<x1-2;x+=pane){ const w=Math.min(pane,x1-x)-3; const gr=g.createLinearGradient(x,yT,x+w,yT+h); gr.addColorStop(0,'#3c4b56'); gr.addColorStop(.5,'#6d8594'); gr.addColorStop(1,'#34424c');
    g.fillStyle=gr; g.fillRect(x+1.5,yT,w,h); facWinMark(g,x+1.5,yT,w,h); }
}
function nspBox(cx,cz,ux,uz,hu,hv,y0,y1,draw){   // kváder zo štyroch stien facadeWall + strecha
  const nx=-uz, nz=ux, P=sesCcw([[-hu,-hv],[hu,-hv],[hu,hv],[-hu,hv]].map(([u,v])=>({ x:cx+ux*u+nx*v, z:cz+uz*u+nz*v })));
  for(let i=0;i<4;i++){ const a=P[i], c=P[(i+1)%4]; facadeWall(a,c,y0,y1,12,(g,W,H,sx,R,sy,Lw)=>draw(g,W,H,sx,R,sy,Lw,i)); }
  flatRoof(P,y1,0x86888a);
}
function buildNspPavilions(){
  const A=WORLD.buildings.find(q=>q.poli), zero0=A? groundH(A.cx,A.cz) : null;
  for(const b of WORLD.buildings){ if(b.custom!=='nsp-b' && b.custom!=='nsp-c') continue;
    const isC=b.custom==='nsp-c', pts=sesCcw(b.pts), o=footprintOBB(pts,b.area); if(!o) continue;
    let gmin=1e9, gmax=-1e9; for(const p of pts){ const g=groundH(p.x,p.z); gmin=Math.min(gmin,g); gmax=Math.max(gmax,g); }
    const zero= zero0!==null? Math.max(zero0-2,Math.min(zero0,gmax)) : gmax, top=zero+(isC? 17.8 : 10.88);
    b.yT=top+(isC? 2.6 : 2.85);
    for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<.4) continue;
      const lng=Math.abs(((c.x-a.x)*o.ux+(c.z-a.z)*o.uz)/Le)>.7 && Le>12, nz=-(c.x-a.x)/Le, gb=Math.min(groundH(a.x,a.z),groundH(c.x,c.z));
      facadeWall(a,c,gmin-.6,top,12,(g,W,H,sx,R,sy,Lw)=>{
        g.fillStyle= isC? '#a9abac' : '#eeeeea'; g.fillRect(0,0,W,H);
        if(isC){
          for(let y=top-3.4;y>gb;y-=3.4){ g.fillStyle='rgba(0,0,0,.06)'; g.fillRect(0,R(y),W,1); }               // škáry panelov
          const wood=(x0,x1)=>{ g.fillStyle='#c9a27a'; g.fillRect(x0*sx,0,(x1-x0)*sx,H); g.fillStyle='rgba(90,55,25,.12)'; for(let x=x0;x<x1;x+=.25) g.fillRect(x*sx,0,1,H); };
          if(lng){ for(let y=top-2.2;y-1.3>gb+.3;y-=3.4) nspRibbon(g,Lw*.1*sx+6,Lw*.9*sx-6,R(y),1.3*sy,1.25*sx);
            wood(Lw*.1-.18,Lw*.1+.18); wood(Lw*.9-.18,Lw*.9+.18); }
          else if(Le>6){ wood(0,Lw*.09); wood(Lw*.91,Lw);
            for(let y=top-.4;y-2.6>gb;y-=3.4){ glassRect(g,Lw*.33*sx,R(y),Lw*.33*sx,2.8*sy,'#d5d8da',Math.max(2,Math.round(Lw*.33/1.3)));
              for(const u of [.27,.69]) glassRect(g,Lw*u*sx,R(y-.6),1*sx,1.9*sy,'#d5d8da',1); } }
        } else {
          if(lng){ for(let y=top-1.6;y-1.8>gb+.4;y-=3.5) nspRibbon(g,.8*sx,(Lw-.8)*sx,R(y),1.8*sy,1.2*sx);
            if(nz<-.6){ const uc=Lw/2; glassRect(g,(uc-3)*sx,R(gb+3.2),6*sx,3.2*sy,'#c9ccce',4); g.fillStyle='#8f9294'; g.fillRect((uc-3.6)*sx,R(gb+3.9),7.2*sx,.7*sy); } }   // vstup na severe
          else for(let y=top-1.6;y-1.4>gb+.4;y-=3.5) for(const u of [.3,.7]) if(Lw>4) glassRect(g,(Lw*u-.6)*sx,R(y),1.2*sx,1.4*sy,'#e9eae7',1);
        }
        g.fillStyle= isC? '#9a9c9d' : '#dcddda'; g.fillRect(0,0,W,.35*sy);                                         // atika
      }); }
    flatRoof(pts,top,0x8a8c8e);
    if(isC)   // nadstavba: sivá, na jednej strane presklená
      nspBox(o.cx,o.cz,o.ux,o.uz,o.a*.42,o.b*.45,top,top+2.6,(g,W,H,sx,R,sy,Lw,i)=>{ g.fillStyle='#9c9ea0'; g.fillRect(0,0,W,H);
        if(i%2===0) glassRect(g,.1*W,.25*H,.45*W,.6*H,'#d5d8da',Math.max(2,Math.round(Lw*.45/1.3))); });
    else {    // schodisková veža na východnom konci
      const e=o.ux>=0? 1 : -1, cx=o.cx+o.ux*e*(o.a-3.3), cz=o.cz+o.uz*e*(o.a-3.3);
      nspBox(cx,cz,o.ux,o.uz,3.3,3.6,gmin-.6,zero+13.72,(g,W,H,sx,R,sy,Lw)=>{ g.fillStyle='#a3a5a6'; g.fillRect(0,0,W,H);
        for(let y=zero+12.2;y-1.6>gmin;y-=3.5) glassRect(g,(Lw/2-.6)*sx,R(y),1.2*sx,1.6*sy,'#d5d8da',1); });
    }
  }
}
// Dom kultúry Družba (Námestie hrdinov): časti z LLS – presklená hala nad ustúpeným betónovým prízemím s nápisom,
// betónová javisková veža s mriežkou okienok, nižšie presklené krídla, široké schodisko k námestiu
// Dom kultúry Družba (podľa vizualizácie po rekonštrukcii): jednoduchá biela „krabica“ – presklená fasáda s hustými bielymi
// zvislými lamelami, ustúpené tmavé prízemie, plochá strecha so svetlíkom, vyššia javisková veža vzadu, vstup s nápisom k námestiu.
// Pôdorys = obdĺžnik okolo všetkých častí z LLS (b.druzba).
function buildDruzba(){
  const bs=WORLD.buildings.filter(b=>b.druzba); if(!bs.length) return;
  const all=[]; for(const b of bs) for(const q of b.pts) all.push(q);
  // konvexný obal a obdĺžnik okolo neho
  const P=all.slice().sort((a,b)=>a.x-b.x||a.z-b.z), cr=(o,a,b)=>(a.x-o.x)*(b.z-o.z)-(a.z-o.z)*(b.x-o.x), lo=[], up=[];
  for(const q of P){ while(lo.length>1 && cr(lo[lo.length-2],lo[lo.length-1],q)<=0) lo.pop(); lo.push(q); }
  for(const q of P.slice().reverse()){ while(up.length>1 && cr(up[up.length-2],up[up.length-1],q)<=0) up.pop(); up.push(q); }
  const hull=lo.slice(0,-1).concat(up.slice(0,-1)), o=footprintOBB(hull, Math.abs(polyArea(hull))); if(!o) return;
  let g0=1e9; for(const q of hull) g0=Math.min(g0,groundH(q.x,q.z));
  const H=11.5, sq=WORLD.squareC || { x:o.cx-40, z:o.cz+40 };
  // osi: U = dlhá os, V = krátka; čelo = strana najbližšie k námestiu
  const sides=[ [o.ux,o.uz,o.a,o.b], [-o.ux,-o.uz,o.a,o.b], [-o.uz,o.ux,o.b,o.a], [o.uz,-o.ux,o.b,o.a] ];   // [normála, polovičná hĺbka, polovičná šírka]
  const fr=sides.reduce((m,sd)=>{ const v=(sq.x-o.cx)*sd[0]+(sq.z-o.cz)*sd[1]; return !m||v>m.v? { sd, v } : m; },null).sd;
  const Fx=fr[0], Fz=fr[1], Fd=fr[2], Fw=fr[3], Sx=-Fz, Sz=Fx;                      // F = k námestiu, S = doprava pri pohľade na čelo zvonka je −S
  const Pt=(f,s)=>({ x:o.cx+Fx*f-Sx*s, z:o.cz+Fz*f-Sz*s });
  for(const b of bs){ b.yT=g0+H; b.yG=g0+4; b.obb=footprintOBB(b.pts,b.area); }
  const finWall=(front)=>(g,W,Hc,sx,R,sy,Lw)=>{
    const hy=m=>R(g0+m);
    g.fillStyle='#f2f2ef'; g.fillRect(0,0,W,Hc);
    g.fillStyle='#34393c'; g.fillRect(0,hy(4.2),W,hy(-.6)-hy(4.2));                            // ustúpené tmavé prízemie
    for(let u=3; u<Lw; u+=6){ g.fillStyle='#e8e8e4'; g.fillRect((u-.3)*sx,hy(4.2),.6*sx,hy(0)-hy(4.2)); }
    const gr=g.createLinearGradient(0,hy(H-1),W,hy(5)); gr.addColorStop(0,'#cfd8da'); gr.addColorStop(.4,'#e9d8b8'); gr.addColorStop(.7,'#b9c5c9'); gr.addColorStop(1,'#8fa1a8');
    g.fillStyle=gr; g.fillRect(0,hy(H-1.2),W,hy(5)-hy(H-1.2)); for(let u=0;u<Lw-1;u+=4.4) facWinMark(g,u*sx,hy(H-1.2),4.4*sx,hy(5)-hy(H-1.2),true);   // sklo (teplé svetlo zvnútra)
    g.fillStyle='#ffffff'; const fw=Math.max(2,.28*sx); for(let u=0;u<=Lw;u+=1.1) g.fillRect(u*sx-fw/2,hy(H-1.2),fw,hy(4.6)-hy(H-1.2));   // zvislé lamely
    g.fillRect(0,hy(5),W,hy(4.2)-hy(5)); g.fillRect(0,0,W,hy(H-1.2));                          // vodorovné pásy
    if(front){ const u0=Lw*.66; g.fillStyle='#2b2f32'; g.fillRect((u0-5)*sx,hy(4.1),10*sx,hy(3.1)-hy(4.1));
      g.fillStyle='#f4f4f2'; g.textAlign='center'; g.textBaseline='middle'; g.font='700 '+Math.round(.62*sy)+'px Arial, sans-serif'; g.fillText('DOM KULTÚRY DRUŽBA',u0*sx,hy(3.6));
      glassRect(g,(u0-4)*sx,hy(3),8*sx,3*sy,'#c8cacb',6); } };
  // 4 steny (čelo, zadná, boky)
  facadeWall(Pt(Fd,Fw),Pt(Fd,-Fw),g0-.6,g0+H,16,finWall(true));
  facadeWall(Pt(-Fd,-Fw),Pt(-Fd,Fw),g0-.6,g0+H,16,finWall(false));
  facadeWall(Pt(Fd,-Fw),Pt(-Fd,-Fw),g0-.6,g0+H,16,finWall(false));
  facadeWall(Pt(-Fd,Fw),Pt(Fd,Fw),g0-.6,g0+H,16,finWall(false));
  flatRoof([Pt(Fd,-Fw),Pt(Fd,Fw),Pt(-Fd,Fw),Pt(-Fd,-Fw)],g0+H,0xd9d8d4);
  const white=new THREE.MeshLambertMaterial({ color:0xf0f0ec }), rot=Math.atan2(Fx,Fz);
  const box=(f,s,y,d,w,h,m)=>{ const c=Pt(f,s), b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m||white); b.position.set(c.x,y+h/2,c.z); b.rotation.y=rot; b.castShadow=true; b.receiveShadow=true; scene.add(b); return b; };
  box(0,0,g0+H,2*Fd+.3,2*Fw+.3,.5);                                                            // atika
  // javisková veža vzadu (bližšie k ľavému boku) a svetlík nad halou
  box(-Fd*.45,-Fw*.35,g0+H,Fd*.9,Fw*.75,6.5);
  box(-Fd*.62,-Fw*.72,g0+H+6.5,Fd*.3,Fw*.2,2.4);                                               // strojovňa
  const sk=box(Fd*.25,Fw*.15,g0+H+.3,Fd*.6,Fw*.6,.9,new THREE.MeshPhongMaterial({ color:0x9fb6c0, shininess:80, specular:0xcfe0e8 }));
  // markíza nad vstupom a schody k námestiu
  box(Fd+1.6,Fw*.32,g0+4.1,3.4,11,.35);
  const stone=new THREE.MeshLambertMaterial({ color:0xc9c5bc });
  for(let k=0;k<4;k++){ const d=4.4-k*1.1; box(Fd+d/2,Fw*.32,g0-.3+k*.16,d,14,.4,stone); }
}

// protest na Námestí hrdinov (z vetvy linca): ľudia s transparentmi v dláždenom kruhu, otočení k obelisku
function buildProtesters(){
  const C=WORLD.squareC; if(!C) return;
  const O={ x:C.x+6, z:C.z-17 }, F=WORLD.fountain;                 // obelisk (ako v buildSquare), fontána
  let seed=7; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };   // rovnaký dav pri každom načítaní
  const pos=[];
  for(let t=0;t<400 && pos.length<22;t++){ const a=rnd()*Math.PI*2, r=3+rnd()*10, x=C.x+Math.cos(a)*r, z=C.z+Math.sin(a)*r;
    if(Math.hypot(x-O.x,z-O.z)<7 || (F && Math.hypot(x-F.x,z-F.z)<6) || pos.some(q=>Math.hypot(q.x-x,q.z-z)<1.3)) continue;
    pos.push({ x, z }); }
  const slogans=['Za slušné Slovensko','Ján Kuciak a Martina Kušnírová'];
  const signTex=slogans.map(t=>new THREE.CanvasTexture(texCanvas(512,192,(g,W,H)=>{ g.fillStyle='#fbfaf6'; g.fillRect(0,0,W,H);
    g.strokeStyle='#222'; g.lineWidth=6; g.strokeRect(4,4,W-8,H-8); g.fillStyle='#161616'; g.textAlign='center'; g.textBaseline='middle';
    const w=t.split(' '), L=t.length>20? [w.slice(0,2).join(' '),w.slice(2).join(' ')] : [t];
    g.font='bold '+(L.length>1? 46 : 54)+'px sans-serif'; L.forEach((l,i)=>g.fillText(l,W/2,H/2+(i-(L.length-1)/2)*58)); })));
  const legG=new THREE.BoxGeometry(.14,.8,.16), torsoG=new THREE.BoxGeometry(.42,.62,.24), armG=new THREE.BoxGeometry(.11,.6,.12), headG=new THREE.SphereGeometry(.13,10,8),
    poleG=new THREE.CylinderGeometry(.018,.018,1.62,5), signG=new THREE.PlaneGeometry(.95,.36);
  const mat={}, M=c=>mat[c]||(mat[c]=new THREE.MeshLambertMaterial({ color:c }));
  const cloth=[0x3a6ea5,0xc74b50,0x2d8659,0xe8a33d,0x7c5cbf,0x2b2f36,0x9aa3ab,0xe9e6dc,0x5b3a29,0x1f4f7a], pants=[0x2a2f3a,0x3b3b3b,0x47506a,0x5a4a3a];
  pos.forEach((p,i)=>{
    const gy=groundH(p.x,p.z), h=Math.atan2(O.x-p.x,O.z-p.z)+(rnd()-.5)*.5, g=new THREE.Group(); g.position.set(p.x,gy,p.z); g.rotation.y=h;
    const s=.92+rnd()*.16; g.scale.set(s,s,s);
    const P=M(pants[i%pants.length]), T=M(cloth[(i*7)%cloth.length]), K=M(SKIN_VILLAGE[i%SKIN_VILLAGE.length]);
    for(const x of [-.11,.11]){ const l=new THREE.Mesh(legG,P); l.position.set(x,.4,0); g.add(l); }
    const t=new THREE.Mesh(torsoG,T); t.position.set(0,1.11,0); g.add(t);
    const hd=new THREE.Mesh(headG,K); hd.position.set(0,1.58,0); g.add(hd);
    const hair=new THREE.Mesh(headG,M(i%3? 0x3a2a1c : 0x8a6a40)); hair.scale.set(1.05,.6,1.05); hair.position.set(0,1.66,-.02); g.add(hair);
    const sign=i%3!==2;                                                // asi dve tretiny držia transparent
    // ľavá ruka pozdĺž tela; pravá zdvihnutá k žrdi transparentu
    const aL=new THREE.Mesh(armG,T); aL.position.set(-.27,1.12,0); g.add(aL);
    const aR=new THREE.Mesh(armG,T); aR.position.set(.27,sign? 1.5 : 1.12,sign? .08 : 0); if(sign) aR.rotation.x=-.35; g.add(aR);
    if(sign){
      const pole=new THREE.Mesh(poleG,M(0x8a7a5a)); pole.position.set(.3,1.56,.14); g.add(pole);   // žrď končí na spodnej hrane transparentu
      const tx=signTex[i%2];
      for(const back of [0,1]){ const b=new THREE.Mesh(signG,new THREE.MeshLambertMaterial({ map:tx })); b.position.set(.3,2.55,.14+(back? -.006 : .006)); if(back) b.rotation.y=Math.PI; g.add(b); } }
    g.traverse(o=>{ if(o.isMesh) o.castShadow=true; }); g.rotation.order='YXZ'; scene.add(g);
    PROTEST.push({ g, x:p.x, z:p.z, x0:p.x, z0:p.z, h0:h, gy, y:0, st:'stand', t:0, vx:0, vz:0, vy:0, tilt:0, active:true, lang:'sk' });
  });
}
// zrážka s protestujúcim: odletí ako chodec (knock v peds.js), poleží, vstane a vráti sa na svoje miesto
const PROTEST=[];
const PROTEST_SAY=['Za slušné Slovensko!','Hanba!','Aj toto je odpoveď?!','Zavolajte políciu!','Au! Ja tu len stojím!'];
function updateProtesters(dt, live){
  if(!PROTEST.length) return;
  const sp=Math.hypot(car.vx,car.vz), fx=Math.cos(car.h), fz=Math.sin(car.h);
  for(const p of PROTEST){
    if(live && p.st==='stand'){
      const px=p.x-car.x, pz=p.z-car.z;
      if(Math.abs(px)<6 && Math.abs(pz)<6){
        const lx=px*fx+pz*fz, ly=-px*fz+pz*fx, ex=CAR_HL+PED_RAD-Math.abs(lx), ey=CAR_HW+PED_RAD-Math.abs(ly);
        if(ex>0 && ey>0){
          // kombajn: protestujúci pred lištou zmizne v stroji; po čase sa (mimo dohľadu) vráti do davu
          if(CAR.grind && lx>CAR_HL-2.8 && (car.fwd||0)>.3){ CAR.grind(); p.st='gone'; p.t=25; p.g.visible=false; addHit(); continue; }
          if(sp>3.2){ const ux=car.vx/sp, uz=car.vz/sp, side=Math.sign(ly)||1;
            let vx=car.vx*.55-uz*side*(2.5+sp*.3), vz=car.vz*.55+ux*side*(2.5+sp*.3); const hv=Math.hypot(vx,vz); if(hv>17){ vx*=17/hv; vz*=17/hv; }
            Object.assign(p,{ st:'fly', vx, vz, vy:2.6+sp*.16, y:.05, spin:(Math.random()-.5)*10*Math.min(1,sp/18) });
            car.vx*=.86; car.vz*=.86; thud(Math.min(1,sp/20)); say(p, pick(Math.random()<.5? (p.sayList||PROTEST_SAY) : SAY.sk.hit)); addHit(); }
          else if(ex<ey){ const s2=Math.sign(lx)||1; p.x+=fx*s2*ex; p.z+=fz*s2*ex; }    // pomaly – len odstrčí
          else { const s2=Math.sign(ly)||1; p.x+=-fz*s2*ey; p.z+=fx*s2*ey; } } } }
    if(p.st==='gone'){ p.t-=dt; if(p.t<=0 && Math.hypot(p.x0-car.x,p.z0-car.z)>60){ Object.assign(p,{ st:'stand', x:p.x0, z:p.z0, y:0, tilt:0 }); p.g.rotation.y=p.h0; p.g.visible=true; } continue; }
    if(p.st==='fly'){ p.x+=p.vx*dt; p.z+=p.vz*dt; p.vy-=9.8*dt; p.y+=p.vy*dt; p.g.rotation.y+=p.spin*dt; p.tilt=Math.min(Math.PI/2,p.tilt+dt*5);
      if(p.y<=0 && p.vy<0){ p.y=0; p.st='down'; p.t=3+Math.random()*2; p.vx=p.vz=0; } }
    else if(p.st==='down'){ if(p.shot){ if(Math.hypot(p.x0-car.x,p.z0-car.z)>80){ p.shot=false; Object.assign(p,{ st:'stand', x:p.x0, z:p.z0, y:0, tilt:0 }); p.g.rotation.y=p.h0; } }   // zastrelený leží, kým hráč neodíde
      else { p.t-=dt; if(p.t<=0){ p.st='getup'; p.t=1.2; } } }
    else if(p.st==='getup'){ p.t-=dt; p.tilt=Math.max(0,p.tilt-dt*Math.PI/2/1.2);
      if(p.t<=0){ p.tilt=0; p.st='walk'; } }
    else if(p.st==='walk'){ const dx=p.x0-p.x, dz=p.z0-p.z, d=Math.hypot(dx,dz);      // späť do davu
      if(d<.15){ p.st='stand'; p.g.rotation.y=p.h0; }
      else{ const v=Math.min(d,1.3*dt); p.x+=dx/d*v; p.z+=dz/d*v; p.g.rotation.y=Math.atan2(dx,dz); } }
    else if(p.st==='stand' && Math.hypot(p.x-p.x0,p.z-p.z0)>.4) p.st='walk';
    p.gy=groundH(p.x,p.z); p.g.position.set(p.x,p.gy+p.y+(p.tilt>.3? .15 : 0),p.z); p.g.rotation.x=-p.tilt;
    if(p.hideDown) for(const o of p.hideDown) o.visible=p.st==='stand';   // napr. prúd čúrajúceho v Kľačanoch
  }
}


// biele kolonády so vstupnými bránami, fontána s plytkým bazénom
// Námestie hrdinov podľa leteckej snímky: v strede (bod pamätníka z OSM) dláždený kruh so sústrednými pásmi, z neho dláždené
// chodníky k rohom námestia, dve dlhé pergoly (SZ od kruhu a JV smerom na juh), malý bazén JV, socha severne od kruhu;
// fontána Púpava je buildFountain() (castle.js). Polohy prepočítané zo snímky (mierka ~0,26 m/px, otočenie −3,4°).
// odstráni stromy (z lidaru) v kruhu – pred stavbou dlaždíc (dlaždica aj kolízie)
function removeTreesNear(x,z,r){
  tilesInRect(x-r,x+r,z-r,z+r,T=>{ T.trees=T.trees.filter(t=>Math.hypot(t.x-x,t.z-z)>r); });
  if(WORLD.treeGrid) WORLD.treeGrid.removeNear(x,z,r);
}
function buildSquare(){
  const C=WORLD.squareC; if(!C) return;
  const white=new THREE.MeshLambertMaterial({ color:0xeeece6 }), stone=new THREE.MeshLambertMaterial({ color:0xd4d0c6 });
  const at=(dx,dz)=>({ x:C.x+dx, z:C.z+dz });          // posun od stredu kruhu (zo snímky)
  const free=(x,z,m)=>{ const out=[]; WORLD.roadGrid.query(x,z,out); for(const sg of out){ const c=segClosest(x,z,sg.ax,sg.az,sg.bx,sg.bz); if(c.d<sg.hw+m) return false; }
    const q=[]; WORLD.bldGrid.query(x,z,q); for(const b of q) if(!b.noRender && pointInPoly(x,z,b.pts)) return false; return true; };
  const flat=(geo,mat,yo)=>{ const P=geo.attributes.position; for(let i=0;i<P.count;i++){ const x=P.getX(i), z=P.getZ(i); P.setY(i,groundH(x,z)+yo); }
    geo.computeVertexNormals(); const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; scene.add(m); return m; };
  const paveM=new THREE.MeshLambertMaterial({ color:0xc9c4b8, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4 });
  // chodníky zo stredu kruhu k rohom (pás 4,5 m, body po 3 m kopírujú terén; končia pred cestou)
  for(const [dx,dz] of [[-71,7],[-3,94],[47,-3],[-1,-57],[-32,66]]){
    const L=Math.hypot(dx,dz), ux=dx/L, uz=dz/L, nx=-uz, nz=ux, pos=[], idx=[]; let n=0;
    for(let d=0; d<=L; d+=3){ const x=C.x+ux*d, z=C.z+uz*d; if(d>14 && !free(x,z,1)) break;
      for(const s2 of [-2.25,2.25]) pos.push(x+nx*s2,0,z+nz*s2); n++; }
    for(let k=0;k<n-1;k++){ const a=2*k; idx.push(a,a+2,a+1, a+1,a+2,a+3); }
    if(n>1){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); const m=flat(g,paveM,.07);
      const nA=m.geometry.attributes.normal; if(nA.getY(0)<0){ g.setIndex(idx.map((_,k)=>idx[k-k%3+[0,2,1][k%3]])); g.computeVertexNormals(); } } }
  // dláždená plocha (sivé kocky) západne a južne od kruhu; trávniky ostávajú medzi kruhom a Družbou
  { const poly=[at(-64,6),at(-18,-20),at(26,4),at(14,60),at(3,84),at(-18,70)];
    const faces=THREE.ShapeUtils.triangulateShape(poly.map(q=>new THREE.Vector2(q.x,q.z)),[]), pos=[];
    for(const f of faces) for(const i of f){ const q=poly[i]; pos.push(q.x,0,q.z); }
    // zhustenie po ~4 m, aby dlažba kopírovala terén
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    const dense=geo.toNonIndexed? geo : geo; const cv=texCanvas(256,256,(g,W)=>{ g.fillStyle='#c2bfb8'; g.fillRect(0,0,W,W);
      for(let i=0;i<1400;i++){ const v=165+Math.random()*45|0; g.fillStyle=`rgb(${v},${v-2},${v-6})`; g.fillRect(Math.random()*W,Math.random()*W,5+Math.random()*4,5+Math.random()*4); } });
    const tex=new THREE.CanvasTexture(cv); tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    const uv=[]; for(let i=0;i<pos.length;i+=3) uv.push(pos[i]/6,pos[i+2]/6); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    let mod=geo; for(let it=0;it<4;it++){ const P=mod.attributes.position.array, U=mod.attributes.uv.array, np=[], nu=[];   // delenie trojuholníkov na 4
      for(let i=0;i<P.length;i+=9){ const v=[0,1,2].map(k=>[P[i+3*k],P[i+3*k+2]]), w=[0,1,2].map(k=>[U[(i/3+k)*2],U[(i/3+k)*2+1]]);
        const m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2], V=[v[0],v[1],v[2],m(v[0],v[1]),m(v[1],v[2]),m(v[2],v[0])], Wt=[w[0],w[1],w[2],m(w[0],w[1]),m(w[1],w[2]),m(w[2],w[0])];
        for(const t of [[0,3,5],[3,1,4],[5,4,2],[3,4,5]]) for(const k of t){ np.push(V[k][0],0,V[k][1]); nu.push(Wt[k][0],Wt[k][1]); } }
      mod=new THREE.BufferGeometry(); mod.setAttribute('position',new THREE.Float32BufferAttribute(np,3)); mod.setAttribute('uv',new THREE.Float32BufferAttribute(nu,2)); }
    const m=flat(mod,new THREE.MeshBasicMaterial({ map:tex, color:0xd6d4ce, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 }),.05);
    const nA=m.geometry.attributes.normal; for(let i=0;i<nA.count;i++) if(nA.getY(i)<0) nA.setXYZ(i,-nA.getX(i),-nA.getY(i),-nA.getZ(i)); }
  // dláždený kruh: sústredné pásy a lúče (stromy z lidaru na ňom nerastú)
  const R=15;
  removeTreesNear(C.x,C.z,R+1.5);
  { const cv=texCanvas(1024,1024,(g,W)=>{ const c=W/2; g.fillStyle='#cfccc4'; g.fillRect(0,0,W,W);
      for(const [r,col] of [[1,'#b9b5ac'],[.86,'#d8d5ce'],[.72,'#a9a59c'],[.6,'#d6d3cb'],[.46,'#b3afa6'],[.32,'#dcd9d2'],[.2,'#aaa69e'],[.08,'#d9d6cf']]){ g.fillStyle=col; g.beginPath(); g.arc(c,c,c*r,0,Math.PI*2); g.fill(); }
      for(let i=0;i<9000;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.05)':'rgba(255,255,255,.06)'; g.fillRect(Math.random()*W,Math.random()*W,3,3); } });
    const geo=new THREE.RingGeometry(.01,R,72,10), P=geo.attributes.position;
    for(let i=0;i<P.count;i++){ const x=C.x+P.getX(i), z=C.z-P.getY(i); P.setXYZ(i,x,groundH(x,z)+.09,z); }
    geo.computeVertexNormals(); const nA=geo.attributes.normal; for(let i=0;i<nA.count;i++) if(nA.getY(i)<0) nA.setXYZ(i,-nA.getX(i),-nA.getY(i),-nA.getZ(i));
    const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-5 })); m.receiveShadow=true; scene.add(m);
    const ring=new THREE.RingGeometry(R,R+1.2,72,1), RP=ring.attributes.position;
    for(let i=0;i<RP.count;i++){ const x=C.x+RP.getX(i), z=C.z-RP.getY(i); RP.setXYZ(i,x,groundH(x,z)+.1,z); }
    ring.computeVertexNormals(); scene.add(new THREE.Mesh(ring,new THREE.MeshLambertMaterial({ color:0xe4e1da, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3 }))); }
  // betónové pergoly (podľa fotiek): sivé hranolové piliere s tmavými vodorovnými pásmi, súvislý trám navrchu, na koncoch vyššia brána
  const pillarTex=new THREE.CanvasTexture(texCanvas(64,256,(g,W,Hh)=>{ g.fillStyle='#c9c7c1'; g.fillRect(0,0,W,Hh);
    for(let i=0;i<2500;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.04)':'rgba(255,255,255,.05)'; g.fillRect(Math.random()*W,Math.random()*Hh,2,2); }
    g.fillStyle='#2f3133'; for(let k=0;k<5;k++) g.fillRect(0,Hh*(.42+k*.1),W,Hh*.035); }));
  const pilM=new THREE.MeshLambertMaterial({ map:pillarTex }), beamM=new THREE.MeshLambertMaterial({ color:0xcfcdc7 });
  const pergola=(a,b)=>{ const L=Math.hypot(b.x-a.x,b.z-a.z), ux=(b.x-a.x)/L, uz=(b.z-a.z)/L, n=Math.max(2,Math.round(L/6)), pts=[], rot=Math.atan2(ux,uz);
    for(let k=0;k<=n;k++){ const x=a.x+ux*L*k/n, z=a.z+uz*L*k/n; pts.push(free(x,z,1.5)? { x, z, g:groundH(x,z) } : null); }
    const top=Math.max(...pts.filter(Boolean).map(q=>q.g))+3.6;
    for(let k=0;k<pts.length;k++){ const q=pts[k]; if(!q) continue; const gate=k===0||k===pts.length-1, h=top-q.g+(gate? 1.4 : 0);
      const col=new THREE.Mesh(new THREE.BoxGeometry(.7,h,1.1),pilM); col.position.set(q.x,q.g+h/2,q.z); col.rotation.y=rot; col.castShadow=true; scene.add(col);
      if(gate){ const o=new THREE.Mesh(new THREE.BoxGeometry(.7,h,1.1),pilM), sd=k===0? 1 : -1; o.position.set(q.x+ux*sd*3.2,q.g+h/2,q.z+uz*sd*3.2); o.rotation.y=rot; o.castShadow=true; scene.add(o);
        const lin=new THREE.Mesh(new THREE.BoxGeometry(.9,.7,3.9),beamM); lin.position.set(q.x+ux*sd*1.6,q.g+h-.35,q.z+uz*sd*1.6); lin.rotation.y=rot; lin.castShadow=true; scene.add(lin); } }
    const pa=pts.findIndex(Boolean), pb=pts.length-1-pts.slice().reverse().findIndex(Boolean);
    if(pb>pa){ const A=pts[pa], B=pts[pb], l=Math.hypot(B.x-A.x,B.z-A.z), beam=new THREE.Mesh(new THREE.BoxGeometry(.8,.55,l+.8),beamM);
      beam.position.set((A.x+B.x)/2,top+.27,(A.z+B.z)/2); beam.rotation.y=rot; beam.castShadow=true; beam.receiveShadow=true; scene.add(beam); } };
  pergola(at(-57,3.4), at(-13.5,-8.3));        // SZ od kruhu
  pergola(at(13.7,12.3), at(6,77.8));          // JV smerom na juh
  // obelisk na kamennom stupňovitom podstavci pri severnom okraji kruhu (k Družbe)
  { const O=at(6,-17), gy=groundH(O.x,O.z), D=WORLD.buildings.find(b=>b.druzba), rot=D? Math.atan2(D.cx-O.x,D.cz-O.z) : 0;
    const obM=new THREE.MeshLambertMaterial({ color:0xe6e1d5 });
    for(const [w,h,y] of [[9,.35,0],[7.4,.35,.35],[5.8,.4,.7]]){ const st=new THREE.Mesh(new THREE.BoxGeometry(w,h,w*.8),stone); st.position.set(O.x,gy+y+h/2,O.z); st.rotation.y=rot; st.receiveShadow=true; st.castShadow=true; scene.add(st); }
    const ped=new THREE.Mesh(new THREE.BoxGeometry(3.4,1.6,2.4),obM); ped.position.set(O.x,gy+1.1+.8,O.z); ped.rotation.y=rot; ped.castShadow=true; scene.add(ped);
    const sh=new THREE.CylinderGeometry(.85,1.25,15,4,1); sh.rotateY(Math.PI/4); sh.scale(1.35,1,.85);   // zužujúci sa hranol
    const ob=new THREE.Mesh(sh,obM); ob.position.set(O.x,gy+2.7+7.5,O.z); ob.rotation.y=rot; ob.castShadow=true; scene.add(ob);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(1.05,1.4,4),obM); cap.rotation.y=Math.PI/4; const capG=new THREE.Group(); capG.add(cap); capG.scale.set(1.15,1,.72); capG.position.set(O.x,gy+2.7+15+.7,O.z); capG.rotation.y=rot; scene.add(capG);
    const pb={ pts:[[-4.5,-3.6],[4.5,-3.6],[4.5,3.6],[-4.5,3.6]].map(([a2,b2])=>({ x:O.x+a2*Math.cos(rot)+b2*Math.sin(rot), z:O.z-a2*Math.sin(rot)+b2*Math.cos(rot) })), cx:O.x, cz:O.z, area:65, levels:0, type:'pylon', noRender:true, id:-7903, rad:6 };
    if(polyArea(pb.pts)<0) pb.pts.reverse(); WORLD.buildings.push(pb); WORLD.bldGrid.add(O.x,O.z,pb); }
  // obdĺžnikový plytký bazén s tryskami v dláždenej ploche JZ od kruhu
  { const F=at(-21,29), gy=groundH(F.x,F.z), rot=Math.atan2(1,-.3);
    const rim=new THREE.Mesh(new THREE.BoxGeometry(5,.25,15),stone); rim.position.set(F.x,gy+.1,F.z); rim.rotation.y=rot; scene.add(rim);
    const wat=new THREE.Mesh(new THREE.BoxGeometry(4.4,.05,14.4),new THREE.MeshPhongMaterial({ color:0x55707c, shininess:90 })); wat.position.set(F.x,gy+.24,F.z); wat.rotation.y=rot; scene.add(wat); }
  // malý štvorcový bazén JV od kruhu
  { const F=at(18.4,26.3), gy=groundH(F.x,F.z);
    const rim=new THREE.Mesh(new THREE.BoxGeometry(6,.45,6),stone); rim.position.set(F.x,gy+.1,F.z); rim.receiveShadow=true; scene.add(rim);
    const wat=new THREE.Mesh(new THREE.BoxGeometry(5.2,.1,5.2),new THREE.MeshPhongMaterial({ color:0x3f6a7e, shininess:90, specular:0x8899aa })); wat.position.set(F.x,gy+.31,F.z); scene.add(wat);
    const pb={ pts:[[-3,-3],[3,-3],[3,3],[-3,3]].map(([a,b])=>({ x:F.x+a, z:F.z+b })), cx:F.x, cz:F.z, area:36, levels:0, type:'pylon', noRender:true, id:-7902, rad:5 };
    WORLD.buildings.push(pb); WORLD.bldGrid.add(F.x,F.z,pb); }

}

/* ---------------- Deska bar (Ľ. Podjavorinskej 15, podľa fotiek zo Street View) ----------------
   hlavný blok: strmá sedlová strecha z hnedého šindľa (hrebeň kolmo na cestu), štíty obložené šindľom, žltozelené steny;
   na čele od juhu terasa s dreveným plotom, lavicami a markízou „DESKA BAR / Gambrinus“, v streche 5 strešných okien;
   štít k ceste s tabuľou DESKA BAR a vchodom; pri ceste prístavba so zeleným štítom, vzadu nižšie krídlo so sivou strechou a komínom.
   Osi: f = pozdĺž cesty od rohu s terasou (OSM bod A), s = kolmo smerom k ceste (zadná stena s = −9,29). */
const DESKA_ID=58381461;
let DESKA_FRAME=null;   // osi modelu baru (P(f,s), normála k ceste) – používa aj protestujúci pred barom
function deskaShingleTex(){
  if(deskaShingleTex.t) return deskaShingleTex.t;
  const cv=texCanvas(256,256,g=>{ g.fillStyle='#7d4f35'; g.fillRect(0,0,256,256);
    for(let r=0;r<8;r++) for(let k=-1;k<9;k++){ const x=k*32+(r%2)*16, y=r*32, v=Math.random()*26-13;
      g.fillStyle=`rgb(${128+v|0},${82+v*.7|0},${56+v*.5|0})`; g.fillRect(x+1,y+1,30,30);
      g.fillStyle='rgba(40,20,10,.35)'; g.fillRect(x,y+29,32,3); g.fillRect(x,y,2,32); } });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return deskaShingleTex.t=t;
}
function buildDeskaBar(){
  const b=WORLD.buildings.find(q=>q.id===DESKA_ID); if(!b) return;
  // os f = hrana A→D z pôdorysu OSM, s = jej normála smerom von k ceste
  const near=(x,z)=>b.pts.reduce((m,p)=>Math.hypot(p.x-x,p.z-z)<Math.hypot(m.x-x,m.z-z)? p : m, b.pts[0]);
  const A=near(-343.87,-278.63), B=near(-352.03,-274.18), C=near(-359.01,-287.21);   // roh pri terase a ceste, zadná hrana B→C
  const fl=Math.hypot(C.x-B.x,C.z-B.z), dx=(C.x-B.x)/fl, dz=(C.z-B.z)/fl, nx=-dz, nz=dx;
  const P=(f,s)=>({ x:A.x+dx*f+nx*s, z:A.z+dz*f+nz*s });
  let g0=1e9, g1=-1e9; for(const p of b.pts){ const h=groundH(p.x,p.z); g0=Math.min(g0,h); g1=Math.max(g1,h); }
  const Y=h=>g0+h, rotY=Math.atan2(dx,dz);
  const GREEN='#bfd447', SB=-9.29;
  const shM=new THREE.MeshLambertMaterial({ map:deskaShingleTex(), side:THREE.DoubleSide }); shM.userData.shared=true;
  const grayM=new THREE.MeshLambertMaterial({ color:0x6b6e72, side:THREE.DoubleSide }), whiteM=new THREE.MeshLambertMaterial({ color:0xf1efe8 });
  const woodM=new THREE.MeshLambertMaterial({ color:0xa9612f }), darkWoodM=new THREE.MeshLambertMaterial({ color:0x8a4f27 });
  // stena videná zvonka: ľavý koniec (fL,sL), pravý (fR,sR)
  const wall=(fL,sL,fR,sR,y0,y1,draw,alpha)=>klcWall(P(fR,sR),P(fL,sL),Y(y0),Y(y1),40,(g,W,H,sx,R,sy,L)=>draw(g,W,H,sx,y=>R(Y(y)),sy,L),alpha);   // R: výška nad g0 → px
  const mesh=(pos,uv,mat)=>{ const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    if(uv) geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,mat); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; };
  // štvoruholník z bodov (f,s,y); uv šindľa v metroch (u pozdĺž, v po spáde)
  const quad=(pts,mat,us,vs)=>{ const pos=[], uv=[], W=pts.map(([f,s,y])=>{ const p=P(f,s); return [p.x,Y(y),p.z]; });
    const L01=Math.hypot(W[1][0]-W[0][0],W[1][1]-W[0][1],W[1][2]-W[0][2]), L03=Math.hypot(W[3][0]-W[0][0],W[3][1]-W[0][1],W[3][2]-W[0][2]);
    const UV=[[0,0],[L01/(us||2),0],[L01/(us||2),L03/(vs||2)],[0,L03/(vs||2)]];
    for(const i of [0,1,2,0,2,3]){ pos.push(...W[i]); uv.push(...UV[i]); } return mesh(pos,uv,mat); };
  const tri=(pts,mat)=>{ const pos=[], uv=[]; for(const [f,s,y] of pts){ const p=P(f,s); pos.push(p.x,Y(y),p.z); uv.push((f+s)/2,y/2); } return mesh(pos,uv,mat); };
  const box=(f,s,y,bf,bs,h,mat)=>{ const p=P(f,s), m=new THREE.Mesh(new THREE.BoxGeometry(bs,h,bf),mat); m.position.set(p.x,Y(y)+h/2,p.z); m.rotation.y=rotY; m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; };
  // sedlová strecha: hrebeň pozdĺž s (prechod f0→f1 kolmo), alebo pozdĺž f (along='f')
  const gable=(a0,a1,b0,b1,yE,yR,ov,along,mat)=>{ const am=(a0+a1)/2, k=(yR-yE)/((a1-a0)/2), ye=yE-ov*k;
    const Q=(a,b2,y)=> along==='f'? [b2,a,y] : [a,b2,y];
    quad([Q(a0-ov,b0-ov,ye),Q(a0-ov,b1+ov,ye),Q(am,b1+ov,yR),Q(am,b0-ov,yR)],mat);
    quad([Q(a1+ov,b1+ov,ye),Q(a1+ov,b0-ov,ye),Q(am,b0-ov,yR),Q(am,b1+ov,yR)],mat); };
  const plinth=(g,W,H,sx,R,col,h)=>{ g.fillStyle=col||'#6a3424'; g.fillRect(0,R(h||.6),W,R(-.6)-R(h||.6));
    g.fillStyle='rgba(0,0,0,.22)'; for(let y=-.6;y<(h||.6);y+=.15) g.fillRect(0,R(y),W,1); };
  const glass=(g,sx,R,x,w,y0,y1,cols,rows)=>klcGlass(g,x*sx,R(y1),w*sx,R(y0)-R(y1),'#f2f2ee',cols||2,rows||2);
  const door=(g,sx,R,x,w,h,col)=>{ g.fillStyle=col||'#7a3f1e'; g.fillRect(x*sx,R(h),w*sx,R(0)-R(h)); glass(g,sx,R,x+.15,w-.3,1.0,h-.15,1,3); };
  const E=3.3, RID=8.4, F1=6.2;

  // --- hlavný blok (f 0…6,2, s −9,29…0) ---
  wall(0,SB,0,0,-.6,E,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R,'#5d3a2a',.15);   // čelo s terasou: zľava zadná strana
    glass(g,sx,R,1.9,1.1,.9,2.3,2,2); door(g,sx,R,3.45,.95,2.2,'#6e3a1d'); glass(g,sx,R,4.6,1.1,.9,2.3,2,2);
    const x0=5.9*sx, x1=8.4*sx, y0=R(2.35), y1=R(1.0); g.fillStyle='#111'; g.beginPath(); g.roundRect? g.roundRect(x0,y0,x1-x0,y1-y0,.5*sx) : g.rect(x0,y0,x1-x0,y1-y0); g.fill();
    const cx=x0+.55*sx, cy=(y0+y1)/2; g.fillStyle='#f5efe2'; g.beginPath(); g.arc(cx,cy,.42*sx,0,7); g.fill(); g.fillStyle='#c8102e'; g.beginPath(); g.arc(cx,cy,.34*sx,0,7); g.fill();
    g.fillStyle='#f5efe2'; g.font=`700 ${.12*sx}px Georgia, serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('G',cx,cy);
    const bx=x0+1.15*sx, bw=1.15*sx, gr=g.createLinearGradient(0,y0,0,y1); gr.addColorStop(0,'#8a4b23'); gr.addColorStop(.5,'#d9893f'); gr.addColorStop(1,'#7a3f1c');   // medený sud
    g.fillStyle=gr; g.fillRect(bx,y0+.22*sx,bw,y1-y0-.44*sx); g.fillStyle='#5a2e14'; for(const t of [.12,.5,.88]) g.fillRect(bx+bw*t-2,y0+.2*sx,4,y1-y0-.4*sx); });
  wall(0,0,F1,0,-.6,E,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); g.fillStyle='#5d2f22'; g.fillRect(3.0*sx,R(.9),W-3.0*sx,R(-.6)-R(.9));   // štít k ceste
    g.fillStyle='#333'; g.font=`700 ${.22*sx}px Arial`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('15',.6*sx,R(2.45));
    g.fillStyle='#e9e6dc'; g.fillRect(1.0*sx,R(2.5),.55*sx,R(1.2)-R(2.5)); g.fillRect(1.65*sx,R(2.2),.45*sx,R(1.4)-R(2.2));          // plagáty
    door(g,sx,R,3.55,1.0,2.35,'#8a4a26'); glass(g,sx,R,5.0,.75,1.3,2.5,1,2); });
  wall(F1,SB,0,SB,-.6,E,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R); glass(g,sx,R,2.2,.9,1.1,2.2,1,2); });   // zadný štít
  wall(F1,0,F1,SB,-.6,E,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R); });                                   // k prístavbe (väčšinou skrytá)
  gable(0,F1,SB,0,E,RID,.3,'s',shM);
  for(const s of [0,SB]) tri([[0,s,E],[F1,s,E],[F1/2,s,RID]],shM);                      // štíty obložené šindľom
  // strešné okná v rovine k terase (spád stúpa s f)
  { const k=(RID-E)/(F1/2), nl=Math.hypot(k,1), off=.07, ux=-k/nl, uy=1/nl;   // normála roviny v (f,y)
    const frame=new THREE.MeshLambertMaterial({ color:0x8c8f92, side:THREE.DoubleSide }), gl=new THREE.MeshPhongMaterial({ color:0x9fb3c2, shininess:80, specular:0x99aabb, side:THREE.DoubleSide });
    for(let i=0;i<5;i++){ const s=-6.95+i*1.18, fa=.9, fb=1.55;
      const pt=(f,y,o)=>[f+ux*o,0,y+uy*o];
      for(const [m,o,w2] of [[frame,off,.42],[gl,off+.02,.34]]){ const a=pt(fa,E+fa*k,o), c=pt(fb,E+fb*k,o);
        quad([[a[0],s-w2,a[2]],[a[0],s+w2,a[2]],[c[0],s+w2,c[2]],[c[0],s-w2,c[2]]],m,1,1); } } }
  // tabuľa DESKA BAR na šindľovom štíte k ceste
  { const p=P(2.2,.06), cv=texCanvas(320,80,g=>{ g.fillStyle='#2b1a12'; g.fillRect(0,0,320,80); g.strokeStyle='#c9a35a'; g.lineWidth=3; g.strokeRect(3,3,314,74);
      g.fillStyle='#c8102e'; g.beginPath(); g.arc(40,40,30,0,7); g.fill(); g.strokeStyle='#e8d49a'; g.lineWidth=4; g.stroke();
      g.fillStyle='#e8d49a'; g.font='700 26px Georgia, serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('G',40,41);
      g.fillStyle='#e8d49a'; g.font='700 34px Georgia, serif'; g.fillText('DESKA BAR',195,42); });
    const m=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.6),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv), side:THREE.DoubleSide }));
    m.position.set(p.x,Y(4.05),p.z); m.rotation.y=Math.atan2(nx,nz); scene.add(m); }

  // --- markíza nad terasou (krémová, na čele nápisy DESKA BAR / Gambrinus) a stĺpiky ---
  { const yW=E-.45, yF=yW-.35, fF=-3.0, s0=SB+.35, s1=-.25;
    quad([[0,s0,yW],[0,s1,yW],[fF,s1,yF],[fF,s0,yF]],new THREE.MeshLambertMaterial({ color:0xece6d4, side:THREE.DoubleSide }),1,1);
    wall(fF,s0,fF,s1,yF-.3,yF,(g,W,H)=>{ g.fillStyle='#ece6d4'; g.fillRect(0,0,W,H); g.fillStyle='#d8cfb8'; g.fillRect(0,H-3,W,3);
      const n=5; g.textAlign='center'; g.textBaseline='middle';
      for(let i=0;i<n;i++){ const x=(i+.5)*W/n; if(i%2){ g.fillStyle='#4a4038'; g.font=`700 ${H*.55}px Arial`; g.fillText('DESKA BAR',x,H*.55); }
        else { g.fillStyle='#b5121b'; g.font=`italic 700 ${H*.55}px Georgia, serif`; g.fillText('Gambrinus',x,H*.55); } } });
    for(const s of [s0+.1,(s0+s1)/2,s1-.1]) box(fF+.05,s,0,.08,.08,yF,whiteM); }

  // --- terasa: dlažba, drevený plot, lavice so stolmi ---
  { const fT=-3.4, sT0=SB-.4, sT1=-.15; let gm=-1e9; for(const [f,s] of [[fT,sT0],[fT,sT1],[0,sT0],[0,sT1]]){ const p=P(f,s); gm=Math.max(gm,groundH(p.x,p.z)); }
    const top=gm-g0+.06; box(fT/2,(sT0+sT1)/2,-.4,-fT,sT1-sT0,top+.4,new THREE.MeshLambertMaterial({ color:0xb9b4aa }));
    const fence=(g,W,H,sx)=>{ g.clearRect(0,0,W,H); g.fillStyle='#b86a33'; g.fillRect(0,0,W,.1*sx); g.fillRect(0,H-.1*sx,W,.1*sx);
      for(let x=0;x<W;x+=.16*sx){ g.fillStyle='#c4743a'; g.fillRect(x,0,.11*sx,H); g.fillStyle='rgba(0,0,0,.15)'; g.fillRect(x+.09*sx,0,.02*sx,H); } };
    const fy=top, fh=1.05;
    wall(fT,sT0,fT,-7.9,fy,fy+fh,fence,true); wall(fT,-6.7,fT,sT1,fy,fy+fh,fence,true);           // čelo plota s otvorom (vstup)
    wall(0,sT1,fT,sT1,fy,fy+fh,fence,true); wall(fT,sT0,0,sT0,fy,fy+fh,fence,true);
    for(const s of [sT0,-7.9,-6.7,sT1]) box(fT,s,fy,.12,.12,fh+.08,darkWoodM);
    for(const s of [-5.3,-3.0,-8.8]){ const ft=-1.75;                                             // stôl + 2 lavice s operadlom
      box(ft,s,fy+.72,1.7,.75,.06,woodM); box(ft,s,fy,1.4,.1,.72,darkWoodM);
      for(const o of [-.75,.75]){ box(ft,s+o,fy+.42,1.7,.32,.06,woodM); box(ft,s+o,fy,1.4,.08,.42,darkWoodM);
        box(ft,s+o*1.25,fy+.42,1.7,.06,.6,woodM); } } }

  // --- vchod v kúte medzi hlavným blokom a prístavbou (f 6,2…7,4, s −1,9…0) so strieškou ---
  wall(F1,-1.9,7.4,-1.9,-.6,3.0,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R,'#5d2f22',.9); door(g,sx,R,.15,.9,2.2,'#7a3f1e'); });
  box(6.8,-.8,2.75,1.6,2.6,.12,grayM);
  box(7.25,.35,0,.1,.1,2.75,whiteM);

  // --- prístavba pri ceste (f 7,4…13,2, s −1,9…2,9): zelený štít k ceste, hnedá šindľová strecha ---
  { const f0=7.4, f1=13.2, s1=2.9, E2=3.3, R2=6.7;
    wall(f0,s1,f1,s1,-.6,E2,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R,'#5d2f22',.9); glass(g,sx,R,2.3,1.2,1.2,2.4,2,2); });
    wall(f0,-1.9,f0,s1,-.6,E2,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R,'#5d2f22',.9); glass(g,sx,R,2.2,.8,1.2,2.2,1,2); });
    wall(f1,s1,f1,-1.9,-.6,E2,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R); glass(g,sx,R,1.8,.9,1.2,2.2,1,2); });
    // zelený štít s oknom (nie šindeľ ako hlavný blok)
    { const p0=P(f0,s1), p1=P(f1,s1), pm=P((f0+f1)/2,s1);
      const cv=texCanvas(232,136,g=>{ klcPaint(GREEN)(g,232,136); klcGlass(g,100,40,32,56,'#f2f2ee',1,2); });
      const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute([p0.x,Y(E2),p0.z, p1.x,Y(E2),p1.z, pm.x,Y(R2),pm.z],3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, .5,1],2)); geo.computeVertexNormals();
      const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv), side:THREE.DoubleSide })); m.castShadow=true; scene.add(m); }
    gable(f0,f1,-5.0,s1,E2,R2,.35,'s',shM);
    quad([[f0-.35,s1+.36,E2-.4],[f1+.35,s1+.36,E2-.4],[f1+.35,s1+.36,E2-.25],[f0-.35,s1+.36,E2-.25]],grayM,1,1); }   // žľab

  // --- zadné krídlo (f 6,2…14,7, s −9,29…−1,9): sivá strecha s hrebeňom pozdĺž f, šindľový štít, komín, klimatizácie ---
  { const f0=F1, f1=14.7, s0=SB, s1=-1.9, E3=3.0, R3=6.3;
    wall(f1,s0,f0,s0,-.6,E3,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R); glass(g,sx,R,1.6,1.1,1.1,2.3,2,2); glass(g,sx,R,5.4,.8,1.4,2.2,1,1); });
    wall(f1,s1,f1,s0,-.6,E3,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R); glass(g,sx,R,3.2,1.0,1.1,2.2,2,2); });
    wall(f0,s1,f1,s1,-.6,E3,(g,W,H,sx,R)=>{ klcPaint(GREEN)(g,W,H); plinth(g,W,H,sx,R); });
    gable(s0,s1,4.1,f1,E3,R3,.3,'f',grayM);
    tri([[f1,s0,E3],[f1,s1,E3],[f1,(s0+s1)/2,R3]],shM);
    const sm=(s0+s1)/2, kk=(R3-E3)/((s1-s0)/2), sc=-4.3, yr=E3+(s1-sc)*kk;                // komín na streche k ceste
    box(11.2,sc,yr-.6,.6,.6,R3+.9-yr+.6,new THREE.MeshLambertMaterial({ color:0x9a4e36 }));
    box(11.2,sc,R3+.9,.72,.72,.1,grayM);
    const ac=new THREE.MeshLambertMaterial({ color:0xeceeee });
    box(9.0,s0-.2,1.9,.85,.3,.6,ac); box(3.4,SB-.2,2.1,.85,.3,.6,ac); }

  DESKA_FRAME={ P, nx, nz };
  // výšky pre kolízie stíhačky / vrtuľníka, stromy z terasy a z pôdorysu preč
  b.yT=Y(RID); b.yG=Y(E);
  { const c=P(-1.6,-4.7); removeTreesNear(c.x,c.z,5.5); const c2=P(7,-4.5); removeTreesNear(c2.x,c2.z,8.5); }
}

// protestujúci pred Deska barom: zelené tričko, nohavice v arktickom maskáči, holá hlava, čierne slnečné okuliare, transparent
function deskaCamoTex(){   // arktický maskáč: biela s machuľami svetlosivej a sivomodrej
  const cv=texCanvas(128,128,g=>{ g.fillStyle='#eef0f1'; g.fillRect(0,0,128,128);
    let sd=11; const r=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647; };
    for(const [col,n] of [['#b9c0c6',22],['#8e99a3',16],['#d4d9dc',18]]) for(let i=0;i<n;i++){ g.fillStyle=col; g.beginPath();
      const x=r()*128, y=r()*128, k=4+r()*4; for(let j=0;j<k;j++){ const a=j/k*Math.PI*2, rr=5+r()*9; g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr*1.3); } g.fill(); } });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t;
}
function buildDeskaProtester(){
  if(!DESKA_FRAME) return;
  const { P, nx, nz }=DESKA_FRAME, p=P(-1.6,2.3), gy=groundH(p.x,p.z), h=Math.atan2(nx,nz);   // roh pri terase, tvárou k ceste
  const g=new THREE.Group(); g.position.set(p.x,gy,p.z); g.rotation.y=h;
  const M=c=>new THREE.MeshLambertMaterial({ color:c }), skin=M(0xf1c9a5), shirt=M(0x3f9a3a);
  const camo=new THREE.MeshLambertMaterial({ map:deskaCamoTex() }), black=new THREE.MeshPhongMaterial({ color:0x080808, shininess:90, specular:0x666666 });
  const add=(geo,mat,x,y,z,rx)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); if(rx) m.rotation.x=rx; g.add(m); return m; };
  for(const x of [-.11,.11]){ add(new THREE.BoxGeometry(.15,.8,.17),camo,x,.4,0); add(new THREE.BoxGeometry(.15,.08,.26),M(0x2a2a2a),x,.04,.04); }   // nohavice, topánky
  add(new THREE.BoxGeometry(.44,.62,.25),shirt,0,1.11,0);
  add(new THREE.CylinderGeometry(.06,.07,.1,8),skin,0,1.46,0);                       // krk
  add(new THREE.SphereGeometry(.135,14,10),skin,0,1.6,0);                            // holá hlava
  add(new THREE.BoxGeometry(.24,.05,.03),black,0,1.62,.12);                          // okuliare: sklá + rám
  for(const x of [-.135,.135]) add(new THREE.BoxGeometry(.012,.02,.14),black,x,1.63,.05);   // stranice
  // ľavá ruka dolu (rukáv + predlaktie), pravá hore k žrdi
  add(new THREE.BoxGeometry(.12,.24,.13),shirt,-.28,1.3,0); add(new THREE.BoxGeometry(.1,.38,.11),skin,-.28,.99,0);
  add(new THREE.BoxGeometry(.12,.24,.13),shirt,.28,1.3,.03,-.35); add(new THREE.BoxGeometry(.1,.38,.11),skin,.29,1.6,.12,-.35);
  add(new THREE.CylinderGeometry(.018,.018,1.6,5),M(0x8a7a5a),.3,1.55,.16);   // žrď po spodnú hranu kartónu
  const tx=new THREE.CanvasTexture(texCanvas(512,192,(c,W,H)=>{ c.fillStyle='#c9a46a'; c.fillRect(0,0,W,H);      // kartón, písané fixkou
    c.fillStyle='rgba(120,85,40,.25)'; for(let y=8;y<H;y+=10) c.fillRect(0,y,W,2);
    c.save(); c.translate(W/2,H/2); c.rotate(-.04); c.fillStyle='#141414'; c.textAlign='center'; c.textBaseline='middle';
    c.font='bold 58px "Comic Sans MS", "Marker Felt", sans-serif'; c.fillText('kiskaty uže!1!1!!!',0,4); c.restore(); }));
  for(const back of [0,1]){ const b=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.4),new THREE.MeshLambertMaterial({ map:tx }));
    b.position.set(.3,2.55,.16+(back? -.006 : .006)); if(back) b.rotation.y=Math.PI; g.add(b); }
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; }); g.rotation.order='YXZ'; scene.add(g);
  PROTEST.push({ g, x:p.x, z:p.z, x0:p.x, z0:p.z, h0:h, gy, y:0, st:'stand', t:0, vx:0, vz:0, vy:0, tilt:0, active:true, lang:'sk',
    sayList:['Kiskaty uže!','Hanba!','Au! Ja tu len protestujem!','Toto si zapamätám!'] });
}
