'use strict';
// Levice 3D – Úrad práce, sociálnych vecí a rodiny (Ľ. Štúra 53, roh s Vajanského)
// =============================================================================
// PODĽA FOTKY od používateľa (priečelie od Štúrovej): sivé pásy s oknami medzi betónovými stĺpmi, betónová mreža nad vchodom,
// oranžové ustúpené posledné podlažie a oranžový koniec bloku, voľný priestor na červených stĺpoch pri Vajanského, presklená
// vstupná hala so schodmi a rampou, stožiare, antény. Nápis nad dverami je na fotke nečitateľný, preto tam nie je.
// Z DÁT: pôdorysy OSM (268763975 doskový blok, 58396266 pavilón), výšky LLS ÚGKK SR (blok 25 m, pavilón do 10,2 m, hala 4,6 m), letecká snímka.
// ODHAD: zadná strana a štíty bloku, okná a farby pavilónu, výška jeho základne, presné polohy klimatizácií a stĺpov pod domom.
// Stavebnica stien (hatEdge, hatBox) je z atom.js.
// Označenie: upsMark() po hatMark(), stavba: buildUpsvar() v staticBuild() v main.js.
// =============================================================================

const UPS_ID = { slab: '268763975', pav: '58396266', porch: 'lls2709' };
const UPS = { b: {}, M: null };
const UPS_U = { x: .893, z: -.45 };                                        // smer pozdĺž bloku k SV; kolmo (k Štúrovej) je (.45, .893)
const UPS_P = (O, s, d) => ({ x: O.x + UPS_U.x * s - UPS_U.z * d, z: O.z + UPS_U.z * s + UPS_U.x * d });
const UPS_O = { x: -228.7, z: 306.8 }, UPS_L = 71.6, UPS_D = 14.7;        // SZ roh bloku pri Vajanského, dĺžka, hĺbka

function upsMark() {
  for (const k in UPS_ID) {
    const b = WORLD.buildings.find(q => String(q.id) === UPS_ID[k] && !q.custom);
    if (!b) { console.warn('upsvar: chýba budova', UPS_ID[k]); continue; }
    b.custom = 'upsvar'; b.namSigns = true; UPS.b[k] = b;
    let g = -1e9; for (const p of b.pts) g = Math.max(g, groundH(p.x, p.z)); b.upsG = g;
  }
  const { slab, pav, porch } = UPS.b;
  if (slab) slab.yT = slab.upsG + 25;
  if (pav) pav.yT = pav.upsG + 10.2;
  if (porch) porch.yT = porch.upsG + 4.6;
  // pod domom sa dá prejsť aj medzi krajnými stĺpmi, nielen po ceste z OSM (tú našiel buildWorld)
  if (slab && slab.passages) { const a = UPS_P(UPS_O, 2.25, UPS_D), c = UPS_P(UPS_O, 2.25, 0); slab.passages.push({ ax: a.x, az: a.z, bx: c.x, bz: c.z, hw: 1.05 }); }
}
function upsMats() {
  if (UPS.M) return UPS.M;
  const M = {}; for (const [k, c] of [['wall', 0xbdb9ab], ['grey', 0xaeb4b8], ['roof', 0xb9beba], ['dark', 0x4c5257], ['stone', 0x8b8a84], ['conc', 0xbdb9ab], ['red', 0xa94832], ['white', 0xe8e8e4]]) { M[k] = new THREE.MeshLambertMaterial({ color: c }); M[k].userData.shared = true; }
  return UPS.M = M;
}
// fasáda jedného kusa steny: rows = [spodok okna, výška okna] pre každé podlažie
function upsWall(e, y0, y1, rows, bw, o) {
  o = o || {};
  facadeWall(e.a, e.c, y0, y1, 22, (g, W, H, sx, R, sy, L) => {
    const at = shMeter(g, R, sx, sy); facPlaster(g, W, H, '#a0a2a3');
    if (o.sock) at(0, y0, L, o.sock - y0, '#8b8a84');
    const n = Math.max(1, Math.round(L / bw)), w = L / n;
    for (const [y, h] of rows) {
      at(0, y - .06, L, h + .12, '#b7bdc1');                                 // sivý pás medzi oknami
      for (let i = 0; i < n; i++) upsWin(g, (i * w + .06) * sx, R(y + h), (w - .12) * sx, h * sy);
    }
  });
}
function upsRoof(p, y, par) {   // plochá strecha a atika dovnútra
  const M = upsMats(); flatRoof(p, y - par, 0xb9beba).material = M.roof;
  for (let i = 0; i < p.length; i++) { const e = hatEdge(p[i], p[(i + 1) % p.length]); hatBox(e, 0, e.L, y - par - .05, y + .05, -.25, .06, M.wall); }
}
const upsRect = (O, s0, s1, d0, d1) => [UPS_P(O, s0, d0), UPS_P(O, s1, d0), UPS_P(O, s1, d1), UPS_P(O, s0, d1)];

