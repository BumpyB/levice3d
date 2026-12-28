'use strict';
// Levice 3D – vianočné trhy na Námestí hrdinov, len v zime (winter.js); v lete je na ich mieste protest (landmarks.js).
//  - Podľa fotiek: stánky zo svetlého dreva s červenou strechou, čečinou a svetielkami v oblúku okolo kruhu, stromček s teplými
//    svetielkami, biele svietiace gule, adventný veniec so štyrmi sviecami, svetelné záclony na pergolách.
//  - Lampy v okolí námestia majú svetelné ozdoby podľa detských kresieb (xmsMotifs).
//  - Odhad: počet a presná poloha stánkov, výška stromčeka (13 m), rozmery gúľ, tovar, nápisy PUNČ a MEDOVNÍKY, stolíky, návštevníci.
//  - Všetky svetielka sú jedna sieť bodov, svetlo na zemi sú priesvitné škvrny – počet svetiel v scéne sa nemení.
//  - Misie, ktoré majú na námestí vlastnú scénu, trhy skryjú cez S.hideProtest (story.js → XMS.story).
const XMS={ g:null, near:null, solids:[], story:false, on:null, t:0, U:{ uT:{ value:0 }, uN:{ value:0 }, uH:{ value:720 }, uL:{ value:1 } } };
const XMS_SAY=['Veselé Vianoce!','Au! Moja kapustnica!','Vylial si mi punč!','Tu sú trhy, nie cesta!','Ani na Vianoce nie je pokoj!'];
const XMS_R=12.4, XMS_W=3, XMS_D=2.2;      // polomer oblúka, šírka a hĺbka stánku (m)
// uhly stánkov okolo stredu kruhu; medzery ostávajú pri chodníkoch, bránach a rampe
const XMS_STALLS=[23,60,75.2,112,147,162.2,202,241,283,298.2,313.4,328.6];
const XMS_TREE={ x:469, z:-413, H:13, R:3.5 }, XMS_WREATH={ x:487.6, z:-417.6 };
const XMS_BALLS=[[474.6,-416.6,1.35],[473.2,-409.2,1.05],[471.6,-406.6,.8],[469.6,-419.4,1.1],[466.2,-420.4,.75],[474.9,-412.6,.8]];      // x, z, polomer

