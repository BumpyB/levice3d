'use strict';
// ================================================================
//  McDonald's pri čerpacej stanici Tesco (Turecký rad) podľa piatich fotiek: hnedé lamely a tmavosivé skosené panely nad stenami,
//  terasa s markízami a hracou vežou na východnej strane, drive na južnej, prístavba vzadu, stĺp s logom.
//  V OSM ešte nie je. Poloha je dopočítaná z uhlov na fotke od cesty (presnosť niekoľko metrov) a posunutá tak, aby sa vošla medzi
//  pumpu a parkovisko; rozmery podľa výšky dverí (zadná stena 12,5 m). Odhad: dĺžka 25 m, rozloženie stolov, poloha stĺpa s logom.
//  Volania v main.js: mcdPatchRoads() pred buildWorld(), mcdMark() po fuelMark(), mcdClear() po tilesInit(), mcdBuild() v staticBuild().
// ================================================================
const MCD={ x0:-185, x1:-160, z0:-706, z1:-693.5, F:0, b:null, H:5.3 };
// prestavba posunula príjazd k pumpe a skrátila uličky parkoviska: staré body ciest v OSM → nové (herné metre)
const MCD_ROADS=[[-153.9,-702.4,-147,-702.4],[-153.7,-691,-147,-690.4],[-153.7,-693,-147,-693],[-154.1,-712.5,-148.5,-712.5],[-162.1,-691.9,-162,-690.4],[-202.7,-691.1,-202.7,-690.6],[-169.8,-699.2,-169.8,-712],[-185.9,-698.8,-185.9,-712]];
function mcdPatchRoads(osm){
  const inv=(x,z)=>({ lat:CENTER.lat-z/M_LAT, lon:CENTER.lon+x/M_LON }); let n=0;
  for(const e of osm.elements){ if(!e.tags || !e.tags.highway || !e.geometry) continue;
    e.geometry.forEach((g,i)=>{ const p=project(g.lat,g.lon); if(p.x<-205 || p.x>-150 || p.z<-715 || p.z>-688) return; for(const [x,z,a,c] of MCD_ROADS) if(Math.hypot(p.x-x,p.z-z)<.7){ e.geometry[i]=inv(a,c); n++; break; } });
    if(e.id===1369239821) e.geometry.unshift(inv(-147,-690.4)); }            // pruh drive popri južnej stene
  return n; }
function mcdMark(){
  const M=MCD, pts=namCcw([[M.x0,M.z0],[M.x1,M.z0],[M.x1,M.z1],[M.x0,M.z1]].map(p=>({ x:p[0], z:p[1] }))); let g=-1e9;
  for(let x=M.x0;x<=M.x1+7;x+=4) for(let z=M.z0;z<=M.z1;z+=4) g=Math.max(g,groundH(x,z)); M.F=g+.1;
  const b=M.b={ pts, shopPts:pts, cx:(M.x0+M.x1)/2, cz:(M.z0+M.z1)/2, area:312, levels:1, lv:1, kind:'retail', name:"McDonald's", historic:null, type:'house', id:'mcdonald', custom:'mcdonald', namSigns:true, yT:M.F+M.H, rad:14.5 }; b.obb=footprintOBB(pts,b.area);
  WORLD.buildings.push(b); for(let x=M.x0;x<=M.x1;x+=8) for(const z of [M.z0,M.z1]) WORLD.bldGrid.add(x,z,b);
  for(const q of WORLD.buildings) if(q!==b && /^lls/.test(String(q.id)) && !q.custom && q.cx>M.x0-8 && q.cx<M.x1+9 && q.cz>M.z0-1 && q.cz<M.z1+2){ q.custom='mcd-old'; q.noRender=true; q.ghost=true; } }
function mcdClear(){ for(let x=-193;x<=-147;x+=5) for(let z=-708;z<=-688;z+=5) artClear(x,z,3.6); artClear(-137,-716.5,3); }

