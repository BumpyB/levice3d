'use strict';
// Levice 3D – obchodné domy, nákupné centrá, dom kultúry a hotely
// =============================================================================
// Stavby, pre ktoré nestačí generický obrys s farebným pásom a tabuľou (buildShopDetails):
//   • Predajne Perec (58380369) – podľa fotky „Perec Levice“ (Wikimedia Commons): tehlové prízemie
//     s výkladmi, biely pás s vývesami prevádzok, sklená mriežka s modrozelenými a žltými panelmi,
//     tehlová atika a voľný nápis PEREC na streche.
//   • OC City Park (236790575) – podľa fotky retail parku (Wikimedia Commons): tmavá hala,
//     vysoká zasklená pasáž, tmavý pás s nápismi značiek popod strechou, stožiare a pri ceste
//     vysoký pylón so menami obchodov.
//   • Lidl (45258829) a Billa (58380636, 449998579) – typická predajňová hala; farby značky z BRANDS.
//   • ODHAD (pôdorys + výška z dát, fotku nemáme): OD Pokrok (110300350),
//     Mestské kultúrne stredisko / CK Junior (58381255), hotel Atóm (1378420771, Sv. Michala 4)
//     a hotel Rozkvet (1451570205, Ľ. Štúra 47). Fasáda je dobová typová, nápisy používajú iba
//     skutočné názvy z dát (b.name) alebo názov prevádzky z OSM – nič sme nevymýšľali.
// Poloha, pôdorys (b.pts) a výška (b.yT) ostávajú z dát. b.custom vypne generické kreslenie
// (bldListed), b.namSigns vypne generické vývesy obchodov (buildShopDetails).
// Označenie: shopsMark() hneď po bldInit(), stavba: buildShops() v staticBuild() v main.js.
// =============================================================================

const SHOP_ID = {
  perec: 58380369, pokrok: 110300350, citypark: 236790575,
  lidl: 45258829, billa: 58380636, billa2: 449998579,
  junior: 58381255, atom: 1378420771, rozkvet: 1451570205,
};
// výška atiky v m nad najnižším bodom terénu pod stavbou (z Lidaru/úrovní) a rozlíšenie fasády (px/m)
// front = svetový smer, ktorým je obrátené priečelie so vstupom [x,z]; podľa parkovísk, zastávok a
// strán určených z pôdorysov. Bez neho vyhrá najdlhšia hrana s dlažbou/cestou pred sebou.
const SHOP_SPEC = {
  perec: { eave: 15.0, px: 17, front: [-.707, .707] },     // 4 podlažia, sklená mriežka – fotka; JZ strana (parkovisko, rieka)
  pokrok: { eave: 9.4, px: 24 },                           // 3 podlažia (Lidar 9,3 m); V strana 63 m (zastávka Obch.dom Pokrok)
  citypark: { eave: 9.0, px: 16, front: [0, 1] },          // hala retail parku; J pasáž k parkovisku
  lidl: { eave: 7.6, px: 13, front: [-.707, .707] },       // JZ strana k parkovisku
  billa: { eave: 6.6, px: 13, front: [.707, .707] },       // JV strana k Nádražnému radu
  billa2: { eave: 6.2, px: 13, front: [-.707, -.707] },    // SZ strana od ulice Ku Bratke
  junior: { eave: 15.4, px: 15, tower: 22.4 },             // 4 podlažia + vyšší kubus (max z DMR 22,8 m)
  atom: { eave: 21.4, px: 15, front: [.707, -.707] },      // 7 podlaží (Lidar 21,6 m); SV strana od dvora
  rozkvet: { eave: 9.2, px: 22, front: [-.707, -.707] },   // 3 podlažia (Lidar 9,0 m); SZ strana
};
const SHOP = { b: {}, M: null };

// =============================== označenie stavieb ===============================

// odomkne stavby z dát vlastnému kresleniu a pripraví výšky, hrany a priečelie
function shopsMark() {
  for (const k in SHOP_ID) {
    const S = SHOP_SPEC[k], b = WORLD.buildings.find(q => q.id === SHOP_ID[k] && !q.custom);
    if (!S || !b || !b.pts || b.pts.length < 3) { console.warn('shops: chýba budova', k, SHOP_ID[k]); continue; }
    b.custom = 'shop-' + k; b.namSigns = true;            // generické steny, strechy aj vývesy preskočiť
    const pts = namCcw(shopPts(b));                       // kladná plocha → normála (dz,-dx) mieri von
    let g0 = 1e9, g1 = -1e9;
    for (const p of pts) { const gy = groundH(p.x, p.z); g0 = Math.min(g0, gy); g1 = Math.max(g1, gy); }
    b.shopPts = pts; b.shG0 = g0; b.shG1 = g1;
    b.shY0 = g0 - .45; b.shYE = g0 + S.eave;              // stena po atiku (atika sa kreslí do fasády)
    b.yT = Math.max(b.yT || 0, b.shYE);                   // terč, kolízie a mrežovanie idú za atikou
    b.shW = shopWalls(pts); b.shF = shopFront(b, b.shW, S.front);
    SHOP.b[k] = b;
  }
}