/* ---------- skladanie siete: poloha, normála, farba, uv do atlasu, aG = svietenie v noci ---------- */
function xmsBuf(){ return { p:[], n:[], c:[], u:[], g:[], m:new THREE.Matrix4(), col:new THREE.Color(), v:new THREE.Vector3() }; }
// políčka atlasu 1024 px: 0 dosky (3 × 3 m), 1 červeno-biely vzor, 2 biela, 3 štyri tabuľky pod sebou
function xmsUV(cell, u, v){ const k=.496, o=.002; u=Math.min(1,Math.max(0,u)); v=Math.min(1,Math.max(0,v)); if(cell===2) u=v=.5; if(cell>=3){ v=(3-(cell-3)+v)/4; cell=3; } return [(cell&1)*.5+o+u*k,(cell<2? .5 : 0)+o+v*k]; }
function xmsQuad(B, a, b, c, d, col, cell, uv, glow){      // rohy proti smeru hodinových ručičiek, súradnice v B.m
  const P=[a,b,c,d].map(q=>B.v.set(q[0],q[1],q[2]).applyMatrix4(B.m).clone()), n=P[1].clone().sub(P[0]).cross(P[3].clone().sub(P[0])).normalize(), T=(uv||[[0,0],[1,0],[1,1],[0,1]]).map(t=>xmsUV(cell,t[0],t[1])); B.col.set(col);
  for(const i of [0,1,2,0,2,3]){ B.p.push(P[i].x,P[i].y,P[i].z); B.n.push(n.x,n.y,n.z); B.c.push(B.col.r,B.col.g,B.col.b); B.u.push(T[i][0],T[i][1]); B.g.push(glow||0); }
}
function xmsBox(B, w, h, d, x, y, z, col, cell, glow, rz){      // y = spodok; dosky idú zvisle, vzor sa neopakuje
  const c=Math.cos(rz||0), s=Math.sin(rz||0), V=(a,b,e)=>{ const X=a*w/2, Y=b*h; return [x+X*c-Y*s,y+X*s+Y*c,z+e*d/2]; }, k=cell===undefined? 2 : cell, q=(W,H)=>k===0? [[0,0],[W/3,0],[W/3,H/3],[0,H/3]] : undefined;
  xmsQuad(B,V(-1,0,1),V(1,0,1),V(1,1,1),V(-1,1,1),col,k,q(w,h),glow); xmsQuad(B,V(1,0,-1),V(-1,0,-1),V(-1,1,-1),V(1,1,-1),col,k,q(w,h),glow);
  xmsQuad(B,V(1,0,1),V(1,0,-1),V(1,1,-1),V(1,1,1),col,k,q(d,h),glow); xmsQuad(B,V(-1,0,-1),V(-1,0,1),V(-1,1,1),V(-1,1,-1),col,k,q(d,h),glow);
  xmsQuad(B,V(-1,1,1),V(1,1,1),V(1,1,-1),V(-1,1,-1),col,k,q(w,d),glow); xmsQuad(B,V(-1,0,-1),V(1,0,-1),V(1,0,1),V(-1,0,1),col,k,q(w,d),glow);
}
function xmsGeo(B, g, x, y, z, col, glow, rx){      // hotový tvar jednej farby
  const q=g.index? g.toNonIndexed() : g, A=q.attributes, m=new THREE.Matrix4().makeRotationX(rx||0).setPosition(x,y,z).premultiply(B.m), nm=new THREE.Matrix3().getNormalMatrix(m), t=xmsUV(2,0,0); B.col.set(col);
  for(let i=0;i<A.position.count;i++){ B.v.fromBufferAttribute(A.position,i).applyMatrix4(m); B.p.push(B.v.x,B.v.y,B.v.z); B.v.fromBufferAttribute(A.normal,i).applyMatrix3(nm).normalize(); B.n.push(B.v.x,B.v.y,B.v.z); B.c.push(B.col.r,B.col.g,B.col.b); B.u.push(t[0],t[1]); B.g.push(glow||0); }
}
function xmsMesh(B, mat){ const g=new THREE.BufferGeometry(); for(const [k,a,n] of [['position',B.p,3],['normal',B.n,3],['color',B.c,3],['uv',B.u,2],['aG',B.g,1]]) g.setAttribute(k,new THREE.Float32BufferAttribute(a,n)); const m=new THREE.Mesh(g,mat); m.castShadow=m.receiveShadow=true; return m; }
// vetvička čečiny: dve prekrížené plochy z bodu a v smere d; normála mieri von a hore, aby čečina nebola strakatá
function xmsTwig(B, a, d, len, w, col, n){
  const D=new THREE.Vector3(d[0],d[1],d[2]).normalize(), S=new THREE.Vector3(0,1,0).cross(D); if(S.lengthSq()<.01) S.set(1,0,0); S.normalize(); const T=D.clone().cross(S), N=new THREE.Vector3(n[0],n[1],n[2]).transformDirection(B.m); B.col.set(col);
  for(const s of [S,T]){ const V=(k,q)=>[a[0]+D.x*len*k+s.x*w*q,a[1]+D.y*len*k+s.y*w*q,a[2]+D.z*len*k+s.z*w*q], R=[V(0,-.5),V(0,.5),V(1,.5),V(1,-.5)], U=[[0,0],[1,0],[1,1],[0,1]];
    for(const i of [0,1,2,0,2,3]){ B.v.set(R[i][0],R[i][1],R[i][2]).applyMatrix4(B.m); B.p.push(B.v.x,B.v.y,B.v.z); B.n.push(N.x,N.y,N.z); B.c.push(B.col.r,B.col.g,B.col.b); B.u.push(U[i][0],U[i][1]); B.g.push(0); } }
}
function xmsMats(){
  const N=512, atlas=texCanvas(N*2,N*2,g=>{ const r=artRnd(24);
    for(let i=0;i<24;i++){ const x=i*N/24, v=r()*22-11; g.fillStyle=`rgb(${214+v|0},${152+v|0},${84+v*.7|0})`; g.fillRect(x,0,N/24+1,N); g.fillStyle='rgba(90,48,14,.55)'; g.fillRect(x,0,1.6,N); for(let k=0;k<5;k++){ g.fillStyle='rgba(120,66,22,'+(.05+r()*.12)+')'; g.fillRect(x+3+r()*15,r()*N,1+r()*1.5,60+r()*260); } if(r()<.6){ g.fillStyle='rgba(110,58,20,.5)'; g.beginPath(); g.ellipse(x+5+r()*11,r()*N,2,3.4,0,0,7); g.fill(); } }
    g.save(); g.translate(N,0); g.fillStyle='#a81f2b'; g.fillRect(0,0,N,N); g.fillStyle='#f4ece2'; for(let i=0;i<8;i++) for(let j=0;j<8;j++){ const x=(i+.5)*64, y=(j+.5)*64; for(let k=0;k<4;k++){ const a=k*Math.PI/2+Math.PI/4; g.beginPath(); g.ellipse(x+Math.cos(a)*13,y+Math.sin(a)*13,11,6,a,0,7); g.fill(); } g.fillRect(x+27,y+27,10,10); } g.restore();
    g.fillStyle='#fff'; g.fillRect(0,N,N,N);
    g.textAlign='center'; g.textBaseline='middle'; [['KAPUSTNICA','#f2cf1d','#2c5a2a'],['PUNČ','#b3202a','#fff6e0'],['MEDOVNÍKY','#f7efdc','#8a3a16'],['','#fbfbf8','']].forEach(([t,bg,fg],i)=>{ const y=N+i*128; g.fillStyle=bg; g.fillRect(N,y,N,128);
      if(t){ g.fillStyle=fg; g.font='bold 74px Georgia, serif'; g.fillText(t,N*1.5,y+68); } else for(let k=0;k<4;k++){ g.fillStyle=['#c9584a','#d8a13c','#7d9a4d','#b9b4aa'][k]; g.fillRect(N+16+k*124,y+14,108,58); g.fillStyle='#9a968e'; for(let q=0;q<3;q++) g.fillRect(N+20+k*124,y+82+q*13,96-q*14,5); } }); });      // lístky bez čitateľného textu
  const map=new THREE.CanvasTexture(atlas); map.anisotropy=4;
  const main=new THREE.MeshLambertMaterial({ map, vertexColors:true, side:THREE.DoubleSide });
  main.onBeforeCompile=sh=>{ sh.uniforms.uXN=XMS.U.uN; sh.vertexShader='attribute float aG; varying float vXG;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvXG=aG;');
    sh.fragmentShader='uniform float uXN; varying float vXG;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vXG*(.12+.88*uXN)*vec3(1.,.86,.62);'); };
  main.customProgramCacheKey=()=>'xmsStanky';
  const tw=texCanvas(256,256,(g,W,H)=>{ const r=artRnd(9); g.clearRect(0,0,W,H); g.lineCap='round'; const L=(x,y,X,Y,w,c)=>{ g.strokeStyle=c; g.lineWidth=w; g.beginPath(); g.moveTo(x,y); g.lineTo(X,Y); g.stroke(); };
    const twig=(x,y,a,len,s)=>{ const X=x+Math.sin(a)*len, Y=y-Math.cos(a)*len; L(x,y,X,Y,3*s,'#6b4f35'); for(let t=0;t<len;t+=3.4){ const px=x+Math.sin(a)*t, py=y-Math.cos(a)*t; for(const k of [-1,1]){ const b=a+k*(.75+r()*.35), l=(13+r()*6)*s, v=r()*70-35; L(px,py,px+Math.sin(b)*l,py-Math.cos(b)*l,1.7,`rgb(${150+v|0},${176+v|0},${140+v|0})`); } } };
    for(let i=0;i<6;i++) for(const k of [-1,1]) twig(128,244-i*36,k*(.85-i*.05),100-i*12,.8); twig(128,254,0,236,1.1); });
  const tm=new THREE.CanvasTexture(tw), green=new THREE.MeshLambertMaterial({ map:tm, vertexColors:true, side:THREE.DoubleSide, alphaTest:.35 });
  return { main, green };
}

