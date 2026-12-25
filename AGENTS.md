# Levice 3D – zdieľaný kontext pre agentov (Claude Code & Antigravity)

> [!IMPORTANT]
> **Jazyk:** S používateľom komunikuj a všetku dokumentáciu, komentáre v kóde a herné texty píš **výhradne po slovensky**. Kód, názvy premenných, funkcií, súborov a príkazy v termináli zostávajú v angličtine.

> Podrobné technické poznámky k subsystémom a história práce sú v [notes.md](notes.md) – čítaj ho, keď potrebuješ detaily ku konkrétnej časti (hľadaj podľa súboru alebo funkcie), nie celý.

## Čo je to za projekt

3D hra v prehliadači – voľná jazda po Leviciach a okolí (~620 km², obce v okrese Levice, Tlmače, Mochovce, letisko Tekovský Hrádok) autom, traktorom aj stíhačkou MiG-29. Svet je postavený zo skutočných dát (OSM, terén DMR, strechy LLS a stromy DMP ÚGKK SR, ortofoto ZBGIS), pamätihodnosti sú modelované procedurálne podľa fotiek. Okrem toho NPC premávka, autobusy, vlaky, polícia s vrtuľníkom, deň/noc, PVO Mochoviec a pod.

Technológie: **Three.js r128**, **Web Audio API (AudioWorklet)**, čistý JS bez build kroku. Hra funguje **úplne offline** zo súboru (`file:///.../levice-3d.html`) – všetko sa načítava cez `<script src>` v pevnom poradí, nič cez `fetch`.

## Štruktúra repozitára

- `levice-3d.html` – hlavný HTML/CSS (úvodná obrazovka, načítavacia obrazovka, menu, HUD, dotykové ovládanie); na konci zoznam `<script src>` v pevnom poradí
- `index.html` – vstupná stránka / presmerovanie
- `scenar.md` – celý scenár príbehu (dialógy, úlohy, nápisy, opisy scén) na čítanie a úpravy; s textami v `src/` ho zosúlaďuje `tools/screenplay.py`
- `lib/` – `three.min.js` (r128), `GLTFLoader.js`
- `data/` – zakódované dáta ako JS globály `window.LEVICE_*` (OSM, terén, LLS, stromy, ortofoto, modely áut, zvuky, hudba (`music-carol.js` – koleda do zimného menu z `tools/carol.py`), nahrávky hlasov `vox.js`, mapa z rokov 1920–1934 `history.js`, opravy sídlisk `estates.js`, farby striech `roof-colors.js`, zjednodušené autá na parkoviská `parked.js`); generujú ich skripty v `tools/`
- `src/` – moduly hry (`'use strict'`, jeden zdieľaný globálny rozsah), štart cez `boot()` v `src/main.js`
- `media/` – videá načítavacej obrazovky: `nacitanie.mp4` (leto) a `nacitanie-zima.mp4` (zima, `SEZONA=zima`), hra vyberie podľa ročného obdobia (nahráva `tools/loadclips.js`; pri zmene vzhľadu sveta sa dá nahrať znova)
- `tools/` – Python/Node skripty na prípravu dát (`bundle.py`, `region_*.py`, `lidar_*.py`, `dmp_*.py`, `engine/*.py`, `voices.py` – hlasy z neurónových modelov, `vox_espeak.py` – núdzové hlasy z eSpeaku a zoznam viet, `screenplay.py` – `scenar.md` ↔ texty misií (`screenplay.base` je jeho kópia z posledného zosúladenia), `history_map.py`, `estates.py`, `roof_colors.py`, `parked_cars.js` – zjednodušené autá na parkoviská, …), modely hlasov `tools/voice-models/` (1,6 GB, v `.gitignore`), hranica mapy `tools/hranica.gpx`
- `dist/` – výstup `bundle.py` (v `.gitignore`)

### Moduly v `src/` (v poradí načítania)

