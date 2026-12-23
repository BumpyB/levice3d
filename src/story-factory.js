'use strict';
// Levice 3D – Závod Fušer zvnútra (stf*): výrobná hala z misie „Zmena za dve eurá“ a jej prevádzka (pás, paleta, vozík)
/* Firma, nápisy aj zariadenie sú vymyslené; skutočný je len pôdorys haly, v ktorej škatuľa interiéru leží. Stavia sa pri prvom použití ako predajňa
   v story-places.js (stpBox, stpCyl): farby a tiene sú zapečené vo vrcholoch, steny a stroje majú vlastné prekážky (ghost, kým je hráč vonku).
   Vojsť sa dá len v misii: stfOn() / stfOff(). Súradnice: f = pozdĺž haly, s = vpravo. Pás ide po f na mieste s = −3,6, palety sú za uličkou
   vysokozdvižného vozíka (s = 2,2 až 5,4), takže hráč s každou škatuľou prechádza cez ňu. */
const STF={ x:290.7, z:2913, h:.98, L:25, W:14.5, H:7, id:58397734, ready:false, G:null, b:null, nr:false, y:0, sol:[], men:[], rob:[], blob:null, hand:null, lamp:[], hum:0, nt:1, t:0 };
function stfPt(f, s){ const c=Math.cos(STF.h), n=Math.sin(STF.h); return { x:STF.x+c*f-n*s, z:STF.z+n*f+c*s }; }
function stfQ(x, z){ const c=Math.cos(STF.h), n=Math.sin(STF.h), a=x-STF.x, b=z-STF.z; return { f:a*c+b*n, s:-a*n+b*c }; }
// veľká tabuľa firmy: visí v hale aj na dvore (stmZfYard)
function stfSignTex(){
  return new THREE.CanvasTexture(texCanvas(512,168,(g,w,H)=>{ g.fillStyle='#17406e'; g.fillRect(0,0,w,H); g.fillStyle='#fff'; g.textAlign='center'; g.textBaseline='middle'; g.font='900 92px Segoe UI, Arial, sans-serif'; g.fillText('ZF',w*.17,H*.5); g.font='800 38px Segoe UI, Arial, sans-serif'; g.fillText('ZÁVOD FUŠER',w*.64,H*.36,w*.62); g.font='600 25px Segoe UI, Arial, sans-serif'; g.fillText('prijmeme kohokoľvek na čokoľvek',w*.64,H*.7,w*.62); }));
}
const STF_BELT={ f0:-14.6, f1:-.95, s:-3.6, y:.82 }, STF_PAL={ f:1.5, s:9.3 }, STF_LANE={ a:2.2, b:5.4, m:3.8, f:19 };
function stfLook(i){ return Object.assign(STO_LOOKS.cit(i),{ shirt:0x2f5a8a, pants:0x2b3f5c, shoe:0x2a2018 },i%3===0? { cap:0xf4f4f0 } : {},i%4===1? { vest:0xe8d020 } : {}); }

