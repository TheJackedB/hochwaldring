// Wetter: Grip, Pfützenkarte (gleiche Daten für Grafik und Physik) und Wasserstand.
const mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// plan: Grip, mit dem die KI rechnet (Reserve für Pfützen und lose Stellen)
export const WEATHER = { dry: { grip: 1, plan: 1, name: 'Sonne' }, rain: { grip: .8, plan: .69, name: 'Regen' }, snow: { grip: .55, plan: .455, name: 'Schnee' } };
export const cleanWeather = w => Object.hasOwn(WEATHER, w) ? w : 'dry';
export const COVER = .34, SOFT = .05; // größter Pfützenanteil, weicher Rand
// Pfützen wachsen in den ersten 80 Sekunden Regen
export const waterLevel = (type, clock) => type === 'rain' ? clamp(.35 + clock / 80 * .65, 0, 1) : 0;
const W = 64, H = 4096;
export function puddleMap(T) {
  const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y, wrap) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = mod(j, wrap), b = mod(j + 1, wrap); return (hash(i, a) * (1 - u) + hash(i + 1, a) * u) * (1 - v) + (hash(i, b) * (1 - u) + hash(i + 1, b) * u) * v; };
  const raw = new Float32Array(W * H), n1 = Math.round(T.L / 21), n2 = Math.round(T.L / 7), y = T.y;
  for (let j = 0; j < H; j++) { const i = Math.floor(j / H * T.N), dip = clamp((y[mod(i + 12, T.N)] - 2 * y[i] + y[mod(i - 12, T.N)]) * 2, -.12, .12); for (let k = 0; k < W; k++) { const lat = (k + .5) / W * 2 - 1; raw[j * W + k] = noise(lat * 1.7 + 9, j / H * n1, n1) * .76 + noise(lat * 4 + 30, j / H * n2, n2) * .24 + lat * lat * .1 + dip; } }
  const sorted = Float32Array.from(raw).sort(), M = sorted.length - 1, q = Array.from({ length: 1025 }, (_, i) => sorted[Math.round(i / 1024 * M)]), out = new Float32Array(W * H);
  for (let i = 0; i < raw.length; i++) { let a = 0, b = 1024; while (b - a > 1) { const m = (a + b) >> 1; q[m] <= raw[i] ? a = m : b = m; } out[i] = (a + clamp((raw[i] - q[a]) / (q[b] - q[a] || 1), 0, 1)) / 1024; } // Rang 0..1: Schwelle entspricht direkt der Fläche
  T.puddles = { W, H, data: out };
  T.puddleAt = (s, lat, level) => { if (!level || Math.abs(lat) > T.half) return 0; const x = Math.min(W - 1, Math.floor((lat / T.half + 1) / 2 * W)), j = mod(Math.floor(s / T.L * H), H); return clamp((out[j * W + x] - (1 - COVER * level)) / SOFT, 0, 1); };
}
