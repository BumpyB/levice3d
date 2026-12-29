'use strict';
// Levice 3D – skokové výzvy: meranie skokov z vyvýšených priecestí (rail-humps.js) a ostrovov kruhových objazdov (roundabouts.js).
// Skok začína a končí v updateCarMesh (main.js): jumpStart pri odlepení od zeme, jumpLand pri dopade. Počíta sa vodorovná dĺžka.
// Rekordy (dĺžka, čas vo vzduchu, vozidlo) ostávajú v localStorage pod kľúčom levice-jumps.
// J = zoznam výziev s rekordmi; kliknutie na výzvu postaví auto na rozbeh. Hranice medailí (m) sú herný odhad podľa merania skokov:
// priecestie pri 100 / 150 / 200 / 250 km/h ≈ 20 / 44 / 75 / 110 m.
const JUMP_MEDAL={ xc:[25,50,80], rb:[15,30,50] };
// [kľúč záznamu – nemeniť, názov, druh: xc priecestie / rb kruhový objazd, lat, lon]
const JUMP_LIST=[
  ['kukucina','Levice – M. Kukučína','xc',48.215344,18.589803],
  ['jurska','Levice – Jurská cesta','xc',48.195279,18.591755],
  ['rb-levice1','Levice – veľký objazd','rb',48.2151799,18.593897],
  ['rb-levice2','Levice – západný objazd','rb',48.2124685,18.5864174],
  ['rb-gena','Géňa – objazd','rb',48.1834866,18.6149149],
  ['klacany','Hronské Kľačany','xc',48.247196,18.582121],
  ['dolnasec','Dolná Seč','xc',48.173077,18.569185],
  ['hornasec','Horná Seč','xc',48.199501,18.558816],
  ['kalna','Kalná nad Hronom','xc',48.205383,18.505994],
  ['tlmace','Tlmače – Továrenská','xc',48.290509,18.540701],
  ['tlmace2','Tlmače – hlavná cesta','xc',48.300506,18.531758],
  ['lok','Lok','xc',48.186826,18.473231],
  ['pial','Horný Pial','xc',48.159275,18.450940],
  ['hradok','Tekovský Hrádok','xc',48.161530,18.554540] ];   // Tekovské Lužany a Beša majú priecestie až na hranici mapy
const JUMP={ spots:null, rec:{}, cur:null, open:false, hintT:0, hint:null, card:0, boards:null, el:null, live:null };

function jumpInit(){   // po xcInit a rbInit; výzva bez priecestia / ostrova v dátach sa vynechá
  if(JUMP.spots) return;
  try{ const r=JSON.parse(localStorage.getItem('levice-jumps')||'{}'); if(r && typeof r==='object') JUMP.rec=r; }catch(e){}
  JUMP.spots=[];
  for(const [key,name,kind,la,lo] of JUMP_LIST){ const p=project(la,lo); let O=null, bd=60;
    for(const o of kind==='xc'? XCH.list : RB){ const d=Math.hypot(o.x-p.x,o.z-p.z); if(d<bd){ bd=d; O=o; } }
    if(O) JUMP.spots.push({ key, name, kind, x:O.x, z:O.z, O, r:kind==='xc'? Math.max(-O.s0,O.s1)+6 : O.Ri+6 }); }
}
function jumpSave(){ try{ localStorage.setItem('levice-jumps',JSON.stringify(JUMP.rec)); }catch(e){} }
function jumpMedal(S,d){ const M=JUMP_MEDAL[S.kind]; return d>=M[2]? 3 : d>=M[1]? 2 : d>=M[0]? 1 : 0; }
function jumpBest(S){ const r=JUMP.rec[S.key]; return r && isFinite(r.d)? r.d : 0; }
function jumpFmt(d){ return d.toFixed(1).replace('.',',')+' m'; }
function jumpSpotAt(x,z){ for(const S of JUMP.spots||[]) if(Math.hypot(x-S.x,z-S.z)<S.r) return S; return null; }

