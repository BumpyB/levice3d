'use strict';
// Levice 3D – príbeh „Nitky v Leviciach“: obsadenie, kapitoly a misie (jadro je v story.js, hlasy v data/vox.js)
/* Beťár sa po rokoch vrátil z Anglicka a chce späť otcovu dielňu – autoservis na Kasárenskej, kde je teraz v nájme Joško s Kikou. Od autičkárov sa dostane medzi dve strany – Riťúliu (to isté, čo nákupné centrum na námestí)
   Ďusa Husorýža a Dostavbu inžiniera Odklada – a po nitkách „A. D.“ zistí, kto drží obe. Všetky postavy, firmy, noviny aj strana sú
   vymyslené; skutočné miesta slúžia len ako kulisa. Úvodná scéna a misia s garážou sú v story-intro.js.
   Misia: spot = kde čaká zadávateľ (who) a kde sa začína, pl = to isté slovami, need = predchádzajúce misie, gain = odmena: eur, car (vlastné
   vozidlo), arm (zbraň natrvalo), c / d (body strany); back = kam hráča po misii vrátiť. Text za C.say / S.call / S.talk je zároveň text nahrávky (tools/vox_espeak.py ho odtiaľto číta),
   preto musí byť celý v jednom reťazci v jednoduchých úvodzovkách. */
const STO_CAST={
  hero:{ n:'Beťár', v:'hero', look:ACT_HERO },
  dodo:{ n:'Joško', v:'dodo', look:{ shirt:0x1b1e2a, pants:0x35486c, skin:0xe6bd9c, hair:0x73502f, hs:'hairS', shoe:0xf2f2f2, torso:'torsoJ', varsity:true, fcap:0x1d4cc0, sc:.97 } },
  kika:{ n:'Kika', v:'kika', look:{ fem:true, shirt:0x41566e, pants:0x41566e, skin:0xe6b994, hair:0x8a2f1c, hs:'hairB', shoe:0x2a2a2a, torso:'torsoF' } },
  kauco:{ n:'Kaučo', v:'kauco', look:{ shirt:0x2f8a78, pants:0x6b5f4a, short:true, skin:0xe2b08a, hair:0x6a4526, hs:'hairS', dreads:true, sleepy:true, shoe:0xf0f0f0, torso:'torsoM', wd:.94 } },
  franto:{ n:'Franto', v:'franto', look:{ shirt:0x8c1c2c, pants:0x20232b, short:true, skin:0xdba680, hair:0x8a6236, hs:'hairS', mane:true, band:0x15161a, stub:true, eyes:0x3f7fb8, trim:0xf0b21a, num:'10', shoe:0xf4f4f0, torso:'torsoM' } },
  irma:{ n:'Pani Irma', v:'irma', look:{ fem:true, shirt:0x8a5a7a, pants:0x4a3a4a, skirt:true, skin:0xe8c0a0, hair:0xcfcfcf, hs:'hairB', glasses:true, shoe:0x3a2a2a, torso:'torsoF', sc:.93 } },
  student:{ n:'Študent', v:'student', look:{ shirt:0xe0a030, pants:0x2f4f7a, skin:0xe6b994, hair:0x5a3a20, hs:'hairS', glasses:true, shoe:0xffffff, torso:'torsoM', wd:.94 } },
  blaze:{ n:'Ďuso Husorýž', v:'blaze', look:{ shirt:0xe6e0d2, pants:0xe6e0d2, skin:0xc88d64, hair:0x6a6a6a, hs:'hairS', shades:true, chain:true, belly:1, wd:1.1, shoe:0x5a3a20, torso:'torsoJ' } },      // kľúč blaze ostal z prvého návrhu mena, sú od neho odvodené kľúče nahrávok
  elena:{ n:'Elena', v:'elena', look:{ fem:true, shirt:0x8a1f2d, pants:0x1b1c20, skin:0xd09a70, hair:0x1a120d, hs:'hairL', shoe:0x111111, torso:'torsoF' } },
  valibuk:{ n:'Valibuk', v:'valibuk', look:{ shirt:0x2f3b24, pants:0x2b2f22, skin:0xe6b08c, hair:0x4a3a2a, hs:null, bald:true, stache:true, belly:.8, wd:1.1, shoe:0x111111, torso:'torsoJ' } },
  maciak:{ n:'Primátor Mačiak', v:'maciak', look:{ shirt:0x25304a, pants:0x25304a, skin:0xe8b898, hair:0x7a6a58, hs:'hairS', white:true, tie:0xb0202a, glasses:true, belly:.5, shoe:0x111111, torso:'torsoJ' } },
  nevolnik:{ n:'Náčelník Nevoľník', v:'nevolnik', fx:'vys', look:{ shirt:0x1c2b45, pants:0x17202f, skin:0xe0a888, hair:0x55504a, hs:'hairS', stache:true, pcap:0x1b2740, epaul:0xd9c06a, belly:.9, wd:1.06, shoe:0x101114, torso:'torsoJ' } },
  odklad:{ n:'Ing. Odklad', v:'odklad', look:{ shirt:0x4a4f57, pants:0x4a4f57, skin:0xe6b994, hair:0x9a9a9a, hs:'hairS', white:true, tie:0x2f6fb0, glasses:true, shoe:0x15161a, torso:'torsoJ' } },
  magda:{ n:'Magda Naviacová', v:'magda', look:{ fem:true, shirt:0x2d3038, pants:0x2d3038, skin:0xe8c0a0, hair:0xd8b878, hs:'hairB', white:true, glasses:true, shoe:0x15161a, torso:'torsoJ' } },
  vlado:{ n:'Vlado', v:'vlado', fx:'vys', look:{ shirt:0x2a3a5a, pants:0x232c40, skin:0xd9a27c, hair:0x8a8a8a, hs:'hairS', stache:true, vest:0xe86a10, cap:0x2a3a5a, belly:.4, shoe:0x1a1a1a, torso:'torsoJ' } },
  diler:{ n:'Díler', v:'goonA', get look(){ return PRV_LOOK; } },      // ten istý, čo stojí v altánku vo voľnej jazde (pervitin.js)
  gejza:{ n:'Gejza', v:'gejza', look:{ shirt:0x2d7a46, pants:0x22262e, skin:0xa8744c, hair:0x2a221c, hs:'hairS', stache:true, belly:.4, shoe:0x2a2a2a, torso:'torsoM' } },
  zuza:{ n:'Zuza Tlačová', v:'zuza', look:{ fem:true, shirt:0xd98f2b, pants:0x2f4f7a, skin:0xe6b994, hair:0x4a2a1a, hs:'hairL', glasses:true, shoe:0xf0f0f0, torso:'torsoF' } },
  prebendar:{ n:'Cico', v:'prebendar', look:{ shirt:0x17181c, pants:0x17181c, skin:0xe6b08c, hair:0xb8b8b8, hs:null, bald:true, white:true, tie:0x7a1f8a, belly:.7, wd:1.04, shoe:0x0c0c0e, torso:'torsoJ' } },      // aj tu ostal kľúč prvého mena kvôli nahrávkam
  kuchar:{ n:'Chemik', v:'kuchar', look:{ shirt:0xdadad2, pants:0x4a4a42, skin:0xe0c8b0, hair:0x6a5a34, hs:'hairS', glasses:true, beard:true, wd:.92, shoe:0x3a3a3a, torso:'torsoJ' } },
  fero:{ n:'Fero Poctivý', v:'fero', look:{ shirt:0x3a6ea5, pants:0x35507a, skin:0xd9a27c, hair:0x6a5040, hs:'hairS', stache:true, shoe:0x2a2018, torso:'torsoM' } },
  presny:{ n:'Inšpektor Presný', v:'presny', look:{ shirt:0x6a6052, pants:0x3f3a34, skin:0xe6b994, hair:0x3a3a3a, hs:'hairS', white:true, tie:0x2a4a3a, glasses:true, wd:.92, shoe:0x1a1a1a, torso:'torsoJ' } },
  straz:{ n:'Strážnik Milan', v:'goonA', look:STO_LOOKS.sec(0) },
  sichta:{ n:'Majster Šichta', v:'sichta', look:{ shirt:0x2f5a8a, pants:0x2b3f5c, skin:0xe0a888, hair:0x8a8a86, hs:'hairS', stache:true, glasses:true, vest:0xe8d020, cap:0xf4f4f0, belly:.8, wd:1.05, shoe:0x2a2018, torso:'torsoJ' } },
  majo:{ n:'Strýko Majo', v:'majo', look:{ shirt:0x6a7a3a, pants:0x4a4032, skin:0xd9a27c, hair:0x4a3a28, hs:'hairL', beard:true, shades:true, shoe:0x3a2a1a, torso:'torsoJ', wd:.95 } },
  slecna:{ n:'Slečna', v:'slecna', look:{ fem:true, shirt:0xc74b8a, pants:0x2a2f3a, skin:0xe6b994, hair:0xc8a050, hs:'hairL', shoe:0xf0f0f0, torso:'torsoF' } },
  gurman:{ n:'Znalec', v:'gurman', look:{ shirt:0x3a3f45, pants:0x5a4a3a, skin:0xd9a27c, hair:0x2a2018, hs:'hairS', beard:true, belly:.9, shoe:0x2a2a2a, torso:'torsoM', wd:1.05 } },
  jozo:{ n:'Jožo Dlžoba', v:'jozo', look:{ shirt:0x7a1f1f, pants:0x1d1f26, skin:0xd89a78, hair:0x2a2018, hs:null, bald:true, belly:.6, shoe:0xf0f0f0, torso:'torsoJ', sc:1.07, wd:1.2 } },
  sbskar:{ n:'Strážnik', v:'goonB', look:STO_LOOKS.sec(1) },
  babka:{ n:'Babka Marienka', v:'babka', look:{ fem:true, shirt:0x4a5a7a, pants:0x2f2f3a, skirt:true, tights:0x5a4a42, skin:0xe0b8a0, hair:0xe0e0e0, hs:'hairB', glasses:true, shoe:0x2a2018, torso:'torsoF', sc:.9 } },
  pyzamo:{ n:'Sused v pyžame', v:'pyzamo', look:{ shirt:0x9ac0d8, pants:0x9ac0d8, skin:0xe8c0a0, hair:0x9a9a9a, hs:'hairS', stache:true, shoe:0xc04a3a, torso:'torsoM' } },
  hliadka:{ n:'Hliadka', v:'pol0', fx:'vys', look:{ shirt:0x1d2742, pants:0x161c2e, skin:0xe0b08c, hair:0x2a2018, hs:'hairS', stache:true, cap:0x161d33, vest:0xc9d820, belly:.5, wd:1.04, shoe:0x15161a, torso:'torsoJ' } },
  podpor:{ n:'Podporučíčka', v:'podpor', look:{ fem:true, shirt:0x1d2742, pants:0x161c2e, skin:0xe6b994, hair:0x7a4a26, hs:'hairB', pcap:0x1b2740, epaul:0xd9c06a, shoe:0x15161a, torso:'torsoF' } },
  pokladna:{ n:'Pokladníčka', v:'uradnicka', look:STP_CASH },
  zakaznik:{ n:'Zákazník', v:'gurman', look:{ shirt:0x3b4a2c, pants:0x3a3f4a, skin:0xd9a27c, hair:0x4a3a28, hs:'hairS', beard:true, cap:0x2a2d34, belly:.5, shoe:0x3a2a1a, torso:'torsoJ', wd:1.05 } },
  zlodej:{ n:'Rýchly Lojzo', v:'goonA', look:{ shirt:0x4a4f3a, pants:0x2a2d34, skin:0xd9a27c, hair:0x2a2018, hs:'hairS', cap:0x2a2d34, shoe:0xf0f0f0, torso:'torsoJ', wd:.94 } },
  uradnicka:{ n:'Úradníčka', v:'uradnicka', look:{ fem:true, shirt:0xe9e2d2, pants:0x4a4f66, skirt:true, tights:0x3a3a44, skin:0xe6b994, hair:0x6a3a22, hs:'hairB', glasses:true, shoe:0x15161a, torso:'torsoF' } },
  hranolek:{ n:'Roman Hranolek', v:'hranolek', look:{ shirt:0xb8302a, pants:0xd8b440, skin:0xe8b898, hair:0xc08a3a, hs:'hairS', white:true, tie:0xf0c020, belly:.6, shoe:0x3a2418, torso:'torsoJ' } },
  dedo:{ n:'Dedo', v:'dedo', look:{ shirt:0x5a5a4a, pants:0x3a3a34, skin:0xe0b8a0, hair:0xe4e2dc, hs:'hairS', stache:true, glasses:true, cap:0x4a4a3e, belly:.3, shoe:0x2a2018, torso:'torsoJ', sc:.96 } },
  vodic:{ n:'Vodič', v:'vodic', look:{ shirt:0xef7417, pants:0x23262c, skin:0xe0b189, hair:0x2a2018, hs:'hairS', shades:true, stache:true, belly:1, wd:1.12, shoe:0x1a1a1a, torso:'torsoM' } },
  rozhlas:{ n:'Staničný rozhlas', v:'rozhlas' },
  zavod:{ n:'Závodný rozhlas', v:'rozhlas' },
  geodet:{ n:'Geodet', v:'goonB', look:{ shirt:0x5a6068, pants:0x4a4436, skin:0xd9a27c, hair:0x3a2a1c, hs:'hairS', vest:0xf08a1a, cap:0xf0f0e8, glasses:true, shoe:0x4a3a2a, torso:'torsoM' } }
};
const STO_MIS=[];
// začiatok Joškovej misie: hrdina stojí pred ním vo dvore autoservisu (miesta sú v story-places.js)
function stmYard(S, t){ const p=stpYard(18.3,-.1); S.time(t); S.foot(p.x,p.z,STP_YARD_H+Math.PI+.5,false); }
// kým sa hráč vracia s úlohou, partia ho už čaká vo dvore
function stmCrew(S, L){ for(const [id,f,s,mode] of L){ const O=stpYard(16.2,.3), p=stiAt({ x:O.x, z:O.z, h:STP_YARD_H },f,s), A=S.act(id); actPut(A,p.x,p.z,STP_YARD_H-.4); A.mode=mode; } }
// bod trasy a v danej vzdialenosti od začiatku (záporné = od konca) aj so smerom jazdy
function stmAlong(L, m){
  let tot=0; for(let i=1;i<L.length;i++) tot+=Math.hypot(L[i].x-L[i-1].x,L[i].z-L[i-1].z); let s=m<0? tot+m : m; for(let i=1;i<L.length;i++){ const dx=L[i].x-L[i-1].x, dz=L[i].z-L[i-1].z, d=Math.hypot(dx,dz); if(s<=d || i===L.length-1){ const u=Math.max(0,Math.min(1,s/(d||1))); return { x:L[i-1].x+dx*u, z:L[i-1].z+dz*u, h:Math.atan2(dz,dx), i }; } s-=d; }
}

// zvyšok trasy od m metrov (záporné = posledných m metrov)
function stmRest(L, m){ const B=stmAlong(L,m); return [{ x:B.x, z:B.z },...L.slice(B.i)]; }

/* ================= 1. KAPITOLA – AUTIČKÁRI ================= */
function footStepSnd(v){ if(typeof bmxNoise==='function') bmxNoise('land',v); }
// zastávka na Vinohradoch, kde majster naberá ľudí
const STM_STOP={ x:1440.6, z:60.4, h:-2.2 };
STO_MIS.push({
  id:'zf', a:1, act:'1. kapitola · Autičkári', name:'Zmena za dve eurá', ic:'📦', mk:'Z', who:'sichta', pose:'hips', pl:'zastávka Stredná škola', spot:STM_STOP, need:['garaz'], gain:{ eur:0 }, tip:'🛒 Vyhladol si. Lidl je na mape',
  info:'Majster Šichta zbiera na zastávke ľudí do Závodu Fušer. Berú každého a platia dve eurá.',
  ph:[
    { trip:{ x:STF_DOOR.x, z:STF_DOOR.z, txt:'Choď do Závodu Fušer', sub:'dvere so schodíkmi pri ceste, dnu vojdi pešo', foot:true, r:1.4 }, at:async S=>{ S.time('day'); const p=STF_DOOR; S.foot(p.x,p.z,p.h,false); stfOn(); stfStand(9,-1.2,Math.PI); },
      run:async S=>{
        const Y=stfJob(S), off=S.tick(Y.step), O=STF;
        await S.scene(async C=>{
          C.at(O.x,O.z,O.h); const M=C.put('sichta',1.8,-5.4,[4,-4.4],'hips'), H=C.put('hero',18.5,-1.4,180); C.go('hero',[[4.1,-4.2]],1.75);
          C.shot([-21,.4,5.7],[8,-2.4,.4],{ p2:[-13.5,.7,4.4], t:9, fov:56 }); await C.say('zavod','Dní bez úrazu: nula. Česť práci.',{ off:true, fx:'amp' });
          C.shot([8.6,-2.6,1.9],[1.6,-5.2,1.2],{ p2:[7.2,-2.7,1.75], t:6, fov:46 }); await C.say('hero','Joško vravel, že v ZF berú každého. Mal pravdu.',{ vo:true });
          await Y.crash(C);
          await C.until(()=>!H.path); H.h=Math.atan2(M.z-H.z,M.x-H.x); C.auto(); await C.say('sichta','Vitaj v ZF! Závod Fušer, spoločnosť nielen s ručením obmedzeným.',{ to:'hero' });
          await C.say('hero','Hľadám robotu. Máte niečo?');
          await C.say('sichta','Tam máš škatule. Z pásu na paletu. Norma je šesť.',{ to:'hero' });
          await C.say('hero','A čo je v tých škatuliach?');
          await C.say('sichta','Riť Paľova. Čo asi.',{ to:'hero', cam:'near' });
          await C.say('hero','A koľko sa platí?');
          await C.say('sichta','Dve eurá.',{ to:'hero', cam:'near' });
          await C.say('hero','Na hodinu?',{ cam:'near' });
          await C.say('sichta','Nepreháňaj.',{ to:'hero', cam:'near' });
        });
        let norm=6, k=0; const M=S.act('sichta'); M.look=car; Y.onHorn=D=>{ if(!Y.hn){ Y.hn=1; S.talk('jozo','More, nezavadzaj, ešte mám podmienku!',D); } };
        S.timer(120,'Koniec zmeny, norma nesplnená. Majster ťa poslal domov'); S.mark(()=>Y.carry()? Y.pal : Y.end,{ arrow:true, top:2.4 });
        await S.until(()=>{ STO.obj='Prelož škatule z pásu na paletu: '+Y.n+'/'+norm; STO.sub=Y.carry()? 'odnes škatuľu na paletu · Shift beh · pozor na vozík' : 'choď na koniec pásu, škatuľu zoberieš sám';
          if(k===0 && Y.n>=3){ k=1; norm=8; Y.v=1.4; S.talk('sichta','Norma sa práve zmenila. Osem!',M); } else if(k===1 && Y.n>=5){ k=2; S.talk('sichta','A úsmev! Úsmev je v popise práce.',M); } else if(k===2 && Y.n>=7){ k=3; norm=10; Y.v=1.8; S.talk('sichta','Šikovným patrí svet. Desať!',M); } return Y.n>=norm; });
        S.timer(0); S.mark(null); await S.wait(.8);
        await S.scene(async C=>{
          C.at(O.x,O.z,O.h); C.put('sichta',2.2,.2,[4.3,.5],'idle'); C.put('hero',4.3,.5,[2.2,.2]); C.auto();
          await C.say('sichta','Výborne. Tu máš dve eurá.');
          await C.say('sichta','Euro ide na cigáňov, a na dôchodcov, a päťdesiat centov je za autobus do fabriky.',{ cam:'near' });
          await C.say('hero','Tak to je pekná sračka.');
          await C.say('sichta','Ty si tu nový alebo čo?',{ cam:'near' });
          await C.say('hero','Koľko mi zostalo?');
          await C.say('sichta','Nula. Za rukavice nám ešte dlhuješ.',{ cam:'near' });
          C.go('hero',[[7,.4],[17,.8]],1.35); C.shot([9.6,-1.5,1.75],[5.4,.4,1.4],{ p2:[12.4,-1.7,1.7], q2:[8.6,.5,1.35], t:7, fov:42 }); await C.wait(.5); await C.say('hero','Osem hodín práce, nula eur a hlad za troch. Idem do Lidla.',{ vo:true });
        });
        await stfExit(S); off();
      } }
  ] });
/* Predajňa v misii: pokladníčka, strážnik pri východe a rad; k = otvorená pokladňa, n = koľko ľudí stojí pred hráčom */
function stmShop(S, k, n, first){
  stpCrowdClear(); stpLidOpen(k); const P=stpCashier(S.act('pokladna')), G=S.act('sbskar'), g=stpLid(2.5,6.7); actPut(G,g.x,g.z,STP_LID.h-Math.PI/2); G.mode='cross'; stpQueue(n,first); return { P, G, X:stpShoppers() };
}
// paštéta do ruky
function stmCan(){ const g=new THREE.Group(), c=(r,h,y,col)=>{ const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,16),new THREE.MeshLambertMaterial({ color:col })); m.position.y=y; g.add(m); }; c(.05,.05,0,0xc83a2a); c(.051,.008,.026,0xe8c860); g.rotation.x=Math.PI/2; g.position.set(0,-.05,.05); return g; }
// miesto pri ceste na krátku scénu, čo najbližšie k bodu: pri pravom okraji v smere jazdy; pre auto vzadu, ľudí aj kameru je okolo voľno
function stmRoadside(x, z){
  let b=null; const T=[], scan=(X,Z)=>{ const L=WORLD.roadGrid.query(X,Z,[]); for(const s of L){ const r=s.road; if(!r || r.bridge || (RANK[r.hw]??9)>8) continue; const dx=s.bx-s.ax, dz=s.bz-s.az, l=Math.hypot(dx,dz), w=(roadHW(r)||3)-1.1; if(l<1) continue;
    for(let u=Math.min(2,l/2);u<l;u+=5) for(const k of [1,-1]){ const c=dx/l*k, n=dz/l*k, ox=s.ax+dx/l*u-n*w, oz=s.az+dz/l*u+c*w; let q=Math.hypot(ox-x,oz-z); if(b && q>=b.q) continue; const y=groundH(ox,oz), at=(f,a)=>({ x:ox+c*f-n*a, z:oz+n*f+c*a }); let ok=true;
      for(let f=-7;f<=6 && ok;f+=2.6) for(const a of [-3.2,-1.2,.9,2.4]){ const p=at(f,a); if(inBuilding(p.x,p.z) || waterPedBlocked(p.x,p.z) || Math.abs(groundH(p.x,p.z)-y)>1){ ok=false; break; } } if(!ok) continue;
      if(L.some(o=>o.road && o.road!==r && Math.abs((o.bx-o.ax)*n-(o.bz-o.az)*c)>.5*Math.hypot(o.bx-o.ax,o.bz-o.az) && segClosest(ox,oz,o.ax,o.az,o.bx,o.bz).d<8)) q+=20;      // križovatka
      if(WORLD.treeGrid.query(ox,oz,T).some(t=>{ const f=(t.x-ox)*c+(t.z-oz)*n, a=(t.z-oz)*c-(t.x-ox)*n; return f>-8 && f<6 && a>-4 && a<2.6; })) q+=25;                      // strom v zábere
      if(!b || q<b.q) b={ x:ox, z:oz, h:Math.atan2(n,c), q }; } } };
  for(let r=0;r<600 && !b;r+=80) for(let i=0;i<(r? 8 : 1);i++) scan(x+Math.cos(i*.785)*r,z+Math.sin(i*.785)*r); return b||{ x, z, h:car.h };
}
/* Policajti Beťára chytili s paštétou: misia sa nekončí, dostane tri facky a pustia ho. Hrá sa pri ceste čo najbližšie k miestu, kde ho chytili;
   hliadka, ktorá ho naháňala, stojí za policajtmi (vo filmovej scéne sa nehýbe, len bliká). */
