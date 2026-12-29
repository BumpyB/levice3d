'use strict';
// Levice 3D – komplex na Štefánikovej (`kpx*`): dva vežiaky a medzi nimi dva rady obchodov s prestrešeným prechodom; patrí k nemu aj budova s mozaikou (mosaic-house.js)
/* Predloha: tri fotky používateľa (prechod od juhovýchodu, balkónová strana červeného vežiaka, pohľad od ihriska). Pôdorysy sú z OSM, výšky z LLS (vežiaky 41,4 m,
   obchody a prístrešky asi 4,6 m). Pozor: LLS priradila nízkej budove s pivárňou výšku vežiaka nad ňou, preto mala 14 podlaží.
   Podľa fotiek: farby, balkóny striedavo na každom druhom podlaží, schodiskové veže s presklením, stĺpiky a rámy prístreškov (vľavo hrdzavé, vpravo zelené), nápisy
   Sofastudio Nábytok, COOP Supermarket, Templárov piváreň – vináreň. ODHAD: počet balkónových radov (10), 14 podlaží, rozmery okien a striech, strany mimo fotiek, maľba
   na čele pivárne len náznakom; nápis baru je na fotke prekrytý, preto tu nie je. */
const KPX_LLS = ['lls2865', 'lls2872'];      // prístrešky prechodu, ktoré LLS vydáva za domy
const KPX = { ID: { tw: 58382311, te: 58396232, w1: 58397648, w2: 58380566, e1: 58396702, e2: 58381307 }, B: null, H: 4.35, R: 41.4, N: 14, bx: [] };
// rohy pri prechode: západný rad (od mozaiky na sever), východný rad
const KPX_W = [{ x: -216.6, z: -122.2 }, { x: -250.4, z: -186.9 }], KPX_E = [{ x: -204.6, z: -133.8 }, { x: -238.3, z: -198.4 }];

function kpxMark() {
  const B = {}; for (const k in KPX.ID) { const b = WORLD.buildings.find(q => q.id === KPX.ID[k] && !q.custom); if (!b) { console.warn('komplex: chýba budova', KPX.ID[k]); return; } B[k] = b; }
  let g = -1e9; for (const k in B) for (const p of B[k].pts) g = Math.max(g, groundH(p.x, p.z)); KPX.g = g; KPX.B = B;
  for (const k in B) { const b = B[k], t = k[0] === 't', h = t ? KPX.R : KPX.H; b.custom = 'komplex-' + k; b.namSigns = true; b.lv = b.levels = t ? KPX.N : 1; b.yT = g + h; b.lid = { h, rs: 'flat', rh: 0, across: false, towers: [] }; b.shopPts = shopPts(b); }
}
// hranol na stene do spoločnej inštancovanej siete (balkóny, rebrá, stĺpiky): súradnice ako hatBox
function kpxBox(e, x0, x1, y0, y1, o0, o1, hex) { const p = e.at((x0 + x1) / 2, (o0 + o1) / 2); KPX.bx.push([p.x, (y0 + y1) / 2, p.z, Math.atan2(e.nx, e.nz), x1 - x0, y1 - y0, o1 - o0, hex]); }
function kpxFlush() {
  const L = KPX.bx, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), L.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  L.forEach((b, i) => { q.setFromAxisAngle(up, b[3]); m.setMatrixAt(i, M.compose(p.set(b[0], b[1], b[2]), q, s.set(b[4], b[5], b[6]))); m.setColorAt(i, c.setHex(b[7])); });
  m.castShadow = m.receiveShadow = true; m.userData.noBatch = true; imCullOn(m); scene.add(m); KPX.bx = [];
}

