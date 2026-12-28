'use strict';
// Levice 3D – pervitín od dílera v altánku v Mestskom parku (park.js). Kúpená dávka ostane vo vrecku, použije sa klávesom F (na dotyk ťuknutím na štítok hore).
// Kým účinkuje, auto má dvojnásobný výkon aj maximálku (prvK v physics.js) a hráč pešo rýchlejšie beží, strieľa, bije aj prebíja (prvFoot v onfoot.js)
const PRV = { K:2, KF:1.6, have:0, DUR:600, EUR:20, x:270.1, z:42.1, y:undefined, h:0, t:0, A:null, arm:true, el:null, fx:0, FX:{ sharp:.9, con:1.18, sat:1.35 } };
const PRV_LOOK = { shirt:0x3a3f4a, pants:0x22252c, skin:0xe6b994, hair:0x4a3524, hs:'hairS', torso:'torsoJ', cap:0x2b2f36, shades:true };
function prvK(){ return PRV.t>0? PRV.K : 1; }
function prvFoot(){ return PRV.t>0? PRV.KF : 1; }
// v príbehu ho odomkne až misia Cudzia vojna (osada); dovtedy díler v altánku nestojí a dávka z prerušenej misie sa nedá použiť
function prvFree(){ return !STO.mode || stoDone('osada') || !!(STO.on && STO.M && STO.M.id==='osada'); }
// zásoba dávok: v príbehu sa ukladá s postupom
function prvHave(){ return STO.mode? (prvFree()? STO.sv.prv||0 : 0) : PRV.have; }
function prvAdd(n){ if(STO.mode){ STO.sv.prv=Math.max(0,prvHave()+n); stoSave(); } else PRV.have=Math.max(0,PRV.have+n); }
function prvUse(){
  if(state!=='drive' || JET.on || HIST.on || STO.cine || ASK.on) return; if(PRV.t>0){ showMsg('Ešte účinkuje',1200); return; } if(!prvHave()) return;
  prvAdd(-1); PRV.t=PRV.DUR; showMsg('Všetko je '+PRV.K+'× rýchlejšie',2200);
}
// dostupný vo voľnej jazde a po odomknutí aj v príbehu, nie však v misii, pretekoch, lietadle a v historickom svete
function prvOpen(){ return prvFree() && !STO.on && !JET.on && !HIST.on && RACE.phase!=='run' && RACE.phase!=='count'; }
function prvBuy(){
  if(STO.mode){ if(STO.sv.eur<PRV.EUR){ showMsg('Nemáš dosť peňazí ('+PRV.EUR+' €)',2200); return; } STO.sv.eur-=PRV.EUR; stoSave(); }
  prvAdd(1); showMsg(IS_TOUCH? 'Máš skladačku · použiješ ju ťuknutím na štítok hore' : 'Máš skladačku · použiješ ju klávesom F',3000);
}
function prvTime(){ const t=Math.ceil(PRV.t); return (t/60|0)+':'+String(t%60).padStart(2,'0'); }
function prvHud(){
  if(!PRV.el){ const e=PRV.el=document.createElement('div'); e.style.cssText='position:fixed;left:50%;top:14px;transform:translateX(-50%);padding:8px 12px;border-radius:8px;background:var(--panel);color:var(--tx);font:500 14px/20px Barlow,sans-serif;font-variant-numeric:tabular-nums;pointer-events:'+(IS_TOUCH? 'auto' : 'none')+';z-index:20;display:none'; e.addEventListener('pointerdown',ev=>{ ev.preventDefault(); ev.stopPropagation(); prvUse(); }); document.body.appendChild(e); }
  const n=state==='drive' && !JET.on && !HIST.on && !STO.cine? prvHave() : 0, s=PRV.t>0 && state!=='menu'? 'Pervitín '+PRV.K+'× · '+prvTime() : n? 'Pervitín '+n+(IS_TOUCH? ' · použiť' : ' · F') : ''; if(PRV.el._s!==s){ PRV.el._s=s; PRV.el.textContent=s; PRV.el.style.display=s? '' : 'none'; }
}
function prvUpdate(dt){
  if(state==='menu') PRV.t=0;
  if(PRV.t>0 && state==='drive' && !ASK.on){ PRV.t-=dt; if(PRV.t<=0){ PRV.t=0; showMsg('Účinok vyprchal',2000); } }
  prvHud(); if(state!=='drive' && state!=='menu') return;
  const d=Math.hypot(PRV.x-car.x,PRV.z-car.z), on=state==='drive' && prvOpen() && d<170;
  if(!on){ if(PRV.A){ actFree(PRV.A); PRV.A=null; } return; }
  if(!PRV.A){ pkdClear(PRV.x,PRV.z,4); PRV.A=actMake(PRV_LOOK); actPut(PRV.A,PRV.x,PRV.z,PRV.h,PRV.y); }
  PRV.A.look=d<14? car : null; actStep(PRV.A,dt); if(d>10) PRV.arm=true;
  if(ASK.on || !PRV.arm || d>(FOOT.on? 2.6 : 5.5) || Math.hypot(car.vx,car.vz)>2) return; PRV.arm=false;
  if(POLICE.on){ showMsg('Najprv sa zbav polície',1800); return; }
  gameAsk('<b>Díler</b><br>Skladačka pervitínu na '+Math.round(PRV.DUR/60)+' minút: autá idú '+PRV.K+'× rýchlejšie, pešo rýchlejšie bežíš aj strieľaš.'+(STO.mode? '<br>Jedna skladačka stojí '+PRV.EUR+' € · máš '+stoEur() : '')+'<br><br>Kúpiť?',prvBuy,null,true);
}
// obraz pod vplyvom: ostrejší, kontrastnejší a sýtejší. Hotová snímka sa skopíruje z plátna a prekreslí jedným priechodom, preto funguje rovnako s retrom, filmovým obrazom aj na mobile.
// Volá sa po retroEnd (main.js); bez účinku nestojí nič. Nábeh a doznenie sú plynulé (PRV.fx 0–1); v noci je kontrast slabší, aby cesta nezčernela
function prvFxDraw(dt){
  const F=PRV, on=F.t>0 && state!=='menu'; F.fx= state==='menu'? 0 : Math.max(0,Math.min(1,F.fx+(on? dt/1.2 : -dt/2.5))); if(!F.fx) return;
  const R=renderer, c=R.domElement, w=c.width, h=c.height; let Q=F.q;
  if(!Q){ const m=new THREE.ShaderMaterial({ depthTest:false, depthWrite:false, uniforms:{ map:{ value:null }, uP:{ value:new THREE.Vector2() }, uS:{ value:0 }, uC:{ value:1 }, uA:{ value:1 } },
      vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader:`uniform sampler2D map; uniform vec2 uP; uniform float uS, uC, uA; varying vec2 vUv;
        vec3 g(vec2 d){ return texture2D(map,vUv+d*uP).rgb; }
        void main(){
          vec3 c=g(vec2(0.)), a=g(vec2(1.,0.)), b=g(vec2(-1.,0.)), d=g(vec2(0.,1.)), e=g(vec2(0.,-1.)), lo=min(c,min(min(a,b),min(d,e))), hi=max(c,max(max(a,b),max(d,e)));
          vec3 o=clamp(c+(c-(a+b+d+e)*.25)*uS,lo-.08,hi+.08);      // doostrenie, orezané, aby okolo hrán nevznikli svetlé obrysy
          o=(o-.34)*uC+.34; o=mix(vec3(dot(o,vec3(.213,.715,.072))),o,uA);
          gl_FragColor=vec4(clamp(o,0.,1.),1.); }` });
    const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m), S=new THREE.Scene(); q.frustumCulled=false; S.add(q); Q=F.q={ m, S, C:new THREE.OrthographicCamera(-1,1,1,-1,0,1), o:new THREE.Vector2() }; }
  if(!Q.t || Q.w!==w || Q.h!==h){ if(Q.t) Q.t.dispose(); const t=Q.t=new THREE.DataTexture(null,w,h,THREE.RGBFormat); t.minFilter=t.magFilter=THREE.LinearFilter; t.generateMipmaps=false; t.needsUpdate=true; Q.w=w; Q.h=h; }      // veľkosť plátna sa mení aj za jazdy (dynamické rozlíšenie)
  const k=F.fx*F.fx*(3-2*F.fx), u=Q.m.uniforms, ac=R.autoClear; u.map.value=Q.t; u.uP.value.set(1/w,1/h); u.uS.value=F.FX.sharp*k; u.uC.value=1+(F.FX.con-1)*k*(1-.75*DN.N); u.uA.value=1+(F.FX.sat-1)*k;
  R.setRenderTarget(null); R.copyFramebufferToTexture(Q.o,Q.t); R.autoClear=false; R.render(Q.S,Q.C); R.autoClear=ac;
}
function prvMapDraw(g, s, rot, R){
  if(!prvOpen()) return; const X=(PRV.x-car.x)*s, Z=(PRV.z-car.z)*s; if(Math.hypot(X,Z)>R) return;
  g.save(); g.translate(X,Z); g.rotate(-rot); g.fillStyle='#8a4fd0'; g.strokeStyle='#14202e'; g.lineWidth=1.5; g.beginPath(); g.arc(0,0,9,0,Math.PI*2); g.fill(); g.stroke(); g.font='11px Barlow, Segoe UI, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillStyle='#fff'; g.rotate(-.8); g.lineWidth=4.5; g.lineCap='round'; g.strokeStyle='#fff'; g.beginPath(); g.moveTo(-3,0); g.lineTo(3,0); g.stroke(); g.restore();
}
