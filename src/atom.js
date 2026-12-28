'use strict';
// Levice 3D – komplex hotela Atóm (Sv. Michala 4) v podobe PRED rekonštrukciou (do r. 2015)
// =============================================================================
// Predloha: fotka od parkoviska Ditúrie (lacneubytovanie.net/fotky/0805_v.jpg) – béžová veža so 4 poľami a 7 podlažiami,
// hore 4 podlažia s tmavohnedým obkladom medzi béžovými rebrami, na streche rám a nápis „Atóm HOTEL“, vpravo krídlo
// so 6 poľami a 5 podlažiami, vľavo vzadu dnešný Bytový dom Atóm (vtedy 7 podlaží, dnes nadstavaný a ružovo-sivý).
// Členenie úsekov: letecká snímka (rám na streche, zlomy výšok) a LLS ÚGKK SR (úseky 25,4 / – / 11,5 m a 21,6 / 17,1 / 13,7 m).
// ODHAD (fotka to neukazuje): zadné strany a štíty, blok B a bytový dom v rovnakom štýle, spojovacie krčky, nízka hala v dvore,
// výška hornej časti haly. SZ štít s bufetmi a prístavba s mozaikou sú v atom-side.js (podľa fotiek). Nápis v 4. poli prízemia je na fotke nečitateľný, preto tam nie je.
// Označenie: hatMark() po shopsMark(), stavba: buildAtom() v staticBuild() v main.js.
// =============================================================================

const HAT_ID = { hall: 1376595161, block: 1378420771, flats: 58388424 };   // hotel s halou, protiľahlý blok, dnešný Bytový dom Atóm
const HAT_GF = 4, HAT_FH = 2.9, HAT_PAR = .9;                             // prízemie, podlažie, atika (m)
const HAT_C = { wall: '#d3c5a6', brown: '#3a2a23', brownDk: '#2b1e19', frame: '#eceae4', stone: '#6d675f', orange: '#c9512c' };
const HAT = { b: {}, M: null };
const hatH = n => HAT_GF + (n - 1) * HAT_FH + HAT_PAR;                     // výška úseku s n podlažiami

function hatMark() {
  for (const k in HAT_ID) {
    const b = WORLD.buildings.find(q => q.id === HAT_ID[k] && !q.custom);
    if (!b) { console.warn('atom: chýba budova', k, HAT_ID[k]); continue; }
    b.custom = 'hotel-atom'; b.namSigns = true;                            // generické steny, strechy a vývesy preskočiť
    let g1 = -1e9; for (const p of b.pts) g1 = Math.max(g1, groundH(p.x, p.z));
    b.hatG = g1; b.lv = b.levels = 7; b.yT = g1 + hatH(7);
    b.lid = { h: hatH(7), rs: 'flat', rh: 0, across: false, towers: [] };  // LLS má dnešnú nadstavbu bytového domu
    HAT.b[k] = b;
  }
}

function hatMats() {
  if (HAT.M) return HAT.M;
  const M = {}; for (const [k, c] of [['wall', 0xd3c5a6], ['brown', 0x33241e], ['metal', 0x4a4642], ['stone', 0x6d675f], ['roof', 0x6f6f6a], ['step', 0x9a958c]]) { M[k] = new THREE.MeshLambertMaterial({ color: c }); M[k].userData.shared = true; }
  return HAT.M = M;
}
// stena medzi a, c (kladný obrys → normála von); x sa meria od ľavého konca pri pohľade zvonka, teda od c
function hatEdge(a, c) {
  const L = Math.hypot(c.x - a.x, c.z - a.z), ux = (a.x - c.x) / L, uz = (a.z - c.z) / L, nx = (c.z - a.z) / L, nz = -(c.x - a.x) / L;
  return { a, c, L, nx, nz, at: (x, o) => ({ x: c.x + ux * x + nx * o, z: c.z + uz * x + nz * o }) };
}
// hranol na stene: x0..x1 pozdĺž, y0..y1, o0..o1 pred lícom
function hatBox(e, x0, x1, y0, y1, o0, o1, mat) {
  const p = e.at((x0 + x1) / 2, (o0 + o1) / 2), m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, o1 - o0), mat);
  m.position.set(p.x, (y0 + y1) / 2, p.z); m.rotation.y = Math.atan2(e.nx, e.nz); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