/* ---------- vežiak ---------- */
// C: farby { wall, gable, gable2 (šikmé pásy), rail, screen, stair, cap }
function kpxTower(b, C) {
  const g = KPX.g, y0 = g - 1, yR = g + KPX.R, FH = (KPX.R - 1.4) / KPX.N, P = b.shopPts, hx = c => parseInt(c.slice(1), 16), n0 = [.463, .886];      // n0 = smer balkónovej strany (JV)
  for (const w of shopWalls(P)) {
    const e = hatEdge(w.a, w.c), f = w.nx * n0[0] + w.nz * n0[1], L = w.L, front = f > .9, back = f < -.9, side = !front && !back, long = L > 9, far = back && Math.max(...P.map(p => (p.x - w.mx) * -n0[0] + (p.z - w.mz) * -n0[1])) < .8;      // far = čelo schodiskovej veže
    const stairSide = side && L < 6, top = far || stairSide ? yR + 3.2 : yR;
    facadeWall(w.a, w.c, y0, top, 15, (G, W, H, sx, R, sy) => {
      const at = shMeter(G, R, sx, sy); facPlaster(G, W, H, far || stairSide ? C.stair : side ? C.gable : C.wall);
      if (far) { at(L / 2 - 1.1, g + 2.6, 2.2, KPX.R - 1.6, '#e9ebe8'); for (let y = g + 2.7; y < yR + .6; y += 1.44) for (const k of [0, 1]) { G.fillStyle = k ? '#7f98a6' : '#93abb7'; at(L / 2 - 1.02 + k * 1.05, y, .98, 1.3); facWinMark(G, (L / 2 - 1.02 + k * 1.05) * sx, R(y + 1.3), .98 * sx, 1.3 * sy); } at(L / 2 - .9, g, 1.8, 2.3, '#4a5258'); at(0, yR + 1.4, L, 1.8, C.cap); return; }
      if (stairSide) { at(0, yR + 1.4, L, 1.8, C.cap); return; }
      if (side) {
        if (C.gable2) { G.save(); G.fillStyle = C.gable2; for (let i = -2; i < 9; i++) { const y = R(g + i * 5.4), d = 2.4 * sy; G.beginPath(); G.moveTo(0, y); G.lineTo(W, y - 2.6 * sy); G.lineTo(W, y - 2.6 * sy - d); G.lineTo(0, y - d); G.fill(); } G.restore(); }
        else { at(L * .42, g + 27, 2.6, 8, '#c08a2c'); G.fillStyle = 'rgba(70,55,30,.22)'; for (let k = 0; k <= KPX.N; k++) at(0, g + 1.2 + k * FH, L, .06); for (let u = 0; u < L; u += 3.1) G.fillRect(u * sx, 0, 1, H); }
        for (let k = 1; k < KPX.N; k++) namWin(G, (L * .5 - .45) * sx, R(g + 1.2 + k * FH + 2.1), .9 * sx, 1.25 * sy, '#f1f0eb'); return; }
      G.fillStyle = 'rgba(60,55,45,.16)'; for (let k = 0; k <= KPX.N; k++) at(0, g + 1.2 + k * FH, L, .05);
      const n = Math.max(1, Math.round(L / 3.3)), s = L / n;
      for (let k = front ? 0 : 1; k < KPX.N; k++) for (let i = 0; i < n; i++) { const u = i * s, y = g + 1.2 + k * FH, w1 = Math.min(1.9, s - .7);
        namWin(G, (u + (s - w1) / 2) * sx, R(y + 2.25), w1 * sx, 1.4 * sy, '#f4f3ee'); if (front && (i + k) % 2 === 0) { at(u + (s - w1) / 2 + w1 - .75, y + .1, .75, 2.15, '#e9e7e0'); at(u + (s - w1) / 2 + w1 - .65, y + .3, .55, 1.8, '#5d7080'); } }
    });
    if (front) { const n = Math.round(L / 3.3), s = L / n; for (let k = 1; k < KPX.N; k++) for (let i = 0; i < n; i++) if ((i + k) % 2 === 0) { const x = i * s, y = g + 1.2 + k * FH; kpxBox(e, x + .1, x + s - .1, y - .14, y, 0, 1.25, 0xb4aea3); kpxBox(e, x + .1, x + s - .1, y, y + .98, 1.17, 1.25, hx(C.rail)); for (const d of [.1, s - .18]) kpxBox(e, x + d, x + d + .08, y, y + .98, 0, 1.2, hx(C.rail)); kpxBox(e, x + s - .12, x + s - .02, y - .1, y + FH - .15, 0, .7, hx(C.screen)); } }
    if (back && !far && long) { for (let k = 1; k < KPX.N; k++) { const y = g + 1.2 + k * FH; kpxBox(e, .05, L - .05, y - .14, y, 0, 1.3, 0xb4aea3); kpxBox(e, .05, L - .05, y, y + .95, 1.22, 1.3, hx(C.rail)); } }
    kpxBox(e, 0, L, top - .05, top + .3, -.3, .06, far || stairSide ? hx(C.cap) : 0xa9a69e);
  }
  flatRoof(P, yR - .1, 0x74716b);
  // strechy schodiskových veží: vystupujúce rohy pôdorysu
  for (const w of shopWalls(P)) { const f = w.nx * n0[0] + w.nz * n0[1]; if (f > -.9 || w.L > 6) continue; const e = hatEdge(w.a, w.c); if (Math.max(...P.map(p => (p.x - w.mx) * -n0[0] + (p.z - w.mz) * -n0[1])) > .8) continue; hatBox(e, 0, w.L, yR + 2.9, yR + 3.18, -3.6, 0, shopMats().roof); hatBox(e, 0, w.L, yR - .2, yR + 3, -3.6, -3.2, new THREE.MeshLambertMaterial({ color: hx(C.stair) })); }
}

