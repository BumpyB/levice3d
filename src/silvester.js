'use strict';
// Levice 3D – silvestrovské efekty (slv*): výbuchy, rakety a streľba vyzerajú ako ohňostroj
/* Zapnú sa samé 31. decembra a 1. januára podľa kalendára zariadenia; ?silvester ich vynúti, ?silvester=0 vypne. Je to len obraz a zvuk,
   zásahy a škody počítajú zbrane rovnako ako inokedy. V historických misiách nie sú. Online vidí ohňostroj každý, komu je zapnutý.
   Všetky iskry sú jedna sieť bodov: dráhu počíta shader z miesta, rýchlosti a času vzniku, procesor zapíše iskru len raz pri výbuchu. */
const SLV={ on:false, t:0, n:0, i:0, a:1e9, b:-1, m:null, R:[], skyT:-1, hitT:-1, snd:{}, sT:{} };
const SLV_COL=[0xff3b3b,0xffc21f,0x39d353,0x3fa7ff,0xc45cff,0xff5fb0,0x35e0d0,0xff8a1f,0xffffff];
const _slV=new THREE.Vector3(), _slC=new THREE.Color(), _slD=new THREE.Color();
(function(){ const d=new Date(), q=/[?&]silvester(=0)?(?=&|$)/.exec(location.search); SLV.on= q? !q[1] : d.getMonth()===11 && d.getDate()===31 || d.getMonth()===0 && d.getDate()===1; })();
const SLV_VS=`attribute vec3 aV; attribute vec3 aC; attribute vec4 aT; uniform float uT; uniform float uH; varying vec4 vC;
void main(){ float t=uT-aT.x, L=aT.y; if(t<0. || t>=L || L<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; vC=vec4(0.); return; }
  float d=(1.-exp(-1.7*t))/1.7, g=abs(aT.w), u=t/L; vec3 p=position+aV*d; p.y-=g*(t-d)/1.7; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m;
  gl_PointSize=clamp(aT.z*uH*projectionMatrix[1][1]/max(1.,-m.z),2.2,80.); float a=1.-u*u; if(aT.w<0.) a*=.35+.65*step(.45,fract(sin(floor(t*22.)*12.9+position.x*7.+aV.x*31.)*43758.5)); vC=vec4(aC,a); }`;