// zjednodušený pôdorys – LLS má zubatý obrys (±1 m), zhlukne kolmé hrany a zmiznú drobné zúbky,
// inak sa fasády zbytočne lámu do stoviek úzkych plôch. Prstenec ostáva uzavretý (žiadne diery).
function shopPts(b) {
  const p = b.pts;
  let s = rdp(p.concat([p[0]]), 1.2); if (s.length) s.pop();
  if (!s || s.length < 4 || Math.abs(polyArea(s)) < 20) s = p.slice();
  s = namCcw(s);
  for (let n = 0; n < 4; n++) {                       // zlúči susedné hrany, ktoré zvierajú takmer priamy uhol
    const out = [];
    for (let i = 0; i < s.length; i++) {
      const a = s[(i + s.length - 1) % s.length], b2 = s[i], c = s[(i + 1) % s.length];
      const u1x = b2.x - a.x, u1z = b2.z - a.z, u2x = c.x - b2.x, u2z = c.z - b2.z;
      const l1 = Math.hypot(u1x, u1z), l2 = Math.hypot(u2x, u2z);
      if (l1 < .3 || l2 < .3) continue;
      const cos = (u1x * u2x + u1z * u2z) / (l1 * l2);
      if (cos > .994) continue;                        // takmer priamka – bod vynecháme
      out.push(b2);
    }
    if (out.length < 3 || out.length === s.length) break;
    s = out;
  }
  return s;
}
// hrany pôdorysu: a,c konce v poradí pre facadeWall, nx,nz vonkajšia normála, L dĺžka, stred
function shopWalls(P) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], c = P[(i + 1) % P.length], L = Math.hypot(c.x - a.x, c.z - a.z); if (L < .6) continue;
    out.push({ a, c, L, nx: (c.z - a.z) / L, nz: -(c.x - a.x) / L, mx: (a.x + c.x) / 2, mz: (a.z + c.z) / 2, ux: (c.x - a.x) / L, uz: (c.z - a.z) / L });
  }
  return out;
}
// vzdialenosť od dlažby (parkoviská, chodníky) – podľa nej spoznáme, ktorá strana je priečelie
function shopPavedD(x, z) {
  let d = 999;
  for (const pv of WORLD.paved) { if (pv.x === undefined) Object.assign(pv, centroid(pv.pts)); d = Math.min(d, Math.hypot(pv.x - x, pv.z - z)); }
  return d;
}
// priečelie = hrana obrátená danému smeru (ak ho stavba má); inak najdlhšia hrana, pred ktorou je
// dlažba alebo cesta (rovnako ako buildShopDetails)
function shopFront(b, walls, dir) {
  let best = null, bs = -1e9;
  for (const w of walls) {
    if (w.L < 8) continue;
    const px = w.mx + w.nx * 18, pz = w.mz + w.nz * 18, nr = nearestRoad(px, pz);
    let s = w.L - .4 * Math.min(shopPavedD(px, pz), (nr ? nr.d : 999) * 1.4);
    if (dir) s += 90 * Math.max(0, w.nx * dir[0] + w.nz * dir[1]);   // priorita smeru z dát
    if (s > bs) { bs = s; best = w; }
  }
  return best || walls[0];
}
// je za hranou dlažba alebo cesta (teda tam chodia ľudia) → patrí tam výkladové sklo
function shopFrontSide(w) {
  const px = w.mx + w.nx * 16, pz = w.mz + w.nz * 16, nr = nearestRoad(px, pz);
  return Math.min(shopPavedD(px, pz), nr ? nr.d : 999) < 45;
}
// vzdialenosť bodu od úsečky
function shSegD(x, z, a, c) {
  const dx = c.x - a.x, dz = c.z - a.z, L2 = dx * dx + dz * dz;
  let t = L2 ? ((x - a.x) * dx + (z - a.z) * dz) / L2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}
// prevádzky pri stavbe (vývesy len zo skutočných záznamov v OSM)
function shopNearPois(b, maxD) {
  const walls = shopWalls(b.shopPts), out = [];
  for (const p of WORLD.pois) {
    if (!p.name || Math.hypot(p.x - b.cx, p.z - b.cz) > b.rad + maxD) continue;
    let d = 1e9; for (const e of walls) d = Math.min(d, shSegD(p.x, p.z, e.a, e.c));
    if (d < maxD) out.push({ p, d });
  }
  return out.sort((x, y) => x.d - y.d).slice(0, 12).map(o => o.p);
}

// =============================== pomôcky na kreslenie ===============================

