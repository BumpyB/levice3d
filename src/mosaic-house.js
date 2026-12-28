'use strict';
// Levice 3D – nízka budova s mozaikou kvetu na Štefánikovej (`mzd*`): travertínový rám, štyri okná, plochá strecha
// =============================================================================
// Predloha: dve fotky používateľa (mozaika spredu; celá JV stena zboku), poloha 48°13'02.4"N 18°35'49.7"E. Pôdorys OSM 58397150,
// JV stena má 19,9 m. Mozaika 12,4 × 3,05 m je obkreslená z fotky vyrovnanej na 1800 × 450 bodov a skladaná po kameňoch.
// ODHAD: výška (4,5 m), hĺbka rámu, strany mimo fotiek; podpisy sprejom na oknách sú nečitateľné, preto tam nie sú.
// Označenie: mzdMark() po shopsMark(), stavba: mzdBuild() v staticBuild() v main.js.
// =============================================================================
const MZD = { id: 58397150, b: null, H: 4.55 };
// výška stupňovitého panelového bloku vedľa: lidar ju nemá a v OSM chýba, na fotke je najmenej 7 podlaží (ODHAD 8)
const MZD_BLOCK = { id: 58398335, lv: 8, h: 23.4 };

function mzdMark() {
  const b = WORLD.buildings.find(q => q.id === MZD.id && !q.custom); if (!b) { console.warn('mozaika: chýba budova', MZD.id); return; }
  b.custom = 'mozaika'; b.namSigns = true; let g = -1e9; for (const p of b.pts) g = Math.max(g, groundH(p.x, p.z));
  b.mzG = g; b.lv = b.levels = 1; b.yT = g + MZD.H; b.lid = { h: MZD.H, rs: 'flat', rh: 0, across: false, towers: [] }; MZD.b = b;
}
// pred farbením sídlisk (estatesMark), aby blok dostal panelákovú fasádu
function mzdBlockHeight(L) { const b = L.find(q => q.id === MZD_BLOCK.id); if (b && !b.lid) { b.kind = 'apartments'; b.type = 'apt'; b.lv = b.levels = MZD_BLOCK.lv; b.lid = { h: MZD_BLOCK.h, rs: 'flat', rh: 0, across: false, towers: [] }; } }

// farby kameňov podľa materiálu: [farba, podiel]
const MZD_PAL = {
  P: [['#d6b9b5', 6], ['#caa9a6', 5], ['#e3ccc7', 4], ['#b78f8d', 2.5], ['#5a3f40', 1.7]], W: [['#eeece5', 7], ['#e2e0d9', 4], ['#d4d4d0', 1.5], ['#f6f4ee', 3]], G: [['#a9b1ba', 6], ['#9ba4ae', 4], ['#bac0c6', 3], ['#8c959f', 1]],
  D: [['#868c91', 6], ['#757b80', 4], ['#979ca0', 2]], O: [['#836c43', 6], ['#74603a', 4], ['#937b50', 3], ['#655232', 1]], K: [['#2b2b2d', 7], ['#363637', 4], ['#202022', 3], ['#d7d5cf', .35]], S: [['#e3bd92', 6], ['#d8ac7e', 4], ['#ecccab', 4], ['#5e4636', .7]],
  R: [['#a83234', 7], ['#97292c', 4], ['#b94443', 3], ['#e6d6cf', .4]], L: [['#ddd0c8', 6], ['#d2c3bb', 4], ['#e6ddd5', 4]], B: [['#dcbdb7', 6], ['#d1afaa', 4], ['#e6cdc7', 3]]
};
const MZD_KEY = { P: '#ff0000', W: '#ffffff', G: '#0000ff', D: '#00ffff', O: '#808000', K: '#000000', S: '#ffff00', R: '#ff00ff', L: '#00ff00', B: '#800080' };

