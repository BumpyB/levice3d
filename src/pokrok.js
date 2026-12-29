'use strict';
// Levice 3D – OD Pokrok a ulica M. R. Štefánika pri ňom (`pok*`)
/* Predloha: dve fotky používateľa z ulice. Podľa nich: široká vozovka s jedným pruhom v každom smere a pozdĺžnym státím po oboch stranách, biele rohy státí,
   obrubník, úzky pás trávy a živé ploty, na severnej strane dvojramenné a na južnej jednoramenné lampy, pri rozdvojení ulice šrafovaný klin. Pokrok: biele prízemie,
   nad ním broskyňové zvislé rebrá a medzi nimi modré pásy s oknami, pri západnej stene podjazd (vedie ním aj cesta z OSM), na okraji strechy svetlá tabuľa.
   Z OSM: pôdorys, pásy státí, os podjazdu, názov. ODHAD: rozstup rebier a okien, severná strana, výklady na východe, stĺpy podjazdu, tabuľa (na fotke nečitateľná;
   ROZKROK je zámerný vtip na želanie používateľa), presná šírka vozovky (13,2 m), výška plotov. */
const POK = { ID: 238134331, A: { x: 208, z: -173 }, B: { x: 0, z: -139 }, HW: 6.6, OFF: 5.35, BAY: 6, in: null };
const POK_BAYS = [[1, 38, 113], [1, 124, 189], [-1, 38, 114]];      // [strana (1 = juh), x od, x do]; pri križovatke na západe sa nestojí
const POK_LAMP = [16, 46, 76, 106, 146, 176];                         // x stĺpov, na oboch stranách oproti sebe

// bod ulice: x mapy pozdĺž osi, o = od osi na juh
function pokAt(x, o) { const A = POK.A, B = POK.B, L = Math.hypot(A.x - B.x, A.z - B.z), ux = (A.x - B.x) / L, uz = (A.z - B.z) / L, t = (x - B.x) / (A.x - B.x); return { x: B.x + (A.x - B.x) * t - uz * o, z: B.z + (A.z - B.z) * t + ux * o, ux, uz }; }
// po buildWorld: samostatné pásy státia z OSM nahradí pozdĺžne státie priamo na širšej vozovke
function pokPrepare() {
  const W = WORLD; W.paved = W.paved.filter(p => { if (!p.park) return true; const c = centroid(p.pts); if (c.x < 10 || c.x > 195) return true; const a = pokAt(c.x, 0); return Math.abs(c.z - a.z) > 9; });
  for (const [s, x0, x1] of POK_BAYS) {
    const P = [pokAt(x0, s * 3.4), pokAt(x1, s * 3.4), pokAt(x1, s * 6.5), pokAt(x0, s * 6.5)].map(p => ({ x: p.x, z: p.z })), k = Math.cos(Math.atan2(POK.A.z - POK.B.z, POK.A.x - POK.B.x)), n = Math.floor((x1 - x0) / k / POK.BAY), bays = [];
    for (let i = 0; i < n; i++) { const q = pokAt(x0 + (i + .5) * POK.BAY * k, s * POK.OFF); bays.push({ x: q.x, z: q.z, nx: -s * q.ux, nz: -s * q.uz, d: .72 }); }      // autá stoja v smere jazdy
    W.paved.push({ pts: P, park: true, bays });
  }
  W.paved.push({ pts: POK_WEDGE.map(q => ({ x: q[0], z: q[1] })), park: true, bays: [] });
}
// klin medzi rozdvojenými smermi (súradnice podľa osí ciest z OSM)
const POK_WEDGE = [[2, -139.4], [-33, -138.2], [-34.5, -130], [-31, -130.4]];
function pokLamps() {
  const out = [];
  for (const x of POK_LAMP) for (const s of [-1, 1]) { const p = pokAt(x, s * (POK.HW + 1)), q = pokAt(x, 0), ax = s * p.uz, az = -s * p.ux; out.push({ x: p.x, z: p.z, ax, az, rx: q.x, rz: q.z, dbl: s < 0 }); }
  return out;
}
// značky na vozovke: stredová čiara, rohy státí (volá laneMarks v lanes.js)
function pokMarks(marks, inT, crossed, hf) {
  const W = .06, put = (x, o, hl, hw) => { const p = pokAt(x, o); if (inT(p.x, p.z)) addQuad(marks, p.x, p.z, p.ux, p.uz, hl, hw, ROAD_Y, hf); }, k = .987;
  for (let x = 20; x < 204; x += 9) { const p = pokAt(x, 0); if (!crossed(p.x, p.z)) put(x, 0, 1.5, W); }
  for (const [s, x0, x1] of POK_BAYS) { const n = Math.floor((x1 - x0) / k / POK.BAY); for (let i = 0; i <= n; i++) { const x = x0 + i * POK.BAY * k; put(x, s * 4.75, W, .55); put(x + (i === n ? -.4 : i ? 0 : .4), s * 4.2, i && i < n ? .8 : .4, W); } }
  // šrafovaný klin: obrys a šikmé pruhy
  const [a, b, c, d] = POK_WEDGE, at = (t, v) => { const n = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], m = [a[0] + (d[0] - a[0]) * t, a[1] + (d[1] - a[1]) * t]; return [n[0] + (m[0] - n[0]) * v, n[1] + (m[1] - n[1]) * v]; };
  const seg = (p, q, w) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; if (L > .4 && inT(x, z)) addQuad(marks, x, z, (q[0] - p[0]) / L, (q[1] - p[1]) / L, L / 2, w, ROAD_Y, hf); };
  const T0 = .4, T1 = .74, N = 10; for (const v of [.3, .9]) for (let i = 0; i < 3; i++) seg(at(T0 + (T1 - T0) * i / 3, v), at(T0 + (T1 - T0) * (i + 1) / 3, v), .06);
  seg(at(T1, .3), at(T1, .9), .06); for (let i = 0; i < N; i++) { const t = T0 + (T1 - T0) * i / N; seg(at(t, .3), at(Math.min(T1, t + .045), .9), .11); }
}

