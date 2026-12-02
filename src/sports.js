'use strict';
// Levice 3D – športový areál a školy:
//  - futbalový štadión FK Slovan Levice (OSM leisure=stadium): ihrisko s pruhmi kosenia a čiarami, bránky, atletická dráha
//    s čiarami dráh (OSM leisure=track – vonkajší a vnútorný okraj), krytá tribúna na západe (OSM building=grandstand,
//    strecha tmavočervená podľa ortofota), otvorené tribúny na východe (OSM leisure=bleachers) – fotky sa nenašli, podľa ortofota
//  - zimný štadión (OSM 86134336, LLS 16 m, plochá strecha): hala zo sivého plechu ako haly SES (ses.js, b.factory='sport')
//  - Gymnázium Andreja Vrábla (Mierová 5, OSM 58380540) podľa fotky z Commons „GAVLV.jpg“: funkcionalistická budova, okrová
//    omietka, prízemie + 3 podlažia, okná po troch, tmavá rímsa pod strechou, vstup so strieškou na dvoch stĺpoch k parku
//  - bývalý učiteľský ústav (dnes SOŠ pedagogická, OSM 98439948) podľa fotiek „Levice-Léva-iskola.JPG“ a pohľadnice 1914:
//    krémová fasáda, valbová strecha z pálenej krytiny, rad štítov na priečelí, nárožná veža s ihlanom (poloha z ortofota)
const ST_PITCH=[[48.2208563,18.5965358],[48.2199131,18.5966545],[48.2198663,18.5956921],[48.2208045,18.5955637],[48.2208563,18.5965358]];
const ST_TRACKA=[[48.2198663,18.5956921],[48.2198344,18.5957063],[48.2198042,18.5957275],[48.2197765,18.5957552],[48.2197493,18.5957931],[48.2197266,18.5958372],[48.2197092,18.5958864],[48.21969,18.5959742],[48.2196791,18.5960651],[48.2196768,18.5961573],[48.219683,18.5962492],[48.2196946,18.5963234],[48.2197117,18.5963951],[48.2197343,18.5964634],[48.2197619,18.5965273],[48.2197943,18.5965861],[48.2198219,18.5966214],[48.2198546,18.596645],[48.2198835,18.5966544],[48.2199131,18.5966545],[48.2208563,18.5965358],[48.2208849,18.5965274],[48.2209122,18.5965122],[48.2209375,18.5964906],[48.2209633,18.5964585],[48.2209848,18.5964197],[48.221001,18.5963755],[48.2210254,18.5962888],[48.2210412,18.5961976],[48.2210481,18.596104],[48.2210459,18.5960099],[48.2210355,18.5959222],[48.2210172,18.5958374],[48.2209914,18.5957571],[48.2209585,18.5956829],[48.2209383,18.5956494],[48.2209151,18.5956207],[48.2208893,18.5955973],[48.2208622,18.5955801],[48.2208337,18.5955688],[48.2208045,18.5955637],[48.2198663,18.5956921]];
const ST_TRACKB=[[48.2208547,18.5965959],[48.2199177,18.5967159],[48.2198854,18.5967142],[48.2198535,18.5967055],[48.2198228,18.5966899],[48.2197847,18.5966588],[48.2197514,18.5966171],[48.2197242,18.5965664],[48.2196922,18.5964957],[48.2196663,18.5964195],[48.219647,18.596339],[48.2196346,18.5962553],[48.2196292,18.5961699],[48.219631,18.5960841],[48.21964,18.5959994],[48.2196521,18.5959294],[48.2196698,18.5958622],[48.2196928,18.5957987],[48.2197244,18.5957334],[48.2197616,18.5956752],[48.2198037,18.595625],[48.2198499,18.595584],[48.2207827,18.5954738],[48.2208376,18.5954893],[48.2208898,18.5955189],[48.2209379,18.5955615],[48.2209791,18.595614],[48.2210139,18.5956761],[48.2210412,18.595746],[48.2210604,18.5958219],[48.221077,18.5959028],[48.2210868,18.5959862],[48.2210897,18.5960707],[48.2210857,18.5961552],[48.2210751,18.5962362],[48.2210582,18.5963147],[48.2210351,18.5963895],[48.2210062,18.5964597],[48.2209874,18.5964983],[48.2209646,18.5965316],[48.2209384,18.5965587],[48.2209119,18.5965775],[48.2208838,18.59659],[48.2208547,18.5965959]];
const ST_BL1=[[48.22045,18.5967529],[48.2208878,18.5966992],[48.2209571,18.5966664],[48.2210143,18.5966087],[48.2210759,18.5965048],[48.2211143,18.5963921],[48.2211452,18.5962594],[48.2211581,18.5961333],[48.2211554,18.5959797],[48.2211402,18.595851],[48.2211023,18.5956934],[48.2210455,18.5955385],[48.2209723,18.5954017],[48.2208936,18.5953266],[48.220828,18.5953085],[48.2206564,18.5953333],[48.2206644,18.595401],[48.220823,18.5953789],[48.2208766,18.5953984],[48.220945,18.5954654],[48.2209879,18.5955298],[48.2210299,18.5956304],[48.2210728,18.5957678],[48.2211023,18.5958959],[48.2211143,18.5960206],[48.2211067,18.5961715],[48.2210902,18.5963197],[48.2210411,18.5964619],[48.2209843,18.5965631],[48.2209253,18.5966134],[48.220865,18.5966416],[48.2204428,18.5966952],[48.22045,18.5967529]];
const ST_BL2=[[48.2198049,18.59545],[48.2198205,18.5955144],[48.21972,18.5955995],[48.2196561,18.5957504],[48.2196136,18.595971],[48.2196051,18.5962278],[48.2196556,18.59649],[48.2197749,18.5966972],[48.2198701,18.5967542],[48.2199215,18.5967623],[48.2203526,18.5967039],[48.2203553,18.5967582],[48.2198795,18.5968186],[48.2197946,18.5967831],[48.2197445,18.5967308],[48.21969,18.5966496],[48.2196239,18.5965034],[48.2195926,18.5963787],[48.2195707,18.5962339],[48.2195699,18.5960924],[48.2195801,18.5959576],[48.2195998,18.5958362],[48.2196235,18.5957263],[48.2196592,18.5956337],[48.2196999,18.595558],[48.2197517,18.5954896],[48.2198049,18.59545]];
const ST_GRANDSTAND=58397592, ZS_ID=86134336, GAV_ID=58380540, UU_ID=98439948;
function sportsMark(){
  for(const b of WORLD.buildings){
    if(b.id===ZS_ID){ b.custom='ses-hall'; b.factory='sport'; }
    else if(b.id===ST_GRANDSTAND) b.custom='st-grandstand';
    else if(b.id===GAV_ID) b.custom='gav';
    else if(b.id===UU_ID) b.custom='uu';
  }
}
// plocha prehodená cez terén: polygón (s dierou) rozdelený na malé trojuholníky, výška = terén + dy
function stDrape(outer, hole, dy, mat, uvf, depth){
  const tri=THREE.ShapeUtils.triangulateShape(outer.map(p=>new THREE.Vector2(p.x,p.z)), hole? [hole.map(p=>new THREE.Vector2(p.x,p.z))] : []), all=outer.concat(hole||[]), pos=[], uv=[];
  const sub=(a,b,c,d)=>{ if(d===0){ for(const q of [a,b,c]){ pos.push(q.x,groundH(q.x,q.z)+dy,q.z); const u=uvf? uvf(q) : [q.x/4,q.z/4]; uv.push(u[0],u[1]); } return; }
    const m=(p,q)=>({ x:(p.x+q.x)/2, z:(p.z+q.z)/2 }), ab=m(a,b), bc=m(b,c), ca=m(c,a); sub(a,ab,ca,d-1); sub(ab,b,bc,d-1); sub(ca,bc,c,d-1); sub(ab,bc,ca,d-1); };
  for(const t of tri){ let a=all[t[0]], b=all[t[1]], c=all[t[2]]; if(((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))>0){ const x=b; b=c; c=x; } sub(a,b,c,depth??3); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; scene.add(m); return m;
}
// tenká čiara na zemi pozdĺž lomenej čiary (pás šírky w)
function stLine(pts, w, dy, mat, closed){
  const pos=[]; const n=pts.length, L=closed? n : n-1;
  for(let i=0;i<L;i++){ const a=pts[i], b=pts[(i+1)%n], dx=b.x-a.x, dz=b.z-a.z, l=Math.hypot(dx,dz)||1, ox=-dz/l*w/2, oz=dx/l*w/2;
    const P=[[a.x-ox,a.z-oz],[b.x-ox,b.z-oz],[b.x+ox,b.z+oz],[a.x+ox,a.z+oz]].map(([x,z])=>[x,groundH(x,z)+dy,z]);
    pos.push(...P[0],...P[2],...P[1],...P[0],...P[3],...P[2]); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,mat); scene.add(m); return m;
}
const stLL=a=>{ const p=a.map(q=>project(q[0],q[1])); if(p.length>2 && Math.hypot(p[0].x-p[p.length-1].x,p[0].z-p[p.length-1].z)<.1) p.pop(); return polyArea(p)<0? p.reverse() : p; };
function buildStadium(){
  const pitch=stLL(ST_PITCH), tOut=stLL(ST_TRACKB), tIn=stLL(ST_TRACKA);
  const o=footprintOBB(pitch,polyArea(pitch)); if(!o) return;
  const off=k=>({ polygonOffset:true, polygonOffsetFactor:-k, polygonOffsetUnits:-k });
  // atletická dráha (tmavá škvara/tartan podľa ortofota) a čiary dráh – posun vnútorného okraja von po 1,22 m
  stDrape(tOut,tIn,.06,new THREE.MeshLambertMaterial({ color:0x5f5853, ...off(2) }),null,3);
  const lineM=new THREE.MeshLambertMaterial({ color:0xeeeeea, ...off(4) });
  let cx=0, cz=0; for(const p of tIn){ cx+=p.x; cz+=p.z; } cx/=tIn.length; cz/=tIn.length;
  for(let k=0;k<=4;k++){ const d=k*1.22+.2;
    const ring=tIn.map((p,i)=>{ const a=tIn[(i+tIn.length-1)%tIn.length], b=tIn[(i+1)%tIn.length], tx=b.x-a.x, tz=b.z-a.z, l=Math.hypot(tx,tz)||1; let nx=tz/l, nz=-tx/l;
      if(nx*(p.x-cx)+nz*(p.z-cz)<0){ nx=-nx; nz=-nz; } return { x:p.x+nx*d, z:p.z+nz*d }; });
    stLine(ring,.07,.08,lineM,true); }
  // ihrisko: pruhy kosenia a čiary nakreslené na plátne (10 px/m) podľa obdĺžnika ihriska
  const Lm=2*o.a, Wm=2*o.b, S=8, cv=texCanvas(Math.round(Lm*S),Math.round(Wm*S),(g,w,h)=>{
    for(let i=0;i<Lm/5.5;i++){ g.fillStyle=i%2? '#4f8a3c' : '#5a9a45'; g.fillRect(i*5.5*S,0,5.5*S+1,h); }
    g.strokeStyle='#f2f2ec'; g.lineWidth=.12*S; const m=1.2*S, X=x=>m+x*S, Y=y=>m+y*S, iw=Lm-2.4, ih=Wm-2.4;
    g.strokeRect(m,m,iw*S,ih*S); g.beginPath(); g.moveTo(X(iw/2),Y(0)); g.lineTo(X(iw/2),Y(ih)); g.stroke();
    g.beginPath(); g.arc(X(iw/2),Y(ih/2),9.15*S,0,7); g.stroke(); g.fillStyle='#f2f2ec'; g.beginPath(); g.arc(X(iw/2),Y(ih/2),.25*S,0,7); g.fill();
    for(const s of [0,1]){ const x0=s? iw-16.5 : 0, x1=s? iw-5.5 : 0;
      g.strokeRect(X(x0),Y(ih/2-20.16),16.5*S,40.32*S); g.strokeRect(X(s? iw-5.5 : 0),Y(ih/2-9.16),5.5*S,18.32*S);
      const px=s? iw-11 : 11; g.beginPath(); g.arc(X(px),Y(ih/2),.25*S,0,7); g.fill();
      g.beginPath(); g.arc(X(px),Y(ih/2),9.15*S, s? Math.PI-.93 : -.93, s? Math.PI+.93 : .93); g.stroke(); } });
  const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const corner=(u,v)=>({ x:o.cx+o.ux*u-o.uz*v, z:o.cz+o.uz*u+o.ux*v });
  const rect=[corner(-o.a,-o.b),corner(o.a,-o.b),corner(o.a,o.b),corner(-o.a,o.b)];
  stDrape(polyArea(rect)<0? rect.reverse() : rect,null,.09,new THREE.MeshLambertMaterial({ map:tex, ...off(3) }),q=>{ const u=(q.x-o.cx)*o.ux+(q.z-o.cz)*o.uz, v=-(q.x-o.cx)*o.uz+(q.z-o.cz)*o.ux; return [(u+o.a)/Lm, 1-(v+o.b)/Wm]; },4);
  // bránky (7,32 × 2,44 m) so sieťou
  const postM=new THREE.MeshLambertMaterial({ color:0xf4f4f0 }), netM=new THREE.MeshLambertMaterial({ color:0xffffff, transparent:true, opacity:.35, side:THREE.DoubleSide, depthWrite:false });
  for(const s of [-1,1]){ const u=s*(o.a-1.2), g=groundH(corner(u,0).x,corner(u,0).z), G=new THREE.Group(); const c=corner(u,0); G.position.set(c.x,g,c.z); G.rotation.y=Math.atan2(o.ux*s,o.uz*s); scene.add(G);
    for(const x of [-3.66,3.66]){ const p=new THREE.Mesh(new THREE.BoxGeometry(.12,2.44,.12),postM); p.position.set(x,1.22,0); G.add(p); }
    const bar=new THREE.Mesh(new THREE.BoxGeometry(7.44,.12,.12),postM); bar.position.set(0,2.44,0); G.add(bar);
    const back=new THREE.Mesh(new THREE.PlaneGeometry(7.32,2.44),netM); back.position.set(0,1.22,1.6); G.add(back);
    const top=new THREE.Mesh(new THREE.PlaneGeometry(7.32,1.6),netM); top.rotation.x=Math.PI/2; top.position.set(0,2.44,.8); G.add(top); }
  // otvorené tribúny na východe: betónové stupne stúpajúce od ihriska
  const concM=new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(texCanvas(16,64,(g,w,h)=>{ g.fillStyle='#bdb9b0'; g.fillRect(0,0,w,h); g.fillStyle='#8d8a83'; g.fillRect(0,0,w,6); })), side:THREE.DoubleSide });
  concM.map.wrapS=concM.map.wrapT=THREE.RepeatWrapping;
  for(const B of [ST_BL1,ST_BL2]){ const P=stLL(B); let dMin=1e9, dMax=-1e9; const D=p=>Math.hypot(p.x-o.cx,p.z-o.cz);
    for(const p of P){ dMin=Math.min(dMin,D(p)); dMax=Math.max(dMax,D(p)); } const H=2.6, hy=p=>groundH(p.x,p.z)+.1+H*(D(p)-dMin)/Math.max(1,dMax-dMin);
    const tri=THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(p.x,p.z)),[]), pos=[], uv=[];
    for(const t of tri){ let a=P[t[0]], b=P[t[1]], c=P[t[2]]; if(((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))>0){ const x=b; b=c; c=x; }
      for(const q of [a,b,c]){ pos.push(q.x,hy(q),q.z); uv.push(q.x/8,(D(q)-dMin)/.8); } }
    for(let i=0;i<P.length;i++){ const a=P[i], b=P[(i+1)%P.length], ga=groundH(a.x,a.z), gb=groundH(b.x,b.z);   // bočné steny
      pos.push(a.x,ga-.2,a.z, b.x,gb-.2,b.z, b.x,hy(b),b.z, a.x,ga-.2,a.z, b.x,hy(b),b.z, a.x,hy(a),a.z); uv.push(0,0,1,0,1,1,0,0,1,1,0,1); }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,concM); m.castShadow=true; m.receiveShadow=true; scene.add(m); }
  // krytá tribúna na západe (OSM grandstand, LLS 10,6 m): stupne sedadiel od ihriska dozadu, zadná stena, bočné steny, strecha na stĺpoch
  const gb=WORLD.buildings.find(b=>b.id===ST_GRANDSTAND);
  if(gb){ const go=footprintOBB(gb.pts,gb.area); let ux=go.ux, uz=go.uz, vx=-uz, vz=ux;
    if(vx*(o.cx-go.cx)+vz*(o.cz-go.cz)<0){ vx=-vx; vz=-vz; }   // v → k ihrisku
    const along=go.a>=go.b? go.a : go.b, depth=go.a>=go.b? go.b : go.a; if(go.a<go.b){ ux=-vz; uz=vx; }
    const W=(u,v)=>({ x:go.cx+ux*u+vx*v, z:go.cz+uz*u+vz*v }); let g0=1e9; for(const p of gb.pts) g0=Math.min(g0,groundH(p.x,p.z));
    const H=10.6, M=new THREE.MeshLambertMaterial({ color:0xc9c5bc }), seatM=new THREE.MeshLambertMaterial({ color:0x9d9a93 }), roofM=new THREE.MeshLambertMaterial({ color:0x7b2f2a }), colM=new THREE.MeshLambertMaterial({ color:0x6b6e70 });
    const box=(u,v,y,lu,lv,ly,m)=>{ const c=W(u,v), b=new THREE.Mesh(new THREE.BoxGeometry(lu,ly,lv),m); b.position.set(c.x,y,c.z); b.rotation.y=Math.atan2(ux,uz)-Math.PI/2; b.castShadow=true; b.receiveShadow=true; scene.add(b); };
    const steps=9, d0=depth-1.5;
    for(let k=0;k<steps;k++){ const v=depth-1.2-k*(d0/steps)-d0/steps/2, top=g0+.6+k*.62; box(0,v-depth/2+.4,(g0+top)/2,2*along,d0/steps,top-g0,k%2? seatM : M); }
    box(0,-depth/2+.25,g0+H/2,2*along,.5,H,M);                                                  // zadná stena
    for(const s of [-1,1]) box(s*(along-.2),0,g0+H*.4,.4,depth,H*.8,M);                         // bočné steny
    const rc=W(0,.6), roof=new THREE.Mesh(new THREE.BoxGeometry(2*along+1,.35,depth+2),roofM); roof.position.set(rc.x,g0+H,rc.z); roof.rotation.set(0,Math.atan2(ux,uz)-Math.PI/2,0);
    roof.rotateX(-.06); roof.castShadow=true; scene.add(roof);
    for(let u=-along+3;u<=along-3;u+=7.5) box(u,depth/2+.3,g0+(H-.3)/2,.3,.3,H-.3,colM);
    gb.yT=g0+H; }
}
// --- Gymnázium Andreja Vrábla (fotka GAVLV.jpg) ---
function buildGymnazium(){
  const b=WORLD.buildings.find(q=>q.id===GAV_ID); if(!b) return;
  const pts=polyArea(b.pts)<0? b.pts.slice().reverse() : b.pts; let g0=1e9, g1=-1e9; for(const p of pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); }
  const H=b.lid? b.lid.h : 17.2, top=g1+H; b.yT=top;
  // hlavné priečelie: najdlhšia stena, ktorej vonkajšia strana je bližšie k ceste (k parku a kruhovému objazdu)
  let main=null;
  for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<20) continue;
    const nx=(c.z-a.z)/L, nz=-(c.x-a.x)/L, mx=(a.x+c.x)/2, mz=(a.z+c.z)/2;
    const rd=(x,z)=>{ const n=nearestRoad(x,z); return n? n.d : 1e9; };
    if(rd(mx+nx*10,mz+nz*10)<rd(mx-nx*10,mz-nz*10) && (!main || L>main.L)) main={ i, a, c, L, nx, nz }; }
  const FL=[1.0,4.9,8.7,12.5];   // spodky okien prízemia a 3 podlaží (prízemie 4,2 m, podlažie 3,8 m)
  for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<.4) continue;
    const isMain=main && main.i===i;
    facadeWall(a,c,g0-.6,top,10,(g,W,Hc,sx,R,sy,Lw)=>{ const hy=m=>R(g1+m);
      g.fillStyle='#d9c28e'; g.fillRect(0,0,W,Hc);
      for(let k=0;k<Lw*2;k++){ g.fillStyle='rgba(120,95,50,'+(Math.random()*.05)+')'; g.fillRect(Math.random()*W,Math.random()*Hc,Math.random()*3*sx,Math.random()*2*sy); }
      g.fillStyle='#bfae88'; g.fillRect(0,hy(.9),W,R(g0-.6)-hy(.9));                                   // sokel
      g.fillStyle='#6f6350'; g.fillRect(0,0,W,(H-15.9)*sy);                                              // tmavá rímsa a atika
      g.fillStyle='#e6d6ae'; g.fillRect(0,(H-15.9)*sy,W,.25*sy);
      // okná: na dlhých stenách skupiny po troch (oddelené širším pilierom), na krátkych jednotlivo
      const xs=[]; if(Lw>=14){ const per=5.4, n=Math.floor((Lw-2)/per), x0=(Lw-n*per)/2; for(let k=0;k<n;k++) for(let j=0;j<3;j++) xs.push([x0+k*per+.55+j*1.45,1.25]); }
      else for(let x=1.5;x+1.2<Lw-1;x+=3) xs.push([x,1.2]);
      for(const fl of FL) for(const [x,w] of xs){ if(isMain && fl===FL[0] && Math.abs(x+w/2-Lw/2)<3.2) continue;
        glassRect(g,x*sx,hy(fl+(fl===FL[0]? 2.2 : 2.3)),w*sx,(fl===FL[0]? 2.2 : 2.3)*sy,'#f3f2ee',2);
        g.fillStyle='#ece3c8'; g.fillRect(x*sx-2,hy(fl)-2,w*sx+4,.12*sy); }
      if(isMain){ const uc=Lw/2; g.fillStyle='#2b2a27'; g.fillRect((uc-1.6)*sx,hy(3),3.2*sx,3*sy); glassRect(g,(uc-1.4)*sx,hy(2.8),2.8*sx,2.6*sy,'#d8d2c2',2); }   // vstup
    }); }
  flatRoof(pts,top,0x8f8c86);
  // vstup: plochá strieška na dvoch hranatých stĺpoch, schody
  if(main){ const mx=(main.a.x+main.c.x)/2, mz=(main.a.z+main.c.z)/2, ux=(main.c.x-main.a.x)/main.L, uz=(main.c.z-main.a.z)/main.L, G=new THREE.Group();
    G.position.set(mx,g1,mz); G.rotation.y=Math.atan2(main.nx,main.nz); scene.add(G);   // lokálne +z = von, x pozdĺž steny
    const M=new THREE.MeshLambertMaterial({ color:0xd9cba5 });
    for(const s of [-1,1]){ const c=new THREE.Mesh(new THREE.BoxGeometry(.55,3.6,.55),M); c.position.set(s*1.9,1.8,2.8); c.castShadow=true; G.add(c); }
    const roof=new THREE.Mesh(new THREE.BoxGeometry(5.2,.45,3.4),M); roof.position.set(0,3.8,1.6); roof.castShadow=true; G.add(roof);
    for(let k=0;k<3;k++){ const st=new THREE.Mesh(new THREE.BoxGeometry(5-k*.3,.16,1.2-k*.35),new THREE.MeshLambertMaterial({ color:0xb8b2a5 })); st.position.set(0,.08+k*.16-.4,3.3-k*.17); G.add(st); } }
}
// --- bývalý učiteľský ústav (SOŠ pedagogická): krémová fasáda, valbová strecha, štíty na priečelí, nárožná veža ---
function buildUcitelskyUstav(){
  const b=WORLD.buildings.find(q=>q.id===UU_ID); if(!b) return;
  const pts=polyArea(b.pts)<0? b.pts.slice().reverse() : b.pts; let g0=1e9, g1=-1e9; for(const p of pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); }
  const E=14.2, top=g1+E, RH=5.5, tile=0xc0603d, wallC='#e4d4a8'; b.yT=top+RH;
  const gableEdges=[];
  for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<.4) continue;
    const nx=(c.z-a.z)/Le, nz=-(c.x-a.x)/Le; if(Le>15 && -nx*.7+nz*.7>.55) gableEdges.push({ a, c, Le, nx, nz });   // priečelie na JZ (k ulici)
    facadeWall(a,c,g0-.6,top,10,(g,W,Hc,sx,R,sy,Lw)=>{ const hy=m=>R(g1+m);
      g.fillStyle=wallC; g.fillRect(0,0,W,Hc);
      g.fillStyle='#c9b48a'; g.fillRect(0,hy(1.2),W,R(g0-.6)-hy(1.2));                                  // sokel
      for(const y of [4.4,8,11.6]){ g.fillStyle='rgba(150,125,80,.35)'; g.fillRect(0,hy(y),W,.18*sy); }   // kordónové rímsy
      g.fillStyle='#cdb88c'; g.fillRect(0,0,W,.5*sy);
      for(const fl of [1.4,5,8.6,12.0]) for(let x=1.4;x+1.1<Lw-1;x+=3.1){ const h=fl<2? 2 : 2.2;
        glassRect(g,x*sx,hy(fl+h),1.1*sx,h*sy,'#f0ece0',1); } }); }
  // valbová strecha: šikmý lem od odkvapu k posunutému pôdorysu + vrch
  const inner=insetPolygon(pts,Math.min(6.5,RH/Math.tan(42*Math.PI/180)));
  if(inner){ slopedRim(pts,inner,top,top+RH,tile); flatRoof(inner,top+RH,tile); } else flatRoof(pts,top,tile);
  // štíty na priečelí: trojuholníkové steny vystupujúce nad odkvap s okienkom (fotky – rad štítov)
  const wM=new THREE.MeshLambertMaterial({ color:0xe4d4a8, side:THREE.DoubleSide }), wd=new THREE.MeshBasicMaterial({ color:0x2a2c2e, side:THREE.DoubleSide });
  for(const E2 of gableEdges){ const ux=(E2.c.x-E2.a.x)/E2.Le, uz=(E2.c.z-E2.a.z)/E2.Le;
    for(let s=5;s<E2.Le-4;s+=9){ const x=E2.a.x+ux*s+E2.nx*.05, z=E2.a.z+uz*s+E2.nz*.05, sh=new THREE.Shape(); sh.moveTo(-3,0); sh.lineTo(3,0); sh.lineTo(3,1); sh.lineTo(0,4.6); sh.lineTo(-3,1); sh.lineTo(-3,0);
      const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),wM); m.position.set(x,top,z); m.rotation.y=Math.atan2(E2.nx,E2.nz); m.castShadow=true; scene.add(m);
      const r=new THREE.Mesh(new THREE.BoxGeometry(6.6,.25,4),new THREE.MeshLambertMaterial({ color:tile })); r.position.set(x-E2.nx*1.9,top+2.3,z-E2.nz*1.9); r.rotation.y=Math.atan2(ux,uz); r.castShadow=true; scene.add(r);   // strieška za štítom
      const w=new THREE.Mesh(new THREE.PlaneGeometry(1,1.4),wd); w.position.set(x+E2.nx*.03,top+1.4,z+E2.nz*.03); w.rotation.y=Math.atan2(E2.nx,E2.nz); scene.add(w); } }
  // nárožná veža s ihlanovou strechou (ortofoto: juhovýchodný roh)
  let k=0; for(let i=1;i<pts.length;i++) if(pts[i].x+pts[i].z>pts[k].x+pts[k].z) k=i;
  const c=pts[k], cc={ x:c.x+(b.cx-c.x)*.12, z:c.z+(b.cz-c.z)*.12 }, tw=6.5, th=E+6, gy=groundH(cc.x,cc.z);
  const T=new THREE.Mesh(new THREE.BoxGeometry(tw,th-(gy-g1),tw),new THREE.MeshLambertMaterial({ color:0xe2d2a6 })); T.position.set(cc.x,(g1+th+gy)/2,cc.z); T.castShadow=true; scene.add(T);
  for(let s=0;s<4;s++){ const a=s*Math.PI/2, w=new THREE.Mesh(new THREE.PlaneGeometry(1,2),wd); w.position.set(cc.x+Math.sin(a)*(tw/2+.03),g1+th-2.6,cc.z+Math.cos(a)*(tw/2+.03)); w.rotation.y=a; scene.add(w); }
  const sp=new THREE.Mesh(new THREE.ConeGeometry(tw*.74,9,4),new THREE.MeshLambertMaterial({ color:0xa9553d })); sp.position.set(cc.x,g1+th+4.5,cc.z); sp.rotation.y=Math.PI/4; sp.castShadow=true; scene.add(sp);
  b.yT=g1+th+9;
}
function buildSports(){ buildStadium(); buildGymnazium(); buildUcitelskyUstav(); console.log('Šport a školy: štadión FK Slovan, zimný štadión, gymnázium A. Vrábla, bývalý učiteľský ústav'); }
