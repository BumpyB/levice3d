'use strict';
/* ---------- tabule začiatku a konca obce (IS 36 / IS 37) na skutočných miestach z OSM (data/city-limits.js) ----------
   Na každom mieste: vpravo pre prichádzajúcich do obce „začiatok“, na druhej strane cesty pre odchádzajúcich „koniec“
   (rovnaká tabuľa s červeným šikmým pásom). Smer do obce = k stredu obce/časti (place z OSM). */
const CITY_SIGNS={ kit:null, tex:new Map(), n:0, entries:[], bannerT:0, last:null };

function citySignH(sub, hu){ return 150+((sub?1:0)+(hu?1:0))*70; }
function citySignCanvas(main, sub, hu, end){
  const W=512, lines=[[main,1]].concat(sub? [[sub,.55]] : [], hu? [[hu,.55]] : []);
  const H=citySignH(sub,hu), cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  const g=cv.getContext('2d');
  g.fillStyle='#fbfbf8'; g.fillRect(0,0,W,H);
  g.strokeStyle='#111'; g.lineWidth=9; g.strokeRect(14,14,W-28,H-28);
  g.fillStyle='#111'; g.textAlign='center'; g.textBaseline='middle';
  let y=lines.length>1? 78 : H/2+3;
  for(const [t,k] of lines){
    let fs=Math.round(92*k); g.font='bold '+fs+'px "DejaVu Sans Condensed", Arial Narrow, Arial, sans-serif';
    while(g.measureText(t).width>W-70 && fs>18){ fs-=2; g.font='bold '+fs+'px "DejaVu Sans Condensed", Arial Narrow, Arial, sans-serif'; }
    g.fillText(t,W/2,y); y+= k===1? 78 : 62;
  }
  if(end){   // koniec obce: červený pás zľava zdola doprava hore
    g.save(); g.strokeStyle='#d0141c'; g.lineWidth=Math.max(30,H*.17); g.lineCap='butt';
    g.beginPath(); g.moveTo(30,H-22); g.lineTo(W-30,22); g.stroke(); g.restore(); }
  return cv;
}
function citySignMat(main, sub, hu, end){
  const key=[main,sub,hu,end?1:0].join('|'); let m=CITY_SIGNS.tex.get(key);
  if(!m){ const cv=citySignCanvas(main,sub,hu,end), t=new THREE.CanvasTexture(cv); t.anisotropy=4;
    m=new THREE.MeshPhongMaterial({ map:t, shininess:20, specular:0x222222, emissive:0xffffff, emissiveMap:t, emissiveIntensity:.4 });   // po pixeloch – v noci sa v reflektoroch rozsvieti; cez deň reflexná fólia (aj v protisvetle čitateľná)
    m.userData.shared=true; m.userData.aspect=cv.height/cv.width; CITY_SIGNS.tex.set(key,m); }
  return m;
}

