'use strict';
// Levice 3D – pamätník a rozhľadňa Šiklóš na vrchu Vápnik (OSM „Rozhľadňa Šiklóš“, 48.182837 N, 18.643163 E), autor Štefan Sojka, 1960.
// Podľa fotiek z pamatnik-vapnik.sk, lialevice.sk a domalenka.sk – stav po obnove 2015: krémová fasáda so škárami, zaoblené západné čelo
// s červenou hviezdou a mramorovou tabuľou, lomený oblúkový otvor, schodisko medzi plnými múrikmi, tri červené zábradlia, držiaky vlajok.
// Pamätník je 2× väčší ako v skutočnosti (želanie používateľa), okolie (lavičky, prístrešky, tabule) je v mierke 1 : 1 podľa OSM a leteckej fotky.
// Po schodoch sa dá pešo vyjsť na plošinu: SURF_PADS s funkciou výšky hf(x,z), múriky a nohy držia kolízie s výškovým rozsahom yB–yT.
const SIKLOS_K=2, SIKLOS_CLEAR=38;                             // zväčšenie; polomer čistiny okolo pamätníka (m)
const SKL={ L:11.2*SIKLOS_K, H:12*SIKLOS_K, D:1.5, T:.45, Y:99.6, x0:0, z0:0, ux:1, uz:0, gy:0 };   // dĺžka, výška, hĺbka zaobleného čela, hrúbka múrika, výška terénu vrcholu
// profil v pomere k L a H (s = od západného čela k päte schodov): horná hrana múrikov, otvor, schody
const SKL_TOP=[[0,1],[.2,1],[.25,.98],[.3,.93],[.57,.53],[1,.13]];
const SKL_HOLE=[[.115,.012],[.29,.43],[.315,.48],[.345,.505],[.375,.5],[.405,.465],[.69,.115],[.715,.075],[.725,.04],[.715,.012]];
const SKL_STAIR=[[.22,.942],[.57,.467],[.935,0]];
function sklLerp(P,t){ if(t<=P[0][0]) return P[0][1]; for(let i=1;i<P.length;i++) if(t<=P[i][0]){ const a=P[i-1], b=P[i]; return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0]); } return P[P.length-1][1]; }
const sklTop=s=>sklLerp(SKL_TOP,s/SKL.L)*SKL.H, sklStair=s=>sklLerp(SKL_STAIR,s/SKL.L)*SKL.H, sklHw=s=>2.1+.5*s/SKL.L;   // polovica šírky: k päte sa mierne rozširuje (odhad z fotky)
function sklPt(s,w){ return { x:SKL.x0+SKL.ux*s-SKL.uz*w, z:SKL.z0+SKL.uz*s+SKL.ux*w }; }

function siklosAxis(){ const c=project(48.182837,18.643163), l=Math.hypot(245,18); SKL.ux=245/l; SKL.uz=-18/l; SKL.x0=c.x-SKL.ux*3.6*SIKLOS_K; SKL.z0=c.z-SKL.uz*3.6*SIKLOS_K; return c; }   // os z ortofota
// vrchol je v skutočnosti rovná lúka; výškový model okolia (25 m) tu klesá o 2 m po dĺžke pamätníka. Volať pred roadTerrainShape()
function siklosLevel(){
  if(typeof RDEM==='undefined' || !RDEM.ok) return; const c=siklosAxis();
  biedLevelGrid(RDEM,RDEM.nx,c.x-26,c.x+52,c.z-38,c.z+38,(x,z)=>SKL.Y);
}
function siklosClearTrees(){
  const c=siklosAxis(); FOREST_CLEAR.push({ x:c.x, z:c.z, r:SIKLOS_CLEAR }); treesClearNear(c.x,c.z,SIKLOS_CLEAR);
}

// laserový sken (LLS) nameral pamätník ako budovu – stála by pod oblúkom ako rad garáží. Volať po bldInit(), pred stavbou dlaždíc
function siklosMark(){
  siklosAxis(); const m=sklPt(SKL.L*.4,0); let n=0;
  for(const b of WORLD.buildings) if(b.pts && !b.custom && Math.hypot(b.cx-m.x,b.cz-m.z)<14){ b.custom='siklos-lls'; b.namSigns=true; b.ghost=true; n++; } return n;
}

function sklStuccoTex(){ const t=new THREE.CanvasTexture(texCanvas(256,256,(g,W,H)=>{ g.fillStyle='#e9dfc6'; g.fillRect(0,0,W,H); const r=artRnd(1960);
    for(let i=0;i<2600;i++){ g.fillStyle=r()<.5? 'rgba(255,250,232,.35)' : 'rgba(170,155,125,.16)'; g.fillRect(r()*W,r()*H,2,2); }
    g.strokeStyle='rgba(96,84,66,.75)'; g.lineWidth=1.6; g.beginPath(); g.moveTo(0,1); g.lineTo(W,1); g.moveTo(1,0); g.lineTo(1,H); g.stroke(); })); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; return t; }
