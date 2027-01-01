'use strict';
// Levice 3D – budovy okolo Námestia hrdinov: mestský úrad, hotel Golden Eagle, hotel Lev, Kleinov (vežičkový) dom
// podľa fotiek z Wikimedia Commons; hotel Astrum Laus, OC Ditúria (v hre Riťúlia), Dom potravín „Kanárik“ a pošta podľa OSM, LLS a ortofota
// (fotky sa nenašli – fasády sú všeobecné). Steny sú opakované polia fasády (jedna textúra na budovu), priečelia s
// osobitnými prvkami (štíty, veže, stĺpy, hodiny) sú samostatné diely. Volá sa: namMark() po bldInit, buildNamestie() cez staticBuild.

const NAM_ID={ vuez:58380743, jozef:58398193, eagle:58380430, astrum:58380854, klein:58382360, lev:58382261, dituria:372647308, kanarik:58387816, posta:1368134769, bellis:58388702, kalvin:58382696, sud:58381124,
  mlyn:58398677, silo:58380425, silo2:1375706290 };
// mestský úrad je v OSM multipolygón (relácia 2261596) – do dát hry sa nedostal; obrys a nádvorie z ciest 58381681 a 58391526
// (drobné zuby obrysu vynechané – priečelie k námestiu je jedna rovná stena)
const NAM_MSU_OUT=[[48.2191162,18.6061816],[48.219326,18.6059319],[48.2193799,18.6060334],[48.2194961,18.6062604],[48.2195562,18.6063661],
  [48.2192988,18.6066784],[48.2191196,18.6063434],[48.2190643,18.6062431]];
const NAM_MSU_IN=[[48.2192895,18.6064634],[48.2193063,18.6064431],[48.2192813,18.6063956],[48.2193729,18.6062769],[48.2194018,18.6063306],[48.2194187,18.6063105],
  [48.219336,18.6061586],[48.2193159,18.6061825],[48.2192908,18.6061359],[48.219205,18.6062383],[48.2192301,18.6062849],[48.2192089,18.6063094]];
const NAM={ b:{}, msu:null };

function namLL(a){ const p=a.map(q=>project(q[0],q[1])); return polyArea(p)<0? p.reverse() : p; }
function namCcw(pts){ return polyArea(pts)<0? pts.slice().reverse() : pts.slice(); }
function namGround(pts){ let g0=1e9, g1=-1e9; for(const p of pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); } return { g0, g1 }; }
// výšky budov: odkvap (yE) nad najvyšším terénom pod budovou, výška strechy (rh)
const NAM_SPEC={
  msu:{ eave:15.4, rh:7, gf:5 },
  eagle:{ eave:8.6, gf:4.2 },
  klein:{ eave:9.2, rh:5, gf:4.2 },
  lev:{ eave:9.8, rh:5.2, gf:4.4 },
  astrum:{ eave:16.6, gf:4.4 },
  bellis:{ eave:8.2, rh:5.6, gf:4.1 },
  kalvin:{ eave:14.2, rh:6.5, gf:4.6 },
  jozef:{ eave:14, rh:6, gf:4.4 },
  vuez:{ eave:10.8, rh:3.6, gf:4 },
  dituria:{ eave:9, gf:4.6 },
  kanarik:{ gf:4.6 },
  posta:{ eave:11.4, gf:4 },
  sud:{ eave:15.6, rh:2.7, gf:4.2 },
  mlyn:{ eave:15.2, rh:7.5, gf:3.6 },
  silo:{ eave:26, rh:1.2, gf:4 },
  silo2:{ eave:11, rh:4, gf:4 } };

function namMark(){
  for(const b of WORLD.buildings){ const k=Object.keys(NAM_ID).find(n=>NAM_ID[n]===b.id); if(!k || b.custom) continue;
    b.custom='nam-'+k; NAM.b[k]=b; }
  { const D=NAM.b.dituria; if(D){ D.name='Riťúlia'; D.ownLogo=true; if(D.shop) D.shop.name='Riťúlia'; } }      // skutočný názov z OSM sa v hre nesmie ukázať; logá má centrum vlastné (ditLogo)
  // mestský úrad – nová budova (kolízia, minimapa, stíhačka)
  const out=namLL(NAM_MSU_OUT), c=centroid(out), area=polyArea(out);
  const m={ pts:out, cx:c.x, cz:c.z, area, levels:3, lv:3, kind:'public', name:'Mestský úrad Levice', historic:'building', id:2261596, custom:'nam-msu' };
  m.rad=Math.max(...out.map(p=>Math.hypot(p.x-c.x,p.z-c.z)))+3; m.obb=footprintOBB(out,area);
  // budovy z dát, ktoré by stáli v obryse úradu (napr. časti LLS) sa skryjú
  for(const q of WORLD.buildings) if(q.pts && !q.custom && pointInPoly(q.cx,q.cz,out)){ q.noRender=true; q.ghost=true; }
  WORLD.buildings.push(m); NAM.b.msu=m; NAM.msu=m;
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of out){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); }
  for(let x=x0;x<x1+25;x+=25) for(let z=z0;z<z1+25;z+=25) WORLD.bldGrid.add(Math.min(x,x1),Math.min(z,z1),m);
  // výšky vopred (tabule obchodov v buildShopDetails, stíhačka, vrtuľník)
  for(const k in NAM.b){ const b=NAM.b[k], pts=namCcw(b.pts), { g0, g1 }=namGround(pts), S=NAM_SPEC[k];
    let yE= S.eave!==undefined? g1+S.eave : g0+(b.lid? b.lid.h : 12);
    b.namG0=g0; b.namG1=g1; b.namE=yE; b.yG=g1+S.gf;
    b.yT= (k==='eagle' || k==='astrum') && b.lid? g0+b.lid.h : yE+(S.rh||0);
    if(k==='astrum' || k==='bellis' || k==='kanarik' || k==='posta' || k==='jozef') b.namSigns=true;   // vlastné nápisy na fasáde – bez všeobecných tabúľ obchodov
    if(!b.obb) b.obb=footprintOBB(pts,Math.abs(polyArea(pts))); }
}

// --- pomocné funkcie ---
// textúra jedného poľa fasády (šírka bw m) po celej výške y0..yE; draw(g,W,H,sx,sy,hy) – hy(m) = riadok pre výšku m nad g1
// plátno má NAM_BAYS polí vedľa seba (každé okno má vlastnú náhodu rozsvietenia v noci)
const NAM_BAYS=4;
function namBayMat(bw, y0, yE, g1, ppm, draw){
  const W=Math.min(1024,Math.pow(2,Math.ceil(Math.log2(NAM_BAYS*bw*ppm)))), H=Math.min(1024,Math.pow(2,Math.ceil(Math.log2((yE-y0)*ppm)))), Wb=W/NAM_BAYS, sx=Wb/bw, sy=H/(yE-y0);
  const cv=texCanvas(W,H,g=>{ for(let k=0;k<NAM_BAYS;k++){ g.save(); g.translate(k*Wb,0); g.beginPath(); g.rect(0,0,Wb,H); g.clip();
    // facWinMark zapisuje súradnice bez posunu – preto okná poľa k posunieme dodatočne
    const n0=(cv0=>cv0._win? cv0._win.length : 0)(g.canvas); draw(g,Wb,H,sx,sy,m=>H-(g1+m-y0)*sy,k);
    const L=g.canvas._win; if(L) for(let i=n0;i<L.length;i++) L[i][0]+=k*Wb;
    g.restore(); } });
  const tex=new THREE.CanvasTexture(cv); tex.wrapS=THREE.RepeatWrapping; tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide });
}
// všetky steny obrysu (okrem vynechaných) ako jedna sieť s opakovaným poľom fasády
function namWalls(pts, y0, yE, bw, mat, skip){
  const pos=[], uv=[], nrm=[], idx=[]; let n=0;
  for(let i=0;i<pts.length;i++){ if(skip && skip.has(i)) continue; const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.05) continue;
    const nx=(c.z-a.z)/L, nz=-(c.x-a.x)/L, u=Math.max(1,Math.round(L/bw))/NAM_BAYS;
    // u = 0 vľavo pri pohľade zvonka (bod c)
    pos.push(c.x,y0,c.z, a.x,y0,a.z, a.x,yE,a.z, c.x,yE,c.z); uv.push(0,0, u,0, u,1, 0,1);
    for(let k=0;k<4;k++) nrm.push(nx,0,nz);
    idx.push(n,n+1,n+2, n,n+2,n+3); n+=4; }
  if(!n) return null;
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3)); geo.setIndex(idx);
  const m=new THREE.Mesh(geo,mat); m.castShadow=true; m.receiveShadow=true; scene.add(m); return m;
}
// hrany obrysu otočené k bodu (x,z): [{ i, a, c, L, nx, nz, dot }]
function namEdges(pts, x, z){
  const out=[]; for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.05) continue;
    const nx=(c.z-a.z)/L, nz=-(c.x-a.x)/L, mx=(a.x+c.x)/2, mz=(a.z+c.z)/2, d=Math.hypot(x-mx,z-mz)||1;
    out.push({ i, a, c, L, nx, nz, dot:(nx*(x-mx)+nz*(z-mz))/d }); }
  return out;
}
// šikmá strecha po celom obvode (valba nad nepravidelným pôdorysom), hore plošina; bez možnosti plochá
function namRoof(pts, yE, rh, pitchDeg, color, over){
  let rp=pts, inset=null, d=0;
  for(const tol of [.5,1.2,2.2]){ rp=rdp(pts.concat([pts[0]]),tol); rp.pop(); if(rp.length<3 || polyArea(rp)<=0){ rp=pts; continue; }
    for(const dd of [7,6,5,4.5,4,3.5,3,2.5,2]){ inset=insetPolygon(rp,dd); if(inset){ d=dd; break; } }
    if(inset) break; }
  if(!inset){ flatRoof(pts,yE,color); return yE; }
  const o=over? insetPolygon(rp,-over) : null, h=Math.min(rh, d*Math.tan(pitchDeg*Math.PI/180));
  slopedRim(o||rp, inset, yE-(o? .15 : 0), yE+h, color); flatRoof(inset, yE+h, color); return yE+h;
}
// barokovo zvlnený štít (šírka w, výška h): obrys pre Shape
function namGableShape(w, h, k){
  const s=new THREE.Shape(), a=k===undefined? .22 : k;
  s.moveTo(-w/2,-.3); s.lineTo(-w/2,h*a);
  s.bezierCurveTo(-w*.44,h*.72, -w*.17,h*.5, -w*.08,h*.86); s.quadraticCurveTo(0,h*1.04, w*.08,h*.86);
  s.bezierCurveTo(w*.17,h*.5, w*.44,h*.72, w/2,h*a); s.lineTo(w/2,-.3); s.lineTo(-w/2,-.3);
  return s;
}
// štít pred stenou v bode p (normála nx,nz), päta vo výške y; tex = plátno líca (celý obrys štítu)
function namGable(p, nx, nz, y, w, h, color, cv, k){
  const G=new THREE.Group(); G.position.set(p.x,y,p.z); G.rotation.y=Math.atan2(nx,nz); scene.add(G);
  const sh=namGableShape(w,h,k), body=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{ depth:.55, bevelEnabled:false, curveSegments:10 }), new THREE.MeshLambertMaterial({ color }));
  body.position.z=-.4; body.castShadow=true; G.add(body);
  if(cv){ const geo=new THREE.ShapeGeometry(sh,10), P=geo.attributes.position, U=geo.attributes.uv;
    for(let i=0;i<P.count;i++) U.setXY(i,(P.getX(i)+w/2)/w,(P.getY(i)+.3)/(h*1.04+.3));
    const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const f=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex })); f.position.z=.16; G.add(f); }
  return G;
}
// cibuľová kupola (polomer r) so špicom
function namOnion(r, color){
  const pts=[[0,0],[r,0],[r*1.12,r*.32],[r*1.02,r*.78],[r*.6,r*1.18],[r*.2,r*1.5],[r*.09,r*1.75],[r*.14,r*1.9],[r*.05,r*2.05],[0,r*2.1]].map(q=>new THREE.Vector2(q[0],q[1]));
  const G=new THREE.Group(), m=new THREE.Mesh(new THREE.LatheGeometry(pts,16),new THREE.MeshLambertMaterial({ color })); m.castShadow=true; G.add(m);
  const sp=new THREE.Mesh(new THREE.CylinderGeometry(.03,.05,r*1.4,5),new THREE.MeshLambertMaterial({ color:0x2d3330 })); sp.position.y=r*2.1+r*.7; G.add(sp);
  return G;
}
function namBox(x,y,z,w,h,d,rot,mat){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y+h/2,z); m.rotation.y=rot; m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; }
// okno s rámom a sklom (sklo svieti v noci)
function namWin(g,x,y,w,h,frame,arch){
  g.fillStyle='rgba(0,0,0,.2)'; g.fillRect(x-2,y-2,w+4,h+4);
  g.fillStyle=frame; g.fillRect(x,y,w,h);
  if(arch){ g.beginPath(); g.ellipse(x+w/2,y+1,w/2,w*.42,0,Math.PI,0); g.fill(); }
  const f=Math.max(2,w*.09), gr=g.createLinearGradient(x,y,x+w,y+h); gr.addColorStop(0,'#55697a'); gr.addColorStop(.45,'#8ea2b2'); gr.addColorStop(.6,'#4c5d6b'); gr.addColorStop(1,'#37434e');
  g.fillStyle=gr; g.fillRect(x+f,y+f,w-2*f,h-2*f); facWinMark(g,x+f,y+f,w-2*f,h-2*f);
  if(arch){ g.beginPath(); g.ellipse(x+w/2,y+f+1,w/2-f,w*.42-f,0,Math.PI,0); g.fill(); }
  g.fillStyle=frame; g.fillRect(x+w/2-f/2,y,f,h); g.fillRect(x,y+h*.32,w,f*.8);
}
function namNoise(g,W,H,n,dark){ for(let i=0;i<W*H/n;i++){ g.fillStyle=Math.random()<.5? 'rgba(0,0,0,'+(dark||.04)+')' : 'rgba(255,255,255,.05)'; g.fillRect(Math.random()*W,Math.random()*H,2,2); } }
// sedlová/valbová lišta (rímsa) – tieň pod odkvapom
function namCornice(g,W,y,h,col){ g.fillStyle=col; g.fillRect(0,y,W,h); g.fillStyle='rgba(0,0,0,.22)'; g.fillRect(0,y+h,W,Math.max(2,h*.35)); }

// ============ Mestský úrad (Námestie hrdinov 1) – podľa fotiek „Levice-2012-03-05-city hall“, „…square-city hall 5“, „…square7“ ============
// krémová historizujúca budova (3 podlažia), bosované prízemie, okná so šambránami a frontónmi, vysoká valbová strecha zo
// zelenosivej krytiny, na nárožiach k námestiu okrúhle vežičky s cibuľovými kupolami, v strede priečelia štít s hodinami a vežičkou
function namBuildMsu(){
  const b=NAM.b.msu; if(!b) return;
  const pts=namCcw(b.pts), hole=namLL(NAM_MSU_IN), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.msu, C=WORLD.squareC||{ x:b.cx+60, z:b.cz-60 };
  const wallC='#e6dcc1', roofC=0x67796f;
  const floors=(g,W,H,sx,sy,hy,front)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,60);
    // bosované prízemie, sokel
    for(let y=.9;y<S.gf;y+=.55){ g.fillStyle='rgba(120,100,70,.28)'; g.fillRect(0,hy(y),W,2); }
    g.fillStyle='#c9bd9f'; g.fillRect(0,hy(.9),W,H-hy(.9));
    namCornice(g,W,hy(S.gf),.32*sy,'#efe6cf'); namCornice(g,W,hy(10.2),.22*sy,'#efe6cf');
    namCornice(g,W,hy(S.eave)-.5*sy+1,.55*sy,'#f1e9d4');
    g.fillStyle='rgba(150,130,95,.25)'; for(let y=S.eave-1.3;y<S.eave-.6;y+=.18) g.fillRect(0,hy(y),W,1);   // zubořez pod rímsou
  };
  const bay=(g,W,H,sx,sy,hy)=>{ floors(g,W,H,sx,sy,hy);
    const ww=1.25*sx, x=(W-ww)/2;
    namWin(g,x,hy(3.9),ww,2.4*sy,'#f2ede2',true);
    namWin(g,x,hy(8.9),ww,2.8*sy,'#f2ede2'); g.fillStyle='#efe6cf'; g.beginPath(); g.moveTo(x-.25*sx,hy(9.15)); g.lineTo(x+ww/2,hy(9.75)); g.lineTo(x+ww+.25*sx,hy(9.15)); g.fill();   // frontón
    namWin(g,x,hy(13.3),ww,2.2*sy,'#f2ede2'); g.fillStyle='#efe6cf'; g.fillRect(x-.2*sx,hy(13.45),ww+.4*sx,.15*sy);
    g.fillStyle='#ded2b2'; g.fillRect(x-.1*sx,hy(6.15),ww+.2*sx,.14*sy); g.fillRect(x-.1*sx,hy(11),ww+.2*sx,.14*sy); };
  const mat=namBayMat(3.4,y0,yE,g1,40,bay);
  // priečelie = najdlhšia stena k námestiu (vlastné plátno so vstupom a oblúkovými oknami)
  const E=namEdges(pts,C.x,C.z).filter(e=>e.dot>.3 && e.L>14).sort((p,q)=>q.L-p.L), F=E[0];
  namWalls(pts,y0,yE,3.4,mat,F? new Set([F.i]) : null);
  // nádvorie: steny dnu (normála do nádvoria → obrys v opačnom poradí)
  const hr=hole.slice().reverse(); namWalls(hr,y0,yE,3.4,mat);
  if(F){ facadeWall(F.a,F.c,y0,yE,40,(g,W,H,sx,R,sy,L)=>{ const hy=m=>R(g1+m); floors(g,W,H,sx,sy,hy,true);
      const n=Math.max(5,Math.round(L/3.4)), bw=L/n, mid=(n-1)/2;
      for(let k=0;k<n;k++){ const u=(k+.5)*bw, ww=(Math.abs(k-mid)<1.6? 1.45 : 1.25)*sx, x=u*sx-ww/2, cen=Math.abs(k-mid)<1.6;
        if(Math.abs(k-mid)<.6){                                                     // vstup s oblúkom a erbom nad ním
          g.fillStyle='#d9cfb4'; g.fillRect(x-.5*sx,hy(4.4),ww+sx,4.4*sy); g.fillStyle='#3e2f25'; g.fillRect(x,hy(3.3),ww,3.3*sy);
          g.beginPath(); g.ellipse(x+ww/2,hy(3.3),ww/2,.6*sy,0,Math.PI,0); g.fill(); g.fillStyle='#5a4535'; g.fillRect(x+ww/2-1,hy(3.3),2,3.3*sy);
          g.fillStyle='#c0392b'; g.fillRect(x+ww/2-.35*sx,hy(4.8),.7*sx,.8*sy); g.fillStyle='#f4f4f4'; g.fillRect(x+ww/2-.06*sx,hy(4.7),.12*sx,.55*sy); }
        else namWin(g,x,hy(3.9),ww,2.4*sy,'#f2ede2',true);
        namWin(g,x,hy(cen? 9.2 : 8.9),ww,(cen? 3.2 : 2.8)*sy,'#f2ede2',cen);
        if(!cen){ g.fillStyle='#efe6cf'; g.beginPath(); g.moveTo(x-.25*sx,hy(9.15)); g.lineTo(x+ww/2,hy(9.75)); g.lineTo(x+ww+.25*sx,hy(9.15)); g.fill(); }
        namWin(g,x,hy(13.3),ww,2.2*sy,'#f2ede2'); }
      // pilastre stredného rizalitu
      for(const s of [-1,1]){ g.fillStyle='rgba(255,250,235,.55)'; g.fillRect((L/2+s*2.75*bw)*sx-.25*sx,hy(S.eave-.6),.5*sx,hy(S.gf)-hy(S.eave-.6)); } });
  }
  // strecha: zo všetkých strán k hrebeňu, nad nádvorím otvor
  const d=5, rh=S.rh, ins=insetPolygon(pts,d), hx=insetPolygon(hole,-d*.7), ov=insetPolygon(pts,-.45);
  if(ins && hx){ slopedRim(ov||pts,ins,yE-.15,yE+rh,roofC); slopedRim(hole,hx,yE,yE+rh*.7,roofC);
    const top=yE+rh;
    const shp=new THREE.Shape(ins.map(p=>new THREE.Vector2(p.x,p.z))); shp.holes.push(new THREE.Path(hx.map(p=>new THREE.Vector2(p.x,p.z))));
    const geo=new THREE.ShapeGeometry(shp); geo.rotateX(Math.PI/2); const P=geo.attributes.position; for(let i=0;i<P.count;i++) P.setY(i,top);
    geo.computeVertexNormals(); const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:roofC, side:THREE.DoubleSide })); m.castShadow=true; scene.add(m);
    // zvislý pás medzi hrebeňom strechy nádvoria a vrchom strechy
    slopedRim(hx,hx,yE+rh*.7,top,roofC); }
  else namRoof(pts,yE,rh,48,roofC,.45);
  b.yT=yE+rh;
  if(!F) return;
  const ux=(F.c.x-F.a.x)/F.L, uz=(F.c.z-F.a.z)/F.L, rot=Math.atan2(F.nx,F.nz), wallM=new THREE.MeshLambertMaterial({ color:0xe6dcc1 }), corM=new THREE.MeshLambertMaterial({ color:0xf1e9d4 });
  const P=(t,o)=>({ x:F.a.x+ux*t+F.nx*o, z:F.a.z+uz*t+F.nz*o });
  // nárožné vežičky s cibuľovými kupolami
  const tm=mat.clone(); tm.map=mat.map.clone(); tm.map.needsUpdate=true; tm.map.repeat.set(3/NAM_BAYS,1);
  for(const t of [1.6, F.L-1.6]){ const p=P(t,.6), r=2.1;
    const tw=new THREE.Mesh(new THREE.CylinderGeometry(r,r,yE-y0,16),tm); tw.position.set(p.x,(yE+y0)/2,p.z); tw.castShadow=true; scene.add(tw);
    const tu=new THREE.Mesh(new THREE.CylinderGeometry(r,r,3.2,16),wallM); tu.position.set(p.x,yE+1.6,p.z); tu.castShadow=true; scene.add(tu);
    const cr=new THREE.Mesh(new THREE.CylinderGeometry(r+.25,r+.25,.5,16),corM); cr.position.set(p.x,yE+3.2,p.z); scene.add(cr);
    const on=namOnion(r*.95,0x4d6560); on.position.set(p.x,yE+3.45,p.z); scene.add(on); }
  // stredný štít s hodinami a vežičkou
  const pc=P(F.L/2,.1); const cv=texCanvas(512,320,(g,W,H)=>{ facPlaster(g,W,H,'#e9dfc5'); namNoise(g,W,H,70);
    g.strokeStyle='#d2c6a6'; g.lineWidth=6; g.strokeRect(40,30,W-80,H-60);
    const cx=W/2, cy=H*.5, r=H*.2; g.fillStyle='#f7f5ef'; g.beginPath(); g.arc(cx,cy,r,0,Math.PI*2); g.fill(); g.strokeStyle='#2a2a2a'; g.lineWidth=5; g.stroke();
    for(let k=0;k<12;k++){ const a=k*Math.PI/6; g.fillStyle='#222'; g.fillRect(cx+Math.sin(a)*r*.8-2,cy-Math.cos(a)*r*.8-2,4,4); }
    g.lineWidth=6; g.beginPath(); g.moveTo(cx,cy); g.lineTo(cx+r*.45,cy-r*.15); g.moveTo(cx,cy); g.lineTo(cx-r*.1,cy-r*.75); g.stroke();
    for(const s of [-1,1]) namWin(g,cx+s*r*2.1-24,H*.62,48,70,'#f2ede2',true); });
  namGable(pc,F.nx,F.nz,yE-.2,10.5,7.5,0xe6dcc1,cv,.35);
  const lt=P(F.L/2,-1.4), ly=yE+7.2;
  namBox(lt.x,ly-1,lt.z,1.6,2.6,1.6,rot,wallM);
  const sp=new THREE.Mesh(new THREE.ConeGeometry(1.25,4.2,8),new THREE.MeshLambertMaterial({ color:0x4d6560 })); sp.position.set(lt.x,ly+1.6+2.1,lt.z); sp.castShadow=true; scene.add(sp);
  // balkón nad vstupom
  { const p=P(F.L/2,.75), gy=g1; namBox(p.x,gy+S.gf+.05,p.z,4.6,.3,1.5,rot,corM);
    for(let k=-4;k<=4;k++){ const q=P(F.L/2+k*.55,1.4); namBox(q.x,gy+S.gf+.35,q.z,.08,.9,.08,rot,corM); }
    const q=P(F.L/2,1.45); namBox(q.x,gy+S.gf+1.25,q.z,4.6,.12,.14,rot,corM); }
  // vlajky EÚ, SR a mesta nad vstupom (žrde šikmo zo steny)
  [['eu',-1.4],['sk',0],['lv',1.4]].forEach(([c,o])=>namFlag(P(F.L/2+o,.2),g1+S.gf+1.4,rot,c));
}
// vlajka EÚ / SR / mesta Levice na šikmej žrdi zo steny (päta žrde v bode p vo výške y, rot = natočenie steny)
function namFlagCanvas(col){
  return texCanvas(128,84,(g,W,H)=>{ if(col==='eu'){ g.fillStyle='#1c3f94'; g.fillRect(0,0,W,H); g.fillStyle='#ffd617'; for(let k=0;k<12;k++){ const a=k*Math.PI/6; g.beginPath(); g.arc(W/2+Math.cos(a)*24,H/2+Math.sin(a)*24,3.6,0,Math.PI*2); g.fill(); } }
    else if(col==='sk'){ for(const [i,c] of ['#ffffff','#0b4ea2','#ee1c25'].entries()){ g.fillStyle=c; g.fillRect(0,i*H/3,W,H/3+1); }
      g.fillStyle='#ee1c25'; g.fillRect(24,18,30,40); g.fillStyle='#fff'; g.fillRect(37,22,4,30); g.fillRect(31,28,16,3); g.fillRect(29,36,20,3); g.fillStyle='#0b4ea2'; g.fillRect(24,50,30,8); }
    else { g.fillStyle='#f3c623'; g.fillRect(0,0,W,H); g.fillStyle='#1f8a3a'; g.fillRect(0,H/2,W,H/2); } });
}
function namFlag(p, y, rot, col){
  const G=new THREE.Group(); G.position.set(p.x,y,p.z); G.rotation.y=rot; scene.add(G);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,2.4,5),new THREE.MeshLambertMaterial({ color:0x9a9a9a })); pole.rotation.x=.55; pole.position.set(0,1,.55); G.add(pole);
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(.75,1.5),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(namFlagCanvas(col)), side:THREE.DoubleSide })); fl.rotation.z=Math.PI/2; fl.rotation.y=Math.PI/2;
  fl.position.set(0,1.25,1.05); G.add(fl);
  return G;
}

