# Levice 3D – zdieľaný kontext pre agentov (Claude Code & Antigravity)

> [!IMPORTANT]
> **Pravidlo komunikácie a dokumentácie:** Obaja agenti (Claude Code aj Antigravity) komunikujú s používateľom a píšu všetku dokumentáciu, komentáre v kóde a herné texty **výhradne po slovensky**. Kód, názvy premenných, funkcií, súborov a príkazy v termináli zostávajú v angličtine.

## Prehľad architektúry

Hra je 3D simulácia jazdy po Leviciach a okolí (Hronské Kľačany a trasa po Tlmače) v prehliadači pomocou **Three.js r128** a **Web Audio API (AudioWorklet)**.
Funguje aj **úplne offline** otvorená priamo zo súboru (`file:///.../levice-3d.html`) – všetko sa načítava cez `<script src>` v pevnom poradí (nič sa nesťahuje cez `fetch`). Jednosúborovú verziu na posielanie poskladá `python3 tools/bundle.py` (výstup do `dist/levice-3d-jeden-subor.html`).

### Štruktúra repozitára
- `levice-3d.html` – hlavný HTML a CSS súbor (menu, HUD, dotykové ovládanie), na konci zoznam `<script src>` v pevnom poradí
- `index.html` – presmerovanie/vstupná stránka
- `lib/` – `three.min.js` (Three.js r128), `GLTFLoader.js`
- `data/` – zakódované mapové, terénne, lidarové, zvukové a modelové dáta ako JS globály (`window.LEVICE_*`)
- `src/` – 25 modulov hry (`'use strict'`, zdieľaný globálny rozsah)
- `tools/` – Python a Node.js skripty na prípravu dát (`bundle.py`, `region_*.py`, `dmp_*.py`, `lidar_*.py`, `horizon.py`, `engine/*.py`, `felicia/`)
- `dist/` – výstup `bundle.py` (v `.gitignore`)

### Moduly v `src/` (načítané v poradí z `levice-3d.html`)

| Súbor | Obsah |
|---|---|
| `src/util.js` | pomocné funkcie (`project`, `rdp`, `pointInPoly`, mriežky…), načítanie vložených mapových dát |
| `src/world.js` | `buildWorld()` – OSM → cesty, budovy, POI, linky MHD, lidar časti; záložný svet; terén `groundH()` |
| `src/scene.js` | Three.js scéna, svetlá, hmla, zem dlaždice (`buildGroundTile`), 3D pásy ciest/čiar/koľají (`buildRoadsTile`) |
| `src/buildings.js` | `bldInit()`, `bldEmit()` (fasády, strechy, lidar), `buildBuildingsTile`, stromy (`buildTrees`, `buildTreesTile`), obchody a benzínky (`buildShopDetails`) |
| `src/bridges.js` | mosty a nadjazdy (`prepareBridges`, `rampChains`, `shapeTerrain`, `surfaceH`) |
| `src/landmarks.js` | železničná stanica, `facadeWall()` a spol., plaváreň, vežiaky, Tesco, poliklinika, Družba, Námestie hrdinov |
| `src/sky.js` | horizont s Mochovcami (`buildHorizon`), detská obloha (`buildSky`) |
| `src/castle.js` | Levický hrad, fontána, popisky |
| `src/tiles.js` | svet po dlaždiciach 400 m (`TILES`, `tilesInit`, `updateTiles`, `tilesEnsure`, `sceneAdd`) |
| `src/klacany.js` | Hronské Kľačany: kostol, DUO, COOP Jednota, škola, obecný úrad, zastávky podľa fotiek (`buildKlacanyChurch`, `buildKlacanyLandmarks`), štart pred kostolom (`klacanySpawn`) |
| `src/mochovce.js` | Jadrová elektráreň Mochovce: 8 chladiacich veží v plnej veľkosti s parou, 2 komíny, budovy areálu s priemyselnými fasádami (`buildMochBuildings`), plot, múry, brány, závory a vrátnica (`buildMochSite`, dáta `data/moch-site.js` z `tools/moch_site.py`) (`mochInit`, `buildMochovce`, `updateMochovce`, štart `mochSpawn`) |
| `src/letisko.js` | letisko Tekovský Hrádok (LZTEKO): tráva, dráha, rolovacie dráhy, plochy, hangár podľa fotiek, lietadlá, veterný rukáv (`buildLetisko`, štart `letiskoSpawn`) |
| `src/jet.js` | stíhačka MiG-29 (štart Tekovský Hrádok): model v slovenskej digitálnej kamufláži, arkádový let, kamera, zvuk, havária (`buildJet`, `jetEnable`, `jetUpdate`, `jetCamera`, `jetReset`) |
| `src/moch-boom.js` | cutscéna po náraze stíhačky do reaktorovej budovy Mochoviec: pohľad zo strechy nemocnice (polikliniky) v Leviciach, jadrový hríb na horizonte (`mochBoomStart`, `mochBoomUpdate`, `mochBoomCamera`, `mochBoomEnd`) |
| `src/forest.js` | lesy okolia: plocha korún zďaleka, stromy zblízka (`buildForestTile`, `forestTreesOn/Off`) |
| `src/cars.js` | modely áut, `CAR_MODELS`, `loadCarKit()`, `useCar()`, `nextCar()` |
| `src/physics.js` | `physics(dt)`, kolízie |
| `src/peds.js` | chodci (`PEDS`, `pedIM`, `drawPed`, `knock`), bubliny `say()` |
| `src/buses.js` | autobusy Arriva (`buildBusLines`, `regionBusLines`, `updateBuses`, `busHits`, `busCollide`) |
| `src/trains.js` | vlaky, trakčné vedenie, cestujúci `PAX` |
| `src/rail-extras.js` | železnica na celej mape: závory na všetkých priecestiach (`buildCrossingBarriers`), trakčné vedenie mimo Levíc (`buildRailCatenary`) |
| `src/city-limits.js` | tabule začiatku/konca obce (IS 36/37) na miestach z OSM `traffic_sign=city_limit` (`initCitySigns`, `buildCitySignsTile`, dáta `data/city-limits.js` z `tools/city_limits.py`) |
| `src/police.js` | `POLICE`, graf ciest `ROADG`, A* `roadPath`, `arrestSequence()`, hudba naháňačky/zatknutia |
| `src/helicopter.js` | vrtuľník MI-8 (`HELI`, model `heliMi8Build()` z `data/heli-mi8.js`, zvuk, zatýkanie) |
| `src/safehouses.js` | bezpečné domy (`hiddenSpot`, `updateSafeHouses`) |
| `src/cyclists.js` | cyklisti (`CYCLISTS`, `drawRider`, `cycKnock`) |
| `src/police-units.js` | hliadky: `spawnPoliceUnit`, `startPolice/stopPolice`, `updatePolice`, `driveUnit`, siréna, `releaseAtChurch` |
| `src/hud.js` | HUD a minimapa |
| `src/audio.js` | `EngineGen` + `ENGINE_PROFILES`, `updateTransmission`, `updateEngine`, klaksón, soundtrack `Music` |
| `src/main.js` | stav hry, klávesy a dotykové ovládanie, slučka `loop()`, štart `boot()` |

### Príkazy pre kontrolu, build a testy
- **Kontrola syntaxe JS:**
  ```bash
  for f in src/*.js; do node --check "$f"; done
  ```
- **Jednosúborový build:**
  ```bash
  python3 tools/bundle.py
  ```
  (výstup: `dist/levice-3d-jeden-subor.html`)
- **Testy v headless Chromiu (Playwright):**
  - Na Linuxe s GPU: `--use-angle=gl --ignore-gpu-blocklist --enable-gpu` (bez GPU fallback: `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`, ťažké testy cez `nice -n 19`).
  - Sieť zablokovaná (`page.route(/^https?:/, r=>r.abort())`), stránku otvoriť cez `file:///.../levice-3d.html`, hra je pripravená pri `state === 'menu'`.

---

## Pravidlá kódovania a konvencie

