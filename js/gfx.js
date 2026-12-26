// Grafikbausteine: prozedurale Texturen mit Relief, Nässe-/Schnee-Shader, Spiegelungen, Niederschlag.
import * as THREE from '../vendor/three.module.js';
import { COVER, SOFT } from './weather.js';
import { rng } from './rand.js';
export const ROAD = { L: 1 }; // Streckenlänge, setzt buildWorld
export const U = { uWet: { value: 0 }, uSnow: { value: 0 }, uLevel: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0 }, uPud: { value: null }, uMir: { value: null }, uMirOn: { value: 0 }, uMirM: { value: new THREE.Matrix4() }, uMirP: { value: new THREE.Vector4() }, uCube: { value: null }, uCubeOn: { value: 0 }, uEye: { value: new THREE.Vector3(0, -9e3, 0) }, uNear: { value: 0 }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uPhoto: { value: 0 }, uTexB: { value: null }, uSnowN: { value: null }, uCloud: { value: 0 }, uFine: { value: 0 } };
U.uTexB.value = U.uSnowN.value = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); U.uSnowN.value.needsUpdate = true;

// ---------- Texturen
const wrap = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
// draw(g, size, tile) malt Farbe; aus der Helligkeit entstehen Relief und Rauheit
function surface(size, draw, relief, rough) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  const tile = (x, y, r, f) => { for (const a of [0, -size, size]) for (const b of [0, -size, size]) if (x + a > -r && x + a < size + r && y + b > -r && y + b < size + r) f(x + a, y + b); };
  draw(g, size, tile); const d = g.getImageData(0, 0, size, size).data, h = new Float32Array(size * size), n = new Uint8Array(size * size * 4), ro = new Uint8Array(size * size * 4), m = size - 1;
  for (let i = 0; i < h.length; i++) h[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x, dx = (h[y * size + ((x + 1) & m)] - h[y * size + ((x - 1) & m)]) * relief, dy = (h[((y + 1) & m) * size + x] - h[((y - 1) & m) * size + x]) * relief, l = 1 / Math.hypot(dx, dy, 1), r = Math.min(255, Math.max(0, (rough[0] + (rough[1] - rough[0]) * h[i]) * 255)); n.set([(-dx * l * .5 + .5) * 255, (dy * l * .5 + .5) * 255, (l * .5 + .5) * 255, 255], i * 4); ro.set([255, r, 0, 255], i * 4); }
  const mk = a => { const t = wrap(new THREE.DataTexture(a, size, size)); t.flipY = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const map = wrap(new THREE.CanvasTexture(c)); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; return { map, normalMap: mk(n), roughnessMap: mk(ro) };
}
export const asphalt = () => surface(1024, (g, s, tile) => {
  const r = rng(4); g.fillStyle = 'rgb(66,67,70)'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) { const R = 40 + r() * 110, v = r() > .5 ? 82 : 52; tile(r() * s, r() * s, R, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${v},${v},${v + 3},.22)`); q.addColorStop(1, `rgba(${v},${v},${v + 3},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }); }
  for (let i = 0; i < 30000; i++) { const v = 46 + r() ** 1.8 * 68 | 0, R = .9 + r() * 2.5, w = r() * 10 - 4 | 0, a = r() * 3, e = .6 + r() * .4; tile(r() * s, r() * s, R, (x, y) => { g.fillStyle = `rgb(${v + w},${v},${v - w * .6 | 0})`; g.beginPath(); g.ellipse(x, y, R, R * e, a, 0, 7); g.fill(); }); }
  g.lineCap = 'round'; for (let k = 0; k < 4; k++) { let x = r() * s, y = r() * s, a = r() * 6; for (let i = 0; i < 60; i++) { const X = x + Math.cos(a) * 9, Y = y + Math.sin(a) * 9; tile(x, y, 12, (p, q) => { g.strokeStyle = 'rgba(18,18,20,.8)'; g.lineWidth = 1 + r() * 1.6; g.beginPath(); g.moveTo(p, q); g.lineTo(p + X - x, q + Y - y); g.stroke(); }); x = (X + s) % s; y = (Y + s) % s; a += (r() - .5) * 1.1; } }
}, 2.6, [1, .72]);
export const grass = () => surface(1024, (g, s, tile) => {
  const r = rng(9); g.fillStyle = 'rgb(58,72,30)'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) { const R = 50 + r() * 120, c = r() > .55 ? '120,116,52' : '44,66,26'; tile(r() * s, r() * s, R, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${c},.35)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }); }
  for (let i = 0; i < 34000; i++) { const l = 6 + r() * 15, a = r() * 6.3, v = .55 + r() * .75, dry = r() > .9, c = dry ? [150, 138, 78] : [84, 112, 42]; tile(r() * s, r() * s, l, (x, y) => { g.strokeStyle = `rgb(${c.map(k => k * v | 0)})`; g.lineWidth = 1 + v; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, x + Math.cos(a + .5) * l, y + Math.sin(a + .5) * l); g.stroke(); }); }
}, 2.2, [1, .85]);
// Ausgestanzte Texturen: Farbe der leeren Pixel angleichen, sonst dunkle Säume
function cutout(w, h, draw, fill) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, w, h); const d = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4, A = d[a + 3]; if (A < 40) o.set([...fill, A], b); else o.set([d[a], d[a + 1], d[a + 2], Math.min(255, A * 1.4)], b); }
  const t = new THREE.DataTexture(o, w, h); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
