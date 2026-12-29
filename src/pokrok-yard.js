'use strict';
// Levice 3D – priestranstvo za OD Pokrok a priechod popod budovu (pky*)
/* Predloha: dve fotky používateľa (dlažba s lavičkami a guľovými lampami; priechod so schodiskom) a ortofoto ZBGIS, z ktorého sú polohy: kruh, červené pásy
   a sivé rámy v dlažbe, lampy, betónové múriky, trojica striech reštaurácie Tilia (OSM 295552498), parkovisko. Priechod je stredné z piatich polí budovy.
   ODHAD: rozmery priechodu, počet stĺpov, poloha druhého schodiska, výšky múrikov a Tilie. Text informačnej tabule sa z fotky nedá spoľahlivo prečítať, sú na nej len riadky. */
const pkyAt = (a, b) => [150 + a * .04333, -250 + b * .04334];      // bod výrezu ortofota (1500 × 1615 px = 65 × 70 m) → svet
const PKY_PLAZA = [[213, 628], [330, 612], [345, 592], [560, 583], [628, 525], [630, 493], [790, 480], [830, 532], [955, 540], [1040, 622], [1085, 665], [1052, 720], [1048, 778], [900, 800], [760, 855], [600, 872], [540, 897], [390, 932], [262, 945]];
const PKY_RED = [[235, 715, 560, 668], [260, 850, 585, 805], [905, 612, 1000, 602], [935, 745, 1030, 738]], PKY_FRAME = [[270, 785], [410, 760], [480, 750], [545, 740], [720, 530], [910, 688]];
const PKY_TWIN = [[345, 768], [548, 737], [912, 687]], PKY_ONE = [[600, 512], [665, 315], [830, 478], [325, 952]], PKY_C = [750, 707];
const PKY_WALLS = [[[185, 122], [212, 325], [365, 295], [355, 208], [520, 185], [605, 235], [625, 430], [525, 440]], [[270, 392], [410, 372]], [[625, 375], [765, 360], [785, 462]]];
const PKY_LOT = [[470, 1045], [1165, 935], [1245, 925], [1480, 1150], [1400, 1200], [500, 1330]], PKY_STRIP = [[262, 945], [395, 945], [478, 1400], [492, 1545], [352, 1500]];
const PKY_WAY = [163.6, -216.3], PKY_TILIA = 295552498;
const PKY = { u: { x: .988, z: -.153 }, n: { x: -.153, z: -.988 }, E: { x: 160, z: -214.3 }, H: 6.25, D: 4, NL: 8.5, len: 30 };      // E = stred priechodu na východnej stene, u = na východ, n = na sever

