'use strict';
// Levice 3D – pervitín od dílera v altánku v Mestskom parku (park.js): kým účinkuje, auto má dvojnásobný výkon aj maximálku (prvK v physics.js)
const PRV = { K:2, DUR:60, EUR:20, x:270.1, z:42.1, y:undefined, h:0, t:0, A:null, arm:true, el:null };
const PRV_LOOK = { shirt:0x3a3f4a, pants:0x22252c, skin:0xe6b994, hair:0x4a3524, hs:'hairS', torso:'torsoJ', cap:0x2b2f36, shades:true };
function prvK(){ return PRV.t>0? PRV.K : 1; }
// dostupný vo voľnej jazde aj v príbehu, nie však v misii, pretekoch, lietadle a v historickom svete
function prvOpen(){ return !STO.on && !JET.on && !HIST.on && RACE.phase!=='run' && RACE.phase!=='count'; }
function prvBuy(){
  if(STO.mode){ if(STO.sv.eur<PRV.EUR){ showMsg('💊 Nemáš dosť peňazí ('+PRV.EUR+' €)',2200); return; } STO.sv.eur-=PRV.EUR; stoSave(); }
  PRV.t=PRV.DUR; showMsg('💊 Autá idú '+PRV.K+'× rýchlejšie',2600);
}
function prvHud(){
  if(!PRV.el){ const e=PRV.el=document.createElement('div'); e.style.cssText='position:fixed;left:50%;top:14px;transform:translateX(-50%);padding:5px 12px;border-radius:9px;background:rgba(14,20,30,.8);color:#ffd23f;font:700 14px Segoe UI,sans-serif;pointer-events:none;z-index:20;display:none'; document.body.appendChild(e); }
  const s=PRV.t>0 && state!=='menu'? '💊 '+PRV.K+'× · '+Math.ceil(PRV.t)+' s' : ''; if(PRV.el._s!==s){ PRV.el._s=s; PRV.el.textContent=s; PRV.el.style.display=s? '' : 'none'; }
}
function prvUpdate(dt){
  if(state==='menu') PRV.t=0;
  if(PRV.t>0 && state==='drive' && !ASK.on){ PRV.t-=dt; if(PRV.t<=0){ PRV.t=0; showMsg('💊 Účinok vyprchal',2000); } }
  prvHud(); if(state!=='drive' && state!=='menu') return;
  const d=Math.hypot(PRV.x-car.x,PRV.z-car.z), on=state==='drive' && prvOpen() && d<170;
  if(!on){ if(PRV.A){ actFree(PRV.A); PRV.A=null; } return; }
  if(!PRV.A){ pkdClear(PRV.x,PRV.z,4); PRV.A=actMake(PRV_LOOK); actPut(PRV.A,PRV.x,PRV.z,PRV.h,PRV.y); }
  PRV.A.look=d<14? car : null; actStep(PRV.A,dt); if(d>10) PRV.arm=true;
  if(ASK.on || !PRV.arm || d>(FOOT.on? 2.6 : 5.5) || Math.hypot(car.vx,car.vz)>2) return; PRV.arm=false;
  if(POLICE.on){ showMsg('🚨 Najprv sa zbav polície',1800); return; }
  gameAsk('💊 <b>Díler</b><br>Pervitín: autá pôjdu '+PRV.DUR+' sekúnd '+PRV.K+'× rýchlejšie.'+(STO.mode? '<br>Cena '+PRV.EUR+' € · máš '+stoEur() : '')+'<br><br>Kúpiť?',prvBuy,null,true);
}
function prvMapDraw(g, s, rot, R){
  if(!prvOpen()) return; const X=(PRV.x-car.x)*s, Z=(PRV.z-car.z)*s; if(Math.hypot(X,Z)>R) return;
  g.save(); g.translate(X,Z); g.rotate(-rot); g.fillStyle='#8a4fd0'; g.strokeStyle='#14202e'; g.lineWidth=1.5; g.beginPath(); g.arc(0,0,9,0,Math.PI*2); g.fill(); g.stroke(); g.font='11px Segoe UI, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillStyle='#fff'; g.fillText('💊',0,.5); g.restore();
}