const SLV_FS=`uniform float uD; varying vec4 vC;
void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float c=smoothstep(.55,0.,d), a=min(1.,c*1.25+(1.-d)*(1.-d)*.6)*vC.a; gl_FragColor=vec4(mix(vC.rgb,vec3(1.),c*mix(.42,.12,uD))*a,a*uD); }`;
function slvOn(){ return SLV.on && !HIST_ON(); }
function slvInit(){
  const N=SLV.n=IS_TOUCH? 4000 : 18000, g=new THREE.BufferGeometry(); for(const [k,s] of [['position',3],['aV',3],['aC',3],['aT',4]]) g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(N*s),s).setUsage(THREE.DynamicDrawUsage));
  const m=new THREE.ShaderMaterial({ uniforms:{ uT:{ value:0 }, uH:{ value:500 }, uD:{ value:1 } }, vertexShader:SLV_VS, fragmentShader:SLV_FS, transparent:true, depthWrite:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor }); m.userData.glow=true;
  SLV.m=new THREE.Points(g,m); SLV.m.frustumCulled=false; SLV.m.name='ohňostroj'; SLV.m.userData.sat=true; SLV.m.renderOrder=9; scene.add(SLV.m);
}
// jedna iskra; dl = oneskorenie vzniku (s), g = tiaž (záporná = bliká)
function slvStar(x, y, z, vx, vy, vz, col, L, s, g, dl){
  if(!SLV.m) slvInit(); const i=SLV.i, A=SLV.m.geometry.attributes; SLV.i=(i+1)%SLV.n; SLV.a=Math.min(SLV.a,i); SLV.b=Math.max(SLV.b,i);
  A.position.setXYZ(i,x,y,z); A.aV.setXYZ(i,vx,vy,vz); A.aC.setXYZ(i,col.r,col.g,col.b); A.aT.setXYZW(i,SLV.t+(dl||0),L,s,g===undefined? 9 : g);
}
function slvPick(){ return SLV_COL[Math.random()*SLV_COL.length|0]; }
// rozprsk v bode: k = veľkosť, up = len nahor (výbuch na zemi)
function slvBurst(x, y, z, k, up){
  const far=Math.hypot(x-camera.position.x,y-camera.position.y,z-camera.position.z); if(far>3500) return; const r=Math.random(), kind= k<.3? 0 : r<.4? 0 : r<.58? 1 : r<.8? 2 : 3, T=IS_TOUCH? 3 : 7;      // guľa, prstenec, zlatá vŕba, praskajúca guľa
  const n=Math.round((IS_TOUCH? 34 : 80)*Math.min(1.5,.25+k)), V=34*Math.sqrt(k)+6, a0=Math.random()*6.3, tl=Math.random()*1.2; _slC.setHex(kind===2? 0xffb84a : slvPick()); _slD.setHex(kind===2? 0xffe0a0 : slvPick());
  for(let i=0;i<n;i++){ const c=1-2*(i+.5)/n, s=Math.sqrt(1-c*c), a=i*2.39996+a0; let dx=s*Math.cos(a), dy=c, dz=s*Math.sin(a), v=V*(.88+Math.random()*.2);
    if(kind===1 && i<n*.7){ const q=i/(n*.7)*6.2832; dx=Math.cos(q); dy=Math.sin(q)*Math.sin(tl); dz=Math.sin(q)*Math.cos(tl); v=V*1.05; } else if(kind===1) v=V*.45; else if(i%3===0) v*=.6;
    if(up) dy=Math.abs(dy)*1.15+.1; const L=(kind===2? 3.4 : 2.3)*(.8+Math.random()*.4)*(.6+.4*Math.min(1.4,k)), S=(1.5+k*1.1)*(up? .8 : 1), C= i%3===0? _slD : _slC, g= kind===3? -7 : kind===2? 10 : 7;
    for(let j=0;j<(k<.3? 1 : T);j++) slvStar(x,y,z,dx*v,dy*v,dz*v,C,L-j*.07,S*(1-j*.11),g,j*.055); }      // tá istá dráha o chvíľu neskôr = chvost iskry
  if(kind===3) for(let i=0;i<n*.8;i++){ const c=Math.random()*2-1, s=Math.sqrt(1-c*c), a=Math.random()*6.3, q=V*.5*Math.sqrt(Math.random()); slvStar(x+s*Math.cos(a)*q,y+(up? Math.abs(c) : c)*q,z+s*Math.sin(a)*q,0,0,0,_slD.setHex(0xfff2d0),.12,slvS(k),0,.9+Math.random()*.9); }
  slvSound(kind===3? 'crack' : 'pop',far,Math.min(1,.35+k*.5));
}
function slvS(k){ return 1.6+k; }
// raketa: vyletí, sype iskry a rozprskne sa
function slvRocket(x, y, z, vx, vy, vz, fuse, k){ if(SLV.R.length>24) return; SLV.R.push({ x, y, z, vx, vy, vz, t:fuse, k, e:0 }); slvSound('whis',Math.hypot(x-camera.position.x,z-camera.position.z),.5); }

/* ---------- háčiky zo zbraní ---------- */
// volá jetBoomStart – každý výbuch v hre
function slvBoom(p, k){
  if(!slvOn()) return; const h=p.y-groundH(p.x,p.z), low=h<12; slvBurst(p.x,p.y+(low? .6 : 0),p.z,Math.min(1.8,k),low); if(!low) return;
  const n=k<.5? (Math.random()<.4? 1 : 0) : Math.min(5,1+Math.round(k*2)); for(let i=0;i<n;i++) slvRocket(p.x,p.y+1,p.z,(Math.random()-.5)*26,48+Math.random()*26,(Math.random()-.5)*26,.85+Math.random()*.8,.7+Math.random()*.6);
}
// dopad obyčajnej strely
function slvHit(p, k){ if(!slvOn() || SLV.t-SLV.hitT<.03) return; SLV.hitT=SLV.t; const n=IS_TOUCH? 8 : 16; _slC.setHex(slvPick()); for(let i=0;i<n;i++){ const a=Math.random()*6.3, v=(4+Math.random()*7)*(k||1); slvStar(p.x,p.y+.1,p.z,Math.cos(a)*v,2+Math.random()*7,Math.sin(a)*v,_slC,0.45+Math.random()*.6,.42,i%2? -9 : 9); } }
// letiaca strela alebo raketa (každá snímka): raketa sype iskry, strela vypálená do neba sa po 180 m rozprskne; ďalej letí, zásah sa nemení
function slvFly(R, p, v, t, trail, dt){
  if(!slvOn()) return; if(!(R.slT<=t)) R.slB=false; R.slT=t;
  if(trail){ R.slE=(R.slE||0)-dt; if(R.slE<=0){ R.slE=.025; const q=()=>(Math.random()-.5)*5; for(let i=0;i<3;i++) slvStar(p.x,p.y,p.z,q(),q(),q(),_slC.setHex(i? 0xffc45a : slvPick()),.6+Math.random()*.7,.95,-5); } return; }
  if(R.slB || v.length()*t<180) return; R.slB=true; if(SLV.t-SLV.skyT<.11 || p.y-groundH(p.x,p.z)<35) return; SLV.skyT=SLV.t; slvBurst(p.x,p.y,p.z,.45+Math.random()*.3,false);
}
function slvTracer(R){ if(slvOn() && R.own!=='enemy') R.col=slvPick(); }
// pištoľ a samopal do neba: z hlavne vyletí malá raketa
function slvFoot(m, d){ if(slvOn() && d.y>.12) slvRocket(m.x,m.y,m.z,d.x*170,d.y*170,d.z*170,.55+Math.random()*.25,.45+Math.random()*.25); }