1. **Globálny rozsah a poradie načítania:** Všetky súbory v `src/` používajú `'use strict'` a zdieľajú jeden globálny rozsah. Kód vykonávaný hneď pri načítaní súboru nesmie volať funkciu ani použiť `const`/`let` zo súboru načítaného neskôr v `levice-3d.html`. Hra sa spúšťa až cez `boot()` v `src/main.js`.
2. **Jedinečné názvy pomocných funkcií:** Keďže všetko je v jednom globálnom rozsahu, rovnaký názov funkcie potichu prepíše staršiu. Nové pomocné funkcie pomenúvaj jedinečne a opisne.
3. **Dlaždice (`src/tiles.js`):** Nové stavebné funkcie pre obsah dlaždice pridávajú siete cez `sceneAdd(o)` (nie `scene.add`). Zdieľané materiály a geometrie musia mať `userData.shared = true`, aby sa pri uvoľnení dlaždice neuvoľnili z pamäte.
4. **Komentáre a čistota diffu:** Komentáre píš po slovensky, stručne a k veci (vysvetľuj prečo, nie čo). Pri vkladaní komentára za kód na tom istom riadku daj pozor, aby neskončil uprostred príkazu.
5. **Nasadenie:** GitHub Pages (`.github/workflows/pages.yml`) pri nasadení samo doplní `?v=<sha1>` ku každému `<script src>`. V repozitári nechávaj odkazy bez verzie. `.gitattributes` vypína textové diffy pre `data/**` a `lib/**`.

---

## Technické poznámky k dátam a subsystémom

- **Dátové súbory (`data/`):**
  - `car-m5.js`, `car-p307.js`, `car-police.js`: GLB modely áut (gzip + base64).
  - `osm.js`, `region-osm.js`, `region-bld.js`: kompaktné OSM dáta (`{w:[[id,tags,delty…]]}`).
  - `dem.js`, `region-dem.js`: terén DMR 5.0 (8 m v meste, ±1600 m) + okolie 25 m (`initRegionDEM()` cez `DecompressionStream`).
  - `trees.js`, `region-trees.js`: stromy z DMP 1.0 (Int16 x, z, Uint8 polomer, base64).
  - `lidar-buildings.js`, `region-lidar.js`: časti striech z LLS ÚGKK SR.
  - `engine-m5.js`: 69 tabuliek pracovného cyklu motora BMW M5 E60 (720° kľuky, `L=1024` vzoriek, Int16 base64) pre `rpm` 1434–8300.
  - `horizon.js`: profil horizontu okolia + 8 veží Mochoviec.
  - `mochovce-tex.js`: textúry z modelov SketchUp (`veze.skp` – betón veží, `mochovce.skp` – pruhy komína) ako data URL.
  - `music-main.js`, `music-chase.js`, `music-arrest.js`: 8-bit wav base64 slučky.
- **Súradnice a výšky:** `project(lat, lon)` mapuje na `x` = východ, `z` = juh. Auto má smer `h`, dopredu `(cos h, sin h)`, modely majú predok `+z` (`rotation.y = Math.PI / 2 - h`). Výšky: `groundH(x, z)` = terén, `surfaceH(x, z, refY)` = mostovka/nájazd/terén s kontinuitou.
- **Mesto vs. okolie:** Mesto = `WORLD_HALF` ±1600 m (`inCity(x, z)`). `mergeRegionOsm()` pridá okolie, `splitCity()` rozdelí cesty a koľaje (`r.rural`, `r.city`). `WORLD.bounds` drží auto v hraniciach mapy.
- **Hronské Kľačany (`src/klacany.js`):** vlastné modely (`buildKlacanyChurch`, `klc-duo`, `klc-coop`, `klc-school`, `klc-urad`, `klc-zst`, zastávky `buildKlcBusStop`, `buildKlcZstStop`, `villageStop`, opakovateľné `plechBuda`, `betonLavicka`, `plagatStlp`), opravy OSM cez `KLC_OSM_PATCH`.
- **Autobusy (`src/buses.js`):** mestské (`buildBusLines`) aj prímestské (`REGION_BUS_ROUTES`, `regionBusLines()`, `REGION_BUS_MAX = 3`). `BUS_SCHEMES` rozlišuje mestský elektrobus a prímestskú Arrivu.
- **Zvuk motora (`src/audio.js`):** `EngineGen` + `ENGINE_PROFILES` v `AudioWorklet` (fallback `ScriptProcessor`). `updateTransmission(dt)` riadi prevodovku (`TRANS`). Reálne vzorky kľukového cyklu cez `engineTables()` a `EngineGen.renderW()`. Nástroje na spracovanie nahrávky sú v `tools/engine/` (`dec.py` → `rpm.py` → `phase.py` → `tables.py`).
- **Polícia, vrtuľník, bezpečné domy, cyklisti, vlaky, závory:** pozri príslušné moduly v tabuľke vyššie.

---

## Aktuálny stav a odovzdanie práce (Handoff)

*(Sem si obaja agenti na konci každej úlohy zapíšu dátum, kto pracoval, čo upravil a čo zostáva dorobiť.)*

### 2026-11-29 – Antigravity
- **Zdieľaný kontext:** Vytvorený [AGENTS.md](AGENTS.md) so slovenským pravidlom komunikácie a dokumentácie, prehľadom architektúry, konvenciami a sekciou Handoff; `CLAUDE.md` a `GEMINI.md` sú symlinky na `AGENTS.md`.
- **Dokončené úlohy z predchádzajúcej relácie Claude Code:**
  1. **Topole pozdĺž Tlmačskej cesty** (`src/buildings.js`, `data/region-trees.js`): ponechaná implementácia od Claude Code (`roadPoplars()`, `poplarGeo` v `TREE_KIT`, `buildTreesTile()`) a doplnené o reálne DMP 1.0 stromy okolo ŽST Hr. Kľačany (`x ∈ [-1688,-888], z ∈ [-3827,-3027]`, +125 stromov v `data/region-trees.js`), kde `roadPoplars()` namiesto procedurálneho generovania prepína reálne stromy pri Tlmačskej ceste na topole (58 reálnych topoľov okolo ŽST, spolu 1158 topoľov).
  2. **Zastávky a trasy prímestských autobusov pri ŽST Hr. Kľačany** (`src/buses.js`, `src/klacany.js`):
     - v `REGION_BUS_ROUTES` (trasa cez dediny aj po Tlmačskej ceste) opravený bod zastávky smer Levice na `{ x:-1288, z:-3427, dir:'back' }` (presne pri čakárni s postavičkou na Tlmačskej ceste), takže tam zastavujú oba smery do Levíc;
     - na trasu cez dediny pridaná zastávka za koľajnicami smer do dediny (`{ ...project(48.2468357,18.5811563), dir:'to' }`);
     - v `src/klacany.js` pridaná funkcia `villageStopSign()` a osadený samostatný označník (bez búdy) za koľajnicami v smere do dediny.
  3. **Zvuk motora Peugeot 307 1.6 HDi** (`data/engine-p307.js`, `src/audio.js`, `levice-3d.html`):
     - z nahrávky `~/Downloads/Peugeot 307 SW 1.6 HDI.mp3` vygenerovaných 42 tabuliek pracovného cyklu (769–4900 ot./min, `L=1024`) do `data/engine-p307.js` (`window.LEVICE_ENGINE_P307`);
     - `EngineGen` v `src/audio.js` rozšírený o viacero bánk vzoriek (`m5`, `p307`) a počet valcov (`halfCyl = p.cyl / 2`), profil `diesel` napojený na `sample:'p307'`.
  4. **Zvuk prímestského autobusu Irisbus Crossway** (`data/engine-bus.js`, `src/audio.js`, `levice-3d.html`):
     - z nahrávky `~/Downloads/Irisbus Crossway start.mp3` vygenerovaná 3,0 s bezšvová slučka (16 kHz Int16) do `data/engine-bus.js` (`window.LEVICE_ENGINE_BUS`);
     - v `src/audio.js` pridané `updateBusAudio()`, ktoré pri jazde (`state==='drive'`) prehráva zvuk najbližšieho prímestského autobusu do 85 m s útlmom podľa vzdialenosti a zmenou výšky/filtra podľa rýchlosti.