const pkyP = (s, o) => ({ x: PKY.E.x - PKY.u.x * s + PKY.n.x * o, z: PKY.E.z - PKY.u.z * s + PKY.n.z * o });      // s = od východnej steny dovnútra, o = od osi priechodu na sever
// polygón orezaný polrovinou f(p) ≥ 0 (f lineárna)
function pkyCut(P, f) { const o = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], u = f(p), v = f(q); if (u >= 0) o.push(p); if (u * v < 0) { const t = u / (u - v); o.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }); } }); return o; }
// prízemie rozdelí priechod na južnú a severnú časť; severná je pri východnej stene odsadená (volá pokMark)
function pkyMark(b) {
  const T = WORLD.buildings.find(b => b.id === PKY_TILIA); if (T && !T.custom) { T.custom = 'tilia'; T.namSigns = true; PKY.T = T; let g = -1e9; for (const p of T.pts) g = Math.max(g, groundH(p.x, p.z)); T.yT = g + 4.6; T.yG = g + 2.5; PKY.Ty = g; }      // pred bldInit, inak by sa kreslila aj všeobecná budova
  const K = PKY, off = p => (p.x - K.E.x) * K.n.x + (p.z - K.E.z) * K.n.z, inn = p => -((p.x - K.E.x) * K.u.x + (p.z - K.E.z) * K.u.z), P = POK.in, e = b.shW.find(w => w.nx > .7); if (!e) return;
  { const t = ((K.E.x - e.a.x) * e.ux + (K.E.z - e.a.z) * e.uz); K.E = { x: e.a.x + e.ux * t, z: e.a.z + e.uz * t }; }      // presne na stenu
  K.S = pkyCut(P, p => -off(p) - K.H); const N = pkyCut(P, p => off(p) - K.H); K.mid = pkyCut(pkyCut(P, p => off(p) + K.H), p => K.H - off(p));
  K.N = pkyCut(N, p => inn(p) - K.D); K.N2 = pkyCut(pkyCut(N, p => K.D - inn(p)), p => off(p) - K.H - K.NL); K.notch = pkyCut(pkyCut(N, p => K.D - inn(p)), p => K.H + K.NL - off(p));      // odsadená časť pod poschodím
  K.len = Math.max(...K.mid.map(inn)); if (K.S.length < 3 || K.N.length < 3 || K.N2.length < 3 || K.notch.length < 3) { K.S = null; return; }
  b.passages = null;      // prejazd z OSM už nie je tunel v plnom dome, inak by držal hráča v úzkom páse
  b.pts = K.S; K.solid = [K.N, K.N2].map((q, i) => Object.assign(sqrSolid(q.slice(), 9, -10700 - i), { type: 'house', custom: 'pokrok-sever', namSigns: true, yT: b.yT }));
}
// steny prízemia: { e, k } – k = 'in' v priechode, 'door' odsadená stena s dverami, inak obvod
function pkyWalls() {
  const K = PKY; if (!K.S) return shopWalls(POK.in).map(e => ({ e, k: '' })); const edge = shopWalls(POK.in), out = [];
  for (const [i, Q] of [K.S, K.N, K.N2].entries()) for (const e of shopWalls(Q)) {
    const rim = edge.some(w => Math.abs((e.mx - w.a.x) * w.nx + (e.mz - w.a.z) * w.nz) < .15 && Math.abs(w.nx * e.nx + w.nz * e.nz) > .99); if (rim) { out.push({ e, k: '' }); continue; }
    const off = (e.mx - K.E.x) * K.n.x + (e.mz - K.E.z) * K.n.z; if (i === 2 && e.nx < -.7) continue;      // spoločná stena oboch severných častí
    out.push({ e, k: i === 1 && e.nx > .7 ? 'door' : 'in', o: off });
  }
  return out;
}

/* ---------- pred dlaždicami ---------- */
function pkyPrepare() {
  const W = WORLD, w = p => { const [x, z] = pkyAt(...p); return { x, z }; }; PKY.plaza = PKY_PLAZA.map(w);
  const L = W.paved.find(p => p.park && pointInPoly(185, -202, p.pts)); if (L) { const P = PKY_LOT.map(w); if ((polyArea(P) < 0) !== (polyArea(L.pts) < 0)) P.reverse(); L.pts = P; }      // v OSM siaha až na trávnik
  const r = artRnd(58); for (const [a, b] of [[560, 925], [620, 905], [690, 890], [760, 890], [850, 850], [915, 835], [985, 825], [1040, 845]]) { const [x, z] = pkyAt(a, b); for (let i = 0; i < 2; i++) PKA.bush.push({ x: x + (r() - .5) * 1.4, z: z + (r() - .5) * 1, k: .55 + r() * .4, c: r() * 2 | 0 }); }      // ihličnaté kríky pri dlažbe
}
function pkyClear() {
  const P = PKY.plaza; for (let x = 158; x < 198; x += 1.6) for (let z = -230; z < -208; z += 1.6) if (pointInPoly(x, z, P)) treesClearNear(x, z, 1.5);
  for (const L of PKY_WALLS) for (let i = 1; i < L.length; i++) for (let k = 0; k <= 8; k++) { const t = k / 8, [x, z] = pkyAt(L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t); treesClearNear(x, z, .8); }
  if (PKY.T) for (const p of PKY.T.pts) treesClearNear((p.x + PKY.T.cx) / 2, (p.z + PKY.T.cz) / 2, 3.4); for (const q of [...PKY_TWIN, ...PKY_ONE]) treesClearNear(...pkyAt(...q), 1.4);
}
// chodník z OSM cez dlažbu má vlastnú plochu
function pkyFootSkip(pts) { return pts.some(p => Math.hypot(p.x - PKY_WAY[0], p.z - PKY_WAY[1]) < .6); }
// svetlo guľových lámp (daynight.js); stĺpy stoja napevno tu
function pkyLamps() {
  const o = [], add = (x, z, np) => o.push({ x, z, ax: 0, az: 0, rx: x, rz: z, fix: 4.75, np }); for (const q of PKY_TWIN) { const [x, z] = pkyAt(...q); for (const s of [-1.15, 1.15]) add(x + PKY.u.x * s, z + PKY.u.z * s, s > 0); } for (const q of PKY_ONE) add(...pkyAt(...q)); return o;      // dvojica gúľ má jeden kruh svetla (np), inak by sa zem prepálila
}
// chodci: z ulice popri budove na dlažbu, cez priechod a k reštaurácii
function pkyWalks() { return PKY.S ? [[{ x: 169, z: -181 }, { x: 165.5, z: -205 }, { x: 166, z: -213 }, { x: 180, z: -214.3 }, { x: 196, z: -219 }], [{ x: 168, z: -219.5 }, pkyP(-1, 2.6), pkyP(PKY.len - .5, 2.6)], [{ x: 163.5, z: -222 }, { x: 178, z: -224.6 }, { x: 194, z: -224 }]] : []; }