// ============ Hotel Golden Eagle (Námestie hrdinov 12) – podľa fotiek „Hotel Golden Eagle, Levice1–5“ ============
// žltá secesná budova, prízemie s oblúkovými oknami, 1. poschodie s hnedými oknami a balkónom, vysoká svetlá strecha, na priečelí
// 5 zvlnených štítov – v strede najväčší s nápisom HOTEL GOLDEN EAGLE a orlom
function namBuildEagle(){
  const b=NAM.b.eagle; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.eagle, C=WORLD.squareC||{ x:b.cx+50, z:b.cz+50 };
  const wallC='#e6cf7f', top=b.lid? g0+b.lid.h : yE+7;
  const bay=(g,W,H,sx,sy,hy)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,60);
    g.fillStyle='#d6bd6c'; g.fillRect(0,hy(.7),W,H-hy(.7));
    for(let y=.7;y<S.gf;y+=.6){ g.fillStyle='rgba(150,120,50,.3)'; g.fillRect(0,hy(y),W,2); }
    namCornice(g,W,hy(S.gf),.3*sy,'#efdc98');
    // zvlnená rímsa pod strechou
    g.fillStyle='#efdc98'; g.beginPath(); g.moveTo(0,hy(S.eave)); for(let x=0;x<=W;x+=4) g.lineTo(x,hy(S.eave-.45-.18*Math.sin(x/W*Math.PI*2))); g.lineTo(W,hy(S.eave)); g.fill();
    const ww=1.3*sx, x=(W-ww)/2;
    namWin(g,x,hy(3.6),ww,2.7*sy,'#7a4a26',true);
    namWin(g,x,hy(7.3),ww,2.3*sy,'#7a4a26');
    g.fillStyle='#efdc98'; g.fillRect(x-.15*sx,hy(7.45),ww+.3*sx,.18*sy); g.fillRect(x-.1*sx,hy(5),ww+.2*sx,.12*sy);
    g.fillStyle='rgba(200,170,90,.6)'; for(const s of [-1,1]) g.fillRect(W/2+s*(ww/2+.45*sx)-.06*sx,hy(S.eave-.6),.12*sx,hy(S.gf+.3)-hy(S.eave-.6)); };
  const mat=namBayMat(3.6,y0,yE,g1,40,bay);
  namWalls(pts,y0,yE,3.6,mat);
  namRoof(pts,yE,top-yE,58,0xd9d9d4,.4); b.yT=top;
  // štíty na priečelí k námestiu (najdlhšia stena)
  const F=namEdges(pts,C.x,C.z).filter(e=>e.dot>.2 && e.L>15).sort((p,q)=>q.L-p.L)[0]; if(!F) return;
  const ux=(F.c.x-F.a.x)/F.L, uz=(F.c.z-F.a.z)/F.L, P=t=>({ x:F.a.x+ux*t+F.nx*.12, z:F.a.z+uz*t+F.nz*.12 });
  const small=texCanvas(256,160,(g,W,H)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,60); g.strokeStyle='#f1df9e'; g.lineWidth=5; g.beginPath(); g.ellipse(W/2,H*.42,W*.36,H*.42,0,Math.PI,0); g.stroke();
    namWin(g,W/2-16,H*.42,32,46,'#7a4a26',true); });
  const big=texCanvas(768,400,(g,W,H)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,70);
    g.strokeStyle='#f1df9e'; g.lineWidth=7; g.beginPath(); g.ellipse(W/2,H*.62,W*.42,H*.5,0,Math.PI,0); g.stroke();
    // orol s roztiahnutými krídlami
    const cx=W/2, cy=H*.3; g.fillStyle='#c9a646';
    for(const s of [-1,1]){ g.beginPath(); g.moveTo(cx,cy+18); g.quadraticCurveTo(cx+s*60,cy-40,cx+s*120,cy-6); g.lineTo(cx+s*100,cy+8); g.lineTo(cx+s*110,cy+22); g.lineTo(cx+s*80,cy+26); g.lineTo(cx+s*86,cy+40); g.quadraticCurveTo(cx+s*40,cy+44,cx,cy+50); g.fill(); }
    g.beginPath(); g.ellipse(cx,cy+30,16,34,0,0,Math.PI*2); g.fill(); g.beginPath(); g.arc(cx,cy-12,13,0,Math.PI*2); g.fill();
    g.fillStyle='#b48f35'; g.beginPath(); g.moveTo(cx+10,cy-14); g.lineTo(cx+22,cy-8); g.lineTo(cx+10,cy-4); g.fill();
    g.fillStyle='#8a6a2a'; g.font='bold 54px Georgia, "Times New Roman", serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('HOTEL GOLDEN EAGLE',cx,H*.66,W*.8);
    for(let k=-1;k<=1;k++) namWin(g,cx+k*90-15,H*.75,30,48,'#7a4a26',true); });
  const pos=[.1,.3,.5,.7,.9];
  for(const f of pos){ const c=Math.abs(f-.5)<.01, w=c? 10.5 : 6.4, h=c? 6.2 : 4.1; namGable(P(F.L*f),F.nx,F.nz,yE-.35,w,h,0xe6cf7f,c? big : small); }
  // balkón v strede 1. poschodia
  const rot=Math.atan2(F.nx,F.nz), cm=new THREE.MeshLambertMaterial({ color:0xefdc98 }), ir=new THREE.MeshLambertMaterial({ color:0x2a2622 });
  const q=P(F.L/2), off=(t,o)=>({ x:q.x+ux*t+F.nx*o, z:q.z+uz*t+F.nz*o });
  { const p=off(0,.7); namBox(p.x,g1+S.gf+.1,p.z,6,.25,1.4,rot,cm); const r=off(0,1.35); namBox(r.x,g1+S.gf+.35,r.z,6,.9,.05,rot,ir); }
}

// ============ Hotel Lev (Denk) – podľa fotiek „Levice-2012-03-05-Hotel Lev“, „Levice-Hotel Lev2“, „LeviceHotel Lev“ ============
// okrová dvojpodlažná budova, výklady kaviarní v prízemí, zelenošedá strecha s vikiermi; v strede priečelia biely rizalit so
// stĺpmi, balkónom a vysokou bridlicovou mansardovou vežou, na nároží balkón a atika s erbom a nápisom HOTEL LEV
function namBuildLev(){
  const b=NAM.b.lev; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.lev, C=WORLD.squareC||{ x:b.cx-50, z:b.cz-50 };
  const wallC='#d8bd7d', roofC=0x6f8a7f;
  const bay=(g,W,H,sx,sy,hy)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,50,.05);
    for(let i=0;i<W*H/900;i++){ g.fillStyle='rgba(120,100,60,.08)'; g.fillRect(Math.random()*W,Math.random()*H,Math.random()*18,Math.random()*30); }   // ošúchaná omietka
    g.fillStyle='#c1a76b'; g.fillRect(0,hy(.6),W,H-hy(.6));
    namCornice(g,W,hy(S.gf+.2),.35*sy,'#e6d29c'); namCornice(g,W,hy(S.eave)-.6*sy,.6*sy,'#e6d29c');
    // výklad v prízemí s rámom, nad ním pás pre tabuľu
    const vx=.35*sx, vw=W-.7*sx; g.fillStyle='#b99c5c'; g.fillRect(vx-.12*sx,hy(3.4),vw+.24*sx,3*sy);
    const gr=g.createLinearGradient(0,hy(3.2),0,hy(.6)); gr.addColorStop(0,'#3a4146'); gr.addColorStop(1,'#59656c');
    g.fillStyle=gr; g.fillRect(vx,hy(3.2),vw,2.6*sy); facWinMark(g,vx,hy(3.2),vw,2.6*sy,true);
    g.fillStyle='#b99c5c'; g.fillRect(W/2-.05*sx,hy(3.2),.1*sx,2.6*sy);
    const ww=1.15*sx, x=(W-ww)/2; namWin(g,x,hy(7.6),ww,2*sy,'#f1ece2');
    g.fillStyle='#e6d29c'; g.fillRect(x-.2*sx,hy(7.85),ww+.4*sx,.22*sy); g.fillRect(x-.12*sx,hy(5.55),ww+.24*sx,.12*sy);
    g.beginPath(); g.ellipse(x+ww/2,hy(7.85),.35*sx,.25*sy,0,Math.PI,0); g.fill(); };
  const mat=namBayMat(3.3,y0,yE,g1,40,bay);
  namWalls(pts,y0,yE,3.3,mat);
  const yR=namRoof(pts,yE,S.rh,45,roofC,.45); b.yT=yR;
  const F=namEdges(pts,C.x,C.z).filter(e=>e.dot>.3 && e.L>12).sort((p,q)=>q.L-p.L)[0]; if(!F) return;
  const ux=(F.c.x-F.a.x)/F.L, uz=(F.c.z-F.a.z)/F.L, rot=Math.atan2(F.nx,F.nz), P=(t,o)=>({ x:F.a.x+ux*t+F.nx*o, z:F.a.z+uz*t+F.nz*o });
  const white=new THREE.MeshLambertMaterial({ color:0xf1eee6 }), ochre=new THREE.MeshLambertMaterial({ color:0xd8bd7d }), slate=new THREE.MeshLambertMaterial({ color:0x48535b });
  // vikiere na streche nad priečelím
  for(let t=4;t<F.L-3;t+=6.5){ const p=P(t,-2.2); namBox(p.x,yE+.6,p.z,1.1,.9,1.6,rot,slate); }
  // vstupný rizalit s vežičkou – rovnaký na priečelí k námestiu aj do ulice ČSA (k Ditúrii), podľa fotky vstupu
  namLevRizalit(F,yE,g1,S);
  const D0=NAM.b.dituria, E2= D0 && namEdges(pts,D0.cx,D0.cz).filter(e=>e.i!==F.i && e.dot>.3 && e.L>10).sort((p,q)=>q.L-p.L)[0];
  if(E2){ namLevRizalit(E2,yE,g1,S); const m=E2.L/2; NAM.levSide={ x:E2.a.x+(E2.c.x-E2.a.x)*m/E2.L, z:E2.a.z+(E2.c.z-E2.a.z)*m/E2.L, nx:E2.nx, nz:E2.nz }; }
  // nárožie (koniec priečelia bližšie k Ditúrii nie – druhý koniec): balkón a atika s erbom a nápisom
  const D=NAM.b.dituria, endT= D && Math.hypot(F.a.x-D.cx,F.a.z-D.cz)>Math.hypot(F.c.x-D.cx,F.c.z-D.cz)? 2.2 : F.L-2.2;
  { const p=P(endT,.8); namBox(p.x,g1+S.gf+.1,p.z,4.5,.25,1.6,rot,ochre);
    const r=P(endT,1.55); namBox(r.x,g1+S.gf+.35,r.z,4.5,.95,.25,rot,new THREE.MeshLambertMaterial({ color:0xcdb57a }));
    const cv=texCanvas(512,300,(g,W,H)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,60);
      g.fillStyle='#e8dcb8'; g.beginPath(); g.moveTo(W*.42,H*.32); g.lineTo(W*.58,H*.32); g.lineTo(W*.58,H*.5); g.quadraticCurveTo(W/2,H*.62,W*.42,H*.5); g.fill();   // erb
      g.fillStyle='#b08a3e'; g.beginPath(); g.arc(W/2,H*.22,16,0,Math.PI*2); g.fill();
      g.fillStyle='#7c6232'; g.font='bold 46px Georgia, serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('HOTEL LEV',W/2,H*.8); });
    namGable(P(endT,.15),F.nx,F.nz,yE-.4,6.5,4.6,0xd8bd7d,cv,.4); }
}
// vstupný rizalit hotela Lev na stene E (podľa fotky vstupu): krémová omietka s bielymi ozdobnými pásmi, dva páry bielych stĺpov
// na vysokých podstavcoch s bielym kanelovaním, medzi nimi balkón s balustrádou, sklenená markíza nad drevenými dverami,
// nad dverami písmená HOTEL LEV, tri okná na poschodí, štít s dvoma medailónmi a oknami, vázy na stĺpoch, za štítom mansardová vežička
function namLevRizalit(E,yE,g1,S){
  const ux=(E.c.x-E.a.x)/E.L, uz=(E.c.z-E.a.z)/E.L, rot=Math.atan2(E.nx,E.nz), P=(t,o)=>({ x:E.a.x+ux*t+E.nx*o, z:E.a.z+uz*t+E.nz*o });
  const t0=E.L/2, rw=Math.min(10,E.L-2), c0=P(t0,0), gy=groundH(c0.x,c0.z), H=yE+1.4-gy, yB=g1+S.gf+.15;   // yB = podlaha balkóna
  (NAM.levRiz=NAM.levRiz||[]).push({ x:c0.x, z:c0.z, nx:E.nx, nz:E.nz });   // polohy vstupov (testy)
  const M=c=>new THREE.MeshLambertMaterial({ color:c });
  const cream=M(0xefe2b8), white=M(0xf4f1ea), slate=M(0x48535b), glassM=M(0x7f8b90), dark=M(0x2c2a28);
  // telo rizalitu a líce
  { const p=P(t0,.45); namBox(p.x,gy-.5,p.z,rw,H+.5,.9,rot,cream); }
  const cv=texCanvas(512,512,(g,W,Hc)=>{ facPlaster(g,W,Hc,'#efe2b8'); namNoise(g,W,Hc,50,.04); const sx=W/rw, sy=Hc/H, hy=m=>Hc-m*sy, X=u=>(rw/2+u)*sx;
    g.fillStyle='#c9c3b5'; g.fillRect(0,hy(.6),W,.6*sy);                                               // sivý sokel
    // biele ozdobné pásy po stranách okien poschodia (geometrický vzor)
    for(const u of [-2.55,-.95,.95,2.55]){ g.fillStyle='#f6f3ec'; g.fillRect(X(u)-.18*sx,hy(H-.5),.36*sx,hy(yB-gy+.3)-hy(H-.5));
      g.fillStyle='#d8d2c4'; for(let y=yB-gy+.6;y<H-.8;y+=.55){ g.fillRect(X(u)-.07*sx,hy(y+.3),.14*sx,.22*sy); } }
    g.fillStyle='#f6f3ec'; g.fillRect(X(-2.6),hy(yB-gy+2.9),5.2*sx,.18*sy);                           // rímsa nad oknami
    g.strokeStyle='#f6f3ec'; g.lineWidth=.08*sx; for(let k=0;k<3;k++){ const a=X(-2.4+k*1.6); g.beginPath(); g.moveTo(a,hy(yB-gy+2.75)); g.quadraticCurveTo(a+.8*sx,hy(yB-gy+2.35),a+1.6*sx,hy(yB-gy+2.75)); g.stroke(); }   // girlandy
    // okná poschodia: stredné širšie
    namWin(g,X(-.75),hy(yB-gy+2.3),1.5*sx,2.1*sy,'#f4f1ea'); for(const u of [-1.75,1.75]) namWin(g,X(u)-.42*sx,hy(yB-gy+2.3),.84*sx,2.1*sy,'#f4f1ea');
    // prízemie: drevené dvere s presklením a nadsvetlíkom, nad nimi písmená HOTEL LEV
    g.fillStyle='#8a6a3e'; g.fillRect(X(-1.35),hy(3.5),2.7*sx,2.9*sy);
    glassRect(g,X(-1.2),hy(2.75),2.4*sx,2.15*sy,'#8a6a3e',3); glassRect(g,X(-1.2),hy(3.4),2.4*sx,.55*sy,'#8a6a3e',4);
    g.fillStyle='#5a4630'; g.font='bold '+Math.round(.42*sy)+'px Georgia, serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('HOTEL LEV',W/2,hy(3.85));
    for(const u of [-3.6,3.6]){ g.fillStyle='#f6f3ec'; g.fillRect(X(u)-.55*sx,hy(3.6),1.1*sx,3*sy); }   // biele kanelované podstavce (líce)
  });
  const f=new THREE.Mesh(new THREE.PlaneGeometry(rw,H),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv) }));
  { const q=P(t0,.92); f.position.set(q.x,gy+H/2,q.z); f.rotation.y=rot; f.receiveShadow=true; scene.add(f); }
  // podstavce stĺpov (prízemie) s kanelovaním a dva páry stĺpov (poschodie)
  const flute=texCanvas(64,128,(g,W,Hc)=>{ g.fillStyle='#f4f1ea'; g.fillRect(0,0,W,Hc); for(let x=4;x<W;x+=12){ g.fillStyle='#d6d0c2'; g.fillRect(x,6,4,Hc-12); } });
  const fluteM=new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(flute) });
  for(const s2 of [-1,1]){
    const pc=P(t0+s2*(rw/2-1.05),1.25); namBox(pc.x,gy-.3,pc.z,2.1,yB-gy+.3,1.3,rot,fluteM);
    for(const d of [-.5,.5]){ const p=P(t0+s2*(rw/2-1.05)+d,1.25), h=yE+.7-yB;
      const c=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,1,12),white); c.scale.y=h; c.position.set(p.x,yB+h/2,p.z); c.castShadow=true; scene.add(c);
      const cap=namBox(p.x,yB+h,p.z,.8,.3,.8,rot,white); }
    const top=P(t0+s2*(rw/2-1.05),1.25); namBox(top.x,yE+1,top.z,2.1,.5,1.3,rot,white);
    const urn=new THREE.Mesh(new THREE.CylinderGeometry(.25,.18,.7,8),M(0xd9cfae)); urn.position.set(top.x,yE+1.85,top.z); scene.add(urn); }
  // balkón s balustrádou medzi podstavcami
  { const p=P(t0,1.3); namBox(p.x,yB-.25,p.z,rw-4.2,.25,1.5,rot,cream);
    const bal=texCanvas(256,32,(g,W,Hc)=>{ g.fillStyle='#efe2b8'; g.fillRect(0,0,W,Hc); g.fillStyle='#d4c69a'; for(let x=6;x<W;x+=14) g.fillRect(x,7,6,Hc-12); g.fillStyle='#f6f0d8'; g.fillRect(0,0,W,5); });
    const r=P(t0,2.0), bm=new THREE.Mesh(new THREE.BoxGeometry(rw-4.2,.9,.12),[cream,cream,cream,cream,new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(bal) }),cream]);
    bm.position.set(r.x,yB+.45,r.z); bm.rotation.y=rot; scene.add(bm); }
  // sklenená markíza nad vstupom (sivý rám, pod balkónom)
  { const p=P(t0,1.7); namBox(p.x,gy+3.55,p.z,rw-4.4,.14,2,rot,glassM); const e=P(t0,2.68); namBox(e.x,gy+3.45,e.z,rw-4.4,.22,.06,rot,dark); }
  { const p=P(t0,1.4); namBox(p.x,gy-.3,p.z,3.4,.45,1.2,rot,M(0x9a9690)); }                         // schody
  // štít nad rizalitom: zvlnený obrys, dva medailóny, tri okná
  const lv=texCanvas(512,256,(g,W,Hc)=>{ facPlaster(g,W,Hc,'#efe2b8'); namNoise(g,W,Hc,50,.04); g.strokeStyle='#f6f3ec'; g.lineWidth=7; g.beginPath(); g.ellipse(W/2,Hc*.98,W*.42,Hc*.72,0,Math.PI,0); g.stroke();
    for(const u of [.33,.67]){ g.fillStyle='#f6f3ec'; g.beginPath(); g.arc(W*u,Hc*.3,16,0,Math.PI*2); g.fill(); g.strokeStyle='#d6d0c2'; g.lineWidth=3; g.stroke(); }
    namWin(g,W/2-46,Hc*.5,92,Hc*.42,'#f4f1ea'); for(const u of [-1,1]) namWin(g,W/2+u*110-26,Hc*.55,52,Hc*.37,'#f4f1ea'); });
  namGable(P(t0,1.0),E.nx,E.nz,yE+1.3,rw-4,4,0xefe2b8,lv,.35);
  // mansardová vežička za štítom (bridlica, ihla)
  { const p=P(t0,-1.6), base=yE+1.3; namBox(p.x,base-1.3,p.z,6,3.4,5.5,rot,cream);
    const pts2=[[3.4,0],[3.1,1.1],[2.5,3.1],[1.5,4.7],[.45,5.7],[0,5.9]].map(q=>new THREE.Vector2(q[0],q[1]));
    const dome=new THREE.Mesh(new THREE.LatheGeometry(pts2,4),slate); dome.rotation.y=rot+Math.PI/4; dome.scale.set(1,1,.86); dome.position.set(p.x,base+2.1,p.z); dome.castShadow=true; scene.add(dome);
    const sp=new THREE.Mesh(new THREE.CylinderGeometry(.04,.07,4,5),M(0x2b2b2b)); sp.position.set(p.x,base+2.1+5.9+2,p.z); scene.add(sp); }
}

// ============ Kleinov (vežičkový) dom – podľa fotky „Levice-vežičkový“ ============
// krémová dvojpodlažná budova s červenou strechou, v strede priečelia zvlnený štít so žalúziovým okienkom, na nároží
// okrúhla vežička s vysokou červenou kužeľovou strechou, v prízemí výklady
function namBuildKlein(){
  const b=NAM.b.klein; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.klein, C=WORLD.squareC||{ x:b.cx+40, z:b.cz-100 };
  const wallC='#eee8da', roofC=0xa3432c;
  const bay=(g,W,H,sx,sy,hy)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,60);
    g.fillStyle='#ddd5c3'; g.fillRect(0,hy(.5),W,H-hy(.5));
    namCornice(g,W,hy(S.gf),.3*sy,'#f6f2e8'); namCornice(g,W,hy(S.eave)-.5*sy,.5*sy,'#f6f2e8');
    g.fillStyle='#d8cfbd'; g.fillRect(0,hy(S.eave-.9),W,.3*sy);
    const vw=2.3*sx, vx=(W-vw)/2; g.fillStyle='#f4f2ee'; g.fillRect(vx-.12*sx,hy(3.4),vw+.24*sx,3*sy);
    const gr=g.createLinearGradient(0,hy(3.3),0,hy(.5)); gr.addColorStop(0,'#2f3a42'); gr.addColorStop(1,'#596770'); g.fillStyle=gr; g.fillRect(vx,hy(3.3),vw,2.7*sy); facWinMark(g,vx,hy(3.3),vw,2.7*sy,true);
    const ww=1.2*sx, x=(W-ww)/2; namWin(g,x,hy(7.4),ww,2.1*sy,'#f4f2ee');
    g.fillStyle='#f6f2e8'; g.beginPath(); g.moveTo(x-.2*sx,hy(7.55)); g.lineTo(x+ww/2,hy(7.95)); g.lineTo(x+ww+.2*sx,hy(7.55)); g.fill();
    g.fillStyle='rgba(160,150,130,.5)'; g.fillRect(x,hy(5.1),ww,.25*sy); };
  const mat=namBayMat(3.2,y0,yE,g1,40,bay);
  namWalls(pts,y0,yE,3.2,mat);
  const yR=namRoof(pts,yE,S.rh,42,roofC,.4); b.yT=yR;
  // vežička na nároží: najbližší vypuklý roh k námestiu
  let best=null; for(let i=0;i<pts.length;i++){ const a=pts[(i-1+pts.length)%pts.length], p=pts[i], c=pts[(i+1)%pts.length];
    if((p.x-a.x)*(c.z-p.z)-(p.z-a.z)*(c.x-p.x)<=0) continue;
    const d=Math.hypot(p.x-C.x,p.z-C.z); if(!best || d<best.d) best={ p, d }; }
  if(best){ const p=best.p, ix=b.cx-p.x, iz=b.cz-p.z, il=Math.hypot(ix,iz)||1, q={ x:p.x+ix/il*1.2, z:p.z+iz/il*1.2 }, r=2;
    const tm=mat.clone(); tm.map=mat.map.clone(); tm.map.needsUpdate=true; tm.map.repeat.set(3/NAM_BAYS,1);
    const tw=new THREE.Mesh(new THREE.CylinderGeometry(r,r,yE-y0,16),tm); tw.position.set(q.x,(yE+y0)/2,q.z); tw.castShadow=true; scene.add(tw);
    const tu=new THREE.Mesh(new THREE.CylinderGeometry(r,r,1.4,16),new THREE.MeshLambertMaterial({ color:0xeee8da })); tu.position.set(q.x,yE+.7,q.z); scene.add(tu);
    const cr=new THREE.Mesh(new THREE.CylinderGeometry(r+.2,r+.2,.4,16),new THREE.MeshLambertMaterial({ color:0xf6f2e8 })); cr.position.set(q.x,yE+1.4,q.z); scene.add(cr);
    const cone=new THREE.Mesh(new THREE.ConeGeometry(r+.25,8,16),new THREE.MeshLambertMaterial({ color:roofC })); cone.position.set(q.x,yE+1.6+4,q.z); cone.castShadow=true; scene.add(cone);
    const sp=new THREE.Mesh(new THREE.CylinderGeometry(.03,.05,1.6,5),new THREE.MeshLambertMaterial({ color:0x2b2b2b })); sp.position.set(q.x,yE+1.6+8+.8,q.z); scene.add(sp);
    b.yT=Math.max(b.yT,yE+10.4); }
  // zvlnený štít so žalúziou v strede najdlhšej steny k námestiu
  const F=namEdges(pts,C.x,C.z).filter(e=>e.dot>.1 && e.L>9).sort((p,q)=>q.L-p.L)[0];
  if(F){ const ux=(F.c.x-F.a.x)/F.L, uz=(F.c.z-F.a.z)/F.L, p={ x:F.a.x+ux*F.L/2+F.nx*.1, z:F.a.z+uz*F.L/2+F.nz*.1 };
    const cv=texCanvas(384,256,(g,W,H)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,60); g.strokeStyle='#f6f2e8'; g.lineWidth=6; g.beginPath(); g.ellipse(W/2,H*.55,W*.38,H*.45,0,Math.PI,0); g.stroke();
      g.fillStyle='#8a5c3a'; g.fillRect(W/2-26,H*.3,52,H*.5); g.fillStyle='rgba(0,0,0,.35)'; for(let y=H*.32;y<H*.8;y+=7) g.fillRect(W/2-24,y,48,2); });
    namGable(p,F.nx,F.nz,yE-.3,7,4.4,0xeee8da,cv); }
}