async function stmSlaps(S){
  const P=POLICE, O=stmRoadside(car.x,car.z); S.mark(null); arrestMusicStart();
  try{ await S.scene(async C=>{
    await C.fade(true); C.at(O.x,O.z,O.h); const K=C.K, c=C.P(-4.5,0), b=C.P(1.7,1.3), w=C.P(-72,8); copsClear();
    for(const T of TRAFFIC.cars) if(T.active && !T.sto && !T.park && Math.hypot(T.x-O.x,T.z-O.z)<16) trafficDespawn(T); for(const B of BUSES) if(B.active && Math.hypot(B.x-O.x,B.z-O.z)<20){ B.active=false; B.mesh.visible=false; }
    if(!P.units.length) spawnPoliceUnit(); P.units.forEach((U,i)=>{ U.cops=null; U.v=0; U.path=null; U.K.group.visible=!i; if(!i) Object.assign(U,{ x:c.x, z:c.z, h:O.h, y:stoSpotY(c.x,c.z) }); });
    if(HELI.on) Object.assign(HELI,{ x:w.x, z:w.z, y:groundH(w.x,w.z)+28, h:O.h, phase:'chase', rotW:30 });
    S.foot(O.x,O.z,O.h,{ x:b.x, z:b.z, h:O.h+2.5 }); const H=C.put('hero',0,0,180), A=C.put('hliadka',-.72,-.06,[0,0]), B=C.put('podpor',-1.75,-.8,[0,0],'cross');
    const arm=(q,sd,x,y,z)=>{ const r=actReach(q,sd,x,y,z); return sd>0? { aL:r.a, sL:r.s, eL:r.e } : { aR:r.a, sR:r.s, eR:r.e }; }, up=Object.assign(arm(H,1,.55,1.6,.1),arm(H,-1,-.55,1.6,.1)), ouch={ aL:-1.464, sL:-1.098, eL:-2.351, oL:1.288, hx:.1 };      // ruky hore; ľavá dlaň na líci (zrkadlená póza phone)
    // facka: rozmach, zásah líca (dlaňou k = 1, chrbtom ruky späť k = −1), hlava odletí nabok
    const slap=async (q,k)=>{ const D=Math.hypot(H.x-q.x,H.z-q.z)/q.sc; q.rate=k>0? 13 : 18; q.over={ aR:-1.7, sR:k>0? -1.35 : .85, eR:-.55, hy:.15*k, lean:-.03 }; await C.wait(k>0? .36 : .2);
      q.rate=36; q.over=Object.assign(arm(q,-1,-.075*k,1.56*H.sc/q.sc,D-.03),{ lean:.1 }); await C.wait(.07); if(!K.skip){ slapSound(); look.shake=.45; voxSub('','👋 PLESK!',.9); actSlapMark(H); }
      H.rate=30; H.over={ hy:-1.05*k, hx:.14, lean:-.07, aL:-.35, aR:-.3, eL:-.7, eR:-.7 }; q.over={ aR:-1.45, sR:.8*k, eR:-.35, lean:.1 }; await C.wait(.22);
      H.rate=5; H.over=k>0? ouch : null; q.rate=7; q.over=null; await C.wait(.5); H.rate=q.rate=0; }, side=()=>C.shot([-.3,-2.7,1.6],[-.38,0,1.38],{ p2:[-.3,-2.5,1.58], t:6, fov:38 });
    actHold(H,stmCan(),-1); H.over=up; C.shot([3.7,-3,1.6],[-2,.1,1.95],{ p2:[3,-2.7,1.58], t:5, fov:48 }); await C.wait(.15); await C.fade(false); await C.wait(.6);
    await C.say('hliadka','Kde to máš? Naval!'); await C.say('hero','Nemám pri sebe nič, už som to sfajčil!',{ cam:'near' });
    C.put('podpor',-1.25,.95,[0,0],'cross'); side(); await C.wait(.35); await slap(A,1); await C.say('hliadka','Sa uvedom, zlatý mój.');
    C.put('hliadka',-1.35,-1.05,[0,0],'hips'); C.put('podpor',-.72,.06,[0,0]); H.over=null; await C.say('podpor','Vieš, koľko zožerie taký vrtuľník?',{ cam:'near' }); await C.say('hero','Viac ako ja.',{ cam:'near' });
    side(); await C.wait(.25); await slap(B,1); await C.say('podpor','Táto bola za vrtuľník.'); await slap(B,-1);
    await C.say('hero','A táto?',{ cam:'near' }); await C.say('podpor','Akcia. Dve plus jedna zadarmo.',{ cam:'near' });
    A.mode='phone'; actHold(A,actProp('radio'),-1); C.shot([1.9,-2.1,1.7],[-1.1,-.5,1.4],{ p2:[1.6,-1.8,1.65], t:7, fov:42 }); await C.say('nevolnik','Čo vám kúruje? Jedného lúpežkára neviete chytiť? Všetci späť!',{ off:true });
    actDrop(A); A.mode='hips'; await C.say('hero','A čo tie facky?',{ cam:'near' }); await C.say('hliadka','Migaj!',{ cam:'near', to:'hero' }); await C.wait(.5); await C.fade(true); S.noPolice();
  }); }finally{ arrestMusicStop(); }
}
STO_MIS.push({
  id:'pasteta', a:1, act:'1. kapitola · Autičkári', name:'Niečo pod zub', ic:'🛒', mk:'L', who:null, auto:true, pl:'Lidl', spot:Object.assign(stpLid(-17,1),{ h:0 }), need:['zf'], gain:{},
  info:'Celá zmena a ani rožok. V Lidli sa určite nájde niečo pod zub. Na tom sa nedá nič pokaziť.',
  ph:[
    { at:async S=>{ S.time('dusk'); S.foot(-131,248,-.7,false); S.park('bmx',-127.5,251,1.0); },
      run:async S=>{
        await S.scene(async C=>{
          C.at(-131,248,STP_LID.h); C.put('hero',0,.6,0); C.go('hero',[[10.5,1]],1.25); C.shot([-4.6,-2.4,2.1],[14,2.4,2.5],{ p2:[2.6,-2.2,1.8], q2:[19,2,2.1], t:6.5, fov:46 });
          await C.say('hero','Hlad jak keby som celý deň gágal. Zjedol by som aj tú škatuľu z pásu.',{ vo:true }); C.shot([10.6,-.9,1.62],[7.4,.9,1.5],{ p2:[12.4,-.6,1.6], q2:[9.6,1,1.5], t:5, fov:40 });
          await C.say('hero','Mám štyri eurá. Do má vác?',{ vo:true });
        });
        const d=STO.d, L=STP_LID; STP.allow=true; d.out=d.can=false; S.obj('Vojdi do Lidla','kúp si niečo pod zub'); S.mark(stpLid(-.6,-L.door),{ r:1.8 }); await S.until(()=>STP.in); S.mark(null);
        const I=S.act('irma'), { P, X }=stmShop(S,0,8,I); actHold(I,actProp('bag'),-1); STP.scan=false; STP.lock='S prázdnym žalúdkom odtiaľto neodídeš';
        const at=(f,s)=>{ const p=stpLid(f,s); p.y=STP.y; return p; }, dist=p=>Math.hypot(car.x-p.x,car.z-p.z), quiet=()=>!STO.call && !STO.cq.length;
        // tri zastávky v ľubovoľnom poradí: nič z toho sa nedá zjesť ani zaplatiť
        const Z=[[at(8.7,-19),()=>S.call('hero','Rožky vypredané. Ostala po nich len cenovka.',{ fx:null })],[at(17,2.6),()=>S.call('hero','Zváračka, neoprén, nafukovací čln. Dá sa s tým prežiť povodeň, ale nie obed.',{ fx:null })],[at(27.6,-3.1),()=>S.call('hero','Sto gramov šunky za osem eur. To sú štyri zmeny v ZF. V hrubom.',{ fx:null })]];
        S.obj('Nájdi si niečo pod zub','poobzeraj sa: pekáreň, akcia, mäso'); S.mark(()=>Z.reduce((a,q)=>!a || dist(q[0])<dist(a)? q[0] : a,null)||at(18.95,-1.1),{ arrow:true, top:2.1 });
        const o1=S.step(()=>{ const k=quiet()? Z.findIndex(q=>dist(q[0])<2.4) : -1; if(k>=0) Z.splice(k,1)[0][1](); }); await S.until(()=>!Z.length && quiet()); o1();
        S.obj('Vezmi poslednú paštétu','je v uličke s konzervami'); const C=at(18.95,-1.1); S.mark(C,{ arrow:true, top:1.7 }); await S.until(()=>dist(C)<5.5); S.call('hero','Paštéta za päťdesiatdeväť centov. Posledný kus.',{ fx:null }); await S.until(()=>dist(C)<1.3);
        STP.can.visible=false; footStepSnd(.6); showMsg('🥫 Posledná paštéta!',1500); d.can=true; STP.lock='';
        // rad: každý krok príde, až keď hráč stojí na svojom mieste a nikto nehovorí
        const Q=STP.q, near=()=>dist(stpQSpot(Q.L.length))<1.9; S.obj('Postav sa do radu a zaplať','máš na to'); S.mark(()=>stpQSpot(Q.L.length),{ arrow:true, top:2.1 });
        const T=[
          [near,()=>{ S.talk('irma','Moment. Mám to presne. V korunách.',I); S.talk('pokladna','Pani, koruny neberieme od roku dvetisícdeväť.',P); S.talk('irma','Nevadí. Ja počkám, kým ich zase začnete brať.',I); },.6],
          [()=>true,()=>{ const A=S.act('zakaznik'), p=stpLid(13.2,2.9), k=Q.L.length, q=stpQSpot(k); actPut(A,p.x,p.z,L.h-Math.PI/2); actHold(A,stoBoxMesh(.42,.34,.3,0xe07a2a,.12,-.2,0),-1); Q.L.push(A); actGo(A,[q],2.2,B=>{ B.h=q.h; }); S.talk('zakaznik','Pustíte ma? Mám len jednu zváračku.',A); },1.6],
          [near,()=>{ S.talk('pokladna','Otváram pokladňu číslo tri! Jednotku zatváram.',P); const g=STP.reg; actGo(P,[stpLid(4.8,g[0]+.3),stpLid(4.8,g[2]+.3),stpLid(6.4,g[2]+.3)],2.6,B=>{ B.h=L.h-Math.PI/2; B.mode='sit'; }); stpLidOpen(2); for(const A of X) A.sh=null; const o=Q.L.slice(1).reverse(); Q.L=[o[0],o[1],X[1],o[2],X[4],o[3],o[4],X[0],o[5],o[6],X[3],o[7]]; stpQueueMove(true); },2.4],
          [near,()=>S.call('hero','Bol som desiaty. Teraz som trinásty.',{ fx:null }),.5],
          [()=>true,()=>S.talk('pokladna','Minula sa mi páska. Vydržte, prosím.',P),.8],
          [()=>true,()=>S.call('hero','Kým zaplatím, bude tá paštéta po záruke.',{ fx:null }),.4]];
        let n=0, wt=0; const o2=S.step(dt=>{ if(stpLidQ(car.x,car.z).f<3.9) d.out=true; wt-=dt; if(n<T.length && wt<=0 && quiet() && T[n][0]()){ wt=T[n][2]; T[n++][1](); } });
        await S.until(()=>d.out || n>=T.length && wt<=0 && quiet()); o2();
      } },
    { at:async S=>{ S.time('dusk'); stpLidBuild(); S.foot(-131,248,-.7,false); S.park('bmx',-127.5,251,1.0); stpLidOn(); stpStand(11.35,-.3); stmShop(S,2,12); STP.can.visible=false; STP.allow=true; STO.d.can=true; STO.d.out=false; },
      run:async S=>{
        const d=STO.d, G=S.act('sbskar'), p=stpLid(3.7,2.7); p.y=STP.y; if(!d.out){ S.obj('Rad sa nehýbe a ty si hladný','čakaj – alebo jednoducho odíď'); S.mark(p,{ arrow:true, top:2.1 }); await S.until(()=>stpLidQ(car.x,car.z).f<3.9); d.out=true; } S.mark(null); STP.scan=false; STP.mu=1e9;
        stpDing([0,1,2,3,4,5,6,7].map(k=>[k%2? 740 : 988,k*.24,.22,.09])); for(const A of STP.men.concat(STO.men)) if(A.mode!=='sit' && A!==G){ A.path=null; A.look=car; } G.path=null; G.mode='idle'; S.talk('sbskar','Hej zlodej! Zaplať!',G); let t=0, inn=true;
        // strážnik beží za hráčom, dverami prejde o chvíľu po ňom
        const F2=S.step(dt=>{ if(inn && !STP.in){ if(!t) for(const id of ['pokladna','irma','zakaznik']){ const A=STO.acts.get(id); if(A) stoManFree(A); } G.g.visible=false; if((t+=dt)<1.1) return; inn=false; STP.allow=false; const q=stpLid(-1.2,STP_LID.door); actPut(G,q.x,q.z,STP_LID.h+Math.PI); } if(STP.busy) return; const dx=car.x-G.x, dz=car.z-G.z, D=Math.hypot(dx,dz)||1; if(D>70){ G.mode='idle'; G.sp=0; return; } G.h+=angWrap(Math.atan2(dz,dx)-G.h)*Math.min(1,dt*8); const v=3.9; G.mode='walk'; G.sp=v; const nx=G.x+dx/D*v*dt, nz=G.z+dz/D*v*dt; if(!inBuilding(nx,nz)){ G.x=nx; G.z=nz; G.y=actGround(nx,nz,G.y); } if(D<1.3 && FOOT.on) stoFail('Strážnik ťa chytil aj s paštétou'); });
        await S.goto(()=>stoVehWhere('bmx')||{ x:car.x, z:car.z },{ txt:'Utekaj von na bicykel', sub:'E = nasadnúť', veh:'bmx', r:9e3 }); F2();
      } },
    { at:async S=>{ S.time('dusk'); S.drive('bmx',-127.5,251,1.0); },
      run:async S=>{
        const d=STO.d; d.slap=false; S.call('nevolnik','Všetkým hliadkam! Biely čorkár v čapici. Posielam vrtuľník!'); S.obj('Ujdi hliadkam aj s paštétou','nedaj sa chytiť – choď cez dvory a parky'); S.mark(stiHomeSpot(),{ r:6 });
        await S.wait(2.5); S.police(2,'Naháňačka kvôli paštéte!',{ hide:0, noGun:true, caught:()=>{ d.slap=true; } }); spawnHelicopter(); await S.until(()=>d.slap,45);
        if(d.slap){ await stmSlaps(S); return; }      // chytený nie je neúspech: facky a ide sa domov
        S.noPolice(); S.obj('Vezmi paštétu domov','hliadky to vzdali'); await S.call('nevolnik','Čo vám kúruje? Jedného lúpežkára neviete chytiť? Všetci späť!');
      } },
    { trip:()=>Object.assign({},stiHomeSpot(),{ txt:'Vezmi paštétu domov', sub:'dedo čaká pred panelákom', r:9 }), at:async S=>stiHomeSet(S,'dusk'),
      run:async S=>{
        await S.scene(async C=>{
          const O=STI_HOME, D=S.act('dedo'), can=stmCan(); C.at(O.x,O.z,O.h); const H=C.put('hero',9.6,.8,180); if(STO.d.slap) actSlapMark(H); C.go('hero',[[5.3,-2.7]],1.4); stiSit(D); actHold(H,can,-1);
          C.shot([9.4,-6.2,1.9],[3.9,-2.4,1],{ p2:[8.4,-5.4,1.6], t:5, fov:42 }); await C.until(()=>!H.path); H.h=Math.atan2(D.z-H.z,D.x-H.x); await C.say('dedo','Počul si to? Nejaký debil ukradol paštéku!'); C.auto();
          await C.say('hero','Počul? Já som to videl.',{ to:'dedo', cam:'near' });
          await C.say('dedo','To neni normálne, toto čo sa deje v tomto svete!',{ to:'hero' });
          await C.say('dedo','Za komunistou toto nebolo…',{ to:'hero', cam:'near' });
          H.mode='carry'; await C.wait(.7); await C.say('hero','Rybacia. Rybaciu nechcem.',{ cam:'near' });
          H.mode='give'; await C.wait(.5); actDrop(H); actHold(D,stmCan(),-1); D.over={ aR:-.8, eR:-1.5, sR:.12, aL:-.5, eL:-.7 }; H.mode='idle'; await C.say('dedo','Ja si dám. Ďakujem.',{ cam:'near' }); D.over=null;
          stmRing(); await C.wait(1.1); C.put('hero',6.4,-.6,[14,2],'phone'); const dy=H.y-stoSpotY(O.x,O.z)-ROAD_Y; C.shot([8.6,-1.7,1.65+dy],[6.4,-.6,1.5+dy],{ p2:[8.3,-1.6,1.62+dy], t:7, fov:36 });
          await C.say('dodo','Tak čo, už si za vodou? Mám pre teba lepšiu robotu. Dojdi.',{ off:true });
          await C.say('hero','Kde a kedy?');
          await C.say('dodo','Dielňa na Kasárenskej. Aj tebe praská v sluchátku?',{ off:true }); S.act('hero').mode='idle';
        });
      } }
  ] });
// Franto na Marxovej: na chodníku pri soche ženy s husľami, tvárou ku križovatke
const STM_FRANTO={ x:599.6, z:199.6, h:1.17 };
// bicykel pri pravej stene dvora, mimo vjazdu
const STM_BIKE=stpYard(19,3.5);
STO_MIS.push({
  id:'kurier', a:1, act:'1. kapitola · Autičkári', name:'Mačka vo vreci', ic:'🚲', mk:'J', who:'dodo', pose:'hips', pl:'autoservis na Kasárenskej', spot:STP_DODO, need:['pasteta'], gain:{ eur:150 },
  info:'Joško z autoservisu na Kasárenskej platí lepšie než fabrika: tri balíčky, jedno BMX a žiadne otázky.',
  ph:[
    { at:async S=>{ const b=STM_BIKE; stmYard(S,'day'); S.park('bmx',b.x,b.z,STP_YARD_H); },
      run:async S=>{
        await S.scene(async C=>{
          stpScene(C); C.put('dodo',0,1.6,[2,-.6],'hips'); C.put('kika',-1.7,1.2,[2,-.6],'cross'); const H=C.put('hero',9,-1.2,180); C.go('hero',[[2,-.6]],1.5);
          C.shot([17,-1.8,2.5],[-5,.9,2.4],{ p2:[9.6,-2.6,1.9], q2:[-3,.9,1.7], t:5.5, fov:46 }); await C.say('hero','Autoservis na Kasárenskej. Joško tu „opravuje“ autá. Skôr či neskôr.',{ vo:true });
          await C.until(()=>!H.path); C.auto();
          await C.say('dodo','Dielňu ti nevrátim. Robotu možno. Tri balíčky, tri destinácie a žiadne otázky.',{ to:'hero' });
          await C.say('hero','Čo je v nich?',{ to:'dodo', cam:'near' });
          await C.say('dodo','To bola otázka.',{ cam:'near' });
          await C.say('kika','No čo asi, mačka. Alebo bačka? Bacha na zelených.',{ to:'hero' });
          await C.say('dodo','Vyzdvihneš ich na Marxovej. Šup šup.',{ to:'hero' });
        });
        await S.goto(STM_BIKE,{ txt:'Nasadni na BMX', sub:'WASD chôdza, myš pohľad · pri bicykli stlač E', r:200, veh:'bmx' });
      } },
    { at:async S=>{ const b=STM_BIKE; S.time('day'); S.drive('bmx',b.x,b.z,STP_YARD_H); },
      run:async S=>{
        const F=S.act('franto'), O=STM_FRANTO; actPut(F,O.x,O.z,O.h); F.mode='phone';
        await S.goto({ x:O.x+Math.cos(O.h)*2.6, z:O.z+Math.sin(O.h)*2.6 },{ txt:'Vyzdvihni balíčky na Marxovej', sub:'Franto čaká pri soche ženy s husľami<br>W šliapeš · Shift šprint · medzerník skok', veh:'bmx', r:4.5, stop:true });
        await S.scene(async C=>{
          C.K.hideCar=true; C.at(O.x,O.z,O.h); C.put('franto',0,0,[2,0],'hips'); const H=C.put('hero',2,.2,[0,0]);
          C.shot([4.6,2.6,1.75],[.2,-.2,1.25],{ p2:[3.5,1.9,1.62], t:4.5, fov:40, fov2:34 }); await C.say('franto','Ahoj moj! Ty si od Joška, že?'); C.auto();
          await C.say('hero','Jokádo.');
          await C.say('franto','Na. Trikrát lampa Jack Herer. Z Holandska.',{ cam:'near' });
          F.mode='give'; actHold(F,actProp('packet'),-1); await C.say('franto','Prvý ide do skejtparku. Snaž sa to nestratiť.');
          actDrop(F); F.mode='hips'; actHold(H,actProp('packet'),-1);
          await C.say('hero','Vyzerám jak troťo snáď?');
          C.shot([1.45,-.5,1.62],[0,0,1.56],{ p2:[1.15,-.38,1.62], t:2.8, fov:36, fov2:31 }); await C.wait(2.6);      // Franto nemo pozerá
        });
        F.mode='hips'; F.look=car; showMsg('📦 Máš tri balíčky',1600);
      } },
    { at:async S=>{ const O=STM_FRANTO; S.time('day'); S.drive('bmx',O.x+Math.cos(O.h)*7,O.z+Math.sin(O.h)*7,O.h); const F=S.act('franto'); actPut(F,O.x,O.z,O.h); F.mode='phone'; },
      run:async S=>{
        const R=S.act('kauco'); actPut(R,1950,-170,1.2); R.mode='smoke';
        await S.goto({ x:1950, z:-168 },{ txt:'Odvez prvý balíček do skejtparku', sub:'Kaučo ho už vyzerá', veh:'bmx', r:4.5, stop:true });
        await S.scene(async C=>{
          C.K.hideCar=true; C.at(1950,-170,1.2); C.put('kauco',0,0,[2,0],'idle'); const H=C.put('hero',1.9,.2,[0,0]); actHold(H,actProp('packet'),-1);
          C.shot([4.4,-2.2,1.7],[.3,.1,1.3],{ p2:[3.2,-1.6,1.62], t:4, fov:40, fov2:34 }); await C.say('kauco','Dyg more máti, jesto čepet bačky?'); C.auto();
          H.mode='give'; await C.say('hero','Rovno z Marxovej.');
          actDrop(H); actHold(R,actProp('packet'),-1); H.mode='idle'; await C.say('kauco','Kaaamo, dikeeees! To je viac než čepet!',{ cam:'near' });
        });
        R.mode='smoke'; R.look=car;
        const I=S.act('irma'); actPut(I,230,197.5,2.2);
        S.call('dodo','Druhý je pre pani Irmu pri kultúrnom dome. Neboj sa jej, ona sa bojí teba.');
        await S.goto({ x:227, z:201 },{ txt:'Druhý balíček: pani Irma pri MsKS', veh:'bmx', r:5, stop:true }); I.look=car;
        await S.talk('irma','To je na kĺby, synak. Povedz Joškovi, že minule som spala jak zabitá.',I);
      } },
    { at:async S=>{ S.time('day'); S.drive('bmx',227,201,2.5); const I=S.act('irma'); actPut(I,230,197.5,2.2); },
      run:async S=>{
        const T=S.act('student'); actPut(T,-545.5,486,.2); T.mode='phone';
        S.call('dodo','Posledný čaká na stanici. Vlak mu ide o päť minút, tak makaj!'); S.timer(300,'Vlak odišiel aj so zákazníkom'); S.obj('Posledný balíček: železničná stanica'); S.mark({ x:-541.5, z:483.5 },{ r:5 });
        await S.wait(9); S.police(1,'Hliadka si všimla tvoju tašku! Zmizni jej z očí.',{ see:75, hide:5, max:1 });   // druhá misia príbehu: jedna hliadka, na bicykli sa inak ujsť nedá
        S.call('kika','Hliadka! Choď cez dvory, tam za tebou autom nepôjdu. Keď ťa nevidia, nájdu si niečo lepšie na prácu.');
        await S.goto({ x:-541.5, z:483.5 },{ txt:'Posledný balíček: železničná stanica', veh:'bmx', r:5, stop:true, cond:()=>{ if(!POLICE.on) return true; STO.obj='Najprv sa zbav hliadky'; return false; } }); S.timer(0);
        await S.scene(async C=>{
          C.K.hideCar=true; C.at(-545.5,486,.35); C.put('student',2.2,0,180,'idle'); C.put('hero',0,0,0); C.shot([-3.6,3.2,1.9],[1,0,1.3],{ p2:[-2.6,2.8,1.8], t:4 });
          await C.say('student','No ukáž to seno. Snáď to predám aspoň za stovku.');
          C.auto(); await C.say('student','A toto daj Joškovi. On bude vedieť.');
          await C.say('hero','Príjemca: Nadácia A. D. Čo je A. D.?');
          await C.say('dodo','To nerieš. To platia všetci. Zajtra dostaneš niečo s motorom.',{ off:true });
        });
      } }
  ] });
// kam sa vozí Joškovi: vjazd do dvora
const STM_CIEL=stpYard(19,1.2);
// Patrícia od Joška: vo dvore vpravo od hrdinu, predkom na ulicu
const STM_FEL=stpYard(17,2.3);
STO_MIS.push({
  id:'majoranka', a:1, act:'1. kapitola · Autičkári', name:'Bio kvalita', ic:'🌿', mk:'J', who:'dodo', pose:'hips', pl:'autoservis na Kasárenskej', spot:STP_DODO, need:['kurier'], gain:{ eur:120, car:'felicia' }, own:true,
  info:'Nakúp trávu lacno, predaj ju draho. Joško tomu hovorí podnikanie. Predavač v parku tomu hovorí bio kvalita.',
  ph:[
    { at:async S=>{ const b=STM_FEL; stmYard(S,'day'); S.park('felicia',b.x,b.z,STP_YARD_H); },
      run:async S=>{ await S.scene(async C=>{
        stpScene(C); C.put('dodo',0,1.6,[2,.4],'hips'); C.put('hero',2.1,.4,[0,1.6]); C.auto();
        await C.say('dodo','Dnes ideš nakupovať. V parku kúpiš trávu lacno a v meste ju predáš draho. Volá sa to podnikanie.');
        await C.say('hero','Už on podnikateľs.');
        await C.say('dodo','Niekto musí. Tu máš sto eur a kľúče od Patrície. Volant ťahá doprava, brzdy tam možno sú.');
      }); } },
    { at:async S=>{ const b=STM_FEL; S.time('day'); S.drive('felicia',b.x,b.z,STP_YARD_H); },      // bez strihu: do parku ide hráč sám, at platí len pri opakovaní
      run:async S=>{
        const M=S.act('majo'); actPut(M,205.5,70,2.6); M.mode='smoke';
        await S.goto({ x:168, z:72 },{ txt:'Nájdi predavača v parku', veh:'felicia', r:9 });
        await S.goto({ x:203.4, z:71.6 },{ txt:'Nájdi predavača v parku', sub:'pešo, stojí pri chodníku medzi stromami', foot:true, r:2.6 }); M.look=car;
        await S.scene(async C=>{
          C.at(205.5,70,2.6); C.put('majo',0,0,[2,0],'idle'); C.put('hero',2.1,.3,[0,0]); C.auto();
          await C.say('majo','Čistá, domáca, z vlastnej záhradky. Babka ju polieva svätenou vodou.');
          await C.say('hero','To smrdí jak hovno.');
          await C.say('majo','To je tá kvalita. Sto eur a nikdy si ma nevidel.',{ cam:'near' });
        });
        M.mode='smoke'; showMsg('🌿 Kúpil si „trávu“ za 100 €',1800);
        const cu=[['student',-541.5,483.5,-545.5,486,'Prvý zákazník: študent na stanici',A=>S.talk('student','Zvláštne. Necítim nič. Iba hlad.',A)],
          ['slecna',-322,-279,-327.5,-272.6,'Druhá zákazníčka: čaká pri ceste v centre',A=>S.talk('slecna','Moja mama toto dáva do zemiakovej polievky.',A)],
          ['gurman',483,-352,481,-349,'Tretí zákazník: na ulici pri mestskom úrade',A=>S.talk('gurman','Človeče, veď to je majoránka! Vráť mi peniaze!',A)]];
        for(const [id,x,z,ax,az,txt,say] of cu){ const A=S.act(id); actPut(A,ax,az,Math.atan2(z-az,x-ax)); A.mode='phone'; await S.goto({ x, z },{ txt, sub:'zastav pri zákazníkovi', r:6, stop:true }); A.mode='idle'; A.look=car; await say(A); }
        S.call('hero','Majoránka. Kúpil som majoránku za sto eur.',{ fx:null });
      } },
    { at:async S=>{ S.time('day'); S.drive('felicia',168,72,-.93); },
      run:async S=>{
        const M=S.act('majo'); actPut(M,205.5,70,2.6); M.mode='smoke';
        await S.goto({ x:197, z:75 },{ txt:'Vráť sa do parku za Majom', sub:'pešo – autom medzi stromy neprejdeš', foot:true, r:9 }); S.talk('majo','Reklamácie neberiem!',M);
        await stmCatch(S,M,[{ x:216, z:52 },{ x:226, z:41 },{ x:222, z:20 },{ x:236, z:8 },{ x:262, z:22 },{ x:268, z:52 },{ x:250, z:78 },{ x:232, z:96 },{ x:206, z:108 },{ x:180, z:104 },{ x:166, z:92 },{ x:186, z:72 }],'Chyť Maja!');
        await S.scene(async C=>{
          C.at(M.x,M.z,M.h+Math.PI); C.put('majo',0,0,[2,0],'handsup'); C.put('hero',1.9,.2,[0,0]); C.auto();
          await C.say('majo','Nebi ma! Ja som nepovedal, že je to tráva. Povedal som, že je to bylinka!');
          await C.say('hero','Peniaze.',{ cam:'near' });
          await C.say('majo','Minul som ich. Na oregano.',{ cam:'near' });
          stmRing(); await C.wait(1); await C.say('irma','Synak, vraj máš majoránku. Varíme guláš na súťaž. Dám ti za ňu dvojnásobok!',{ off:true });
          await C.say('hero','Bio kvalita.',{ cam:'near' });
        });
      } }
  ] });
STO_MIS.push({
  id:'neplatic', a:1, act:'1. kapitola · Autičkári', name:'Splátkový kalendár', ic:'🥊', mk:'J', who:'dodo', pose:'cross', pl:'autoservis na Kasárenskej', spot:STP_DODO, need:['majoranka'], gain:{ eur:40 }, own:true,
  info:'Jožo Dlžoba dlhuje Joškovi štyridsať eur. Treba mu to vysvetliť ručne. Problém je, že Jožo má ruky väčšie.',
  ph:[
    { at:async S=>stmYard(S,'dusk'),
      run:async S=>{ await S.scene(async C=>{
        stpScene(C); C.put('dodo',0,1.6,[2,.4],'cross'); C.put('hero',2.1,.4,[0,1.6]); C.auto();
        await C.say('dodo','Jožo Dlžoba mi dlhuje štyridsať eur. Už rok. Choď mu to vysvetliť.');
        await C.say('hero','Slovne?');
        await C.say('dodo','Ručne. Ale bez zbrane, mŕtvy nezaplatí. O šiestej mu končí zmena.',{ cam:'near' });
      }); } },
    { trip:{ x:STF_DOOR.x, z:STF_DOOR.z, txt:'Choď za Jožom do Závodu Fušer', sub:'dvere so schodíkmi pri ceste, dnu vojdi pešo', foot:true, r:1.4 },
      at:async S=>{ S.time('dusk'); const p=STF_DOOR; S.foot(p.x,p.z,p.h,false); stfOn(); stfStand(21.5,3.8,Math.PI); S.weapon('fist'); STP.fight=true; const Y=STO.d.Y=stfJob(S,true); Y.step(0); },
      run:async S=>{
        const Y=STO.d.Y, K=Y.K; S.tick(Y.step); S.obj('Nájdi Joža v hale','jazdí na vysokozdvižnom vozíku'); await S.until(()=>Math.hypot(car.x-Y.D.x,car.z-Y.D.z)<4.7); Y.halt=true; await S.until(()=>Math.abs(K.v)<.05);
        // Jožo zlezie z vozíka na voľnú stranu uličky, hrdina stojí pred ním smerom do stredu haly
        const u=K.f>8? -1 : 1, W=stfPt(K.f,STF_LANE.m); Y.out=true; Y.D.ride=false; Y.D.over=null;
        await S.scene(async C=>{
          C.at(W.x,W.z,STF.h); C.put('jozo',.3*u,-1.6,[2.8*u,-1.9],'cross'); C.put('hero',2.8*u,-1.9,[.3*u,-1.6]);
          C.shot([6*u,-3.6,2.1],[.2*u,-1.2,1.35],{ p2:[5*u,-3.4,1.8], t:4 }); await C.say('jozo','Joško poslal teba? To je celé? Aj s tou čiapkou?'); C.auto();
          await C.say('hero','Štyridsať eur, Jožo.');
          await C.say('jozo','Jedna ruka cintorínska, druhá nemocnica – prísne dvojky. Môžeš si vybrať.',{ cam:'near' });
        });
        const J=S.act('jozo'), p={ x:J.x, z:J.z, h:J.h }; stoManFree(J); let won=false; const E=S.foe(p.x,p.z,p.h,{ look:STO_CAST.jozo.look, w:'fist', hp:19, surr:3, dmg:10, fair:'Mŕtvy dlžník nezaplatí', bark:false, who:'Jožo', giveMode:'kneel', onGive:()=>{ won=true; } }); stoFoeAlert(E,false);
        S.obj('Vysvetli Jožovi, že dlhy sa platia','ľavé tlačidlo = úder · uhýbaj do strán'); S.mark(()=>({ x:E.A.x, z:E.A.z, y:E.A.y }),{ arrow:true, top:2.6 }); let br=0; S.step(()=>{ if(won) return; S.bar('Jožo',Math.max(0,(E.hp-3)/16),'#ff7a3c'); if(!br && E.hp<=11){ br=1; E.hurt=3.6; E.cd=4; E.A.mode='hips'; S.talk('jozo','Moment!',E.A); } }); await S.until(()=>won); S.mark(null); S.bar(0); await S.wait(.7); const q={ x:E.A.x, z:E.A.z, h:E.A.h }; stoManFree(E.A); STO.foes.length=0;
        await S.scene(async C=>{
          C.at(q.x,q.z,q.h); C.put('jozo',0,0,[2,0],'kneel'); C.put('hero',1.9,.3,[0,0]); C.auto();
          await C.say('jozo','Dosť, dosť! Veď splácam! Robím v ZF, dve eurá za zmenu!');
          await C.say('hero','Aj ja som tam robil.');
          await C.say('jozo','Tak vieš, aké to je! O pátej ráno s hovnom na vajcách, za chrbtom manažment!');
          await C.say('hero','Viem.',{ cam:'near' });
        });
        const m=await S.ask('Jožo má v peňaženke presne štyridsať eur. Do výplaty je týždeň.','Vziať všetko','Nechať mu polovicu'); S.flag('jozo',m? 0 : 1);
        if(!m) S.call('jozo','Toto ti nezabudnem, Beťár. Keby si niečo potreboval, mám jašterku!',{ fx:null }); else S.call('jozo','Dobre. Tak teda desať dní o rohlíku.',{ fx:null }); S.act('jozo').mode='idle'; await stfExit(S);
      } }
  ] });
