'use strict';
// ================================================================
//  Vinohrady – Obchodná galéria (Billa, dm, BENU, kik), druhá Biedronka, skatepark a ihrisko v Parku pohybu.
//  • Galéria (OSM 1368071984, Hlinená 7153/1): tmavá hala v tvare L, drevená lávka strechy na stĺpoch, zavetrenia do X, zadné
//    prístrešky, pylón a totem – podľa fotiek zo Street View; polohy pylónu a totemu dopočítané z uhlov na fotke od cesty.
//  • Biedronka (v OSM ešte nie je): vzhľad a šírka priečelia z fotiek. ODHAD: presná poloha na pozemku medzi skateparkom
//    a Družstevníckou, hĺbka haly, parkovisko; limetkový portál je podľa predajne v centre (na fotkách je rozostavaný).
//  • Skatepark: obrysy z OSM (© OpenStreetMap contributors, ODbL), prekážky premietnuté z leteckej fotky (presnosť ~1 m), ich výšky sú odhad.
//    Bazén je v hre vyvýšený na násype – terén sa nedá prepadnúť.
//  Volania v main.js: vinLevel() pred roadTerrainShape(), vinMark() po biedMark(), vinClear() po tilesInit(), vinBuild() v staticBuild().
// ================================================================

const VIN={ billa:null, b2:null, F1:0, F2:0 };
const VIN_BILLA_ID=1368071984, VP=(x,z)=>({ x, z });
const VIN_L=[VP(2111.3,-44.9),VP(2150,-12.4),VP(2109.9,35.6),VP(2079.4,10.1),VP(2098.8,-13.2),VP(2090.5,-20)];   // obrys galérie: P0…P5
const VIN_PARK=[[2054.9,-30.3],[2059,-26.7],[2049.2,-15.1],[2058.2,-7.7],[2061.6,-11.4],[2065.3,-8.2],[2074.7,-.7],[2090.6,-20.1],[2111.3,-44.9],[2116.4,-50.8],[2090.1,-72.7]];
// pozemok Biedronky: s pozdĺž Družstevníckej, t od cesty dovnútra
function vinLot(s,t){ return { x:2006.8+.783*s-.622*t, z:-235.8+.622*s+.783*t }; }
const VB={ W:26.6, D:45, H:5.9, HF:5.3 };
const VIN_FL=vinLot(60,42.6), VIN_FR=vinLot(60,16);
const VIN_LOTP=[[8,7],[117,7],[121,23],[128,24],[128.5,33],[120,34],[114,46],[77,46.5],[58,51],[12,54]];              // spevnená plocha okolo Biedronky

function vinFrameB(){ return biedFrame(VIN_FL,VIN_FR); }
function vinLevel(){
  if(typeof RDEM==='undefined' || !RDEM.ok) return;
  biedLevelGrid(RDEM,RDEM.nx,2070,2152,-30,30,(x,z)=> x<2080? (z>20? null : 33.5) : x<2110? 33.4 : x<2130? 32.9 : 31.8);
  const P=[[2,2],[124,2],[128,48],[77,50],[2,62]].map(q=>vinLot(q[0],q[1])); let n=0, sum=0;                             // stavebný pozemok je rovný
  biedLevelGrid(RDEM,RDEM.nx,1950,2125,-250,-100,(x,z)=>{ if(pointInPoly(x,z,P)){ n++; sum+=regionH(x,z); } return null; });
  if(n) biedLevelGrid(RDEM,RDEM.nx,1950,2125,-250,-100,(x,z)=>pointInPoly(x,z,P)? sum/n : null);
}
function vinMark(){
  const b=WORLD.buildings.find(q=>q.id===VIN_BILLA_ID);
  if(b && !b.custom){ b.custom='vin-billa'; b.namSigns=true; b.pts=namCcw(VIN_L); b.shopPts=b.pts; b.obb=footprintOBB(b.pts,b.area);
    const K=biedFrame(VIN_L[4],VIN_L[3]); let g=-1e9; for(let u=0;u<=K.L;u+=2) for(const z of [.5,4]){ const p=biedPt(K,u,z); g=Math.max(g,groundH(p.x,p.z)); }
    VIN.F1=g+.1; b.yT=VIN.F1+6.5; VIN.billa=b;
    WORLD.paved.push({ pts:VIN_PARK.map(q=>VP(q[0],q[1])), park:true }); }
  else console.warn('Vinohrady: chýba budova galérie',VIN_BILLA_ID);
  const f=vinFrameB(); let g=-1e9; for(let u=0;u<=VB.W;u+=3) for(const z of [.5,-4]){ const p=biedPt(f,u,z); g=Math.max(g,groundH(p.x,p.z)); }
  VIN.F2=g+.1;
  const pts=namCcw([[0,0],[7.5,0],[7.5,-4],[24.6,-4],[24.6,-9.5],[VB.W,-9.5],[VB.W,-VB.D],[-5,-VB.D],[-5,-27],[0,-27]].map(q=>biedPt(f,q[0],q[1]))), c=centroid(pts);
  const n={ pts, shopPts:pts, cx:c.x, cz:c.z, area:Math.abs(polyArea(pts)), levels:1, lv:1, kind:'retail', name:'Biedronka', historic:null, type:'house', id:'vin-biedronka', custom:'vin-biedronka', namSigns:true, yT:VIN.F2+VB.H, rad:0 };
  for(const p of pts) n.rad=Math.max(n.rad,Math.hypot(p.x-c.x,p.z-c.z)); n.obb=footprintOBB(pts,n.area);
  WORLD.buildings.push(n); for(let x=-5;x<=VB.W;x+=10) for(let z=0;z>=-VB.D;z-=10){ const p=biedPt(f,x,z); WORLD.bldGrid.add(p.x,p.z,n); } VIN.b2=n;
}
function vinClear(){
  const area=(P,step,r)=>{ const xs=P.map(p=>p.x), zs=P.map(p=>p.z); for(let x=Math.min(...xs);x<=Math.max(...xs);x+=step) for(let z=Math.min(...zs);z<=Math.max(...zs);z+=step) if(pointInPoly(x,z,P)) artClear(x,z,r); };
  area(VIN_LOTP.map(q=>vinLot(q[0],q[1])),7,5.5); area(VIN_PARK.map(q=>VP(q[0],q[1])),7,5); area(SKP.ring.map(q=>VP(q[0],q[1])),7,5.5); area(SKP.court.map(q=>VP(q[0],q[1])),5,4.5);
  const K=biedFrame(VIN_L[4],VIN_L[3]); for(let u=1;u<31;u+=5) for(const z of [2,6]){ const p=biedPt(K,u,z); artClear(p.x,p.z,4); }
  artClear(2084,-77,4); artClear(2062,-45,3);
}