/* ---------- meranie ---------- */
function jumpStart(){ JUMP.cur={ x:car.x, z:car.z, t:0, S:jumpSpotAt(car.x,car.z), kmh:Math.hypot(car.vx,car.vz)*3.6 }; }
function jumpCancel(){ JUMP.cur=null; if(JUMP.live) JUMP.live.classList.remove('on'); }   // presun auta (R, zatknutie, menu) nie je skok
function jumpLand(){
  const C=JUMP.cur; jumpCancel(); if(!C || state!=='drive') return;
  const d=Math.hypot(car.x-C.x,car.z-C.z), S=C.S; if(d<8) return;   // malé poskočenie
  const t=C.t.toFixed(1).replace('.',',')+' s', sp=Math.round(C.kmh)+' km/h';
  if(!S){ showMsg('Skok '+jumpFmt(d)+' · '+t,1800); return; }
  const old=jumpBest(S), m=jumpMedal(S,d), m0=jumpMedal(S,old), rec=d>old+.05;
  if(rec){ JUMP.rec[S.key]={ d:+d.toFixed(1), t:+C.t.toFixed(2), car:(CAR_MODELS[carKey]||CAR.phys||{}).name||'' }; jumpSave(); }
  const M=JUMP_MEDAL[S.kind], next= m<3? 'na '+['bronz','striebro','zlato'][m]+' treba '+M[m]+' m' : 'najvyššia medaila';
  jumpCard('<div class="jc-t">'+S.name+'</div><div class="jc-d">'+uiMedal(m)+jumpFmt(d)+'</div><div class="jc-r">'+t+' · '+sp+'</div>'+
    '<div class="jc-r">'+(rec? (old? 'Nový rekord (predtým '+jumpFmt(old)+')' : 'Prvý zápis') : 'rekord '+jumpFmt(old))+' · '+next+'</div>');
  if(m>m0){ raceBeep(660,.12); setTimeout(()=>raceBeep(880,.12),130); setTimeout(()=>raceBeep(1175,.4),260); }
  else if(rec) raceBeep(880,.25);
}
function jumpEl(id){ const el=document.createElement('div'); el.id=id; document.getElementById('hud').appendChild(el); return el; }
function jumpCard(h){ const el=JUMP.el||(JUMP.el=jumpEl('jumpCard')); el.innerHTML=h; el.classList.add('on'); JUMP.card=4.5; }
function updateJumps(dt){   // každú snímku z loop()
  if(!JUMP.spots) return;
  if(JUMP.card>0 && state!=='paused'){ JUMP.card-=dt; if(JUMP.card<=0 || state==='menu') JUMP.el.classList.remove('on'); }
  const drv=state==='drive' && !JET.on && !FOOT.on && !(CAR.phys && (CAR.phys.heli || CAR.phys.train)), C=JUMP.cur;
  if(C && !drv && state!=='paused') jumpCancel();
  else if(C && drv){ C.t+=dt; if(C.t>.3){ const el=JUMP.live||(JUMP.live=jumpEl('jumpLive')); el.textContent=''+Math.round(Math.hypot(car.x-C.x,car.z-C.z))+' m'; el.classList.add('on'); } }
  JUMP.hintT-=dt; if(JUMP.hintT>0) return; JUMP.hintT=.4;
  jumpBoards();
  // upozornenie na výzvu pred autom (raz, kým sa nevzdiali)
  let N=null, nd=260; for(const S of JUMP.spots){ const d=Math.hypot(S.x-car.x,S.z-car.z); if(d<nd){ nd=d; N=S; } }
  if(!N){ JUMP.hint=null; return; }
  const busy=STO.on || POLICE.on || RACE.phase==='count' || RACE.phase==='run';
  if(drv && !busy && N!==JUMP.hint && Math.hypot(car.vx,car.vz)>8 && ((N.x-car.x)*car.vx+(N.z-car.z)*car.vz)>0){ JUMP.hint=N; const b=jumpBest(N), m=jumpMedal(N,b);
    showMsg('Skoková výzva: '+N.name+(b? ' · rekord '+jumpFmt(b)+(m? ', '+UI_MEDAL[m] : '') : '')+(m<3? ' · '+UI_MEDAL[m+1]+' od '+JUMP_MEDAL[N.kind][m]+' m' : ''),2600); }
}