// ukradnutá Patrícia: vlastná Patrícia hráča je ten istý model, preto sa farba po misii vracia (stpClean)
const STM_PAT={ x:1702.6, z:96.2, h:2.257, col:0x9a2a22 };
STO_MIS.push({
  id:'kradez', a:1, act:'1. kapitola · Autičkári', name:'Auto s príslušenstvom', ic:'🔑', mk:'J', who:'dodo', pose:'hips', pl:'autoservis na Kasárenskej', spot:STP_DODO, need:['neplatic'], gain:{ eur:600 }, own:true,
  info:'Kupec chce Smolu Patríciu rozobranú na diely. Na Vinohradoch ich parkuje ako maku. Zadné sedadlo si nikto nepozrel.',
  ph:[
    { at:async S=>stmYard(S,'day'),
      run:async S=>{ await S.scene(async C=>{
        stpScene(C); C.put('dodo',0,1.6,[2,.4],'hips'); C.put('kika',-1.7,1.4,[2,-.2],'cross'); C.put('hero',2.1,.4,[0,1.6]); C.auto();
        await C.say('dodo','Kupec chce Patríciu. Rozobranú na diely.');
        await C.say('hero','Preboha. Čo mu tá žena urobila?');
        await C.say('dodo','Smolu Patríciu! Auto! Na Vinohradoch ich je ako maku.',{ cam:'near' });
        if(stoMine().includes('felicia')){ await C.say('hero','Veď jednu mám.'); await C.say('dodo','Tá je zrelá do šrotu.',{ cam:'near' }); }
        await C.say('kika','Vezmeš tú červenú pri paneláku na Južnej a privezieš ju sem, do dielne.');
        await C.say('hero','A majiteľ?');
        await C.say('dodo','Ten bude na sračky, starý alkáč. Ani si to nevšimne.',{ cam:'near' });
      }); } },
    { trip:{ x:1660.5, z:68.5, txt:'Choď na Vinohrady po červenú Patríciu', sub:'stojí pri paneláku na Južnej' }, at:async S=>{ const Q=STM_PAT; S.time('day'); stpPaint('felicia',Q.col); S.foot(1660.5,68.5,.68,false); S.park('felicia',Q.x,Q.z,Q.h); },
      run:async S=>{
        const L=STO.park.find(p=>p.key==='felicia');
        await S.goto(()=>L && L.on? L : { x:car.x, z:car.z },{ txt:'Ukradni červenú Patríciu pri paneláku', sub:'E = nasadnúť', veh:'felicia', r:9e3 }); stmAlarm(); S.obj('Zmizni od paneláka','sused už beží dolu schodmi');
        const P=S.act('pyzamo'); actPut(P,1697.4,108.6,-1); actGo(P,[{ x:1701.5, z:103 },{ x:1706.5, z:97.5 }],5.2); S.talk('pyzamo','Hej! Moja Patrícia! Ešte je na splátky!',P); await S.wait(4);
        let bk=0; S.care('Babkina nálada',100,'Babka ťa prefackala kabelkou',.35,()=>{ const k=bk++; if(k===0) S.call('babka','Janko! Ja mám umelý kĺb!',{ fx:null }); else if(k===1) S.call('babka','To bol obrubník, alebo sused?',{ fx:null }); else if(k===2) S.call('babka','Dedo jazdil lepšie. A dedo bol slepý.',{ fx:null }); });
        S.call('babka','Janko, doktor povedal, že mám srdce ako zvon. Tak ma zavez do kostola.',{ fx:null }); S.call('hero','Kto ste?! Čo robíte v tom aute?!',{ fx:null }); S.call('babka','A nejazdi ako minule, lebo poviem mame.',{ fx:null });
        S.obj('Odvez babku ku Kostolu sv. Michala','jazdi slušne, babka má kabelku'); S.mark({ x:311, z:-267 },{ r:7 }); await S.wait(13); S.police(1,'Sused v pyžame zavolal políciu',{ see:85, hide:5, max:1, v:.7 });
        await S.goto({ x:311, z:-267 },{ txt:'Odvez babku ku Kostolu sv. Michala', sub:'jazdi slušne, babka má kabelku', veh:'felicia', r:7, stop:true, cond:()=>{ if(!POLICE.on) return true; STO.obj='Babka nevystúpi pri policajtoch. Stras ich'; return false; } }); S.care(0);
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); const o=stmSide(car); C.put('babka',.6,o*2.4,[-1,o*2.7],'idle'); C.put('hero',-1.4,o*2.7,[.6,o*2.4]); C.auto();
          await C.say('babka','Ďakujem, Janko. Celý dedo Bratislavčan, ani smerovky nepoužívaš.');
          await C.say('babka','Tu máš päť eur na cukríky.',{ cam:'near' });
          await C.say('hero','To je viac než dve zmeny v ZF.',{ vo:true });
        });
        const B=S.act('babka'); actGo(B,[{ x:322, z:-277 },{ x:334, z:-262 }],1.1);
      } },
    { at:async S=>{ S.time('day'); stpPaint('felicia',STM_PAT.col); S.drive('felicia',311,-267,-1.0); },
      run:async S=>{
        const g=WORLD.stpServis; S.call('kika','Brána sa otvorí sama a zavrie sa za tebou. Takých garáží máme po meste dvanásť. Keď ťa budú naháňať, schovaj sa v nich.');
        await S.goto(safePt(g,g.D/2+.1,0),{ txt:'Odvez Patríciu do dielne na Kasárenskej', sub:'vojdi rovno do brány', veh:'felicia', r:2.6, stop:true, cond:()=>{ if(g.k>0 || POLICE.on){ STO.obj=g.k>0? 'Počkaj, kým sa brána zavrie' : 'Počkaj, kým hliadky odídu'; return false; } return true; } });
        await S.scene(async C=>{
          C.at(g.x,g.z,g.h); C.put('hero',3.0,1.75,[5.2,2.0]); C.put('dodo',5.3,1.95,[3,1.75],'hips'); C.put('kika',4.25,2.6,[3.4,1.8],'cross');
          C.shot([1.0,-2.3,2.5],[4.6,.5,.8],{ p2:[1.3,-2.4,2.0], t:6, fov:62 }); await C.say('dodo','Krásna! Prečo smrdí ako kadidlo?');
          C.auto(); await C.say('hero','Nerieš.',{ cam:'near' });
          await C.fade(true); C.K.hideCar=true; stpParts(g); for(const id of ['hero','dodo','kika']) S.act(id).look=null; stoCard('O hodinu neskôr',2.1); stpTools(); await C.wait(2.2);
          C.shot([.9,-2.4,3.0],[4.4,-.4,.2],{ p2:[1.5,-2.4,2.5], t:7, fov:64 }); C.fade(false); await C.wait(1.1);
          await C.say('dodo','Hotovo. Toto už nie je ukradnuté auto. Toto sú náhradné diely.');
          C.auto(); await C.say('hero','A čo ten sused?');
          await C.say('dodo','Príde si ich zajtra kúpiť. Dám mu zľavu.',{ cam:'near' });
          await C.say('kika','Nájom za túto dielňu berie Nadácia A. D. Sídlo: mestský úrad, dvere číslo nula.');
          await C.say('hero','Dvere číslo nula?');
          await C.say('kika','Tam má kanceláriu ten, čo oficiálne neexistuje.',{ cam:'near' });
          await C.fade(true);
        });
      } }
  ] });
// utekajúci človek: beží po bodoch dookola, zrýchli, keď je hráč blízko; chytený je do 1,5 m
async function stmCatch(S, A, pts, txt, o){
  o=o||{}; let k=0, st=1, far=0; A.path=null; A.look=null; S.obj(txt,'Shift = šprint'); S.mark(()=>({ x:A.x, z:A.z, y:A.y }),{ arrow:true, top:2.4 });
  const off=S.step(dt=>{ const T=pts[k%pts.length], dx=T.x-A.x, dz=T.z-A.z, d=Math.hypot(dx,dz)||1, q=Math.hypot(car.x-A.x,car.z-A.z); st=Math.max(.72,st-dt*.012); const v=(o.v||5.1)*st*(q<5? 1.06 : q>26? .6 : q>14? .85 : .97); if(d<1.2){ k++; if(o.end && k>=pts.length) stoFail(o.end); } A.h+=angWrap(Math.atan2(dz,dx)-A.h)*Math.min(1,dt*7); const nx=A.x+Math.cos(A.h)*v*dt, nz=A.z+Math.sin(A.h)*v*dt; if(!inBuilding(nx,nz)){ A.x=nx; A.z=nz; } else A.h+=.6; A.y=actGround(A.x,A.z,A.y); A.mode='walk'; A.sp=v; far= q>75? far+dt : 0; if(far>6) stoFail('Ušiel ti'); });
  await S.until(()=>Math.hypot(car.x-A.x,car.z-A.z)<(FOOT.on? 1.6 : 2.6)); off(); S.mark(null); A.mode='handsup'; A.sp=0; A.look=car;
}
// alarm ukradnutého auta
function stmAlarm(){ if(!audio.ctx || audio.muted) return; const c=audio.ctx, t0=c.currentTime+.02; for(let i=0;i<14;i++){ const o=c.createOscillator(), g=c.createGain(); o.type='square'; o.frequency.setValueAtTime(i%2? 900 : 1250,t0+i*.28); g.gain.setValueAtTime(0,t0+i*.28); g.gain.linearRampToValueAtTime(.05,t0+i*.28+.02); g.gain.linearRampToValueAtTime(0,t0+i*.28+.24); o.connect(g); g.connect(audio.master); o.start(t0+i*.28); o.stop(t0+i*.28+.26); } }
STO_MIS.push({
  id:'rampa', a:1, act:'1. kapitola · Autičkári', name:'Vinohrady BMX Jam', ic:'🏆', mk:'S', who:'kauco', pose:'smoke', pl:'skejtpark na Vinohradoch', spot:{ x:1950, z:-170, h:1.4 }, need:['kurier'], gain:{ eur:200 }, own:true,
  info:'V skejtparku sú preteky v trikoch. Prvá cena je kebab. Druhá cena je informácia, kde stojí jedna strieborná limuzína.',
  ph:[
    { at:async S=>{ S.time('day'); S.drive('bmx',1949,-164,1.4); },
      run:async S=>{
        const RV=[['Milada',1250],['Maťo Zub',1900],['Sagan z Podlužian',2450]], cr=[]; for(let i=0;i<9;i++){ const A=S.man(STO_LOOKS.cit(i),1940+i*2.3,-175.5+(i%3)*.8,1.3+(i%3)*.2,i%4===1? 'cross' : 'idle'); cr.push(A); }
        await S.scene(async C=>{
          C.K.hideCar=true; C.at(1950,-170,1.4); C.put('kauco',0,0,0,'idle'); C.put('hero',2.4,.5,[0,0]);
          C.shot([7,5,2.6],[0,0,1.1],{ p2:[5.2,3.6,1.9], t:5 }); await C.say('kauco','Kaaamo, vitaj na Vinohrady BMX Jam! Tretí najväčší jam na tomto sídlisku.'); C.auto();
          await C.say('kauco','Kvôli tomuto som dnes aj vstal z gauča.',{ cam:'near' });
          await C.say('hero','Joško vraví, že vieš, kde stojí strieborná limuzína.');
          await C.say('kauco','Jasné, že viem. Ale som sfajčený jak doga, kámo. Vyhraj jam a možno si spomeniem.');
          await C.say('hero','Koho mám poraziť?');
          await C.say('kauco','Sagana z Podlužian. Dal dvetisícštyristopäťdesiat. Ja som dal tri tisíce. Na plejke.');
        });
        S.obj('Poraz troch súperov: deväťdesiat sekúnd na triky','medzerník skok · vo vzduchu ↑/↓ salto, A/D otočka · medzerník + smer = trik'); for(let n=3;n>0;n--){ showMsg(String(n),900); raceBeep(520,.1); await S.wait(.9); } raceBeep(880,.35);
        const Z=BMX.ses={ t:90, p:0 }; BMX.combo=null; let lp=0; const w=await S.until(()=>{ STO.sub='<b>Ty '+Z.p+'</b> · '+RV.map(q=>(Z.p>q[1]? '<s>'+q[0]+' '+q[1]+'</s>' : q[0]+' '+q[1])).join(' · '); if(Z.p>lp){ const n=RV.filter(q=>Z.p>q[1] && lp<=q[1]); lp=Z.p; for(const A of cr) A.mode='wave'; if(n.length) showMsg('🏁 '+n.pop()[0]+' je za tebou!',1700); } return Z.p>RV[2][1]? 'ok' : BMX.ses!==Z? 'end' : false; });
        if(w==='end') S.fail('Len '+Z.p+' bodov. Vyhral Sagan z Podlužian'); BMX.ses=null; if(BMX.sel) BMX.sel.classList.remove('on'); for(const A of cr) A.mode='handsup'; showMsg('🏆 Vyhral si Vinohrady BMX Jam!',2600);
        await S.wait(1.2);
        await S.scene(async C=>{
          C.K.hideCar=true; C.at(1950,-170,1.4); C.put('kauco',0,0,0,'idle'); C.put('hero',2.4,.5,[0,0]); C.auto();
          await C.say('kauco','Kaaamo, dikeeees! Stavil som na teba celé dve eurá. Tu máš poukážku na kebab.');
          await C.say('hero','A tá limuzína?');
          await C.say('kauco','Aaaa, už mi to doplo! Stojí v servise pri Tescu. Strecha samá diera. Vraj krúpy.');
          await C.say('hero','Krúpy? Tu pršalo naposledy asi tak minulý rok.');
          await C.say('kauco','Brácho, veď z nej pytliačili! V noci, cez strešné okno. Len ho zabudli otvoriť.',{ cam:'near' });
        });
      } }
  ] });
STO_MIS.push({
  id:'limo', a:1, act:'1. kapitola · Autičkári', name:'Diera v streche', ic:'🚘', mk:'K', who:'kika', pose:'cross', pl:'servis pri Tescu', spot:{ x:-60, z:-745, h:-1.1 }, need:['rampa','kradez'], gain:{ eur:1500, car:'nula', arm:'pistol' }, own:true,
  info:'Strieborná limuzína s prestrelenou strechou stojí v servise pri Tescu. Kupec čaká v Textilke, na druhom konci mesta. A hľadá ju celá polícia.',
  ph:[
    { at:async S=>{ S.time('night'); S.foot(-58,-742,-1,false); S.park('limo',-27,-775,Math.PI/2,{ lock:true }); },
      run:async S=>{
        const L=STO.park.find(p=>p.key==='limo');
        await S.scene(async C=>{
          C.at(-60,-745,-.75); C.put('kika',0,-1.5,[0,.3],'cross'); C.put('dodo',1.8,.2,[0,.3],'hips'); C.put('hero',-.6,1.4,[1,-.6]);
          C.shot([-7,3.5,2.8],[14,-2,1.4],{ q2:[22,-1,1.2], t:5, fov:44, fov2:30 }); await C.say('kika','Tam je. Šesť metrov dlhá a v streche diera.');
          C.auto(); await C.say('dodo','Kupec čaká v Textilke, na druhom konci mesta. Tisícpäťsto na ruku.');
          await C.say('hero','A prečo ju hľadá celá polícia?');
          await C.say('kika','Niekto v nej pytliačil. Náčelník Nevoľník ju chce nájsť skôr než novinári.');
          await C.say('dodo','Stráži ju jeden chlap s baterkou. Obíď ho, ale nebi ho. Je to môj bratranec.');
        });
        L.lock=false; const G=S.act('straz'); actPut(G,-30,-766,1.6); const W=[{ x:-32, z:-783 },{ x:-24, z:-786 },{ x:-20, z:-768 },{ x:-31, z:-764 }], beam=stmTorch(G); let k=0, al=0, wt=0;
        const off=S.step(dt=>{ beam(); if(al) return; if(!G.path){ wt-=dt; if(wt<=0){ wt=1.6+Math.random()*1.6; actGo(G,[W[k++%4]],1.15); } } const dx=car.x-G.x, dz=car.z-G.z, d=Math.hypot(dx,dz), f=(dx*Math.cos(G.h)+dz*Math.sin(G.h))/(d||1);
          if((d<13 && f>.72 || d<2.6) && !losBlocked(G.x,G.z,car.x,car.z)){ al=1; G.path=null; G.mode='point'; G.look=car; G.h=Math.atan2(dz,dx); S.talk('straz','Hej, zlodeji! Volám políciu!',G); } });
        await S.goto(()=>L.on? L : { x:car.x, z:car.z },{ txt:'Dostaň sa k limuzíne', sub:'nevojdi do svetla baterky · E = nasadnúť', veh:'limo', r:9e3 }); off();
        if(al){ await S.wait(1.5); }
        STO.d.al=al;
      } },
    { at:async S=>{ S.time('night'); S.drive('limo',-27,-775,Math.PI/2); },
      run:async S=>{
        S.care('Limuzína',100,'Limuzínu si rozbil. Kupec chcel diery len v streche',.6); S.obj('Odvez limuzínu do Textilky','opatrne – kupec chce diery len v streche'); S.mark({ x:133, z:1441 },{ r:7 });
        const x0=car.x, z0=car.z; if(!STO.d.al) await S.until(()=>Math.hypot(car.x-x0,car.z-z0)>330); STO.d.al=0;
        S.call('nevolnik','Všetkým hliadkam. Strieborná limuzína, prestrelená strecha. Chcem ju celú a potichu.'); S.police(1,'Hliadky hľadajú limuzínu. Zmizni im z očí!',{ see:80, hide:5, max:2, v:.65 });
        S.call('dodo','Do bočných ulíc! Keď ťa stratia z očí, zájdi za dom a počkaj.');
        await S.goto({ x:133, z:1441 },{ txt:'Odvez limuzínu do Textilky', sub:'opatrne – kupec chce diery len v streche', veh:'limo', r:7, stop:true, cond:()=>{ if(!POLICE.on) return true; STO.obj='S políciou za chrbtom nie! Najprv ju stras'; return false; } });
        S.care(0);
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); C.put('dodo',3.6,-2.6,[4.6,.2],'hips'); C.put('kika',5.6,-1.6,[4,.2]); C.put('hero',4.4,.9,[4.4,-2]);
          C.shot([11,5,2.8],[1,0,1],{ p2:[8.6,4.2,2], t:5 }); await C.say('dodo','Šesť metrov a ani škrabanec. Teda okrem diery.');
          C.auto(); await C.say('kika','Pozri, čo bolo v kastlíku. Leasingová zmluva.',{ to:'hero' });
          await C.say('hero','Držiteľ: inžinier Odklad, Mochovce. Splátky platí Nadácia A. D.',{ to:'kika' });
          await C.say('kika','Tá istá nadácia, čo berie nájom za našu dielňu.');
          stmRing(); await C.wait(1.1); C.put('hero',4.4,.9,[8,1],'phone');
          await C.say('odklad','Pán Beťár? Inžinier Odklad. Máte moje auto. A ja mám pre vás prácu.',{ off:true });
          stmRing(); await C.wait(1);
          await C.say('elena','Tu Elena Husorýžová. Strýko sa pýta, kto ti dovolil jazdiť po jeho meste.',{ off:true });
          C.put('hero',4.4,.9,[4,-2]); await C.say('dodo','Gratulujem. Práve si prestal byť poslíček.',{ to:'hero', cam:'near' });
          await C.say('dodo','Patríciu nechaj odpočívať, vezmi si átrojku. A toto si nechaj tiež. Bolo pod sedadlom a mne by to vystrelilo do nohy.',{ to:'hero' });
        });
      } }
  ] });
// baterka strážnika: svetelný kužeľ na zemi (len obraz, bez svetla v scéne – počet svetiel sa nemení)
function stmTorch(A, op){
  const m=new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(texCanvas(64,64,(g,w,h)=>{ const q=g.createRadialGradient(w/2,h,2,w/2,h,h); q.addColorStop(0,'rgba(255,240,190,.75)'); q.addColorStop(.6,'rgba(255,236,170,.3)'); q.addColorStop(1,'rgba(255,230,160,0)'); g.fillStyle=q; g.beginPath(); g.moveTo(w/2,h); g.lineTo(0,0); g.lineTo(w,0); g.closePath(); g.fill(); })), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, fog:false, opacity:op||1 }); m.userData.glow=true;
  const f=new THREE.Mesh(new THREE.PlaneGeometry(9,12),m), G=new THREE.Group(); f.rotation.x=-Math.PI/2; f.position.set(0,.16,6.4); f.rotation.z=Math.PI; f.renderOrder=5; G.add(f); scene.add(G); STO.props.push(G);
  return ()=>{ G.position.set(A.x,A.y,A.z); G.rotation.y=Math.PI/2-A.h; };
}
// zvonenie telefónu – rovnaká melódia pre všetkých, čo telefonujú s „A. D.“ (dôležitá stopa)
function stmRing(vol){
  if(!audio.ctx || audio.muted) return; const c=audio.ctx, t0=c.currentTime+.02; [[988,0],[784,.13],[880,.26],[1175,.39],[988,.7],[784,.83],[880,.96],[1175,1.09]].forEach(([f,a])=>{ const o=c.createOscillator(), g=c.createGain(); o.type='square'; o.frequency.value=f; g.gain.setValueAtTime(0,t0+a); g.gain.linearRampToValueAtTime(.035*(vol||1),t0+a+.01); g.gain.exponentialRampToValueAtTime(.0008,t0+a+.12); o.connect(g); g.connect(audio.master); o.start(t0+a); o.stop(t0+a+.14); });
}

/* ================= 2. KAPITOLA – RIŤÚLIA ================= */
STO_MIS.push({
  id:'pivo', a:2, c:1, act:'2. kapitola · Riťúlia', name:'Rundu pre vlastencov', ic:'🍺', mk:'V', who:'valibuk', pose:'hips', pl:'Deska bar', spot:{ x:-342.9, z:-279.6, h:.5 }, need:['limo'], gain:{ eur:400, c:1 }, own:true,
  info:'Vlastenci z Deska baru sú smädní. Privez im kamión s pivom od Kalnej. Sud číslo sedem neotváraj.<br><br>⚖️ Pridáš sa k tomu, u koho prvého spravíš všetky misie: k Riťúlii alebo k Dostavbe.',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(-335.5,-284,2.6,false); S.flag('sud7',0); stmBar(); },
      run:async S=>{
        await S.scene(async C=>{
          const R=SRM.on; C.at(R.x,R.z,R.h); C.put('valibuk',2.5,-.5,[0,.2],'hips'); C.put('elena',2.3,1.4,[0,.2],'cross'); C.put('hero',.2,.2,[2.5,-.2]);
          C.shot([-5.6,-2.2,2.4],[3,.5,1.2],{ p2:[-3.6,-1.4,2], t:6, fov:52 }); await C.say('valibuk','Vitaj v Deska bare! Tu sa pije slovenské, spieva slovenské a platí, ako kto.');
          C.auto(); await C.say('elena','Platí môj strýko, Ďuso Husorýž. Preto som tu.');
          await C.say('hero','Počkať. Moslim platí náckov?');
          await C.say('valibuk','Ďuso je iné. Ďuso je náš.',{ to:'hero' });
          await C.say('elena','Pri Kalnej stojí kamión s pivom. O šesť minút je tu, alebo si tu večer nebude mať kto spievať.',{ to:'hero' });
          await C.say('valibuk','A sud číslo sedem neotváraj!',{ to:'hero', cam:'near' });
          await C.say('hero','Čo je v ňom?',{ to:'valibuk' });
          await C.say('valibuk','Vínko. Šumivé. Na stráž!',{ cam:'near' });
        }); await srmExit(S);
      } },
    { trip:S=>{ const B=stmAlong(S.path({ x:-5985, z:2050 },{ x:-322, z:-279 }),-3450); return { x:B.x, z:B.z, txt:'Choď po kamión s pivom', sub:'stojí pri ceste od Kalnej' }; }, at:async S=>{ S.time('day'); const B=stmAlong(S.path({ x:-5985, z:2050 },{ x:-322, z:-279 }),-3450); S.drive('truck',B.x,B.z,B.h); },
      run:async S=>{
        S.care('Sudy piva',100,'Pivo je na ceste, nie v sudoch',.5); S.timer(330,'Vlastenci odišli smädní'); let c=0;
        const off=S.step(()=>{ const k=STO.care? STO.care.v/STO.care.max : 1; if(c===0 && k<.75){ c=1; S.call('elena','Počujem to až sem. Tie sudy nie sú na bowling.'); } else if(c===1 && k<.4){ c=2; S.call('valibuk','Ty bijak! To je národné pivo!'); } });
        await S.goto({ x:-322, z:-279 },{ txt:'Dovez pivo do Deska baru', sub:'jazdi hladko – každý náraz stojí sudy', veh:'truck', r:11, stop:true }); off(); S.timer(0); S.care(0); S.flag('sud7',0);
        await S.goto({ x:SRM.R.bar.out.x, z:SRM.R.bar.out.z },{ txt:'Vystúp a vojdi do baru', foot:true, r:2.6 }); await S.fade(true); const R=stmBar(); S.fade(false);
        await S.scene(async C=>{
          C.at(R.x,R.z,R.h); C.put('valibuk',2.5,-.5,[0,.2],'hips'); C.put('elena',2.3,1.4,[0,.2],'idle'); C.put('hero',.2,.2,[2.5,-.2]);
          C.auto(); await C.say('valibuk','Dvadsaťštyri sudov! Národ je zachránený!',{ cam:'near' });
          await C.say('hero','Sedmička celú cestu syčala.');
          await C.say('elena','Sedmička ide k Chemikovi. A ty si nič nepočul.',{ to:'hero' });
          await C.say('valibuk','Obzri si náš chrám. Kým vypijeme prvý, nič nechytaj.',{ to:'hero' });
        });
        const W=S.act('valibuk'), E=S.act('elena'); for(const [A,s] of [[W,-.5],[E,1.4]]){ const p=srmPt(R,2.5,s); actPut(A,p.x,p.z,R.h+Math.PI); A.look=car; } W.mode='hips'; E.mode='phone';
        await srmSearch(S,R,[
          [-1.4,-3.3,()=>{ S.call('hero','Na stene visí nájomná zmluva. Prenajíma Riťúlia. Dotáciu na vlastenectvo dáva Nadácia A. D.',{ fx:null }); }],
          [-1.7,3.3,()=>{ S.call('hero','Na tej vlajke chýba znak. Takto je to ruská.',{ fx:null }); S.talk('valibuk','To je letná verzia!',W); }],
          [.6,3.3,()=>{ S.call('hero','Antalya, dvetisícdevätnásť. Valibuk v tureckom kúpeli.',{ fx:null }); S.talk('valibuk','To bol prieskum nepriateľa!',W); }],
          [2.9,2.5,()=>{ S.call('hero','Sedmička. Syčí aj postojačky.',{ fx:null }); }] ],'Poobzeraj sa po bare','čo visí na stenách a čo syčí v kúte',1.1);
        if(await S.ask('Sud číslo sedem ticho syčí. Nikto sa nepozerá.','Nazrieť pod vrchnák','Nechať tak')){ S.flag('sud7'); await S.call('hero','Hadica, kohútik a nápis: neotáčať doľava. Toto nie je vínko.',{ fx:null }); await S.talk('elena','Povedala som, že si nič nepočul. Platí to aj na oči.',E); }
        await S.scene(async C=>{ C.at(R.x,R.z,R.h); C.put('valibuk',2.5,-.5,[2.3,1.4],'hips'); C.put('elena',2.3,1.4,[2.5,-.5],'cross'); C.put('hero',.4,1.6,[2.5,.4]); C.auto(); await C.say('valibuk','Na vlasť!',{ to:'elena', cam:'near' }); });
        await srmExit(S);
      } }
  ] });