// spoločné materiály (zdieľané – kvôli zlučovaniu sietí)
function shopMats() {
  if (SHOP.M) return SHOP.M;
  const M = {}, add = (k, c) => { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.shared = true; M[k] = m; };
  add('roof', 0x43474d); add('metal', 0xb6bbc1); add('metalDark', 0x70767c); add('post', 0xc9ccce);
  add('glass', 0x4e6577); add('glassLight', 0x86a0b0); add('granite', 0x8f8981); add('concrete', 0xd7d3ca); add('white', 0xf1eee7);
  SHOP.M = M; return M;
}
// kreslenie v metroch: at(x od ľavého konca steny, y svetová výška, šírka, výška, farba)
function shMeter(g, R, sx, sy) {
  return (x, y, w, h, col) => { if (col) g.fillStyle = col; g.fillRect(Math.round(x * sx), Math.round(R(y + h)), Math.max(1, Math.round(w * sx)), Math.max(1, Math.round(h * sy))); };
}
// text zmenšený tak, aby sa zmestil do šírky (vracia veľkosť písma)
function shFit(g, text, maxW, size, weight, fam) {
  let s = size;
  do { g.font = (weight || '800') + ' ' + Math.round(s) + 'px ' + (fam || '"Segoe UI", Arial, sans-serif'); s -= 2; } while (g.measureText(text).width > maxW && s > 6);
  return s;
}
// tehlový pás len vo zvislom reze x0..x1 (brickFill kreslí celú šírku)
function shBrickClip(g, W, H, R, sx, ya, yb, x0, x1) {
  if (x1 <= x0) return;
  g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, H); g.clip(); brickFill(g, W, R, ya, yb, sx); g.restore();
}
// plátno na doske (transp = priehľadné pozadie, glow = v noci sa nestmavuje)
function shPlane(w, h, draw, transp, dpi, glow) {
  const D = dpi || 72, t = new THREE.CanvasTexture(texCanvas(Math.max(8, Math.round(w * D)), Math.max(8, Math.round(h * D)), draw));
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const m = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, alphaTest: transp ? .42 : 0 });
  if (glow) m.userData.glow = true;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  o.receiveShadow = true; return o;                       // dosky sú pri stenách – tieň by kreslil obdĺžnik na fasáde
}
// dosku umiestni na stenu: stred (x,y,z), líce do smeru (nx,nz)
function shMount(mesh, x, y, z, nx, nz) { mesh.position.set(x, y, z); mesh.rotation.y = Math.atan2(nx, nz); scene.add(mesh); return mesh; }
// nápisová doska (bg = farba podkladu, null = len písmená) – voľne stojaca na streche alebo pylóne
function shBoard(text, w, h, bg, fg, dpi) {
  return shPlane(w, h, (g, W, H) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = Math.max(2, W * .006); g.strokeRect(W * .012, H * .06, W * .976, H * .88); }
    shFit(g, text, W * .86, H * .74); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(text, W / 2 + W * .006, H * .54 + H * .03, W * .9);
    g.fillStyle = fg; g.fillText(text, W / 2, H * .52, W * .9);
  }, !bg, dpi || 60, true);
}
// nápis priamo v fasádnej textúre (písmá najviac h m vysoké, doska podľa dĺžky textu) –
// nevysunie sa pred okná a nálepky sedia v múre
function shFascia(g, R, sx, sy, L, y, h, text, fg, bg, x) {
  if (!text || L < 6) return;
  g.save();
  shFit(g, text, (L - 1.6) * sx, h * sy * .86);                 // písmo nastaviť podľa výšky pásu
  const w = Math.min(L - .4, g.measureText(text).width / sx + h * 1.2);
  const u = Math.max(w / 2 + .2, Math.min(L - w / 2 - .2, x === undefined ? L / 2 : x));
  if (bg) {
    g.fillStyle = bg; g.fillRect((u - w / 2) * sx, R(y + h), w * sx, h * sy);
    g.strokeStyle = 'rgba(0,0,0,.32)'; g.lineWidth = Math.max(1, .05 * sy);
    g.strokeRect((u - w / 2) * sx, R(y + h), w * sx, h * sy);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(text, u * sx + 2, R(y + h / 2) + 2, w * sx * .94);
  g.fillStyle = fg; g.fillText(text, u * sx, R(y + h / 2), w * sx * .94);
  g.restore();
}
// box pozdĺž hrany (y = spodná hrana, out = vysadenie pred stenu)
function shEdgeBox(e, y, h, depth, out, mat, lenF) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(e.L * (lenF === undefined ? 1 : lenF), h, depth), mat || shopMats().concrete);
  m.position.set(e.mx + e.nx * out, y + h / 2, e.mz + e.nz * out); m.rotation.y = Math.atan2(e.nx, e.nz);
  m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
}
// presklená stena pozdĺž hrany so zvislými stĺpmikmi (pasáž)
function shGlassWall(e, y0, y1, mod, mat) {
  const M = shopMats();
  const m = new THREE.Mesh(new THREE.BoxGeometry(e.L, y1 - y0, .16), mat || M.glass);
  m.position.set(e.mx + e.nx * .1, y0 + (y1 - y0) / 2, e.mz + e.nz * .1); m.rotation.y = Math.atan2(e.nx, e.nz);
  m.castShadow = true; m.receiveShadow = true; scene.add(m);
  for (let u = 0; u <= e.L + .1; u += mod) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(.12, y1 - y0, .26), M.post);
    p.position.set(e.a.x + e.ux * u + e.nx * .12, y0 + (y1 - y0) / 2, e.a.z + e.uz * u + e.nz * .12);
    p.rotation.y = Math.atan2(e.nx, e.nz); p.castShadow = true; scene.add(p);
  }
  return m;
}
// technológia na plochej streche (jednotky VZT, agregáty)
function shRoofGear(b, y, n) {
  const M = shopMats(), inn = insetPolygon(b.shopPts, 4.5); if (!inn || inn.length < 3) return;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of inn) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  let put = 0, t = 0;
  while (put < n && t++ < n * 60) {
    const x = x0 + Math.random() * (x1 - x0), z = z0 + Math.random() * (z1 - z0);
    if (!pointInPoly(x, z, inn)) continue;
    const w = 1.6 + Math.random() * 2.6, d = 1.4 + Math.random() * 2, h = .65 + Math.random() * .95;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), Math.random() < .35 ? M.metalDark : M.metal);
    m.position.set(x, y + h / 2, z); m.rotation.y = Math.random() * Math.PI;
    m.castShadow = true; m.receiveShadow = true; scene.add(m); put++;
  }
}
// hranol v súradniciach OBB budovy (u pozdĺž dlhej osi, v kolmo) s fasádou – vyšší kubus nad hmotou
function shTowerFacade(b, u0, u1, v0, v1, y0, y1, PX, draw) {
  const o = b.obb || footprintOBB(b.shopPts, Math.abs(polyArea(b.shopPts))); if (!o) return;
  const P = (u, v) => ({ x: o.cx + o.ux * u - o.uz * v, z: o.cz + o.uz * u + o.ux * v });
  const cs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  for (let i = 0; i < 4; i++) {
    const A = cs[i], B = cs[(i + 1) % 4];
    if (Math.hypot(B[0] - A[0], B[1] - A[1]) < 1) continue;
    facadeWall(P(A[0], A[1]), P(B[0], B[1]), y0, y1, PX, draw);   // poradí A→B: normála mieri z hranola von
  }
  flatRoof([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], y1 - .12, 0x4a4e54);
}

