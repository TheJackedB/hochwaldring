// Navi: Karte in Fahrtrichtung mit nächster Kurve, farbige Ideallinie auf der Straße und Sprachansage.
import * as THREE from '../vendor/three.module.js';
const mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// Kurven der Strecke: zusammenhängende Krümmung in eine Richtung mit mindestens 14 Grad. dir 1 = links, -1 = rechts
export function findCorners(T) {
  const out = [], bend = i => { const v = T.k[mod(i, T.N)]; return Math.abs(v) > 1 / (T.bank ? 400 : 260) ? Math.sign(v) : 0; }; let start = 0; while (bend(start) && start < T.N) start++;
  let c = null; const close = () => { if (c) { const a = Math.abs(c.ang) * 180 / Math.PI; if (a > 14) out.push({ s0: mod(c.a, T.N) * T.ds, len: (c.b - c.a) * T.ds, dir: c.dir, deg: Math.round(a), r: 1 / c.k }); c = null; } };
  for (let i = start; i <= start + T.N; i++) { const d = bend(i); if (c && (d === -c.dir || (!d && (i - c.b) * T.ds > 22))) close(); if (!d) continue; c ??= { a: i, dir: d, ang: 0, k: 0 }; c.b = i; const v = T.k[mod(i, T.N)]; c.ang += v * T.ds; c.k = Math.max(c.k, Math.abs(v)); } close();
  for (const o of out) o.name = T.bank ? 'Steilkurve' : (o.deg > 140 ? 'Kehre' : o.r < 60 ? 'scharf' : o.r < 120 ? '' : 'leicht'); return out.sort((a, b) => a.s0 - b.s0);
}
const LEN = 70, STEP = 4;
export class Navi {
  constructor(scene, T) {
    this.T = T; this.corners = findCorners(T); this.said = null; this.sayT = 0;
    // Ideallinie: Pfeilstücke im Voraus, Farbe je nach nötiger Bremsung
    const g = this.g = new THREE.BufferGeometry(), n = LEN; this.pos = new Float32Array(n * 18); this.col = new Float32Array(n * 24); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); const idx = []; for (let i = 0; i < n; i++) { const a = i * 6; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a + 1, a + 3, a + 4, a + 4, a + 3, a + 5); } g.setIndex(idx);
    this.line = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.line.frustumCulled = false; this.line.visible = false; this.line.layers.set(1); this.line.renderOrder = 2; scene.add(this.line);
  }
  // Nächste Kurve ab s: { c, dist, now }; now = Auto ist schon drin
  next(s) { let best = null; for (const c of this.corners) { const into = mod(s - c.s0, this.T.L); if (into < c.len * .55) return { c, dist: 0, now: true }; const d = this.T.L - into; if (!best || d < best.dist) best = { c, dist: d, now: false }; } return best; }
  // Tempo am langsamsten Punkt einer Kurve, km/h auf 5 gerundet
  speed(c, pace) { let m = 1e9; for (let d = 0; d <= c.len; d += 4) m = Math.min(m, pace[Math.floor((c.s0 + d) / this.T.ds) % this.T.N]); return Math.round(m * 3.6 * .95 / 5) * 5; }
  // Nötige Verzögerung bis zum Punkt i (in d Metern): 0 = rollen lassen, 1 = voll bremsen
  static need(v, p, d) { return v <= p ? 0 : clamp((v * v - p * p) / (2 * Math.max(d, 6)) / 11, 0, 1); }
  updateLine(car, pace, on) {
    this.line.visible = on; if (!on) return; const T = this.T, v = Math.max(car.u, 0), s0 = Math.ceil((car.q.s + 4) / STEP) * STEP; let k = 0;
    for (let n = 0; n < LEN; n++) {
      const s = s0 + n * STEP, d = s - car.q.s, a = T.at(s), b = T.at(s + 2.2), lA = T.line[a.i], lB = T.line[b.i], q = Navi.need(v, pace[a.i] * .985, d), al = .62 * clamp((d - 3) / 4, 0, 1) * clamp((LEN * STEP - d) / 70, 0, 1), P = this.pos, C = this.col, r = q < .28 ? .1 + q * 3 : 1, gr = q < .28 ? .85 : q < .7 ? .85 - (q - .28) * 1.7 : .06;
      const put = (o, m, lat, back) => { P[k * 3] = o.x + o.tz * (m + lat) - o.tx * back; P[k * 3 + 1] = o.y + .045; P[k * 3 + 2] = o.z - o.tx * (m + lat) - o.tz * back; C[k * 4] = r; C[k * 4 + 1] = gr; C[k * 4 + 2] = .06; C[k++ * 4 + 3] = al; };
      put(a, lA, .42, .55); put(a, lA, 0, 0); put(b, lB, .42, .55); put(b, lB, 0, 0); put(a, lA, -.42, .55); put(b, lB, -.42, .55);
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
  // Zeichnet auf 380 x 300: oben die Ansage, darunter die Straße in Fahrtrichtung, unten rechts die ganze Strecke
  draw(g, me, active, pace, mini) {
    const T = this.T, k = me.car, q = k.q, X = 190, Y = 262, sc = .95, sy = Math.sin(k.yaw), cy = Math.cos(k.yaw), at = (x, z) => { const dx = x - k.x, dz = z - k.z; return [X - (dx * cy - dz * sy) * sc, Y - (dx * sy + dz * cy) * sc]; };
    g.save(); g.beginPath(); g.roundRect(0, 0, 380, 300, 10); g.clip(); g.fillStyle = '#14181cf0'; g.fillRect(0, 0, 380, 300);
    const path = (from, to) => { g.beginPath(); for (let d = from; d <= to; d += 6) { const a = T.at(q.s + d); g.lineTo(...at(a.x, a.z)); } }; g.lineJoin = g.lineCap = 'round';
    path(-90, 420); g.lineWidth = 26; g.strokeStyle = '#4a535b'; g.stroke(); g.lineWidth = 19; g.strokeStyle = '#8b959d'; g.stroke();
    const v = Math.max(k.u, 0); g.lineWidth = 9; g.lineCap = 'butt'; for (let d = 0; d < 330; d += 12) { const i = T.at(q.s + d + 6).i, n = Navi.need(v, pace[i] * .985, d + 6); path(d, d + 13); g.strokeStyle = n > .7 ? '#ff4a3d' : n > .28 ? '#ffd23a' : '#4db4ff'; g.stroke(); }
    for (const o of active) if (o !== me) { const [x, y] = at(o.car.x, o.car.z); if (y < 78 || y > 300) continue; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = o.col; g.fill(); g.lineWidth = 3; g.strokeStyle = '#14181c'; g.stroke(); }
    g.beginPath(); g.moveTo(X, Y - 17); g.lineTo(X + 13, Y + 13); g.lineTo(X, Y + 6); g.lineTo(X - 13, Y + 13); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#14181c'; g.stroke();
    g.fillStyle = '#14181cd0'; g.fillRect(268, 204, 112, 96); g.drawImage(mini, 0, 0, mini.width, mini.height, 272, 211, 104, 82); { const u = 104 / 380, [px, py] = this.spot(k.x, k.z); g.beginPath(); g.arc(272 + px * u, 211 + py * u, 5, 0, 7); g.fillStyle = '#ff4a3d'; g.fill(); }
    const n = this.next(q.s), c = n.c, vt = this.speed(c, pace), hot = v * 3.6 > vt + 8 && n.dist < 140; g.fillStyle = hot ? '#a91812' : '#17508f'; g.fillRect(0, 0, 380, 76);
    // Pfeil: Stiel nach oben, dann um den Kurvenwinkel gebogen
    const turn = clamp(c.deg, 25, 165) * Math.PI / 180, S = -c.dir; g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; const R = 15, x0 = 46 - S * 9; g.beginPath(); g.moveTo(x0, 66); g.lineTo(x0, 38); const P = []; for (let a = 0; a <= 1.001; a += .1) { const w = turn * a; P.push([x0 + S * R * (1 - Math.cos(w)), 38 - R * Math.sin(w)]); } for (const p of P) g.lineTo(...p); const e = P.at(-1), dx = S * Math.sin(turn), dy = -Math.cos(turn), ex = e[0] + dx * 5, ey = e[1] + dy * 5; g.lineTo(ex, ey); g.stroke(); g.beginPath(); g.moveTo(ex + dx * 15, ey + dy * 15); g.lineTo(ex - dy * 12, ey + dx * 12); g.lineTo(ex + dy * 12, ey - dx * 12); g.closePath(); g.fill();
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.font = '800 34px Saira, Arial'; g.fillText(n.now ? 'Jetzt' : `${Math.round(n.dist / 10) * 10} m`, 96, 38); g.font = '600 20px Saira, Arial'; g.fillText(Navi.text(c), 96, 64); g.textAlign = 'right'; g.font = '800 34px Saira, Arial'; g.fillText(vt, 364, 38); g.font = '600 18px Saira, Arial'; g.fillText('km/h', 364, 63); g.restore();
  }
  static text(c) { const d = c.dir > 0 ? 'links' : 'rechts'; return c.name === 'Kehre' ? `Kehre ${d}` : c.name ? `${c.name[0].toUpperCase()}${c.name.slice(1)} ${d}` : `Kurve ${d}`; }
  // Ansage rund 3,5 Sekunden vor der Kurve, je Kurve einmal; leichte Kurven bleiben stumm
  voice(car, pace, vol, now) {
    const S = window.speechSynthesis; if (!S || car.u < 8) return; const n = this.next(car.q.s); if (n.now || n.c.name === 'leicht' || n.c === this.said || n.dist > car.u * 3.5 || now - this.sayT < 2200) return; this.said = n.c; this.sayT = now;
    this.speak(`${Navi.text(n.c)}, ${this.speed(n.c, pace)}`, vol);
  }
  speak(text, vol) {
    const S = window.speechSynthesis; if (!S) return; const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 1.25; u.volume = clamp(vol * 1.5, 0, 1); u.voice = S.getVoices().find(v => v.lang.startsWith('de')) ?? null; S.cancel(); S.speak(u);
  }
  quiet() { this.said = null; window.speechSynthesis?.cancel(); }
}
