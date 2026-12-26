// Landschaft, Strecke, Himmel und Bauten. Prozedural; js/photo.js ersetzt später die Texturen von Asphalt, Wiese und Rinde.
import * as THREE from '../vendor/three.module.js';
const mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
import { rng } from './rand.js';
import { U, ROAD, patch, asphalt, grass } from './gfx.js';
import { Trees, Grass } from './plants.js';
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1, y * 2.1) * .27 + noise(x * 4.3, y * 4.3) * .15;
function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
// Zweite, weite Schattenkarte (nur „Ultra“): übernimmt weich, wo die feine Karte um das Auto endet
{ const c = THREE.ShaderChunk, a = 'getDirectionalLightInfo( directionalLight, directLight );', i = c.lights_fragment_begin.indexOf('RE_Direct( directLight', c.lights_fragment_begin.indexOf(a)); if (c.lights_fragment_begin.includes(a) && i > 0) c.lights_fragment_begin = c.lights_fragment_begin.slice(0, i) + `#if ( UNROLLED_LOOP_INDEX == 0 ) && defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
    if ( receiveShadow ) { vec2 cq = abs( vDirectionalShadowCoord[ 0 ].xy * 2. - 1. ); float ck = smoothstep( .8, .98, max( cq.x, cq.y ) ); if ( ck > 0. ) directLight.color = directionalLights[ 0 ].color * mix( getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] ), getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ), ck ); }
    #endif
    ` + c.lights_fragment_begin.slice(i); }
export const SUN = new THREE.Vector3(-.6, .5, .62).normalize();