// ---------------- logá prevádzok (podľa fotiek) ----------------
function vinLogo(kind){ return (g,W,H)=>{
  const T=(s,x,y,mw,sz,c,w,fam)=>{ shFit(g,s,mw,sz,w||'900',fam); g.fillStyle=c; g.fillText(s,x,y); }; g.textAlign='center'; g.textBaseline='middle';
  if(kind==='kik'){ g.fillStyle='#f4f3f1'; g.fillRect(0,0,W,H); const s=Math.min(W,H); g.strokeStyle='#d8232a'; g.lineWidth=s*.035; g.strokeRect(W/2-s*.44,H/2-s*.44,s*.88,s*.88); T('kik',W/2,H/2+s*.06,s*.78,s*.62,'#d8232a');
    g.lineWidth=s*.05; g.beginPath(); g.moveTo(W/2-s*.09,H/2-s*.3); g.lineTo(W/2-s*.01,H/2-s*.2); g.lineTo(W/2+s*.16,H/2-s*.4); g.stroke(); }
  else if(kind==='dm'){ const q=g.createLinearGradient(0,0,W,H); [['#7a4fa0',0],['#4f8fd0',.3],['#f3e27a',.6],['#ee9a3a',.8],['#c8428c',1]].forEach(([c,o])=>q.addColorStop(o,c)); g.fillStyle=q; g.fillRect(0,0,W,H); const s=Math.min(W,H);
    g.strokeStyle='#fff'; g.lineWidth=s*.1; g.font='italic 900 '+Math.round(s*.55)+'px Georgia, serif'; g.strokeText('dm',W/2,H*.44); g.fillStyle='#27367f'; g.fillText('dm',W/2,H*.44);
    for(const [c,o] of [['#d8232a',0],['#f0a020',.07]]){ g.strokeStyle=c; g.lineWidth=s*.07; g.beginPath(); g.moveTo(W/2-s*.36,H*(.76+o)); g.quadraticCurveTo(W/2,H*(.66+o),W/2+s*.36,H*(.76+o)); g.stroke(); } }
  else if(kind==='benu'||kind==='benu2'){ const two=kind==='benu2', w=two? W/2 : W; g.fillStyle='#f4f5f3'; g.fillRect(0,0,W,H); T('BENU',w*.42,H*.48,w*.62,H*.34,'#2b3a6b'); g.fillStyle='#6cbf3a'; const s=Math.min(w,H)*.09, cx=w*.84, cy=H*.44;
    for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]){ g.beginPath(); g.arc(cx+a*s*.75,cy+b*s*.75,s*.75,0,7); g.fill(); }
    if(two){ g.fillStyle='#6cbf3a'; g.fillRect(W/2,0,W/2,H); T('Lekáreň',W*.75,H*.5,W*.42,H*.34,'#fff','700'); } else { g.fillRect(w*.16,H*.68,w*.54,H*.13); T('LEKÁREŇ',w*.43,H*.75,w*.48,H*.1,'#fff','700'); } }
  else if(kind==='billa'){ g.clearRect(0,0,W,H); shFit(g,'BILLA',W*.96,H*.98,'900','"Arial Black", Arial, sans-serif'); g.fillStyle='#f6a81c'; g.fillText('BILLA',W/2,H*.54,W*.98); }
  else if(kind==='totem'){ g.fillStyle='#25282b'; g.fillRect(0,0,W,H); T('BILLA',W/2,H*.12,W*.8,H*.1,'#f6a81c'); g.fillStyle='#f6a81c'; for(let i=0;i<4;i++) g.fillRect(W*.14,H*(.24+i*.075),W*(i%2?.5:.7),H*.03); g.fillStyle='#3a70b8'; g.fillRect(0,H*.86,W,H*.14); }
  else if(kind==='alza'){ g.fillStyle='#eef0ee'; g.fillRect(0,0,W,H); T('alzabox',W/2,H*.3,W*.8,H*.34,'#26313a'); g.strokeStyle='rgba(60,70,80,.35)'; for(let i=1;i<9;i++) g.strokeRect(W*i/9,H*.52,1,H*.48); } }; }
// svietiaca tabuľa: draw(g,W,H) alebo názov loga; MeshBasic, aby svietila aj v noci
function vinSign(K,kind,x,y,z,w,h,transp,ry){ const m=shPlane(w,h,typeof kind==='function'? kind : vinLogo(kind),transp,90,true), t=m.material.map; m.material=new THREE.MeshBasicMaterial({ map:t, alphaTest:transp? .42 : 0 }); m.material.userData.glow=true; m.castShadow=false; m.position.set(x,y,z); if(ry) m.rotation.y=ry; K.G.add(m); return m; }

