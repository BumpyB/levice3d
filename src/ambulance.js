'use strict';
// Levice 3D – model sanitky (amb*): dodávka so zvýšenou strechou a polepom záchrannej zdravotnej služby podľa dvoch fotiek používateľa
/* Používa ju rescue.js (sanitka k zraneným) aj vehicles.js (sanitka pre hráča). Tvar a textúry sa pripravia raz a obe vozidlá ich zdieľajú.
   Bez značky výrobcu, webovej adresy a znaku Bratislavy z fotky; ŠPZ je vymyslená. Počiatok = stred na zemi, predok +z, ľavý bok +x. */
const AMB_AX=[1.93,-1.73], AMB_WR=.37, AMB_ZE=2.55, AMB_ZR=-2.9;      // nápravy; ZE/ZR: kde bok prechádza do čela a zadku
const AMB_COL={ y:'#f4dc16', r:'#c4141c', o:'#f09a14', n:'#1f2a78', b:'#1f4fb4', k:'#25282c', oc:'#a8841a' };
function ambLin(P, z){ if(z>=P[0][0]) return P[0][1]; for(let i=1;i<P.length;i++) if(z>=P[i][0]) return P[i][1]+(P[i-1][1]-P[i][1])*(z-P[i][0])/(P[i-1][0]-P[i][0]); return P[P.length-1][1]; }
// horná hrana boku (z, y): kapota, stĺpik čelného skla, strecha; vyklenutie medzi bokmi
const AMB_TOP=[[2.96,1.02],[2.55,1.14],[2.12,1.36],[1.2,2.18],[1.05,2.3],[.85,2.42],[.6,2.51],[.3,2.565],[0,2.58],[-2.6,2.58],[-2.9,2.55],[-2.97,2.53]];
const AMB_CR=[[2.96,.06],[2.2,.08],[1.7,.13],[1.1,.11],[.5,.07],[-2.97,.05]];
function ambX(z, y){ const a=Math.max(0,z-1.2), d=Math.max(0,y-1.45), e=Math.max(0,.75-y); return 1.0-.055*a*a-.085*d*d-.045*d-.1*e*e; }
function ambRoof(t, z){ const y=ambLin(AMB_TOP,z); return [t*ambX(z,y),y+ambLin(AMB_CR,z)*(1-Math.pow(Math.abs(t),3)),z]; }
function ambNose(t, y){ return [t*ambX(AMB_ZE,y),y,AMB_ZE+Math.pow(Math.max(0,1-Math.pow(Math.abs(t),4)),1/2.4)*(.42-Math.max(0,y-.8)*.28-Math.max(0,.5-y)*.25)]; }
function ambNoseTop(t){ let y=1.1; for(let k=0;k<4;k++) y=ambRoof(t,ambNose(t,y)[2])[1]; return y; }
function ambBack(t, y){ return [t*ambX(AMB_ZR,y),y,AMB_ZR-.07*Math.pow(Math.max(0,1-Math.pow(Math.abs(t),8)),.5)]; }
// okná predných dverí (z, y)
const AMB_WIN=[[[1.86,1.49],[1.5,1.81],[1.5,1.49]],[[1.46,1.49],[1.46,1.845],[1.17,2.06],[1.08,2.1],[.86,2.12],[.86,1.63],[.93,1.56],[1.12,1.49]]];

