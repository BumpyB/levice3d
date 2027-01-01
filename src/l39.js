'use strict';
// Levice 3D – Aero L-39 Albatros (druhé lietadlo na letisku Tekovský Hrádok, stojí na stojane pri hangári)
//
// LETOVÝ MODEL = prepis otvoreného modelu 6DOF „L39-aero-model“ (Python, licencia MIT – text nižšie):
//   https://github.com/urslab-irbas/L39-aero-model (l39.py, verzia 1.2.0, Zenodo 10.5281/zenodo.24497160)
//   Madzharov, A. (2026): A six-degree-of-freedom flight-dynamics model of the L-39 aircraft with
//   polynomial approximation of the aerodynamic characteristics. Aerospace Research in Bulgaria (podané).
//   Aerodynamika a motor podľa N. Patev (2004): Ръководство по авиационни тренажори – Моделиране на
//   движението на самолет L-39, NVU „V. Levski“ (polynómy z projektovej dokumentácie L-39, opravené
//   podľa tunela a letových skúšok).
// Z originálu doslovne: polynómy cx1, cy1, cy5, cy6, mz1, mz5, mz11, mz12, mx1, mx4, mx5, mx10, my3, my5,
//   konštanty (−0,96 β, −0,0154 δe/°, −0,20 ωx, −0,27 ωy, −0,0015 δr/°, 0,09·cy², −0,1 pri páde),
//   S = 18,8 m², b = 9,11 m, c̄ = 2,15 m, m = 4 100 kg, motor AI-25TL (otáčky n1, τ = 4 s, ťah v kgf),
//   atmosféra, rozsah kormidiel ±30° / ±17° / ±30°, plyn 0,55 (voľnobeh) … 1.
// SÚSTAVY: originál počíta v ruskej telesnej sústave (x dopredu, y hore, z doprava), hra v štandardnej
//   (x dopredu, y doprava, z dole). Prevod: ωx = p, ωy = −r, ωz = q; Mx = L, My = −N, Mz = M;
//   cy = CL, cx = CD, cz = CY (bočná sila doprava); α a β majú v oboch rovnaký zmysel.
//   Výchylky kormidiel sú v origináli v stupňoch – tu sa prepočítavajú z radiánov stavu.
// ZOTRVAČNOSTI: l39.py má Ix, Iy, Iz = 535, 2310, 1890 a delí nimi momenty v N·m; zodpovedajú však
//   jednotkám kgf·m·s² z Pateva (535 kg·m² by pri rozpätí 9,5 m a 4,1 t bol polomer zotrvačnosti 0,36 m).
//   Hra ich preto násobí 9,81 (5 248 / 22 661 / 18 541 kg·m²) – rozhodnutie hry, nie originálu.
//   Os y je v l39.py ZVISLÁ: Iy = 2310 je zotrvačnosť v zatáčaní (dwy = My/Iy), Iz = 1890 v klopení nosa
//   (do 2026-12-09 boli v hre prehodené).
// DOPLNKY HRY (v origináli nie sú, všade označené): plynulý prechod do pádu (originál skáče z cy1 na cy5),
//   pokles vztlaku pri veľmi veľkom α a pád pri zápornom α, vztlakové klapky 0/25/45°, odpor podvozka,
//   bremien a brzdiacich klapiek, servo kormidiel 0,05 s, obmedzenie rýchlosti otáčania pri malej
//   rýchlosti, zem (podvozok, brzdy, tráva), nárazy a havárie. Pitch moment od klapiek sa nepočíta
//   (mz berie vztlak bez klapiek) – inak by pri 45° nestačila výškovka na vyrovnanie.
//
// Licencia pôvodného kódu (l39.py), ktorý je tu prepísaný do JavaScriptu:
//   MIT License – Copyright (c) 2026 Anastas Madzharov
//   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
//   associated documentation files (the "Software"), to deal in the Software without restriction,
//   including without limitation the rights to use, copy, modify, merge, publish, distribute,
//   sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
//   furnished to do so, subject to the following conditions:
//   The above copyright notice and this permission notice shall be included in all copies or
//   substantial portions of the Software.
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
//   NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
//   NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES
//   OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
//   CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
//
// VZHĽAD: L-39C Vzdušných síl OS SR po generálnej oprave – vrchné plochy FS 36270 Medium Grey a
// FS 36118 Gunship Grey, spodné plochy FS 36375 Light Ghost Grey, antireflexná plocha pred kabínou.
// Tvar a rozloženie škvŕn, taktické číslo a detaily (napr. motív 100. narodenín O. Smika na kýle,
// ktorý má stroj 5254) sú vlastné zjednodušenia podľa voľne dostupných fotiek – odhad.
// Rozmery skutočného L-39C: dĺžka 12,13 m, rozpätie 9,46 m (s koncovými nádržami), výška 4,77 m.
// Model: predok +z, hore +y, vpravo −x; počiatok v osi motorov, kolesá na y = −L39_GEARH.
const L39_GEARH=1.95, L39_LEN=12.13;      // výška osi motorov nad zemou pri vysunutom podvozku (reálny L-39 ~1,95 m)
// výška povrchu pod kolesami – surfaceH() vracia { h, seg }; ako referenčná výška je aktuálna
// výška bodu, aby sa stroj mohol postaviť aj na mostovku (surfaceH berie most len do 2,2 m)
const l39SurfH=(x,z,refY)=>surfaceH(x,z,refY===undefined? 1e4 : refY).h;
const L39={ on:false, built:false, group:null, type:'l39',
  parked:null,          // { x, z, h } – stojan / posledné odstavenie (pre interakciu „nastúpiť“)
  state:'parked',       // 'parked' | 'fly' | 'gone'
  st:{ x:0, y:0, z:0, n1:0, u:68, v:0, w:0, p:0, q:0, r:0, T:0, de:0, da:0, dr:0, aDot:0, dFx:0, dFy:0, dFz:0, dLx:0, dMy:0, dNz:0 },
  pos:JET.pos, q:JET.q, vel:(JET.vel||(JET.vel=new THREE.Vector3())),   // zdieľané so stíhačkou (kamera, zvuk, PVO, mapa)
  V:0, thr:0, spool:0, gear:true, gearT:1, ground:true, alpha:0, beta:0, nLoad:1, crashT:0, sink:0,
  inP:0, inY:0, tailT:0, hold:0, holdP:0, holdQ:0, holdR:0, hullDmp:0,
  M:0, vs:0, alphaDeg:0, wheelA:0, wheels:3, blink:0, steerN:0, noseSteer:null, pb:null,
  flap:0, flapT:0, brake:0, trim:0, aMax:.30, gearH:L39_GEARH, sig:1, aS:340, rho:1.225,
  surf:[], noz:[], lights:[], gearParts:[], mainGear:[], noseGear:null, doors:[], boom:null,
  snd:null, cs:{ p:0, r:0, y:0 }, sas:true, rLp:0, offT:0, stallT:0, buffet:0, aPrev:0, hudOn:false };

/* ============ A. LETOVÝ MODEL (predloha: l39.py, L39-aero-model, licencia MIT) ============ */
const L39_D2R=Math.PI/180;
const L39M={
  S:18.8, b:9.11, c:2.15,  // plocha krídla [m²], rozpätie a stredná tetiva [m]            (l39.py)
  m:4100,                  // hmotnosť [kg]                                                (l39.py)
  Ix:535*9.81, IyPitch:1890*9.81, IzYaw:2310*9.81, Ixz:0,   // kgf·m·s² z l39.py → kg·m²; l39.py: Iy (zvislá os) = zatáčanie, Iz = klopenie
  deMax:30*L39_D2R, daMax:17*L39_D2R, drMax:30*L39_D2R,     // rozsah výškovky, krideliek, smerovky (l39.py)
  TAct:0.05,               // časová konštanta serva kormidiel [s] – doplnok hry
  g:9.81,
  hMax:13000,              // najväčšia výška modelu [m]
  aStall:.29,              // menovitý medzný uhol nábehu pre HUD a výstrahy [rad] (cy6 pri M 0,15 je 0,29)
  flapCL:.0215,         // nárast CL na stupeň vyosenia vzperiek – doplnok hry (odhad)
  flapCD:.0020,         // nárast CD na stupeň vyosenia vzperiek – doplnok hry (odhad; pri 45° ΔCD 0,09, indukovaný
                        // odpor vztlaku klapiek pridáva 0,09·CL² v l39Aero – rozbeh s 45° ~570 m)
  cdGear:.020,          // odpor vysunutého podvozka – doplnok hry (odhad)
  cdStore:.004,         // odpor prídavných nádrží a kanónového puzdra – doplnok hry (odhad)
  cdBrake:.03,          // odpor vypustených brzdnych klapiek – doplnok hry (odhad)
  muRoll:.028,          // valivý odpor kolies na asfalte – doplnok hry
  rudRoll:.1,           // úprava hry: klopivý moment od smerovky (mx4) ×0,1 – v l39.py dáva plný pedál 3× viac ako plné krídelká
                        // (pri skutočných lietadlách ~10 %), lietadlo sa po kopnutí do pedálu okamžite prevrátilo; pravdepodobne iné jednotky (ako mx5)
  // TLMIČE (SAS) – doplnok hry, l39.py ich nemá: holandský krok má ζ ≈ 0,07, smerovka po kopnutí dlho kýva
  Kr:.8, KrWo:1.5, KrMax:6*L39_D2R,   // tlmič zatáčania: výchylka smerovky na r [s], vyplavenie [s] (ustálenú zákrutu nebrzdí), medza
  Kq:.1, KqMax:5*L39_D2R,             // tlmič sklonu: výchylka výškovky na q [s], medza
  muBrake:.42,          // brzdný súčiniteľ kolies na asfalte – doplnok hry
  muSide:1.15,          // bočný záber pneumatiky na asfalte (v násobku normálovej sily) – doplnok hry
  grassRoll:2.6, grassSide:.55,   // tráva: väčší valivý odpor a výrazne slabší bočný záber – odhad
  vGearMax:119          // najväčšia rýchlosť pre vysunutý podvozok [m/s] (430 km/h) – odhad, doplnok hry
};

// štandardná atmosféra presne ako atm() v l39.py: hustota a rýchlosť zvuku
function l39Atm(h){
  const H=Math.max(-500,Math.min(L39M.hMax+9000,h));
  const rho=1.225*Math.pow(Math.max(.02,1-H/44300),4.256);
  L39.sig=rho/1.225; L39.aS=20.047*Math.sqrt(Math.max(150,288.15-6.5e-3*H)); L39.rho=rho; return rho;
}
// nadmorská výška a výška nad terénom (rovnaký prepočet ako HUD stíhačky)
function l39AltM(){ return L39.pos.y-L39.gearH+(typeof DEM!=='undefined'&&DEM.ok? DEM.base-GEOID_N : 0); }
function l39Agl(){ return L39.pos.y-groundH(L39.pos.x,L39.pos.z)-L39.gearH; }

// polynóm ako np.polyval (prvý koeficient = najvyššia mocnina)
function l39Poly(c,x){ let r=0; for(let i=0;i<c.length;i++) r=r*x+c[i]; return r; }
// polynómy podľa Macha – coeffs(M) z l39.py (koeficienty doslovne)
const L39P={
  cx1:[4.6071,-8.7777,6.1683,-1.942,0.2661,-0.0122,0.023],
  cy1:[427.78,-1112.2,1037.3,-427.7,77.007,-4.6132,4.4158],
  cy5:[37.442,-74.654,44.817,-5.7505,-1.0525,0.1506,0.914],
  cy6:[-0.0388,-3.0388,4.059,-1.252,0.0462,0.3],
  my3:[-0.058718,0.10277,0.033169,0.19524],
  mz1:[-0.36451,0.36082,-0.1099,0.010243,0.042108],
  mz5:[268.56,-858.15,1093.7,-708.80,247.65,-45.782,4.0469,-0.12810,0.32999],
  mz11:[911.16,-2187.4,1861.9,-676.29,104.45,-5.2877,19.039],
  mz12:[2331.7,-5618.5,4904.8,-1904.4,323.05,-19.044,6.1631],
  mx1:[0.504,-1.133,0.7879,0,-0.2676,0.1421,-0.0306,0.0023,0.0015],
  mx4:[0.0015627,-0.0038264,0.0033264,0.0011537],
  // polynómy podľa cy (rhs() v l39.py)
  my5:[0.012580,-0.056991,0.0077878,0.14348,0.084738,0.16867],
  mx10:[-0.020544,0.072837,-0.010521,-0.15617,0.026120,0.14757,0.068556,0.070154],
  mx5:[0.0094,-0.0299,0.0238,-0.0685] };
// koeficienty pre dané M; polynómy sú fitované do ~M 0,8 – vyššie (L-39 tam nelieta) sa držia na okraji
const L39F={ M:-1 };
function l39Coeffs(M){
  const m=Math.max(0,Math.min(.8,M)); if(Math.abs(m-L39F.M)<1e-4) return L39F;
  L39F.M=m; for(const k of ['cx1','cy1','cy5','cy6','my3','mz1','mz5','mz11','mz12','mx1','mx4']) L39F[k]=l39Poly(L39P[k],m);
  return L39F;
}
const l39Mach=V=>Math.max(0,Math.min(.95,V/L39.aS));
// vztlak bez klapiek: cy_fun z l39.py; fak = 1 za medzným uhlom cy6(M), vtedy cy = cy5(M).
// Originál skáče z lineárnej vetvy rovno na cy5 – hra prechádza plynulo na 2° (doplnok hry), pri |α| nad
// 40° vztlak klesá k nule pri 90° a pri zápornom α je pád symetrický (originál ho nemá – doplnok hry).
const L39CY={ cy:0, fak:0 };
function l39CyFun(a,F){
  const lin=x=>-0.007+F.cy1*(x-0.012217), aw=.035, aNeg=-(F.cy6*.75);
  let cy, fak=0;
  if(a>F.cy6){ fak=Math.min(1,(a-F.cy6)/aw); cy=lin(F.cy6)*(1-fak)+F.cy5*fak; }
  else if(a<aNeg){ const t=Math.min(1,(aNeg-a)/aw); cy=lin(aNeg)*(1-t)-F.cy5*.6*t; }
  else cy=lin(a);
  const x=Math.abs(a); if(x>.7) cy*=Math.max(0,(Math.PI/2-x)/(Math.PI/2-.7));
  L39CY.cy=cy; L39CY.fak=fak; return L39CY;
}

/* prevod medzi sústavami: JET.q otáča MODEL (predok +z, hore +y, vpravo −x) do sveta;
   telesná sústava (x dopredu, y vpravo, z dole) je v modeli otočená pevnou maticou _l39B2M */
const _l39B2M=new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1), new THREE.Vector3(-1,0,0), new THREE.Vector3(0,-1,0));
const _l39B2Q=new THREE.Quaternion().setFromRotationMatrix(_l39B2M);
const _l39WB=new THREE.Matrix4(), _l39BW=new THREE.Matrix4(), _l39MR=new THREE.Matrix4();
const _l39V=new THREE.Vector3(), _l39W=new THREE.Vector3(), _l39Q=new THREE.Quaternion(), _l39DQ=new THREE.Quaternion();
function l39Basis(){ _l39MR.makeRotationFromQuaternion(JET.q); return _l39WB.multiplyMatrices(_l39MR,_l39B2M); }   // teleso → svet
function l39BasisInv(){ _l39BW.copy(l39Basis()).transpose(); return _l39BW; }                                      // svet → teleso
function l39Q2B(){ return _l39Q.copy(JET.q).multiply(_l39B2Q.invert()); }   // quaternion teleso → svet

// aerodynamické sily a momenty v aktuálnom stave → L39AC (rhs() z l39.py v štandardnej sústave osí)
const L39AC={ CL:0, CD:0, CY:0, Cl:0, Cm:0, Cn:0, V:0, M:0, q:0, a:0, b:0, cy:0 };
function l39Aero(S){
  const V=Math.max(6,Math.hypot(S.u,S.v,S.w)), rho=L39.rho, qbar=.5*rho*V*V, M=V/L39.aS;
  const a=Math.atan2(S.w,S.u), b=Math.asin(Math.max(-1,Math.min(1,S.v/V)));
  const F=l39Coeffs(M), C=l39CyFun(a,F), cy=C.cy;
  // výchylky kormidiel v stupňoch (derivácie podľa Pateva sú na 1°)
  const de=S.de/L39_D2R, da=S.da/L39_D2R, dr=S.dr/L39_D2R;
  // polynómy podľa cy sú fitované pre bežný let – mimo neho (pád, státie) sa cy pre ne drží v medziach
  const cyc=Math.max(0,Math.min(1.3,cy));
  const mx5=l39Poly(L39P.mx5,cyc), mx10=l39Poly(L39P.mx10,cyc), my5=l39Poly(L39P.my5,cyc);
  const hb=L39M.b/(2*V), hc=L39M.c/V;
  const AC=L39AC;
  AC.V=V; AC.M=M; AC.q=qbar; AC.a=a; AC.b=b; AC.cy=cy;
  AC.CL=Math.max(-1.5,Math.min(2.4,cy+L39M.flapCL*L39.flap/L39_D2R));   // + klapky (doplnok)
  // indukovaný odpor 0,09·cy² (l39.py) z celkového vztlaku – aj vztlak klapiek indukuje odpor
  AC.CD=F.cx1+0.09*AC.CL*AC.CL+L39M.flapCD*L39.flap/L39_D2R+(JET.gear? L39M.cdGear : 0)+L39M.cdStore+L39.brake*L39M.cdBrake;
  AC.CY=-0.96*b-dr*(1.4e-3+0.3e-3*M);
  // mx = da·mx1 − dr·mx4 + β·mx5 + b/2V·(−0,20·ωx − ωy·mx10), ωx = p, ωy = −r
  // OPRAVA hry: l39.py má +ωy·mx10, teda Cl_r = −mx10 < 0 – fyzikálne zle (zatáčanie doprava zrýchli ľavé
  // krídlo → náklon doprava, Cl_r > 0 ≈ CL/4); Stevens & Lewis, F-16 tab. DAMP: Clr = +0,113 pri α 5° (mx10 ≈ 0,11)
  AC.Cl=da*F.mx1-dr*F.mx4*L39M.rudRoll+b*mx5+hb*(-0.20*S.p+S.r*mx10);
  // mz = mz1 + cy·(0,048 − mz5) − 0,0154·δe − c/V·(mz11·ωz + mz12·α̇) − 0,1·fak, ωz = q
  AC.Cm=F.mz1+cy*(0.048-F.mz5)-0.0154*de-hc*(F.mz11*S.q+F.mz12*S.aDot)-0.1*C.fak;
  // N = −my, my = −0,0015·dr − β·my3 + b/2V·(my5·ωx − 0,27·ωy)
  AC.Cn=0.0015*dr+b*F.my3-hb*(my5*S.p+0.27*S.r);
  return AC;
}

// motor AI-25TL – engine() z l39.py doslovne (n1 otáčky [1/min], ťah v kgf → N); thr 0,55 = voľnobeh
const L39E={ dn1:0, P:0 };
function l39Engine(n1,V,H,thr){
  const maxn1=17600, maxV=277.8, a=20.047*Math.sqrt(Math.max(150,288.15-6.5e-3*H)), M=V/a;
  const fl5=thr>.55? 1 : 0;
  const Fn1=(1.351*thr**4-2.1284*thr**3+0.195*thr**2+1.1661*thr+0.418)*maxn1;
  const FnVol=6617.6+23.18*V+0.28*H, flVol=FnVol>Fn1? 1 : 0, tau=4;
  const Fn3=(-0.85187*(M/.85)**3+1.7075*(M/.85)**2+0.14143*(M/.85)-0.0026990)*640;
  const Fn4=(1.1423*thr**3-2.4282*thr**2+0.2863*thr+1.004)*640;
  L39E.dn1=(1/tau)*(-n1+(Fn1+0.236*H-Fn3-Fn4+(FnVol-Fn1)*flVol));
  const r=n1/maxn1;
  const Fp4=(14.425*r**5-29.718*r**4+22.187*r**3-6.7024*r**2+0.8218*r-0.00005)*640;
  const v=V/maxV; const Fp8=(v>.74? -1 : 15.207*v**4-26.538*v**3+13.728*v**2-4.1316*v+0.73637)*95;
  const h=H/18000; const Fp1=(h>.75? 0 : 9.159*h**4-16.24*h**3+8.126*h**2-2.022*h+1.0019)*900;
  const Fp2=1.181*v**4-3.382*v**3+3.94*v**2-2.077*v+0.995;
  const Fp3=2.17*r**4-0.102*r**3-1.64*r**2+0.6*r-0.004;
  const hh=H/12500; const Fp5=(hh>.8? -1 : 1.007*hh**2-2.4956*hh+0.3635)*455;
  const Fp6=r<.8? 0 : 32.32*r**5-67.05*r**4+48.74*r**3-14.42*r**2+1.42*r-0.0001;
  const Fp7=r>.8? 0 : 1;
  L39E.P=Math.max(0,(Fp4+Fp7*Fp8+fl5*(Fp1*Fp2*Fp3+Fp5*Fp6))*9.81);   // záporný ťah pri vypnutom motore nedáva zmysel
  return L39E;
}
// ustálené otáčky pre daný plyn (štart na dráhe s bežiacim motorom)
function l39N1Eq(V,H,thr){ let n=0; for(let i=0;i<600;i++) n+=l39Engine(n,V,H,thr).dn1*.2; return n; }

/* jeden integračný krok dĺžky h (Runge–Kutta 1. rádu; vonkajšok volá kroky ≤ 10 ms).
   Sily: ťah pozdĺž osi x, aerodynamika v sústave letu stočenej o α a β (AeroSim CX, CZ, CY), tiaž. */
function l39Step(h,S){
  l39Atm(l39AltM());
  const AC=l39Aero(S), qS=AC.q*L39M.S, ca=Math.cos(AC.a), sa=Math.sin(AC.a), cb=Math.cos(AC.b), sb=Math.sin(AC.b);
  // sila: ťah pozdĺž osi x telesa, odpor + vztlak + bočná sila v sústave letu otočenej o α a β do telesa
  let Fx=qS*(-AC.CD*ca*cb-AC.CY*ca*sb+AC.CL*sa)+S.T;
  let Fy=qS*(-AC.CD*sb+AC.CY*cb);
  let Fz=qS*(-AC.CD*sa*cb-AC.CY*sa*sb-AC.CL*ca);
  let Lm=qS*L39M.b*AC.Cl, Mm=qS*L39M.c*AC.Cm, Nm=qS*L39M.b*AC.Cn;
  // Na zemi berieme z podvozkových síl posuvné sily a moment zatáčania; momenty náklonu
  // a sklonu preberá kinematika podvozka v l39Ground (tužé kolesá by inak rozhoupával os kolmo).
  if(JET.ground){ l39Ground(S,h); Fx+=S.dFx; Fy+=S.dFy; Fz+=S.dFz; Nm+=S.dNz; }
  // tiaž v telesnej sústave
  l39BasisInv(); _l39W.set(0,-L39M.g,0).applyMatrix4(_l39BW);
  // pohybové rovnice telesa
  const du=(Fx/L39M.m+S.r*S.v-S.q*S.w+_l39W.x), dv=(Fy/L39M.m+S.p*S.w-S.r*S.u+_l39W.y), dw=(Fz/L39M.m+S.q*S.u-S.p*S.v+_l39W.z);
  // Eulerove rovnice pre symetrické teleso s deviacným momentom zotrvačnosti Ixz v rovine symetrie
  // (l39.py má Ixz = 0):  Ixx·ṗ − Ixz·ṙ = L + Ixz·p·q − (Izz − Iyy)·q·r
  //                     −Ixz·ṗ + Izz·ṙ = N + (Ixx − Iyy)·p·q − Ixz·q·r
  //                       Iyy·q̇       = M − (Ixx − Izz)·p·r − Ixz·(p² − r²)
  const Ix=L39M.Ix, Iy=L39M.IyPitch, Iz=L39M.IzYaw, Ixz=L39M.Ixz, det=Ix*Iz-Ixz*Ixz;
  const A=Lm+Ixz*S.p*S.q-(Iz-Iy)*S.r*S.q, C=Nm+(Ix-Iy)*S.p*S.q-Ixz*S.q*S.r;
  const dp=(Iz*A+Ixz*C)/det, dr=(Ixz*A+Ix*C)/det;
  const dq=(Mm-(Ix-Iz)*S.p*S.r-Ixz*(S.p*S.p-S.r*S.r))/Iy;
  S.u+=du*h; S.w+=dw*h;
  if(JET.ground && L39.hold>0){
    // POZEMNÝ REŽIM: kolesá viažu bočný pohyb a orientáciu stroja (ciele počíta l39Ground)
    const g=L39.hold, kp=Math.min(1,h*8)*(1-g), kc=Math.min(1,h*8)*g;
    S.v+=dv*h*kp+(0-S.v)*kc;      S.p+=dp*h*kp+(L39.holdP-S.p)*kc;
    S.q+=dq*h*kp+(L39.holdQ-S.q)*kc;  S.r+=dr*h*kp+(L39.holdR-S.r)*kc;
  } else {
    S.v+=dv*h; S.p+=dp*h; S.q+=dq*h; S.r+=dr*h;
    if(JET.ground && L39.hullDmp){ const kd=1-L39.hullDmp; S.p*=kd; S.q*=kd; S.r*=kd; }
  }
  // medze integrovania – model platí do ~330 m/s a ~300 °/s; mimo toho by explicitná integrácia narosla do NaN
  S.u=Math.max(-40,Math.min(330,S.u)); S.v=Math.max(-160,Math.min(160,S.v)); S.w=Math.max(-160,Math.min(160,S.w));
  S.p=Math.max(-5.2,Math.min(5.2,S.p)); S.q=Math.max(-5.2,Math.min(5.2,S.q)); S.r=Math.max(-5.2,Math.min(5.2,S.r));
  // uhol nábehu na ďalší krok (α̇ pre členy s α̇) – derivácia podľa času z aktuálnych derivácií
  const aNew=Math.atan2(S.w+dw*h,S.u+du*h);
  S.aDot=Math.max(-3,Math.min(3,(aNew-AC.a)/h));
  // poloha a orientácia
  l39Basis(); _l39V.set(S.u,S.v,S.w).applyMatrix4(_l39WB);
  L39.pos.x+=_l39V.x*h; L39.pos.y+=_l39V.y*h; L39.pos.z+=_l39V.z*h;
  L39.vel.copy(_l39V);
  // uhlová rýchlosť (teleso → model) a integrácia quaternionu v lokálnom priestore
  _l39W.set(S.p,S.q,S.r).applyMatrix4(_l39B2M);
  _l39DQ.set(_l39W.x*h*.5,_l39W.y*h*.5,_l39W.z*h*.5,1).normalize();
  _l39Q0.copy(JET.q);
  JET.q.multiply(_l39DQ);
  JET.q.normalize();                       // drží jednotkovú dĺžku (explicitná integrácia by pomaly unikal)
  /* OTÁČANIE OKOLO HLAVNÝCH KOLIES: stroj, čo na zemi dvíha nos, sa otáča okolo hlavného podvozka
     a nie okolo ŤS. Bez rovnakej posuvnej korekcie by rotačná rýchlosť tlačila kolesá do dráhy,
     pružiny by stroj nadvihli a sklon by sa rozhoupal. */
  if(JET.ground && L39.hold>0){
    _l39P.set(0,-L39_GEARH,L39G.wheels[0].z).applyQuaternion(_l39Q0);
    _l39R.set(0,-L39_GEARH,L39G.wheels[0].z).applyQuaternion(JET.q);
    L39.pos.x-=_l39R.x-_l39P.x; L39.pos.y-=_l39R.y-_l39P.y; L39.pos.z-=_l39R.z-_l39P.z;
    L39.vel.y+=(_l39P.y-_l39R.y)/h;         // ŤS pri rotácii mierne stúpa – stroj sedí na hlavnom podvozku
  }
}

