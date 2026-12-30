'use strict';
// Levice 3D – pomocné funkcie a načítanie vložených mapových dát
/* ================================================================
   LEVICE 3D – voľná jazda, Peugeot 307
   Low-poly 3D (Three.js) na reálnych OSM dátach mesta Levice.
   Celé mesto na voľné jazdenie + chodci na chodníkoch.
   Dáta: © OpenStreetMap contributors, ODbL 1.0
   ================================================================ */

/* ---------------- 1. pomocné funkcie ---------------- */
const CENTER = { lat:48.21632, lon:18.60009 };          // centrum Levíc
const M_LAT = 111320;
const M_LON = 111320*Math.cos(CENTER.lat*Math.PI/180);
function project(lat,lon){ return { x:(lon-CENTER.lon)*M_LON, z:-(lat-CENTER.lat)*M_LAT }; }

// Douglas–Peucker zjednodušenie polyline (v metroch)
function rdp(pts, eps){
  if(pts.length<3) return pts.slice();
  const keep=new Array(pts.length).fill(false);
  keep[0]=keep[pts.length-1]=true;
  const stack=[[0,pts.length-1]];
  while(stack.length){
    const [a,b]=stack.pop();
    let md=-1, mi=-1;
    for(let i=a+1;i<b;i++){
      const d=pointSegDist(pts[i].x,pts[i].z, pts[a].x,pts[a].z, pts[b].x,pts[b].z);
      if(d>md){ md=d; mi=i; }
    }
    if(md>eps){ keep[mi]=true; stack.push([a,mi],[mi,b]); }
  }
  const out=[];
  for(let i=0;i<pts.length;i++) if(keep[i]) out.push(pts[i]);
  return out;
}
function pointSegDist(px,pz,ax,az,bx,bz){
  const dx=bx-ax, dz=bz-az; const L2=dx*dx+dz*dz;
  let t=L2? ((px-ax)*dx+(pz-az)*dz)/L2 : 0; t=t<0?0:(t>1?1:t);
  const ex=px-(ax+t*dx), ez=pz-(az+t*dz); return Math.sqrt(ex*ex+ez*ez);      // nie Math.hypot: volá sa miliónkrát pri štarte a je niekoľkokrát pomalší
}
function segClosest(px,pz,ax,az,bx,bz){
  const dx=bx-ax, dz=bz-az; const L2=dx*dx+dz*dz;
  let t=L2? ((px-ax)*dx+(pz-az)*dz)/L2 : 0; t=t<0?0:(t>1?1:t);
  const x=ax+t*dx, z=az+t*dz; return { x, z, t, d:Math.sqrt((px-x)*(px-x)+(pz-z)*(pz-z)) };
}
// priestorový hash (mriežka) pre segmenty/polygóny. Kľúč bunky je číslo (nie reťazec „x,z“) – query sa volá miliónkrát pri štarte
// (1,36 mil. stromov × cesty a budovy) a skladanie 9 reťazcov na dotaz stálo ~2,4 s načítania.
const GRID_NONE=[];
function makeGrid(cell){
  return { cell, m:new Map(), k:-1, o:null, n:0,
    key(x,z){ return (Math.floor(x/cell)+8192)*16384+Math.floor(z/cell)+8192; },   // bunky ±8 192 (pri 20 m ±164 km); kľúč < 2^28 – malé celé číslo V8 (rýchly hash)
    add(x,z,v){ const k=this.key(x,z);
      let a=this.m.get(k); if(!a){a=[];this.m.set(k,a);} if(!a.includes(v)) a.push(v); this.k=-1; },
    query(x,z,out){
      const k0=this.key(x,z), m=this.m; if(k0===this.k && out===this.o && out.gr===this && out.length===this.n) return out;      // ten istý štvorec ako naposledy (susedné body cesty, kroky) – pole je už naplnené
      out.length=0;
      for(let i=-16384;i<=16384;i+=16384) for(let j=-1;j<=1;j++){
        const a=m.get(k0+i+j); if(a) for(const v of a) out.push(v);
      }
      this.k=k0; this.o=out; this.n=out.length; out.gr=this;
      return out;
    },
    // ako query, ale bez kopírovania a bez opakovaných záznamov: okolie bunky sa zloží raz a pamätá sa. Len pre mriežku, do ktorej sa už nepridáva
    area(x,z){ const k0=this.key(x,z), A=this.ar||(this.ar=new Map()); let r=A.get(k0);
      if(!r){ r=[]; for(let i=-16384;i<=16384;i+=16384) for(let j=-1;j<=1;j++){ const a=this.m.get(k0+i+j); if(a) r.push(...a); } r=r.length? [...new Set(r)] : GRID_NONE; A.set(k0,r); } return r; },
    // vyhodí záznamy s polohou (v.x, v.z) v obdĺžniku, pre ktoré test(v) platí – prejde len bunky obdĺžnika (čistiny okolo pamiatok)
    removeIn(x0,x1,z0,z1,test){ this.k=-1;
      const i0=Math.floor(x0/cell), i1=Math.floor(x1/cell), j0=Math.floor(z0/cell), j1=Math.floor(z1/cell);
      for(let i=i0;i<=i1;i++) for(let j=j0;j<=j1;j++){ const a=this.m.get((i+8192)*16384+j+8192); if(!a) continue;
        for(let n=a.length-1;n>=0;n--) if(test(a[n])) a.splice(n,1); }
    },
    removeNear(x,z,r){ this.removeIn(x-r,x+r,z-r,z+r,v=>Math.hypot(v.x-x,v.z-z)<=r); }};
}
// pointInPoly pre veľké polygóny (lesy s tisícmi vrcholov) volaný mnohokrát: hrany roztriedené do vodorovných pásov výšky H,
// test prejde len hrany pásu bodu – výsledok rovnaký ako pointInPoly (krížiť môže len hrana, ktorej rozsah z obsahuje z)
function polyBands(pts, H){
  let z0=1e9, z1=-1e9; for(const p of pts){ if(p.z<z0) z0=p.z; if(p.z>z1) z1=p.z; }
  const n=Math.max(1,Math.ceil((z1-z0)/H)+1), b=Array.from({length:n},()=>[]);
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){ const a=Math.min(pts[i].z,pts[j].z), c=Math.max(pts[i].z,pts[j].z);
    for(let k=Math.floor((a-z0)/H);k<=Math.floor((c-z0)/H);k++) b[k].push(i,j); }
  return { pts, z0, H, b };
}
function pointInPolyBands(x,z,P){
  const k=Math.floor((z-P.z0)/P.H); if(k<0 || k>=P.b.length) return false;
  const pts=P.pts, e=P.b[k]; let inside=false;
  for(let n=0;n<e.length;n+=2){ const pi=pts[e[n]], pj=pts[e[n+1]];
    if(((pi.z>z)!==(pj.z>z)) && (x < (pj.x-pi.x)*(z-pi.z)/(pj.z-pi.z)+pi.x)) inside=!inside; }
  return inside;
}
function pointInPoly(x,z,pts){
  let inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    if(((pts[i].z>z)!==(pts[j].z>z)) && (x < (pts[j].x-pts[i].x)*(z-pts[i].z)/(pts[j].z-pts[i].z)+pts[i].x)) inside=!inside;
  }
  return inside;
}
// textúra vypočítaná po pixeloch (bez canvasu): Safari pri prenose canvasu s prechodom do WebGL pridá farebný šum
// (dym a výbuchy vyzerali ako pestrofarebný sneh) – DataTexture ide do GPU priamo. fn(x,y,o) zapíše o=[r,g,b,a] v 0..1
function fxPixelTex(S, fn){
  const d=new Uint8Array(S*S*4), o=[0,0,0,0];
  for(let y=0;y<S;y++) for(let x=0;x<S;x++){ o[0]=o[1]=o[2]=1; o[3]=0; fn(x+.5,y+.5,o); const i=(y*S+x)*4;
    for(let c=0;c<4;c++) d[i+c]=Math.round(255*Math.max(0,Math.min(1,o[c]))); }
  const t=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);
  t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.needsUpdate=true;
  return t;
}
// sústredný radiálny prechod ako canvas createRadialGradient(c,c,r0,c,c,r1); stops=[[t, r,g,b (0..255), a (0..1)], …], miešanie s predvynásobenou alfou
function fxRadialTex(S, r0, r1, stops){
  const c=S/2;
  return fxPixelTex(S,(x,y,o)=>{ const t=Math.max(0,Math.min(1,(Math.hypot(x-c,y-c)-r0)/(r1-r0)));
    let k=1; while(k<stops.length-1 && stops[k][0]<t) k++;
    const A=stops[k-1], B=stops[k], f=B[0]>A[0]? Math.max(0,Math.min(1,(t-A[0])/(B[0]-A[0]))) : 1, a=A[4]+(B[4]-A[4])*f;
    for(let ch=0;ch<3;ch++){ const pm=A[ch+1]*A[4]+(B[ch+1]*B[4]-A[ch+1]*A[4])*f; o[ch]= a>0? pm/a/255 : B[ch+1]/255; }
    o[3]=a; });
}
function hashStr(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619);} return h>>>0; }

