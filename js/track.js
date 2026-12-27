// Strecke: Mittellinie aus Kontrollpunkten, Höhenprofil, Ideallinie und Tempoprofil.
import { SPEC, G, RHO } from './physics.js';
import { puddleMap } from './weather.js';
import { TRACK, trackById } from './tracks.js';
const mod = (a, n) => ((a % n) + n) % n;
export function buildTrack(id = TRACK.id) {
  const def = trackById(id), PTS = def.pts;
  // Catmull-Rom (zentripetal genug durch gleichmäßige Punkte), dann gleichmäßig abtasten und glätten
  const raw = [], P = PTS.length;
  for (let i = 0; i < P; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(k => PTS[mod(i + k, P)]);
    for (let j = 0; j < 60; j++) {
      const t = j / 60;
      raw.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
  }
  let pts = resample(raw, 2);
  for (let it = 0; it < def.smooth; it++) pts = pts.map((p, i) => { const a = pts[mod(i - 1, pts.length)], b = pts[(i + 1) % pts.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  pts = resample(pts, 2);
  const N = pts.length, x = new Float64Array(N), z = new Float64Array(N);
  pts.forEach((p, i) => { x[i] = p[0]; z[i] = p[1]; });
  let L = 0; for (let i = 0; i < N; i++) L += Math.hypot(x[(i + 1) % N] - x[i], z[(i + 1) % N] - z[i]);
  const ds = L / N, half = def.half ?? 6.5;
  const tx = new Float64Array(N), tz = new Float64Array(N), y = new Float64Array(N), k = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = mod(i - 1, N), b = (i + 1) % N, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l;
    const p = i / N * 2 * Math.PI;
    y[i] = def.y(p);
  }
  for (let i = 0; i < N; i++) { const a = mod(i - 3, N), b = (i + 3) % N; k[i] = Math.asin(tx[b] * tz[a] - tz[b] * tx[a]) / (6 * ds); }
  // Überhöhte Kurven: bank = Anstieg nach außen (Tangens), weich ein- und ausgeblendet; out = +1, wenn außen links ist
  let bank = null, out = 0;
  if (def.bank) { const full = Math.tan(def.bank * Math.PI / 180), W = Math.round(70 / ds), box = a => a.map((_, i) => { let s = 0; for (let j = -W; j <= W; j++) s += a[mod(i + j, N)]; return s / (2 * W + 1); }); out = -Math.sign(k.reduce((a, b) => a + b, 0)); bank = box(box(k.map(v => Math.abs(v) > .0015 ? full : 0))); }
  // Höhe der Fahrbahn über der Mittellinie, gedreht um die Innenkante; hinter der Außenmauer steigt nichts mehr
  const rise = (i, lat) => bank ? bank[i] * Math.min(2 * half + 1.5, Math.max(0, out * lat + half)) : 0;
  // Auslauf bis zur Leitplanke; innen an engen Kurven schmaler, damit sich nichts überschneidet
  const side = sgn => {
    let w = Array.from({ length: N }, (_, i) => { let m = half + 13; for (let j = -8; j <= 8; j++) { const c = k[mod(i + j, N)] * sgn; if (c > 0) m = Math.min(m, 0.75 / c); } return Math.max(m, half + 3.5); });
    const st = Math.round(60 / ds); // Boxengerade: Mauer näher
    for (let i = -110; i < st + 40; i++) w[mod(i, N)] = Math.min(w[mod(i, N)], half + 6);
    for (let n = 0; n < 40; n++) w = w.map((v, i) => Math.min(v, (w[mod(i - 1, N)] + w[(i + 1) % N]) / 2 + 0.02));
    if (bank && sgn === out) w = w.map((v, i) => Math.min(v, half + 1.2 + 4 * (1 - bank[i] / Math.tan(def.bank * Math.PI / 180))));
    return Float64Array.from(w);
  };
  const T = { id: def.id, N, ds, L, half, x, z, y, tx, tz, k, bank, out, rise, wallL: side(1), wallR: side(-1) };
  lookups(T); racingLine(T); puddleMap(T);
  return T;
}
// Nachschlagen auf der Mittellinie: query = Ort neben der Strecke, at = Punkt nach s Metern
function lookups(T) {
  const { N, ds, L, x, z, y, tx, tz } = T;
  T.query = (px, pz, prev) => {
    let bi = 0, bd = Infinity;
    const scan = (from, to) => { for (let j = from; j <= to; j++) { const i = mod(j, N), d = (x[i] - px) ** 2 + (z[i] - pz) ** 2; if (d < bd) { bd = d; bi = i; } } };
    if (prev) { scan(prev.i - 7, prev.i + 7); if (bd > 1600) scan(0, N - 1); } else scan(0, N - 1);
    let f = ((px - x[bi]) * tx[bi] + (pz - z[bi]) * tz[bi]) / ds; let i = bi;
    if (f < 0) { i = mod(bi - 1, N); f += 1; } if (T.closed === false && (bi === 0 && i || i === N - 1)) { i = bi === 0 ? 0 : N - 2; f = bi === 0 ? 0 : 1; } f = Math.min(Math.max(f, 0), 1);
    const j = (i + 1) % N, m = (a) => a[i] + (a[j] - a[i]) * f;
    let ex = m(tx), ez = m(tz); const l = Math.hypot(ex, ez); ex /= l; ez /= l;
    const lat = (px - m(x)) * ez - (pz - m(z)) * ex;
    const g0 = (y[j] - y[mod(i - 1, N)]) / (2 * ds), g1 = (y[(j + 1) % N] - y[i]) / (2 * ds);
    const b = T.bank ? m(T.bank) : 0, h = b ? b * Math.min(2 * T.half + 1.5, Math.max(0, T.out * lat + T.half)) : 0;
    return { i, s: (i + f) * ds, lat, y: m(y) + h, cross: b && T.out * lat + T.half > 0 ? T.out * b : 0, tx: ex, tz: ez, nx: ez, nz: -ex, grade: g0 + (g1 - g0) * f, wallL: m(T.wallL), wallR: m(T.wallR) };
  };
  T.at = (s, lat = 0) => { const p = mod(s, L) / ds, i = Math.floor(p) % N, f = p - Math.floor(p), j = (i + 1) % N, m = a => a[i] + (a[j] - a[i]) * f; const ex = m(tx), ez = m(tz); return { i, x: m(x) + ez * lat, z: m(z) - ex * lat, y: m(y) + (T.rise?.(i, lat) ?? 0), tx: ex, tz: ez, yaw: Math.atan2(ex, ez) }; };
}
// Weg durch die offene Welt als Strecke: Punkte [x, z, y] alle paar Meter. Rundkurs mit Ideallinie oder Navi-Weg auf der rechten Spur
export function routeTrack(points, closed, race) {
  let p = lay(points, 2, closed); const n = p.length, at = i => closed ? mod(i, n) : Math.min(n - 1, Math.max(0, i)); for (let r = 0; r < 26; r++) p = p.map((v, i) => { const a = p[at(i - 1)], b = p[at(i + 1)]; return [(a[0] + 2 * v[0] + b[0]) / 4, (a[1] + 2 * v[1] + b[1]) / 4, v[2]]; });
  p = lay(p, 2, closed); const N = p.length, A = () => new Float64Array(N), [x, z, y, tx, tz, k] = [A(), A(), A(), A(), A(), A()], I = i => closed ? mod(i, N) : Math.min(N - 1, Math.max(0, i)); let L = 0; p.forEach((q, i) => { [x[i], z[i], y[i]] = q; const o = p[(i + 1) % N]; if (closed || i < N - 1) L += Math.hypot(o[0] - q[0], o[1] - q[1]); }); const ds = closed ? L / N : L / (N - 1);
  for (let i = 0; i < N; i++) { const a = I(i - 1), b = I(i + 1), dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1; tx[i] = dx / l; tz[i] = dz / l; } for (let i = 0; i < N; i++) { const a = I(i - 3), b = I(i + 3); k[i] = Math.asin(Math.min(1, Math.max(-1, tx[b] * tz[a] - tz[b] * tx[a]))) / (6 * ds); }
  const T = { id: 'weg', N, ds, L: N * ds, half: 5, x, z, y, tx, tz, k, wallL: A().fill(1e6), wallR: A().fill(1e6), closed, puddleAt: () => 0 }; lookups(T); if (race) racingLine(T); else { T.line = A().fill(-2.4); T.lineK = k; speedProfile(T); } return T;
}
function lay(p, step, closed) { if (closed) return resample(p.slice(0, -1), step); const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const M = Math.max(8, Math.round(c.at(-1) / step)), out = []; let j = 0; for (let i = 0; i <= M; i++) { const s = i / M * c.at(-1); while (j < p.length - 2 && c[j + 1] < s) j++; const f = (s - c[j]) / (c[j + 1] - c[j] || 1); out.push(p[j].map((v, q) => v + (p[j + 1][q] - v) * f)); } return out; }
function resample(p, step) {
  const n = p.length, c = [0]; for (let i = 0; i < n; i++) c.push(c[i] + Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]));
  const M = Math.round(c[n] / step), out = []; let j = 0;
  for (let i = 0; i < M; i++) { const s = i / M * c[n]; while (c[j + 1] < s) j++; const f = (s - c[j]) / (c[j + 1] - c[j]), a = p[j], b = p[(j + 1) % n]; out.push(a.map((v, q) => v + (b[q] - v) * f)); }
  return out;
}
function racingLine(T) {
  const { N, x, z, tx, tz, ds } = T, st = 5, M = Math.floor(N / st), lim = T.half - 1.5, e = new Float64Array(M);
  const X = i => x[i * st] + tz[i * st] * e[i], Z = i => z[i * st] - tx[i * st] * e[i];
  for (let it = 0; it < 5000; it++) for (let i = 0; i < M; i++) { // minimale Krümmung im Streckenschlauch
    const a = mod(i - 1, M), b = (i + 1) % M, a2 = mod(i - 2, M), b2 = (i + 2) % M, I = i * st;
    const gx = (4 * (X(a) + X(b)) - X(a2) - X(b2)) / 6 - x[I], gz = (4 * (Z(a) + Z(b)) - Z(a2) - Z(b2)) / 6 - z[I];
    e[i] += 1.3 * (Math.min(lim, Math.max(-lim, gx * tz[I] - gz * tx[I])) - e[i]); e[i] = Math.min(lim, Math.max(-lim, e[i]));
  }
  let line = new Float64Array(N);
  for (let i = 0; i < N; i++) { const p = i / N * M, j = Math.floor(p), f = p - j; line[i] = e[j % M] + (e[(j + 1) % M] - e[j % M]) * f; }
  for (let n = 0; n < 12; n++) line = line.map((v, i) => (line[mod(i - 1, N)] + 2 * v + line[(i + 1) % N]) / 4);
  T.line = line; const lk = T.lineK = new Float64Array(N), H = 4;
  const lx = i => x[i] + tz[i] * line[i], lz = i => z[i] - tx[i] * line[i];
  for (let i = 0; i < N; i++) {
    const a = mod(i - H, N), b = (i + H) % N, ax = lx(i) - lx(a), az = lz(i) - lz(a), bx = lx(b) - lx(i), bz = lz(b) - lz(i);
    lk[i] = Math.asin((az * bx - ax * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz))) / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2);
  }
  speedProfile(T);
}
// Tempoprofil für einen Gripfaktor: Kurvenlimit, dann rückwärts bremsen und vorwärts beschleunigen
// Ohne eigenes Auto (spec) gilt es als Standardprofil der Strecke
export function speedProfile(T, grip = 1, spec) {
  const S = spec ?? SPEC, P = 0.92 * Math.max(...S.torque.map(([r, t]) => r * t)) * Math.PI / 30;
  const { N, ds, lineK: lk } = T, mu = 0.8765 * S.mu * grip, aero = 0.5 * RHO * S.cla / S.m, v = new Float64Array(N), cap = S.cap ?? 84; if (!spec) T.speed = v;
  const vert = Array.from({ length: N }, (_, i) => (T.y[(i + 5) % N] - 2 * T.y[i] + T.y[mod(i - 5, N)]) / (25 * ds * ds));
  // Überhöhung (T.bank) trägt in der Steilkurve einen Teil der Querkraft
  for (let i = 0; i < N; i++) { const s = T.bank?.[i] ?? 0, d = Math.abs(lk[i]) * (1 - mu * s) - mu * (aero + vert[i]); v[i] = d > 1e-4 ? Math.min(cap, Math.sqrt((mu + s) * G / d)) : cap; }
  const room = (i, s) => { const c = mu * (G + aero * s * s), l = lk[i] * s * s; return Math.sqrt(Math.max(0, c * c - l * l)); };
  for (let i = 2 * N; i > 0; i--) { const a = i % N, b = (i - 1) % N, s = v[a]; v[b] = Math.min(v[b], Math.sqrt(s * s + 2 * ds * (0.86 * room(a, s) + 0.0007 * s * s))); }
  for (let i = 0; i < 2 * N; i++) { const a = i % N, b = (i + 1) % N, s = v[a]; v[b] = Math.min(v[b], Math.sqrt(s * s + 2 * ds * Math.max(0.3, Math.min(0.5 * room(a, s), P / S.m / Math.max(s, 15) - 0.65 * S.cda / S.m * s * s)))); }
  return v;
}
