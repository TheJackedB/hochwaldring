// Landschaft, Strecke, Himmel und Bauten. Alles prozedural, keine externen Dateien.
import * as THREE from '../vendor/three.module.js';
const mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1, y * 2.1) * .27 + noise(x * 4.3, y * 4.3) * .15;
function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
const grain = (base, spread, n) => canvas(256, 256, (g, w) => { g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, w, w); const r = rng(4); for (let i = 0; i < n; i++) { const d = (r() - .5) * spread; g.fillStyle = `rgba(${base.map(v => v + d | 0)},.55)`; const s = 1 + r() * 2.5; g.fillRect(r() * w, r() * w, s, s); } });
export const SUN = new THREE.Vector3(-.6, .5, .62).normalize();

// Sammelt viele kleine Körper in einem einzigen Netz mit Vertexfarben
class Batch {
  p = []; n = []; c = [];
  add(g, m, color) { g = g.index ? g.toNonIndexed() : g; const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), col = new THREE.Color(color), P = g.attributes.position, Q = g.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
export function buildWorld(scene, renderer, T) {
  const { N, half } = T, R = rng(11);
  const P = (i, lat, dy = 0) => [T.x[i] + T.tz[i] * lat, T.y[i] + dy, T.z[i] - T.tx[i] * lat];
  // Himmel
  const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.72,.80,.84),vec3(.10,.29,.58),pow(y,.52));float s=max(dot(v,sun),0.);c+=vec3(1.,.72,.42)*(pow(s,6.)*.22+pow(s,60.)*.35)+vec3(1.,.93,.8)*smoothstep(.9997,.9999,s)*12.;
    if(v.y>.015){vec2 p=v.xz/(v.y+.12)*1.5;float k=smoothstep(.5,.78,fb(p+4.))*smoothstep(.015,.2,v.y);float l=fb(p+4.+sun.xz*.18);c=mix(c,mix(vec3(1.05,1.,.95),vec3(.62,.68,.76),smoothstep(.4,.8,l)),k*.85);}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3500, 32, 20), skyM); sky.renderOrder = -1; sky.frustumCulled = false;
  const es = new THREE.Scene(); es.add(sky); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0, 1, 5000).texture; scene.environmentIntensity = .55; scene.add(sky);
  scene.fog = new THREE.Fog(0xb4c5cc, 350, 2600);
  const sun = new THREE.DirectionalLight(0xffe3bd, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xbfd6ea, 0x4c5a36, .7));

  // Bänder entlang der Strecke
  const ribbon = (cols, colorF, mat, uvw = 6) => {
    const w = cols.length, pos = [], uv = [], col = [], idx = [];
    for (let i = 0; i <= N; i++) { const q = i % N; cols.forEach((c, j) => { const [lat, dy] = c(q); pos.push(...P(q, lat, dy)); uv.push(lat / uvw, i * T.ds / uvw); if (colorF) col.push(...colorF(q, j, lat)); }); }
    for (let i = 0; i < N; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + w; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (colorF) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
  };
  const S = o => new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, side: THREE.DoubleSide, ...o });
  const lats = Array.from({ length: 17 }, (_, j) => half - j * half / 8);
  ribbon(lats.map(l => () => [l, 0]), (i, j, lat) => { const d = lat - T.line[i], rub = Math.exp(-(d * d) / 3.2) * .32, v = .93 - rub + (noise(i * .05, lat) - .5) * .1 - (i % 9 === 0 ? .16 : 0) - (hash(Math.floor(i / 14), 3) > .72 ? .1 : 0); return [v, v, v * 1.015]; }, S({ map: grain([92, 93, 97], 60, 26000), vertexColors: true, roughness: .82 }));
  for (const s of [1, -1]) ribbon([() => [s * (half - .1), .012], () => [s * (half - .28), .012]], null, S({ color: 0xe9e9e4, roughness: .7 }));
  // Curbs nur an Kurven
  const kerb = (s) => { const pos = [], col = [], idx = []; for (let i = 0; i < N; i++) { let m = 0; for (let j = -12; j <= 12; j += 3) m = Math.max(m, Math.abs(T.k[mod(i + j, N)])); if (m < .007) continue; const n = (i + 1) % N, c = Math.floor(i / 1) % 2 ? [.72, .035, .03] : [.86, .86, .83], b = pos.length / 3; for (const q of [i, n]) for (const [l, y] of [[half - .02, .015], [half + .55, .075], [half + 1.1, .03]]) { pos.push(...P(q, s * l, y)); col.push(...c); } for (const a of [0, 1]) idx.push(b + a, b + a + 3, b + a + 1, b + a + 3, b + a + 4, b + a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, S({ vertexColors: true, roughness: .6 })); m.receiveShadow = true; scene.add(m); }; kerb(1); kerb(-1);
  const grassT = grain([96, 118, 58], 70, 30000), gCol = (x, z, i = 0) => { const v = .72 + fbm(x * .02, z * .02) * .5, mow = Math.floor(i / 5) % 2 * .05; return [v * 1.02 + mow, v + mow, v * .86 + mow]; };
  for (const [s, W] of [[1, T.wallL], [-1, T.wallR]]) {
    ribbon([i => [s * half, -.02], i => [s * (half + W[i]) / 2, -.03], i => [s * (W[i] + .6), 0], i => [s * (W[i] + .7), -3]], (i, j, lat) => { const p = P(i, lat); return gCol(p[0], p[2], i); }, S({ map: grassT, vertexColors: true }));
    // Leitplanke: drei Holme als Relief
    const prof = [[0, .28], [.07, .36], [.07, .5], [0, .58], [0, .62], [.07, .7], [.07, .86], [0, .94], [-.12, .94]];
    ribbon(prof.map(([o, y]) => i => [s * (W[i] + .1 - o), y]), (i, j) => { const red = Math.floor(i / 12) % 8 === 0; return red ? [.75, .06, .05] : [.78, .8, .82]; }, S({ vertexColors: true, roughness: .42, metalness: .35 }));
  }
  const props = new Batch(), mat4 = new THREE.Matrix4(), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const put = (g, i, lat, y, color, ry = 0) => { const [x, h, z] = P(mod(i, N), lat); mat4.makeRotationY(Math.atan2(T.tx[mod(i, N)], T.tz[mod(i, N)]) + ry).setPosition(x, h + y, z); props.add(g, mat4, color); };
  const post = box(.1, 1, .14); for (let i = 0; i < N; i += 2) { put(post, i, T.wallL[i] + .3, .45, 0x777a7c); put(post, i, -T.wallR[i] - .3, .45, 0x777a7c); }

  // Gelände
  const CX = 95, CZ = 620, SZ = 4300, SEG = 320, near = []; for (let i = 0; i < N; i += 6) near.push(i);
  const land = (x, z) => { let bd = 1e12, bi = 0, sw = 0, sh = 0; for (const i of near) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } const w = 1 / (d + 200) ** 2; sw += w; sh += w * T.y[i]; } const d = Math.sqrt(bd), base = sh / sw, hill = (fbm(x * .0035 + 9, z * .0035) - .4) * 130 * ss(70, 800, d) + (fbm(x * .02, z * .02) - .4) * 7 + ss(500, 1500, d) * 70; return [(T.y[bi] - 1) * (1 - ss(34, 85, d)) + (base + hill) * ss(34, 85, d), d]; };
  const tg = new THREE.PlaneGeometry(SZ, SZ, SEG, SEG).rotateX(-Math.PI / 2).translate(CX, 0, CZ), tp = tg.attributes.position, tc = []; const H = new Float32Array(tp.count);
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i), [h] = land(x, z); tp.setY(i, h); H[i] = h; tc.push(...gCol(x, z)); tg.attributes.uv.setXY(i, x / 6, z / 6); }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tg.computeVertexNormals(); const terr = new THREE.Mesh(tg, S({ map: grassT, vertexColors: true, side: THREE.FrontSide })); terr.receiveShadow = true; scene.add(terr);

  // Bäume, in Kacheln für die Sichtprüfung
  const treeGeo = kind => { const b = new Batch(), m = new THREE.Matrix4(); const cone = (r, h, y, c) => { const g = new THREE.ConeGeometry(r, h, 8, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const k = .82 + hash(i, h) * .36; p.setXYZ(i, p.getX(i) * k, p.getY(i) - hash(h, i) * .4, p.getZ(i) * k); } g.computeVertexNormals(); b.add(g, m.makeTranslation(0, y, 0), c); };
    b.add(new THREE.CylinderGeometry(.16, .26, 2.4, 6, 1, true), m.makeTranslation(0, 1.2, 0), 0x4a3727);
    if (kind) { cone(2.5, 4.2, 3.6, 0x2b4a2a); cone(2.05, 3.8, 5.8, 0x33562f); cone(1.45, 3.4, 7.9, 0x3b6034); cone(.85, 2.8, 9.8, 0x447038); }
    else for (const [x, y, z, r, c] of [[0, 4.6, 0, 2.5, 0x5f7f33], [1.3, 3.9, .8, 1.7, 0x54742e], [-1.2, 4.1, -.7, 1.8, 0x6d8b38], [.2, 6.2, -.3, 1.7, 0x78963f]]) { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .86 + noise(p.getX(i) * 2 + 20, p.getY(i) * 2 + p.getZ(i) + 20) * .32; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .92, p.getZ(i) * k); } g.computeVertexNormals(); b.add(g, m.makeTranslation(x, y, z), c); }
    return b.geo(); };
  const tiles = {}; let tries = 0, count = 0;
  while (count < 6500 && tries++ < 60000) { const x = CX + (R() - .5) * 2900, z = CZ + (R() - .5) * 2300, f = fbm(x * .006 + 3, z * .006),  _ = 0; if (f < .42 && R() > .06) continue; const [h, d] = land(x, z); if (d < 27 || (d > 260 && R() > .55)) continue; if (Math.abs(z) < 75 && x > -230 && x < 360) continue; const k = fbm(x * .004 + 40, z * .004) + R() * .25 > .5 ? 1 : 0, key = Math.floor(x / 260) + ',' + Math.floor(z / 260) + ',' + k; (tiles[key] ??= []).push([x, h - .3, z]); count++; }
  // Waldkante dicht an der Leitplanke: nahe Objekte machen das Tempo sichtbar
  for (let i = 0; i < N; i += 2) for (const s of [1, -1]) { if (fbm(i * .011 + s * 7, 5) < .36 || i < 200 || i > N - 150 || R() > .62) continue; const lat = s * ((s > 0 ? T.wallL : T.wallR)[i] + 4 + R() ** 1.6 * 24), [x, , z] = P(i, lat), [h, d] = land(x, z); if (d < T.half + 7) continue; const k = R() > .4 ? 1 : 0; (tiles[Math.floor(x / 260) + ',' + Math.floor(z / 260) + ',' + k] ??= []).push([x, h - .3, z]); }
  const tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), geos = [treeGeo(0), treeGeo(1)], o = new THREE.Object3D(), tint = new THREE.Color();
  for (const key in tiles) { const l = tiles[key], im = new THREE.InstancedMesh(geos[+key.at(-1)], tm, l.length); l.forEach((p, i) => { o.position.set(...p); o.rotation.y = R() * 6.3; const s = .8 + R() * .75; o.scale.set(s, s * (.9 + R() * .35), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, tint.setHSL(.1 + R() * .06, .25, .78 + R() * .2)); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }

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
  for (let g = -5; g < 7; g++) { const i = g * 9, lat = -26; put(box(11, 4.4, 18.1), i, lat, 2, 0xd9dbd8); put(box(11.6, 3, 18.1), i, lat, 5.7, 0x2b3a44); put(box(12.6, .35, 18.1), i, lat + .4, 7.3, 0xf2f2ee); for (const q of [-2, 2]) put(box(.1, 3, 6.6), i + q, lat + 5.52, 1.6, g % 2 ? 0x3a3e42 : 0xb8251e); put(box(5, .1, 18.1), i, -17.5, -.1, 0x8d8f91); }
  const crowd = canvas(512, 256, g => { g.fillStyle = '#5b6066'; g.fillRect(0, 0, 512, 256); const r = rng(8), cs = ['#c9201a', '#f2f2ee', '#f3c417', '#17508f', '#20242a', '#e8e2d2', '#4d7a3a']; for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) { if (r() < .16) continue; const X = x * 8 + r() * 3; g.fillStyle = cs[r() * 7 | 0]; g.fillRect(X, y * 16 + 7, 6, 9); g.fillStyle = ['#e6b893', '#c98f66', '#8a5a3c'][r() * 3 | 0]; g.fillRect(X + 1, y * 16 + 2, 4, 5); } }), cm = new THREE.MeshStandardMaterial({ map: crowd, roughness: 1, side: THREE.DoubleSide });
  for (let g = -4; g < 6; g++) { const i = mod(g * 11 - 6, N), pl = new THREE.Mesh(new THREE.PlaneGeometry(21.4, 13), cm), p = P(i, 23, 5.4); pl.position.set(...p); pl.rotation.order = 'YXZ'; pl.rotation.y = Math.atan2(T.tx[i], T.tz[i]) - Math.PI / 2; pl.rotation.x = -1.0; pl.receiveShadow = true; scene.add(pl); put(box(.4, 1.8, 21.8), i, 17.3, 1.2, 0xe8e8e4); put(box(13.5, .3, 21.8), i, 23.5, 13.2, 0xb8251e); put(box(.4, 14, 21.8), i, 29.4, 6, 0xc9ccca); for (const q of [-5, 5]) put(box(.25, 11, .25), i + q, 18.2, 7.5, 0x3a3e42); }
  const pr = new THREE.Mesh(props.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 })); pr.castShadow = pr.receiveShadow = true; scene.add(pr);
  return { sky, sun, lights };
}