- **Overenie:** `node --check` pre všetky `src/*.js` a `data/engine-*.js` prešiel bez chýb; `python3 tools/bundle.py` vygeneroval `dist/levice-3d-jeden-subor.html` (46 skriptov, 14,1 MB); v headless Chromiu (Playwright s GPU, blokovaná sieť) hra nabehla do `state === 'menu'` bez chýb v konzole (`poplars: 1247`, `p307Tables: 42`, `busSr: 16000` a overené všetky 4 smery prímestských liniek na zastávkach pri ŽST Hr. Kľačany).
- **Zostáva:** Sluchová kontrola nových zvukov (Peugeot 307 a Irisbus Crossway) priamo v prehliadači.

### 2026-11-29 – Claude Code (pokračovanie po limite Antigravity)
- Antigravity o 02:47 narazil na limit (obnova o ~7 dní). Stihol `tools/lidar_encode.py` (bloky 5 km) a dáta okolia pre 10 obcí: `data/region-bld.js` (OSM budovy), `data/region-trees.js` (57 919 stromov DMP), `data/region-lidar.js`.
- Pre 3 obce (súbory `caka`, `rykyncice`, `santovka`) chýbali LLS strechy – pregenerované `tools/lidar_buildings.py --area … 1300` zo všetkých 4 štvorcov Freemap (`/tmp/lidar_osm/`), zlúčené bez duplikátov → 11 739 častí striech okolia.
- Overenie: hra nabehne bez chýb (~4 s), v 9 obciach sú budovy, LLS strechy aj stromy.
- **Prímestské linky (`src/buses.js`):** k 2 linkám do Tlmáč pridaných 6 liniek z AS Levice – Veľký Ďur (cez Hornú Seč a Kalnú), Malé Kozmálovce (cez Kalnú a Nový Tekov), Starý Hrádok (cez Mýtne Ludany), Čajkov (cez Podlužany a Hr. Kosihy), Drženice (cez Novú Dedinu), Hronský Beňadik (cez Tlmače a Kozárovce). Zastávky sú body `highway=bus_stop` z OSM (Overpass), poradie overené A* (bez obchádzok). Tretí prvok zastávky = meno obce → `regionVillageShelters()` postaví `villageStop()` (čakáreň, lavička, kontajnery, označník).
- Pozor: názvy súborov obcí od Antigravity v `/tmp/*.json` nesedia (napr. „bina“ = Mýtne Ludany, „novaves“ = Kalná n. Hr., „novytekov“ = Kozárovce, „tlmace“ = Tekovské Nemce).
- **Obce na nových linkách:** doplnené budovy OSM (hlavné API OSM `--api`, Overpass bol preťažený), LLS strechy a stromy DMP pre Veľký Ďur, Malé Kozmálovce, Starý Hrádok, Podlužany, Hronské Kosihy, Čajkov, Novú Dedinu, Drženice a Hronský Beňadik. Okolie má teraz 12 139 budov OSM, 20 601 častí striech LLS a 121 885 stromov DMP. Nové dáta sa pridali k existujúcim (región sa nesťahoval celý znova).
- `src/buildings.js` `buildTrees()`: stromy DMP mimo mesta v lesoch z OSM sa vynechajú – tie kreslí `forest.js` (inak by tam boli dvakrát, ~22 000 stromov).
- **Ostatné obce na mape:** doplnené budovy OSM, LLS a stromy DMP pre všetky obce a osady vnútri hranice mapy, ktoré ich nemali: Tlmače (celé mesto), Veľké Kozmálovce, Nemčiňany, Hontianska Vrbica, Tekovský Hrádok, Čaradice, Žemliare, Vyšné nad Hronom, Dolná a Horná Seč, Krškany (s Malými a Veľkými Krškanmi), Turá, Jur nad Hronom, Kalinčiakovo s Malým Kiarom, Géňa, Čudo, Krížny vrch, Kamenec, Dobogov, Svätý Kríž, Ladislavov dvor, Veselá, Marušová. Okolie spolu: 19 245 budov OSM, 34 371 častí striech LLS, 247 125 stromov DMP (57 410 v lesoch sa pri načítaní vynechá).
- Obce za hranicou mapy (Lok, Ondrejovce, Bajka, Dolný/Horný Pial, Bardoňovo, Zbrojníky, Devičany, Pukanec, Volkovce, Olichov, Liska) zámerne bez budov.
- Načítanie hry ~6,8 s (predtým ~3,9 s), JS heap ~390 MB; v headless Chromiu s GPU 60 FPS v obciach aj v meste (v Tlmačoch ~870 tis. trojuholníkov, v centre Levíc ~1,2 mil.).
- Zdroje na pregenerovanie: zoznamy obcí so stredom a polomerom (herné metre) v scratchpade relácie (`vill.txt`, `vill2.txt`), postup: `region_bld.py --api` → `region_bld.py … --js`, `lidar_buildings.py --area` zo štvorcov Freemap → zlúčiť → `lidar_encode.py --region`, `dmp_fetch/mask/trees.py` → zlúčiť s existujúcimi → `dmp_encode.py --region`.
- **Zostáva:** trate/vlaky do okolia.

