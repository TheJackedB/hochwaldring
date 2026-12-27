// Synthetischer Klang: Motor, Reifen je Untergrund, Fahrtwind, Regen, Schneewind, Gegner, Aufprall.
// Alles entsteht aus Rauschen und Schwingungen, es werden keine Tondateien geladen.
import { ENGINES, LAYERS, engineLoop } from './engine.js';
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
const BEDS = { rain: [7, { hiss: .55, lo: 500, hi: 6500, rate: 900, f: [1600, 6500], ms: [.6, 2.5], amp: .8 }],
  roof: [5, { rate: 55, f: [240, 1100], ms: [4, 11], amp: 1, noisy: .35 }],
  crunch: [4, { hiss: .06, lo: 300, hi: 2500, rate: 420, f: [350, 2600], ms: [1.5, 7], amp: 1.3, noisy: .8 }] };
// Baut Klangpuffer schon vor dem ersten Klick, also ohne laufende Tonausgabe
const early = { sampleRate: 48000, createBuffer: (numberOfChannels, length, sampleRate) => new AudioBuffer({ numberOfChannels, length, sampleRate }) };
export class Sound {
  constructor(n) { this.n = n; this.loops = {}; this.beds = {}; this.vol = .6; this.mix = { motor: 1, pops: 1, tyres: 1, weather: 1, rivals: 1 }; }
  // ctx: eigener Kontext für Messungen (test/audio.cjs)
  start(ctx) {
    if (this.c) return this.c.resume?.(); let c; try { c = this.c = ctx ?? new AudioContext(); } catch { return; }
    this.out = c.createGain(); this.out.gain.value = 0; const lim = c.createDynamicsCompressor(); 
    // Endstufe: bis 0,7 unverändert, darüber weich abgerundet, nie über 0,98
    const end = this.end = c.createGain(), soft = c.createWaveShaper(), sc = new Float32Array(4097); end.gain.value = .64; for (let i = 0; i < 4097; i++) { const x = i / 1024 - 2, a = Math.abs(x); sc[i] = a < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((a - .7) / .28)); } soft.curve = sc; end.connect(soft).connect(c.destination); this.out.connect(lim).connect(end);
    // Autogeräusche laufen über einen Höhenregler: Schnee schluckt Höhen
    this.air = c.createBiquadFilter(); this.air.type = 'highshelf'; this.air.frequency.value = 1800; this.air.connect(this.out);
    // Geräuschgruppen: jede hat eigene Regler vor dem Höhenregler bzw. der Endstufe (mix, siehe mixer.js)
    this.groups = []; const grp = (k, to) => { const g = c.createGain(); g.gain.value = this.mix[k]; g.connect(to); this.groups.push([k, g.gain]); return g; }, motor = this.motor = grp('motor', this.air), tyres = this.tyres = grp('tyres', this.air), tyresWet = this.tyresWet = grp('tyres', this.out), sky = grp('weather', this.out), wind = grp('weather', this.air), rivals = grp('rivals', this.air);
    const osc = (type, to) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.value = 0; o.connect(g).connect(to); o.start(); return { o, g }; };
    // Motor: vier Schleifen (zwei Drehzahllagen, je Last und Schub), Verzerrer, Bass und Tiefpass. bank() tauscht sie beim Autowechsel
    const curve = k => { const w = c.createWaveShaper(), v = new Float32Array(1024); for (let i = 0; i < 1024; i++) v[i] = Math.tanh((i / 512 - 1) * k) / Math.tanh(k); w.curve = v; return w; };
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .8; this.low = c.createBiquadFilter(); this.low.type = 'lowshelf'; this.low.frequency.value = 170; this.low.gain.value = 12; this.eng = c.createGain(); this.dist = c.createGain(); this.dist.connect(curve(3.6)).connect(this.low).connect(this.lp).connect(this.eng).connect(motor);
    // Grollen: tiefer Anteil der Zündstöße, hart verzerrt und im Takt der halben Zündfolge zerhackt. Reißen: raue Mitten unter Vollgas
    const bp = (f, q) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; }; this.growl = c.createGain(); this.growl.gain.value = 0; const chop = c.createGain(); chop.gain.value = .65; this.dist.connect(bp(120, .6)).connect(curve(9)).connect(chop).connect(bp(135, .5)).connect(this.growl).connect(motor); this.beat = osc('sine', chop.gain); this.beat.g.gain.value = .45;
    this.rasp = c.createGain(); this.rasp.gain.value = 0; this.dist.connect(bp(1500, .7)).connect(curve(7)).connect(bp(1700, .6)).connect(this.rasp).connect(motor);
    this.sub = osc('sine', this.eng); this.sub2 = osc('triangle', this.eng); this.whine = osc('sine', motor); this.bus = curve(3); this.bus.connect(grp('pops', this.air)); // Knalle laufen über einen eigenen Verzerrer
    const buf = this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const play = (b, f, q, type, to) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(p).connect(to); s.start(0, Math.random() * b.duration); return { s, b: l, g, p }; };
    const nz = (f, q, type = 'bandpass', to = tyres) => play(buf, f, q, type, to);
    this.sq = nz(900, 9); this.sq2 = nz(1350, 14); this.wind = nz(500, .4, 'bandpass', wind); this.grass = nz(160, .7, 'lowpass'); this.bump = nz(220, .6, 'lowpass'); this.breath = nz(500, .8, 'bandpass', motor);
    // Regen: Rauschen mit Tropfen, Tropfen auf dem Blech, nasse Reifen, Pfützen
    this.rain = play(this.bed('rain'), 9000, .5, 'lowpass', sky);
    this.roof = play(this.bed('roof'), 2600, .5, 'lowpass', sky);
    this.hiss = nz(3200, .5, 'bandpass', tyresWet); this.spray = nz(700, .6, 'bandpass', tyresWet); this.splash = nz(1100, .5, 'bandpass', tyresWet);
    // Schnee: pfeifender Wind in zwei Lagen, knirschende Reifen
    this.howl = [nz(420, 5, 'bandpass', sky), nz(760, 9, 'bandpass', sky)]; this.gust = nz(260, .5, 'bandpass', sky);
    this.crunch = play(this.bed('crunch'), 4200, .5, 'lowpass', tyresWet);
    this.riv = Array.from({ length: this.n }, () => { const p = c.createStereoPanner(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(p).connect(rivals); return { f, p, wet: nz(2400, .5, 'bandpass', p) }; });
    this.was = { gear: 1, thr: 0, hit: 0, wet: [0, 0], next: [0, 0], pop: 0 };
  }
  // Schleifen eines Motors, je Auto nur einmal berechnet
  bank(id, c = this.c) { return this.loops[id] ??= LAYERS.map(r => [1, 0].map(load => engineLoop(c, ENGINES[id], r, load))); }
  bed(k, c = this.c) { return this.beds[k] ??= loop(c, ...BEDS[k]); }
  // Alles Aufwendige im Menü vorab rechnen, in kleinen Stücken; sonst stockt das Bild beim Losfahren
  async prepare(ids) { for (const f of [...ids.map(id => () => this.bank(id, early)), ...Object.keys(BEDS).map(k => () => this.bed(k, early))]) { await new Promise(r => setTimeout(r, 40)); f(); } }
  voice(b, to) { const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(to); s.start(0, Math.random() * b.duration); return { s, g }; }
  // Motorstimmen dem gewählten Auto anpassen
  engine(id) { if (this.id === id) return; this.id = id; for (const v of this.vo ?? []) v.s.stop(); this.vo = this.bank(id).flatMap((l, i) => l.map((b, j) => ({ ...this.voice(b, this.dist), i, load: !j }))); }
  // Knall aus dem Auspuff: tiefer Schlag, harter Riss, kurzes Grollen
  pop(size = 1, { gain = 1, pan = 0 } = {}) {
    const c = this.c; if (!c || gain < .02) return; const t = c.currentTime; if (gain === 1 && t < this.was.pop) size *= .6; this.was.pop = t + .05; const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan; o.frequency.setValueAtTime(rnd(150, 200), t); o.frequency.exponentialRampToValueAtTime(42, t + .13); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.7 * size * gain, t + .002); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(p).connect(this.bus); o.start(t); o.stop(t + .22);
    const q = { pan, to: this.bus, attack: .001 }; this.burst(rnd(1900, 3200), 700, .06, 3.4 * size * gain, { ...q, q: .6 }); this.burst(rnd(420, 700), 140, .2, 3 * size * gain, { ...q, q: .8 }); this.burst(300, 70, .5, 1.5 * size * gain, { ...q, at: .02 });
  }
  // Tiefer Schlag
  thump(a) { const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(36, t + .16); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.3 * a, t + .003); g.gain.exponentialRampToValueAtTime(.001, t + .26); o.connect(g).connect(this.bus); o.start(t); o.stop(t + .28); }
  // Einzelgeräusch: Rauschstoß, dessen Filter von f0 nach f1 fällt
  burst(f0, f1, dur, gain, { pan = 0, q = .7, at = 0, attack = .004, to = this.air } = {}) {
    const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = q; p.pan.value = pan;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setTargetAtTime(0, t + attack, dur / 4);
    s.connect(b).connect(g).connect(p).connect(to); s.start(t, Math.random() * 3); s.stop(t + dur * 1.6);
  }
  // Hörprobe beim Verstellen, wenn das Spiel gerade still ist: nur die Gruppe k, 'all' = Motor und Knalle
  preview(k) { this.start(); if (this.c) this.demo = { k, end: this.c.currentTime + 1.1, pop: this.demo?.pop ?? 0 }; }
  example(car, k, t) {
    const d = this.demo, tyre = k === 'tyres', fast = k === 'motor' || k === 'all'; if ((k === 'pops' || k === 'all') && t > d.pop) { d.pop = t + .4; this.pop(1); }
    const o = { spec: car.spec, x: 0, z: 0, vx: 0, vz: 0, speed: tyre ? 25 : 0, rpm: fast ? 6200 : 1100, thr: fast ? 1 : 0, shiftT: 0, gear: car.gear, hit: 0, w: car.w.map(() => ({ surf: 0, slip: tyre ? 2 : 0, Fz: 4000, water: 0 })) };
    return [o, [{ spec: car.spec, x: 4, z: 5, vx: 0, vz: 0, rpm: 6200, thr: 1 }], { x: 0, z: 0, rx: 1, rz: 0 }];
  }
  // level: Wasserstand 0..1 aus weather.js, inside: Cockpitkamera
  update(car, rivals, cam, on, weather, level = 0, inside = false) {
    const c = this.c; if (!c) return; const t = c.currentTime, set = (p, v, k = .03) => p.setTargetAtTime(v, t, k), was = this.was, demo = !on && this.demo && t < this.demo.end ? this.demo.k : null; set(this.out.gain, on || demo ? this.vol : 0, .08); if (!on && !demo) { was.thr = this.boost = 0; return; }
    if (on) this.demo = null; else { [car, rivals, cam] = this.example(car, demo, t); if (demo === 'weather' && weather === 'dry') weather = 'rain'; if (weather === 'rain') level = 1; }
    for (const [k, p] of this.groups) set(p, !demo || demo === 'all' || demo === k ? this.mix[k] : 0);
    const rain = weather === 'rain', snow = weather === 'snow', v = car.speed, load = car.shiftT > 0 ? .1 : car.thr;
    set(this.air.gain, snow ? -9 : rain ? -5 : 0, .2);
    const id = car.spec?.id ?? 'm2', E = ENGINES[id], hi = clamp((car.rpm - 3200) / 1900, 0, 1), mix = [Math.cos(hi * Math.PI / 2), Math.sin(hi * Math.PI / 2)], r = car.rpm / 8000, ld = clamp(load * 1.15, 0, 1); this.engine(id);
    for (const s of this.vo) { set(s.s.playbackRate, car.rpm / LAYERS[s.i], .012); set(s.g.gain, mix[s.i] * (s.load ? .25 + .75 * ld : .8 * (1 - ld)), .025); }
    set(this.dist.gain, .55 + ld * 1.75); set(this.lp.frequency, (inside ? 700 : 1300) + car.rpm * .35 + ld * (inside ? 2600 : 7000)); set(this.eng.gain, .03 + .15 * clamp((car.rpm - 1300) / 2500, 0, 1) + ld * .3 + r * .08);
    const fire = car.rpm / 60 * E.bank.length / 2; set(this.sub.o.frequency, fire / (E.bank.length > 6 ? 4 : 3), .012); set(this.sub.g.gain, E.sub * (.16 + ld * .9)); set(this.sub2.o.frequency, fire / 2, .012); set(this.sub2.g.gain, E.sub * (.08 + ld * .6)); set(this.beat.o.frequency, fire / 2, .012); set(this.growl.gain, (.02 + .12 * clamp((car.rpm - 1300) / 2500, 0, 1) + ld * 1.05) * (.75 + E.sub * .45) * (snow || rain ? .7 : 1)); set(this.rasp.gain, ld * ld * r * (inside ? .16 : .34) * (rain || snow ? .45 : 1));
    // Gangwechsel unter Last: harter Schlag aus dem Antrieb, dann packt der nächste Gang zu
    if (car.gear > was.gear && was.gear > 0 && was.thr > .5) { this.thump(1); this.burst(900, 180, .09, 1.5, { q: .7, attack: .001, to: this.bus }); }
    // Ansauggeräusch, Turbopfeifen mit Trägheit, Abblasen beim Gaswegnehmen
    this.boost = (this.boost ?? 0) + (load * clamp(r * 1.5, 0, 1) - (this.boost ?? 0)) * .05; set(this.whine.o.frequency, 2200 + this.boost * 6200, .05); set(this.whine.g.gain, E.turbo * this.boost ** 2 * .05);
    if (E.turbo && was.thr > .7 && car.thr < .3 && this.boost > .45) { this.burst(5200, 1500, .32, .5 * E.turbo + .15, { q: 1.2, attack: .02, to: this.motor }); this.boost *= .3; }
    set(this.breath.b.frequency, 420 + car.rpm * .2); set(this.breath.g.gain, ld * r * .3 + (E.sizzle ? .06 : 0));
    was.gear = car.gear; was.thr = car.thr;
    let sl = 0, gr = 0; const side = [0, 0]; car.w.forEach((w, i) => { if (w.surf < 2) sl = Math.max(sl, Math.min(1, (w.slip - .95) * .9) * Math.min(1, w.Fz / 2500)); else gr++; side[i % 2] = Math.max(side[i % 2], w.water || 0); }); sl = v > 3 ? Math.max(0, sl) : 0; gr /= 4;
    // Quietschen braucht trockenen Asphalt: nass nur leise, auf Schnee gar nicht
    const grip = snow ? 0 : rain ? 1 - .75 * level : 1;
    set(this.sq.g.gain, sl * .5 * grip); set(this.sq2.g.gain, sl * .28 * grip); set(this.sq.b.frequency, 760 + v * 5); set(this.wind.b.frequency, 350 + v * 14); set(this.wind.g.gain, Math.min(.34, v * v * .00006)); set(this.grass.g.gain, gr * Math.min(1, v / 20) * .9);
    set(this.bump.g.gain, car.hit > 1 ? Math.min(1.6, car.hit * .16) : 0, .02); if (car.hit > 2 && car.hit > was.hit * 1.3) this.burst(1600, 250, .22, Math.min(1, car.hit * .09), { to: this.tyres }); was.hit = car.hit;
    // Regen wird mit dem Wasserstand stärker
    const wet = rain ? level : 0, road = 1 - gr, vr = Math.min(1, v / 55);
    set(this.rain.g.gain, rain ? (inside ? .56 : .82) + .7 * wet : 0, .4); set(this.rain.b.frequency, inside ? 2600 : 9000, .1); set(this.roof.g.gain, rain ? (inside ? .8 : .28) * (.55 + .45 * wet) : 0, .4);
    set(this.hiss.b.frequency, 2400 + v * 30); set(this.hiss.g.gain, wet * road * (vr * 1.35 + sl * .12), .06); set(this.spray.g.gain, wet * road * vr * vr * .3, .06);
    let wa = 0; for (const w of car.w) wa += w.water || 0; set(this.splash.g.gain, Math.min(.45, wa * .2 * Math.min(1, v / 25)));
    for (let i = 0; i < 2; i++) { if (side[i] > .4 && was.wet[i] <= .4 && v > 5 && t > was.next[i]) { was.next[i] = t + .22; this.burst(2600, 480, .2 + vr * .25, .25 + vr * .75, { pan: i ? .6 : -.6, attack: .012, to: this.tyresWet }); } was.wet[i] = side[i]; }
    // Schnee: Böen schwellen langsam an und ab, Reifen knirschen schneller mit dem Tempo
    const g = snow ? .5 + .28 * Math.sin(t * .53) + .22 * Math.sin(t * 1.27 + 1) : 0, sn = inside ? .6 : 1;
    this.howl.forEach((h, i) => { set(h.b.frequency, (i ? 700 : 380) + g * (i ? 330 : 190), .3); set(h.g.gain, g * g * (i ? 2 : 2.8) * sn, .3); set(h.p.pan, Math.sin(t * .21 + i * 2) * .6, .3); }); set(this.gust.g.gain, snow ? (.22 + g * .5) * sn : 0, .3);
    set(this.crunch.s.playbackRate, .7 + Math.min(1, v / 60) * .7, .08); set(this.crunch.g.gain, snow ? Math.min(1, v / 9) * (.8 + sl * .6 + gr * .5) : 0, .06);
    this.riv.forEach((r, i) => { const o = rivals[i]; if (!o) { if (r.v) set(r.v.g.gain, 0); return set(r.wet.g.gain, 0); } const rid = o.spec?.id ?? 'm2'; if (r.id !== rid) { r.v?.s.stop(); r.id = rid; r.v = this.voice(this.bank(rid)[1][0], r.f); } const dx = o.x - cam.x, dz = o.z - cam.z, d = Math.hypot(dx, dz) + 1, cl = ((o.vx - car.vx) * dx + (o.vz - car.vz) * dz) / d; set(r.v.s.playbackRate, o.rpm / LAYERS[1] * 340 / (340 + clamp(cl, -90, 90))); set(r.f.frequency, 900 + 42000 / (d + 8)); set(r.v.g.gain, Math.min(.42, 3.6 / d) * (.55 + .45 * (o.thr ?? 1)) * (d < 200 ? 1 : 0)); set(r.wet.g.gain, d < 60 ? wet * Math.min(.2, 1.8 / d) * Math.min(1, Math.hypot(o.vx, o.vz) / 45) : 0, .06); set(r.p.pan, clamp(-(dx * cam.rx + dz * cam.rz) / d, -1, 1)); });
  }
  // Relais des Blinkers
  click(on) { const c = this.c; if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.setValueAtTime(on ? 1900 : 1400, t); o.frequency.exponentialRampToValueAtTime(300, t + .012); g.gain.setValueAtTime(.16 * this.vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .03); o.connect(g).connect(this.end); o.start(t); o.stop(t + .04); }
  beep(f, d = .18) { const c = this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.35 * this.vol, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + d); o.connect(g).connect(this.end); o.start(); o.stop(c.currentTime + d); }
}