/* ---------------- 2. mapové dáta (vložené v tomto súbore, nič sa nesťahuje) ---------------- */
/* Načítavacia lišta ukazuje podiel času, nie počet krokov: LDP.T = čas (ms) od štartu po každý krok. Po prvom načítaní sa použijú časy
   namerané na tomto zariadení. Krok často zamestná celé vlákno na sekundy, preto lišta dostane vopred cieľ aj odhad trvania a posúva ju
   kompozítor (len transform). Pribudne alebo ubudne bootYield: tabuľku zmerať znova (LDP.rec po načítaní), inak bude len o kúsok menej presná. */
const LDP={ i:0, t0:0, pos:0, rec:[0], hid:false, el:null, 
  T:[0,466,897,3939,4148,4540,10438,12281,12306,13653,13660,14300,14315,14878,14881,15184,15187,15477,15480,15734,15740,16094,16097,16379,16382,16629,16632,16914,16919,17134,17140,17370,17375,17599,17603,18827,18829,19409,19618,21648,21673,23650,24152,24274,24317,27000,27896,29996,30095,31108,31250,32445,32558,32787,32830,35227,35255,35707,35731,38336,38533,38692,41383,41402,41695,41716,41768,41787,42249,42269,42780,42802,43013,46054,46093,46858,46878,46885,49173,49828,49961] };