// volá loop
function slvUpdate(dt){
  SLV.t+=dt;
  for(let i=SLV.R.length-1;i>=0;i--){ const R=SLV.R[i], f=Math.exp(-.35*dt); R.t-=dt; R.vx*=f; R.vz*=f; R.vy=R.vy*f-9.81*dt; R.x+=R.vx*dt; R.y+=R.vy*dt; R.z+=R.vz*dt;
    if((R.e-=dt)<=0){ R.e=.018; for(let j=0;j<2;j++) slvStar(R.x,R.y,R.z,(Math.random()-.5)*3,-2-Math.random()*3,(Math.random()-.5)*3,_slC.setHex(j? 0xffd98a : 0xff9a3a),.45+Math.random()*.6,.95,-6); }
    if(R.t<=0 || R.y<groundH(R.x,R.z)){ SLV.R.splice(i,1); slvBurst(R.x,R.y,R.z,R.k,false); } }
  if(!SLV.m) return; const U=SLV.m.material.uniforms; SLV.m.visible=!HIST_ON(); U.uT.value=SLV.t; U.uH.value=renderer.domElement.height*.5; U.uD.value=1-.92*Math.min(1,DN.uNight.value);      // cez deň iskry zakrývajú oblohu, v noci žiaria
  if(SLV.b>=0){ const A=SLV.m.geometry.attributes; for(const k in A){ const q=A[k]; q.updateRange.offset=SLV.a*q.itemSize; q.updateRange.count=(SLV.b-SLV.a+1)*q.itemSize; q.needsUpdate=true; } SLV.a=1e9; SLV.b=-1; }
}
// syntetické zvuky: puknutie, praskanie, hvizd rakety; k poslucháčovi dorazia s oneskorením podľa vzdialenosti
function slvSound(kind, d, vol){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, now=c.currentTime, v=vol*Math.min(1,60/(d+50)); if(v<.02 || now-(SLV.sT[kind]||-1)<.07) return; SLV.sT[kind]=now;
  let b=SLV.snd[kind]; if(!b){ const L={ pop:.5, crack:1.5, whis:.8 }[kind], n=c.sampleRate*L|0; b=SLV.snd[kind]=c.createBuffer(1,n,c.sampleRate); const D=b.getChannelData(0); let l=0, e=0, ph=0;
    for(let i=0;i<n;i++){ const t=i/c.sampleRate, w=Math.random()*2-1; if(kind==='whis'){ ph+=6.2832*(1500+1500*t/L)/c.sampleRate; D[i]=(Math.sin(ph)*.35+w*.25)*Math.sin(Math.PI*t/L)*.5; continue; }
      l+=(w-l)*.3; D[i]=l*1.6*Math.exp(-t*11)*Math.min(1,i/30); if(kind==='crack'){ if(t>.35 && Math.random()<70/c.sampleRate) e=.5+Math.random()*.5; D[i]+=w*e*.6; e*=.985; } } }
  const s=c.createBufferSource(), g=c.createGain(); s.buffer=b; s.playbackRate.value=.85+Math.random()*.35; g.gain.value=v*(kind==='whis'? .22 : .8); s.connect(g); g.connect(audio.master); s.start(now+Math.min(4,d/343));
}
