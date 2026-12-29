'use strict';
// Levice 3D – spracovanie OSM do sveta, záložný svet, terén DMR
/* ---------------- 3. spracovanie dát do sveta ---------------- */
const WATER_HW = { river:14, canal:5, moat:6, stream:3 };   // polovičná šírka v metroch
const WATER_HW_NAME = { Sikenica:4 };   // užšie rieky (OSM waterway=river) – Sikenica má ~8 m, nie 28 m ako Hron
const waterHW = w => w.hw || WATER_HW_NAME[w.name] || WATER_HW[w.kind] || 4;
const HW_CLASS = { motorway:7, trunk:6, primary:5, secondary:4.5, tertiary:4,
                   residential:3.2, unclassified:3, living_street:2.8, service:2,
                   motorway_link:4.5, trunk_link:4.5, primary_link:4, secondary_link:3.6, tertiary_link:3.4, busway:3.2, track:2.2 };   // nájazdy križovatiek, zastávkový záliv
const RANK = { motorway:0, trunk:1, primary:2, secondary:3, tertiary:4,
               residential:5, unclassified:6, living_street:7, service:8,
               motorway_link:4, trunk_link:4, primary_link:4, secondary_link:4, tertiary_link:4, busway:5, track:9 };

let WORLD=null;   // hotový svet
const WORLD_HALF=1600;  // mesto = štvorec ±1,6 km okolo centra (budovy, lidar, DMR 5.0); okolie (LEVICE_REGION_OSM) siaha po hranicu mapy
const inCity=(x,z,m)=>Math.abs(x)<=WORLD_HALF+(m||0) && Math.abs(z)<=WORLD_HALF+(m||0);
// rozdelí polyline na úseky v meste a mimo neho (podľa stredu segmentu)
function splitCity(pts){
  const out=[]; let cur=null;
  for(let i=1;i<pts.length;i++){ const a=pts[i-1], b=pts[i], c=inCity((a.x+b.x)/2,(a.z+b.z)/2);
    if(!cur || cur.city!==c){ cur={ city:c, pts:[a] }; out.push(cur); } cur.pts.push(b); }
  return out;
}
function polyArea(pts){ let a=0; for(let i=0;i<pts.length;i++){ const p=pts[i], q=pts[(i+1)%pts.length]; a+=p.x*q.z-q.x*p.z; } return a/2; }
function centroid(pts){ let x=0,z=0; for(const p of pts){x+=p.x;z+=p.z;} return {x:x/pts.length, z:z/pts.length}; }
// časti striech z LLS ÚGKK SR (window.LEVICE_LIDAR_BLD, tools/lidar_encode.py): obrys, výška hrebeňa nad terénom, tvar a výška strechy
// (tvar 'unknown' = zložitá strecha, výška je jej najvyšší bod)
let WORLD_LIDAR_INFO=null;
// + časti striech dedín okolia (LEVICE_REGION_LIDAR_BLD, súradnice od ox,oz; v meste platia mestské)
function lidarBuildings(){
  const dec=(D,city)=>{ if(!D || !D.b64) return [];
    const bin=atob(D.b64), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
    const a=new Int16Array(u.buffer, 0, u.length>>1), SH=['flat','gabled','hipped','pyramidal','skillion','unknown'], out=[], ox=D.ox||0, oz=D.oz||0;
    for(let i=0;i+6<=a.length;){
      const n=a[i], h=a[i+1]/10, f=a[i+2], rh=a[i+3]/10; let x=a[i+4]/10, z=a[i+5]/10; i+=6;
      const pts=[{x:ox+x,z:oz+z}]; for(let k=1;k<n;k++){ x+=a[i]/10; z+=a[i+1]/10; i+=2; pts.push({x:ox+x,z:oz+z}); }
      let A=polyArea(pts); if(A<0){ pts.reverse(); A=-A; }
      const c=centroid(pts); if(!city && inCity(c.x,c.z)) continue;
      out.push({ pts, h, rs:SH[f&7]||'flat', across:!!(f&8), rh, area:A, cx:c.x, cz:c.z });
    }
    return out; };
  const decAll=(X,city)=> Array.isArray(X)? X.flatMap(d=>dec(d,city)) : dec(X,city);
  // bloky okolia sa môžu prekrývať (doplnené obce) – rovnaká časť strechy len raz
  const seen=new Set(), reg=decAll(window.LEVICE_REGION_LIDAR_BLD,false).filter(L=>{ const k=Math.round(L.cx*2)+','+Math.round(L.cz*2)+','+Math.round(L.area); if(seen.has(k)) return false; seen.add(k); return true; });
  return decAll(window.LEVICE_LIDAR_BLD,true).concat(reg);
}
function toPts(w){ return (w.geometry||[]).filter(Boolean).map(g=>project(g.lat,g.lon)); }
function openRing(pts){ // OSM uzavretý polygón má prvý bod = posledný
  const p=pts.slice(); if(p.length>1){ const a=p[0], b=p[p.length-1]; if(Math.abs(a.x-b.x)<1e-6&&Math.abs(a.z-b.z)<1e-6) p.pop(); }
  return p; }