/* ---------- svetielka: [x,y,z, r,g,b, veľkosť v m, blikanie] ---------- */
const XMS_WARM=[1,.68,.26], XMS_COLD=[.80,.90,1];
function xmsLight(L, x, y, z, c, s, f){ L.push(x,y,z,c[0],c[1],c[2],s,f||0); }
function xmsLightMesh(L){
  const n=L.length/8, P=new Float32Array(n*3), C=new Float32Array(n*3), S=new Float32Array(n*2); for(let i=0;i<n;i++){ for(let k=0;k<3;k++){ P[i*3+k]=L[i*8+k]; C[i*3+k]=L[i*8+3+k]; } S[i*2]=L[i*8+6]; S[i*2+1]=L[i*8+7]; }
  const g=new THREE.BufferGeometry(); for(const [k,a,q] of [['position',P,3],['aC',C,3],['aS',S,2]]) g.setAttribute(k,new THREE.BufferAttribute(a,q));
  const m=new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:XMS.U,
    vertexShader:`attribute vec3 aC; attribute vec2 aS; uniform float uT,uN,uH; varying vec4 vC;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; float px=uH*projectionMatrix[1][1]*aS.x*(.55+.45*uN)/max(-mv.z,.1);
        gl_PointSize=clamp(px,2.4,48.); float f=aS.y>0.? .78+.22*sin(uT*(2.+aS.y*5.)+aS.y*90.) : 1.;      // zďaleka je bod menší než 2,4 px, preto slabne
        vC=vec4(aC*f,(.42+.58*uN)*clamp(px/2.4,.34,1.)); }`,
    fragmentShader:`varying vec4 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float core=smoothstep(.42,.12,r), halo=pow(max(0.,1.-r),2.2); gl_FragColor=vec4(mix(vC.rgb,vec3(1.),core*.55)*(core+halo*.55)*vC.a,1.); }` });
  m.userData.glow=true; const o=new THREE.Points(g,m); o.renderOrder=8; o.name='vianočné svetielka'; return o;
}
// svetlo na dlažbe: [x, z, polomer, farba]
function xmsPools(L){
  const P=[], U=[], C=[], n=8; for(const [x,z,r,c] of L) for(let i=0;i<n;i++) for(let j=0;j<n;j++) for(const [a,b] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){ const u=(i+a)/n, v=(j+b)/n, X=x+(u*2-1)*r, Z=z+(v*2-1)*r; P.push(X,groundH(X,Z)+POOL_Y,Z); U.push(u,v); C.push(c[0],c[1],c[2]); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  const t=new THREE.CanvasTexture(texCanvas(128,128,(q,W)=>{ const d=q.createRadialGradient(W/2,W/2,0,W/2,W/2,W/2); d.addColorStop(0,'#c4c4c4'); d.addColorStop(.35,'#6a6a6a'); d.addColorStop(.7,'#1c1c1c'); d.addColorStop(1,'#000'); q.fillStyle=d; q.fillRect(0,0,W,W); }));
  const m=XMS.pool=new THREE.MeshBasicMaterial({ map:t, vertexColors:true, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, polygonOffset:true, polygonOffsetFactor:0, polygonOffsetUnits:-8 }); m.userData.glow=true; const o=new THREE.Mesh(g,m); o.renderOrder=3; return o;
}

/* ---------- stánok: predok +z, štít do kruhu ---------- */
const XMS_GREENS=[0x6d9a66,0x5c8a5c,0x7ba872,0x527c52];
function xmsStall(B, G, L, i, r){
  const W=XMS_W, D=XMS_D, h=2.15, top=2.72, f=D/2, wood=0xffffff, dark=0xb98a5c, kind=i%4, warm=.75, sl=Math.atan2(top-h,W/2);      // kind: 0 ozdoby, 1 občerstvenie, 2 textil a vence, 3 medovníky a sviečky
  const pt=(x,y,z)=>new THREE.Vector3(x,y,z).applyMatrix4(B.m), lamp=(x,y,z,c,s,q)=>{ const p=pt(x,y,z); xmsLight(L,p.x,p.y,p.z,c,s,q); };
  xmsBox(B,W,.5,D,0,-.38,0,dark,0); xmsBox(B,W,h-.1,.06,0,.1,-f+.03,wood,0,.35); for(const s of [-1,1]) xmsBox(B,.06,h-.1,D,s*(W/2-.03),.1,0,wood,0,.16);
  for(const x of [-W/2+.05,0,W/2-.05]) xmsBox(B,.1,h-.05,.1,x,.1,f-.05,wood,0);
  for(const s of [-1,1]){ xmsBox(B,W/2-.1,.92,.05,s*W/4,.1,f-.05,wood,0,.22); if(i%3===1) xmsBox(B,W/2-.32,.68,.03,s*W/4,.2,f-.01,0xffffff,1,.22); }
  xmsBox(B,W,.05,.62,0,1.02,f-.2,wood,0,.3);
  for(const z of [f,-f]) for(const s of [-1,1]){ const e=z>0? 2.02 : .1; const q=[[0,e,z],[s*W/2,e,z],[s*W/2,h,z],[0,top,z]]; xmsQuad(B,...q,wood,0,q.map(p=>[(p[0]+W/2)/3,p[1]/3]),z>0? .3 : 0); }      // štíty
  const len=Math.hypot(W/2,top-h)+.28, over=.5; for(const s of [-1,1]){ const cx=s*(W/2+.13)/2, cy=(top+h-.1)/2-.02; xmsBox(B,len,.05,D+over+.15,cx,cy,.16,0xb51c28,2,.05,-s*sl); xmsBox(B,len-.34,.07,D-.15,cx-s*.1,cy+.05+.1*Math.sin(sl),-.12,0xe9eef4,2,0,-s*sl); }
  // červená látka po hrane strechy s vlnitým spodkom
  const roofY=x=>top+.03-Math.abs(x)*(top-h)/(W/2), zf=f+.5; for(let k=0;k<20;k++){ const x0=-W/2-.16+k*(W+.32)/20, x1=x0+(W+.32)/20, w=x=>.2+.07*Math.abs(Math.sin(x*4.2+i)); xmsQuad(B,[x0,roofY(x0)-w(x0),zf],[x1,roofY(x1)-w(x1),zf],[x1,roofY(x1)+.03,zf],[x0,roofY(x0)+.03,zf],0xc4202d,2,undefined,.4); }
  for(let k=0;k<46;k++){ const x=-W/2-.2+(W+.4)*(k+r())/46, y=roofY(x)+.05, a=(r()-.5)*2.6; xmsTwig(G,[x,y,zf-.06+r()*.1],[Math.sin(a),-.25-r()*.75+(k%4===0? .9 : 0),.35+r()*.4],.42+r()*.26,.21,XMS_GREENS[k&3],[0,.7,.7]); }
  for(const s of [-1,1]) for(let k=0;k<9;k++) xmsTwig(G,[s*(W/2+.2),h-.02,zf-.1-(D+over)*(k+r()*.6)/9],[s*(.4+r()*.5),-.5-r()*.5,(r()-.5)*1.6],.42+r()*.24,.21,XMS_GREENS[k&3],[s*.6,.8,0]);
  for(let k=0;k<34;k++){ const x=-W/2-.16+(W+.32)*(k+.5)/34; lamp(x,roofY(x)-.05-.13*Math.abs(Math.sin(k*.7)),zf+.07,XMS_WARM,.19,r()<.5? r() : 0); }
  for(const x of [-.75,.75]) lamp(x,1.96,.1,[1,.84,.55],.42);
  // police vzadu a tovar na pulte
  const pal=[[0xf3f0ea,0xc4202d,0xd9a62e,0xf6d7d9],[0x8a4a22,0xd8d2c4,0x3b3b40,0xc9882c],[0xe8e0d2,0xa8283a,0x7d96a8,0xdba0a8],[0xa65f28,0x7c3f18,0xe6c36a,0xc83a2f]][kind];
  for(const y of [1.05,1.5]){ xmsBox(B,W-.2,.03,.3,0,y,-f+.22,wood,0,warm*.6); for(let k=0;k<13;k++){ const hh=.12+r()*.22; xmsBox(B,.12+r()*.07,hh,.14,-W/2+.25+k*.21,y+.03,-f+.24,pal[r()*4|0],2,warm); } }
  if(kind===1){ const pot=new THREE.CylinderGeometry(.21,.19,.34,14), cup=new THREE.CylinderGeometry(.042,.032,.1,8); for(const x of [-1,-.45]){ xmsGeo(B,pot,x,1.24,f-.25,0x54585e,.25); xmsGeo(B,new THREE.CylinderGeometry(.19,.19,.02,14),x,1.42,f-.25,x<-.6? 0xb5642a : 0x7a1626,.6); } for(let k=0;k<12;k++) xmsGeo(B,cup,.2+(k%6)*.19,1.12,f-.32+(k/6|0)*.2,0xf5f2ec,.4); }
  else for(let k=0;k<26;k++){ const x=-W/2+.22+(k%13)*.215, z=f-.36+(k/13|0)*.24, c=pal[r()*4|0]; if(kind===0) xmsGeo(B,k&1? new THREE.ConeGeometry(.055,.2,7) : new THREE.SphereGeometry(.06,8,6),x,k&1? 1.17 : 1.13,z,c,.45); else if(kind===3 && k&1){ xmsGeo(B,new THREE.CylinderGeometry(.035,.035,.18,7),x,1.16,z,c,.45); } else xmsBox(B,.17,.05+r()*.07,.17,x,1.07,z,c,2,.45); }
  // závesné prútené vence; pri občerstvení a medovníkoch tabuľa
  if(kind===2 || kind===0) for(let k=0;k<(kind? 6 : 3);k++){ const x=kind? -1.2+k*.48 : -1.1+k*1.1, y=1.78, z=f+.03; xmsGeo(B,new THREE.TorusGeometry(.16,.035,5,16),x,y,z,k&1? 0xe6e0d6 : 0x8f8a80,.3); for(let q=0;q<7;q++){ const a=-1.2+q*.42; xmsGeo(B,new THREE.SphereGeometry(.042,6,5),x+Math.cos(a)*.16,y+Math.sin(a)*.16,z+.035,q%3? (q&1? 0xc4202d : 0xf3ece4) : 0xe7a8b0,.3); } }
  const sign=(c,x,y,w,hh,z)=>xmsQuad(B,[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+hh,z],[x-w/2,y+hh,z],0xffffff,c,undefined,.35);
  if(kind===1) sign(i%8===1? 3 : 4,0,1.72,1.3,.33,f+.03); if(kind===3) sign(5,0,1.72,1.3,.33,f+.03); if(kind===1 || i%5===0) sign(6,.75,.62,1.1,.28,f+.012);
  // žltý zvonček s cezmínou na rohu
  if(i%3===0){ const z=f+.1, x=W/2-.12, y=1.42, R=[[0,.25],[.05,.23],[.14,.15],[.3,.12],[.42,.06],[.46,0]]; for(let k=0;k<R.length-1;k++) xmsQuad(B,[x-R[k][1],y+R[k][0],z],[x+R[k][1],y+R[k][0],z],[x+R[k+1][1],y+R[k+1][0],z],[x-R[k+1][1],y+R[k+1][0],z],k? 0xe9a81e : 0xc27a14,2,undefined,.2);
    xmsGeo(B,new THREE.SphereGeometry(.055,8,6),x,y-.03,z,0x5a3216); for(const q of [-.05,.05]) xmsGeo(B,new THREE.SphereGeometry(.035,7,5),x+q,y+.47,z+.03,0xc81f2a,.2); for(const s of [-1,1]) xmsQuad(B,[x,y+.47,z+.01],[x+s*.12,y+.43,z+.01],[x+s*.27,y+.52,z+.01],[x+s*.12,y+.55,z+.01],0x3f8a34,2,undefined,.1); }
}
function xmsSnowman(B){ const S=(r,y,z,c)=>xmsGeo(B,new THREE.SphereGeometry(r,12,9),0,y,z||0,c); S(.3,.26,0,0xeef2f6); S(.21,.68,0,0xeef2f6); S(.15,.98,0,0xeef2f6); xmsGeo(B,new THREE.CylinderGeometry(.11,.12,.18,12),0,1.17,0,0x23252b); xmsGeo(B,new THREE.CylinderGeometry(.18,.18,.02,12),0,1.09,0,0x23252b); xmsGeo(B,new THREE.ConeGeometry(.025,.16,6),0,.98,.2,0xe07a1e,0,Math.PI/2); for(const x of [-.05,.05]){ xmsGeo(B,new THREE.SphereGeometry(.017,5,4),x,1.03,.14,0x111111); } for(const y of [.6,.74]) S(.02,y,.205,0x111111); xmsGeo(B,new THREE.TorusGeometry(.13,.035,6,14),0,.85,0,0xc4202d,0,Math.PI/2); }

/* ---------- stromček, gule, veniec, pergoly ---------- */
function xmsTree(B, G, L, pools){
  const T=XMS_TREE, r=artRnd(1224), gy=groundH(T.x,T.z), rad=y=>T.R*Math.pow(Math.max(0,1-y/T.H),.88), few=IS_TOUCH? .5 : 1; B.m.makeTranslation(T.x,gy,T.z); G.m.copy(B.m);
  xmsGeo(B,new THREE.CylinderGeometry(.2,.26,1.2,9),0,.5,0,0x5a4230); const core=new THREE.ConeGeometry(T.R*.66,T.H-1.6,14); xmsGeo(B,core,0,(T.H-1.6)/2+.95,0,0x18281a);
  for(let y=.75, k=0;y<T.H-.25;y+=.30+.16*(1-y/T.H), k++){ const R=rad(y), n=Math.max(4,Math.round(5+R*5.2)); for(let i=0;i<n;i++){ const a=(i+r()*.7)/n*Math.PI*2+k*1.3, c=Math.cos(a), s=Math.sin(a), l=Math.min(1.7,.4+R*.62)*(.8+r()*.4), q=Math.max(0,R-l*(.78+r()*.3)); xmsTwig(G,[c*q,y+.12,s*q],[c,-.30+.75*(y/T.H)+(r()-.5)*.35,s],l,l*.72,XMS_GREENS[(r()*4)|0],[c*.75,.6,s*.75]); } }
  for(let i=0;i<5;i++) xmsTwig(G,[0,T.H-.75,0],[(r()-.5)*.5,1,(r()-.5)*.5],.8,.34,XMS_GREENS[i&3],[0,1,0]);
  const at=(a,y,o,s)=>{ const R=rad(y)+o; xmsLight(L,T.x+Math.cos(a)*R,gy+y,T.z+Math.sin(a)*R,XMS_WARM,s,r()<.35? r() : 0); };
  const N=IS_TOUCH? 16 : 28; for(let i=0;i<N;i++) for(let y=.9+r()*.2;y<T.H-.1;y+=(.2+r()*.1)/few*(1+.5*(1-y/T.H))) if(rad(y)*Math.PI*2/N>.07 || i%4===0) at(i/N*Math.PI*2+Math.sin(y*1.7+i)*.05,y,.10+r()*.16,.27);      // zvislé reťaze od špice; hore sa zbiehajú, preto ich tam je menej
  for(let k=0;k<26;k++) xmsLight(L,T.x+(r()-.5)*.3,gy+T.H-.45+r()*.75,T.z+(r()-.5)*.3,[1,.8,.42],.2,r()); pools.push([T.x,T.z,7.5,[.95,.58,.22]]);
  XMS.solids.push(sqrSolid(sqrRect(T.x,T.z,.4,1.5,1.5),9,-7990));
}
function xmsBalls(L, pools){
  const P=[], M=8, K=7; XMS_BALLS.forEach(([x,z,R],b)=>{ const cy=groundH(x,z)+R*.97, tl=b*.8, c=Math.cos(tl), s=Math.sin(tl), r=artRnd(b+3), V=(t,f)=>{ const X=Math.sin(t)*Math.cos(f)*R, Y=Math.cos(t)*R, Z=Math.sin(t)*Math.sin(f)*R; return [x+X*c-Y*s,cy+X*s+Y*c,z+Z]; };      // každá guľa natočená inak
    const step=IS_TOUCH? 12 : 24, line=(F)=>{ for(let k=0;k<step*2;k++){ const a=F(k/step/2), q=F((k+1)/step/2); P.push(...a,...q); if(k%(IS_TOUCH? 2 : 1)===0) xmsLight(L,a[0]+(r()-.5)*.05,a[1]+(r()-.5)*.05,a[2]+(r()-.5)*.05,XMS_COLD,.20,r()<.25? r() : 0); } };
    for(let k=0;k<M;k++) line(t=>V(t*Math.PI*2,k/M*Math.PI)); for(let k=1;k<=K;k++) line(t=>V(k/(K+1)*Math.PI,t*Math.PI*2)); pools.push([x,z,R*3.1,[.5,.68,.95]]); XMS.solids.push(sqrSolid(sqrRect(x,z,tl,R*.72,R*.72),R*2,-7991-b)); });
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); const m=new THREE.LineBasicMaterial({ color:0xeaf2ff }); m.userData.glow=true; return new THREE.LineSegments(g,m);
}
function xmsWreath(B, G, L, pools){
  const W=XMS_WREATH, gy=groundH(W.x,W.z)+.05, r=artRnd(41); B.m.makeTranslation(W.x,gy,W.z); G.m.copy(B.m); xmsGeo(B,new THREE.TorusGeometry(1.15,.24,8,28),0,.24,0,0x1f3a22,0,Math.PI/2);
  for(let k=0;k<170;k++){ const a=r()*Math.PI*2, q=1.15+(r()-.5)*.42, t=a+(r()<.5? 1 : -1)*(1.1+r()*.6); xmsTwig(G,[Math.cos(a)*q,.3+r()*.2,Math.sin(a)*q],[Math.cos(t),.1+r()*.5,Math.sin(t)],.42,.3,XMS_GREENS[k&3],[0,1,0]); }
  for(let k=0;k<4;k++){ const a=k*Math.PI/2+.4, x=Math.cos(a)*1.15, z=Math.sin(a)*1.15; xmsGeo(B,new THREE.CylinderGeometry(.17,.17,1.25,14),x,.95,z,0xfaf6ee,1); xmsLight(L,W.x+x,gy+1.72,W.z+z,[1,.72,.32],.55,.2+k*.2); xmsLight(L,W.x+x,gy+1.2,W.z+z,[.42,.38,.3],1.3); }
  for(let k=0;k<44;k++){ const a=k/44*Math.PI*2; xmsLight(L,W.x+Math.cos(a)*(1.15+.25*Math.sin(k*2.4)),gy+.52,W.z+Math.sin(a)*(1.15+.25*Math.sin(k*2.4)),XMS_WARM,.2,r()<.4? r() : 0); } pools.push([W.x,W.z,3.6,[.9,.66,.36]]); XMS.solids.push(sqrSolid(sqrRect(W.x,W.z,0,1.2,1.2),1.8,-7998));
}
function xmsPergolas(L){   // záclony po oboch stranách trámu; trám má spodok v najvyššom teréne + 3,2 m (sqrPergola)
  const r=artRnd(77), dens=IS_TOUCH? 10 : 24; for(const P of SQR_PERG){ const top=Math.max(...P.map(p=>groundH(p[0],p[1])))+3.2; for(let k=0;k<P.length-1;k++){ const a=P[k], b=P[k+1], l=Math.hypot(b[0]-a[0],b[1]-a[1]), ux=(b[0]-a[0])/l, uz=(b[1]-a[1])/l, n=l*dens|0;
    for(let i=0;i<n;i++){ const t=(i+r())/n*l, s=i&1? .44 : -.44, drop=.55+.4*Math.abs(Math.sin(t*2.1)); xmsLight(L,a[0]+ux*t-uz*s,top+.5-r()*drop,a[1]+uz*t+ux*s,XMS_WARM,.24,r()<.3? r() : 0); } } }
}