// ---------------- Obchodná galéria Vinohrady ----------------
function vinBuildBilla(){
  const b=VIN.billa; if(!b) return; const F=VIN.F1, H=6.5, P=VIN_L, YB=Math.min(...P.map(p=>groundH(p.x,p.z)))-.6, YE=F+H, M=shopMats(), DK='#2f3437';
  const mat=c=>new THREE.MeshLambertMaterial({ color:c }), wood=mat(0xcfae83), woodD=mat(0xb58a59), frame=mat(0x23272a), white=mat(0xe9eae8), door=mat(0x1f2326);
  // tmavé vodorovné panely so zvislými škárami; paint dokreslí presklenie
  const wall=(l,r,paint,PX)=>{ const f=biedFrame(l,r); facadeWall(f.r,f.l,YB,YE,PX||16,(g,W,Hh,sx,R,sy)=>{ const at=shMeter(g,R,sx,sy); g.fillStyle=DK; g.fillRect(0,0,W,Hh);
    for(let y=F-4;y<YE;y+=1.08){ at(0,y,f.L,.05,'#1f2326'); at(0,y+.05,f.L,.03,'#474d51'); } const n=Math.round(f.L/5.7); for(let i=1;i<n;i++){ at(i*f.L/n-.05,YB,.1,YE-YB,'#3e4448'); at(i*f.L/n+.05,YB,.03,YE-YB,'#181b1d'); }
    at(0,YE-.12,f.L,.12,'#4a5054'); if(paint) paint(g,at,sx,sy,R,f.L); }); return f; };
  const glass=(g,sx,sy,R,u0,u1,y0,y1,c0,c1)=>{ const x=u0*sx,w=(u1-u0)*sx,y=R(F+y1),h=(y1-y0)*sy, q=g.createLinearGradient(x,y,x+w*.4,y+h); q.addColorStop(0,c0||'#7f929c'); q.addColorStop(1,c1||'#3c474d'); g.fillStyle=q; g.fillRect(x,y,w,h); facWinMark(g,x,y,w,h,true); };

  // priečelie kik – BENU – dm (vľavo vnútorný roh P4, vpravo P3)
  const RB=['#e8862c','#eec23a','#8bbf45','#3fa5c0','#5a68b4','#9a4ea0','#c9428f'];
  const K=wall(P[4],P[3],(g,at,sx,sy,R,L)=>{
    for(let u=.4;u<L-.5;u+=1.24){ const w=Math.min(1.24,L-.4-u); for(const [a,c] of [[.05,2.5],[2.56,3.85]]){
      if(u<10.8){ const i=Math.floor((u-.4)/1.24)%7, y=R(F+c), h=(c-a)*sy, q=g.createLinearGradient(u*sx,y,(u+w)*sx,y+h); q.addColorStop(0,RB[i]); q.addColorStop(1,RB[(i+1)%7]); g.fillStyle=q; g.fillRect(u*sx,y,w*sx,h); g.fillStyle='rgba(30,35,45,.28)'; g.fillRect(u*sx,y+h*.45,w*sx,h*.55); facWinMark(g,u*sx,y,w*sx,h,true); }
      else glass(g,sx,sy,R,u,u+w,a,c); } at(u-.04,F,.08,3.9,'#1d2124'); }
    at(.4,F+2.48,L-.8,.1,'#1d2124');
    for(const [u,w] of [[17.4,1.5],[19.1,1.5]]){ at(u,F+2.65,w,.95,'#eceae6'); at(u+.2,F+3.05,w-.4,.16,'#c9433f'); } },30);
  const k=biedKit(K,F), { box, add }=k;
  vinSign(k,'dm',9,5.05,.16,2,2); vinSign(k,'benu',14.3,5.05,.16,2.3,2.1); vinSign(k,'kik',20.6,5.05,.16,2.7,2.5);
  for(const [x,w,h] of [[9,2,2],[14.3,2.3,2.1],[20.6,2.7,2.5]]) box(white,x-w/2,x+w/2,5.05-h/2,5.05+h/2,0,.14);
  for(const u of [5.4,12.8,25.2]){ box(frame,u-1.1,u-1,0,2.5,0,.16); box(frame,u+1,u+1.1,0,2.5,0,.16); box(frame,u-1.1,u+1.1,2.4,2.55,0,.2); box(frame,u-.04,u+.04,0,2.4,0,.12); }   // vchody (poloha odhad)

  // krátka stena Billy (vľavo P5, vpravo P4), dlhá bočná stena k parkovisku (P0 → P5), bok k Hlinenej a zadná stena
  const B=wall(P[5],P[4],(g,at,sx,sy,R,L)=>{ for(let u=1.2;u<L-.5;u+=1.5){ const w=Math.min(1.5,L-.4-u); glass(g,sx,sy,R,u,u+w,.05,2.5); glass(g,sx,sy,R,u,u+w,2.56,3.5); at(u-.04,F,.08,3.5,'#1d2124'); } },30);
  const kb=biedKit(B,F); vinSign(kb,'billa',4.3,4.9,.14,4.8,1.15,true); kb.box(white,5.7,9.6,.05,2,1,1.8); vinSign(kb,'alza',7.65,1.02,1.815,3.9,1.94);
  kb.box(frame,1.3,1.42,0,2.6,0,.2); kb.box(frame,4.1,4.22,0,2.6,0,.2); kb.box(frame,1.3,4.22,2.5,2.66,0,.26);
  const N=wall(P[0],P[5]), kn=biedKit(N,F); vinSign(kn,'billa',23,5,.12,4.6,1.1,true); kn.box(frame,28.4,30.8,1,3,0,.1); { const m=shPlane(2.2,1.8,(g,W,Hh)=>{ g.fillStyle='#f3c22a'; g.fillRect(0,0,W,Hh); g.fillStyle='#8c1f1d'; g.fillRect(0,Hh*.62,W,Hh*.38); g.textAlign='center'; g.textBaseline='middle'; shFit(g,'BILLA',W*.8,Hh*.4); g.fillStyle='#23272a'; g.fillText('BILLA',W/2,Hh*.33); },false,80); m.position.set(29.6,2,.12); kn.G.add(m); }
  const S=wall(P[3],P[2]), ks=biedKit(S,F); for(let i=1;i<7;i++){ const u=i*S.L/7-2.8; ks.box(M.metal,u-.12,u+.12,4,4.1,0,.35); }
  const Rr=wall(P[2],P[1]), gr=i=>{ const p=biedPt(Rr,i,1); return groundH(p.x,p.z)-F; }, kr=biedKit(Rr,F);
  for(const u of [7.4,15,16.4,17.8,22.5]){ const y=gr(u); kr.box(door,u-.55,u+.55,y,y+2.15,0,.06); kr.box(M.metal,u+.35,u+.42,y+1,y+1.15,.06,.12); }
  for(const [u0,u1] of [[.6,10.5],[14,24.5]]){ const y=gr((u0+u1)/2)+4.3; const r=kr.box(M.glassLight,u0,u1,y,y+.08,.1,3.2); r.rotation.x=.12; for(const u of [u0+.4,(u0+u1)/2,u1-.4]) kr.box(M.metal,u-.06,u+.06,y-.25,y-.08,0,3); kr.box(M.metal,u0,u1,y-.42,y-.24,2.9,3.05); }
  wall(P[1],P[0]);
  flatRoof(b.pts,YE-.3,0x5b5f62); shRoofGear(b,YE-.3,9);

  // drevená strecha na stĺpoch nad chodníkom (L), d = hĺbka pred kikom, e = pred Billou
  const d=3.6, e=3.6, L=K.L+.5, Zb=B.L+.2, y0=6.45, y1=7.0, T=.17;
  const post=(u,z)=>{ const p=biedPt(K,u,z); box(wood,u-T,u+T,Math.min(0,groundH(p.x,p.z)-F)-.1,y0,z-T,z+T); };
  box(woodD,0,L,y1-.12,y1,-.4,d+.2); box(woodD,-.4,e+.2,y1-.12,y1,d+.2,Zb);
  box(wood,e,L,y0,y1,d-.12,d+.2); box(wood,e-.12,e+.2,y0,y1,d,Zb); box(wood,0,e+.2,y0,y1,Zb-.3,Zb); box(wood,L-.32,L,y0,y1,0,d+.2);
  for(let u=1;u<L;u+=.9) box(woodD,u-.05,u+.05,y1-.3,y1-.12,.05,d);
  for(let z=d+.6;z<Zb-.4;z+=.9) box(woodD,.05,e,y1-.3,y1-.12,z-.05,z+.05);
  const n=4, U=i=>e+(L-T-e)*i/n; for(let i=0;i<=n;i++) post(U(i),d); post(L-T,.3); post(e,Zb-.2); post(e,(d+Zb)/2); post(.2,Zb-.2);
  const brace=(u0,v0,u1,v1)=>{ const l=Math.hypot(u1-u0,v1-v0), o=add(new THREE.BoxGeometry(l,.22,.16),wood,(u0+u1)/2,(v0+v1)/2,d); o.rotation.z=Math.atan2(v1-v0,u1-u0); };
  brace(U(3),.1,U(4),y0); brace(U(3),y0,U(4),.1); brace(U(1),y0,U(2),.1);
  box(wood,U(0),U(1),4.1,4.32,d-.09,d+.09); box(wood,U(0),U(1),2.5,2.7,d-.09,d+.09); box(wood,U(2),U(3),3.4,3.62,d-.09,d+.09); box(wood,.2,e,3.4,3.6,Zb-.29,Zb-.11);
  biedPave(K,[[-.1,Zb+1],[e+1.6,Zb+1],[e+1.6,d+1.6],[L+1,d+1.6],[L+1,.05],[-.1,.05]],4);

  // pylón pri vjazde a totem Billy
  const pyl=(x,z,nx,nz)=>{ const l=1/Math.hypot(nx,nz); nx*=l; nz*=l; return biedKit({ l:VP(x,z), nx, nz },groundH(x,z)); };
  const p=pyl(2084,-77,-.55,-.84), stl=mat(0x24313f), sil=mat(0xb9bdc0);
  for(const x of [-1.45,1.45]) for(const z of [-.45,.45]) p.box(stl,x-.09,x+.09,-.3,12,z-.09,z+.09);
  for(const y of [.8,4.1,9.15,10.5,11.9]) for(const z of [-.45,.45]) p.box(stl,-1.5,1.5,y-.06,y+.06,z-.05,z+.05);
  const dia=(y0,y1,s)=>{ for(const z of [-.45,.45]){ const o=p.add(new THREE.BoxGeometry(Math.hypot(2.9,y1-y0),.09,.07),stl,0,(y0+y1)/2,z); o.rotation.z=s*Math.atan2(y1-y0,2.9); } };
  dia(.8,4.1,1); dia(.8,4.1,-1); dia(9.15,10.5,1); dia(10.5,11.9,-1);
  [['benu2',4.25],['dm',5.82],['kik',7.4]].forEach(([q,y])=>{ p.box(sil,-1.7,1.7,y,y+1.5,-.6,.6); vinSign(p,q,0,y+.75,.62,3.3,1.42); vinSign(p,q,0,y+.75,-.62,3.3,1.42,false,Math.PI); });
  artBarrier(2084,-77,3.2,1.2,-p.G.rotation.y,'vin-pylon',groundH(2084,-77)+12);
  const t=pyl(2062,-45,-.6,-.8); t.box(frame,-.8,.8,-.2,5,-.15,.15); vinSign(t,'totem',0,2.5,.17,1.55,4.9); vinSign(t,'totem',0,2.5,-.17,1.55,4.9,false,Math.PI); artBarrier(2062,-45,1.4,1.4,0,'vin-totem',groundH(2062,-45)+5);
}