// Laub und Gras: rgb(...) aus Grundfarbe mal Helligkeit
const tone = (c, v) => `rgb(${c.map(k => Math.min(255, k * v) | 0)})`;
// Fichtenzweige: zwei Varianten übereinander, Ast läuft von links (Stamm) nach rechts (Spitze)
export const sprays = () => cutout(1024, 1024, (g, w, h) => { const r = rng(3); g.lineCap = 'round';
  for (let k = 0; k < 2; k++) { const y0 = h * (.25 + k * .5), H = h * .235, twig = (x, y, l, a, d) => { const n = l / 3.2 | 0; let px = x, py = y; for (let i = 0; i < n; i++) { const t = i / n, X = x + Math.cos(a) * l * t, Y = y + Math.sin(a) * l * t + t * t * l * .06; if (d) { g.strokeStyle = tone([92, 70, 48], .7 + t * .3); g.lineWidth = 3.2 * (1 - t) + .8; g.beginPath(); g.moveTo(px, py); g.lineTo(X, Y); g.stroke(); } px = X; py = Y;
        for (const s of [-1, 1]) for (let q = 0; q < 2; q++) { const b = a + s * (.55 + r() * .5), e = (11 + r() * 8) * (1 - t * .45), v = .5 + r() * .5 + t * .3; g.strokeStyle = tone(r() > .93 ? [128, 134, 72] : [58, 104, 50], v); g.lineWidth = 1.5 + r(); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(b) * e, Y + Math.sin(b) * e); g.stroke(); } } };
    const L = w * .93; for (let i = 0; i < 30; i++) { const t = .05 + i / 30 * .9, x = L * t, y = y0 + Math.sin(t * 3 + k) * 8; for (const s of [-1, 1]) { const l = H * (1.02 - t * .82) * (.72 + r() * .34) * Math.min(1, .45 + t * 4); twig(x, y, l, s * (.95 + r() * .2), true); if (l > 70) for (const m of [.4, .7]) twig(x + Math.cos(s) * l * m, y + Math.sin(s) * l * m, l * .36, s * .25, false); } }
    twig(4, y0, L, 0, true); g.strokeStyle = 'rgb(88,66,46)'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, y0); g.lineTo(w * .35, y0 + 4); g.stroke(); } }, [42, 76, 36]);
