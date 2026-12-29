'use strict';
// Levice 3D – Three.js scéna, 3D pásy ciest, čiar a koľají
/* ---------------- 5. Three.js scéna ---------------- */
let renderer, scene, camera, sun, hemi, carGroup, bodyGroup, wheels=[], skidMat;
const SKIDS=[]; const MAX_SKIDS=900;

function initThree(){
  renderer=new THREE.WebGLRenderer({ canvas:document.getElementById('game'), antialias:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, IS_TOUCH? 1.5 : 2));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=IS_TOUCH? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;   // mobil: PCF – mäkké tiene vzorkujú textúru tieňov oveľa viackrát na každý pixel
  scene=new THREE.Scene();
  const sky=0xbfd9e8; scene.background=new THREE.Color(sky); scene.fog=new THREE.Fog(sky,260,950);
  camera=new THREE.PerspectiveCamera(60, innerWidth/innerHeight, .5, 2000);
  camera.position.set(0,10,-18);
  hemi=new THREE.HemisphereLight(0xdfeaf5, 0x9a9080, .62); scene.add(hemi);
  sun=new THREE.DirectionalLight(0xfff2d8, .75);
  sun.position.set(60,90,40); sun.castShadow=true;
  sun.shadow.mapSize.setScalar(IS_TOUCH? 1024 : 2048); sun.shadow.bias=-0.0006;
  const sc=sun.shadow.camera, SR=IS_TOUCH? 60 : 90; sc.left=-SR; sc.right=SR; sc.top=SR; sc.bottom=-SR; sc.near=10; sc.far=400;   // mobil: menší výrez (menej vrhačov tieňa, ostrejšie) posunutý pred auto (updateCamera)
  scene.add(sun); scene.add(sun.target);
  window.addEventListener('resize', ()=>{
    camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight);
  });
}

// zem po dlaždiciach: každá má vlastnú textúru (OSM plochy, voda, dvory, tieňovaný reliéf) a sieť terénu
const GROUND_PPM=1.28;            // pixelov na meter (dlaždica 400 m = 512 px)
const GROUND_GC={ park:'#7dac5a', garden:'#84b05f', village_green:'#86b35f', recreation_ground:'#88b462', grass:'#8bb866', meadow:'#9cbd71',
  cemetery:'#8da37b', allotments:'#98b26a', farmland:'#c8bd84', vineyard:'#a8ae6e', plant_nursery:'#8fb062',
  grassland:'#97b86c', wetland:'#86a878', farmyard:'#b9b08e', quarry:'#bdb39c', residential:'#93ab73', industrial:'#a3a58e' };
