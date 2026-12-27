// Fahrphysik: 4 Räder mit kombiniertem Reifenschlupf, Lastverlagerung, Aero,
// Antriebsstrang mit Sperrdifferenzial, ABS und Traktionskontrolle.
// Achsen: vorwärts = (sin yaw, cos yaw), links = (cos yaw, -sin yaw) in der (x,z)-Ebene.
// Gier- und Lenkwinkel sind positiv nach links. Einheiten: SI.
export const G = 9.81, RHO = 1.2;
// Neben der Strecke zählt der Untergrund, nicht der Reifen: Gras hält bei jedem Auto rund 0,8, Schnee 0,65 (offroad hebt das leicht an)
export const offMu = (S, snow) => (snow ? .65 : .8) * Math.sqrt(S.offroad) / S.mu;
export const SPEC = {
  m: 1300, Iz: 1950, a: 1.40, b: 1.30, h: 0.44, half: 0.83, R: 0.33, Iw: 1.6, Ie: 0.12,
  mu: 1.62, muRear: 1.12, loadSens: 0.055, kp: 0.095, apF: 0.125, apR: 0.108, C: 1.34,
  cda: 1.2, cla: 3.1, aeroFront: 0.42, rollFront: 0.53,
  gears: [3.1, 2.3, 1.8, 1.46, 1.22, 1.03], final: 3.4, idle: 1100, redline: 8000,
  brake: 9600, bias: 0.64, len: 4.6, wid: 1.95, offroad: 1,
  torque: [[0, 250], [1000, 300], [3000, 450], [5000, 560], [6500, 575], [7500, 540], [8000, 490], [8300, 0], [20000, 0]],
};
export function engineTorque(rpm, TORQUE = SPEC.torque) {
  for (let i = 1; i < TORQUE.length; i++) if (rpm <= TORQUE[i][0]) {
    const [r0, t0] = TORQUE[i - 1], [r1, t1] = TORQUE[i];
    return t0 + (t1 - t0) * (rpm - r0) / (r1 - r0);
  }
  return 0;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const RPM = 60 / (2 * Math.PI);

export class Car {
  constructor(opts = {}) {
    this.abs = true; this.tc = true; this.esp = true; this.espOn = 0; this.auto = true; this.steerAid = true; this.grip = 1; this.spec = SPEC;
    Object.assign(this, opts);
    this.B = Math.tan(Math.PI / 2 / this.spec.C);
    this.w = [0, 1, 2, 3].map(i => ({
      x: i < 2 ? this.spec.a : -this.spec.b, y: i % 2 ? -this.spec.half : this.spec.half, // 0 VL, 1 VR, 2 HL, 3 HR
      om: 0, rot: 0, Fz: 3200, k: 0, al: 0, slip: 0, mu: 1, drag: 0.012, surf: 0,
    }));
    this.place(0, 0, 0);
  }
  // Anderes Automodell: Radstand und Kennwerte wechseln, danach place() aufrufen
  use(spec) { this.spec = spec; this.B = Math.tan(Math.PI / 2 / spec.C); this.w.forEach((w, i) => { w.x = i < 2 ? spec.a : -spec.b; w.y = i % 2 ? -spec.half : spec.half; }); }
  place(x, z, yaw, v = 0) {
    this.x = x; this.z = z; this.yaw = yaw; this.r = 0;
    this.vx = Math.sin(yaw) * v; this.vz = Math.cos(yaw) * v;
    this.u = v; this.v = 0; this.ax = 0; this.ay = 0; this.vert = 0; this.vv = null;
    this.steer = 0; this.gear = 1; this.shiftT = 0; this.shiftWait = 0; this.rpm = this.spec.idle;
    this.air = false; this.bankA = 0; this.off = 0; this.roll = this.rollV = this.pitch = this.pitchV = 0; this.gradF = this.gradL = 0; this.thr = 0; this.hit = 0;
    for (const w of this.w) { w.om = v / this.spec.R; w.slip = 0; }
    if (v > 0) while (this.gear < 6 && v / this.spec.R * this.ratio(this.gear) * RPM > 6900 * this.rl) this.gear++;
  }
  get rl() { return this.spec.redline / 8000; }
  ratio(g) { return (g < 0 ? -2.9 : this.spec.gears[g - 1]) * this.spec.final; }
  get speed() { return Math.hypot(this.vx, this.vz); }
  // Größter sinnvoller Lenkwinkel bei Tempo v: Ackermann am Griplimit plus Schräglauf
  steerLimit(v) {
    const vv = Math.max(v * v, 20), mu = this.spec.mu * this.grip;
    const grip = mu * G + mu * 0.5 * RHO * this.spec.cla * vv / this.spec.m, max = this.spec.steerAy;
    const ay = max ? Math.min(grip, max) : grip, slip = max ? 0.03 * Math.min(1, 60 / v) : 0.03;
    return clamp((this.spec.a + this.spec.b) * ay / vv + slip, max ? 0.008 : 0.04, 0.55);
  }
  shift(d) {
    let g = this.gear + d;
    if (g === 0) g = d < 0 ? -1 : 1;
    if (g < -1 || g > 6) return false;
    if ((g === -1 || (this.gear === -1 && g > 0)) && Math.abs(this.u) > 3) return false;
    if (d < 0 && g > 0 && Math.abs(this.u) / this.spec.R * this.ratio(g) * RPM > 8300 * this.rl) return false;
    this.gear = g; this.shiftT = 0.07; this.shiftWait = 0.3; return true;
  }
  // inp: {throttle 0..1, brake 0..1, steer Radwinkel rad, hand 0/1}
  step(dt, inp, n = 4) {
    let { throttle, brake } = inp;
    this.shiftWait -= dt;
    if (this.auto) {
      if (this.gear > 0 && brake > 0.3 && this.u < 0.6 && !inp.hold) { this.gear = -1; this.shiftT = 0.1; }
      else if (this.gear < 0 && throttle > 0.1 && this.u > -1.5) { this.gear = 1; this.shiftT = 0.1; }
      if (this.gear < 0) [throttle, brake] = [brake, throttle];
      else if (this.shiftWait <= 0) {
        const spin = Math.max(this.w[2].k, this.w[3].k) > 0.2;
        if (this.rpm > 7650 * this.rl && this.gear < 6 && !spin) this.shift(1);
        else if (this.gear > 1 && Math.abs(this.u) / this.spec.R * this.ratio(this.gear - 1) * RPM < 6500 * this.rl) this.shift(-1);
      }
    }
    this.thr = throttle; this.brk = brake;
    const h = dt / n;
    for (let i = 0; i < n; i++) this.sub(h, throttle, brake, inp.steer, inp.hand);
    // Aufbau: Feder-Dämpfer für Wanken (rund 1 Grad in schnellen Kurven, wie bei straffem Fahrwerk) und Nicken
    this.rollV += ((clamp(this.ay, -16, 16) * 0.0014 - this.roll) * 160 - this.rollV * 20) * dt; this.roll += this.rollV * dt;
    this.pitchV += ((-clamp(this.ax, -16, 16) * 0.0026 - this.pitch) * 160 - this.pitchV * 15) * dt; this.pitch += this.pitchV * dt;
  }
  sub(dt, throttle, brake, steer, hand) {
    const S = this.spec, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), L = S.a + S.b;
    const u = this.vx * sy + this.vz * cy, v = this.vx * cy - this.vz * sy;
    this.u = u; this.v = v; this.steer = steer;
    const sp2 = u * u + v * v, q = 0.5 * RHO * sp2, W = this.w;
    // Radlasten
    const W0 = this.air ? 0 : S.m * (G * clamp(1 + this.vert / G, 0.25, 1.9) + (this.bankA ?? 0)), down = this.air ? 0 : q * S.cla * (1 - .2 * (this.off ?? 0)); // neben der Strecke fällt auch der Abtrieb fast weg // in der Luft trägt kein Rad
    const dx = this.ax * S.m * S.h / L / 2, dy = this.ay * S.m * S.h / (2 * S.half);
    const f = W0 * S.b / L / 2 + down * S.aeroFront / 2, r = W0 * S.a / L / 2 + down * (1 - S.aeroFront) / 2;
    W[0].Fz = f - dx - dy * S.rollFront; W[1].Fz = f - dx + dy * S.rollFront;
    W[2].Fz = r + dx - dy * (1 - S.rollFront); W[3].Fz = r + dx + dy * (1 - S.rollFront);
    // Antrieb
    const ratio = this.ratio(this.gear), wAvg = (W[2].om + W[3].om) / 2;
    this.shiftT -= dt;
    let rpmW = wAvg * ratio * RPM, launch = S.idle + 4400 * throttle, slipClutch = rpmW < launch && Math.abs(this.gear) === 1;
    const target = slipClutch ? launch : Math.max(rpmW, S.idle);
    this.rpm += (target - this.rpm) * Math.min(1, dt * 40);
    let cut = 1;
    if (this.tc) cut = clamp(1 - (Math.max(W[2].k, W[3].k) * Math.sign(this.gear) - 0.075) * 10, 0, 1) * clamp(1 - (Math.max(Math.abs(W[2].al), Math.abs(W[3].al)) - 0.13) * 4, 0.25, 1);
    const erpm = slipClutch ? launch : rpmW;
    let Te = throttle * cut * engineTorque(Math.max(erpm, 0), S.torque);
    if (!slipClutch) Te -= (1 - throttle) * (35 + 0.009 * Math.max(rpmW, 0));
    if (this.shiftT > 0) Te = 0;
    const lock = clamp((W[2].om - W[3].om) * 90, -650, 650);
    const Ie = slipClutch ? 0 : S.Ie * ratio * ratio / 2;
    // ESP: weicht die Gierrate vom Lenkwunsch ab oder schwimmt das Heck, bremst ein einzelnes Vorderrad dagegen
    let yawBrake = 0; this.espOn = 0;
    if (this.esp && u > 7) {
      const lim = S.mu * this.grip * (G + q * S.cla / S.m) / u, want = clamp(u * steer / (L + 0.0016 * u * u), -lim, lim), e = this.r - want, beta = Math.atan2(v, u);
      const over = Math.sign(this.r) * e > 0.06 ? e - Math.sign(e) * 0.06 : 0, slide = Math.abs(beta) > 0.06 ? -(beta - Math.sign(beta) * 0.06) : 0;
      yawBrake = clamp(over * 9000 + slide * 16000, -2600, 2600); this.espOn = Math.abs(yawBrake) / 2600; Te *= 1 - 0.8 * this.espOn;
    }
    // Räder
    const cs = Math.cos(steer), sn = Math.sin(steer), front = brake * S.brake * S.bias / 2, rear = brake * S.brake * (1 - S.bias) / 2;
    let Fx = 0, Fy = 0, Mz = 0;
    for (let i = 0; i < 4; i++) {
      const w = W[i], isF = i < 2; if (w.Fz < 0) w.Fz = 0;
      const wx = u - this.r * w.y, wy = v + this.r * w.x;
      const vl = isF ? wx * cs + wy * sn : wx, vt = isF ? wy * cs - wx * sn : wy;
      const den = Math.max(Math.abs(vl), 3);
      w.k = (w.om * S.R - vl) / den; w.al = vt / den;
      const nx = w.k / S.kp, ny = w.al / (isF ? S.apF : S.apR), rho = Math.hypot(nx, ny) + 1e-6;
      const mu = S.mu * this.grip * w.mu * (isF ? 1 : S.muRear) * (1 - S.loadSens * (w.Fz / 3200 - 1));
      const Ft = Math.max(mu, 0.2) * w.Fz * Math.sin(S.C * Math.atan(this.B * rho)) / rho;
      const roll = w.drag * w.Fz * clamp(vl, -1, 1);
      const fx = Ft * nx - roll, fy = -Ft * ny;
      w.slip = rho;
      // Raddrehung, implizit in der Schlupfsteifigkeit
      let I = S.Iw, T = -Ft * nx * S.R;
      if (!isF) { I += Ie; T += Te * ratio / 2 + (i === 2 ? -lock : lock); }
      I += dt * Ft / S.kp * S.R * S.R / den;
      w.om += dt * T / I;
      let Tb = isF ? front : rear;
      if (this.abs && Math.abs(vl) > 2) Tb *= clamp(1 - (-w.k * Math.sign(vl) - 0.085) * 12, 0.05, 1) * (isF ? 1 : clamp(1.25 - Math.abs(ny) * 0.9, 0.12, 1));
      if (i === 1 && yawBrake > 0) Tb += yawBrake; if (i === 0 && yawBrake < 0) Tb -= yawBrake; // rechts bremsen dreht nach rechts
      if (hand && !isF) Tb = 4500;
      const dw = Tb * dt / I; w.om = Math.abs(w.om) <= dw ? 0 : w.om - Math.sign(w.om) * dw;
      w.rot += w.om * dt;
      const bx = isF ? fx * cs - fy * sn : fx, by = isF ? fx * sn + fy * cs : fy;
      Fx += bx; Fy += by; Mz += w.x * by - w.y * bx;
    }
    const drag = 0.5 * RHO * S.cda * Math.sqrt(sp2);
    Fx -= drag * u; Fy -= drag * v;
    const ax = Fx / S.m, ay = Fy / S.m, k = Math.min(1, dt * 28);
    this.ax += (ax - this.ax) * k; this.ay += (ay - this.ay) * k;
    const g = this.air ? 0 : G, gx = ax - g * this.gradF, gy = ay - g * this.gradL;
    this.vx += (gx * sy + gy * cy) * dt; this.vz += (gx * cy - gy * sy) * dt;
    this.r += Mz / S.Iz * dt; this.r *= 1 - 0.25 * dt;
    this.x += this.vx * dt; this.z += this.vz * dt; this.yaw += this.r * dt;
  }
  // Stoß am Punkt (rx,rz) relativ zum Schwerpunkt
  impulse(rx, rz, jx, jz) {
    this.vx += jx / this.spec.m; this.vz += jz / this.spec.m;
    this.r += (rz * jx - rx * jz) / this.spec.Iz;
  }
  pointVel(rx, rz) { return [this.vx + this.r * rz, this.vz - this.r * rx]; }
}

