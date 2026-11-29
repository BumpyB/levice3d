'use strict';
// Levice 3D – Levický hrad, fontána, popisky
function buildCastle(){
  // Levický hrad: zakonzervované zrúcaniny gotického hradu na brale (výšky terénu z DMR),
  // rotunda, hradby s bránou na juhu; renesančný Dobóovský kaštieľ kreslí bldEmit()
  const c=WORLD.castle; if(!c || !c.pts) return;
  const stone=new THREE.MeshLambertMaterial({ map:BLD_TEX[13], color:0xe2dbcf });
  const tile=new THREE.MeshLambertMaterial({ map:BLD_TEX[10], color:0xa9553d });
  const dark=new THREE.MeshBasicMaterial({ color:0x15130f });
  const G={ pos:[], nrm:[], uv:[] }, R={ pos:[], nrm:[], uv:[] };
  const quad=(B,p0,p1,p2,p3)=>{   // štvoruholník; normála z poradia vrcholov, textúra 2 × 2 m
    const e1=[p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]], e2=[p3[0]-p0[0],p3[1]-p0[1],p3[2]-p0[2]];
    let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(v=>v/l);
    const L=Math.hypot(...e1)/2, H=Math.hypot(...e2)/2, u0=(p0[0]+p0[2])*.37%1;
    for(const [p,uv] of [[p0,[u0,0]],[p1,[u0+L,0]],[p2,[u0+L,H]],[p0,[u0,0]],[p2,[u0+L,H]],[p3,[u0,H]]]){ B.pos.push(...p); B.nrm.push(...n); B.uv.push(...uv); } };
  // hranol pozdĺž smeru (dx,dz): polovičná dĺžka a, polovičná hrúbka t, od y0 po y1 (bočné steny + vrch)
  const box=(B,cx,cz,dx,dz,a,t,y0,y1)=>{
    const nx=-dz, nz=dx, P=(u,v,y)=>[cx+dx*u+nx*v, y, cz+dz*u+nz*v];
    const c=[[-a,-t],[a,-t],[a,t],[-a,t]];
    for(let i=0;i<4;i++){ const [u0,v0]=c[i], [u1,v1]=c[(i+1)%4]; quad(B,P(u1,v1,y0),P(u0,v0,y0),P(u0,v0,y1),P(u1,v1,y1)); }
    quad(B,P(-a,-t,y1),P(-a,t,y1),P(a,t,y1),P(a,-t,y1));
  };
  const rnd=(s)=>{ const x=Math.sin(s*127.1+311.7)*43758.5453; return x-Math.floor(x); };
  let top=-1e9;
  // --- zrúcaniny: obvodové múry hrúbky 1,2 m s rozbitou korunou a prázdnymi oknami ---
  for(const b of WORLD.buildings){
    if(!b.ruin) continue;
    const pts=b.pts, ccw=polyArea(pts)>0, seed=hashStr(String(b.id))%1000;
    const big=b.area>500, hBase=big? 9.5 : b.area>200? 7 : 4.5;
    let s=0;
    for(let i=0;i<pts.length;i++){
      const p=pts[i], q=pts[(i+1)%pts.length], L=Math.hypot(q.x-p.x,q.z-p.z); if(L<.3) continue;
      const dx=(q.x-p.x)/L, dz=(q.z-p.z)/L, inx=ccw? -dz : dz, inz=ccw? dx : -dx;    // smer dovnútra pôdorysu
      const n=Math.max(1,Math.round(L/1.8));
      for(let k=0;k<n;k++){
        const m=(k+.5)/n, x=p.x+(q.x-p.x)*m+inx*.6, z=p.z+(q.z-p.z)*m+inz*.6, sl=s+L*m;
        const g=Math.min(groundH(p.x+(q.x-p.x)*k/n,p.z+(q.z-p.z)*k/n), groundH(p.x+(q.x-p.x)*(k+1)/n,p.z+(q.z-p.z)*(k+1)/n));
        let h=hBase+2.6*Math.sin(sl*.19+seed)+1.6*Math.sin(sl*.53+seed*2)+(rnd(seed+sl)-.5)*1.8;
        if(rnd(seed*3+sl)<.12) h*=.35;                                           // zrútený úsek
        h=Math.max(1.2,Math.min(13,h));
        const y0=g-.8, y1=g+h, a=L/n/2+.02;
        if(h>6 && (k+i)%4===1 && n>1){ box(G,x,z,dx,dz,a,.6,y0,g+2.2); box(G,x,z,dx,dz,a,.6,g+4.6,y1); }   // okenný otvor
        else box(G,x,z,dx,dz,a,.6,y0,y1);
        top=Math.max(top,y1);
      }
      s+=L;
    }
  }
  // --- hradby po obvode areálu (výška 4 m nad terénom, rímsa) ---
  for(const w of c.walls){
    const L=Math.hypot(w.bx-w.ax,w.bz-w.az)||1, dx=(w.bx-w.ax)/L, dz=(w.bz-w.az)/L, x=(w.ax+w.bx)/2, z=(w.az+w.bz)/2;
    const g0=Math.min(groundH(w.ax,w.az),groundH(w.bx,w.bz)), g1=Math.max(groundH(w.ax,w.az),groundH(w.bx,w.bz));
    box(G,x,z,dx,dz,L/2+.3,.5,g0-.8,g1+3.8); box(G,x,z,dx,dz,L/2+.3,.62,g1+3.8,g1+4.1);
  }
  // --- vstupná brána na juhu: vežička s klenutým priechodom a ihlanovou strechou ---
  const gt=c.gate;
  if(gt && !gt.inBuilding){
    const gx=gt.x, gz=gt.z, dx=gt.ex, dz=gt.ez, nx=-dz, nz=dx;
    let g=groundH(gx,gz); for(const [u,v] of [[-4,-3.5],[4,-3.5],[4,3.5],[-4,3.5]]) g=Math.min(g,groundH(gx+dx*u+nx*v,gz+dz*u+nz*v));
    const yb=g-.8, yt=g+9.5;
    for(const s of [-1,1]) box(G,gx+dx*s*3.05,gz+dz*s*3.05,dx,dz,1.15,3.6,yb,yt);   // piliere
    box(G,gx,gz,dx,dz,1.95,3.6,g+5.4,yt);                                             // nad priechodom
    // klenba priechodu: oblúk vytiahnutý cez celú hĺbku brány (dá sa ním prejsť)
    const arch=new THREE.Shape(); arch.moveTo(-1.95,3.3); arch.lineTo(-1.95,5.45); arch.lineTo(1.95,5.45); arch.lineTo(1.95,3.3);
    arch.absarc(0,3.3,1.9,0,Math.PI,false); arch.lineTo(-1.95,3.3);
    const ag=new THREE.ExtrudeGeometry(arch,{ depth:7.2, bevelEnabled:false, curveSegments:14 }); ag.scale(1,1,1);
    const am=new THREE.Mesh(ag, new THREE.MeshLambertMaterial({ map:BLD_TEX[13], color:0xd6cfc2 }));
    am.matrixAutoUpdate=false;
    am.matrix.makeBasis(new THREE.Vector3(dx,0,dz), new THREE.Vector3(0,1,0), new THREE.Vector3(nx,0,nz)).setPosition(gx-nx*3.6, g, gz-nz*3.6);
    am.castShadow=true; scene.add(am);
    // strecha
    const P=(u,v,y)=>[gx+dx*u+nx*v, y, gz+dz*u+nz*v], ap=P(0,0,yt+4.2), o=4.5, ov=4.0;
    const rc=[P(-o,-ov,yt),P(o,-ov,yt),P(o,ov,yt),P(-o,ov,yt)];
    for(let i=0;i<4;i++){ const p=rc[i], q=rc[(i+1)%4], e1=[q[0]-p[0],q[1]-p[1],q[2]-p[2]], e2=[ap[0]-p[0],ap[1]-p[1],ap[2]-p[2]];
      let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n); n=n.map(v=>v/l);
      const tri=n[1]>=0? [p,q,ap] : [q,p,ap]; if(n[1]<0) n=n.map(v=>-v);
      const L=Math.hypot(...e1)/2, uvs=[[0,0],[L,0],[L/2,2.6]]; tri.forEach((pt,k)=>{ R.pos.push(...pt); R.nrm.push(...n); R.uv.push(...uvs[k]); }); }
    top=Math.max(top,yt);
  }
  // --- rotunda: okrúhla kamenná veža s kužeľovou strechou ---
  for(const b of WORLD.buildings){
    if(!b.rotunda) continue;
    const r=Math.max(3,Math.sqrt(b.area/Math.PI)); let g=groundH(b.cx,b.cz);
    for(let k=0;k<8;k++){ const a=k/8*Math.PI*2; g=Math.min(g,groundH(b.cx+Math.cos(a)*r,b.cz+Math.sin(a)*r)); }
    const h=13, seg=20;
    for(let k=0;k<seg;k++){ const a0=k/seg*Math.PI*2, a1=(k+1)/seg*Math.PI*2;
      const p0=[b.cx+Math.cos(a0)*r,g-.8,b.cz+Math.sin(a0)*r], p1=[b.cx+Math.cos(a1)*r,g-.8,b.cz+Math.sin(a1)*r];
      quad(G,p1,p0,[p0[0],g+h,p0[2]],[p1[0],g+h,p1[2]]); }
    for(let k=0;k<6;k++){ const a=k/6*Math.PI*2+.3, w=new THREE.Mesh(new THREE.PlaneGeometry(.45,1.4), dark);   // úzke okná
      w.position.set(b.cx+Math.cos(a)*(r+.03), g+h-3.2-(k%2)*3.5, b.cz+Math.sin(a)*(r+.03)); w.lookAt(b.cx+Math.cos(a)*(r+1), w.position.y, b.cz+Math.sin(a)*(r+1)); scene.add(w); }
    const cone=new THREE.Mesh(new THREE.ConeGeometry(r+.6,5.5,seg,1,true), tile);
    cone.position.set(b.cx,g+h+2.75,b.cz); cone.castShadow=true; scene.add(cone);
    top=Math.max(top,g+h+5.5);
  }
  for(const [B,mat] of [[G,stone],[R,tile]]){
    if(!B.pos.length) continue;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(B.pos,3)); geo.setAttribute('normal',new THREE.Float32BufferAttribute(B.nrm,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(B.uv,2)); geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,mat); m.castShadow=true; m.receiveShadow=true; scene.add(m);
  }
  if(top<-1e8) top=groundH(c.cx,c.cz)+10;
  addLabel(c.name||'Levický hrad', c.cx, top+6, c.cz);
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
