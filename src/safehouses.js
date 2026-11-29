'use strict';
// Levice 3D – bezpečné domy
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
    const ring=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({ color:0xffcc00, transparent:true, opacity:.6, side:THREE.DoubleSide, depthWrite:false })); ring.material.userData.glow=true;
    ring.rotation.x=-Math.PI/2; ring.position.set(p.x,y+.12,p.z); scene.add(ring);
    const beam=new THREE.Mesh(beamGeo,new THREE.MeshBasicMaterial({ color:0xffdd44, transparent:true, opacity:.15, side:THREE.DoubleSide, depthWrite:false })); beam.material.userData.glow=true;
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