/* ---------- ľudia ---------- */
// vlastný materiál: v noci ich osvetľujú stánky, spoločný prsMat by svietil aj chodcom inde
function xmsLit(g){
  let m=XMS.folkM; if(!m){ m=XMS.folkM=new THREE.MeshLambertMaterial({ vertexColors:true }); m.userData.shared=true; m.onBeforeCompile=sh=>{ sh.uniforms.uXN=XMS.U.uN; sh.fragmentShader='uniform float uXN;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uXN*vec3(.40,.29,.18);'); }; m.customProgramCacheKey=()=>'xmsLudia'; }
  g.traverse(o=>{ if(o.isMesh) o.material=m; }); return g;
}
function xmsFolk(r, i, o){
  const coats=[0x2b2f36,0x5b3a29,0x7a2a3a,0x2f4668,0x8a7a62,0x43503f,0x6d5b82,0xb08a5a,0x1f2a3a,0x99313a], fem=r()<.52, cap=r()<.55; return prsLook(Object.assign({ fem, shirt:coats[(i*3+(r()*3|0))%10], pants:[0x23262e,0x2f3850,0x3b3530,0x1c1d22][i&3], skin:SKIN_VILLAGE[i&3], hair:[0x3a2a1c,0x6a4526,0x1f1812,0xa08050][(r()*4)|0], torso:fem? 'torsoF' : 'torsoJ', hs:fem? (i&1? 'hairL' : 'hairB') : 'hairS', cap:cap? [0xc4202d,0xe9e6dc,0x2b2f36,0x36506e][(r()*4)|0] : undefined },o||{}));
}
function xmsVisitors(r){
  const C=SQR.c, add=(x,z,h,o)=>{ o=o||{}; const i=XMS.folk++, gy=groundH(x,z), g=new THREE.Group(), q=prsPose(), s=(o.kid? .66 : .94)+r()*.1, look=xmsFolk(r,i); g.position.set(x,gy,z); g.rotation.y=h; g.scale.set(s,s,s); q.lL=-.05; q.lR=.05; q.hy=(r()-.5)*.6;
    if(o.cup){ const A=prsIK(-.1,.3,PRS.UPARM,PRS.HANDL,-1); q.aL=A.a; q.eL=A.b; q.sL=.1; } g.add(xmsLit(prsStatic(look,q)));
    g.traverse(m=>{ if(m.isMesh) m.castShadow=!IS_TOUCH; }); g.rotation.order='YXZ'; g.visible=false; scene.add(g);
    PROTEST.push({ g, x, z, x0:x, z0:z, h0:h, gy, y:0, lift:.06, st:'off', t:0, vx:0, vz:0, vy:0, tilt:0, active:true, lang:'sk', season:'zima', fem:look.fem, who:'návštevník trhov', sayList:XMS_SAY }); };
  XMS.folk=0; XMS_STALLS.forEach((d,i)=>{ if(i%5===4) return; const n=i%3===0? 2 : 1; for(let k=0;k<n;k++){ const a=(d+(n>1? (k? 3.6 : -3.6) : (r()-.5)*5))*Math.PI/180, q=XMS_R-XMS_D/2-1-r()*.5, x=C.x+Math.cos(a)*q, z=C.z+Math.sin(a)*q; add(x,z,Math.atan2(Math.cos(a),Math.sin(a))+(r()-.5)*.4,{ kid:i%4===3 && k===0 }); } });
  XMS.tables.forEach(([x,z],k)=>{ for(let i=0;i<(k? 2 : 3);i++){ const a=i*2.1+k; add(x+Math.cos(a)*.82,z+Math.sin(a)*.82,Math.atan2(-Math.cos(a),-Math.sin(a)),{ cup:true }); } });
  { const T=XMS_TREE; for(const [x,z,kid] of [[477.4,-409.4,0],[478.1,-409.9,1]]) add(x,z,Math.atan2(T.x-x,T.z-z),{ kid }); }      // rodič s dieťaťom pri stromčeku
}

