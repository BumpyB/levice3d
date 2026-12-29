'use strict';
// Levice 3D – zima (voľba „Ročné obdobie" v menu, kláves Z): sneh na zemi, cestách, strechách a zaparkovaných autách, listnaté
// stromy bez lístia, padajúce vločky.
//  - Sneh dopĺňa shader do hotových materiálov (zimPatch), množstvo riadi jedna uniforma ZIM.uSnow. Prepína sa za behu,
//    nič sa neprekresľuje ani neprekompiluje a v lete sa vetva preskočí.
//  - Stromy: druhá sada tvarov TREE_KIT – kmeň, hlavné konáre a prekrížené plochy s nakreslenými vetvičkami.
//  - Šmykľavé cesty: zimGrip pre fyziku auta (physics.js), hliadky idú pomalšie (police-units.js). Fontány na námestí netečú (square.js).
//  - Množstvo snehu, odhrnutie ciest a hodnoty priľnavosti sú odhad.
// Bez voľby hráča rozhoduje kalendár: december až február zima. ?zima / ?leto prebije voľbu bez zápisu.
const ZIM={ on:false, uSnow:{ value:0 }, seen:new WeakSet(), only:[], kits:null, tex:null, fall:null, t:0 };
ZIM.on=LV.zima;   // rozhoduje loadVideoSeason (load-video.js), lebo podľa obdobia sa vyberajú už zábery pri načítaní
const ZIM_NAMES=[['leto','Leto','zelené stromy a tráva'],['zima','Zima','sneh, šmykľavé cesty a stromy bez lístia']];
function zimSet(on){
  ZIM.on=LV.zima=!!on; menuMusicSeason(); musicSeason(); try{ localStorage.setItem('levice3dSezona',on? 'zima' : 'leto'); }catch(e){}
  for(const o of ZIM.only) o.visible=ZIM.on;
  zimTrees(); hpkSeason(); zimPickSync();
}
function zimPickSync(){ for(const b of document.querySelectorAll('.zimPick button')) b.classList.toggle('sel',(b.dataset.s==='zima')===ZIM.on); }
function buildZimPick(){   // tlačidlá v hlavnom menu aj pri výbere miesta
  for(const box of document.querySelectorAll('.zimPick')){ box.innerHTML='';
    for(const [k,label,info] of ZIM_NAMES){ const b=document.createElement('button'); b.type='button'; b.dataset.s=k; b.title=info; b.innerHTML='<b>'+label+'</b>';
      b.addEventListener('click',e=>{ e.stopPropagation(); zimSet(k==='zima'); }); box.appendChild(b); } }
  zimPickSync();
}

