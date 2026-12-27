// Karte der offenen Welt: Straßennetz, Gelände, Wald, Orte und Hindernisse. Reine Rechnung ohne Grafik, läuft auch in Node.
// Angaben im Plan sind [Ost, Nord] in Metern. Im Spiel zeigt x nach Westen und z nach Norden.
import { rng } from './rand.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// Ganzzahliges Gitterrauschen: schnell genug für hunderttausende Abfragen beim Fahren
const G = new Float32Array(65536); { const r = rng(4711); for (let i = 0; i < G.length; i++) G[i] = r(); }
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const a = i & 255, b = i + 1 & 255, c = (j & 255) << 8, d = (j + 1 & 255) << 8, p = G[a | c], q = G[a | d]; return (p + (G[b | c] - p) * u) * (1 - v) + (q + (G[b | d] - q) * u) * v; };
const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1 + 17, y * 2.1) * .27 + noise(x * 4.3, y * 4.3 + 31) * .15, ridge = (x, y) => 1 - Math.abs(2 * noise(x, y) - 1);
export const SIZE = 16384, EDGE = 6300; // ganze Karte; befahrbar bis EDGE, dahinter Randgebirge
export const LAKE = { x: 1700, z: -3300, rx: 1150, rz: 850, y: 24 };
// Straßenarten: halbe Breite, Tempo des Verkehrs (m/s), Leitplanke
export const KINDS = { fast: { half: 9, v: 33, rail: 1 }, land: { half: 5.2, v: 23 }, pass: { half: 5, v: 15, rail: 1 }, city: { half: 7, v: 13 }, air: { half: 20, v: 0 } };
const NODES = { rn: [1200, -1250], re: [3350, -2600], rs: [1000, -4650], rsw: [-1900, -4750], rw: [-3700, -3400], rnw: [-3200, -1350], birk: [1800, 900], eich: [3900, 2300], ost: [5300, -2000], air1: [2000, -5650], air2: [3900, -5650], see: [-2100, -5600], alt: [-5000, -500], berg: [-4000, 3000], muehl: [-1200, 900], gipfel: [-1700, 4900], tann: [700, 3300] };
export const CITY = { x0: 360, n0: -3435, step: 210, nx: 9, ny: 8, y: 40 }; // Raster der Stadt
for (let i = 0; i < CITY.nx; i++) for (let j = 0; j < CITY.ny; j++) NODES[`c${i}${j}`] = [CITY.x0 + i * CITY.step, CITY.n0 + j * CITY.step];
const ROADS = [
  ['Schnellstraße S1', 'fast', ['rn', [2300, -1350], [3050, -1800], 're', [3300, -3500], [2600, -4350], 'rs', [-400, -4750], 'rsw', [-3100, -4400], 'rw', [-3900, -2500], 'rnw', [-2300, -1000], [-900, -1050], [200, -1250], 'rn']],
  ['Birkentaler Straße', 'land', ['rn', [1050, -700], [1500, -100], 'birk']], ['Eichfelder Straße', 'land', ['birk', [2600, 1150], [3050, 1900], 'eich']],
  ['Oststraße', 'land', ['eich', [4700, 2250], [5500, 1600], [5650, 700], [5250, -300], [5550, -1200], 'ost', [4500, -2400], 're']], ['Flugplatzstraße', 'land', ['ost', [5600, -3000], [5250, -4000], [5000, -4900], [4600, -5500], 'air2']],
  ['Flugplatz', 'air', ['air2', [2950, -5650], 'air1']], ['Südstraße', 'land', ['air1', [1300, -5450], [400, -5750], [-700, -5600], 'see']], ['Weststraße', 'land', ['see', [-3300, -5700], [-4500, -5200], [-5300, -4300], [-5600, -3200], [-5250, -1900], 'alt']],
  ['Seeheimer Weg', 'land', ['see', [-1900, -5150], 'rsw']], ['Altenbrücker Straße', 'land', ['rnw', [-3900, -1350], [-4400, -800], 'alt']], ['Talstraße', 'land', ['alt', [-5450, 500], [-5700, 1500], [-5100, 2500], 'berg']],
  ['Mühlbacher Straße', 'land', ['birk', [900, 650], [0, 1050], 'muehl', [-1900, 350], [-2500, -500], 'rnw']], ['Waldstraße', 'land', ['muehl', [-1500, 1700], [-2500, 1900], [-3200, 2650], 'berg']],
  ['Hochpass', 'pass', ['berg', [-4350, 3300], [-3900, 3640], [-3300, 3720], [-2990, 3755], [-2940, 3815], [-3000, 3870], [-3300, 3890], [-3760, 3930], [-3870, 3985], [-3810, 4050], [-3500, 4080], [-3000, 4110], [-2880, 4170], [-2940, 4235], [-3200, 4260], [-3560, 4300], [-3660, 4360], [-3600, 4425], [-3300, 4460], [-2700, 4500], [-2150, 4720], 'gipfel']],
  ['Hochpass', 'pass', ['gipfel', [-1250, 4850], [-800, 4640], [-250, 4590], [-90, 4530], [-140, 4460], [-400, 4430], [-900, 4390], [-1010, 4330], [-950, 4265], [-600, 4240], [-100, 4200], [40, 4140], [-20, 4070], [-300, 4020], [-560, 3900], [-420, 3760], [150, 3650], 'tann']],
  ['Tannauer Straße', 'land', ['tann', [750, 2600], [1450, 1800], 'birk']], ['Höhenstraße', 'land', ['tann', [1400, 3600], [2100, 4350], [3000, 4600], [3900, 4350], [4350, 3600], [4000, 2900], 'eich']],
  ['Uferstraße', 'land', ['c04', [0, -2480], [-600, -2230], [-1700, -2180], [-2800, -2380], [-3300, -2900], 'rw']], ['Nordtor', 'land', ['c47', 'rn']], ['Osttor', 'land', ['c84', [2700, -2595], 're']], ['Südtor', 'land', ['c40', [1150, -4000], 'rs']],
];
// Werkstätten und Racing-Center rund um den Stadtpark. b: Häuserblock, f: Richtung zur Straße, l: Parzellen (u, v), o: Versatz entlang der Straße, w: Breite
export const SITES = [
  { id: 'race', name: 'Racing-Center', t: 'RC', col: '#ff5a4a', b: [2, 2], f: [-1, 0], l: ['3,1', '3,2'], o: [0, 0], w: 88, text: 'Hier startest du alle Rennen der offenen Welt und die Rundkurse.' },
  { id: 'tuner', name: 'Tuner', t: 'T', col: '#4db4ff', b: [5, 3], f: [1, 0], l: ['0,1'], o: [0, -23], w: 42, text: 'Upgrades für dein Auto, Autowechsel und Kauf.' },
  { id: 'paint', name: 'Lackierwerkstatt', t: 'L', col: '#ff7ad0', b: [3, 4], f: [0, -1], l: ['1,0'], o: [23, 0], w: 42, text: 'Eigene Farben und Oberflächen für jedes Auto.' },
].map(s => { const [nx, nz] = s.f, x = -(CITY.x0 + (s.b[0] + .5) * CITY.step) + nx * 92 + s.o[0], z = CITY.n0 + (s.b[1] + .5) * CITY.step + nz * 92 + s.o[1]; return { ...s, site: true, x: x - nx * 7, z: z - nz * 7, ox: x, oz: z, y: CITY.y, yaw: Math.atan2(nx, nz) }; }); // x, z: Haltepunkt im Hof; ox, oz: Mitte der Baulinie
// Liegt ein Punkt in Hof oder Einfahrt? Dort bleiben Bäume, Laternen, Bänke und Parkende weg
export const inSite = (x, z) => SITES.some(s => { const dx = x - s.ox, dz = z - s.oz, [nx, nz] = s.f, d = dx * nx + dz * nz, l = dx * nz - dz * nx; return Math.abs(l) < s.w / 2 && d > -46 && d < 9; });
const PARK = new Set(['c33-c43', 'c43-c53', 'c42-c43', 'c43-c44']); // hier verläuft keine Straße, sondern der Stadtpark
for (let j = 0; j < CITY.ny; j++) ROADS.push([['Hafenstraße', 'Südring', 'Marktstraße', 'Parkallee', 'Hauptstraße', 'Lindenweg', 'Goetheallee', 'Nordring'][j], 'city', Array.from({ length: CITY.nx }, (_, i) => `c${i}${j}`)]);
for (let i = 0; i < CITY.nx; i++) ROADS.push([`${i + 1}. Querstraße`, 'city', Array.from({ length: CITY.ny }, (_, j) => `c${i}${j}`)]);
export const VILLAGES = { birk: 'Birkental', eich: 'Eichfeld', see: 'Seeheim', alt: 'Altenbrück', berg: 'Bergdorf', muehl: 'Mühlbach', tann: 'Tannau' };
export const PLACES = [...Object.entries(VILLAGES).map(([n, name]) => ({ id: n, name, node: n })), { id: 'city', name: 'Neustadt', node: 'c44' }, { id: 'gipfel', name: 'Hochpass', node: 'gipfel' }, { id: 'air', name: 'Flugplatz', node: 'air1' }, { id: 'ring', name: 'Schnellstraße Nord', node: 'rn' }, { id: 'ost', name: 'Ostkreuz', node: 'ost' }];
// Rennen: Rundkurse über das Netz
export const EVENTS = [
  { id: 'stadt', name: 'Stadtrunde Neustadt', laps: 2, via: ['c11', 'c14', 'c34', 'c36', 'c76', 'c73', 'c63', 'c61', 'c11'] }, { id: 'land', name: 'Landpartie', laps: 1, via: ['birk', 'eich', 'tann', 'birk'] }, { id: 'see', name: 'Seerunde', laps: 1, via: ['c04', 'rw', 'rsw', 'rs', 'c40', 'c44', 'c04'] },
  { id: 'berg', name: 'Bergkönig', laps: 1, via: ['berg', 'gipfel', 'tann', 'birk', 'muehl', 'berg'] }, { id: 'ring', name: 'Vollgas auf der S1', laps: 1, via: ['rn', 're', 'rs', 'rsw', 'rw', 'rnw', 'rn'] }, { id: 'ost', name: 'Ostschleife', laps: 1, via: ['ost', 'air2', 'air1', 'see', 'rsw', 'rs', 're', 'ost'] },
];