// =============================== Predajne Perec ===============================

// podľa fotky: tehlové prízemie s výkladmi a krámkami, biely pás s vývesami prevádzok,
// sklená mriežka (modrozelené, žlté a biele panely, v prostrom podlaží otvorené okná),
// tehlová atika a nápis PEREC; nárožia a piliere sú z tehly, zvyšok sklo
function buildPerec() {
  const b = SHOP.b.perec; if (!b) return;
  const M = shopMats(), y0 = b.shY0, yE = b.shYE, GF = y0 + 5.0, G0 = y0 + 6.0, G1 = y0 + 14.4;
  const pois = shopNearPois(b, 26);
  for (const e of b.shW) {
    const front = e === b.shF;
    facadeWall(e.a, e.c, y0, yE, SHOP_SPEC.perec.px, (g, W, H, sx, R, sy, L) => {
      const at = shMeter(g, R, sx, sy);
      facPlaster(g, W, H, '#efece3');                                       // biely rám mriežky
      const rows = 3, rh = (G1 - G0) / rows, bay = 1.45;
      for (let r = 0; r < rows; r++) {                                      // výplňové panely sklennej steny
        const ya = G0 + r * rh;
        for (let u = 0; u < L - .3; u += bay) {
          const w = Math.min(bay, L - u) - .2, q = Math.random();
          const col = q < .58 ? ['#2fa2b4', '#26909f', '#39aebc'][Math.floor(Math.random() * 3)]
            : q < .70 ? '#e8cf4a' : q < .82 ? '#dfe3e2' : '#1d6f80';
          at(u + .1, ya + .12, w, rh - .28, col);
          if (r === 1 && q < .58 && Math.random() < .3) at(u + .18, ya + rh * .55, w - .14, rh * .3, '#20343c');   // otvorené okno
          if (q < .58 && Math.random() < .45) facWinMark(g, (u + .18) * sx, R(ya + rh - .3), Math.max(2, (w - .16) * sx), Math.max(2, (rh - .5) * sy));
        }
      }
      brickFill(g, W, R, y0 + .55, GF, sx);                                 // tehlové prízemie
      brickFill(g, W, R, G1, yE, sx);                                       // tehlová atika
      shBrickClip(g, W, H, R, sx, G1, yE, 0, 1.15 * sx);                    // nárožné piliere
      shBrickClip(g, W, H, R, sx, G1, yE, W - 1.15 * sx, W);
      at(0, y0, L, .55, '#5c5f62');                                         // sokel
      at(0, GF, L, .95, '#f4f2ec');                                         // biely pás pod vývesy
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, R(GF + .05), W, 3);
      for (let u = 1.2; u < L - 2.2; u += 4.6) {                            // výklady a vchody
        const w = Math.min(4.6, L - u - 1.2) - .9; if (w < 1.2) continue;
        if (front && Math.abs(u - L * .45) < 2.6) { glassRect(g, u * sx, R(y0 + 3.6), w * sx, 2.7 * sy, '#3c3f42', 4); at(u, y0 + 3.6, w, .3, '#c8ccd0'); }
        else { glassRect(g, u * sx, R(y0 + 4.1), w * sx, 2.85 * sy, '#3c3f42', 3); at(u, y0 + 1.25, w, .22, 'rgba(240,238,230,.85)'); }
      }
      if (!front) return;                                                   // spodné vývesy len na priečelí
      const list = pois.filter(p => p.name);
      for (let i = 0; i < list.length && i < 7; i++) {
        const p = list[i], u = (p.x - e.a.x) * e.ux + (p.z - e.a.z) * e.uz;
        if (u < 1 || u > L - 1) continue;
        const w = Math.min(4.4, Math.max(2.2, p.name.length * .34));
        at(u - w / 2, GF + .16, w, .62, i % 2 ? '#eae7df' : '#f6f2ea');
        g.save(); g.fillStyle = '#8f2119'; g.textAlign = 'center'; g.textBaseline = 'middle';
        shFit(g, p.name, w * sx * .9, .44 * sy, '700'); g.fillText(p.name, u * sx, R(GF + .47), w * sx * .92); g.restore();
      }
    });
    if (front) {
      const gy = groundH(e.mx, e.mz);
      shEdgeBox(e, gy + 3.4, .3, 2.4, 1.3, M.concrete, .34);                // strieška nad vchodom
      for (let i = 0; i < 3; i++) shEdgeBox(e, gy - .3 + i * .17, .18, .55 + i * .5, .3 + i * .28, M.concrete, .3);
    }
  }
  flatRoof(b.shopPts, yE - .55, 0x4c5055);
  shRoofGear(b, yE - .55, 7);
  const f = b.shF, cw = 18, ch = 2.8;                                       // voľný nápis na streche
  const drawPerec = (g, W, H) => {
    g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    shFit(g, 'P E R E C', W * .94, H * .78, '900', 'Arial Black, Arial, sans-serif');
    g.fillStyle = 'rgba(80,80,80,.85)'; g.fillText('P E R E C', W / 2, H * .55, W * .95);
    g.fillStyle = '#f7f6f2'; g.fillText('P E R E C', W / 2, H * .5, W * .95);
  };
  // dve dosky chrbtami o sebe, aby bol nápis čitateľný z oboch strán; len lícom (FrontSide),
  // inak by sa cez priehľadné pozadie javilo zrkadlové písmo z druhej dosky
  shMount(shPlane(cw, ch, drawPerec, true, 44, true), f.mx + f.nx * 1.45, yE + .5 + ch / 2, f.mz + f.nz * 1.45, f.nx, f.nz).material.side = THREE.FrontSide;
  shMount(shPlane(cw, ch, drawPerec, true, 44, true), f.mx + f.nx * 1.35, yE + .5 + ch / 2, f.mz + f.nz * 1.35, -f.nx, -f.nz).material.side = THREE.FrontSide;
  for (const t of [-cw * .3, cw * .3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.16, .9, .16), shopMats().metalDark);
    leg.position.set(f.mx + f.nx * 1.4 - f.ux * t, yE + .05, f.mz + f.nz * 1.4 - f.uz * t);
    leg.castShadow = true; scene.add(leg);
  }
  for (const t of [-1, 1]) {                                                // dva anténne stožiare
    const a = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 6.5, 6), shopMats().metalDark);
    a.position.set(f.mx - f.ux * t * cw * .48, yE + 3.2, f.mz - f.uz * t * cw * .48); a.castShadow = true; scene.add(a);
  }
}