### 2026-11-29 – Claude Code (oprava Hronských Kľačian)
- Pri regenerovaní dát okolia (súbor „klacany.json“ bola v skutočnosti iná obec) vypadli z `data/region-bld.js` OSM budovy Hronských Kľačian (kostol, DUO, COOP, škola…), z `data/region-lidar.js` ich LLS strechy (obecný úrad) a z `data/region-trees.js` väčšina stromov → chýbal aj výber štartu v menu (`klacanySpawn()` bez kostola vracia null).
- Opravené: do `region-bld.js` doplnených 496 budov z pôvodných dát (commit 0596628, podľa id), do `region-lidar.js` pridaný pôvodný blok Kľačian (commit 700bec7) – `lidarBuildings()` teraz odfiltruje duplicitné časti striech z prekrývajúcich sa blokov, do `region-trees.js` doplnených 4 749 stromov (commit e8ec7f3, bez duplicít).
- **Pozor pri ďalšom regenerovaní okolia:** Kľačany musia byť v zdrojoch (`hronske-klacany.json` – obdĺžnik 48.2325,18.5580 – 48.2495,18.5830; LLS/DMP stred −2135, −2760, polovica 800 m). Po zmene dát over v hre: `WORLD.klacany` existuje a všetky `b.custom` (`klacany`, `klc-duo`, `klc-coop`, `klc-school`, `klc-urad`, `klc-zst`) sa našli.
- **Turecký rad (M. R. Štefánika – delená cesta):** prímestské autobusy jazdili jedným smerom v protismere (trasa späť = otočená trasa tam). Teraz `busOneway(r)` odhadne jednosmerné pásy (súbežný pás s rovnakým menom vľavo → jazda v smere bodov), `buildRoadGraph(filter, oneway)` robí jednosmerné hrany a `regionBusLines()` hľadá trasu späť zvlášť. Čakárne `regionStopShelters()` stoja vpravo od pásu; ak je do 25 m označník z OSM na tej istej strane, búda je hneď pri ňom (zastávka „Turecký rad“ – oba smery pri ňom, každý na svojom páse).
- **Polia okolia (`src/scene.js`):** mimo mesta `groundParcels()` – mozaika políčok v svetových súradniciach (pásy 70–170 m × 180–520 m, smer podľa bloku 1,6 km, `FIELD_COLS`, jemné brázdy), OSM polia/lúky `fieldStrips()` – rozdelené na políčka rôznych plodín (orezané na polygón, smer podľa id). Deterministické (`fieldHash`), spojité cez hranice dlaždíc; mesto bez zmeny.
- **Námestie hrdinov (`buildSquare`, landmarks.js)** podľa leteckej snímky a fotiek: polohy prepočítané zo snímky (`at(dx,dz)` od stredu kruhu = OSM memorial); dláždený kruh, sivá dlažba (kocky, `MeshBasicMaterial`) západne a južne od kruhu, chodníky k rohom, 2 betónové pergoly (sivé piliere s tmavými pásmi, súvislý trám, brány na koncoch), obelisk na stupňovitom podstavci pri severnom okraji kruhu (k Družbe), obdĺžnikový bazén JZ, malý bazén JV; `removeTreesNear()` odstráni lidarové stromy z kruhu. Fontána Púpava = `buildFountain` (castle.js).
- **Dom kultúry Družba (`buildDruzba`)**: biela „krabica“ podľa vizualizácie (obdĺžnik okolo častí LLS, presklená fasáda s bielymi lamelami, tmavé prízemie, javisková veža, svetlík, vstup DOM KULTÚRY DRUŽBA k námestiu).
- **Mosty v okolí:** `world.js` už nevypína `bridge` mimo mesta – cesty aj koľaje s OSM `bridge` v okolí idú cez `prepareBridges()`/`buildBridges()` ako v meste (mostovka, zábradlia, piliere, nájazdy). Na mape ~310 mostov mimo mesta (Hron pri Tlmačoch, nadjazdy, potoky); načítanie sa nezmenilo (~7,4 s). `shapeTerrain` zarovnáva len mestský DMR – v okolí terén pod nájazdmi neupravuje.
- **Násypy pri mostoch v okolí (`ruralBridgeEmbankments`, bridges.js):** DEM 25 m nemá násypy, konce mostov ležali v údolí a mostovka padala (most cez Hron v Tlmačoch). Pred `rampChains` sa pre každý cestný most mimo mesta vezme profil terénu po osi predĺženej o 100 m; priehlbiny ohraničené vyšším terénom z oboch strán sa vyplnia (sklon 5 %) zdvihnutím mriežky `RDEM` pod predĺžením (nie pod mostom), konce mosta dostanú nové výšky. Vzorky za mostom idú po skutočnej ceste (`walkOut`, sleduje zákruty), nadjazdy dostanú násyp stúpajúci k podjazdnej výške (`c.req`, 5 %). Mostovka mimo mesta: `ruralDeckProfile()` – konce = nájazd (ak je; nájazd sa pri potrebe plynulo zdvihne na 30 m) alebo cesta tesne za mostom, medzi nimi horná obálka (priamka + spodná hranica v osi a podjazdná výška; bočný sklon DEM sa neráta). Kontrola (mostovka + 40 m za koncami): z 291 cestných mostov mimo mesta zostali 4 vnútri mapy s malým zlomom sklonu (≤ 1,2 m na 4 m, priehlbina ≤ 0,6 m), žiadny schod.
- **Vlaky po regióne (`trains.js`):** `railGraph()` berie všetky koľaje (aj mimo mesta). Trasy: skutočné konce tratí za hranicou mapy (koniec bez nadväzujúceho úseku, hlavná/vedľajšia trať, blízke konce len raz), A* od každého k stanici Levice a spojenie dvojíc (bez ostrých zlomov, musí ísť popri stanici). Zastávky `RAIL_STOPS` (OSM railway=station|halt) – osobné vlaky na nich stoja 12–20 s, v Leviciach ako doteraz. Nový vlak sa objaví ~1,8 km pred miestom trasy najbližším k autu, zmizne ďaleko (> 3,2 km); najviac 2 naraz. Mestské trakčné vedenie (`buildCatenary`) len v meste.
- **Krátke mostíky:** mimo mesta sa most na vedľajšej ceste kratší ako 25 m nekreslí (jarky v obciach, napr. Kozárovce).
- **Jazda po koľajach a vlaky v diaľke:** zrážka s vodou (`riverGrid`) neplatí na moste (`car.bridge`) ani na koľaji (`onRailTrack()`, do 3 m od osi – železničný most cez Perec v OSM nie je označený ako most). Vlaky v diaľke ostávajú viditeľné (aj ako silueta na horizonte): `camera.far` = 4000 (sky.js), vlak zmizne až za ním pri vzďaľovaní (`camera.far`+200).
- **Priecestia a doprava:** `CROSSINGS.groups` majú `road`, `t0/t1` (poloha závor pozdĺž cesty od stredu) a smer `ux,uz`. Autobusy: `busLineCrossings(L)` (buses.js) vopred nájde priecestia na trase linky (priesečníky s koľajami, nezávisle od toho, ku ktorej ceste OSM patria závory – pri križovatkách to nesedelo). Autobus pred nimi brzdí plynulo (~3 m/s², `vT ≤ √(6·vzdialenosť)`) k miestu čelom ~1,5 m pred závorou, stojí od začiatku blikania a vyrazí až 1 s po úplnom zdvihnutí závor (`G.upT`, rail-extras.js). Kto už je na priecestí (viac ako 4 m za miestom zastavenia), dôjde z neho. Overené simuláciou na 4 priecestiach prímestských liniek (aj pri ŽST Kľačany) pri 14 m/s. Cyklisti (`updateCyclists`) pri sklopených závorách prekľučkujú: pred prvou závorou (vpravo) uhnú k stredu cesty, pred druhou (vľavo) sa vrátia do pruhu.
- **Zvonček priecestia:** `data/sfx-crossing.js` (`LEVICE_SFX_CROSSING`) – úsek 17,08–21,03 s nahrávky priecestia v Hronských Kľačanoch (bez hluku áut, horná priepusť 350 Hz, 22 kHz mono WAV), slučka `crossingBell(vol)` v rail-extras.js. Zvoní len kým idú závory dole (najbližšie také priecestie do 260 m, hlasitosť podľa vzdialenosti); pôvodný syntetický `crossingDing` odstránený.
- **Cyklisti a vlak:** pri sklopených závorách cyklista kľučkuje aj keď ide vlak (na vlak nečaká). Vlak zrazí cyklistu, ktorý je na koľaji v obryse vozňa (`cycKnock` so zdrojom vlak).
- **Protest na Námestí hrdinov (`buildProtesters`, landmarks.js, z vetvy linca):** ~22 postáv v dláždenom kruhu otočených k obelisku (deterministické polohy, mimo obelisku a fontány), asi 2/3 držia transparent „Za slušné Slovensko“ / „Ján Kuciak a Martina Kušnírová“ (obojstranný). Dajú sa zraziť (`updateProtesters`, `PROTEST`): pri > 3,2 m/s odletia ako chodci (zráta sa do zrazených, bublina), poležia 3–5 s, vstanú a dôjdu späť na svoje miesto; pomaly ich auto len odstrčí.
- **Deň a noc (`src/daynight.js`, `DN`):** automatický cyklus 20 min (`DN.T`), beží len počas jazdy: deň (do 55 %), súmrak, noc (63–92 %), svitanie; `dnUpdate()` plynulo mieša palety `DN_PAL` (obloha a hmla, `hemi` – svetlo oblohy je teraz globálne v scene.js, `sun`), slnko ide oblúkom (smer svetla `DN.off` použije main.js, svetlo nie nižšie ako 18°), v noci spiaci mesiačik (`moonTexture`) a 70 hviezdičiek (`starTexture`, niektoré s tváričkou, jemne blikajú) – kreslené voskovkou ako slniečko a obláčiky. Neosvetlené materiály (MeshBasic, sprity) stmavia cez farbu (`dnScanTint`, každé 2 s nové); svietiace veci majú `material.userData.glow=true` (lampy závor, LED tabule autobusov, kruhy bezpečných domov, popisky, slnko) – pri novom svetle to treba nastaviť.
  - okná budov: `win()` (buildings.js) si zapíše polohu okna do plátna → maska → `onBeforeCompile` na `BLD_MATS` rozsvieti náhodne ~1/3 okien (výklady 85 %) podľa modulu fasády a miesta; okná vlakov = vrcholy farby `TC.dark`; autobusy: maska skla (`BUS_GLASS`) ako `emissiveMap`, svetlá vpredu/vzadu (`dnBusGlow`), tabuľa s cieľom svieti
  - auto hráča: jedno kužeľové svetlo `DN.head` (počet svetiel v scéne sa nemení – inak by sa prekompilovali všetky materiály), reflektory a koncové svetlá modelov (`lights()` v cars.js aj polícia)
  - pouličné lampy: `dnInitLamps()` – stĺpy na pravej strane ciest (primary … living_street, nie mosty) v meste a v zastavanom území obcí (≥ 2 budovy do 45 m), rozostup 28–34 m, nie v križovatke ani v budove; ~8 100 lámp, kolízia ako stĺpik závory (len v `bldGrid`); stavia ich dlaždica (`buildLampsTile`: InstancedMesh stĺp/rameno/svietidlo + svetelný kruh na ceste + žiara `Points`)
