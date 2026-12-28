'use strict';
// Levice 3D – menšie interiéry misií (srm*): mestský úrad (Veľké M), Deska bar (Rundu pre vlastencov) a karavan (Hodina chémie)
/* Budovy a ich poloha sú skutočné (karavan nie), vnútro aj nápisy sú vymyslené. Stavajú sa pri prvom použití z pomôcok story-places.js (stpBox, stpCyl);
   miestnosť stojí v pôdoryse svojej budovy (tá je zatiaľ „duch“), ale SRM.UP metrov nad ňou a v tmavom plášti, aby do nej netrčali skutočné steny a strecha. Vojsť sa dá len v misii: srmEnter(id) / srmExit(). Súradnice ako v závode:
   f = pozdĺž miestnosti (vchod je pri −L), s = vpravo; C.at(R.x,R.z,R.h) má vo filmovej scéne tie isté osi. */
const SRM={ UP:45, R:{
  urad:{ x:457, z:-331.5, h:.9, L:10, W:7, H:3.4, door:[-9,0], b:'nam-msu', out:{ x:483.4, z:-350.4, h:-.68 } },
  bar:{ x:-351, z:-282, h:1.08, L:6.6, W:4.2, H:3, door:[-5.7,0], b:'deska-bar', out:{ x:-339.6, z:-282.2, h:-.5 } },
  karavan:{ x:-2166, z:-2206, h:.4, L:3.5, W:1.7, H:2.35, cam:2.3, door:[-1.1,.9], b:'', out:{ x:-2160.6, z:-2200.6, h:.8 } } }, on:null };
function srmPt(R,f,s){ const c=Math.cos(R.h), n=Math.sin(R.h); return { x:R.x+c*f-n*s, z:R.z+n*f+c*s, y:R.y }; }
function srmQ(R,x,z){ const c=Math.cos(R.h), n=Math.sin(R.h), a=x-R.x, b=z-R.z; return { f:a*c+b*n, s:-a*n+b*c }; }
function srmTex(w,h,fn){ const m=new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(texCanvas(w,h,fn)) }); m.map.anisotropy=4; m.userData.glow=true; return m; }
// tabuľka s textom na stene: ry = natočenie (0 = čelom k +s, π = k −s, −π/2 = k −f, π/2 = k +f)
function srmSign(R, L, w, h, f, y, s, ry, bg, fg){
  const k=256/w, q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),srmTex(256,Math.max(32,Math.round(h*k)),(g,W,H)=>{ g.fillStyle=bg||'#f4f4ee'; g.fillRect(0,0,W,H); g.fillStyle=fg||'#1c1e21'; g.textAlign='center'; g.textBaseline='middle';
    const n=L.length; L.forEach((t,i)=>{ let z=H/n*(i||n===1? .62 : .7); do{ g.font='800 '+z+'px Segoe UI, Arial, sans-serif'; z*=.94; }while(g.measureText(t).width>W*.92); g.fillText(t,W/2,H*(i+.54)/n); }); }));
  q.position.set(f,y,s); q.rotation.y=ry; R.G.add(q); return q; }
