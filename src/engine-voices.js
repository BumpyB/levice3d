'use strict';
// Levice 3D – zvuky motorov odvodené z nahrávok (evc*): vozidlá bez vlastnej nahrávky majú vlastný motor
/* Z tabuliek pracovného cyklu (LEVICE_ENGINE_M5, P307, FEL, ZETOR) sa pre každé otáčky vezme obálka spektra, teda farba výfuku a sania
   nahratého motora. Tá sa posunie podľa veľkosti motora (form) a rozoznie sa novým sledom zážihov: počet valcov a sila každého z nich.
   Nerovnaké valce dávajú polovičné rády, napr. bublanie V8. Tabuľky sa počítajú až pri prvom použití vozidla, v repozitári preto nie sú ďalšie dáta.
   Počty valcov Hummera, Phantomu, M3 a A3 sú z údajov pri autách; všetko ostatné (veľké diesely, sanitka, BVP, pomery valcov, posuny) je odhad. */
const EVC_V8=[1,.5,1,1,.5,1,.5,.5];                     // V8 s krížovým kľukovým hriadeľom: rady valcov strieľajú nepravidelne L P L L P L P P
const EVC={
  // src = nahrávka, cyl = sila valcov v poradí zážihov, form = posun farby (menej = väčší a hlbší motor), tilt = sklon výšok (dB na oktávu nad 300 Hz)
  r6:{ src:'m5', cyl:[1,.72,.96,.76,1,.7], form:1.22, tilt:1, p:{ idle:850, max:8000, vol:.15, wOut:1.1, roar:.14, pops:.07, popVol:.9 } },                // radový šesťvalec, dva zvody po troch valcoch
  v8:{ src:'m5', cyl:EVC_V8, form:.62, tilt:-1.5, p:{ idle:650, max:5200, vol:.17, wOut:1.1, roar:.07, pops:0 } },
  v12:{ src:'m5', cyl:[1,.95,1,.97,.99,.95,1,.96,1,.95,.98,.96], form:.70, tilt:-4, p:{ idle:600, max:5600, vol:.10, wOut:1, roar:.05, pops:0 } },          // tichý a hladký
  v12x:{ src:'m5', cyl:[1,.6,.9,.65,1,.55,.95,.6,1,.7,.9,.55], form:.78, tilt:0, p:{ idle:650, max:5600, vol:.15, wOut:1.1, roar:.12, pops:.05, popVol:.9 } },   // ten istý motor s prestreleným výfukom
  t4:{ src:'m5', cyl:[1,.9,.97,.88], form:.58, tilt:-1, p:{ idle:850, max:6500, vol:.15, wOut:1.05, roar:.07, pops:.05, popVol:.7, tw:.035, bov:.55 } },     // turbo: hvizd a odfuknutie po pustení plynu
  pol:{ src:'fel', cyl:[1,.66,.94,.72], form:.88, tilt:2.5, p:{ idle:900, max:5800, vol:.16, wOut:1.05, roar:.08, pops:.04, popVol:.7 } },                    // služobná Patrícia s ostrejším výfukom
  d4:{ src:'p307', cyl:[1,.9,.97,.86], form:.74, tilt:.5, p:{ idle:750, max:4200, vol:.15, wOut:1, roar:.05, pops:0, tw:.022, bov:.12, minLoad:.2 } },            // dodávkový diesel sanitky
  d6:{ src:'p307', cyl:[1,.93,.98,.9,1,.92], form:.42, tilt:1, L:2048, p:{ idle:550, max:2200, vol:.19, wOut:1.15, roar:.06, pops:0, tw:.03, bov:.4, minLoad:.3 } },     // ťahač
  d6b:{ src:'p307', cyl:[1,.97,.99,.96,1,.97], form:.55, tilt:-2, L:2048, p:{ idle:600, max:2300, vol:.17, wOut:1.1, roar:.08, pops:0, tw:.016, bov:.25, minLoad:.25 } },   // autobus: motor vzadu, tlmenejší
  d6f:{ src:'zet', cyl:[1,.84,.95,.8,1,.86], form:.66, tilt:1.5, L:2048, p:{ idle:600, max:2400, vol:.18, wOut:1.2, roar:.07, pops:0, minLoad:.4, bassDb:-5 } },       // hasičská cisterna
  bv6:{ ord:'BVP', L:2048, cyl:[1,1,1,1,1,1], p:{ idle:700, max:2400, vol:.17, wOut:1.25, roar:0, pops:0, minLoad:.45, bed:.1, trk:.05 } },   // BVP: namerané z nahrávky BVP v teréne (EVC_ORD, EVC_BED)
  k6:{ src:'zet', cyl:[1,.94,.98,.92,1,.95], form:1.08, tilt:0, L:2048, p:{ idle:900, max:2300, vol:.18, wOut:1.4, roar:.1, pops:0, minLoad:.5, bassDb:-8 } }            // kombajn
};
for(const k in EVC) ENGINE_PROFILES[k]=Object.assign({ cyl:EVC[k].cyl.length, sample:k, voice:k, res:[], noiseT:.01, noiseLp:1500, pops:0 }, EVC[k].p);
/* Sila tónov motora BVP v dB podľa otáčok a rádu kľuky (1,5 = jeden rad valcov V6, 3 = zážihy) a farba hluku po oktávach od 63 Hz. Zmerané z videa
   „That Sound! BWP Roaring Like a Beast“ (Sounds of Engines, YouTube); samotná nahrávka v hre nie je. Voľnobeh (pod 1100 ot.) a rád 1,5 pod 1900 ot. aj rády od 9 vyššie sú odhad. */