// =============================== Obchodný dom Pokrok ===============================

// ODHAD (fotku nemáme): nízka trojpodlažná predajňová bloka – granitový sokel, pasáž výkladov
// so vstupom a strieškou, dve poschodia s okenným pásom, rímsa a veľká tabuľa s názvom.
function buildPokrok() {
  const b = SHOP.b.pokrok; if (!b) return;
  const M = shopMats(), y0 = b.shY0, yE = b.shYE, GF = y0 + 4.3, P1 = y0 + 4.9, P2 = y0 + 6.9;
  const pois = shopNearPois(b, 22);
  for (const e of b.shW) {
    const front = e === b.shF, side = shopFrontSide(e);
    facadeWall(e.a, e.c, y0, yE, SHOP_SPEC.pokrok.px, (g, W, H, sx, R, sy, L) => {
      const at = shMeter(g, R, sx, sy);
      facPlaster(g, W, H, '#eae6dc'); namNoise(g, W, H, 90);
      at(0, y0, L, .8, '#8f8981');                                          // granitový sokel
      g.fillStyle = 'rgba(120,112,100,.45)';
      for (let y = .8; y < GF; y += .6) g.fillRect(0, R(y), W, 2);           // pásovanie sokla
      at(0, GF - .35, L, .35, '#d8d3c6');                                   // rímsa nad prízemím
      at(0, yE - 1.35, L, 1.35, '#e3ded2');                                 // vysoká atika s názvom
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, R(yE - 1.35), W, Math.max(2, .2 * sy));
      if (side) {
        for (let u = 1.0; u < L - 1.6; u += 3.4) {                          // výklady prízemia
          const w = Math.min(3.4, L - u - 1.0) - .7; if (w < 1) continue;
          const door = front && Math.abs(u - L * .5) < 2.0;
          glassRect(g, u * sx, R(GF - .45), w * sx, (GF - .45 - 1.1) * sy, '#4a4c50', door ? 2 : 3);
          if (door) at(u - .35, GF - .45, w + .7, .3, '#c9ccce');
        }
      } else for (let u = 1.6; u < L - 1.6; u += 4.2) at(u, y0 + 1.6, 2.0, 1.7, '#5b6670');
      for (const yB of [P1, P2]) for (let u = 1.6; u < L - 1.4; u += 3.4) {  // okná poschodí
        const w = Math.min(2.1, L - u - 1.2); if (w < 1) continue;
        namWin(g, u * sx, R(yB + 1.95), w * sx, 1.6 * sy, '#f4f1ea');
      }
      at(0, P1 - .34, L, .16, '#d5cfc2');
      if (!front) return;
      shFascia(g, R, sx, sy, L, yE - 1.2, 1.05, 'POKROK', '#f4f1e9', '#243447');   // názov v atike
      const list = pois.filter(p => p.name).slice(0, 6);
      for (let i = 0; i < list.length; i++) {
        const p = list[i], u = (p.x - e.a.x) * e.ux + (p.z - e.a.z) * e.uz; if (u < 1.5 || u > L - 1.5) continue;
        const w = Math.min(4.2, Math.max(2.2, p.name.length * .32));
        at(u - w / 2, GF - 1.2, w, .66, i % 2 ? '#c9ccd1' : '#d8a12a');      // malé vývesy nad výkladmi
      }
    });
    if (front) {
      const gy = groundH(e.mx, e.mz);
      shEdgeBox(e, gy + 3.3, .35, 2.6, 1.4, M.concrete, .4);                // strieška nad vchodom
      for (let i = 0; i < 3; i++) shEdgeBox(e, gy - .3 + i * .18, .19, .6 + i * .55, .35 + i * .3, M.granite, .36);
      for (const s of [-1, 1]) {                                            // krídla vstupu
        const q = new THREE.Mesh(new THREE.BoxGeometry(.5, 4.0, 1.1), M.granite);
        q.position.set(e.mx + e.nx * 1.0 - e.ux * s * 6.2, gy + 2, e.mz + e.nz * 1.0 - e.uz * s * 6.2);
        q.rotation.y = Math.atan2(e.nx, e.nz); q.castShadow = true; q.receiveShadow = true; scene.add(q);
      }
    }
  }
  flatRoof(b.shopPts, yE - .45, 0x4c5055);
  shRoofGear(b, yE - .45, 5);
}

// =============================== OC City Park ===============================