// ---------------- Biedronka Vinohrady ----------------
function vinBuildBiedronka(){
  if(!VIN.b2) return; const F=VIN.F2, f=vinFrameB(), K=biedKit(f,F), { box, add }=K, { W, D, H, HF }=VB, M=shopMats();
  const mat=c=>new THREE.MeshLambertMaterial({ color:c }), white=mat(0xe6e6e1), sage=mat(0xa9aea5), sageD=mat(0x8b9189), plinth=mat(0x54585b), frame=mat(0x34393b), lime=mat(0xc6d92e), dark=mat(0x2a2c31), org=mat(0xd9682a), g0=-.8;
  // hmota: hlavná hala, biely rám priečelia, zásobovacia prístavba
  box(sage,0,24.6,.4,H,-D,-4.02); box(sage,24.5,W,.4,H,-D,-9.6); box(plinth,.03,W-.03,g0,.4,-D+.03,-9.62); box(plinth,.03,24.57,g0,.02,-10,-4.05);
  box(white,0,7.5,.4,HF,-4.1,0); box(plinth,.03,7.47,g0,.4,-4.1,-.03); box(white,7.5,W+.05,4.45,HF,-9.5,0); box(white,24.55,W+.05,g0,4.5,-9.95,-9.4);
  box(sage,24.5,W,HF,H,-9.7,-4.02); box(sageD,7.45,12.6,.4,4.45,-4.1,-3.98); box(plinth,7.45,12.6,g0,.4,-4.1,-3.96);
  box(M.metal,-.06,W+.06,H,H+.08,-D-.06,-3.98); box(M.metal,-.06,W+.1,HF,HF+.06,-4.1,.06);
  box(sage,-5,0,.4,4.9,-D,-27); box(plinth,-4.97,0,-1.2,.4,-D+.03,-27.03); box(M.metal,-5.06,.02,4.9,4.98,-D-.06,-26.94);
  // presklenie okolo rohu
  const GX=[12.6,14.1,15.6,16.85,18.2,19.5,20.9,22.5,24.6], TR=2.45, TOP=4.45, warm=(g,x,y,w,h,low)=>{ const q=g.createLinearGradient(x,y,x,y+h); q.addColorStop(0,low?'#8b7a3e':'#76858c'); q.addColorStop(1,low?'#5b5230':'#8f8a63'); g.fillStyle=q; g.fillRect(x,y,w,h); facWinMark(g,x,y,w,h,true);
    g.fillStyle='rgba(255,240,170,.65)'; if(!low){ g.fillRect(x+w*.1,y+h*.72,w*.8,2); g.fillRect(x+w*.3,y+h*.85,w*.6,2); } else { g.fillStyle='rgba(200,50,40,.45)'; g.fillRect(x,y+h*.22,w,h*.06); g.fillStyle='rgba(245,215,120,.35)'; for(let k=0;k<3;k++) g.fillRect(x,y+h*(.4+k*.18),w,h*.09); } };
  const glaz=(l,r,X)=>{ const s=biedFrame(l,r); facadeWall(s.r,s.l,F,F+TOP,44,(g,WW,HH,sx,R,sy)=>{ g.fillStyle='#34393b'; g.fillRect(0,0,WW,HH); for(let i=0;i<X.length-1;i++) for(const [a,c] of [[.06,TR],[TR,TOP-.05]]) warm(g,X[i]*sx,R(F+c),(X[i+1]-X[i])*sx,(c-a)*sy,a<1); }); };
  glaz(biedPt(f,12.6,-3.95),biedPt(f,24.65,-3.95),GX.map(x=>x-12.6)); glaz(biedPt(f,24.65,-3.95),biedPt(f,24.65,-9.4),[0,1.8,3.6,5.45]);
  for(const x of GX) box(frame,x-.05,x+.05,0,TOP,-3.96,-3.84); for(const z of [-4,-5.75,-7.55,-9.35]) box(frame,24.6,24.76,0,TOP,z-.05,z+.05);
  for(const y of [.05,TR,TOP-.05]){ box(frame,12.6,24.7,y-.05,y+.05,-3.96,-3.83); box(frame,24.6,24.77,y-.05,y+.05,-9.4,-3.9); }
  box(sageD,15.5,15.85,0,TOP,-3.96,-3.8); box(sageD,19.7,20.15,0,TOP,-3.96,-3.8);
  // portál vchodu okolo rohu
  box(lime,20.65,20.95,0,2.85,-3.95,-3.4); box(lime,20.65,25.2,2.6,2.9,-3.95,-3.4); box(lime,24.65,25.2,2.6,2.9,-6.6,-3.4); box(lime,24.65,25.2,0,2.85,-6.7,-6.4);
  biedBoard(K,dark,'bill',.95,6.55,1.2,3.75,.12); biedBoard(K,dark,'price',17,18.2,1.35,2.4,-3.6); biedBoard(K,dark,'week',18.3,19.5,1.35,2.4,-3.6);
  biedSign(K,16.5,HF+.35,-.6,4.6); for(const x of [18.6,20.2]) box(M.metal,x-.04,x+.04,HF,HF+.5,-.7,-.6);
  // pravý bok k ceste: druhé logo a tri osvetlené tabule
  const s=biedFrame(biedPt(f,W,-9.95),biedPt(f,W,-D)), KS=biedKit(s,F); biedSign(KS,9.2,4.75,.12,4.2);
  for(const [a,c] of [[8.8,13.4],[17,21.2],[24.3,28.3]]){ biedBoard(KS,dark,'bill',a,c,1.25,3.45,.12); KS.box(M.metal,a,c,3.62,3.68,.1,.5); }
  // ľavý bok: dvere, okno, zvodidlá, nakladacia rampa a rebrík
  box(dark,-.06,.02,0,2.2,-6.6,-5.5); box(dark,-.06,.02,1,2.4,-11.6,-10.8); box(dark,-.06,.02,-.2,1.9,-19.4,-18.5);
  for(const [a,c] of [[-4.4,-1.6],[-17.5,-8]]) { box(M.metal,-.75,-.67,.35,.68,a,c); for(let z=a+.3;z<c;z+=1.6) box(M.metal,-.7,-.6,g0,.6,z-.05,z+.05); }
  box(dark,-4.4,-1.1,-.1,3.1,-27.05,-26.7); box(plinth,-4,-1.5,0,2.5,-26.72,-26.66); for(const x of [-4,-1.6]) box(org,x-.05,x+.05,.1,.8,-26.7,-26.6);
  for(const z of [-31.2,-30.6]) box(M.metal,-5.2,-5.14,.6,6,z-.03,z+.03); for(let y=.9;y<6;y+=.35) box(M.metal,-5.2,-5.14,y-.02,y+.02,-31.2,-30.6);
  flatRoof([[0,-4],[W,-4],[W,-D],[0,-D]].map(q=>biedPt(f,q[0],q[1])),F+H+.02,0x63676a); shRoofGear({ shopPts:[[2,-12],[W-2,-12],[W-2,-D+2],[2,-D+2]].map(q=>biedPt(f,q[0],q[1])) },F+H,5);
  // prístrešok na vozíky s oranžovou konštrukciou
  for(const x of [28.8,31.8]) for(const z of [-9,-6.2,-3.4]){ box(org,x-.05,x+.05,.5,2.3,z-.05,z+.05); box(dark,x-.05,x+.05,g0,.5,z-.05,z+.05); }
  for(const x of [28.8,31.8]) box(org,x-.04,x+.04,.6,.72,-9,-3.4); box(org,28.8,31.8,.6,.72,-9.04,-8.96); box(M.glassLight,31.82,31.86,.75,2.2,-8.9,-3.5); box(M.glassLight,28.85,31.75,.75,2.2,-9.04,-9);
  box(M.white,28.5,32.1,2.3,2.38,-9.3,-3.1);
  for(const x of [29.6,31]) for(let i=0;i<7;i++){ const z=-8.4+i*.45; for(const q of [-.25,.25]){ box(M.metal,x+q-.012,x+q+.012,.94,.97,z,z+.75); box(M.metal,x+q-.012,x+q+.012,.58,.6,z,z+.7); box(M.metalDark,x+q-.012,x+q+.012,.16,.2,z,z+.6); } box(M.metal,x-.25,x+.25,.58,.97,z,z+.02); box(org,x-.27,x+.27,1,1.04,z+.76,z+.8); }
  { const c=biedPt(f,30.3,-6.2); artBarrier(c.x,c.z,3.2,5.8,Math.atan2(f.uz,f.ux),'vin-carts',F+2.4); }

  // spevnená plocha v osiach pozemku (u = s, z = t), čiary státí, ostrovčeky so stromčekmi, svetelné stožiare
  const lot={ l:vinLot(0,0), ux:.783, uz:.622, nx:-.622, nz:.783 }, line=vmMat('vinW',0xe8e8e2), kerb=M.concrete, soil=vmMat('vinS',0x5d4a38), leaf=vmMat('vinK',0x5b8a3c), trunk=vmMat('vinT',0x6d543c), pole=vmMat('vinP',0xaab0b4);
  biedPave(lot,VIN_LOTP.slice().reverse(),0,null,.07,5);
  const LP=(sv,t)=>{ const q=vinLot(sv,t); return { x:q.x, z:q.z, y:groundH(q.x,q.z)+.07 }; }, rot=Math.atan2(lot.nx,lot.nz);
  const lb=(m,sv,t,ds,dt,y,h)=>{ const q=LP(sv,t), o=new THREE.Mesh(new THREE.BoxGeometry(ds,h,dt),m); o.position.set(q.x,q.y+y+h/2,q.z); o.rotation.y=-Math.atan2(lot.uz,lot.ux); o.receiveShadow=true; o.castShadow=h>.1; scene.add(o); };
  for(const [sv,n] of [[74,11],[79,11],[93,11],[98,11]]) for(let i=0;i<=n;i++) lb(line,sv,14+i*2.6,4.7,.1,.0,.02);
  for(const sv of [76.5,95.5]) for(const t of [14,28.3,42.6]){ lb(kerb,sv,t,2.4,2.4,0,.14); lb(soil,sv,t,2.1,2.1,.02,.14); const q=LP(sv,t); for(const [g,m,y] of [[new THREE.CylinderGeometry(.05,.07,2.6,6),trunk,1.3],[new THREE.SphereGeometry(.8,8,6),leaf,3]]){ const o=new THREE.Mesh(g,m); o.position.set(q.x,q.y+y,q.z); o.castShadow=true; scene.add(o); } }
  for(const [sv,t] of [[72,45.5],[86,9],[108,45],[112,9]]){ const q=LP(sv,t), o=new THREE.Mesh(new THREE.CylinderGeometry(.06,.1,8,8),pole); o.position.set(q.x,q.y+4,q.z); o.castShadow=true; scene.add(o); lb(pole,sv,t,1.6,.25,7.95,.1); artBarrier(q.x,q.z,.3,.3,0,'vin-lamp'+sv,q.y+8); }
  // vysoký pylón s obojstranným logom
  { const q=LP(114,11), p=biedKit({ l:q, nx:lot.ux, nz:lot.uz },q.y); p.add(new THREE.CylinderGeometry(.22,.3,8.6,14),pole,0,4.3,0); p.add(new THREE.CylinderGeometry(.32,.55,.6,14),pole,0,.3,0); biedSign(p,-2.6,8.3,.02,5.2); biedSign(p,-2.6,8.3,-.02,5.2,true); artBarrier(q.x,q.z,.9,.9,0,'vin-bpylon',q.y+11); }
}