// ============ moderné budovy bez fotiek (OSM, LLS, ortofoto) ============
// spoločná fasáda: prízemie so sklom, poschodia s oknami, atika; typ: 'astrum' | 'dituria' | 'kanarik' | 'posta'
function namBuildModern(k){
  const b=NAM.b[k]; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC[k];
  const ST={
    astrum:{ wall:'#ecebe6', band:'#5c6266', bw:3, fl:3.2, ww:2.1, roof:0x8e8d89 },
    dituria:{ wall:'#dcdcda', band:'#2f3a42', bw:6, fl:4.4, ww:5, roof:0x8f8e8a, strip:true },
    kanarik:{ wall:'#e7c74d', band:'#4b4a44', bw:4, fl:3.8, ww:3.2, roof:0x8b8a85 },
    posta:{ wall:'#e3dfd4', band:'#4e5357', bw:3.2, fl:3.4, ww:1.6, roof:0x8a8985 } }[k];
  const bay=(g,W,H,sx,sy,hy)=>{ facPlaster(g,W,H,ST.wall); namNoise(g,W,H,80,.03);
    g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(0,hy(.5),W,H-hy(.5));
    // prízemie: presklenie s rámami
    const vw=(ST.bw-.6)*sx; glassRect(g,.3*sx,hy(S.gf-.6),vw,(S.gf-1.1)*sy,'#3c4246',Math.max(1,Math.round(ST.bw/1.6)));
    g.fillStyle=ST.band; g.fillRect(0,hy(S.gf),W,.4*sy);
    const top=yE-g1-1;
    for(let y=S.gf+.9; y+ST.fl*.55<top; y+=ST.fl){ const h=Math.min(ST.fl*.55,top-y);
      if(ST.strip){ glassRect(g,0,hy(y+h*1.4),W,h*1.4*sy,'#8c9399',4); g.fillStyle='rgba(255,255,255,.08)'; g.fillRect(0,hy(y+h*1.4),W,2); }
      else { const ww=ST.ww*sx, x=(W-ww)/2; g.fillStyle=ST.band; g.fillRect(x-.08*sx,hy(y+h)-.08*sy,ww+.16*sx,(h+.16)*sy); glassRect(g,x,hy(y+h),ww,h*sy,'#e9e9e6',Math.max(1,Math.round(ST.ww/1.2))); } }
    g.fillStyle=ST.band; g.fillRect(0,hy(top+1)-1,W,.25*sy); };
  const mat=namBayMat(ST.bw,y0,yE,g1,32,bay);
  namWalls(pts,y0,yE,ST.bw,mat);
  flatRoof(pts,yE,ST.roof); b.yT=yE;
  // atika a technika na streche
  const am=new THREE.MeshLambertMaterial({ color:0xb9b8b3 }), o=b.obb;
  for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.3) continue;
    namBox((a.x+c.x)/2,yE,(a.z+c.z)/2,L+.3,.7,.3,Math.atan2(c.x-a.x,c.z-a.z)+Math.PI/2,am); }
  if(o){ let s=7; for(let n=0;n<(b.area>3000? 6 : 2);n++){ s=(s*16807)%2147483647; const u=((s%1000)/1000-.5)*o.a*1.2, v=(((s>>10)%1000)/1000-.5)*o.b*1.2, x=o.cx+o.ux*u-o.uz*v, z=o.cz+o.uz*u+o.ux*v;
      if(pointInPoly(x,z,pts)) namBox(x,yE,z,2.4,1.3,1.6,Math.atan2(o.ux,o.uz),new THREE.MeshLambertMaterial({ color:0xcfd0cd })); } }
  if(k==='kanarik') namSolar(pts,yE);
}
// fotovoltické panely na streche Kanárika (ortofoto): rady naklonených panelov v osi budovy
function namSolar(pts, y){
  const o=footprintOBB(pts,Math.abs(polyArea(pts))); if(!o) return;
  const geos=[], vx=-o.uz, vz=o.ux;
  for(let v=-o.b+2.5; v<o.b-2.5; v+=2.6) for(let u=-o.a+2.5; u<o.a-2.5; u+=1.15){ const x=o.cx+o.ux*u+vx*v, z=o.cz+o.uz*u+vz*v; if(!pointInPoly(x,z,pts)) continue;
    const gb=new THREE.BoxGeometry(1.05,.05,1.7); gb.rotateX(-.3); gb.rotateY(Math.atan2(o.ux,o.uz)+Math.PI/2); gb.translate(x,y+.6,z); geos.push(gb); }
  if(!geos.length) return;
  const geo=namMergeGeo(geos), m=new THREE.Mesh(geo,new THREE.MeshPhongMaterial({ color:0x1f2a44, shininess:70, specular:0x6a7a99 })); m.castShadow=true; scene.add(m);
}
function namMergeGeo(list){
  let n=0; for(const g of list){ const q=g.index? g.toNonIndexed() : g; g._ni=q; n+=q.attributes.position.count; }
  const P=new Float32Array(n*3), N=new Float32Array(n*3); let o=0;
  for(const g of list){ const q=g._ni; P.set(q.attributes.position.array,o*3); N.set(q.attributes.normal.array,o*3); o+=q.attributes.position.count; }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(P,3)); geo.setAttribute('normal',new THREE.BufferAttribute(N,3)); return geo;
}

// ---------- pomocné: orezanie mnohouholníka polrovinou f(p) ≥ 0, steny podľa materiálu, nápis na doske ----------
function namClip(P, f){
  const out=[]; for(let i=0;i<P.length;i++){ const a=P[i], c=P[(i+1)%P.length], fa=f(a), fc=f(c);
    if(fa>=0) out.push(a);
    if((fa>=0)!==(fc>=0)){ const t=fa/(fa-fc); out.push({ x:a.x+(c.x-a.x)*t, z:a.z+(c.z-a.z)*t }); } }
  return out.length>=3 && Math.abs(polyArea(out))>1? out : null;
}
// steny rozdelené podľa materiálu: pick(hrana) → index materiálu v mats
function namWallsBy(pts, y0, yE, bw, mats, pick){
  const E=namEdges(pts,0,0); mats.forEach((m,mi)=>{ const skip=new Set(); for(const e of E) if(pick(e)!==mi) skip.add(e.i); if(skip.size<pts.length) namWalls(pts,y0,yE,bw,m,skip); });
}
function namSign(p, nx, nz, y, w, h, draw, glow){
  const cv=texCanvas(Math.round(Math.min(1024,w*96)),Math.round(Math.min(512,h*96)),draw);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv), side:THREE.DoubleSide }));
  if(glow){ m.material.emissive=new THREE.Color(0x111111); m.material.userData.glow=true; }
  m.position.set(p.x,y+h/2,p.z); m.rotation.y=Math.atan2(nx,nz); scene.add(m); return m;
}

// ============ Hotel Astrum Laus (P. O. Hviezdoslava 2A) – podľa fotiek od používateľa (od námestia, z boku, zozadu) ============
// vysoký blok v tvare L (k ulici a k domu Bellis): tmavé prízemie s pilierami (podlubie), 3 biele podlažia s úzkymi oknami,
// ustúpené presklené podlažie s tmavými šikmými lamelami; na východnom nároží presklené schodisko pred ním tmavá mriežka
// s nápisom „Astrum LAUS hotel“, pri ňom 365.bank. Na západnom rohu nižšia časť: sivá dvojpodlažná a biela s presklením
// a vyloženou strešnou doskou nad terasou; zadná stena (k juhozápadu) z tmavosivých platní.
const NAM_AST={ v0:[48.2203698,18.6054763], v1:[48.2201595,18.6057617], v5:[48.2201064,18.6057579], v6:[48.219909,18.6054333], dNE:17, dSE:23, dGrey:32 };
function namBuildAstrum(){
  const b=NAM.b.astrum; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, top=b.yT;
  const A=NAM_AST, v0=project(...A.v0), v1=project(...A.v1), v5=project(...A.v5), v6=project(...A.v6);
  // vzdialenosti dovnútra od stien k ulici (SV) a k domu Bellis (JV)
  const line=(a,c)=>{ const L=Math.hypot(c.x-a.x,c.z-a.z), nx=-(c.z-a.z)/L, nz=(c.x-a.x)/L, s=(nx*(b.cx-a.x)+nz*(b.cz-a.z))>0? 1 : -1; return p=>s*(nx*(p.x-a.x)+nz*(p.z-a.z)); };
  const dNE=line(v0,v1), dSE=line(v5,v6);
  const low=namClip(namClip(pts,p=>dNE(p)-A.dNE) || [],p=>dSE(p)-A.dSE);
  // vysoký blok = pôdorys bez západného rohu
  let tall=pts;
  if(low){ const inLow=p=>dNE(p)>=A.dNE && dSE(p)>=A.dSE, cut=(a,c)=>{ let lo=0, hi=1; for(let k=0;k<30;k++){ const m=(lo+hi)/2, q={ x:a.x+(c.x-a.x)*m, z:a.z+(c.z-a.z)*m }; if(inLow(q)===inLow(a)) lo=m; else hi=m; } return { x:a.x+(c.x-a.x)*lo, z:a.z+(c.z-a.z)*lo }; };
    // vnútorný roh: priesečník čiar dNE = 17 a dSE = 23 (hľadaný v strede nízkej časti)
    const cl=centroid(low); let X2={ ...cl }; for(let it=0;it<60;it++){ const e1=dNE(X2)-A.dNE, e2=dSE(X2)-A.dSE, h=.01;
      const a11=(dNE({x:X2.x+h,z:X2.z})-dNE(X2))/h, a12=(dNE({x:X2.x,z:X2.z+h})-dNE(X2))/h, a21=(dSE({x:X2.x+h,z:X2.z})-dSE(X2))/h, a22=(dSE({x:X2.x,z:X2.z+h})-dSE(X2))/h, det=a11*a22-a12*a21;
      X2={ x:X2.x-( a22*e1-a12*e2)/det, z:X2.z-(-a21*e1+a11*e2)/det }; }
    const out=[]; for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], ia=inLow(a), ic=inLow(c);
      if(!ia) out.push(a);
      if(!ia && ic){ const X=cut(a,c); out.push(X); out.push(X2); }
      else if(ia && !ic) out.push(cut(a,c)); }
    if(out.length>=4) tall=out.slice(); }
  const grey= low && namClip(low,p=>A.dGrey-dNE(p)), white= low && namClip(low,p=>dNE(p)-A.dGrey);
  // fasády vysokého bloku: prízemie tmavé s pilierom, 1.–3. podlažie biele s úzkymi oknami (stĺpce okien nepravidelné)
  const win=(g,x,y,w,h)=>{ g.fillStyle='#55595c'; g.fillRect(x-2,y-2,w+4,h+4); const gr=g.createLinearGradient(x,y,x+w,y+h); gr.addColorStop(0,'#46596a'); gr.addColorStop(.5,'#8ea3b4'); gr.addColorStop(1,'#34414c');
    g.fillStyle=gr; g.fillRect(x,y,w,h); facWinMark(g,x,y,w,h); g.fillStyle='#55595c'; g.fillRect(x,y+h*.62,w,2); };
  const ground=(g,W,H,sx,sy,hy)=>{ const gr=g.createLinearGradient(0,hy(4),0,hy(0)); gr.addColorStop(0,'#1f2427'); gr.addColorStop(1,'#3d474e'); g.fillStyle=gr; g.fillRect(0,hy(4.4),W,H-hy(4.4));
    facWinMark(g,.5*sx,hy(3.8),W-1.2*sx,3.4*sy,true); g.fillStyle='rgba(160,180,190,.25)'; for(let x=.5*sx;x<W;x+=1.2*sx) g.fillRect(x,hy(3.8),2,3.4*sy);
    g.fillStyle='#2b2d2f'; g.fillRect(W-.7*sx,hy(4.4),.7*sx,H-hy(4.4)); };
  const white3=(g,W,H,sx,sy,hy,k,front)=>{ facPlaster(g,W,H,'#e2ded7'); namNoise(g,W,H,90,.025); ground(g,W,H,sx,sy,hy);
    g.fillStyle='#cfcac1'; g.fillRect(0,hy(4.6),W,.2*sy);
    const xs=[[.55],[1.7],[.9],[1.95]][k];
    for(const fl of [0,1,2]){ const y=4.4+.9+fl*3.4;
      if(front && fl===0){ glassRect(g,0,hy(y+2.4),W,2.6*sy,'#55595c',2); g.fillStyle='#3a3d40'; g.fillRect(0,hy(y+.95),W,.06*sy); g.fillRect(0,hy(y+.1),W,.08*sy); continue; }
      for(const x of xs) win(g,x*sx,hy(y+2.15),.95*sx,2.15*sy); } };
  const mFront=namBayMat(3,y0,yE,g1,36,(g,W,H,sx,sy,hy,k)=>white3(g,W,H,sx,sy,hy,k,true));
  const mSide=namBayMat(3,y0,yE,g1,36,(g,W,H,sx,sy,hy,k)=>white3(g,W,H,sx,sy,hy,k,false));
  const panels=(g,W,H,sx,sy,hy,k,yTop)=>{ g.fillStyle='#5b6064'; g.fillRect(0,0,W,H); namNoise(g,W,H,100,.03);
    g.fillStyle='rgba(190,195,198,.55)'; for(let y=4.4;y<yTop;y+=[1.6,1.1,1.9,1.3][k]) g.fillRect(0,hy(y),W,1.5); g.fillRect(W*[.3,.55,.7,.4][k],0,1.5,hy(4.4)); g.fillRect(W-1.5,0,1.5,H);
    ground(g,W,H,sx,sy,hy); };
  const mRear=namBayMat(3,y0,yE,g1,36,(g,W,H,sx,sy,hy,k)=>panels(g,W,H,sx,sy,hy,k,yE-g1));
  const nSW={ x:-(v0.z-v1.z), z:(v0.x-v1.x) }; { const L=Math.hypot(nSW.x,nSW.z); nSW.x/=L; nSW.z/=L; if(dNE({ x:v0.x+nSW.x, z:v0.z+nSW.z })<0){ nSW.x*=-1; nSW.z*=-1; } }
  namWallsBy(tall,y0,yE,3,[mFront,mSide,mRear],e=>{ const d=e.nx*nSW.x+e.nz*nSW.z; return d<-.75? 0 : d>.75? 2 : 1; });
  flatRoof(tall,yE,0x9a9994);
  // ustúpené presklené podlažie s tmavými šikmými lamelami
  const ins=insetPolygon(tall,1.5)||tall;
  const mTop=namBayMat(3,yE,top,g1,36,(g,W,H)=>{ glassRect(g,0,0,W,H,'#6e7378',3); g.fillStyle='rgba(30,34,38,.85)';
    g.beginPath(); g.moveTo(W*.38,0); g.lineTo(W*.62,0); g.lineTo(W*.74,H*.82); g.lineTo(W*.26,H*.82); g.fill(); g.fillStyle='#9a9c9e'; g.fillRect(0,0,W,H*.06); });
  namWalls(ins,yE,top,3,mTop); flatRoof(ins,top,0x8f8e8a);
  // zábradlie terasy okolo presklenia
  { const rm=new THREE.MeshLambertMaterial({ color:0xa9b4ba, transparent:true, opacity:.55 }); for(let i=0;i<tall.length;i++){ const a=tall[i], c=tall[(i+1)%tall.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.5) continue;
    const m=namBox((a.x+c.x)/2,yE,(a.z+c.z)/2,L,1,.05,Math.atan2(c.x-a.x,c.z-a.z)+Math.PI/2,rm); m.castShadow=false; } }
  // nárožie: presklené schodisko a tmavá mriežka pred ním
  const cx=(v1.x+v5.x)/2, cz=(v1.z+v5.z)/2, nxA=-(v1.z-v0.z), nzA=(v1.x-v0.x); let ox=-nSW.x, oz=-nSW.z;
  const ux5=(v6.x-v5.x), uz5=(v6.z-v5.z), l5=Math.hypot(ux5,uz5), oSE={ x:-uz5/l5, z:ux5/l5 }; if(dSE({ x:v5.x+oSE.x, z:v5.z+oSE.z })>0){ oSE.x*=-1; oSE.z*=-1; }
  const dx=ox+oSE.x, dz=oz+oSE.z, dl=Math.hypot(dx,dz), bx=dx/dl, bz=dz/dl; void nxA; void nzA;
  const gcv=texCanvas(256,256,(g,W,H)=>{ glassRect(g,0,0,W,H,'#9aa3a8',2); g.fillStyle='#9aa3a8'; g.fillRect(0,H*.48,W,6); }), gt=new THREE.CanvasTexture(gcv); gt.wrapS=gt.wrapT=THREE.RepeatWrapping; gt.repeat.set(2.2,(top-groundH(cx,cz))/3.4);
  const gy=groundH(cx,cz), glass=new THREE.MeshPhongMaterial({ map:gt, shininess:90, specular:0x9fb2c0 });
  { const m=namBox(cx-bx*1.2,gy+3.6,cz-bz*1.2,6.5,top-gy-3.6+.4,6.5,Math.atan2(bx,bz),glass); m.castShadow=false; }
  { const cv=texCanvas(128,1024,(g,W,H)=>{ g.clearRect(0,0,W,H); g.fillStyle='#3b3f43'; for(let y=0;y<H;y+=10) g.fillRect(0,y,W,5); g.fillRect(0,0,8,H); g.fillRect(W-8,0,8,H); g.fillRect(W/2-3,0,6,H); });
    const h=top-gy-3.2+1, m=new THREE.Mesh(new THREE.PlaneGeometry(2.8,h),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv), transparent:true, alphaTest:.4, side:THREE.DoubleSide }));
    m.position.set(cx+bx*2.4,gy+3.2+h/2,cz+bz*2.4); m.rotation.y=Math.atan2(bx,bz); scene.add(m); }
  // nápis Astrum LAUS hotel pod mriežkou (nad vstupom)
  namSign({ x:cx+bx*2.6, z:cz+bz*2.6 },bx,bz,gy+3.4,5.2,1.1,(g,W,H)=>{ g.fillStyle='#2a2b2c'; g.fillRect(0,0,W,H);
    g.fillStyle='#d9b45a'; g.textBaseline='alphabetic'; g.font='bold '+Math.round(H*.62)+'px Georgia, serif'; g.textAlign='left'; g.fillText('Astrum',W*.06,H*.85);
    g.font=Math.round(H*.26)+'px Arial, sans-serif'; g.fillText('LAUS',W*.4,H*.3); g.font='bold '+Math.round(H*.4)+'px Georgia, serif'; g.fillText('hotel',W*.68,H*.8); }, true);
  // 365.bank – modrý pás nad prízemím pri nároží na strane k domu Bellis
  { const t=4.5, p={ x:v5.x+(ux5/l5)*t+oSE.x*.15, z:v5.z+(uz5/l5)*t+oSE.z*.15 };
    namSign(p,oSE.x,oSE.z,groundH(p.x,p.z)+3.7,7,.75,(g,W,H)=>{ g.fillStyle='#1b5fae'; g.fillRect(0,0,W,H); g.fillStyle='#fff'; g.font='bold '+Math.round(H*.62)+'px Arial, sans-serif'; g.textBaseline='middle'; g.fillText('365.bank',W*.12,H*.55);
      g.strokeStyle='#fff'; g.lineWidth=H*.08; g.beginPath(); g.arc(W*.06,H*.52,H*.24,0,Math.PI*2); g.stroke(); }, true); }
  // nízka časť: sivá dvojpodlažná a biela s presklením a vyloženou doskou
  if(grey){ const gE=g1+8.4, m=namBayMat(3.5,y0,gE,g1,32,(g,W,H,sx,sy,hy,k)=>{ g.fillStyle='#7d8084'; g.fillRect(0,0,W,H); namNoise(g,W,H,100,.03); ground(g,W,H,sx,sy,hy);
      g.fillStyle='rgba(60,63,66,.6)'; g.fillRect(0,hy(4.5),W,.15*sy); if(k%2===0){ glassRect(g,.4*sx,hy(6.9),2.7*sx,.9*sy,'#55595c',3); } else { glassRect(g,.2*sx,hy(6.9),3.1*sx,.9*sy,'#55595c',3); } });
    namWalls(grey,y0,gE,3.5,m); flatRoof(grey,gE,0x8c8b87); }
  if(white){ const wE=g1+9.6, m=namBayMat(3.5,y0,wE,g1,32,(g,W,H,sx,sy,hy,k)=>{ facPlaster(g,W,H,'#ecebe7'); ground(g,W,H,sx,sy,hy);
      glassRect(g,0,hy(8.6),W,3.7*sy,'#e6e6e3',3); g.fillStyle='#ecebe7'; g.fillRect(0,0,W,hy(8.6)); if(k===3){ g.fillStyle='#ecebe7'; g.fillRect(W*.7,hy(8.6),W*.3,3.7*sy); } });
    namWalls(white,y0,wE,3.5,m); flatRoof(white,wE,0x8f8e8a);
    // vyložená strešná doska nad terasou (na stranách k ulici a dozadu) a stĺp na rohu
    const big=insetPolygon(white,-2.2); if(big){ const sh=new THREE.Shape(big.map(p=>new THREE.Vector2(p.x,-p.z))), geo=new THREE.ExtrudeGeometry(sh,{ depth:.7, bevelEnabled:false });
      geo.rotateX(-Math.PI/2); const sl=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:0xf3f3f0 })); sl.position.y=wE; sl.castShadow=true; scene.add(sl);
      let far=null; for(const p of big){ const d=dNE(p)+dSE(p); if(!far || d>far.d) far={ p, d }; }
      const q={ x:far.p.x+(centroid(white).x-far.p.x)*.08, z:far.p.z+(centroid(white).z-far.p.z)*.08 }, gq=groundH(q.x,q.z);
      namBox(q.x,gq,q.z,.45,wE-gq,.45,0,new THREE.MeshLambertMaterial({ color:0xf3f3f0 })); } }
}