/* ---------- sneh v shaderoch ---------- */
// druhy: G terén, S ulica (streets.js), P spevnená plocha, R strechy a stavby, T stromy, F plocha lesa zďaleka, A satelitný terén, C zaparkované autá, V vlaky (poloha v súradniciach vozňa, inak by vzor snehu po idúcom vlaku plával)
// c = farba povrchu, up = zvislá zložka normály, P = poloha vo svete, n1 a n2 = hrubý a jemný šum
const ZIM_GLSL={
  G:`float lum=dot(c,vec3(.33)), sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
    float n3=texture2D(uZimN,vZim.zx/163.).g, cov=mix(.80,1.,smoothstep(.22,.46,n1*.35+n2*.3+n3*.5-.08));
    cov*=1.-smoothstep(.10,.22,c.b-c.r);                                    // voda nakreslená v textúre
    cov*=1.-.6*(1.-smoothstep(.03,.07,sat))*(1.-smoothstep(.56,.66,lum));     // cesty nakreslené v textúre vzdialených dlaždíc
    c=mix(c*.8,snow*(.90+.16*smoothstep(.2,.7,lum)),cov*smoothstep(.45,.75,up));`,
  S:`float k=floor(vSf.w+.5), la=abs(vSf.x), e=vSf.z-la, nz=n2*.6+n1*.4, side=1.-smoothstep(2.4,3.6,vSf.z), cov=.35*smoothstep(.45,.7,nz);
    if(k==1. || k==8.){                                                       // vozovka: mokré koľaje, sneh pri kraji a medzi nimi
      float ln=abs(la-vSf.z*.5), rut=smoothstep(.22,.6,abs(ln-.78)+(nz-.5)*.7);
      cov=max(smoothstep(.95,.1,e+(nz-.5)*1.1)*.95,rut*(.16+.5*side)*smoothstep(.3,.62,nz)); c*=.80; }
    else if(k==4.) cov=smoothstep(.12,.42,abs(la-.78)+(nz-.5)*.5)*.95;       // poľná cesta: dve koľaje
    else if(k==3.) cov=.35+.6*smoothstep(.35,.6,nz);
    else if(k==6. || k==2.) cov=.25+.65*smoothstep(.36,.62,nz);               // ušliapaný chodník
    else if(k==5.) cov=.30*smoothstep(.42,.66,nz);                            // čiary ostávajú čitateľné
    else if(k==9.) cov=.75*smoothstep(.3,.5,nz);
    c=mix(c,snow*(.90+.1*n2),cov);`,
  P:`float gn=smoothstep(.015,.06,c.g-max(c.r,c.b)), nz=n1*.55+n2*.45;       // tráva zapadaná, betón a dlažba odhrnuté
    c=mix(c*.86,snow,mix(.12+.62*smoothstep(.42,.66,nz),.95,gn)*smoothstep(.6,.9,up));`,
  R:`c=mix(c,snow*(.94+.1*n2),smoothstep(.28,.50,up+(n1-.5)*.18)*.97);`,
  C:`c=mix(c,snow,smoothstep(.50,.78,up+(n2-.5)*.3)*.96);`,
  V:`float gl=min(distance(vColor.rgb,vec3(.114,.149,.180)),distance(vColor.rgb,vec3(.200,.259,.306))), y=vZim.y;       // TC.dark a TC.glass: sklá ostanú čisté
    float cov=smoothstep(.34,.60,up+(n2-.5)*.3)*.96, low=smoothstep(1.5,.35,y)*smoothstep(.36,.62,n2*.6+n1*.4)*.62;                    // strecha a náklad; zvírený sneh na podvozku a spodku skrine
    c=mix(c,snow,max(cov,low)*smoothstep(.02,.06,gl));`,
  F:`c=mix(vec3(.54,.51,.49)*(.7+.6*n1),snow,.42*smoothstep(.40,.62,n2)*smoothstep(.2,.7,up)+.10);`,
  A:`float lum=dot(c,vec3(.33)); c=mix(mix(c,vec3(lum)*vec3(1.05,1.,.98),.7),snow,.88*smoothstep(.20,.46,lum+(n1-.5)*.12)+.06);`,
  T:`if(vLf.w>1.5) c=mix(vec3(dot(tw.rgb,vec3(.333))),tw.rgb,.45)*(.70+.35*n1);                                      // vetvičky s vlastnou farbou
    else if(vLf.w>.5) c=mix(vec3(.34,.315,.295)*(.7+.6*dot(c,vec3(.8))),snow,smoothstep(.45,.8,up)*.9);
    else c=mix(c*.8,snow,smoothstep(.12,.55,up+(texture2D(uSt,vLf.xy*.33).g+texture2D(uSt,vLf.zy*.33+.3).g-1.)*.9)*.88);`
};
function zimInject(sh,kind){
  const uv=kind==='V'? 'zy+vZim.xx*.7' : 'xz';       // boky vlaku sú zvislé, šum im treba aj podľa výšky
  sh.uniforms.uSnow=ZIM.uSnow; sh.uniforms.uZimN={ value:stTexture() };
  sh.vertexShader='varying vec4 vZim;\n'+(kind==='T'? 'attribute vec2 aTw; varying vec2 vTw;\n' : '')+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  { vec4 zp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    zp=instanceMatrix*zp;
  #endif
    vZim=vec4(${kind==='V'? 'position' : '(modelMatrix*zp).xyz'},dot(normalize(transformedNormal),viewMatrix[1].xyz)); ${kind==='T'? 'vTw=aTw;' : ''} }`);
  if(kind==='T') sh.uniforms.uTw={ value:zimTwigTex() };
  sh.fragmentShader='uniform float uSnow; uniform sampler2D uZimN; varying vec4 vZim;\n'+(kind==='T'? 'uniform sampler2D uTw; varying vec2 vTw;\n' : '')
    +sh.fragmentShader.replace('#include <alphatest_fragment>',`${kind==='T'? `vec4 tw=vec4(0.);
  if(vLf.w>1.5){ tw=texture2D(uTw,vTw); if(tw.a<mix(.40,.20,smoothstep(25.,220.,length(vViewPosition)))) discard; }   // zďaleka vetvičky splynú do závoja, preto nižší prah` : ''}
  if(uSnow>.01){ float up=vZim.w;
  #if defined(DOUBLE_SIDED) && __VERSION__ >= 300
    { vec3 fn=cross(dFdx(vZim.xyz),dFdy(vZim.xyz)); fn*=sign(dot(fn,cameraPosition-vZim.xyz)); up=fn.y/max(length(fn),1e-9); }   // viditeľná strana plochy: pri obojstranných sieťach nesedí poradie vrcholov s normálou
  #elif defined(DOUBLE_SIDED)
    if(!gl_FrontFacing) up=-up;
  #endif
    float n1=texture2D(uZimN,(vZim.${uv})/19.).g, n2=texture2D(uZimN,(vZim.${uv})/3.7).g; vec3 c=diffuseColor.rgb, snow=vec3(.83,.86,.90)*(.95+.10*texture2D(uZimN,(vZim.${uv})/1.3).r);
    ${ZIM_GLSL[kind]}
    diffuseColor.rgb=mix(diffuseColor.rgb,c,uSnow); }
  #include <alphatest_fragment>`);
  if(kind==='T') sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(vLf.w>1.5) normal=normalize(viewMatrix[1].xyz*.8+vec3(0.,0.,.6));');   // plochy s vetvičkami nesmú blikať podľa natočenia
}
// doplní sneh do materiálu; pôvodný onBeforeCompile ostáva
function zimPatch(m,kind){
  if(!m || ZIM.seen.has(m)) return m; ZIM.seen.add(m);
  const own=Object.prototype.hasOwnProperty, prev=own.call(m,'onBeforeCompile')? m.onBeforeCompile : null, pk=own.call(m,'customProgramCacheKey')? m.customProgramCacheKey : null;
  m.onBeforeCompile=(sh,r)=>{ if(prev) prev(sh,r); zimInject(sh,kind); };
  m.customProgramCacheKey=()=>'zima'+kind+'|'+(pk? pk() : prev? prev.toString() : '');   // three.js inak porovnáva len text funkcie, ktorý je pre všetky druhy rovnaký
  m.needsUpdate=true; return m;
}
// hotové pevné stavby: všetko nepriehľadné, čo neosvetľuje samo seba; postavy (prsMat) nie
function zimPatchTree(root){
  root.traverse(o=>{ if(!o.isMesh) return; for(const m of [].concat(o.material)){
    if(!m || m===prsMat() || m===PRS.skMat || m.transparent || m.userData.glow || !(m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial)) continue;
    const side=Object.keys(STATIC_FLAT).find(k=>STATIC_FLAT[k]===m);           // spoločný materiál „farba vrcholov" majú aj postavy a vozidlá – stavby dostanú vlastnú kópiu
    if(side!==undefined){ const F=ZIM.flat||(ZIM.flat={}); if(!F[side]){ F[side]=m.clone(); F[side].name='farba vrcholov so snehom'; F[side].userData={ shared:true }; } o.material=F[side]; zimPatch(F[side],'R'); continue; }
    zimPatch(m,m.polygonOffset? 'P' : 'R'); } });
}
// jeden zaparkovaný stroj z modelu, ktorý inde jazdí: vlastné kópie materiálov so snehom (jazdiace ostanú čisté)
function zimOwnTree(root){
  const own=new Map(); root.traverse(o=>{ if(!o.isMesh || Array.isArray(o.material)) return; const m=o.material; if(m.transparent || m.userData.glow || !(m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
    if(!own.has(m)) own.set(m,zimPatch(m.clone(),'R')); o.material=own.get(m); }); return root;
}
// vrstva snehu na stojacom stroji: pohľad zhora sa zapíše do mriežky výšok a na súvislé plochy sa položí vankúš, ku krajom tenší.
// Vracia sieť v súradniciach stroja; vidno ju len v zime (ZIM.only prepína zimSet).
function zimSnowCap(root, thick){
  root.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(), M=new THREE.Matrix4(), S=.07, T=[]; let x0=1e9, x1=-1e9, z0=1e9, z1=-1e9;
  root.traverse(o=>{ if(!o.isMesh || !o.visible || !o.geometry.attributes.position || !o.material || o.material.userData && o.material.userData.glow) return; const p=o.geometry.attributes.position, ix=o.geometry.index, n=ix? ix.count : p.count, v=new THREE.Vector3(); M.multiplyMatrices(inv,o.matrixWorld);
    for(let i=0;i<n;i+=3){ const t=[]; for(let k=0;k<3;k++){ v.fromBufferAttribute(p,ix? ix.getX(i+k) : i+k).applyMatrix4(M); t.push(v.x,v.y,v.z); x0=Math.min(x0,v.x); x1=Math.max(x1,v.x); z0=Math.min(z0,v.z); z1=Math.max(z1,v.z); } T.push(t); } });
  x0-=S*2; z0-=S*2; const W=Math.ceil((x1-x0)/S)+3, H=Math.ceil((z1-z0)/S)+3, h=new Float32Array(W*H).fill(-1), up=new Float32Array(W*H);
  for(const [ax,ay,az,bx,by,bz,cx,cy,cz] of T){ const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz); if(Math.abs(d)<1e-7) continue;
    const ux=bx-ax, uy=by-ay, uz=bz-az, wx=cx-ax, wy=cy-ay, wz=cz-az, ny=Math.abs(uz*wx-ux*wz)/(Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx)||1);
    const i0=Math.ceil((Math.min(ax,bx,cx)-x0)/S), i1=Math.floor((Math.max(ax,bx,cx)-x0)/S), j0=Math.ceil((Math.min(az,bz,cz)-z0)/S), j1=Math.floor((Math.max(az,bz,cz)-z0)/S);
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){ const x=x0+i*S, z=z0+j*S, a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d, b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d, c=1-a-b; if(a<-1e-4||b<-1e-4||c<-1e-4) continue; const y=a*ay+b*by+c*cy, q=j*W+i; if(y>h[q]){ h[q]=y; up[q]=ny; } } }
  // plocha drží sneh, keď nie je strmá a susedia sú v podobnej výške; e = vzdialenosť od kraja v bunkách
  const ok=q=>h[q]>.25 && up[q]>.5, e=new Float32Array(W*H), near=[1,-1,W,-W];
  for(let q=0;q<W*H;q++) e[q]=ok(q)? 9 : 0; for(let r=0;r<5;r++) for(let j=1;j<H-1;j++) for(let i=1;i<W-1;i++){ const q=j*W+i; if(!e[q]) continue; let m=9; for(const k of near) m=Math.min(m,e[q+k] && Math.abs(h[q+k]-h[q])<.12? e[q+k] : 0); e[q]=Math.min(e[q],m+1); }
  const P=[], I=[], id=new Int32Array(W*H*2).fill(-1), rnd=seededRnd(2412), nz=new Float32Array(W*H); for(let q=0;q<W*H;q++) nz[q]=rnd();
  const at=(q,lo)=>{ const k=q*2+lo; if(id[k]<0){ id[k]=P.length/3; const i=q%W, j=q/W|0, f=lo? -.03 : thick*(1-Math.pow(1-Math.min(1,e[q]/5),2.2))*(.88+.12*Math.sin(i*.31+j*.17)+.08*nz[q]); P.push(x0+i*S,h[q]+f,z0+j*S); } return id[k]; };
  const cell=(i,j)=>{ if(i<0||j<0||i>=W-1||j>=H-1) return false; const q=j*W+i, L=[q,q+1,q+W,q+W+1]; if(L.some(k=>!ok(k))) return false; const y=L.map(k=>h[k]); return Math.max(...y)-Math.min(...y)<.12; };
  for(let j=0;j<H-1;j++) for(let i=0;i<W-1;i++){ if(!cell(i,j)) continue; const q=j*W+i, a=at(q,0), b=at(q+1,0), c=at(q+W,0), d=at(q+W+1,0); I.push(a,c,b,b,c,d);
    const wall=(u,v)=>{ const A=at(u,0), B=at(v,0), C=at(u,1), D=at(v,1); I.push(A,B,C,B,D,C); };      // zvislý okraj vankúša
    if(!cell(i,j-1)) wall(q,q+1); if(!cell(i,j+1)) wall(q+W+1,q+W); if(!cell(i-1,j)) wall(q+W,q); if(!cell(i+1,j)) wall(q+1,q+W+1); }
  const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setIndex(I); G.computeVertexNormals();
  const m=new THREE.Mesh(G,new THREE.MeshLambertMaterial({ color:0xdfe5ec, side:THREE.DoubleSide })); m.name='sneh'; m.receiveShadow=true; m.visible=ZIM.on; ZIM.only.push(m); root.add(m); return m;
}
function zimBuild(fn){ const before=new Set(scene.children); fn(); for(const c of scene.children) if(!before.has(c)) zimPatchTree(c); }
// kopce na obzore (MeshBasic s farbou vo vrcholoch): bližšie zelené vrstvy vybelia, spodok vo farbe oblohy ostane
function zimPatchHorizon(m){
  m.onBeforeCompile=sh=>{ sh.uniforms.uSnow=ZIM.uSnow; sh.fragmentShader='uniform float uSnow;\n'+sh.fragmentShader.replace('#include <alphatest_fragment>',
    'diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*vec3(.74,.80,.86),uSnow*.9*clamp((.749-vColor.r)*6.,0.,1.));\n#include <alphatest_fragment>'); };
  m.customProgramCacheKey=()=>'zimaObzor'; return m;
}

