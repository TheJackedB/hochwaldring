// Grafikbausteine: prozedurale Texturen mit Relief, Nässe-/Schnee-Shader, Spiegelungen, Niederschlag.
import * as THREE from '../vendor/three.module.js';
import { COVER, SOFT } from './weather.js';
import { rng } from './rand.js';
import { ALBEDO, LAYER } from './pbr.js';
import { TRACK, NIGHT, OPEN } from './tracks.js';
import { LAKE as WATER, SIZE } from './map.js';
// Landschaftstypen. grass, forest: [Oberfläche, Farbfaktor] für offenen Boden und Flecken; rock: Farbfaktor; caps: Schnee auf Gipfeln; lawn: Dichte und Farbe der Halme
const L_ = LAYER;
export const THEME = {
  wald: { grass: [L_.grass, [1, 1, 1]], forest: [L_.forest, [1, 1, 1]], rock: [1, 1, 1], caps: 1, far: 1, lawn: [1, [1, 1, 1]], lake: { x: -430, z: 178, rx: 172, rz: 88, y: 9.2 }, center: [95, 620] },
  wueste: { grass: [L_.snow, [.4, .235, .125]], forest: [L_.shore, [2.9, 1.75, 1.05]], rock: [1.75, .82, .47], strata: 1, caps: 0, far: 0, lawn: [.07, [1.7, 1.3, .8]] },
  kueste: { grass: [L_.grass, [1.25, 1.05, .8]], forest: [L_.forest, [1.1, 1, .9]], rock: [1.7, 1.55, 1.3], beach: 1, caps: 0, far: 1, lawn: [.75, [1.2, 1.05, .8]], lake: { x: 190, z: 390, rx: 4200, rz: 4200, y: 0 } },
  welt: { grass: [L_.grass, [1, 1, 1]], forest: [L_.forest, [1, 1, 1]], rock: [1, 1, 1], caps: 1, snow: [455, 525], far: 1, lawn: [1, [1, 1, 1]], lake: WATER, center: [0, 0] },
  stadt: { grass: [L_.concrete, [.42, .43, .46]], forest: [L_.grass, [1, 1, 1]], rock: [1, 1, 1], caps: 0, far: 0, lawn: [0, [1, 1, 1]] },
}[TRACK.theme];
export const ROAD = { L: 1 }; // Streckenlänge, setzt buildWorld
export const U = { uWet: { value: 0 }, uSnow: { value: 0 }, uLevel: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0 }, uPud: { value: null }, uMir: { value: null }, uMirOn: { value: 0 }, uMirM: { value: new THREE.Matrix4() }, uMirP: { value: new THREE.Vector4() }, uCube: { value: null }, uCubeOn: { value: 0 }, uEye: { value: new THREE.Vector3(0, -9e3, 0) }, uNear: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Vector3() }, uSkyL: { value: new THREE.Vector3() }, uSky: { value: new THREE.Vector4() }, uA: { value: null }, uB: { value: null }, uFine: { value: 0 }, uFlake: { value: 0 }, uWave: { value: null }, uWaveP: { value: new THREE.Vector3() } };
// Karte der ganzen Landschaft: r Schattenhöhe der Berge, g Wald, b Geländehöhe, a weiches Rauschen
const mid = k => { const v = TRACK.pts.map(p => p[k]); return Math.round((Math.min(...v) + Math.max(...v)) / 2); };
export const TER = { n: 512, size: OPEN ? SIZE : 10000, cx: THEME.center?.[0] ?? mid(0), cz: THEME.center?.[1] ?? mid(1) };
// Lichtkarte der Stadt bei Nacht: Beleuchtung von oben durch Laternen und Leuchtreklame, Mitte und Größe in Metern
export const GLOW = { n: 2048, size: 1900 }; U.uGlow = { value: null };
{ const t = new THREE.DataTexture(new Uint16Array(TER.n * TER.n * 4), TER.n, TER.n, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; U.uTer = { value: t }; const c = THREE.ShaderChunk; c.common = `#define TC vec2(${TER.cx}.,${TER.cz}.)\n#define TS ${TER.size}.\n` + c.common; }

// ---------- Texturen
const wrap = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
// draw(g, size, tile) malt Farbe; aus der Helligkeit entstehen Relief und Rauheit
function surface(size, draw, relief, rough) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  const tile = (x, y, r, f) => { for (const a of [0, -size, size]) for (const b of [0, -size, size]) if (x + a > -r && x + a < size + r && y + b > -r && y + b < size + r) f(x + a, y + b); };
  draw(g, size, tile); const d = g.getImageData(0, 0, size, size).data, h = new Float32Array(size * size), n = new Uint8Array(size * size * 4), ro = new Uint8Array(size * size * 4), m = size - 1;
  for (let i = 0; i < h.length; i++) h[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, dx = (h[y * size + ((x + 1) & m)] - h[y * size + ((x - 1) & m)]) * relief, dy = (h[((y + 1) & m) * size + x] - h[((y - 1) & m) * size + x]) * relief, l = 1 / Math.hypot(dx, dy, 1), r = Math.min(255, Math.max(0, (rough[0] + (rough[1] - rough[0]) * h[i]) * 255)); const k = i * 4; n[k] = (-dx * l * .5 + .5) * 255; n[k + 1] = (dy * l * .5 + .5) * 255; n[k + 2] = (l * .5 + .5) * 255; n[k + 3] = ro[k] = ro[k + 3] = 255; ro[k + 1] = r; }
  const mk = a => { const t = wrap(new THREE.DataTexture(a, size, size)); t.flipY = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const map = wrap(new THREE.CanvasTexture(c)); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; return { map, normalMap: mk(n), roughnessMap: mk(ro) };
}
// Ausgestanzte Texturen: Farbe der leeren Pixel angleichen, sonst dunkle Säume
function cutout(w, h, draw, fill) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, w, h); const d = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4, A = d[a + 3]; if (A < 40) { o[b] = fill[0]; o[b + 1] = fill[1]; o[b + 2] = fill[2]; o[b + 3] = A; } else { o[b] = d[a]; o[b + 1] = d[a + 1]; o[b + 2] = d[a + 2]; o[b + 3] = Math.min(255, A * 1.4); } }
  const t = new THREE.DataTexture(o, w, h); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