function srmBuild(id){
  const R=SRM.R[id]; if(R.G) return R; const { L,W,H }=R, B={ p:[], c:[] }, bx=(...a)=>stpBox(B,...a); R.G=new THREE.Group(); R.G.name='interiér '+id; R.sol=[]; R.id=id;
  let y=-1e9; for(let f=-L;f<=L;f+=1) for(let s=-W;s<=W;s+=1){ const p=srmPt(R,f,s); y=Math.max(y,groundH(p.x,p.z)); } R.y=y+SRM.UP;
  const solid=(f0,f1,s0,s1,h)=>{ let pts=[[f0,s0],[f1,s0],[f1,s1],[f0,s1]].map(q=>srmPt(R,q[0],q[1])); if(polyArea(pts)<0) pts.reverse(); const c=srmPt(R,(f0+f1)/2,(s0+s1)/2), b={ pts, cx:c.x, cz:c.z, area:(f1-f0)*(s1-s0), levels:0, type:'barrier', id:'srm'+id+R.sol.length, rad:Math.hypot(f1-f0,s1-s0)/2+.4, yT:R.y+h, ghost:true, noRender:true };
    WORLD.bldGrid.add(c.x,c.z,b); R.sol.push(b); b.q=[f0,f1,s0,s1,h]; return b; };
  const shell=(wall,low,ceil,k)=>{ bx(-L,-L,0,H,-W,W,wall,'X'); bx(L,L,0,H,-W,W,wall,'x'); bx(-L,L,0,H,-W,-W,wall,'Z'); bx(-L,L,0,H,W,W,wall,'z'); bx(-L,L,H,H,-W,W,ceil,'y',1.35); bx(-L+.01,-L+.01,0,k,-W,W,low,'X'); bx(L-.01,L-.01,0,k,-W,W,low,'x'); bx(-L,L,0,k,-W+.01,-W+.01,low,'Z'); bx(-L,L,0,k,W-.01,W-.01,low,'z');
    solid(-L-.6,-L,-W-.6,W+.6,H); solid(L,L+.6,-W-.6,W+.6,H); solid(-L,L,-W-.6,-W,H); solid(-L,L,W,W+.6,H); };
  const floor=fn=>{ const m=srmTex(256,256,fn), p=new THREE.PlaneGeometry(2*L,2*W), u=p.attributes.uv; m.map.wrapS=m.map.wrapT=THREE.RepeatWrapping; for(let i=0;i<u.count;i++) u.setXY(i,u.getX(i)*L,u.getY(i)*W); p.rotateX(-Math.PI/2); R.G.add(new THREE.Mesh(p,m)); };
  const lampT=(f,s,l,w)=>bx(f-l,f+l,H-.07,H-.03,s-w,s+w,0xffffff,'yxXzZ',1.7), chair=(f,s,d,c)=>{ bx(f-.22,f+.22,.42,.47,s-.22,s+.22,c); for(const a of [-.2,.16]) for(const b of [-.2,.16]) bx(f+a,f+a+.04,0,.42,s+b,s+b+.04,0x3a3f45); if(d===0) bx(f-.24,f-.2,.47,.92,s-.22,s+.22,c); else if(d===1) bx(f+.2,f+.24,.47,.92,s-.22,s+.22,c); };
  ({ urad:srmUrad, bar:srmBar, karavan:srmKaravan })[id](R,{ bx, B, solid, shell, floor, lampT, chair });
  const m=new THREE.MeshBasicMaterial({ vertexColors:true }); m.userData.glow=true; R.mat=m; R.G.add(new THREE.Mesh(stpGeo(B),m));
  { const p=new THREE.PlaneGeometry(1,.8); p.rotateX(-Math.PI/2); const q=R.blob=new THREE.InstancedMesh(p,new THREE.MeshBasicMaterial({ transparent:true, depthWrite:false, map:new THREE.CanvasTexture(texCanvas(64,64,(g,w,h)=>{ const q=g.createRadialGradient(32,32,3,32,32,31); q.addColorStop(0,'rgba(16,18,16,.5)'); q.addColorStop(1,'rgba(16,18,16,0)'); g.fillStyle=q; g.fillRect(0,0,w,h); })) }),24); q.count=0; q.frustumCulled=false; R.G.add(q); }      // tieň pod nohami
  { const e=(R.cam||0)+2, q=new THREE.Mesh(new THREE.BoxGeometry(2*L+2*e,H+8,2*W+2*e),new THREE.MeshBasicMaterial({ color:0x15130f, side:THREE.BackSide, fog:false })); q.material.userData.glow=true; q.position.y=H/2; R.G.add(q); }      // plášť
  R.G.position.set(R.x,R.y+ROAD_Y,R.z); R.G.rotation.y=-R.h; R.G.visible=false; scene.add(R.G);
  const P=[[-L,-W],[L,-W],[L,W],[-L,W]].map(q=>srmPt(R,q[0],q[1])), X=P.map(p=>p.x), Z=P.map(p=>p.z); R.pad={ room:true, pts:P, y:R.y, cx:R.x, cz:R.z, x0:Math.min(...X), x1:Math.max(...X), z0:Math.min(...Z), z1:Math.max(...Z) };
  R.blds=WORLD.buildings.filter(b=>R.b && b.custom===R.b || b.pts && b.type!=='barrier' && Math.hypot(b.cx-R.x,b.cz-R.z)<R.L+20 && P.concat({ x:R.x, z:R.z }).some(p=>pointInPoly(p.x,p.z,b.pts))); return R;
}
function srmStand(R,f,s,a){ const p=srmPt(R,f,s); srmPlace(p.x,p.z,R.y,R.h+(a||0)); }
function srmPlace(x,z,y,h){ const F=FOOT; car.x=x; car.z=z; car.vx=car.vz=F.vx=F.vz=0; car.y=y; car.h=h; Object.assign(F,{ aim:h, body:h, pitch:-.1, air:false, vy:0 }); camPos.set(x-Math.cos(h)*2,y+2,z-Math.sin(h)*2); }
function srmOn(id){
  srmOff(); const R=srmBuild(id); SRM.on=R; R.men=[]; R.keep=R.blds.map(b=>[b,b.ghost,b.noRender]); for(const b of R.blds) b.ghost=b.noRender=true; for(const b of R.sol) b.ghost=false; SURF_PADS.unshift(R.pad); R.G.visible=true; stpInside(true,R.y+R.H,srmStep,()=>{ srmOff(); if(FOOT.on) srmOutside(R); }); srmStand(R,R.door[0],R.door[1]); return R; }