function mcdLogo(kind){ return (g,W,H)=>{ g.clearRect(0,0,W,H);
  if(kind==='text'){ g.textAlign='center'; g.textBaseline='middle'; shFit(g,"McDonald's",W*.97,H*.95,'900','"Helvetica Neue", Arial, sans-serif'); g.fillStyle='#fbfbf8'; g.fillText("McDonald's",W/2,H*.53,W*.98); return; }
  if(kind==='cube'){ g.fillStyle='#2e3a35'; g.fillRect(0,0,W,H); }
  const m=kind==='cube'? .16 : .03, w=W*(1-2*m), x=W*m, y0=H*(1-m), y1=H*m; g.strokeStyle='#ffbc0d'; g.lineCap='butt';   // dva oblúky: hrubší driek, tenší vrchol
  for(const s of [0,1]){ const cx=x+w*(.28+s*.44); g.fillStyle='#ffbc0d'; g.beginPath(); g.moveTo(cx-w*.28,y0); g.bezierCurveTo(cx-w*.26,y1-H*.06,cx+w*.24,y1-H*.06,cx+w*.27,y0-(s?0:H*.06)); g.lineTo(cx+w*.13,y0-(s?0:H*.06)); g.bezierCurveTo(cx+w*.1,y1+H*.12,cx-w*.12,y1+H*.12,cx-w*.14,y0); g.closePath(); g.fill(); } }; }

