'use strict';
// Levice 3D – horizont okolia s Mochovcami, detská obloha (slniečko, oblaky)
// horizont okolia: siluety kopcov z reálneho terénu (LEVICE_HORIZON, tools/horizon.py) v 3 vrstvách podľa vzdialenosti
// (bližšie tmavšie, vzdialené modrejšie – opar), mimo hmly; vrstvy sa posúvajú s kamerou podľa skutočnej vzdialenosti
// (paralaxa); chladiace veže Mochoviec s parou
const HORIZON={ layers:[], puffs:[], t:0 };
function buildHorizon(){
  const H=window.LEVICE_HORIZON; if(!H) return;
  if(camera.far<2400){ camera.far=2400; camera.updateProjectionMatrix(); }
  const sky=new THREE.Color(0xbfd9e8), EX=1.8, NA=H.na, deg=Math.PI/180;   // EX: kopce sú z Levíc nízko, zveličené pre čitateľnosť
  const RAD=[1650,1800,1950], COL=[0x7d9688,0x8ea6b5,0xa5bccb];
  for(let b=2;b>=0;b--){
    const R=RAD[b], top=new THREE.Color(COL[b]), mid=top.clone().lerp(sky,.4), pos=[], col=[], idx=[];
    const yM=-R*Math.tan(.15*deg), yB=-R*Math.tan(2.5*deg);
    for(let i=0;i<=NA;i++){
      const az=(i%NA)*2*Math.PI/NA, x=Math.sin(az)*R, z=-Math.cos(az)*R, a=H.p[b][i%NA]/100;
      const yT=Math.max(yM+.5, R*Math.tan(a*EX*deg)), c=top.clone().lerp(sky,Math.max(0,.18-a*.08));   // vyššie hrebene výraznejšie
      pos.push(x,yT,z, x,yM,z, x,yB,z); col.push(c.r,c.g,c.b, mid.r,mid.g,mid.b, sky.r,sky.g,sky.b);
      if(i<NA){ const k=i*3; idx.push(k,k+1,k+3, k+1,k+4,k+3, k+1,k+2,k+4, k+2,k+5,k+4); }
    }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({ vertexColors:true, fog:false, side:THREE.DoubleSide }));
    m.frustumCulled=false; scene.add(m); HORIZON.layers.push({ o:m, f:1-R/H.d[b] });
  }
  // chladiace veže Mochoviec (Iterson, 125 m) + reaktory – pred vrstvou kopcov
  if(H.tw && H.tw.length){
    const Rt=RAD[1]-40,   // 8 veží: štvorica bloku 1+2 a rad bloku 3+4 severnejšie
      D=H.tw.reduce((s,t)=>s+t[1],0)/H.tw.length, grp=new THREE.Group(); scene.add(grp);
    HORIZON.layers.push({ o:grp, f:1-Rt/D });
    // presnejší profil chladiacej veže (konický hyperboloid s výrazným okrajom)
    const prof=[[48,0],[42,28],[35,62],[31.2,95],[31.8,108],[32.5,118],[33.5,122],[34,125]].map(([r,h])=>new THREE.Vector2(r,h));
    const geo=new THREE.LatheGeometry(prof,20), mat=new THREE.MeshBasicMaterial({ color:new THREE.Color(0xd3d6d6).lerp(sky,.42), fog:false });
    const shade=new THREE.MeshBasicMaterial({ color:new THREE.Color(0xb3b8ba).lerp(sky,.42), fog:false, side:THREE.BackSide });
    // reaktorová budova (cylindrická ochranná obálka) – vedľa každého páru veží
    const rGeo=new THREE.CylinderGeometry(25,25,45,16), rMat=new THREE.MeshBasicMaterial({ color:new THREE.Color(0xc8ccc9).lerp(sky,.38), fog:false });
    // pomocná budova (turbínová hala) – vedľa reaktora
    const aGeo=new THREE.BoxGeometry(40,25,60), aMat=new THREE.MeshBasicMaterial({ color:new THREE.Color(0xbdc0bd).lerp(sky,.40), fog:false });
    const pcv=texCanvas(64,64,(g)=>{ const gr=g.createRadialGradient(32,32,2,32,32,31); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.55,'rgba(250,251,252,.75)'); gr.addColorStop(1,'rgba(245,247,250,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); });
    const ptex=new THREE.CanvasTexture(pcv);
    const azM=g=>{ const L=H.tw.filter(t=>(t[3]||0)===g); return L.reduce((s,t)=>s+t[0],0)/L.length; };   // stred skupiny (blok 1+2, blok 3+4)
    // reaktory a pomocné budovy – jeden na každý blok (4 bloky = 4 reaktory)
    for(let bi=0;bi<4;bi++){
      const m=azM(bi<2?0:1), d=D, s=Rt/d, a=(m+0.015*(bi%2?-1:1))*deg, x=Math.sin(a)*Rt, z=-Math.cos(a)*Rt;
      const y=Rt*Math.tan(0.3*EX*deg);   // výška podľa terénu (približne)
      // reaktorová budova – väčšia pre viditeľnosť na diaľku
      const rb=new THREE.Mesh(rGeo,rMat); rb.position.set(x,y+22,z); rb.scale.set(s*3,s*EX*1.5,s*3); rb.frustumCulled=false; grp.add(rb);
      // pomocná budova (turbínová hala, vedľa reaktora)
      const ab=new THREE.Mesh(aGeo,aMat); ab.position.set(x+50*s,y+12,z); ab.scale.set(s*3,s*EX*1.2,s*3); ab.frustumCulled=false; grp.add(ab);
    }
    for(const [az,d,base,gi] of H.tw){   // v skupine stoja z Levíc takmer za sebou – rozostúpené, aby boli vidieť všetky
      const m=azM(gi||0), s=Rt/d, a=(m+(az-m)*2.4)*deg, x=Math.sin(a)*Rt, z=-Math.cos(a)*Rt, y=Rt*Math.tan(base*EX*deg);
      const t=new THREE.Mesh(geo,mat); t.position.set(x,y,z); t.scale.set(s*1.5,s*EX*1.3,s*1.5); t.frustumCulled=false; grp.add(t);
      const ti=new THREE.Mesh(geo,shade); ti.position.copy(t.position); ti.scale.copy(t.scale); ti.frustumCulled=false; grp.add(ti);   // vnútro (tmavšie)
      const topY=y+125*s*EX*1.3;
      for(let k=0;k<7;k++){   // para: obláčiky stúpajú a rozplývajú sa
        const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:ptex, fog:false, transparent:true, depthWrite:false }));
        sp.userData={ x, y:topY, z, s, ph:k/7+Math.random()*.05, w:.8+Math.random()*.4 }; sp.frustumCulled=false; grp.add(sp); HORIZON.puffs.push(sp);
      }
    }
  }
}
function updateHorizon(dt){
  if(!HORIZON.layers.length) return;
  const c=camera.position; HORIZON.t+=dt;
  // paralaxa: vrstva je posunutá voči kamere o −c·(1−f); ďaleko od mesta (okolie) najviac o 250 m, inak by prstenec
  // kopcov pretínal krajinu pred autom (horizont prepočítaný podľa polohy: etapa 4)
  for(const L of HORIZON.layers){ let ox=c.x*(1-L.f), oz=c.z*(1-L.f); const l=Math.hypot(ox,oz), M=250;
    if(l>M){ ox*=M/l; oz*=M/l; } L.o.position.set(c.x-ox, c.y, c.z-oz); }
  for(const sp of HORIZON.puffs){ const u=sp.userData, k=(HORIZON.t*.035*u.w+u.ph)%1, S=u.s;   // životnosť obláčika 0…1
    sp.position.set(u.x+k*k*380*S, u.y+k*330*S*1.4, u.z+k*k*130*S);   // stúpa a vietor ho unáša na východ
    const sz=(70+230*k)*S; sp.scale.set(sz*1.2,sz,1); sp.material.opacity=.85*Math.min(1,k*6)*(1-k)*(HORIZON.twAt? HORIZON.twAt.fade : 1); }
  const A=HORIZON.twAt;
  if(A){ const f=Math.max(0,Math.min(1,(Math.hypot(c.x-A.x,c.z-A.z)-4000)/2500));
    if(f!==A.fade){ A.fade=f; A.grp.visible=f>0; for(const m of A.mats){ m.opacity=f; m.depthWrite=f>=1; } } }
}
// obloha ako detská kresba: usmievavé slniečko a obláčiky nakreslené „voskovkou“ (Sprite mimo hmly, idú s kamerou)
const SKY={ sun:null, moon:null, clouds:[], t:0, cycleT:0, isNight:false };
const DAY_NIGHT_PERIOD=900;   // 15 min cyklu (polovica deň, polovica noc)
function crayonLine(g, pts, col, w, passes){   // nerovná čiara voskovkou: niekoľko trasí s chvením
  g.strokeStyle=col; g.lineCap='round'; g.lineJoin='round';
  for(let k=0;k<(passes||3);k++){ g.lineWidth=w*(.7+Math.random()*.5); g.globalAlpha=.55+Math.random()*.35; g.beginPath();
    pts.forEach(([x,y],i)=>{ const jx=x+(Math.random()-.5)*w*.6, jy=y+(Math.random()-.5)*w*.6; i? g.lineTo(jx,jy) : g.moveTo(jx,jy); }); g.stroke(); }
  g.globalAlpha=1;
}
function crayonFill(g, path, col, step){   // výplň šrafovaním (ako keď dieťa vyfarbuje)
  g.save(); path(); g.clip(); g.fillStyle=col; g.globalAlpha=.35; g.fill(); g.globalAlpha=1;
  g.strokeStyle=col; g.lineCap='round';
  for(let x=-600;x<1200;x+=step){ g.lineWidth=step*(.5+Math.random()*.6); g.globalAlpha=.5+Math.random()*.4; g.beginPath();
    g.moveTo(x+Math.random()*4,-20); g.lineTo(x+380+Math.random()*10,620); g.stroke(); }
  g.restore(); g.globalAlpha=1;
}
function circlePts(cx,cy,r,n,wob){ const p=[]; for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2, rr=r*(1+(Math.random()-.5)*wob); p.push([cx+Math.cos(a)*rr, cy+Math.sin(a)*rr]); } return p; }
function sunTexture(){
  return texCanvas(512,512,g=>{
    const c=256, R=118;
    for(let i=0;i<14;i++){ const a=i/14*Math.PI*2+.1, l=(i%2? 70 : 105)+Math.random()*12;   // lúče: dlhé a krátke
      crayonLine(g,[[c+Math.cos(a)*(R+18),c+Math.sin(a)*(R+18)],[c+Math.cos(a)*(R+18+l),c+Math.sin(a)*(R+18+l)]],'#ffb31a',13,3); }
    crayonFill(g,()=>{ g.beginPath(); g.arc(c,c,R,0,Math.PI*2); },'#ffd83a',9);
    crayonLine(g,circlePts(c,c,R,40,.05),'#f29a12',10,3);
    for(const s of [-1,1]){ g.fillStyle='#3a2a1a'; g.beginPath(); g.ellipse(c+s*42,c-22,12,17,0,0,Math.PI*2); g.fill();   // oči
      g.fillStyle='#fff'; g.beginPath(); g.arc(c+s*42-4,c-28,4.5,0,Math.PI*2); g.fill();
      g.fillStyle='rgba(255,120,120,.55)'; g.beginPath(); g.ellipse(c+s*68,c+22,20,13,0,0,Math.PI*2); g.fill(); }        // líčka
    const sm=[]; for(let i=0;i<=16;i++){ const a=Math.PI*(.15+.7*i/16); sm.push([c+Math.cos(a)*62, c+4+Math.sin(a)*48]); }
    crayonLine(g,sm,'#7a3a12',9,3);                                                                                   // úsmev
  });
}
// mesiac: plný biely kotúč s krátermi a jemným žltým odtieňom, ako slniečko – ale nočný
function moonTexture(){
  const cv=document.createElement('canvas'); cv.width=cv.height=256;
  const g=cv.getContext('2d'), c=cv.width/2, r=c-10;
  // žltý odtieň okolo (svetlo mesiaca)
  const gl=g.createRadialGradient(c,c,r*.85, c,c,r*1.3);
  gl.addColorStop(0,'rgba(245,240,215,.9)'); gl.addColorStop(.7,'rgba(230,225,200,.25)'); gl.addColorStop(1,'rgba(200,195,180,0)');
  g.fillStyle=gl; g.beginPath(); g.arc(c,c,r*1.3,0,Math.PI*2); g.fill();
  // kotúč
  const gr=g.createRadialGradient(c-20,c-20,r*.3, c,c,r);
  gr.addColorStop(0,'#f8f5e8'); gr.addColorStop(.6,'#edeae0'); gr.addColorStop(1,'#dcd9cf');
  g.fillStyle=gr; g.beginPath(); g.arc(c,c,r,0,Math.PI*2); g.fill();
  // krátery (svetlé okraje, tmavé stredy)
  const craters=[[45,60,18],[180,75,14],[120,150,22],[85,190,10],[160,130,12],[100,90,8]];
  for(const [x,y,s] of craters){
    const cg=g.createRadialGradient(x-s*.3,y-s*.3,s*.2, x,y,s);
    cg.addColorStop(0,'#c5c2b8'); cg.addColorStop(.7,'#dcd9cf'); cg.addColorStop(1,'#eae7dd');
    g.fillStyle=cg; g.beginPath(); g.arc(x,y,s,0,Math.PI*2); g.fill();
  }
  return cv;
}

