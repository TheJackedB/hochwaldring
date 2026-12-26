// Karosserieform als Rechenregel: aus Längsprofil, Breiten und Aufbau eines Autos entstehen alle Flächen.
import * as THREE from '../vendor/three.module.js';
export const tab = (t, z) => { for (let i = 1; i < t.length; i++) if (z <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; let f = Math.max(0, (z - a) / (b - a)); f = f * f * (3 - 2 * f) * .5 + f * .5; return p + (q - p) * f; } return t.at(-1)[1]; };
export const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e, cl = v => Math.max(0, Math.min(1, v)), sm = v => { v = cl(v); return v * v * (3 - 2 * v); }, bell = v => Math.exp(-v * v);
export const surf = (nu, nv, f, uvf = (u, v) => [u, v]) => { const pos = [], uv = [], idx = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...f(i / nu, j / nv)); uv.push(...uvf(i / nu, j / nv)); } const w = nv + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const EXP = .42;
export function shape(d) {
  const { Z1, TOP, WID, a, b } = d, C = d.cab, zA = -b + .44, zB = a - .46;
  const arch = z => { let y = .15; for (const c of [a, -b]) { const e = .4 ** 2 - (z - c) ** 2; if (e > 0) y = Math.max(y, .34 + Math.sqrt(e)); } return y; };
  // Ausgestellte Radhäuser, eingezogene Türen und eine Lichtkante unter der Schulter
  const flare = (z, y) => Math.max(d.flare[0] * sm((.72 - Math.abs(z - a)) / .32), d.flare[1] * sm((.76 - Math.abs(z + b)) / .32)) * sm((.84 - y) / .1);
  const waist = (z, y) => { const m = sm((z - zA) / .55) * sm((zB - z) / .5); return m * (.026 * bell((y - .47) / .15) - .01 * bell((y - .27) / .06)) + .012 * bell((y - .69) / .035) * sm((Z1 - .5 - Math.abs(z)) / .5); };
  const lowW = (z, y) => tab(WID, z) * (.95 + .05 * Math.min(1, (y - .15) / .35)) + flare(z, y) - waist(z, y);
  const shoulder = z => tab(TOP, z) - .22;
  const halfW = (z, y) => { const ym = shoulder(z), top = tab(TOP, z); if (y <= ym) return lowW(z, y); const q = (y - ym) / (top - ym); return q >= 1 ? 0 : tab(WID, z) * Math.sqrt(1 - q ** (2 / EXP)) ** EXP; };
  const bz = u => Z1 * (.5 * u + .5 * Math.sin(u * Math.PI / 2)); // zu Bug und Heck hin feiner
  // Wölbungen auf Haube und Kotflügeln: [x, Breite, Höhe, z von, z bis]
  const bulge = (x, z) => d.bulge.reduce((s, [x0, w, h, z0, z1]) => s + h * sm((z - z0) * 3) * sm((z1 - z) * 3) * bell((Math.abs(x) - x0) / w), 0);
  const topY = (x, z) => { const ym = shoulder(z), c = cl(Math.abs(x) / tab(WID, z)) ** (1 / EXP); return ym + (tab(TOP, z) - ym) * Math.sqrt(1 - c * c) ** EXP + bulge(x, z); };
  // Punkt der Außenhaut: u -1..1 längs, t 0..1 rundherum. low: unterhalb geschlossen (Radhäuser stanzt der Shader)
  const skinP = (u, t, s, cutArch) => { const z = bz(u), top = tab(TOP, z), y0 = .15 + .075 * sm((-z - b - .4) / .5), yb = Math.max(y0, cutArch ? arch(z) : 0), ym = Math.max(shoulder(z), yb), q = t < s ? t / s : t > 1 - s ? (1 - t) / s : -1; if (q >= 0) { const y = yb + (ym - yb) * q; return [lowW(z, y) * (t < .5 ? 1 : -1), y, z]; } const g = (t - s) / (1 - 2 * s) * Math.PI, x = tab(WID, z) * pw(Math.cos(g), EXP); return [x, Math.max(yb, ym + (top - ym) * Math.abs(Math.sin(g)) ** EXP + bulge(x, z)), z]; };
  // Aufbau: schräge Seitenscheiben bis CS, darüber das gerundete Dach. z von C.r bis C.f
  const CS = .2, belt = C.belt, H = Math.max(...C.TOP.map(e => e[1])) - belt, sideX = (z, y) => tab(C.WID, z) * (C.w - .21 * cl((y - belt) / H));
  const cabP = (z, t, o = 0) => { const h = tab(C.TOP, z), ys = Math.max(belt, h - .075), m = t > .5 ? -1 : 1, q = t > .5 ? 1 - t : t; if (q < CS) { const y = belt - .04 + (ys - belt + .04) * q / CS; return [m * (sideX(z, y) + o), y, z]; } const g = (q - CS) / (1 - 2 * CS) * Math.PI; return [m * (sideX(z, ys) + o) * Math.max(0, Math.cos(g)) ** .5, ys + (h - ys) * Math.sin(g) ** .5 + o, z]; };
  // z der Front (dir 1) oder des Hecks (dir -1) an der Stelle (x, y)
  const faceZ = (x, y, dir, o = .012) => { x = Math.abs(x); let p = Z1, q = 1.2; if (halfW(dir * p, y) >= x) return dir * (p + o * .7); for (let i = 0; i < 20; i++) { const m = (p + q) / 2; if (halfW(dir * m, y) >= x) q = m; else p = m; } return dir * (q + o); };
  return { d, C, Z1, TOP, WID, a, b, zA, zB, arch, lowW, shoulder, halfW, bz, topY, skinP, CS, sideX, cabP, faceZ };
}
// Öffnung mit runden Ecken: v ist das nach innen versetzte Vieleck für den Shader (Abstand minus r), o der fertige Umriss
export function rounded(P, r = .02) {
  const n = P.length; let A = 0; for (let i = 0; i < n; i++) { const [x, y] = P[i], [X, Y] = P[(i + 1) % n]; A += x * Y - X * y; } const s = Math.sign(A), N = i => { const [x, y] = P[(i + n) % n], [X, Y] = P[(i + 1) % n], l = Math.hypot(X - x, Y - y); return [-(Y - y) / l * s, (X - x) / l * s]; }; // Normale nach innen
  const v = P.map(([x, y], i) => { const p = N(i - 1), q = N(i), k = r / Math.max(.35, 1 + p[0] * q[0] + p[1] * q[1]); return [x + (p[0] + q[0]) * k, y + (p[1] + q[1]) * k]; }), o = [];
  v.forEach(([x, y], i) => { const p = N(i - 1), q = N(i); let a = Math.atan2(-p[1], -p[0]), b = Math.atan2(-q[1], -q[0]), e = b - a; while (e * s < -1e-6) e += s * 2 * Math.PI; if (Math.abs(e) > Math.PI) { o.push(P[i]); return; } for (let k = 0; k <= 4; k++) { const g = a + e * k / 4; o.push([x + Math.cos(g) * r, y + Math.sin(g) * r]); } });
  return { v, r, o };
}
// Zeichenfläche in Metern: draw(g, Y) erhält die Umrechnung der Höhe
export function paper(w, y0, y1, res, draw, bg) { const c = document.createElement('canvas'); c.width = w * res; c.height = (y1 - y0) * res; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } g.scale(res, res); g.lineJoin = 'round'; draw(g, y => y1 - y); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
// Vereinfachte Markenzeichen als runde Plakette
export function emblem(g, kind, x, y, r) {
  const c = (R, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); };
  if (kind === 'bmw') { c(r, '#c9ccd0'); c(r * .94, '#0c0d0f'); c(r * .62, '#f4f4f4'); g.fillStyle = '#1c69b5'; for (const a of [Math.PI, 0]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * .58, a, a + Math.PI / 2); g.fill(); } }
  else if (kind === 'star') { c(r, '#d6d9dd'); c(r * .9, '#101215'); g.fillStyle = '#e8eaed'; for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2.0944; poly(g, [[x + Math.cos(a) * r * .9, y + Math.sin(a) * r * .9], [x + Math.cos(a + 1.05) * r * .16, y + Math.sin(a + 1.05) * r * .16], [x + Math.cos(a - 1.05) * r * .16, y + Math.sin(a - 1.05) * r * .16]]); g.fill(); } }
  else if (kind === 'crest') { g.fillStyle = '#c8a24a'; poly(g, [[x - r * .78, y - r * .9], [x + r * .78, y - r * .9], [x + r * .7, y + r * .3], [x, y + r], [x - r * .7, y + r * .3]]); g.fill(); g.fillStyle = '#a3171c'; g.fillRect(x - r * .62, y - r * .72, r * .6, r * .6); g.fillRect(x + r * .02, y - r * .06, r * .56, r * .4); g.fillStyle = '#17181a'; g.fillRect(x + r * .02, y - r * .72, r * .6, r * .16); g.fillRect(x - r * .56, y + r * .1, r * .5, r * .14); }
  else { c(r, '#d9962f'); c(r * .8, '#5a2c14'); c(r * .45, '#f3c417'); }
}
// Mehrere Geometrien zu einer ohne Index verbinden
export const joinGeo = l => { const out = new THREE.BufferGeometry(); l = l.map(g => g.index ? g.toNonIndexed() : g); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(l.reduce((s, g) => s + g.attributes.position.count, 0) * n); let o = 0; for (const g of l) { if (g.attributes[k]) a.set(g.attributes[k].array, o); o += g.attributes.position.count * n; } out.setAttribute(k, new THREE.BufferAttribute(a, n)); } return out; };