- **Svetlá BMW v noci:** model M5 má materiál `headReflector` aj na kľučkách, lište strechy a kufra → v noci svietili na bielo. `splitCarChrome()` (cars.js) pri načítaní oddelí trojuholníky mimo prednej časti do nesvietiaceho chrómu (`chromeTrim`). Odrazy dennej oblohy (`envMapIntensity`) áut sa v noci stlmia na 20 % (daynight.js).
- **Reflektory:** `DN.head` dosvieti ďalej (dosah 200 m, užší kužeľ, mierené ~70 m pred auto z výšky 1,3 m), viditeľný lúč `DN.beams` (2 aditívne kužele 38 m, ShaderMaterial, slabnú do diaľky a k okrajom) visí na `carGroup`. Zem (`buildGroundTile`) a cesty (`buildRoadsTile`) majú `MeshPhongMaterial` bez lesku namiesto Lambert – Lambert v r128 svieti len vo vrcholoch (terén okolia 25 m) a reflektor na ceste skákal/blikal.
- **Stromy na celej mape (`data/region-trees.js`):** DMP 1.0 stiahnuté pre celé územie v blokoch 3240 m (stred k·3240, `dmp_fetch.py … 1642`, blok 0,0 = mesto vynechaný), 54 blokov → 1,36 mil. korún; ponechané len vnútri `WORLD.bounds`, mimo mesta a mimo OSM `woods` (les, kroviny, sady – kreslí `forest.js`) → 451 161 stromov (predtým 251 874 len v obciach). Pribudli stromoradia pri cestách, potokoch a medzi poliami. Načítanie ~7,9 s, heap ~500 MB, 60 FPS. `buildTrees()` hľadá zónu stromu cez mriežku 250 m; `roadPoplars()` mení reálne stromy pri Tlmačskej ceste na topole po celej dĺžke, procedurálne topole len tam, kde reálny strom do 9 m nie je.
- **Tabule obcí (`src/city-limits.js`, `data/city-limits.js`):** 133 miest z OSM (`traffic_sign=city_limit`, Overpass – `tools/city_limits.py`), stred obce/časti z `place` určí smer do obce. Na každom mieste vpravo pre prichádzajúcich „začiatok“ (biela tabuľa, čierny okraj a meno; časť obce veľkým, obec menším pod ňou; maďarský názov z `name:hu`), na druhej strane „koniec“ s červeným šikmým pásom → 259 tabúľ (pri križovatke sa tabuľa vynechá). Stavajú ich dlaždice, stĺpiky majú kolíziu (`bldGrid`, typ `barrier`). Materiál Phong s `emissiveMap` (reflexná fólia) – svietivosť `.4·DN.L` (v noci len v reflektoroch). OSM nemá tabule pri každom vjazde – chýbajúce treba doplniť do OSM a pregenerovať.
- **Závory pri stojacom vlaku (`rail-extras.js`):** `railCrossingsOnRoute(R)` nájde priecestia na trase (poloha s); vlak v stave `wait` drží závory dole na priecestiach od svojho konca po 300 m pred čelom (ŽST Kľačany – priecestie 14 m pred čelom: závory sa už nezdvihnú počas zastavenia).
- **Okno s názvom obce (`updateVillageBanner`, city-limits.js; `#villageBanner` v levice-3d.html):** pri prejazde miestom tabule „začiatok obce“ smerom do obce (do 20 m od osi) sa na 3,2 s ukáže okno v štýle pauzy s názvom obce (časť obce veľkým, pod ňou obec / maďarský názov).
- **Reflektory vlakov (daynight.js):** `dnBuildTrainLights()` vytvorí vopred 2 sady (SpotLight 320 m + 2 kužele lúča 95 m, polomer 10 m + žiara 3 svetiel na čele), `dnUpdateTrainLights(on)` ich priradí idúcim vlakom (čelo = `curveAt(T.R.C, T.s)`). Lúč auta aj vlaku: spoločné `dnBeamGeo`/`dnBeamMat`.
- **Zvuk vlakov (`data/sfx-train.js`, `updateTrainAudio()` v audio.js):** z nahrávky `~/Downloads/Czechoslovak locomotive (series 750 ⧸ 753 ⧸ 754)….mp3` (18 s): motor 0,6–3,6 s (slučka 2,65 s), klepot vagónov 8,6–15,9 s (horná priepusť 220 Hz, slučka 6,95 s); hlasitosť vyrovnaná, konce prelínané. Motor len dieselové lokomotívy (`l742|l753|l754`, do 450 m), klepot vagóny (`coach|eas|tank|cont|hab`, do 220 m, rýchlosť prehrávania podľa rýchlosti vlaku). Motorové jednotky 861/813 a elektrická 362 zatiaľ bez zvuku.
- **Výber deň/noc v menu (`#timePick`, `START_TIMES`, `setStartTime` v main.js):** Deň = `DN.t=60` (dopoludnie), Noc = `DN.T*.7` (začiatok noci); scéna v menu sa prepne hneď, cyklus potom beží ďalej.

### 2026-11-29 – Claude Code (etapa 4: Mochovce na skutočnom mieste)
- **Vetva `linca`:** jej Mochovce boli na zlom mieste (48,17 / 18,53 – JZ od Levíc; skutočnosť ~11,5 km ZSZ pri Kalnej n. Hr.) a jej `sky.js` rušil stmievanie siluety zblízka – nič sa nezlučovalo, prevzatá len myšlienka štartu pri elektrárni a reaktorových budov v siluete.
- **Dáta:** budovy areálu z hlavného API OSM (`region_bld.py --api 48.235,18.43,48.272,18.485` → `--js data/region-bld.js --add`; nová voľba `--add` pripíše k existujúcemu súboru, `KEEP` má aj `man_made`, `tower:type`; `--api` berie aj komíny `man_made=chimney`). LLS ÚGKK v areáli elektrárne **nie je** (roof-trace ho vynecháva) – pridaných len 93 striech z okolia (`lidar_buildings.py --area -10600 -5000 1500` zo štvorca `-480000_-1280000`, `lidar_encode.py --region --add` – pripíše bloky textovo, pôvodný súbor nie je čistý JSON).
- **`world.js`:** budovy majú `man`, `tower`, `hgt` z OSM; komíny → `WORLD.chimneys` (stred, polomer, výška).
- **`src/mochovce.js`:** veže `tower:type=cooling` (`b.custom='moch-tower'`, kolízia ostáva z pôdorysu) – hyperboloid podľa OSM (125 m, päta 98 m, vrch 0,67), betón z `veze.skp`, 44 dvojíc šikmých stĺpov, nádrž, prekážkové svetlá; para z 6 veží (bloky 1–3), komíny 100 m s pruhmi z `mochovce.skp`. Materiály s vlastným slabším oparom (`mochHaze`) – veže sú vidieť do `MOCH_NEAR` = 1700 m aj za hmlou. Výšky a farby hlavných budov podľa id v `MOCH_BLD` (odhad z leteckých fotiek, cez `b.lid`), ostatné budovy areálu bielo/červené (`b.wallHex`, nový háčik v `bldEmit`).
- **Silueta (`sky.js`, `horizonTowers`):** veže už nie sú vrstva s paralaxou – každá sa kladie podľa skutočného smeru a vzdialenosti od kamery, 920 m pred kamerou (pred koncom hmly – terén skrytý v hmle ju nezakryje); z Levíc zveličené a rozostúpené ako doteraz (k=1), bližšie skutočná veľkosť; bližšie ako `MOCH_NEAR` ju nahradí skutočná veža. Pribudli 2 kvádre reaktorových budov (`MOCH.sil`).
- **Menu:** štart MOCHOVCE (cesta západne od veží blokov 1 a 2, auto otočené k nim).
- **Overenie:** `node --check` OK; headless Chromium s GPU – bez chýb, menu ~8 s, 60 FPS pri vežiach (~1,07 mil. trojuholníkov), snímky zblízka, z 2 km, z Kalnej, z Levíc, v noci.
- **Zostáva:** ~~plot, vrátnica, fasády~~ (hotové, pozri nižšie); geometria z .skp (SketchUp 2026, binárny `model.dat`) sa nepoužila.

