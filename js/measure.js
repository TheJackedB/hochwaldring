// Misst ein Auto in der echten Fahrphysik: für die Wertetabelle (tools/carstats.mjs) und für Upgrades im Menü.
import { Car } from './physics.js';
const dt = 1 / 120;
export function measure(S) {
  const mk = v => { const c = new Car({ spec: S }); c.use(S); c.place(0, 0, 0, v); return c; }, o = {};
  { const c = mk(0); let t = 0; while (t < 45) { c.step(dt, { throttle: 1, brake: 0, steer: 0 }); t += dt; if (!o.t100 && c.u > 27.778) o.t100 = t; if (!o.t200 && c.u > 55.556) o.t200 = t; } o.vmax = c.u * 3.6; }
  { const c = mk(55.556); while (c.u > .3) c.step(dt, { throttle: 0, brake: 1, steer: 0, hold: true }); o.brake = c.z; }
  for (const [k, v] of [['g100', 27.778], ['g200', 55.556]]) { let best = 0; for (let st = .02; st < .3; st += .01) { const c = mk(v); let m = 0; for (let i = 0; i < 480; i++) { c.step(dt, { throttle: Math.max(0, Math.min(1, (v - c.u) * .5)), brake: 0, steer: st * Math.min(1, i / 60) }); if (i > 300) m += Math.abs(c.u * c.r) / 179 / 9.81; } if (c.u > v * .9) best = Math.max(best, m); } o[k] = best; }
  { const c = mk(25); let t = 0; while (t < 2 && Math.abs(c.r) < .55) { c.step(dt, { throttle: .3, brake: 0, steer: Math.min(.09, t * .9) }); t += dt; } o.turn = t; } // Einlenken: Zeit bis zur vollen Drehung
  o.ps = Math.round(Math.max(...S.torque.map(([r, t]) => r * t)) * Math.PI / 30 / 735.5 / 5) * 5; o.nm = Math.round(Math.max(...S.torque.map(e => e[1]))); o.kg = S.m;
  for (const [k, n] of [['t100', 1], ['t200', 1], ['vmax', 0], ['brake', 0], ['g100', 2], ['g200', 2], ['turn', 2]]) o[k] = +o[k].toFixed(n); return o;
}