// ---------- Naturgelände ohne Straßen
const cityD = (e, n) => Math.max(CITY.x0 - e, e - CITY.x0 - CITY.step * (CITY.nx - 1), CITY.n0 - n, n - CITY.n0 - CITY.step * (CITY.ny - 1)); // Abstand zum Stadtrand, innen negativ
export const lakeR = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + (fbm(x * .003 + 5, z * .003) - .46) * .4;
function base(x, z) {
  const e = -x, n = z, w = fbm(e * .00055 + 3, n * .00055 + 8) - .46, d = fbm(e * .004, n * .004) - .46, far = Math.max(Math.abs(e), Math.abs(n)) + (fbm(e * .0007 + 9, n * .0007 + 50) - .46) * 1500;
  let h = 58 + w * 120 + d * 34 + (fbm(e * .02, n * .02) - .46) * 5;
  const N = n + w * 900, up = ss(1700, 4900, N), hi = Math.max(ss(3600, 6400, N), ss(6300, 7900, far) * (n < 0 ? .7 + .3 * ss(-6000, 0, n) : 1)); h += up * 360;
  if (hi > 0) { const r = ridge(e * .0008 + 3, n * .0008 + 7), q = r * .55 + ridge(e * .002, n * .002 + 4) * .28 * r + ridge(e * .0052 + 8, n * .0052) * .13 * r; h += hi * (70 + 820 * q * q) + hi * (ridge(e * .013, n * .013) - .5) * 26; }
  h += 13 * ss(.52, .57, fbm(e * .009 + 60, n * .009)) * ss(80, 160, h); // Felsstufen im Hang
  const c = cityD(e, n); if (c < 520) h += (CITY.y - h) * (1 - ss(120, 520, c));
  const a = Math.max(1900 - e, e - 4000, Math.abs(n + 5650) - 60); if (a < 420) h += (46 - h) * (1 - ss(60, 420, a));
  if (h < 40) h = 40 - 14 * (1 - Math.exp((h - 40) / 14)); // keine trockenen Senken unter dem Seespiegel
  const l = lakeR(x, z); if (l < 1.75) h += (LAKE.y + (l - 1) * (l < 1 ? 22 : 9) - h) * (1 - ss(1.12, 1.75, l));
  return h;
}
const wood = (x, z, h) => { const e = -x, c = cityD(e, z); return ss(.44, .53, fbm(e * .0021 + 3, z * .0021) + .1 * ss(1500, 3500, z) - .05 * (1 - ss(90, 160, h))) * ss(150, 420, c) * (1 - ss(400, 520, h + (fbm(e * .01, z * .01) - .46) * 150)) * ss(1.1, 1.25, lakeR(x, z)) * ss(80, 200, Math.max(1900 - e, e - 4000, Math.abs(z + 5650) - 60)); };

