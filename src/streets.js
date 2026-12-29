// ================================================================
//  Ulice: povrchy ciest a chodníkov (asfalt so záplatami a prasklinami, dlažba, štrk, poľná cesta s koľajami), vyvýšené obrubníky,
//  zaoblené nárožia križovatiek a pešie chodníky z OSM (data/footways.js, tools/footways.py).
//  Vzor povrchu počíta shader z polohy vo svete a z jednej šumovej textúry – cesty ostávajú 3 siete na dlaždicu.
//  Odhad: šírky chodníkov, výška obrubníka, povrch chodníka tam, kde ho OSM neuvádza, a polomery nároží.
// ================================================================
'use strict';
// druhy povrchu (atribút aSf.w)
const SF_PLAIN=0, SF_ASPH=1, SF_PAVE=2, SF_GRAVEL=3, SF_DIRT=4, SF_MARK=5, SF_WALK=6, SF_CONC=7, SF_RURAL=8, SF_KERB=9, SF_STEP=10;
const ST_KERB=.11, ST_STONE=.15, ST_PAVE=1.3;   // výška obrubníka, šírka kameňa, šírka chodníka pri ceste bez zmapovaného chodníka
const STREETS={ mat:new Map(), tex:null, foot:null, footGrid:null, nodes:null, fil:null };

/* ---------- šumová textúra: R zrno, G škvrny, B praskliny, A dlaždice ---------- */
function stTexture(){
  if(STREETS.tex) return STREETS.tex;
  const N=512, d=new Uint8Array(N*N*4), rnd=seededRnd(4711);
  const lat=(n)=>{ const a=new Float32Array(n*n); for(let i=0;i<a.length;i++) a[i]=rnd(); return a; };
  const smp=(L,n,u,v)=>{ const x=u*n, y=v*n, i=Math.floor(x), j=Math.floor(y); let fx=x-i, fy=y-j; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy);
    const i0=i%n, i1=(i+1)%n, j0=(j%n)*n, j1=((j+1)%n)*n; return (L[j0+i0]*(1-fx)+L[j0+i1]*fx)*(1-fy)+(L[j1+i0]*(1-fx)+L[j1+i1]*fx)*fy; };
  const O=[[4,.42],[9,.27],[21,.18],[47,.13]].map(([n,w])=>[lat(n),n,w]);
  // praskliny = hrany medzi bunkami Voronoi
  const M=7, P=[]; for(let j=0;j<M;j++) for(let i=0;i<M;i++) P.push([(i+rnd())/M,(j+rnd())/M]);
  const wob=lat(24), wob2=lat(24), tone=new Float32Array(8*16); for(let i=0;i<tone.length;i++) tone[i]=rnd();
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const k=(y*N+x)*4, u=x/N, v=y/N;
    const g=rnd(); d[k]=Math.max(0,Math.min(255,128+(g-.5)*120+(g>.965? 70 : g<.04? -60 : 0)));
    let b=0; for(const [L,n,w] of O) b+=smp(L,n,u,v)*w; d[k+1]=Math.max(0,Math.min(255,(b-.5)*2.1*127+128));
    const uu=u+(smp(wob,24,u,v)-.5)*.06, vv=v+(smp(wob2,24,u,v)-.5)*.06, ci=Math.floor(uu*M), cj=Math.floor(vv*M); let d1=9, d2=9;
    for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++){ const a=ci+i, c=cj+j, q=P[((c%M+M)%M)*M+(a%M+M)%M], dx=q[0]+Math.floor(a/M)-uu, dy=q[1]+Math.floor(c/M)-vv, e=Math.sqrt(dx*dx+dy*dy); if(e<d1){ d2=d1; d1=e; } else if(e<d2) d2=e; }
    d[k+2]=255*Math.max(0,1-(d2-d1)*N/1.7);
    // dlažba 20 × 10 cm na väzbu (textúra = 1,6 m)
    const row=Math.floor(y/32), xx=(x+(row%2)*32)%N, col=Math.floor(xx/64), ex=Math.min(xx%64,63-xx%64), ey=Math.min(y%32,31-y%32);
    d[k+3]=Math.min(ex,ey)<1.5? 40 : 128+(tone[row*8+col]-.5)*70+(rnd()-.5)*26; }
  const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true; t.anisotropy=Math.min(IS_TOUCH? 2 : 8,renderer.capabilities.getMaxAnisotropy()); t.needsUpdate=true;
  return STREETS.tex=t;
}
// filmový obraz: asfalt s kamienkami, zaliatymi škárami a olejovou stopou, drsnosť zrna láme slnko (odlesk oproti slnku)
const ST_FILM_BODY=`
    if(uFilm>.5 && (k==1.0 || k==8.0 || k==6.0 || k==2.0)){
      float dd=length(vViewPosition), nr=smoothstep(38.0,6.0,dd);
      vec2 q1=vStP/.92; float a0=texture2D(uSt,q1).r, ax=texture2D(uSt,q1+vec2(1.6/512.0,0.)).r, az=texture2D(uSt,q1+vec2(0.,1.6/512.0)).r;
      stSl=vec2(a0-ax,a0-az)*(k==2.0? .5 : 1.1)*(.35+.65*nr); stSp=k==2.0? .55 : k==6.0? .5 : 1.;
      if(k!=2.0){ c*=1.0+(a0-.5)*.55*nr; c+=vec3(.10,.095,.085)*smoothstep(.70,.86,a0)*nr; }           // svetlé kamienky
      if(k!=6.0 && k!=2.0){
        float lane=abs(la-vSf.z*.5);
        c*=1.0-.13*smoothstep(.45,.0,abs(lane-.78))*(.5+b2);                                              // stopy kolies tmavšie a hladšie
        stSp*=1.0+.35*smoothstep(.55,.0,abs(lane-.78))*(.4+b2);
        c*=1.0-.08*smoothstep(.30,.0,lane+(gr-.5)*.2)*smoothstep(.35,.7,b2);                              // olej uprostred pruhu
        float jy=fract(vSf.y/27.0+floor(vSf.z*7.0)*.37), js=abs(jy-.5)*27.0+(b2-.5)*.25;                 // priečna škára
        float tar=smoothstep(.075,.045,js)*smoothstep(45.0,18.0,dd);
        c=mix(c,vec3(.17,.17,.18),tar*.62); stSp*=1.0+1.1*tar; stSl*=1.0-.8*tar; } }`;
