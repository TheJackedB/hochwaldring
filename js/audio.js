// Synthetischer Klang: Motor, Reifen je Untergrund, Fahrtwind, Regen, Schneewind, Gegner, Aufprall.
// Alles entsteht aus Rauschen und Schwingungen, es werden keine Tondateien geladen.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a);
// Nahtlose Schleife aus Rauschen und vielen kurzen Körnern (Tropfen, Schneeknirschen). Körner laufen über das Ende hinaus an den Anfang.
function loop(c, sec, { hiss = 0, lo = 400, hi = 7000, rate, f, ms, amp, noisy = 0 }) {
  const n = Math.round(sec * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate), L = b.getChannelData(0), R = b.getChannelData(1), w = 2 * Math.PI / c.sampleRate;
  if (hiss) for (const d of [L, R]) { const src = Float32Array.from(d, () => Math.random() * 2 - 1), a = 1 - Math.exp(-w * hi), h = 1 - Math.exp(-w * lo); let x = 0, y = 0; for (let i = -Math.min(n, 4000); i < n; i++) { x += (src[(i + n) % n] - x) * a; y += (x - y) * h; if (i >= 0) d[i] = (x - y) * hiss; } } // Vorlauf: Filter ist am Anfang im selben Zustand wie am Ende
  for (let k = 0, m = Math.round(rate * sec); k < m; k++) {
    const at = Math.random() * n | 0, tau = rnd(...ms) / 1000 * c.sampleRate, len = Math.min(n, tau * 5 | 0), fr = f[0] * (f[1] / f[0]) ** Math.random() * w, a = amp * Math.random() ** 4, p = Math.random(), l = Math.sqrt(1 - p) * a, r = Math.sqrt(p) * a; let e = 1, nz = 0; const dec = Math.exp(-1 / tau), up = Math.min(24, len / 4);
    for (let i = 0; i < len; i++) { nz += (Math.random() * 2 - 1 - nz) * .5; const s = e * Math.min(1, i / up) * Math.sin(fr * i) * (1 - noisy + noisy * nz * 2.5), j = (at + i) % n; L[j] += s * l; R[j] += s * r; e *= dec; }
  }
  return b;
}
export class Sound {
  constructor(n) { this.n = n; this.vol = .6; }
  // ctx: eigener Kontext für Messungen (test/audio.cjs)
  start(ctx) {
    if (this.c) return this.c.resume?.(); let c; try { c = this.c = ctx ?? new AudioContext(); } catch { return; }
    this.out = c.createGain(); this.out.gain.value = 0; const lim = c.createDynamicsCompressor(); 
    // Endstufe: bis 0,7 unverändert, darüber weich abgerundet, nie über 0,98
    const end = this.end = c.createGain(), soft = c.createWaveShaper(), sc = new Float32Array(4097); end.gain.value = .5; for (let i = 0; i < 4097; i++) { const x = i / 1024 - 2, a = Math.abs(x); sc[i] = a < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((a - .7) / .28)); } soft.curve = sc; end.connect(soft).connect(c.destination); this.out.connect(lim).connect(end);
    // Autogeräusche laufen über einen Höhenregler: Schnee schluckt Höhen
    this.air = c.createBiquadFilter(); this.air.type = 'highshelf'; this.air.frequency.value = 1800; this.air.connect(this.out);
    const osc = (type, to) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.value = 0; o.connect(g).connect(to); o.start(); return { o, g }; };
    const sh = c.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) cv[i] = Math.tanh((i / 256 - 1) * 2.6); sh.curve = cv;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 1.1; this.eng = c.createGain(); sh.connect(this.lp).connect(this.eng).connect(this.air);
    this.parts = [['sawtooth', 1, .42], ['square', .5, .22], ['sawtooth', 1.503, .12], ['triangle', .25, .3]].map(([t, m, g]) => ({ ...osc(t, sh), m, v: g }));
    const buf = this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const play = (b, f, q, type, to) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(p).connect(to); s.start(0, Math.random() * b.duration); return { s, b: l, g, p }; };
    const nz = (f, q, type = 'bandpass', to = this.air) => play(buf, f, q, type, to);
    this.sq = nz(900, 9); this.sq2 = nz(1350, 14); this.wind = nz(500, .4); this.grass = nz(160, .7, 'lowpass'); this.bump = nz(220, .6, 'lowpass'); this.breath = nz(500, .8);
    // Regen: Rauschen mit Tropfen, Tropfen auf dem Blech, nasse Reifen, Pfützen
    this.rain = play(loop(c, 7, { hiss: .55, lo: 500, hi: 6500, rate: 900, f: [1600, 6500], ms: [.6, 2.5], amp: .8 }), 9000, .5, 'lowpass', this.out);
    this.roof = play(loop(c, 5, { rate: 55, f: [240, 1100], ms: [4, 11], amp: 1, noisy: .35 }), 2600, .5, 'lowpass', this.out);
    this.hiss = nz(3200, .5, 'bandpass', this.out); this.spray = nz(700, .6, 'bandpass', this.out); this.splash = nz(1100, .5, 'bandpass', this.out);
    // Schnee: pfeifender Wind in zwei Lagen, knirschende Reifen
    this.howl = [nz(420, 5, 'bandpass', this.out), nz(760, 9, 'bandpass', this.out)]; this.gust = nz(260, .5, 'bandpass', this.out);
    this.crunch = play(loop(c, 4, { hiss: .06, lo: 300, hi: 2500, rate: 420, f: [350, 2600], ms: [1.5, 7], amp: 1.3, noisy: .8 }), 4200, .5, 'lowpass', this.out);
    this.riv = Array.from({ length: this.n }, () => { const p = c.createStereoPanner(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(p).connect(this.air); return { ...osc('sawtooth', f), p, wet: nz(2400, .5, 'bandpass', p) }; });
    this.was = { gear: 1, thr: 0, hit: 0, wet: [0, 0], next: [0, 0], crack: 0 };
  }
  // Einzelgeräusch: Rauschstoß, dessen Filter von f0 nach f1 fällt
  burst(f0, f1, dur, gain, { pan = 0, q = .7, at = 0, attack = .004, to = this.air } = {}) {
    const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = q; p.pan.value = pan;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setTargetAtTime(0, t + attack, dur / 4);
    s.connect(b).connect(g).connect(p).connect(to); s.start(t, Math.random() * 3); s.stop(t + dur * 1.6);
  }
  // level: Wasserstand 0..1 aus weather.js, inside: Cockpitkamera
  update(car, rivals, cam, on, weather, level = 0, inside = false) {
    const c = this.c; if (!c) return; const t = c.currentTime, set = (p, v, k = .03) => p.setTargetAtTime(v, t, k), was = this.was; set(this.out.gain, on ? this.vol : 0, .08); if (!on) return;
    const rain = weather === 'rain', snow = weather === 'snow', v = car.speed, f = car.rpm / 60 * 3, load = car.shiftT > 0 ? .1 : car.thr;
    set(this.air.gain, snow ? -9 : rain ? -1.5 : 0, .2);
    for (const p of this.parts) { set(p.o.frequency, f * p.m, .012); set(p.g.gain, p.v); } set(this.lp.frequency, 380 + car.rpm * .22 + load * 2600); set(this.eng.gain, .15 + load * .17);
    set(this.breath.b.frequency, 300 + car.rpm * .16); set(this.breath.g.gain, load * car.rpm / 8000 * .12);
    if (car.gear > was.gear && was.gear > 0 && car.rpm > 5000) this.burst(900, 180, .13, .55);
    if (was.thr > .7 && car.thr < .15 && car.rpm > 5200 && t > was.crack) { was.crack = t + 1.2; for (let i = 0, at = .06; i < 4; i++, at += rnd(.05, .14)) this.burst(rnd(500, 1100), 200, .06, rnd(.15, .4), { at }); }
    was.gear = car.gear; was.thr = car.thr;
    let sl = 0, gr = 0; const side = [0, 0]; car.w.forEach((w, i) => { if (w.surf < 2) sl = Math.max(sl, Math.min(1, (w.slip - .95) * .9) * Math.min(1, w.Fz / 2500)); else gr++; side[i % 2] = Math.max(side[i % 2], w.water || 0); }); sl = v > 3 ? Math.max(0, sl) : 0; gr /= 4;
    // Quietschen braucht trockenen Asphalt: nass nur leise, auf Schnee gar nicht
    const grip = snow ? 0 : rain ? 1 - .75 * level : 1;
    set(this.sq.g.gain, sl * .5 * grip); set(this.sq2.g.gain, sl * .28 * grip); set(this.sq.b.frequency, 760 + v * 5); set(this.wind.b.frequency, 350 + v * 14); set(this.wind.g.gain, Math.min(.34, v * v * .00006)); set(this.grass.g.gain, gr * Math.min(1, v / 20) * .9);
    set(this.bump.g.gain, car.hit > 1 ? Math.min(1.6, car.hit * .16) : 0, .02); if (car.hit > 2 && car.hit > was.hit * 1.3) this.burst(1600, 250, .22, Math.min(1, car.hit * .09)); was.hit = car.hit;
    // Regen wird mit dem Wasserstand stärker
    const wet = rain ? level : 0, road = 1 - gr, vr = Math.min(1, v / 55);
    set(this.rain.g.gain, rain ? (inside ? .3 : .42) + .34 * wet : 0, .4); set(this.rain.b.frequency, inside ? 2600 : 9000, .1); set(this.roof.g.gain, rain ? (inside ? .8 : .28) * (.55 + .45 * wet) : 0, .4);
    set(this.hiss.b.frequency, 2400 + v * 30); set(this.hiss.g.gain, wet * road * (vr * .34 + sl * .12), .06); set(this.spray.g.gain, wet * road * vr * vr * .3, .06);
    let wa = 0; for (const w of car.w) wa += w.water || 0; set(this.splash.g.gain, Math.min(.45, wa * .2 * Math.min(1, v / 25)));
    for (let i = 0; i < 2; i++) { if (side[i] > .4 && was.wet[i] <= .4 && v > 5 && t > was.next[i]) { was.next[i] = t + .22; this.burst(2600, 480, .2 + vr * .25, .25 + vr * .75, { pan: i ? .6 : -.6, attack: .012, to: this.out }); } was.wet[i] = side[i]; }
    // Schnee: Böen schwellen langsam an und ab, Reifen knirschen schneller mit dem Tempo
    const g = snow ? .5 + .28 * Math.sin(t * .53) + .22 * Math.sin(t * 1.27 + 1) : 0, sn = inside ? .6 : 1;
    this.howl.forEach((h, i) => { set(h.b.frequency, (i ? 700 : 380) + g * (i ? 330 : 190), .3); set(h.g.gain, g * g * (i ? 2 : 2.8) * sn, .3); set(h.p.pan, Math.sin(t * .21 + i * 2) * .6, .3); }); set(this.gust.g.gain, snow ? (.22 + g * .5) * sn : 0, .3);
    set(this.crunch.s.playbackRate, .7 + Math.min(1, v / 60) * .7, .08); set(this.crunch.g.gain, snow ? Math.min(1, v / 9) * (.8 + sl * .6 + gr * .5) : 0, .06);
    this.riv.forEach((r, i) => { const o = rivals[i]; if (!o) { set(r.g.gain, 0); return set(r.wet.g.gain, 0); } const dx = o.x - cam.x, dz = o.z - cam.z, d = Math.hypot(dx, dz) + 1, cl = ((o.vx - car.vx) * dx + (o.vz - car.vz) * dz) / d; set(r.o.frequency, o.rpm / 60 * 3 * 340 / (340 + clamp(cl, -90, 90))); set(r.g.gain, Math.min(.16, 1.6 / d) * (d < 160 ? 1 : 0)); set(r.wet.g.gain, d < 60 ? wet * Math.min(.2, 1.8 / d) * Math.min(1, Math.hypot(o.vx, o.vz) / 45) : 0, .06); set(r.p.pan, clamp(-(dx * cam.rx + dz * cam.rz) / d, -1, 1)); });
  }
  beep(f, d = .18) { const c = this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.35 * this.vol, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + d); o.connect(g).connect(this.end); o.start(); o.stop(c.currentTime + d); }
}