/* ovládanie – klávesnica a dotykové ovládanie (rovnaké rozdelenie ako pri stíhačke).
   Os v rozsahu −1…1: pitch kladný = ťah k sebe (nos hore), roll kladný = doprava, yaw kladný = nožný pedal vpravo */
function l39Input(dt){
  const k=keys, live=JET.on&&state==='drive'&&JET.crashT<=0;
  const ax={ thr:JET.thr||0, pitch:0, roll:0, yaw:0, trim:JET.trim||0 };
  if(!live) return ax;
  if(k['PageUp']) ax.thr=Math.min(1,ax.thr+dt*.55);
  if(k['PageDown']) ax.thr=Math.max(0,ax.thr-dt*.55);
  JET.thr=ax.thr;
  ax.pitch=(k['KeyS']||k['ArrowDown']?1:0)-(k['KeyW']||k['ArrowUp']?1:0)+(IS_TOUCH? -(TOUCH.up?1:0)+(TOUCH.down?1:0) : 0);
  ax.roll=(k['KeyD']||k['ArrowRight']?1:0)-(k['KeyA']||k['ArrowLeft']?1:0)+(IS_TOUCH? TOUCH.steer : 0);
  // pedál z klávesnice nabieha plynulo (~0,7 s na plnú výchylku) – skok na plných 30° smerovky za 0,05 s
  // pôsobil ako kopnutie do pedálu a lietadlo sa prudko stáčalo; pustenie vracia rýchlejšie
  const yT=(k['KeyE']?1:0)-(k['KeyQ']?1:0), y0=L39.yawK||0;
  L39.yawK= yT===0? y0-Math.sign(y0)*Math.min(Math.abs(y0),dt*3) : y0+Math.max(-dt*1.4,Math.min(dt*1.4,yT-y0));
  ax.yaw=L39.yawK*(JET.ground? 1 : .5);                 // vo vzduchu klávesa = polovičný pedál (plných 30° dáva šmyk ~15°); na zemi plný kvôli riadeniu kolesa
  if(k['KeyT']) ax.trim+=dt*.06; if(k['KeyR']) ax.trim-=dt*.06;      // vyvažovanie kolieskom (T / R)
  JET.trim=Math.max(-L39M.deMax,Math.min(L39M.deMax,ax.trim)); ax.trim=JET.trim;
  ax.pitch=Math.max(-1,Math.min(1,ax.pitch)); ax.roll=Math.max(-1,Math.min(1,ax.roll)); ax.yaw=Math.max(-1,Math.min(1,ax.yaw));
  L39.inP=ax.pitch; L39.inY=ax.yaw;                     // poloha kniplov aj pre pozemnú kinematiku
  return ax;
}

/* ==== B. ZEM – kontaktné body, podvozkové pružiny, valenie, riadenie (doplnok hry) ==== */
/* Všetko, čo sa môže dotknúť povrchu, je jeden kontaktný bod: tri kolesá a driek trupu
   (chvost, brucho, príď). Body sú v modelovej sústave (x vpravo −, y hore, z dopredu) a poloha
   aj sily používajú tú istú rotáciu (_l39RM) – keby geometria a sily počítali orientáciu
   rozdielne, lietadlo by sa na zemi okamžite rozkmitalo.
   Skutočný L-39: rozvor 4,55 m (hlavné kolesá 0,55 m za ŤS, predné 4,48 m pred ŤS),
   rozchyl hlavného podvozka 3,5 m. Tuhosť, tlmenie, trenie a bočný záber pneumatík letový model
   neobsahuje – letový model je len pre voľný let, preto sú odhad. */
const L39G={
  k:4.2e5, c:1.7e4,             // pružina a tlmič podvozku [N/m, N·s/m] – odhad
  stroke:.04, pull:2.5e3,       // vôľa prudenia a najväčšia ťažná sila podvozka (koleso neodskočí)
  kH:4.0e5, cH:2.6e4,           // drak trupu je tuhý, ale pri podretí musí Pohltiť energiu
  muSide:L39M.muSide,           // bočný záber pneumatiky na asfalte (v násobku normálovej sily)
  Cal:1.2e5, Cdv:9e3,           // bočná sila z uhla sklzu kolesa [N/rad] a z rýchlosti sklzu [N·s/m]
                                // (pri tuhosti 1,2·10⁵ sa pneumatika „chytí“ už pri sklze ~10°, čo
                                // zodpovedá skutočnej pneumatike – pri mäkšej by chvost podmetal)
  steer:.32, base:5.03,         // najväčší uhol stočenia predného kolesa [rad], rozvor podvozka [m]
  rotRate:.087, rotV:55,        // rýchlosť otáčania pri plnom potiahnutí [rad/s] (5 °/s) pri 55 m/s,
                                // pod ňou klesá s druhou mocninou rýchlosti – ako klesá účinnosť výškovky
  rateMax:.35,                  // najväčšia rýchlosť zatáčania na zemi [rad/s] (~20 °/s)
  latA:5.2,                     // najväčšie bočné pretáčenie na brzdách pneumatík [m/s²]
  // Podvozok drží orientáciu, kým nesedí na kolesách – teda až do odtrhnutia, nie len do 40 m/s.
  // Meranie 2026-12-07: pri 45 m/s bez viazania sa stroj bez zásahu za 0,5 s stočil o 60 ° a za 2 s
  // otočil o 180 ° – náklon a sklon totiž v l39Step zabezpečuje práve toto viazanie (momenty podvozkových
  // síl sa tam vedome ignorujú) a voľná rotácia ich nenahradí. Zmena tuhosti/tlmenia pneumatík nepomohla,
  // s viazaním po 68 m/s behala L-39 po dráhe rovnobežne až k odtrhnutiu.
  holdV0:30, holdV1:68,         // do 30 m/s viaže orientáciu podvozek naplno, nad 68 m/s preberá kormidlo
  wheels:[ {z:-.55,sx:1.75}, {z:-.55,sx:-1.75}, {z:4.48,sx:0} ],   // sx = rameno rozchylu (kladné vľavo)
  // body, ktoré sa smú dotknúť až po kolesách: chvost (odhad z fotiek – geometria dáva ~20°,
  // reálny L-39 začne driet o nie skôr), brucho pod kabinou a príď.
  hull:[ {z:-5.4,y:-.40,tail:true}, {z:-1.0,y:-1.17}, {z:2.2,y:-1.29}, {z:4.6,y:-1.03} ]   // podľa modelu (brucho y −0,89, spodok chvosta −0,40 v stanici 11,6)
};
const _l39R=new THREE.Vector3(), _l39F=new THREE.Vector3(), _l39U=new THREE.Vector3(), _l39P=new THREE.Vector3();
const _l39Vp=new THREE.Vector3(), _l39Rr=new THREE.Vector3(), _l39Fw=new THREE.Vector3(), _l39E=new THREE.Vector3();
const _l39RM=new THREE.Matrix4();
const _l39Q0=new THREE.Quaternion();   // rotácia pred integračným krokom (korekcia okolo podvozka)   // rotácia modelovej sústavy (predok +z) → svet (podvozkové sily)
// zostaví rotáciu a vodorovné osi stroja; s 'S' doplní aj uhlovú rýchlosť vo svete
function l39GroundBasis(S){
  _l39RM.makeRotationFromQuaternion(JET.q);                           // model → svet
  _l39F.set(0,0,1).applyMatrix4(_l39RM);                              // pozdĺžna os trupu vo svete
  _l39U.copy(_l39F); _l39U.y=0;
  if(Math.hypot(_l39U.x,_l39U.z)<1e-4) _l39U.set(1,0,0);                 // kolmý let – os sa nedá použiť
  _l39U.normalize();
  _l39R.set(-_l39U.z,0,_l39U.x);                                      // vodorovný vektor doprava
  if(S) _l39W.set(S.p,S.q,S.r).applyMatrix4(_l39B2M).applyMatrix4(_l39RM);
  return _l39RM;
}
function l39GearDown(){ return JET.gear && L39.gearT>.9; }   // JET.gear je živý prepínač (L39.gear sa len kreslí)
/* Výška najnižšieho kontaktného bodu nad povrchom (dráha, tráva, most). Riadi dotyk so zemou,
   odtrhnutie a výšku podvozka v HUD – preto musí počítať z rovnakých bodov ako sily. */
function l39AglGear(){
  l39GroundBasis();
  let low=Infinity;
  const pts=[];
  if(l39GearDown()) for(const w of L39G.wheels) pts.push([w.sx,-L39_GEARH,w.z]);
  for(const b of L39G.hull) pts.push([0,b.y,b.z]);
  for(const p of pts){
    _l39P.set(p[0],p[1],p[2]).applyMatrix4(_l39RM);
    const py=L39.pos.y+_l39P.y;
    low=Math.min(low, py-l39SurfH(L39.pos.x+_l39P.x, L39.pos.z+_l39P.z, py+2));
  }
  if(!isFinite(low)) low=L39.pos.y-groundH(L39.pos.x,L39.pos.z)-L39_GEARH;
  return low;
}
/* Sily od povrchu: v každom kontaktnom bode pružina a tlmič, trenie v smere jazdy, bočný záber
   pneumatiky a stočené predné koleso. Súčet sa dáva do telesnej sústavy ako sila a moment k ŤS,
   preto lietadlo pri rotovaní sedí na hlavnom podvozku a predné koleso sa ľahne až pri zdvihnutí nosa. */
function l39Ground(S,h){
  l39GroundBasis(S);
  const g0=groundH(L39.pos.x,L39.pos.z), vgs=Math.hypot(L39.vel.x,L39.vel.z);
  // STOČENIE PREDNÉHO KOLESA: uhol rýchlo klesá s rýchlosťou – na rolovaní je polomer otáčania
  // asi 11 m, ale pri vyššej rýchlosti by plné pootočenie okamžite podvrátilo podvozek.
  const steer=L39.cs.y*L39G.steer/(1+(vgs/18)*(vgs/18));
  L39.steerN=steer;                        // uhol stočenia (L39.noseSteer je grafická osa kolesa!)
  // TRÁVA: kolesá majú väčší valivý odpor a výrazne slabší bočný záber (L-39 na tráve „pláva“)
  const paved=typeof letiskoOnPaved==='function'? letiskoOnPaved(L39.pos.x,L39.pos.z) : true,
    muRoll=L39M.muRoll*(paved? 1 : L39M.grassRoll), muSide=L39G.muSide*(paved? 1 : L39M.grassSide);
  L39._fgx=0; L39._fgy=0; L39._fgz=0; L39._mgx=0; L39._mgy=0; L39._mgz=0;
  let Ny=0, wheelN=0, hullN=0, sink=0, penMax=0;
  const down=l39GearDown();
  /* 1) zoznam kontaktov – najprv poloha a normálová sila, potom trenie (potrebuje rýchlosť bodu) */
  const cs=[];
  if(down) for(const w of L39G.wheels) cs.push({ x:w.sx, y:-L39_GEARH, z:w.z, wheel:true });
  for(const b of L39G.hull) cs.push({ x:0, y:b.y, z:b.z, wheel:false, tail:!!b.tail });
  for(const c of cs){
    _l39P.set(c.x,c.y,c.z).applyMatrix4(_l39RM);                      // rameno k ŤS vo svete
    const py=L39.pos.y+_l39P.y, sh=l39SurfH(L39.pos.x+_l39P.x, L39.pos.z+_l39P.z, py+2), pen=sh-py;
    if(pen<=0) continue;
    _l39Vp.copy(L39.vel).add(_l39Rr.copy(_l39P).cross(_l39W));         // rýchlosť kontaktného bodu
    // Tlmenie je aj pri zdvíhaní (prudenie má odpor v oboch smeroch) a koleso je viazané k draku –
    // podvozok dokáže aj ťahať (najviac L39G.pull). Bez toho by kolesá pri klesaní odskočili,
    // potom by znova udreli a lietadlo by sa na rolovani samo rozkmitalo do piruety.
    let N=c.wheel? L39G.k*(pen+L39G.stroke)-L39G.c*_l39Vp.y-L39G.k*L39G.stroke
                 : L39G.kH*Math.min(pen,.3)-L39G.cH*_l39Vp.y;
    N=Math.max(c.wheel? -L39G.pull : 0, Math.min(N, c.wheel? 2.4e5 : 4e5));
    if(N<=0 && !c.wheel) continue;
    if(pen<-L39G.stroke) continue;
    const Nf=Math.max(0,N);                                           // trenie patrí len tlaku
    c.pen=pen; c.N=N; c.py=py;
    Ny+=N; if(c.wheel) wheelN++; else hullN++;
    sink=Math.min(sink,_l39Vp.y); penMax=Math.max(penMax,pen);
    if(c.tail && vgs>16) S.tailStrike=true;
    _l39Fw.set(0,N,0);
    const vl=_l39Vp.dot(_l39U);
    if(c.wheel){
      // trenie v smere jazdy (valivý odpor + brzda); pri státí samovoľne vymizne, inak by stroj sám išiel vzad
      const mu=muRoll+L39.brake*L39M.muBrake, fd=Math.min(mu*Nf, Math.abs(vl)*Nf*18+mu*Nf*.5);
      _l39Fw.addScaledVector(_l39U, -Math.sign(vl)*fd);
      // BOČNÝ ZÁBER: sila rastie s uhlom sklzu kolesa (až potom s rýchlosťou sklzu) a je orezaná
      // trením μ·N. Koleso ide tam, kam je otočené – preto lietadlo zatočí a nie len nekĺže do boku.
      if(c.x) _l39E.copy(_l39R);
      else _l39E.copy(_l39R).multiplyScalar(Math.cos(steer)).addScaledVector(_l39U, -Math.sin(steer));
      const slip=_l39Vp.dot(_l39E), al=Math.atan2(slip, Math.max(3.5,Math.abs(vl)));
      _l39Fw.addScaledVector(_l39E, -Math.max(-muSide*Nf, Math.min(muSide*Nf, L39G.Cal*al+slip*L39G.Cdv)));
    } else {
      // driek trupu o povrch – šmýkanie všetkými smermi, kov o asfalt (trenie 0,7)
      _l39Fw.addScaledVector(_l39U, -Math.max(-.7*Nf, Math.min(.7*Nf, vl*.7*Nf*4)));
      _l39Fw.addScaledVector(_l39R, -Math.max(-.7*Nf, Math.min(.7*Nf, _l39Vp.dot(_l39R)*.7*Nf*4)));
    }
    L39._fgx+=_l39Fw.x; L39._fgy+=_l39Fw.y; L39._fgz+=_l39Fw.z;
    _l39Vp.copy(_l39P).cross(_l39Fw);                                 // moment sily k ŤS
    L39._mgx+=_l39Vp.x; L39._mgy+=_l39Vp.y; L39._mgz+=_l39Vp.z;
  }
  /* POZEMNÝ REŽIM – doplnok hry. Letový model (l39.py) platí pre voľný let: pri rýchlosti
     rolovania v ňom kormidlá takmer nič neotočia a podvozkové sily (kolesá sú tužé body bez
     deformácie pneumatiky) by sklon a náklon rozhoupali. Kým sú kolesá na zemi, orientáciu aj
     bočný pohyb viaže kinematika podvozka; nad L39G.holdV1 (rýchlosť, kde už stroj letí) autorita
     mizne a preberá kormidlo. Posuvné sily, odpruženie a nárazy ostávajú fyzikálne. */
  const W=L39M.m*L39M.g;
  const hold=wheelN&&Ny>.25*W? Math.max(0,Math.min(1,1-(vgs-L39G.holdV0)/(L39G.holdV1-L39G.holdV0))) : 0;
  // SKLON: pilot velí rýchlosť otáčania, medzuje ju chrbát alebo príď trupu
  const qAuth=Math.min(1,(vgs/L39G.rotV)*(vgs/L39G.rotV));            // účinnosť výškovky rastie s r²
  let qT=Math.max(-1,Math.min(1,L39.inP||0))*L39G.rotRate*qAuth;
  if(S.tailStrike && qT>0) qT=0;                                        // chrbát trupu je na zemi
  for(const c of cs) if(!c.wheel && c.pen>0 && c.z>0 && qT<0) qT=0;     // príď narazil do dráhy
  // NÁKLON: kolesá držia stroj vodorovne – krídlo o dráhu znamená zlomené krídelko
  const pT=Math.max(-.25,Math.min(.25, -l39Bank()*.9));
  // ZATÁČANIE: kolesá sa nešmýkajú, takže polomer stopy = rozvor / tan uhla predného kolesa
  const rCap=Math.min(L39G.rateMax, L39G.latA/Math.max(3,vgs));   // obmedzenie, aby pneumatiky neboli smýkané
  const rT=Math.max(-rCap,Math.min(rCap, vgs*Math.tan(steer)/L39G.base));
  L39.hold=hold; L39.holdP=pT; L39.holdQ=down? qT : 0; L39.holdR=rT;
  // driek trupu o povrch (podvozek zasunutý) – konštrukcia sa láme, uhlové rýchlosti hasnú
  L39.hullDmp= (!wheelN && hullN)? Math.min(1,h*3) : 0;
  L39.wheels=wheelN; L39.hullHit=hullN; L39.pen=penMax;
  L39.sinkMain=down? sink : 0; L39.sink=-Math.min(sink,l39GearDown()? 0 : sink);
  L39._N=Ny;
  if(hullN||wheelN){                                                  // sily a momenty do integrácie
    _l39W.set(L39._fgx,L39._fgy,L39._fgz).applyMatrix4(l39BasisInv());
    S.dFx=_l39W.x; S.dFy=_l39W.y; S.dFz=_l39W.z;
    _l39W.set(L39._mgx,L39._mgy,L39._mgz).applyMatrix4(l39BasisInv());
    S.dLx=_l39W.x; S.dMy=_l39W.y; S.dNz=_l39W.z;
  } else { S.dFx=S.dFy=S.dFz=0; S.dLx=S.dMy=S.dNz=0; }
  return Ny;
}

/* ==== C. KROK HRY – riadenie, oneskorenia, odtrhnutie a dosadnutie ==== */
const L39_CEIL=13500;                   // strop hry (model platí do 13 km, vyššie už nedáva zmysel)

// príkaz kormidiel = výchylka od pilota + vyvažovanie (L-39 nemá tlmič – originál ho tiež nemá); servo 0,05 s.
// Znamienka podľa l39.py: kladná výškovka sklápa nos dole (−0,0154/°), kladné kridelká náklon doprava
// (mx1 > 0), kladná smerovka nos doprava (N = +0,0015/°). Motor: otáčky n1 s τ = 4 s (l39Engine).
function l39Control(h,I,S){
  /* OBMEDZENIE RÝCHLOSTI OTÁČANIA – doplnok hry. Výškovka je priamy povel výchylky a bez medze
     ju podržanie S roztočí: pri 185 km/h bol po 2 s náklon 27 ° a po 4 s 77 ° (α 174 °), stroj
     sa preklopil a havaroval (meranie 2026-12-07). Pilot takú rýchlosť nedá – otáča maximálne
     ~10 °/s. Medza rastie s druhou mocninou rýchlosti (ako účinnosť výškovky), nad ~72 m/s už
     nič neobmedzuje, takže ostré zákruty zostávajú. Autorita kniplu pri nej plynulo mizne,
     takže stroj drží medznú rýchlosť otáčania a netlačí sa do ďalšej výchylky. */
  const Vc=Math.max(6,Math.hypot(S.u,S.v,S.w)), vk=Math.max(.15,Math.min(1.6,(Vc/L39G.rotV)*(Vc/L39G.rotV)));
  const qLim=L39G.rotRate*2.3*vk;
  // autorita kniplu klesá k nule, keď rýchlosť otáčania dosiahne medzu (plynulé, bez cvakania)
  let aq=1;
  if(I.pitch>0) aq=Math.max(0,Math.min(1,(qLim-S.q)/qLim));
  else if(I.pitch<0) aq=Math.max(0,Math.min(1,(qLim+S.q)/qLim));
  // vyváženie posúva neutrál výškovky; T (kladné vyváženie) musí ťahať nos hore rovnako ako S
  let deC=Math.max(-L39M.deMax,Math.min(L39M.deMax, -I.pitch*aq*L39M.deMax - I.trim));
  const daC=Math.max(-L39M.daMax,Math.min(L39M.daMax, I.roll*L39M.daMax));
  let drC=Math.max(-L39M.drMax,Math.min(L39M.drMax, I.yaw*L39M.drMax));
  // tlmiče (doplnok hry) – len vo vzduchu. Smerovka dostáva r cez vyplavenie (horná priepusť), takže
  // proti ustálenej zákrute nepracuje, len proti kývaniu; výškovka priamo q. Zosilnenie klesá s rýchlosťou
  // (účinnosť kormidla rastie s V², aerodynamické tlmenie s V) – vztiahnuté na 100 m/s.
  if(!JET.ground && L39.sas){
    const ks=Math.max(.5,Math.min(2,100/Vc));
    L39.rLp+=(S.r-L39.rLp)*Math.min(1,h/L39M.KrWo);
    deC=Math.max(-L39M.deMax,Math.min(L39M.deMax, deC+Math.max(-L39M.KqMax,Math.min(L39M.KqMax, L39M.Kq*ks*S.q))));   // q > 0 (nos hore) → výškovka nadol (+)
    drC=Math.max(-L39M.drMax,Math.min(L39M.drMax, drC-Math.max(-L39M.KrMax,Math.min(L39M.KrMax, L39M.Kr*ks*(S.r-L39.rLp)))));   // r > 0 (nos doprava) → smerovka doľava
  } else L39.rLp=S.r;   // vypnutý alebo na zemi: filter sleduje r, aby zapnutie necuklo smerovkou
  const kk=1-Math.exp(-h/L39M.TAct);
  S.de+=(deC-S.de)*kk; S.da+=(daC-S.da)*kk; S.dr+=(drC-S.dr)*kk;
  // plyn hry 0…1 → páka l39.py 0,55 (voľnobeh) … 1. Odstavený stroj má motor vypnutý (S.engOn false):
  // naštartuje sa až pridaním plynu (doplnok hry), dovtedy otáčky dobiehajú k nule a ťah je nulový –
  // vzorec l39.py dáva aj pri n1 = 0 asi 0,7 kN (člen Fp8), čo by stroj tlačilo dopredu
  if(!S.engOn && I.thr>.001){ S.engOn=true; if(typeof showMsg==='function') showMsg('Motor štartuje',1200); }
  if(S.engOn){ const E=l39Engine(S.n1||0, Math.max(0,S.u), Math.max(0,l39AltM()), .55+.45*I.thr);
    S.n1=Math.max(0,(S.n1||0)+E.dn1*h); S.T=E.P; }
  else { S.n1=Math.max(0,(S.n1||0)*(1-h/4)); S.T=0; }
  L39.spool=Math.min(1,S.n1/17600);
  L39.cs.y+=(I.yaw-L39.cs.y)*(1-Math.exp(-h*.9));      // natočenie predného kolesa (riadenie na zemi)
}

// náklon, sklon a kurz z quaternionu (kvôli HUD a kontrolám pri pristátí)
// kurz v hracej sústave (dopredu = (cos h, sin h)) – pozor, nie kompasový azimut!
// prepínač tlmičov (páčkový vypínač na doske – l39SasSwitch, a kláves Y) – predvolene zapnuté
function l39SasToggle(on){
  L39.sas= on===undefined? !L39.sas : !!on;
  if(typeof showMsg==='function' && on===undefined) showMsg(L39.sas? 'Tlmiče zatáčania a sklonu zapnuté' : 'Tlmiče vypnuté – smerovka kýva',1400);
  if(on===undefined && typeof audio!=='undefined' && audio.ctx && !audio.muted){   // cvaknutie páčky
    const c=audio.ctx, t=c.currentTime, o=c.createOscillator(), gn=c.createGain();
    o.type='square'; o.frequency.setValueAtTime(1800,t); o.frequency.exponentialRampToValueAtTime(400,t+.03);
    gn.gain.setValueAtTime(.12,t); gn.gain.exponentialRampToValueAtTime(.001,t+.04); o.connect(gn); gn.connect(audio.master); o.start(t); o.stop(t+.05); }
}

/* ==== C2. AUTOPILOT (doplnok hry – skutočné L-39C/ZA autopilota nemá) ====
   Ovládanie podľa panelu režimov z bežných lietadiel (Garmin GFC / Boeing MCP), zjednodušené:
   AP – hlavný vypínač (aj kláves Z). Bez zvoleného režimu drží krídla vodorovne (ROL) a sklon (PIT).
   HDG – kurz podľa „kurzovej značky“ (okienko HDG), NAV – smer na maják letiska (ARK).
   ALT – drží zvolenú výšku (okienko ALT), VS – stúpa/klesá zvolenou rýchlosťou a pri zvolenej výške
   sa prepne na ALT (ALTS = zachytenie výšky pripravené). A/THR – automatický plyn drží rýchlosť SPD.
   Pohyb kniplom (W/S/A/D, joystick) AP odpojí, plyn (PgUp/PgDn) odpojí A/THR – ako v lietadle
   s výstražným tónom. Regulátory: vonkajšia slučka dáva želanú rýchlosť zmeny sklonu/náklonu,
   vnútorná ju dosahuje výchylkou (PD cez rýchlosť otáčania – len podľa uhla by kmital) a výškovku
   odľahčuje automatické vyváženie (ukazovateľ VYV sa preto hýbe). Zosilnenia sú ladené v hre, nie z L-39. */
/* ILS – doplnok hry: Tekovský Hrádok v skutočnosti ILS nemá (trávnaté športové letisko), parametre sú
   typické pre CAT I: zostupová rovina 3°, kurzový maják (LOC) 300 m za druhým koncom dráhy, plný výchyl
   ±2,5°; zostupový maják (GS) 150 m za prahom (výška nad prahom ~8 m – dráha má len 472 m), plný výchyl
   ±0,7°; dosah 18 km, LOC ±35° od osi, GS ±8°. Obidva smery dráhy majú vlastné ILS – aktívny je ten,
   ku ktorého prahu je lietadlo bližšie (prilietava k nemu). Čísla dráh 13/31 sú odhad z kurzu dráhy. */
