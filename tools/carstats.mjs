// Misst jedes Auto in der echten Fahrphysik: node tools/carstats.mjs [--check]
import fs from 'node:fs'; import { Car, applyTrack } from '../js/physics.js'; import { CARS } from '../js/cars.js'; import { buildTrack, speedProfile } from '../js/track.js'; import { Driver } from '../js/ai.js';
const T = buildTrack(), dt = 1 / 120;
// Runde allein auf der Strecke, der Fahrer nutzt das Tempoprofil des jeweiligen Autos
export function lap(def, pace = 1, laps = 2) { const c = new Car({ spec: def.spec }); c.use(def.spec); c.pace = speedProfile(T, 1, def.spec); const a = T.at(-10); c.place(a.x, a.z, a.yaw); c.q = T.query(c.x, c.z); let prog = -10, t = 0, off = 0; const me = { car: c, prog }, d = new Driver(c, T, pace, 0), out = [];
  while (t < 400 && out.length <= laps) { t += dt; const i = d.control(dt, me, []); c.step(dt, i); const s = c.q.s; c.q = applyTrack(c, T, dt, { type: 'dry', level: 0 }); let e = c.q.s - s; if (e < -T.L / 2) e += T.L; if (e > T.L / 2) e -= T.L; me.prog = prog += e; if (c.off > 2) off += dt; if (prog > out.length * T.L) out.push(t); } return { t: out[laps] - out[laps - 1], off }; }
export function measure(def) {
  const S = def.spec, mk = v => { const c = new Car({ spec: S }); c.use(S); c.place(0, 0, 0, v); return c; }, o = {};
  { const c = mk(0); let t = 0; while (t < 45) { c.step(dt, { throttle: 1, brake: 0, steer: 0 }); t += dt; if (!o.t100 && c.u > 27.778) o.t100 = t; if (!o.t200 && c.u > 55.556) o.t200 = t; } o.vmax = c.u * 3.6; }
  { const c = mk(55.556); while (c.u > .3) c.step(dt, { throttle: 0, brake: 1, steer: 0, hold: true }); o.brake = c.z; }
  for (const [k, v] of [['g100', 27.778], ['g200', 55.556]]) { let best = 0; for (let st = .02; st < .3; st += .01) { const c = mk(v); let m = 0; for (let i = 0; i < 480; i++) { c.step(dt, { throttle: Math.max(0, Math.min(1, (v - c.u) * .5)), brake: 0, steer: st * Math.min(1, i / 60) }); if (i > 300) m += Math.abs(c.u * c.r) / 179 / 9.81; } if (c.u > v * .9) best = Math.max(best, m); } o[k] = best; }
  { const c = mk(25); let t = 0; while (t < 2 && Math.abs(c.r) < .55) { c.step(dt, { throttle: .3, brake: 0, steer: Math.min(.09, t * .9) }); t += dt; } o.turn = t; } // Einlenken: Zeit bis zur vollen Drehung
  o.ps = Math.round(Math.max(...S.torque.map(([r, t]) => r * t)) * Math.PI / 30 / 735.5 / 5) * 5; o.nm = Math.max(...S.torque.map(e => e[1])); o.kg = S.m; o.lap = lap(def).t;
  for (const [k, n] of [['t100', 1], ['t200', 1], ['vmax', 0], ['brake', 0], ['g100', 2], ['g200', 2], ['turn', 2], ['lap', 1]]) o[k] = +o[k].toFixed(n); return o;
}
if (import.meta.url.endsWith(process.argv[1]?.split('/').pop())) {
  const all = Object.fromEntries(CARS.map(d => [d.id, measure(d)])); console.table(all);
  if (process.argv[2] === '--risk') { for (const d of CARS) console.log(d.id, ...[.98, 1.02, 1.04].map(p => { const r = lap(d, p); return `${p}: ${r.t?.toFixed(1)} s, neben der Strecke ${r.off.toFixed(1)}`; })); process.exit(); }
  const f = new URL('../js/carstats.js', import.meta.url), text = '// Erzeugt von tools/carstats.mjs, nicht von Hand ändern\nexport const STATS = ' + JSON.stringify(all, null, 1).replace(/\n {2}/g, ' ').replace(/\n }/g, ' }') + ';\n';
  if (process.argv[2] === '--check') { const same = fs.readFileSync(f, 'utf8') === text, l = Object.values(all).map(s => s.lap), d = Math.max(...l) - Math.min(...l); console.log((same ? 'ok   ' : 'FAIL ') + 'Autowerte passen zur Fahrphysik'); console.log((d < 1.5 ? 'ok   ' : 'FAIL ') + `Rundenzeiten der fünf Autos liegen ${d.toFixed(1)} s auseinander`); process.exit(same && d < 1.5 ? 0 : 1); }
  fs.writeFileSync(f, text);
}
