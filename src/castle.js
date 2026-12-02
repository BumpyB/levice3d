'use strict';
// Levice 3D – Levický hrad, fontána, popisky
// opustené budovy pri hrade (bývalý Dom pionierov) – v OSM building=ruins + abandoned=yes, v skutočnosti budovy bez okien
const CASTLE_ABANDONED=[58381003, 58397133, 58397461];
// Levický hrad podľa fotiek z Wikimedia Commons (kategória „Levice Castle“: séria 2026-05-03, „Hrad Levice (Léva vára)“,
// letecké „Levacivertanlegi“, rotunda „Hrad Levice – čajovňa“), výšky z LLS a DMR:
//  - horný hrad stojí na tmavom skalnom brale (v DMR ~16 m nad nádvorím) s vytesanými pivnicami; múry z lomového kameňa
//    so zubatou korunou a prázdnymi oknami, na brale dve hranaté veže (vyššia s cimburím)
//  - pod bralom na západe vysoký kamenný palác (LLS 14 m) s dvoma oblúkovými otvormi
//  - rotunda: biela omietnutá okrúhla budova na kamennej podeste, kužeľová strecha z pálenej krytiny, komín (LLS 13,7 m)
//  - hradby po obvode areálu, brána; renesančný Dobóovský kaštieľ a kapitánsky dom kreslí bldEmit()
// poloha veží odhadnutá z leteckých fotiek (herné metre), palác = časti LLS
const CASTLE_TOWERS=[{ x:98, z:-622, a:3.9, b:3.7, h:15, ang:.79, cren:true }, { x:107, z:-631, a:2.8, b:2.6, h:16.5, ang:.79, cren:false }];
const CASTLE_PALACE=[[68,-594.9],[74.7,-594.3],[74.9,-596.3],[72.4,-596.5],[73.3,-607.8],[80.2,-607.2],[80.4,-612.4],[84.1,-612.2],[84.4,-615.7],[76.4,-616.3],[76,-610],[71.5,-610.4],[68.7,-607.1]];
function castleRubbleTex(){   // lomové murivo: nepravidelné kamene sivé až hnedasté, tmavé škáry
  const t=new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ g.fillStyle='#6f6a62'; g.fillRect(0,0,w,h);
    let y=0; while(y<h){ const rh=10+Math.random()*14; let x=-Math.random()*20;
      while(x<w){ const rw=14+Math.random()*30, v=90+Math.random()*60|0, r=v+(Math.random()*18|0), gg=v+(Math.random()*10|0)-4, bb=v-(Math.random()*14|0);
        g.fillStyle=`rgb(${r},${gg},${bb})`; g.beginPath(); g.ellipse(x+rw/2,y+rh/2,rw/2-1.5,rh/2-1.5,(Math.random()-.5)*.3,0,7); g.fill();
        g.fillStyle='rgba(255,255,255,.08)'; g.beginPath(); g.ellipse(x+rw/2-2,y+rh/2-2,rw/3,rh/4,0,0,7); g.fill(); x+=rw; }
      y+=rh*.85; }
    for(let i=0;i<600;i++){ g.fillStyle='rgba(40,35,30,'+(Math.random()*.15)+')'; g.fillRect(Math.random()*w,Math.random()*h,2,2); } }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