function stfBuild(){
  const S=STF; if(S.ready) return; S.ready=true; S.b=WORLD.buildings.find(b=>b.id===S.id); const t0=performance.now(), { L,W,H }=S; let y=-1e9; for(let f=-L;f<=L;f+=2) for(let s=-W;s<=W;s+=2){ const p=stfPt(f,s); y=Math.max(y,groundH(p.x,p.z)); } S.y=y+.05;
  let sd=40961; const rnd=()=>{ sd=(sd*16807)%2147483647; return (sd&0xfffffff)/0x10000000; }, B={ p:[], c:[] }, bx=(...a)=>stpBox(B,...a);
  const solid=(f0,f1,s0,s1,h)=>{ let pts=[[f0,s0],[f1,s0],[f1,s1],[f0,s1]].map(q=>stfPt(q[0],q[1])); if(polyArea(pts)<0) pts.reverse(); const c=stfPt((f0+f1)/2,(s0+s1)/2), b={ pts, cx:c.x, cz:c.z, area:(f1-f0)*(s1-s0), levels:0, type:'barrier', id:'zf'+S.sol.length, rad:Math.hypot(f1-f0,s1-s0)/2+.4, yT:S.y+h, ghost:true, noRender:true };
    for(let a=f0;;a=Math.min(f1,a+14)){ for(let e=s0;;e=Math.min(s1,e+14)){ const p=stfPt(a,e); WORLD.bldGrid.add(p.x,p.z,b); if(e>=s1) break; } if(a>=f1) break; } S.sol.push(b); return b; };
  const wl=0xd6dbdd, wn=0x4a6072, st=0x5d7284, ye=0xe8b820, gy=0x3a3f45, or=0xe0701c, dk=0x1c1e21;
  // plášť: vlnitý plech, tmavý pás dole, stĺpy a väzníky, svietidlá
  bx(-L,-L,0,H,-W,W,wl,'X'); bx(L,L,0,H,-W,W,wl,'x'); bx(-L,L,0,H,-W,-W,wl,'Z'); bx(-L,L,0,H,W,W,wl,'z'); bx(-L,L,H,H,-W,W,0x8b949a,'y',1.1);
  for(let f=-L;f<L;f+=1){ bx(f,f+.5,1.28,H,-W+.012,-W+.012,wl,'Z',.93); bx(f,f+.5,1.28,H,W-.012,W-.012,wl,'z',.93); bx(f,f+.5,H-.012,H-.012,-W,W,0x8b949a,'y',.98); } for(let s=-W;s<W;s+=1){ bx(-L+.012,-L+.012,1.28,H,s,s+.5,wl,'X',.93); bx(L-.012,L-.012,1.28,H,s,s+.5,wl,'x',.93); }
  for(const [a,b,c] of [[0,1.2,wn],[1.2,1.28,ye]]){ bx(-L+.02,-L+.02,a,b,-W,W,c,'X'); bx(L-.02,L-.02,a,b,-W,W,c,'x'); bx(-L,L,a,b,-W+.02,-W+.02,c,'Z'); bx(-L,L,a,b,W-.02,W-.02,c,'z'); }
  for(let f=-20;f<=20;f+=8){ for(const [a,b] of [[-W,-W+.36],[W-.36,W]]) bx(f-.16,f+.16,0,H,a,b,st); bx(f-.13,f+.13,H-.6,H,-W,W,st,'xXy'); for(const s of [-W+.36,W-.36]) bx(f-.17,f+.17,0,.5,s-.02,s+.02,ye); }
  for(const s of [-9,-3.6,3.8,9.3]) for(let f=-23;f<23;f+=4.6) bx(f,f+2.6,H-.86,H-.78,s-.15,s+.15,0xffffff,'yxXzZ',1.7);
  bx(-L,L,5.1,5.7,-12.7,-12.1,0xa9b2b8,'yZz'); for(let f=-24;f<25;f+=2.4) bx(f,f+.08,5.06,5.74,-12.74,-12.06,0x8a9399); for(let f=-22;f<24;f+=4.8) bx(f,f+.5,4.92,5.1,-12.6,-12.2,0x6d757b);                 // vzduchotechnika
  bx(-9.35,-8.75,5.45,6.05,-W,W,ye,'xXyY'); bx(-9.5,-8.6,5.2,5.5,5.9,6.9,gy); for(const e of [6.2,6.6]) bx(-9.07,-9.03,3.9,5.2,e-.02,e+.02,0x22262a); bx(-9.2,-8.9,3.55,3.95,6.2,6.6,ye);                       // žeriavová dráha s hákom
  for(const [f,F] of [[-L,'X'],[L,'x']]){ const e=f<0? .03 : -.03; for(let k=0;k<12;k++) bx(f+e,f+e,.1+k*.3,.38+k*.3,1.9,5.7,k%2? 0xbfc6ca : 0xb0b8bd,F); bx(f+e,f+e,0,.1,1.9,5.7,0xfff6da,F,1.5); for(const s of [1.8,5.7]) bx(Math.min(f,f+e*5),Math.max(f,f+e*5),0,3.75,s,s+.12,ye); bx(Math.min(f,f+e*5),Math.max(f,f+e*5),3.7,3.95,1.8,5.82,gy); }      // rolovacie brány
  // čiary na podlahe: ulička vozíka, prechod, miesto pre paletu
  for(const s of [STF_LANE.a,STF_LANE.b]) bx(-L,L,.012,.012,s-.06,s+.06,ye,'Y'); for(let k=0;k<7;k++) bx(-.9+k*.44,-.68+k*.44,.013,.013,2.35,5.25,0xf0f0ea,'Y'); for(const [a,b,c,d] of [[.55,2.45,8.35,8.43],[.55,2.45,10.17,10.25],[.55,.63,8.35,10.25],[2.37,2.45,8.35,10.25]]) bx(a,b,.012,.012,c,d,ye,'Y');
  // baliaci stroj a pás
  { const { f0,f1,s:c,y:t }=STF_BELT; solid(-19.2,f0,-5.3,-1.9,2.5); bx(-19.2,f0,0,2.35,-5.3,-1.9,0x3a6a98); bx(-19.22,f0+.02,1.72,1.95,-5.32,-1.88,ye); bx(f0+.01,f0+.01,.7,1.5,c-.52,c+.52,0x101418,'X'); bx(f0+.02,f0+.02,1.98,2.24,-5.0,-3.9,0x14181c,'X'); bx(-18.3,-16.2,.9,1.6,-1.89,-1.89,0x8fd0e0,'Z',1.2); bx(-15.6,-15,.9,1.65,-1.9,-1.72,0xd5dade); bx(-15.55,-15.05,1.3,1.6,-1.715,-1.715,0x2a7a5a,'Z',1.4); bx(-18.6,-17.4,2.35,3.1,-4.6,-3.4,0x5d6a75); bx(-18.2,-17.8,3.1,H,-4.2,-3.8,0xa9b2b8);
    solid(f0,f1+.05,c-.55,c+.55,1.05); bx(f0,f1,t-.09,t,c-.42,c+.42,dk,'Yy',1.25); for(const s of [-.5,.42]) bx(f0,f1,t-.12,t+.09,c+s,c+s+.08,ye); bx(f1-.02,f1+.05,t-.12,t+.14,c-.5,c+.5,ye); for(let f=f0+1;f<f1;f+=2.5) for(const s of [-.46,.4]) bx(f,f+.08,0,t-.1,c+s,c+s+.07,gy); bx(f1-1.5,f1-.7,.12,.55,c-.3,c+.3,0x3a6a98); }
  // montážna linka vľavo: stôl s debničkami a polica nad ním
  solid(-7,4.2,-9.5,-8.5,1.1); bx(-7,4.2,.84,.9,-9.5,-8.5,0xb9c0c4); bx(-7,4.2,.6,.82,-8.52,-8.5,0x4f6272,'Z'); for(let f=-6.9;f<4.3;f+=2.2) for(const s of [-9.45,-8.6]) bx(f,f+.07,0,.84,s,s+.07,gy); bx(-7,4.2,2.08,2.12,-8.8,-8.5,0x9aa2a8); for(let f=-6.9;f<4.3;f+=2.2) bx(f,f+.05,.9,2.7,-8.6,-8.54,gy); bx(-6.8,4,2.62,2.68,-8.95,-8.6,0xffffff,'yYzZ',1.6);
  for(let f=-6.7;f<4;f+=.62){ const c=[0xc8443a,0x2f7fd0,ye,0x3d9a5a][(f*7|0)&3], w=.3+rnd()*.2; bx(f,f+w,2.12,2.28,-8.79,-8.52,c); if(rnd()<.75) bx(f+.05,f+.05+w*.7,.9,.98+.12*rnd(),-9.3+rnd()*.3,-8.9,rnd()<.5? 0x8a9298 : 0x5d666e); }
  // obrábacie stroje pri ľavej stene
  for(const [i,f] of [-23.4,-12.6,-7.9,6.4+9.4].entries()){ solid(f,f+3.6,-W,-11.9,2.5); bx(f,f+3.6,0,2.35,-W,-11.9,0xe4e2d6); bx(f,f+3.6,0,.35,-11.9,-11.88,0x2f5a8a,'Z'); bx(f+.35,f+2.2,.95,1.95,-11.88,-11.88,0x16323c,'Z'); bx(f+.45,f+2.1,1.05,1.85,-11.87,-11.87,i%2? 0x3f8a94 : 0x5ab0b8,'Z',1.1); bx(f+1.24,f+1.31,.95,1.95,-11.9,-11.85,0x9aa2a8); bx(f+2.55,f+3.3,1.0,1.85,-11.9,-11.72,0x4f5a62); bx(f+2.65,f+3.2,1.4,1.75,-11.715,-11.715,0x7ad0a0,'Z',1.2); bx(f+3.1,f+3.2,2.35,2.9,-12.4,-12.3,gy); bx(f+3.06,f+3.24,2.6,2.75,-12.44,-12.26,0x3dbb5a,'xXzZ',1.5); bx(f+3.06,f+3.24,2.75,2.9,-12.44,-12.26,0xd87a1a); }
  // robotická bunka za oplotením
  solid(6.2,14.8,-10.6,-5.2,2); for(let f=6.2;f<14.9;f+=1.72) for(const s of [-10.6,-5.2]) bx(f-.03,f+.03,0,2.05,s-.03,s+.03,ye); for(let s=-10.6;s<=-5.1;s+=1.8) for(const f of [6.2,14.8]) bx(f-.03,f+.03,0,2.05,s-.03,s+.03,ye); for(const h of [.2,1.1,2.0]){ for(const s of [-10.6,-5.2]) bx(6.2,14.8,h,h+.03,s-.012,s+.012,gy,'YyzZ'); for(const f of [6.2,14.8]) bx(f-.012,f+.012,h,h+.03,-10.6,-5.2,gy,'YyxX'); }
  bx(9.6,11.4,0,.72,-8.5,-7.3,0x5d666e); bx(9.8,11.2,.72,.8,-8.35,-7.45,0xb9c0c4); bx(10.1,10.9,.8,1.12,-8.15,-7.65,0x8a9298); for(const f of [8,13]) stpCyl(B,f,-7.9,0,.3,.42,gy,14);
  // regály pri pravej stene: medzera uprostred je pre plagát nad paletou
  for(const [a,b] of [[-23.5,-4.25],[7.25,23.75]]){ solid(a,b,11.9,W,5.6); const n=Math.round((b-a)/2.75), w=(b-a)/n; for(let k=0;k<=n;k++) for(const s of [12,14]) bx(a+k*w-.05,a+k*w+.05,0,5.7,s-.05,s+.05,0x2f5fa8); for(let q=0;q<3;q++){ const yb=.14+q*1.95; for(const s of [11.97,14.03]) bx(a,b,yb-.12,yb,s-.04,s+.04,or); bx(a,b,yb-.03,yb,12,14,0x9aa2a8,'Yy');
      for(let k=0;k<n;k++) for(const u of [0,1]){ if(rnd()<.13) continue; const f=a+k*w+.14+u*(w/2-.02), l=w/2-.24, c=rnd()<.7? 0xb58a52 : STP_PAL[rnd()*12|0][0], h=.5+rnd()*.85; bx(f,f+l,yb+.02,yb+.13,12.1,13.7,0x9a7444); bx(f+.03,f+l-.03,yb+.13,yb+.13+h,12.15,13.65,c,'xXYz',.88+.2*rnd()); bx(f+.03+l*.42,f+.03+l*.52,yb+.13,yb+.13+h,12.145,12.145,0xe2d2a8,'z'); if(rnd()<.6) bx(f+.12,f+.38,yb+.2,yb+.36,12.14,12.14,0xf4f4f0,'z'); } } }
  // hotové palety vedľa pracoviska, sudy
  for(const [f,s,n] of [[-3.2,9.3,4],[-1.15,9.3,3],[4.6,9.3,4],[6.9,9.3,2],[9.2,9.3,4],[-12,9.3,4],[-9.6,9.3,3],[14.6,9.3,4]]){ solid(f-.7,f+.7,s-.72,s+.72,1.7); for(let k=0;k<5;k++) bx(f-.62,f+.62,.12,.17,s-.62+k*.27,s-.46+k*.27,0x9a7444); for(const e of [-.55,0,.45]) bx(f+e,f+e+.1,0,.12,s-.62,s+.62,0x86643a); for(let q=0;q<n;q++) for(let u=0;u<2;u++) for(let v=0;v<3;v++) bx(f-.58+u*.59,f-.02+u*.59,.18+q*.36,.52+q*.36,s-.6+v*.405,s-.21+v*.405,0xb58a52,'xXYzZ',.86+.2*rnd()); }
  for(const [f,s,c] of [[-21.5,-6.4,0x2f5fa8],[-20.8,-6.9,0xc8443a],[-21.3,-7.3,0x2f5fa8],[21.6,-13.2,0xc8443a],[22.4,-13.5,0x3d9a5a]]){ stpCyl(B,f,s,0,.9,.3,c,12,0x9aa2a8); solid(f-.3,f+.3,s-.3,s+.3,.9); }
  // záchod na mince a stôl majstra
  bx(-L+.03,-L+.03,0,2.15,-9.6,-8.6,0x6a7a86,'X'); bx(-L+.03,-L+.14,.95,1.25,-8.45,-8.2,ye); solid(3.6,5.2,-1.5,-.6,1.1); bx(3.6,5.2,.98,1.04,-1.5,-.6,0x9a7444); for(const f of [3.65,5.1]) for(const s of [-1.45,-.7]) bx(f,f+.05,0,.98,s,s+.05,gy); bx(3.9,4.3,1.04,1.07,-1.3,-.9,0xf4f4f0); bx(4.6,4.85,1.04,1.22,-1.2,-.95,0xc8443a);
  // obvod
  solid(-L-.6,-L,-W-.6,W+.6,H); solid(L,L+.6,-W-.6,W+.6,H); solid(-L,L,-W-.6,-W,H); solid(-L,L,W,W+.6,H);
  const G=new THREE.Group(), m=new THREE.MeshBasicMaterial({ vertexColors:true }); m.userData.glow=true; G.add(new THREE.Mesh(stpGeo(B),m)); S.mat=m;
  { const tx=new THREE.CanvasTexture(texCanvas(512,512,(g,w,h)=>{ g.fillStyle='#8f9890'; g.fillRect(0,0,w,h); for(let i=0;i<1700;i++){ g.fillStyle=i%2? 'rgba(48,54,50,.07)' : 'rgba(255,255,255,.09)'; const r=2+Math.random()*13; g.beginPath(); g.ellipse(Math.random()*w,Math.random()*h,r,r*.4,Math.random()*3,0,7); g.fill(); } g.strokeStyle='rgba(28,30,28,.16)'; g.lineWidth=5; for(let i=0;i<5;i++){ const y=Math.random()*h; g.beginPath(); g.moveTo(0,y); g.bezierCurveTo(w*.3,y+30,w*.7,y-30,w,y); g.stroke(); } g.strokeStyle='rgba(40,44,42,.45)'; g.lineWidth=2; g.strokeRect(0,0,w,h); })); tx.wrapS=tx.wrapT=THREE.RepeatWrapping; tx.anisotropy=4;
    const p=new THREE.PlaneGeometry(2*L,2*W), u=p.attributes.uv; for(let i=0;i<u.count;i++) u.setXY(i,u.getX(i)*2*L/6.25,u.getY(i)*2*W/6.25); p.rotateX(-Math.PI/2); const fm=new THREE.MeshBasicMaterial({ map:tx }); fm.userData.glow=true; G.add(new THREE.Mesh(p,fm)); }
  // tabuľa firmy na čelnej stene a pod stropom, ostatné nápisy z jedného atlasu
  { const T=[['BALENIE','#17406e','#ffffff'],['DNÍ BEZ ÚRAZU: 0','#f4f4ee','#b3201a','rekord: 1'],['ÚSMEV JE V POPISE PRÁCE','#e8b820','#1c1e21'],['NORMA JE LEN ČÍSLO','#17406e','#ffffff','zajtra bude väčšie'],['POZOR, VOZÍK MÁ PREDNOSŤ','#e8b820','#1c1e21'],['WC 0,50 €','#17406e','#ffffff','drobné má majster'],['ZAMESTNANEC MESIACA','#2f7a46','#ffffff','Majster Šichta · už 84. raz'],['EXPEDÍCIA','#17406e','#f2c52a']], mt=new THREE.MeshBasicMaterial({ map:stpSignTex(T) }); mt.userData.glow=true;
    const sg=(i,w,h,f,yy,s,ry)=>{ const p=new THREE.PlaneGeometry(w,h), u=p.attributes.uv; for(let k=0;k<4;k++) u.setY(k,1-(i+1-u.getY(k))/8); const q=new THREE.Mesh(p,mt); q.position.set(f,yy,s); q.rotation.y=ry; G.add(q); }, X=-Math.PI/2;
    const big=new THREE.MeshBasicMaterial({ map:stfSignTex() }); big.userData.glow=true; for(const [w,f,yy,s,r] of [[9.2,L-.06,4.6,-5.6,X],[6.2,-L+.06,5,-5,-X]]){ const q=new THREE.Mesh(new THREE.PlaneGeometry(w,w*168/512),big); q.position.set(f,yy,s); q.rotation.y=r; G.add(q); }
    for(const [i,w,h,f,yy,s] of [[0,3.4,.43,-.95,3.3,-3.6],[4,4.4,.55,-6.4,3.7,3.8],[4,4.4,.55,8.2,3.7,3.8]]){ sg(i,w,h,f-.02,yy,s,X); sg(i,w,h,f+.02,yy,s,-X); } sg(1,4.6,.58,L-.06,4.6,10,X); sg(1,4.6,.58,1.6,4.1,-W+.06,0); sg(2,6,.75,0,3.1,W-.06,Math.PI); sg(3,6,.75,-8,3.5,-W+.06,0); sg(5,1.5,.19,-L+.06,2.4,-9.1,-X); sg(6,3.8,.48,13.6,3.55,-W+.06,0); sg(7,3.6,.45,-L+.16,4.25,3.8,-X); sg(7,3.6,.45,L-.16,4.25,3.8,X);
    const po=new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(texCanvas(128,160,(g,w,h)=>{ const e=(c,x,y,a,b)=>{ g.fillStyle=c; g.beginPath(); g.ellipse(x,y,a,b,0,0,7); g.fill(); }; g.fillStyle='#d8b440'; g.fillRect(0,0,w,h); g.fillStyle='#cfe0ea'; g.fillRect(8,8,w-16,h-16); e('#2f5a8a',64,158,50,34); e('#e0a888',64,84,32,38); e('#f4f4f0',64,54,35,18); g.fillRect(28,54,74,7); for(const x of [50,78]){ e('#fff',x,80,10,8); e('#222',x,81,3,3); } g.fillStyle='#8a8a86'; g.fillRect(44,97,40,9); g.fillStyle='#d8b440'; for(const [a,b,c,d] of [[0,0,w,8],[0,h-8,w,8],[0,0,8,h],[w-8,0,8,h]]) g.fillRect(a,b,c,d); })) }); po.userData.glow=true; const q=new THREE.Mesh(new THREE.PlaneGeometry(1.12,1.4),po); q.position.set(13.6,2.52,-W+.06); G.add(q); }      // portrét zamestnanca mesiaca
  { const cl=new THREE.Group(), c={ p:[], c:[] }; stpCyl(c,0,0,0,.06,.62,0x2a2f34,28,0xf6f4ec); for(let k=0;k<12;k++){ const a=k*Math.PI/6, r=.5; stpBox(c,Math.cos(a)*r-.03,Math.cos(a)*r+.03,.062,.068,Math.sin(a)*r-.03,Math.sin(a)*r+.03,0x22262a,'Y'); } const d=new THREE.Mesh(stpGeo(c),m); cl.add(d);      // hodiny na čelnej stene; minútová ručička ide opačne, aby zmena neskončila priskoro
    const hd=(l,w,v)=>{ const e={ p:[], c:[] }; stpBox(e,-.05,l,.07,.076,-w,w,v,'Y'); const q=new THREE.Mesh(stpGeo(e),m); cl.add(q); return q; }; hd(.3,.03,0x22262a).rotation.y=.6; S.hand=hd(.46,.018,0xb3201a); cl.position.set(L-.08,5.2,1.6); cl.rotation.set(0,0,Math.PI/2); G.add(cl); }
  // dva roboty: podstavec, rameno, predlaktie, iskra
  for(const [f,a0] of [[8,0],[13,Math.PI]]){ const part=(w,h,d,c,x,yy)=>{ const e={ p:[], c:[] }; stpBox(e,-w/2,w/2,0,h,-d/2,d/2,c); const q=new THREE.Mesh(stpGeo(e),m); q.position.set(x||0,yy||0,0); return q; }, base=part(.5,.5,.5,or,f,.3), a=part(.26,1.35,.26,or,0,.42), b=part(.2,1.15,.2,or,0,1.3), t=part(.09,.34,.09,gy,0,1.12), k=new THREE.Mesh(new THREE.OctahedronGeometry(.16),new THREE.MeshBasicMaterial({ color:0xfff2b0 })); k.material.userData.glow=true; k.position.y=.42; t.add(k); b.add(t); a.add(b); base.add(a); base.position.z=-7.9; G.add(base); S.rob.push({ base, a, b, t, k, a0, u:f }); }
  { const tx=new THREE.CanvasTexture(texCanvas(64,64,(g,w,h)=>{ const q=g.createRadialGradient(32,32,3,32,32,31); q.addColorStop(0,'rgba(16,18,16,.55)'); q.addColorStop(1,'rgba(16,18,16,0)'); g.fillStyle=q; g.fillRect(0,0,w,h); })), p=new THREE.PlaneGeometry(1,.8); p.rotateX(-Math.PI/2); const q=S.blob=new THREE.InstancedMesh(p,new THREE.MeshBasicMaterial({ map:tx, transparent:true, depthWrite:false }),32); q.material.userData.glow=true; q.frustumCulled=false; q.count=0; q.renderOrder=1; G.add(q); }
  G.position.set(S.x,S.y+ROAD_Y,S.z); G.rotation.y=-S.h; G.visible=false; G.name='Závod Fušer – interiér'; scene.add(G); S.G=G;
  { const P=[[-L,-W],[L,-W],[L,W],[-L,W]].map(q=>stfPt(q[0],q[1])), X=P.map(p=>p.x), Z=P.map(p=>p.z); SURF_PADS.push({ pts:P, y:S.y, cx:S.x, cz:S.z, x0:Math.min(...X), x1:Math.max(...X), z0:Math.min(...Z), z1:Math.max(...Z) }); }
  console.log('Závod Fušer zvnútra: '+(B.p.length/9|0)+' trojuholníkov za '+(performance.now()-t0|0)+' ms');
}
function stfOn(){
  stfBuild(); const S=STF; for(const b of S.sol) b.ghost=b.noRender=false; if(S.b){ S.nr=S.b.noRender; S.b.ghost=S.b.noRender=true; } S.G.visible=true; stpInside(true,S.y+S.H,stfStep,stfLeave);
  const M=(i,f,s,a,mode)=>{ const A=actMake(stfLook(i)), p=stfPt(f,s); actPut(A,p.x,p.z,S.h+a); A.mode=mode; S.men.push(A); return A; };
  for(let k=0;k<5;k++) M(k*3+1,-6+k*2.1,-10.05,Math.PI/2,'idle').job=k*1.7+.5;                                              // montážna linka
  M(7,-15.3,-1.15,-Math.PI/2,'idle').job=.2; const c=M(12,-17,6.9,0,'carry'); actHold(c,actProp('parcel'),-1); c.loop=[[-5.2,6.9],[-17,6.9]]; M(9,5.75,8.25,-Math.PI/2,'slump');        // obsluha stroja, nosič (tá istá škatuľa tam a späť) a jeden, čo má práve prestávku
}
function stfOff(){ const S=STF; if(!STP.in || STP.step!==stfStep) return; for(const b of S.sol) b.ghost=b.noRender=true; if(S.b){ S.b.ghost=false; S.b.noRender=S.nr; } S.G.visible=false; for(const A of S.men) actFree(A); S.men.length=0; stpInside(false); }
// prerušená misia: hráč nesmie ostať zavretý v hale, postaví sa na dvor pred ňou
function stfLeave(){ stfOff(); if(!FOOT.on) return; const p=stmZfPt(-1,-4.4); car.x=p.x; car.z=p.z; car.y=stoSpotY(p.x,p.z); }
function stfStand(f, s, a){ const p=stfPt(f,s), h=STF.h+(a||0), F=FOOT; car.x=p.x; car.z=p.z; car.vx=car.vz=F.vx=F.vz=0; car.y=STF.y; car.h=h; Object.assign(F,{ aim:h, body:h, pitch:-.1, air:false, vy:0 }); camPos.set(p.x-Math.cos(h)*3,car.y+2.2,p.z-Math.sin(h)*3); }
const _stfM=new THREE.Matrix4();
function stfStep(dt){
  const S=STF, q=stfQ(car.x,car.z); if(!FOOT.on || Math.abs(q.f)>S.L+3 || Math.abs(q.s)>S.W+3){ stfOff(); return; } if(state!=='drive' && state!=='cine') return; S.t+=dt; const t=S.t; if(LABELS.length && LABELS[0].material.opacity) for(const l of LABELS) l.material.opacity=0;      // po filmovej scéne sa menovky miest zapnú, dnu nepatria
  for(const A of S.men){ if(A.job){ const w=t*3.1+A.job*5, k=Math.sin(w), n=Math.sin(w*.63); A.over={ lean:.2, aL:-.86+.22*k, aR:-.86-.22*k, eL:-.8-.2*n, eR:-.8+.2*n, sL:-.12, sR:.12, hx:.34, hy:.1*n }; } if(A.loop && !A.path){ const p=A.loop.shift(); A.loop.push(p); actGo(A,[stfPt(p[0],p[1])],1.25); A.over={ aL:-.45, aR:-.45, eL:-1.12, eR:-1.12, sL:0, sR:0 }; } actStep(A,dt); }
  let n=0; for(const A of S.men.concat(STO.men)) if(A.g.visible && !A.ride){ const dx=car.x-A.x, dz=car.z-A.z, d=Math.hypot(dx,dz); if(d<.55 && d>.001 && state==='drive'){ car.x+=dx/d*(.55-d); car.z+=dz/d*(.55-d); } if(n<31){ const g=stfQ(A.x,A.z); S.blob.setMatrixAt(n++,_stfM.makeTranslation(g.f,.016,g.s)); } }
  if(state==='drive') S.blob.setMatrixAt(n++,_stfM.makeTranslation(q.f,.016,q.s)); S.blob.count=n; S.blob.instanceMatrix.needsUpdate=true;
  for(const R of S.rob){ const u=t*.9+R.u; R.base.rotation.y=R.a0+.5*Math.sin(u*.7); R.a.rotation.z=-.5+.28*Math.sin(u); R.b.rotation.z=-1.35+.34*Math.sin(u*1.3+1); R.t.rotation.z=-.7+.3*Math.sin(u*2.1); R.k.visible=Math.sin(u*2.1)>.2 && Math.random()<.6; R.k.scale.setScalar(.5+Math.random()); }
  S.hand.rotation.y+=dt*.35; stfNoise(dt,q);
}
// hukot haly, lis, vzduch a cinknutie kovu; plánuje sa dopredu, po odchode samo dohrá
function stfNoise(dt, q){
  const S=STF, c=audio.ctx; if(!c || audio.muted || c.state!=='running') return; const t=c.currentTime, n=(f,a,d,v,ty,f1)=>{ const o=c.createOscillator(), g=c.createGain(); o.type=ty; o.frequency.setValueAtTime(f,t+a); if(f1) o.frequency.exponentialRampToValueAtTime(f1,t+a+d); g.gain.setValueAtTime(0,t+a); g.gain.linearRampToValueAtTime(v,t+a+Math.min(.25,d*.2)); g.gain.setValueAtTime(v,t+a+d*.6); g.gain.linearRampToValueAtTime(0,t+a+d); o.connect(g); g.connect(audio.master); o.start(t+a); o.stop(t+a+d+.03); };
  if(S.hum<t+.3){ const a=Math.max(0,S.hum-t); S.hum=t+a+1.7; n(52,a,2.2,.02,'triangle'); n(104,a,2.2,.011,'sine'); n(157,a,2.2,.0035,'sawtooth'); }
  if((S.nt-=dt)>0) return; S.nt=.9+Math.random()*1.7; const r=Math.random(); if(r<.45){ n(95,0,.16,.05,'sine',38); n(1500,.02,.05,.006,'square',700); } else if(r<.75) for(const f of [1870,2630,3410]) n(f,Math.random()*.03,.22,.009,'triangle'); else for(let k=0;k<5;k++) n(2400+Math.random()*2600,k*.03,.05,.004,'sawtooth');
}

