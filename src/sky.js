'use strict';
// Levice 3D – horizont okolia s Mochovcami, detská obloha (slniečko, oblaky)
// horizont okolia: siluety kopcov z reálneho terénu (LEVICE_HORIZON, tools/horizon.py) v 3 vrstvách podľa vzdialenosti
// (bližšie tmavšie, vzdialené modrejšie – opar), mimo hmly; vrstvy sa posúvajú s kamerou podľa skutočnej vzdialenosti
// (paralaxa); chladiace veže Mochoviec s parou
const HORIZON={ layers:[], puffs:[], t:0 };
function buildHorizon(){
  const H=window.LEVICE_HORIZON; if(!H) return;
  if(camera.far<4000){ camera.far=4000; camera.updateProjectionMatrix(); }   // vlaky ďaleko v krajine nemiznú po vagónoch na hranici dohľadu
  const sky=new THREE.Color(0xbfd9e8), EX=1.8, NA=H.na, deg=Math.PI/180;   // EX: kopce sú z Levíc nízko, zveličené pre čitateľnosť
  HORIZON.up={ g:{}, all:0 }; HORIZON.p=H.p; HORIZON.na=NA;   // výšky hrebeňov pre horizonTowers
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
    const m=new THREE.Mesh(g,zimPatchHorizon(new THREE.MeshBasicMaterial({ vertexColors:true, fog:false, side:THREE.DoubleSide })));
    m.frustumCulled=false; scene.add(m); HORIZON.layers.push({ o:m, f:1-R/H.d[b] });
  }
  // chladiace veže (Iterson, 125 m) – nie sú vrstvou s paralaxou: každá sa kladie podľa skutočného smeru a vzdialenosti od kamery
  // (updateHorizon); z Levíc zveličené ako kopce, bližšie skutočná veľkosť; čo zakrýva terén, sa nekreslí (horizonClip),
  // do MOCH_NEAR ich nahradia skutočné veže (mochovce.js)
  if(H.tw && H.tw.length){
    const grp=new THREE.Group(); scene.add(grp); HORIZON.tw=[]; HORIZON.EX=EX;
    const prof=[[48,0],[42,28],[35,62],[31,95],[31.5,112],[33,125]].map(([r,h])=>new THREE.Vector2(r,h));
    const geo=new THREE.LatheGeometry(prof,18), mat=new THREE.MeshBasicMaterial({ color:new THREE.Color(0xd3d6d6).lerp(sky,.42), fog:false });
    const shade=new THREE.MeshBasicMaterial({ color:new THREE.Color(0xb3b8ba).lerp(sky,.42), fog:false, side:THREE.BackSide });
    geo.setAttribute('aClip',new THREE.InstancedBufferAttribute(new Float32Array(H.tw.length).fill(-1e6),1)); HORIZON.clip=geo.attributes.aClip;
    horizonClipPatch(mat); horizonClipPatch(shade);
    const pcv=texCanvas(64,64,(g)=>{ const gr=g.createRadialGradient(32,32,2,32,32,31); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.55,'rgba(250,251,252,.75)'); gr.addColorStop(1,'rgba(245,247,250,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); });
    const ptex=new THREE.CanvasTexture(pcv);
    const add=(x,z,gi,o)=>{ const T={ x, z, gi, o, puffs:[], gy:null }; for(const m of o) { m.frustumCulled=false; grp.add(m); } HORIZON.tw.push(T); return T; };
    for(const [az,d,base,gi] of H.tw){
      const x=Math.sin(az*deg)*d, z=-Math.cos(az*deg)*d;   // skutočná poloha veže (od stredu Levíc)
      const T=add(x,z,gi||0,[new THREE.Mesh(geo,mat), new THREE.Mesh(geo,shade)]); T.hh=125;   // + vnútro (tmavšie)
      const nP=IS_TOUCH? 3 : 7;   // mobil: menej obláčikov (každý = volanie kreslenia)
      if(typeof mochSteams!=='function' || mochSteams(x,z)) for(let k=0;k<nP;k++){   // para: obláčiky stúpajú a rozplývajú sa
        const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:ptex, fog:false, transparent:true, depthWrite:false }));
        sp.userData={ ph:k/nP+Math.random()*.05, w:.8+Math.random()*.4 }; sp.frustumCulled=false; grp.add(sp); T.puffs.push(sp);
      }
    }
    // kreslenie: všetky veže 2 volaniami, všetka para 1 volaním (bolo ~66 volaní každý snímok, aj za kamerou); siete vyššie sú len nosiče polohy
    const L=HORIZON.tw.slice(); HORIZON.im=[0,1].map(k=>{ const im=new THREE.InstancedMesh(geo,k? shade : mat,L.length); im.frustumCulled=false; for(const T of L) grp.remove(T.o[k]); scene.add(im); return im; }); HORIZON.imT=L;
    HORIZON.steam=puffMesh(ptex,L.reduce((a,T)=>a.concat(T.puffs),[])); for(const p of HORIZON.steam.userData.list) grp.remove(p);
    // hlavné výrobné bloky elektrárne (reaktorové budovy) – kvádre pri vežiach
    if(typeof MOCH!=='undefined') for(const B of MOCH.sil){
      const m=new THREE.Mesh(new THREE.BoxGeometry(B.w,B.h,B.d).translate(0,B.h/2,0), new THREE.MeshBasicMaterial({ color:new THREE.Color(B.col).multiplyScalar(.92).lerp(sky,.42), fog:false }));
      m.rotation.y=-B.rot; const T=add(B.x,B.z,-1,[m]); T.hh=B.h; }
  }
}
// obláčiky (nosiče Sprite: poloha, mierka, nepriehľadnosť) v jednej sieti štvorcov otočených ku kamere
function puffMesh(tex,list){
  const n=list.length, g=new THREE.BufferGeometry(), P=new Float32Array(n*12), C=new Float32Array(n*16).fill(1), U=new Float32Array(n*8), I=new Uint16Array(n*6);
  for(let i=0;i<n;i++){ U.set([0,0,1,0,1,1,0,1],i*8); I.set([0,1,2,0,2,3].map(k=>k+i*4),i*6); }
  g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('color',new THREE.BufferAttribute(C,4)); g.setAttribute('uv',new THREE.BufferAttribute(U,2)); g.setIndex(new THREE.BufferAttribute(I,1));
  const src=list[0] && list[0].material, m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({ map:tex, vertexColors:true, transparent:true, depthWrite:false, fog:src? src.fog : false }));
  m.name='para'; m.frustumCulled=false; m.userData.list=list; scene.add(m); return m;
}
function puffFlush(m){
  camera.updateMatrixWorld(); const L=m.userData.list, e=camera.matrixWorld.elements, P=m.geometry.attributes.position, C=m.geometry.attributes.color; let n=0;
  const o=L.find(s=>s.visible); m.visible=!!o; if(!o) return; m.position.copy(o.position);   // poloha siete rozhoduje o poradí medzi priehľadnými
  for(const s of L){ if(!s.visible) continue; const w=s.scale.x/2, h=s.scale.y/2, x=s.position.x-o.position.x, y=s.position.y-o.position.y, z=s.position.z-o.position.z;
    for(let k=0;k<4;k++){ const a=(k===1||k===2? w : -w), b=(k>1? h : -h), j=n*4+k; P.setXYZ(j,x+e[0]*a+e[4]*b,y+e[1]*a+e[5]*b,z+e[2]*a+e[6]*b); C.array[j*4+3]=s.material.opacity; } n++; }
  m.geometry.setDrawRange(0,n*6); P.needsUpdate=C.needsUpdate=true;
}
function updateHorizon(dt){
  if(!HORIZON.layers.length) return;
  const c=camera.position; HORIZON.t+=dt;
  // paralaxa: vrstva je posunutá voči kamere o −c·(1−f); ďaleko od mesta (okolie) najviac o 250 m, inak by prstenec
  // kopcov pretínal krajinu pred autom (horizont prepočítaný podľa polohy: etapa 4)
  const sc=scene.fog? FARV.on? FARV_CAM*.95/1950 : Math.max(1,(scene.fog.far+250)/1650) : 1;   // pri väčšom dohľade (lietadlo) prstenec kopcov za koncom hmly
  for(const L of HORIZON.layers){ let ox=c.x*(1-L.f), oz=c.z*(1-L.f); const l=Math.hypot(ox,oz), M=250;
    if(l>M){ ox*=M/l; oz*=M/l; } L.o.position.set(c.x-ox, c.y, c.z-oz); L.o.scale.setScalar(sc); }
  // najvzdialenejší prstenec sa musí zmestiť pred rovinu orezania, inak v strede obrazu chýbali kopce (historické lietadlá, Mi-8)
  if(!FARV.on && !SAT.on && !STP.in && camera.layers.mask===1 && sc<10){ const far=Math.max(satTileFar(),1950*sc+300); if(Math.abs(camera.far-far)>40){ camera.far=far; camera.updateProjectionMatrix(); } }
  if(HORIZON.tw) horizonTowers(c);
}
// spodok veže pod hrebeňom sa nekreslí: aClip = výška (y sveta), pod ktorou je veža za kopcom
function horizonClipPatch(m){
  m.onBeforeCompile=sh=>{
    sh.vertexShader='attribute float aClip; varying float vHzC;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vec4 hzP=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n hzP=instanceMatrix*hzP;\n#endif\n vHzC=(modelMatrix*hzP).y-aClip;');
    sh.fragmentShader='varying float vHzC;\n'+sh.fragmentShader.replace('void main() {','void main() {\n if(vHzC<0.) discard;'); };
  m.customProgramCacheKey=()=>'horizonClip';
}
// najvyšší uhol skutočného terénu medzi kamerou a bodom (x,z) – čo je pod ním, je za kopcom; horizonLos.at = vzdialenosť toho kopca
function horizonLos(c,x,z){
  const dx=x-c.x, dz=z-c.z, d=Math.hypot(dx,dz); let m=-10;
  for(let s=60;s<d-150;s+=s<1500? 30 : 60){ const t=(groundH(c.x+dx*s/d,c.z+dz*s/d)-c.y)/s; if(t>m){ m=t; horizonLos.at=s; } }
  return Math.atan(m);
}
// dáta horizontu majú polohy veží zaokrúhlené (až ~150 m vedľa) – priradiť ku skutočným vežiam (T.hz používa mochBehindHill)
function horizonPair(){
  HORIZON.pair=true; const L=[]; if(typeof MOCH==='undefined') return;
  for(const h of HORIZON.tw) if(h.gi>=0) for(const t of MOCH.towers){ const d=Math.hypot(h.x-t.x,h.z-t.z); if(d<800) L.push([d,h,t]); }
  L.sort((a,b)=>a[0]-b[0]); const used=new Set();
  for(const [,h,t] of L){ if(used.has(h) || t.hz) continue; used.add(h); t.hz=h; }
  for(const t of MOCH.towers) if(t.hz){ t.hz.x=t.x; t.hz.z=t.z; }
}
// uhol nakresleného hrebeňa pred vežou (prstenec sa posúva s kamerou – paralaxa v updateHorizon)
function horizonRidge(c,ux,uz,at){   // at = vzdialenosť zakrývajúceho kopca; pásma vrstiev 1,7–7, 7–20 a 20–60 km (tools/horizon.py)
  let m=-10; const H=HORIZON;
  H.layers.forEach((L,i)=>{ const b=2-i; if(b>0 && at<[0,7000,20000][b]) return; const R=[1650,1800,1950][b]*L.o.scale.x, x=ux*R+c.x-L.o.position.x, z=uz*R+c.z-L.o.position.z;
    let a=Math.atan2(x,-z)/(2*Math.PI)*H.na; a=(a%H.na+H.na)%H.na; const i0=Math.floor(a)%H.na, i1=(i0+1)%H.na, f=a-Math.floor(a);
    m=Math.max(m,(H.p[b][i0]*(1-f)+H.p[b][i1]*f)/100*Math.PI/180*H.EX); });
  return m;
}
// spoločný zvislý posun skupiny veží na nakreslený hrebeň (každá zvlášť by medzi susednými vežami urobila schod)
function horizonShift(c,Rt,snap){
  const U=HORIZON.up.g;
  for(const g in U){ U[g].s=0; U[g].h=0; U[g].n=0; }
  for(const T of HORIZON.tw){ if(T.gi<0) continue; const U1=U[T.gi]||(U[T.gi]={ v:0, s:0, h:0, n:0 });
    const dx=T.x-c.x, dz=T.z-c.z, d=Math.hypot(dx,dz), E=1+(HORIZON.EX-1)*Math.max(0,Math.min(1,(d-2500)/8000));
    let q=horizonRidge(c,dx/d,dz/d,T.losD)-.002-T.los*E; if(q<0 && T.losD<Rt) q=0;   // blízky kopec je skutočný terén, zakryje ju sám – nadol sa neposúva
    U1.s+=Math.max(-.05,q); U1.h+=T.hid||0; U1.n++; }
  let sum=0, m=0;
  for(const g in U){ const u=U[g], v=u.n? u.s/u.n*Math.min(1,u.h/u.n*8) : 0; u.v= snap? v : u.v+(v-u.v)*.15; sum+=u.v; m++; }
  HORIZON.up.all=m? sum/m : 0;   // bloky elektrárne stoja medzi skupinami veží
}
// silueta veží: smer a vzdialenosť od kamery; k = 0 nablízku (skutočný vzhľad) … 1 z Levíc (zveličené rovnako ako kopce)
// stojí tesne pred koncom hmly (920 m, v lietadle ďalej) – zakryť ju môže len viditeľný terén, nie ten skrytý v hmle (má farbu oblohy)
function horizonTowers(c){
  const Rt=scene.fog? fogFarView()-30 : 920, EX=HORIZON.EX, near=mochNearR();
  if(!HORIZON.pair) horizonPair();
  // zakrytie terénom: dve veže za snímku (lúč má ~200 vzoriek), po presune kamery hneď všetky
  const TW=HORIZON.tw, P=HORIZON.los||(HORIZON.los={ x:1e9, y:0, z:0, i:0 }), all=Math.hypot(P.x-c.x,P.y-c.y,P.z-c.z)>40; P.x=c.x; P.y=c.y; P.z=c.z;
  if(near<1e4) for(let q=all? TW.length : 2;q>0;q--){ const T=TW[P.i=(P.i+1)%TW.length]; T.losT=horizonLos(c,T.x,T.z); T.losD=horizonLos.at; if(all || T.los===undefined) T.los=T.losT; }
  for(const T of HORIZON.tw){ const d=Math.hypot(T.x-c.x,T.z-c.z); if(T.gy===null) T.gy=groundH(T.x,T.z);
    if(near<1e4) T.los+=(T.losT-T.los)*.15;
    T.e0=Math.atan2(T.gy-c.y,d); T.e1=Math.atan2(T.gy+T.hh-c.y,d); T.hid=near<1e4? Math.max(0,Math.min(1,(T.los-T.e0)/(T.e1-T.e0))) : 0; }   // zakrytý podiel výšky
  if(near<1e4) horizonShift(c,Rt,all);
  for(const T of HORIZON.tw){
    const dx=T.x-c.x, dz=T.z-c.z, d=Math.hypot(dx,dz), on=d>=near;   // bližšie kreslí skutočnú vežu mochovce.js
    for(const m of T.o) m.visible=on; for(const sp of T.puffs) sp.visible=on;
    if(!on) continue;
    const e0=T.e0, e1=T.e1, hid=T.hid;
    const k=Math.max(0,Math.min(1,(d-2500)/8000)), E=1+(EX-1)*k, s=Rt/d, sw=s*(1+.4*k), x=c.x+dx*s, z=c.z+dz*s;
    // prstenec kopcov je počítaný z Levíc – inde by rez neležal na nakreslenom hrebeni, preto sa čiastočne zakrytá veža naň posunie
    const up=near<1e4? (T.gi>=0? HORIZON.up.g[T.gi].v : HORIZON.up.all) : 0;
    const Y=e=>c.y+Rt*Math.tan(e*E+up), y=Y(e0), topY=Y(e1), yc=hid>0? Y(T.los) : -1e6, sh=(topY-y)/T.hh;
    T.clip=yc; const vis=hid<1;
    for(const o of T.o){ o.visible=vis; o.position.set(x,y,z); o.scale.set(sw,sh,sw); }
    if(T.gi<0 && hid>0 && vis){ T.o[0].position.y=yc; T.o[0].scale.y=(topY-yc)/T.hh; }   // blok je kváder – stačí ho skrátiť
    for(const sp of T.puffs){ const u=sp.userData, q=(HORIZON.t*.035*u.w+u.ph)%1;   // životnosť obláčika 0…1
      sp.position.set(x+q*q*380*s, topY+q*330*s*1.4, z+q*q*130*s);   // stúpa a vietor ho unáša na východ
      const sz=(70+230*q)*s; sp.scale.set(sz*1.2,sz,1); sp.material.opacity=.85*Math.min(1,q*6)*(1-q); sp.visible=sp.position.y-sz*.3>yc; }
  }
  if(!HORIZON.im) return; let n=0;
  for(const T of HORIZON.imT){ if(!T.o[0].visible) continue; T.o[0].updateMatrix(); for(const im of HORIZON.im) im.setMatrixAt(n,T.o[0].matrix); HORIZON.clip.setX(n,T.clip); n++; }
  HORIZON.clip.needsUpdate=true;
  for(const im of HORIZON.im){ im.count=n; im.visible=n>0; im.instanceMatrix.needsUpdate=true; }
  puffFlush(HORIZON.steam); if(MOCH.steam) puffFlush(MOCH.steam);   // po konečnej polohe kamery
}
// obloha ako detská kresba: usmievavé slniečko a obláčiky nakreslené „voskovkou“ (Sprite mimo hmly, idú s kamerou)
const SKY={ sun:null, clouds:[], t:0 };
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
  const texs=[cloudTexture(true),cloudTexture(false),cloudTexture(false),cloudTexture(true),cloudTexture(false)].map(c=>new THREE.CanvasTexture(c));
  for(let i=0;i<14;i++){ const s=mk(texs[i%texs.length]), w=260+Math.random()*220;
    s.scale.set(w,w/2,1); s.userData={ az:i/14*Math.PI*2+Math.random()*.3, el:(4+Math.random()*10)*Math.PI/180, d:2050+Math.random()*150, sp:.004+Math.random()*.004 };
    SKY.clouds.push(s); }
}
function updateSky(dt){
  if(!SKY.sun) return;
  const c=camera.position; SKY.t+=dt;
  SKY.sun.position.set(c.x+SKY.sunDir.x*2150, c.y+SKY.sunDir.y*2150, c.z+SKY.sunDir.z*2150);
  SKY.sun.material.rotation=Math.sin(SKY.t*.6)*.06;   // jemne sa kolíše
  for(const s of SKY.clouds){ const u=s.userData; u.az+=u.sp*dt;   // obláčiky pomaly plávajú
    s.position.set(c.x+Math.sin(u.az)*Math.cos(u.el)*u.d, c.y+Math.sin(u.el)*u.d, c.z-Math.cos(u.az)*Math.cos(u.el)*u.d); }
}
