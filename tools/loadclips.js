// Zábery z hry na načítavaciu obrazovku → media/nacitanie.mp4 (leto) a s premennou SEZONA=zima media/nacitanie-zima.mp4 (prehráva ich src/load-video.js).
// Spustí hru v režime vývojára (?dev), v každej scéne vedie kameru a stroje po snímkach s pevným krokom 1/30 s a snímky pošle do ffmpeg.
// Klipy idú za sebou po 4,5 s s prelínaním 0,5 s; koniec videa sa prelína do začiatku, takže slučka je plynulá.
//
//   PLAYWRIGHT=/cesta/k/node_modules/playwright node tools/loadclips.js nahlad [scéna…]   → 3 snímky z každej scény (na kontrolu)
//   PLAYWRIGHT=… node tools/loadclips.js nahraj [scéna…]                                  → klipy (bez prelínania) do pracovného priečinka
//   node tools/loadclips.js pripoj drift trhy                                             → klipy pripojí na koniec hotového videa bez zmeny ostatných
//        (keď pôvodné klipy už nie sú; po každom pripojení treba pridať scénu aj do ORDER a LV.order, druhý raz tie isté nepripájať)
//   node tools/loadclips.js vymen klacany                                                → v hotovom videu vymení jeden klip, ostatné ostanú bez zmeny
//        (treba nahrať aj susedné scény kvôli prelínaniu: nahraj vybuch klacany letisko); výsledok je nacitanie-nove.mp4 v pracovnom priečinku
//   node tools/loadclips.js spoj                                                          → z klipov media/nacitanie.mp4
//        (VSTUP=/cesta/video.mp4 pripája k inému videu než k tomu v media/)
// Pracovný priečinok: /tmp/levice/zab (premenná ZAB), zimné klipy majú v názve „zima-“. Poradie scén musí sedieť s LV.orders v src/load-video.js.
const path=require('path'), fs=require('fs'), { spawn, execFileSync }=require('child_process');
const ROOT=path.dirname(__dirname), OUT=process.env.ZAB||'/tmp/levice/zab', FPS=30, SLOT=4.5, FADE=.5, N=Math.round((SLOT+FADE)*FPS);
const ORDERS={ leto:['mochovce','nahanacka','benadik','zatva','levice','vybuch','klacany','letisko','namestie','siklos','ses','deska','mochnoc','sidlisko','drift'],
  zima:['mochovce','nahanacka','benadik','kombajn','levice','vybuch','klacany','letisko','trhy','siklos','ses','deska','mochnoc','sidlisko','drift'] };
const SEZ=process.env.SEZONA==='zima'? 'zima' : 'leto', ORDER=ORDERS[SEZ], PRE=SEZ==='zima'? 'zima-' : '', VIDEO=ROOT+'/media/nacitanie'+(SEZ==='zima'? '-zima' : '')+'.mp4';
const [,, mode='nahlad', ...pick]=process.argv, names=pick.length? pick : ORDER;
fs.mkdirSync(OUT,{ recursive:true });