/* ---------- polep ---------- */
// kreslí sa v centimetroch; g má mierku plátna
function ambText(g, t, x, y, fs, col, o){ o=o||{}; g.fillStyle=col; g.font=(o.it? 'italic ' : '')+'700 '+fs+'px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif'; g.textAlign=o.al||'center'; g.textBaseline='middle'; if(o.w) g.fillText(t,x,y,o.w); else g.fillText(t,x,y); }
// okrúhly znak: modrá hviezda života s Aeskulapovou palicou a nápisom dookola
function ambBadge(g, x, y, r, dark){
  const c=(q,f)=>{ g.fillStyle=f; g.beginPath(); g.arc(x,y,q,0,7); g.fill(); }; c(r,dark? '#f3f3f1' : AMB_COL.r); c(r*.965,dark? AMB_COL.n : '#f6f6f4'); c(r*.68,'#e9ebf0');
  g.fillStyle=dark? AMB_COL.n : AMB_COL.b; for(let k=0;k<3;k++){ g.save(); g.translate(x,y); g.rotate(k*Math.PI/3); g.fillRect(-r*.15,-r*.6,r*.3,r*1.2); g.restore(); }
  g.strokeStyle='#fff'; g.lineCap='round'; g.lineWidth=r*.06; g.beginPath(); g.moveTo(x,y-r*.5); g.lineTo(x,y+r*.52); g.stroke(); g.lineWidth=r*.05; g.beginPath(); for(let i=0;i<=24;i++){ const u=i/24; g.lineTo(x+Math.sin(u*Math.PI*4)*r*(.13-.06*u),y-r*.36+u*r*.75); } g.stroke();
  const ring=(t,a0,sp,out)=>{ [...t].forEach((ch,i)=>{ const a=a0+(i-(t.length-1)/2)*sp*(out? 1 : -1); g.save(); g.translate(x+Math.cos(a)*r*.82,y+Math.sin(a)*r*.82); g.rotate(a+(out? Math.PI/2 : -Math.PI/2)); ambText(g,ch,0,0,r*.23,dark? '#fff' : AMB_COL.n); g.restore(); }); };
  ring('ZÁCHRANNÁ ZDRAVOTNÁ SLUŽBA',-Math.PI/2,.155,true); ring('LEVICE',Math.PI/2,.17,false);
}
function ambPhones(g, x, y, k){ const b=k? '#3f8fe0' : AMB_COL.b, r=k? '#e0302c' : AMB_COL.r;
  g.strokeStyle=b; g.lineWidth=3.2; g.lineCap='round'; g.beginPath(); g.moveTo(x-21,y-6); g.quadraticCurveTo(x-28,y-2,x-29,y+6); g.stroke(); g.lineWidth=5; for(const [a,c] of [[-21.5,-5.5],[-28.5,5.5]]){ g.beginPath(); g.moveTo(x+a,y+c); g.lineTo(x+a+2.2,y+c+1); g.stroke(); }
  ambText(g,'155',x+1,y,23,b,{ it:true }); ambText(g,'SOS',x-24,y+24,12,r); ambText(g,'112',x+1,y+21,23,r); }