// ============ dom s Lekárňou Bellis (vedľa Astrumu) – podľa fotiek od používateľa ============
// svetlosivá omietka s fialkastým nádychom, prízemie: čierny žulový sokel a pás s nápismi BELLIS a LEKÁREŇ, béžové kamenné
// obklady medzi oknami; okná s lomenými šambránami; mansardová strecha so štítovými vikiermi, rizalit s balkónmi a ostrým štítom
function namBuildBellis(){
  const b=NAM.b.bellis; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.bellis, wallC='#dcd6d8', roofC=0x5f6266;
  const nr=(x,z)=>{ const n=nearestRoad(x,z); return n? n.d : 1e9; };
  const upper=(g,W,H,sx,sy,hy)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,70);
    g.fillStyle='#b9a796'; g.fillRect(0,hy(3.3),W,H-hy(3.3)); for(let y=.7;y<3.3;y+=.55){ g.fillStyle='rgba(90,75,65,.25)'; g.fillRect(0,hy(y),W,1); }
    g.fillStyle='#252628'; g.fillRect(0,hy(.6),W,H-hy(.6)); g.fillRect(0,hy(S.gf),W,(S.gf-3.3)*sy);
    namCornice(g,W,hy(S.eave)-.45*sy,.45*sy,'#e9e5e5'); };
  const mat=namBayMat(3.3,y0,yE,g1,40,(g,W,H,sx,sy,hy)=>{ upper(g,W,H,sx,sy,hy); const ww=1.3*sx, x=(W-ww)/2;
    namWin(g,x,hy(3),ww,1.9*sy,'#f4f4f2'); namWin(g,x,hy(7.1),ww,2*sy,'#f4f4f2');
    g.fillStyle='#e9e5e5'; g.beginPath(); g.moveTo(x-.25*sx,hy(7.25)); g.lineTo(x+ww/2,hy(7.7)); g.lineTo(x+ww+.25*sx,hy(7.25)); g.lineTo(x+ww+.25*sx,hy(7.15)); g.lineTo(x-.25*sx,hy(7.15)); g.fill();
    g.fillRect(x-.2*sx,hy(5),ww+.4*sx,.12*sy); });
  // priečelie = steny k ulici na východe (najbližšie k ceste, dlhšie ako 6 m, nie k Astrumu)
  const E=namEdges(pts,b.cx,b.cz).filter(e=>e.L>6 && nr((e.a.x+e.c.x)/2+e.nx*6,(e.a.z+e.c.z)/2+e.nz*6)<nr((e.a.x+e.c.x)/2-e.nx*3,(e.a.z+e.c.z)/2-e.nz*3));
  const ast=NAM.b.astrum, F=E.filter(e=>!ast || ((e.a.x+e.c.x)/2-ast.cx)*e.nx+((e.a.z+e.c.z)/2-ast.cz)*e.nz>0 || Math.abs(e.nx*(b.cx-ast.cx)+e.nz*(b.cz-ast.cz))<Math.hypot(b.cx-ast.cx,b.cz-ast.cz)*.6)
    .sort((p,q)=>((p.a.x+p.c.x)/2-(q.a.x+q.c.x)/2)>0? -1 : 1).slice(0,2);
  // dve najvýchodnejšie hrany = priečelie; južnejšia má rizalit pri spoločnom rohu
  F.sort((p,q)=>(q.a.z+q.c.z)-(p.a.z+p.c.z));
  const skip=new Set(F.map(e=>e.i)); namWalls(pts,y0,yE,3.3,mat,skip);
  F.forEach((e,j)=>{ const south=j===0; facadeWall(e.a,e.c,y0,yE,40,(g,W,H,sx,R,sy,L)=>{ const hy=m=>R(g1+m); upper(g,W,H,sx,sy,hy);
      const ws=[]; if(south){ ws.push(1.6,4.6); } else { ws.push(L-3.2); }
      for(const u of ws){ glassRect(g,(u-1.2)*sx,hy(3),2.4*sx,2.3*sy,'#f4f4f2',3); }
      if(south){ const u=L-2.2; g.fillStyle='#3b2e26'; g.fillRect((u-.8)*sx,hy(2.6),1.6*sx,2.6*sy); glassRect(g,(u-.7)*sx,hy(2.5),1.4*sx,2.3*sy,'#c9c2b0',2);
        g.fillStyle='#252628'; g.fillRect((u-1.4)*sx,hy(3.9),2.8*sx,.7*sy); g.strokeStyle='#c8a75a'; g.lineWidth=3; g.strokeRect((u-1.2)*sx,hy(3.85),2.4*sx,.55*sy);
        g.fillStyle='#d4b468'; g.font='bold '+Math.round(.4*sy)+'px Georgia, serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('BELLIS',u*sx,hy(3.55)); }
      else { g.fillStyle='#d4b468'; g.font='bold '+Math.round(.48*sy)+'px Georgia, serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('L E K Á R E Ň',(L/2-.4)*sx,hy(3.7));
        g.strokeStyle='#e8e6e2'; g.lineWidth=3; g.beginPath(); g.moveTo((L-1.1)*sx,hy(4)); g.lineTo((L-1.1)*sx,hy(3.3)); g.stroke(); g.beginPath(); g.arc((L-1.1)*sx,hy(3.75),.18*sx,0,Math.PI*2); g.stroke(); }
      const us= south? [1.2,2.5,4.4,5.7] : [L-4,L-2.6];
      for(const u of us){ namWin(g,(u-.55)*sx,hy(7.1),1.1*sx,2*sy,'#f4f4f2');
        g.fillStyle='#e9e5e5'; g.beginPath(); g.moveTo((u-.75)*sx,hy(7.25)); g.lineTo(u*sx,hy(7.7)); g.lineTo((u+.75)*sx,hy(7.25)); g.lineTo((u+.75)*sx,hy(7.15)); g.lineTo((u-.75)*sx,hy(7.15)); g.fill(); }
      if(south){ const u=L-2.2; namWin(g,(u-.9)*sx,hy(7.3),1.8*sx,2.4*sy,'#f4f4f2'); } }); });
  const yR=namRoof(pts,yE,S.rh,62,roofC,.5); b.yT=yR;
  // rizalit s ostrým štítom a balkónmi pri spoločnom rohu priečelia
  const white=new THREE.MeshLambertMaterial({ color:0xe9e5e5 }), rail=new THREE.MeshLambertMaterial({ color:0xc9d3d8, transparent:true, opacity:.6 }), dark=new THREE.MeshLambertMaterial({ color:0x5f6266 });
  if(F.length){ const e=F[0], ux=(e.c.x-e.a.x)/e.L, uz=(e.c.z-e.a.z)/e.L, rot=Math.atan2(e.nx,e.nz), P=(t,o)=>({ x:e.a.x+ux*t+e.nx*o, z:e.a.z+uz*t+e.nz*o }), t=e.L-2.2;
    for(const [y,o] of [[g1+S.gf,.7],[yE+.4,.5]]){ const p=P(t,o); namBox(p.x,y-.15,p.z,2.6,.15,1.3,rot,white); const r=P(t,o+.62); namBox(r.x,y,r.z,2.6,1,.04,rot,rail); }
    const cv=texCanvas(256,256,(g,W,H)=>{ facPlaster(g,W,H,wallC); namWin(g,W/2-50,H*.35,100,H*.5,'#f4f4f2'); });
    const G=new THREE.Group(), q=P(t,.05); G.position.set(q.x,yE-.3,q.z); G.rotation.y=rot; scene.add(G);
    const sh=new THREE.Shape(); sh.moveTo(-2.3,0); sh.lineTo(2.3,0); sh.lineTo(0,4.6); sh.lineTo(-2.3,0);
    const geo=new THREE.ShapeGeometry(sh), Pp=geo.attributes.position, U=geo.attributes.uv; for(let i=0;i<Pp.count;i++) U.setXY(i,(Pp.getX(i)+2.3)/4.6,Pp.getY(i)/4.6);
    const f=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv), side:THREE.DoubleSide })); f.position.z=.3; G.add(f);
    for(const s of [-1,1]){ const r=new THREE.Mesh(new THREE.BoxGeometry(3.5,.25,4),white); r.position.set(s*1.15,2.3,-1.7); r.rotation.z=-s*1.1; r.castShadow=true; G.add(r); } }
  // štítové vikiere v mansarde
  const dorm=(p,nx,nz)=>{ const G=new THREE.Group(); G.position.set(p.x,yE+1.2,p.z); G.rotation.y=Math.atan2(nx,nz); scene.add(G);
    const sh=new THREE.Shape(); sh.moveTo(-.85,0); sh.lineTo(.85,0); sh.lineTo(.85,1.5); sh.lineTo(0,2.3); sh.lineTo(-.85,1.5); sh.lineTo(-.85,0);
    const body=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{ depth:1.8, bevelEnabled:false }),white); body.position.z=-1.8; body.castShadow=true; G.add(body);
    const w=new THREE.Mesh(new THREE.PlaneGeometry(1,1.2),new THREE.MeshLambertMaterial({ color:0x4a5966 })); w.position.set(0,.85,.01); G.add(w);
    for(const s of [-1,1]){ const r=new THREE.Mesh(new THREE.BoxGeometry(1.25,.08,2.1),dark); r.position.set(s*.45,1.95,-.9); r.rotation.z=-s*.75; G.add(r); } };
  for(const e of namEdges(pts,b.cx,b.cz)){ if(e.L<7) continue; const ux=(e.c.x-e.a.x)/e.L, uz=(e.c.z-e.a.z)/e.L, isF=F.some(f=>f.i===e.i);
    for(let t=2.2;t<e.L-1.8;t+=3.3){ if(isF && e===F[0] && Math.abs(t-(e.L-2.2))<2.5) continue; dorm({ x:e.a.x+ux*t-e.nx*1.3, z:e.a.z+uz*t-e.nz*1.3 },e.nx,e.nz); } }
}

// ============ Kalvínsky dvor (Kálvin udvar) – podľa fotky od používateľa a „Levice-2012-03-05-square 2“ (Commons) ============
// biela secesná budova (prízemie + 2 podlažia), na koncoch priečelia polygonálne arkiere s ihlancovými strieškami, v strede
// veľký zaoblený štít s nápisom KÁLVIN UDVAR a okrúhlym oknom, pilastre s ozdobami, reliéfne pásy pod oknami, tmavá valbová strecha
function namBuildKalvin(){
  const b=NAM.b.kalvin; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.kalvin, C=WORLD.squareC||{ x:b.cx+60, z:b.cz-40 };
  const wallC='#eeebe3', roofC=0x4b4e52;
  const base=(g,W,H,sx,sy,hy)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,70);
    g.fillStyle='#c4c0b6'; g.fillRect(0,hy(S.gf),W,H-hy(S.gf)); namCornice(g,W,hy(S.gf),.3*sy,'#f4f2ec');
    const gr=g.createLinearGradient(0,hy(3.6),0,hy(.4)); gr.addColorStop(0,'#2e3539'); gr.addColorStop(1,'#56626a'); g.fillStyle=gr; g.fillRect(.4*sx,hy(3.6),W-.8*sx,3.2*sy); facWinMark(g,.4*sx,hy(3.6),W-.8*sx,3.2*sy,true);
    namCornice(g,W,hy(S.eave)-.7*sy,.7*sy,'#f6f4ee'); g.fillStyle='#f6f4ee'; g.fillRect(0,hy(S.eave-1.6),W,.15*sy); };
  const bay=(g,W,H,sx,sy,hy,k)=>{ base(g,W,H,sx,sy,hy); const ww=.9*sx;
    for(const s of [-1,1]){ const x=W/2+s*.55*sx-ww/2; namWin(g,x,hy(7.7),ww,2.2*sy,'#f6f4ee'); namWin(g,x,hy(11.6),ww,2.1*sy,'#f6f4ee'); }
    g.fillStyle='#ddd8cc'; g.fillRect(W/2-1.2*sx,hy(8.8),2.4*sx,.7*sy); g.strokeStyle='#c9c3b4'; g.lineWidth=2; g.strokeRect(W/2-1.1*sx,hy(8.75),2.2*sx,.6*sy);
    g.fillStyle='#e6e2d8'; g.beginPath(); g.ellipse(W/2,hy(12),1.3*sx,.6*sy,0,Math.PI,0); g.fill();
    if(k%2) { g.fillStyle='rgba(0,0,0,.08)'; g.fillRect(0,hy(S.eave-1.6),.35*sx,hy(S.gf)-hy(S.eave-1.6)); } };
  const mat=namBayMat(3.4,y0,yE,g1,40,bay);
  const F=namEdges(pts,C.x,C.z).filter(e=>e.dot>.3 && e.L>14).sort((p,q)=>q.L-p.L)[0];
  namWalls(pts,y0,yE,3.4,mat);
  const yR=namRoof(pts,yE,S.rh,44,roofC,.45); b.yT=yR;
  // komíny
  { const o=b.obb, cm=new THREE.MeshLambertMaterial({ color:0xb9b2a6 }); if(o) for(const u of [-.7,-.25,.25,.7]){ const x=o.cx+o.ux*o.a*u, z=o.cz+o.uz*o.a*u; if(pointInPoly(x,z,pts)) namBox(x,yR-1.5,z,.7,2.6,.9,Math.atan2(o.ux,o.uz),cm); } }
  if(!F) return;
  const ux=(F.c.x-F.a.x)/F.L, uz=(F.c.z-F.a.z)/F.L, rot=Math.atan2(F.nx,F.nz), P=(t,o)=>({ x:F.a.x+ux*t+F.nx*o, z:F.a.z+uz*t+F.nz*o });
  const wm=new THREE.MeshLambertMaterial({ color:0xeeebe3 }), dark=new THREE.MeshLambertMaterial({ color:roofC });
  // arkiere na koncoch priečelia (od 1. podlažia po rímsu), polygonálne, s ihlancovou strieškou
  const am=mat.clone(); am.map=mat.map.clone(); am.map.needsUpdate=true; am.map.repeat.set(2/NAM_BAYS,1);
  // polvalec so 3 stenami: lokálne +x = von zo steny (rotácia y = atan2(−nz, nx)), hĺbka zmenšená
  const oRot=Math.atan2(-F.nz,F.nx);
  for(const t of [3.2,F.L-3.2]){ const p=P(t,.05), yb=g1+S.gf+.2, h=yE-yb;
    const cyl=new THREE.CylinderGeometry(1.9,1.9,h,6,1,true,0,Math.PI), U=cyl.attributes.uv, Pq=cyl.attributes.position;
    for(let i=0;i<U.count;i++) U.setY(i,(Pq.getY(i)+h/2+yb-y0)/(yE-y0));   // výška textúry ako na stene (okná sedia s podlažiami)
    const m=new THREE.Mesh(cyl,am); m.position.set(p.x,yb+h/2,p.z); m.rotation.y=oRot; m.scale.set(.55,1,1); m.castShadow=true; scene.add(m);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(2.05,2.4,6,1,false,0,Math.PI),dark); cap.position.set(p.x,yE+1.2,p.z); cap.rotation.y=oRot; cap.scale.set(.6,1,1); scene.add(cap);
    const sl=new THREE.Mesh(new THREE.CylinderGeometry(2,1.2,.6,6,1,false,0,Math.PI),new THREE.MeshLambertMaterial({ color:0xf6f4ee, side:THREE.DoubleSide })); sl.position.set(p.x,yb-.3,p.z); sl.rotation.y=oRot; sl.scale.set(.58,1,1); scene.add(sl); }
  // stredný zaoblený štít s nápisom KÁLVIN UDVAR
  const cv=texCanvas(1024,420,(g,W,H)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,80);
    g.strokeStyle='#d6d1c4'; g.lineWidth=10; g.beginPath(); g.ellipse(W/2,H*.98,W*.4,H*.72,0,Math.PI,0); g.stroke();
    g.fillStyle='#3d4247'; g.beginPath(); g.arc(W/2,H*.58,34,0,Math.PI*2); g.fill(); g.strokeStyle='#cfcabd'; g.lineWidth=8; g.stroke();
    g.fillStyle='#5b5f63'; g.font='bold 58px Georgia, "Times New Roman", serif'; g.textAlign='center'; g.textBaseline='middle';
    g.save(); g.translate(W/2,H*1.05); for(const [i,ch] of [...'KÁLVIN UDVAR'].entries()){ const a=-.5+i/11; g.save(); g.rotate(a); g.fillText(ch,0,-H*.68); g.restore(); } g.restore();
    g.strokeStyle='#cfcabd'; g.lineWidth=4; for(const s of [-1,1]) for(let k=0;k<7;k++){ g.beginPath(); g.moveTo(W/2+s*(130+k*18),H*.72); g.lineTo(W/2+s*(150+k*24),H*.95); g.stroke(); } });
  namGable(P(F.L/2,.1),F.nx,F.nz,yE-.5,14,5.8,0xeeebe3,cv,.2);
  // vežičky (fiály) po stranách štítu, balkón v strede
  for(const s of [-1,1]){ const p=P(F.L/2+s*7.6,.2); namBox(p.x,yE-.5,p.z,.6,1.6,.6,rot,wm);
    const c=new THREE.Mesh(new THREE.ConeGeometry(.42,1.6,4),new THREE.MeshLambertMaterial({ color:0xd6d1c4 })); c.position.set(p.x,yE+1.9,p.z); c.rotation.y=rot+Math.PI/4; scene.add(c); }
  { const p=P(F.L/2,.6); namBox(p.x,g1+7.6,p.z,2.4,.2,1,rot,wm); const r=P(F.L/2,1.08); namBox(r.x,g1+7.8,r.z,2.4,.85,.05,rot,new THREE.MeshLambertMaterial({ color:0x2b2b2b })); }
}

// ============ Dom potravín „Kanárik“ – Nitrazdroj Potraviny, dm (podľa fotky od používateľa) ============
// béžový plechový obklad, prízemie s výkladmi (žlté rámy), poschodie vysunuté so šikmým podhľadom z trojuholníkových
// panelov, pásy tmavých okien s hnedými rámami, nad strechou nápis NITRAZDROJ POTRAVINY, na nároží dm
function namBuildKanarik(){
  const b=NAM.b.kanarik; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.kanarik, C=WORLD.squareC||{ x:b.cx-60, z:b.cz };
  const beige='#d9c48f', yU=g1+5.4;
  const bay=(g,W,H,sx,sy,hy,k)=>{ g.fillStyle=beige; g.fillRect(0,0,W,H); namNoise(g,W,H,90,.03);
    g.fillStyle='rgba(120,100,60,.25)'; for(let x=0;x<W;x+=1.25*sx) g.fillRect(x,0,1,H); for(let y=0;y<yE-g1;y+=1.25) g.fillRect(0,hy(y),W,1);
    g.fillStyle='#d2b04a'; g.fillRect(0,hy(3.8),W,3.3*sy); const gr=g.createLinearGradient(0,hy(3.6),0,hy(.6)); gr.addColorStop(0,'#3c4347'); gr.addColorStop(1,'#6a777e');
    g.fillStyle=gr; g.fillRect(.15*sx,hy(3.6),W-.3*sx,3*sy); facWinMark(g,.15*sx,hy(3.6),W-.3*sx,3*sy,true);
    g.fillStyle='#d2b04a'; g.fillRect(W/2-.06*sx,hy(3.6),.12*sx,3*sy); g.fillRect(0,hy(3.6),W,.25*sy);
    g.fillStyle='rgba(255,255,255,.55)'; g.fillRect(.3*sx,hy(3.55),W-.6*sx,.16*sy);
    g.fillStyle='#6f6a63'; g.fillRect(0,hy(.6),W,H-hy(.6));
    if(k!==3){ const x=.5*sx, w=W-1*sx; g.fillStyle='#5a3a26'; g.fillRect(x-3,hy(yE-g1-1.2)-3,w+6,(yE-g1-1.2-5.9)*sy+6);
      const y=hy(yE-g1-1.2), h=(yE-g1-1.2-5.9)*sy; g.fillStyle='#232a30'; g.fillRect(x,y+h*.55,w,h*.45);
      for(let i=0;i<4;i++){ namWin(g,x+i*w/4,y,w/4,h*.55,'#5a3a26'); } } };
  const mat=namBayMat(4.2,y0,yE,g1,36,bay);
  namWalls(pts,y0,yE,4.2,mat);
  flatRoof(pts,yE,0x8b8a85); b.yT=yE;
  { const am=new THREE.MeshLambertMaterial({ color:0xcbb781 }); for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.3) continue;
    namBox((a.x+c.x)/2,yE,(a.z+c.z)/2,L+.3,.6,.3,Math.atan2(c.x-a.x,c.z-a.z)+Math.PI/2,am); } }
  namSolar(pts,yE);
  const F=namEdges(pts,C.x,C.z).filter(e=>e.dot>.2 && e.L>20).sort((p,q)=>q.L-p.L)[0]; if(!F) return;
  const ux=(F.c.x-F.a.x)/F.L, uz=(F.c.z-F.a.z)/F.L, rot=Math.atan2(F.nx,F.nz), P=(t,o)=>({ x:F.a.x+ux*t+F.nx*o, z:F.a.z+uz*t+F.nz*o });
  // vysunuté poschodie (líce 1 m pred stenou) s 3D oknami podľa fotiek: okná vystupujú ako lichobežníkové arkiere so šikmou
  // strieškou, spodkom a osteniami, medzi nimi béžové piliere v rovine líca; navrchu šikmý pás strechy, dole šikmý podhľad z trojuholníkov
  const D=1, per=5.8, wOp=3.6, nW=Math.max(1,Math.floor((F.L-2)/per)), m0=(F.L-nW*per)/2;
  const Lw=(u,y,o)=>[F.a.x+ux*u+F.nx*o, y, F.a.z+uz*u+F.nz*o], pos=[], col=[], cB=new THREE.Color(0xd9c48f), cT=new THREE.Color(0xb9a571), cS=new THREE.Color(0xcdb882), cU=new THREE.Color(0xe6d4a2);
  const quad=(p1,p2,p3,p4,c)=>{ for(const q of [p1,p2,p3,p1,p3,p4]){ pos.push(...q); col.push(c.r,c.g,c.b); } };
  // okná vystupujú 0,7 m pred líce (šikmá strieška, šikmý spodok a ostenia ako lichobežníkový arkier)
  const yb=yU+.35, yt=yE-.45, Dr=D+.7, ywb=yU+1.05, ywt=yE-1.15, ins=.35, wins=[];
  let u=0; const front=(u0,u1,y0q,y1q)=>quad(Lw(u0,y0q,D),Lw(u1,y0q,D),Lw(u1,y1q,D),Lw(u0,y1q,D),cB);
  for(let i=0;i<nW;i++){ const w0=m0+i*per+(per-wOp)/2, w1=w0+wOp;
    front(u,w0,yU,yE); front(w0,w1,yt,yE); front(w0,w1,yU,yb); u=w1;
    quad(Lw(w0,yt,D),Lw(w1,yt,D),Lw(w1-ins,ywt,Dr),Lw(w0+ins,ywt,Dr),cT);          // nadpražie (šikmé)
    quad(Lw(w1,yb,D),Lw(w0,yb,D),Lw(w0+ins,ywb,Dr),Lw(w1-ins,ywb,Dr),cU);          // parapet (šikmý)
    quad(Lw(w0,yb,D),Lw(w0,yt,D),Lw(w0+ins,ywt,Dr),Lw(w0+ins,ywb,Dr),cS);          // ostenia
    quad(Lw(w1,yt,D),Lw(w1,yb,D),Lw(w1-ins,ywb,Dr),Lw(w1-ins,ywt,Dr),cS);
    wins.push([w0+ins,w1-ins]); }
  front(u,F.L,yU,yE);
  // šikmý pás strechy nad lícom a trojuholníkové plochy nad pilierami
  const yR=yE+.9, oR=D-1.7; quad(Lw(0,yE,D),Lw(F.L,yE,D),Lw(F.L,yR,oR),Lw(0,yR,oR),cU);
  for(let i=0;i<=nW;i++){ const uc= i===0? m0/2+.2 : i===nW? F.L-m0/2-.2 : m0+i*per, hw=(per-wOp)/2;
    const a1=Lw(uc-hw,yE,D), a2=Lw(uc+hw,yE,D), t=Lw(uc,yE+.55,D+.25); for(const q of [a1,a2,t]){ pos.push(...q); } for(let k=0;k<3;k++) col.push(cS.r,cS.g,cS.b);
    const b1=Lw(uc,yR,oR); for(const q of [a2,b1,t, b1,a1,t]){ pos.push(...q); } for(let k=0;k<6;k++) col.push(cT.r,cT.g,cT.b); }
  { const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide })); m.castShadow=true; m.receiveShadow=true; scene.add(m); }
  // vystupujúce okná: hore malé tabule v hnedých rámoch, dole tmavé zrkadlové panely
  { const wcv=texCanvas(256,256,(g,W,H)=>{ g.fillStyle='#4a2f22'; g.fillRect(0,0,W,H);
      const gr=g.createLinearGradient(0,H*.55,W,H); gr.addColorStop(0,'#1c2226'); gr.addColorStop(.5,'#3d4a52'); gr.addColorStop(1,'#151a1d'); g.fillStyle=gr; g.fillRect(6,H*.56,W-12,H*.44-6);
      for(let r=0;r<2;r++) for(let c=0;c<4;c++){ const x=8+c*(W-16)/4, y=6+r*H*.27, w=(W-16)/4-6, h=H*.27-6;
        const gg=g.createLinearGradient(x,y,x+w,y+h); gg.addColorStop(0,'#6f8494'); gg.addColorStop(.5,'#c9d3da'); gg.addColorStop(1,'#56687a'); g.fillStyle=gg; g.fillRect(x,y,w,h); facWinMark(g,x,y,w,h); } });
    const wm=new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(wcv) });
    for(const [w0,w1] of wins){ const c=Lw((w0+w1)/2,(ywb+ywt)/2,Dr+.01), m=new THREE.Mesh(new THREE.PlaneGeometry(w1-w0,ywt-ywb),wm); m.position.set(c[0],c[1],c[2]); m.rotation.y=rot; scene.add(m); } }
  {
    const tex=texCanvas(1024,64,(g,W,H)=>{ const n=Math.round(F.L/2.1); for(let i=0;i<n;i++){ g.fillStyle=i%2? '#c9b27a' : '#e0cd98'; g.beginPath(); g.moveTo(i*W/n,H); g.lineTo((i+.5)*W/n,0); g.lineTo((i+1)*W/n,H); g.fill();
        g.fillStyle=i%2? '#b9a26b' : '#d4bf86'; g.beginPath(); g.moveTo((i+.5)*W/n,0); g.lineTo((i+1)*W/n,H); g.lineTo((i+1.5)*W/n,0); g.fill(); } });
    const so=new THREE.Mesh(new THREE.PlaneGeometry(F.L,Math.hypot(D,.9)),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(tex), side:THREE.DoubleSide }));
    const s=P(F.L/2,D/2); so.position.set(s.x,yU-.45,s.z); so.rotation.set(0,rot,0); so.rotateX(-Math.atan2(.9,D)-Math.PI/2+Math.PI); scene.add(so);
    for(const t of [0,F.L]){ const e=P(t,D/2); namBox(e.x,yU-.9,e.z,.08,yE-yU+.9,D,rot,new THREE.MeshLambertMaterial({ color:0xd0bb85 })); } }
  // nápis NITRAZDROJ POTRAVINY na streche nad stredom priečelia a dm pri vchode
  { const p=P(F.L*.55,D-.2), cvs=(g,W,H)=>{ g.fillStyle='#e7c64e'; g.fillRect(0,0,W,H); g.strokeStyle='#7a5b2a'; g.lineWidth=6; g.strokeRect(3,3,W-6,H-6);
      g.fillStyle='#6b4a22'; g.textAlign='center'; g.textBaseline='middle'; g.font='bold '+Math.round(H*.34)+'px Arial, sans-serif'; g.fillText('NITRAZDROJ',W*.56,H*.3,W*.7);
      g.font='bold '+Math.round(H*.38)+'px Arial, sans-serif'; g.fillText('POTRAVINY',W/2,H*.73,W*.88); g.fillStyle='#3d8a3d'; g.beginPath(); g.ellipse(W*.12,H*.3,H*.12,H*.08,0,0,Math.PI*2); g.fill(); };
    namSign(p,F.nx,F.nz,yE+.3,4.6,2.2,cvs,true); const q=P(F.L*.55,D-.3); namBox(q.x,yE,q.z,4.4,.3,.2,rot,new THREE.MeshLambertMaterial({ color:0x6b4a22 })); }
  { const p=P(F.L*.86,.12); namSign(p,F.nx,F.nz,g1+3.95,2.1,1,(g,W,H)=>{ g.fillStyle='#ffffff'; g.fillRect(0,0,W,H); g.fillStyle='#e2001a'; g.font='bold italic '+Math.round(H*.6)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('dm',W/2,H*.5);
      g.fillStyle='#f6b400'; g.fillRect(W*.2,H*.82,W*.6,H*.08); },true); }
}