// dvojdielne okno so svetlým rámom a závesom (na fotke sú skoro všetky zatiahnuté)
function hatWin(g, x, y, w, h, sx) {
  const f = Math.max(2, .07 * sx);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - 2, y - 2, w + 4, h + 5);
  const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#8fa3b0'); gr.addColorStop(.5, '#c3ced4'); gr.addColorStop(1, '#6b7e8c');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  if (Math.random() < .7) { g.fillStyle = 'rgba(238,236,228,.45)'; g.fillRect(x, y, w * (Math.random() < .5 ? 1 : .5), h); }
  facWinMark(g, x + f, y + f, w - 2 * f, h - 2 * f);
  g.fillStyle = HAT_C.frame; g.fillRect(x, y, w, f); g.fillRect(x, y + h - f, w, f); g.fillRect(x, y, f, h); g.fillRect(x + w - f, y, f, h); g.fillRect(x + w / 2 - f / 2, y, f, h);
}
// pozdĺžne priečelie: prízemie s výkladmi, 2 béžové podlažia, vyššie hnedý obklad medzi rebrami.
// o: bays (počet polí), shop ('hotel' = priečelie z fotky, 'shop' = výklady, inak okná), from (stena začína nad nižšou strechou)
function hatFront(e, yG, n, o) {
  const M = hatMats(), y0 = yG - 1.2, yE = yG + hatH(n), bays = o.bays || Math.max(1, Math.round(e.L / 3.75)), bw = e.L / bays, y3 = yG + HAT_GF + 2 * HAT_FH, side = .32;
  facadeWall(e.a, e.c, y0, yE, 26, (g, W, H, sx, R, sy, L) => {
    const at = shMeter(g, R, sx, sy);
    facPlaster(g, W, H, HAT_C.wall); at(0, y0, L, 1.55, HAT_C.stone);
    for (let f = 1; f < n; f++) {
      const yB = yG + HAT_GF + (f - 1) * HAT_FH, br = f > 2;
      if (br) {
        at(0, yB, L, HAT_FH, HAT_C.brown); at(0, yB, L, .95, HAT_C.brownDk);
        g.fillStyle = 'rgba(255,220,190,.05)'; for (let x = 0; x < L; x += .22) g.fillRect(x * sx, R(yB + HAT_FH), Math.max(1, .06 * sx), HAT_FH * sy);   // zvislé lamely obkladu
      }
      for (let i = 0; i < bays; i++) hatWin(g, ((i + .5) * bw - 1.1) * sx, R(yB + 2.45), 2.2 * sx, 1.45 * sy, sx);
    }
    at(0, yG + HAT_GF - .14, L, .14, '#4b3f36');                            // tmavá lišta nad prízemím
    for (let i = 0; i < bays; i++) {
      const x = i * bw;
      if (!o.shop) { if (i % 2 === 0) hatWin(g, (x + bw / 2 - .9) * sx, R(yG + 2.7), 1.8 * sx, 1.1 * sy, sx); continue; }
      const hot = o.shop === 'hotel', door = hot ? i === 2 : i === (bays >> 1);
      at(x, yG - .1, bw, HAT_GF - .04, HAT_C.stone);
      at(x + .28, yG + 2.95, bw - .56, .8, hot && i < 3 ? HAT_C.orange : '#4a3430');   // oranžový pás nad prvými tromi poľami
      const gw = door ? bw - 1.75 : bw - .56;
      glassRect(g, (x + .28) * sx, R(yG + 2.9), gw * sx, 2.4 * sy, '#d9d7d0', 2);
      if (hot && i < 2) { g.fillStyle = 'rgba(236,234,226,.55)'; g.fillRect((x + .34) * sx, R(yG + 2.84), (gw - .12) * sx, 1.1 * sy); }   // záclony reštaurácie
      if (door) { at(x + bw - 1.4, yG, 1.12, 2.9, HAT_C.frame); glassRect(g, (x + bw - 1.3) * sx, R(yG + 2.15), .92 * sx, 2.05 * sy, '#8d8f8f', 1); at(x + bw - 1.3, yG + 2.25, .92, .55, '#7f909b'); }
    }
  });
  hatBox(e, 0, e.L, yE - HAT_PAR, yE + .05, 0, .36, M.wall);                  // predsadená atika
  if (n > 3) {
    for (const x of [[0, side], [e.L - side, e.L]]) hatBox(e, x[0], x[1], y3 - .1, yE - HAT_PAR, 0, .36, M.wall);
    for (let i = 1; i < bays; i++) hatBox(e, i * bw - .09, i * bw + .09, y3, yE - HAT_PAR, 0, .3, M.wall);   // rebrá medzi poľami
    for (let f = 3; f < n; f++) { const yB = yG + HAT_GF + (f - 1) * HAT_FH; hatBox(e, side, e.L - side, yB, yB + .82, 0, .22, M.brown); }   // parapetné pásy
  }
  if (o.shop) {
    for (let i = 0; i <= bays; i++) hatBox(e, Math.max(0, i * bw - .2), Math.min(e.L, i * bw + .2), yG - .8, yG + HAT_GF - .14, 0, .16, M.stone);
    if (o.shop === 'hotel') for (let i = 0; i < 3; i++) hatBox(e, 3 * bw - 2.1, 3 * bw + .3, yG - 1, yG - .02 - i * .16, .1, 1.1 + i * .34, M.step);   // schodíky pred dverami
  }
}
// štít: béžová stena, voliteľne pás schodiskových okien s dverami (podľa štítu na fotkách LIA)
function hatGable(e, yG, n, from, stairs) {
  const M = hatMats(), y0 = from === undefined ? yG - 1.2 : from, yE = yG + hatH(n), xc = e.L * .5;
  facadeWall(e.a, e.c, y0, yE, 20, (g, W, H, sx, R, sy, L) => {
    const at = shMeter(g, R, sx, sy); facPlaster(g, W, H, HAT_C.wall);
    if (from === undefined) at(0, y0, L, 1.55, HAT_C.stone);
    for (let y = yG + HAT_GF; y < yE - 1; y += HAT_FH) at(0, y, L, .04, 'rgba(90,75,55,.28)');   // škáry panelov
    if (!stairs) return;
    at(xc - 1.7, yG, 3.4, yE - yG - HAT_PAR, '#b9ab8d');
    for (let f = 1; f < n; f++) hatWin(g, (xc - 1.1) * sx, R(yG + HAT_GF + (f - 1) * HAT_FH + 2.45), 2.2 * sx, 1.45 * sy, sx);
    glassRect(g, (xc - 1.1) * sx, R(yG + 2.6), 2.2 * sx, 2.6 * sy, '#5a5148', 2);
  });
  hatBox(e, 0, e.L, yE - .3, yE + .05, 0, .1, M.wall);
  if (stairs) {
    for (const s of [-1, 1]) hatBox(e, xc + s * 1.85 - .15, xc + s * 1.85 + .15, yG + HAT_GF - .6, yE, 0, .3, M.wall);
    hatBox(e, xc - 2, xc + 2, yG + 2.95, yG + 3.13, 0, 1.3, M.metal);
  }
}
// strecha s atikou: plocha pod úrovňou atiky a vnútorné múriky
function hatRoof(pts, yE) {
  const M = hatMats(); flatRoof(pts, yE - .55, 0x6f6f6a).material = M.roof;      // jednostranný materiál: na obojstranných plochách z flatRoof v zime chýba sneh
  for (let i = 0; i < pts.length; i++) { const e = hatEdge(pts[i], pts[(i + 1) % pts.length]); hatBox(e, 0, e.L, yE - .6, yE + .05, -.28, 0, M.wall); }
}
// panelový blok zo sekcií: O = severný (NW) roh uličného priečelia, u = pozdĺž priečelia na JV, D = hĺbka
function hatBar(O, u, D, yG, secs) {
  const v = { x: -u.z, z: u.x }, P = (s, d) => ({ x: O.x + u.x * s + v.x * d, z: O.z + u.z * s + v.z * d }); let s = 0;
  secs.forEach((S, i) => {
    const s1 = s + S.L, q = [P(s, 0), P(s1, 0), P(s1, D), P(s, D)], L = secs[i - 1], R = secs[i + 1];
    hatFront(hatEdge(q[0], q[1]), yG, S.n, { bays: S.bays, shop: S.shop });
    hatFront(hatEdge(q[2], q[3]), yG, S.n, { bays: S.bays });
    const low = (N) => N ? (N.n >= S.n ? null : yG + hatH(N.n) - .6) : undefined;   // nad nižším susedom len horná časť štítu
    let f = low(R); if (f !== null) hatGable(hatEdge(q[1], q[2]), yG, S.n, f, !R && S.stairs);
    f = low(L); if (S.side) atsGable(hatEdge(q[3], q[0]), yG, S.n); else if (f !== null) hatGable(hatEdge(q[3], q[0]), yG, S.n, f, !L && S.stairs);
    hatRoof(q, yG + hatH(S.n)); s = s1;
  });
  return P;
}
// strojovňa a otvorený rám z nosníkov nad dvoma poľami pri priečelí (s0..s1 pozdĺž, d0..d1 do hĺbky)
function hatRoofFrame(P, yR, s0, s1, d1) {
  const M = hatMats(), f = hatEdge(P(s0, 0), P(s1, 0)), W = s1 - s0, yT = yR + 2.75;
  hatBox(f, .7, W - .1, yR - .5, yR + 1.45, -d1 + .3, -1.3, M.wall);                 // strojovňa
  for (const x of [.12, W / 2, W - .12]) hatBox(f, x - .1, x + .1, yR - .1, yT - .9, -.28, -.08, M.metal);
  for (const x of [.12, W - .12]) hatBox(f, x - .1, x + .1, yR - .1, yT - .9, -d1, -d1 + .2, M.metal);
  hatBox(f, 0, W, yT - .95, yT, -.24, .06, M.wall); hatBox(f, 0, W, yT - .95, yT, -d1, -d1 + .3, M.wall);
  hatBox(f, 0, .3, yT - .95, yT, -d1 + .3, -.24, M.wall); hatBox(f, W - .3, W, yT - .95, yT, -d1 + .3, -.24, M.wall);
}
// nápis na streche: červené písané „Atóm“, pod ním tmavé HOTEL; dve jednostranné dosky, aby zozadu nebol zrkadlový
function hatSign(P, s, yR) {
  const M = hatMats(), e = hatEdge(P(s - 2, .5), P(s + 2, .5)), draw = (g, W, H) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.save(); g.translate(W * .44, H * .36); g.transform(1, -.1, -.12, 1, 0, 0); g.font = 'italic bold ' + Math.round(H * .56) + 'px "Brush Script MT", "Segoe Script", "URW Chancery L", cursive';
    g.lineWidth = H * .035; g.strokeStyle = '#3a2230'; g.strokeText('Atóm', 0, 0, W * .8); g.fillStyle = '#c8322b'; g.fillText('Atóm', 0, 0, W * .8); g.restore();
    g.font = '900 ' + Math.round(H * .3) + 'px Arial, sans-serif'; g.fillStyle = '#2b3550'; g.fillText('HOTEL', W * .6, H * .82, W * .72); };
  for (const k of [1, -1]) {
    const m = shPlane(3.6, 2, draw, true, 110, true), p = e.at(2, .04 * k); m.material.side = THREE.FrontSide;
    shMount(m, p.x, yR + 1.45, p.z, e.nx * k, e.nz * k);
  }
  for (const x of [.9, 3.1]) hatBox(e, x - .04, x + .04, yR - .5, yR + .7, -.03, .03, M.metal);
}
// jednoduchý nízky objekt (krček, hala): draw = okná v páse, h = výška
function hatLow(pts, yG, h, kind, own) {
  pts = namCcw(pts);
  for (let i = 0; i < pts.length; i++) {
    const e = hatEdge(pts[i], pts[(i + 1) % pts.length]); if (e.L < .3 || own && own(e, yG, h)) continue;      // own = stena s vlastnou kresbou
    facadeWall(e.a, e.c, yG - 1.2, yG + h, 20, (g, W, H, sx, R, sy, L) => {
      const at = shMeter(g, R, sx, sy); facPlaster(g, W, H, HAT_C.wall); at(0, yG - 1.2, L, 1.5, HAT_C.stone);
      if (L < 5 || kind === 'plain') return;
      const n = Math.max(1, Math.floor((L - 1) / 3.6)), bw = L / n;
      if (kind === 'link') { const k = Math.floor((L - 3) / 1.5); for (let j = 0; j < k; j++) hatWin(g, (L / 2 + (j - k / 2) * 1.5 + .25) * sx, R(yG + 6.2), 1 * sx, 1.5 * sy, sx); }   // pás okien 1. poschodia
      for (let j = 0; j < n; j++) {
        if (kind === 'link') glassRect(g, (j * bw + .5) * sx, R(yG + 2.9), (bw - 1) * sx, 2.75 * sy, '#5a5148', 2);
        else hatWin(g, ((j + .5) * bw - 1.2) * sx, R(yG + h - 1), 2.4 * sx, 1.1 * sy, sx);
      }
    });
  }
  hatRoof(pts, yG + h);
}