function ambCheck(g, x0, x1, y0, y1, w, k0){ const h=(y1-y0)/2; g.fillStyle=AMB_COL.o; g.fillRect(x0,y0,x1-x0,y1-y0); g.fillStyle=AMB_COL.r; for(let r=0;r<2;r++) for(let k=0,x=x0;x<x1;k++,x+=w) if((k+r+(k0||0))%2===0) g.fillRect(x,y0+r*h,Math.min(w,x1-x),h); }
function ambChevron(g, x0, x1, y0, y1, w, dir){ g.save(); g.beginPath(); g.rect(x0,y0,x1-x0,y1-y0); g.clip(); g.fillStyle='#f4f4f2'; g.fillRect(x0,y0,x1-x0,y1-y0); g.fillStyle=AMB_COL.r; const s=(y1-y0)*.45*dir; for(let x=x0-w*2;x<x1+w*2;x+=w*2){ g.beginPath(); g.moveTo(x+s,y0); g.lineTo(x+w+s,y0); g.lineTo(x+w-s,y1); g.lineTo(x-s,y1); g.fill(); } g.restore(); }
// bok: vodorovne 594 cm (vždy odľava doprava pri pohľade zvonku), zvisle výška 275 … 30 cm
function ambSide(g, s){
  const X=z=>s>0? 297-z*100 : 297+z*100, Y=y=>275-y*100, R=(z0,z1,y0,y1,c)=>{ g.fillStyle=c; const a=X(z0), b=X(z1); g.fillRect(Math.min(a,b),Y(y1),Math.abs(b-a),(y1-y0)*100); };
  const poly=(P,c)=>{ g.fillStyle=c; g.beginPath(); P.forEach(([z,y])=>g.lineTo(X(z),Y(y))); g.closePath(); g.fill(); }, line=(P,w,c)=>{ g.strokeStyle=c; g.lineWidth=w; g.lineJoin='round'; g.lineCap='butt'; g.beginPath(); P.forEach(([z,y])=>g.lineTo(X(z),Y(y))); g.stroke(); };
  const rr=(z,y,w,h,r,c)=>{ const x=X(z)-w/2, q=Y(y)-h/2; g.fillStyle=c; g.beginPath(); g.moveTo(x+r,q); g.arcTo(x+w,q,x+w,q+h,r); g.arcTo(x+w,q+h,x,q+h,r); g.arcTo(x,q+h,x,q,r); g.arcTo(x,q,x+w,q,r); g.fill(); };
  g.fillStyle=AMB_COL.y; g.fillRect(0,0,594,245);
  // červená stuha so šesťramennou hviezdou, srdcom a dlaňou
  poly([[-1.42,1.43],[-2.12,1.43],[-2.97,2.4],[-2.97,2.54],[-2.36,2.54]],AMB_COL.r);
  { const x=X(-2.28), y=Y(1.93); g.save(); g.translate(x,y); for(const [c,e] of [[AMB_COL.r,1.4],['#f6f6f4',0]]) for(let k=0;k<3;k++){ g.save(); g.rotate(k*Math.PI/3+Math.PI/2); g.fillStyle=c; g.fillRect(-15-e,-52-e,30+2*e,104+2*e); g.restore(); }
    g.fillStyle=AMB_COL.r; g.beginPath(); g.moveTo(0,27); g.bezierCurveTo(-44,-2,-26,-34,0,-17); g.bezierCurveTo(26,-34,44,-2,0,27); g.fill();
    g.fillStyle=g.strokeStyle='#f6f6f4'; g.beginPath(); g.ellipse(1,0,8,9,0,0,7); g.fill(); g.lineCap='round'; g.lineWidth=8; g.beginPath(); g.moveTo(0,5); g.lineTo(-5,30); g.stroke(); g.lineWidth=3.6; for(const [a,b,c,d] of [[-5,-4,-8,-14],[-1,-6,-2,-18],[3,-6,4,-17],[7,-3,10,-12],[-6,3,-14,-2]]){ g.beginPath(); g.moveTo(a,b); g.lineTo(c,d); g.stroke(); } g.restore(); }
  ambText(g,'ZÁCHRANNÁ ZDRAVOTNÁ SLUŽBA',X(-.68),Y(2.3),20,AMB_COL.r,{ it:true, w:232 });
  if(s<0){ rr(-.05,1.81,146,70,8,'#15191d'); g.strokeStyle='#050607'; g.lineWidth=1.2; g.strokeRect(X(-.52)-26,Y(1.98),46,40); }                            // okno je len na pravom boku
  ambBadge(g,X(s>0? .12 : .28),Y(1.81),s>0? 25 : 29,true); ambPhones(g,X(s>0? -.62 : -.42)+(s>0? 4 : 0),Y(1.92),s<0);
  // pás s nápismi, okrová linka, šachovnica, čierna lišta
  R(2.6,-2.97,1.24,1.41,AMB_COL.r); R(2.6,-2.97,1.19,1.24,AMB_COL.oc); ambText(g,'# NAŠA ZÁCHRANKA',X(-1.78),Y(1.325),14,'#fff');
  ambCheck(g,0,594,Y(1.15),Y(.85),19.8,s>0? 0 : 1); R(2.1,-2.97,.67,.85,AMB_COL.k);
  for(const c of AMB_AX){ g.strokeStyle=AMB_COL.y; g.lineWidth=13; g.beginPath(); g.arc(X(c),Y(.4),51,Math.PI,0); g.stroke(); }
  poly([[2.36,.3],[2.36,.72],[2.42,.9],[2.97,.9],[2.97,.3]],AMB_COL.k); poly([[-2.8,.3],[-2.76,.67],[-2.97,.67],[-2.97,.3]],AMB_COL.k);
  ambBadge(g,X(1.32),Y(1.0),14,false);
  // škáry dverí, prelis, vodiaca lišta posuvných dverí, kľučky
  const seam='rgba(60,45,0,.62)'; line([[1.98,1.42],[1.72,1.02],[1.5,.86],[1.46,.42]],1,seam); line([[.72,2.24],[.72,.4]],1.1,seam); line([[-.85,2.56],[-.85,.4]],1,seam); line([[1.2,2.18],[.72,2.24],[-2.88,2.2]],.8,'rgba(60,45,0,.35)'); line([[-2.88,2.55],[-2.88,.7]],1,seam); line([[-.95,.4],[-1.2,.4]],1,seam);
  if(s>0) line([[.52,2.12],[-2.72,2.12],[-2.72,1.45]],.8,'rgba(60,45,0,.3)'); R(-.9,-2.5,1.425,1.47,'#2a2622'); R(-.9,-2.5,1.455,1.465,'#8d8a80');
  for(const z of [.95,.5]){ rr(z,1.32,24,14,6.5,AMB_COL.y); rr(z,1.325,17,5,2.4,'#1b1d20'); }
  R(1.02,.74,2.255,2.315,'#2a2c2e'); R(.98,.78,2.27,2.3,'#cfd6d8'); R(-2.42,-2.78,2.26,2.32,'#2a2c2e'); R(-2.46,-2.74,2.275,2.305,'#cfd6d8');       // bočné pracovné svetlá
  if(s>0){ g.fillStyle='#b9bcc0'; g.beginPath(); g.arc(X(-2.62),Y(.99),5,0,7); g.fill(); } }