// plochy mozaiky ako kľúčové farby na plátne 1800 × 450
function mzdShapes(g) {
  const sp = P => { const n = P.length, p = new Path2D(); p.moveTo(P[0][0], P[0][1]); for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], t = 1 / 6; p.bezierCurveTo(b[0] + (c[0] - a[0]) * t, b[1] + (c[1] - a[1]) * t, c[0] - (d[0] - b[0]) * t, c[1] - (d[1] - b[1]) * t, c[0], c[1]); } p.closePath(); return p; };
  const F = (k, ...P) => { g.fillStyle = MZD_KEY[k]; g.fill(sp(P)); };
  // pás s premenlivou šírkou: body [x, y, šírka] preložené krivkou
  const B = (k, ...P) => { const Q = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < 8; j++) { const t = j / 8, f = m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t); Q.push([f(0), f(1), b[2] + (c[2] - b[2]) * t]); } } Q.push(P[P.length - 1]);
    g.fillStyle = MZD_KEY[k]; g.beginPath(); const N = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = q[2] / 2; return [-(b[1] - a[1]) / l * w, (b[0] - a[0]) / l * w]; }); Q.forEach((q, i) => g.lineTo(q[0] + N[i][0], q[1] + N[i][1])); for (let i = Q.length - 1; i >= 0; i--) g.lineTo(Q[i][0] - N[i][0], Q[i][1] - N[i][1]); g.closePath(); g.fill(); };
  const E = (k, x, y, a, b) => { g.fillStyle = MZD_KEY[k]; g.beginPath(); g.ellipse(x, y, a, b || a, 0, 0, 7); g.fill(); };
  g.fillStyle = MZD_KEY.P; g.fillRect(0, 0, 1800, 450);
  // veľký kruh s prerušovaným okrajom
  E('K', 1020, 180, 217, 245); g.strokeStyle = MZD_KEY.R; g.lineWidth = 14; for (const a of [-2.6, -.12, .62, 1.05, 1.52, 1.98, 2.36, 2.72]) { g.beginPath(); g.ellipse(1020, 180, 210, 238, 0, a, a + .1); g.stroke(); } E('S', 1020, 180, 203, 231);
  F('W', [870, 45], [900, 33], [935, 50], [950, 25], [990, 20], [1030, 8], [1080, 20], [1120, 25], [1145, 50], [1150, 85], [1165, 108], [1190, 130], [1180, 165], [1165, 200], [1175, 225], [1130, 250], [1120, 290], [1095, 330], [1060, 365], [1015, 355], [990, 312], [965, 340], [920, 338], [890, 325], [885, 290], [848, 268], [865, 240], [890, 215], [880, 180], [890, 160], [925, 120], [900, 90], [905, 60]);
  E('S', 900, 300, 13); E('S', 1105, 28, 12, 14); E('S', 1022, 32, 9, 11);
  F('R', [888, 157], [925, 143], [925, 124], [962, 102], [1000, 92], [1012, 62], [1003, 44], [982, 50], [1000, 38], [1016, 52], [1012, 74], [1045, 57], [1065, 28], [1092, 38], [1066, 48], [1074, 72], [1092, 52], [1098, 76], [1080, 105], [1095, 125], [1115, 110], [1140, 116], [1140, 136], [1125, 148], [1108, 134], [1095, 150], [1105, 172], [1122, 154], [1132, 172], [1124, 190], [1100, 200], [1100, 225], [1092, 245], [1080, 220], [1062, 230], [1065, 255], [1092, 264], [1086, 284], [1075, 291], [1075, 275], [1060, 265], [1066, 284], [1051, 294], [1042, 270], [1022, 300], [1008, 321], [1000, 300], [1008, 270], [985, 255], [975, 278], [950, 279], [935, 258], [958, 255], [955, 232], [935, 230], [925, 250], [912, 240], [912, 215], [925, 190], [920, 165], [900, 163]);
  F('R', [905, 70], [940, 51], [924, 80], [925, 107], [910, 95]); E('K', 963, 76, 25); E('W', 970, 69, 20, 19); for (const q of [[1112, 153, 13], [1076, 228, 13], [941, 243, 15], [1080, 59, 14]]) E('W', ...q);
  F('K', [986, 105], [1000, 97], [1025, 101], [1038, 119], [1062, 120], [1062, 145], [1056, 158], [1080, 170], [1082, 188], [1065, 195], [1046, 200], [1030, 225], [1015, 232], [1000, 219], [990, 236], [970, 210], [950, 195], [942, 165], [955, 140], [966, 160], [982, 157]);
  F('R', [935, 303], [955, 305], [963, 325], [955, 346], [950, 330], [935, 322]); F('R', [970, 350], [986, 368], [991, 380], [975, 393], [975, 375]); F('R', [1188, 182], [1205, 138], [1209, 175], [1197, 187]); F('R', [1105, 245], [1122, 239], [1132, 250], [1125, 257]);
  F('K', [1160, 78], [1163, 54], [1195, 48], [1206, 58], [1178, 68]); F('R', [1165, 72], [1205, 58], [1222, 45], [1232, 28], [1234, 75], [1216, 92], [1232, 97], [1212, 116], [1192, 108], [1183, 122], [1184, 136], [1160, 139], [1145, 124], [1172, 112]); F('K', [1124, 76], [1140, 94], [1139, 115], [1120, 112], [1127, 96]);
  // ľavá časť: biela plocha, špirála, sivá vlna
  F('W', [-20, -30], [100, -30], [185, -20], [152, 80], [140, 190], [155, 212], [230, 205], [300, 186], [325, 230], [312, 290], [305, 350], [277, 420], [272, 475], [206, 475], [235, 405], [270, 365], [283, 320], [272, 282], [245, 268], [205, 285], [150, 335], [100, 352], [50, 345], [0, 300], [-30, 260]);
  B('D', [88, 95, 18], [84, 62, 20], [52, 42, 20], [21, 78, 17], [28, 125, 22], [62, 150, 24], [102, 138, 20], [124, 88, 14], [140, 22, 13], [150, -12, 14]); F('D', [40, 92], [62, 96], [88, 94], [80, 118], [60, 127], [45, 112]);
  F('G', [112, 290], [125, 255], [150, 240], [200, 248], [250, 222], [285, 228], [293, 255], [290, 285], [262, 262], [230, 262], [200, 285], [165, 305], [145, 320], [120, 310]); E('L', 157, 275, 20, 26); E('S', 85, 226, 28, 25); B('O', [-8, 185, 10], [22, 203, 9], [34, 225, 9], [20, 240, 9], [-8, 231, 10]);
  // stred: bledé a biele podklady pod olivovou vetvou
  F('L', [148, 40], [168, 122], [210, 153], [255, 140], [310, 100], [350, 83], [372, 88], [315, 125], [262, 168], [200, 184], [160, 200], [143, 190]);
  B('W', [610, 52, 14], [552, 27, 14], [508, 36, 20], [486, 80, 24], [472, 130, 24], [430, 172, 28], [400, 215, 22]); F('W', [316, 150], [330, 118], [365, 97], [418, 98], [401, 135], [402, 170], [420, 184], [412, 215], [375, 285], [352, 290], [340, 230], [328, 195]);
  F('G', [329, 150], [345, 114], [385, 97], [412, 102], [386, 120], [369, 150], [363, 200], [374, 250], [379, 288], [352, 255], [338, 200]); E('S', 373, 216, 10, 31);
  F('L', [512, 60], [530, 49], [560, 58], [582, 90], [586, 122], [562, 170], [540, 190], [500, 196], [462, 225], [440, 262], [434, 230], [446, 190], [496, 140], [508, 100]); B('W', [560, 55, 10], [578, 95, 16], [572, 140, 22], [548, 188, 14]);
  F('S', [308, 285], [330, 262], [346, 252], [376, 288], [428, 235], [428, 290], [398, 340], [386, 376], [340, 387], [308, 340]); F('S', [268, 470], [274, 402], [300, 370], [340, 387], [372, 392], [350, 435], [330, 470]);
  B('O', [172, -15, 14], [150, 40, 13], [143, 100, 13], [140, 160, 14], [134, 194, 18]); B('O', [128, 190, 20], [168, 207, 16], [230, 190, 24], [290, 158, 40], [325, 118, 26], [370, 91, 9], [434, 103, 1]); B('O', [308, 160, 34], [327, 212, 19], [333, 270, 18], [346, 320, 14], [334, 378, 9]);
  B('O', [345, 352, 9], [375, 290, 12], [410, 235, 18], [437, 185, 22], [482, 150, 16], [500, 110, 13], [502, 66, 13], [523, 42, 12], [560, 38, 12], [592, 52, 18]); B('O', [343, 348, 9], [398, 306, 14], [424, 285, 12], [430, 232, 5]);
  F('O', [570, 40], [610, 62], [650, 92], [696, 112], [682, 140], [665, 149], [645, 142], [625, 120], [602, 112], [586, 104], [582, 72]); F('K', [436, 107], [415, 120], [412, 145], [430, 158], [464, 143], [442, 178], [420, 182], [401, 166], [401, 138], [412, 118]);
  // čierna vlna a biela nad ňou
  B('W', [442, 262, 14], [478, 214, 26], [515, 202, 28], [548, 220, 34], [575, 250, 28], [612, 250, 24]);
  F('S', [590, 122], [612, 150], [630, 190], [620, 235], [590, 255], [560, 250], [540, 225], [550, 185], [575, 148]); E('L', 588, 205, 20, 30);
  F('G', [598, 114], [625, 120], [660, 149], [698, 126], [692, 170], [670, 215], [640, 240], [622, 241], [630, 200], [615, 160], [600, 140]); F('S', [695, 116], [756, 124], [748, 170], [715, 215], [640, 241], [682, 190]);
  F('B', [742, 140], [743, 200], [731, 250], [705, 279], [670, 277], [638, 255], [642, 240], [700, 215], [726, 180]);
  B('K', [330, 465, 16], [375, 405, 18], [410, 345, 24], [435, 290, 28], [457, 254, 26], [485, 239, 18], [515, 246, 24], [540, 276, 40], [575, 318, 56], [604, 352, 26], [645, 372, 2]); F('K', [528, 245], [560, 270], [602, 256], [588, 290], [602, 350], [580, 345], [550, 300]); B('K', [342, 389, 10], [368, 386, 9], [392, 370, 14]); F('K', [160, 470], [182, 416], [210, 400], [247, 387], [226, 415], [208, 470]);
  // horný biely pás ku kruhu, bledý jazyk a olivový kosák
  F('L', [770, 130], [830, 80], [865, 62], [900, 75], [915, 105], [926, 130], [920, 152], [880, 152], [855, 146], [800, 172]); B('W', [560, 27, 13], [600, 48, 14], [650, 88, 16], [700, 111, 17], [742, 119, 18], [780, 109, 17], [830, 74, 16], [870, 58, 14], [905, 72, 14], [922, 112, 14]);
  F('G', [764, 140], [790, 123], [830, 108], [860, 92], [885, 110], [902, 128], [926, 135], [920, 152], [880, 153], [862, 146], [840, 152], [815, 176], [785, 183], [765, 166]);
  B('W', [602, 262, 22], [608, 318, 30], [650, 350, 30], [702, 338, 28], [750, 292, 26], [782, 240, 24], [810, 208, 20], [835, 202, 22], [850, 226, 18], [844, 250, 4]);
  F('O', [754, 132], [780, 121], [763, 150], [766, 176], [800, 186], [840, 161], [866, 144], [876, 160], [870, 196], [850, 208], [834, 188], [808, 188], [794, 206], [770, 250], [740, 290], [700, 325], [660, 336], [630, 326], [612, 300], [615, 265], [635, 237], [645, 262], [680, 279], [715, 270], [738, 225], [743, 160]); F('K', [798, 197], [824, 180], [846, 190], [851, 212], [835, 195], [815, 189]); F('K', [851, 211], [870, 197], [880, 215], [870, 232], [856, 232], [840, 252], [836, 228]);
  // pravá časť: roh, sivá stuha s olivovým „listom“
  const rib = [[1105, 315], [1135, 268], [1180, 242], [1230, 245], [1290, 265], [1345, 268], [1400, 290], [1450, 300], [1500, 312], [1548, 285], [1535, 320], [1515, 338], [1460, 335], [1400, 318], [1365, 330], [1340, 352], [1290, 385], [1230, 393], [1170, 385], [1120, 350]];
  F('L', [1420, 95], [1400, 150], [1425, 190], [1460, 185], [1480, 150], [1492, 90], [1470, 130], [1450, 165], [1425, 160]); F('W', [1428, 80], [1395, 88], [1355, 115], [1330, 160], [1322, 215], [1305, 245], [1285, 262], [1350, 278], [1410, 292], [1448, 292], [1462, 262], [1445, 215], [1402, 208], [1388, 170], [1402, 120]);
  F('G', [1405, 98], [1380, 130], [1365, 170], [1370, 205], [1395, 229], [1422, 226], [1400, 205], [1391, 178], [1397, 145], [1412, 112]); B('W', [1398, 190, 18], [1435, 204, 30], [1465, 190, 30], [1490, 140, 26], [1512, 92, 28], [1555, 66, 18], [1595, 50, 20]);
  F('L', [1545, 95], [1590, 105], [1592, 165], [1562, 185], [1542, 220], [1532, 280], [1505, 292], [1482, 278], [1478, 240], [1490, 170]); B('G', [1490, 168, 6], [1510, 122, 18], [1545, 90, 24], [1590, 60, 28], [1606, -10, 34]); B('B', [1532, 195, 16], [1522, 240, 24], [1505, 276, 24]);
  F('O', [1525, 121], [1546, 118], [1557, 135], [1545, 160], [1505, 200], [1500, 225], [1513, 240], [1505, 262], [1485, 262], [1475, 240], [1448, 231], [1475, 205], [1495, 165], [1505, 137]);
  g.strokeStyle = MZD_KEY.W; g.lineWidth = 24; g.stroke(sp(rib)); F('G', ...rib); B('W', [1590, 178, 8], [1562, 202, 26], [1546, 240, 20], [1534, 288, 20], [1500, 308, 22], [1467, 298, 22], [1455, 258, 14]); E('S', 1425, 243, 23, 24);
  F('O', [1135, 296], [1240, 290], [1345, 298], [1358, 312], [1340, 328], [1240, 338], [1140, 326], [1120, 311]); for (const [x, y, x1, w] of [[1173, 262, 1168, 16], [1214, 262, 1208, 17], [1246, 274, 1240, 17], [1281, 278, 1276, 17], [1311, 282, 1308, 17], [1152, 345, 1160, 20], [1190, 366, 1194, 22], [1230, 371, 1230, 23], [1273, 368, 1268, 23], [1310, 350, 1304, 20]]) { E('O', x, y, w / 2 + 1); B('O', [x, y, w], [x1, 312, w - 1]); } E('O', 1130, 305, 13); E('O', 1345, 311, 13);
  // pravý okraj: sivé pole s pieskovým mrakom, čierny oblúk
  F('L', [1700, 310], [1760, 285], [1830, 290], [1830, 430], [1760, 402], [1712, 345]); F('G', [1770, 272], [1830, 240], [1830, 390], [1775, 352]);
  F('G', [1590, -30], [1695, -30], [1700, 35], [1740, 48], [1766, 75], [1772, 130], [1757, 200], [1757, 250], [1732, 290], [1706, 275], [1700, 230], [1680, 198], [1650, 193], [1610, 186], [1592, 165], [1585, 120], [1602, 60]); B('W', [1705, -12, 16], [1709, 28, 16], [1750, 42, 14], [1783, 72, 15], [1792, 115, 15], [1775, 175, 16], [1766, 255, 16], [1738, 298, 12], [1706, 290, 4]);
  F('S', [1625, 60], [1650, 55], [1655, 30], [1675, 34], [1680, 60], [1710, 70], [1735, 64], [1743, 90], [1730, 110], [1746, 130], [1756, 160], [1745, 190], [1746, 235], [1725, 246], [1715, 220], [1720, 200], [1700, 190], [1695, 166], [1660, 163], [1640, 167], [1630, 140], [1605, 125], [1610, 105], [1628, 95]); E('W', 1665, 107, 15, 19); E('W', 1714, 131, 15, 15);
  F('K', [1590, 172], [1610, 188], [1650, 195], [1680, 200], [1695, 220], [1700, 250], [1712, 297], [1695, 275], [1675, 235], [1650, 215], [1620, 215], [1595, 230], [1575, 262], [1555, 290], [1525, 308], [1550, 275], [1570, 220]);
}
// kamene: riadky v ružovom podklade, v útvaroch sa otáčajú podľa najbližšieho okraja (vzdialenostné pole)
function mzdTiles(g, W, H) {
  const w = 1800, h = 450, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const q = cv.getContext('2d', { willReadFrequently: true }); mzdShapes(q);
  const px = q.getImageData(0, 0, w, h).data, keys = Object.keys(MZD_KEY), rgb = keys.map(k => parseInt(MZD_KEY[k].slice(1), 16)), map = new Map(rgb.map((c, i) => [c, i])), lab = new Uint8Array(w * h), D = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const r = px[i * 4], a = px[i * 4 + 1], b = px[i * 4 + 2], e = map.get(r << 16 | a << 8 | b); if (e !== undefined) { lab[i] = e; D[i] = 1e6; } else { let m = 1e9; rgb.forEach((c, j) => { const d = (r - (c >> 16)) ** 2 + (a - (c >> 8 & 255)) ** 2 + (b - (c & 255)) ** 2; if (d < m) { m = d; lab[i] = j; } }); } }
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { if (x && lab[i] !== lab[i - 1] || y && lab[i] !== lab[i - w]) D[i] = 0; if (x) D[i] = Math.min(D[i], D[i - 1] + 1); if (y) { D[i] = Math.min(D[i], D[i - w] + 1); if (x) D[i] = Math.min(D[i], D[i - w - 1] + 1.41); if (x < w - 1) D[i] = Math.min(D[i], D[i - w + 1] + 1.41); } }
  for (let y = h - 1, i = w * h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, i--) { if (x < w - 1) D[i] = Math.min(D[i], D[i + 1] + 1); if (y < h - 1) { D[i] = Math.min(D[i], D[i + w] + 1); if (x < w - 1) D[i] = Math.min(D[i], D[i + w + 1] + 1.41); if (x) D[i] = Math.min(D[i], D[i + w - 1] + 1.41); } }
  const rnd = artRnd(31), at = (x, y) => D[Math.max(0, Math.min(h - 1, y | 0)) * w + Math.max(0, Math.min(w - 1, x | 0))], P = keys.map(k => { const L = MZD_PAL[k]; return { L, s: L.reduce((s, c) => s + c[1], 0) }; });
  const col = i => { const p = P[i]; let s = rnd() * p.s, c = p.L[0][0]; for (const e of p.L) if ((s -= e[1]) <= 0) { c = e[0]; break; } const k = .94 + rnd() * .12, n = parseInt(c.slice(1), 16), f = v => Math.min(255, v * k | 0); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; };
  // podklad pod kameňmi = farba útvaru trochu stmavená, škára tak nerozbije obrys
  const base = q.createImageData(w, h), mean = keys.map(k => { const n = parseInt(MZD_PAL[k][0][0].slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }); for (let i = 0; i < w * h; i++) { const m = mean[lab[i]]; for (let j = 0; j < 3; j++) base.data[i * 4 + j] = m[j] * .8; base.data[i * 4 + 3] = 255; }
  q.putImageData(base, 0, 0); g.save(); g.scale(W / w, H / h); g.drawImage(cv, 0, 0); const T = 5;
  for (let y = 0; y < h; y += T) for (let x = -rnd() * 4; x < w;) {
    const l = T * (.85 + rnd() * .45), cx = x + l / 2, cy = y + T / 2; x += l; if (cx < 0 || cx >= w) continue; const i = lab[Math.min(h - 1, cy | 0) * w + (cx | 0)], d = at(cx, cy); let a = 0;
    if (i && d < 45) { const gx = at(cx + 4, cy) - at(cx - 4, cy), gy = at(cx, cy + 4) - at(cx, cy - 4); if (gx || gy) { a = Math.atan2(gy, gx) % (Math.PI / 2); if (a > Math.PI / 4) a -= Math.PI / 2; else if (a < -Math.PI / 4) a += Math.PI / 2; } }
    g.fillStyle = col(i); g.save(); g.translate(cx, cy); if (a) g.rotate(a); g.fillRect(-l / 2 + .4, -T / 2 + .4, l - .8, T - .8); g.restore();
  }
  // rozsypané čierne kamienky na koncoch pravého oblúka
  g.fillStyle = '#2b2b2d'; for (const [x, y, sx, sy, n] of [[1535, 303, 26, 14, 34], [1712, 290, 10, 16, 12], [343, 393, 10, 5, 8]]) for (let i = 0; i < n; i++) g.fillRect(x + (rnd() + rnd() - 1) * sx, y + (rnd() + rnd() - 1) * sy, 5.5, 5);
  g.restore();
}

