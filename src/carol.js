'use strict';
// Levice 3D – vianočná koleda do jazdy: „Rolničky“ (Jingle Bells, 1857, voľné dielo) poskladané zo zvukov hlavného beatu (data/music-main.js)
/* Beat má 4 takty (90 BPM) a v každej šestnástine znie práve jeden zvuk: tón syntetizátora, basový úder alebo kopák. Koleda si ich požičia:
   melódiu hrajú tóny D E F G A (chýbajúce výšky sa preladia z najbližšieho), rytmus a basa ostávajú na pôvodných miestach, basa sa len ladí podľa akordu.
   F dur je paralelná k d mol beatu. Skladba: pôvodné 4 takty → sloha (8) → refrén (16), potom dookola. Volá ju stTrack v audio.js, 8-bitový zvuk pridá cutLoop. */
const CAROL={ bpm:90,
  tone:{ 62:.5, 64:3.75, 65:2.25, 67:2.5, 69:6.5 },                                   // MIDI tón → miesto v beate (doby)
  bass:[[0,.5,38],[1.5,.25,38],[2,.25,38],[3.5,.25,38],[4,.5,38],[5.5,.25,38],[6,.25,41],[7.5,.25,36]],      // [doba, dĺžka, základný tón]; v druhej polovici beatu to isté s hlbokou basou
  hit:[.75,1,2.75,3,4.75,5,6.75,7],                                                   // kopáky a perkusie, neladia sa
  // takty: akord | tóny „stupeň:dĺžka“ (poltóny od F4, dĺžka v dobách, bez dĺžky 1)
  verse:'F|-5 4 2 0,F|-5:4,F|-5 4 2 0,A#|-3:3 -3,A#|-3 5 4 2,C|7 7 7 7,C|9 7 5 2,F|0:2 7:2',
  chorus:'F|4 4 4:2,F|4 4 4:2,F|4 7 0:1.5 2:.5,F|4:4,A#|5 5 5:1.5 5:.5,F|5 4 4 4:.5 4:.5,G|4 2 2 4,C|2:2 7:2,F|4 4 4:2,F|4 4 4:2,F|4 7 0:1.5 2:.5,F|4:4,A#|5 5 5:1.5 5:.5,F|5 4 4 4:.5 4:.5,C|7 7 5 2,F|0:4' };
// d = vzorky beatu (mono), sr = vzorkovacia frekvencia → Float32Array s celou skladbou
function carolRender(d, sr){
  const B=sr*60/CAROL.bpm, bars=(CAROL.verse+','+CAROL.chorus).split(','), intro=16*B, out=new Float32Array(Math.round(intro+bars.length*4*B)), fade=Math.round(sr*.003);
  const at=(p)=>{ const i=p|0; return i+1<d.length? d[i]+(d[i+1]-d[i])*(p-i) : 0; };
  out.set(d.subarray(0,Math.min(d.length,Math.round(intro))));
  // úder z beatu (doba b, dĺžka l) na miesto pos, preladený o st poltónov
  const put=(b,l,pos,st,vol)=>{ const r=Math.pow(2,st/12), src=b*B, n=Math.round(l*B*Math.min(1,1/r)), o=Math.round(pos); for(let i=0;i<n && o+i<out.length;i++) out[o+i]+=at(src+i*r)*vol*Math.min(1,i/fade,(n-i)/fade); };
  // držaný tón: ustálený stred zvuku sa opakuje po celých periódach s prelínaním, nábeh ostáva pôvodný
  const loops={}; for(const m in CAROL.tone){ const s=Math.round(CAROL.tone[m]*B), per=sr/(440*Math.pow(2,(m-69)/12)), a=s+Math.round(B*.07), w=Math.round(sr*.012); let best=-1, L=0;
    for(let q=Math.round(B*.09);q<B*.125;q++){ if(Math.abs(q/per-Math.round(q/per))>.06) continue; let xy=0, xx=1e-9, yy=1e-9; for(let i=0;i<w*2;i+=2){ const x=d[a+i], y=d[a+q+i]; xy+=x*y; xx+=x*x; yy+=y*y; } const c=xy/Math.sqrt(xx*yy); if(c>best){ best=c; L=q; } }
    loops[m]={ s, a:a-s, L, w }; }
  const note=(midi,pos,len,vol)=>{ let m=69; for(const k in loops) if(Math.abs(k-midi)<Math.abs(m-midi)) m=+k; const S=loops[m], r=Math.pow(2,(midi-m)/12), n=Math.round(len), o=Math.round(pos), rel=Math.round(sr*.012);
    for(let i=0;i<n && o+i<out.length;i++){ let p=i*r, v; if(p<S.a+S.L) v=at(S.s+p); else { p=S.a+(p-S.a)%S.L; const k=(p-S.a)/S.w; v= k<1? at(S.s+p)*k+at(S.s+p+S.L)*(1-k) : at(S.s+p); }
      out[o+i]+=v*vol*Math.min(1,i/fade,(n-i)/rel)*(1-.35*Math.min(1,i/(sr*1.6))); } };
  const ROOT={ F:41, G:43, 'A#':34, C:36 }, SC=[0,2,4,5,7,9,11], third=x=>{ const k=SC.indexOf((x+12)%12)+7*Math.floor(x/12)-2; return SC[(k+14)%7]+12*Math.floor(k/7); };
  bars.forEach((b,i)=>{ const [ch,mel]=b.split('|'), t0=intro+i*4*B, half=(i%2)*4, deep= i>=8? 8 : 0; let t=0;       // refrén má pod sebou hlbokú basu z druhej polovice beatu
    for(const [p,l,rt] of CAROL.bass) if(p>=half && p<half+4) put(p+deep,l,t0+(p-half)*B,ROOT[ch]-rt,.8);
    for(const p of CAROL.hit) if(p>=half && p<half+4) put(p+deep,.25,t0+(p-half)*B,0,.75);
    for(const q of mel.split(' ')){ const [s,l]=q.split(':'), len=+(l||1), m=65+ +s; note(m,t0+t*B,len*B*(len>1? .92 : .8),1); if(i>=16) note(65+third(+s),t0+t*B,len*B*(len>1? .92 : .8),.4); t+=len; } });
  // rovnaká hlasitosť ako beat, špičky mäkko obmedzené
  let e0=0, e1=0; for(let i=0;i<d.length;i++) e0+=d[i]*d[i]; const n0=Math.round(intro); for(let i=n0;i<out.length;i++) e1+=out[i]*out[i];
  const g=Math.sqrt(e0/d.length/(e1/(out.length-n0))); for(let i=n0;i<out.length;i++){ const v=out[i]*g; out[i]= Math.abs(v)>.5? Math.sign(v)*(.5+.4*Math.tanh((Math.abs(v)-.5)/.4)) : v; }
  return out;
}