// tieňovaný reliéf dlaždice (svetlo zo severozápadu) z výšok terénu po 8 m – plátno 51×51
function tileShade(t, strength){
  const N=51, S=TILE_SIZE/(N-1), cv=document.createElement('canvas'); cv.width=cv.height=N;
  const g=cv.getContext('2d'), img=g.createImageData(N,N);
  const L=[-1,1.4,-1], ll=Math.hypot(...L); L[0]/=ll; L[1]/=ll; L[2]/=ll;
  const hs=new Float32Array((N+2)*(N+2));
  for(let j=0;j<N+2;j++) for(let i=0;i<N+2;i++) hs[j*(N+2)+i]=groundH(t.x0+(i-1)*S, t.z0+(j-1)*S);
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){
    const k=(j+1)*(N+2)+i+1, hx=(hs[k+1]-hs[k-1])/(2*S), hz=(hs[k+N+2]-hs[k-N-2])/(2*S);
    const nl=Math.hypot(hx,1,hz), d=(-hx*L[0]+L[1]-hz*L[2])/nl, v=255*Math.max(.55, Math.min(1, 1+(d-L[1])*strength)), o=4*(j*N+i);
    img.data[o]=img.data[o+1]=img.data[o+2]=v; img.data[o+3]=255;
  }
  g.putImageData(img,0,0); return cv;
}
// obdĺžnik obaľujúci body (s rezervou m), uložený na objekte
function bboxOf(o, m){
  if(!o._bb){ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of o.pts){ if(p.x<x0)x0=p.x; if(p.x>x1)x1=p.x; if(p.z<z0)z0=p.z; if(p.z>z1)z1=p.z; } o._bb=[x0,x1,z0,z1]; }
  const b=o._bb; m=m||0; return [b[0]-m,b[1]+m,b[2]-m,b[3]+m];
}
function bbHitsTile(o, t, m){ const b=bboxOf(o,m); return b[1]>=t.x0 && b[0]<=t.x0+TILE_SIZE && b[3]>=t.z0 && b[2]<=t.z0+TILE_SIZE; }
// jednoduchý generátor náhodných čísel so semienkom (dlaždica sa vždy nakreslí rovnako)
function seededRnd(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
// farby polí: zrelé obilie, mladé obilie, repka, kukurica, zoraná pôda, strnisko, lúka, slnečnica
const FIELD_COLS=['#d8c77e','#c9bd78','#b9c06f','#9fbe68','#8db563','#a7a96a','#9c8a62','#8b7656','#c5b27a','#a2b66a','#d2c98c','#7fa75a'];
function fieldHash(a,b,c){ let h=Math.imul(a|0,73856093)^Math.imul(b|0,19349663)^Math.imul(c|0,83492791); h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; }
// mozaika políčok okolia v svetových súradniciach (spojitá cez hranice dlaždíc): pásy 70–170 m šírky, delené na 180–520 m dĺžky,
// smer sa mení po blokoch 1,6 km; polopriehľadne cez trávu (lúky, medze zostanú zelenkasté)
function groundParcels(g,t,X,Z,ppm){
  const T=TILE_SIZE, B=1600, cx=t.x0+T/2, cz=t.z0+T/2;
  const bi0=Math.floor((t.x0-250)/B), bi1=Math.floor((t.x0+T+250)/B), bj0=Math.floor((t.z0-250)/B), bj1=Math.floor((t.z0+T+250)/B);
  for(let bj=bj0;bj<=bj1;bj++) for(let bi=bi0;bi<=bi1;bi++){
    const th=(fieldHash(bi,bj,1)-.5)*1.6, ux=Math.cos(th), uz=Math.sin(th), vx=-uz, vz=ux;      // smer pásov v bloku
    const bx0=bi*B, bz0=bj*B;
    g.save(); g.beginPath(); g.rect(X(bx0),Z(bz0),B*ppm,B*ppm); g.clip();                        // blok
    // súradnice stredu dlaždice v osiach bloku
    const du=(cx-bx0)*ux+(cz-bz0)*uz, dv=(cx-bx0)*vx+(cz-bz0)*vz, R=T*.75+20;
    let v=-B*1.5, k=0;
    while(v<B*1.5){ const w= HIST.on? 13+fieldHash(bi,bj,100+k)*34 : 70+fieldHash(bi,bj,100+k)*100, vm=v+w/2;   // pred kolektivizáciou úzke pásiky
      if(vm>dv-R-w && vm<dv+R+w){
        let u=-B*1.5-fieldHash(bi,bj,200+k)*300, m=0;
        while(u<B*1.5){ const L=180+fieldHash(k,m,bi*31+bj)*340;
          if(u+L>du-R && u<du+R){ const hh=fieldHash(bi*7+k,bj*7+m,3), col=FIELD_COLS[Math.floor(hh*FIELD_COLS.length)];
            const P=(a,b)=>[X(bx0+ux*a+vx*b),Z(bz0+uz*a+vz*b)], m1=1.5;                     // medza 1,5 m
            const q=[P(u+m1,v+m1),P(u+L-m1,v+m1),P(u+L-m1,v+w-m1),P(u+m1,v+w-m1)];
            if(HIST.on || !inCity(bx0+ux*(u+L/2)+vx*vm, bz0+uz*(u+L/2)+vz*vm)){
              g.globalAlpha=.55+fieldHash(k,m,9)*.3; g.fillStyle=col; g.beginPath(); g.moveTo(...q[0]); for(let i=1;i<4;i++) g.lineTo(...q[i]); g.closePath(); g.fill();
              // brázdy pozdĺž pásu
              g.globalAlpha=.08; g.strokeStyle='#3b3424'; g.lineWidth=1; g.beginPath();
              for(let b=v+3;b<v+w-2;b+=3.5){ const a0=P(u+m1,b), a1=P(u+L-m1,b); g.moveTo(...a0); g.lineTo(...a1); } g.stroke(); g.globalAlpha=1; } }
          u+=L; m++; } }
      v+=w; k++; }
    g.restore(); }
}
// OSM pole (farmland/lúka) rozdelené na pásy rôznych plodín v smere podľa id poľa; volá sa s orezaním na polygón
function fieldStrips(g,t,X,Z,ppm,p){
  const id=hashStr(String(p.id||p.pts[0].x+'_'+p.pts[0].z)), th=fieldHash(id,1,2)*Math.PI, ux=Math.cos(th), uz=Math.sin(th), vx=-uz, vz=ux;
  const [x0,x1,z0,z1]=bboxOf(p), ox=(x0+x1)/2, oz=(z0+z1)/2, Rr=Math.hypot(x1-x0,z1-z0)/2+5;
  const meadow=p.kind!=='farmland';
  let v=-Rr, k=0;
  while(v<Rr){ const w=(meadow? 90 : 45)+fieldHash(id,k,5)*(meadow? 120 : 110);
    const P=(a,b)=>[X(ox+ux*a+vx*b),Z(oz+uz*a+vz*b)];
    // len pásy, ktoré zasahujú do dlaždice; pás sa delí aj po dĺžke (150–450 m) na políčka rôznych plodín
    const mx=ox+vx*(v+w/2), mz=oz+vz*(v+w/2);
    if(Math.abs((mx-(t.x0+TILE_SIZE/2))*vx+(mz-(t.z0+TILE_SIZE/2))*vz)<TILE_SIZE*.75+w){
      let u=-Rr-fieldHash(id,k,8)*200, m=0;
      while(u<Rr){ const L=150+fieldHash(id,k*13+m,9)*300, hh=fieldHash(id,k*17+m,6);
        const col= meadow? ['#8bb866','#9cbd71','#93b56a','#a3bf73','#86ad60'][Math.floor(hh*5)] : FIELD_COLS[Math.floor(hh*FIELD_COLS.length)];
        const q=[P(u+.8,v+.8),P(u+L-.8,v+.8),P(u+L-.8,v+w-.8),P(u+.8,v+w-.8)];
        g.fillStyle=col; g.beginPath(); g.moveTo(...q[0]); for(let i=1;i<4;i++) g.lineTo(...q[i]); g.closePath(); g.fill();
        if(!meadow){ g.globalAlpha=.08; g.strokeStyle='#3b3424'; g.lineWidth=1; g.beginPath();
          for(let b=v+3;b<v+w-1;b+=3.5){ const a0=P(u+.8,b), a1=P(u+L-.8,b); g.moveTo(...a0); g.lineTo(...a1); } g.stroke(); g.globalAlpha=1; }
        u+=L; m++; } }
    v+=w; k++; }
}
// farby okolia podľa ortofota ZBGIS (to isté ako satelitný pohľad, data/sat-ortho.js, 8 m/px): dekóduje sa raz pri štarte,
// do dlaždice mimo mesta sa nakreslí jeho výrez cez procedurálne políčka – polia majú skutočné farby a pri prelínaní
// so satelitným pohľadom (stíhačka ~1 km) farby nadväzujú. Lesy, voda, dvory a koľaje sa kreslia až potom (ostanú ostré).
const GROUND_ORTHO={ img:null, graded:false, alpha:.9 };
// ortofoto je tmavé a do modra (priemer RGB 81/103/91, jas ~87; procedurálne polia ~167) – raz pri štarte zosvetlí a zohreje
// (zisk po kanáloch + mierna sýtosť), aby polia ladili s hrou; výsledok je plátno (drawImage ho berie ako obrázok)
const GROUND_ORTHO_GAIN=[1.85,1.55,1.2], GROUND_ORTHO_SAT=1.15;
function groundOrthoLoad(){
  const D=window.LEVICE_SAT; if(!D || GROUND_ORTHO.img) return Promise.resolve();
  const [kr,kg,kb]=GROUND_ORTHO_GAIN, S=GROUND_ORTHO_SAT, grade=a=>{
    for(let i=0;i<a.length;i+=4){ const r=a[i]*kr, gg=a[i+1]*kg, b=a[i+2]*kb, l=.299*r+.587*gg+.114*b;
      a[i]=l+(r-l)*S; a[i+1]=l+(gg-l)*S; a[i+2]=l+(b-l)*S; } };   // Uint8ClampedArray orezáva 0–255
  return (MEM_SMALL? memOrthoLoad(D.jpg,grade) : Promise.reject()).catch(()=>new Promise(res=>{ const im=new Image();   // mobil: úsporne (texmem.js), inak celé plátno
    im.onload=()=>{
      try{ const cv=document.createElement('canvas'); cv.width=im.width; cv.height=im.height; const g=cv.getContext('2d'); g.drawImage(im,0,0);
        const d=g.getImageData(0,0,cv.width,cv.height); grade(d.data);
        g.putImageData(d,0,0); GROUND_ORTHO.img=cv; GROUND_ORTHO.graded=true; im.src=''; }   // pôvodný obrázok sa uvoľní
      catch(e){ GROUND_ORTHO.img=im; }
      res(); };
    im.onerror=()=>res(); im.src=D.jpg; }));
}
function groundOrthoDraw(g,t,cw,ch,skip){
  const D=window.LEVICE_SAT, im=GROUND_ORTHO.img; if(!im) return;
  const kx=im.width/(D.x1-D.x0), kz=im.height/(D.z1-D.z0), T=TILE_SIZE, pad=2;   // o 2 px širší výrez – bez švov medzi dlaždicami
  const sx=(t.x0-D.x0)*kx-pad, sy=(t.z0-D.z0)*kz-pad, sw=T*kx+2*pad, sh=T*kz+2*pad;
  if(sx<0 || sy<0 || sx+sw>im.width || sy+sh>im.height) return;   // za okrajom ortofota ostanú procedurálne políčka
  const dx=pad/(T*kx)*cw, dy=pad/(T*kz)*ch;
  g.save();
  // obytné zóny, dvory a areály obcí bez ortofota (strechy by sa rozmazali po zemi) – orezanie evenodd: dlaždica mínus polygóny
  if(skip && skip.length){ g.beginPath(); g.rect(-1,-1,cw+2,ch+2); for(const f of skip) f(); g.clip('evenodd'); }
  g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high'; g.globalAlpha=GROUND_ORTHO.alpha;
  if(im.Y){ const x0=Math.max(0,Math.floor(sx)-1), y0=Math.max(0,Math.floor(sy)-1), x1=Math.min(im.width,Math.ceil(sx+sw)+1), y1=Math.min(im.height,Math.ceil(sy+sh)+1);
    g.drawImage(memOrthoCrop(im,x0,y0,x1-x0,y1-y0), sx-x0,sy-y0,sw,sh, -dx,-dy,cw+2*dx,ch+2*dy); }
  else g.drawImage(im, sx,sy,sw,sh, -dx,-dy,cw+2*dx,ch+2*dy);
  // jemné zrno cez ortofoto (8 m/px je zblízka rozmazané): vopred nakreslený vzor, jedno vyplnenie – tisíce malých obdĺžnikov
  // vnútri orezania podľa obcí stáli ~60 ms na dlaždicu (sekanie pri jazde)
  g.globalAlpha=1; g.fillStyle=groundOrthoGrain(g); g.fillRect(-1,-1,cw+2,ch+2);
  g.restore();
}
function groundOrthoGrain(g){
  if(!GROUND_ORTHO.grain){ const N=256, cv=document.createElement('canvas'); cv.width=cv.height=N; const c=cv.getContext('2d'), rnd=seededRnd(931);
    for(let i=0;i<N*N/60;i++){ c.fillStyle=rnd()<.5?'rgba(60,70,40,.09)':'rgba(240,235,200,.08)'; c.fillRect(rnd()*N, rnd()*N, 1.5+rnd()*3, 1.5+rnd()*3); }
    GROUND_ORTHO.grain=cv; }
  return g.createPattern(GROUND_ORTHO.grain,'repeat');
}
// zoznamy plôch, budov, vôd a koľají pre textúru terénu po dlaždiciach (index sa postaví raz) – predtým každá dlaždica prechádzala
// celú mapu (54 tis. budov ≈ 2,5 ms na dlaždicu; stíhačka ich stavia ~20 za sekundu). Poradie ostáva ako v pôvodných zoznamoch.
let GROUND_IDX=false;
function groundTileLists(t){
  if(!GROUND_IDX){ GROUND_IDX=true; const w=WORLD;
    const add=(arr,key,m)=>{ for(const o of arr||[]){ if(!o.pts || !o.pts.length) continue; const bb=bboxOf(o,m);
      tilesInRect(bb[0],bb[1],bb[2],bb[3],tt=>{ const L=tt.gl||(tt.gl={}); (L[key]||(L[key]=[])).push(o); }); } };
    add(w.parks,'parks',2); add(w.woods,'woods',2); add(w.sports,'sports',2); add(w.paved,'paved',2); add(w.buildings,'buildings',4);
    add(w.waterAreas,'waterAreas',6); add(w.waters,'waters',40); add(w.rails,'rails',4); }
  const L=t.gl||(t.gl={}); for(const k of ['parks','woods','sports','paved','buildings','waterAreas','waters','rails']) if(!L[k]) L[k]=[];
  return L;
}
function* groundTileTexture(t){
  // vzdialená (zjednodušená) dlaždica: polovičné rozlíšenie (256 px na 400 m) – na obrazovke je malá a pri lete stíhačkou
  // sa ich stavia ~20 za sekundu; plátno sa kreslí aj nahráva do grafiky 4× rýchlejšie
  const w=WORLD, T=TILE_SIZE, ppm=t.lite? GROUND_PPM/2 : GROUND_PPM, cw=Math.round(T*ppm), ch=cw;
  const cv=document.createElement('canvas'); cv.width=cw; cv.height=ch;
  const g=cv.getContext('2d'), rnd=seededRnd(hashStr(t.key)+7), G=groundTileLists(t);
  const X=x=>(x-t.x0)*ppm, Z=z=>(z-t.z0)*ppm;
  const path=(pts,close)=>{ g.beginPath(); pts.forEach((pt,i)=> i? g.lineTo(X(pt.x),Z(pt.z)) : g.moveTo(X(pt.x),Z(pt.z))); if(close) g.closePath(); };
  const hit=(o,m)=>bbHitsTile(o,t,m);
  // tráva + jemný šum
  g.fillStyle='#8fae6e'; g.fillRect(0,0,cw,ch);
  for(let i=0;i<cw*ch/90;i++){
    g.fillStyle=rnd()<.5?'rgba(80,110,60,.10)':'rgba(220,230,180,.10)';
    g.fillRect(rnd()*cw, rnd()*ch, 2+rnd()*4, 2+rnd()*4);
  }
  yield;
  // tieňovanie reliéfu
  if(DEM.ok || RDEM.ok){
    const sh=tileShade(t,1.6), k=cw/50;      // stred krajného pixla = okraj dlaždice
    g.save(); g.globalCompositeOperation='multiply'; g.imageSmoothingEnabled=true; g.drawImage(sh,-k/2,-k/2,cw+k,ch+k); g.restore(); }
  yield;
  // polia, parky, trávniky, cintoríny, záhradky, lesíky, ihriská, parkoviská (OSM)
  const hist=HIST.on, cityT=!hist && tileIsCity(t);   // historický svet (history.js): bez dnešných plôch a ortofota, políčka aj na mieste mesta
  if(!cityT){ groundParcels(g,t,X,Z,ppm); yield; }     // okolie: mozaika políčok (aj tam, kde OSM nemá polia)
  for(const p of G.parks){ if(hist && !/^(cemetery|vineyard|wetland|meadow|grassland)$/.test(p.kind)) continue; if(!hit(p,2) || (cityT && /^(residential|industrial|farmyard)$/.test(p.kind))) continue;   // mesto ostáva ako predtým
    g.fillStyle=GROUND_GC[p.kind]||'#86b260'; path(p.pts,true); g.fill();
    if(!cityT && !hist && /^(farmland|meadow|grassland)$/.test(p.kind)){ g.save(); path(p.pts,true); g.clip(); fieldStrips(g,t,X,Z,ppm,p); g.restore(); }
    if(p.kind==='cemetery'){                     // hroby: malé sivé obdĺžniky v riadkoch (bez orezávania – rýchle)
      const [x0,x1,z0,z1]=bboxOf(p);
      g.fillStyle='#b9b4aa';
      for(let z=z0;z<z1;z+=3.2){ if(z<t.z0-3||z>t.z0+T+3) continue;
        for(let x=x0+(Math.round(z)%2);x<x1;x+=2.2) if(x>t.x0-3 && x<t.x0+T+3 && pointInPoly(x,z,p.pts)) g.fillRect(X(x),Z(z),1*ppm,1.9*ppm); }
    }
  }
  if(!cityT && !hist){ const skip=[];
    for(const p of G.parks) if(/^(residential|farmyard|industrial|commercial|retail)$/.test(p.kind) && hit(p,2))
      skip.push(()=>{ p.pts.forEach((pt,i)=> i? g.lineTo(X(pt.x),Z(pt.z)) : g.moveTo(X(pt.x),Z(pt.z))); g.closePath(); });
    groundOrthoDraw(g,t,cw,ch,skip); }
  yield;
  for(const wd of G.woods){ if(!hit(wd,2)) continue; g.fillStyle=wd.kind==='scrub'||wd.kind==='heath'?'#6f9851':'#5d8946'; path(wd.pts,true); g.fill(); }
  if(hist) histGround(g,t,X,Z,ppm,path,0);
  for(const sp of G.sports){ if(hist || !hit(sp,2)) continue;
    g.fillStyle=sp.kind==='playground'?'#d7c79e':sp.kind==='pitch'?'#5c9c4b':'#78a658'; path(sp.pts,true); g.fill();
    if(sp.kind==='pitch'){ g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=Math.max(1,.12*ppm); path(sp.pts,true); g.stroke(); }
  }
  g.fillStyle='#9a9a97'; for(const pv of G.paved){ if(!hist && hit(pv,2) && (t.lite || !pv.park)){ path(pv.pts,true); g.fill(); } }
  yield;
  // dvory / chodníky okolo budov
  g.fillStyle='#c9c3b3'; g.strokeStyle='#c9c3b3'; g.lineWidth=4*ppm; g.lineJoin='round';
  for(const b of G.buildings){ if(hist? !histKeepBld(b) : b.noRender) continue; if(!hit(b,4)) continue; path(b.pts,true); g.fill(); g.stroke(); }
  yield;
  // voda: plochy (Hron, jazerá) a toky
  for(const wa of G.waterAreas){ if(!hit(wa,6)) continue;
    const wpath=()=>{ path(wa.pts,true); for(const h of wa.holes||[]) h.forEach((pt,i)=> i? g.lineTo(X(pt.x),Z(pt.z)) : (g.closePath(), g.moveTo(X(pt.x),Z(pt.z)))); g.closePath(); };   // ostrovy = diery (evenodd)
    g.fillStyle='#6b9a6a'; g.strokeStyle='#6b9a6a'; g.lineWidth=5*ppm; wpath(); g.fill('evenodd'); g.stroke();
    g.fillStyle=wa.wmesh && !(wa.own && t.lite)? '#6f7352' : '#5f9fc6'; wpath(); g.fill('evenodd'); }   // pod 3D hladinou (water.js) breh – voda je sieť
  g.lineCap='round'; g.lineJoin='round';
  for(const wtr of G.waters){
    const hw=waterHW(wtr)+4; if(!hit(wtr,hw)) continue;
    const wd=waterHW(wtr)*2*ppm;
    g.lineCap=wtr.butt? 'butt' : 'round';      // pred zhybkou (castle-park.js) sa koryto končí rovno
    g.strokeStyle='#6b9a6a'; g.lineWidth=wd+5*ppm; path(wtr.pts); g.stroke();
    g.strokeStyle=wtr.wmesh && !t.lite? '#6f7352' : '#5f9fc6'; g.lineWidth=wd; path(wtr.pts); g.stroke();   // pod hladinou (water.js) breh
  }
  g.lineCap='round';
  if(!t.lite && typeof waterGroundCut==='function') waterGroundCut(g,t,X,Z,ppm);   // koryto potokov: otvor v teréne (alphaTest)
  if(!t.lite && !hist && G.waterAreas.some(a=>a.own)){ prkGroundCut(g,X,Z); cpkGroundCut(g,X,Z); }   // jazierko v Mestskom parku (park.js)
  // štrkové lôžko železnice
  for(const r of G.rails){ if(!hit(r,4)) continue; g.strokeStyle='#8d8780'; g.lineWidth=Math.max(2,3.6*ppm); path(r.pts); g.stroke(); }
  if(hist){ yield; histGround(g,t,X,Z,ppm,path,1); }
  else if(t.lite){ yield; groundLiteRoads(g,t,path,ppm); }   // zjednodušená (vzdialená) dlaždica: cesty nakreslené do textúry namiesto 3D pásov
  const tex=new THREE.CanvasTexture(cv);
  tex.anisotropy=t.lite? Math.min(4,renderer.capabilities.getMaxAnisotropy()) : renderer.capabilities.getMaxAnisotropy();
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
  if(MEM_SMALL) tex.onUpdate=()=>{ tex.onUpdate=null; cv.width=cv.height=1; };   // mobil: po nahratí do grafiky plátno netreba (1 MB na dlaždicu); po strate kontextu sa dlaždice postavia znova (texmem.js)
  return tex;
}

function* buildGroundTile(t){
  // Phong bez lesku = Lambert, ale svetlo po pixeloch (reflektory auta by na riedkych vrcholoch terénu blikali)
  const T=TILE_SIZE, mat=new THREE.MeshPhongMaterial({ map:yield* groundTileTexture(t), specular:0x000000, shininess:1, alphaTest:.5 });   // alphaTest = otvory korýt potokov (water.js)
  if(!t.lite) mat.onBeforeCompile=stGroundPatch;   // zrno trávy a hliny zblízka (streets.js)
  zimPatch(mat,'G');   // sneh (winter.js)
  yield;
  const city=t.x0>=-WORLD_HALF && t.x0+T<=WORLD_HALF && t.z0>=-WORLD_HALF && t.z0+T<=WORLD_HALF;
  if(!(DEM.ok && city) && RDEM.ok){   // okolie: vrcholy v mriežke 25 m (tie isté trojuholníky ako regionH)
    const R=RDEM, S=R.step, n=Math.round(T/S)+1, i0=Math.round((t.x0-R.x0)/S), j0=Math.round((t.z0-R.z0)/S);
    const hAt=(i,j)=>R.H[Math.max(0,Math.min(R.nz-1,j))*R.nx+Math.max(0,Math.min(R.nx-1,i))];
    const pos=new Float32Array(n*n*3), nrm=new Float32Array(n*n*3), uv=new Float32Array(n*n*2), idx=[];
    for(let j=0;j<n;j++) for(let i=0;i<n;i++){
      const gi=i0+i, gj=j0+j, k=j*n+i, x=t.x0+i*S, z=t.z0+j*S;
      pos[3*k]=x; pos[3*k+1]=hAt(gi,gj); pos[3*k+2]=z;
      const hx=(hAt(gi+1,gj)-hAt(gi-1,gj))/(2*S), hz=(hAt(gi,gj+1)-hAt(gi,gj-1))/(2*S), l=Math.hypot(hx,1,hz);
      nrm[3*k]=-hx/l; nrm[3*k+1]=1/l; nrm[3*k+2]=-hz/l;
      uv[2*k]=i/(n-1); uv[2*k+1]=1-j/(n-1);
    }
    for(let j=0;j<n-1;j++) for(let i=0;i<n-1;i++){ const a=j*n+i, b=a+1, c=a+n, d=c+1; idx.push(a,c,b, b,c,d); }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('normal',new THREE.BufferAttribute(nrm,3));
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2)); geo.setIndex(idx); geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; sceneAdd(m);
    return;
  }
  if(DEM.ok){   // zvlnený terén mesta: vrchol v každom bode mriežky DMR
    const n=DEM.n, H=DEM.H, S=DEM.step;
    const hAt=(i,j)=>H[Math.max(0,Math.min(n-1,j))*n+Math.max(0,Math.min(n-1,i))];
    const ci=Math.max(0,Math.round((t.x0-DEM.x0)/S)), cj=Math.max(0,Math.round((t.z0-DEM.z0)/S));
    const ci1=Math.min(n-1,Math.round((t.x0+T-DEM.x0)/S)), cj1=Math.min(n-1,Math.round((t.z0+T-DEM.z0)/S));
    const ni=ci1-ci+1, nj=cj1-cj+1; if(ni<2||nj<2) return;
    const pos=new Float32Array(ni*nj*3), nrm=new Float32Array(ni*nj*3), uv=new Float32Array(ni*nj*2), idx=[];
    for(let j=0;j<nj;j++) for(let i=0;i<ni;i++){
      const gi=ci+i, gj=cj+j, k=j*ni+i, x=DEM.x0+gi*S, z=DEM.z0+gj*S;
      pos[3*k]=x; pos[3*k+1]=H[gj*n+gi]; pos[3*k+2]=z;
      const hx=(hAt(gi+1,gj)-hAt(gi-1,gj))/(2*S), hz=(hAt(gi,gj+1)-hAt(gi,gj-1))/(2*S), l=Math.hypot(hx,1,hz);
      nrm[3*k]=-hx/l; nrm[3*k+1]=1/l; nrm[3*k+2]=-hz/l;          // normála zo spoločnej mriežky → bez švov medzi dielmi
      uv[2*k]=(x-t.x0)/T; uv[2*k+1]=1-(z-t.z0)/T;
    }
    for(let j=0;j<nj-1;j++) for(let i=0;i<ni-1;i++){ const a=j*ni+i, b=a+1, c=a+ni, d=c+1; idx.push(a,c,b, b,c,d); }   // uhlopriečka b–c ako v groundH()
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('normal',new THREE.BufferAttribute(nrm,3));
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2)); geo.setIndex(idx); geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; sceneAdd(m);
    return;
  }
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(T,T), mat);
  ground.rotation.x=-Math.PI/2;
  ground.position.set(t.x0+T/2, 0, t.z0+T/2);
  ground.receiveShadow=true;
  sceneAdd(ground);
}