// Deska bar zvnútra s troma štamgastmi
function stmBar(){ const R=srmOn('bar'); for(const [i,f,s,a] of [[2,-4.35,-2.6,0],[4,-2.45,-2.6,Math.PI],[6,-4.35,2.6,0]]) srmMan(R,i,f,s,a,'sit'); return R; }
const STM_VAJCE={ x:449.8, z:-233.4, h:1.7 };      // pred plastikou Zrodenie („vajce“, namestie.js), chrbtom k nej
STO_MIS.push({
  id:'mekac', a:2, c:1, act:'2. kapitola · Riťúlia', name:'Veľké M', ic:'🍟', mk:'H', who:'blaze', pose:'idle', pl:'pešia zóna pri vajci', spot:STM_VAJCE, need:['pivo'], gain:{ eur:900, c:1 }, own:true,
  info:'Niekto chce postaviť mekáč priamo na Ďusovom námestí. Zisti, kto to je, a potom mu to choď vyhovoriť.',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(443.2,-232,-1.4,false); S.flag('peciatka',0); },
      run:async S=>{
        await S.scene(async C=>{
          C.at(STM_VAJCE.x,STM_VAJCE.z,STM_VAJCE.h); const B=C.put('blaze',0,0,[2.4,.3],'idle'); if(!B.held.length) actHold(B,actProp('cup'),-1); C.put('elena',-.3,-1.8,[2.4,.3],'cross'); C.put('hero',2.4,.4,[0,0]);
          C.shot([6.5,6,2.6],[-3,-1.4,1.5],{ p2:[5.2,4.6,2.1], q2:[-6,-2,1.7], t:6, fov:46 }); await C.say('blaze','Pozri sa na toto námestie. Moja cukráreň. Moja vinotéka. Moje holuby.');
          C.auto(); await C.say('blaze','A na úrade leží žiadosť. Niekto mi sem chce postaviť mekáč.',{ to:'hero' });
          await C.say('hero','Jeden už stojí pri Tescu.');
          await C.say('blaze','Pri Tescu ho trpím. Na mojom námestí nie. Kto potom kúpi môj burek?',{ to:'hero', cam:'near' });
          await C.say('elena','Žiadateľ je utajený. Zisti na úrade, kto to je. A potom mu to choď vyhovoriť.',{ to:'hero' });
          await C.say('hero','Slušne?',{ to:'blaze' });
          await C.say('blaze','Slušne. Tak, aby sa mu z toho triasli hranolky.',{ cam:'near' });
        });
        await S.goto({ x:SRM.R.urad.out.x, z:SRM.R.urad.out.z },{ txt:'Vojdi na mestský úrad', sub:'vchod je z námestia', foot:true, r:2.6 }); await stmUrad(S); const R=SRM.on;
        await S.scene(async C=>{
          C.at(R.x,R.z,R.h); C.put('uradnicka',2,4,[-.2,3.8],'cross'); C.put('hero',-.2,3.8,[2,4]); C.auto();
          await C.say('uradnicka','Z archívu sa nevychádza. Do archívu sa ani nevchádza.');
          await C.say('hero','A keby som bol od Ďusa?');
          await C.say('uradnicka','Tak by som vám povedala, že geodet práve odchádza za investorom. Biela Patrícia. Ale ja nič neviem.',{ cam:'near' });
        });
        const I=STO.acts.get('irma'), U=S.act('uradnicka'), p=srmPt(R,4.6,.9); actPut(U,p.x,p.z,R.h+Math.PI); U.mode='idle'; srmNum(R,'013'); stpDing([[880,0,.3,.05],[660,.25,.4,.05]]); S.talk('irma','Trinásť! To som ja!',I); S.talk('uradnicka','Obedná prestávka.',U);
        await S.goto(srmPt(R,-8.6,0),{ txt:'Odíď z úradu', foot:true, r:1.5 }); await srmExit(S);
      } },
    { trip:S=>{ const B=stmAlong(S.path({ x:563, z:-425 },{ x:-146, z:-697 }),4); return { x:B.x, z:B.z, txt:'Choď k Eleninmu autu', sub:'stojí pri ceste za námestím' }; }, at:async S=>{ S.time('day'); const L=STO.d.L=S.path({ x:563, z:-425 },{ x:-146, z:-697 }), B=stmAlong(L,4); S.drive('m5',B.x,B.z,B.h); },
      run:async S=>{
        const L=STO.d.L||S.path({ x:563, z:-425 },{ x:-146, z:-697 }), A=stmAlong(L,48); let end=false; const G=S.car('felicia',A.x,A.z,A.h,{ mode:'path', pts:L.slice(A.i-1), v:11.5, polite:true, color:0xf2f2ee, soft:true, hp:4, mk:'#ffffff', onEnd:()=>{ end=true; }, onHit:()=>S0('Nabúral si geodeta. Teraz už nikam nejde') });
        function S0(w){ stoFail(w); } S.obj('Nenápadne sleduj geodeta','nie bližšie než 15 m, nie ďalej než 160 m'); S.mark(()=>({ x:G.x, z:G.z, y:G.y }),{ arrow:true, top:3 }); S.call('elena','Zober moje auto a drž sa za ním. Keď ťa zbadá, zavolá Dostavbu.');
        let near=0, far=0; const off=S.step(dt=>{ const d=Math.hypot(G.x-car.x,G.z-car.z); near=Math.max(0,near+(d<15? dt : -dt*.6)); far=Math.max(0,far+(d>160? dt : -dt)); const k=Math.max(near/2.6,far/7); S.bar(k<.05? '' : near>.1? 'Všíma si ťa!' : 'Strácaš ho!',1-k); if(near>2.6) stoFail('Geodet si ťa všimol'); else if(far>7) stoFail('Geodet ti zmizol'); });
        await S.until(()=>end); off(); S.bar(0); S.mark(null);
      } },
    { at:async S=>{ S.time('day'); if(!STO.cars.length){ S.drive('m5',-147,-684,-1.57); S.car('felicia',-146,-697,0,{ color:0xf2f2ee, soft:true, hp:99 }); } },
      run:async S=>{
        await S.scene(async C=>{
          C.K.hideCar=true; C.at(-153.5,-700,1.2); C.put('hranolek',0,0,[1.6,.6],'idle'); C.put('geodet',1.8,.7,[0,0],'idle'); const H=C.put('hero',7.5,3.2,[0,0]);
          C.shot([6.5,-4.5,2.3],[0,.4,1.5],{ p2:[4.6,-3.4,1.9], t:7, fov:44 }); await C.say('hranolek','Do jari chcem mať na námestí veľké M. A drive cez fontánu.');
          await C.say('geodet','A čo starý Husorýž?');
          C.auto(); await C.say('hranolek','Za mnou stojí inžinier Odklad a celá Dostavba. A za ním ktosi, kto má pečiatku.',{ to:'geodet' });
          C.go('hero',[[2.6,2.4]],2); await C.until(()=>!H.path); H.h=Math.atan2(STO.acts.get('hranolek').z-H.z,STO.acts.get('hranolek').x-H.x);
          await C.say('hero','Pán investor? Roman Hranolek? Ja som z Riťúlie. Povozím vás.',{ to:'hranolek' });
          await C.say('hranolek','A keď nechcem?',{ to:'hero' });
          await C.say('hero','Potom vás povozím v kufri.',{ to:'hranolek', cam:'near' });
        });
      } },
    { at:async S=>{ S.time('day'); const B=stmAlong(S.path({ x:-146, z:-697 },{ x:563, z:-425 }),70); S.drive('m5',B.x,B.z,B.h); },
      run:async S=>{
        for(const C of STO.cars.slice()) stoCarFree(C); if(!stoInVeh('m5')) await S.goto(()=>stoVehWhere('m5')||{ x:car.x, z:car.z },{ veh:'m5', r:9e3 }); let f=STO.sv.flag.peciatka? 25 : 0, k=0, cd=0; if(f) S.call('hranolek','Volali mi z úradu. Že ma zamietli. Ešte pred zasadnutím!',{ fx:null }); const T=[[8,'hranolek','Ja mám všetky povolenia! Aj na šmýkalku!'],[30,'hranolek','Tu je päťdesiatka! Tu je päťdesiatka!'],[55,'hranolek','Mám ženu a deti! Mám franšízu!'],[80,'hranolek','Dobre, dobre! Bez drivu! Len malé m!']];
        S.obj('Povoz investora tak, aby si to rozmyslel','rýchlosť, šmyky, skoky a tesné obiehanie zvyšujú strach'); S.care('Auto',100,'Auto je na šrot a investor v nemocnici',.45); S.timer(170,'Hranolek si zvykol. Už sa ti len smeje'); S.mark(null);
        const off=S.step(dt=>{ const v=Math.hypot(car.vx,car.vz), sl=Math.abs(-car.vx*Math.sin(car.h)+car.vz*Math.cos(car.h)); let a=v>16? (v-16)*.2 : v<9? -2.4 : 0; if(sl>3.2 && v>7) a+=3.6; if(car.air) a+=13; cd-=dt;
          if(cd<=0 && v>14) for(const o of TRAFFIC.cars) if(o.active && !o.sto){ const d=Math.hypot(o.x-car.x,o.z-car.z); if(d<3.6 && !o.kn){ f+=7; cd=1.6; showMsg('Tesne! Strach +7',900); break; } }
          f=Math.max(0,Math.min(100,f+a*dt)); S.bar('Hranolekov strach',f/100,'#ff7a3c'); if(k<T.length && f>=T[k][0]) S.call(T[k][1],T[k++][2],{ fx:null }); });
        await S.until(()=>f>=100); off(); S.bar(0); S.timer(0); S.care(0); S.obj('Zastav, kým mu nepríde zle'); await S.until(()=>Math.hypot(car.vx,car.vz)<1.2);
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); const o=stmSide(car); C.put('hranolek',.3,o*3,[.3,o*6],'kneel'); C.put('hero',-1.3,o*2.6,[.3,o*3]);
          C.shot([4.5,o*7,2],[0,o*2.5,.9],{ p2:[3.4,o*6,1.7], t:5 }); await C.say('hranolek','Nebude mekáč. Nebude ani kapučíno. Podpíšem, čo chcete.');
          C.auto(); await C.say('hero','Kto vám na to dal peniaze?');
          await C.say('hranolek','Cyperská schránka.');
          await C.say('hero','Čo? Kto za ňou stojí?',{ cam:'near' });
          await C.say('hranolek','Čo ja viem? Domysli si.',{ cam:'near' });
          stmRing(); await C.wait(1); await C.say('blaze','Počul som dobré správy. Máš u mňa burek. Doživotne.',{ off:true });
        });
      } }
  ] });
// Cudzia vojna: trasa od Deska baru popri osade (osada je na 12. kilometri) a tri autá Valibukových chlapov; nac = poradie auta, tough = počas pretekov im nárazy neuberajú
function stmOsadaL(S){ return STO.d.osL||(STO.d.osL=S.path({ x:-335.8, z:-270 },{ x:-6100, z:-11235 })); }
// vpredu ide biely Hummer s orlom, ktorý inak parkuje pred Deska barom – ten zaparkovaný sa na čas misie odloží (vráti ho stoClean)
function stmDiler(S){ const A=S.act('diler'); pkdClear(PRV.x,PRV.z,4); actPut(A,PRV.x,PRV.z,PRV.h,PRV.y); A.mode='idle'; A.look=car; return A; }
function stmOsadaCars(S, P, L, o){ const H=TRAFFIC.cars.find(C=>C.park && C.hummer); if(H && !STO.barH){ STO.barH={ C:H, x:H.x, z:H.z }; H.x=H.z=-9e4; H.kn=null; H.g.position.set(-9e4,0,-9e4); H.g.visible=false; }
  ['felicia','p307','hummer'].forEach((k,i)=>S.car(k,P[i][0],P[i][1],P[i][2],Object.assign({ mode:'path', pts:L, v:27+i*1.5, near:45, hp:8, soft:true, tough:true, near2:true, nac:i, color:[0x2f3b24,0x17181a,0xffffff][i] },o))); }
// koľko metrov trasy ostáva vozidlu C (C.pi = úsek, na ktorom je; hľadá sa len dopredu, mimo trasy odznova)
function stmTrack(L){
  const R=[0]; for(let i=L.length-1;i>0;i--) R.unshift(R[0]+Math.hypot(L[i].x-L[i-1].x,L[i].z-L[i-1].z)); const find=(C,a,b)=>{ let q=null; for(let k=a;k<Math.min(b,L.length-1);k++){ const c=segClosest(C.x,C.z,L[k].x,L[k].z,L[k+1].x,L[k+1].z); if(!q || c.d<q.d) q={ d:c.d, k, t:c.t }; } return q; };
  return { len:R[0], left:C=>{ let q=find(C,Math.max(0,(C.tk||0)-3),(C.tk||0)+14); if(!q || q.d>45) q=find(C,0,1e9); C.tk=q.k; return R[q.k]+(R[q.k+1]-R[q.k])*q.t; } };
}
// osada: rad domov vľavo od hlavnej cesty; stmOsadaM = na ktorom metri trasy je jej stred
const STM_OSADA={ x:-4978.5, z:-9698.8 };
function stmOsadaM(L){ if(STO.d.osM) return STO.d.osM; let m=0, b=null; for(let i=1;i<L.length;i++){ const d=Math.hypot(L[i].x-L[i-1].x,L[i].z-L[i-1].z), q=segClosest(STM_OSADA.x,STM_OSADA.z,L[i-1].x,L[i-1].z,L[i].x,L[i].z); if(!b || q.d<b.d) b={ d:q.d, m:m+d*q.t }; m+=d; } return STO.d.osM=b.m; }
function stmOsadaLook(i){ const o=pedRom(i%2===1,false); o.skin=[0xa8744c,0xb07c52,0x9a6844,0xc08a60][i%4]; o.hair=ROM_HAIR[i%ROM_HAIR.length]; return o; }
// obyvatelia pred domami: [metre od stredu osady, metre vľavo od osi cesty, póza]; prvý je Gejza
function stmOsadaMen(S, L, M){
  return [[3,10,'hips'],[6,11,'idle'],[-62,10,'idle'],[-59.6,11.2,'cross'],[-26,10,'smoke'],[-23.6,11.4,'hips'],[-21.5,9.8,'idle'],[31,10,'cross'],[33.4,11.2,'idle'],[60,10.5,'phone'],[63,11.5,'hips']].map(([m,k,mode],i)=>{
    const B=stmAlong(L,M+m), q=stmFree(B.x+Math.sin(B.h)*k,B.z-Math.cos(B.h)*k), A= i? S.man(stmOsadaLook(i),q.x,q.z,B.h+(i%2? 1.4 : -1.7),mode) : S.act('gejza'); if(!i) actPut(A,q.x,q.z,B.h+1.2); A.mode=mode; A.hB=B.h; A.tF=.15+(m+62)/30+Math.random()*.5; return A; });
}
// útek od cesty za domy: zo smerov, v ktorých nestojí stena, ten najviac od cesty
function stmOsadaFlee(A){
  let b=null; for(let k=0;k<=12;k++) for(const e of [1,-1]){ const a=A.hB-Math.PI/2+e*k*.1, c=Math.cos(a), n=Math.sin(a); let d=0; while(d<46 && ![-.8,0,.8].some(w=>inBuilding(A.x+c*(d+1.5)-n*w,A.z+n*(d+1.5)+c*w))) d++; const v=d*Math.cos(k*.1); if(!b || v>b.v+.5) b={ v, x:A.x+c*(d-1), z:A.z+n*(d-1) }; }
  A.over=null; A.tel=null; actGo(A,[{ x:b.x, z:b.z }],5.2+Math.random()*1.3,A=>{ A.h+=Math.PI; }); A.path.end='kneel';
}
/* Jeden výstrel z okna vozidla V doľava: do striech, komínov, stromov a snehu. Strelci sú neschopní – smer, v ktorom by guľka prešla pri človeku alebo vozidle, sa zahodí. */
function stmOsadaShot(V, men){
  const lx=Math.sin(V.h), lz=-Math.cos(V.h), x=V.x+lx*1.4, z=V.z+lz*1.4, y=V.y+1.4, all=men.concat({ x:car.x, z:car.z, y:car.y },STO.cars).filter(o=>Math.hypot(o.x-V.x,o.z-V.z)>.5);
  for(let n=0;n<8;n++){ const a=Math.atan2(lz,lx)+(Math.random()-.5)*1.5, c=Math.cos(a), s=Math.sin(a), high=Math.random()<.6, D= high? 24 : 6+Math.random()*9, gy=groundH(x+c*D,z+s*D), k=(high? gy+6+Math.random()*7-y : gy-y)/D;
    if(all.some(o=>{ const t=(o.x-x)*c+(o.z-z)*s, w=Math.abs((o.z-z)*c-(o.x-x)*s); return t>-1 && w<2.4 && t<(high? 90 : D+3) && y+k*t<o.y+3; })) continue;
    armsFire({ x, y, z, d:new THREE.Vector3(c,k,s), v:200, dmg:1, own:'enemy', life:1, col:0xfff0b0, len:14, safe:.004, who:'Valibukovi chlapi' }).car=0; armsSound('rifle',x,z,.8); armsFlash(x,y,z,.7,.05); return true; }
  return false;
}
STO_MIS.push({
  id:'osada', a:2, c:1, act:'2. kapitola · Riťúlia', name:'Cudzia vojna', ic:'✊', mk:'V', who:'valibuk', pose:'cross', pl:'Deska bar', spot:{ x:-342.9, z:-279.6, h:.5 }, need:['pivo'], gain:{ eur:300, c:1 }, own:true,
  tip:'💊 Díler v altánku v parku ti odteraz predá pervitín · ďalšie misie sú na mape',
  info:'Valibukovi chlapi idú do osady a Beťár má len šoférovať. Niečo na tom nesedí.',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(-335.5,-284,2.6,false); },
      run:async S=>{
        await S.scene(async C=>{
          C.at(-339.5,-281.5,-.49); C.put('valibuk',0,0,[2.2,.4],'hips'); C.put('hero',2.3,.6,[0,.2]); C.put(stoMan(STO_LOOKS.nac(1),0,0,0),-1.6,1.5,[2,.6],'cross'); C.put(stoMan(STO_LOOKS.nac(2),0,0,0),-.9,2.9,[2,.6],'smoke');
          C.auto(); await C.say('valibuk','Ideme do osady. Tri autá a jedna výchovná lekcia.');
          await C.say('hero','Koho ideš vychovávať? Poznáš tam vôbec niekoho?');
          await C.say('valibuk','Nie. Preto tam ideme!',{ cam:'near' });
          await C.say('valibuk','Najprv nám ale zbehni po pipás. Díler stojí v parku v altánku. Tu máš stovku, vezmi pumpu.',{ to:'hero' });
          await C.say('hero','Pervitín? Veď ste za tradičné hodnoty.');
          await C.say('valibuk','To je tradičné. Už od vojny!',{ cam:'near' });
        }); stmDiler(S);
      } },
    { trip:{ x:270.1, z:42.1, r:6, txt:'Kúp v parku pumpu pervitínu za 100 €', sub:'díler stojí v altánku' }, at:async S=>{ S.time('day'); S.foot(PRV.x+Math.cos(PRV.h)*3,PRV.z+Math.sin(PRV.h)*3,PRV.h+Math.PI,false); },
      run:async S=>{
        const A=stmDiler(S);
        await S.scene(async C=>{
          C.at(PRV.x,PRV.z,PRV.h); C.put('diler',0,0,[2,0]); actPut(A,PRV.x,PRV.z,PRV.h,PRV.y); C.put('hero',1.7,.2,[0,0]);
          C.auto(); await C.say('hero','Pumpu za stovku. Pre vlastencov.');
          await C.say('diler','Zase oni? Minulý týždeň kričali, že ma vyženú z mesta.');
          await C.say('hero','A potom?');
          await C.say('diler','Potom si nakúpili do zásoby.',{ cam:'near' });
        }); showMsg('💊 Máš pumpu za 100 €',2200);
      } },
    { trip:{ x:-335.5, z:-284, txt:'Vráť sa k Deska baru', sub:'Valibuk a chlapi čakajú' }, at:async S=>{ S.time('day'); S.foot(-335.5,-284,2.6,false); },
      run:async S=>{
        for(const A of STO.men.slice()) if(!A.id) stoManFree(A);      // tí spred cesty do parku tu ešte stoja
        await S.scene(async C=>{
          C.at(-339.5,-281.5,-.49); C.put('valibuk',0,0,[2.2,.4],'hips'); C.put('hero',2.3,.6,[0,.2]); C.put(stoMan(STO_LOOKS.nac(1),0,0,0),-1.6,1.5,[2,.6],'cross'); C.put(stoMan(STO_LOOKS.nac(2),0,0,0),-.9,2.9,[2,.6],'smoke');
          C.auto(); await C.say('hero','Pumpa za stovku. Vyjde na štyroch šoférov.');
          await C.say('valibuk','Tak šup. Aj ty!',{ to:'hero' });
          await C.say('hero','Ja šoférujem.');
          await C.say('valibuk','Práve preto!',{ cam:'near' });
          await C.say('valibuk','Ja idem s tebou. Ty len šoféruj.',{ to:'hero' });
          await C.say('valibuk','Dáme si preteky. Posledný je homoš!',{ to:'hero' });
          await C.say('hero','To smrdí prúserom.',{ vo:true });
        });
      } },
    { cut:true, at:async S=>{ S.time('day'); const L=stmOsadaL(S), q=(m,k)=>{ const B=stmAlong(L,m); return [B.x+Math.sin(B.h)*k,B.z-Math.cos(B.h)*k,B.h]; }; stmOsadaCars(S,[q(48,0),q(48,3.3),q(38,0)],L,{ stop:true }); S.drive('hummer',...q(38,3.3)); },
      run:async S=>{      // preteky od Deska baru; končia sa 450 m pred osadou
        const L=stmOsadaL(S), T=stmTrack(L), M=stmOsadaM(L)-450, F=T.len-M, me={ x:car.x, z:car.z, pi:0 }, cars=STO.cars.filter(C=>C.sto && C.sto.nac!==undefined), x0=car.x, z0=car.z, h0=car.h; let go=false, end=false, hi=0, my=T.len; if(!prvHave()) prvAdd(1);
        S.obj('Preteky do osady','priprav sa · F = pervitín'); S.mark(()=>stmAlong(L,M),{ r:10, veh:'hummer' });
        const off=S.step(dt=>{
          if(!go){ if(stoInVeh('hummer')){ car.x=x0; car.z=z0; car.h=h0; car.vx=car.vz=0; } return; }
          me.x=car.x; me.z=car.z; my=T.left(me); hi-=dt; let pos=1;
          for(const C of cars){ const s=C.sto, r=T.left(C), lag=r-my; if(r<my) pos++;
            s.v=(27+s.nac*1.5)*(lag>60? 1.3 : 1)*(hi>0? 1.4 : 1); if(C.v>8 && !C.kn) C.h+=Math.sin(STO.t*2.6+s.nac*2.1)*.3*dt;      // nafetovaní: rýchlejší a kľučkujú
            s.stop=r<F-40 && my>F+300;                                   // kto príde k osade prvý, počká na hráča
            if(lag>420 && Math.hypot(C.x-car.x,C.z-car.z)>300){ const B=stmAlong(L,T.len-my-260); Object.assign(C,{ x:B.x, z:B.z, h:B.h, y:stoSpotY(B.x,B.z), v:24, kn:null, pi:0, revT:0, stuckT:0 }); s.near2=true; } }      // zaseknuté auto dobehne mimo dohľadu
          STO.sub='si '+pos+'. zo 4 · '+stoKm(Math.max(0,my-F)); end=my<F;
        });
        for(const t of ['3','2','1']){ showMsg(t,800); raceBeep(520,.12); await S.wait(1); } showMsg('ŠTART!',900); raceBeep(1040,.35); go=true; hi=PRV.DUR; for(const C of cars) C.sto.stop=false;      // súperi sú nafetovaní hneď, hráč si dávku zoberie sám (F)
        S.until(()=>PRV.t>0).then(()=>S.wait(2)).then(()=>{ S.call('hero','Prečo má tá cesta štyri kraje?',{ fx:null }); S.call('valibuk','Drž sa toho prostredného!',{ fx:null }); }).catch(()=>{});
        await S.until(()=>end); off(); S.mark(null);
      } },
    { at:async S=>{ S.time('day'); const L=stmOsadaL(S), M=stmOsadaM(L)-450, q=m=>{ const B=stmAlong(L,M+m); return [B.x,B.z,B.h]; }; stmOsadaCars(S,[26,50,74].map(q),L,{ v0:4 }); S.drive('hummer',...q(0)); },
      run:async S=>{      // prejazd popri domoch: strieľajú národniari z okien, hráč len šoféruje; nikoho netrafia
        const L=stmOsadaL(S), T=stmTrack(L), M=stmOsadaM(L), me={ x:car.x, z:car.z }, cars=STO.cars.filter(C=>C.sto && C.sto.nac!==undefined), men=stmOsadaMen(S,L,M), at=C=>T.len-T.left(C), gun=new Map(); let hot=0, my=0;
        for(const C of cars){ const i=C.sto.nac; Object.assign(C.sto,{ v:13, near:30, polite:true, stop:false, near2:true, pts:[...L.slice(0,stmAlong(L,M+335+i*13).i),stmAlong(L,M+335+i*13)] }); }
        S.obj('Drž sa v kolóne','ty len šoféruješ'); S.mark(()=>stmAlong(L,M+300),{ r:12, veh:'hummer' });
        const off=S.step(dt=>{ me.x=car.x; me.z=car.z; my=at(me); if(hot) hot+=dt;
          for(const V of [...cars,car]){ const p= V===car? my : at(V), s=V.sto; if(s){ s.v= p>M-130 && p<M+130? 7.5 : 13; s.stop=p>M-70 && p<M && my<M-130; }      // kolóna spomalí a pred osadou počká na hráča
            if((!hot && my<M-88) || p<M-105 || p>M+105 || Math.abs(my-M)>260 || (V===car && !stoInVeh('hummer'))) continue;
            const G=gun.get(V)||{ t:Math.random()*.5, n:4 }; gun.set(V,G); G.t-=dt; if(G.t>0) continue; if(stmOsadaShot(V,men) && !hot) hot=.01; G.n--; G.t= G.n>0? .13 : .7+Math.random()*.9; if(G.n<=0) G.n=3+(Math.random()*4|0); } });
        await S.wait(1.5); S.call('valibuk','Spomaľ. A okná dole!',{ fx:null }); S.call('hero','Načo okná dole? Máš tu klímu.',{ fx:null });
        await S.until(()=>hot>0 || my>M+110); men.forEach(A=>stoUntil(()=>hot>A.tF || my>M+110).then(()=>stmOsadaFlee(A)).catch(()=>{}));
        STO.cq.length=0; S.talk('gejza','Utekajte! Všetci za domy!',men[0]); S.call('hero','Čo robíte?! Veď tam sú ľudia!',{ fx:null }); S.call('valibuk','Ty len šoféruj!',{ fx:null });
        await S.until(()=>{ const d=Math.hypot(car.x-STM_OSADA.x,car.z-STM_OSADA.z); STO.obj= my>M+110? 'Zastav za osadou' : 'Drž sa v kolóne'; STO.sub= d>900? 'vráť sa ku kolóne' : 'ty len šoféruješ'; return my>M+280 && d<420 && stoInVeh('hummer') && Math.hypot(car.vx,car.vz)<1.5; });
        off(); S.mark(null); S.obj('Čo to malo byť?','');
        S.call('valibuk','Trafili sme niečo?',{ fx:null }); S.call('hero','Komín. A dva razy oblohu.',{ fx:null }); S.call('valibuk','To bolo varovanie.',{ fx:null }); await S.call('hero','Vystúp si. Domov ideš s nimi.',{ fx:null });
        const V=S.act('valibuk'), rx=-Math.sin(car.h), rz=Math.cos(car.h), N=stmNearCar(); actPut(V,car.x+rx*2.1,car.z+rz*2.1,car.h); actGo(V,[{ x:N.x+rx*2, z:N.z+rz*2 }],4.6,()=>{ stoManFree(V); for(const C of cars) if(C.sto) Object.assign(C.sto,{ mode:'path', pts:L, v:24, near:0, polite:false, stop:false, near2:true, onEnd:null }); });
        S.step(()=>{ for(const C of cars) if(C.sto && Math.hypot(C.x-car.x,C.z-car.z)>320) stoCarFree(C); });
      } },
    { trip:{ x:-4955, z:-9702, txt:'Vráť sa do osady', sub:'zisti, či je niekto ranený' }, at:async S=>{ S.time('day'); S.foot(-4955,-9702,2.8,false); },
      run:async S=>{
        for(const A of STO.men.slice()) if(A.hB!==undefined || A===S.act('gejza')) stoManFree(A);
        await S.scene(async C=>{
          C.at(-4957.5,-9702.6,-2.79); C.put('gejza',0,0,[2.2,.3],'cross'); C.put('hero',2.3,.4,[0,0]); [[-1.7,1.6,'hips'],[-2,-1.2,'cross'],[-2.9,.3,'idle']].forEach(([f,k,m],i)=>C.put(stoMan(stmOsadaLook(i+1),0,0,0),f,k,[2,.4],m));
          C.shot([-7,5,3],[6,0,1.4],{ p2:[-5,3.6,2.2], t:6, fov:46 }); await C.say('gejza','Teba poznám. Stál si na stanici a smial si sa na našom gauči.');
          C.auto(); await C.say('hero','Dorazil?');
          await C.say('gejza','Dorazil. Aj s autobusom.',{ cam:'near' });
          await C.say('gejza','A dnes si šoféroval ten Hummer.');
          await C.say('hero','Šoféroval. O zbraniach mi nikto nepovedal. Je niekto ranený?');
          await C.say('gejza','Nikto. Štyri autá, dvesto nábojov a trafili komín.',{ cam:'near' });
          await C.say('hero','Volá sa Valibuk. Keď sa sem bude chystať znova, dám ti vedieť skôr, než naštartuje.');
          await C.say('gejza','Ty jediný si sa vrátil. To si budeme pamätať.');
          await C.say('gejza','Ráno tu bol pán v obleku a dával šoférom obálky. Mám ho na fotke.');
          await C.say('hero','To nie je Ďusov človek. Na saku má odznak. Dve písmená.');
          await C.say('gejza','A, D.',{ cam:'near' });
          stmRing(); await C.wait(1); await C.say('elena','Strýko o tom vedel. Ja nie. Ľudí z osady do toho ťahať nebudeme. Máš to u mňa.',{ off:true });
        });
      } }
  ] });
