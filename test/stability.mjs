// Grobe Tastenfahrer-Manöver: Wie weit bricht das Heck aus? node test/stability.mjs
import { Car } from '../js/physics.js'; import { CARS } from '../js/cars.js';
const DT = 1 / 120, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const M = { // Zeit -> [Lenkung, Gas, Bremse, Räder rechts im Gras]
  'Volllenken+Vollgas': t => [1, 1, 0], 'Lupfen in Kurve': t => [1, t < 1.2 ? 1 : 0, 0], 'Bremsen in Kurve': t => [1, t < 1 ? 1 : 0, t < 1 ? 0 : 1],
  'Links-rechts-Wechsel': t => [t < .7 ? 1 : t < 1.5 ? -1 : t < 2.3 ? 1 : 0, 1, 0], 'Räder im Gras+Gas': t => [t < .5 ? 0 : t < 1.5 ? 1 : 0, 1, 0, 1], 'Rempler': t => [0, 1, 0, 0, 1],
};
let bad = 0;
for (const def of CARS) {
let worst = 0, spins = 0; const rows = {};
for (const v0 of [18, 30, 45, 60]) for (const n in M) {
  const c = new Car(); c.use(def.spec); c.place(0, 0, 0, v0); let sx = 0, thr = 0, brk = 0, b = 0;
  for (let t = 0; t < 4.5; t += DT) { const [s, g, br, gr, hit] = M[n](t), v = Math.abs(c.u), rate = s === 0 ? 5.5 : 2.8; sx += clamp(s - sx, -rate * DT, rate * DT); thr += clamp(g - thr, -9 * DT, 5 * DT); brk += clamp(br - brk, -10 * DT, 6 * DT);
    if (hit && Math.abs(t - .5) < DT / 2) { c.r += .9; c.vx += 1.5; } for (const i of [1, 3]) { c.w[i].mu = gr && t < 2 ? (c.grassMu ?? .5) : 1; }
    const beta = c.u > 6 ? Math.atan2(c.v, c.u) : 0; let st = sx * c.steerLimit(v); if (c.steerAid && Math.abs(beta) > .035) st += (beta - Math.sign(beta) * .035) * .75;
    c.step(DT, { throttle: thr, brake: brk, steer: clamp(st, -.6, .6), hold: true }); if (c.speed > 5) b = Math.max(b, Math.abs(Math.atan2(c.v, c.u)) * 57.3); }
  (rows[n] ??= {})[v0 * 3.6 + ' km/h'] = Math.round(b); worst = Math.max(worst, b); if (b > 25) spins++;
}
if (process.argv[2]) console.table(rows); console.log(spins ? 'FAIL' : 'ok  ', def.name + ': größter Schwimmwinkel', worst.toFixed(0) + '°, Dreher', spins); bad += spins;
}
process.exit(bad ? 1 : 0);
