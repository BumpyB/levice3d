# Levice 3D – poznámky pre pokračovanie

Celá hra je jeden súbor `levice-3d.html` (~7 MB), funguje offline (nič sa nesťahuje). Komentáre a texty v hre sú po slovensky.

## Štruktúra súboru (bloky `<script>` v poradí)
1. Three.js r128 (minifikované, globálne `THREE`)
2. `THREE.GLTFLoader` z three@0.128.0 (examples/js) – na modely áut
3. `window.LEVICE_CAR_GLB_M5`, `window.LEVICE_CAR_GLB`, `window.LEVICE_CAR_GLB_POLICE` – modely BMW M5, Peugeot 307 a policajnej Škody Felicia (z SketchUp DAE cez `tools/felicia/convert.js`: biela + zelený pás + POLÍCIA na textúre laku, maják `beaconL/R`) (GLB → gzip → base64; normály kvantované na int8, KHR_mesh_quantization)
4. `window.LEVICE_OSM` – OSM dáta v kompaktnom tvare `{w:[[id,tags,delty mikrostupňov…]]}`; okrem ciest/budov aj POI (`poi`), trasy liniek MHD (`busline`, `to`, zastávky `st`) a priechody (`xing`)
5. `window.LEVICE_SOUNDTRACK` – 8-bit slučka (wav base64); `window.LEVICE_ARREST_MUSIC` (Yaku, Esko – Predohra, hrá pri zatknutí) a `window.LEVICE_CHASE_MUSIC` (L.U.Z.A. – Idú po mne, hrá pri naháňačke; `loopStart/loopEnd` = slučka beatu po úvode) – 8-bit wav 11 kHz
6. `window.LEVICE_DEM` – terén DMR 5.0, mriežka 8 m, ±1600 m
7. `window.LEVICE_TREES` – ~36 tis. stromov z DMP 1.0 (vysoká vegetácia): Int16 x, Int16 z (0,5 m), Uint8 polomer koruny (0,1 m), base64
8. `window.LEVICE_ENGINE_M5` – zvuk BMW M5 E60: 69 tabuliek pracovného cyklu (720° kľuky, `L`=1024 vzoriek, Int16 base64) pre otáčky `rpm` (voľnobeh 1434, 1600 … 8300), vyrezané z nahrávky ťahu na valcoch v uhle kľuky
9. `window.LEVICE_LIDAR_BLD` – ~9 tis. častí striech z LLS ÚGKK SR (obrys, výška, tvar/výška/smer strechy; Int16 prúd, base64)
10. hlavný skript hry (`'use strict'`, ~3800 riadkov)