function stFilmPatch(sh){
  sh.uniforms.uFilm=FILM.uOn;
  sh.fragmentShader=sh.fragmentShader.replace('#include <specularmap_fragment>','float specularStrength=stSp;')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal-(viewMatrix*vec4(stSl.x,0.,stSl.y,0.)).xyz);')
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  { float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),5.); totalEmissiveRadiance+=fogColor*fr*.16*min(stSp,1.5); }`);   // obloha pod plochým uhlom
}
function stPatch(sh){
  sh.uniforms.uSt={ value:stTexture() };
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aSf; varying vec4 vSf; varying vec2 vStP;')
    .replace('#include <project_vertex>','#include <project_vertex>\nvSf=aSf; vStP=position.xz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uSt; varying vec4 vSf; varying vec2 vStP;'+'\nfloat stSp; vec2 stSl; uniform float uFilm;')
    .replace('#include <color_fragment>',`#include <color_fragment>
  { float k=floor(vSf.w+.5), la=abs(vSf.x), e=vSf.z-la;
    float gr=texture2D(uSt,vStP/2.3).r; stSp=0.; stSl=vec2(0.);
    float bl=texture2D(uSt,vStP/37.0).g, b2=texture2D(uSt,vStP/7.3).g, ck=texture2D(uSt,vStP/9.0).b, pv=texture2D(uSt,vSf.xy/1.6).a;
    vec3 c=diffuseColor.rgb;
    if(k==1.0 || k==8.0 || k==6.0){                       // asfalt (6 = chodník, 8 = cesta mimo mesta)
      c*=(.80+.40*gr)*(.80+.40*bl);
      if(k!=6.0){
        float cell=floor(vSf.y/13.0), h=fract(sin(cell*12.9898+floor(vSf.z*10.0+.3)*7.13)*43758.5453), sd=sign(vSf.x+.001);   // záplaty po výkopoch
        if(h<.2){ vec2 q=vec2(vSf.x*(h<.1? 1.0 : -1.0),fract(vSf.y/13.0)*13.0); vec2 a=vec2(.35,2.0+h*20.0), b=vec2(vSf.z*(.55+h*2.0),a.y+2.2+h*22.0);
          vec2 m=min(q-a,b-q); float f=min(m.x,m.y); if(f>0.0) c*=f<.05? .62 : .84; }
        c*=1.0-.34*ck*smoothstep(.52,.75,b2);
        c*=1.0+.07*smoothstep(.55,.0,abs(la-vSf.z*.5));   // vyjazdené pruhy
        c=mix(c,vec3(.56,.53,.47),(k==8.0? .5 : .15)*smoothstep(.55,.0,e)*step(.001,la)*(.35+b2)); }
      else { c*=1.0-.35*ck*smoothstep(.45,.7,b2); if(e<.09) c=vec3(.66,.65,.62)*(.85+.3*gr); }
      if(k==8.0 && la>.01 && e<.30*b2-.05) discard; }
    else if(k==2.0){ c*=.55+.9*pv; c*=.84+.32*bl; c*=.93+.14*gr; if(la>.01 && e<.08) c=vec3(.70,.69,.66)*(.85+.3*gr); }
    else if(k==3.0){ c*=(.58+.84*gr)*(.8+.4*b2); if(la>.01 && e<.55*b2-.08) discard; }
    else if(k==4.0){                                       // poľná cesta: dve koľaje, medzi nimi a na krajoch tráva
      float r=abs(la-.78), g=smoothstep(.34,.62,r+(b2-.5)*.55+(gr-.5)*.25); c*=(.66+.68*gr)*(.78+.44*b2);
      c=mix(c,vec3(.56,.65,.38)*(.7+.6*gr)*(.85+.3*bl),g*.9); if(la>1.05 && g>.5 || la>.01 && e<.75*b2) discard; }
    else if(k==5.0){ float w=smoothstep(.35,.95,gr*.55+b2*.62); c=mix(c,vec3(.45,.46,.47),w*.55); }                         // ošúchané značenie
    else if(k==7.0){ c*=(.84+.32*gr)*(.84+.32*bl); float j=abs(fract(vSf.y/2.0)-.5)*2.0; if(j>.985) c*=.62; if(e<.02 && la>.01) c*=.75; }
    else if(k==9.0){ c*=(.84+.32*gr)*(.88+.24*b2); if(abs(fract(vSf.y)-.5)>.485) c*=.6; }
    else if(k==10.0){ float j=fract(vSf.y/.34); c*=(.86+.28*gr)*(j<.16? .52 : j<.3? 1.12 : .96); }
    ${IS_TOUCH? '' : ST_FILM_BODY}
    diffuseColor.rgb=c; }`);
  if(!IS_TOUCH) stFilmPatch(sh);
}
// siete ulice: vrstvy [[builder, farba], …] v jednej sieti (poradie = poradie kreslenia), farba vo vrcholoch, povrch v aSf
function stMesh(L, order){
  L=L.filter(q=>q[0].idx.length); const tot=L.reduce((a,q)=>a+q[0].pos.length/3,0); if(!tot) return null;
  const P=new Float32Array(tot*3), C=new Float32Array(tot*3), S=new Float32Array(tot*4), I=[], c=new THREE.Color(); let o=0;
  for(const [B,hex] of L){ const n=B.pos.length/3, sf=B.sf; P.set(B.pos,o*3); c.setHex(hex); for(const i of B.idx) I.push(i+o);
    for(let i=0;i<n;i++){ const k=o+i; if(B.col){ C[k*3]=B.col[i*3]; C[k*3+1]=B.col[i*3+1]; C[k*3+2]=B.col[i*3+2]; } else { C[k*3]=c.r; C[k*3+1]=c.g; C[k*3+2]=c.b; }
      if(sf && i*3+2<sf.length){ S[k*4]=sf[i*3]; S[k*4+1]=sf[i*3+1]; S[k*4+2]=sf[i*3+2]; } S[k*4+3]=B.kinds? B.kinds[i] : B.kind||0; }
    o+=n; }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(P,3)); geo.setAttribute('color',new THREE.BufferAttribute(C,3)); geo.setAttribute('aSf',new THREE.BufferAttribute(S,4));
  geo.setIndex(tot>65535? new THREE.Uint32BufferAttribute(I,1) : new THREE.Uint16BufferAttribute(I,1)); geo.computeVertexNormals(); geo.computeBoundingSphere();
  let m=STREETS.mat.get('st'); if(!m){ m=new THREE.MeshPhongMaterial({ color:0xffffff, vertexColors:true, specular:!IS_TOUCH? 0x1c1c1c : 0x000000, shininess:!IS_TOUCH? 16 : 1, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6 });
    m.name='ulica'; m.userData.shared=true; m.onBeforeCompile=stPatch; zimPatch(m,'S'); STREETS.mat.set('st',m); }
  const M=new THREE.Mesh(geo,m); M.renderOrder=order; M.receiveShadow=true; sceneAdd(M); return M;
}

/* ---------- pešie chodníky z OSM ---------- */
const ST_FW_HW=[.9,.95,1.1,.9,1.0,1.25,.65];   // polovičná šírka podľa druhu (odhad)
function stFootInit(){
  if(STREETS.foot) return STREETS.foot;
  const D=window.LEVICE_FOOTWAYS||[], W=WORLD, G=STREETS.footGrid=makeGrid(20), out=STREETS.foot=[];
  for(const r of D){ const pts=[{ x:r[2]/10, z:r[3]/10 }]; let x=r[2], z=r[3]; for(let i=4;i<r.length;i+=2){ x+=r[i]; z+=r[i+1]; pts.push({ x:x/10, z:z/10 }); }
    if(pts.some(p=>p.x<W.minX||p.x>W.maxX||p.z<W.minZ||p.z>W.maxZ)) continue;
    if(skFootSkip(pts) || hbFootSkip(pts) || sqrFootSkip(pts) || pkyFootSkip(pts)) continue;                                              // cvičisko a bazén skateparku majú vlastnú plochu (vinohrady.js)
    const F={ pts, kind:r[0], sf:r[1], hw:ST_FW_HW[r[0]], h:(Math.imul(r[2],7919)^r[3])>>>0 }; out.push(F);
    const bb=bboxOf(F,2); tilesInRect(bb[0],bb[1],bb[2],bb[3],t=>{ (t.foot||(t.foot=[])).push(F); });
    if(F.kind!==0 && F.kind!==1 && F.kind!==5) continue;                       // pri ceste sa hľadajú len súbežné chodníky
    for(let i=1;i<pts.length;i++){ const a=pts[i-1], b=pts[i], L=Math.hypot(b.x-a.x,b.z-a.z), n=Math.max(1,Math.ceil(L/12)), sg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, L:L||1, F };
      for(let s=0;s<=n;s++) G.add(a.x+(b.x-a.x)*s/n,a.z+(b.z-a.z)*s/n,sg); } }
  return out;
}
const _stQ=[], _stR=[];
// šírka spevnenej plochy za obrubníkom v bode x,z (na hrane vozovky; n = smer od osi): bez zmapovaného chodníka v okolí všeobecný pás,
// chodník tesne za obrubníkom sa spojí s obrubníkom, ďalší (za trávnikom) → 0
// súbežný chodník vedľa hrany x,z → ST_FN { d = vzdialenosť jeho osi od hrany (1e9 = žiadny), hw }. Chodník, ktorý sa kúsok pred rohom končí alebo odbočí,
// platí ešte 15 m ďalej – inak by pri každom nároží naskočil krátky kus všeobecnej dlažby
const ST_FN={ d:1e9, hw:0 };
function stFootNear(x,z,nx,nz){
  let far=1e9, fhw=0; const R=ST_FN; R.d=1e9;
  for(const s of STREETS.footGrid.query(x+nx*2,z+nz*2,_stQ)){ const dx=(s.bx-s.ax)/s.L, dz=(s.bz-s.az)/s.L, c=dx*nx+dz*nz; if(Math.abs(c)>.35) continue;
    const t=(x-s.ax)*dx+(z-s.az)*dz, over=Math.max(-t,t-s.L); if(over>15) continue;
    if(over<=4){ const d=(s.ax-x)*nx+(s.az-z)*nz+c*t; if(d>-1.2 && d<9 && d<R.d){ R.d=d; R.hw=s.F.hw; } }
    else if(s.L>6){ const d=(s.ax-x)*nx+(s.az-z)*nz+c*(t<0? 0 : s.L); if(d>-1.2 && d<9 && d<far){ far=d; fhw=s.F.hw; } } }
  if(R.d>1e8 && far<1e8){ R.d=far; R.hw=fhw; } return R;
}
// stredný pás delenej cesty: šírka od hrany x,z po hranu súbežného jednosmerného pásu (1e9 = žiadny). V strede nie je chodník – len obrubník a tráva,
// užší pás než ST_HATCH je vyšrafovaná vozovka bez obrubníka (podľa fotiek Tureckého radu)
const ST_HATCH=2.4, ST_MD={ road:null };
function stMedian(x,z,nx,nz,r){
  let best=1e9; if(!r || !busOneway(r) || (RANK[r.hw]??9)>4) return best;
  for(const s of WORLD.roadGrid.query(x+nx*4,z+nz*4,_stQ)){ const o=s.road; if(!o || o===r || (RANK[o.hw]??9)>4 || o.bridge&&!r.bridge) continue;
    const L=Math.hypot(s.bx-s.ax,s.bz-s.az); if(L<.5) continue; const dx=(s.bx-s.ax)/L, dz=(s.bz-s.az)/L, c=dx*nx+dz*nz; if(Math.abs(c)>.3) continue;
    const t=(x-s.ax)*dx+(z-s.az)*dz; if(t<-2.5 || t>L+2.5) continue; const d=(s.ax-x)*nx+(s.az-z)*nz+c*t-s.hw;
    if(d>-1.5 && d<18 && d<best && busOneway(o)){ best=d; ST_MD.road=o; } }
  return best;
}
// hlavné cesty a nájazdy: kde OSM chodník nemá, je za obrubníkom trávnik (fotky Tureckého radu a Kalnickej), v uliciach všeobecný pás dlažby
const stNoPave=r=>!!r && ((RANK[r.hw]??9)<=2 || /_link$/.test(r.hw));
function stPaveW(x,z,nx,nz,r){
  if(stMedian(x,z,nx,nz,r)<1e8) return 0;
  const F=stFootNear(x,z,nx,nz); if(F.d>1e8) return stNoPave(r)? 0 : ST_PAVE;
  return F.d-F.hw<1.3? Math.max(.35,Math.min(2.6,F.d+F.hw*.4)) : 0;
}
// dlažba len tam, kde je súvislá aspoň ~12 m (okolie ±6 m bez trávnika), a šírka sa mení plynulo – nie useknuté kusy
function stPaveSmooth(S,r){
  const n=S.length, W=S.map(q=>q.w); if(!W.some(w=>w>0)) return;
  const ext=(q,p)=>{ const L=Math.hypot(q.x-p.x,q.z-p.z)||1, dx=(q.x-p.x)/L, dz=(q.z-p.z)/L; for(const e of [2,4,6]) if(!stPaveW(q.x+dx*e,q.z+dz*e,q.nx,q.nz,r)) return e; return 1e9; };
  const e0=ext(S[0],S[1]), e1=ext(S[n-1],S[n-2]), s0=S[0].s, s1=S[n-1].s; let last=s0-e0;
  const D=new Float64Array(n); for(let i=0;i<n;i++){ if(!W[i]) last=S[i].s; D[i]=S[i].s-last; }
  last=s1+e1; for(let i=n-1;i>=0;i--){ if(!W[i]) last=S[i].s; D[i]=Math.min(D[i],last-S[i].s); }
  const er=D.map(d=>d<6? 0 : 1); if(!er.some(v=>v)){ for(const q of S) q.w=0; return; }
  // po zúžení o 6 m späť do pôvodnej dĺžky (len pri kusoch, ktoré zúženie prežili)
  let keep=-1e9; const K=new Uint8Array(n); for(let i=0;i<n;i++){ if(er[i]) keep=S[i].s; if(W[i] && S[i].s-keep<=6.6) K[i]=1; }
  keep=1e9; for(let i=n-1;i>=0;i--){ if(er[i]) keep=S[i].s; if(W[i] && keep-S[i].s<=6.6) K[i]=1; }
  for(let i=0;i<n;i++) S[i].w=K[i]? W[i] : 0;
  for(let i=1;i<n;i++) S[i].w=Math.min(S[i].w,S[i-1].w+.6*(S[i].s-S[i-1].s)); for(let i=n-2;i>=0;i--) S[i].w=Math.min(S[i].w,S[i+1].w+.6*(S[i+1].s-S[i].s));
}
function* stFootTile(t, fw, step, col){
  let cnt=0; for(const F of t.foot||[]){ if(++cnt%5===0) yield; if(F.kind===3) continue;             // ostrovček nie – cesta v hre má jednu os; priechod prekryje vozovka, ostanú z neho nájazdy k obrubníku
    const step4=F.kind===4, un=F.sf===4 || (F.kind===6 && !F.sf), s= step4? SF_STEP : un? SF_GRAVEL : F.sf===2? SF_PAVE : F.sf===3? SF_CONC : SF_WALK;
    const hex= step4? 0xb4b0a8 : un? 0xa3947a : s===SF_PAVE? [0xb9b2a8,0xb7a79c,0xaaaaa8][F.h%3] : s===SF_CONC? 0xb3b1ab : 0x85868a;
    const B=step4? step : fw, c=col.setHex(hex), dp=F._dp||(F._dp=densify(F.pts,F.hw)), n0=B.pos.length/3;
    for(const run of tileRuns(dp,t)) addRibbon(B,run.pts,F.hw,ROAD_Y,xcH,run.prev,run.next);
    for(const p of [F.pts[0],F.pts[F.pts.length-1]]) if(!step4 && tileAt(p.x,p.z)===t) addDisc(B,p.x,p.z,F.hw,ROAD_Y,8,xcH);   // spojenie chodníkov
    for(let i=n0;i<B.pos.length/3;i++){ B.col.push(c.r,c.g,c.b); B.kinds.push(s); } }
}

/* ---------- nárožia križovatiek ---------- */
// uzol = bod, v ktorom sa stretávajú aspoň dve ramená; medzi susednými ramenami sa roh vozovky zaoblí
function stNodesInit(){
  if(STREETS.fil) return;
  const N=new Map(), key=p=>Math.round(p.x*5)+','+Math.round(p.z*5), fil=STREETS.fil=makeGrid(30);
  for(const r of WORLD.roads){ if(r.rural || r.deckH || r.hw==='track') continue; const hw=roadHW(r)||3, n=r.pts.length;
    r.pts.forEach((p,i)=>{ const k=key(p); let A=N.get(k); if(!A) N.set(k,A={ p, arms:[], ends:0 });
      for(const j of [i-1,i+1]){ const q=r.pts[j]; if(!q) continue; const L=Math.hypot(q.x-p.x,q.z-p.z); if(L<.5) continue; A.arms.push({ x:(q.x-p.x)/L, z:(q.z-p.z)/L, L, hw, r, rank:RANK[r.hw]??5 }); } }); }
  STREETS.nodes=N;
  for(const A of N.values()){ if(A.arms.length<3) continue; const p=A.p, S=A.arms; for(const a of S) a.a=Math.atan2(a.z,a.x); S.sort((a,b)=>a.a-b.a);
    for(let i=0;i<S.length;i++){ const a=S[i], b=S[(i+1)%S.length]; let th=b.a-a.a; if(th<=0) th+=Math.PI*2; if(th<.6 || th>2.65) continue;
      const sn=Math.sin(th), la=b.hw/sn, lb=a.hw/sn, tg=Math.tan(th/2); let R= a.rank>=8||b.rank>=8? 2.6 : Math.min(a.rank,b.rank)<=4? 6 : 4.5;
      R=Math.min(R,(a.L-la)*tg*.95,(b.L-lb)*tg*.95); if(R<.9) continue;
      const T=R/tg, cx=p.x+a.x*la+b.x*lb, cz=p.z+a.z*la+b.z*lb, m=Math.hypot(a.x+b.x,a.z+b.z), oR=R/Math.sin(th/2);
      const F={ x:cx, z:cz, R, ox:cx+(a.x+b.x)/m*oR, oz:cz+(a.z+b.z)/m*oR, t1:{ x:cx+a.x*T, z:cz+a.z*T }, t2:{ x:cx+b.x*T, z:cz+b.z*T }, a, b, rank:Math.max(a.rank,b.rank) };
      fil.add(cx,cz,F); const t=tileAt(cx,cz); if(t) (t.fil||(t.fil=[])).push(F); } }
}
function stInFillet(x,z){ for(const F of STREETS.fil.query(x,z,_stR)){ if(Math.abs(F.x-x)>14 || Math.abs(F.z-z)>14) continue; const {t1,t2}=F;
    const d=(t1.x-F.x)*(t2.z-F.z)-(t2.x-F.x)*(t1.z-F.z), u=((x-F.x)*(t2.z-F.z)-(t2.x-F.x)*(z-F.z))/d, v=((t1.x-F.x)*(z-F.z)-(x-F.x)*(t1.z-F.z))/d;
    if(u>=-.01 && v>=-.01 && u+v<=1.01 && Math.hypot(x-F.ox,z-F.oz)>F.R-.03) return true; } return false; }
// leží bod na vozovke inej cesty alebo v zaoblenom rohu?
function stCovered(x,z,road){ for(const s of WORLD.roadGrid.query(x,z,_stQ)){ if(s.road===road || !s.road || s.road.hw==='track' || s.road.deckH) continue; if(pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)<s.hw-.03) return true; } return stInFillet(x,z); }
function stXing(x,z){ for(const c of WORLD.xingGrid.query(x,z,_stR)) if(Math.abs((c.x-x)*c.dx+(c.z-z)*c.dz)<2.1 && Math.abs(-(c.x-x)*c.dz+(c.z-z)*c.dx)<c.hw+1.2) return true; return false; }

/* ---------- obrubníky ---------- */
const stHasKerb=r=>!r.rural && !r.deckH && !r.bridge && r.hw!=='track' && r.hw!=='service' && r.hw!=='busway';
// rez obrubníka → vrcholy: líce, vrch kameňa a (w>0) dlažba za ním, inak zadné líce
function stKerbStrip(K, V, S){   // S = [{x,z hrana, nx,nz smer od vozovky, h 0…1, w, s}]
  if(S.length<2) return; const k0=K.pos.length/3, ik=K.idx.length, v0=V.pos.length/3, iv=V.idx.length;
  const put=(B,q,o,y,lat)=>{ const x=q.x+q.nx*o, z=q.z+q.nz*o; B.pos.push(x,xcH(x,z)+ROAD_Y+y,z); B.sf.push(lat,q.s,1e3); };
  for(const q of S){ const H=ST_KERB*q.h; put(K,q,0,-.02,0); put(K,q,.02,H,0); put(K,q,.02,H,0); put(K,q,ST_STONE,H,0); put(K,q,ST_STONE,H,0); put(K,q,ST_STONE+.03,q.w>0? H : -.05,0);
    const w=Math.max(q.w,ST_STONE+.01); put(V,q,ST_STONE,H,ST_STONE); put(V,q,w,q.w>0? H*.45 : 0,w); }
  const f=(B,a,b,c,d)=>B.idx.push(a,c,b, b,c,d), A=S[0], Z=S.find(q=>Math.hypot(q.x-A.x,q.z-A.z)>.01); if(!Z){ K.pos.length=K.sf.length=k0*3; K.idx.length=ik; V.pos.length=V.sf.length=v0*3; V.idx.length=iv; return; } const n0=A.nx*(Z.z-A.z)-A.nz*(Z.x-A.x)>0;   // orientácia: predná strana hore
  for(let i=0;i<S.length-1;i++){ const a=k0+i*6, b=a+6; for(const e of [0,2,4]) n0? f(K,a+e,a+e+1,b+e,b+e+1) : f(K,b+e,b+e+1,a+e,a+e+1);
    if(S[i].w>0 || S[i+1].w>0){ const p=v0+i*2; n0? f(V,p,p+1,p+2,p+3) : f(V,p+2,p+3,p,p+1); } }
  groundLiftOver(K,k0,ik); if(V.idx.length>iv) groundLiftOver(V,v0,iv);
  if(K.phys) for(let i=0;i<S.length-1;i++) stKerbPhys(K.phys,S[i],S[i+1]);
}
/* ---------- obrubník vo fyzike (kolesá auta, main.js) ----------
   Dlaždica si pamätá tie isté rezy, z ktorých je postavená sieť (t.kerbs: bunka 4 m → úseky), takže auto cíti presne to, čo vidno – aj zníženie pri priechode. */
const ST_CELL=4, stKerbKey=(x,z)=>Math.floor(x/ST_CELL)*65536+Math.floor(z/ST_CELL);
function stKerbPhys(M,a,b){
  const L=Math.hypot(b.x-a.x,b.z-a.z); if(L<.02) return; const g={ a, b }, m=Math.ceil(L), e=Math.max(a.w,b.w,ST_STONE);
  for(let k=0;k<=m;k++) for(const o of [-.4,e/2,e+.4]){ const t=k/m, key=stKerbKey(a.x+(b.x-a.x)*t+a.nx*o, a.z+(b.z-a.z)*t+a.nz*o);
    let c=M.get(key); if(!c) M.set(key,c=[]); if(c[c.length-1]!==g && !c.includes(g)) c.push(g); }
}
const ST_KH={ h:0, nx:0, nz:0 }, _stT=[];   // výsledok stKerbAt: výška nad vozovkou a smer od vozovky (spoločný objekt, bez alokácií)
// r = ako ďaleko pred hranou sa koleso obrubníka dotkne (závisí od jeho polomeru)
function stKerbAt(x,z,r){
  const R=ST_KH; R.h=0; if(!TILES.list) return R;
  _stT.length=0; for(const ox of [-3,3]) for(const oz of [-3,3]){ const t=tileAt(x+ox,z+oz); if(t && t.kerbs && !_stT.includes(t)) _stT.push(t); }   // chodník môže presahovať cez hranicu dlaždice
  const key=stKerbKey(x,z);
  for(const T of _stT){ const C=T.kerbs.get(key); if(C) for(const {a,b} of C){
    let dx=b.x-a.x, dz=b.z-a.z, L=Math.hypot(dx,dz); dx/=L; dz/=L; let px=-dz, pz=dx, c=px*(a.nx+b.nx)+pz*(a.nz+b.nz); if(c<0){ px=-px; pz=-pz; c=-c; } if(c<.2) continue;
    const o=((x-a.x)*px+(z-a.z)*pz)/(c/2); if(o<-r) continue;                           // vzdialenosť za hranou
    const ax=a.x+a.nx*o, az=a.z+a.nz*o, ex=b.x+b.nx*o-ax, ez=b.z+b.nz*o-az, l2=ex*ex+ez*ez; if(l2<1e-6) continue;
    const t=((x-ax)*ex+(z-az)*ez)/l2; if(t<-.001 || t>1.001) continue;
    const H=ST_KERB*(a.h+(b.h-a.h)*t), w=a.w>0&&b.w>0? a.w+(b.w-a.w)*t : 0, E=Math.max(w,ST_STONE); if(o>E+r) continue;
    const top=o<ST_STONE||!w? H : H*(1-.55*(o-ST_STONE)/Math.max(.01,E-ST_STONE)), h=o<0? H*(1+o/r) : o>E? stKerbBack(H,w)*(1-(o-E)/r) : top;
    if(h>R.h){ R.h=h; R.nx=px; R.nz=pz; } } }
  return R;
}
function stKerbBack(H,w){ return w? H*.45 : H; }   // výška zadnej hrany: dlažba klesá k terénu (rovnako ako v stKerbStrip)
function stKerbRoad(r, hw, run, K, V, B, marks){
  const P=run.pts, n=P.length, M=[]; if(n<2) return;
  for(let i=0;i<n;i++){ const a=P[i-1]||run.prev||null, p=P[i], b=P[i+1]||run.next||null; let ax=a? p.x-a.x : b.x-p.x, az=a? p.z-a.z : b.z-p.z, bx=b? b.x-p.x : ax, bz=b? b.z-p.z : az;
    let l=Math.hypot(ax,az)||1; ax/=l; az/=l; l=Math.hypot(bx,bz)||1; bx/=l; bz/=l; let mx=-az-bz, mz=ax+bx; l=Math.hypot(mx,mz); if(l<1e-3){ mx=-az; mz=ax; l=1; } mx/=l; mz/=l; const sc=1/Math.max(.5,mx*-az+mz*ax); M.push([mx*sc,mz*sc]); }
  for(const sd of [1,-1]){
    const at=(i,t)=>{ const a=P[i], b=P[i+1], ma=M[i], mb=M[i+1], nx=(ma[0]+(mb[0]-ma[0])*t)*sd, nz=(ma[1]+(mb[1]-ma[1])*t)*sd; return { x:a.x+(b.x-a.x)*t+nx*hw, z:a.z+(b.z-a.z)*t+nz*hw, nx, nz }; };
    const vis=q=>!(stCovered(q.x+q.nx*.12,q.z+q.nz*.12,r) || stMedian(q.x,q.z,q.nx,q.nz,r)<ST_HATCH);
    let H=[]; const hatch=q=>{ const d=q? stMedian(q.x,q.z,q.nx,q.nz,r) : 1e9, o=ST_MD.road;
      if(d>-.4 && d<ST_HATCH && (r.id<o.id || r.id===o.id && r.pts[0].x<o.pts[0].x)){ q.d=d; H.push(q); return; } if(H.length>1) stHatch(H,B,marks); H=[]; };
    let S=[], s=0, prev=null; const end=()=>{ if(S.length>1){ S[0].h=Math.min(S[0].h,.15); S[S.length-1].h=Math.min(S[S.length-1].h,.15); stPaveSmooth(S,r);
        const O=S.filter((q,i)=>i===0 || i===S.length-1 || q.v || i===1 || i===S.length-2 || q.h!==S[i-1].h || q.h!==S[i+1].h || Math.abs(q.w-S[i-1].w)>.05 || Math.abs(q.w-S[i+1].w)>.05); stKerbStrip(K,V,O); } S=[]; };
    for(let i=0;i<n-1;i++){ const L=Math.hypot(P[i+1].x-P[i].x,P[i+1].z-P[i].z), m=Math.max(1,Math.ceil(L/1.1));
      for(let k=i? 1 : 0;k<=m;k++){ const t=k/m, q=at(i,t), ok=vis(q); q.s=s+L*t; q.v=k===0||k===m;
        if(prev && ok!==prev.ok && k>0){ let lo=(k-1)/m, hi=t; for(let e=0;e<4;e++){ const mid=(lo+hi)/2; if(vis(at(i,mid))===prev.ok) lo=mid; else hi=mid; } const c=at(i,ok? hi : lo); c.s=s+L*(ok? hi : lo); c.v=true; c.w=stPaveW(c.x,c.z,c.nx,c.nz,r); c.h=.15; S.push(c); if(!ok) end(); }
        hatch(ok? null : q); if(ok){ q.w=stPaveW(q.x,q.z,q.nx,q.nz,r); q.h=stXing(q.x,q.z)? .15 : 1; S.push(q); }
        prev={ ok }; }
      s+=L; }
    if(S.length>1 && run.prev && S[0].s===0) S.unshift({ ...S[0] });                       // pokračovanie v susednej dlaždici: bez zníženia na jej hranici
    if(S.length>1 && run.next) S.push({ ...S[S.length-1] });
    end(); hatch(null); }
}
// úzky stred medzi pásmi: asfalt a šikmé biele pruhy
function stHatch(H,B,marks){
  const c0=B.pos.length/3, i0=B.idx.length; for(const q of H) for(const o of [-.3,q.d+.3]){ const x=q.x+q.nx*o, z=q.z+q.nz*o; B.pos.push(x,xcH(x,z)+ROAD_Y,z); B.sf.push(0,q.s,4); }
  const a=H[0], b=H[1], fl=a.nx*(b.z-a.z)-a.nz*(b.x-a.x)>0; for(let i=0;i<H.length-1;i++){ const p=c0+i*2; fl? B.idx.push(p,p+2,p+1,p+1,p+2,p+3) : B.idx.push(p,p+1,p+2,p+1,p+3,p+2); } groundLiftOver(B,c0,i0);
  let n=Math.ceil(H[0].s/3)*3; for(let i=1;i<H.length;i++){ const q=H[i], p=H[i-1]; if(q.s<n) continue; n+=3; if(q.d<.5) continue; const L=Math.hypot(q.x-p.x,q.z-p.z)||1, dx=(q.x-p.x)/L, dz=(q.z-p.z)/L, sd=q.nx*-dz+q.nz*dx>0? 1 : -1;
    laneStroke(marks,q.x,q.z,dx,dz,[-q.d/2,.0],[q.d/2,q.d*sd],.22,xcH); }
}
// súvislé biele krajné čiary hlavných ciest; pri križovatkách a priechodoch prerušené
function stEdgeLines(r,hw,marks,inT,hf){
  if((RANK[r.hw]??9)>3 || hw<2.6) return; const L=laneInfo(r); if(L && (L.rb || L.nomark)) return;
  walkPolyline(r.pts,3,1.5,(x,z,dx,dz)=>{ if(!inT(x,z)) return; for(const s of [1,-1]){ const o=(hw-.22)*s, px=x-dz*o, pz=z+dx*o;
    if(stEdgeBusy(px-dz*s*.5,pz+dx*s*.5,dx,dz,r) || WORLD.xingGrid.query(px,pz,_stR).some(c=>Math.abs((c.x-px)*dx+(c.z-pz)*dz)<3.4 && Math.abs(-(c.x-px)*dz+(c.z-pz)*dx)<c.hw*2+1)) continue;
    addQuad(marks,px,pz,dx,dz,1.53,.075,ROAD_Y,hf); } });
}
function stEdgeBusy(x,z,dx,dz,r){ for(const s of WORLD.roadGrid.query(x,z,_stQ)){ const o=s.road; if(!o || o===r || o.hw==='track' || !!o.bridge!==!!r.bridge) continue; const L=Math.hypot(s.bx-s.ax,s.bz-s.az)||1, par=Math.abs((s.bx-s.ax)*dx+(s.bz-s.az)*dz)/L;
  if(pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)<s.hw+(par>.9? -.5 : 1.8)) return true; } return stInFillet(x,z); }
// roh vozovky: asfaltový vejár a oblúk obrubníka
function* stFillets(t, pick, K, V){
  let cnt=0; for(const F of t.fil||[]){ if(++cnt%6===0) yield; const n=Math.max(4,Math.round(F.R*1.6)), a1=Math.atan2(F.t1.z-F.oz,F.t1.x-F.ox); let da=Math.atan2(F.t2.z-F.oz,F.t2.x-F.ox)-a1; while(da>Math.PI) da-=2*Math.PI; while(da<-Math.PI) da+=2*Math.PI;
    const B=pick(F.a.rank>=F.b.rank? F.a.r : F.b.r), c0=B.pos.length/3, i0=B.idx.length, put=(x,z)=>{ B.pos.push(x,xcH(x,z)+ROAD_Y,z); B.sf.push(0,0,F.R); };
    // o kúsok ďalej pod susedné vozovky, aby medzi nimi neostala škára
    const mx=F.ox-F.x, mz=F.oz-F.z, ml=Math.hypot(mx,mz); put(F.x-mx/ml*.5,F.z-mz/ml*.5); const S=[];
    for(let i=0;i<=n;i++){ const a=a1+da*i/n, cx=Math.cos(a), cz=Math.sin(a), x=F.ox+cx*F.R, z=F.oz+cz*F.R; put(x,z); if(i) da<0? B.idx.push(c0,c0+i,c0+i+1) : B.idx.push(c0,c0+i+1,c0+i);
      S.push({ x, z, nx:-cx, nz:-cz, h:i===0||i===n? .15 : .7, s:Math.abs(da)*F.R*i/n, w:0 }); }
    // správna orientácia trojuholníkov (predná strana hore)
    { const P=B.pos, a=B.idx[i0], b=B.idx[i0+1], c=B.idx[i0+2]; if((P[3*b+2]-P[3*a+2])*(P[3*c]-P[3*a])-(P[3*b]-P[3*a])*(P[3*c+2]-P[3*a+2])<0) for(let k=i0;k<B.idx.length;k+=3){ const q=B.idx[k+1]; B.idx[k+1]=B.idx[k+2]; B.idx[k+2]=q; } }
    groundLiftOver(B,c0,i0);
    if(!stHasKerb(F.a.r) && !stHasKerb(F.b.r)) continue;
    const e=S[0], g=S[n], w=Math.min(F.R-.05,Math.min(stPaveW(e.x,e.z,e.nx,e.nz,F.a.r),stPaveW(g.x,g.z,g.nx,g.nz,F.b.r))); for(const q of S) q.w=w;
    if(S.some(q=>stCoveredBy(q.x+q.nx*.15,q.z+q.nz*.15,F))) continue;
    stKerbStrip(K,V,S); }
}
function stCoveredBy(x,z,F){ for(const s of WORLD.roadGrid.query(x,z,_stQ)){ if(!s.road || s.road===F.a.r || s.road===F.b.r || s.road.hw==='track' || s.road.deckH) continue; if(pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)<s.hw-.05) return true; } return false; }
// koľko ramien sa stretáva v bode (1 = slepý koniec)
function stArms(p){ const A=STREETS.nodes.get(Math.round(p.x*5)+','+Math.round(p.z*5)); return A? A.arms.length : 0; }
// terén: textúra dlaždice má 0,8 m na pixel → zblízka pridať trsy trávy (zelené miesta) alebo zrno (dvory, polia, parkoviská)
function stGroundPatch(sh){
  sh.uniforms.uSt={ value:stTexture() };
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vStP;').replace('#include <project_vertex>','#include <project_vertex>\nvStP=(modelMatrix*vec4(transformed,1.0)).xz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uSt; varying vec2 vStP;')
    .replace('#include <map_fragment>',`#include <map_fragment>
  { float g1=texture2D(uSt,vStP/3.1).r*.6+texture2D(uSt,vStP.yx/7.7).r*.4, g2=texture2D(uSt,vStP/2.6).g*.5+texture2D(uSt,vStP.yx/9.7).g*.5, g3=texture2D(uSt,vStP/43.0).g, gn=smoothstep(.02,.12,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));
    vec3 c=diffuseColor.rgb; c*=mix((.84+.32*g1)*(.93+.14*g2),(.62+.76*g1)*(.78+.44*g2)*(.88+.24*g3),gn);
    diffuseColor.rgb=mix(c,c*vec3(1.10,1.02,.80),gn*smoothstep(.5,.85,g3)*.7); }`);
}

/* ---------- parkoviská z OSM (WORLD.paved, park) ---------- */
// státia idú aj do t.bays (stred, smer do uličky, obsadenosť) pre zaparkované autá (parked.js)
// asfaltová plocha po teréne s lemom a čiarami státí 2,5 × 4,8 m (rozmiestnenie státí je odhad: pozdĺž hrán, kde ostane miesto na jazdu)
function* stParkTile(t, B, edge, marks){
  t.bays=null; const G=groundTileLists(t); for(const pv of G.paved){ if(!pv.park) continue; const c=pv._c||(pv._c=centroid(pv.pts)); if(tileAt(c.x,c.z)!==t) continue; yield;
    const P=pv.pts, n=P.length, A=polyArea(P), c0=B.pos.length/3, i0=B.idx.length, put=(x,z)=>{ B.pos.push(x,xcH(x,z)+ROAD_Y,z); B.sf.push(0,0,99); return B.pos.length/3-1; };
    const tri=(a,b,d,k)=>{ const m=Math.max(Math.hypot(a.x-b.x,a.z-b.z),Math.hypot(b.x-d.x,b.z-d.z),Math.hypot(d.x-a.x,d.z-a.z));
      if(m>7 && k<6){ const h=(p,q)=>({ x:(p.x+q.x)/2, z:(p.z+q.z)/2 }), ab=h(a,b), bd=h(b,d), da=h(d,a); tri(a,ab,da,k+1); tri(ab,b,bd,k+1); tri(da,bd,d,k+1); tri(ab,bd,da,k+1); return; }
      const up=(b.z-a.z)*(d.x-a.x)-(b.x-a.x)*(d.z-a.z)>0, i=put(a.x,a.z), j=put(b.x,b.z), l=put(d.x,d.z); up? B.idx.push(i,j,l) : B.idx.push(i,l,j); };
    for(const f of THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(p.x,p.z)),[])) tri(P[f[0]],P[f[1]],P[f[2]],0);
    groundLiftOver(B,c0,i0);
    if(pv.bays){ (t.bays||(t.bays=[])).push(...pv.bays.map(b=>({ ...b }))); continue; }      // presne dané státia, čiary si kreslí modul (hrad-park.js)
    const done=[], pd=.1+.24*pkdRnd(c.x,c.z,9), bay=(q,nx,nz)=>{ done.push(q); (t.bays||(t.bays=[])).push({ x:q.x, z:q.z, nx, nz, d:pd }); }, order=P.map((p,i)=>i).sort((i,j)=>Math.hypot(P[(j+1)%n].x-P[j].x,P[(j+1)%n].z-P[j].z)-Math.hypot(P[(i+1)%n].x-P[i].x,P[(i+1)%n].z-P[i].z));
    for(const i of order){ const a=P[i], b=P[(i+1)%n], L=Math.hypot(b.x-a.x,b.z-a.z); if(L<.5) continue; const dx=(b.x-a.x)/L, dz=(b.z-a.z)/L, s=A>0? 1 : -1, nx=-dz*s, nz=dx*s;   // n = dovnútra
      addRibbon(edge,densify([a,b],.1),.09,ROAD_Y,xcH);
      if(L<8 || Math.abs(A)<130) continue; const m=Math.floor(L/2.5), o=(L-m*2.5)/2, at=(u,v)=>({ x:a.x+dx*u+nx*v, z:a.z+dz*u+nz*v }), inP=q=>pointInPoly(q.x,q.z,P), narrow=!inP(at(L/2,8));
      let prev=false; for(let k=0;k<=m;k++){ const u=o+k*2.5, c1=at(u+1.25,2.4), ok=k<m && inP(at(u+.1,4.7)) && inP(at(u+2.4,4.7)) && (narrow? L>14 && i===order[0] : inP(at(u+1.25,9))) && !stCovered(c1.x,c1.z,null) && !done.some(q=>Math.hypot(q.x-c1.x,q.z-c1.z)<3.4 && q.i!==i);
        if(ok) bay({ x:c1.x, z:c1.z, i },nx,nz); if(ok || prev){ const q=at(u,2.45); addQuad(marks,q.x,q.z,nx,nz,2.35,.06,ROAD_Y,xcH); } prev=ok; } }
    if(Math.abs(A)<900) continue; yield;                                   // veľké parkovisko: státia aj po oboch stranách vnútorných uličiek
    const bb=bboxOf(pv,0); for(const r of t.roads){ if(r.hw!=='service' || r.deckH || !bbHitsBox(r,bb)) continue; const hw=roadHW(r)||2;
      for(let i=1;i<r.pts.length;i++){ const a=r.pts[i-1], b=r.pts[i], L=Math.hypot(b.x-a.x,b.z-a.z); if(L<9) continue; const dx=(b.x-a.x)/L, dz=(b.z-a.z)/L, m=Math.floor((L-3)/2.5), o=(L-m*2.5)/2;
        for(const sd of [1,-1]){ const nx=-dz*sd, nz=dx*sd, at=(u,v)=>({ x:a.x+dx*u+nx*(hw+v), z:a.z+dz*u+nz*(hw+v) }), id=r.id+'/'+i+'/'+sd; let prev=false;
          for(let k=0;k<=m;k++){ const u=o+k*2.5, c1=at(u+1.25,2.6), c2=at(u+1.25,4.9), ok=k<m && pointInPoly(c2.x,c2.z,P) && !stCovered(c1.x,c1.z,r) && !stCovered(c2.x,c2.z,r) && !done.some(q=>q.i!==id && Math.hypot(q.x-c1.x,q.z-c1.z)<4.6) && !WORLD.bldGrid.query(c1.x,c1.z,_stR).some(q=>!q.noRender && Math.hypot(q.cx-c1.x,q.cz-c1.z)<90 && pointInPoly(c1.x,c1.z,q.pts));
            if(ok) bay({ x:c1.x, z:c1.z, i:id },nx,nz); if(ok || prev){ const q=at(u,2.5); addQuad(marks,q.x,q.z,nx,nz,2.35,.06,ROAD_Y,xcH); } prev=ok; } } } } }
}
function bbHitsBox(o,b){ const c=bboxOf(o,0); return c[1]>=b[0] && c[0]<=b[1] && c[3]>=b[2] && c[2]<=b[3]; }