const L39ILS={ gsDeg:3, locFS:2.5, gsFS:.7, locBack:300, gsIn:150, range:18000, rw:null };
function l39IlsRw(){
  if(L39ILS.rw) return L39ILS.rw;
  if(typeof LZT==='undefined' || !LZT.built || typeof lztLL!=='function') return null;
  const R=lztLL(LZT_RWY), L=Math.hypot(R[1].x-R[0].x,R[1].z-R[0].z), mk=(T,E)=>{
    const ux=(E.x-T.x)/L, uz=(E.z-T.z)/L, crs=(Math.atan2(ux,-uz)*L39_R2D+360)%360;
    return { x:T.x, z:T.z, y:groundH(T.x,T.z), ux, uz, crs, L, id:String(Math.round(crs/10)%36||36).padStart(2,'0') }; };
  return L39ILS.rw=[mk(R[0],R[1]), mk(R[1],R[0])];   // [0] prah SZ → let na JV (13), [1] prah JV → let na SZ (31)
}
// odchýlky pre polohu lietadla: loc/gs v stupňoch (kladné = lietadlo vpravo od osi / nad rovinou)
function l39Ils(){
  const RW=l39IlsRw(); if(!RW) return null;
  const P=L39.pos, C=L39ILS;
  const r=Math.hypot(P.x-RW[0].x,P.z-RW[0].z)<Math.hypot(P.x-RW[1].x,P.z-RW[1].z)? RW[0] : RW[1];
  const dx=P.x-r.x, dz=P.z-r.z, d=-(dx*r.ux+dz*r.uz), y=dx*(-r.uz)+dz*r.ux;   // d > 0 pred prahom, y > 0 vpravo
  const h=P.y-L39.gearH-r.y, dLoc=d+r.L+C.locBack, dGs=d+C.gsIn;
  const loc=Math.atan2(y,dLoc)*L39_R2D, locOk=dLoc>0 && Math.abs(loc)<35 && dLoc<C.range+r.L && !JET.ground;
  const gsA=Math.atan2(h,Math.max(1,dGs))*L39_R2D, gsOk=locOk && dGs>60 && Math.abs(loc)<8 && dGs<C.range;
  return { rw:r, id:r.id, crs:r.crs, d, y, h, loc, gs:gsA-C.gsDeg, locOk, gsOk, hPath:Math.tan(C.gsDeg*L39_D2R)*dGs };
}
const L39AP={ on:false, lat:'ROL', vert:'PIT', athr:false, locArm:false, gsArm:false, minT:false, hdg:0, alt:1000, altHold:1000, vs:5, spd:400,   // alt = predvoľba, altHold = držaná výška
  pitT:0, bankI:0, thdLp:0, vPrev:null, discT:0, athrDiscT:0, hits:[] };
// najmenšia rýchlosť pre autopilota podľa klapiek [km/h]: bez klapiek 240, 25° → 210, 45° → 185 (pád ~175 / ~150 km/h – odhad
// z letového modelu: bez klapiek je pri 200 km/h potrebný uhol nábehu blízko kritického, AP by stroj vyvažovaním pretiahol)
function l39ApVmin(){ return 240-Math.min(1,(L39.flap||0)/(45*L39_D2R))*55; }
const L39AP_LIM={ trim:15*L39_D2R, bank:25*L39_D2R, pit:18*L39_D2R, thd:3*L39_D2R, rollRate:8*L39_D2R, vsMax:25, spdMin:200, spdMax:700 };
function l39ApHdg(){ _l39F.set(0,0,1).applyQuaternion(JET.q); return (Math.atan2(_l39F.x,-_l39F.z)*L39_R2D+360)%360; }   // kompasový kurz
function l39ApBeep(f){ if(typeof jetWarnTone==='function') jetWarnTone(f,.11,.05); }
function l39ApClick(){
  if(typeof audio==='undefined' || !audio.ctx || audio.muted) return;
  const c=audio.ctx, t=c.currentTime, o=c.createOscillator(), gn=c.createGain();
  o.type='square'; o.frequency.setValueAtTime(2200,t); o.frequency.exponentialRampToValueAtTime(600,t+.02);
  gn.gain.setValueAtTime(.08,t); gn.gain.exponentialRampToValueAtTime(.001,t+.03); o.connect(gn); gn.connect(audio.master); o.start(t); o.stop(t+.04);
}
// zapnutie / vypnutie AP; why = dôvod odpojenia (výstražný tón a blikajúce AP)
function l39ApSet(on,why){
  const A=L39AP;
  if(on){
    if(JET.ground || !JET.on || JET.type!=='l39' || JET.crashT>0){ showMsg('Autopilot sa zapína len vo vzduchu',1400); return; }
    if(l39AoaLevel()>0){ showMsg('Autopilot: uhol nábehu je príliš veľký',1400); return; }
    A.on=true; A.discT=0; A.pitT=Math.max(-L39AP_LIM.pit,Math.min(L39AP_LIM.pit,l39Pitch())); A.bankI=0; if(A.vert==='ALT') A.altHold=l39AltM();
    if(A.lat==='ROL' && Math.abs(l39Bank())>5*L39_D2R) showMsg('AP: vyrovnávam krídla',1200);
    l39ApClick();
  } else if(A.on){
    A.on=false; A.discT=why? 3 : 0;
    if(why){ l39ApBeep([700,940,700,940,700]); showMsg('AUTOPILOT ODPOJENÝ – '+why,1800); } else { l39ApBeep([700,940]); showMsg('Autopilot vypnutý',1000); }
  }
}
function l39ApAthr(on,why){
  const A=L39AP;
  if(on){ if(!JET.on || JET.type!=='l39' || JET.crashT>0) return; A.athr=true; A.athrDiscT=0; A.vPrev=null; l39ApClick();
    if(JET.ground) showMsg('A/THR: plyn drží '+A.spd+' km/h',1200); }
  else if(A.athr){ A.athr=false; A.athrDiscT=why? 2.5 : 0; l39ApBeep([1200,1200]); showMsg(why? 'A/THR odpojený – '+why : 'A/THR vypnutý',1200); }
}
function l39ApMode(kind,m){
  const A=L39AP;
  if(m==='APR'){                                       // APR pripraví LOC aj GS; druhé stlačenie priblíženie zruší
    const I=l39Ils();
    if(A.locArm || A.lat==='LOC'){ A.locArm=A.gsArm=false; if(A.lat==='LOC') A.lat='ROL'; if(A.vert==='GS'){ A.vert='PIT'; A.pitT=l39Pitch(); } }
    else if(!I || !I.locOk){ showMsg('ILS: signál LOC nie je – leť k dráhe (do 18 km, ±35° od osi)',1800); return; }
    else { A.locArm=true; A.gsArm=true; A.minT=false; showMsg('ILS '+I.id+' – kurz '+String(Math.round(I.crs)).padStart(3,'0')+'°: LOC a GS pripravené',1600); }
    l39ApClick(); if(!A.on && !JET.ground) l39ApSet(true); return;
  }
  if(kind==='lat'){ A.lat= A.lat===m? 'ROL' : m; A.locArm=false; }
  else { A.gsArm=false; A.vert= A.vert===m? 'PIT' : m;
    if(A.vert==='PIT') A.pitT=l39Pitch();
    if(A.vert==='ALT') A.altHold=Math.abs(A.alt-l39AltM())<60? A.alt : l39AltM();   // tlačidlo ALT drží súčasnú výšku (predvoľbu, ak je blízko)
    if(m==='VS' && A.vert==='VS'){ const d=A.alt-l39AltM(); if(Math.abs(d)>30 && Math.sign(d)!==Math.sign(A.vs||1)) A.vs=-A.vs||Math.sign(d)*5; } }   // VS vždy k zvolenej výške
  l39ApClick();
  if(!A.on && !JET.ground) l39ApSet(true);           // ako na paneli Garmin: režim zapne aj AP
}
// zmena zvolenej hodnoty (koliesko / tlačidlá − +), big = Shift (väčší krok)
function l39ApAdj(what,d,big){
  const A=L39AP;
  if(what==='hdg') A.hdg=((A.hdg+d*(big? 10 : 1))%360+360)%360;
  else if(what==='alt') A.alt=Math.max(0,Math.min(L39_CEIL,A.alt+d*(big? 500 : 50)));
  else if(what==='vs'){ A.vs=Math.max(-L39AP_LIM.vsMax,Math.min(L39AP_LIM.vsMax,Math.round((A.vs+d*(big? 5 : .5))*2)/2)); }
  else if(what==='spd') A.spd=Math.max(L39AP_LIM.spdMin,Math.min(L39AP_LIM.spdMax,A.spd+d*(big? 50 : 10)));
}
function l39ApSync(what){   // klik na okienko = prevziať aktuálnu hodnotu (HDG SYNC a pod.)
  const A=L39AP;
  if(what==='hdg') A.hdg=Math.round(l39ApHdg())%360;
  else if(what==='alt') A.alt=Math.max(0,Math.round(l39AltM()/50)*50);
  else if(what==='vs') A.vs=Math.max(-L39AP_LIM.vsMax,Math.min(L39AP_LIM.vsMax,Math.round((L39.vs||0)*2)/2));
  else if(what==='spd') A.spd=Math.max(L39AP_LIM.spdMin,Math.min(L39AP_LIM.spdMax,Math.round(L39.V*3.6/10)*10));
  l39ApClick();
}
function l39ApReset(){ const A=L39AP; A.prot=false; A.protT=0; A.on=false; A.athr=false; A.lat='ROL'; A.vert='PIT'; A.locArm=A.gsArm=A.minT=false; A.discT=A.athrDiscT=0; A.vPrev=null; }
/* výpočet – volá l39Update po l39Input; prepisuje os kniplu a plyn v I (nie keys).
   INŠTRUKTOR (tutoriál): L-39 je dvojmiestne cvičné lietadlo – počas tutoriálu, keď AP nie je zapnutý
   a hráč nehýbe kniplom, drží stroj „inštruktor v zadnej kabíne“ (ROL + ALT, rýchlosť plynom). Bez neho
   stroj pri čítaní okien pomaly klesal (~5 m/s) až na zem (hlásil používateľ). Režimy hráča sa
   nemenia – stav L39AP sa len na čas výpočtu podstrčí a potom vráti. Pri ILS zostupe a dosadnutí
   (kroky noInst) inštruktor nepomáha. */
function l39ApUpdate(dt,I,S){
  const A=L39AP, T=L39TUT, k=keys;
  const hands=k['KeyW']||k['KeyS']||k['KeyA']||k['KeyD']||k['ArrowUp']||k['ArrowDown']||k['ArrowLeft']||k['ArrowRight']||k['KeyT']||k['KeyR']||k['PageUp']||k['PageDown']
    || (IS_TOUCH && (TOUCH.up||TOUCH.down||Math.abs(TOUCH.steer||0)>.15));
  const inst=T.on && !A.on && !hands && !JET.ground && JET.crashT<=0 && l39AoaLevel()<2 && !L39TUT_STEPS[T.i].noInst;
  if(!inst){ T.inst=false; l39ApCore(dt,I,S); return; }
  if(!T.inst){ T.inst=true; T.holdAlt=l39AltM(); T.holdSpd=Math.max(l39ApVmin()+20,Math.min(320,Math.round(L39.V*3.6)));
    showMsg('Inštruktor v zadnej kabíne drží lietadlo, kým nezapneš autopilota',2200); }
  const sv={ on:A.on, lat:A.lat, vert:A.vert, altHold:A.altHold, athr:A.athr, spd:A.spd, locArm:A.locArm, gsArm:A.gsArm };
  Object.assign(A,{ on:true, lat:'ROL', vert:'ALT', altHold:T.holdAlt, athr:true, spd:sv.athr? sv.spd : T.holdSpd, locArm:false, gsArm:false });
  l39ApCore(dt,I,S);
  Object.assign(A,sv);
}
function l39ApCore(dt,I,S){
  const A=L39AP;
  A.discT=Math.max(0,A.discT-dt); A.athrDiscT=Math.max(0,A.athrDiscT-dt);
  const k=keys, stick=(k['KeyW']||k['KeyS']||k['KeyA']||k['KeyD']||k['ArrowUp']||k['ArrowDown']||k['ArrowLeft']||k['ArrowRight'])
    || (IS_TOUCH && (TOUCH.up||TOUCH.down||Math.abs(TOUCH.steer||0)>.15));
  if(A.athr && (k['PageUp']||k['PageDown'])) l39ApAthr(false,'plyn v ruke');
  if(A.on){
    if(stick) l39ApSet(false,'zásah kniplom');
    else if(k['KeyT']||k['KeyR']) l39ApSet(false,'ručné vyváženie');
    else if(JET.ground) l39ApSet(false,'dosadnutie');
    else if(l39AoaLevel()===2) l39ApSet(false,'medzný uhol nábehu');
  }
  const V=Math.max(30,L39.V), alt=l39AltM(), vs=L39.vs||0;
  // automatický plyn: želané zrýchlenie úmerné chybe rýchlosti, plyn sa posúva podľa rozdielu zrýchlení
  if(A.athr){
    const vmin=l39ApVmin(), Vt=Math.max(A.spd,vmin)/3.6, acc=A.vPrev==null? 0 : (L39.V-A.vPrev)/Math.max(1e-3,dt);
    A.vPrev=L39.V;
    const accT=Math.max(-2,Math.min(2,(Vt-L39.V)*.12));
    JET.thr=Math.max(0,Math.min(1,(JET.thr||0)+Math.max(-.3,Math.min(.3,(accT-acc)*.35))*dt));
    I.thr=JET.thr;
    if(A.spd<vmin-1 && !A.vminMsg){ A.vminMsg=true; showMsg('A/THR drží najmenej '+Math.round(vmin)+' km/h – na '+A.spd+' km/h vysuň klapky (F)',2600); }
    else if(A.spd>=vmin) A.vminMsg=false;
  }
  if(!A.on) return;
  const bank=l39Bank(), pitch=l39Pitch(), cb=Math.cos(bank), sb=Math.sin(bank);
  // --- náklon ---
  let bankT=0;
  const IL=(A.locArm || A.gsArm || A.lat==='LOC' || A.vert==='GS')? l39Ils() : null;
  if(A.locArm && IL && IL.locOk && Math.abs(IL.loc)<L39ILS.locFS*.8 && IL.d>-200){ A.locArm=false; A.lat='LOC'; l39ApBeep([1050]); showMsg('LOC '+IL.id+' zachytený',1200); }
  if(A.gsArm && A.lat==='LOC' && IL && IL.gsOk && IL.gs>-.15 && IL.gs<.3){ A.gsArm=false; A.vert='GS'; l39ApBeep([1050,1050]);
    showMsg(JET.gear && L39.flapT>.7? 'GS zachytená – zostup 3°' : 'GS zachytená – vysuň podvozok (G) a klapky 45° (F)',2200); }
  if(A.lat==='LOC' && IL && !IL.locOk){ A.lat='ROL'; showMsg('LOC: signál stratený',1400); }
  if(A.lat==='LOC' && IL){
    // na os: želaný kurz = kurz dráhy − uhol priblíženia k osi (600 m ≈ časová konštanta 6 s pri 100 m/s)
    const tgt=IL.crs-Math.max(-30,Math.min(30,Math.atan2(IL.y,600)*L39_R2D));
    const e=((tgt-l39ApHdg()+540)%360)-180;
    bankT=Math.max(-20*L39_D2R,Math.min(20*L39_D2R,e*1.2*L39_D2R));
  }
  else if(A.lat==='HDG' || A.lat==='NAV'){
    let tgt=A.hdg;
    if(A.lat==='NAV'){ const N=l39Nav(); if(N) tgt=N.brg; }
    const e=((tgt-l39ApHdg()+540)%360)-180;          // chyba kurzu −180…180°
    bankT=Math.max(-L39AP_LIM.bank,Math.min(L39AP_LIM.bank,e*1.0*L39_D2R));
  }
  if(A.prot) bankT=Math.max(-15*L39_D2R,Math.min(15*L39_D2R,bankT));   // pri ochrane rýchlosti/α menší náklon (menšie preťaženie)
  if(Math.abs(bankT-bank)<5*L39_D2R) A.bankI=Math.max(-.1,Math.min(.1,A.bankI+(bankT-bank)*dt*.25));   // integrátor len blízko cieľa (bez navinutia)
  // vyrovnanie z nezvyčajnej polohy: pri náklone nad 25° krídelká rýchlejšie (35 °/s namiesto 8 °/s) –
  // pomalé vyrovnávanie z 90° nechalo stroj v špirále stratiť 500 m (meranie v teste inštruktora)
  const bAbs=Math.abs(bank), big=bAbs>25*L39_D2R, rr=big? 35*L39_D2R : L39AP_LIM.rollRate;
  const pT=Math.max(-rr,Math.min(rr,(bankT-bank)*(big? 1.5 : .7)+A.bankI));
  I.roll=Math.max(big? -1 : -.5,Math.min(big? 1 : .5,(pT-S.p)*2.2));
  // --- sklon ---
  const thd=S.q*cb-S.r*sb;                                   // rýchlosť zmeny sklonu (v zákrute q ≠ dθ/dt)
  A.thdLp+=(thd-A.thdLp)*Math.min(1,dt*8);
  let thdT;
  if(A.vert==='PIT') thdT=(A.pitT-pitch)*.8;
  else {
    let vsT;
    if(A.vert==='VS'){
      vsT=A.vs;
      const d=A.alt-alt;                                     // zachytenie zvolenej výšky
      if(Math.sign(d)===Math.sign(vsT) ? Math.abs(d)<Math.abs(vs)*4+15 : Math.abs(d)<15){ A.vert='ALT'; A.altHold=A.alt; l39ApBeep([1050]); showMsg('AP: výška '+Math.round(A.alt)+' m zachytená',1300); }
    }
    if(A.vert==='ALT') vsT=Math.max(-10,Math.min(10,(A.altHold-alt)*.15));   // zmena predvoľby v ALT stroj nehýbe – treba VS
    if(A.vert==='GS' && IL){
      if(!IL.gsOk){ A.vert='PIT'; A.pitT=pitch; vsT=vs; showMsg('GS: signál stratený',1400); }
      else {
        // zostup po rovine: rýchlosť klesania pre 3° pri danej rýchlosti + korekcia výšky nad/pod rovinou
        vsT=-L39.V*Math.tan(L39ILS.gsDeg*L39_D2R)+Math.max(-4,Math.min(4,(IL.hPath-IL.h)*.25));
        // minimá (CAT I ~60 m): AP aj A/THR sa pri 20 m nad prahom odpoja – dosadnutie je ručné
        if(!A.minT && IL.h<60){ A.minT=true; l39ApBeep([880]); showMsg('MINIMÁ – priprav sa na ručné pristátie',1800); }
        if(IL.h<20){ A.locArm=A.gsArm=false; A.lat='ROL'; A.vert='PIT'; l39ApAthr(false,'pristátie'); l39ApSet(false,'pristátie ručne, plyn na voľnobeh'); return; }
      }
    }
    if(vsT===undefined) vsT=0;                                // GS bez dráhy (letisko nepostavené)
    // ochrana rýchlosti: pod 220 km/h stroj nestúpa (bez A/THR by vyčerpal rýchlosť až do pádu)
    const kmh=L39.V*3.6; if(kmh<220 && vsT>0) vsT*=Math.max(0,(kmh-190)/30);
    const gT=Math.asin(Math.max(-.5,Math.min(.5,vsT/V))), gam=Math.asin(Math.max(-1,Math.min(1,vs/V)));
    thdT=(gT-gam)*.9 + (vsT-vs)*.004;
    A.vsErr=Math.abs(vsT-vs);
  }
  // OCHRANA UHLA NÁBEHU A RÝCHLOSTI (ako „underspeed protection“ skutočných autopilotov): nad 0,7 kritického α
  // alebo pod najmenšou rýchlosťou AP prestane dvíhať nos a radšej klesá – inak by držanie výšky pri
  // klesajúcej rýchlosti vyvažovaním dotiahlo stroj až na kritický uhol (meranie: bez klapiek pri 265 km/h α 10°, rastie)
  const aCrit=l39AoaCrit(), aLim=aCrit*.7, aNow=JET.alpha||0, kmhNow=L39.V*3.6, vmin=l39ApVmin();
  const prot=aNow>aLim || kmhNow<vmin-15;
  if(aNow>aLim) thdT=Math.min(thdT,-(aNow-aLim)*1.5);
  if(kmhNow<vmin-15) thdT=Math.min(thdT,-(vmin-15-kmhNow)*.002);
  if(prot && !A.protT){ A.protT=4; l39ApBeep([620,620]); showMsg('AP: '+(aNow>aLim? 'veľký uhol nábehu' : 'nízka rýchlosť')+' – klesám, pridaj plyn alebo klapky',2200); }
  A.protT=Math.max(0,(A.protT||0)-dt); A.prot=prot;
  // medze sklonu (±18°) – vonkajšia slučka nesmie ťahať za ne
  if(pitch>L39AP_LIM.pit) thdT=Math.min(thdT,(L39AP_LIM.pit-pitch)*.8);
  if(pitch<-L39AP_LIM.pit) thdT=Math.max(thdT,(-L39AP_LIM.pit-pitch)*.8);
  // vyberanie z prudkého zostupu/stúpania: pri chybe stúpania nad 8 m/s smie sklon meniť rýchlejšie (až 8 °/s);
  // s 3 °/s stroj z −40 m/s vyberal 8 s a narazil do kopca (test inštruktora)
  const thdL=L39AP_LIM.thd+Math.max(0,Math.min(1,((A.vert==='PIT'? 0 : A.vsErr||0)-8)/20))*5*L39_D2R;
  thdT=Math.max(-thdL,Math.min(thdL,thdT));
  const ks=Math.max(.35,Math.min(2,(110/V)*(110/V)));        // účinnosť výškovky rastie s V²
  const pc=Math.max(-.35,Math.min(.35,(thdT-A.thdLp)*4*ks));
  // pri náklone nad 45° by ťah výškovky len utiahol zákrutu (špirála) – výškovka neutrálne, kým krídla nevyrovná
  const kB=Math.max(0,Math.min(1,(60*L39_D2R-bAbs)/(15*L39_D2R)));
  I.pitch=pc*kB;
  // automatické vyváženie odľahčuje výškovku (max ~1,5 °/s), takže ustálená chyba zmizne
  // pri zásahu ochrany sa nos hore nedovyvažuje; rozsah AP vyváženia ±15° (ručne ±30°)
  let tr=Math.max(-1.5*L39_D2R,Math.min(1.5*L39_D2R,pc*kB*L39M.deMax*1.2))*dt;
  if(prot) tr=Math.min(tr,0);
  const tr0=JET.trim||0, TL=L39AP_LIM.trim; let nt=tr0+tr;
  if(Math.abs(nt)>TL) nt= Math.abs(tr0)>TL? (Math.abs(nt)<Math.abs(tr0)? nt : tr0) : Math.sign(nt)*TL;   // nad medzou (ručné vyváženie) len späť
  JET.trim=nt; I.trim=nt;
  I.yaw=0;
  L39.inP=I.pitch;
}
/* Panel autopilota – štítok nad prístrojovou doskou (na dotyku pod ňou). Kreslí sa do plátna HUD,
   plochy na klik/koliesko ide do L39AP.hits (pixely plátna). Vzhľad je voľne podľa panelov
   Garmin / Boeing (sivý panel, okienka so zelenými číslicami, tlačidlá s kontrolkou), nie podľa L-39. */
function l39ApPanel(g,x,y,w,h,k){
  const A=L39AP, hits=A.hits; hits.length=0; const RC=A.rect||(A.rect={});
  g.fillStyle='rgba(38,42,46,.92)'; l39RRect(g,x,y,w,h,8); g.fill(); g.strokeStyle='rgba(120,128,134,.6)'; g.lineWidth=1.5; g.stroke();
  const pad=6*k, ann=h*.22, cy0=y+ann+pad*.5, ch=h-ann-pad*1.2;
  // pás hlásení (FMA): režim náklonu | sklonu | pripravené | plyn
  g.fillStyle='#07090a'; l39RRect(g,x+pad,y+pad*.7,w-pad*2,ann-pad*.4,4); g.fill();
  const fy=y+pad*.7+(ann-pad*.4)/2, bl=(performance.now()%500)<250;
  // stĺpce: AP+A/THR | SPD | HDG (HDG, NAV) | ALT (ALT) | VS (VS); hlásenia sú nad svojím stĺpcom
  const cols=[1,1.25,1.5,1.25,1.25], tot=cols.reduce((a,b)=>a+b,0); let cx=x+pad;
  const colW=i=>(w-pad*2)*cols[i]/tot, colX=i=>{ let a=x+pad; for(let j=0;j<i;j++) a+=colW(j); return a+colW(i)/2; };
  g.font=`800 ${Math.round(13*k)}px ui-monospace,monospace`;
  const OFF='#3a4045', ON='#3cff6a', fma=(i,txt,col)=>{ if(!txt) return; g.fillStyle=col; g.fillText(txt,colX(i),fy); };
  if(A.on) fma(0,'AP',ON); else if(A.discT>0) fma(0,bl? 'AP' : '','#ff4636'); else fma(0,'AP',OFF);
  if(A.athr) fma(1,'SPD',ON); else if(A.athrDiscT>0) fma(1,bl? 'A/THR' : '','#ffb020'); else fma(1,'A/THR',OFF);
  // pripravené režimy (biele) sú vedľa aktívnych (zelené), ako na skutočnom FMA
  if(A.on && A.locArm){ const cx2=colX(2), ww=colW(2)*.25; g.fillStyle=ON; g.fillText(A.lat,cx2-ww,fy); g.fillStyle='#e8e8e8'; g.fillText('LOC',cx2+ww,fy); }
  else fma(2,A.on? A.lat : 'ROL', A.on? ON : OFF);
  if(A.on && A.vert==='ALT' && !A.gsArm) fma(3,'ALT',ON);
  else if(A.on && A.gsArm) fma(3,'GS','#e8e8e8');                     // GS pripravená
  else fma(3,A.on && A.vert==='VS'? 'ALTS' : 'ALT', A.on && A.vert==='VS'? '#e8e8e8' : OFF);   // ALTS biele = zachytenie pripravené
  fma(4,A.on? (A.vert==='VS'? 'VS '+(A.vs>0? '+' : '')+A.vs.toFixed(1).replace('.',',') : A.vert==='ALT'? (A.gsArm? 'ALT' : '') : A.vert) : 'PIT', A.on? ON : OFF);
  const btn=(bx,by,bw,bh,lab,lit,fn)=>{
    g.fillStyle='#1b1e21'; l39RRect(g,bx,by,bw,bh,3*k); g.fill(); g.strokeStyle='#5a6066'; g.lineWidth=1; g.stroke();
    g.fillStyle=lit? '#3cff6a' : '#33393e'; g.fillRect(bx+bw*.3,by+2.5*k,bw*.4,3*k);   // kontrolka na tlačidle
    g.fillStyle='#e8e8e8'; g.font=`700 ${Math.round(11*k)}px system-ui,sans-serif`; g.fillText(lab,bx+bw/2,by+bh*.60);
    hits.push({ x:bx, y:by, w:bw, h:bh, click:fn, lab }); RC[lab]={ x:bx, y:by, w:bw, h:bh }; };
  const win=(i,what,lab,txt)=>{   // okienko s hodnotou, tlačidlá − + a koliesko
    const W=colW(i), bx=cx+W*.08, bw=W*.84, wy=cy0+ch*.18, wh=ch*.36;
    g.fillStyle='#9aa3aa'; g.font=`700 ${Math.round(11*k)}px system-ui,sans-serif`; g.fillText(lab,cx+W/2,cy0+ch*.07);
    g.fillStyle='#050607'; l39RRect(g,bx,wy,bw,wh,3*k); g.fill(); g.strokeStyle='#4a5056'; g.lineWidth=1; g.stroke();
    g.fillStyle='#ffb43c'; g.font=`700 ${Math.round(17*k)}px ui-monospace,monospace`; g.fillText(txt,cx+W/2,wy+wh/2+1);
    const sw=bw*.22; RC[what]={ x:bx, y:wy, w:bw, h:wh };
    hits.push({ x:bx, y:wy, w:sw, h:wh, click:e=>l39ApAdj(what,-1,e.shiftKey), wheel:what });
    hits.push({ x:bx+bw-sw, y:wy, w:sw, h:wh, click:e=>l39ApAdj(what,1,e.shiftKey), wheel:what });
    hits.push({ x:bx+sw, y:wy, w:bw-sw*2, h:wh, click:()=>l39ApSync(what), wheel:what });
    g.fillStyle='#6b747b'; g.font=`700 ${Math.round(11*k)}px ui-monospace,monospace`;
    g.fillText('−',bx+sw*.5,wy+wh/2); g.fillText('+',bx+bw-sw*.5,wy+wh/2);
    return { bx, bw, by:wy+wh+ch*.08, bh:ch*.34 }; };
  // AP a A/THR
  { const W=colW(0), bw=W*.8, bx=cx+W*.1, bh=ch*.40;
    btn(bx,cy0+ch*.04,bw,bh,'AP',A.on,()=>l39ApSet(!A.on));
    btn(bx,cy0+ch*.54,bw,bh,'A/THR',A.athr,()=>{ if(!A.athr && L39.V*3.6>100 && Math.abs(A.spd-L39.V*3.6)>150) l39ApSync('spd'); l39ApAthr(!A.athr); });
    cx+=W; }
  { win(1,'spd','SPD km/h',String(A.spd)); cx+=colW(1); }
  { const b=win(2,'hdg','HDG °',String(Math.round(A.hdg)).padStart(3,'0')), gap=3*k, hw=(b.bw-gap*2)/3;
    btn(b.bx,b.by,hw,b.bh,'HDG',A.on&&A.lat==='HDG',()=>l39ApMode('lat','HDG'));
    btn(b.bx+hw+gap,b.by,hw,b.bh,'NAV',A.on&&A.lat==='NAV',()=>l39ApMode('lat','NAV'));
    btn(b.bx+(hw+gap)*2,b.by,hw,b.bh,'APR',A.on&&(A.locArm||A.lat==='LOC'),()=>l39ApMode('lat','APR'));
    cx+=colW(2); }
  { const b=win(3,'alt','ALT m',String(Math.round(A.alt)));
    btn(b.bx,b.by,b.bw,b.bh,'ALT',A.on&&A.vert==='ALT',()=>l39ApMode('vert','ALT'));
    cx+=colW(3); }
  { const b=win(4,'vs','VS m/s',(A.vs>0? '+' : '')+A.vs.toFixed(1).replace('.',','));
    btn(b.bx,b.by,b.bw,b.bh,'VS',A.on&&A.vert==='VS',()=>l39ApMode('vert','VS'));
    cx+=colW(4); }
  // kurzová značka na kompase (oranžová) – kreslí ju l39Compass podľa L39AP.hdg
  l39TutHighlight(g,k);
}
// miesto kurzora v súradniciach plochy, na ktorej sú ovládače: 2D doska, alebo palubná doska v kabíne (cockpit.js)
function l39HitPt(e,cv){
  if(ckpPanelLive()) return e.target===renderer.domElement? ckpPanelPt(e) : null;   // nie cez okno tutoriálu či mapu
  const b=cv.getBoundingClientRect(); return { x:(e.clientX-b.left)*cv.width/b.width, y:(e.clientY-b.top)*cv.height/b.height };
}
function l39ApHit(e){
  const cv=L39HUD.cv;
  if(!cv || !JET.on || JET.type!=='l39' || state!=='drive' || JET.crashT>0 || keys['KeyC']) return null;
  const P=l39HitPt(e,cv); if(!P) return null; const px=P.x, py=P.y;
  for(const H of L39AP.hits) if(px>=H.x && px<=H.x+H.w && py>=H.y && py<=H.y+H.h) return H;
  return null;
}
window.addEventListener('pointerdown',e=>{ const H=l39ApHit(e); if(!H) return; e.stopPropagation(); e.preventDefault(); H.click(e); },true);
window.addEventListener('wheel',e=>{ const H=l39ApHit(e); if(!H || !H.wheel) return; e.stopPropagation(); e.preventDefault();
  l39ApAdj(H.wheel, e.deltaY<0? 1 : -1, e.shiftKey); },{ capture:true, passive:false });

