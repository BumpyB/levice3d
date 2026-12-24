'use strict';
// Levice 3D – filmový obraz (voľba „Vzhľad" v menu, kláves F; predvolená ostáva pohľadnica z retro.js). Svet sa kreslí do cieľa
// s veľkým rozsahom jasu a hĺbkou, potom prejde týmito krokmi:
//  1. svet: plochá farba hmly a oblohy sa vymení za oblohu s oblakmi, slnkom a oparom podľa smeru ku slnku
//  2. rozmazanie pohybom kamery (vozidlo hráča ostáva ostré – kváder uBox)
//  3. kabína lietadla sa kreslí zvlášť na priehľadný podklad a položí sa navrch (má vlastnú hĺbku)
//  4. žiara jasných miest (slnko, lampy, okná) a pás svetla okolo slnka
//  5. expozícia, filmová krivka jasu, farby, vineta a jemné zrno
// retro.js volá filmBegin/filmEnd. Materiály hry počítajú v gamma priestore, preto sa farby prevádzajú na lineárne až tu.
// ?film zapne, ?film=0 vypne bez zápisu voľby. Na mobile sa neponúka (výkon). Farby oblohy sú odhad.
const FILM={ get on(){ return !FILM.off && filmCan(); }, off:true, uOn:{ value:0 }, active:false, rt:null, prev:null, t:0, blur:1 };
// voľba sa číta hneď; či ju grafika zvládne, sa zistí pri prvom použití (IS_TOUCH a renderer vzniknú neskôr)
try{ FILM.off=localStorage.getItem('levice3dVzhlad')!=='film'; }catch(e){}
{ const m=/[?&]film(=0)?(?=&|$)/.exec(location.search); if(m) FILM.off=!!m[1]; }
function filmCan(){ const F=FILM; if(F.can===undefined) F.can=!IS_TOUCH && renderer.capabilities.isWebGL2 && !!THREE.WebGLMultisampleRenderTarget && !!renderer.getContext().getExtension('EXT_color_buffer_float'); return F.can; }
const FILM_NAMES=[['karta','POHĽADNICA','retro farby a detská obloha'],['film','FILMOVÝ','skutočná obloha, žiara svetiel, opar a rozmazanie pohybom – náročnejší']];
function filmSet(on){
  FILM.off=!on; try{ localStorage.setItem('levice3dVzhlad',on? 'film' : 'karta'); }catch(e){}
  FILM.prev=null; filmPickSync();
}
function filmPickSync(){ for(const b of document.querySelectorAll('.filmPick button')) b.classList.toggle('sel',(b.dataset.f==='film')===FILM.on); }
function buildFilmPick(){
  for(const box of document.querySelectorAll('.filmPick')){
    box.innerHTML=''; const lab=box.previousElementSibling; if(!filmCan()){ box.style.display='none'; if(lab && lab.classList.contains('filmLab')) lab.style.display='none'; continue; }
    for(const [k,label,info] of FILM_NAMES){ const b=document.createElement('button'); b.type='button'; b.dataset.f=k; b.title=info; b.innerHTML='<b>'+label+'</b>';
      b.addEventListener('click',e=>{ e.stopPropagation(); filmSet(k==='film'); }); box.appendChild(b); } }
  filmPickSync();
}
const FILM_VS='varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
// obloha v lineárnom jase; d = smer pohľadu vo svete
const FILM_SKY=`
uniform vec3 uSun; uniform vec3 uZen, uHor, uGlow, uCloud, uCloudD; uniform float uDay, uNight, uDusk, uTime; uniform sampler2D uNoise; uniform vec3 uMoon;
float flmN(vec2 p){ return texture2D(uNoise,p).g; }
float flmCl(vec2 p){ return flmN(p*.055)*.55+flmN(p*.13+.37)*.28+flmN(p*.31+.71)*.17; }
vec3 flmAir(vec3 d){                                             // obloha bez oblakov – tá istá funkcia farbí aj opar
  float y=max(d.y,0.), m=max(dot(d,uSun),0.);
  vec3 c=mix(uHor,uZen,1.-exp(-y*3.6));
  float low=exp(-y*5.);
  c+=uGlow*(pow(m,6.)*.22*(.35+.65*low)+pow(m,40.)*.55+pow(m,350.)*1.6);
  c+=uGlow*uDusk*low*.30*pow(m*.5+.5,3.);
  return c; }
vec3 flmSky(vec3 d){
  vec3 c=flmAir(d);
  float m=max(dot(d,uSun),0.);
  if(uNight>.01 && d.y>0.){                                      // hviezdy a mesiac
    vec3 q=d*170.; vec3 i=floor(q), f=fract(q)-.5; float h=fract(sin(dot(i,vec3(12.9898,78.233,37.719)))*43758.5453);
    c+=step(.988,h)*smoothstep(.32,.0,length(f))*vec3(.8,.88,1.)*(.25+1.6*fract(h*917.))*uNight*uNight*uNight*smoothstep(.02,.25,d.y);
    float mm=dot(d,uMoon); c+=uNight*(smoothstep(.99990,.99994,mm)*vec3(5.,5.2,5.6)*(.7+.5*flmN(d.xz*9.))+pow(max(mm,0.),900.)*.12*vec3(.6,.75,1.)); }
  c+=uGlow*smoothstep(.99988,.99995,m)*60.*step(-.02,d.y);       // kotúč slnka
  if(d.y>.012){ vec2 p=d.xz/(d.y+.16)*1.9+uTime*vec2(.006,.0025);
    float a=flmCl(p), e=smoothstep(.50,.70,a);
    if(e>.001){ vec2 s=uSun.xz/(abs(uSun.y)+.35)*.16; float b=flmCl(p+s), th=smoothstep(.45,.85,a);
      float lit=clamp(.62+(a-b)*4.2-th*.35,0.,1.);
      vec3 k=mix(uCloudD,uCloud,lit)+uGlow*pow(m,10.)*(1.-th)*1.3;
      float fade=smoothstep(.012,.17,d.y); c=mix(c,k,e*.92*fade); } }
  return c; }
`;
const FILM_POS=`
uniform sampler2D tDepth; uniform mat4 uPI; uniform mat3 uCR; uniform vec2 uNF;
float flmZ(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }                           // vzdialenosť pozdĺž pohľadu
vec3 flmRay(vec2 uv){ vec4 v=uPI*vec4(uv*2.-1.,1.,1.); vec3 r=v.xyz/v.w; return uCR*(r/-r.z); }   // smer vo svete, dĺžka 1 pozdĺž pohľadu
`;
function filmPass(fs,u){ return new THREE.ShaderMaterial({ depthTest:false, depthWrite:false, uniforms:u, vertexShader:FILM_VS, fragmentShader:'varying vec2 vUv;\n'+fs }); }
function filmRT(w,h){ return new THREE.WebGLRenderTarget(w,h,{ type:THREE.HalfFloatType, format:THREE.RGBAFormat, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, depthBuffer:false, stencilBuffer:false }); }
function filmBuild(w,h){
  const F=FILM;
  F.rt=new THREE.WebGLMultisampleRenderTarget(w,h,{ type:THREE.HalfFloatType, format:THREE.RGBAFormat, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, stencilBuffer:false });
  F.rt.samples=4; F.rt.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
  F.a=filmRT(w,h); F.b=filmRT(w,h); F.mip=[]; for(let i=0;i<6;i++) F.mip.push([filmRT(4,4),filmRT(4,4)]); F.ray=[filmRT(4,4),filmRT(4,4)];
  const V=()=>new THREE.Vector3(), nt=stTexture();
  const sky={ uSun:{ value:V() }, uMoon:{ value:V() }, uZen:{ value:V() }, uHor:{ value:V() }, uGlow:{ value:V() }, uCloud:{ value:V() }, uCloudD:{ value:V() },
    uDay:{ value:1 }, uNight:{ value:0 }, uDusk:{ value:0 }, uTime:{ value:0 }, uNoise:{ value:nt } };
  const pos={ tDepth:{ value:F.rt.depthTexture }, uPI:{ value:new THREE.Matrix4() }, uCR:{ value:new THREE.Matrix3() }, uNF:{ value:new THREE.Vector2(.5,2000) } };
  F.U={ sky, pos };
  F.mWorld=filmPass(FILM_POS+FILM_SKY+`
    uniform sampler2D map; uniform vec3 uBg; uniform vec2 uFog; uniform float uFlat, uHaze;
    vec3 lin(vec3 c){ return pow(max(c,0.),vec3(2.2)); }
    void main(){
      vec3 c=texture2D(map,vUv).rgb; if(uFlat>.5){ gl_FragColor=vec4(lin(c),1.); return; }
      float dz=texture2D(tDepth,vUv).r, z=flmZ(dz); vec3 r=flmRay(vUv); float L=length(r); vec3 d=r/L;
      if(dz>.999995){                                            // obloha; para, dym a žiary bez hĺbky sa prenesú ako rozdiel oproti plochej farbe
        vec3 df=c-uBg; gl_FragColor=vec4(max(flmSky(d)+sign(df)*lin(abs(df))*mix(1.,.6,uNight),0.),1.); return; }
      vec3 dh=normalize(vec3(d.x,max(d.y,0.),d.z)), air=flmAir(dh);
      float f=smoothstep(uFog.x,uFog.y,z); vec3 ag=pow(air,vec3(1./2.2));
      c=c+f*(ag-uBg); vec3 o=lin(c); float mx=max(o.r,max(o.g,o.b)); o*=1./(1.+uNight*.45*mx);   // v noci žiarovky nepreplnia obraz
      float h=1.-exp(-max(z*L-25.,0.)*uHaze); o=mix(o,air,h*(1.-f)*.85);   // opar už v strednej vzdialenosti
      gl_FragColor=vec4(o,1.); }`,
    Object.assign({ map:{ value:F.rt.texture }, uBg:{ value:V() }, uFog:{ value:new THREE.Vector2(260,950) }, uFlat:{ value:0 }, uHaze:{ value:.0006 } },sky,pos));
  F.mBlur=filmPass(FILM_POS+`
    uniform sampler2D map; uniform mat4 uPrev, uBoxM; uniform vec3 uMove, uBox; uniform float uK, uSeed; uniform vec2 uRes;
    float rh(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
    float inBox(vec2 uv){ vec3 p=flmRay(uv)*flmZ(texture2D(tDepth,uv).r); vec3 q=abs((uBoxM*vec4(p,1.)).xyz); return step(q.x,uBox.x)*step(q.y,uBox.y)*step(q.z,uBox.z); }
    void main(){
      vec4 c0=texture2D(map,vUv); if(uK<=0. || inBox(vUv)>.5){ gl_FragColor=c0; return; }
      vec3 p=flmRay(vUv)*min(flmZ(texture2D(tDepth,vUv).r),3000.);
      vec4 q=uPrev*vec4(p+uMove,1.); vec2 v=(vUv-(q.xy/q.w*.5+.5))*uK; if(q.w<=.01) v=vec2(0.);
      float l=length(v*uRes); if(l<1.){ gl_FragColor=c0; return; } v*=min(1.,uRes.y*.026/l);
      float j=rh(gl_FragCoord.xy+uSeed*5.588)-.5; vec3 s=c0.rgb; float n=1.;
      for(int i=0;i<9;i++){ vec2 t=vUv+v*((float(i)+.5+j)/9.-.5); if(t.x<0.||t.y<0.||t.x>1.||t.y>1.) continue; float w=1.-inBox(t); s+=min(texture2D(map,t).rgb,vec3(20.))*w; n+=w; }
      gl_FragColor=vec4(s/n,1.); }`,
    Object.assign({ map:{ value:F.a.texture }, uPrev:{ value:new THREE.Matrix4() }, uBoxM:{ value:new THREE.Matrix4() }, uMove:{ value:V() }, uBox:{ value:V() }, uK:{ value:0 }, uSeed:{ value:0 }, uRes:{ value:new THREE.Vector2(w,h) } },pos));
  F.mCkp=filmPass(`uniform sampler2D map, tC;
    void main(){ vec4 k=texture2D(tC,vUv); vec3 c=pow(max(k.rgb/max(k.a,1e-3),0.),vec3(2.2)); gl_FragColor=vec4(mix(texture2D(map,vUv).rgb,c,clamp(k.a,0.,1.)),1.); }`,{ map:{ value:null }, tC:{ value:F.rt.texture } });
  F.mDown=filmPass(`uniform sampler2D map; uniform vec2 uP; uniform float uT;
    vec3 g(vec2 o){ vec3 c=min(texture2D(map,vUv+o*uP).rgb,vec3(40.)); if(uT<=0.) return c; float l=max(c.r,max(c.g,c.b)); return c*max(l-uT,0.)/max(l,1e-4)/(1.+l*.06); }
    void main(){ gl_FragColor=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.18+g(vec2(0.))*.28,1.); }`,
    { map:{ value:null }, uP:{ value:new THREE.Vector2() }, uT:{ value:0 } });
  F.mUp=filmPass(`uniform sampler2D map, tHi; uniform vec2 uP; uniform float uW;
    void main(){ vec3 s=vec3(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float w=(i==0? 2. : 1.)*(j==0? 2. : 1.); s+=texture2D(map,vUv+vec2(float(i),float(j))*uP).rgb*w; }
      gl_FragColor=vec4(texture2D(tHi,vUv).rgb+s/16.*uW,1.); }`, { map:{ value:null }, tHi:{ value:null }, uP:{ value:new THREE.Vector2() }, uW:{ value:1 } });
  // lúče: jas oblohy okolo slnka roztiahnutý od slnka (stromy a domy v ceste ich prerušia)
  F.mRay=filmPass(`uniform sampler2D map, tDepth; uniform vec2 uS; uniform float uAsp, uFirst, uStep;
    vec3 g(vec2 t){ if(t.x<0.||t.y<0.||t.x>1.||t.y>1.) return vec3(0.); vec3 c=texture2D(map,t).rgb; if(uFirst<.5) return c;
      float k=step(.999995,texture2D(tDepth,t).r), q=length((t-uS)*vec2(uAsp,1.)); return min(c,vec3(4.))*k*smoothstep(.55,.0,q); }
    void main(){ vec2 v=(uS-vUv)*uStep; vec3 s=vec3(0.); float w=1., n=0.; for(int i=0;i<10;i++){ s+=g(vUv+v*float(i))*w; n+=w; w*=.93; } gl_FragColor=vec4(s/n,1.); }`,
    { map:{ value:null }, tDepth:pos.tDepth, uS:{ value:new THREE.Vector2() }, uAsp:{ value:1.7 }, uFirst:{ value:1 }, uStep:{ value:.05 } });
  F.mOut=filmPass(`uniform sampler2D map, tBloom, tRay; uniform float uExp, uBl, uRay, uSeed, uNight, uDusk; uniform vec3 uRayC;
    float rh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec3 aces(vec3 x){ return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){
      vec3 c=texture2D(map,vUv).rgb+texture2D(tBloom,vUv).rgb*uBl+texture2D(tRay,vUv).rgb*uRayC*uRay;
      vec2 q=(vUv-.5)*vec2(1.,.85); c*=1.-.75*dot(q,q);
      c*=uExp; float l=dot(c,vec3(.2126,.7152,.0722));
      c=max(mix(vec3(l),c,1.12),0.);
      float gn=clamp((c.g-max(c.r,c.b))/max(c.g,1e-4),0.,1.); c=mix(c,vec3(c.g*.62+c.r*.30,c.g*.80,c.b*.75+c.g*.12),gn*.75);   // zeleň: z neónovej do olivovej
      c.g*=1.-.17*clamp((min(c.r,c.g)-c.b)/max(max(c.r,c.g),1e-4),0.,1.)*(1.-gn);                       // žltá: polia a okná do zlatej, nie do limetkovej
      c=mix(c*vec3(.94,1.,1.09),c*vec3(1.05,1.,.93),smoothstep(.02,.5,l));       // tiene chladnejšie, svetlá teplejšie
      c=pow(aces(c*.78),vec3(1./2.2));
      c+=(rh(gl_FragCoord.xy+uSeed)-.5)*.018;
      gl_FragColor=vec4(c,1.); }`,
    { map:{ value:null }, tBloom:{ value:null }, tRay:{ value:null }, uExp:{ value:1 }, uBl:{ value:.1 }, uRay:{ value:0 }, uRayC:{ value:V() }, uSeed:{ value:0 }, uNight:sky.uNight, uDusk:sky.uDusk });
  F.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),F.mOut); F.q.frustumCulled=false; F.qs=new THREE.Scene(); F.qs.add(F.q); F.qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  // skutočná kamera a hmla v okamihu kreslenia: ďaleký dohľad a satelit si ich menia len počas neho (satellite.js)
  const pr=scene.onBeforeRender, C=F.cap={ near:.5, far:2000, f0:260, f1:950, P:new THREE.Matrix4(), PI:new THREE.Matrix4(), bg:new THREE.Color() };
  scene.onBeforeRender=function(r,sc,cam){ pr.apply(this,arguments); if(!F.active || r.getRenderTarget()!==F.rt || cam!==camera) return;
    C.near=cam.near; C.far=cam.far; C.P.copy(cam.projectionMatrix); C.PI.copy(cam.projectionMatrixInverse); if(sc.fog){ C.f0=sc.fog.near; C.f1=sc.fog.far; C.bg.copy(sc.fog.color); } };
  F.w=0;
}
function filmSize(w,h){
  const F=FILM; F.w=w; F.h=h; F.rt.setSize(w,h); F.rt.depthTexture.image.width=w; F.rt.depthTexture.image.height=h; F.rt.depthTexture.needsUpdate=true; F.a.setSize(w,h); F.b.setSize(w,h);
  F.mip.forEach((m,i)=>m.forEach(r=>r.setSize(Math.max(2,w>>(i+1)),Math.max(2,h>>(i+1))))); F.ray.forEach(r=>r.setSize(w>>2,h>>2)); F.mBlur.uniforms.uRes.value.set(w,h);
}
function filmDraw(m,to){ const R=renderer, ac=R.autoClear; R.autoClear=false; FILM.q.material=m; R.setRenderTarget(to); R.render(FILM.qs,FILM.qc); R.autoClear=ac; }   // prekreslí sa celá plocha, čistiť netreba
// farby oblohy (lineárne): deň, súmrak, noc
const FILM_PAL={
  day:  { zen:[.10,.26,.62], hor:[.62,.76,.92], glow:[1.5,1.25,.90], cl:[1.55,1.50,1.42], cd:[.52,.60,.74], exp:1.15, haze:.00042, sun:1.28, hemi:.86 },
  dusk: { zen:[.10,.17,.38], hor:[.80,.50,.33], glow:[2.1,1.05,.42], cl:[1.35,.78,.50], cd:[.27,.24,.34], exp:1.25, haze:.0011, sun:1.9, hemi:.86 },
  night:{ zen:[.0025,.005,.014], hor:[.012,.018,.036], glow:[0,0,0], cl:[.020,.026,.042], cd:[.006,.009,.016], exp:1.35, haze:.0005, sun:1.9, hemi:1.75 } };