// ============ OC Ditúria (Sv. Michala 5) – podľa fotky vchodu a vizualizácií prestavby od používateľa + ortofoto ZBGIS ============
// dvojpodlažná základňa so zelenými presklenými stenami (k ulici Sv. Michala celá zo skla, inde biele panely s otvormi), na
// východnom konci boku k hotelu Lev sivá časť s oranžovým portálom parkoviska; na streche terasa a ustúpené horné podlažie
// so zaobleným koncom (pás skla, nad ním modrý lamelový obklad) a presklený hrebeňový svetlík; na severnom nároží vchodová
// veža z bieleho kameňa s presklenými štrbinami, presklenou lucernou a tmavou ihlanovou strechou, pred ňou široké schody.
// Body z ortofota (px výrezu 1000 × 908, lon 18.6054–18.6082, lat 48.2193–48.2176).
const NAM_DIT={
  px:(x,y)=>project(48.2193-y/908*.0017, 18.6054+x/1000*.0028),
  upper:[[335,440],[455,262],[600,298],[680,320],[735,380],[762,470],[745,560],[700,628],[630,662],[560,668],[345,520]],
  drum:{ c:[48.2184227,18.6063524], r:7.8, ends:[[48.2183614,18.6063010],[48.2184848,18.6063079]] },
  tower:[[48.2189570,18.6069462],[48.2189068,18.6070184]], corner:[562,196], portal:[812,432], v0:[900,550], prism:{ a:[738,506], b:[632,632], w:12 } };
// logo nákupného centra (postavička + nápis); light = biely nápis na modrom. Názov RIŤÚLIA je vymyslený: patrí firme z príbehu, skutočný je len tvar loga
function ditLogo(g,x,y,h,light){ g.save(); g.translate(x,y); const s2=h/100;
  g.fillStyle='#d9472b'; g.beginPath(); g.arc(18*s2,18*s2,9*s2,0,Math.PI*2); g.fill(); g.beginPath(); g.moveTo(18*s2,28*s2); g.lineTo(2*s2,18*s2); g.lineTo(18*s2,40*s2); g.lineTo(10*s2,92*s2); g.lineTo(24*s2,92*s2); g.lineTo(30*s2,45*s2); g.lineTo(44*s2,20*s2); g.fill();
  g.fillStyle=light? '#ffffff' : '#2f6fc4'; g.font='bold '+Math.round(46*s2)+'px Arial, sans-serif'; g.textBaseline='alphabetic'; g.textAlign='left'; g.fillText('RIŤÚLIA',52*s2,50*s2);
  g.fillStyle=light? '#ffffff' : '#8cc63f'; g.font='bold italic '+Math.round(30*s2)+'px Arial, sans-serif'; g.fillText('shopping center',56*s2,86*s2); g.restore(); }
function namBuildDituria(){
  const b=NAM.b.dituria; if(!b) return;
  const D=NAM_DIT, pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6;
  const glassG=(g,x,y,w,h)=>{ const gr=g.createLinearGradient(x,y,x+w,y+h); gr.addColorStop(0,'#2d5a52'); gr.addColorStop(.45,'#6c9c92'); gr.addColorStop(.6,'#2f5c55'); gr.addColorStop(1,'#1f3f3b');
    g.fillStyle=gr; g.fillRect(x,y,w,h); facWinMark(g,x,y,w,h,true); };
  const mull=(g,x,y,w,h,sx,sy)=>{ g.fillStyle='#24302f'; for(let u=0;u<=w+1;u+=1.5*sx) g.fillRect(x+u-1.5,y,3,h); for(let v=0;v<=h+1;v+=2.2*sy) g.fillRect(x,y+v-1.5,w,3); };
  const glassBay=(g,W,H,sx,sy,hy)=>{ glassG(g,0,0,W,hy(0)); mull(g,0,0,W,hy(0),sx,sy); g.fillStyle='#2a2d2e'; g.fillRect(0,hy(.3),W,H-hy(.3)); g.fillStyle='#1d2424'; g.fillRect(0,hy(4.6),W,.25*sy); };
  const mGlass=namBayMat(3,y0,yE,g1,32,glassBay);
  const mMixed=namBayMat(3,y0,yE,g1,32,(g,W,H,sx,sy,hy,k)=>{ glassBay(g,W,H,sx,sy,hy);
    if(k===1 || k===3) return;
    g.fillStyle='#efefec'; g.fillRect(0,0,W,hy(4.4)); namNoise(g,W,hy(4.4),90,.03);
    // otvor v bielom paneli (sklo)
    const o= k===0? [.7,6.2,.9,2.4] : [1.3,5.4,1.2,1.6]; glassG(g,o[0]*sx,hy(o[1]+o[3]),o[2]*sx,o[3]*sy); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(o[0]*sx,hy(o[1]+o[3]),o[2]*sx,3); });
  const mGrey=namBayMat(3,y0,yE,g1,32,(g,W,H,sx,sy,hy,k)=>{ g.fillStyle='#6b6e72'; g.fillRect(0,0,W,H); namNoise(g,W,H,90,.04); g.fillStyle='#55585c'; g.fillRect(0,hy(.4),W,H-hy(.4));
    for(const y of [2.2,5.8]){ const x=[.6,1.8,1.1,.9][k]; g.fillStyle='#2c3236'; g.fillRect(x*sx,hy(y+1.5),.55*sx,1.5*sy); facWinMark(g,x*sx,hy(y+1.5),.55*sx,1.5*sy); } });
  // steny základne podľa smeru: k hotelu Lev sklo (východný koniec sivý), inde sklo s bielymi panelmi
  const vP=D.px(...D.v0), cN=D.px(...D.corner), nNE={ x:vP.z-cN.z, z:cN.x-vP.x }; { const L=Math.hypot(nNE.x,nNE.z); nNE.x/=L; nNE.z/=L; if(nNE.x*(cN.x-b.cx)+nNE.z*(cN.z-b.cz)<0){ nNE.x*=-1; nNE.z*=-1; } }
  const prt=D.px(...D.portal);
  // JV stena (k parkovisku, fotka od používateľa): plná, biela so sivozeleným a mätovým pásom dole
  const sA=D.px(900,550), sB=D.px(705,785), nSE={ x:sB.z-sA.z, z:sA.x-sB.x }; { const L=Math.hypot(nSE.x,nSE.z); nSE.x/=L; nSE.z/=L; if(nSE.x*(sA.x-b.cx)+nSE.z*(sA.z-b.cz)<0){ nSE.x*=-1; nSE.z*=-1; } }
  const mSE=namBayMat(3,y0,yE,g1,32,(g,W,H,sx,sy,hy)=>{ g.fillStyle='#f1f1ed'; g.fillRect(0,0,W,H); namNoise(g,W,H,90,.02);
    g.fillStyle='#d5e5d2'; g.fillRect(0,hy(4.6),W,hy(2.3)-hy(4.6)); g.fillStyle='#b9c9b6'; g.fillRect(0,hy(2.3),W,H-hy(2.3)); g.fillStyle='#8d958b'; g.fillRect(0,hy(.3),W,H-hy(.3)); });
  namWallsBy(pts,y0,yE,3,[mGlass,mMixed,mGrey,mSE],e=>{ if(e.nx*nSE.x+e.nz*nSE.z>.8) return 3; if(e.nx*nNE.x+e.nz*nNE.z<.75) return 1; const mx=(e.a.x+e.c.x)/2, mz=(e.a.z+e.c.z)/2;
    return Math.hypot(mx-vP.x,mz-vP.z)<Math.hypot(prt.x-vP.x,prt.z-vP.z)+4? 2 : 0; });
  { const E=namEdges(pts,0,0).filter(e=>e.nx*nSE.x+e.nz*nSE.z>.8).sort((p,q)=>q.L-p.L)[0];
    if(E){ const ux=(E.c.x-E.a.x)/E.L, uz=(E.c.z-E.a.z)/E.L, r=Math.atan2(E.nx,E.nz), at=(t,o)=>({ x:E.a.x+ux*t+E.nx*o, z:E.a.z+uz*t+E.nz*o });
      // ktorý koniec je západný (pri ňom tyrkysové sklo a širší béžový blok)
      const wEnd= (E.a.x+E.a.z) < (E.c.x+E.c.z)? 0 : E.L, sgn= wEnd===0? 1 : -1, bm=new THREE.MeshLambertMaterial({ color:0xb9b3a7 });
      const blk=(t,w)=>{ const p=at(t,.2), gy=groundH(p.x,p.z); namBox(p.x,gy-.5,p.z,w,yE+1.1-gy+.5,.4,r,bm); };
      blk(wEnd+sgn*4.2,5.6); blk(E.L-wEnd-sgn*1.2,2);
      const p=at(wEnd+sgn*.8,.3), gy=groundH(p.x,p.z); namBox(p.x,gy-.5,p.z,1.6,yE-gy+.5,.5,r,new THREE.MeshPhongMaterial({ color:0x4fae9c, shininess:80, specular:0x99dddd })); } }
  flatRoof(pts,yE,0xd2cbbc);
  // sklenené zábradlie strešnej terasy
  { const am=new THREE.MeshLambertMaterial({ color:0xd6e2e4, transparent:true, opacity:.55 }); for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.3) continue;
    const m=namBox((a.x+c.x)/2,yE,(a.z+c.z)/2,L+.3,1.1,.06,Math.atan2(c.x-a.x,c.z-a.z)+Math.PI/2,am); m.castShadow=false; } }
  // horné podlažie (zaoblené) – pás skla a modrý lamelový obklad
  const up=namCcw(D.upper.map(q=>D.px(...q))), yU=yE+5.2;
  const mUp=namBayMat(3,yE,yU,g1,32,(g,W,H,sx,sy)=>{ g.fillStyle='#4a5aa8'; g.fillRect(0,0,W,H); g.fillStyle='rgba(255,255,255,.12)'; for(let y=0;y<H;y+=.35*sy) g.fillRect(0,y,W,2);
    const gh=2.8*sy; glassG(g,0,H-gh,W,gh); mull(g,0,H-gh,W,gh,sx,sy); });
  namWalls(up,yE,yU,3,mUp); flatRoof(up,yU,0x55585c); b.yT=yU;
  // presklený hrebeňový svetlík (ortofoto)
  { const A=D.px(...D.prism.a), B=D.px(...D.prism.b), L=Math.hypot(B.x-A.x,B.z-A.z), w=D.prism.w, h=2.6;
    const sh=new THREE.Shape(); sh.moveTo(-w/2,0); sh.lineTo(w/2,0); sh.lineTo(0,h); sh.lineTo(-w/2,0);
    const geo=new THREE.ExtrudeGeometry(sh,{ depth:L, bevelEnabled:false }); geo.translate(0,0,-L/2);
    const m=new THREE.Mesh(geo,new THREE.MeshPhongMaterial({ color:0xdbe6ea, shininess:90, specular:0xffffff })); m.position.set((A.x+B.x)/2,yU,(A.z+B.z)/2); m.rotation.y=Math.atan2(B.x-A.x,B.z-A.z); m.castShadow=true; scene.add(m); }
  { const s2=D.px(600,420); namBox(s2.x,yU,s2.z,12,2.2,7,Math.atan2(nNE.x,nNE.z),new THREE.MeshLambertMaterial({ color:0xe9e9e6 })); }
  // presklená rotunda na zaoblenom západnom konci (OSM body 14–22 – kružnica so stredom D.drum, polomer ~7,8 m; fotka od používateľa):
  // prízemie ustúpené, poschodie a pás nad ním vysunuté ako valec so zelenými panelmi dole a hore, stĺp s logom, nad ňou modrý
  // obklad s nápismi CCC, H&M a RIŤÚLIA shopping center
  { const C0=project(...D.drum.c), rD=D.drum.r+1.3, yB=g1+4.4, yTd=yE+.5, om=Math.atan2(C0.x-b.cx,C0.z-b.cz);
    let half=0; for(const q of D.drum.ends){ const v=project(...q); let d=Math.atan2(v.x-C0.x,v.z-C0.z)-om; d=Math.atan2(Math.sin(d),Math.cos(d)); half=Math.max(half,Math.abs(d)); }
    const ts=om-half, tl=2*half, len=rD*tl;
    const cv=texCanvas(1024,256,(g,W,H)=>{ const sy=H/(yTd-yB), n=Math.round(len/2.2), bw=W/n;
      g.fillStyle='#1f2e33'; g.fillRect(0,0,W,H); const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'rgba(120,150,160,.35)'); gr.addColorStop(.6,'rgba(40,60,70,.1)'); g.fillStyle=gr; g.fillRect(0,0,W,H);
      facWinMark(g,0,1.2*sy,W,H-2.6*sy,true);
      for(let i=0;i<n;i++){ for(const [y0b,h0] of [[0,1.2],[H/sy-1.4,1.4]]){ g.fillStyle=i%2? '#4fb35a' : '#5cc466'; g.fillRect(i*bw+2,y0b*sy+2,bw-4,h0*sy-4); } g.fillStyle='#173226'; g.fillRect(i*bw-2,0,4,H); } });
    const tex=new THREE.CanvasTexture(cv); tex.anisotropy=4;
    const m=new THREE.Mesh(new THREE.CylinderGeometry(rD,rD,yTd-yB,40,1,true,ts,tl),new THREE.MeshPhongMaterial({ map:tex, shininess:70, specular:0x557766, side:THREE.DoubleSide }));
    m.position.set(C0.x,(yB+yTd)/2,C0.z); m.castShadow=true; scene.add(m);
    const wm=new THREE.MeshLambertMaterial({ color:0xf0f0ed });
    for(const [y,h] of [[yB-.25,.5],[yTd,.3]]){ const c=new THREE.Mesh(new THREE.CylinderGeometry(rD+.15,rD+.15,h,40,1,false,ts,tl),wm); c.position.set(C0.x,y,C0.z); c.castShadow=true; scene.add(c); }
    const rl=new THREE.Mesh(new THREE.CylinderGeometry(rD,rD,1,40,1,true,ts,tl),new THREE.MeshLambertMaterial({ color:0xc9d9de, transparent:true, opacity:.45, side:THREE.DoubleSide })); rl.position.set(C0.x,yTd+.65,C0.z); scene.add(rl);
    // stĺp pod rotundou s logom
    const ox=Math.sin(om), oz=Math.cos(om), cp={ x:C0.x+ox*(rD-2.2), z:C0.z+oz*(rD-2.2) }, gc=groundH(cp.x,cp.z);
    const col=new THREE.Mesh(new THREE.CylinderGeometry(1.35,1.2,yB-gc+.4,20),wm); col.position.set(cp.x,(yB+gc-.4)/2,cp.z); col.castShadow=true; scene.add(col);
    namSign({ x:cp.x+ox*1.38, z:cp.z+oz*1.38 },ox,oz,gc+2.4,2.2,.8,(g,W,H)=>{ g.fillStyle='#f0f0ed'; g.fillRect(0,0,W,H); ditLogo(g,W*.02,H*.08,H*.84); });
    // modrý obklad nad rotundou s nápismi
    const bp={ x:C0.x+ox*(D.drum.r-3.5), z:C0.z+oz*(D.drum.r-3.5) };
    namBox(bp.x,yE,bp.z,14,5.6,3,om,new THREE.MeshLambertMaterial({ color:0x3f55a8 }));
    const fx2=bp.x+ox*1.55, fz2=bp.z+oz*1.55, sd=(t)=>({ x:fx2+oz*t, z:fz2-ox*t });
    namSign(sd(-4.6),ox,oz,yE+1.2,3.4,1.7,(g,W,H)=>{ g.fillStyle='#2b2f6b'; g.fillRect(0,0,W,H); g.fillStyle='#e2261c'; g.font='bold '+Math.round(H*.62)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('CCC',W/2,H*.55); },true);
    namSign(sd(-1.2),ox,oz,yE+1.6,2.6,2.6,(g,W,H)=>{ g.fillStyle='#ffffff'; g.fillRect(0,0,W,H); g.fillStyle='#e50010'; g.font='italic bold '+Math.round(H*.42)+'px Georgia, serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('H&M',W/2,H*.55); },true);
    namSign(sd(3.2),ox,oz,yE+1.8,6,2.3,(g,W,H)=>{ g.fillStyle='#3f55a8'; g.fillRect(0,0,W,H); ditLogo(g,W*.03,H*.08,H*.84,true); },true); }
  // vchodová veža na severnom nároží (fotky vchodu a nárožia od používateľa): stojí vo výklenku pôdorysu, roh K = bod 32, priečelie k ceste po bod 34, bok do pešej uličky po bod 30
  const K=project(...D.tower[0]), Ka=project(...D.tower[1]), La=Math.hypot(Ka.x-K.x,Ka.z-K.z), ax=(Ka.x-K.x)/La, az=(Ka.z-K.z)/La;
  let cx=-az, cz=ax; if(cx*(b.cx-K.x)+cz*(b.cz-K.z)<0){ cx=-cx; cz=-cz; }      // a = pozdĺž cesty, c = dovnútra budovy
  const W=8.3, ov=.35, H=yE+.8-(g0+2.6), yF=g0+2.6, rot=Math.atan2(cx,cz), Q=(a,c)=>({ x:K.x+ax*(a-ov)+cx*(c-ov), z:K.z+az*(a-ov)+cz*(c-ov) }), T=Q(W/2,W/2);      // telo končí tesne nad sklom vedľa, rozmery z fotky podľa šírky priečelia
  NAM.ditTower={ x:T.x, z:T.z, fx:-cx, fz:-cz };
  // zasklenie je zapustené, pred ním kamenné nárožia s ramenami: dole široký otvor, nad ním úzka štrbina až po presklený pás
  const oW=3.6, sW=1.65, oH=6.8, pW=(W-oW)/2, stone=new THREE.MeshLambertMaterial({ color:0xe3e1dc }), dark=new THREE.MeshLambertMaterial({ color:0x2e3336 });
  const teal=(g,x,y,w,h)=>{ const gr=g.createLinearGradient(x,y,x+w*.6,y+h); gr.addColorStop(0,'#6fa9a4'); gr.addColorStop(.45,'#3f7f7a'); gr.addColorStop(1,'#2b625d'); g.fillStyle=gr; g.fillRect(x,y,w,h); facWinMark(g,x,y,w,h,true); };
  const core=new THREE.MeshPhongMaterial({ shininess:80, specular:0x557777, map:new THREE.CanvasTexture(texCanvas(256,512,(g,w,h)=>{ const k=W-.3, sx=w/k, sy=h/H, c=w/2, y=m=>h-m*sy; g.fillStyle='#24302f'; g.fillRect(0,0,w,h);
    teal(g,c-sW/2*sx,0,sW*sx,h-oH*sy); teal(g,c-oW/2*sx,y(oH),oW*sx,(oH-3)*sy); g.fillStyle='rgba(20,70,45,.45)'; g.fillRect(c-oW/2*sx,y(4.9),oW*sx,1.9*sy);
    g.fillStyle='#1d2424'; for(const u of [-.5,-1/6,1/6,.5]) g.fillRect(c+u*oW*sx-2,y(oH),4,(oH-3)*sy); for(const m of [oH,4.9,3.05]) g.fillRect(c-oW/2*sx,y(m)-2,oW*sx,4);
    g.fillStyle='#2b3033'; g.fillRect(c-oW/2*sx,y(3),oW*sx,3*sy); glassG(g,c-oW*.46*sx,y(2.8),oW*.92*sx,2.8*sy); g.fillStyle='#a6acaf'; for(const u of [-.25,0,.25]) g.fillRect(c+u*oW*sx-2,y(2.8),4,2.8*sy); g.fillRect(c-oW/2*sx,y(2.85),oW*sx,4); })) });
  namBox(T.x,yF,T.z,W-.3,H,W-.3,rot,core);      // 15 cm za lícom, pôvodná stena výklenku ostáva za ním
  for(const a of [0,1]) for(const c of [0,1]){ const p=Q(a? W-pW/2 : pW/2,c? W-pW/2 : pW/2); namBox(p.x,yF-1.6,p.z,pW,H+1.6,pW,rot,stone); }
  const sh=(oW-sW)/2; for(const e of [-1,1]) for(const o of [.35,W-.35]){ const t=W/2+e*(sW+sh)/2, p=Q(t,o), q=Q(o,t); namBox(p.x,yF+oH,p.z,sh+.02,H-oH,.7,rot,stone); namBox(q.x,yF+oH,q.z,.7,H-oH,sh+.02,rot,stone); }
  // presklený pás, strmý zrezaný ihlan z plechu s krátkym hrebeňom
  const lH=2.3, rH=5, yL=yF+H, yR=yL+lH;
  { const lm=new THREE.MeshPhongMaterial({ shininess:80, specular:0x668888, emissive:0x0d2624, map:new THREE.CanvasTexture(texCanvas(256,64,(g,w,h)=>{ teal(g,0,0,w,h); g.fillStyle='#1d2b2b'; for(let k=0;k<=5;k++) g.fillRect(Math.min(k*w/5,w-3),0,3,h); g.fillRect(0,0,w,3); g.fillRect(0,h-3,w,3); })) });
    namBox(T.x,yL,T.z,W-.1,lH,W-.1,rot,lm); namBox(T.x,yR,T.z,W+.7,.22,W+.7,rot,dark);
    const cg=new THREE.CylinderGeometry(Math.SQRT1_2*.2,Math.SQRT1_2,1,4,1).toNonIndexed(); cg.rotateY(Math.PI/4); cg.computeVertexNormals();
    const rt=new THREE.CanvasTexture(texCanvas(512,64,(g,w,h)=>{ g.fillStyle='#7f888e'; g.fillRect(0,0,w,h); g.fillStyle='rgba(38,44,48,.6)'; for(let x=0;x<w;x+=w/48) g.fillRect(x,0,2,h); }));
    const r=new THREE.Mesh(cg,new THREE.MeshLambertMaterial({ map:rt })); r.scale.set(W+.6,rH,W+.6); r.position.set(T.x,yR+.2+rH/2,T.z); r.rotation.y=rot; r.castShadow=true; scene.add(r);
    namBox(T.x,yR+.2+rH,T.z,W*.2+.35,.22,W*.2+.35,rot,dark); }
  b.yT=Math.max(b.yT,yR+.4+rH);
  // logá a plagáty na oboch priečeliach; logo na boku do uličky je podľa vizualizácie, plagáty sú na ňom odhad
  const lit=m=>{ const M=m.material; M.transparent=true; M.emissive.setHex(0xa0a0a0); M.emissiveMap=M.map; };      // svietiace písmená, čitateľné aj v tieni
  for(const [at,nx,nz] of [[(t,o)=>Q(W-t,-o),-cx,-cz],[(t,o)=>Q(-o,t),-ax,-az]]){
    lit(namSign(at(W/2,0),nx,nz,yL+.25,5.6,1.8,(g,w,h)=>{ g.clearRect(0,0,w,h); ditLogo(g,w*.06,h*.05,h*.9); },true));
    lit(namSign(at(W/2,-.12),nx,nz,yF+3.15,3.4,1.1,(g,w,h)=>{ g.clearRect(0,0,w,h); ditLogo(g,w*.05,h*.05,h*.9,true); },true));
    [pW/2,W-pW/2].forEach((t,k)=>namSign(at(t,.03),nx,nz,yF+.4,1.5,2.2,(g,w,h)=>{ g.fillStyle='#e9e9e6'; g.fillRect(0,0,w,h); g.fillStyle=k? '#2f86b8' : '#4bb3b8'; g.fillRect(w*.06,h*.05,w*.88,h*.9); })); }
  // schody okolo nárožia pred oboma vchodmi, v uličke po predstupujúce sklo (bod 30)
  { const sm=new THREE.MeshLambertMaterial({ color:0x8e8f8d }); for(let k=0;k<8;k++){ const o=1.7+k*.36, l=o+W+1.2, d=o+7.4, p=Q((W+1.2-o)/2,(7.4-o)/2); namBox(p.x,yF-.5-k*.16,p.z,l,.5,d,rot,sm); } }
  // oranžový portál parkoviska
  { const ux=-nNE.z, uz=nNE.x, q=(o,t)=>({ x:prt.x+nNE.x*o+ux*t, z:prt.z+nNE.z*o+uz*t }), gp=groundH(prt.x,prt.z), om=new THREE.MeshLambertMaterial({ color:0xe8641c }), r=Math.atan2(nNE.x,nNE.z);
    for(const t of [-3.6,3.6]){ const p=q(.6,t); namBox(p.x,gp-.3,p.z,1.1,6.6,1.4,r,om); }
    const l=q(.6,0); namBox(l.x,gp+4.6,l.z,8.3,1.7,1.4,r,om);
    namSign(q(1.32,0),nNE.x,nNE.z,gp+4.75,4,1.1,(g,W,H)=>{ g.fillStyle='#e8641c'; g.fillRect(0,0,W,H); g.fillStyle='#3a2414'; g.font='bold italic '+Math.round(H*.6)+'px Georgia, serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('Parking',W/2,H*.52); });
    const d=q(.15,0); namBox(d.x,gp-.3,d.z,6.1,4.9,.1,r,new THREE.MeshLambertMaterial({ color:0x1b1d1e })); }
}

// ============ Plastika Zrodenie („vajce“) – pešia zóna pred rotundou OC Ditúria ============
// Socha s pitnou fontánkou od Richarda Keťka, osadená 2001 na Ulici Ľ. Štúra; v júli 2025 opravená a vrátená na
// pôvodné miesto. Z nerezového plechu je vajíčko a dve ponúkajúce ruky, z medi (zeleno patinovanej) je plášť,
// ktorý sa prelýna cez vajce, a odtrhnutý kruhový kryt. Rozmery, náklon aj poloha sú odhad z troch fotiek
// používateľa: vajce ~1,85 m vysoké, plášť nad neho presahuje ~0,45 m, kruh z malých kockiek má priemer ~3,7 m.
// Poloha: na spojnici stredu sklenenej rotundy s bodom lat/lon, `dC` metrov od stredu (na želanie používateľa bližšie k OC), čelom od OC.
const NAM_VAJCE={ lat:48.218468, lon:18.606109, dC:12.8, tilt:.3, tiltShell:.2, k:1.34, phiMax:2.05, rx:.78, ry:.92 };

// patinovaná meď – zelené fľaky s hnedými prechodmi (plášť a kryt)
function vajcePatinaTex(){
  if(vajcePatinaTex.t) return vajcePatinaTex.t;
  const cv=texCanvas(256,256,(g,W,H)=>{ g.fillStyle='#7ba396'; g.fillRect(0,0,W,H);
    for(let i=0;i<520;i++){ const c=['#5e8d7e','#93b9aa','#4a7a6c','#a8c8ba','#8a7a58','#9a7050'][Math.random()*6|0];
      g.globalAlpha=.10+Math.random()*.2; g.fillStyle=c;
      g.beginPath(); g.arc(Math.random()*W,Math.random()*H,3+Math.random()*13,0,Math.PI*2); g.fill(); }
    for(let i=0;i<70;i++){ g.globalAlpha=.10+Math.random()*.12; g.fillStyle=Math.random()<.6? '#567f70' : '#8f7a55';   // stopy stekajúcej vody
      const x=Math.random()*W; g.fillRect(x,Math.random()*H*.6,2+Math.random()*3,H*.25+Math.random()*H*.4); }
    g.globalAlpha=1; namNoise(g,W,H,150,.04); });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=4; return vajcePatinaTex.t=t;
}

// žulová dlažba z malých kockiek (kruh pod nohami)
function vajceSettTex(){
  if(vajceSettTex.t) return vajceSettTex.t;
  const cv=texCanvas(256,256,(g,W,H)=>{ const n=16, s=W/n; g.fillStyle='#7c7a76'; g.fillRect(0,0,W,H);
    for(let r=0;r<n;r++) for(let k=0;k<n;k++){ const v=Math.random()*24-12|0;
      g.fillStyle='rgb('+(172+v)+','+(170+v)+','+(164+v)+')'; g.fillRect(k*s+1.5,r*s+1.5,s-3,s-3); } });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3.0,3.0);
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return vajceSettTex.t=t;
}

// vajce: plnšie ako elipsoid – horná polovica je širšia, spodná užšia (profiel r·(1+0,12·cos theta))
function vajceEggGeo(rx,ry){
  const g=new THREE.SphereGeometry(1,18,12), P=g.attributes.position;
  for(let i=0;i<P.count;i++){ const y=P.getY(i), f=1+.12*y;
    P.setX(i,P.getX(i)*f*rx); P.setY(i,y*ry); P.setZ(i,P.getZ(i)*f*rx); }
  g.computeVertexNormals(); return g;
}

// plášť: časť o niečo väčšieho „vajca“ ako vajce samo, otvorená vpredu; hore presahuje cez vajce, po stranách
// sa zužuje do hrotu – tvar rozštiepanej šupiny. theta od vrcholu, phi od zadnej strany (0 = za vajcom)
function vajceShellGeo(sx,sy,sz,phiMax){
  const NU=44, NV=10, pos=[], uv=[], idx=[];
  for(let i=0;i<=NU;i++){
    const u=i/NU*2-1, a=Math.abs(u), phi=u*phiMax;
    let tA=.03+1.25*a*a, tB=2.10-1.55*Math.pow(a,1.6); if(tB<tA) tB=tA;
    const dx=Math.sin(phi), dz=-Math.cos(phi), w=1+.035*Math.sin(phi*3+1.2)+.02*Math.sin(phi*7.3);
    for(let j=0;j<=NV;j++){ const t=tA+(tB-tA)*j/NV, rt=Math.sin(t)*w;
      pos.push(dx*rt*sx, Math.cos(t)*sy, dz*rt*sz); uv.push(i/NU, j/NV); } }
  for(let i=0;i<NU;i++) for(let j=0;j<NV;j++){ const A=i*(NV+1)+j, B=A+NV+1; idx.push(A,B,A+1, B,B+1,A+1); }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

// odtrhnutý kruhový kryt: plochá medená platňa s mierne nerovným (trhaným) okrajom, lícom do +z
function vajceDiscGeo(r,seed){
  const g=new THREE.CylinderGeometry(r,r*.96,.07,22,1); g.rotateX(Math.PI/2);
  const P=g.attributes.position;
  for(let i=0;i<P.count;i++){ const x=P.getX(i), y=P.getY(i); if(Math.hypot(x,y)<1e-4) continue;
    const ang=Math.atan2(y,x), f=1+.035*Math.sin(ang*4.7+seed)+.02*Math.sin(ang*9.3+seed*2.4);
    P.setX(i,x*f); P.setY(i,y*f); }
  g.computeVertexNormals(); return g;
}

// ponúkajúca dlaň z nerezového plechu: dlaň, štyri prsty, palec a predlaktie zaryté do vajca (smer +x)
function vajceHand(st){
  const G=new THREE.Group();
  const palm=new THREE.Mesh(new THREE.BoxGeometry(.34,.055,.34),st); palm.position.set(.21,0,0); palm.rotation.z=.16; G.add(palm);
  const fG=new THREE.CylinderGeometry(.048,.042,.22,5,1); fG.rotateZ(Math.PI/2); fG.userData.shared=true;
  for(let k=0;k<4;k++){ const f=new THREE.Mesh(fG,st); f.position.set(.48,.05,-.115+k*.077); f.rotation.y=(k-1.5)*.09; f.rotation.z=.26; G.add(f); }
  const tG=new THREE.CylinderGeometry(.038,.056,.20,5,1); tG.rotateZ(Math.PI/2+.5); tG.userData.shared=true;
  const th=new THREE.Mesh(tG,st); th.position.set(.36,.03,.20); G.add(th);
  const wG=new THREE.CylinderGeometry(.13,.17,.36,8,1); wG.rotateZ(Math.PI/2); wG.userData.shared=true;
  const w=new THREE.Mesh(wG,st); w.position.set(-.07,.01,0); G.add(w);
  return G;
}

function namBuildVajce(){
  const V=NAM_VAJCE, c=project(V.lat,V.lon), C0=project(...NAM_DIT.drum.c); { const k=V.dC/Math.hypot(c.x-C0.x,c.z-C0.z); c.x=C0.x+(c.x-C0.x)*k; c.z=C0.z+(c.z-C0.z)*k; }
  const h=Math.atan2(c.z-C0.z, c.x-C0.x);                       // čelom od rotundy (smer OC → plastika)
  let g0=1e9, g1=-1e9;
  for(let k=0;k<=8;k++){ const a=k/8*Math.PI*2, v=groundH(c.x+Math.cos(a)*1.85, c.z+Math.sin(a)*1.85);
    g0=Math.min(g0,v); g1=Math.max(g1,v); }
  const y0=g1+.09, fx=Math.cos(h), fz=Math.sin(h);      // podstavec nad dlažbu, inak ostane utopený
  const G=new THREE.Group(); G.position.set(c.x,y0,c.z); G.rotation.y=Math.PI/2-h; scene.add(G);
  const st=new THREE.MeshPhongMaterial({ color:0xd6dbdf, specular:0xffffff, shininess:150, flatShading:true });
  const cu=new THREE.MeshPhongMaterial({ map:vajcePatinaTex(), specular:0x24352e, shininess:22, flatShading:true, side:THREE.DoubleSide });
  cu.userData.shared=true; st.userData.shared=true;      // textúry sú zdieľané – pri odľahčení sa nesmú zničiť
  // podstavec: betónový rám s kruhom z kockiek na povrchu a svetlou doskou pod vajcom; vrch je nad dlažbou
  // pešej zóny (tá má polygonOffset a nepíše hĺbku), inak by ju prekryla
  const stone=new THREE.MeshLambertMaterial({ color:0xd7d2c6 });
  const settM=new THREE.MeshLambertMaterial({ map:vajceSettTex() }); settM.userData.shared=true;
  const base=new THREE.Mesh(new THREE.CylinderGeometry(1.82,1.9,.52,36),[stone,settM,stone]);
  base.position.y=-.185; base.receiveShadow=true; base.castShadow=true; G.add(base);
  const apron=new THREE.Mesh(new THREE.CircleGeometry(.88,24),new THREE.MeshLambertMaterial({ color:0xc6c2b8 }));
  apron.rotation.x=-Math.PI/2; apron.position.y=.085;
  apron.receiveShadow=true; G.add(apron);
  // kanalizačná vpusť vedľa kruhu (na fotkách vpravo dole)
  { const p={ x:c.x+fx*1.1-fz*2.4, z:c.z+fz*1.1+fx*2.4 };
    const mh=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.06,14),new THREE.MeshLambertMaterial({ color:0x5a5854 }));
    mh.position.set(p.x-c.x, groundH(p.x,p.z)-y0+.07, p.z-c.z); mh.receiveShadow=true; G.add(mh); }
  // vajce a ruky sú pokosené dopredu, plášť je naklonený ešte viac – preto sa vzadu spúšťa až k zemi
  const cy=V.ry*.94;
  const EG=new THREE.Group(); EG.rotation.x=V.tilt; G.add(EG);
  const egg=new THREE.Mesh(vajceEggGeo(V.rx,V.ry),st); egg.position.y=cy; egg.castShadow=true; EG.add(egg);
  const hdR=vajceHand(st); hdR.position.set(V.rx*.85,cy-.05,.06); hdR.rotation.set(0,.10,-.06); EG.add(hdR);
  const hdL=vajceHand(st); hdL.position.set(-V.rx*.85,cy+.09,.02); hdL.rotation.y=Math.PI+.12; hdL.rotation.z=.06; EG.add(hdL);
  const SG=new THREE.Group(); SG.rotation.x=V.tilt+V.tiltShell; G.add(SG);
  const sh=new THREE.Mesh(vajceShellGeo(V.rx*V.k,V.ry*V.k*1.05,V.rx*V.k,V.phiMax),cu); sh.position.y=cy;
  sh.castShadow=true; SG.add(sh);
  const disc=new THREE.Mesh(vajceDiscGeo(.50,1.7),cu);
  disc.position.set(.22,cy+.26,V.rx*.78); disc.rotation.set(-.46,-.18,.08); disc.castShadow=true; SG.add(disc);
  // kolízia len po obryse sochy, nízky podstavec sa dá prejsť (chodec ani auto cez sochu neprejde), plastika je viditeľná aj pre stíhačku
  const P=(s,w)=>({ x:c.x+fx*s-fz*w, z:c.z+fz*s+fx*w });
  const pb={ pts:[...Array(10)].map((_,k)=>P(Math.cos(k*Math.PI/5)*1.15,Math.sin(k*Math.PI/5)*1.3)), cx:c.x, cz:c.z, area:4.4, levels:0,
    type:'barrier', noRender:true, id:'vajce', rad:1.4, yT:y0+2.2 };
  if(polyArea(pb.pts)<0) pb.pts.reverse(); WORLD.buildings.push(pb); WORLD.bldGrid.add(c.x,c.z,pb);
}

