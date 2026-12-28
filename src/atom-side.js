'use strict';
// Levice 3D – bok hotela Atóm oproti „vajcu“ (`ats*`): kozmická mozaika na prístavbe, štít s reklamou a graffiti, bufety Bageta Gyros a Döner Kebab
// =============================================================================
// Predloha: dve fotky používateľa (pohľad od Zrodenia na SZ štít; mozaika spredu). Mozaika sa kreslí po kameňoch v súradniciach
// fotky vyrovnanej na 1600 × 1040 bodov, skutočný rozmer je asi 8 × 5,2 m (dĺžka steny 8,6 m je z OSM).
// ODHAD: hĺbka bufetov a ich odstup od štítu, texty jedálnych lístkov (na fotke nečitateľné, preto len riadky).
// Volá ho buildAtom() v atom.js.
// =============================================================================

const ATS_C = {
  white: [['#e8e5dc', 6], ['#dcd9d0', 4], ['#cdccc6', 2], ['#f1eee5', 3], ['#c3c4c0', 1]], grey: [['#989b9b', 5], ['#abadac', 4], ['#878a8a', 2], ['#bdbebb', 1]],
  slate: [['#5e6362', 5], ['#6c7170', 4], ['#4d5251', 3], ['#838886', 1]], dark: [['#2e2624', 6], ['#3a2f2b', 4], ['#231d1c', 3], ['#584a44', 1], ['#8b9092', 1]],
  gold: [['#a88a56', 5], ['#94773f', 3], ['#bda06c', 3], ['#7f6536', 1]], pink: [['#cdb9b4', 5], ['#c0aaa6', 3], ['#dccac4', 2]], ring: [['#7f6a60', 5], ['#8d776c', 3], ['#6d5a51', 2]],
  suit: [['#e9e8e3', 6], ['#dcdcd8', 3], ['#c9ccce', 1]]
};
// kresba mozaiky; každý útvar má vlastný smer kladenia kameňov: 'h' riadky, 'c' sústredné kruhy, 'r' lúče
function atsMosaicDraw(g, W, H) {
  const rnd = artRnd(77), PI = Math.PI; g.save(); g.scale(W / 1600, H / 1040);
  const pick = (pal, x, y) => { const P = typeof pal === 'function' ? pal(x, y) : pal; let s = 0; for (const p of P) s += p[1]; s *= rnd(); for (const p of P) if ((s -= p[1]) <= 0) return p[0]; return P[0][0]; };
  const shade = c => { const k = .93 + rnd() * .13, n = parseInt(c.slice(1), 16), f = v => Math.min(255, v * k | 0); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; };
  const lay = (path, pal, kind, o) => {
    o = o || {}; const [x0, y0, x1, y1] = o.box || [0, 0, 1600, 1040], st = o.st || 9, l0 = o.l0 || 14, l1 = o.l1 || 34, gap = 1.5;
    g.save(); g.clip(path); g.fillStyle = o.grout || '#a19d94'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (kind === 'h') for (let y = y0; y < y1; y += st) for (let x = x0 - rnd() * l1; x < x1;) { const l = l0 + rnd() * (l1 - l0); g.fillStyle = shade(pick(pal, x, y)); g.fillRect(x, y, l - gap, st - gap); x += l; }
    else {
      const [cx, cy, r0, r1] = o.c, sr = kind === 'r' ? 30 : st;
      for (let r = r0; r < r1; r += sr) for (let a = rnd() * .2, e = a + 2 * PI; a < e;) {
        const l = kind === 'r' ? 9 : l0 + rnd() * (l1 - l0), da = Math.min(l / (r + sr / 2), .8, e - a), a1 = a + da - gap / (r + sr / 2), q = r + (kind === 'r' ? rnd() * 8 : 0), R = q + sr - gap;
        g.fillStyle = shade(pick(pal, cx + Math.cos(a) * r, cy + Math.sin(a) * r)); g.beginPath();
        g.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R); g.lineTo(cx + Math.cos(a1) * q, cy + Math.sin(a1) * q); g.fill(); a += da;
      }
    }
    g.restore();
  };
  const circ = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, 7); return p; }, poly = L => { const p = new Path2D(); L.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); return p; };
  const band = (x, y, r0, r1, a0, a1) => { const p = new Path2D(); p.arc(x, y, r1, a0, a1); p.arc(x, y, r0, a1, a0, true); p.closePath(); return p; };
  const blob = (L, k) => { const P = L.map(q => [812 + (q[0] - 812) * k, 520 + (q[1] - 520) * k]), n = P.length, p = new Path2D(), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; p.moveTo(...m(P[n - 1], P[0])); for (let i = 0; i < n; i++) p.quadraticCurveTo(...P[i], ...m(P[i], P[(i + 1) % n])); p.closePath(); return p; };
  const C = ATS_C, all = new Path2D(); all.rect(0, 0, 1600, 1040);
  // podklad: svetlé riadky, v strednom páse vľavo sivé a pieskové, vpravo striedavo tmavé
  const pale = [...C.white, ['#9aa0a1', .7]], left = [['#a4a8a8', 6], ['#8b9091', 4], ['#d3d0c7', 5], ['#b7a08f', 1], ['#5f6566', 1]], rDark = [['#55595a', 6], ['#3f4344', 3], ['#8d8f8c', 2]], rPale = [['#d8d2c2', 6], ['#cbbfa6', 3], ['#a9aaa5', 1]];
  lay(all, (x, y) => y < 298 || y > 828 ? pale : x < 480 ? left : x > 1330 ? ((y / 9 | 0) % 3 === 0 ? rDark : rPale) : pale, 'h');
  const S = [[1060, 76], [860, 72], [660, 88], [480, 150], [350, 235], [276, 350], [252, 500], [250, 650], [300, 775], [410, 870], [560, 940], [760, 962], [1000, 956], [1180, 925], [1310, 865], [1395, 740], [1432, 580], [1428, 420], [1375, 270], [1290, 150], [1180, 92]];
  const PL = [[1093, 188, 118, 1090, 182, 82], [1255, 218, 58, 1248, 215, 35], [585, 222, 60, 584, 221, 44], [622, 542, 128, 604, 530, 84], [762, 765, 103, 755, 757, 70], [1238, 540, 130, 1235, 527, 83]];
  lay(blob(S, 1.045), C.white, 'c', { c: [812, 520, 330, 760], st: 11, l1: 26 });
  for (const q of [[195, 497, 102], [270, 575, 102], [290, 798, 84], [1420, 390, 80], [1130, 925, 82], [1093, 188, 130], [1255, 218, 74]]) lay(circ(q[0], q[1], q[2]), C.white, 'c', { c: [q[0], q[1], q[2] - 24, q[2] + 2], st: 11, l1: 24 });
  const body = blob(S, 1); lay(body, C.dark, 'c', { c: [812, 527, 340, 760], l0: 20, l1: 46, grout: '#6f655c' });      // tmavý polmesiac
  g.save(); g.clip(body); lay(poly([[1010, 40], [1500, 40], [1500, 990], [1062, 990], [1062, 900], [890, 897], [1085, 795], [1130, 540], [1130, 320], [1000, 220]]), C.grey, 'h', { box: [880, 40, 1500, 990], l1: 42 }); g.restore();
  // koleso z lúčov: biele s niekoľkými sivými
  const gr = [[-2.5, .1], [-2.2, .06], [-1.72, .05], [-1.36, .09], [-.86, .09], [1.18, .08], [1.42, .05], [2.05, .05], [2.62, .07], [3.1, .07]];
  lay(circ(812, 527, 373), (x, y) => { const a = Math.atan2(y - 527, x - 812); return gr.some(q => Math.abs(a - q[0]) < q[1]) ? C.grey : C.white; }, 'r', { c: [835, 522, 150, 420] });
  g.strokeStyle = '#2e2624'; g.lineWidth = 7; for (const [a, r0, r1] of [[-2.2, 196, 232], [-1.98, 196, 262], [-1.72, 196, 246], [-1.46, 196, 226], [-1.2, 196, 214], [2.3, 196, 226], [2.5, 270, 312], [2.75, 300, 330], [1.35, 190, 222], [3.05, 340, 378], [1.85, 340, 372], [2.05, 335, 372]]) { g.beginPath(); g.moveTo(835 + Math.cos(a) * r0, 522 + Math.sin(a) * r0); g.lineTo(835 + Math.cos(a) * r1, 522 + Math.sin(a) * r1); g.stroke(); }
  const W1 = poly([[998, 418], [1136, 318], [1190, 400], [1116, 474], [1016, 478]]), W2 = poly([[1008, 594], [1120, 598], [1192, 660], [1150, 740], [1092, 800], [1012, 728], [984, 648]]);
  for (const w of [W1, W2]) lay(w, (x, y) => (y / 9 | 0) % 6 === 0 ? C.pink : C.dark, 'h', { box: [980, 310, 1200, 805], l0: 18, l1: 44, grout: '#7d7268' });
  lay(poly([[1000, 478], [1130, 474], [1130, 598], [1000, 592]]), C.white, 'h', { box: [1000, 470, 1130, 600], st: 16, l0: 22, l1: 46 });
  { const p = new Path2D(); p.moveTo(1000, 534); p.quadraticCurveTo(1055, 506, 1112, 534); p.quadraticCurveTo(1055, 562, 1000, 534); lay(p, C.gold, 'h', { box: [1000, 510, 1112, 560] }); }
  lay(poly([[1356, 506], [1560, 540], [1356, 578]]), rPale, 'h', { box: [1350, 500, 1562, 580] }); g.strokeStyle = '#4a4644'; g.lineWidth = 2.5; g.stroke(poly([[1356, 506], [1560, 540], [1356, 578]]));
  // prstence okolo stredu
  lay(circ(840, 522, 186), (x, y) => rnd() < .16 ? C.grey : C.white, 'c', { c: [840, 522, 118, 190], st: 17, l0: 18, l1: 30 });
  for (const [r0, r1, a0, a1] of [[182, 190, -2.55, -2.1], [182, 190, -2, -1.75], [182, 190, -1.6, -1.3], [182, 190, -1.1, -.55], [182, 190, -.45, -.12], [126, 137, -2.2, -1.45], [126, 137, -.95, -.15], [126, 137, .25, .6], [126, 137, 1.15, 2.6]]) lay(band(840, 522, r0, r1, a0, a1), C.dark, 'c', { c: [840, 522, r0, r1], st: 12, l0: 20, l1: 34 });
  lay(circ(832, 520, 122), (x, y) => x > 905 ? C.grey : C.pink, 'c', { c: [832, 520, 0, 124], st: 11, l1: 22 }); lay(circ(877, 415, 39), C.white, 'c', { c: [877, 415, 0, 40], l1: 18 });
  // planéty: tmavší prstenec a svetlejšie jadro
  const planet = (x, y, R, x1, y1, r, o, c) => { lay(circ(x, y, R), o, 'c', { c: [x, y, Math.max(0, r - 24), R + 2], st: 11, l0: 12, l1: 24, grout: '#8d918f' }); lay(circ(x1, y1, r + 4), C.white, 'c', { c: [x1, y1, r - 6, r + 6], l1: 24 }); lay(circ(x1, y1, r), c, 'h', { box: [x1 - r, y1 - r, x1 + r, y1 + r] }); };
  const core = [...C.grey, ['#b9bcbb', 3], ['#5d6466', .6]];
  for (const q of [[195, 497, 88], [270, 575, 88]]) lay(circ(...q), C.slate, 'c', { c: [q[0], q[1], 0, 90], st: 11, l1: 26, grout: '#8d918f' }); for (const q of [[262, 556, 54], [200, 500, 55]]) lay(circ(...q), core, 'h', { box: [140, 440, 320, 615] });
  for (const q of PL) planet(...q, C.slate, core); g.strokeStyle = '#2b2422'; g.lineWidth = 6; g.beginPath(); g.arc(1235, 527, 84, -.7, 1.1); g.stroke(); g.beginPath(); g.arc(604, 530, 85, -.5, .55); g.stroke();
  planet(290, 798, 72, 275, 798, 33, C.dark, core); for (const q of [[1420, 390, 68], [1130, 925, 70]]) lay(circ(...q), C.grey, 'c', { c: [q[0], q[1], 0, 72], l1: 20 });
  // Saturn: zadná časť prstenca, guľa, predná časť
  const ringP = () => { const p = new Path2D(); p.ellipse(870, 568, 220, 56, .835, 0, 7); p.ellipse(866, 562, 176, 27, .835, 0, 7); return p; }, ringLay = () => { g.save(); const p = ringP(); g.clip(p, 'evenodd'); lay(circ(870, 568, 225), C.ring, 'h', { box: [690, 380, 1040, 760], l0: 10, l1: 22, st: 8, grout: '#9a8a80' }); g.restore(); g.strokeStyle = '#54453e'; g.lineWidth = 2; g.stroke(p); };
  ringLay(); lay(circ(858, 575, 73), C.gold, 'c', { c: [858, 575, 0, 75], l0: 8, l1: 17 });
  { g.save(); g.clip(poly([[690, 380], [715, 385], [1035, 740], [980, 760], [700, 760]])); ringLay(); g.restore(); }
  // kozmonaut: telo z bielych kusov, tmavá škára okolo
  const limb = (L, a, b) => { const n = L.length, A = [], B = []; L.forEach((q, i) => { const p0 = L[Math.max(0, i - 1)], p1 = L[Math.min(n - 1, i + 1)], d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, w = (a + (b - a) * i / (n - 1)) / 2, nx = -(p1[1] - p0[1]) / d * w, ny = (p1[0] - p0[0]) / d * w; A.push([q[0] + nx, q[1] + ny]); B.unshift([q[0] - nx, q[1] - ny]); }); return poly(A.concat(B)); };
  const suit = p => { g.lineJoin = 'round'; g.strokeStyle = '#45403d'; g.lineWidth = 5; g.stroke(p); lay(p, C.suit, 'h', { box: [350, 230, 790, 660], st: 15, l0: 16, l1: 34, grout: '#a5a39d' }); };
  suit(limb([[388, 262], [402, 296], [440, 340]], 22, 34)); suit(poly([[368, 236], [376, 234], [380, 246], [388, 236], [394, 250], [398, 268], [380, 276], [368, 262]]));      // zdvihnutá ruka
  suit(limb([[425, 330], [452, 380], [486, 432]], 46, 62)); suit(limb([[402, 372], [430, 378], [470, 384]], 18, 28)); suit(limb([[486, 420], [545, 455], [606, 505]], 52, 20));      // trup, druhá ruka, noha
  suit(limb([[545, 545], [610, 585], [700, 603]], 44, 30)); suit(poly([[540, 592], [600, 590], [716, 600], [708, 626], [610, 632], [548, 632]])); suit(limb([[706, 560], [735, 606], [772, 642]], 12, 24));
  suit(circ(452, 294, 36)); g.fillStyle = '#6c7375'; g.beginPath(); g.ellipse(455, 290, 25, 19, .15, 0, 7); g.fill(); g.fillStyle = '#e2e1dc'; g.beginPath(); g.ellipse(457, 290, 12, 11, 0, 0, 7); g.fill(); g.strokeStyle = '#3b3634'; g.lineWidth = 3; g.beginPath(); g.moveTo(450, 288); g.lineTo(464, 288); g.stroke();
  // drobné kruhové kamene
  const D = { w: '#e8e6df', p: '#dcc9c4', g: '#ad8f5c' };
  for (const [x, y, r, c] of [[643, 142, 12, 'p'], [865, 133, 12, 'w'], [871, 152, 11, 'p'], [934, 148, 11, 'w'], [978, 143, 17, 'w'], [1242, 301, 12, 'w'], [1278, 318, 6, 'w'], [1169, 377, 21, 'w'], [1100, 404, 17, 'w'], [1040, 431, 11, 'w'], [1093, 429, 9, 'p'], [1113, 424, 11, 'g'], [1088, 445, 5, 'w'], [1055, 465, 5, 'w'], [1096, 471, 5, 'w'], [1320, 411, 10, 'g'], [996, 589, 12, 'w'], [1013, 630, 6, 'w'], [1067, 600, 6, 'w'], [1071, 656, 12, 'g'], [1097, 672, 17, 'w'], [1025, 673, 12, 'p'], [1088, 716, 13, 'w'], [1171, 713, 20, 'w'], [1062, 733, 5, 'w'], [1080, 782, 6, 'w'], [1187, 796, 15, 'w'], [1340, 793, 11, 'g'], [1139, 835, 13, 'g'], [1054, 862, 9, 'w'], [1244, 870, 7, 'w'], [600, 862, 12, 'p'], [797, 657, 20, 'w']]) { g.fillStyle = '#57504b'; g.beginPath(); g.arc(x, y, r + 1.8, 0, 7); g.fill(); g.fillStyle = D[c]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  for (const [x, y, w] of [[1490, 709, 110], [1204, 832, 364]]) { const p = new Path2D(); p.rect(x, y, w, 25); lay(p, C.dark, 'h', { box: [x, y, x + w, y + 25], st: 12, l0: 26, l1: 50 }); }
  g.fillStyle = '#b9bab6'; g.fillRect(1503, 42, 70, 14);      // tabuľka vpravo hore, nápis na fotke nečitateľný
  g.restore();
}

