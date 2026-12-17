# Levice 3D

Voľná jazda po Leviciach a okolí v prehliadači. Skutočné ulice, budovy, terén a stromy, mestské aj prímestské autobusy na reálnych linkách, vlaky po celom regióne, chodci, cyklisti – a polícia, ktorá ťa naháňa, keď to prešvihneš.

**▶ Hrať:** https://bumpyb.github.io/levice3d/

![Naháňačka – BMW M5 a policajné Škody Felicia](docs/nahanacka.png)

![BMW M5 pred plavárňou na Tureckom rade](docs/plavaren.png)

## Mapa

Hrateľné územie (~620 km²): Levice, Tlmače a okolité obce od Čaradíc a Pukanca na severe po Bardoňovo a Šarovce na juhu, s EMO Mochovce a letiskom pri Tekovskom Hrádku. Obrázok je nakreslený z dát hry – cesty podľa triedy, železnica, Hron a vodné plochy, lesy, budovy; červená čiara je hranica mapy.

![Herná mapa – Levice a okolie s názvami obcí](docs/mapa.png)

## Čo v hre je

- **Mesto aj okolie podľa skutočnosti** – Levice, Tlmače a vyše 60 obcí a osád na ~620 km²; ulice, cesty, polia, lesy, Hron a vodné plochy z OpenStreetMap, výšky a strechy budov z leteckého laserového skenovania, terén DMR 5.0, stromy na skutočných miestach (v meste ~36 000, v okolí ~190 000 mimo lesov)
- **Landmarky v Leviciach** – Levický hrad, železničná stanica, Plaváreň, Poliklinika, Dom kultúry Družba, Námestie hrdinov s obeliskom a betónovými pergolami, vežiaky pri Tureckom rade, stožiar Tesco
- **Hronské Kľačany podľa fotiek** – kostol, DUO, COOP Jednota, škola, obecný úrad s erbom, železničná zastávka, zastávky autobusov s plechovými búdami a ostrovným prístreškom na námestí; topole pozdĺž Tlmačskej cesty
- **Štart** – na výber Levice, Hronské Kľačany (pred kostolom), Starý Tekov a Tlmače
- **Mosty** – v meste aj v okolí (Hron pri Tlmačoch, nadjazdy, potoky) s nájazdmi a násypmi
- **Okolie na horizonte** – siluety Štiavnických vrchov a Pohronského Inovca z reálneho terénu, chladiace veže Mochoviec s parou
- **Autá** – Peugeot 307 1.6 HDi a BMW M5 E60, oba so zvukom motora z nahrávky; M5 so 7-stupňovou automatikou a plameňmi z výfuku
- **Autobusy** – mestské elektrobusy na linkách MHD a staršie prímestské Arriva na 8 linkách z AS Levice (Tlmače cez dediny aj po Tlmačskej ceste, Veľký Ďur, Malé Kozmálovce, Starý Hrádok, Čajkov, Drženice, Hronský Beňadik); stoja na skutočných zastávkach a čakajú pred závorami
- **Železnica** – osobné aj nákladné vlaky ZSSK po celom regióne so zastávkami v obciach, cestujúci na nástupištiach v Leviciach, trakčné vedenie, závory na všetkých priecestiach s blikajúcimi svetlami a zvončekom nahratým v Hronských Kľačanoch
- **Život na cestách** – chodci (hovoria po slovensky, maďarsky a rómsky), cyklisti v meste aj medzi obcami (pri sklopených závorách kľučkujú – a vlak ich môže zraziť)
- **Polícia** – po 5 zrazených chodcoch ťa naháňajú hliadky zo všetkých strán, po ďalších 5 aj vrtuľník MI-8; ukryť sa dá v bezpečných domoch (žlté kruhy za budovami, treba v nich 2 s stáť)
- **Hudba** – 8-bit slučky; vlastná hudba pri naháňačke a pri zatknutí

## Ovládanie

| Klávesnica | Akcia |
|---|---|
| Šípky / WASD | plyn, brzda, riadenie |
| Medzerník / B | ručná brzda (drift) |
| ľavý Shift | nitro (zrazený cyklista ho naplní) |
| H | klaksón |
| V | iné auto (Peugeot 307 / BMW M5 / Škoda Felicia / Zetor 7245) |
| R | späť na cestu |
| P | pauza |
| M | hudba zap./vyp. |
| myš (drž a ťahaj) / koliesko | rozhliadanie / priblíženie |

Na mobile a tablete je dotykový joystick a tlačidlá.

## Technicky

- hra = [`levice-3d.html`](levice-3d.html) (HTML a CSS) + [`src/`](src/) (kód, rozdelený podľa častí hry) + [`lib/`](lib/) (Three.js) + [`data/`](data/) (mapa, terén, stromy, budovy, modely áut, hudba, zvuky); spolu ~19 MB
- funguje aj offline – stačí stiahnuť repozitár a otvoriť `levice-3d.html` priamo zo súboru, nič sa nesťahuje z internetu
- jeden súbor na posielanie poskladá `python3 tools/bundle.py` (→ `dist/levice-3d-jeden-subor.html`)
- [Three.js](https://threejs.org/) r128, zvuk motora cez Web Audio (AudioWorklet)
- poznámky k štruktúre kódu a postupy na pregenerovanie dát sú v [`AGENTS.md`](AGENTS.md), nástroje na prípravu dát v [`tools/`](tools/)

### Vetvy

- `main` – aktuálna verzia, nasadzuje sa na https://bumpyb.github.io/levice3d/
- `linca` – vetva lalovgadza, nasadzuje sa na https://bumpyb.github.io/levice3d/linca/
- `singlefile` – zamknutá záloha verzie z čias, keď bola celá hra jeden súbor

## Zdroje dát

- mapa © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL)
- terén DMR 5.0, stromy DMP 1.0, budovy z LLS – © ÚGKK SR (ZBGIS); spracovanie budov [Freemap Slovakia](https://download.freemap.sk/lidar-budovy/)
- terén okolia pre horizont – [Terrarium elevation tiles](https://registry.opendata.aws/terrain-tiles/) (AWS Open Data)
- hudba (8-bit úryvky): Lava Ruka – Z levických ulíc, Yaku & Esko – Predohra, L.U.Z.A. – Idú po mne (feat. Drvivá Menšina)
- zvuk BMW M5: nahrávka „BMW M5 E60 – Koza Bobkov Dyno + Custom Exhaust“
- zvuk Peugeot 307 1.6 HDi, autobusu Irisbus Crossway a zvonček priecestia v Hronských Kľačanoch: nahrávky