// ---------------- skatepark a ihrisko ----------------
const SKP={
  ring:[[1951.3,-176.4],[1964,-175.6],[1971,-174.2],[1976.5,-170.7],[1981,-164.7],[1985.9,-150.9],[1992.2,-132.6],[1994.3,-126.7],[1996.4,-120.7],[1997.9,-116.5],[1999.2,-111.1],[1998,-105.7],[1995.1,-103],[1993,-101.6],[1988.8,-101.6],[1978.3,-106.6],[1968,-111.6],[1926.8,-132.3],[1914.1,-138.7],[1912.1,-141],[1911.1,-144.2],[1910.8,-147.6],[1912.4,-150.9],[1914.4,-153.1],[1947.2,-175.9]],
  street:[[1975.5,-166.8],[1981.5,-150],[1984.4,-142],[1975.8,-138.8],[1959.2,-132.7],[1956.4,-133.4],[1955.3,-136.4],[1966.4,-165.2],[1970.4,-168.2]],
  hole:[[1971.8,-160.2],[1976.6,-147.3],[1974.8,-144.5],[1966.7,-141.9],[1964.3,-143.6]],
  bowl:[[1982.9,-137.8],[1985.9,-136.3],[1987.7,-130.9],[1989.8,-124.4],[1989.3,-122],[1986.2,-120.9],[1974,-129.9],[1974.3,-135.1],[1976.9,-135.9]],
  paths:[[[1981.5,-150],[1985.9,-150.9],[1999.8,-152.2],[2021.5,-130.4]],[[1996.4,-120.7],[1994,-117.5]],[[1978.3,-106.6],[1983,-110]],[[1992.2,-132.6],[1987.7,-130.9]]],
  court:[[2013,-59.5],[2027.1,-49.4],[2010.6,-26.2],[1996.5,-36.2]] };
