// Schnellere Fassungen zweier three.js-Funktionen, die beim Aufbau der Welt sehr oft laufen. Ergebnis bitgleich zum Original,
// für Sonderfälle (Morphziele, verschachtelte Puffer) läuft weiter das Original.
import * as THREE from '../vendor/three.module.js';
const G = THREE.BufferGeometry.prototype, slowFlat = G.toNonIndexed, slowNormals = G.computeVertexNormals, plain = a => a.isBufferAttribute && !a.isInstancedBufferAttribute;
G.toNonIndexed = function () {
  const at = Object.entries(this.attributes); if (!this.index || Object.keys(this.morphAttributes).length || !at.every(([, a]) => plain(a))) return slowFlat.call(this);
  const g = new THREE.BufferGeometry(), idx = this.index.array, m = idx.length;
  for (const [k, a] of at) { const s = a.array, n = a.itemSize, o = new s.constructor(m * n); if (n === 3) for (let i = 0, q = 0; i < m; i++) { const p = idx[i] * 3; o[q++] = s[p]; o[q++] = s[p + 1]; o[q++] = s[p + 2]; } else for (let i = 0, q = 0; i < m; i++) for (let p = idx[i] * n, e = p + n; p < e;) o[q++] = s[p++]; g.setAttribute(k, new THREE.BufferAttribute(o, n, a.normalized)); }
  for (const { start, count, materialIndex } of this.groups) g.addGroup(start, count, materialIndex); return g;
};
G.computeVertexNormals = function () {
  const P = this.attributes.position, N = this.attributes.normal; if (!P || !this.index || (N && N.count !== P.count) || !plain(P) || !(P.array instanceof Float32Array) || (N && !(plain(N) && N.array instanceof Float32Array))) return slowNormals.call(this);
  const p = P.array, idx = this.index.array, n = N ? N.array.fill(0) : new Float32Array(P.count * 3);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, bx = p[b], by = p[b + 1], bz = p[b + 2], ux = p[c] - bx, uy = p[c + 1] - by, uz = p[c + 2] - bz, vx = p[a] - bx, vy = p[a + 1] - by, vz = p[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    // Eckpunkte erst lesen, dann schreiben wie im Original (zählt nur, wenn ein Dreieck eine Ecke doppelt nennt)
    const ax = n[a] + x, ay = n[a + 1] + y, az = n[a + 2] + z, qx = n[b] + x, qy = n[b + 1] + y, qz = n[b + 2] + z, cx = n[c] + x, cy = n[c + 1] + y, cz = n[c + 2] + z;
    n[a] = ax; n[a + 1] = ay; n[a + 2] = az; n[b] = qx; n[b + 1] = qy; n[b + 2] = qz; n[c] = cx; n[c + 1] = cy; n[c + 2] = cz;
  }
  for (let i = 0; i < n.length; i += 3) { const x = n[i], y = n[i + 1], z = n[i + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); n[i] = x * l; n[i + 1] = y * l; n[i + 2] = z * l; }
  if (N) N.needsUpdate = true; else this.setAttribute('normal', new THREE.BufferAttribute(n, 3));
};