function srmOff(){ const R=SRM.on; if(!R) return; SRM.on=null; for(const [b,g,n] of R.keep){ b.ghost=g; b.noRender=n; } for(const b of R.sol) b.ghost=true; const i=SURF_PADS.indexOf(R.pad); if(i>=0) SURF_PADS.splice(i,1); R.G.visible=false; for(const A of R.men) actFree(A); R.men.length=0; if(STP.in && STP.step===srmStep) stpInside(false); }
// kamera pešo: od hlavy hráča po prvú stenu alebo vyšší nábytok; v karavane smie o kúsok von (R.cam), steny sú zvonka priehľadné
function srmCam(v){ const R=SRM.on, a=srmQ(R,car.x,car.z), c=srmQ(R,v.x,v.z), y0=1.95, y1=v.y-R.y, e=(R.cam||0)-.15; let T=1;
  for(let k=1;k<=20;k++){ const t=k/20, f=a.f+(c.f-a.f)*t, s=a.s+(c.s-a.s)*t, y=y0+(y1-y0)*t; if(Math.abs(f)>R.L+e || Math.abs(s)>R.W+e || R.sol.some((b,i)=>i>3 && y<b.q[4]+.08 && f>b.q[0]-.1 && f<b.q[1]+.1 && s>b.q[2]-.1 && s<b.q[3]+.1)){ T=Math.max(.14,t-.07); break; } }
  if(T<1) v.set(car.x+(v.x-car.x)*T,R.y+y0+(y1-y0)*T,car.z+(v.z-car.z)*T); }
function srmOutside(R){ srmPlace(R.out.x,R.out.z,stoSpotY(R.out.x,R.out.z),R.out.h); }
async function srmEnter(S,id){ await S.fade(true); const R=srmOn(id); stpDing([[620,0,.12,.03],[180,.05,.2,.06]]); await S.wait(.12); S.fade(false); return R; }
async function srmExit(S){ const R=SRM.on; await S.fade(true); srmOff(); if(R) srmOutside(R); await S.wait(.12); S.fade(false); }
function srmMan(R,i,f,s,a,mode,y){ const A=actMake(STO_LOOKS.cit(i)), p=srmPt(R,f,s); actPut(A,p.x,p.z,R.h+a,y); A.mode=mode||'idle'; R.men.push(A); return A; }
const _srmM=new THREE.Matrix4();
function srmStep(dt){
  const R=SRM.on, q=R && srmQ(R,car.x,car.z); if(!R || !FOOT.on || Math.abs(q.f)>R.L+3 || Math.abs(q.s)>R.W+3){ srmOff(); return; } for(const A of R.men) actStep(A,dt); if(R.anim) R.anim(dt); let n=0; const put=(x,z)=>{ if(n<24){ const g=srmQ(R,x,z); R.blob.setMatrixAt(n++,_srmM.makeTranslation(g.f,.016,g.s)); } };
  for(const A of R.men.concat(STO.men)) if(A.g.visible){ put(A.x,A.z); const dx=car.x-A.x, dz=car.z-A.z, d=Math.hypot(dx,dz); if(state==='drive' && A.mode!=='sit' && d<.55 && d>.001){ car.x+=dx/d*(.55-d); car.z+=dz/d*(.55-d); } }      // ľuďom sa treba vyhnúť
  if(state==='drive') put(car.x,car.z); R.blob.count=n; R.blob.instanceMatrix.needsUpdate=true; if(LABELS.length && LABELS[0].material.opacity) for(const l of LABELS) l.material.opacity=0; }