/* --- 3D pásy (cesty, čiary, koľajnice) položené na teréne --- */
const ROAD_Y=0.06;   // výška nad terénom
// na teréne treba body navyše tam, kde sa terén pod cestou láme (stred aj okraje pásu, presnosť 4 cm)
function densify(pts, hw){
  if(!DEM.ok) return pts;
  const out=[pts[0]];
  const dev=(a,b)=>{ const L=Math.hypot(b.x-a.x,b.z-a.z)||1, nx=-(b.z-a.z)/L*hw, nz=(b.x-a.x)/L*hw; let m=0;
    for(const o of hw>5? [-1,-.5,0,.5,1] : [-1,0,1]){ const ax=a.x+nx*o, az=a.z+nz*o, bx=b.x+nx*o, bz=b.z+nz*o, ha=xcH(ax,az), hb=xcH(bx,bz);
      for(const t of [.2,.4,.5,.6,.8]) m=Math.max(m, Math.abs(xcH(ax+(bx-ax)*t, az+(bz-az)*t)-(ha+(hb-ha)*t))); }
    return m; };
  const rec=(a,b,d)=>{ const L=Math.hypot(b.x-a.x,b.z-a.z);
    const X=L<60 && xcLift((a.x+b.x)/2,(a.z+b.z)/2)>0;   // rampa priecestia: hustejšie body
    if(d<10 && (L>3 && (L>24 || dev(a,b)>.04) || X && L>.8 && dev(a,b)>.015)){ const m={ x:(a.x+b.x)/2, z:(a.z+b.z)/2 }; rec(a,m,d+1); rec(m,b,d+1); }
    else out.push(b); };
  for(let i=1;i<pts.length;i++) rec(pts[i-1],pts[i],0);
  return out;
}
function newBuilder(kind){ return kind===undefined? { pos:[], idx:[] } : { pos:[], idx:[], sf:[], kind }; }   // kind = druh povrchu (streets.js); sf = [vzdialenosť od osi, poloha pozdĺž, polovičná šírka]
// prev/next = susedné body mimo pásu (úsek cesty v dlaždici) – spoj na hranici dlaždice má rovnaký uhol ako celá cesta
function addRibbon(B, pts, hw, y, hf, prev, next, depth){
  hf=hf||groundH;
  const n=pts.length; if(n<2) return;
  const base=B.pos.length/3, i0=B.idx.length, S=[], wide=(typeof hw==='number'? hw : Math.max(...hw))>5; let need3=false, hwMax=0;   // široká vozovka: 5 bodov naprieč, inak cez ňu prečnieva terén
  for(let i=0;i<n;i++){
    let dx0=0,dz0=0,dx1=0,dz1=0;
    if(i>0){ dx0=pts[i].x-pts[i-1].x; dz0=pts[i].z-pts[i-1].z; const l=Math.hypot(dx0,dz0)||1; dx0/=l; dz0/=l; }
    if(i<n-1){ dx1=pts[i+1].x-pts[i].x; dz1=pts[i+1].z-pts[i].z; const l=Math.hypot(dx1,dz1)||1; dx1/=l; dz1/=l; }
    if(i===0){ if(prev){ dx0=pts[0].x-prev.x; dz0=pts[0].z-prev.z; const l=Math.hypot(dx0,dz0)||1; dx0/=l; dz0/=l; } else { dx0=dx1; dz0=dz1; } }
    if(i===n-1){ if(next){ dx1=next.x-pts[i].x; dz1=next.z-pts[i].z; const l=Math.hypot(dx1,dz1)||1; dx1/=l; dz1/=l; } else { dx1=dx0; dz1=dz0; } }
    let mx=-dz0-dz1, mz=dx0+dx1; const ml=Math.hypot(mx,mz);
    let sc=1;
    if(ml<1e-3){ mx=-dz0; mz=dx0; } else { mx/=ml; mz/=ml; sc=1/Math.max(.5, mx*-dz0+mz*dx0); }
    const hwi=typeof hw==='number'? hw : hw[i], ox=mx*hwi*sc, oz=mz*hwi*sc, x=pts[i].x, z=pts[i].z;   // hw môže byť pole (plynulé rozšírenie vozovky)
    S.push(x,z,ox,oz); hwMax=Math.max(hwMax,hwi*sc);
    if(need3) continue;
    const hl=hf(x+ox,z+oz), hc=hf(x,z), hr=hf(x-ox,z-oz);
    if(Math.abs(hc-(hl+hr)/2)>.03) need3=true;                 // priečny zlom terénu → aj stredový bod
    else if(wide){ const a=hf(x+ox/2,z+oz/2), b=hf(x-ox/2,z-oz/2); if(Math.abs(a-(hl+hc)/2)>.02 || Math.abs(b-(hr+hc)/2)>.02) need3=true; }
  }
  // K bodov naprieč (zľava doprava), trojuholníky CCW zhora
  const build=K=>{ let along=0; for(let i=0;i<n;i++){ const x=S[4*i], z=S[4*i+1], ox=S[4*i+2], oz=S[4*i+3];
      const w=B.sf? (typeof hw==='number'? hw : hw[i]) : 0; if(B.sf && i) along+=Math.hypot(x-S[4*i-4],z-S[4*i-3]);
      for(let k=0;k<K;k++){ const f=1-2*k/(K-1), px=x+ox*f, pz=z+oz*f; B.pos.push(px,hf(px,pz)+y,pz); if(B.sf) B.sf.push(f*w,along,w); } }
    for(let i=0;i<n-1;i++) for(let k=0;k<K-1;k++){ const a=base+i*K+k; B.idx.push(a,a+K,a+1, a+1,a+K,a+K+1); } };
  let K=need3? (wide? 5 : 3) : 2; build(K);
  if(hf!==xcH && hf!==groundH) return;                        // na moste (mostovka) nie – terén pod ním je nižšie
  // terén nesmie cez pás prečnievať: kde by bolo treba vozovku zdvihnúť o viac ako 8 cm (strmý svah, násyp pri Hrone), viac bodov naprieč
  let m; while((m=groundLiftOver(B, base, i0))>.08 && 2*hwMax/(K-1)>1.2){ B.pos.length=base*3; if(B.sf) B.sf.length=base*3; B.idx.length=i0; K=2*K-1; build(K); }
  // nestačí to (terén sa láme pozdĺž cesty medzi bodmi): úseky dlhšie ako 2 m rozdeliť na polovicu a pás postaviť znova
  if(m>.08 && (depth||0)<3){ const P2=[pts[0]], H2=typeof hw==='number'? hw : [hw[0]]; let split=false;
    for(let i=1;i<n;i++){ const a=pts[i-1], b=pts[i]; if(Math.hypot(b.x-a.x,b.z-a.z)>2){ split=true; P2.push({ x:(a.x+b.x)/2, z:(a.z+b.z)/2 }); if(H2!==hw) H2.push((hw[i-1]+hw[i])/2); }
      P2.push(b); if(H2!==hw) H2.push(hw[i]); }
    if(split){ B.pos.length=base*3; if(B.sf) B.sf.length=base*3; B.idx.length=i0; addRibbon(B, P2, H2, y, hf, prev, next, (depth||0)+1); } }
}
// zdvihne vrcholy pásu/kruhu (od vrcholu base, trojuholníky od indexu i0), aby cez ne terén nikde neprečnieval: rovný trojuholník cesty
// medzi bodmi naprieč neprekryje vrchol ani hranu mriežky terénu, ktorá leží pod ním (vyvýšenina na svahu, násyp pri Hrone)
function groundLiftOver(B, base, i0){
  const P=B.pos, I=B.idx, nv=P.length/3-base; if(nv<=0 || I.length<=i0) return 0;
  const lift=new Float32Array(nv), M=.03;                       // terén aspoň 3 cm pod vozovkou (ROAD_Y je 6 cm nad ním vo vrcholoch)
  const grids=[];
  if(DEM.ok) grids.push({ x0:DEM.x0, z0:DEM.z0, s:DEM.step, city:true });
  if(RDEM.ok) grids.push({ x0:RDEM.x0, z0:RDEM.z0, s:RDEM.step, city:false });
  for(let t=i0;t<I.length;t+=3){
    const a=I[t], b=I[t+1], c=I[t+2], ax=P[3*a], ay=P[3*a+1], az=P[3*a+2], bx=P[3*b], by=P[3*b+1], bz=P[3*b+2], cx=P[3*c], cy=P[3*c+1], cz=P[3*c+2];
    const det=(bx-ax)*(cz-az)-(cx-ax)*(bz-az); if(Math.abs(det)<1e-6) continue;
    let ex=-1;
    const test=(x,z)=>{ const u=((x-ax)*(cz-az)-(cx-ax)*(z-az))/det, v=((bx-ax)*(z-az)-(x-ax)*(bz-az))/det;
      if(u<-1e-4 || v<-1e-4 || u+v>1+1e-4) return; const e=groundH(x,z)+M-(ay+(by-ay)*u+(cy-ay)*v); if(e>ex) ex=e; };
    test(ax,az); test(bx,bz); test(cx,cz);
    const inCity=(x,z)=>Math.abs(x)<=WORLD_HALF && Math.abs(z)<=WORLD_HALF, anyCity=inCity(ax,az)||inCity(bx,bz)||inCity(cx,cz), allCity=inCity(ax,az)&&inCity(bx,bz)&&inCity(cx,cz);
    for(const G of grids){ if(G.city? !anyCity : allCity && DEM.ok) continue;
      const fa=[(ax-G.x0)/G.s,(az-G.z0)/G.s], fb=[(bx-G.x0)/G.s,(bz-G.z0)/G.s], fc=[(cx-G.x0)/G.s,(cz-G.z0)/G.s];
      // vrcholy mriežky vnútri trojuholníka
      for(let i=Math.ceil(Math.min(fa[0],fb[0],fc[0])); i<=Math.max(fa[0],fb[0],fc[0]); i++)
        for(let j=Math.ceil(Math.min(fa[1],fb[1],fc[1])); j<=Math.max(fa[1],fb[1],fc[1]); j++) test(G.x0+i*G.s, G.z0+j*G.s);
      // priesečníky hrán trojuholníka s čiarami mriežky (zvislé, vodorovné a uhlopriečky b–c ako v groundH)
      for(const [p,q] of [[fa,fb],[fb,fc],[fc,fa]]) for(const f of [g=>g[0], g=>g[1], g=>g[0]+g[1]]){
        const fp=f(p), fq=f(q); if(Math.abs(fq-fp)<1e-9) continue;
        for(let k=Math.ceil(Math.min(fp,fq)); k<=Math.max(fp,fq); k++){ const s=(k-fp)/(fq-fp); test(G.x0+(p[0]+(q[0]-p[0])*s)*G.s, G.z0+(p[1]+(q[1]-p[1])*s)*G.s); } }
    }
    if(ex>0) for(const v of [a,b,c]) if(v>=base && lift[v-base]<ex) lift[v-base]=ex;
  }
  let mx=0; for(let k=0;k<nv;k++) if(lift[k]>0){ P[3*(base+k)+1]+=lift[k]; if(lift[k]>mx) mx=lift[k]; }
  return mx;                                                   // najväčší zdvih
}
function addDisc(B,x,z,r,y,seg,hf){
  hf=hf||groundH; seg=seg||10; const c=B.pos.length/3, ix0=B.idx.length, hc=hf(x,z); B.pos.push(x,hc+y,z);
  const ring=f=>{ const R=[]; for(let k=0;k<seg;k++){ const a=k/seg*Math.PI*2, px=x+Math.cos(a)*r*f, pz=z+Math.sin(a)*r*f; R.push([px,hf(px,pz),pz]); } return R; };
  const outer=ring(1), inner=ring(.5);
  const two=inner.some((p,k)=>Math.abs(p[1]-(hc+outer[k][1])/2)>.03);   // vnútorný kruh len na zlomenom teréne
  const lift=()=>{ if(B.sf) while(B.sf.length<B.pos.length) B.sf.push(B.kind===SF_DIRT? .78 : 0,B.kind===SF_DIRT? 0 : 0,B.kind===SF_DIRT? 9 : r); if(hf===xcH || hf===groundH) groundLiftOver(B, c, ix0); };   // terén nesmie prečnievať (ako pri addRibbon)
  if(!two){ for(const p of outer) B.pos.push(p[0],p[1]+y,p[2]); for(let k=0;k<seg;k++) B.idx.push(c, c+1+(k+1)%seg, c+1+k); lift(); return; }
  for(const p of inner) B.pos.push(p[0],p[1]+y,p[2]); for(const p of outer) B.pos.push(p[0],p[1]+y,p[2]);
  for(let k=0;k<seg;k++){ const k1=(k+1)%seg, i0=c+1+k, i1=c+1+k1, o0=c+1+seg+k, o1=c+1+seg+k1;
    B.idx.push(c,i1,i0, i0,i1,o0, o0,i1,o1); }
  lift();
}
function addQuad(B, x,z, dx,dz, hl,hw, y, hf){   // obdĺžnik so stredom x,z, smer dx,dz (jednotkový)
  hf=hf||groundH;
  const nx=-dz, nz=dx, c=B.pos.length/3;
  for(const [px,pz] of [[x-dx*hl+nx*hw,z-dz*hl+nz*hw],[x-dx*hl-nx*hw,z-dz*hl-nz*hw],[x+dx*hl+nx*hw,z+dz*hl+nz*hw],[x+dx*hl-nx*hw,z+dz*hl-nz*hw]])
    B.pos.push(px,hf(px,pz)+y,pz);
  B.idx.push(c,c+2,c+1, c+1,c+2,c+3);
}
const BUILDER_MATS=new Map();
function builderMesh(B, color, order, opts){
  if(!B.idx.length) return null;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos,3));
  geo.setIndex(B.pos.length/3>65535 ? new THREE.Uint32BufferAttribute(B.idx,1) : new THREE.Uint16BufferAttribute(B.idx,1));
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  // vrstvy ciest sa kreslia v poradí (renderOrder), so zdvihnutím hĺbky nad terén; materiál spoločný pre všetky dlaždice
  const key=color+'|'+JSON.stringify(opts||{});
  let mat=BUILDER_MATS.get(key);
  if(!mat){ mat=new THREE.MeshPhongMaterial(Object.assign({ color, specular:0x000000, shininess:1, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6 }, opts||{})); mat.userData.shared=true; zimPatch(mat,'P'); BUILDER_MATS.set(key,mat); }
  const m=new THREE.Mesh(geo,mat); m.renderOrder=order; m.receiveShadow=true;
  sceneAdd(m); return m;
}
// po polyline každých `step` m zavolá fn(x,z,dx,dz)
function walkPolyline(pts, step, offset, fn){
  let acc=-offset;
  for(let i=0;i<pts.length-1;i++){
    const a=pts[i], b=pts[i+1], L=Math.hypot(b.x-a.x,b.z-a.z); if(L<1e-6) continue;
    const dx=(b.x-a.x)/L, dz=(b.z-a.z)/L;
    let t=-acc;
    while(t<L){ if(t>=0) fn(a.x+dx*t, a.z+dz*t, dx, dz); t+=step; }
    acc=L-(t-step);
  }
}