// Sammelt viele kleine Körper in einem einzigen Netz mit Vertexfarben
class Batch {
  p = []; n = []; c = []; u = [];
  add(g, m, color) { g = g.index ? g.toNonIndexed() : g; const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), col = new THREE.Color(color), P = g.attributes.position, Q = g.attributes.normal, W = g.attributes.uv; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); this.u.push(W ? W.getX(i) : 0, W ? W.getY(i) : 0); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); return g; }
}
export function buildWorld(scene, renderer, T) {
  const { N, half } = T, R = rng(11); ROAD.L = T.L;
  const P = (i, lat, dy = 0) => [T.x[i] + T.tz[i] * lat, T.y[i] + dy, T.z[i] - T.tx[i] * lat];
  // Himmel
  const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, ov: { value: 0 }, tm: U.uTime, oc: { value: new THREE.Color(.42, .47, .53) } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999999;}',
    fragmentShader: `varying vec3 d;uniform vec3 sun,oc;uniform float ov,tm;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.72,.80,.84),vec3(.07,.24,.56),pow(y,.46));float s=max(dot(v,sun),0.);c+=vec3(1.,.72,.42)*(pow(s,6.)*.22+pow(s,60.)*.35)+vec3(1.,.93,.8)*smoothstep(.9997,.9999,s)*12.;
    if(v.y>.015){vec2 p=v.xz/(v.y+.12)*1.5;p+=tm*vec2(.006,.003);vec2 q=p+(vec2(fb(p*1.9),fb(p*1.9+8.))-.5)*.35;float m=fb(q+4.);float k=smoothstep(.5,.74,m)*smoothstep(.015,.2,v.y);float l=0.;for(int i=1;i<3;i++)l+=max(fb(q+4.+sun.xz*.11*float(i))-.45,0.);l=exp(-l*5.6);
      float ci=smoothstep(.45,.9,fb(vec2(p.x*.7+p.y*.4,p.y*2.6)+20.))*smoothstep(.05,.35,v.y);c=mix(c,vec3(.95,.97,1.),ci*.3);c=mix(c,mix(vec3(.5,.57,.68),vec3(1.22,1.14,1.04),l)+vec3(1.,.8,.55)*pow(s,14.)*(1.-k)*1.2,k*.92);}
    if(ov>0.){vec2 p=v.xz/(max(v.y,0.)+.22)*1.3;float q=fb(p*1.4)*.6+fb(p*3.7+7.)*.4;c=mix(c,oc*(mix(1.25,.8,smoothstep(0.,.6,y)))*(.62+.8*q)+vec3(.12)*pow(s,5.),ov);}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3500, 32, 20), skyM); sky.renderOrder = 5; /* zuletzt: nur wo wirklich Himmel zu sehen ist */ sky.frustumCulled = false;
  const es = new THREE.Scene(); es.add(new THREE.Mesh(sky.geometry, skyM)); const pm = new THREE.PMREMGenerator(renderer); scene.add(sky);
  scene.fog = new THREE.Fog(0xb4c5cc, 350, 2600);
  const sun = new THREE.DirectionalLight(0xffe3bd, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  const wide = new THREE.DirectionalLight(0, 0); wide.castShadow = true; wide.visible = false; wide.shadow.mapSize.set(2048, 2048); Object.assign(wide.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 10, far: 1700 }); wide.shadow.bias = -.0006; wide.shadow.normalBias = .5; wide.shadow.autoUpdate = false; scene.add(wide, wide.target);
  const hemi = new THREE.HemisphereLight(0xbfd6ea, 0x4c5a36, .7); scene.add(hemi);

  // Bänder entlang der Strecke
  const ribbon = (cols, colorF, mat, uvw = 6) => {
    const w = cols.length, pos = [], uv = [], col = [], idx = [];
    for (let i = 0; i <= N; i++) { const q = i % N; cols.forEach((c, j) => { const [lat, dy] = c(q); pos.push(...P(q, lat, dy)); uv.push(lat / uvw, i * T.ds / uvw); if (colorF) col.push(...colorF(q, j, lat)); }); }
    for (let i = 0; i < N; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + w; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (colorF) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.layers.set(1); scene.add(m); return m;
  };
  const S = o => new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, side: THREE.DoubleSide, ...o }), matte = ({ roughnessMap, ...o }) => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o }); // Wiese glänzt nicht: einfacheres Licht spart viel
  const lats = Array.from({ length: 17 }, (_, j) => half - j * half / 8);
  const road = ribbon(lats.map(l => () => [l, 0]), (i, j, lat) => { const d = lat - T.line[i], rub = Math.exp(-(d * d) / 3.2) * .32, v = .93 - rub + (noise(i * .05, lat) - .5) * .1 - (i % 9 === 0 ? .16 : 0) - (hash(Math.floor(i / 14), 3) > .72 ? .1 : 0); return [v, v, v * 1.015]; }, S({ ...asphalt(), normalScale: new THREE.Vector2(.9, .9), vertexColors: true, roughness: 1 }), 3.2);
  { const p = road.geometry.attributes.position, tk = new Float32Array(p.count * 3); for (let n = 0; n < p.count; n++) { const i = Math.floor(n / 17), lat = lats[n % 17]; tk.set([lat / half * .5 + .5, i / N, lat - T.line[i % N]], n * 3); } road.geometry.setAttribute('tk', new THREE.BufferAttribute(tk, 3)); patch(road.material, 'road'); road.material.vertexColors = true;
    const pd = T.puddles, h = new Uint16Array(pd.data.length); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(pd.data[i]); const t = new THREE.DataTexture(h, pd.W, pd.H, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; U.uPud.value = t; }
  for (const s of [1, -1]) ribbon([() => [s * (half - .1), .012], () => [s * (half - .28), .012]], null, S({ color: 0xe9e9e4, roughness: .7 }));
  // Curbs nur an Kurven
  const kOn = (() => { let on = Array.from({ length: N }, (_, i) => { let m = 0; for (let j = -10; j <= 10; j++) m += T.k[mod(i + j, N)]; return Math.abs(m / 21) > .0065; }); const near = (a, r, v) => a.map((_, i) => { for (let j = -r; j <= r; j++) if (a[mod(i + j, N)] === v) return v; return !v; }); return near(near(near(on, 14, true), 20, false), 12, true); })(); // Lücken schließen, Schnipsel entfernen
  const kerb = (s) => { const pos = [], col = [], idx = []; for (let i = 0; i < N; i++) { if (!kOn[i]) continue; const n = (i + 1) % N, c = Math.floor(i / 1) % 2 ? [.72, .035, .03] : [.86, .86, .83], b = pos.length / 3; for (const q of [i, n]) for (const [l, y] of [[half - .02, .015], [half + .55, .075], [half + 1.1, .03]]) { pos.push(...P(q, s * l, y)); col.push(...c); } for (const a of [0, 1]) idx.push(b + a, b + a + 3, b + a + 1, b + a + 3, b + a + 4, b + a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, patch(S({ vertexColors: true, roughness: .6 }), 'ground')); m.receiveShadow = true; m.layers.set(1); scene.add(m); }; kerb(1); kerb(-1);
  const verges = [], grassT = grass(), gCol = (x, z, i = 0) => { const v = .72 + fbm(x * .02, z * .02) * .5, mow = Math.floor(i / 5) % 2 * .05; return [v * 1.02 + mow, v + mow, v * .86 + mow]; };
  for (const [s, W] of [[1, T.wallL], [-1, T.wallR]]) {
    const vm = patch(matte({ ...grassT, vertexColors: true, color: 0xcfd6b8 }), 'ground'); verges.push(vm);
    ribbon([i => [s * half, -.02], i => [s * (half + W[i]) / 2, -.03], i => [s * (W[i] + .6), 0], i => [s * (W[i] + .7), -3]], (i, j, lat) => { const p = P(i, lat); return gCol(p[0], p[2], i); }, vm, 3.5);
    // Leitplanke: drei Holme als Relief
    const prof = [[0, .28], [.07, .36], [.07, .5], [0, .58], [0, .62], [.07, .7], [.07, .86], [0, .94], [-.12, .94]];
    ribbon(prof.map(([o, y]) => i => [s * (W[i] + .1 - o), y]), (i, j) => { const red = Math.floor(i / 12) % 8 === 0; return red ? [.75, .06, .05] : [.78, .8, .82]; }, S({ vertexColors: true, roughness: .34, metalness: .55 })).layers.set(0);
  }
  const props = new Batch(), gloss = new Batch(), mat4 = new THREE.Matrix4(), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const put = (g, i, lat, y, color, ry = 0, to = props) => { const [x, h, z] = P(mod(i, N), lat); mat4.makeRotationY(Math.atan2(T.tx[mod(i, N)], T.tz[mod(i, N)]) + ry).setPosition(x, h + y, z); to.add(g, mat4, color); };
  const post = box(.1, 1, .14); for (let i = 0; i < N; i += 2) { put(post, i, T.wallL[i] + .3, .45, 0x777a7c); put(post, i, -T.wallR[i] - .3, .45, 0x777a7c); }

  // Gelände
  const CX = 95, CZ = 620, SZ = 4300, SEG = 320, near = []; for (let i = 0; i < N; i += 6) near.push(i);
  const land = (x, z) => { let bd = 1e12, bi = 0, sw = 0, sh = 0; for (const i of near) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } const w = 1 / (d + 200) ** 2; sw += w; sh += w * T.y[i]; } const d = Math.sqrt(bd), base = sh / sw, hill = (fbm(x * .0035 + 9, z * .0035) - .4) * 130 * ss(70, 800, d) + (fbm(x * .02, z * .02) - .4) * 7 + ss(500, 1500, d) * 70; return [(T.y[bi] - 1) * (1 - ss(34, 85, d)) + (base + hill) * ss(34, 85, d), d]; };
  const tg = new THREE.PlaneGeometry(SZ, SZ, SEG, SEG).rotateX(-Math.PI / 2).translate(CX, 0, CZ), tp = tg.attributes.position, tc = []; const H = new Float32Array(tp.count);
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i), [h] = land(x, z); tp.setY(i, h); H[i] = h; tc.push(...gCol(x, z)); tg.attributes.uv.setXY(i, x / 3.5, z / 3.5); }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tg.computeVertexNormals(); const terr = new THREE.Mesh(tg, patch(matte({ ...grassT, vertexColors: true, color: 0xb4c892, side: THREE.FrontSide }), 'ground')); terr.receiveShadow = true; terr.layers.set(1); scene.add(terr);

  // Standorte der Bäume: Wald, dichte Waldkante an der Leitplanke (macht das Tempo sichtbar) und Büsche davor
  const list = [], tint = new THREE.Color(), plant = (x, y, z, conifer, small) => { const v = hash(x, z), k = conifer ? (v > .55 ? 3 : 1) : (v > .72 ? 2 : 0), s = small ? .22 + R() * .16 : .8 + R() * .55; list.push({ x, y: y - (small ? .9 : .25), z, k: small ? 0 : k, s, h: .9 + R() * .28, r: R() * 6.3, c: tint.setHSL(.16 + R() * .12, .2, .7 + R() * .2).clone() }); };
  let tries = 0; while (list.length < 6500 && tries++ < 60000) { const x = CX + (R() - .5) * 2900, z = CZ + (R() - .5) * 2300, f = fbm(x * .006 + 3, z * .006); if (f < .42 && R() > .06) continue; const [h, d] = land(x, z); if (d < 27 || (d > 260 && R() > .55)) continue; if (Math.abs(z) < 75 && x > -230 && x < 360) continue; plant(x, h, z, fbm(x * .004 + 40, z * .004) + R() * .25 > .5); }
  for (let i = 0; i < N; i += 2) for (const s of [1, -1]) { if (fbm(i * .011 + s * 7, 5) < .36 || i < 200 || i > N - 150) continue; const w = (s > 0 ? T.wallL : T.wallR)[i]; if (R() < .62) { const [x, , z] = P(i, s * (w + 4.5 + R() ** 1.6 * 24)), [h, d] = land(x, z); if (d > half + 7.5) plant(x, h, z, R() > .4); } if (R() < .4) { const [x, , z] = P(i, s * (w + 2.4 + R() * 5)), [h, d] = land(x, z); if (d > half + 5) plant(x, h, z, false, true); } }
  const trees = new Trees(renderer, scene, list), lawn = new Grass(scene, T);

  // Bremstafeln vor harten Kurven
  const boardM = {}; const boardT = t => boardM[t] ??= new THREE.MeshStandardMaterial({ roughness: .6, map: canvas(128, 128, g => { g.fillStyle = '#f4f4ee'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#111'; g.font = '800 62px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 69); }) });
  T.brakeZones = [];
  for (let i = 0; i < N; i++) { const v = T.speed; if (!(v[i] <= v[mod(i - 1, N)] && v[i] < v[(i + 1) % N])) continue; let j = i, n = 0; while (n++ < 200 && Math.abs(T.lineK[mod(j, N)]) > .005) j--; const vin = v[mod(j - Math.round(100 / T.ds), N)]; if (vin - v[i] < 12) continue; T.brakeZones.push(j);
    const side = -Math.sign(T.k[i]); for (const d of [150, 100, 50]) { const q = mod(j - Math.round(d / T.ds), N), lat = side * ((side > 0 ? T.wallL : T.wallR)[q] - 1.6), p = P(q, lat, 1.35), m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), boardT(d)); m.position.set(...p); m.rotation.y = Math.atan2(-T.tx[q], -T.tz[q]); m.castShadow = true; scene.add(m); put(box(.1, 1.4, .1), q + 0, lat, .5, 0x444444); }
    // Reifenstapel außen
    const st = [new THREE.CylinderGeometry(.42, .42, 1, 10)]; for (let q = i - 14; q < i + 22; q++) for (const w of [0, 1]) { const Q = mod(q, N), lat = side * ((side > 0 ? T.wallL : T.wallR)[Q] + .75 + w * .9); put(st[0], Q, lat, .75, (q >> 1) % 3 ? 0x1b1b1c : 0xd8d8d4); } }
  // Werbebanden (erfundene Marken)
  const ads = [['KOLBENWERK', '#c9201a', '#fff'], ['Nordlicht Reifen', '#f2f2ee', '#14181c'], ['VIERTAKT', '#17508f', '#fff'], ['Schmidt & Öl', '#f3c417', '#14181c'], ['APEX Bremsen', '#1d1f22', '#fff']].map(([t, b, f]) => new THREE.MeshStandardMaterial({ roughness: .6, map: canvas(1024, 128, g => { g.fillStyle = b; g.fillRect(0, 0, 1024, 128); g.fillStyle = f; g.font = '800 84px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 512, 69); }) }));
  const ad = (i, lat, k) => { i = mod(i, N); const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 1), ads[k % 5]), s = Math.sign(lat); m.position.set(...P(i, lat, 1.5)); m.rotation.y = Math.atan2(T.tx[i], T.tz[i]) - s * Math.PI / 2; m.rotation.order = 'YXZ'; const n = (i + 2) % N, a = mod(i - 2, N); m.rotation.z = s * Math.atan2(T.y[n] - T.y[a], 4 * T.ds); scene.add(m); };
  let k = 0; for (let i = -60; i < 95; i += 5) ad(i, T.wallL[mod(i, N)] + .15, k++); for (const b of T.brakeZones) for (let j = 0; j < 4; j++) { const i = mod(b + 10 + j * 5, N), s = -Math.sign(T.k[mod(b + 25, N)]) || 1; ad(i, s * ((s > 0 ? T.wallL : T.wallR)[i] + .3), k + 0); if (j === 3) k++; }

  // Begrenzungspfosten, Laternen und Brücken: gleichmäßig vorbeiziehende Marken
  for (let i = 100; i < N - 80; i += 7) for (const s of [1, -1]) { const lat = s * (half + 2.1); put(box(.12, .8, .12), i, lat, .4, 0xf2f2ee); put(box(.13, .16, .13), i, lat, .66, 0xc9201a); }
  for (let i = 110; i < N - 110; i += 26) { const s = Math.floor(i / 260) % 2 ? 1 : -1, w = (s > 0 ? T.wallL : T.wallR)[i]; put(box(.2, 8, .2), i, s * (w + 1), 4, 0x5a6066); put(box(2.6, .14, .3), i, s * (w - .2), 8, 0x5a6066); }
  T.bridges = []; const bm = [0, 1, 2].map(j => ads[j].clone());
  for (let g = 1; g <= 6; g++) { let i = Math.round(N * g / 7), b = i; for (let j = -60; j < 60; j++) if (Math.abs(T.k[mod(i + j, N)]) < Math.abs(T.k[mod(b, N)])) b = mod(i + j, N); const wl = T.wallL[b] + 1.6, wr = T.wallR[b] + 1.6, mid = (wl - wr) / 2; put(box(wl + wr, 1.7, 3), b, mid, 7, g % 2 ? 0xb8251e : 0xe8e8e4); put(box(wl + wr, .9, .12), b, mid, 8.3, 0x3a3e42); for (const l of [wl, -wr]) put(box(1, 9, 3), b, l, 2.6, 0x8d9296);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.5), bm[g % 3]), p = P(b, 0, 7); m.position.set(p[0] - T.tx[b] * 1.53, p[1], p[2] - T.tz[b] * 1.53); m.rotation.y = Math.atan2(-T.tx[b], -T.tz[b]); scene.add(m); T.bridges.push(b); }

  // Start/Ziel: Brücke, Boxengebäude rechts, Tribüne links
  const chk = new THREE.Mesh(new THREE.PlaneGeometry(1.6, half * 2 - .6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: .8, map: canvas(32, 256, g => { for (let a = 0; a < 2; a++) for (let b = 0; b < 16; b++) { g.fillStyle = (a + b) % 2 ? '#181818' : '#efefea'; g.fillRect(a * 16, b * 16, 16, 16); } }) })); chk.position.set(...P(0, 0, .02)); chk.rotation.y = Math.atan2(T.tx[0], T.tz[0]) - Math.PI / 2; chk.receiveShadow = true; scene.add(chk);
  for (let g = 0; g < 6; g++) { const lat = g % 2 ? 3 : -3, i = mod(Math.round((-(10 + g * 9) + 2.6) / T.ds), N); put(box(2.3, .02, .14), i, lat, .015, 0xf0f0ea); for (const s of [-1, 1]) put(box(.14, .02, 1), i, lat + s * 1.1, .015, 0xf0f0ea); }
  for (const s of [-1, 1]) put(box(.6, 7.4, .6), 1, s * 13.4, 3.6, 0x24272b);
  put(box(27.4, 1.5, .9), 1, 0, 7, 0x24272b);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.3), new THREE.MeshStandardMaterial({ roughness: .5, map: canvas(1024, 84, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 84); g.fillStyle = '#c9201a'; g.fillRect(0, 0, 90, 84); g.fillRect(934, 0, 90, 84); g.fillStyle = '#14181c'; g.font = '800 62px Saira, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOCHWALDRING', 512, 46); }) })); const sg = P(1, 0, 7); sign.position.set(sg[0] - T.tx[1] * .48, sg[1], sg[2] - T.tz[1] * .48); sign.rotation.y = Math.atan2(-T.tx[1], -T.tz[1]); scene.add(sign);
  const lights = [0, 1, 2, 3, 4].map(j => { const m = new THREE.Mesh(new THREE.CircleGeometry(.3, 20), new THREE.MeshBasicMaterial({ color: 0x220505 })), p = P(1, 2 - j, 5.8); m.position.set(p[0] - T.tx[1] * .3, p[1], p[2] - T.tz[1] * .3); m.rotation.y = sign.rotation.y; scene.add(m); return m; }); put(box(5.4, .85, .4), 1, 0, 5.8, 0x111214);
  for (let g = -5; g < 7; g++) { const i = g * 9, lat = -26; put(box(11, 4.4, 18.1), i, lat, 2, 0xd9dbd8); put(box(11.6, 3, 18.1), i, lat, 5.7, 0x16222b, 0, gloss); put(box(12.6, .35, 18.1), i, lat + .4, 7.3, 0xf2f2ee); for (const q of [-2, 2]) put(box(.1, 3, 6.6), i + q, lat + 5.52, 1.6, g % 2 ? 0x3a3e42 : 0xb8251e); put(box(5, .1, 18.1), i, -17.5, -.1, 0x8d8f91); }
  const crowd = canvas(512, 256, g => { g.fillStyle = '#5b6066'; g.fillRect(0, 0, 512, 256); const r = rng(8), cs = ['#c9201a', '#f2f2ee', '#f3c417', '#17508f', '#20242a', '#e8e2d2', '#4d7a3a']; for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) { if (r() < .16) continue; const X = x * 8 + r() * 3; g.fillStyle = cs[r() * 7 | 0]; g.fillRect(X, y * 16 + 7, 6, 9); g.fillStyle = ['#e6b893', '#c98f66', '#8a5a3c'][r() * 3 | 0]; g.fillRect(X + 1, y * 16 + 2, 4, 5); } }), cm = new THREE.MeshStandardMaterial({ map: crowd, roughness: 1, side: THREE.DoubleSide }); cm.userData.patched = true;
  for (let g = -4; g < 6; g++) { const i = mod(g * 11 - 6, N), pl = new THREE.Mesh(new THREE.PlaneGeometry(21.4, 13), cm), p = P(i, 23, 5.4); pl.position.set(...p); pl.rotation.order = 'YXZ'; pl.rotation.y = Math.atan2(T.tx[i], T.tz[i]) - Math.PI / 2; pl.rotation.x = -1.0; pl.receiveShadow = true; scene.add(pl); put(box(.4, 1.8, 21.8), i, 17.3, 1.2, 0xe8e8e4); put(box(13.5, .3, 21.8), i, 23.5, 13.2, 0xb8251e); put(box(.4, 14, 21.8), i, 29.4, 6, 0xc9ccca); for (const q of [-5, 5]) put(box(.25, 11, .25), i + q, 18.2, 7.5, 0x3a3e42); }
  const pr = new THREE.Mesh(props.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 })); pr.castShadow = pr.receiveShadow = true; scene.add(pr);
  const gl = new THREE.Mesh(gloss.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .07, metalness: .7 })); gl.castShadow = true; scene.add(gl);
  scene.traverse(m => m.isMesh && m.material.isMeshStandardMaterial && patch(m.material));
  // Wetterstimmung: Himmel, Licht, Nebel, Umgebungsspiegelung
  const LOOK = { dry: { ov: 0, sun: 3.7, sc: 0xffe3bd, hemi: .65, hc: 0xbfd6ea, hg: 0x4c5a36, fog: 0xb4c5cc, near: 350, far: 2600, env: .6, exp: .82, cloud: .62 }, rain: { ov: 1, oc: [.36, .41, .47], sun: .6, sc: 0xcfdbe6, hemi: 2.5, hc: 0xb4c2cf, hg: 0x545c48, fog: 0x808b95, near: 60, far: 900, env: 1.7, exp: .95 }, snow: { ov: 1, oc: [.5, .55, .62], sun: 1.3, sc: 0xe8eefc, hemi: 1.5, hc: 0xd6e0ec, hg: 0x9aa4b0, fog: 0xa7b1bc, near: 60, far: 850, env: 1.15, exp: .72 } }, envs = {};
  // „Ultra“ bei Sonne: tieferes, wärmeres Licht mit dunkleren Schatten
  LOOK.dryUltra = { ...LOOK.dry, sun: 5.2, sc: 0xffd9a8, hemi: .62, env: .6, fog: 0xaec2cf, exp: .84 }; let fine = false, now = 'dry';
  const setWeather = type => { now = type; const l = LOOK[type === 'dry' && fine ? 'dryUltra' : type], u = skyM.uniforms; u.ov.value = l.ov; if (l.oc) u.oc.value.setRGB(...l.oc); sun.intensity = l.sun; sun.color.set(l.sc); hemi.intensity = l.hemi; hemi.color.set(l.hc); hemi.groundColor.set(l.hg); scene.fog.color.set(l.fog); scene.fog.near = l.near; scene.fog.far = l.far; renderer.toneMappingExposure = l.exp;
    scene.environment = envs[type] ??= pm.fromScene(es, 0, 1, 5000).texture; scene.environmentIntensity = l.env; U.uCloud.value = l.cloud ?? 0; U.uWet.value = type === 'rain' ? 1 : 0; U.uRain.value = type === 'rain' ? 1 : 0; U.uSnow.value = type === 'snow' ? 1 : 0; };
  U.uSunV.value.copy(SUN);
  // Pflanzen um den Betrachter nachführen; Umkreis und Dichte je Grafikstufe
  const plants = (eye, s, q, all) => { trees.update(eye, [0, 55, 80, 95][q]); lawn.update(eye, s, [0, .45, 1, 1][q], U.uSnow.value > 0, all); };
  // Grafikstufe: feinere und zusätzlich weite Schatten nur in „Ultra“
  const tier = q => { fine = q > 2; setWeather(now); const s = q > 2 ? 3072 : 2048; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; } wide.visible = q > 2; wide.at = null; if (q < 3) { wide.shadow.map?.dispose(); wide.shadow.map = null; } U.uFine.value = q > 2 ? 1 : 0; };
  const farShadow = (p, hide) => { if (!wide.visible || (wide.at && wide.at.distanceToSquared(p) < 3e4)) return; (wide.at ??= new THREE.Vector3()).copy(p); wide.target.position.copy(p); wide.position.copy(p).addScaledVector(SUN, 850);
    // Eigener Durchgang ohne Autos, nur alle 170 m: feste Dinge brauchen keine neuen Schatten je Bild
    const m = renderer.shadowMap, old = renderer.getRenderTarget(), n = m.needsUpdate; hide(true); sun.shadow.autoUpdate = false; wide.shadow.needsUpdate = m.needsUpdate = true; renderer.setRenderTarget(probe); renderer.render(scene, probeCam); renderer.setRenderTarget(old); hide(false); sun.shadow.autoUpdate = true; m.needsUpdate = n; };
  const probe = new THREE.WebGLRenderTarget(1, 1), probeCam = new THREE.PerspectiveCamera(1, 1, .01, .02); probeCam.position.set(0, 3000, 0); probeCam.lookAt(0, 4000, 1); probeCam.layers.enable(1); probeCam.updateMatrixWorld();
  const photo = { road: road.material, ground: [...verges, terr.material], trunk: trees.trunk };
  return { sky, sun, lights, setWeather, plants, tier, farShadow, photo, nearTrees: on => { U.uNear.value = on ? trees.lim : 0; } };
}

// Reifenspuren (Ringpuffer) und Qualm
export class Effects {
  constructor(scene) {
    const n = this.n = 6000; this.i = 0; const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 12); this.a = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(this.a, 1)); const idx = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float alpha;varying float a;void main(){a=alpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.02,.02,.022,a);}' })); m.frustumCulled = false; m.layers.set(1); scene.add(m);
    const k = this.k = 700; this.j = 0; this.sp = new Float32Array(k * 3); this.sd = new Float32Array(k * 3); this.sv = Array.from({ length: k }, () => [0, 0, 0]); const q = this.q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); q.setAttribute('d', new THREE.BufferAttribute(this.sd, 3));
    const s = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec3 d;varying vec2 v;varying float sd;void main(){sd=float(gl_VertexID)*1.37;v=d.yz;vec4 p=modelViewMatrix*vec4(position,1.);v.x*=smoothstep(2.,8.,-p.z);gl_Position=projectionMatrix*p;gl_PointSize=d.x*700./max(1.,-p.z);}', fragmentShader: 'varying vec2 v;varying float sd;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){if(v.x<=0.)discard;vec2 q=gl_PointCoord-.5;float a=sd*2.,r=length(q)*2.;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;float m=n(q*5.+sd)*.6+n(q*11.+sd)*.4;vec3 c=mix(vec3(.7,.73,.76),vec3(.15,.11,.04),v.y)*(1.12-.42*gl_PointCoord.y)*(.8+.35*m);gl_FragColor=vec4(c,v.x*smoothstep(1.,.15,r+(m-.5)*.7)*(.35+.85*m)*step(r,1.));}' })); s.frustumCulled = false; scene.add(s);
  }
  mark(last, x, y, z, nx, nz, a, min = .12) {
    const L = [x + nx * .14, y, z + nz * .14, x - nx * .14, y, z - nz * .14];
    if (last && (last[0] - L[0]) ** 2 + (last[2] - L[2]) ** 2 < 9) { if ((last[0] - L[0]) ** 2 + (last[2] - L[2]) ** 2 < min) return last; const i = this.i++ % this.n; this.p.set([...last.slice(0, 6), ...L], i * 12); this.a.set([last[6], last[6], a, a], i * 4); this.g.attributes.position.needsUpdate = this.g.attributes.alpha.needsUpdate = true; }
    L.push(a); return L;
  }
  puff(x, y, z, vx, vz, a, dirt, size = .7) { const i = this.j++ % this.k; this.sp.set([x, y, z], i * 3); this.sd.set([size, a, dirt], i * 3); this.sv[i] = [vx, .8 + Math.random(), vz]; }
  update(dt) { for (let i = 0; i < this.k; i++) if (this.sd[i * 3 + 1] > 0) { const v = this.sv[i]; for (let c = 0; c < 3; c++) this.sp[i * 3 + c] += v[c] * dt; this.sd[i * 3] += dt * 2.6; this.sd[i * 3 + 1] -= dt * .35; } this.q.attributes.position.needsUpdate = this.q.attributes.d.needsUpdate = true; }
  clear() { this.a.fill(0); this.sd.fill(0); this.g.attributes.alpha.needsUpdate = true; }
}