### 2026-11-29 – Claude Code (model vrtuľníka Mi-8)
- **Zdroj:** `~/Downloads/Helicopter1.zip` – SketchUp 24 → COLLADA (`model.dae`, palce, Z hore, 48 655 trojuholníkov, 2 683 textúr `.tga` – SketchUp rozsekal textúru po plochách). Civilný náter: krémovobiely trup, modrý pruh cez okná, modrý koniec chvosta.
- **`tools/heli_mi8.py`** (potrebuje `pyfqmr`, napr. vo venv): vyhodí postavu „Lisanne“, duplicitné nádrže `_0` a vnútro kokpitu; každý diel zvarí, odstráni drobné súčiastky (< 15 cm) a zjednoduší kvadrikovo (`pyfqmr`) na vlastný cieľ (`TARGET`), otvorené valce (vzpery, kolesá) dorovná zhlukovaním vrcholov. Farba rohov = plošne vážený priemer textúry pôvodných plôch do 22 cm (pruh nie je zubatý). Listy rotorov sú kvádre (5 × hlavný, polomer 11,4 m, hĺbka 0,53 m; 3 × chvostový 1,54 m).
- **Náter ako policajná Felicia** (predvolené, `heli_mi8.py … police`; `original` = bielo-modrý z modelu): `police_livery()` premení farby na priamke krémová–modrá z textúry na bielu #f4f4f0 – zelenú #2a9d78 (aj prelínanie na okrajoch pruhu), sklo a čierne diely ostanú. Nápis POLÍCIA so znakom polície (ako na Felicii) – `decal.quads` nad pásom okien (dolu sú nádrže), v hre `heliMi8Decal()` (plátno, znak vždy bližšie k predku).
- **`data/heli-mi8.js`** (`LEVICE_HELI_MI8`, 77 kB): `body`/`rotor`/`tail` – Int16 cm + RGB rohov, `rotorAt`, `tailAt` (počiatok = os hlavného rotora, predok +z). Spolu 2 139 trojuholníkov (trup 1 905, rotor 142, chvost 92).
- **`src/helicopter.js`:** `heliMi8Build()` postaví `HELI.group`, `HELI.rotor` (točí sa okolo y), `HELI.tail` (okolo x); bez dát ostáva pôvodný procedurálny model.
- **Let:** rýchlosť 42 m/s (predtým 60), výška nad hráčom 25 m, inak 60 m (predtým 45/120), ale aspoň 14 m nad najvyššou strechou do ~50 m (`heliRoofClear()` – výška z LLS `b.lid` vrátane veží, OSM `hgt`, inak z podlaží); stúpa rýchlejšie ako klesá. Simulácia preletu cez mesto: nad strechami vždy ≥ 16 m, nad zemou 28–69 m.
- **Overenie:** `node --check` OK; headless Chromium s GPU – bez chýb, snímky zboku, zdola a v noci.
- **Svetlá vrtuľníka (`dnBuildHeliLights`/`dnUpdateHeliLights`, daynight.js):** body svetiel `HELI.lightPts` (Mi-8 aj záložný model). Pozičné sprity: červené vľavo (+x), zelené vpravo, biele na chvoste (v noci); zábleskové červené majáky hore na chvostovom nosníku a dolu pod trupom (striedavo ~1× za s, blikajú aj cez deň). Svetlomet pod nosom: SpotLight (vytvorený pri `dnInit`, počet svetiel sa nemení) + viditeľný kužeľ `dnBeamMat` (dĺžka = vzdialenosť k autu, max 200 m), mieri na hráča v noci, keď je do 450 m (plynulo od 370 m). Modré policajné majáky (`blueL`/`blueR` na bokoch kabíny pred pásom, `blueB` pod trupom): dvojité zábleskovanie vľavo/vpravo ako policajné auto (`policeBeacons`), bežné prelínanie – vidno ich aj cez deň.

### 2026-11-29 – Claude Code (areál Mochoviec: plot, brány, vrátnica, fasády)
- **Dáta `data/moch-site.js`** (`LEVICE_MOCH_SITE`, `tools/moch_site.py` – hlavné API OSM `/map`, Overpass bol preťažený): 48 plotov/múrov (`barrier=fence|wall`), 79 brán a závor (`gate`, `lift_gate`), obrys elektrárne (relácia 6046981 `power=plant`).
- **`buildMochSite()`:** pletivo 3 m s 3 ostnatými drôtmi (textúra na plátne, `alphaTest`), stĺpiky každé ~3 m (InstancedMesh), betónové múry 2,6 m; plot sleduje terén; spolu ~27 km. Otvor tam, kde je brána (3,4 m) alebo kde plot pretína cestu. Kolízia: kúsky plotu ako tenké obdĺžniky v `bldGrid` (typ `barrier`, id `mplot…`) – žiadna brána nie je zablokovaná. Brány na plote (44): 2 stĺpy + posuvné krídlo odsunuté pozdĺž plotu (otvorené); závory (6): stĺpik + červeno-biele rameno zdvihnuté.
- **`buildMochBuildings()`:** budovy v obryse elektrárne + väčšie (> 150 m²) v obdĺžniku `MOCH_AREA` (nie prístrešky/domy) majú `b.custom='moch-bld'` a nekreslí ich všeobecný kód: vlnitý plech (procedurálna textúra, farba vrcholu – červená/biela podľa `b.wallHex`), pásy priemyselných okien (textúra `WindowsIndustrial` z `mochovce.skp`, pridaná do `data/mochovce-tex.js` ako `windows`) – haly každých 8 m, kancelárie každé podlažie; betónový sokel sleduje terén pri každom rohu; pás pod strechou v druhej farbe; plochá strecha. Výška: `MOCH_BLD` / OSM / podlažia / podľa plochy (`mochBldHeight`). Vrátnica (`building=guardhouse`, pri stavebnom dvore) – presklená búdka so strechou s presahom. 159 budov v 4 zlúčených sieťach.
- Areál (budovy + plot) sa kreslí do `MOCH_SITE_R` = 3,2 km od stredu.
- **Okná v noci (`mochWinMat`):** `onBeforeCompile` na materiáli pásov okien – s `DN.uNight` svieti sklo (stred textúry) po úsekoch 6 m náhodne podľa miesta a výšky (~42 %, prevažne studené žiarivky, ~8 % teplé); vrátnica má vlastný materiál a svieti vždy.
- **Osvetlenie areálu (`buildMochLamps`):** 650 lámp – reflektory na 14 m stožiaroch po obvode elektrárne (každých 45 m, 5 m dnu od obrysu, svietia dnu, kruh 34 m) a lampy 8 m vpravo pri cestách vnútri (každých 34 m); nie v budove, na ceste ani bližšie ako 14 m k inej. Studené biele LED, vlastné materiály (`MOCH.lampM`), v noci ich zapína `updateMochovce` rovnako ako pouličné lampy; stĺpy majú kolíziu (`mlamp…`).
- **Overenie:** `node --check` OK; headless Chromium s GPU – bez chýb, štart Mochovce 60 FPS (~1,19 mil. trojuholníkov, 584 volaní), snímky haly, plotu, závory, vrátnice.
- **Pozor:** komentár za kódom na tom istom riadku zhltol `site.add(gp)` (závory chýbali) – opravené.