function castleRockTex(){   // tufové bralo: tmavá hnedosivá skala s puklinami a lišajníkom
  const t=new THREE.CanvasTexture(texCanvas(256,256,(g,w,h)=>{ g.fillStyle='#5e5750'; g.fillRect(0,0,w,h);
    for(let i=0;i<260;i++){ const x=Math.random()*w, y=Math.random()*h, r=6+Math.random()*26, v=70+Math.random()*50|0;
      g.fillStyle=`rgba(${v+12},${v+4},${v-4},.5)`; g.beginPath(); g.ellipse(x,y,r,r*.6,Math.random()*3,0,7); g.fill(); }
    g.strokeStyle='rgba(25,20,18,.55)'; g.lineWidth=1.5; for(let i=0;i<40;i++){ let x=Math.random()*w, y=Math.random()*h; g.beginPath(); g.moveTo(x,y);
      for(let k=0;k<5;k++){ x+=(Math.random()-.5)*30; y+=Math.random()*18; g.lineTo(x,y); } g.stroke(); }
    for(let i=0;i<120;i++){ g.fillStyle='rgba(150,150,110,.25)'; g.beginPath(); g.arc(Math.random()*w,Math.random()*h,1+Math.random()*4,0,7); g.fill(); } }));
  t.wrapS=t.wrapT=THREE.RepeatWrapping; return t;
}
function buildCastle(){
  const c=WORLD.castle; if(!c || !c.pts) return;
  const rub=castleRubbleTex();
  const stone=new THREE.MeshLambertMaterial({ map:rub, color:0xd8d3ca, side:THREE.DoubleSide });
  const tile=new THREE.MeshLambertMaterial({ map:BLD_TEX[10], color:0xa9553d });
  const dark=new THREE.MeshBasicMaterial({ color:0x15130f, side:THREE.DoubleSide });
  const G={ pos:[], nrm:[], uv:[] }, R={ pos:[], nrm:[], uv:[] }, D={ pos:[], nrm:[], uv:[] };
  const quad=(B,p0,p1,p2,p3)=>{   // štvoruholník; normála z poradia vrcholov, textúra 2,5 × 2,5 m
    const e1=[p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]], e2=[p3[0]-p0[0],p3[1]-p0[1],p3[2]-p0[2]];
    let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(v=>v/l);
    const L=Math.hypot(...e1)/2.5, u0=(p0[0]+p0[2])*.37%1, v0=p0[1]/2.5, v1=p3[1]/2.5;
    for(const [p,uv] of [[p0,[u0,v0]],[p1,[u0+L,p1[1]/2.5]],[p2,[u0+L,p2[1]/2.5]],[p0,[u0,v0]],[p2,[u0+L,p2[1]/2.5]],[p3,[u0,v1]]]){ B.pos.push(...p); B.nrm.push(...n); B.uv.push(...uv); } };
  // hranol pozdĺž smeru (dx,dz): polovičná dĺžka a, polovičná hrúbka t, od y0 po y1 (bočné steny + vrch)
  const box=(B,cx,cz,dx,dz,a,t,y0,y1)=>{
    const nx=-dz, nz=dx, P=(u,v,y)=>[cx+dx*u+nx*v, y, cz+dz*u+nz*v];
    const cc=[[-a,-t],[a,-t],[a,t],[-a,t]];
    for(let i=0;i<4;i++){ const [u0,v0]=cc[i], [u1,v1]=cc[(i+1)%4]; quad(B,P(u1,v1,y0),P(u0,v0,y0),P(u0,v0,y1),P(u1,v1,y1)); }
    quad(B,P(-a,-t,y1),P(-a,t,y1),P(a,t,y1),P(a,-t,y1));
  };
  // tmavý otvor (okno / dvere) na stene: obdĺžnik s polkruhovým vrchom, posunutý o kúsok von
  const hole=(x,z,nx,nz,y0,w,h,arch)=>{ const sh=new THREE.Shape(); sh.moveTo(-w/2,0); sh.lineTo(w/2,0); sh.lineTo(w/2,h-(arch? w/2 : 0));
    if(arch) sh.absarc(0,h-w/2,w/2,0,Math.PI,false); else sh.lineTo(-w/2,h); sh.lineTo(-w/2,0);
    const m=new THREE.Mesh(new THREE.ShapeGeometry(sh,8),dark); m.position.set(x+nx*.04,y0,z+nz*.04); m.rotation.y=Math.atan2(nx,nz); scene.add(m); };
  const rnd=(s)=>{ const x=Math.sin(s*127.1+311.7)*43758.5453; return x-Math.floor(x); };
  let top=-1e9;
  // --- skalné bralo pod horným hradom: terén (DMR) vyšší ako nádvorie potiahnutý skalou, vytesané pivnice na južnom úpätí ---
  { const rock=new THREE.MeshLambertMaterial({ map:castleRockTex(), polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 });
    const gYard=groundH(100,-575), X0=58, X1=150, Z0=-662, Z1=-588, st=2, nx=Math.round((X1-X0)/st), nz=Math.round((Z1-Z0)/st);
    const pos=[], uv=[], idx=[], hv=[];
    for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++){ const x=X0+i*st, z=Z0+j*st, y=groundH(x,z); hv.push(y); pos.push(x,y+.12,z); uv.push(x/7,z/7+y/7); }
    for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){ const a=j*(nx+1)+i, b=a+1, cc=a+nx+1, d=cc+1;
      if(Math.min(hv[a],hv[b],hv[cc],hv[d])<gYard+2.4) continue; idx.push(a,cc,b, b,cc,d); }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,rock); m.receiveShadow=true; scene.add(m);
    // pivnice: na úpätí zo strany nádvoria (juh) – kde terén prechádza z nádvoria do brala
    for(const x of [92,104,116,125]){ let z=-588; while(z>-650 && groundH(x,z)<gYard+3) z-=.5;
      const y=groundH(x,z+1.5); hole(x,z+1.2,0,1,y-.3,1.5,2.3,true); } }
  // --- zrúcaniny horného hradu: obvodové múry z lomového kameňa so zubatou korunou a prázdnymi oknami ---
  for(const b of WORLD.buildings){
    if(!b.ruin) continue;
    const pts=b.pts, ccw=polyArea(pts)>0, seed=hashStr(String(b.id))%1000;
    let s=0;
    for(let i=0;i<pts.length;i++){
      const p=pts[i], q=pts[(i+1)%pts.length], L=Math.hypot(q.x-p.x,q.z-p.z); if(L<.3) continue;
      const dx=(q.x-p.x)/L, dz=(q.z-p.z)/L, inx=ccw? -dz : dz, inz=ccw? dx : -dx;    // smer dovnútra pôdorysu
      const n=Math.max(1,Math.round(L/1.8));
      for(let k=0;k<n;k++){
        const m=(k+.5)/n, x=p.x+(q.x-p.x)*m+inx*.6, z=p.z+(q.z-p.z)*m+inz*.6, sl=s+L*m;
        const g=Math.min(groundH(p.x+(q.x-p.x)*k/n,p.z+(q.z-p.z)*k/n), groundH(p.x+(q.x-p.x)*(k+1)/n,p.z+(q.z-p.z)*(k+1)/n));
        const hBase=b.area>500? 5.2 : 4.6;                                         // na brale nižšie múry (bralo samo dvíha hrad, dominujú veže)
        // koruna múru: plynulo zubatá (pomalé vlny + jemný šum), miestami zrútená – nie pravidelné cimburie
        let h=hBase+2.4*Math.sin(sl*.11+seed)+1.2*Math.sin(sl*.29+seed*2)+(rnd(seed+Math.floor(sl/5))-.5)*.8;
        if(Math.sin(sl*.07+seed*3)>.82) h*=.45;                                    // zrútený úsek
        h=Math.max(1.2,Math.min(9,h));
        const y0=g-1.5, y1=g+h, a=L/n/2+.02;
        if(h>5.5 && (k+i)%4===1 && n>1){ box(G,x,z,dx,dz,a,.75,y0,g+2.6); box(G,x,z,dx,dz,a,.75,g+4.6,y1); }   // okenný otvor
        else box(G,x,z,dx,dz,a,.75,y0,y1);
        top=Math.max(top,y1);
      }
      s+=L;
    }
  }
  // --- veže na brale: hranolové, lomový kameň, okná, vyššia s cimburím ---
  for(const T of CASTLE_TOWERS){
    const dx=Math.cos(T.ang), dz=Math.sin(T.ang), nx=-dz, nz=dx; let g=1e9;
    for(const [u,v] of [[-T.a,-T.b],[T.a,-T.b],[T.a,T.b],[-T.a,T.b]]) g=Math.min(g,groundH(T.x+dx*u+nx*v,T.z+dz*u+nz*v));
    const y1=g+T.h; box(G,T.x,T.z,dx,dz,T.a,T.b,g-2,y1);
    if(T.cren){ for(const [u,v,L,W] of [[0,-T.b+.3,T.a,.3],[0,T.b-.3,T.a,.3],[-T.a+.3,0,.3,T.b],[T.a-.3,0,.3,T.b]])        // ochodza a zuby cimburia
      for(let k=-1;k<=1;k++) box(G,T.x+dx*(u+(L>W? k*T.a*.66 : 0))+nx*(v+(W>L? k*T.b*.66 : 0)),T.z+dz*(u+(L>W? k*T.a*.66 : 0))+nz*(v+(W>L? k*T.b*.66 : 0)),dx,dz,L>W? .55 : .3,W>L? .55 : .3,y1,y1+1.2); }
    for(const [sx,sy] of [[0,1],[0,-1],[1,0],[-1,0]]){ const ox=dx*sx*T.a+nx*sy*T.b, oz=dz*sx*T.a+nz*sy*T.b, l=Math.hypot(ox,oz);
      hole(T.x+ox,T.z+oz,ox/l,oz/l,g+T.h*.55,.9,1.7,true); hole(T.x+ox,T.z+oz,ox/l,oz/l,g+T.h*.25,.7,1.2,true); }
    top=Math.max(top,y1+1.2);
  }
  // --- kamenný palác pod bralom (časti LLS 14 m): plochá koruna, dva oblúkové otvory na južnej strane ---
  { const P=CASTLE_PALACE.map(([x,z])=>({ x, z })), ccw=polyArea(P)>0; let g=1e9; for(const p of P) g=Math.min(g,groundH(p.x,p.z));
    const y1=g+14;
    for(let i=0;i<P.length;i++){ const p=P[i], q=P[(i+1)%P.length], L=Math.hypot(q.x-p.x,q.z-p.z); if(L<.1) continue;
      const a=ccw? [p,q] : [q,p]; quad(G,[a[1].x,g-.8,a[1].z],[a[0].x,g-.8,a[0].z],[a[0].x,y1,a[0].z],[a[1].x,y1,a[1].z]); }
    const tri=THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(p.x,p.z)),[]);
    for(const t of tri){ let A=P[t[0]], B=P[t[1]], C=P[t[2]]; if(((B.x-A.x)*(C.z-A.z)-(B.z-A.z)*(C.x-A.x))>0){ const tmp=B; B=C; C=tmp; }
      for(const q of [A,B,C]){ G.pos.push(q.x,y1,q.z); G.nrm.push(0,1,0); G.uv.push(q.x/2.5,q.z/2.5); } }
    for(const x of [69.6,72.2]) hole(x,-594.62+(x-68)*.09,-.09,.996,g,1.3,2.6,true);                     // dva oblúkové otvory (fotka z nádvoria)
    hole(71,-594.62+3*.09,-.09,.996,g+7,.8,1.3,true);
    top=Math.max(top,y1);
  }
  // --- hradby po obvode areálu (výška 4 m nad terénom, rímsa) ---
  for(const w of c.walls){
    const L=Math.hypot(w.bx-w.ax,w.bz-w.az)||1, dx=(w.bx-w.ax)/L, dz=(w.bz-w.az)/L, x=(w.ax+w.bx)/2, z=(w.az+w.bz)/2;
    const g0=Math.min(groundH(w.ax,w.az),groundH(w.bx,w.bz)), g1=Math.max(groundH(w.ax,w.az),groundH(w.bx,w.bz));
    box(G,x,z,dx,dz,L/2+.3,.6,g0-.8,g1+4.2+rnd(x+z)*.5);
  }
  // --- vstupná brána na juhu: vežička s klenutým priechodom a ihlanovou strechou ---
  const gt=c.gate;
  if(gt && !gt.inBuilding){
    const gx=gt.x, gz=gt.z, dx=gt.ex, dz=gt.ez, nx=-dz, nz=dx;
    let g=groundH(gx,gz); for(const [u,v] of [[-4,-3.5],[4,-3.5],[4,3.5],[-4,3.5]]) g=Math.min(g,groundH(gx+dx*u+nx*v,gz+dz*u+nz*v));
    const yb=g-.8, yt=g+9.5;
    for(const s of [-1,1]) box(G,gx+dx*s*3.05,gz+dz*s*3.05,dx,dz,1.15,3.6,yb,yt);   // piliere
    box(G,gx,gz,dx,dz,1.95,3.6,g+5.4,yt);                                             // nad priechodom
    const arch=new THREE.Shape(); arch.moveTo(-1.95,3.3); arch.lineTo(-1.95,5.45); arch.lineTo(1.95,5.45); arch.lineTo(1.95,3.3);
    arch.absarc(0,3.3,1.9,0,Math.PI,false); arch.lineTo(-1.95,3.3);
    const ag=new THREE.ExtrudeGeometry(arch,{ depth:7.2, bevelEnabled:false, curveSegments:14 });
    const am=new THREE.Mesh(ag, stone); am.matrixAutoUpdate=false;
    am.matrix.makeBasis(new THREE.Vector3(dx,0,dz), new THREE.Vector3(0,1,0), new THREE.Vector3(nx,0,nz)).setPosition(gx-nx*3.6, g, gz-nz*3.6);
    am.castShadow=true; scene.add(am);
    const P=(u,v,y)=>[gx+dx*u+nx*v, y, gz+dz*u+nz*v], ap=P(0,0,yt+4.2), o=4.5, ov=4.0;
    const rc=[P(-o,-ov,yt),P(o,-ov,yt),P(o,ov,yt),P(-o,ov,yt)];
    for(let i=0;i<4;i++){ const p=rc[i], q=rc[(i+1)%4], e1=[q[0]-p[0],q[1]-p[1],q[2]-p[2]], e2=[ap[0]-p[0],ap[1]-p[1],ap[2]-p[2]];
      let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n); n=n.map(v=>v/l);
      const tri=n[1]>=0? [p,q,ap] : [q,p,ap]; if(n[1]<0) n=n.map(v=>-v);
      const L=Math.hypot(...e1)/2, uvs=[[0,0],[L,0],[L/2,2.6]]; tri.forEach((pt,k)=>{ R.pos.push(...pt); R.nrm.push(...n); R.uv.push(...uvs[k]); }); }
    top=Math.max(top,yt);
  }
  // --- rotunda (čajovňa): kamenná podesta, biela omietnutá okrúhla budova, kužeľová strecha, komín, okná, dvere ---
  for(const b of WORLD.buildings){
    if(!b.rotunda) continue;
    const r=Math.max(3,Math.sqrt(b.area/Math.PI)); let g=1e9, gT=-1e9;
    for(let k=0;k<12;k++){ const a=k/12*Math.PI*2, y=groundH(b.cx+Math.cos(a)*(r+1.5),b.cz+Math.sin(a)*(r+1.5)); g=Math.min(g,y); gT=Math.max(gT,y); }
    const yb=Math.max(gT,g+2.4), seg=28, wallH=4.2;
    const base=new THREE.Mesh(new THREE.CylinderGeometry(r+1.5,r+1.8,yb-g+1,seg),stone); base.position.set(b.cx,(yb+g-1)/2,b.cz); base.castShadow=true; base.receiveShadow=true; scene.add(base);
    const wall=new THREE.Mesh(new THREE.CylinderGeometry(r,r,wallH,seg),new THREE.MeshLambertMaterial({ color:0xe6e4de })); wall.position.set(b.cx,yb+wallH/2,b.cz); wall.castShadow=true; scene.add(wall);
    const band=new THREE.Mesh(new THREE.CylinderGeometry(r+.06,r+.06,.35,seg,1,true),new THREE.MeshLambertMaterial({ color:0xd9d4ca })); band.position.set(b.cx,yb+.17,b.cz); scene.add(band);
    const cone=new THREE.Mesh(new THREE.ConeGeometry(r+1,3.4,seg,1,true), tile); cone.position.set(b.cx,yb+wallH+1.7,b.cz); cone.castShadow=true; scene.add(cone);
    const ch=new THREE.Mesh(new THREE.BoxGeometry(.6,2.6,.6),new THREE.MeshLambertMaterial({ color:0x9a5a42 })); ch.position.set(b.cx-r*.55,yb+wallH+2.6,b.cz-r*.25); scene.add(ch);
    // okná a dvere (dvere k nádvoriu – na juh), zábradlie po okraji podesty
    for(let k=0;k<6;k++){ const a=Math.PI/2+(k-0)*Math.PI/3, nx=Math.cos(a), nz=Math.sin(a);
      if(k===0) hole(b.cx+nx*r,b.cz+nz*r,nx,nz,yb,1.2,2.4,true); else hole(b.cx+nx*r,b.cz+nz*r,nx,nz,yb+1.4,.9,1.2,false); }
    const rail=new THREE.Mesh(new THREE.TorusGeometry(r+1.3,.04,4,seg*2),new THREE.MeshLambertMaterial({ color:0x2e3134 })); rail.rotation.x=Math.PI/2; rail.position.set(b.cx,yb+1,b.cz); scene.add(rail);
    top=Math.max(top,yb+wallH+4.2);
  }
  for(const [B,mat] of [[G,stone],[R,tile]]){
    if(!B.pos.length) continue;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(B.pos,3)); geo.setAttribute('normal',new THREE.Float32BufferAttribute(B.nrm,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(B.uv,2)); geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,mat); m.castShadow=true; m.receiveShadow=true; scene.add(m);
  }
  buildAbandonedBuildings();
  if(top<-1e8) top=groundH(c.cx,c.cz)+10;
  addLabel(c.name||'Levický hrad', c.cx, top+6, c.cz);
}
// bývalý Dom pionierov pri hrade: opustené budovy – žltookrová omietka so šmuhami (podľa používateľa), prázdne tmavé okenné otvory bez rámov, plochá strecha
function buildAbandonedBuildings(){
  for(const b of WORLD.buildings){ if(b.custom!=='abandoned') continue;
    const pts=polyArea(b.pts)<0? b.pts.slice().reverse() : b.pts; let g0=1e9, g1=-1e9; for(const p of pts){ const g=groundH(p.x,p.z); g0=Math.min(g0,g); g1=Math.max(g1,g); }
    const H=b.lid? Math.max(3.4,b.lid.h) : 3.6, floors=Math.max(1,Math.round((H-.6)/3.1)), top=g1+H; b.yT=top;
    for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length]; if(Math.hypot(c.x-a.x,c.z-a.z)<.5) continue;
      facadeWall(a,c,g0-.6,top,10,(g,W,Hc,sx,R,sy,Lw)=>{
        g.fillStyle='#cfa94f'; g.fillRect(0,0,W,Hc);
        for(let k=0;k<Lw*3;k++){ const x=Math.random()*W, y=Math.random()*Hc*.4, h=(.4+Math.random()*.6)*Hc; const gr=g.createLinearGradient(0,y,0,y+h);   // šmuhy od zatekania
          gr.addColorStop(0,'rgba(95,75,35,0)'); gr.addColorStop(.3,'rgba(95,75,35,.18)'); gr.addColorStop(1,'rgba(95,75,35,0)'); g.fillStyle=gr; g.fillRect(x,y,(.2+Math.random()*.6)*sx,h); }
        for(let k=0;k<Lw/4;k++){ g.fillStyle='rgba(175,150,105,.8)'; g.fillRect(Math.random()*W,Math.random()*Hc,(.3+Math.random()*1.2)*sx,(.2+Math.random()*.8)*sy); }   // opadaná omietka
        g.fillStyle='#8f7f5c'; g.fillRect(0,R(g1+.6),W,R(g0-.6)-R(g1+.6));                                                                            // sokel
        for(let f=0;f<floors;f++){ const y=g1+f*3.1+1; for(let u=1.2;u+1.4<Lw-.6;u+=2.8){
          g.fillStyle='#17140f'; g.fillRect(u*sx,R(y+1.5),1.4*sx,1.5*sy);                                                                             // prázdny otvor
          g.fillStyle='rgba(60,50,40,.6)'; g.fillRect(u*sx,R(y+1.5)+1.5*sy,1.4*sx,.12*sy); } }                                                           // vylomený parapet
        g.fillStyle='#b9974a'; g.fillRect(0,0,W,.3*sy); });
    }
    flatRoof(pts,top,0x5d5a55);
  }
}
function buildFountain(){
  // fontána na Námestí hrdinov
  const f=WORLD.fountain; if(!f) return;
  const g=new THREE.Group();
  const base=new THREE.Mesh(new THREE.CylinderGeometry(4,4.4,1,16), new THREE.MeshLambertMaterial({color:0xb8b2a6}));
  base.position.y=.5; base.castShadow=true; g.add(base);
  const water=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.4,.7,16), new THREE.MeshPhongMaterial({color:0x5ea3d8}));
  water.position.y=.9; g.add(water);
  const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.5,.7,2.4,8), new THREE.MeshLambertMaterial({color:0xd8d2c6}));
  pillar.position.y=1.8; g.add(pillar);
  const gy=groundH(f.x,f.z);
  g.position.set(f.x,gy-.05,f.z); scene.add(g);
  addLabel('Námestie hrdinov', f.x, gy+9, f.z);
}

function addLabel(text,x,y,z){
  const cv=document.createElement('canvas'); cv.width=512; cv.height=96;
  const g=cv.getContext('2d');
  g.font='700 44px Segoe UI, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  g.lineWidth=8; g.strokeStyle='rgba(0,0,0,.6)'; g.strokeText(text,256,48);
  g.fillStyle='#fff'; g.fillText(text,256,48);
  const tex=new THREE.CanvasTexture(cv);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, transparent:true, depthWrite:false })); sp.material.userData.glow=true;   // popisok – čitateľný aj v noci
  sp.scale.set(16,3,1); sp.position.set(x,y,z); scene.add(sp);
}
