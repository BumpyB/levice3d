#!/usr/bin/env python3
"""Skutočné prelety dopravných lietadiel nad Levicami -> data/airliners.js

Zdroj: denný archív ADS-B adsb.lol (https://github.com/adsblol/globe_history_2026), licencia ODbL 1.0.
Archív (~3,5 GB) sa číta prúdom zo siete a neukladá sa; výber letov v okolí ide do medzisúboru.

  python3 tools/airliners.py fetch 2026.12.21 /tmp/levice/al_raw.json   # ~3,5 GB, stačí raz
  python3 tools/airliners.py build /tmp/levice/al_raw.json              # -> data/airliners.js
"""
import gzip, json, math, os, re, sys, tarfile, urllib.request
CLAT, CLON = 48.2156, 18.6071          # len na výber okolia; presný prepočet robí hra cez project()
R_KEEP = 75                            # km: lety, ktoré sa priblížia aspoň takto
AIRLINE = re.compile(r'^[A-Z]{3}\d')   # volací znak dopravcu (nie registrácia súkromného lietadla)

def km(lat, lon):
    return math.hypot((lat - CLAT) * 111.2, (lon - CLON) * 111.32 * math.cos(math.radians(CLAT)))

class Parts:
    """Diely .tar.aa, .tar.ab … ako jeden súvislý prúd."""
    def __init__(self, urls): self.urls, self.cur, self.n = list(urls), None, 0
    def read(self, size):
        out = b''
        while len(out) < size:
            if self.cur is None:
                if not self.urls: break
                self.cur = urllib.request.urlopen(self.urls.pop(0), timeout=60)
            b = self.cur.read(size - len(out))
            if not b: self.cur = None; continue
            out += b
        self.n += len(out)
        return out

def fetch(day, out):
    tag = f'v{day}-planes-readsb-prod-0'
    api = f'https://api.github.com/repos/adsblol/globe_history_{day[:4]}/releases/tags/{tag}'
    urls = sorted(a['browser_download_url'] for a in json.load(urllib.request.urlopen(api))['assets'] if '.tar' in a['name'])
    src, keep, n = Parts(urls), [], 0
    with tarfile.open(fileobj=src, mode='r|') as tar:
        for m in tar:
            if not m.isfile() or 'trace_full' not in m.name: continue
            n += 1
            if n % 5000 == 0: print(n, 'lietadiel,', src.n >> 20, 'MB, vybraných', len(keep), flush=True)
            d = json.loads(gzip.decompress(tar.extractfile(m).read()))
            near, call = [], ''
            for p in d.get('trace', []):
                if p[8] and p[8].get('flight'): call = p[8]['flight'].strip()
                if isinstance(p[3], (int, float)) and km(p[1], p[2]) < R_KEEP + 45:
                    near.append([round(d['timestamp'] + p[0], 1), p[1], p[2], p[3], p[4], p[5], call])
            if any(km(p[1], p[2]) < R_KEEP for p in near):
                keep.append(dict(hex=d['icao'], r=d.get('r'), t=d.get('t'), desc=d.get('desc'), p=near))
    json.dump(keep, open(out, 'w'))
    print('hotovo:', n, 'lietadiel, vybraných', len(keep))

# typ (ICAO) -> spoločný model v src/airliners.js; čo tu nie je (vojenské, súkromné a malé stroje, neznámy typ), sa vynechá
TYPES = {'A319','A320','A321','A19N','A20N','A21N','B734','B737','B738','B739','B38M','B39M','B752','B762','B763','B772','B77L','B77W',
         'B788','B789','B78X','A306','A332','A333','A339','A343','A346','A359','A35K','A388','B742','B744','B748','BCS1','BCS3',
         'E170','E75L','E190','E195','E290','E295','CRJ9','CRJX'}
MIL = {'RCH', 'CNV', 'NAF', 'GAF', 'IAM', 'PLF', 'HAF', 'RRR', 'CTM'}
STEP_TOL, ALT_MIN, R_NEAR = 120, 9000, 45   # m odchýlka zjednodušenia, ft, km

def route(call):
    """Odkiaľ – kam podľa volacieho znaku (verejná databáza VRS standing data)."""
    try:
        u = f'https://vrs-standing-data.adsb.lol/routes/{call[:2]}/{call}.json'
        a = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'curl/8'}), timeout=20))['_airports']
        return call, [(x['iata'], x['location'], x['lat'], x['lon']) for x in a]
    except Exception:
        return call, None

