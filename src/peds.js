'use strict';
// Levice 3D – chodci, bubliny s hláškami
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
  for(const b of _qb){ if(b.ghost || Math.abs(b.cx-x)>b.rad||Math.abs(b.cz-z)>b.rad) continue; if(pointInPoly(x,z,b.pts) && !(b.bites && rubHole(b,x,z))) return true; }
  return false;
}
// neprekáža budova b vozidlu vo výške y? rovnaké výnimky ako pri aute hráča (physBldCollide): prístrešok, zrazená lampa, strecha alebo pilier pod mostovkou, prekážka nad hlavou, prejazd budovou
function bldPassY(b, x, z, y){
  if(b.canopy || (b.knock && (b.knock.fallen || b.knock._fallDir))) return true;
  if(y>1e8) return b.type==='pier';   // výhľad: piliere sa nepočítajú, domy áno
  if(b.yT!==undefined && y>b.yT-(b.type==='pier'? 1.2 : .2)) return true;
  if(b.yB!==undefined && b.yB>y+2) return true;
  if(b.passages) for(const q of b.passages){ const L=Math.hypot(q.bx-q.ax,q.bz-q.az)||1, ux=(q.bx-q.ax)/L, uz=(q.bz-q.az)/L, t=(x-q.ax)*ux+(z-q.az)*uz, o=(z-q.az)*ux-(x-q.ax)*uz; if(t>-1.5 && t<L+1.5 && Math.abs(o)<q.hw+.4) return true; }
  return false;
}
// to isté ako inBuilding pre vozidlo vo výške y (y = 1e9: výhľad)
function inBuildingY(x,z,y){
  WORLD.bldGrid.query(x,z,_qb);
  for(const b of _qb){ if(b.ghost || Math.abs(b.cx-x)>b.rad || Math.abs(b.cz-z)>b.rad) continue; if(pointInPoly(x,z,b.pts) && !bldPassY(b,x,z,y) && !(b.bites && rubHole(b,x,z))) return true; }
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
// kde je vedľa ulice zmapovaný chodník (streets.js), chodci idú po ňom, nie po trávniku pri obrubníku; prechod medzi nimi je plynulý
function walkToFoot(run,ok){
  const D=run.map(p=>{ const F=stFootNear(p.x-p.nx*.75,p.z-p.nz*.75,p.nx,p.nz); return F.d<1e8? Math.max(0,F.d-.75) : 0; }), n=D.length;
  return run.map((p,i)=>{ let s=0, c=0; for(let k=Math.max(0,i-1);k<=Math.min(n-1,i+1);k++){ s+=D[k]; c++; }
    const o=s/c, x=p.x+p.nx*o, z=p.z+p.nz*o; return o>.05 && ok(x,z,false)? { x, z } : { x:p.x, z:p.z }; });
}
function buildWalkways(){
  WALKS=[]; walkGrid=makeGrid(40); walkEnds=makeGrid(20);
  const W=WORLD, M=25; stFootInit();
  const ok=(x,z,br)=> x>W.minX+M && x<W.maxX-M && z>W.minZ+M && z<W.maxZ-M && !onCarriageway(x,z,.35,br) && (br || !inBuilding(x,z));
  for(const r of W.roads){
    if(!PED_HW.has(r.hw) || r.len<12) continue;
    if(r.rural && !villageRoad(r)) continue;                     // mimo mesta len ulice v dedinách (popri domoch)
    const off=(roadHW(r)||3)+.75;
    for(const side of [1,-1]){
      let run=[];
      const br=!!r.bridge, flush=()=>{ if(run.length>=4) addWalk(br? run : walkToFoot(run,ok), br? r : null, r.rural); run=[]; };
      walkPolyline(offsetLine(r.pts, off*side), WALK_STEP, 0, (x,z,dx,dz)=>{ if(ok(x,z,br) && stMedian(x+dz*side*.75,z-dx*side*.75,-dz*side,dx*side,r)>1e8 && (br || r.rural || !stNoPave(r) || stFootNear(x+dz*side*.75,z-dx*side*.75,-dz*side,dx*side).d<1e8)) run.push({ x, z, nx:-dz*side, nz:dx*side }); else flush(); });
      flush();
    }
  }
  walkZone(ok);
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
  const nearPt=(x,z)=>{ walkGrid.query(x,z,_qw); let bw=null, bi=0, bd=8;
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
// pešia zóna (OSM highway=pedestrian, dlažbu kreslí buildPedestrianZone) nie je medzi cestami: chodí sa po celej šírke v 2–3 pásoch, stromom, stánkom a bazénom sa pás vyhne
function walkZone(ok){
  const D=window.LEVICE_PEDESTRIAN; if(!D) return; const tg=makeGrid(20), q=[]; for(const t of WORLD.trees) if(inCity(t.x,t.z)) tg.add(t.x,t.z,t);
  const free=(x,z)=>ok(x,z,false) && !XMS.solids.some(b=>pointInPoly(x,z,b.pts)) && !tg.query(x,z,q).some(t=>Math.hypot(t.x-x,t.z-z)<.8);      // vianočné stánky v lete nestoja, pásy sú však na celý rok rovnaké
  const corner=(a,X,Z)=>a && [.25,.5,.75].some(k=>inBuilding(a.x+(X-a.x)*k,a.z+(Z-a.z)*k));      // medzi dvoma bodmi trčí roh domu
  for(const [, w, f] of D.l){
    const P=[]; for(let i=0;i<f.length;i+=2) P.push(project(f[i],f[i+1])); if(P.length<2) continue;
    for(const off of w>=7? [-.3*w,0,.3*w] : [-.25*w,.25*w]){
      let run=[]; const flush=()=>{ if(run.length>=4) addWalk(run,null,false).busy=true; run=[]; };
      walkPolyline(offsetLine(P,off),WALK_STEP,0,(x,z,dx,dz)=>{ for(const k of [0,.6,-.6,1.2,-1.2,1.8,-1.8]){ if(Math.abs(off+k)>w/2-.3) continue; const X=x-dz*k, Z=z+dx*k; if(free(X,Z) && !corner(run[run.length-1],X,Z)){ run.push({ x:X, z:Z }); return; } } flush(); });
      flush(); } }
  // cestičky v parkoch (parks.js): po jednej strane tam, po druhej späť
  for(const P of pkaWalks()) for(const off of [-.35,.35]){ let run=[]; const flush=()=>{ if(run.length>=4) addWalk(run,null,false); run=[]; }; walkPolyline(offsetLine(P,off),WALK_STEP,0,(x,z)=>{ if(ok(x,z,false) && !prkIn(x,z)) run.push({ x, z }); else flush(); }); flush(); }
}
function addWalk(pts, deckRoad, rural){
  const w={ id:WALKS.length, pts, links:[[],[]], deck:deckRoad||null, rural:!!rural };
  WALKS.push(w);
  for(let i=0;i<pts.length;i+=3) walkGrid.add(pts[i].x, pts[i].z, w);
  walkGrid.add(pts[pts.length-1].x, pts[pts.length-1].z, w);
  walkEnds.add(pts[0].x, pts[0].z, { w, end:0 });
  walkEnds.add(pts[pts.length-1].x, pts[pts.length-1].z, { w, end:1 }); return w;
}

/* --- vzhľad --- */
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
    dodge:['Dyg more!',          // Pozri, človeče!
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
// dediny okolia (Hronské Kľačany): domáci Slováci – svetlá pleť, bežné farby oblečenia, hovoria po slovensky
const SKIN_VILLAGE=[0xf1c9a5,0xe3b48c,0xf5d5b8,0xecc19c];
let pedIM=null;
function initPeds(){
  const NT=PED_N+PAX_N+CYC_N+COP_N+RES_N+MPR_MIL;   // za chodcami cestujúci na stanici, jazdci na bicykloch, policajti pešo, záchranári a policajti a vojaci iných hráčov
  pedIM={ group:prsCrowdInit(NT) };   // model postavy a kreslenie davu: person.js
  for(let k=0;k<PED_N;k++) PEDS.push({ k, active:false });
  initBubble();
}
/* Móda: chodci nosia voľné hiphopové oblečenie okolo roku 2006, rómsky hovoriaci rómsku módu (časť mladých tiež hiphop, k tomu zlato).
   Pleť s oblečením nesúvisí, vyberá sa zvlášť. Diely sú v prsWear (person.js). */
const HH_TOP=[0xf4f4f2,0xf4f4f2,0x17181c,0x17181c,0xb3171f,0x1c3f8f,0x1f9e86,0x2f7a3c,0xe8862a,0x6b2f8f,0x8d9299,0xe9c21f], HH_PANTS=[0x2c3d63,0x3f5a8c,0x6d8bb5,0x1b1d22,0x1b1d22,0x8b8f96,0x8a7a58,0x4b5138], HH_SHOE=[0xf4f4f2,0xf4f4f2,0xf4f4f2,0xc79a5b,0x1c1d20,0xb3171f];      // biele tenisky, pieskové pracovné topánky
const ROM_TOP=[0xc2182b,0xe0307a,0x7a1fa0,0x1aa39a,0xf2b81c,0x1d4fc0,0xf4f1e8,0x15161a,0x0f8a4a], ROM_HAIR=[0x120e0c,0x1f1611,0x2a1d14,0x4a2f1c], GOLD=0xe6b32e;
const PED_BAGGY={ thigh:'thighB', shin:'shinB' }, PED_WIDE={ upArm:'upArmB' }, PED_HOOD={ upArm:'upArmB', fore:'foreB' };
function pedHiphop(fem, ride, gold){
  const r=Math.random, x=[], top=pick(HH_TOP), hood=r()<(ZIM.on? 1 : fem? .35 : .45), shorts=!hood && r()<.2, tight=fem && !hood && r()<.6;      // tight: úzke tielko k širokým nohaviciam; v zime len mikiny
  const o={ fem, shirt:top, pants:pick(HH_PANTS), shoe:pick(HH_SHOE), short:!hood, bare:shorts, sub:Object.assign({},PED_BAGGY,shorts? { shin:'shin' } : null,hood? PED_HOOD : tight? null : PED_WIDE),
    torso: tight? 'torsoF' : ride? (hood? 'torsoJ' : 'torsoM') : hood? 'torsoH' : 'torsoT', hs: fem? (r()<.6? 'hairL' : 'hairB') : r()<.2? null : r()<.08? 'hairT' : 'hairS' };
  if(shorts){ x.push(['shortB',4,o.pants],['shortB',5,o.pants]); }
  if(o.torso==='torsoT' && r()<.4) x.push(['num'+pick(['06','23','50']),0,top===0xf4f4f2 || top===0xe9c21f? 0xb3171f : 0xf4f4f2]);      // dres s číslom
  else if(r()<(gold? .75 : .35) && (o.torso==='torsoT' || o.torso==='torsoH')) x.push([o.torso==='torsoH'? 'chainH' : 'chain',0,r()<.6 || gold? GOLD : 0xd4d8de]);
  const h=r(); if(hood && !ride && h<.35){ x.push(['hood',1,top]); if(!fem) o.hs=null; } else if(h<(fem? .2 : .62)){ if(r()<.45) x.push(['capB',1,pick(HH_TOP)]); else o.cap=pick(HH_TOP); if(o.hs==='hairT') o.hs='hairS'; }
  if(r()<.22) x.push(['shades',1,pick([0x101114,0x101114,0xf0d018,0xf4f4f2])]);
  if(fem && r()<.6) x.push(['rings',1,GOLD]);
  o.tail=o.torso==='torsoT'; o.ext=x; return o;
}
function pedRom(fem, ride){
  const r=Math.random, x=[], top=pick(ROM_TOP);
  if(r()<(fem? .3 : .4)) return pedHiphop(fem,ride,true);
  if(fem){      // výrazná blúzka, dlhá sukňa s volánom, kruhové náušnice, niekedy šatka
    const o={ fem, shirt:top, pants:pick(ROM_TOP), shoe:0x1c1d20, short:!ZIM.on && r()<.4, torso:'torsoF', hs:r()<.75? 'hairL' : 'hairB', skirt:!ride, skirtK:'skirtL', ext:x };
    o.tights=o.pants;      // spodnička vo farbe sukne: koleno pri kroku nepresvitá
    x.push(['rings',1,GOLD]); if(r()<.3){ x.push(['scarf',1,pick(ROM_TOP)]); o.hs=null; } return o; }
  const vest=r()<.45, o={ fem, shirt:top, pants:pick([0x15161a,0x22252c,0xf0ece0,0x3a2f28]), shoe:pick([0x111111,0xf4f4f2,0x5a3018]), vest: vest? pick([0x15161a,0x3a2f28,0x4a1420]) : top, torso:'torsoM', hs:r()<.2? 'hairT' : 'hairS', ext:x };      // pestrá košeľa, často s vestou
  if(r()<.3){ x.push(['hat',1,pick([0x15161a,0x3a2f28,0xe8e0cc])]); o.hs='hairS'; } if(r()<.3) x.push(['shades',1,pick([0x101114,GOLD])]);
  return o;
}
function colorPed(p){
  const V=p.village, ride=p.ped!==undefined, fem=Math.random()<.5, rom=p.lang==='rom', o= rom? pedRom(fem,ride) : pedHiphop(fem,ride,false);   // cyklista (ped = šliapanie) bez sukne a dlhého trička
  o.skin=pick(V? SKIN_VILLAGE : SKIN); o.hair=pick(rom? ROM_HAIR : HAIR);
  PRS.rec[p.k].L=prsLook(o);
}

/* --- rozmiestnenie --- */
function spawnPed(p, rMin, rMax){
  const zone=pedTarget.zone && Math.random()<pedTarget.zk;
  for(let t=0;t<14;t++){
    if(zone){ const w=pick(pedTarget.zone); if(Math.random()*40<w.pts.length && pedPut(p,w,rMin,rMax)) return true; continue; }      // dlhší pás dostane viac ľudí
    const a=Math.random()*Math.PI*2, r=Math.sqrt(rnd(rMin*rMin, rMax*rMax));
    const x=car.x+Math.cos(a)*r, z=car.z+Math.sin(a)*r;
    if(Math.random() > .3+.7*Math.exp(-Math.hypot(x,z)/800)) continue;   // v centre mesta viac ľudí
    walkGrid.query(x,z,_qw); if(!_qw.length) continue;
    const w=_qw[(Math.random()*_qw.length)|0]; if(!w.busy && pedPut(p,w,rMin,rMax)) return true;
  }
  return false;
}
// chodca postaví na náhodné miesto chodníka w, ak je v správnej vzdialenosti od hráča
function pedPut(p, w, rMin, rMax){
    const i=(Math.random()*w.pts.length)|0, q=w.pts[i], d=Math.hypot(q.x-car.x,q.z-car.z); if(d<rMin*.8 || d>rMax*1.1) return false;
    Object.assign(p,{ active:true, x:q.x, z:q.z, y:0, vy:0, vx:0, vz:0, w, i, dir:Math.random()<.5?1:-1,
      gy:w.deck&&w.deck.deckH? deckAtRoad(w.deck,q.x,q.z) : groundH(q.x,q.z),
      h:Math.random()*7, spd:rnd(1.05,1.55), st:'walk', t:0, ph:Math.random()*7, sw:0, armS:.06, tilt:0, spin:0,
      sc:rnd(.9,1.08), wd:rnd(.9,1.18), react:rnd(2.5,9), careful:Math.random()<.85, talkT:0, village:!inCity(q.x,q.z), shot:false, inj:false });   // shot: zasiahnutý pištoľou (onfoot.js)
    p.lang= p.village? 'sk' : pick(SAY_LANGS);
    colorPed(p);
    return true;
}
// ulica mimo mesta, popri ktorej stoja domy (aspoň tretina bodov má budovu do 35 m)
function villageRoad(r){
  let n=0, hit=0;
  walkPolyline(r.pts, 25, 0, (x,z)=>{ n++; WORLD.bldGrid.query(x,z,_qb);
    if(_qb.some(b=>!b.noRender && Math.hypot(b.cx-x,b.cz-z)<35)) hit++; });
  return n>0 && hit*3>=n;
}
// koľko chodcov má byť okolo auta: podľa dĺžky chodníkov do PED_R (dedina = desatina hustoty mesta), najviac PED_N
const PED_PER_M=18;
function pedTarget(){
  const t=performance.now(); if(pedTarget.at && t-pedTarget.at<1000) return pedTarget.n; pedTarget.at=t;
  let len=0, zl=0; const R2=PED_R*PED_R, Z=pedTarget.zone=[];
  for(const w of WALKS){
    if(!w.bb){ let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9; for(const p of w.pts){ x0=Math.min(x0,p.x); x1=Math.max(x1,p.x); z0=Math.min(z0,p.z); z1=Math.max(z1,p.z); } w.bb=[x0,x1,z0,z1]; }
    const b=w.bb; if(b[1]<car.x-PED_R || b[0]>car.x+PED_R || b[3]<car.z-PED_R || b[2]>car.z+PED_R) continue;
    let k=0; for(const p of w.pts){ const dx=p.x-car.x, dz=p.z-car.z; if(dx*dx+dz*dz<R2) k++; }
    len+=k*WALK_STEP*(w.rural? .1 : 1); if(w.busy && k){ zl+=k*WALK_STEP; Z.push(w); }
  }
  pedTarget.zk=len? Math.min(.5,zl/len) : 0;      // podiel chodcov na pešej zóne; najviac polovica, aby sa nevyprázdnili ulice okolo
  return pedTarget.n=Math.min(PED_N, qual().peds, Math.round(len/PED_PER_M));   // počet podľa kvality obrazu (procesor)
}
function spawnAllPeds(){   // len toľko, koľko patrí k okoliu auta (pedTarget), ostatní sa skryjú
  pedTarget.at=0; const nT=pedTarget();
  PEDS.forEach((p,i)=>{ if(i<nT) spawnPed(p, 6, PED_R); else { p.active=false; if(pedIM) hidePed(p.k); } });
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
  car.vx*=.99; car.vz*=.99;   // náraz do chodca uberie len 1 % rýchlosti (na želanie používateľa)
  thud(Math.min(1,sp/20),'body');
  say(p, pick(SAY[p.lang].hit));
  rescueHurt(p, sp);   // ťažko zranený počká na sanitku (rescue.js)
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
const _e=new THREE.Euler(0,0,0,'YXZ'), _qt=new THREE.Quaternion(),
      _v=new THREE.Vector3(), _sv=new THREE.Vector3();
let spawnBudget=0;
// vzdialený chodec, ktorý len kráča, sa počíta každý 3. snímok s nazbieraným časom (updatePeds)
let PED_TICK=0;
function updatePeds(dt0, live){
  PED_TICK++;
  if(!pedIM) return;
  const sp=Math.hypot(car.vx,car.vz), fx=Math.cos(car.h), fz=Math.sin(car.h);
  spawnBudget=Math.min(spawnBudget+dt0*60, 6);
  const nT=pedTarget();
  for(let pi=0;pi<PEDS.length;pi++){ const p=PEDS[pi];
    if(pi>=nT && p.active && p.st==='walk'){   // nadbytočný (málo chodníkov – dedina): zmizne ďaleko alebo za autom
      const dx=p.x-car.x, dz=p.z-car.z, d=Math.hypot(dx,dz);
      if(d>PED_FAR || (d>90 && dx*fx+dz*fz<0)){ p.active=false; hidePed(p.k); continue; } }
    if(!p.active || Math.hypot(p.x-car.x,p.z-car.z)>PED_FAR){
      if(pi<nT && spawnBudget>=1){ spawnBudget--; if(!spawnPed(p, 150, PED_R)) p.active=false; } else p.active=false;
      if(!p.active){ hidePed(p.k); continue; }
    }
    let mx=0, mz=0, moved=0, dt=dt0;
    if(live){ const ax=p.x-car.x, az=p.z-car.z, al=ax*fx+az*fz;
      dt=p.adt=(p.adt||0)+dt0;
      if((p.st==='walk'||p.st==='idle'||p.st==='cross') && p.y===0 && (PED_TICK+pi)%3 && (al<-45 || ax*ax+az*az>100*100)) continue;
      p.adt=0; }
    if(live){
      // --- auto: zrážka / uhýbanie ---
      const px=p.x-car.x, pz=p.z-car.z;
      if(Math.abs(px)<35 && Math.abs(pz)<35 && p.st!=='fly' && p.st!=='down' && p.st!=='getup'){
        const lx=px*fx+pz*fz, ly=-px*fz+pz*fx;
        const ex=CAR_HL+PED_RAD-Math.abs(lx), ey=CAR_HW+PED_RAD-Math.abs(ly);
        const dyC=car.y-((p.gy===undefined? groundH(p.x,p.z) : p.gy)+p.y);   // auto vo vzduchu nad chodcom (skok) alebo na moste nad ním ho nezrazí
        if(ex>0 && ey>0 && p.y<1.2 && dyC<1.5 && dyC>-2.5){
          // kombajn: chodec pred lištou zmizne v stroji (aj pri pomalej jazde), krv ide zo šneka (cars.js, combineBlood)
          if(CAR.grind && lx>CAR_HL-2.8 && (car.fwd||0)>.3){ CAR.grind(p); p.active=false; hidePed(p.k); addHit(); continue; }
          if(sp>3.2){ knock(p, sp, ly); if(CAR.light) bmxCrash(sp*.5,'chodec'); }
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
            if(p.wait){ p.t+=dt; if(p.st==='cross' && p.lx && sigPedRed(p.lx)){ p.t=0; break; } if(!carThreat(p.tx,p.tz,38) || p.t>9) p.wait=false; else break; }
            tx=p.tx; tz=p.tz; spd*=1.25;
          }else{ const q=p.w.pts[p.i]; tx=q.x; tz=q.z; }
          const dx=tx-p.x, dz=tz-p.z, d=Math.hypot(dx,dz), step=spd*dt;
          if(d<=step){ p.x=tx; p.z=tz; moved=d;
            if(p.st==='cross'){ p.st='walk'; p.w=p.nw; p.i=p.ni; p.dir=p.ndir; }
            else if(p.w.xg && p.w.xg.has(p.i) && (p.lxT<=0 || !p.lxT || p.lx!==p.w.xg.get(p.i)[0].c) && Math.random()<.5){
              const o=pick(p.w.xg.get(p.i)), q=o.w.pts[o.i];          // po zebre na druhú stranu ulice
              Object.assign(p,{ st:'cross', tx:q.x, tz:q.z, nw:o.w, ni:o.i, ndir:Math.random()<.5?1:-1, wait:p.careful||sigPedLive(o.c), t:0, lx:o.c, lxT:25 }); }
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
          if(!inBuilding(nx,nz) && !(typeof waterPedBlocked==='function' && waterPedBlocked(nx,nz))){ p.x=nx; p.z=nz; moved=Math.hypot(p.vx,p.vz)*dt; mx=p.vx; mz=p.vz; }   // pri úteku nie do hlbokej vody
          p.t-=dt; if(p.t<=0){ p.st='idle'; p.t=rnd(.4,1.2); p.h=Math.atan2(car.z-p.z,car.x-p.x); p.after='resnap'; }
          break;
        }
        case 'fly': {
          const nx=p.x+p.vx*dt, nz=p.z+p.vz*dt;
          if(inBuilding(nx,nz)){ p.vx*=-.3; p.vz*=-.3; } else { p.x=nx; p.z=nz; }
          p.h+=p.spin*dt;
          p.tilt+=(-Math.PI/2-p.tilt)*Math.min(1,dt*7);
          if(p.y<=0 && p.vy<=0){ p.st='down'; p.t=p.shot||p.inj? 1e9 : rnd(2,3.2); p.vx*=.4; p.vz*=.4; }   // postrelený a ťažko zranený (rescue.js) ostane ležať, kým ho neodvezie sanitka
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
  updateBubble(dt0);
}
function hidePed(k){ PRS.rec[k].on=false; }
// obálka švihu nôh: pri kroku drží ohyb kolien, po zastavení doznie
function pedStride(p){ return p.ke=Math.max(Math.abs(p.sw),(p.ke||0)*.97); }
function drawPed(p){
  const k=p.k, s=p.sw, R=PRS.rec[k], q=R.q, limp=p.st==='fly'||p.st==='down', flail=(p.st==='fly')? Math.sin(performance.now()/40+k)*.9 : 0, run=p.st==='run', ke=pedStride(p);
  _e.set(p.tilt+(run? .1 : 0), Math.PI/2-p.h, 0); _qt.setFromEuler(_e);
  p.gy=surfaceH(p.x,p.z,p.gy===undefined?groundH(p.x,p.z):p.gy,2.8).h;      // na moste po mostovke, pod mostom po zemi
  if(typeof waterPedY==='function') p.gy=waterPedY(p,p.gy);   // vo vode: hlboko pláva, zrazený leží na hladine
  const kl=(!p.w || !p.w.deck) && p.st!=='fly' && p.st!=='down'? stKerbAt(p.x,p.z,.15).h : 0; p.kl=(p.kl||0)+(kl-(p.kl||0))*.15;   // skutočná výška obrubníka a dlažby pod nohami (streets.js)
  const drop=Math.min(.09,.8*(1-Math.cos(s)))*p.sc;           // rozkročené nohy siahajú nižšie – telo klesne, chodidlá ostanú na zemi
  _v.set(p.x, p.gy+ROAD_Y+p.kl+p.y-drop+.13*Math.abs(Math.sin(p.tilt)), p.z); _sv.set(p.sc*p.wd, p.sc, p.sc);
  R.B.compose(_v,_qt,_sv); R.on=true;
  const c=Math.cos(p.ph||0), bend=run? 1.5 : 1.15;            // koleno sa ohýba nohe, ktorá ide dopredu (sin klesá → cos < 0)
  q.lL=s+flail; q.lR=-s-flail; q.sp=limp? .25 : 0;
  q.kL=limp? .5 : .05+Math.max(0,-c)*ke*bend; q.kR=limp? .25 : .05+Math.max(0,c)*ke*bend;
  q.aL=-s*.8-flail; q.aR=s*.8+flail; q.eL=q.eR= limp? -.3 : run? -1.35 : -.16-ke*.4;
  q.sL=run? .14 : p.armS; q.sR=-q.sL; q.lean=0; q.hx=0;
  q.hy= limp || run? 0 : Math.sin(performance.now()/1900+k*1.7)*(ke>.15? .12 : .4);   // obzerá sa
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
  voxPed(p,text);   // nahrávka k bubline (vox.js)
}
function updateBubble(dt){
  if(!bubble || !bubble.ped) return;
  bubble.t-=dt;
  const p=bubble.ped;
  if(bubble.t<=0 || !p.active){ bubble.sp.visible=false; bubble.ped=null; return; }
  bubble.sp.position.set(p.x, (p.gy===undefined?groundH(p.x,p.z):p.gy)+p.y+(p.st==='down'?1.6:2.9), p.z);
  bubble.sp.material.opacity=Math.min(1,bubble.t*3);
}