// Laubbüschel: einzelne Blätter mit Mittelrippe, hinten dunkel, vorn hell. c: Blattfarbe, len: Blattgröße
export const foliage = (seed, c, len, n) => cutout(1024, 1024, (g, w, h) => { const r = rng(seed); g.lineCap = 'round';
  const tips = []; for (let i = 0; i < 9; i++) { let x = w / 2, y = h * .6, a = i / 9 * 6.283 + r() * .5; for (let k = 0; k < 9; k++) { const X = x + Math.cos(a) * w * .047, Y = y + Math.sin(a) * w * .047; g.strokeStyle = 'rgb(74,58,42)'; g.lineWidth = 9 - k * .85; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y; a += (r() - .5) * .7; tips.push([x, y]); } }
  for (let i = 0; i < n; i++) { const f = i / n, t = tips[r() * tips.length | 0], x = t[0] + (r() - .5) * w * .2, y = t[1] + (r() - .5) * w * .2; if (Math.hypot(x - w / 2, y - h / 2) > w * .455) continue; const l = len * (.7 + r() * .6), a = r() * 6.283, v = (.42 + f * .5) * (.82 + r() * .36), q = r() > .94 ? [c[0] * 1.35, c[1] * 1.05, c[2] * .8] : c; g.save(); g.translate(x, y); g.rotate(a); g.scale(1, .55 + r() * .45);
    for (const s of [-1, 1]) { g.fillStyle = tone(q, v * (s > 0 ? 1.12 : .9)); g.beginPath(); g.moveTo(-l, 0); g.bezierCurveTo(-l * .5, s * l * .62, l * .35, s * l * .6, l, 0); g.fill(); } g.strokeStyle = tone(q, v * 1.4); g.lineWidth = 1.6; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * .9, 0); g.stroke(); g.restore(); } }, c.map(k => k * .62 | 0));
