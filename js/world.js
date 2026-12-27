// Landschaft und Strecke. Oberflächen aus js/pbr.js, Licht und Himmel aus js/light.js, Bauten aus js/props.js.
import * as THREE from '../vendor/three.module.js';
const mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
import { rng } from './rand.js';
import './fast.js';
import { U, ROAD, TER, LAKE, patch } from './gfx.js';
import { makeSurfaces } from './pbr.js';
import { Light } from './light.js';
import { Batch, at, box, CON, MET, WOOD, PLASTER, W, ROWS, row, postKit, bridge, gantry, lamp, marker, board, pits, stand, person, tyres, rock } from './props.js';
import { Trees, Grass } from './plants.js';
import { THEME } from './gfx.js';
import { TRACK, NIGHT } from './tracks.js';
import { terrain, house, arch, tank, city } from './themes.js';
const theme = TRACK.theme;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
// Gitterwerte zwischenspeichern: das Gelände fragt dieselben Punkte sehr oft ab
const HC = 1 << 16, hI = new Int32Array(HC).fill(1 << 30), hJ = new Int32Array(HC), hV = new Float64Array(HC), grid = (i, j) => { const k = (i & 255) | (j & 255) << 8; if (hI[k] !== i || hJ[k] !== j) { hI[k] = i; hJ[k] = j; hV[k] = hash(i, j); } return hV[k]; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return (grid(i, j) * (1 - u) + grid(i + 1, j) * u) * (1 - v) + (grid(i, j + 1) * (1 - u) + grid(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1, y * 2.1) * .27 + noise(x * 4.3, y * 4.3) * .15;
function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
export function lake() {
  const m = new THREE.MeshStandardMaterial({ color: theme === 'kueste' ? 0x0c6a86 : 0x0b1614, envMapIntensity: theme === 'kueste' ? .5 : 1, roughness: .07, metalness: 0 }), w = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2).scale(LAKE.rx * 1.35, 1, LAKE.rz * 1.45), m); m.userData.patched = true; m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.uniforms.uNoise = U.uNoise; s.uniforms.uRain = U.uRain; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uTime,uRain;uniform highp sampler2D uNoise;float wv(vec2 p){float t=uTime*.6;vec2 q=p*.35+vec2(t*.5,t*.2),r=p.yx*.9-vec2(t*.6,-t*.3),s=p*2.6+t;return texture2D(uNoise,q/256.).r*.5+texture2D(uNoise,r/256.).r*.22+texture2D(uNoise,s/256.).r*.07;}').replace('#include <normal_fragment_maps>', '{float e=.35,k=1./(1.+distance(vWP,cameraPosition)*.012),a=wv(vWP.xz);vec3 g=vec3(wv(vWP.xz+vec2(e,0.))-a,0.,wv(vWP.xz+vec2(0.,e))-a)/e;normal=normalize((viewMatrix*vec4(normalize(vec3(0.,1.,0.)-g*(.16+.3*uRain)*k),0.)).xyz);}'); }; w.position.set(LAKE.x, LAKE.y, LAKE.z); w.layers.set(1); w.receiveShadow = true; return w;
}
export function buildWorld(scene, renderer, T, fine = true) {
  const { N, half } = T, R = rng(11); ROAD.L = T.L;
  const P = (i, lat, dy = 0) => [T.x[i] + T.tz[i] * lat, T.y[i] + (T.rise?.(i, lat) ?? 0) + dy, T.z[i] - T.tx[i] * lat];
  const surfaces = makeSurfaces(renderer, fine ? 1024 : 512); U.uA.value = surfaces.A; U.uB.value = surfaces.B; // noch leer, main.js ruft surfaces.draw()

  // Bänder entlang der Strecke
  const ribbon = (cols, colorF, mat, uvw = 6) => {
    const w = cols.length, pos = [], uv = [], col = [], idx = [];
    for (let i = 0; i <= N; i++) { const q = i % N; cols.forEach((c, j) => { const [lat, dy] = c(q); pos.push(...P(q, lat, dy)); uv.push(lat / uvw, i * T.ds / uvw); if (colorF) col.push(...colorF(q, j, lat)); }); }
    for (let i = 0; i < N; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + w; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (colorF) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); } // Oberseite immer nach oben, sonst fehlt die Sonne
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.layers.set(1); scene.add(m); return m;
  };
  const S = o => new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, side: THREE.DoubleSide, ...o });
  const lats = Array.from({ length: 17 }, (_, j) => half - j * half / 8);
  const road = ribbon(lats.map(l => () => [l, 0]), (i, j, lat) => { const d = lat - T.line[i], rub = Math.exp(-(d * d) / 3.2) * .3, v = 1.1 - rub + (noise(i * .05, lat) - .5) * .1 - (i % 9 === 0 ? .16 : 0) - (hash(Math.floor(i / 14), 3) > .72 ? .1 : 0); return [v, v, v * 1.015]; }, S({ vertexColors: true, roughness: 1 }), 3.2);
  { const p = road.geometry.attributes.position, tk = new Float32Array(p.count * 3); for (let n = 0; n < p.count; n++) { const i = Math.floor(n / 17), lat = lats[n % 17]; tk.set([lat / half * .5 + .5, i / N, lat - T.line[i % N]], n * 3); } road.geometry.setAttribute('tk', new THREE.BufferAttribute(tk, 3)); patch(road.material, 'road'); road.material.vertexColors = true;
    const pd = T.puddles, h = new Uint16Array(pd.data.length); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(pd.data[i]); const t = new THREE.DataTexture(h, pd.W, pd.H, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; U.uPud.value = t; }
  for (const s of [1, -1]) ribbon([() => [s * (half - .1), .012], () => [s * (half - .28), .012]], null, S({ color: 0xe9e9e4, roughness: .7 }));
  // Curbs nur an Kurven
  const kOn = (() => { let on = Array.from({ length: N }, (_, i) => { let m = 0; for (let j = -10; j <= 10; j++) m += T.k[mod(i + j, N)]; return Math.abs(m / 21) > .0065; }); const near = (a, r, v) => a.map((_, i) => { for (let j = -r; j <= r; j++) if (a[mod(i + j, N)] === v) return v; return !v; }); return near(near(near(on, 14, true), 20, false), 12, true); })(); // Lücken schließen, Schnipsel entfernen
  const kerb = (s) => { const pos = [], col = [], idx = []; for (let i = 0; i < N; i++) { if (!kOn[i]) continue; const n = (i + 1) % N, c = Math.floor(i / 1) % 2 ? [.72, .035, .03] : [.86, .86, .83], b = pos.length / 3; for (const q of [i, n]) for (const [l, y] of [[half - .02, .015], [half + .55, .075], [half + 1.1, .03]]) { pos.push(...P(q, s * l, y)); col.push(...c); } for (const a of [0, 1]) idx.push(b + a, b + a + 3, b + a + 1, b + a + 3, b + a + 4, b + a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, patch(S({ vertexColors: true, roughness: .6 }), 'ground')); m.receiveShadow = true; m.layers.set(1); scene.add(m); }; kerb(1); kerb(-1);
  const vm = patch(S({ vertexColors: true }), 'ground');
  for (const [s, W] of [[1, T.wallL], [-1, T.wallR]]) {
    ribbon([i => [s * half, -.02], i => [s * (half + W[i]) / 2, -.03], i => [s * (W[i] + .6), 0], i => [s * (W[i] + .7), -3 - (T.rise?.(i, s * (W[i] + .7)) ?? 0)]], i => { const mow = theme !== 'wald' ? 1 : Math.floor(i / 5) % 2 ? 1.12 : .94; return [mow, mow, mow]; }, vm);
    // Leitplanke: gewelltes Blechprofil, Oberfläche aus js/pbr.js
    const prof = [[0, .28], [.02, .31], [.07, .36], [.075, .43], [.07, .5], [.02, .55], [0, .6], [.02, .65], [.07, .7], [.075, .78], [.07, .86], [.02, .91], [0, .94], [-.04, .945], [-.12, .94]], rail = ribbon(prof.map(([o, y]) => i => [s * (W[i] + .1 - o), y]), i => Math.floor(i / 12) % 8 === 0 ? [.6, .02, .015] : [1, 1, 1], S({ vertexColors: true })), n = rail.geometry.attributes.position.count;
    rail.geometry.setAttribute('ml', new THREE.Float32BufferAttribute(Float32Array.from({ length: n }, (_, k) => Math.floor(Math.floor(k / prof.length) / 12) % 8 === 0 ? 27 : MET), 1)); patch(rail.material, 'parts'); rail.layers.set(0); rail.castShadow = true;
  }
  // Örtliches System an der Strecke: x quer, y hoch, z entlang
  const PART = 28, props = Array.from({ length: PART }, () => new Batch()), gloss = new Batch(), near_ = i => props[Math.floor(mod(i, N) / N * PART)] /* Abschnitte, damit nur Sichtbares gezeichnet wird */, mat4 = new THREE.Matrix4(), frame = (i, lat = 0, dy = 0, ry = 0) => { i = mod(i, N); return new THREE.Matrix4().makeRotationY(Math.atan2(T.tx[i], T.tz[i]) + ry).setPosition(...P(i, lat, dy)); };
  const on = (i, lat, dy = 0, ry = 0, to = near_(i)) => { const f = frame(i, lat, dy, ry); return (g, m, color, ml) => to.add(g, mat4.multiplyMatrices(f, m), color, ml); }, put = (g, i, lat, y, color, ry = 0, to = near_(i), ml) => to.add(g, frame(i, lat, y, ry), color, ml);
  { const kit = postKit(); for (let i = 0; i < N; i += 2) for (const s of [1, -1]) { const w = on(i, s * ((s > 0 ? T.wallL : T.wallR)[i] + .3), .45, s > 0 ? 0 : Math.PI); for (const [g, m] of kit) w(g, m, W, MET); } }

  // Gelände: flach an der Strecke, bewaldete Hügel, außen Berge mit Graten; Felsstufen in den Hängen, ein See im Westen
  const { cx: CX, cz: CZ } = TER, HALF = TER.size / 2, pick = n => { const a = []; for (let i = 0; i < N; i += n) a.push(T.x[i], T.z[i], T.y[i]); return Float64Array.from(a); }, near = pick(6), coarse = pick(30); // x, z, y hintereinander: diese Schleife läuft hundert Millionen Mal
  const ridge = (x, y) => 1 - Math.abs(2 * noise(x, y) - 1), lakeR = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + (fbm(x * .017 + 5, z * .017) - .46) * .45;
  const own = theme === 'wald' ? null : terrain(theme, T, fbm, ridge);
  const land = (x, z, set = near) => {
    let bd = 1e12, bi = 0, sw = 0, sh = 0; for (let k = 0; k < set.length; k += 3) { const a = set[k] - x, b = set[k + 1] - z, d = a * a + b * b, e = d + 200, w = 1 / (e * e); if (d < bd) { bd = d; bi = k; } sw += w; sh += w * set[k + 2]; } bi = set === near ? bi * 2 : bi * 10;
    if (own) { const d = Math.sqrt(bd), f = ss(theme === 'stadt' ? 24 : 30, 80, d); return [(T.y[bi] - 1) * (1 - f) + own(x, z, sh / sw, d) * f, d]; }
    const d = Math.sqrt(bd), out = ss(450, 1900, d), side = .3 + .7 * ss(-.75, .55, ((x - CX) * .45 + (z - CZ) * .89) / Math.hypot(x - CX, z - CZ, 1)); let h = sh / sw + (fbm(x * .0035 + 9, z * .0035) - .4) * 130 * ss(70, 800, d) + (fbm(x * .02, z * .02) - .4) * 7;
    if (out) { const r = ridge(x * .0009 + 3, z * .0009 + 7), q = r * .52 + ridge(x * .0021, z * .0021 + 4) * .27 * r + ridge(x * .0052 + 8, z * .0052) * .14 * r + ridge(x * .013, z * .013) * .07; h += out * side * (90 + 900 * q * q); }
    h += 11 * ss(.5, .56, fbm(x * .012 + 60, z * .012)) * ss(48, 100, d) * (1 - ss(300, 900, d)); // Felsstufen
    const l = lakeR(x, z); if (l < 1.8) h += (LAKE.y + (l - 1) * 6.5 - h) * (1 - ss(1.12, 1.8, l)); const f = ss(34, 85, d); return [(T.y[bi] - 1) * (1 - f) + h * f, d];
  };
  const woods = theme === 'wueste' || theme === 'stadt' ? () => 0 : theme === 'kueste' ? (x, z, h, d) => ss(.42, .54, fbm(x * .006 + 3, z * .006)) * ss(26, 40, d) * ss(4, 9, h) * (1 - ss(170, 260, h)) * .75 * (Math.abs(z) < 75 && x > -230 && x < 360 ? 0 : 1) : (x, z, h, d) => ss(.36, .46, fbm(x * .006 + 3, z * .006)) * ss(24, 40, d) * (1 - ss(250, 340, h + (fbm(x * .01, z * .01) - .4) * 120)) * ss(1.25, 1.5, lakeR(x, z)) * (Math.abs(z) < 75 && x > -230 && x < 360 ? 0 : 1);
  { // Außen werden die Maschen weiter: 13 m an der Strecke, 60 m in den Bergen
    const SEG = 440, g = new THREE.PlaneGeometry(2, 2, SEG, SEG).rotateX(-Math.PI / 2), p = g.attributes.position, w = u => HALF * (.52 * u + .48 * u ** 5); for (let i = 0; i < p.count; i++) { const x = CX + w(p.getX(i)), z = CZ + w(p.getZ(i)); p.setXYZ(i, x, land(x, z)[0], z); }
    g.computeVertexNormals();
    // In Kacheln gezeichnet, damit alles außerhalb des Bildes wegfällt; Eckpunkte gemeinsam
    const mat = patch(new THREE.MeshStandardMaterial({ metalness: 0 }), 'ground'), Q = 40, box = new THREE.Box3(), A = p.array;
    for (let a = 0; a < SEG; a += Q) for (let b = 0; b < SEG; b += Q) {
      const idx = new Uint32Array(Q * Q * 6), t = new THREE.BufferGeometry(); let n = 0, x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let j = a; j < a + Q; j++) for (let i = b; i < b + Q; i++) { const o = j * (SEG + 1) + i, u = o + SEG + 1; idx[n++] = o; idx[n++] = u; idx[n++] = o + 1; idx[n++] = u; idx[n++] = u + 1; idx[n++] = o + 1; for (let c = o; c <= u + 1; c = c === o + 1 ? u : c + 1) { const k = c * 3; if (A[k] < x0) x0 = A[k]; if (A[k] > x1) x1 = A[k]; if (A[k + 1] < y0) y0 = A[k + 1]; if (A[k + 1] > y1) y1 = A[k + 1]; if (A[k + 2] < z0) z0 = A[k + 2]; if (A[k + 2] > z1) z1 = A[k + 2]; } }
      box.min.set(x0, y0, z0); box.max.set(x1, y1, z1);
      t.setAttribute('position', p); t.setAttribute('normal', g.attributes.normal); t.setIndex(new THREE.BufferAttribute(idx, 1)); t.boundingBox = box.clone(); t.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(t, mat); m.receiveShadow = true; m.layers.set(1); scene.add(m);
    } }
  // Karte für Schatten der Berge, Wald und Wolken
  const height = { n: TER.n, size: TER.size, h: new Float32Array(TER.n ** 2) };
  { const n = TER.n, d = U.uTer.value.image.data, f = THREE.DataUtils.toHalfFloat, lat = Object.fromEntries([8, 16, 32, 64].map(p => [p, Float64Array.from({ length: p * p }, (_, k) => hash(k % p + p * 3, k / p | 0))])), per = (x, y, p) => { const H = lat[p], X = x * p, Y = y * p, i = Math.floor(X), j = Math.floor(Y), u = ss(0, 1, X - i), v = ss(0, 1, Y - j), q = (a, b) => H[b % p * p + a % p]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, x = CX + ((i + .5) / n - .5) * TER.size, z = CZ + ((j + .5) / n - .5) * TER.size, [h, D] = land(x, z, coarse), u = i / n, v = j / n; height.h[o] = h; d[o * 4 + 1] = f(woods(x, z, h, D)); d[o * 4 + 2] = f(h); d[o * 4 + 3] = f(per(u, v, 8) * .5 + per(u, v, 16) * .27 + per(u, v, 32) * .15 + per(u, v, 64) * .08); } }
  const light = new Light(scene, renderer, height);
  // See: dunkles Wasser mit kleinen Wellen, spiegelt den Himmel
  scene.add(lake());

  // Standorte der Bäume: Wald, dichte Waldkante an der Leitplanke (macht das Tempo sichtbar) und Büsche davor
  const list = [], tint = new THREE.Color(), plant = (x, y, z, conifer, small) => { const v = hash(x, z), k = conifer ? (v > .55 ? 3 : 1) : (v > .72 ? 2 : 0), s = small ? .22 + R() * .16 : .8 + R() * .55; list.push({ x, y: y - (small ? .9 : .25), z, k: small ? 0 : k, s, h: .9 + R() * .28, r: R() * 6.3, c: tint.setHSL(.16 + R() * .12, .2, .7 + R() * .2).clone() }); };
  let tries = 0; if (theme === 'wueste') while (list.length < 3200 && tries++ < 40000) { const i = R() * N | 0, s = R() > .5 ? 1 : -1, [x, , z] = P(i, s * ((s > 0 ? T.wallL : T.wallR)[i] + 4 + R() ** 1.7 * 330)), [h, d] = land(x, z); if (d < half + 9 || Math.abs(land(x + 5, z)[0] - h) + Math.abs(land(x, z + 5)[0] - h) > 3 || (Math.abs(z) < 60 && x > -200 && x < 220)) continue; plant(x, h, z, R() > .74); }
  else if (theme !== 'stadt') while (list.length < (theme === 'kueste' ? 5200 : 9500) && tries++ < 120000) { const x = CX + (R() - .5) * 3700, z = CZ + (R() - .5) * 3100, far = Math.hypot((x - CX) / 1450, (z - CZ) / 1150); if (far > 1.3 || (far > 1 && R() > .6)) continue; const [h, d] = land(x, z); if (d < 27 || (d > 260 && R() > .55)) continue; const f = woods(x, z, h, d); if (R() > f * .97 + (f > 0 ? .03 : 0)) continue; plant(x, h, z, theme === 'kueste' ? h < 16 + R() * 12 : fbm(x * .004 + 40, z * .004) + R() * .25 > .5); }
  // Alleen: Palmen an der Küste, Stadtbäume
  if (theme === 'kueste' || theme === 'stadt') for (let i = 110; i < N - 90; i += theme === 'stadt' ? 9 : 7) for (const s of [1, -1]) { if (theme === 'kueste' ? T.y[i] > 22 : R() < .35) continue; const w = (s > 0 ? T.wallL : T.wallR)[i], [x, , z] = P(i, s * (w + 3.2)), [h, d] = land(x, z); if (d > half + 6) plant(x, h, z, theme === 'kueste'); }
  if (theme === 'wald' || theme === 'kueste') for (let i = 0; i < N; i += 2) for (const s of [1, -1]) { if (fbm(i * .011 + s * 7, 5) < (theme === 'kueste' ? .5 : .36) || i < 200 || i > N - 150) continue; const w = (s > 0 ? T.wallL : T.wallR)[i]; if (R() < .62) { const [x, , z] = P(i, s * (w + 4.5 + R() ** 1.6 * 24)), [h, d] = land(x, z); if (d > half + 7.5) plant(x, h, z, R() > .4); } if (R() < .4) { const [x, , z] = P(i, s * (w + 2.4 + R() * 5)), [h, d] = land(x, z); if (d > half + 5) plant(x, h, z, false, true); } }
  const built = [];
  const trees = new Trees(renderer, scene, list), lawn = new Grass(scene, T), partsM = patch(new THREE.MeshStandardMaterial({ vertexColors: true }), 'parts');
  { // Felsbrocken: an Felsstufen, am Seeufer, verstreut im Hang
    const kinds = [1, 2, 3, 4, 5].map(s => [rock(s * 17), []]), o = new THREE.Object3D(), set = (x, z, s) => { const [h] = land(x, z); o.position.set(x, h + s * .12, z); o.rotation.set((R() - .5) * .5, R() * 6.3, (R() - .5) * .5); o.scale.set(s * (.8 + R() * .5), s * (.8 + R() * .4), s * (.8 + R() * .5)); o.updateMatrix(); kinds[R() * 5 | 0][1].push(o.matrix.clone()); }; let n = 0, t = 0; const rt = theme === 'wueste' ? [1.7, .8, .46] : theme === 'kueste' ? [1.6, 1.45, 1.25] : null, many = { wald: 900, wueste: 1300, kueste: 700, stadt: 0 }[theme];
    while (n < many && t++ < 30000) { const i = R() * N | 0, s = R() > .5 ? 1 : -1, w = (s > 0 ? T.wallL : T.wallR)[i], a = w + 5 + R() ** 1.5 * 150, [x, , z] = P(i, s * a), c = fbm(x * .012 + 60, z * .012); if (c < .5 && R() > .05) continue; const [, d] = land(x, z, coarse); if (d < half + 9 || Math.abs(z) < 60 && x > -230 && x < 360 || lakeR(x, z) < 1) continue; const S = d < 34 ? .3 + R() * .8 : .6 + R() ** 3 * 5.5; set(x, z, S); n++; for (let k = R() * 3 | 0; k--;) set(x + (R() - .5) * S * 5, z + (R() - .5) * S * 5, S * (.2 + R() * .3)); }
    if (theme === 'kueste') for (let k = 0; k < 420; k++) { const x = CX + (R() - .5) * 2500; let z = own.sea(x, 0) - 8 + (R() - .3) * 40; set(x, z, .3 + R() ** 3 * 3.2); }
    if (theme === 'wald') for (let k = 0; k < 260; k++) { const a = R() * 6.283, q = 1.0 + (R() - .4) * .3; let x = LAKE.x + Math.cos(a) * LAKE.rx * q, z = LAKE.z + Math.sin(a) * LAKE.rz * q; set(x, z, .25 + R() ** 3 * 2.2); }
    for (const [g, all] of kinds) for (const l of Object.values(Object.groupBy(all, q => Math.floor(q.elements[12] / 450) + ',' + Math.floor(q.elements[14] / 450)))) { const m = new THREE.InstancedMesh(g, partsM, l.length); l.forEach((q, i) => { m.setMatrixAt(i, q); if (rt) { const v = .8 + hash(i, 3) * .4; m.setColorAt(i, tint.setRGB(rt[0] * v, rt[1] * v, rt[2] * v)); } }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); }
    // Bauten der Landschaft
    if (theme === 'wueste') { for (const f of [.23, .47, .71]) { const i = Math.round(N * f), w = Math.max(T.wallL[i], T.wallR[i]) + 7; arch((g, m) => props[Math.floor(i / N * PART)].add(g, mat4.multiplyMatrices(frame(i, (T.wallL[i] - T.wallR[i]) / 2), m), tint.setRGB(...rt).clone(), 0), R, w); }
      for (let k = 0; k < 9; k++) { const i = Math.round(N * (k + .4) / 9), s = k % 2 ? 1 : -1, lat = s * ((s > 0 ? T.wallL : T.wallR)[i] + 14), [x, , z] = P(i, lat), [h, d] = land(x, z); if (d > half + 14) tank(on(i, lat, h - T.y[i], R() * 3)); } }
    if (theme === 'kueste') { let c = 0; for (let k = 0; k < 2400 && c < 90; k++) { const i = R() * N | 0, s = R() > .5 ? 1 : -1, lat = s * ((s > 0 ? T.wallL : T.wallR)[i] + 13 + R() ** 1.5 * 130), [x, , z] = P(i, lat), [h, d] = land(x, z); if (d < half + 24 || h < 4 || fbm(x * .008, z * .008) < .46 || (Math.abs(z) < 75 && x > -230 && x < 250) || Math.abs(land(x + 9, z)[0] - land(x - 9, z)[0]) + Math.abs(land(x, z + 9)[0] - land(x, z - 9)[0]) > 9 || built.some(b => (b[0] - x) ** 2 + (b[1] - z) ** 2 < 500)) continue; built.push([x, z]); house(on(i, lat, h - T.y[i] + .8, (R() * 4 | 0) * Math.PI / 2), R); c++; } } }

  // Bremstafeln vor harten Kurven
  const boardM = {}; const boardT = t => boardM[t] ??= new THREE.MeshStandardMaterial({ roughness: .6, map: canvas(128, 128, g => { g.fillStyle = '#f4f4ee'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#111'; g.font = '800 62px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 69); }) });
  T.brakeZones = []; const tyreG = tyres(), tyreM = new THREE.MeshStandardMaterial({ roughness: .85 });
  for (let i = 0; i < N; i++) { const v = T.speed; if (!(v[i] <= v[mod(i - 1, N)] && v[i] < v[(i + 1) % N])) continue; let j = i, n = 0; while (n++ < 200 && Math.abs(T.lineK[mod(j, N)]) > .005) j--; const vin = v[mod(j - Math.round(100 / T.ds), N)]; if (vin - v[i] < 12) continue; T.brakeZones.push(j);
    const side = -Math.sign(T.k[i]); for (const d of [150, 100, 50]) { const q = mod(j - Math.round(d / T.ds), N), lat = side * ((side > 0 ? T.wallL : T.wallR)[q] - 1.6), p = P(q, lat, 1.35), m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), boardT(d)); m.position.set(...p); m.rotation.y = Math.atan2(-T.tx[q], -T.tz[q]); m.castShadow = true; scene.add(m); board(on(q, lat)); }
    // Reifenstapel außen
    { const l = []; for (let q = i - 14; q < i + 22; q++) for (const w of [0, 1, 2]) for (const e of [0, 1, 2]) { const Q = mod(q, N), f = frame(Q, side * ((side > 0 ? T.wallL : T.wallR)[Q] + .85 + w * .67), .4); l.push([f.multiply(at(0, 0, (e - 1) * .667)), (q >> 1) % 3 ? 0x141415 : 0xd8d8d4]); } const m = new THREE.InstancedMesh(tyreG, tyreM, l.length), c = new THREE.Color(); l.forEach(([f, k], n) => { m.setMatrixAt(n, f); m.setColorAt(n, c.set(k)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); } }
  // Werbebanden (erfundene Marken)
  const ads = [['KOLBENWERK', '#c9201a', '#fff'], ['Nordlicht Reifen', '#f2f2ee', '#14181c'], ['VIERTAKT', '#17508f', '#fff'], ['Schmidt & Öl', '#f3c417', '#14181c'], ['APEX Bremsen', '#1d1f22', '#fff']].map(([t, b, f]) => new THREE.MeshStandardMaterial({ roughness: .6, map: canvas(1024, 128, g => { g.fillStyle = b; g.fillRect(0, 0, 1024, 128); g.fillStyle = f; g.font = '800 84px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 512, 69); }) }));
  const ad = (i, lat, k) => { i = mod(i, N); const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 1), ads[k % 5]), s = Math.sign(lat); m.position.set(...P(i, lat, 1.5)); m.rotation.y = Math.atan2(T.tx[i], T.tz[i]) - s * Math.PI / 2; m.rotation.order = 'YXZ'; const n = (i + 2) % N, a = mod(i - 2, N); m.rotation.z = s * Math.atan2(T.y[n] - T.y[a], 4 * T.ds); scene.add(m); };
  let k = 0; for (let i = -60; i < 95; i += 5) ad(i, T.wallL[mod(i, N)] + .15, k++); for (const b of T.brakeZones) for (let j = 0; j < 4; j++) { const i = mod(b + 10 + j * 5, N), s = -Math.sign(T.k[mod(b + 25, N)]) || 1; ad(i, s * ((s > 0 ? T.wallL : T.wallR)[i] + .3), k + 0); if (j === 3) k++; }

  // Begrenzungspfosten, Laternen und Brücken: gleichmäßig vorbeiziehende Marken
  for (let i = 100; i < N - 80; i += 7) for (const s of [1, -1]) marker(on(i, s * (half + 2.1)));
  if (NIGHT) city(scene, T, land, (i, lat, s) => lamp(on(i, lat), s)); else for (let i = 110; i < N - 110; i += 26) { const s = Math.floor(i / 260) % 2 ? 1 : -1, w = (s > 0 ? T.wallL : T.wallR)[i]; lamp(on(i, s * (w + 1)), -s); }
  T.bridges = []; const bm = [0, 1, 2].map(j => ads[j].clone());
  for (let g = 1; g <= 6; g++) { let i = Math.round(N * g / 7), b = i; for (let j = -60; j < 60; j++) if (Math.abs(T.k[mod(i + j, N)]) < Math.abs(T.k[mod(b, N)])) b = mod(i + j, N); if (T.bank?.[b] > .01) continue; const wl = T.wallL[b] + 1.6, wr = T.wallR[b] + 1.6, q = on(b, 0); bridge(q, wl, wr, g % 2 ? 0xb8251e : 0xe8e8e4); q(box(12.3, 1.75, .08), at(0, 7.1, -1.56), 0x2b2f34);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.5), bm[g % 3]), p = P(b, 0, 7.1); m.position.set(p[0] - T.tx[b] * 1.62, p[1], p[2] - T.tz[b] * 1.62); m.rotation.y = Math.atan2(-T.tx[b], -T.tz[b]); scene.add(m); T.bridges.push(b); }

  // Start/Ziel: Brücke, Boxengebäude rechts, Tribüne links
  const chk = new THREE.Mesh(new THREE.PlaneGeometry(1.6, half * 2 - .6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: .8, map: canvas(32, 256, g => { for (let a = 0; a < 2; a++) for (let b = 0; b < 16; b++) { g.fillStyle = (a + b) % 2 ? '#181818' : '#efefea'; g.fillRect(a * 16, b * 16, 16, 16); } }) })); chk.position.set(...P(0, 0, .02)); chk.rotation.y = Math.atan2(T.tx[0], T.tz[0]) - Math.PI / 2; chk.receiveShadow = true; scene.add(chk);
  for (let g = 0; g < 6; g++) { const lat = g % 2 ? 3 : -3, i = mod(Math.round((-(10 + g * 9) + 2.6) / T.ds), N); put(box(2.3, .02, .14), i, lat, .015, 0xf0f0ea); for (const s of [-1, 1]) put(box(.14, .02, 1), i, lat + s * 1.1, .015, 0xf0f0ea); }
  gantry(on(1, 0), 13);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.3), new THREE.MeshStandardMaterial({ roughness: .5, map: canvas(1024, 84, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 84); g.fillStyle = '#c9201a'; g.fillRect(0, 0, 90, 84); g.fillRect(934, 0, 90, 84); g.fillStyle = '#14181c'; g.font = '800 62px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(TRACK.name.toUpperCase(), 512, 46); }) })); const sg = P(1, 0, 7); sign.position.set(sg[0] - T.tx[1] * .56, sg[1], sg[2] - T.tz[1] * .56); sign.rotation.y = Math.atan2(-T.tx[1], -T.tz[1]); scene.add(sign);
  const lights = [0, 1, 2, 3, 4].map(j => { const m = new THREE.Mesh(new THREE.CircleGeometry(.3, 20), new THREE.MeshBasicMaterial({ color: 0x220505 })), p = P(1, 2 - j, 5.8); m.position.set(p[0] - T.tx[1] * .2, p[1], p[2] - T.tz[1] * .2); m.rotation.y = sign.rotation.y; scene.add(m); return m; });
  for (let g = -5; g < 7; g++) { const f = on(g * 9, -26); pits(f, (e, m) => on(g * 9, -26, 0, 0, gloss)(e, m, 0x16222b), g); }
  { const [cg, sg] = person(), cm = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), cs = [0xc9201a, 0xf2f2ee, 0xf3c417, 0x17508f, 0x20242a, 0xe8e2d2, 0x4d7a3a, 0x7a2f5a, 0x2f8f9c], sk = [0xe6b893, 0xc98f66, 0x8a5a3c, 0xf0cdb0], r = rng(8), c = new THREE.Color();
    for (let g = -4; g < 6; g++) { const i = mod(g * 11 - 6, N), f = frame(i), l = []; stand(on(i, 0)); for (let q = 0; q < ROWS; q++) for (let z = -9.7; z < 10; z += .56) if (r() < .72) { const [x, y] = row(q); l.push(f.clone().multiply(at(x - .06, y + .47, z + (r() - .5) * .12, 0, -Math.PI / 2 + (r() - .5) * .5)).multiply(at(0, 0, 0, (r() - .5) * .16).scale(new THREE.Vector3(1, .9 + r() * .2, 1)))); }
      for (const [geo, cols] of [[cg, cs], [sg, sk]]) { const m = new THREE.InstancedMesh(geo, cm, l.length); l.forEach((q, n) => { m.setMatrixAt(n, q); m.setColorAt(n, c.set(cols[r() * cols.length | 0])); }); m.receiveShadow = true; m.layers.set(1); m.computeBoundingSphere(); scene.add(m); } } }
  for (const b of props) if (b.p.length) { const pr = new THREE.Mesh(b.geo(), partsM); pr.castShadow = pr.receiveShadow = true; scene.add(pr); }
  const gl = new THREE.Mesh(gloss.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .05, metalness: .75 })); gl.castShadow = true; scene.add(gl);
  scene.traverse(m => m.isMesh && m.material.isMeshStandardMaterial && patch(m.material));
  // Pflanzen um den Betrachter nachführen; Umkreis und Dichte je Grafikstufe
  let far = 1; const plants = (eye, s, q, all) => { trees.update(eye, [0, 55, 80, 95][q] * far); lawn.update(eye, s, [0, .45, 1, 1][q], U.uSnow.value > 0, all); };
  return { surfaces, sky: light.sky, light, lights, plants, land, setWeather: t => light.setWeather(t), tier: q => { light.tier(q); U.uFine.value = q > 2 ? 1 : 0; }, view: k => { far = k; trees.cap = trees.capOf(k); }, nearTrees: on => { U.uNear.value = on ? trees.lim : 0; } };
}

// Reifenspuren (Ringpuffer) und Qualm
export class Effects {
  constructor(scene) {
    const n = this.n = 6000; this.i = 0; const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 12); this.a = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(this.a, 1)); const idx = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float alpha;varying float a;void main(){a=alpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.02,.02,.022,a);}' })); m.frustumCulled = false; m.layers.set(1); scene.add(m);
    const k = this.k = 700; this.j = 0; this.sp = new Float32Array(k * 3); this.sd = new Float32Array(k * 3); this.sa = new Float32Array(k); this.sv = Array.from({ length: k }, () => [0, 0, 0]); const q = this.q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); q.setAttribute('d', new THREE.BufferAttribute(this.sd, 3));
    const s = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec3 d;varying vec2 v;varying float sd;void main(){sd=float(gl_VertexID)*1.37;v=d.yz;vec4 p=modelViewMatrix*vec4(position,1.);v.x*=smoothstep(2.,8.,-p.z);gl_Position=projectionMatrix*p;gl_PointSize=d.x*700./max(1.,-p.z);}', fragmentShader: 'varying vec2 v;varying float sd;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){if(v.x<=0.)discard;vec2 q=gl_PointCoord-.5;float a=sd*2.,r=length(q)*2.;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;float m=n(q*5.+sd)*.6+n(q*11.+sd)*.4;vec3 c=mix(vec3(.7,.73,.76),' + (theme === 'wueste' ? 'vec3(.42,.25,.14)' : 'vec3(.15,.11,.04)') + ',v.y)*' + (NIGHT ? '.22*' : '') + '(1.12-.42*gl_PointCoord.y)*(.8+.35*m);gl_FragColor=vec4(c,v.x*smoothstep(1.,.15,r+(m-.5)*.7)*(.35+.85*m)*step(r,1.));}' })); s.frustumCulled = false; scene.add(s); this.smoke = s;
  }
  mark(last, x, y, z, nx, nz, a, min = .12) {
    const L = [x + nx * .14, y, z + nz * .14, x - nx * .14, y, z - nz * .14];
    if (last && (last[0] - L[0]) ** 2 + (last[2] - L[2]) ** 2 < 9) { if ((last[0] - L[0]) ** 2 + (last[2] - L[2]) ** 2 < min) return last; const i = this.i++ % this.n; this.p.set([...last.slice(0, 6), ...L], i * 12); this.a.set([last[6], last[6], a, a], i * 4); this.g.attributes.position.needsUpdate = this.g.attributes.alpha.needsUpdate = true; }
    L.push(a); return L;
  }
  puff(x, y, z, vx, vz, a, dirt, size = .7) { const i = this.j++ % this.k; this.sp.set([x, y, z], i * 3); this.sd.set([size, a, dirt], i * 3); this.sv[i] = [vx, .8 + Math.random(), vz]; this.sa[i] = 0; }
  update(dt) { for (let i = 0; i < this.k; i++) if (this.sd[i * 3 + 1] > 0) { const v = this.sv[i]; for (let c = 0; c < 3; c++) this.sp[i * 3 + c] += v[c] * dt; this.sd[i * 3] += dt * 2.6; this.sa[i] += dt; this.sd[i * 3 + 1] -= dt * .35; } this.q.attributes.position.needsUpdate = this.q.attributes.d.needsUpdate = true; }
  clear() { this.a.fill(0); this.sd.fill(0); this.g.attributes.alpha.needsUpdate = true; }
}
