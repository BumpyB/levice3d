'use strict';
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
  return Math.hypot(px-(ax+t*dx), pz-(az+t*dz));
}
function segClosest(px,pz,ax,az,bx,bz){
  const dx=bx-ax, dz=bz-az; const L2=dx*dx+dz*dz;
  let t=L2? ((px-ax)*dx+(pz-az)*dz)/L2 : 0; t=t<0?0:(t>1?1:t);
  return { x:ax+t*dx, z:az+t*dz, t, d:Math.hypot(px-(ax+t*dx), pz-(az+t*dz)) };
}
// priestorový hash (mriežka) pre segmenty/polygóny
function makeGrid(cell){
  return { cell, m:new Map(),
    add(x,z,v){ const k=Math.floor(x/cell)+','+Math.floor(z/cell);
      let a=this.m.get(k); if(!a){a=[];this.m.set(k,a);} if(!a.includes(v)) a.push(v); },
    query(x,z,out){
      out.length=0;
      const cx=Math.floor(x/cell), cz=Math.floor(z/cell);
      for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){
        const a=this.m.get((cx+i)+','+(cz+j)); if(a) for(const v of a) out.push(v);
      }
      return out;
    }};
}
function pointInPoly(x,z,pts){
  let inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    if(((pts[i].z>z)!==(pts[j].z>z)) && (x < (pts[j].x-pts[i].x)*(z-pts[i].z)/(pts[j].z-pts[i].z)+pts[i].x)) inside=!inside;
  }
  return inside;
}
function hashStr(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619);} return h>>>0; }

/* ---------------- 2. mapové dáta (vložené v tomto súbore, nič sa nesťahuje) ---------------- */
function setLoad(pct,txt){ document.getElementById('loadfill').style.width=pct+'%';
  document.getElementById('loadstatus').textContent=txt; }

// rozdelí spoločnú odpoveď na cesty a zvyšok
function splitOsm(data){
  const roads=[], rest=[];
  for(const e of data.elements||[]){
    if(e.type!=='way' || !e.tags) continue;
    if(e.tags.highway && HW_CLASS[e.tags.highway]!==undefined) roads.push(e); else rest.push(e);
  }
  return { roadsData:{elements:roads}, restData:{elements:rest} };
}
function validOsm(data){
  return data && Array.isArray(data.elements) && data.elements.some(e=>e.tags&&e.tags.highway);
}

function showLoadErr(t){ const err=document.getElementById('loaderr'); err.style.display='block'; err.textContent=t; }

// --- mapa Levíc je vložená v tomto súbore; ak by bola poškodená, spustí sa náhradný svet ---
function getOsmData(){
  setLoad(5,'Načítavam mapu…');
  if(validOsm(window.LEVICE_OSM)) return Promise.resolve({ data:window.LEVICE_OSM, src:'vstavaná mapa' });
  showLoadErr('Vložená mapa je poškodená – spúšťam náhradný svet.');
  return Promise.resolve({ offline:true });
}

/* ---------------- 3. spracovanie dát do sveta ---------------- */
const WATER_HW = { river:14, canal:5, moat:6, stream:3 };   // polovičná šírka v metroch
const HW_CLASS = { motorway:7, trunk:6, primary:5, secondary:4.5, tertiary:4,
                   residential:3.2, unclassified:3, living_street:2.8, service:2,
                   motorway_link:4.5, trunk_link:4.5, primary_link:4, secondary_link:3.6, tertiary_link:3.4, busway:3.2 };   // nájazdy križovatiek, zastávkový záliv
const RANK = { motorway:0, trunk:1, primary:2, secondary:3, tertiary:4,
               residential:5, unclassified:6, living_street:7, service:8,
               motorway_link:4, trunk_link:4, primary_link:4, secondary_link:4, tertiary_link:4, busway:5 };

let WORLD=null;   // hotový svet
const WORLD_HALF=1600;  // svet = štvorec ±1,6 km okolo centra (budovy v dátach siahajú do 1,5 km)
function polyArea(pts){ let a=0; for(let i=0;i<pts.length;i++){ const p=pts[i], q=pts[(i+1)%pts.length]; a+=p.x*q.z-q.x*p.z; } return a/2; }
function centroid(pts){ let x=0,z=0; for(const p of pts){x+=p.x;z+=p.z;} return {x:x/pts.length, z:z/pts.length}; }
// časti striech z LLS ÚGKK SR (window.LEVICE_LIDAR_BLD, tools/lidar_encode.py): obrys, výška hrebeňa nad terénom, tvar a výška strechy
// (tvar 'unknown' = zložitá strecha, výška je jej najvyšší bod)
let WORLD_LIDAR_INFO=null;
function lidarBuildings(){
  const D=window.LEVICE_LIDAR_BLD; if(!D || !D.b64) return [];
  const bin=atob(D.b64), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  const a=new Int16Array(u.buffer, 0, u.length>>1), SH=['flat','gabled','hipped','pyramidal','skillion','unknown'], out=[];
  for(let i=0;i+6<=a.length;){
    const n=a[i], h=a[i+1]/10, f=a[i+2], rh=a[i+3]/10; let x=a[i+4]/10, z=a[i+5]/10; i+=6;
    const pts=[{x,z}]; for(let k=1;k<n;k++){ x+=a[i]/10; z+=a[i+1]/10; i+=2; pts.push({x,z}); }
    let A=polyArea(pts); if(A<0){ pts.reverse(); A=-A; }
    const c=centroid(pts); out.push({ pts, h, rs:SH[f&7]||'flat', across:!!(f&8), rh, area:A, cx:c.x, cz:c.z });
  }
  return out;
}
function toPts(w){ return (w.geometry||[]).filter(Boolean).map(g=>project(g.lat,g.lon)); }
function openRing(pts){ // OSM uzavretý polygón má prvý bod = posledný
  const p=pts.slice(); if(p.length>1){ const a=p[0], b=p[p.length-1]; if(Math.abs(a.x-b.x)<1e-6&&Math.abs(a.z-b.z)<1e-6) p.pop(); }
  return p; }

function buildWorld(roadsData, restData){
  const isBridge=t=>!!t.bridge && t.bridge!=='no' && !t.tunnel;
  // --- celá sieť ulíc ---
  const allRoads=[];
  for(const w of roadsData.elements){
    const raw=toPts(w);
    if(raw.length<2) continue;
    allRoads.push({ raw, hw:w.tags.highway, name:w.tags.name||null, id:w.id, bridge:isBridge(w.tags) });
  }

  // --- hranice sveta (cestné dáta siahajú až 17 km ďaleko) ---
  const minX=-WORLD_HALF, minZ=-WORLD_HALF, maxX=WORLD_HALF, maxZ=WORLD_HALF;
  const inBox=(p,m)=>p.x>minX-m && p.x<maxX+m && p.z>minZ-m && p.z<maxZ+m;
  // orezanie polyline na hranice sveta (môže sa rozpadnúť na viac kúskov)
  const clip=(pts)=>{
    const runs=[]; let cur=[];
    for(let i=0;i<pts.length;i++){
      const keep=inBox(pts[i],80) || (i>0&&inBox(pts[i-1],80)) || (i<pts.length-1&&inBox(pts[i+1],80));
      if(keep) cur.push(pts[i]);
      else if(cur.length){ if(cur.length>1) runs.push(cur); cur=[]; }
    }
    if(cur.length>1) runs.push(cur);
    return runs;
  };
  const plen=pts=>pts.reduce((s,p,i)=> i? s+Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z):0,0);

  // --- cesty vo svete ---
  const roads=[], buildings=[], waters=[], rails=[], parks=[], landmarks=[]; let busStation=null;
  const trees=[], treeRows=[], woods=[], sports=[], paved=[], pois=[], busStops=[], busLines=[], crossings=[];
  const ring=(all)=>{ const pts=openRing(all); if(pts.length<3 || !pts.some(p=>inBox(p,0))) return null; if(polyArea(pts)<0) pts.reverse(); return pts; };
  for(const r of allRoads){
    for(const run of clip(r.raw)){
      const pts=rdp(run,1.2); if(pts.length<2) continue;
      roads.push({ pts, hw:r.hw, name:r.name, len:plen(pts), id:r.id, bridge:r.bridge });
    }
  }

  // --- ostatné prvky ---
  for(const w of restData.elements){
    const t=w.tags; const all=toPts(w);
    if(t.busline){ if(all.length>=2){ const st=[]; let la=0, lo=0;       // trasa linky MHD (OSM relácia route=bus, orezaná na mapu)
        for(let i=0;i<(t.st||[]).length;i+=2){ la+=t.st[i]; lo+=t.st[i+1]; st.push(project(la/1e6,lo/1e6)); }
        busLines.push({ ref:String(t.busline), to:t.to||'', pts:all, stops:st }); } continue; }
    if(t.xing){ const p=all[0]; if(p && inBox(p,0)) crossings.push({ x:p.x, z:p.z }); continue; }   // vyznačený priechod pre chodcov
    if(t.poi==='bus_stop'){ const p=all[0]; if(p && inBox(p,0)) busStops.push({ x:p.x, z:p.z, name:t.name||null }); continue; }   // autobusová zastávka
    if(t.poi==='bus_station'){ const p=all[0]; if(p && inBox(p,0)) busStation={ x:p.x, z:p.z, name:t.name||null }; continue; }   // autobusová stanica (prístrešky: buildBusStation)
    if(t.poi){ const p=all[0]; if(p && inBox(p,0)) pois.push({ x:p.x, z:p.z, kind:t.poi, name:t.name||null, brand:t.brand||null }); continue; }   // obchod / benzínka
    if(t.building!==undefined){
      const pts=openRing(all);
      if(pts.length<3 || !pts.some(p=>inBox(p,0))) continue;
      let area=polyArea(pts);
      if(area<0) pts.reverse();
      area=Math.abs(area);
      if(area<8 || area>25000) continue;
      const c=centroid(pts);
      const lv=Math.min(14, parseInt(t['building:levels']||t.levels||'0')||0);   // 0 = neznáme (odhadne sa podľa typu)
      const levels=lv||(area>350? 4:2);
      buildings.push({ pts, cx:c.x, cz:c.z, area, levels, lv, kind:t.building, name:t.name||null, historic:t.historic||null,
        type:t.building==='apartments'?'apt':'house', id:w.id });
    } else if(t.waterway){
      for(const run of clip(all)){
        const pts=rdp(run,1.5); if(pts.length>=2) waters.push({ pts, kind:t.waterway, name:t.name||null });
      }
    } else if(t.railway==='rail'){
      for(const run of clip(all)){
        const pts=rdp(run,1.0); if(pts.length>=2) rails.push({ pts, bridge:isBridge(t) });
      }
    } else if(t.natural==='tree'){
      const p=all[0]; if(p && inBox(p,0)) trees.push({ x:p.x, z:p.z });
    } else if(t.natural==='tree_row'){
      for(const run of clip(all)) treeRows.push({ pts:run });
    } else if(/^(wood|scrub|heath)$/.test(t.natural||'') || /^(forest|orchard)$/.test(t.landuse||'')){
      const pts=ring(all); if(pts) woods.push({ pts, kind:t.natural||t.landuse });
    } else if(t.amenity==='parking'){
      const pts=ring(all); if(pts) paved.push({ pts });
    } else if(/^(pitch|playground|stadium|sports_centre)$/.test(t.leisure||'')){
      const pts=ring(all); if(pts) sports.push({ pts, kind:t.leisure });
    } else if(t.landuse || t.leisure || t.amenity==='grave_yard'){
      const pts=ring(all); if(pts) parks.push({ pts, kind:t.amenity==='grave_yard'?'cemetery':(t.landuse||t.leisure), id:w.id });
    } else if(t.historic){
      const pts=openRing(all);
      if(pts.length>=3) landmarks.push({ pts, kind:t.historic, name:t.name||null, id:w.id });
    }
  }

  // --- mriežky pre rýchle dotazy ---
  const roadSegs=[]; const roadGrid=makeGrid(40);
  for(const r of roads){
    for(let i=0;i<r.pts.length-1;i++){
      const a=r.pts[i], b=r.pts[i+1];
      const seg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, hw:HW_CLASS[r.hw]||3, rank:RANK[r.hw]??5, name:r.name, road:r };
      roadSegs.push(seg);
      // segment sa pridá do všetkých buniek, cez ktoré prechádza
      const steps=Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/20));
      for(let s=0;s<=steps;s++) roadGrid.add(a.x+(b.x-a.x)*s/steps, a.z+(b.z-a.z)*s/steps, seg);
    }
  }
  const distToRoad=(x,z)=>{ const out=[]; roadGrid.query(x,z,out); let bd=1e9;
    for(const s of out){ const d=pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)-s.hw; if(d<bd) bd=d; } return bd; };

  // --- skutočné výšky a strechy z LLS ÚGKK SR: každá časť strechy patrí OSM budove, v ktorej leží jej stred ---
  // hlavná (najväčšia) časť dá výšku a strechu, výrazne vyššie časti sú veže; budovy chýbajúce v OSM sa doplnia
  {
    const LB=lidarBuildings(), bGrid=makeGrid(40), q=[];
    for(const b of buildings){ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of b.pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); }
      for(let x=x0;x<=x1+40;x+=40) for(let z=z0;z<=z1+40;z+=40) bGrid.add(Math.min(x,x1),Math.min(z,z1),b); }
    const host=(x,z)=>{ bGrid.query(x,z,q); for(const b of q) if(pointInPoly(x,z,b.pts)) return b; return null; };
    let added=0;
    for(let i=0;i<LB.length;i++){ const L=LB[i], b=host(L.cx,L.cz);
      if(b){ (b.lparts||(b.lparts=[])).push(L); continue; }
      // budova, ktorá v OSM nie je: len dosť veľká, mimo OSM budov a nie cez cestu
      if(L.area<30 || L.h<3 || !inBox({x:L.cx,z:L.cz},0)) continue;
      if(L.pts.filter(p=>host(p.x,p.z)).length>1) continue;
      if(distToRoad(L.cx,L.cz)<1.5 || L.pts.some(p=>distToRoad(p.x,p.z)<0)) continue;
      buildings.push({ pts:L.pts, cx:L.cx, cz:L.cz, area:L.area, levels:0, lv:0, kind:'yes', name:null, historic:null, type:'house', id:'lls'+i, lparts:[L] });
      added++;
    }
    let n=0;
    for(const b of buildings){ const P=b.lparts; if(!P) continue; delete b.lparts;
      if(/^Plaváre/.test(b.name||'')){ b.pool=true; b.poolParts=P; }   // plaváreň kreslí buildPool() z jednotlivých častí
      if(b.kind==='hospital' && b.levels>=8 && P.some(L=>L.h>30)){ b.poli=true; b.poliParts=P; }   // poliklinika: buildPoliklinika()
      let main=P[0], cov=0; for(const L of P){ cov+=L.area; if(L.area>main.area) main=L; }
      if(cov<.35*b.area || main.area<.2*b.area) continue;
      // výška strechy z lidaru pri veľkých budovách často zahŕňa aj nižšie prístavby – odkvap aspoň v 45 % výšky
      const mrh=Math.min(main.rh, main.h-Math.max(2.6, .45*main.h)), pitched=/^(gabled|hipped|pyramidal)$/.test(main.rs) && mrh>=.8;
      b.lid={ h:main.h, rs:pitched? main.rs : main.rs==='gabled'||main.rs==='hipped'||main.rs==='pyramidal'? 'flat' : main.rs, rh:pitched? mrh : main.rh, across:main.across,
        towers:P.filter(L=>L!==main && L.h>main.h+5 && L.area>=4 && L.area<.5*b.area).sort((a,c)=>c.h-a.h).slice(0,6) };
      if(!b.lv){ const eave=main.h-(pitched? mrh : main.rs==='unknown'? main.h*.3 : 0); b.lv=Math.max(1, Math.min(30, Math.round((eave-.8)/3))); }
      n++;
    }
    WORLD_LIDAR_INFO={ parts:LB.length, matched:n, added };
  }

  // --- cesty cez budovy: prístrešky/lávky (dá sa pod nimi prejsť) a prejazdy (klenutý tunel cez budovu) ---
  for(const bd of buildings){
    if(bd.noRender) continue;
    const near=[...new Set(roadGrid.query(bd.cx,bd.cz,[]))];   // mriežka vracia úsek z viacerých buniek
    for(const sg of near){
      if(sg.road && sg.road.bridge) continue;                    // most ide nad budovou – žiadny prejazd
      const ts=[]; let inside0=pointInPoly(sg.ax,sg.az,bd.pts), inside1=pointInPoly(sg.bx,sg.bz,bd.pts);
      for(let i=0;i<bd.pts.length;i++){ const a=bd.pts[i], c=bd.pts[(i+1)%bd.pts.length];
        const den=(sg.bx-sg.ax)*(c.z-a.z)-(sg.bz-sg.az)*(c.x-a.x); if(Math.abs(den)<1e-9) continue;
        const t=((a.x-sg.ax)*(c.z-a.z)-(a.z-sg.az)*(c.x-a.x))/den, u=((a.x-sg.ax)*(sg.bz-sg.az)-(a.z-sg.az)*(sg.bx-sg.ax))/den;
        if(t>=0&&t<=1&&u>=0&&u<=1) ts.push(t); }
      if(inside0) ts.push(0); if(inside1) ts.push(1);
      if(ts.length<2) continue;
      if(/^(roof|bridge|carport)$/.test(bd.kind||'')){ bd.canopy=true; break; }
      const t0=Math.min(...ts), t1=Math.max(...ts); if(t1-t0<1e-3) continue;
      (bd.passages||(bd.passages=[])).push({ ax:sg.ax+(sg.bx-sg.ax)*t0, az:sg.az+(sg.bz-sg.az)*t0, bx:sg.ax+(sg.bx-sg.ax)*t1, bz:sg.az+(sg.bz-sg.az)*t1,
        hw:Math.max(1.95, Math.min(sg.hw+.3, 4.5)) });
    }
  }

  // --- Levický hrad: skutočné pôdorysy z OSM (areál, zrúcaniny horného hradu, rotunda, kaštieľ) ---
  // zrúcaniny a rotundu kreslí buildCastle(), kaštieľ a kapitánsky dom buildBuildings() ako renesančné budovy
  let castle=null;
  const cl=landmarks.find(l=>l.kind==='castle') || landmarks.find(l=>/hrad|zámok/i.test(l.name||''))
        || buildings.find(b=>b.historic==='castle' || /hrad|zámok/i.test(b.name||''));
  if(cl){
    const c=centroid(cl.pts), poly=cl.pts, inC=(x,z)=>pointInPoly(x,z,poly);
    castle={ cx:c.x, cz:c.z, name:cl.name||'Levický hrad', pts:poly, walls:[], gate:null };
    for(const b of buildings){
      if(b.kind==='ruins' && Math.hypot(b.cx-c.x,b.cz-c.z)<260) b.ruin=true;           // zrúcaniny hradu a opevnenia
      else if(/rotunda/i.test(b.name||'')) b.rotunda=true;
      else if(inC(b.cx,b.cz) || b.historic==='manor') b.manor=true;                       // kaštieľ, kapitánsky dom, bašty
    }
    const parts=buildings.filter(b=>(b.ruin||b.rotunda||b.manor) && Math.hypot(b.cx-c.x,b.cz-c.z)<200);
    const inBld=(x,z)=>parts.some(b=>pointInPoly(x,z,b.pts));
    // brána: tam, kde do areálu vchádza cesta z juhu (inak najjužnejší bod obvodu)
    let gate=null;
    for(let i=0;i<poly.length;i++){
      const a=poly[i], b=poly[(i+1)%poly.length];
      for(const s of roadSegs){
        const d=(b.x-a.x)*(s.bz-s.az)-(b.z-a.z)*(s.bx-s.ax); if(Math.abs(d)<1e-9) continue;
        const t=((s.ax-a.x)*(s.bz-s.az)-(s.az-a.z)*(s.bx-s.ax))/d, u=((s.ax-a.x)*(b.z-a.z)-(s.az-a.z)*(b.x-a.x))/d;
        if(t<0||t>1||u<0||u>1) continue;
        const x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t;
        if(!gate || z>gate.z) gate={ x, z, ex:b.x-a.x, ez:b.z-a.z };
      }
    }
    if(!gate){ let k=0; for(let i=1;i<poly.length;i++) if(poly[i].z>poly[k].z) k=i;
      const a=poly[k], b=poly[(k+1)%poly.length]; gate={ x:a.x, z:a.z, ex:b.x-a.x, ez:b.z-a.z }; }
    { const L=Math.hypot(gate.ex,gate.ez)||1; gate.ex/=L; gate.ez/=L; }
    // ak cesta do hradu vedie cez budovu (Dobóovský kaštieľ), bránou je prejazd v nej – samostatná veža netreba
    if(parts.some(b=>b.passages && b.passages.some(q=>pointSegDist(gate.x,gate.z,q.ax,q.az,q.bx,q.bz)<4))){ gate.inBuilding=true; }
    castle.gate=gate;
    // hradby po obvode (kúsky ≤ 6 m): medzery tam, kde vedie cesta a kde stenu tvorí budova
    for(let i=0;i<poly.length;i++){
      const a=poly[i], b=poly[(i+1)%poly.length], L=Math.hypot(b.x-a.x,b.z-a.z), n=Math.max(1,Math.ceil(L/6));
      for(let k=0;k<n;k++){
        const p={x:a.x+(b.x-a.x)*k/n, z:a.z+(b.z-a.z)*k/n}, q={x:a.x+(b.x-a.x)*(k+1)/n, z:a.z+(b.z-a.z)*(k+1)/n};
        const mx=(p.x+q.x)/2, mz=(p.z+q.z)/2;
        if(Math.hypot(mx-gate.x,mz-gate.z)<6.5 || distToRoad(mx,mz)<1.5 || inBld(mx,mz)) continue;
        castle.walls.push({ ax:p.x, az:p.z, bx:q.x, bz:q.z });
      }
    }
    // kolízie: hradby ako tenké pásy, brána ako dva piliere okolo priechodu
    const rect=(cx,cz,dx,dz,a,t,id)=>{ const nx=-dz, nz=dx;
      const pts=[[-a,-t],[a,-t],[a,t],[-a,t]].map(([u,v])=>({ x:cx+dx*u+nx*v, z:cz+dz*u+nz*v }));
      buildings.push({ pts, cx, cz, area:4*a*t, levels:0, name:'hradby', type:'wall', noRender:true, id }); };
    castle.walls.forEach((w,i)=>{ const L=Math.hypot(w.bx-w.ax,w.bz-w.az)||1;
      rect((w.ax+w.bx)/2,(w.az+w.bz)/2,(w.bx-w.ax)/L,(w.bz-w.az)/L,L/2+.3,.55,-1000-i); });
    if(!gate.inBuilding) for(const s of [-1,1]) rect(gate.x+gate.ex*s*3.05, gate.z+gate.ez*s*3.05, gate.ex, gate.ez, 1.15, 3.6, -900+s);
  }

  // --- fontána na Námestí hrdinov (mimo vozovky) ---
  let fountain=null;
  const sq=roads.find(r=>/Námestie hrdinov/i.test(r.name||''));
  if(sq){
    const c=centroid(sq.pts);
    const inBld=(x,z)=>buildings.some(b=>Math.hypot(b.cx-x,b.cz-z)<60 && pointInPoly(x,z,b.pts));
    outer: for(let rad=0; rad<=60; rad+=4){
      for(let k=0;k<(rad?16:1);k++){
        const a=k/16*Math.PI*2, x=c.x+Math.cos(a)*rad, z=c.z+Math.sin(a)*rad;
        if(distToRoad(x,z)>7 && !inBld(x,z)){ fountain={ x, z }; break outer; }
      }
    }
    if(fountain){
      const fp=[]; for(let k=0;k<8;k++){ const a=k/8*Math.PI*2; fp.push({x:fountain.x+Math.cos(a)*4.6, z:fountain.z+Math.sin(a)*4.6}); }
      buildings.push({ pts:fp, cx:fountain.x, cz:fountain.z, area:60, levels:0, name:'fontána', type:'fountain', noRender:true, id:-7 });
    }
  }

  const bldGrid=makeGrid(35);
  for(const b of buildings){
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
    for(const p of b.pts){ if(p.x<x0)x0=p.x; if(p.x>x1)x1=p.x; if(p.z<z0)z0=p.z; if(p.z>z1)z1=p.z; }
    b.rad=Math.max(...b.pts.map(p=>Math.hypot(p.x-b.cx,p.z-b.cz)))+3;
    for(let x=x0;x<x1+25;x+=25) for(let z=z0;z<z1+25;z+=25)
      bldGrid.add(Math.min(x,x1), Math.min(z,z1), b);
  }
  // --- obchody a benzínky (OSM) → budova, v ktorej sú; benzínka → jej prestrešenie ---
  const BIG=/^(supermarket|hypermarket|mall|department_store|doityourself|furniture|electronics|garden_centre|variety_store|wholesale)$/;
  const PRI=k=>/^(mall|department_store)$/.test(k)?3 : /^(supermarket|hypermarket)$/.test(k)?2 : 1;
  for(const p of pois){
    const near=[...new Set(bldGrid.query(p.x,p.z,[]))]; let host=null, bd=22;
    for(const b of near){ if(b.noRender||b.canopy) continue;
      if(pointInPoly(p.x,p.z,b.pts)){ host=b; bd=0; break; }
      for(let i=0;i<b.pts.length;i++){ const a=b.pts[i], c=b.pts[(i+1)%b.pts.length], d=pointSegDist(p.x,p.z,a.x,a.z,c.x,c.z); if(d<bd){ bd=d; host=b; } } }
    p.host=host;
    if(p.kind==='fuel'){ let cb=null, cd=45;
      for(const b of near) if(b.canopy && !b.fuel){ const d=Math.hypot(b.cx-p.x,b.cz-p.z); if(d<cd){ cd=d; cb=b; } }
      if(cb){ cb.fuel=p; p.canopy=cb; } continue; }
    const known=BRANDS.some(r=>r.re.test((p.brand||'')+' '+(p.name||'')));
    if(host && host.area>350 && (BIG.test(p.kind) || (known && host.area>600)) && (!host.shop || PRI(p.kind)>PRI(host.shop.kind))) host.shop=p;
  }

  // --- vodné toky (kolízie) ---
  const riverSegs=[];
  for(const wtr of waters){
    const hw = WATER_HW[wtr.kind]||4;
    for(let i=0;i<wtr.pts.length-1;i++){
      const a=wtr.pts[i], b=wtr.pts[i+1];
      riverSegs.push({ ax:a.x, az:a.z, bx:b.x, bz:b.z, hw });
    }
  }

  // --- štart: cesta pri Levickom hrade (inak pri Námestí hrdinov / v centre) ---
  const anchor=castle? {x:castle.cx, z:castle.cz} : (fountain || {x:0,z:0});
  const spawn=pickSpawn(roadSegs, anchor.x, anchor.z, bldGrid);

  WORLD={ roads, buildings, waters, rails, parks, landmarks, castle, fountain, trees, treeRows, woods, sports, paved, pois, busStops, busLines, crossings, busStation,
          minX,minZ,maxX,maxZ, roadSegs, roadGrid, bldGrid, riverSegs, spawn };
  return WORLD;
}
// miesto štartu: úsek cesty 55–120 m od bodu x,z, ktorý k nemu smeruje a výhľad nezakrýva budova
function pickSpawn(segs, x, z, bldGrid){
  const near=[];
  const blocked=(px,pz)=>{ bldGrid.query(px,pz,near);
    return near.some(b=>b.type!=='castle' && b.type!=='fountain' && pointInPoly(px,pz,b.pts)); };
  let best=null, bs=1e18;
  for(const s of segs){
    const L=Math.hypot(s.bx-s.ax,s.bz-s.az); if(L<14) continue;
    const mx=(s.ax+s.bx)/2, mz=(s.az+s.bz)/2, d=Math.hypot(x-mx,z-mz);
    if(d<55 || d>160) continue;
    let h=Math.atan2(s.bz-s.az, s.bx-s.ax);
    if((x-mx)*Math.cos(h)+(z-mz)*Math.sin(h)<0) h+=Math.PI;     // smerom k cieľu
    let off=Math.abs(Math.atan2(z-mz,x-mx)-h); if(off>Math.PI) off=2*Math.PI-off;
    let sc=Math.abs(d-80) + off*120 + (s.rank<=5?0:150) + (L<30?40:0);
    if(sc>=bs) continue;
    for(let k=1;k<=8;k++){ const t=k/8*(d-28)/d;                  // výhľad (bez samotného hradu)
      if(blocked(mx+(x-mx)*t, mz+(z-mz)*t)){ sc+=400; break; } }
    if(sc<bs){ bs=sc; best={ x:mx, z:mz, h }; }
  }
  return best || { x, z, h:0 };
}

/* ---------------- 4. offline záložný svet (bez OSM) ---------------- */
function fallbackWorld(){
  console.warn('Offline režim – generujem záložný svet.');
  const roads=[], buildings=[], waters=[], rails=[], parks=[], landmarks=[];
  // jednoduchá sieť: okružná + lúčové ulice
  const ring=[]; for(let i=0;i<32;i++){ const a=i/32*Math.PI*2;
    ring.push({ x:Math.cos(a)*650, z:Math.sin(a)*480 }); } ring.push(ring[0]);
  roads.push({ pts:ring, hw:'tertiary', name:'Okružná', len:3000, id:-1 });
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2;
    roads.push({ pts:[{x:Math.cos(a)*650,z:Math.sin(a)*480},{x:Math.cos(a)*180,z:Math.sin(a)*130}], hw:'residential', name:null, len:500, id:-2-i });
  }
  for(let i=0;i<150;i++){
    const a=Math.random()*7, r=200+Math.random()*400;
    const x=Math.cos(a)*r*1.3, z=Math.sin(a)*r;
    const dRing=Math.hypot(x/650, z/480); // ~1 = na okružnej ceste → vynechať
    if(Math.abs(dRing-1)<0.12) continue;
    buildings.push({ pts:[{x:x-8,z:z-6},{x:x+8,z:z-6},{x:x+8,z:z+6},{x:x-8,z:z+6}],
      cx:x,cz:z,area:192,levels:2+(i%3),name:null,type:'house',id:-100-i });
  }
  waters.push({ pts:[{x:-900,z:-700},{x:-850,z:0},{x:-900,z:700}], kind:'river', name:'Hron' });
  const roadSegs=[]; const roadGrid=makeGrid(40);
  for(const r of roads) for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i],b=r.pts[i+1];
    const seg={ax:a.x,az:a.z,bx:b.x,bz:b.z,hw:HW_CLASS[r.hw]||3,rank:RANK[r.hw]??5,name:r.name};
    roadSegs.push(seg);
    const steps=Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/20));
    for(let s=0;s<=steps;s++) roadGrid.add(a.x+(b.x-a.x)*s/steps, a.z+(b.z-a.z)*s/steps, seg); }
  const bldGrid=makeGrid(35);
  for(const b of buildings){ b.rad=Math.hypot(8,6)+3; bldGrid.add(b.cx,b.cz,b); }
  const riverSegs=[]; for(const wtr of waters) for(let i=0;i<wtr.pts.length-1;i++){ const a=wtr.pts[i],b=wtr.pts[i+1];
    riverSegs.push({ax:a.x,az:a.z,bx:b.x,bz:b.z,hw:WATER_HW.river}); }
  return { roads,buildings,waters,rails,parks,landmarks, castle:{cx:0,cz:0,s:1,name:'Zámok'}, fountain:null, trees:[], treeRows:[], woods:[], sports:[], paved:[], pois:[], busStops:[], busLines:[], crossings:[],
    minX:-1200,minZ:-900,maxX:1200,maxZ:900, roadSegs,roadGrid,bldGrid,riverSegs,
    spawn:{ x:650, z:0, h:Math.PI/2 } };
}

/* ---------------- 4b. terén: DMR 5.0 (ÚGKK SR) ---------------- */
// mriežka výšok (krok 8 m) zo skutočného laserového skenovania; bez nej je svet rovný
const DEM={ ok:false };
const GEOID_N=43.0;   // ≈ výška kvázigeoidu nad elipsoidom pri Leviciach (ETRS89 → m n. m.)
function initDEM(){
  const d=window.LEVICE_DEM; DEM.ok=false;
  if(!d || !WORLD || WORLD.minX!==-d.half || WORLD.maxX!==d.half || WORLD.minZ!==-d.half || WORLD.maxZ!==d.half) return;
  const raw=atob(d.b64), n=d.n, H=new Float32Array(n*n);
  for(let i=0;i<n*n;i++) H[i]=(raw.charCodeAt(2*i) | raw.charCodeAt(2*i+1)<<8)*d.unit;
  Object.assign(DEM,{ ok:true, n, step:d.step, x0:-d.half, z0:-d.half, H, base:d.base });
}
// výška terénu – presne tie isté trojuholníky ako sieť terénu (cesty, auto aj chodci sedia na povrchu)
function groundH(x,z){
  if(!DEM.ok) return 0;
  const n=DEM.n, s=DEM.step;
  let fx=(x-DEM.x0)/s, fz=(z-DEM.z0)/s;
  fx=fx<0?0:(fx>n-1.0001?n-1.0001:fx); fz=fz<0?0:(fz>n-1.0001?n-1.0001:fz);
  const i=fx|0, j=fz|0, u=fx-i, v=fz-j, H=DEM.H, k=j*n+i;
  const a=H[k], b=H[k+1], c=H[k+n], d=H[k+n+1];
  return (u+v<=1) ? a+(b-a)*u+(c-a)*v : d+(c-d)*(1-u)+(b-d)*(1-v);
}
// tieňovaný reliéf (svetlo zo severozápadu) ako plátno n×n – na zem a minimapu (násobením)
function demShade(strength){
  const n=DEM.n, cv=document.createElement('canvas'); cv.width=cv.height=n;
  const g=cv.getContext('2d'), img=g.createImageData(n,n), H=DEM.H, s=DEM.step;
  const L=[-1,1.4,-1], ll=Math.hypot(...L); L[0]/=ll; L[1]/=ll; L[2]/=ll;
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){
    const k=j*n+i, hx=(H[j*n+Math.min(n-1,i+1)]-H[j*n+Math.max(0,i-1)])/(2*s), hz=(H[Math.min(n-1,j+1)*n+i]-H[Math.max(0,j-1)*n+i])/(2*s);
    const nl=Math.hypot(hx,1,hz), d=(-hx*L[0]+L[1]-hz*L[2])/nl;
    const v=255*Math.max(.55, Math.min(1, 1+(d-L[1])*strength));
    img.data[4*k]=img.data[4*k+1]=img.data[4*k+2]=v; img.data[4*k+3]=255;
  }
  g.putImageData(img,0,0); return cv;
}

/* ---------------- 5. Three.js scéna ---------------- */
let renderer, scene, camera, sun, carGroup, bodyGroup, wheels=[], skidMat;
const SKIDS=[]; const MAX_SKIDS=900;
let groundTex=null;

function initThree(){
  renderer=new THREE.WebGLRenderer({ canvas:document.getElementById('game'), antialias:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, IS_TOUCH? 1.5 : 2));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();
  const sky=0xbfd9e8; scene.background=new THREE.Color(sky); scene.fog=new THREE.Fog(sky,260,950);
  camera=new THREE.PerspectiveCamera(60, innerWidth/innerHeight, .5, 2000);
  camera.position.set(0,10,-18);
  const hemi=new THREE.HemisphereLight(0xdfeaf5, 0x9a9080, .62); scene.add(hemi);
  sun=new THREE.DirectionalLight(0xfff2d8, .75);
  sun.position.set(60,90,40); sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048); sun.shadow.bias=-0.0006;
  const sc=sun.shadow.camera; sc.left=-90; sc.right=90; sc.top=90; sc.bottom=-90; sc.near=10; sc.far=400;
  scene.add(sun); scene.add(sun.target);
  window.addEventListener('resize', ()=>{
    camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight);
  });
}

function buildGroundTexture(){
  const w=WORLD;
  const maxTex=Math.min(4096, renderer.capabilities.maxTextureSize||2048);
  const ppm=Math.min(maxTex/Math.max(w.maxX-w.minX,w.maxZ-w.minZ), 2);
  const cw=Math.round((w.maxX-w.minX)*ppm), ch=Math.round((w.maxZ-w.minZ)*ppm);
  const cv=document.createElement('canvas'); cv.width=cw; cv.height=ch;
  const g=cv.getContext('2d');
  const X=x=>(x-w.minX)*ppm, Z=z=>(z-w.minZ)*ppm;
  const path=(pts,close)=>{ g.beginPath(); pts.forEach((pt,i)=> i? g.lineTo(X(pt.x),Z(pt.z)) : g.moveTo(X(pt.x),Z(pt.z))); if(close) g.closePath(); };
  // tráva + jemný šum
  g.fillStyle='#8fae6e'; g.fillRect(0,0,cw,ch);
  for(let i=0;i<cw*ch/90;i++){
    g.fillStyle=Math.random()<.5?'rgba(80,110,60,.10)':'rgba(220,230,180,.10)';
    g.fillRect(Math.random()*cw, Math.random()*ch, 2+Math.random()*4, 2+Math.random()*4);
  }
  // tieňovanie reliéfu
  if(DEM.ok){ g.save(); g.globalCompositeOperation='multiply'; g.imageSmoothingEnabled=true; g.drawImage(demShade(1.6),0,0,cw,ch); g.restore(); }
  // polia, parky, trávniky, cintoríny, záhradky, lesíky, ihriská, parkoviská (OSM)
  const GC={ park:'#7dac5a', garden:'#84b05f', village_green:'#86b35f', recreation_ground:'#88b462', grass:'#8bb866', meadow:'#9cbd71',
    cemetery:'#8da37b', allotments:'#98b26a', farmland:'#c8bd84', vineyard:'#a8ae6e', plant_nursery:'#8fb062' };
  for(const p of w.parks){
    g.fillStyle=GC[p.kind]||'#86b260'; path(p.pts,true); g.fill();
    if(p.kind==='cemetery'){                     // hroby: malé sivé obdĺžniky v riadkoch (bez orezávania – rýchle)
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const q of p.pts){ x0=Math.min(x0,q.x); x1=Math.max(x1,q.x); z0=Math.min(z0,q.z); z1=Math.max(z1,q.z); }
      g.fillStyle='#b9b4aa';
      for(let z=z0;z<z1;z+=3.2) for(let x=x0+(Math.round(z)%2);x<x1;x+=2.2) if(pointInPoly(x,z,p.pts)) g.fillRect(X(x),Z(z),1*ppm,1.9*ppm);
    }
  }
  for(const wd of w.woods){ g.fillStyle=wd.kind==='scrub'||wd.kind==='heath'?'#6f9851':'#5d8946'; path(wd.pts,true); g.fill(); }
  for(const sp of w.sports){
    g.fillStyle=sp.kind==='playground'?'#d7c79e':sp.kind==='pitch'?'#5c9c4b':'#78a658'; path(sp.pts,true); g.fill();
    if(sp.kind==='pitch'){ g.strokeStyle='rgba(255,255,255,.75)'; g.lineWidth=Math.max(1,.12*ppm); path(sp.pts,true); g.stroke(); }
  }
  g.fillStyle='#9a9a97'; for(const pv of w.paved){ path(pv.pts,true); g.fill(); }
  // dvory / chodníky okolo budov
  g.fillStyle='#c9c3b3'; g.strokeStyle='#c9c3b3'; g.lineWidth=4*ppm; g.lineJoin='round';
  for(const b of w.buildings){ if(b.noRender) continue; path(b.pts,true); g.fill(); g.stroke(); }
  // voda
  g.lineCap='round'; g.lineJoin='round';
  for(const wtr of w.waters){
    const wd=(WATER_HW[wtr.kind]||4)*2*ppm;
    g.strokeStyle='#6b9a6a'; g.lineWidth=wd+5*ppm; path(wtr.pts); g.stroke();
    g.strokeStyle='#5f9fc6'; g.lineWidth=wd; path(wtr.pts); g.stroke();
  }
  // štrkové lôžko železnice
  for(const r of w.rails){ g.strokeStyle='#8d8780'; g.lineWidth=Math.max(2,3.6*ppm); path(r.pts); g.stroke(); }
  groundTex=new THREE.CanvasTexture(cv);
  groundTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
}

function buildGround(){
  const w=WORLD, mat=new THREE.MeshLambertMaterial({ map:groundTex });
  let ground;
  if(DEM.ok){   // zvlnený terén: vrchol v každom bode mriežky DMR, v dieloch 40×40 polí (kreslia sa len viditeľné)
    const n=DEM.n, H=DEM.H, S=DEM.step, C=40;
    const hAt=(i,j)=>H[Math.max(0,Math.min(n-1,j))*n+Math.max(0,Math.min(n-1,i))];
    for(let cj=0;cj<n-1;cj+=C) for(let ci=0;ci<n-1;ci+=C){
      const ni=Math.min(C,n-1-ci)+1, nj=Math.min(C,n-1-cj)+1;
      const pos=new Float32Array(ni*nj*3), nrm=new Float32Array(ni*nj*3), uv=new Float32Array(ni*nj*2), idx=[];
      for(let j=0;j<nj;j++) for(let i=0;i<ni;i++){
        const gi=ci+i, gj=cj+j, k=j*ni+i, x=DEM.x0+gi*S, z=DEM.z0+gj*S;
        pos[3*k]=x; pos[3*k+1]=H[gj*n+gi]; pos[3*k+2]=z;
        const hx=(hAt(gi+1,gj)-hAt(gi-1,gj))/(2*S), hz=(hAt(gi,gj+1)-hAt(gi,gj-1))/(2*S), l=Math.hypot(hx,1,hz);
        nrm[3*k]=-hx/l; nrm[3*k+1]=1/l; nrm[3*k+2]=-hz/l;          // normála zo spoločnej mriežky → bez švov medzi dielmi
        uv[2*k]=(x-w.minX)/(w.maxX-w.minX); uv[2*k+1]=1-(z-w.minZ)/(w.maxZ-w.minZ);
      }
      for(let j=0;j<nj-1;j++) for(let i=0;i<ni-1;i++){ const a=j*ni+i, b=a+1, c=a+ni, d=c+1; idx.push(a,c,b, b,c,d); }   // uhlopriečka b–c ako v groundH()
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('normal',new THREE.BufferAttribute(nrm,3));
      geo.setAttribute('uv',new THREE.BufferAttribute(uv,2)); geo.setIndex(idx); geo.computeBoundingSphere();
      const m=new THREE.Mesh(geo,mat); m.receiveShadow=true; scene.add(m);
    }
    return;
  }else{
    ground=new THREE.Mesh(new THREE.PlaneGeometry(w.maxX-w.minX, w.maxZ-w.minZ), mat);
    ground.rotation.x=-Math.PI/2;
    ground.position.set((w.minX+w.maxX)/2, 0, (w.minZ+w.maxZ)/2);
  }
  ground.receiveShadow=true;
  scene.add(ground);
}

/* --- 3D pásy (cesty, čiary, koľajnice) položené na teréne --- */
const ROAD_Y=0.06;   // výška nad terénom
// na teréne treba body navyše tam, kde sa terén pod cestou láme (stred aj okraje pásu, presnosť 4 cm)
function densify(pts, hw){
  if(!DEM.ok) return pts;
  const out=[pts[0]];
  const dev=(a,b)=>{ const L=Math.hypot(b.x-a.x,b.z-a.z)||1, nx=-(b.z-a.z)/L*hw, nz=(b.x-a.x)/L*hw; let m=0;
    for(const o of [-1,0,1]){ const ax=a.x+nx*o, az=a.z+nz*o, bx=b.x+nx*o, bz=b.z+nz*o, ha=groundH(ax,az), hb=groundH(bx,bz);
      for(const t of [.2,.4,.5,.6,.8]) m=Math.max(m, Math.abs(groundH(ax+(bx-ax)*t, az+(bz-az)*t)-(ha+(hb-ha)*t))); }
    return m; };
  const rec=(a,b,d)=>{ const L=Math.hypot(b.x-a.x,b.z-a.z);
    if(d<10 && L>3 && (L>24 || dev(a,b)>.04)){ const m={ x:(a.x+b.x)/2, z:(a.z+b.z)/2 }; rec(a,m,d+1); rec(m,b,d+1); }
    else out.push(b); };
  for(let i=1;i<pts.length;i++) rec(pts[i-1],pts[i],0);
  return out;
}
function newBuilder(){ return { pos:[], idx:[] }; }
function addRibbon(B, pts, hw, y, hf){
  hf=hf||groundH;
  const n=pts.length; if(n<2) return;
  const base=B.pos.length/3, V=[]; let need3=false;
  for(let i=0;i<n;i++){
    let dx0=0,dz0=0,dx1=0,dz1=0;
    if(i>0){ dx0=pts[i].x-pts[i-1].x; dz0=pts[i].z-pts[i-1].z; const l=Math.hypot(dx0,dz0)||1; dx0/=l; dz0/=l; }
    if(i<n-1){ dx1=pts[i+1].x-pts[i].x; dz1=pts[i+1].z-pts[i].z; const l=Math.hypot(dx1,dz1)||1; dx1/=l; dz1/=l; }
    if(i===0){ dx0=dx1; dz0=dz1; } if(i===n-1){ dx1=dx0; dz1=dz0; }
    let mx=-dz0-dz1, mz=dx0+dx1; const ml=Math.hypot(mx,mz);
    let sc=1;
    if(ml<1e-3){ mx=-dz0; mz=dx0; } else { mx/=ml; mz/=ml; sc=1/Math.max(.5, mx*-dz0+mz*dx0); }
    const ox=mx*hw*sc, oz=mz*hw*sc, x=pts[i].x, z=pts[i].z;
    const hl=hf(x+ox,z+oz), hc=hf(x,z), hr=hf(x-ox,z-oz);
    if(Math.abs(hc-(hl+hr)/2)>.03) need3=true;                 // priečny zlom terénu → aj stredový bod
    V.push(x+ox,hl+y,z+oz, x,hc+y,z, x-ox,hr+y,z-oz);
  }
  if(need3){                                                   // okraj – stred – okraj
    for(const v of V) B.pos.push(v);
    for(let i=0;i<n-1;i++){ const a=base+i*3; B.idx.push(a,a+3,a+1, a+1,a+3,a+4,  a+1,a+4,a+2, a+2,a+4,a+5); }   // CCW zhora
  }else{
    for(let i=0;i<n;i++) B.pos.push(V[9*i],V[9*i+1],V[9*i+2], V[9*i+6],V[9*i+7],V[9*i+8]);
    for(let i=0;i<n-1;i++){ const a=base+i*2; B.idx.push(a,a+2,a+1, a+1,a+2,a+3); }
  }
}
function addDisc(B,x,z,r,y,seg,hf){
  hf=hf||groundH; seg=seg||10; const c=B.pos.length/3, hc=hf(x,z); B.pos.push(x,hc+y,z);
  const ring=f=>{ const R=[]; for(let k=0;k<seg;k++){ const a=k/seg*Math.PI*2, px=x+Math.cos(a)*r*f, pz=z+Math.sin(a)*r*f; R.push([px,hf(px,pz),pz]); } return R; };
  const outer=ring(1), inner=ring(.5);
  const two=inner.some((p,k)=>Math.abs(p[1]-(hc+outer[k][1])/2)>.03);   // vnútorný kruh len na zlomenom teréne
  if(!two){ for(const p of outer) B.pos.push(p[0],p[1]+y,p[2]); for(let k=0;k<seg;k++) B.idx.push(c, c+1+(k+1)%seg, c+1+k); return; }
  for(const p of inner) B.pos.push(p[0],p[1]+y,p[2]); for(const p of outer) B.pos.push(p[0],p[1]+y,p[2]);
  for(let k=0;k<seg;k++){ const k1=(k+1)%seg, i0=c+1+k, i1=c+1+k1, o0=c+1+seg+k, o1=c+1+seg+k1;
    B.idx.push(c,i1,i0, i0,i1,o0, o0,i1,o1); }
}
function addQuad(B, x,z, dx,dz, hl,hw, y, hf){   // obdĺžnik so stredom x,z, smer dx,dz (jednotkový)
  hf=hf||groundH;
  const nx=-dz, nz=dx, c=B.pos.length/3;
  for(const [px,pz] of [[x-dx*hl+nx*hw,z-dz*hl+nz*hw],[x-dx*hl-nx*hw,z-dz*hl-nz*hw],[x+dx*hl+nx*hw,z+dz*hl+nz*hw],[x+dx*hl-nx*hw,z+dz*hl-nz*hw]])
    B.pos.push(px,hf(px,pz)+y,pz);
  B.idx.push(c,c+2,c+1, c+1,c+2,c+3);
}
function builderMesh(B, color, order, opts){
  if(!B.idx.length) return null;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos,3));
  geo.setIndex(B.pos.length/3>65535 ? new THREE.Uint32BufferAttribute(B.idx,1) : new THREE.Uint16BufferAttribute(B.idx,1));
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  // vrstvy ciest sa kreslia v poradí (renderOrder), so zdvihnutím hĺbky nad terén
  const mat=new THREE.MeshLambertMaterial(Object.assign({ color, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6 }, opts||{}));
  const m=new THREE.Mesh(geo,mat); m.renderOrder=order; m.receiveShadow=true;
  scene.add(m); return m;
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
function buildRoads3D(){
  const w=WORLD;
  const curb=newBuilder(), minor=newBuilder(), resid=newBuilder(), main=newBuilder(), marks=newBuilder();
  prepCrossings();
  const nearXing=(x,z,r)=>w.xingGrid.query(x,z,[]).some(c=>Math.hypot(c.x-x,c.z-z)<r);
  for(const r of w.roads){
    const hw=HW_CLASS[r.hw]||3, rank=RANK[r.hw]??5;
    const B= rank<=4? main : (rank<=6? resid : minor);
    const hf=r.deckH? (x,z)=>deckAtRoad(r,x,z) : groundH;          // most: výška mostovky
    const dp=r.deckH? r.pts : densify(r.pts, hw+1.3);
    addRibbon(curb, dp, hw+1.3, ROAD_Y, hf);
    addRibbon(B, dp, hw, ROAD_Y, hf);
    // zaoblené konce a ostré zákruty (križovatky)
    const n=r.pts.length;
    addDisc(curb, r.pts[0].x, r.pts[0].z, hw+1.3, ROAD_Y, 0, hf); addDisc(curb, r.pts[n-1].x, r.pts[n-1].z, hw+1.3, ROAD_Y, 0, hf);
    addDisc(B, r.pts[0].x, r.pts[0].z, hw, ROAD_Y, 0, hf);         addDisc(B, r.pts[n-1].x, r.pts[n-1].z, hw, ROAD_Y, 0, hf);
    for(let i=1;i<n-1;i++){
      const a=r.pts[i-1], p=r.pts[i], b=r.pts[i+1];
      const d0x=p.x-a.x, d0z=p.z-a.z, d1x=b.x-p.x, d1z=b.z-p.z;
      const cos=(d0x*d1x+d0z*d1z)/((Math.hypot(d0x,d0z)*Math.hypot(d1x,d1z))||1);
      if(cos<0.3){ addDisc(curb,p.x,p.z,hw+1.3,ROAD_Y,0,hf); addDisc(B,p.x,p.z,hw,ROAD_Y,0,hf); }
    }
    // prerušovaná stredová čiara na hlavných cestách
    if(rank<=4 && (r.len>60 || r.ramp)) walkPolyline(r.pts, 9, 4, (x,z,dx,dz)=>{ if(!nearXing(x+dx*1.5,z+dz*1.5,3.6)) addQuad(marks, x+dx*1.5, z+dz*1.5, dx,dz, 1.5,.1, ROAD_Y, hf); });
  }
  // zebry: biele pásy (0,5 m) rovnobežné so smerom jazdy, cez celú šírku vozovky
  for(const c of w.xings){
    const hf=c.road.deckH? (x,z)=>deckAtRoad(c.road,x,z) : groundH, nx=-c.dz, nz=c.dx;
    const n=Math.max(2, Math.floor(2*c.hw-.2));
    for(let k=0;k<n;k++){ const o=k-(n-1)/2; addQuad(marks, c.x+nx*o, c.z+nz*o, c.dx, c.dz, 1.6, .25, ROAD_Y, hf); }
  }
  builderMesh(curb, 0xbdb8ae, 1);
  builderMesh(minor, 0x7a7d82, 2);
  builderMesh(resid, 0x65686e, 3);
  builderMesh(main, 0x56595f, 4);
  builderMesh(marks, 0xf4f4f0, 5);

  // koľajnice
  const rails=newBuilder();
  for(const r0 of w.rails){
    const r={ pts:r0.deckH? r0.pts : densify(r0.pts,1.5) }, hfr=r0.deckH? (x,z)=>deckAtRoad(r0,x,z) : groundH;
    for(const off of [-.75,.75]){
      const sh=r.pts.map((p,i)=>{ const a=r.pts[Math.max(0,i-1)], b=r.pts[Math.min(r.pts.length-1,i+1)];
        const L=Math.hypot(b.x-a.x,b.z-a.z)||1; return { x:p.x-(b.z-a.z)/L*off, z:p.z+(b.x-a.x)/L*off }; });
      addRibbon(rails, sh, .07, ROAD_Y, hfr);
    }
  }
  builderMesh(rails, 0x3d3a38, 6);
}

// voľné miesto (mimo ciest a budov)
function isFree(x,z,margin){
  const nr=nearestRoad(x,z); if(nr && nr.d < nr.seg.hw+margin) return false;
  const out=[]; WORLD.bldGrid.query(x,z,out);
  for(const b of out){
    if(Math.hypot(b.cx-x,b.cz-z)>b.rad+margin) continue;
    if(pointInPoly(x,z,b.pts)) return false;
    for(let i=0;i<b.pts.length;i++){ const a=b.pts[i], c=b.pts[(i+1)%b.pts.length];
      if(pointSegDist(x,z,a.x,a.z,c.x,c.z)<margin) return false; }
  }
  return true;
}

/* --- budovy: procedurálne fasády podľa typu budovy + šikmé škridlové strechy na domoch ---
   Textúry sa kreslia pri spustení (nič sa nesťahuje). Jedna textúra = jedno pole fasády
   (šírka „bay" × výška poschodia); farbu omietky dodáva farba vrcholov (vynásobí sa s textúrou). */
const BSTY={   // bay = šírka opakovaného poľa (m), gf = výška prízemia, fh = poschodie, par = atika nad posledným poschodím
  house:  { bay:4.2, gf:3.0, fh:2.9, par:.3,  up:0, gr:1, pm:0, pv:[.05,.15] },   // pm/pv = textúra a hladký pás pre atiku
  panel:  { bay:7.2, gf:2.8, fh:2.8, par:.7,  up:2, gr:3, pm:2, pv:[.93,.96] },
  town:   { bay:3.4, gf:4.0, fh:3.3, par:.7,  up:4, gr:5, pm:4, pv:[.05,.15] },
  ind:    { bay:12,  gf:4.5, fh:4.0, par:.6,  up:6, gr:7, pm:6, pv:[.05,.15] },
  garage: { bay:3.0, gf:2.5, fh:2.5, par:.25, up:8, gr:8, pm:8, pv:[.90,.98] },
  manor:  { bay:3.6, gf:3.8, fh:3.6, par:.4,  up:11, gr:12, pm:11, pv:[.04,.12] },
  retail: { bay:6,   gf:6.2, fh:4.2, par:.9,  up:14, gr:14, pm:14, pv:[.05,.15] }   // veľká predajňa: plechový obklad   // renesančný kaštieľ / historické budovy hradu
};
const M_FLAT=9, M_TILE=10;
let BLD_TEX=null;     // textúry budov (používa ich aj hrad)
function texCanvas(w,h,draw){ const cv=document.createElement('canvas'); cv.width=w; cv.height=h; draw(cv.getContext('2d'),w,h); return cv; }
function plaster(g,w,h,c){ g.fillStyle=c||'#f3f2ef'; g.fillRect(0,0,w,h);
  for(let i=0;i<w*h/45;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.035)':'rgba(255,255,255,.06)'; g.fillRect(Math.random()*w,Math.random()*h,2,2); } }
// okno: tieň špalety, sklo s odleskom, rám, priečky, parapet
function win(g,x,y,w,h,o){
  o=o||{};
  g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(x-3,y-3,w+6,h+5);
  const gr=g.createLinearGradient(x,y,x+w*.6,y+h);
  gr.addColorStop(0,o.light?'#8ea3b6':'#647a90'); gr.addColorStop(.5,o.light?'#4a5d70':'#2f3d4c'); gr.addColorStop(1,'#1c2530');
  g.fillStyle=gr; g.fillRect(x,y,w,h);
  g.fillStyle='rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(x+w*.2,y); g.lineTo(x+w*.55,y); g.lineTo(x+w*.15,y+h); g.lineTo(x,y+h); g.lineTo(x,y+h*.6); g.fill();
  if(o.curtain){ g.fillStyle='rgba(235,228,215,.55)'; g.fillRect(x+3,y+3,w*.22,h-6); g.fillRect(x+w-3-w*.22,y+3,w*.22,h-6); }
  g.strokeStyle=o.frame||'#fbfbf8'; g.lineWidth=o.fw||4;
  g.strokeRect(x,y,w,h);
  g.lineWidth=(o.fw||4)*.75; g.beginPath();
  for(let c=1;c<(o.cols||2);c++){ const xx=x+w*c/(o.cols||2); g.moveTo(xx,y); g.lineTo(xx,y+h); }
  if(o.transom){ const yy=y+h*o.transom; g.moveTo(x,yy); g.lineTo(x+w,yy); }
  g.stroke();
  if(o.sill!==false){ g.fillStyle='#e4e1db'; g.fillRect(x-6,y+h+2,w+12,6); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(x-6,y+h+8,w+12,3); }
}
function buildingTextures(){
  const T=[];
  // 0 rodinný dom – poschodie (4,2 × 2,9 m)
  T[0]=texCanvas(256,256,(g)=>{ plaster(g,256,256); win(g,90,57,76,124,{curtain:true}); });
  // 1 rodinný dom – prízemie so soklom
  T[1]=texCanvas(256,256,(g)=>{ plaster(g,256,256); win(g,90,57,76,124,{curtain:true});
    g.fillStyle='#b9b1a4'; g.fillRect(0,216,256,40); g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(0,214,256,3); });
  // 2 panelák – poschodie (2 polia: okno + lodžia, 7,2 × 2,8 m), škáry panelov
  T[2]=texCanvas(512,256,(g)=>{ plaster(g,512,256,'#f5f5f3');
    win(g,43,37,170,137,{cols:3,frame:'#fdfdfd'});
    g.fillStyle='#3d4148'; g.fillRect(290,18,190,238);                                  // lodžia
    win(g,312,40,70,120,{cols:1,sill:false}); g.fillStyle='#2a3038'; g.fillRect(392,40,64,195);   // okno + balkónové dvere
    g.fillStyle='#e9e6df'; g.fillRect(284,160,202,96); g.fillStyle='rgba(0,0,0,.12)'; for(let x=290;x<486;x+=14) g.fillRect(x,164,2,88);  // zábradlie
    g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,0,512,3); g.fillRect(0,0,3,256); g.fillRect(256,0,2,256); });
  // 3 panelák – prízemie: malé okná pivníc a sokel
  T[3]=texCanvas(512,256,(g)=>{ plaster(g,512,256,'#f5f5f3');
    for(const x of [40,150,296,406]) win(g,x,60,70,56,{cols:1,sill:false});
    g.fillStyle='#a9a59d'; g.fillRect(0,200,512,56); g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,0,512,3); g.fillRect(0,0,3,200); });
  // 4 mestský dom – poschodie (3,4 × 3,3 m): vysoké okno, rímsa
  T[4]=texCanvas(256,256,(g)=>{ plaster(g,256,256);
    g.fillStyle='rgba(255,255,255,.5)'; g.fillRect(0,0,256,9); g.fillStyle='rgba(0,0,0,.2)'; g.fillRect(0,9,256,4);
    g.fillStyle='rgba(0,0,0,.08)'; g.fillRect(70,24,116,8);                            // nadokenná rímsa
    win(g,79,39,98,147,{transom:.3,curtain:true}); });
  // 5 mestský dom – prízemie (3,4 × 4,0 m): výklad, pás pre nápis, kamenný sokel
  T[5]=texCanvas(256,320,(g)=>{ plaster(g,256,320);
    g.fillStyle='rgba(0,0,0,.42)'; g.fillRect(8,30,240,36); g.fillStyle='rgba(255,255,255,.45)'; g.fillRect(40,44,176,8);
    win(g,30,80,196,208,{light:true,cols:3,transom:.18,sill:false,frame:'#3a3d42',fw:6});
    g.fillStyle='#aaa498'; g.fillRect(0,288,256,32); });
  // 6 hala – horná časť: vlnitý plech + pás okien (12 × 4 m)
  T[6]=texCanvas(512,256,(g)=>{ plaster(g,512,256,'#eceeee');
    for(let x=0;x<512;x+=8){ g.fillStyle='rgba(0,0,0,.09)'; g.fillRect(x,0,3,256); g.fillStyle='rgba(255,255,255,.12)'; g.fillRect(x+4,0,2,256); }
    win(g,24,60,464,52,{cols:8,sill:false,frame:'#d8dcde'}); });
  // 7 hala – prízemie: rolovacia brána + dvere
  T[7]=texCanvas(512,288,(g)=>{ plaster(g,512,288,'#eceeee');
    for(let x=0;x<512;x+=8){ g.fillStyle='rgba(0,0,0,.09)'; g.fillRect(x,0,3,288); g.fillStyle='rgba(255,255,255,.12)'; g.fillRect(x+4,0,2,288); }
    g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(36,44,178,244); g.fillStyle='#d4d7d9'; g.fillRect(42,50,166,238);
    g.fillStyle='rgba(0,0,0,.14)'; for(let y=56;y<288;y+=10) g.fillRect(42,y,166,3);
    g.fillStyle='rgba(0,0,0,.4)'; g.fillRect(380,150,50,138); g.fillStyle='#8d949a'; g.fillRect(384,154,42,134); });
  // 8 garáž (3 × 2,5 m): plechová brána
  T[8]=texCanvas(128,128,(g)=>{ plaster(g,128,128,'#ecebe8');
    g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(10,24,108,104); g.fillStyle='#d9dadb'; g.fillRect(14,28,100,100);
    g.fillStyle='rgba(0,0,0,.12)'; for(let x=18;x<114;x+=7) g.fillRect(x,28,2,100);
    g.fillStyle='#8b8f93'; g.fillRect(58,78,12,4); });
  // 9 plochá strecha: lepenka / štrk
  T[9]=texCanvas(256,256,(g)=>{ g.fillStyle='#cfcfcc'; g.fillRect(0,0,256,256);
    for(let i=0;i<5000;i++){ const v=150+Math.random()*90|0; g.fillStyle=`rgba(${v},${v},${v-6},.5)`; g.fillRect(Math.random()*256,Math.random()*256,2,2); }
    g.fillStyle='rgba(0,0,0,.12)'; for(let y=0;y<256;y+=64) g.fillRect(0,y,256,2); });
  // 10 škridla (2 × 2 m): rady oblých škridiel
  T[10]=texCanvas(256,256,(g)=>{ g.fillStyle='#e9e3dc'; g.fillRect(0,0,256,256);
    for(let r=0;r<6;r++){ const y=r*256/6, h=256/6, off=(r%2)*16;
      for(let x=-32;x<256+32;x+=32){ const xx=x+off, gr=g.createLinearGradient(xx,0,xx+32,0);
        gr.addColorStop(0,'rgba(0,0,0,.20)'); gr.addColorStop(.45,'rgba(255,255,255,.18)'); gr.addColorStop(1,'rgba(0,0,0,.26)');
        g.fillStyle=gr; g.beginPath(); g.moveTo(xx+1,y); g.lineTo(xx+31,y); g.lineTo(xx+31,y+h-6); g.quadraticCurveTo(xx+16,y+h+4,xx+1,y+h-6); g.fill(); }
      g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(0,y+h-4,256,4); } });
  // 11 kaštieľ – poschodie (3,6 × 3,6 m): renesančné okno s kamennou šambránou, rímsa
  T[11]=texCanvas(256,256,(g)=>{ plaster(g,256,256,'#f6f4ef');
    g.fillStyle='rgba(120,100,75,.10)'; g.fillRect(0,0,256,14); g.fillStyle='rgba(0,0,0,.16)'; g.fillRect(0,14,256,3);
    g.fillStyle='rgba(125,105,80,.22)'; g.fillRect(70,40,116,168); g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(64,36,128,6);
    win(g,82,52,92,144,{cols:2,transom:.32,curtain:true}); });
  // 12 kaštieľ – prízemie (3,6 × 3,8 m): menšie okno, bosáž (kvádre) v sokli
  T[12]=texCanvas(256,272,(g)=>{ plaster(g,256,272,'#f6f4ef');
    g.fillStyle='rgba(125,105,80,.22)'; g.fillRect(76,46,104,130); win(g,88,58,80,106,{cols:2,curtain:true});
    g.fillStyle='#cfc6b4'; g.fillRect(0,206,256,66);
    g.fillStyle='rgba(0,0,0,.22)'; for(let y=206;y<272;y+=22){ g.fillRect(0,y,256,3); for(let x=((y-206)/22%2)*32;x<256;x+=64) g.fillRect(x,y,3,22); } });
  // 14 plechový obklad predajne (6 × 4,2 m): zvislé lamely, vodorovné škáry
  T[14]=texCanvas(256,256,(g)=>{ g.fillStyle='#f3f4f5'; g.fillRect(0,0,256,256);
    for(let x=0;x<256;x+=16){ g.fillStyle='rgba(0,0,0,.07)'; g.fillRect(x,0,2,256); g.fillStyle='rgba(255,255,255,.5)'; g.fillRect(x+3,0,1,256); }
    g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(0,84,256,2); g.fillRect(0,170,256,2); });
  // 13 lomový kameň hradných múrov (2 × 2 m)
  T[13]=texCanvas(256,256,(g)=>{ g.fillStyle='#8f877b'; g.fillRect(0,0,256,256);
    const cols=['#d9d1c3','#cbc2b1','#bfb4a1','#ddd6c9','#c6bba8','#b4a996','#d2c8b5'];
    let y=0; while(y<256){ const h=Math.min(256-y, 14+(Math.random()*16|0)); let x=-(Math.random()*20|0);
      while(x<256){ const w=Math.min(256-x, 22+(Math.random()*40|0));
        g.fillStyle=cols[(Math.random()*cols.length)|0]; g.fillRect(x+2,y+2,w-3,h-3);
        g.fillStyle='rgba(255,255,255,.10)'; g.fillRect(x+2,y+2,w-3,2); g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(x+2,y+h-3,w-3,2);
        x+=w; }
      y+=h; }
    for(let i=0;i<3500;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.06)':'rgba(255,255,255,.06)'; g.fillRect(Math.random()*256,Math.random()*256,2,2); }
    for(let i=0;i<40;i++){ g.fillStyle='rgba(70,80,50,.10)'; g.beginPath(); g.arc(Math.random()*256,Math.random()*256,4+Math.random()*10,0,7); g.fill(); } });
  return T.map((cv,i)=>{ const t=new THREE.CanvasTexture(cv);
    t.wrapS=THREE.RepeatWrapping; t.wrapT=(i===1||i===3||i===5||i===7||i===8||i===12)?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;
    t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; });
}
// najmenší obdĺžnik okolo pôdorysu (natočený podľa niektorej steny)
function footprintOBB(pts, area){
  let best=null;
  for(let i=0;i<pts.length;i++){
    const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.5) continue;
    const ux=(c.x-a.x)/L, uz=(c.z-a.z)/L; let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(const p of pts){ const u=p.x*ux+p.z*uz, v=-p.x*uz+p.z*ux; if(u<u0)u0=u; if(u>u1)u1=u; if(v<v0)v0=v; if(v>v1)v1=v; }
    const A=(u1-u0)*(v1-v0); if(!best||A<best.A) best={A,ux,uz,u0,u1,v0,v1};
  }
  if(!best) return null;
  const o=best, um=(o.u0+o.u1)/2, vm=(o.v0+o.v1)/2, du=(o.u1-o.u0)/2, dv=(o.v1-o.v0)/2;
  const cx=um*o.ux-vm*o.uz, cz=um*o.uz+vm*o.ux;
  // dlhá os = os hrebeňa
  return du>=dv ? { cx,cz, ux:o.ux, uz:o.uz, a:du, b:dv, fill:area/o.A } : { cx,cz, ux:-o.uz, uz:o.ux, a:dv, b:du, fill:area/o.A };
}
// pôdorys posunutý o d dovnútra (null, ak sa pri takom posune zrúti – úzke krídlo)
function insetPolygon(pts, d){
  const n=pts.length, out=[];
  for(let i=0;i<n;i++){
    const a=pts[(i-1+n)%n], p=pts[i], b=pts[(i+1)%n];
    let e0x=p.x-a.x, e0z=p.z-a.z, e1x=b.x-p.x, e1z=b.z-p.z; const l0=Math.hypot(e0x,e0z)||1, l1=Math.hypot(e1x,e1z)||1;
    e0x/=l0; e0z/=l0; e1x/=l1; e1z/=l1;
    const n0x=-e0z, n0z=e0x, n1x=-e1z, n1z=e1x, k=1+n0x*n1x+n0z*n1z;     // vnútorné normály (pôdorys má kladnú plochu)
    if(k<.25) return null;
    out.push({ x:p.x+(n0x+n1x)*d/k, z:p.z+(n0z+n1z)*d/k });
  }
  for(let i=0;i<n;i++){ const a=pts[i], b=pts[(i+1)%n], c=out[i], e=out[(i+1)%n];
    if((e.x-c.x)*(b.x-a.x)+(e.z-c.z)*(b.z-a.z) <= 0) return null; }   // hrana sa otočila → krídlo je užšie ako 2d
  return polyArea(out)>1 ? out : null;
}
function buildingStyle(b, cen){
  if(b.manor) return ['manor', b.lv||2];
  if(b.shop) return ['retail', b.lv||1];
  const k=b.kind||'yes', A=b.area, lv=b.lv, o=b.obb, w=o?2*o.b:0, l=o?2*o.a:0, dc=Math.hypot(b.cx-cen.x,b.cz-cen.z);
  if(/^(garage|garages|carport|shed|roof|farm_auxiliary)$/.test(k) || (k==='yes' && A<32)) return ['garage',1];
  if(/^(industrial|warehouse|service|manufacture|hangar)$/.test(k)) return ['ind',lv||1];
  if(k==='yes' && b.lid && b.lid.h>25 && (b.lid.towers.length || A>800)) return ['ind',lv||1];   // vysoká stavba bez typu s vežami / veľká (silá, mlyn) – nie panelák
  if(/^(house|detached|semidetached_house|terrace|bungalow|residential)$/.test(k)) return ['house',lv||(A<140?1:2)];
  if(k==='apartments') return (lv>=4||(!lv&&A>300)) ? ['panel',lv||(A>700?8:5)] : ['town',lv||3];
  if(/^(retail|commercial|office|civic|public|school|hospital|hotel|kindergarten|government|church|chapel|university|college)$/.test(k)) return ['town',lv||(A>500?3:2)];
  if(lv>=4) return ['panel',lv];                                  // „yes": odhad podľa tvaru, veľkosti a polohy
  if(A<260) return ['house',lv||(A<140?1:2)];
  if(w>=9 && w<=16 && l>=24) return ['panel',lv||5];
  if(A>700) return dc<450 ? ['town',lv||3] : ['ind',lv||1];        // veľká budova v centre = obchodný / kultúrny dom
  return dc<550 ? ['town',lv||3] : ['house',lv||2];
}
function buildBuildings(){
  // železničná stanica: malý objekt z lidaru tesne pri budove = presklený vstup (kreslí ho buildStation na jeho mieste)
  const stB=WORLD.buildings.find(b=>b.kind==='train_station' && /Levice/.test(b.name||''));
  if(stB) for(const b of WORLD.buildings){ if(b===stB || !/^lls/.test(String(b.id)) || b.area>80) continue;
    let d=1e9; for(let i=0;i<stB.pts.length;i++){ const a=stB.pts[i], c=stB.pts[(i+1)%stB.pts.length]; d=Math.min(d, pointSegDist(b.cx,b.cz,a.x,a.z,c.x,c.z)); }
    if(d<7){ b.noRender=true; b.ghost=true; if(!stB.vestibule || b.area>stB.vestibule.A) stB.vestibule={ x:b.cx, z:b.cz, A:b.area }; } }
  // vežiaky pri Tureckom rade (vlastné fasády: buildTowerBlocks)
  { const T=project(48.219023,18.59964); for(const b of WORLD.buildings) if(b.lid && b.lid.h>40 && b.area>200 && b.area<500 && Math.hypot(b.cx-T.x,b.cz-T.z)<80) b.vez=true; }
  // Dom kultúry Družba (časti z LLS pri Námestí hrdinov: buildDruzba) a pamätník na námestí (buildSquare)
  { const A=project(48.220695,18.607799);
    for(const b of WORLD.buildings) if(!b.noRender && Math.hypot(b.cx-A.x,b.cz-A.z)<24 && (/^lls/.test(String(b.id)) || b.area<120)) b.druzba=true;
    let bd=110; for(const l of WORLD.landmarks) if(l.kind==='memorial'){ const c=centroid(l.pts), d=Math.hypot(c.x-A.x,c.z-A.z); if(d<bd){ bd=d; WORLD.squareC=c; } } }
  const list=WORLD.buildings.filter(b=>!b.noRender && !b.ruin && !b.rotunda && !b.pool && !b.vez && !b.poli && !b.druzba);   // zrúcaniny a rotundu kreslí buildCastle(), plaváreň a vežiaky vlastné funkcie
  const TEX=BLD_TEX=buildingTextures();
  if(!list.length) return;
  const mats=TEX.map(t=>new THREE.MeshLambertMaterial({ map:t, vertexColors:true }));
  const cen=WORLD.fountain || (WORLD.castle? {x:WORLD.castle.cx, z:WORLD.castle.cz} : {x:0,z:0});
  const palette=[0xe3d9c6,0xd8cbb4,0xe6d6bd,0xcfc4b2,0xdedad2,0xe8dcc8,0xd2c0a6,0xc9ccd0,0xe0cfa8,0xf0e6d2,0xd9c9a3,0xc8d0c4];
  const panelPal=[0xf0efe9,0xe6e3dc,0xd9dde0,0xeadfca,0xd6e0d6,0xe8d7cf];
  const roofs=[0xa4503a,0x8e4636,0x7c4f40,0xb05c42,0x6f5e58,0x5e5a58];
  const chunks=new Map(), CH=400;
  const bucket=(b,m)=>{ const key=Math.floor((b.cx-WORLD.minX)/CH)+','+Math.floor((b.cz-WORLD.minZ)/CH);
    let c=chunks.get(key); if(!c){ c=TEX.map(()=>({pos:[],nrm:[],uv:[],col:[]})); chunks.set(key,c); } return c[m]; };
  const tri=(B,p,q,r,n,uvp,uvq,uvr,C)=>{ B.pos.push(...p,...q,...r); B.uv.push(...uvp,...uvq,...uvr);
    for(let k=0;k<3;k++){ B.nrm.push(n[0],n[1],n[2]); B.col.push(C.r,C.g,C.b); } };
  // stena a→c medzi výškami ya–yb s mapovaním textúry u0..u1, va..vb
  const wallQuad=(B,a,c,ya,yb,u1,va,vb,n,C)=>{
    const a0=[a.x,ya,a.z], a1=[a.x,yb,a.z], c0=[c.x,ya,c.z], c1=[c.x,yb,c.z];
    tri(B,a0,c1,c0,n,[0,va],[u1,vb],[u1,va],C); tri(B,a0,a1,c1,n,[0,va],[0,vb],[u1,vb],C); };
  const wall=new THREE.Color(), roof=new THREE.Color();
  for(const b of list){
    const pts=b.pts, hs=hashStr(String(b.id));
    b.obb=footprintOBB(pts,b.area);
    if(b.canopy){   // prístrešok (napr. nad čerpacou stanicou) / lávka: doska na stĺpikoch, pod ňou voľno
      let gl=1e9, gh=-1e9; for(const p of pts){ const h=groundH(p.x,p.z); gl=Math.min(gl,h); gh=Math.max(gh,h); }
      const y1=gh+(b.kind==='bridge'?5.2:4.6), y2=y1+.45; roof.setHex(0xcfd2d4); wall.setHex(0xe9e9e6); b.canopyY=y1-.2;
      const R=bucket(b,M_FLAT), faces=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]);
      for(const f of faces){ let p=pts[f[0]], q=pts[f[1]], r=pts[f[2]];
        if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
        tri(R,[p.x,y2,p.z],[q.x,y2,q.z],[r.x,y2,r.z],[0,1,0],[p.x/8,p.z/8],[q.x/8,q.z/8],[r.x/8,r.z/8],roof);
        tri(R,[p.x,y1,p.z],[r.x,y1,r.z],[q.x,y1,q.z],[0,-1,0],[p.x/8,p.z/8],[r.x/8,r.z/8],[q.x/8,q.z/8],roof); }
      for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<1e-4) continue;
        wallQuad(bucket(b,BSTY.ind.up),a,c,y1,y2,L/12,.95,.99,[(c.z-a.z)/L,0,-(c.x-a.x)/L],wall); }
      if(b.kind!=='bridge') for(const p of pts.length<=8? pts : []){     // stĺpiky v rohoch
        const ix=b.cx-p.x, iz=b.cz-p.z, il=Math.hypot(ix,iz)||1, px=p.x+ix/il*.6, pz=p.z+iz/il*.6, g=groundH(px,pz), Wb=bucket(b,BSTY.ind.up);
        for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){ const fx=px+nx*.15, fz=pz+nz*.15;   // 4 steny stĺpika 0,3 × 0,3 m
          wallQuad(Wb,{x:fx+nz*.15,z:fz-nx*.15},{x:fx-nz*.15,z:fz+nx*.15},g-.3,y1,.05,.95,.99,[nx,0,nz],wall); }
      }
      continue;
    }
    let [st,lv]=buildingStyle(b,cen); const S=BSTY[st];
    if(b.kind==='train_station' && /Levice/.test(b.name||'') && b.lid){   // železničná stanica: valbová strecha, odkvap ~7,7 m (fasádu dokreslí buildStation)
      b.station=true; b.lid={ ...b.lid, rs:'hipped', rh:Math.max(2.5, Math.min(4, b.lid.h-7.6)), across:false }; }
    let g0=groundH(b.cx,b.cz), g1=g0; for(const p of pts){ const gh=groundH(p.x,p.z); if(gh<g0) g0=gh; if(gh>g1) g1=gh; }
    // budova pod nadjazdom: len po spodok mostovky, príliš nízku vynechaj
    const ceil=bridgeCeiling(pts,b.cx,b.cz);
    if(ceil<g1+2.4){ b.ghost=true; continue; }
    let gf=Math.min(st==='ind' && b.area>1500 ? 7 : S.gf, ceil-g1-S.par);
    if(ceil<Infinity) lv=Math.max(1, Math.min(lv, 1+Math.floor((ceil-g1-gf-S.par)/S.fh)));
    // LLS: odkvap vo výške z lidaru (výška hrebeňa nad najnižším terénom − výška strechy), počet podlaží podľa nej
    // zložitá strecha (kostol, kaštieľ…): šikmá strecha s odhadnutou výškou, jej vrch = najvyšší bod z lidaru
    const LD= ceil===Infinity? b.lid : null; let Lrs=LD? LD.rs : null, Lrh=LD? LD.rh : 0;
    if(LD && Lrs==='unknown'){ const o0=b.obb;
      if(!o0 || st==='panel' || st==='ind' || st==='retail' || b.area>3000){ Lrs='flat'; Lrh=1; }   // veľké budovy: technika na streche, odkvap o kúsok nižšie
      else { const steep=/^(church|chapel|cathedral|synagogue)$/.test(b.kind||'') || st==='manor';
        Lrh=Math.min(LD.h*(steep?.5:.4), Math.min(o0.b+.4,10)*Math.tan((steep?52:38)*Math.PI/180));
        Lrs= steep || (hs>>>12)%5<3 ? 'hipped' : 'gabled'; } }
    const Lp= LD && Lrs!=='flat' && Lrs!=='skillion';
    let yE=null;
    if(LD){ yE=Math.max(g1+2.2, g0+LD.h-(Lp||Lrs==='flat'? Lrh : Lrh/2));
      lv=Math.max(1, Math.round((yE-g1-gf-(Lp?.25:S.par))/S.fh)+1); }
    const o=b.obb, pitched= LD? !!(Lp && o && o.fill>.6) : ceil===Infinity && o && ((o.fill>.72 && 2*o.b>=4 && 2*o.b<=16 && (st==='house' || (st==='town' && b.area<500 && lv<=3))) || (st==='manor' && o.fill>.85));
    // nepravidelný pôdorys (L, U, bašty): strecha so sklonom po celom obvode, hore plošina
    let inset=null, insetD=0, rp=pts;
    if(!pitched && ceil===Infinity && pts.length<=60 && (LD? Lp : (st==='house' || st==='manor' || (st==='town' && b.area<900 && lv<=3)))){
      for(const tol of [.6,1.2,2]){                    // zjednodušený obrys strechy (bez drobných zubov)
        rp=rdp(pts.concat([pts[0]]),tol); rp.pop(); if(rp.length<3 || polyArea(rp)<=0){ rp=pts; continue; }
        for(const d of [6,5,4.5,4,3.5,3,2.5,2]){ inset=insetPolygon(rp,d); if(inset){ insetD=d; break; } }
        if(inset) break;
      }
    }
    const pitchedF=pitched || (!LD && !inset && st==='manor' && o && o.fill>.55);   // kaštieľ: radšej valba nad obdĺžnikom než plochá strecha
    const y0=g0-.6; let yG=g1+gf, yP=yG+(lv-1)*S.fh, yT=yP+((pitchedF||inset)?.25:S.par);
    if(yE!==null){ yT=yE; yP=yT-((pitchedF||inset)?.25:S.par);     // podlažia sa mierne natiahnu/stiahnu na skutočnú výšku
      if(lv===1 || yP<yG+1.5){ lv=1; yG=Math.max(g1+1.6, Math.min(yP, g1+gf+1.5)); yP=yG; gf=yG-g1; } }
    wall.setHex(st==='panel'? panelPal[hs%panelPal.length] : st==='manor'? [0xf4efe3,0xf1e9d6,0xf6f2e9][hs%3] : st==='retail'? (brandOf(b.shop).wall||0xe6e6e3) : palette[hs%palette.length]);
    b.yT=yT; b.yG=yG;
    if(st==='garage' && hs%3) wall.setHex(0xd8d6d0);
    if(b.station) wall.setHex(0xf1e7d3);
    // steny: prízemie (+ sokel pod terénom), poschodia, atika
    for(let i=0;i<pts.length;i++){
      const a=pts[i], c=pts[(i+1)%pts.length], dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<1e-4) continue;
      const n=[dz/L,0,-dx/L], nb=Math.max(L<S.bay*.45?L/S.bay:1, Math.round(L/S.bay));   // celé polia na každej stene
      // otvor pre prejazd (cesta pretína túto stenu)
      let op=null;
      for(const q of b.passages||[]){
        const den=(q.bx-q.ax)*dz-(q.bz-q.az)*dx; if(Math.abs(den)<1e-9) continue;
        const t=((a.x-q.ax)*dz-(a.z-q.az)*dx)/den, u=((a.x-q.ax)*(q.bz-q.az)-(a.z-q.az)*(q.bx-q.ax))/den;
        if(t<-.05||t>1.05||u<0||u>1) continue;
        const ql=Math.hypot(q.bx-q.ax,q.bz-q.az)||1, sin=Math.abs(((q.bx-q.ax)*dz-(q.bz-q.az)*dx)/(ql*L))||1, w=q.hw/sin/L;
        op={ u0:Math.max(0,u-w), u1:Math.min(1,u+w), top:q.hw<=2.6? 3.45+q.hw : 4.85 };   // klenba / rovný preklad
      }
      const P=t=>({ x:a.x+dx*t, z:a.z+dz*t });
      if(op){
        for(const [s0,s1] of [[0,op.u0],[op.u1,1]]) if(s1-s0>1e-3){
          const pa=P(s0), pc=P(s1), f=s1-s0;
          wallQuad(bucket(b,S.gr),pa,pc,y0,yG,nb*f,1-(yG-y0)/gf,1,n,wall);
          if(lv>1) wallQuad(bucket(b,S.up),pa,pc,yG,yP,nb*f,0,lv-1,n,wall);
          wallQuad(bucket(b,S.pm),pa,pc,yP,yT,nb*f,S.pv[0],S.pv[1],n,wall);
        }
        const pa=P(op.u0), pc=P(op.u1), f=op.u1-op.u0, yo=Math.min(groundH(pa.x,pa.z),groundH(pc.x,pc.z))+op.top;
        if(yo<yG) wallQuad(bucket(b,S.gr),pa,pc,yo,yG,nb*f,1-(yG-yo)/gf,1,n,wall);
        if(lv>1) wallQuad(bucket(b,S.up),pa,pc,Math.max(yG,yo),yP,nb*f,0,lv-1,n,wall);
        wallQuad(bucket(b,S.pm),pa,pc,yP,yT,nb*f,S.pv[0],S.pv[1],n,wall);
        continue;
      }
      wallQuad(bucket(b,S.gr),a,c,y0,yG,nb,1-(yG-y0)/gf,1,n,wall);
      if(lv>1) wallQuad(bucket(b,S.up),a,c,yG,yP,nb,0,lv-1,n,wall);
      wallQuad(bucket(b,S.pm),a,c,yP,yT,nb,S.pv[0],S.pv[1],n,wall);
    }
    // klenutý tunel prejazdu (pri hrade z lomového kameňa)
    for(const q of b.passages||[]){
      const L=Math.hypot(q.bx-q.ax,q.bz-q.az), ux=(q.bx-q.ax)/L, uz=(q.bz-q.az)/L, w=q.hw, arch=w<=2.6;
      const sh=new THREE.Shape(), W=w+.65, H=Math.min(yG-g0+1.5, 6.2);
      sh.moveTo(-W,-1.2); sh.lineTo(-w,-1.2);
      if(arch){ sh.lineTo(-w,3.4); sh.absarc(0,3.4,w,Math.PI,0,true); } else { sh.lineTo(-w,4.8); sh.lineTo(w,4.8); }
      sh.lineTo(w,-1.2); sh.lineTo(W,-1.2); sh.lineTo(W,H); sh.lineTo(-W,H); sh.lineTo(-W,-1.2);
      const geo=new THREE.ExtrudeGeometry(sh,{ depth:L+.4, bevelEnabled:false, curveSegments:12 });
      let gy=1e9; for(let k=0;k<=4;k++) gy=Math.min(gy,groundH(q.ax+(q.bx-q.ax)*k/4,q.az+(q.bz-q.az)*k/4));
      const m=new THREE.Mesh(geo, b.manor||b.ruin? new THREE.MeshLambertMaterial({ map:BLD_TEX[13], color:0xd8d1c4 }) : new THREE.MeshLambertMaterial({ color:0xd9d4ca }));
      m.matrixAutoUpdate=false;
      m.matrix.makeBasis(new THREE.Vector3(uz,0,-ux), new THREE.Vector3(0,1,0), new THREE.Vector3(ux,0,uz)).setPosition(q.ax-ux*.2, gy, q.az-uz*.2);
      m.castShadow=true; m.receiveShadow=true; scene.add(m);
    }
    if(pitchedF){
      // šikmá strecha nad obdĺžnikom pôdorysu (s presahom): valbová alebo sedlová
      roof.setHex(b.station? 0x6a3a2c : st==='manor'? 0xa4503a : roofs[(hs>>>4)%roofs.length]);
      // LLS: výška strechy, valba/sedlo/ihlan a smer hrebeňa (pozdĺž alebo naprieč) z lidaru
      const X=LD&&LD.across&&LD.rs!=='unknown', ov=.4, A=(X?o.b:o.a)+ov, Bw=(X?o.a:o.b)+ov, ux=X?-o.uz:o.ux, uz=X?o.ux:o.uz, vx=-uz, vz=ux;
      const pitch= st==='manor'? Math.min(44*Math.PI/180, Math.atan(6.5/Bw)) : (st==='town'?40:34+(hs>>>8)%9)*Math.PI/180;
      const rh=LD? Lrh : Bw*Math.tan(pitch), hip=LD? Lrs!=='gabled' : st==='manor' || (hs>>>12)%5<3 || A-Bw<1;
      const ra=LD&&Lrs==='pyramidal'? 0 : hip? Math.max(0,A-Bw) : A, yr=yT+rh;
      const P=(u,v,y)=>[o.cx+ux*u+vx*v, y, o.cz+uz*u+vz*v];
      const c1=P(-A,-Bw,yT), c2=P(A,-Bw,yT), c3=P(A,Bw,yT), c4=P(-A,Bw,yT), r1=P(-ra,0,yr), r2=P(ra,0,yr);
      const R=bucket(b,M_TILE), sl=Math.hypot(Bw,rh);
      const face=(pts3,uvs)=>{   // n-uholník (vejár), normála smerom nahor
        const [p,q,r]=pts3, e1=[q[0]-p[0],q[1]-p[1],q[2]-p[2]], e2=[r[0]-p[0],r[1]-p[1],r[2]-p[2]];
        let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(x=>x/l);
        const flip=n[1]<0; if(flip) n=n.map(x=>-x);
        for(let k=1;k<pts3.length-1;k++){ if(flip) tri(R,pts3[0],pts3[k+1],pts3[k],n,uvs[0],uvs[k+1],uvs[k],roof); else tri(R,pts3[0],pts3[k],pts3[k+1],n,uvs[0],uvs[k],uvs[k+1],roof); } };
      // dlhé strany (lichobežníky / obdĺžniky): u pozdĺž odkvapu, v hore po spáde (2 m na opakovanie)
      face([c1,c2,r2,r1],[[-A/2,0],[A/2,0],[ra/2,sl/2],[-ra/2,sl/2]]);
      face([c3,c4,r1,r2],[[A/2,0],[-A/2,0],[-ra/2,sl/2],[ra/2,sl/2]]);
      if(hip){ const sh=Math.hypot(A-ra,rh);   // valby na koncoch
        face([c2,c3,r2],[[-Bw/2,0],[Bw/2,0],[0,sh/2]]); face([c4,c1,r1],[[-Bw/2,0],[Bw/2,0],[0,sh/2]]); }
      else{                                       // štíty (omietka)
        const W=bucket(b,S.up), gt=(p,q,r,nn)=>tri(W,p,q,r,nn,[0,.08],[1,.08],[.5,.12],wall);
        gt(c2,c3,r2,[ux,0,uz]); gt(c4,c1,r1,[-ux,0,-uz]);
        gt(c2,r2,c3,[ux,0,uz]); gt(c4,r1,c1,[-ux,0,-uz]);       // obojstranne (poradie vrcholov nezávisí od natočenia)
      }
    }else if(inset){
      // strecha po obvode: od odkvapu po posunutý pôdorys + plošina
      roof.setHex(b.station? 0x6a3a2c : st==='manor'? 0xa4503a : roofs[(hs>>>4)%roofs.length]);
      const R=bucket(b,M_TILE), rise=LD? Lrh : insetD*Math.tan((st==='manor'?40:36)*Math.PI/180), yt2=yT+rise, ov=.35;
      const out=insetPolygon(rp,-ov)||rp, sl=Math.hypot(insetD+ov,rise);
      for(let i=0;i<rp.length;i++){
        const j=(i+1)%rp.length, p0=[out[i].x,yT,out[i].z], p1=[out[j].x,yT,out[j].z], q1=[inset[j].x,yt2,inset[j].z], q0=[inset[i].x,yt2,inset[i].z];
        const e1=[p1[0]-p0[0],0,p1[2]-p0[2]], e2=[q0[0]-p0[0],q0[1]-p0[1],q0[2]-p0[2]];
        let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(x=>x/l);
        const L=Math.hypot(e1[0],e1[2])/2, Lq=Math.hypot(q1[0]-q0[0],q1[2]-q0[2])/2, du=(L-Lq)/2;
        const uv=[[0,0],[L,0],[du+Lq,sl/2],[du,sl/2]], P=[p0,p1,q1,q0];
        const T=n[1]>=0? [[0,1,2],[0,2,3]] : [[0,2,1],[0,3,2]]; if(n[1]<0) n=n.map(x=>-x);
        for(const t of T) tri(R,P[t[0]],P[t[1]],P[t[2]],n,uv[t[0]],uv[t[1]],uv[t[2]],roof);
      }
      const faces=THREE.ShapeUtils.triangulateShape(inset.map(p=>new THREE.Vector2(p.x,p.z)),[]);
      for(const f of faces){
        let p=inset[f[0]], q=inset[f[1]], r=inset[f[2]];
        if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
        tri(R,[p.x,yt2,p.z],[q.x,yt2,q.z],[r.x,yt2,r.z],[0,1,0],[p.x/2,p.z/2],[q.x/2,q.z/2],[r.x/2,r.z/2],roof);
      }
    }else{
      // plochá strecha
      roof.copy(wall).multiplyScalar(st==='garage'?.62:.78);
      const R=bucket(b,M_FLAT), faces=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]);
      for(const f of faces){
        let p=pts[f[0]], q=pts[f[1]], r=pts[f[2]];
        if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
        tri(R,[p.x,yT,p.z],[q.x,yT,q.z],[r.x,yT,r.z],[0,1,0],[p.x/8,p.z/8],[q.x/8,q.z/8],[r.x/8,r.z/8],roof);
      }
    }
    // LLS: výrazne vyššie časti (veže kostolov, komíny) – hranol od strechy po odkvap veže a ihlan / plochý vrch
    if(LD) for(const t of LD.towers){
      const tp=t.pts, yb=yT-.3, tR=g0+t.h, tP=/^(gabled|hipped|pyramidal)$/.test(t.rs) && t.rh>=.8, tE=Math.max(yb+1, tR-(tP? t.rh : 0));
      for(let i=0;i<tp.length;i++){ const a=tp[i], c=tp[(i+1)%tp.length], dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<1e-4) continue;
        wallQuad(bucket(b,S.up),a,c,yb,tE,Math.max(1,Math.round(L/S.bay)),0,(tE-yb)/S.fh,[dz/L,0,-dx/L],wall); }
      if(tP){   // ihlan z obrysu do vrcholu nad stredom (vysoké veže tmavý plech)
        roof.setHex(t.h>22? 0x56625c : roofs[(hs>>>4)%roofs.length]);
        const R=bucket(b,M_TILE), tc=centroid(tp), ap=[tc.x,Math.max(tR,tE+.5),tc.z];
        for(let i=0;i<tp.length;i++){ const a=tp[i], c=tp[(i+1)%tp.length], p=[a.x,tE,a.z], q=[c.x,tE,c.z];
          const e1=[q[0]-p[0],0,q[2]-p[2]], e2=[ap[0]-p[0],ap[1]-p[1],ap[2]-p[2]];
          let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(x=>x/l);
          const L=Math.hypot(e1[0],e1[2])/2, sl=Math.hypot(...e2)/2;
          if(n[1]>=0) tri(R,p,q,ap,n,[0,0],[L,0],[L/2,sl],roof); else tri(R,p,ap,q,n.map(x=>-x),[0,0],[L/2,sl],[L,0],roof); }
      }else{
        roof.copy(wall).multiplyScalar(.78);
        const R=bucket(b,M_FLAT), faces=THREE.ShapeUtils.triangulateShape(tp.map(p=>new THREE.Vector2(p.x,p.z)),[]);
        for(const f of faces){ let p=tp[f[0]], q=tp[f[1]], r=tp[f[2]];
          if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
          tri(R,[p.x,tE,p.z],[q.x,tE,q.z],[r.x,tE,r.z],[0,1,0],[p.x/8,p.z/8],[q.x/8,q.z/8],[r.x/8,r.z/8],roof); }
      }
    }
  }
  // jedna sieť na diel 400×400 m (kamera aj tieň kreslia len diely v zábere)
  for(const parts of chunks.values()){
    const total=parts.reduce((s,B)=>s+B.pos.length/3,0); if(!total) continue;
    const geo=new THREE.BufferGeometry(), P=new Float32Array(total*3), N=new Float32Array(total*3), U=new Float32Array(total*2), C=new Float32Array(total*3);
    let start=0;
    parts.forEach((B,m)=>{ const cnt=B.pos.length/3; if(!cnt) return;
      P.set(B.pos,start*3); N.set(B.nrm,start*3); U.set(B.uv,start*2); C.set(B.col,start*3); geo.addGroup(start,cnt,m); start+=cnt; });
    geo.setAttribute('position',new THREE.BufferAttribute(P,3)); geo.setAttribute('normal',new THREE.BufferAttribute(N,3));
    geo.setAttribute('uv',new THREE.BufferAttribute(U,2)); geo.setAttribute('color',new THREE.BufferAttribute(C,3));
    geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,mats); mesh.castShadow=true; mesh.receiveShadow=true; scene.add(mesh);
  }
}

// stromy z leteckého laserového skenovania (DMP 1.0 – vysoká vegetácia): skutočná poloha a veľkosť koruny;
// bez dát (LEVICE_TREES) náhradné rozmiestnenie podľa OSM (stromy, stromoradia, lesy, parky…)
function lidarTrees(){
  const d=window.LEVICE_TREES; if(!d||!d.b64) return null;
  const bin=atob(d.b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
  const n=d.n, xs=new Int16Array(u.buffer,0,n), zs=new Int16Array(u.buffer.slice(2*n,4*n)), rs=u.subarray(4*n,5*n), out=[];
  for(let i=0;i<n;i++) out.push({ x:xs[i]*d.unit, z:zs[i]*d.unit, r:rs[i]/10 });
  return out;
}
function buildTrees(){
  const w=WORLD, spots=[];
  const add=(x,z,type,s,cr)=>{ if(isFree(x,z,type==='bush'?.6:1.0)) spots.push({ x, z, type, s, r:type==='bush'?0:.3, cr }); };
  const lid=lidarTrees();
  if(lid){
    // druh podľa OSM plochy, v ktorej strom stojí (cintorín – tuje a smreky, záhradky a sady – ovocné, les – zmiešaný)
    const zones=[];
    for(const p of w.parks||[]) if(/^(cemetery|allotments)$/.test(p.kind)) zones.push(p);
    for(const wd of w.woods||[]) zones.push(wd);
    for(const zn of zones){ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of zn.pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); } zn.bb=[x0,x1,z0,z1]; }
    const zoneAt=(x,z)=>{ for(const zn of zones){ const b=zn.bb; if(x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3]&&pointInPoly(x,z,zn.pts)) return zn.kind; } return null; };
    for(const t of lid){
      if(t.x<w.minX+3||t.x>w.maxX-3||t.z<w.minZ+3||t.z>w.maxZ-3) continue;
      const k=zoneAt(t.x,t.z), rnd=Math.random();
      let type= t.r<1.2? 'bush'
        : k==='cemetery'? (rnd<.5?'conifer':'leaf')
        : k==='allotments'||k==='orchard'? (t.r<2.6&&rnd<.7?'fruit':'leaf')
        : k==='wood'||k==='forest'? (rnd<.2?'conifer':'leaf')
        : (rnd<.07?'conifer':'leaf');
      const s= type==='bush'? t.r/1.15 : type==='fruit'? t.r/(2.8*.62) : type==='conifer'? t.r/2.1 : t.r/2.8;
      add(t.x,t.z,type,s,t.r);
    }
  } else {
    const CAP=4200, add0=(x,z,type,s)=>{ if(spots.length<CAP) add(x,z,type,s); };
    const fill=(pts,per,type,maxN)=>{   // náhodne v polygóne: 1 strom na `per` m²
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); }
      const n=Math.min(maxN, Math.round(Math.abs(polyArea(pts))/per));
      for(let i=0,tries=0;i<n && tries<n*5;tries++){
        const x=x0+Math.random()*(x1-x0), z=z0+Math.random()*(z1-z0);
        if(x<w.minX+5||x>w.maxX-5||z<w.minZ+5||z>w.maxZ-5||!pointInPoly(x,z,pts)) continue;
        i++; add0(x,z, typeof type==='function'? type() : type, .75+Math.random()*.5); } };
    for(const t of w.trees||[]) add0(t.x,t.z,'leaf',.95+Math.random()*.3);
    for(const r of w.treeRows||[]) walkPolyline(r.pts,7,3,(x,z)=>add0(x,z,'leaf',.8+Math.random()*.3));
    for(const wd of w.woods||[]){   // lesy skôr než parky, aby ich nevyčerpal limit
      if(wd.kind==='scrub'||wd.kind==='heath') fill(wd.pts, 30, ()=>Math.random()<.8?'bush':'leaf', 500);
      else if(wd.kind==='orchard') fill(wd.pts, 45, 'fruit', 400);
      else fill(wd.pts, 40, ()=>Math.random()<.78?'leaf':'conifer', 900);
    }
    const PER={ park:150, garden:230, village_green:260, recreation_ground:420, cemetery:100, grass:700, allotments:170 };
    for(const p of w.parks||[]){ const per=PER[p.kind]; if(!per) continue;
      fill(p.pts, per, p.kind==='cemetery'? ()=>Math.random()<.5?'conifer':'leaf' : p.kind==='allotments'? 'fruit' : 'leaf', 400); }
  }
  w.treeGrid=makeGrid(20);
  for(const t of spots) if(t.r) w.treeGrid.add(t.x,t.z,t);
  if(!spots.length) return;
  // modely (metre): kmeň, guľatá koruna listnáča, ihličnan, ovocný strom, krík
  const trunkGeo=new THREE.CylinderGeometry(.16,.26,3.4,5,1,true); trunkGeo.translate(0,1.7,0);
  const crownGeo=new THREE.IcosahedronGeometry(2.8,0); crownGeo.scale(1,.85,1); crownGeo.translate(0,5.5,0);
  const coneGeo=new THREE.ConeGeometry(2.1,7.6,7); coneGeo.translate(0,5.2,0);
  const bushGeo=new THREE.IcosahedronGeometry(1.15,0); bushGeo.scale(1,.75,1); bushGeo.translate(0,.75,0);
  const trunkMat=new THREE.MeshLambertMaterial({ color:0x6f4c2e });
  const leafMat=new THREE.MeshPhongMaterial({ color:0xffffff, flatShading:true, shininess:4 });
  // štvorce 400 m: každý má vlastné InstancedMesh-e, aby sa kreslilo len to, čo je v zábere a pred hmlou
  const CH=400, RAD=CH*.75+20, chunks=new Map();
  const sph=g=>{ const c=g.clone(); c.boundingSphere=new THREE.Sphere(new THREE.Vector3(), RAD); return c; };
  const G={ trunk:sph(trunkGeo), crown:sph(crownGeo), cone:sph(coneGeo), bush:sph(bushGeo) };
  for(const t of spots){ const key=Math.floor(t.x/CH)+','+Math.floor(t.z/CH); if(!chunks.has(key)) chunks.set(key,[]); chunks.get(key).push(t); }
  const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), s=new THREE.Vector3(), p=new THREE.Vector3(), col=new THREE.Color(), up=new THREE.Vector3(0,1,0);
  w.treeChunks=[];
  for(const [key,list] of chunks){
    const [ix,iz]=key.split(',').map(Number), cx=(ix+.5)*CH, cz=(iz+.5)*CH, cy=groundH(cx,cz);
    const cnt=f=>list.filter(f).length, grp=new THREE.Group(); grp.position.set(cx,cy,cz);
    const mk=(geo,mat,n)=>{ if(!n) return null; const m=new THREE.InstancedMesh(geo,mat,n); m.userData.n=0; m.castShadow=true; grp.add(m); return m; };
    const trunks=mk(G.trunk,trunkMat,cnt(t=>t.type!=='bush')), crowns=mk(G.crown,leafMat,cnt(t=>t.type==='leaf'||t.type==='fruit')),
          cones=mk(G.cone,leafMat,cnt(t=>t.type==='conifer')), bushes=mk(G.bush,leafMat,cnt(t=>t.type==='bush'));
    const put=(im,c)=>{ const i=im.userData.n++; im.setMatrixAt(i,m4); if(c) im.setColorAt(i,c); };
    for(const t of list){
      const k=t.type==='fruit'&&!t.cr? t.s*.62 : t.s;
      q.setFromAxisAngle(up,Math.random()*6.28); p.set(t.x-cx,groundH(t.x,t.z)-.1-cy,t.z-cz); s.set(k,k*(.92+Math.random()*.22),k); m4.compose(p,q,s);
      if(t.type!=='bush') put(trunks);
      if(t.type==='leaf'||t.type==='fruit'){ col.setHSL(.24+Math.random()*.08,.42+Math.random()*.1,.27+Math.random()*.1); put(crowns,col); }
      else if(t.type==='conifer'){ col.setHSL(.3+Math.random()*.06,.38,.2+Math.random()*.07); put(cones,col); }
      else { col.setHSL(.25+Math.random()*.07,.4,.28+Math.random()*.08); put(bushes,col); }
    }
    for(const im of [trunks,crowns,cones,bushes]) if(im){ im.count=im.userData.n; im.instanceMatrix.needsUpdate=true; if(im.instanceColor) im.instanceColor.needsUpdate=true; }
    scene.add(grp); w.treeChunks.push(grp);
  }
  const n=t=>spots.filter(s=>s.type===t).length;
  console.log('Stromy'+(lid?' (DMP 1.0)':' (OSM)')+': '+spots.length+' ('+['leaf','conifer','fruit','bush'].map(t=>t+' '+n(t)).join(', ')+'), '+chunks.size+' štvorcov');
}
// štvorce stromov za hmlou sa nekreslia (ani do tieňov)
function updateTreeChunks(){
  const ch=WORLD&&WORLD.treeChunks; if(!ch) return;
  const far=IS_TOUCH? 800 : (scene.fog?scene.fog.far:950)+300;   // na mobile kratší dohľad (výkon)
  for(const g of ch) g.visible=Math.hypot(g.position.x-camera.position.x, g.position.z-camera.position.z)<far;
}

/* --- obchody a benzínky: vzhľad podľa značky (farby a nápis, nie logá) --- */
// sign: [pozadie, písmo, doplnková farba pásikov]
const BRANDS=[
  { re:/tesco/i,        text:'TESCO',        wall:0xf1f3f5, band:0x0a4ea2, sign:['#ffffff','#0a4ea2','#e2231a'] },
  { re:/kaufland/i,     text:'Kaufland',     wall:0xe9eaec, band:0xe10915, sign:['#e10915','#ffffff'] },
  { re:/lidl/i,         text:'LIDL',         wall:0xeef0f2, band:0x0050aa, sign:['#0050aa','#fff000','#e60a14'] },
  { re:/billa/i,        text:'BILLA',        wall:0xf3f1ea, band:0xffe500, sign:['#ffe500','#e30613'] },
  { re:/biedronka/i,    text:'Biedronka',    wall:0xf2f2f2, band:0xe2001a, sign:['#ffffff','#e2001a','#2a8a3b'] },
  { re:/tempo/i,        text:'TEMPO',        wall:0xf0efe9, band:0xd9261c, sign:['#d9261c','#ffffff'] },
  { re:/coop|jednota/i, text:'COOP Jednota', wall:0xf0efe9, band:0xd9261c, sign:['#ffffff','#d9261c','#2f8f3a'] },
  { re:/nitrazdroj/i,   text:'NITRAZDROJ',   wall:0xf0efe9, band:0x2f7d32, sign:['#2f7d32','#ffffff'] },
  { re:/jysk/i,         text:'JYSK',         wall:0xeceeef, band:0x0a3d8f, sign:['#0a3d8f','#ffffff'] },
  { re:/m.belix/i,      text:'Möbelix',      wall:0xeeeeee, band:0xd6001c, sign:['#ffffff','#d6001c'] },
  { re:/nay/i,          text:'NAY',          wall:0xeeeeee, band:0x111111, sign:['#ffd400','#111111'] },
  { re:/merkury/i,      text:'MERKURY',      wall:0xeeeeee, band:0x1f5fa8, sign:['#1f5fa8','#ffffff'] },
  { re:/tedi/i,         text:'TEDi',         wall:0xeeeeee, band:0x1f4e9c, sign:['#ffd200','#1f4e9c'] },
  { re:/slovnaft/i,     text:'SLOVNAFT',     band:0x0b4ea2, sign:['#0b4ea2','#ffffff'], fuel:true },
  { re:/omv/i,          text:'OMV',          band:0xf4f6f8, sign:['#ffffff','#003a78','#7ab51d'], fuel:true },
  { re:/shell/i,        text:'Shell',        band:0xfbce07, sign:['#fbce07','#dd1d21'], fuel:true },
  { re:/orlen/i,        text:'ORLEN',        band:0xe30613, sign:['#e30613','#ffffff'], fuel:true },
];
const BRAND_DEF={ wall:0xe8e8e6, band:0x34495e, sign:['#2c3e50','#ffffff'] };
function brandOf(p){
  const s=(p.brand||'')+' '+(p.name||'');
  return BRANDS.find(b=>b.re.test(s)) || Object.assign({ text:(p.name||p.brand||'').toUpperCase() }, BRAND_DEF);
}
// atlas nápisov: veľké (512×128) a malé tabule (256×48) v jednom plátne 2048×2048
function signAtlas(){
  const cv=document.createElement('canvas'); cv.width=2048; cv.height=2048;
  const g=cv.getContext('2d'); let big=0, small=0;
  const fit=(text,maxW,size,weight)=>{ let s=size; do{ g.font=`${weight} ${s}px "Segoe UI", Arial, sans-serif`; s-=2; } while(g.measureText(text).width>maxW && s>10); };
  return { cv,
    // veľký nápis značky, vracia UV obdĺžnik
    big(br){ if(big>=64) return null; const x=(big%4)*512, y=Math.floor(big/4)*128; big++;
      const [bg,fg,ac]=br.sign;
      g.fillStyle=bg; g.fillRect(x,y,512,128);
      if(ac){ g.fillStyle=ac; g.fillRect(x,y+104,512,10); g.fillRect(x,y+118,512,6); }
      g.fillStyle=fg; g.textAlign='center'; g.textBaseline='middle'; fit(br.text,470,92,800); g.fillText(br.text,x+256,y+(ac?56:64));
      return [x/2048, 1-(y+128)/2048, (x+512)/2048, 1-y/2048]; },
    // cenový pylón benzínky (512×128 slot = vrchná časť s názvom + ceny)
    // cenová tabuľa pylónu (ilustračné ceny)
    price(br){ if(big>=64) return null; const x=(big%4)*512, y=Math.floor(big/4)*128; big++;
      g.fillStyle='#1b1d21'; g.fillRect(x,y,512,128); g.strokeStyle=br.sign[0]==='#ffffff'?br.sign[1]:br.sign[0]; g.lineWidth=8; g.strokeRect(x+4,y+4,504,120);
      g.textBaseline='middle'; [['95','1,62'],['D','1,55'],['LPG','0,79']].forEach(([k,v],i)=>{ const cx=x+20+i*164;
        g.font='700 34px "Segoe UI", Arial, sans-serif'; g.textAlign='left'; g.fillStyle='#ffffff'; g.fillText(k,cx,y+40);
        g.font='800 44px "Segoe UI", Arial, sans-serif'; g.fillStyle='#ffd23f'; g.fillText(v,cx,y+88); });
      return [x/2048, 1-(y+128)/2048, (x+512)/2048, 1-y/2048]; },
    // malá tabuľa obchodu (spodná polovica atlasu)
    small(text,bg,fg,cross){ if(small>=8*21) return null; const x=(small%8)*256, y=1024+Math.floor(small/8)*48; small++;
      g.fillStyle=bg; g.fillRect(x,y,256,48); g.strokeStyle='rgba(255,255,255,.55)'; g.lineWidth=2; g.strokeRect(x+2,y+2,252,44);
      let tx=x+128;
      if(cross){ g.fillStyle='#ffffff'; g.fillRect(x+12,y+19,24,10); g.fillRect(x+19,y+12,10,24); tx=x+142; }
      g.fillStyle=fg; g.textAlign='center'; g.textBaseline='middle'; fit(text,cross?200:236,30,700); g.fillText(text,tx,y+25);
      return [x/2048, 1-(y+48)/2048, (x+256)/2048, 1-y/2048]; } };
}
function buildShopDetails(){
  const W=WORLD; if(!W.pois || !W.pois.length) return;
  const A=signAtlas();
  const S={ pos:[], uv:[] }, C={ pos:[], col:[] }, G=[];     // nápisy (atlas), farebné pásy/telesá, sklo
  const col=new THREE.Color();
  const sq=(B,p,ww,hh,nx,nz,uvr,y)=>{ // zvislá tabuľa so stredom p, lícom k (nx,nz); text ide zľava doprava pri pohľade spredu
    const u=nz, v=-nx;                                   // „doprava" pre diváka, ktorý hľadí na líce
    const a=[p.x-u*ww/2+nx*.12, y, p.z-v*ww/2+nz*.12], b=[p.x+u*ww/2+nx*.12, y, p.z+v*ww/2+nz*.12];
    const a1=[a[0],y+hh,a[2]], b1=[b[0],y+hh,b[2]];
    B.pos.push(...a,...b,...b1, ...a,...b1,...a1);
    if(uvr){ const [u0,v0,u1,v1]=uvr; B.uv.push(u0,v0,u1,v0,u1,v1, u0,v0,u1,v1,u0,v1); }
  };
  const box=(cx,cz,dx,dz,a,t,y0,y1,c)=>{ const nx=-dz, nz=dx, P=(u,w,y)=>[cx+dx*u+nx*w, y, cz+dz*u+nz*w];
    const cs=[[-a,-t],[a,-t],[a,t],[-a,t]];
    for(let i=0;i<4;i++){ const [u0,w0]=cs[i], [u1,w1]=cs[(i+1)%4]; const q=[P(u1,w1,y0),P(u0,w0,y0),P(u0,w0,y1),P(u1,w1,y1)];
      C.pos.push(...q[0],...q[1],...q[2], ...q[0],...q[2],...q[3]); for(let k=0;k<6;k++) C.col.push(c.r,c.g,c.b); }
    const q=[P(-a,-t,y1),P(-a,t,y1),P(a,t,y1),P(a,-t,y1)]; C.pos.push(...q[0],...q[1],...q[2], ...q[0],...q[2],...q[3]); for(let k=0;k<6;k++) C.col.push(c.r,c.g,c.b); };
  const band=(a,c,nx,nz,y0,y1,colr)=>{   // farebný pás tesne pred stenou a→c
    const o=.07, p=[a.x+nx*o,y0,a.z+nz*o], q=[c.x+nx*o,y0,c.z+nz*o], p1=[p[0],y1,p[2]], q1=[q[0],y1,q[2]];
    C.pos.push(...p,...q1,...q, ...p,...p1,...q1); for(let k=0;k<6;k++) C.col.push(colr.r,colr.g,colr.b); };
  const roadDist=(x,z)=>{ const nr=nearestRoad(x,z); return nr? nr.d : 999; };
  const parkDist=(x,z)=>{ let d=999; for(const pv of W.paved){ const c=pv.cx!==undefined? pv : Object.assign(pv,centroid(pv.pts)); d=Math.min(d,Math.hypot(c.x-x,c.z-z)); } return d; };
  let nBig=0, nSmall=0, nFuel=0;
  // --- veľké predajne: pás vo farbe značky, presklený vchod k parkovisku, nápisy ---
  for(const b of W.buildings){
    const p=b.shop; if(!p || b.yT===undefined) continue;
    const br=brandOf(p), pts=b.pts, top=b.yT;
    // vonkajšie normály stien (pôdorys má kladnú plochu → normála = (dz,-dx))
    const walls=[];
    for(let i=0;i<pts.length;i++){ const a=pts[i], c=pts[(i+1)%pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.5) continue;
      const nx=(c.z-a.z)/L, nz=-(c.x-a.x)/L, mx=(a.x+c.x)/2, mz=(a.z+c.z)/2;
      walls.push({ a, c, L, nx, nz, mx, mz, ux:(c.x-a.x)/L, uz:(c.z-a.z)/L });
      band(a,c,nx,nz,top-1.5,top+.25,col.setHex(br.band));
    }
    // vstup: najdlhšia stena smerom k parkovisku / ceste
    const score=w=>w.L - .25*Math.min(parkDist(w.mx+w.nx*20,w.mz+w.nz*20), roadDist(w.mx+w.nx*20,w.mz+w.nz*20)*1.5);
    const ws=walls.filter(w=>w.L>=8).sort((x,y)=>score(y)-score(x));
    ws.slice(0,2).forEach((w,k)=>{
      const g0=groundH(w.mx,w.mz), sh=Math.min(2.6, w.L*.6/4), sw=sh*4;           // nápis 4:1, max. 10,4 × 2,6 m
      const uvr=A.big(br); if(uvr){ sq(S,{x:w.mx,z:w.mz},sw,sh,w.nx,w.nz,uvr,top-sh+.35); (b.signs||(b.signs=[])).push({ x:w.mx, z:w.mz, nx:w.nx, nz:w.nz, y:top }); }
      if(k===0){ const gw=Math.min(w.L*.5,14); G.push({ x:w.mx, z:w.mz, ux:w.ux, uz:w.uz, nx:w.nx, nz:w.nz, w:gw, y:g0-.05, h:3.6 }); }
    });
    nBig++;
  }
  // --- benzínky: farebné prestrešenie, stojany, cenový pylón ---
  for(const p of W.pois){
    if(p.kind!=='fuel') continue;
    const br=brandOf(p); nFuel++;
    let cb=p.canopy;
    // bez prestrešenia v dátach → vlastné 18 × 11 m pri ceste
    const nr=nearestRoad(p.x,p.z); let ux=1, uz=0; if(nr){ const s=nr.seg, L=Math.hypot(s.bx-s.ax,s.bz-s.az)||1; ux=(s.bx-s.ax)/L; uz=(s.bz-s.az)/L; }
    let cx=p.x, cz=p.z, ca=9, cw=5.5, cy;
    if(cb){ const o=cb.obb||footprintOBB(cb.pts,cb.area); cx=o.cx; cz=o.cz; ux=o.ux; uz=o.uz; ca=o.a; cw=o.b; cy=cb.canopyY; }
    else{ if(nr){ const dx=p.x-nr.x, dz=p.z-nr.z, d=Math.hypot(dx,dz)||1; const off=Math.max(0, nr.seg.hw+9-d); cx=p.x+dx/d*off; cz=p.z+dz/d*off; }
      const nx=-uz, nz=ux; let g=groundH(cx,cz); for(const [u,w] of [[-ca,-cw],[ca,-cw],[ca,cw],[-ca,cw]]) g=Math.max(g,groundH(cx+ux*u+nx*w,cz+uz*u+nz*w));
      cy=g+4.8; box(cx,cz,ux,uz,ca,cw,cy,cy+.9,col.setHex(br.band));                                    // strecha prestrešenia
      for(const [u,w] of [[-ca+1,-cw+1],[ca-1,-cw+1],[ca-1,cw-1],[-ca+1,cw-1]]) box(cx+ux*u+nx*w, cz+uz*u+nz*w, ux,uz,.18,.18,g-.3,cy,col.setHex(0xdfe2e5)); }
    const nx=-uz, nz=ux;
    // nápisy na oboch dlhých stranách prestrešenia
    for(const s of [1,-1]){ const uvr=A.big(br); if(!uvr) break;
      const sw=Math.min(ca*1.2, 10), m={ x:cx+nx*cw*s, z:cz+nz*cw*s };
      sq(S,m, Math.min(sw,3.4), .85, nx*s, nz*s, uvr, (cy||groundH(cx,cz)+4.8)+.03); }
    if(cb){ // pás prestrešenia vo farbe značky
      const o=cb.pts; for(let i=0;i<o.length;i++){ const a=o[i], c=o[(i+1)%o.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<.3) continue;
        band(a,c,(c.z-a.z)/L,-(c.x-a.x)/L,cb.canopyY,cb.canopyY+.95,col.setHex(br.band)); } }
    // stojany pod prestrešením
    const np=Math.max(1,Math.min(3,Math.floor(ca*2/6)));
    for(let k=0;k<np;k++){ const u=(k-(np-1)/2)*6, x=cx+ux*u, z=cz+uz*u, g=groundH(x,z);
      box(x,z,nx,nz,.55,.3,g,g+1.75,col.setHex(0xf2f3f4)); box(x,z,nx,nz,.57,.32,g+1.75,g+2.05,col.setHex(br.band));
      const pb={ pts:[[-.6,-.35],[.6,-.35],[.6,.35],[-.6,.35]].map(([a,t])=>({ x:x+nx*a+ux*t, z:z+nz*a+uz*t })), cx:x, cz:z, area:.8, levels:0, type:'pump', noRender:true, id:-7000-nFuel*10-k, rad:1.5 };
      W.buildings.push(pb); W.bldGrid.add(x,z,pb); }
    // cenový pylón pri ceste
    if(nr){ const dx=cx-nr.x, dz=cz-nr.z, d=Math.hypot(dx,dz)||1, tx=nr.x+dx/d*(nr.seg.hw+3.2), tz=nr.z+dz/d*(nr.seg.hw+3.2), g=groundH(tx,tz);
      box(tx,tz,ux,uz,1.25,.25,g-.3,g+6.6,col.setHex(br.band));
      const ub=A.big(br), up=A.price(br);
      for(const s of [1,-1]){ const fx=-uz*s, fz=ux*s, m={ x:tx+fx*.2, z:tz+fz*.2 };
        if(ub) sq(S,m,2.3,.58,fx,fz,ub,g+5.7);
        if(up) sq(S,m,2.3,.58,fx,fz,up,g+4.9); }
      const pb={ pts:[[-.8,-.3],[.8,-.3],[.8,.3],[-.8,.3]].map(([a,t])=>({ x:tx+ux*a-uz*t, z:tz+uz*a+ux*t })), cx:tx, cz:tz, area:1, levels:0, type:'pylon', noRender:true, id:-7500-nFuel, rad:1.5 };
      W.buildings.push(pb); W.bldGrid.add(tx,tz,pb); }
  }
  // --- menšie obchody: tabuľa s názvom nad vchodom (na stene, ktorá je najbližšie k bodu obchodu) ---
  const SC={ pharmacy:['#1f8a3c','#ffffff',1], bank:['#173a6a','#ffffff'], chemist:['#ffffff','#c8102e'], bakery:['#7a4a22','#ffe7c2'], pastry:['#7a4a22','#ffe7c2'],
    clothes:['#222831','#ffffff'], shoes:['#222831','#ffffff'], jewelry:['#2b2116','#f3d27a'], optician:['#0f4c75','#ffffff'], florist:['#2e6b2e','#ffffff'],
    butcher:['#8b1e1e','#ffffff'], hairdresser:['#5b2a6b','#ffffff'], post_office:['#ffcc00','#003a78'], convenience:['#ffffff','#2b6e2b'] };
  const placedSigns=new Map();
  for(const p of W.pois){
    const b=p.host; if(p.kind==='fuel' || !b || b.shop===p || b.noRender || b.yT===undefined) continue;
    if(b.shop && brandOf(b.shop).re && brandOf(p).text===brandOf(b.shop).text) continue;
    const name=(p.name||p.brand||'').trim(); if(!name) continue;
    // najbližšia stena
    let best=null;
    for(let i=0;i<b.pts.length;i++){ const a=b.pts[i], c=b.pts[(i+1)%b.pts.length], L=Math.hypot(c.x-a.x,c.z-a.z); if(L<2.2) continue;
      const q=segClosest(p.x,p.z,a.x,a.z,c.x,c.z); if(!best||q.d<best.d) best={ ...q, a, c, L, i }; }
    if(!best) continue;
    const ux=(best.c.x-best.a.x)/best.L, uz=(best.c.z-best.a.z)/best.L, nx=uz, nz=-ux;
    const w=Math.min(best.L-.4, Math.max(1.8, name.length*.24)), h=w/256*48*1.35;
    let t=((best.x-best.a.x)*ux+(best.z-best.a.z)*uz); t=Math.max(w/2+.2, Math.min(best.L-w/2-.2, t));
    // viac obchodov v jednom dome: tabule vedľa seba, prípadne v druhom rade (bez prekrývania)
    const key=b.id+':'+best.i, used=placedSigns.get(key)||[]; let row=-1;
    for(let r=0;r<3 && row<0;r++) for(let k=0;k<40;k++){ const tt=t+(k%2?1:-1)*Math.ceil(k/2)*.5; if(tt<w/2+.2||tt>best.L-w/2-.2) continue;
      if(used.every(o=>o.r!==r || tt+w/2+.15<o.t0 || tt-w/2-.15>o.t1)){ t=tt; row=r; break; } }
    if(row<0) continue;
    used.push({ t0:t-w/2, t1:t+w/2, r:row }); placedSigns.set(key,used);
    const m={ x:best.a.x+ux*t, z:best.a.z+uz*t }, gy=groundH(m.x,m.z);
    const [bg,fg,cross]=SC[p.kind]||['#26323f','#ffffff'];
    const uvr=A.small(name,bg,fg,cross); if(!uvr) break;
    const y=Math.min(b.yT-h-.3, Math.max(gy+2.5, (b.yG||gy+3)-h-.25))-row*(h+.15);
    sq(S,m,w,h,nx,nz,uvr,y); nSmall++; p.signAt={ x:m.x, z:m.z, nx, nz, y };
  }
  // --- siete ---
  const tex=new THREE.CanvasTexture(A.cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  if(S.pos.length){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(S.pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(S.uv,2));
    scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({ map:tex, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4 }))); }
  if(C.pos.length){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(C.pos,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(C.col,3)); g.computeVertexNormals();
    const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 })); m.castShadow=true; scene.add(m); }
  if(G.length){ const pos=[]; for(const q of G){ const a=[q.x-q.ux*q.w/2+q.nx*.09, q.y, q.z-q.uz*q.w/2+q.nz*.09], b=[q.x+q.ux*q.w/2+q.nx*.09, q.y, q.z+q.uz*q.w/2+q.nz*.09];
      pos.push(...a,...b,b[0],q.y+q.h,b[2], ...a,b[0],q.y+q.h,b[2],a[0],q.y+q.h,a[2]); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g,new THREE.MeshPhongMaterial({ color:0x2b4256, specular:0xbcd0e0, shininess:90, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4 }))); }
  console.log('Obchody: '+nBig+' veľkých predajní, '+nSmall+' tabúľ, '+nFuel+' benzínok');
}

/* --- mosty a nadjazdy: DMR je terén bez mostov → mostovka ide priamo medzi koncami mosta --- */
function prepareBridges(){
  const W=WORLD; W.bridges=[]; W.bridgeGrid=makeGrid(40); W.ramps=[];
  const items=[...W.roads.filter(r=>r.bridge).map(r=>({ r, hw:HW_CLASS[r.hw]||3, rail:false })),
               ...W.rails.filter(r=>r.bridge).map(r=>({ r, hw:2.6, rail:true }))];
  if(!items.length) return;
  for(const it of items){   // os mosta s bodmi každých 5 m (výškový profil sa počíta v bodoch)
    const P=[it.r.pts[0]];
    for(let i=1;i<it.r.pts.length;i++){ const a=it.r.pts[i-1], b=it.r.pts[i], n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/5));
      for(let k=1;k<=n;k++) P.push({ x:a.x+(b.x-a.x)*k/n, z:a.z+(b.z-a.z)*k/n }); }
    it.r.pts=P;
  }
  const endsOf=r=>[r.pts[0], r.pts[r.pts.length-1]];
  const touch=(a,b)=>endsOf(a.r).some(p=>endsOf(b.r).some(q=>Math.hypot(p.x-q.x,p.z-q.z)<1.5));
  const par=items.map((_,i)=>i), find=i=>par[i]===i? i : (par[i]=find(par[i]));
  for(let i=0;i<items.length;i++) for(let j=i+1;j<items.length;j++) if(touch(items[i],items[j])) par[find(i)]=find(j);
  const comps=new Map(); items.forEach((it,i)=>{ const c=find(i); if(!comps.has(c)) comps.set(c,[]); comps.get(c).push(it); });
  const C=[];
  for(const list of comps.values()){
    // konce mosta: konce úsekov, ktoré nenadväzujú na iný úsek toho istého mosta (tam je násyp / breh)
    const ends=[];
    for(const it of list) for(const p of endsOf(it.r))
      if(!list.some(o=>o!==it && endsOf(o.r).some(q=>Math.hypot(p.x-q.x,p.z-q.z)<1.5))) ends.push({ x:p.x, z:p.z, h:groundH(p.x,p.z) });
    if(!ends.length) for(const it of list) ends.push({ x:it.r.pts[0].x, z:it.r.pts[0].z, h:groundH(it.r.pts[0].x,it.r.pts[0].z) });
    // nadjazd: nad železnicou musí byť mostovka ~7,2 m (podjazdná výška 6,3 m + doska), nad cestou 5,6 m;
    // DMR mostné rampy na pilieroch neobsahuje → výška z prekážok pod mostom
    const req=[], nearEnd=(x,z)=>ends.some(e=>Math.hypot(x-e.x,z-e.z)<6);
    for(const it of list){ if(it.rail) continue;
      for(let i=1;i<it.r.pts.length;i++){ const a=it.r.pts[i-1], b=it.r.pts[i], L=Math.hypot(b.x-a.x,b.z-a.z);
        for(let t=0;t<=L;t+=3){ const x=a.x+(b.x-a.x)*t/L, z=a.z+(b.z-a.z)*t/L; if(nearEnd(x,z)) continue;
          // koľaje pod mostom (stačí blízkosť – trať v OSM často končí tesne pri moste)
          if(W.rails.some(rr=>!rr.bridge && rr.pts.some((q,k)=>k && pointSegDist(x,z,rr.pts[k-1].x,rr.pts[k-1].z,q.x,q.z)<4))) req.push({ x, z, h:groundH(x,z)+7.2 });
          else if(W.roadGrid.query(x,z,[]).some(q=>!(q.road&&q.road.bridge) && pointSegDist(x,z,q.ax,q.az,q.bx,q.bz)<q.hw)) req.push({ x, z, h:groundH(x,z)+5.6 });
        } } }
    C.push({ list, ends, req, path:bridgePath(list,endsOf), roadOnly:list.every(it=>!it.rail),
             half:Math.max(...list.map(it=>it.rail? 3 : it.hw+1.6)) });
  }
  // cestné mosty + priľahlé cesty (nájazdy) → jeden plynulý pozdĺžny profil; terén pri nájazdoch sa doň zarovná
  const chains=rampChains(C);
  if(chains.length) reindexRoads();
  shapeTerrain(chains);
  for(const c of C){
    const { list, ends, req }=c;
    const deckIDW=(x,z)=>{ let sw=0, sh=0, h=-1e9;
      for(const e of ends){ const d=Math.hypot(x-e.x,z-e.z); if(d<.05){ h=e.h; break; } sw+=1/(d*d); sh+=e.h/(d*d); }
      if(h<-1e8) h=sh/sw;
      let need=-1e9; for(const q of req) need=Math.max(need, q.h-.05*Math.hypot(x-q.x,z-q.z));
      let cap=1e9;   for(const e of ends) cap=Math.min(cap, e.h+.05*Math.hypot(x-e.x,z-e.z));
      return Math.max(h, Math.min(need,cap), groundH(x,z)); };
    // most mimo reťaze (železničný, rozvetvený): hladký profil len po dĺžke mosta, konce na teréne
    if(!c.inChain && c.path){
      const P=c.path.pts, n=P.length, S=[0]; for(let i=1;i<n;i++) S.push(S[i-1]+Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z));
      const lo=P.map((p,i)=>bridgeLow(c, P, i));
      lo[0]=groundH(P[0].x,P[0].z); lo[n-1]=groundH(P[n-1].x,P[n-1].z);
      const h=upperHull(S, lo);
      for(let pass=0;pass<6;pass++){ const g=h.slice(); for(let i=1;i<n-1;i++){ let sw=0, sv=0;
          for(let j=Math.max(0,i-4);j<=Math.min(n-1,i+4);j++){ sw++; sv+=g[j]; } h[i]=Math.max(lo[i], sv/sw); } h[0]=lo[0]; h[n-1]=lo[n-1]; }
      c.path.write(h);
    }
    const B={ items:list, ends }; W.bridges.push(B); c.B=B;
    for(const it of list){
      const r=it.r; if(!r.deckH) r.deckH=r.pts.map(p=>deckIDW(p.x,p.z)); r.bridgeObj=B;
      for(let i=0;i<r.pts.length-1;i++){
        const a=r.pts[i], b=r.pts[i+1], sg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, ha:r.deckH[i], hb:r.deckH[i+1], hw:it.hw, rail:it.rail, B };
        const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/15));
        for(let k=0;k<=n;k++) W.bridgeGrid.add(a.x+(b.x-a.x)*k/n, a.z+(b.z-a.z)*k/n, sg);
      }
    }
  }
  // nájazdy: výška vozovky z profilu (auto, autobusy aj chodci idú po nej, nie po zvlnenom teréne)
  for(const ch of chains) for(const r of ch.ramps){
    const B=ch.comps[0].B, hw=HW_CLASS[r.hw]||3; r.bridgeObj=B; W.ramps.push(r);
    for(let i=0;i<r.pts.length-1;i++){
      const a=r.pts[i], b=r.pts[i+1], sg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, ha:r.deckH[i], hb:r.deckH[i+1], hw, rail:false, ramp:true, B };
      const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/15));
      for(let k=0;k<=n;k++) W.bridgeGrid.add(a.x+(b.x-a.x)*k/n, a.z+(b.z-a.z)*k/n, sg);
    }
  }
  console.log('Mosty: '+W.bridges.length+' ('+items.length+' úsekov), plynulých nájazdov '+W.ramps.length+' v '+chains.length+' líniách, max. výška nad terénom '+
    Math.max(...items.flatMap(it=>it.r.pts.map((p,i)=>it.r.deckH[i]-groundH(p.x,p.z)))).toFixed(1)+' m');
}
// najnižšia povolená výška mostovky v bode i osi P: terén pod celou šírkou mosta + prekážky pod mostom
function bridgeLow(c, P, i){
  const n=P.length, p=P[i], q=P[Math.min(n-1,i+1)], o=P[Math.max(0,i-1)], l=Math.hypot(q.x-o.x,q.z-o.z)||1, nx=-(q.z-o.z)/l, nz=(q.x-o.x)/l;
  let h=-1e9; for(const f of [-1,-.5,0,.5,1]) h=Math.max(h, groundH(p.x+nx*c.half*f, p.z+nz*c.half*f)+.15);
  for(const q2 of c.req) if(Math.hypot(q2.x-p.x,q2.z-p.z)<3.5) h=Math.max(h,q2.h);
  return h;
}
// horná konvexná obálka bodov (S, lo) – lineárne medzi vrcholmi obálky
function upperHull(S, lo){
  const n=S.length, hull=[];
  for(let i=0;i<n;i++){ while(hull.length>=2){ const o=hull[hull.length-2], q=hull[hull.length-1];
      if((S[q]-S[o])*(lo[i]-lo[o])-(lo[q]-lo[o])*(S[i]-S[o])>=0) hull.pop(); else break; } hull.push(i); }
  const h=new Array(n);
  for(let k=0;k<hull.length-1;k++){ const i0=hull[k], i1=hull[k+1];
    for(let i=i0;i<=i1;i++) h[i]=lo[i0]+(lo[i1]-lo[i0])*(S[i1]>S[i0]? (S[i]-S[i0])/(S[i1]-S[i0]) : 0); }
  if(n===1) h[0]=lo[0];
  return h;
}
const RAMP_LEN=45;   // dĺžka nájazdu na každej strane mosta (m)
// most → reťaz: nájazd · most (· cesta · ďalší most …) · nájazd; dlhšie cesty sa na konci nájazdu rozdelia
function rampChains(C){
  const W=WORLD, near=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)<1.5, used=new Set(), chains=[];
  const plen=P=>P.reduce((s,p,i)=>i? s+Math.hypot(p.x-P[i-1].x,p.z-P[i-1].z) : 0, 0);
  const dirOut=P=>{ const n=P.length, a=P[n-2], b=P[n-1], l=Math.hypot(b.x-a.x,b.z-a.z)||1; return { x:(b.x-a.x)/l, z:(b.z-a.z)/l }; };
  const roadEnds=makeGrid(20);
  for(const r of W.roads){ if(r.bridge) continue; roadEnds.add(r.pts[0].x,r.pts[0].z,{ r, end:0 }); roadEnds.add(r.pts[r.pts.length-1].x,r.pts[r.pts.length-1].z,{ r, end:1 }); }
  const CE=[]; for(const c of C) if(c.path && c.roadOnly){ const P=c.path.pts; CE.push({ c, end:0, p:P[0] }, { c, end:1, p:P[P.length-1] }); }
  // od konca E smerom d: kroky { kind:'road'|'bridge', P (orientované od mosta), … }
  const walk=(E,d)=>{
    const steps=[]; let acc=0;
    for(let guard=0;guard<16;guard++){
      if(steps.length && steps[steps.length-1].kind==='road' && acc<RAMP_LEN){      // ďalší most hneď za krátkou cestou → spoločný profil
        const cb=CE.find(o=>!o.c.inChain && near(o.p,E));
        if(cb){ const P=cb.end? cb.c.path.pts.slice().reverse() : cb.c.path.pts, q=P[Math.min(1,P.length-1)], l=Math.hypot(q.x-E.x,q.z-E.z)||1;
          if(((q.x-E.x)*d.x+(q.z-E.z)*d.z)/l>.3){ cb.c.inChain=true; steps.push({ kind:'bridge', c:cb.c, P, rev:!!cb.end }); acc=0; E=P[P.length-1]; d=dirOut(P); continue; } }
      }
      if(acc>=RAMP_LEN) break;
      let best=null;
      for(const o of roadEnds.query(E.x,E.z,[])){
        if(used.has(o.r) || o.r.bridge) continue;
        const p0=o.end? o.r.pts[o.r.pts.length-1] : o.r.pts[0]; if(!near(p0,E)) continue;
        const P=o.end? o.r.pts.slice().reverse() : o.r.pts.slice(), q=P[1], l=Math.hypot(q.x-E.x,q.z-E.z)||1, dot=((q.x-E.x)*d.x+(q.z-E.z)*d.z)/l;
        if(dot>-.08 && (!best || dot>best.dot)) best={ r:o.r, P, dot };
      }
      if(!best || (best.dot<.5 && steps.length)) break;          // ostrá zákruta len hneď pri moste
      used.add(best.r);
      const rem=RAMP_LEN-acc, total=plen(best.P);
      if(total>rem+6){       // dlhá cesta: prvých `rem` metrov je nájazd, zvyšok ostáva bežnou cestou
        let L=0, k=1; for(;k<best.P.length;k++){ const l=Math.hypot(best.P[k].x-best.P[k-1].x,best.P[k].z-best.P[k-1].z); if(L+l>=rem) break; L+=l; }
        const a=best.P[k-1], b=best.P[k], l=Math.hypot(b.x-a.x,b.z-a.z)||1, t=(rem-L)/l, cp={ x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t };
        const rampP=[...best.P.slice(0,k), cp], restP=[cp, ...best.P.slice(k)];
        const R={ pts:rampP, hw:best.r.hw, name:best.r.name, id:best.r.id, bridge:false, len:plen(rampP) };
        best.r.pts=restP; best.r.len=plen(restP); W.roads.push(R); used.add(R);
        steps.push({ kind:'road', r:R, P:rampP }); acc=RAMP_LEN; break;
      }
      steps.push({ kind:'road', r:best.r, P:best.P }); acc+=total; E=best.P[best.P.length-1]; d=dirOut(best.P);
    }
    return steps;
  };
  for(const c0 of C){
    if(c0.inChain || !c0.path || !c0.roadOnly) continue;
    c0.inChain=true;
    const P0=c0.path.pts, n0=P0.length;
    const l0=Math.hypot(P0[0].x-P0[1].x,P0[0].z-P0[1].z)||1;
    const back=walk(P0[0], { x:(P0[0].x-P0[1].x)/l0, z:(P0[0].z-P0[1].z)/l0 });
    const fwd=walk(P0[n0-1], dirOut(P0));
    // poskladaná línia: spätné kroky otočené + most + kroky dopredu
    const steps=[...back.reverse().map(s=>({ ...s, P:s.P.slice().reverse(), rev:s.kind==='bridge'? !s.rev : false })), { kind:'bridge', c:c0, P:P0, rev:false }, ...fwd];
    const line=[], pieces=[];
    for(const s of steps){ const idx=[];
      s.P.forEach((p,k)=>{ if(k===0 && line.length && near(p,line[line.length-1])){ idx.push(line.length-1); return; } idx.push(line.length); line.push(p); });
      pieces.push({ ...s, idx }); }
    const LS=[0]; for(let i=1;i<line.length;i++) LS.push(LS[i-1]+Math.hypot(line[i].x-line[i-1].x,line[i].z-line[i-1].z));
    const tot=LS[LS.length-1]; if(tot<2) continue;
    // rovnomerné vzorky po 2 m: terén v osi, spodná hranica (most: celý prierez + prekážky)
    const N=Math.max(2,Math.round(tot/2)+1), X=[], Z=[], S=[], BR=[], HW=[];
    let seg=0;
    const pieceAt=i=>pieces.find(pc=>i>=pc.idx[0] && i<pc.idx[pc.idx.length-1]) || pieces[pieces.length-1];
    for(let k=0;k<N;k++){ const s=tot*k/(N-1); while(seg<line.length-2 && LS[seg+1]<s) seg++;
      const a=line[seg], b=line[seg+1], t=(s-LS[seg])/((LS[seg+1]-LS[seg])||1), pc=pieceAt(seg);
      X.push(a.x+(b.x-a.x)*t); Z.push(a.z+(b.z-a.z)*t); S.push(s); BR.push(pc.kind==='bridge'? pc.c : null);
      HW.push(pc.kind==='bridge'? Math.max(...pc.c.list.map(it=>it.hw)) : (HW_CLASS[pc.r.hw]||3)); }
    const T0=X.map((x,k)=>groundH(x,Z[k]));
    const LP=X.map((x,k)=>({ x, z:Z[k] }));
    const lo=T0.map((h,k)=>BR[k]? bridgeLow(BR[k], LP, k) : h);
    lo[0]=T0[0]; lo[N-1]=T0[N-1];
    const H1=upperHull(S, lo);
    // vzdialenosť po línii k najbližšiemu mostu → váha obálky (pri moste 1, na konci nájazdu 0)
    const dB=new Array(N).fill(1e9);
    for(let k=0,last=-1e9;k<N;k++){ if(BR[k]) last=S[k]; dB[k]=S[k]-last; }
    for(let k=N-1,last=1e9;k>=0;k--){ if(BR[k]) last=S[k]; dB[k]=Math.min(dB[k], last-S[k]); }
    const sm=t=>t<=0? 0 : t>=1? 1 : t*t*(3-2*t);
    // konce línie: dlhý nájazd končí na teréne; krátky (odbočka hneď za mostom) ostáva voľný – napojí ho úprava terénu;
    // most bez nadväzujúcej cesty končí na teréne ako doteraz
    const pinA=pieces[0].kind!=='road' || dB[0]>=25, pinZ=pieces[pieces.length-1].kind!=='road' || dB[N-1]>=25;
    const wEnd=k=>(pinA && !BR[0]? sm(S[k]/18) : 1)*(pinZ && !BR[N-1]? sm((tot-S[k])/18) : 1);
    let T=T0.map((h,k)=>h+(H1[k]-h)*sm((RAMP_LEN-dB[k])/(RAMP_LEN-10)));
    // vyhladenie (≈ ±12 m, 12×) – most drží nad spodnou hranicou, posledný prechod bez nej (žiadne zuby)
    for(let pass=0;pass<12;pass++){ const g=T.slice();
      for(let k=0;k<N;k++){ if((k===0 && pinA) || (k===N-1 && pinZ)) continue;
        let sw=0, sv=0; for(let j=Math.max(0,k-6);j<=Math.min(N-1,k+6);j++){ sw++; sv+=g[j]; } T[k]=sv/sw; if(BR[k] && pass<11) T[k]=Math.max(T[k],lo[k]); }
      if(pinA) T[0]=lo[0]; if(pinZ) T[N-1]=lo[N-1]; }
    T=T.map((h,k)=>BR[k]? h : T0[k]+(h-T0[k])*wEnd(k));
    // čo ostalo pod spodnou hranicou mosta, sa doplní hladkým oblúkom (±18 m), nie skokom v jednom bode
    const D=T.map((h,k)=>BR[k]? Math.max(0,lo[k]-h) : 0), add=new Array(N).fill(0);
    for(let j=0;j<N;j++) if(D[j]>0) for(let k=0;k<N;k++){ const d=Math.abs(S[k]-S[j]); if(d<18) add[k]=Math.max(add[k], D[j]*.5*(1+Math.cos(Math.PI*d/18))); }
    T=T.map((h,k)=>h+add[k]*(pinA? sm(S[k]/10) : 1)*(pinZ? sm((tot-S[k])/10) : 1));   // pripnutý koniec ostáva na teréne
    const Tat=s=>{ const f=Math.max(0,Math.min(N-1,s/tot*(N-1))), i=Math.min(N-2,f|0), t=f-i; return T[i]+(T[i+1]-T[i])*t; };
    // zápis: mostovky (v poradí bodov mosta) a nájazdy (body každé ≤ 3 m)
    const ramps=[], comps=[];
    for(const pc of pieces){
      if(pc.kind==='bridge'){ const h=pc.idx.map(i=>Tat(LS[i])); pc.c.path.write(pc.rev? h.reverse() : h); comps.push(pc.c); }
      else{ const r=pc.r, P=[], Ss=[];
        for(let k=0;k<pc.idx.length;k++){ const i=pc.idx[k]; if(k){ const i0=pc.idx[k-1], m=Math.max(1,Math.ceil((LS[i]-LS[i0])/3));
            for(let j=1;j<m;j++){ const t=j/m; P.push({ x:line[i0].x+(line[i].x-line[i0].x)*t, z:line[i0].z+(line[i].z-line[i0].z)*t }); Ss.push(LS[i0]+(LS[i]-LS[i0])*t); } }
          P.push(line[i]); Ss.push(LS[i]); }
        r.pts=P; r.deckH=Ss.map(Tat); r.ramp=true; r.len=plen(P); ramps.push(r); }
    }
    chains.push({ comps, ramps, X, Z, S, T, T0, BR, HW, N });
    (W.rampChains||(W.rampChains=[])).push(chains[chains.length-1]);
  }
  return chains;
}
// po rozdelení ciest znova postaví úseky a mriežku ciest
function reindexRoads(){
  const W=WORLD, segs=[], grid=makeGrid(40);
  for(const r of W.roads) for(let i=0;i<r.pts.length-1;i++){
    const a=r.pts[i], b=r.pts[i+1], seg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, hw:HW_CLASS[r.hw]||3, rank:RANK[r.hw]??5, name:r.name, road:r };
    segs.push(seg); const steps=Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/20));
    for(let s=0;s<=steps;s++) grid.add(a.x+(b.x-a.x)*s/steps, a.z+(b.z-a.z)*s/steps, seg);
  }
  W.roadSegs=segs; W.roadGrid=grid;
}
// terén pri nájazdoch (a pri oporách mosta) sa zarovná do výšky vozovky: násyp / zárez, do 9 m od okraja plynulo späť
function shapeTerrain(chains){
  if(!DEM.ok || !chains.length) return;
  const n=DEM.n, st=DEM.step, H=DEM.H, W=WORLD, cand=new Map();
  const wat=[]; for(const w of W.waters) for(let i=1;i<w.pts.length;i++) wat.push({ a:w.pts[i-1], b:w.pts[i], r:(WATER_HW[w.kind]||4)+1.5 });
  for(const ch of chains){
    const { X, Z, S, T, BR, HW, N }=ch;
    const cx0=Math.min(...X)-40, cx1=Math.max(...X)+40, cz0=Math.min(...Z)-40, cz1=Math.max(...Z)+40;
    const wl=wat.filter(s=>Math.max(s.a.x,s.b.x)>cx0 && Math.min(s.a.x,s.b.x)<cx1 && Math.max(s.a.z,s.b.z)>cz0 && Math.min(s.a.z,s.b.z)<cz1);
    const inWater=(x,z)=>wl.some(s=>pointSegDist(x,z,s.a.x,s.a.z,s.b.x,s.b.z)<s.r);
    // vzorky, pri ktorých sa smie meniť terén: cesta a 3 m mosta pri oporách (pod stredom mosta ostáva údolie / trať)
    const ok=new Array(N).fill(false);
    for(let k=0;k<N;k++){ if(!BR[k] || k<=3 || k>=N-4){ ok[k]=true; continue; }      // koniec línie na moste = opora na teréne
      for(let j=Math.max(0,k-2);j<=Math.min(N-1,k+2);j++) if(!BR[j]){ ok[k]=true; break; } }
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(let k=0;k<N;k++){ x0=Math.min(x0,X[k]); x1=Math.max(x1,X[k]); z0=Math.min(z0,Z[k]); z1=Math.max(z1,Z[k]); }
    const R=18, i0=Math.max(0,Math.floor((x0-R-DEM.x0)/st)), i1=Math.min(n-1,Math.ceil((x1+R-DEM.x0)/st)),
          j0=Math.max(0,Math.floor((z0-R-DEM.z0)/st)), j1=Math.min(n-1,Math.ceil((z1+R-DEM.z0)/st));
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){
      const x=DEM.x0+i*st, z=DEM.z0+j*st;
      let bd=1e9, bk=0, bt=0;
      for(let k=0;k<N-1;k++){ const dx=X[k+1]-X[k], dz=Z[k+1]-Z[k], L2=dx*dx+dz*dz||1; let t=((x-X[k])*dx+(z-Z[k])*dz)/L2; t=t<0?0:t>1?1:t;
        const d=Math.hypot(x-X[k]-dx*t, z-Z[k]-dz*t); if(d<bd){ bd=d; bk=k; bt=t; } }
      const k=bt<.5? bk : bk+1;
      if(!ok[k]){        // pod mostom: len znížiť breh, ktorý by prerástol cez mostovku (údolie / trať ostáva)
        if(bd>HW[k]+3.5) continue;
        const v=j*n+i, lim=T[bk]+(T[bk+1]-T[bk])*bt-.3;
        if(H[v]>lim && !cand.has(v)) cand.set(v,{ w:1, t:lim, low:true });
        continue; }
      const hwR=HW[k]+1.5; if(bd>hwR+9) continue;
      const w=bd<=hwR? 1 : 1-(bd-hwR)/9, ws=w*w*(3-2*w);
      if(inWater(x,z)) continue;
      const target=T[bk]+(T[bk+1]-T[bk])*bt, v=j*n+i, prev=cand.get(v);
      if(!prev || prev.low || ws>prev.w) cand.set(v,{ w:ws, t:target });
    }
  }
  for(const [v,c] of cand) H[v]+=(c.t-H[v])*c.w;
}
// úseky mosta zoradené za sebou do jednej línie (null, ak sa most vetví)
function bridgePath(list, endsOf){
  const near=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)<1.5;
  const start=list.find(it=>endsOf(it.r).some(p=>!list.some(o=>o!==it && endsOf(o.r).some(q=>near(p,q))))) || list[0];
  const used=new Set([start]), seq=[];
  const e0=start.r.pts[0], rev=list.some(o=>o!==start && endsOf(o.r).some(q=>near(e0,q)));   // voľný koniec ide prvý
  seq.push({ it:start, rev });
  for(;;){ const last=seq[seq.length-1], lp=last.rev? last.it.r.pts[0] : last.it.r.pts[last.it.r.pts.length-1];
    const nx=list.find(o=>!used.has(o) && endsOf(o.r).some(q=>near(lp,q))); if(!nx) break;
    used.add(nx); seq.push({ it:nx, rev:!near(lp,nx.r.pts[0]) }); }
  if(used.size!==list.length) return null;
  const pts=[], map=[];
  for(const q of seq){ const P=q.rev? q.it.r.pts.slice().reverse() : q.it.r.pts; const idx=[];
    P.forEach((p,k)=>{ if(k===0 && pts.length && near(p,pts[pts.length-1])){ idx.push(pts.length-1); return; } idx.push(pts.length); pts.push(p); });
    map.push({ it:q.it, idx:q.rev? idx.slice().reverse() : idx }); }
  return { pts, write(h){ for(const m of map) m.it.r.deckH=m.idx.map(i=>h[i]); } };
}
// najnižšia vyvýšená mostovka nad pôdorysom (budova pod nadjazdom nesmie prerásť cez mostovku)
function bridgeCeiling(pts, cx, cz){
  if(!WORLD.bridgeGrid) return Infinity;
  const probe=[...pts, { x:cx, z:cz }];
  for(let i=0;i<pts.length;i++){ const a=pts[i], b=pts[(i+1)%pts.length]; probe.push({ x:(a.x+b.x)/2, z:(a.z+b.z)/2 }); }
  let c=Infinity;
  for(const p of probe) for(const sg of WORLD.bridgeGrid.query(p.x,p.z,[])){
    const dx=sg.bx-sg.ax, dz=sg.bz-sg.az, L2=dx*dx+dz*dz||1; const t=((p.x-sg.ax)*dx+(p.z-sg.az)*dz)/L2; if(t<0||t>1) continue;
    if(Math.hypot(p.x-sg.ax-dx*t, p.z-sg.az-dz*t)>sg.hw+2.5) continue;
    const h=sg.ha+(sg.hb-sg.ha)*t; if(h-groundH(p.x,p.z)<3) continue;      // len vyvýšené časti mosta
    c=Math.min(c, h-1.0);
  }
  return c;
}
// výška mostovky nad bodom x,z (priemet na os mosta)
function deckAtRoad(r,x,z){
  let best=1e9, h=0;
  for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], b=r.pts[i+1], dx=b.x-a.x, dz=b.z-a.z, L2=dx*dx+dz*dz||1;
    let t=((x-a.x)*dx+(z-a.z)*dz)/L2; t=t<0?0:t>1?1:t; const d=Math.hypot(x-a.x-dx*t, z-a.z-dz*t);
    if(d<best){ best=d; h=r.deckH[i]+(r.deckH[i+1]-r.deckH[i])*t; } }
  return Math.max(h, groundH(x,z));
}
const _qbr=[];
// výška povrchu: mostovka, ak sme na nej (rozhoduje doterajšia výška refY – pod mostom ostávame dole), inak terén
function surfaceH(x,z,refY,extra){
  const g=groundH(x,z);
  if(!WORLD.bridgeGrid || refY===undefined) return { h:g, seg:null };
  WORLD.bridgeGrid.query(x,z,_qbr);
  let best=null;
  for(const s of _qbr){
    const dx=s.bx-s.ax, dz=s.bz-s.az, L2=dx*dx+dz*dz||1;
    let t=((x-s.ax)*dx+(z-s.az)*dz)/L2; if(t<-.05||t>1.05) continue; t=t<0?0:t>1?1:t;
    const ox=x-s.ax-dx*t, oz=z-s.az-dz*t, d=Math.hypot(ox,oz); if(d>s.hw+(extra===undefined?1.7:extra)) continue;
    const h=Math.max(g, s.ha+(s.hb-s.ha)*t);
    if(Math.abs(h-refY)<2.2 && (!best || Math.abs(h-refY)<Math.abs(best.h-refY))) best={ h, seg:s, d, ox, oz };
  }
  return best || { h:g, seg:null };
}
function buildBridges(){
  const W=WORLD; if(!W.bridges || !W.bridges.length) return;
  const pos=[], quad=(a,b,c,d)=>{ pos.push(...a,...b,...c, ...a,...c,...d); };
  const lowerRoad=(x,z)=>{ const o=[]; W.roadGrid.query(x,z,o); return o.some(s=>!(s.road&&s.road.bridge) && pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)<s.hw+1.5); };
  const railNear=(x,z)=>W.rails.some(r=>!r.bridge && r.pts.some((p,i)=>i && pointSegDist(x,z,r.pts[i-1].x,r.pts[i-1].z,p.x,p.z)<4));
  let piers=0;
  for(const B of W.bridges) for(const it of B.items){
    const r=it.r, Wd=it.rail? 3.0 : it.hw+1.6, par=it.rail? .55 : 1.0;
    // prierez: betónové zábradlia (parapety) + doska mostovky hrúbky 0,9 m
    const sec=[[-Wd,0],[-Wd,par],[-Wd+.25,par],[-Wd+.25,-.03],[Wd-.25,-.03],[Wd-.25,par],[Wd,par],[Wd,-.9],[-Wd,-.9]];
    const P=[];
    for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], b=r.pts[i+1], n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/3));
      for(let k=0;k<n;k++) P.push({ x:a.x+(b.x-a.x)*k/n, z:a.z+(b.z-a.z)*k/n }); }
    P.push(r.pts[r.pts.length-1]);
    const st=P.map((p,i)=>{ const q=P[Math.min(P.length-1,i+1)], o=P[Math.max(0,i-1)]; let tx=q.x-o.x, tz=q.z-o.z; const l=Math.hypot(tx,tz)||1;
      return { x:p.x, z:p.z, nx:-tz/l, nz:tx/l, y:deckAtRoad(r,p.x,p.z) }; });
    const V=(s,o,dy)=>[s.x+s.nx*o, s.y+dy, s.z+s.nz*o];
    for(let i=0;i<st.length-1;i++) for(let k=0;k<sec.length;k++){ const c0=sec[k], c1=sec[(k+1)%sec.length];
      quad(V(st[i],c0[0],c0[1]),V(st[i+1],c0[0],c0[1]),V(st[i+1],c1[0],c1[1]),V(st[i],c1[0],c1[1])); }
    // čelá (opory) na koncoch úseku až po terén
    for(const s of [st[0], st[st.length-1]]){ const gy=groundH(s.x,s.z)-1.2;
      if(s.y-.9>gy){ const a=V(s,-Wd,-.9), b=V(s,Wd,-.9); quad([a[0],gy,a[2]],[b[0],gy,b[2]],b,a); } }
    // piliere každých ~16 m – nie na ceste ani na koľajach pod mostom
    let acc=0;
    for(let i=1;i<st.length-1;i++){
      acc+=Math.hypot(st[i].x-st[i-1].x, st[i].z-st[i-1].z); if(acc<16) continue;
      const s=st[i], g=groundH(s.x,s.z); if(s.y-.9-g<1.8 || lowerRoad(s.x,s.z) || railNear(s.x,s.z)) continue;
      acc=0; piers++;
      const hp=Math.min(Wd-.6,3.5), tx=s.nz, tz=-s.nx, y0=g-.5, y1=s.y-.9;
      const C=(u,v,y)=>[s.x+tx*u+s.nx*v, y, s.z+tz*u+s.nz*v];
      quad(C(-.6,-hp,y0),C(.6,-hp,y0),C(.6,-hp,y1),C(-.6,-hp,y1)); quad(C(.6,hp,y0),C(-.6,hp,y0),C(-.6,hp,y1),C(.6,hp,y1));
      quad(C(-.6,hp,y0),C(-.6,-hp,y0),C(-.6,-hp,y1),C(-.6,hp,y1)); quad(C(.6,-hp,y0),C(.6,hp,y0),C(.6,hp,y1),C(.6,-hp,y1));
      const pts=[[-.6,-hp],[.6,-hp],[.6,hp],[-.6,hp]].map(([u,v])=>({ x:s.x+tx*u+s.nx*v, z:s.z+tz*u+s.nz*v }));
      const pb={ pts, cx:s.x, cz:s.z, area:2.4*hp, levels:0, type:'pier', noRender:true, id:-5000-piers, rad:hp+3 };
      W.buildings.push(pb); W.bldGrid.add(s.x,s.z,pb);       // pilier je prekážka pre autá pod mostom
    }
  }
  // nájazdy: oporný múrik od okraja chodníka k terénu tam, kde je vozovka nad terénom
  for(const r of W.ramps||[]){
    const off=(HW_CLASS[r.hw]||3)+1.3, P=r.pts;
    for(const side of [1,-1]){
      const E=P.map((p,i)=>{ const q=P[Math.min(P.length-1,i+1)], o=P[Math.max(0,i-1)], l=Math.hypot(q.x-o.x,q.z-o.z)||1,
        x=p.x-(q.z-o.z)/l*off*side, z=p.z+(q.x-o.x)/l*off*side; return { x, z, top:deckAtRoad(r,x,z)+ROAD_Y, g:groundH(x,z)-.4 }; });
      for(let i=0;i<E.length-1;i++){ const a=E[i], b=E[i+1]; if(a.top-a.g<.5 && b.top-b.g<.5) continue;
        quad([a.x,a.top,a.z],[b.x,b.top,b.z],[b.x,b.g,b.z],[a.x,a.g,a.z]); }
    }
  }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color:0xbcb8af, side:THREE.DoubleSide }));
  m.castShadow=true; m.receiveShadow=true; scene.add(m);
  console.log('Mosty: '+piers+' pilierov');
}

/* --- Železničná stanica Levice: predná fasáda podľa fotografie (kreslená, nie fotka) –
   hnedé okná v dvoch podlažiach, modrý nápis ŽELEZNIČNÁ STANICA s logom, Bufet Perón,
   presklený vstup so strieškou a schodmi, klimatizácia, anténa na streche ---
   Budovu (obrys, výška, valbová strecha) kreslí buildBuildings(); tu sa na predné steny
   (smerom k autobusovej stanici) prilepí fasáda a pridajú sa 3D detaily. */
function buildStation(){
  const b=WORLD.buildings.find(q=>q.station); if(!b || b.yT===undefined) return;
  const P=b.pts, n=P.length, PX=64;
  // predná strana = steny otočené k autobusovej stanici (inak na východ)
  let tx=b.cx+30, tz=b.cz; const bs=(WORLD.busStops||[]).filter(s=>/železn/i.test(s.name||''));
  if(bs.length){ tx=0; tz=0; for(const s of bs){ tx+=s.x; tz+=s.z; } tx/=bs.length; tz/=bs.length; }
  const dl=Math.hypot(tx-b.cx,tz-b.cz)||1, dirx=(tx-b.cx)/dl, dirz=(tz-b.cz)/dl;
  const edges=[];
  for(let i=0;i<n;i++){ const a=P[i], c=P[(i+1)%n], dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<4) continue;
    const nx=dz/L, nz=-dx/L; if(nx*dirx+nz*dirz<.45) continue; edges.push({ a, c, L, nx, nz }); }
  if(!edges.length) return;
  // hlavný vstup (presklený) je v strede celej prednej fasády: stena, na ktorú padne stred budovy (pozdĺž jej dlhej osi)
  let main=null, ucMid=0; const o=b.obb;
  if(o && !b.vestibule){ const ac=o.cx*o.ux+o.cz*o.uz;
    for(const e of edges){ const a1=e.a.x*o.ux+e.a.z*o.uz, a2=e.c.x*o.ux+e.c.z*o.uz; if(Math.abs(a2-a1)<1e-3 || (ac-a1)*(ac-a2)>0) continue;
      const t=(ac-a1)/(a2-a1); if(!main || e.L>main.L){ main=e; ucMid=(1-t)*e.L; } } }
  if(b.vestibule){ let bd=1e9;                                       // skutočná poloha vstupu z lidaru
    for(const e of edges){ const c=segClosest(b.vestibule.x,b.vestibule.z,e.a.x,e.a.z,e.c.x,e.c.z); if(c.d<bd){ bd=c.d; main=e; ucMid=(1-c.t)*e.L; } } }
  if(!main){ main=edges.reduce((m,e)=>e.L>m.L? e : m); ucMid=main.L/2; }
  // bufet: na najjužnejšej prednej stene (z = juh), keď nie je hlavná; inak na južnom konci hlavnej
  const south=edges.reduce((m,e)=>(e.a.z+e.c.z)>(m.a.z+m.c.z)? e : m);
  const yT=b.yT, ROOF=b.lid? b.lid.rh : 3.5;

  // okno: hnedý rám, sklo s odleskom, stredný stĺpik a nadsvetlík, parapet
  const win=(g,x,y,w,h)=>{
    g.fillStyle='rgba(0,0,0,.18)'; g.fillRect(x-3,y-3,w+6,h+6);                     // špaleta
    g.fillStyle='#6b4024'; g.fillRect(x,y,w,h);
    const f=Math.max(4,w*.07), gr=g.createLinearGradient(x,y,x+w,y+h);
    gr.addColorStop(0,'#5d6d78'); gr.addColorStop(.45,'#8697a3'); gr.addColorStop(.55,'#55636e'); gr.addColorStop(1,'#3e4a54');
    g.fillStyle=gr; g.fillRect(x+f,y+f,w-2*f,h-2*f);
    g.fillStyle='#6b4024'; g.fillRect(x+w/2-f/2,y,f,h); g.fillRect(x,y+h*.3,w,f);
    g.fillStyle='#e6e1d6'; g.fillRect(x-5,y+h,w+10,Math.max(4,f*.9));               // parapet
  };
  const facade=(e, opt)=>{
    const g0=Math.min(groundH(e.a.x,e.a.z), groundH(e.c.x,e.c.z))-.3, H=yT-g0;
    const W=Math.min(2048,Math.round(e.L*PX)), Hh=Math.min(1024,Math.round(H*PX)), sx=W/e.L, sy=Hh/H;
    const Y=m=>Hh-(m+.3)*sy;                                    // výška nad terénom (m) → riadok plátna
    const cv=texCanvas(W,Hh,g=>{
      g.fillStyle='#efe5d1'; g.fillRect(0,0,W,Hh);
      for(let i=0;i<W*Hh/60;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.03)':'rgba(255,255,255,.05)'; g.fillRect(Math.random()*W,Math.random()*Hh,2,2); }
      g.fillStyle='#d8cab0'; g.fillRect(0,Y(.45),W,Hh-Y(.45));                     // sokel
      g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(0,Y(.45),W,3);
      g.fillStyle='#e2d5bb'; g.fillRect(0,0,W,.28*sy);                                // rímsa pod strechou
      g.fillStyle='rgba(0,0,0,.15)'; g.fillRect(0,.28*sy,W,3);
      // okná v poliach po ~3,3 m; vynechané úseky (vstup, nápis, bufet)
      const nb=Math.max(1,Math.round(e.L/3.3)), bw=e.L/nb, skip=(u,r)=>r && u>r[0]-.9 && u<r[1]+.9;
      for(let k=0;k<nb;k++){ const u=(k+.5)*bw;
        if(!skip(u,opt.gSkip)) win(g,(u-.65)*sx,Y(2.6),1.3*sx,1.6*sy);
        if(!skip(u,opt.uSkip) && H>5.6) win(g,(u-.7)*sx,Y(Math.min(H-1.2,6.2)),1.4*sx,1.55*sy); }
      // odkvapové zvody na koncoch
      g.fillStyle='#7a4a2e'; g.fillRect(.15*sx,0,.12*sx,Hh); g.fillRect(W-.27*sx,0,.12*sx,Hh);
      if(opt.entrance){ const [u0,u1]=opt.entrance;                                   // za presklením: tmavá hala
        g.fillStyle='#2f3437'; g.fillRect(u0*sx,Y(3.1),(u1-u0)*sx,Y(0)-Y(3.1)); }
      if(opt.sign){ const u=opt.sign, sw=6.4, y0=Math.min(H-1.9,5.4);                  // modrý nápis + logo
        g.fillStyle='#ffffff'; g.fillRect((u-sw/2-.06)*sx,Y(y0+.81),(sw+.12)*sx,.87*sy);
        g.fillStyle='#1d4f9e'; g.fillRect((u-sw/2)*sx,Y(y0+.75),sw*sx,.75*sy);
        g.fillStyle='#fff'; g.font='bold '+Math.round(.5*sy)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
        g.fillText('ŽELEZNIČNÁ STANICA', u*sx, Y(y0+.375), (sw-.3)*sx);
        const lw=.95, ly=y0+1.05;                                                     // logo ZSSK: modrý štvorec, biele krídlo
        g.fillStyle='#fff'; g.fillRect((u-lw/2-.05)*sx,Y(ly+.85),(lw+.1)*sx,.95*sy);
        g.fillStyle='#1d4f9e'; g.fillRect((u-lw/2)*sx,Y(ly+.8),lw*sx,.8*sy);
        g.strokeStyle='#fff'; g.lineWidth=Math.max(3,.09*sx); g.beginPath();
        g.ellipse(u*sx+.12*sx,Y(ly+.4),.22*sx,.2*sy,0,0,Math.PI*2); g.stroke();
        g.beginPath(); g.moveTo((u-.36)*sx,Y(ly+.5)); g.lineTo((u-.05)*sx,Y(ly+.5)); g.moveTo((u-.36)*sx,Y(ly+.32)); g.lineTo((u-.05)*sx,Y(ly+.32)); g.stroke(); }
      if(opt.bufet!==undefined){ const u=opt.bufet;                                  // Bufet Perón: červený štít, markíza, dvere
        g.fillStyle='#c4231c'; g.fillRect((u-1.4)*sx,Y(3.25),2.8*sx,.55*sy);
        g.fillStyle='#fff'; g.font='bold '+Math.round(.32*sy)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
        g.fillText('Bufet Perón', u*sx, Y(2.97), 2.6*sx);
        g.fillStyle='#a51d17'; g.fillRect((u-1.5)*sx,Y(2.68),3*sx,.18*sy);
        g.fillStyle='#6b4024'; g.fillRect((u+.15)*sx,Y(2.3),1*sx,2.3*sy);
        g.fillStyle='#8a5a36'; g.fillRect((u+.25)*sx,Y(2.2),.8*sx,1.1*sy); }
    });
    const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    // obdĺžnik 4 cm pred stenou; ľavý okraj plátna (u = 0) je pre diváka vľavo = koniec c
    const o=.04, ax=e.a.x+e.nx*o, az=e.a.z+e.nz*o, cx=e.c.x+e.nx*o, cz=e.c.z+e.nz*o;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([cx,g0,cz, ax,g0,az, ax,yT,az, cx,yT,cz],3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute([e.nx,0,e.nz, e.nx,0,e.nz, e.nx,0,e.nz, e.nx,0,e.nz],3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1],2));
    geo.setIndex([0,1,2, 0,2,3]);
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide }));
    m.receiveShadow=true; scene.add(m);
  };
  // hlavná stena: vstup v strede (u merané od ľavého konca pre diváka), nad ním nápis
  const VW=Math.min(9.5, main.L-4), uc=Math.max(VW/2+1, Math.min(main.L-VW/2-1, ucMid));
  for(const e of edges){
    const opt={};
    if(e===main){ opt.entrance=[uc-VW/2,uc+VW/2]; opt.gSkip=opt.entrance; opt.sign=uc; opt.uSkip=[uc-3.3,uc+3.3]; }
    if(e===south && e!==main){ opt.bufet=Math.min(e.L-1.6, 2.2); opt.gSkip=[opt.bufet-1,opt.bufet+1.4]; }
    else if(e===main && south===main){ opt.bufet=2.2; }
    facade(e,opt);
  }
  // presklený vstup so strieškou a schodmi pred hlavnou stenou
  const t=(main.L-uc)/main.L, px=main.a.x+(main.c.x-main.a.x)*t, pz=main.a.z+(main.c.z-main.a.z)*t, gy=groundH(px,pz);
  const G=new THREE.Group(); G.position.set(px,gy,pz); G.rotation.y=Math.atan2(main.nx,main.nz); scene.add(G);
  const D=2.6, gcv=texCanvas(512,192,g=>{                                    // sklo s hliníkovými profilmi
    const gr=g.createLinearGradient(0,0,512,192); gr.addColorStop(0,'#7f939f'); gr.addColorStop(.5,'#b4c3cc'); gr.addColorStop(1,'#6d808c');
    g.fillStyle=gr; g.fillRect(0,0,512,192); g.fillStyle='rgba(40,45,50,.35)'; g.fillRect(0,70,512,122);
    g.fillStyle='#c9ccce'; for(let x=0;x<=512;x+=64) g.fillRect(Math.min(x,508),0,4,192); g.fillRect(0,0,512,5); g.fillRect(0,50,512,4); g.fillRect(0,187,512,5); });
  const glass=new THREE.Mesh(new THREE.BoxGeometry(VW,3.1,D), new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(gcv) }));
  glass.position.set(0,1.55,D/2); glass.castShadow=true; G.add(glass);
  const canopy=new THREE.Mesh(new THREE.BoxGeometry(VW+2.4,.32,D+1.1), new THREE.MeshLambertMaterial({ color:0xebe7df }));
  canopy.position.set(0,3.3,(D+1.1)/2); canopy.castShadow=true; G.add(canopy);
  const stone=new THREE.MeshLambertMaterial({ color:0xb7b3ab });
  for(const [w,h,z] of [[VW+4,.3,D+.7],[VW+5,.15,D+1.4]]){ const st=new THREE.Mesh(new THREE.BoxGeometry(w,h+.4,.8),stone); st.position.set(0,h/2-.2,z); st.receiveShadow=true; G.add(st); }
  const rail=new THREE.MeshLambertMaterial({ color:0xd8dadc });                  // zábradlia na krajoch schodov
  for(const s of [-1,1]){ const r=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,2),rail); r.position.set(s*(VW/2+1.6),.95,D+1); G.add(r);
    for(const z of [D+.1,D+1.9]){ const p=new THREE.Mesh(new THREE.BoxGeometry(.05,.95,.05),rail); p.position.set(s*(VW/2+1.6),.48,z); G.add(p); } }
  const ac=new THREE.Mesh(new THREE.BoxGeometry(.85,.55,.3), new THREE.MeshLambertMaterial({ color:0xf3f3f1 }));   // klimatizácia vedľa nápisu
  ac.position.set(-(VW/2+.3),Math.min(yT-gy-2.2,4.9),.17); G.add(ac);
  // anténa na hrebeni strechy
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.04,.06,7,6), new THREE.MeshLambertMaterial({ color:0x3b3b3b }));
  mast.position.set(b.cx, yT+ROOF+3.3, b.cz); mast.castShadow=true; scene.add(mast);
}
// --- vlastné fasády (plaváreň, vežiaky): stena a→c od y0 po y1 s vlastným kresleným plátnom ---
// draw(g,W,H,sx,R): u = 0 je pre diváka vľavo (koniec c), R(y) = riadok plátna pre svetovú výšku y
function facadeWall(a, c, y0, y1, PX, draw){
  const dx=c.x-a.x, dz=c.z-a.z, L=Math.hypot(dx,dz); if(L<.05 || y1-y0<.05) return null;
  const nx=dz/L, nz=-dx/L, W=Math.max(8,Math.min(2048,Math.round(L*PX))), H=Math.max(8,Math.min(2048,Math.round((y1-y0)*PX))), sx=W/L, sy=H/(y1-y0);
  const cv=texCanvas(W,H,g=>draw(g,W,H,sx,y=>H-(y-y0)*sy,sy,L));
  const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute([c.x,y0,c.z, a.x,y0,a.z, a.x,y1,a.z, c.x,y1,c.z],3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute([nx,0,nz, nx,0,nz, nx,0,nz, nx,0,nz],3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1],2));
  geo.setIndex([0,1,2, 0,2,3]);
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide }));
  m.castShadow=true; m.receiveShadow=true; scene.add(m); return m;
}
function flatRoof(pts, y, color){   // vodorovný mnohouholník (strecha)
  const pos=[], faces=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(p.x,p.z)),[]);
  for(const f of faces){ let p=pts[f[0]], q=pts[f[1]], r=pts[f[2]];
    if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0){ const t=q; q=r; r=t; }
    pos.push(p.x,y,p.z, q.x,y,q.z, r.x,y,r.z); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color, side:THREE.DoubleSide })); m.receiveShadow=true; m.castShadow=true; scene.add(m); return m;
}
function slopedRim(outer, inner, y0, y1, color){   // šikmá obruba strechy (mansarda) medzi dvoma obrysmi
  const pos=[];
  for(let i=0;i<outer.length;i++){ const j=(i+1)%outer.length, a=outer[i], b=outer[j], c=inner[j], d=inner[i];
    pos.push(a.x,y0,a.z, b.x,y0,b.z, c.x,y1,c.z, a.x,y0,a.z, c.x,y1,c.z, d.x,y1,d.z); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ color, side:THREE.DoubleSide })); m.castShadow=true; scene.add(m); return m;
}
// tehla (tmavohnedá, svetlejšia škárа) od výšky ya po yb
function brickFill(g,W,R,ya,yb,sx){
  const t=R(yb), bt=R(ya); g.fillStyle='#5a3024'; g.fillRect(0,t,W,bt-t);
  const rh=Math.max(3,(R(ya)-R(ya+.3))), bw=Math.max(6,.6*sx);
  g.fillStyle='rgba(150,110,95,.45)';
  for(let y=bt, r=0; y>t; y-=rh, r++){ g.fillRect(0,y-1,W,1); for(let x=(r%2)*bw/2; x<W; x+=bw) g.fillRect(x,y-rh,1,rh); }
  for(let i=0;i<W*(bt-t)/40;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.08)':'rgba(255,200,170,.05)'; g.fillRect(Math.random()*W,t+Math.random()*(bt-t),3,2); }
}
function facPlaster(g,W,H,col){ g.fillStyle=col; g.fillRect(0,0,W,H);
  for(let i=0;i<W*H/50;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.035)':'rgba(255,255,255,.05)'; g.fillRect(Math.random()*W,Math.random()*H,2,2); } }
function glassRect(g,x,y,w,h,frame,cols){   // presklenie s rámami (cols × riadky po ~1,3 m)
  const gr=g.createLinearGradient(x,y,x+w,y+h); gr.addColorStop(0,'#6f8798'); gr.addColorStop(.4,'#a9bcc8'); gr.addColorStop(.6,'#5d7181'); gr.addColorStop(1,'#43525e');
  g.fillStyle=gr; g.fillRect(x,y,w,h); g.fillStyle=frame; const f=Math.max(2,w/cols*.06);
  for(let k=0;k<=cols;k++) g.fillRect(Math.min(x+w-f,x+k*w/cols-f/2),y,f,h);
  const rows=Math.max(1,Math.round(h/(w/cols))); for(let k=0;k<=rows;k++) g.fillRect(x,Math.min(y+h-f,y+k*h/rows-f/2),w,f);
}

// Plaváreň (Turecký rad): časti z LLS – hala s oranžovým obkladom a pásom okien, béžové krídla s tehlovým prízemím,
// sklenená schodisková veža s nápisom, vstupný blok s nápisom PLAVÁREŇ, hrdzavé vzduchotechnické potrubie
function buildPool(){
  const b=WORLD.buildings.find(q=>q.pool); if(!b || !b.poolParts || !b.poolParts.length) return;
  const parts=b.poolParts.map(L=>{ let p=rdp(L.pts.concat([L.pts[0]]),.45); p.pop(); if(p.length<3 || polyArea(p)<=0) p=L.pts; return { ...L, p }; });
  let g0=1e9; for(const L of parts) for(const q of L.p) g0=Math.min(g0,groundH(q.x,q.z));
  const hall=parts.reduce((m,L)=>L.area>m.area? L : m);
  for(const L of parts){
    L.role= L===hall? 'hall' : L.area<90 && L.h>hall.h+2.5? 'tower' : L.h>=hall.h-.6? 'salmon' : 'beige';
    L.top=g0+(L.role==='tower'? Math.min(L.h,16.5) : L.h);
    L.rim= L.role==='hall'||L.role==='tower'? 1.5 : 0;            // šikmá hnedá obruba strechy
  }
  b.yT=hall.top; b.yG=g0+3.5; b.obb=footprintOBB(b.pts,b.area);
  const tower=parts.find(L=>L.role==='tower');
  const inside=(x,z,self)=>{ for(const L of parts) if(L!==self && pointInPoly(x,z,L.p)) return L; return null; };
  // vstup: východná stena béžového bloku najbližšia k veži (k Tureckému radu)
  let ent=null, entD=1e9;
  for(const L of parts) if(L.role==='beige') for(let i=0;i<L.p.length;i++){ const a=L.p[i], c=L.p[(i+1)%L.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<4) continue;
    const nx=(c.z-a.z)/Le; if(nx<.7 || !tower) continue; const d=Math.hypot((a.x+c.x)/2-tower.cx,(a.z+c.z)/2-tower.cz); if(d<entD){ entD=d; ent={ L, i }; } }
  let ductEdge=null;   // potrubie: najdlhšia severná stena béžových krídel
  const PX=22, BEIGE='#dcc08a', SALMON='#d9734f';
  for(const L of parts){
    const wallTop=L.top-L.rim;
    for(let i=0;i<L.p.length;i++){
      const a=L.p[i], c=L.p[(i+1)%L.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<.3) continue;
      const nx=(c.z-a.z)/Le, nz=-(c.x-a.x)/Le, mx=(a.x+c.x)/2+nx*.6, mz=(a.z+c.z)/2+nz*.6, nb=inside(mx,mz,L);
      if(nb && nb.top>=wallTop-.3) continue;                                    // stena celá skrytá za vyššou časťou
      const yb= nb? nb.top-.2 : Math.min(groundH(a.x,a.z),groundH(c.x,c.z))-.6;
      const isEnt= ent && ent.L===L && ent.i===i;
      if(L.role==='beige' && nz<-.7 && (!ductEdge || Le>ductEdge.Le)) ductEdge={ a, c, Le, nx, nz, top:wallTop };
      facadeWall(a,c,yb,wallTop,PX,(g,W,H,sx,R,sy,Lw)=>{
        const hy=m=>R(g0+m);                         // výška nad terénom → riadok
        if(L.role==='hall' || L.role==='salmon'){
          g.fillStyle=SALMON; g.fillRect(0,0,W,H);
          for(let x=0, k=0; x<W; x+=1.25*sx, k++) for(let y=hy(3.4), r=0; y>0; y-=1.5*sy, r++){   // obkladové panely
            g.fillStyle=['#d46c48','#dc7a55','#d0663f','#de8160'][(k*7+r*3)%4]; g.fillRect(x+1,y-1.5*sy+1,1.25*sx-2,1.5*sy-2); }
          brickFill(g,W,hy,-1,3.4,sx); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(0,hy(3.4),W,3);
          if(L.role==='hall' && nz>.7){                                              // južná stena: pás vysokých okien
            const y1=Math.max(4.2,wallTop-g0-1.2), x0=.8*sx, x1=W-.8*sx;
            g.fillStyle='#b8b3aa'; g.fillRect(x0-4,hy(y1)-4,x1-x0+8,hy(3.9)-hy(y1)+8);
            glassRect(g,x0,hy(y1),x1-x0,hy(3.9)-hy(y1),'#e8e6e0',Math.max(2,Math.round(Lw/1.25)));
          } else if(L.role==='hall'){                                               // dvere a žalúzie v tehle
            for(const f of [.3,.68]) if(Lw>8){ const u=f*Lw; g.fillStyle='#5b3a2c'; g.fillRect((u-1)*sx,hy(2.5),2*sx,hy(0)-hy(2.5)); g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(u*sx-1,hy(2.5),2,hy(0)-hy(2.5)); }
            for(const f of [.15,.5,.85]) if(Lw>6){ const u=f*Lw; g.fillStyle='#6b4434'; g.fillRect((u-.5)*sx,hy(2.4),sx,.9*sy); g.fillStyle='rgba(0,0,0,.3)'; for(let k=1;k<6;k++) g.fillRect((u-.5)*sx,hy(2.4)+k*.15*sy,sx,1); }
          }
          return;
        }
        if(L.role==='tower'){
          facPlaster(g,W,H,'#ebe2cc');
          if(nx>.7){                                                                  // sklenená stena schodiska + zelený nápis
            glassRect(g,.25*sx,hy(wallTop-g0-.2),W-.5*sx,hy(1.1)-hy(wallTop-g0-.2),'#dfe3e4',Math.max(3,Math.round(Lw/1.2)));
            brickFill(g,W,hy,-1,1.1,sx);
            const y0=7.2, bw=W-.6*sx; g.fillStyle='#2d9a3e'; g.fillRect(.3*sx,hy(y0+1.5),bw,1.5*sy); g.fillStyle='#e8f3e6'; g.fillRect(.3*sx,hy(y0+.78),bw,2);
            g.fillStyle='#fff'; g.textAlign='center'; g.textBaseline='middle';
            g.font='bold '+Math.round(.5*sy)+'px Arial, sans-serif'; g.fillText('S O L Á R I U M', W/2, hy(y0+1.13), bw*.95);
            g.font='bold '+Math.round(.34*sy)+'px Arial, sans-serif'; g.fillText('FITNESS · WELLNESS · MASÁŽE', W/2, hy(y0+.4), bw*.95);
          } else brickFill(g,W,hy,-1,1.1,sx);
          return;
        }
        // béžové krídla: tehlové prízemie, omietka, vetracie otvory pod atikou
        facPlaster(g,W,H,BEIGE); brickFill(g,W,hy,-1,3.6,sx); g.fillStyle='rgba(0,0,0,.22)'; g.fillRect(0,hy(3.6),W,3);
        const topM=wallTop-g0;
        g.fillStyle='rgba(120,90,50,.35)'; g.fillRect(0,hy(topM-1.6),W,2);
        if(isEnt){                                                                   // vstup: tmavý priestor pod blokom, presklené dvere, nápis
          g.fillStyle='#e9dcc0'; g.fillRect(0,0,W,hy(3.6)); facPlaster(g,W,hy(3.4),'#ece3cf');
          g.fillStyle='#3b3b39'; g.fillRect(.5*sx,hy(3.2),W-sx,hy(0)-hy(3.2));
          glassRect(g,1*sx,hy(2.6),W-2*sx,hy(.2)-hy(2.6),'#cfd3d4',Math.max(3,Math.round(Lw/1)));
          g.fillStyle='#d83a2e'; g.font='bold '+Math.round(1.05*sy)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
          g.fillText('PLAVÁREŇ', W/2, hy(Math.min(topM-1.4,7.6)), W-.6*sx);
          return;
        }
        if(nx<-.7){                                                                  // zadná (západná) stena: dvere, žalúzie
          for(const f of [.3,.72]) if(Lw>7){ const u=f*Lw; g.fillStyle='#5e3b2e'; g.fillRect((u-.95)*sx,hy(2.6),1.9*sx,hy(0)-hy(2.6));
            g.fillStyle='#2f3437'; g.fillRect((u-.75)*sx,hy(2.35),.6*sx,.5*sy); g.fillRect((u+.15)*sx,hy(2.35),.6*sx,.5*sy); g.fillStyle='rgba(0,0,0,.4)'; g.fillRect(u*sx-1,hy(2.6),2,hy(0)-hy(2.6)); }
          for(const f of [.48,.9]) if(Lw>7){ const u=f*Lw; g.fillStyle='#62402f'; g.fillRect((u-.55)*sx,hy(2.5),1.1*sx,1*sy); }
        } else if(nz<-.7 && Lw>8){                                                    // severná stena: veľké okenné pole a úzke okná
          const u0=.12*Lw, u1=Math.min(.42*Lw,u0+14);
          g.fillStyle='#9aa2a6'; g.fillRect(u0*sx-3,hy(8.6)-3,(u1-u0)*sx+6,hy(4.4)-hy(8.6)+6);
          glassRect(g,u0*sx,hy(8.6),(u1-u0)*sx,hy(4.4)-hy(8.6),'#8b9397',Math.round((u1-u0)/1.4));
          for(let u=u1+2.2; u<Lw-1.2; u+=2.6){ g.fillStyle='#8b9397'; g.fillRect((u-.45)*sx-2,hy(7.8)-2,.9*sx+4,hy(5.2)-hy(7.8)+4); glassRect(g,(u-.45)*sx,hy(7.8),.9*sx,hy(5.2)-hy(7.8),'#8b9397',1); }
          for(let u=1.5; u<Lw-1; u+=3.1){ glassRect(g,(u-.8)*sx,hy(2.8),1.6*sx,hy(1.2)-hy(2.8),'#cfd3d4',2); }
        } else if(Lw>5){
          for(let u=2; u<Lw-1.2; u+=3){ glassRect(g,(u-.6)*sx,hy(7.5),1.2*sx,hy(5.6)-hy(7.5),'#8b9397',1); }
        }
        if(topM>6) for(let u=.8; u<Lw-.4; u+=1.6){ g.fillStyle='#4a3a2a'; g.fillRect((u-.15)*sx,hy(topM-.6),.3*sx,.3*sy); }   // malé vetracie otvory
      });
    }
    // strecha: hala a veža so šikmou hnedou obrubou, ostatné ploché
    let inner=null, outer=null;
    if(L.rim){ inner=insetPolygon(L.p, L.role==='tower'? .9 : 1.2); outer=insetPolygon(L.p,-.25); }
    if(inner && outer){ slopedRim(outer,inner,wallTop,L.top,L.role==="tower"? 0x4f3326 : 0x5a3a2a); flatRoof(inner,L.top-.05,0x6d6862); }
    else { if(L.rim) slopedRim(L.p,L.p,wallTop,L.top,0x5a3a2a); flatRoof(L.p,L.top,0x77726b); }
  }
  // schody pred vstupom
  if(ent){ const a=ent.L.p[ent.i], c=ent.L.p[(ent.i+1)%ent.L.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z), nx=(c.z-a.z)/Le, nz=-(c.x-a.x)/Le;
    const mx=(a.x+c.x)/2, mz=(a.z+c.z)/2, gy=groundH(mx+nx*2,mz+nz*2), stone=new THREE.MeshLambertMaterial({ color:0xb4b0a8 });
    for(let k=0;k<3;k++){ const d=2.4-k*.7, s=new THREE.Mesh(new THREE.BoxGeometry(Le+1.2,.5,d),stone);
      s.position.set(mx+nx*d/2, gy-.25+(k+1)*.17, mz+nz*d/2); s.rotation.y=Math.atan2(nx,nz); s.receiveShadow=true; scene.add(s); } }
  // anténa na veži
  if(tower){ const mast=new THREE.Mesh(new THREE.CylinderGeometry(.04,.06,4,6), new THREE.MeshLambertMaterial({ color:0x3b3b3b }));
    mast.position.set(tower.cx+1.5, tower.top+2, tower.cz); scene.add(mast); }
  // hrdzavé potrubie vzduchotechniky: zo steny vo výške poschodia oblúkom dolu do zeme (2 skupiny po 3)
  if(ductEdge){ const e=ductEdge, rust=new THREE.MeshLambertMaterial({ color:0x8a4a2a }), R0=1.05, r=.55;
    const th=Math.atan2(-e.nz,e.nx);
    for(const f of [.6,.84]) for(let k=0;k<3;k++){
      const t=Math.min(.97,Math.max(.03,f+(k-1)*1.35/e.Le)), wx=e.c.x+(e.a.x-e.c.x)*t, wz=e.c.z+(e.a.z-e.c.z)*t, gy=groundH(wx+e.nx*R0,wz+e.nz*R0);
      const Hh=Math.min(e.top-.8, gy+7.4)-gy, G=new THREE.Group(); G.position.set(wx,gy,wz); G.rotation.y=th; scene.add(G);
      const tor=new THREE.Mesh(new THREE.TorusGeometry(R0,r,8,12,Math.PI/2),rust); tor.position.set(0,Hh-R0,0); tor.castShadow=true; G.add(tor);
      const cyl=new THREE.Mesh(new THREE.CylinderGeometry(r,r,Hh-R0+.3,12),rust); cyl.position.set(R0,(Hh-R0+.3)/2-.3,0); cyl.castShadow=true; G.add(cyl); }
  }
}

// Vežiaky pri Tureckom rade: 14 podlaží na stĺpoch; z cesty okenná stena s okrovým poľom, severný štít s modrými
// loggiami a lososovými parapetmi, zadná žltá stena s pásom lodžií, nad prízemím tmavá doska
function buildTowerBlocks(){
  for(const b of WORLD.buildings){ if(!b.vez) continue;
    const o=footprintOBB(b.pts,b.area); if(!o) continue; b.obb=o;
    const vx=-o.uz, vz=o.ux, P=(u,v)=>({ x:o.cx+o.ux*u+vx*v, z:o.cz+o.uz*u+vz*v });
    const C=[P(-o.a,-o.b),P(o.a,-o.b),P(o.a,o.b),P(-o.a,o.b)];
    let g=1e9; for(const p of C) g=Math.min(g,groundH(p.x,p.z));
    const yG=g+3.8, top=g+Math.min(b.lid? b.lid.h-2.5 : 44, 45), n=Math.max(8,Math.round((top-1-yG)/2.8)), fh=(top-1-yG)/n;
    b.yT=top; b.yG=yG;
    // steny s normálou von; okenná = dlhá stena najviac na západ (k ceste), lodžiová = oproti, modrý štít = kratšia na sever
    const faces=[]; for(let i=0;i<4;i++){ let a=C[i], c=C[(i+1)%4]; const L=Math.hypot(c.x-a.x,c.z-a.z);
      let nx=(c.z-a.z)/L, nz=-(c.x-a.x)/L; if(nx*((a.x+c.x)/2-o.cx)+nz*((a.z+c.z)/2-o.cz)<0){ const t=a; a=c; c=t; nx=-nx; nz=-nz; }
      faces.push({ a, c, L, nx, nz }); }
    const longF=faces.filter(f=>f.L>=Math.max(...faces.map(q=>q.L))-.1), shortF=faces.filter(f=>!longF.includes(f));
    const winF=longF.reduce((m,f)=>f.nx<m.nx? f : m), blueF=shortF.length? shortF.reduce((m,f)=>f.nz<m.nz? f : m) : null;
    const F=k=>yG+k*fh;
    for(const f of faces){
      const kind= f===winF? 'win' : longF.includes(f)? 'loggia' : f===blueF? 'blue' : 'end';
      facadeWall(f.a,f.c,yG,top,20,(gc,W,H,sx,R,sy,Lw)=>{
        const fy=k=>R(F(k));
        facPlaster(gc,W,H, kind==='win'? '#ece5d2' : kind==='blue'? '#e9e6df' : '#e5c552');
        if(kind==='win'){
          gc.fillStyle='#dcb767'; gc.fillRect(.55*sx,fy(n-3),.62*W,fy(0)-fy(n-3));                     // okrové pole
          gc.fillStyle='#7c8ea2'; gc.fillRect(0,0,.55*sx,H);                                             // modrosivý roh
          const nw=Math.max(3,Math.round((Lw-1)/3.3));
          for(let k=0;k<n;k++) for(let j=0;j<nw;j++){ const u=.8+(j+.5)*(Lw-1)/nw, y0=F(k)+.85;
            gc.fillStyle='#f4f2ee'; gc.fillRect((u-.65)*sx-2,R(y0+1.35)-2,1.3*sx+4,1.35*sy+4);
            glassRect(gc,(u-.65)*sx,R(y0+1.35),1.3*sx,1.35*sy,'#f4f2ee',2); }
        } else if(kind==='blue'){
          gc.fillStyle='#7c8ea2'; gc.fillRect(0,0,.7*sx,H); gc.fillRect(W-.7*sx,0,.7*sx,H);
          for(let k=0;k<n;k++){ const y0=F(k);
            gc.fillStyle='#3f5f8f'; gc.fillRect(.7*sx,R(y0+fh),W-1.4*sx,fh*sy);                           // tieň lodžie / modré rámy
            for(let u=1.2; u<Lw-1; u+=1.5){ gc.fillStyle= (k+Math.round(u))%3? '#f1efe9' : '#9fb3c8'; gc.fillRect((u-.55)*sx,R(y0+fh-.25),1.1*sx,(fh-1.3)*sy); }
            gc.fillStyle='#d4705a'; gc.fillRect(.7*sx,R(y0+1.05),W-1.4*sx,.85*sy);                        // lososový parapet
            gc.fillStyle='rgba(0,0,0,.25)'; gc.fillRect(.7*sx,R(y0+.2),W-1.4*sx,2); }
        } else if(kind==='loggia'){
          const u0=.2*Lw, u1=.8*Lw;
          for(let k=0;k<n;k++){ const y0=F(k);
            gc.fillStyle='#8f7a4c'; gc.fillRect(u0*sx,R(y0+fh),(u1-u0)*sx,fh*sy);                         // hĺbka lodžie
            for(let u=u0+.9; u<u1-.6; u+=1.6){ const y1=y0+fh-.3; glassRect(gc,(u-.6)*sx,R(y1),1.2*sx,(fh-1.4)*sy,'#f3f1ec',2); }
            gc.fillStyle='#e2b244'; gc.fillRect(u0*sx,R(y0+1.1),(u1-u0)*sx,.95*sy);                       // parapet
            gc.fillStyle='rgba(0,0,0,.3)'; gc.fillRect(u0*sx,R(y0+.15),(u1-u0)*sx,2); }
          gc.fillStyle='rgba(0,0,0,.18)'; gc.fillRect(u0*sx-2,0,3,H); gc.fillRect(u1*sx,0,3,H);
        } else {
          for(let k=0;k<n;k++) glassRect(gc,(Lw/2-.5)*sx,R(F(k)+2),1*sx,1.1*sy,'#f4f2ee',1);
        }
        gc.fillStyle='#5d5f5c'; gc.fillRect(0,R(yG+.75),W,.75*sy);                                     // doska nad prízemím
        gc.fillStyle='#d9d7d0'; gc.fillRect(0,0,W,.35*sy);                                              // atika
      });
    }
    const conc=new THREE.MeshLambertMaterial({ color:0x8f908c }), Y=new THREE.MeshLambertMaterial({ color:0xe0bf4e });
    const rot=Math.atan2(-o.uz,o.ux);
    const box=(w,h,d,u,v,y,mat)=>{ const p=P(u,v), m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(p.x,y+h/2,p.z); m.rotation.y=rot; m.castShadow=true; m.receiveShadow=true; scene.add(m); return m; };
    box(2*o.a-3,yG-g+.5,2*o.b-3,0,0,g-.5,Y);                       // ustúpené prízemie
    box(2*o.a,.5,2*o.b,0,0,yG-.5,conc);                            // podhľad dosky
    for(let u=-o.a+1.2; u<=o.a-1.1; u+=(2*o.a-2.4)/Math.max(1,Math.round((2*o.a-2.4)/5.5))) for(const v of [-o.b+.9,o.b-.9]) box(.75,yG-g+.5,.75,u,v,g-.5,conc);   // stĺpy
    flatRoof(C,top,0x7b7873);
    box(4.5,2.6,3.5,o.a*.3,0,top,new THREE.MeshLambertMaterial({ color:0xd9d6cf }));   // strojovňa výťahu
    const mast=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,5,6), new THREE.MeshLambertMaterial({ color:0x4a4a4a }));
    const mp=P(o.a*.3,1); mast.position.set(mp.x,top+2.6+2.5,mp.z); scene.add(mast);
  }
}

// Reklamný stožiar pred Tescom (modrá priehradová konštrukcia, tabuľa TESCO s lampami, 0–24, čerpacia stanica)
function buildTescoPylon(){
  const seed={ x:-95, z:-718 };                                   // trávnatý ostrovček pri vjazde z Tureckého radu
  if(!WORLD.pois || !WORLD.pois.some(p=>/tesco/i.test(p.name||''))) return;
  const clear=(x,z)=>{ const out=[]; WORLD.roadGrid.query(x,z,out); let m=1e9, seg=null;
    for(const s of out){ const c=segClosest(x,z,s.ax,s.az,s.bx,s.bz), d=c.d-s.hw; if(d<m){ m=d; seg=s; } } return { d:m, seg }; };
  let best=null;
  for(let dx=-10;dx<=10;dx+=.5) for(let dz=-10;dz<=10;dz+=.5){ const x=seed.x+dx, z=seed.z+dz, c=clear(x,z);
    const sc=Math.min(c.d,4)-Math.hypot(dx,dz)*.08; if(!best || sc>best.sc) best={ x, z, sc, seg:c.seg }; }
  const { x, z }=best, gy=groundH(x,z);
  // tabule kolmo na Turecký rad (čitateľné z oboch smerov jazdy)
  let rd=null, rdD=1e9; { const out=[]; WORLD.roadGrid.query(x,z,out); for(const s of out){ if(s.rank===undefined || !/Tureck/.test(s.name||'')) continue; const c=segClosest(x,z,s.ax,s.az,s.bx,s.bz); if(c.d<rdD){ rdD=c.d; rd=s; } } }
  if(!rd) rd=best.seg; const L=Math.hypot(rd.bx-rd.ax,rd.bz-rd.az)||1, tx=(rd.bx-rd.ax)/L, tz=(rd.bz-rd.az)/L;
  const G=new THREE.Group(); G.position.set(x,gy,z); G.rotation.y=Math.atan2(tx,tz); scene.add(G);   // lokálne +z = smer cesty
  const blue=new THREE.MeshLambertMaterial({ color:0x1f4fa8 }), steel=new THREE.MeshLambertMaterial({ color:0x2b3d5a });
  const bar=(p,q,r,mat)=>{ const d=new THREE.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]), l=d.length(), m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,l,6),mat);
    m.position.set((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()); m.castShadow=true; G.add(m); };
  const H=13.2, s=.75, legs=[[-s,-s],[s,-s],[s,s],[-s,s]];
  for(const [a,b] of legs) bar([a,-.3,b],[a,H,b],.11,blue);
  for(let y=0;y<H-.5;y+=1.6) for(let i=0;i<4;i++){ const [a,b]=legs[i], [c,d]=legs[(i+1)%4];
    bar([a,y,b],[c,y+1.6,d],.04,blue); bar([a,y+1.6,b],[c,y+1.6,d],.04,blue); }
  const sign=(w,h,draw)=>{ const cv=texCanvas(Math.round(w*90),Math.round(h*90),(g,W,Hc)=>draw(g,W,Hc)); const t=new THREE.CanvasTexture(cv); t.anisotropy=4;
    const fm=new THREE.MeshLambertMaterial({ map:t }), sm=new THREE.MeshLambertMaterial({ color:0xdedede }); return [sm,sm,sm,sm,fm,fm]; };
  // hlavná tabuľa
  const board=new THREE.Mesh(new THREE.BoxGeometry(6.4,3.2,.35), sign(6.4,3.2,(g,W,Hc)=>{
    g.fillStyle='#fbfbfb'; g.fillRect(0,0,W,Hc); g.fillStyle='#d8d8d8'; g.fillRect(0,0,W,6); g.fillRect(0,Hc-6,W,6);
    g.fillStyle='#e2231a'; g.font='bold '+Math.round(Hc*.42)+'px Arial Black, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText('TESCO', W/2, Hc*.42, W*.86);
    g.fillStyle='#0a4ea2'; for(let k=0;k<5;k++) g.fillRect(W*(.12+k*.155),Hc*.72,W*.13,Hc*.06); }));
  board.position.set(0,H+2.3,0); board.rotation.y=Math.PI/2; board.castShadow=true; G.add(board);
  const under=new THREE.Mesh(new THREE.BoxGeometry(.3,.8,5.6),steel); under.position.set(0,H+.35,0); G.add(under);   // nosník pod tabuľou
  for(const sd of [-1,1]) for(let k=-2;k<=2;k++){                                                                 // lampy na ramenách
    bar([0,H+3.9,k*1.3],[sd*1.1,H+4.25,k*1.3],.03,steel);
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.3,.12,.22),steel); lamp.position.set(sd*1.15,H+4.22,k*1.3); G.add(lamp); }
  const nonstop=new THREE.Mesh(new THREE.BoxGeometry(3,1,.4), sign(3,1,(g,W,Hc)=>{
    g.fillStyle='#d1202a'; g.fillRect(0,0,W,Hc); g.fillStyle='#fff'; g.font='bold '+Math.round(Hc*.62)+'px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText('0 - 24', W/2, Hc*.53); }));
  nonstop.position.set(0,H-1.6,0); nonstop.rotation.y=Math.PI/2; G.add(nonstop);
  const fuel=new THREE.Mesh(new THREE.BoxGeometry(1.9,2,.3), sign(1.9,2,(g,W,Hc)=>{
    g.fillStyle='#f4f4f4'; g.fillRect(0,0,W,Hc); g.fillStyle='#1c58a8'; g.beginPath(); g.arc(W/2,Hc/2,W*.42,0,Math.PI*2); g.fill();
    g.fillStyle='#fff'; g.fillRect(W*.36,Hc*.3,W*.2,Hc*.42); g.fillRect(W*.33,Hc*.7,W*.26,Hc*.05);       // stojan
    g.fillStyle='#1c58a8'; g.fillRect(W*.39,Hc*.34,W*.14,Hc*.1);
    g.strokeStyle='#fff'; g.lineWidth=W*.03; g.beginPath(); g.moveTo(W*.56,Hc*.38); g.lineTo(W*.64,Hc*.42); g.lineTo(W*.64,Hc*.62); g.stroke(); }));
  fuel.position.set(0,H-4.6,0); fuel.rotation.y=Math.PI/2; G.add(fuel);
  const base=new THREE.Mesh(new THREE.BoxGeometry(2.4,.25,2.4),new THREE.MeshLambertMaterial({ color:0xa8a6a0 })); base.position.y=.05; base.receiveShadow=true; G.add(base);
  const pb={ pts:[[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]].map(([a,b])=>({ x:x+a, z:z+b })), cx:x, cz:z, area:4.8, levels:0, type:'pylon', noRender:true, id:-7900, rad:2 };
  WORLD.buildings.push(pb); WORLD.bldGrid.add(x,z,pb);
}
// Poliklinika (nemocnica na kopci): krídla s pásovými oknami a béžovými parapetnými panelmi (klimatizácie),
// južné konce krídel ako biele veže so stĺpcom okien, medzi nimi nižší stred z vlnitého plechu s hrdzavými šmuhami,
// dole presklený parter a markíza s nápisom POLIKLINIKA, na streche antény
function buildPoliklinika(){
  const b=WORLD.buildings.find(q=>q.poli); if(!b || !b.poliParts) return;
  const parts=b.poliParts.filter(L=>L.area>15).map(L=>{ let p=rdp(L.pts.concat([L.pts[0]]),.5); p.pop(); if(p.length<3 || polyArea(p)<=0) p=L.pts; return { ...L, p }; });
  if(!parts.length) return;
  let g0=1e9; for(const L of parts) for(const q of L.p) g0=Math.min(g0,groundH(q.x,q.z));
  const big=parts.filter(L=>L.area>150), cx=big.reduce((s,L)=>s+L.cx*L.area,0)/big.reduce((s,L)=>s+L.area,0), cz=big.reduce((s,L)=>s+L.cz*L.area,0)/big.reduce((s,L)=>s+L.area,0);
  // predok = smer k najbližšej zastávke „Poliklinika“ (parkovisko), inak na juh
  let fx=0, fz=1; { let bd=1e9; for(const s of WORLD.busStops||[]) if(/poliklin/i.test(s.name||'')){ const d=Math.hypot(s.x-cx,s.z-cz); if(d<bd){ bd=d; fx=s.x-cx; fz=s.z-cz; } }
    const l=Math.hypot(fx,fz)||1; fx/=l; fz/=l; }
  const dep=p=>(p.x-cx)*fx+(p.z-cz)*fz; let dMax=-1e9; for(const L of parts) for(const q of L.p) dMax=Math.max(dMax,dep(q));
  // stredná časť vpredu = najnižšia veľká časť, ktorej predná hrana je pri dMax
  const mid=big.filter(L=>L.p.some(q=>dep(q)>dMax-6)).reduce((m,L)=>!m || L.h<m.h? L : m, null);
  for(const L of parts){ L.top=g0+L.h; L.role= L===mid? 'mid' : L.area<60? 'white' : 'wing'; }
  b.yT=Math.max(...parts.map(L=>L.top)); b.yG=g0+4.5; b.obb=footprintOBB(b.pts,b.area);
  const inside=(x,z,self)=>{ for(const L of parts) if(L!==self && pointInPoly(x,z,L.p)) return L; return null; };
  const WHITE_D=dMax-13;                                         // biele veže: posledných ~13 m krídel vpredu
  let midFront=null;
  for(const L of parts){
    for(let i=0;i<L.p.length;i++){
      const a=L.p[i], c=L.p[(i+1)%L.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<.4) continue;
      const nx=(c.z-a.z)/Le, nz=-(c.x-a.x)/Le, mx=(a.x+c.x)/2+nx*.6, mz=(a.z+c.z)/2+nz*.6, nb=inside(mx,mz,L);
      if(nb && nb.top>=L.top-.3) continue;
      const gb=Math.min(groundH(a.x,a.z),groundH(c.x,c.z)), yb= nb? nb.top-.2 : gb-.6, front=nx*fx+nz*fz;
      if(L.role==='mid' && front>.7 && (!midFront || Le>midFront.Le)) midFront={ a, c, Le, nx, nz, gb };
      facadeWall(a,c,yb,L.top,14,(g,W,H,sx,R,sy,Lw)=>{
        const hy=m=>R(gb+m), topM=L.top-gb, P=u=>({ x:c.x+(a.x-c.x)*u/Lw, z:c.z+(a.z-c.z)*u/Lw });   // u od ľavého okraja (koniec c)
        const n=Math.max(4,Math.round((topM-4.6-1.2)/3.5)), fh=(topM-4.6-1.2)/n, F=k=>4.6+k*fh;
        // parter: presklený (vpredu obchody) / omietka
        g.fillStyle='#d6d1c6'; g.fillRect(0,hy(4.6),W,H-hy(4.6));
        if(L.role==='mid'){
          g.fillStyle='#9ea3a6'; g.fillRect(0,0,W,hy(4.6));                                          // vlnitý plech
          for(let x=0;x<W;x+=Math.max(2,.16*sx)){ g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(x,0,1,hy(4.6)); }
          for(let k=0;k<Lw/3;k++){ const x=Math.random()*W, w=(.3+Math.random()*.8)*sx, y=Math.random()*hy(8); const gr=g.createLinearGradient(0,y,0,y+hy(4.6)*.6);
            gr.addColorStop(0,'rgba(150,80,40,.0)'); gr.addColorStop(.2,'rgba(150,80,40,.35)'); gr.addColorStop(1,'rgba(150,80,40,0)'); g.fillStyle=gr; g.fillRect(x,y,w,hy(4.6)*.6); }
          if(front<.7){ for(let k=0;k<n;k++){ const y=F(k); g.fillStyle='#3b4247'; g.fillRect(.15*Lw*sx,hy(y+fh-.4),Math.min(3,Lw*.3)*sx,(fh-1.4)*sy);   // lodžie/balkóny schodiska
            g.fillStyle='#e4e4e0'; g.fillRect(.15*Lw*sx,hy(y+1.1),Math.min(3,Lw*.3)*sx,.12*sy); } }
        } else for(let u=0;u<Lw;u+=.5){ const q=P(u+.25), white= L.role==='white' || dep(q)>WHITE_D;
          if(!white){                                                                                  // pásové okná
            for(let k=0;k<n;k++){ const y=F(k);
              g.fillStyle='#d9cfb4'; g.fillRect(u*sx,hy(y+1.25),.5*sx+1,1.25*sy);                       // parapetný panel
              g.fillStyle='rgba(0,0,0,.15)'; g.fillRect(u*sx,hy(y+1.25),.5*sx+1,1);
              g.fillStyle='#d0c6ab'; g.fillRect(u*sx,hy(y+fh),.5*sx+1,(fh-1.25-1.7)*sy);                // nadokenný panel
              const hs=(Math.floor(u/1.25)*31+k*17)%11, gl=hs<2? '#e9e9e4' : hs<4? '#5a6a75' : '#3c4a55';
              g.fillStyle=gl; g.fillRect(u*sx,hy(y+1.25+1.7),.5*sx+1,1.7*sy);
              g.fillStyle='#f2f2ef'; if(Math.abs(u/1.25-Math.round(u/1.25))<.21) g.fillRect(u*sx,hy(y+1.25+1.7),2,1.7*sy);
              if((Math.floor(u)*13+k*7)%19===0){ g.fillStyle='#f0f0ee'; g.fillRect(u*sx,hy(y+1.15),.45*sx,.35*sy); }   // klimatizácia
            }
          } else { g.fillStyle='#e3e5e6'; g.fillRect(u*sx,0,.5*sx+1,hy(4.6));
            g.fillStyle='rgba(0,0,0,.05)'; if(Math.round(u*2)%6===0) g.fillRect(u*sx,0,1,hy(4.6)); }
        }
        // biele veže vpredu: stĺpec okien uprostred čela
        if(L.role!=='mid' && front>.7 && Lw>6){ const uc=Lw/2;
          for(let k=0;k<n;k++){ const y=F(k); g.fillStyle='#c9cbcc'; g.fillRect((uc-1.1)*sx-3,hy(y+fh-.5)-3,2.2*sx+6,(fh-1.1)*sy+6);
            glassRect(g,(uc-1.1)*sx,hy(y+fh-.5),2.2*sx,(fh-1.1)*sy,'#eef0f0',2); } }
        // parter
        if(front>.7){ g.fillStyle='#bdb8ad'; g.fillRect(0,hy(4.6),W,hy(0)-hy(4.6));
          for(let u=.4;u<Lw-1;u+=3.2) glassRect(g,u*sx,hy(3.6),2.8*sx,3.4*sy,'#e0e2e2',3); }
        else { g.fillStyle='#cbc5b6'; g.fillRect(0,hy(4.6),W,hy(0)-hy(4.6)); for(let u=1;u<Lw-1;u+=2.6) glassRect(g,u*sx,hy(3.4),1.6*sx,1.5*sy,'#eeeeea',2); }
        g.fillStyle='#cfd0cc'; g.fillRect(0,0,W,.4*sy);                                               // atika
      });
    }
    flatRoof(L.p,L.top,0x7c7a76);
  }
  // markíza s nápisom POLIKLINIKA a presklený vstup
  if(midFront){ const e=midFront, w=Math.min(e.Le+4,24), mx=(e.a.x+e.c.x)/2, mz=(e.a.z+e.c.z)/2, gy=e.gb;
    const G=new THREE.Group(); G.position.set(mx,gy,mz); G.rotation.y=Math.atan2(e.nx,e.nz); scene.add(G);   // lokálne +z = von
    const cv=texCanvas(1024,96,(g,W,Hc)=>{ g.fillStyle='#ecebe6'; g.fillRect(0,0,W,Hc); g.fillStyle='#4f97c9'; g.font='bold 60px Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('POLIKLINIKA',W*.38,Hc*.55); });
    const t=new THREE.CanvasTexture(cv), pl=new THREE.MeshLambertMaterial({ color:0xecebe6 }), sm=new THREE.MeshLambertMaterial({ map:t });
    const can=new THREE.Mesh(new THREE.BoxGeometry(w,1.3,3.2),[pl,pl,pl,pl,sm,pl]); can.position.set(0,4.5,1.6); can.castShadow=true; G.add(can);
    const gcv=texCanvas(512,160,g=>{ glassRect(g,0,0,512,160,'#c9ccce',8); g.fillStyle='rgba(30,35,40,.35)'; g.fillRect(0,40,512,120); });
    const gl=new THREE.Mesh(new THREE.BoxGeometry(Math.min(w-4,10),3.6,.3),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(gcv) })); gl.position.set(0,1.8,.2); G.add(gl);
    for(const s of [-1,1]){ const col=new THREE.Mesh(new THREE.BoxGeometry(.5,3.9,.5),pl); col.position.set(s*(w/2-.6),1.95,2.9); G.add(col); }
  }
  // antény na streche
  const mm=new THREE.MeshLambertMaterial({ color:0x8a8c8e });
  for(const L of big) for(let k=0;k<2;k++){ const q=L.p[(k*3+1)%L.p.length], ix=L.cx-q.x, iz=L.cz-q.z, il=Math.hypot(ix,iz)||1;
    const m=new THREE.Mesh(new THREE.CylinderGeometry(.06,.08,4+k*2,6),mm); m.position.set(q.x+ix/il*2.5,L.top+2+k,q.z+iz/il*2.5); scene.add(m); }
}
// Dom kultúry Družba (Námestie hrdinov): časti z LLS – presklená hala nad ustúpeným betónovým prízemím s nápisom,
// betónová javisková veža s mriežkou okienok, nižšie presklené krídla, široké schodisko k námestiu
function buildDruzba(){
  const bs=WORLD.buildings.filter(b=>b.druzba); if(!bs.length) return;
  const parts=bs.map(b=>({ b, p:b.pts, h:b.lid? b.lid.h : 4.7, area:b.area, cx:b.cx, cz:b.cz }));
  let g0=1e9; for(const L of parts) for(const q of L.p) g0=Math.min(g0,groundH(q.x,q.z));
  const fly=parts.reduce((m,L)=>L.h>m.h? L : m), rest=parts.filter(L=>L!==fly), hall=rest.length? rest.reduce((m,L)=>L.area>m.area? L : m) : fly;
  for(const L of parts){ L.role= L===fly? 'fly' : L===hall? 'hall' : L.h<6? 'low' : 'wing'; L.top=g0+L.h; L.b.yT=L.top; L.b.yG=g0+4.2; L.b.obb=footprintOBB(L.p,L.area); }
  const sq=WORLD.squareC || { x:hall.cx-40, z:hall.cz+40 };        // námestie (stred pamätníka)
  const inside=(x,z,self)=>{ for(const L of parts) if(L!==self && pointInPoly(x,z,L.p)) return L; return null; };
  let front=null;
  for(const L of parts){
    for(let i=0;i<L.p.length;i++){
      const a=L.p[i], c=L.p[(i+1)%L.p.length], Le=Math.hypot(c.x-a.x,c.z-a.z); if(Le<.4) continue;
      const nx=(c.z-a.z)/Le, nz=-(c.x-a.x)/Le, mx=(a.x+c.x)/2, mz=(a.z+c.z)/2, nb=inside(mx+nx*.6,mz+nz*.6,L);
      if(nb && nb.top>=L.top-.3) continue;
      const gb=Math.min(groundH(a.x,a.z),groundH(c.x,c.z)), yb= nb? nb.top-.2 : gb-.6;
      const sl=Math.hypot(sq.x-mx,sq.z-mz)||1, toSq=(nx*(sq.x-mx)+nz*(sq.z-mz))/sl, isFront= L===hall && toSq>.55 && Le>8;
      if(isFront && (!front || Le>front.Le)) front={ a, c, Le, nx, nz, gb };
      facadeWall(a,c,yb,L.top,16,(g,W,H,sx,R,sy,Lw)=>{
        const hy=m=>R(gb+m), topM=L.top-gb;
        if(L.role==='fly' || L.role==='low'){                                       // betón so šmuhami
          facPlaster(g,W,H,'#b3aea3');
          for(let k=0;k<Lw/2;k++){ const x=Math.random()*W, gr=g.createLinearGradient(0,0,0,H); gr.addColorStop(0,'rgba(60,55,50,.18)'); gr.addColorStop(1,'rgba(60,55,50,0)'); g.fillStyle=gr; g.fillRect(x,0,(.2+Math.random()*.6)*sx,H*(.3+Math.random()*.6)); }
          if(L.role==='fly'){ for(let u=1.2; u<Lw-.8; u+=2.2){ for(const y of [topM-2.2,topM-4.6]) if(y>6){ g.fillStyle='#3d4246'; g.fillRect((u-.35)*sx,hy(y+.9),.7*sx,.9*sy); } }
            for(let u=2; u<Lw-1.5; u+=3.4){ g.fillStyle='#4a5157'; g.fillRect((u-.7)*sx,hy(9.5),1.4*sx,1.6*sy); g.fillStyle='rgba(255,255,255,.25)'; g.fillRect((u-.7)*sx,hy(9.5),1.4*sx,3); } }
          g.fillStyle='#9e998e'; g.fillRect(0,0,W,.5*sy); return;
        }
        // presklená hala / krídla: betónové prízemie, pás nad ním, sklo v hliníkových rámoch
        const gTop=L.role==='hall'? 4.2 : 3.6, bTop=gTop+(L.role==='hall'? 1.1 : .6);
        facPlaster(g,W,H,'#b9b5ab');
        g.fillStyle=L.role==='hall'? '#3c3f40' : '#a8a398'; g.fillRect(0,hy(gTop),W,hy(0)-hy(gTop));   // ustúpené tmavé prízemie
        if(L.role==='hall') for(let u=2; u<Lw; u+=6){ g.fillStyle='#a9a49a'; g.fillRect((u-.35)*sx,hy(gTop),.7*sx,hy(0)-hy(gTop)); }   // stĺpy
        if(isFront){ const u0=Lw*.42; glassRect(g,(u0-4)*sx,hy(3),8*sx,3*sy,'#c8cacb',6); }               // vstup
        else if(L.role!=='hall') for(let u=1.5; u<Lw-1; u+=3) { g.fillStyle='#4b5257'; g.fillRect((u-.6)*sx,hy(2.6),1.2*sx,1.2*sy); }
        g.fillStyle='#aaa69c'; g.fillRect(0,hy(bTop),W,hy(gTop)-hy(bTop)); g.fillStyle='rgba(0,0,0,.25)'; g.fillRect(0,hy(gTop),W,3);
        const gt=topM-.9; if(gt>bTop+1){
          const gr=g.createLinearGradient(0,hy(gt),W,hy(bTop)); gr.addColorStop(0,'#7d9198'); gr.addColorStop(.35,'#b8c7cc'); gr.addColorStop(.5,'#6b7f87'); gr.addColorStop(1,'#56666d');
          g.fillStyle=gr; g.fillRect(0,hy(gt),W,hy(bTop)-hy(gt));
          g.fillStyle='rgba(40,48,52,.35)'; for(let u=0;u<Lw;u+=1.6) if(((u*7)|0)%5===0) g.fillRect(u*sx,hy(gt),1.6*sx,hy(bTop)-hy(gt));   // tmavšie tabule
          g.fillStyle='#c9c9c4'; const f=Math.max(2,.09*sx);
          for(let u=0;u<=Lw;u+=1.6) g.fillRect(u*sx-f/2,hy(gt),f,hy(bTop)-hy(gt));
          for(let y=bTop;y<=gt+.01;y+=Math.max(1.5,(gt-bTop)/Math.max(1,Math.round((gt-bTop)/2.1)))) g.fillRect(0,hy(y)-f/2,W,f);
        }
        g.fillStyle='#bdb9b0'; g.fillRect(0,0,W,hy(topM-.9)); g.fillStyle='rgba(0,0,0,.2)'; g.fillRect(0,hy(topM-.9),W,2);
        if(isFront){ const u=Lw*.42, y=gTop+.55;                                                         // nápis: „dom kultúry“ biely, DRUŽBA červené
          g.textBaseline='middle'; g.font='bold '+Math.round(.62*sy)+'px Arial, sans-serif'; g.textAlign='right'; g.fillStyle='#f4f4f2'; g.fillText('dom kultúry', (u-.2)*sx, hy(y));
          g.textAlign='left'; g.fillStyle='#c81e1e'; g.font='bold '+Math.round(.95*sy)+'px Arial Black, Arial, sans-serif'; g.fillText('DRUŽBA', (u+.1)*sx, hy(y)); }
      });
    }
    flatRoof(L.p,L.top,0x6f6c67);
  }
  // široké schodisko pred halou
  if(front){ const e=front, mx=(e.a.x+e.c.x)/2, mz=(e.a.z+e.c.z)/2, stone=new THREE.MeshLambertMaterial({ color:0xc2beb5 });
    for(let k=0;k<5;k++){ const d=5-k*.9, s=new THREE.Mesh(new THREE.BoxGeometry(e.Le+2,.6,d),stone);
      s.position.set(mx+e.nx*d/2, e.gb-.3+(k+1)*.16, mz+e.nz*d/2); s.rotation.y=Math.atan2(e.nx,e.nz); s.receiveShadow=true; scene.add(s); } }
}

// Námestie hrdinov: pamätník (obelisk) na mieste OSM historic=memorial, dláždený kruh so sústrednými pásmi,
// biele kolonády so vstupnými bránami, fontána s plytkým bazénom
function buildSquare(){
  const C0=WORLD.squareC; if(!C0) return;
  const D=WORLD.buildings.find(b=>b.druzba && b.lid && b.lid.h>17) || WORLD.buildings.find(b=>b.druzba);
  const white=new THREE.MeshLambertMaterial({ color:0xeeece6 }), stone=new THREE.MeshLambertMaterial({ color:0xd4d0c6 });
  const free=(x,z,m)=>{ const out=[]; WORLD.roadGrid.query(x,z,out); for(const s of out){ const c=segClosest(x,z,s.ax,s.az,s.bx,s.bz); if(c.d<s.hw+m) return false; }
    const q=[]; WORLD.bldGrid.query(x,z,q); for(const b of q) if(!b.noRender && pointInPoly(x,z,b.pts)) return false; return true; };
  // obelisk
  { const gy=groundH(C0.x,C0.z), base=new THREE.Mesh(new THREE.BoxGeometry(7,.7,7),stone); base.position.set(C0.x,gy+.15,C0.z); base.receiveShadow=true; scene.add(base);
    const b2=new THREE.Mesh(new THREE.BoxGeometry(4.2,.6,4.2),stone); b2.position.set(C0.x,gy+.8,C0.z); scene.add(b2);
    const ob=new THREE.Mesh(new THREE.BoxGeometry(2.4,15,1.3),new THREE.MeshLambertMaterial({ color:0xe2ded4 })); ob.position.set(C0.x,gy+1.1+7.5,C0.z);
    if(D) ob.rotation.y=Math.atan2(D.cx-C0.x,D.cz-C0.z); ob.castShadow=true; scene.add(ob);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(2.7,.5,1.6),stone); cap.position.set(C0.x,gy+16.4,C0.z); cap.rotation.y=ob.rotation.y; scene.add(cap);
    const pb={ pts:[[-3.5,-3.5],[3.5,-3.5],[3.5,3.5],[-3.5,3.5]].map(([a,b])=>({ x:C0.x+a, z:C0.z+b })), cx:C0.x, cz:C0.z, area:49, levels:0, type:'pylon', noRender:true, id:-7901, rad:5 };
    WORLD.buildings.push(pb); WORLD.bldGrid.add(C0.x,C0.z,pb); }
  // smer: od Družby cez pamätník na námestie (kruh leží na druhej strane pamätníka než Družba)
  let fx=-.7, fz=.7; if(D){ fx=C0.x-D.cx; fz=C0.z-D.cz; const l=Math.hypot(fx,fz)||1; fx/=l; fz/=l; }
  const rx=-fz, rz=fx, C={ x:C0.x+fx*30, z:C0.z+fz*30 }, R=17;
  // dláždený kruh: sústredné pásy a lúče (vrcholy kopírujú terén)
  { const cv=texCanvas(1024,1024,(g,W)=>{ const c=W/2; g.fillStyle='#cfccc4'; g.fillRect(0,0,W,W);
      for(const [r,col] of [[1,'#b9b5ac'],[.86,'#d8d5ce'],[.72,'#a9a59c'],[.6,'#d6d3cb'],[.46,'#b3afa6'],[.32,'#dcd9d2'],[.2,'#aaa69e'],[.08,'#d9d6cf']]){ g.fillStyle=col; g.beginPath(); g.arc(c,c,c*r,0,Math.PI*2); g.fill(); }
      g.strokeStyle='rgba(90,88,84,.5)'; g.lineWidth=5; for(let k=0;k<4;k++){ const a=k*Math.PI/2+Math.PI/4; g.beginPath(); g.moveTo(c+Math.cos(a)*c*.2,c+Math.sin(a)*c*.2); g.lineTo(c+Math.cos(a)*c,c+Math.sin(a)*c); g.stroke(); }
      for(let i=0;i<9000;i++){ g.fillStyle=Math.random()<.5?'rgba(0,0,0,.05)':'rgba(255,255,255,.06)'; g.fillRect(Math.random()*W,Math.random()*W,3,3); } });
    const geo=new THREE.RingGeometry(.01,R,72,10), P=geo.attributes.position;
    for(let i=0;i<P.count;i++){ const x=C.x+P.getX(i), z=C.z-P.getY(i); P.setXYZ(i,x,groundH(x,z)+.08,z); }
    geo.computeVertexNormals(); const nA=geo.attributes.normal; for(let i=0;i<nA.count;i++) if(nA.getY(i)<0) nA.setXYZ(i,-nA.getX(i),-nA.getY(i),-nA.getZ(i));
    const tex=new THREE.CanvasTexture(cv); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ map:tex, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2 })); m.receiveShadow=true; scene.add(m);
    // obrubník kruhu (svetlý prstenec)
    const ring=new THREE.RingGeometry(R,R+1.4,72,1), RP=ring.attributes.position;
    for(let i=0;i<RP.count;i++){ const x=C.x+RP.getX(i), z=C.z-RP.getY(i); RP.setXYZ(i,x,groundH(x,z)+.09,z); }
    ring.computeVertexNormals(); scene.add(new THREE.Mesh(ring,new THREE.MeshLambertMaterial({ color:0xe4e1da, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2 }))); }
  // kolonády: biele hranolové stĺpy s trámom, na koncoch vyššie brány
  const colonnade=(ax,az,bx,bz)=>{ const L=Math.hypot(bx-ax,bz-az), ux=(bx-ax)/L, uz=(bz-az)/L, n=Math.max(2,Math.round(L/5)), pts=[];
    for(let k=0;k<=n;k++){ const x=ax+ux*L*k/n, z=az+uz*L*k/n; pts.push(free(x,z,1.5)? { x, z, g:groundH(x,z) } : null); }
    for(let k=0;k<pts.length;k++){ const p=pts[k]; if(!p) continue; const gate=k===0||k===pts.length-1, h=gate? 4.6 : 3.4;
      const col=new THREE.Mesh(new THREE.BoxGeometry(.55,h,.55),white); col.position.set(p.x,p.g+h/2,p.z); col.rotation.y=Math.atan2(ux,uz); col.castShadow=true; scene.add(col);
      if(gate){ for(const s of [-1,1]){ const q=new THREE.Mesh(new THREE.BoxGeometry(.55,h,.55),white); q.position.set(p.x+rx*0+(-uz)*s*1.6,p.g+h/2,p.z+ux*s*1.6); q.castShadow=true; scene.add(q); }
        const lin=new THREE.Mesh(new THREE.BoxGeometry(.6,.55,3.8),white); lin.position.set(p.x,p.g+h,p.z); lin.rotation.y=Math.atan2(ux,uz)+Math.PI/2; lin.castShadow=true; scene.add(lin); }
      const q=pts[k+1]; if(q){ const mx=(p.x+q.x)/2, mz=(p.z+q.z)/2, l=Math.hypot(q.x-p.x,q.z-p.z), y=Math.max(p.g,q.g)+3.4;
        const beam=new THREE.Mesh(new THREE.BoxGeometry(.5,.45,l+.5),white); beam.position.set(mx,y,mz); beam.rotation.y=Math.atan2(ux,uz); beam.castShadow=true; scene.add(beam); } } };
  // vľavo za kruhom (kolmo na os) a vpravo pozdĺž osi až k pamätníku
  colonnade(C.x+fx*-20+(-rx)*24, C.z+fz*-20+(-rz)*24, C.x+fx*-20+(-rx)*4, C.z+fz*-20+(-rz)*4);
  colonnade(C.x+fx*12+rx*22, C.z+fz*12+rz*22, C.x-fx*22+rx*22, C.z-fz*22+rz*22);
  // fontána: plytký tmavý bazén s okrajom a dýzami, vedľa kolonády smerom k Družbe
  { const F={ x:C.x-fx*6+rx*34, z:C.z-fz*6+rz*34 };
    if(free(F.x,F.z,6)){ const gy=groundH(F.x,F.z), rot=Math.atan2(fx,fz);
      const rim=new THREE.Mesh(new THREE.BoxGeometry(10,.45,16),stone); rim.position.set(F.x,gy+.1,F.z); rim.rotation.y=rot; rim.receiveShadow=true; scene.add(rim);
      const wat=new THREE.Mesh(new THREE.BoxGeometry(9,.1,15),new THREE.MeshPhongMaterial({ color:0x2e4652, shininess:90, specular:0x8899aa })); wat.position.set(F.x,gy+.31,F.z); wat.rotation.y=rot; scene.add(wat);
      const jetM=new THREE.MeshLambertMaterial({ color:0xdfeef4, transparent:true, opacity:.7 });
      for(let i=-2;i<=2;i++) for(const s of [-1,1]){ const j=new THREE.Mesh(new THREE.CylinderGeometry(.03,.1,1.2,5),jetM), u=i*2.8, v=s*2.6;
        j.position.set(F.x+fx*u+rx*v,gy+.95,F.z+fz*u+rz*v); scene.add(j); }
      const pb={ pts:[[-5,-8],[5,-8],[5,8],[-5,8]].map(([v,u])=>({ x:F.x+fx*u+rx*v, z:F.z+fz*u+rz*v })), cx:F.x, cz:F.z, area:160, levels:0, type:'pylon', noRender:true, id:-7902, rad:10 };
      WORLD.buildings.push(pb); WORLD.bldGrid.add(F.x,F.z,pb); } }
}
// horizont okolia: siluety kopcov z reálneho terénu (LEVICE_HORIZON, tools/horizon.py) v 3 vrstvách podľa vzdialenosti
// (bližšie tmavšie, vzdialené modrejšie – opar), mimo hmly; vrstvy sa posúvajú s kamerou podľa skutočnej vzdialenosti
// (paralaxa); chladiace veže Mochoviec s parou
const HORIZON={ layers:[], puffs:[], t:0 };
function buildHorizon(){
  const H=window.LEVICE_HORIZON; if(!H) return;
  if(camera.far<2400){ camera.far=2400; camera.updateProjectionMatrix(); }
  const sky=new THREE.Color(0xbfd9e8), EX=1.8, NA=H.na, deg=Math.PI/180;   // EX: kopce sú z Levíc nízko, zveličené pre čitateľnosť
  const RAD=[1650,1800,1950], COL=[0x7d9688,0x8ea6b5,0xa5bccb];
  for(let b=2;b>=0;b--){
    const R=RAD[b], top=new THREE.Color(COL[b]), mid=top.clone().lerp(sky,.4), pos=[], col=[], idx=[];
    const yM=-R*Math.tan(.15*deg), yB=-R*Math.tan(2.5*deg);
    for(let i=0;i<=NA;i++){
      const az=(i%NA)*2*Math.PI/NA, x=Math.sin(az)*R, z=-Math.cos(az)*R, a=H.p[b][i%NA]/100;
      const yT=Math.max(yM+.5, R*Math.tan(a*EX*deg)), c=top.clone().lerp(sky,Math.max(0,.18-a*.08));   // vyššie hrebene výraznejšie
      pos.push(x,yT,z, x,yM,z, x,yB,z); col.push(c.r,c.g,c.b, mid.r,mid.g,mid.b, sky.r,sky.g,sky.b);
      if(i<NA){ const k=i*3; idx.push(k,k+1,k+3, k+1,k+4,k+3, k+1,k+2,k+4, k+2,k+5,k+4); }
    }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx);
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({ vertexColors:true, fog:false, side:THREE.DoubleSide }));
    m.frustumCulled=false; scene.add(m); HORIZON.layers.push({ o:m, f:1-R/H.d[b] });
  }
  // chladiace veže (Iterson, 125 m) – pred vrstvou kopcov, v ktorej stoja
  if(H.tw && H.tw.length){
    const Rt=RAD[1]-40,   // 8 veží: štvorica bloku 1+2 a rad bloku 3+4 severnejšie
      D=H.tw.reduce((s,t)=>s+t[1],0)/H.tw.length, grp=new THREE.Group(); scene.add(grp);
    HORIZON.layers.push({ o:grp, f:1-Rt/D });
    const prof=[[48,0],[42,28],[35,62],[31,95],[31.5,112],[33,125]].map(([r,h])=>new THREE.Vector2(r,h));
    const geo=new THREE.LatheGeometry(prof,18), mat=new THREE.MeshBasicMaterial({ color:new THREE.Color(0xd3d6d6).lerp(sky,.42), fog:false });
    const shade=new THREE.MeshBasicMaterial({ color:new THREE.Color(0xb3b8ba).lerp(sky,.42), fog:false, side:THREE.BackSide });
    const pcv=texCanvas(64,64,(g)=>{ const gr=g.createRadialGradient(32,32,2,32,32,31); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.55,'rgba(250,251,252,.75)'); gr.addColorStop(1,'rgba(245,247,250,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); });
    const ptex=new THREE.CanvasTexture(pcv);
    const azM=g=>{ const L=H.tw.filter(t=>(t[3]||0)===g); return L.reduce((s,t)=>s+t[0],0)/L.length; };   // stred skupiny (blok 1+2, blok 3+4)
    for(const [az,d,base,gi] of H.tw){   // v skupine stoja z Levíc takmer za sebou – rozostúpené, aby boli vidieť všetky
      const m=azM(gi||0), s=Rt/d, a=(m+(az-m)*2.4)*deg, x=Math.sin(a)*Rt, z=-Math.cos(a)*Rt, y=Rt*Math.tan(base*EX*deg);
      const t=new THREE.Mesh(geo,mat); t.position.set(x,y,z); t.scale.set(s*1.5,s*EX*1.3,s*1.5); t.frustumCulled=false; grp.add(t);
      const ti=new THREE.Mesh(geo,shade); ti.position.copy(t.position); ti.scale.copy(t.scale); ti.frustumCulled=false; grp.add(ti);   // vnútro (tmavšie)
      const topY=y+125*s*EX*1.3;
      for(let k=0;k<7;k++){   // para: obláčiky stúpajú a rozplývajú sa
        const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:ptex, fog:false, transparent:true, depthWrite:false }));
        sp.userData={ x, y:topY, z, s, ph:k/7+Math.random()*.05, w:.8+Math.random()*.4 }; sp.frustumCulled=false; grp.add(sp); HORIZON.puffs.push(sp);
      }
    }
  }
}
function updateHorizon(dt){
  if(!HORIZON.layers.length) return;
  const c=camera.position; HORIZON.t+=dt;
  for(const L of HORIZON.layers) L.o.position.set(c.x*L.f, c.y, c.z*L.f);
  for(const sp of HORIZON.puffs){ const u=sp.userData, k=(HORIZON.t*.035*u.w+u.ph)%1, S=u.s;   // životnosť obláčika 0…1
    sp.position.set(u.x+k*k*380*S, u.y+k*330*S*1.4, u.z+k*k*130*S);   // stúpa a vietor ho unáša na východ
    const sz=(70+230*k)*S; sp.scale.set(sz*1.2,sz,1); sp.material.opacity=.85*Math.min(1,k*6)*(1-k); }
}
// obloha ako detská kresba: usmievavé slniečko a obláčiky nakreslené „voskovkou“ (Sprite mimo hmly, idú s kamerou)
const SKY={ sun:null, clouds:[], t:0 };
function crayonLine(g, pts, col, w, passes){   // nerovná čiara voskovkou: niekoľko trasí s chvením
  g.strokeStyle=col; g.lineCap='round'; g.lineJoin='round';
  for(let k=0;k<(passes||3);k++){ g.lineWidth=w*(.7+Math.random()*.5); g.globalAlpha=.55+Math.random()*.35; g.beginPath();
    pts.forEach(([x,y],i)=>{ const jx=x+(Math.random()-.5)*w*.6, jy=y+(Math.random()-.5)*w*.6; i? g.lineTo(jx,jy) : g.moveTo(jx,jy); }); g.stroke(); }
  g.globalAlpha=1;
}
function crayonFill(g, path, col, step){   // výplň šrafovaním (ako keď dieťa vyfarbuje)
  g.save(); path(); g.clip(); g.fillStyle=col; g.globalAlpha=.35; g.fill(); g.globalAlpha=1;
  g.strokeStyle=col; g.lineCap='round';
  for(let x=-600;x<1200;x+=step){ g.lineWidth=step*(.5+Math.random()*.6); g.globalAlpha=.5+Math.random()*.4; g.beginPath();
    g.moveTo(x+Math.random()*4,-20); g.lineTo(x+380+Math.random()*10,620); g.stroke(); }
  g.restore(); g.globalAlpha=1;
}
function circlePts(cx,cy,r,n,wob){ const p=[]; for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2, rr=r*(1+(Math.random()-.5)*wob); p.push([cx+Math.cos(a)*rr, cy+Math.sin(a)*rr]); } return p; }
function sunTexture(){
  return texCanvas(512,512,g=>{
    const c=256, R=118;
    for(let i=0;i<14;i++){ const a=i/14*Math.PI*2+.1, l=(i%2? 70 : 105)+Math.random()*12;   // lúče: dlhé a krátke
      crayonLine(g,[[c+Math.cos(a)*(R+18),c+Math.sin(a)*(R+18)],[c+Math.cos(a)*(R+18+l),c+Math.sin(a)*(R+18+l)]],'#ffb31a',13,3); }
    crayonFill(g,()=>{ g.beginPath(); g.arc(c,c,R,0,Math.PI*2); },'#ffd83a',9);
    crayonLine(g,circlePts(c,c,R,40,.05),'#f29a12',10,3);
    for(const s of [-1,1]){ g.fillStyle='#3a2a1a'; g.beginPath(); g.ellipse(c+s*42,c-22,12,17,0,0,Math.PI*2); g.fill();   // oči
      g.fillStyle='#fff'; g.beginPath(); g.arc(c+s*42-4,c-28,4.5,0,Math.PI*2); g.fill();
      g.fillStyle='rgba(255,120,120,.55)'; g.beginPath(); g.ellipse(c+s*68,c+22,20,13,0,0,Math.PI*2); g.fill(); }        // líčka
    const sm=[]; for(let i=0;i<=16;i++){ const a=Math.PI*(.15+.7*i/16); sm.push([c+Math.cos(a)*62, c+4+Math.sin(a)*48]); }
    crayonLine(g,sm,'#7a3a12',9,3);                                                                                   // úsmev
  });
}
function cloudTexture(face){   // detský obláčik: rovný spodok, navrchu hrbolčeky (najväčší v strede)
  return texCanvas(512,256,g=>{
    const base=200, v=.85+Math.random()*.3;
    const bumps=[[105,165,42],[180,135,65*v],[275,118,80],[365,140,62*v],[430,170,36]].map(([x,y,r])=>[x,Math.max(y,base-r+4),r]);
    const x0=bumps[0][0]-Math.sqrt(Math.max(0,bumps[0][2]**2-(base-bumps[0][1])**2)), L=bumps[bumps.length-1], x1=L[0]+Math.sqrt(Math.max(0,L[2]**2-(base-L[1])**2));
    const path=()=>{ g.beginPath(); for(const [x,y,r] of bumps){ g.moveTo(x+r,y); g.arc(x,y,r,0,Math.PI*2); } g.rect(x0,150,x1-x0,base-150); };
    g.save(); g.beginPath(); g.rect(0,0,512,base); g.clip();                 // všetko nad rovným spodkom
    crayonFill(g,path,'#ffffff',8);
    g.save(); path(); g.clip(); g.fillStyle='rgba(170,200,235,.38)'; g.fillRect(0,base-34,512,40); g.restore();   // modrastý spodok
    const inside=(px,py,self)=>bumps.some(b=>b!==self && Math.hypot(px-b[0],py-b[1])<b[2]-3) || (px>x0+3 && px<x1-3 && py>153);
    for(const bm of bumps){ const [x,y,r]=bm, pts=circlePts(x,y,r,36,.05), run=[];        // obrys len po vonkajšom okraji hrbolčekov
      for(const p of pts){ if(p[1]<base-2 && !inside(p[0],p[1],bm)) run.push(p); else if(run.length){ if(run.length>1) crayonLine(g,run.slice(),'#6f8fb8',7,2); run.length=0; } }
      if(run.length>1) crayonLine(g,run,'#6f8fb8',7,2); }
    g.restore();
    const bl=[]; for(let x=x0;x<=x1;x+=12) bl.push([x,base-3+(Math.random()-.5)*2]); crayonLine(g,bl,'#6f8fb8',7,2);   // rovný spodok
    if(face){ for(const s of [-1,1]){ g.fillStyle='#3d4a66'; g.beginPath(); g.arc(275+s*26,150,7,0,Math.PI*2); g.fill(); }
      const sm=[]; for(let i=0;i<=10;i++){ const a=Math.PI*(.2+.6*i/10); sm.push([275+Math.cos(a)*24, 163+Math.sin(a)*14]); }
      crayonLine(g,sm,'#3d4a66',5,2); }
  });
}
function buildSky(){
  const mk=(tex)=>{ const s=new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, fog:false, transparent:true, depthWrite:false })); s.frustumCulled=false; s.renderOrder=-2; scene.add(s); return s; };
  // slnko: smer ako svetlo (azimut), ale nižšie nad obzorom, aby bolo pri jazde vidieť
  const L=new THREE.Vector3(60,0,40).normalize(), el=10*Math.PI/180, D=2150;
  SKY.sunDir=new THREE.Vector3(L.x*Math.cos(el),Math.sin(el),L.z*Math.cos(el));
  SKY.sun=mk(new THREE.CanvasTexture(sunTexture())); SKY.sun.scale.set(380,380,1);
  const texs=[cloudTexture(true),cloudTexture(false),cloudTexture(false),cloudTexture(true),cloudTexture(false)].map(c=>new THREE.CanvasTexture(c));
  for(let i=0;i<14;i++){ const s=mk(texs[i%texs.length]), w=260+Math.random()*220;
    s.scale.set(w,w/2,1); s.userData={ az:i/14*Math.PI*2+Math.random()*.3, el:(4+Math.random()*10)*Math.PI/180, d:2050+Math.random()*150, sp:.004+Math.random()*.004 };
    SKY.clouds.push(s); }
}
function updateSky(dt){
  if(!SKY.sun) return;
  const c=camera.position; SKY.t+=dt;
  SKY.sun.position.set(c.x+SKY.sunDir.x*2150, c.y+SKY.sunDir.y*2150, c.z+SKY.sunDir.z*2150);
  SKY.sun.material.rotation=Math.sin(SKY.t*.6)*.06;   // jemne sa kolíše
  for(const s of SKY.clouds){ const u=s.userData; u.az+=u.sp*dt;   // obláčiky pomaly plávajú
    s.position.set(c.x+Math.sin(u.az)*Math.cos(u.el)*u.d, c.y+Math.sin(u.el)*u.d, c.z-Math.cos(u.az)*Math.cos(u.el)*u.d); }
}
function buildCastle(){
  // Levický hrad: zakonzervované zrúcaniny gotického hradu na brale (výšky terénu z DMR),
  // rotunda, hradby s bránou na juhu; renesančný Dobóovský kaštieľ kreslí buildBuildings()
  const c=WORLD.castle; if(!c || !c.pts) return;
  const stone=new THREE.MeshLambertMaterial({ map:BLD_TEX[13], color:0xe2dbcf });
  const tile=new THREE.MeshLambertMaterial({ map:BLD_TEX[10], color:0xa9553d });
  const dark=new THREE.MeshBasicMaterial({ color:0x15130f });
  const G={ pos:[], nrm:[], uv:[] }, R={ pos:[], nrm:[], uv:[] };
  const quad=(B,p0,p1,p2,p3)=>{   // štvoruholník; normála z poradia vrcholov, textúra 2 × 2 m
    const e1=[p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]], e2=[p3[0]-p0[0],p3[1]-p0[1],p3[2]-p0[2]];
    let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n)||1; n=n.map(v=>v/l);
    const L=Math.hypot(...e1)/2, H=Math.hypot(...e2)/2, u0=(p0[0]+p0[2])*.37%1;
    for(const [p,uv] of [[p0,[u0,0]],[p1,[u0+L,0]],[p2,[u0+L,H]],[p0,[u0,0]],[p2,[u0+L,H]],[p3,[u0,H]]]){ B.pos.push(...p); B.nrm.push(...n); B.uv.push(...uv); } };
  // hranol pozdĺž smeru (dx,dz): polovičná dĺžka a, polovičná hrúbka t, od y0 po y1 (bočné steny + vrch)
  const box=(B,cx,cz,dx,dz,a,t,y0,y1)=>{
    const nx=-dz, nz=dx, P=(u,v,y)=>[cx+dx*u+nx*v, y, cz+dz*u+nz*v];
    const c=[[-a,-t],[a,-t],[a,t],[-a,t]];
    for(let i=0;i<4;i++){ const [u0,v0]=c[i], [u1,v1]=c[(i+1)%4]; quad(B,P(u1,v1,y0),P(u0,v0,y0),P(u0,v0,y1),P(u1,v1,y1)); }
    quad(B,P(-a,-t,y1),P(-a,t,y1),P(a,t,y1),P(a,-t,y1));
  };
  const rnd=(s)=>{ const x=Math.sin(s*127.1+311.7)*43758.5453; return x-Math.floor(x); };
  let top=-1e9;
  // --- zrúcaniny: obvodové múry hrúbky 1,2 m s rozbitou korunou a prázdnymi oknami ---
  for(const b of WORLD.buildings){
    if(!b.ruin) continue;
    const pts=b.pts, ccw=polyArea(pts)>0, seed=hashStr(String(b.id))%1000;
    const big=b.area>500, hBase=big? 9.5 : b.area>200? 7 : 4.5;
    let s=0;
    for(let i=0;i<pts.length;i++){
      const p=pts[i], q=pts[(i+1)%pts.length], L=Math.hypot(q.x-p.x,q.z-p.z); if(L<.3) continue;
      const dx=(q.x-p.x)/L, dz=(q.z-p.z)/L, inx=ccw? -dz : dz, inz=ccw? dx : -dx;    // smer dovnútra pôdorysu
      const n=Math.max(1,Math.round(L/1.8));
      for(let k=0;k<n;k++){
        const m=(k+.5)/n, x=p.x+(q.x-p.x)*m+inx*.6, z=p.z+(q.z-p.z)*m+inz*.6, sl=s+L*m;
        const g=Math.min(groundH(p.x+(q.x-p.x)*k/n,p.z+(q.z-p.z)*k/n), groundH(p.x+(q.x-p.x)*(k+1)/n,p.z+(q.z-p.z)*(k+1)/n));
        let h=hBase+2.6*Math.sin(sl*.19+seed)+1.6*Math.sin(sl*.53+seed*2)+(rnd(seed+sl)-.5)*1.8;
        if(rnd(seed*3+sl)<.12) h*=.35;                                           // zrútený úsek
        h=Math.max(1.2,Math.min(13,h));
        const y0=g-.8, y1=g+h, a=L/n/2+.02;
        if(h>6 && (k+i)%4===1 && n>1){ box(G,x,z,dx,dz,a,.6,y0,g+2.2); box(G,x,z,dx,dz,a,.6,g+4.6,y1); }   // okenný otvor
        else box(G,x,z,dx,dz,a,.6,y0,y1);
        top=Math.max(top,y1);
      }
      s+=L;
    }
  }
  // --- hradby po obvode areálu (výška 4 m nad terénom, rímsa) ---
  for(const w of c.walls){
    const L=Math.hypot(w.bx-w.ax,w.bz-w.az)||1, dx=(w.bx-w.ax)/L, dz=(w.bz-w.az)/L, x=(w.ax+w.bx)/2, z=(w.az+w.bz)/2;
    const g0=Math.min(groundH(w.ax,w.az),groundH(w.bx,w.bz)), g1=Math.max(groundH(w.ax,w.az),groundH(w.bx,w.bz));
    box(G,x,z,dx,dz,L/2+.3,.5,g0-.8,g1+3.8); box(G,x,z,dx,dz,L/2+.3,.62,g1+3.8,g1+4.1);
  }
  // --- vstupná brána na juhu: vežička s klenutým priechodom a ihlanovou strechou ---
  const gt=c.gate;
  if(gt && !gt.inBuilding){
    const gx=gt.x, gz=gt.z, dx=gt.ex, dz=gt.ez, nx=-dz, nz=dx;
    let g=groundH(gx,gz); for(const [u,v] of [[-4,-3.5],[4,-3.5],[4,3.5],[-4,3.5]]) g=Math.min(g,groundH(gx+dx*u+nx*v,gz+dz*u+nz*v));
    const yb=g-.8, yt=g+9.5;
    for(const s of [-1,1]) box(G,gx+dx*s*3.05,gz+dz*s*3.05,dx,dz,1.15,3.6,yb,yt);   // piliere
    box(G,gx,gz,dx,dz,1.95,3.6,g+5.4,yt);                                             // nad priechodom
    // klenba priechodu: oblúk vytiahnutý cez celú hĺbku brány (dá sa ním prejsť)
    const arch=new THREE.Shape(); arch.moveTo(-1.95,3.3); arch.lineTo(-1.95,5.45); arch.lineTo(1.95,5.45); arch.lineTo(1.95,3.3);
    arch.absarc(0,3.3,1.9,0,Math.PI,false); arch.lineTo(-1.95,3.3);
    const ag=new THREE.ExtrudeGeometry(arch,{ depth:7.2, bevelEnabled:false, curveSegments:14 }); ag.scale(1,1,1);
    const am=new THREE.Mesh(ag, new THREE.MeshLambertMaterial({ map:BLD_TEX[13], color:0xd6cfc2 }));
    am.matrixAutoUpdate=false;
    am.matrix.makeBasis(new THREE.Vector3(dx,0,dz), new THREE.Vector3(0,1,0), new THREE.Vector3(nx,0,nz)).setPosition(gx-nx*3.6, g, gz-nz*3.6);
    am.castShadow=true; scene.add(am);
    // strecha
    const P=(u,v,y)=>[gx+dx*u+nx*v, y, gz+dz*u+nz*v], ap=P(0,0,yt+4.2), o=4.5, ov=4.0;
    const rc=[P(-o,-ov,yt),P(o,-ov,yt),P(o,ov,yt),P(-o,ov,yt)];
    for(let i=0;i<4;i++){ const p=rc[i], q=rc[(i+1)%4], e1=[q[0]-p[0],q[1]-p[1],q[2]-p[2]], e2=[ap[0]-p[0],ap[1]-p[1],ap[2]-p[2]];
      let n=[e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const l=Math.hypot(...n); n=n.map(v=>v/l);
      const tri=n[1]>=0? [p,q,ap] : [q,p,ap]; if(n[1]<0) n=n.map(v=>-v);
      const L=Math.hypot(...e1)/2, uvs=[[0,0],[L,0],[L/2,2.6]]; tri.forEach((pt,k)=>{ R.pos.push(...pt); R.nrm.push(...n); R.uv.push(...uvs[k]); }); }
    top=Math.max(top,yt);
  }
  // --- rotunda: okrúhla kamenná veža s kužeľovou strechou ---
  for(const b of WORLD.buildings){
    if(!b.rotunda) continue;
    const r=Math.max(3,Math.sqrt(b.area/Math.PI)); let g=groundH(b.cx,b.cz);
    for(let k=0;k<8;k++){ const a=k/8*Math.PI*2; g=Math.min(g,groundH(b.cx+Math.cos(a)*r,b.cz+Math.sin(a)*r)); }
    const h=13, seg=20;
    for(let k=0;k<seg;k++){ const a0=k/seg*Math.PI*2, a1=(k+1)/seg*Math.PI*2;
      const p0=[b.cx+Math.cos(a0)*r,g-.8,b.cz+Math.sin(a0)*r], p1=[b.cx+Math.cos(a1)*r,g-.8,b.cz+Math.sin(a1)*r];
      quad(G,p1,p0,[p0[0],g+h,p0[2]],[p1[0],g+h,p1[2]]); }
    for(let k=0;k<6;k++){ const a=k/6*Math.PI*2+.3, w=new THREE.Mesh(new THREE.PlaneGeometry(.45,1.4), dark);   // úzke okná
      w.position.set(b.cx+Math.cos(a)*(r+.03), g+h-3.2-(k%2)*3.5, b.cz+Math.sin(a)*(r+.03)); w.lookAt(b.cx+Math.cos(a)*(r+1), w.position.y, b.cz+Math.sin(a)*(r+1)); scene.add(w); }
    const cone=new THREE.Mesh(new THREE.ConeGeometry(r+.6,5.5,seg,1,true), tile);
    cone.position.set(b.cx,g+h+2.75,b.cz); cone.castShadow=true; scene.add(cone);
    top=Math.max(top,g+h+5.5);
  }
  for(const [B,mat] of [[G,stone],[R,tile]]){
    if(!B.pos.length) continue;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(B.pos,3)); geo.setAttribute('normal',new THREE.Float32BufferAttribute(B.nrm,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(B.uv,2)); geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,mat); m.castShadow=true; m.receiveShadow=true; scene.add(m);
  }
  if(top<-1e8) top=groundH(c.cx,c.cz)+10;
  addLabel(c.name||'Levický hrad', c.cx, top+6, c.cz);
}

function buildFountain(){
  // fontána na Námestí hrdinov
  const f=WORLD.fountain; if(!f) return;
  const g=new THREE.Group();
  const base=new THREE.Mesh(new THREE.CylinderGeometry(4,4.4,1,16), new THREE.MeshLambertMaterial({color:0xb8b2a6}));
  base.position.y=.5; base.castShadow=true; g.add(base);
  const water=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.4,.7,16), new THREE.MeshPhongMaterial({color:0x5ea3d8}));
  water.position.y=.9; g.add(water);
  const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.5,.7,2.4,8), new THREE.MeshLambertMaterial({color:0xd8d2c6}));
  pillar.position.y=1.8; g.add(pillar);
  const gy=groundH(f.x,f.z);
  g.position.set(f.x,gy-.05,f.z); scene.add(g);
  addLabel('Námestie hrdinov', f.x, gy+9, f.z);
}

function addLabel(text,x,y,z){
  const cv=document.createElement('canvas'); cv.width=512; cv.height=96;
  const g=cv.getContext('2d');
  g.font='700 44px Segoe UI, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  g.lineWidth=8; g.strokeStyle='rgba(0,0,0,.6)'; g.strokeText(text,256,48);
  g.fillStyle='#fff'; g.fillText(text,256,48);
  const tex=new THREE.CanvasTexture(cv);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, transparent:true, depthWrite:false }));
  sp.scale.set(16,3,1); sp.position.set(x,y,z); scene.add(sp);
}

/* --- auto: Peugeot 307 (5-dverový hatchback) – hladká karoséria z priečnych rezov ---
   Rozmery podľa skutočného auta: dĺžka 4,20 m · šírka 1,75 m · výška 1,51 m · rázvor 2,61 m ·
   pneumatiky 195/65 R15. Lokálne súradnice: +z = dopredu, y = hore, stred auta v 0. */
const BACKFIRE={ gear:-1, t:0, cd:0 };   // stav plameňov pri podraďovaní (updateBackfire)
const CAR={ zF:2.13, zR:-2.13, wz:[1.22,-1.39], wr:.315, wx:.755, archR:.385, color:0xb8bec6 };   // strieborná metalíza
let steerWheels=[], nitroFlame=null;
// monotónny kubický spline (Fritsch–Carlson) – hladké profily bez prekmitov
function mspline(pts){
  const n=pts.length, X=pts.map(p=>p[0]), Y=pts.map(p=>p[1]), d=[], m=new Array(n);
  for(let i=0;i<n-1;i++) d.push((Y[i+1]-Y[i])/(X[i+1]-X[i]));
  m[0]=d[0]; m[n-1]=d[n-2];
  for(let i=1;i<n-1;i++) m[i]= d[i-1]*d[i]<=0 ? 0 : (d[i-1]+d[i])/2;
  for(let i=0;i<n-1;i++){
    if(d[i]===0){ m[i]=m[i+1]=0; continue; }
    const a=m[i]/d[i], b=m[i+1]/d[i], s=a*a+b*b;
    if(s>9){ const t=3/Math.sqrt(s); m[i]=t*a*d[i]; m[i+1]=t*b*d[i]; }
  }
  return x=>{
    if(x<=X[0]) return Y[0]; if(x>=X[n-1]) return Y[n-1];
    let i=0; while(x>X[i+1]) i++;
    const h=X[i+1]-X[i], t=(x-X[i])/h, t2=t*t, t3=t2*t;
    return (2*t3-3*t2+1)*Y[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*Y[i+1]+(t3-t2)*h*m[i+1];
  };
}
// profily karosérie v závislosti od z (zozadu dopredu)
const CP={
  yb: mspline([[-2.13,.40],[-2.08,.33],[-2.0,.29],[-1.75,.23],[-1.2,.2],[1.0,.2],[1.6,.22],[1.95,.25],[2.06,.28],[2.13,.33]]),   // spodok
  yB: mspline([[-2.13,.86],[-2.08,.97],[-2.03,1.04],[-1.9,1.07],[-1.5,1.055],[-.8,1.02],[0,.995],[.5,.98],[1.0,.965],[1.3,.92],
               [1.6,.86],[1.9,.785],[2.03,.73],[2.13,.6]]),                                                                         // línia okien / kapota
  yt: mspline([[-2.13,.88],[-2.08,1.0],[-2.04,1.07],[-1.98,1.165],[-1.92,1.255],[-1.86,1.33],[-1.8,1.375],[-1.65,1.42],[-1.4,1.455],[-.9,1.5],
               [-.45,1.51],[-.1,1.48],[.2,1.36],[.6,1.17],[.98,1.0],[1.3,.95],[1.6,.885],[1.9,.81],[2.03,.76],[2.13,.62]]),        // strecha / kapota v strede
  w:  mspline([[-2.13,.55],[-2.09,.72],[-2.04,.80],[-1.95,.845],[-1.8,.866],[-1.4,.873],[1.2,.873],[1.6,.862],[1.85,.83],
               [1.97,.78],[2.05,.70],[2.13,.52]]),                                                                                    // polovičná šírka
  wr: mspline([[-2.13,.42],[-2.0,.55],[-1.86,.575],[-1.2,.605],[-.1,.605],[.5,.665],[.98,.715],[1.6,.73],[1.95,.68],[2.13,.45]])   // šírka strechy
};
const CAR_SV=.70;   // parameter s: 0 = stred spodku, .5 = línia okien, .70 = horná hrana bočných okien, 1 = stred strechy
function carEndK(z){
  if(z>2.07) return Math.sqrt(Math.max(0,1-((z-2.07)/.06)**2));
  if(z<-2.07) return Math.sqrt(Math.max(0,1-((-2.07-z)/.06)**2));
  return 1;
}
// bod pravej polovice rezu v polohe z, parameter s∈[0,1]
function carPt(z,s,o){
  const yb=CP.yb(z), yB=CP.yB(z), yt=CP.yt(z), w=CP.w(z), wr=CP.wr(z), rb=.12;
  let x,y;
  if(s<=.18){ const f=s/.18*Math.PI/2; x=w*.96*Math.pow(Math.sin(f),.5); y=yb+rb-rb*Math.pow(Math.cos(f),.5); }
  else if(s<=.5){ const t=(s-.18)/.32; y=yb+rb+t*(yB-yb-rb);
    x=w*(t<.55? 1-.04*((.55-t)/.55)**2 : 1-.06*((t-.55)/.45)**2); }
  else{
    const xb=w*.94, rc=Math.min(.11, Math.max(.004, yt-yB)), yr=yt-rc;
    if(s<=CAR_SV){ const t=(s-.5)/(CAR_SV-.5); x=xb+(wr-xb)*t; y=yB+(yr-yB)*t; }
    else{ const f=(s-CAR_SV)/(1-CAR_SV)*Math.PI/2; x=wr*Math.pow(Math.cos(f),2/3); y=yr+rc*Math.pow(Math.sin(f),2/3); }
  }
  const k=carEndK(z);
  if(k<1){ const yc=(yb+yt)/2; y=yc+(y-yc)*k; x*=.35+.65*k; }
  o.x=x; o.y=y; o.z=z; return o;
}
// podbehy kolies: body bočnice vnútri kružnice sa zapustia dovnútra, okrajové body sa posunú presne na kružnicu
function archDist(z,y){ let best=null;
  for(const wz of CAR.wz){ const d=Math.hypot(z-wz,y-CAR.wr); if(!best||d<best.d) best={d,wz}; } return best; }
const CAR_S=(()=>{ const S=[];
  for(let i=0;i<=8;i++) S.push(.18*i/8);
  for(let i=1;i<=28;i++) S.push(.18+.32*i/28);
  S.push(.2312,.2504);                                   // ochranná lišta na dverách
  for(let i=1;i<=6;i++) S.push(.5+(CAR_SV-.5)*i/6);
  S.push(CAR_SV+.03);                                    // A-stĺpik / rám strechy
  for(let i=1;i<=12;i++) S.push(CAR_SV+(1-CAR_SV)*i/12);
  S.sort((a,b)=>a-b); return S.filter((v,i)=>!i||v-S[i-1]>1e-4); })();
function carStations(){
  const zs=[]; let z=CAR.zR;
  while(z<CAR.zF){ zs.push(z);
    const nearArch=CAR.wz.some(w=>Math.abs(z-w)<CAR.archR+.04), nearEnd=z<-1.95||z>1.9;
    z+= nearEnd? .012 : nearArch? .016 : .06; }
  zs.push(CAR.zF);
  // hrany okien, stĺpikov, škár dverí a lišty
  zs.push(.975,-.08,-1.83,-2.03,-1.58,-.20,-.30,-1.17,-1.21,.60,.625,.881,.889,-.246,-.254,-1.186,-1.194,-1.05,.82,-1.86);
  zs.sort((a,b)=>a-b); return zs.filter((v,i)=>!i||v-zs[i-1]>.004);
}
const PAINT=0, GLASS=1, TRIM=2;
function carFaceMat(zc,sc,rec){
  if(rec>.5) return TRIM;                                            // vnútro podbehu
  if(sc>.5){
    if(sc<CAR_SV){                                                   // bočné okná
      if(zc<.975 && zc>-1.58){
        if((zc>-.30&&zc<-.20)||(zc>-1.21&&zc<-1.17)||(zc>.60&&zc<.625)) return TRIM;   // B-stĺpik, rám zadných dverí, trojuholníkové okienko
        return GLASS; }
      return PAINT;
    }
    if(sc>CAR_SV+.03){
      if(zc<.975 && zc>-.08) return GLASS;                           // čelné sklo
      if(zc<-1.83 && zc>-2.03) return GLASS;                         // zadné sklo
    }
    return PAINT;
  }
  if(sc>.2 && (Math.abs(zc-.885)<.004 || Math.abs(zc+.25)<.004 || Math.abs(zc+1.19)<.004)) return TRIM;   // škáry dverí
  if(sc>.2312 && sc<.2504 && zc>-1.05 && zc<.82) return TRIM;        // ochranná lišta
  return PAINT;
}
function buildCarBody(mats){
  const zs=carStations(), S=CAR_S, M=S.length, R=2*M-2;
  const pos=new Float32Array(zs.length*R*3), rec=new Float32Array(zs.length*R), sOf=[];
  for(let k=0;k<R;k++) sOf.push(k<M? S[k] : S[2*M-2-k]);
  // pravá polovica: body + vzdialenosť od stredu podbehu
  const P=zs.map((z,i)=>S.map((s,j)=>{ const q=carPt(z,s,{}); q.i=i; q.j=j; const a=archDist(z,q.y); q.side=q.x>.62 && s<.5; q.ad=a; q.in=q.side && a.d<CAR.archR; return q; }));
  const NI=zs.length;
  // okrajové body (vonkajšie aj vnútorné) presne na kružnicu → stena podbehu je hladký valec
  const snap=[];
  for(let i=0;i<NI;i++) for(let j=0;j<M;j++){
    const q=P[i][j]; if(!q.side) continue;
    let nb=false;
    for(let di=-1;di<=1&&!nb;di++) for(let dj=-1;dj<=1;dj++){ const a=i+di, b=j+dj;
      if((di||dj) && a>=0&&a<NI&&b>=0&&b<M && P[a][b].side && P[a][b].in!==q.in){ nb=true; break; } }
    if(nb) snap.push(q);
  }
  for(const q of snap){ const k=CAR.archR/q.ad.d; q.z=q.ad.wz+(q.z-q.ad.wz)*k; q.y=CAR.wr+(q.y-CAR.wr)*k; }
  for(let i=0;i<NI;i++) for(let j=0;j<M;j++){
    const q=P[i][j], f=q.in?1:0; if(f) q.x=.60;
    const a=i*R+j; pos[a*3]=q.x; pos[a*3+1]=q.y; pos[a*3+2]=q.z; rec[a]=f;
    if(j>0 && j<M-1){ const b=i*R+(2*M-2-j); pos[b*3]=-q.x; pos[b*3+1]=q.y; pos[b*3+2]=q.z; rec[b]=f; }
  }
  const groups=[[],[],[]];
  for(let i=0;i<zs.length-1;i++) for(let k=0;k<R;k++){
    const k1=(k+1)%R, a=i*R+k, b=i*R+k1, c=(i+1)*R+k, d=(i+1)*R+k1;
    const zc=(zs[i]+zs[i+1])/2, sc=(sOf[k]+sOf[k1])/2, m=carFaceMat(zc,sc,0);
    // prstenec ide dookola → toto poradie smeruje von na celom obvode; čo sa dotýka vnútra podbehu, je čierne
    groups[(rec[a]||rec[b]||rec[c])?TRIM:m].push(a,b,c);
    groups[(rec[b]||rec[d]||rec[c])?TRIM:m].push(b,d,c);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  const idx=[]; let start=0;
  groups.forEach((g,m)=>{ for(const v of g) idx.push(v); geo.addGroup(start,g.length,m); start+=g.length; });
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // okraj podbehu: normála samotnej karosérie (bez vplyvu kolmej steny) → čistá hrana bez zúbkov
  const N=geo.attributes.normal.array;
  for(const q of snap){ if(q.in) continue;
    const n=carFrame(zs[q.i],S[q.j],false).n, a=q.i*R+q.j, b=q.i*R+(2*M-2-q.j);
    N[a*3]=n.x; N[a*3+1]=n.y; N[a*3+2]=n.z; N[b*3]=-n.x; N[b*3+1]=n.y; N[b*3+2]=n.z; }
  for(const m of mats) m.shadowSide=THREE.FrontSide;   // tieň z prednej strany (karoséria sama tiene neprijíma)
  const mesh=new THREE.Mesh(geo,mats); mesh.castShadow=true;
  return mesh;
}
// lokálny rám na povrchu (bod, normála, dotyčnice) – pre svetlá, zrkadlá, kľučky
function carFrame(z,s,mirror){
  const p=carPt(z,s,{}), a=carPt(z+.01,s,{}), b=carPt(z,s+.006,{});
  const V=(q)=>new THREE.Vector3(mirror?-q.x:q.x,q.y,q.z);
  const P=V(p), tz=V(a).sub(P).normalize(), ts=V(b).sub(P).normalize();
  const n=mirror? new THREE.Vector3().crossVectors(tz,ts).normalize() : new THREE.Vector3().crossVectors(ts,tz).normalize();
  return { p:P, n, tz, ts };
}
// bod na prednej (front=true) / zadnej ploche so zadaným x,y + normála
function carEndFrame(x,y,front){
  const inside=(x,y,z)=>{ let prev=carPt(z,CAR_S[0],{}), xm=-1; const q={};
    for(const s of CAR_S){ carPt(z,s,q); if(q.y!==prev.y && (q.y-y)*(prev.y-y)<=0){ const t=(y-prev.y)/(q.y-prev.y); xm=Math.max(xm, prev.x+(q.x-prev.x)*t); }
      prev={x:q.x,y:q.y}; }
    return Math.abs(x)<xm; };
  const zAt=(x,y)=>{ let lo=front?1.6:CAR.zR, hi=front?CAR.zF:-1.6;
    for(let i=0;i<24;i++){ const mid=(lo+hi)/2, ins=inside(x,y,mid); if(front===ins) lo=mid; else hi=mid; }
    return front?lo:hi; };
  const z0=zAt(x,y), zx=zAt(x+.01,y), zy=zAt(x,y+.01);
  const n= front? new THREE.Vector3(-(zx-z0)/.01, -(zy-z0)/.01, 1) : new THREE.Vector3((zx-z0)/.01, (zy-z0)/.01, -1);
  return { p:new THREE.Vector3(x,y,z0), n:n.normalize() };
}
// elipsoid zapustený do karosérie – z povrchu vytŕča len o `out` (svetlá, maska, logo…)
const _blobGeo={};
function carBlob(mat, fr, along, ra, rb, rc, out, seg){
  seg=seg||20; const geo=_blobGeo[seg]||(_blobGeo[seg]=new THREE.SphereGeometry(1,seg,Math.round(seg*.6)));
  const n=fr.n, t=along.clone().addScaledVector(n,-along.dot(n)).normalize(), b=new THREE.Vector3().crossVectors(n,t);
  const m=new THREE.Mesh(geo,mat);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t,b,n));
  m.scale.set(ra,rb,rc);
  m.position.copy(fr.p).addScaledVector(n, out-rc);
  return m;
}
// „nálepka" priamo na povrchu karosérie: tvar v súradniciach (u,v), map(u,v) → [z,s], off(f) = výška nad plechom (f: 0 stred … 1 okraj)
function carDecal(mat, map, boundary, off, mirror, N){
  N=N||40; const K=5, pos=[], idx=[];
  const put=(u,v,f)=>{ const [z,s]=map(u,v), fr=carFrame(z,s,mirror), o=off(f);
    pos.push(fr.p.x+fr.n.x*o, fr.p.y+fr.n.y*o, fr.p.z+fr.n.z*o); return fr.n; };
  const n0=put(0,0,0);
  for(let k=1;k<=K;k++){ const f=k/K; for(let i=0;i<N;i++){ const [u,v]=boundary(i/N); put(u*f,v*f,f); } }
  for(let i=0;i<N;i++) idx.push(0,1+i,1+(i+1)%N);
  for(let k=1;k<K;k++) for(let i=0;i<N;i++){ const a=1+(k-1)*N+i, b=1+(k-1)*N+(i+1)%N, c=1+k*N+i, d=1+k*N+(i+1)%N; idx.push(a,c,b, b,c,d); }
  // poradie vrcholov tak, aby plocha smerovala von z karosérie
  const P=i=>new THREE.Vector3(pos[3*i],pos[3*i+1],pos[3*i+2]);
  const t=new THREE.Vector3().crossVectors(P(idx[1]).sub(P(0)), P(idx[2]).sub(P(0)));
  if(t.dot(n0)<0) for(let i=0;i<idx.length;i+=3){ const x=idx[i+1]; idx[i+1]=idx[i+2]; idx[i+2]=x; }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g,mat);
}
const teardrop=(head,tail)=>t=>{ const a=t*Math.PI*2, u=Math.cos(a); return [u, Math.sin(a)*(tail+(head-tail)*Math.pow((1-u)/2,.8))]; };
const ellipse=t=>[Math.cos(t*Math.PI*2), Math.sin(t*Math.PI*2)];
const roundRect=(p)=>t=>{ const a=t*Math.PI*2, c=Math.cos(a), s=Math.sin(a);
  return [Math.sign(c)*Math.pow(Math.abs(c),2/p), Math.sign(s)*Math.pow(Math.abs(s),2/p)]; };
function carEnvMap(){
  const face=(a,b,c)=>{ const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d');
    const gr=g.createLinearGradient(0,0,0,64); gr.addColorStop(0,a); gr.addColorStop(.5,b); gr.addColorStop(1,c);
    g.fillStyle=gr; g.fillRect(0,0,64,64); return cv; };
  const side=face('#8fbde3','#eef3f6','#6d7766');
  const t=new THREE.CubeTexture([side,side,face('#86b6e0','#9cc6e8','#b4d4ec'),face('#56604f','#56604f','#56604f'),side,side]);
  t.needsUpdate=true; return t;
}
// text slovenskej ŠPZ do obdĺžnika (cx,cy = stred textovej časti, h = výška tabuľky): LV + znak + 543BO
function drawPlateText(g, cx, cy, h, maxW, text){
  const a=text.slice(0,2), b=text.slice(2), fs=h*.62, sw=h*.36, gap=h*.07;
  g.font='700 '+fs+'px "DIN Alternate", "Arial Narrow", Arial, sans-serif'; g.textBaseline='middle'; g.textAlign='left';
  const wa=g.measureText(a).width, wb=g.measureText(b).width, tot=wa+wb+sw+2*gap, k=Math.min(1,maxW/tot);
  g.save(); g.translate(cx,cy); g.scale(k,1); let x=-tot/2;
  g.fillStyle='#111'; g.fillText(a,x,h*.03); x+=wa+gap;
  // štátny znak: červený štít, biely dvojkríž, modré trojvršie
  const sh=h*.46, y0=-sh/2;
  g.beginPath(); g.moveTo(x,y0); g.lineTo(x+sw,y0); g.lineTo(x+sw,y0+sh*.62); g.quadraticCurveTo(x+sw,y0+sh*.92,x+sw/2,y0+sh); g.quadraticCurveTo(x,y0+sh*.92,x,y0+sh*.62); g.closePath();
  g.fillStyle='#d21f26'; g.fill();
  g.save(); g.clip();
  g.fillStyle='#1d3f9c'; for(const [dx,r] of [[.5,.27],[.2,.22],[.8,.22]]){ g.beginPath(); g.arc(x+sw*dx,y0+sh*1.02,sw*r*1.25,0,7); g.fill(); }
  g.restore();
  g.fillStyle='#fff'; const cxs=x+sw/2, lw=sw*.14;
  g.fillRect(cxs-lw/2,y0+sh*.1,lw,sh*.62);
  g.fillRect(cxs-sw*.3,y0+sh*.24,sw*.6,lw); g.fillRect(cxs-sw*.36,y0+sh*.42,sw*.72,lw);
  x+=sw+gap; g.fillStyle='#111'; g.fillText(b,x,h*.03);
  g.restore();
}
function plateTexture(text){
  const cv=document.createElement('canvas'); cv.width=520; cv.height=112; const g=cv.getContext('2d');
  g.fillStyle='#fbfbf7'; g.fillRect(0,0,520,112);
  g.fillStyle='#1d3f9c'; g.fillRect(0,0,58,112);
  g.fillStyle='#ffd23f'; for(let k=0;k<12;k++){ const a=k/12*Math.PI*2; g.beginPath(); g.arc(29+Math.cos(a)*17,38+Math.sin(a)*17,2.6,0,7); g.fill(); }
  g.fillStyle='#fff'; g.font='700 30px Segoe UI, sans-serif'; g.textAlign='center'; g.fillText('SK',29,96);
  g.strokeStyle='#222'; g.lineWidth=5; g.strokeRect(2.5,2.5,515,107);
  drawPlateText(g, 290, 56, 112, 440, text);
  const tex=new THREE.CanvasTexture(cv); tex.anisotropy=4; return tex;
}
function buildWheel(side, front){
  const steer=new THREE.Group(), spin=new THREE.Group(); steer.add(spin);
  const R=CAR.wr, W=.098, rr=.045, rin=.19;
  // pneumatika: zaoblený profil otočený okolo osi
  const prof=[], arc=(cx,cy,a0,a1)=>{ for(let i=0;i<=5;i++){ const a=a0+(a1-a0)*i/5; prof.push(new THREE.Vector2(cx+Math.cos(a)*rr, cy+Math.sin(a)*rr)); } };
  prof.push(new THREE.Vector2(rin,-W*.92));
  arc(R-rr,-W+rr,-Math.PI/2,0); arc(R-rr,W-rr,0,Math.PI/2);
  prof.push(new THREE.Vector2(rin,W*.92));
  const tg=new THREE.LatheGeometry(prof,28); tg.rotateZ(Math.PI/2);
  const tyre=new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ color:0x1d1e20, side:THREE.DoubleSide }));
  tyre.castShadow=true; spin.add(tyre);
  const silver=new THREE.MeshPhongMaterial({ color:0xc9cdd2, specular:0xffffff, shininess:90, envMap:CAR.env, reflectivity:.35, combine:THREE.MixOperation });
  const dark=new THREE.MeshLambertMaterial({ color:0x2b2d31 });
  const ox=side*(W-.035);
  const back=new THREE.Mesh(new THREE.CylinderGeometry(.188,.188,.02,24), dark); back.rotation.z=Math.PI/2; back.position.x=side*(W-.09); spin.add(back);
  const lip=new THREE.Mesh(new THREE.TorusGeometry(.178,.016,6,32), silver); lip.rotation.y=Math.PI/2; lip.position.x=ox; spin.add(lip);
  for(let k=0;k<5;k++){   // 5-lúčový disk
    const sp=new THREE.Mesh(new THREE.BoxGeometry(.03,.15,.052), silver);
    const a=k/5*Math.PI*2; sp.position.set(ox, Math.cos(a)*.1, Math.sin(a)*.1); sp.rotation.x=a; spin.add(sp);
  }
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.045,.05,.035,16), silver); cap.rotation.z=Math.PI/2; cap.position.x=ox+side*.005; spin.add(cap);
  steer.position.set(side*CAR.wx, R, front?CAR.wz[0]:CAR.wz[1]);
  wheels.push(spin); if(front) steerWheels.push(steer);
  return steer;
}
/* --- autá: modely Peugeot 307 a BMW M5 (glTF, vložené v súbore ako gzip/base64), prepínanie klávesom V ---
   Model: metre, y hore, predok +z, kolesá ako uzly wheel_* (natáčanie) → spin_* (otáčanie).
   Jazdné parametre podľa testovacej plochy: výkon (m/s² pri štarte) a maximálka (m/s).
   Ak sa model nedá načítať (starý prehliadač bez DecompressionStream), použije sa procedurálne auto. */
const CAR_MODELS={
  p307:{ name:'Peugeot 307', label:'PEUGEOT 307', b64:()=>window.LEVICE_CAR_GLB, maxSpeed:52, power:4.0, nitro:4.5,
         rpmMax:4600, engine:'diesel', paintEnv:.85, plate:'LV543BO', exhausts:[[.52,.33,-2.0]], info:'1.6 HDi diesel · 80 kW · max. 187 km/h' },
  m5:  { name:'BMW M5', label:'BMW M5', b64:()=>window.LEVICE_CAR_GLB_M5, maxSpeed:85, power:7.5, nitro:6,
         rpmMax:8250, engine:'v10', paintEnv:1, backfire:true, plate:'LV826EM',
         gears:[19.5,29.4,43,56,67,80,115],   // SMG7 (m/s pri 8250 ot.); 7. predĺžený, nech na maximálke netočí cez ~6100
         plates:[[0,.243,-2.326, 0,.447,-.894],[0,-.062,2.43, 0,0,1]],   // ŠPZ: stred a normála (model má len 3D text)
         exhausts:[[.44,.28,-2.2],[.555,.28,-2.2],[-.44,.28,-2.2],[-.555,.28,-2.2]], info:'V10 5.0 · 373 kW · max. 306 km/h' },
  // policajná Škoda Felicia (naháňa hráča po 5 zrazených chodcoch) – nie je na výber
  police:{ name:'Škoda Felicia – polícia', label:'POLÍCIA', b64:()=>window.LEVICE_CAR_GLB_POLICE, npc:true, maxSpeed:46, power:6, nitro:0,
         rpmMax:5800, engine:'diesel', paintEnv:.55, plate:'LV112PZ', plates:[[0,-.09,1.906, 0,-.3,.95],[0,.125,-1.936, 0,0,-1]],
         exhausts:[[-.45,.3,-1.95]], info:'' }
};
let carKey='p307';
async function gunzipB64(b64){
  const bin=atob(b64), u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  const st=new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(st).arrayBuffer();
}
let carLights=null;
// vlastné ŠPZ (okres Levice): Peugeot má textúru s dvomi tabuľkami (prekreslí sa text),
// BMW má číslo ako 3D text – skryje sa a na jeho miesto príde tabuľka s textúrou
function setCarPlates(M, body, bodyP, mats){
  const pm=mats.plate;
  if(pm && pm.map && pm.map.image){
    const im=pm.map.image, cv=document.createElement('canvas'); cv.width=im.width; cv.height=im.height;
    const g=cv.getContext('2d'); g.drawImage(im,0,0);
    const W=cv.width, H=cv.height, bg=g.getImageData(W*.5|0, H*.06|0, 1, 1).data;
    // obrázok je uložený hore nohami: dve tabuľky pod sebou, text v bielej časti napravo od modrého pásu
    for(const [y0,y1] of [[.035,.37],[.545,.88]]){
      const x0=W*.1, x1=W*.978, ya=H*y0, yb=H*y1;
      g.fillStyle='rgb('+bg[0]+','+bg[1]+','+bg[2]+')'; g.fillRect(x0,ya,x1-x0,yb-ya);
      g.save(); g.translate(0,ya+yb); g.scale(1,-1);
      drawPlateText(g, (x0+x1)/2, (ya+yb)/2, (yb-ya)*1.06, (x1-x0)*.92, M.plate); g.restore();
    }
    const t=new THREE.CanvasTexture(cv); t.flipY=pm.map.flipY; t.encoding=pm.map.encoding; t.anisotropy=4;
    pm.map=t; pm.needsUpdate=true;
  }
  if(M.plates){
    if(mats.plateWhite) body.traverse(o=>{ if(o.isMesh && o.material===mats.plateWhite) o.visible=false; });
    const mat=new THREE.MeshLambertMaterial({ map:plateTexture(M.plate) }), up=new THREE.Vector3(0,1,0);
    for(const q of M.plates){
      const z=new THREE.Vector3(q[3],q[4],q[5]).normalize(), x=new THREE.Vector3().crossVectors(up,z).normalize(), y=new THREE.Vector3().crossVectors(z,x);
      const m=new THREE.Mesh(new THREE.PlaneGeometry(.52,.112), mat);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
      m.position.set(q[0],q[1],q[2]).addScaledVector(z,.004); bodyP.add(m);
    }
  }
}
async function loadCarKit(key, env){
  const M=CAR_MODELS[key], b64=M.b64();
  if(!b64) throw new Error('model '+M.name+' chýba');
  const buf=await gunzipB64(b64);
  const gltf=await new Promise((res,rej)=>new THREE.GLTFLoader().parse(buf,'',res,rej));
  const body=gltf.scene.getObjectByName('body'), model=body.parent;
  const group=new THREE.Group(); group.name=key;
  // karoséria v pivote nad zemou → prirodzené nakláňanie pri zatáčaní a brzdení
  const bodyP=new THREE.Group(); bodyP.position.y=.55; body.position.y=-.55; bodyP.add(body); group.add(bodyP);
  const wheelsK=[], steerK=[], W={};
  for(const n of ['frontLeft','frontRight','rearLeft','rearRight']){
    const s=model.getObjectByName('wheel_'+n), sp=model.getObjectByName('spin_'+n);
    W[n]=s; group.add(s); wheelsK.push(sp); if(n.startsWith('front')) steerK.push(s);
  }
  // materiály: glTF farby sú lineárne, hra kreslí bez prevodu → prepočet do sRGB; lesk a odrazy oblohy (PMREM)
  const mats={}, seen=new Set();
  group.traverse(o=>{
    if(!o.isMesh) return;
    o.castShadow=true; o.receiveShadow=false;
    const m=o.material; if(seen.has(m)) return; seen.add(m); mats[m.name]=m;
    if(m.color) m.color.convertLinearToSRGB();
    if(m.emissive) m.emissive.convertLinearToSRGB();
    for(const k of ['map','emissiveMap']) if(m[k]) m[k].encoding=THREE.LinearEncoding;
    if(!m.isMeshBasicMaterial){ m.envMap=env; m.envMapIntensity=m.name==='paint'? M.paintEnv : 1; }
    m.needsUpdate=true;
  });
  if(M.plate) setCarPlates(M, body, bodyP, mats);
  if(mats.headLens) mats.headLens.depthWrite=false;
  if(mats.glass) mats.glass.depthWrite=true;
  // plamene nitra: modré kužele pri každej koncovke výfuku (+ iskry z modelu BMW)
  const modelFlame=body.getObjectByName('flames');
  if(modelFlame){
    modelFlame.visible=false;
    modelFlame.traverse(o=>{ if(o.isMesh){ o.castShadow=false; Object.assign(o.material,{ blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, side:THREE.DoubleSide }); } });
  }
  const flame=new THREE.Group(); flame.visible=false; bodyP.add(flame); flame.userData.jets=[];
  for(const e of M.exhausts||[[.45,.3,-2.1]]){
    const jet=new THREE.Group(); jet.position.set(e[0], e[1]-.55, e[2]); jet.userData.s=M.exhausts&&M.exhausts.length>2? .7 : 1; flame.add(jet); flame.userData.jets.push(jet);   // pri 4 koncovkách užšie
    for(const [r,l,c,o] of [[.1,.6,0x3f8cff,.55],[.055,.36,0xd8f0ff,.9]]){
      const g=new THREE.ConeGeometry(r,l,12,1,true); g.translate(0,-l/2,0); g.rotateX(Math.PI/2);
      jet.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide })));
    }
  }
  // plamene pri podraďovaní (backfire): oranžové šľahnutia z koncoviek
  let pops=null;
  if(M.backfire){
    pops=new THREE.Group(); pops.visible=false; bodyP.add(pops); pops.userData.jets=[];
    for(const e of M.exhausts){
      const jet=new THREE.Group(); jet.position.set(e[0], e[1]-.55, e[2]); jet.userData.s=M.exhausts.length>2? .7 : 1; pops.add(jet); pops.userData.jets.push(jet);
      for(const [r,l,c,o] of [[.2,1.1,0xff4a0a,.5],[.13,.75,0xff9a20,.75],[.065,.42,0xfff2b0,.95]]){
        const g=new THREE.ConeGeometry(r,l,12,1,true); g.translate(0,-l/2,0); g.rotateX(Math.PI/2);
        jet.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide })));
      }
    }
  }
  // rozmery: kolesá z uzlov, dĺžka/šírka z laku (bez zrkadiel a plameňov)
  const fl=W.frontLeft.position, rl=W.rearLeft.position, bb=new THREE.Box3();
  group.updateMatrixWorld(true);
  group.traverse(o=>{ if(o.isMesh && o.material.name==='paint') bb.expandByObject(o); });
  const size=bb.isEmpty()? new THREE.Vector3(1.8,1.5,4.3) : bb.getSize(new THREE.Vector3());
  // svetlá: brzdové pri brzdení, koncové slabo
  const lights=brake=>{
    if(lights.last===brake) return; lights.last=brake;
    if(mats.headReflector) mats.headReflector.emissiveIntensity=0;
    if(mats.amber) mats.amber.emissiveIntensity=.05;
    if(mats.tail) mats.tail.emissiveIntensity=brake? 2.2 : .12;
    if(mats.brake3) mats.brake3.emissiveIntensity=brake? 3 : .05;
  };
  lights(false);
  group.visible=false; scene.add(group);
  return { group, body:bodyP, wheels:wheelsK, steer:steerK, mats, flame, modelFlame, pops, lights,
           wr:fl.y, wx:Math.abs(fl.x), wz:[fl.z, rl.z], hl:size.z/2, hw:Math.min(size.x/2,.95) };
}
async function buildCarModel(){
  if(!THREE.GLTFLoader || typeof DecompressionStream==='undefined') throw new Error('prehliadač nevie načítať model');
  CAR.env=carEnvMap();
  const pm=new THREE.PMREMGenerator(renderer), env=pm.fromCubemap(CAR.env).texture; pm.dispose();
  for(const key of Object.keys(CAR_MODELS)){
    try{ CAR_MODELS[key].kit=await loadCarKit(key, env); }
    catch(e){ console.log('Model '+CAR_MODELS[key].name+' sa nenačítal: '+e.message); }
  }
  const first=Object.keys(CAR_MODELS).find(k=>CAR_MODELS[k].kit && !CAR_MODELS[k].npc);
  if(!first) throw new Error('žiadny model auta');
  useCar(first, true);
  initCarPick();
  console.log('Autá: '+Object.values(CAR_MODELS).filter(m=>m.kit&&!m.npc).map(m=>m.name).join(', ')+' (glTF)');
}
// výber auta v úvodnom menu (tlačidlá, ← → alebo A D); štítok s názvom auta sa vtedy skryje
function initCarPick(){
  const box=document.getElementById('carPick'); if(!box) return;
  const ks=Object.keys(CAR_MODELS).filter(k=>CAR_MODELS[k].kit && !CAR_MODELS[k].npc); if(ks.length<2) return;
  box.innerHTML='';
  for(const k of ks){ const M=CAR_MODELS[k], bt=document.createElement('button');
    bt.dataset.car=k; bt.innerHTML='<b>'+M.label+'</b><span>'+M.info+'</span>';
    bt.addEventListener('click', e=>{ e.stopPropagation(); useCar(k, true); });
    if(k===carKey) bt.classList.add('sel'); box.appendChild(bt); }
  const h=document.createElement('div'); h.className='pickHint'; h.textContent= IS_TOUCH? 'Vyber si auto – ťukni naň' : 'Vyber si auto – klikni alebo ← →';
  box.after(h);
  const cl=document.querySelector('.card .car'); if(cl) cl.style.display='none';
}
// prepne auto (model, rozmery aj jazdné vlastnosti); poloha a rýchlosť ostávajú
function useCar(key, quiet){
  const M=CAR_MODELS[key]; if(!M || !M.kit) return false;
  if(carGroup) carGroup.visible=false;
  if(nitroFlame) nitroFlame.visible=false;
  const k=M.kit; carKey=key;
  carGroup=k.group; bodyGroup=k.body; wheels=k.wheels; steerWheels=k.steer; nitroFlame=k.flame; carLights=k.lights; k.lights.last=undefined;
  if(CAR.modelFlame) CAR.modelFlame.visible=false;
  if(CAR.pops) CAR.pops.visible=false;
  Object.assign(CAR, { wr:k.wr, wx:k.wx, wz:k.wz, wb:k.wz[0]-k.wz[1], phys:M, modelFlame:k.modelFlame||null, pops:k.pops||null });
  BACKFIRE.gear=-1; BACKFIRE.t=0;
  CAR_HL=k.hl; CAR_HW=k.hw;
  carGroup.visible=true;
  const t2=document.querySelector('#logo .t2'); if(t2) t2.textContent='Voľná jazda po Leviciach · '+M.name+' · mapa © OpenStreetMap contributors · terén DMR 5.0, stromy DMP 1.0, budovy LLS © ÚGKK SR';
  const cl=document.querySelector('.card .car'); if(cl) cl.textContent=M.label;
  for(const bt of document.querySelectorAll('#carPick button')) bt.classList.toggle('sel', bt.dataset.car===key);
  if(!quiet) showMsg('🚗 '+M.name+' – '+M.info, 2200);
  return true;
}
function nextCar(){
  const ks=Object.keys(CAR_MODELS).filter(k=>CAR_MODELS[k].kit && !CAR_MODELS[k].npc); if(ks.length<2) return;
  useCar(ks[(ks.indexOf(carKey)+1)%ks.length]);
}
// náhradné procedurálne auto (keď sa model nedá načítať)
function buildCar(){
  carGroup=new THREE.Group(); bodyGroup=new THREE.Group(); carGroup.add(bodyGroup);
  CAR.env=carEnvMap();
  const paint=new THREE.MeshPhongMaterial({ color:CAR.color, specular:0xe6e9ee, shininess:95, envMap:CAR.env, reflectivity:.34, combine:THREE.MixOperation });   // metalíza: výrazný lesk a odraz oblohy
  const glass=new THREE.MeshPhongMaterial({ color:0x18222c, specular:0xd0d8e0, shininess:120, envMap:CAR.env, reflectivity:.42, combine:THREE.MixOperation });
  const trim=new THREE.MeshPhongMaterial({ color:0x131416, specular:0x222222, shininess:20 });
  const lens=new THREE.MeshPhongMaterial({ color:0xeef4fa, specular:0xffffff, shininess:140, envMap:CAR.env, reflectivity:.5, combine:THREE.MixOperation,
    transparent:true, opacity:.28, depthWrite:false });
  const lamp=new THREE.MeshPhongMaterial({ color:0x20252c, specular:0xffffff, shininess:90, envMap:CAR.env, reflectivity:.55, combine:THREE.MixOperation });
  const fog=new THREE.MeshPhongMaterial({ color:0xd9e0e8, specular:0xffffff, shininess:120, envMap:CAR.env, reflectivity:.45, combine:THREE.MixOperation, emissive:0x202020 });
  const chrome=new THREE.MeshPhongMaterial({ color:0xb8bec6, specular:0xffffff, shininess:120, envMap:CAR.env, reflectivity:.6, combine:THREE.MixOperation });
  const red=new THREE.MeshPhongMaterial({ color:0xb3121c, specular:0xff9a9a, shininess:100, envMap:CAR.env, reflectivity:.2, combine:THREE.MixOperation, emissive:0x2a0003 });
  const amber=new THREE.MeshPhongMaterial({ color:0xe08a1e, specular:0xffffff, shininess:100, emissive:0x2a1400 });
  bodyGroup.add(buildCarBody([paint,glass,trim]));
  const X=new THREE.Vector3(1,0,0), Y=new THREE.Vector3(0,1,0);
  for(const mir of [false,true]){
    const sx=mir?-1:1;
    // svetlomety – veľká „kvapka" od rohu pri maske dozadu a nahor po blatníku: tmavé vnútro, reflektory, vypuklé čiré sklo
    const hlMap=(u,v)=>[1.81-.25*u, .45+.05*u+.10*v];
    const hlShape=teardrop(.68,.14);
    bodyGroup.add(carDecal(lamp, hlMap, t=>hlShape(t).map(x=>x*1.05), f=>.003, mir, 48));
    bodyGroup.add(carDecal(chrome, (u,v)=>[2.0+.055*u, .425+.036*v], ellipse, f=>.005+.004*(1-f), mir, 24));
    bodyGroup.add(carDecal(chrome, (u,v)=>[1.87+.045*u, .452+.028*v], ellipse, f=>.005+.004*(1-f), mir, 24));
    bodyGroup.add(carDecal(amber, (u,v)=>[1.73+.04*u, .478+.012*v], ellipse, f=>.005, mir, 20));
    bodyGroup.add(carDecal(lens, hlMap, hlShape, f=>.004+.012*(1-f*f), mir, 48));
    // smerovka na boku blatníka
    bodyGroup.add(carDecal(amber, (u,v)=>[1.60+.035*u, .405+.008*v], ellipse, f=>.004, mir, 20));
    // zadné svetlá: vysoké, v horných rohoch piatych dverí, pretiahnuté cez roh na bok
    const tlMap=(u,v)=>[-2.035+.055*v-.02*u, .45+.07*u];
    bodyGroup.add(carDecal(red, tlMap, roundRect(3), f=>.004+.006*(1-f*f), mir, 40));
    bodyGroup.add(carDecal(fog, (u,v)=>[-2.04+.025*v, .395+.018*u], roundRect(3), f=>.006, mir, 24));
    // spätné zrkadlá
    const mf=carFrame(.70,.53,mir);
    const base=carBlob(trim, mf, new THREE.Vector3(0,0,1), .07,.05,.03,.02,12); bodyGroup.add(base);
    const hous=new THREE.Mesh(_blobGeo[20]||new THREE.SphereGeometry(1,20,12), paint);
    hous.scale.set(.10,.062,.065); hous.position.copy(mf.p).addScaledVector(mf.n,.062).add(new THREE.Vector3(0,.03,-.035));
    hous.castShadow=true; bodyGroup.add(hous);
    const mg=new THREE.Mesh(new THREE.CircleGeometry(1,16), glass); mg.scale.set(.085,.05,1);
    mg.position.copy(hous.position).add(new THREE.Vector3(0,0,-.062)); mg.rotation.y=Math.PI; bodyGroup.add(mg);
    // kľučky dverí
    for(const z of [.10,-.92]) bodyGroup.add(carBlob(trim, carFrame(z,.452,mir), new THREE.Vector3(0,0,1), .07,.017,.02,.007,10));
    // hmlovky
    bodyGroup.add(carBlob(fog, carEndFrame(sx*.53,.37,true), X, .055,.042,.03,.012,12));
  }
  // predná maska: úzka horná mriežka, logo s levom, veľký spodný otvor
  bodyGroup.add(carBlob(trim, carEndFrame(0,.60,true), X, .27,.026,.06,.008));
  bodyGroup.add(carBlob(chrome, carEndFrame(0,.655,true), X, .045,.05,.03,.012,14));
  const intake=carEndFrame(0,.40,true);
  bodyGroup.add(carBlob(trim, intake, X, .40,.085,.10,.008,28));
  // ŠPZ vpredu a vzadu (fiktívne číslo, okres Levice)
  const plateMat=new THREE.MeshLambertMaterial({ map:plateTexture('LV543BO') });
  const plate=(fr,front)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(.52,.112), plateMat);
    m.position.copy(fr.p).addScaledVector(fr.n,.022); m.lookAt(m.position.clone().add(fr.n)); bodyGroup.add(m);
    const bk=new THREE.Mesh(new THREE.BoxGeometry(.54,.125,.02), trim); bk.position.copy(fr.p).addScaledVector(fr.n,.01);
    bk.lookAt(bk.position.clone().add(fr.n)); bodyGroup.add(bk); };
  plate(carEndFrame(0,.385,true),true);
  plate(carEndFrame(0,.80,false),false);
  // zadné logo + madlo piatych dverí
  bodyGroup.add(carBlob(chrome, carEndFrame(0,.93,false), X, .042,.048,.03,.012,14));
  // výfuk
  const ex=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.18,12), chrome); ex.rotation.x=Math.PI/2; ex.position.set(.45,.27,-2.03); bodyGroup.add(ex);
  // plameň nitra (viditeľný len počas nitra)
  nitroFlame=new THREE.Group(); nitroFlame.position.set(.45,.27,-2.12); nitroFlame.visible=false; bodyGroup.add(nitroFlame);
  for(const [r,l,c,o] of [[.1,.6,0x3f8cff,.55],[.055,.36,0xd8f0ff,.9]]){
    const g=new THREE.ConeGeometry(r,l,12,1,true); g.translate(0,-l/2,0); g.rotateX(Math.PI/2);   // špička smeruje dozadu
    nitroFlame.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide })));
  }
  // anténa
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(.006,.012,.32,6), trim);
  const ap=carPt(-1.55,1,{}); ant.position.set(0,ap.y+.13,ap.z-.06); ant.rotation.x=-.5; bodyGroup.add(ant);
  // kolesá
  for(const front of [true,false]) for(const side of [1,-1]) carGroup.add(buildWheel(side,front));
  scene.add(carGroup);
  CAR.phys=CAR_MODELS.p307; CAR.wb=CAR.wz[0]-CAR.wz[1];
}

/* ---------------- 6. fyzika a kolízie ---------------- */
const car={ x:0, z:0, h:0, vx:0, vz:0, y:0, bridge:null, steer:0, fwd:0, yaw:0, acc:0 };
const NITRO={ tank:1, locked:false, active:false, dur:2, recharge:10, boost:4.5 };
let offRoad=false, curRoad=null;
function nearestRoad(x,z){
  const out=[]; WORLD.roadGrid.query(x,z,out);
  let best=null;
  for(const s of out){
    const c=segClosest(x,z,s.ax,s.az,s.bx,s.bz);
    if(!best||c.d<best.d) best={...c, seg:s};
  }
  return best;
}
function physics(dt){
  const up=keys['ArrowUp']||keys['KeyW']||TOUCH.up, down=keys['ArrowDown']||keys['KeyS']||TOUCH.down;
  const left=keys['ArrowLeft']||keys['KeyA'], right=keys['ArrowRight']||keys['KeyD'];
  const hb=keys['Space']||keys['KeyB'];

  const nr=nearestRoad(car.x,car.z); curRoad=nr;
  offRoad = !nr || nr.d > (nr.seg?nr.seg.hw:3)+1.4;
  const onR=!offRoad;

  let dx=Math.cos(car.h), dz=Math.sin(car.h);      // dopredu (+x smer)
  let rx=-dz, ry=dx;                                 // vpravo
  let f=car.vx*dx+car.vz*dz, l=car.vx*rx+car.vz*ry;
  // svah: zložka tiaže v smere jazdy (do kopca brzdí, z kopca zrýchľuje)
  const slope=(surfaceH(car.x+dx*1.3,car.z+dz*1.3,car.y).h-surfaceH(car.x-dx*1.3,car.z-dz*1.3,car.y).h)/2.6;
  f -= 9.81*slope*dt;

  // jazdný model z testovacej plochy (arkádový bicyklový model): výkon klesá s rýchlosťou až po maximálku
  const CP=CAR.phys||CAR_MODELS.p307, grass=onR?1:.75;
  let acc=0, braking=false;
  if(up) acc += f>=-.5 ? (CP.power*(1-Math.max(0,f)/CP.maxSpeed)+.4)*grass : 9;          // z cúvania najprv zabrzdí
  if(down){ if(f>.5){ acc-=9.5; braking=true; } else if(f>-9) acc-=3; }                   // brzda, potom cúvanie
  // nitro (ľavý Shift): nádrž vydrží 2 s, z prázdnej sa 10 s dobíja (počas toho sa nedá použiť)
  NITRO.active = !!keys['ShiftLeft'] && !NITRO.locked && NITRO.tank>0 && f>-.5;
  if(NITRO.active){ NITRO.tank=Math.max(0,NITRO.tank-dt/NITRO.dur); acc+=CP.nitro*grass;
    if(NITRO.tank<=0){ NITRO.locked=true; showMsg('Nitro minuté – dobíja sa 10 s',1500); } }
  else{ NITRO.tank=Math.min(1,NITRO.tank+dt/NITRO.recharge);
    if(NITRO.locked && NITRO.tank>=1){ NITRO.locked=false; showMsg(IS_TOUCH?'🔥 Nitro pripravené':'🔥 Nitro pripravené (ľavý Shift)',1300); } }
  if(hb){ acc-=Math.sign(f)*Math.min(Math.abs(f)/dt,5); braking=true; }                    // ručná brzda
  // odpory: vzduch (∝ v²), dobeh pri pustenom plyne, tráva
  // odpor vzduchu podľa auta: rovnováha s výkonom pri ~97 % maximálky (BMW ~297 km/h, Peugeot ~182 km/h)
  const drag=CP.drag || (CP.drag=(CP.power*.03+.4)/((CP.maxSpeed*.97)**2));
  acc -= drag*f*Math.abs(f) + (up||down? 0 : Math.sign(f)*Math.min(Math.abs(f)/dt,.6)) + (onR? 0 : Math.sign(f)*Math.min(Math.abs(f)/dt,1.2+.03*Math.abs(f)));   // tráva: ~70 km/h
  f += acc*dt;
  // volant: plynulé natáčanie, v rýchlosti menší uhol; zatáčanie podľa rázvoru (v·tan δ / L)
  const steerIn=(left||right)? (right?1:0)-(left?1:0) : TOUCH.steer;   // joystick: plynulé riadenie
  const steerMax=.58*(1-Math.min(.72,Math.abs(f)/45));
  car.steer += (steerIn*steerMax-car.steer)*Math.min(1, dt*(steerIn?5:7));
  // bočný šmyk tlmí priľnavosť pneumatík (ručná brzda = drift, na tráve menej)
  l *= Math.exp(-(hb? 1.6 : onR? 9 : 4)*dt);
  const yaw=f*Math.tan(car.steer)/(CAR.wb||2.7)*(hb?1.25:1);
  car.h += yaw*dt;
  // rýchlosť ostáva v pôvodnom smere – auto sa za natočením „dotiahne" priľnavosťou (prirodzený šmyk)
  car.vx=dx*f+rx*l; car.vz=dz*f+ry*l;
  car.x+=car.vx*dt; car.z+=car.vz*dt;
  car.fwd=f; car.yaw=yaw; car.acc=acc; car.braking=braking; car.hb=hb;
  dx=Math.cos(car.h); dz=Math.sin(car.h); rx=-dz; ry=dx;

  // stopy pneumatík (drift)
  const sp=Math.hypot(car.vx,car.vz);
  if((hb&&sp>5)||Math.abs(l)>4){
    for(const s of [-1,1]){
      const sx=car.x-dx*1.35+rx*s*.8, sz=car.z-dz*1.35+ry*s*.8;
      SKIDS.push({x:sx, z:sz, y:groundH(sx,sz), a:.3});
      if(SKIDS.length>MAX_SKIDS) SKIDS.shift();
    }
  }

  // most: zábradlie drží auto na mostovke (okrem koncov), pod mostom sa jazdí normálne
  const sb=surfaceH(car.x,car.z,car.y);
  car.bridge=sb.seg && !sb.seg.ramp? sb.seg.B : null;
  if(sb.seg && !sb.seg.rail && !sb.seg.ramp && sb.d>1e-6 && sb.seg.B.ends.every(e=>Math.hypot(car.x-e.x,car.z-e.z)>4)){
    const lim=sb.seg.hw+1.35-.95;
    if(sb.d>lim){ const nx=sb.ox/sb.d, nz=sb.oz/sb.d, push=sb.d-lim; car.x-=nx*push; car.z-=nz*push;
      const vn=car.vx*nx+car.vz*nz; if(vn>0){ car.vx-=vn*1.4*nx; car.vz-=vn*1.4*nz; } }
  }
  // zrážky s budovami (kruh vs polygón)
  const out=[]; WORLD.bldGrid.query(car.x,car.z,out);
  for(const b of out){
    if(Math.hypot(b.cx-car.x,b.cz-car.z)>b.rad+2) continue;
    if(b.canopy || b.ghost) continue;                        // prístrešok / lávka / vynechaná budova pod mostom
    if(b.type==='pier' && car.bridge) continue;              // pilier mosta – len pre autá pod mostom
    if(b.yT!==undefined && b.yT<car.y+.2) continue;           // strecha budovy je pod autom (auto ide po moste nad ňou)
    if(b.passages){                                          // prejazd budovou: auto drží v tuneli
      let inP=false;
      for(const q of b.passages){
        const L=Math.hypot(q.bx-q.ax,q.bz-q.az)||1, ux=(q.bx-q.ax)/L, uz=(q.bz-q.az)/L;
        const t=(car.x-q.ax)*ux+(car.z-q.az)*uz, o=-(car.x-q.ax)*uz+(car.z-q.az)*ux;
        if(t>-1.5 && t<L+1.5 && Math.abs(o)<q.hw+.4){
          inP=true; const lim=Math.max(.2,q.hw-.95);
          if(t>0 && t<L && Math.abs(o)>lim){ const sh=Math.sign(o)*(Math.abs(o)-lim); car.x+=uz*sh; car.z-=ux*sh;
            const vn=-car.vx*uz+car.vz*ux; if(vn*Math.sign(o)>0){ car.vx+=uz*vn; car.vz-=ux*vn; } }
        }
      }
      if(inP) continue;
    }
    // najbližší bod na polygónovom obvode
    let md=1e9, mx=0, mz=0;
    for(let i=0;i<b.pts.length;i++){
      const a=b.pts[i], c=b.pts[(i+1)%b.pts.length];
      const q=segClosest(car.x,car.z,a.x,a.z,c.x,c.z);
      if(q.d<md){ md=q.d; mx=q.x; mz=q.z; }
    }
    const inside=pointInPoly(car.x,car.z,b.pts);
    if(inside || md<1.35){
      let nx=car.x-mx, nz=car.z-mz; const L=Math.hypot(nx,nz);
      if(L>1e-6){ nx/=L; nz/=L; } else { nx=0; nz=1; }
      if(inside){ nx=-nx; nz=-nz; car.x=mx+nx*1.35; car.z=mz+nz*1.35; }
      else { const push=1.35-md; car.x+=nx*push; car.z+=nz*push; }
      const vn=car.vx*nx+car.vz*nz;
      if(vn<0){ car.vx-=vn*1.5*nx; car.vz-=vn*1.5*nz; }
    }
  }
  busCollide();                                              // autobusy Arriva
  // stromy (kmeň = kruh)
  if(WORLD.treeGrid){
    const tr=[]; WORLD.treeGrid.query(car.x,car.z,tr);
    for(const t of tr){
      let nx=car.x-t.x, nz=car.z-t.z; const d=Math.hypot(nx,nz), R=1.35+t.r;
      if(d<R && d>1e-6){ nx/=d; nz/=d; car.x=t.x+nx*R; car.z=t.z+nz*R;
        const vn=car.vx*nx+car.vz*nz; if(vn<0){ car.vx-=vn*1.5*nx; car.vz-=vn*1.5*nz; } }
    }
  }
  // rieka / voda
  if(!onR) for(const s of WORLD.riverSegs){
    const c=segClosest(car.x,car.z,s.ax,s.az,s.bx,s.bz);
    if(c.d < s.hw+1.2){
      let nx=car.x-c.x, nz=car.z-c.z; const L=Math.hypot(nx,nz)||1; nx/=L; nz/=L;
      car.x=c.x+nx*(s.hw+1.2); car.z=c.z+nz*(s.hw+1.2);
      const vn=car.vx*nx+car.vz*nz;
      if(vn<0){ car.vx-=vn*1.3*nx; car.vz-=vn*1.3*nz; }
    }
  }
  // hranice sveta
  const M=20;
  if(car.x<WORLD.minX+M){car.x=WORLD.minX+M;car.vx=Math.abs(car.vx)*.4;}
  if(car.x>WORLD.maxX-M){car.x=WORLD.maxX-M;car.vx=-Math.abs(car.vx)*.4;}
  if(car.z<WORLD.minZ+M){car.z=WORLD.minZ+M;car.vz=Math.abs(car.vz)*.4;}
  if(car.z>WORLD.maxZ-M){car.z=WORLD.maxZ-M;car.vz=-Math.abs(car.vz)*.4;}
}

/* ---------------- 7. chodci ---------------- */
/* Chodníky = pásy 0,75 m za okrajom vozovky. Delia sa na úseky medzi križovatkami
   (mimo vozoviek a budov); na konci úseku chodec prejde cez cestu / za roh na susedný úsek. */
const PED_HW=new Set(['primary','secondary','tertiary','residential','unclassified','living_street']);
const PED_N=280;          // počet chodcov naraz
const PAX_N=32;           // cestujúci na stanici (rovnaké modely, inštancie za chodcami)
const PED_R=230;          // do akej vzdialenosti od auta sa rozmiestňujú (m)
const PED_FAR=290;        // ďalej → presunú sa bližšie k autu
const WALK_STEP=3;        // vzdialenosť bodov chodníka (m)
let CAR_HL=2.2, CAR_HW=.93; const PED_RAD=.3;     // polovičná dĺžka/šírka auta – podľa zvoleného modelu
let WALKS=[], walkGrid=null, walkEnds=null;
const PEDS=[];
const _qb=[], _qr=[], _qw=[], _qe=[];
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[(Math.random()*a.length)|0];
const angWrap=a=>{ while(a>Math.PI) a-=2*Math.PI; while(a<-Math.PI) a+=2*Math.PI; return a; };

function inBuilding(x,z){
  WORLD.bldGrid.query(x,z,_qb);
  for(const b of _qb){ if(b.ghost || Math.abs(b.cx-x)>b.rad||Math.abs(b.cz-z)>b.rad) continue; if(pointInPoly(x,z,b.pts)) return true; }
  return false;
}
// vozovka ulice, cez ktorú sa smie len po priechode (účelové cesty a obytné zóny sa dajú prejsť kdekoľvek)
function onStreet(x,z){
  WORLD.roadGrid.query(x,z,_qr);
  for(const s of _qr){ if(s.rank>6) continue; if(pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)<s.hw) return true; }
  return false;
}
// pretína úsečka os takejto ulice?
function crossesStreet(x0,z0,x1,z1){
  const segs=new Set(); for(const [x,z] of [[x0,z0],[(x0+x1)/2,(z0+z1)/2],[x1,z1]]) for(const s of WORLD.roadGrid.query(x,z,_qr)) segs.add(s);
  const side=(ax,az,bx,bz,px,pz)=>(bx-ax)*(pz-az)-(bz-az)*(px-ax);
  for(const s of segs){ if(s.rank>6) continue;
    if(side(s.ax,s.az,s.bx,s.bz,x0,z0)*side(s.ax,s.az,s.bx,s.bz,x1,z1)<0 && side(x0,z0,x1,z1,s.ax,s.az)*side(x0,z0,x1,z1,s.bx,s.bz)<0) return true; }
  return false;
}
function onCarriageway(x,z,extra,layer){   // layer: true = len mosty, false = len cesty na teréne
  WORLD.roadGrid.query(x,z,_qr);
  for(const s of _qr){ if(layer!==undefined && !!(s.road&&s.road.bridge)!==layer) continue;
    if(pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)<s.hw+extra) return true; }
  return false;
}
// rovnobežka s polyline vo vzdialenosti off (+ vľavo, − vpravo), s pokosom v zákrutách
function offsetLine(pts, off){
  const n=pts.length, out=[];
  for(let i=0;i<n;i++){
    let dx0=0,dz0=0,dx1=0,dz1=0;
    if(i>0){ dx0=pts[i].x-pts[i-1].x; dz0=pts[i].z-pts[i-1].z; const l=Math.hypot(dx0,dz0)||1; dx0/=l; dz0/=l; }
    if(i<n-1){ dx1=pts[i+1].x-pts[i].x; dz1=pts[i+1].z-pts[i].z; const l=Math.hypot(dx1,dz1)||1; dx1/=l; dz1/=l; }
    if(i===0){ dx0=dx1; dz0=dz1; } if(i===n-1){ dx1=dx0; dz1=dz0; }
    let mx=-dz0-dz1, mz=dx0+dx1; const ml=Math.hypot(mx,mz); let sc=1;
    if(ml<1e-3){ mx=-dz0; mz=dx0; } else { mx/=ml; mz/=ml; sc=1/Math.max(.5, mx*-dz0+mz*dx0); }
    out.push({ x:pts[i].x+mx*off*sc, z:pts[i].z+mz*off*sc });
  }
  return out;
}
function buildWalkways(){
  WALKS=[]; walkGrid=makeGrid(40); walkEnds=makeGrid(20);
  const W=WORLD, M=25;
  const ok=(x,z,br)=> x>W.minX+M && x<W.maxX-M && z>W.minZ+M && z<W.maxZ-M && !onCarriageway(x,z,.35,br) && (br || !inBuilding(x,z));
  for(const r of W.roads){
    if(!PED_HW.has(r.hw) || r.len<12) continue;
    const off=(HW_CLASS[r.hw]||3)+.75;
    for(const side of [1,-1]){
      let run=[];
      const br=!!r.bridge, flush=()=>{ if(run.length>=4) addWalk(run, br? r : null); run=[]; };
      walkPolyline(offsetLine(r.pts, off*side), WALK_STEP, 0, (x,z)=>{ if(ok(x,z,br)) run.push({x,z}); else flush(); });
      flush();
    }
  }
  // prepojenia koncov (cez cestu alebo za roh) – vopred, aby chodci nechodili cez budovy
  for(const w of WALKS) for(const end of [0,1]){
    const a=w.pts[end?w.pts.length-1:0]; w.links[end]=[];
    walkEnds.query(a.x,a.z,_qe);
    for(const e of _qe){
      if(e.w===w) continue;
      const b=e.w.pts[e.end?e.w.pts.length-1:0], d=Math.hypot(b.x-a.x,b.z-a.z);
      if(d<1 || d>18) continue;
      let blocked=false;
      for(let k=1;k<6;k++){ const x=a.x+(b.x-a.x)*k/6, z=a.z+(b.z-a.z)*k/6;
        if(inBuilding(x,z) || onStreet(x,z)){ blocked=true; break; } }      // cez ulicu sa nechodí mimo priechodu
      if(!blocked && !crossesStreet(a.x,a.z,b.x,b.z)) w.links[end].push({ w:e.w, end:e.end, road:false });
    }
  }
  // priechody pre chodcov: spoja najbližšie body chodníkov na oboch stranách zebry
  let nx=0;
  const nearPt=(x,z)=>{ walkGrid.query(x,z,_qw); let bw=null, bi=0, bd=3.5;
    for(const w of _qw) for(let i=0;i<w.pts.length;i++){ const d=Math.hypot(w.pts[i].x-x,w.pts[i].z-z); if(d<bd){ bd=d; bw=w; bi=i; } }
    return bw && { w:bw, i:bi }; };
  for(const c of W.xings||[]){
    const o=c.hw+.75, A=nearPt(c.x-c.dz*o, c.z+c.dx*o), B=nearPt(c.x+c.dz*o, c.z-c.dx*o);
    if(!A || !B || A.w===B.w) continue;
    for(const [P,Q] of [[A,B],[B,A]]){ if(!P.w.xg) P.w.xg=new Map(); const l=P.w.xg.get(P.i)||[]; l.push({ c, w:Q.w, i:Q.i }); P.w.xg.set(P.i,l); }
    c.walk=true; nx++;
  }
  console.log('Chodníky: '+WALKS.length+' úsekov, '+Math.round(WALKS.reduce((s,w)=>s+w.pts.length,0)*WALK_STEP/1000)+' km, priechodov '+nx+'/'+(W.xings||[]).length);
}
function addWalk(pts, deckRoad){
  const w={ id:WALKS.length, pts, links:[[],[]], deck:deckRoad||null };
  WALKS.push(w);
  for(let i=0;i<pts.length;i+=3) walkGrid.add(pts[i].x, pts[i].z, w);
  walkGrid.add(pts[pts.length-1].x, pts[pts.length-1].z, w);
  walkEnds.add(pts[0].x, pts[0].z, { w, end:0 });
  walkEnds.add(pts[pts.length-1].x, pts[pts.length-1].z, { w, end:1 });
}

/* --- vzhľad --- */
const SHIRTS=[0xd8433a,0x2f6fb5,0x3d9b5a,0xe0a526,0x7b4bb0,0xf2f2f2,0x2b2f36,0xe07a3a,0x47a7b8,0xc94f86,0x8a6d4b,0x5a7d2a,0xb8c2cc,0x9c2f3f,
             0xff1a1a,0xff4d00,0xe60073,0x00bfff,0xffd700,0x00ff7f,0xff69b4,0x8a2be2];   // aj pestré farby (rómska komunita v Leviciach)
const PANTS=[0x2b3a55,0x23262b,0x4a4f57,0x6b5a45,0x31476e,0x8c8270,0x3b3f2e,0x000080,0x800000,0x006400,0x4b0082];
const SKIN=[0xf1c9a5,0xe3b48c,0xd7a27a,0xb57a52,0x8a5a3a,0xf5d5b8];
const HAIR=[0x2a1d14,0x4a2f1c,0x6b4423,0xc9a35a,0x1a1a1a,0x9a9a9a,0xd8d0c0,0x8a3b1e];
// hlášky chodcov: každý chodec hovorí po rómsky, po slovensky alebo po maďarsky (každé s pravdepodobnosťou 1/3)
const SAY={
  rom:{ // rómsky (v zátvorke význam)
    hit:['Jaj, Devla!',          // Ježiši, Bože!
         'Sal dilino?!',         // Si blázon?!
         'Jaj, mro pindro!',     // Jaj, moja noha!
         'Dikh, kaj džas!',      // Pozeraj, kam ideš!
         'So kerdžal?!',         // Čo si to urobil?!
         'Ačh, dilino!',         // Stoj, blázon!
         'Dža lokes!'],          // Choď pomaly!
    horn:['So keres?!',          // Čo robíš?!
          'Lokes, lokes!',       // Pomaly, pokoj!
          'Lačhes, lačhes…',     // Dobre, dobre…
          'Mukh man!',           // Nechaj ma!
          'Džav, džav!'],        // Idem, idem!
    dodge:['Ajaj, dikh!',        // Jaj, pozor!
           'Ačh!',               // Stoj!
           'Dža lokes!',         // Spomaľ!
           'Sal dilino?!'] },    // Si blázon?!
  sk:{
    hit:['Au! Dávaj pozor!','Ty si normálny?!','Jaj, moja noha!','Kto ti dal vodičák?!','Zavolám policajtov!','Pomaly, šofér!','Však tu je chodník!','Ježiši Mária!'],
    horn:['Čo trúbiš?!','Pokoj, pokoj!','Ideš ako blázon!','No dobre, dobre…','Veď idem!'],
    dodge:['Hej, pozor!','Uff, to bolo tesne!','Spomaľ!','Ty pirát!'] },
  hu:{ // po maďarsky (v zátvorke význam)
    hit:['Jaj, a lábam!',               // Jaj, moja noha!
         'Megőrültél?!',                // Zbláznil si sa?!
         'Vigyázz már!',                // Dávaj už pozor!
         'Ki adott neked jogsit?!',     // Kto ti dal vodičák?!
         'Hívom a rendőrséget!',        // Volám políciu!
         'Lassabban, sofőr!',           // Pomalšie, šofér!
         'Ez itt járda!',               // Tu je chodník!
         'Jézus Mária!'],               // Ježiši Mária!
    horn:['Mit dudálsz?!',              // Čo trúbiš?!
          'Nyugi, nyugi!',              // Pokoj, pokoj!
          'Jól van, jól van…',          // Dobre, dobre…
          'Megyek már!',                // Veď už idem!
          'Úgy hajtasz, mint egy őrült!'],   // Jazdíš ako blázon!
    dodge:['Hé, vigyázz!',              // Hej, pozor!
           'Ez necces volt!',           // To bolo tesne!
           'Lassíts!',                  // Spomaľ!
           'Te őrült!'] }               // Ty blázon!
};
const SAY_LANGS=['rom','sk','hu'];
let pedIM=null;
function initPeds(){
  const mat=()=>new THREE.MeshLambertMaterial({ color:0xffffff });
  const mk=(geo,n)=>{ const m=new THREE.InstancedMesh(geo,mat(),n); m.frustumCulled=false; m.castShadow=true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
  const leg=new THREE.BoxGeometry(.15,.84,.17); leg.translate(0,-.42,0);
  const arm=new THREE.BoxGeometry(.11,.6,.12); arm.translate(0,-.3,0);
  const torso=new THREE.BoxGeometry(.42,.6,.25); torso.translate(0,.3,0);
  const head=new THREE.SphereGeometry(.125,8,6); head.translate(0,.125,0);
  const hair=new THREE.BoxGeometry(.26,.1,.27); hair.translate(0,.05,-.01);
  const NT=PED_N+PAX_N+CYC_N;   // za chodcami cestujúci na stanici a jazdci na bicykloch
  pedIM={ leg:mk(leg,NT*2), arm:mk(arm,NT*2), torso:mk(torso,NT), head:mk(head,NT), hair:mk(hair,NT) };
  const c=new THREE.Color();
  for(let k=0;k<NT;k++){        // farby sa nastavia pri rozmiestnení, tu len vytvoriť instanceColor
    for(const m of [pedIM.torso,pedIM.head,pedIM.hair]) m.setColorAt(k,c.setHex(0xffffff));
    for(const m of [pedIM.leg,pedIM.arm]){ m.setColorAt(2*k,c); m.setColorAt(2*k+1,c); }
  }
  for(let k=0;k<PED_N;k++) PEDS.push({ k, active:false });
  for(let k=PED_N;k<NT;k++) hidePed(k);                                // cestujúcich zatiaľ nevidno
  initBubble();
}
function colorPed(p){
  const c=new THREE.Color(), k=p.k;
  c.setHex(pick(SHIRTS)); pedIM.torso.setColorAt(k,c);
  const sleeve=Math.random()<.6? c.clone() : new THREE.Color(pick(SKIN));
  pedIM.arm.setColorAt(2*k,sleeve); pedIM.arm.setColorAt(2*k+1,sleeve);
  c.setHex(pick(PANTS)); pedIM.leg.setColorAt(2*k,c); pedIM.leg.setColorAt(2*k+1,c);
  c.setHex(pick(SKIN)); pedIM.head.setColorAt(k,c);
  c.setHex(pick(HAIR)); pedIM.hair.setColorAt(k,c);
  for(const m of Object.values(pedIM)) m.instanceColor.needsUpdate=true;
}

/* --- rozmiestnenie --- */
function spawnPed(p, rMin, rMax){
  for(let t=0;t<14;t++){
    const a=Math.random()*Math.PI*2, r=Math.sqrt(rnd(rMin*rMin, rMax*rMax));
    const x=car.x+Math.cos(a)*r, z=car.z+Math.sin(a)*r;
    if(Math.random() > .3+.7*Math.exp(-Math.hypot(x,z)/800)) continue;   // v centre mesta viac ľudí
    walkGrid.query(x,z,_qw); if(!_qw.length) continue;
    const w=_qw[(Math.random()*_qw.length)|0], i=(Math.random()*w.pts.length)|0, q=w.pts[i];
    const d=Math.hypot(q.x-car.x,q.z-car.z); if(d<rMin*.8 || d>rMax*1.1) continue;
    Object.assign(p,{ active:true, x:q.x, z:q.z, y:0, vy:0, vx:0, vz:0, w, i, dir:Math.random()<.5?1:-1,
      gy:w.deck&&w.deck.deckH? deckAtRoad(w.deck,q.x,q.z) : groundH(q.x,q.z),
      h:Math.random()*7, spd:rnd(1.05,1.55), st:'walk', t:0, ph:Math.random()*7, sw:0, armS:.06, tilt:0, spin:0,
      sc:rnd(.9,1.08), wd:rnd(.9,1.18), react:rnd(2.5,9), careful:Math.random()<.85, talkT:0, lang:pick(SAY_LANGS) });
    colorPed(p);
    return true;
  }
  return false;
}
function spawnAllPeds(){
  for(const p of PEDS) spawnPed(p, 6, PED_R);
}
// najbližší bod chodníka na tej istej strane ulice (po páde / úskoku sa chodec vráti na chodník, cez cestu nejde)
function resnap(p){
  walkGrid.query(p.x,p.z,_qw);
  const cand=[];
  for(const w of _qw) for(let i=0;i<w.pts.length;i++){ const d=Math.hypot(w.pts[i].x-p.x, w.pts[i].z-p.z); if(d<45) cand.push({ w, i, d }); }
  cand.sort((a,b)=>a.d-b.d);
  let best=cand[0]||null;
  for(let k=0;k<Math.min(cand.length,12);k++){ const c=cand[k], q=c.w.pts[c.i]; if(!crossesStreet(p.x,p.z,q.x,q.z)){ best=c; break; } }
  if(best){ p.w=best.w; p.i=best.i; }
  p.st='walk';
}
// koniec úseku chodníka → pokračuj na susedný (príp. cez cestu), inak sa otoč
function walkEnd(p){
  const end=p.dir>0?1:0, opts=p.w.links[end];
  if(opts.length && Math.random()<.85){
    const o=pick(opts), q=o.w.pts[o.end?o.w.pts.length-1:0];
    Object.assign(p,{ st:'cross', tx:q.x, tz:q.z, nw:o.w, ni:o.end?o.w.pts.length-1:0, ndir:o.end?-1:1,
      wait:o.road && p.careful, t:0 });
  }else{
    p.dir=-p.dir; p.i=Math.max(0,Math.min(p.w.pts.length-1, p.i+p.dir));
    if(Math.random()<.3){ p.st='idle'; p.t=rnd(1,4); }
  }
}
// ide auto smerom k bodu x,z?
function carThreat(x,z,range){
  const sp=Math.hypot(car.vx,car.vz); if(sp<3) return false;
  const px=x-car.x, pz=z-car.z, d=Math.hypot(px,pz); if(d>range) return false;
  return (px*car.vx+pz*car.vz)/sp > -4;
}
function startRun(p, ux, uz, speed, time){
  p.st='run'; p.vx=ux*speed; p.vz=uz*speed; p.t=time; if(p.y<=0) p.vy=1.6;
}
function dodge(p, lat){
  const sp=Math.hypot(car.vx,car.vz)||1;
  const s=Math.sign(lat)||(Math.random()<.5?1:-1);
  const nx=-car.vz/sp*s, nz=car.vx/sp*s, speed=rnd(4.2,5.6);
  startRun(p, nx, nz, speed, Math.max(.35,(2.9-Math.abs(lat))/speed)+.25);
  if(Math.random()<.25) say(p, pick(SAY[p.lang].dodge));
}
function knock(p, sp, ly){
  const ux=car.vx/sp, uz=car.vz/sp, side=Math.sign(ly)||1;
  let vx=car.vx*.55 - uz*side*(2.5+sp*.3), vz=car.vz*.55 + ux*side*(2.5+sp*.3);
  const hv=Math.hypot(vx,vz), cap=17; if(hv>cap){ vx*=cap/hv; vz*=cap/hv; }
  Object.assign(p,{ st:'fly', vx, vz, vy:2.6+sp*.16, y:Math.max(p.y,.05), spin:rnd(-5,5)*Math.min(1,sp/18),
    h:Math.atan2(-uz,-ux) });
  car.vx*=.86; car.vz*=.86;
  thud(Math.min(1,sp/20));
  say(p, pick(SAY[p.lang].hit));
  addHit();
}
let hornT=0;
function hornScare(){
  const sp=Math.hypot(car.vx,car.vz), fx=Math.cos(car.h), fz=Math.sin(car.h);
  let talk=false;
  for(const p of PEDS){
    if(!p.active || p.st==='fly' || p.st==='down' || p.st==='getup') continue;
    const px=p.x-car.x, pz=p.z-car.z, d=Math.hypot(px,pz); if(d>30) continue;
    const along=px*fx+pz*fz, lat=-px*fz+pz*fx;
    if(along>-3 && Math.abs(lat)<4 && d<30){
      const s=Math.sign(lat)||1; startRun(p, -fz*s, fx*s, rnd(4,5.4), (4.5-Math.abs(lat))/4.5+.3);
    }else if(d<18 && p.st!=='run'){
      p.st='idle'; p.t=rnd(.8,1.6); p.h=Math.atan2(-pz,-px); if(p.y<=0) p.vy=2.3;
    }else continue;
    if(!talk && Math.random()<.5 && sp<25){ say(p, pick(SAY[p.lang].horn)); talk=true; }
  }
}

/* --- pohyb + animácia --- */
const _e=new THREE.Euler(0,0,0,'YXZ'), _e2=new THREE.Euler(), _qt=new THREE.Quaternion(),
      _v=new THREE.Vector3(), _sv=new THREE.Vector3(), _B=new THREE.Matrix4(), _L=new THREE.Matrix4(), _Mx=new THREE.Matrix4(),
      _ZERO=new THREE.Matrix4().makeScale(0,0,0);
let spawnBudget=0;
function updatePeds(dt, live){
  if(!pedIM) return;
  const sp=Math.hypot(car.vx,car.vz), fx=Math.cos(car.h), fz=Math.sin(car.h);
  spawnBudget=Math.min(spawnBudget+dt*60, 6);
  for(const p of PEDS){
    if(!p.active || Math.hypot(p.x-car.x,p.z-car.z)>PED_FAR){
      if(spawnBudget>=1){ spawnBudget--; if(!spawnPed(p, 150, PED_R)) p.active=false; }
      if(!p.active){ hidePed(p.k); continue; }
    }
    let mx=0, mz=0, moved=0;
    if(live){
      // --- auto: zrážka / uhýbanie ---
      const px=p.x-car.x, pz=p.z-car.z;
      if(Math.abs(px)<35 && Math.abs(pz)<35 && p.st!=='fly' && p.st!=='down' && p.st!=='getup'){
        const lx=px*fx+pz*fz, ly=-px*fz+pz*fx;
        const ex=CAR_HL+PED_RAD-Math.abs(lx), ey=CAR_HW+PED_RAD-Math.abs(ly);
        if(ex>0 && ey>0 && p.y<1.2){
          if(sp>3.2) knock(p, sp, ly);
          else if(ex<ey){ const s=Math.sign(lx)||1; p.x+=fx*s*ex; p.z+=fz*s*ex; }
          else { const s=Math.sign(ly)||1; p.x+=-fz*s*ey; p.z+=fx*s*ey; }
        }else if(sp>3 && p.st!=='run'){
          const along=(px*car.vx+pz*car.vz)/sp, lat=(car.vx*pz-car.vz*px)/sp;
          if(along>0 && along<4+sp*1.1 && Math.abs(lat)<2.8 && Math.random()<1-Math.exp(-p.react*dt)) dodge(p, lat);
        }
      }
      if(p.lxT>0) p.lxT-=dt;
      // --- stavy ---
      switch(p.st){
        case 'walk': case 'cross': {
          let tx, tz, spd=p.spd;
          if(p.st==='cross'){
            if(p.wait){ p.t+=dt; if(!carThreat(p.tx,p.tz,38) || p.t>9) p.wait=false; else break; }
            tx=p.tx; tz=p.tz; spd*=1.25;
          }else{ const q=p.w.pts[p.i]; tx=q.x; tz=q.z; }
          const dx=tx-p.x, dz=tz-p.z, d=Math.hypot(dx,dz), step=spd*dt;
          if(d<=step){ p.x=tx; p.z=tz; moved=d;
            if(p.st==='cross'){ p.st='walk'; p.w=p.nw; p.i=p.ni; p.dir=p.ndir; }
            else if(p.w.xg && p.w.xg.has(p.i) && (p.lxT<=0 || !p.lxT || p.lx!==p.w.xg.get(p.i)[0].c) && Math.random()<.5){
              const o=pick(p.w.xg.get(p.i)), q=o.w.pts[o.i];          // po zebre na druhú stranu ulice
              Object.assign(p,{ st:'cross', tx:q.x, tz:q.z, nw:o.w, ni:o.i, ndir:Math.random()<.5?1:-1, wait:p.careful, t:0, lx:o.c, lxT:25 }); }
            else{ p.i+=p.dir;
              if(p.i<0 || p.i>=p.w.pts.length){ p.i-=p.dir; walkEnd(p); }
              else if(Math.random()<.004){ p.st='idle'; p.t=rnd(1.5,5); } }
          }else{ mx=dx/d; mz=dz/d; p.x+=mx*step; p.z+=mz*step; moved=step; }
          break;
        }
        case 'idle':
          p.t-=dt; if(p.t<=0) p.st='walk';
          break;
        case 'run': {
          const nx=p.x+p.vx*dt, nz=p.z+p.vz*dt;
          if(!inBuilding(nx,nz)){ p.x=nx; p.z=nz; moved=Math.hypot(p.vx,p.vz)*dt; mx=p.vx; mz=p.vz; }
          p.t-=dt; if(p.t<=0){ p.st='idle'; p.t=rnd(.4,1.2); p.h=Math.atan2(car.z-p.z,car.x-p.x); p.after='resnap'; }
          break;
        }
        case 'fly': {
          const nx=p.x+p.vx*dt, nz=p.z+p.vz*dt;
          if(inBuilding(nx,nz)){ p.vx*=-.3; p.vz*=-.3; } else { p.x=nx; p.z=nz; }
          p.h+=p.spin*dt;
          p.tilt+=(-Math.PI/2-p.tilt)*Math.min(1,dt*7);
          if(p.y<=0 && p.vy<=0){ p.st='down'; p.t=rnd(2,3.2); p.vx*=.4; p.vz*=.4; }
          break;
        }
        case 'down': {
          const nx=p.x+p.vx*dt, nz=p.z+p.vz*dt;
          if(!inBuilding(nx,nz)){ p.x=nx; p.z=nz; }
          const fr=Math.max(0,1-5*dt); p.vx*=fr; p.vz*=fr;
          p.tilt+=(-Math.PI/2-p.tilt)*Math.min(1,dt*10);
          p.t-=dt; if(p.t<=0){ p.st='getup'; p.t=.8; }
          break;
        }
        case 'getup':
          p.tilt*=Math.max(0,1-dt*5); p.t-=dt;
          if(p.t<=0){ p.tilt=0;
            const ax=p.x-car.x, az=p.z-car.z, d=Math.hypot(ax,az)||1;
            startRun(p, ax/d, az/d, rnd(3,4), rnd(1.2,2)); p.vy=0; }   // odbehne od auta
          break;
      }
      if(p.st==='walk' && p.after==='resnap'){ p.after=null; resnap(p); }
      // gravitácia (poskoky, let)
      if(p.y>0 || p.vy>0){ p.vy-=9.8*dt; p.y+=p.vy*dt; if(p.y<0){ p.y=0; p.vy=0; } }
      // otáčanie do smeru pohybu
      if(moved>0 && (mx||mz) && p.st!=='fly'){ const want=Math.atan2(mz,mx); p.h+=angWrap(want-p.h)*Math.min(1,dt*9); }
      // kroky
      const running=p.st==='run';
      p.ph+=moved/(running?1.9:1.25)*Math.PI;
      const amp=moved>0? (running?.95:.5) : 0;
      p.sw+=(Math.sin(p.ph)*amp-p.sw)*Math.min(1,dt*14);
      const armWant= p.st==='fly'||p.st==='down' ? 1.25 : running ? .45 : .06;
      p.armS+=(armWant-p.armS)*Math.min(1,dt*8);
    }
    drawPed(p);
  }
  for(const m of Object.values(pedIM)) m.instanceMatrix.needsUpdate=true;
  updateBubble(dt);
}
function hidePed(k){
  pedIM.torso.setMatrixAt(k,_ZERO); pedIM.head.setMatrixAt(k,_ZERO); pedIM.hair.setMatrixAt(k,_ZERO);
  for(const m of [pedIM.leg,pedIM.arm]){ m.setMatrixAt(2*k,_ZERO); m.setMatrixAt(2*k+1,_ZERO); }
}
function part(mesh, idx, ox,oy,oz, rx,rz){
  _L.makeRotationFromEuler(_e2.set(rx,0,rz)); _L.setPosition(ox,oy,oz);
  _Mx.multiplyMatrices(_B,_L); mesh.setMatrixAt(idx,_Mx);
}
function drawPed(p){
  const k=p.k, s=p.sw, flail=(p.st==='fly')? Math.sin(performance.now()/40+k)*.9 : 0;
  _e.set(p.tilt, Math.PI/2-p.h, 0); _qt.setFromEuler(_e);
  p.gy=surfaceH(p.x,p.z,p.gy===undefined?groundH(p.x,p.z):p.gy,2.8).h;      // na moste po mostovke, pod mostom po zemi
  _v.set(p.x, p.gy+ROAD_Y+p.y+.13*Math.abs(Math.sin(p.tilt)), p.z); _sv.set(p.sc*p.wd, p.sc, p.sc);
  _B.compose(_v,_qt,_sv);
  const legSpread=(p.st==='down'||p.st==='fly')? .25 : 0;
  part(pedIM.leg, 2*k,    .1,.86,0,  s+flail,  legSpread);
  part(pedIM.leg, 2*k+1, -.1,.86,0, -s-flail, -legSpread);
  part(pedIM.arm, 2*k,    .27,1.42,0, -s*.8-flail,  p.armS);
  part(pedIM.arm, 2*k+1, -.27,1.42,0,  s*.8+flail, -p.armS);
  part(pedIM.torso, k, 0,.86,0, 0,0);
  part(pedIM.head,  k, 0,1.47,0, 0,0);
  part(pedIM.hair,  k, 0,1.66,0, 0,0);
}

/* --- bublina s textom nad chodcom --- */
let bubble=null;
function initBubble(){
  const cv=document.createElement('canvas'); cv.width=512; cv.height=112;
  const tex=new THREE.CanvasTexture(cv);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, transparent:true, depthWrite:false, depthTest:false }));
  sp.scale.set(7.3,1.6,1); sp.visible=false; sp.renderOrder=20; scene.add(sp);
  bubble={ sp, cv, tex, ped:null, t:0 };
}
function say(p, text){
  if(!bubble || (bubble.t>1.2 && bubble.ped!==p)) return;      // neprerušuj čerstvú bublinu iného chodca
  const g=bubble.cv.getContext('2d'), W=512, H=112;
  g.clearRect(0,0,W,H);
  g.font='700 38px Segoe UI, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  const tw=Math.min(W-20, g.measureText(text).width+44), x0=(W-tw)/2;
  g.fillStyle='rgba(255,255,255,.95)'; g.strokeStyle='#1c2230'; g.lineWidth=4;
  g.beginPath(); g.moveTo(x0+18,6); g.lineTo(x0+tw-18,6); g.quadraticCurveTo(x0+tw-2,6,x0+tw-2,24);
  g.lineTo(x0+tw-2,66); g.quadraticCurveTo(x0+tw-2,84,x0+tw-18,84); g.lineTo(W/2+12,84); g.lineTo(W/2,104);
  g.lineTo(W/2-12,84); g.lineTo(x0+18,84); g.quadraticCurveTo(x0+2,84,x0+2,66); g.lineTo(x0+2,24);
  g.quadraticCurveTo(x0+2,6,x0+18,6); g.closePath(); g.fill(); g.stroke();
  g.fillStyle='#1c2230'; g.fillText(text, W/2, 46, W-40);
  bubble.tex.needsUpdate=true; bubble.ped=p; bubble.t=2.4; bubble.sp.visible=true;
}
function updateBubble(dt){
  if(!bubble || !bubble.ped) return;
  bubble.t-=dt;
  const p=bubble.ped;
  if(bubble.t<=0 || !p.active){ bubble.sp.visible=false; bubble.ped=null; return; }
  bubble.sp.position.set(p.x, (p.gy===undefined?groundH(p.x,p.z):p.gy)+p.y+(p.st==='down'?1.6:2.9), p.z);
  bubble.sp.material.opacity=Math.min(1,bubble.t*3);
}

/* ---------------- 7b. autobusy Arriva (NPC) ----------------
   Model podľa medzimestského/mestského autobusu (12 m, 2 nápravy) v tyrkysovom laku dopravcu
   (farby a nápis, nie logo). Jazdia vpravo po skutočných trasách liniek MHD Levice (OSM relácie route=bus),
   zastavujú na zastávkach svojej linky, na konečnej postoja a brzdia pred autom, chodcami aj iným autobusom. */
const BUS_N=10, BUS_L=12.1, BUS_W=2.55, BUS_H=3.05, BUS_AXF=3.4, BUS_AXR=-2.72, BUS_WB=6.12;
const BUSES=[];
let busNet=null, busGeo=null;
const BUS_TEAL='#13a6c6', BUS_TEAL_D='#0e8fb0', BUS_GLASS='#16222b';
function busTextures(){
  const mk=(w,h,f)=>{ const cv=document.createElement('canvas'); cv.width=w; cv.height=h; f(cv.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; };
  const PXM=1024/BUS_L, PYM=256/BUS_H;                     // px na meter (bok)
  const X=m=>m*PXM, Y=m=>256-m*PYM;                         // m od zadku / od spodku
  const side=(g,right)=>{
    const fx=m=> right? X(m) : 1024-X(m);                   // pravý bok: predok vpravo; ľavý bok: predok vľavo
    g.fillStyle=BUS_TEAL; g.fillRect(0,0,1024,256);
    g.fillStyle='rgba(255,255,255,.08)'; g.fillRect(0,0,1024,Y(2.85));                      // svetlejšia strecha
    // pás okien
    g.fillStyle=BUS_GLASS; g.fillRect(Math.min(fx(.25),fx(BUS_L-.9)),Y(2.78),Math.abs(fx(BUS_L-.9)-fx(.25)),Y(1.05)-Y(2.78));
    g.fillStyle='rgba(120,170,200,.18)'; for(let k=0;k<7;k++){ const m=1+k*1.55; g.fillRect(Math.min(fx(m),fx(m+.7)),Y(2.7),Math.abs(fx(m+.7)-fx(m)),Y(1.2)-Y(2.7)); }
    g.fillStyle='rgba(0,0,0,.45)'; for(let k=1;k<7;k++){ const m=.25+k*1.55; g.fillRect(fx(m)-2,Y(2.78),4,Y(1.05)-Y(2.78)); }   // stĺpiky
    // žltá linka pod oknami
    g.fillStyle='#e0a91c'; g.fillRect(0,Y(1.0)-3,1024,5);
    // biely a svetlý šikmý pruh za prednou nápravou
    const sw=(a,b,c,col)=>{ g.fillStyle=col; g.beginPath(); g.moveTo(fx(a),Y(.35)); g.lineTo(fx(a+.55),Y(.35)); g.lineTo(fx(b+.55),Y(c)); g.lineTo(fx(b),Y(c)); g.fill(); };
    sw(BUS_L-4.3,BUS_L-3.1,2.78,'rgba(255,255,255,.95)'); sw(BUS_L-3.6,BUS_L-2.5,2.78,'rgba(120,220,235,.55)');
    // podbehy
    g.fillStyle='#1a2026'; for(const ax of [BUS_L/2+BUS_AXF, BUS_L/2+BUS_AXR]){ g.beginPath(); g.arc(fx(ax),Y(.45),X(.72),Math.PI,0); g.fill(); g.fillRect(fx(ax)-X(.72),Y(.45),X(1.44),Y(0)-Y(.45)); }
    // dvere (len pravý bok): predné pred prednou nápravou, stredné medzi nápravami
    if(right) for(const [a,b] of [[BUS_L-1.65,BUS_L-.45],[4.6,5.85]]){
      g.fillStyle='#0b1116'; g.fillRect(fx(a),Y(2.82),fx(b)-fx(a),Y(.32)-Y(2.82));
      g.fillStyle='rgba(120,170,200,.25)'; g.fillRect(fx(a)+4,Y(2.7),(fx(b)-fx(a))/2-6,Y(.5)-Y(2.7)); g.fillRect(fx((a+b)/2)+2,Y(2.7),(fx(b)-fx(a))/2-6,Y(.5)-Y(2.7)); }
    // nápis
    g.fillStyle='#ffffff'; g.font='700 30px "Segoe UI", Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText('arriva', fx(BUS_L-6.4), Y(.68));
    // spodná hrana a svetlá
    g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(0,Y(.42),1024,3);
    g.fillStyle='#ff8c1a'; for(const m of [2,6,9.5]) g.fillRect(fx(m)-3,Y(.62),6,5);
  };
  const front=mk(256,320,(g,w,h)=>{ const PX=256/BUS_W, PY=320/BUS_H, Y2=m=>320-m*PY;
    g.fillStyle=BUS_TEAL; g.fillRect(0,0,w,h);
    g.fillStyle=BUS_GLASS; g.fillRect(10,Y2(2.95),w-20,Y2(1.15)-Y2(2.95));
    g.fillStyle='#05080b'; g.fillRect(18,Y2(2.9),w-36,Y2(2.55)-Y2(2.9));                           // tabuľa s cieľom
    g.fillStyle='#ffb21a'; g.font='700 26px "Segoe UI", Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText('LEVICE  AS', w/2, Y2(2.72));
    g.fillStyle='rgba(140,190,220,.18)'; g.beginPath(); g.moveTo(30,Y2(2.5)); g.lineTo(120,Y2(2.5)); g.lineTo(60,Y2(1.25)); g.lineTo(20,Y2(1.25)); g.fill();
    g.fillStyle='#ffffff'; g.font='700 30px "Segoe UI", Arial, sans-serif'; g.fillText('arriva', w/2, Y2(.95));
    g.fillStyle='#55606a'; g.fillRect(70,Y2(.72),w-140,Y2(.52)-Y2(.72));                          // maska
    g.fillStyle='#e8eef2'; g.fillRect(16,Y2(.68),46,Y2(.45)-Y2(.68)); g.fillRect(w-62,Y2(.68),46,Y2(.45)-Y2(.68));   // svetlomety
    g.fillStyle='#1b2026'; g.fillRect(0,Y2(.34),w,h-Y2(.34)); });
  const rear=mk(256,320,(g,w,h)=>{ const PY=320/BUS_H, Y2=m=>320-m*PY;
    g.fillStyle=BUS_TEAL; g.fillRect(0,0,w,h);
    g.fillStyle=BUS_GLASS; g.fillRect(24,Y2(2.85),w-48,Y2(1.7)-Y2(2.85));
    g.fillStyle='#2a3036'; g.fillRect(40,Y2(1.4),w-80,Y2(.75)-Y2(1.4)); g.fillStyle='rgba(0,0,0,.35)'; for(let y=Y2(1.35);y<Y2(.8);y+=8) g.fillRect(44,y,w-88,3);   // mriežka motora
    g.fillStyle='#d01f26'; g.fillRect(8,Y2(1.6),20,Y2(.6)-Y2(1.6)); g.fillRect(w-28,Y2(1.6),20,Y2(.6)-Y2(1.6));
    g.fillStyle='#1b2026'; g.fillRect(0,Y2(.34),w,h-Y2(.34)); });
  return { right:mk(1024,256,(g)=>side(g,true)), left:mk(1024,256,(g)=>side(g,false)), front, rear };
}
function buildBusGeometry(){
  const T=busTextures();
  const mat=t=>new THREE.MeshLambertMaterial({ map:t });
  const teal=new THREE.MeshLambertMaterial({ color:0x2bb6d3 }), dark=new THREE.MeshLambertMaterial({ color:0x1b1f24 });
  // telo: 4 boky + strecha, vlastné UV (pravý bok = −x, predok = +z)
  const hw=BUS_W/2, hl=BUS_L/2, y0=.32, y1=BUS_H;
  const quad=(p0,p1,p2,p3)=>{ const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([...p0,...p1,...p2, ...p0,...p2,...p3],3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1, 0,0,1,1,0,1],2)); g.computeVertexNormals(); return g; };
  const parts=[
    [quad([-hw,y0,-hl],[-hw,y0,hl],[-hw,y1,hl],[-hw,y1,-hl]), mat(T.right)],     // pravý bok (pohľad zvonku: predok vpravo)
    [quad([hw,y0,hl],[hw,y0,-hl],[hw,y1,-hl],[hw,y1,hl]), mat(T.left)],          // ľavý bok
    [quad([-hw,y0,hl],[hw,y0,hl],[hw,y1,hl],[-hw,y1,hl]), mat(T.front)],        // predok (+z): pohľad spredu má +x vpravo
    [quad([hw,y0,-hl],[-hw,y0,-hl],[-hw,y1,-hl],[hw,y1,-hl]), mat(T.rear)],      // zadok (−z): pohľad zozadu má −x vpravo
    [quad([-hw,y1,-hl],[-hw,y1,hl],[hw,y1,hl],[hw,y1,-hl]), teal],               // strecha
  ];
  const roofUnit=new THREE.BoxGeometry(1.7,.32,3.4); roofUnit.translate(0,BUS_H+.16,2.2);
  const ears=new THREE.BoxGeometry(.08,.5,.16);
  const wheel=new THREE.CylinderGeometry(.5,.5,.32,14); wheel.rotateZ(Math.PI/2);
  const hub=new THREE.CylinderGeometry(.24,.24,.34,10); hub.rotateZ(Math.PI/2);
  return { parts, roofUnit, ears, wheel, hub, teal, dark, hubMat:new THREE.MeshLambertMaterial({ color:0xb9bec4 }) };
}
function makeBusMesh(){
  const G=busGeo, grp=new THREE.Group(), body=new THREE.Group(); grp.add(body);
  for(const [g,m] of G.parts){ const me=new THREE.Mesh(g,m); me.castShadow=true; body.add(me); }
  const ru=new THREE.Mesh(G.roofUnit,G.teal); ru.castShadow=true; body.add(ru);
  for(const sx of [-1,1]){   // „uši" – spätné zrkadlá pred čelným sklom
    const e=new THREE.Mesh(G.ears,G.dark); e.position.set(sx*(BUS_W/2+.12),2.55,BUS_L/2+.18); e.rotation.z=sx*.25; body.add(e);
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.05,.05,.35),G.dark); arm.position.set(sx*(BUS_W/2+.06),2.85,BUS_L/2+.05); body.add(arm); }
  for(const z of [BUS_AXF,BUS_AXR]) for(const sx of [-1,1]){
    const w=new THREE.Mesh(G.wheel,G.dark); w.position.set(sx*(BUS_W/2-.2),.5,z); grp.add(w);
    const h=new THREE.Mesh(G.hub,G.hubMat); h.position.set(sx*(BUS_W/2-.19),.5,z); grp.add(h); }
  scene.add(grp); return grp;
}

/* --- linky MHD: trasy zo skutočných OSM relácií (route=bus) → jazdný pruh vpravo od osi cesty --- */
// rovnobežka s premenlivým odsadením (kladné = vpravo v smere jazdy), s pokosom v zákrutách
function offsetVar(pts, off){
  const n=pts.length, out=[];
  for(let i=0;i<n;i++){
    let dx0=0,dz0=0,dx1=0,dz1=0;
    if(i>0){ dx0=pts[i].x-pts[i-1].x; dz0=pts[i].z-pts[i-1].z; const l=Math.hypot(dx0,dz0)||1; dx0/=l; dz0/=l; }
    if(i<n-1){ dx1=pts[i+1].x-pts[i].x; dz1=pts[i+1].z-pts[i].z; const l=Math.hypot(dx1,dz1)||1; dx1/=l; dz1/=l; }
    if(i===0){ dx0=dx1; dz0=dz1; } if(i===n-1){ dx1=dx0; dz1=dz0; }
    let mx=-dz0-dz1, mz=dx0+dx1; const ml=Math.hypot(mx,mz); let sc=1;
    if(ml<1e-3){ mx=-dz0; mz=dx0; } else { mx/=ml; mz/=ml; sc=1/Math.max(.5, mx*-dz0+mz*dx0); }
    out.push({ x:pts[i].x+mx*off[i]*sc, z:pts[i].z+mz*off[i]*sc });
  }
  return out;
}
function lineAt(L,s){
  s=Math.max(0,Math.min(L.len,s)); let lo=0, hi=L.cum.length-1;
  while(hi-lo>1){ const m=(lo+hi)>>1; if(L.cum[m]<=s) lo=m; else hi=m; }
  const a=L.pts[lo], b=L.pts[hi], l=L.cum[hi]-L.cum[lo]||1, t=(s-L.cum[lo])/l;
  return { x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, dx:(b.x-a.x)/l, dz:(b.z-a.z)/l, i:lo };
}
// priemet bodu na trasu → { s, d (vzdialenosť), lat (+ vpravo) }
function lineProject(L,x,z){
  let best=null;
  for(let i=0;i<L.pts.length-1;i++){
    const a=L.pts[i], b=L.pts[i+1], q=segClosest(x,z,a.x,a.z,b.x,b.z);
    if(!best || q.d<best.d){ const l=L.cum[i+1]-L.cum[i]||1, dx=(b.x-a.x)/l, dz=(b.z-a.z)/l;
      best={ d:q.d, s:L.cum[i]+Math.hypot(q.x-a.x,q.z-a.z), lat:(x-q.x)*-dz+(z-q.z)*dx }; }
  }
  return best;
}
function buildBusLines(){
  const raw=WORLD.busLines||[]; if(!raw.length) return null;
  const lines=[];
  for(const bl of raw){
    // odsadenie pruhu podľa šírky ulice pod trasou (vyhladené, aby autobus neskákal)
    const c=bl.pts;
    let off=c.map(p=>{ const nr=nearestRoad(p.x,p.z); return nr && nr.d<9? Math.min(2.2, nr.seg.hw*.5) : 1.8; });
    for(let k=0;k<2;k++) off=off.map((o,i)=>(off[Math.max(0,i-1)]+o*2+off[Math.min(off.length-1,i+1)])/4);
    const pts=offsetVar(c, off), cum=[0];
    for(let i=1;i<pts.length;i++) cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));
    const L={ ref:bl.ref, to:bl.to, pts, cum, len:cum[cum.length-1], stops:[], next:[] };
    if(L.len<150) continue;
    // najvyššia rýchlosť pri každom vrchole: trieda cesty + ostrosť zákruty (zmena smeru na ±8 m)
    L.vmax=new Float32Array(pts.length); L.vcls=new Float32Array(pts.length);
    for(let i=0;i<pts.length;i++){
      const nr=nearestRoad(c[i].x,c[i].z), main=nr && nr.d<9 && nr.seg.rank<=4;
      const p0=lineAt(L,cum[i]-8), p1=lineAt(L,cum[i]), p2=lineAt(L,cum[i]+8);
      const th=Math.abs(angWrap(Math.atan2(p2.z-p1.z,p2.x-p1.x)-Math.atan2(p1.z-p0.z,p1.x-p0.x)));
      L.vcls[i]=main? 12.5 : 8.5;
      L.vmax[i]=Math.min(L.vcls[i], th<.1? 99 : Math.max(3.6, Math.sqrt(22/th)));
    }
    // zastávky linky (nástupištia z relácie): predné dvere pri tabuli
    for(const st of bl.stops){ const q=lineProject(L,st.x,st.z); if(q && q.d<30 && q.s>12 && q.s<L.len-4) L.stops.push(q.s-1.2); }
    L.stops.sort((a,b)=>a-b);
    lines.push(L);
  }
  // nadväznosť: trasa, ktorá začína tam, kde iná končí (okružné linky, pokračovanie)
  for(const L of lines){ const e=L.pts[L.pts.length-1], ed=lineAt(L,L.len-.1);
    for(const M of lines){ const q=M.pts[0], md=lineAt(M,.1);
      if(Math.hypot(q.x-e.x,q.z-e.z)<12 && ed.dx*md.dx+ed.dz*md.dz>.3) L.next.push(M); } }
  return { lines, total:lines.reduce((a,L)=>a+L.len,0) };
}
// tabuľa s číslom linky a cieľom (predné okno)
const busSignCache=new Map();
function busSignMat(ref,to){
  const key=ref+'|'+to; let m=busSignCache.get(key); if(m) return m;
  const cv=document.createElement('canvas'); cv.width=512; cv.height=80; const g=cv.getContext('2d');
  g.fillStyle='#05080b'; g.fillRect(0,0,512,80);
  g.fillStyle='#ffb21a'; g.textBaseline='middle'; g.font='700 58px "Segoe UI", Arial, sans-serif'; g.textAlign='left';
  g.fillText(ref,14,42); const nw=g.measureText(ref).width+34;
  const dest=to.replace(/^Levice,\s*/,''); let fs=40; g.font='600 '+fs+'px "Segoe UI", Arial, sans-serif';
  while(fs>18 && g.measureText(dest).width>512-nw-12){ fs-=2; g.font='600 '+fs+'px "Segoe UI", Arial, sans-serif'; }
  g.textAlign='center'; g.fillText(dest, nw+(512-nw)/2, 42);
  const t=new THREE.CanvasTexture(cv); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  m=new THREE.MeshBasicMaterial({ map:t }); busSignCache.set(key,m); return m;
}
function busSetLine(B,L){
  B.L=L; B.ns=0;
  if(!B.sign){ B.sign=new THREE.Mesh(new THREE.PlaneGeometry(BUS_W-.36,.34)); B.sign.position.set(0,2.725,BUS_L/2+.015); B.mesh.children[0].add(B.sign); }
  B.sign.material=busSignMat(L.ref,L.to);
}
function busSpawn(B, nearCar){
  const LS=busNet.lines;
  for(let t=0;t<60;t++){
    let k=Math.random()*busNet.total, L=LS[0]; for(const M of LS){ if((k-=M.len)<=0){ L=M; break; } }   // dlhšie trasy častejšie
    const s=Math.random()*Math.max(1,L.len-40), p=lineAt(L,s), d=Math.hypot(p.x-car.x,p.z-car.z);
    if(nearCar && (d<220 || d>650)) continue;
    if(BUSES.some(o=>o!==B && o.active && Math.hypot(o.x-p.x,o.z-p.z)<45)) continue;
    busSetLine(B,L);
    const nr=nearestRoad(p.x,p.z), rd=nr && nr.d<9 && nr.seg.road;
    Object.assign(B,{ s, v:0, active:true, stopT:0, layT:0, trail:[], y:rd && rd.deckH? deckAtRoad(rd,p.x,p.z) : groundH(p.x,p.z) });
    while(B.ns<L.stops.length && L.stops[B.ns]<s+2) B.ns++;
    // vlečka (poloha zadnej nápravy) – body po trase za predkom
    for(let k2=14;k2>=0;k2--){ const q=lineAt(L,s-k2*.6); B.trail.push({ x:q.x, z:q.z }); }
    B.x=p.x; B.z=p.z; B.h=Math.atan2(p.dz,p.dx);
    return true;
  }
  B.active=false; return false;
}
function initBuses(){
  busNet=buildBusLines(); if(!busNet || !busNet.lines.length){ busNet=null; return; }
  busGeo=buildBusGeometry();
  buildBusStops();
  for(let k=0;k<BUS_N;k++){ const B={ id:k, mesh:makeBusMesh() }; BUSES.push(B); busSpawn(B, k<4); }
  console.log('Autobusy: '+BUSES.filter(b=>b.active).length+' na '+busNet.lines.length+' trasách liniek ('+[...new Set(busNet.lines.map(L=>L.ref))].join(', ')+'), '+
    Math.round(busNet.total/1000)+' km, zastávok '+(WORLD.busStops||[]).length);
}
// značky zastávok: stĺp + modro-biela tabuľa so symbolom autobusu + tabuľka s názvom
function buildBusStops(){
  const stops=WORLD.busStops||[]; if(!stops.length) return;
  const cv=document.createElement('canvas'); cv.width=128; cv.height=160; const g=cv.getContext('2d');
  g.fillStyle='#ffffff'; g.fillRect(0,0,128,160); g.fillStyle='#1d4f9c'; g.fillRect(6,6,116,116);
  g.fillStyle='#ffffff'; g.fillRect(26,40,76,44); g.fillStyle='#1d4f9c'; g.fillRect(32,46,28,16); g.fillRect(66,46,30,16);
  g.fillStyle='#ffffff'; g.beginPath(); g.arc(42,90,8,0,7); g.arc(86,90,8,0,7); g.fill();
  g.fillStyle='#1d4f9c'; g.font='700 22px "Segoe UI", Arial, sans-serif'; g.textAlign='center'; g.fillText('BUS',64,148);
  const tex=new THREE.CanvasTexture(cv), signM=new THREE.MeshBasicMaterial({ map:tex, side:THREE.DoubleSide });
  const poleG=new THREE.CylinderGeometry(.04,.04,2.9,6); poleG.translate(0,1.45,0);
  const poleM=new THREE.MeshLambertMaterial({ color:0x8d949b }), signG=new THREE.PlaneGeometry(.6,.75);
  const poles=new THREE.InstancedMesh(poleG,poleM,stops.length), signs=new THREE.InstancedMesh(signG,signM,stops.length);
  poles.frustumCulled=signs.frustumCulled=false;
  const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), one=new THREE.Vector3(1,1,1);
  stops.forEach((st,i)=>{
    const nr=nearestRoad(st.x,st.z); let ang=0, px=st.x, pz=st.z;
    if(nr){ const sg=nr.seg; ang=Math.atan2(sg.bz-sg.az,sg.bx-sg.ax); const dx=st.x-nr.x, dz=st.z-nr.z, d=Math.hypot(dx,dz)||1;
      const off=sg.hw+.9; px=nr.x+dx/d*off; pz=nr.z+dz/d*off; st.road=sg.road; st.side=Math.sign(dx*-Math.sin(ang)+dz*Math.cos(ang))||1; }
    st.px=px; st.pz=pz; const gy=groundH(px,pz);
    m4.compose(new THREE.Vector3(px,gy,pz), q.identity(), one); poles.setMatrixAt(i,m4);
    q.setFromAxisAngle(up,-ang); m4.compose(new THREE.Vector3(px,gy+2.45,pz), q, one); signs.setMatrixAt(i,m4);
  });
  poles.instanceMatrix.needsUpdate=signs.instanceMatrix.needsUpdate=true; scene.add(poles); scene.add(signs);
}

/* --- jazda --- */
function updateBuses(dt, live){
  if(!busNet) return;
  const cfx=Math.cos(car.h), cfz=Math.sin(car.h);
  for(const B of BUSES){
    if(!B.active || Math.hypot(B.x-car.x,B.z-car.z)>900){ if(live && Math.random()<.02) busSpawn(B,true); if(!B.active){ B.mesh.visible=false; continue; } }
    B.mesh.visible=true;
    if(live){
      const L=B.L, P0=lineAt(L,B.s);
      // rýchlosť: trieda cesty + zákruty v najbližších 45 m (plynulé brzdenie pred nimi)
      let vT=L.vcls[P0.i];
      for(let j=P0.i;j>=0 && L.cum[j]>B.s-8;j--) vT=Math.min(vT, L.vmax[j]);          // práve prechádza zákrutou
      for(let j=P0.i+1;j<L.pts.length && L.cum[j]-B.s<45;j++) vT=Math.min(vT, Math.sqrt(L.vmax[j]*L.vmax[j]+3.2*Math.max(0,L.cum[j]-B.s)));
      const fx=Math.cos(B.h), fz=Math.sin(B.h), rx=-fz, rz=fx;
      const ahead=(x,z,lat,from,to)=>{ const ax=x-B.x, az=z-B.z, al=ax*fx+az*fz, la=ax*rx+az*rz; return al>from && al<to && Math.abs(la)<lat ? al : null; };
      // prekážky: hráčovo auto, chodci, iné autobusy
      let blk=1e9, byCar=false;
      if(Math.abs(car.y-B.y)<2.5){ const a=ahead(car.x,car.z,2.3,-1,20); if(a!==null){ blk=Math.min(blk,a-BUS_AXF-3.2); byCar=a<12; } }
      // keď mu hráč stojí v ceste, šofér zatrúbi
      B.honkT=byCar? (B.honkT||0)+dt : 0;
      if(B.honkT>3){ B.honkT=-2; if(Math.hypot(B.x-car.x,B.z-car.z)<40) busHonk(); }
      for(const p of PEDS){ if(!p.active || Math.abs(p.x-B.x)>22 || Math.abs(p.z-B.z)>22) continue; const a=ahead(p.x,p.z,1.55,0,16); if(a!==null) blk=Math.min(blk,a-BUS_AXF-2.2); }   // len chodci vo vozovke (nie na chodníku vedľa)
      for(const o of BUSES){ if(o===B || !o.active || Math.abs(o.x-B.x)>30 || Math.abs(o.z-B.z)>30) continue; const a=ahead(o.x,o.z,2.2,1,28); if(a!==null) blk=Math.min(blk,a-BUS_L-2); }
      if(blk<1e8) vT=Math.min(vT, Math.max(0,blk*.8));
      // zastávky linky: zabrzdí k tabuli a postojí 5–9 s
      if(B.stopT>0){ B.stopT-=dt; vT=0; if(B.stopT<=0) B.ns++; }
      else if(B.ns<L.stops.length){ const ds=L.stops[B.ns]-B.s;
        if(ds<-3) B.ns++;
        else if(ds<30){ vT=Math.min(vT, Math.max(0,ds*.5)); if(ds<.8 && B.v<1.2) B.stopT=rnd(5,9); } }
      // konečná / okraj mapy
      const rem=L.len-B.s;
      if(!L.next.length) vT=Math.min(vT, Math.max(0,rem*.45));
      // zrýchlenie / brzdenie autobusu
      B.v+=Math.max(-4.5*dt, Math.min(1.1*dt, vT-B.v));
      B.s+=B.v*dt;
      if(B.s>=L.len-.3){
        if(L.next.length){ const M=pick(L.next); busSetLine(B,M); B.s=Math.max(0,B.s-L.len); }   // pokračuje po nadväzujúcej trase
        else{ B.s=L.len-.3; B.v=0; B.layT+=dt;
          // na konečnej postojí; keď ho hráč nevidí, odíde (zmizne) a objaví sa inde na linke
          const dx=B.x-car.x, dz=B.z-car.z, d=Math.hypot(dx,dz), behind=dx*cfx+dz*cfz< -30;
          if(B.layT>8 && (d>160 || behind)){ busSpawn(B,true); continue; } }
      }
      // predná náprava ide po jazdnom pruhu, zadná po stope (prirodzené zatáčanie dlhého autobusu)
      const P=lineAt(B.L,B.s), last=B.trail[B.trail.length-1];
      const kx=1-Math.exp(-dt*5); B.x+=(P.x-B.x)*kx; B.z+=(P.z-B.z)*kx;
      if(Math.hypot(B.x-last.x,B.z-last.z)>.5){ B.trail.push({ x:B.x, z:B.z }); if(B.trail.length>40) B.trail.shift(); }
    }
    // zadná náprava: bod stopy vo vzdialenosti rázvoru, meraná od aktuálnej prednej nápravy
    // (nie od posledného uloženého bodu – inak zadok poskakuje po 0,5 m a autobus sa trhá)
    let rx=B.trail[0].x, rz=B.trail[0].z, acc=0, ax=B.x, az=B.z;
    for(let i=B.trail.length-1;i>=0;i--){ const b=B.trail[i], L=Math.hypot(ax-b.x,az-b.z);
      if(L>1e-6 && acc+L>=BUS_WB){ const t=(BUS_WB-acc)/L; rx=ax+(b.x-ax)*t; rz=az+(b.z-az)*t; break; }
      acc+=L; ax=b.x; az=b.z; }
    const fdx=B.x-rx, fdz=B.z-rz, fl=Math.hypot(fdx,fdz)||1; B.h=Math.atan2(fdz,fdx);
    const yF=surfaceH(B.x,B.z,B.y).h, yR=surfaceH(rx,rz,B.y).h, ky=live? 1-Math.exp(-dt*8) : 1;
    B.y+=((yF+yR)/2-B.y)*ky; B.pitch=(B.pitch??0)+(-Math.atan2(yF-yR,BUS_WB)-(B.pitch??0))*ky;   // výška a sklon jemne vyhladené
    const cx=rx+fdx/fl*(-BUS_AXR), cz=rz+fdz/fl*(-BUS_AXR);
    B.cx=cx; B.cz=cz;
    B.mesh.position.set(cx,B.y+ROAD_Y,cz);
    B.mesh.rotation.set(B.pitch, Math.PI/2-B.h, 0, 'YXZ');
  }
}
// klaksón autobusu (hlbší dvojtón)
function busHonk(){
  if(!audio.ctx||audio.muted) return;
  const c=audio.ctx, t=c.currentTime, g=c.createGain(), f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1200;
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.07,t+.03); g.gain.setValueAtTime(.07,t+.55); g.gain.linearRampToValueAtTime(0,t+.7);
  for(const fr of [233,277]){ const o=c.createOscillator(); o.type='sawtooth'; o.frequency.value=fr; o.connect(f); o.start(t); o.stop(t+.75); }
  f.connect(g); g.connect(audio.master);
}
// kolízia hráčovho auta s autobusmi (autobus je ťažký – odstrčí auto)
function busCollide(){
  for(const B of BUSES){
    if(!B.active || B.cx===undefined || Math.abs(car.y-B.y)>2.5) continue;
    const fx=Math.cos(B.h), fz=Math.sin(B.h), dx=car.x-B.cx, dz=car.z-B.cz;
    if(dx*dx+dz*dz>14*14) continue;
    const lx=dx*fx+dz*fz, ly=-dx*fz+dz*fx, hx=BUS_L/2, hy=BUS_W/2, R=1.3;
    const cxl=Math.max(-hx,Math.min(hx,lx)), cyl=Math.max(-hy,Math.min(hy,ly));
    let nx=lx-cxl, ny=ly-cyl, d=Math.hypot(nx,ny);
    if(d>=R) continue;
    if(d<1e-6){ const px=hx-Math.abs(lx), py=hy-Math.abs(ly); if(px<py){ nx=Math.sign(lx)||1; ny=0; d=-px; } else { nx=0; ny=Math.sign(ly)||1; d=-py; } }
    else { nx/=d; ny/=d; }
    const push=R-d, wx=nx*fx-ny*fz, wz=nx*fz+ny*fx;           // normála do sveta
    car.x+=wx*push; car.z+=wz*push;
    const vn=car.vx*wx+car.vz*wz; if(vn<0){ car.vx-=vn*1.4*wx; car.vz-=vn*1.4*wz; if(-vn>4) thud(Math.min(1,-vn/15)); }
  }
}

/* ---------------- 7b2. vlaky ---------------- */
// Trate cez Levice: Nové Zámky – Levice – Zvolen (150) a Levice – Štúrovo. Osobné vlaky ZSSK: motorové jednotky
// 861 (3 vozne) a 813+913 (2 vozne), elektrická lokomotíva 362 „Eso“ s vozňami (Šurany – Levice); sem-tam nákladný vlak
// s lokomotívou 753 (ZSSK Cargo). Osobné zastavia v stanici, nákladné prejdú. Na bočných koľajach stoja odstavené súpravy.
// Modely sú jednoduché kvádre a valce (jedna sieť na vozeň), lokálne +z = dopredu.
const TRAINS={ routes:[], moving:[], parked:[], spawnT:8, mats:null, geo:{}, stopS:null };
const TC={ red:0xc8161e, lgrey:0xc3c7ca, dgrey:0x3a3e44, white:0xf0f0ec, cream:0xe6dcc2, grey:0x8a8f94, roof:0x6f747a, dark:0x1d262e, black:0x26272a,
  blue:0x1f4e9c, yellow:0xf2c200, brown:0x6b3a26, rust:0x7c4a2d, silver:0xa9afb5, orange:0xe0661c };
// zlúči kvádre/valce do jednej geometrie s farbami vrcholov: [typ, šírka, výška, dĺžka, x, y, z, farba]
function trainGeo(parts){
  const pos=[], nrm=[], col=[], c=new THREE.Color();
  for(const [t,w,h,l,x,y,z,hex] of parts){
    let g= t==='c'? new THREE.CylinderGeometry(w/2,w/2,l,14,1).rotateX(Math.PI/2) : new THREE.BoxGeometry(w,h,l);
    g=g.toNonIndexed(); g.translate(x,y,z); c.setHex(hex);
    pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.position.count;i++) col.push(c.r,c.g,c.b);
  }
  const G=new THREE.BufferGeometry();
  G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(nrm,3));
  G.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); G.computeBoundingSphere(); return G;
}
// spoločné časti: podvozky, rám, rad okien (okná po `step` m), dvere
const tBogies=(L,w)=>[['b',2.3,.75,2.8,0,.55,L/2-3.2,TC.black],['b',2.3,.75,2.8,0,.55,-L/2+3.2,TC.black],['b',w-.2,.35,L-1,0,1.0,0,TC.black]];
function tWindows(L,w,y0,y1,step,gap,skipEnds,hex){
  const out=[]; const n=Math.floor((L-2*skipEnds)/step);
  for(let k=0;k<n;k++){ const z=-L/2+skipEnds+(k+.5)*((L-2*skipEnds)/n);
    for(const s of [-1,1]) out.push(['b',.06,y1-y0,step-gap,s*w/2,(y0+y1)/2,z,hex]); }
  return out;
}
// tvary vozidiel (dĺžka L cez nárazníky)
const TRAIN_TYPES={
  // farby ZSSK podľa fotiek: červená skriňa, biely/strieborný spodný pás, svetlosivá strecha, žltý spodok čela
  // 861: nízkopodlažná motorová jednotka
  m861:{ L:19.5, parts:L=>{ const w=2.9; return [...tBogies(L,w),
    ['b',w,2.2,L-.4,0,2.75,0,TC.red], ['b',w,.7,L-.4,0,1.35,0,TC.white], ['b',w-.5,.35,L-2,0,4.0,0,TC.lgrey],
    ...tWindows(L,w+.02,2.15,3.3,2.1,.35,2.6,TC.dark),
    ['b',w-.6,1.0,.08,0,3.0,L/2-.08,TC.dark], ['b',w-.6,.3,.1,0,3.7,L/2-.1,TC.dgrey], ['b',w-.3,.6,.12,0,1.35,L/2-.12,TC.white], ['b',w-.4,.25,.2,0,.95,L/2-.15,TC.yellow],
    ['b',.07,2.1,1.3,-w/2,2.1,L/2-3.2,TC.grey], ['b',.07,2.1,1.3,w/2,2.1,L/2-3.2,TC.grey] ]; } },
  m861m:{ L:17, parts:L=>{ const w=2.9; return [...tBogies(L,w),
    ['b',w,2.2,L-.4,0,2.75,0,TC.red], ['b',w,.7,L-.4,0,1.35,0,TC.white], ['b',w-.5,.35,L-1,0,4.0,0,TC.lgrey],
    ...tWindows(L,w+.02,2.15,3.3,2.1,.35,1.4,TC.dark), ['b',.07,2.1,1.3,-w/2,2.1,0,TC.grey], ['b',.07,2.1,1.3,w/2,2.1,0,TC.grey] ]; } },
  // 813/913 (fotka z Levíc): hore červený, dole biely pás; čelo so striebornou čiapkou, svetlosivý nárazník, žltý spodok
  m813:{ L:14.2, parts:L=>{ const w=2.95; return [...tBogies(L,w),
    ['b',w,1.95,L-.4,0,3.05,0,TC.red], ['b',w,.95,L-.4,0,1.6,0,TC.white], ['b',w-.3,.45,L-1.4,0,4.12,0,TC.lgrey],
    ['b',w-.2,.55,L-6,0,.95,-.5,TC.dgrey],
    ...tWindows(L-3.5,w+.02,2.5,3.45,1.6,.3,.4,TC.dark).map(q=>{ q=q.slice(); q[6]-=1.4; return q; }),
    ...[-1,1].map(sd=>['b',.07,2.3,.9,sd*w/2,2.35,L/2-3.0,TC.grey]),
    ['b',w-.5,1.0,.08,0,3.05,L/2-.1,TC.dark], ['b',w-.2,.5,.12,0,3.85,L/2-.12,TC.lgrey],                                       // čelo
    ['b',w-.1,.8,.14,0,1.6,L/2-.12,TC.white], ['b',w-.3,.4,.2,0,1.05,L/2-.12,TC.lgrey], ['b',w-.3,.18,.22,0,.78,L/2-.12,TC.yellow] ]; } },
  // 362 „Eso“: elektrická lokomotíva – červená, spodný strieborný pás, žltý spodok čela, zberače na streche
  l362:{ L:16.8, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',w,1.8,L-.6,0,3.1,0,TC.red], ['b',w,.95,L-.6,0,1.75,0,TC.silver], ['b',w+.02,.12,L-.6,0,2.24,0,TC.red],
    ['b',w-.3,.35,L-1.2,0,4.15,0,TC.lgrey],
    ...[1,-1].flatMap(sd=>[['b',w-.4,.75,.08,0,3.35,sd*(L/2-.3),TC.dark], ['b',w-.2,.45,.1,0,2.6,sd*(L/2-.3),TC.white],
      ['b',w-.2,.3,.2,0,1.1,sd*(L/2-.25),TC.yellow], ['b',1.7,.08,1.8,0,4.6,sd*(L/2-4.2),TC.dgrey], ['b',.08,.5,.08,0,4.4,sd*(L/2-4.2),TC.dgrey]]),
    ...[-1,1].flatMap(sd=>[-1.2,0,1.2].map(z=>['b',.06,.5,.5,sd*w/2,3.2,z,TC.dark])),                                       // okrúhle okienka
    ...[-1,1].map(sd=>['b',.06,.8,2.2,sd*w/2,3.3,-3,TC.dgrey]) ]; } },
  // 754 „Okuliarnik“ (odstavená): rovnaké farby ZSSK, tmavé „okuliare“ na oboch čelách
  l754:{ L:16.5, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',w,1.9,L-.6,0,3.0,0,TC.red], ['b',w,.95,L-.6,0,1.6,0,TC.white], ['b',w-.4,.45,L-4,0,4.15,0,TC.lgrey],
    ...[1,-1].flatMap(sd=>[['b',w-.3,.8,.08,0,3.35,sd*(L/2-.3),TC.dark], ['b',w-.2,.6,1.4,0,3.45,sd*(L/2-1),TC.red],
      ['b',.06,.75,1.0,-w/2,3.3,sd*(L/2-1.2),TC.dark], ['b',.06,.75,1.0,w/2,3.3,sd*(L/2-1.2),TC.dark], ['b',w-.2,.3,.2,0,1.0,sd*(L/2-.25),TC.yellow]]),
    ...tWindows(L-5,w+.02,2.9,3.4,1.3,.5,.5,TC.grey) ]; } },
  // 753 (ZSSK Cargo): skriňa „Okuliarnika“ v modrom so žltým pásom
  l753:{ L:16.5, parts:L=>TRAIN_TYPES.l754.parts(L).map(p=>{ const q=p.slice(); if(q[7]===TC.red) q[7]=TC.blue; if(q[7]===TC.white) q[7]=TC.yellow; return q; }) },
  // osobný vozeň ZSSK: červený s pásom okien, pod oknami biely pás, svetlosivá strecha
  coach:{ L:24.5, parts:L=>{ const w=2.9; return [...tBogies(L,w),
    ['b',w,2.1,L-.6,0,3.0,0,TC.red], ['b',w,.75,L-.6,0,1.6,0,TC.white], ['b',w-.4,.4,L-1,0,4.15,0,TC.lgrey],
    ...tWindows(L,w+.02,2.45,3.35,1.25,.3,2.6,TC.dark),
    ...[1,-1].flatMap(sd=>[['b',.07,2.4,.9,-w/2,2.4,sd*(L/2-1.4),TC.red],['b',.07,2.4,.9,w/2,2.4,sd*(L/2-1.4),TC.red],
      ['b',.075,.5,.6,-w/2,3.5,sd*(L/2-2.4),TC.white]]) ]; } },
  // 742 „Kocúr“: posunovacia lokomotíva – dlhá kapota a kabína, červeno-žltá
  l742:{ L:13.6, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',2.2,2.1,L-4.6,0,2.2,-1.6,TC.red], ['b',w,2.9,2.8,0,2.55,L/2-2.2,TC.red], ['b',w+.02,.9,2.0,0,3.35,L/2-2.2,TC.dark],
    ['b',w-.2,.2,3.0,0,4.1,L/2-2.2,TC.roof], ['b',2.22,.25,L-4.6,0,1.55,-1.6,TC.yellow], ['b',w,.3,L-.5,0,1.2,0,TC.yellow] ]; } },
  // nákladné vozne
  eas:{ L:14, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',w,.25,L-.6,0,1.3,0,TC.brown], ['b',.12,1.7,L-.6,-w/2+.06,2.25,0,TC.brown], ['b',.12,1.7,L-.6,w/2-.06,2.25,0,TC.brown],
    ['b',w,1.7,.12,0,2.25,L/2-.36,TC.brown], ['b',w,1.7,.12,0,2.25,-L/2+.36,TC.brown], ['b',w-.3,.2,L-1,0,2.85,0,0x1b1b1b],
    ...[-4,-1.3,1.3,4].flatMap(z=>[['b',.16,1.7,.2,-w/2,2.25,z,TC.rust],['b',.16,1.7,.2,w/2,2.25,z,TC.rust]]) ]; } },
  tank:{ L:16, parts:L=>{ const w=2.9; return [...tBogies(L,w), ['b',w-.2,.3,L-.6,0,1.3,0,TC.black],
    ['c',2.8,0,L-2.4,0,2.85,0,0x2b2d30], ['c',2.84,0,.3,0,2.85,L/2-1.2,0x3a3c40], ['c',2.84,0,.3,0,2.85,-L/2+1.2,0x3a3c40],
    ['b',.8,.4,.8,0,4.35,0,0x2b2d30], ['b',w,.12,L-3,0,4.1,0,0x55585c] ]; } },
  cont:{ L:19.7, parts:L=>{ const w=2.9, c=[0x2e6db4,0xc0392b,0x27ae60,0xd35400,0x7f8c8d,0x8e44ad][(Math.random()*6)|0], c2=[0x2e6db4,0xc0392b,0x7f8c8d,0xd4ac0d][(Math.random()*4)|0];
    return [...tBogies(L,w), ['b',w,.3,L-.6,0,1.3,0,0x3b3f44], ['b',2.45,2.6,12.1,0,2.75,-3.2,c], ['b',2.45,2.6,6.0,0,2.75,6.2,c2]]; } },
  hab:{ L:23, parts:L=>{ const w=3.0; return [...tBogies(L,w),
    ['b',w,3.0,L-.8,0,2.85,0,TC.silver], ['b',w-.3,.5,L-1,0,4.35,0,TC.silver], ['b',w+.02,.35,L-.8,0,2.2,0,TC.blue],
    ...[-1,0,1].flatMap(k=>[['b',w+.03,2.6,.12,0,2.8,k*6.6,0x8a9096]]) ]; } },
};
function trainMat(){ return TRAINS.mats || (TRAINS.mats=new THREE.MeshLambertMaterial({ vertexColors:true })); }
function trainCarMesh(type){
  const T=TRAIN_TYPES[type]; let G=TRAINS.geo[type];
  if(!G || type==='cont'){ G=trainGeo(T.parts(T.L)); if(type!=='cont') TRAINS.geo[type]=G; }   // kontajnery: zakaždým iné farby
  const m=new THREE.Mesh(G,trainMat()); m.castShadow=true; m.receiveShadow=true; m.matrixAutoUpdate=false; scene.add(m); return m;
}
// súprava: zoznam [typ, otočený?]
function trainConsist(kind){
  if(kind==='861') return [['m861',0],['m861m',0],['m861',1]];
  if(kind==='813') return [['m813',0],['m813',1]];
  if(kind==='362' || kind==='754'){ const n=2+((Math.random()*3)|0), c=[[kind==='362'? 'l362' : 'l754',0]]; for(let i=0;i<n;i++) c.push(['coach',0]); return c; }
  if(kind==='freight'){ const n=10+((Math.random()*10)|0), pick=['eas','eas','tank','cont','cont','hab'], kind2=pick[(Math.random()*pick.length)|0], c=[['l753',0]];
    if(Math.random()<.3) c.push(['l753',0]);                                        // občas dvojica lokomotív
    for(let i=0;i<n;i++) c.push([Math.random()<.65? kind2 : pick[(Math.random()*pick.length)|0],0]); return c; }
  if(kind==='shunt'){ const c=[['l742',0]]; for(let i=0;i<4;i++) c.push([['eas','tank','eas','hab'][i],0]); return c; }
  return [['m813',0],['m813',1]];
}
// koľajový graf (ako cestný: konce koľají sa dopoja na susednú koľaj priemetom) a výška koľaje (most/nájazd/terén)
function railGraph(){
  const idx=new Map(), X=[], Z=[], Y=[], adj=[];
  const id=(p,y)=>{ const k=Math.round(p.x*2)+','+Math.round(p.z*2); let i=idx.get(k);
    if(i===undefined){ i=X.length; idx.set(k,i); X.push(p.x); Z.push(p.z); Y.push(y); adj.push([]); } return i; };
  const link=(a,b,pen)=>{ if(a===b) return; const d=Math.hypot(X[a]-X[b],Z[a]-Z[b])+(pen||0); adj[a].push(b,d); adj[b].push(a,d); };
  const lines=[];
  for(const r of WORLD.rails){
    const hf=r.deckH? (x,z)=>deckAtRoad(r,x,z) : groundH, pts=[];
    for(let i=0;i<r.pts.length;i++){ const a=r.pts[i]; pts.push(a);                       // zhustenie po ~4 m (body na výhybky)
      if(i<r.pts.length-1){ const b=r.pts[i+1], n=Math.floor(Math.hypot(b.x-a.x,b.z-a.z)/4); for(let k=1;k<n;k++) pts.push({ x:a.x+(b.x-a.x)*k/n, z:a.z+(b.z-a.z)*k/n }); } }
    let prev=-1; const ids=pts.map(p=>{ const i=id(p, hf(p.x,p.z)+ROAD_Y+.08); if(prev>=0) link(prev,i); prev=i; return i; });
    lines.push({ r, pts, ids });
  }
  // konce koľají do 3 m od inej koľaje = výhybka (malá prirážka, aby vlak zbytočne nekľučkoval medzi koľajami)
  for(const L of lines) for(const k of [0,L.pts.length-1]){ const p=L.pts[k]; let best=null, bd=3;
    for(const M of lines){ if(M===L) continue; for(let j=0;j<M.pts.length-1;j++){ const A=M.pts[j], B=M.pts[j+1], d=pointSegDist(p.x,p.z,A.x,A.z,B.x,B.z); if(d<bd){ bd=d; best=[M,j]; } } }
    if(best){ const [M,j]=best, A=M.pts[j], B=M.pts[j+1], c=segClosest(p.x,p.z,A.x,A.z,B.x,B.z);
      const q=id({x:c.x,z:c.z}, (L.r.deckH? deckAtRoad(L.r,c.x,c.z) : groundH(c.x,c.z))+ROAD_Y+.08);
      link(L.ids[k],q,8); link(q,M.ids[j]); link(q,M.ids[j+1]); } }
  return { X, Z, Y, adj, lines };
}
// trasa ako hladká krivka bodov po 2 m s kumulovanou dĺžkou s a výškou y
function railCurve(G, nodes){
  let P=nodes.map(i=>({ x:G.X[i], z:G.Z[i], y:G.Y[i] }));
  for(let it=0;it<3;it++){ const Q=[P[0]];                                                   // vyhladenie zlomov na výhybkách
    for(let i=1;i<P.length-1;i++) Q.push({ x:(P[i-1].x+2*P[i].x+P[i+1].x)/4, z:(P[i-1].z+2*P[i].z+P[i+1].z)/4, y:P[i].y });
    Q.push(P[P.length-1]); P=Q; }
  const out=[{...P[0], s:0}]; let s=0, acc=0;
  for(let i=1;i<P.length;i++){ const a=P[i-1], b=P[i], L=Math.hypot(b.x-a.x,b.z-a.z); if(L<1e-6) continue;
    let t=(2-acc)/L; while(t<=1){ s+=2; out.push({ x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, y:a.y+(b.y-a.y)*t, s }); t+=2/L; }
    acc=(acc+L)%2; }
  return out;
}
function curveAt(C, s){                          // poloha na trase v dĺžke s (lineárne medzi bodmi po 2 m)
  const n=C.length-1, f=Math.max(0,Math.min(n-1e-6,s/2)), i=Math.floor(f), t=f-i, a=C[i], b=C[i+1];
  return { x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, y:a.y+(b.y-a.y)*t };
}
function buildTrains(){
  if(!WORLD.rails || !WORLD.rails.length) return;
  const G=railGraph(), st=WORLD.buildings.find(b=>b.station), sx=st? st.cx : -526, sz=st? st.cz : 560;
  TRAINS.G=G;
  // konce koľají na okraji mapy → trasy medzi nimi, ktoré idú popri stanici a nemajú ostré zlomy
  const ends=[]; for(const L of G.lines) for(const k of [0,L.pts.length-1]){ const p=L.pts[k]; if(Math.max(Math.abs(p.x),Math.abs(p.z))>1575) ends.push(L.ids[k]); }      // len skutočné konce na okraji mapy (nie slepé koľaje)
  for(let a=0;a<ends.length;a++) for(let b=a+1;b<ends.length;b++){
    const nodes=roadPath(ends[a],ends[b],G); if(!nodes || nodes.length<20) continue;
    const C=railCurve(G,nodes); let near=1e9, si=0, sharp=false;
    for(let i=0;i<C.length;i++){ const d=Math.hypot(C[i].x-sx,C[i].z-sz); if(d<near){ near=d; si=i; } }
    for(let i=4;i<C.length-4;i+=2){ const a1=Math.atan2(C[i].z-C[i-4].z,C[i].x-C[i-4].x), a2=Math.atan2(C[i+4].z-C[i].z,C[i+4].x-C[i].x);
      if(Math.abs(Math.atan2(Math.sin(a2-a1),Math.cos(a2-a1)))>.6) sharp=true; }
    if(near>90 || sharp) continue;
    const e0=C[0], e1=C[C.length-1];
    if(TRAINS.routes.some(R=>Math.hypot(R.C[0].x-e0.x,R.C[0].z-e0.z)<30 && Math.hypot(R.C[R.C.length-1].x-e1.x,R.C[R.C.length-1].z-e1.z)<30)) continue;
    TRAINS.routes.push({ C, len:C[C.length-1].s, stopS:C[si].s });
  }
  // trať na Šurany (elektrifikovaná) = koniec najviac na západ; trolejové vedenie: stanica + táto trať
  let west=null; for(const R of TRAINS.routes) for(const e of [R.C[0],R.C[R.C.length-1]]) if(!west || e.x<west.x) west=e;
  TRAINS.westEnd=west;
  buildCatenary(G, sx, sz);
  // odstavené súpravy: bočné koľaje pri stanici, ktoré nie sú na žiadnej trase
  const onRoute=(x,z)=>TRAINS.routes.some(R=>R.C.some((p,i)=>i%3===0 && Math.hypot(p.x-x,p.z-z)<2.5));
  const sides=G.lines.map(L=>{ let len=0; for(let i=1;i<L.pts.length;i++) len+=Math.hypot(L.pts[i].x-L.pts[i-1].x,L.pts[i].z-L.pts[i-1].z);
      const m=L.pts[L.pts.length>>1]; return { L, len, d:Math.hypot(m.x-sx,m.z-sz), m }; })
    .filter(o=>o.d<320 && o.len>45 && !onRoute(o.m.x,o.m.z)).sort((a,b)=>a.d-b.d);
  const want=['813','shunt','754','861','362'], used=[];
  for(const o of sides){ if(used.length>=want.length) break;
    if(used.some(u=>Math.hypot(u.m.x-o.m.x,u.m.z-o.m.z)<6)) continue;
    const C=railCurve(G,o.L.ids), kind=want[used.length], cons=trainConsist(kind), len=cons.reduce((s,c)=>s+TRAIN_TYPES[c[0]].L,0);
    if(len>C[C.length-1].s-4) continue;
    used.push(o); const T=makeTrain(kind, cons, { C, len:C[C.length-1].s }, (C[C.length-1].s+len)/2);
    T.parked=true; placeTrain(T); TRAINS.parked.push(T);
  }
}
// trakčné vedenie: na stanici portály cez všetky elektrifikované koľaje, na trati na Šurany stožiare s ramenom;
// nad každou koľajou trolejový drôt (5,6 m) a nosné lano (6,9 m) ako čiary
function buildCatenary(G, sx, sz){
  const RAD=430, west=TRAINS.westEnd; if(!west) return;
  const WR=TRAINS.routes.find(R=>Math.hypot(R.C[0].x-west.x,R.C[0].z-west.z)<30 || Math.hypot(R.C[R.C.length-1].x-west.x,R.C[R.C.length-1].z-west.z)<30);
  if(!WR) return;
  const onW=(x,z)=>{ for(let i=0;i<WR.C.length;i+=2){ const p=WR.C[i]; if(Math.abs(p.x-x)<4 && Math.abs(p.z-z)<4) return true; } return false; };
  // elektrifikované úseky koľají: v staničnom obvode alebo priamo na trati na Šurany (po úsekoch – odbočky bez drôtu)
  const elec=p=>Math.hypot(p.x-sx,p.z-sz)<RAD || onW(p.x,p.z);
  const segs=[], wp=[];
  for(const L of G.lines) for(let i=1;i<L.pts.length;i++){ const a=L.pts[i-1], b=L.pts[i]; if(!elec(a) || !elec(b)) continue;
    const ya=G.Y[L.ids[i-1]], yb=G.Y[L.ids[i]]; segs.push([a,b]);
    wp.push(a.x,ya+5.6,a.z, b.x,yb+5.6,b.z, a.x,ya+6.9,a.z, b.x,yb+6.9,b.z);
    if(i%3===0) wp.push(b.x,yb+5.6,b.z, b.x,yb+6.9,b.z); }                                 // závesy
  if(!segs.length) return;
  const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));
  scene.add(new THREE.LineSegments(wg,new THREE.LineBasicMaterial({ color:0x2b2b2b })));
  // stožiare a priečniky (jedna InstancedMesh kvádrov s mierkou a farbou)
  const box=[], add=(x,y,z,sxx,syy,szz,h,col)=>box.push([x,y,z,sxx,syy,szz,h,col]);
  const mast=(x,z,h)=>{ const g=groundH(x,z); add(x,g+4.3,z,.35,8.8,.35,h,0x8d9296); };
  for(const R of [WR]){
    const C=R.C;
    for(let s0=10;s0<R.len-10;s0+=55){
      const P=curveAt(C,s0), Q=curveAt(C,s0+2), tx=Q.x-P.x, tz=Q.z-P.z, tl=Math.hypot(tx,tz)||1, ux=tx/tl, uz=tz/tl, nx=-uz, nz=ux, h=Math.atan2(uz,ux);
      if(Math.max(Math.abs(P.x),Math.abs(P.z))>1560) continue;
      if(Math.hypot(P.x-sx,P.z-sz)<RAD){
        // portál: nájdi všetky elektrifikované koľaje na priečke ±70 m
        const us=[];
        for(const [a,b] of segs){ const dx=b.x-a.x, dz=b.z-a.z, den=dx*nz-dz*nx; if(Math.abs(den)<1e-6) continue;
          const t=((P.x-a.x)*nz-(P.z-a.z)*nx)/den; if(t<0||t>1) continue; const u=((a.x-P.x)*dz-(a.z-P.z)*dx)/(-den);
          if(Math.abs(u)<70) us.push(u); }
        if(us.length<2) continue;
        const u0=Math.min(...us)-3.3, u1=Math.max(...us)+3.3, y=P.y+8.0;
        for(const u of [u0,u1]) mast(P.x+nx*u,P.z+nz*u,h);
        const cu=(u0+u1)/2, L=u1-u0;
        for(const dy of [0,.7]) add(P.x+nx*cu,y+dy,P.z+nz*cu,.22,.22,L,h+Math.PI/2,0x707579);           // priečnik (dva pásy)
        for(let k=0;k<L;k+=1.4) add(P.x+nx*(u0+k),y+.35,P.z+nz*(u0+k),.08,.7,.08,h,0x707579);            // mrežovina
      } else {
        const u=3.3, mx=P.x+nx*u, mz=P.z+nz*u; mast(mx,mz,h);
        add(P.x+nx*u/2,P.y+6.3,P.z+nz*u/2,.12,.12,u,h+Math.PI/2,0x707579);                                // rameno
        add(P.x+nx*u/2,P.y+7.0,P.z+nz*u/2,.1,.1,u,h+Math.PI/2,0x707579);
      }
    }
  }
  if(!box.length) return;
  const IM=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshLambertMaterial({ color:0xffffff }), box.length);
  const m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), v=new THREE.Vector3(), sc=new THREE.Vector3(), c=new THREE.Color();
  box.forEach(([x,y,z,a,b,d,h,col],i)=>{ e.set(0,Math.PI/2-h,0); q.setFromEuler(e); v.set(x,y,z); sc.set(a,b,d); m.compose(v,q,sc); IM.setMatrixAt(i,m); IM.setColorAt(i,c.setHex(col)); });
  IM.castShadow=true; scene.add(IM);
}
// prístrešky autobusovej stanice (fotka: tyrkysové oceľové stĺpy, dlhá strecha nad každým nástupišťom, svetlá krytina)
// rady stojísk = zastávky „… AS“ do 120 m od bodu autobusovej stanice, zoskupené podľa priamky
function buildBusStation(){
  const B=WORLD.busStation; if(!B) return;
  const pts=WORLD.busStops.filter(s=>Math.hypot(s.x-B.x,s.z-B.z)<120 && /AS\b|autobus/i.test(s.name||'') && !/železn/i.test(s.name||''));
  if(pts.length<3) return;
  // smer radov = smer pruhov pre autobusy (dlhé priame úseky obslužných ciest v areáli), ako na ortofote – takmer rovnobežne so železnicou
  const lanes=[];
  for(const r of WORLD.roads){ if(r.hw!=='service') continue;
    for(let i=1;i<r.pts.length;i++){ const a=r.pts[i-1], b=r.pts[i], L=Math.hypot(b.x-a.x,b.z-a.z);
      if(L>=40 && Math.hypot((a.x+b.x)/2-B.x,(a.z+b.z)/2-B.z)<=70) lanes.push({ ux:(b.x-a.x)/L, uz:(b.z-a.z)/L, L }); } }
  let dx=0, dz=0; const main=lanes.reduce((m,l)=>!m||l.L>m.L? l : m, null);
  for(const l of lanes){ const c=l.ux*main.ux+l.uz*main.uz; if(Math.abs(c)<.97) continue;           // len pruhy rovnobežné s najdlhším (nie priečne spojky)
    const sg=c<0? -1 : 1; dx+=l.ux*l.L*sg; dz+=l.uz*l.L*sg; }
  if(Math.hypot(dx,dz)<1){ const st=WORLD.buildings.find(q=>q.station); if(st&&st.obb){ dx=st.obb.ux; dz=st.obb.uz; } else { dx=1; dz=2; } }
  const L0=Math.hypot(dx,dz)||1, ux=dx/L0, uz=dz/L0, nx=-uz, nz=ux;
  // zoskupenie do radov podľa priečnej súradnice
  const rows=[]; for(const p of pts.slice().sort((a,b)=>(a.x*nx+a.z*nz)-(b.x*nx+b.z*nz))){ const v=p.x*nx+p.z*nz, r=rows[rows.length-1];
    if(r && Math.abs(v-r.v)<4){ r.p.push(p); r.v=(r.v*(r.p.length-1)+v)/r.p.length; } else rows.push({ v, p:[p] }); }
  const teal=new THREE.MeshLambertMaterial({ color:0x1f9e98 }), roofM=new THREE.MeshLambertMaterial({ color:0xa7b2b3 }), plat=new THREE.MeshLambertMaterial({ color:0xb9b6ae });
  const parts={ col:[], beam:[], roof:[], plat:[] };
  for(const r of rows){ if(r.p.length<2) continue;
    const us=r.p.map(p=>p.x*ux+p.z*uz), u0=Math.min(...us)-7, u1=Math.max(...us)+7, len=u1-u0, um=(u0+u1)/2;
    const cx=ux*um+nx*r.v, cz=uz*um+nz*r.v, h=Math.atan2(uz,ux), g=groundH(cx,cz);
    parts.plat.push([cx,g+.09,cz,2.6,.18,len,h]);
    for(let k=0;k<=Math.floor(len/5);k++){ const u=u0+k*(len/Math.floor(len/5)), x=ux*u+nx*r.v, z=uz*u+nz*r.v, gy=groundH(x,z);
      parts.col.push([x,gy+1.85,z,.28,3.7,.28,h]); parts.beam.push([x,gy+3.75,z,4.4,.22,.18,h]); }
    parts.beam.push([cx,g+3.62,cz,.2,.25,len,h]);
    parts.roof.push([cx,g+3.92,cz,4.6,.12,len+.6,h]);
  }
  const mk=(list,mat)=>{ if(!list.length) return; const IM=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat,list.length);
    const m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), v=new THREE.Vector3(), sc=new THREE.Vector3();
    list.forEach(([x,y,z,a,b,d,h],i)=>{ e.set(0,Math.PI/2-h,0); q.setFromEuler(e); v.set(x,y,z); sc.set(a,b,d); m.compose(v,q,sc); IM.setMatrixAt(i,m); });
    IM.castShadow=true; IM.receiveShadow=true; scene.add(IM); };
  // tyrkysový lem strechy po dlhých stranách
  const edge=[]; for(const [x,y,z,a,b,d,h] of parts.roof){ const ex=-Math.sin(h), ez=Math.cos(h);
    for(const sd of [-1,1]) edge.push([x+ex*sd*a/2,y-.05,z+ez*sd*a/2,.12,.3,d,h]); }
  mk(parts.col,teal); mk(parts.beam,teal); mk(parts.roof,roofM); mk(parts.plat,plat); mk(edge,teal);
  mk(parts.roof.map(([x,y,z,a,b,d,h])=>[x,y+.075,z,a-.05,.03,d-.05,h]), new THREE.MeshLambertMaterial({ color:0x5ab4cc }));   // vrch strechy modrý (ortofoto), spodok sivý
  // asfaltová plocha stanice (mriežka po 4 m kopíruje terén) – obdĺžnik okolo radov v ich smere
  const allU=[], allV=[]; for(const r of rows) for(const p of r.p){ allU.push(p.x*ux+p.z*uz); allV.push(r.v); }
  const U0=Math.min(...allU)-14, U1=Math.max(...allU)+14, V0=Math.min(...allV)-9, V1=Math.max(...allV)+9;
  const nu=Math.ceil((U1-U0)/4), nv=Math.ceil((V1-V0)/4), pos=[], idx=[];
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const u=U0+(U1-U0)*i/nu, v=V0+(V1-V0)*j/nv, x=ux*u+nx*v, z=uz*u+nz*v; pos.push(x,groundH(x,z)+.035,z); }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+1, c=a+nu+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const gg=new THREE.BufferGeometry(); gg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); gg.setIndex(idx); gg.computeVertexNormals();
  if(gg.attributes.normal.array[1]<0) gg.setIndex(idx.map((_,k)=>idx[k-k%3+[0,2,1][k%3]])), gg.computeVertexNormals();
  const ap=new THREE.Mesh(gg,new THREE.MeshLambertMaterial({ color:0x77797c, polygonOffset:true, polygonOffsetFactor:-1 })); ap.receiveShadow=true; scene.add(ap);
}
function makeTrain(kind, cons, R, head){
  const cars=cons.map(([type,flip])=>({ type, flip, L:TRAIN_TYPES[type].L, mesh:trainCarMesh(type) }));
  const T={ kind, R, cars, s:head, v:0, len:cars.reduce((s,c)=>s+c.L,0), state:'run', wait:0, horned:false };
  return T;
}
const _tm=new THREE.Matrix4(), _tq=new THREE.Quaternion(), _te=new THREE.Euler(0,0,0,'YXZ'), _tv=new THREE.Vector3(), _ts=new THREE.Vector3(1,1,1);
function placeTrain(T){
  let off=0;
  for(const c of T.cars){
    const sc=T.s-off-c.L/2; off+=c.L;
    const vis= sc>c.L/2 && sc<T.R.len-c.L/2;
    c.mesh.visible=vis; if(!vis) continue;
    const f=curveAt(T.R.C, sc+c.L/2-3.2), b=curveAt(T.R.C, sc-c.L/2+3.2), m=curveAt(T.R.C, sc);   // podvozky
    let h=Math.atan2(f.z-b.z,f.x-b.x); const pitch=-Math.atan2(f.y-b.y, Math.hypot(f.x-b.x,f.z-b.z));
    if(c.flip) h+=Math.PI;
    _te.set(c.flip? -pitch : pitch, Math.PI/2-h, 0); _tq.setFromEuler(_te); _tv.set(m.x,(f.y+b.y)/2,m.z);
    c.mesh.matrix.compose(_tv,_tq,_ts); c.cx=m.x; c.cz=m.z; c.h=h;
  }
}
function trainHorn(x,z){
  if(!audio.ctx || audio.muted) return;
  const d=Math.hypot(x-car.x,z-car.z); if(d>450) return;
  const c=audio.ctx, t=c.currentTime+.02, g=c.createGain(), f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1400;
  const v=.11*Math.min(1,60/(d+20)); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.08); g.gain.setValueAtTime(v,t+1.0); g.gain.linearRampToValueAtTime(0,t+1.3);
  for(const fr of [311,370]){ const o=c.createOscillator(); o.type='sawtooth'; o.frequency.value=fr; o.connect(f); o.start(t); o.stop(t+1.35); }
  f.connect(g); g.connect(audio.master);
}
function updateTrains(dt, live){
  if(!TRAINS.routes.length) return;
  if(live){
    // nový vlak každých ~40–70 s: väčšinou osobný, sem-tam nákladný. Druhý naraz len vtedy, keď prvý už prešiel
    // stanicou, a to z rovnakého konca (ide za ním – nikdy proti nemu) a nie rýchlejší než on
    TRAINS.spawnT-=dt;
    const M=TRAINS.moving;
    if(TRAINS.spawnT<=0 && M.length<2){
      const r=Math.random(); let kind= r<.4? '861' : r<.66? '813' : r<.84? '362' : 'freight';
      const all=[]; for(const R0 of TRAINS.routes){ all.push(R0); all.push(R0.rev || (R0.rev={ C:R0.C.slice().reverse().map(p=>({...p, s:R0.len-p.s})), len:R0.len, stopS:R0.len-R0.stopS })); }
      let ok=all;
      if(M.length===1){ const O=M[0], o0=O.R.C[0];
        if(O.s-O.len<O.R.stopS+150 || O.kind==='362') ok=[];
        else { if(O.kind==='freight') kind='freight'; ok=all.filter(R=>Math.hypot(R.C[0].x-o0.x,R.C[0].z-o0.z)<30); } }
      if(kind==='362'){ const W=TRAINS.westEnd; ok= W? ok.filter(R=>Math.hypot(R.C[0].x-W.x,R.C[0].z-W.z)<30) : []; if(!ok.length && !M.length) kind='861', ok=all; }
      if(ok.length){ TRAINS.spawnT=40+Math.random()*30;
        const R=ok[(Math.random()*ok.length)|0], T=makeTrain(kind, trainConsist(kind), R, 0); T.v= kind==='freight'? 16 : 20; M.push(T); }
      else TRAINS.spawnT=3;
    }
  }
  for(let i=TRAINS.moving.length-1;i>=0;i--){ const T=TRAINS.moving[i];
    if(live){
      const freight=T.kind==='freight', vmax=freight? 16 : 22;
      const stopAt=T.R.stopS+T.len/2;                                                   // čelo tak, aby stál stredom pri budove
      if(T.state==='run'){
        let vt=vmax;
        if(!freight && !T.stopped){ const rem=stopAt-T.s; if(rem<=0){ T.v=0; T.state='wait'; T.wait=28+Math.random()*14; T.extra=0; paxArrive(T); }
          else vt=Math.min(vmax, Math.sqrt(2*.55*rem)+.3); }                              // brzdenie pred stanicou
        if(T.state==='run') T.v+=Math.max(-1.2*dt, Math.min(.5*dt, vt-T.v));
      } else if(T.state==='wait'){ T.wait-=dt;
        if(T.wait<=0 && T.extra<15 && PAX.list.some(p=>p.st==='board' && p.T===T)){ T.extra+=dt; T.wait=.01; }   // počká na nastupujúcich
        if(T.wait<=0){ T.state='run'; T.stopped=true; paxDepart(T);
          if(T.kind==='362'){                                                       // osobný zo Šurian končí v Leviciach – ide späť
            const R0=T.R, R=R0.back || (R0.back={ C:R0.C.slice().reverse().map(p=>({...p, s:R0.len-p.s})), len:R0.len, stopS:R0.len-R0.stopS });
            T.s=R.len-(T.s-T.len); T.R=R; T.cars.reverse(); for(const c of T.cars) c.flip=c.flip? 0 : 1; }
          trainHorn(T.cars[0].cx||0, T.cars[0].cz||0); } }
      if(freight && !T.horned && Math.abs(T.s-T.R.stopS)<120){ T.horned=true; trainHorn(T.cars[0].cx||0, T.cars[0].cz||0); }
      T.s+=T.v*dt;
      if(T.s-T.len>T.R.len){ for(const c of T.cars){ scene.remove(c.mesh); if(c.type==='cont') c.mesh.geometry.dispose(); } TRAINS.moving.splice(i,1); continue; }
    }
    placeTrain(T);
  }
  if(live && state==='drive') trainCollide();
  updatePax(dt, live);
}
/* --- cestujúci na stanici: čakajú na nástupišti, pri zastavení vlaku vystupujú (odídu do budovy) a nastupujú --- */
const PAX={ list:[], ready:false, spots:[], exit:null, refillT:0 };
function setupPax(){
  if(PAX.ready || !pedIM || !TRAINS.routes.length) return; PAX.ready=true;
  const st=WORLD.buildings.find(b=>b.station); if(!st) return;
  // nástupište = trasa najbližšie k budove stanice v mieste zastavenia, odsadené smerom k budove
  let best=null, bd=1e9;
  for(const R of TRAINS.routes){ const P=curveAt(R.C,R.stopS), d=Math.hypot(P.x-st.cx,P.z-st.cz); if(d<bd){ bd=d; best=R; } }
  const R=best, P=curveAt(R.C,R.stopS), Q=curveAt(R.C,R.stopS+2), ux=(Q.x-P.x)/2, uz=(Q.z-P.z)/2;
  let nx=-uz, nz=ux; if(nx*(st.cx-P.x)+nz*(st.cz-P.z)<0){ nx=-nx; nz=-nz; }
  // priečny rez koľajiskom v mieste s: polohy koľají (u > 0 = smerom k budove), len medzi budovou a ±45 m
  const G=TRAINS.G;
  const section=sv=>{ const A=curveAt(R.C,sv), B2=curveAt(R.C,sv+2), tx=(B2.x-A.x)/2, tz=(B2.z-A.z)/2; let mx=-tz, mz=tx;
    if(mx*(st.cx-A.x)+mz*(st.cz-A.z)<0){ mx=-mx; mz=-mz; }
    const us=[]; for(const L of G.lines) for(let i=1;i<L.pts.length;i++){ const a=L.pts[i-1], c=L.pts[i], dx=c.x-a.x, dz=c.z-a.z, den=dx*mz-dz*mx; if(Math.abs(den)<1e-6) continue;
      const t=((A.x-a.x)*mz-(A.z-a.z)*mx)/den; if(t<0||t>1) continue; const u=((a.x-A.x)*dz-(a.z-A.z)*dx)/(-den); if(Math.abs(u)<45) us.push(u); }
    let bu=60; for(let u=0;u<60;u+=.5) if(inBuilding(A.x+mx*u,A.z+mz*u)){ bu=u; break; }
    us.sort((a,b)=>b-a); const q=[]; for(const u of us) if(u<bu-1 && (!q.length || q[q.length-1]-u>1.5)) q.push(u);
    return { A, mx, mz, h:Math.atan2(tz,tx), us:q }; };
  const gapNear=(sec,c0)=>{ let g=null; for(let k=0;k+1<sec.us.length;k++){ const c=(sec.us[k]+sec.us[k+1])/2; if(Math.abs(c-c0)<1.6 && (!g || Math.abs(c-c0)<Math.abs(g.c-c0))) g={ c, w:sec.us[k]-sec.us[k+1] }; } return g; };
  // 4 nízke nástupištia, každé medzi dvoma koľajami (1.–2., 3.–4., 5.–6., 7.–8. od budovy)
  const ref=section(R.stopS), plats=[];
  for(const k of [0,2,4,6]) if(k+1<ref.us.length) plats.push((ref.us[k]+ref.us[k+1])/2);
  const slabs=[], edgesY=[];
  for(let sv=R.stopS-62;sv<R.stopS+62;sv+=4){ const sec=section(sv+2);
    for(const c0 of plats){ const g=gapNear(sec,c0); if(!g) continue; const w=Math.max(1.6,Math.min(4,g.w-2.5)), y=sec.A.y-ROAD_Y-.06;
      const X=sec.A.x+sec.mx*g.c, Z=sec.A.z+sec.mz*g.c;
      slabs.push([X,y+.03,Z,w,.16,4.05,sec.h]);
      for(const sd of [-1,1]) edgesY.push([X+sec.mx*sd*(w/2-.12),y+.05,Z+sec.mz*sd*(w/2-.12),.2,.16,4.05,sec.h]); } }
  { const mk=(list,col)=>{ if(!list.length) return; const IM=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshLambertMaterial({ color:col }), list.length);
      const m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), v=new THREE.Vector3(), sc=new THREE.Vector3();
      list.forEach(([x,y,z,a,bb,d,h],i)=>{ e.set(0,Math.PI/2-h,0); q.setFromEuler(e); v.set(x,y,z); sc.set(a,bb,d); m.compose(v,q,sc); IM.setMatrixAt(i,m); });
      IM.receiveShadow=true; scene.add(IM); };
    mk(slabs,0xbdbab3); mk(edgesY,0xe8c21a); }
  // čakajúci stoja na nástupišti pri koľaji, kde vlaky zastavujú (u = 0)
  const myP=plats.length? plats.reduce((a,c)=>Math.abs(c)<Math.abs(a)? c : a) : null;
  for(let k=0;k<60 && PAX.spots.length<26 && myP!==null;k++){ const sec=section(R.stopS+rnd(-42,42)), g=gapNear(sec,myP); if(!g) continue;
    const w=Math.max(1.6,Math.min(4,g.w-2.5)), u=g.c+rnd(-(w/2-.45),w/2-.45), x=sec.A.x+sec.mx*u, z=sec.A.z+sec.mz*u;
    if(!inBuilding(x,z)) PAX.spots.push({ x, z }); }
  if(!PAX.spots.length) return;
  // vchod do budovy: bod na stene budovy najbližší k stredu nástupišťa (o kúsok pred ňou)
  const M={ x:P.x+nx*3.5, z:P.z+nz*3.5 }; let ex=null, ed=1e9;
  for(let i=0;i<st.pts.length;i++){ const a=st.pts[i], b=st.pts[(i+1)%st.pts.length], c=segClosest(M.x,M.z,a.x,a.z,b.x,b.z); if(c.d<ed){ ed=c.d; ex=c; } }
  PAX.exit=ex? { x:ex.x+(M.x-ex.x)/(ed||1)*.6, z:ex.z+(M.z-ex.z)/(ed||1)*.6 } : M;
  for(let i=0;i<PAX_N;i++) PAX.list.push({ k:PED_N+i, active:false });
  for(let i=0;i<10;i++) paxSpawnWaiting(true);
}
function paxFree(){ return PAX.list.find(p=>!p.active && !p.pending); }
function paxInit(p, x, z){
  Object.assign(p,{ active:true, x, z, y:0, vy:0, gy:groundH(x,z), h:Math.random()*7, spd:rnd(1.1,1.5), t:0, ph:Math.random()*7, sw:0, armS:.06, tilt:0,
    sc:rnd(.9,1.08), wd:rnd(.9,1.18), T:null, tx:x, tz:z });
  colorPed(p);
}
// nový čakajúci: hneď na mieste (pri štarte), inak príde z budovy stanice
function paxSpawnWaiting(now){
  const p=paxFree(); if(!p) return; const sp=pick(PAX.spots), j=()=>rnd(-.6,.6);
  if(now){ paxInit(p, sp.x+j(), sp.z+j()); p.st='wait'; p.t=rnd(2,8); }
  else { paxInit(p, PAX.exit.x, PAX.exit.z); p.st='go'; p.tx=sp.x+j(); p.tz=sp.z+j(); p.then='wait'; }
}
// dvere vozňa najbližšie k bodu (na strane, kde je bod)
function trainDoor(T, x, z){
  let best=null, bd=1e9;
  for(const c of T.cars){ if(!c.mesh.visible || c.cx===undefined || /^l/.test(c.type)) continue;           // lokomotíva nemá dvere pre cestujúcich
    const ux=Math.cos(c.h), uz=Math.sin(c.h), rx=-uz, rz=ux, sd=((x-c.cx)*rx+(z-c.cz)*rz)<0? -1 : 1;
    for(const a of [c.L/2-2.6, -(c.L/2-2.6)]){ const dx=c.cx+ux*a+rx*sd*2.0, dz=c.cz+uz*a+rz*sd*2.0, d=Math.hypot(dx-x,dz-z);
      if(d<bd){ bd=d; best={ x:dx, z:dz, ix:c.cx+ux*a, iz:c.cz+uz*a }; } } }
  return best;
}
function paxArrive(T){
  if(!PAX.ready) return; const st=WORLD.buildings.find(b=>b.station); if(!st || !T.cars[0].cx) return;
  if(Math.hypot(T.cars[0].cx-st.cx,T.cars[0].cz-st.cz)>250) return;
  // vystupujúci: 3–8 ľudí z dverí, postupne, potom do budovy
  const n=3+((Math.random()*6)|0);
  for(let i=0;i<n;i++){ const p=paxFree(); if(!p) break; const c=T.cars[(Math.random()*T.cars.length)|0];
    paxInit(p, 0, 0); p.active=false; p.st='alight'; p.T=T; p.t=1.5+i*rnd(.6,1.4); p.pending=true; }
  // nastupujúci: väčšina čakajúcich (zvyšok čaká na iný vlak)
  for(const p of PAX.list) if(p.active && p.st==='wait' && Math.random()<.75){ p.st='board'; p.T=T; p.t=rnd(.5,4); p.door=null; }
}
function paxDepart(T){
  for(const p of PAX.list){ if(p.T!==T) continue;
    if(p.st==='board' || (p.st==='go' && p.then==='enter')){ const sp=pick(PAX.spots); p.st='go'; p.tx=sp.x; p.tz=sp.z; p.then='wait'; p.T=null; }   // nestihol – čaká ďalej
    else if(p.st==='alight' && p.pending){ p.active=false; p.st=null; p.T=null; } }
  PAX.refillT=rnd(6,14);
}
function updatePax(dt, live){
  if(!PAX.ready){ setupPax(); if(!PAX.ready) return; }
  if(!live || !PAX.exit) return;
  // doplňovanie čakajúcich z budovy
  const waiting=PAX.list.filter(p=>p.active && (p.st==='wait' || (p.st==='go' && p.then==='wait'))).length;
  PAX.refillT-=dt; if(PAX.refillT<=0){ PAX.refillT=rnd(4,10); if(waiting<12) paxSpawnWaiting(false); }
  const far=Math.hypot(car.x-PAX.exit.x, car.z-PAX.exit.z)>700;
  for(const p of PAX.list){
    if(p.st==='alight' && p.pending){ p.t-=dt; if(p.t<=0){ const d=trainDoor(p.T, PAX.exit.x+rnd(-20,20), PAX.exit.z+rnd(-20,20)); p.pending=false;
        if(!d){ p.st=null; continue; } paxInit(p, d.ix, d.iz); p.st='go'; p.T=null; p.tx=d.x; p.tz=d.z; p.then='toexit'; p.spd=rnd(1.2,1.6); } continue; }
    if(!p.active) continue;
    let moved=0, mx=0, mz=0;
    if(p.st==='wait'){ p.t-=dt; if(p.t<=0){ p.t=rnd(3,9); if(Math.random()<.35){ const sp=pick(PAX.spots); p.st='go'; p.tx=sp.x+rnd(-.5,.5); p.tz=sp.z+rnd(-.5,.5); p.then='wait'; } else p.h+=rnd(-1.2,1.2); } }
    else if(p.st==='board'){
      if(p.t>0) p.t-=dt;
      else { if(!p.door) p.door=trainDoor(p.T,p.x,p.z); if(!p.door){ p.st='wait'; p.T=null; }
        else { p.st='go'; p.tx=p.door.x; p.tz=p.door.z; p.then='enter'; p.spd=rnd(1.5,2.1); } }
    }
    if(p.st==='go'){
      const dx=p.tx-p.x, dz=p.tz-p.z, d=Math.hypot(dx,dz), step=p.spd*dt;
      if(d<=step){ p.x=p.tx; p.z=p.tz; moved=d;
        if(p.then==='wait'){ p.st='wait'; p.t=rnd(2,8); }
        else if(p.then==='enter'){ p.st='go'; p.tx=p.door.ix; p.tz=p.door.iz; p.then='gone'; p.spd=1.2; p.T=null; }   // vojde do vozňa
        else if(p.then==='toexit'){ p.st='go'; p.tx=PAX.exit.x+rnd(-.8,.8); p.tz=PAX.exit.z+rnd(-.8,.8); p.then='gone'; }
        else if(p.then==='gone'){ p.active=false; p.st=null; p.T=null; hidePed(p.k); continue; } }
      else { mx=dx/d; mz=dz/d; p.x+=mx*step; p.z+=mz*step; moved=step; }
    }
    if(moved>0){ const want=Math.atan2(mz,mx); p.h+=angWrap(want-p.h)*Math.min(1,dt*9); }
    p.ph+=moved/1.25*Math.PI; const amp=moved>0? .5 : 0; p.sw+=(Math.sin(p.ph)*amp-p.sw)*Math.min(1,dt*14);
    if(far) hidePed(p.k); else drawPed(p);
  }
  for(const m of Object.values(pedIM)) m.instanceMatrix.needsUpdate=true;
}
// auto vs. vozne (obdĺžniky): vytlačí auto von, náraz pribrzdí
function trainCollide(){
  for(const T of TRAINS.moving.concat(TRAINS.parked)) for(const c of T.cars){
    if(!c.mesh.visible || c.cx===undefined) continue;
    const dx=car.x-c.cx, dz=car.z-c.cz; if(dx*dx+dz*dz>(c.L/2+4)**2) continue;
    const ux=Math.cos(c.h), uz=Math.sin(c.h), u=dx*ux+dz*uz, v=-dx*uz+dz*ux, hu=c.L/2+CAR_HW*.6, hv=1.5+CAR_HW;
    if(Math.abs(u)>=hu || Math.abs(v)>=hv) continue;
    const pu=hu-Math.abs(u), pv=hv-Math.abs(v); let nx, nz, push;
    if(pv<pu){ const s=Math.sign(v)||1; nx=-uz*s; nz=ux*s; push=pv; } else { const s=Math.sign(u)||1; nx=ux*s; nz=uz*s; push=pu; }
    car.x+=nx*push; car.z+=nz*push;
    const tv=T.parked? 0 : T.v*(c.flip? 1 : 1), rvx=car.vx-ux*tv, rvz=car.vz-uz*tv, vn=rvx*nx+rvz*nz;
    if(vn<0){ car.vx-=vn*1.3*nx; car.vz-=vn*1.3*nz; if(-vn>3) thud(Math.min(1,-vn/15)); }
  }
}

/* ---------------- 7c. polícia: po 5 zrazených chodcoch naháňa hráča (vrtuľník po ďalších 5) ---------------- */
// Felicie hľadajú cestu po cestnej sieti (A* nad bodmi ciest z OSM), zblízka idú priamo na hráča.
// Počas naháňačky pribudne každých 10 s ďalšie auto (najviac 5) – `POLICE.units`, každé má vlastnú trasu a model.
// Zatknutie: ktorékoľvek auto je do 10 m (aj za jazdy) spolu 2,5 s. Útek: všetky sú ďalej ako 450 m 6 s.
// Hliadky mimo výhľadu hráča nenarážajú do budov, idú rýchlejšie, zaseknuté sa objavia znova za hráčom
// a zaostávajúce (> 300 m) sa po svojej trase dotiahnu na ~170 m.
// x, z, h, parkT = odstavená Felicia po prepustení (model jednotky 0)
const POLICE={ on:false, next:5, start:5, units:[], addT:0, MAX:5, EVERY:10, pool:[], x:0, z:0, y:0, h:0, caughtT:0, lostT:0, parkT:0, siren:null };
let ROADG=null;
function buildRoadGraph(){
  const idx=new Map(), X=[], Z=[], adj=[];
  const id=p=>{ const k=Math.round(p.x*2)+','+Math.round(p.z*2); let i=idx.get(k);
    if(i===undefined){ i=X.length; idx.set(k,i); X.push(p.x); Z.push(p.z); adj.push([]); } return i; };
  const link=(a,b)=>{ if(a===b) return; const d=Math.hypot(X[a]-X[b],Z[a]-Z[b]); adj[a].push(b,d); adj[b].push(a,d); };
  for(const r of WORLD.roads){ let prev=-1;
    for(const p of r.pts){ const i=id(p); if(prev>=0) link(prev,i); prev=i; } }
  // križovatky bez spoločného bodu (zjednodušené OSM línie): koniec cesty do 8 m, vnútorný bod do 2 m
  // sa pripojí na najbližší úsek inej cesty cez nový uzol v mieste priemetu
  const segs=[];
  for(const r of WORLD.roads) r.pts.forEach((p,k)=>{ const end=k===0||k===r.pts.length-1;
    const out=[]; WORLD.roadGrid.query(p.x,p.z,out); let best=null, bd=end? 8 : 2;
    for(const sg of out){ if(sg.road===r) continue; const d=pointSegDist(p.x,p.z,sg.ax,sg.az,sg.bx,sg.bz); if(d<bd){ bd=d; best=sg; } }
    if(best) segs.push([p,best]); });
  for(const [p,sg] of segs){
    const i=id(p), a=id({x:sg.ax,z:sg.az}), b=id({x:sg.bx,z:sg.bz}), c=segClosest(p.x,p.z,sg.ax,sg.az,sg.bx,sg.bz);
    const q=id({x:c.x,z:c.z}); link(i,q); link(q,a); link(q,b); }
  const grid=makeGrid(50); for(let i=0;i<X.length;i++) grid.add(X[i],Z[i],i);
  ROADG={ X, Z, adj, grid };
}
function nearestNode(x,z){
  const G=ROADG, out=[]; G.grid.query(x,z,out); let best=-1, bd=1e18;
  const scan=list=>{ for(const i of list){ const d=(G.X[i]-x)**2+(G.Z[i]-z)**2; if(d<bd){ bd=d; best=i; } } };
  scan(out); if(best<0) scan(G.X.keys()); return best;
}
function roadPath(a,b,G=ROADG){   // A* po grafe (ciest, alebo iný graf v rovnakom tvare) → zoznam uzlov
  const n=G.X.length, g=new Float64Array(n).fill(Infinity), came=new Int32Array(n).fill(-1), done=new Uint8Array(n);
  const hp=[], hf=[], h=i=>Math.hypot(G.X[i]-G.X[b],G.Z[i]-G.Z[b]);
  const push=(i,f)=>{ hp.push(i); hf.push(f); let k=hp.length-1; while(k>0){ const q=(k-1)>>1; if(hf[q]<=hf[k]) break; [hp[q],hp[k]]=[hp[k],hp[q]]; [hf[q],hf[k]]=[hf[k],hf[q]]; k=q; } };
  const pop=()=>{ const top=hp[0], li=hp.pop(), lf=hf.pop(); if(hp.length){ hp[0]=li; hf[0]=lf; let k=0;
      for(;;){ const l=2*k+1, r=l+1; let m=k; if(l<hp.length&&hf[l]<hf[m]) m=l; if(r<hp.length&&hf[r]<hf[m]) m=r; if(m===k) break; [hp[m],hp[k]]=[hp[k],hp[m]]; [hf[m],hf[k]]=[hf[k],hf[m]]; k=m; } }
    return top; };
  g[a]=0; push(a,h(a)); let it=0;
  while(hp.length && it++<40000){
    const u=pop(); if(done[u]) continue; done[u]=1; if(u===b) break;
    const A=G.adj[u]; for(let k=0;k<A.length;k+=2){ const v=A[k], nd=g[u]+A[k+1]; if(nd<g[v]){ g[v]=nd; came[v]=u; push(v,nd+h(v)); } }
  }
  if(!done[b]) return null;
  const path=[]; for(let u=b;u>=0;u=came[u]) path.push(u); return path.reverse();
}
// trasa k hráčovi ako lomená čiara bodov (posledný bod = hráč)
function planPolice(U){
  const G=ROADG, a=nearestNode(U.x,U.z), b=nearestNode(car.x,car.z); if(a<0||b<0) return null;
  const n=roadPath(a,b); if(!n) return null;
  const pts=[{x:U.x,z:U.z}].concat(n.map(i=>({x:G.X[i],z:G.Z[i]}))); pts.push({x:car.x,z:car.z}); return pts;
}
// pure pursuit: priemet na trasu, cieľ `look` m ďalej; `turn` = zmena smeru na najbližších `ahead` m
function followPath(P, pts, look, ahead){
  let bi=P.pi, bd=1e18, bt=0;
  for(let k=P.pi;k<Math.min(pts.length-1,P.pi+6);k++){ const A=pts[k], B=pts[k+1], c=segClosest(P.x,P.z,A.x,A.z,B.x,B.z);
    if(c.d<bd){ bd=c.d; bi=k; bt=c.t; } }
  P.pi=bi;
  const walk=(dist)=>{ let k=bi, t=bt, left=dist;
    for(;k<pts.length-1;k++,t=0){ const A=pts[k], B=pts[k+1], L=Math.hypot(B.x-A.x,B.z-A.z)||1e-6, rem=L*(1-t);
      if(rem>=left){ const u=t+left/L; return { x:A.x+(B.x-A.x)*u, z:A.z+(B.z-A.z)*u, k }; } left-=rem; }
    const E=pts[pts.length-1]; return { x:E.x, z:E.z, k:pts.length-2 }; };
  const tg=walk(look), fa=walk(ahead), A=pts[bi], B=pts[bi+1], F0=pts[fa.k], F1=pts[fa.k+1]||F0;
  let turn=Math.atan2(F1.z-F0.z,F1.x-F0.x)-Math.atan2(B.z-A.z,B.x-A.x); turn=Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)));
  return { x:tg.x, z:tg.z, turn };
}
// je medzi dvoma bodmi budova?
function losBlocked(x0,z0,x1,z1){ for(let k=1;k<6;k++){ const u=k/6; if(inBuilding(x0+(x1-x0)*u, z0+(z1-z0)*u)) return true; } return false; }
// maják: dvojité zábleskovanie vľavo/vpravo
function policeBeacons(K){
  const ph=(performance.now()/1000*1.6)%1, Lon=ph<.12||(ph>.2&&ph<.32), Ron=(ph>.5&&ph<.62)||(ph>.7&&ph<.82);
  if(K.mats.beaconL){ K.mats.beaconL.emissiveIntensity=Lon?6:.2; K.mats.beaconR.emissiveIntensity=Ron?6:.2; }
  if(K.glow){ K.glow[0].visible=Lon; K.glow[1].visible=Ron; }
}
// zatknutie: 3 scény (zatknutý → facka → prepustenie pri Kostole sv. Michala), potom jazda pokračuje
let arrestBusy=false;
async function arrestSequence(){
  if(arrestBusy) return; arrestBusy=true;
  const P=POLICE, n=hits; sirenStop(); P.on=false; hidePoliceUnits(); removeHelicopter(); document.getElementById('chase').classList.remove('on');
  state='arrest'; car.vx=car.vz=0; keys.ArrowUp=keys.KeyW=false; TOUCH.up=TOUCH.down=false; TOUCH.steer=0; hornOff();
  arrestMusicStart();
  const el=document.getElementById('arrest'), big=el.querySelector('.big'), txt=el.querySelector('.txt');
  const scene=(cls,b,t,ms)=>new Promise(res=>{ el.className='on '+cls; big.textContent=b; txt.innerHTML=t;
    let done=false; const fin=()=>{ if(done) return; done=true; clearTimeout(to); el.removeEventListener('pointerdown',fin); window.removeEventListener('keydown',kf); res(); };
    const kf=e=>{ if(e.code==='Space'||e.code==='Enter') fin(); };
    const to=setTimeout(fin,ms); setTimeout(()=>{ el.addEventListener('pointerdown',fin); window.addEventListener('keydown',kf); },400); });
  await scene('s1','🚔 ZATKNUTÝ!', 'Polícia ťa zadržala za zrazenie <b>'+n+'</b> chodcov.<br>Ruky na kapotu!', 3200);
  slapSound();
  await scene('s2','👋 PLESK!', 'Pani podporučíčka ti na stanici vylepila poriadnu facku.<br><i>„Aby si si to zapamätal!“</i>', 3400);
  releaseAtChurch();
  await scene('s3','⛪ Prepustený', 'Pustili ťa pred policajnou stanicou na <b>ulici Sv. Michala</b> pri kostole.<br>Počítadlo zrazených chodcov je vynulované. Jazdi opatrne!', 3600);
  el.className=''; state='drive'; arrestBusy=false;
  arrestMusicStop();
  showMsg('🚗 Jazdíme ďalej – zo Sv. Michala', 2500);
}
// hudba počas naháňačky a zatknutia (8-bit ako hlavný soundtrack); prednosť: zatknutie > naháňačka > hlavná hudba
//  naháňačka: L.U.Z.A. – Idú po mne – začiatok po rap raz, potom dookola beat (loopStart–loopEnd)
//  zatknutie: Yaku, Esko – Predohra – začiatok ako slučka
const ARREST_MUSIC={ key:'LEVICE_ARREST_MUSIC', buffer:null, loading:null, node:null, gain:null, on:false };
const CHASE_MUSIC={ key:'LEVICE_CHASE_MUSIC', buffer:null, loading:null, node:null, gain:null, on:false };
function trackPrep(T){
  const D=window[T.key]; if(!audio.ctx || !D || !D.b64) return Promise.resolve();
  if(!T.loading) T.loading=audio.ctx.decodeAudioData(b64ToBytes(D.b64))
    .then(b=>{ T.buffer=cutLoop(b,{start:0,end:0}); }).catch(e=>console.warn('Hudba '+T.key+' sa nedá dekódovať:',e));
  return T.loading;
}
function trackPlay(T){
  if(T.node || !T.buffer) return;
  const D=window[T.key], s=audio.ctx.createBufferSource(); s.buffer=T.buffer; s.loop=true;
  if(D.loopEnd>D.loopStart && D.loopEnd<=T.buffer.duration){ s.loopStart=D.loopStart; s.loopEnd=D.loopEnd; }   // úvod raz, potom slučka
  const g=audio.ctx.createGain(); g.gain.value=SOUNDTRACK.volume; s.connect(g); g.connect(audio.master); s.start();
  T.node=s; T.gain=g;
}
function trackHalt(T){ if(T.node){ try{ T.node.stop(); }catch(e){} T.node.disconnect(); T.gain.disconnect(); T.node=T.gain=null; } }
function musicWanted(){
  if(audio.musicOff) return null;
  for(const T of [ARREST_MUSIC, CHASE_MUSIC]) if(T.on && window[T.key]) return T;
  return 'main';
}
// zapne tú hudbu, ktorá má práve hrať, ostatné vypne
function bgMusic(){
  if(!audio.ctx) return;
  const want=musicWanted();
  for(const T of [ARREST_MUSIC, CHASE_MUSIC]) if(T!==want) trackHalt(T);
  if(want==='main'){ if(state!=='menu' && state!=='loading') Music.start(); return; }
  Music.stop();
  if(want) trackPrep(want).then(()=>{ if(musicWanted()===want) trackPlay(want); });
}
function arrestMusicStart(){ ARREST_MUSIC.on=true; CHASE_MUSIC.on=false; bgMusic(); }
function arrestMusicStop(){ ARREST_MUSIC.on=false; bgMusic(); }
function chaseMusic(on){ if(CHASE_MUSIC.on===on) return; CHASE_MUSIC.on=on; bgMusic(); }
// zvuk facky: ostrý tlesk (šum cez pásmovú priepusť) + tupý úder
function slapSound(){
  if(!audio.ctx||audio.muted) return;
  const c=audio.ctx, t=c.currentTime+.05, b=c.createBuffer(1,c.sampleRate*.25|0,c.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.exp(-i/(c.sampleRate*.018));
  const src=c.createBufferSource(); src.buffer=b; const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=2600; bp.Q.value=.8;
  const g=c.createGain(); g.gain.value=1.1; src.connect(bp); bp.connect(g); g.connect(audio.master); src.start(t);
  thud(.5);
}
// hráč na ceste pri Kostole sv. Michala, za ním odstavená policajná Felicia s majákom
// --- vrtuľník MI-8, bezpečné domy, cyklisti (podľa vetvy linca – lalovgadzo) ---
// vrtuľník MI-8: pridá sa k naháňačke po ďalších HELI_AT zrazených od jej začiatku (prvá naháňačka po 5 → vrtuľník po 10); letí nad hráčom, keď je nad ním 3 s, zatkne ho
const HELI_AT=5;
const HELI={ on:false, x:0, z:0, y:120, h:0, v:60, group:null, rotor:null, tail:null, dist:0, arrestT:0 };
function spawnHelicopter(){
  if(HELI.on) return;
  if(!HELI.group){
    const g=new THREE.Group(), green=new THREE.MeshLambertMaterial({ color:0x4a5d3a }), dark=new THREE.MeshLambertMaterial({ color:0x2e2e2e });
    const fus=new THREE.Mesh(new THREE.CylinderGeometry(1.8,2.2,14,12).rotateX(Math.PI/2),green); g.add(fus);                    // trup
    const cab=new THREE.Mesh(new THREE.SphereGeometry(1.6,10,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshLambertMaterial({ color:0x88bbdd }));
    cab.rotation.x=Math.PI/2; cab.position.set(0,.2,7); g.add(cab);                                                                // kabína
    const tail=new THREE.Mesh(new THREE.CylinderGeometry(.4,.7,9,8).rotateX(Math.PI/2),green); tail.position.set(0,1.2,-11); g.add(tail);
    const fin=new THREE.Mesh(new THREE.BoxGeometry(.2,2.4,1.4),green); fin.position.set(0,2.2,-15.2); g.add(fin);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.9,8),dark); hub.position.set(0,2.6,0); g.add(hub);
    const rotor=new THREE.Group(); rotor.position.set(0,3,0); g.add(rotor);                                                       // hlavná vrtuľa (5 listov)
    for(let i=0;i<5;i++){ const b=new THREE.Mesh(new THREE.BoxGeometry(10.5,.08,.55),dark); b.position.x=5.25; const a=new THREE.Group(); a.rotation.y=i*Math.PI*2/5; a.add(b); rotor.add(a); }
    const trot=new THREE.Group(); trot.position.set(.35,2.4,-15.2); g.add(trot);                                                  // chvostová vrtuľa
    for(let i=0;i<3;i++){ const b=new THREE.Mesh(new THREE.BoxGeometry(.06,1.9,.3),dark); b.rotation.x=i*Math.PI*2/3; trot.add(b); }
    for(const s of [-1,1]){ const sk=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,6,6).rotateX(Math.PI/2),dark); sk.position.set(s*1.6,-2.3,1); g.add(sk); }   // podvozok
    HELI.group=g; HELI.rotor=rotor; HELI.tail=trot; scene.add(g);
  }
  Object.assign(HELI,{ on:true, x:car.x+800, z:car.z+800, y:120, arrestT:0 }); HELI.group.visible=true; heliSoundStart();
  showMsg('🚁 MI-8 vrtuľník sa pripája k naháňačke!', 3500);
}
function removeHelicopter(){ HELI.on=false; HELI.arrestT=0; if(HELI.group) HELI.group.visible=false; heliSoundStop(); }
// zvuk vrtuľníka: 1 s slučka – údery listov hlavnej vrtule 16×/s (5 listov × 192 ot/min), hlboký šum, dunenie, pískanie turbín;
// hlasitosť, farba (ďalej = tlmenejšie) a smer podľa polohy
function heliSoundStart(){
  if(!audio.ctx || HELI.snd) return;
  const c=audio.ctx, sr=c.sampleRate, n=sr, buf=c.createBuffer(1,n,sr), d=buf.getChannelData(0);
  let lp=0, lp2=0, ph=0;
  for(let i=0;i<n;i++){ const t=i/sr, bp=(t*16)%1;
    const slap=Math.exp(-bp*22)*(1-Math.exp(-bp*400));                       // úder listu
    const w=Math.random()*2-1; lp+=(w-lp)*.06; lp2+=(lp-lp2)*.06;              // hlboký šum
    ph+=2*Math.PI*2350/sr;
    d[i]=lp2*(2.2+7*slap) + Math.sin(2*Math.PI*16*t)*.12*slap + Math.sin(2*Math.PI*48*t)*.05 + Math.sin(ph)*.012; }
  let pk=0; for(let i=0;i<n;i++) pk=Math.max(pk,Math.abs(d[i])); for(let i=0;i<n;i++) d[i]/=pk;
  const src=c.createBufferSource(); src.buffer=buf; src.loop=true;
  const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1500;
  const g=c.createGain(); g.gain.value=0; const pn=c.createStereoPanner? c.createStereoPanner() : null;
  src.connect(f); f.connect(g); if(pn){ g.connect(pn); pn.connect(audio.master); } else g.connect(audio.master); src.start();
  HELI.snd={ src, f, g, pn };
}
function heliSoundStop(){ const S=HELI.snd; if(!S) return; HELI.snd=null; const t=audio.ctx.currentTime; S.g.gain.setTargetAtTime(0,t,.15); S.src.stop(t+.8); }
function heliSoundUpdate(){
  const S=HELI.snd; if(!S) return; const t=audio.ctx.currentTime;
  const dx=HELI.x-car.x, dz=HELI.z-car.z, dy=HELI.y-(car.y||groundH(car.x,car.z)), d=Math.hypot(dx,dy,dz);
  const vol= state==='drive'&&!audio.muted? .5*Math.min(1,240/(d+60)) : 0;   // hlasný, počuť ho už z ~1 km
  S.g.gain.setTargetAtTime(vol,t,.1); S.f.frequency.setTargetAtTime(Math.max(450,2200-d*1.1),t,.1);
  if(S.pn){ const rx=Math.cos(car.h+Math.PI/2), rz=Math.sin(car.h+Math.PI/2); S.pn.pan.setTargetAtTime(Math.max(-1,Math.min(1,(dx*rx+dz*rz)/(Math.hypot(dx,dz)+1)*.8)),t,.1); }
}
function updateHelicopter(dt, live){
  if(!HELI.on) return;
  const dx=car.x-HELI.x, dz=car.z-HELI.z, d=Math.hypot(dx,dz); HELI.dist=d;
  if(live && d>8){ const s=Math.min(d-8,HELI.v*dt); HELI.x+=dx/d*s; HELI.z+=dz/d*s; HELI.h=Math.atan2(dz,dx); }
  const gy=groundH(HELI.x,HELI.z), ty=gy+(d<150? 45 : 120); HELI.y+=(ty-HELI.y)*Math.min(1,dt*.8);   // nad hráčom klesne nižšie
  const g=HELI.group; g.position.set(HELI.x,HELI.y,HELI.z); g.rotation.set(0,Math.PI/2-HELI.h,0);
  HELI.rotor.rotation.y+=30*dt; HELI.tail.rotation.x+=50*dt; heliSoundUpdate();
  if(live && state==='drive' && d<15){ HELI.arrestT+=dt; if(HELI.arrestT>3) arrestSequence(); }
  else HELI.arrestT=Math.max(0,HELI.arrestT-dt);
  // odpočet zatknutia vrtuľníkom v pruhu naháňačky (ako pri policajnom aute; ak ťa má aj auto, ostane jeho odpočet)
  if(HELI.arrestT>.3 && state==='drive' && !(POLICE.on && POLICE.caughtT>.3)){ const el=document.getElementById('chase'); el.classList.add('on');
    el.textContent='🚁 STOJ! Vrtuľník ťa má – '+Math.max(0,3-HELI.arrestT).toFixed(1)+' s'; }
}

// bezpečné domy: počas naháňačky vojdi do žltého kruhu – polícia (aj vrtuľník) prestane naháňať
const SAFE_HOUSES=[
  { street:'Z. Nejedlého', name:'Bezpečný dom na Z. Nejedlého' },
  { stop:'Gymnázium',      name:'Gymnázium Andreja Vrábla' },
  { street:'K. Marxa',     name:'Dom na K. Marxa' },
  { street:'Sv. Michala',  name:'Policajná stanica Sv. Michala' },
  { street:'Ľ. Štúra',     name:'Bezpečný dom na Ľ. Štúra' }
];
const SAFE_R=14, SAFE_MARKERS=[], SAFE_HIDE={ t:0, NEED:2 };   // NEED: koľko sekúnd treba v kruhu stáť
// zastrčené miesto do 250 m od (p): obslužná cesta/dvor, ≥ 30 m od hlavných ulíc, výhľad na ne zakrýva budova, okolo viac budov
function hiddenSpot(p, taken){
  const MAIN=new Set(['trunk','primary','secondary','tertiary']), mainSegs=WORLD.roadSegs.filter(q=>q.road && MAIN.has(q.road.hw) && Math.abs(q.ax-p.x)<400 && Math.abs(q.az-p.z)<400);
  let best=null, bs=-1e9; const qb=[];
  for(const r of WORLD.roads){ if(r.hw!=='service' && r.hw!=='living_street') continue;
    for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], b=r.pts[i+1], L=Math.hypot(b.x-a.x,b.z-a.z);
      for(let u=0;u<=L;u+=5){ const x=a.x+(b.x-a.x)*u/(L||1), z=a.z+(b.z-a.z)*u/(L||1), dA=Math.hypot(x-p.x,z-p.z); if(dA>250) continue;
        if(taken.some(m=>Math.hypot(m.x-x,m.z-z)<300) || inBuilding(x,z)) continue;
        let md=1e9, mx=0, mz=0; for(const q of mainSegs){ const c=segClosest(x,z,q.ax,q.az,q.bx,q.bz); if(c.d<md){ md=c.d; mx=c.x; mz=c.z; } }
        if(md<30 || !losBlocked(x,z,mx,mz)) continue;
        WORLD.bldGrid.query(x,z,qb); let nb=0; for(const B of new Set(qb)) if(!B.noRender && Math.hypot(B.cx-x,B.cz-z)<40) nb++;
        if(nb<3) continue;
        const sc=Math.min(md,90)+6*Math.min(nb,8)-.08*dA;
        if(sc>bs){ bs=sc; best={ x, z }; } } } }
  if(!best) return null;
  let nm=null, nd=1e9; for(const q of WORLD.roadSegs){ if(!q.name) continue; const c=segClosest(best.x,best.z,q.ax,q.az,q.bx,q.bz); if(c.d<nd){ nd=c.d; nm=q.name; } }
  best.street=nm||'ulici'; return best;
}
function createSafeHouseMarkers(){
  const ringGeo=new THREE.RingGeometry(12,14,40), beamGeo=new THREE.CylinderGeometry(3,5,80,16,1,true);
  for(const sh of SAFE_HOUSES){
    let p=null;
    if(sh.stop){ const s=(WORLD.busStops||[]).find(q=>q.name===sh.stop); if(s) p={ x:s.x, z:s.z }; }
    else { const rs=WORLD.roads.filter(r=>r.name===sh.street && r.pts.length>1); if(rs.length){   // stred najdlhšieho úseku ulice
      const r=rs.reduce((m,q)=>q.len>m.len? q : m); let acc=0;
      for(let i=0;i<r.pts.length-1 && !p;i++){ const a=r.pts[i], b=r.pts[i+1], L=Math.hypot(b.x-a.x,b.z-a.z);
        if(acc+L>=r.len/2){ const t=(r.len/2-acc)/L; p={ x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t }; } acc+=L; } } }
    if(!p){ console.log('Bezpečný dom nenájdený: '+sh.name); continue; }
    const hid=hiddenSpot(p, SAFE_MARKERS); if(hid){ p=hid; sh.name='Dvor za domami – '+hid.street; }   // zastrčené miesto za budovami
    const y=surfaceH(p.x,p.z,groundH(p.x,p.z)+1).h+ROAD_Y;
    const ring=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({ color:0xffcc00, transparent:true, opacity:.6, side:THREE.DoubleSide, depthWrite:false }));
    ring.rotation.x=-Math.PI/2; ring.position.set(p.x,y+.12,p.z); scene.add(ring);
    const beam=new THREE.Mesh(beamGeo,new THREE.MeshBasicMaterial({ color:0xffdd44, transparent:true, opacity:.15, side:THREE.DoubleSide, depthWrite:false }));
    beam.position.set(p.x,y+40,p.z); scene.add(beam);
    ring.visible=beam.visible=false;   // svietia len počas naháňačky
    SAFE_MARKERS.push({ sh, x:p.x, z:p.z, ring, beam });
  }
}
function updateSafeHouses(dt){
  const t=performance.now()*.002, on=POLICE.on;
  for(const m of SAFE_MARKERS){ m.ring.visible=m.beam.visible=on; if(!on) continue; m.ring.material.opacity=.4+.3*Math.sin(t); const s=1+.05*Math.sin(t*1.5); m.ring.scale.set(s,s,s);
    m.beam.material.opacity=.1+.08*Math.sin(t*.7); }
  if(!POLICE.on || state!=='drive'){ SAFE_HIDE.t=0; return; }
  // v kruhu treba aspoň 2 s stáť (takmer na mieste); odídeš alebo sa pohneš = odznova
  const m=SAFE_MARKERS.find(q=>Math.hypot(car.x-q.x,car.z-q.z)<SAFE_R), still=Math.hypot(car.vx,car.vz)<1.5;
  if(!m || !still){ SAFE_HIDE.t=0; return; }
  SAFE_HIDE.t+=dt;
  const el=document.getElementById('chase'); el.classList.add('on');
  el.textContent='🏠 Ukrývaš sa – '+Math.max(0,SAFE_HIDE.NEED-SAFE_HIDE.t).toFixed(1)+' s'+(HELI.on? ' · 🚁 '+Math.round(HELI.dist)+' m' : '');
  if(SAFE_HIDE.t>=SAFE_HIDE.NEED){ SAFE_HIDE.t=0;
    hits=0; POLICE.next=5; document.getElementById('hits').textContent='0'; document.getElementById('hitsT').textContent='0';
    stopPolice(); showMsg('🏠 Si v bezpečí – '+m.sh.name, 3000); }
}

// cyklisti: jazdia stredom pruhu (asi každý piaty v protismere), na konci ulice pokračujú na nadväzujúcu;
// jazdec = rovnaký model ako chodci (inštancie v pedIM za chodcami a cestujúcimi), sedí, šliape, drží riadidlá;
// zrazený (nitro naplno): odletí a poleží ako chodec, vstane, dôjde k bicyklu, zdvihne ho a pokračuje v jazde
const CYC_N=30, CYC_R=260, CYC_FAR=420, CYCLISTS=[];
const CYC_HW=new Set(['primary','secondary','tertiary','residential','unclassified','living_street','service']);
let cycRoads=null, cycEnds=null;
function cycKey(p){ return Math.round(p.x/4)+','+Math.round(p.z/4); }
function cycPrep(){
  cycRoads=WORLD.roads.filter(r=>CYC_HW.has(r.hw) && r.pts.length>1 && r.len>20 && !r.bridge);
  cycEnds=new Map();
  for(const r of cycRoads) for(const [end,p] of [[0,r.pts[0]],[1,r.pts[r.pts.length-1]]]){ const k=cycKey(p); if(!cycEnds.has(k)) cycEnds.set(k,[]); cycEnds.get(k).push({ r, end }); }
}
function cycModel(){   // len bicykel (jazdca kreslí model chodca)
  if(!cycModel.k) cycModel.k={ wheel:new THREE.TorusGeometry(.32,.045,6,14), frame:new THREE.BoxGeometry(.05,.05,1.0), bar:new THREE.BoxGeometry(.5,.04,.04),
    post:new THREE.BoxGeometry(.04,.32,.04), seat:new THREE.BoxGeometry(.12,.05,.24), dark:new THREE.MeshLambertMaterial({ color:0x222222 }) };
  const K=cycModel.k, g=new THREE.Group(), bike=new THREE.Group(); g.add(bike);
  const paint=new THREE.MeshLambertMaterial({ color:[0x3366cc,0xcc3333,0x33aa55,0xdddddd,0x222222][(Math.random()*5)|0] });
  for(const z of [-.5,.5]){ const w=new THREE.Mesh(K.wheel,K.dark); w.rotation.y=Math.PI/2; w.position.set(0,.4,z); bike.add(w); }   // spodok pneumatiky ~2 cm nad cestou
  const fr=new THREE.Mesh(K.frame,paint); fr.position.set(0,.68,0); bike.add(fr);
  const sp=new THREE.Mesh(K.post,paint); sp.position.set(0,.8,-.2); bike.add(sp);
  const st=new THREE.Mesh(K.seat,K.dark); st.position.set(0,.97,-.22); bike.add(st);
  const fk=new THREE.Mesh(K.post,paint); fk.position.set(0,.86,.42); bike.add(fk);
  const hb=new THREE.Mesh(K.bar,K.dark); hb.position.set(0,1.02,.42); bike.add(hb);
  g.traverse(o=>{ if(o.isMesh) o.castShadow=true; }); scene.add(g); g.userData.bike=bike; return g;
}
function cycPlace(c, x0, z0){   // na cestu: pri bode (x0,z0), inak náhodne v okolí auta
  for(let tries=0;tries<(x0===undefined? 30 : 1);tries++){
    let x=x0, z=z0; if(x===undefined){ const a=Math.random()*Math.PI*2, rr=40+Math.random()*CYC_R; x=car.x+Math.cos(a)*rr; z=car.z+Math.sin(a)*rr; }
    const nr=nearestRoad(x,z);
    if(!nr || !nr.seg.road || !CYC_HW.has(nr.seg.road.hw) || nr.seg.road.bridge) continue;
    const r=nr.seg.road, i=r.pts.findIndex((p,k)=>k<r.pts.length-1 && Math.abs(p.x-nr.seg.ax)<1e-6 && Math.abs(p.z-nr.seg.az)<1e-6); if(i<0) continue;
    if(x0===undefined) Object.assign(c,{ dir:Math.random()<.5? 1 : -1, wrong:Math.random()<.2, v:3.5+Math.random()*3 });   // asi každý piaty v protismere
    Object.assign(c,{ r, i, t:nr.t, st:'ride', fall:null }); c.P.st='ride'; cycReset(c); c.mesh.visible=true; return true;
  }
  if(x0===undefined){ c.r=null; c.mesh.visible=false; hidePed(c.P.k); }
  return false;
}
function cycReset(c){ const o=c.mesh.userData.bike; o.position.set(0,0,0); o.rotation.set(0,0,0); }
// jazdec na bicykli: model chodca v sede – nohy šliapu, ruky na riadidlách, mierne predklonený
function drawRider(c){
  const P=c.P, k=P.k, ph=P.ped;
  _e.set(.12, Math.PI/2-c.h, 0); _qt.setFromEuler(_e);
  _v.set(c.x, c.y+.1, c.z); _sv.set(P.sc*P.wd, P.sc, P.sc); _B.compose(_v,_qt,_sv);
  part(pedIM.leg, 2*k,    .1,.86,-.18, -.55-.4*Math.sin(ph),  0);
  part(pedIM.leg, 2*k+1, -.1,.86,-.18, -.55+.4*Math.sin(ph),  0);
  part(pedIM.arm, 2*k,    .27,1.42,-.18, -.78,  .05);
  part(pedIM.arm, 2*k+1, -.27,1.42,-.18, -.78, -.05);
  part(pedIM.torso, k, 0,.86,-.18, 0,0);
  part(pedIM.head,  k, 0,1.47,-.18, 0,0);
  part(pedIM.hair,  k, 0,1.66,-.18, 0,0);
}
function cycKnock(c, sp){
  const ux=car.vx/sp, uz=car.vz/sp, ly=(c.x-car.x)*-uz+(c.z-car.z)*ux, side=Math.sign(ly)||1;
  let vx=car.vx*.55-uz*side*(2.5+sp*.3), vz=car.vz*.55+ux*side*(2.5+sp*.3); const hv=Math.hypot(vx,vz); if(hv>17){ vx*=17/hv; vz*=17/hv; }
  const P=c.P; Object.assign(P,{ st:'fly', x:c.x, z:c.z, y:.9, gy:undefined, vx, vz, vy:2.6+sp*.16, tilt:0, sw:0, armS:.06, spin:rnd(-5,5)*Math.min(1,sp/18), h:Math.atan2(-uz,-ux) });
  say(P, pick(SAY[P.lang].hit));
  const o=c.mesh.userData.bike, rot=c.mesh.rotation.y; c.mesh.rotation.set(0,0,0); o.rotation.y=rot;
  c.st='down'; c.fall={ x:0, y:0, z:0, vx:vx*.6, vz:vz*.6, vy:1+sp*.05, spin:(Math.random()-.5)*6, roll:0, up:0 };
  car.vx*=.9; car.vz*=.9;
}
function cycBike(c, dt){   // bicykel: odskočí, prevráti sa na bok a odkĺže; pri zdvíhaní sa postaví
  const F=c.fall, o=c.mesh.userData.bike;
  F.vy-=9.8*dt; const nx=c.x+F.x+F.vx*dt, nz=c.z+F.z+F.vz*dt;
  if(inBuilding(nx,nz)){ F.vx*=-.3; F.vz*=-.3; } else { F.x+=F.vx*dt; F.z+=F.vz*dt; }
  F.y+=F.vy*dt;
  if(F.y<=0){ F.y=0; if(F.vy<0) F.vy= F.vy<-3? -F.vy*.25 : 0; const fr=Math.max(0,1-4*dt); F.vx*=fr; F.vz*=fr; F.spin*=fr; }
  o.position.set(F.x,F.y,F.z); o.rotation.y+=F.spin*dt;
  const want= F.up? 0 : Math.PI/2; F.roll+=(want-F.roll)*Math.min(1,dt*(F.up? 4 : 6)); o.rotation.z=F.roll;
}
function cycRider(c, dt, live){   // jazdec po páde: letí → leží → vstáva → ide k bicyklu → zdvihne ho a nasadne
  const P=c.P, F=c.fall, bx=c.x+F.x, bz=c.z+F.z;
  if(live) switch(P.st){
    case 'fly': { const nx=P.x+P.vx*dt, nz=P.z+P.vz*dt; if(inBuilding(nx,nz)){ P.vx*=-.3; P.vz*=-.3; } else { P.x=nx; P.z=nz; }
      P.h+=P.spin*dt; P.tilt+=(-Math.PI/2-P.tilt)*Math.min(1,dt*7);
      if(P.y<=0 && P.vy<=0){ P.st='down'; P.t=rnd(2,3.2); P.vx*=.4; P.vz*=.4; } break; }
    case 'down': { const nx=P.x+P.vx*dt, nz=P.z+P.vz*dt; if(!inBuilding(nx,nz)){ P.x=nx; P.z=nz; }
      const fr=Math.max(0,1-5*dt); P.vx*=fr; P.vz*=fr; P.tilt+=(-Math.PI/2-P.tilt)*Math.min(1,dt*10);
      P.t-=dt; if(P.t<=0){ P.st='getup'; P.t=.8; } break; }
    case 'getup': P.tilt*=Math.max(0,1-dt*5); P.t-=dt; if(P.t<=0){ P.tilt=0; P.st='walk'; P.ph=0; } break;
    case 'walk': { const dx=bx-P.x, dz=bz-P.z, d=Math.hypot(dx,dz);
      if(d<.9){ P.st='lift'; P.t=.9; F.up=1; P.sw=0; break; }
      const s=Math.min(d,1.4*dt); P.x+=dx/d*s; P.z+=dz/d*s; P.h=Math.atan2(dz,dx); P.ph+=dt*7; P.sw=Math.sin(P.ph)*.5; break; }
    case 'lift': P.t-=dt; P.armS=.06+.3*Math.min(1,(.9-P.t)*2); if(P.t<=0){ P.armS=.06;   // nasadne: pokračuje z miesta, kde leží bicykel
      if(!cycPlace(c,bx,bz)){ c.fall=null; cycPlace(c); } } break;
  }
  if(P.y>0 || P.vy>0){ P.vy-=9.8*dt; P.y+=P.vy*dt; if(P.y<0){ P.y=0; P.vy=0; } }
  if(P.st!=='ride' && c.fall) drawPed(P);
}
function initCyclists(){
  cycPrep();
  for(let i=0;i<CYC_N;i++){
    const P={ k:PED_N+PAX_N+i, active:true, x:0, z:0, y:0, vy:0, vx:0, vz:0, h:0, tilt:0, sw:0, armS:.06, spin:0, ped:Math.random()*7,
      sc:rnd(.9,1.08), wd:rnd(.9,1.18), lang:pick(SAY_LANGS), st:'ride', gy:undefined };
    colorPed(P);
    const c={ mesh:cycModel(), P }; cycPlace(c); CYCLISTS.push(c);
  }
}
function updateCyclists(dt, live){
  if(!cycRoads) return;
  const csp=Math.hypot(car.vx,car.vz);
  for(const c of CYCLISTS){
    if(c.fall){ if(live) cycBike(c,dt); cycRider(c,dt,live); continue; }
    if(!c.r || Math.hypot(c.x-car.x,c.z-car.z)>CYC_FAR) cycPlace(c);
    if(!c.r) continue;
    let a=c.r.pts[c.i], b=c.r.pts[c.i+1], L=Math.hypot(b.x-a.x,b.z-a.z)||1;
    if(live){ c.t+=c.dir*c.v*dt/L; c.P.ped+=c.v*dt*1.6;
      while(c.t>1 || c.t<0){
        const ni=c.i+(c.t>1? 1 : -1);
        if(ni>=0 && ni<c.r.pts.length-1){ const over=(c.t>1? c.t-1 : -c.t)*L; c.i=ni; a=c.r.pts[c.i]; b=c.r.pts[c.i+1]; L=Math.hypot(b.x-a.x,b.z-a.z)||1; c.t= c.dir>0? over/L : 1-over/L; continue; }
        // koniec ulice: nadväzujúca ulica, inak otočka
        const endP= c.dir>0? c.r.pts[c.r.pts.length-1] : c.r.pts[0], nx=(cycEnds.get(cycKey(endP))||[]).filter(q=>q.r!==c.r);
        if(nx.length){ const q=nx[(Math.random()*nx.length)|0]; c.r=q.r; c.dir= q.end===0? 1 : -1; c.i= c.dir>0? 0 : c.r.pts.length-2; c.t= c.dir>0? 0 : 1; }
        else { c.dir=-c.dir; c.t=Math.max(0,Math.min(1,c.t)); }
        a=c.r.pts[c.i]; b=c.r.pts[c.i+1]; L=Math.hypot(b.x-a.x,b.z-a.z)||1; break;
      } }
    const ux=(b.x-a.x)/L, uz=(b.z-a.z)/L, side=(HW_CLASS[c.r.hw]||3)/2*c.dir*(c.wrong? -1 : 1);   // stred pruhu v smere jazdy (v protismere ľavý)
    c.x=a.x+(b.x-a.x)*c.t-uz*side; c.z=a.z+(b.z-a.z)*c.t+ux*side;
    c.y=surfaceH(c.x,c.z,c.y===undefined? groundH(c.x,c.z)+1 : c.y+1).h+ROAD_Y;
    c.h=Math.atan2(uz*c.dir,ux*c.dir);
    c.mesh.position.set(c.x,c.y,c.z); c.mesh.rotation.set(0,Math.PI/2-c.h,0);
    drawRider(c);
    if(live && state==='drive' && csp>2 && Math.hypot(car.x-c.x,car.z-c.z)<1.8){
      NITRO.tank=1; NITRO.locked=false;                                   // zrazený cyklista = nitro naplno (počet zrazených sa nemení)
      thud(Math.min(1,csp/20)); showMsg('🚴 Zrazil si cyklistu! 🔥 Nitro naplno', 2000);
      cycKnock(c,csp); }
  }
  for(const m of Object.values(pedIM)) m.instanceMatrix.needsUpdate=true;
}
function releaseAtChurch(){
  hits=0; POLICE.next=5; document.getElementById('hits').textContent='0'; document.getElementById('hitsT').textContent='0';
  // slepý koniec ulice Sv. Michala (obratisko pri stanici, pod kostolom); auto otočené von z obratiska
  let ex, ez, h;
  const ch=(WORLD.buildings||[]).find(b=>/Michala/.test(b.name||'')), ref=ch? {x:ch.cx,z:ch.cz} : project(48.21880,18.60490);
  let bd=1e9;
  for(const r of WORLD.roads){ if(r.name!=='Sv. Michala') continue;
    for(const k of [0, r.pts.length-1]){ const e=r.pts[k], q=r.pts[k? k-1 : 1], d=Math.hypot(e.x-ref.x,e.z-ref.z);
      if(d<bd){ bd=d; ex=e.x; ez=e.z; h=Math.atan2(q.z-e.z,q.x-e.x); } } }
  if(ex===undefined){ ex=345.8; ez=-315.1; h=-2.42; }
  const sx=ex+Math.cos(h)*8, sz=ez+Math.sin(h)*8;
  placeCar(sx, sz, h); car.y=surfaceH(car.x,car.z,groundH(car.x,car.z)).h;
  look.yaw=0; look.pitch=0;
  const K=policeKit(), P=POLICE; if(!K) return;
  let px=ex+Math.cos(h)*.5, pz=ez+Math.sin(h)*.5;                      // polícia v obratisku za tebou
  Object.assign(P,{ x:px, z:pz, h, parkT:40 }); P.y=surfaceH(P.x,P.z,groundH(P.x,P.z)).h; policeGlow(K);
  K.group.visible=true; K.group.position.set(P.x,P.y,P.z); K.group.rotation.set(0,Math.PI/2-P.h,0);
}
// odstavená polícia: bliká, dá sa do nej naraziť; zmizne po čase alebo keď odídeš ďaleko
function updateParkedPolice(dt, K){
  const P=POLICE; P.parkT-=dt;
  const d=Math.hypot(car.x-P.x,car.z-P.z);
  if(P.parkT<=0 || d>250){ P.parkT=0; K.group.visible=false; return; }
  if(state==='drive' && d<3.3 && d>1e-3){ const nx=(car.x-P.x)/d, nz=(car.z-P.z)/d; car.x=P.x+nx*3.3; car.z=P.z+nz*3.3;
    const vn=car.vx*nx+car.vz*nz; if(vn<0){ car.vx-=vn*1.5*nx; car.vz-=vn*1.5*nz; if(-vn>3) thud(Math.min(1,-vn/15)); } }
  policeBeacons(K);
}
function policeKit(){ const M=CAR_MODELS.police; return M&&M.kit; }
// model pre i-tu jednotku: 0 = pôvodný, ďalšie = kópie (spoločné geometrie a materiály, vlastné kolesá a žiara)
function policeUnitKit(i){
  const K=policeKit(); if(!K || i===0) return K;
  if(!POLICE.pool[i]){
    const g=K.group.clone(true), A=[], B=[]; K.group.traverse(o=>A.push(o)); g.traverse(o=>B.push(o));
    const map=new Map(A.map((o,k)=>[o,B[k]]));
    for(const o of B.filter(o=>o.isSprite)) o.parent.remove(o);            // žiara pôvodného modelu sa nekopíruje
    g.visible=false; scene.add(g);
    POLICE.pool[i]={ ...K, group:g, wheels:K.wheels.map(w=>map.get(w)), steer:K.steer.map(w=>map.get(w)), glow:null };
  }
  return POLICE.pool[i];
}
function policeGlow(K){   // žiara majáka (aditívne sprity nad svetlami)
  if(K.glow) return;
  if(!policeGlow.tex){ const cv=document.createElement('canvas'); cv.width=cv.height=64; const g=cv.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,80,80,1)'); gr.addColorStop(.35,'rgba(255,20,20,.55)'); gr.addColorStop(1,'rgba(255,0,0,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64);
    policeGlow.tex=new THREE.CanvasTexture(cv); }
  K.glow=[.26,-.26].map(x=>{ const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:policeGlow.tex, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true }));
    sp.scale.set(1.6,1.6,1); sp.position.set(x,1.57,-.05); K.group.add(sp); return sp; });
}
// nová jednotka na ceste 250–450 m (prvá 150–300 m) od hráča z ľubovoľného smeru (aj spredu a zboku), len kde ju hráč nevidí
// (za budovou, inak ďaleko v hmle); najradšej zo smeru, odkiaľ ešte žiadna hliadka nejde, a ďalej od ostatných
function spawnPoliceUnit(){
  const P=POLICE, i=P.units.length, K=policeUnitKit(i); if(!K) return null;
  const G=ROADG, fx=Math.cos(car.h), fz=Math.sin(car.h); let best=-1, bs=-1e9;
  const dirs=P.units.map(U=>Math.atan2(U.z-car.z,U.x-car.x)), r0= i? 250 : 150, r1= i? 450 : 300, rFog= i? 380 : 260;   // prvá bližšie (nech naháňačka hneď neskončí útekom)
  for(let n=0;n<G.X.length;n+=2){ const dx=G.X[n]-car.x, dz=G.Z[n]-car.z, d=Math.hypot(dx,dz); if(d<r0||d>r1||!G.adj[n].length) continue;
    const hidden=losBlocked(car.x,car.z,G.X[n],G.Z[n]); if(!hidden && d<rFog) continue;            // na dohľad len ďaleko v hmle
    let near=1e9; for(const U of P.units) near=Math.min(near, Math.hypot(G.X[n]-U.x,G.Z[n]-U.z));
    const a=Math.atan2(dz,dx); let gap=Math.PI; for(const q of dirs){ const da=Math.abs(Math.atan2(Math.sin(a-q),Math.cos(a-q))); gap=Math.min(gap,da); }
    const sc=Math.random()*1.2 + gap/Math.PI*1.5 + Math.min(near,150)/100 + (hidden? .5 : 0); if(sc>bs){ bs=sc; best=n; } }
  if(best<0){ for(let n=0;n<G.X.length;n++){ const dx=G.X[n]-car.x, dz=G.Z[n]-car.z, d=Math.hypot(dx,dz); if(d<110||d>200||!G.adj[n].length) continue;   // náhradne: 110–200 m za hráčom
    const sc=-(dx*fx+dz*fz)/d+Math.random()*.6; if(sc>bs){ bs=sc; best=n; } } }
  if(best<0) best=nearestNode(car.x-fx*150, car.z-fz*150);
  const U={ K, x:G.X[best], z:G.Z[best], y:0, h:0, v:8, steer:0, path:null, pi:0, replanT:Math.random()*.6, stuckT:0, revT:0 };
  U.h=Math.atan2(car.z-U.z, car.x-U.x); U.y=surfaceH(U.x,U.z,groundH(U.x,U.z)).h;
  U.path=planPolice(U); U.pi=0; if(U.path && U.path.length>2){ const q=U.path[2]; U.h=Math.atan2(q.z-U.z,q.x-U.x); }
  policeGlow(K); K.group.visible=true; K.group.position.set(U.x,U.y,U.z); K.group.rotation.set(0,Math.PI/2-U.h,0);
  P.units.push(U); return U;
}
function hidePoliceUnits(){ for(const U of POLICE.units) U.K.group.visible=false; POLICE.units=[]; }
function startPolice(){
  const K=policeKit(); if(!K || !WORLD) return;
  trackPrep(ARREST_MUSIC);                 // hudbu zatknutia dekóduj vopred, nech hrá hneď
  if(!ROADG) buildRoadGraph();
  const P=POLICE; hidePoliceUnits(); K.group.visible=false;
  Object.assign(P,{ on:true, parkT:0, addT:0, caughtT:0, lostT:0, start:hits });
  spawnPoliceUnit();
  sirenStart(); chaseMusic(true);
  showMsg('🚨 Zrazil si '+hits+' chodcov – polícia ťa naháňa! Ujdi jej!', 3200);
}
function stopPolice(){
  const P=POLICE; P.on=false; hidePoliceUnits(); sirenStop(); chaseMusic(false); removeHelicopter();
  document.getElementById('chase').classList.remove('on');
}
// dvojtónová siréna, hlasitosť a smer podľa polohy
function sirenStart(){
  if(!audio.ctx || POLICE.siren) return;
  const c=audio.ctx, o=c.createOscillator(), f=c.createBiquadFilter(), g=c.createGain(), pn=c.createStereoPanner? c.createStereoPanner() : null;
  o.type='sawtooth'; o.frequency.value=440; f.type='lowpass'; f.frequency.value=1500; g.gain.value=0;
  o.connect(f); f.connect(g); if(pn){ g.connect(pn); pn.connect(audio.master); } else g.connect(audio.master); o.start();
  POLICE.siren={ o, g, pn, t:0, hi:false };
}
function sirenStop(){ const S=POLICE.siren; if(!S) return; POLICE.siren=null; const t=audio.ctx.currentTime; S.g.gain.setTargetAtTime(0,t,.1); S.o.stop(t+.6); }
function updatePolice(dt, live){
  const P=POLICE, K0=policeKit(); if(!K0) return;
  if(!P.on){ if(P.parkT>0) updateParkedPolice(dt, K0); return; }
  const psp=Math.hypot(car.vx,car.vz);
  // každých 10 s ďalšie auto (najviac 5)
  if(live && P.units.length<P.MAX){ P.addT+=dt;
    if(P.addT>=P.EVERY){ P.addT=0; if(spawnPoliceUnit()) showMsg('🚨 Ďalšia policajná hliadka!', 2200); } }
  let near=null, dist=1e9;
  for(const U of P.units){
    const dx=car.x-U.x, dz=car.z-U.z, d=Math.hypot(dx,dz); if(d<dist){ dist=d; near=U; }
    if(live) driveUnit(U, dt, d, psp);
    // model: poloha, natočenie, kolesá, maják
    const K=U.K; U.y=surfaceH(U.x,U.z,U.y).h;
    K.group.position.set(U.x,U.y,U.z); K.group.rotation.set(0,Math.PI/2-U.h,0);
    const spin=U.v/(K.wr||.32)*dt; for(const w of K.wheels) w.rotation.x+=spin; for(const s of K.steer) s.rotation.y=-U.steer;
    policeBeacons(K);
  }
  if(!near) return;
  if(live){
    // autá sa navzájom odtláčajú (nezlepia sa do jedného)
    for(let a=0;a<P.units.length;a++) for(let b=a+1;b<P.units.length;b++){ const A=P.units[a], B=P.units[b], d=Math.hypot(B.x-A.x,B.z-A.z);
      if(d<3.6 && d>1e-3){ const nx=(B.x-A.x)/d, nz=(B.z-A.z)/d, push=(3.6-d)/2; A.x-=nx*push; A.z-=nz*push; B.x+=nx*push; B.z+=nz*push; A.v*=.9; B.v*=.9; } }
    // zatknutie / útek (podľa najbližšieho auta)
    if(dist<=10){ P.caughtT+=dt; if(P.caughtT>2.5){ arrestSequence(); return; } }          // do 10 m aj za jazdy
    else P.caughtT=Math.max(0,P.caughtT-dt*.5);
    if(dist>450) P.lostT+=dt; else P.lostT=0;
    if(P.lostT>6 || dist>1100){ P.next=hits+5; stopPolice(); showMsg('😎 Ušiel si polícii! Ďalšia naháňačka po '+P.next+' zrazených.', 3500); return; }
  }
  const el=document.getElementById('chase'), n=P.units.length; el.classList.add('on');
  el.textContent= P.caughtT>.3? '🚨 STOJ! Polícia ťa má – '+Math.max(0,2.5-P.caughtT).toFixed(1)+' s'
    : '🚨 POLÍCIA'+(n>1? ' ×'+n : '')+' – '+Math.round(dist)+' m'+(P.lostT>0? ' · strácaš ju '+Math.ceil(6-P.lostT)+' s':'')+(HELI.on? ' · 🚁 '+Math.round(HELI.dist)+' m' : '');
  // siréna (podľa najbližšieho auta)
  const S=P.siren; if(S){ const t=audio.ctx.currentTime, dx=car.x-near.x, dz=car.z-near.z; S.t-=dt;
    if(S.t<=0){ S.t=.55; S.hi=!S.hi; S.o.frequency.setTargetAtTime(S.hi?587:440,t,.01); }
    // tichšia zblízka a pri plyne ustúpi, aby bolo počuť vlastný motor
    const gas=keys['ArrowUp']||keys['KeyW']||TOUCH.up||NITRO.active;
    const vol= state==='drive'&&!audio.muted? .032*Math.min(1,22/(dist+8))*(gas? .6 : 1) : 0; S.g.gain.setTargetAtTime(vol,t,.1);
    if(S.pn){ const rx=Math.cos(car.h+Math.PI/2), rz=Math.sin(car.h+Math.PI/2); S.pn.pan.setTargetAtTime(Math.max(-1,Math.min(1,-(dx*rx+dz*rz)/(dist+1)*.8)),t,.1); } }
}
// vidí hráč hliadku? (pred autom do 220 m v uhle ±63°, alebo do 30 m kdekoľvek)
function unitVisible(U, dist){
  if(dist<30) return true; if(dist>220) return false;
  return ((U.x-car.x)*Math.cos(car.h)+(U.z-car.z)*Math.sin(car.h))/dist > .45;
}
// zaseknutá hliadka mimo výhľadu: posun na najbližší uzol cesty do 25 m od nej (nie k hráčovi), nová trasa
function unstickUnit(U){
  const G=ROADG; let best=-1, bd=25;
  for(let n=0;n<G.X.length;n++){ if(!G.adj[n].length) continue; const d=Math.hypot(G.X[n]-U.x,G.Z[n]-U.z); if(d<bd && d>1 && !inBuilding(G.X[n],G.Z[n])){ bd=d; best=n; } }
  if(best>=0){ U.x=G.X[best]; U.z=G.Z[best]; const m=G.adj[best][0], nb=typeof m==='object'? (m.n??m.to??m[0]) : m;
    if(nb!==undefined && G.X[nb]!==undefined) U.h=Math.atan2(G.Z[nb]-U.z,G.X[nb]-U.x); }
  U.v=0; U.path=null; U.replanT=0; U.stuckT=0; U.revT=0;
}
// (už sa nepoužíva) presun hliadky mimo výhľadu: po jej trase od hráča späť, kým nie je ~`far` m od neho; inak nové miesto
function warpUnit(U, far){
  const pts=U.path || planPolice(U);
  if(pts && pts.length>2){ let k=pts.length-1;
    while(k>0 && Math.hypot(pts[k].x-car.x,pts[k].z-car.z)<far) k--;
    const A=pts[k], B=pts[Math.min(k+1,pts.length-1)], d=Math.hypot(A.x-car.x,A.z-car.z);
    if(k>0 && d<far+80 && !unitVisible({x:A.x,z:A.z}, d) && !inBuilding(A.x,A.z)){
      U.x=A.x; U.z=A.z; if(B!==A) U.h=Math.atan2(B.z-A.z,B.x-A.x); U.v=Math.max(U.v,20); U.path=null; U.replanT=0; U.stuckT=0; U.revT=0; return; } }
  // náhradne: uzol cesty 120–190 m za hráčom
  const G=ROADG, fx=Math.cos(car.h), fz=Math.sin(car.h); let best=-1, bs=-1e9;
  for(let n=0;n<G.X.length;n+=2){ const dx=G.X[n]-car.x, dz=G.Z[n]-car.z, d=Math.hypot(dx,dz); if(d<120||d>190||!G.adj[n].length) continue;
    const sc=-(dx*fx+dz*fz)/d+Math.random()*.4; if(sc>bs){ bs=sc; best=n; } }
  if(best<0) return;
  U.x=G.X[best]; U.z=G.Z[best]; U.h=Math.atan2(car.z-U.z,car.x-U.x); U.v=15; U.path=null; U.replanT=0; U.stuckT=0; U.revT=0;
}
// jazda jednej hliadky: zblízka priamo na hráča (s predstihom), inak po ceste (pure pursuit), pred zákrutou spomalí
function driveUnit(P, dt, dist, psp){
  const seen=unitVisible(P, dist);
  if(!seen){
    if(P.stuckT>1.2) unstickUnit(P);   // zaseknutá: len na najbližšiu cestu pri sebe (žiadny skok k hráčovi; keď im ujdeš, ostanú pozadu)
  }
  let tx=car.x+car.vx*.35, tz=car.z+car.vz*.35, turn=0;
  const sight=dist<40 && !losBlocked(P.x,P.z,car.x,car.z);
  if(!sight){
    P.replanT-=dt;
    if(P.replanT<=0 || !P.path){ P.replanT=1.2; P.path=planPolice(P); P.pi=0; }
    if(P.path){ const f=followPath(P, P.path, 4+Math.abs(P.v)*.35, 12+Math.abs(P.v)*1.1); tx=f.x; tz=f.z; turn=f.turn; }
  } else P.path=null;
  let a=Math.atan2(tz-P.z,tx-P.x)-P.h; a=Math.atan2(Math.sin(a),Math.cos(a));
  const rev=P.revT>0; if(rev){ P.revT-=dt; a=-a; }
  const smax=.62; P.steer+=(Math.max(-smax,Math.min(smax,a*1.6))-P.steer)*Math.min(1,dt*7);
  // rýchlosť: na dohľad ~160 km/h (ďaleko až 180), mimo výhľadu až ~200 km/h
  const vmax= seen? 44+Math.max(0,Math.min(6,(dist-90)/12)) : 56;
  let vt= rev? -6 : Math.min(vmax, 7+(vmax-6)*Math.max(0,1-Math.abs(a)/1.1), 8+(vmax-2)*Math.max(0,1-turn/1.4));   // pred zákrutou spomalí
  if(!rev && sight) vt=Math.min(vt, psp+8+dist*.5);
  if(!rev && sight && dist<10) vt=Math.min(vt, psp+Math.max(0,(dist-5)*1.8));     // pri aute drží rýchlosť (nevrazí doňho)
  P.v+=Math.max(-14*dt, Math.min((seen?8:12)*dt, vt-P.v));
  const ox=P.x, oz=P.z;
  P.h+=P.v*Math.tan(P.steer)/2.54*dt;
  P.x+=Math.cos(P.h)*P.v*dt; P.z+=Math.sin(P.h)*P.v*dt;
  // budovy (len keď to hráč vidí): späť a spomaliť; zaseknutá polícia chvíľu cúva
  if(seen && (inBuilding(P.x+Math.cos(P.h)*2,P.z+Math.sin(P.h)*2) || inBuilding(P.x,P.z))){ P.x=ox; P.z=oz; P.v*=-.2; P.stuckT+=dt*3; }
  if(Math.abs(P.v)<1.5 && !rev) P.stuckT+=dt; else P.stuckT=Math.max(0,P.stuckT-dt);
  if(P.stuckT>1.5 && seen){ P.stuckT=0; P.revT=1.0; P.replanT=0; }
  // zrážka s hráčom (dva kruhy)
  const d2=Math.hypot(car.x-P.x,car.z-P.z), R=3.3;
  if(d2<R && d2>1e-3){
    const nx=(car.x-P.x)/d2, nz=(car.z-P.z)/d2, push=(R-d2)/2;
    car.x+=nx*push; car.z+=nz*push; P.x-=nx*push; P.z-=nz*push;
    const rv=(car.vx-Math.cos(P.h)*P.v)*nx+(car.vz-Math.sin(P.h)*P.v)*nz;
    if(rv<0){ car.vx-=rv*.8*nx; car.vz-=rv*.8*nz; P.v*=.6; if(-rv>3) thud(Math.min(1,-rv/15)); }
  }
}

/* ---------------- 8. HUD / minimapa ---------------- */
const elKm=document.getElementById('kmh'), elStreet=document.getElementById('hudStreet'),
      elOdo=document.getElementById('odo'), elDrvT=document.getElementById('drvT'), elAlt=document.getElementById('alt'),
      elMsg=document.getElementById('topmsg'), elBig=document.getElementById('street');
let msgTimer=null, bigTimer=null;
function showMsg(t,ms){ elMsg.textContent=t; elMsg.classList.add('show');
  clearTimeout(msgTimer); msgTimer=setTimeout(()=>elMsg.classList.remove('show'), ms||2000); }
function showPlace(t){ elBig.textContent=t; elBig.classList.add('show');
  clearTimeout(bigTimer); bigTimer=setTimeout(()=>elBig.classList.remove('show'), 2600); }

// názov ulice / miesta pod autom (s oneskorením, aby neblikal na križovatkách)
let placeShown=null, placeCand=null, placeT=0;
function placeName(){
  const w=WORLD;
  if(w.castle && Math.hypot(car.x-w.castle.cx, car.z-w.castle.cz)<55) return '🏰 '+(w.castle.name||'Levický hrad');
  if(w.fountain && Math.hypot(car.x-w.fountain.x, car.z-w.fountain.z)<40) return '⛲ Námestie hrdinov';
  const nr=curRoad;
  if(nr && nr.d<nr.seg.hw+3) return nr.seg.name || 'bezmenná ulica';
  return placeShown;
}
function updatePlace(dt){
  const n=placeName();
  if(n!==placeCand){ placeCand=n; placeT=0; }
  placeT+=dt;
  if(placeCand && placeCand!==placeShown && placeT>.7){
    placeShown=placeCand; elStreet.textContent=placeShown.replace(/^(🏰|⛲) /u,'');
    if(placeShown!=='bezmenná ulica') showPlace(placeShown);
  }
}

// minimapa: otáča sa podľa auta (smer jazdy = hore)
const miniCv=document.getElementById('mini'), mctx=miniCv.getContext('2d');
const MINI_S=.36;   // px na meter (~600 m na šírku)
let miniBase=null;
function buildMiniMap(){
  const w=WORLD, s=MINI_S;
  miniBase=document.createElement('canvas');
  miniBase.width=Math.ceil((w.maxX-w.minX)*s); miniBase.height=Math.ceil((w.maxZ-w.minZ)*s);
  const g=miniBase.getContext('2d');
  g.fillStyle='#e9e5d8'; g.fillRect(0,0,miniBase.width,miniBase.height);
  if(DEM.ok){ g.save(); g.globalCompositeOperation='multiply'; g.drawImage(demShade(2.4),0,0,miniBase.width,miniBase.height); g.restore(); }
  const X=x=>(x-w.minX)*s, Z=z=>(z-w.minZ)*s;
  const path=(pts,close)=>{ g.beginPath(); pts.forEach((p,i)=> i?g.lineTo(X(p.x),Z(p.z)):g.moveTo(X(p.x),Z(p.z))); if(close) g.closePath(); };
  g.lineCap='round'; g.lineJoin='round';
  // zeleň, lesíky, parkoviská
  for(const p of w.parks){ g.fillStyle=p.kind==='farmland'?'#e3dcae':'#cfe2b6'; path(p.pts,true); g.fill(); }
  g.fillStyle='#a8c98e'; for(const wd of w.woods){ path(wd.pts,true); g.fill(); }
  g.fillStyle='#bfdea7'; for(const sp of w.sports){ path(sp.pts,true); g.fill(); }
  g.fillStyle='#d8d5ce'; for(const pv of w.paved){ path(pv.pts,true); g.fill(); }
  // budovy
  g.fillStyle='#cfc8b8';
  for(const b of w.buildings){ if(b.noRender) continue; path(b.pts,true); g.fill(); }
  // voda
  for(const wtr of w.waters){ g.strokeStyle='#aad3e8'; g.lineWidth=Math.max(1.5,(WATER_HW[wtr.kind]||4)*2*s); path(wtr.pts); g.stroke(); }
  // železnica
  g.strokeStyle='#8d8780'; g.lineWidth=1.2; g.setLineDash([3,2]);
  for(const r of w.rails){ path(r.pts); g.stroke(); }
  g.setLineDash([]);
  // cesty
  const order=w.roads.slice().sort((a,b)=>RANK[b.hw]-RANK[a.hw]);
  for(const r of order){
    g.strokeStyle=RANK[r.hw]<=4?'#e8c25f':'#ffffff'; g.lineWidth=Math.max(1.4,(HW_CLASS[r.hw]||3)*2*s);
    path(r.pts); g.stroke();
  }
  // hrad, fontána
  const dot=(x,z,c)=>{ g.fillStyle=c; g.strokeStyle='#333'; g.lineWidth=1; g.beginPath(); g.arc(X(x),Z(z),4,0,Math.PI*2); g.fill(); g.stroke(); };
  if(w.castle) dot(w.castle.cx, w.castle.cz, '#b0563a');
  if(w.fountain) dot(w.fountain.x, w.fountain.z, '#5ea3d8');
}
function renderMini(){
  const W=216, H=170, cx=108, cy=108, s=MINI_S, w=WORLD;
  mctx.fillStyle='#8fae6e'; mctx.fillRect(0,0,W,H);
  const rot=-Math.PI/2-car.h;
  mctx.save(); mctx.translate(cx,cy); mctx.rotate(rot);
  if(miniBase) mctx.drawImage(miniBase, -(car.x-w.minX)*s, -(car.z-w.minZ)*s);
  // chodci
  mctx.fillStyle='#2f6fb5';
  for(const p of PEDS){ if(!p.active) continue;
    const x=(p.x-car.x)*s, z=(p.z-car.z)*s; if(x*x+z*z>150*150) continue;
    mctx.fillRect(x-1.2,z-1.2,2.4,2.4); }
  // autobusy
  mctx.fillStyle='#13a6c6'; mctx.strokeStyle='#0b4f60'; mctx.lineWidth=1;
  for(const B of BUSES){ if(!B.active || B.cx===undefined) continue; const x=(B.cx-car.x)*s, z=(B.cz-car.z)*s; if(x*x+z*z>150*150) continue;
    mctx.save(); mctx.translate(x,z); mctx.rotate(B.h); mctx.fillRect(-BUS_L/2*s-.5,-BUS_W/2*s-.5,BUS_L*s+1,BUS_W*s+1); mctx.strokeRect(-BUS_L/2*s-.5,-BUS_W/2*s-.5,BUS_L*s+1,BUS_W*s+1); mctx.restore(); }
  // vlaky (aj odstavené)
  mctx.fillStyle='#c8102e'; mctx.strokeStyle='#5a0714'; mctx.lineWidth=1;
  for(const T of TRAINS.moving.concat(TRAINS.parked)) for(const c of T.cars){ if(!c.mesh.visible || c.cx===undefined) continue;
    const x=(c.cx-car.x)*s, z=(c.cz-car.z)*s; if(x*x+z*z>150*150) continue;
    mctx.save(); mctx.translate(x,z); mctx.rotate(c.h); mctx.fillRect(-c.L/2*s,-1.5*s-.5,c.L*s,3*s+1); mctx.strokeRect(-c.L/2*s,-1.5*s-.5,c.L*s,3*s+1); mctx.restore(); }
  if(POLICE.on) for(const U of POLICE.units){ let x=(U.x-car.x)*s, z=(U.z-car.z)*s; const d=Math.hypot(x,z), R=92; if(d>R){ x*=R/d; z*=R/d; }
    mctx.fillStyle=(performance.now()%500)<250? '#ff2a2a' : '#2a5bff'; mctx.strokeStyle='#fff'; mctx.lineWidth=1.5;
    mctx.beginPath(); mctx.arc(x,z,5,0,Math.PI*2); mctx.fill(); mctx.stroke(); }
  mctx.restore();
  // auto
  mctx.save(); mctx.translate(cx,cy);
  mctx.fillStyle='#ff4d4d'; mctx.beginPath();
  mctx.moveTo(0,-7); mctx.lineTo(5,5); mctx.lineTo(-5,5); mctx.closePath(); mctx.fill();
  mctx.strokeStyle='#fff'; mctx.lineWidth=1.5; mctx.stroke();
  mctx.restore();
  // sever
  const ax=Math.sin(rot), az=-Math.cos(rot);           // smer (0,-1) po otočení
  const k=Math.min((ax>0?(W-12-cx):(cx-12))/(Math.abs(ax)||1e-6), (az>0?(H-12-cy):(cy-12))/(Math.abs(az)||1e-6));
  const sx=cx+ax*k, sy=cy+az*k;
  mctx.fillStyle='rgba(20,26,36,.85)'; mctx.beginPath(); mctx.arc(sx,sy,8,0,Math.PI*2); mctx.fill();
  mctx.fillStyle='#fff'; mctx.font='700 11px Segoe UI, sans-serif'; mctx.textAlign='center'; mctx.textBaseline='middle';
  mctx.fillText('S',sx,sy+.5);
}

/* ---------------- 9. zvuk: motor, klaksón, náraz + soundtrack ---------------- */
/* --- zvuk motora --- */
// syntéza motora zo zážihov: poloha kľuky → pri každom zážihu impulz do rezonátorov výfuku (+ šum, klepanie, turbo)
class EngineGen{
  constructor(sr){ this.sr=sr; this.ph=0; this.rpm=800; this.load=0; this.tr=800; this.tl=0; this.seed=987654321;
    this.nz=0; this.nzLp=0; this.dcx=0; this.dcy=0; this.lp=0; this.boost=0; this.tph=0; this.p=null; this.res=[]; }
  rnd(){ this.seed=(this.seed*1664525+1013904223)>>>0; return this.seed/4294967296; }
  set(rpm,load){ const p=this.p; this.tr= p && p.rpmScale? (p.sIdle||p.idle)+(rpm-p.idle)*p.rpmScale : rpm; this.tl=load; }
  // tabuľky pracovného cyklu (720° kľuky = 2 otáčky, L vzoriek) podľa otáčok, vyrezané z nahrávky BMW M5 E60 v uhle kľuky
  // a spriemerované (LEVICE_ENGINE_M5, tools/engine/tables.py); prehráva ich virtuálna kľuka – susedné tabuľky sú
  // zarovnané v uhle, takže prelínanie podľa otáčok je plynulé; navyše kolísanie zážihov, hukot sania, prskanie po pustení plynu
  setTables(d){ this.W={ L:d.L, rpm:d.rpm, tab:d.tab, N:d.rpm.length }; this.th=0; this.jg=1; this.jt=1; this.fi=0;
    this.y1=0; this.y2=0; this.h1=0; this.h2=0; this.n1=0; this.n2=0; this.pop=0; this.popT=0; this.popLp=0; this.hiLoad=0; }
  renderW(out,n){
    const p=this.p, W=this.W, L=W.L, T=W.tab, R=W.rpm, N=W.N, sr=this.sr;
    const r0=this.rpm; let j=0; while(j<N-2 && R[j+1]<r0) j++;
    const w=Math.max(0,Math.min(1,(r0-R[j])/(R[j+1]-R[j]))), o0=j*L, o1=(j+1)*L;
    const ld=this.load, kf=1-Math.exp(-2*Math.PI*(750+5000*ld*ld)/sr), wet=Math.pow(ld,.7);
    const kHp=1-Math.exp(-2*Math.PI*500/sr), kLpN=1-Math.exp(-2*Math.PI*2600/sr), kPop=1-Math.exp(-2*Math.PI*1600/sr);
    const soft=Math.max(0,Math.min(1,(r0-5500)/2800)), kh=1-Math.exp(-2*Math.PI*(7000-5100*soft)/sr);   // nad 5500 ot.: tlmí ostré pásmo, hlasitosť už nerastie
    const roar=p.roar*ld*Math.min(1,r0/7000)*(1-.5*soft), gOut=p.wOut*(.5+.5*wet)*(.8+.2*Math.min(1,r0/7000))*(1-.22*soft);
    this.hiLoad= ld>.6 && r0>3500? 1.2 : Math.max(0,this.hiLoad-n/sr);
    for(let i=0;i<n;i++){
      this.rpm+=(this.tr-this.rpm)*this.kS; this.load+=(this.tl-this.load)*this.kL;
      this.th+=this.rpm/60/sr; if(this.th>=2) this.th-=2;
      const fi=(this.th*5)|0;                                          // zážih (10 na cyklus)
      if(fi!==this.fi){ this.fi=fi; this.jt=1+.16*(this.rnd()-.5);
        if(this.hiLoad>0 && this.load<.2 && this.rpm>3000 && this.rnd()<p.pops) this.pop=.6+.4*this.rnd(); }
      this.jg+=(this.jt-this.jg)*.02;
      const ps=this.th*L/2, k=ps|0, f=ps-k, k1=k+1<L? k+1 : 0;
      const a=T[o0+k]+(T[o0+k1]-T[o0+k])*f, b=T[o1+k]+(T[o1+k1]-T[o1+k])*f;
      let s=(a+(b-a)*w)*this.jg;
      this.h1+=(s-this.h1)*kh; this.h2+=(this.h1-this.h2)*kh; s=this.h2;
      this.y1+=(s-this.y1)*kf; this.y2+=(this.y1-this.y2)*kf; s=s*wet+this.y2*(1-wet);   // bez plynu tlmenejšie
      // hukot sania: pásmový šum pulzujúci so zážihmi
      const nz=this.rnd()*2-1; this.n1+=(nz-this.n1)*kHp; this.n2+=((nz-this.n1)-this.n2)*kLpN;
      s+=this.n2*roar*(.5+.5*Math.max(0,Math.cos(6.283185*this.th*5)));
      // prskanie výfuku po pustení plynu z vysokých otáčok
      if(this.pop>.002){ this.popLp+=((this.rnd()*2-1)*this.pop-this.popLp)*kPop; s+=this.popLp*p.popVol; this.pop*=.9965; }
      out[i]=s*gOut;
    }
  }
  setProfile(p){
    this.p=p; const sr=this.sr;
    this.res=p.res.map(r=>{ const R=Math.exp(-Math.PI*r.bw/sr), w=2*Math.PI*r.f/sr;
      return { bank:r.bank||0, g:r.g, knock:!!r.knock, load:r.load||0, a1:2*R*Math.cos(w), a2:R*R, x1:0, x2:0, y1:0, y2:0 }; });
    this.kS=1-Math.exp(-1/(sr*.035)); this.kL=1-Math.exp(-1/(sr*.08));
    this.nzD=Math.exp(-1/(sr*p.noiseT)); this.nzA=1-Math.exp(-2*Math.PI*p.noiseLp/sr);
    this.kB=1-Math.exp(-1/(sr*.6)); this.kLp=p.lp? 1-Math.exp(-2*Math.PI*p.lp/sr) : 1;
  }
  render(out,n){
    const p=this.p; if(!p){ out.fill(0); return; }
    if(p.sample && this.W) return this.renderW(out,n);
    const N=p.cyl, sr=this.sr, res=this.res, R=res.length;
    for(let i=0;i<n;i++){
      this.rpm+=(this.tr-this.rpm)*this.kS; this.load+=(this.tl-this.load)*this.kL;
      const load=this.load, rpm=this.rpm, prev=this.ph*N;
      this.ph+=rpm/120/sr; if(this.ph>=1) this.ph-=1;
      let e0=0, e1=0, kn=0;
      const cur=this.ph*N;
      if(p.tick && Math.floor(cur*2)!==Math.floor(prev*2) && (Math.floor(cur*2)&1)) kn+=p.tick*(.55+.45*this.rnd());   // tikanie vstrekovačov
      if(Math.floor(cur)!==Math.floor(prev) || cur<prev){
        const k=Math.floor(cur)%N, bank=p.banks===2? k%2 : 0;
        const a=(p.base+(1-p.base)*load)*(1+p.jit*(this.rnd()*2-1))*(bank? p.bankB : 1);
        if(bank) e1=a; else e0=a;
        // klepanie (diesel): najvýraznejšie pri nízkych otáčkach a malej záťaži
        kn=a*(p.knock? (1-(p.knockLoad??.45)*load)*(1-(p.knockRpm??.6)*Math.max(0,Math.min(1,(rpm-(p.sIdle||p.idle))/((p.max-p.idle)*(p.rpmScale||1))))) : 0);
        this.nz=Math.max(this.nz, a*p.noise);
      }
      let s=0;
      for(let j=0;j<R;j++){ const r=res[j];
        const x=(r.knock? kn : r.bank? e1 : e0)*r.g*(1+r.load*load);
        const y=r.a1*r.y1-r.a2*r.y2+(x-r.x2);
        r.x2=r.x1; r.x1=x; r.y2=r.y1; r.y1=y; s+=y; }
      // šum výfukového prúdu
      this.nz*=this.nzD; this.nzLp+=((this.rnd()*2-1)*this.nz-this.nzLp)*this.nzA; s+=this.nzLp;
      // turbo (diesel): pískanie rastie s plnením
      if(p.turbo){ this.boost+=(load*Math.min(1,rpm/p.max)-this.boost)*this.kB;
        this.tph+=(2200+5200*this.boost)/sr; if(this.tph>1) this.tph-=1; s+=Math.sin(this.tph*6.2832)*p.turbo*this.boost*this.boost; }
      const d=p.drive*(1+p.driveLoad*load);
      this.lp+=(Math.tanh(s*d)*p.out-this.lp)*this.kLp; const v=this.lp; this.dcy=v-this.dcx+.995*this.dcy; this.dcx=v; out[i]=this.dcy;   // bez jednosmernej zložky
    }
  }
}
const ENGINE_PROFILES={
  // 4-valcový diesel ako traktor: zvuk v nižších otáčkach (počuť jednotlivé buchnutia), hlboké dunenie výfuku,
  // hlasné kovové klepanie aj pod plynom, tikanie vstrekovačov, nerovnomerný chod, chrapot
  diesel:{ cyl:4, banks:1, idle:800, max:4600, sIdle:650, rpmScale:.42, base:.55, jit:.32, bankB:1, knock:true, knockLoad:.05, knockRpm:.25, tick:.36,
    noise:.65, noiseT:.01, noiseLp:1100, turbo:.006, drive:1.6, driveLoad:.5, out:.41, vol:.13,
    res:[ { f:33, bw:13, g:1.4, load:.5 }, { f:66, bw:28, g:.9, load:.3 }, { f:150, bw:90, g:.4, load:.6 }, { f:210, bw:130, g:.3, load:.8 }, { f:520, bw:300, g:.13, load:1 },
          { f:1400, bw:220, g:1.7, knock:true }, { f:2450, bw:300, g:3.8, knock:true }, { f:3900, bw:460, g:2.6, knock:true }, { f:5600, bw:800, g:1.2, knock:true } ] },
  // V10 (dva rady po 5 valcov, zážihy striedavo): vytie, s plynom ostrejšie
  v10:{ cyl:10, banks:2, idle:900, max:8250, base:.35, jit:.035, bankB:.8, knock:false, noise:.1, noiseT:.0012, noiseLp:2500,
    turbo:0, drive:1.3, driveLoad:.7, out:.46, vol:.15, lp:1700, sample:'m5', wOut:1.1, roar:.12, pops:.05, popVol:.9,   // tabuľky cyklu z nahrávky (LEVICE_ENGINE_M5)
    res:[ { f:115, bw:90, g:.75, bank:0 }, { f:125, bw:95, g:.75, bank:1 },
          { f:330, bw:200, g:.35, bank:0, load:.6 }, { f:360, bw:210, g:.35, bank:1, load:.6 },
          { f:900, bw:500, g:.08, bank:0, load:1.2 }, { f:1000, bw:550, g:.08, bank:1, load:1.2 } ] },
};
async function initEngineSound(){
  const c=audio.ctx;
  try{
    const src=EngineGen.toString()+`
class EngineProc extends AudioWorkletProcessor{
  constructor(){ super(); this.g=new EngineGen(sampleRate);
    this.port.onmessage=e=>{ const d=e.data; if(d.tables) this.g.setTables(d.tables); if(d.profile) this.g.setProfile(d.profile); if(d.rpm!=null) this.g.set(d.rpm,d.load); }; }
  process(inp,out){ const ch=out[0][0]; if(ch) this.g.render(ch,ch.length); return true; }
}
registerProcessor('engine-gen',EngineProc);`;
    try{ await c.audioWorklet.addModule(URL.createObjectURL(new Blob([src],{ type:'application/javascript' }))); }
    catch(e){ await c.audioWorklet.addModule('data:application/javascript,'+encodeURIComponent(src)); }   // file:// nepovolí blob:
    const n=new AudioWorkletNode(c,'engine-gen',{ numberOfInputs:0, outputChannelCount:[1] }); n.connect(audio.engGain);
    audio.eng={ send:m=>n.port.postMessage(m), profile:null };
    const tb=engineTables(); if(tb) n.port.postMessage({ tables:tb },[tb.tab.buffer]);
  }catch(e){
    const g=new EngineGen(c.sampleRate), sp=c.createScriptProcessor(1024,1,1);
    sp.onaudioprocess=ev=>{ const o=ev.outputBuffer.getChannelData(0); g.render(o,o.length); };
    sp.connect(audio.engGain);
    audio.eng={ send:m=>{ if(m.profile) g.setProfile(m.profile); if(m.rpm!=null) g.set(m.rpm,m.load); }, profile:null };
    const tb=engineTables(); if(tb) g.setTables(tb);
  }
}
// tabuľky pracovného cyklu BMW M5 E60 (Int16, base64) → Float32
function engineTables(){
  const d=window.LEVICE_ENGINE_M5; if(!d || !d.b64) return null;
  const bin=atob(d.b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
  const a=new Int16Array(u.buffer), tab=new Float32Array(a.length); for(let i=0;i<a.length;i++) tab[i]=a[i]/32768;
  return { L:d.L, rpm:d.rpm, tab };
}
const audio={ ctx:null, master:null, musicBus:null, eng:null, engGain:null, muted:false, musicOff:false };
function initAudio(){
  if(audio.ctx) return;
  try{
    const C=window.AudioContext||window.webkitAudioContext;
    audio.ctx=new C();
    audio.master=audio.ctx.createGain(); audio.master.gain.value=.9;
    const comp=audio.ctx.createDynamicsCompressor();
    audio.master.connect(comp); comp.connect(audio.ctx.destination);
    audio.musicBus=audio.ctx.createGain(); audio.musicBus.gain.value=.07;   // generovaný beat (náhrada hlavného soundtracku), rovnako tichý
    audio.musicBus.connect(audio.master);
    // motor (syntéza zo zážihov, AudioWorklet; záložne ScriptProcessor)
    audio.engGain=audio.ctx.createGain(); audio.engGain.gain.value=0; audio.engGain.connect(audio.master);
    initEngineSound();
  }catch(e){}
}
function beep(f,dur,vol){
  if(!audio.ctx||audio.muted) return;
  const o=audio.ctx.createOscillator(), g=audio.ctx.createGain();
  o.type='square'; o.frequency.value=f;
  g.gain.setValueAtTime(vol||.12,audio.ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(.001,audio.ctx.currentTime+dur);
  o.connect(g); g.connect(audio.master); o.start(); o.stop(audio.ctx.currentTime+dur);
}
// tupý úder (zrazený chodec)
function thud(k){
  if(!audio.ctx||audio.muted) return;
  const c=audio.ctx, t=c.currentTime;
  const n=c.createBufferSource(), b=c.createBuffer(1,c.sampleRate*.18,c.sampleRate), d=b.getChannelData(0);
  for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);
  n.buffer=b;
  const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=380+400*k;
  const g=c.createGain(); g.gain.value=.35+.3*k;
  n.connect(f); f.connect(g); g.connect(audio.master); n.start(t);
  const o=c.createOscillator(), og=c.createGain();
  o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(45,t+.15);
  og.gain.setValueAtTime(.3+.25*k,t); og.gain.exponentialRampToValueAtTime(.001,t+.2);
  o.connect(og); og.connect(audio.master); o.start(t); o.stop(t+.22);
}
// klaksón (dva tóny, ako bežné auto)
const horn={ nodes:null };
function hornOn(){
  if(!audio.ctx||horn.nodes) return;
  const c=audio.ctx, t=c.currentTime, g=c.createGain(), f=c.createBiquadFilter();
  f.type='lowpass'; f.frequency.value=2200;
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(audio.muted?0:.075,t+.02);
  const os=[392,494].map(fr=>{ const o=c.createOscillator(); o.type='square'; o.frequency.value=fr; o.connect(f); o.start(t); return o; });
  f.connect(g); g.connect(audio.master);
  horn.nodes={ os, g };
}
function hornOff(){
  if(!horn.nodes) return;
  const t=audio.ctx.currentTime, n=horn.nodes; horn.nodes=null;
  n.g.gain.setTargetAtTime(0,t,.02); for(const o of n.os) o.stop(t+.12);
}
// 5-stupňová prevodovka: rýchlosť (m/s) pri 6 200 ot./min na 1.–5. stupni
const GEAR_V=[12.5,22.5,33,43.5,57];
function gearAt(v){ let g=0; while(g<4 && v>GEAR_V[g]*.93) g++; return g; }   // preradí tesne pod obmedzovačom
function engineRpm(v){
  const g=gearAt(v);
  return Math.min(6400, 850+Math.max(0,v/GEAR_V[g])*5350);
}
// prevodovka (raz za snímku): Peugeot pôvodná 5-stupňová (gearAt), autá s CP.gears automatika radiaca podľa plynu –
// pri ťahaní naplno vysoko pod obmedzovačom, pri pokojnej jazde skoro; TRANS.cruise = držíš plyn, ale auto už nezrýchľuje
const TRANS={ gear:0, shiftT:0, sp:0, acc:0, rpm:900, cruise:0 };
function updateTransmission(dt){
  const CP=CAR.phys||CAR_MODELS.p307, P=ENGINE_PROFILES[CP.engine]||ENGINE_PROFILES.diesel, sp=Math.hypot(car.vx,car.vz);
  const a=(sp-TRANS.sp)/Math.max(dt,1e-3); TRANS.sp=sp; TRANS.acc+=(a-TRANS.acc)*Math.min(1,dt*3);
  const up=keys['ArrowUp']||keys['KeyW']||TOUCH.up;
  if(!CP.gears){
    const v=sp*52/CP.maxSpeed; TRANS.gear=gearAt(v); TRANS.rpm=P.idle+(engineRpm(v)-850)*(CP.rpmMax-P.idle)/(6400-850);
  }else{
    const G=CP.gears, R=CP.rpmMax, idle=P.idle, rpmIn=g=> g===0? idle+Math.min(1,sp/G[0])*(R-idle) : sp/G[g]*R;   // 1. so spojkou od voľnobehu
    let g=Math.min(TRANS.gear,G.length-1); TRANS.shiftT=Math.max(0,TRANS.shiftT-dt);
    const hard=(up||NITRO.active) && TRANS.acc>.25, upAt= hard? R*.95 : up? R*.55 : R*.4, downAt= hard? R*.6 : R*.2;   // plyn a zrýchľuje = vysoko (aj kickdown)
    if(TRANS.shiftT<=0){
      if(g<G.length-1 && rpmIn(g)>upAt){ g++; TRANS.shiftT=.35; }
      else if(g>0 && rpmIn(g)<downAt && rpmIn(g-1)<R*.92){ g--; TRANS.shiftT=.35; }
    }
    TRANS.gear=g; TRANS.rpm=Math.max(idle,Math.min(R,rpmIn(g)));
  }
  TRANS.cruise= up && !NITRO.active && TRANS.acc<.25 && sp>8? Math.min(1,TRANS.cruise+dt*1.5) : Math.max(0,TRANS.cruise-dt*3);
}
function updateEngine(){
  if(!audio.ctx) return;
  const CP=CAR.phys||CAR_MODELS.p307, P=ENGINE_PROFILES[CP.engine]||ENGINE_PROFILES.diesel;
  const rpm=TRANS.rpm;
  const up=keys['ArrowUp']||keys['KeyW']||TOUCH.up, down=keys['ArrowDown']||keys['KeyS']||TOUCH.down;
  const fwd=car.vx*Math.cos(car.h)+car.vz*Math.sin(car.h);
  // záťaž: plyn / nitro naplno, cúvanie stredne, brzdenie a dobeh = motor brzdí
  const load= state!=='drive'? 0 : NITRO.active? 1 : up? .85-.45*TRANS.cruise : down&&fwd<.5? .55 : 0;   // ustálená rýchlosť = polovičný plyn
  if(audio.eng){
    if(audio.eng.profile!==P){ audio.eng.profile=P; audio.eng.send({ profile:P }); }
    audio.eng.send({ rpm, load });
  }
  const g= state==='drive'&&!audio.muted? P.vol*(.7+.3*load) : 0;
  audio.engGain.gain.setTargetAtTime(g,audio.ctx.currentTime,.08);
  // syčanie nitra (šum cez pásmový filter)
  if(!audio.nitro){
    const c=audio.ctx, b=c.createBuffer(1,c.sampleRate,c.sampleRate), d=b.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
    const src=c.createBufferSource(); src.buffer=b; src.loop=true;
    const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=1400; bp.Q.value=.7;
    const gn=c.createGain(); gn.gain.value=0; src.connect(bp); bp.connect(gn); gn.connect(audio.master); src.start();
    audio.nitro={ gn, bp };
  }
  const on=NITRO.active && state==='drive' && !audio.muted;
  audio.nitro.gn.gain.setTargetAtTime(on?.11:0, audio.ctx.currentTime, on?.03:.12);
  audio.nitro.bp.frequency.setTargetAtTime(1100+rpm*.25, audio.ctx.currentTime, .05);
}

// výstrely z výfuku pri podraďovaní: krátke dunivé „puky“ (šum cez dolnú priepusť)
function backfirePops(n){
  if(!audio.ctx||audio.muted) return;
  const c=audio.ctx;
  if(!audio.popBuf){
    const b=c.createBuffer(1,c.sampleRate*.12|0,c.sampleRate), d=b.getChannelData(0);
    for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.exp(-i/(c.sampleRate*.025));
    audio.popBuf=b;
  }
  let t=c.currentTime+.02;
  for(let i=0;i<n;i++){
    const src=c.createBufferSource(); src.buffer=audio.popBuf; src.playbackRate.value=.75+Math.random()*.5;
    const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=700+Math.random()*900; lp.Q.value=2;
    const g=c.createGain(); g.gain.value=.35+Math.random()*.25;
    src.connect(lp); lp.connect(g); g.connect(audio.master); src.start(t);
    t+=.05+Math.random()*.11;
  }
}

/* --- generovaný soundtrack: „Underground Drive" (originál, v štýle NFS U2) --- */
const Music=(()=>{
  let step=0, nextT=0, timer=null, playing=false, custom=false;
  const BPM=128, SPB=60/BPM/4;              // dĺžka 16-tiny
  const CHORDS=[ [57,60,64],[57,60,64],[53,57,60],[53,57,60],
                 [48,52,55],[48,52,55],[55,59,62],[52,55,59] ]; // Am Am F F C C G Em
  const BASS=[0,12,0,12, 7,12,0,12, 0,12,0,12, 7,12,14,12];     // vzor oktav za kordom
  function mtof(m){ return 440*Math.pow(2,(m-69)/12); }
  function env(g,t,a,d,peak){ g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(peak,t+a);
    g.gain.exponentialRampToValueAtTime(.0008,t+a+d); }
  function noiseBuf(){ const b=audio.ctx.createBuffer(1,audio.ctx.sampleRate*.3,audio.ctx.sampleRate);
    const d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; return b; }
  let nbuf=null;
  function kick(t){
    const o=audio.ctx.createOscillator(), g=audio.ctx.createGain();
    o.frequency.setValueAtTime(150,t); o.frequency.exponentialRampToValueAtTime(42,t+.12);
    env(g,t,.002,.16,.9); o.connect(g); g.connect(audio.musicBus); o.start(t); o.stop(t+.2);
    // sidechain
    audio.musicBus.gain.cancelScheduledValues(t);
  }
  function snare(t){
    const s=audio.ctx.createBufferSource(); s.buffer=nbuf;
    const f=audio.ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=1800; f.Q.value=.8;
    const g=audio.ctx.createGain(); env(g,t,.002,.14,.5);
    s.connect(f); f.connect(g); g.connect(audio.musicBus); s.start(t); s.stop(t+.2);
  }
  function hat(t,open,vol){
    const s=audio.ctx.createBufferSource(); s.buffer=nbuf;
    const f=audio.ctx.createBiquadFilter(); f.type='highpass'; f.frequency.value=7000;
    const g=audio.ctx.createGain(); env(g,t,.001, open?.14:.045, vol);
    s.connect(f); f.connect(g); g.connect(audio.musicBus); s.start(t); s.stop(t+.2);
  }
  function bassNote(t,midi,dur,vol){
    const o=audio.ctx.createOscillator(); o.type='sawtooth'; o.frequency.value=mtof(midi);
    const f=audio.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=420;
    const g=audio.ctx.createGain(); env(g,t,.005,dur,vol);
    o.connect(f); f.connect(g); g.connect(audio.musicBus); o.start(t); o.stop(t+dur+.1);
  }
  function padChord(t,midis,dur){
    for(const m of midis){
      for(const det of [-6,6]){
        const o=audio.ctx.createOscillator(); o.type='sawtooth';
        o.frequency.value=mtof(m); o.detune.value=det;
        const f=audio.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1100;
        const g=audio.ctx.createGain();
        g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.028,t+.4);
        g.gain.setValueAtTime(.028,t+dur-.3); g.gain.linearRampToValueAtTime(0,t+dur);
        o.connect(f); f.connect(g); g.connect(audio.musicBus); o.start(t); o.stop(t+dur+.1);
      }
    }
  }
  function leadNote(t,midi,dur,vol){
    const o=audio.ctx.createOscillator(); o.type='square'; o.frequency.value=mtof(midi);
    const f=audio.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=2600;
    const g=audio.ctx.createGain(); env(g,t,.004,dur,vol);
    o.connect(f); f.connect(g); g.connect(audio.musicBus); o.start(t); o.stop(t+dur+.1);
  }
  function scheduleStep(s,t){
    const bar=Math.floor(s/16)%8, st=s%16;
    const chord=CHORDS[bar];
    if(st%4===0) kick(t);
    if(st===4||st===12) snare(t);
    if(st%2===0) hat(t,false,.25+.15*(st%4===0?1:0));
    if(st%2===1 && bar%2===1) hat(t,true,.3);
    // basová linka – osmičky
    if(st%2===0){ const root=chord[0]-12; bassNote(t, root+BASS[(st/2)%16], SPB*1.8, .5); }
    // pady na začiatku taktu
    if(st===0) padChord(t, chord, SPB*16);
    // lead arpeggio – od 5. taktu (bar>=4)
    if(bar>=4 && st%2===0){
      const seq=[0,1,2,1, 0,1,2,4, 0,1,2,1, 2,4,2,1];
      const n=seq[(st/2)%16];
      leadNote(t, (n<chord.length? chord[n] : chord[n-chord.length]+12)+12, SPB*1.7, .16);
    }
  }
  return {
    start(){
      if(!audio.ctx||playing||audio.musicOff) return;
      playing=true;
      if(ST.bytes||ST.buffer){ custom=true; stStart(); return; }   // vložený beat
      custom=false; nbuf=noiseBuf(); nextT=audio.ctx.currentTime+.1;
      timer=setInterval(()=>{
        while(nextT<audio.ctx.currentTime+.14){ scheduleStep(step,nextT); step=(step+1)%128; nextT+=SPB; }
      },30);
    },
    stop(){ if(!playing) return; playing=false;
      if(custom){ custom=false; stStop(); return; }
      clearInterval(timer); timer=null; },
    get playing(){ return playing; }
  };
})();

/* --- soundtrack: vložený beat v nekonečnej 8-bit slučke ---
   (súčasť tohto súboru; keby sa nedal prehrať, hrá generovaný beat) */
const SOUNDTRACK={
  title:'Lava Ruka – Z levických ulíc (feat. Navyk)',
  // vstavaný úsek je už vystrihnutý: 30,0–40,667 s skladby = 4 takty intra pri 90 BPM (takt = 2.6667 s)
  loopStart:0,         // s – v rámci vstavaného úseku
  loopEnd:0,           // s – 0 = celý úsek (len 2-taktový vzor bez opakovania: 5.3333)
  volume:.3,           // hlasitosť hudby pri zatknutí a naháňačke (0–1)
  mainVolume:.1,       // hlasitosť hlavného soundtracku (tichšia)
  // 8-bit zvuk (bitcrusher): bits = bitová hĺbka (8 = jemnejšie, 4 = drsnejšie),
  // rate = vzorkovacia frekvencia v Hz (11025 = jasnejšie, 5512 = viac „chrčí"); null = vypnuté
  bit8:{ bits:6, rate:8000, mono:true }
};
const ST={ name:null, bytes:null, buffer:null, loop:{start:0,end:0}, node:null, gain:null, token:0 };
const defLoop=()=>({ start:SOUNDTRACK.loopStart, end:SOUNDTRACK.loopEnd });
function stLabel(txt){
  document.getElementById('stName').textContent= txt || (ST.name ? ST.name+(SOUNDTRACK.bit8?' (8-bit slučka)':' (slučka)') : 'generovaný beat');
}
function stSet(name, bytes, loop){
  const wasPlaying=Music.playing;
  if(wasPlaying) Music.stop();
  Object.assign(ST,{ name, bytes, buffer:null, loop:loop||{start:0,end:0}, token:ST.token+1 });
  stLabel();
  if(wasPlaying) Music.start();
}
function b64ToBytes(b64){ const s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u.buffer; }
function initSoundtrack(){
  if(window.LEVICE_SOUNDTRACK && window.LEVICE_SOUNDTRACK.b64){
    try{ stSet(SOUNDTRACK.title, b64ToBytes(window.LEVICE_SOUNDTRACK.b64), defLoop()); return; }
    catch(e){ console.warn('vložený soundtrack je poškodený:',e); }
  }
  stSet(null,null);
}
// z dekódovanej skladby vystrihne úsek slučky (+ jemné prelínanie proti lupnutiu) a urobí z neho 8-bit
function cutLoop(b, loop){
  const sr=b.sampleRate, s0=Math.max(0,Math.round(loop.start*sr));
  let s1=loop.end>loop.start ? Math.min(b.length, Math.round(loop.end*sr)) : b.length;
  if(s1-s0<sr*.5){ s1=b.length; }
  const C=SOUNDTRACK.bit8, nch=b.numberOfChannels, n=s1-s0;
  let chans=[];
  for(let c=0;c<nch;c++) chans.push(b.getChannelData(c).slice(s0,s1));
  if(C && C.mono && nch>1){                    // mono – ako staré konzoly
    const m=new Float32Array(n); for(const d of chans) for(let i=0;i<n;i++) m[i]+=d[i]/nch;
    chans=chans.map(()=>m);
  }
  const fi=Math.round(sr*.002), fo=Math.round(sr*.006);
  const done=new Set();
  for(const d of chans){
    if(done.has(d)) continue; done.add(d);
    for(let i=0;i<fi;i++) d[i]*=i/fi;
    for(let i=0;i<fo;i++) d[n-1-i]*=i/fo;
    if(C){                                     // bitcrusher: sample&hold + kvantizácia
      let peak=0; for(let i=0;i<n;i++){ const a=Math.abs(d[i]); if(a>peak) peak=a; }
      const g=peak>0? 1/peak : 1, q=Math.pow(2,(C.bits||8)-1), hold=Math.max(1, sr/(C.rate||sr));
      let ph=hold, v=0;
      for(let i=0;i<n;i++){
        if(++ph>=hold){ ph-=hold; v=Math.round(d[i]*g*q)/q/g; }
        d[i]=v;
      }
    }
  }
  const out=audio.ctx.createBuffer(nch, n, sr);
  chans.forEach((d,c)=>out.copyToChannel(d,c));
  return out;
}
function stStart(){
  const go=()=>{                               // Web Audio – slučka bez medzery
    if(!Music.playing || ST.node || !ST.buffer) return;
    const s=audio.ctx.createBufferSource(); s.buffer=ST.buffer; s.loop=true;   // buffer = len úsek slučky
    const g=audio.ctx.createGain(); g.gain.value=SOUNDTRACK.mainVolume;
    s.connect(g); g.connect(audio.master);
    s.start();
    ST.node=s; ST.gain=g;
  };
  if(ST.buffer) return go();
  const tok=ST.token;
  stLabel('načítavam '+ST.name+'…');
  audio.ctx.decodeAudioData(ST.bytes.slice(0)).then(b=>{
    if(ST.token!==tok) return;
    ST.buffer=cutLoop(b, ST.loop); ST.bytes=null; stLabel(); go();
  }).catch(e=>{
    console.warn('Soundtrack sa nedá dekódovať:',e);
    if(ST.token!==tok) return;
    const bad=ST.name; ST.bytes=null; ST.name=null; stLabel('„'+bad+'" sa nedá prehrať – hrá generovaný beat');
    if(Music.playing){ Music.stop(); Music.start(); }
  });
}
function stStop(){
  if(ST.node){ try{ ST.node.stop(); }catch(e){} ST.node.disconnect(); ST.gain.disconnect(); ST.node=null; ST.gain=null; }
}
/* ---------------- 10. stav hry, ovládanie, smyčka ---------------- */
let state='loading';   // loading | menu | drive | paused
let odo=0, driveT=0, hits=0;
// počítadlo zrazených chodcov (HUD: riadok v paneli, na mobile 💥 vedľa rýchlosti)
function addHit(){
  hits++;
  const t=String(hits); document.getElementById('hits').textContent=t; document.getElementById('hitsT').textContent=t;
  showMsg('💥 Zrazený chodec – spolu '+hits, 1300);
  if(hits>=POLICE.next && !POLICE.on) startPolice();
}
const keys={};
// dotykové ovládanie: joystick (plyn/brzda + plynulé riadenie) a tlačidlá, ktoré „stláčajú“ klávesy
const IS_TOUCH=('ontouchstart' in window) || (window.matchMedia && matchMedia('(pointer:coarse)').matches);
const TOUCH={ steer:0, up:false, down:false };
function initTouch(){
  if(!IS_TOUCH) return;
  document.body.classList.add('touch');
  document.getElementById('startbtn').textContent='ŤUKNI A JAZDI';
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{ code }));
  // dlhé podržanie: bez výberu textu, lupy a kontextového menu
  for(const el of [document.getElementById('touch'), document.getElementById('joy')])
    el.addEventListener('touchstart',e=>{ if(e.target.closest('.tbtn,#joy')) e.preventDefault(); },{ passive:false });
  document.addEventListener('selectstart',e=>e.preventDefault());
  document.addEventListener('contextmenu',e=>e.preventDefault());
  for(const b of document.querySelectorAll('#touch .tbtn')){
    let id=null;
    b.addEventListener('pointerdown',e=>{ e.preventDefault(); if(id!==null) return; id=e.pointerId; b.setPointerCapture(id); b.classList.add('down'); key(b.dataset.key,true); });
    const up=e=>{ if(e.pointerId!==id) return; id=null; b.classList.remove('down'); key(b.dataset.key,false); };
    b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up);
  }
  const joy=document.getElementById('joy'), knob=document.getElementById('knob');
  let jid=null;
  const move=e=>{
    const r=joy.getBoundingClientRect(), R=r.width/2;
    let x=(e.clientX-r.left-R)/R, y=(e.clientY-r.top-R)/R; const l=Math.hypot(x,y); if(l>1){ x/=l; y/=l; }
    knob.style.transform='translate('+(x*R*.62)+'px,'+(y*R*.62)+'px)';
    const ax=Math.abs(x)<.12? 0 : (x-Math.sign(x)*.12)/.88;          // mŕtva zóna
    TOUCH.steer=Math.sign(ax)*Math.min(1,Math.abs(ax)**1.4*1.15);    // jemne pri strede, naplno na okraji
    TOUCH.up=y<-.28; TOUCH.down=y>.32;
  };
  const end=e=>{ if(e.pointerId!==jid) return; jid=null; knob.style.transform=''; TOUCH.steer=0; TOUCH.up=TOUCH.down=false; };
  joy.addEventListener('pointerdown',e=>{ e.preventDefault(); if(jid!==null) return; jid=e.pointerId; joy.setPointerCapture(jid); move(e); });
  joy.addEventListener('pointermove',e=>{ if(e.pointerId===jid) move(e); });
  joy.addEventListener('pointerup',end); joy.addEventListener('pointercancel',end);
  // rozhliadanie prstom po obrazovke, dvoma prstami priblíženie
  const cv=document.getElementById('game'), pts=new Map(); let pinch=0;
  cv.style.touchAction='none';
  cv.addEventListener('pointerdown',e=>{ if(e.pointerType==='mouse'||(state!=='drive'&&state!=='paused')) return;
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); look.drag=true; look.idle=0;
    if(pts.size===2){ const [a,b]=[...pts.values()]; pinch=Math.hypot(a.x-b.x,a.y-b.y); } });
  cv.addEventListener('pointermove',e=>{ const p=pts.get(e.pointerId); if(!p) return;
    if(pts.size===1){ look.yaw+=(e.clientX-p.x)*.008; look.pitch=Math.max(-.35,Math.min(1.0,look.pitch+(e.clientY-p.y)*.005)); }
    p.x=e.clientX; p.y=e.clientY;
    if(pts.size===2){ const [a,b]=[...pts.values()], d=Math.hypot(a.x-b.x,a.y-b.y); if(pinch>0) look.zoom=Math.max(.55,Math.min(2.2,look.zoom*pinch/d)); pinch=d; } });
  const lend=e=>{ if(!pts.delete(e.pointerId)) return; pinch=0; if(!pts.size){ look.drag=false; look.idle=0; } };
  cv.addEventListener('pointerup',lend); cv.addEventListener('pointercancel',lend);
}
window.addEventListener('keydown', e=>{
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  keys[e.code]=true;
  if(e.code==='Space' && state==='menu') startDrive();
  if(state==='menu' && !e.repeat && /^(ArrowLeft|ArrowRight|KeyA|KeyD)$/.test(e.code)){   // výber auta v menu
    const ks=Object.keys(CAR_MODELS).filter(k=>CAR_MODELS[k].kit && !CAR_MODELS[k].npc), d=/Right|KeyD/.test(e.code)? 1 : -1;
    if(ks.length>1) useCar(ks[(ks.indexOf(carKey)+d+ks.length)%ks.length], true); }
  if(e.code==='KeyM'){
    // M vypína len hudbu – motor, klaksón a efekty hrajú ďalej
    audio.musicOff=!audio.musicOff;
    bgMusic();                                                  // hlavná / naháňačka / zatknutie podľa situácie
    showMsg(audio.musicOff?'Hudba vypnutá 🔇':'Hudba zapnutá 🎵',1200);
  }
  if(e.code==='KeyP' && (state==='drive'||state==='paused')){
    if(state==='drive'){ state='paused'; hornOff(); showMsg('PAUZA – P pre pokračovanie',1500); }
    else { state='drive'; if(audio.ctx&&audio.ctx.state==='suspended')audio.ctx.resume(); showMsg('Jazdíme ďalej!',1200); }
  }
  if(e.code==='KeyR' && state==='drive') resetCar();
  if(e.code==='KeyV' && !e.repeat) nextCar();                     // prepnúť auto: Peugeot 307 ↔ BMW M5
  if(e.code==='KeyH' && state==='drive' && !e.repeat){ hornOn(); hornScare(); hornT=.6; }
});
window.addEventListener('keyup', e=>{ keys[e.code]=false; if(e.code==='KeyH') hornOff(); });
window.addEventListener('blur', ()=>{ for(const k in keys) keys[k]=false; hornOff(); });
initTouch();
document.getElementById('startbtn').addEventListener('click', ()=>{ if(state==='menu') startDrive(); });
document.addEventListener('visibilitychange', ()=>{ if(document.hidden&&state==='drive'){ state='paused'; hornOff(); showMsg('PAUZA – P pre pokračovanie',3000);} });

function startDrive(){
  initAudio();
  if(audio.ctx&&audio.ctx.state==='suspended') audio.ctx.resume();
  Music.start();
  document.getElementById('overlayStart').style.display='none';
  keys['Space']=false;
  if(IS_TOUCH){
    document.getElementById('touch').classList.add('on');
    const de=document.documentElement, fs=de.requestFullscreen||de.webkitRequestFullscreen;   // celá obrazovka + na šírku (kde sa dá)
    if(fs && !document.fullscreenElement) Promise.resolve(fs.call(de)).then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape')).catch(()=>{});
  }
  state='drive';
  showMsg('🚗 Voľná jazda – Levice sú tvoje!',2600);
}
function placeCar(x,z,h){
  car.x=x; car.z=z; car.h=h; car.vx=car.vz=0; car.y=groundH(x,z); car.steer=0;
  camPos.set(car.x-Math.cos(car.h)*12.5, groundH(car.x,car.z)+6.2, car.z-Math.sin(car.h)*12.5);   // kamera rovno za autom
}
// R: späť na najbližšiu cestu, v smere čo najbližšom k doterajšiemu
function resetCar(){
  let nr=nearestRoad(car.x,car.z);
  if(!nr){ for(const s of WORLD.roadSegs){ const c=segClosest(car.x,car.z,s.ax,s.az,s.bx,s.bz); if(!nr||c.d<nr.d) nr={...c,seg:s}; } }
  if(!nr) return;
  const s=nr.seg; let h=Math.atan2(s.bz-s.az, s.bx-s.ax);
  if(Math.cos(h-car.h)<0) h+=Math.PI;
  car.x=nr.x; car.z=nr.z; car.h=h; car.vx=car.vz=0; car.steer=0;
  car.y= s.road&&s.road.deckH? deckAtRoad(s.road,car.x,car.z) : groundH(car.x,car.z);
  showMsg('Auto je späť na ceste',1000);
}

let camPos=new THREE.Vector3(0,10,-18), lookPos=new THREE.Vector3();
// rozhliadanie myšou: drž tlačidlo a ťahaj (kamera obieha okolo auta), koliesko = priblíženie;
// po pustení sa kamera o chvíľu sama vráti za auto
const look={ yaw:0, pitch:0, zoom:1, drag:false, idle:9 };
(()=>{
  const cv=document.getElementById('game');
  cv.addEventListener('mousedown',e=>{ if(state!=='drive'&&state!=='paused') return; look.drag=true; look.idle=0; e.preventDefault(); });
  window.addEventListener('mouseup',()=>{ if(look.drag){ look.drag=false; look.idle=0; } });
  window.addEventListener('mousemove',e=>{ if(!look.drag) return;
    look.yaw+=e.movementX*.006; look.pitch=Math.max(-.35,Math.min(1.0,look.pitch+e.movementY*.004)); });
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('wheel',e=>{ if(state!=='drive'&&state!=='paused') return; e.preventDefault();
    look.zoom=Math.max(.55,Math.min(2.2,look.zoom*Math.exp(e.deltaY*.001))); },{ passive:false });
})();
function updateCamera(dt){
  const sp=Math.hypot(car.vx,car.vz);
  const dx=Math.cos(car.h), dz=Math.sin(car.h);
  const sc=Math.min(sp,40), dist=12.5+sc*.12, hgt=6.2+sc*.04;
  const cy=carGroup.position.y;
  if(!look.drag){ look.idle+=dt;
    if(look.idle>1.1){ look.yaw=((look.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;   // najkratšou cestou späť
      const kk=1-Math.exp(-dt*2.5); look.yaw-=look.yaw*kk; look.pitch-=look.pitch*kk; } }
  // poloha na guli okolo auta (bez rozhliadania presne za autom ako predtým)
  const R=Math.hypot(dist,hgt)*look.zoom, el=Math.max(.05,Math.min(1.35,Math.atan2(hgt,dist)+look.pitch)), ang=car.h+Math.PI+look.yaw;
  const tx=car.x+Math.cos(ang)*R*Math.cos(el), ty=cy+R*Math.sin(el), tz=car.z+Math.sin(ang)*R*Math.cos(el);
  const k= look.drag? 1-Math.pow(1e-6,dt) : 1-Math.pow(.0018,dt);   // pri rozhliadaní hneď, inak hladké dobiehanie
  camPos.x+=(tx-camPos.x)*k; camPos.y+=(ty-camPos.y)*k; camPos.z+=(tz-camPos.z)*k;
  camPos.y=Math.max(camPos.y, groundH(camPos.x,camPos.z)+1.5);   // kamera sa nezaborí do kopca
  camera.position.copy(camPos);
  const f=Math.max(0,Math.cos(look.yaw));            // pri pohľade spredu/zboku mierime na auto
  lookPos.set(car.x+dx*5*f,cy+1.2,car.z+dz*5*f);
  camera.lookAt(lookPos);
  updateTreeChunks();
  // FOV podľa rýchlosti
  const targetFov=58+Math.min(14,sp*.27)+(NITRO.active?7:0);
  camera.fov+=(targetFov-camera.fov)*.05; camera.updateProjectionMatrix();
  // slnko sleduje auto
  sun.position.set(car.x+60,cy+90,car.z+40); sun.target.position.set(car.x,cy,car.z);
}

const carTilt={ p:0, r:0, br:0, bp:0, rv:0, pv:0, lon:0 };
// plamene z výfuku pri podradení (len autá s backfire, t. j. BMW M5)
function updateBackfire(dt, sp){
  const P=CAR.pops; if(!P) return;
  const g=TRANS.gear;
  BACKFIRE.cd=Math.max(0,BACKFIRE.cd-dt);
  if(BACKFIRE.gear>=0 && g<BACKFIRE.gear && state==='drive' && BACKFIRE.cd<=0){          // podradenie: dlhšia dávka
    BACKFIRE.t=.3+Math.random()*.25; BACKFIRE.cd=.7;
    backfirePops(2+(Math.random()*3|0));
  }else if(BACKFIRE.gear>=0 && g>BACKFIRE.gear && state==='drive' && BACKFIRE.cd<=0){      // preradenie hore: krátky šľah pri prerušení plynu
    BACKFIRE.t=.14+Math.random()*.12; BACKFIRE.cd=.5;
    backfirePops(1+(Math.random()*2|0));
  }
  BACKFIRE.gear=g;
  BACKFIRE.t=Math.max(0,BACKFIRE.t-dt);
  P.visible=BACKFIRE.t>0;
  if(P.visible) for(const j of P.userData.jets){
    const on=Math.random()<.7, k=(.7+Math.random()*.6)*(j.userData.s||1);
    j.visible=on; j.scale.set(k,k,.6+Math.random()*.9);
  }
}
function updateCarMesh(dt){
  const sp=Math.hypot(car.vx,car.vz);
  updateBackfire(dt, sp);
  if(CAR.modelFlame) CAR.modelFlame.visible=NITRO.active;
  if(nitroFlame){ nitroFlame.visible=NITRO.active; if(NITRO.active) for(const j of nitroFlame.userData.jets||[nitroFlame]){ const b=j.userData.s||1, k=(.8+Math.random()*.45)*b; j.scale.set(k,k,.85+Math.random()*.5); } }
  // výška a náklon podľa terénu pod štyrmi kolesami
  const ch=Math.cos(car.h), sh=Math.sin(car.h);
  const gh=(lx,lz)=>surfaceH(car.x+ch*lz+sh*lx, car.z+sh*lz-ch*lx, car.y).h;   // terén alebo mostovka
  const wx=CAR.wx, wf=CAR.wz[0], wr=CAR.wz[1];
  const fl=gh(wx,wf), fr=gh(-wx,wf), rl=gh(wx,wr), rr=gh(-wx,wr);
  const kt=Math.min(1,dt*12);
  carTilt.p+=(Math.atan2((fl+fr-rl-rr)/2,wf-wr)-carTilt.p)*kt;
  carTilt.r+=(Math.atan2((fl+rl-fr-rr)/2,2*wx)-carTilt.r)*kt;
  car.y=(fl+fr+rl+rr)/4;
  carGroup.position.set(car.x, car.y+ROAD_Y, car.z);
  carGroup.rotation.set(-carTilt.p, Math.PI/2-car.h, carTilt.r, 'YXZ');
  // pruženie karosérie (pružina + tlmič): náklon von zo zákruty, predklon pri brzdení, záklon pri rozbehu
  const latA=(car.fwd||0)*(car.yaw||0), kd=Math.min(dt,.033);
  carTilt.lon+=((state==='drive'? car.acc||0 : 0)-carTilt.lon)*Math.min(1,dt*10);
  const tRoll=Math.max(-.065,Math.min(.065,-latA*.0065)), tPitch=Math.max(-.04,Math.min(.04,-carTilt.lon*.0042));
  carTilt.rv+=((tRoll-carTilt.br)*90-carTilt.rv*11)*kd; carTilt.br+=carTilt.rv*kd;
  carTilt.pv+=((tPitch-carTilt.bp)*90-carTilt.pv*11)*kd; carTilt.bp+=carTilt.pv*kd;
  bodyGroup.rotation.z=carTilt.br; bodyGroup.rotation.x=carTilt.bp;
  const fwd=car.vx*Math.cos(car.h)+car.vz*Math.sin(car.h), dSpin=fwd/CAR.wr*dt;
  wheels.forEach((w,i)=>{ if(!(car.hb && i>=2)) w.rotation.x+=dSpin; });   // kolesá sa točia podľa rýchlosti; ručná brzda blokuje zadné
  for(const s of steerWheels) s.rotation.y=-(car.steer||0);                // predné kolesá podľa natočenia volantu
  if(carLights) carLights(!!car.braking && sp>.3 && state==='drive');      // brzdové svetlá
}

function updateHUD(){
  const sp=Math.hypot(car.vx,car.vz);
  elKm.textContent=Math.round(sp*3.6);
  elOdo.textContent=(odo/1000).toFixed(2).replace('.',',')+' km';
  const t=Math.floor(driveT);
  elDrvT.textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  if(DEM.ok) elAlt.textContent='≈ '+Math.round(car.y+DEM.base-GEOID_N)+' m';   // aj na moste
  elNitro.style.width=(NITRO.tank*100).toFixed(1)+'%';
  elNitro.classList.toggle('charging',NITRO.locked); elNitro.classList.toggle('active',NITRO.active);
  elNitroTxt.textContent= NITRO.active? 'NITRO!' : NITRO.locked? 'nabíja '+Math.ceil((1-NITRO.tank)*NITRO.recharge)+' s' : NITRO.tank<1? (IS_TOUCH?'':'L-Shift') : 'pripravené';
}
const elNitro=document.getElementById('nitroFill'), elNitroTxt=document.getElementById('nitroTxt');

let last=performance.now();
function loop(tms){
  let dt=Math.min((tms-last)/1000,.033); last=tms;

  if(state==='drive'){
    physics(dt/2); physics(dt/2);          // dva kroky fyziky na snímku (stabilnejší šmyk)
    driveT+=dt; odo+=Math.hypot(car.vx,car.vz)*dt;
    if(horn.nodes){ hornT-=dt; if(hornT<=0){ hornScare(); hornT=.6; } }
    updatePlace(dt);
    // stopy
    for(let i=SKIDS.length-1;i>=0;i--){ SKIDS[i].a-=.05*dt*60/10; if(SKIDS[i].a<=0) SKIDS.splice(i,1); }
  }
  updatePeds(dt, state!=='paused');   // chodci chodia už aj v menu
  updateBuses(dt, state!=='paused');  // autobusy tiež
  updateTrains(dt, state!=='paused'); // vlaky
  updatePolice(dt, state==='drive');
  if(POLICE.on && hits>=POLICE.start+HELI_AT && !HELI.on) spawnHelicopter();   // vrtuľník MI-8
  updateHelicopter(dt, state==='drive');
  updateCyclists(dt, state!=='paused');
  updateSafeHouses(dt);

  updateTransmission(dt);
  updateEngine();
  updateCarMesh(dt);
  updateCamera(dt);
  updateHorizon(dt);
  updateSky(dt);
  updateSkids();
  renderer.render(scene,camera);
  renderMini();
  updateHUD();
  requestAnimationFrame(loop);
}
// stopy pneumatík – InstancedMesh malých kruhov
let skidIM=null;
function initSkids(){
  const geo=new THREE.CircleGeometry(.35,8); geo.rotateX(-Math.PI/2);
  skidMat=new THREE.MeshBasicMaterial({color:0x1c1e22,transparent:true,opacity:.3,depthWrite:false});
  skidIM=new THREE.InstancedMesh(geo,skidMat,MAX_SKIDS);
  skidIM.count=0; skidIM.frustumCulled=false; skidIM.renderOrder=8; scene.add(skidIM);
}
function updateSkids(){
  const im=skidIM; if(!im) return;
  const m4=new THREE.Matrix4(); let n=0;
  for(const s of SKIDS){
    m4.makeTranslation(s.x,s.y+ROAD_Y+.02,s.z);
    im.setMatrixAt(n++,m4);
  }
  im.count=n; im.instanceMatrix.needsUpdate=true;
}

/* ---------------- 11. štart aplikácie ---------------- */
async function boot(){
  try{
    if(typeof THREE==='undefined') throw new Error('Three.js sa nepodarilo načítať.');
    initThree();
    initSoundtrack();   // beží na pozadí
    const got=await getOsmData();
    if(got.offline){
      WORLD=fallbackWorld();
    }else{
      setLoad(80,'Spracúvam ulice…');
      await new Promise(r=>setTimeout(r,30));
      const {roadsData,restData}=splitOsm(got.data);
      WORLD=buildWorld(roadsData,restData);
    }
    initDEM();
    prepareBridges();
    document.getElementById('altRow').style.display=DEM.ok?'':'none';
    setLoad(90, DEM.ok? 'Staviam 3D mesto na skutočnom teréne (DMR 5.0)…' : 'Staviam 3D mesto…');
    await new Promise(r=>requestAnimationFrame(()=>r()));
    buildGroundTexture();
    buildGround();
    buildBuildings();
    buildStation();
    buildPool();
    buildPoliklinika();
    buildDruzba();
    buildTowerBlocks();
    buildTrees();
    buildCastle();
    buildFountain();
    buildRoads3D();
    buildBridges();
    buildTrains();
    buildBusStation();
    buildShopDetails();
    buildTescoPylon();
    buildSquare();
    buildHorizon();
    buildSky();
    try{ await buildCarModel(); }catch(e){ console.log('Model auta sa nenačítal ('+e.message+') – kreslím procedurálne auto.'); buildCar(); }
    initSkids();
    setLoad(95,'Púšťam chodcov na chodníky…');
    await new Promise(r=>requestAnimationFrame(()=>r()));
    buildWalkways();
    initPeds();
    initCyclists();
    createSafeHouseMarkers();
    placeCar(WORLD.spawn.x, WORLD.spawn.z, WORLD.spawn.h);
    spawnAllPeds();
    initBuses();
    buildMiniMap();
    setLoad(100,'Hotovo!');
    await new Promise(r=>setTimeout(r,400));
    document.getElementById('overlayLoad').style.display='none';
    state='menu';
    requestAnimationFrame(loop);
  }catch(e){
    console.error(e);
    const err=document.getElementById('loaderr');
    err.style.display='block';
    err.textContent='Chyba pri spúšťaní: '+e.message;
  }
}
boot();
