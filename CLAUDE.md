# Levice 3D – poznámky pre pokračovanie

Celá hra je jeden súbor `levice-3d.html` (~7 MB), funguje offline (nič sa nesťahuje). Komentáre a texty v hre sú po slovensky.

## Štruktúra súboru (bloky `<script>` v poradí)
1. Three.js r128 (minifikované, globálne `THREE`)
2. `THREE.GLTFLoader` z three@0.128.0 (examples/js) – na modely áut
3. `window.LEVICE_CAR_GLB_M5`, `window.LEVICE_CAR_GLB` – modely BMW M5 a Peugeot 307 (GLB → gzip → base64; normály kvantované na int8, KHR_mesh_quantization)
4. `window.LEVICE_OSM` – OSM dáta v kompaktnom tvare `{w:[[id,tags,delty mikrostupňov…]]}`; okrem ciest/budov aj POI (`poi`), trasy liniek MHD (`busline`, `to`, zastávky `st`) a priechody (`xing`)
5. `window.LEVICE_SOUNDTRACK` – 8-bit slučka (wav base64)
6. `window.LEVICE_DEM` – terén DMR 5.0, mriežka 8 m, ±1600 m
7. hlavný skript hry (`'use strict'`, ~3700 riadkov)

## Dôležité časti hlavného skriptu
- súradnice: `project(lat,lon)`, x = východ, z = juh; auto: smer `h`, dopredu (cos h, sin h), vpravo (−sin h, cos h); modely majú predok +z, `rotation.y = π/2 − h`
- výšky: `groundH(x,z)` terén, `surfaceH(x,z,refY)` mostovka/nájazd/terén s kontinuitou
- mosty: `prepareBridges()` → `rampChains()` (most + 45 m nájazdy = jeden hladký profil, cesty sa na konci nájazdu delia), `shapeTerrain()` (zarovná DEM), `reindexRoads()`
- autá: `CAR_MODELS` (p307, m5: výkon, maximálka, nitro, otáčky), `loadCarKit()`, `useCar()`, kláves V = `nextCar()`
- fyzika: `physics(dt)` – arkádový bicyklový model z testovacej plochy (claude.ai artefakt „Peugeot 307 a BMW M5 – jazda“), volaná 2× za snímku; pruženie karosérie v `updateCarMesh()`
- autobusy Arriva: `buildBusLines()` / `updateBuses()` – jazdia po skutočných trasách liniek MHD
- chodci: `buildWalkways()`, `updatePeds()` – cez ulicu len po zebrách (`WORLD.xings`)

## Postup pri úpravách
- upravuje sa priamo tento HTML; pred väčšou zmenou si urob zálohu
- kontrola syntaxe: vytiahni posledný `<script>` do .js a spusti `node --check`
- testy v headless Chromiu (Playwright) s `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`, sieť zablokovaná (`page.route(/^https?:/, r=>r.abort())`); hra je pripravená, keď `state==='menu'`; swiftshader má ~3 fps, preto simuluj priamo volaniami `physics()`, `updatePeds()`, `updateBuses()`, `updateCarMesh()`