/* ---------- stavba ---------- */
function pkyFrame(B, c, r0, r1, dy) { const f = (a, b) => ({ x: c[0] + PKY.u.x * a + PKY.n.x * b, z: c[1] + PKY.u.z * a + PKY.n.z * b, u: a / 1.6, v: b / 1.6 }); for (let k = 0; k < 4; k++) { const R = (a, b) => k === 0 ? f(a, b) : k === 1 ? f(-b, a) : k === 2 ? f(-a, -b) : f(b, -a), a = R(-r1, r0), b = R(r0, r0), c2 = R(r0, r1), d = R(-r1, r1); sqrTri(B, a, b, c2, dy, 6); sqrTri(B, a, c2, d, dy, 6); } }
function pkyYard(M) {
  const rot = -Math.atan2(PKY.u.z, PKY.u.x), P = a => a.map(q => pkyAt(...q)), pave = (s, c, v) => sqrPave(s, 256, 256, 64, 32, c, v, 'rgba(92,86,72,1)', 2), fl = (fn, m, o) => { const B = sqrBuf(); fn(B); sqrFlat(B, m, o); };
  const yel = sqrGroundMat(pave(91, [196, 176, 134], 26), 0xffffff, 1), red = sqrGroundMat(pave(92, [150, 88, 76], 22), 0xffffff, 3), gr = sqrGroundMat(pave(93, [112, 112, 108], 20), 0xffffff, 2), c = { x: pkyAt(...PKY_C)[0], z: pkyAt(...PKY_C)[1] };
  fl(B => sqrFill(B, P(PKY_STRIP), .045, 4), sqrGroundMat(null, 0x5c5d5f, 0), 3);
  fl(B => sqrFill(B, P(PKY_PLAZA), .05, 1.6, rot), yel, 4);
  fl(B => { sqrRing(B, c, 0, 2.7, .055, 1.6); sqrRing(B, c, 4.55, 6.05, .055, 1.6); for (const q of PKY_FRAME) pkyFrame(B, pkyAt(...q), .5, 1.1, .055); const [x, z] = pkyAt(980, 675); sqrRing(B, { x, z }, 0, 1.1, .055, 1.6); }, gr, 5);
  fl(B => { sqrRing(B, c, 2.7, 4.55, .06, 1.6); for (const [a, b, d, e] of PKY_RED) { const p = pkyAt(a, b), q = pkyAt(d, e); sqrStrip(B, [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q], .62, .62, .06, 1.6); } }, red, 6);
  // lampy: dvojica gúľ na priečnom ramene a jednoduché
  const ballM = PKY.ballM = new THREE.MeshBasicMaterial({ color: 0xe6e6de }), sph = new THREE.SphereGeometry(.24, 14, 10), W = new THREE.Group(); W.userData.noBatch = true; ballM.userData.glow = true; scene.add(W); let id = -10720;
  const pole = (x, z, two) => { const y = groundH(x, z), H = 4.5, c = new THREE.Mesh(new THREE.CylinderGeometry(.05, .075, H, 8), M.pole); c.position.set(x, y + H / 2, z); c.castShadow = true; scene.add(c); sqrSolid(sqrRect(x, z, 0, .12, .12), H, id--);
    for (const s of two ? [-1, 1] : [0]) { const bx = x + PKY.u.x * 1.15 * s, bz = z + PKY.u.z * 1.15 * s, b = new THREE.Mesh(sph, ballM); b.position.set(bx, y + H + .26, bz); W.add(b); if (s) sqrBox(.05, .3, .05, bx, y + H - .08, bz, 0, M.pole); } if (two) sqrBox(2.34, .06, .06, x, y + H - .2, z, rot, M.pole); };
  // lavičky: betónové kvádre, medzi nimi prehnutá betónová doska a drevený sedák
  const bench = (x, z) => { const y = groundH(x, z) + .05, at = a => [x + PKY.u.x * a, z + PKY.u.z * a]; for (const s of [-1, 1]) { const p = at(s * 1.05); sqrBox(.34, .5, .56, p[0], y + .25, p[1], rot, M.conc); const q = at(s * .72), o = sqrBox(.5, .1, .5, q[0], y + .24, q[1], rot, M.conc); o.rotation.set(0, rot, s * .55, 'YXZ'); } sqrBox(1, .09, .5, x, y + .13, z, rot, M.conc); for (const b of [-.17, 0, .17]) sqrBox(1.8, .05, .14, x + PKY.n.x * b, y + .47, z + PKY.n.z * b, rot, M.wood); sqrSolid(sqrRect(x, z, rot, 1.22, .28), .9, id--); };
  PKY_TWIN.forEach((q, i) => { const [x, z] = pkyAt(...q); pole(x, z, true); for (const s of [-1, 1]) bench(x + PKY.u.x * 1.95 * s, z + PKY.u.z * 1.95 * s); if (!i) { const bx = x + PKY.u.x * .42, bz = z + PKY.u.z * .42 - .1, y = groundH(bx, bz); sqrBox(.5, .95, .5, bx, y + .5, bz, rot, M.conc); sqrBox(.54, .16, .54, bx, y + 1.02, bz, rot, M.brick); } }); for (const q of PKY_ONE) pole(...pkyAt(...q), false);
  // betónové múriky, plocha za nimi a vyvýšená plošina so schodmi
  for (const L of PKY_WALLS) for (let i = 1; i < L.length; i++) { const a = pkyAt(...L[i - 1]), b = pkyAt(...L[i]), g = (p, h) => [p[0], groundH(...p) + h, p[1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); cpkBeam(g(a, .4), g(b, .4), .32, 1.4, M.wall); cpkBeam(g(a, 1.12), g(b, 1.12), .42, .08, M.cap); sqrSolid(sqrRect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), l / 2, .18), 1.15, id--); }
  fl(B => sqrFill(B, P([[365, 215], [520, 192], [600, 240], [618, 425], [420, 440], [400, 380]]), .05, 3), sqrGroundMat(null, 0xa29c90, 1), 4);
  { const [x, z] = pkyAt(702, 420), y = groundH(x, z) + .48, hx = 3, hz = 1.75; sqrBox(hx * 2, .9, hz * 2, x, y - .45, z, rot, M.conc); for (let k = 0; k < 2; k++) sqrBox(hx * 2 - .3, .9, .38, x - PKY.n.x * (hz + .19 + k * .38), y - .16 * (k + 1) - .45, z - PKY.n.z * (hz + .19 + k * .38), rot, M.conc);
    const Q = sqrRect(x, z, rot, hx, hz); if (polyArea(Q) < 0) Q.reverse(); SURF_PADS.push({ pts: Q, y, cx: x, cz: z, x0: Math.min(...Q.map(p => p.x)), x1: Math.max(...Q.map(p => p.x)), z0: Math.min(...Q.map(p => p.z)), z1: Math.max(...Q.map(p => p.z)) }); }
  // tmavé zábradlie medzi cyklochodníkom a Percom
  { const a = [181.6, -253], b = [198.6, -235.4], n = 12, g = (t, h) => { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; return [x, groundH(x, z) + h, z]; }; for (let k = 0; k < n; k++) { for (const h of [.2, 1]) cpkBeam(g(k / n, h), g((k + 1) / n, h), .04, .04, M.iron); for (let i = 0; i < 12; i++) { const p = g((k + i / 12) / n, .55); sqrBox(i ? .02 : .05, i ? .85 : 1.1, i ? .02 : .05, p[0], p[1], p[2], 0, M.iron); } } }
}
// Tilia: tri rovnaké pavilóny s tmavými lomenými strechami, červené stĺpiky, svetlé parapety
function pkyTilia(M) {
  const T = PKY.T; if (!T) return; const A = { x: 195.6, z: -230 }, B = { x: 206.9, z: -219.3 }, L = Math.hypot(B.x - A.x, B.z - A.z), a = { x: (B.x - A.x) / L, z: (B.z - A.z) / L }, d = { x: a.z, z: -a.x }, rot = -Math.atan2(a.z, a.x), y = PKY.Ty + .1, D = 7.9, w = L / 3, at = (s, o) => [A.x + a.x * s + d.x * o, A.z + a.z * s + d.z * o];
  const box = (sx, h, sz, s, yy, o, m) => { const p = at(s, o); return sqrBox(sx, h, sz, p[0], y + yy, p[1], rot, m); };
  box(L + .3, 1.6, D + .3, L / 2, -.75, D / 2, M.conc); const glass = new THREE.MeshLambertMaterial({ color: 0x2a2f33 }); box(L - .5, 2.4, D - .5, L / 2, 1.25, D / 2, glass);
  for (const o of [.08, D - .08]) for (let k = 0; k < 3; k++) { box(w - .5, .85, .12, (k + .5) * w, .55, o, M.white); box(w - .3, .08, .2, (k + .5) * w, 1.02, o, M.dred); for (const s of [.12, w / 3, w * 2 / 3, w - .12]) box(s < .2 || s > w - .2 ? .2 : .08, 2.4, s < .2 || s > w - .2 ? .2 : .08, k * w + s, 1.25, o, M.dred); box(w, .3, .16, (k + .5) * w, 2.32, o, M.dred); }
  for (const s of [.08, L - .08]) { box(.12, .85, D - .5, s, .55, D / 2, M.white); for (let k = 1; k < 4; k++) box(.16, 2.4, .16, s, 1.25, D * k / 4, M.dred); box(.16, .3, D, s, 2.32, D / 2, M.dred); }
  // strecha: spoločná plytká obruba, nad každým pavilónom strmá časť a nízky hrebeň
  const pos = [], q = (p, y0) => { const c = at(p[0], p[1]); return [c[0], y + y0, c[1]]; }, quad = (a, b, c, e) => pos.push(...a, ...b, ...c, ...a, ...c, ...e), ring = (R, y0, S, y1) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(q(R[i], y0), q(R[j], y0), q(S[j], y1), q(S[i], y1)); } }, rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  for (let k = 0; k < 3; k++) { const x0 = k * w - (k ? 0 : .75), x1 = (k + 1) * w + (k < 2 ? 0 : .75), m0 = k * w + 1.05, m1 = (k + 1) * w - 1.05, t0 = k * w + 1.75, t1 = (k + 1) * w - 1.75; ring(rect(x0, x1, -.75, D + .75), 2.45, rect(m0, m1, 1.3, D - 1.3), 3.35); ring(rect(m0, m1, 1.3, D - 1.3), 3.35, rect(t0, t1, 2.1, D - 2.1), 4.45); const mid = k * w + w / 2; ring(rect(t0, t1, 2.1, D - 2.1), 4.45, rect(mid - .05, mid + .05, 2.9, D - 2.9), 4.75); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x4a4a4e, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; scene.add(o); box(L + 1.5, .1, D + 1.5, L / 2, 2.44, D / 2, M.dred);
}
// priechod popod Pokrok
function pkyPassage(M, GF) {
  const K = PKY, rot = -Math.atan2(K.u.z, K.u.x), H0 = groundH(K.E.x, K.E.z), box = (l, h, w, s, y, o, m) => { const p = pkyP(s, o); return sqrBox(l, h, w, p.x, y, p.z, rot, m); }; let id = -10760; const solid = (s, o, hl, hw, h) => { const p = pkyP(s, o); sqrSolid(sqrRect(p.x, p.z, rot, hl, hw), h, id--); };
  const tz = new THREE.CanvasTexture(texCanvas(256, 256, (g, W, H) => { const r = artRnd(17); g.fillStyle = '#a8875c'; g.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { g.fillStyle = ['#94703f', '#b8976a', '#80613f', '#c4a87c', '#9c7a50'][r() * 5 | 0]; const s = 1 + r() * 1.3; g.fillRect(r() * W, r() * H, s, s); } g.strokeStyle = 'rgba(60,46,32,.55)'; g.lineWidth = 1.5; for (let k = 0; k < 256; k += 64) { g.beginPath(); g.moveTo(k + .5, 0); g.lineTo(k + .5, H); g.moveTo(0, k + .5); g.lineTo(W, k + .5); g.stroke(); } })); tz.wrapS = tz.wrapT = THREE.RepeatWrapping; tz.anisotropy = 8;
  const F = sqrBuf(); for (const Q of [K.mid, K.notch]) sqrFill(F, Q.map(p => [p.x, p.z]), .05, 1.6, rot); const tm = sqrGroundMat(tz, 0xffffff, 2); for (const m of [tm, M.step, M.beam, M.rail]) ZIM.seen.add(m); sqrFlat(F, tm, 5);      // pod strechou nesneží
  { const e = sqrBuf(), a = pkyP(-.5, -K.H - 3), b = pkyP(-.5, K.H + K.NL); sqrLine(e, [a.x, a.z], [b.x, b.z], .55, .055); sqrFlat(e, sqrGroundMat(sqrPave(94, 256, 256, 64, 64, [186, 184, 176], 16, '#8c8a82', 2), 0xffffff, 2), 5); }      // svetlé dlaždice na hrane
  // strop: omietka, pri východnej strane lamely; trámy a stĺpy
  flatRoof(K.mid, GF - .02, 0xa9a69c); flatRoof(K.notch, GF - .02, 0xd8d4bf); for (let o = -K.H + .2; o < K.H + K.NL; o += .3) box(3.7, .05, .16, 2.05, GF - .05, o, M.slat);
  const cols = []; for (let s = .4; s < K.len - 1; s += 6) cols.push(s); for (const s of cols) { box(.55, GF - H0 + .4, .62, s, (GF + H0 - .4) / 2, 0, M.col); solid(s, 0, .28, .31, 3); if (s > 3) box(.4, .42, K.H * 2, s, GF - .23, 0, M.beam); } box(K.len - 4.4, .42, .45, (K.len + 4) / 2, GF - .23, 0, M.beam); box(.4, .42, K.H * 2 + K.NL, 3.95, GF - .23, K.NL / 2, M.beam);
  for (const o of [-K.H + .3, K.H + .1, K.H + K.NL - .35]) { box(.55, GF - H0 + .4, .62, .4, (GF + H0 - .4) / 2, o, M.col); solid(.4, o, .28, .31, 3); }
  // schodisko: nástupnice na dvoch schodniciach, biele zábradlie s dreveným držadlom; dir = 1 stúpa dovnútra
  const stair = (s0, o0, dir, w, cage) => { const N = 21, run = .29, g = pkyP(s0, o0), y0 = groundH(g.x, g.z) + .05, dh = (GF - y0) / (N + 1); for (let i = 0; i < N; i++) box(.33, .07, w, s0 + dir * (i + .5) * run, y0 + dh * (i + 1), o0, M.step);
    const a = (i, o, h) => { const p = pkyP(s0 + dir * i * run, o); return [p.x, y0 + dh * i + h, p.z]; }; for (const z of [-1, 1]) { const o = o0 + z * (w / 2 - .06); cpkBeam(a(0, o, -.04), a(N, o, -.04), .08, .22, M.beam); if (Math.abs(o) > K.H - .4) continue; for (let i = 0; i <= N - 5; i++) { const p = a(i + .5, o, .5); sqrBox(.03, .92, .03, p[0], p[1], p[2], rot, M.white); } cpkBeam(a(.2, o, .98), a(N - 4.5, o, .98), .07, .06, M.rail); cpkBeam(a(.2, o, .1), a(N - 4.5, o, .1), .03, .03, M.white); }
    solid(s0 + dir * N * run / 2, o0, N * run / 2, w / 2, 3.6);
    { const s1 = s0 + dir * (N * run + .1), q = pkyP(s1, o0), h = 1.55, pl = shPlane(w, h, (g, W, H) => { g.fillStyle = '#5a4a36'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f2c28'; g.fillRect(W * .3, H * .35, W * .4, H * .65); g.fillStyle = '#f6e6b8'; for (let k = 0; k < 3; k++) g.fillRect(W * (.36 + k * .02), H * (.05 + k * .09), W * (.28 - k * .04), H * .05); }, false, 60, true); shMount(pl, q.x, GF - h / 2 - .03, q.z, K.u.x * dir, K.u.z * dir); }      // osvetlená chodba na poschodí
    if (cage) { const top = GF - .05, bar = (s, o, b, t) => { const p = pkyP(s, o); sqrBox(.03, t - b, .03, p.x, (t + b) / 2, p.z, rot, M.white); }, s2 = s0 - dir * .45, on = o0 + w / 2 + .1; for (let o = o0 - w / 2; o <= on + .01; o += .2) bar(s2, o, y0 + 2.35, top); for (let s = 0; s < 2.6; s += .16) bar(s2 + dir * s, on, y0, top); for (const y of [2.35, 3.7]) { const p = pkyP(s2, o0 - w / 2), q = pkyP(s2, on); cpkBeam([p.x, y0 + y, p.z], [q.x, y0 + y, q.z], .05, .05, M.white); } for (let i = 0; i < 10; i++) { const t = i / 9; bar(s2 - dir * .5 * t, on + .15 + 1.15 * t, y0 + .06, y0 + 2.2); } const p = pkyP(s2, on + .15), q = pkyP(s2 - dir * .5, on + 1.3); for (const y of [.1, 2.2]) cpkBeam([p.x, y0 + y, p.z], [q.x, y0 + y, q.z], .04, .05, M.white); solid(s2 + dir * 1.1, on, 1.3, .05, 3); } };
  stair(7.2, -K.H + 1.45, 1, 2.5, true); stair(Math.min(K.len - 2, 20.5), K.H - .95, -1, 1.7, false);
  // informačná tabuľa so zubatým okrajom pri dverách (riadky bez textu) a tabuľka na stĺpe
  { const q = pkyP(K.D - .04, K.H + 1.1); shMount(shPlane(1, 2.7, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#aeb0ae'; g.beginPath(); g.moveTo(W, 0); g.lineTo(W, H); const n = 17; for (let k = n; k >= 0; k--) { g.lineTo(k % 2 ? 0 : W * .09, H * k / n); } g.closePath(); g.fill(); const r = artRnd(5), bar = (y, h) => { g.fillStyle = '#4c4f50'; g.fillRect(W * .09, H * y, W * .91, H * h); }; bar(0, .05); bar(.62, .05); g.fillStyle = '#5c5f60'; for (let k = 0; k < 13; k++) { const w = .4 + r() * .38; g.fillRect(W * (.54 - w / 2), H * (.085 + k * .04), W * w, H * .014); } for (let k = 0; k < 3; k++) g.fillRect(W * .25, H * (.7 + k * .035), W * .55, H * .012); }, true, 90), q.x, H0 + 1.95, q.z, K.u.x, K.u.z); }
  { const q = pkyP(.4 - .29, 0); shMount(shPlane(.36, .5, (g, W, H) => { g.fillStyle = '#efece6'; g.fillRect(0, 0, W, H); g.fillStyle = '#b5423a'; for (let k = 0; k < 6; k++) g.fillRect(W * .14, H * (.14 + k * .13), W * (.72 - k % 2 * .16), H * .035); }, false, 90), q.x, H0 + 2.35, q.z, K.u.x, K.u.z); }
}
function pkyBuild() {
  const m = (k, c) => vmMat('pky' + k, c), M = { pole: m('po', 0x5d5f60), conc: m('co', 0xa5a197), wood: m('wo', 0x6f665a), brick: m('br', 0xa2583f), wall: m('wa', 0xcfcabd), cap: m('ca', 0xb4afa2), iron: m('ir', 0x2b2f31), white: m('wh', 0xe6e4dd), dred: m('dr', 0x642b28), col: m('cl', 0xc3c0b7), beam: m('be', 0xa39f95), slat: m('sl', 0xe2dec8), step: m('st', 0xb5b3ac), rail: m('ra', 0x9a5f33) };
  pkyYard(M); pkyTilia(M); if (PKY.S && SHOP.b.pokrok) pkyPassage(M, SHOP.b.pokrok.shG0 + POK_GF);
}
