'use strict';
// Levice 3D – policajná vysielačka: po piatich výstreloch ohlási dispečer streľbu s miestom a vyrazí jedna hliadka
/* Hlásenie sa skladá z troch nahrávok (kto + kde + výzva), aby každá ulica nepotrebovala šesť vlastných viet. Po zmene textu alebo novej ulici
   treba nahrať chýbajúce kúsky (tools/voices_omni.py), inak ide len titulok. */
const PRD = { n: 0, t: -1e9, SHOTS: 5, KEEP: 60e3, V: 'pol1', last: '' };      // KEEP: po minúte bez výstrelu sa počíta odznova
const PRD_WHO = [
  'Voláký ďásko nám tu striela', 'Voláký kárenko nám tu striela', 'Voláký káresko nám tu striela', 'Voláký špekulant nám tu striela', 'Voláký beťár nám tu striela', 'Voláký degeš nám tu striela', 'Voláký dilino kár striela',
  'Daký ďásko nám tu striela', 'Daký kárenko nám tu striela', 'Daký káresko nám tu striela', 'Daký špekulant nám tu striela', 'Daký beťár nám tu striela', 'Daký degeš nám tu striela', 'Daký dilino kár striela',
  'Neaký ďásko nám tu striela', 'Neaký kárenko nám tu striela', 'Neaký káresko nám tu striela', 'Neaký špekulant nám tu striela', 'Neaký beťár nám tu striela', 'Neaký degeš nám tu striela', 'Neaký dilino kár striela',
  'Akýsi ďásko nám tu striela', 'Akýsi kárenko nám tu striela', 'Akýsi káresko nám tu striela', 'Akýsi špekulant nám tu striela', 'Akýsi beťár nám tu striela', 'Akýsi degeš nám tu striela', 'Akýsi dilino kár striela'];
const PRD_END = ['choďte to checknúť!'], PRD_ELSE = ['niekde v meste', 'na okraji Levíc'];
// známe miesta: [text, x, z, polomer]; stredy budov z OSM, polomery sú odhad
const PRD_LM = [
  ['pri hrade', 100, -594, 110], ['pri vajci', 450, -233, 32], ['pri Atóme', 526, -125, 60], ['pri Deska bare', -349, -285, 60], ['na námestí', 514, -423, 55], ['pri Družbe', 568, -492, 42],
  ['pri mestskom úrade', 457, -331, 35], ['pri Kalvínskom kostole', 366, -350, 35], ['pri kostole svätého Michala', 341, -279, 35], ['pri kostole svätého Jozefa', 245, -461, 38], ['pri evanjelickom kostole', 625, -232, 40], ['pri kostole Ducha Svätého', 562, 1108, 50],
  ['pri synagóge', 262, -539, 38], ['pri Pokroku', 133, -206, 50], ['v parku', 320, 70, 75], ['pri sporiteľni', 385, -97, 38], ['pri tržnici', 284, -104, 30], ['pri Perci', 347, 829, 65], ['pri Tescu', -176, -810, 95], ['pri Hypernove', -159, -1000, 80], ['pri City Parku', -146, -1187, 85],
  ['pri Mekáči', -172, -699, 45], ['pri Lidli', -97, 216, 60], ['pri Kauflande', 515, 118, 75], ['pri Bille', -544, 394, 60], ['pri Bille', 331, 1016, 55], ['pri Biedronke', 468, 350, 50], ['pri úrade práce', -210, 295, 50], ['pri hoteli Rozkvet', -35, 195, 45],
  ['pri železničnej stanici', -525, 559, 75], ['pri autobusovej stanici', -403, 564, 50], ['pri zimnom štadióne', -435, -385, 65], ['pri plavárni', -148, -607, 55], ['pri športovej hale', -200, -471, 50], ['pri nemocnici', 1110, -690, 130], ['pri krematóriu', 806, -985, 70],
  ['pri amfiteátri', 1545, 0, 75], ['pri kalvárii', 527, -917, 60], ['pri mestskej polícii', 795, -68, 40]];