/* ==== C3. TUTORIÁL AUTOPILOTA (tlačidlo TUTORIÁL na doske) ====
   Presunie L-39 východne od Levíc (~700 m n. m., 300 km/h, letí k bodu priblíženia) a vyskakovacími oknami
   prevedie panelom autopilota až po priblíženie ILS na dráhu 13 a ručné dosadnutie. Každý krok čaká na
   úkon hráča (wait) alebo na tlačidlo Ďalej; tlačidlá, ktoré treba stlačiť, na paneli pulzujú. */
const L39TUT={ on:false, i:0, el:null, hl:[], tk:0, B:null, hInt:0, altApp:550, side:1 };
// štart 18 km od bodu priblíženia, východne od Levíc: trasa celá v mape, ~4 km od LZP1, ~5 km od letiska,
// terén najviac 214 m n. m. (väčšinou nížina 160–200 m) – zostup na výšku priblíženia (~380 m n. m.) je bezpečný.
// Pôvodne Tlmače – len 7,7 km (~1,5 min letu), hráč nestihol nastaviť panel a preletel za letisko (hlásil
// používateľ); skúšaný aj štart 22 km severovýchodne – terén tam má až 370 m n. m. (zostup by išiel do kopcov).
const L39TUT_LL=[48.1979,18.7223];
const l39TutDiff=(a,b)=>((a-b+540)%360)-180;
function l39TutAltOff(){ return typeof DEM!=='undefined'&&DEM.ok? DEM.base-GEOID_N : 0; }
function l39TutBrg(x,z){ return (Math.atan2(x-L39.pos.x,-(z-L39.pos.z))*L39_R2D+360)%360; }
function l39TutDistB(){ const T=L39TUT; return T.B? Math.hypot(T.B.x-L39.pos.x,T.B.z-L39.pos.z) : 0; }
const L39TUT_STEPS=[
  { t:'Tutoriál: autopilot a ILS', next:true,
    h:()=>'Si <b>východne od Levíc</b> vo výške asi 700 m a letíš 300 km/h – k bodu priblíženia je to asi 4 minúty letu, času na nastavovanie je dosť. Kým nezapneš autopilota, drží lietadlo <b>inštruktor v zadnej kabíne</b> – čítaj pokojne, <b>knipel nechaj tak</b> (pohyb kniplom preberie riadenie).<br>Prejdeme panel autopilota nad prístrojmi a skončíme <b>automatickým priblížením ILS na dráhu 13</b> letiska Tekovský Hrádok.' },
  { t:'1. Zapni autopilota', hl:['AP'], wait:A=>A.on,
    h:()=>'Klikni na tlačidlo <b>AP</b> (vľavo na paneli) alebo stlač <kbd>Z</kbd>.' },
  { t:'Pás hlásení', next:true,
    h:()=>'Horný pás ukazuje, čo autopilot robí: <b class="g">AP</b> – zapnutý, <b class="g">ROL</b> – drží krídla vodorovne, <b class="g">PIT</b> – drží sklon nosa.<br><b class="g">Zelené</b> = aktívne, <b>biele</b> = pripravené, sivé = vypnuté.<br>Pozor: <b>pohyb kniplom</b> (W/S/A/D) alebo vyvažovanie (T/R) autopilota odpojí – ozve sa výstražný tón.' },
  { t:'2. Rýchlosť – automatický plyn', hl:['spd','A/THR'], wait:A=>A.athr && Math.abs(A.spd-250)<=20,
    h:()=>'V okienku <b>SPD</b> nastav <b>250</b> km/h – koliesko myši nad okienkom alebo <b>−</b> / <b>+</b> (so Shiftom po 50) – a zapni <b>A/THR</b>. Plyn sa odteraz posúva sám.' },
  { t:'3. Drž výšku', hl:['ALT'], wait:A=>A.on && A.vert==='ALT',
    h:()=>'Stlač <b>ALT</b> – autopilot podrží súčasnú výšku (na páse zelené <b class="g">ALT</b>).' },
  { t:'4. Kurz', hl:['hdg','HDG'], wait:A=>A.on && A.lat==='HDG' && Math.abs(l39TutDiff(A.hdg,l39TutBrg(L39TUT.B.x,L39TUT.B.z)))<10,
    h:()=>'Poletíme k bodu, odkiaľ začne priblíženie. V okienku <b>HDG</b> nastav <b>'+String(Math.round(l39TutBrg(L39TUT.B.x,L39TUT.B.z))%360).padStart(3,'0')+'°</b> a stlač <b>HDG</b>.<br><small>Purpurová značka na kompase ukazuje nastavený kurz. Klik na číslo v okienku prevezme súčasný kurz.</small>' },
  { t:'5. Zostup', hl:['alt','vs','VS'], wait:A=>A.on && A.vert==='VS' && A.vs<0 && Math.abs(A.alt-L39TUT.altApp)<=60,
    h:()=>'Klesneme na výšku priblíženia. V okienku <b>ALT</b> nastav <b>'+L39TUT.altApp+'</b> m, vo <b>VS</b> nastav <b>−8,0</b> m/s a stlač <b>VS</b>.<br>Biele <b>ALTS</b> na páse znamená: pri zvolenej výške sa autopilot sám prepne na jej držanie.' },
  { t:'Zostupujeme…', wait:A=>A.vert==='ALT' && Math.abs(l39AltM()-A.alt)<40,
    h:()=>'Výška <b>'+Math.round(l39AltM())+' m</b> → '+L39AP.alt+' m. Počkaj, kým sa <b>ALTS</b> zmení na zelené <b class="g">ALT</b>.' },
  { t:'Let k bodu priblíženia', hl:['hdg'], wait:()=>l39TutDistB()<5000,
    h:()=>'Autopilot letí sám. Do bodu, kde začne priblíženie, zostáva <b>'+(l39TutDistB()/1000).toFixed(1).replace('.',',')+' km</b> – pristávaciu konfiguráciu pripravíme 5 km pred ním.<br><small>Ak treba, oprav HDG na <b>'+String(Math.round(l39TutBrg(L39TUT.B.x,L39TUT.B.z))%360).padStart(3,'0')+'°</b>. Kým čakáš, skús <b>NAV</b> – autopilot zatočí na maják letiska (zelená ručička na kompase); potom znova <b>HDG</b>.</small>' },
  { t:'6. Pristávacia konfigurácia', hl:['spd'], wait:A=>L39.flapT>.7 && JET.gear && A.spd<=210,
    h:()=>'Vysuň <b>klapky 45°</b> (<kbd>F</kbd> dvakrát), <b>podvozok</b> (<kbd>G</kbd>) a v <b>SPD</b> nastav <b>200</b> km/h.<br><small>Bez klapiek drží A/THR najmenej 240 km/h – pri 200 km/h by bolo krídlo blízko pádu.</small>' },
  { t:'K bodu priblíženia', hl:['hdg'], wait:()=>{ const T=L39TUT, d=l39TutDistB(); T.minD=Math.min(T.minD,d);
      return d<1200 || (T.minD<3500 && d>T.minD+300); },   // pri bode, alebo ho tesne minul (vzdialenosť začala rásť)
    h:()=>'Do bodu priblíženia zostáva <b>'+(l39TutDistB()/1000).toFixed(1).replace('.',',')+' km</b>. Ak treba, oprav HDG na <b>'+String(Math.round(l39TutBrg(L39TUT.B.x,L39TUT.B.z))%360).padStart(3,'0')+'°</b>.' },
  { t:'7. Zachyť ILS', hl:['hdg','APR'], wait:A=>A.on && (A.locArm || A.lat==='LOC'),
    h:()=>'Nastav <b>HDG '+String(L39TUT.hInt).padStart(3,'0')+'°</b> (zachytávací kurz – 40° k osi dráhy) a stlač <b>APR</b>.<br>Na páse sa objaví biele <b>LOC</b> a <b>GS</b> – čakajú na signál ILS. Na umelom horizonte sú purpurové kosoštvorce: <b>dole os dráhy</b>, <b>vpravo zostupová rovina</b>.' },
  { t:'Zachytávanie osi (LOC)', wait:A=>A.lat==='LOC',
    h:()=>'Lietadlo letí kurzom HDG a čaká, kým kosoštvorec <b>LOC</b> dole na horizonte príde k stredu. Potom sa samo natočí na os dráhy.' },
  { t:'Zostupová rovina (GS)', wait:A=>A.vert==='GS',
    h:()=>'<b class="g">LOC</b> je zelený – letíme po osi dráhy. Kosoštvorec vpravo (<b>GS</b>) ide k stredu; keď ho dosiahne, autopilot začne klesať pod uhlom 3°.' },
  { t:'Zostup po ILS', noInst:true, wait:A=>!A.on || JET.ground,
    h:()=>{ const I=l39Ils(); return 'Výška nad dráhou <b>'+(I? Math.round(I.h) : '–')+' m</b>, do prahu <b>'+(I? (Math.max(0,I.d)/1000).toFixed(1).replace('.',',') : '–')+' km</b>.<br>Pri 60 m zaznie <b>MINIMÁ</b>, pri 20 m sa autopilot aj plyn odpoja.<br>Potom: <kbd>PgDn</kbd> – plyn na nulu, asi 5 m nad zemou jemne <kbd>S</kbd> (nos hore).'; } },
  { t:'Dosadnutie – teraz ty!', noInst:true, wait:()=>JET.ground && L39.V<15,
    h:()=>'<kbd>PgDn</kbd> – plyn na nulu, tesne nad dráhou jemne <kbd>S</kbd>, po dosadnutí <kbd>X</kbd> – brzdy.' },
  { t:'Hotovo', noInst:true, next:true, end:true,
    h:()=>'Pristál si s pomocou autopilota a ILS. Tlačidlom <b>TUTORIÁL</b> na doske ho spustíš znova.' }
];
function l39TutEl(){
  if(L39TUT.el) return L39TUT.el;
  const st=document.createElement('style');
  st.textContent='#l39Tut{position:fixed;left:50%;top:136px;transform:translateX(-50%);width:min(470px,92vw);background:var(--card);'+
    'border:1px solid var(--line);border-radius:16px;color:var(--tx2);font:14px/20px Barlow,system-ui,sans-serif;padding:20px;z-index:60;display:none}'+
    '#l39Tut h3{margin:0 0 8px;font-size:20px;line-height:24px;font-weight:500;color:var(--tx)}#l39Tut .g{color:#3cff6a}'+
    '#l39Tut small{color:#9aa3aa}#l39Tut .nav{display:flex;gap:8px;justify-content:flex-end;align-items:center;margin-top:10px}#l39Tut .nav span{margin-right:auto;color:#7b858c;font-size:12px}'+
    '#l39Tut button{background:var(--raised);color:var(--tx);border:0;border-radius:8px;padding:8px 16px;font:500 14px/20px Barlow,system-ui;cursor:pointer}#l39Tut button.go{background:var(--acc);color:var(--acc-ink)}'+
    'body.touch #l39Tut{top:auto;bottom:46%}';
  document.head.appendChild(st);
  const el=document.createElement('div'); el.id='l39Tut';
  el.innerHTML='<h3></h3><div class="tx"></div><div class="nav"><span></span><button data-a="end">Ukončiť</button><button data-a="skip">Preskočiť</button><button data-a="next" class="go">Ďalej</button></div>';
  // klik do okna nesmie spustiť rozhliadanie myšou ani zamknutie kurzora
  for(const ev of ['pointerdown','mousedown','wheel']) el.addEventListener(ev,e=>e.stopPropagation());
  el.addEventListener('click',e=>{ const a=e.target.dataset&&e.target.dataset.a; if(!a) return; e.target.blur();
    if(a==='end') l39TutEnd(); else if(L39TUT_STEPS[L39TUT.i].end) l39TutEnd(); else l39TutGo(L39TUT.i+1); });
  document.body.appendChild(el);
  return L39TUT.el=el;
}
function l39TutRender(){
  const el=l39TutEl(), S=L39TUT_STEPS[L39TUT.i];
  el.querySelector('h3').textContent=S.t;
  const html=S.h(); if(el._h!==html){ el._h=html; el.querySelector('.tx').innerHTML=html; }
  el.querySelector('.nav span').textContent='krok '+(L39TUT.i+1)+' / '+L39TUT_STEPS.length;
  el.querySelector('[data-a=next]').style.display=S.next? '' : 'none';
  el.querySelector('[data-a=next]').textContent=S.end? 'Zavrieť' : 'Ďalej';
  el.querySelector('[data-a=skip]').style.display=S.next? 'none' : '';
  el.querySelector('[data-a=end]').style.display=S.end? 'none' : '';
}
function l39TutGo(i){
  L39TUT.i=Math.min(i,L39TUT_STEPS.length-1); L39TUT.minD=1e9; L39TUT.hl=L39TUT_STEPS[L39TUT.i].hl||[];
  l39TutEl()._h=null; l39TutRender(); l39ApClick();
}
function l39TutEnd(msg){
  L39TUT.on=false; L39TUT.hl=[]; if(L39TUT.el) L39TUT.el.style.display='none';
  if(msg) showMsg(msg,2000);
}
function l39TutToggle(){ if(L39TUT.on) l39TutEnd('Tutoriál ukončený'); else l39TutStart(); }
function l39TutStart(){
  if(!JET.on || JET.type!=='l39' || state!=='drive') return;
  const RW=l39IlsRw(); if(!RW){ showMsg('Tutoriál: letisko nie je postavené',1500); return; }
  l39Reset();                                          // nový stroj, AP vypnutý, plná gondola
  const T=L39TUT, r=RW[0], P=project(L39TUT_LL[0],L39TUT_LL[1]), off=l39TutAltOff();
  // bod priblíženia B: 7 km pred prahom 13, 1,8 km bočne na strane štartu (SV od osi); odtiaľ zachytávací kurz 40° k osi.
  // Pozor na LZP1 Mochovce (sam.js, kruh 2 km): pri bode 11 km pred prahom viedla trasa z Tlmáč (pôvodný štart) → B 100 m
  // od stredu LZP1 a PVO stroj zostrelila; takto ide trasa ~3,4 km od stredu.
  const rx=-r.uz, rz=r.ux, yS=(P.x-r.x)*rx+(P.z-r.z)*rz; T.side=yS>=0? 1 : -1;
  T.B={ x:r.x-r.ux*7000+rx*1800*T.side, z:r.z-r.uz*7000+rz*1800*T.side }; T.r=r;
  T.hInt=Math.round(((r.crs-T.side*40)%360+360)%360);
  // ~220–245 m nad prahom, zaokrúhlené na 50 m (okienko ALT ide po 50 m – 380 sa nedalo nastaviť, hlásil používateľ);
  // ostáva pod zostupovou rovinou (os sa zachytí ~4,8 km pred prahom, rovina tam je ~260 m nad prahom)
  T.altApp=Math.ceil((r.y+off+200)/50)*50;
  const h=Math.atan2(T.B.z-P.z,T.B.x-P.x), V=300/3.6, S=L39.st;
  const y=Math.max(700-off, groundH(P.x,P.z)+450)+L39.gearH;
  L39.pos.set(P.x,y,P.z);
  JET.q.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2-h).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-2*L39_D2R));
  S.u=V; S.v=0; S.w=V*Math.tan(2*L39_D2R); S.p=S.q=S.r=0;
  L39.vel.set(Math.cos(h)*V,0,Math.sin(h)*V); L39.V=JET.V=V;
  JET.ground=false; JET.gear=false; JET.gearAnim=false; L39.gearT=0; l39GearVisual();
  L39.flap=L39.flapT=0; L39.brake=0; JET.trim=2*L39_D2R;
  JET.thr=.45; S.engOn=true; S.n1=l39N1Eq(V,Math.max(0,l39AltM()),.55+.45*.45); L39.spool=S.n1/17600;
  car.x=P.x; car.z=P.z; car.h=h; car.y=y-L39.gearH;
  JET.cam.set(P.x-Math.cos(h)*26,y+7,P.z-Math.sin(h)*26); JET.camOff=null;
  if(typeof tilesEnsure==='function') tilesEnsure(P.x,P.z,450);
  L39AP.spd=300; L39AP.hdg=Math.round(l39ApHdg()); L39AP.alt=Math.round(l39AltM()/50)*50; L39AP.vs=-8;
  T.on=true; l39TutEl().style.display='block'; l39TutGo(0);
  showMsg('Tutoriál autopilota – východne od Levíc',1600);
}
// každý snímok (l39Update): kontrola kroku a obnova textu (živé hodnoty)
function l39TutTick(dt){
  const T=L39TUT; if(!T.on) return;
  if(!JET.on || JET.type!=='l39'){ l39TutEnd(); return; }
  if(JET.crashT>0){ l39TutEnd('Tutoriál ukončený – havária. Skús znova tlačidlom TUTORIÁL.'); return; }
  const S=L39TUT_STEPS[T.i];
  if(S.wait && S.wait(L39AP)){ l39TutGo(T.i+1); return; }
  T.tk-=dt; if(T.tk<=0){ T.tk=.25; l39TutRender(); }
}
// pulzujúci rámik okolo tlačidiel / okienok, ktoré má hráč použiť
function l39TutHighlight(g,k){
  const T=L39TUT; if(!T.on || !T.hl.length) return;
  const RC=L39AP.rect||{}, a=.55+.45*Math.sin(performance.now()/180);
  g.save(); g.strokeStyle='rgba(255,180,60,'+a+')'; g.lineWidth=3*k; g.shadowColor='#ffb43c'; g.shadowBlur=10*k;
  for(const n of T.hl){ const R=RC[n]; if(!R) continue; l39RRect(g,R.x-3*k,R.y-3*k,R.w+6*k,R.h+6*k,5*k); g.stroke(); }
  g.restore();
}
// tlačidlo TUTORIÁL – okrúhle tlačidlo s kontrolkou (svieti počas tutoriálu)
function l39TutButton(g,x,y,w,h,k){
  const cx=x+w/2, on=L39TUT.on, cy=y+h*.55, R=Math.min(w*.36,17*k);
  g.strokeStyle='rgba(120,128,134,.45)'; g.lineWidth=1; g.beginPath(); g.moveTo(x,y+8); g.lineTo(x,y+h-8); g.stroke();
  g.fillStyle='#d6dde2'; g.font=`700 ${Math.round(9*k)}px system-ui,sans-serif`; g.textAlign='center'; g.fillText('TUTORIÁL',cx,y+h*.12);
  g.fillStyle='#9aa3aa'; g.font=`600 ${Math.round(8*k)}px system-ui,sans-serif`; g.fillText('autopilot',cx,y+h*.24);
  g.fillStyle='#1a1d20'; g.beginPath(); g.arc(cx,cy,R*1.25,0,Math.PI*2); g.fill(); g.strokeStyle='#4a5056'; g.lineWidth=1.5*k; g.stroke();
  const grd=g.createRadialGradient(cx-R*.3,cy-R*.3,R*.1,cx,cy,R);
  grd.addColorStop(0,on? '#ffe2a0' : '#d9a24a'); grd.addColorStop(1,on? '#ff9a1a' : '#7a5420');
  g.fillStyle=grd; g.beginPath(); g.arc(cx,cy,R,0,Math.PI*2); g.fill(); g.strokeStyle='#2a2a2a'; g.lineWidth=1; g.stroke();
  g.fillStyle='#111'; g.font=`800 ${Math.round(12*k)}px system-ui,sans-serif`; g.fillText('?',cx,cy+1);
  g.fillStyle=on? '#ffb43c' : '#7b858c'; g.font=`700 ${Math.round(9*k)}px ui-monospace,monospace`; g.fillText(on? 'BEŽÍ' : 'ŠTART',cx,y+h*.88);
  L39AP.hits.push({ x:x+2, y:y+h*.04, w:w-4, h:h*.92, click:l39TutToggle, lab:'TUT' });
}

function l39Heading(){ _l39F.set(0,0,1).applyQuaternion(JET.q); return Math.atan2(_l39F.z,_l39F.x); }
function l39Pitch(){ _l39F.set(0,0,1).applyQuaternion(JET.q); return Math.asin(Math.max(-1,Math.min(1,_l39F.y))); }
function l39Bank(){ _l39R.set(-1,0,0).applyQuaternion(JET.q); _l39U.set(0,1,0).applyQuaternion(JET.q);
  return Math.atan2(-_l39R.y,_l39U.y); }

function l39Touch(){
  const S=L39.st, vy=L39.vel.y, bank=Math.abs(l39Bank()), a=Math.atan2(S.w,S.u);
  JET.ground=true;
  if(L39.gearT<.92) return l39Crash('Pristátie so zasunutým podvozkom');
  if(bank>.42) return l39Crash('Pristátie v prílišnom náklone');
  if(a>.28) return l39Crash('Chvost narazil do dráhy');   // geodeticky cca 19°, 16° je istota – odhad
  if(vy<-6.2) return l39Crash('Príliš tvrdé dosadnutie');
  if(L39.V>L39M.vGearMax) return l39Crash('Pristátie pri prílišnej rýchlosti');
  S.p*=.25; S.r*=.25; S.q*=.45;
  if(vy<-2.6){ showMsg('Tvrdšie dosadnutie',1200); }
}