// ---------- SZ štít: dve okná medzi pilastrami, reklama FaxCOPY, graffiti ----------
function atsGable(e, yG, n) {
  const M = hatMats(), y0 = yG - 1.2, yE = yG + hatH(n), X = e.L * .505;
  facadeWall(e.a, e.c, y0, yE, 44, (g, W, H, sx, R, sy, L) => {
    const at = shMeter(g, R, sx, sy), T = (s, x, y, h, w, rot) => { g.save(); g.translate(x * sx, R(yG + y)); g.rotate(rot || 0); g.font = 'italic 700 ' + Math.round(h * sy) + 'px "Comic Sans MS", "Segoe Print", "Trebuchet MS", Arial, sans-serif'; g.fillText(s, 0, 0, w * sx); g.restore(); };
    facPlaster(g, W, H, HAT_C.wall); at(0, y0, L, 1.3, '#a89a80');
    const sh = g.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, 'rgba(70,55,35,.16)'); sh.addColorStop(.12, 'rgba(70,55,35,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);      // zatečený vrch
    at(X - 1.05, yG + 4.65, 2.1, yE - yG - 5.2, '#241c19');
    for (const y of [5.5, 8.3]) { hatWin(g, (X - 1) * sx, R(yG + y + 1.42), 2 * sx, 1.42 * sy, sx); at(X - 1.05, yG + y + 1.8, 2.1, .22, HAT_C.wall); }
    // strieborná bublina a čierne podpisy
    g.lineWidth = .06 * sx; for (const [x, y, rx, ry] of [[2.75, 4.78, .28, .5], [3.2, 4.7, .3, .42], [3.65, 4.95, .33, .42], [4.05, 4.62, .32, .42]]) { g.fillStyle = 'rgba(196,198,200,.55)'; g.strokeStyle = '#8b8f96'; g.beginPath(); g.ellipse(x * sx, R(yG + y), rx * sx, ry * sy, .12, 0, 7); g.fill(); g.stroke(); }
    g.fillStyle = '#25232a'; T('*', 2.68, 4.35, .5, 1); T('*', 3.95, 4.3, .5, 1); T('DOSA', 4.5, 4.62, .42, 1.1, -.05); T('PRODUKT', 4.4, 4.2, .42, 1.6, .04); T('TM', 4.25, 3.85, .4, .7, .06);
  });
  hatBox(e, 0, e.L, yE - .16, yE + .05, 0, .12, M.metal);
  for (const s of [-1, 1]) hatBox(e, X + s * 1.25 - .2, X + s * 1.25 + .2, yG + 4.55, yE + .12, 0, .34, M.wall);
  hatBox(e, X - 1.05, X + 1.05, yG + 4.5, yG + 4.64, 0, .3, M.wall); hatBox(e, X - 1.05, X + 1.05, yG + 7.3, yG + 7.48, 0, .28, M.wall); hatBox(e, X - 1.05, X + 1.05, yE - .72, yE - .5, 0, .28, M.wall);
  const ad = shPlane(1.7, 3.15, (g, W, H) => {
    const x = v => v * W, y = v => v * H, t = (s, X0, Y0, h, col, w, f) => { g.font = (f || '700 ') + Math.round(h * H) + 'px "Segoe UI", Optima, Candara, sans-serif'; g.fillStyle = col; g.fillText(s, x(X0), y(Y0), w * W); };
    g.fillStyle = '#3a2028'; g.fillRect(0, 0, W, H); g.fillStyle = '#e6e8ea'; g.fillRect(x(.04), y(.02), x(.92), y(.96)); g.textBaseline = 'alphabetic';
    t('FaX', .1, .17, .125, '#23264a', .33, '900 '); t('COPY', .44, .17, .125, '#c52a35', .48, '900 ');
    g.fillStyle = '#c8282f'; g.fillRect(x(.12), y(.29), x(.06), y(.62)); g.beginPath(); g.moveTo(x(.15), y(.21)); g.lineTo(x(.21), y(.3)); g.lineTo(x(.09), y(.3)); g.fill();
    ['• kopírovanie a', '   tlač až do A0', '• faxovanie', '• skenovanie', '• mailovanie', '• diplomovky'].forEach((s, i) => t(s, .24, .265 + i * .058, .052, '#3c4650', .68)); t('fotodarčeky', .22, .645, .068, '#c5303a', .7);
    ['tričká, hrnčeky,', 'kalendáre, puzzle,', 'fotoknihy ...'].forEach((s, i) => t(s, .22, .705 + i * .048, .044, '#3c4650', .7)); g.fillStyle = '#c8282f'; g.fillRect(x(.09), y(.88), x(.83), y(.065)); t('na konci Atómu', .12, .932, .056, '#e8c4c4', .76, '900 ');
  }, false, 150);
  const p = e.at(1.27, .1); shMount(ad, p.x, yG + 4.98, p.z, e.nx, e.nz); hatBox(e, .4, 2.14, yG + 3.38, yG + 6.58, 0, .08, M.metal);
  atsKiosks(e);
}