function ldpStart(){ LDP.el=document.getElementById('loadfill'); LDP.t0=performance.now(); LDP.hid=document.hidden;
  document.addEventListener('visibilitychange',()=>{ LDP.hid=true; });      // na pozadí prehliadač spomaľuje, také časy sa neukladajú
  try{ const t=JSON.parse(localStorage.getItem('levice3dNacitanie')); if(Array.isArray(t) && t.length>9 && t.every((v,i)=>Number.isFinite(v) && (!i || v>=t[i-1])) && t[t.length-1]>0) LDP.T=t; }catch(e){}
  ldpTo(0,1); }
function ldpSpeed(){ const e=performance.now()-LDP.t0, t=LDP.T[Math.min(LDP.i,LDP.T.length-1)]; return t>200 && e>200? Math.max(.1,Math.min(20,e/t)) : 1; }      // koľkokrát pomalšie to ide oproti tabuľke
function ldpBar(p, ms){ LDP.pos=Math.max(LDP.pos,Math.min(.99,p)); LDP.el.style.transition='transform '+Math.round(ms)+'ms linear'; LDP.el.style.transform='scaleX('+LDP.pos.toFixed(4)+')'; }
// f = podiel práve bežiaceho kroku, ku ktorému má lišta dôjsť
function ldpTo(f0, f1){ const T=LDP.T, n=T.length-1, a=T[Math.min(LDP.i,n)], d=T[Math.min(LDP.i+1,n)]-a; ldpBar((a+d*f1)/T[n],Math.max(150,d*(f1-f0)*ldpSpeed())); return d*ldpSpeed(); }
// krok skončil, začína sa ďalší; pri dlhom najprv počká na snímku, aby sa pohyb lišty stihol spustiť
async function ldpStep(){ LDP.i++; LDP.rec.push(Math.round(performance.now()-LDP.t0)); const ms=ldpTo(0,1); if(ms>250 && !document.hidden) await new Promise(r=>{ const t=setTimeout(r,60); requestAnimationFrame(()=>setTimeout(()=>{ clearTimeout(t); r(); },0)); }); else await new Promise(r=>setTimeout(r,0)); }
function ldpDone(){ LDP.i++; LDP.rec.push(Math.round(performance.now()-LDP.t0)); LDP.el.style.transition='transform .15s'; LDP.el.style.transform='none'; if(!LDP.hid) try{ localStorage.setItem('levice3dNacitanie',JSON.stringify(LDP.rec)); }catch(e){} }