function l39Update(dt){
  if(typeof BOOM!=='undefined' && BOOM.on){ mochBoomUpdate(dt); return; }
  samUpdate(dt);                                                       // zakázaný priestor LZP1, PVO Mochoviec
  l39GunUpdate(dt);                                                    // kanón GŠ-23 (strely letia aj počas havárie)
  l39TutTick(dt);                                                      // tutoriál autopilota (vyskakovacie okná)
  if(JET.crashT>0){ JET.crashT-=dt; jetBoom(dt);
    if(JET.crashT<=0){ l39Reset(); showMsg('Nové L-39 na dráhe',1500); }
    jetSound(0,false); jetWarnings(dt); return; }
  dt=Math.min(dt,.05);
  const S=L39.st, I=l39Input(dt);
  l39ApUpdate(dt,I,S);                                                 // autopilot a automatický plyn prepíšu os kniplu / plyn
  // poistka: ak by integrácia narastla mimo platnosť modelu (zrážka, extrémny vstup), stroj havaruje a nie je NaN
  if(!isFinite(L39.pos.x+L39.pos.y+L39.pos.z+S.u+S.v+S.w+S.p+S.q+S.r)) return l39Crash('Porucha riadiaceho systému');
  // brzda: X alebo B (B posiela aj dotykové tlačidlo BRZDY) – na zemi kolesová, vo vzduchu vzdušná brzda
  if(typeof keys!=='undefined' && (keys['KeyX'] || keys['KeyB'])) L39.brake=JET.ground? 1 : Math.min(1,L39.brake+dt*2);
  // parkovacia brzda (doplnok hry): stojaci stroj na zemi s plynom na nule drží na mieste – ťah voľnobehu
  // (2,6 kN podľa l39.py) je väčší ako valivý odpor (~1,1 kN), takže by sa sám pomaly rozbiehal
  else if(JET.ground && I.thr<=.001 && L39.V<1.4) L39.brake=1;   // pod 5 km/h so stiahnutým plynom zastaví a drží
  else L39.brake=Math.max(0,L39.brake-dt*(JET.ground?3:.8));
  l39Flap(dt);
  if(JET.gearAnim){ L39.gearT+=(JET.gear?1:-1)*dt*1.4;
    if((JET.gear&&L39.gearT>=1)||(!JET.gear&&L39.gearT<=0)){ L39.gearT=JET.gear?1:0; JET.gearAnim=false; }
    l39GearVisual(); }
  const n=Math.max(1,Math.ceil(dt/(JET.ground? .004 : .008))), h=dt/n;   // na zemi sú tuhšie pružiny → kratší krok
  S.tailStrike=false;
  for(let i=0;i<n;i++){
    l39Control(h,I,S);
    l39Step(h,S);
    const agl=l39AglGear();
    // odtrhnutie: kolesá prestali tlačiť do dráhy (na zemi ich drží kinematika, preto stačí 12 cm)
    if(JET.ground){ if(L39.wheels===0 && agl>.35 && S.u>28) JET.ground=false; }   // kolesá odľahčené a už aj odtrhnuté
    else if(agl<=.02){ l39Touch(); if(JET.crashT>0) return; }
  }
  // podretie chvosta o dráhu – krátke odretie je len nepríjemné, pri rýchlosti sa láme konštrukcia
  L39.tailT = S.tailStrike? L39.tailT+dt : Math.max(0, L39.tailT-dt*2);
  if(L39.tailT>.6 && L39.V>20) return l39Crash('Chvost narazil do dráhy');
  if(S.tailStrike && L39.tailT<.05) showMsg('Pozor, chvost', 900);
  // náraz do stavby, veže alebo drôtu (zdieľané so stíhačkou)
  if(!JET.ground && l39AglGear()<80 && jetHitObstacle()) return;
  // odvodené veličiny pre HUD, zvuk a výstrahy
  if(!JET.ground) L39.wheels=0;                     // na zemi počíta počet dotknutých kolies l39Ground
  const Vr=Math.hypot(S.u,S.v,S.w), V=Math.max(1,Vr), qbar=.5*L39.rho*V*V*L39M.S;
  L39.V=Vr; JET.V=Vr;                                          // skutočná rýchlosť (HUD, parkovacia brzda); V ≥ 1 len pre delenie
  L39.thr=I.thr; JET.thr=I.thr; JET.spool=L39.spool;           // plyn aj pre HUD a zvuk (zdieľané)
  // pri státí a na zemi je relatívny vietor po osi trupu – α a β nedáva zmysel derivovať z takmer nulovej rýchlosti
  JET.alpha=V>6? Math.atan2(S.w,S.u) : 0; JET.beta=V>6? Math.asin(Math.max(-1,Math.min(1,S.v/V))) : 0;
  JET.nLoad=(qbar*L39AC.CL)/(L39M.m*L39M.g); JET.sink=L39.vel.y;
  // UAP: pamäť max/min G od vzletu, medza pádu podľa medzného α modelu (výstraha PÁD od 0,92·α krit –
  // jetWarnings berie 0,85·amax) a predbežný tón pri 0,8·α krit (krátke pípnutie každých 0,7 s)
  if(!JET.ground){ L39.gMx=Math.max(L39.gMx??1,JET.nLoad); L39.gMn=Math.min(L39.gMn??1,JET.nLoad); }
  L39_LIM.amax=l39AoaCrit()*.92/.85;
  L39.aoaT=(L39.aoaT||0)-dt;
  if(l39AoaLevel()===1 && L39.aoaT<=0 && state==='drive'){ L39.aoaT=.7; if(typeof jetWarnTone==='function') jetWarnTone([520],.08,.04); }
  L39.M=Math.min(.95,V/L39.aS); L39.vs=L39.vel.y;
  L39.alphaDeg=Math.round(JET.alpha*180/Math.PI*10)/10;
  L39.stallT=Math.abs(JET.alpha)>L39M.aStall*.92? Math.min(1.5,L39.stallT+dt*1.6) : Math.max(0,L39.stallT-dt*2.2);
  // rolovanie – kolesá sa točia podľa skutočnej rýchlosti
  L39.wheelA+= (JET.ground? V : 0)/.36*dt + (JET.gearT>.5? V*.02*dt : 0);
  if(L39.pos.y>L39_CEIL){ L39.pos.y=L39_CEIL; if(L39.vel.y>0) L39.vel.y=0; }
  // svet okolo: dlaždice (terén, cesty, budovy), silueta horizontu aj ostatné moduly sa stavajú okolo
  // polohy „auta" (updateTiles(car.x,car.z)) – bez presunutia by L-39 odletelo z načítaného okolia
  // a letelo nad prázdnou mapou. Rýchlosť nedávame, aby nikoho nezrazilo.
  car.x=L39.pos.x; car.z=L39.pos.z; car.y=L39.pos.y-L39.gearH; car.h=l39Heading(); car.vx=car.vz=0;
  odo+=L39.V*dt;
  // hmla podľa výšky: v lietadle sa dlaždice stavajú do TILES.R_LOAD (2,5 km) a hmle sa musí rovnako
  // odsúvať vzdialenosť, inak by stroj vo výške narazil na hmlovú stenu a zem pod ním zmizla
  if(scene.fog){ const gH=groundH(L39.pos.x,L39.pos.z), alt=L39.pos.y-gH,
      k=Math.min(1,Math.max(0,alt-40)/300), F=TILES.R_LOAD-100;
    scene.fog.far=Math.min(F,1500+k*(F-1500)); scene.fog.near=500+k*(F*.45-500); }
  jetSound(I.thr,false); jetThrottleHud(); jetWarnings(dt);
  l39Mesh(dt);
}

/* ==== D. PRÍSLUŠENSTVO, HAVÁRIA, REŠTART ==== */
// vztlakové klapky: 0 / 25° (vzlet) / 45° (pristátie) – v l39.py nie sú, odhad podľa L-39C
function l39Flap(dt){ if(Math.abs(L39.flap-L39.flapT)<.003) return;
  L39.flap+=Math.max(-dt*.087,Math.min(dt*.087,L39.flapT-L39.flap)); }
function l39FlapCycle(){
  // 0 → 25° → 45° → 0. Pozor na prah: 45° je 0,7854 rad, takže stredná medzihodnota musí byť nižšie
  // ako 0,8 – inak by sa zo štyridsiatich piatich stupňov nedalo vrátiť na nulu (koleso zasekne).
  L39.flapT= L39.flapT<.1? .4363 : L39.flapT<.7? .7854 : 0;
  showMsg('Klapky '+Math.round(L39.flapT*180/Math.PI)+'°',1100);
}
// podvozok: vysúvať aj zasúvať do 430 km/h (odhad medznej rýchlosti), s oneskorením 5 s (l39GearAnim)
function l39GearToggle(){
  if(L39.V*3.6>430){ showMsg('Podvozok len do 430 km/h',1200); return; }
  // poistka – na zemi (do 1,5 m nad dráhou) sa podvozok nedá zasunúť, inak by stroj klesol na brucho
  if(!JET.ground && l39AglGear()<1.5){ showMsg('Podvozok až po výstupe (nad 1,5 m)',1200); return; }
  if(JET.ground){ showMsg('Podvozok sa na zemi už nedá zasunúť',1200); JET.gear=true; JET.gearAnim=L39.gearT<1; return; }
  JET.gear=!JET.gear; JET.gearAnim=true;
  showMsg(JET.gear? 'Podvozok vysúvam' : 'Podvozok zasúvam',900);
}
// havária – výbuch aj kamión preberá stíhačka (jetCrash pracuje len s JET.*)
function l39Crash(msg){ L39.stallT=0; l39ApReset(); if(L39.group) L39.group.visible=false; jetCrash(msg); }   // model zmizne v ohnivej guli, po 3,5 s nový stroj
// nové lietadlo po havárii – postaví sa na počiatok dráhy (nie na stojan), pripravené na vzlet
function l39Reset(){
  const s=(typeof letiskoSpawn==='function'? letiskoSpawn() : null) || l39Spawn(); if(!s) return;
  l39ApReset();
  L39.V=0; L39.state='fly'; L39.tailT=0; L39.hold=0; L39.brake=0; L39.gear=JET.gear=true;
  L39.pos.set(s.x, l39SurfH(s.x,s.z)+L39_GEARH, s.z);
  JET.q.setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2-s.h);
  L39.vel.set(0,0,0);
  const S=L39.st; S.u=S.v=S.w=S.p=S.q=S.r=0; S.T=0; S.de=S.da=S.dr=0; S.aDot=0;
  JET.V=0; JET.thr=0; JET.spool=0; JET.alpha=0; JET.beta=0; JET.nLoad=1; JET.sink=0; JET.shake=0;
  JET.gear=true; JET.gearAnim=false; JET.ground=true; JET.trim=0; L39.gearT=1;
  L39.coreG=.14; if(L39.coreM) L39.coreM.color.setScalar(.14);   // motor beží na voľnobeh (ako MiG po resete)
  S.n1=l39N1Eq(0,Math.max(0,l39AltM()),.55); L39.spool=S.n1/17600; S.engOn=true;   // motor beží – otáčky voľnobehu (l39Engine)
  L39.flap=0; L39.flapT=0; L39.brake=0; L39.stallT=0; L39.wheelA=0; L39.gMx=L39.gMn=null;
  L39_GUN.n=L39_GUN.max;                                               // nový stroj má plnú gondolu
  JET.group.visible=!!JET.parkedMig;   // jetCrash/cutscéna MiG schovali – na stojane však stále stojí
  if(!L39.group) return;
  L39.group.visible=true; for(const p of L39.gearParts) p.visible=true; l39GearVisual();
  car.x=s.x; car.z=s.z; car.h=s.h; car.vx=car.vz=0; car.y=L39.pos.y-L39_GEARH;
  JET.cam.set(s.x-Math.cos(s.h)*26, L39.pos.y+7, s.z-Math.sin(s.h)*26); JET.camOff=null;
  if(TILES.list.length) tilesEnsure(s.x,s.z,450);
  l39Mesh(0); jetThrottleHud(); jetGearHud();
}

/* ==== E. VZHĽAD – L-39C (predok +z, hore +y, vpravo −x; počiatok v osi motorov = ŤS) ==== */
const L39_ZCG=6.2;                    // ŤS 6,2 m od hrotu (reálny L-39C má dĺžku 12,13 m)
const l39Z=d=>L39_ZCG-d;              // stanica d [m] od hrotu → súradnica z modelu
const L39_TACT='5302';                // taktické číslo podľa fotografie poskytnutej používateľom (L-39ZAM 5302)

/* -- Farebná schéma: biely vrch, modrý pás po strane trupa, červený spodok, modré koncové nádrže.
      Podklad: fotografie stroja 5302 (Aerobatická team Vzdušných síl SR) od používateľa.
      Polohy a šírky jednotlivých polí sú odčítané z fotky, presné rozmery meraní nie sú – odhad. -- */
const L39_CW='#e9ebe8', L39_CB='#1a74bb', L39_CR='#d52a1e';      // biela / modrá / červená odčítané z fotografie

// textura trupu: vodorovné pásy podľa skutočnej výšky (os motora y = 0), pozdĺž osy x = stanica od hrotu 0..12,13 m
function l39SkinTex(){
  const W=1024, H=256, X=d=>d/L39_LEN*W, Y=y=>(1-(y+.95)/1.95)*H;
  const TOP=[[1.9,-.42],[2.6,-.18],[3.4,.02],[4.6,.16],[6.0,.24],[7.5,.30],[9.0,.34],[10.5,.34],[11.5,.30],[12.13,.24]],
    BOT=[[1.9,-.42],[2.6,-.34],[4.0,-.28],[5.5,-.24],[7.0,-.22],[8.5,-.20],[10.0,-.18],[11.5,-.16],[12.13,-.14]];
  const t=new THREE.CanvasTexture(texCanvas(W,H,g=>{
    g.fillStyle=L39_CW; g.fillRect(0,0,W,H);
    const edge=(pts,rev)=>{ for(const p of (rev? pts.slice().reverse() : pts)) g.lineTo(X(p[0]),Y(p[1])); };
    g.beginPath(); g.moveTo(X(BOT[0][0]),Y(BOT[0][1])); edge(BOT); g.lineTo(X(12.13),H); g.lineTo(X(1.9),H); g.closePath();
    g.fillStyle=L39_CR; g.fill();                                        // červený spodok – rastie od podvozkovej šachty dozadu
    g.beginPath(); g.moveTo(X(TOP[0][0]),Y(TOP[0][1])); edge(TOP); edge(BOT,true); g.closePath();
    g.fillStyle=L39_CB; g.fill();                                        // modrý pás medzi bielou a červenou
    g.fillStyle=L39_CB; g.fillRect(0,0,X(.26),H);                        // modrá špička nábežnej hrany
  }));
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t;
}
// textura krídla: pozdĺž rozpätia (x = |rozpätie|/4,6 m), po tetive jednotvaré.
// Plátno má dve polovice: horná patrí **horným** plochám (biela, ako na fotkách 5302), dolná **spodným**
// (červené pole v polovici rozpätia). Ktorá sa použije, vyberá UV_WING postavený na výške vrcholu.
function l39WingTex(){
  const S=a=>a/4.35*256;
  return new THREE.CanvasTexture(texCanvas(256,32,g=>{ g.fillStyle=L39_CW; g.fillRect(0,0,256,32);
    g.fillStyle=L39_CR; g.fillRect(S(2.00),16,S(0.95),16);               // červené pole len na spodnej strane (pohľad zdola z fotky)
    g.fillStyle=L39_CB; g.fillRect(S(4.12),0,256-S(4.12),32); }));       // prechod do modrej koncovej nádrže (obe strany)
}
// textura výškovky: biela s modrou špicou
function l39StabTex(){
  return new THREE.CanvasTexture(texCanvas(64,4,g=>{ g.fillStyle=L39_CW; g.fillRect(0,0,64,4);
    g.fillStyle=L39_CB; g.fillRect(64*.90,0,64*.10,4); }));
}
// textura kýla: biela s modrým pruhom pri smerovke (pruh je rovnobežný so závesom smerovky – z výkresu aj fotky)
function l39FinTex(){
  const X=d=>(d-8.7)/(12.4-8.7)*256, Y=y=>(1-y/2.90)*256;
  return new THREE.CanvasTexture(texCanvas(256,256,g=>{ g.fillStyle=L39_CW; g.fillRect(0,0,256,256);
    g.fillStyle=L39_CB; g.beginPath(); g.moveTo(X(10.78),Y(.60)); g.lineTo(X(11.18),Y(.60));
    g.lineTo(X(12.29),Y(2.90)); g.lineTo(X(11.89),Y(2.90)); g.closePath(); g.fill(); }));
}
// UV počítané zo súradníc vrcholov (podklad pre textúry vyššie); off = posun geometrie (záves kormidlovej plochy)
function l39UvFrom(g,off,fn){
  const p=g.attributes.position, uv=[];
  for(let i=0;i<p.count;i++) uv.push(...fn(p.getX(i)+off[0],p.getY(i)+off[1],p.getZ(i)+off[2]));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); return g;
}
// mapovania: trup (stanica zo súradnice z, výška), výškovka a kýl (stanica, výška).
// Krídlo tu mapovanie nemá – potrebuje vlastné, lebo vrch a spodok majú rôzne farby (l39WingTex, buildL39).
// vrch koreňa krídla (nábeh pred krídlom vedľa nasávaní) je biely ako krídlo: vrcholy trupu obrátené nahor
// pod úrovňou pásu dostanú bielu (v = 1) – podľa vrcholov, nie trojuholníkov, inak by hranica bola zubatá
const L39_UV_SKIN=(x,y,z,ny)=>[(L39_ZCG-z)/L39_LEN, ny>.5 && y<-.1 && Math.abs(x)>.45 && L39_ZCG-z>4.8 && L39_ZCG-z<9? 1 : (y+.95)/1.95], L39_UV_STAB=x=>[Math.abs(x)/2.05,.5],
  L39_UV_FIN=(x,y,z)=>[(L39_ZCG-z-8.7)/3.7,y/2.90];
// označenie stroja: biele taktické číslo (na modrom páse), štátny znak SR (červený štít, biely dvojkríž, modré trojvršie)
// a nápis "Aero L 39" – vzhľad aj farby podľa poskytnutej fotografie stroja 5302, kresba znaku je zjednodušená.
// Číslo aj nápis sa kreslia tak, aby vyplnili celé plátno (roztiahnu sa cez measureText) – placka označenia má potom správny pomer strán.
function l39MarkTex(kind){
  const [W,H]=kind==='num'? [216,72] : kind==='type'? [256,51] : kind==='intake'? [128,76] : [128,128];
  return new THREE.CanvasTexture(texCanvas(W,H,(g,w,h)=>{ g.clearRect(0,0,w,h);
    if(kind==='intake'){                                    // nábežný okraj nasávania: tmavý otvor s tenkou kovovou obrubou
      g.fillStyle='#191f23'; g.beginPath(); g.ellipse(w/2,h/2,w/2-3,h/2-3,0,0,7); g.fill();
      g.strokeStyle='#4a5257'; g.lineWidth=5; g.beginPath(); g.ellipse(w/2,h/2,w/2-7,h/2-7,0,0,7); g.stroke();   // vnútorný lem, nie biely prstenec
      g.fillStyle='rgba(150,162,170,.16)'; g.beginPath(); g.ellipse(w*.40,h*.32,w*.24,h*.10,0,0,7); g.fill(); return; }
    if(kind==='num'||kind==='type'){
      g.fillStyle=kind==='num'? '#f2f4f2' : '#123b63';
      g.font=kind==='num'? 'bold 64px sans-serif' : 'italic bold 64px Georgia,serif';
      g.textAlign='left'; g.textBaseline='alphabetic';
      const t=kind==='num'? L39_TACT : 'Aero L 39', m=g.measureText(t), asc=m.actualBoundingBoxAscent||46;
      g.setTransform((w-8)/m.width,0,0,(h-8)/asc,4,h-4); g.fillText(t,0,0); return; }   // základňa textu je na dolnom okraji plátna
    const shield=()=>{ g.beginPath(); g.moveTo(20,14); g.lineTo(108,14); g.lineTo(108,70);
      g.quadraticCurveTo(106,104,64,118); g.quadraticCurveTo(22,104,20,70); g.closePath(); };
    shield(); g.fillStyle='#d52a1e'; g.fill();
    g.save(); shield(); g.clip();                                            // trojvršie orezať podľa štítu
    g.fillStyle='#1a74bb';
    for(const [cx,cy,r] of [[38,104,15],[64,95,17],[90,104,15]]){ g.beginPath(); g.arc(cx,cy,r,0,7); g.fill(); }
    g.fillRect(10,104,108,24); g.restore();
    g.strokeStyle='#f4f5f3'; g.lineCap='round'; g.lineWidth=9; g.beginPath();
    g.moveTo(64,28); g.lineTo(64,84); g.moveTo(47,44); g.lineTo(81,44); g.moveTo(41,62); g.lineTo(87,62); g.stroke(); }));
}
/* --- MODEL: tvar trupu, krídla, chvosta, kabíny, nasávaní, koncových nádrží a dýzy je zo SketchUp
   modelu L-39 od používateľa (data/l39-model.js, prevod tools/l39_dae.py). Vlastné zostávajú náter
   (textúry nižšie, UV zo súradníc), podvozok, vzdušné brzdy, sedadlá, označenia, svetlá a jadro motora. --- */