function buildAtom() {
  const B = HAT.b, V = q => q.map(([x, z]) => ({ x, z })), U = { x: .786, z: .618 };
  if (B.hall) {
    const yG = B.hall.hatG;
    // hotel z fotky: od SZ 3, 5 a 7 podlaží; pri pohľade od parkoviska je veža vľavo a rám na jej ľavom rohu
    const P = hatBar({ x: 488.9, z: -190 }, U, 17.8, yG, [{ L: 21.7, n: 3, bays: 6, shop: 'shop', side: true }, { L: 21.8, n: 5, bays: 6, shop: 'shop' }, { L: 15.6, n: 7, bays: 4, shop: 'hotel', stairs: true }]);
    const yR = yG + hatH(7); hatRoofFrame(P, yR, 51.2, 59.1, 5.2); hatSign(P, 47.9, yR);
    hatLow(V([[524.2, -139.7], [516.9, -128.9], [508.7, -135.3], [515.4, -146.6]]), yG, 7.4, 'link');             // krček k bytovému domu
    hatLow(V([[510.2, -134.1], [502.2, -124], [499.4, -126.3], [508, -137.2]]), yG, 3.9, 'plain');
    hatLow(V([[439.7, -151.2], [455.4, -171.2], [458.6, -168.6], [465.8, -177.8], [468.9, -175.9], [471.6, -179.4], [476.9, -186.2], [482.7, -181.7], [477.9, -176], [505.6, -154.2], [503.6, -144.7], [501.9, -146.1], [481.1, -118.7]]), yG, 5.2, 'hall', atsHall);
    hatLow(V([[462, -158], [487, -138.4], [479.2, -128.7], [454.4, -148.3]]), yG + 5, 6.4, 'hall');                    // zvýšený stred haly
  }
  if (B.block) {
    const yG = B.block.hatG, P = hatBar({ x: 553.9, z: -138.6 }, U, 17.4, yG, [{ L: 15.3, n: 7, bays: 4, shop: 'shop', stairs: true }, { L: 14.8, n: 5, bays: 4, shop: 'shop' }, { L: 21.3, n: 4, bays: 6, shop: 'shop' }]);
    hatRoofFrame(P, yG + hatH(7), 0, 7.8, 5.2);
    hatLow(V([[543, -124.7], [552.8, -117], [544.8, -107.1], [535.2, -114.4]]), yG, 7.4, 'link');                 // krček k bytovému domu
  }
  if (B.flats) {   // dnešný Bytový dom Atóm: dva odskočené bloky, pred nadstavbou 7 podlaží
    const yG = B.flats.hatG;
    hatBar({ x: 510.2, z: -134.1 }, U, 17.4, yG, [{ L: 44, n: 7, shop: 'shop' }]);
    hatBar({ x: 527.8, z: -98.1 }, U, 10, yG, [{ L: 8, n: 7, bays: 2 }]);                    // roh pred prvým blokom – osobitne, aby sa strechy neprekrývali
    hatBar({ x: 538.7, z: -99.1 }, U, 17.6, yG, [{ L: 25.1, n: 7, bays: 7, stairs: true }]);
  }
  console.log('Hotel Atóm: ' + Object.keys(B).length + ' stavby komplexu (podoba pred rekonštrukciou)');
}