/* ---------- pracovisko misie: pás, paleta, vozík ---------- */
// vysokozdvižný vozík: predok +x (vidly), stredom na podlahe
function stfForklift(){
  const e={ p:[], c:[] }, b=(...a)=>stpBox(e,...a), ye=0xe8a020, dk=0x22262a, g=new THREE.Group(); b(-1.15,.55,.22,.86,-.52,.52,ye); b(-1.2,-.62,.3,1.12,-.54,.54,0x3a3f45); b(-.6,.1,.86,1.0,-.3,.3,0x15171a); b(-.64,-.54,1.0,1.42,-.3,.3,0x15171a); b(.32,.44,.86,1.3,-.06,.06,dk); b(.24,.4,1.28,1.32,-.18,.18,dk);
  for(const s of [-.5,.44]){ b(.4,.47,.86,2.1,s,s+.06,dk); b(-1.0,-.93,1.1,2.1,s,s+.06,dk); b(.66,.76,.1,2.5,s*.62-.03,s*.62+.05,0x5d666e); b(.78,1.85,.1,.15,s*.55-.05,s*.55+.07,0x2a2d32); b(.76,.82,.1,.7,s*.55-.05,s*.55+.07,0x2a2d32); } b(-1.0,.47,2.1,2.16,-.5,.5,dk); b(.64,.78,1.3,1.38,-.33,.35,0x5d666e); b(-.98,-.86,2.16,2.3,-.07,.07,0xf07a1a);
  g.add(new THREE.Mesh(stpGeo(e),STF.mat)); const wm=new THREE.MeshBasicMaterial({ color:0x17191c }), hm=new THREE.MeshBasicMaterial({ color:0x8d9298 }); wm.userData.glow=hm.userData.glow=true; g.userData.w=[]; for(const [x,r] of [[.38,.29],[-.8,.24]]) for(const s of [-.5,.5]){ const w=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.18,16),wm), h=new THREE.Mesh(new THREE.BoxGeometry(r*1.2,.19,.07),hm); w.rotation.x=Math.PI/2; w.position.set(x,r,s); w.add(h); g.add(w); g.userData.w.push([w,r]); }
  const L={ p:[], c:[] }; stpBox(L,.86,1.9,.15,.27,-.5,.5,0x9a7444); for(let q=0;q<3;q++) for(let u=0;u<2;u++) for(let v=0;v<2;v++) stpBox(L,.88+u*.51,1.37+u*.51,.27+q*.36,.62+q*.36,-.49+v*.5,-.01+v*.5,0xb58a52,'xXYzZ',.86+.05*((u+v+q)%4)); g.add(new THREE.Mesh(stpGeo(L),STF.mat)); return g;
}
/* Vráti { n: preložené škatule, v: rýchlosť pásu, end / pal: kam treba stáť, carry(), step(dt) }. Škatuľu hráč vezme aj položí sám, keď príde na
   miesto. Vozík jazdí uličkou sem a tam, pred hráčom zastaví a zatrúbi. */