function mcdBuild(){
  const C=MCD; if(!C.b) return; const F=C.F, H=C.H, M=shopMats(), P=(x,z)=>({ x, z }), mat=(c,o)=>new THREE.MeshLambertMaterial(Object.assign({ color:c },o));
  const wood=mat(0x7d4a31), woodL=mat(0x8c5538), dark=mat(0x48504f,{ side:THREE.DoubleSide }), darkL=mat(0x7c8886,{ side:THREE.DoubleSide }), white=mat(0xe8ebea,{ side:THREE.DoubleSide }), blk=mat(0x2b2f30), grey=mat(0x9ba1a5), plinth=mat(0x5d5a58), steel=mat(0xb4babd), cream=mat(0xe3cd9f,{ side:THREE.DoubleSide });
  const YB=Math.min(groundH(C.x0,C.z0),groundH(C.x1,C.z0),groundH(C.x0,C.z1),groundH(C.x1,C.z1))-.5;
  // stena: dole kameň, nad ním drevené panely; paint = okná
  const side=(l,r,paint,stone)=>{ const f=biedFrame(l,r); facadeWall(f.r,f.l,YB,F+H,30,(g,W,Hh,sx,R,sy)=>{ const at=shMeter(g,R,sx,sy); g.fillStyle='#7a4630'; g.fillRect(0,0,W,Hh); const q=artRnd(5); for(let y=0;y<Hh;y+=3){ g.fillStyle=q()<.5?'rgba(40,15,5,.10)':'rgba(255,200,150,.06)'; g.fillRect(0,y,W,1.5); }
      for(let u=0;u<f.L;u+=2.5) at(u,YB,.03,F+H-YB,'#3a2217'); at(0,F+2.55,f.L,.06,'#2e2b2a'); at(0,F+.35,f.L,.75,'#9b9790'); g.fillStyle='rgba(60,58,55,.35)'; for(let y=.35;y<1.1;y+=.19) g.fillRect(0,R(F+y),W,1); at(0,YB,f.L,F+.35-YB,'#5d5a58');
      if(paint) paint((u,w,y0,y1)=>{ const x=u*sx,y=R(F+y1),ww=w*sx,h=(y1-y0)*sy,gr=g.createLinearGradient(x,y,x+ww*.5,y+h); gr.addColorStop(0,'#5e6e78'); gr.addColorStop(1,'#23292d'); g.fillStyle='#22282a'; g.fillRect(x-2,y-2,ww+4,h+4); g.fillStyle=gr; g.fillRect(x,y,ww,h); facWinMark(g,x,y,ww,h,true); },at,g,sx,R,sy); });
    return Object.assign(biedKit(f,F),{ f }); };
  // profil prevesu: horný panel mierne von, dolný výrazne; body [z, y]
  const PR=[[.35,5.6],[.72,4.15],[1.85,3.3]], strip=(K,m,u0,u1,a,c,t0,t1)=>{ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([u0+t0,c[1],c[0], u1-t1,c[1],c[0], u1,a[1],a[0], u0+t0,c[1],c[0], u1,a[1],a[0], u0,a[1],a[0]],3)); g.computeVertexNormals(); K.add(g,m,0,0,0); };
  const panel=(K,u0,u1,m0,m1)=>{ strip(K,m0||dark,u0,u1,PR[0],PR[1],0,0); strip(K,m1||darkL,u0,u1,PR[1],PR[2],0,0); K.box(dark,u0,u1,3.22,3.3,0,1.85);
    for(const u of [u0,u1]){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([u,5.6,0, u,5.6,.35, u,4.15,.72, u,5.6,0, u,4.15,.72, u,3.3,1.85, u,5.6,0, u,3.3,1.85, u,3.3,0],3)); g.computeVertexNormals(); K.add(g,dark,0,0,0); } };
  const slats=(K,u0,u1)=>{ for(const [a,c,n] of [[PR[0],PR[1],9],[PR[1],PR[2],9]]){ const ang=Math.atan2(c[0]-a[0],a[1]-c[1]); for(let i=0;i<n;i++){ const t=(i+.5)/n, o=K.box(wood,u0,u1,-.05,.05,-.025,.025); o.position.y=a[1]+(c[1]-a[1])*t; o.position.z=a[0]+(c[0]-a[0])*t; o.rotation.x=-ang; }
      const k=Math.max(1,Math.round((u1-u0)/1.55)), l=Math.hypot(c[0]-a[0],c[1]-a[1]); for(let i=0;i<=k;i++){ const u=u0+(u1-u0)*i/k, o=K.box(woodL,u-.05,u+.05,-l/2,l/2,-.09,.09); o.position.y=(a[1]+c[1])/2; o.position.z=(a[0]+c[0])/2; o.rotation.x=-ang; } }
    K.box(blk,u0,u1,3.5,5.25,0,.05); for(let u=u0;u<=u1+.01;u+=(u1-u0)/Math.max(1,Math.round((u1-u0)/3.1))) K.box(woodL,u-.05,u+.05,3.25,3.37,0,1.85); };
  const ribs=(K,u0,u1)=>{ K.box(wood,u0,u1,-.2,H+.05,0,.12); for(let u=u0+.06;u<u1;u+=.24) K.box(woodL,u-.05,u+.05,-.2,H+.05,.12,.24); };
  const stone=mat(0x9b9790), stripe=(K,u)=>{ strip(K,white,u-.8,u+.8,[PR[0][0]+.02,PR[0][1]+.02],[PR[1][0]+.03,PR[1][1]],0,0); strip(K,white,u-.8,u+.8,[PR[1][0]+.03,PR[1][1]],[PR[2][0]+.03,PR[2][1]+.01],0,0); vinSign(K,mcdLogo('m'),u,4.75,.78,1.05,1.05,true); };
  const text=(K,u,w)=>vinSign(K,mcdLogo('text'),u,4.72,.86,w,w*.19,true);

  // východ: priečelie s terasou; sever: parkovisko; západ: zadná stena; juh: drive
  const E=side(P(C.x1,C.z1),P(C.x1,C.z0),(gl)=>{ for(let u=1.9;u<11.9;u+=1.65){ gl(u,1.58,.08,2.35); gl(u,1.58,2.42,3.2); } }), N=side(P(C.x1,C.z0),P(C.x0,C.z0),gl=>{ for(let u=.9;u<8.5;u+=1.65){ gl(u,1.58,.1,2.35); gl(u,1.58,2.42,3.2); } gl(19.3,1,.6,2.5); });
  const Wt=side(P(C.x0,C.z0),P(C.x0,C.z1),(gl,at)=>{ at(4.6,F,1.05,2.15,'#34393c'); at(6,F,1,2.15,'#2f3437'); }), S=side(P(C.x0,C.z1),P(C.x1,C.z1),(gl,at,g,sx,R,sy)=>{ at(2,YB,21.5,F+3.3-YB,'#2f3536'); gl(4.2,1.5,1,2.3); gl(11.6,1.6,1,2.3); for(let u=16;u<23;u+=1.7) gl(u,1.6,.5,2.6);
      g.textAlign='center'; g.textBaseline='middle'; for(const [t,u,c,k] of [['PLATBA',2.9,'#f0c020','#23282a'],['VÝDAJ',10.3,'#2f7a4a','#ffffff']]){ at(u-.35,F+.5,.7,2.3,c); g.save(); g.translate(u*sx,R(F+1.65)); g.rotate(-Math.PI/2); shFit(g,t,2*sy,.42*sx,'800'); g.fillStyle=k; g.fillText(t,0,0); g.restore(); } });
  ribs(E,0,1.6); slats(E,1.6,12.1); vinSign(E,mcdLogo('m'),3.4,4.8,1,1.5,1.4,true); text(E,7.6,4.6);
  for(let u=1.9;u<12;u+=1.65) E.box(blk,u-.06,u+.02,0,3.25,0,.09); E.box(blk,1.85,12.1,2.33,2.44,0,.1);
  panel(N,.3,5.8); stripe(N,2.6); slats(N,5.9,11.4); panel(N,11.5,17); text(N,14.3,4.4); slats(N,17.1,22.8); ribs(N,22.9,25.1);
  ribs(Wt,0,2); panel(Wt,1.7,11.2); text(Wt,6.4,4.7); Wt.box(stone,11.2,12.55,-.2,H,0,.18);
  S.box(stone,-.05,2,-.2,H,0,.18); panel(S,2.1,8.4); stripe(S,6.3); slats(S,8.5,14.3); panel(S,14.4,23.2); stripe(S,16.6); stripe(S,20.6); ribs(S,23.3,25.05);
  Wt.box(grey,6.9,12.4,.4,3.3,.2,6.6); Wt.box(plinth,6.87,12.43,-.6,.4,.2,6.63); Wt.box(M.white,6.75,12.55,3.3,3.38,.1,6.75); Wt.box(blk,7.1,7.2,.1,3.3,6.6,6.7);
  Wt.box(mat(0x4d2a20),5.2,6.4,.15,1.35,.9,1.9);
  { const p=biedPt(Wt.f,9.65,3.4); artBarrier(p.x,p.z,6.6,5.6,0,'mcd-pristavba',F+3.4); }
  flatRoof(C.b.pts,F+H-.3,0x54595a); shRoofGear({ shopPts:C.b.pts },F+H-.3,6);

  // terasa: dlažba, červená guma pri hracej veži, markízy, stoly, drevené stĺpiky
  const f=E.f; biedPave(f,[[-.4,0],[-.4,6.6],[14.2,6.6],[14.2,0]],3); biedPave(f,[[6.7,2.9],[6.7,6.2],[13.6,6.2],[13.6,2.9]],0,mat(0xa8443a),.1);
  const seat=(u,z)=>{ E.box(woodL,u-.75,u+.75,.72,.78,z-.4,z+.4); E.box(blk,u-.05,u+.05,.05,.72,z-.05,z+.05); for(const s of [-.8,.8]){ E.box(woodL,u-.75,u+.75,.42,.48,z+s-.18,z+s+.18); for(const q of [-.7,.7]) E.box(woodL,u+q-.03,u+q+.03,.05,.42,z+s-.18,z+s+.18); } };
  for(const [u,z] of [[1.2,2],[3.6,2],[1.2,4.6],[3.6,4.6]]) seat(u,z);
  for(const u of [0,2.6,5.2]){ E.box(blk,u-.06,u+.06,0,3.1,5.9,6.05); E.box(blk,u-.05,u+.05,3,3.1,.6,6.05); }
  for(const u0 of [.05,2.65]){ const pos=[], idx=[]; for(let i=0;i<=8;i++){ const t=i/8; for(const u of [u0,u0+2.5]) pos.push(u,2.95+Math.sin(t*Math.PI)*.28,.7+t*5.2); if(i<8){ const k=i*2; idx.push(k,k+2,k+1,k+1,k+2,k+3); } } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); E.add(g,cream,0,0,0); }
  for(let u=-.2;u<=14.2;u+=2.4){ E.add(new THREE.CylinderGeometry(.09,.09,1.6,8),woodL,u,1,6.4); E.add(new THREE.CylinderGeometry(.11,.11,.3,8),blk,u,.15,6.4); }
  // hracia veža: hliníkový rám, žlté tabule s kruhmi, oblúková strecha, červený tobogan
  const tx0=8.6, tx1=11.8, tz0=3.1, tz1=5.7; for(const u of [tx0,(tx0+tx1)/2,tx1]) for(const z of [tz0,tz1]) E.add(new THREE.CylinderGeometry(.05,.05,5.9,8),steel,u,2.95,z);
  for(const y of [.4,1.9,3.3,4.6,5.85]){ for(const z of [tz0,tz1]) E.box(steel,tx0,tx1,y-.04,y+.04,z-.04,z+.04); for(const u of [tx0,tx1]) E.box(steel,u-.04,u+.04,y-.04,y+.04,tz0,tz1); }
  const pl=new THREE.CanvasTexture(texCanvas(256,440,(g,W,Hh)=>{ g.fillStyle='#e2a828'; g.fillRect(0,0,W,Hh); g.fillStyle='rgba(60,66,62,.8)'; g.fillRect(0,Hh*.24,W/2,Hh*.24); g.fillRect(W/2,Hh*.24,W/2,Hh*.38); g.fillStyle='#4b6b57'; g.beginPath(); g.moveTo(W,Hh*.24); g.lineTo(W,Hh*.4); g.lineTo(W*.62,Hh*.6); g.lineTo(W*.55,Hh*.5); g.fill();
    const c=(x,y,r,col,w)=>{ g.beginPath(); g.arc(x*W,y*Hh,r*W,0,7); if(w){ g.strokeStyle=col; g.lineWidth=w; g.stroke(); } else { g.fillStyle=col; g.fill(); } }; c(.18,.17,.09,'#fff'); c(.18,.17,.12,'#fff',2); c(.7,.08,.06,'#fff'); c(.7,.08,.085,'#fff',2); c(.75,.27,.2,'#fff',10); g.fillStyle='rgba(60,66,62,1)'; c(.75,.5,.17,'#c4202c',9); c(.22,.66,.24,'#fff',8); g.strokeStyle='#c4202c'; g.lineWidth=8; g.beginPath(); g.arc(W*.2,Hh*.6,W*.14,.5,2.4); g.stroke(); g.fillStyle='#c9ced0'; g.fillRect(W/2-3,0,6,Hh); for(const y of [.24,.48,.76]) g.fillRect(0,y*Hh,W,5); })), pm=new THREE.MeshLambertMaterial({ map:pl, side:THREE.DoubleSide });
  for(const [u,z,w,r] of [[(tx0+tx1)/2,tz1+.02,tx1-tx0,0],[(tx0+tx1)/2,tz0-.02,tx1-tx0,Math.PI],[tx0-.02,(tz0+tz1)/2,tz1-tz0,-Math.PI/2],[tx1+.02,(tz0+tz1)/2,tz1-tz0,Math.PI/2]]) E.add(new THREE.PlaneGeometry(w,5.4),pm,u,3.15,z).rotation.y=r;
  { const pos=[], idx=[]; for(let i=0;i<=12;i++){ const t=i/12; for(const z of [tz0-.9,tz1+.9]) pos.push(tx0-.9+(tx1-tx0+1.8)*t,5.35+Math.sin(t*Math.PI)*1.25,z); if(i<12){ const k=i*2; idx.push(k,k+1,k+2,k+1,k+3,k+2); } } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); E.add(g,mat(0x3b4042,{ side:THREE.DoubleSide }),0,0,0); }
  { const V=[]; for(let i=0;i<=14;i++){ const a=-.6+i/14*Math.PI*2.1; V.push(new THREE.Vector3(12.3+Math.sin(a)*.9+.3,4.5-i/14*3.9,4.4-Math.cos(a)*1)); } E.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(V),44,.5,12,false),mat(0xc4202c,{ side:THREE.DoubleSide }),0,0,0); }
  { const p=biedPt(f,10.7,4.4); artBarrier(p.x,p.z,3,4.6,0,'mcd-veza',F+6.5); const q=biedPt(f,2.6,3.4); artBarrier(q.x,q.z,5.2,5.4,0,'mcd-terasa',F+3.2); }
  // stĺp s logom na zelenom ostrove
  const T=biedKit({ l:P(-137,-716.5), nx:.8, nz:.6 },groundH(-137,-716.5)); T.box(woodL,-.28,.28,-.3,15.6,-.22,.22); T.box(mat(0x2e3a35),-1.15,1.15,12.6,15,-1.15,1.15);
  for(let i=0;i<4;i++){ const a=i*Math.PI/2; vinSign(T,mcdLogo('cube'),Math.sin(a)*1.165,13.8,Math.cos(a)*1.165,2.2,2.2,false,a); } artBarrier(-137,-716.5,.8,.8,0,'mcd-stlp',groundH(-137,-716.5)+15);
  console.log("McDonald's: podlaha "+F.toFixed(2)+' m');
}