// maďarský názov len pre obce s oficiálnym dvojjazyčným označením (nariadenie vlády č. 35/2023 Z. z., data/hu-names.js) –
// OSM name:hu majú aj obce, ktoré dvojjazyčné tabule nemajú (napr. Hronské Kľačany)
function officialHuName(obec, cast){
  const H=window.LEVICE_HU_NAMES; if(!H) return '';
  return cast? (H.casti[obec+'|'+cast]||'') : (H.obce[obec]||'');
}
function initCitySigns(){
  const D=window.LEVICE_CITY_LIMITS; if(!D || !D.length) return;
  const sh=o=>{ o.userData.shared=true; return o; };
  CITY_SIGNS.kit={ post:sh(new THREE.CylinderGeometry(.03,.03,1,6)), plate:sh(new THREE.BoxGeometry(1,1,.03)),
    postM:sh(new THREE.MeshLambertMaterial({ color:0x9ea3a6 })), backM:sh(new THREE.MeshLambertMaterial({ color:0x8a8f92 })) };
  const q=[];
  for(const [lat,lon,obec,cast,,clat,clon] of D){
    const hu=officialHuName(obec,cast);
    const p=project(lat,lon), c=project(clat,clon);
    if(p.x<WORLD.minX+5||p.x>WORLD.maxX-5||p.z<WORLD.minZ+5||p.z>WORLD.maxZ-5) continue;
    const nr=nearestRoad(p.x,p.z); if(!nr || nr.d>25) continue;
    const s=nr.seg, L=Math.hypot(s.bx-s.ax,s.bz-s.az); if(L<1e-6) continue;
    let ux=(s.bx-s.ax)/L, uz=(s.bz-s.az)/L;
    if((c.x-nr.x)*ux+(c.z-nr.z)*uz<0){ ux=-ux; uz=-uz; }        // u = smer jazdy do obce
    const rx=-uz, rz=ux, off=(s.hw||3)+1.7;                      // vpravo od smeru jazdy
    const main=cast||obec, sub=cast? obec : '';
    CITY_SIGNS.entries.push({ x:nr.x, z:nr.z, ux, uz, main, sub:[sub,hu].filter(Boolean).join(' · '), prev:null });   // na okno s názvom pri vjazde
    for(const end of [false,true]){
      const sd=end? -1 : 1, x=nr.x+rx*off*sd, z=nr.z+rz*off*sd;
      // tabuľa otočená čelom k vodičovi: začiatok k prichádzajúcim (−u), koniec k odchádzajúcim (+u)
      const fx=end? ux : -ux, fz=end? uz : -uz;
      // nie do inej cesty (križovatka)
      let ok=true; WORLD.roadGrid.query(x,z,q); for(const sg of q){ if(sg===s || sg.road===s.road) continue; if(segClosest(x,z,sg.ax,sg.az,sg.bx,sg.bz).d<(sg.hw||3)+.5){ ok=false; break; } }
      if(!ok) continue;
      const S={ x, z, fx, fz, aspect:citySignH(sub,hu)/512, args:[main,sub,hu,end] }, t=tileAt(x,z);   // textúra vznikne až s dlaždicou (113 plátien = 41 MB)
      if(!t) continue;   // S je aj zraziteľný objekt (knock.js)
      (t.citySigns||(t.citySigns=[])).push(S); CITY_SIGNS.n++;
      // stĺpiky – kolízia ako stĺpik závory
      const w=citySignWidth(S), lx=-fz, lz=fx;
      for(const k of [-1,1]){ const px=x+lx*w*.36*k, pz=z+lz*w*.36*k;
        WORLD.bldGrid.add(px,pz,{ pts:[0,1,2,3].map(i=>({ x:px+Math.cos(i*Math.PI/2)*.12, z:pz+Math.sin(i*Math.PI/2)*.12 })), cx:px, cz:pz, area:.05, levels:0, type:'barrier', noRender:true, id:'csign'+Math.round(px)+'_'+Math.round(pz), rad:1, knock:S, knockKind:'sign' }); }
    }
  }
  console.log('Tabule obcí: '+CITY_SIGNS.n+'');
}
function citySignWidth(S){ return S.aspect>.4? 1.5 : 1.7; }

function buildCitySignsTile(t){
  const L=t.citySigns, K=CITY_SIGNS.kit; if(!L || !L.length || !K) return;
  for(const S of L){
    const gy=groundH(S.x,S.z), w=citySignWidth(S), h=w*S.aspect, mat=citySignMat(...S.args), bottom=1.55;
    const grp=new THREE.Group(); grp.position.set(S.x,gy,S.z); grp.rotation.y=Math.atan2(S.fx,S.fz);   // lokálne +z = čelo tabule
    const top=bottom+h;
    for(const k of [-1,1]){ const p=new THREE.Mesh(K.post,K.postM); p.scale.set(1,top+.05,1); p.position.set(w*.36*k,(top+.05)/2-.05,-.04); p.castShadow=true; grp.add(p); }
    const plate=new THREE.Mesh(K.plate,[K.backM,K.backM,K.backM,K.backM,mat,K.backM]);   // predná strana boxu (+z) = textúra
    plate.scale.set(w,h,1); plate.position.set(0,bottom+h/2,0); plate.castShadow=true; grp.add(plate);
    sceneAdd(grp);
    if(typeof knockRegister==='function') knockRegister(S,'sign',[{ obj:grp }],{ x:S.x, y:gy, z:S.z });   // zraziteľná tabuľa (otáča sa okolo päty = počiatku skupiny)
  }
}