/* ---------- stavba a prepínanie ---------- */
function xmsBuild(){   // main.js po buildProtesters
  const C=SQR.c, r=artRnd(2024), B=xmsBuf(), G=xmsBuf(), L=[], pools=[], M=xmsMats(), F=[], grp=XMS.g=new THREE.Group(), near=XMS.near=new THREE.Group(); grp.name='vianočné trhy'; grp.visible=false;
  XMS_STALLS.forEach((d,i)=>{ const a=d*Math.PI/180, x=C.x+Math.cos(a)*XMS_R, z=C.z+Math.sin(a)*XMS_R, rot=Math.atan2(-Math.cos(a),-Math.sin(a)), R=sqrRect(x,z,rot,XMS_W/2,XMS_D/2), y=Math.max(...R.map(p=>groundH(p.x,p.z)))+.03; B.m.makeRotationY(rot).setPosition(x,y,z); G.m.copy(B.m); xmsStall(B,G,L,i,r);
    XMS.solids.push(sqrSolid(R,2.9,-8000-i)); pools.push([C.x+Math.cos(a)*(XMS_R-2.3),C.z+Math.sin(a)*(XMS_R-2.3),3.6,[.95,.62,.28]]);
    if(i%6===2){ B.m.makeRotationY(rot).setPosition(C.x+Math.cos(a-.155)*(XMS_R-1.45),groundH(x,z)+.05,C.z+Math.sin(a-.155)*(XMS_R-1.45)); xmsSnowman(B); }
    const q=prsPose(), A=prsIK(-.12,.3,PRS.UPARM,PRS.HANDL,-1); if(i&1){ q.aL=A.a; q.eL=A.b; } q.hy=(r()-.5)*.8; const s=xmsLit(prsStatic(xmsFolk(r,i+40),q)); s.position.set(x+Math.sin(rot)*.15+Math.cos(rot)*(i&1? .4 : -.4),y+.1,z+Math.cos(rot)*.15-Math.sin(rot)*(i&1? .4 : -.4)); s.rotation.y=rot; near.add(s); });
  // stolíky na státie s pohármi
  XMS.tables=[[C.x-3.4,C.z+2.2],[C.x+3.6,C.z-1.6]]; XMS.tables.forEach(([x,z],k)=>{ const y=groundH(x,z)+.06; B.m.makeTranslation(x,y,z); xmsGeo(B,new THREE.CylinderGeometry(.4,.4,.05,18),0,1.08,0,0xc99a5e); xmsGeo(B,new THREE.CylinderGeometry(.05,.05,1.05,8),0,.53,0,0x6a4a2a); xmsGeo(B,new THREE.CylinderGeometry(.27,.3,.05,14),0,.03,0,0x6a4a2a); for(let i=0;i<3;i++) xmsGeo(B,new THREE.CylinderGeometry(.042,.032,.1,8),Math.cos(i*2.1+k)*.24,1.155,Math.sin(i*2.1+k)*.24,0xb3202a); XMS.solids.push(sqrSolid(sqrRect(x,z,0,.3,.3),1.1,-8020-k)); });
  xmsTree(B,G,L,pools); const wires=xmsBalls(L,pools); xmsWreath(B,G,L,pools); xmsPergolas(L);
  grp.add(xmsMesh(B,M.main),xmsMesh(G,M.green),wires,xmsPools(pools),xmsLightMesh(L),near); scene.add(grp); for(const b of XMS.solids) b.ghost=true;
  xmsVisitors(r); xmsSync();
}
// kto je práve na námestí: v zime trhy, v lete protest; počas misie s vlastnou scénou ani jedno
function xmsSync(){
  const on=ZIM.on && !HIST.on && !XMS.story; if(on!==XMS.on){ XMS.on=on; for(const b of XMS.solids) b.ghost=!on; } if(HIST.on || XMS.story) return on;
  const s=ZIM.on? 'zima' : 'leto'; if(s===XMS.season && !XMS.dirty) return on; XMS.season=s; XMS.dirty=false;
  for(const p of PROTEST) if(p.season){ const w=p.season===s; if(w===(p.st!=='off')){ if(w && p.st==='stand') p.g.visible=true; continue; } Object.assign(p,{ st:w? 'stand' : 'off', x:p.x0, z:p.z0, y:0, tilt:0, shot:false }); p.g.rotation.y=p.h0; p.g.visible=w; }
  return on;
}
function xmsStory(on){ XMS.story=on; XMS.dirty=true; }      // story.js: hideProtest / upratanie misie
function xmsUpdate(dt){   // main.js a dev.js po zimUpdate
  const X=XMS; if(!X.g){ if(!ZIM.on){ xmsSync(); return; } X.on=null; xmsBuild(); }   // mobil: trhy sa postavia až pri prvom zapnutí zimy (main.js)
  const on=xmsSync(), night=Math.min(1,DN.uNight.value*1.15), d=Math.hypot(camera.position.x-SQR.c.x,camera.position.y-groundH(SQR.c.x,SQR.c.z),camera.position.z-SQR.c.z); X.U.uN.value=night; X.U.uL.value=.16+.84*DN.L; X.lamps.visible=ZIM.on && !HIST.on && d<1100; X.glow.opacity=night*.16; for(const o of X.lamps.children) if(o.userData.soft) o.visible=night>.02;
  X.g.visible=on && d<1400; if(!X.g.visible) return;
  X.near.visible=d<170; X.t+=Math.min(.1,dt); X.U.uT.value=X.t%1000; X.U.uH.value=renderer.domElement.height/2; X.pool.opacity=night; X.pool.visible=night>.02;
}