// spoločné plátno: vľavo zadok (204 × 245 cm), vpravo pásy na prednú časť
const AMB_REG={ chev:[512,0,1024,110], hood:[512,110,1024,210], led:[512,210,1024,300] };
function ambMisc(g){
  const X=x=>102-x*100, Y=y=>275-y*100, C=AMB_COL; g.save(); g.scale(512/204,512/245);                          // pri pohľade zozadu je ľavý bok (+x) vľavo
  g.fillStyle=C.y; g.fillRect(0,0,204,245); ambChevron(g,X(.8),X(0)-1,Y(2.46),Y(2.3),9,1); ambChevron(g,X(0)+1,X(-.8),Y(2.46),Y(2.3),9,-1); ambText(g,'AMBULANCIA',102,Y(2.17),19,C.n,{ w:112 });
  const win=(x0,x1,c)=>{ g.fillStyle=c; g.beginPath(); const a=X(x0), b=X(x1), t=Y(2.05), d=Y(1.44); g.moveTo(a+6,t); g.lineTo(b-3,t); g.lineTo(b,t+4); g.lineTo(b,d-3); g.lineTo(b-3,d); g.lineTo(a+9,d); g.lineTo(a,d-9); g.lineTo(a,t+6); g.fill(); };
  win(.8,.02,'#c9cccb'); g.save(); g.translate(204,0); g.scale(-1,1); win(.8,.02,'#14181c'); g.restore();
  { const x=X(.4), y=Y(1.77); g.strokeStyle='#8f9492'; g.lineWidth=.7; g.setLineDash([4,3]); g.beginPath(); g.moveTo(x,y-27); g.lineTo(x,y+20); g.stroke(); g.setLineDash([]);              // schéma: autá uhýbajú sanitke
    const auto=(a,b,c,r,w)=>{ g.save(); g.translate(x+a,y+b); g.rotate(r); g.fillStyle=c; g.fillRect(-w/2,-w,w,w*2); g.fillStyle='#22272b'; g.fillRect(-w*.35,-w*.5,w*.7,w*.35); g.fillStyle=g.strokeStyle=C.r; g.lineWidth=1.1; g.beginPath(); g.moveTo(0,-w*1.2); g.lineTo(0,-w*1.9); g.stroke(); g.beginPath(); g.moveTo(-2,-w*1.8); g.lineTo(2,-w*1.8); g.lineTo(0,-w*2.3); g.fill(); g.restore(); };
    for(const q of [-1,1]) for(const b of [-10,12]) auto(q*21,b,'#eef0f0',q*.35,6); auto(0,6,C.y,0,9); g.fillStyle='#4a4f55'; g.fillRect(X(.72),Y(1.545),69,10); ambText(g,'ĎAKUJEME',x,Y(1.495),11,'#fff'); }
  ambBadge(g,X(-.42),Y(1.86),15,true); ambText(g,'155',X(-.42),Y(1.63),13,'#3f8fe0',{ it:true }); ambText(g,'112',X(-.42),Y(1.51),13,'#e0302c');
  g.fillStyle=C.r; g.fillRect(0,Y(1.4),204,18); ambCheck(g,X(.84),X(-.84),Y(.88),Y(.6),14,0);
  g.fillStyle='#1b1d20'; g.fillRect(X(-.2),Y(1.14),22,6); g.fillStyle='#24272b'; g.fillRect(X(.74),Y(.94),62,6); g.fillRect(0,Y(.58),204,30);
  g.strokeStyle='rgba(60,45,0,.7)'; g.lineWidth=1.2; g.beginPath(); g.moveTo(102,Y(2.5)); g.lineTo(102,Y(.58)); g.moveTo(X(.86),Y(2.5)); g.lineTo(X(.86),Y(.58)); g.moveTo(X(-.86),Y(2.5)); g.lineTo(X(-.86),Y(.58)); g.stroke(); g.restore();
  // predok pri pohľade spredu: pruhy nad sklom, zrkadlový nápis na kapotu, svetelný nápis
  ambChevron(g,512,768,0,110,24,-1); ambChevron(g,768,1024,0,110,24,1);
  g.fillStyle=C.y; g.fillRect(512,110,512,100); g.save(); g.translate(768,162); g.scale(-1,1); ambText(g,'AMBULANCIA',0,0,84,C.b,{ w:480 }); g.restore();
  g.fillStyle='#0b1230'; g.fillRect(512,210,512,90); ambText(g,'AMBULANCE',768,256,62,'#dfe8f4',{ w:440 }); g.fillStyle='#0b1230'; for(let x=512;x<1024;x+=7) g.fillRect(x,210,2,90); for(let y=210;y<300;y+=7) g.fillRect(512,y,512,2);
}