### 2026-11-29 – Claude Code (nočné okná vlastných fasád v Leviciach a Kľačanoch)
- Vlastné fasády kreslené na plátne (stanica Levice, plaváreň, vežiaky, poliklinika, Družba, Tesco, kostol, škola, DUO, COOP, obecný úrad, ŽST Kľačany…) v noci svietia oknami ako bežné budovy.
- `facWinMark(g,x,y,w,h,shop)` (buildings.js) zapíše obdĺžnik okna do `g.canvas._win`; volajú ho `glassRect`, okno stanice (landmarks.js), pásové okná polikliniky (po module 1,25 m), okná vežiakov, sklo foyer Družby (`shop` = svieti častejšie), `klcGlass`, `klcWindow`, žalúzie školy (klacany.js). **Nové okno na vlastnej fasáde treba kresliť cez tieto funkcie alebo zavolať `facWinMark`.**
- `dnPatchFacade()` (daynight.js) – pri prehľadávaní scény (`dnScanTint`, aj pre neskôr pridané siete) materiálu s plátnom s `_win` pridá masku (`dnFacadeMask`: R = okno, G = náhoda pre každé okno, B = výklad) a `onBeforeCompile`: s `DN.uNight` svieti ~38 % okien (výklady ~85 %), teplé/studené ako bežné budovy. Textúry bežných budov (`BLD_TEX`) sa preskočia.
- Overenie: headless Chromium s GPU v noci – 109 materiálov fasád upravených, bez chýb; snímky stanice, vežiaka, polikliniky, Družby, kostola, školy a DUO.


### 2026-11-29 – Claude Code (oprava stien budov v Mochovciach)
- Budovám areálu chýbali steny: `mochQuad()` (mochovce.js) skladal trojuholníky v opačnom poradí, takže steny smerovali dnu a zvonku ich orezal back-face culling (bolo vidno len vnútro vzdialenejších stien). Otočené poradie – opravuje steny budov, sokel, pásy okien, hranu strechy vrátnice aj obe strany betónových múrov plota.
- Overenie: headless Chromium s GPU – snímky zo zeme a zhora, bez chýb.
- **Štart MOCHOVCE** pri Energolande (`mochSpawn()`): najbližšia cesta k smerovníku OSM „Mochovce, Energoland“ (48.2561974, 18.4545497 – hlavný vstup so zastávkami, budova Energolandu v OSM nemá meno), auto otočené k vežiam blokov 1 a 2.
- **Plot areálu:** múry boli zvonku neviditeľné (rovnaká chyba v `mochQuad`); pletivo zďaleka mizlo – mipmapa textúry má priehľadnosť ~0,28 a `alphaTest` bol 0,3 → teraz 0,08 (`depthWrite:false`), z diaľky sivý závoj; posuvné krídla brán sa nepridávali (komentár za kódom zhltol `site.add(leaf)`).

### 2026-11-29 – Claude Code (letisko Tekovský Hrádok)
- **`src/letisko.js`**, volá sa v `boot()` hneď po `mochInit()` (hangár sa musí vyňať z bežných budov pred `tilesInit`). Zdroje: OSM (obrys `aeroway=aerodrome` 221303284, dráha 32660012 – ~472 m, rolovacie dráhy 32660013/14, hangár = budova 32660015, 75 × 14,5 m) a ortofoto ZBGIS 2023 (WMS `zbgis_ortofoto_wms`) – dráha 12 m s rozšírením 28 × 28 m a pruhmi prahu na JV konci, plocha 50 m pred hangárom, plocha pri vjazde z obce (`lztOrtho(px,py)` prepočíta pixel výrezu na herné metre).
- Plochy ležia na teréne ako cesty (`lztDrape`: triangulácia + delenie trojuholníkov ≤ 6–8 m, Phong bez lesku, `depthWrite:false`, `polygonOffset`): tráva s pokosenými pásmi `renderOrder` 1, betón 2, biele značenie 3 (prahové pruhy, prerušovaná stredová čiara; čísla dráhy sa nekreslia – na ortofote nie sú).
- Hangár (`buildLztHangar`): 5 polí s valenou strechou (os spredu dozadu), biely plech (`mochPlateTex` z mochovce.js), vpredu posuvné vráta, druhé pole otvorené s lietadlom vnútri; kolízia z pôdorysu OSM. Dve zaparkované všeobecné hornoplošné lietadlá (`lztPlaneModel`, kolízia trupu), veterný rukáv 24 m od osi dráhy.
- Budova OSM 73712358 v tráve už nestojí (na ortofote betónová plocha) → `ghost` + betón.
- Menu: štart TEKOVSKÝ HRÁDOK – na prahu dráhy (JV koniec), auto smeruje po dráhe.
- Overenie: `node --check` OK; headless Chromium s GPU – bez chýb, 60 FPS (~0,71 mil. trojuholníkov), snímky zhora, pred hangárom, na dráhe, v noci.

### 2026-11-29 – Claude Code (stíhačka MiG-29, hangár podľa fotiek)
- **Hangár letiska** (`buildLztHangar`, letisko.js) prerobený podľa fotiek zo Street View: 4 polia so sedlovou strechou (odkvap 5,9 m, hrebeň 8,9 m), zľava (SZ koniec) biele pole s okienkami, modré vráta, biele vráta, modré vráta; krajné štíty biele so siluetou lietadla (`lztJetLogo`), stredné modré; pás pod štítmi modrý / biely s nápisom LITTEAM; boky biele s modrým pásom. Poradie polí podľa smeru dráhy (`LZT.rdir`). Lietadlo v hangári odstránené (vráta sú na fotkách zatvorené).
- **`src/jet.js` – MiG-29:** model z prierezov (`jetLoft`) a plochých dielov (`jetSlab`): trup s radómom, nosný trup, gondoly motorov s nasávaním a dýzami, krídla s LERX, stabilizátory, 2 vyklonené kýly, kabína, podvozok (G ho zasunie), forsáž (aditívne kužele), pozičné svetlá. Kamufláž = plátno so štvorčekmi v 3 odtieňoch sivej (`jetCamoTex`, NearestFilter), nízkoviditeľné štátne znaky a číslo 0921 (z fotky). Počiatok modelu 2 m nad zemou (kolesá na y = −2), predok +z.
- **Štart TEKOVSKÝ HRÁDOK = stíhačka:** `setStartPlace` volá `jetEnable(key==='letisko')` – auto sa skryje, slučka volá `jetUpdate` namiesto `physics`, `jetCamera` namiesto `updateCamera`, motor auta stíchne (`jetSound` – šum cez filtre + dunenie forsáže). `car.x/z/y` sleduje stíhačku (dlaždice, chodci…), `car.vx/vz = 0` (nikoho nezrazí); dlaždice majú vtedy +2 ms na snímok. R = späť na dráhu, V nefunguje, nápoveda vpravo dole sa prepne.
- **Let (arkádový):** rýchlosť pozdĺž nosa (ťah PgUp/PgDn + forsáž Shift − odpor − tiaž do kopca; R = raketa, návrat na dráhu len po havárii), výškovka W/S alebo ↑/↓ (nos dole/hore), náklon A/D alebo ←/→ v lokálnych osiach, Q/E smerovka, koordinovaná zákruta ω = g·tan φ / V; pod pádovou rýchlosťou (`JET_VS` 62 m/s) klesá a nos padá; na zemi riadenie predným kolesom, nos hore od `JET_VROT`, vzlet na ~380 km/h (~170 m rozjazdu na 472 m dráhe). Pristátie s podvozkom pri klesaní < 7 m/s, malom náklone; inak havária (aj budova s `b.yT`, chladiaca veža, komín) → výbuch, po 3,5 s nová stíhačka na dráhe. Strop ~600 m nad terénom (vyššie zem zmizne v hmle), hmla sa s výškou posúva ďalej.
- Overenie: headless Chromium s GPU – simulované klávesy: rozjazd, vzlet, stúpanie, zákruta, let vo výške, havária a obnova; bez chýb, 60 FPS.