/* ---------- holé stromy ---------- */
// vetvičky: štyri políčka 512 px – koruna A, koruna B, krík, topoľ; [x0, x1, y0, y1] v metroch modelu stromu
const ZIM_CELL=[[-3.3,3.3,1.9,8.5],[-3.3,3.3,1.9,8.5],[-1.5,1.5,-.05,1.95],[-2.3,2.3,3.4,25.4]];
function zimTwigTex(){
  if(ZIM.tex) return ZIM.tex;
  const N=512, cv=document.createElement('canvas'); cv.width=cv.height=N*2; const g=cv.getContext('2d',{ willReadFrequently:true }), rnd=seededRnd(1224);
  g.lineCap='round';
  ZIM_CELL.forEach(([x0,x1,y0,y1],ci)=>{
    const ox=(ci&1)*N, oy=(ci>>1)*N, sx=N/(x1-x0), sy=N/(y1-y0), sw=ci===3? 50 : Math.min(sx,sy), L=[];
    const inside=(x,y)=> ci===2? (x/1.35)**2+((y-.6)/1.2)**2<1 : ci===3? (x/1.9)**2+((y-14.5)/10.6)**2<1 : (x/3.05)**2+((y-5.4)/2.95)**2<1;
    // vetva: niekoľko lomených úsekov, z ktorých striedavo vybiehajú tenšie; a = odklon od zvislice
    const branch=(x,y,a,len,w,d)=>{ const n=d>2? 5 : d? 4 : 3, s=len/n; let sd=rnd()<.5? 1 : -1;
      for(let i=0;i<n;i++){ a+=(rnd()-.5)*.34-a*.05; const X=x+Math.sin(a)*s, Y=y+Math.cos(a)*s; if(i && !inside(X,Y)) return;
        const w1=w*(1-.75*(i+1)/n); L.push([x,y,X,Y,Math.max(.008,w*(1-.75*i/n))]); x=X; y=Y;
        if(d>0){ branch(x,y,a+sd*(.45+rnd()*.45),len*(.42+rnd()*.24),w1*.7,d-1); if(rnd()<.4) branch(x,y,a-sd*(.4+rnd()*.4),len*.38,w1*.6,d-1); }
        sd=-sd; } };
    if(ci<2){ for(let i=0;i<9;i++){ const h=2.2+i*.42, s=i%2? 1 : -1; branch(0,h,s*(1.05-.09*i)*(.85+rnd()*.3),2.9-i*.12,.085-.005*i,3); } branch(0,2,0,6.2,.13,3); }
    else if(ci===2) for(let i=0;i<13;i++) branch((i-6)*.05,0,(i-6)*.17+(rnd()-.5)*.2,1.75,.03,2);
    else { for(let i=0;i<58;i++){ const h=4+i*.33, s=i%2? 1 : -1; branch(0,h,s*(.30+rnd()*.24),3.6*(1-.45*i/58),.05,2); } branch(0,3.4,0,21.5,.16,1); }
    g.save(); g.beginPath(); g.rect(ox+3,oy+3,N-6,N-6); g.clip();
    const X=x=>ox+(x-x0)*sx, Y=y=>oy+(y1-y)*sy;
    for(const [ax,ay,bx,by,w] of L){ const t=60+rnd()*26|0; g.strokeStyle='rgb('+(t+14)+','+t+','+(t-8)+')'; g.lineWidth=Math.max(1.1,w*sw); g.beginPath(); g.moveTo(X(ax),Y(ay)); g.lineTo(X(bx),Y(by)); g.stroke(); }
    for(const [ax,ay,bx,by,w] of L){ const f=Math.abs((bx-ax)*sx)/Math.hypot((bx-ax)*sx,(by-ay)*sy); if(f<.42 || rnd()<.25) continue;   // sneh leží na vrchu šikmých vetiev
      const p=Math.max(1.1,w*sw); g.strokeStyle='rgba(222,228,236,'+(.5+.5*f).toFixed(2)+')'; g.lineWidth=Math.max(.9,p*.5); g.beginPath(); g.moveTo(X(ax),Y(ay)-p*.42); g.lineTo(X(bx),Y(by)-p*.42); g.stroke(); }
    g.restore(); });
  // DataTexture: prázdne body dostanú farbu vetiev, inak by okraje vetvičiek v zmenšeninách sčerneli
  const d=g.getImageData(0,0,N*2,N*2).data, D=new Uint8Array(d.length); D.set(d);
  for(let i=0;i<D.length;i+=4) if(D[i+3]<24){ D[i]=92; D[i+1]=80; D[i+2]=74; }
  const t=ZIM.tex=new THREE.DataTexture(D,N*2,N*2,THREE.RGBAFormat); t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true;
  t.anisotropy=Math.min(IS_TOUCH? 2 : 4,renderer.capabilities.getMaxAnisotropy()); t.needsUpdate=true; return t;
}
function zimKits(){   // volá buildTrees po postavení letných tvarov
  const S=TREE_KIT;
  const make=(o)=>{ const P=[], N=[], A=[], U=[];
    const tri=(a,b,c,n,tr,u)=>{ [a,b,c].forEach((p,i)=>{ P.push(p[0],p[1],p[2]); N.push(n[0],n[1],n[2]); A.push(tr); U.push(u? u[i][0] : 0,u? u[i][1] : 0); }); };
    const tube=(a,b,ra,rb,n)=>{ const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(), e=new THREE.Vector3(Math.abs(d.y)>.9? 1 : 0,Math.abs(d.y)>.9? 0 : 1,0).cross(d).normalize(), f=d.clone().cross(e);
      const pt=(c,r,k)=>{ const t=k/n*Math.PI*2, x=Math.cos(t), y=Math.sin(t); return [c[0]+(e.x*x+f.x*y)*r,c[1]+(e.y*x+f.y*y)*r,c[2]+(e.z*x+f.z*y)*r]; };
      for(let k=0;k<n;k++){ const t=(k+.5)/n*Math.PI*2, m=[e.x*Math.cos(t)+f.x*Math.sin(t),e.y*Math.cos(t)+f.y*Math.sin(t),e.z*Math.cos(t)+f.z*Math.sin(t)], p=pt(a,ra,k), q=pt(a,ra,k+1), r=pt(b,rb,k), s=pt(b,rb,k+1);
        tri(p,q,s,m,1); tri(p,s,r,m,1); } };
    const card=(ci,ang,flip)=>{ const [x0,x1,y0,y1]=ZIM_CELL[ci], c=Math.cos(ang), s=Math.sin(ang), u0=(ci&1)*.5+.002, v0=(ci>>1)*.5+.002, w=.496;
      const V=(x,y)=>[x*c,y,x*s], T=(x,y)=>[u0+w*(flip? (x1-x) : (x-x0))/(x1-x0),v0+w*(y1-y)/(y1-y0)], a=[x0,y0], b=[x1,y0], e=[x1,y1], f=[x0,y1];
      for(const [p,q,r] of [[a,b,e],[a,e,f]]){ tri(V(...p),V(...q),V(...r),[0,1,0],2,[T(...p),T(...q),T(...r)]); tri(V(...p),V(...r),V(...q),[0,1,0],2,[T(...p),T(...r),T(...q)]); } };   // obojstranne – materiál kreslí len líca
    o(tube,card);
    const g=new THREE.BufferGeometry(); for(const [k,a,n] of [['position',P,3],['normal',N,3],['aTr',A,1],['aTw',U,2]]) g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));
    g.computeBoundingSphere(); g.userData.shared=true; return g; };
  const boughs=(tube,n,sub,sides)=>{ for(let i=0;i<n;i++){ const az=i*2.4, h=2.3+i*(2.6/n), r=1.75-.09*i, a=[0,h,0], b=[Math.cos(az)*r,h+1.25+.12*i,Math.sin(az)*r]; tube(a,b,.095,.045,sides);
    for(let k=0;k<sub;k++){ const q=az+(k? -.75 : .6), m=[b[0]*.62,a[1]+(b[1]-a[1])*.62,b[2]*.62], s=k? m : b; tube(s,[s[0]+Math.cos(q)*.85,s[1]+.85+.2*k,s[2]+Math.sin(q)*.85],.045,.018,3); } } };
  const crown=(sides,n,sub,cards)=>make((tube,card)=>{ tube([0,0,0],[0,3.2,0],.26,.17,sides); tube([0,3.2,0],[.12,6.1,.05],.17,.05,sides); boughs(tube,n,sub,3); for(let i=0;i<cards;i++) card(i%2,i*Math.PI/cards,i===2); });
  const poplar=(sides,cards)=>make((tube,card)=>{ tube([0,0,0],[0,9,0],.34,.24,sides); tube([0,9,0],[0,22,0],.24,.05,sides); for(let i=0;i<cards;i++) card(3,i*Math.PI/cards,i===1); });
  const bush=cards=>make((tube,card)=>{ for(let i=0;i<cards;i++) card(2,i*Math.PI/cards,i===1); });
  const W={ crown:crown(4,5,0,3), bush:bush(3), poplar:poplar(4,3), cone:S.cone, leafMat:S.leafMat };
  W.near=IS_TOUCH? W : { crown:crown(6,7,2,3), bush:W.bush, poplar:poplar(6,3), cone:S.near.cone };
  W.low={ crown:crown(3,0,0,2), bush:bush(2), poplar:poplar(3,2), cone:S.low.cone };
  // tieň vrhajú len konáre (plocha s vetvičkami by do tieňovej mapy išla ako plný štvorec), hrubšie, aby ich mapa zachytila
  W.shadow={ crown:make(tube=>{ tube([0,0,0],[0,3.2,0],.28,.2,4); tube([0,3.2,0],[.12,7.2,.05],.2,.08,3); boughs(tube,8,2,3); }), poplar:make(tube=>{ tube([0,0,0],[0,22,0],.36,.1,4); for(let i=0;i<14;i++){ const a=i*2.4, h=5+i*1.1; tube([0,h,0],[Math.cos(a)*1.1,h+3,Math.sin(a)*1.1],.1,.05,3); } }),
    bush:make(tube=>{ for(let i=0;i<7;i++){ const a=i*2.4; tube([0,0,0],[Math.cos(a)*.8,1.2,Math.sin(a)*.8],.05,.04,3); } }), cone:S.cone };
  S.shadow=S; for(const K of [S,S.near,S.low]) for(const k of ['crown','cone','bush','poplar']){ const g=K[k]; if(!g.attributes.aTw) g.setAttribute('aTw',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2)); }
  ZIM.kits={ leto:S, zima:W }; zimPatch(S.leafMat,'T'); TREE_KIT=ZIM.on? W : S;
}
// výmena tvarov stromov na postavených dlaždiciach
function zimTrees(){
  if(!ZIM.kits) return; const K=TREE_KIT=ZIM.on? ZIM.kits.zima : ZIM.kits.leto;
  for(const g of TREE_SH.grps){ const lv=g.userData.lodT, k=lv===2? K.low : lv===0? K.near : K; for(const [n,im] of g.userData.treeSh) im.geometry=k[n]; }
  if(TREE_SH.im) for(const n in TREE_SH.im) TREE_SH.im[n].geometry=K.shadow[n]; TREE_SH.dirty=true;
}