SKP.bowlW=.17;   // šírka oblúka bazéna (časť polomeru) – menšia = strmší okraj; výšky aj sklon sú odhad
// prekážky street časti (poloha z leteckej fotky, výšky odhad): bloky [a, b, šírka, výška], zábradlia, šikmé plochy [a, b, dx, dz, výška], lavice
const SKP_BLOCKS=[[[1972.2,-137.9],[1967.3,-135.6],.6,.5],[[1970.7,-142],[1965.7,-139.9],.5,.45],[[1965.4,-146.8],[1963.9,-142.9],.35,.4],[[1962.8,-147.7],[1960.2,-142.4],.4,.35],
  [[1961.1,-151.7],[1958.8,-145],.9,.5],[[1975.9,-150.4],[1974.3,-155.6],.5,.45],[[1958.8,-134.6],[1957.3,-136.1],.8,.3]];
const SKP_RAILS=[[[1971.8,-140],[1966.7,-137.9]],[[1967.4,-156.2],[1965.8,-151.4]],[[1964.9,-157.6],[1963.7,-154.2]]];
const SKP_BANKS=[[[1975.2,-166.6],[1970.4,-168],-1.1,3.6,.7],[[1970.3,-168],[1966.5,-165.2],2.2,2.9,.7],[[1984.2,-142.3],[1981.8,-149],-3,.9,.9]];
const SKP_BENCH=[[[1954,-137.3],[1953,-134.9]],[[1963.9,-164.3],[1962.9,-161.9]],[[1979.9,-159.4],[1979.2,-161.3]]];
// bazén: stred, úroveň zeme, vyhladený obrys a výška povrchu v bode (rovnaká pre model aj pre BMX)
function skBowl(){
  if(SKP.bw) return SKP.bw;
  const n=SKP.bowl.length, c=SKP.bowl.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0]), gy=Math.max(...SKP.bowl.map(p=>groundH(p[0],p[1])),groundH(c[0],c[1])), H=1.05, S=56,
    O=new THREE.CatmullRomCurve3(SKP.bowl.map(p=>new THREE.Vector3(p[0],0,p[1])),true,'catmullrom',.5).getSpacedPoints(S).slice(0,S), N=180, R=[];
  for(let k=0;k<N;k++){ const a=k/N*2*Math.PI, ux=Math.cos(a), uz=Math.sin(a); let r=0;   // polomer obrysu v smere a
    for(let i=0;i<S;i++){ const p=O[i], q=O[(i+1)%S], ax=p.x-c[0], az=p.z-c[1], bx=q.x-p.x, bz=q.z-p.z, D=ux*bz-uz*bx; if(Math.abs(D)<1e-9) continue;
      const t=(ax*bz-az*bx)/D, u=(ax*uz-az*ux)/D; if(u>=0 && u<=1 && t>r) r=t; }
    R.push(r||8); }
  const rAt=a=>{ const f=((a/(2*Math.PI))%1+1)%1*N, i=Math.floor(f)%N, k=f-Math.floor(f); return R[i]*(1-k)+R[(i+1)%N]*k; };
  return SKP.bw={ c, gy, H, O, rAt, h(x,z){ const dx=x-c[0], dz=z-c[1], r=Math.hypot(dx,dz), r0=rAt(Math.atan2(dz,dx));
    if(r>=r0+2.6) return groundH(x,z); if(r>r0+.05){ const k=(r-r0-.05)/2.55; return (gy+H-.1)*(1-k)+groundH(x,z)*k; }   // násyp zvonku
    if(r>r0-1.2) return gy+H; const s=(1-(r+1.2)/r0)/SKP.bowlW; return gy+.08+(s<1? (H-.15)*Math.pow(1-s,1.4) : 0); } };   // okraj, oblúk, dno
}
// chodník z OSM, ktorý by viedol cez gumu cvičiska alebo cez bazén, sa nekreslí
function skFootSkip(pts){ if(Math.abs(pts[0].x-1960)>90 || Math.abs(pts[0].z+135)>90) return false; const bw=SKP.bowl.map(p=>({ x:p[0], z:p[1] }));
  for(let i=1;i<pts.length;i++) for(let j=0;j<=10;j++){ const x=pts[i-1].x+(pts[i].x-pts[i-1].x)*j/10, z=pts[i-1].z+(pts[i].z-pts[i-1].z)*j/10; if(Math.hypot(x-1988.5,z+112)<5.6 || pointInPoly(x,z,bw)) return true; } return false; }
// pás pozdĺž lomenej čiary, kopíruje terén
function skRibbon(P,w,dy,mat,closed){
  const Q=[], n=P.length, m=closed? n : n-1; for(let i=0;i<m;i++){ const a=P[i], b=P[(i+1)%n], k=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3)); for(let j=0;j<k;j++) Q.push([a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k]); } if(!closed) Q.push(P[n-1]);
  const N=Q.length, pos=[], idx=[]; for(let i=0;i<N;i++){ const a=Q[closed? (i+N-1)%N : Math.max(0,i-1)], b=Q[closed? (i+1)%N : Math.min(N-1,i+1)], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1, nx=-(b[1]-a[1])/l, nz=(b[0]-a[0])/l;
    for(const s of [-.5,0,.5]){ const x=Q[i][0]+nx*w*s, z=Q[i][1]+nz*w*s; pos.push(x,groundH(x,z)+dy,z); } }
  for(let i=0;i<(closed? N : N-1);i++){ const j=(i+1)%N; for(const c of [0,1]) idx.push(i*3+c,i*3+c+1,j*3+c, i*3+c+1,j*3+c+1,j*3+c); }
  skMesh(pos,idx,mat); }