### 2026-11-29 – Claude Code (cutscéna: jadrový hríb nad Mochovcami)
- **Spúšťač:** `jetHitObstacle()` (jet.js) – náraz stíhačky do budovy z `MOCH_REACTOR_IDS` (hlavné výrobné bloky 3+4, 1+2 a ich prístavby) → najprv bežný výbuch stíhačky (`jetCrash`, ~2 s, kamera za stíhačkou), potom `mochBoomStart(b)` (čaká v `JET.reactor`). Budovy areálu Mochoviec (vlastná geometria `buildMochBuildings`) teraz nastavujú `b.yT` → stíhačka do nich narazí (predtým cez ne preletela).
- **Cutscéna (`src/moch-boom.js`, ~15,5 s):** kamera na streche najvyššej budovy nemocnice v Leviciach (poliklinika, ~75 m n. t.; okraj strechy smerom k Mochovciam, oči 2,6 m nad strechou), filmové pruhy, titulok „Levice – strecha nemocnice“, HUD skrytý (`body.cutscene`). Po 1,6 s biely záblesk a oranžový opar (`#cutFlash`), hríb zo spritov (stĺp, prstenec klobúka v 2 vrstvách, kupola, prízemný prstenec, ohnivá guľa; dym + aditívna oranžová žiara, ktorá slabne) rastie do ~3,7 km (skutočná veľkosť, skupina zmenšená na vzdialenosť – stojí ~935 m pred kamerou v smere siluety reaktorovej budovy na horizonte, mimo hmly), pomalé priblíženie (FOV 48 → 34), dunenie s oneskorením a otrasom kamery, stmavnutie a nová stíhačka na dráhe. Medzerník / Enter / Esc preskočí, R ukončí. Obláčiky oblohy v smere hríbu sa počas cutscény skryjú.
- **Pozor:** pri komentároch za kódom na tom istom riadku som zase dvakrát zhltol kód (`g.add(sock)`, `G.add(s); return s;`) – po každej úprave skontrolovať `node --check` aj výsledok v hre.
- Overenie: headless Chromium s GPU – stíhačka nastavená pred reaktorovú budovu blokov 3+4 → cutscéna od začiatku po koniec, návrat na dráhu, bez chýb.

- **Ukazovateľ plynu stíhačky:** v paneli vľavo dole sa žltý pás (ľavý okraj `#panel`) pri stíhačke mení na stĺpec plynu `#thrBar`/`#thrFill` (výška = `JET.thr`, oranžový so žiarou pri forsáži), pod údajmi „Plyn 54 % / FORSÁŽ“ (`#thrTxt`) namiesto nitra. Prepína trieda `body.jet` (`jetEnable`), aktualizuje `jetThrottleHud()` (len pri zmene). Na mobile je pás navrchu panelu a plní sa zľava doprava.
- **Názov obce pri prelete stíhačkou** (`villageFlyUpdate`, city-limits.js): obce a ich časti z OSM `place=town|village|suburb|hamlet` (`data/places.js` = `LEVICE_PLACES` z `tools/places.py`, Overpass; 75 miest, `neighbourhood` – sídliská Levíc – sa nepoužijú). Bublina `#villageBanner` sa ukáže pri vlete do polomeru miesta (mesto 1 300 m, obec 650, časť 500, osada 350; najbližšie vzhľadom na polomer), znova až po vzdialení na 1,4× polomeru alebo pri inom bližšom mieste. Pod názvom maďarský názov, pri časti obce aj obec. Len vo vzduchu (nie na dráhe, po havárii, v cutscéne); autom ostávajú tabule obcí ako doteraz.

### 2026-11-30 – Claude Code (rakety, dohľad a minimapa v lietadle, oficiálne maďarské názvy)
- **Rakety (R, jet.js):** `jetFire()` – striedavo spod krídel, po 0,25 s zapáli motor (do 700 m/s), dymová stopa (bazén 400 spritov `JET_MIS.puffs`), zásah sa hľadá po krokoch 3 m (`jetObstacleAt` – zem, budovy s `b.yT`, veže, komíny; spoločné so zrážkou stíhačky). Výbuch = `jetMakeBoom`/`jetBoomStart` (bazén, 1,4× väčší ako havária), zvuky `jetSfx('launch'|'boom')`. Zásah reaktorovej budovy → po 1,8 s cutscéna s hríbom (`JET.reactorHit`). R už nevracia na dráhu (auto: R = späť na cestu ako doteraz).
- **Dohľad v lietadle:** `jetEnable` nastaví `TILES.R_LOAD` 2 500 m (mobil 1 500), `R_KEEP` +300; hmla v `jetUpdate` podľa výšky do `R_LOAD−100` (na zemi 1 500 m). Prstenec kopcov na horizonte sa zväčší za koniec hmly (`updateHorizon`), silueta veží stojí pred koncom hmly (`horizonTowers`: `Rt = fog.far−30`). Strop 1 000 m nad terénom (mobil 600). Cutscéna vracia bežnú hmlu (`jetFogReset`). Výkon: 166 dlaždíc, ~0,92 mil. trojuholníkov, 60 FPS, heap ~460 MB.
- **Minimapa v lietadle (hud.js):** vrstva `MINI_FAR` (0,036 px/m ≈ 6 km na šírku, štvorce 3 km, bez budov a poľných/servisných ciest), názvy obcí (`miniFarMarks`: obce z `VILLAGE_FLY`, ✈ letisko, ☢ Mochovce), mierka `miniScaleBar` vľavo dole (aj pri aute).
- **Maďarské názvy:** len obce s oficiálnym dvojjazyčným označením podľa prílohy nariadenia vlády č. 35/2023 Z. z. (≥ 15 % maďarskej menšiny) – `data/hu-names.js` z `tools/hu_names.py` (okres Levice: 53 obcí, 37 častí). `officialHuName(obec, časť)` (city-limits.js) používajú tabule obcí aj bublina pri prelete; OSM `name:hu` sa už nepoužíva (mali ho aj Hronské Kľačany, Levice, Tlmače…).

- **Model MiG-29 podľa trojpohľadu** (`buildJet`): rozmery z výkresu (dĺžka so sondou 17,4 m, rozpätie 11,36 m, výška 4,73 m; ~88,6 px/m) – radóm so sondou, predný trup s kabínou splošťujúci sa do chrbta, plochý nosný trup, dlhý LERX od kabíny v jednom diele s krídlom, gondoly motorov pod trupom (osi ±0,79 m) so šikmými nasávaniami, dýzy medzi chvostovými nosníkmi (±1,69 m), kýly na nosníkoch vyklonené 8° von, stabilizátory za krídlom. z = 0 pri koreni krídla, y = 0 os trupu, zem y = −2 (počiatok, kamera, kolízie a rakety bez zmeny).
- **Rýchlosť a zvuková bariéra:** odpor `kd=13/JET_VMAX²` – plný plyn vyrovná odpor pri 250 m/s (900 km/h), forsáž pridá ťah na vyrovnanie pri `JET_VAB` 403 m/s (~1 450 km/h, M 1,17). Pri prekročení `JET_MACH` (343 m/s) vo vzduchu: `jetSonicBoom()` (dve N-vlny 0,1 s po sebe + doznievajúce dunenie), otras kamery (`JET.shake`), hláška; hysterézia 15 m/s. Parný kužeľ (`JET.vapor` – otvorený kužeľ s prúžkami okolo trupu) a hmla nad krídlami (`JET.wingVapor`) sú viditeľné v transonickej oblasti (Gauss okolo M 1, σ 0,06) a 1,6 s po prekonaní bariéry. V paneli Machovo číslo („100 % · M 0,67“).
- **Kamera stíhačky:** uhladzuje sa len poloha voči stíhačke (`JET.camOff`), nie poloha v svete – pri vysokej rýchlosti predtým zaostávala o desiatky metrov.
