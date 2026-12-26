// Synthetischer Klang: Motor (Zündfolge + Halbordnungen), Reifen, Wind, Gegner, Aufprall.
export class Sound {
  constructor(n) { this.n = n; this.vol = .6; }
  start() {
    if (this.c) return this.c.resume?.(); let c; try { c = this.c = new AudioContext(); } catch { return; }
    this.out = c.createGain(); this.out.gain.value = 0; const lim = c.createDynamicsCompressor(); this.out.connect(lim).connect(c.destination);
    const osc = (type, to) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.value = 0; o.connect(g).connect(to); o.start(); return { o, g }; };
    const sh = c.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) cv[i] = Math.tanh((i / 256 - 1) * 2.6); sh.curve = cv;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 1.1; this.eng = c.createGain(); sh.connect(this.lp).connect(this.eng).connect(this.out);
    this.parts = [['sawtooth', 1, .42], ['square', .5, .22], ['sawtooth', 1.503, .12], ['triangle', .25, .3]].map(([t, m, g]) => ({ ...osc(t, sh), m, v: g }));
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const nz = (f, q, type = 'bandpass') => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); return { b, g }; };
    this.sq = nz(900, 9); this.sq2 = nz(1350, 14); this.wind = nz(500, .4); this.grass = nz(160, .7, 'lowpass'); this.bump = nz(220, .6, 'lowpass'); this.rainN = nz(2600, .35); this.splash = nz(1100, .5);
    this.riv = Array.from({ length: this.n }, () => { const p = c.createStereoPanner(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(p).connect(this.out); return { ...osc('sawtooth', f), p }; });
  }
  update(car, rivals, cam, on, weather) {
    const c = this.c; if (!c) return; const t = c.currentTime, set = (p, v, k = .03) => p.setTargetAtTime(v, t, k); set(this.out.gain, on ? this.vol : 0, .08); if (!on) return;
    const f = car.rpm / 60 * 3, load = car.shiftT > 0 ? .1 : car.thr;
    for (const p of this.parts) { set(p.o.frequency, f * p.m, .012); set(p.g.gain, p.v); } set(this.lp.frequency, 380 + car.rpm * .22 + load * 2600); set(this.eng.gain, .15 + load * .17);
    let sl = 0, gr = 0; for (const w of car.w) { if (w.surf < 2) sl = Math.max(sl, Math.min(1, (w.slip - .95) * .9) * Math.min(1, w.Fz / 2500)); else gr++; } const v = car.speed; sl = v > 3 ? Math.max(0, sl) : 0;
    set(this.sq.g.gain, sl * .5); set(this.sq2.g.gain, sl * .28); set(this.sq.b.frequency, 760 + v * 5); set(this.wind.b.frequency, 350 + v * 14); set(this.wind.g.gain, Math.min(.34, v * v * .00006)); set(this.grass.g.gain, gr / 4 * Math.min(1, v / 20) * .9); set(this.bump.g.gain, car.hit > 1 ? Math.min(1.6, car.hit * .16) : 0, .02);
    let wa = 0; for (const w of car.w) wa += w.water || 0; set(this.rainN.g.gain, weather === 'rain' ? .07 + Math.min(.1, v * .0016) : 0, .2); set(this.splash.g.gain, Math.min(.5, wa * .3 * Math.min(1, v / 25)));
    this.riv.forEach((r, i) => { const o = rivals[i]; if (!o) return set(r.g.gain, 0); const dx = o.x - cam.x, dz = o.z - cam.z, d = Math.hypot(dx, dz) + 1, cl = ((o.vx - car.vx) * dx + (o.vz - car.vz) * dz) / d; set(r.o.frequency, o.rpm / 60 * 3 * 340 / (340 + Math.max(-90, Math.min(90, cl)))); set(r.g.gain, Math.min(.16, 1.6 / d) * (d < 160 ? 1 : 0)); set(r.p.pan, Math.max(-1, Math.min(1, -(dx * cam.rx + dz * cam.rz) / d))); });
  }
  beep(f, d = .18) { const c = this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.35 * this.vol, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + d); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + d); }
}