// Laub und Gras: rgb(...) aus Grundfarbe mal Helligkeit
const tone = (c, v) => `rgb(${c.map(k => Math.min(255, k * v) | 0)})`;
// Astkarten aus fotografierten Zweigen (textures/README.md, gebaut mit tools/foliage.py). Fehlen sie, wird gemalt.
const LEAVES = ['wald', 'stadt', 'welt', 'kueste'].includes(TRACK.theme) ? ['spruce', 'beech', 'birch'] : [];
const SHOTS = Object.fromEntries(await Promise.all(LEAVES.map(async k => [k, await Promise.race([new THREE.TextureLoader().loadAsync(`./textures/${k}.webp?v=1`), new Promise(ok => setTimeout(ok, 5000))]).catch(() => null)])));
const shot = k => { const t = SHOTS[k]; if (!t) return null; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; return t; };
// Fichtenzweige: zwei Varianten übereinander, Ast läuft von links (Stamm) nach rechts (Spitze)
export const sprays = () => shot('spruce') ?? cutout(1024, 1024, (g, w, h) => { const r = rng(3); g.lineCap = 'round';
  for (let k = 0; k < 2; k++) { const y0 = h * (.25 + k * .5), H = h * .235, twig = (x, y, l, a, d) => { const n = l / 3.2 | 0; let px = x, py = y; for (let i = 0; i < n; i++) { const t = i / n, X = x + Math.cos(a) * l * t, Y = y + Math.sin(a) * l * t + t * t * l * .06; if (d) { g.strokeStyle = tone([92, 70, 48], .7 + t * .3); g.lineWidth = 3.2 * (1 - t) + .8; g.beginPath(); g.moveTo(px, py); g.lineTo(X, Y); g.stroke(); } px = X; py = Y;
        for (const s of [-1, 1]) for (let q = 0; q < 2; q++) { const b = a + s * (.55 + r() * .5), e = (11 + r() * 8) * (1 - t * .45), v = .5 + r() * .5 + t * .3; g.strokeStyle = tone(r() > .93 ? [128, 134, 72] : [58, 104, 50], v); g.lineWidth = 1.5 + r(); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(b) * e, Y + Math.sin(b) * e); g.stroke(); } } };
    const L = w * .93; for (let i = 0; i < 30; i++) { const t = .05 + i / 30 * .9, x = L * t, y = y0 + Math.sin(t * 3 + k) * 8; for (const s of [-1, 1]) { const l = H * (1.02 - t * .82) * (.72 + r() * .34) * Math.min(1, .45 + t * 4); twig(x, y, l, s * (.95 + r() * .2), true); if (l > 70) for (const m of [.4, .7]) twig(x + Math.cos(s) * l * m, y + Math.sin(s) * l * m, l * .36, s * .25, false); } }
    twig(4, y0, L, 0, true); g.strokeStyle = 'rgb(88,66,46)'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, y0); g.lineTo(w * .35, y0 + 4); g.stroke(); } }, [42, 76, 36]);
// Palmwedel: Mittelrippe links nach rechts, lange schmale Fiedern
export const frond = () => cutout(1024, 512, (g, w, h) => { const r = rng(17); g.lineCap = 'round'; for (let i = 0; i < 62; i++) { const t = .06 + i / 62 * .92, x = w * t; for (const s of [-1, 1]) { const l = h * .49 * Math.sin(Math.PI * Math.min(1, t * .82 + .16)) ** .7 * (.85 + r() * .2), X = x + l * (.55 + t * .4), Y = h / 2 + s * l; g.fillStyle = tone(r() > .9 ? [150, 148, 74] : [84, 128, 48], .6 + r() * .6); g.beginPath(); g.moveTo(x - 4, h / 2); g.quadraticCurveTo(x + l * .26, h / 2 + s * l * .56, X, Y); g.quadraticCurveTo(x + l * .34, h / 2 + s * l * .5, x + 5, h / 2); g.fill(); } } g.strokeStyle = 'rgb(150,146,84)'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w * .97, h / 2); g.stroke(); }, [66, 100, 40]);
export const cactusSkin = () => cutout(512, 512, (g, w, h) => { const r = rng(19); g.fillStyle = 'rgb(82,108,62)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() > .5 ? '120,140,84' : '50,72,40'},.3)`; g.beginPath(); g.ellipse(r() * w, r() * h, 4 + r() * 18, 3 + r() * 8, 0, 0, 7); g.fill(); } for (let j = 0; j < 10; j++) for (let i = 0; i < 46; i++) { const x = i / 46 * w + (j % 2) * 5, y = (j + .5) / 10 * h; g.strokeStyle = 'rgba(226,216,178,.85)'; g.lineWidth = 1.4; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 14, y + (r() - .5) * 14); g.stroke(); } } }, [82, 108, 62]);
// Laubbüschel: einzelne Blätter mit Mittelrippe, hinten dunkel, vorn hell. c: Blattfarbe, len: Blattgröße
export const foliage = (seed, c, len, n, photo) => shot(photo) ?? cutout(1024, 1024, (g, w, h) => { const r = rng(seed); g.lineCap = 'round';
  const tips = []; for (let i = 0; i < 9; i++) { let x = w / 2, y = h * .6, a = i / 9 * 6.283 + r() * .5; for (let k = 0; k < 9; k++) { const X = x + Math.cos(a) * w * .047, Y = y + Math.sin(a) * w * .047; g.strokeStyle = 'rgb(74,58,42)'; g.lineWidth = 9 - k * .85; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y; a += (r() - .5) * .7; tips.push([x, y]); } }
  for (let i = 0; i < n; i++) { const f = i / n, t = tips[r() * tips.length | 0], x = t[0] + (r() - .5) * w * .2, y = t[1] + (r() - .5) * w * .2; if (Math.hypot(x - w / 2, y - h / 2) > w * .455) continue; const l = len * (.7 + r() * .6), a = r() * 6.283, v = (.42 + f * .5) * (.82 + r() * .36), q = r() > .94 ? [c[0] * 1.35, c[1] * 1.05, c[2] * .8] : c; g.save(); g.translate(x, y); g.rotate(a); g.scale(1, .55 + r() * .45);
    for (const s of [-1, 1]) { g.fillStyle = tone(q, v * (s > 0 ? 1.12 : .9)); g.beginPath(); g.moveTo(-l, 0); g.bezierCurveTo(-l * .5, s * l * .62, l * .35, s * l * .6, l, 0); g.fill(); } g.strokeStyle = tone(q, v * 1.4); g.lineWidth = 1.6; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * .9, 0); g.stroke(); g.restore(); } }, c.map(k => k * .62 | 0));
export const bark = (birch = true) => surface(512, (g, s, tile) => { const r = rng(birch ? 14 : 13); g.fillStyle = birch ? 'rgb(214,210,200)' : 'rgb(92,76,60)'; g.fillRect(0, 0, s, s);
  if (birch) { for (let i = 0; i < 260; i++) { const l = 8 + r() * 60, v = r() > .75 ? 40 : 165; tile(r() * s, r() * s, 70, (x, y) => { g.fillStyle = `rgba(${v},${v - 4},${v - 10},.75)`; g.beginPath(); g.ellipse(x, y, l * .5, 1 + r() * (v < 50 ? 6 : 2), 0, 0, 7); g.fill(); }); } }
  else for (let i = 0; i < 1500; i++) { const l = 20 + r() * 70, v = r(), W = 2 + r() * 7; tile(r() * s, r() * s, 100, (x, y) => { g.strokeStyle = v > .55 ? tone([134, 114, 92], .75 + r() * .4) : 'rgba(36,28,22,.85)'; g.lineWidth = W; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (v - .5) * 26, y + l * .5, x + (v - .5) * 8, y + l); g.stroke(); }); } }, 3.2, [1, .8]);