// ---- beží v stránke ----
function inPage(){
  const DT=1/30, W={ sq0:30, ka0:62, ka1:28 }; let VT=performance.now();
  window.requestAnimationFrame=()=>0; performance.now=()=>VT;       // hru krokuje nahrávač
  DEV.panel(false); DEV.retro(false);
  const real=renderer.render.bind(renderer); let mute=false; renderer.render=(s,c)=>{ lamp(); if(mute) s.updateMatrixWorld(); else real(s,c); };   // bez kreslenia musia matice sedieť (skrývanie podľa vzdialenosti)
  const lamp=()=>{ if(DN.head) DN.head.intensity=0; if(DN.beams) DN.beams.visible=false; };   // reflektor hráčovho auta by svietil od kamery
  const step=()=>{ VT+=33.34; loop(VT); };
  const out=document.createElement('canvas'); out.width=1280; out.height=720; const g=out.getContext('2d');
  const lerp=(a,b,k)=>a+(b-a)*k;
  // kamera: poloha (x, y absolútne, z) a cieľ
  const cam=(x,y,z,tx,ty,tz)=>{ DEV.x=x; DEV.y=Math.max(y,groundH(x,z)+.6); DEV.z=z; DEV.yaw=Math.atan2(tz-z,tx-x); DEV.pitch=Math.atan2(ty-DEV.y,Math.hypot(tx-x,tz-z)); };
  // oblet: okolo (cx,cz), polomer r, výška h nad terénom stredu, uhol a0→a1 (stupne, 0 = východ, 90 = juh), pohľad vo výške th
  const orbit=(cx,cz,r0,r1,h0,h1,a0,a1,th)=>{ const g=groundH(cx,cz); return k=>{ const a=lerp(a0,a1,k)*Math.PI/180, r=lerp(r0,r1,k); cam(cx+Math.cos(a)*r, g+lerp(h0,h1,k), cz+Math.sin(a)*r, cx, g+th, cz); }; };
  // poloha na lomenej čiare
  const along=(P,s)=>{ let i=1; for(;i<P.length-1;i++){ const L=Math.hypot(P[i].x-P[i-1].x,P[i].z-P[i-1].z); if(s<=L) break; s-=L; }
    const A=P[i-1], B=P[i], L=Math.hypot(B.x-A.x,B.z-A.z)||1; return { x:A.x+(B.x-A.x)*s/L, z:A.z+(B.z-A.z)*s/L, h:Math.atan2(B.z-A.z,B.x-A.x) }; };
  const jetAt=(x,y,z,h,pitch,roll)=>{ JET.pos.set(x,y,z); JET.q.setFromEuler(new THREE.Euler(-pitch,Math.PI/2-h,roll||0,'YXZ')); jetMesh(DT); };
  const jetOn=gear=>{ JET.group.visible=true; JET.ab=true; JET.thr=1; JET.spool=1; JET.gear=gear; JET.ground=false; JET.V=200; for(const p of JET.gearParts) p.visible=gear; };
  // svetlomet vrtuľníka mieri na „hráča“ = kameru, preto má dist 999 (nesvieti)
  // scéna: { time, npc, warm (s rozbehu pred záberom), init(), frame(k, t) k = 0…1, over(ctx, w, h, t) kresba cez obraz, end() }
  // time DN.T*.42 = popoludnie: kamera je na juhozápadnej strane, dopoludnia by pozerala na steny v tieni
  const S={
    mochovce:{ time:'day', at:[-10560,-4300], init(){ jetOn(false); }, end(){ JET.group.visible=false; JET.ab=false; },
      frame(k,t){ const h=2.75, s=-190+t*62, x=-10500+Math.cos(h)*s, z=-3720+Math.sin(h)*s, y=groundH(-10600,-4000)+118+t*4; jetAt(x,y,z,h,.05,lerp(-.3,.35,k));
        const a=lerp(1.05,1.75,k), q=lerp(30,24,k); cam(x+Math.cos(a)*q,y+lerp(4,1,k),z+Math.sin(a)*q,x,y+1,z); } },
    mochnoc:{ time:'night', at:[-10560,-4300], frame:k=>W.o(k), init(){ W.o=orbit(-10615,-4015,430,390,70,95,60,80,72); } },
    levice:{ time:DN.T*.42, npc:true, warm:14, at:[100,-594], init(){ W.o=orbit(100,-594,165,140,56,42,118,88,14); }, frame:k=>W.o(k) },
    zatva:{ time:'dusk', npc:true, warm:0, at:[-5200,2600], init(){ const C=FARM.combines[0]; for(const o of FARM.combines) if(o.active) farmCombineDespawn(o); const sv=farmHidden; farmHidden=()=>true;
          for(let q=0;q<12;q++){ if(C.active) farmCombineDespawn(C); for(let i=0;i<40 && !farmCombineSpawn(C,-5200,2600,0,2500);i++);      // hľadá zlaté pole (farba pred kamerou), nie zelené
            C.wantTractor=false; W.C=C; tilesEnsure(C.x,C.z,300); cam(C.x+30,groundH(C.x,C.z)+30,C.z,C.x,groundH(C.x,C.z),C.z); mute=false; step(); step(); g.drawImage(renderer.domElement,0,0,1280,720); mute=true;
            const p=g.getImageData(400,560,1,1).data; if(p[0]>p[1]*1.3) break; }
          farmHidden=sv; for(let i=0;i<240;i++) farmCombineUpdate(C,DT); },
      frame(k){ const C=W.C, a=C.h+lerp(.95,.45,k), r=lerp(17,13,k), g=groundH(C.x,C.z); cam(C.x+Math.cos(a)*r,g+lerp(4.6,2.6,k),C.z+Math.sin(a)*r,C.x,g+2,C.z); } },
    // zima namiesto žatvy: zasnežený kombajn zaparkovaný pri zastávke ul. M. Kukučína v Hronských Kľačanoch (klacany.js)
    kombajn:{ time:'day', npc:true, warm:4, at:[-2200,-3300], init(){ const C=KLC_COMBINE.at, q=C.h*180/Math.PI; tilesEnsure(C.x,C.z,400); W.o=orbit(C.x+Math.cos(C.h),C.z+Math.sin(C.h),13.5,11,6.2,5,q+W.ka0,q+W.ka1,1.7); }, frame:k=>W.o(k) },
    // vlak prichádza sprava cez priecestie popred stanicu; kamera je na opačnej strane trate (východ), za stanicou vidno cestu do dediny a dedinu na obzore
    klacany:{ time:'day', npc:true, warm:4, at:[-1325,-3396], init(){ const R=TRAINS.routes[0]; let b=1e9, s=0; for(const p of R.C){ const d=Math.hypot(p.x+1337,p.z+3407); if(d<b){ b=d; s=p.s; } }
          for(const T of TRAINS.moving) for(const c of T.cars) scene.remove(c.mesh); TRAINS.moving.length=0; TRAINS.spawnT=999;
          W.s0=s-50; const T=makeTrain('861',trainConsist('861'),R,W.s0-80); T.v=20; T.ns=99; TRAINS.moving.push(T); W.T=T; },
      pre(){ W.T.s=W.s0-80; W.T.v=20; W.T.state='run'; },             // počas rozbehu príde po W.s0, závory sú vtedy už dole
      frame(k){ const x=lerp(-1302,-1307,k), z=lerp(-3422,-3420,k), g=groundH(-1302,-3422); cam(x,g+lerp(14,12.5,k),z,-1480,g+lerp(-17,-15,k),lerp(-3346,-3342,k)); },
      post(){ camera.fov=44; camera.updateProjectionMatrix(); renderer.render(scene,camera); }, end(){ camera.fov=60; camera.updateProjectionMatrix(); } },
    // uteká 4nuly A3, za ním dve hliadky, policajné BVP a vrtuľník
    nahanacka:{ time:DN.T*.592, at:[850,-1100], init(){ const L=r=>r.pts.reduce((s,p,i)=>i? s+Math.hypot(p.x-r.pts[i-1].x,p.z-r.pts[i-1].z) : 0,0);
          const r=WORLD.roads.filter(r=>r.name==='Družstevnícka').sort((a,b)=>L(b)-L(a))[0]; W.r=r.pts; W.off=roadLane(r); W.K=[0,1].map(i=>policeUnitKit(i)); for(const K of W.K){ policeGlow(K); K.group.visible=true; }
          W.car=stoCarKit('nula'); W.car.g.visible=true; W.B=bvpModel(); scene.add(W.B.g); W.B.g.visible=true; W.off2=[0,0]; heliEnsureModel(); HELI.air=true; HELI.group.visible=true; W.heli={ x:HELI.x, y:HELI.y, z:HELI.z, h:HELI.h }; DEV.x=r.pts[0].x; DEV.z=r.pts[0].z; },
      put(g,s,o=0){ const p=along(W.r,s), q=W.off+o, x=p.x-Math.sin(p.h)*q, z=p.z+Math.cos(p.h)*q, y=surfaceH(x,z,groundH(x,z)).h+ROAD_Y; g.position.set(x,y,z); g.rotation.set(0,Math.PI/2-p.h,0); return { x, y, z, h:p.h }; },
      frame(k,t){ const s=70+t*21, A=this.put(W.car.g,s); for(const w of W.car.wheels) w.rotation.x+=21/W.car.wr*DT; this.put(W.B.g,s-17+k*5,-2*W.off-.5); W.off2[0]+=21*DT; W.off2[1]+=21*DT; bvpTracks(W.B,W.off2); W.K.forEach((K,i)=>{ this.put(K.group,s-11-i*10+k*3); for(const w of K.wheels) w.rotation.x+=21/.32*DT; policeBeacons(K); });
        const H=HELI, bx=A.x-Math.cos(A.h)*34+Math.sin(A.h)*4, bz=A.z-Math.sin(A.h)*34-Math.cos(A.h)*4; Object.assign(H,{ x:bx, z:bz, y:A.y+19, h:A.h, dist:999 });
        H.group.position.set(bx,H.y,bz); H.group.rotation.set(.12,Math.PI/2-A.h,0,'YXZ'); H.rotor.rotation.y+=30*DT; H.tail.rotation.x+=50*DT;
        const c=along(W.r,s+lerp(12,8.5,k)); cam(c.x+Math.sin(c.h)*lerp(6,4,k),A.y+lerp(2.2,2.8,k),c.z-Math.cos(c.h)*lerp(6,4,k),A.x-Math.cos(A.h)*14,A.y+3.6,A.z-Math.sin(A.h)*14); },
      end(){ scene.remove(W.car.g); scene.remove(W.B.g); for(const K of W.K) K.group.visible=false; HELI.air=false; Object.assign(HELI,W.heli); HELI.group.position.set(HELI.x,HELI.y,HELI.z); HELI.group.rotation.set(0,Math.PI/2-HELI.h,0); } },
    siklos:{ time:DN.T*.42, at:[3194,3727], init(){ W.o=orbit(3194,3727,41,34,6,4,126,144,9); }, frame:k=>W.o(k) },
    letisko:{ time:'dawn', at:[-4300,5040], init(){ jetOn(true); const R=lztLL(LZT_RWY); W.a=R[1]; W.h=Math.atan2(R[0].z-R[1].z,R[0].x-R[1].x); }, end(){ JET.group.visible=false; JET.ab=false; JET.gear=true; },
      frame(k,t){ const h=W.h, s=95+t*52+t*t*3, up=Math.max(0,t-1.7), x=W.a.x+Math.cos(h)*s, z=W.a.z+Math.sin(h)*s, gy=groundH(x,z)+.1, y=gy+JET.gearH+up*up*3.2;
        JET.V=70; jetAt(x,y,z,h,Math.min(.26,up*.22),0); const c=s+lerp(38,-2,k), q=lerp(20,27,k); cam(W.a.x+Math.cos(h)*c+Math.sin(h)*q,gy+2.4+up*1.2,W.a.z+Math.sin(h)*c-Math.cos(h)*q,x,y+.5,z); } },
    ses:{ time:DN.T*.42, npc:true, warm:8, at:[-4123,-8257], init(){ W.o=orbit(-4123,-8257,330,280,95,75,150,125,12); }, frame:k=>W.o(k) },
    benadik:{ time:DN.T*.42, at:[-3127,-14320], init(){ W.o=orbit(-3127,-14320,150,125,52,42,195,168,16); }, frame:k=>W.o(k) },
    // Námestie hrdinov: ponad suchú fontánu k protestujúcim a pamätníku; obrazec fontány (SQR.t) sa počas záberu nemení
    namestie:{ time:'day', npc:true, warm:12, at:[500,-405], init(){ for(const l of LABELS) l.visible=false; }, end(){ for(const l of LABELS) l.visible=true; },
      frame(k,t){ SQR.t=W.sq0+t; const e=k*k*(3-2*k)*.35+k*.65, x=lerp(479.5,492.6,e), z=lerp(-384.8,-399.4,e); cam(x,groundH(x,z)+lerp(4.6,2.1,e),z,525,groundH(527,-443)+lerp(3.4,4.6,e),-440); } },
    deska:{ time:'dusk', npc:true, warm:10, at:[-349,-285], init(){ const F=DESKA_FRAME, a=Math.atan2(F.nz,F.nx)*180/Math.PI; W.o=orbit(-349,-285,30,22,6,3.5,a-26,a+10,3); }, frame:k=>W.o(k) },
    sidlisko:{ time:'dusk', npc:true, warm:12, at:[0,0], init(){ const p=project(48.2154082,18.6240723); W.o=orbit(p.x,p.z,150,130,46,38,72,96,12); }, frame:k=>W.o(k) },
    // slnko v lete zapadá práve za Mochovcami, v zábere je preto skryté
    vybuch:{ time:'dusk', at:[0,0], init(){ const b=WORLD.buildings.find(b=>MOCH_REACTOR_IDS.has(b.id)); mochBoomStart(b); document.body.classList.remove('cutscene'); BOOM.t=BOOM.T0-.7; const c=BOOM.cam; W.c={ ...c }; DEV.x=c.x; DEV.y=c.y; DEV.z=c.z; },
      frame(k){ mochBoomUpdate(DT); const c=W.c; DEV.x=c.x; DEV.y=c.y; DEV.z=c.z; }, post(){ SKY.sun.visible=false; BOOM.boomed=false; mochBoomCamera(DT); BOOM.boomed=true; camera.fov*=.68; camera.updateProjectionMatrix(); renderer.render(scene,camera); },
      over(g,w,h){ const tau=BOOM.t-BOOM.T0; if(tau<0) return; const a=Math.max(0,1-tau/1.1); if(a>.02) g.fillStyle='rgba(255,255,250,'+a+')';
        else { const o=.32*Math.exp(-tau/3), q=g.createRadialGradient(w*.3,h*.55,0,w*.3,h*.55,w*.8); q.addColorStop(0,'rgba(255,170,90,'+o*1.6+')'); q.addColorStop(1,'rgba(255,140,60,'+o+')'); g.fillStyle=q; } g.fillRect(0,0,w,h); },
      end(){ BOOM.on=false; BOOM.grp.visible=false; if(SKY.clouds) for(const c of SKY.clouds) c.visible=true; camera.fov=60; camera.updateProjectionMatrix(); } },
    // tri BMW driftujú za sebou okolo kruhového objazdu na Ludanskej ceste; kamera stojí pri krajnici a otáča sa za nimi. V zime letí od kolies sneh, v lete dym z pneumatík (stúpa a rozťahuje sa)
    drift:{ get time(){ return ZIM.on? 'dusk' : DN.T*.565; }, at:[828,183], init(){ const I=RB.reduce((a,b)=>Math.hypot(a.x-828,a.z-183)<Math.hypot(b.x-828,b.z-183)? a : b); W.I=I;
          W.D=['m5','e46','m5camo'].map(k=>{ const C=stoCarKit(k); if(C.tail && C.tail.emissive) C.tail.emissive.setHex(0xc01010); if(C.head && C.head.emissive) C.head.emissive.setHex(0xfff0d0);
            for(const s of [-1,1]) for(const z of [1,-1]){ const p=new THREE.Sprite(new THREE.SpriteMaterial({ map:jetPuffTex(), color:z>0? 0xffe2b0 : 0xff2a18, blending:THREE.AdditiveBlending, transparent:true, opacity:z>0? .75 : .5, depthWrite:false })); p.scale.setScalar(z>0? .75 : .5); p.position.set(s*(C.hw-.24),.66,z*(C.hl+(z>0? .02 : .04))); C.g.add(p); } C.g.visible=true; return C; });
          W.F=Array.from({ length:420 },()=>({ visible:false, position:new THREE.Vector3(), scale:{ x:1, y:1 }, material:{ opacity:0, fog:true }, v:new THREE.Vector3(), t:9, T:1 })); W.fi=0; W.pm=puffMesh(jetPuffTex(),W.F); W.pm.material.color.setHex(ZIM.on? 0xe6d6d2 : 0xdedbd6); W.pm.material.userData.glow=true; W.rnd=seededRnd(46); this.frame(0,0); },
      frame(k,t){ const I=W.I, R=I.Ri+4.1, om=.80, rn=W.rnd, mid=.78-om*(t-2.35);      // uhol 0 = východ, 90° = juh; po kruhu sa ide proti smeru hodinových ručičiek
        W.D.forEach((C,i)=>{ const a=mid-(1-i)*.62+.02*Math.sin(t*1.7+i*2), rr=R+.35*Math.sin(t*1.3+i*1.9), x=I.x+Math.cos(a)*rr, z=I.z+Math.sin(a)*rr, tg=a-Math.PI/2, slip=.62+.10*Math.sin(t*2.1+i*1.4), h=tg-slip, y=surfaceH(x,z,groundH(x,z)).h+ROAD_Y;
          C.g.position.set(x,y,z); C.g.rotation.set(0,Math.PI/2-h,0); if(C.body){ C.body.rotation.z=.045+.012*Math.sin(t*6+i); C.body.rotation.x=-.012; }
          const st=-(slip-.06+.08*Math.sin(t*3.3+i)); for(const w of C.steer) w.rotation.y=st; C.wheels.forEach((w,n)=>{ w.rotation.x+=(n<2? 11 : 24)/C.wr*DT; });
          if(k>=0) for(const s of [-1,1]) for(let q=0;q<2;q++){ const P=W.F[W.fi++%W.F.length], fx=Math.cos(h), fz=Math.sin(h), bx=x-fx*1.45-fz*s*.8, bz=z-fz*1.45+fx*s*.8, u=2.2+rn()*2.6;      // sneh od zadných kolies letí dozadu a von z kruhu
            P.t=0; P.T=ZIM.on? .75+rn()*.75 : 1.2+rn()*1.1; P.position.set(bx+(rn()-.5)*.3,y+.12+rn()*.2,bz+(rn()-.5)*.3); P.v.set(-fx*u+Math.cos(a)*(1.4+rn()*2),1.1+rn()*1.6,-fz*u+Math.sin(a)*(1.4+rn()*2)); P.s0=.35+rn()*.3; } });
        for(const P of W.F){ P.t+=DT; P.visible=P.t<P.T; if(!P.visible) continue; const e=P.t/P.T; P.v.multiplyScalar(ZIM.on? .955 : .93); P.v.y+=(ZIM.on? -1.7 : 1.5)*DT; P.position.addScaledVector(P.v,DT); P.scale.x=P.scale.y=P.s0+(ZIM.on? 1.7 : 2.9)*e; P.material.opacity=(ZIM.on? .24 : .17)*(1-e)*Math.min(1,e*8); }
        const g=groundH(I.x,I.z), c=W.D[1].g.position, ca=.80+lerp(.10,-.10,k), q=I.Ri+lerp(15.5,13.5,k), f=.62; cam(I.x+Math.cos(ca)*q,g+lerp(2.5,1.7,k),I.z+Math.sin(ca)*q,lerp(I.x,c.x,f),g+1.1,lerp(I.z,c.z,f)); },
      post(){ camera.fov=41; camera.updateProjectionMatrix(); puffFlush(W.pm); renderer.render(scene,camera); },
      end(){ for(const C of W.D) scene.remove(C.g); scene.remove(W.pm); camera.fov=60; camera.updateProjectionMatrix(); } },
    // to isté námestie ako pri proteste, ale v zime: od obelisku popri stánkoch vianočných trhov k stromčeku (xmas.js)
    trhy:{ time:DN.T*.622, npc:true, warm:8, at:[500,-405], init(){ for(const l of LABELS) l.visible=false; }, end(){ for(const l of LABELS) l.visible=true; },
      frame(k){ const e=k*k*(3-2*k)*.5+k*.5, x=lerp(503.5,514.5,e), z=lerp(-411.8,-418.2,e), a=lerp(303,173,e)*Math.PI/180, g=groundH(x,z); cam(x,g+lerp(2.9,2.5,e),z,x+Math.cos(a)*30,g+lerp(4.2,5.2,e),z+Math.sin(a)*30); } },
  };
  let cur=null, i=0;
  const D=N=>1/(N-1);
  window.LCLIP={ names:Object.keys(S),
    begin(n,zima){ cur=S[n]; i=0; mute=true; zimSet(zima); DEV.time(cur.time); DEV.npc(!!cur.npc); tilesEnsure(cur.at[0],cur.at[1],500); DEV.x=cur.at[0]; DEV.z=cur.at[1]; DEV.y=groundH(DEV.x,DEV.z)+40; if(cur.npc) step();
      cur.init&&cur.init(); cur.frame(0,0); tilesEnsure(DEV.x,DEV.z,450);
      let last=-1, same=0; for(let q=0;q<700 && same<12;q++){ step(); if(TILES.built===last) same++; else { same=0; last=TILES.built; } }       // dostavba okolia
      if(cur.pre) cur.pre();
      if(cur.warm){ for(let q=0;q<cur.warm*30;q++) step(); }                                          // premávka a chodci sa rozbehnú
      if(n==='vybuch') BOOM.t=BOOM.T0-.7; if(n==='klacany'){ W.T.s=W.s0; W.T.v=20; W.T.state='run'; }
      cur.frame(0,0); mute=false; for(let q=0;q<20;q++) step();   // skrývanie podľa vzdialenosti ide po častiach – nech je všetko viditeľné od prvej snímky
      if(n==='klacany') W.T.s=W.s0; if(n==='vybuch') BOOM.t=BOOM.T0-.7; },
    frame(N,skip){ mute=!!skip; cur.frame(i*D(N),i*DT); step(); if(cur.post && !skip) cur.post(); i++; if(skip) return null;
      g.drawImage(renderer.domElement,0,0,1280,720); cur.over&&cur.over(g,1280,720); return out.toDataURL('image/jpeg',.94); },
    end(){ cur.end&&cur.end(); } };
}