STO_MIS.push({
  id:'zatva', a:2, c:1, act:'2. kapitola · Riťúlia', name:'Žatva na námestí', ic:'🌾', mk:'V', who:'valibuk', pose:'hips', pl:'Hviezdoslavova ulica', spot:{ x:98, z:-664, h:-.9 }, need:['mekac','osada'], gain:{ eur:700, c:1 }, own:true,
  info:'Na námestí sa protestuje proti Ďusovi aj primátorovi. Valibuk má kombajn a zlý nápad. Pódium áno, ľudí nie.',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(99.6,-665.4,2.2,false); S.park('combine',105,-670,.42,{ lock:true }); },
      run:async S=>{
        await S.scene(async C=>{
          C.at(98,-664,-.93); C.put('valibuk',0,0,[2.2,.3],'hips'); C.put('hero',2.3,.4,[0,0]);
          C.shot([-7,5.5,2.4],[8,2,1.9],{ p2:[-5,4.6,2], t:6, fov:48 }); await C.say('valibuk','Na námestí zase protestujú. Proti Ďusovi, proti primátorovi, proti všetkému.');
          C.auto(); await C.say('valibuk','Tu máš kombajn. Choď a zomeľ ich!');
          await C.say('hero','Pódium zomeliem. Ľudí nie.',{ cam:'near' });
          await C.say('valibuk','Aj reproduktory. Kto nemá do čoho kričať, ide domov.');
          await C.wait(.6); await C.say('nevolnik','Tu Nevoľník. Moje hliadky majú teraz obed. Trvá presne štyri minúty.',{ off:true });
        });
      } },
    { trip:{ veh:'combine', txt:'Nastúp do kombajnu', sub:'E = nasadnúť' }, at:async S=>{ S.time('day'); S.drive('combine',105,-670,.42); },
      run:async S=>{
        S.hideProtest(); const G=stmRally(S); S.timer(240,'Hliadky sa vrátili z obeda'); S.obj('Znič pódium a štyri reproduktory','ľudí nechaj ujsť – traja zranení a končíš');
        S.mark(()=>G.next(),{ arrow:true, top:4.5 }); await S.until(()=>{ STO.sub='zostáva '+G.left()+' · zranení '+G.hurt+'/3'; if(G.hurt>=3) stoFail('Takto to nebolo dohodnuté. Zranil si ľudí'); return !G.left(); }); S.mark(null); S.timer(0); await S.wait(1.6);
        await S.scene(async C=>{
          const p=stmFree(car.x+Math.cos(car.h+2)*6,car.z+Math.sin(car.h+2)*6); C.at(p.x,p.z,car.h+2); const Z=C.put('zuza',4.5,.3,[0,0]); actHold(Z,actProp('phone'),-1); C.put('hero',0,0,[2,0]); C.go('zuza',[[1.9,.2]],1.6,'idle');
          C.shot([-3.4,-2.6,1.9],[2.4,.3,1.4],{ t:5 }); await C.say('zuza','Krásna žatva. Úroda: jedno pódium, štyri reproduktory a vaša tvár na štyridsiatich mobiloch.');
          C.auto(); await C.say('hero','A vy ste kto?');
          await C.say('zuza','Zuza Tlačová, Tekovské noviny nahlas. Deväťdesiatštyri percent mestských zákaziek vyhrala Riťúlia.');
          await C.say('hero','A zvyšných šesť?');
          await C.say('zuza','Tie nikto nevypísal.',{ cam:'near' });
          await C.say('hero','Prečo to hovoríte mne?');
          await C.say('zuza','Lebo ste dnes prvý, kto ľuďom uhýbal. Ozvem sa.');
        });
      } }
  ] });
// strana auta, na ktorej je voľno (1 = vpravo, −1 = vľavo) – kam v scéne vystúpiť
function stmSide(c){ for(const s of [1,-1]){ let ok=true; for(const r of [2.6,3.6,6]) if(inBuilding(c.x-Math.sin(c.h)*r*s,c.z+Math.cos(c.h)*r*s)) ok=false; if(ok) return s; } return 1; }
function stmFree(x,z){ if(!inBuilding(x,z)) return { x, z }; for(let r=3;r<30;r+=3) for(let a=0;a<6.28;a+=.6){ const X=x+Math.cos(a)*r, Z=z+Math.sin(a)*r; if(!inBuilding(X,Z)) return { x:X, z:Z }; } return { x, z }; }
// najbližšie ešte idúce auto príbehu
function stmNearCar(){ let b=null, bd=1e9; for(const C of STO.cars) if(C.active && C.sto && !C.sto.dead){ const d=Math.hypot(C.x-car.x,C.z-car.z); if(d<bd){ bd=d; b=C; } } return b? { x:b.x, z:b.z, y:b.y } : { x:car.x, z:car.z }; }
/* Protest v misii Žatva: vlastné pódium, štyri reproduktorové veže a vymyslení ľudia bez mien. Kombajn (alebo iné vozidlo) rekvizity rozbije,
   ľudia pred ním utekajú; koho predsa zachytí, ten sa počíta ako zranený. */
function stmRally(S){
  const cx=499.5, cz=-422.5, T=[], wood=0x8a6a44, dk=0x1e2126, B=stoBoxMesh, R={ hurt:0, left:()=>T.filter(t=>!t.dead).length, next:()=>{ let b=null, bd=1e9; for(const t of T) if(!t.dead){ const d=Math.hypot(t.x-car.x,t.z-car.z); if(d<bd){ bd=d; b=t; } } return b||{ x:cx, z:cz }; } };
  const add=(g,x,z,h,hl,hw,ht)=>{ const b=stoProp(g,x,z,h,{ hl, hw, ht }); T.push(Object.assign(b,{ dead:false, r:Math.max(hl,hw) })); };
  const st=new THREE.Group(); st.add(B(8,.9,4.6,wood,0,.45,0)); for(const x of [-3.9,3.9]) st.add(B(.22,4.4,.22,dk,x,2.6,-2.1)); st.add(B(8,.25,.25,dk,0,4.8,-2.1)); const bn=new THREE.Mesh(new THREE.PlaneGeometry(7.4,2.2),new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(texCanvas(512,152,(g,w,h)=>{ g.fillStyle='#f4f1e6'; g.fillRect(0,0,w,h); g.fillStyle='#20242c'; g.textAlign='center'; g.textBaseline='middle'; g.font='900 54px Segoe UI, Arial, sans-serif'; g.fillText('KDE SÚ NAŠE',w/2,h*.31,w*.94); g.fillStyle='#b4232c'; g.fillText('PENIAZE?',w/2,h*.72,w*.9); })), side:THREE.FrontSide })); bn.position.set(0,3.4,-1.96); st.add(bn); const b2=bn.clone(); b2.rotation.y=Math.PI; b2.position.z=-2.24; st.add(b2); st.add(B(.5,1.05,.4,0x6a4a2a,1.6,1.4,.8));
  const h0=0; add(st,cx,cz,h0,2.4,4.1,4.6); for(const [u,v] of [[9,-8],[9,8],[21,-9],[21,9]]){ const g=new THREE.Group(); g.add(B(1.5,.5,1.2,dk,0,.25,0)); for(let k=0;k<3;k++){ g.add(B(1.2,.95,.9,0x2a2d33,0,1+k*1,0)); g.add(B(.7,.7,.05,0x0c0d10,0,1+k*1,.47)); } add(g,cx+Math.cos(h0)*u-Math.sin(h0)*v,cz+Math.sin(h0)*u+Math.cos(h0)*v,h0+Math.PI,.75,.8,3.6); }
  const P=[]; for(let i=0;i<22;i++){ const u=6+Math.random()*13, v=(Math.random()-.5)*15, x=cx+Math.cos(h0)*u-Math.sin(h0)*v, z=cz+Math.sin(h0)*u+Math.cos(h0)*v; if(inBuilding(x,z)) continue; const A=S.man(STO_LOOKS.cit(i+(Math.random()*7|0)),x,z,Math.atan2(cz-z,cx-x),i%5===0? 'handsup' : 'idle'); if(i%3===0) A.talk=999; P.push(A); }
  S.step(dt=>{
    const v=Math.hypot(car.vx,car.vz), hl=CAR_HL, fx=Math.cos(car.h), fz=Math.sin(car.h);
    for(const t of T) if(!t.dead){ const dx=t.x-car.x, dz=t.z-car.z, al=dx*fx+dz*fz, la=Math.abs(-dx*fz+dz*fx); if(Math.abs(al)<hl+t.r+.5 && la<CAR_HW+t.r+.3 && v>.8){ t.dead=true; t.off=true; t.g.visible=false; thud(1); look.shake=Math.max(look.shake||0,.45); for(let k=0;k<16;k++) armsPuff(t.x+(Math.random()-.5)*t.r*2,groundH(t.x,t.z)+.4+Math.random()*2.6,t.z+(Math.random()-.5)*t.r*2,k%2? 0x8a6a44 : 0x4a4d52,.35,1.6,1.1,1.2,.8); showMsg(R.left()? 'Hotovo! Zostáva '+R.left() : 'Žatva je hotová!',1300); } }
    for(const A of P){ if(A.down) continue; const dx=A.x-car.x, dz=A.z-car.z, d=Math.hypot(dx,dz); if(!FOOT.on && v>1.6 && Math.abs(dx*fx+dz*fz)<hl+.35 && Math.abs(-dx*fz+dz*fx)<CAR_HW+.3){ A.down=true; A.path=null; A.talk=0; A.mode='lie'; R.hurt++; showMsg('Pozor, ľudia! Zranení '+R.hurt+'/3',1500); thud(.6); continue; }
      if(!A.run && d<30 && v>1){ A.run=true; A.talk=0; const a=Math.atan2(dz,dx)+(Math.random()-.5)*.9; actGo(A,[{ x:A.x+Math.cos(a)*24, z:A.z+Math.sin(a)*24 },{ x:A.x+Math.cos(a)*62, z:A.z+Math.sin(a)*62 }],4.6+Math.random()*1.2,()=>{ A.g.visible=false; A.down=true; }); } } });
  return R;
}
// stopa hráča: bod m metrov za ním – tam sa objavujú prenasledovatelia, aby nevyskočili pred očami
function stmTrail(S){
  const L=[{ x:car.x, z:car.z }]; S.step(()=>{ const l=L[L.length-1]; if(Math.hypot(car.x-l.x,car.z-l.z)>6) L.push({ x:car.x, z:car.z }); if(L.length>90) L.shift(); });
  return m=>{ let x=car.x, z=car.z, s=0; for(let i=L.length-1;i>=0;i--){ const p=L[i], d=Math.hypot(p.x-x,p.z-z); s+=d; if(s>=m || i===0) return { x:p.x, z:p.z, h:d>.1? Math.atan2(z-p.z,x-p.x) : car.h, m:s }; x=p.x; z=p.z; } return { x, z, h:car.h, m:0 }; };
}
// bubon s medeným káblom: drevené čelá a medené vinutie
function stmDrum(r){
  const g=new THREE.Group(), w=new THREE.MeshLambertMaterial({ color:0x9a7444 }), c=new THREE.MeshLambertMaterial({ color:0xc8702e }), cy=new THREE.Mesh(new THREE.CylinderGeometry(r*.74,r*.74,1,20),c); cy.rotation.z=Math.PI/2; cy.position.y=r; g.add(cy);
  for(const x of [-.54,.54]){ const d=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.1,20),w); d.rotation.z=Math.PI/2; d.position.set(x,r,0); d.castShadow=!IS_TOUCH; g.add(d); } return g;
}

/* ================= 2. KAPITOLA – DOSTAVBA ================= */
const STM_DOST={ x:-514, z:517.5, h:.35 }, STM_DOST_O=[-514,517.5,2.69];       // parkovisko pred stanicou: miesto kontaktu a počiatok scény (stanica v pozadí)
STO_MIS.push({
  id:'med', a:2, d:1, act:'2. kapitola · Dostavba', name:'Nachtrag', ic:'🧵', mk:'M', who:'magda', pose:'cross', pl:'parkovisko pri stanici', spot:STM_DOST, need:['limo'], gain:{ eur:800, d:1, arm:'smg' }, own:true,
  info:'Majiteľ limuzíny je manažér dostavby v Mochovciach. Namiesto trestného oznámenia ponúka prácu: niekto mu ukradol medený kábel.<br><br>⚖️ Pridáš sa k tomu, u koho prvého spravíš všetky misie: k Riťúlii alebo k Dostavbe.',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(-511.9,516.3,2.69,false); },
      run:async S=>{ await S.scene(async C=>{
        C.at(...STM_DOST_O); C.put('odklad',0,-1.1,[-2.2,.2],'idle'); C.put('magda',.2,1.1,[-2.2,.2],'cross'); C.put('hero',-2.3,.2,[0,0]);
        C.shot([-6.5,5.5,2.5],[0,0,1.2],{ p2:[-5,4,2], t:6, fov:46 }); await C.say('odklad','Pán Beťár. Limuzínu vám odpúšťam. Aj tak bola na firmu.');
        C.auto(); await C.say('odklad','Riadim dostavbu tretieho a štvrtého bloku. Štvrtý je hotový na deväťdesiatdeväť percent.');
        await C.say('hero','To bol aj vlani.');
        await C.say('odklad','Áno. Je to stabilný projekt.',{ cam:'near' });
        await C.say('magda','V noci nám zmizli bubny s medeným káblom. Stoja v družstve za Hronom. Priveďte ich späť.');
        await C.say('hero','Prečo nezavoláte políciu?');
        await C.say('magda','Volali sme. Náčelník Nevoľník sa spýtal, koľko z nich má nájsť.',{ cam:'near' });
      }); } },
    { trip:{ x:-7497, z:-3322, txt:'Choď do družstva za Hronom', sub:'bubny s meďou stráži sedem chlapov' }, at:async S=>{ S.time('dusk'); S.foot(-7497,-3322,2.9,false); S.weapon('smg'); S.park('truck',-7580,-3342,1.17,{ lock:true }); },
      run:async S=>{
        S.weapon('smg'); for(const [x,z,r,h] of [[-7594,-3346,1.05,.4],[-7597,-3351,1.05,.9],[-7591,-3338,.85,1.6],[-7571,-3312,1.05,.2],[-7576,-3317,.85,1.2]]) S.prop(stmDrum(r),x,z,h,{ hl:r, hw:.6, ht:r*2 });
        [[-7566,-3310,.15],[-7555,-3314,.1],[-7575,-3330,1.2],[-7591,-3343,1.1],[-7598,-3364,1.1],[-7600,-3394,1.2],[-7551,-3349,1.2]].forEach(([x,z,h],i)=>{ const p=stmFree(x,z); S.foe(p.x,p.z,h,{ w:i%3===2? 'smg' : 'gun', guard:i%2===0, see:26, call:15, who:'zlodej medi' }); });
        S.call('magda','Sú tam siedmi. Faktúru za nábojnice mi, prosím, nezabudnite.');
        await S.clear('Vyčisti dvor družstva'); const L=STO.park.find(p=>p.key==='truck'); L.lock=false;
        await S.goto(()=>L.on? L : { x:car.x, z:car.z },{ txt:'Nastúp do ťahača s meďou', veh:'truck', r:9e3 });
      } },
    { at:async S=>{ S.time('dusk'); S.drive('truck',-7580,-3342,1.17); },
      run:async S=>{
        const B=stmTrail(S); S.obj('Odvez meď do Mochoviec','bráni sa najlepšie plynom · prenasledovateľov zatlač do priekopy'); S.mark({ x:-10787,z:-4428 },{ r:10 }); let n=0, t=0;
        S.step(dt=>{ t+=dt; const al=STO.cars.filter(C=>C.active && C.sto && !C.sto.dead && C.sto.mode==='chase').length; const q=B(105); if(n<4 && al<2 && q.m>95 && t>7){ t=0; const k=n++; S.car(['e46','felicia','p307','e46'][k],q.x,q.z,q.h,{ mode:'chase', v:25, v0:15, hp:13, side:k%2? 1 : -1, gap:7, gun:{ dmg:.45, range:42, rate:3.2 }, color:[0x1a1b1f,0x5a1a1a,0x2f3b24,0x24364f][k], mk:'#ff3b30' }); if(k===0) S.call('hero','Mám spoločnosť. Chcú svoje ukradnuté naspäť.',{ fx:null }); } });
        await S.goto({ x:-10787, z:-4428 },{ txt:'Odvez meď do Mochoviec', sub:'bráni sa najlepšie plynom · prenasledovateľov zatlač do priekopy', veh:'truck', r:11, stop:true }); for(const C of STO.cars.slice()) stoCarFree(C);
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); const o=stmSide(car); C.put('vlado',2,o*4.6,[-.4,o*4.4],'hips'); C.put('magda',1.2,o*6.2,[-.4,o*4.4],'cross'); C.put('hero',-.4,o*4.4,[2,o*4.6]);
          C.shot([9,o*10,3.2],[0,o*3,1.3],{ p2:[7,o*8.6,2.5], t:5.5, fov:46 }); await C.say('vlado','Zase tie isté bubny? Tieto už bránou prešli tento rok štyrikrát.');
          C.auto(); await C.say('hero','Štyrikrát? Tak kto ich kradne?');
          await C.say('magda','Platí sa za dodanie, za krádež aj za nájdenie.');
          await C.say('vlado','My tomu hovoríme naviac práce.',{ cam:'near' });
          await C.say('hero','A kto to celé platí?');
          await C.say('magda','Ty. V cene elektriny.',{ cam:'near' });
        });
      } }
  ] });
STO_MIS.push({
  id:'faktura', a:2, d:1, act:'2. kapitola · Dostavba', name:'Faktúra po splatnosti', ic:'🧾', mk:'M', who:'magda', pose:'cross', pl:'parkovisko pri stanici', spot:STM_DOST, need:['med'], gain:{ eur:600, d:1 }, own:true,
  info:'Subdodávateľ Fero Poctivý čaká na peniaze dvadsaťosem mesiacov. Teraz ide s kľúčom plným faktúr za novinármi. Dostavba ho chce zastaviť.',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(-511.9,516.3,2.69,false); },
      run:async S=>{ await S.scene(async C=>{
        C.at(...STM_DOST_O); C.put('magda',0,0,[-2.2,.2],'cross'); C.put('hero',-2.3,.2,[0,0]); C.auto();
        await C.say('magda','Fero Poctivý. Subdodávateľ. Tvrdí, že mu dlhujeme za dvadsaťosem mesiacov.');
        await C.say('hero','A dlhujete?');
        await C.say('magda','Dvadsaťosem a pol.',{ cam:'near' });
        await C.say('magda','Nahral si naše faktúry na kľúč a vezie ich do novín. Zastavte ho. Slušne.');
        await C.say('hero','Slušne autom, alebo slušne slovom?');
        await C.say('magda','Podľa toho, čo skôr zaberie.',{ cam:'near' });
      }); } },
    { trip:S=>{ const B=stmAlong(S.path({ x:-5985, z:2050 },{ x:480, z:-420 }),20); return { x:B.x, z:B.z, txt:'Počkaj si na Fera pri Kalnej', sub:'ide odtiaľ s faktúrami do Levíc' }; }, at:async S=>{ S.time('day'); const L=S.path({ x:-5985, z:2050 },{ x:480, z:-420 }), B=stmAlong(L,20); S.drive('m5camo',B.x,B.z,B.h); },
      run:async S=>{
        const L=S.path({ x:-5985, z:2050 },{ x:480, z:-420 }), B=stmAlong(L,76); let end=0; const C=S.car('felicia',B.x,B.z,B.h,{ mode:'path', pts:L.slice(Math.max(0,B.i-1)), v:25, v0:9, near:50, hp:15, soft:true, color:0xd8c060, mk:'#ffd23f', onEnd:()=>stoFail('Fero došiel do novín'), onDead:()=>{ end=1; } }); let k=0;
        S.obj('Zastav Fera Poctivého','narážaj do jeho auta, kým nezastaví · Shift nitro'); S.mark(()=>({ x:C.x, z:C.z, y:C.y }),{ arrow:true, top:3 }); let far=0; S.step(dt=>{ if(end) return; S.bar('Ferovo auto',C.sto? C.sto.hp/C.sto.hp0 : 0,'#ffd23f'); far=Math.hypot(C.x-car.x,C.z-car.z)>420? far+dt : 0; if(far>9) stoFail('Fero ti ušiel'); if(!k && C.sto && C.sto.hp<10){ k=1; S.call('fero','Nechajte ma! Ja chcem len svoje peniaze!'); } });
        await S.wait(5); S.call('hero','Fero! Zastav! Nejdeme sa biť, len sa porozprávať!',{ fx:null }); await S.until(()=>end); S.bar(0); S.mark(null); S.obj('Zastav pri Ferovi'); await S.until(()=>Math.hypot(car.vx,car.vz)<1.5 && Math.hypot(C.x-car.x,C.z-car.z)<16);
        await S.scene(async Q=>{
          const o=stmSide(C); Q.at(C.x,C.z,C.h); Q.put('fero',.4,o*2.6,[.4,o*5],'handsup'); Q.put('hero',.2,o*4.7,[.4,o*2.6]);
          Q.shot([6,o*7,2.6],[0,o*2.4,1.2],{ p2:[4.6,o*6,2], t:5 }); await Q.say('fero','Nebite ma! Postavil som im pol haly a zaplatili mi plaketou!');
          Q.auto(); await Q.say('hero','Čo je na tom kľúči?');
          await Q.say('fero','Faktúry. Na každej je desať percent za poradenstvo. Príjemca: Nadácia A. D.');
          await Q.say('hero','A kto je A. D.?');
          await Q.say('fero','Neviem. Ale keď som robil dlažbu pre Riťúliu, bol tam ten istý riadok.',{ cam:'near' });
          await Q.say('hero','Riťúlia a Dostavba platia tomu istému?',{ cam:'near' });
        });
        const m=await S.ask('Magda čaká na kľúč s faktúrami. Čo s ním?','Urobiť si kópiu','Odovzdať len originál'); S.flag('usb',m? 1 : 0);
        S.call('magda','Máte to? Výborne. Pán Poctivý dostane zaplatené. V štyroch splátkach, po Vianociach. Možno.'); if(m) S.call('kika','Kópiu mám. Tri tisíce faktúr. Niekto si tu platí aj počasie.'); await S.wait(m? 9 : 5);
      } }
  ] });
// vlastný nákladný vlak misie; ostatné vlaky zmiznú, aby na trati nikto nestál
function stmTrain(R, s, cons){ for(const T of TRAINS.moving){ T.drv=false; T.gone=true; } TRD.T=null; const T=makeTrain('freight',cons,R,s); T.ns=0; T.v=0; TRAINS.moving.push(T); placeTrain(T); const H=trdHead(T); trdTake({ T }); stoDrive('vlak',H.x,H.z,H.h); return T; }
STO_MIS.push({
  id:'vlak', a:2, d:1, act:'2. kapitola · Dostavba', name:'Nočný vlak', ic:'🚆', mk:'M', who:'magda', pose:'phone', pl:'parkovisko pri stanici', spot:{ x:-545.5, z:486, h:.35 }, need:['med'], gain:{ eur:900, d:1 }, own:true,
  info:'Nerezové rúry pre štvrtý blok stoja na levickej stanici. Rušňovodič dostal chrípku aj s výpovednou lehotou.',
  ph:[
    { at:async S=>{ S.time('night'); S.foot(-545,486,.6,false); },
      run:async S=>{ await S.scene(async C=>{
        C.at(-545.5,486,.35); C.put('magda',0,0,[2.2,.3],'phone'); C.put('hero',2.3,.4,[0,0]); C.auto();
        await C.say('magda','Vo vlaku sú nerezové rúry pre štvrtý blok. Rušňovodič má chrípku. Aj s výpovednou lehotou.');
        await C.say('hero','Ja vlak riadiť neviem.');
        await C.say('magda','Má jednu páku a cestu ukazujú koľajnice. Na rozdiel od vás nemôže zablúdiť.');
        await C.say('hero','A prečo v noci?');
        await C.say('magda','Vo dne by si niekto mohol prečítať nákladný list.',{ cam:'near' });
      }); } },
    { trip:()=>{ const R=TRAINS.routes[0], B=curveAt(R.C,(R.stops.find(s=>trdStopName(R,s)==='Levice')||R.stopS)+70); return { x:B.x, z:B.z, txt:'Choď k vlaku na stanici', sub:'čelo vlaku je za nástupišťom', foot:true, r:20 }; }, at:async S=>{ S.time('night'); const R=TRAINS.routes[0], a=R.stops.find(s=>trdStopName(R,s)==='Levice')||R.stopS; STO.d.R=R; STO.d.s0=a+70; stmTrain(R,a+70,[['l753',0],['hab',0],['hab',0],['cont',0],['cont',0],['hab',0]]); },
      run:async S=>{
        const T=TRD.T, R=T.R, KN='Kalná nad Hronom', sk=R.stops.find(s=>s>T.s && trdStopName(R,s)===KN), D=T.len/2; S.step(()=>{ TRAINS.spawnT=30; }); S.timer(430,'Nočná zmena odišla aj s kľúčmi od rampy');
        const E=curveAt(R.C,sk+D); S.obj('Odvez vlak na stanicu '+KN,'W pridať · S brzda · K húkačka'); S.mark({ x:E.x, z:E.z, y:E.y },{ r:6 });
        // auto uviaznuté na priecestí asi v polovici trate
        const X=railCrossingsOnRoute(R).filter(q=>q.s>T.s+1500 && q.s<sk-900).sort((a,b)=>Math.abs(a.s-(T.s+sk)/2)-Math.abs(b.s-(T.s+sk)/2))[0]; let c=null, st=0, tw=0;
        if(X){ const p=curveAt(R.C,X.s), q=curveAt(R.C,X.s+4), nr=nearestRoad(p.x,p.z), a=nr && nr.seg? Math.atan2(nr.seg.bz-nr.seg.az,nr.seg.bx-nr.seg.ax) : Math.atan2(q.z-p.z,q.x-p.x)+Math.PI/2; c=S.car('felicia',p.x,p.z,a,{ mode:'park', mk:'#ff3b30' }); c.stoA=a; }
        S.step(dt=>{ if(!c) return; const d=X.s-T.s; if(!st && d<900){ st=1; S.call('vlado','Pozor, výpravca! Na priecestí stojí Felícia. Asi Poliak. Trúb!'); STO.sub='trúb (K) · auto musí z priecestia preč'; }
          if(st===1 && d<520 && (horn.nodes || keys['KeyK'] || IS_TOUCH && d<340)){ if(IS_TOUCH){ hornOn(); setTimeout(hornOff,900); } st=2; tw=.7; S.call('hero','Uhni! Toto má šesťsto ton a sto rokov!',{ fx:null }); }
          if(st===2 && tw>0 && (tw-=dt)<=0 && c.sto){ Object.assign(c.sto,{ mode:'path', v:9, pts:[0,30,60].map(m=>({ x:c.x+Math.cos(c.stoA)*m, z:c.z+Math.sin(c.stoA)*m })) }); c.pi=0; STO.sub='W pridať · S brzda · na stanici zastav presne'; }
          if(st<3 && d<9){ if(Math.hypot(c.x-car.x,c.z-car.z)<13 && Math.abs(T.v)>2) stoFail('Vlak trafil auto na priecestí'); else if(d<-20) st=3; } });
        S.call('vlado','Tu výpravca. Kto to vedie?'); S.call('hero','Náhradný rušňovodič.',{ fx:null }); S.call('vlado','A papiere?'); S.call('hero','Tiež náhradné.',{ fx:null });
        await S.until(()=>{ const left=sk+D-T.s; if(left<-40) stoFail('Prešiel si stanicu. Druhýkrát už vlak nikto nečaká'); if(left<500 && st!==1) STO.sub='brzdi (S) · zastav pri značke, zostáva '+Math.max(0,Math.round(left))+' m'; return Math.abs(left)<20 && Math.abs(T.v)<.3; }); S.timer(0); S.mark(null); T.v=0;
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); const o=stmSide(car); C.put('vlado',-1,o*4.4,[1,o*4.6],'idle'); C.put('hero',1.2,o*4.6,[-1,o*4.4]);
          C.shot([13,o*9,3],[0,o*3,1.6],{ p2:[10,o*8,2.4], t:5.5, fov:48 }); await C.say('vlado','Zastavil si presnejšie než osobák. Ten dnes nezastavil vôbec.');
          C.auto(); await C.say('hero','Vy ste aj výpravca? V Mochovciach ste boli skladník.');
          await C.say('vlado','Aj výpravca, aj skladník, aj bezpečák. Dostavba šetrí.');
          await C.say('vlado','Nákladný list. Dopravca: A. D. Logistika. Schválil: primátor Mačiak.');
          await C.say('hero','Mačiak? Ten je predsa človek Riťúlie.');
          await C.say('vlado','Strany má papier dve. Podpis je na oboch.',{ cam:'near' });
        });
      } }
  ] });
/* ---------- prestrelka pri nákupnom centre Riťúlia: za Dostavbu ho hráč dobýja, za Riťúliu bráni (stranu určili odohrané misie, stoJoin v story.js) ----------
   Bojuje sa v pešej ulici od rotundy (464, -234) po vchodovú vežu (504, -289); centrum je po záverečnej zatvorené. */