function sklStarTex(){ return new THREE.CanvasTexture(texCanvas(256,256,(g,W)=>{ g.clearRect(0,0,W,W); g.fillStyle='#b3202c'; g.beginPath(); for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, r=(i%2? .382 : 1)*W*.49; g.lineTo(W/2+Math.cos(a)*r,W*.53+Math.sin(a)*r); } g.fill(); })); }
// text tabule prepísaný z fotky (obnovená tabuľa má ten istý kameň)
function sklPlaqueTex(){ const t=new THREE.CanvasTexture(texCanvas(1024,560,(g,W,H)=>{ g.fillStyle='#c79c8e'; g.fillRect(0,0,W,H); const r=artRnd(945);
    for(let i=0;i<420;i++){ g.fillStyle=['rgba(226,198,184,.5)','rgba(150,96,84,.35)','rgba(238,216,203,.45)'][i%3]; g.beginPath(); g.ellipse(r()*W,r()*H,8+r()*34,6+r()*22,r()*3,0,7); g.fill(); }
    g.fillStyle='#4a2c26'; g.textAlign='center'; g.textBaseline='middle'; const tx=(s,y,f,x)=>{ g.font=f; g.fillText(s,x||W/2,y,W*.93); };
    tx('NA VEČNÚ PAMIATKU SLÁVNEJ SOVIETSKEJ ARMÁDE,',88,'600 40px serif'); tx('OSLOBODITEĽKE ČESKOSLOVENSKEJ REPUBLIKY.',142,'600 40px serif');
    tx('V týchto miestach bol v čase od 20. XII. 1944',330,'500 42px sans-serif'); tx('do 30. III. 1945 umiestnený hlavný štáb II.',384,'500 42px sans-serif'); tx('Ukrajinského frontu maršala Malinovského.',438,'500 42px sans-serif'); tx('9. mája 1960.',500,'500 34px sans-serif',W*.83); })); t.anisotropy=8; return t; }