async function run(){
  const { chromium }=require(process.env.PLAYWRIGHT||'playwright');
  const b=await chromium.launch({ headless:true, channel:'chromium', args:['--use-angle=gl','--ignore-gpu-blocklist','--enable-gpu'] });
  try{
    const page=await b.newPage({ viewport:{ width:1280, height:720 } });
    page.on('pageerror',e=>console.log('CHYBA',e.message));
    await page.route(/^https?:/,r=>r.abort());
    await page.goto('file://'+ROOT+'/levice-3d.html?dev'); await page.waitForFunction("state==='dev'",null,{ timeout:120000 });
    await page.evaluate(inPage);
    const buf=u=>Buffer.from(u.slice(u.indexOf(',')+1),'base64');
    for(const n of names){ const t0=Date.now();
      try{
        await page.evaluate(([n,z])=>LCLIP.begin(n,z),[n,SEZ==='zima']);
        if(mode==='nahlad'){ const at=[0,75,N-1]; for(let i=0;i<N;i++){ const u=await page.evaluate(([N,s])=>LCLIP.frame(N,s),[N,!at.includes(i)]); if(u) fs.writeFileSync(`${OUT}/n-${PRE}${n}-${at.indexOf(i)}.jpg`,buf(u)); } }
        else { const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r',FPS,'-i','-','-c:v','libx264','-preset','veryfast','-crf','12','-pix_fmt','yuv420p',`${OUT}/klip-${PRE}${n}.mp4`],{ stdio:['pipe','inherit','inherit'] });
          const done=new Promise((r,j)=>ff.on('close',c=>c? j(new Error('ffmpeg '+c)) : r()));
          for(let i=0;i<N;i++) if(!ff.stdin.write(buf(await page.evaluate(N=>LCLIP.frame(N),N)))) await new Promise(r=>ff.stdin.once('drain',r));
          ff.stdin.end(); await done; }
      }catch(e){ console.log(n,'ZLYHALO',e.message.split('\n').slice(0,3).join(' | ')); process.exitCode=1; }
      await page.evaluate(()=>LCLIP.end()).catch(()=>{});
      console.log(n,((Date.now()-t0)/1000).toFixed(1)+' s'); }
  }finally{ await b.close(); }
}
// klipy za sebou s prelínaním; prvý sa zopakuje na konci a zo začiatku sa odreže 0,5 s → koniec nadväzuje na začiatok
function join(){
  const L=[...ORDER,ORDER[0]], f=[]; let prev='[0:v]';
  for(let i=1;i<L.length;i++){ f.push(`${prev}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${(i*SLOT).toFixed(2)}[v${i}]`); prev=`[v${i}]`; }
  const T=ORDER.length*SLOT; f.push(`${prev}trim=start=${FADE}:end=${T+FADE},setpts=PTS-STARTPTS[out]`);
  const out=VIDEO, tmp=OUT+'/nacitanie.mp4'; fs.mkdirSync(ROOT+'/media',{ recursive:true });      // do hry sa skopíruje až hotové – počas spájania môže niekto hrať
  execFileSync('ffmpeg',['-v','error','-y',...L.flatMap(n=>['-i',`${OUT}/klip-${PRE}${n}.mp4`]),'-filter_complex',f.join(';'),'-map','[out]','-r',String(FPS),'-c:v','libx264','-preset','slow','-crf',process.env.CRF||'27',
    '-maxrate','3M','-bufsize','6M','-profile:v','high','-pix_fmt','yuv420p','-g','45','-movflags','+faststart',tmp],{ stdio:'inherit' }); fs.copyFileSync(tmp,out+'.tmp'); fs.renameSync(out+'.tmp',out);
  console.log(out,(fs.statSync(out).size/1e6).toFixed(1)+' MB',T+' s');
}
// pripojenie klipov na koniec videa. Posledná polsekunda videa je prelínačka poslednej scény A do prvej B: nový klip nastúpi cez zastavenú
// snímku A a odíde do novo nahranej B (treba klip prvej scény: nahraj mochovce), ktorá na konci prejde do pôvodných snímok. Začiatok videa po poslednú kľúčovú snímku sa len skopíruje, nič sa v ňom znova nekóduje.
function attach(L){
  const out=process.env.VSTUP||VIDEO, F=Math.round(FADE*FPS), SZ=1280*720*1.5, run=(a,o)=>execFileSync('ffmpeg',['-v','error','-y',...a],{ maxBuffer:2**31-1, ...o });
  const keys=execFileSync('ffprobe',['-v','error','-select_streams','v','-show_entries','packet=pts_time,flags','-of','csv=p=0',out]).toString().trim().split('\n').map(l=>l.split(',')), total=keys.length, end=total-F;
  const kf=Math.max(...keys.filter(l=>l[1].includes('K')).map(l=>Math.round(l[0]*FPS)).filter(n=>n<=end-1));
  const raw=(file,from)=>run(['-i',file,'-vf',`trim=start_frame=${from},setpts=PTS-STARTPTS`,'-f','rawvideo','-pix_fmt','yuv420p','-']), old=raw(out,kf), at=(b,n)=>b.subarray(n*SZ,(n+1)*SZ), A=at(old,end-1-kf), P=[];
  if(old.length!==(total-kf)*SZ) throw new Error('počet snímok nesedí');
  const mix=(fn)=>{ const o=Buffer.alloc(SZ); for(let i=0;i<SZ;i++) o[i]=Math.max(0,Math.min(255,Math.round(fn(i)))); return o; };
  for(let n=0;n<end-kf;n++) P.push(at(old,n)); let prev=null; const B=raw(`${OUT}/klip-${PRE}${ORDER[0]}.mp4`,0);
  for(const name of L){ const X=raw(`${OUT}/klip-${PRE}${name}.mp4`,0); if(X.length!==N*SZ) throw new Error(name+': počet snímok');
    for(let n=0;n<F;n++){ const a=n/F, p=prev? at(prev,N-F+n) : A, x=at(X,n); P.push(mix(i=>p[i]*(1-a)+x[i]*a)); } for(let n=F;n<N-F;n++) P.push(at(X,n)); prev=X; }
  for(let n=0;n<F;n++){ const a=n/F, x=at(prev,N-F+n), o=at(old,end-kf+n); b=at(B,n), c=a*a*a; P.push(mix(i=>x[i]*(1-a)+a*b[i]*(1-c)+c*(o[i]-A[i]*(1-a)))); }      // koniec prechodu plynule nadviaže na pôvodnú prvú snímku
  const rawF=OUT+'/chvost.yuv', fd=fs.openSync(rawF,'w'); for(const b of P) fs.writeSync(fd,b); fs.closeSync(fd);
  run(['-f','rawvideo','-pix_fmt','yuv420p','-s','1280x720','-r',String(FPS),'-i',rawF,'-c:v','libx264','-preset','slow','-crf',process.env.CRF||'27','-maxrate','3M','-bufsize','6M','-profile:v','high','-g','45',OUT+'/chvost.mp4']);
  run(['-i',out,'-c','copy','-frames:v',String(kf),OUT+'/hlava.mp4']); fs.writeFileSync(OUT+'/spolu.txt',`file 'hlava.mp4'\nduration ${kf/FPS}\nfile 'chvost.mp4'\n`);
  run(['-f','concat','-i',OUT+'/spolu.txt','-c','copy','-movflags','+faststart',OUT+'/nacitanie-nove.mp4']);
  const T=(total+L.length*SLOT*FPS)/FPS; console.log(OUT+'/nacitanie-nove.mp4',(fs.statSync(OUT+'/nacitanie-nove.mp4').size/1e6).toFixed(1)+' MB',T+' s, skopírované snímky 0 –',kf);
}
// výmena jedného klipu: prekóduje sa len úsek medzi najbližšími kľúčovými snímkami, zvyšok sa skopíruje. V prelínačkách sú susedia z nových
// nahrávok, posunutí o rozdiel voči poslednej (prvej) čistej snímke starého videa, aby na ňu plynulo nadviazali.
function swap(name){
  const q=ORDER.indexOf(name), out=process.env.VSTUP||VIDEO, F=Math.round(FADE*FPS), SL=SLOT*FPS, SZ=1280*720*1.5, run=(a,o)=>execFileSync('ffmpeg',['-v','error','-y',...a],{ maxBuffer:2**31-1, ...o });
  if(q<1 || q>ORDER.length-2) throw new Error('vymeniť sa dá len klip, ktorý nie je prvý ani posledný');
  const keys=f=>execFileSync('ffprobe',['-v','error','-select_streams','v','-show_entries','packet=pts_time,flags','-of','csv=p=0',f]).toString().trim().split('\n').map(l=>l.split(','));
  const K=keys(out), total=K.length, kn=K.filter(l=>l[1].includes('K')).map(l=>Math.round(l[0]*FPS)), s=q*SL-F, e=s+N, k0=Math.max(...kn.filter(n=>n<s)), k1=Math.min(total,...kn.filter(n=>n>e));
  const raw=(f,a,b)=>run(['-i',f,'-vf',`trim=start_frame=${a}:end_frame=${b},setpts=PTS-STARTPTS`,'-fps_mode','passthrough','-f','rawvideo','-pix_fmt','yuv420p','-']), at=(b,n)=>b.subarray(n*SZ,(n+1)*SZ), clip=n=>`${OUT}/klip-${PRE}${n}.mp4`;
  const old=raw(out,k0,k1), X=raw(clip(name),0,N), A=raw(clip(ORDER[q-1]),N-F-1,N), B=raw(clip(ORDER[q+1]),0,F+1), oA=at(old,s-1-k0), oB=at(old,e-k0), P=[];
  if(old.length!==(k1-k0)*SZ || X.length!==N*SZ) throw new Error('počet snímok nesedí');
  const mix=fn=>{ const o=Buffer.alloc(SZ); for(let i=0;i<SZ;i++) o[i]=Math.max(0,Math.min(255,Math.round(fn(i)))); return o; };
  for(let n=k0;n<s;n++) P.push(at(old,n-k0));
  const A0=at(A,0), B1=at(B,F);
  for(let n=0;n<N;n++){ const x=at(X,n);
    if(n<F){ const a=n/F, p=at(A,n+1); P.push(mix(i=>(p[i]+oA[i]-A0[i])*(1-a)+x[i]*a)); }
    else if(n>=N-F){ const m=n-N+F, a=m/F, p=at(B,m); P.push(mix(i=>x[i]*(1-a)+(p[i]+oB[i]-B1[i])*a)); }
    else P.push(x); }
  for(let n=e;n<k1;n++) P.push(at(old,n-k0));
  const rawF=OUT+'/stred.yuv', fd=fs.openSync(rawF,'w'); for(const b of P) fs.writeSync(fd,b); fs.closeSync(fd);
  run(['-f','rawvideo','-pix_fmt','yuv420p','-s','1280x720','-r',String(FPS),'-i',rawF,'-c:v','libx264','-preset','slow','-crf',process.env.CRF||'27','-maxrate','3M','-bufsize','6M','-profile:v','high','-g','45',OUT+'/stred.mp4']);
  run(['-i',out,'-c','copy','-frames:v',String(k0),OUT+'/hlava.mp4']); const L=[['hlava',k0],['stred',k1-k0]];
  if(k1<total){ run(['-ss',String((k1+.1)/FPS),'-i',out,'-c','copy',OUT+'/chvost.mp4']); L.push(['chvost',total-k1]); }
  fs.writeFileSync(OUT+'/spolu.txt',L.map(([f,n])=>`file '${f}.mp4'\nduration ${n/FPS}\n`).join(''));
  const neu=`${OUT}/${PRE}nacitanie-nove.mp4`; run(['-f','concat','-i',OUT+'/spolu.txt','-c','copy','-movflags','+faststart',neu]);
  const c=keys(neu).length; console.log(neu,(fs.statSync(neu).size/1e6).toFixed(1)+' MB',c+' snímok, prekódované',k0,'–',k1); if(c!==total) throw new Error('počet snímok výsledku nesedí: '+c+' namiesto '+total);
}
if(mode==='spoj') join(); else if(mode==='vymen') swap(pick[0]); else if(mode==='pripoj') attach(pick); else run().catch(e=>{ console.log('ZLYHALO',e.message); process.exit(1); });