// vidí postava A hráča? (nábytok vyšší než 1,5 m kryje)
function srmSees(R,A,max){ const a=srmQ(R,A.x,A.z), c=srmQ(R,car.x,car.z), d=Math.hypot(a.f-c.f,a.s-c.s); if(d>max) return false; if(d>1.3 && ((car.x-A.x)*Math.cos(A.h)+(car.z-A.z)*Math.sin(A.h))/d<.25) return false;
  for(const b of R.sol){ const [f0,f1,s0,s1,h]=b.q; if(h<1.5) continue; for(let k=1;k<20;k++){ const f=a.f+(c.f-a.f)*k/20, s=a.s+(c.s-a.s)*k/20; if(f>f0 && f<f1 && s>s0 && s<s1) return false; } } return true; }
/* prehľadávanie: L = [[f, s, čo sa stane]…]; hráč ich obíde v ľubovoľnom poradí, značka ukazuje najbližšie; fn môže vrátiť true = hotovo skôr */
async function srmSearch(S,R,L,txt,sub,rad){ const Z=L.slice(); let end=false; S.obj(txt,sub); const d=q=>{ const p=srmPt(R,q[0],q[1]); return Math.hypot(p.x-car.x,p.z-car.z); }, quiet=()=>!STO.call && !STO.cq.length; S.mark(()=>{ const q=Z.reduce((a,b)=>!a || d(b)<d(a)? b : a,null)||L[0]; return srmPt(R,q[0],q[1]); },{ arrow:true, top:2 });
  await S.until(()=>{ if(!end && quiet()){ const k=Z.findIndex(q=>d(q)<(rad||1.25)); if(k>=0) end=Z.splice(k,1)[0][2]()===true; } return (end || !Z.length) && quiet(); }); S.mark(null); }