// rozdelí spoločnú odpoveď na cesty a zvyšok
function splitOsm(data){
  const roads=[], rest=[];
  for(const e of data.elements||[]){
    if(e.type!=='way' || !e.tags) continue;
    if(e.tags.highway && HW_CLASS[e.tags.highway]!==undefined) roads.push(e); else rest.push(e);
  }
  return { roadsData:{elements:roads}, restData:{elements:rest} };
}
// pridá dáta okolia (LEVICE_REGION_OSM): bez ciest/plôch, ktoré už sú v mapových dátach mesta (podľa id),
// a bez prvkov celých vnútri mesta (tam platia dáta mesta)
function mergeRegionOsm(data){
  const R=window.LEVICE_REGION_OSM; if(!R || !R.w) return data;
  const RB=window.LEVICE_REGION_BLD, W=RB && RB.w? R.w.concat(RB.w) : R.w;
  const have=new Map(data.elements.map(e=>[e.id,e])), out=data.elements.slice(), H=WORLD_HALF;
  let n=0;
  for(const [id,tags,g] of W){
    if(have.has(id)){ const ce=have.get(id);   // mestské dáta nemajú značky elektrifikácie – prevezmi ich z dát okolia
      if(ce.tags && tags.electrified && !ce.tags.electrified) ce.tags=Object.assign({}, ce.tags, { electrified:tags.electrified, usage:tags.usage, service:tags.service });
      continue; }
    const geometry=[]; let la=0, lo=0, inside=true;
    for(let i=0;i<g.length;i+=2){ la+=g[i]; lo+=g[i+1]; const q={ lat:la/1e6, lon:lo/1e6 }; geometry.push(q);
      if(inside){ const p=project(q.lat,q.lon); if(Math.abs(p.x)>H || Math.abs(p.z)>H) inside=false; } }
    if(inside) continue;
    out.push({ type:'way', id, tags, geometry, region:true }); n++;
    // budova dediny s názvom (obchod, krčma, škôlka…) → tabuľa s názvom (ako obchody v meste)
    if(tags.building && tags.name && (/^(retail|commercial|kiosk)$/.test(tags.building) || /^(pub|bar|cafe|restaurant|kindergarten|pharmacy|post_office|bank)$/.test(tags.amenity||''))){
      let la=0, lo=0; for(const q of geometry){ la+=q.lat; lo+=q.lon; } la/=geometry.length; lo/=geometry.length;
      out.push({ type:'way', id:'poi'+id, tags:{ poi:tags.amenity||'convenience', name:tags.name }, geometry:[{ lat:la, lon:lo }], region:true }); }
  }
  if(typeof KLC_OSM_PATCH!=='undefined') for(const e of out) if(KLC_OSM_PATCH[e.id]){ e.geometry=e.geometry.map(q=>({ ...q })); KLC_OSM_PATCH[e.id](e.geometry); }   // ručné opravy OSM
  console.log('Okolie: '+n+' prvkov OSM');
  return { elements:out, bounds:R.bounds };
}
function validOsm(data){
  return data && Array.isArray(data.elements) && data.elements.some(e=>e.tags&&e.tags.highway);
}

function showLoadErr(t){ const err=document.getElementById('loaderr'); err.style.display='block'; err.textContent=t; }

// --- mapa Levíc je vložená v tomto súbore; ak by bola poškodená, spustí sa náhradný svet ---
function getOsmData(){
  if(validOsm(window.LEVICE_OSM)) return Promise.resolve({ data:window.LEVICE_OSM, src:'vstavaná mapa' });
  showLoadErr('Vložená mapa je poškodená – spúšťam náhradný svet.');
  return Promise.resolve({ offline:true });
}
