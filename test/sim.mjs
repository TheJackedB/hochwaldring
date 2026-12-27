// Headless-Tests: node test/sim.mjs
import { Car, SPEC, applyTrack, collide } from '../js/physics.js';
import { buildTrack, speedProfile } from '../js/track.js';
import { WEATHER, waterLevel } from '../js/weather.js';
import { Driver } from '../js/ai.js';
import { carById } from '../js/cars.js';
import fs from 'node:fs';
const t0 = performance.now(), T = buildTrack('hochwald'); let bad = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
console.log('Aufbau', (performance.now() - t0 | 0) + 'ms  L', T.L | 0, 'minR', 1 / Math.max(...T.k.map(Math.abs)) | 0, 'v', Math.min(...T.speed) * 3.6 | 0, Math.max(...T.speed) * 3.6 | 0);
let near = 1e9; for (let i = 0; i < T.N; i += 4) for (let j = i + 60; j < T.N - (i < 60 ? 60 - i : 0); j += 4) near = Math.min(near, Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j]));
ok(near > 50, 'Abstand Streckenteile ' + near.toFixed(0) + ' m');
{ const c = new Car(); let t = 0, t100, t200, dt = 1 / 120; while (t < 40) { c.step(dt, { throttle: 1, brake: 0, steer: 0 }); t += dt; if (!t100 && c.u > 27.8) t100 = t; if (!t200 && c.u > 55.6) t200 = t; }
  ok(t100 > 2.4 && t100 < 4, '0-100 ' + t100?.toFixed(2) + 's'); ok(t200 < 11, '0-200 ' + t200?.toFixed(2)); ok(c.u * 3.6 > 260 && c.u * 3.6 < 310, 'Vmax ' + (c.u * 3.6).toFixed(0));
  c.place(0, 0, 0, 55.6); t = 0; while (c.u > .3 && t < 9) { c.step(dt, { throttle: 0, brake: 1, steer: 0, hold: true }); t += dt; } ok(c.z < 135 && c.z > 70, '200-0 ' + c.z.toFixed(0) + ' m');
  for (const v of [15, 30, 50]) { c.place(0, 0, 0, v); let m = 0; for (let i = 0; i < 480; i++) { const d = v - c.u; c.step(dt, { throttle: Math.max(0, Math.min(1, d * .5)), brake: 0, steer: c.steerLimit(v) * Math.min(1, i / 60) }); if (i > 240) m += Math.abs(c.u * c.r) / 239; } ok(m > 11 && Math.abs(c.v / c.u) < .3, `Kurve ${v} m/s: ${(m / 9.81).toFixed(2)} g, beta ${(Math.atan2(c.v, c.u) * 57).toFixed(1)}`); } }
// ids: Bauart je Auto wie im Spiel, ohne Angabe fahren alle das Standardauto
function sim(paces, laps, type = 'dry', ids) {
  speedProfile(T, WEATHER[type].plan); const wx = { type, level: 0 };
  const cars = paces.map((p, i) => { const car = new Car({ grip: WEATHER[type].grip }), a = T.at(-10 - i * 9, i % 2 ? 3 : -3); if (ids) { const { spec } = carById(ids[i]); car.use(spec); car.pace = speedProfile(T, WEATHER[type].plan, spec); } car.place(a.x, a.z, a.yaw); car.q = T.query(car.x, car.z); return { car, prog: car.q.s - T.L, laps: [], last: 0, offT: 0, hits: 0, resets: 0, d: new Driver(car, T, p, i) }; });
  const dt = 1 / 120; let t = 0;
  while (t < laps * 260 && cars.some(c => c.laps.length <= laps)) { t += dt; wx.level = waterLevel(type, t);
    const inp = cars.map(c => c.d.control(dt, c, cars));
    cars.forEach((c, i) => { c.car.step(dt, inp[i]); const s = c.car.q.s; c.car.q = applyTrack(c.car, T, dt, wx); let d = c.car.q.s - s; if (d < -T.L / 2) d += T.L; if (d > T.L / 2) d -= T.L; c.prog += d; if (c.car.off > 2) c.offT += dt; if (c.d.stuck > 4) { c.resets++; c.d.stuck = -5; }
      if (c.prog > c.laps.length * T.L) { c.laps.push(t); } });
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) if (collide(cars[i].car, cars[j].car) > 2) cars[i].hits++; }
  return cars.map((c, i) => ({ pace: paces[i], laps: c.laps.map((v, i) => i ? +(v - c.laps[i - 1]).toFixed(2) : +v.toFixed(2)), off: +c.offT.toFixed(1), hits: c.hits, resets: c.resets, prog: c.prog | 0 }));
}
for (const p of [.86, .93, .98, 1.02]) { const [r] = sim([p], 2); ok(r.laps.length === 3 && r.off < 1, 'Solo ' + JSON.stringify(r)); }
const t1 = performance.now(), race = sim([1, .99, .98, .97, .96, .95].reverse(), 3); race.forEach(r => ok(r.laps.length === 4 && !r.resets, 'Rennen ' + JSON.stringify(r))); console.log('Rennen gerechnet in', performance.now() - t1 | 0, 'ms');
const FIELD = ['gt3', 'm2', 'burger', 'c63', 'm4', 'm2'];
for (const type of ['dry', 'rain', 'snow']) for (const seed of [0, 1]) sim([.88, .915, .945, .97, .99, 1.005], 2, type, FIELD.map((_, i) => FIELD[(i + seed * 2) % 6])).forEach((r, i) => ok(r.laps.length === 3 && !r.resets && r.off < 16 /* Gras ist rutschig: ein Ausritt dauert jetzt länger */, `${WEATHER[type].name} ${FIELD[(i + seed * 2) % 6]} ${JSON.stringify(r)}`));
{ let n = 0, m = 0; for (let s = 0; s < T.L; s += 3) for (let l = -6; l <= 6; l++) { m++; if (T.puddleAt(s, l, 1) > .5) n++; } ok(n / m > .25 && n / m < .42, 'Pfützenfläche ' + (n / m * 100).toFixed(0) + ' %'); }
if (process.argv[2]) { const pt = (o) => Array.from({ length: T.N }, (_, i) => `${T.x[i] + T.tz[i] * o(i)},${900 - T.z[i] + T.tx[i] * o(i)}`).join(' ');
  fs.writeFileSync(process.argv[2], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-950 -420 2100 1370"><rect x="-950" y="-420" width="2100" height="1370" fill="#fff"/><g fill="none"><polygon points="${pt(() => 0)}" stroke="#bbb" stroke-width="13"/><polygon points="${pt(i => T.wallL[i])}" stroke="#090"/><polygon points="${pt(i => -T.wallR[i])}" stroke="#00c"/><polygon points="${pt(i => T.line[i])}" stroke="red" stroke-width="2"/></g></svg>`); }
process.exit(bad ? 1 : 0);