function stfJob(S){
  const T=STF_BELT, Pl=STF_PAL, La=STF_LANE, root=new THREE.Group(), at=(f,s)=>Object.assign(stfPt(f,s),{ y:STF.y }), bx=()=>stoBoxMesh(.46,.34,.4,0xb58a52,0,0,0); root.position.copy(STF.G.position); root.rotation.y=-STF.h; scene.add(root); STO.props.push(root);
  { const e={ p:[], c:[] }; for(let k=0;k<5;k++) stpBox(e,-.62,.62,.12,.17,-.62+k*.27,-.46+k*.27,0x9a7444); for(const u of [-.55,0,.45]) stpBox(e,u,u+.1,0,.12,-.62,.62,0x86643a); const p=new THREE.Mesh(stpGeo(e),STF.mat); p.position.set(Pl.f,0,Pl.s); root.add(p); const c=at(Pl.f,Pl.s); STO.boxes.push({ x:c.x, z:c.z, h:STF.h, y:STF.y, hl:.62, hw:.62, ht:.3 }); }
  const Q=[]; for(let k=0;k<8;k++){ const m=bx(); root.add(m); Q.push({ m, u:.2+k*1.7 }); } let have=null;                 // u: vzdialenosť od konca pásu
  const V=stfForklift(), D=S.act('jozo'), C={ x:0, z:0, h:STF.h, y:STF.y, hl:1.5, hw:.56, ht:2.2 }; root.add(V); STO.boxes.push(C); D.mode='drive'; D.ride=true; const K={ f:-15, d:1, v:0, w:0, hn:0, bt:0 };
  const R={ n:0, v:1.05, y:STF.y, end:at(-.25,T.s), pal:at(Pl.f,Pl.s-1.25), carry:()=>!!have, step:dt=>{
    for(const q of Q){ const nx=Math.min(...Q.filter(o=>o!==q && o.u<q.u).map(o=>o.u),-9); q.u=Math.max(nx+.62,0,q.u-dt*R.v); q.m.visible=q.u<13.1; q.m.position.set(T.f1-.27-q.u,T.y+.17,T.s); }
    if(state==='drive' && FOOT.on){ const e=R.end, p=R.pal; if(!have && Math.hypot(car.x-e.x,car.z-e.z)<1.45){ const q=Q.find(o=>o.u<.4); if(q){ q.u=Math.max(12.6,...Q.map(o=>o.u))+1.3; have=bx(); stoCarry(have); footStepSnd(.3); } }
      else if(have && Math.hypot(car.x-p.x,car.z-p.z)<1.5){ stoCarry(null); const k=R.n++, m=have; have=null; m.rotation.set(0,(Math.random()-.5)*.12,0); m.position.set(Pl.f+((k%2)-.5)*.6,.34+Math.floor(k/4)*.35,Pl.s+((k>>1)%2-.5)*.56); root.add(m); footStepSnd(.7); } }
    // vozík: na koncoch uličky čaká a vracia sa cúvaním
    const g=stfQ(car.x,car.z), al=(g.f-K.f)*K.d, near=state==='drive' && FOOT.on && Math.abs(g.s-La.m)<1.35 && al>0 && al<(K.d>0? 4.2 : 3.4); if(K.w>0){ K.w-=dt; if(K.w<=0) K.d*=-1; } const vt=near || K.w>0? 0 : K.d>0? 2.5 : 1.9; K.v+=Math.max(-7*dt,Math.min(2.2*dt,vt-K.v)); K.f+=K.d*K.v*dt; if(K.w<=0 && K.d*K.f>=La.f){ K.w=2.2; K.v=0; }
    if(K.hn>0) K.hn-=dt; if(near && K.hn<=0){ K.hn=2.6; stpDing([[392,0,.32,.07],[494,0,.32,.05]]); if(R.onHorn) R.onHorn(D); } if(K.d<0 && K.v>.3 && (K.bt-=dt)<=0){ K.bt=.85; stpDing([[1050,0,.3,.03/(1+Math.abs(g.f-K.f)*.12)]]); }
    V.position.set(K.f,0,La.m); for(const [w,r] of V.userData.w) w.rotation.y-=K.d*K.v*dt/r; const c=stfPt(K.f,La.m), s=stfPt(K.f-.22,La.m); C.x=c.x; C.z=c.z; actPut(D,s.x,s.z,STF.h,STF.y+ROAD_Y+.62); D.look=K.d<0? stfPt(K.f-8,La.m-1) : null; } };
  return R;
}