// sieť s normálami hore (poradie vrcholov sa opraví podľa prvej normály)
function skMesh(pos,idx,mat){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); let s=0; const a=g.attributes.normal; for(let i=0;i<a.count;i++) s+=a.getY(i);
  if(s<0){ for(let i=0;i<idx.length;i+=3){ const t=idx[i]; idx[i]=idx[i+1]; idx[i+1]=t; } g.setIndex(idx); g.computeVertexNormals(); }
  const m=new THREE.Mesh(g,mat); m.receiveShadow=true; scene.add(m); return m; }
// plocha s dierou, delená, aby sedela na teréne
function skFlat(P,hole,dy,mat){
  const V=P.map(p=>new THREE.Vector2(p[0],p[1])), Hh=hole? [hole.map(p=>new THREE.Vector2(p[0],p[1]))] : [], pos=[], idx=[];
  if(THREE.ShapeUtils.isClockWise(V)) V.reverse(); if(Hh[0] && !THREE.ShapeUtils.isClockWise(Hh[0])) Hh[0].reverse();
  const all=V.concat(...Hh), put=q=>{ pos.push(q.x,groundH(q.x,q.y)+dy,q.y); idx.push(idx.length); }, mid=(a,b)=>({ x:(a.x+b.x)/2, y:(a.y+b.y)/2 });
  const sub=(a,b,c,d)=>{ if(!d){ put(a); put(b); put(c); return; } const p=mid(a,b), q=mid(b,c), r=mid(c,a); sub(a,p,r,d-1); sub(p,b,q,d-1); sub(r,q,c,d-1); sub(p,q,r,d-1); };
  for(const t of THREE.ShapeUtils.triangulateShape(V,Hh)) sub(all[t[0]],all[t[1]],all[t[2]],3); skMesh(pos,idx,mat); }
// kváder medzi dvoma bodmi
function skBlock(a,b,w,y0,y1,mat,solid){
  const L=Math.hypot(b[0]-a[0],b[1]-a[1]), x=(a[0]+b[0])/2, z=(a[1]+b[1])/2, g=groundH(x,z), r=Math.atan2(b[1]-a[1],b[0]-a[0]), o=new THREE.Mesh(new THREE.BoxGeometry(L,y1-y0,w),mat);
  o.position.set(x,g+(y0+y1)/2,z); o.rotation.y=-r; o.castShadow=o.receiveShadow=true; scene.add(o); if(solid) artBarrier(x,z,L,w,r,'vin-sk'+Math.round(x*10)+'_'+Math.round(z*10),g+y1); return o; }
// šikmá plocha (bank): hrana a–b vo výške h, klesá v smere (dx,dz)
function skBank(a,b,dx,dz,h,mat){ const g=(p,y)=>[p[0],groundH(p[0],p[1])+y,p[1]], A=g(a,h), B=g(b,h), a2=[a[0]+dx,a[1]+dz], b2=[b[0]+dx,b[1]+dz], C=g(b2,.1), D=g(a2,.1), E=g(a,0), F=g(b,0);
  const m=skMesh([...A,...B,...C,...D],[0,1,2,0,2,3],mat); m.castShadow=true; const s=new THREE.BufferGeometry(); s.setAttribute('position',new THREE.Float32BufferAttribute([...A,...E,...F,...A,...F,...B, ...A,...D,...E, ...B,...F,...C],3)); s.computeVertexNormals(); scene.add(new THREE.Mesh(s,vmMat('skS',0xaeb0ae))); }