def bearing(a, b, c, d):
    return math.degrees(math.atan2((d - b) * math.cos(math.radians((a + c) / 2)), c - a)) % 360

def leg(ap, p, q):
    """Úsek trasy, ktorý sedí so skutočným smerom letu nad Levicami; inak nič (databáza býva zastaraná)."""
    trk = bearing(p[1], p[2], q[1], q[2])
    off = lambda x: abs((x + 180) % 360 - 180)
    for a, b in zip(ap or [], (ap or [])[1:]):
        if off(bearing(a[2], a[3], CLAT, CLON) - trk) < 40 and off(bearing(CLAT, CLON, b[2], b[3]) - trk) < 40: return [a[1], b[1]]
    return None

def simplify(P):
    """Douglas–Peucker v čase: poloha aj výška interpolovaná podľa času sa odchýli najviac o STEP_TOL."""
    keep, st = {0, len(P) - 1}, [(0, len(P) - 1)]
    while st:
        i, j = st.pop(); a, b, w, k = P[i], P[j], 0, 0
        for m in range(i + 1, j):
            f = (P[m][0] - a[0]) / max(.1, b[0] - a[0])
            e = math.dist(P[m][1:4], [a[n] + (b[n] - a[n]) * f for n in (1, 2, 3)])
            if e > w: w, k = e, m
        if w > STEP_TOL: keep.add(k); st += [(i, k), (k, j)]
    return [P[i] for i in sorted(keep)]

def build(src):
    from concurrent.futures import ThreadPoolExecutor
    from datetime import datetime, timezone
    raw, L = json.load(open(src)), []
    t0 = min(p[0] for a in raw for p in a['p']); day0 = t0 - t0 % 86400
    for a in raw:
        if a['t'] not in TYPES: continue
        runs = []
        for p in a['p']:
            if not isinstance(p[3], (int, float)) or p[3] < ALT_MIN: continue
            if not runs or runs[-1][-1][6] != p[6] or p[0] - runs[-1][-1][0] > 420: runs.append([])
            runs[-1].append(p)
        for R in runs:
            if len(R) < 4 or not AIRLINE.match(R[0][6]) or R[0][6][:3] in MIL: continue
            if min(km(p[1], p[2]) for p in R) > R_NEAR: continue
            L.append((a, R))
    calls = sorted({R[0][6] for _, R in L})
    with ThreadPoolExecutor(8) as ex: routes = dict(ex.map(route, calls))
    out, nr = [], 0
    for a, R in L:
        # metre od stredu výberu, výška v m; miestny čas = UTC + 1 h (zima)
        kx = 111320 * math.cos(math.radians(48.21632))
        P = simplify([(p[0] - day0 + 3600, (p[2] - 18.60009) * kx, -(p[1] - 48.21632) * 111320, p[3] * .3048) for p in R])
        lg = leg(routes[R[0][6]], R[0], R[-1]); nr += bool(lg)
        t = round(P[0][0]); flat = []
        for p in P: flat += [round(p[0]) - t, round(p[1] / 10), round(p[2] / 10), round(p[3] / 10)]
        out.append([t, R[0][6], a['t'], lg or 0, flat])
    out.sort(key=lambda f: f[0])
    o = dict(day=datetime.fromtimestamp(day0, timezone.utc).strftime('%Y-%m-%d'), src='adsb.lol (ODbL 1.0)', f=out)
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'airliners.js')
    with open(path, 'w') as f:
        f.write('/* skutočné prelety z ADS-B, zdroj adsb.lol, licencia ODbL 1.0, tools/airliners.py\n'
                '   let: [miestny čas začiatku (s), volací znak, typ, [odkiaľ, kam] | 0, [dt (s), x, z, výška (desiatky m), …]] */\n')
        f.write('window.LEVICE_AIRLINERS=' + json.dumps(o, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(len(out), 'letov, s trasou', nr, '·', os.path.getsize(path) >> 10, 'kB')

if __name__ == '__main__':
    if sys.argv[1] == 'fetch': fetch(sys.argv[2], sys.argv[3])
    else: build(sys.argv[2])