// diel modelu: pozície Int16 v mm, normály Int8 (vyhladené s lomom 45° už pri prevode)
function l39DaeGeo(k){
  const D=window.LEVICE_L39.parts[k], pb=atob(D.p), qb=atob(D.q), n=D.n*9, pos=new Float32Array(n), nor=new Float32Array(n);
  for(let i=0;i<n;i++){
    let v=pb.charCodeAt(2*i)|pb.charCodeAt(2*i+1)<<8; if(v>32767) v-=65536; pos[i]=v/1000;
    let q=qb.charCodeAt(i); if(q>127) q-=256; nor[i]=q/127; }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.BufferAttribute(nor,3)); return g;
}
// UV zo súradníc a zvislej zložky normály (vrch a spodok krídla majú rôzny náter)
function l39UvN(g,fn){
  const p=g.attributes.position, n=g.attributes.normal, uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){ const u=fn(p.getX(i),p.getY(i),p.getZ(i),n.getY(i)); uv[2*i]=u[0]; uv[2*i+1]=u[1]; }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2)); return g;
}
// kormidlová plocha z modelu: skupina sa otáča okolo nábežnej hrany plochy (A → B, vnútorný → vonkajší koniec,
// pri smerovke spodok → vrch). Smer osi je rovnaký ako pri pôvodných plochách, takže znamienka v l39Surfaces platia.
function l39DaeHinged(G,k,mat,kind,uv){
  const [A,B]=window.LEVICE_L39.hinge[k], g=l39UvN(l39DaeGeo(k),uv); g.translate(-A[0],-A[1],-A[2]);
  const grp=new THREE.Group(); grp.position.set(A[0],A[1],A[2]);
  const m=new THREE.Mesh(g,mat); m.castShadow=true; grp.add(m); G.add(grp);
  return { g:grp, axis:new THREE.Vector3(B[0]-A[0],B[1]-A[1],B[2]-A[2]).normalize(), kind, sx:Math.sign(A[0])||1, a:0 };
}
function buildL39(){
  if(!LZT.hangar || !window.LEVICE_L39) return;                // stojan sa počíta až po postavení hangára
  const D=window.LEVICE_L39;
  const M=new THREE.MeshLambertMaterial({ map:l39SkinTex() }),  // trup: biely vrch, modrý pás, červený spodok
    WG=new THREE.MeshLambertMaterial({ map:l39WingTex() }),      // krídlo (pole podľa rozpätia)
    ST=new THREE.MeshLambertMaterial({ map:l39StabTex() }),      // výškovka (biela, modrá špica)
    FN=new THREE.MeshLambertMaterial({ map:l39FinTex() }),       // kýl (biely, modrý pruh pri smerovke)
    WL=new THREE.MeshLambertMaterial({ color:0xe9ebe8 }),       // biela: rám kabíny, nasávania, dvere šácht
    BL=new THREE.MeshLambertMaterial({ color:0x1a74bb }),       // modrá: koncové nádrže
    FR=new THREE.MeshLambertMaterial({ color:0x2f353a }),       // tmavé diely (kokpit, sedadlá)
    MT=new THREE.MeshLambertMaterial({ color:0x5b5f63 }),       // kov (podvozok, dýza)
    TY=new THREE.MeshLambertMaterial({ color:0x1b1c1e }),       // pneumatiky
    LN=new THREE.MeshPhongMaterial({ color:0xc9d2d8, shininess:90, specular:0xffffff }),   // kryty svetiel na koncoch nádrží
    GL=new THREE.MeshPhongMaterial({ color:0x5b6c78, shininess:120, specular:0xc2d4de, transparent:true, opacity:.40, depthWrite:false }),
    nozM=new THREE.MeshLambertMaterial({ map:jetNozzleTex() });
  // žeravé jadro motora vo výfuku – rovnaká textúra aj správanie ako MiG-29 (jas podľa plynu,
  // v noci nehasne); L-39 má jediný motor AI-25TL bez forsáže, takže bez plameňa za dýzou
  const coreM=new THREE.MeshBasicMaterial({ map:jetCoreTex(), color:0x202020, fog:false });
  coreM.userData.glow=true; L39.coreM=coreM;
  // SketchUp model nemá všade uzavreté plochy (kokpit, dýza) – rub musí byť vidieť
  for(const m of [M,WG,ST,FN,WL,BL,FR,MT,LN,GL,nozM]) m.side=THREE.DoubleSide;
  const G=new THREE.Group();
  const add=(par,geo,m,o)=>{ const me=new THREE.Mesh(geo,m); if(o) o(me); me.castShadow=true; par.add(me); return me; };
  const A0=(geo,m,o)=>add(G,geo,m,o);
  L39.group=G; L39.surf=[]; L39.gearParts=[]; L39.mainGear=[]; L39.doors=[]; L39.lights=[]; L39.wheelsMesh=[]; L39.abrk=[];

  // krídlo: vrch biely, spodok s červeným poľom – polovicu textúry vyberá smer normály
  const UV_WING=(x,y,z,ny)=>[Math.abs(x)/4.35,ny>-.3? .75 : .25];   // zvislé čelá plôch patria k vrchu (biele)
  A0(l39UvN(l39DaeGeo('fuse'),L39_UV_SKIN),M);
  A0(l39UvN(l39DaeGeo('wing'),UV_WING),WG);
  A0(l39UvN(l39DaeGeo('stab'),L39_UV_STAB),ST);
  A0(l39UvN(l39DaeGeo('fin'),L39_UV_FIN),FN);
  A0(l39DaeGeo('tank'),BL);                                     // koncové nádrže – na stroji tímu modré
  A0(l39DaeGeo('lens'),LN);                                     // kryty svetiel na prednom konci nádrží
  A0(l39DaeGeo('intake'),WL);                                   // obruby nasávaní za kabínou
  L39.ckpHide=[A0(l39DaeGeo('frame'),WL)];                                    // rám prekrytu kabíny
  L39.ckpHide.push(A0(l39DaeGeo('glass'),GL,m=>{ m.castShadow=false; m.renderOrder=2; }));   // z kabíny sa nekreslí (cockpit.js)
  A0(l39DaeGeo('nozzle'),MT);                                   // dýza
  for(const k of ['ail+','ail-']) L39.surf.push(l39DaeHinged(G,k,WG,'ail',UV_WING));
  for(const k of ['flp+','flp-']) L39.surf.push(l39DaeHinged(G,k,WG,'flp',UV_WING));
  for(const k of ['stab+','stab-']) L39.surf.push(l39DaeHinged(G,k,ST,'stab',L39_UV_STAB));
  L39.surf.push(l39DaeHinged(G,'rud',FN,'rud',L39_UV_FIN));
  A0(new THREE.CylinderGeometry(.016,.026,1.05,6).rotateX(Math.PI/2),MT,m=>m.position.set(0,-.725,l39Z(-.45)));  // dlhá pitotova trubica z hrotu (~1,1 m)

  /* kokpit: model má pod prekrytom len otvor až po brucho – tmavá vaňa bez vrchu a dve vystreľovacie sedadlá
     (prekryt je nad nimi v y 0,79, parapet v y ~0) */
  { const x=.40, y0=-.50, y1=-.02, z0=l39Z(2.45), z1=l39Z(5.62);
    const P=[[-x,y0,z0],[x,y0,z0],[x,y0,z1],[-x,y0,z1],[-x,y1,z0],[x,y1,z0],[x,y1,z1],[-x,y1,z1]], pos=[];
    for(const f of [[0,1,2,3],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])
      for(const i of [0,1,2,0,2,3]) pos.push(...P[f[i]]);
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.computeVertexNormals();
    A0(g,FR,m=>{ m.castShadow=false; }); }
  for(const d of [3.55,4.95]){
    const n0=G.children.length;
    A0(new THREE.BoxGeometry(.36,.30,.40),FR,m=>m.position.set(0,.14,l39Z(d)));                  // vystreľovacie sedadlá
    A0(new THREE.BoxGeometry(.26,.22,.16),FR,m=>m.position.set(0,.36,l39Z(d+.22)));
    if(d<4) L39.ckpHide.push(...G.children.slice(n0)); }             // opierka hlavy pod sklom
  A0(new THREE.BoxGeometry(.014,.15,.30),FR,m=>m.position.set(0,.775,l39Z(6.95)));                // listová anténa na chrbte (odhad)

  /* gondola kanóna GŠ-23L pod trupom za prednou kabínou (L-39ZA): brucho je tu ploché v y −0,89;
     rozmery a tvar odhad podľa fotiek ZA – zaoblená schránka ~2,3 m, vpredu dve hlavne vedľa seba */
  { const GN=new THREE.MeshLambertMaterial({ color:0x6d7275 }); GN.side=THREE.DoubleSide;
    A0(jetLoft([{z:l39Z(2.62),w:.07,h:.06,y:-1.04},{z:l39Z(2.78),w:.15,h:.13,y:-1.03},{z:l39Z(3.05),w:.18,h:.155,y:-1.04},
      {z:l39Z(4.45),w:.18,h:.155,y:-1.04},{z:l39Z(4.85),w:.12,h:.10,y:-.99},{z:l39Z(5.0),w:.04,h:.04,y:-.95}],16,2.4),GN);
    for(const sx of [-1,1]){
      A0(new THREE.CylinderGeometry(.028,.032,.42,8).rotateX(Math.PI/2),MT,m=>m.position.set(sx*L39_GUN_MUZ.x,L39_GUN_MUZ.y,l39Z(L39_GUN_MUZ.d+.21)));   // hlavne
      A0(new THREE.CylinderGeometry(.036,.036,.07,8).rotateX(Math.PI/2),FR,m=>m.position.set(sx*L39_GUN_MUZ.x,L39_GUN_MUZ.y,l39Z(L39_GUN_MUZ.d+.02))); }   // ústie (tlmič plameňa)
    A0(new THREE.BoxGeometry(.08,.03,1.1),GN,m=>m.position.set(0,-.88,l39Z(3.85))); }             // závesný nosník na bruchu

  /* výfuk: v trupe modelu je za dýzou rúra motora (polomer ~0,23 m, os y −0,055) – bola by vidieť biela
     s pásmi náteru, preto ju zvnútra prekrýva tmavá šrafovaná vložka a na jej dne je jadro motora */
  { const NZ=D.nozzle, r=.215, y=-.055, dA=11.0, dB=NZ.d0+.06, rB=NZ.r-.02;   // vložka sa za koncom rúry rozšíri k okraju dýzy
    A0(l39UvN(jetLoft([{z:l39Z(dA),w:r,h:r,y},{z:l39Z(11.55),w:r,h:r,y},{z:l39Z(dB),w:rB,h:rB,y:NZ.y}],22,2.2),
      (x,yy,z)=>[ (Math.atan2(x,yy-y)/(Math.PI*2)+.5)*2, (l39Z(dA)-z)/(dB-dA) ]),nozM,m=>{ m.castShadow=false; });
    A0(new THREE.CircleGeometry(r,20).rotateY(Math.PI),FR,m=>{ m.position.set(0,y,l39Z(dA-.02)); m.castShadow=false; });   // slepá priehradka
    A0(new THREE.CircleGeometry(r-.01,22).rotateY(Math.PI),coreM,m=>{ m.position.set(0,y,l39Z(dA+.002)); m.castShadow=false; }); }

  // vzdušná brzda: dve ploché dosky pod bruchom, záves pozdĺž osi (smeruje dopredu), otvárajú sa nadol;
  // v zatvorenom stave ležia na bruchu (y −0,78 v stanici 8,55)
  for(const sx of [-1,1]){ const hg=new THREE.Group(); hg.position.set(0,-.785,l39Z(8.55)); G.add(hg);
    add(hg,l39UvFrom(jetSlab([[.02,0],[.28,0],[.28,-.90],[.02,-.90]],.03,(a,b,c)=>[sx*a,c,b]),[0,-.785,l39Z(8.55)],L39_UV_SKIN),M);
    L39.abrk.push({ g:hg, sx }); }

  /* --- podvozok: predné koleso (riadené, skladá sa dopredu) a dva hlavné (skladajú sa dovnútra).
         Model ho nemá; stanice kolies sú podľa L39G.wheels (z=−0,55 / 4,48), záves hlavného je v spodku krídla --- */
  function gearLeg(par,x,py,z,leg,wr,ww,oleo){
    const fold=new THREE.Group(); fold.position.set(x,py,z); par.add(fold);
    add(fold,new THREE.CylinderGeometry(.075,.082,leg*.55,10),MT,m=>m.position.y=-leg*.275);          // valec tlmiča
    add(fold,new THREE.CylinderGeometry(.05,.05,leg*.52,10),WL,m=>m.position.y=-leg*.55-.02);         // chrómová piestnica
    add(fold,new THREE.BoxGeometry(.17,.11,.11),MT,m=>m.position.y=-leg+.03);
    if(oleo) add(fold,new THREE.BoxGeometry(.09,.34,.07),MT,m=>m.position.set(0,-leg+.20,.10));       // vedenie (torque link)
    const w=add(fold,new THREE.CylinderGeometry(wr,wr,ww,16).rotateZ(Math.PI/2),TY,m=>m.position.y=-leg);
    add(fold,new THREE.CylinderGeometry(wr*.5,wr*.5,ww*1.08,10).rotateZ(Math.PI/2),MT,m=>m.position.y=-leg);
    L39.wheelsMesh.push(w);
    return { g:fold, wheel:w, leg };
  }
  const nSteer=new THREE.Group(); nSteer.position.set(0,-.10,l39Z(1.72)); G.add(nSteer);   // stoplica riadenia predného kolesa
  const noseG=gearLeg(nSteer,0,-.02,0,L39_GEARH-.12-.28,.28,.16,true);
  L39.noseSteer=nSteer; L39.noseGear=noseG;
  // hlavný podvozok: záves je v spodku krídla (y −0,64 v rozchode 1,75 m)
  for(const sx of [-1,1]){ const mg=gearLeg(G,sx*1.75,-.62,l39Z(6.75),L39_GEARH-.62-.34,.34,.20,false); mg.sx=sx; L39.mainGear.push(mg); }
  for(const [x,y,z,sx,w,l] of [[-.26,-.83,l39Z(1.55),-1,.26,.86],[.26,-.83,l39Z(1.55),1,.26,.86],
    [-1.15,-.70,l39Z(6.85),-1,.52,1.15],[1.15,-.70,l39Z(6.85),1,.52,1.15]]){       // dvere šácht (brucho pod nosom, spodok krídla)
    const d=new THREE.Group(); d.position.set(x,y,z); G.add(d);
    add(d,new THREE.BoxGeometry(w,.03,l),WL,m=>m.position.set(sx*w/2,0,0));
    L39.doors.push({ g:d, sx }); }
  L39.gearParts=[noseG.g,...L39.mainGear.map(m=>m.g),...L39.doors.map(d=>d.g)];

  /* --- označenie: biele taktické číslo na modrom páse, znak SR na kýli a pod krídlom, nápis "Aero L 39" --- */
  const nmM=new THREE.MeshLambertMaterial({ map:l39MarkTex('num'), transparent:true, polygonOffset:true, polygonOffsetFactor:-2 }),
    crM=new THREE.MeshLambertMaterial({ map:l39MarkTex('crest'), transparent:true, polygonOffset:true, polygonOffsetFactor:-2 }),
    tyM=new THREE.MeshLambertMaterial({ map:l39MarkTex('type'), transparent:true, polygonOffset:true, polygonOffsetFactor:-2 });
  // placka označenia prehnutá cez trup ( trup je guľatý – rovná placka by na okrajoch odstávala ); r = polomer zahnutia
  const decal=(w,h,r)=>{ if(!r) return new THREE.PlaneGeometry(w,h);
    const g=new THREE.PlaneGeometry(w,h,4,2), p=g.attributes.position;
    for(let i=0;i<p.count;i++) p.setZ(i,-(p.getY(i)*p.getY(i))/(2*r));
    g.computeVertexNormals(); return g; };
  /* [šírka, výška, x, y, stanica od hrotu, otočenie, materiál, zahnutie] – x je o niečo viac ako polovičná šírka
     trupu modelu v danom mieste (inak placku potah skryje); číslo je pootočené podľa zužovania trupu dozadu */
  for(const [w,h,x,y,d,ry,mt,bn] of [[.75,.25,.69,.01,9.15,Math.PI/2+.19,nmM,.60],[.75,.25,-.69,.01,9.15,-Math.PI/2-.19,nmM,.60],
    [.55,.55,.068,1.45,10.70,Math.PI/2,crM],[.55,.55,-.068,1.45,10.70,-Math.PI/2,crM],   /* znak v strede pevnej časti kýla (model: nábeh v y 1,2 je v d ~9,85, kýl hrubý do 0,066) */
    [.50,.075,.775,.30,6.90,Math.PI/2,tyM,.30],[.50,.075,-.775,.30,6.90,-Math.PI/2,tyM,.30]]){
    const me=new THREE.Mesh(decal(w,h,bn),mt); me.position.set(x,y,l39Z(d)); me.rotation.y=ry; G.add(me); }
  for(const sx of [-1,1]){ const me=new THREE.Mesh(new THREE.PlaneGeometry(.9,.9),crM);   // znak pod bielym panelom krídla
    me.position.set(sx*3.55,-.53,l39Z(6.55)); me.rotation.x=Math.PI/2; G.add(me); }

  /* --- svetlá: výhradne sprity (počet svetiel scény sa nesmie meniť – AGENTS.md).
         Navigačné sú v krytoch na prednom konci koncových nádrží, tvorbové na hrote kýla. --- */
  const dot=new THREE.CanvasTexture(texCanvas(32,32,g=>{ const gr=g.createRadialGradient(16,16,1,16,16,15);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,32,32); }));
  for(const [x,y,z,c,s,form] of [[4.66,-.38,l39Z(5.18),0xff2a2a,.34,'navL'],[-4.66,-.38,l39Z(5.18),0x2aff4a,.34,'navR'],
    [0,2.86,l39Z(11.8),0xffffff,.30,'form'],[0,-.92,l39Z(2.0),0xfff0cc,.26,'land'],[0,.76,l39Z(6.5),0xff3a20,.24,'beacon']]){
    const mt=new THREE.SpriteMaterial({ map:dot, color:c, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
    mt.userData.glow=true; const sp=new THREE.Sprite(mt); sp.position.set(x,y,z); sp.scale.set(s,s,1); sp.userData.form=form;
    sp.visible=false; G.add(sp); L39.lights.push(sp); }

  G.visible=false; G.userData.sat=true; scene.add(G); L39.built=true;
  l39GearVisual();
}

// podvozok: vysunutý (gearT=1) zvislo, zasunutý sa zloží – hlavný dopredu do krídla, predný dopredu do trupu
function l39GearVisual(){
  const t=Math.max(0,Math.min(1,L39.gearT==null? 1 : L39.gearT)), f=1-t;
  for(const m of L39.mainGear||[]){ m.g.rotation.z=f*m.sx*1.30; m.g.position.x=m.sx*(1.75-f*.70); }
  if(L39.noseGear){ L39.noseGear.g.rotation.x=-f*1.10; L39.noseGear.g.position.z=-f*.55; }
  for(const d of L39.doors||[]) d.g.rotation.z=-f*d.sx*1.25;              // dvere padajú von od šachty
  for(const g of L39.gearParts||[]) g.visible=f<.985;
}

// kormidlá podľa stavu integrácie. Kladné otočenie skupiny okolo osi závesu (vnútorný → vonkajší koniec) zdvíha
// odtokovú hranu ľavej plochy (x > 0), pravej (os mieri na −x) ju spúšťa; smerovka (os nahor) ide kladne doprava.
// Podľa l39.py: kladné de = odtoková hrana DOLE (Cm = −0,0154·de, nos dole) → ťah knipla k sebe zdvihne výškovku;
// kladné da = náklon doprava → pravé krídelko hore, ľavé dole; kladné dr = nos doprava → smerovka doprava.
function l39Surfaces(){
  const S=L39.st, dA=S.da, dE=S.de, dR=S.dr, dF=-L39.flap;
  for(const s of L39.surf){ let ang=0;
    if(s.kind==='ail') ang=-dA;                   // krídelká sú diferenciálne – závesová os je na druhej strane zrkadlená, preto bez sx
    else if(s.kind==='flp') ang=s.sx*dF;          // klapky oboch krídiel naraz
    else if(s.kind==='stab') ang=-s.sx*dE;     // výškovka symetricky (kladné de = hrana dole)
    else ang=dR;                                  // smerovka
    if(Math.abs(ang-s.a)<1e-4) continue; s.a=ang; s.g.quaternion.setFromAxisAngle(s.axis,ang); }
  // L39.brake je kolesová brzda (KeyX); vo vzduchu tá istá klávesa otvára vzdušnú brzdu.
  // Na zemi ju neotváraj – inak by visela z brucha už na stojane, kde je parkovacia brzda vždy stlačená.
  for(const b of L39.abrk||[]) b.g.rotation.x=-(JET.ground? 0 : (L39.brake||0))*.85;   // klapka klesá von z brucha (záves je vpredu)
}

// trup podľa integrácie + otáčanie kolies, riadenie predného kolesa a svetlá podľa dennej doby
function l39Mesh(dt){
  if(!L39.built || !L39.group) return;
  const G=L39.group; G.position.copy(L39.pos); G.quaternion.copy(L39.q);
  l39Surfaces();
  for(const w of L39.wheelsMesh||[]) w.rotation.x=L39.wheelA||0;
  if(L39.noseSteer) L39.noseSteer.rotation.y=-(L39.cs.y||0)*L39G.steer*Math.max(.15,1-Math.min(1,(L39.V||0)/34));
  // navigačné / tvorbové svetlá: noc naplno, súmrak stlmené, deň vypnuté; maják bliká aj cez deň (~42/min)
  const dl=typeof DN!=='undefined'? DN.L : 1, nav=JET.on? (dl<.55? 1 : dl<.8? .35 : 0) : 0;
  L39.blink=(L39.blink||0)+(dt||0);
  const bk=JET.on && L39.blink%1.43<.12? 1 : 0;
  for(const sp of L39.lights||[]){
    const f=sp.userData.form;
    let o=f==='beacon'? bk*1.2 : nav;
    if(f==='land') o=JET.ground && JET.on && (L39.V||0)<17? .9 : nav;
    sp.material.opacity=Math.min(1,o); sp.visible=o>.02; }
  // jas jadra vo výfuku podľa plynu – rovnaký priebeh ako jetNozzles pri MiGu (voľnobeh tma, plný plyn oranžová)
  if(L39.coreM){ const tg=JET.on? .14+.62*(L39.spool||0) : .03;
    L39.coreG=(L39.coreG??tg)+(tg-(L39.coreG??tg))*Math.min(1,(dt||0)*2.5);
    L39.coreM.color.setScalar(Math.min(1,L39.coreG*(.95+Math.random()*.08))); }
  if(typeof letiskoLightsUpdate==='function') letiskoLightsUpdate(dt||0);
}



/* ============ F. HUD – zelené pásmové HUD (rýchlosť, výška, kurz, náklon, klesanie, G) ============ */
const L39_R2D=180/Math.PI;
const L39HUD={ w:0, h:0, val:[0,0,0], frame:null };
const _l39PV=new THREE.Vector3();

// priemet svetového bodu na obrazovku (použije rovnakú kameru ako scéna)
function l39HudProj(x,y,z){
  _l39PV.set(x,y,z).project(camera);
  if(_l39PV.z>1) return null;
  return { x:(_l39PV.x*.5+.5)*L39HUD.w, y:(-_l39PV.y*.5+.5)*L39HUD.h };
}
/* Prístroje L-39 namiesto HUD: skutočné L-39C/ZA HUD nemá – pilot letí podľa prístrojovej dosky a verzia ZA
   má odrazový gyroskopický zameriavač ASP-3NMU. Zameriavač sa kreslí do obrazu (l39GunSight), prístroje sú
   doska dolu (na dotykovom displeji hore – dolu sú ovládacie prvky). Rozloženie, stupnice a farby sú odhad,
   nie presná kópia dosky L-39. */
function l39HudDraw(cv,g){
  const show=JET.on && state==='drive' && JET.crashT<=0 && !(typeof BOOM!=='undefined' && BOOM.on) && !keys['KeyC'];
  const w=cv.width=Math.max(640,innerWidth), h=cv.height=Math.max(480,innerHeight);
  L39HUD.w=w; L39HUD.h=h;
  if(L39TUT.el) L39TUT.el.style.display=L39TUT.on && (show || state==='paused')? 'block' : 'none';   // okno tutoriálu len s doskou
  if(!show){ g.clearRect(0,0,w,h); if(typeof JET_SIGHT!=='undefined') JET_SIGHT.on=false; return; }
  if(typeof JET_SIGHT!=='undefined') JET_SIGHT.on=true;   // plátno je popísané – pri vypnutí ho treba vymazať
  g.clearRect(0,0,w,h); g.textBaseline='middle'; g.textAlign='center';
  l39GunSight(g,l39HudProj,'rgba(255,140,50,.95)',false);
  misHudDraw(g,w,h,Math.min(w,h)/720*1.3);   // ciele misie (missions.js)
  alnHudDraw(g,w,h,Math.min(w,h)/720*1.3);   // menovky dopravných lietadiel (airliners.js)
  // doska: 6 okrúhlych prístrojov + stĺpec kontroliek; na PC medzi panelom jazdy vľavo a pravým okrajom
  const x0=IS_TOUCH? 10 : 272, x1=IS_TOUCH? w-240 : w-16, s=Math.max(56,Math.min(150,(x1-x0)/9.6)), ph=s+8;   // min. 56 px – pri úzkom okne (800 px) sa doska zmestí celá
  const pw=s*9.6, px0=x0+Math.max(0,(x1-x0-pw)/2), py0=IS_TOUCH? 8 : h-ph-12;
  // panel autopilota nad doskou (dotyk: pod ňou) – rovnako široký ako doska, najviac 620 px
  const aw=pw*.72, ah=s*.80;
  if(ckpPanelLive()){ L39HUD.cv=cv; return; }   // z kabíny na PC je všetko na palubnej doske (cockpit.js)
  l39ApPanel(g,px0+(pw-aw)/2,IS_TOUCH? py0+ph+6 : py0-ah-6,aw,ah,s/140);
  g.textAlign='center'; g.textBaseline='middle';
  g.fillStyle='rgba(22,25,28,.86)'; l39RRect(g,px0,py0,pw,ph,10); g.fill();
  g.strokeStyle='rgba(120,128,134,.6)'; g.lineWidth=1.5; g.stroke();
  const r=s*.44, cy=py0+ph/2, X=i=>px0+s*(i+.5)+4, k=s/140;
  l39DialRow(g,X,cy,r,k);
  // stĺpec kontroliek a údajov
  l39Lamps(g,px0+s*7+6,py0+6,s*1.3-6,ph-12,k);
  // páčkový vypínač tlmičov v poslednom stĺpci
  l39SasSwitch(g,px0+s*8.3,py0,s*.6,ph,k);
  // tlačidlo TUTORIÁL vedľa tlmičov (tutoriál autopilota a ILS)
  l39TutButton(g,px0+s*8.95,py0,s*.6,ph,k);
  L39HUD.cv=cv;
}
// sedem okrúhlych prístrojov v rade – doska HUD aj doska v kabíne (cockpit.js); X(i) = stred i-teho
function l39DialRow(g,X,cy,r,k){
  const kmh=Math.max(0,L39.V)*3.6, vs=L39.vs||0;
  // rýchlomer 0–1 000 km/h
  l39Dial(g,X(0),cy,r,k,'km/h',0,1000,50,100,v=>String(v/100));
  l39Needle(g,X(0),cy,r*.82,l39DialA(Math.min(kmh,1000),0,1000),2.6*k,'#f2f2f2');
  // uhol nábehu a preťaženie (UAP) s kontrolkou α KRIT
  l39AoaG(g,X(1),cy,r,k);
  // umelý horizont s guličkou sklzu
  l39Horizon(g,X(2),cy,r,k);
  // výškomer: dlhá ručička 1 000 m na otáčku, krátka 10 000 m, okienko s výškou
  l39AltDial(g,X(3),cy,r,k,l39AltM());
  // variometer ±30 m/s (0 vľavo, stúpanie hore)
  l39VsDial(g,X(4),cy,r,k,vs);
  // kompas: otočná ružica, kurz hore, ručička ARK a vzdialenosť RSBN k majáku letiska
  l39Compass(g,X(5),cy,r,k);
  // otáčky motora (% N1)
  l39Dial(g,X(6),cy,r,k,'% ot.',0,110,5,20,v=>String(v/10));
  l39Needle(g,X(6),cy,r*.82,l39DialA(Math.min(110,(L39.spool||0)*100),0,110),2.6*k,'#f2f2f2');
}
function l39AltDial(g,x,y,r,k,alt){
  l39Dial(g,x,y,r,k,'m',0,1000,20,100,v=>v===1000? '' : String(v/100),true);
  g.fillStyle='#0b0d0f'; g.fillRect(x-r*.42,y+r*.22,r*.84,r*.30); g.fillStyle='#f2f2f2';
  g.font=`700 ${Math.round(12*k)}px ui-monospace,monospace`; g.fillText(String(Math.max(0,Math.round(alt/10)*10)),x,y+r*.37);
  l39Needle(g,x,y,r*.55,(alt/10000)*Math.PI*2,4*k,'#d8d8d8');
  l39Needle(g,x,y,r*.84,((alt%1000+1000)%1000)/1000*Math.PI*2,2.4*k,'#f2f2f2');
}
/* Páčkový vypínač (tumbler) tlmičov – na doskách L-39 sú páčkové vypínače, preto nie kolíska.
   Tlmiče sú doplnok hry (l39.py ich nemá), popis je vymyslený. Páčka hore = ZAP. Plocha na klik je
   v L39HUD.sasR (pixely plátna) – trafí ju poslucháč l39SasPointer. */
function l39SasSwitch(g,x,y,w,h,k){
  const cx=x+w/2, on=!!L39.sas;
  g.strokeStyle='rgba(120,128,134,.45)'; g.lineWidth=1; g.beginPath(); g.moveTo(x,y+8); g.lineTo(x,y+h-8); g.stroke();
  g.fillStyle='#d6dde2'; g.font=`700 ${Math.round(10*k)}px system-ui,sans-serif`; g.fillText('TLMIČE',cx,y+h*.12);
  g.font=`700 ${Math.round(10*k)}px ui-monospace,monospace`;
  g.fillStyle=on? '#7dffa0' : '#7b858c'; g.fillText('ZAP',cx,y+h*.27);
  g.fillStyle=on? '#7b858c' : '#ffb27a'; g.fillText('VYP',cx,y+h*.86);
  const py=y+h*.565, R=Math.min(w*.30,14*k);
  // matica so šesťhranom a podložka
  g.fillStyle='#1a1d20'; g.beginPath(); g.arc(cx,py,R*1.25,0,Math.PI*2); g.fill(); g.strokeStyle='#4a5056'; g.lineWidth=1.5*k; g.stroke();
  g.fillStyle='#8a9096'; g.beginPath(); for(let i=0;i<6;i++){ const a=i*Math.PI/3+Math.PI/6; g[i? 'lineTo' : 'moveTo'](cx+Math.cos(a)*R*.72,py+Math.sin(a)*R*.72); } g.closePath(); g.fill();
  // páčka: kužeľ od matice ku guľatej hlavičke, hore alebo dole
  const L=h*.20, d=on? -1 : 1, tx=cx, ty=py+d*L;
  const grd=g.createLinearGradient(cx-R*.4,0,cx+R*.4,0); grd.addColorStop(0,'#9aa1a7'); grd.addColorStop(.45,'#f4f6f8'); grd.addColorStop(1,'#6c7278');
  g.fillStyle=grd; g.beginPath(); g.moveTo(cx-R*.32,py); g.lineTo(tx-R*.20,ty); g.lineTo(tx+R*.20,ty); g.lineTo(cx+R*.32,py); g.closePath(); g.fill();
  g.beginPath(); g.arc(tx,ty,R*.30,0,Math.PI*2); g.fill(); g.strokeStyle='#555b60'; g.lineWidth=1; g.stroke();
  // kontrolka vedľa – zelená, keď tlmiče pracujú (vo vzduchu)
  const act=on && !JET.ground; g.fillStyle=act? '#3cff6a' : '#26292c'; g.beginPath(); g.arc(cx+R*1.55,y+h*.27,3.5*k,0,Math.PI*2); g.fill(); g.strokeStyle='#555'; g.lineWidth=1; g.stroke();
  L39HUD.sasR={ x:x+2, y:y+h*.04, w:w-4, h:h*.92 };
}
// klik / ťuknutie na vypínač – zachytí sa skôr ako rozhliadanie myšou (capture na window)
function l39SasPointer(e){
  const R=L39HUD.sasR, cv=L39HUD.cv;
  if(!R || !cv || !JET.on || JET.type!=='l39' || state!=='drive' || JET.crashT>0 || keys['KeyC']) return;
  const P=l39HitPt(e,cv); if(!P) return; const px=P.x, py=P.y;
  if(px<R.x || px>R.x+R.w || py<R.y || py>R.y+R.h) return;
  e.stopPropagation(); e.preventDefault(); l39SasToggle();
}
window.addEventListener('pointerdown',l39SasPointer,true);
function l39RRect(g,x,y,w,h,r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }
// uhol ručičky (od vrchu v smere hodín): stupnica 270° od −135° po +135°
function l39DialA(v,lo,hi){ return (-135+(v-lo)/(hi-lo)*270)*L39_D2R; }
function l39Bezel(g,x,y,r,k){
  g.fillStyle='#0d0f11'; g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.fill();
  g.strokeStyle='#5a6066'; g.lineWidth=2.5*k; g.stroke();
}
// číselník: full = celý kruh (výškomer), inak 270°; lab(v) = popisok hlavných dielikov
function l39Dial(g,x,y,r,k,unit,lo,hi,minor,major,lab,full){
  l39Bezel(g,x,y,r,k); g.strokeStyle='#e8e8e8'; g.fillStyle='#e8e8e8';
  g.font=`600 ${Math.round(11*k)}px ui-monospace,monospace`;
  for(let v=lo; v<=hi+1e-6; v+=minor){ const a=full? (v-lo)/(hi-lo)*Math.PI*2 : l39DialA(v,lo,hi), big=Math.abs(v/major-Math.round(v/major))<1e-6;
    const sa=Math.sin(a), ca=-Math.cos(a), r0=r*(big? .80 : .87);
    g.lineWidth=(big? 2 : 1)*k; g.beginPath(); g.moveTo(x+sa*r0,y+ca*r0); g.lineTo(x+sa*r*.94,y+ca*r*.94); g.stroke();
    if(big){ const t=lab(v); if(t) g.fillText(t,x+sa*r*.64,y+ca*r*.64); } }
  g.font=`600 ${Math.round(9*k)}px system-ui,sans-serif`; g.fillStyle='#9aa3aa'; g.fillText(unit,x,y+(full? -r*.30 : r*.55));
}
function l39Needle(g,x,y,len,a,wd,col){
  g.strokeStyle=col; g.lineWidth=wd; g.lineCap='round';
  g.beginPath(); g.moveTo(x-Math.sin(a)*len*.15,y+Math.cos(a)*len*.15); g.lineTo(x+Math.sin(a)*len,y-Math.cos(a)*len); g.stroke();
  g.lineCap='butt'; g.fillStyle='#444'; g.beginPath(); g.arc(x,y,3*wd/2.6,0,Math.PI*2); g.fill();
}
function l39Horizon(g,x,y,r,k){
  const roll=l39Bank(), pitch=l39Pitch()*L39_R2D, pk=r*.026;   // 1° sklonu = 2,6 % polomeru
  l39Bezel(g,x,y,r,k);
  g.save(); g.beginPath(); g.arc(x,y,r*.93,0,Math.PI*2); g.clip();
  g.translate(x,y); g.rotate(-roll);
  const hy=Math.max(-r*3,Math.min(r*3,pitch*pk));
  g.fillStyle='#3d84c4'; g.fillRect(-r*2,-r*4+hy,r*4,r*4);                // obloha
  g.fillStyle='#7a5532'; g.fillRect(-r*2,hy,r*4,r*4);                      // zem
  g.strokeStyle='#f2f2f2'; g.lineWidth=1.6*k; g.beginPath(); g.moveTo(-r,hy); g.lineTo(r,hy); g.stroke();
  g.lineWidth=1*k; g.font=`600 ${Math.round(8*k)}px ui-monospace,monospace`; g.fillStyle='#f2f2f2';
  for(const p of [-30,-20,-10,10,20,30]){ const yy=hy-p*pk, hw=r*(p%20===0? .34 : .22);
    if(Math.abs(yy)>r*.8) continue; g.beginPath(); g.moveTo(-hw,yy); g.lineTo(hw,yy); g.stroke(); g.fillText(String(Math.abs(p)),hw+8*k,yy); }
  // stupnica náklonu sa otáča s horizontom, index je pevný hore
  for(const a of [-60,-30,-20,-10,0,10,20,30,60]){ const ar=a*L39_D2R, sa=Math.sin(ar), ca=-Math.cos(ar);
    g.lineWidth=(a%30===0? 2 : 1.2)*k; g.beginPath(); g.moveTo(sa*r*.78,ca*r*.78); g.lineTo(sa*r*.92,ca*r*.92); g.stroke(); }
  g.restore();
  g.fillStyle='#ffb43c'; g.beginPath(); g.moveTo(x,y-r*.78); g.lineTo(x-5*k,y-r*.66); g.lineTo(x+5*k,y-r*.66); g.fill();
  // pevný symbol lietadla
  g.strokeStyle='#ffb43c'; g.lineWidth=3*k; g.beginPath();
  g.moveTo(x-r*.55,y); g.lineTo(x-r*.18,y); g.lineTo(x-r*.09,y+r*.09); g.moveTo(x+r*.55,y); g.lineTo(x+r*.18,y); g.lineTo(x+r*.09,y+r*.09); g.stroke();
  g.fillStyle='#ffb43c'; g.beginPath(); g.arc(x,y,2.5*k,0,Math.PI*2); g.fill();
  // ILS: stupnice odchýlky – GS vpravo (kosoštvorec = rovina; dole = lietadlo je nad ňou), LOC dole
  // (kosoštvorec = os dráhy). Dve bodky = plný výchyl. Bez signálu sa kosoštvorec nekreslí.
  { const IL=l39Ils(), sx=x+r*.80, sy=y+r*.80, sp=r*.17, dia=(px,py,on)=>{ g.beginPath(); g.moveTo(px,py-5*k); g.lineTo(px+5*k,py); g.lineTo(px,py+5*k); g.lineTo(px-5*k,py); g.closePath();
      if(on){ g.fillStyle='#ff5cf0'; g.fill(); } else { g.strokeStyle='#ff5cf0'; g.lineWidth=1.2*k; g.stroke(); } };
    if(IL && IL.locOk){
      g.fillStyle='#e8e8e8'; for(const i of [-2,-1,1,2]){ g.beginPath(); g.arc(sx,y+i*sp,1.8*k,0,Math.PI*2); g.fill(); g.beginPath(); g.arc(x+i*sp,sy,1.8*k,0,Math.PI*2); g.fill(); }
      g.fillRect(sx-5*k,y-.8*k,10*k,1.6*k); g.fillRect(x-.8*k,sy-5*k,1.6*k,10*k);
      const lc=Math.max(-2.3,Math.min(2.3,-IL.loc/L39ILS.locFS*2));    // lietadlo vpravo → os (kosoštvorec) vľavo
      dia(x+lc*sp,sy,Math.abs(IL.loc)<L39ILS.locFS);
      if(IL.gsOk){ const gc=Math.max(-2.3,Math.min(2.3,IL.gs/L39ILS.gsFS*2)); dia(sx,y+gc*sp,Math.abs(IL.gs)<L39ILS.gsFS); }
      const t='ILS '+IL.id+' '+(Math.max(0,IL.d)/1000).toFixed(1).replace('.',',')+' km';
      g.font=`700 ${Math.round(9*k)}px ui-monospace,monospace`; const tw=g.measureText(t).width+6*k;
      g.fillStyle='rgba(8,10,12,.8)'; g.fillRect(x-tw/2,y-r*.50-7*k,tw,14*k); g.fillStyle='#ff5cf0'; g.fillText(t,x,y-r*.50); }
  }
  // gulička sklzu (bočný kĺz β) v trubičke pod stredom
  const b=Math.max(-1,Math.min(1,(JET.beta||0)*L39_R2D/8)), ty=y+r*.62, tw=r*.42;
  g.fillStyle='rgba(10,10,10,.75)'; l39RRect(g,x-tw,ty-5*k,tw*2,10*k,5*k); g.fill();
  g.strokeStyle='#ddd'; g.lineWidth=1*k; g.beginPath(); g.moveTo(x-5*k,ty-5*k); g.lineTo(x-5*k,ty+5*k); g.moveTo(x+5*k,ty-5*k); g.lineTo(x+5*k,ty+5*k); g.stroke();
  g.fillStyle='#111'; g.strokeStyle='#eee'; g.beginPath(); g.arc(x-b*(tw-5*k),ty,4*k,0,Math.PI*2); g.fill(); g.stroke();
}
function l39VsDial(g,x,y,r,k,vs){
  l39Bezel(g,x,y,r,k); g.strokeStyle='#e8e8e8'; g.fillStyle='#e8e8e8'; g.font=`600 ${Math.round(11*k)}px ui-monospace,monospace`;
  const A=v=>(-90+v/30*160)*L39_D2R;                                       // 0 vľavo, ±30 m/s o 160° hore a dole
  for(let v=-30; v<=30; v+=5){ const a=A(v), sa=Math.sin(a), ca=-Math.cos(a), big=v%10===0;
    g.lineWidth=(big? 2 : 1)*k; g.beginPath(); g.moveTo(x+sa*r*(big? .80 : .87),y+ca*r*(big? .80 : .87)); g.lineTo(x+sa*r*.94,y+ca*r*.94); g.stroke();
    if(big) g.fillText(String(Math.abs(v)),x+sa*r*.64,y+ca*r*.64); }
  g.font=`600 ${Math.round(9*k)}px system-ui,sans-serif`; g.fillStyle='#9aa3aa'; g.fillText('↑ m/s ↓',x+r*.22,y);
  l39Needle(g,x,y,r*.82,A(Math.max(-31,Math.min(31,vs))),2.6*k,'#f2f2f2');
}
/* UKAZOVATEĽ UHLA NÁBEHU A PREŤAŽENIA – podľa kombinovaného prístroja UAP na L-39 (vzhľad a stupnice
   sú odhad). Ľavý polkruh: α −5 … 30° (biela ručička), oranžové a červené pole od 0,8 a 0,92 medzného
   uhla, ktorý dáva model (cy6 pri danom M). Pravý polkruh: preťaženie −2 … +8 G (oranžová ručička),
   značky maxima a minima od vzletu (L39.gMx/gMn). Kontrolka α KRIT: oranžová / červená blikajúca. */
function l39AoaCrit(){ return l39Coeffs(Math.max(0,L39.M||0)).cy6; }
function l39AoaG(g,x,y,r,k){
  l39Bezel(g,x,y,r,k);
  const crit=l39AoaCrit()*L39_R2D, D2R=L39_D2R;
  const Aa=v=>(-160+(Math.max(-5,Math.min(30,v))+5)/35*140)*D2R;          // α: zdola hore po ľavej strane
  const Ag=v=>(160-(Math.max(-2,Math.min(8,v))+2)/10*140)*D2R;             // G: zdola hore po pravej strane
  const arc=(a0,a1,col)=>{ g.strokeStyle=col; g.lineWidth=4*k; g.beginPath(); g.arc(x,y,r*.88,Math.min(a0,a1)-Math.PI/2,Math.max(a0,a1)-Math.PI/2); g.stroke(); };
  arc(Aa(crit*.8),Aa(crit*.92),'#ffb020'); arc(Aa(crit*.92),Aa(30),'#ff4636');
  arc(Ag(L39_LIM.g),Ag(8),'#ff4636');
  g.strokeStyle='#e8e8e8'; g.fillStyle='#e8e8e8'; g.font=`600 ${Math.round(10*k)}px ui-monospace,monospace`;
  const tick=(a,big,lab)=>{ const sa=Math.sin(a), ca=-Math.cos(a), r0=r*(big? .76 : .84);
    g.lineWidth=(big? 2 : 1)*k; g.beginPath(); g.moveTo(x+sa*r0,y+ca*r0); g.lineTo(x+sa*r*.94,y+ca*r*.94); g.stroke();
    if(lab!=null) g.fillText(lab,x+sa*r*.60,y+ca*r*.60); };
  for(let v=-5; v<=30; v+=5) tick(Aa(v),v%10===0,v%10===0? String(v) : null);
  for(let v=-2; v<=8; v++) tick(Ag(v),v%2===0,v%2===0? String(v) : null);
  g.font=`700 ${Math.round(10*k)}px system-ui,sans-serif`; g.fillStyle='#9aa3aa';
  g.fillText('α°',x-r*.28,y-r*.05); g.fillText('G',x+r*.28,y-r*.05);
  // značky maxima a minima preťaženia (trojuholníky na okraji)
  for(const v of [L39.gMx,L39.gMn]){ if(v==null) continue; const a=Ag(v), sa=Math.sin(a), ca=-Math.cos(a);
    g.fillStyle='#ffd27a'; g.beginPath(); g.moveTo(x+sa*r*.94,y+ca*r*.94); g.lineTo(x+sa*r*.80+ca*4*k,y+ca*r*.80-sa*4*k); g.lineTo(x+sa*r*.80-ca*4*k,y+ca*r*.80+sa*4*k); g.fill(); }
  const air=!JET.ground, a=air? (JET.alpha||0)*L39_R2D : 0, n=air? (JET.nLoad||1) : 1;
  l39Needle(g,x,y,r*.84,Ag(n),2.4*k,'#ffa040');
  l39Needle(g,x,y,r*.84,Aa(a),2.6*k,'#f2f2f2');
  // kontrolka α KRIT
  const lv=l39AoaLevel(), bl=(performance.now()%400)<200;
  g.fillStyle= lv===2? (bl? '#ff4636' : '#5a1a14') : lv===1? '#ffb020' : '#26292c';
  l39RRect(g,x-r*.36,y+r*.50,r*.72,r*.24,3*k); g.fill();
  g.fillStyle= lv? '#111' : '#5c6268'; g.font=`800 ${Math.round(9*k)}px system-ui,sans-serif`; g.fillText('α KRIT',x,y+r*.62);
}
// 0 = v poriadku, 1 = blízko medzného uhla (0,8), 2 = na hranici pádu (0,92); len vo vzduchu
function l39AoaLevel(){
  if(JET.ground || !JET.on) return 0;
  const q=(JET.alpha||0)/Math.max(.05,l39AoaCrit());
  return q>=.92? 2 : q>=.8? 1 : 0;
}
/* MAJÁK LETISKA pre ARK a RSBN – na Tekovskom Hrádku v skutočnosti nie je, hra ho dáva do stredu dráhy.
   ARK (rádiokompas, dlhé vlny) ukazuje smer bez obmedzenia dosahu; RSBN (UKV) meria vzdialenosť len
   na priamu viditeľnosť: dosah ≈ 4,12·(√h_lietadla + √h_antény) km, výšky v metroch nad majákom. */
function l39Beacon(){
  if(L39.bcn) return L39.bcn;
  if(typeof LZT==='undefined' || !LZT.built || typeof lztLL!=='function') return null;
  const R=lztLL(LZT_RWY), x=(R[0].x+R[1].x)/2, z=(R[0].z+R[1].z)/2;
  return L39.bcn={ x, z, y:groundH(x,z) };
}
function l39Nav(){
  const B=l39Beacon(); if(!B) return null;
  const dx=B.x-L39.pos.x, dz=B.z-L39.pos.z, d=Math.hypot(dx,dz)/1000;
  const brg=(Math.atan2(dx,-dz)*L39_R2D+360)%360;                          // kompasový azimut k majáku (sever = −z)
  const range=4.12*(Math.sqrt(Math.max(1,L39.pos.y-B.y))+Math.sqrt(10));   // anténa RSBN 10 m – odhad
  // tienenie terénom: 24 bodov na spojnici anténa → lietadlo; kopec nad ňou signál preruší (UKV ide priamo)
  let vis=d<=range;
  for(let i=1;i<24 && vis;i++){ const t=i/24, x=B.x-dx*t, z=B.z-dz*t;
    if(groundH(x,z)>B.y+10+(L39.pos.y-B.y-10)*t) vis=false; }   // t = 0 pri anténe
  return { brg, d, rsbn:vis };
}
function l39Compass(g,x,y,r,k){
  _l39F.set(0,0,1).applyQuaternion(JET.q);
  const hdg=(Math.atan2(_l39F.x,-_l39F.z)*L39_R2D+360)%360;               // kompasový azimut (sever = −z)
  l39Bezel(g,x,y,r,k); g.save(); g.translate(x,y); g.rotate(-hdg*L39_D2R);
  g.strokeStyle='#e8e8e8'; g.fillStyle='#e8e8e8';
  for(let a=0;a<360;a+=10){ const ar=a*L39_D2R, sa=Math.sin(ar), ca=-Math.cos(ar), big=a%30===0;
    g.lineWidth=(big? 2 : 1)*k; g.beginPath(); g.moveTo(sa*r*(big? .78 : .86),ca*r*(big? .78 : .86)); g.lineTo(sa*r*.94,ca*r*.94); g.stroke();
    if(big){ const t={0:'S',90:'V',180:'J',270:'Z'}[a]||String(a/10);
      g.save(); g.translate(sa*r*.62,ca*r*.62); g.rotate(ar); g.font=`${t.length===1&&isNaN(t)? 700 : 600} ${Math.round((isNaN(t)? 12 : 10)*k)}px ui-monospace,monospace`;
      g.fillStyle=t==='S'? '#ff7a5a' : '#e8e8e8'; g.fillText(t,0,0); g.restore(); } }
  g.restore();
  // kurzová značka autopilota (purpurová, ako „heading bug“) na okraji ružice
  { const a=(L39AP.hdg-hdg)*L39_D2R, sa=Math.sin(a), ca=-Math.cos(a), px=-ca, py=sa;
    g.fillStyle=L39AP.on&&L39AP.lat==='HDG'? '#ff5cf0' : '#a04d98'; g.beginPath();
    g.moveTo(x+sa*r*.80,y+ca*r*.80); g.lineTo(x+sa*r*.95+px*5*k,y+ca*r*.95+py*5*k); g.lineTo(x+sa*r*.95-px*5*k,y+ca*r*.95-py*5*k); g.closePath(); g.fill(); }
  g.strokeStyle='#ffb43c'; g.lineWidth=2.5*k; g.beginPath(); g.moveTo(x,y-r*.96); g.lineTo(x,y-r*.74); g.stroke();
  g.strokeStyle='#ffb43c'; g.lineWidth=2*k; g.beginPath(); g.moveTo(x,y-r*.3); g.lineTo(x,y+r*.3); g.moveTo(x-r*.22,y-r*.05); g.lineTo(x+r*.22,y-r*.05); g.moveTo(x-r*.1,y+r*.25); g.lineTo(x+r*.1,y+r*.25); g.stroke();
  // ARK: zelená ručička na maják (relatívne ku kurzu), so zadným pierkom
  const N=l39Nav();
  if(N){ const a=(N.brg-hdg)*L39_D2R, sa=Math.sin(a), ca=-Math.cos(a);
    g.strokeStyle='#5cff8a'; g.lineWidth=2.2*k; g.lineCap='round';
    g.beginPath(); g.moveTo(x-sa*r*.80,y-ca*r*.80); g.lineTo(x+sa*r*.80,y+ca*r*.80); g.stroke(); g.lineCap='butt';
    g.fillStyle='#5cff8a'; g.beginPath(); g.moveTo(x+sa*r*.90,y+ca*r*.90); g.lineTo(x+sa*r*.66-ca*5*k,y+ca*r*.66+sa*5*k); g.lineTo(x+sa*r*.66+ca*5*k,y+ca*r*.66-sa*5*k); g.fill(); }
  g.fillStyle='rgba(11,13,15,.85)'; g.fillRect(x-r*.46,y+r*.43,r*.92,r*.44);
  g.fillStyle='#f2f2f2'; g.font=`700 ${Math.round(11*k)}px ui-monospace,monospace`; g.fillText(String(Math.round(hdg)%360).padStart(3,'0')+'°',x,y+r*.55);
  // RSBN: vzdialenosť k majáku, mimo priamej viditeľnosti pomlčky
  g.font=`700 ${Math.round(9*k)}px ui-monospace,monospace`;
  g.fillStyle=N&&N.rsbn? '#5cff8a' : '#7b858c';
  g.fillText(N&&N.rsbn? (N.d<10? N.d.toFixed(1).replace('.',',') : Math.round(N.d))+' km' : 'RSBN ---',x,y+r*.76);
}
// kontrolky podvozka (zelená = dole a zaistený, červená = v pohybe), klapky, brzdy, pád; G, vyváženie, rádiovýškomer, náboje
function l39Lamps(g,x,y,w,h,k){
  const lamp=(lx,ly,rr,on,col)=>{ g.fillStyle=on? col : '#26292c'; g.beginPath(); g.arc(lx,ly,rr,0,Math.PI*2); g.fill(); g.strokeStyle='#555'; g.lineWidth=1; g.stroke(); };
  const gt=L39.gearT==null? 1 : L39.gearT, moving=JET.gearAnim || (gt>0 && gt<1), gy=y+h*.06, gx=x+w*.5, lr=4.5*k;
  for(const [dx,dy] of [[0,-.0],[-1,1],[1,1]]) lamp(gx+dx*lr*2.6,gy+dy*lr*2.2,lr,moving || gt>=1,moving? '#ff4a3a' : '#3cff6a');
  const row=(i,txt,col)=>{ g.fillStyle=col||'#d6dde2'; g.textAlign='left'; g.fillText(txt,x+4*k,y+h*(.25+i*.12)); };
  g.font=`600 ${Math.round(11*k)}px ui-monospace,monospace`;
  const stall=(JET.alpha||0)>L39M.aStall*.86 || (L39.V*3.6<170 && !JET.ground && L39.pos.y-groundH(L39.pos.x,L39.pos.z)>20);
  const blink=(performance.now()%600)<300, n=JET.ground? 1 : (JET.nLoad||1), agl=L39.pos.y-groundH(L39.pos.x,L39.pos.z)-L39.gearH;
  row(0,'KLAPKY '+Math.round(L39.flap*L39_R2D)+'°', L39.flap>.01? '#ffd27a' : null);
  row(1,(L39.brake? '■' : '□')+' BRZDY', L39.brake? '#ffb43c' : '#7b858c');
  row(2,(stall&&blink? '■' : '□')+' PÁD', stall? '#ff5a4a' : '#7b858c');
  row(3,'G '+(n>=0? '+' : '')+n.toFixed(1), n>6? '#ff5a4a' : null);
  row(4,'VYV '+(JET.trim>=0? '+' : '')+Math.round((JET.trim||0)*L39_R2D)+'°');
  row(5,'RV '+(agl<750? Math.max(0,Math.round(agl))+' m' : '---'), agl<20 && !JET.ground? '#ff5a4a' : null);   // rádiovýškomer do 750 m (rozsah odhad)
  if(L39_GUN) row(6,'NÁB '+L39_GUN.n, L39_GUN.n===0? '#ff5a4a' : L39_GUN.n<40? '#ffb43c' : null);
  g.textAlign='center';
}

/* ============ G. STOJAN, NASTUPOVANIE A VYSTUPOVANIE (napojenie na hru) ============ */
// medze výstrah (jetWarnings) – L-39 má iné rýchlosti a preťaženie ako MiG-29
const L39_LIM={ stall:170, g:7.6, gear:300, gearspd:380, amax:L39M.aStall };

// stojan na odbavovacej ploche pred hangárom – poradíme si, aj keby hangár z dát nevyšiel
// (LZT.standL39 nastavuje buildLetisko: pravý stojan pred hangárom, vľavo je MiG-29)
function l39Stand(){
  if(L39.parked) return L39.parked;
  const sp=(typeof letiskoSpawn==='function')? letiskoSpawn() : null;
  let p=null;
  if(typeof LZT!=='undefined' && LZT.standL39){ const q=LZT.standL39; p={ x:q.x, z:q.z, h:q.h }; }
  else if(typeof LZT!=='undefined' && LZT.hangar){
    const H=LZT.hangar, q=H.p(-2,42);
    p={ x:q.x, z:q.z, h:sp? sp.h : Math.atan2(H.fz,H.fx) };      // hra: dopredu = (cos h, sin h)
  } else if(sp) p={ x:sp.x-Math.sin(sp.h)*34, z:sp.z+Math.cos(sp.h)*34, h:sp.h };   // 34 m nabok od prahu
  if(!p) return null;
  if(typeof letiskoOnPaved==='function' && !letiskoOnPaved(p.x,p.z)) p.paved=false;
  L39.parked=p; l39ParkBox(p);
  if(!L39_HOME) L39_HOME={ x:p.x, z:p.z, h:p.h };   // stojan z naštartovania (l39ParkTo mení L39.parked)
  return p;
}
// L-39 má byť na zemi a nie v budove; po pristátí odstavenie presne tam, kde stroj zastal
function l39Spawn(){
  const p=l39Stand(); if(!p) return null;
  return { x:p.x, z:p.z, h:p.h };
}
// kolízna plocha stojaceho stroja (auto do neho nenarazí); rovnaký vzor ako heliPark (helicopter.js)
function l39ParkBox(p){
  if(L39.pb) return l39ParkBoxMove(p);
  const mk=(len,wid,off,zg)=>{ const ch=Math.cos(p.h), sh=Math.sin(p.h), u={x:ch,z:sh}, v={x:-sh,z:ch}, c={ x:p.x+u.x*off, z:p.z+u.z*off };
    const pts=[[-len/2,-wid/2],[len/2,-wid/2],[len/2,wid/2],[-len/2,wid/2]].map(([a,b])=>({ x:c.x+u.x*a+v.x*b, z:c.z+u.z*a+v.z*b }));
    const e={ pts, cx:c.x, cz:c.z, area:len*wid, levels:0, lv:0, kind:'yes', type:'house', custom:'l39-park',
      id:'l39Park'+zg, l39Park:true, yT:l39SurfH(p.x,p.z)+4.4, rad:Math.hypot(len,wid)/2+1.5, spec:off };
    WORLD.buildings.push(e); WORLD.bldGrid.add(c.x,c.z,e); return e; };
  L39.pb=[ mk(13.2,2.6,0.4,'fus'), mk(3.0,9.6,-1.4,'wing') ];
}
function l39ParkBoxMove(p){
  if(!L39.pb) return;
  for(const e of L39.pb){ const len=e.area/(e.id.endsWith('wing')? 9.6 : 2.6), wid=e.id.endsWith('wing')? 9.6 : 2.6;
    const ch=Math.cos(p.h), sh=Math.sin(p.h), u={x:ch,z:sh}, v={x:-sh,z:ch}, c={x:p.x+u.x*e.spec, z:p.z+u.z*e.spec};
    l39GridDrop(e);                                   // zo starej bunky mriežky preč, inak by sa pri každom odstavení hromadili
    e.pts=[[-len/2,-wid/2],[len/2,-wid/2],[len/2,wid/2],[-len/2,wid/2]].map(([a,b])=>({ x:c.x+u.x*a+v.x*b, z:c.z+u.z*a+v.z*b }));
    e.cx=c.x; e.cz=c.z; e.yT=l39SurfH(p.x,p.z)+4.4; WORLD.bldGrid.add(c.x,c.z,e); }
}
// odstráni záznam z bunky mriežky budov, kde bol naposledy pridaný (makeGrid nemá remove)
function l39GridDrop(e){
  const G=WORLD.bldGrid, a=G.m.get(G.key(e.cx,e.cz));
  if(!a) return; const i=a.indexOf(e); if(i>=0) a.splice(i,1); G.k=-1;
}
// postaviť stroj na zem – motor vypnutý, podvozok dole, brzdy zabraté (mení len polohu a stav)
function l39Pose(x,z,h){
  L39.pos.set(x, l39SurfH(x,z)+L39_GEARH, z);
  JET.q.setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2-h);
  L39.vel.set(0,0,0);
  const S=L39.st; S.u=S.v=S.w=S.p=S.q=S.r=0; S.T=0; S.de=S.da=S.dr=0; S.aDot=0;
  JET.ground=true; L39.ground=true; L39.wheels=3; L39.V=0; JET.V=0; L39.thr=0; JET.thr=0; L39.spool=0; S.T=0; S.n1=0; S.engOn=false;   // motor vypnutý
  JET.gear=true; L39.gearT=1; L39.brake=1; L39.stallT=0; L39.tailT=0; JET.trim=0;
  L39.flap=0; L39.flapT=0;   // odstavený stroj má klapky zatiahnuté (l39Mesh ich podľa toho otočí)
  L39.coreG=.03; if(L39.coreM) L39.coreM.color.setScalar(.03);   // odstavený stroj má motor vypnutý
  if(L39.group){ L39.group.visible=true; for(const q of L39.gearParts) q.visible=true; l39GearVisual(); l39Mesh(0); }
}
// odstaviť stroj na (nové) miesto – kolízna plocha okolo neho platí, len kým na ňom stojí
function l39ParkTo(x,z,h){
  const p=L39.parked||{}; p.x=x; p.z=z; p.h=h; L39.parked=p; L39.state='parked';
  l39ParkBoxMove(p); l39Pose(x,z,h);
}
function l39Park(){ if(L39.parked) l39ParkTo(L39.parked.x, L39.parked.z, L39.parked.h); }
// stojan z naštartovania (odkladá ho l39Stand) – kam stroj vrátime, keď v menu vyberieš iné miesto
// alebo keď vzlietne MiG-29, inak by L-39 ostalo stáť kdekoľvek pristálo, prípadne aj vo vzduchu
let L39_HOME=null;
function l39HomeStand(){
  if(!L39_HOME) return false;
  L39.state='parked';
  // Práve štartuje MiG‑29: L39.pos/L39.q sú totožné s JET.pos/JET.q, preto polohu MiGu odložíme a po
  // postavení Albatrosa vrátime – model L-39 tak ostane viditeľný na stojane. Ostatný stav (V, plyn,
  // podvozok) l39Pose prepíše, ale volá sa len z jetEnable(true) tesne pred jetReset, ktorý ho nastaví nanovo.
  if(JET.on && JET.type!=='l39'){
    const px=JET.pos.x, py=JET.pos.y, pz=JET.pos.z, pq=JET.q.clone();
    l39ParkTo(L39_HOME.x, L39_HOME.z, L39_HOME.h);
    JET.pos.set(px,py,pz); JET.q.copy(pq); return true; }
  l39ParkTo(L39_HOME.x, L39_HOME.z, L39_HOME.h);
  return true;
}