// priechody pre chodcov: bod z OSM → os najbližšej cesty, jej smer a šírka
function prepCrossings(){
  const W=WORLD, out=[];
  for(const c of W.crossings||[]){
    const nr=nearestRoad(c.x,c.z); if(!nr || nr.d>3) continue;
    const sg=nr.seg, L=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1;
    if(out.some(o=>o.road===sg.road && Math.hypot(o.x-nr.x,o.z-nr.z)<7)) continue;
    out.push({ id:out.length, x:nr.x, z:nr.z, dx:(sg.bx-sg.ax)/L, dz:(sg.bz-sg.az)/L, hw:sg.hw, road:sg.road });
  }
  W.xings=out; W.xingGrid=makeGrid(30); for(const c of out) W.xingGrid.add(c.x,c.z,c);
}
// úseky polyline, ktorých stred segmentu leží v dlaždici t: [{pts, prev, next}]
function tileRuns(pts, t){
  const out=[]; let cur=null;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1], b=pts[i];
    if(tileAt((a.x+b.x)/2,(a.z+b.z)/2)===t){
      if(!cur){ cur={ pts:[a], prev:pts[i-2]||null, next:null }; out.push(cur); }
      cur.pts.push(b);
    }else if(cur){ cur.next=b; cur=null; }
  }
  return out;
}
// cesty vzdialenej dlaždice ako čiary na plátne terénu (farby a šírky ako 3D pásy v buildRoadsTile) – z 2,5–4 km rozdiel nevidno,
// a namiesto 5–8 sietí ciest na dlaždicu nie je žiadna. Mostovky (deckH) sa nekreslia – vlastnú plochu má most (bridges.js).
function groundLiteRoads(g,t,path,ppm){
  g.lineCap='round'; g.lineJoin='round';
  const R=t.roads.filter(r=>!r.deckH && !r.bridge);
  const cls=r=>{ const rank=RANK[r.hw]??5; return r.hw==='track'? 0 : rank<=4? 3 : rank<=6? 2 : 1; };
  for(const r of R){ if(r.hw==='track') continue; const hw=roadHW(r)||3, ew=r.rural? .7 : r.hw==='service'? .2 : 1.1;   // krajnica / chodník pod vozovkou
    g.strokeStyle=r.rural? '#a39b86' : '#bdb8ae'; g.lineWidth=Math.max(1,2*(hw+ew)*ppm); path(r.pts); g.stroke(); }
  const COL=['#9d8c6d','#7a7d82','#65686e','#56595f'];
  for(let c=0;c<4;c++) for(const r of R){ if(cls(r)!==c) continue; g.strokeStyle=COL[c]; g.lineWidth=Math.max(1,2*(roadHW(r)||3)*ppm); path(r.pts); g.stroke(); }
}
// cesty, čiary, zebry a koľajnice jednej dlaždice
function* buildRoadsTile(t){
  const w=WORLD;
  const curb=newBuilder(SF_CONC), minor=newBuilder(SF_ASPH), resid=newBuilder(SF_ASPH), main=newBuilder(SF_ASPH), marks=newBuilder(SF_MARK), green=newBuilder(SF_MARK), shoulder=newBuilder(SF_GRAVEL), dirt=newBuilder(SF_DIRT);
  const rural=[0,1,2].map(()=>newBuilder(SF_RURAL)), kerb=newBuilder(SF_KERB), pave=newBuilder(SF_PAVE);   // cesty mimo mesta (rozdrobený okraj), obrubník a dlažba za ním (streets.js)
  stFootInit(); stNodesInit(); sigPlan(); kerb.phys=new Map();
  const lot=newBuilder(SF_WALK); yield; yield* stParkTile(t,lot,curb,marks);
  const fw=Object.assign(newBuilder(SF_WALK),{ col:[], kinds:[] }), steps=Object.assign(newBuilder(SF_STEP),{ col:[], kinds:[] });
  yield* stFootTile(t,fw,steps,new THREE.Color()); yield;
  const nearXing=(x,z,r)=>w.xingGrid.query(x,z,[]).some(c=>Math.hypot(c.x-x,c.z-z)<r);
  const inT=(x,z)=>tileAt(x,z)===t;
  let k=0;
  for(const r of t.roads){
    const hw=roadHW(r)||3, rank=RANK[r.hw]??5;
    const cls=rank<=4? 2 : rank<=6? 1 : 0, B= r.hw==='track'? dirt : r.rural? rural[cls] : [minor,resid,main][cls], kerbs=stHasKerb(r);
    // mimo mesta: namiesto chodníka úzka štrková krajnica, poľná cesta bez nej
    const E= r.hw==='track'? null : r.rural? shoulder : curb, ew= r.rural? .7 : r.hw==='service'? .16 : r.deckH || r.bridge? 1.3 : .3;
    const hf=r.deckH? (x,z)=>deckAtRoad(r,x,z) : xcH;          // most: výška mostovky
    const dp=r._dp||(r._dp= r.deckH? r.pts : densify(r.pts, hw+ew));
    for(const run of tileRuns(dp,t)){
      if(kerbs) stKerbRoad(r,hw,run,kerb,pave,B,marks); else if(E && !r.noEdge) addRibbon(E, run.pts, hw+ew, ROAD_Y, hf, run.prev, run.next);
      addRibbon(B, run.pts, hw, ROAD_Y, hf, run.prev, run.next);
    }
    laneTaper(r,hw,ew,B,E,inT,hf);                              // plynulé rozšírenie pri zmene počtu pruhov (lanes.js)
    // zaoblené konce a ostré zákruty (križovatky)
    const n=r.pts.length;
    for(const p of [r.pts[0], r.pts[n-1]]) if(inT(p.x,p.z)){ if(E && !(kerbs && stArms(p)>1)) addDisc(E, p.x, p.z, hw+ew, ROAD_Y, 0, hf); addDisc(B, p.x, p.z, hw, ROAD_Y, 0, hf); }
    for(let i=1;i<n-1;i++){
      const a=r.pts[i-1], p=r.pts[i], b=r.pts[i+1]; if(!inT(p.x,p.z)) continue;
      const d0x=p.x-a.x, d0z=p.z-a.z, d1x=b.x-p.x, d1z=b.z-p.z;
      const cos=(d0x*d1x+d0z*d1z)/((Math.hypot(d0x,d0z)*Math.hypot(d1x,d1z))||1);
      if(cos<0.3){ if(E && !kerbs) addDisc(E,p.x,p.z,hw+ew,ROAD_Y,0,hf); addDisc(B,p.x,p.z,hw,ROAD_Y,0,hf); }
    }
    stEdgeLines(r,hw,marks,inT,hf);
    // prerušovaná stredová čiara na hlavných cestách
    // cesta s údajmi o pruhoch: čiary, šípky a cyklopruhy podľa OSM (lanes.js)
    if(!laneMarks(r,marks,green,inT,nearXing,hf) && rank<=4 && (r.len>60 || r.ramp)) walkPolyline(r.pts, 9, 4, (x,z,dx,dz)=>{ const mx=x+dx*1.5, mz=z+dz*1.5; if(inT(mx,mz) && !nearXing(mx,mz,3.6)) addQuad(marks, mx, mz, dx,dz, 1.5,.1, ROAD_Y, hf); });
    if(kerbs || ++k%4===0) yield;
  }
  // zebry: biele pásy (0,5 m) rovnobežné so smerom jazdy, cez celú šírku vozovky
  for(const c of w.xings){
    if(!inT(c.x,c.z)) continue;
    const hf=c.road.deckH? (x,z)=>deckAtRoad(c.road,x,z) : xcH, nx=-c.dz, nz=c.dx;
    const n=Math.max(2, Math.floor(2*c.hw-.2));
    for(let k=0;k<n;k++){ const o=k-(n-1)/2; addQuad(marks, c.x+nx*o, c.z+nz*o, c.dx, c.dz, 1.6, .25, ROAD_Y, hf); }
  }
  yield;
  sigStopLines(marks,inT);
  yield* stFillets(t,r=>{ const k=RANK[r.hw]??5; return k<=4? main : k<=6? resid : minor; },kerb,pave); yield;
  t.kerbs=kerb.phys;   // výška obrubníkov pre kolesá auta (stKerbAt)
  // tri siete (farba a povrch vo vrcholoch); vrstvy v jednej sieti sa kreslia v poradí, v akom sú v nej uložené
  stMesh([[lot,0x76797d],[fw,0],[steps,0],[curb,0xbdb8ae],[shoulder,0xa39b86],[pave,0xb4aca1],[kerb,0xc4c1ba]], 1);
  stMesh([[dirt,0x9d8c6d],[minor,0x7a7d82],[rural[0],0x7a7d82],[resid,0x65686e],[rural[1],0x65686e],[main,0x56595f],[rural[2],0x56595f]], 3);
  stMesh([[green,0x8cc596],[marks,0xf4f4f0]], 5);

  yield;
  // koľajnice (dve, posunuté o ±0,75 m od osi)
  const rails=newBuilder();
  for(const r0 of t.rails){
    if(!r0._sh){ const pts=r0.deckH? r0.pts : densify(r0.pts,1.5);
      r0._sh=[-.75,.75].map(off=>pts.map((p,i)=>{ const a=pts[Math.max(0,i-1)], b=pts[Math.min(pts.length-1,i+1)];
        const L=Math.hypot(b.x-a.x,b.z-a.z)||1; return { x:p.x-(b.z-a.z)/L*off, z:p.z+(b.x-a.x)/L*off }; })); }
    const hfr=r0.deckH? (x,z)=>deckAtRoad(r0,x,z) : xcH;
    for(const sh of r0._sh) for(const run of tileRuns(sh,t)) addRibbon(rails, run.pts, .07, ROAD_Y, hfr, run.prev, run.next);
  }
  builderMesh(rails, 0x3d3a38, 6);
}

// voľné miesto (mimo ciest a budov)
const _freeQ=[];
function isFree(x,z,margin){
  const nr=nearestRoad(x,z); if(nr && nr.d < nr.seg.hw+margin) return false;
  WORLD.bldGrid.query(x,z,_freeQ);   // spoločné pole a štvorce vzdialeností: pri štarte sa volá pre státisíce stromov
  for(const b of _freeQ){ const dx=b.cx-x, dz=b.cz-z, R=b.rad+margin;
    if(dx*dx+dz*dz>R*R) continue;
    if(pointInPoly(x,z,b.pts)) return false;
    for(let i=0;i<b.pts.length;i++){ const a=b.pts[i], c=b.pts[(i+1)%b.pts.length];
      if(pointSegDist(x,z,a.x,a.z,c.x,c.z)<margin) return false; }
  }
  return true;
}
