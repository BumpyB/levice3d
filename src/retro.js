'use strict';
// Levice 3D – retro filter „pohľadnica zo socializmu“ (podľa pohľadníc Levíc zo 70.–80. rokov od používateľa: sýte červené a oranžové,
// azúrové nebo, zažltnutá zeleň, vyblednuté tiene, zrno tlače). Len CSS nad plátnom hry – žiadny zásah do vykresľovania (rýchle):
//  - filter na #game: kontrast, sýtosť, teplý posun (sepia), modrá → azúrová (hue-rotate), mierne zjasnenie
//  - vrstvy nad plátnom (pod HUD): vyblednuté čierne (screen), teplý nádych (multiply), vineta, pohyblivé zrno (overlay)
// Vždy zapnutý – hráč ho prepnúť nemôže; vypnúť sa dá len v režime vývojára (tlačidlo Retro v paneli, DEV.retro(bool)).
// Mobil: CSS filter a prelínacie vrstvy skladá prehliadač v natívnom rozlíšení displeja (Razr 50: 2640×1080, 5 celoplošných priechodov
// každý snímok) – slabšia grafika to nestíha. Preto tam retro kreslí jeden priechod WebGL (retroBegin/retroEnd) v rozlíšení plátna
// s rovnakými maticami ako CSS filtre (Filter Effects). ?retrogl / ?retrocss vynúti spôsob (test na počítači).
const RETRO={ on:true, els:[], btn:null, gl:false, css:null, active:false, rt:null };
function retroInit(){
  const css=document.createElement('style'); css.textContent=`
    body.retro #game{ filter: contrast(1.08) saturate(1.75) sepia(.07) hue-rotate(-4deg) brightness(1.02); }
    .retroLayer{ position:fixed; inset:0; pointer-events:none; z-index:4; display:none; }
    body.retro .retroLayer{ display:block; }
    #retroFade{ background:rgb(40,48,52); mix-blend-mode:screen; opacity:.38; }
    #retroWarm{ background:rgb(255,214,160); mix-blend-mode:multiply; opacity:.22; }
    #retroVig{ background:radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 58%, rgba(60,34,10,.38) 100%); }
    #retroGrain{ mix-blend-mode:overlay; opacity:.06; background-size:192px 192px; animation:retroGrain .8s steps(4) infinite; }
    @keyframes retroGrain{ 0%{background-position:0 0} 25%{background-position:-61px 37px} 50%{background-position:43px -79px} 75%{background-position:-97px -23px} 100%{background-position:0 0} }
`;
  document.head.appendChild(css);
  // zrno: šum v sivých odtieňoch (overlay nechá stredné tóny, pridá zrnitosť)
  const g=document.createElement('canvas'); g.width=g.height=192; const c=g.getContext('2d'), im=c.createImageData(192,192);
  for(let i=0;i<im.data.length;i+=4){ const v=128+(Math.random()-.5)*100|0; im.data[i]=im.data[i+1]=im.data[i+2]=v; im.data[i+3]=255; }
  c.putImageData(im,0,0);
  for(const id of ['retroFade','retroWarm','retroVig','retroGrain']){ const e=document.createElement('div'); e.id=id; e.className='retroLayer'; document.body.appendChild(e); RETRO.els.push(e); }
  document.getElementById('retroGrain').style.backgroundImage='url('+g.toDataURL()+')';
  RETRO.gl=(IS_TOUCH || /[?&]retrogl/.test(location.search)) && !/[?&]retrocss/.test(location.search);
  retroSet(true, true);
}
function retroSet(on, quiet){
  RETRO.on=!!on; RETRO.css=null; retroCssSync(false);
  if(!quiet && typeof showMsg==='function') showMsg(RETRO.on? '🎞️ Retro filter – pohľadnica zo socializmu' : 'Retro filter vypnutý',1400);
}
// CSS retro zapnúť/vypnúť len pri zmene (na mobile je vypnuté, kým kreslí WebGL; výber vozidla a načítavanie ostávajú na CSS)
function retroCssSync(gl){
  const css=RETRO.on && !gl; if(css===RETRO.css) return;
  RETRO.css=css; document.body.classList.toggle('retro',css);
}
// matice CSS filtrov saturate(1.75), sepia(.07), hue-rotate(-4deg) podľa Filter Effects (riadky)
function retroMatrices(){
  const s=1.75, a=.07, h=-4*Math.PI/180, c=Math.cos(h), n=Math.sin(h);
  const sat=new THREE.Matrix3().set(.213+.787*s,.715-.715*s,.072-.072*s, .213-.213*s,.715+.285*s,.072-.072*s, .213-.213*s,.715-.715*s,.072+.928*s);
  const sep=new THREE.Matrix3().set(1-.607*a,.769*a,.189*a, .349*a,1-.314*a,.168*a, .272*a,.534*a,1-.869*a);
  const hue=new THREE.Matrix3().set(.213+c*.787-n*.213,.715-c*.715-n*.715,.072-c*.072+n*.928,
    .213-c*.213+n*.143,.715+c*.285+n*.140,.072-c*.072-n*.283, .213-c*.213-n*.787,.715-c*.715+n*.715,.072+c*.928+n*.072);
  return { sat, sep, hue };
}
function retroGlBuild(sz){
  const RT=renderer.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget? THREE.WebGLMultisampleRenderTarget : THREE.WebGLRenderTarget;
  RETRO.rt=new RT(sz.x,sz.y); if(RETRO.rt.samples!==undefined) RETRO.rt.samples=4;   // vyhladzovanie hrán ako na plátne
  const M=retroMatrices();
  RETRO.quadM=new THREE.ShaderMaterial({ depthTest:false, depthWrite:false,
    uniforms:{ map:{ value:RETRO.rt.texture }, mSat:{ value:M.sat }, mSep:{ value:M.sep }, mHue:{ value:M.hue }, pr:{ value:1 }, seed:{ value:0 } },
    vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:`uniform sampler2D map; uniform mat3 mSat, mSep, mHue; uniform float pr, seed; varying vec2 vUv;
      float rh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){
        vec3 c=texture2D(map,vUv).rgb;
        c=clamp(c*1.08-.04,0.,1.);                       // contrast(1.08)
        c=clamp(mSat*c,0.,1.); c=clamp(mSep*c,0.,1.); c=clamp(mHue*c,0.,1.);
        c=clamp(c*1.02,0.,1.);                           // brightness(1.02)
        c+=.38*vec3(40.,48.,52.)/255.*(1.-c);            // #retroFade: screen, priehľadnosť .38
        c*=1.-.22*(1.-vec3(255.,214.,160.)/255.);        // #retroWarm: multiply .22
        vec2 d=vec2((vUv.x-.5)/.5,(1.-vUv.y-.48)/.52);   // #retroVig: elipsa farthest-corner v 50 % 48 %
        float t=length(d)*.70710678; c=mix(c,vec3(60.,34.,10.)/255.,.38*clamp((t-.58)/.42,0.,1.));
        float g=(128.+(rh(floor(gl_FragCoord.xy/pr)+seed*vec2(61.,37.))-.5)*100.)/255.;   // #retroGrain: zrno po CSS pixeloch
        vec3 o=mix(2.*c*g,1.-2.*(1.-c)*(1.-g),step(.5,c)); c=mix(c,o,.06);   // overlay .06
        gl_FragColor=vec4(c,1.);
      }` });
  const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),RETRO.quadM); q.frustumCulled=false;
  RETRO.quadS=new THREE.Scene(); RETRO.quadS.add(q); RETRO.quadC=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
}
// pred vykreslením snímky (main.js, dev.js): want=false → tento snímok bez WebGL retra (CSS); true = kreslí sa do RETRO.rt
function retroBegin(want){
  if(filmBegin(want)) return;   // filmový obraz namiesto retra (film.js)
  const gl=RETRO.on && RETRO.gl && want; retroCssSync(gl); RETRO.active=gl;
  if(!gl) return;
  const sz=renderer.getDrawingBufferSize(RETRO.sz||(RETRO.sz=new THREE.Vector2()));
  if(!RETRO.rt) retroGlBuild(sz);
  if(RETRO.rt.width!==sz.x || RETRO.rt.height!==sz.y) RETRO.rt.setSize(sz.x,sz.y);
  renderer.setRenderTarget(RETRO.rt);
}
// cieľ, do ktorého sa kreslí hlavný obraz (satellite.js po vlastnom cieli vykreslenia)
function retroTarget(){ return FILM.active? FILM.rt : RETRO.active? RETRO.rt : null; }
function retroEnd(){
  if(FILM.active){ filmEnd(); return; }
  if(!RETRO.active) return; RETRO.active=false;
  renderer.setRenderTarget(null);
  const U=RETRO.quadM.uniforms; U.pr.value=renderer.getPixelRatio(); U.seed.value=Math.floor(performance.now()/200)%4;   // zrno sa posúva 5× za s ako v CSS
  renderer.render(RETRO.quadS,RETRO.quadC);
}