/* ---------- tabule: 40 m pred priecestím pri ceste, pri objazde v strede ostrova ---------- */
function jumpBoards(){
  if(!JUMP.boards){ JUMP.boards=[];
    const tex=new THREE.CanvasTexture(texCanvas(256,128,g=>{ g.fillStyle='#ffd23f'; g.fillRect(0,0,256,128); g.strokeStyle='#111'; g.lineWidth=8; g.strokeRect(6,6,244,116);
      g.fillStyle='#111'; g.font='900 62px Segoe UI, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('SKOK',150,68);
      g.beginPath(); g.moveTo(20,96); g.lineTo(58,34); g.lineTo(66,96); g.closePath(); g.fill(); }));
    const face=new THREE.MeshLambertMaterial({ map:tex }), back=new THREE.MeshLambertMaterial({ color:0x8d9398 }), postG=new THREE.CylinderGeometry(.05,.05,2.2,6), plG=new THREE.BoxGeometry(1.7,.85,.05);
    for(const m of [face,back]) m.userData.shared=true;
    const put=(x,z,h)=>{ const g=new THREE.Group(), p=new THREE.Mesh(postG,back), b=new THREE.Mesh(plG,[back,back,back,back,face,back]);   // lícom proti autu idúcemu smerom h
      p.position.y=1.1; b.position.y=2.1; b.castShadow=p.castShadow=true; g.add(p,b); g.position.set(x,groundH(x,z),z); g.rotation.y=-Math.PI/2-h; g.visible=false; scene.add(g); JUMP.boards.push(g); };
    for(const S of JUMP.spots){ if(S.kind==='rb'){ for(const a of [0,Math.PI]) put(S.x+Math.cos(a)*.3,S.z+Math.sin(a)*.3,a); continue; }   // stred ostrova
      for(const dir of [1,-1]){ const P=jumpAlong(S.O.road,-40*dir), h=P.h+(dir<0? Math.PI : 0);
        for(const off of [S.O.hw+1.6, S.O.hw+2.6, -(S.O.hw+1.6)]){ const x=P.x-Math.sin(h)*off, z=P.z+Math.cos(h)*off; if(inBuilding(x,z) || onCarriageway(x,z,.4)) continue; put(x,z,h); break; } } } }
  for(const b of JUMP.boards) b.visible=Math.hypot(b.position.x-car.x,b.position.z-car.z)<(JET.on? 0 : 450);
}
function jumpAlong(C,s){ let i=1; while(i<C.length-1 && C[i].s<s) i++; const a=C[i-1], b=C[i], t=Math.max(0,Math.min(1,(s-a.s)/((b.s-a.s)||1))); return { x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t, h:Math.atan2(b.z-a.z,b.x-a.x) }; }

/* ---------- rozbeh: najdlhší rovný úsek cesty pred skokom ---------- */
function jumpRunup(S){
  if(S.run) return S.run; let best=null;
  const tryRoad=(L,i,x,z,max)=>{ const C=xcChain(L,i,x,z,max,WORLD.roads), k0=C.findIndex(q=>q.s===0);
    for(const d of [1,-1]){ let k=k0, h0=null, s=0;                       // od skoku späť, kým sa cesta neodkloní o viac ako ~35° (na ďalší bod najviac 20°)
      while(C[k+d]){ const a=C[k], b=C[k+d], h=Math.atan2(a.z-b.z,a.x-b.x), l=Math.hypot(b.x-a.x,b.z-a.z); if(l<.5){ k+=d; continue; }
        if(WORLD.bounds && !pointInPoly(b.x+(b.x-a.x)/l*30,b.z+(b.z-a.z)/l*30,WORLD.bounds)) break;   // za hranicou mapy sa jazdiť nedá
        if(h0===null) h0=h; if(Math.abs(angWrap(h-h0))>.6) break; s+=l; k+=d; if(s>=max) break; }
      if(!best || s>best.len){ const a=C[k], b=C[k-d]||a; best={ len:s, x:a.x, z:a.z, h:Math.atan2(b.z-a.z,b.x-a.x) }; } } };
  if(S.kind==='xc'){ let bi=null, bd=1e9; for(const r of WORLD.roads) for(let i=1;i<r.pts.length;i++){ if(r.bridge || r.hw==='track') continue; const d=pointSegDist(S.x,S.z,r.pts[i-1].x,r.pts[i-1].z,r.pts[i].x,r.pts[i].z); if(d<bd){ bd=d; bi=[r,i-1]; } }
    if(bi) tryRoad(bi[0],bi[1],S.x,S.z,700); }
  else {   // objazd: príjazdové cesty končia na okruhu, rozbeh mieri na stred ostrova
    for(const r of WORLD.roads){ if((RANK[r.hw]??9)>6 || r.bridge) continue; const n=r.pts.length;
      for(const e of [0,n-1]){ const p=r.pts[e], d=Math.hypot(p.x-S.x,p.z-S.z); if(d>S.O.Ri+14) continue;
        const q=r.pts[e? n-2 : 1]; if(!q || Math.hypot(q.x-S.x,q.z-S.z)<d+3) continue;                        // úsek samotného okruhu
        const al=Math.abs(angWrap(Math.atan2(p.z-q.z,p.x-q.x)-Math.atan2(S.z-p.z,S.x-p.x))); if(al>.7) continue;
        const B=best; best=null; tryRoad(r,e? n-2 : 0,p.x,p.z,500); if(B && (!best || B.len>=best.len)) best=B; } } }
  return S.run=best && best.len>40? best : null;
}
function jumpGo(S){
  jumpPanel(false);
  if(POLICE.on){ showMsg('Počas naháňačky sa presunúť nedá',1800); return; }
  if(RACE.phase==='count' || RACE.phase==='run'){ showMsg('Najprv dokonči alebo vzdaj preteky',1800); return; }
  if(FOOT.on || JET.on){ showMsg('Najprv nastúp do auta',1600); return; }
  const R=jumpRunup(S); if(!R){ showMsg('K tejto výzve sa treba dopraviť po ceste',2200); return; }
  placeCar(R.x,R.z,R.h); car.y=surfaceH(car.x,car.z,groundH(car.x,car.z)).h; look.yaw=look.pitch=0; JUMP.hint=S;
  showMsg(''+S.name+' – '+Math.round(R.len/10)*10+' m rozbeh, '+(S.kind==='xc'? 'skáče sa na priecestí' : 'skáče sa cez ostrov objazdu'),3600);
}