/* ---------- živé ploty ---------- */
function pokHedgeFree(x, z) {
  if (WORLD.roadGrid.query(x, z, []).some(s => segClosest(x, z, s.ax, s.az, s.bx, s.bz).d < (s.hw || 3) + 1)) return false;
  if (stFootInit().some(F => { const b = F._hb || (F._hb = bboxOf(F, 2)); if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return false; for (let i = 1; i < F.pts.length; i++) if (pointSegDist(x, z, F.pts[i - 1].x, F.pts[i - 1].z, F.pts[i].x, F.pts[i].z) < F.hw + .95) return true; return false; })) return false;
  if (WORLD.paved.some(p => Math.hypot((p.pts[0].x) - x, p.pts[0].z - z) < 220 && pointInPoly(x, z, p.pts))) return false;
  return !WORLD.bldGrid.query(x, z, []).some(b => b.pts && b.pts.length > 2 && pointInPoly(x, z, b.pts));
}
// strihaný plot ako rad prierezov s nerovným povrchom; P = body stredu po 0,8 m
function pokHedgeMesh(P, r, mat) {
  const pos = [], idx = [], col = [], S = [[-.72, -.1], [-.78, .55], [-.6, 1.08], [0, 1.2], [.6, 1.08], [.78, .55], [.72, -.1]], n = P.length, m = S.length;
  P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, y = groundH(p.x, p.z), e = i === 0 || i === n - 1 ? .72 : 1;
    for (const [w, h] of S) { const o = w * e * (.88 + r() * .26), k = .82 + r() * .3; pos.push(p.x + nx * o + (r() - .5) * .16, y + (h < 0 ? h : h * e * (.9 + r() * .22)), p.z + nz * o + (r() - .5) * .16); const f = h < 0 ? .6 : .72 + h * .28; col.push(.36 * k * f, .56 * k * f, .22 * k * f); }
    if (i) for (let j = 0; j < m - 1; j++) { const q = (i - 1) * m + j, w = i * m + j; idx.push(q, q + 1, w, w, q + 1, w + 1); } });
  for (const [o, f] of [[0, 1], [(n - 1) * m, 0]]) for (let j = 1; j < m - 1; j++) f ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();      // hranaté plôšky ako koruny stromov
  const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; scene.add(o);
}
function pokBuild() {
  const r = artRnd(238), mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const s of [-1, 1]) for (const o of s < 0 ? [10.2] : [9.6]) { let run = []; const end = () => { if (run.length > 4) pokHedgeMesh(run, r, mat); run = []; };
    for (let x = 6; x < 200; x += .8) { const p = pokAt(x, s * o); if (pokHedgeFree(p.x, p.z)) run.push({ x: p.x, z: p.z }); else end(); if (run.length > 44) { const l = run[run.length - 1]; end(); run.push(l); } } end(); }
}
// po stromoch, pred dlaždicami: kmene z vozovky a plotu preč
function pokClear() { for (let x = 0; x < 205; x += 3) { const p = pokAt(x, 0); treesClearNear(p.x, p.z, POK.HW + 1.2); } }