// ============ pešia zóna (OSM highway=pedestrian, data/pedestrian.js z tools/pedestrian.py) ============
// betónová zámková dlažba podľa fotky od používateľa: sivé obdĺžnikové kocky v radoch s posunom, občas svetlejšia veľká doska.
// Ulice = pásy pozdĺž osi (rady kociek idú pozdĺž ulice), v lomoch kruhy; plochy námestia vynechané (dlažba z buildSquare).
function namPavingTex(){
  if(namPavingTex.t) return namPavingTex.t;
  const cv=texCanvas(512,512,(g,W,H)=>{ g.fillStyle='#8e8c88'; g.fillRect(0,0,W,H);
    const pw=64, ph=30;                                         // kocka 25 × 12 cm (dlaždica textúry 2 m)
    for(let r=0;r*ph<H;r++) for(let k=-1;k*pw<W;k++){ const x=k*pw+(r%2)*pw/2, y=r*ph, v=Math.random()*22-11;
      const big=Math.random()<.025 && k%2===0;
      g.fillStyle= big? 'rgb('+(196+v|0)+','+(193+v|0)+','+(186+v|0)+')' : 'rgb('+(165+v|0)+','+(163+v|0)+','+(158+v|0)+')';
      g.fillRect(x+2,y+2,(big? 2*pw : pw)-4,ph-4);
      g.fillStyle='rgba(255,255,255,.07)'; g.fillRect(x+2,y+2,(big? 2*pw : pw)-4,3); }
    for(let i=0;i<5000;i++){ g.fillStyle=Math.random()<.5? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.05)'; g.fillRect(Math.random()*W,Math.random()*H,2,2); } });
  const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return namPavingTex.t=t;
}
function buildPedestrianZone(){
  const D=window.LEVICE_PEDESTRIAN; if(!D) return;
  const C=WORLD.squareC, pos=[], uv=[], T=2, dy=.045;
  const tri=(a,b,c)=>{ for(const q of [a,b,c]){ pos.push(q.x,groundH(q.x,q.z)+dy,q.z); uv.push(q.u,q.v); } };
  const LL=f=>{ const o=[]; for(let i=0;i<f.length;i+=2) o.push(project(f[i],f[i+1])); return o; };
  for(const [, w, f] of D.l){ const hw=w/2, P=densify(LL(f),hw); if(P.length<2) continue; let s=0;
    const side=P.map((p,i)=>{ const a=P[Math.max(0,i-1)], c=P[Math.min(P.length-1,i+1)], L=Math.hypot(c.x-a.x,c.z-a.z)||1, nx=-(c.z-a.z)/L, nz=(c.x-a.x)/L;
      if(i) s+=Math.hypot(p.x-P[i-1].x,p.z-P[i-1].z);
      return [{ x:p.x+nx*hw, z:p.z+nz*hw, u:s/T, v:0 }, { x:p.x-nx*hw, z:p.z-nz*hw, u:s/T, v:w/T }]; });
    for(let i=0;i<P.length-1;i++){ const [a,b]=side[i], [c,d]=side[i+1]; tri(a,c,b); tri(b,c,d); }
    // kruhy v lomoch a na koncoch (napojenie ulíc)
    for(const p of LL(f)){ const n=14, cn={ x:p.x, z:p.z, u:p.x/T, v:p.z/T };
      for(let k=0;k<n;k++){ const a1=k/n*Math.PI*2, a2=(k+1)/n*Math.PI*2, q1={ x:p.x+Math.cos(a1)*hw, z:p.z+Math.sin(a1)*hw }, q2={ x:p.x+Math.cos(a2)*hw, z:p.z+Math.sin(a2)*hw };
        q1.u=q1.x/T; q1.v=q1.z/T; q2.u=q2.x/T; q2.v=q2.z/T; tri(cn,q2,q1); } } }
  for(const [, f] of D.a){ const P=LL(f); P.pop(); const c=centroid(P); if(C && Math.hypot(c.x-C.x,c.z-C.z)<110) continue;
    const faces=THREE.ShapeUtils.triangulateShape(P.map(q=>new THREE.Vector2(q.x,q.z)),[]);
    const split=(a,b,c,d)=>{ const L=Math.max(Math.hypot(a.x-b.x,a.z-b.z),Math.hypot(b.x-c.x,b.z-c.z),Math.hypot(c.x-a.x,c.z-a.z));
      if(L<3 || d>6){ tri(a,b,c); return; } const m=(p,q)=>({ x:(p.x+q.x)/2, z:(p.z+q.z)/2, u:(p.x+q.x)/2/T, v:(p.z+q.z)/2/T }), ab=m(a,b), bc=m(b,c), ca=m(c,a);
      split(a,ab,ca,d+1); split(ab,b,bc,d+1); split(ca,bc,c,d+1); split(ab,bc,ca,d+1); };
    for(const fc of faces){ const [a,b,c]=fc.map(i=>({ x:P[i].x, z:P[i].z, u:P[i].x/T, v:P[i].z/T })); split(a,b,c,0); } }
  if(!pos.length) return;
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals(); const N=geo.attributes.normal; for(let i=0;i<N.count;i++) if(N.getY(i)<0) N.setXYZ(i,-N.getX(i),-N.getY(i),-N.getZ(i));
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:namPavingTex(), side:THREE.DoubleSide, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-3 }));
  m.renderOrder=.5; m.receiveShadow=true; scene.add(m);
}