// ---------- Straßen: Kurven durch die Stützpunkte (zentripetal, damit Kehren nicht ausbeulen), an Kreuzungen in Kanten geteilt
const DS = 4;
function curve(p) {
  const out = [], n = p.length, end = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]], at = i => i < 0 ? end(p[0], p[1]) : i >= n ? end(p[n - 1], p[n - 2]) : p[i];
  for (let i = 0; i < n - 1; i++) {
    const q = [-1, 0, 1, 2].map(k => at(i + k)), t = [0]; for (let k = 0; k < 3; k++) t.push(t[k] + Math.sqrt(Math.hypot(q[k + 1][0] - q[k][0], q[k + 1][1] - q[k][1])) + 1e-6);
    const mix = (a, b, ta, tb, u) => [0, 1].map(k => (a[k] * (tb - u) + b[k] * (u - ta)) / (tb - ta)), m = Math.ceil(Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]) / 5);
    for (let k = 0; k < m; k++) { const u = t[1] + (t[2] - t[1]) * k / m, a = mix(q[0], q[1], t[0], t[1], u), b = mix(q[1], q[2], t[1], t[2], u), c = mix(q[2], q[3], t[2], t[3], u); out.push(mix(mix(a, b, t[0], t[2], u), mix(b, c, t[1], t[3], u), t[1], t[2], u)); }
  } out.push(p[n - 1]); return out;
}
export function resample(p, step) { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = c.at(-1), M = Math.max(2, Math.round(L / step)), out = []; let j = 0; for (let i = 0; i <= M; i++) { const s = i / M * L; while (j < p.length - 2 && c[j + 1] < s) j++; const f = (s - c[j]) / (c[j + 1] - c[j] || 1); out.push(p[j].map((v, k) => v + (p[j + 1][k] - v) * f)); } return out; }
function network() {
  const nodes = {}, edges = [], node = id => nodes[id] ??= { id, x: -NODES[id][0], z: NODES[id][1], out: [] };
  for (const [name, kind, pts] of ROADS) {
    const loop = pts[0] === pts.at(-1), P = pts.map(p => typeof p === 'string' ? NODES[p] : p), wrap = loop ? [P.at(-2), ...P, P[1]] : P, all = curve(wrap), stops = []; let from = 0;
    // Stützpunkte im Verlauf wiederfinden
    pts.forEach((p, i) => { if (typeof p !== 'string') return; let bi = from, bd = 1e9; for (let k = from; k < all.length; k++) { const d = Math.hypot(all[k][0] - P[i][0], all[k][1] - P[i][1]); if (d < bd) { bd = d; bi = k; } if (bd < 1 && d > 60) break; } stops.push([p, bi]); from = bi + 1; });
    for (let k = 1; k < stops.length; k++) {
      const [a, i] = stops[k - 1], [b, j] = stops[k]; if (PARK.has(`${a}-${b}`)) continue; const q = resample(all.slice(i, j + 1), DS), n = q.length, K = KINDS[kind], e = { id: edges.length, name, kind, half: K.half, v: K.v, rail: K.rail ?? 0, a: node(a), b: node(b), n, x: new Float64Array(n), z: new Float64Array(n), y: new Float64Array(n), tx: new Float64Array(n), tz: new Float64Array(n), k: new Float64Array(n) };
      q.forEach((p, m) => { e.x[m] = -p[0]; e.z[m] = p[1]; }); let L = 0; for (let m = 1; m < n; m++) L += Math.hypot(e.x[m] - e.x[m - 1], e.z[m] - e.z[m - 1]); e.L = L; e.ds = L / (n - 1);
      for (let m = 0; m < n; m++) { const u = Math.max(0, m - 1), v = Math.min(n - 1, m + 1), dx = e.x[v] - e.x[u], dz = e.z[v] - e.z[u], l = Math.hypot(dx, dz); e.tx[m] = dx / l; e.tz[m] = dz / l; } for (let m = 1; m < n - 1; m++) { const u = Math.max(0, m - 2), v = Math.min(n - 1, m + 2); e.k[m] = Math.asin(clamp(e.tx[v] * e.tz[u] - e.tz[v] * e.tx[u], -1, 1)) / ((v - u) * e.ds); }
      e.a.out.push([e, 1]); e.b.out.push([e, -1]); edges.push(e);
    }
  }
  // Höhen: Kreuzungen auf Geländehöhe, dazwischen geglättetes Gelände mit begrenzter Steigung, vor Kreuzungen eben
  for (const o of Object.values(nodes)) { let s = 0; for (let i = 0; i < 9; i++) s += base(o.x + (i % 3 - 1) * 45, o.z + ((i / 3 | 0) - 1) * 45); o.y = Math.max(LAKE.y + 4, s / 9); }
  for (const e of edges) {
    const { n, L, ds } = e, a = e.a.y, b = e.b.y, lim = { pass: .105, land: .075, fast: .045, city: .03, air: .01 }[e.kind], w = Math.round(({ pass: 260, fast: 180 }[e.kind] ?? 90) / ds); let y = Float64Array.from({ length: n }, (_, i) => Math.max(LAKE.y + 3, base(e.x[i], e.z[i])));
    if (e.kind === 'pass') y = y.map((v, i) => a + (b - a) * i / (n - 1)); else { const c = new Float64Array(n + 1); for (let r = 0; r < 2; r++) { for (let i = 0; i < n; i++) c[i + 1] = c[i] + y[i]; y = y.map((_, i) => { const u = Math.max(0, i - w), v = Math.min(n - 1, i + w); return (c[v + 1] - c[u]) / (v - u + 1); }); } }
    y[0] = a; y[n - 1] = b; const g = Math.max(lim, Math.abs(b - a) / Math.max(1, L - 60) * 1.12) * ds, flat = Math.min(5, n / 4 | 0); for (let r = 0; r < 3; r++) { for (let i = 1; i < n; i++) { const q = i <= flat ? 0 : g; y[i] = clamp(y[i], y[i - 1] - q, y[i - 1] + q); } y[n - 1] = b; for (let i = n - 2; i >= 0; i--) { const q = n - 1 - i <= flat ? 0 : g; y[i] = clamp(y[i], y[i + 1] - q, y[i + 1] + q); } y[0] = a; }
    for (let r = 0; r < 60; r++) for (let i = 1; i < n - 1; i++) y[i] = y[i - 1] * .25 + y[i] * .5 + y[i + 1] * .25;
    for (let i = 0; i < n; i++) { const s = i * ds, t = L - s; y[i] = b + (a + (y[i] - a) * ss(14, 60, s) - b) * ss(14, 60, t); } e.y = y;
  }
  return { nodes, edges };
}
// ---------- Nachschlagen: je Feld die Straßenstücke in der Nähe
const CELL = 64, REACH = 120, key = (i, j) => (i + 512) * 1024 + j + 512;
export function buildMap(makeStreet) {
  const { nodes, edges } = network(), wide = new Map(), slim = new Map(), put = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  // Je Stück: x, z, tx, tz, y, Steigung, halbe Länge, halbe Breite
  const segs = [], seg = []; for (const e of edges) { const st = e.kind === 'city' ? 6 : 2; for (let i = 0; i < e.n; i += st) { const j = Math.min(e.n - 1, i + st), u = Math.max(0, i - (st >> 1)), v = Math.min(e.n - 1, i + (st >> 1)); segs.push(e.x[i], e.z[i], e.tx[i], e.tz[i], e.y[i], (e.y[v] - e.y[u]) / ((v - u) * e.ds), st * e.ds / 2 + .5, e.half); seg.push([e, i]); } }
  const S = Float64Array.from(segs), full = new Set();
  // Mitten in der Stadt ist alles eben, dort genügt die nahe Suche
  seg.forEach(([e, i], n) => { const x = e.x[i], z = e.z[i], r = e.kind === 'city' && cityD(-x, z) < -40 ? 30 : REACH; for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) put(wide, key(a, b), n); });
  for (const e of edges) for (let i = 0; i < e.n; i++) { const r = e.half + 14; for (let a = Math.floor((e.x[i] - r) / CELL); a <= Math.floor((e.x[i] + r) / CELL); a++) for (let b = Math.floor((e.z[i] - r) / CELL); b <= Math.floor((e.z[i] + r) / CELL); b++) put(slim, key(a, b), [e, i]); }
  const O = { h: 0, d: 0 }; // letztes Ergebnis von land: Höhe und Abstand zum Straßenrand
  // Gelände mit Straßen: auf der Straße deren Höhe, daneben Böschung, je höher desto länger
  function land(x, z) {
    const l = wide.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); let h = base(x, z), md = REACH; O.n = h;
    if (l) { let sw = 0, sh = 0; for (const n of l) { const o = n * 8, dx = x - S[o], dz = z - S[o + 1], al = dx * S[o + 2] + dz * S[o + 3], la = Math.abs(dx * S[o + 3] - dz * S[o + 2]) - S[o + 7] - 2, H = S[o + 6], ca = al < -H ? -H : al > H ? H : al, ex = al - ca, d = Math.sqrt(ex * ex + (la > 0 ? la * la : 0)); if (d > REACH) continue; if (d < md) md = d; const q = d * d + .06, w = 1 / (q * q); sw += w; sh += w * (S[o + 4] + S[o + 5] * ca); }
      if (sw) { const r = sh / sw; h = r + (h - r) * ss(0, Math.min(REACH - 6, 26 + Math.abs(h - r) * 2.3), md); } }
    O.d = md; return O.h = h;
  }
  // Nächste Straße: { e, i, s, lat, d, tx, tz }; d = Abstand zum Rand (innen negativ)
  function road(x, z) {
    const l = slim.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return null; let b = null, bd = 1e9; for (const p of l) { const [e, i] = p, d = Math.hypot(e.x[i] - x, e.z[i] - z) - e.half; if (d < bd) { bd = d; b = p; } } if (!b) return null;
    const [e, i] = b, dx = x - e.x[i], dz = z - e.z[i], al = dx * e.tx[i] + dz * e.tz[i], lat = dx * e.tz[i] - dz * e.tx[i]; return { e, i, s: clamp(i * e.ds + al, 0, e.L), lat, d: Math.abs(lat) - e.half, tx: e.tx[i], tz: e.tz[i] };
  }
  // Leitplanken: Schnellstraße beidseitig, Pass nur zur Talseite; Lücken an Kreuzungen. Infinity = keine
  for (const e of edges) { e.wl = new Float32Array(e.n).fill(Infinity); e.wr = new Float32Array(e.n).fill(Infinity); if (!e.rail) continue; for (let i = 0; i < e.n; i++) { const s = i * e.ds; if (s < 34 || s > e.L - 34) continue; for (const q of [1, -1]) if (e.kind === 'fast' || land(e.x[i] + e.tz[i] * q * (e.half + 13), e.z[i] - e.tx[i] * q * (e.half + 13)) < e.y[i] - 1.6) (q > 0 ? e.wl : e.wr)[i] = e.half + 1.5; } }
  const nearest = (x, z, ok = () => true) => { let b = null, bd = 1e18; for (const e of edges) if (ok(e)) for (let i = 0; i < e.n; i += 3) { const d = (e.x[i] - x) ** 2 + (e.z[i] - z) ** 2; if (d < bd) { bd = d; b = [e, i]; } } return { e: b[0], i: b[1], d: Math.sqrt(bd) }; };
  const woods = (x, z, h) => wood(x, z, h), pk = { x: (nodes.c33.x + nodes.c53.x) / 2, z: (nodes.c42.z + nodes.c44.z) / 2 }, park = (x, z) => 1 - ss(182, 198, Math.max(Math.abs(x - pk.x), Math.abs(z - pk.z))), town = (x, z) => (1 - ss(10, 70, cityD(-x, z))) * (1 - park(x, z));

  // ---------- Häuser: Hochhäuser in den Blöcken der Stadt, Dörfer entlang der Straßen
  const r = rng(77), towers = [], houses = [], solid = new Map(), block = (o, R) => { for (let a = Math.floor((o.x - R) / 32); a <= Math.floor((o.x + R) / 32); a++) for (let b = Math.floor((o.z - R) / 32); b <= Math.floor((o.z + R) / 32); b++) put(solid, key(a, b), o); };
  const mid = [CITY.x0 + CITY.step * 4, CITY.n0 + CITY.step * 3.5];
  for (let i = 0; i < CITY.nx - 1; i++) for (let j = 0; j < CITY.ny - 1; j++) { if ((i === 3 || i === 4) && (j === 2 || j === 3)) continue; const a = CITY.x0 + i * CITY.step, b = CITY.n0 + j * CITY.step, G0 = CITY.step / 2 - 13;
    for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) { if (u % 3 && v % 3) continue; if (r() < .05) continue; const p = G0 / 2, w = p - 3 - r() * 7, l = p - 3 - r() * 7, side = (k, s) => (k - 1.5) * p + (k === 0 ? 1 : k === 3 ? -1 : 0) * -(p - s) / 2, e = a + CITY.step / 2 + side(u, w), n = b + CITY.step / 2 + side(v, l), core = Math.exp(-((e - mid[0]) ** 2 + (n - mid[1]) ** 2) / 2.6e5), t = { x: -e, z: n, y: CITY.y, w, l, h: 12 + r() ** 2 * 26 + core * (22 + r() ** 2 * 125), s: r(), c: r(), fx: u === 0 ? 1 : u === 3 ? -1 : 0, fz: v === 0 ? -1 : v === 3 ? 1 : 0, b: i * 10 + j }; t.off = SITES.some(s => s.b[0] === i && s.b[1] === j && s.l.includes(u + ',' + v)); if (!t.off) towers.push(t); /* fx, fz: Seiten zur Straße */ block({ x: t.x, z: t.z, w: w / 2, l: l / 2, c: 1, s: 0, off: t.off }, 45); } }
  for (const id in VILLAGES) for (const [e, dir] of nodes[id].out) for (let s = 34; s < Math.min(330, e.L / 2 - 20); s += 25) for (const side of [-1, 1]) {
    if (r() < .16 + s / 900) continue; const i = clamp(Math.round((dir > 0 ? s : e.L - s) / e.ds), 0, e.n - 1), lat = side * (e.half + 11 + r() * 6), x = e.x[i] + e.tz[i] * lat, z = e.z[i] - e.tx[i] * lat; land(x, z); if (O.d < 6.5 || houses.some(h => (h.x - x) ** 2 + (h.z - z) ** 2 < 400)) continue;
    const yaw = Math.atan2(e.tx[i], e.tz[i]) + (side > 0 ? Math.PI : 0), w = 5.5, l = 6.2; houses.push({ x, z, y: O.h, yaw, k: r() * 4 | 0, id }); block({ x, z, w, l, c: Math.cos(yaw), s: Math.sin(yaw) }, 12); }
  const churches = Object.keys(VILLAGES).map(id => { const o = nodes[id]; for (let a = 0; a < 6.3; a += .4) for (const R of [38, 48, 60]) { const x = o.x + Math.cos(a) * R, z = o.z + Math.sin(a) * R; land(x, z); if (O.d > 13 && !houses.some(h => (h.x - x) ** 2 + (h.z - z) ** 2 < 600)) { block({ x, z, w: 5, l: 13, c: Math.cos(a), s: Math.sin(a) }, 18); return { x, z, y: O.h, yaw: a }; } } return null; }).filter(Boolean);

  // Laternen in der Stadt, abwechselnd links und rechts
  const lamps = []; for (const e of edges) if (e.kind === 'city') for (let s = 30, q = e.id % 2 ? 1 : -1; s < e.L - 24; s += 38, q = -q) { const i = Math.round(s / e.ds), lat = q * (e.half + 1), x = e.x[i] + e.tz[i] * lat, z = e.z[i] - e.tx[i] * lat; const off = inSite(x, z); if (!off) lamps.push({ x, z, y: e.y[i], yaw: Math.atan2(e.tx[i], e.tz[i]) + (q > 0 ? Math.PI : 0), e: e.id }); block({ x, z, r: .13, off }, 4); }

  // Straßenbäume und parkende Autos. Erst nach Bonustafeln und Schanzen aufstellen (furnish), sonst verschieben sich deren Plätze und Spielstände
  const parked = [], street = new Map(); function furnish() {
    for (const [k, l] of solid) if (l.some(o => o.off)) solid.set(k, l.filter(o => !o.off));
    const r = rng(4242); for (const e of edges) if (e.kind === 'city') for (const q of [1, -1]) {
      const P = (s, lat) => { const i = Math.round(s / e.ds); return { x: e.x[i] + e.tz[i] * lat, z: e.z[i] - e.tx[i] * lat, y: e.y[i], yaw: Math.atan2(e.tx[i], e.tz[i]) }; };
      for (let s = 32; s < e.L - 30; s += 6.6) if (r() < .24) { const o = P(s, q * 6.15); o.y += M.street.deck(o.x, o.z); o.k = r() * 2.3 | 0; o.v = r(); if (q > 0) o.yaw += Math.PI; if (inSite(o.x, o.z)) continue; parked.push(o); block({ x: o.x, z: o.z, w: .9, l: 2.2, c: Math.cos(o.yaw), s: Math.sin(o.yaw) }, 6); }
      for (let s = 49; s < e.L - 40; s += 38) { const o = P(s, q * 8.1); if (inSite(o.x, o.z)) continue; const k = key(Math.floor(o.x / CELL), Math.floor(o.z / CELL)); put(street, k, { x: o.x, z: o.z, y: o.y - .1, k: 0, s: .42 + r() * .16, h: 1.15, r: r() * 6.28 }); }
    } trees.clear();
  }

  // ---------- Bäume je Feld von 64 m, immer gleich gewürfelt; dieselbe Liste dient Grafik und Aufprall
  const trees = new Map();
  function treesIn(i, j) {
    const k = key(i, j), got = trees.get(k); if (got) return got; const r = rng((i * 73856093 ^ j * 19349663) >>> 0), out = []; if (trees.size > 6000) trees.delete(trees.keys().next().value);
    const X = i * CELL, Z = j * CELL, mid = wood(X + 32, Z + 32, base(X + 32, Z + 32)), inCity = cityD(-X - 32, Z + 32) < 60; if (!inCity) for (let n = 0; n < 44; n++) {
      const x = X + r() * CELL, z = Z + r() * CELL, q = r(), v = r(), s = r(), f = n % 4 ? mid : wood(x, z, base(x, z)); if (q > f * .92 + .012) continue; const h = land(x, z), d = O.d; if (d < 5 || h > 505 || h < LAKE.y + 1.2) continue; if (d > 25 && Math.abs(land(x + 4, z) - h) + Math.abs(land(x, z + 4) - h) > 6.5) continue;
      const near = solid.get(key(Math.floor(x / 32), Math.floor(z / 32))); if (near?.some(o => o.w && Math.hypot(o.x - x, o.z - z) < 14)) continue; const con = noise(x * .004 + 40, z * .004) * .7 + h / 620 + v * .3 > .72; out.push({ x, z, y: h - .25, k: con ? (v > .5 ? 3 : 1) : (v > .7 ? 2 : 0), s: .8 + s * .55, h: .9 + v * .28, r: q * 60 % 6.28 }); }
    if (cityD(-X - 32, Z + 32) < -CITY.step) { const cx = -(CITY.x0 + CITY.step * 4), cz = CITY.n0 + CITY.step * 3; for (let n = 0; n < 9; n++) { const x = X + r() * CELL, z = Z + r() * CELL; if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) < CITY.step - 22) out.push({ x, z, y: CITY.y - .3, k: r() > .5 ? 0 : 2, s: .7 + r() * .4, h: 1, r: r() * 6.28 }); } }
    const row = street.get(k); if (row) out.push(...row); trees.set(k, out); return out;
  }
  // Feste Hindernisse um einen Punkt
  function solids(x, z) { const l = [], a = solid.get(key(Math.floor(x / 32), Math.floor(z / 32))); if (a) l.push(...a); const i = Math.floor(x / CELL), j = Math.floor(z / CELL), u = x / CELL - i < .5 ? -1 : 1, v = z / CELL - j < .5 ? -1 : 1; for (const p of [i, i + u]) for (const q of [j, j + v]) for (const t of treesIn(p, q)) if (Math.abs(t.x - x) < 5 && Math.abs(t.z - z) < 5) l.push({ x: t.x, z: t.z, r: .3 * t.s }); return l; }

  // ---------- Weg durchs Netz: schnellste Folge von Kanten zwischen zwei Kreuzungen
  function path(from, to) {
    const cost = new Map([[from, 0]]), via = new Map(), open = new Set([from]); while (open.size) { let n = null; for (const o of open) if (!n || cost.get(o) < cost.get(n)) n = o; open.delete(n); if (n === to) break; for (const [e, d] of nodes[n].out) { const m = (d > 0 ? e.b : e.a).id, c = cost.get(n) + e.L / (e.v || 25); if (c < (cost.get(m) ?? 1e12)) { cost.set(m, c); via.set(m, [e, d, n]); open.add(m); } } }
    const out = []; for (let n = to; n !== from;) { const v = via.get(n); if (!v) return null; out.unshift([v[0], v[1]]); n = v[2]; } return out;
  }
  const points = steps => { const out = []; for (const [e, d, i0 = 0, i1 = e.n - 1] of steps) { const a = [], lo = Math.min(i0, i1), hi = Math.max(i0, i1); for (let i = lo; i <= hi; i++) a.push([e.x[i], e.z[i], e.y[i]]); if (d < 0) a.reverse(); if (out.length) a.shift(); out.push(...a); } return out; };
  const loop = via => { const p = []; for (let i = 1; i < via.length; i++) p.push(...path(via[i - 1], via[i])); return points(p); };
  // Vom Standort zum Ziel; der kürzere Weg über eins der beiden Enden der eigenen Straße
  function guide(x, z, to) {
    const { e, i } = nearest(x, z), n = nodes[to]; let best = null; for (const [o, d] of [[e.b, 1], [e.a, -1]]) { const p = o === n ? [] : path(o.id, to); if (!p) continue; const own = [e, d, i, d > 0 ? e.n - 1 : 0], c = (d > 0 ? e.L - i * e.ds : i * e.ds) / (e.v || 25) + p.reduce((s, [q]) => s + q.L / (q.v || 25), 0); if (!best || c < best.c) best = { c, p: [own, ...p] }; } return best && points(best.p);
  }
  // Weg bis zu einem Punkt mitten auf einer Straße
  function guideAt(x, z, X, Z) {
    const A = nearest(x, z), B = nearest(X, Z), { e, i } = A, t = B.e, j = B.i, c = (q, n) => n * q.ds / (q.v || 25); if (e === t) return points([[e, j >= i ? 1 : -1, i, j]]);
    let best = null; for (const [o, d] of [[e.b, 1], [e.a, -1]]) for (const [n, D] of [[t.a, 1], [t.b, -1]]) { const p = o === n ? [] : path(o.id, n.id); if (!p) continue; const cost = c(e, d > 0 ? e.n - 1 - i : i) + c(t, D > 0 ? j : t.n - 1 - j) + p.reduce((s, [q]) => s + c(q, q.n), 0); if (!best || cost < best.c) best = { c: cost, p: [[e, d, i, d > 0 ? e.n - 1 : 0], ...p, [t, D, D > 0 ? 0 : t.n - 1, j]] }; } return best && points(best.p);
  }
  const length = edges.reduce((s, e) => s + e.L, 0);
  const M = { nodes, edges, land, out: O, road, nearest, base, woods, town, towers, houses, churches, lamps, parked, furnish, block, treesIn, solids, path, loop, guide, guideAt, length, noise, fbm };
  // deck: Höhe, auf der Autos und Menschen stehen. In der Stadt mit Quergefälle und Bordstein, sonst wie land
  M.street = makeStreet(M); M.deck = (x, z) => land(x, z) + M.street.deck(x, z); return M;
}