// Reifenspuren (Ringpuffer) und Qualm
export class Effects {
  constructor(scene) {
    const n = this.n = 3000; this.i = 0; const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 12); this.a = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(this.a, 1)); const idx = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float alpha;varying float a;void main(){a=alpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.02,.02,.022,a);}' })); m.frustumCulled = false; scene.add(m);
    const k = this.k = 260; this.j = 0; this.sp = new Float32Array(k * 3); this.sd = new Float32Array(k * 3); this.sv = Array.from({ length: k }, () => [0, 0, 0]); const q = this.q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); q.setAttribute('d', new THREE.BufferAttribute(this.sd, 3));
    const s = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec3 d;varying vec2 v;void main(){v=d.yz;vec4 p=modelViewMatrix*vec4(position,1.);v.x*=smoothstep(2.,8.,-p.z);gl_Position=projectionMatrix*p;gl_PointSize=d.x*700./max(1.,-p.z);}', fragmentShader: 'varying vec2 v;void main(){float r=length(gl_PointCoord-.5)*2.;if(v.x<=0.)discard;vec3 c=mix(vec3(.7,.73,.76),vec3(.15,.11,.04),v.y);gl_FragColor=vec4(c,v.x*pow(max(0.,1.-r*r),2.)*.8);}' })); s.frustumCulled = false; scene.add(s);
  }
  mark(last, x, y, z, nx, nz, a) {
    const L = [x + nx * .14, y, z + nz * .14, x - nx * .14, y, z - nz * .14];
    if (last && (last[0] - L[0]) ** 2 + (last[2] - L[2]) ** 2 < 9) { if ((last[0] - L[0]) ** 2 + (last[2] - L[2]) ** 2 < .12) return last; const i = this.i++ % this.n; this.p.set([...last.slice(0, 6), ...L], i * 12); this.a.set([last[6], last[6], a, a], i * 4); this.g.attributes.position.needsUpdate = this.g.attributes.alpha.needsUpdate = true; }
    L.push(a); return L;
  }
  puff(x, y, z, vx, vz, a, dirt) { const i = this.j++ % this.k; this.sp.set([x, y, z], i * 3); this.sd.set([.7, a, dirt], i * 3); this.sv[i] = [vx, .8 + Math.random(), vz]; }
  update(dt) { for (let i = 0; i < this.k; i++) if (this.sd[i * 3 + 1] > 0) { const v = this.sv[i]; for (let c = 0; c < 3; c++) this.sp[i * 3 + c] += v[c] * dt; this.sd[i * 3] += dt * 2.6; this.sd[i * 3 + 1] -= dt * .35; } this.q.attributes.position.needsUpdate = this.q.attributes.d.needsUpdate = true; }
  clear() { this.a.fill(0); this.sd.fill(0); this.g.attributes.alpha.needsUpdate = true; }
}