// Gras: vier Sorten nebeneinander (dichte Büschel, hohe Halme mit Rispen, Kraut, Wiesenblumen)
export const blades = () => cutout(2048, 512, (g, w, h) => { const r = rng(6), W = w / 4; g.lineCap = 'round';
  const blade = (x, l, b, wd, c) => { const q = g.createLinearGradient(0, h, 0, h - l); q.addColorStop(0, tone(c, .38)); q.addColorStop(.45, tone(c, .85)); q.addColorStop(1, tone(c, 1.25)); g.fillStyle = q; g.beginPath(); g.moveTo(x - wd, h); g.quadraticCurveTo(x + b * .25 - wd * .6, h - l * .6, x + b, h - l); g.quadraticCurveTo(x + b * .25 + wd, h - l * .55, x + wd, h); g.fill(); };
  for (let k = 0; k < 4; k++) { const X = k * W, n = [120, 70, 60, 80][k]; for (let i = 0; i < n; i++) { const x = X + W * (.13 + .74 * r()), l = h * [.35 + r() * .5, .4 + r() * .55, .2 + r() * .4, .3 + r() * .45][k], c = r() > .86 ? [158, 146, 86] : [[86, 122, 44], [104, 128, 56], [70, 108, 42], [92, 124, 48]][k], b = Math.max(X + 14 - x, Math.min(X + W - 14 - x, (r() - .5) * l * .75)); blade(x, l, b, 2.6 + r() * 3, c); if (k === 1 && r() > .62) for (let j = 0; j < 16; j++) { g.fillStyle = tone([186, 168, 112], .7 + r() * .4); g.beginPath(); g.ellipse(x + b + (r() - .5) * 13, h - l + j * 4.4, 2.6, 6.5, (r() - .5) * 1.2, 0, 7); g.fill(); } }
    if (k === 2) for (let i = 0; i < 46; i++) { const x = X + W * (.16 + .68 * r()), y = h * (.5 + .42 * r()), q = 12 + r() * 16; g.fillStyle = tone([78, 122, 50], .6 + r() * .6); g.beginPath(); g.ellipse(x, y, q, q * .55, r() * 3, 0, 7); g.fill(); }
    if (k === 3) for (let i = 0; i < 15; i++) { const x = X + W * (.14 + .72 * r()), y = h * (.2 + .42 * r()), c = [[242, 242, 232], [236, 200, 52], [150, 120, 205]][r() * 3 | 0]; g.strokeStyle = 'rgb(82,110,46)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 16, h); g.stroke(); g.fillStyle = tone(c, .9); for (let j = 0; j < 7; j++) { const a = j / 7 * 6.283; g.beginPath(); g.ellipse(x + Math.cos(a) * 7, y + Math.sin(a) * 5, 5.4, 3.8, a, 0, 7); g.fill(); } g.fillStyle = 'rgb(214,160,36)'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } } }, [74, 98, 40]);

// ---------- Nässe, Schnee, Pfützen als Zusatz zu MeshStandardMaterial
// Weiches Rauschen kommt aus einer Textur: ein Zugriff statt vier Berechnungen, der Boden braucht es bis zu 15-mal je Bildpunkt
U.uNoise = { value: (() => { const r = rng(77), t = new THREE.DataTexture(Uint8Array.from({ length: 65536 }, () => r() * 256), 256, 256, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })() };
export const NOISE = `uniform highp sampler2D uNoise;float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uNoise,(i+f+.5)/256.,0.).r;}`;
// Oberflächen aus js/pbr.js. Jede liegt in zwei Größen übereinander: 5 m mit feinem Relief, 80 m für große Formen und Flecken.
// Gewachsene Böden (Gras, Laub, Ufer, Schnee) in groß nur als weiche Flecken, sonst würden Halme meterlang.
export const LAKE = THEME.lake ?? { x: 0, z: 0, rx: 1, rz: 1, y: -900 };
const f1 = v => v.toFixed(4);
export const SURF = `precision highp sampler2DArray;uniform sampler2DArray uA,uB;const float MEAN[${ALBEDO.length}]=float[](${ALBEDO.map(f1).join(',')});
struct Sf{vec3 c;float h;vec2 g;float r;float o;};
Sf two(float k,vec2 p,vec2 dx,vec2 dy,float s,float fade,float soft){vec3 u=vec3(p/s,k);vec4 a=textureGrad(uA,u,dx/s,dy/s),b=textureGrad(uB,u,dx/s,dy/s);vec2 q=vec2(-p.y,p.x)/80.+.37;float l=max(soft,.5*log2(max(dot(dx,dx),dot(dy,dy))*163.84+1e-9));vec4 A=textureLod(uA,vec3(q,k),l),B=uFine>0.||soft==0.?textureLod(uB,vec3(q,k),l):vec4(.5,.5,0.,1.);
 float m=dot(A.rgb*A.rgb,vec3(.2126,.7152,.0722))/MEAN[int(k)];vec2 G=(B.xy-.5)*4.;Sf r;r.c=a.rgb*a.rgb*mix(1.,m,soft>0.?.9:.6);r.h=a.a;r.g=(b.xy-.5)*4.*fade+vec2(G.y,-G.x)*(soft>0.?.5:.75);r.r=mix(.95,b.z,max(fade,.35));r.o=mix(1.,b.w,.4+.6*fade)*mix(1.,B.w,.6);return r;}
// Von drei Seiten projizieren, damit an Hängen und Rundungen nichts gestreckt wird
void tri(float k,vec3 p,vec3 n,vec3 dx,vec3 dy,float s,float fade,float soft,out vec3 c,out float h,out vec3 g,out float r,out float o){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;w=max(w-.03,0.);w/=w.x+w.y+w.z;c=g=vec3(0.);h=r=o=0.;
 if(w.x>0.){Sf t=two(k,p.zy,dx.zy,dy.zy,s,fade,soft);c+=t.c*w.x;h+=t.h*w.x;g+=vec3(0.,t.g.y,t.g.x)*w.x;r+=t.r*w.x;o+=t.o*w.x;}
 if(w.y>0.){Sf t=two(k,p.zx,dx.zx,dy.zx,s,fade,soft);c+=t.c*w.y;h+=t.h*w.y;g+=vec3(t.g.y,0.,t.g.x)*w.y;r+=t.r*w.y;o+=t.o*w.y;}
 if(w.z>0.){Sf t=two(k,p.xy,dx.xy,dy.xy,s,fade,soft);c+=t.c*w.z;h+=t.h*w.z;g+=vec3(t.g,0.)*w.z;r+=t.r*w.z;o+=t.o*w.z;}}
vec3 bend(vec3 n,vec3 g){return normalize(n-(g-dot(g,n)*n));}
`;
// Boden: Was wächst wo? Fels an Steilhängen, Schnee oben, Laub im Wald, nasses Ufer am See, sonst Gras. Rauschen bricht die Grenzen auf
const v3 = a => `vec3(${a.map(v => v.toFixed(3)).join(',')})`;
// Offene Welt: Pflaster in der Stadt (Wald negativ), Felder im Tiefland mit Saatreihen
const TOWN = `float wC=wG*smoothstep(.3,.6,-tr.g-e*.15);wG-=wC;vec3 ft=vec3(1.);{vec2 q=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34)/vec2(230.,150.);q.x+=floor(q.y)*.37;vec2 c=floor(q),f=abs(fract(q)-.5);float r=hh(c+11.),m=step(.42,r)*(1.-smoothstep(.465,.485,max(f.x,f.y)+e*.02))*(1.-smoothstep(.04,.09,st))*(1.-smoothstep(130.,170.,vWP.y))*(1.-smoothstep(.1,.4,abs(tr.g)));
 vec3 k=r<.56?vec3(4.4,2.2,2.2):r<.7?vec3(1.7,.72,1.35):r<.82?vec3(3.1,2.1,.9):vec3(.8,1.35,.9);float rw=hh(c+5.)>.5?p.x*.94+p.y*.34:p.y*.94-p.x*.34;k*=1.+.22*sin(rw*2.6)*(1.-smoothstep(30.,160.,gD))+.12*(nn(p*.05)-.5);ft=mix(ft,k,m);}`;
const GROUND = `vec3 gN=normalize(vWN),gG=vec3(0.),px_=dFdx(vWP),py_=dFdy(vWP);float gD=distance(vWP,cameraPosition),sR=0.,sO=0.;vec3 sC=vec3(0.);
{ vec2 p=vWP.xz;float e=nn(p*.045)*.45+nn(p*.31)*.33+nn(p*1.9)*.22-.5,fade=1.-smoothstep(18.,130.,gD),st=1.-gN.y;vec4 tr=texture2D(uTer,(p-TC)/TS+.5);
 float wR=smoothstep(.17,.25,st+e*.16+smoothstep(240.,480.,vWP.y)*.09);float wS=max(${THEME.caps}.*smoothstep(${(THEME.snow ?? [340, 400]).map(v => v + '.').join(',')},vWP.y+e*170.)*(1.-smoothstep(.26,.36,st+e*.1)),uSnow*(1.-smoothstep(.3,.5,st+e*.2))*smoothstep(-.25,-.05,e+.3));
 vec2 lk=(p-vec2(${f1(LAKE.x)},${f1(LAKE.z)}))/vec2(${f1(LAKE.rx * 1.35)},${f1(LAKE.rz * 1.45)});float wL=(1.-smoothstep(.4,1.5,vWP.y-(${f1(LAKE.y)})+e*1.6))*step(dot(lk,lk),1.);float damp=(1.-smoothstep(.1,.9,vWP.y-(${f1(LAKE.y)})+e*.5))*step(dot(lk,lk),1.);
 
 #ifdef USE_COLOR
 wR=0.;wS*=uSnow;
 #endif
 float wF=${THEME.strata ? 'smoothstep(.5,.72,nn(p*.021)*.8+nn(p*.0043)*.3+e*.5)' : 'smoothstep(.62,.8,tr.g+e*.7)'};${THEME.beach ? 'float wB=1.-smoothstep(2.2,5.,vWP.y+e*3.);wF*=1.-wB;' : ''}wS*=1.-wL*.8;wL*=1.-wS;wR*=(1.-wS)*(1.-wL);wF*=(1.-wR)*(1.-wS)*(1.-wL);float wG=max(0.,1.-wR-wS-wL-wF);${OPEN ? TOWN : ''}
 vec2 dx=px_.xz,dy=py_.xz;Sf t;
 #define ADD(w,k,soft,tint) if(w>.04){t=two(k,p,dx,dy,5.,fade,soft);sC+=t.c*(tint)*w;gG+=vec3(t.g.x,0.,t.g.y)*w;sR+=t.r*w;sO+=t.o*w;}
 ${THEME.beach ? 'float wA=wG*wB;wG-=wA;ADD(wA,3.,4.,vec3(.62,.5,.34))' : ''}${OPEN ? 'ADD(wC,6.,4.,vec3(.6))' : ''}ADD(wG,${THEME.grass[0]}.,6.,${v3(THEME.grass[1])}${OPEN ? '*ft' : ''})ADD(wF,${THEME.forest[0]}.,6.,${v3(THEME.forest[1])})ADD(wS,3.,4.,vec3(1.))ADD(wL,4.,6.,vec3(1.))
 float far=${OPEN ? 'smoothstep(1000.,1350.,gD)' : `${THEME.far}.*smoothstep(.85,1.,length((p-TC)/vec2(1750.,1450.)))`}*wF/max(wF,1e-3);if(far*wF>.01){float a=nn(p*.13),b=nn(p*.13+vec2(.4,0.)),d=nn(p*.13+vec2(0.,.4));sC=mix(sC,vec3(.024,.036,.014)*(.45+1.1*a),far*wF);gG+=vec3(b-a,0.,d-a)*far*wF*2.2;}
 if(wR>.03){vec3 c,g;float h,r,o;tri(0.,vWP,gN,px_,py_,5.,1.-smoothstep(60.,420.,gD),0.,c,h,g,r,o);sC+=c*${v3(THEME.rock)}*${THEME.strata ? 'mix(vec3(.62,.6,.66),vec3(1.35,1.25,1.15),nn(vec2(vWP.y*.19+nn(p*.012)*2.5,7.))*.65+.35*nn(vec2(vWP.y*.9+nn(p*.03)*2.,3.)))*' : ''}wR;gG+=g*wR;sR+=r*wR;sO+=o*wR;}
 sC*=1.-.5*damp*wL;sR=mix(sR,.12,damp*wL*.8);sC*=1.-uWet*.35*(1.-wS);sR*=1.-uWet*.4;${THEME.strata ? "sR=max(sR,.86);" : ""}
 sC*=.8+.4*nn(p*.013); }`;
// Bauteile: Attribut ml nennt die Oberfläche, ab 20 mit Lack in Vertexfarbe darüber, der an Kratzern und Kanten abplatzt, ab 40 mit frischem Lack
const PARTS = `vec3 gN=normalize(vWN),gG,sC,px_=dFdx(vWP),py_=dFdy(vWP);float gD=distance(vWP,cameraPosition),sR,sO,sH,bare=1.,lk=mod(vMl+.01,20.);tri(floor(lk+.5),vWP,gN,px_,py_,lk>6.5&&lk<7.5?2.:5.,1.-smoothstep(15.,90.,gD),lk>7.5?4.:0.,sC,sH,gG,sR,sO);
if(vMl>19.5){float w=nn(vWP.xy*2.1+vWP.z*1.7)*.5+nn(vWP.zy*7.+vWP.x*5.)*.3+nn(vWP.xz*21.+vWP.y*19.)*.2;bare=vMl>39.5?0.:smoothstep(.76,.79,w+(1.-sH)*.09);float l=dot(sC,vec3(.33))/MEAN[int(lk+.5)];sC=mix(vColor.rgb*mix(1.,l,.35),sC*(lk>6.5?1.:.8),bare);sR=mix(.42+.2*w,sR,bare);gG*=mix(.35,1.,bare);}else sC*=vColor.rgb;
sC*=1.-.35*smoothstep(.5,.8,nn(vec2(vWP.x+vWP.z,vWP.y*.12)*2.3))*step(abs(gN.y),.5);`;
// Fahrbahnmarkierung im Shader: Art 1 Landstraße, 2 Schnellstraße, 3 Startbahn, 4 Stadt; Nachkommastelle blendet vor Kreuzungen aus
const LINES = `{float hw=vTk.z,la=abs(vTk.x-.5)*2.*hw,al=vTk.y,ty=floor(vTk.w+.01),on=clamp((vTk.w-ty)*2.,0.,1.),pw=max(fwidth(vTk.x)*2.*hw,.004),w=0.;
#define LN(c,b) (clamp(.5+((b)*.5-abs(la-(c)))/pw,0.,1.)*min(1.,(b)/pw+.15))
float d1=step(fract(al/12.),.5),d2=step(fract(al/18.),.34);if(ty<1.5)w=max(LN(0.,.14)*d1,LN(hw-.35,.14));else if(ty<2.5)w=max(max(LN(.16,.15),LN(hw*.5,.15)*d2),LN(hw-.5,.24));else if(ty<3.5)w=max(max(LN(0.,.9)*step(fract(al/60.),.55),LN(hw-1.,.9)),step(3.,la)*step(la,15.)*step(fract(la/2.4),.55)*step(abs(al-26.),12.));else{w=max(LN(0.,.14)*d1,LN(hw-2.3,.1)*step(fract(al/6.),.8));float gu=smoothstep(hw-.37-pw,hw-.37+pw,la);if(gu>0.){vec2 q=vec2(al/.24,(hw-la)/.18);q.x+=.5*mod(floor(q.y),2.);vec2 f=(.5-abs(fract(q)-.5))*vec2(.24,.18);float j=(1.-smoothstep(.006,.012+pw,min(f.x,f.y)))*min(1.,.02/pw);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.168,.16)*(.75+.5*hh(floor(q)))*(1.-.7*j)*(.75+.3*nn(vWP.xz*2.)),gu);}}
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.62,.59),w*on*(.72+.28*nn(vWP.xz*5.)));}`;
const TK = OPEN ? 'vec4' : 'vec3'; // offene Welt: quer 0..1, Meter längs, halbe Breite, Art der Markierung
export function patch(m, kind = 'prop') {
  if (m.userData.patched) return m; m.userData.patched = true; const road = kind === 'road', ground = kind === 'ground', parts = kind === 'parts', walk = kind === 'walk', built = ground || parts || walk, trunk = kind === 'trunk', grassy = kind === 'grass', far = kind === 'leaffar', leaf = kind.startsWith('leaf') || grassy || trunk;
  m.customProgramCacheKey = () => 'wx-' + kind;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uTime,uSnow,uNear;uniform vec3 uEye;${road ? `attribute ${TK} tk;varying ${TK} vTk;` : ''}${parts ? 'attribute float ml;varying float vMl;' : ''}${walk ? 'attribute vec2 wk;varying vec2 vWk;' : ''}${trunk ? 'varying vec2 vBu;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;${parts ? 'vMl=ml;' : ''}${walk ? 'vWk=wk;' : ''}${trunk ? 'vBu=uv;' : ''}
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
      #endif
      ${grassy ? `{vec3 b=instanceMatrix[3].xyz;float ds=distance(b.xz,uEye.xz),k=1.-smoothstep(82.,112.,ds);wq.xyz=b+(wq.xyz-b)*vec3(1.,k,1.);float t=uv.y*uv.y;vec2 g=vec2(sin(uTime*1.7+b.x*.35+b.z*.2),cos(uTime*1.3+b.z*.4))*.5+vec2(sin(uTime*5.1+b.x*2.1+b.z*3.),cos(uTime*4.3+b.x*3.))*.16;wq.xz+=g*t*.11*(1.-uSnow*.8);transformed=(inverse(instanceMatrix)*wq).xyz;vMapUv.x=(vMapUv.x+floor(fract(b.x*7.13+b.z*3.71)*3.999))*.25;}` : ''}
      ${leaf && !grassy ? 'float nearT=distance(instanceMatrix[3].xz,uEye.xz);' : ''}${far ? 'if(nearT<uNear)transformed=vec3(0.),wq=vec4(instanceMatrix[3].xyz,1.);' : ''}
      ${kind === 'leaf' ? '{float t=max(0.,transformed.y-1.)*.012;vec3 b=instanceMatrix[3].xyz;transformed.xz+=vec2(sin(uTime*1.1+b.x+transformed.y*.3),cos(uTime*.9+b.z+transformed.x))*t*.5;}' : ''}
      vWP=(modelMatrix*wq).xyz;vWN=mat3(modelMatrix)*wn;${road ? 'vTk=tk;' : ''}`).replace(/(#include <project_vertex>)([\s\S]*)$/, (a, b, c) => leaf ? c.replace(/^([\s\S]*?vWN=mat3\(modelMatrix\)\*wn;)/, '$1\n#include <project_vertex>') : a);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uWet,uSnow,uLevel,uTime,uRain,uMirOn;uniform sampler2D uPud,uMir;uniform mat4 uMirM;uniform vec4 uMirP;uniform vec3 uSunV,uSunC,uSkyL;uniform float uFine;${NOISE}${road || built || trunk ? SURF : ''}${parts ? 'varying float vMl;' : ''}${walk ? 'varying vec2 vWk;' : ''}${trunk ? 'varying vec2 vBu;' : ''}
      ${road ? `varying ${TK} vTk;uniform sampler2D uWave;uniform vec3 uWaveP;vec2 rip(vec2 p,float t){vec2 g=floor(p),o=vec2(0.);for(int i=0;i<2;i++){vec2 c=g+float(i)*vec2(.5);vec2 q=p+float(i)*vec2(.37,.71);c=floor(q);float h=hh(c+float(i)*17.);float k=fract(t*.9+h);vec2 d=fract(q)-.5-.25*(vec2(hh(c+3.1),hh(c+7.7))-.5);float r=length(d);float w=sin((r-k*.5)*46.)*(1.-smoothstep(0.,.09,abs(r-k*.5)))*(1.-k);o+=d/max(r,.01)*w;}return o;}` : ''}`);
    if (built) f = f.replace('#include <map_fragment>', (ground ? GROUND : walk ? m.userData.paving : PARTS) + 'diffuseColor.rgb=sC;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=sR;' + (parts || walk ? 'roughnessFactor*=1.-uWet*' + (TRACK.theme === 'wueste' ? '.1;roughnessFactor=max(roughnessFactor,.82)' : '.45') + ';roughnessFactor=mix(roughnessFactor,.85,sn);' : '')).replace('#include <metalnessmap_fragment>', `float metalnessFactor=${parts ? '(lk>6.5&&lk<7.5?bare*.9:0.)*(1.-sn)' : '0.'};`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(bend(gN,gG),0.)).xyz);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=sO;reflectedLight.indirectSpecular*=sO;reflectedLight.directDiffuse*=mix(1.,sO,.35);');
    if (ground) f = f.replace('#include <color_fragment>', '\n#ifdef USE_COLOR\ndiffuseColor.rgb*=mix(vColor.rgb,vec3(1.),uSnow);\n#endif');
    if (trunk) f = f.replace('#include <map_fragment>', 'vec4 bA=texture(uA,vec3(vBu*vec2(.5,.28),9.)),bB=texture(uB,vec3(vBu*vec2(.5,.28),9.));diffuseColor.rgb*=bA.rgb*bA.rgb;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=bB.w;reflectedLight.directDiffuse*=mix(1.,bB.w,.5);');
    if (road) f = f.replace('#include <map_fragment>', 'float gD=distance(vWP,cameraPosition);Sf rd=two(5.,vWP.xz,dFdx(vWP.xz),dFdy(vWP.xz),2.5,1.-smoothstep(12.,70.,gD),4.);diffuseColor.rgb*=rd.c;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=mix(rd.o,1.,uSnow);');
    if (!ground) f = f.replace('#include <color_fragment>', `${parts ? '' : '#include <color_fragment>'}
      float up=${road ? '1.' : 'normalize(vWN).y'};float gn=nn(vWP.xz*.9+vWP.y*.7);
      ${kind === 'prop' ? 'diffuseColor.rgb*=.86+.2*nn(vWP.xz*2.3+vWP.y*3.1)+.08*gn;' : ''}
      float pud=0.;
      ${road ? `diffuseColor.rgb*=.88+.24*nn(vWP.xz*.35);float tar=0.;{float la=(vTk.x-.5)*2.,al=vTk.y${OPEN ? '' : `*${ROAD.L.toFixed(1)}`},px2=max(fwidth(al),.004),wob=(nn(vWP.xz*1.3)-.5)*.012;
      tar=1.-smoothstep(.004,.0065+px2*.12,abs(la+.004+wob));vec2 cell=vec2(floor(al/23.),floor(la*2.));float hc=hh(cell+3.);if(hc>.8){vec2 c=vec2(fract(al/23.)*23.,fract(la*2.));vec2 e=min(c-vec2(3.,.12),vec2(6.+hc*13.,.9)-c)*vec2(1.,2.8);float ed=min(e.x,e.y);diffuseColor.rgb*=mix(1.,.72+.1*gn,smoothstep(-.02,.04,ed));tar=max(tar,1.-smoothstep(.03,.05+px2,abs(ed)));}
      diffuseColor.rgb*=1.-.55*tar;}float pr=texture2D(uPud,${OPEN ? 'vec2(vTk.x,vTk.y/2048.)' : 'vTk.xy'}).r+(nn(vWP.xz*3.)-.5)*.018;pud=uLevel>0.?smoothstep(0.,1.,(pr-(1.-${COVER}*uLevel))/${SOFT.toFixed(3)}):0.;
      float lnx=${OPEN ? 'abs(abs(vTk.x-.5)*2.*vTk.z-min(vTk.z*.5,2.6))' : 'abs(vTk.z)'},rut=(1.-smoothstep(.12,.5,abs(lnx-.8)))*.8+(1.-smoothstep(.6,3.2,lnx))*.28;float cov=clamp(1.02-rut*(.6+.6*nn(vWP.xz*vec2(1.7))),0.,1.);
      ${OPEN ? LINES : ''}diffuseColor.rgb*=1.-uWet*(.42+.2*pud);Sf sw;if(uSnow>0.){sw=two(3.,vWP.xz,dFdx(vWP.xz),dFdy(vWP.xz),2.5,1.-smoothstep(12.,70.,gD),4.);diffuseColor.rgb=mix(diffuseColor.rgb,sw.c*mix(vec3(.62,.66,.72),vec3(.95),smoothstep(1.6,4.8,lnx)),uSnow*cov);}`
        : `float sn=uSnow*smoothstep(${leaf ? '-.15,.75' : '.35,.75'},up+(gn-.5)*.5);diffuseColor.rgb*=1.-uWet*.22;${leaf ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.9,.76)*dot(diffuseColor.rgb,vec3(.33)),uSnow*.75);' : ''}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.9+.14*gn),sn*${leaf ? '.66' : '.96'});`}`);
    if (!built) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${road ? `float dMir=abs(dot(vec4(vWP,1.),uMirP));float mk=uMirOn*exp(-dMir*.9)*(1.-smoothstep(60.,190.,distance(vWP,cameraPosition)));
      roughnessFactor=mix(rd.r,.8,tar);roughnessFactor=mix(roughnessFactor,mix(.34,.04,pud),uWet);roughnessFactor=mix(roughnessFactor,.95,max(mk*uWet,uSnow*cov));` : `roughnessFactor*=1.-uWet*${leaf ? '.2' : '.45'};${TRACK.theme === 'wueste' ? 'roughnessFactor=max(roughnessFactor,.82);' : ''}roughnessFactor=mix(roughnessFactor,.9,sn);`}`);
    // Laub: nur die gesetzten Normalen zählen (keine dunklen Rückseiten), Gegenlicht scheint durch
    if (leaf) f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=.1;reflectedLight.indirectSpecular*=.35;');
    if (leaf && !trunk) f = f.replace('#include <opaque_fragment>', `{vec3 V=normalize(vWP-cameraPosition);outgoingLight+=diffuseColor.rgb*vec3(1.,.95,.5)*directLight.color*(.05+.42*pow(max(dot(V,uSunV),0.),5.));}\n#include <opaque_fragment>`);
    if (road) {
      f = f.replace('#include <normal_fragment_maps>', 'vec2 rg=mix(rd.g,uSnow>0.?sw.g:vec2(0.),uSnow*cov)*(1.-pud);normal=normalize((viewMatrix*vec4(bend(normalize(vWN),vec3(rg.x,0.,rg.y)),0.)).xyz);');
      f = f.replace('#include <opaque_fragment>', `if(uWet>0.&&mk>.003){vec3 V=normalize(cameraPosition-vWP);float cs=clamp(V.y,0.,1.);float F=mix(.05,.16,pud)+.84*pow(1.-cs,mix(3.4,2.6,pud));vec4 pc=uMirM*vec4(vWP,1.);vec2 uv=pc.xy/pc.w;
        vec2 rp=uRain*pud>.02?rip(vWP.xz*2.6,uTime)*(1.-smoothstep(8.,45.,distance(vWP,cameraPosition))):vec2(0.);vec2 mic=(vec2(nn(vWP.xz*22.),nn(vWP.zx*22.+9.))-.5);vec2 wg=vec2(0.);if(uWaveP.z>0.&&pud>.02){vec2 q=(vWP.xz-uWaveP.xy)*uWaveP.z+.5;if(all(lessThan(abs(q-.5),vec2(.5)))){const vec2 e=vec2(1./256.,0.);wg=vec2(textureLod(uWave,q+e,0.).r-textureLod(uWave,q-e,0.).r,textureLod(uWave,q+e.yx,0.).r-textureLod(uWave,q-e.yx,0.).r);wg/=1.+length(wg)*4.;}}
        uv+=wg*.16*pud+rp*.02*pud+mic*mix(uFine>0.?.012:.035,.0025,pud);
        vec3 r=textureLod(uMir,clamp(uv,.002,.998),mix(3.2,0.,pud)).rgb;outgoingLight=mix(outgoingLight,r,clamp(F*mix(.72,1.,pud),0.,1.)*mk*uWet);outgoingLight+=uSkyL*(max(rp.x+rp.y,0.)*.16+clamp((wg.x+wg.y)*2.2,-.3,.6)*.9)*pud;}\n#include <opaque_fragment>`);
    }
    if (road || ground) f = f.replace('#include <opaque_fragment>', `if(uFine*uSnow>0.){float gd=distance(vWP,cameraPosition);vec2 gq=floor(vWP.xz*120.);float gl=step(.992,hh(gq))*pow(max(0.,sin(hh(gq+7.)*60.+dot(cameraPosition.xz,vec2(1.7,2.3)))),12.);outgoingLight+=vec3(.9,.95,1.)*gl*(1.-smoothstep(5.,16.,gd))*1.2*${road ? 'cov' : '1.'};}\n#include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  return m;
}
// Regentropfen auf Lack und Glas: Kugeln in einem Raster, angeschnitten von der Oberfläche, kippen die Normale
export const BEADS = `float bh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}vec3 beads(vec3 n,vec3 p,float k){if(k<=0.)return n;for(int i=0;i<2;i++){vec3 q=p*(i==0?34.:71.),c=floor(q);float r=bh(c)*.42;vec3 f=q-c-.5-(vec3(bh(c+3.),bh(c+5.),bh(c+9.))-.5)*.25;float l=length(f);if(l<r&&r>.14){f-=n*dot(f,n);n=normalize(n+f/r*.9*k);}}return n;}`;
// Lack und Scheiben: scharfe Spiegelung der Umgebung (Würfelkarte um das eigene Auto)
export function reflective(m, base, strength) {
  m.customProgramCacheKey = () => 'cube' + base + strength;
  m.onBeforeCompile = s => { s.uniforms.uCube = U.uCube; s.uniforms.uCubeOn = U.uCubeOn;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=mat3(modelMatrix)*objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform samplerCube uCube;uniform float uCubeOn;').replace('#include <opaque_fragment>', `if(uCubeOn>0.){vec3 V=normalize(vWP-cameraPosition),n=normalize(vWN);if(dot(V,n)>0.)n=-n;float F=${base}+(1.-${base})*pow(1.-max(dot(-V,n),0.),5.);outgoingLight=mix(outgoingLight,min(textureCube(uCube,reflect(V,n)).rgb,vec3(6.)),clamp(F*${strength},0.,1.)*uCubeOn);}\n#include <opaque_fragment>`); };
  return m;
}

// ---------- Ebene Spiegelung der Fahrbahn (Szene wird an der Straßenebene gespiegelt gerendert)
export class Mirror {
  constructor() { this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(0); U.uMir.value = this.rt.texture; this.v = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()); this.pl = new THREE.Plane(); this.c4 = new THREE.Vector4(); this.q = new THREE.Vector4(); }
  render(r, scene, cam, point, normal, w, h) {
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    const [eye, view, look, tgt] = this.v, c = this.cam; cam.updateMatrixWorld(); eye.setFromMatrixPosition(cam.matrixWorld);
    view.copy(point).sub(eye).reflect(normal).negate().add(point); look.set(0, 0, -1).transformDirection(cam.matrixWorld).add(eye); tgt.copy(point).sub(look).reflect(normal).negate().add(point);
    c.position.copy(view); c.up.set(0, 1, 0).transformDirection(cam.matrixWorld).reflect(normal); c.lookAt(tgt); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    U.uMirM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); U.uMirP.value.set(normal.x, normal.y, normal.z, -normal.dot(point));
    this.pl.setFromNormalAndCoplanarPoint(normal, point).applyMatrix4(c.matrixWorldInverse); const p = this.c4.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), e = c.projectionMatrix.elements, q = this.q; // schräge Nahebene
    q.set((Math.sign(p.x) + e[8]) / e[0], (Math.sign(p.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); p.multiplyScalar(2 / p.dot(q)); e[2] = p.x; e[6] = p.y; e[10] = p.z + 1; e[14] = p.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const on = U.uMirOn.value; U.uMirOn.value = 0; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(null); U.uMirOn.value = on;
  }
}
// Würfelkarte: pro Bild wird nur eine der sechs Seiten erneuert
export class CarCube {
  constructor(size = 384) { this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cc = new THREE.CubeCamera(.6, 700, this.rt); this.i = 0; U.uCube.value = this.rt.texture; }
  step(r, scene, x, y, z, faces) {
    const c = this.cc; if (c.coordinateSystem !== r.coordinateSystem) { c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); } c.position.set(x, y + .7, z); c.updateMatrixWorld();
    const on = U.uCubeOn.value, mo = U.uMirOn.value; U.uCubeOn.value = 0; U.uMirOn.value = 0; U.uCube.value = null; /* nie lesen, worauf gerade gezeichnet wird */ for (let n = faces; n--;) { const k = this.i++ % 6, cam = c.children[k]; cam.layers.enable(1); this.rt.texture.generateMipmaps = k === 5; r.setRenderTarget(this.rt, k); r.clear(); r.render(scene, cam); } r.setRenderTarget(null); U.uCube.value = this.rt.texture; U.uCubeOn.value = on; U.uMirOn.value = mo;
  }
}
// ---------- Regen und Schneefall: Partikelkasten, der mit der Kamera wandert
export class Precip {
  constructor(scene) {
    const n = 9000, r = rng(2), a = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const p = [r(), r(), r()]; a.set([...p, ...p], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.u = { off: { value: new THREE.Vector3() }, cam: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(34, 18, 34) } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute float e;uniform vec3 off,cam,vel,box;varying float a;void main(){vec3 p=mod(position*box+off-cam,box)-box*.5;float d=length(p.xz);a=(1.-e*.8)*(1.-smoothstep(8.,17.,d))*smoothstep(.6,2.5,d)*.34;p+=cam-vel*e*.026;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.62,.68,.74)*' + (NIGHT ? '.35' : '1.') + ',a);}' }));
    const m = 7000, b = new Float32Array(m * 3); for (let i = 0; i < b.length; i++) b[i] = r(); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(b, 3));
    this.snow = new THREE.Points(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.u, t: U.uTime }, vertexShader: 'uniform vec3 off,cam,box;uniform float t;varying float a;void main(){vec3 q=position*box+off;q.x+=sin(t*1.3+position.y*40.)*.5;q.z+=cos(t*1.1+position.x*40.)*.5;vec3 p=mod(q-cam,box)-box*.5;float d=length(p);a=(1.-smoothstep(7.,17.,d))*smoothstep(.5,2.,d)*.85;vec4 v=viewMatrix*vec4(p+cam,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((26.+22.*position.x)/max(.5,-v.z),1.5,14.);}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.82,.86,.9)*' + (NIGHT ? '.4' : '1.') + ',a*(1.-smoothstep(.35,1.,r)));}' }));
    for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.layers.set(1); o.visible = false; scene.add(o); } this.last = null;
  }
  update(dt, cam, type) {
    this.rain.visible = type === 'rain'; this.snow.visible = type === 'snow'; if (type === 'dry') return; const u = this.u, f = type === 'rain' ? [2.2, -15, 1] : [1.4, -1.9, .7], b = u.box.value;
    u.off.value.x = (u.off.value.x + f[0] * dt) % b.x; u.off.value.y = (u.off.value.y + f[1] * dt) % b.y; u.off.value.z = (u.off.value.z + f[2] * dt) % b.z;
    const c = cam.position, v = u.vel.value; if (this.last && dt > 0 && this.last.distanceTo(c) < 12) { const k = Math.min(1, dt * 12); v.x += (f[0] - (c.x - this.last.x) / dt - v.x) * k; v.y += (f[1] - v.y) * k; v.z += (f[2] - (c.z - this.last.z) / dt - v.z) * k; } else v.set(...f); (this.last ??= c.clone()).copy(c); u.cam.value.copy(c);
  }
}
