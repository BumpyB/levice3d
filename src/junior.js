'use strict';
// ================================================================
//  CK Junior – Mestské kultúrne stredisko (OSM 58381255) podľa troch fotiek: nízke biele krídla (vľavo kino, vpravo knižnica),
//  nad vstupom trojpodlažná doska so skosenými hnedými pásmi a bielymi rebrami, na streche nadstavba výťahu a nápis JUNIOR.
//  Pôdorys krídel a strieška vstupu sú z OSM, výška 15,4 m z LLS; dĺžka dosky (46 m) je odčítaná z leteckej fotky.
//  Odhad: strany obrátené do parku, rozmery okien v krídlach, znak na stene kina (zjednodušený).
//  Označenie robí shopsMark() (shops.js) a junMark(), stavba: junBuild() v staticBuild() v main.js.
// ================================================================
const JUN={ A0:{ x:242.1, z:184.9 }, ux:.532, uz:.847, a0:-16.5, a1:29.5, n0:-15, n1:1.1 };   // os u ide po priečelí (od kina ku knižnici), z von k parkovisku

// pás steny v osiach skupiny K: body [x,z] dole a hore; uv v metroch / s
function junBand(K,P0,y0,P1,y1,mat,s){
  const pos=[], uv=[], n=P0.length; for(let i=0;i<n;i++){ const j=(i+1)%n, a=P0[i], b=P0[j], c=P1[j], d=P1[i], L=Math.hypot(b[0]-a[0],b[1]-a[1])/s, k=Math.max(1,Math.round(L));
    pos.push(a[0],y0,a[1], b[0],y0,b[1], c[0],y1,c[1], a[0],y0,a[1], c[0],y1,c[1], d[0],y1,d[1]); uv.push(0,0,k,0,k,1,0,0,k,1,0,1); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.computeVertexNormals(); return K.add(g,mat,0,0,0); }
function junTex(draw){ const t=new THREE.CanvasTexture(texCanvas(128,96,draw)); t.wrapS=THREE.RepeatWrapping; t.anisotropy=8; return new THREE.MeshLambertMaterial({ map:t, side:THREE.DoubleSide }); }

function junBuild(){
  const b=SHOP.b.junior; if(!b) return; const J=JUN, f=biedFrame(J.A0,{ x:J.A0.x+J.ux*10, z:J.A0.z+J.uz*10 }), e0=biedPt(f,10,7), G0=groundH(e0.x,e0.z)+.08, F=G0+1.25;
  const K=biedKit(f,G0), { box, add }=K, M=shopMats(), YW=5.9, YT=15.4, y0=b.shY0, mat=c=>new THREE.MeshLambertMaterial({ color:c });
  const white=mat(0xe9e6de), brown=mat(0x6b5242), pink=mat(0xc99a92), step=mat(0xb9b1a2), dark=mat(0x33363a);
  const loc=p=>{ const dx=p.x-f.l.x, dz=p.z-f.l.z; return [dx*f.ux+dz*f.uz, dx*f.nx+dz*f.nz]; };

  // krídla: biele panely, tehlový sokel, zvislé okná s hnedými výplňami
  for(const e of b.shW){
    const [ua,za]=loc(e.a), [uc,zc]=loc(e.c), along=Math.abs(e.nx*f.nx+e.nz*f.nz)>.9, out=e.nx*f.nx+e.nz*f.nz>0, mu=(ua+uc)/2, mz=(za+zc)/2;
    const entry=along && out && mz<4 && mz>-3 && mu>0 && mu<20, cine=along && out && mu<0 && mz>3, lib=along && out && mu>19 && mz>20;
    facadeWall(e.a,e.c,y0,G0+YW,24,(g,W,H,sx,R,sy,L)=>{ const at=shMeter(g,R,sx,sy), y=v=>G0+v;
      if(entry){ brickFill(g,W,R,y0,y(YW),sx); const U=u=>(L-19.5)/2+u;                                        // vstupný trakt: tehla, výklady reštaurácie, dvere
        glassRect(g,U(.7)*sx,R(y(3.7)),5.4*sx,2.4*sy,'#e4e1da',4); glassRect(g,U(7.6)*sx,R(y(4.1)),6.2*sx,2.85*sy,'#d9d6cf',6); glassRect(g,U(15.2)*sx,R(y(3.7)),3.4*sx,2.4*sy,'#e4e1da',3);
        glassRect(g,U(1.6)*sx,R(y(5.3)),4*sx,.9*sy,'#3a3430',4); glassRect(g,U(13.8)*sx,R(y(5.3)),4.4*sx,.9*sy,'#3a3430',4); return; }
      facPlaster(g,W,H,'#e4e0d6'); g.fillStyle='rgba(90,85,75,.25)'; for(let u=3;u<L-1;u+=3) g.fillRect(u*sx,0,1.5,H);
      shBrickClip(g,W,H,R,sx,y0,y(.75),0,W); at(0,y(YW-.32),L,.32,'#f1eee7'); at(0,y(YW-.36),L,.05,'#8d3a33');
      const win=(u,w)=>{ at(u-.08,y(.8),w+.16,4.55,'#efece4'); at(u,y(.85),w,4.45,'#6b5242'); for(const [a,h] of [[1.7,1.15],[2.95,1.15]]){ g.fillStyle='#4a5a66'; g.fillRect(u*sx,R(y(a+h)),w*sx,h*sy); facWinMark(g,u*sx,R(y(a+h)),w*sx,h*sy); } for(let k=1;k<3;k++) at(u+w*k/3-.03,y(.85),.06,4.45,'#efece4'); at(u,y(2.84),w,.1,'#efece4'); };
      if(cine){ for(let i=0;i<5;i++) at(5+i*2.1,y(.55),1.7,.95,'#d3cec2'); g.fillStyle='#8a4a3c'; const cx=(L-5.2)*sx, cy=R(y(4.2)), r=.42*sy;                                   // znak: dve dlane s kruhom (zjednodušený)
        g.beginPath(); g.arc(cx,cy-r*.9,r*.36,0,7); g.fill(); g.lineWidth=r*.42; g.strokeStyle='#8a4a3c'; for(const s of [-1,1]){ g.beginPath(); g.moveTo(cx+s*r*.85,cy-r*1.2); g.quadraticCurveTo(cx+s*r*1.1,cy,cx+s*r*.2,cy+r*.5); g.lineTo(cx+s*r*.2,cy+r*1.3); g.stroke(); } return; }
      if(lib){ win(7.2,1.8); win(10.4,2.6); g.textAlign='center'; g.textBaseline='middle'; g.fillStyle='#26282b'; shFit(g,'KNIŽNICA',3.7*sx,.62*sy,'700','Georgia, "Times New Roman", serif'); const x=(L-2.6)*sx; g.fillText('KNIŽNICA',x,R(y(4.35)));
        g.fillRect(x-1.1*sx,R(y(3.72)),1.8*sx,.09*sy); g.beginPath(); g.moveTo(x+1.2*sx,R(y(3.67))); g.lineTo(x+.6*sx,R(y(3.9))); g.lineTo(x+.6*sx,R(y(3.44))); g.fill(); return; }
      if(L>7) for(let u=2.2;u<L-3.4;u+=6) win(u,2.5); }); }
  flatRoof(b.shopPts,G0+YW-.25,0x9a968c);

  // doska: 3 podlažia, na každom sa pás pod oknami vykláňa von a nad oknami vracia dnu
  const rect=o=>{ const c=.9, x0=J.a0-o, x1=J.a1+o, z0=J.n0-o, z1=J.n1+o; return [[x0+c,z1],[x1-c,z1],[x1,z1-c],[x1,z0+c],[x1-c,z0],[x0+c,z0],[x0,z0+c],[x0,z1-c]]; };
  const panel=junTex((g,w,h)=>{ g.fillStyle='#7d6250'; g.fillRect(0,0,w,h); g.fillStyle='rgba(255,255,255,.08)'; g.fillRect(0,0,w,h*.3); g.fillStyle='#ece9e2'; g.fillRect(0,0,9,h); g.fillRect(w-5,0,5,h); g.fillRect(0,0,w,7); g.fillRect(0,h-7,w,7); });
  const h=(YT-YW)/3, S=1.5, OUT=.75;
  for(let i=0;i<3;i++){ const y=YW+i*h, a=y+.75, c=y+2.2, t=y+h, T=i===2? .1 : 0; junBand(K,rect(0),y,rect(OUT),a,panel,S);
    const R1=rect(OUT); for(let k=0;k<8;k++){ const p=R1[k], q=R1[(k+1)%8], wl=biedPt(f,p[0],p[1]), wr=biedPt(f,q[0],q[1]);
      facadeWall(wr,wl,G0+a,G0+c,34,(g,W,H,sx,R,sy,L)=>{ g.fillStyle='#ece9e2'; g.fillRect(0,0,W,H); const n=Math.max(1,Math.round(L/S)), w=W/n, r=artRnd(97+i*31+k*7); for(let m=0;m<n;m++){ const lt=r(), x=m*w+w*.07, ww=w*.86; g.fillStyle=lt<.45?'#c3ccd0':lt<.7?'#93a3ad':'#3f4c56'; g.fillRect(x,H*.06,ww,H*.88); if(lt>=.45){ g.fillStyle='rgba(255,255,255,.22)'; g.fillRect(x,H*.06,ww*.4,H*.88); } facWinMark(g,x,H*.06,ww,H*.88); } }); }
    junBand(K,rect(OUT),c,rect(T? -.35 : 0),t,panel,S); }
  const roofP=o=>rect(o).map(q=>biedPt(f,q[0],q[1])); flatRoof(roofP(0),G0+YW+.02,0xd8d4ca); flatRoof(roofP(-.3),G0+YT-.12,0x9c988e);
  { const Q=rect(-.3); junBand(K,Q,YT-.15,Q,YT+.12,white,S); }
  box(brown,J.a0+1.5,J.a1-1.5,YW-.2,YW,J.n0+1,J.n1-.3);
  // nadstavba výťahu, antény, nápis
  box(pink,6.7,14.8,YT-.2,YT+2.4,-13.5,-7.5); { const q=o=>[[6.4-o,-7.2+o],[15.1+o,-7.2+o],[15.1+o,-13.8-o],[6.4-o,-13.8-o]]; junBand(K,q(.1),YT+2.3,q(-.35),YT+3.5,panel,1.5); flatRoof(q(-.35).map(p=>biedPt(f,p[0],p[1])),G0+YT+3.5,0x8f8b82); }
  box(dark,11.5,12.4,YT,YT+1.9,-7.5,-7.44); for(const [x,l] of [[12.5,4.5],[13.6,3.4]]) box(M.metal,x-.04,x+.04,YT+3.5,YT+3.5+l,-11,-10.92); for(const y of [5.2,6,6.8]) box(M.metal,11.5,13.6,YT+y,YT+y+.05,-11,-10.95);
  const jun=(g,W,H)=>{ g.clearRect(0,0,W,H); g.textAlign='center'; g.textBaseline='middle'; shFit(g,'JUNIOR',W*.96,H*.98,'900','"Arial Rounded MT Bold", "Arial Black", Arial, sans-serif'); g.fillStyle='#f6f5f0'; g.fillText('JUNIOR',W/2,H*.54,W*.98); };
  vinSign(K,jun,9,YT+1.35,-1.2,7.4,1.7,true); vinSign(K,jun,9,YT+1.35,-1.24,7.4,1.7,true,Math.PI); for(const x of [6,8,10,12]) box(M.metal,x-.03,x+.03,YT-.1,YT+.7,-1.3,-1.25);

  // vstup: mohutná strieška na múroch, schody
  box(white,6.3,15.1,4.35,5.3,0,6.4); box(white,6.3,6.8,-.3,4.35,2.6,6); box(white,14.6,15.1,-.3,4.35,2.6,6); box(step,6.8,14.6,-.4,1.25,0,3);
  for(let i=0;i<7;i++) box(step,6.8,14.6,-.4,1.25-(i+1)*.17,3+i*.4,3.4+i*.4);
  { const p=biedPt(f,10.7,3); artBarrier(p.x,p.z,8.8,5.8,Math.atan2(f.uz,f.ux),'jun-vstup',G0+5.3); }
  for(const u of [6,9.5,13,16]){ const p=biedPt(f,u,19), y=groundH(p.x,p.z)-G0; box(dark,u-.04,u+.04,y,y+1.1,18.96,19.04); add(new THREE.CylinderGeometry(.16,.24,.16,10),dark,u,y+.08,19); }
  console.log('CK Junior: doska '+(J.a1-J.a0)+' m, vstup '+F.toFixed(1)+' m');
}
// strieška vstupu je v OSM samostatná stavba; všeobecné kreslenie by z nej spravilo vežu
function junMark(){ for(const b of WORLD.buildings) if(b.id===1376595135 || !b.custom && Math.hypot(b.cx-245.7,b.cz-195.1)<4 && b.area<90){ b.custom='jun-strieska'; b.noRender=true; b.ghost=true; } }
function junClear(){ const f=biedFrame(JUN.A0,{ x:JUN.A0.x+JUN.ux*10, z:JUN.A0.z+JUN.uz*10 }); for(const [u,z] of [[6,3],[13,3],[8,9],[12,9],[9,15],[12,15]]){ const p=biedPt(f,u,z); artClear(p.x,p.z,3.4); } }