export const bark = birch => surface(512, (g, s, tile) => { const r = rng(birch ? 14 : 13); g.fillStyle = birch ? 'rgb(214,210,200)' : 'rgb(92,76,60)'; g.fillRect(0, 0, s, s);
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
const NOISE = `uniform highp sampler2D uNoise;float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float nn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uNoise,(i+f+.5)/256.,0.).r;}`;
export function patch(m, kind = 'prop') {
  if (m.userData.patched) return m; m.userData.patched = true; const road = kind === 'road', grassy = kind === 'grass', far = kind === 'leaffar', leaf = kind.startsWith('leaf') || grassy;
  m.customProgramCacheKey = () => 'wx-' + kind;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uTime,uSnow,uNear;uniform vec3 uEye;${road ? 'attribute vec3 tk;varying vec3 vTk;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;wn=mat3(instanceMatrix)*wn;
      #endif
      ${grassy ? `{vec3 b=instanceMatrix[3].xyz;float ds=distance(b.xz,uEye.xz),k=1.-smoothstep(82.,112.,ds);wq.xyz=b+(wq.xyz-b)*vec3(1.,k,1.);float t=uv.y*uv.y;vec2 g=vec2(sin(uTime*1.7+b.x*.35+b.z*.2),cos(uTime*1.3+b.z*.4))*.5+vec2(sin(uTime*5.1+b.x*2.1+b.z*3.),cos(uTime*4.3+b.x*3.))*.16;wq.xz+=g*t*.11*(1.-uSnow*.8);transformed=(inverse(instanceMatrix)*wq).xyz;vMapUv.x=(vMapUv.x+floor(fract(b.x*7.13+b.z*3.71)*3.999))*.25;}` : ''}
      ${leaf && !grassy ? 'float nearT=distance(instanceMatrix[3].xz,uEye.xz);' : ''}${far ? 'if(nearT<uNear)transformed=vec3(0.),wq=vec4(instanceMatrix[3].xyz,1.);' : ''}
      ${kind === 'leaf' ? '{float t=max(0.,transformed.y-1.)*.012;vec3 b=instanceMatrix[3].xyz;transformed.xz+=vec2(sin(uTime*1.1+b.x+transformed.y*.3),cos(uTime*.9+b.z+transformed.x))*t*.5;}' : ''}
      vWP=(modelMatrix*wq).xyz;vWN=mat3(modelMatrix)*wn;${road ? 'vTk=tk;' : ''}`).replace(/(#include <project_vertex>)([\s\S]*)$/, (a, b, c) => leaf ? c.replace(/^([\s\S]*?vWN=mat3\(modelMatrix\)\*wn;)/, '$1\n#include <project_vertex>') : a);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uWet,uSnow,uLevel,uTime,uRain,uMirOn;uniform sampler2D uPud,uMir;uniform mat4 uMirM;uniform vec4 uMirP;uniform vec3 uSunV;uniform float uPhoto,uCloud,uFine;uniform sampler2D uTexB,uSnowN;${NOISE}
      ${road ? `varying vec3 vTk;vec2 rip(vec2 p,float t){vec2 g=floor(p),o=vec2(0.);for(int i=0;i<2;i++){vec2 c=g+float(i)*vec2(.5);vec2 q=p+float(i)*vec2(.37,.71);c=floor(q);float h=hh(c+float(i)*17.);float k=fract(t*.9+h);vec2 d=fract(q)-.5-.25*(vec2(hh(c+3.1),hh(c+7.7))-.5);float r=length(d);float w=sin((r-k*.5)*46.)*(1.-smoothstep(0.,.09,abs(r-k*.5)))*(1.-k);o+=d/max(r,.01)*w;}return o;}` : ''}`);
    // Fototexturen in zwei gegeneinander verdrehten Größen mischen, sonst sieht man die Wiederholung; Wiese dazu mit Waldboden
    if (road || kind === 'ground') f = f.replace('#include <map_fragment>', `#ifdef USE_MAP
      vec4 texA=texture2D(map,vMapUv);if(uPhoto>.5){vec2 rq=mat2(.8,.6,-.6,.8)*vMapUv*${road ? '.57' : '.41'};texA.rgb=mix(texA.rgb,texture2D(map,rq).rgb,smoothstep(.3,.7,nn(vWP.xz*${road ? '.45' : '.21'})));
      ${road ? '' : 'float fk=smoothstep(.5,.78,nn(vWP.xz*.05)*.65+nn(vWP.xz*.5)*.35);texA.rgb=mix(texA.rgb*vec3(.66,.86,.5),texture2D(uTexB,vMapUv*.8).rgb*vec3(.7,.7,.62),fk*.75);'}}
      diffuseColor*=texA;
      #endif`);
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
      float up=${kind === 'ground' || road ? '1.' : 'normalize(vWN).y'};float gn=nn(vWP.xz*.9+vWP.y*.7);
      ${kind === 'prop' ? 'diffuseColor.rgb*=.86+.2*nn(vWP.xz*2.3+vWP.y*3.1)+.08*gn;' : ''}
      ${kind === 'ground' ? 'diffuseColor.rgb*=.8+.4*nn(vWP.xz*.11)*(.7+.6*gn);' : ''}
      float pud=0.;
      ${road ? `diffuseColor.rgb*=.86+.28*nn(vWP.xz*.35);float tar=0.;if(uPhoto>.5){float la=(vTk.x-.5)*2.,al=vTk.y*${ROAD.L.toFixed(1)},px2=max(fwidth(al),.004),wob=(nn(vWP.xz*1.3)-.5)*.012;
      tar=1.-smoothstep(.004,.0065+px2*.12,abs(la+.004+wob));vec2 cell=vec2(floor(al/23.),floor(la*2.));float hc=hh(cell+3.);if(hc>.8){vec2 c=vec2(fract(al/23.)*23.,fract(la*2.));vec2 e=min(c-vec2(3.,.12),vec2(6.+hc*13.,.9)-c)*vec2(1.,2.8);float ed=min(e.x,e.y);diffuseColor.rgb*=mix(1.,.72+.1*gn,smoothstep(-.02,.04,ed));tar=max(tar,1.-smoothstep(.03,.05+px2,abs(ed)));}
      vec2 cr=vWP.xz*1.7;float cv=abs(nn(cr+nn(cr*2.7)*.9)-.5);tar=max(tar,(1.-smoothstep(.006,.016+px2*.4,cv))*smoothstep(.68,.8,nn(vWP.zx*.09+8.))*.8);diffuseColor.rgb*=1.-.55*tar;}float pr=texture2D(uPud,vTk.xy).r+(nn(vWP.xz*3.)-.5)*.018;pud=uLevel>0.?smoothstep(0.,1.,(pr-(1.-${COVER}*uLevel))/${SOFT.toFixed(3)}):0.;
      float lnx=abs(vTk.z),rut=(1.-smoothstep(.12,.5,abs(lnx-.8)))*.8+(1.-smoothstep(.6,3.2,lnx))*.28;float cov=clamp(1.02-rut*(.6+.6*nn(vWP.xz*vec2(1.7))),0.,1.);
      diffuseColor.rgb*=1.-uWet*(.42+.2*pud);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.34,.37,.42),vec3(.56,.61,.68),smoothstep(1.6,4.8,lnx))*(.82+.3*gn),uSnow*cov);`
        : `float sn=uSnow*smoothstep(${leaf ? '-.15,.75' : '.35,.75'},up+(gn-.5)*.5);diffuseColor.rgb*=1.-uWet*.22;${leaf ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.9,.76)*dot(diffuseColor.rgb,vec3(.33)),uSnow*.75);' : ''}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.9+.14*gn),sn*${leaf ? '.66' : '.96'});`}`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${road ? `float dMir=abs(dot(vec4(vWP,1.),uMirP));float mk=uMirOn*exp(-dMir*.9)*(1.-smoothstep(60.,190.,distance(vWP,cameraPosition)));
      roughnessFactor=mix(roughnessFactor,.6,tar);roughnessFactor=mix(roughnessFactor,mix(.34,.04,pud),uWet);roughnessFactor=mix(roughnessFactor,.95,max(mk*uWet,uSnow*cov));` : `roughnessFactor*=1.-uWet*${leaf ? '.2' : '.45'};roughnessFactor=mix(roughnessFactor,.9,sn);`}`);
    // Wolkenschatten ziehen über Strecke, Wiese und Wald
    f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif(uCloud>0.){vec2 cq=vWP.xz*.0055+uTime*vec2(.016,.009);float cs=1.-uCloud*smoothstep(.5,.72,nn(cq)*.6+nn(cq*2.7+5.)*.28+nn(cq*7.+1.)*.12);reflectedLight.directDiffuse*=cs;reflectedLight.directSpecular*=cs;}');
    if (road || kind === 'ground') f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif(uSnow>0.&&uPhoto>.5){vec3 q=texture2D(uSnowN,vWP.xz*.42).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(q.x,0.,-q.y,0.)).xyz*.9*${road ? 'cov' : 'sn'});}`)
      .replace('#include <opaque_fragment>', `if(uFine*uSnow>0.){float gd=distance(vWP,cameraPosition);vec2 gq=floor(vWP.xz*120.);float gl=step(.992,hh(gq))*pow(max(0.,sin(hh(gq+7.)*60.+dot(cameraPosition.xz,vec2(1.7,2.3)))),12.);outgoingLight+=vec3(.9,.95,1.)*gl*(1.-smoothstep(5.,16.,gd))*1.6*${road ? 'cov' : 'sn'};}\n#include <opaque_fragment>`);
    // Laub: nur die gesetzten Normalen zählen (keine dunklen Rückseiten), Gegenlicht scheint durch
    if (leaf) f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=.1;reflectedLight.indirectSpecular*=.35;').replace('#include <opaque_fragment>', `{vec3 V=normalize(vWP-cameraPosition);outgoingLight+=diffuseColor.rgb*vec3(1.,.92,.55)*pow(max(dot(V,uSunV),0.),4.)*${grassy ? '.9' : '.6'}*(1.-uWet)*(1.-uSnow);}\n#include <opaque_fragment>`);
    if (road) {
      f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,max(pud,uSnow*cov*.8)));');
      f = f.replace('#include <opaque_fragment>', `if(uWet>0.&&mk>.003){vec3 V=normalize(cameraPosition-vWP);float cs=clamp(V.y,0.,1.);float F=mix(.05,.16,pud)+.84*pow(1.-cs,mix(3.4,2.6,pud));vec4 pc=uMirM*vec4(vWP,1.);vec2 uv=pc.xy/pc.w;
        vec2 rp=uRain*pud>.02?rip(vWP.xz*2.6,uTime)*(1.-smoothstep(8.,45.,distance(vWP,cameraPosition))):vec2(0.);vec2 mic=(vec2(nn(vWP.xz*22.),nn(vWP.zx*22.+9.))-.5);uv+=rp*.02*pud+mic*mix(uFine>0.?.012:.035,.0025,pud);
        vec3 r=textureLod(uMir,clamp(uv,.002,.998),mix(3.2,0.,pud)).rgb;outgoingLight=mix(outgoingLight,r,clamp(F*mix(.72,1.,pud),0.,1.)*mk*uWet);outgoingLight+=vec3(.5,.55,.6)*max(rp.x+rp.y,0.)*.10*pud;}\n#include <opaque_fragment>`);
    }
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
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute float e;uniform vec3 off,cam,vel,box;varying float a;void main(){vec3 p=mod(position*box+off-cam,box)-box*.5;float d=length(p.xz);a=(1.-e*.8)*(1.-smoothstep(8.,17.,d))*smoothstep(.6,2.5,d)*.34;p+=cam-vel*e*.026;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.62,.68,.74,a);}' }));
    const m = 7000, b = new Float32Array(m * 3); for (let i = 0; i < b.length; i++) b[i] = r(); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(b, 3));
    this.snow = new THREE.Points(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.u, t: U.uTime }, vertexShader: 'uniform vec3 off,cam,box;uniform float t;varying float a;void main(){vec3 q=position*box+off;q.x+=sin(t*1.3+position.y*40.)*.5;q.z+=cos(t*1.1+position.x*40.)*.5;vec3 p=mod(q-cam,box)-box*.5;float d=length(p);a=(1.-smoothstep(7.,17.,d))*smoothstep(.5,2.,d)*.85;vec4 v=viewMatrix*vec4(p+cam,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((26.+22.*position.x)/max(.5,-v.z),1.5,14.);}', fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.82,.86,.9,a*(1.-smoothstep(.35,1.,r)));}' }));
    for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.layers.set(1); o.visible = false; scene.add(o); } this.last = null;
  }
  update(dt, cam, type) {
    this.rain.visible = type === 'rain'; this.snow.visible = type === 'snow'; if (type === 'dry') return; const u = this.u, f = type === 'rain' ? [2.2, -15, 1] : [1.4, -1.9, .7], b = u.box.value;
    u.off.value.x = (u.off.value.x + f[0] * dt) % b.x; u.off.value.y = (u.off.value.y + f[1] * dt) % b.y; u.off.value.z = (u.off.value.z + f[2] * dt) % b.z;
    const c = cam.position, v = u.vel.value; if (this.last && dt > 0 && this.last.distanceTo(c) < 12) { const k = Math.min(1, dt * 12); v.x += (f[0] - (c.x - this.last.x) / dt - v.x) * k; v.y += (f[1] - v.y) * k; v.z += (f[2] - (c.z - this.last.z) / dt - v.z) * k; } else v.set(...f); (this.last ??= c.clone()).copy(c); u.cam.value.copy(c);
  }
}