function buildWorld(roadsData, restData, boundsLL){
  const isBridge=t=>!!t.bridge && t.bridge!=='no' && !t.tunnel;
  // --- celá sieť ulíc ---
  const allRoads=[];
  for(const w of roadsData.elements){
    const raw=toPts(w);
    if(raw.length<2) continue;
    allRoads.push({ raw, hw:w.tags.highway, name:w.tags.name||null, id:w.id, bridge:isBridge(w.tags) });
  }

  // --- hranice sveta: mesto ±1,6 km, s okolím obdĺžnik okolo hranice mapy (zarovnaný na dlaždice 400 m od okraja mesta) ---
  let minX=-WORLD_HALF, minZ=-WORLD_HALF, maxX=WORLD_HALF, maxZ=WORLD_HALF, bounds=null;
  if(boundsLL && boundsLL.length>2){
    bounds=boundsLL.map(([la,lo])=>project(la,lo));
    const al=(v,s)=>s*(WORLD_HALF+400*Math.ceil((Math.abs(v)-WORLD_HALF+400)/400));   // + rezerva 400 m za hranicou
    minX=Math.min(minX,al(Math.min(...bounds.map(p=>p.x)),-1)); maxX=Math.max(maxX,al(Math.max(...bounds.map(p=>p.x)),1));
    minZ=Math.min(minZ,al(Math.min(...bounds.map(p=>p.z)),-1)); maxZ=Math.max(maxZ,al(Math.max(...bounds.map(p=>p.z)),1));
  }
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
  const roads=[], buildings=[], waters=[], rails=[], parks=[], landmarks=[], chimneys=[]; let busStation=null;
  const trees=[], treeRows=[], woods=[], sports=[], paved=[], pois=[], busStops=[], busLines=[], crossings=[], waterAreas=[], waterHoles=[];
  const ring=(all)=>{ const pts=openRing(all); if(pts.length<3 || !pts.some(p=>inBox(p,0))) return null; if(polyArea(pts)<0) pts.reverse(); return pts; };
  for(const r of allRoads){
    for(const run of clip(r.raw)) for(const piece of splitCity(run)){
      const pts=rdp(piece.pts,1.2); if(pts.length<2) continue;
      // mimo mesta: cesta po teréne (mosty a nájazdy len v meste), bez chodníkov
      // mosty aj mimo mesta (Hron, nadjazdy); krátke mostíky na vedľajších cestách (jarky, kanáliky v obciach, napr. Kozárovce) idú po teréne
      const minor=(RANK[r.hw]??5)>4, br=r.bridge && (piece.city || !minor || plen(pts)>=25);
      roads.push({ pts, hw:r.hw, name:r.name, len:plen(pts), id:r.id, bridge:br, rural:!piece.city });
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
    if(t.man_made==='chimney' && t.building===undefined){   // komín (Mochovce): stred, polomer päty a výška z OSM
      const pts=openRing(all); if(pts.length>=3 && inBox(pts[0],0)){ const c=centroid(pts); let r=0; for(const p of pts) r=Math.max(r,Math.hypot(p.x-c.x,p.z-c.z));
        chimneys.push({ x:c.x, z:c.z, r, h:parseFloat(t.height)||60, id:w.id }); }
      continue; }
    if(t.building!==undefined){
      const pts=openRing(all);
      if(pts.length<3 || !pts.some(p=>inBox(p,0))) continue;
      let area=polyArea(pts);
      if(area<0) pts.reverse();
      area=Math.abs(area);
      if(area<8 || area>(t.building==='industrial'? 60000 : 25000)) continue;   // veľké výrobné haly (SES Tlmače) aj nad 2,5 ha
      const c=centroid(pts);
      const lv=Math.min(14, parseInt(t['building:levels']||t.levels||'0')||0);   // 0 = neznáme (odhadne sa podľa typu)
      const levels=lv||(area>350? 4:2);
      buildings.push({ pts, cx:c.x, cz:c.z, area, levels, lv, kind:t.building, name:t.name||null, historic:t.historic||null,
        type:t.building==='apartments'?'apt':'house', id:w.id, man:t.man_made||null, tower:t['tower:type']||null, hgt:parseFloat(t.height)||0 });
    } else if(t.hole==='water'){   // ostrov – vnútorný obrys vodného multipolygónu (tools/region_osm.py)
      const pts=ring(all); if(pts) waterHoles.push({ pts });
    } else if(t.natural==='water' || t.waterway==='riverbank' || /^(reservoir|basin)$/.test(t.landuse||'')){
      const pts=ring(all); if(pts) waterAreas.push({ pts, kind:t.water||t.landuse||'water', name:t.name||null });
    } else if(t.waterway){
      for(const run of clip(all)){
        const pts=rdp(run,1.5); if(pts.length>=2) waters.push({ pts, kind:t.waterway, name:t.name||null });
      }
    } else if(t.railway==='rail'){
      for(const run of clip(all)) for(const piece of splitCity(run)){
        const pts=rdp(piece.pts,1.0); if(pts.length>=2) rails.push({ pts, bridge:isBridge(t), city:piece.city,   // vlaky jazdia len po koľajach v meste
          elec:!!t.electrified && t.electrified!=='no', usage:t.usage||t.service||null });
      }
    } else if(t.natural==='tree'){
      const p=all[0]; if(p && inBox(p,0)) trees.push({ x:p.x, z:p.z });
    } else if(t.natural==='tree_row'){
      for(const run of clip(all)) treeRows.push({ pts:run });
    } else if(/^(wood|scrub|heath)$/.test(t.natural||'') || /^(forest|orchard)$/.test(t.landuse||'')){
      const pts=ring(all); if(pts) woods.push({ pts, kind:t.natural||t.landuse });
    } else if(t.amenity==='parking'){
      const pts=ring(all); if(pts) paved.push({ pts, park:true });
    } else if(/^(pitch|playground|stadium|sports_centre)$/.test(t.leisure||'')){
      const pts=ring(all); if(pts) sports.push({ pts, kind:t.leisure });
    } else if(t.landuse || t.leisure || t.amenity==='grave_yard' || /^(grassland|wetland)$/.test(t.natural||'')){
      const pts=ring(all); if(pts) parks.push({ pts, kind:t.amenity==='grave_yard'?'cemetery':(t.landuse||t.leisure||t.natural), id:w.id });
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
      const seg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, hw:roadHW(r)||3, rank:RANK[r.hw]??5, name:r.name, road:r };
      roadSegs.push(seg);
      // segment sa pridá do všetkých buniek, cez ktoré prechádza
      const steps=Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/20));
      for(let s=0;s<=steps;s++) roadGrid.add(a.x+(b.x-a.x)*s/steps, a.z+(b.z-a.z)*s/steps, seg);
    }
  }
  const distToRoad=(x,z)=>{ const out=[]; roadGrid.query(x,z,out); let bd=1e9;
    for(const s of out){ const d=pointSegDist(x,z,s.ax,s.az,s.bx,s.bz)-s.hw; if(d<bd) bd=d; } return bd; };

  estPatchOsm(buildings);      // zbúrané a falošné budovy preč, školy a domy s átriom pribudnú (estates.js) – pred priradením LLS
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
      if(L.area<30 || L.h<3 || !inBox({x:L.cx,z:L.cz},0) || estGone('lls'+i)) continue;
      if(L.pts.filter(p=>host(p.x,p.z)).length>1) continue;
      if(distToRoad(L.cx,L.cz)<1.5 || L.pts.some(p=>distToRoad(p.x,p.z)<0)) continue;
      buildings.push({ pts:L.pts, cx:L.cx, cz:L.cz, area:L.area, levels:0, lv:0, kind:'yes', name:null, historic:null, type:'house', id:'lls'+i, lparts:[L] });
      added++;
    }
    let n=0;
    for(const b of buildings){ const P=b.lparts; if(!P) continue; b.lparts=null;
      if(typeof factoryKeepParts==='function' && factoryKeepParts(b.cx,b.cz)) b.sesParts=P;   // SES Tlmače a Textilka: haly z jednotlivých častí LLS (ses.js)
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
    estPatchHeights(buildings);   // paneláky, ktoré lidar nemá (estates.js)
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
  // zrúcaniny a rotundu kreslí buildCastle(), kaštieľ a kapitánsky dom bldEmit() ako renesančné budovy
  let castle=null;
  const cl=landmarks.find(l=>l.kind==='castle') || landmarks.find(l=>/hrad|zámok/i.test(l.name||''))
        || buildings.find(b=>b.historic==='castle' || /hrad|zámok/i.test(b.name||''));
  if(cl){
    const c=centroid(cl.pts), poly=cl.pts, inC=(x,z)=>pointInPoly(x,z,poly);
    castle={ cx:c.x, cz:c.z, name:cl.name||'Levický hrad', pts:poly, walls:[], gate:null };
    for(const b of buildings){
      if(CASTLE_ABANDONED.includes(b.id)){ b.custom='abandoned'; continue; }
      if(typeof b.id==='string' && /^lls/.test(b.id) && pointInPoly(b.cx,b.cz,CASTLE_PALACE.map(([x,z])=>({ x, z })))){ b.custom='castle-palace'; continue; }   // palác pod bralom kreslí buildCastle          // bývalý Dom pionierov: opustená budova (v OSM building=ruins), nie zrúcanina hradu
      if(b.kind==='ruins' && Math.hypot(b.cx-c.x,b.cz-c.z)<260) b.ruin=true;           // zrúcaniny hradu a opevnenia
      else if(/rotunda/i.test(b.name||'')) b.rotunda=true;
      else if(inC(b.cx,b.cz) || b.historic==='manor') b.manor=true;                       // kaštieľ, kapitánsky dom, bašty
    }
    // malé budovy z OSM pri rotunde (jej kamenná podesta a prístavky) kreslí buildCastle spolu s rotundou
    for(const r of buildings) if(r.rotunda) for(const b of buildings) if(b!==r && !b.rotunda && b.area<80 && Math.hypot(b.cx-r.cx,b.cz-r.cz)<8){ b.manor=false; b.custom='castle-rotunda'; }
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
  }
  const cen0=fountain; if(fountain) fountain={ x:SQR.nw.x, z:SQR.nw.z };          // cen0: stred mesta pre štýl a výšky budov; skutočná fontána je v square.js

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

  // --- vodné toky (kolízie len pri riekach – potoky a kanály majú koryto, dajú sa prebrodiť, water.js) ---
  const riverSegs=[], riverGrid=makeGrid(40);
  for(const wtr of waters){
    const hw = waterHW(wtr);
    for(let i=0;i<wtr.pts.length-1;i++){
      const a=wtr.pts[i], b=wtr.pts[i+1];
      if(wtr.kind!=='river') continue;
      const seg={ ax:a.x, az:a.z, bx:b.x, bz:b.z, hw };
      riverSegs.push(seg);
      const steps=Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/20));
      for(let k=0;k<=steps;k++) riverGrid.add(a.x+(b.x-a.x)*k/steps, a.z+(b.z-a.z)*k/steps, seg);
    }
  }

  // --- ostrovy: každý k vodnej ploche, v ktorej leží (a.holes) – water.js ich vynechá z hladiny aj z vyhĺbenia ---
  for(const h of waterHoles){ const p=h.pts[0], ha=Math.abs(polyArea(h.pts)); let best=null, bA=1e18;
    for(const a of waterAreas){ const A=Math.abs(polyArea(a.pts)); if(A>ha && A<bA && pointInPoly(p.x,p.z,a.pts) && pointInPoly(h.pts[h.pts.length>>1].x,h.pts[h.pts.length>>1].z,a.pts)){ best=a; bA=A; } }
    if(best) (best.holes||(best.holes=[])).push(h.pts); }

  // --- štart: cesta pri Levickom hrade (inak pri Námestí hrdinov / v centre) ---
  const anchor=castle? {x:castle.cx, z:castle.cz} : (fountain || {x:0,z:0});
  const spawn=pickSpawn(roadSegs, anchor.x, anchor.z, bldGrid);

  WORLD={ roads, buildings, waters, rails, parks, landmarks, chimneys, castle, fountain, cen0, trees, treeRows, woods, sports, paved, pois, busStops, busLines, crossings, busStation,
          minX,minZ,maxX,maxZ, roadSegs, roadGrid, bldGrid, riverSegs, riverGrid, spawn, waterAreas, bounds };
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
    const seg={ax:a.x,az:a.z,bx:b.x,bz:b.z,hw:roadHW(r)||3,rank:RANK[r.hw]??5,name:r.name};
    roadSegs.push(seg);
    const steps=Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/20));
    for(let s=0;s<=steps;s++) roadGrid.add(a.x+(b.x-a.x)*s/steps, a.z+(b.z-a.z)*s/steps, seg); }
  const bldGrid=makeGrid(35);
  for(const b of buildings){ b.rad=Math.hypot(8,6)+3; bldGrid.add(b.cx,b.cz,b); }
  const riverSegs=[]; for(const wtr of waters) for(let i=0;i<wtr.pts.length-1;i++){ const a=wtr.pts[i],b=wtr.pts[i+1];
    riverSegs.push({ax:a.x,az:a.z,bx:b.x,bz:b.z,hw:WATER_HW.river}); }
  return { roads,buildings,waters,rails,parks,landmarks, castle:{cx:0,cz:0,s:1,name:'Zámok'}, fountain:null, trees:[], treeRows:[], woods:[], sports:[], paved:[], pois:[], busStops:[], busLines:[], crossings:[],
    minX:-1200,minZ:-900,maxX:1200,maxZ:900, roadSegs,roadGrid,bldGrid,riverSegs, waterAreas:[],
    spawn:{ x:650, z:0, h:Math.PI/2 } };
}