// auto vedľa odstaveného stroja – 7 m nabok od osi (pri výstupe z lietadla)
function l39CarSpawn(){
  const p=L39.parked||l39Stand(); if(!p) return null;
  return { x:p.x-Math.sin(p.h)*7, z:p.z+Math.cos(p.h)*7, h:p.h };
}

function l39Near(){
  if(!L39.built || JET.on || state!=='drive') return null;
  const p=L39.parked; if(!p || L39.state!=='parked') return null;
  const d=Math.hypot(car.x-p.x, car.z-p.z);
  return d<15? { d:d } : null;
}
function l39Enter(){
  const p=l39Stand(); if(!p || !L39.built || JET.on) return false;
  if(Math.hypot(car.x-p.x, car.z-p.z)>18){ showMsg('Ďaleko od L-39',1200); return false; }
  JET.type='l39'; JET.lim=L39_LIM; JET.gearH=L39_GEARH;      // výška osi nad zemou pre AGL a výstrahy
  jetEnable(true);                              // skryje auto, zapne kameru, zvuk a HUD stíhačky (spoločné); MiG ostáva na stojane
  JET.crashT=0;
  if(L39_SIGN.el) L39_SIGN.el.style.display='none';        // pozvánka na nastúpenie patrí len k autu
  l39Pose(p.x,p.z,p.h); L39.state='fly';        // sedíme na stojane (kolízna plocha už neplatí)
  l39Hint();
  showMsg('L-39 Albatros – plyn PgUp; kým nie si na dráhe, len roluje. Dvakrát F (45°) a pri ~185 km/h mierne potiahni (S).',9000);
  return true;
}
/* Štart hry priamo v L-39 (výber miesta v menu) – rovnaké pohodlie ako pri stíhačke: sedíme v
   kokpite a stroj už stojí pripravený na dráhe. Na ploche pred hangárom je len odstavený (stojan
   LZT.standL39, k nemu sa nastupuje klávesom N autom); priamy štart zo stojana by nedával zmysel –
   stroj má predok kolmo na dráhu a rozbeh si vyžiada celú jej dĺžku, takže by prvý let končil v trase.
   jetEnable(true) zavolá jetReset → l39Reset, ktorý stroj postaví na počiatok dráhy (20 m od prahu). */