/* ---------- šmykľavé cesty ---------- */
// násobky a stropy pre physics(): side = tlmenie bočného šmyku, brake = brzdy, acc = najväčší záber kolies (m/s²), alat = bočné zrýchlenie zo zatáčania (m/s²)
const ZIM_DRY={ side:1, brake:1, acc:1e9, alat:CAR_STEER_ALAT }, ZIM_ROAD={ side:.22, brake:.48, acc:3.6, alat:19 }, ZIM_SNOW={ side:.28, brake:.42, acc:3, alat:16 };
function zimGrip(onRoad){ return !ZIM.on || STP.in? ZIM_DRY : onRoad? ZIM_ROAD : ZIM_SNOW; }

/* ---------- padajúce vločky: kocka bodov okolo kamery, ktorá sa opakuje – pri jazde sa vločky míňajú, nejdú s kamerou ---------- */
const ZIM_BOX=44;
function zimFallInit(){
  const n=IS_TOUCH? 1600 : 8000, P=new Float32Array(n*3), S=new Float32Array(n*2), rnd=seededRnd(77);
  for(let i=0;i<n;i++){ P[i*3]=rnd()*ZIM_BOX; P[i*3+1]=rnd()*ZIM_BOX; P[i*3+2]=rnd()*ZIM_BOX; S[i*2]=rnd(); S[i*2+1]=rnd(); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('aS',new THREE.BufferAttribute(S,2));
  const m=new THREE.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{ uOff:{ value:new THREE.Vector3() }, uT:{ value:0 }, uH:{ value:720 }, uCol:{ value:new THREE.Color(1,1,1) } },
    vertexShader:`attribute vec2 aS; uniform vec3 uOff; uniform float uT, uH; varying float vA;
      void main(){ vec3 p=position; p.x+=sin(uT*(.7+aS.x)+aS.y*40.)*.5; p.z+=cos(uT*(.6+aS.y)+aS.x*40.)*.5;
        p=mod(p+uOff,${ZIM_BOX}.)-${ZIM_BOX/2}.;
        vec4 mv=viewMatrix*vec4(p+cameraPosition,1.); gl_Position=projectionMatrix*mv; float d=length(mv.xyz);
        gl_PointSize=clamp(uH*projectionMatrix[1][1]*(.03+.045*aS.y)/max(d,.1),1.,14.); vA=smoothstep(1.2,3.,d)*(1.-smoothstep(14.,${ZIM_BOX/2}.,d))*.9; }`,
    fragmentShader:`uniform vec3 uCol; varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(uCol,vA*smoothstep(.5,.15,r)); }` });
  m.userData.glow=true; const o=ZIM.fall=new THREE.Points(g,m); o.name='vločky'; o.frustumCulled=false; o.renderOrder=9; o.visible=false; scene.add(o);
}
// pred vykreslením (main.js, dev.js), po dnUpdate a po konečnej polohe kamery
function zimUpdate(dt){
  const Z=ZIM, inside=STP.in; Z.uSnow.value=Z.on && !inside? 1 : 0; if(!Z.fall) zimFallInit();
  const c=camera.position, hide=!Z.on || inside || c.y-groundH(c.x,c.z)>500 || zimCovered(c); Z.fall.visible=!hide;
  if(!Z.on) return;
  if(!inside) hemi.groundColor.lerp(Z.gnd||(Z.gnd=new THREE.Color(0xc4ccd8)),.55*DN.L);   // sneh odráža svetlo zdola
  if(hide) return; Z.t+=Math.min(.1,dt);
  const U=Z.fall.material.uniforms, B=ZIM_BOX, w=(v)=>((v%B)+B)%B;
  U.uOff.value.set(w(Z.t*.9-c.x),w(-Z.t*1.5-c.y),w(Z.t*.35-c.z)); U.uT.value=Z.t%1000; U.uH.value=renderer.domElement.height/2; const l=.30+.70*DN.L; U.uCol.value.setRGB(l*.98,l,l);
}
function zimCovered(c){ return typeof SAFE_HIDE!=='undefined' && !!SAFE_HIDE.cam; }   // kamera v garáži