const STM_OC={ x:493, z:-286, h:-.7 };      // pred vchodom
const STM_OC_LOOK={ c:i=>STO_LOOKS.sec(i), d:i=>Object.assign(STO_LOOKS.goon(i),{ vest:0xe86a10, cap:0xf0f0e8 }) };      // ochranka Riťúlie, chlapi Dostavby
function stmOcCars(S){ for(const [k,x,z,h,c] of [['hummer',455,-239,.5,0x15161a],['e46',473,-260,-1.9,0x24364f],['p307',470,-267,-.4,0x5a1a1a],['hummer',486,-279,.6,0x2b2f36]]) S.car(k,x,z,h,{ mode:'park', hp:40, color:c }); }      // autá slúžia ako krytie, strely nepustia
function stmOcFoes(S, side, L, n, o){ L.forEach(([x,z],i)=>{ const q=stmFree(x,z), E=S.foe(q.x,q.z,Math.atan2(car.z-q.z,car.x-q.x),Object.assign({ look:STM_OC_LOOK[side](i+n), w:(i+n)%3===1? 'smg' : 'gun', hp:3, call:18 },side==='c'? { who:'ochranka Riťúlie' } : { who:'chlap Dostavby' },o)); if(o.see>80) stoFoeAlert(E,i===0? undefined : false); }); }
STO_MIS.push({
  id:'volba', a:2, act:'2. kapitola · Dve strany', name:'Totálny výpredaj', ic:'🛍️', mk:'J', who:'dodo', pose:'cross', pl:'autoservis na Kasárenskej', spot:STP_DODO, need:sv=>!!sv.side, gain:{ eur:0, car:sv=>sv.side==='d'? 'm5camo' : 'm5' }, own:true,
  info:'Riťúlia a Dostavba sa prestali dohadovať. Dnes večer sa bude strieľať pri nákupnom centre. Ideš za toho, u koho si odrobil všetku prácu. Cesta späť už nebude.',
  ph:[
    { at:async S=>{ stmYard(S,'day'); },
      run:async S=>{ await S.scene(async C=>{
        stpScene(C); C.put('dodo',0,1.6,[2,.4],'cross'); C.put('kika',-.4,-.4,[2,.4],'phone'); C.put('hero',2.1,.4,[0,.8]); C.auto();
        await C.say('dodo','Dohadovanie skončilo. Dnes večer sa strieľa pri nákupnom centre.');
        if(STO.sv.side==='d'){ await C.say('kika','Dostavba ide na Riťúliu. Robíš pre nich, takže ideš prvý.'); await C.say('hero','A čo tam mám robiť?'); await C.say('dodo','Nakupovať určite nie.',{ cam:'near' }); }
        else{ await C.say('kika','Dostavba ide na Riťúliu. Robíš pre Ďusa, takže ju ideš brániť.'); await C.say('hero','Koľko ich príde?'); await C.say('dodo','Viac ako na výpredaj.',{ cam:'near' }); }
        await C.say('kika','Centrum je po záverečnej prázdne. Aspoň niečo.',{ to:'hero' });
      }); } },
    { trip:{ x:466, z:-206, txt:'Choď k nákupnému centru Riťúlia', sub:'pešia zóna pri rotunde' }, at:async S=>{ S.time('dusk'); if(STO.sv.side==='d') S.foot(466,-206,-2.06,false); else S.foot(STM_OC.x,STM_OC.z,2.26,false); S.weapon('smg'); stmOcCars(S); },
      run:async S=>{
        S.weapon('smg');
        if(STO.sv.side==='d'){
          stmOcFoes(S,'c',[[452,-232],[449,-243],[459,-246],[453,-224],[464,-252]],0,{ see:30 }); S.call('magda','Vyčistite pešiu zónu. Sklo nám do faktúry nedávajte.');
          await S.clear('Vystrieľaj ochranku pri rotunde'); return;
        }
        S.call('blaze','Beťár, idú od rotundy! Do môjho centra nikto nevojde bez nákupu!'); await S.wait(2.5);
        stmOcFoes(S,'d',[[452,-232],[449,-243],[459,-246],[455,-226],[464,-252]],0,{ see:95, keep:13 }); await S.clear('Ubráň vchod do centra');
      } },
    { at:async S=>{ S.time('dusk'); if(STO.sv.side==='d') S.foot(457,-242,-.9,false); else S.foot(STM_OC.x,STM_OC.z,-.4,false); S.weapon('smg'); stmOcCars(S); },
      run:async S=>{
        S.weapon('smg');
        if(STO.sv.side==='d'){
          stmOcFoes(S,'c',[[471,-263],[477,-268],[482,-277],[489,-284],[492,-280]],2,{ see:34 }); if(stoDone('pivo')) S.call('valibuk','Beťár! Veď ty si nám vozil pivo!');
          await S.clear('Prestrieľaj sa k vchodu do centra');
          S.call('blaze','Všetci von! Aj tí, čo majú prestávku!'); await S.wait(1.2); stmOcFoes(S,'c',[[500,-293],[497,-291],[508,-303],[513,-300]],1,{ see:95, keep:12 }); await S.clear('Zlikviduj posledných pred vchodom');
        } else {
          S.call('odklad','Chlapi, druhá vlna. Postupujte podľa harmonogramu.'); S.call('vlado','Šéf, podľa harmonogramu sme tu boli už vlani.');
          stmOcFoes(S,'d',[[511,-303],[516,-307],[520,-300],[508,-302]],1,{ see:95, keep:12 }); await S.clear('Odraz útok od hlavnej cesty');
          stmOcFoes(S,'d',[[462,-248],[457,-242],[466,-255],[514,-304],[519,-301]],3,{ see:95, keep:12 }); await S.clear('Odraz posledný útok z oboch strán');
        }
        await S.wait(1.2);
        await S.scene(async C=>{
          for(const E of STO.foes) E.A.g.visible=false; const O=STM_OC, d=STO.sv.side==='d'; C.at(O.x,O.z,O.h); C.put('hero',0,0,[3.5,0]); C.put('blaze',3.6,-1.2,[0,0],'hips'); C.put('odklad',3.3,1.5,[0,0]); C.put('dodo',-1.3,-1.4,[3.5,0],'hips'); C.put('kika',-1.2,1.3,[3.5,0],'cross'); C.auto();
          if(d){ await C.say('blaze','Vystrieľal si mi celú ochranku! Vieš, koľko stoja uniformy?',{ to:'hero' }); await C.say('odklad','Škody zahrnieme do naviac prác.',{ to:'blaze' }); }
          else{ await C.say('blaze','Burek máš odteraz zadarmo. Do konca mesiaca.',{ to:'hero' }); await C.say('odklad','To nebol útok. To bola obhliadka staveniska.',{ to:'blaze' }); }
          stmRing(); await C.wait(1.1); const B=STO.acts.get('blaze'), D=STO.acts.get('odklad'); B.mode='phone'; D.mode='phone'; B.look=D.look=null; C.shot([-1.6,0,1.7],[3.6,0,1.4],{ p2:[-.4,0,1.65], t:6, fov:46 });
          await C.say('blaze','Áno, pane.');
          await C.say('odklad','Samozrejme, pán predseda.');
          B.mode='hips'; D.mode='idle'; C.auto(); await C.say('blaze','Na dnes stačí. Všetci domov.',{ to:'odklad' });
          await C.say('odklad','Súhlasím. Pokračujeme podľa plánu.',{ to:'blaze' });
          await C.say('kika','Počul si to? Zvonilo im naraz.',{ to:'hero' });
          await C.say('hero','Náhoda.',{ to:'kika' });
          await C.say('dodo','V Leviciach? To by bola prvá.',{ to:'hero', cam:'near' });
          await C.say('hero','Nech sa pridám ku komukoľvek, obom volá ten istý človek. Len som ešte nevedel, kto.',{ vo:true });
        });
      } }
  ] });

/* ================= 3. KAPITOLA – RIŤÚLIA ================= */
const STM_NAM={ x:484, z:-413.5, h:-1.2 };
STO_MIS.push({
  id:'zelen', a:3, side:'c', act:'3. kapitola · Riťúlia', name:'Mestská zeleň', ic:'🚑', mk:'E', who:'elena', pose:'cross', pl:'Námestie hrdinov', spot:STM_NAM, need:['volba'], gain:{ eur:1800, c:1 }, own:true,
  info:'Riťúlia má za mestom skleník. Štyristo rastlín treba odviezť sanitkou, lebo sanitku nikto nezastavuje. Takmer nikto.',
  ph:[
    { at:async S=>{ S.time('dusk'); S.foot(486.5,-412,2.6,false); },
      run:async S=>{ await S.scene(async C=>{
        C.at(484,-413.5,.4); C.put('blaze',0,-1.2,[2.3,.3],'hips'); C.put('elena',0,1.1,[2.3,.3],'cross'); C.put('hero',2.4,.3,[0,0]); C.auto();
        await C.say('elena','Vitaj v Riťúlii. Prvá práca je ekologická. Projekt mestskej zelene.');
        await C.say('hero','Budeme sadiť stromčeky?');
        await C.say('blaze','Sadili sme na jar. Teraz je zber.',{ cam:'near' });
        await C.say('elena','Štyristo rastlín odvezieš sanitkou. Sanitku tu nikto nezastavuje, každý je rád, že vôbec prišla.');
        await C.say('hero','A keby predsa?');
        await C.say('elena','Tak je pacient veľmi, veľmi zelený.',{ cam:'near' });
      }); } },
    { trip:S=>{ const B=stmAlong(S.path({ x:664, z:-4396 },{ x:-800, z:1207 }),10); return { x:B.x, z:B.z, txt:'Choď ku skleníku za mestom', sub:'sanitka s rastlinami je pri ceste' }; }, at:async S=>{ S.time('dusk'); const L=S.path({ x:664, z:-4396 },{ x:-800, z:1207 }), B=stmAlong(L,10); S.drive('ambul',B.x,B.z,B.h); },
      run:async S=>{
        const x0=car.x, z0=car.z; S.obj('Odvez rastliny k silám','K = majáky a siréna'); S.mark({ x:-800, z:1207 },{ r:8 }); await S.until(()=>Math.hypot(car.x-x0,car.z-z0)>620);
        S.call('hliadka','Kolegovia zo záchranky! Urobíme vám sprievod do nemocnice!',{ fx:'amp' }); S.call('hero','Do nemocnice nie. Pacient je alergický na uniformy.',{ fx:null });
        S.police(2,'Hliadka ťa chce odprevadiť do nemocnice. Stras ju!',{ see:110, hide:6, max:2, v:.72, lines:VOX_POLA, bust:'Odprevadili ťa do nemocnice. Primár sa čuduje dodnes' });
        await S.goto({ x:-800, z:1207 },{ txt:'Odvez rastliny k silám', sub:'K = majáky a siréna', veh:'ambul', r:8, stop:true, cond:()=>{ if(!POLICE.on) return true; STO.obj='Sprievod pri vykládke nechceme. Stras ho'; return false; } });
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); const o=stmSide(car); C.put('elena',-2.4,o*3.2,[-.2,o*3.6],'cross'); C.put('hero',-.2,o*3.6,[-2.4,o*3.2]);
          C.shot([-8,o*7.5,2.8],[-1,o*2.5,1.3],{ p2:[-6.4,o*6.4,2.1], t:5.5, fov:44 }); await C.say('elena','Štyristo rastlín, nula otázok. Máš talent.');
          C.auto(); await C.say('hero','Jednu otázku mám. Na kvetináčoch je nálepka: Dotácia na zeleň, Nadácia A. D.');
          await C.say('elena','Nadácia platí skleník, strýko platí nadáciu. Kto to je, nevie ani on.');
          await C.say('hero','A pýtal sa?');
          await C.say('elena','Raz. Potom mu tri dni netiekla voda.',{ cam:'near' });
        });
      } }
  ] });
/* Veľké M, mestský úrad zvnútra: tri okienka a jedna úradníčka, potom cez obednú prestávku do archívu. Úradníčka chodí od kávy k regálom; koho zbadá, toho vráti do haly
   (nie je to neúspech) a po každom prichytení si dá dlhšiu kávu. Končí sa, keď má hráč meno investora a vyjde z archívu. */
function srmNum(R, t){ const m=R.num.material.map, c=m.image, g=c.getContext('2d'); g.fillStyle='#101418'; g.fillRect(0,0,c.width,c.height); g.fillStyle='#ff3b20'; g.fillText(t,c.width/2,c.height*.54,c.width*.9); m.needsUpdate=true; }
async function stmUrad(S){
  const R=await srmEnter(S,'urad'), P=(f,s)=>srmPt(R,f,s), U=S.act('uradnicka'), I=S.act('irma'), at=(A,f,s,a,m)=>{ const p=P(f,s); actPut(A,p.x,p.z,R.h+a); A.mode=m; }; at(U,4.6,-4.5,Math.PI,'idle'); at(I,-3.26,-4.8,Math.PI/2,'sit'); srmMan(R,3,-5.74,-4.8,Math.PI/2,'sit'); srmNum(R,'012');
  const ding=()=>stpDing([[880,0,.3,.05],[660,.25,.4,.05]]), win=s=>actGo(U,[P(4.6,s)],2.4,A=>{ A.h=R.h+Math.PI; });
  await S.goto(P(-4.95,2.6),{ txt:'Zober si číslo', sub:'červený automat pri stene', foot:true, r:1.1 }); ding(); showMsg('🎫 Máš číslo 94. Práve vybavujú číslo 12.',4200); I.look=car; await S.talk('irma','Ja mám číslo trinásť. Od pondelka.',I);
  await S.goto(P(2.1,-4.5),{ txt:'Spýtaj sa pri okienku 1', foot:true, r:1.3 });
  await S.scene(async C=>{
    C.at(R.x,R.z,R.h); C.put('uradnicka',4.6,-4.5,[2.1,-4.5],'idle'); C.put('hero',2.1,-4.5,[4.6,-4.5]); C.shot([-1.2,-6,2],[4.4,-4.3,1.3],{ p2:[-.5,-5.7,1.85], t:6, fov:38 });
    await C.say('hero','Dobrý deň. Kto chce stavať na námestí hamburgráreň?');
    C.shot([2.5,-3.75,1.62],[4.6,-4.5,1.42],{ p2:[2.7,-3.85,1.6], t:6, fov:34 }); await C.say('uradnicka','To vám nemôžem povedať. Ochrana osobných údajov.');
    await C.say('uradnicka','Podajte si žiadosť. Tlačivo dostanete pri okienku dva.');
  });
  win(-1.8); await S.goto(P(2.1,-1.8),{ txt:'Vypýtaj si tlačivo pri okienku 2', foot:true, r:1.2 }); await S.until(()=>!U.path); U.look=car; await S.talk('uradnicka','Dobrý deň, prosím?',U); await S.call('hero','Veď ste to zase vy.',{ fx:null }); await S.talk('uradnicka','Kolegyňa má dovolenku. Tlačivo vydávam len s kolkom. Kolky sú pri trojke.',U);
  win(.9); await S.goto(P(2.1,.9),{ txt:'Kúp kolok pri okienku 3', foot:true, r:1.2 }); await S.until(()=>!U.path); U.look=car; await S.talk('uradnicka','Kolky sa minuli. O nové treba požiadať. Tlačivom.',U); await S.call('hero','To je predsa kruh.',{ fx:null }); await S.talk('uradnicka','To je postup. A teraz mám obed.',U); ding(); srmNum(R,'OBED');
  // obed: káva ↔ regál „v riešení“; K = dĺžka kávy
  let K=7, on=true, see=0, n=0, leg=0, w=0; U.look=null; const go=(L,a,then)=>actGo(U,L.map(q=>P(q[0],q[1])),1.35,A=>{ A.h=R.h+a; w=then; }); w=-1; go([[4.9,1.5],[8.7,1.2],[8.7,-1.5],[9.3,-2.9]],-Math.PI/2,K);
  const off=S.step(dt=>{ if(!on || SRM.on!==R) return; if(!U.path && w>0 && (w-=dt)<=0){ w=-1; leg^=1; if(leg) go([[8.7,-1],[8.7,3.2],[6.2,3.2]],Math.PI/2,4); else go([[8.7,3.2],[8.7,-1],[9.3,-2.9]],-Math.PI/2,K); }
    const q=srmQ(R,car.x,car.z), v=q.f>3.1 && srmSees(R,U,9); see=Math.max(0,Math.min(1,see+(v? dt*(FOOT.cr? 1 : 1.7) : -dt))); S.bar(see>.02? 'Úradníčka sa obzerá' : '',1-see); if(see<1) return;
    on=false; n++; K+=4; see=0; S.bar(0); U.look=car; if(n%2) S.talk('uradnicka','Sem verejnosť nemá prístup!',U); else S.talk('uradnicka','Vy zase? Číslo máte?',U); (async()=>{ await S.wait(1); await S.fade(true); srmStand(R,.6,4,0); U.look=null; U.path=null; leg=0; { const p=P(9.3,-2.9); actPut(U,p.x,p.z,R.h-Math.PI/2); U.mode='idle'; } w=K; await S.wait(.2); S.fade(false); on=true; })().catch(()=>{}); });
  S.talk('irma','Ja by som to skúsila cez archív. Mám zlé kolená, inak tam som.',I);
  await srmSearch(S,R,[
    [6.8,5.8,()=>{ S.call('hero','Vybavené. Jeden spis. A aj ten je omylom.',{ fx:null }); }],
    [6.2,3.5,()=>{ S.call('hero','V riešení. Výtlk na Mlynskej. Nahlásený pred dvadsiatimi rokmi.',{ fx:null }); }],
    [8.8,5,()=>{ S.call('hero','Neotvárať. Tak to otvorím. Veľké M na námestí, žiadateľ Roman Hranolek.',{ fx:null }); return true; }] ],'Nájdi v archíve spis Veľké M','úradníčka chodí od kávy k regálom – nech ťa nevidí');
  on=false; off(); S.bar(0);
  if(await S.ask('Na spise leží pečiatka <b>ZAMIETNUTÉ</b>. Atrament je ešte vlhký.','Opečiatkovať','Nechať tak')){ S.flag('peciatka'); thud(.5,'body'); await S.call('hero','Buch. Úradne vybavené.',{ fx:null }); }
  U.path=null; { const p=P(4.6,-1.8); actPut(U,p.x,p.z,R.h+Math.PI); U.mode='idle'; } await S.goto(P(1.4,4),{ txt:'Vráť sa do haly', foot:true, r:1.3 });
}
// karavan s laboratóriom: nič konkrétne v ňom nevidno, len komín a zahmlené okná
function stmCaravan(){
  const g=new THREE.Group(), B=stoBoxMesh, w=0xe4e0d2, d=0x2b2d30; g.add(B(2.3,1.9,5.2,w,0,1.55,0)); g.add(B(2.34,.32,5.24,0x8a5a34,0,1.05,0)); g.add(B(2.1,.12,4.9,0xcfcabb,0,2.56,0)); for(const z of [-1.5,.2]) g.add(B(2.36,.62,.95,0x5c6a52,0,1.95,z)); g.add(B(2.36,1.6,.72,0xb8b2a0,0,1.45,1.7)); g.add(B(.18,1.1,.18,d,.7,3,-1.6)); g.add(B(.4,.12,.4,d,.7,3.55,-1.6));
  for(const x of [-1.08,1.08]){ const c=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.2,16),new THREE.MeshLambertMaterial({ color:0x151618 })); c.rotation.z=Math.PI/2; c.position.set(x,.36,0); g.add(c); } g.add(B(.1,.1,1.5,d,0,.62,3.2)); return g;
}
STO_MIS.push({
  id:'kuchar', a:3, side:'c', act:'3. kapitola · Riťúlia', name:'Hodina chémie', ic:'⚗️', mk:'H', who:'blaze', pose:'hips', pl:'Námestie hrdinov', spot:STM_NAM, need:['zelen'], gain:{ eur:2200, c:1 }, own:true,
  info:'Za mestom stojí karavan, v ktorom sa varí pervitín. Strážia ho chlapi Dostavby. Ďuso chce, aby tam zajtra nebol.',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(486.5,-412,2.6,false); },
      run:async S=>{ await S.scene(async C=>{
        C.at(484,-413.5,.4); C.put('blaze',0,-1.1,[2.3,.3],'hips'); C.put('elena',0,1.1,[2.3,.3],'cross'); C.put('hero',2.4,.3,[0,0]); C.auto();
        await C.say('blaze','Za mestom varia pervitín. To svinstvo mi kántri ľudí. Raz prídu do vinotéky, druhý raz sa už nepostavia.');
        await C.say('hero','Takže je to vec svedomia?');
        await C.say('blaze','A nájomného.',{ cam:'near' });
        await C.say('elena','Stojí tam karavan. Strážia ho chlapi, čo inak strážia Dostavbu.');
        await C.say('hero','Čo s ním mám urobiť?');
        await C.say('blaze','Nech tam zajtra nie je čo strážiť.',{ cam:'near' });
      }); } },
    { trip:{ x:-2106, z:-2170, txt:'Choď ku karavanu za mestom', sub:'zastav obďaleč, strážia ho' }, at:async S=>{ S.time('dusk'); S.foot(-2106,-2170,-2.2,false); S.weapon('smg'); },
      run:async S=>{
        S.weapon('smg'); const K={ x:-2166, z:-2206, h:.4 }, g=stmCaravan(), bx=S.prop(g,K.x,K.z,K.h,{ hl:2.7, hw:1.25, ht:2.6 }); let sm=0; S.step(dt=>{ sm-=dt; if(sm<=0 && !bx.off){ sm=.32; const c=Math.cos(K.h), n=Math.sin(K.h); armsPuff(K.x-1.6*c+.7*-n,groundH(K.x,K.z)+3.8,K.z-1.6*n+.7*c,0xb8bcae,.4,2.2,1.7,1.1,.5); } });
        [[-2126,-2188,.9],[-2140,-2192,.6],[-2160,-2199,.4],[-2171,-2214,.9],[-2152,-2216,.3],[-2181,-2200,.2],[-2128,-2212,1.1],[-2168,-2238,1.3]].forEach(([x,z,h],i)=>{ const p=stmFree(x,z); S.foe(p.x,p.z,h,{ w:i%2? 'smg' : 'gun', guard:i%3===0, see:28, call:17, hp:3, who:'strážca karavanu' }); });
        for(const [x,z] of [[-2134,-2189],[-2150,-2203],[-2163,-2190]]) S.prop(stmDrum(.8),x,z,Math.random()*3,{ hl:.8, hw:.6, ht:1.6 });
        await S.clear('Dostaň sa ku karavanu'); await S.goto({ x:-2160.6, z:-2200.6 },{ txt:'Vojdi do karavanu', sub:'niekto v ňom je', foot:true, r:2.4 });
        const T=S.act('kuchar'); await S.fade(true); g.visible=false; bx.off=true; const R=srmOn('karavan'); S.fade(false);
        await S.scene(async C=>{
          C.at(R.x,R.z,R.h); C.put('kuchar',1.1,.1,[-1,.4],'handsup'); C.put('hero',-1.1,.5,[1.1,.1]); C.auto();
          await C.say('kuchar','Nestrieľajte! Dvadsaťpäť rokov som učil chémiu!');
          await C.say('hero','A teraz varíte toto?');
          await C.say('kuchar','Najprv kvôli hypotéke. Potom som to ochutnal. Od septembra som nespal.',{ cam:'near' });
          await C.say('kuchar','Kto s tým začne, prestane spať, potom jesť, potom mať zuby. A nakoniec ľudí okolo seba.',{ cam:'near' });
          await C.say('hero','Čo to syčí?');
          await C.say('kuchar','Plyn. Kohútik som minulý týždeň vymenil za kávu.');
          await C.say('kuchar','Zošit! Bez zošita vám nikto neuverí. Ja som ho… niekam… schoval.',{ cam:'near' });
        });
        actPut(T,-2156,-2197,.4); T.mode='idle'; const known=STO.sv.flag.sud7; if(known) S.call('hero','Hadicu poznám zo suda číslo sedem. Kohútik doprava. Tak, mám viac času.',{ fx:null }); S.timer(known? 65 : 42,'Karavan vybuchol aj s tebou');
        await srmSearch(S,R,[
          [-2.6,-.3,()=>{ S.call('hero','V chladničke je jogurt z marca. Už má vlastný názor.',{ fx:null }); }],
          [.2,-.5,()=>{ S.call('hero','V rúre je pizza. Jediná vec, ktorá tu nevybuchne.',{ fx:null }); }],
          [1.65,.3,()=>{ S.call('hero','Pod matracom! Zošit a jedna ponožka. Beriem zošit.',{ fx:null }); return true; }] ],'Nájdi zošit','plyn syčí – prezri skrýše v karavane',.85);
        await S.goto(srmPt(R,-1.1,1.1),{ txt:'Von z karavanu!', foot:true, r:.9 }); S.timer(0); await srmExit(S); g.visible=true; bx.off=false;
        T.mode='walk'; actGo(T,[{ x:-2140, z:-2189 },{ x:-2110, z:-2174 }],5.6); S.timer(13,'Karavan vybuchol aj s tebou'); S.obj('Utekaj!','aspoň štyridsať metrov od karavanu'); S.mark({ x:-2118, z:-2179 },{ r:4 }); await S.until(()=>Math.hypot(car.x-K.x,car.z-K.z)>41); S.timer(0); S.mark(null); await S.wait(1);
        const y=groundH(K.x,K.z); for(const [a,b,k] of [[0,1.2,2.2],[1.6,2,1.4],[-1.4,1.6,1.4]]) footBoomFx(new THREE.Vector3(K.x+a,y+b,K.z+a*.5),k); look.shake=1; bx.off=true; g.visible=false; const w=new THREE.Group(); w.add(stoBoxMesh(2.3,.5,5.2,0x1a1816,0,.3,0)); w.add(stoBoxMesh(2.2,1.3,.12,0x26221e,0,.9,-2.5)); S.prop(w,K.x,K.z,K.h); await S.wait(2.6);
        await S.scene(async C=>{
          const p=stmFree(-2112,-2163); C.at(p.x,p.z,2.5); C.put('kuchar',0,0,[2.1,.2]); C.put('hero',2.2,.3,[0,0]); C.shot([-6,2.6,2],[6,-.6,1.5],{ p2:[-4.6,2.2,1.8], t:5, fov:46 });
          await C.say('kuchar','Končím. Idem sa liečiť a potom naspäť učiť. Tam ma vydierali len rodičia.');
          C.auto(); await C.say('kuchar','V tom zošite je všetko. Kto bral, kto platil a kam išiel zisk.');
          await C.say('hero','Stráže platila Dostavba. Nájom chcela Riťúlia. A zisk išiel… A. D.');
          await C.say('kuchar','Zaujímavá reakcia, však?',{ cam:'near' });
          stmRing(); await C.wait(1); await C.say('blaze','Karavan zhorel? Dobre. Aspoň niečo v tomto meste horí načas.',{ off:true });
        });
      } }
  ] });
STO_MIS.push({
  id:'jazda', a:3, side:'c', act:'3. kapitola · Riťúlia', name:'Primátorská jazda', ic:'🎩', mk:'E', who:'elena', pose:'phone', pl:'Námestie hrdinov', spot:STM_NAM, need:['zelen'], gain:{ eur:1500, c:1 }, own:true,
  info:'Primátor Mačiak oslavoval a potrebuje odvoz do kaštieľa v Kalinčiakove. Auto je požičané, sedadlá svetlé a žalúdok slabý.',
  ph:[
    { trip:S=>{ const B=stmAlong(S.path({ x:497, z:-352 },{ x:4252, z:1938 }),14); return { x:B.x, z:B.z, txt:'Choď k primátorovmu autu', sub:'stojí na ceste pri námestí' }; }, at:async S=>{ S.time('night'); const L=S.path({ x:497, z:-352 },{ x:4252, z:1938 }), B=stmAlong(L,14); S.drive('phantom',B.x,B.z,B.h); },
      run:async S=>{
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); const o=stmSide(car); C.put('maciak',-.4,o*2.2,[1.4,o*3.4],'slump'); C.put('elena',.9,o*2.7,[1.6,o*4.6],'cross'); C.put('hero',1.6,o*4.7,[.4,o*2.4]);
          C.shot([7,o*7,2.4],[.2,o*2,1.2],{ p2:[5.4,o*6,2], t:5.5, fov:44 }); await C.say('maciak','Beťár! Ty si ten… s tou… vecou!');
          C.auto(); await C.say('elena','Pán primátor otváral kruhový objazd. Štvrtýkrát.',{ to:'hero' });
          await C.say('hero','Štyri objazdy?',{ to:'elena' });
          await C.say('elena','Jeden. Ale otvára sa mu dobre.',{ to:'hero', cam:'near' });
          await C.say('elena','Odvez ho do kaštieľa v Kalinčiakove. Hladko. Sedadlá sú svetlé a nie sú naše.',{ to:'hero' });
        });
        S.obj('Odvez primátora do kaštieľa','jazdi plynule – žiadne prudké brzdenie ani zákruty'); S.timer(480,'Primátor zaspal a kaštieľ zamkli'); let n=0, ax=0, vx=car.vx, vz=car.vz, k=0; const x0=car.x, z0=car.z, D=Math.hypot(4252-x0,1938-z0);
        S.step(dt=>{ const c=Math.cos(car.h), q=Math.sin(car.h), i=1/Math.max(.008,dt), dx=(car.vx-vx)*i, dz=(car.vz-vz)*i, f=dx*c+dz*q, a=Math.hypot(f>0? f*.5 : f,dz*c-dx*q); vx=car.vx; vz=car.vz; ax+=(Math.min(a,24)-ax)*Math.min(1,dt*5); n=Math.max(0,Math.min(100,n+(ax>4.8? (ax-4.8)*2 : -4)*dt)); S.bar('Primátorov žalúdok',1-n/100); if(n>=100) stoFail('Sedadlá už nie sú svetlé'); });
        const Q=[[.12,()=>S.call('maciak','Ja som toto mesto postavil. Teda predal. Teda… spomaľ.',{ fx:null })],[.3,()=>S.call('maciak','Vieš, kto je tu šéf? Ja! V utorok a vo štvrtok, od ôsmej do dvanástej.',{ fx:null })],[.5,()=>{ S.call('maciak','Každý mesiac nosím dve obálky. Jednu od Ďusa, druhú od Odklada.',{ fx:null }); S.call('hero','A komu ich nosíte?',{ fx:null }); S.call('maciak','Tomu, čo sedí v strede stola. Pst.',{ fx:null }); }],[.75,()=>S.call('maciak','Kto dal na túto cestu toľko zákrut? Aha. Ja.',{ fx:null })]];
        S.step(()=>{ if(k<Q.length && 1-Math.hypot(4252-car.x,1938-car.z)/D>Q[k][0]) Q[k++][1](); });
        await S.goto({ x:4250, z:1938 },{ txt:'Odvez primátora do kaštieľa', sub:'jazdi plynule – žiadne prudké brzdenie ani zákruty', veh:'phantom', r:9, stop:true }); S.timer(0); S.bar(0);
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); const o=stmSide(car); C.put('maciak',-.2,o*2.6,[2.2,o*3.4],'slump'); C.put('hero',1.9,o*3.4,[-.2,o*2.6]); C.auto();
          await C.say('maciak','Dobrý chlapec. Nikomu nehovor o tom stole.');
          await C.say('hero','O akom stole?');
          await C.say('maciak','No o tom, kde sedíme všetci. Ďuso, Odklad, náčelník, ja… a on. Tu v záhrade, každý piatok o ôsmej.');
          await C.say('hero','Kto je on?');
          await C.say('maciak','Dobrú noc.',{ cam:'near' });
          C.put('zuza',6,o*4.6,[-.2,o*2.6]); actHold(STO.acts.get('zuza'),actProp('phone'),-1); C.shot([1,o*1.4,1.7],[6,o*4.6,1.45],{ t:4, fov:36 }); await C.say('zuza','Fotka je. Titulok tiež. A o tom stole mi ešte povieš.');
        });
      } }
  ] });