// Streckenbezug: Untergrund je Rad, Steigung, Bodenwelle, Leitplanke
// wx: { type, level } bestimmt Aquaplaning, Schnee neben der Spur und nasses Gras
export function applyTrack(car, track, dt, wx = null) {
  const q = track.query(car.x, car.z, car.q);
  const sy = Math.sin(car.yaw), cy = Math.cos(car.yaw);
  const fl = sy * q.nx + cy * q.nz, ll = cy * q.nx - sy * q.nz; // Fahrzeugachsen auf Streckennormale (links)
  const ft = sy * q.tx + cy * q.tz, lt = cy * q.tx - sy * q.tz;
  const cr = q.cross ?? 0;
  car.gradF = ft * q.grade + fl * cr; car.gradL = lt * q.grade + ll * cr;
  // In der Steilkurve drückt die Querbeschleunigung das Auto zusätzlich auf die Straße
  car.bankA = cr ? Math.min(12, Math.max(0, -car.ay * ll * Math.sign(cr)) * Math.abs(cr)) : 0;
  const vv = (car.vx * q.tx + car.vz * q.tz) * q.grade;
  if (car.vv != null) car.vert += (Math.max(-12, Math.min(12, (vv - car.vv) / dt)) - car.vert) * Math.min(1, dt * 9);
  car.vv = vv;
  let off = 0;
  for (const w of car.w) {
    const d = Math.abs(q.lat + w.x * fl + w.y * ll), e = track.half;
    w.surf = d < e ? 0 : d < e + 1.1 ? 1 : 2;
    w.water = 0; const lat = q.lat + w.x * fl + w.y * ll;
    if (w.surf === 2) { w.mu = offMu(car.spec); w.drag = 0.09 / car.spec.offroad; off++; } else { w.mu = w.surf ? 0.94 : 1; w.drag = 0.012;
      if (wx?.level) { const p = track.puddleAt(q.s + w.x * ft + w.y * lt, lat, wx.level), v = Math.abs(car.u); w.water = p; w.mu *= 1 - 0.42 * p * Math.min(1, Math.max(0, (v - 12) / 33)); w.drag += p * Math.min(0.05, v * 0.0012); if (w.surf) w.mu *= 0.85; }
      if (wx?.type === 'snow') { if (Math.abs(lat - track.line[q.i]) > 2.4) w.mu *= 0.9; w.drag += 0.012; } }
    if (w.surf === 2) w.mu = offMu(car.spec, wx?.type === 'snow');
  }
  car.off = off;
  car.hit *= 0.9;
  // Leitplanken
  for (let i = 0; i < 4; i++) {
    const px = i < 2 ? 2.3 : -2.3, py = i % 2 ? -0.97 : 0.97, lat = q.lat + px * fl + py * ll;
    const pen = lat > q.wallL ? lat - q.wallL : lat < -q.wallR ? lat + q.wallR : 0;
    if (!pen) continue;
    const s = Math.sign(pen), nx = -s * q.nx, nz = -s * q.nz; // zur Strecke hin
    car.x += nx * Math.abs(pen) * 0.6; car.z += nz * Math.abs(pen) * 0.6;
    const rx = sy * px + cy * py, rz = cy * px - sy * py, [vx, vz] = car.pointVel(rx, rz), vn = vx * nx + vz * nz;
    if (vn >= 0) continue;
    const c = rz * nx - rx * nz, j = -1.25 * vn / (1 / car.spec.m + c * c / car.spec.Iz);
    const tx = -nz, tz = nx, vt = vx * tx + vz * tz, jt = -Math.sign(vt) * Math.min(0.22 * j, Math.abs(vt) * car.spec.m * 0.3);
    car.impulse(rx, rz, nx * j + tx * jt, nz * j + tz * jt);
    car.hit = Math.max(car.hit, -vn);
  }
  return q;
}

