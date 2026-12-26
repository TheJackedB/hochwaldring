// Form des BMW M2 (G87): Profile, Breiten und Aufbau. Grundlage für das ferne (carmodel.js) und das nahe Modell (m2.js).
import * as THREE from '../vendor/three.module.js';
import { SPEC } from './physics.js';
const tab = (t, z) => { for (let i = 1; i < t.length; i++) if (z <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; let f = Math.max(0, (z - a) / (b - a)); f = f * f * (3 - 2 * f) * .5 + f * .5; return p + (q - p) * f; } return t.at(-1)[1]; };
// BMW M2 (G87): 4,58 m lang, 1,40 m hoch; Höhen und halbe Breiten über der Längsachse
const Z1 = 2.29;
const TOP = [[-Z1, .98], [-2.2, 1.07], [-1.95, 1.045], [-1.4, 1.03], [-.4, .97], [.8, .985], [1.5, .93], [2.0, .85], [2.18, .79], [Z1, .72]];
const WID = [[-Z1, .77], [-2.2, .87], [-1.95, .925], [-1.3, .935], [-.4, .905], [.6, .905], [1.4, .925], [1.95, .9], [2.18, .82], [Z1, .7]];
const CTOP = [[-1.78, 1.02], [-1.0, 1.33], [-.3, 1.402], [.1, 1.36], [.92, .96]], CWID = [[-1.78, .84], [-1.2, .97], [.3, 1], [.92, .94]];
const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const arch = z => { let y = .15; for (const c of [SPEC.a, -SPEC.b]) { const d = .4 ** 2 - (z - c) ** 2; if (d > 0) y = Math.max(y, .34 + Math.sqrt(d)); } return y; };
const cl = v => Math.max(0, Math.min(1, v)), sm = v => { v = cl(v); return v * v * (3 - 2 * v); };
// Ausgestellte Radhäuser unterhalb der Schulter
const flare = (z, y) => .042 * Math.max(sm((.62 - Math.abs(z - SPEC.a)) / .2), sm((.66 - Math.abs(z + SPEC.b)) / .2)) * sm((.84 - y) / .1);
const lowW = (z, y) => tab(WID, z) * (.95 + .05 * Math.min(1, (y - .15) / .35)) + flare(z, y);
const shoulder = z => tab(TOP, z) - .22;
// Halbe Karosseriebreite an der Stelle z in Höhe y
const halfW = (z, y) => { const ym = shoulder(z), top = tab(TOP, z); if (y <= ym) return lowW(z, y); const q = (y - ym) / (top - ym); return q >= 1 ? 0 : tab(WID, z) * Math.sqrt(1 - q ** (2 / .42)) ** .42; };
const bz = u => Z1 * (.5 * u + .5 * Math.sin(u * Math.PI / 2)); // zu Bug und Heck hin feiner
const surf = (nu, nv, f, uvf = (u, v) => [u, v]) => { const pos = [], uv = [], idx = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...f(i / nu, j / nv)); uv.push(...uvf(i / nu, j / nv)); } const w = nv + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
// Dachaufbau: schräge Seitenscheiben bis CS, darüber das gerundete Dach
const CS = .2, sideX = (z, y) => tab(CWID, z) * (.79 - .21 * cl((y - .92) / .48));
const cabP = (z, t, o = 0) => { const h = tab(CTOP, z), ys = Math.max(.92, h - .075), m = t > .5 ? -1 : 1, q = t > .5 ? 1 - t : t; if (q < CS) { const y = .88 + (ys - .88) * q / CS; return [m * (sideX(z, y) + o), y, z]; } const a = (q - CS) / (1 - 2 * CS) * Math.PI; return [m * (sideX(z, ys) + o) * Math.max(0, Math.cos(a)) ** .5, ys + (h - ys) * Math.sin(a) ** .5 + o, z]; };
// Aufkleber für Front, Heck und Seiten folgen der Karosserie
const faceZ = (x, y, d, o = .012) => { x = Math.abs(x); let a = Z1, b = 1.5; if (halfW(d * a, y) >= x) return d * (a + o * .7); for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (halfW(d * m, y) >= x) b = m; else a = m; } return d * (b + o); };
// Zeichenfläche in Metern: draw(g, X, Y, px) erhält Umrechnungen und Pixel je Meter
function paper(w, y0, y1, res, draw, bg) { const c = document.createElement('canvas'); c.width = w * res; c.height = (y1 - y0) * res; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } g.scale(res, res); g.lineJoin = 'round'; draw(g, y => y1 - y); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
function roundel(g, x, y, r) { const c = (R, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); }; c(r, '#c9ccd0'); c(r * .94, '#0c0d0f'); c(r * .62, '#f4f4f4'); g.fillStyle = '#1c69b5'; for (const a of [Math.PI, 0]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * .58, a, a + Math.PI / 2); g.fill(); } }
// Mehrere Geometrien zu einer ohne Index verbinden
const joinGeo = l => { const out = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(l.reduce((s, g) => s + g.attributes.position.count, 0) * n); let o = 0; for (const g of l) { if (g.attributes[k]) a.set(g.attributes[k].array, o); o += g.attributes.position.count * n; } out.setAttribute(k, new THREE.BufferAttribute(a, n)); } return out; };
export { joinGeo, tab, Z1, TOP, CTOP, CWID, WID, pw, arch, cl, sm, flare, lowW, shoulder, halfW, bz, surf, CS, sideX, cabP, faceZ, paper, poly, roundel };