function filmMix(k,out){ const L=DN.L, S=DN.S*.9, d=FILM_PAL.day[k], u=FILM_PAL.dusk[k], n=FILM_PAL.night[k];
  if(typeof d==='number'){ const v=n+(d-n)*L; return v+(u-v)*S; }
  const a=d.map((q,i)=>{ const v=n[i]+(q-n[i])*L; return v+(u[i]-v)*S; }); return out.set(a[0],a[1],a[2]); }
const FILM_HID=[];   // nakreslená obloha (slniečko, obláčiky, hviezdy) sa skryje len počas kreslenia – podľa viditeľnosti slnka mieria rakety
function filmHide(o){ if(o && o.visible){ o.visible=false; FILM_HID.push(o); } }
function filmBegin(want){
  const F=FILM, on=F.on; F.uOn.value=on? 1 : 0; if(!on || !want){ F.active=false; return false; }
  retroCssSync(true);
  const sz=renderer.getDrawingBufferSize(F.sz||(F.sz=new THREE.Vector2()));
  if(!F.rt) filmBuild(sz.x,sz.y); if(F.w!==sz.x || F.h!==sz.y) filmSize(sz.x,sz.y);
  // tvrdšie slnko, chladnejšie tiene, slabšie reflektory (veľký rozsah jasu by nimi prepálil stromy a domy) – dnUpdate nastavuje svetlá každý snímok nanovo
  sun.intensity*=filmMix('sun'); hemi.intensity*=filmMix('hemi'); hemi.color.lerp(F.cold||(F.cold=new THREE.Color(0xa9c8f2)),.45*DN.L);
  if(DN.head) DN.head.intensity*=.42;
  filmHide(SKY.sun); SKY.clouds.forEach(filmHide); filmHide(DN.moon); if(DN.stars) DN.stars.forEach(filmHide);
  F.active=true; F.src=null; F.ck=false; renderer.setRenderTarget(F.rt); return true;
}
// svet je nakreslený: obloha, opar, rozmazanie a lúče – kým je v cieli hĺbka sveta
function filmWorld(){
  const F=FILM, C=F.cap, S=F.U.sky, P=F.U.pos, W=F.mWorld.uniforms, B=F.mBlur.uniforms, flat=STP.in || !scene.fog;
  for(const o of FILM_HID) o.visible=true; FILM_HID.length=0;
  F.calls=renderer.info.render.calls; F.tris=renderer.info.render.triangles;
  for(const [k,u] of [['zen','uZen'],['hor','uHor'],['glow','uGlow'],['cl','uCloud'],['cd','uCloudD']]) filmMix(k,S[u].value);
  const sa=Math.atan2(SKY.sunDir.x,SKY.sunDir.z); S.uSun.value.copy(SKY.sunDir).normalize(); S.uMoon.value.set(-Math.sin(sa)*.9,.42,-Math.cos(sa)*.9).normalize();
  S.uDay.value=DN.L; S.uNight.value=DN.N; S.uDusk.value=DN.S; S.uTime.value=SKY.t;
  P.uNF.value.set(C.near,C.far); P.uCR.value.setFromMatrix4(camera.matrixWorld); P.uPI.value.copy(C.PI);
  W.uBg.value.set(C.bg.r,C.bg.g,C.bg.b); W.uFog.value.set(C.f0,C.f1); W.uFlat.value=flat? 1 : 0; W.uHaze.value=filmMix('haze')*Math.min(1,950/C.f1);   // pri ďalekom dohľade redší opar
  filmDraw(F.mWorld,F.a); F.src=F.a;
  // rozmazanie: matica predošlého snímku bez posunu, posun kamery zvlášť (súradnice sú až 15 km od nuly)
  const vp=F.vp||(F.vp=new THREE.Matrix4()), rot=F.rot||(F.rot=new THREE.Matrix4()); rot.extractRotation(camera.matrixWorld).transpose(); vp.multiplyMatrices(C.P,rot);
  const c=camera.position, now=performance.now(), dt=Math.max(4,now-(F.now||now)); F.now=now;
  if(F.prev && F.blur>0 && !flat){ const mv=B.uMove.value.subVectors(c,F.pc), jump=mv.length()>25;
    let still=mv.length()<.002; if(still){ still=false; let q=0; for(let i=0;i<16;i++) q=Math.max(q,Math.abs(vp.elements[i]-F.prev.elements[i])); still=q<2e-4; }
    if(!jump && !still){
      const foot=typeof FOOT!=='undefined' && FOOT.on, g=foot? null : JET.on? ckpGroup() : carGroup, M=B.uBoxM.value;
      if(state==='dev' || (JET.on && CKP.last && ckpOn())) B.uBox.value.set(0,0,0);
      else if(g){ g.updateMatrixWorld(); F.im||(F.im=new THREE.Matrix4()); M.copy(g.matrixWorld).invert().multiply(F.im.makeTranslation(c.x,c.y,c.z)); const fly=JET.on || /^(b534|bf109|mi8)$/.test(carKey); B.uBox.value.set(fly? 10 : Math.max(CAR_HW,.5)+.25,fly? 6 : 3,fly? 14 : Math.max(CAR_HL,.9)+.25); }
      else { M.makeTranslation(c.x-car.x,c.y-car.y,c.z-car.z); B.uBox.value.set(1.2,2.4,1.2); }
      B.uPrev.value.copy(F.prev); B.uK.value=F.blur*Math.min(1,(1000/60)/dt)*.5; B.uSeed.value=(F.t++)%16; filmDraw(F.mBlur,F.b); F.src=F.b; } }
  (F.prev||(F.prev=new THREE.Matrix4())).copy(vp); (F.pc||(F.pc=new THREE.Vector3())).copy(c);
  // lúče od slnka, len keď je pred kamerou
  const v=(F.v||(F.v=new THREE.Vector3())).copy(S.uSun.value).applyMatrix4(rot); let ray=0;
  if(v.z<-.05 && !flat && S.uSun.value.y>-.05){ const e=C.P.elements, sx=v.x/-v.z*e[0]*.5+.5, sy=v.y/-v.z*e[5]*.5+.5, off=Math.max(Math.abs(sx-.5),Math.abs(sy-.5))-.5;
    ray=Math.max(0,1-Math.max(0,off)*2.2)*(1-DN.N); if(ray>0){ const R=F.mRay.uniforms; R.uS.value.set(sx,sy); R.uAsp.value=F.w/F.h;
      R.map.value=F.a.texture; R.uFirst.value=1; R.uStep.value=.075; filmDraw(F.mRay,F.ray[0]); R.map.value=F.ray[0].texture; R.uFirst.value=0; R.uStep.value=.012; filmDraw(F.mRay,F.ray[1]); } }
  F.rayK=ray;
}
// kabína (cockpit.js): svet sa dokončí a cieľ sa vyčistí na priehľadný
function filmCockpit(){
  const F=FILM; if(!F.active) return; filmWorld(); F.ck=true;
  const R=renderer, a=R.getClearAlpha(); R.getClearColor(F.cc||(F.cc=new THREE.Color())); R.setRenderTarget(F.rt); R.setClearColor(0,0); R.clear(); R.setClearColor(F.cc,a);
}
function filmEnd(){
  const F=FILM, O=F.mOut.uniforms; if(!F.src) filmWorld(); F.active=false;
  let src=F.src; if(F.ck){ const to=src===F.a? F.b : F.a; F.mCkp.uniforms.map.value=src.texture; filmDraw(F.mCkp,to); src=to; }
  // žiara
  const D=F.mDown.uniforms, U=F.mUp.uniforms, N=F.mip.length; let s=src;
  for(let i=0;i<N;i++){ D.map.value=s.texture; D.uP.value.set(1/s.width,1/s.height); D.uT.value=i? 0 : 1.0-.72*DN.N; filmDraw(F.mDown,F.mip[i][0]); s=F.mip[i][0]; }
  for(let i=N-2;i>=0;i--){ U.map.value=s.texture; U.tHi.value=F.mip[i][0].texture; U.uP.value.set(1/s.width,1/s.height); U.uW.value=1.0; filmDraw(F.mUp,F.mip[i][1]); s=F.mip[i][1]; }
  O.map.value=src.texture; O.tBloom.value=s.texture; O.tRay.value=F.ray[1].texture; O.uRay.value=F.rayK*(.22+.2*DN.S); O.uRayC.value.set(1,.93,.8);
  O.uExp.value=filmMix('exp'); O.uBl.value=.05+.05*DN.N; O.uSeed.value=(F.now/40|0)%64;
  filmDraw(F.mOut,null);
}
