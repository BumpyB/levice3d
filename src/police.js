'use strict';
// Levice 3D – polícia: graf ciest, trasy, zatknutie, hudba naháňačky
/* ---------------- 7c. polícia: po 5 zrazených chodcoch naháňa hráča (vrtuľník po ďalších 5) ---------------- */
// Felicie hľadajú cestu po cestnej sieti (A* nad bodmi ciest z OSM), zblízka idú priamo na hráča.
// Počas naháňačky pribudne každých 10 s ďalšie auto (najviac 5) – `POLICE.units`, každé má vlastnú trasu a model.
// Zatknutie: ktorékoľvek auto je do 10 m (aj za jazdy) spolu 2,5 s. Útek: všetky sú ďalej ako 450 m 6 s.
// Hliadky mimo výhľadu hráča nenarážajú do budov, idú rýchlejšie, zaseknuté sa objavia znova za hráčom
// a zaostávajúce (> 300 m) sa po svojej trase dotiahnu na ~170 m.
// x, z, h, parkT = odstavená Felicia po prepustení (model jednotky 0)
const POLICE={ on:false, next:5, start:5, units:[], left:[], addT:0, MAX:3, EVERY:20, pool:[], x:0, z:0, y:0, h:0, caughtT:0, lostT:0, parkT:0, siren:null };
let ROADG=null;
// filter (voliteľný) = ktoré cesty patria do grafu; vtedy sa graf len vráti (ROADG ostáva celý)
// oneway (voliteľný) = r → 1 jednosmerne v smere bodov, −1 proti, 0 obojsmerne (len pre trasy autobusov)
function buildRoadGraph(filter, oneway){
  const idx=new Map(), X=[], Z=[], adj=[], RS=filter? WORLD.roads.filter(filter) : WORLD.roads, inG=filter? new Set(RS) : null;
  const id=p=>{ const k=Math.round(p.x*2)+','+Math.round(p.z*2); let i=idx.get(k);
    if(i===undefined){ i=X.length; idx.set(k,i); X.push(p.x); Z.push(p.z); adj.push([]); } return i; };
  const link=(a,b)=>{ if(a===b) return; const d=Math.hypot(X[a]-X[b],Z[a]-Z[b]); adj[a].push(b,d); adj[b].push(a,d); };
  const arc=(a,b)=>{ if(a===b) return; adj[a].push(b,Math.hypot(X[a]-X[b],Z[a]-Z[b])); };
  for(const r of RS){ let prev=-1; const ow=oneway? oneway(r) : 0;
    for(const p of r.pts){ const i=id(p); if(prev>=0){ if(ow>0) arc(prev,i); else if(ow<0) arc(i,prev); else link(prev,i); } prev=i; } }
  // križovatky bez spoločného bodu (zjednodušené OSM línie): koniec cesty do 8 m, vnútorný bod do 2 m
  // sa pripojí na najbližší úsek inej cesty cez nový uzol v mieste priemetu
  const segs=[];
  for(const r of RS) r.pts.forEach((p,k)=>{ const end=k===0||k===r.pts.length-1;
    const out=[]; WORLD.roadGrid.query(p.x,p.z,out); let best=null, bd=end? 8 : 2;
    const owR=oneway? oneway(r) : 0, p0=k>0? r.pts[k-1] : p, p1=k>0? p : r.pts[1];
    for(const sg of out){ if(sg.road===r || (inG && !inG.has(sg.road))) continue;
      const d=pointSegDist(p.x,p.z,sg.ax,sg.az,sg.bx,sg.bz), owS=owR && d>2? oneway(sg.road) : 0;
      if(owS){ const ux=(p1.x-p0.x)*owR, uz=(p1.z-p0.z)*owR, sl=Math.hypot(sg.bx-sg.ax,sg.bz-sg.az)||1;   // protismerný pás delenej cesty bokom – nie otočka cez stred
        if((ux*(sg.bx-sg.ax)+uz*(sg.bz-sg.az))*owS/((Math.hypot(ux,uz)||1)*sl)<-.8) continue; }
      if(d<bd){ bd=d; best=sg; } }
    if(best) segs.push([p,best,owR? owR*(k===0? -1 : k===r.pts.length-1? 1 : 0) : 0]); });   // +1 = koniec jednosmerky (len von), −1 = začiatok (len dnu)
  for(const [p,sg,io] of segs){
    const i=id(p), a=id({x:sg.ax,z:sg.az}), b=id({x:sg.bx,z:sg.bz}), c=segClosest(p.x,p.z,sg.ax,sg.az,sg.bx,sg.bz);
    const q=id({x:c.x,z:c.z}), ow=oneway? oneway(sg.road) : 0; if(io>0) arc(i,q); else if(io<0) arc(q,i); else link(i,q);
    if(ow>0){ arc(a,q); arc(q,b); } else if(ow<0){ arc(b,q); arc(q,a); } else { link(q,a); link(q,b); } }   // na jednosmernom úseku len v smere jazdy
  const grid=makeGrid(50); for(let i=0;i<X.length;i++) grid.add(X[i],Z[i],i);
  const G={ X, Z, adj, grid }; if(!filter) ROADG=G; return G;
}
function nearestNode(x,z,G=ROADG){
  const out=[]; G.grid.query(x,z,out); let best=-1, bd=1e18;
  const scan=list=>{ for(const i of list){ const d=(G.X[i]-x)**2+(G.Z[i]-z)**2; if(d<bd){ bd=d; best=i; } } };
  scan(out); if(best<0) scan(G.X.keys()); return best;
}
function roadPath(a,b,G=ROADG,maxIt=40000){   // A* po grafe (ciest, alebo iný graf v rovnakom tvare) → zoznam uzlov
  const n=G.X.length, g=new Float64Array(n).fill(Infinity), came=new Int32Array(n).fill(-1), done=new Uint8Array(n);
  const hp=[], hf=[], h=i=>Math.hypot(G.X[i]-G.X[b],G.Z[i]-G.Z[b]);
  const push=(i,f)=>{ hp.push(i); hf.push(f); let k=hp.length-1; while(k>0){ const q=(k-1)>>1; if(hf[q]<=hf[k]) break; [hp[q],hp[k]]=[hp[k],hp[q]]; [hf[q],hf[k]]=[hf[k],hf[q]]; k=q; } };
  const pop=()=>{ const top=hp[0], li=hp.pop(), lf=hf.pop(); if(hp.length){ hp[0]=li; hf[0]=lf; let k=0;
      for(;;){ const l=2*k+1, r=l+1; let m=k; if(l<hp.length&&hf[l]<hf[m]) m=l; if(r<hp.length&&hf[r]<hf[m]) m=r; if(m===k) break; [hp[m],hp[k]]=[hp[k],hp[m]]; [hf[m],hf[k]]=[hf[k],hf[m]]; k=m; } }
    return top; };
  g[a]=0; push(a,h(a)); let it=0;
  while(hp.length && it++<maxIt){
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
// jedna scéna cez celú obrazovku (zatknutie, smrť pešo, výbuch benzínky); ťuknutie, medzerník alebo Enter ju preskočí
function arrestScene(cls, b, t, ms){
  const el=document.getElementById('arrest');
  return new Promise(res=>{ el.className='on '+cls; el.querySelector('.big').textContent=b; el.querySelector('.txt').innerHTML=t;
    let done=false; const fin=()=>{ if(done) return; done=true; clearTimeout(to); el.removeEventListener('pointerdown',fin); window.removeEventListener('keydown',kf); res(); };
    const kf=e=>{ if(e.code==='Space'||e.code==='Enter') fin(); };
    const to=setTimeout(fin,ms); setTimeout(()=>{ if(done) return; el.addEventListener('pointerdown',fin); window.addEventListener('keydown',kf); },400); });
}
async function arrestSequence(){
  if(arrestBusy) return; arrestBusy=true;
  const P=POLICE, n=hits; sirenStop(); P.on=false; hidePoliceUnits(); removeHelicopter(); document.getElementById('chase').classList.remove('on');
  state='arrest'; car.vx=car.vz=0; keys.ArrowUp=keys.KeyW=false; TOUCH.up=TOUCH.down=false; TOUCH.steer=0; hornOff();
  arrestMusicStart();
  const el=document.getElementById('arrest');
  if(P.phantom){   // náraz do Rolls-Royce Phantom: prefackajú ťa tak, že sa preberieš v nemocnici
    P.phantom=false; P.MAX=3;
    await arrestScene('s1','🚔 ZATKNUTÝ!', 'Narazil si do <b>Rolls-Royce Phantom</b>.<br>Majiteľ už volal svojim známym na polícii…', 3200);
    slapSound(); setTimeout(slapSound,260); setTimeout(slapSound,520);
    await arrestScene('s2','👋👋👋 PLESK! PLESK! PLESK!', 'Policajti a šofér Phantomu ti vylepili toľko faciek,<br>že sa ti zatmelo pred očami…', 3600);
    phantomHospitalRelease();
    await arrestScene('s3','🏥 Nemocnica Levice', 'Prebral si sa pred <b>nemocnicou</b> s obviazanou hlavou.<br>Počítadlo zrazených chodcov je vynulované. Phantomy obchádzaj!', 3800);
    el.className=''; state='drive'; arrestBusy=false; arrestMusicStop();
    showMsg('🚗 Jazdíme ďalej – od nemocnice', 2500); return;
  }
  await arrestScene('s1','🚔 ZATKNUTÝ!', 'Polícia ťa zadržala za zrazenie <b>'+n+'</b> chodcov.<br>Ruky na kapotu!', 3200);
  slapSound();
  await arrestScene('s2','👋 PLESK!', 'Pani podporučíčka ti na stanici vylepila poriadnu facku.<br><i>„Aby si si to zapamätal!“</i>', 3400);
  releaseAtChurch();
  await arrestScene('s3','⛪ Prepustený', 'Pustili ťa pred policajnou stanicou na <b>ulici Sv. Michala</b> pri kostole.<br>Počítadlo zrazených chodcov je vynulované. Jazdi opatrne!', 3600);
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