// ============ Pošta Levice 1 – podľa fotiek od používateľa ============
// tri podlažia so sivobéžovou omietkou (tmavé mapy), okná v jednoduchých svetlých rámoch, nízky tehlový sokel po teréne
// (na nižšom konci odkrytý suterén), v strede priečelia mierne vysunutý rizalit z okrového kameňa s trojdielnymi oknami
// a reliéfom znaku, medzi ním a nárožím plná stena bez okien; nad vstupom strieška s tabuľou POŠTA 1, plochá strecha.
// Podlažia sa rátajú od terénu pri vstupe (DMR pod budovou klesá o ~4 m – od najvyššieho bodu by budova vyzerala štvorpodlažná).
// malý štátny znak Československa (1920–1960) ako maska z predlohy od používateľa (96 × 114 buniek, hex riadky):
// lion = lev s korunou, štítkom na hrudi a pazúrmi, shield = obrys štítu
const NAM_CS_ARMS={"w":96,"h":114,"lion":["000000000000000000000000","000000000001000000000000","000000000003c00000000000","000000000007c00000383f80","000000000077ee00001fffe0","00000000007bce00f00fffe0","00000000003ffc01f807fff0","0001c000001ff800fc03fff0","0000f000001fff007fc0fc78","0000f000003fff803ff0fc78","0000f80003ffffc01ff1fc78","07f8f80007fffff03ff9fc78","07fcf80003fffffc3ff9fc70","01fe780183fffffe3ffdfcf0","01fe700183ffffff7ffcf4f0","00fff00183fffff97f7cf0f0","007ff80383fffff87e3c71e0","003ff801c1fffffc7f3c71e0","006ffe01f807fffc1f3c63e0","03ffff007ffffffe1f3c43c0","07ffffc01ffffffe1f3c07c0","07fffffd83ffffff1d3c0f80","07f8ffffcfffffffb13c1f00","05f0fffffffffffe313c1f00","000ffffffffffffe103c7e00","000ffffffffffffe001efc00","001ffffffffffffe001ff800","001fcfffc18007fe000ff000","003f87ffc00007fe000fe000","007e0fffc03c07ff0c0fc080","00001fffc03c07ff0e1fc380","00007fffc3ff87fe0f3fe780","00001fffc3ff87fe0fffef80","00001fffc1ff87fe0fffff80","00003fffc03c07ff0fffff00","00003fffc03fffff07f9ff00","00003fbfdfffffff9ff1ffc0","0000793fdffff7ffbff0ffc0","0000007fdffff7febff0ffc0","0000007fc03c03fe1fe07f80","00c000ffc03c03fc1fe07f80","03f001ffe03c03fc1fe07f80","00f807ffe77fe7fc7fe07f80","00fc0fffeffffffdffe07fe0","00fefffffffffffc3fe07ff0","007ffffffffffffc1ff07fc0","001ffffffffffffc0ff07f80","01fffffffffffffe0ff07f00","07fffffffffffffe03f8fe00","0fffffffffffffff03f8fe00","0fffffdfffffffff87fdff00","0ff7ff1ffbffffff8dffff00","0fcffe1ff3ffffffc07fe000","081f9e1fe339ffffc07fe000","001f9f3fe230ffffc07fe000","001f9f1fc221ffffe07fe000","001f1f1f8003fffff03fe000","001f1e0f8007fffff01fc000","001e0e0d803ffffff81f0000","000e0c0400fffffffc3e0000","000e180403fffffffe7e0000","000600080ffffffffffc0020","000000001ffffffffffc3fe0","000000003fffffffffffffc0","00000000fffffffff87fff80","00000003fffffffff80fff80","0000000ffffffffff807ffc0","0000000ffffffffff803ffe0","003f801ffffffffff801ffe0","03ffe07ffffffffff8001c30","007ff9fffffffbfff8000600","0003ffffffffc3fffc000200","0007fffffff801ffff3c0000","000fffffffc001fffffe0000","003fffffff0003ffffffe000","003ffffffe0007fffffff000","007ffffffc0007fffffffc80","00fc3ffffc0007ffffffff80","01f03ffffe0007ffffffff80","07c07f1fff0007ffffffff80","0001e63fffc007ffffffffe0","0000063fffe007fffffffff0","0000023fffe07fff7ffffff0","0000003fffc01dfe01fff878","000ff03fffe001fe007fe038","0003f83fffe001fe003fe010","0001f83ffff001f7003ff010","0003f8fffff8c3c0001fff80","000fffffffff83800fffffe0","001fffff8ffe03803fffffe0","001ffffe019801007ffffff0","003fffff01800100fffffff0","007fffffe1000000ffffc7f8","0067fffff0000000e1ff83f8","0000fffff0000000c1ff80fc","0001fffff000000003ff8000","0003fc03f000000003ff8000","0003f801f800000007ef8000","0003f0000c00000007878000","0003c000000000000783c000","000100000000000006006000","000000000000000004000000","000000000000000004000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000"],"shield":["ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","ffffffffffffffffffffffff","7ffffffffffffffffffffffe","3ffffffffffffffffffffffc","1ffffffffffffffffffffff8","0000000000ffff0000000000","00000000003ffc0000000000","00000000000ff00000000000","000000000007e00000000000","000000000003c00000000000","000000000003c00000000000","000000000001800000000000","000000000001800000000000","000000000000000000000000","000000000000000000000000"]};
// kamenný reliéf: štít svetlý kameň, lev vystupuje (tieň vpravo dolu, svetlo vľavo hore); mimo štítu priehľadné
function namCsArmsCanvas(){
  if(namCsArmsCanvas.cv) return namCsArmsCanvas.cv;
  const A=NAM_CS_ARMS, mk=(rows,col)=>{ const c=document.createElement('canvas'); c.width=A.w; c.height=A.h; const g=c.getContext('2d'), im=g.createImageData(A.w,A.h);
    rows.forEach((r,y)=>{ for(let x=0;x<A.w;x++){ if(parseInt(r[x>>2],16)>>(3-(x&3))&1){ const k=(y*A.w+x)*4; im.data[k]=col[0]; im.data[k+1]=col[1]; im.data[k+2]=col[2]; im.data[k+3]=255; } } });
    g.putImageData(im,0,0); return c; };
  const W=384, H=456, cv=texCanvas(W,H,g=>{ g.imageSmoothingEnabled=true;
    g.drawImage(mk(A.shield,[214,204,182]),0,0,W,H);
    g.globalCompositeOperation='source-atop'; namNoise(g,W,H,18,.07);
    g.drawImage(mk(A.shield,[120,108,88]),0,0,W,H);
    g.drawImage(mk(A.shield,[178,164,138]),6,6,W-12,H-12);                                        // zapustené pole, obruba svetlá
    g.drawImage(mk(A.lion,[88,76,60]),6,7,W,H);                                                   // tieň leva
    g.drawImage(mk(A.lion,[250,246,236]),-2,-2,W,H);                                              // svetlo
    g.drawImage(mk(A.lion,[232,224,205]),0,0,W,H);
    g.globalCompositeOperation='source-over'; });
  return namCsArmsCanvas.cv=cv;
}
const NAM_POSTA_FRONT=[[48.2210103,18.6071598],[48.2209039,18.6070485]], NAM_POSTA_DOOR=[48.22093617640639,18.60719766680074];
function namBuildPosta(){
  const b=NAM.b.posta; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, y0=g0-.6, wallC='#cfc9bd';
  // vstup podľa bodu od používateľa (NAM_POSTA_DOOR) na JV stene: úsečka OSM bodov 2 → 5 (zrezaný roh, body 3 a 4 ležia do 0,4 m
  // od nej); rizalit v premietnutí bodu vstupu, medzi ním a rohom pri bode 2 plná stena
  const A0=project(...NAM_POSTA_FRONT[0]), A1=project(...NAM_POSTA_FRONT[1]), DR=project(...NAM_POSTA_DOOR), FL=Math.hypot(A1.x-A0.x,A1.z-A0.z);
  let fnx=(A1.z-A0.z)/FL, fnz=-(A1.x-A0.x)/FL; if(fnx*(A0.x-b.cx)+fnz*(A0.z-b.cz)<0){ fnx=-fnx; fnz=-fnz; }
  const F={ a:A0, c:A1, L:FL, nx:fnx, nz:fnz }; F.t=Math.max(0,Math.min(1,((DR.x-A0.x)*(A1.x-A0.x)+(DR.z-A0.z)*(A1.z-A0.z))/(FL*FL)));
  const ux=(F.c.x-F.a.x)/F.L, uz=(F.c.z-F.a.z)/F.L, rot=Math.atan2(F.nx,F.nz), rw=5, t=Math.max(rw/2+1,Math.min(F.L-rw/2-1,F.t*F.L)), P=(tt,o)=>({ x:F.a.x+ux*tt+F.nx*o, z:F.a.z+uz*tt+F.nz*o });
  NAM.postaF={ a:F.a, c:F.c, nx:F.nx, nz:F.nz, t, L:F.L };
  const gref=groundH(P(t,1).x,P(t,1).z), yE=gref+11.4; b.namE=yE; b.yG=gref+4;
  const bay=(g,W,H,sx,sy,hy)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,50,.05);
    for(let i=0;i<W*H/1200;i++){ g.fillStyle='rgba(80,75,68,.07)'; g.fillRect(Math.random()*W,Math.random()*H,Math.random()*30,Math.random()*60); }   // mapy a stekance
    const ww=1.25*sx, x=(W-ww)/2;
    for(const y of [1.6,5.1,8.5]){ const h=1.9; g.fillStyle='rgba(70,64,56,.35)'; g.fillRect(x-.12*sx,hy(y+h)-.12*sy,ww+.24*sx,(h+.24)*sy);
      g.fillStyle='#dcd7cc'; g.fillRect(x-.08*sx,hy(y+h)-.08*sy,ww+.16*sx,(h+.16)*sy); namWin(g,x,hy(y+h),ww,h*sy,'#eeede8'); }
    g.fillStyle='#c4bdb0'; g.fillRect(0,0,W,hy(11.0)); };
  const mat=namBayMat(3.4,y0,yE,gref,40,bay);
  namWalls(pts,y0,yE,3.4,mat); flatRoof(pts,yE,0x8d8b86); b.yT=yE+.6;
  { const am=new THREE.MeshLambertMaterial({ color:0xc4bdb0 }); for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.3) continue;
    namBox((a.x+c.x)/2,yE,(a.z+c.z)/2,L+.3,.6,.4,Math.atan2(c.x-a.x,c.z-a.z)+Math.PI/2,am); } }
  // tehlový sokel po teréne: do výšky podlahy prízemia, aspoň 0,5 m nad zemou (na nižšom konci odkrytý suterén so suterénnymi oknami)
  { const bc=texCanvas(256,256,(g,W,H)=>{ g.fillStyle='#7a3a2c'; g.fillRect(0,0,W,H); const rh=H/20, bw=W/6;
      for(let r=0;r<20;r++) for(let k=-1;k<7;k++){ const v=Math.random()*24-12; g.fillStyle='rgb('+(128+v|0)+','+(62+v*.6|0)+','+(48+v*.5|0)+')'; g.fillRect(k*bw+(r%2)*bw/2+1,r*rh+1,bw-2,rh-2); } });
    const bt=new THREE.CanvasTexture(bc); bt.wrapS=bt.wrapT=THREE.RepeatWrapping;
    const pos=[], uv=[], dk=[], dkuv=[];
    for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.3) continue;
      const nx=(c.z-a.z)/L*.04, nz=-(c.x-a.x)/L*.04, n=Math.max(1,Math.ceil(L/1.5));
      for(let k=0;k<n;k++){ const t0=k/n, t1=(k+1)/n, A={ x:a.x+(c.x-a.x)*t0+nx, z:a.z+(c.z-a.z)*t0+nz }, B={ x:a.x+(c.x-a.x)*t1+nx, z:a.z+(c.z-a.z)*t1+nz };
        const ga=groundH(A.x,A.z), gb=groundH(B.x,B.z), ta=Math.max(ga+.5,gref+.95), tb=Math.max(gb+.5,gref+.95), u0=L*t0/1.5, u1=L*t1/1.5;
        pos.push(B.x,gb-.6,B.z, A.x,ga-.6,A.z, A.x,ta,A.z, B.x,gb-.6,B.z, A.x,ta,A.z, B.x,tb,B.z);
        uv.push(u1,(gb-.6)/1.5, u0,(ga-.6)/1.5, u0,ta/1.5, u1,(gb-.6)/1.5, u0,ta/1.5, u1,tb/1.5);
        // suterénne okienko v každom druhom poli, kde je sokel vyšší ako 1,4 m
        if(k%2===1 && Math.min(ta-ga,tb-gb)>1.4){ const m={ x:(A.x+B.x)/2+nx*.5, z:(A.z+B.z)/2+nz*.5 }, yt=Math.min(ta,tb)-.3, w=.45, ex=(c.x-a.x)/L*w, ez=(c.z-a.z)/L*w;
          dk.push(m.x+ex,yt-.55,m.z+ez, m.x-ex,yt-.55,m.z-ez, m.x-ex,yt,m.z-ez, m.x+ex,yt-.55,m.z+ez, m.x-ex,yt,m.z-ez, m.x+ex,yt,m.z+ez); } } }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:bt, side:THREE.DoubleSide })); m.receiveShadow=true; scene.add(m);
    if(dk.length){ const g2=new THREE.BufferGeometry(); g2.setAttribute('position',new THREE.Float32BufferAttribute(dk,3)); g2.computeVertexNormals(); scene.add(new THREE.Mesh(g2,new THREE.MeshLambertMaterial({ color:0x2c2a28, side:THREE.DoubleSide }))); } }
  const gy=gref, H=yE+1.4-gy;
  // plná stena bez okien medzi rizalitom a bližším nárožím
  { const near0=t<F.L/2, a0= near0? 0 : t+rw/2, a1= near0? t-rw/2 : F.L; if(a1-a0>1){ const c=P((a0+a1)/2,.08); namBox(c.x,y0,c.z,a1-a0,yE+.6-y0,.16,rot,new THREE.MeshLambertMaterial({ color:0xd8d4ca })); } }
  const cv=texCanvas(256,512,(g,W,Hc)=>{ g.fillStyle='#c4ad85'; g.fillRect(0,0,W,Hc); namNoise(g,W,Hc,40,.06); const sx=W/rw, sy=Hc/(H+.5), hy=m=>Hc-(m+.5)*sy;
    for(let i=0;i<40;i++){ g.fillStyle='rgba(90,75,55,.08)'; g.fillRect(Math.random()*W,Math.random()*Hc,Math.random()*20,Math.random()*50); }
    g.strokeStyle='rgba(110,90,60,.4)'; g.lineWidth=2; for(let y=1;y<H;y+=1.2) g.strokeRect(.3*sx,hy(y+1.2),W-.6*sx,1.2*sy);
    g.fillStyle='#6b5a44'; g.fillRect(1*sx,hy(3.3),3*sx,3.3*sy); g.fillStyle='#8a7350'; g.fillRect(1.15*sx,hy(3.15),2.7*sx,3.15*sy);
    g.fillStyle='#2b3a4e'; g.fillRect(2.6*sx,hy(2.8),1.1*sx,2.8*sy); facWinMark(g,2.6*sx,hy(2.8),1.1*sx,2.8*sy,true);
    g.fillStyle='#f2a21b'; g.fillRect(2.65*sx,hy(2.75),1*sx,.4*sy);
    for(const y of [5.1,8.5]){ g.fillStyle='#e8e4dc'; g.fillRect(.55*sx-3,hy(y+2.1)-3,3.9*sx+6,2.1*sy+6); for(let k=0;k<3;k++) namWin(g,(.6+k*1.27)*sx,hy(y+2.1),1.23*sx,2.1*sy,'#f1f0ec'); }
  });
  { const c=P(t,.3), sm=new THREE.MeshLambertMaterial({ color:0xc4ad85 }), m=new THREE.Mesh(new THREE.BoxGeometry(rw,H+.5,.6),[sm,sm,sm,sm,new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv) }),sm]);
    m.position.set(c.x,gy-.5+(H+.5)/2,c.z); m.rotation.y=rot; m.castShadow=true; scene.add(m); }
  // kamenný reliéf československého štátneho znaku navrchu rizalitu (prečnieva nad atiku): tvar štítu a leva z masky NAM_CS_ARMS
  { const rc=namCsArmsCanvas(), c=P(t,.68), sm=new THREE.MeshLambertMaterial({ color:0xd0c4ab });
    const face=new THREE.Mesh(new THREE.PlaneGeometry(1.4,1.66),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(rc), alphaTest:.5, side:THREE.DoubleSide }));
    const back=new THREE.Mesh(new THREE.BoxGeometry(1.36,1.5,.16),sm), q=P(t,.78);
    back.position.set(c.x,yE+1.1,c.z); back.rotation.y=rot; back.castShadow=true; scene.add(back);
    face.position.set(q.x,yE+1.03,q.z); face.rotation.y=rot; scene.add(face); }
  // strieška nad vstupom s tabuľou POŠTA 1 (presahuje rizalit na strane od nárožia), schody
  const sd= t<F.L/2? 1 : -1;
  { const c=P(t+sd*1.2,1.6); namBox(c.x,gy+3.55,c.z,7,.22,2.6,rot,new THREE.MeshLambertMaterial({ color:0xd8d8d6 }));
    namSign(P(t+sd*1.8,2.92),F.nx,F.nz,gy+3.8,4.4,1,(g,W,H)=>{ g.fillStyle='#f3f3f1'; g.fillRect(0,0,W,H); g.fillStyle='#f2a21b'; g.fillRect(W*.17,0,W*.57,H);
      g.fillStyle='#e9a21c'; g.fillRect(W*.03,H*.18,W*.11,H*.5); g.fillStyle='#3a2a1a'; g.font='bold '+Math.round(H*.2)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('POŠTA',W*.085,H*.82);
      g.font='bold '+Math.round(H*.5)+'px Arial, sans-serif'; g.fillText('POŠTA 1',W*.455,H*.53);
      g.strokeStyle='#5b4b9a'; g.lineWidth=H*.07; g.beginPath(); g.arc(W*.8,H*.42,H*.17,0,Math.PI*2); g.stroke(); g.fillStyle='#5b4b9a'; g.font=Math.round(H*.16)+'px Arial, sans-serif'; g.fillText('Poštová banka',W*.87,H*.8,W*.24); },true);
    const sm=new THREE.MeshLambertMaterial({ color:0xa9a49a }); for(let k=0;k<4;k++){ const p=P(t,.6+(3-k)*.32); namBox(p.x,gy-.6+k*.16,p.z,3.2,.76,.32*(4-k)+.2,rot,sm); } }
}

// ============ Jozefčekov dom (oproti hotelu Astrum) – podľa fotky od používateľa a „Levice-2012-03-05-square 3“ (Commons) ============
// krémová budova (prízemie + 3 podlažia), v prízemí výklady s hnedými rámami a modrými pásmi, okná s parapetmi, zelená valbová
// strecha; na nároží zrezaný arkier s okrúhlym oknom v štíte a strmou zelenou ihlanovou strieškou s fiálou, pri vchode ČSOB
const NAM_JOZ={ corner:[48.2203052,18.6060587], eA:[[48.2203077,18.6060441],[48.2204006,18.6059686]], eB:[[48.2205265,18.6064364],[48.2203026,18.606074]] };
function namBuildJozef(){
  const b=NAM.b.jozef; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.jozef, wallC='#ece3cb', roofC=0x5c8a6c;
  const bay=(g,W,H,sx,sy,hy,k)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,70);
    g.fillStyle='#d9ceb3'; g.fillRect(0,hy(.5),W,H-hy(.5));
    g.fillStyle='#dcd2b8'; for(const s2 of [0,W-.35*sx]) g.fillRect(s2,hy(S.gf),.35*sx,hy(0)-hy(S.gf));
    g.fillStyle='#7a4a2c'; g.fillRect(.4*sx,hy(3.6),W-.8*sx,3.1*sy); glassRect(g,.55*sx,hy(3.4),W-1.1*sx,2.8*sy,'#7a4a2c',2);
    g.fillStyle='#2a6fd0'; g.fillRect(.4*sx,hy(3.9),W-.8*sx,.45*sy);
    namCornice(g,W,hy(S.gf),.3*sy,'#f4eedd'); namCornice(g,W,hy(S.eave)-.55*sy,.55*sy,'#f4eedd');
    const ww=1.15*sx, x=(W-ww)/2;
    for(const y of [5.6,8.6,11.5]){ namWin(g,x,hy(y+1.8),ww,1.8*sy,'#f6f3ea'); g.fillStyle='#f4eedd'; g.fillRect(x-.15*sx,hy(y)-1,ww+.3*sx,.13*sy); }
    if(k===2){ g.fillStyle='rgba(60,60,60,.25)'; g.fillRect(x-.1*sx,hy(8.6)-1,ww+.2*sx,.06*sy); } };
  const mat=namBayMat(3,y0,yE,g1,40,bay);
  namWalls(pts,y0,yE,3,mat);
  const yR=namRoof(pts,yE,S.rh,48,roofC,.45); b.yT=yR;
  // nárožie k Hviezdoslavovej (OSM bod 7) medzi JZ stenou (body 8–9) a priečelím k námestiu (body 5–6); smer = súčet ich normál
  const J=NAM_JOZ, on=(e)=>{ const A2=project(...e[0]), B2=project(...e[1]), L=Math.hypot(B2.x-A2.x,B2.z-A2.z); let x=(B2.z-A2.z)/L, z=-(B2.x-A2.x)/L; if(x*(A2.x-b.cx)+z*(A2.z-b.cz)<0){ x=-x; z=-z; } return { x, z }; };
  const n1=on(J.eA), n2=on(J.eB), p=project(...J.corner); let fx=n1.x+n2.x, fz=n1.z+n2.z; const fl=Math.hypot(fx,fz); fx/=fl; fz/=fl; const rot=Math.atan2(fx,fz), W=3.8;
  const q={ x:p.x-fx*1.1, z:p.z-fz*1.1 }, gy=groundH(q.x,q.z), yB=g1+S.gf;
  // arkier (od 1. podlažia) – kváder natočený k nárožiu s oknami, štít s okrúhlym oknom, strmá ihlanová strieška
  const cv=texCanvas(256,512,(g,Wc,Hc)=>{ facPlaster(g,Wc,Hc,wallC); namNoise(g,Wc,Hc,60); const sx=Wc/W, h=yE+3-yB, sy=Hc/h, hy=m=>Hc-(m-yB+g1)*sy;
    for(const y of [5.6,8.6,11.5]) namWin(g,(W/2-.75)*sx,hy(y+1.9),1.5*sx,1.9*sy,'#f6f3ea');
    g.fillStyle='#f4eedd'; g.beginPath(); g.arc(Wc/2,hy(S.eave+1.6),.45*sx,0,Math.PI*2); g.fill(); g.fillStyle='#3b4652'; g.beginPath(); g.arc(Wc/2,hy(S.eave+1.6),.32*sx,0,Math.PI*2); g.fill(); });
  const oh=yE+3-yB, om=new THREE.MeshLambertMaterial({ color:0xece3cb });
  { const m=new THREE.Mesh(new THREE.BoxGeometry(W,oh,2.6),[om,om,om,om,new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv) }),om]); m.position.set(q.x+fx*.5,yB+oh/2,q.z+fz*.5); m.rotation.y=rot; m.castShadow=true; scene.add(m);
    const sl=new THREE.Mesh(new THREE.BoxGeometry(W+.3,.45,2.9),new THREE.MeshLambertMaterial({ color:0xf4eedd })); sl.position.set(q.x+fx*.55,yB-.2,q.z+fz*.55); sl.rotation.y=rot; scene.add(sl);
    const cg=new THREE.ConeGeometry(Math.SQRT1_2,1,4,1); cg.rotateY(Math.PI/4); const cn=new THREE.Mesh(cg,new THREE.MeshLambertMaterial({ color:roofC })); cn.scale.set(W+.5,5.5,3.1); cn.position.set(q.x+fx*.5,yE+3+2.75,q.z+fz*.5); cn.rotation.y=rot; cn.castShadow=true; scene.add(cn);
    const sp=new THREE.Mesh(new THREE.CylinderGeometry(.03,.06,1.6,5),new THREE.MeshLambertMaterial({ color:0x2b2b2b })); sp.position.set(q.x+fx*.5,yE+3+5.5+.8,q.z+fz*.5); scene.add(sp);
    b.yT=Math.max(b.yT,yE+10); }
  // ČSOB nad vchodom v nároží (zrezaný roh prízemia)
  namSign({ x:p.x+fx*.05, z:p.z+fz*.05 },fx,fz,gy+3.45,1.6,.7,(g,Wc,Hc)=>{ g.fillStyle='#e6e0d0'; g.fillRect(0,0,Wc,Hc); g.fillStyle='#1d3d72'; g.font='bold '+Math.round(Hc*.55)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('ČSOB',Wc/2,Hc*.6); });
}

// ============ dom VÚEZ (P. O. Hviezdoslava 35, za Jozefčekovým domom) – podľa fotky od používateľa ============
// južný blok: svetloružová omietka, prízemie s piliermi obloženými sivým kameňom a výkladmi, 2 podlažia s bielymi oknami,
// tmavosivá mansarda s vysokými vikiermi, logo VÚEZ; severné krídlo (za šírkou NAM_VUEZ_LAT) nižšie s plochou strechou
const NAM_VUEZ_LAT=48.22077;
function namBuildVuez(){
  const b=NAM.b.vuez; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.vuez, wallC='#efdcdb';
  const zc=project(NAM_VUEZ_LAT,18.606).z, south=namClip(pts,p=>p.z-zc), north=namClip(pts,p=>zc-p.z);
  const bay=(g,W,H,sx,sy,hy,k)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,70);
    g.fillStyle='#a8a39b'; g.fillRect(0,hy(S.gf),.55*sx,H-hy(S.gf)); for(let y=.6;y<S.gf;y+=.6){ g.fillStyle='rgba(60,55,50,.25)'; g.fillRect(0,hy(y),.55*sx,1); }
    const gr=g.createLinearGradient(0,hy(3.4),0,hy(.3)); gr.addColorStop(0,'#24302b'); gr.addColorStop(1,'#4d5c55'); g.fillStyle=gr; g.fillRect(.6*sx,hy(3.4),W-.6*sx,3.1*sy); facWinMark(g,.6*sx,hy(3.4),W-.6*sx,3.1*sy,true);
    g.fillStyle=k%2? '#2f8a4a' : '#6f6a64'; g.fillRect(.6*sx,hy(3.9),W-.6*sx,.45*sy);
    g.fillStyle='#e6d2d1'; g.fillRect(0,hy(S.gf+.05),W,.25*sy);
    const ww=1.3*sx; for(const y of [5.2,8.4]) for(const x of [.55,1.95]) if(!(k===3 && x>1)) namWin(g,x*sx,hy(y+1.75),ww,1.75*sy,'#ffffff'); };
  const mat=namBayMat(3.2,y0,yE,g1,40,bay);
  // južný blok s mansardou
  if(south){ namWalls(south,y0,yE,3.2,mat);
    const ins=insetPolygon(south,1.4), mansC=0x4a4d50;
    if(ins){ slopedRim(insetPolygon(south,-.3)||south,ins,yE-.1,yE+S.rh,mansC); flatRoof(ins,yE+S.rh,0x5a5d60);
      // vikiere: tmavé lichobežníkové okná vo svahu mansardy
      const dm=new THREE.MeshLambertMaterial({ color:0x3f4245 }), gm=new THREE.MeshLambertMaterial({ color:0x1d2124 });
      for(const e of namEdges(south,b.cx,b.cz)){ if(e.L<5) continue; const ux=(e.c.x-e.a.x)/e.L, uz=(e.c.z-e.a.z)/e.L, r=Math.atan2(e.nx,e.nz);
        for(let t=1.8;t<e.L-1.2;t+=3.2){ const x=e.a.x+ux*t-e.nx*.55, z=e.a.z+uz*t-e.nz*.55; namBox(x,yE+.5,z,1.3,1.7,1,r,dm);
          const w=new THREE.Mesh(new THREE.PlaneGeometry(1,1.3),gm); w.position.set(x+e.nx*.51,yE+1.4,z+e.nz*.51); w.rotation.y=r; scene.add(w); } } }
    else flatRoof(south,yE,0x4a4d50);
    b.yT=yE+S.rh;
    // logo VÚEZ na najdlhšej stene k ulici
    const F=namEdges(south,b.cx,b.cz).filter(e=>{ const n=nearestRoad((e.a.x+e.c.x)/2+e.nx*8,(e.a.z+e.c.z)/2+e.nz*8); return n && n.d<12; }).sort((p,q)=>q.L-p.L)[0];
    if(F){ const ux=(F.c.x-F.a.x)/F.L, uz=(F.c.z-F.a.z)/F.L, t=Math.min(F.L-1.5,2.2);
      namSign({ x:F.a.x+ux*t+F.nx*.06, z:F.a.z+uz*t+F.nz*.06 },F.nx,F.nz,g1+8.1,1.5,1,(g,W,H)=>{ g.fillStyle=wallC; g.fillRect(0,0,W,H); g.strokeStyle='#222'; g.lineWidth=H*.07; g.beginPath(); g.roundRect? g.roundRect(W*.08,H*.12,W*.84,H*.76,H*.18) : g.rect(W*.08,H*.12,W*.84,H*.76); g.stroke();
        g.fillStyle='#222'; g.font='bold '+Math.round(H*.5)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('vúez',W/2,H*.55); }); } }
  // severné krídlo: 3 podlažia, plochá strecha s atikou
  if(north){ const yN=g1+10.4; namWalls(north,y0,yN,3.2,namBayMat(3.2,y0,yN,g1,40,(g,W,H,sx,sy,hy)=>{ facPlaster(g,W,H,wallC); namNoise(g,W,H,70);
      for(const y of [1.2,4.6,7.6]) for(const x of [.45,1.85]) namWin(g,x*sx,hy(y+1.75),1.3*sx,1.75*sy,'#ffffff'); }));
    flatRoof(north,yN,0x8f8c88); }
}