/* ================= 3. KAPITOLA – DOSTAVBA ================= */
STO_MIS.push({
  id:'balik', a:3, side:'d', act:'3. kapitola · Dostavba', name:'Pod radarom', ic:'🚁', mk:'M', who:'magda', pose:'cross', pl:'heliport pri nemocnici', spot:{ x:1194, z:-698, h:-.8 }, need:['volba'], gain:{ eur:2000, d:1 }, own:true,
  info:'Štvrtému bloku chýba ventil, ktorý je v papieroch už dávno namontovaný. Treba ho doviezť vrtuľníkom a tak, aby ho nevidel radar.',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(1196,-700,-.6,false); },
      run:async S=>{ await S.scene(async C=>{
        C.at(1194,-698,-.8); C.put('magda',0,0,[2.2,.3],'cross'); C.put('hero',2.3,.4,[0,0]); C.auto();
        await C.say('magda','Ventil pre štvrtý blok. V papieroch je už osem rokov namontovaný.');
        await C.say('hero','A v skutočnosti?');
        await C.say('magda','V skutočnosti ho práve naložili do vrtuľníka.',{ cam:'near' });
        await C.say('magda','Elektráreň stráži radar. Leťte najviac šesťdesiat metrov nad zemou.');
        await C.say('hero','A keď poletím vyššie?');
        await C.say('magda','Tak ventil doletí aj bez vás.',{ cam:'near' });
      }); } },
    { trip:{ x:1209, z:-710, txt:'Choď k vrtuľníku', sub:'stojí na heliporte pri nemocnici', r:9, foot:true }, at:async S=>{ S.time('day'); if(HELI.group){ HELI.group.visible=false; HELI.phase='none'; HELI.parked=false; } S.drive('mi8',1209,-710,Math.PI+.35); car.y=hflFloor(1209,-710,1e4); HFL.agl=0; HFL.vy=0; },
      run:async S=>{
        let r=0, w=0, k=0; const P={ x:-10788, z:-4428 }; S.obj('Dovez ventil do Mochoviec','medzerník hore · Shift dole · W vpred · najviac 60 m nad zemou'); S.timer(420,'Kontrola prišla skôr než ventil');
        S.step(dt=>{ const hi=HFL.agl>60; r=Math.max(0,Math.min(1,r+(hi? dt/(HFL.agl>110? 2.6 : 5.5) : -dt/4))); S.bar(r>.03? 'Radar ťa hľadá' : '',1-r); if(hi && (w-=dt)<=0){ w=6; showMsg('⚠️ Priveľmi vysoko – klesni pod 60 m',1500); raceBeep(900,.12); } if(r>=1) stoFail('Radar ťa zachytil'); const d=Math.hypot(car.x-P.x,car.z-P.z); if(k===0 && d<8000){ k=1; S.call('vlado','Tu Vlado. Vidím ťa z okna. Radar vraj nie. Drž sa pri zemi.'); } if(k===1 && d<2500){ k=2; S.call('vlado','Pristaň na ploche pred bránou. A nezhoď mi čiapku.'); } });
        await S.goto(P,{ txt:'Dovez ventil do Mochoviec', sub:'medzerník hore · Shift dole · W vpred · najviac 60 m nad zemou', veh:'mi8', r:17, cond:()=>{ if(HFL.agl<.5 && Math.hypot(car.vx,car.vz)<1.5) return true; STO.obj='Pristaň v kruhu'; return false; } }); S.timer(0); S.bar(0);
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); const o=stmSide(car); C.put('vlado',6,o*6,[4,o*7],'hips'); C.put('hero',3.8,o*7.2,[6,o*6]);
          C.shot([19,o*15,4],[2,o*3,2],{ p2:[15,o*13,3], t:6, fov:48 }); await C.say('vlado','To je ten ventil, čo sme minulý rok odpísali ako ukradnutý.');
          C.auto(); await C.say('hero','Takže je namontovaný, ukradnutý aj doručený?');
          await C.say('vlado','A trikrát zaplatený. Desať percent z každej platby ide nejakej nadácii.');
          await C.say('hero','A. D.',{ cam:'near' });
          await C.say('vlado','Ty to vieš a ešte ťa neprepustili?',{ cam:'near' });
        });
      } }
  ] });
STO_MIS.push({
  id:'kufrik', a:3, side:'d', act:'3. kapitola · Dostavba', name:'Presné meranie', ic:'💼', mk:'M', who:'magda', pose:'cross', pl:'parkovisko pri stanici', spot:STM_DOST, need:['balik'], gain:{ eur:1200, d:1 }, own:true,
  info:'Do Levíc prišiel inšpektor Presný a nedá sa podplatiť. Dostavba chce aspoň jeho kufrík s meraniami.',
  ph:[
    { at:async S=>{ S.time('day'); S.foot(-511.9,516.3,2.69,false); },
      run:async S=>{ await S.scene(async C=>{
        C.at(...STM_DOST_O); C.put('odklad',0,-1.1,[-2.2,.2]); C.put('magda',.2,1.1,[-2.2,.2],'cross'); C.put('hero',-2.3,.2,[0,0]); C.auto();
        await C.say('odklad','Prišiel inšpektor. Volá sa Presný.');
        await C.say('hero','To je priezvisko?');
        await C.say('odklad','Bohužiaľ, aj povaha.',{ cam:'near' });
        await C.say('magda','Víno nevzal. Obálku nevzal. Vrátil nám aj pero. V kufríku má merania štvrtého bloku.');
        await C.say('magda','Náš človek mu ho dnes na námestí vezme. Vy ho od neho prevezmete.');
        await C.say('hero','A čo keď si ho nechá?');
        await C.say('magda','Lojzo? Ten by si nenechal ani vlastné meno.',{ cam:'near' });
      }); } },
    { trip:{ x:488, z:-391.5, txt:'Choď na Námestie hrdinov', sub:'Lojzo tam má pre teba kufrík' }, at:async S=>{ S.time('day'); S.foot(488,-391.5,-.4,false); S.weapon('fist'); },
      run:async S=>{
        S.weapon('fist'); const Z=S.act('zlodej'), I=S.act('presny'); actPut(Z,512,-402,2.4); actHold(Z,actProp('case'),-1); actPut(I,519,-411,2.4); I.mode='point'; S.obj('Prevezmi kufrík od Lojza'); S.mark(()=>({ x:Z.x, z:Z.z, y:Z.y }),{ arrow:true, top:2.4 });
        await S.wait(1); S.talk('presny','Zlodej! To je služobný kufrík! Má inventárne číslo!',I); S.call('magda','Lojzo mi nedvíha telefón. Asi dostal lepšiu ponuku. Bežte!');
        const L=S.path({ x:512, z:-402 },{ x:60, z:-560 }); await stmCatch(S,Z,L.slice(1),'Chyť Lojza s kufríkom',{ v:6.1, end:'Lojzo predal kufrík Riťúlii' });
        await S.scene(async C=>{
          C.at(Z.x,Z.z,Z.h+Math.PI); C.put('zlodej',0,0,[2,0],'handsup'); C.put('hero',1.9,.2,[0,0]); C.auto();
          await C.say('zlodej','Dobre, dobre! Riťúlia dáva dvojnásobok. A burek!');
          const P=C.put('presny',6.4,-2.2,[1.9,.2]); C.go('presny',[[3.4,-1.3]],2.4,'idle'); C.shot([-1.5,2,1.75],[3.2,-1,1.35],{ t:3, fov:44 }); await C.until(()=>!P.path); C.auto(); await C.say('presny','To je môj kufrík. Inventárne číslo štrnásť, lomeno C.',{ to:'hero' });
          stmRing(); await C.wait(.9); await C.say('magda','Máte ho? Výborne. Nikomu ho nedávajte. Najmä nie majiteľovi.',{ off:true });
        });
        const m=await S.ask('V kufríku sú skutočné merania štvrtého bloku. Komu ho dáš?','Inšpektorovi','Magde'); S.flag('kufrik',m? 1 : 0);
        await S.scene(async C=>{
          C.at(Z.x,Z.z,Z.h+Math.PI); C.put('hero',1.9,.2,[2.8,-1.5]); C.put('presny',2.9,-1.6,[1.9,.2]); C.auto();
          if(m){ await C.say('presny','Vy mi ho vraciate? V tomto meste?',{ to:'hero' }); await C.say('hero','Koľko ste namerali?',{ to:'presny' }); await C.say('presny','Osemdesiatšesť percent. Nie deväťdesiatdeväť.',{ to:'hero' }); await C.say('hero','A tých trinásť?',{ to:'presny' }); await C.say('presny','Percentá sa tu kradnú tiež. Desať z nich má meno: A. D.',{ to:'hero', cam:'near' }); }
          else{ await C.say('hero','Je mi ľúto. Mám prácu na dobu neurčitú.',{ to:'presny' }); await C.say('presny','Aj ja som mal. V každom okrese trochu inú.',{ to:'hero' }); await C.say('hero','Osemdesiatšesť percent. A príloha: provízia pre A. D.',{ vo:true }); await C.say('presny','Čítali ste to. Teraz to už viete aj vy.',{ to:'hero', cam:'near' }); }
        });
      } }
  ] });
// posledné kilometre cesty do Mochoviec, koniec je na ceste pred vrátnicou
function stmKonvoj(S){ const F=S.path({ x:-4779, z:-3210 },{ x:-10788, z:-4428 }); return stmRest(F.slice(0,F.findIndex(p=>Math.hypot(p.x+10789,p.z+4407)<9)+1),-2900); }
STO_MIS.push({
  id:'konvoj', a:3, side:'d', noRescue:true, act:'3. kapitola · Dostavba', name:'Dokumentácia', ic:'🛡️', mk:'O', who:'odklad', pose:'idle', pl:'parkovisko pri stanici', spot:STM_DOST, need:['balik'], gain:{ eur:2600, d:1 }, own:true,
  info:'Dva kamióny s najcennejším nákladom dostavby idú do Mochoviec. Riťúlia ich chce zastaviť. Beťár dostal BVP z vyradeného majetku.',
  ph:[
    { trip:S=>{ const B=stmAlong(stmKonvoj(S),11); return { x:B.x, z:B.z, txt:'Choď ku konvoju na ceste do Mochoviec', sub:'kamióny aj BVP čakajú pri ceste' }; }, at:async S=>{ S.time('dawn'); const L=stmKonvoj(S), B=stmAlong(L,11); S.drive('bvp',B.x,B.z,B.h); STO.d.L=L; },
      run:async S=>{
        const L=STO.d.L, tr=[66,40].map(m=>{ const B=stmAlong(L,m); return S.car('truck',B.x,B.z,B.h,{ mode:'park', hp:90, tough:true, ff:.06, mk:'#4fc3ff', pts:L.slice(Math.max(0,B.i-1)) }); }); await S.wait(.2);
        await S.scene(async C=>{
          C.at(car.x,car.z,car.h); const o=stmSide(car); C.put('odklad',1.2,o*4.4,[-1,o*5]); C.put('magda',-.4,o*3.4,[-1.2,o*5.2],'cross'); C.put('hero',-1.4,o*5.6,[1,o*4.4]);
          C.shot([11,o*9,3],[-3,o*1.5,1.6],{ p2:[9,o*8,2.4], t:6, fov:48 }); await C.say('odklad','Dnes ide najcennejší náklad celej dostavby. Dva kamióny.');
          C.auto(); await C.say('hero','Palivo?');
          await C.say('odklad','Horšie. Dokumentácia.',{ cam:'near' });
          await C.say('magda','Riťúlia ju chce spáliť. Preto máte toto.');
          await C.say('hero','Kde ste vzali BVP?');
          await C.say('magda','Armáda ho vyradila. My sme ho zaradili. Do nákladov.',{ cam:'near' });
        });
        const near=()=>{ let b=null, bd=1e9; for(const T of tr) if(T.active && T.sto && !T.sto.dead){ const d=Math.hypot(T.x-car.x,T.z-car.z); if(d<bd){ bd=d; b=T; } } return b||car; }; let arr=0;
        tr.forEach((T,k)=>Object.assign(T.sto,{ mode:'path', v:11.5, polite:true, stopAt:k? 31 : 3, onEnd:()=>{ arr++; }, onDead:()=>stoFail('Kamión s dokumentáciou zhorel') }));
        S.obj('Ochráň dva kamióny','myš mieri · ľavé tlačidlo kanón · Q zbraň · drž sa pri nich'); S.mark(()=>{ const T=near(); return { x:T.x, z:T.z, y:T.y }; },{ arrow:true, top:5 }); let wave=0; const tot=L.reduce((a,p,i)=>i? a+Math.hypot(p.x-L[i-1].x,p.z-L[i-1].z) : 0,0), W=[[.05,'e46','felicia'],[.27,'hummer','e46'],[.5,'hummer','hummer'],[.72,'hummer','e46','hummer']];
        // koľko metrov trasy má za sebou
        const pos=V=>{ let s=0, b=0, bd=1e9; for(let i=1;i<L.length;i++){ const l=Math.hypot(L[i].x-L[i-1].x,L[i].z-L[i-1].z), c=segClosest(V.x,V.z,L[i-1].x,L[i-1].z,L[i].x,L[i].z); if(c.d<bd){ bd=c.d; b=s+c.t*l; } s+=l; } return b; };
        S.step(()=>{ const T=tr.filter(q=>q.active && q.sto && !q.sto.dead); if(!T.length) return; const lo=T.reduce((a,b)=>a.sto.hp<b.sto.hp? a : b); S.bar('Kamióny',lo.sto.hp/lo.sto.hp0); const wt=T.some(V=>V.v<.6 && !V.sto.stop && Math.hypot(V.x-car.x,V.z-car.z)<16 && (car.x-V.x)*Math.cos(V.h)+(car.z-V.z)*Math.sin(V.h)>3); STO.sub= Math.hypot(near().x-car.x,near().z-car.z)>260? 'kamióny sú bez ochrany, vráť sa k nim!' : wt? 'stojíš kamiónom v ceste, pusti ich' : 'myš mieri · ľavé tlačidlo kanón · Q zbraň · drž sa pri nich';
          const bl=STO.cars.find(C=>C.active && C.sto && C.sto.blk && !C.sto.dead); for(const V of T) V.sto.stop=!!bl && Math.hypot(V.x-bl.x,V.z-bl.z)<80;      // pred zátarasom kamióny počkajú, kým ho hráč neodstráni
          if(wave>=W.length || arr || pos(T[0])<W[wave][0]*tot) return; const block=wave===2, m0=block? pos(T[0])+170 : pos(T[T.length-1])-130;
          W[wave].slice(1).forEach((k,i)=>{ const B=stmAlong(L,Math.max(2,block? m0+i*7 : m0-i*14)), G=T[i%T.length]; S.car(k,B.x-Math.sin(B.h)*(block? i*3-1.5 : 0),B.z+Math.cos(B.h)*(block? i*3-1.5 : 0),B.h+(block? 1.4 : 0),{ mode:block? 'park' : 'chase', blk:block, v:21, v0:block? 0 : 14, hp:k==='hummer'? 16 : 10, gap:9, side:i%2? 1 : -1, fling:block? { x:-Math.sin(B.h)*(i? 7 : -7), z:Math.cos(B.h)*(i? 7 : -7) } : null, at:()=>({ x:G.x, z:G.z, y:G.y, v:G.v }), gun:{ dmg:1.2, range:block? 90 : 46, rate:2, at:()=>G.active && G.sto && !G.sto.dead && Math.random()<.6? { x:G.x, z:G.z, y:G.y } : { x:car.x, z:car.z, y:car.y } }, color:[0x15161a,0x6a1a1a,0x2a2d34][i], mk:'#ff3b30' }); });
          wave++; showMsg(block? '⚠️ Zátaras! Obíď kamióny a rozstrieľaj ho' : '⚠️ Útok Riťúlie – vlna '+wave+'/'+W.length,1900); if(wave===2) S.call('valibuk','Beťár! My sme mali byť kamaráti! Zapáľ to a ideme na pivo!'); if(block) S.call('magda','Cesta je zablokovaná. Uvoľnite ju, prosím. Kanónom.'); });
        await S.until(()=>arr>=2); S.mark(null); S.bar(0); for(const C of STO.cars.slice()) if(!tr.includes(C)) stoCarFree(C); const Z=tr[0];
        await S.scene(async C=>{
          C.at(Z.x,Z.z,Z.h); const o=stmSide(Z); C.put('vlado',2.4,o*4.6,[.2,o*4.9]); C.put('hero',.2,o*4.9,[2.4,o*4.6]); C.shot([10,o*10,3],[0,o*3,1.5],{ p2:[8,o*9,2.4], t:5.5, fov:46 });
          await C.say('vlado','Osemnásť ton šanónov. Všetky prázdne.');
          C.auto(); await C.say('hero','Strieľali na mňa kvôli prázdnym šanónom?');
          await C.say('vlado','Na každom je nadpis. Audit chodí len popri polici.');
          await C.say('hero','Jeden prázdny nie je. Zápisnica: každý piatok o ôsmej, kaštieľ Kalinčiakovo. Päť podpisov.');
          await C.say('vlado','Ďuso, Odklad, Mačiak, Nevoľník. A ten piaty má len iniciály.',{ cam:'near' });
        });
      } }
  ] });

/* ================= 4. KAPITOLA – JEDEN STÔL ================= */
/* Stráže s baterkami: L = [{ w:[[x,z],…] obchôdzka, h (stojaca stráž), t }]. Hráča pešo zbadajú v kuželi svetla alebo tesne pri sebe, beh je počuť ďalej;
   podozrenie rastie, kým je na očiach, a po naplnení misia zlyhá. */
function stmGuards(S, L, why, max){
  const R={ sus:0, off:false, G:[] }, T=max||1.35; for(const q of L){ const i=R.G.length, A=S.man(STO_LOOKS.sec(i),q.w[0][0],q.w[0][1],q.h||0,'idle'); actHold(A,actProp('radio'),-1); R.G.push({ A, w:q.w, k:1, t:q.t||1.2, torch:stmTorch(A,.55), h0:q.h||0 }); }
  S.step(dt=>{ let see=0; for(const g of R.G){ const A=g.A; g.torch(); if(R.off) continue; if(g.w.length<2) A.h=g.h0+Math.sin(STO.t*.55)*.75; else if(!A.path){ g.t-=dt; if(g.t<=0){ g.t=1.5+Math.random()*1.5; const p=g.w[g.k++%g.w.length]; actGo(A,[{ x:p[0], z:p[1] }],1.3); } }
      const dx=car.x-A.x, dz=car.z-A.z, d=Math.hypot(dx,dz)||1, f=(dx*Math.cos(A.h)+dz*Math.sin(A.h))/d, run=Math.hypot(FOOT.vx,FOOT.vz)>4.4; if((d<(run? 16 : 12) && f>.64 || d<(run? 4.6 : 1.9)) && !losBlocked(A.x,A.z,car.x,car.z)) see=Math.max(see,d<6? 2.1 : 1); }
    if(R.off) return; R.sus=Math.max(0,R.sus+(see || -.6)*dt); S.bar(R.sus>.04? 'Stráž si ťa všíma' : '',1-R.sus/T); if(R.sus>=T) stoFail(why); });
  return R;
}
// stôl v záhrade kaštieľa: obrus, päť stoličiek, lampáš, fľaše; h = kam sa díva predseda
const STM_STOL={ x:4259.5, z:1926.5, h:2.36 };
const STM_STOL_M=[['prebendar',-1.02,0,[3,0]],['blaze',-1.02,-1.3,[3,-1]],['odklad',-1.02,1.3,[3,1]],['maciak',0,-2.55,[0,2]],['nevolnik',0,2.55,[0,-2]]];
function stmTable(S){
  const g=new THREE.Group(), B=stoBoxMesh, O=STM_STOL, w=0xf2ecdc, d=0x4a3222; g.add(B(4.3,.05,1.2,w,0,.76,0)); g.add(B(4.34,.4,1.24,w,0,.57,0)); for(const x of [-1.9,1.9]) g.add(B(.1,.4,.9,d,x,.2,0));
  const ch=(x,z,r)=>{ const q=new THREE.Group(); q.add(B(.5,.06,.48,d,0,.47,0)); q.add(B(.5,.62,.05,d,0,.8,-.23)); for(const a of [-.21,.21]) for(const b of [-.2,.2]) q.add(B(.05,.45,.05,d,a,.23,b)); q.position.set(x,0,z); q.rotation.y=r; g.add(q); }; for(const x of [-1.3,0,1.3]) ch(x,-1.05,0); ch(2.58,0,-Math.PI/2); ch(-2.58,0,Math.PI/2);
  const cy=(r,h,c,x,y,z)=>{ const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,12),new THREE.MeshLambertMaterial({ color:c })); m.position.set(x,y,z); g.add(m); return m; }; for(const x of [-1.75,-1.3,0,1.3,1.75]){ cy(.13,.015,0xffffff,x,.795,-.3); cy(.032,.13,0xd8e4ea,x+.2,.85,-.2); } for(const [x,c] of [[-.6,0x1d3a24],[.62,0x3a1420],[.8,0x1d3a24]]){ cy(.042,.24,c,x,.9,.12); cy(.015,.1,c,x,1.06,.12); }
  const lm=new THREE.MeshBasicMaterial({ color:0xffd98a }); lm.userData.glow=true; const l=new THREE.Mesh(new THREE.BoxGeometry(.14,.2,.14),lm); l.position.set(0,.9,.15); g.add(l); g.add(B(.2,.03,.2,0x1c1c1c,0,1.02,.15)); g.add(B(.2,.03,.2,0x1c1c1c,0,.8,.15));
  const gm=new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(texCanvas(64,64,(q,W,H)=>{ const r=q.createRadialGradient(W/2,H/2,1,W/2,H/2,W/2); r.addColorStop(0,'rgba(255,214,140,.5)'); r.addColorStop(1,'rgba(255,190,90,0)'); q.fillStyle=r; q.fillRect(0,0,W,H); })), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }); gm.userData.glow=true; const f=new THREE.Mesh(new THREE.PlaneGeometry(11,11),gm); f.rotation.x=-Math.PI/2; f.position.y=.12; f.renderOrder=5; g.add(f);
  S.prop(g,O.x,O.z,O.h,{ hl:1.2, hw:2.7, ht:1.1 });
}
STO_MIS.push({
  id:'stol', a:4, act:'4. kapitola · Jeden stôl', name:'Jeden stôl', ic:'🍷', mk:'Z', who:'zuza', pose:'phone', pl:'Námestie hrdinov', spot:STM_NAM, need:sv=>sv.side==='c'? !!(sv.done.zelen && sv.done.kuchar && sv.done.jazda) : sv.side==='d' && !!(sv.done.balik && sv.done.kufrik && sv.done.konvoj), gain:{ eur:0 }, own:true,
  info:'Novinárka Zuza zistila, že v kaštieli v Kalinčiakove je dnes večer jediná rezervácia. Päť stoličiek pri jednom stole.',
  ph:[
    { trip:{ x:4197, z:1970.5, txt:'Choď ku kaštieľu v Kalinčiakove', sub:'Zuza a Kika čakajú pri ceste' }, at:async S=>{ S.time('night'); S.foot(4197,1970.5,-.2,false); S.park('m5',4188.5,1944,1.57,{ lock:true }); },
      run:async S=>{
        S.weapon('fist'); stmTable(S); const O=STM_STOL, c=Math.cos(O.h), n=Math.sin(O.h); for(const [id,f,s] of STM_STOL_M){ const A=S.act(id); actPut(A,O.x+c*f-n*s,O.z+n*f+c*s,O.h+(s<-2? Math.PI/2 : s>2? -Math.PI/2 : 0)); A.mode='sit'; } S.act('blaze').talk=999;
        const G=stmGuards(S,[{ w:[[4213,1959],[4240,1959.5]] },{ w:[[4248,1944],[4272,1946]], t:3 },{ w:[[4218,1937],[4217,1957]], t:2 },{ w:[[4267,1931]], h:.9 }],'Stráž ťa zbadala. Stôl sa rozišiel skôr, než niečo povedal');
        await S.scene(async C=>{
          C.at(4197,1970,-.35); C.put('zuza',0,-1,[2.3,0]); C.put('kika',.1,1.1,[2.3,0],'phone'); actHold(S.act('kika'),actProp('phone'),-1); C.put('hero',2.4,0,[0,0]);
          C.shot([-7,-3.4,2.7],[14,1,2.2],{ p2:[-4.6,-2.6,2], t:7, fov:46 }); await C.say('zuza','Kaštieľ v Kalinčiakove. Dnes večer jediná rezervácia. Päť stoličiek.');
          C.auto(); await C.say('kika','Ďuso, Odklad, primátor, náčelník… a piata?');
          await C.say('zuza','Piatu platí Nadácia A. D.',{ cam:'near' });
          await C.say('hero','Idem dnu.');
          await C.say('kika','Telefón nechaj zapnutý, nahrávam každé slovo. A preboha, vypni si zvonenie.',{ to:'hero' });
          await C.say('hero','Mne aj tak nikto nevolá.',{ cam:'near' });
        });
        await S.goto({ x:4249.4, z:1935.8 },{ txt:'Dostaň sa k stolu v záhrade kaštieľa', sub:'vyhýbaj sa svetlu bateriek · nebež, beh je počuť', foot:true, r:1.9 }); G.off=true; S.bar(0);
        await S.scene(async C=>{
          C.at(O.x,O.z,O.h); S.act('blaze').talk=0; for(const [id,f,s,to] of STM_STOL_M) C.put(id,f,s,to,'sit'); C.put('hero',12.6,-.6,[0,0],'kneel'); actHold(S.act('hero'),actProp('phone'),-1);
          C.shot([14.6,-1.9,1.95],[0,0,.95],{ p2:[13.1,-1.6,1.6], t:7, fov:30 }); await C.say('prebendar','Naľavo Riťúlia, napravo Dostavba. A účet platia obe.');
          C.shot([2.3,-2.4,1.5],[-1,-1,1.15],{ t:6, fov:36 }); await C.say('blaze','Moji ľudia sa bijú s jeho ľuďmi. Stojí ma to peniaze.',{ to:'odklad' });
          C.shot([2.3,2.4,1.5],[-1,1,1.15],{ t:6, fov:36 }); await C.say('odklad','Mňa tiež. A harmonogram.',{ to:'blaze' });
          C.shot([2.7,0,1.42],[-1,0,1.2],{ p2:[2,0,1.36], t:8, fov:32 }); await C.say('prebendar','Výborne. Kým sa bijete, nikto nepočíta. A my berieme desať percent z oboch.');
          C.shot([.9,.9,1.6],[0,-2.5,1.15],{ t:5, fov:36 }); await C.say('maciak','A keď na to ľudia prídu?',{ to:'prebendar' });
          C.shot([2,0,1.36],[-1,0,1.22],{ p2:[1.6,0,1.33], t:7, fov:30 }); await C.say('prebendar','Potom založíme novú stranu. Asociálni demokrati boli tiež noví.');
          C.shot([10.5,-2.2,1.85],[12.6,-.6,1.72],{ t:5, fov:36 }); await C.say('hero','A. D. Asociálni demokrati.',{ vo:true });
          C.shot([.9,-.9,1.6],[0,2.5,1.15],{ t:5, fov:36 }); await C.say('nevolnik','A čo ten chlapec s čiapkou? Pracuje pre všetkých.',{ to:'prebendar' });
          C.shot([2.7,0,1.42],[-1,0,1.2],{ t:6, fov:32 }); await C.say('prebendar','Všetko hodíme naňho. Má na to presne tú správnu čiapku.');
          C.shot([10.5,-2.2,1.85],[12.6,-.6,1.74],{ p2:[10.9,-1.9,1.8], t:5, fov:34 }); stmRing(1.6); await C.wait(1.3); await C.say('sichta','Haló, tu ZF. Stále nám dlhuješ osemdesiat centov!',{ off:true });
          C.shot([2.6,-3.2,1.9],[-.6,.6,1.1],{ t:4, fov:44 }); for(const [id] of STM_STOL_M){ const A=S.act(id); A.mode=id==='nevolnik'? 'point' : 'idle'; A.look=S.act('hero'); } await C.say('nevolnik','Kto je tam?!');
          await C.say('kika','Mám to celé. Zmizni odtiaľ!',{ off:true });
        });
      } },
    { cut:true, at:async S=>{ S.time('night'); for(const A of STO.men.slice()) stoManFree(A); if(!STO.boxes.length) stmTable(S); for(const P of STO.park.slice()) stoParkFree(P); S.foot(4248.6,1938.5,2.2,false); S.weapon('pistol'); S.park('m5',4188.5,1944,1.57); },
      run:async S=>{
        S.weapon('pistol'); [[4265,1930,2.4],[4270,1941,2.9],[4246,1963,3.1],[4212,1950,1.2]].forEach(([x,z,h],i)=>{ const p=stmFree(x,z), E=S.foe(p.x,p.z,h,{ look:STO_LOOKS.sec(i), w:i===1? 'smg' : 'gun', hp:3, see:60, dk:.65, who:'ochranka' }); stoFoeAlert(E,i===0? undefined : false); E.cd=1.8+i*.8; });
        S.call('nevolnik','Zavrite brány! Volám všetky hliadky. Aj tie na dovolenke!'); S.call('kika','Auto je za stodolou. Bež!');
        await S.goto(()=>stoVehWhere('m5')||{ x:car.x, z:car.z },{ txt:'Utekaj k autu za stodolou', sub:'Shift = šprint · strieľaj, ak ti stoja v ceste', veh:'m5', r:9e3 });
        S.obj('Odvez nahrávku do dielne','stras políciu aj ochranku'); S.mark(STM_CIEL,{ r:7 }); stmCrew(S,[['zuza',0,1.7,'phone'],['kika',-1.7,1.1,'cross'],['dodo',-1.2,-.8,'hips']]); const at=stmTrail(S); let n=0, ct=8; await S.wait(17); S.police(2,'Náčelník poslal všetky hliadky okresu!',{ see:125, hide:9, max:3, noGun:true });
        S.step(dt=>{ ct-=dt; if(n<2 && ct<=0 && STO.cars.filter(C=>C.active && C.sto && !C.sto.dead).length<2){ const B=at(70); if(B.m<50) return; ct=11; S.car(n%2? 'hummer' : 'e46',B.x,B.z,B.h,{ mode:'chase', v:31, v0:20, hp:n%2? 16 : 10, gap:7, side:n%2? 1 : -1, gun:{ dmg:.3, range:44, rate:3.2 }, color:0x15161a, mk:'#ff3b30', who:'ochranka' }); n++; } });
        S.wait(16).then(()=>{ S.call('prebendar','Chlapče, viem byť vďačný. Koľko chceš? Dve eurá? Na hodinu!'); S.call('hero','Za dve eurá som už robil.',{ fx:null }); }).catch(()=>{});
        await S.goto(STM_CIEL,{ txt:'Odvez nahrávku do dielne', sub:'stras políciu aj ochranku', veh:'m5', r:7, stop:true, cond:()=>{ if(!POLICE.on) return true; STO.obj='S políciou za chrbtom nie'; return false; } }); for(const Q of STO.cars.slice()) stoCarFree(Q);
        const P=stoCarSpot(STP_DODO.x,STP_DODO.z); S.drive('m5',P.x,P.z,P.h);      // auto odstavené pri ceste, vo dvore by stálo uprostred scény
        await S.scene(async C=>{
          stpScene(C); C.put('zuza',0,1.7,[1.6,-.2],'phone'); C.put('kika',-1.7,1.1,[1.6,-.2],'cross'); C.put('dodo',-1.2,-.8,[1.6,-.2],'hips'); C.put('hero',1.8,-.2,[-.4,1]); C.shot([7,-4.4,2.7],[0,.4,1.2],{ p2:[5.4,-3.4,2.1], t:6, fov:44 });
          await C.say('zuza','Keď to vytlačím, do rána skúpia celý náklad.'); C.auto();
          await C.say('kika','Treba to pustiť naživo. Na námestí, pred všetkými.');
          await C.say('dodo','Tam bude Nevoľník so všetkým, čo má.');
          await C.say('hero','Tak pôjdeme s niečím, čo nezastaví.',{ cam:'near' });
          await C.say('dodo','Mám kamaráta v kasárňach. Dlhuje mi za karburátor.',{ cam:'near' });
        });
      } }
  ] });