function l39Start(){
  if(!L39.built) return false;
  JET.type='l39'; JET.lim=L39_LIM; JET.gearH=L39_GEARH;
  jetEnable(true);                                  // skryje auto, zapne kameru, zvuk a HUD, postaví stroj na dráhu; MiG ostáva na stojane
  JET.crashT=0;
  l39Hint();
  showMsg('L-39 na dráhe – dvakrát F (klapky 45°), plný plyn (PgUp) a pri ~185 km/h mierne potiahni (S). Dráha je krátka, brzdni X.',9000);
  return true;
}
function l39Exit(){
  if(!JET.on || JET.type!=='l39') return false;
  if(!JET.ground || L39.V>2.5){ showMsg('Najprv úplne zastav (pod 9 km/h)',2500); return false; }
  l39TutEnd();                                  // vystúpenie ukončí tutoriál
  const x=L39.pos.x, z=L39.pos.z, h=l39Heading();
  l39ParkTo(x,z,h);                             // odstaviť presne tam, kde sme pristáli
  l39GunClear();                                // strely a stopovky po vystúpení zmiznú
  jetEnable(false);                             // auto + pôvodná nápoveda a polomery dlaždíc
  JET.type='mig'; JET.lim=null; JET.gearH=L39_GEARH;          // lietanie MiGu vypnuté – výška patrí odstavenému L-39
  const c=l39CarSpawn(); if(c) placeCar(c.x,c.z,c.h); jetCarBack();   // auto odložíme 7 m nabok od stroja
  showMsg(IS_TOUCH? 'Vystúpil si z L-39 – nastúpiš znova tlačidlom ' : 'Vystúpil si z L-39 – nastúpiš znova klávesom N',2500);
  return true;
}
function l39Hint(){
  const hint=document.getElementById('hint'); if(!hint) return;
  hint.innerHTML='<b>PgUp / PgDn</b> – plyn · <b>T / R</b> – vyvažovanie<br><b>W / S</b> – nos dole / hore · <b>A / D</b> – náklon · <b>Q / E</b> – smerovka<br><b>F</b> – klapky 0/25/45° · <b>G</b> – podvozok · <b>Y</b> – tlmiče · <b>Z</b> – autopilot · <b>Medzerník</b> – kanón GŠ-23 · <b>X</b> / <b>B</b> – brzdy, vo vzduchu vzdušná brzda<br><b>J</b> – misie · <b>N</b> – vystúpiť (len na zemi) · <b>I</b> – kabína / zvonku · <b>C</b> – pohľad dozadu · <b>Tab</b> – mapa';
}
// jemná pozvánka vedľa odstaveného stroja (volá sa z hlavnej slučky, kedykoľvek ide auto)
const L39_SIGN={ el:null };
function l39BoardHint(){
  // pozvánka platí pre L-39 aj pre MiG-29 na susednom stojane (jetNear v src/jet.js)
  const nL=l39Near(), n=nL || (typeof jetNear==='function'? jetNear() : null), el=L39_SIGN.el||null;
  if(L39_SIGN.near!==!!n){ L39_SIGN.near=!!n; document.body.classList.toggle('l39near',!!n); }   // dotykové tlačidlo 🛩️
  if(!n){ if(el) el.style.display='none'; return; }
  const kind=nL? 'l39' : 'mig';
  if(!L39_SIGN.el){ const d=document.createElement('div');
    d.style.cssText='position:fixed;left:50%;bottom:19%;transform:translateX(-50%);z-index:6;pointer-events:none;'+
      'background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:8px 16px;'+
      'color:var(--tx);font:500 16px/24px Barlow,system-ui,sans-serif';
    document.body.appendChild(d); L39_SIGN.el=d; }
  if(L39_SIGN.kind!==kind){ L39_SIGN.kind=kind;
    L39_SIGN.el.innerHTML=(IS_TOUCH? uiIcon('plane') : '<kbd>N</kbd>')+' Nastúpiť do '+(kind==='l39'? 'L-39 Albatros' : 'MiG-29'); }
  L39_SIGN.el.style.display='block';
}

/* ==== F. KANÓNY: GŠ-23L (L-39ZA) a GŠ-30-1 (MiG-29) ====
   L-39: dvojhlavňový 23 mm kanón v odnímateľnej gondole pod trupom za prednou kabínou, medzerník, 150 nábojov,
   ~3 400 rán/min, ~715 m/s. MiG-29: jednohlavňový 30 mm kanón v ľavom koreni krídla, kláves V (medzerník je zámok
   rakiet), 150 nábojov, ~1 650 rán/min, ~860 m/s. Verejne uvádzané údaje; rozptyl, stopovky a účinok sú odhad.
   Strely sú body s tiažou bez odporu vzduchu (na ~2 km stačí); doplnia sa po zastavení na letisku, MiG v arkáde aj sám. */
const L39_GUN={ n:150, nMig:150, max:150, acc:0, rounds:[], ri:0, tr:null, flash:null, flashMig:null,
  booms:[], fx:[], fi:0, hits:new WeakMap(), emptyMsg:false, barrel:1, arcT:0 };
// life = čas letu strely v s (dostrel ~2,9 km L-39, ~3,9 km MiG, k tomu rýchlosť stroja), rovnako v MPS_T (mp-shots.js)
// k = počítadlo nábojov v L39_GUN, veh/sam = zásahy na zničenie vozidla / batérie PVO
const L39_GUN_SPEC={
  l39:{ k:'n', name:'GŠ-23', rate:3400/60, v0:715, life:4, disp:.007, veh:2, sam:4, boom:.8, key:'Space', lp:2400, f0:90 },
  mig:{ k:'nMig', name:'GŠ-30', rate:1650/60, v0:860, life:4.5, disp:.004, veh:1, sam:2, boom:1.1, key:'KeyV', lp:1500, f0:60 } };
function l39GunSpec(){ return L39_GUN_SPEC[JET.type==='l39'? 'l39' : 'mig']; }
// ústie hlavne vo svete (barrel ±1 = ľavá / pravá hlaveň L-39, 0 = stred gondoly)
function l39GunMuzzle(out,barrel){
  if(JET.type==='l39') out.set(barrel*L39_GUN_MUZ.x,L39_GUN_MUZ.y,l39Z(L39_GUN_MUZ.d));
  else out.set(JET_GUN_MUZ.x,JET_GUN_MUZ.y,JET_GUN_MUZ.z);
  return out.applyQuaternion(JET.q).add(JET.pos);
}
// rýchlosť stroja vo svete (MiG v arkáde a na zemi letí za nosom)
function l39GunVel(out){
  if(JET.type==='l39') return out.copy(L39.vel);
  if(JET.vel && !JET.ground && JET.vel.lengthSq()>1) return out.copy(JET.vel);
  return out.set(0,0,1).applyQuaternion(JET.q).multiplyScalar(JET.V);
}
// po vystúpení: strely, stopovky a záblesky zmiznú (l39GunUpdate už nebeží)
function l39GunClear(){
  const G=L39_GUN; for(const R of G.rounds) R.on=false;
  for(const o of [G.tr,G.flash,G.flashMig]) if(o) o.visible=false;
}
const L39_GUN_MUZ={ y:-1.06, d:2.42, x:.065 };   // ústia hlavní (model: front gondoly, dve hlavne vedľa seba)
const _lgA=new THREE.Vector3(), _lgB=new THREE.Vector3(), _lgF=new THREE.Vector3(), _lgQB=[];
function l39GunInit(){
  const G=L39_GUN;
  for(let i=0;i<160;i++) G.rounds.push({ on:false, pos:new THREE.Vector3(), vel:new THREE.Vector3(), t:0, tracer:false });
  // stopovky: jedna geometria čiar (jedno vykreslenie), každá svietiaca strela je čiara dlhá ~15 m
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(160*6),3));
  const m=new THREE.LineBasicMaterial({ color:0xffc870, transparent:true, opacity:.95, blending:THREE.AdditiveBlending, depthWrite:false, fog:false });
  m.userData.glow=true;
  G.tr=new THREE.LineSegments(geo,m); G.tr.frustumCulled=false; G.tr.userData.sat=true; G.tr.visible=false; scene.add(G.tr);
  // dopady: záblesk (aditívny) a prach – sprity z rovnakej textúry ako výbuchy
  for(let i=0;i<90;i++){ const fl=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffb060, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
    fl.userData.glow=true; const F=new THREE.Sprite(fl); F.visible=false; F.userData.sat=true; scene.add(F);
    const D=new THREE.Sprite(new THREE.SpriteMaterial({ map:jetPuffTex(), color:0x8d806c, transparent:true, depthWrite:false })); D.visible=false; D.userData.sat=true; scene.add(D);
    G.fx.push({ F, D, t:9 }); }
  // záblesk v ústí hlavní (pripnutý k modelu)
  if(JET.group){ const fm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffc070, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
    fm.userData.glow=true; G.flashMig=new THREE.Sprite(fm); G.flashMig.position.set(JET_GUN_MUZ.x,JET_GUN_MUZ.y,JET_GUN_MUZ.z+.5); G.flashMig.visible=false; JET.group.add(G.flashMig); }
  if(L39.group){ const fm=new THREE.SpriteMaterial({ map:jetPuffTex(), color:0xffc070, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
    fm.userData.glow=true; G.flash=new THREE.Sprite(fm); G.flash.position.set(0,L39_GUN_MUZ.y,l39Z(L39_GUN_MUZ.d-.35)); G.flash.visible=false; L39.group.add(G.flash); }
}
// výstrel: strela z ústia striedavo ľavej a pravej hlavne, rýchlosť stroja + úsťová, malý rozptyl; age = posun v rámci snímky
function l39GunShot(age,S){
  const G=L39_GUN, R=G.rounds[G.ri]; G.ri=(G.ri+1)%G.rounds.length; G[S.k]--; G.barrel=-G.barrel;
  l39GunMuzzle(R.pos,G.barrel);
  _lgF.set((Math.random()-.5)*S.disp,(Math.random()-.5)*S.disp,1).normalize().applyQuaternion(JET.q);
  l39GunVel(R.vel).addScaledVector(_lgF,S.v0); R.pos.addScaledVector(R.vel,age); R.t=age;
  R.tracer=(G[S.k]%2)===0; R.on=true; R.S=S; mpsGun(S.k==='nMig',R.pos,R.vel,age);                          // každá druhá strela je svetlica (odhad)
}
// zásah strely v bode: zem, budova, chladiaca veža alebo komín (vozidlá rieši l39GunSegBox po celej úsečke)
function l39GunHitAt(x,y,z){
  const gh=groundH(x,z); if(y<gh+.2) return { kind:'ground' };
  if(y-gh>230) return null;                                            // nad najvyššími komínmi už nič nie je
  _lgQB.length=0; WORLD.bldGrid.query(x,z,_lgQB);
  const uni=!rubBusy();
  for(const b of _lgQB){ const top=b.rubU && uni? b.rubT : b.yT; if(top===undefined || b.noRender || b.ruined || !b.pts || y>top || (b.heliPark && !HELI.parked) || (b.l39Park && L39.state!=='parked') || (b.jetPark && !JET.parkedMig)) continue;
    if(pointInPoly(x,z,b.pts) && !(b.bites && rubHole(b,x,z,y))) return { kind:'bld', b }; }
  if(typeof MOCH!=='undefined' && !HIST_ON()){ for(const T of MOCH.towers) if(Math.hypot(x-T.x,z-T.z)<T.r*.75 && y<(T.gy||0)+T.h) return { kind:'tower' };
    for(const C of MOCH.chims) if(Math.hypot(x-C.x,z-C.z)<C.r+1 && y<groundH(C.x,C.z)+C.h) return { kind:'chim' }; }
  return null;
}
// prienik úsečky A→B s natočeným kvádrom vozidla (stred x,z, smer h, polodĺžka hl, pološírka hw, výška y…y+ht);
// vráti podiel úsečky 0…1 alebo −1. Strela preletí za snímku ~15 m – bodové testy by auto (1,6 m) preskočili.
function l39GunSegBox(A,B,x,z,h,hl,hw,y,ht){
  const fx=Math.cos(h), fz=Math.sin(h), ax=A.x-x, az=A.z-z, dx=B.x-A.x, dz=B.z-A.z;
  const o=[ax*fx+az*fz, -ax*fz+az*fx, A.y-y], d=[dx*fx+dz*fz, -dx*fz+dz*fx, B.y-A.y], lo=[-hl,-hw,0], hi=[hl,hw,ht];
  let t0=0, t1=1;
  for(let i=0;i<3;i++){
    if(Math.abs(d[i])<1e-9){ if(o[i]<lo[i] || o[i]>hi[i]) return -1; continue; }
    let a=(lo[i]-o[i])/d[i], b=(hi[i]-o[i])/d[i]; if(a>b){ const t=a; a=b; b=t; }
    if(a>t0) t0=a; if(b<t1) t1=b; if(t0>t1) return -1; }
  return t0;
}
function l39GunBoom(p,k){
  const G=L39_GUN; let B=G.booms.find(b=>!b.g.visible); if(!B){ B=jetMakeBoom(); G.booms.push(B); }
  jetBoomStart(B,p,k); jetSfx('boom', Math.max(.2,.8-Math.hypot(p.x-JET.pos.x,p.z-JET.pos.z)/3000));
}
// dopad: záblesk + prach; vozidlo zničia 2 zásahy, batériu PVO 4 zásahy do 7 m (23 mm trieštivo-trhavé strely)
function l39GunImpact(p,hit,dir,S){
  const G=L39_GUN, E=G.fx[G.fi]; G.fi=(G.fi+1)%G.fx.length;
  if(hit.kind!=='ground') p.addScaledVector(dir,-1);                  // záblesk pred stenou, nie v nej
  E.t=0; E.F.position.copy(p); E.D.position.copy(p); E.F.visible=E.D.visible=true;
  E.D.material.color.setHex(hit.kind==='ground'? 0x8d806c : hit.kind==='veh'||hit.kind==='farm'? 0x3d3a38 : 0x9a9690);
  let what=null;
  if(hit.kind==='mis') misGunHit(hit.V); else if(hit.kind==='ground') misGunGround(p);
  if(hit.kind==='veh'){ const b=hit.V, key=b.kind==='train'? b.o.c : b.o, n=(G.hits.get(key)||0)+1; G.hits.set(key,n);
    if(n>=S.veh){ jetDestroy(b); what=b.kind; l39GunBoom(p,S.boom); } }
  else if(hit.kind==='farm'){ const n=(G.hits.get(hit.V)||0)+1; G.hits.set(hit.V,n);
    if(n>=S.veh && farmWreckNear(p.x,p.z)){ what='farm'; l39GunBoom(p,S.boom); } }
  if(typeof SAM!=='undefined') for(const B of SAM.sites){ if(!B.alive || Math.hypot(p.x-B.x,p.z-B.z)>7 || p.y>B.y+8) continue;
    B.gunHits=(B.gunHits||0)+1; if(B.gunHits>=S.sam && samWreckNear(B.x,B.y+1,B.z)){ what='sam'; l39GunBoom(_lgA.set(B.x,B.y+1,B.z),1.1); } }
  if(what) showMsg(JET_WRECK_MSG[what],1200);
}
// zvuk paľby: krátke ranenia 57/s (zvuk sa vypočíta raz); prehráva sa po úsekoch 0,21 s plánovaných dopredu,
// takže po pustení medzerníka, pauze alebo vystúpení sám dohrá a nič nezostane bežať
function l39GunSound(on,S){
  const G=L39_GUN; if(!on || !audio.ctx || audio.muted) return; const c=audio.ctx;
  if(!S.buf){ const n=c.sampleRate*.3|0, d=(S.buf=c.createBuffer(1,n,c.sampleRate)).getChannelData(0), per=c.sampleRate/S.rate;   // 30 mm: redšie a hlbšie rany
    let lp=0; for(let i=0;i<n;i++){ const ph=(i%per)/c.sampleRate; lp=lp*.6+(Math.random()*2-1)*.4; d[i]=lp*Math.exp(-ph/.006)*1.8+Math.sin(i/c.sampleRate*2*Math.PI*S.f0)*Math.exp(-ph/.014)*.7; }
    S.out=c.createBiquadFilter(); S.out.type='lowpass'; S.out.frequency.value=S.lp; const g=c.createGain(); g.gain.value=.6; S.out.connect(g); g.connect(audio.master); }
  const chunk=Math.ceil(.2*S.rate)/S.rate, now=c.currentTime; if(!(G.sndEnd>now)) G.sndEnd=now+.02;
  while(G.sndEnd<now+.12){ const s=c.createBufferSource(); s.buffer=S.buf; s.connect(S.out); s.start(G.sndEnd,0,chunk); G.sndEnd+=chunk; }
}
function l39GunUpdate(dt){
  const G=L39_GUN; if(!G.tr) l39GunInit();
  const S=l39GunSpec(), mig=S.k==='nMig', arc=mig && JET.arcade;
  const fire=!!keys[S.key] && state==='drive' && JET.on && JET.crashT<=0 && !(typeof BOOM!=='undefined' && BOOM.on) && (mig? JET.group.visible : !!L39.group);
  if(fire && G[S.k]>0){ G.acc+=dt*S.rate; while(G.acc>=1 && G[S.k]>0){ G.acc-=1; l39GunShot(G.acc/S.rate,S); } G.emptyMsg=false; }
  else { G.acc=0; if(fire && !G.emptyMsg){ G.emptyMsg=true; showMsg(arc? 'Náboje minuté – nové o chvíľu' : 'Náboje minuté – pristaň na letisku a zastav',1800); } }
  l39GunSound(fire && G[S.k]>0,S);
  const fl=mig? G.flashMig : G.flash, other=mig? G.flash : G.flashMig;
  if(other) other.visible=false;
  if(fl){ fl.visible=fire && G[S.k]>0 && Math.random()<.7; if(fl.visible){ const s=(mig? 1.1 : .7)+Math.random()*.6; fl.scale.set(s,s,1); } }
  // doplnenie: stroj stojí na letisku 4 s bez streľby (pozemný personál nabije kanón); MiG v arkáde 5 s po minutí
  if(G[S.k]<G.max && !fire && JET.on && JET.ground && JET.V<1 && typeof jetAtAirport==='function' && jetAtAirport()){
    if((G.refT=(G.refT||0)+dt)>4){ G[S.k]=G.max; G.refT=0; showMsg('Kanón nabitý – 150 nábojov',1300); } }
  else G.refT=0;
  if(arc && G.nMig===0 && !fire){ if((G.arcT+=dt)>5){ G.nMig=G.max; G.arcT=0; showMsg('Kanón nabitý',1000); } } else G.arcT=0;
  // let striel (krok ≤ 3 m – auto ani stĺp sa nepreskočí)
  let VB=null, FB=null, MB=null, nTr=0; const P=G.tr.geometry.attributes.position.array;
  for(const R of G.rounds){ if(!R.on) continue;
    if(!VB){ VB=jetVehBoxes(); FB=typeof farmBodies==='function'? farmBodies() : []; MB=misGunBoxes(); }
    R.t+=dt; const n=Math.max(1,Math.ceil(R.vel.length()*dt/3)), h=dt/n; let hit=null; _lgB.copy(R.pos);
    for(let i=0;i<n && !hit;i++){ R.pos.addScaledVector(R.vel,h); R.vel.y-=9.81*h; hit=l39GunHitAt(R.pos.x,R.pos.y,R.pos.z); }
    // vozidlá a stroje na úsečke od začiatku snímky po miesto dopadu (najbližší prienik vyhráva)
    { let bt=2, bh=null; const mx=(_lgB.x+R.pos.x)/2, mz=(_lgB.z+R.pos.z)/2, rr=_lgB.distanceTo(R.pos)/2;
      for(const b of VB){ if(Math.abs(b.x-mx)>rr+b.hl+1 || Math.abs(b.z-mz)>rr+b.hl+1) continue;
        const t=l39GunSegBox(_lgB,R.pos,b.x,b.z,b.h,b.hl+.2,b.hw+.2,b.y,b.ht); if(t>=0 && t<bt){ bt=t; bh={ kind:'veh', V:b }; } }
      for(const b of FB){ if(Math.abs(b.x-mx)>rr+b.hl+1 || Math.abs(b.z-mz)>rr+b.hl+1) continue;
        const t=l39GunSegBox(_lgB,R.pos,b.x,b.z,b.h,b.hl+.2,b.hw+.2,b.y,b.V.isCombine? 4.2 : 3); if(t>=0 && t<bt){ bt=t; bh={ kind:'farm', V:b.V }; } }
      for(const b of MB){ if(Math.abs(b.x-mx)>rr+b.hl+b.hw || Math.abs(b.z-mz)>rr+b.hl+b.hw) continue;   // lietadlo a terče misie (missions.js)
        const t=l39GunSegBox(_lgB,R.pos,b.x,b.z,b.h,b.hl,b.hw,b.y,b.ht); if(t>=0 && t<bt){ bt=t; bh={ kind:'mis', V:b }; } }
      { const Q=fuelShotSeg(_lgB,R.pos); if(Q && Q.t<bt){ bt=Q.t; bh={ kind:'pump' }; fuelIgnite(Q.P); } }   // tankovací stojan (fuel.js)
      if(bh){ hit=bh; R.pos.lerpVectors(_lgB,R.pos,bt); } }
    if(R.tracer) slvFly(R,R.pos,R.vel,R.t,false,dt);
    if(hit){ R.on=false; slvHit(R.pos,1.4); _lgF.copy(R.vel).normalize(); if(hit.kind==='ground') R.pos.y=groundH(R.pos.x,R.pos.z)+.3; l39GunImpact(R.pos,hit,_lgF,R.S); continue; }
    if(R.t>R.S.life){ R.on=false; continue; }
    if(R.tracer && R.t>.01){ const k=Math.min(.02,R.t*.5), o=nTr*6;      // pri ústí kratšia, aby nevychádzala spred hlavne
      P[o]=R.pos.x; P[o+1]=R.pos.y; P[o+2]=R.pos.z; P[o+3]=R.pos.x-R.vel.x*k; P[o+4]=R.pos.y-R.vel.y*k; P[o+5]=R.pos.z-R.vel.z*k; nTr++; } }
  G.tr.visible=nTr>0; G.tr.geometry.setDrawRange(0,nTr*2); if(nTr) G.tr.geometry.attributes.position.needsUpdate=true;
  for(const E of G.fx){ if(E.t>=2) continue; E.t+=dt; const t=E.t;
    E.F.visible=t<.14; if(E.F.visible){ const s=3.5+t*30; E.F.scale.set(s,s,1); E.F.material.opacity=1-t/.14; }
    if(t>=2){ E.D.visible=false; continue; } const s=2.5+t*4; E.D.scale.set(s,s,1); E.D.material.opacity=.8*(1-t/2); E.D.position.y+=dt*1.2; }
  for(const B of G.booms) jetBoomStep(B,dt);
}
// gyroskopický zameriavač (L-39 v štýle ASP-3NMU, kresba je odhad): pevný krížik = os kanóna, pohyblivý krúžok
// zo šiestich kosoštvorcov = kam strela dopadne na 600 m vrátane poklesu a predsunu pri otáčaní stroja
// (gyroskop odkláňa značku proti smeru otáčania o ω·t letu). Veľkosť krúžku = 15 m rozpätie cieľa na 600 m.
// MiG-29 kreslí tú istú značku do svojho HUD ako krúžok s bodom (mig = true) a počet nábojov dole.
// P(x,y,z) = priemet na obrazovku; col = farba
function l39GunSight(g,P,col,mig){
  const G=L39_GUN, S=l39GunSpec(), H=L39HUD, D=600, t=D/(S.v0+Math.max(0,JET.V)), now=performance.now()/1000, n=G[S.k];
  _lgF.set(0,0,1).applyQuaternion(JET.q);
  if(!H.fPrev){ H.fPrev=new THREE.Vector3().copy(_lgF); H.fDot=new THREE.Vector3(); H.fT=now; }
  const dt=Math.min(.1,now-H.fT); H.fT=now;
  if(dt>1e-3){ _lgB.copy(_lgF).sub(H.fPrev).divideScalar(dt); H.fDot.lerp(_lgB,Math.min(1,dt*6)); }   // tlmenie ako gyroskop
  H.fPrev.copy(_lgF);
  // pevný krížik v osi (MiG má v HUD vlastný symbol)
  const b=mig? null : P(JET.pos.x+_lgF.x*2000,JET.pos.y+_lgF.y*2000,JET.pos.z+_lgF.z*2000);
  if(b){ g.strokeStyle=col; g.lineWidth=1.6; g.beginPath();
    g.moveTo(b.x-14,b.y); g.lineTo(b.x-5,b.y); g.moveTo(b.x+5,b.y); g.lineTo(b.x+14,b.y);
    g.moveTo(b.x,b.y-14); g.lineTo(b.x,b.y-5); g.moveTo(b.x,b.y+5); g.lineTo(b.x,b.y+14); g.stroke(); }
  // pohyblivá značka: smer hlavne posunutý proti otáčaniu (obmedzené na ~8°, ako dorazy gyroskopu)
  _lgB.copy(H.fDot).multiplyScalar(-t); if(_lgB.length()>.14) _lgB.setLength(.14);
  _lgB.add(_lgF).normalize();
  const V=l39GunVel(new THREE.Vector3());
  l39GunMuzzle(_lgA,0).addScaledVector(V,t).addScaledVector(_lgB,S.v0*t); _lgA.y-=4.905*t*t;
  const p=P(_lgA.x,_lgA.y,_lgA.z);
  _l39R.set(-1,0,0).applyQuaternion(JET.q);
  const e=p && P(_lgA.x+_l39R.x*7.5,_lgA.y+_l39R.y*7.5,_lgA.z+_l39R.z*7.5), R=e? Math.max(12,Math.min(90,Math.hypot(e.x-p.x,e.y-p.y))) : 24;
  g.globalAlpha=n>0? 1 : .45; g.fillStyle=col; g.strokeStyle=col;
  if(p && mig){ g.lineWidth=1.6; g.beginPath(); g.arc(p.x,p.y,R,0,Math.PI*2); g.stroke(); g.beginPath(); g.arc(p.x,p.y,2.2,0,Math.PI*2); g.fill(); }
  else if(p){ for(let i=0;i<6;i++){ const a=i*Math.PI/3, dx=Math.sin(a)*R, dy=-Math.cos(a)*R;
      g.beginPath(); g.moveTo(p.x+dx,p.y+dy-4); g.lineTo(p.x+dx+3,p.y+dy); g.lineTo(p.x+dx,p.y+dy+4); g.lineTo(p.x+dx-3,p.y+dy); g.closePath(); g.fill(); }
    g.beginPath(); g.arc(p.x,p.y,2.2,0,Math.PI*2); g.fill(); }
  g.globalAlpha=1;
}
