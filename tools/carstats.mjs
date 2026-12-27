// Misst jedes Auto in der echten Fahrphysik: node tools/carstats.mjs [--check]
import fs from 'node:fs'; import { Car, applyTrack } from '../js/physics.js'; import { CARS, VARIANTS } from '../js/cars.js'; import { buildTrack, speedProfile } from '../js/track.js'; import { Driver } from '../js/ai.js'; import { measure as stats } from '../js/measure.js';
const T = buildTrack('hochwald'), dt = 1 / 120;
// Runde allein auf der Strecke, der Fahrer nutzt das Tempoprofil des jeweiligen Autos
export function lap(def, pace = 1, laps = 2) { const c = new Car({ spec: def.spec }); c.use(def.spec); c.pace = speedProfile(T, 1, def.spec); const a = T.at(-10); c.place(a.x, a.z, a.yaw); c.q = T.query(c.x, c.z); let prog = -10, t = 0, off = 0; const me = { car: c, prog }, d = new Driver(c, T, pace, 0), out = [];
  while (t < 400 && out.length <= laps) { t += dt; const i = d.control(dt, me, []); c.step(dt, i); const s = c.q.s; c.q = applyTrack(c, T, dt, { type: 'dry', level: 0 }); let e = c.q.s - s; if (e < -T.L / 2) e += T.L; if (e > T.L / 2) e -= T.L; me.prog = prog += e; if (c.off > 2) off += dt; if (prog > out.length * T.L) out.push(t); } return { t: out[laps] - out[laps - 1], off }; }
export const measure = def => ({ ...stats(def.spec), lap: +lap(def).t.toFixed(1) });
if (import.meta.url.endsWith(process.argv[1]?.split('/').pop())) {
  const all = Object.fromEntries([...CARS.map(d => [d.id, measure(d)]), ...['gelb', 'chrom'].map(v => ['lambo_' + v, measure(VARIANTS[v])])]); console.table(all);
  if (process.argv[2] === '--risk') { for (const d of CARS) console.log(d.id, ...[.98, 1.02, 1.04].map(p => { const r = lap(d, p); return `${p}: ${r.t?.toFixed(1)} s, neben der Strecke ${r.off.toFixed(1)}`; })); process.exit(); }
  const f = new URL('../js/carstats.js', import.meta.url), text = '// Erzeugt von tools/carstats.mjs, nicht von Hand ändern\nexport const STATS = ' + JSON.stringify(all, null, 1).replace(/\n {2}/g, ' ').replace(/\n }/g, ' }') + ';\n';
  if (process.argv[2] === '--check') { const same = fs.readFileSync(f, 'utf8') === text, l = CARS.filter(c => !c.secret).map(c => all[c.id].lap), d = Math.max(...l) - Math.min(...l); console.log((same ? 'ok   ' : 'FAIL ') + 'Autowerte passen zur Fahrphysik'); console.log((d < 1.5 ? 'ok   ' : 'FAIL ') + `Rundenzeiten der Autos liegen ${d.toFixed(1)} s auseinander`); const x = all.lambo, best = CARS.filter(c => c.secret).every(c => CARS.every(o => o === c || ['t100', 't200', 'brake', 'turn', 'kg', 'lap'].every(k => all[c.id][k] <= all[o.id][k]) && ['vmax', 'g100', 'g200', 'ps', 'nm'].every(k => all[c.id][k] >= all[o.id][k]))); console.log((best ? 'ok   ' : 'FAIL ') + `Der Lamborghini ist in jedem Wert der beste, Runde ${x.lap} s`); process.exit(same && best && d < 1.5 ? 0 : 1); }
  fs.writeFileSync(f, text);
}
