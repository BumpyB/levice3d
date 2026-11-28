# Levice 3D

Voľná jazda po Leviciach v prehliadači. Skutočné ulice, budovy, terén a stromy, autobusy Arriva na reálnych linkách MHD, vlaky, chodci, cyklisti – a polícia, ktorá ťa naháňa, keď to prešvihneš.

**▶ Hrať:** https://bumpyb.github.io/levice3d/

![Naháňačka – BMW M5 a policajné Škody Felicia](docs/nahanacka.png)

![BMW M5 pred plavárňou na Tureckom rade](docs/plavaren.png)

## Čo v hre je

- **Mesto podľa skutočnosti** – ulice a budovy z OpenStreetMap, výšky a strechy budov z leteckého laserového skenovania, terén DMR 5.0, ~36 000 stromov na skutočných miestach
- **Landmarky** – Levický hrad, železničná stanica, Plaváreň, Poliklinika, Dom kultúry Družba, Námestie hrdinov, vežiaky pri Tureckom rade, stožiar Tesco
- **Okolie na horizonte** – siluety Štiavnických vrchov a Pohronského Inovca z reálneho terénu, chladiace veže Mochoviec s parou
- **Autá** – Peugeot 307 (znie ako naftový traktor) a BMW M5 E60 so zvukom V10 z nahrávky, 7-stupňovou automatikou a plameňmi z výfuku
- **Život v meste** – chodci (hovoria po slovensky, maďarsky a rómsky), cyklisti, autobusy Arriva, osobné aj nákladné vlaky ZSSK s cestujúcimi na nástupištiach
- **Polícia** – po 5 zrazených chodcoch ťa naháňajú hliadky zo všetkých strán, po ďalších 5 aj vrtuľník MI-8; ukryť sa dá v bezpečných domoch (žlté kruhy za budovami, treba v nich 2 s stáť)
- **Hudba** – 8-bit slučky; vlastná hudba pri naháňačke a pri zatknutí

## Ovládanie

| Klávesnica | Akcia |
|---|---|
| Šípky / WASD | plyn, brzda, riadenie |
| Medzerník / B | ručná brzda (drift) |
| ľavý Shift | nitro (zrazený cyklista ho naplní) |
| H | klaksón |
| V | iné auto (Peugeot 307 / BMW M5) |
| R | späť na cestu |
| P | pauza |
| M | hudba zap./vyp. |
| myš (drž a ťahaj) / koliesko | rozhliadanie / priblíženie |

Na mobile a tablete je dotykový joystick a tlačidlá.

## Technicky

- hra = [`levice-3d.html`](levice-3d.html) (HTML a CSS) + [`src/`](src/) (kód, rozdelený podľa častí hry) + [`lib/`](lib/) (Three.js) + [`data/`](data/) (mapa, terén, stromy, budovy, modely áut, hudba, zvuk motora); spolu ~10 MB
- funguje aj offline – stačí stiahnuť repozitár a otvoriť `levice-3d.html` priamo zo súboru, nič sa nesťahuje z internetu
- jeden súbor na posielanie poskladá `python3 tools/bundle.py` (→ `dist/levice-3d-jeden-subor.html`)
- [Three.js](https://threejs.org/) r128, zvuk motora cez Web Audio (AudioWorklet)
- poznámky k štruktúre kódu a postupy na pregenerovanie dát sú v [`CLAUDE.md`](CLAUDE.md), nástroje na prípravu dát v [`tools/`](tools/)

### Vetvy

- `main` – aktuálna verzia, nasadzuje sa na https://bumpyb.github.io/levice3d/
- `linca` – vetva lalovgadza, nasadzuje sa na https://bumpyb.github.io/levice3d/linca/
- `singlefile` – zamknutá záloha verzie z čias, keď bola celá hra jeden súbor

## Zdroje dát

- mapa © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL)
- terén DMR 5.0, stromy DMP 1.0, budovy z LLS – © ÚGKK SR (ZBGIS); spracovanie budov [Freemap Slovakia](https://download.freemap.sk/lidar-budovy/)
- terén okolia pre horizont – [Terrarium elevation tiles](https://registry.opendata.aws/terrain-tiles/) (AWS Open Data)
- hudba (8-bit úryvky): Lava Ruka – Z levických ulíc (feat. Navyk), Yaku & Esko – Predohra, L.U.Z.A. – Idú po mne (feat. Drvivá Menšina)
- zvuk BMW M5: nahrávka „BMW M5 E60 – Koza Bobkov Dyno + Custom Exhaust“