/* ---------- zoznam (J) ---------- */
function jumpPanel(on){
  if(on===JUMP.open) return;
  if(on){ if(state!=='drive' || JET.on || FOOT.on || !JUMP.spots) return; if(!mpNoPause()) state='paused'; hornOff(); for(const k in keys) keys[k]=false; TOUCH.up=TOUCH.down=false; TOUCH.steer=0; }
  else if(state==='paused'){ state='drive'; if(audio.ctx && audio.ctx.state==='suspended') audio.ctx.resume(); }
  JUMP.open=on; document.body.classList.toggle('jumpOpen',on);
  let el=document.getElementById('jumpPanel');
  if(!el){ el=document.createElement('div'); el.id='jumpPanel'; document.body.appendChild(el);
    el.addEventListener('click',e=>{ const r=e.target.closest('[data-k]'); if(r){ const S=JUMP.spots.find(s=>s.key===r.dataset.k); if(S) jumpGo(S); } else if(e.target.closest('.jp-x')) jumpPanel(false); }); }
  el.classList.toggle('on',on); if(!on) return;
  const n=[0,0,0,0]; for(const S of JUMP.spots) n[jumpMedal(S,jumpBest(S))]++;
  el.innerHTML='<button type="button" class="jp-x" aria-label="Zavrieť">'+uiIcon('close')+'</button><h2>Skokové výzvy</h2><p>'+uiMedal(3)+n[3]+' &nbsp;'+uiMedal(2)+n[2]+' &nbsp;'+uiMedal(1)+n[1]+' &nbsp;z '+JUMP.spots.length+' výziev. Vyber výzvu a auto sa postaví na rozbeh.</p><div class="jp-l">'+
    JUMP.spots.map(S=>{ const r=JUMP.rec[S.key], b=jumpBest(S), m=jumpMedal(S,b), M=JUMP_MEDAL[S.kind];
      return '<button type="button" class="jp-r" data-k="'+S.key+'"><i>'+uiMedal(m)+'</i><span><b>'+S.name+'</b><small>'+(S.kind==='xc'? 'priecestie' : 'kruhový objazd')+' · medaily '+M.join(' / ')+' m</small></span>'+
        '<em>'+(b? jumpFmt(b)+'<small>'+String(r.car||'').replace(/[<&]/g,'')+'</small>' : '–')+'</em></button>'; }).join('')+'</div>';
}
function jumpKey(e){ if(/^(KeyJ|Escape|KeyP|KeyH)$/.test(e.code) && !e.repeat){ e.preventDefault(); jumpPanel(false); } }   // otvorený zoznam berie klávesy (main.js)

/* ---------- značky na mapách (kontext posunutý na auto; s = px/m, rot = otočenie mapy) ---------- */
function jumpMapDraw(g,s,rot,R){
  for(const S of JUMP.spots||[]){ const x=(S.x-car.x)*s, z=(S.z-car.z)*s; if(x*x+z*z>R*R) continue; const m=jumpMedal(S,jumpBest(S));
    g.save(); g.translate(x,z); g.rotate(-rot); g.fillStyle=['#ffffff','#cd7f32','#cfd6dd','#ffc400'][m]; g.strokeStyle='#14202e'; g.lineWidth=1.5;
    g.beginPath(); g.moveTo(0,-7); g.lineTo(6.5,5); g.lineTo(-6.5,5); g.closePath(); g.fill(); g.stroke(); g.restore(); }
}