// ulice mesta v páde, v akom ich povie dispečer (názvy z OSM)
const PRD_ST = {
  'Agátová': 'na Agátovej', 'Bernolákova': 'na Bernolákovej', 'Brestová': 'na Brestovej', 'Dopravná': 'na Dopravnej', 'Družstevnícka': 'na Družstevníckej',
  'Gaštanová': 'na Gaštanovej', 'Hontianska': 'na Hontianskej', 'Hradná': 'na Hradnej', 'Hronská': 'na Hronskej', 'Hurbanova': 'na Hurbanovej',
  'Jarná': 'na Jarnej', 'Javorová': 'na Javorovej', 'Jubilejná': 'na Jubilejnej', 'Kasárenská': 'na Kasárenskej', 'Konopná': 'na Konopnej',
  'Kvetná': 'na Kvetnej', 'Kyjevská': 'na Kyjevskej', 'Kľačianska': 'na Kľačianskej', 'Lipová': 'na Lipovej', 'Mierová': 'na Mierovej',
  'Mlynská': 'na Mlynskej', 'Mládežnícka': 'na Mládežníckej', 'Mochovská': 'na Mochovskej', 'Moyzesova': 'na Moyzesovej', 'Mudroňova': 'na Mudroňovej',
  'Narcisová': 'na Narcisovej', 'Nábrežná': 'na Nábrežnej', 'Okružná': 'na Okružnej', 'Orgovánová': 'na Orgovánovej', 'Palárikova': 'na Palárikovej',
  'Perecká': 'na Pereckej', 'Poľná': 'na Poľnej', 'Požiarnická': 'na Požiarnickej', 'Pradiarska': 'na Pradiarskej', 'Robotnícka': 'na Robotníckej',
  'Rozmarínová': 'na Rozmarínovej', 'Ružová': 'na Ružovej', 'Saratovská': 'na Saratovskej', 'Sokolovská': 'na Sokolovskej', 'Súkennícka': 'na Súkenníckej',
  'Tabaková': 'na Tabakovej', 'Tatranská': 'na Tatranskej', 'Tekovská': 'na Tekovskej', 'Textilná': 'na Textilnej', 'Tyršova': 'na Tyršovej',
  'Veterná': 'na Veternej', 'Vinohradnícka': 'na Vinohradníckej', 'Vojenská': 'na Vojenskej', 'Vysoká': 'na Vysokej', 'Východná': 'na Východnej',
  'Záhradná': 'na Záhradnej', 'Ľanová': 'na Ľanovej', 'Šafárikova': 'na Šafárikovej', 'Šípková': 'na Šípkovej', 'Železničná': 'na Železničnej',
  '1. mája': 'na Prvého mája', '28. októbra': 'na Dvadsiateho ôsmeho októbra', '29. augusta': 'na Dvadsiateho deviateho augusta', 'A. Dvořáka': 'na Dvořákovej', 'A. Kmeťa': 'na Kmeťovej',
  'A. Sládkoviča': 'na Sládkovičovej', 'B. Nemcovej': 'na Nemcovej', 'B. S. Timravy': 'na Timravinej', 'Bátovská cesta': 'na Bátovskej ceste', 'Dostojevského': 'na Dostojevského',
  'F. Engelsa': 'na Engelsovej', 'F. Hečku': 'na Hečkovej', 'Holubyho': 'na Holubyho', 'J. Bottu': 'na Bottovej', 'J. Dózsu': 'na Dózsovej',
  'J. Hollého': 'na Hollého', 'J. Jesenského': 'na Jesenského', 'J. Kalinčiaka': 'na Kalinčiakovej', 'J. Kollára': 'na Kollárovej', 'J. Černáka': 'na Černákovej',
  'J. Švermu': 'na Švermovej', 'Jurská cesta': 'na Jurskej ceste', 'K. Marxa': 'na Marxovej', 'Kalnická cesta': 'na Kalnickej ceste', 'Kalvínske námestie': 'na Kalvínskom námestí',
  'Koháryho': 'na Koháryho', 'Komenského': 'na Komenského', 'Kpt. J. Nálepku': 'na Nálepkovej', 'Kpt. Jaroša': 'na Jarošovej', 'Ku Bratke': 'na ulici Ku Bratke',
  'Kuzmányho': 'na Kuzmányho', 'Kálmána Kittenbergera': 'na Kittenbergerovej', 'L. Exnára': 'na Exnárovej', 'Lajosa Grendela': 'na Grendelovej', 'Ludanská cesta': 'na Ludanskej ceste',
  'M. Kukučína': 'na Kukučínovej', 'M. R. Štefánika': 'na Štefánikovej', 'Mestský majer': 'na Mestskom majeri', 'Mjr. Samojlenku': 'na Samojlenkovej', 'Montua': 'na ulici Montua',
  'Na lúkach': 'na ulici Na lúkach', 'Nádražný rad': 'na Nádražnom rade', 'Námestie E. M. Šoltésovej': 'na Námestí Šoltésovej', 'Námestie hrdinov': 'na Námestí hrdinov', 'Obrancov mieru': 'na Obrancov mieru',
  'P. Jilemnického': 'na Jilemnického', 'P. O. Hviezdoslava': 'na Hviezdoslavovej', 'Palackého': 'na Palackého', 'Partizánov': 'na ulici Partizánov', 'Pavla Maňku': 'na Maňkovej',
  'Pod Urbanom': 'na ulici Pod Urbanom', 'Pod amfiteátrom': 'na ulici Pod amfiteátrom', 'Pod kalváriou': 'na ulici Pod kalváriou', 'Podhradie': 'na Podhradí', 'Pri Podlužianke': 'na ulici Pri Podlužianke',
  'Priateľstva': 'na ulici Priateľstva', 'Rybáreň': 'na ulici Rybáreň', 'S. Chalupku': 'na Chalupkovej', 'SNP': 'na ulici SNP', 'Skalný rad': 'na Skalnom rade',
  'Slobody': 'na ulici Slobody', 'Sv. Michala': 'na Svätého Michala', 'T. Vansovej': 'na Vansovej', 'Tolstého': 'na Tolstého', 'Turecký rad': 'na Tureckom rade',
  'Vajanského': 'na Vajanského', 'Z. Nejedlého': 'na Nejedlého', 'Za nemocnicou': 'na ulici Za nemocnicou', 'Červenej armády': 'na Červenej armády', 'Čsl. armády': 'na Československej armády',
  'Ľ. Ivana': 'na Ivanovej', 'Ľ. Podjavorinskej': 'na Podjavorinskej', 'Ľ. Štúra': 'na Štúrovej', 'Š. Majora': 'na Majorovej'
};
// mimo mesta: obce a ich časti (názvy z data/places.js); v chotári medzi obcami sa predložka zmení na „pri“, to má nahraté len PRD_VIL
const PRD_VIL = {
  'Bajka': 'v Bajke', 'Bardoňovo': 'v Bardoňove', 'Beša': 'v Beši', 'Bory': 'v Boroch', 'Brhlovce': 'v Brhlovciach',
  'Bátovce': 'v Bátovciach', 'Devičany': 'v Devičanoch', 'Dolná Seč': 'v Dolnej Seči', 'Dolný Pial': 'v Dolnom Piali', 'Drženice': 'v Drženiciach',
  'Hontianska Vrbica': 'v Hontianskej Vrbici', 'Horná Seč': 'v Hornej Seči', 'Horný Pial': 'v Hornom Piali', 'Hronské Kosihy': 'v Hronských Kosihách', 'Hronské Kľačany': 'v Hronských Kľačanoch',
  'Hronský Beňadik': 'v Hronskom Beňadiku', 'Iňa': 'v Ini', 'Jesenské': 'v Jesenskom', 'Jur nad Hronom': 'v Jure nad Hronom', 'Kalná nad Hronom': 'v Kalnej nad Hronom',
  'Kozárovce': 'v Kozárovciach', 'Krškany': 'v Krškanoch', 'Kukučínov': 'v Kukučínove', 'Lok': 'v Loku', 'Malé Kozmálovce': 'v Malých Kozmálovciach',
  'Malé Vozokany': 'v Malých Vozokanoch', 'Mýtne Ludany': 'v Mýtnych Ludanoch', 'Nemčiňany': 'v Nemčiňanoch', 'Nová Dedina': 'v Novej Dedine', 'Nový Tekov': 'v Novom Tekove',
  'Ondrejovce': 'v Ondrejovciach', 'Podlužany': 'v Podlužanoch', 'Pukanec': 'v Pukanci', 'Rybník': 'v Rybníku', 'Starý Hrádok': 'v Starom Hrádku',
  'Starý Tekov': 'v Starom Tekove', 'Tekovské Lužany': 'v Tekovských Lužanoch', 'Tekovské Nemce': 'v Tekovských Nemciach', 'Tekovský Hrádok': 'v Tekovskom Hrádku', 'Tlmače': 'v Tlmačoch',
  'Turá': 'v Turej', 'Veľké Kozmálovce': 'vo Veľkých Kozmálovciach', 'Veľké Vozokany': 'vo Veľkých Vozokanoch', 'Veľký Ďur': 'vo Veľkom Ďure', 'Volkovce': 'vo Volkovciach',
  'Vyšné nad Hronom': 'vo Vyšnom nad Hronom', 'Zbrojníky': 'v Zbrojníkoch', 'Čajkov': 'v Čajkove', 'Čaradice': 'v Čaradiciach', 'Čierne Kľačany': 'v Čiernych Kľačanoch',
  'Čifáre': 'v Čifároch', 'Šarovce': 'v Šarovciach', 'Žemberovce': 'v Žemberovciach', 'Žemliare': 'v Žemliaroch'
};
const PRD_PART = {
  'Deresľany': 'v Deresľanoch', 'Dobogov': 'v Dobogove', 'Géňa': 'v Géni', 'Jalakšová': 'v Jalakšovej', 'Kamenec': 'v Kamenci',
  'Krížny vrch': 'na Krížnom vrchu', 'Kulantovo': 'v Kulantove', 'Ladislavov dvor': 'na Ladislavovom dvore', 'Liska': 'v Liske', 'Malé Krškany': 'v Malých Krškanoch',
  'Malé Ondrejovce': 'v Malých Ondrejovciach', 'Malý Pesek': 'v Malom Peseku', 'Marušová': 'v Marušovej', 'Nová Osada': 'v Novej Osade', 'Olichov': 'v Olichove',
  'Pežerňa': 'v Pežerni', 'Svätý Kríž': 'vo Svätom Kríži', 'Veselá': 'vo Veselej', 'Veľké Krškany': 'vo Veľkých Krškanoch', 'Veľké Ondrejovce': 'vo Veľkých Ondrejovciach',
  'Vináre': 'vo Vinároch', 'Čudo': 'v Čude', 'Dolný Ďur': 'v Dolnom Ďure', 'Gondovo': 'v Gondove', 'Horný Ďur': 'v Hornom Ďure',
  'Horša': 'v Horši', 'Kalinčiakovo': 'v Kalinčiakove', 'Kalnica': 'v Kalnici', 'Lipník': 'v Lipníku', 'Malá Baračka': 'na Malej Baračke',
  'Malý Kiar': 'v Malom Kiari', 'Opatová': 'v Opatovej', 'Psiare': 'v Psiaroch', 'Tekovská Nová Ves': 'v Tekovskej Novej Vsi', 'Závada': 'v Závade',
  'Čankov': 'v Čankove', 'Jákubie': 'v Jákubí', 'Kmeťovce': 'v Kmeťovciach', 'Nixbrod': 'v Nixbrode', 'Prílepy': 'v Prílepoch',
  'Rohožnica': 'v Rohožnici', 'Zajačia dolina': 'v Zajačej doline'
};
// štvrtá hviezda: policajt pýta posilu a ozve sa mu vojak
const PRD_ARMY = ['Budeme potrebovať väčšie kalibre, zavolajte 13. mechanizovaný prapor!'], PRD_ROGER = ['Rozumiem, BVP je na ceste.', 'Rozumiem, bojové vozidlo pechoty je na ceste.'];
const PRD_TALK = [['pol0', PRD_ARMY, 'Polícia'], ['goonA', PRD_ROGER, '13. mechanizovaný prapor']];
let PRD_PL = null;
// obec, v ktorej alebo pri ktorej je bod (x, z); polomery obcí sú odhad
function prdVillage(x, z) {
  if (!PRD_PL) { PRD_PL = []; for (const [lat, lon, name, , kind] of window.LEVICE_PLACES || []) { const p = project(lat, lon), t = PRD_VIL[name] || PRD_PART[name]; if (t || name === 'Levice') PRD_PL.push({ x: p.x, z: p.z, t, big: !!PRD_VIL[name] || !t, r: kind === 'town' ? 1300 : kind === 'village' ? 850 : kind === 'hamlet' ? 350 : 450 }); } }
  let a = null, ak = 1, b = null, bd = 1e9; for (const P of PRD_PL) { const d = Math.hypot(x - P.x, z - P.z), k = d / P.r; if (P.t && k < ak) { ak = k; a = P; } if (P.big && d - P.r < bd) { bd = d - P.r; b = P; } }
  return a ? a.t : b && b.t ? 'pri ' + b.t.replace(/^\S+ /, '') : null;      // null = okraj Levíc
}
// kde sa strieľa: v meste známe miesto na dosah (vyhráva to, ku ktorému je hráč pomerne najbližšie), inak najbližšia pomenovaná ulica do 90 m; mimo mesta obec
function prdPlace(x, z) {
  let best = null, bk = 1; for (const L of PRD_LM) { const k = Math.hypot(x - L[1], z - L[2]) / L[3]; if (k < bk) { bk = k; best = L[0]; } } if (best) return best;
  const out = !inCity(x, z); if (out) { const v = prdVillage(x, z); if (v) return v; }
  let bd = 90; for (const r of WORLD.roads) {
    const t = PRD_ST[r.name]; if (!t) continue; const bb = bboxOf(r, bd); if (x < bb[0] || x > bb[1] || z < bb[2] || z > bb[3]) continue;
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], d = pointSegDist(x, z, a.x, a.z, b.x, b.z); if (d < bd) { bd = d; best = t; } }
  }
  return best || PRD_ELSE[out ? 1 : 0];
}
// výstrel hráča (onfoot.js, aj z bicykla; BVP a vrtuľník cez armsAlarm). Vráti true, keď streľbu rieši vysielačka, teda všade mimo misií
function prdShot() {
  if (STO.on || ARMS.noAlarm || HIST_ON()) return false; if (POLICE.on || state !== 'drive') return true;
  const t = performance.now(); if (t - PRD.t > PRD.KEEP) PRD.n = 0; PRD.t = t; if (++PRD.n < PRD.SHOTS) return true;
  PRD.n = 0; startPolice({ max: 1, crime: inCity(car.x, car.z) ? 'streľbu v meste' : 'streľbu', txt: 'Niekto nahlásil streľbu – ide po tebe hliadka. Ujdi jej' }); if (POLICE.on) prdCall(car.x, car.z); return true;
}
async function prdCall(x, z) {
  let w; const L = PRD.last.split(' '); do w = pick(PRD_WHO); while (L.includes(w.split(' ')[0]) || L.includes(w.split(' ')[1]));   // iné prvé slovo aj iná nadávka než naposledy
  PRD.last = w; const P = [w, prdPlace(x, z), PRD_END[0]], text = P[0] + ' ' + P[1] + ', ' + P[2];
  VOXP.t = Math.max(VOXP.t, voxLen(text) + 1); voxSub('Polícia · vysielačka', text, voxLen(text) + 1);      // amplión počká, kým hlásenie doznie
  const B = await Promise.all(P.map(t => voxBuf(PRD.V, t))); if (B.some(b => !b) || !POLICE.on || state !== 'drive') return;
  await voxPlay(PRD.V, text, { buf: prdJoin(B, [.03, .16]), fx: 'vys', main: true });
}
// rozhovor PRD_TALK krokuje wantStep (stojí aj v pauze); R = { i: poradie vety, t: s do nej }; true = dohovorené
function prdTalk(R, dt) {
  if ((R.t -= dt) > 0) return false; if (R.i >= PRD_TALK.length) return true; if (VOX.src && (R.w = (R.w || 0) + dt) < 8) return false;      // nech doznie predošlé hlásenie
  const [v, T, who] = PRD_TALK[R.i++], text = pick(T), L = voxLen(text); R.w = 0; R.t = L + (R.i < PRD_TALK.length ? 1.8 : .3); VOXP.t = Math.max(VOXP.t, R.t + 1.5); voxSub(who + ' · vysielačka', text, L + .6); voxPlay(v, text, { fx: 'vys', main: true }); return false;
}
// nahrávky za sebou do jednej, medzi nimi krátke pauzy (s)
function prdJoin(B, gap) {
  const sr = B[0].sampleRate, at = []; let n = 0; B.forEach((b, i) => { at.push(n); n += b.length + Math.round((gap[i] || 0) * sr); }); const o = audio.ctx.createBuffer(1, n, sr), d = o.getChannelData(0); B.forEach((b, i) => d.set(b.getChannelData(0), at[i])); return o;
}