// retail park podľa fotky: tmavá hala zo sendvičových panelov, vysoká zasklená pasáž k parkovisku,
// tmavý pás s nápismi značiek popod strechou, pred vchodom stožiare a pri ceste pylón so menami
// obchodov. Na zadných stranách sú vrtné rampy; nápisy sú názvy prevádzok z OSM.
function buildCityPark() {
  const b = SHOP.b.citypark; if (!b) return;
  const M = shopMats(), y0 = b.shY0, yE = b.shYE, GL = yE - 2.7;
  const pois = shopNearPois(b, 10).filter(p => p.name && !/city park/i.test(p.name));
  for (const e of b.shW) {
    const front = shopFrontSide(e) && e.L > 9;
    facadeWall(e.a, e.c, y0, yE, SHOP_SPEC.citypark.px, (g, W, H, sx, R, sy, L) => {
      const at = shMeter(g, R, sx, sy);
      facPlaster(g, W, H, front ? '#3d4247' : '#474c51');
      g.fillStyle = 'rgba(255,255,255,.05)';
      for (let u = 0; u < L; u += 1.35) g.fillRect(u * sx, 0, Math.max(1, .1 * sx), H);   // škáry panelov
      at(0, y0, L, .7, '#2f3236');
      at(0, yE - 1.35, L, 1.35, '#25282b');                                 // tmavý pás so značkami
      at(0, yE - .25, L, .25, '#8d9298');                                   // okapnica
      if (front) {
        for (let u = 1.0; u < L - 1.5; u += 3.1) {                           // pasáž
          const w = Math.min(3.1, L - u - 1.0) - .5; if (w < 1) continue;
          glassRect(g, u * sx, R(GL), w * sx, (GL - y0 - 1.0) * sy, '#c9ccce', 2);
        }
        const list = pois.filter(p => p.name), mid = e === b.shF ? L / 2 : -99;
        for (let i = 0; i < list.length; i++) {
          const p = list[i], br = brandOf(p), w = Math.min(7.5, Math.max(3, br.text.length * .55));
          let u = (p.x - e.a.x) * e.ux + (p.z - e.a.z) * e.uz;
          if (u < 2 || u > L - 2) u = 3.5 + (i * 13.7) % Math.max(4, L - 7);
          if (Math.abs(u - mid) < 9) u = u < mid ? 2.5 + (i * 3.1) % 6 : L - 2.5 - (i * 3.1) % 6;   // stred nechaj na názov
          at(u - w / 2, yE - 1.25, w, 1.15, br.sign[0]);
          g.save(); g.fillStyle = br.sign[1]; g.textAlign = 'center'; g.textBaseline = 'middle';
          shFit(g, br.text, w * sx * .9, .86 * sy, '800'); g.fillText(br.text, u * sx, R(yE - .68), w * sx * .92); g.restore();
        }
        if (mid >= 0) shFascia(g, R, sx, sy, L, yE - 1.3, 1.25, b.name || 'CITY PARK', '#f6f5f1', null);
      } else {
        for (let u = 4; u < L - 3; u += 9.5) { at(u, y0 + .95, 3.6, 3.4, '#3a3d40'); at(u - .2, y0 + .95, 4.0, .18, '#8d9298'); }   // vrtné rampy
        for (let u = 3; u < L - 2; u += 12) at(u, yE - 4.2, 2.2, 1.0, '#6d7d88');
      }
    });
    if (front) {
      const gy = groundH(e.mx, e.mz);
      shGlassWall(e, gy + .15, GL + .1, 3.4, M.glassLight);
      shEdgeBox(e, GL + .25, .45, 2.4, 1.3, M.metalDark, .26);               // prelis nad vchodom
    }
  }
  flatRoof(b.shopPts, yE - .4, 0x3d4145);
  shRoofGear(b, yE - .4, 22);
  const f = b.shF;
  const gy = groundH(f.mx + f.nx * 12, f.mz + f.nz * 12);
  for (let i = 0; i < 5; i++) {                                              // stožiare pred vchodom
    const x = f.mx + f.nx * 12 - f.ux * (i - 2) * 4.2, z = f.mz + f.nz * 12 - f.uz * (i - 2) * 4.2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 7, 7), M.metal);
    pole.position.set(x, gy + 3.5, z); pole.castShadow = true; scene.add(pole);
    const fl = shPlane(1.5, 1.0, (g, W, H) => { g.fillStyle = '#dfe3e7'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(60,70,80,.35)'; g.fillRect(0, H * .42, W, H * .16); }, false, 40);
    shMount(fl, x - f.ux * .8, gy + 6.1, z - f.uz * .8, f.nx, f.nz);
  }
  // pylón so značkami (totem) stojí na parkovisku pred vchodom a tvári sa rovnakým smerom ako
  // priečelie, teda prichádzajúcemu od cesty. (Poloha odvodenej od najbližšej cesty nebola spoľahlivá –
  // pri takejto hale padne bod na opačnú stranu a pylón sa schová za strechu.)
  const px = f.mx + f.nx * 23, pz = f.mz + f.nz * 23, gy2 = groundH(px, pz);
  const post = new THREE.Mesh(new THREE.BoxGeometry(.5, 11.4, .5), M.concrete);
  post.position.set(px, gy2 + 5.7, pz); post.castShadow = true; post.receiveShadow = true; scene.add(post);
  const list = [{ name: b.name || 'CITY PARK' }].concat(pois.slice(0, 7));
  let y = gy2 + 1.8;
  for (const p of list) {
    const br = p.name === (b.name || 'CITY PARK') ? { text: p.name, sign: ['#f2f1ec', '#1f2833'] } : brandOf(p);
    // dosky na oboch stranách stožiara, aby boli čitateľné od parkoviska aj od hlavnej cesty;
    // len lícom (FrontSide), inak by sa zozadu javilo zrkadlové písmo
    for (const sm of [1, -1]) shMount(shBoard(br.text, 3.0, 1.25, br.sign[0], br.sign[1], 60), px + f.nx * .34 * sm, y + .62, pz + f.nz * .34 * sm, f.nx * sm, f.nz * sm).material.side = THREE.FrontSide;
    y += 1.35;
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 3.4, 6), M.metalDark);
  mast.position.set(px, y + 1.7, pz); mast.castShadow = true; scene.add(mast);
  SHOP.b.citypark.totem = { x: px, z: pz, y: gy2 };                                      // pre testovacie snímky
}

