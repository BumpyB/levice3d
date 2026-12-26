'use strict';
// Levice 3D – Hummer H2 (procedurálny model): biely s airbrushom (orol, šachovnica, zasnežené hory – podľa fotky)
// alebo celý žltý. Jeden parkuje pred Deska barom, zopár jazdí ako NPC (src/traffic.js).
// Rozmery H2: dĺžka 4,82 m, šírka 2,06 m, výška 2,01 m, rázvor 3,12 m, kolesá ~0,9 m. Predok +z, zem y = 0.
const HUMMER_L=4.82, HUMMER_W=1.98, HUMMER_WR=.45;
const HUMMER_AX=[1.6,-1.52];   // nápravy (z)
// bočný profil karosérie (x = dĺžka od zadku k predku, y = výška), podbehy kolies vyrezané
function hummerProfile(){
  const pts=[[-2.40,.62]], arch=(cx)=>{ const r=.6, cy=.45, a0=Math.asin((.62-cy)/r);
    for(let k=0;k<=14;k++){ const a=Math.PI-a0-(Math.PI-2*a0)*k/14; pts.push([cx+Math.cos(a)*r, cy+Math.sin(a)*r]); } };
  arch(HUMMER_AX[1]); arch(HUMMER_AX[0]);
  pts.push([2.38,.62],[2.41,.95],[2.40,1.29],[1.18,1.37],[.80,1.98],[-2.31,2.0],[-2.40,1.94]);
  return new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1])));
}
// bok auta na plátne: u = (x+2.45)/4,9, v = y/2,1
function hummerLiveryTex(scheme){
  const W=1024, H=440, X=x=>(x+2.45)/4.9*W, Y=y=>(1-y/2.1)*H, S=W/4.9;
  const cv=texCanvas(W,H,g=>{
    let sd=scheme==='eagle'? 7 : 3; const r=()=>{ sd=(sd*16807)%2147483647; return sd/2147483647; };
    const poly=(P,fill)=>{ g.beginPath(); P.forEach(([x,y],i)=>i? g.lineTo(X(x),Y(y)) : g.moveTo(X(x),Y(y))); g.closePath(); g.fillStyle=fill; g.fill(); };
    const base=scheme==='yellow'? '#f2c311' : '#f3f3f1';
    g.fillStyle=base; g.fillRect(0,0,W,H);
    // okná dverí a zadné bočné okno (tmavé sklo s odleskom)
    const glass=P=>{ const gr=g.createLinearGradient(0,Y(1.95),0,Y(1.5)); gr.addColorStop(0,'#2b363e'); gr.addColorStop(1,'#11171b'); poly(P,gr);
      g.save(); g.globalAlpha=.12; poly([[P[0][0]+.1,P[0][1]+.05],[P[0][0]+.3,P[0][1]+.05],[P[0][0]+.55,P[3][1]-.03],[P[0][0]+.35,P[3][1]-.03]],'#fff'); g.restore(); };
    glass([[.06,1.5],[1.0,1.5],[.74,1.92],[.06,1.92]]);
    glass([[-.92,1.5],[-.08,1.5],[-.08,1.92],[-.92,1.92]]);
    if(scheme!=='eagle') glass([[-2.22,1.5],[-1.06,1.5],[-1.06,1.92],[-2.22,1.92]]);
    // škáry dverí a kľučky
    g.strokeStyle='rgba(0,0,0,.35)'; g.lineWidth=2;
    for(const x of [1.04,.0,-.98]){ g.beginPath(); g.moveTo(X(x),Y(1.96)); g.lineTo(X(x),Y(.66)); g.stroke(); }
    g.fillStyle='rgba(30,30,30,.8)'; for(const x of [.12,-.86]) g.fillRect(X(x),Y(1.4),.2*S,.045*S);
    if(scheme!=='eagle') return;
    // --- airbrush: zasnežené hory pozdĺž spodku ---
    const ridge=[[-2.41,1.02],[-2.25,1.12],[-2.05,1.0],[-1.8,1.24],[-1.55,1.08],[-1.3,1.16],[-1.0,.98],[-.7,1.02],[-.4,.86],[-.15,.82],[.15,.76],[.5,.94],[.72,.78],[.98,.66]];
    const mg=g.createLinearGradient(0,Y(1.25),0,Y(.62)); mg.addColorStop(0,'#8796b4'); mg.addColorStop(.5,'#5f7196'); mg.addColorStop(1,'#a8b6cf');
    poly([...ridge,[.98,.6],[-2.41,.6]], mg);
    g.save(); g.beginPath(); ridge.forEach(([x,y],i)=>i? g.lineTo(X(x),Y(y)) : g.moveTo(X(x),Y(y))); g.lineTo(X(.98),Y(.6)); g.lineTo(X(-2.41),Y(.6)); g.closePath(); g.clip();
    for(let k=1;k<ridge.length-1;k++){ const [px,py]=ridge[k]; if(py<ridge[k-1][1] || py<ridge[k+1][1]) continue;   // sneh na vrcholoch
      for(let i=0;i<14;i++){ const dx=(r()-.3)*.4, dy=-r()*.35; g.fillStyle=`rgba(${235+r()*20|0},${240+r()*15|0},255,${.55+r()*.4})`;
        g.beginPath(); g.moveTo(X(px+dx*.2),Y(py+dy*.2)); g.lineTo(X(px+dx+.08),Y(py+dy)); g.lineTo(X(px+dx-.03),Y(py+dy-.05)); g.closePath(); g.fill(); } }
    g.strokeStyle='rgba(40,55,90,.35)'; g.lineWidth=1.5;
    for(let i=0;i<60;i++){ const x=-2.4+r()*3.3, y=.62+r()*.5; g.beginPath(); g.moveTo(X(x),Y(y)); g.lineTo(X(x+.05+r()*.12),Y(y-.08-r()*.15)); g.stroke(); }
    g.restore();
    g.strokeStyle='#4d5f86'; g.lineWidth=3; g.beginPath(); g.moveTo(X(-2.41),Y(.64)); g.lineTo(X(.98),Y(.64)); g.stroke();
    // --- perie orla (hnedé, dozadu) cez zadné bočné okno ---
    g.save(); g.beginPath(); g.moveTo(X(-2.41),Y(2.0)); g.lineTo(X(-.5),Y(2.0)); g.lineTo(X(-.5),Y(1.3)); g.bezierCurveTo(X(-1.0),Y(1.05),X(-1.8),Y(1.25),X(-2.41),Y(1.0)); g.closePath(); g.clip();
    g.fillStyle='#2e1a10'; g.fillRect(X(-2.45),Y(2.05),X(-.4)-X(-2.45),Y(.95)-Y(2.05));
    for(let i=0;i<520;i++){ const x=-2.4+r()*1.95, y=1.0+r()*1.0, L=(.1+r()*.16)*S, a=Math.PI+(-.35+r()*.5);
      const t=r(), col=t<.45? '#4a2a18' : t<.75? '#6e3f24' : t<.93? '#9a6038' : '#d8c8b8';
      g.save(); g.translate(X(x),Y(y)); g.rotate(a); g.fillStyle=col; g.beginPath(); g.ellipse(L/2,0,L/2,L*.16,0,0,Math.PI*2); g.fill();
      g.strokeStyle='rgba(20,10,5,.35)'; g.lineWidth=1; g.beginPath(); g.moveTo(0,0); g.lineTo(L,0); g.stroke(); g.restore(); }
    g.restore();
    // svetlý slovenský dvojkríž v perí (dolné rameno dlhšie, konce ramien mierne rozšírené), cez neho jemné perie
    const cx0=-1.5, bw=.085, cross=[[1.565,.25],[1.335,.39]];
    g.save(); g.beginPath(); g.rect(X(cx0-bw),Y(1.84),2*bw*S,(1.84-1.04)*S);
    for(const [cy,hw] of cross){ const t=.055, f=.02; g.moveTo(X(cx0-hw),Y(cy+t+f)); g.lineTo(X(cx0-hw+.06),Y(cy+t)); g.lineTo(X(cx0+hw-.06),Y(cy+t)); g.lineTo(X(cx0+hw),Y(cy+t+f));
      g.lineTo(X(cx0+hw),Y(cy-t-f)); g.lineTo(X(cx0+hw-.06),Y(cy-t)); g.lineTo(X(cx0-hw+.06),Y(cy-t)); g.lineTo(X(cx0-hw),Y(cy-t-f)); g.closePath(); }
    g.clip('nonzero');
    const cg=g.createLinearGradient(0,Y(1.84),0,Y(1.04)); cg.addColorStop(0,'rgba(245,240,234,.95)'); cg.addColorStop(1,'rgba(222,216,210,.9)');
    g.fillStyle=cg; g.fillRect(X(cx0-.5),Y(1.9),1*S,.9*S);
    for(let i=0;i<120;i++){ const x=cx0-.42+r()*.84, y=1.04+r()*.8, L=(.08+r()*.14)*S, a=Math.PI+(-.35+r()*.5);   // perie presvitá (ako na fotke)
      g.save(); g.translate(X(x),Y(y)); g.rotate(a); g.fillStyle=r()<.5? 'rgba(120,80,50,.18)' : 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(L/2,0,L/2,L*.14,0,0,Math.PI*2); g.fill(); g.restore(); }
    g.restore();
    // --- hlava orla skalného (tmavohnedá, zlatohnedý zátylok), pozerá dopredu ---
    const hx=-.66, hy=1.64;
    const hg=g.createRadialGradient(X(hx+.05),Y(hy-.05),4,X(hx),Y(hy),.55*S); hg.addColorStop(0,'#5e3d26'); hg.addColorStop(.6,'#46291a'); hg.addColorStop(1,'rgba(58,36,20,0)');
    g.fillStyle=hg; g.beginPath(); g.ellipse(X(hx-.12),Y(hy-.02),.52*S,.36*S,-.15,0,Math.PI*2); g.fill();
    g.filter='blur(5px)'; g.fillStyle='#7a5030'; g.beginPath(); g.ellipse(X(hx-.08),Y(hy+.02),.46*S,.3*S,-.1,0,Math.PI*2); g.fill(); g.filter='none';   // plná hlava (veľká ako na fotke)
    for(let i=0;i<260;i++){ const a=r()*Math.PI*2, d=.06+r()*.42, x=hx-.14+Math.cos(a)*d*1.2, y=hy+Math.sin(a)*d*.75;   // perie hlavy
      if(x>hx+.22) continue; const nape=x<hx-.15 && y>hy-.05, t=r();
      const col= nape? (t<.5? '#c99050' : t<.8? '#e2b36a' : '#8a5a30') : (t<.45? '#8a5c36' : t<.75? '#5a3820' : t<.93? '#b58250' : '#e8dccb');
      g.strokeStyle=col; g.globalAlpha=.75; g.lineWidth=2;
      g.beginPath(); g.moveTo(X(x),Y(y)); g.lineTo(X(x-.06-r()*.07),Y(y-.015+r()*.02)); g.stroke(); }
    g.globalAlpha=1;
    // zobák: žltý ozobok a kútik, sivý zahnutý hák s tmavou špičkou
    g.fillStyle='#e9b52a'; g.beginPath(); g.moveTo(X(-.47),Y(1.72)); g.lineTo(X(-.36),Y(1.73)); g.lineTo(X(-.35),Y(1.6)); g.lineTo(X(-.48),Y(1.58)); g.closePath(); g.fill();
    const bk=g.createLinearGradient(X(-.36),0,X(-.12),0); bk.addColorStop(0,'#77777a'); bk.addColorStop(.7,'#4b4b4f'); bk.addColorStop(1,'#222225');
    g.fillStyle=bk; g.beginPath(); g.moveTo(X(-.37),Y(1.735)); g.bezierCurveTo(X(-.24),Y(1.74),X(-.12),Y(1.66),X(-.12),Y(1.5));
    g.bezierCurveTo(X(-.15),Y(1.46),X(-.18),Y(1.5),X(-.2),Y(1.53)); g.bezierCurveTo(X(-.26),Y(1.56),X(-.32),Y(1.57),X(-.37),Y(1.58)); g.closePath(); g.fill();
    g.strokeStyle='rgba(255,255,255,.25)'; g.lineWidth=2; g.beginPath(); g.moveTo(X(-.34),Y(1.72)); g.bezierCurveTo(X(-.24),Y(1.72),X(-.16),Y(1.66),X(-.14),Y(1.56)); g.stroke();
    g.strokeStyle='#e3b23a'; g.lineWidth=3; g.beginPath(); g.moveTo(X(-.62),Y(1.57)); g.bezierCurveTo(X(-.48),Y(1.585),X(-.3),Y(1.575),X(-.2),Y(1.535)); g.stroke();   // žltý kútik zobáka až pod oko
    g.fillStyle='#2a1c10'; g.beginPath(); g.ellipse(X(-.42),Y(1.68),.018*S,.01*S,0,0,Math.PI*2); g.fill();   // nozdra
    // oko: jantárové s čiernou zrenicou, tmavý previs obočia
    g.fillStyle='#24160c'; g.beginPath(); g.ellipse(X(-.6),Y(1.665),.055*S,.045*S,0,0,Math.PI*2); g.fill();
    g.fillStyle='#c98f22'; g.beginPath(); g.arc(X(-.6),Y(1.655),.04*S,0,Math.PI*2); g.fill();
    g.fillStyle='#111'; g.beginPath(); g.arc(X(-.595),Y(1.655),.019*S,0,Math.PI*2); g.fill();
    g.fillStyle='#fff'; g.beginPath(); g.arc(X(-.585),Y(1.666),.006*S,0,Math.PI*2); g.fill();
    g.fillStyle='#2e1d10'; g.beginPath(); g.moveTo(X(-.72),Y(1.73)); g.quadraticCurveTo(X(-.6),Y(1.735),X(-.5),Y(1.69)); g.lineTo(X(-.55),Y(1.695)); g.quadraticCurveTo(X(-.62),Y(1.71),X(-.72),Y(1.7)); g.closePath(); g.fill();
  });
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  t.repeat.set(1/4.9,1/2.1); t.offset.set(2.45/4.9,0);   // UV bočnice = súradnice tvaru v metroch
  return t;
}
// bok kolesa (veko valca): vysoká pneumatika (off-road) a malý disk s 8 otvormi podľa fotky – disk ~56 % priemeru
function hummerRimTex(col){
  const cv=texCanvas(128,128,g=>{ g.fillStyle='#161617'; g.fillRect(0,0,128,128);
    g.fillStyle='#202123'; g.beginPath(); g.arc(64,64,63,0,Math.PI*2); g.fill();   // bok pneumatiky
    g.strokeStyle='rgba(255,255,255,.05)'; g.lineWidth=2; for(const r of [56,47,41]){ g.beginPath(); g.arc(64,64,r,0,Math.PI*2); g.stroke(); }
    g.fillStyle='#0e0e0f'; g.beginPath(); g.arc(64,64,37.5,0,Math.PI*2); g.fill();   // tieň pri ráfiku
    g.fillStyle=col; g.beginPath(); g.arc(64,64,36,0,Math.PI*2); g.fill();
    g.strokeStyle='rgba(0,0,0,.22)'; g.lineWidth=1.5; g.beginPath(); g.arc(64,64,32,0,Math.PI*2); g.stroke();
    g.fillStyle='#242424'; for(let k=0;k<8;k++){ const a=(k+.5)/8*Math.PI*2; g.save(); g.translate(64+Math.cos(a)*23,64+Math.sin(a)*23); g.rotate(a);
      g.beginPath(); g.moveTo(-4,-4.5); g.lineTo(4,-6); g.lineTo(4,6); g.lineTo(-4,4.5); g.closePath(); g.fill(); g.restore(); }
    g.fillStyle='rgba(0,0,0,.18)'; g.beginPath(); g.arc(64,64,14,0,Math.PI*2); g.fill();
    g.fillStyle=col; g.beginPath(); g.arc(64,64,12.5,0,Math.PI*2); g.fill();   // stredové veko s logom
    g.strokeStyle='rgba(0,0,0,.3)'; g.lineWidth=2; g.beginPath(); g.arc(64,64,6,.6,Math.PI*2-.2); g.stroke(); });
  return new THREE.CanvasTexture(cv);
}
function buildHummerModel(scheme){
  const yellow=scheme==='yellow', bodyHex=yellow? 0xf2c311 : 0xf3f3f1;
  const g=new THREE.Group(), body=new THREE.Group(); g.add(body);
  const paint=new THREE.MeshPhongMaterial({ color:bodyHex, specular:0x555555, shininess:60 });
  const side=new THREE.MeshPhongMaterial({ map:hummerLiveryTex(scheme), specular:0x555555, shininess:60 });
  const black=new THREE.MeshLambertMaterial({ color:0x1c1d1f }), dark=new THREE.MeshLambertMaterial({ color:0x2c2e31 });
  const chrome=new THREE.MeshPhongMaterial({ color:0xc9ced4, specular:0xffffff, shininess:110 });
  const glassM=new THREE.MeshPhongMaterial({ color:0x162026, specular:0xaab4bc, shininess:120 }); glassM.name='glass';
  const head=new THREE.MeshPhongMaterial({ color:0xeef3f6, specular:0xffffff, shininess:120, emissive:0xfff4d8, emissiveIntensity:0 });
  const tail=new THREE.MeshPhongMaterial({ color:0xb3121c, specular:0xff9a9a, shininess:90, emissive:0xff1010, emissiveIntensity:.12 });
  const amber=new THREE.MeshPhongMaterial({ color:0xff8a00, emissive:0xff7a00, emissiveIntensity:.25 });
  const box=(w,h,d,mat,x,y,z,par)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); (par||body).add(m); return m; };
  // karoséria: profil vytiahnutý na šírku, bočnice s polepom (skupina 0), ostatné plochy lak (skupina 1)
  const geo=new THREE.ExtrudeGeometry(hummerProfile(), { depth:HUMMER_W, bevelEnabled:false, curveSegments:4 });
  geo.rotateY(-Math.PI/2); geo.translate(HUMMER_W/2,0,0);   // x tvaru → z modelu (predok +z), šírka v x
  const shell=new THREE.Mesh(geo,[side,paint]); body.add(shell);
  // čelné a zadné sklo (H2 má takmer zvislé čelné sklo)
  { const a={y:1.37,z:1.15}, b={y:1.96,z:.82}, len=Math.hypot(b.y-a.y,b.z-a.z);
    const ws=new THREE.Mesh(new THREE.PlaneGeometry(1.78,len-.06),glassM); ws.position.set(0,(a.y+b.y)/2,(a.z+b.z)/2+.012);
    ws.rotation.x=-Math.atan2(a.z-b.z,b.y-a.y); body.add(ws); }
  box(1.62,.46,.02,glassM,0,1.68,-2.405);
  // predná maska: mriežka so zvislými priečkami, hranaté svetlomety s okrúhlymi svetlami, smerovky
  box(1.1,.3,.03,black,0,1.12,2.405);
  for(let k=-3;k<=3;k++) box(.07,.3,.04,yellow? paint : chrome,k*.15,1.12,2.415);
  for(const s of [-1,1]){ box(.36,.26,.04,black,s*.76,1.12,2.405);
    const hl=new THREE.Mesh(new THREE.CircleGeometry(.09,16),head); hl.position.set(s*.7,1.12,2.428); body.add(hl);
    const hl2=new THREE.Mesh(new THREE.CircleGeometry(.06,14),head); hl2.position.set(s*.86,1.12,2.428); body.add(hl2);
    box(.14,.06,.03,amber,s*.78,.97,2.41);
    box(.1,.36,.05,tail,s*.93,1.18,-2.415);                                   // zvislé koncové svetlá
    box(.06,.2,.24,black,s*1.07,1.55,.72);                                    // spätné zrkadlá
    box(.16,.04,.04,black,s*1.0,1.55,.8);
    // nášľapné rúry (chróm) medzi kolesami
    for(const [y,dz] of [[.5,1.05],[.43,.92]]){ const t=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,2.3,10),chrome); t.rotation.x=Math.PI/2; t.position.set(s*dz,y,.04); body.add(t); }
    box(.16,.03,2.2,dark,s*.98,.47,.04);
    // strešné nosiče
    box(.05,.05,3.0,dark,s*.78,2.03,-.75);
  }
  // nárazníky, spodok, oranžové obrysové svetlá na streche (vpredu 5, vzadu 3)
  box(2.0,.3,.16,paint,0,.74,2.45); box(1.9,.14,.14,black,0,.55,2.44);
  box(2.0,.32,.14,paint,0,.74,-2.44); box(1.9,.12,.12,black,0,.55,-2.43);
  box(1.6,.3,4.3,black,0,.5,0);
  for(let k=-2;k<=2;k++) box(.1,.05,.06,amber,k*.22,2.025,.74);
  for(let k=-1;k<=1;k++) box(.1,.05,.06,amber,k*.22,2.025,-2.28);
  // rezervné koleso na zadných dverách
  const tireM=new THREE.MeshLambertMaterial({ color:0x1d1e20 }), rimM=new THREE.MeshLambertMaterial({ map:hummerRimTex(yellow? '#2a2a2a' : '#f2f2f0') });
  { const sp=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.28,22),[tireM,tireM,rimM]); sp.rotation.x=Math.PI/2; sp.position.set(.28,1.12,-2.6); body.add(sp); }
  // kolesá: uzol natáčania (y) → otáčanie (x), ako modely áut
  const wheels=[], steer=[];
  for(const z of HUMMER_AX) for(const s of [-1,1]){
    const node=new THREE.Group(), spin=new THREE.Group(); node.position.set(s*.86,HUMMER_WR,z); node.add(spin); g.add(node);
    const t=new THREE.Mesh(new THREE.CylinderGeometry(HUMMER_WR,HUMMER_WR,.33,22),[tireM, s<0? rimM : tireM, s>0? rimM : tireM]); t.rotation.z=Math.PI/2; spin.add(t);
    wheels.push(spin); if(z>0) steer.push(node); }
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  // bočné okná sú namaľované v polepe (hummerLiveryTex) – pri náraze ich nahradia skryté tabule skla
  const win=[[[.06,1.5],[1.0,1.5],[.74,1.92],[.06,1.92]],[[-.92,1.5],[-.08,1.5],[-.08,1.92],[-.92,1.92]]]; if(scheme!=='eagle') win.push([[-2.22,1.5],[-1.06,1.5],[-1.06,1.92],[-2.22,1.92]]);
  for(const s of [-1,1]) dmgPane(body,dmgPaneGeo(win.map(q=>q.map(([z,y])=>[s*(HUMMER_W/2+.012),y,z]))),0x1a2329);
  dmgMark(g,'m',false,wheels);
  return { g, wheels, steer, paint, tail, head, wr:HUMMER_WR, hl:HUMMER_L/2+.08, hw:1.02 };
}
// parkovacie miesto pred Deska barom: okraj cesty pred terasou, auto pozdĺž cesty
function hummerDeskaSpot(){
  if(typeof DESKA_FRAME==='undefined' || !DESKA_FRAME) return null;
  const { P, nx, nz }=DESKA_FRAME, c=P(4,0);
  // najbližšia cesta smerom k ceste (normála baru)
  let best=null, bd=40;
  for(let s=0;s<40;s+=1){ const x=c.x+nx*s, z=c.z+nz*s;
    for(const sg of WORLD.roadGrid.query(x,z,[])){ if(!sg.road || (RANK[sg.road.hw]??9)>7) continue;
      const q=segClosest(x,z,sg.ax,sg.az,sg.bx,sg.bz); if(q.d<1.5 && s<bd){ bd=s; best=sg; } } }
  if(!best) return null;
  const q=segClosest(c.x,c.z,best.ax,best.az,best.bx,best.bz), d=Math.hypot(q.x-c.x,q.z-c.z)||1;
  const ox=(c.x-q.x)/d, oz=(c.z-q.z)/d, hw=roadHW(best.road)||3;
  const off=Math.min(d-1.6, hw+.3);   // napoly na obrubníku – v pruhu nezavadzia NPC autám, od steny baru ~1,5 m
  const x=q.x+ox*off, z=q.z+oz*off; let h=Math.atan2(best.bz-best.az,best.bx-best.ax);
  // smer jazdy po pravej strane: pravá strana od smeru má byť bar
  if((-Math.sin(h))*ox+Math.cos(h)*oz<0) h+=Math.PI;
  return { x, z, h };
}