// výšky nad terénom: spodok predsadených podlaží, ich počet a výška, vrch betónovej atiky, vrch oranžového podlažia (LLS 25 m)
const UPS_Y = { over: 4.6, n: 5, fh: 3.3, conc: 21.7, top: 25 };
const UPS_BAY = [0, 7.2, 13.2, 19.2, 25.2, 31.2, 37.2, 43.2, 49.2, 55.2, 61.2];   // osi betónových stĺpov od JZ (Vajanského); 3. pole je mreža, za posledným oranžový koniec
const UPS_COL = { grey: '#8f9192', conc: '#bdb9ab', orange: '#a54c36', red: '#a94832', frame: '#e8eae9' };

// okno v páse: biely rám, dole tretinové vetracie krídlo
function upsWin(g, x, y, w, h) {
  const f = Math.max(2, w * .06), gr = g.createLinearGradient(x, y, x + w, y + h);
  g.fillStyle = UPS_COL.frame; g.fillRect(x, y, w, h);
  const c = Math.random(); gr.addColorStop(0, c < .45 ? '#a9bfc4' : '#5d6b78'); gr.addColorStop(1, c < .45 ? '#8fa5ac' : '#434f5b');
  g.fillStyle = gr; g.fillRect(x + f, y + f, w - 2 * f, h - 2 * f); facWinMark(g, x + f, y + f, w - 2 * f, h - 2 * f);
  g.fillStyle = UPS_COL.frame; g.fillRect(x, y + h * .66, w, f);
}
// stena s predsadenými podlažiami (5 podlaží, okná v pásoch); mirror = zadná strana (os x beží opačne), lat = betónová mreža nad vchodom
function upsBands(e, yG, mirror, lat) {
  const y0 = yG + UPS_Y.over, y1 = yG + UPS_Y.conc, X = s => mirror ? e.L - s : s, end = UPS_BAY[10];
  facadeWall(e.a, e.c, y0, y1, 26, (g, W, H, sx, R, sy, L) => {
    const at = shMeter(g, R, sx, sy), bar = (s0, s1, y, h, c) => at(Math.min(X(s0), X(s1)), y, s1 - s0, h, c);
    facPlaster(g, W, H, UPS_COL.grey);
    for (let b = 0; b < 10; b++) {
      const s0 = UPS_BAY[b], s1 = UPS_BAY[b + 1], n = b ? 4 : 5, ww = (s1 - s0 - .5) / n;
      if (b === 2 && lat) {   // mreža z tvaroviek: šachovnica svetlých kociek a tmavých otvorov
        bar(s0, s1, y0, y1 - y0, UPS_COL.conc); const nx = 12, ny = Math.round((y1 - y0 - 1) / .5), cw = (s1 - s0 - .7) / nx, ch = (y1 - y0 - 1) / ny;
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = s0 + .35 + i * cw, y = y0 + .15 + j * ch;
          if ((i + j) % 2) { at(x, y, cw, ch, '#8e8a7e'); at(x + .08, y + .1, cw - .2, ch - .18, '#2e2f30'); } else { at(x, y, cw, ch, '#cbc7ba'); at(x, y, cw, .06, 'rgba(0,0,0,.25)'); } }
        continue;
      }
      for (let f = 0; f < UPS_Y.n; f++) {
        const y = y0 + f * UPS_Y.fh + 1.55; bar(s0, s1, y - .06, .06, '#d9dbda');
        for (let i = 0; i < n; i++) upsWin(g, (Math.min(X(s0 + .25 + i * ww), X(s0 + .25 + (i + 1) * ww))) * sx, R(y + 1.65), ww * sx, 1.65 * sy);
        if (lat && Math.random() < .28) { const s = s0 + .8 + Math.random() * (s1 - s0 - 2.4); at(s, y - .75, .85, .6, '#d5d6d2'); at(s + .12, y - .68, .46, .46, '#55595b'); at(s, y - .8, .85, .05, 'rgba(0,0,0,.35)'); }   // klimatizácie
      }
    }
    bar(0, end, y1 - .65, .65, UPS_COL.conc);                                 // betónová atika a stĺpy
    for (let b = 1; b <= 10; b++) { bar(UPS_BAY[b] - .22, UPS_BAY[b] + .22, y0, y1 - y0, UPS_COL.conc); bar(UPS_BAY[b] + .22, UPS_BAY[b] + .27, y0, y1 - y0 - .65, 'rgba(0,0,0,.25)'); }
    bar(end + .22, L, y0, y1 - y0, UPS_COL.orange);
  });
}
function upsSlab(yG) {
  const M = upsMats(), O = UPS_O, L = UPS_L, D = UPS_D, y0 = yG - 1.4, yO = yG + UPS_Y.over, yC = yG + UPS_Y.conc, yT = yG + UPS_Y.top, open = 9.2, in_ = 1.3, end = UPS_BAY[10];
  const q = upsRect(O, 0, L, 0, D), front = hatEdge(q[2], q[3]), back = hatEdge(q[0], q[1]);
  upsBands(front, yG, false, true); upsBands(back, yG, true, false);
  // ustúpené prízemie: červený sokel s pivničnými okienkami, pás okien; koniec bloku je oranžový až po zem
  const gr = upsRect(O, open, end, in_, D - in_);
  for (const e of [hatEdge(gr[2], gr[3]), hatEdge(gr[0], gr[1])]) facadeWall(e.a, e.c, y0, yO, 24, (g, W, H, sx, R, sy, w) => {
    const at = shMeter(g, R, sx, sy); facPlaster(g, W, H, '#a9a698'); at(0, y0, w, yG + 1.45 - y0, UPS_COL.red);
    const n = Math.round(w / 1.5), k = w / n; for (let i = 0; i < n; i++) upsWin(g, (i * k + .05) * sx, R(yG + 3.95), (k - .1) * sx, 1.7 * sy);
    for (let x = 2; x < w - 1; x += 3) { at(x, yG + .85, .75, .35, '#d9dbda'); at(x + .08, yG + .91, .59, .23, '#2c3136'); } });
  const wall = (p, i, a, b, c) => { const e = hatEdge(p[i], p[(i + 1) % 4]); facadeWall(e.a, e.c, a, b, 12, (g, W, H) => { facPlaster(g, W, H, c); namNoise(g, W, H, 90); }); return e; };
  wall(gr, 3, y0, yO, '#a9a698');                                             // stena na konci voľného priestoru pod domom
  const eg = upsRect(O, end, L, 0, D); wall(eg, 2, y0, yO, UPS_COL.orange); wall(eg, 0, y0, yO, UPS_COL.orange); wall(eg, 3, y0, yO, UPS_COL.orange);
  wall(q, 1, y0, yC, UPS_COL.orange); wall(q, 3, yO, yC, UPS_COL.grey);
  { const c = UPS_P(O, end / 2, D / 2), m = new THREE.Mesh(new THREE.BoxGeometry(end, .25, D), M.dark); m.position.set(c.x, yO + .1, c.z); m.rotation.y = Math.atan2(-UPS_U.z, UPS_U.x); m.castShadow = m.receiveShadow = true; scene.add(m); }   // tmavý podhľad
  for (const s of [.45, 3.85]) for (const d of [2, D - 2.6]) hatBox(front, s - .35, s + .35, y0, yO, -d - .6, -d, M.red);   // červené stĺpy
  // posledné podlažie: oranžové, ustúpené za atiku, začína za prvým poľom; nad ním tmavá rímsa
  const back1 = .9, tp = upsRect(O, 7.2, L, back1, D - back1);
  for (let i = 0; i < 4; i++) { const e = hatEdge(tp[i], tp[(i + 1) % 4]); facadeWall(e.a, e.c, yC - .7, yT - .3, 22, (g, W, H, sx, R, sy, w) => {
    facPlaster(g, W, H, UPS_COL.orange); if (i % 2) return;
    for (let k = 0; k < 18; k++) { const s = 1.2 + k * 3; upsWin(g, (i === 2 ? s : w - s - 1.8) * sx, R(yC + 1.95), .9 * sx, 1.35 * sy); upsWin(g, ((i === 2 ? s : w - s - 1.8) + .9) * sx, R(yC + 1.95), .9 * sx, 1.35 * sy); } }); }
  { const c = UPS_P(O, (7.2 + L) / 2, D / 2), m = new THREE.Mesh(new THREE.BoxGeometry(L - 7.2 + .7, .32, D - 2 * back1 + 1.2), M.dark); m.position.set(c.x, yT - .16, c.z); m.rotation.y = Math.atan2(-UPS_U.z, UPS_U.x); m.castShadow = true; scene.add(m); }
  flatRoof(upsRect(O, 7, L + .2, .5, D - .5), yT + .02, 0xb9beba).material = M.roof;
  // terasa nad prvým poľom a úzke strechy pred ustúpeným podlažím
  flatRoof(q, yC - .65, 0xb9beba).material = M.roof;
  for (const [e, x0, x1] of [[front, 0, end], [back, L - end, L], [hatEdge(q[3], q[0]), 0, D]]) hatBox(e, x0, x1, yC - .7, yC + .04, -.25, .06, M.conc);
  for (const [s, h] of [[49.7, 4.2], [55.6, 3]]) { hatBox(front, s, s + .09, yT, yT + h, -5, -4.91, M.grey); for (let k = 0; k < 3; k++) hatBox(front, s - .35, s + .44, yT + h - .3 - k * .45, yT + h - .26 - k * .45, -4.98, -4.93, M.grey); }   // antény
  // tri stožiare, na jednom visí slovenská vlajka
  for (const s of [2.2, 2.9, 3.6]) hatBox(front, s - .05, s + .05, yG - 1, yG + 8, 7, 7.1, M.white);
  { const f = shPlane(.55, 1.5, (g, W, H) => { ['#f2f2f0', '#24489a', '#c8262f'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * W / 3, 0, W / 3 + 1, H); }); }), p = front.at(2.52, 7.05); shMount(f, p.x, yG + 7, p.z, front.nx, front.nz); }
  return front;
}
// presklená vstupná hala s červeným lemom strechy, schodmi medzi múrikmi a rampou zľava
function upsPorch(front, yG) {
  const M = upsMats(), D = UPS_D, s0 = 9.3, s1 = 24.3, dep = 6.3, yF = yG + 1.25, yT = yG + 4.45, p = upsRect(UPS_O, s0, s1, D - 1.3, D + dep), c = 16.2;
  for (const i of [1, 2, 3]) { const e = hatEdge(p[i], p[(i + 1) % 4]); facadeWall(e.a, e.c, yG - 1, yT, 40, (g, W, H, sx, R, sy, L) => {
    const at = shMeter(g, R, sx, sy); facPlaster(g, W, H, UPS_COL.red);
    if (i !== 2) { glassRect(g, .6 * sx, R(yT - .1), (L - 1.2) * sx, (yT - yF - .1) * sy, UPS_COL.frame, 4); return; }
    const dx = c - s0; for (const [a, b, n] of [[.7, dx - 3.1, 3], [dx + 3.1, L - .3, 4]]) glassRect(g, a * sx, R(yT - .1), (b - a) * sx, (yT - yF - .1) * sy, UPS_COL.frame, n);
    at(dx - 3.1, yF, 6.2, yT - yF - .1, UPS_COL.frame); glassRect(g, (dx - 3) * sx, R(yT - .15), 6 * sx, .6 * sy, UPS_COL.frame, 6);
    for (let k = 0; k < 3; k++) for (const h of [0, 1]) { const x = dx - 2.95 + k * 2.05 + h * .92; glassRect(g, x * sx, R(yF + 2.35), .86 * sx, 2.3 * sy, '#dfe2e1', 1); } }); }
  hatBox(front, s0 - .3, s1 + .3, yT, yT + .16, -1, dep + .35, M.red);
  hatBox(front, s0, s1, yT + .1, yT + .19, -.2, dep + .05, M.roof);              // strecha je svetlá, červený je len okraj
  for (let k = 0; k < 7; k++) hatBox(front, c - 3.3, c + 3.3, yG - .8, yF - .02 - k * .178, dep, dep + .5 + k * .3, M.stone);   // schody
  for (const x of [c - 3.6, c + 3.3]) hatBox(front, x, x + .3, yG - .8, yF + .55, dep, dep + 2.5, M.conc);
  // rampa pozdĺž haly: klin, zábradlie
  { const a = c - 3.6, b = s0 - .2, N = 6; for (let k = 0; k < N; k++) hatBox(front, b + (a - b) * k / N, b + (a - b) * (k + 1) / N, yG - .8, yG + (yF - yG) * (k + 1) / N, dep, dep + 1.3, M.conc);
    for (let k = 0; k <= 3; k++) { const x = b + (a - b) * k / 3; hatBox(front, x - .025, x + .025, yG, yG + (yF - yG) * k / 3 + 1, dep + 1.22, dep + 1.27, M.grey); } }
}
// nízky pavilón vo dvore: základňa, krček k bloku a dve vyvýšené haly
function upsPavilion(yG) {
  const M = upsMats(), O = { x: -247.6, z: 278.4 }, base = 5.2, W = 43, D = 24.4;
  const block = (o, r, y0, y1, rows, sock) => { const p = upsRect(o, ...r); for (let i = 0; i < 4; i++) upsWall(hatEdge(p[i], p[(i + 1) % 4]), y0, y1, rows, 1.8, { sock }); upsRoof(p, y1, .4); };
  block(O, [0, W, 0, D], yG - 1.8, yG + base, [[yG + 1.3, 2.3]], yG + .5);
  block(O, [12.8, 25.2, D, D + 10], yG - 1.4, yG + base - .3, [[yG + 1.3, 2]], yG + .5);   // krček
  block(O, [2.6, 20.4, 2.6, 21], yG + base - .5, yG + 7.7, [[yG + 6, 1.1]]);
  block(O, [23, 40.4, 2.6, 19], yG + base - .5, yG + 10.2, [[yG + 7.9, 1.4]]);
}
function buildUpsvar() {
  const { slab, pav, porch } = UPS.b; let front = null;
  if (slab) front = upsSlab(slab.upsG);
  if (front && porch) upsPorch(front, porch.upsG);
  if (pav) upsPavilion(pav.upsG);
  console.log('ÚPSVaR Levice: ' + Object.keys(UPS.b).length + ' stavby');
}