// ============ Okresný súd Levice (Kalvínske námestie 7, OSM 58381124) – podľa fotky od používateľa ============
// olivovo-béžová omietka, prízemie + 3 podlažia, biele okná (dve krídla a nadsvetlík) v plochých šambránach, rímsy pod oknami;
// priečelie ku Kalvínskemu námestiu: krajné rizality s jedným stĺpcom okien, stred so 6 stĺpcami a prízemím obloženým
// hrubým svetlým kameňom (okná s mrežami), uprostred kamenný portál cez prízemie a 1. poschodie (dvere, presklenie),
// po stranách vlajky SR a EÚ; nízka valbová strecha s komínom. Výška z LLS (19 m).
const SUD_WALL='#b6ae80', SUD_ROWS=[4.9,8.6,12.3];
function sudStoneTex(g,x,y,w,h,sx,sy){   // hrubý kamenný obklad (travertín) – nepravidelné kvádre
  g.save(); g.beginPath(); g.rect(x,y,w,h); g.clip(); g.fillStyle='#8f8a80'; g.fillRect(x,y,w,h);
  const rh=.42*sy; let r=0;
  for(let yy=y+h;yy>y-rh;yy-=rh,r++){ let xx=x-((r*37)%5)*.15*sx;
    while(xx<x+w){ const bw=(.5+Math.random()*.6)*sx, v=Math.random()*26-13;
      g.fillStyle='rgb('+(214+v|0)+','+(210+v|0)+','+(198+v|0)+')'; g.fillRect(xx+1,yy-rh+1,bw-2,rh-2);
      for(let i=0;i<bw*rh/60;i++){ g.fillStyle=Math.random()<.5? 'rgba(90,80,65,.18)' : 'rgba(255,255,255,.25)'; g.fillRect(xx+Math.random()*bw,yy-rh+Math.random()*rh,2,2); }
      xx+=bw; } }
  g.restore();
}
// okno súdu: plochá šambrána, biely rám, parapet; bars = mreže (prízemie)
function sudWin(g,cx,hy,y,sx,sy,bars){
  const ww=1.2*sx, wh=1.95*sy, x=cx-ww/2, t=hy(y+1.95);
  g.fillStyle='rgba(0,0,0,.16)'; g.fillRect(x-.2*sx,t-.2*sy+2,ww+.4*sx,wh+.4*sy);
  g.fillStyle='#cbc398'; g.fillRect(x-.18*sx,t-.18*sy,ww+.36*sx,wh+.36*sy);
  namWin(g,x,t,ww,wh,'#f4f3ee');
  g.fillStyle='#d6cfa8'; g.fillRect(x-.25*sx,hy(y)-1,ww+.5*sx,.12*sy); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(x-.25*sx,hy(y)+.12*sy-1,ww+.5*sx,2);
  if(bars){ g.fillStyle='#2a2826'; for(let k=1;k<6;k++) g.fillRect(x+k*ww/6-1.5,t,3,wh); g.fillRect(x,t+wh*.5,ww,3); }
}
// spoločné vrstvy steny: omietka, sokel, rímsy pod oknami poschodí
function sudPlaster(g,W,H,sx,sy,hy){
  facPlaster(g,W,H,SUD_WALL); namNoise(g,W,H,60);
  for(let i=0;i<W*H/2500;i++){ g.fillStyle='rgba(90,85,55,.06)'; g.fillRect(Math.random()*W,Math.random()*H,Math.random()*40,Math.random()*80); }   // stekance
  g.fillStyle='#8d887c'; g.fillRect(0,hy(.6),W,H-hy(.6));
  for(const y of SUD_ROWS){ g.fillStyle='#c9c093'; g.fillRect(0,hy(y-.05),W,.16*sy); g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(0,hy(y-.05)+.16*sy,W,2); }
  namCornice(g,W,hy(NAM_SPEC.sud.eave)-.4*sy,.4*sy,'#c9c093');
}
function namBuildSud(){
  const b=NAM.b.sud; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, yE=b.namE, y0=g0-.6, S=NAM_SPEC.sud;
  // priečelie = najdlhšia stena otočená ku ceste Kalvínske námestie; s ňou rovnobežné steny v jej línii (rizality) tiež
  const KR=WORLD.roads.filter(r=>r.name==='Kalvínske námestie'), rd=(x,z)=>{ let d=1e9; for(const r of KR) for(let i=1;i<r.pts.length;i++){ const a=r.pts[i-1], c=r.pts[i]; d=Math.min(d,segClosest(x,z,a.x,a.z,c.x,c.z).d); } return d; };
  const E=namEdges(pts,b.cx,b.cz);
  const M=E.filter(e=>e.L>12).map(e=>({ e, d:rd((e.a.x+e.c.x)/2+e.nx*6,(e.a.z+e.c.z)/2+e.nz*6)-rd((e.a.x+e.c.x)/2,(e.a.z+e.c.z)/2) })).sort((p,q)=>p.d-q.d)[0];
  const F=M && M.d<0? M.e : null; NAM.sudF=F;
  const front= F? E.filter(e=>e.L>3 && e.nx*F.nx+e.nz*F.nz>.97 && Math.abs((e.a.x-F.a.x)*F.nx+(e.a.z-F.a.z)*F.nz)<1.2) : [];
  const gy= F? groundH((F.a.x+F.c.x)/2+F.nx*2,(F.a.z+F.c.z)/2+F.nz*2) : g1;
  // ostatné steny: opakované pole s oknami vo všetkých podlažiach
  const bay=(g,W,H,sx,sy,hy)=>{ sudPlaster(g,W,H,sx,sy,hy); sudWin(g,W/2,hy,1.1,sx,sy,true); for(const y of SUD_ROWS) sudWin(g,W/2,hy,y,sx,sy); };
  const mat=namBayMat(3.1,y0,yE,gy,40,bay);
  namWalls(pts,y0,yE,3.1,mat,new Set(front.map(e=>e.i)));
  // priečelie: stred so 6 stĺpcami a kamenným prízemím, rizality s 1 stĺpcom
  for(const e of front){ const mid=e===F;
    facadeWall(e.a,e.c,y0,yE,40,(g,W,H,sx,R,sy,L)=>{ const hy=m=>R(gy+m); sudPlaster(g,W,H,sx,sy,hy);
      const n= mid? 6 : Math.max(1,Math.round(L/6));
      if(mid) sudStoneTex(g,0,hy(3.7),W,H-hy(3.7),sx,sy);
      for(let k=0;k<n;k++){ const cx=(k+.5)*L/n*sx, inPortal= mid && (k===2 || k===3);
        if(!inPortal){ sudWin(g,cx,hy,1.1,sx,sy,true); sudWin(g,cx,hy,SUD_ROWS[0],sx,sy); }
        for(const y of SUD_ROWS.slice(1)) sudWin(g,cx,hy,y,sx,sy); }
      if(!mid){ g.fillStyle='rgba(70,66,50,.55)'; g.fillRect(.12*sx,0,.16*sx,H); } });   // odkvapová rúra pri rohu rizalitu
  }
  const yR=namRoof(pts,yE,S.rh,24,0x6f6559,.5); b.yT=Math.max(yR,g0+(b.lid? b.lid.h : 0));
  if(!F) return;
  const ux=(F.c.x-F.a.x)/F.L, uz=(F.c.z-F.a.z)/F.L, rot=Math.atan2(F.nx,F.nz), P=(t,o)=>({ x:F.a.x+ux*t+F.nx*o, z:F.a.z+uz*t+F.nz*o });
  // komín na streche nad ľavým rizalitom (pri pohľade zvonka – bližšie k bodu c)
  { const p=P(F.L+3.5,-3.5); namBox(p.x,yE,p.z,.8,2.9,.6,rot,new THREE.MeshLambertMaterial({ color:0x9a4a36 })); }
  // kamenný portál uprostred: rám cez prízemie a 1. poschodie, dvere s nápisom, presklenie nad nimi, schodík
  const pw=4.4, ph=SUD_ROWS[0]+2.35, cv=texCanvas(256,512,(g,W,H)=>{ const sx=W/pw, sy=H/(ph+.6), hy=m=>H-(m+.6)*sy;
    sudStoneTex(g,0,0,W,H,sx,sy);
    g.fillStyle='rgba(60,55,45,.45)'; g.fillRect(.62*sx,hy(ph-.5),W-1.24*sx,(ph-.5)*sy+2);
    g.fillStyle='#2b2f31'; g.fillRect(.75*sx,hy(ph-.62),W-1.5*sx,(ph-.62-3.4)*sy);
    for(let k=1;k<4;k++){ g.fillStyle='#4a4f50'; g.fillRect(.75*sx+k*(W-1.5*sx)/4-2,hy(ph-.62),4,(ph-.62-3.4)*sy); }
    facWinMark(g,.75*sx,hy(ph-.62),W-1.5*sx,(ph-.62-3.4)*sy,true);
    g.fillStyle='#3b3a36'; g.fillRect(.75*sx,hy(3.4),W-1.5*sx,.5*sy);
    g.fillStyle='#e8e4d8'; g.font='bold '+Math.round(.2*sy)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('OKRESNÝ SÚD',W/2,hy(3.15));
    g.fillStyle='#2d3236'; g.fillRect(1.15*sx,hy(2.95),W-2.3*sx,2.95*sy); glassRect(g,1.25*sx,hy(2.85),W-2.5*sx,2.85*sy,'#3c3a35',2); });
  { const sm=new THREE.MeshLambertMaterial({ color:0xd6d2c6 }), c=P(F.L/2,.22);
    const m=new THREE.Mesh(new THREE.BoxGeometry(pw,ph+.6,.44),[sm,sm,sm,sm,new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv) }),sm]);
    m.position.set(c.x,gy-.6+(ph+.6)/2,c.z); m.rotation.y=rot; m.castShadow=true; scene.add(m);
    const cap=P(F.L/2,.3); namBox(cap.x,gy+ph,cap.z,pw+.2,.22,.6,rot,sm);
    const st=P(F.L/2,.75); namBox(st.x,gy-.5,st.z,pw-.4,.62,.7,rot,new THREE.MeshLambertMaterial({ color:0xa9a59c })); }
  // vlajky SR (vľavo pri pohľade zvonka) a EÚ zo strán portálu
  namFlag(P(F.L/2+pw/2+.35,.1),gy+SUD_ROWS[0]+.4,rot,'sk'); namFlag(P(F.L/2-pw/2-.35,.1),gy+SUD_ROWS[0]+.4,rot,'eu');
}

// ============ Schoellerov mlyn (Mlynská 1, 1879–1882; silo 1926–1927, dnes hotel SILO) – podľa fotiek od používateľa a ortofota ============
// hlavná budova: pozdĺž Mlynskej sedlová časť (4 podlažia + podkrovie, štíty s okrúhlym oknom, hnedé okná v bielych šambránach),
// v prízemí k ulici obchody s bordovou markízou, na JV konci štvorcová vežička s červenými strechami; za ňou plochá prístavba,
// na nej starý vodojem (valcový driek s oranžovými pásmi, ochodza, nohy v drevenom latovom plášti, nádrž s kužeľovou strechou).
// Silo: biele valcové teleso s krátkymi hnedočervenými pásmi, presklené vyložené posledné podlažie, zvislý nápis SILO k ulici;
// pred ním nižšia biela budova s červenou valbovou strechou. Hĺbka sedlovej časti a polohy veží z ortofota ZBGIS.
const MLYN_DEPTH=13.6, MLYN_WATER=[48.2175498,18.6036626], MLYN_TOWER=[48.2176055,18.6037166];
const MLYN_WALL='#efdc98', MLYN_ROWS=[[4.2,1.6],[7.3,1.6],[10.4,1.6],[13.0,1.35]];
function mlynWin(g,cx,hy,y,h,sx,sy){
  const ww=1.15*sx, x=cx-ww/2, t=hy(y+h);
  g.fillStyle='#fbf8ee'; g.fillRect(x-.22*sx,t-.22*sy,ww+.44*sx,(h+.44)*sy);
  g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(x-.22*sx,hy(y-.22),ww+.44*sx,3);
  namWin(g,x,t,ww,h*sy,'#6e3f24');
}
function mlynPlaster(g,W,H,sx,sy,hy,eave){
  facPlaster(g,W,H,MLYN_WALL); namNoise(g,W,H,70);
  g.fillStyle='#d9c486'; g.fillRect(0,hy(.7),W,H-hy(.7));
  if(eave) namCornice(g,W,hy(eave)-.35*sy,.35*sy,'#f6ecc4');
}
// bielo-hnedé pole sila: biela omietka, krátke hnedočervené pásy medzi oknami v každom podlaží, úzke tmavé okná
function siloBayMat(y0,yE,gy){
  return namBayMat(2.6,y0,yE,gy,40,(g,W,H,sx,sy,hy,k)=>{ facPlaster(g,W,H,'#f4f1ea'); namNoise(g,W,H,90,.03);
    for(let y=2.9;y<yE-gy;y+=3.1){ g.fillStyle='#b2563f'; g.fillRect(0,hy(y),W*.62,.16*sy); }
    for(let y=1;y<yE-gy-2;y+=3.1) if((k+Math.round(y))%3!==1){ const x=W*.72, w=.62*sx, h=1.35*sy;
      g.fillStyle='#e3ded3'; g.fillRect(x-.1*sx,hy(y+1.45)-.1*sy,w+.2*sx,h+.2*sy); g.fillStyle='#283442'; g.fillRect(x,hy(y+1.45),w,h); facWinMark(g,x,hy(y+1.45),w,h); } });
}
function namBuildMlyn(){
  const b=NAM.b.mlyn; if(!b) return;
  const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, y0=g0-.6, S=NAM_SPEC.mlyn;
  // os = najdlhšia stena (k Mlynskej), dnu kolmo D m – sedlová časť; zvyšok obrysu plochá prístavba
  const E=namEdges(pts,b.cx,b.cz).sort((p,q)=>q.L-p.L)[0], A=E.a, ux=(E.c.x-E.a.x)/E.L, uz=(E.c.z-E.a.z)/E.L, nx=-E.nx, nz=-E.nz, L=E.L, D=MLYN_DEPTH;
  const Q=(u,d)=>({ x:A.x+ux*u+nx*d, z:A.z+uz*u+nz*d }), rot=Math.atan2(E.nx,E.nz);
  const gy=groundH(Q(L/2,-3).x,Q(L/2,-3).z), yE=g1+S.eave, yR=Math.max(yE+4,g0+(b.lid? b.lid.h : yE+7.5-g0));
  NAM.mlyn={ Q, L, D, ux, uz, nx, nz };
  const rect=namCcw([Q(0,0),Q(L,0),Q(L,D),Q(0,D)]);
  // prístavba (za sedlovou časťou): 3 podlažia, plochá strecha
  const annex=namClip(pts,p=>(p.x-A.x)*nx+(p.z-A.z)*nz-D), yA=g1+9.6;
  if(annex){ namWalls(annex,y0,yA,3.3,namBayMat(3.3,y0,yA,g1,40,(g,W,H,sx,sy,hy)=>{ mlynPlaster(g,W,H,sx,sy,hy,yA-g1); for(const y of [1.2,4.4,7.2]) mlynWin(g,W/2,hy,y,1.5,sx,sy); }));
    flatRoof(annex,yA,0xb9b6ae); }
  // sedlová časť: steny, k ulici obchody v prízemí
  const front=namEdges(rect,b.cx,b.cz).find(e=>e.nx*E.nx+e.nz*E.nz>.99);
  const bay=(g,W,H,sx,sy,hy)=>{ mlynPlaster(g,W,H,sx,sy,hy,S.eave); mlynWin(g,W/2,hy,1.1,1.6,sx,sy); for(const [y,h] of MLYN_ROWS) mlynWin(g,W/2,hy,y,h,sx,sy); };
  namWalls(rect,y0,yE,3.4,namBayMat(3.4,y0,yE,g1,40,bay),front? new Set([front.i]) : null);
  if(front) facadeWall(front.a,front.c,y0,yE,36,(g,W,H,sx,R,sy,LL)=>{ const hy=m=>R(g1+m); mlynPlaster(g,W,H,sx,sy,hy,S.eave);
    const n=Math.round(LL/3.4), bw=LL/n;
    for(let k=0;k<n;k++){ const cx=(k+.5)*bw*sx; for(const [y,h] of MLYN_ROWS) mlynWin(g,cx,hy,y,h,sx,sy);
      g.fillStyle='#3a3431'; g.fillRect(cx-1.3*sx,hy(3),2.6*sx,2.6*sy); glassRect(g,cx-1.2*sx,hy(2.9),2.4*sx,2.5*sy,'#4a3a30',2); }
    g.fillStyle='#d9c486'; g.fillRect(0,hy(3.2),W,.15*sy); });
  // bordová markíza nad obchodmi
  { const c=Q(L/2,-.8); namBox(c.x,g1+3.1,c.z,L-2,.35,1.6,rot,new THREE.MeshLambertMaterial({ color:0x6a2621 })); }
  // štíty s okrúhlym oknom (na oboch koncoch), strecha
  const gcv=texCanvas(512,256,(g,W,H)=>{ facPlaster(g,W,H,MLYN_WALL); namNoise(g,W,H,70); const sx=W/D, sy=H/(yR-yE), cx=W/2, cy=H-(yR-yE)*.42*sy;
    g.fillStyle='#fbf8ee'; g.beginPath(); g.arc(cx,cy,.95*sx,0,Math.PI*2); g.fill(); g.fillStyle='#46525c'; g.beginPath(); g.arc(cx,cy,.68*sx,0,Math.PI*2); g.fill();
    g.strokeStyle='#6e3f24'; g.lineWidth=3; g.beginPath(); g.arc(cx,cy,.68*sx,0,Math.PI*2); g.stroke(); });
  const gmat=new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(gcv), side:THREE.DoubleSide });
  for(const u of [0,L]){ const a=Q(u,0), c=Q(u,D), m=Q(u,D/2), geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([a.x,yE,a.z, c.x,yE,c.z, m.x,yR,m.z],3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, .5,1],2)); geo.computeVertexNormals();
    const gm=new THREE.Mesh(geo,gmat); gm.castShadow=true; scene.add(gm); }
  { const o=.6, pos=[], P3=(u,d,y)=>{ const p=Q(u,d); pos.push(p.x,y,p.z); }, ey=yE-o*(yR-yE)/(D/2);
    for(const [d0,d1] of [[-o,D/2],[D+o,D/2]]){ P3(-o,d0,ey); P3(L+o,d0,ey); P3(L+o,d1,yR); P3(-o,d0,ey); P3(L+o,d1,yR); P3(-o,d1,yR); }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
    const rm=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:0x8f4630, side:THREE.DoubleSide })); rm.castShadow=true; rm.receiveShadow=true; scene.add(rm); }
  // štvorcová vežička na JV konci: spodná časť v streche, červená sukňa, horná presvetlená časť, ihlanová strieška
  { const t=project(...MLYN_TOWER), ym=new THREE.MeshLambertMaterial({ color:0xefdc98 }), rm=new THREE.MeshLambertMaterial({ color:0xa63a2a });
    namBox(t.x,yE,t.z,6.2,yR+1.2-yE,6.2,rot,ym);
    const pyr=(w,h,y)=>{ const cg=new THREE.ConeGeometry(w*Math.SQRT1_2,h,4,1); cg.rotateY(Math.PI/4); const m=new THREE.Mesh(cg,rm); m.position.set(t.x,y+h/2,t.z); m.rotation.y=rot; m.castShadow=true; scene.add(m); };
    pyr(7.4,2.6,yR+.9);
    const tc=texCanvas(128,128,(g,W,H)=>{ facPlaster(g,W,H,MLYN_WALL); for(const x of [.22,.6]){ g.fillStyle='#fbf8ee'; g.fillRect(W*x-4,H*.28-4,W*.2+8,H*.42+8); g.fillStyle='#3c4650'; g.fillRect(W*x,H*.28,W*.2,H*.42); facWinMark(g,W*x,H*.28,W*.2,H*.42); } });
    const tm=new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(tc) }), top=new THREE.Mesh(new THREE.BoxGeometry(4,4.2,4),tm);
    top.position.set(t.x,yR+2+2.1,t.z); top.rotation.y=rot; top.castShadow=true; scene.add(top);
    pyr(4.8,2.6,yR+6.2); b.yT=yR+8.8; }
  // vodojem na prístavbe
  { const w=project(...MLYN_WATER), base=annex? yA : g1, cream=0xefe3c4;
    const band=(r,h,col,wins)=>{ const cv=texCanvas(512,256,(g,W,H)=>{ facPlaster(g,W,H,'#efe3c4'); namNoise(g,W,H,80,.05); g.fillStyle=col;
        for(let y=H*.12;y<H;y+=H/Math.max(1,Math.round(h/3))) for(let x=0;x<W;x+=W/8) g.fillRect(x+W*.02,y,W/12,H*.025);
        if(wins) for(let x=0;x<W;x+=W/wins){ g.fillStyle='#2f3740'; g.fillRect(x+W/wins*.4,H*.45,W*.025,H*.16); facWinMark(g,x+W/wins*.4,H*.45,W*.025,H*.16); } });
      return new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv) }); };
    const cyl=(r0,r1,y,h,mat,open)=>{ const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,h,24,1,!!open),mat); m.position.set(w.x,y+h/2,w.z); m.castShadow=true; scene.add(m); return m; };
    const yS=g1+15.6;
    cyl(2.6,2.4,base,yS-base,band(2.5,yS-base,'#d27a3c',4));
    cyl(3.9,3.9,yS,.25,new THREE.MeshLambertMaterial({ color:0xd8d2c2 }));
    { const t=new THREE.Mesh(new THREE.TorusGeometry(3.8,.04,4,32),new THREE.MeshLambertMaterial({ color:0x2c2a28 })); t.rotation.x=Math.PI/2; t.position.set(w.x,yS+1.25,w.z); scene.add(t); }
    // nohy a drevený latový plášť
    for(let k=0;k<4;k++){ const a=k*Math.PI/2+Math.PI/4; namBox(w.x+Math.cos(a)*1.9,yS+.25,w.z+Math.sin(a)*1.9,.5,3.8,.5,0,new THREE.MeshLambertMaterial({ color:0xcfc6b2 })); }
    const sc=texCanvas(256,64,(g,W,H)=>{ g.clearRect(0,0,W,H); g.fillStyle='#7a5636'; for(let x=0;x<W;x+=W/48) g.fillRect(x,0,W/48*.45,H); });
    cyl(3,3,yS+.25,3.8,new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(sc), alphaTest:.5, side:THREE.DoubleSide }),true);
    cyl(3.1,3.4,yS+4,.8,new THREE.MeshLambertMaterial({ color:cream }));
    cyl(3.4,3.4,yS+4.8,3.2,band(3.4,3.2,'#d27a3c',6));
    const cn=new THREE.Mesh(new THREE.ConeGeometry(4,2.6,24),new THREE.MeshLambertMaterial({ color:0x8a5040 })); cn.position.set(w.x,yS+8+1.3,w.z); cn.castShadow=true; scene.add(cn);
    const fi=new THREE.Mesh(new THREE.CylinderGeometry(.12,.3,.9,8),new THREE.MeshLambertMaterial({ color:0x2c2a28 })); fi.position.set(w.x,yS+10.9,w.z); scene.add(fi);
  }
}
function namBuildSilo(){
  const b=NAM.b.silo, M=NAM.mlyn;
  if(b){ const pts=namCcw(b.pts), g0=b.namG0, g1=b.namG1, y0=g0-.6, yW=g0+(b.lid? b.lid.h : 27)-4.2, yG=yW+3;
    namWalls(pts,y0,yW,2.6,siloBayMat(y0,yW,g1));
    // presklené vyložené posledné podlažie
    const out=insetPolygon(pts,-1.5)||pts;
    flatRoof(out,yW,0xe8e4dc);
    namWalls(out,yW,yG,1.3,namBayMat(1.3,yW,yG,yW,60,(g,W,H,sx,sy,hy)=>{ g.fillStyle='#f4f1ea'; g.fillRect(0,0,W,H);
      const gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'#5d7487'); gr.addColorStop(1,'#2a3a48'); g.fillStyle=gr; g.fillRect(0,hy(2.55),W,2.15*sy); facWinMark(g,0,hy(2.55),W,2.15*sy);
      g.fillStyle='#f4f1ea'; g.fillRect(0,hy(2.55),.08*sx,2.15*sy); g.fillStyle='#b2563f'; g.fillRect(0,hy(.35),W,.1*sy); }));
    b.yT=namRoof(out,yG,1.2,18,0x4a4541,.35);
    // zvislý nápis SILO na stene k ulici (rovnaká orientácia ako priečelie mlyna)
    if(M){ const e=namEdges(pts,b.cx,b.cz).filter(e=>e.L>1.5).sort((p,q)=>(q.nx*-M.nx+q.nz*-M.nz)-(p.nx*-M.nx+p.nz*-M.nz))[0];
      if(e){ const cv=texCanvas(128,512,(g,W,H)=>{ g.clearRect(0,0,W,H); g.fillStyle='#c63b26'; g.font='bold '+Math.round(H*.2)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
          'SILO'.split('').forEach((ch,i)=>g.fillText(ch,W/2,H*(.13+i*.25))); });
        const m=new THREE.Mesh(new THREE.PlaneGeometry(1.8,7.6),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv), transparent:true, alphaTest:.3, side:THREE.DoubleSide }));
        m.position.set((e.a.x+e.c.x)/2+e.nx*.12,g1+17.5,(e.a.z+e.c.z)/2+e.nz*.12); m.rotation.y=Math.atan2(e.nx,e.nz); scene.add(m); } } }
  const c=NAM.b.silo2;
  if(c){ const pts=namCcw(c.pts), y0=c.namG0-.6, yE=c.namE;
    namWalls(pts,y0,yE,2.6,siloBayMat(y0,yE,c.namG1)); c.yT=namRoof(pts,yE,NAM_SPEC.silo2.rh,38,0xa84a35,.5); }
}

function buildNamestie(){
  namBuildMsu(); namBuildEagle(); namBuildLev(); namBuildKlein();
  namBuildAstrum(); namBuildBellis(); namBuildKalvin();
  namBuildKanarik();
  namBuildDituria();
  buildPedestrianZone();
  namBuildVajce();                 // až po dlažbe – podstavec ju prečnieva
  namBuildPosta(); namBuildJozef(); namBuildVuez();
  namBuildSud(); namBuildMlyn(); namBuildSilo();
  console.log('Námestie hrdinov: mestský úrad, Golden Eagle, hotel Lev, Kleinov dom, Kalvínsky dvor, Jozefčekov dom, VÚEZ, okresný súd, Schoellerov mlyn, Astrum Laus, Bellis, Ditúria, Nitrazdroj (Kanárik), pošta –', Object.keys(NAM.b).length, 'budov');
}