function vinBuildSkate(){
  const path=vmMat('skP',0xc9c7be), con=vmMat('skC',0xbfc2c2), obs=vmMat('skO',0xd3d5d3), steel=vmMat('skR',0x7f868b);
  skRibbon(SKP.ring,4,.07,path,true); for(const p of SKP.paths) skRibbon(p,2.6,.08,path,false);
  skFlat(SKP.street,SKP.hole,.1,con);
  // prekážky street časti (poloha z leteckej fotky, výšky odhad)
  for(const [a,b,w,h] of SKP_BLOCKS) skBlock(a,b,w,0,h,obs,true);
  for(const [a,b] of SKP_RAILS){ skBlock(a,b,.07,.42,.49,steel); for(const t of [.1,.9]){ const x=a[0]+(b[0]-a[0])*t, z=a[1]+(b[1]-a[1])*t; skBlock([x-.03,z],[x+.03,z],.06,0,.45,steel); } }
  for(const [a,b,dx,dz,h] of SKP_BANKS){ skBank(a,b,dx,dz,h,con); const L=Math.hypot(b[0]-a[0],b[1]-a[1]), k=.12/Math.hypot(dx,dz);   // zvislý chrbát banku je prekážka, spredu sa po ňom vyjde
    artBarrier((a[0]+b[0])/2-dx*k,(a[1]+b[1])/2-dz*k,L,.12,Math.atan2(b[1]-a[1],b[0]-a[0]),'vin-bank'+Math.round(a[0]*10),groundH((a[0]+b[0])/2,(a[1]+b[1])/2)+h-.12); }
  for(const [a,b] of SKP_BENCH) skBlock(a,b,.6,0,.45,obs,true);           // lavice
  for(let i=0;i<5;i++) skBlock([1988.4+i*1.2,-154],[1988.4+i*1.2,-154.9],.06,0,.8,steel);                                                                                // stojany na bicykle

  // bazén: násyp → okraj → vnútorný oblúk → dno; obrys vyhladený
  const { H, c, gy, O }=skBowl(), S=O.length;
  const rings=(L,mat)=>{ const pos=[], idx=[]; for(const [k,off,y] of L) for(const p of O){ const dx=p.x-c[0], dz=p.z-c[1], r=Math.hypot(dx,dz), q=(r*k+off)/r, x=c[0]+dx*q, z=c[1]+dz*q; pos.push(x,y===null? groundH(x,z)-.05 : gy+y,z); }
    for(let a=0;a<L.length-1;a++) for(let i=0;i<S;i++){ const j=(i+1)%S, p=a*S+i, q=a*S+j; idx.push(p,q,p+S,q,q+S,p+S); } const m=skMesh(pos,idx,mat); m.castShadow=true; };
  rings([[1,2.6,null],[1,.05,H-.1]],vmMat('skG',0x6f8a4a)); rings([[1,.05,H-.25],[1,0,H]],obs); rings([[1,0,H],[1,-1.15,H]],obs); rings([[1,-1.15,H],[1,-1.2,H-.07]],steel);
  const pr=[]; for(let i=0;i<=7;i++){ const a=i/7*Math.PI/2; pr.push([1-SKP.bowlW*Math.sin(a),-1.2,.08+(H-.15)*(1-Math.sin(a))**1.4]); } pr.push([.02,0,.08]); rings(pr,vmMat('skB',0xa9aeb1));
  { const pts=namCcw(O.filter((p,i)=>i%4===0).map(p=>VP(p.x,p.z))), b={ pts, cx:c[0], cz:c[1], area:Math.abs(polyArea(pts)), levels:0, type:'barrier', noRender:true, id:'vin-bowl', rad:12, yT:gy+H, carOnly:true }; WORLD.buildings.push(b); WORLD.bldGrid.add(c[0],c[1],b); }

  // cvičisko a červené srdce
  const disc=(r,dy,m)=>{ const P=[]; for(let i=0;i<28;i++) P.push([1988.5+r*Math.cos(i/28*2*Math.PI),-112+r*Math.sin(i/28*2*Math.PI)]); skFlat(P,null,dy,m); };
  disc(6.1,.19,vmMat('skY',0xd9b98a)); disc(5.1,.21,vmMat('skN',0xc9764c)); const blk=vmMat('skK',0x2b2d30);
  for(const [x,z] of [[1985.6,-115.2],[1991.8,-109.4],[1991.4,-114.6]]) skBlock([x-.5,z],[x+.5,z],.8,0,1.5,blk,true);
  for(const [x,z,l,h] of [[1986.6,-111,3,2.4],[1986.6,-113,3,2.4],[1989.5,-108.4,2,2],[1989,-112.4,2.4,1.4]]){ skBlock([x-l/2,z],[x+l/2,z],.06,h-.06,h,steel); for(const s of [-.5,.5]) skBlock([x+l*s-.04,z],[x+l*s+.04,z],.08,0,h,steel); }
  { const h=new THREE.Shape(); h.moveTo(0,0); h.bezierCurveTo(-1.3,1,-1,2,-.45,1.9); h.bezierCurveTo(-.15,1.85,0,1.6,0,1.45); h.bezierCurveTo(0,1.6,.15,1.85,.45,1.9); h.bezierCurveTo(1,2,1.3,1,0,0); const o=new THREE.Mesh(new THREE.ExtrudeGeometry(h,{ depth:.4, bevelEnabled:false }),vmMat('skH',0xc6231f)); o.position.set(1979.4,groundH(1979.4,-100)+.15,-100); o.castShadow=true; scene.add(o); artBarrier(1979.4,-99.8,1.6,.6,0,'vin-heart',groundH(1979.4,-100)+2); }

  // červené viacúčelové ihrisko s čiarami, košmi a zelenou sieťou
  const C=SKP.court.map(q=>VP(q[0],q[1])), f=biedFrame(C[0],C[1]), LL=Math.hypot(C[2].x-C[1].x,C[2].z-C[1].z), sg=(C[2].x-C[1].x)*f.nx+(C[2].z-C[1].z)*f.nz>0? 1 : -1, W=f.L, q=(u,v)=>{ const p=biedPt(f,u,sg*v); return [p.x,p.z]; };
  skFlat(SKP.court,null,.08,vmMat('skQ',0xb33a35)); const wl=vmMat('skW',0xf0eeea), ln=(a,b)=>skRibbon([a,b],.1,.11,wl,false), gr=vmMat('skE',0x2f8a5a);
  const m=1; ln(q(m,m),q(W-m,m)); ln(q(m,LL-m),q(W-m,LL-m)); ln(q(m,m),q(m,LL-m)); ln(q(W-m,m),q(W-m,LL-m)); ln(q(m,LL/2),q(W-m,LL/2));
  const ring=[]; for(let i=0;i<24;i++) ring.push(q(W/2+1.8*Math.cos(i/24*2*Math.PI),LL/2+1.8*Math.sin(i/24*2*Math.PI))); skRibbon(ring,.1,.11,wl,true);
  for(const [v,s] of [[m,1],[LL-m,-1]]){ ln(q(W/2-2.4,v),q(W/2-1.8,v+s*5.8)); ln(q(W/2+2.4,v),q(W/2+1.8,v+s*5.8)); ln(q(W/2-1.8,v+s*5.8),q(W/2+1.8,v+s*5.8)); const arc=[]; for(let i=0;i<=16;i++) arc.push(q(W/2+6.2*Math.cos(i/16*Math.PI),v+s*(1.2+6.2*Math.sin(i/16*Math.PI)))); skRibbon(arc,.1,.11,wl,false);
    const p0=q(W/2-.06,v-s*.5), p1=q(W/2+.06,v-s*.5); skBlock(p0,p1,.12,0,3.4,steel); skBlock(q(W/2,v-s*.5),q(W/2,v+s*.7),.1,3.2,3.32,steel); skBlock(q(W/2-.9,v+s*.7),q(W/2+.9,v+s*.7),.05,2.9,3.95,wl);
    const h=q(W/2,v+s*.98), t=new THREE.Mesh(new THREE.TorusGeometry(.23,.02,6,16),vmMat('skT',0xd9682a)); t.position.set(h[0],groundH(h[0],h[1])+3.05,h[1]); t.rotation.x=Math.PI/2; scene.add(t); }
  const net=new THREE.MeshLambertMaterial({ map:skNetTex(), alphaTest:.35, side:THREE.DoubleSide, color:0x3f9a68 });
  const cor=[q(-.4,-.4),q(W+.4,-.4),q(W+.4,LL+.4),q(-.4,LL+.4)];
  for(let i=0;i<4;i++){ const a=cor[i], b=cor[(i+1)%4], L=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.round(L/3.5), hh=i%2? 2.5 : 4, gap=i===3; for(let k=0;k<n;k++){ const A=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n], B=[a[0]+(b[0]-a[0])*(k+1)/n,a[1]+(b[1]-a[1])*(k+1)/n];
      skBlock([A[0]-.04,A[1]],[A[0]+.04,A[1]],.08,0,hh,gr); if(gap && k===n>>1) continue; skBlock(A,B,.05,hh-.05,hh,gr); const o=skBlock(A,B,.01,.05,hh-.05,net,false), uv=o.geometry.attributes.uv; o.castShadow=false; for(let j=0;j<uv.count;j++) uv.setXY(j,uv.getX(j)*3.5,uv.getY(j)*hh);
      artBarrier((A[0]+B[0])/2,(A[1]+B[1])/2,L/n,.15,Math.atan2(B[1]-A[1],B[0]-A[0]),'vin-net'+i+'_'+k,groundH(A[0],A[1])+hh); } }
}
function skNetTex(){ const t=new THREE.CanvasTexture(texCanvas(128,128,(g,w,h)=>{ g.clearRect(0,0,w,h); g.strokeStyle='#fff'; g.lineWidth=3; for(let i=-8;i<=16;i++){ g.beginPath(); g.moveTo(i*16,0); g.lineTo(i*16+h,h); g.stroke(); g.beginPath(); g.moveTo(i*16,0); g.lineTo(i*16-h,h); g.stroke(); } })); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; }

function vinBuild(){ vinBuildBilla(); vinBuildBiedronka(); vinBuildSkate(); console.log('Vinohrady: galéria '+VIN.F1.toFixed(1)+' m, Biedronka '+VIN.F2.toFixed(1)+' m, skatepark'); }