// Fahrzeug gegen Fahrzeug: je drei Kreise entlang der Längsachse
export function collide(A, B) {
  if ((A.x - B.x) ** 2 + (A.z - B.z) ** 2 > 26) return 0;
  const R = 0.96, o = [1.32, 0, -1.32]; let best = null;
  for (const a of o) for (const b of o) {
    const ax = Math.sin(A.yaw) * a, az = Math.cos(A.yaw) * a, bx = Math.sin(B.yaw) * b, bz = Math.cos(B.yaw) * b;
    const dx = B.x + bx - A.x - ax, dz = B.z + bz - A.z - az, d = Math.hypot(dx, dz) || 1e-3, p = 2 * R - d;
    if (p > 0 && (!best || p > best.p)) best = { p, nx: dx / d, nz: dz / d, ax, az, bx, bz };
  }
  if (!best) return 0;
  const { p, nx, nz } = best;
  A.x -= nx * p / 2; A.z -= nz * p / 2; B.x += nx * p / 2; B.z += nz * p / 2;
  const rax = best.ax + nx * R, raz = best.az + nz * R, rbx = best.bx - nx * R, rbz = best.bz - nz * R;
  const [avx, avz] = A.pointVel(rax, raz), [bvx, bvz] = B.pointVel(rbx, rbz), vn = (bvx - avx) * nx + (bvz - avz) * nz;
  if (vn >= 0) return 0;
  const ca = raz * nx - rax * nz, cb = rbz * nx - rbx * nz;
  const j = -1.15 * vn / (1 / A.spec.m + 1 / B.spec.m + ca * ca / A.spec.Iz + cb * cb / B.spec.Iz);
  const ra = A.r, rb = B.r; A.impulse(rax, raz, -nx * j, -nz * j); B.impulse(rbx, rbz, nx * j, nz * j);
  A.r = ra + (A.r - ra) * 0.45; B.r = rb + (B.r - rb) * 0.45; // Rempler sollen nicht sofort drehen
  A.hit = Math.max(A.hit, -vn); B.hit = Math.max(B.hit, -vn);
  return -vn;
}
