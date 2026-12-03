'use strict';
// Levice 3D – retro filter „pohľadnica zo socializmu“ (podľa pohľadníc Levíc zo 70.–80. rokov od používateľa: sýte červené a oranžové,
// azúrové nebo, zažltnutá zeleň, vyblednuté tiene, zrno tlače). Len CSS nad plátnom hry – žiadny zásah do vykresľovania (rýchle):
//  - filter na #game: kontrast, sýtosť, teplý posun (sepia), modrá → azúrová (hue-rotate), mierne zjasnenie
//  - vrstvy nad plátnom (pod HUD): vyblednuté čierne (screen), teplý nádych (multiply), vineta, pohyblivé zrno (overlay)
// Vždy zapnutý – hráč ho prepnúť nemôže; vypnúť sa dá len v režime vývojára (tlačidlo Retro v paneli, DEV.retro(bool)).
const RETRO={ on:true, els:[], btn:null };
function retroInit(){
  const css=document.createElement('style'); css.textContent=`
    body.retro #game{ filter: contrast(1.08) saturate(1.75) sepia(.07) hue-rotate(-4deg) brightness(1.02); }
    .retroLayer{ position:fixed; inset:0; pointer-events:none; z-index:4; display:none; }
    body.retro .retroLayer{ display:block; }
    #retroFade{ background:rgb(40,48,52); mix-blend-mode:screen; opacity:.38; }
    #retroWarm{ background:rgb(255,214,160); mix-blend-mode:multiply; opacity:.22; }
    #retroVig{ background:radial-gradient(ellipse at 50% 48%, rgba(0,0,0,0) 58%, rgba(60,34,10,.38) 100%); }
    #retroGrain{ mix-blend-mode:overlay; opacity:.06; background-size:192px 192px; animation:retroGrain .8s steps(4) infinite; }
    @keyframes retroGrain{ 0%{background-position:0 0} 25%{background-position:-61px 37px} 50%{background-position:43px -79px} 75%{background-position:-97px -23px} 100%{background-position:0 0} }
`;
  document.head.appendChild(css);
  // zrno: šum v sivých odtieňoch (overlay nechá stredné tóny, pridá zrnitosť)
  const g=document.createElement('canvas'); g.width=g.height=192; const c=g.getContext('2d'), im=c.createImageData(192,192);
  for(let i=0;i<im.data.length;i+=4){ const v=128+(Math.random()-.5)*100|0; im.data[i]=im.data[i+1]=im.data[i+2]=v; im.data[i+3]=255; }
  c.putImageData(im,0,0);
  for(const id of ['retroFade','retroWarm','retroVig','retroGrain']){ const e=document.createElement('div'); e.id=id; e.className='retroLayer'; document.body.appendChild(e); RETRO.els.push(e); }
  document.getElementById('retroGrain').style.backgroundImage='url('+g.toDataURL()+')';
  retroSet(true, true);
}
function retroSet(on, quiet){
  RETRO.on=!!on; document.body.classList.toggle('retro',RETRO.on);
  if(!quiet && typeof showMsg==='function') showMsg(RETRO.on? '🎞️ Retro filter – pohľadnica zo socializmu' : 'Retro filter vypnutý',1400);
}