| Oblasť | Súbory |
|---|---|
| Základ | `util.js` (pomocné funkcie, `project`), `person.js` (model človeka a kreslenie davu `prsFlush`), `actors.js` (`act*`: samostatné postavy príbehu a osádky – pózy, chôdza, rekvizity), `ik.js` (`ik*`: inverzná kinematika hráča pešo a postáv príbehu – chodidlá držia miesto na zemi, členky, panva, dlane na cieľoch; dav ju nemá), `world.js` (`buildWorld`, OSM → cesty/budovy, `groundH`), `lanes.js` (jazdné pruhy podľa OSM: `roadHW(r)` polovičná šírka vozovky, `roadLane(r)` poloha pruhu, čiary, šípky, cyklopruhy), `streets.js` (povrchy ciest a terénu v shaderi, obrubníky, nárožia križovatiek, pešie chodníky z OSM, parkoviská), `scene.js` (scéna, zem a cesty dlaždíc), `tiles.js` (dlaždice 400 m, `sceneAdd`), `batch.js` (statické zlučovanie, `FOG_CULL`, `DETAIL_CULL`), `texmem.js` (uvoľňovanie pamäte: dáta po štarte, textúry na mobile) |
| Budovy a krajina | `buildings.js` (fasády, strechy, stromy, obchody), `bld-detail.js` (dvere, odkvapy, komíny, atiky, rímsy, hĺbka okien a loggií v shaderi), `bridges.js` (mosty, `surfaceH`), `forest.js` (lesy; `forestCompute` beží v pracovných vláknach – bez THREE a globálov), `sky.js` (horizont, obloha), `daynight.js` (cyklus dňa, lampy, svetlá), `water.js` (hladiny Hrona, jazier a potokov s vlnami, koryto v teréne), `power.js` (elektrické vedenia), `city-limits.js` (tabule obcí), `roundabouts.js`, `knock.js` (zraziteľné lampy/stromy/tabule), `shadows.js` (tiene stromov len z okolia, na mobile tieňová mapa každý 2. snímok a škvrna pod autom, jednoduchšie vzdialené stromy), `quality.js` (kvalita obrazu nízka/stredná/vysoká: dohľad, tiene, počty NPC; `qual()`, klávesa Q v menu), `winter.js` (`zim*`: zima – sneh v shaderoch cez `zimPatch(materiál, druh)`, listnáče bez lístia, vločky; voľba v menu, klávesa Z, `?zima`/`?leto`) |
| Pamätihodnosti | `landmarks.js` (stanica, Družba, poliklinika, námestie, Deska bar…), `castle.js` (hrad), `klacany.js` (Hronské Kľačany), `mochovce.js`, `letisko.js`, `ses.js` (SES Tlmače, Textilka), `seps.js` (ESt Levice – rozvodne 400 kV a 110 kV), `seps-dur.js` (ESt Veľký Ďur – rozvodňa 400/110 kV), `monuments.js` (tank v Kalnej, sídlisko Vinohrady), `estates.js` (`est*`: sídliská Levíc – zbúrané budovy, výšky a farby panelákov, schodiskové veže, krčma Varadero), `siklos.js` (pamätník a rozhľadňa Šiklóš na Vápniku, pešo sa dá vyjsť hore), `barracks.js`, `sports.js`, `namestie.js`, `square.js` (`sqr*`: Námestie hrdinov – dlažba, bazény, suchá fontána, pergoly, pamätník), `xmas.js` (`xms*`: vianočné trhy, stromček a ozdoby na lampách v zime namiesto protestu), `public-art.js` (sochy a plastiky), `churches.js`, `village-marks.js` (Kalvária Levice, synagóga, Borosov dom, Drexlerov dom, Cirkev bratská, sv. Ján Nepomucký, prícestné kríže), `fuel.js` (benzínky: prístrešky, stojany, predajne, cenníky; výbuch po náraze do stojana), `water-towers.js` (vežové vodojemy), `memorials.js` (vojnové pomníky v obciach), `coop.js` (areály družstiev: maštale, haly, silá), `silo.js` (obilné silá na okraji Levíc), `region-marks.js` (kaštiele Bardoňovo a Kalinčiakovo, dom Engel, hvezdáreň, kúpalisko Margita-Ilona, vysielače), `region-works.js` (priehrada Veľké Kozmálovce, hať a MVE Nový Tekov, čističky, solárne parky, továrenské komíny, amfiteáter Tlmače, Dom bojovej slávy, hrobka Kelecsényi, Koháryho kaplnka), `fountain.js` (fontána so súsoším anjelov v Kozárovciach), `kozarovce.js` (námestie v Kozárovciach: dlažba, parkovanie, kvetináče), `stations.js` (železničné stanice a zastávky okolia, všeobecný tvar), `graffiti.js` (nástrek dosa, dyspo, sahr na panelákoch Vinohrady), `shops.js` (Perec, OD Pokrok, City Park, Lidl, hotel Rozkvet), `atom.js` (`hat*`: komplex hotela Atóm v podobe pred rekonštrukciou), `upsvar.js` (`ups*`: úrad práce na Štúrovej), `biedronka.js` (Biedronka v centre a spoločné pomôcky `biedKit`, `biedFrame`), `vinohrady.js` (Billa a galéria, druhá Biedronka, skatepark, ihrisko), `junior.js` (CK Junior), `mcdonald.js` (McDonald's pri pumpe Tesco, úprava ciest `mcdPatchRoads`), `benadik.js` (kláštor Hronský Beňadik: bazilika, krídla, bašty, nádvorie; hradby a severná brána sú v `churches.js`) |
| Vozidlá a postavy | `cars.js` (modely áut, `CAR_MODELS`, `CAR`), `car-nula.js` (model 4nuly A3), `physics.js`, `damage.js` (`dmg*`: po náraze preliačené plechy a vysypané okná na jeho strane, `dmgRepair` auto opraví), `peds.js`, `buses.js`, `train-models.js` (`trm*`: modely rušňov, jednotiek a vozňov, `TRAIN_TYPES`, farby `TC`), `trains.js`, `rail-extras.js` (závory, trakcia), `rail-humps.js` (vyvýšené priecestia, `xcH`), `signals.js` (semafory podľa OSM: `sigLimit` pre vozidlá, `sigPedRed` pre chodcov), `traffic.js` (NPC autá), `parked.js` (`pkd*`: zaparkované autá na parkoviskách, dá sa do nich naraziť aj nastúpiť), `hummer.js`, `phantom.js`, `farm.js` (kombajn, Zetor), `trucks.js` (ťahač s kĺbovým návesom), `vehicles.js` (`veh*`: hrateľná sanitka, hasiči, polícia, Hummer, Phantom, limuzína; nastupovanie pešo `vehBoardFind`, nápovedy kláves `VEH_HINT`), `bmx.js` (BMX: šliapanie, triky, grind, pády, skejtpark, streľba), `bvp.js` (BVP-2: pásy, veža, tri zbrane, plávanie, drvenie áut), `heli-fly.js` (`hfl*`: Mi-8 pre hráča), `train-drive.js` (`trd*`: riadenie vlaku), `arms.js` (`arms*`: strely, bomby, výbuchy, zásahy a stav vozidla `VHP`), `cyclists.js`, `rescue.js` (sanitka k zraneným chodcom, hasiči k vrakom a horiacim autám) |
| Polícia | `police.js` (graf ciest, A*, zatknutie), `police-units.js`, `police-cops.js` (policajti pešo – strieľajú po hráčovi pešo), `helicopter.js` (Mi-8, heliport), `safehouses.js` (`safe*`: úkryty – garáže s bránou, `SAFE_SPOTS`) |
| Lietadlá | `jet.js` (MiG-29, letový model, HUD), `l39.js` (L-39: letový model, prístrojová doska, autopilot), `cockpit.js` (pohľad z kabíny MiG-29 a L-39, klávesa I: `ckpOn`, interiér, živé prístroje), `jet-lock.js` (zámok, navádzané rakety), `sam.js` (LZP1, PVO, svetlice), `satellite.js` (pohľad nad 1 km), `moch-boom.js` (cutscéna), `missions.js` (misie, J v lietadle: ostrý štart, umlčanie PVO, Wild Weasel, Obrana Levíc, slalom nad Hronom, strelnica, letecký deň; rekordy v `localStorage`), `shahed.js` (misia Obrana Levíc: nočný nálet dronov Shahed a striel Kalibr, kanóny ZU-23-2 na panelákoch), `airliners.js` (dopravné lietadlá podľa skutočných preletov, `data/airliners.js` z `tools/airliners.py`), `police-migs.js` (dva policajné MiGy po zostrelení dopravného lietadla) |
| Príbeh a história | `story.js` (`sto*`: jadro misií – časti a kontrolné body, úlohy, postavy, nepriatelia, autá, filmové scény, trasy, ponuka misií na mape `stoContacts`, postup v `localStorage`), `story-places.js` (`stp*`: Dodova dielňa – autoservis na Kasárenskej, predajňa Lidl zvnútra), `story-factory.js` (`stf*`: hala Závodu Fušer zvnútra, misia `zf`), `story-missions.js` (`stm*`: obsadenie a 24 misií príbehu), `story-intro.js` (`sti*`: príchod vlakom, domov hrdinu na Vinohradoch, zamknutá dielňa; po `hist-missions.js`), `vox.js` (hlasy postáv, chodcov a policajného amplióna, titulky), `history.js` (`hist*`: svet podľa mapy z rokov 1920–1934), `warbirds.js` (`wbd*`: B-534 a Bf 109 pre hráča, CR.32 a Jak-9 ako protivníci), `hist-missions.js` (`hsm*`: misie 1938 a 1945) |
| UI, zvuk, ostatné | `hud.js` (minimapa, veľká mapa), `audio.js` (motory, hudba), `carol.js` (`carolRender`: zimná koleda do jazdy zo zvukov hlavného beatu), `load-video.js` (zábery z hry na načítavacej obrazovke; kreslené scény sú záloha, `?kreslene` ich vynúti), `load-sound.js`, `menu-music.js`, `menu.js` (menu v troch krokoch, `MENU.phase`: `mode` príbeh alebo voľná jazda, `veh` výber vozidla s točiacimi sa modelmi, `place` výber miesta s náhľadom), `retro.js` (retro filter – vzhľad „pohľadnica“), `film.js` (`film*`: voliteľný filmový obraz – skutočná obloha, opar, žiara, lúče, rozmazanie pohybom; voľba v menu, klávesa F, `?film`/`?film=0`; len počítač), `dev.js` (režim vývojára), `hitbox.js` (obrysy kolízií a výpis nárazov, F3 aj počas jazdy), `race.js` (preteky A → B so súpermi), `jumps.js` (skokové výzvy: meranie skokov, medaily, zoznam J, rekordy v `localStorage`), `onfoot.js` (hráč pešo: vystúpenie z auta, chôdza, pištoľ), `main.js` (stav hry, ovládanie, `loop()`, `boot()`) |

## Spustenie, build a testy

- **Hra:** otvoriť `levice-3d.html` v prehliadači (stačí `file://`). `?go` preskočí úvodnú obrazovku „HRAJ“, `?dev` spustí režim vývojára.
- **Kontrola syntaxe:** `for f in src/*.js; do node --check "$f"; done`
- **Jednosúborový build** (len keď o to používateľ požiada): `python3 tools/bundle.py` → `dist/levice-3d-jeden-subor.html`
- **Testy – headless Chromium (Playwright):**
  - **Vždy cez GPU:** `--use-angle=gl --ignore-gpu-blocklist --enable-gpu` (stroj má GTX 1060). **Swiftshader nepoužívaj** – vykresľuje procesorom a zaťaží 13+ jadier. Ak GPU v teste nefunguje, zastav a povedz to používateľovi, neprepínaj na swiftshader.
  - Naraz beží najviac jeden headless Chromium; po teste ho zatvor (`browser.close()`), nenechávaj bežať procesy na pozadí cez `nohup`.
  - Test spúšťaj **v popredí** a počkaj na jeho koniec, nie na pozadí (`&`) s odhadnutým `sleep`: `cd /tmp/levice && timeout 300 nice -n 10 node run.js test.js > test.out 2>&1; cat test.out` (`timeout` ho zastaví, keby sa zasekol).
  - Sieť zablokovať (`page.route(/^https?:/, r=>r.abort())`). `?go` → hra pripravená pri `state === 'menu'`.
  - **Režim vývojára:** `?dev`, počkať na `state === 'dev'` (bez auta, hudby a NPC, voľná kamera). `DEV.view(x,z,h, tx,tz,th)` alebo `DEV.gotoLL(lat,lon,{h})` + `DEV.lookAt(…)`, potom `await DEV.settle()`; `DEV.panel(false)`, `DEV.retro(false)` (čisté snímky), `DEV.npc(true)`, `DEV.time('night'|'day'|'dusk'|'dawn')`, `DEV.fog(false)`, `DEV.hitbox(true)`, `DEV.info()`.
- **Nasadenie:** GitHub Pages (`.github/workflows/pages.yml`) samo doplní `?v=<sha1>` ku `<script src>` – v repozitári nechávaj odkazy bez verzie.

## Pravidlá

1. **Globálny rozsah a poradie:** kód vykonávaný pri načítaní súboru nesmie volať funkciu ani použiť `const`/`let` zo súboru načítaného neskôr. Nový modul pridaj do zoznamu `<script src>` v `levice-3d.html` na správne miesto.
2. **Jedinečné názvy:** rovnaký názov funkcie potichu prepíše starší – pomocné funkcie pomenúvaj opisne s predponou modulu.
3. **Dlaždice:** obsah dlaždice pridávaj cez `sceneAdd(o)` (nie `scene.add`); zdieľané materiály a geometrie musia mať `userData.shared = true`.
4. **Komentáre:** po slovensky, stručne, vysvetľuj prečo. **Komentár za kódom patrí na úplný koniec riadku** – opakovane sa stalo, že kód vložený za `//` zmizol (závory, forsáž, vrtuľník…). Po každej úprave: `node --check` a overiť v hre.
5. **Súradnice:** `project(lat, lon)` → `x` = východ, `z` = juh. Smer auta `h`, dopredu `(cos h, sin h)`, modely majú predok `+z` (`rotation.y = Math.PI/2 - h`). Výšky: `groundH(x,z)` terén, `surfaceH(x,z,refY)` mostovka/terén.
6. **Počet svetiel v scéne sa nemení** (inak sa prekompilujú všetky materiály) – nové svetlá vytvoriť vopred pri štarte.
7. **Háčiky, na ktoré sa ľahko zabudne:**
   - svietiaci materiál (nemá v noci stmavnúť): `material.userData.glow = true`
   - okno na vlastnej fasáde (v noci svieti): kresliť cez `glassRect`/`facWinMark`
   - objekt viditeľný v satelitnom pohľade: `userData.sat = true` (pridaný priamo do `scene`)
   - do `staticBuild(fn)` len stavby, ktoré sa po postavení nemenia (`userData.noBatch` vynechá sieť)
   - pri klonovaní súprav (`clone()`) treba premapovať odkazy na objekty v `userData`
   - po každej zmene hovoreného textu (misie, hlášky chodcov a polície) nahrať chýbajúce vety cez `tools/voices.py` (modely hľadá v `tools/voice-models/`, v repozitári nie sú; postup je v hlavičke skriptu); bez modelov `python3 tools/vox_espeak.py`, nová veta potom znie hlasom eSpeaku – kľúčom nahrávky je samotný text, bez nej ostane len titulok
   - po každej zmene textu v misiách `python3 tools/screenplay.py --sync`, aby `scenar.md` sedel s hrou. Ak ohlási nezapracované úpravy, patria používateľovi: neprepisovať ich cez `--force`, ale povedať mu o nich. Keď používateľ napíše „zapracuj scenár“, postup je v hlavičke skriptu
   - misia nesmie hráča presunúť na iné miesto: časť, ktorá sa začína inde, má `trip` (hráč tam príde sám, `stoTrip` v `story.js`), `cut:true` je len strih na tom istom mieste
   - scéna, vozidlo alebo značka na parkovisku: miesto najprv uvoľniť cez `pkdClear(x,z,r)` (`parked.js`), inak tam bude stáť zaparkované auto
   - nový materiál zeme, strechy alebo spevnenej plochy mimo `staticBuild`: pridať `zimPatch(m,'G'|'R'|'P')`, inak ostane v zime bez snehu; nie materiál spoločný s postavami alebo vozidlami
   - prekážky pre vozidlo s výškou skúšať cez `inBuildingY(x,z,y)`, nie `inBuilding(x,z)` – inak sa zasekne o domček pod nadjazdom
8. **Dáta:** pri regenerovaní dát okolia nové dáta pridávať (`--add`), nie sťahovať celý región znova; potom overiť, že `WORLD.klacany` a všetky `b.custom` Kľačian existujú (podrobnosti v notes.md).
9. **Pamätihodnosti podľa fotiek:** nevymýšľať nápisy a detaily; čo je odhad, zapísať ako odhad.

## Dočasné súbory

- Všetky dočasné a testovacie súbory (skripty, snímky, výstupy testov) vytváraj v `/tmp/levice/`, nikdy nie v projekte.
- Dočasné súbory **nemaž** – systém ich vymaže sám pri reštarte.
- `rm` nepoužívaj, kým ťa o to používateľ výslovne nepožiada.

## Odovzdanie práce (handoff)

Na konci každej úlohy pripíš na koniec sekcie Handoff v [notes.md](notes.md) záznam: dátum, kto pracoval, čo sa zmenilo (súbory, kľúčové funkcie), ako sa overilo a čo zostáva. Do tohto súboru zapisuj len zmeny, ktoré menia prehľad projektu, štruktúru alebo pravidlá.