// =============================== Lidl a Billa ===============================

// typická predajňová hala: svetlý sendvičový obklad, farebný pás a nápis značky popod strechou,
// zasklený vstup so strieškou k parkovisku, bočné steny s vysokými oknami a vrtnými rampami
function buildMarketHall(key) {
  const b = SHOP.b[key]; if (!b) return;
  const M = shopMats(), S = SHOP_SPEC[key], y0 = b.shY0, yE = b.shYE;
  const br = brandOf(b.shop || { name: key === 'lidl' ? 'Lidl' : 'Billa' });
  const wallCol = '#' + br.wall.toString(16).padStart(6, '0'), bandCol = '#' + br.band.toString(16).padStart(6, '0');
  for (const e of b.shW) {
    const front = e === b.shF, gable = e.L < 24;
    facadeWall(e.a, e.c, y0, yE, S.px, (g, W, H, sx, R, sy, L) => {
      const at = shMeter(g, R, sx, sy);
      facPlaster(g, W, H, wallCol);
      g.fillStyle = 'rgba(0,0,0,.07)';
      for (let u = 0; u < L; u += 1.35) g.fillRect(u * sx, 0, Math.max(1, .09 * sx), H);   // škáry panelov
      at(0, y0, L, .6, '#9c9891');
      at(0, yE - 1.6, L, 1.6, bandCol);
      at(0, yE - .22, L, .22, '#e7e5df');
      if (front) shFascia(g, R, sx, sy, L, yE - 1.45, 1.2, br.text, br.sign[1], br.sign[0]);   // nápis značky v páse
      if (front) {
        for (let u = 2.2; u < L - 2.2; u += 2.7) { const w = Math.min(2.7, L - u - 2.2) - .5; if (w < .8) continue; glassRect(g, u * sx, R(yE - 3.4), w * sx, 1.9 * sy, '#b9bec2', 2); }
        const gw = Math.min(9, L * .45);
        glassRect(g, (L - gw) / 2 * sx, R(y0 + 3.6), gw * sx, (3.6 - .6) * sy, '#b9bec2', Math.max(3, Math.round(gw / 1.8)));
      } else {
        for (let u = 2.5; u < L - 2; u += gable ? 5 : 7.5) at(u, yE - 3.3, gable ? 2.2 : 3.4, 1.1, '#7b8891');
        if (!gable) for (let u = 3; u < L - 3; u += 10) { at(u, y0 + .6, 3.4, 3.2, '#8e9297'); at(u - .2, y0 + .6, 3.8, .16, '#c6cacd'); }
      }
    });
    if (front) {
      const gy = groundH(e.mx, e.mz);
      shEdgeBox(e, gy + 3.2, .3, 2.2, 1.2, M.concrete, .34);                 // strieška nad vchodom
      for (let i = 0; i < 2; i++) shEdgeBox(e, gy - .28 + i * .18, .19, .55 + i * .5, .3 + i * .28, M.concrete, .3);
    }
  }
  flatRoof(b.shopPts, yE - .35, 0x464a4f);
  shRoofGear(b, yE - .35, 8);
}

// =============================== Mestské kultúrne stredisko (CK Junior) ===============================