/* ---------- ozdoby na lampách: detské kresby zo svetelných hadíc v ráme na stĺpe ----------
   Predloha: výzdoba pražského Žižkova podľa kresieb detí zo škôlok (prazska.drbna.cz 906631) – sob, Mikuláš, kostol, anjel, stromček, snehuliak, ryba.
   Kresby sú nakreslené nanovo podobným štýlom, farby svetla po zotmení sú odhad (na fotkách nesvietia). V Leviciach takéto ozdoby nie sú, chcel ich používateľ. */
const XMS_LAMP_R=340;                      // okruh okolo námestia, v ktorom lampy ozdobu dostanú (m)
function xmsMotifs(){   // x 0 – 1,5 m od stĺpa, y 0 – 2,2 m; [farba svetla, čiary…]
  const O=(x,y,rx,ry,a,b)=>{ const L=[], s=a||0, e=b===undefined? Math.PI*2 : b, n=Math.max(6,Math.ceil(Math.abs(e-s)*2.6)); for(let i=0;i<=n;i++){ const t=s+(e-s)*i/n; L.push([x+Math.cos(t)*rx,y+Math.sin(t)*(ry||rx)]); } return L; };
  const lash=(x,y)=>[O(x,y,.045),[[x-.05,y+.05],[x-.07,y+.13]],[[x,y+.05],[x,y+.15]],[[x+.05,y+.05],[x+.07,y+.13]]], W=0xfff0cc, C=0xcfe4ff, R=0xff5a4a, G=0x7dff9a, Y=0xffc94a, P=Math.PI;
  return [
    [[W,O(1.0,1.25,.42,.36),...lash(.95,1.36),...lash(1.16,1.36),O(1.05,1.15,.2,.16,P,P*2),[[.62,1.42],[.3,1.45],[.18,1.2],[.32,1.0],[.66,1.02]],[[.2,1.4],[.1,1.62]],[[.3,1.0],[.2,.4],[.34,.36]],[[.42,1.0],[.36,.38],[.5,.34]],[[.56,1.0],[.56,.4],[.7,.38]],[[.66,1.0],[.72,.42],[.84,.42]]],[Y,[[.86,1.6],[.74,2.0]],[[.82,1.72],[.66,1.76]],[[.78,1.86],[.62,1.94]],[[1.16,1.6],[1.26,2.0]],[[1.2,1.74],[1.38,1.76]],[[1.23,1.88],[1.4,1.96]]],[R,O(1.08,1.2,.07)]],      // sob
    [[W,O(.72,1.58,.26,.2,P*.95,P*2.05),O(.62,1.62,.04),O(.82,1.62,.04),O(.72,1.52,.1,.07,P,P*2),[[.56,1.4],[.34,.42],[1.12,.36],[.92,1.4]],[[.46,.4],[.44,.2],[.32,.16]],[[.96,.38],[.98,.18],[.86,.12]],[[.52,1.22],[.22,.94],[.3,.88],[.48,1.04]],[[.96,1.22],[1.16,1.1]]],[R,[[.46,1.64],[.56,1.96],[.72,2.1],[.88,1.96],[.98,1.64],[.46,1.64]],[[.72,1.72],[.72,2.0]],[[.63,1.88],[.81,1.88]],[[.72,1.3],[.72,.7]],[[.58,1.12],[.86,1.12]]],[Y,[[1.18,.2],[1.18,1.6]],O(1.27,1.62,.09,.12,P,-P*.6)]],      // Mikuláš
    [[W,[[.22,.2],[.26,1.3],[.66,1.34],[.72,.2],[.22,.2]],[[.72,.84],[1.02,1.06],[1.36,.82],[1.4,.2],[.72,.2]],[[.72,.84],[1.36,.82]]],[R,[[.16,1.3],[.44,1.72],[.76,1.36],[.16,1.3]]],[Y,[[.44,1.72],[.46,2.1]],[[.34,1.96],[.58,1.98]],[[.36,.86],[.38,1.12],[.56,1.12],[.56,.86],[.36,.86]],[[.46,.86],[.47,1.12]],[[.37,.99],[.56,.99]],[[.94,.2],[.94,.56],[1.04,.66],[1.14,.56],[1.14,.2]]]],      // kostol
    [[W,O(.75,1.56,.24,.27),...lash(.66,1.6),...lash(.85,1.6),O(.76,1.5,.1,.09,P,P*2),[[.62,1.32],[.36,.24],[1.14,.24],[.88,1.32]],[[.5,.24],[.48,.1]],[[1.0,.24],[1.02,.1]]],[C,O(.34,1.0,.22,.28,P*.3,P*1.9),O(1.16,1.0,.22,.28,-P*.9,P*.7)],[Y,[[.52,1.64],[.42,1.3],[.4,.86]],[[.54,1.72],[.34,1.36],[.3,.8]],[[.98,1.64],[1.08,1.3],[1.1,.86]],[[.96,1.72],[1.16,1.36],[1.2,.8]],O(.75,2.0,.2,.06)]],      // anjel
    [[G,[[.72,1.74],[.22,.56],[1.24,.5],[.76,1.74]]],[W,[[.62,.52],[.64,.16],[.84,.14],[.84,.5]],[[.52,1.24],[.72,1.18],[.94,1.26]],[[.36,.86],[.7,.76],[1.08,.86]]],[R,O(.6,1.12,.055),O(.86,1.13,.055),O(.44,.72,.06),O(.72,.66,.06),O(.98,.72,.06)],[Y,O(.74,1.42,.055),O(.58,.92,.055),O(.86,.92,.055),[[.74,1.74],[.68,1.88],[.52,1.9],[.66,1.98],[.64,2.14],[.75,2.04],[.88,2.14],[.84,1.98],[.98,1.9],[.81,1.88],[.74,1.74]]]],      // stromček
    [[C,O(.74,.5,.36,.34),O(.76,1.08,.27,.25),O(.75,1.53,.2,.2)],[W,O(.68,1.58,.025),O(.83,1.58,.025),O(.75,1.49,.1,.06,P,P*2),[[.52,1.16],[.24,1.4],[.14,1.36]],[[.24,1.4],[.2,1.54]],[[1.0,1.14],[1.3,1.3],[1.4,1.24]],[[1.3,1.3],[1.34,1.44]]],[R,[[.54,1.7],[.96,1.7]],[[.62,1.7],[.64,2.0],[.88,2.0],[.88,1.7]],O(.76,1.12,.03),O(.75,.98,.03)]],      // snehuliak
    [[C,O(.62,1.1,.46,.34),[[1.04,1.24],[1.38,1.5],[1.32,1.1],[1.38,.72],[1.04,.96]]],[W,O(.38,1.2,.05),O(.22,1.02,.12,.08,-P*.5,P*.3),[[.5,1.42],[.64,1.72],[.84,1.4]],[[.56,.78],[.68,.54],[.8,.8]]],[Y,O(.62,1.2,.1,.1,P*.5,P*1.5),O(.62,1.0,.1,.1,P*.5,P*1.5),O(.82,1.2,.1,.1,P*.5,P*1.5),O(.82,1.0,.1,.1,P*.5,P*1.5),O(.2,1.6,.04),O(.12,1.8,.055)]] ];      // ryba
}
function xmsRope(parts, rad, frame){      // hranolčeky pozdĺž čiar; farba vrcholov = farba svetla, čierna = kovový rám
  const B={ p:[], c:[] }, col=new THREE.Color(), seg=(a,b,r)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1, ux=dx/l*r*.6, uy=dy/l*r*.6, nx=-dy/l*r, ny=dx/l*r, S=[[nx,ny,0],[0,0,r],[-nx,-ny,0],[0,0,-r]], A=q=>[a[0]-ux+q[0],a[1]-uy+q[1],q[2]], E=q=>[b[0]+ux+q[0],b[1]+uy+q[1],q[2]];
    for(let k=0;k<4;k++){ const s=S[k], t=S[(k+1)&3]; for(const v of [A(s),E(s),E(t),A(s),E(t),A(t)]){ B.p.push(v[0],v[1],v[2]); B.c.push(col.r,col.g,col.b); } } };
  for(const [c,...L] of parts){ col.set(c); for(const P of L) for(let i=1;i<P.length;i++) seg(P[i-1],P[i],rad); }
  if(frame){ col.set(0); for(const [a,b] of [[[.1,0],[.1,2.2]],[[.1,2.2],[1.3,2.2]],[[.1,0],[1.2,0]],[[1.3,2.2],[1.2,0]],[[.1,.75],[1.23,.75]],[[.1,1.45],[1.27,1.45]],[[0,.3],[.1,.3]],[[0,1.9],[.1,1.9]]]) seg(a,b,.014); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(B.c,3)); g.userData.shared=true; return g;
}
function xmsLampInit(lamps){   // daynight.js dnInitLamps, pred stavbou dlaždíc
  const C=SQR.c, L=lamps.filter(l=>Math.hypot(l.x-C.x,l.z-C.z)<XMS_LAMP_R).sort((a,b)=>Math.hypot(a.x-C.x,a.z-C.z)-Math.hypot(b.x-C.x,b.z-C.z)), M=xmsMotifs(), grp=XMS.lamps=new THREE.Group(); grp.name='ozdoby na lampách'; grp.visible=false;
  const rope=new THREE.MeshBasicMaterial({ vertexColors:true }), glow=XMS.glow=new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false });
  rope.onBeforeCompile=sh=>{ sh.uniforms.uXN=XMS.U.uN; sh.uniforms.uXL=XMS.U.uL; sh.fragmentShader='uniform float uXN,uXL;\n'+sh.fragmentShader.replace('#include <color_fragment>','float xf=step(.02,vColor.r+vColor.g+vColor.b); diffuseColor.rgb=mix(mix(vec3(.46,.48,.50),vec3(.58,.60,.63),xf)*uXL,mix(vColor,vec3(1.),.25),xf*min(1.,uXN*1.6));'); };
  rope.customProgramCacheKey=()=>'xmsHadica'; rope.userData.glow=glow.userData.glow=true;
  M.forEach((m,k)=>{ const n=L.filter((l,i)=>i%M.length===k).length; if(!n) return; const a=[]; for(const [g,mt] of [[xmsRope(m,.022,true),rope],[xmsRope(m,.05,false),glow]]){ const I=new THREE.InstancedMesh(g,mt,n); I.frustumCulled=false; a.push(I); grp.add(I); } a[1].renderOrder=7; a[1].userData.soft=true; let j=0; L.forEach((l,i)=>{ if(i%M.length===k){ l.xms={ im:a, i:j++ }; xmsLampParts(l); } }); });
  XMS.lampN=L.length; scene.add(grp);
}
// diely ozdoby pre pád lampy (knock.js); vždy ich najprv postaví, lebo po zrazení mohli ostať ležať
const _xmM=new THREE.Matrix4(), _xmX=new THREE.Vector3(), _xmY=new THREE.Vector3(0,1,0), _xmZ=new THREE.Vector3();
function xmsLampParts(l){
  if(!l.xms) return []; _xmX.set(l.ax,0,l.az); _xmZ.crossVectors(_xmX,_xmY); _xmM.makeBasis(_xmX,_xmY,_xmZ).setPosition(l.x,groundH(l.x,l.z)+4.1,l.z);      // rám visí nad vozovkou smerom k svietidlu, spodok 4,1 m
  return l.xms.im.map(im=>{ im.setMatrixAt(l.xms.i,_xmM); im.instanceMatrix.needsUpdate=true; return { im, i:l.xms.i }; });
}