## Dôležité časti hlavného skriptu
- súradnice: `project(lat,lon)`, x = východ, z = juh; auto: smer `h`, dopredu (cos h, sin h), vpravo (−sin h, cos h); modely majú predok +z, `rotation.y = π/2 − h`
- výšky: `groundH(x,z)` terén, `surfaceH(x,z,refY)` mostovka/nájazd/terén s kontinuitou
- mosty: `prepareBridges()` → `rampChains()` (most + 45 m nájazdy = jeden hladký profil, cesty sa na konci nájazdu delia), `shapeTerrain()` (zarovná DEM), `reindexRoads()`
- autá: `CAR_MODELS` (p307, m5: výkon, maximálka, nitro, otáčky), `loadCarKit()`, `useCar()`, kláves V = `nextCar()`
- zvuk motora: `EngineGen` + `ENGINE_PROFILES` (diesel = Peugeot – znie ako naftový traktor: `rpmScale` zhustí otáčky zvuku, silné klepanie aj pod plynom `knockLoad/knockRpm`, tikanie vstrekovačov `tick`; v10 = BMW) – syntéza zo zážihov valcov do rezonátorov výfuku, beží v AudioWorklet (na file:// cez data: URL, záložne ScriptProcessor); `updateEngine()` posiela otáčky a záťaž
  - BMW (profil `v10`, `sample:'m5'`): `EngineGen.renderW()` – virtuálna kľuka prehráva tabuľky cyklu, prelína dve susedné podľa otáčok (sú zarovnané v uhle kľuky → plynulé); kolísanie sily zážihov, bez plynu dolná priepusť a tichšie, hukot sania (pásmový šum pulzujúci so zážihmi), prskanie výfuku po pustení plynu z vysokých otáčok (`pops`, `popVol`); `engineTables()` dekóduje a pošle do workletu; bez dát syntéza
  - pregenerovanie (nahrávka „BMW M5 E60 - Koza Bobkov Dyno + Custom Exhaust“): `python3 tools/engine/dec.py in.mp3 in.npy` → `tools/engine/rpm.py in.npy rpm.json` (hrubá stopa otáčok) → `tools/engine/phase.py in.npy rpm.json 0.2 12.65 theta.npy` (presná fáza kľuky demoduláciou rádu 2,5/5/7,5) → `tools/engine/tables.py in.npy theta.npy m5.js 2.6 1024` (cykly v uhle kľuky, priemer po 100 ot/min, čistenie harmonických, krivka hlasitosti; vypíše blok `<script>`)
- fyzika: `physics(dt)` – arkádový bicyklový model z testovacej plochy (claude.ai artefakt „Peugeot 307 a BMW M5 – jazda“), volaná 2× za snímku; pruženie karosérie v `updateCarMesh()`
- autobusy Arriva: `buildBusLines()` / `updateBuses()` – jazdia po skutočných trasách liniek MHD
- stromy: `buildTrees()` – z `LEVICE_TREES` (skutočná poloha a veľkosť koruny; druh podľa OSM plochy), bez dát náhradne podľa OSM; štvorce 400 m s vlastnými InstancedMesh, `updateTreeChunks()` skrýva vzdialené
  - pregenerovanie: `tools/dmp_fetch.py <dir>` (export ZBGIS `LLS_DMP1_cache`, zelená = vegetácia) → `tools/dmp_mask.py <dir>` → `tools/dmp_trees.py <dir>` → `tools/dmp_encode.py <dir>/trees.json` (vypíše nový `<script>` blok – vlož ho namiesto starého `LEVICE_TREES`)
- budovy z LLS: `lidarBuildings()` dekóduje `LEVICE_LIDAR_BLD`; pri čítaní OSM sa každá časť priradí OSM budove, v ktorej leží jej stred (`b.lid` = výška, strecha, veže = výrazne vyššie časti), časti mimo OSM budov sa doplnia ako nové budovy; `buildBuildings()` podľa `b.lid` nastaví odkvap, počet podlaží a strechu (tvar 'unknown' = zložitá strecha, výška je jej vrchol → odhadnutá šikmá strecha)
  - pregenerovanie: stiahni štvorce `.osm` z https://download.freemap.sk/lidar-budovy/ (Levice: `-480000_-1300000`, `-480000_-1280000`) → `tools/lidar_buildings.py out.json *.osm` → `tools/lidar_encode.py out.json` (vypíše nový `<script>` blok)
- železničná stanica: `buildBuildings()` označí OSM budovu `train_station` (Levice) ako `b.station` (valbová strecha, farby), `buildStation()` prilepí na predné steny (k AS) kreslenú fasádu podľa fotky (okná, nápis ŽELEZNIČNÁ STANICA, Bufet Perón) a pridá presklený vstup so strieškou, schody, klimatizáciu, anténu; vstup stojí na mieste malého lidarového objektu pri budove (`stB.vestibule`, ten sa nekreslí), inak v strede fasády
- hudba: `Music` (hlavný soundtrack), `bgMusic()` vyberá, čo hrá – zatknutie > naháňačka (`chaseMusic(on)` v `startPolice`/`stopPolice`) > hlavná; kláves M = `audio.musicOff`; bitcrusher `cutLoop()` (6 bit, 8 kHz)
- vlaky: `buildTrains()` – koľajový graf `railGraph()` (konce koľají do 3 m sa dopoja priemetom), trasy A* (`roadPath(a,b,G)`) medzi koncami na okraji mapy popri stanici, krivka `railCurve()` (body po 2 m, výška z mostovky/terénu); `updateTrains()` – osobné (861, 813+913, 362 + vozne; 754 len odstavená) zastavia pri stanici, nákladné (753 + vozne) prejdú; najviac 2 naraz, druhý len za prvým; odstavené súpravy na bočných koľajach; modely `TRAIN_TYPES` (kvádre/valce, jedna sieť na vozeň); náraz auta `trainCollide()`; 362 „Eso“ + vozne jazdí len po elektrifikovanej trati na Šurany (`TRAINS.westEnd` = najzápadnejší koniec) a v Leviciach obráti; trakčné vedenie `buildCatenary()` – staničný obvod (430 m) + trať na Šurany: drôty ako `LineSegments`, stožiare/portály/ramená ako InstancedMesh
- cestujúci na stanici: `PAX` (PAX_N inštancií za chodcami v `pedIM`, kreslí `drawPed`), `setupPax()` – priečne rezy koľajiskom `section()` → 4 nízke nástupištia medzi koľajami 1.–2., 3.–4., 5.–6., 7.–8. od budovy, čakajúci na tom pri koľaji zastavenia, vchod `PAX.exit`; `paxArrive(T)` pri zastavení osobného vlaku (výstup z dverí → do budovy, nástup čakajúcich → `trainDoor()`), vlak počká na nastupujúcich max. 15 s, `paxDepart(T)`; dopĺňanie čakajúcich z budovy
- landmarky s vlastnými fasádami (kreslené plátna `facadeWall()`, `flatRoof()`, `slopedRim()`, `facPlaster/brickFill/glassRect`; pozor, `plaster()` už existuje pre textúry budov – nové pomocné funkcie pomenúvaj jedinečne); budovy majú príznak a vynechá ich všeobecný `buildBuildings()`:
  - `buildPool()` – Plaváreň (Turecký rad, `b.pool`, časti z LLS `b.poolParts`): hala s oranžovým obkladom a pásom okien, béžové krídla, sklenená veža, vstup PLAVÁREŇ, potrubie
  - `buildTowerBlocks()` – vežiaky pri Tureckom rade (`b.vez`, h > 40 m do 80 m od 48.21902, 18.59964): okenná/lodžiová/modrá stena, prízemie na stĺpoch
  - `buildPoliklinika()` – nemocnica na kopci (`b.poli`, hospital ≥ 8 podlaží): pásové okná, biele veže vpredu (k zastávke Poliklinika), stred z plechu, markíza POLIKLINIKA
  - `buildDruzba()` – Dom kultúry Družba (`b.druzba`, LLS časti do 24 m od 48.220695, 18.607799): presklená hala, javisková veža, schodisko, nápis
  - `buildSquare()` – Námestie hrdinov: obelisk na OSM historic=memorial (`WORLD.squareC`), dláždený kruh na opačnej strane než Družba, kolonády s bránami, fontána
  - `buildTescoPylon()` – reklamný stožiar TESCO na ostrovčeku pri vjazde z Tureckého radu
- autobusová stanica: OSM bod `bus_station` → `WORLD.busStation`; `buildBusStation()` – rady stojísk (zastávky „Levice, AS“) → nástupištia s tyrkysovými prístreškami a asfaltová plocha
- polícia: po 10 zrazených chodcoch (`addHit()` → `startPolice()`) naháňa hráča `CAR_MODELS.police` (npc, nedá sa naň prepnúť); každých 10 s pribudne ďalšia hliadka, najviac 5 (`POLICE.units`, `spawnPoliceUnit()`, modely = kópie cez `policeUnitKit(i)`, jazda `driveUnit()`); `updatePolice()` – A* po grafe ciest (`buildRoadGraph()`, križovatky bez spoločného bodu sa dopájajú priemetom), pure pursuit `followPath()`, zblízka priamo; hliadky mimo výhľadu (`unitVisible()`) nenarážajú do budov, sú rýchlejšie, zaseknuté/zaostávajúce (> 300 m) presunie `warpUnit()` bližšie po ich trase; zatknutie = hliadka do 10 m (aj za jazdy) spolu 2,5 s → `arrestSequence()` (scény #arrest: zatknutý → facka → prepustenie; stav `state='arrest'`), `releaseAtChurch()` postaví hráča na cestu pri Kostole sv. Michala a za neho odstavenú políciu (`updateParkedPolice()`), počítadlo na 0, útek = > 450 m 6 s (ďalšia po +10); siréna, maják, bodka na minimape, HUD `#chase`
- chodci: `buildWalkways()`, `updatePeds()` – cez ulicu len po zebrách (`WORLD.xings`)

## Postup pri úpravách
- upravuje sa priamo tento HTML; pred väčšou zmenou si urob zálohu
- kontrola syntaxe: vytiahni posledný `<script>` do .js a spusti `node --check`
- testy v headless Chromiu (Playwright) s `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`, sieť zablokovaná (`page.route(/^https?:/, r=>r.abort())`); hra je pripravená, keď `state==='menu'`; swiftshader má ~3 fps, preto simuluj priamo volaniami `physics()`, `updatePeds()`, `updateBuses()`, `updateCarMesh()`
