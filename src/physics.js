'use strict';
// Levice 3D – fyzika auta a kolízie
/* ---------------- 6. fyzika a kolízie ---------------- */
const CAR_STEER_ALAT = 35;   // m/s² – najväčšie bočné zrýchlenie zo zatáčania (~2,9 g, arkádovo)
const car = { x: 0, z: 0, h: 0, vx: 0, vz: 0, y: 0, bridge: null, steer: 0, fwd: 0, yaw: 0, acc: 0 };
const PHYS_BANK_SLOPE = .1;  // najväčší účinný sklon pri výjazde z vody a z koryta
const NITRO = { tank: 1, locked: false, active: false, dur: 2, recharge: 10, boost: 4.5 };
let offRoad = false, curRoad = null;
// auto na koľaji (do 3 m od osi) – koľaj vedie cez vodu po moste, aj keď ho OSM nemá označený
function onRailTrack(x, z) {
  if (!WORLD.railGrid) {
    const G = makeGrid(40); for (const r of WORLD.rails) for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 20));
      const sg = { ax: a.x, az: a.z, bx: b.x, bz: b.z }; for (let k = 0; k <= n; k++) G.add(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n, sg);
    } WORLD.railGrid = G;
  }
  for (const sg of WORLD.railGrid.query(x, z, [])) if (pointSegDist(x, z, sg.ax, sg.az, sg.bx, sg.bz) < 3) return true;
  return false;
}
function nearestRoad(x, z) {
  const out = []; WORLD.roadGrid.query(x, z, out);
  let best = null;
  for (const s of out) {
    const c = segClosest(x, z, s.ax, s.az, s.bx, s.bz);
    if (!best || c.d < best.d) best = { ...c, seg: s };
  }
  return best;
}
// najbližší cestný úsek mosta / nájazdu vo výške h (±1,5 m): { s, d, ox, oz } – d a (ox, oz) = kolmá odchýlka od osi úseku
function bridgeNearestSeg(x, z, h) {
  let best = null;
  for (const s of WORLD.bridgeGrid.query(x, z, [])) {
    if (s.rail) continue;
    const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L2));
    if (Math.abs(s.ha + (s.hb - s.ha) * t - h) > 1.5) continue;
    const L = Math.sqrt(L2), nx = -dz / L, nz = dx / L, o = (x - s.ax) * nx + (z - s.az) * nz;   // len kolmá odchýlka – za koncom úseku auto nevracia späť
    const d = Math.hypot(x - s.ax - dx * t, z - s.az - dz * t);
    if (!best || d < best.dd) best = { s, d: Math.abs(o), ox: nx * o, oz: nz * o, dd: d };
  }
  return best;
}
function physics(dt) {
  const up = keys['ArrowUp'] || keys['KeyW'] || TOUCH.up, down = keys['ArrowDown'] || keys['KeyS'] || TOUCH.down;
  const left = keys['ArrowLeft'] || keys['KeyA'], right = keys['ArrowRight'] || keys['KeyD'];
  const hb = keys['Space'] || keys['KeyB'];

  const nr = nearestRoad(car.x, car.z); curRoad = nr;
  offRoad = !nr || nr.d > (nr.seg ? nr.seg.hw : 3) + 1.4;
  const onR = !offRoad;

  let dx = Math.cos(car.h), dz = Math.sin(car.h);      // dopredu (+x smer)
  let rx = -dz, ry = dx;                                 // vpravo
  let f = car.vx * dx + car.vz * dz, l = car.vx * rx + car.vz * ry;
  // svah: zložka tiaže v smere jazdy (do kopca brzdí, z kopca zrýchľuje)
  let slope = (carSurfH(car.x + dx * 1.3, car.z + dz * 1.3, car.y) - carSurfH(car.x - dx * 1.3, car.z - dz * 1.3, car.y)) / 2.6;   // aj rampa kamióna (trucks.js)
  // breh potoka (1 : 1,4 aj strmší) by auto bez rozbehu nevyšlo – pôsobil ako neviditeľný múr
  if (slope > PHYS_BANK_SLOPE && typeof waterChannelAt === 'function' && (car.wDepth > .03 || [1.3, 0, -1.3].some(o => waterChannelAt(car.x + dx * o, car.z + dz * o, true)))) slope = PHYS_BANK_SLOPE;
  f -= 9.81 * slope * dt;

  // jazdný model z testovacej plochy (arkádový bicyklový model): výkon klesá s rýchlosťou až po maximálku
  const CP = CAR.phys || CAR_MODELS.p307, gK = onR ? 0 : (CP.grassK ?? 1), grass = 1 - .25 * gK;   // gK: ako veľmi brzdí tráva (kombajn takmer vôbec – cars.js)
  // prestrelené pneumatiky (guľomet vrtuľníka, helicopter.js): nižšia maximálka, ťahá na stranu defektu, menšia priľnavosť
  const FL = car.flat || PHYS_NO_FLAT, nFlat = FL[0] + FL[1] + FL[2] + FL[3], pK = prvK(), vK = PHYS_FLAT_VK[nFlat];   // všetky 4 na diskoch: ~10 km/h (znehybnené)
  physFlatRepair(dt, nFlat);
  const G = zimGrip(onR);   // v zime sneh a poľadovica (winter.js)
  let acc = 0, braking = false;   // pK = pervitín (pervitin.js): dvojnásobný výkon, s polovičným odporom vyjde presne dvojnásobná maximálka
  if (up) acc += f >= -.5 ? (CP.power * vK * (1 - Math.max(0, f) / (CP.maxSpeed * vK * pK)) + .4) * pK * grass : 9 * G.brake;          // z cúvania najprv zabrzdí
  if (down) { if (f > .5) { acc -= 9.5 * G.brake; braking = true; } else if (f > -9) acc -= 3; }                   // brzda, potom cúvanie
  if (up && f >= -.5) acc = Math.min(acc, G.acc);   // na snehu sa kolesá pretáčajú
  // nitro (ľavý Shift): nádrž vydrží 2 s, z prázdnej sa 10 s dobíja (počas toho sa nedá použiť)
  NITRO.active = !!keys['ShiftLeft'] && !NITRO.locked && NITRO.tank > 0 && f > -.5;
  if (NITRO.active) {
    NITRO.tank = Math.max(0, NITRO.tank - dt / NITRO.dur); acc += CP.nitro * grass;
    if (NITRO.tank <= 0) { NITRO.locked = true; showMsg('Nitro minuté – dobíja sa 10 s', 1500); }
  }
  else {
    NITRO.tank = Math.min(1, NITRO.tank + dt / NITRO.recharge);
    if (NITRO.locked && NITRO.tank >= 1) { NITRO.locked = false; showMsg(IS_TOUCH ? 'Nitro pripravené' : 'Nitro pripravené (ľavý Shift)', 1300); }
  }
  if (hb) { acc -= Math.sign(f) * Math.min(Math.abs(f) / dt, 5 * G.brake); braking = true; }                    // ručná brzda
  // odpory: vzduch (∝ v²), dobeh pri pustenom plyne, tráva
  // odpor vzduchu podľa auta: rovnováha s výkonom pri ~97 % maximálky (BMW ~297 km/h, Peugeot ~182 km/h)
  const drag = CP.drag || (CP.drag = (CP.power * .03 + .4) / ((CP.maxSpeed * .97) ** 2));
  acc -= drag / (vK * vK * pK) * f * Math.abs(f) + (up || down ? 0 : Math.sign(f) * Math.min(Math.abs(f) / dt, .6)) + Math.sign(f) * Math.min(Math.abs(f) / dt, (1.2 + .03 * Math.abs(f)) * gK);   // tráva: ~70 km/h
  f += acc * dt;
  // volant: plynulé natáčanie, v rýchlosti menší uhol; zatáčanie podľa rázvoru (v·tan δ / L)
  const steerIn = (left || right) ? (right ? 1 : 0) - (left ? 1 : 0) : TOUCH.steer;   // joystick: plynulé riadenie
  // v rýchlosti obmedzí uhol tak, aby bočné zrýchlenie neprekročilo CAR_STEER_ALAT (inak pri 100 km/h ~5 g – auto bolo nervózne);
  // ručná brzda povolí viac (drift), volant sa v rýchlosti natáča pomalšie
  const sv = Math.abs(f), wbL = CAR.wb || 2.7;
  let steerMax = .58 * (1 - Math.min(.72, sv / 45));
  if (sv > 1) steerMax = Math.min(steerMax, Math.atan(G.alat * (hb ? 1.8 : 1) * wbL / (sv * sv)));
  car.steer += (steerIn * steerMax - car.steer) * Math.min(1, dt * (steerIn ? 5 / (1 + sv / 60) : 7));
  // bočný šmyk tlmí priľnavosť pneumatík (ručná brzda = drift, na tráve menej)
  l *= Math.exp(-(hb ? 1.6 * Math.sqrt(G.side) : (9 - 5 * gK) * (1 - .13 * nFlat) * G.side) * dt);   // na tráve menšia priľnavosť (kombajn ju má skoro ako na ceste)
  // defekt ťahá auto na svoju stranu (predné viac) a kolíše; ľavá strana = záporný uhol
  const pull = nFlat ? ((FL[1] - FL[0]) + .55 * (FL[3] - FL[2])) * .09 * Math.min(1, Math.abs(f) / 12) * Math.sign(f) + Math.sin(performance.now() * .011) * .025 * nFlat * Math.min(1, Math.abs(f) / 15) : 0;
  const yaw = f * Math.tan(car.steer) / (CAR.wb || 2.7) * (hb ? 1.25 : 1) + pull;
  car.h += yaw * dt;
  // rýchlosť ostáva v pôvodnom smere – auto sa za natočením „dotiahne" priľnavosťou (prirodzený šmyk)
  dmgOwn(dx * f + rx * l - car.vx, dz * f + ry * l - car.vz);   // zmena od motora a pneumatík nie je náraz (damage.js)
  car.vx = dx * f + rx * l; car.vz = dz * f + ry * l;
  car.x += car.vx * dt; car.z += car.vz * dt;
  car.fwd = f; car.yaw = yaw; car.acc = acc; car.braking = braking; car.hb = hb;
  dx = Math.cos(car.h); dz = Math.sin(car.h); rx = -dz; ry = dx;

  // stopy pneumatík (drift)
  const sp = Math.hypot(car.vx, car.vz);
  if ((hb && sp > 5) || Math.abs(l) > 4) {
    for (const s of [-1, 1]) {
      const sx = car.x - dx * 1.35 + rx * s * .8, sz = car.z - dz * 1.35 + ry * s * .8;
      SKIDS.push({ x: sx, z: sz, y: xcH(sx, sz) + stKerbAt(sx, sz, .2).h, a: .3 });
      if (SKIDS.length > MAX_SKIDS) SKIDS.shift();
    }
  }

  physWorld(dt, onR);
}
// okolie vozidla po posune: zábradlie mostov, prekážky, voda, hranica mapy (aj pre vozidlá s vlastnou fyzikou – BMX, BVP)
function physWorld(dt, onR) {
  // most: zábradlie drží auto na mostovke (okrem koncov), pod mostom sa jazdí normálne
  const sb = surfaceH(car.x, car.z, car.y);
  car.bridge = sb.seg && !sb.seg.ramp ? sb.seg.B : null;
  // drží aj na nájazde a pri koncoch mosta, ak je terén vedľa vozovky o viac ako 1 m nižšie (múrik nájazdu – inak auto spadlo dolu);
  // kde sa pri konci mosta pripája cesta v úrovni terénu, ostáva voľný prejazd
  const railY = car.y - sb.h, railHit = !car.air || (railY < .9 && railY > -.5);   // parapet má 1 m – skok ponad most ani let popod okraj mostovky nezastaví neviditeľná stena
  const bc = sb.seg && !sb.seg.rail && railHit ? bridgeNearestSeg(car.x, car.z, sb.h) : null;   // najbližší úsek (v oblúku nájazdu nie susedný)
  if (bc && bc.d > 1e-6) {
    const lim = bc.s.hw + 1.35 - .95;
    const atEnd = bc.s.ramp || bc.s.B.ends.some(e => Math.hypot(car.x - e.x, car.z - e.z) <= 4);
    const drop = () => { const k = (bc.s.hw + 1.8) / bc.d; return sb.h - groundH(car.x - bc.ox + bc.ox * k, car.z - bc.oz + bc.oz * k) > 1; };
    if (bc.d > lim && (!atEnd || drop()) && !surfPadAt(car.x, car.z)) {   // na plac pri moste (SURF_PADS) sa dá zísť – zábradlie tam nie je
      const nx = bc.ox / bc.d, nz = bc.oz / bc.d, push = bc.d - lim; car.x -= nx * push; car.z -= nz * push;
      const vn = car.vx * nx + car.vz * nz; if (vn > 0) { const k = physWallK(vn); car.vx -= vn * k * nx; car.vz -= vn * k * nz; }
    }
  }
  // zrážky s budovami: dlhé vozidlá (autobus, kamión, kombajn) sa skúšajú vo viacerých kruhoch pozdĺž osi (CAR.colOffs, cars.js)
  physStaticCollide(physBldCollide);
  physStaticCollide(physNpcCollide);                         // NPC vozidlá – dlhé vozidlo vo viacerých kruhoch pozdĺž osi
  mpCollide();                                              // ostatní hráči online (mp-hit.js)
  physStaticCollide(physTreeCollide);                       // stromy (kmeň = kruh)
  physStaticCollide(fntCollide);                            // fontána v Tlmačoch – kruhový obruč (fountain.js)
  if (typeof waterCarTick === 'function' && !(CAR.phys && CAR.phys.amph)) { const wx = car.vx, wz = car.vz; waterCarTick(dt); dmgOwn(car.vx - wx, car.vz - wz); }   // voda: odpor podľa hĺbky, špliechanie (water.js)
  // rieka / voda
  const waterSys = typeof WATER !== 'undefined' && WATER.recs.length > 0;   // hladiny z water.js: do rieky sa dá vojsť (hlboká voda auto utopí), múr len bez nich
  if (!waterSys && !onR && !car.bridge && !sb.pad && !onRailTrack(car.x, car.z)) for (const s of WORLD.riverGrid ? WORLD.riverGrid.query(car.x, car.z, []) : WORLD.riverSegs) {   // na moste ani na koľaji (železničný most) voda neprekáža
    const c = segClosest(car.x, car.z, s.ax, s.az, s.bx, s.bz);
    if (c.d < s.hw + 1.2) {
      let nx = car.x - c.x, nz = car.z - c.z; const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
      car.x = c.x + nx * (s.hw + 1.2); car.z = c.z + nz * (s.hw + 1.2);
      const vn = car.vx * nx + car.vz * nz;
      if (vn < 0) { const k = physWallK(vn); car.vx -= vn * k * nx; car.vz -= vn * k * nz; }
    }
  }
  physBorder();
}
// hranica mapy (polygón): mäkko späť dovnútra – autá, peší hráč aj vrtuľník
function physBorder() {
  const BP = WORLD.bounds;
  if (BP && !pointInPoly(car.x, car.z, BP)) {
    let best = null; for (let i = 0; i < BP.length; i++) { const a = BP[i], b = BP[(i + 1) % BP.length], q = segClosest(car.x, car.z, a.x, a.z, b.x, b.z); if (!best || q.d < best.d) best = q; }
    const nx = best.x - car.x, nz = best.z - car.z, L = Math.hypot(nx, nz) || 1;
    car.edge = true;   // neviditeľná hranica nie je náraz (damage.js)
    car.x += nx / L * Math.min(L + .3, .4 + L * .2); car.z += nz / L * Math.min(L + .3, .4 + L * .2);
    const vn = -(car.vx * nx + car.vz * nz) / L; if (vn > 0) { car.vx += nx / L * vn * 1.02; car.vz += nz / L * vn * 1.02; }
    if (!physics.edgeMsg || performance.now() - physics.edgeMsg > 3000) { physics.edgeMsg = performance.now(); showMsg('Koniec mapy – ďalej sa nedá', 2200); }
  }
  // hranice sveta
  const M = 20;
  if (car.x < WORLD.minX + M || car.x > WORLD.maxX - M || car.z < WORLD.minZ + M || car.z > WORLD.maxZ - M) car.edge = true;
  if (car.x < WORLD.minX + M) { car.x = WORLD.minX + M; car.vx = Math.abs(car.vx) * .03; }
  if (car.x > WORLD.maxX - M) { car.x = WORLD.maxX - M; car.vx = -Math.abs(car.vx) * .03; }
  if (car.z < WORLD.minZ + M) { car.z = WORLD.minZ + M; car.vz = Math.abs(car.vz) * .03; }
  if (car.z > WORLD.maxZ - M) { car.z = WORLD.maxZ - M; car.vz = -Math.abs(car.vz) * .03; }
}