/* ---------- OD Pokrok ---------- */
const POK_GF = 3.9;      // výška prízemia a podjazdu
// po shopsMark: prízemie (a teda aj prekážka) je o podjazd užšie než poschodia
function pokMark() {
  const b = SHOP.b.pokrok; if (!b) return; const a = { x: 132, z: -179 }, c = { x: 123, z: -240 }, L = Math.hypot(c.x - a.x, c.z - a.z), nx = -(c.z - a.z) / L, nz = (c.x - a.x) / L, d = p => (p.x - a.x) * nx + (p.z - a.z) * nz - 2.9, P = b.shopPts, cut = f => { const o = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], u = f * d(p), v = f * d(q); if (u >= 0) o.push(p); if (u * v < 0) { const t = u / (u - v); o.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }); } }); return o; };
  POK.in = cut(1); POK.pass = cut(-1); if (POK.in.length < 3) return; b.pts = POK.in;
  POK.west = b.shW.filter(e => d(e.a) < 0 && d(e.c) < 0); pkyMark(b);
}
function buildPokrok() {
  const b = SHOP.b.pokrok; if (!b || !POK.in) return;
  const M = shopMats(), y0 = b.shY0, yE = b.shYE, yG = b.shG0, GF = yG + POK_GF, mat = c => new THREE.MeshLambertMaterial({ color: c }), rib = mat(0xf2c795), white = mat(0xf0eee8), pois = shopNearPois(b, 22).filter(p => !/pokrok/i.test(p.name));
  // prízemie: biela omietka, výklady tam, kde sa chodí
  for (const { e, k } of pkyWalls()) {
    if (k) { facadeWall(e.a, e.c, y0, GF, 34, (g, W, H, sx, R, sy, L) => { const door = k === 'door'; facPlaster(g, W, H, door ? '#dedcd2' : '#a9a69c'); namNoise(g, W, H, door ? 110 : 420); if (door) for (let u = 1.9; u < L - 2; u += 3) glassRect(g, u * sx, R(yG + 2.7), 2.4 * sx, 2.65 * sy, '#efeee8', 2, 2); }); continue; }      // steny priechodu (pokrok-yard.js)
    const pass = POK.west.length && !b.shW.some(w => Math.abs(w.nx * e.nx + w.nz * e.nz) > .999 && Math.hypot(w.mx - e.mx, w.mz - e.mz) < w.L / 2 && Math.abs((e.mx - w.mx) * w.nx + (e.mz - w.mz) * w.nz) < .3), front = e.nx > .7 && !pass, north = e.nz < -.7;
    facadeWall(e.a, e.c, y0, GF, 30, (g, W, H, sx, R, sy, L) => {
      const at = shMeter(g, R, sx, sy); facPlaster(g, W, H, pass ? '#dcd9d1' : '#efede7'); namNoise(g, W, H, 110); at(0, y0, L, .85, '#a9a59c');
      if (north) { for (let u = 2; u < L - 3; u += 5.4) at(u, yG + .1, 2.4, 2.6, '#7d838a'); return; }      // zásobovacie brány
      for (let u = .9; u < L - 2; u += 4.6) { const w = Math.min(3.7, L - u - .9), door = front && u > L / 2 - 2.3 && u <= L / 2 + 2.3; if (w < 1.2) continue;
        glassRect(g, u * sx, R(yG + 3.1), w * sx, (door ? 3 : 2.3) * sy, door ? '#c9ccce' : '#eceae4', door ? 2 : 3); }
      if (front) pois.slice(0, 6).forEach(p => { const u = L - ((p.x - e.a.x) * e.ux + (p.z - e.a.z) * e.uz); if (u > 3 && u < L - 3) shFascia(g, R, sx, sy, L, yG + 3.25, .5, p.name, '#f7f5ef', '#4b5560', u); });
    });
  }
  // poschodia: modré pásy s oknami medzi rebrami
  for (const e of b.shW) {
    const n = Math.max(1, Math.round((e.L - 1.1) / 4.5)), step = (e.L - 1.1) / n, h = hatEdge(e.a, e.c), hid = e.nx < -.7 ? null : 1;
    facadeWall(e.a, e.c, GF, yE, 34, (g, W, H, sx, R, sy, L) => {
      const at = shMeter(g, R, sx, sy); facPlaster(g, W, H, '#a9c8dd'); namNoise(g, W, H, 120); at(0, GF, L, .35, '#efede7'); at(0, yE - .45, L, .45, '#efede7');
      for (let i = 0; i < n; i++) { const u = 1.1 + i * step, w = step - 1.1; at(u, GF + 2.35, w, .5, '#93b6ce');
        for (const y of [GF + .75, GF + 3.05]) for (const k of [0, 1]) namWin(g, (u + .2 + k * (w / 2)) * sx, R(y + 1.6), (w / 2 - .4) * sx, 1.6 * sy, '#f4f3ee'); }
    });
    for (let i = 0; i <= n; i++) hatBox(h, i * step, i * step + 1.1, GF + .2, yE - .1, 0, .34, rib);
    hatBox(h, 0, e.L, yE - .12, yE + .12, -.35, .42, white);
  }
  // podjazd: strop a stĺpy pri západnej hrane
  flatRoof(POK.pass, GF, 0xd8d5cd);
  for (const e of POK.west) { const h = hatEdge(e.a, e.c), n = Math.max(1, Math.round(e.L / 6)); for (let i = 0; i <= n; i++) { const p = h.at(Math.min(e.L - .3, Math.max(.3, i * e.L / n)), -.3), g = groundH(p.x, p.z), rot = Math.atan2(e.nx, e.nz); sqrBox(.5, GF - g + .5, .5, p.x, (GF + g - .5) / 2, p.z, rot, white); sqrSolid(sqrRect(p.x, p.z, rot, .25, .25), 3, -9950 - i); } }
  flatRoof(b.shopPts, yE - .3, 0x6a6d70); shRoofGear(b, yE - .3, 7);
  // tabuľa na streche pri ulici
  const s = b.shW.filter(e => e.nz > .7).sort((p, q) => q.L - p.L)[0]; if (s) { const h = hatEdge(s.a, s.c), p = h.at(s.L - 7, -.7), q = h.at(s.L - 7, -.78); shMount(shBoard('ROZKROK', 9, 1.9, '#f2f1ec', '#b3392f'), p.x, yE + 1.35, p.z, s.nx, s.nz); shMount(shPlane(9, 1.9, (g, W, H) => { g.fillStyle = '#d8d6cf'; g.fillRect(0, 0, W, H); }), q.x, yE + 1.35, q.z, -s.nx, -s.nz); for (const d of [-3.5, 0, 3.5]) hatBox(h, s.L - 7 + d - .06, s.L - 7 + d + .06, yE - .3, yE + 2.2, -.77, -.71, M.metalDark); }
}