// travertín: vodorovné žilky a škáry medzi doskami; uv v metroch
function mzdTravertine() {
  const t = new THREE.CanvasTexture(texCanvas(256, 256, (g, W, H) => { const r = artRnd(14); g.fillStyle = '#d9b98c'; g.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { g.fillStyle = r() < .5 ? 'rgba(150,105,60,.14)' : 'rgba(255,240,212,.18)'; g.fillRect(r() * W - 40, r() * H, 30 + r() * 130, 1 + r() * 3); } g.fillStyle = 'rgba(70,45,25,.4)'; g.fillRect(0, 0, 2, H); }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return new THREE.MeshLambertMaterial({ map: t });
}
function mzdBuild() {
  const b = MZD.b; if (!b) return; const yG = b.mzG, M = hatMats(), V = { w: { x: -234.2, z: -112.9 }, e: { x: -216.6, z: -122.2 }, ne: { x: -228.1, z: -144.3 }, nw: { x: -245.7, z: -134.9 } }, trav = mzdTravertine(), conc = new THREE.MeshLambertMaterial({ color: 0xa9a49a }), dark = new THREE.MeshLambertMaterial({ color: 0x3c3835 }), tin = new THREE.MeshLambertMaterial({ color: 0x5b5a58 }), brown = new THREE.MeshLambertMaterial({ color: 0x6b3a30 });
  const f = hatEdge(V.e, V.w), r = hatEdge(V.ne, V.e), k = hatEdge(V.nw, V.ne), l = hatEdge(V.w, V.nw), L = f.L, I = .5;      // f = JV stena s mozaikou, r = SV strana s presklením; I = hĺbka rámu
  const tr = (e, x0, x1, y0, y1, o0, o1) => { const m = hatBox(e, x0, x1, yG + y0, yG + y1, o0, o1, trav), u = m.geometry.attributes.uv, S = [[o1 - o0, y1 - y0], [o1 - o0, y1 - y0], [x1 - x0, o1 - o0], [x1 - x0, o1 - o0], [x1 - x0, y1 - y0], [x1 - x0, y1 - y0]]; for (let i = 0; i < 24; i++) { const s = S[i >> 2], v = y1 - y0 > x1 - x0; u.setXY(i, v ? u.getY(i) * s[1] / 1.4 : u.getX(i) * s[0] / 1.4, v ? u.getX(i) * s[0] / 1.4 : u.getY(i) * s[1] / 1.4); } return m; };
  const x0 = .4, xm = 12.8, yb = .7, yt = 3.75;
  // zadná stena rámu: za mozaikou omietka, v poliach okná
  facadeWall(f.at(L, -I), f.at(0, -I), yG - 1, yG + MZD.H - .05, 90, (g, W, H, sx, R, sy) => {
    const at = shMeter(g, R, sx, sy), A = (x, y, w, h, c) => at(x, yG + y, w, h, c); facPlaster(g, W, H, '#b3aba0');
    for (let i = 0; i < 4; i++) { const x = 13.3 + i * 1.525, w = 1.125; A(x, .68, w, .5, '#c9ae86'); A(x, 1.18, w, 2.6, '#e2e2de');
      if (i === 1) { A(x + .08, 1.75, w - .16, 1.95, '#d0b792'); A(x + .08, 1.25, w - .16, .42, '#b9bcc0'); continue; }      // zadebnené okno
      glassRect(g, (x + .08) * sx, R(yG + 3.7), (w - .16) * sx, 1.9 * sy, '#6d6660', 1); glassRect(g, (x + .08) * sx, R(yG + 1.7), (w - .16) * sx, .45 * sy, '#8c8a86', 1); }
  });
  for (let i = 0; i < 4; i++) hatBox(f, 13.3 + i * 1.525, 14.43 + i * 1.525, yG + 1.13, yG + 1.18, -I, -.12, tin);
  hatBox(f, .15, L - .2, yG - 1, yG + .45, -.6, -.2, dark); tr(f, 0, L, .44, .7, -I - .1, .04);      // tmavý sokel ustupuje pod rám
  tr(f, 0, L, yt, 4.1, -I - .1, .04); tr(f, 0, x0, .7, yt, -I - .1, .04); tr(f, xm, xm + .5, .7, yt, -I - .1, .04);
  for (let i = 1; i < 4; i++) tr(f, 12.9 + i * 1.525, 13.3 + i * 1.525, .7, yt, -I - .1, .04); tr(f, 19.4, L, .7, yt, -I - .1, .04);
  const pic = shPlane(xm - x0, yt - yb, mzdTiles, false, 160), p = f.at((x0 + xm) / 2, -I + .03); shMount(pic, p.x, yG + (yt + yb) / 2, p.z, f.nx, f.nz);
  // SV strana: travertínový pilier, tmavé presklenie nad nízkym parapetom, strieška s hnedým lemom (dĺžka presklenia je odhad)
  facadeWall(r.a, r.c, yG - 1, yG + MZD.H - .05, 40, (g, W, H, sx, R, sy, LL) => { const at = shMeter(g, R, sx, sy), A = (x, y, w, h, c) => at(x, yG + y, w, h, c); facPlaster(g, W, H, '#b3aba0'); A(0, -1, LL, 1.3, '#4a4541'); A(1.2, .3, 12, .65, '#cbb08a'); for (let i = 0; i < 6; i++) glassRect(g, (1.25 + i * 2) * sx, R(yG + 3.55), 1.9 * sx, 2.6 * sy, '#4d4742', 1); for (let x = 15; x < LL - 2; x += 3.2) hatWin(g, x * sx, R(yG + 2.9), 1.8 * sx, 1.4 * sy, sx); });
  tr(r, 0, 1.2, .3, 4.1, -.1, .06); hatBox(r, 1.2, 13.4, yG + .95, yG + 1, 0, .16, tin); hatBox(r, .4, 13.6, yG + 3.62, yG + 3.95, 0, 1.5, brown); hatBox(r, .38, 13.62, yG + 3.95, yG + 4.0, 0, 1.55, tin);
  for (const e of [k, l]) facadeWall(e.a, e.c, yG - 1, yG + MZD.H - .05, 24, (g, W, H, sx, R, sy, LL) => { const at = shMeter(g, R, sx, sy); facPlaster(g, W, H, '#b3aba0'); at(0, yG - 1, LL, 1.3, '#4a4541'); if (e === l) for (let x = 2; x < LL - 2; x += 3.4) hatWin(g, x * sx, R(yG + 3), 1.8 * sx, 1.4 * sy, sx); });
  // betónový pás atiky (nad rámom o kúsok ustúpený) a strecha
  for (const [e, o] of [[f, -.12], [r, .02], [k, .02], [l, .02]]) { hatBox(e, .1, e.L - .02, yG + 4.08, yG + MZD.H, o - .3, o, conc); hatBox(e, .06, e.L, yG + MZD.H, yG + MZD.H + .05, o - .34, o + .05, tin); }
  flatRoof([V.w, V.e, V.ne, V.nw], yG + MZD.H - .3, 0x77756f).material = M.roof;
  // betónové panely pred stenou
  const pt = new THREE.CanvasTexture(texCanvas(256, 256, (g, W, H) => { const q = artRnd(5); g.fillStyle = '#9d978b'; g.fillRect(0, 0, W, H); for (let i = 0; i < 6000; i++) { g.fillStyle = ['rgba(60,55,48,.16)', 'rgba(255,250,240,.16)', 'rgba(130,110,85,.16)'][q() * 3 | 0]; g.fillRect(q() * W, q() * H, 2, 2); } g.fillStyle = 'rgba(50,42,32,.55)'; g.fillRect(0, 0, W, 2); g.fillRect(0, 0, 2, H); })); pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.anisotropy = 8;
  const pm = new THREE.MeshLambertMaterial({ map: pt, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); zimPatch(pm, 'P'); biedPave({ l: f.c, ux: (f.a.x - f.c.x) / L, uz: (f.a.z - f.c.z) / L, nx: f.nx, nz: f.nz }, [[0, -.3], [0, 7.5], [L, 7.5], [L, -.3]], 0, pm, .12, 4);
}