// ---------- nízka prístavba: stena s mozaikou, bočná stena s oknami, zelený obchod ----------
function atsHall(e, yG, h) {
  const mx = (e.a.x + e.c.x) / 2, mz = (e.a.z + e.c.z) / 2, is = (x, z) => Math.hypot(mx - x, mz - z) < .6, kind = is(474.25, -182.8) ? 'mos' : is(479.8, -183.95) ? 'side' : is(470.25, -177.65) ? 'shop' : ''; if (!kind) return false;
  facadeWall(e.a, e.c, yG - 1.2, yG + h, 40, (g, W, H, sx, R, sy, L) => {
    const at = shMeter(g, R, sx, sy); facPlaster(g, W, H, HAT_C.wall); at(0, yG - 1.2, L, 1.35, '#8f7a68');
    if (kind === 'side') for (const x of [1.3, 3.5, 5.6]) hatWin(g, x * sx, R(yG + 2.8), .95 * sx, 1.5 * sy, sx);
    if (kind === 'shop') {
      at(.1, yG, L - .2, 3.7, '#8cc63a'); glassRect(g, .3 * sx, R(yG + 2.45), (L - 2.1) * sx, 2.2 * sy, '#7db52f', 2); glassRect(g, (L - 1.6) * sx, R(yG + 2.45), 1.2 * sx, 2.45 * sy, '#33383a', 1);
      g.fillStyle = '#f4f8ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 700 ' + Math.round(.85 * sy) + 'px "Segoe Script", "Brush Script MT", "URW Chancery L", cursive'; g.fillText('fashion', W / 2, R(yG + 3.08), W * .7);
    }
  });
  if (kind === 'mos') { const m = shPlane(8, 5.2, atsMosaicDraw, false, 200), p = e.at(4.02, .05); shMount(m, p.x, yG + h - 2.66, p.z, e.nx, e.nz); }
  return true;
}