// statické prekážky pre každý kruh vozidla: poloha auta sa dočasne posunie do stredu kruhu, odtlačenie platí pre celé vozidlo
function physStaticCollide(fn){
  const offs = CAR.colOffs || [0], R = CAR.colR || 1.35, dx = Math.cos(car.h), dz = Math.sin(car.h);
  for (const o of offs) { const vx = car.vx, vz = car.vz; car.x += dx * o; car.z += dz * o; fn(R); car.x -= dx * o; car.z -= dz * o; if (car.vx !== vx || car.vz !== vz) DMG.off = o; }
}
// zrážky s budovami (kruh s polomerom R vs polygón)
function physBldCollide(R) {
  const out = []; WORLD.bldGrid.query(car.x, car.z, out);
  for (const b of out) {
    if (Math.hypot(b.cx - car.x, b.cz - car.z) > b.rad + 2) continue;
    if (b.canopy || b.ghost) continue;                        // prístrešok / lávka / vynechaná budova pod mostom
    if (b.bites && rubTunnel(b, R)) continue;                 // diera po náraze BVP (ruins.js)
    if (b.heliPark && !HELI.parked) continue;                 // Mi-8 na heliporte – prekážka, len kým tam stojí
    if (b.l39Park && L39.state!=='parked') continue;           // L-39 na ploche – prekážka, len kým na nej stojí
    if (b.jetPark && !JET.parkedMig) continue;                // MiG na stojane – prekážka, len kým na ňom skutočne stojí
    if (b.knock && (b.knock.fallen || b.knock._fallDir)) continue;                  // zrazená lampa / tabuľa leží
    if (b.knock && car.y - groundH(b.cx, b.cz) > 3) continue;                       // lampa / tabuľa pod mostom, auto ide po mostovke nad ňou
    if (b.type === 'pier' && car.bridge) continue;              // pilier mosta – len pre autá pod mostom
    if (b.yT !== undefined && b.yT < car.y + .2) continue;           // strecha budovy je pod autom (auto ide po moste nad ňou)
    if (b.yB !== undefined && b.yB > car.y + 2) continue;            // prekážka vo výške nad hlavou (múriky schodiska Šiklóša nad oblúkom)
    if (b.carOnly && (FOOT.on || CAR.light)) continue;                              // len pre vozidlá (vstup na schody)
    if (b.passages) {                                          // prejazd budovou: auto drží v tuneli
      let inP = false;
      for (const q of b.passages) {
        const L = Math.hypot(q.bx - q.ax, q.bz - q.az) || 1, ux = (q.bx - q.ax) / L, uz = (q.bz - q.az) / L;
        const t = (car.x - q.ax) * ux + (car.z - q.az) * uz, o = -(car.x - q.ax) * uz + (car.z - q.az) * ux;
        if (t > -1.5 && t < L + 1.5 && Math.abs(o) < q.hw + .4) {
          inP = true; const lim = Math.max(.2, q.hw - .95);
          if (t > 0 && t < L && Math.abs(o) > lim) {
            const sh = Math.sign(o) * (Math.abs(o) - lim); car.x += uz * sh; car.z -= ux * sh;
            const vn = -car.vx * uz + car.vz * ux; if (vn * Math.sign(o) > 0) { car.vx += uz * vn; car.vz -= ux * vn; }
          }
        }
      }
      if (inP) continue;
    }
    // najbližší bod na polygónovom obvode
    let md = 1e9, mx = 0, mz = 0;
    for (let i = 0; i < b.pts.length; i++) {
      const a = b.pts[i], c = b.pts[(i + 1) % b.pts.length];
      const q = segClosest(car.x, car.z, a.x, a.z, c.x, c.z);
      if (q.d < md) { md = q.d; mx = q.x; mz = q.z; }
    }
    const inside = pointInPoly(car.x, car.z, b.pts);
    if ((inside || md < R) && b.knock && (b.knock._kn || b.knock.F) && knockHit(b.knock, b.knockKind, b.cx, b.cz)) continue;   // zrazená lampa / tabuľa (knock.js)
    if ((inside || md < R) && b.tpl && tplRam(b)) continue;   // totem alebo stožiar sa zvalí (topple.js)
    if (inside || md < R) {
      let nx = car.x - mx, nz = car.z - mz; const L = Math.hypot(nx, nz);
      if (L > 1e-6) { nx /= L; nz /= L; } else { nx = 0; nz = 1; }
      if (inside) { nx = -nx; nz = -nz; car.x = mx + nx * R; car.z = mz + nz * R; }
      else { const push = R - md; car.x += nx * push; car.z += nz * push; }
      const vn = car.vx * nx + car.vz * nz;
      if (vn < 0 && rubRam(b, -vn, R)) continue;               // BVP vylomilo kus budovy (ruins.js)
      if (vn < 0) { const k = physWallK(vn); car.vx -= vn * k * nx; car.vz -= vn * k * nz; }
      if (b.pump && vn < 0) fuelPumpHit(b, -vn);               // tankovací stojan vybuchne (fuel.js)
    }
  }
}
function physTreeCollide(cR) {
  if (WORLD.treeGrid) {
    const tr = []; WORLD.treeGrid.query(car.x, car.z, tr);
    for (const t of tr) {
      if (t.fallen || t._fallDir) continue;                     // zrazený strom leží
      if (car.y - groundH(t.x, t.z) > 2.5) continue;             // auto na moste (alebo vo vzduchu) nad kmeňom – strom pod nadjazdom
      let nx = car.x - t.x, nz = car.z - t.z; const d = Math.hypot(nx, nz), Rt = cR + t.r;
      if (d < Rt && d > 1e-6 && t._kn && knockHit(t, 'tree', t.x, t.z)) continue;   // strom spadne (knock.js)
      if (d < Rt && d > 1e-6) {
        nx /= d; nz /= d; car.x = t.x + nx * Rt; car.z = t.z + nz * Rt;
        const vn = car.vx * nx + car.vz * nz; if (vn < 0) { const k = physWallK(vn); car.vx -= vn * k * nx; car.vz -= vn * k * nz; }
      }
    }
  }
}
function physNpcCollide() {
  trafficCollide();                                          // NPC autá
  farmCollide();                                             // kombajn, traktory a vlečky
  truckCollide();                                            // kamióny s návesom (trucks.js)
  busCollide();                                              // autobusy Arriva
}
// hmotnosť hráčovho vozidla (auto = 1; kombajn, kamión, autobus ťažšie – cars.js mass) a odraz od NPC strojov,
// ktoré idú po pevnej trase: ťažké vozidlo sa neodrazí, stratí len zložku rýchlosti smerom do prekážky
const PHYS_NO_FLAT = [0, 0, 0, 0], PHYS_FLAT_VK = [1, .8, .6, .4, .055];
// výmena prestrelených pneumatík: mimo naháňačky stačí 4 s stáť
function physFlatRepair(dt, n) {
  if (!n || (typeof POLICE !== 'undefined' && POLICE.on) || (typeof HELI !== 'undefined' && HELI.on) || Math.hypot(car.vx, car.vz) > .5) { physFlatRepair.t = 0; return; }
  if ((physFlatRepair.t = (physFlatRepair.t || 0) + dt) > 4) { car.flat = [0, 0, 0, 0]; physFlatRepair.t = 0; showMsg('Pneumatiky vymenené', 1500); }
}
function physPlayerMass() { const CP = CAR.phys; return (CP && CP.mass) || 1; }
function physBounce(k) { if (physPlayerMass() > 1.5) return 1; DMG.wall = 1.3; return 1 + (k - 1) * .2; }
// náraz do pevnej prekážky: vn = rýchlosť kolmo do nej (záporná). Plechy náraz pohltia, auto pri nej zastane a cukne najviac 0,5 m/s späť – nesmie sa odraziť.
// DMG.wall: poškodenie a pády BMX boli ladené na skok rýchlosti s odrazom (1,5 × vn), preto si ho o tento rozdiel zväčšia.
function physWallK(vn) { DMG.wall = 1.4; return 1 + Math.min(.08, .5 / Math.max(.1, Math.abs(vn))); }