const EVC_ORD={ BVP:{ o:[1.5,3,4.5,6,7.5,9,12,15,18,24,30,36], r:[[700,-13,-7,-13,-6,-16,-12,-16,-19,-20,-22,-24,-26],[1200,-14,-6,-15,-8,-20,-16,-20,-22,-23,-25,-27,-30],[1850,-13,-2,-11,-15,-19,-20,-23,-25,-26,-28,-31,-34],[2100,-12,-2,-14,-17,-22,-21,-24,-26,-27,-30,-33,-36],[2560,-7,-5,-14,-20,-24,-23,-26,-28,-30,-33,-36,-39]] } };
const EVC_BED={ BVP:[-15,-15,-12,-12,-17,-24,-34,-46] };   // nad 1 kHz stíšené oproti videu: tam je to vietor, prach a šum mikrofónu, nie motor
const EVC_SRC={ env:{}, F0:20, N:112 };                 // obálky nahrávok: 112 pásiem po 1/12 oktávy od 20 Hz (do ~12 kHz)

// rýchla Fourierova transformácia na mieste, dĺžka mocnina dvoch
function evcFft(re, im){
  const n=re.length; for(let i=1,j=0;i<n;i++){ let b=n>>1; for(;j&b;b>>=1) j^=b; j^=b; if(i<j){ let t=re[i]; re[i]=re[j]; re[j]=t; t=im[i]; im[i]=im[j]; im[j]=t; } }
  for(let l=2;l<=n;l<<=1){ const a=-2*Math.PI/l, wr=Math.cos(a), wi=Math.sin(a), h=l>>1; for(let i=0;i<n;i+=l){ let cr=1, ci=0; for(let k=0;k<h;k++){ const p=i+k, q=p+h, xr=re[q]*cr-im[q]*ci, xi=re[q]*ci+im[q]*cr; re[q]=re[p]-xr; im[q]=im[p]-xi; re[p]+=xr; im[p]+=xi; const t=cr*wr-ci*wi; ci=cr*wi+ci*wr; cr=t; } } }
}
// obálka spektra každej tabuľky nahrávky (stredný výkon v okolí frekvencie)
function evcEnvelope(name){
  if(EVC_SRC.env[name]) return EVC_SRC.env[name]; const s=ENGINE_BANKS().find(b=>b[0]===name), d=s && engineTables(name,s[1]); if(!d) return null;
  const L=d.L, N=EVC_SRC.N, C={ m5:10 }[name]||4, E=[], re=new Float64Array(L), im=new Float64Array(L);
  d.rpm.forEach((r,j)=>{ re.set(d.tab.subarray(j*L,j*L+L)); im.fill(0); evcFft(re,im); const f1=r/120, cum=new Float64Array(L/2+1), e=new Float64Array(N); for(let k=1;k<=L/2;k++) cum[k]=cum[k-1]+(k<L/2? re[k]*re[k]+im[k]*im[k] : 0);
    for(let b=0;b<N;b++){ const f=EVC_SRC.F0*Math.pow(2,b/12), w=Math.max(f*.16,f1*C/2); let a=Math.max(0,(f-w)/f1), z=Math.min(L/2,(f+w)/f1); if(z<C){ z=C; a=0; } const at=x=>{ const i=Math.floor(x); return i>=L/2? cum[L/2] : cum[i]+(cum[i+1]-cum[i])*(x-i); }; e[b]=a>=z? 0 : (at(z)-at(a))/(z-a); }
    E.push(e); });
  return EVC_SRC.env[name]={ rpm:d.rpm, E };
}
// tabuľky motora z nameraných rádov a slučka hluku s nameranou farbou (dĺžka mocnina dvoch, preto na seba nadväzuje bez cvaknutia)
function evcOrdTables(key){
  const V=EVC[key], D=EVC_ORD[V.ord], L=V.L, P=V.p, n=12, rpm=Array.from({length:n},(_,i)=>P.idle+(P.max-P.idle)*i/(n-1)), tab=new Float32Array(n*L);
  rpm.forEach((r,i)=>{
    let j=0; while(j<D.r.length-2 && D.r[j+1][0]<r) j++; const a=D.r[j], b=D.r[j+1], w=(r-a[0])/(b[0]-a[0]); let s2=0;
    D.o.forEach((o,q)=>{ const A=Math.pow(10,(a[q+1]+(b[q+1]-a[q+1])*w)/20), k=o*2, ph=.05*k*k; for(let m=0;m<L;m++) tab[i*L+m]+=A*Math.cos(2*Math.PI*k*m/L-ph); });
    for(let m=0;m<L;m++) s2+=tab[i*L+m]**2; const g=.27*(.75+.25*i/(n-1))/Math.sqrt(s2/L); for(let m=0;m<L;m++) tab[i*L+m]=Math.tanh(tab[i*L+m]*g*1.3);
  });
  const N=131072, sr=audio.ctx? audio.ctx.sampleRate : 48000, B=EVC_BED[V.ord], re=new Float64Array(N), im=new Float64Array(N), nz=new Float32Array(N); let s2=0;
  for(let k=1;k<N/2;k++){ const f=k*sr/N; if(f<40||f>14000) continue; const x=Math.max(0,Math.min(B.length-1.001,Math.log2(f/63))), q=x|0, A=Math.pow(10,(B[q]+(B[q+1]-B[q])*(x-q))/20)/Math.sqrt(f), p=Math.random()*6.283185; re[k]=re[N-k]=A*Math.cos(p); im[k]=A*Math.sin(p); im[N-k]=-im[k]; }
  evcFft(re,im); for(let k=0;k<N;k++) s2+=re[k]*re[k]; const g=1/Math.sqrt(s2/N); for(let k=0;k<N;k++) nz[k]=re[k]*g;
  return { name:key, L, rpm, tab, nz };
}
// tabuľky odvodeného motora v rovnakom tvare ako z nahrávky
function evcTables(key){
  const V=EVC[key]; if(V.ord) return evcOrdTables(key); const S=evcEnvelope(V.src); if(!S) return null;
  const L=V.L||1024, P=V.p, N=V.cyl.length, n=Math.min(34,Math.max(12,Math.round((P.max-P.idle)/160))), rpm=Array.from({length:n},(_,i)=>P.idle+(P.max-P.idle)*i/(n-1)), tab=new Float32Array(n*L), nb=EVC_SRC.N, H=L/2;
  // budenie: každý valec zapáli vo svojom uhle svojou silou
  const xr=new Float64Array(H), xi=new Float64Array(H); for(let k=1;k<H;k++) for(let c=0;c<N;c++){ const a=-2*Math.PI*k*c/N; xr[k]+=V.cyl[c]*Math.cos(a)/N; xi[k]+=V.cyl[c]*Math.sin(a)/N; }
  const re=new Float64Array(L), im=new Float64Array(L), A=new Float64Array(H+1), e=new Float64Array(nb);
  rpm.forEach((r,i)=>{
    const js=i/(n-1)*(S.rpm.length-1); e.fill(0); let sw=0; for(let j=Math.max(0,Math.ceil(js-3));j<=Math.min(S.rpm.length-1,js+3);j++){ const w=1-Math.abs(j-js)/3.5; sw+=w; for(let b=0;b<nb;b++) e[b]+=S.E[j][b]*w; }   // susedné otáčky sa spriemerujú, inak by farba skákala
    let mx=0; for(let b=0;b<nb;b++){ e[b]=Math.sqrt(e[b]/sw); mx=Math.max(mx,e[b]); }
    for(let k=0;k<=H;k++){ const f=Math.max(1,k)*r/120, b=Math.max(0,Math.min(nb-1.001,Math.log2(f/V.form/EVC_SRC.F0)*12)), q=Math.floor(b), t=b-q; A[k]=Math.max(mx*1e-4, e[q]+(e[q+1]-e[q])*t)*Math.pow(10,V.tilt*Math.max(0,Math.log2(f/300))/20)/Math.sqrt(1+Math.pow(f/6500,8)); }
    // minimálna fáza z kepstra: každý zážih je krátky náraz s dozvukom, nie rozmazaný tón
    for(let k=0;k<L;k++){ re[k]=Math.log(A[k<=H? k : L-k]); im[k]=0; } evcFft(re,im);
    for(let k=0;k<L;k++){ const g= k===0||k===H? 1 : k<H? 2 : 0; re[k]=re[k]*g/L; im[k]=0; } evcFft(re,im);
    const ph=Float64Array.from(im.subarray(0,H)); re.fill(0); im.fill(0);
    for(let k=1;k<H;k++){ const c=Math.cos(ph[k])*A[k], s=Math.sin(ph[k])*A[k], a=xr[k]*c-xi[k]*s, b=xr[k]*s+xi[k]*c; re[k]=re[L-k]=a; im[k]=-b; im[L-k]=b; }      // združené: dopredná transformácia tu slúži ako spätná
    evcFft(re,im); let s2=0; for(let k=0;k<L;k++) s2+=re[k]*re[k]; const g=.27*(.75+.25*i/(n-1))/Math.sqrt(s2/L||1);
    for(let k=0;k<L;k++) tab[i*L+k]=Math.tanh(re[k]*g*1.05);
  });
  return { name:key, L, rpm, tab };
}
// pred zmenou profilu pošle motoru jeho tabuľky (raz)
function evcReady(P){
  const E=audio.eng; if(!P.voice || !E) return; E.voices=E.voices||{}; if(E.voices[P.voice]) return; const tb=evcTables(P.voice); if(!tb) return;
  E.voices[P.voice]=true; E.send({ tables:tb });
}