/* ---------- rady obchodov ---------- */
// stena s piliermi a oknami; o: { pil farba piliera, wall, par parapet, glass počet delení, step, orange }
function kpxShopWall(w, o) {
  const g = KPX.g, y0 = g - 1, H1 = KPX.H, e = hatEdge(w.a, w.c), n = Math.max(1, Math.round(w.L / (o.step || 3))), s = w.L / n;
  facadeWall(w.a, w.c, y0, g + H1, 30, (G, W, H, sx, R, sy, L) => { const at = shMeter(G, R, sx, sy); facPlaster(G, W, H, o.wall); namNoise(G, W, H, 70, .05); at(0, y0, L, 1.35, '#6f6a62'); at(0, g + 3.45, L, H1 - 3.45, '#e6e2d8');
    if (o.blank) return; for (let i = 0; i < n; i++) { const u = i * s + .32, v = s - .64; at(u, g + .4, v, .75, o.par); glassRect(G, u * sx, R(g + 3.2), v * sx, 2 * sy, o.frame || '#4c443d', 2); } });
  if (!o.blank) for (let i = 0; i <= n; i++) kpxBox(e, Math.max(0, i * s - .22), Math.min(w.L, i * s + .22), g - .3, g + 3.45, 0, .22, o.pil);
  kpxBox(e, 0, w.L, g + H1 - .04, g + H1 + .1, -.3, .1, 0x5b5a58); return e;
}
// prístrešok pozdĺž steny: e = hrana, x0..x1, šírka d
function kpxCanopy(e, x0, x1, d, hex, tin) {
  const y = KPX.g + 4.08, n = Math.max(1, Math.round((x1 - x0) / 5.6)); hatBox(e, x0, x1, y + .16, y + .22, .25, d + .15, tin);
  for (const o of [.35, d]) kpxBox(e, x0, x1, y - .08, y + .16, o - .06, o + .06, hex);
  for (let i = 0; i <= n; i++) { const x = x0 + .1 + (x1 - x0 - .2) * i / n, p = e.at(x, d), gy = groundH(p.x, p.z); kpxBox(e, x - .05, x + .05, y - .06, y + .14, .3, d, hex); kpxBox(e, x - .06, x + .06, gy - .3, y, d - .06, d + .06, hex); sqrSolid(sqrRect(p.x, p.z, 0, .09, .09), 3, -9990 - i); }
}
function kpxBuild() {
  const B = KPX.B; if (!B) return; const g = KPX.g, M = shopMats(), tan = 0xc2a77a;
  kpxTower(B.te, { wall: '#dcd8ce', gable: '#b7995c', rail: '#c98d7c', screen: '#8e3f38', stair: '#b99a72', cap: '#7c3530' });
  kpxTower(B.tw, { wall: '#e3dfb4', gable: '#dcd6c6', gable2: '#a9a8a6', rail: '#d3cb8a', screen: '#a7a552', stair: '#a8a64e', cap: '#a8a64e' });
  // vežiak stojí pri obchodoch: steny, ktoré sa dotýkajú susedov, sa nekreslia dvakrát
  const near = (w, P) => { let k = 0; for (const t of [.2, .5, .8]) { const x = w.a.x + (w.c.x - w.a.x) * t + w.nx * .4, z = w.a.z + (w.c.z - w.a.z) * t + w.nz * .4; if (pointInPoly(x, z, P)) k++; } return k > 1; }, all = Object.values(B).concat(MZD.b || []);
  for (const k of ['w1', 'w2', 'e1', 'e2']) { const b = B[k]; for (const w of shopWalls(b.shopPts)) {
    if (all.some(q => q !== b && near(w, q.pts))) continue; const pass = k[0] === 'w' ? w.nx > .8 : w.nx < -.8, se = k === 'e1' && w.nz > .8, nw = w.nz < -.8;
    if (se) kpxPub(w); else if (pass) kpxShopWall(w, k === 'w2' ? { wall: '#d98a52', par: '#cf7c44', pil: 0xe39a63 } : k === 'w1' ? { wall: '#c9bea8', par: '#a8a296', pil: tan } : { wall: '#d6cdbb', par: '#a5443a', pil: 0xddd5c4, step: 3.6 });
    else if (nw) kpxNorth(w, k); else kpxShopWall(w, { wall: '#c8c0b0', par: '#a8a296', pil: tan, step: 4.2 }); }
    flatRoof(b.shopPts, g + KPX.H - .25, 0x6d6a64); }
  // prechod: prístrešky po oboch stranách, priečne rámy na koncoch a zelený pútač
  const W = hatEdge(KPX_W[1], KPX_W[0]), E = hatEdge(KPX_E[0], KPX_E[1]), rust = 0x7a3f30, green = 0x5f8a68, tin = new THREE.MeshLambertMaterial({ color: 0x9b9d9a }), wx = W.nx > 0 ? W : hatEdge(KPX_W[0], KPX_W[1]), ex = E.nx < 0 ? E : hatEdge(KPX_E[1], KPX_E[0]);
  kpxCanopy(wx, .2, wx.L - .2, 3.5, rust, tin); kpxCanopy(ex, .2, ex.L - .2, 4.4, green, tin);
  const south = (e, d) => { const a = e.at(1.2, d), b = e.at(e.L - 1.2, d); return a.z > b.z ? a : b; }, p = south(wx, 3.5), q = south(ex, 4.4), y = g + 4.08, bar = (a, b, hex) => { const L = Math.hypot(b.x - a.x, b.z - a.z), o = hatEdge(a, b); kpxBox(o, 0, L, y - .06, y + .16, -.07, .07, hex); return o; };
  const o = bar(p, q, rust), f = o.nz > 0 ? o : hatEdge(q, p), mid = f.at(f.L / 2, .14), sign = shPlane(f.L + 1.6, 1.25, (G, w, h) => { G.fillStyle = '#a6dc3f'; G.fillRect(0, 0, w, h); G.fillStyle = '#1d2a1c'; G.textBaseline = 'middle'; G.textAlign = 'center'; G.fillStyle = '#ffffff'; G.fillRect(w * .14, h * .3, w * .26, h * .4); G.strokeStyle = '#3b3f3a'; G.lineWidth = h * .035; G.strokeRect(w * .14, h * .3, w * .26, h * .4); G.fillStyle = '#3b3f3a'; shFit(G, 'SOFASTUDIO', w * .24, h * .3, '600'); G.fillText('SOFASTUDIO', w * .27, h * .51); G.fillStyle = '#17210f'; G.font = 'italic 700 ' + Math.round(h * .62) + 'px Georgia, serif'; G.fillText('NÁBYTOK', w * .69, h * .54, w * .54);
    G.strokeStyle = '#2c3a22'; G.lineWidth = h * .04; G.strokeRect(w * .05, h * .42, w * .055, h * .22); G.beginPath(); G.arc(w * .0775, h * .42, w * .02, Math.PI, 0); G.stroke(); }, false, 90, true); shMount(sign, mid.x, y + .75, mid.z, f.nx, f.nz);
  shMount(shPlane(f.L + 1.6, 1.25, (G, w, h) => { G.fillStyle = '#c9cbc4'; G.fillRect(0, 0, w, h); }), f.at(f.L / 2, .1).x, y + .75, f.at(f.L / 2, .1).z, -f.nx, -f.nz);
  // COOP na čele východného prístrešku
  { const c = south(ex, 2.3), m = shPlane(4.2, .8, (G, w, h) => { G.fillStyle = '#d98f84'; G.fillRect(0, 0, w, h); G.fillStyle = '#fff'; G.fillRect(0, 0, w * .2, h); G.fillStyle = '#c4231f'; G.textAlign = 'center'; G.textBaseline = 'middle'; shFit(G, 'COOP', w * .16, h * .5); G.fillText('COOP', w * .1, h * .52); G.fillStyle = '#fff'; shFit(G, 'SUPERMARKET', w * .72, h * .66); G.fillText('SUPERMARKET', w * .6, h * .54); }, false, 90, true); shMount(m, c.x + f.nx * 1.3, y + .5, c.z + f.nz * 1.3, f.nx, f.nz); }
  // stred prechodu: kríky (zlatý dážď pri ústí), plagátový stojan; severné ústie: stĺpiky
  const r = artRnd(407), ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), bush = [0x5d8a34, 0x4b7a2c, 0xd9b12c].map(c => new THREE.MeshLambertMaterial({ color: c })), Lc = wx.L, ax = t => { const a = wx.at(t, 7.4); return a; }, sgn = wx.at(0, 0).z > wx.at(Lc, 0).z ? 1 : -1, sx = t => sgn > 0 ? t : Lc - t; ico.deleteAttribute('normal'); ico.computeVertexNormals();      // hranaté plôšky
  for (let t = 9; t < Lc - 14; t += 1.5 + r() * 1.6) { const c = ax(sx(t)), k = .55 + r() * .5, m = new THREE.Mesh(ico, bush[t < 20 && r() < .6 ? 2 : r() * 2 | 0]); m.position.set(c.x + (r() - .5) * 2, groundH(c.x, c.z) + k * .6, c.z + (r() - .5) * 2); m.scale.set(k * 1.3, k, k * 1.2); m.rotation.y = r() * 6; m.castShadow = m.receiveShadow = true; scene.add(m); }
  { const c = ax(sx(4)), gy = groundH(c.x, c.z), rot = Math.atan2(f.nx, f.nz), steel = new THREE.MeshLambertMaterial({ color: 0xa3a8aa }); for (const d of [-.62, .62]) sqrBox(.07, 2.7, .07, c.x + Math.cos(rot) * d, gy + 1.35, c.z - Math.sin(rot) * d, rot, steel); sqrBox(1.3, .08, .5, c.x, gy + 2.72, c.z, rot, steel);
    for (const s of [1, -1]) shMount(shPlane(1.1, 1.75, (G, w, h) => { G.fillStyle = '#e9e6dd'; G.fillRect(0, 0, w, h); const q = artRnd(s + 9), C = ['#d8c24a', '#3f6fa8', '#b8433a', '#e8e4da', '#5a8a52', '#2f3338', '#d98a3f']; for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { G.fillStyle = C[q() * 7 | 0]; G.fillRect((i + .08) * w / 4, (j + .07) * h / 5, w / 4 * .84, h / 5 * .86); } }, false, 90), c.x + f.nx * .04 * s, gy + 1.55, c.z + f.nz * .04 * s, f.nx * s, f.nz * s);      // plagáty len ako farebné plochy, bez textu
    sqrSolid(sqrRect(c.x, c.z, rot, .7, .15), 2.6, -9989); }
  for (let i = 0; i < 4; i++) { const c = wx.at(sx(Lc + 1.5), 4.2 + i * 1.7), gy = groundH(c.x, c.z), pm = i ? M.white : M.metalDark; sqrBox(.11, 1, .11, c.x, gy + .5, c.z, 0, pm); sqrSolid(sqrRect(c.x, c.z, 0, .08, .08), 1, -9980 - i); }
  kpxFlush();
}
// čelo pivárne (JV): hnedá maľba s nápisom, vpravo zvislé rebrá s oknami
function kpxPub(w) {
  const g = KPX.g, y0 = g - 1, L = w.L, m = L * .56, e = hatEdge(w.a, w.c); facadeWall(w.a, w.c, y0, g + KPX.H, 56, (G, W, H, sx, R, sy) => { const at = shMeter(G, R, sx, sy); facPlaster(G, W, H, '#cfc6b4'); at(0, y0, L, 1.4, '#77726a'); at(0, g + 3.45, L, KPX.H - 3.45, '#e2ddd2');
    const gr = G.createLinearGradient(0, R(g + 3.4), 0, R(g + .5)); gr.addColorStop(0, '#b3937a'); gr.addColorStop(1, '#8f725c'); G.fillStyle = gr; G.fillRect(.6 * sx, R(g + 3.4), (m - .6) * sx, 2.9 * sy); namNoise(G, m * sx, H, 40, .07);
    G.fillStyle = '#5e4838'; G.beginPath(); G.ellipse(m * .3 * sx, R(g + 1.2), 1.7 * sx, .5 * sy, 0, 0, 7); G.fill(); G.fillStyle = '#c9ab8c'; G.beginPath(); G.ellipse(m * .3 * sx, R(g + 1.32), 1.6 * sx, .42 * sy, 0, 0, 7); G.fill();      // stôl a klenutá pivnica
    G.fillStyle = '#c7b39a'; G.beginPath(); G.arc(m * .8 * sx, R(g + .55), 1.75 * sx, Math.PI, 0); G.fill(); G.fillStyle = '#7d8fa3'; G.fillRect((m * .8 - .32) * sx, R(g + 2), .64 * sx, .95 * sy); G.strokeStyle = '#6b5644'; G.lineWidth = 3; G.strokeRect((m * .8 - .32) * sx, R(g + 2), .64 * sx, .95 * sy);
    G.fillStyle = '#2c211a'; G.textAlign = 'center'; G.textBaseline = 'middle'; G.font = '700 ' + Math.round(.5 * sy) + 'px Georgia, serif'; G.fillText('TEMPLÁROV', m * .36 * sx, R(g + 2.95)); G.font = '600 ' + Math.round(.3 * sy) + 'px Georgia, serif'; G.fillText('PIVÁREŇ - VINÁREŇ', m * .36 * sx, R(g + 2.4));
    at(m, g + .4, L - m, 3.05, '#8d8272'); for (let u = m + .25; u < L - 1; u += 1.05) glassRect(G, u * sx, R(g + 3.2), .75 * sx, 2.1 * sy, '#4c443d', 1);
    at(.5, g + 3.62, 3, .55, '#b3302c'); G.fillStyle = '#fff'; shFit(G, 'U TEMPLÁROV', 2.6 * sx, .4 * sy); G.fillText('U TEMPLÁROV', 2 * sx, R(g + 3.88)); });
  for (let u = m; u < L - .1; u += 1.05) kpxBox(e, u - .1, u + .15, g + .4, g + 3.45, 0, .42, 0xcdb184); kpxBox(e, 0, L, g + 3.4, g + 3.5, 0, .45, 0xd8d2c4); kpxBox(e, 0, L, g + KPX.H - .04, g + KPX.H + .1, -.3, .1, 0x5b5a58);
}
// severné čelá (fotka od ihriska): sivobéžová omietka, na západnom rade fialovosivý diel s dvoma bordovými bránami
function kpxNorth(w, k) {
  const g = KPX.g, y0 = g - 1, e = hatEdge(w.a, w.c); facadeWall(w.a, w.c, y0, g + KPX.H, 30, (G, W, H, sx, R, sy, L) => { const at = shMeter(G, R, sx, sy); facPlaster(G, W, H, '#c6bba7'); namNoise(G, W, H, 60, .06); at(0, y0, L, 1.3, '#8a8378'); at(0, g + KPX.H - .4, L, .4, '#8d877d'); if (L < 6) return;
    if (k === 'w2') { at(L * .5, g - .1, L * .5, KPX.H - .3, '#8d808c'); for (const t of [.6, .8]) at(L * t, g, 2.1, 2.7, '#5a2a30'); at(L * .3, g + .1, 1, 2.1, '#c98a2c'); namWin(G, L * .1 * sx, R(g + 2.6), 1.9 * sx, 1.5 * sy, '#f1f0eb'); }
    else { at(L * .3, g + .1, 3.2, 2.4, '#6d6a66'); for (const t of [.55, .62]) at(L * t, g + 2.3, 1.1, .75, '#dfe1e0'); } });
  kpxBox(e, 0, w.L, g + KPX.H - .04, g + KPX.H + .1, -.3, .1, 0x5b5a58);
}