// ---------- bufety pred štítom ----------
// obrys v metroch štítu [x, odstup], zľava doprava pri pohľade spredu; steny kreslí w[i](at, g, sx, R, sy, L), pás nad nimi hd[i]
function atsKiosks(e) {
  const M = hatMats(), gy = (() => { let m = 1e9; for (const [x, o] of [[1.8, 1], [9.3, 1], [3, 3.6], [8.6, 3.7]]) { const p = e.at(x, o); m = Math.min(m, groundH(p.x, p.z)); } return m + .12; })();
  // spevnená plocha po ulicu a chodník – na fotke je tam vyjazdený betón, nie tráva
  const pt = new THREE.CanvasTexture(texCanvas(256, 256, (g, W, H) => { const r = artRnd(9); g.fillStyle = '#aaa69b'; g.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { g.fillStyle = r() < .5 ? 'rgba(60,55,45,.1)' : 'rgba(255,250,235,.12)'; g.fillRect(r() * W, r() * H, 2 + r() * 2, 2); } }));
  pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.anisotropy = 8; const pm = new THREE.MeshLambertMaterial({ map: pt, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); zimPatch(pm, 'P');
  biedPave({ l: e.c, ux: (e.a.x - e.c.x) / e.L, uz: (e.a.z - e.c.z) / e.L, nx: e.nx, nz: e.nz }, [[-1.9, .02], [-1.2, 16.2], [23.3, 16.2], [23.3, 7], [10.4, 7.1], [10.4, .02]], 0, pm, .07, 4);
  const HB = 2.12, HT = 2.74, yB = gy - .3;
  const kiosk = (id, P, walls, heads, col, top) => {
    const cx = P.reduce((s, p) => s + p[0], 0) / P.length, co = P.reduce((s, p) => s + p[1], 0) / P.length, O = P.map(p => [cx + (p[0] - cx) * 1.07, co + (p[1] - co) * 1.07]), n = P.length, E = [];
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, ed = Q => hatEdge(e.at(...Q[k]), e.at(...Q[i])), a = ed(P), b = ed(O); E.push(a);
      facadeWall(a.a, a.c, yB, gy + HB, 110, (g, W, H, sx, R, sy, L) => { const at = shMeter(g, R, sx, sy), A = (x, y, w, h, c) => at(x, gy + y, w, h, c); g.fillStyle = col; g.fillRect(0, 0, W, H); A(0, .93, L, .06, '#a9a9a4'); A(0, 0, .06, HB, '#a4a49e'); A(L - .06, 0, .06, HB, '#a4a49e'); if (walls[i]) walls[i](A, g, sx, y => R(gy + y), sy, L); A(0, -.3, L, .32, '#4a463f'); });
      facadeWall(b.a, b.c, gy + HB, gy + HT, 110, (g, W, H, sx, R, sy, L) => { const at = shMeter(g, R, sx, sy); g.fillStyle = top; g.fillRect(0, 0, W, H); if (heads[i]) heads[i](g, W, H); at(0, gy + HT - .05, L, .05, '#3f3d3a'); });
    }
    flatRoof(O.map(p => e.at(...p)), gy + HT - .02, 0x77756f).material = M.roof; flatRoof(O.map(p => e.at(...p)), gy + HB, 0x9a9890); hbSolid(P.map(p => e.at(...p)), id, gy + HT); return E;
  };
  const txt = (g, s, x, y, w, h, col, font, out) => { g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = (font || '900 ') + Math.round(h) + 'px "Arial Narrow", Arial, sans-serif'; g.lineJoin = 'round'; if (out) { g.strokeStyle = out; g.lineWidth = h * .14; g.strokeText(s, x, y, w); } g.fillStyle = col; g.fillText(s, x, y, w); g.restore(); };
  const menu = (A, x, y, w, h) => { A(x, y, w, h, '#3f6fa8'); A(x + .03, y + .03, w - .06, h - .06, '#eef0f0'); for (let q = y + h - .12, i = 0; q > y + .06; q -= .065, i++) { A(x + .07, q, w * (.4 + (i * 7 % 5) * .05), .02, i % 6 ? '#59626c' : '#b5383a'); if (i % 6) A(x + w - .16, q, .08, .02, '#59626c'); } };
  const food = (g, x, y, r, c) => { g.fillStyle = 'rgba(10,30,60,.35)'; g.beginPath(); g.ellipse(x, y + r * .25, r * 1.1, r * .55, 0, 0, 7); g.fill(); g.fillStyle = '#c98b45'; g.beginPath(); g.ellipse(x, y, r, r * .55, c, 0, 7); g.fill(); g.fillStyle = '#7a3f22'; g.beginPath(); g.ellipse(x, y, r * .85, r * .22, c, 0, 7); g.fill(); g.fillStyle = '#6fa23a'; g.beginPath(); g.ellipse(x, y - r * .1, r * .7, r * .1, c, 0, 7); g.fill(); };
  const BG = kiosk('atom-bageta', [[1.8, 1], [1.8, 2.4], [3.1, 3.6], [5, 3.6], [5, 1]], [null,
    (A) => { menu(A, .12, 1.03, .74, .98); menu(A, .9, 1.03, .74, .98); },
    (A, g, sx, R, sy, L) => { menu(A, .1, 1.55, .62, .48); menu(A, .2, 1.03, .72, .46); A(1.02, 1.55, .8, .45, '#2b2a2a'); for (let i = 0; i < 3; i++) A(1.06 + i * .25, 1.58, .22, .3, '#d9d8d2'); A(1.0, 1.02, .82, .48, '#eceae4'); glassRect(g, 1.08 * sx, R(1.42), .66 * sx, .33 * sy, '#d6d4cd', 2);
      A(.06, .04, L - .12, .86, '#2a78b8'); A(L / 2 - .01, .04, .02, .86, '#1d5684'); [[.35, .68], [.72, .5], [.7, .24], [.25, .2], [1.2, .7], [1.6, .55], [1.3, .35], [1.65, .18]].forEach(([x, y], i) => food(g, x * sx, R(y), .17 * sx, (i % 3 - 1) * .3)); }],
    [null, (g, W, H) => { g.fillStyle = '#2b5a9c'; g.fillRect(0, 0, W, H); [...'BAGETA'].forEach((c, i) => txt(g, c, W * (.12 + i * .153), H * (.52 + [.03, .02, -.1, -.06, .02, .04][i]), W * .16, H * .74, '#f2f4f6')); },
      (g, W, H) => { txt(g, 'GYROS', W * .27, H * .55, W * .5, H * .76, '#2450a4'); const x = W * .54, w = W * .3, y = H * .2, h = H * .68; for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#f4f6f8' : '#2a62b0'; g.fillRect(x, y + h * i / 9, w, h / 9 + 1); } g.fillStyle = '#2a62b0'; g.fillRect(x, y, h * 5 / 9, h * 5 / 9); g.fillStyle = '#f4f6f8'; g.fillRect(x + h * 2 / 9, y, h / 9, h * 5 / 9); g.fillRect(x, y + h * 2 / 9, h * 5 / 9, h / 9); }], '#d9d8d2', '#e4e4e0');
  const DN2 = kiosk('atom-doner', [[5.15, 1], [5.15, 2.2], [6.6, 3.7], [8.6, 3.7], [9.3, 2.9], [9.3, 1]], [null,
    (A, g, sx, R, sy, L) => { A(.1, 1.02, L - .2, 1.02, '#c4342a'); A(.1, 1.84, L - .2, .2, '#c98a3a'); txt(g, 'DÖNER KEBAB', L * .55 * sx, R(1.94), L * .7 * sx, .17 * sy, '#f5efe4'); g.save(); g.beginPath(); g.rect(.1 * sx, R(1.83), (L - .2) * sx, .8 * sy); g.clip(); food(g, L * .4 * sx, R(1.62), .4 * sx, -.7); food(g, L * .3 * sx, R(1.2), .36 * sx, .3); food(g, L * .76 * sx, R(1.22), .36 * sx, -.2); g.restore(); A(.1, 1.48, L - .2, .05, '#a4a49e'); },
    (A, g, sx, R, sy, L) => { A(.1, 1.52, .95, .52, '#2b2a2a'); A(.14, 1.55, .36, .44, '#e2e0d8'); A(.55, 1.6, .16, .3, '#e2e0d8'); A(.75, 1.57, .26, .38, '#e2e0d8'); A(.1, 1.03, .95, .45, '#eceae6'); A(1.1, 1.02, .78, 1.02, '#eeece8'); glassRect(g, 1.22 * sx, R(1.9), .52 * sx, .75 * sy, '#d8d6d0', 1); A(1.36, 1.25, .2, .26, '#d8b52c'); A(.08, .52, L - .16, .17, '#b5281f'); txt(g, 'YUFKA-XXL-DÖNNER KEBAB-TANIER', L / 2 * sx, R(.6), (L - .26) * sx, .13 * sy, '#f4f0ea'); },
    (A) => { A(.1, 1.02, .86, 1, '#a8332a'); }],
    [null, null, (g, W, H) => { txt(g, 'DÖNER', W * .22, H * .3, W * .34, H * .36, '#f3e6ea', '900 ', '#c58a9c'); txt(g, 'KEBAB', W * .78, H * .3, W * .34, H * .36, '#f3e6ea', '900 ', '#c58a9c'); g.fillStyle = '#c9622a'; g.fillRect(W * .5, H * .16, W * .045, H * .46); g.fillStyle = '#e8c9a0'; g.beginPath(); g.arc(W * .46, H * .24, H * .1, 0, 7); g.fill(); g.fillRect(W * .43, H * .32, W * .05, H * .3); txt(g, 'Originálny turecký Kebab', W * .5, H * .8, W * .7, H * .26, '#f6ecc8', 'italic 600 '); }], '#e0ab14', '#e8b71a');
  // vyklápacie striešky nad okienkami
  const am = new THREE.MeshLambertMaterial({ color: 0xc9c9c6, side: THREE.DoubleSide });
  for (const [E, a, b] of [[BG[2], -.15, 1.95], [DN2[2], .1, 1.95]]) { const p = [E.at(a, .12), E.at(b, .12), E.at(b, .85), E.at(a, .85)], y = [2.14, 2.14, 1.98, 1.98], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 3, 2, 0, 2, 1].flatMap(i => [p[i].x, gy + y[i], p[i].z]), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, am); m.castShadow = true; scene.add(m); }
  // nápojový automat v styku bufetov
  { const x0 = 5.04, x1 = 5.82, o0 = 2.94, o1 = 3.62, red = new THREE.MeshLambertMaterial({ color: 0xb3161c }); hatBox(e, x0, x1, gy - .1, gy + 1.92, o0, o1, red);
    const cola = shPlane(.76, 1.98, (g, W, H) => { g.fillStyle = '#c0171d'; g.fillRect(0, 0, W, H); g.fillStyle = '#f2f0ee'; g.beginPath(); g.moveTo(W * .84, 0); g.quadraticCurveTo(W * 1.05, H * .4, W * .78, H); g.lineTo(W * .88, H); g.quadraticCurveTo(W * 1.12, H * .4, W * .92, 0); g.fill();
      g.fillStyle = '#7fc0dc'; g.fillRect(W * .16, H * .14, W * .56, H * .3); for (let i = 0; i < 9; i++) { g.fillStyle = ['#e8eef0', '#28282c', '#c0272d'][i % 3]; g.fillRect(W * (.2 + (i % 3) * .17), H * (.17 + (i / 3 | 0) * .09), W * .13, H * .05); }
      g.fillStyle = '#35110d'; g.beginPath(); g.moveTo(W * .37, H * .46); g.lineTo(W * .53, H * .46); g.quadraticCurveTo(W * .54, H * .56, W * .68, H * .63); g.quadraticCurveTo(W * .72, H * .75, W * .62, H * .82); g.lineTo(W * .66, H); g.lineTo(W * .24, H); g.lineTo(W * .28, H * .82); g.quadraticCurveTo(W * .18, H * .75, W * .22, H * .63); g.quadraticCurveTo(W * .36, H * .56, W * .37, H * .46); g.fill(); g.fillStyle = '#c0171d'; g.fillRect(W * .2, H * .67, W * .5, H * .1); txt(g, 'Coca-Cola', W * .45, H * .72, W * .46, H * .075, '#f6f3f0', 'italic 700 '); }, false, 180), p = e.at((x0 + x1) / 2, o1 + .012);
    shMount(cola, p.x, gy + .92, p.z, e.nx, e.nz); hbSolid([[x0, o0], [x1, o0], [x1, o1], [x0, o1]].map(q => e.at(...q)), 'atom-cola', gy + 1.92); }
  // komíny, latková bránka k prístavbe, odpadkový kôš
  const pipe = (x, o, y0, y1, r, mat) => { const p = e.at(x, o), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 10), mat); m.position.set(p.x, gy + (y0 + y1) / 2, p.z); m.castShadow = true; scene.add(m); };
  pipe(3.3, 1.5, HT - .05, 3.6, .07, am); pipe(3.3, 1.5, 3.6, 3.66, .16, M.metal); pipe(8.7, 1.7, HT - .05, 3.05, .17, M.metal); pipe(8.7, 1.7, 3.05, 3.3, .11, am); hatBox(e, 8.3, 8.8, gy + 3.2, gy + 3.4, 1.6, 1.8, am);
  for (let x = 9.42; x < 10.3; x += .15) hatBox(e, x, x + .12, gy - .2, gy + 1.45, .8, .85, M.brown);
  hatBox(e, .2, .75, gy - .2, gy + .62, .5, 1.05, M.step);
}