function cloudTexture(face){   // detský obláčik: rovný spodok, navrchu hrbolčeky (najväčší v strede)
  return texCanvas(512,256,g=>{
    const base=200, v=.85+Math.random()*.3;
    const bumps=[[105,165,42],[180,135,65*v],[275,118,80],[365,140,62*v],[430,170,36]].map(([x,y,r])=>[x,Math.max(y,base-r+4),r]);
    const x0=bumps[0][0]-Math.sqrt(Math.max(0,bumps[0][2]**2-(base-bumps[0][1])**2)), L=bumps[bumps.length-1], x1=L[0]+Math.sqrt(Math.max(0,L[2]**2-(base-L[1])**2));
    const path=()=>{ g.beginPath(); for(const [x,y,r] of bumps){ g.moveTo(x+r,y); g.arc(x,y,r,0,Math.PI*2); } g.rect(x0,150,x1-x0,base-150); };
    g.save(); g.beginPath(); g.rect(0,0,512,base); g.clip();                 // všetko nad rovným spodkom
    crayonFill(g,path,'#ffffff',8);
    g.save(); path(); g.clip(); g.fillStyle='rgba(170,200,235,.38)'; g.fillRect(0,base-34,512,40); g.restore();   // modrastý spodok
    const inside=(px,py,self)=>bumps.some(b=>b!==self && Math.hypot(px-b[0],py-b[1])<b[2]-3) || (px>x0+3 && px<x1-3 && py>153);
    for(const bm of bumps){ const [x,y,r]=bm, pts=circlePts(x,y,r,36,.05), run=[];        // obrys len po vonkajšom okraji hrbolčekov
      for(const p of pts){ if(p[1]<base-2 && !inside(p[0],p[1],bm)) run.push(p); else if(run.length){ if(run.length>1) crayonLine(g,run.slice(),'#6f8fb8',7,2); run.length=0; } }
      if(run.length>1) crayonLine(g,run,'#6f8fb8',7,2); }
    g.restore();
    const bl=[]; for(let x=x0;x<=x1;x+=12) bl.push([x,base-3+(Math.random()-.5)*2]); crayonLine(g,bl,'#6f8fb8',7,2);   // rovný spodok
    if(face){ for(const s of [-1,1]){ g.fillStyle='#3d4a66'; g.beginPath(); g.arc(275+s*26,150,7,0,Math.PI*2); g.fill(); }
      const sm=[]; for(let i=0;i<=10;i++){ const a=Math.PI*(.2+.6*i/10); sm.push([275+Math.cos(a)*24, 163+Math.sin(a)*14]); }
      crayonLine(g,sm,'#3d4a66',5,2); }
  });
}
function buildSky(){
  const mk=(tex)=>{ const s=new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, fog:false, transparent:true, depthWrite:false })); s.frustumCulled=false; s.renderOrder=-2; scene.add(s); return s; };
  // slnko: smer ako svetlo (azimut), ale nižšie nad obzorom, aby bolo pri jazde vidieť
  const L=new THREE.Vector3(60,0,40).normalize(), el=10*Math.PI/180, D=2150;
  SKY.sunDir=new THREE.Vector3(L.x*Math.cos(el),Math.sin(el),L.z*Math.cos(el));
  SKY.sun=mk(new THREE.CanvasTexture(sunTexture())); SKY.sun.scale.set(380,380,1);
  // mesiac: oproti slnku (azimut + π)
  SKY.moonDir=new THREE.Vector3(-SKY.sunDir.x, SKY.sunDir.y, -SKY.sunDir.z);
  SKY.moon=mk(new THREE.CanvasTexture(moonTexture())); SKY.moon.scale.set(280,280,1); SKY.moon.visible=false;
  // oblaky – rovnaké cez deň aj v noci (ako detská kresba)
  const texs=[cloudTexture(true),cloudTexture(false),cloudTexture(false),cloudTexture(true),cloudTexture(false)].map(c=>new THREE.CanvasTexture(c));
  for(let i=0;i<14;i++){ const s=mk(texs[i%texs.length]), w=260+Math.random()*220;
    s.scale.set(w,w/2,1); s.userData={ az:i/14*Math.PI*2+Math.random()*.3, el:(4+Math.random()*10)*Math.PI/180, d:2050+Math.random()*150, sp:.004+Math.random()*.004 };
    SKY.clouds.push(s); }
}
function updateSky(dt){
  if(!SKY.sun) return;
  const c=camera.position; SKY.t+=dt;
  // deň/noc cyklus: polovica periódy je deň, polovica noc
  SKY.cycleT=(SKY.cycleT+dt)%DAY_NIGHT_PERIOD;
  const half=DAY_NIGHT_PERIOD/2;
  const wasNight=SKY.isNight;
  SKY.isNight=SKY.cycleT>=half;

  // farba oblohy a hmly podľa fázy cyklu
  let skyColor, fogNear=260, fogFar=950;
  if(SKY.isNight){
    skyColor=new THREE.Color(0x1a2438);   // tmavomodrá noc
    fogNear=200; fogFar=700;              // v noci hmla bližšie (menší výhľad)
  }else{
    skyColor=new THREE.Color(0xbfd9e8);   // denná modrá
  }
  scene.background=skyColor;
  if(scene.fog){ scene.fog.color.copy(skyColor); scene.fog.near=fogNear; scene.fog.far=fogFar; }

  // smerové svetlo (slnko/mesiac) – intenzita a farba
  if(SKY.isNight){
    SKY.sun.visible=false; SKY.moon.visible=true;
    SKY.moon.position.set(c.x+SKY.moonDir.x*2150, c.y+SKY.moonDir.y*2150, c.z+SKY.moonDir.z*2150);
    SKY.moon.material.rotation=Math.sin(SKY.t*.4)*.04;
    // mesiac: slabé studené svetlo
    if(typeof sun!=='undefined'){ sun.intensity=.18; sun.color.set(0xc8d4e8); }
  }else{
    SKY.sun.visible=true; SKY.moon.visible=false;
    SKY.sun.position.set(c.x+SKY.sunDir.x*2150, c.y+SKY.sunDir.y*2150, c.z+SKY.sunDir.z*2150);
    SKY.sun.material.rotation=Math.sin(SKY.t*.6)*.06;   // jemne sa kolíše
    if(typeof sun!=='undefined'){ sun.intensity=.75; sun.color.set(0xfff2d8); }
  }

  for(const s of SKY.clouds){ const u=s.userData; u.az+=u.sp*dt;   // obláčiky pomaly plávajú
    s.position.set(c.x+Math.sin(u.az)*Math.cos(u.el)*u.d, c.y+Math.sin(u.el)*u.d, c.z-Math.cos(u.az)*Math.cos(u.el)*u.d); }
}