/* ---------- mestský úrad: hala s tromi okienkami, za prepážkou kancelária a archív ---------- */
function srmUrad(R,{ bx, B, solid, shell, floor, lampT, chair }){
  const { L,W,H }=R, gr=0x7fa08a, wd=0x9a7444, gy=0x8d9498; shell(0xe8e2d0,gr,0xf4f2ea,1.25);
  floor((g,w,h)=>{ for(let i=0;i<2;i++) for(let j=0;j<2;j++){ g.fillStyle=(i+j)%2? '#b9b09c' : '#a59c88'; g.fillRect(i*w/2,j*h/2,w/2,h/2); } for(let i=0;i<500;i++){ g.fillStyle=i%2? 'rgba(60,50,40,.08)' : 'rgba(255,255,255,.08)'; g.fillRect(Math.random()*w,Math.random()*h,3,2); } });
  for(const f of [-7,-2.6,1.8,6.2]) for(const s of [-4,1,5]) lampT(f,s,.75,.16);
  // priečka s okienkami a archív
  bx(2.95,3.1,2.2,H,-W,2.2,0xe8e2d0,'xXy'); bx(2.95,3.1,0,.95,-W,2.2,wd,'xX'); bx(2.7,3.5,.95,1.02,-W,2.2,0xc9b48a); for(const [a,b] of [[-W,-5.4],[-3.6,-2.7],[-.9,0],[1.8,2.2]]) bx(2.95,3.1,.95,2.25,a,b,0xe8e2d0,'xXzZ'); solid(2.7,3.5,-W,2.2,H);
  bx(2.95,3.1,0,H,2.2,3.3,0xe8e2d0,'xXzZ'); bx(2.95,3.1,0,H,4.7,W,0xe8e2d0,'xXzZ'); bx(2.95,3.1,2.15,H,3.3,4.7,0xe8e2d0,'xXy'); solid(2.95,3.1,2.2,3.3,H); solid(2.95,3.1,4.7,W,H); for(const s of [3.24,4.7]) bx(2.9,3.15,0,2.2,s,s+.06,wd);
  bx(3.1,8,0,H,2.15,2.25,0xe8e2d0,'zZ'); bx(8,9.4,2.15,H,2.15,2.25,0xe8e2d0,'zZy'); bx(9.4,L,0,H,2.15,2.25,0xe8e2d0,'zZxX'); solid(3.1,8,2.15,2.25,H); solid(9.4,L,2.15,2.25,H);
  // regály archívu: pri pravej stene, uprostred (za ním sa dá schovať) a vzadu
  const shelf=(f0,f1,s0,s1,face)=>{ solid(f0,f1,s0,s1,2.2); bx(f0,f1,0,2.2,s0,s0+.03,gy); bx(f0,f1,0,2.2,s1-.03,s1,gy); const along=f1-f0>s1-s0; for(let k=0;k<5;k++){ const y=.08+k*.44; bx(f0,f1,y,y+.03,s0,s1,gy); if(k<5) for(let a=(along? f0 : s0)+.04;a<(along? f1 : s1)-.1;a+=.105){ const c=[0x2f5fa8,0xb03a2e,0x3a7a4a,0x2a2d32,0xc9a23a,0xd9d4c6][(a*37+k*5|0)%6], h=.29+.06*((a*91|0)%3)/2; if((a*53+k*7|0)%9===0) continue; if(along) bx(a,a+.085,y+.03,y+.03+h,s0+.05,s1-.05,c); else bx(f0+.05,f1-.05,y+.03,y+.03+h,a,a+.085,c); } } };
  shelf(4,9.6,W-.5,W-.05); shelf(5,7.4,4.35,4.85); shelf(L-.5,L-.05,3.2,6.2);
  // kancelária: stoly, káva, trojnožka s rozhlasom
  for(const s of [-5.4,-2.6]){ solid(6,7.4,s,s+.8,1); bx(6,7.4,.72,.77,s,s+.8,wd); bx(6.05,6.12,0,.72,s+.05,s+.75,gy); bx(7.28,7.35,0,.72,s+.05,s+.75,gy); bx(6.3,6.8,.77,1.2,s+.2,s+.6,0x2a2d32); bx(6.95,7.2,.77,.95,s+.2,s+.5,0xf4f4f0); } solid(8.9,9.9,-4.8,-3.6,1); bx(8.9,9.9,0,.9,-4.8,-3.6,wd); bx(9.2,9.5,.9,1.3,-4.5,-4.2,0x22262a); stpCyl(B,9.2,-3.9,.9,1,.05,0xf4f4f0,8);
  // hala: lavice, automat na čísla, fikus
  for(const s of [-5.6,-4.8]) for(let f=-7.6;f<-1;f+=.62) chair(f,s,2,0x4a6a8a); for(let f=-7.6;f<-1;f+=.62) bx(f-.22,f+.22,.47,.95,-5.22,-5.18,0x4a6a8a); solid(-7.9,-1.3,-5.85,-4.55,.95); solid(-5.2,-4.7,3.2,3.7,1.4); bx(-5.2,-4.7,0,1.35,3.2,3.7,0xc8352b); bx(-5.1,-4.8,1,1.2,3.18,3.18,0x14181c,'z'); bx(-5,-4.9,.8,.9,3.17,3.17,0xffffff,'z',1.2);
  solid(-9.5,-8.9,5.8,6.4,1.6); stpCyl(B,-9.2,6.1,0,.45,.26,0x8a4a2a,10,0x3a2a1a); for(let k=0;k<11;k++){ const a=k*2.4, r=.12+.04*(k%4); bx(-9.2+Math.cos(a)*r-.11,-9.2+Math.cos(a)*r+.11,.7+k*.09,.78+k*.09,6.1+Math.sin(a)*r-.11,6.1+Math.sin(a)*r+.11,k%2? 0x7a8a3a : 0x5a6a2a); } bx(-L+.01,-L+.04,0,2.2,-.7,.7,0x6a4a2a,'X'); bx(-L+.04,-L+.09,.95,1.05,.45,.6,0xd0b060);
  const X=-Math.PI/2; [['1','ŽIADOSTI'],['2','TLAČIVÁ'],['3','KOLKY']].forEach((t,i)=>srmSign(R,['OKIENKO '+t[0],t[1]],1.5,.55,2.93,2.6,-4.95+i*2.7+.45,X,'#17406e','#ffffff')); srmSign(R,['ARCHÍV','verejnosti neprístupný'],1.5,.5,2.93,2.5,4,X,'#b3201a','#ffffff');
  srmSign(R,['ÚRADNÉ HODINY','utorok a štvrtok 8.00 – 12.00','obed 9.00 – 11.30'],2.4,1.1,-3,2.35,W-.02,Math.PI); srmSign(R,['ZDVORILOSŤ JE ZADARMO','kolok 5 €'],2.4,.7,1,2.4,W-.02,Math.PI,'#e8b820'); srmSign(R,['VYBAVENÉ'],1,.24,6,2.36,W-.52,Math.PI,'#3a7a4a','#ffffff'); srmSign(R,['V RIEŠENÍ'],1,.24,6.2,2.36,4.33,Math.PI,'#e8b820'); srmSign(R,['V RIEŠENÍ'],1,.24,6.2,2.36,4.87,0,'#e8b820'); srmSign(R,['NEOTVÁRAŤ'],1,.24,L-.52,2.36,5.2,X,'#b3201a','#ffffff');
  R.num=srmSign(R,['012'],1,.42,2.92,3.05,2.75,X,'#101418','#ff3b20'); srmSign(R,['ČÍSLA','berte si, prosím'],.5,.26,-4.95,1.52,3.19,Math.PI,'#ffffff','#b3201a'); srmSign(R,['MESTSKÝ ÚRAD LEVICE'],4.4,.42,-L+.02,2.75,0,-X,'#17406e','#ffffff');
}
/* ---------- Deska bar: výčap, stoly, stena s papiermi ---------- */
function srmBar(R,{ bx, B, solid, shell, floor, lampT, chair }){
  const { L,W,H }=R, wd=0x6a4526, dk=0x3a2616, br=0xc9a23a; shell(0x8a6a48,0x4e3420,0x6a5238,1.15);
  floor((g,w,h)=>{ for(let i=0;i<8;i++){ g.fillStyle=['#6b4a2c','#5f4126','#745132','#664628'][i%4]; g.fillRect(0,i*h/8,w,h/8-2); } g.fillStyle='rgba(20,10,0,.12)'; for(let i=0;i<40;i++) g.fillRect(Math.random()*w,Math.random()*h,60,2); });
  for(let f=-6;f<6.5;f+=2) bx(f-.08,f+.08,H-.22,H,-W,W,dk,'xXy'); for(const [f,s] of [[-3.4,-2],[-3.4,2],[.2,0],[4.2,-1.5],[4.2,1.5]]){ bx(f-.02,f+.02,2.35,H,s-.02,s+.02,0x15171a); stpCyl(B,f,s,2.2,2.36,.2,0xffe6a0,10,0xffd880); }
  // výčap a police s fľašami
  solid(3.7,4.4,-3.2,3.2,1.15); bx(3.7,4.4,0,1.05,-3.2,3.2,wd); bx(3.6,4.5,1.05,1.12,-3.3,3.3,0x8a5a30); for(let s=-3;s<3.2;s+=1) bx(3.68,3.7,.15,.95,s,s+.8,dk,'x'); for(const s of [-1.2,-.9,-.6]){ bx(3.98,4.06,1.12,1.5,s,s+.06,br); bx(3.84,4,1.4,1.46,s,s+.06,br); }
  for(let k=0;k<3;k++){ bx(6.2,6.58,1.2+k*.5,1.24+k*.5,-3.4,3.4,dk); for(let s=-3.3;s<3.2;s+=.17){ if((s*41+k*3|0)%7===0) continue; stpCyl(B,6.38,s,1.24+k*.5,1.5+k*.5,.045,[0x3a6a3a,0x8a4a1a,0xd9d4c6,0x7a1a1a,0xc9a23a][(Math.abs(s*17)|0)%5],6); stpCyl(B,6.38,s,1.5+k*.5,1.6+k*.5,.017,0x22262a,5); } } solid(6.1,L,-3.5,3.5,2.6); bx(6.2,L,0,1,-3.5,3.5,wd);
  for(const s of [-2.6,-1.6,1.4,2.4]){ stpCyl(B,3.15,s,0,.68,.035,0x5d666e,6); stpCyl(B,3.15,s,.68,.76,.18,0x7a1a1a,10); }
  // stoly, sudy, pódium na spev
  for(const [f,s] of [[-3.4,-2.6],[-3.4,2.6],[.3,-2.7]]){ solid(f-.5,f+.5,s-.4,s+.4,1); bx(f-.55,f+.55,.72,.78,s-.42,s+.42,0x8a5a30); bx(f-.06,f+.06,0,.72,s-.06,s+.06,dk); for(const [a,b] of [[-.3,-.15],[.25,.2]]){ stpCyl(B,f+a,s+b,.78,.95,.045,0xe0a52a,8,0xfff6e0); } chair(f-.95,s,0,wd); chair(f+.95,s,1,wd); }
  R.keg=[]; for(const [f,s,y] of [[1.7,3.55,0],[2.35,3.55,0],[2.02,3.55,.62],[2.9,3.55,0]]){ stpCyl(B,f,s,y,y+.58,.27,0x9aa2a8,14,0xc9ccd0); bx(f-.28,f+.28,y+.14,y+.18,s-.28,s-.27,0x5d666e,'z'); } solid(1.4,3.2,3.2,W,1.2);
  srmSign(R,['7'],.24,.24,2.9,.36,3.27,Math.PI,'#b3201a','#ffffff'); bx(-L+.01,-L+.05,0,2.1,-.55,.55,dk,'X'); bx(-L+.05,-L+.1,.95,1.05,.35,.47,br);
  { const q=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1),srmTex(192,128,(g,w,h)=>{ ['#f4f4f4','#1c4fa0','#d0202a'].forEach((c,i)=>{ g.fillStyle=c; g.fillRect(0,i*h/3,w,h/3+1); }); })); q.position.set(-1.6,1.9,W-.03); q.rotation.y=Math.PI; R.G.add(q); }
  const paper=(L2,f,w,h)=>srmSign(R,L2,w,h,f,1.75,-W+.03,0,'#f4efdc'); paper(['NÁJOMNÁ ZMLUVA','prenajíma: RIŤÚLIA s. r. o.','dotácia: Nadácia A. D.'],-1.4,.9,.6); paper(['ZÁKAZ KRČENIA ČELA','mysli srdcom'],1.9,1.1,.4); srmSign(R,['VLASTENEC MESIACA','Valibuk','(jediný kandidát)'],1.2,.7,-4.6,1.85,W-.03,Math.PI,'#c9a23a'); srmSign(R,['NA SEKERU SA NEČAPUJE','na vlasť áno'],2,.45,6.17,2.78,0,-Math.PI/2,'#3a2616','#f4e6c0');
  { const g=srmSign(R,['ANTALYA 2019','all inclusive'],.8,.55,.6,1.75,W-.03,Math.PI,'#58b0d8','#ffffff'); g.userData.foto=true; }
}
/* ---------- karavan: varič so sklom, chladnička, posteľ ---------- */
function srmKaravan(R,{ bx, B, solid, shell, floor, lampT, chair }){
  const { L,W,H }=R, wh=0xe6e2d2, wd=0xa98a5a, gl=0xa8d8d0; shell(0xcfc8b0,0xa99a78,0xdedac8,.9);
  floor((g,w,h)=>{ g.fillStyle='#8a8268'; g.fillRect(0,0,w,h); g.fillStyle='#968e74'; for(let i=0;i<8;i++) for(let j=0;j<8;j++) if((i+j)%2) g.fillRect(i*32,j*32,32,32); for(let i=0;i<60;i++){ g.fillStyle='rgba(70,60,20,.18)'; g.beginPath(); g.arc(Math.random()*w,Math.random()*h,2+Math.random()*9,0,7); g.fill(); } });
  lampT(-1.4,0,.35,.09); lampT(1.4,0,.35,.09);
  // linka s variče, banky, hadičky
  solid(-1.9,1.5,-W,-1.05,1); bx(-1.9,1.5,0,.88,-W,-1.05,wd); bx(-1.95,1.55,.88,.93,-W,-1.02,0x8d9498); for(let f=-1.8;f<1.4;f+=.66) bx(f,f+.58,.1,.8,-1.04,-1.04,0xc0a070,'Z'); bx(.1,.68,.12,.72,-1.03,-1.03,0x22262a,'Z'); bx(.16,.62,.3,.6,-1.02,-1.02,0x4a2a10,'Z',1.4);
  for(const [f,r,h,c] of [[-1.5,.12,.3,0x9ad0c0],[-1.1,.09,.22,0xe0d070],[-.7,.13,.26,0x70b0e0],[.2,.14,.2,0x5d666e],[.6,.11,.34,0xb0e0a0],[1.1,.1,.24,0xe0a0a0]]){ stpCyl(B,f,-1.4,.93,.93+h*.6,r,c,10,c); stpCyl(B,f,-1.4,.93+h*.6,.93+h,r*.35,gl,8); } for(let k=0;k<9;k++) bx(-1.5+k*.29,-1.5+k*.29+.3,1.28+.05*Math.sin(k*1.3),1.31+.05*Math.sin(k*1.3),-1.42,-1.39,0xe8d8a0);
  bx(-1.9,1.5,1.62,1.66,-W,-1.35,wd); for(let f=-1.8;f<1.4;f+=.2) stpCyl(B,f,-1.55,1.66,1.8+.06*((f*13|0)&1),.06,[0xf4f4f0,0xc8352b,0x3a6a98,0xe8b820][(Math.abs(f*7)|0)%4],7);
  solid(-3.4,-2.7,-1.65,-1,1.9); bx(-3.4,-2.7,0,1.75,-1.65,-1,wh); bx(-3.4,-2.7,.68,.7,-.99,-.99,0x8d9498,'Z'); bx(-2.82,-2.78,.8,1.2,-.98,-.95,0x5d666e);       // chladnička
  solid(2.1,3.45,-1.65,.9,.6); bx(2.1,3.45,0,.42,-1.65,.9,wd); bx(2.12,3.43,.42,.58,-1.63,.88,0x7a8aa0); bx(2.95,3.4,.58,.7,-1.4,-.7,0xf0ece0); bx(2.2,3,.58,.63,-.8,.8,0xb04a3a);                       // posteľ
  for(const f of [-2.2,2.1]) bx(f,f+.8,1.25,1.85,W-.02,W-.02,0x26313a,'z'); bx(-1.5,-.7,0,1.95,W-.03,W-.03,0x8a8268,'z'); bx(-.86,-.78,.95,1.03,W-.06,W-.03,0x22262a); stpCyl(B,1.75,1.35,0,.75,.17,0xc8552b,12,0x8d9498); solid(1.55,1.95,1.15,1.55,.8);      // plynová bomba
  srmSign(R,['Au  Pb  U','kto neumýva banky,','ten nevarí'],.8,.5,.2,1.98,-W+.02,0,'#1f3a2a','#e8f0e0'); srmSign(R,['ŽIACKA KNIŽKA','správanie: 3'],.5,.35,-2.2,1.6,W-.03,Math.PI,'#2f5fa8','#ffffff');
}