// okno s názvom obce: auto prejde tabuľou „začiatok obce“ smerom do obce (do 20 m od miesta tabule)
// let stíhačkou: obce z OSM (data/places.js, tools/places.py) – bublina pri vlete nad obec (do polomeru podľa druhu miesta),
// znova až po vzdialení (hysterézia); časti Levíc (neighbourhood) sa vynechajú – nad mestom by sa striedali každú chvíľu
const VILLAGE_FLY={ list:null, cur:null };
function villageFlyInit(){
  const D=window.LEVICE_PLACES||[], R={ town:1300, village:650, suburb:500, hamlet:350 }, L=[];
  for(const [lat,lon,name,,kind] of D){ if(!R[kind]) continue; const p=project(lat,lon); L.push({ x:p.x, z:p.z, name, hu:'', kind, r:R[kind] }); }
  for(const P of L) if(P.kind==='suburb'||P.kind==='hamlet'){   // časť obce: pod názvom obec, ku ktorej patrí (najbližšia obec/mesto)
    let best=null, bd=1e9; for(const Q of L) if(Q.kind==='village'||Q.kind==='town'){ const d=Math.hypot(Q.x-P.x,Q.z-P.z)-(Q.kind==='town'? 2000 : 0); if(d<bd){ bd=d; best=Q; } }
    P.parent=best && bd<2500? best.name : ''; }
  for(const P of L) P.hu= P.parent? officialHuName(P.parent,P.name) : officialHuName(P.name,'');
  VILLAGE_FLY.list=L;
}
function villageFlyUpdate(el, C){
  if(!VILLAGE_FLY.list) villageFlyInit();
  let best=null, bk=1e9; for(const P of VILLAGE_FLY.list){ const k=Math.hypot(car.x-P.x,car.z-P.z)/P.r; if(k<bk){ bk=k; best=P; } }   // najbližšie vzhľadom na veľkosť
  const cur=VILLAGE_FLY.cur;
  if(cur && Math.hypot(car.x-cur.x,car.z-cur.z)>cur.r*1.4) VILLAGE_FLY.cur=null;
  if(best && bk<1 && best!==VILLAGE_FLY.cur && (!VILLAGE_FLY.cur || bk<Math.hypot(car.x-VILLAGE_FLY.cur.x,car.z-VILLAGE_FLY.cur.z)/VILLAGE_FLY.cur.r*.7)){
    VILLAGE_FLY.cur=best;
    el.firstChild.textContent=best.name; el.lastChild.textContent=[best.parent,best.hu].filter(Boolean).join(' · ');
    el.classList.add('show'); C.bannerT=3.2; }
}
function updateVillageBanner(dt){
  const C=CITY_SIGNS, el=document.getElementById('villageBanner'); if(!el) return;
  if(state==='drive' && typeof JET!=='undefined' && JET.on && !(typeof BOOM!=='undefined' && BOOM.on) && JET.crashT<=0 && !JET.ground) villageFlyUpdate(el, C);
  else if(typeof JET!=='undefined' && JET.on) VILLAGE_FLY.cur=null;   // na dráhe / po havárii: pri ďalšom vzlete znova od začiatku
  if(state==='drive' && !(typeof JET!=='undefined' && JET.on)){
    for(const E of C.entries){
      const dx=car.x-E.x, dz=car.z-E.z; if(Math.abs(dx)>60 || Math.abs(dz)>60){ E.prev=null; continue; }
      const a=dx*E.ux+dz*E.uz, side=Math.abs(-dx*E.uz+dz*E.ux);
      if(E.prev!==null && E.prev<0 && a>=0 && side<20 && C.last!==E){
        el.firstChild.textContent=E.main; el.lastChild.textContent=E.sub; el.classList.add('show'); C.bannerT=3.2; C.last=E; }
      E.prev=a; }
  }
  if(C.bannerT>0){ C.bannerT-=dt; if(C.bannerT<=0) el.classList.remove('show'); }
  if(C.last && Math.hypot(car.x-C.last.x,car.z-C.last.z)>150) C.last=null;   // tou istou tabuľou znova až po odjazde
}