// ODHAD (fotku nemáme): bloková dispozícia z LLS – svetlá omietka, prízemie s vysokými oknami a
// vstupom so strieškou do vnútorného nádvoria, nad východným krídlom vyšší kubus (22 m = najvyšší
// bod budovy z DMR; kde presne stoja, sme z dát nezistili).
// Nápis: názov budovy z OSM.
function buildJunior() {
  const b = SHOP.b.junior; if (!b) return;
  const M = shopMats(), y0 = b.shY0, yE = b.shYE, GF = y0 + 4.6;
  for (const e of b.shW) {
    const front = e === b.shF, side = shopFrontSide(e);
    facadeWall(e.a, e.c, y0, yE, SHOP_SPEC.junior.px, (g, W, H, sx, R, sy, L) => {
      const at = shMeter(g, R, sx, sy);
      facPlaster(g, W, H, '#e7e0d2'); namNoise(g, W, H, 80);
      at(0, y0, L, .75, '#8d8781');
      at(0, GF - .4, L, .4, '#d9d2c2');
      at(0, yE - .85, L, .85, '#ddd6c6');
      for (let u = 0; u < L; u += 6.2) at(u, GF - .4, .55, yE - GF + .4, '#efe9dc');   // piliere
      for (let yB = GF; yB + 2.5 < yE - .8; yB += 2.9) for (let u = 1.5; u < L - 1.4; u += 3.1) {   // podlažia podľa výšky atiky
        const w = Math.min(1.7, L - u - 1.2); if (w < .8) continue;
        namWin(g, u * sx, R(yB + 2.25), w * sx, 2.05 * sy, '#f4f1ea');
      }
      if (side) for (let u = 1.5; u < L - 1.6; u += 4.3) {
        const w = Math.min(2.9, L - u - 1.2); if (w < 1.2) continue;
        glassRect(g, u * sx, R(GF - .5), w * sx, (GF - 1.7) * sy, '#4c4f53', 2);
      } else for (let u = 2.2; u < L - 1.6; u += 4.3) at(u, y0 + 1.5, 1.7, 2.0, '#5d6873');
      if (front) shFascia(g, R, sx, sy, L, yE - 2.75, 1.5, b.name || 'DOM KULTÚRY', '#f4eee1', '#3f3c34');
    });
    if (front) {
      const gy = groundH(e.mx, e.mz);
      shEdgeBox(e, gy + 3.9, .4, 3.0, 1.6, M.concrete, .3);                  // strieška hlavného vchodu
      for (let i = 0; i < 4; i++) shEdgeBox(e, gy - .35 + i * .19, .2, .8 + i * .6, .4 + i * .32, M.granite, .34);
    }
  }
  flatRoof(b.shopPts, yE - .5, 0x4d5157);
  shRoofGear(b, yE - .5, 9);
  // vyšší kubus nad východným krídlom (súradnice v rámi OBB z pôdorysu LLS)
  const yT2 = b.shG0 + (SHOP_SPEC.junior.tower || 22);
  shTowerFacade(b, 29, 41.5, -38, 0, yE - .5, yT2, 13, (g, W, H, sx, R, sy, L) => {
    const at = shMeter(g, R, sx, sy);
    facPlaster(g, W, H, '#e7e0d2'); namNoise(g, W, H, 110);
    at(0, yE - .5, L, .35, '#d9d2c2'); at(0, yT2 - .5, L, .5, '#d9d2c2');
    for (let u = 1.2; u < L - 1; u += 2.6) at(u, yE + 1.4, 1.1, yT2 - yE - 2.8, '#8fa0ad');   // zvislé pásy okien
  });
}

// =============================== Hotely Atóm a Rozkvet ===============================

// ODHAD (fotku nemáme): dobová turistická budova – omietkové pásy s oknami miestností (krátke
// rozstupy, lebo krídla sú úzke a izby sú na obe strany chodby), prízemie s lobby, vstup
// so strieškou a tabuľou s názvom hotela.
function buildHotel(key) {
  const b = SHOP.b[key]; if (!b) return;
  const M = shopMats(), S = SHOP_SPEC[key], y0 = b.shY0, yE = b.shYE;
  const gf = key === 'atom' ? 4.0 : 3.6;
  const n = Math.max(2, Math.round((yE - .7 - (y0 + gf)) / (key === 'atom' ? 2.9 : 2.7))), up = (yE - .7 - (y0 + gf)) / n;
  const sign = key === 'atom' ? 'ATÓM' : 'ROZKVET', wall = key === 'atom' ? '#ddd8cc' : '#e4dfd2';
  for (const e of b.shW) {
    const front = e === b.shF, side = shopFrontSide(e);
    facadeWall(e.a, e.c, y0, yE, S.px, (g, W, H, sx, R, sy, L) => {
      const at = shMeter(g, R, sx, sy);
      facPlaster(g, W, H, wall); namNoise(g, W, H, 90);
      at(0, y0, L, .8, '#8d8781');                                          // sokel
      at(0, y0 + gf - .3, L, .3, '#cec8ba');
      at(0, yE - 1.0, L, 1.0, '#d3ccbd');                                    // atika s názvom hotela
      for (let f = 0; f < n; f++) {
        const yB = y0 + gf + f * up;
        for (let u = 1.3; u < L - 1.1; u += 1.9) {
          const w = Math.min(1.15, L - u - 1.0); if (w < .5) continue;
          namWin(g, u * sx, R(yB + 2.15), w * sx, 1.6 * sy, '#efece4');
        }
        at(0, yB + up - .26, L, .12, 'rgba(120,110,92,.22)');
      }
      if (side) for (let u = 1.4; u < L - 1.6; u += 3.2) {
        const w = Math.min(2.3, L - u - 1.2); if (w < 1) continue;
        glassRect(g, u * sx, R(y0 + gf - .5), w * sx, (gf - 1.7) * sy, '#4d5157', 2);
      } else for (let u = 2.0; u < L - 1.4; u += 3.4) at(u, y0 + 1.4, 1.5, 1.8, '#5f6a74');
      if (front) shFascia(g, R, sx, sy, L, yE - .92, .84, sign, '#f4f1e9', key === 'atom' ? '#2b3a4a' : '#5c2f26');
    });
    if (front) {
      const gy = groundH(e.mx, e.mz);
      shEdgeBox(e, gy + 3.4, .35, 2.6, 1.5, M.concrete, .26);               // strieška vchodu
      for (let i = 0; i < 3; i++) shEdgeBox(e, gy - .3 + i * .18, .19, .6 + i * .5, .35 + i * .28, M.granite, .26);
    }
  }
  flatRoof(b.shopPts, yE - .4, 0x4d5157);
  shRoofGear(b, yE - .4, key === 'atom' ? 9 : 5);
}

// =============================== spúšťač ===============================

function buildShops() {
  buildPerec(); buildPokrok(); buildCityPark();
  buildMarketHall('lidl'); buildMarketHall('billa'); buildMarketHall('billa2');
  buildJunior(); buildHotel('atom'); buildHotel('rozkvet');
  console.log('Obchody, OC a hotely: ' + Object.keys(SHOP.b).length + ' stavieb (Perec, Pokrok, City Park, Lidl, 2× Billa, MKS, Atóm, Rozkvet)');
}