// námestie v deň prenosu: prenosový voz, obrazovka na konštrukcii, reproduktory a ľudia
const STM_VOZ={ x:485, z:-416, h:.35 };
function stmStage(S, on){
  const B=stoBoxMesh, V=STM_VOZ, dk=0x1c2027, v=new THREE.Group(); v.add(B(1.95,1.95,3.7,0xf4f4f0,0,1.4,-.5)); v.add(B(1.95,1.2,1.4,0xf4f4f0,0,1,2)); const ws=B(1.7,.62,.06,0x1c2530,0,1.92,1.42); ws.rotation.x=-.5; v.add(ws); v.add(B(1.98,.3,5.1,0xe8a020,0,.95,.1)); v.add(B(1.2,.08,1.2,0x9aa0a6,0,2.42,-.9)); const dish=new THREE.Mesh(new THREE.SphereGeometry(.75,18,8,0,Math.PI*2,0,.95),new THREE.MeshLambertMaterial({ color:0xe6e6e6, side:THREE.DoubleSide })); dish.position.set(0,3.2,-.9); dish.rotation.x=-2.21; v.add(dish); v.add(B(.08,.8,.08,0x8a9096,0,2.8,-.9)); for(const x of [-.9,.9]) for(const z of [-1.5,1.7]){ const w=new THREE.Mesh(new THREE.CylinderGeometry(.36,.36,.24,16),new THREE.MeshLambertMaterial({ color:0x141518 })); w.rotation.z=Math.PI/2; w.position.set(x,.36,z); v.add(w); }
  const tx=new THREE.CanvasTexture(texCanvas(256,64,(g,w,h)=>{ g.fillStyle='#f4f4f0'; g.fillRect(0,0,w,h); g.fillStyle='#b01818'; g.font='900 44px Segoe UI, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('PRIAMY PRENOS',w/2,h*.55,w*.94); })); for(const s of [1,-1]){ const m=new THREE.Mesh(new THREE.PlaneGeometry(2.9,.72),new THREE.MeshLambertMaterial({ map:tx })); m.position.set(s*.985,1.85,-.5); m.rotation.y=s*Math.PI/2; v.add(m); } S.prop(v,V.x,V.z,V.h,{ hl:2.6, hw:1.05, ht:2.4 });
  const T=on=>texCanvas(640,360,(g,w,h)=>{ if(!on){ const c=['#c8c8c8','#c8c820','#20c8c8','#20c820','#c820c8','#c82020','#2020c8']; c.forEach((q,i)=>{ g.fillStyle=q; g.fillRect(i*w/7,0,w/7+1,h); }); g.fillStyle='#101418'; g.fillRect(w*.2,h*.38,w*.6,h*.24); g.fillStyle='#fff'; g.font='700 40px Segoe UI, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('PRENOS O CHVÍĽU',w/2,h/2,w*.56); return; }
    const q=g.createLinearGradient(0,0,0,h); q.addColorStop(0,'#0c1526'); q.addColorStop(1,'#1c3020'); g.fillStyle=q; g.fillRect(0,0,w,h); g.fillStyle='rgba(255,205,120,.24)'; g.beginPath(); g.ellipse(w/2,h*.62,w*.42,h*.3,0,0,7); g.fill(); [[.14,'#e6e0d2'],[.32,'#e6e0d2'],[.5,'#17181c'],[.68,'#4a4f57'],[.86,'#25304a']].forEach(([x,c],i)=>{ g.fillStyle=c; g.beginPath(); g.ellipse(w*x,h*.66,40,62,0,0,7); g.fill(); g.fillStyle='#e0aa86'; g.beginPath(); g.arc(w*x,h*.42,25,0,7); g.fill(); if(i===2){ g.strokeStyle='#e8413a'; g.lineWidth=5; g.beginPath(); g.arc(w*x,h*.42,40,0,7); g.stroke(); } }); g.fillStyle='#efe8d6'; g.fillRect(w*.06,h*.68,w*.88,h*.13); g.fillStyle='#c01c1c'; g.fillRect(18,16,122,38); g.fillStyle='#fff'; g.font='800 26px Segoe UI, Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('NAŽIVO',79,36); g.fillStyle='rgba(8,12,20,.86)'; g.fillRect(0,h*.86,w,h*.14); g.fillStyle='#ffd23f'; g.font='800 30px Segoe UI, Arial, sans-serif'; g.fillText('JEDEN STÔL, PÄŤ STOLIČIEK, DESAŤ PERCENT',w/2,h*.935,w*.95); });
  const mk=k=>new THREE.CanvasTexture(T(k)), m=new THREE.MeshBasicMaterial({ map:mk(!!on) }); m.userData.glow=true; const g=new THREE.Group(), sc=new THREE.Mesh(new THREE.PlaneGeometry(7.2,4.05),m); sc.position.set(0,4.4,.16); g.add(sc); g.add(B(7.6,4.45,.24,dk,0,4.4,0)); for(const x of [-3.4,3.4]){ g.add(B(.24,6.6,.24,0x8a9096,x,3.3,-.2)); g.add(B(.24,.24,2.2,0x8a9096,x,.12,-.4)); g.add(B(1,3,.9,dk,x+(x<0? -1.2 : 1.2),1.5,.1)); for(const y of [.8,2.1]) g.add(B(.74,.74,.05,0x0b0c0f,x+(x<0? -1.2 : 1.2),y,.57)); }
  S.prop(g,499.5,-423.6,0,{ hl:.8, hw:5.4, ht:6.6 }); return { live:()=>{ m.map=mk(true); m.needsUpdate=true; } };
}
// Jožov vysokozdvižný vozík
function stmLift(){
  const g=new THREE.Group(), B=stoBoxMesh, y=0xe8a820, d=0x24272c; g.add(B(1.15,.7,1.7,y,0,.75,-.2)); g.add(B(1.1,.12,1.2,d,0,2.15,-.2)); for(const x of [-.5,.5]) for(const z of [-.75,.35]) g.add(B(.07,1.1,.07,d,x,1.6,z)); for(const x of [-.32,.32]){ g.add(B(.1,2.6,.12,d,x,1.4,.85)); g.add(B(.12,.06,1.1,0x9aa0a6,x,.16,1.45)); } for(const x of [-.5,.5]) for(const z of [-.75,.5]){ const w=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.22,14),new THREE.MeshLambertMaterial({ color:0x121315 })); w.rotation.z=Math.PI/2; w.position.set(x,.3,z); g.add(w); } g.add(B(1.2,.12,1,0x9a7444,0,.26,1.5)); return g;
}
STO_MIS.push({
  id:'finale', a:4, act:'4. kapitola · Jeden stôl', name:'Priamy prenos', ic:'📺', mk:'K', who:'kika', pose:'phone', pl:'kasárne', spot:{ x:-556, z:-128, h:.9 }, need:['stol'], gain:{ eur:1 }, own:true, noRescue:true,
  info:'O desiatej pôjde nahrávka na obrazovku na Námestí hrdinov. Náčelník zavrel celé centrum. V kasárňach však majú v inventári o jedno BVP viac.',
  ph:[
    { at:async S=>{ S.time('dawn'); S.foot(-556,-124,.5,false); S.park('bvp',-549,-137,.52,{ lock:true }); },
      run:async S=>{ await S.scene(async C=>{
        C.at(-557,-129,.4); C.put('zuza',0,-1.8,[2.2,.2],'phone'); C.put('kika',-.5,-.2,[2.2,.2],'cross'); C.put('dodo',0,1.5,[2.2,.2],'hips'); C.put('hero',2.4,.2,[0,0]);
        C.shot([-8,6,3],[7,-6,1.3],{ p2:[-5.4,4.6,2.2], t:7, fov:48 }); await C.say('zuza','O desiatej zapnem prenos. Nahrávka pôjde na veľkú obrazovku aj do reproduktorov.');
        C.auto(); await C.say('kika','Nevoľník dal zavrieť centrum. Tri zátarasy. Vraj praskla voda.');
        await C.say('hero','A čo máme my?');
        await C.say('dodo','Kasárne majú v inventári o jedno BVP viac. Papierovo neexistuje.',{ cam:'near' });
        await C.say('hero','Konečne niečo, čo v tomto okrese neexistuje, a predsa funguje.');
        await C.say('kika','Kanónom len do áut. Na námestí sú ľudia.',{ to:'hero' });
      }); } },
    { trip:{ veh:'bvp', txt:'Nastúp do BVP', sub:'E = nasadnúť' }, at:async S=>{ S.time('dawn'); S.drive('bvp',-552,-139,.52); },
      run:async S=>{
        const L=S.path({ x:-560, z:-150 },{ x:492, z:-392 }), tot=L.reduce((a,p,i)=>i? a+Math.hypot(p.x-L[i-1].x,p.z-L[i-1].z) : 0,0), jo=!!STO.sv.flag.jozo;
        [.3,.56,.82].forEach((u,k)=>{ const B=stmAlong(L,u*tot), c=Math.cos(B.h), n=Math.sin(B.h), P=(f,s)=>({ x:B.x+c*f-n*s, z:B.z+n*f+c*s }), sd=jo && k===1; for(const i of [-1,1]){ const p=P(sd? i*4 : i*.8,sd? 8 : i*2.7-1.7); S.car('hummer',p.x,p.z,B.h+(sd? .3*i : Math.PI/2-.12*i),{ mode:'park', hp:sd? 3 : 14, color:0x15161a, mk:sd? undefined : '#ff3b30', fling:{ x:-n*i*7, z:c*i*7 }, gun:sd? null : { dmg:1, range:62, rate:2.6 }, who:'zátaras' }); }
          if(sd){ const p=P(-3,5.4), A=S.act('jozo'); S.prop(stmLift(),p.x,p.z,B.h+Math.PI,{ hl:1.6, hw:.7, ht:2.2 }); const q=P(-6.5,4.6); actPut(A,q.x,q.z,B.h+Math.PI); A.mode='wave'; let done=false; S.step(()=>{ if(!done && Math.hypot(car.x-B.x,car.z-B.z)<230){ done=true; S.call('jozo','Beťár! Vrátil som sa ti splatiť dlh. Druhý zátaras som odviezol na palete!'); } }); return; }
          for(let i=0;i<3;i++){ const p=P(6+i*2.4,(i-1)*4.6-1), q=stmFree(p.x,p.z); S.foe(q.x,q.z,B.h+Math.PI,{ look:STO_LOOKS.goon(i+k*3), w:i===1? 'smg' : 'gun', guard:true, see:46, call:16, hp:3, who:'zátaras' }); } });
        S.obj('Preraz zátarasy a dostaň sa na námestie'); const say=[[.06,'nevolnik','Všetkým hliadkam! Po meste ide tank bez diaľničnej známky. Zastavte ho!'],[.08,'hliadka','Náčelník, máme tu len radar a dopravný kužeľ.'],[.1,'nevolnik','Tak ho aspoň odmerajte!'],[.42,'blaze','Beťár, zober si peniaze a choď domov. Toto nie je tvoj stôl.'],[.44,'hero','Nie. Je to všetkých stôl. Aj ho všetci zaplatili.'],[.7,'odklad','Beťár, buďte rozumný! Môžeme to odložiť?']]; let k=0;
        S.step(()=>{ if(k>=say.length) return; let s=0, b=0, bd=1e9; for(let i=1;i<L.length;i++){ const l=Math.hypot(L[i].x-L[i-1].x,L[i].z-L[i-1].z), q=segClosest(car.x,car.z,L[i-1].x,L[i-1].z,L[i].x,L[i].z); if(q.d<bd){ bd=q.d; b=s+q.t*l; } s+=l; } while(k<say.length && b/tot>say[k][0]){ S.call(say[k][1],say[k][2],say[k][1]==='hero'? { fx:null } : null); k++; } });
        await S.goto({ x:480, z:-399 },{ txt:'Preraz zátarasy a dostaň sa na námestie', sub:'myš mieri · ľavé tlačidlo kanón · Q zbraň', veh:'bvp', r:13 });
      } },
    { at:async S=>{ S.time('day'); S.drive('bvp',480,-399,-.6); },
      run:async S=>{
        S.hideProtest(); STO.d.st=stmStage(S,false); const V=STM_VOZ, put=(id,x,z,h,m)=>{ const A=S.act(id); actPut(A,x,z,h); A.mode=m; return A; }; put('zuza',488.6,-411.6,.5,'phone'); put('kika',482.6,-411.8,.8,'kneel'); for(const C of STO.cars.slice()) if(C.sto.gun) stoCarFree(C); for(const E of STO.foes) E.dead || (E.dead=true,E.T.off=true,ARMS.targets.delete(E.T),E.A.g.visible=false); STO.foes.length=0;
        S.talk('zuza','Potrebujem osemdesiat sekúnd! Drž ich od voza!',S.act('zuza')); const T=80; let p=0, w=0, far=0; const os=stoDone('osada'), foes=(L,n)=>L.forEach(([x,z],i)=>{ const q=stmFree(x,z), E=S.foe(q.x,q.z,Math.atan2(V.z-z,V.x-x),{ look:STO_LOOKS.goon(i+n), w:(i+n)%2? 'smg' : 'gun', hp:3, see:90, keep:12, who:'chlap od Nadácie' }); stoFoeAlert(E,i===0? undefined : false); });
        const car2=(k,x,z,i)=>{ const Q=S.path({ x, z },{ x:car.x, z:car.z }), B=stmAlong(Q,2); S.car(k,B.x,B.z,B.h,{ mode:'chase', v:19, v0:8, hp:k==='hummer'? 14 : 9, gap:12, side:i%2? 1 : -1, gun:{ dmg:1, range:50, rate:2.4 }, color:0x15161a, mk:'#ff3b30', who:'chlap od Nadácie' }); };
        const W=[[3,()=>{ foes([[509,-371],[514,-374],[504,-373],[519,-377]],0); S.call('nevolnik','Vypnite im prúd! Aké batérie? Tak vypnite batérie!'); }],[22,()=>{ foes([[546,-396],[548,-402],[545,-409]],1); car2('hummer',598,-449,0); }],[42,()=>{ foes([[463,-446],[468,-449],[459,-441],[474,-452]],2); S.talk('kika','Polovica je vonku! Ešte chvíľu!',S.act('kika')); }],[58,()=>{ if(os) S.call('gejza','Beťár, tu Gejza. Most sme im zavreli autami. Kto pomohol nám, tomu pomôžeme my.'); else{ car2('hummer',394,-480,0); car2('e46',598,-449,1); } foes([[520,-374],[541,-392]],3); }]];
        await S.until(dt=>{ const d=Math.hypot(car.x-V.x,car.z-V.z); if(d<46){ p+=dt; far=0; } else if((far+=dt)>14) stoFail('Prenosový voz ostal bez ochrany'); while(w<W.length && p>=W[w][0]) W[w++][1](); STO.obj='Udrž prenos v éteri'; STO.sub=d<46? 'neodchádzaj od prenosového voza' : 'vráť sa k prenosovému vozu!'; S.bar('Prenos '+Math.min(100,Math.round(p/T*100))+' %',p/T,'#4fc3ff'); if(!STO.mark) S.mark({ x:V.x+3, z:V.z+4 },{ r:4 }); return p>=T; });
        S.bar(0); STO.d.st.live(); showMsg('📺 Ste v priamom prenose!',2200); await S.clear('Zbav sa posledných chlapov Nadácie'); for(const C of STO.cars.slice()) if(C.sto.gun) stoCarFree(C); await S.wait(1);
        await S.scene(async C=>{
          for(const E of STO.foes) E.A.g.visible=false; if(!FOOT.on) C.K.hideCar=true; C.at(509.5,-425.8,0); const cr=[]; for(let i=0;i<20;i++){ const A=S.man(STO_LOOKS.cit(i),0,0,0), l=i%2? 1 : -1; C.put(A,-1+(i%5)*2+Math.random(),l*(7.6+(i%3)*1.7+Math.random()),[-9,0],i%5===0? 'phone' : i%7===3? 'cross' : 'idle'); cr.push(A); }
          const see=[-9,0]; C.put('blaze',4.6,-3.6,see,'hips'); C.put('odklad',4.9,-1.7,see); C.put('maciak',4.4,.4,see); C.put('nevolnik',4.8,2.4,see,'cross'); C.put('prebendar',6.1,4.6,see); C.put('zuza',-.6,-5.2,[5,-1],'phone'); C.put('kika',-1.4,4.6,[5,0]); C.put('hero',1,.2,[4.6,0]); C.put('irma',2.6,6,[-9,0],'hips');
          C.shot([15.5,-5.5,2.3],[-7,.6,4.1],{ p2:[12.6,-4.2,2.6], t:8, fov:50 }); await C.say('prebendar','Kým sa bijete, nikto nepočíta. A my berieme desať percent z oboch.',{ off:true, fx:'amp' });
          C.auto(); await C.say('blaze','Desať percent? Mne povedal osem!',{ to:'odklad', cam:'near' });
          await C.say('odklad','Mne dvanásť!',{ to:'blaze', cam:'near' });
          for(const A of cr) if(A.mode!=='phone') A.mode='handsup'; await C.say('irma','Hanba! A na chodník pred domom vraj nebolo!',{ cam:'near' });
          for(const A of cr) if(A.mode!=='phone') A.mode='idle'; await C.say('maciak','Odstupujem. Zo zdravotných dôvodov. Je mi zle.',{ to:'zuza', cam:'near' });
          await C.say('zuza','Zo zdravotných, alebo z trestných?',{ to:'maciak' });
          await C.say('nevolnik','Ja len riadim dopravu!',{ to:'zuza', cam:'near' });
          if(STO.sv.flag.kufrik){ C.put('presny',2.4,-6.4,[4.9,-1.7]); await C.say('presny','Štvrtý blok: osemdesiatšesť percent. Mám na to pečiatku.',{ to:'odklad', cam:'near' }); }
          if(STO.sv.flag.usb) await C.say('zuza','A k tomu tri tisícky faktúr. Všetky s podpismi.',{ cam:'near' });
          await C.say('prebendar','To je vytrhnuté z kontextu!',{ to:'hero', cam:'near' });
          await C.say('hero','Z akého?',{ to:'prebendar' });
          await C.say('prebendar','Z môjho!',{ to:'hero', cam:'near' });
          C.go('prebendar',[[9,9],[14,20]],5.4); C.shot([-1,1.5,1.9],[8,8,1.1],{ q2:[13,18,1.1], t:3, fov:46 }); await C.wait(1.6);
          C.auto(); await C.say('odklad','Beťár! Vezmite moju limuzínu. V papieroch aj tak už neexistuje.',{ to:'hero' });
        });
      } },
    { trip:S=>{ const B=stmAlong(stmRest(S.path({ x:520, z:-390 },{ x:-4166, z:5160 }),560),10); return { x:B.x, z:B.z, txt:'Dobehni k Odkladovej limuzíne', sub:'stojí na ceste z námestia' }; }, at:async S=>{ S.time('day'); S.hideProtest(); for(const A of STO.men.slice()) stoManFree(A); const L=stmRest(S.path({ x:520, z:-390 },{ x:-4166, z:5160 }),560), B=stmAlong(L,10); STO.d.L=L; S.drive('limo',B.x,B.z,B.h); },
      run:async S=>{
        const L=STO.d.L, B=stmAlong(L,56); let won=false, far=0, box=0; const P=S.car('phantom',B.x,B.z,B.h,{ mode:'path', pts:L.slice(Math.max(0,B.i-1)), v:29, v0:10, hp:34, soft:true, near:55, color:0x101114, mk:'#ff3b30', onEnd:()=>stoFail('Cico odletel. Vraj na dlhú dovolenku'), onDead:()=>{ won=true; } });
        S.obj('Zastav Cica, kým nedôjde na letisko','narážaj do jeho auta'); S.mark(()=>({ x:P.x, z:P.z, y:P.y }),{ arrow:true, top:3.2 }); S.step(dt=>{ if(won) return; S.bar('Cicovo auto',P.sto? P.sto.hp/P.sto.hp0 : 0,'#ff7a3c'); const d=Math.hypot(P.x-car.x,P.z-car.z); far= d>430? far+dt : 0; if(far>9) stoFail('Cico ti ušiel'); box= P.v<1.5 && d<7.5 && P.sto && P.sto.hp<P.sto.hp0? box+dt : 0; if(box>2.5){ P.sto.mode='park'; won=true; } });   // box: pritlačený na mieste = chytený
        S.wait(5).then(()=>{ S.call('prebendar','Haló, letisko? Pripravte lietadlo. Idem na služobnú cestu. Na desať rokov.'); }).catch(()=>{}); S.wait(24).then(()=>{ if(won) return; S.call('prebendar','To auto stálo milión! Teda vás! Vás stálo milión!'); S.call('kika','Beťár, prenos stále beží. Celý okres ti fandí!'); }).catch(()=>{}); S.wait(60).then(()=>{ if(!won) S.call('prebendar','Tristotisíc! Hotovosť mám v kufri! Doslova!'); }).catch(()=>{});
        await S.until(()=>won); S.bar(0); S.mark(null); await S.until(()=>P.v<.4,5); await S.wait(.8);
        await S.scene(async C=>{
          const o=stmSide(P); C.at(P.x,P.z,P.h); C.put('prebendar',.6,o*2.5,[.2,o*5],'cross'); C.put('hero',.2,o*4.7,[.6,o*2.5]); C.shot([8,o*8.4,2.3],[0,o*2.4,1.2],{ p2:[6.2,o*7,1.8], t:5, fov:44 });
          await C.say('prebendar','Viete vy, kto som?!');
          C.auto(); await C.say('hero','Áno. Od dnes to vedia všetci.');
          await C.say('prebendar','O štyri roky na to zabudnú.',{ cam:'near' });
          await C.say('hero','Tak to pustíme znova.',{ cam:'near' });
          C.put('nevolnik',4.4,o*3.4,[.6,o*2.5],'point'); C.go('nevolnik',[[2.6,o*3]],1.6,'idle'); await C.wait(.8); S.act('prebendar').mode='cuffed'; await C.say('nevolnik','Pán predseda, v mene zákona. Prosím vás, nič osobné.',{ to:'prebendar', cam:'over' });
          // epilóg: štyri krátke obrazy
          const go=async(x,z,h,t)=>{ await C.fade(true); C.hide('prebendar','nevolnik','hero'); S.time(t||'day'); S.foot(x,z,h,false); await C.wait(1.1); C.at(x,z,h); };
          await go(484,-413.5,.4); C.put('blaze',0,-.2,[2.3,.3],'hips'); C.put('hero',2.4,.3,[0,0]); C.auto(); C.fade(false); await C.say('blaze','Dielňa je tvoja. Za jedno euro, nech je to legálne.');
          await C.say('hero','Mám len dve.'); await C.say('blaze','Nevydávam.',{ cam:'near' });
          await go(481.5,-386,-2.2); C.hide('blaze'); const N=C.put('nevolnik',0,0,0,'point'); N.sg=1; C.shot([6.4,-2.6,1.8],[0,0,1.25],{ p2:[5.2,-2,1.6], t:6, fov:40 }); C.fade(false); await C.say('nevolnik','Vy vpravo! Vy vľavo! A vy stojte, vy ste môj bratranec!'); await C.say('hero','Náčelník Nevoľník naozaj len riadi dopravu.',{ vo:true });
          await go(-10803,-4396,.2); C.hide('nevolnik'); C.put('odklad',0,-.9,[2.3,.2]); C.put('magda',-.3,1.1,[2.3,.2],'cross'); C.put('vlado',2.4,.3,[0,0],'hips'); C.shot([-7,-4.6,2.6],[6,1,2.4],{ p2:[-5,-3.8,2], t:6, fov:50 }); C.fade(false); await C.say('odklad','Štvrtý blok je hotový na deväťdesiatdeväť percent!'); C.auto();
          await C.say('vlado','Ako vlani.'); await C.say('magda','Stabilita je tiež výsledok.',{ cam:'near' });
          { const Y=stpYard(16.2,.3); STO.d.mine=1; WORLD.stpServis.tg=1; await go(Y.x,Y.z,STP_YARD_H,'dusk'); } C.hide('odklad','magda','vlado'); C.put('dodo',0,1.5,[2,.2],'hips'); C.put('kika',-1.6,.8,[2,.2],'idle'); C.put('zuza',-1,-1.1,[2,.2],'phone'); C.put('hero',2.1,.2,[0,.8]); C.shot([12,-3.2,2.6],[-3,.4,2],{ p2:[6.4,-3.6,2], q2:[0,.3,1.25], t:6.5, fov:44 }); C.fade(false); await C.say('dodo','Takže máš dielňu. A čo budeš opravovať?'); C.auto();
          await C.say('hero','Všetko, čo tu pokazili.'); await C.say('dodo','To ti vydrží do dôchodku.',{ cam:'near' });
          stmRing(); await C.wait(1.2); C.put('hero',2.1,.2,[6,-1],'phone'); await C.say('sichta','Haló, tu ZF. Stále nám dlhuješ osemdesiat centov!',{ off:true }); C.shot([4,-1.3,1.62],[2.1,.2,1.52],{ t:5, fov:32 }); await C.say('hero','Tu máš euro. Drobné si nechaj.');
          STO.sv.end=1; stoSave(); await C.fade(true); stoEndCard('KONIEC','Nitky v Leviciach · mesto je tvoje',true); await C.wait(4.8);
        });
      } }
  ] });
