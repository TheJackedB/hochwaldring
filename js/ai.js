// KI-Fahrer: nutzt dieselbe Physik wie der Spieler, folgt der Ideallinie und weicht aus.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// Zehn Stufen: PACE = Anteil am Tempoprofil. Ab MIRROR fahren die Gegner mit den Fahrwerten des Spielerautos, Mogger (9) zusätzlich mit mehr Haftung, Leistung und Bremse
export const LEVELS = ['Beginner', 'Rookie', 'Amateur', 'Fahrer', 'Sportler', 'Profi', 'Experte', 'Meister', 'Legende', 'Mogger'], MOGGER = 9, MIRROR = 8, CAP = 220;
const PACE = [.62, .7, .77, .83, .88, .915, .945, .97, .99, 1];
export const paceOf = (level, i) => PACE[level] + (i - 2) * (level === MOGGER ? .004 : .009);
export const mogger = S => ({ ...S, mu: S.mu * 1.12, torque: S.torque.map(([r, t]) => [r, t * 1.15]), brake: S.brake * 1.15, cla: S.cla * 1.15 });
export class Driver {
  constructor(car, track, pace, seed = 0) { Object.assign(this, { car, track, pace, seed, off: 0, stuck: 0, lane: 0, laneT: 0, t: seed * 7 }); }
  // Wartet an der Startampel: gilt nicht als festgefahren und hält nach dem Start zunächst seine Spur
  waitOnGrid() { this.stuck = 0; this.off = 0; this.st = 0; this.lane = this.car.q.lat; this.laneT = 5; }
  // others: [{car, prog}] mit Gesamtstrecke
  control(dt, me, others) {
    const { car, track: T } = this, q = car.q, v = Math.max(car.u, 1); this.t += dt;
    const look = 5 + v * 0.36, li = Math.floor((q.s + look) / T.ds) % T.N;
    this.laneT = Math.max(0, this.laneT - dt); const keep = clamp(this.laneT / 3, 0, 1), base = T.line[li] + (this.lane - T.line[li]) * keep;
    let want = 0, cap = Infinity;
    for (const o of others) {
      if (o === me) continue;
      const gap = o.prog - me.prog; if (gap < -5.5 || gap > 34) continue;
      const olat = o.car.q.lat, mine = q.lat, close = v - o.car.u;
      if (Math.abs(gap) < 5.5) { // nebeneinander: Platz lassen
        const d = mine - olat, need = 2.7 - Math.abs(d);
        if (need > 0) want += (Math.sign(d) || 1) * need * 1.6;
      } else if (gap > 0 && close > -1 && gap < 9 + close * 1.6) {
        const target = base + this.off, d = target - olat;
        if (Math.abs(d) < 2.6) {
          const side = Math.abs(d) > 0.5 ? Math.sign(d) : (olat > 0 ? -1 : 1), room = side > 0 ? T.half - 1 - olat : T.half - 1 + olat;
          want += room > 2.4 ? side * (2.9 - Math.abs(d)) : -side * (2.9 + Math.abs(d));
          if (Math.abs(mine - olat) < 2.1) cap = Math.min(cap, o.car.u + Math.max(0, gap - 6) * 0.55);
        }
      }
    }
    this.off += clamp(clamp(want + (want ? this.off : 0), -7, 7) - this.off, -5 * dt, 5 * dt);
    const lim = T.half - 1.25, lat = clamp(base + this.off + 0.25 * Math.sin(this.t * 0.4), -lim, lim);
    const p = T.at(q.s + look, lat), dx = p.x - car.x, dz = p.z - car.z;
    const e = Math.atan2(dx, dz) - car.yaw, err = Math.atan2(Math.sin(e), Math.cos(e)), dist = Math.hypot(dx, dz);
    const curv = 2 * Math.sin(err) / dist;
    let steer = Math.atan(2.7 * curv) + curv * v * v * 0.0011 + (curv * v - car.r) * 0.06;
    const beta = Math.abs(car.u) > 4 ? Math.atan2(car.v, Math.abs(car.u)) : 0;
    if (Math.abs(beta) > 0.09) steer += beta * 0.7;
    const m = car.steerLimit(v) + 0.03 + Math.abs(beta) * 0.8; this.st = (this.st ?? 0) + clamp(clamp(steer, -m, m) - (this.st ?? 0), -3.5 * dt, 3.5 * dt);
    // Tempo: etwas vorausschauen; neben der Linie langsamer
    const at = d => (car.pace ?? T.speed)[Math.floor((q.s + d) / T.ds) % T.N];
    const edge = 1 - 0.012 * Math.min(4, Math.abs(q.lat - T.line[q.i]));
    const vt = Math.min(Math.min(at(v * 0.06), at(v * 0.18)) * this.pace * edge * (1 + 0.008 * Math.sin(this.t * 0.23 + this.seed)), cap), d = vt - v;
    let throttle = clamp(d * 0.7 + 0.35, 0, 1), brake = clamp(-d * 0.28 - 0.08, 0, 1);
    // Im Gras vom Gas und sanft zurück: dort trägt der Reifen kaum
    if (car.off >= 2) { throttle = Math.min(throttle, v > 24 ? 0 : 0.35); brake = Math.min(brake, 0.25); }
    // Festgefahren?
    this.stuck = car.speed < 2.5 ? this.stuck + dt : 0;
    return { throttle, brake, steer: this.st, hold: true };
  }
}