/* ---------- tvar ---------- */
let AMB=null;
function ambGeo(){
  if(AMB) return AMB;
  const L={}, I=new THREE.Matrix4(), V=THREE.Vector3, k0=IS_TOUCH? .6 : 1, N=n=>Math.max(2,Math.round(n*k0)), lerp=(a,b,t)=>a+(b-a)*t, put=(k,g,m)=>{ (L[k]=L[k]||[]).push([g,m||I]); };
  const at=(x,y,z,rx,ry,rz)=>new THREE.Matrix4().compose(new V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new V(1,1,1)), box=(k,w,h,d,x,y,z,rx,ry,rz)=>put(k,new THREE.BoxGeometry(w,h,d),at(x,y,z,rx,ry,rz));
  const rbox=(k,w,h,d,b,x,y,z,rx,ry,rz)=>{ const a=w/2-b, c=h/2-b, g=new THREE.ExtrudeGeometry(new THREE.Shape([[-a,-c],[a,-c],[a,c],[-a,c]].map(p=>new THREE.Vector2(p[0],p[1]))),{ depth:d-2*b, bevelEnabled:true, bevelThickness:b, bevelSize:b, bevelSegments:2 }); g.translate(0,0,b-d/2); put(k,g,at(x,y,z,rx,ry,rz)); };
  // plocha f(u,v) → [x,y,z(,u,v textúry)], líc k out, off = odsadenie po normále
  const grid=(k,nu,nv,f,out,off)=>{ const P=[], U=[], X=[]; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const q=f(i/nu,j/nv); P.push(q[0],q[1],q[2]); U.push(q[3]||0,q[4]||0); } for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+1, c=a+nu+1, d=c+1; X.push(a,b,d,a,d,c); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setIndex(X); g.computeVertexNormals(); const n=g.attributes.normal, p=g.attributes.position; let s=0; for(let i=0;i<n.count;i++) s+=n.getX(i)*out[0]+n.getY(i)*out[1]+n.getZ(i)*out[2];
    if(s<0){ for(let i=0;i<X.length;i+=3){ const t=X[i+1]; X[i+1]=X[i+2]; X[i+2]=t; } g.setIndex(X); for(let i=0;i<n.count;i++) n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i)); }
    if(off) for(let i=0;i<p.count;i++) p.setXYZ(i,p.getX(i)+n.getX(i)*off,p.getY(i)+n.getY(i)*off,p.getZ(i)+n.getZ(i)*off); put(k,g); };
  const reg=(r,u,v)=>[(r[0]+(r[2]-r[0])*u)/1024,1-(r[1]+(r[3]-r[1])*v)/512];
  // mnohouholník (z, y) nalepený na bok, rozdelený na malé trojuholníky, aby sledoval zakrivenie
  const skin=(k,P,s,off)=>{ const g=new THREE.ShapeGeometry(new THREE.Shape(P.map(p=>new THREE.Vector2(p[0],p[1])))), p=g.attributes.position, T=[], O=[], M=[]; for(let i=0;i<g.index.count;i+=3) T.push([0,1,2].map(j=>[p.getX(g.index.getX(i+j)),p.getY(g.index.getX(i+j))]));
    const cut=(a,b,c,d)=>{ const l=[[a,b],[b,c],[c,a]].map(([x,y])=>Math.hypot(x[0]-y[0],x[1]-y[1])), i=l.indexOf(Math.max(...l)); if(l[i]<.22 || d>8){ for(const q of (s>0? [a,c,b] : [a,b,c])){ O.push(s*(ambX(q[0],q[1])+off),q[1],q[0]); const e=.01, nx=1, ny=(ambX(q[0],q[1]-e)-ambX(q[0],q[1]+e))/(2*e), nz=(ambX(q[0]-e,q[1])-ambX(q[0]+e,q[1]))/(2*e), h=Math.hypot(nx,ny,nz); M.push(s*nx/h,ny/h,nz/h); } return; }
      const X=[a,b,c], u=X[i], v=X[(i+1)%3], w=X[(i+2)%3], m=[(u[0]+v[0])/2,(u[1]+v[1])/2]; cut(u,m,w,d+1); cut(m,v,w,d+1); };
    for(const t of T) cut(t[0],t[1],t[2],0); const o=new THREE.BufferGeometry(); o.setAttribute('position',new THREE.Float32BufferAttribute(O,3)); o.setAttribute('normal',new THREE.Float32BufferAttribute(M,3)); put(k,o); };
  // boky
  const AR=.45, AY=.4, SILL=.38, cols=[]; { let z=AMB_ZE; const run=(z1,st)=>{ const n=Math.max(1,Math.ceil((z-z1)/st*k0)); for(let i=0;i<=n;i++) cols.push([lerp(z,z1,i/n),SILL]); };
    for(const c of AMB_AX){ run(c+AR,.12); for(let k=0;k<=N(18);k++){ const a=k/N(18)*Math.PI; cols.push([c+Math.cos(a)*AR,AY+Math.sin(a)*AR]); } z=c-AR; } run(AMB_ZR,.14); }
  for(const s of [-1,1]){ const o=[s,0,0], n=cols.length-1;
    grid('side',n,N(16),(u,v)=>{ const [z,b]=cols[Math.round(u*n)], y=lerp(b,ambLin(AMB_TOP,z),v); return [s*ambX(z,y),y,z,(s>0? 2.97-z : 2.97+z)/5.94,1-((s>0? 0 : 245)+275-y*100)/490]; },o);
    skin('black',[[1.98,1.45],[1.5,1.88],[1.18,2.11],[1.08,2.15],[.81,2.17],[.81,1.6],[.9,1.51],[1.1,1.45]],s,.006); for(const P of AMB_WIN) skin('glass',P,s,.012);
    for(const c of AMB_AX) grid('black',N(18),1,(u,v)=>{ const a=u*Math.PI, y=AY+Math.sin(a)*AR, z=c+Math.cos(a)*AR; return [s*lerp(ambX(z,y),.55,v),y,z]; },[0,-1,0]);
    for(const z of [.64,-1.02,-2.6]) rbox('amber',.02,.045,.09,.006,s*1.004,.76,z); rbox('amber',.02,.06,.13,.006,s*(ambX(2.14,1.2)+.004),1.215,2.14);
    // spätné zrkadlo s modrým bleskom, kĺbové svetlo na streche
    rbox('black',.2,.36,.17,.035,s*1.17,1.6,1.68,0,s*.12); rbox('black',.16,.09,.1,.02,s*1.02,1.47,1.72); box('glass2',.15,.27,.01,s*1.165,1.61,1.592,0,s*.12); rbox(s>0? 'bl' : 'br',.12,.03,.02,.005,s*1.17,1.46,1.775);
    put('black',new THREE.SphereGeometry(.055,10,8),at(s*.93,2.4,.62)); rbox(s>0? 'bl' : 'br',.015,.03,.12,.004,s*1.004,1.33,-2.72);
  }
  // čelo: čierny nárazník, nad ním žltá hrana, kapota; strecha s čelným sklom v jednej ploche
  const cu=u=>{ const t=u*2-1; return Math.sign(t)*(1-Math.pow(1-Math.abs(t),1.6)); };
  grid('dark',N(28),N(6),(u,v)=>ambNose(cu(u),lerp(.3,.9,v)),[0,0,1]); grid('paint',N(28),3,(u,v)=>{ const t=cu(u); return ambNose(t,lerp(.9,ambNoseTop(t),v)); },[0,0,1]);
  grid('paint',N(28),N(8),(u,v)=>{ const t=cu(u); return ambRoof(t,lerp(ambNose(t,ambNoseTop(t))[2],2.12,v)); },[0,1,0]);
  { const Z=[2.12]; for(let i=1;i<=N(10);i++) Z.push(lerp(2.12,1.2,i/N(10))); for(const p of AMB_TOP) if(p[0]<1.2 && p[0]>-2.6) Z.push(p[0]); for(let i=1;i<6;i++) Z.push(lerp(0,-2.6,i/6)); Z.push(-2.6,-2.9,-2.97); Z.sort((a,b)=>b-a); const m=Z.length-1; grid('paint',N(20),m,(u,v)=>ambRoof(cu(u),Z[Math.round(v*m)]),[0,1,0]); }
  const roof=(k,t0,t1,z0,z1,off,nu,nv,r)=>grid(k,nu||4,nv||3,(u,v)=>{ const p=ambRoof(lerp(t0,t1,u),lerp(z0,z1,v)); return r? [...p,...reg(r,u,v)] : p; },[0,1,.4],off);
  roof('black',-.955,.955,2.13,1.19,.006,N(16),N(8)); roof('glass',-.925,.925,2.09,1.225,.014,N(16),N(8));
  grid('misc',N(16),4,(u,v)=>[...ambRoof(lerp(-.93,.93,u),lerp(1.05,1.17,v)),...reg(AMB_REG.chev,u,v)],[0,1,.4],.008);
  grid('misc',N(12),3,(u,v)=>[...ambRoof(lerp(-.68,.68,u),lerp(2.32,2.61,v)),...reg(AMB_REG.hood,u,v)],[0,1,.4],.016);
  for(const s of [-1,1]) roof('black',s*.35,s*.8,2.2,2.12,.012,5,1); for(const [x,r] of [[.42,1.25],[-.3,1.25]]) put('black',new THREE.BoxGeometry(.02,.66,.016),new THREE.Matrix4().makeTranslation(x,1.52,2.1).multiply(new THREE.Matrix4().makeRotationX(-.84)).multiply(new THREE.Matrix4().makeRotationZ(r)));
  const patch=(k,a,b,c,d,off,n)=>grid(k,n||4,2,(u,v)=>{ const y=lerp(c,d,v); return ambNose(lerp(a,b,u)/ambX(AMB_ZE,y),y); },[0,0,1],off);
  patch('black',-.5,.5,.66,1.02,.008,8); for(let k=0;k<4;k++) patch('dark',-.47,.47,.7+k*.08,.735+k*.08,.022,8); patch('red',-.6,.6,1.035,1.065,.008,10); patch('black',-.55,.55,.5,.6,.008,8);
  for(const s of [-1,1]){ patch('black',s*.52,s*.88,.885,1.045,.008,6); patch('glass2',s*.535,s*.87,.9,1.032,.013,6); patch('head',s*.56,s*.68,.925,1.005,.018,2); patch('head',s*.72,s*.82,.925,.99,.018,2); patch('head',s*.54,s*.865,1.015,1.028,.018,6);
    skin('glass2',[[2.545,.92],[2.545,1.05],[2.36,1.13],[2.4,1.02]],s,.01); patch(s>0? 'bl' : 'br',s*.17,s*.29,.965,.99,.03,2); patch('black',s*.62,s*.84,.47,.63,.008,3); { const p=ambNose(s*.73/ambX(AMB_ZE,.55),.55); put('head',new THREE.CircleGeometry(.042,14),at(p[0],p[1],p[2]+.016,0,s*.25)); }
    rbox('dark',.14,.05,.2,.012,s*.7,.36,2.72); }
  put('plate',new THREE.PlaneGeometry(.52,.112),at(0,.42,ambNose(0,.42)[2]+.012));
  // zadok: dvere s polepom, zvislé svetlá cez roh, stupačka
  grid('misc',N(20),N(12),(u,v)=>{ const t=cu(u), y=lerp(.32,ambRoof(t,-2.97)[1],v), p=ambBack(t,y); return [...p,...reg([0,0,512,512],(1.02-p[0])/2.04,(2.75-y)/2.45)]; },[0,0,-1]);
  for(const s of [-1,1]){ grid('tail',3,N(5),(u,v)=>{ const y=lerp(.72,1.45,v); return ambBack(s*lerp(.885,.998,u),y); },[0,0,-1],.014); skin('tail',[[-2.8,.72],[-2.9,.72],[-2.9,1.45],[-2.84,1.45]],s,.012); grid('glass2',2,1,(u,v)=>ambBack(s*lerp(.9,.985,u),lerp(1.12,1.2,v)),[0,0,-1],.02);
    for(const y of [.66,1.5]) rbox('paint',.09,.07,.05,.01,s*.93,y+(y>1? .08 : 0),-2.975); rbox('tail',.16,.03,.02,.005,s*.72,.45,-3.0); }
  put('plate',new THREE.PlaneGeometry(.5,.108),at(.44,.79,-2.982,0,Math.PI)); rbox('dark',1.92,.16,.14,.03,0,.42,-2.97); rbox('black',1.5,.05,.24,.015,0,.36,-3.06);
  // majáky: predný v oblúku strechy, zadný na nadstavci
  roof('navy',-.84,.84,1.0,.4,.035,N(14),N(6)); for(const s of [-1,1]){ grid('navy',1,N(5),(u,v)=>{ const p=ambRoof(s*.84,lerp(1.0,.4,v)); return [p[0]+s*u*.02,p[1]+.035*(1-u),p[2]]; },[s,.3,0]); for(let k=0;k<3;k++) roof(s>0? 'bl' : 'br',s*(.34+k*.03),s*(.78-k*.03),.9-k*.13,.84-k*.13,.042,4,1); }
  grid('navy',N(14),1,(u,v)=>{ const p=ambRoof(lerp(-.84,.84,u),1.0); return [p[0],p[1]+.035*v,p[2]+.02*(1-v)]; },[0,.3,1]); grid('misc',6,3,(u,v)=>[...ambRoof(lerp(-.29,.29,u),lerp(.6,.88,v)),...reg(AMB_REG.led,u,v)],[0,1,.4],.042);
  rbox('paint',1.72,.1,.6,.04,0,2.63,-2.62); rbox('navy',1.66,.11,.28,.045,0,2.72,-2.76); for(const s of [-1,1]){ rbox(s>0? 'bl' : 'br',.44,.045,.02,.006,s*.52,2.725,-2.9); rbox(s>0? 'bl' : 'br',.02,.045,.14,.006,s*.83,2.725,-2.76); }
  put('black',new THREE.CylinderGeometry(.004,.006,.55,5),at(.3,2.65,1.08,-.25)); rbox('black',.05,.03,.1,.01,.3,2.4,1.1,.7);
  // spodok
  box('black',1.1,.75,5.2,0,.68,0); box('black',1.84,.1,2.7,0,.4,.1); box('black',1.8,.08,.3,0,.36,2.52); box('black',1.8,.08,.6,0,.4,-2.55);
  // koleso (os x, líce +x): oceľový disk s vencom otvorov a čiernym stredom
  const Q=new THREE.Matrix4().makeRotationZ(-Math.PI/2), v2=P=>P.map(p=>new THREE.Vector2(p[0],p[1])), R=AMB_WR, n=IS_TOUCH? 20 : 30, TW=[], RW=[];
  TW.push([new THREE.LatheGeometry(v2([[.215,-.1],[.24,-.118],[.31,-.124],[R-.012,-.112],[R,-.088],[R,.088],[R-.012,.112],[.31,.124],[.24,.118],[.215,.1]]),n),Q]); TW.push([new THREE.CircleGeometry(.22,20),at(.03,0,0,0,Math.PI/2)]); TW.push([new THREE.CylinderGeometry(.075,.095,.03,16),new THREE.Matrix4().makeTranslation(.088,0,0).multiply(Q)]);
  RW.push([new THREE.LatheGeometry(v2([[.19,.045],[.2,.1],[.218,.116],[.226,.108],[.222,.09]]),n),Q]);
  { const D=new THREE.Shape(); D.absarc(0,0,.196,0,Math.PI*2); for(let k=0;k<18;k++){ const a=k/18*Math.PI*2, h=new THREE.Path(); h.absellipse(Math.cos(a)*.155,Math.sin(a)*.155,.021,.014,0,Math.PI*2,true,a); D.holes.push(h); } RW.push([new THREE.ExtrudeGeometry(D,{ depth:.02, bevelEnabled:false, curveSegments:N(8) }),at(.055,0,0,0,Math.PI/2)]); }
  const G={}; for(const k in L) G[k]=sesMergeGeo(L[k]); const tire=sesMergeGeo(TW), rim=sesMergeGeo(RW); for(const g of [tire,rim,...Object.values(G)]) g.userData.shared=true;
  const T=(w,h,f)=>{ const t=new THREE.CanvasTexture(texCanvas(w,h,f)); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; }, W=IS_TOUCH? 1024 : 2048;
  return AMB={ body:G, tire, rim, plate:plateTexture('LV155ZS'), side:T(W,W/2,(g,w,h)=>{ [1,-1].forEach((s,i)=>{ g.save(); g.beginPath(); g.rect(0,i*h/2,w,h/2); g.clip(); g.translate(0,i*h/2); g.scale(w/594,h/490); ambSide(g,s); g.restore(); }); }), misc:T(1024,512,ambMisc) };
}
function ambModel(){
  const A=ambGeo(), g=new THREE.Group(), F=(c,o)=>new THREE.MeshLambertMaterial(Object.assign({ color:c },o)), P=(c,sp,sh,o)=>new THREE.MeshPhongMaterial(Object.assign({ color:c, specular:sp, shininess:sh },o));
  const bl=F(0x2550c8,{ emissive:0x2f62ff, emissiveIntensity:.2 }), M={ paint:P(0xf4dc16,0x3a3a30,50), side:P(0xffffff,0x3a3a30,50,{ map:A.side }), misc:P(0xffffff,0x3a3a30,50,{ map:A.misc }), red:F(0xc4141c), dark:F(0x2e3135), black:F(0x17191b), navy:P(0x101c44,0x9fb0e0,110),
    glass:P(0x1a242b,0xaab4bc,120), glass2:P(0xaeb8be,0xffffff,120), amber:F(0xe8790c), plate:F(0xffffff,{ map:A.plate }), bl, br:bl.clone(), tail:P(0x8f1414,0xff9a9a,80,{ emissive:0xa01a1c, emissiveIntensity:.4 }), head:P(0xf4f0de,0xffffff,100,{ emissive:0xf4ecd0, emissiveIntensity:.5 }) }, TM=F(0x18191b), RM=P(0xb9bec3,0x777777,50);
  M.glass.name='glass'; for(const k of ['bl','br','tail','head']) M[k].userData.glow=true;
  for(const k in A.body) g.add(new THREE.Mesh(A.body[k],M[k]));
  const wheels=[], steer=[]; for(const z of AMB_AX) for(const s of [-1,1]){ const h=new THREE.Group(), w=new THREE.Group(); h.position.set(s*.85,AMB_WR,z); h.add(w); g.add(h); for(const [q,m] of [[A.tire,TM],[A.rim,RM]]){ const o=new THREE.Mesh(q,m); if(s<0) o.rotation.y=Math.PI; w.add(o); } wheels.push(w); if(z>0) steer.push(h); }
  // okná nakreslené v polepe (pravý bok, zadné dvere) majú pred sebou skrytú tabuľu, ktorá sa ukáže až rozbitá (damage.js)
  { const q=[], Z=[.68,.2,-.3,-.78]; for(let i=1;i<Z.length;i++) q.push([[Z[i-1],1.46],[Z[i],1.46],[Z[i],2.16],[Z[i-1],2.16]].map(([z,y])=>[-(ambX(z,y)+.014),y,z])); dmgPane(g,dmgPaneGeo(q),0x15191d); }
  dmgPane(g,dmgPaneGeo([[[.8,1.44,-2.985],[.02,1.44,-2.985],[.02,2.05,-2.985],[.8,2.05,-2.985]],[[-.02,1.44,-2.985],[-.8,1.44,-2.985],[-.8,2.05,-2.985],[-.02,2.05,-2.985]]]),0x15191d);
  return { g, wheels, steer, wr:AMB_WR, zf:AMB_AX[0], zr:AMB_AX[1], bl:M.bl, br:M.br, tail:M.tail, head:M.head };
}