/* ---------------- 4b. terén: DMR 5.0 (ÚGKK SR) ---------------- */
// mriežka výšok (krok 8 m) zo skutočného laserového skenovania; bez nej je svet rovný
const DEM={ ok:false };
const GEOID_N=43.0;   // ≈ výška kvázigeoidu nad elipsoidom pri Leviciach (ETRS89 → m n. m.)
function initDEM(){
  const d=window.LEVICE_DEM; DEM.ok=false;
  if(!d || !WORLD || d.half!==WORLD_HALF || WORLD.minX>-d.half || WORLD.maxX<d.half || WORLD.minZ>-d.half || WORLD.maxZ<d.half) return;
  const raw=atob(d.b64), n=d.n, H=new Float32Array(n*n);
  for(let i=0;i<n*n;i++) H[i]=(raw.charCodeAt(2*i) | raw.charCodeAt(2*i+1)<<8)*d.unit;
  Object.assign(DEM,{ ok:true, n, step:d.step, x0:-d.half, z0:-d.half, H, base:d.base });
}
// terén okolia (LEVICE_REGION_DEM, tools/region_dem.py): mriežka 25 m (gzip → delta uint16), rozbalí sa pri štarte;
// okraj mestského DMR (pás 240 m) sa prelína do terénu okolia – na hranici mesta sú výšky presne ako v okolí (bez švov)
const RDEM={ ok:false };
async function initRegionDEM(){
  const d=window.LEVICE_REGION_DEM; RDEM.ok=false;
  if(!d || !d.b64 || typeof DecompressionStream==='undefined') return;
  try{
    const bin=atob(d.b64), u=new Uint8Array(bin.length); for(let i=0;i<u.length;i++) u[i]=bin.charCodeAt(i);
    const buf=await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    // výšky v hre sú relatívne k DEM.base (ako mestský DMR)
    const D16=new Uint16Array(buf), nx=d.nx, nz=d.nz, H=new Float32Array(nx*nz), b0=d.base-(DEM.ok? DEM.base : 0);
    for(let j=0;j<nz;j++){ let v=0; for(let i=0;i<nx;i++){ v=(v+D16[j*nx+i])&0xffff; H[j*nx+i]=b0+v*d.unit; } }
    Object.assign(RDEM,{ ok:true, nx, nz, step:d.step, x0:d.x0, z0:d.z0, H });
  }catch(e){ console.log('Terén okolia sa nenačítal: '+e.message); return; }
  if(!DEM.ok) return;
  const n=DEM.n, S=DEM.step, BAND=240;
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){
    const x=DEM.x0+i*S, z=DEM.z0+j*S, dd=Math.min(WORLD_HALF-Math.abs(x), WORLD_HALF-Math.abs(z));
    if(dd>=BAND) continue;
    const t=Math.max(0,dd/BAND), w=t*t*(3-2*t);
    DEM.H[j*n+i]=regionH(x,z)*(1-w)+DEM.H[j*n+i]*w;
  }
}
function regionH(x,z){
  const R=RDEM, s=R.step, nx=R.nx, nz=R.nz;
  let fx=(x-R.x0)/s, fz=(z-R.z0)/s;
  fx=fx<0?0:(fx>nx-1.0001?nx-1.0001:fx); fz=fz<0?0:(fz>nz-1.0001?nz-1.0001:fz);
  const i=fx|0, j=fz|0, u=fx-i, v=fz-j, H=R.H, k=j*nx+i;
  const a=H[k], b=H[k+1], c=H[k+nx], d=H[k+nx+1];
  return (u+v<=1) ? a+(b-a)*u+(c-a)*v : d+(c-d)*(1-u)+(b-d)*(1-v);
}
// výška terénu – presne tie isté trojuholníky ako sieť terénu (cesty, auto aj chodci sedia na povrchu)
// v meste DMR 5.0 (8 m), mimo neho terén okolia (25 m)
function groundH(x,z){
  if(RDEM.ok && (x<-WORLD_HALF || x>WORLD_HALF || z<-WORLD_HALF || z>WORLD_HALF)) return regionH(x,z);
  if(!DEM.ok) return RDEM.ok? regionH(x,z) : 0;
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