// nočné nasvietenie: svetlo reflektorov počíta shader materiálov pamätníka (skutočné svetlo by zdražilo všetky materiály v scéne). Všetko v osiach
// pamätníka (s, y, w). Stĺpy sú z OSM; nízky reflektor pred hviezdou, farba a sila svetla sú odhad – fotku v noci nemáme.
const SKL_POLES=[[-9,-11],[13,14]], SKL_SPOT=[-6.5,.45,0];
function sklLocal(x,y,z){ const dx=x-SKL.x0, dz=z-SKL.z0; return new THREE.Vector3(dx*SKL.ux+dz*SKL.uz, y-SKL.gy, -dx*SKL.uz+dz*SKL.ux); }
function sklLamps(c){ return [...SKL_POLES.map(([x,z])=>sklLocal(c.x+x,groundH(c.x+x,c.z+z)+7.1,c.z+z)), new THREE.Vector3(...SKL_SPOT)]; }
function sklNightLit(m, lamps){
  m.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,{ uDnNight:DN.uNight, uSkL:{ value:lamps }, uSkO:{ value:new THREE.Vector3(SKL.x0,SKL.gy,SKL.z0) }, uSkA:{ value:new THREE.Vector4(SKL.ux,SKL.uz,SKL.L,SKL.H) } });
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uSkO; uniform vec4 uSkA; varying vec3 vSkP, vSkN;\nvec3 skAx(vec3 v){ return vec3(v.x*uSkA.x+v.z*uSkA.y, v.y, -v.x*uSkA.y+v.z*uSkA.x); }')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSkP=skAx((modelMatrix*vec4(transformed,1.)).xyz-uSkO); vSkN=skAx(mat3(modelMatrix)*normal);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDnNight; uniform vec3 uSkL[3]; uniform vec4 uSkA; varying vec3 vSkP, vSkN;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  if(uDnNight>.01){ vec3 n=normalize(vSkN);
    #ifdef DOUBLE_SIDED
      if(!gl_FrontFacing) n=-n;
    #endif
    float I=0.;
    for(int i=0;i<3;i++){ vec3 d=uSkL[i]-vSkP; float l=length(d), k=i==2? .55*smoothstep(3.2,1.2,abs(vSkP.z))*smoothstep(3.5,1.,vSkP.x) : 1.; I+=k*max(0.,dot(n,d/l)*.88+.12)*1.5/(1.+l*l/230.); }
    // schodisko a plošina sú za múrikmi: reflektory zdola tam nedosvietia, ostane len odraz
    float t=vSkP.x/uSkA.z, st=(t<.22? .942 : t<.57? mix(.942,.467,(t-.22)/.35) : mix(.467,0.,min(1.,(t-.57)/.365)))*uSkA.w, hw=1.88+.5*t, e=max(0.,1.5-vSkP.x)/1.28;
    if(vSkP.y>st-.15 && e*e+vSkP.z*vSkP.z/(hw*hw)<1.) I=I*.18+.07;
    totalEmissiveRadiance+=uDnNight*diffuseColor.rgb*vec3(1.,.86,.62)*I*.85; }`); };
  return m;
}
// žiara šošoviek, lúče a svetlo na tráve: jedna aditívna sieť na typ, cez deň sa v shaderi zahodí, v hmle slabne
function sklGlowMat(vs, fs, o){
  return new THREE.ShaderMaterial(Object.assign({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:true, userData:{ glow:true },
    uniforms:{ uDnNight:DN.uNight, fogColor:{ value:new THREE.Color() }, fogNear:{ value:1 }, fogFar:{ value:1000 } },
    vertexShader:`uniform float uDnNight; varying vec2 vU; varying float vD; varying vec3 vN, vV;
      void main(){ vU=uv; vec4 mv; ${vs} vD=-mv.z; gl_Position=uDnNight<.01? vec4(2.,2.,2.,1.) : projectionMatrix*mv; }`,
    fragmentShader:`uniform float uDnNight, fogNear, fogFar; varying vec2 vU; varying float vD; varying vec3 vN, vV;
      void main(){ float a; ${fs} gl_FragColor=vec4(vec3(1.,.87,.64)*a*uDnNight*(1.-smoothstep(fogNear,fogFar,vD)),1.); }` },o||{}));
}
function sklNightGlow(c, lamps){
  const add=(g,m,x,y,z)=>{ const o=new THREE.Mesh(g,m); o.position.set(x,y,z); o.renderOrder=5; o.userData.noBatch=true; scene.add(o); return o; };
  const halo=sklGlowMat('mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy; mv.z+=.4;','float r=length(vU-.5)*2.; a=pow(max(0.,1.-r),2.6)*.9;');
  const beam=sklGlowMat('mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz);','a=.13*pow(abs(dot(normalize(vN),normalize(vV))),1.6)*pow(vU.y,1.8);',{ side:THREE.DoubleSide });
  const pool=sklGlowMat('mv=modelViewMatrix*vec4(position,1.);','float r=length(vU-.5)*2.; a=.075*pow(max(0.,1.-r*r),1.5);',{ polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4 });
  const hg=new THREE.PlaneGeometry(2.6,2.6), bg=dnBeamGeo(3.2,13), aim=[sklPt(SKL.L*.22,0),sklPt(SKL.L*.3,0)];
  SKL_POLES.forEach(([x,z],i)=>{ const X=c.x+x, Z=c.z+z, y=groundH(X,Z)+7.12, a=aim[i], l=Math.hypot(a.x-X,a.z-Z), hx=(a.x-X)/l, hz=(a.z-Z)/l;
    for(const k of [-.32,.32]) add(hg,halo,X+hx*.3-hz*k,y,Z+hz*.3+hx*k);
    add(bg,beam,X+hx*.3,y,Z+hz*.3).lookAt(a.x,SKL.gy+SKL.H*.5,a.z);
    // škvrna na tráve kopíruje terén
    const g=new THREE.PlaneGeometry(26,26,16,16), p=g.attributes.position, mx=X+hx*5, mz=Z+hz*5, gy=groundH(mx,mz); g.rotateX(-Math.PI/2); for(let j=0;j<p.count;j++) p.setY(j,groundH(mx+p.getX(j),mz+p.getZ(j))-gy+.06); g.computeBoundingSphere();
    add(g,pool,mx,gy,mz); });
  const q=sklPt(SKL_SPOT[0]+.25,0); add(new THREE.PlaneGeometry(1.3,1.3),halo,q.x,groundH(q.x,q.z)+SKL_SPOT[1],q.z);
}

function buildSiklos(){
  const c=siklosAxis(), { L, H, D, T }=SKL; let gy=1e9; for(let s=0;s<=L;s+=2){ const p=sklPt(s,0); gy=Math.min(gy,groundH(p.x,p.z)); } SKL.gy=gy;
  const wallM=new THREE.MeshLambertMaterial({ map:sklStuccoTex() }), stepM=new THREE.MeshLambertMaterial({ color:0xc2bdb2 }), riseM=new THREE.MeshLambertMaterial({ color:0x77726a }), baseM=new THREE.MeshLambertMaterial({ color:0x9b9a96 }), red=vmMat('sklRed',0xb3262a), lamps=sklLamps(c), lit=m=>sklNightLit(m,lamps);
  for(const m of [wallM,stepM,riseM,baseM,red]) lit(m);
  const G=new THREE.Group(); G.position.set(SKL.x0,gy,SKL.z0); G.rotation.y=Math.atan2(-SKL.uz,SKL.ux); G.userData.sat=true; scene.add(G);   // lokálne x = s, z = w; vidno aj v satelitnom pohľade
  const B=chBuf(), S=chBuf(), V=chBuf(), U=3.6;                                                             // U = rozostup škár
  const uvP=p=>[p[0]/U,p[1]/U];
  // trojuholník s normálou otočenou podľa n (materiály sú jednostranné)
  const tri=(b,p,q,r,n,uv)=>{ const m=chNormal(p,q,r); if(m[0]*n[0]+m[1]*n[1]+m[2]*n[2]<0) chTri(b,p,r,q,n,uv[0],uv[2],uv[1]); else chTri(b,p,q,r,n,uv[0],uv[1],uv[2]); };
  const quad=(b,p,q,r,s,n,uv)=>{ uv=uv||[[0,0],[1,0],[1,1],[0,1]]; tri(b,p,q,r,n,[uv[0],uv[1],uv[2]]); tri(b,p,r,s,n,[uv[0],uv[2],uv[3]]); };
  // 1) bočné steny s otvorom
  const out=[[D,-1.5],[.93*L,-1.5],[.93*L,0],[L,.13*H]]; for(let i=SKL_TOP.length-2;i>0;i--) out.push([SKL_TOP[i][0]*L,SKL_TOP[i][1]*H]); out.push([D,H]);
  const hole=SKL_HOLE.map(p=>[p[0]*L,p[1]*H]), v2=P=>P.map(p=>new THREE.Vector2(p[0],p[1])), co=v2(out), ho=v2(hole);
  if(THREE.ShapeUtils.isClockWise(co)) co.reverse(); if(!THREE.ShapeUtils.isClockWise(ho)) ho.reverse();
  const all=co.concat(ho), F=THREE.ShapeUtils.triangulateShape(co,[ho]);
  for(const sd of [-1,1]) for(const f of F){ const P=f.map(i=>[all[i].x,all[i].y,sd*sklHw(all[i].x)]); tri(B,P[0],P[1],P[2],[0,0,sd],P.map(uvP)); }
  // 2) vnútro otvoru po celej šírke (normála do otvoru)
  { const cx=.4*L, cy=.2*H; for(let i=0;i<hole.length;i++){ const a=hole[i], b=hole[(i+1)%hole.length], l=Math.hypot(b[0]-a[0],b[1]-a[1])||1; let n=[(b[1]-a[1])/l,-(b[0]-a[0])/l,0]; if(n[0]*(cx-a[0])+n[1]*(cy-a[1])<0) n=[-n[0],-n[1],0];
      const wa=sklHw(a[0]), wb=sklHw(b[0]); quad(i===hole.length-1? S : B,[a[0],a[1],-wa],[b[0],b[1],-wb],[b[0],b[1],wb],[a[0],a[1],wa],n,[[.02,a[1]/U],[.02,b[1]/U],[.98,b[1]/U],[.98,a[1]/U]]); } }
  // 3) zaoblené západné čelo: vonkajšia a vnútorná plocha, horná hrana v strede mierne preliačená
  const N=18, hw0=sklHw(D), ell=(th,d,w)=>[D-d*Math.cos(th),w*Math.sin(th)], topF=th=>H-.7*Math.cos(th)**2, plat=SKL_STAIR[0][1]*H, hi=hw0-T, di=D-T+.2;
  for(let i=0;i<N;i++){ const t0=-Math.PI/2+Math.PI*i/N, t1=-Math.PI/2+Math.PI*(i+1)/N, a=ell(t0,D,hw0), b=ell(t1,D,hw0), p=ell(t0,di,hi), q=ell(t1,di,hi), tm=(t0+t1)/2, n=[-Math.cos(tm)/D,0,Math.sin(tm)/hw0], l=Math.hypot(n[0],n[2]); n[0]/=l; n[2]/=l;
    const u0=.5+(t0/Math.PI)*1.5, u1=.5+(t1/Math.PI)*1.5;
    quad(B,[a[0],-1.5,a[1]],[b[0],-1.5,b[1]],[b[0],topF(t1),b[1]],[a[0],topF(t0),a[1]],n,[[u0,-1.5/U],[u1,-1.5/U],[u1,topF(t1)/U],[u0,topF(t0)/U]]);
    quad(B,[p[0],plat,p[1]],[q[0],plat,q[1]],[q[0],topF(t1),q[1]],[p[0],topF(t0),p[1]],[-n[0],0,-n[2]],[[.1,.1],[.2,.1],[.2,.3],[.1,.3]]);
    quad(B,[a[0],topF(t0),a[1]],[b[0],topF(t1),b[1]],[q[0],topF(t1),q[1]],[p[0],topF(t0),p[1]],[0,1,0],[[.1,.1],[.2,.1],[.2,.2],[.1,.2]]);
    tri(S,[D,plat,0],[p[0],plat,p[1]],[q[0],plat,q[1]],[0,1,0],[[0,0],[1,0],[1,1]]); }
  // 4) múriky po oboch stranách schodiska: horná hrana, vnútorná stena, šikmé čelo pri päte
  const bott=s=>Math.max(sklStair(s),s>.93*L? (s/L-.93)/.07*.13*H : 0)-.05, cut=[D,.2*L,.22*L,.25*L,.3*L,.4*L,.57*L,.7*L,.82*L,.93*L,L];
  for(const sd of [-1,1]){ for(let i=1;i<cut.length;i++){ const s0=cut[i-1], s1=cut[i], a=sklHw(s0), b=sklHw(s1), t0=sklTop(s0), t1=sklTop(s1), sl=Math.hypot(s1-s0,t1-t0);
      quad(B,[s0,t0,sd*a],[s1,t1,sd*b],[s1,t1,sd*(b-T)],[s0,t0,sd*(a-T)],[(t0-t1)/sl,(s1-s0)/sl,0],[[.1,.1],[.2,.1],[.2,.2],[.1,.2]]);
      quad(B,[s0,bott(s0),sd*(a-T)],[s1,bott(s1),sd*(b-T)],[s1,t1,sd*(b-T)],[s0,t0,sd*(a-T)],[0,0,-sd],[[s0/U,bott(s0)/U],[s1/U,bott(s1)/U],[s1/U,t1/U],[s0/U,t0/U]]); }
    const a=sklHw(.93*L), b=sklHw(L); quad(B,[.93*L,0,sd*a],[L,.13*H,sd*b],[L,.13*H,sd*(b-T)],[.93*L,0,sd*(a-T)],[.88,-.47,0],[[.1,.1],[.1,.9],[.2,.9],[.2,.1]]); }
  // 5) plošina a schody (stupeň ~0,3 m)
  { const a=.22*L, w0=hi, w1=sklHw(a)-T; quad(S,[D,plat,-w0],[a,plat,-w1],[a,plat,w1],[D,plat,w0],[0,1,0]);
    const n=Math.round(plat/.3), sAt=y=>{ for(let i=1;i<SKL_STAIR.length;i++){ const p=SKL_STAIR[i-1], q=SKL_STAIR[i]; if(y>=q[1]*H-1e-6) return (q[0]+(p[0]-q[0])*(y-q[1]*H)/((p[1]-q[1])*H))*L; } return .935*L; };
    for(let i=0;i<n;i++){ const y0=plat*i/n, y1=plat*(i+1)/n, s0=sAt(y0), s1=sAt(y1), w=sklHw(s0)-T+.01;
      quad(V,[s0,y0,-w],[s0,y0,w],[s0,y1,w],[s0,y1,-w],[1,0,0]); quad(S,[s0,y1,-w],[s0,y1,w],[s1,y1,w],[s1,y1,-w],[0,1,0]); } }
  const put=(b,m)=>{ const o=chMesh(b,m); G.add(o); return o; };                                 // chMesh pridá do scény, add ho presunie do skupiny
  put(B,wallM); put(S,stepM); put(V,riseM);
  // 6) hviezda a tabuľa na zaoblenom čele
  const curved=(tex,h0,h1,th,off,key)=>{ const b=chBuf(); for(let i=0;i<12;i++){ const t0=-th+2*th*i/12, t1=-th+2*th*(i+1)/12, a=ell(t0,D+off,hw0+off), q=ell(t1,D+off,hw0+off), n=[-Math.cos(t0),0,Math.sin(t0)*.7]; quad(b,[a[0],h0,a[1]],[q[0],h0,q[1]],[q[0],h1,q[1]],[a[0],h1,a[1]],n,[[(a[1]/hw0/Math.sin(th)+1)/2,0],[(q[1]/hw0/Math.sin(th)+1)/2,0],[(q[1]/hw0/Math.sin(th)+1)/2,1],[(a[1]/hw0/Math.sin(th)+1)/2,1]]); }
    put(b,lit(new THREE.MeshLambertMaterial(Object.assign({ map:tex },key? { alphaTest:.5 } : {})))); };
  curved(sklStarTex(),H*.79,H*.79+3.3,.9,.03,true);
  curved(sklPlaqueTex(),1.7,3.5,.95,.05,false);
  // 7) zábradlia: na oboch múrikoch a v strede schodiska, na koncoch zahnuté
  const R=farmParts(), rail=(P,r)=>{ for(let i=1;i<P.length;i++) R.rod(red,r,P[i-1],P[i],6); };
  for(const sd of [-1,1]){ const w=s=>sd*(sklHw(s)-T*.5), P=[.21,.25,.3,.4,.57,.8,.97].map(k=>[k*L,sklTop(k*L)+.32,w(k*L)]); rail([[.2*L,sklTop(.2*L)-1,sd*(sklHw(.2*L)-T-.12)],[.2*L,sklTop(.2*L)+.3,sd*(sklHw(.2*L)-T-.1)],...P],.055);
    for(let k=.24;k<.97;k+=.05) R.rod(red,.04,[k*L,sklTop(k*L)-.05,w(k*L)],[k*L,sklTop(k*L)+.32,w(k*L)],5); }
  { const P=[.235,.57,.885].map(k=>[k*L,sklStair(k*L)+1,0]); rail([[.235*L,sklStair(.235*L),0],...P,[.885*L,sklStair(.885*L),0]],.05); for(let k=.27;k<.87;k+=.05) R.rod(red,.035,[k*L,sklStair(k*L)-.05,0],[k*L,sklStair(k*L)+1,0],5); }
  // držiaky vlajok: červená rúra v tvare S zvonka na oboch stenách
  for(const sd of [-1,1]){ const s=.1*L, w=sd*sklHw(s), a=w+sd*.5; rail([[s,H-3.2,w],[s,H-3.4,a],[s-.35,H-3.2,a],[s-.35,H-1.6,a],[s,H-1.4,w+sd*.12],[s,H+2.4,w+sd*.12]],.07); }
  { const s=.1*L, w=-(sklHw(s)+.12); R.rod(vmMat('sklPole',0xc9ccce),.035,[s,H+2.2,w],[s,H+5.2,w],6);   // vlajka SR (na niektorých fotkách sú vlajky dve, na leteckej žiadna – druhý držiak ostáva prázdny)
    const f=new THREE.PlaneGeometry(2.6,1.7,10,1), p=f.attributes.position; for(let i=0;i<p.count;i++) p.setZ(i,Math.sin((p.getX(i)+1.3)*2.4)*.16*(p.getX(i)+1.3)/2.6); f.computeVertexNormals();
    const m=new THREE.Mesh(f,lit(new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(namFlagCanvas('sk')), side:THREE.DoubleSide }))); m.position.set(s+1.33,H+4.3,w); m.castShadow=true; G.add(m); }
  // sokel zo sivého betónu a štrk pod oblúkom, vence pod tabuľou
  R.box(baseM,L*.96,1.2,sklHw(L/2)*2+2.6,L*.47,-.52,0); R.box(baseM,3.4,1.2,3.6,-.6,-.53,0);
  for(const [w,y,q] of [[-1.1,.55,.4],[-.2,.62,.1],[.75,.5,-.3]]){ R.geo(new THREE.TorusGeometry(.42,.14,6,14),vmMat('sklWr',0x2f5a34),-.42,y,w,0,-Math.PI/2+q,0); R.geo(new THREE.SphereGeometry(.12,6,5),red,-.55,y+.36,w); }
  { const g=R.build(); g.traverse(m=>{ if(m.isMesh){ m.castShadow=true; m.receiveShadow=true; } }); G.add(g); }
  sklCollision(); sklSurround(c); sklNightGlow(c,lamps);
}

// kolízie: nohy, múriky po úsekoch (len vo svojej výške) a zákaz jazdy na schody; povrch schodov pre chôdzu
function sklCollision(){
  const { L, H, D, T, gy }=SKL, soffit=s=>{ const t=s/L; return t>.115 && t<.725? sklLerp(SKL_HOLE.slice(0,9),t)*H : 0; };
  const add=(pts,o)=>{ if(polyArea(pts)<0) pts.reverse(); const cx=pts.reduce((a,p)=>a+p.x,0)/pts.length, cz=pts.reduce((a,p)=>a+p.z,0)/pts.length, b=Object.assign({ pts, cx, cz, area:Math.abs(polyArea(pts)), levels:0, type:'barrier', noRender:true, id:'siklos', rad:Math.max(...pts.map(p=>Math.hypot(p.x-cx,p.z-cz)))+1 },o); WORLD.buildings.push(b); WORLD.bldGrid.add(cx,cz,b); };
  const plat=SKL_STAIR[0][1]*H, front=[]; for(let i=0;i<=8;i++){ const t=-Math.PI/2+Math.PI*i/8; front.push(sklPt(D-D*Math.cos(t),sklHw(D)*Math.sin(t))); }
  add([...front,sklPt(.145*L,sklHw(.145*L)),sklPt(.145*L,-sklHw(.145*L))],{ yT:gy+plat-.5 });                       // západná noha
  add([sklPt(.7*L,-sklHw(.7*L)),sklPt(.76*L,-sklHw(.76*L)),sklPt(.76*L,sklHw(.76*L)),sklPt(.7*L,sklHw(.7*L))],{ yT:gy+sklStair(.76*L)-.5 });   // noha pod schodmi
  for(let i=0;i<8;i++){ const a=-Math.PI/2+Math.PI*i/8, b=a+Math.PI/8, q=(t,k)=>sklPt(D-(D-k)*Math.cos(t),(sklHw(D)-k)*Math.sin(t)); add([q(a,0),q(b,0),q(b,T),q(a,T)],{ yT:gy+H+1, yB:gy+plat-.5 }); }   // čelo plošiny
  const n=14; for(const sd of [-1,1]) for(let i=0;i<n;i++){ const s0=D+(L-D)*i/n, s1=D+(L-D)*(i+1)/n; add([sklPt(s0,sd*sklHw(s0)),sklPt(s1,sd*sklHw(s1)),sklPt(s1,sd*(sklHw(s1)-T)),sklPt(s0,sd*(sklHw(s0)-T))],{ yT:gy+sklTop(s0)+.8, yB:gy+Math.min(soffit(s0),soffit(s1)) }); }
  add([sklPt(.86*L,-2.2),sklPt(.93*L,-2.2),sklPt(.93*L,2.2),sklPt(.86*L,2.2)],{ yT:gy+4, carOnly:true });         // auto na schody nesmie
  const pts=[sklPt(.3,-sklHw(0)+T*.6),sklPt(.945*L,-sklHw(L)+T*.6),sklPt(.945*L,sklHw(L)-T*.6),sklPt(.3,sklHw(0)-T*.6)], X=pts.map(p=>p.x), Z=pts.map(p=>p.z), m=sklPt(L/2,0);
  const stp=plat/Math.round(plat/.3);
  SURF_PADS.push({ ft:(x,z)=>gy+Math.min(plat,Math.ceil(sklStair((x-SKL.x0)*SKL.ux+(z-SKL.z0)*SKL.uz)/stp-.02)*stp), pts, y:gy, cx:m.x, cz:m.z, x0:Math.min(...X), x1:Math.max(...X), z0:Math.min(...Z), z1:Math.max(...Z), hf:(x,z)=>gy+sklStair((x-SKL.x0)*SKL.ux+(z-SKL.z0)*SKL.uz) });
}

// okolie: polohy z OSM (posun od bodu rozhľadne v m), predmety pri päte schodov o 6 m ďalej, lebo pamätník je zväčšený; tvary z leteckej fotky, rozmery odhad
function sklSurround(c){
  const wood=vmMat('sklWo',0x6b4a33), woodL=vmMat('sklWl',0xb9a888), roof=vmMat('sklRo',0x5d3f33), conc=vmMat('sklCo',0xb4b1a8), steel=vmMat('sklSt',0x9aa0a4), dark=vmMat('sklDk',0x2c2f31), green=vmMat('sklGr',0x2f8a56), stone=vmMat('sklSn',0x9d958a), lens=vmMat('sklLe',0xf4f1df), yel=vmMat('sklYe',0xf0c82a);
  lens.onBeforeCompile=sh=>{ sh.uniforms.uDnNight=DN.uNight; sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uDnNight;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uDnNight*vec3(1.,.93,.76);'); };   // šošovky v noci svietia
  const at=(x,z,ry,fn,bar)=>{ const P=farmParts(), X=c.x+x, Z=c.z+z, g=groundH(X,Z); fn(P); vmPut(P,X,g,Z,ry); if(bar) artBarrier(X,Z,bar[0],bar[1],-ry,'siklos-okolie',g+(bar[2]||2)); };
  // reflektory na stožiaroch (severozápadne a južne od pamätníka), svetlá otočené k nemu
  for(const [x,z] of SKL_POLES) at(x,z,Math.atan2(-x+3,-z),P=>{ P.box(conc,1,1,1,0,.25,0); P.cyl(steel,.07,.1,6.6,8,0,3.8,0); P.box(steel,1,.08,.08,0,7,0); for(const a of [-.32,.32]){ P.box(dark,.5,.38,.22,a,7.15,.12,.25,0,0); P.box(lens,.42,.3,.03,a,7.12,.245,.25,0,0); } },[1,1,1.2]);
  { const q=sklPt(SKL_SPOT[0],0); at(q.x-c.x,q.z-c.z,Math.atan2(SKL.ux,SKL.uz),P=>{ P.box(conc,.7,.24,.5,0,.06,0); P.box(dark,.5,.34,.2,0,.4,0,-.5,0,0); P.box(lens,.42,.26,.03,0,.45,.1,-.5,0,0); }); }   // nízky reflektor na hviezdu a tabuľu (odhad)
  // ohnisko so štyrmi lavicami
  at(27,1,.1,P=>{ for(let i=0;i<12;i++){ const a=i*Math.PI/6; P.box(stone,.42,.3,.3,Math.sin(a)*.95,.1,Math.cos(a)*.95,0,a,0); } P.cyl(dark,.85,.85,.08,12,0,.04,0); for(let i=0;i<4;i++){ const a=i*Math.PI/2, s=Math.sin(a), k=Math.cos(a); P.box(woodL,1.9,.1,.42,s*2.5,.46,k*2.5,0,a,0); for(const e of [-.7,.7]) P.box(wood,.14,.44,.36,s*2.5+k*e,.2,k*2.5-s*e,0,a,0); } });
  // stôl s lavicami
  at(34,-5.6,1.5,P=>{ P.box(wood,2.1,.08,.8,0,.76,0); for(const s of [-1,1]){ P.box(wood,2.1,.07,.3,0,.45,s*.75); P.box(wood,.12,.74,.12,s*.75,.37,0); P.box(wood,.1,.1,1.6,s*.75,.4,0); } },[2.1,1.6,1]);
  // informačné tabule so strieškou (nadpis z fotky, ostatný text len naznačený)
  const board=(x,z,ry,ti)=>at(x,z,ry,P=>{ for(const s of [-.8,.8]) P.box(wood,.14,2.5,.14,s,1.2,0); P.box(wood,1.6,1.15,.06,0,1.5,0); for(const s of [-1,1]) P.box(roof,2.1,.06,.62,0,2.62,s*.25,s*.55,0,0);
      P.geo(new THREE.PlaneGeometry(1.4,.98),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(texCanvas(256,180,(g,W,H)=>{ g.fillStyle='#8fc07a'; g.fillRect(0,0,W,H); g.fillStyle='#2f5a34'; g.fillRect(0,0,W,26); g.fillStyle='#fff'; g.font='bold 17px sans-serif'; g.textAlign='center'; g.fillText(ti,W/2,19,W*.9); const r=artRnd(x*7|0); g.fillStyle='rgba(40,50,40,.55)'; for(let i=0;i<14;i++) for(const q of [0,1]) g.fillRect(14+q*120,38+i*5.5,60+r()*44,2); for(let i=0;i<4;i++){ g.fillStyle=['#6d8f57','#a98e62','#7fa3b8','#5f7a4a'][i]; g.fillRect(14+i*60,122,50,44); } })) }),0,1.5,.045); },[1.8,.3,2.4]);
  board(36.5,-8.1,-1.3,'Pamätník na Vápniku'); board(38,2.5,-1.55,'Vápnik');
  // prístrešky: pultová / sedlová strieška na stĺpikoch s lavicou (obrysy OSM)
  const shelter=(x,z,ry,w,d)=>at(x,z,ry,P=>{ P.box(conc,w+.4,.3,d+.4,0,-.05,0); for(const a of [-1,1]) for(const b of [-1,1]) P.box(wood,.16,2.3,.16,a*(w/2-.15),1.2,b*(d/2-.15)); for(const s of [-1,1]) P.box(roof,w+.8,.08,d/2+.55,0,2.66,s*d/4,s*.32,0,0); P.box(wood,w-1,.08,.8,0,.78,0); for(const s of [-1,1]){ P.box(wood,w-1,.07,.32,0,.46,s*.78); P.box(wood,.12,.76,.12,s*(w/2-1),.38,0); } },[w,d,2.8]);
  shelter(34,12,-1.1,4.2,3.6); shelter(1.2,13.5,.5,4.4,3.8);
  // kameň s tabuľkou Svet Slovanov (nápis z OSM), smetné koše, smerovník
  at(20,6.5,-1.57,P=>{ P.geo(new THREE.DodecahedronGeometry(.75,0),stone,0,.35,0); P.geo(new THREE.PlaneGeometry(.7,.45),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(texCanvas(256,164,(g,W,H)=>{ g.fillStyle='#22262a'; g.fillRect(0,0,W,H); g.fillStyle='#e6dcc0'; g.textAlign='center'; g.font='bold 26px serif'; g.fillText('SVET SLOVANOV',W/2,44); g.font='17px serif'; ['Cesta priateľstva 2018','Spoločné korene –','spoločná budúcnosť.'].forEach((s,i)=>g.fillText(s,W/2,78+i*26)); })) }),0,.5,.72,-.2,0,0); },[1.3,1.3,1]);
  for(const d of [0,1.1]) at(40,-12+d,0,P=>{ P.box(green,.75,1.05,.7,0,.55,0); P.box(green,.8,.1,.75,0,1.12,0); });
  at(44,-23.5,0,P=>{ P.cyl(steel,.04,.04,2.8,6,0,1.4,0); for(const [y,a] of [[2.55,.5],[2.3,-1.1],[2.05,2.3]]) P.box(yel,.75,.17,.03,Math.cos(a)*.35,y,-Math.sin(a)*.35,0,a,0); });
}
