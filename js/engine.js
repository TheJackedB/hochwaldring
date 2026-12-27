// Motorklang als berechnete Schleifen: Druckstöße jedes Zylinders laufen durch die Eigentöne der Abgasanlage.
// Zündabstände und Bänke machen den Charakter: Reihensechser gleichmäßig, V8 mit ungleichen Bänken, Boxer hell und kreischend.
// ring: [Hz, Dämpfung ms, Anteil], bank: Reihenfolge der Auspuffseiten, rough: Streuung der Stöße, noise: Zischen im Stoß
const SIX = [0, 1, 0, 1, 0, 1], CROSS = [0, 1, 1, 0, 1, 0, 0, 1];
export const ENGINES = {
  m2: { bank: SIX, side: [1, .82], lag: .0006, ring: [[92, 11, 1], [205, 7, .75], [430, 4, .5], [980, 2, .34], [2300, .9, .2]], rough: .1, noise: .5, drive: 2.6, sub: .55, turbo: .5 },
  m4: { bank: SIX, side: [1, .7], lag: .0011, ring: [[84, 13, 1], [178, 8, .85], [390, 4.5, .5], [860, 2.2, .3], [2000, .9, .16]], rough: .13, noise: .45, drive: 2.9, sub: .65, turbo: .45 },
  c63: { bank: CROSS, side: [1, .62], lag: .0024, ring: [[62, 18, 1.2], [128, 11, 1], [260, 6, .6], [610, 3, .34], [1500, 1.2, .16]], rough: .16, noise: .42, drive: 3.4, sub: 1, turbo: .28 },
  gt3: { bank: SIX, side: [1, .6], lag: .0004, ring: [[128, 8, .9], [310, 5, .85], [720, 3, .7], [1550, 1.6, .5], [3300, .7, .3]], rough: .07, noise: .55, drive: 2.4, sub: .35, turbo: 0 },
  supra: { bank: SIX, side: [1, .8], lag: .0004, ring: [[112, 8, 1], [270, 6, .9], [640, 3, .7], [1400, 1.7, .45], [2900, .8, .25]], rough: .06, noise: .5, drive: 2.3, sub: .5, turbo: 1 },
  gtr: { bank: SIX, side: [1, .66], lag: .0005, ring: [[96, 8, 1], [240, 6, .9], [560, 3, .7], [1250, 1.7, .45], [2600, .8, .25]], rough: .08, noise: .55, drive: 2.6, sub: .6, turbo: 1 },
  lambo: { bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], side: [1, .74], lag: .0005, ring: [[104, 10, 1.1], [232, 7, 1], [520, 4, .8], [1180, 2.2, .55], [2600, .9, .3]], rough: .09, noise: .5, drive: 3.2, sub: .75, turbo: 0 },
  burger: { bank: CROSS, side: [1, .8], lag: .0017, ring: [[74, 15, 1.1], [165, 9, 1], [350, 5, .6], [1150, 2.4, .42], [2700, 1, .22]], rough: .24, noise: .7, drive: 3, sub: .8, turbo: 0, sizzle: 1 },
};
// Zwei Drehzahllagen, damit die Eigentöne beim schnelleren Abspielen nicht zu weit wandern
export const LAYERS = [2600, 6000];
export function engineLoop(c, e, rpm, load, cycles = 26) {
  const sr = c.sampleRate, per = 120 / rpm, n = Math.round(per * cycles * sr), b = c.createBuffer(2, n, sr), out = [b.getChannelData(0), b.getChannelData(1)], N = e.bank.length, w = 2 * Math.PI / sr, cyl = e.bank.map(() => 1 + (Math.random() * 2 - 1) * e.rough);
  // Schubbetrieb: weicher, unregelmäßiger, dafür mehr Nachgrollen
  const rings = e.ring.map(([f, tau, a], i) => ({ f: f * w, dec: Math.exp(-1000 / (tau * (load ? 1 : 1.35) * sr)), a: a * (load ? 1 : 1 / (1 + i * .7)) })), len = Math.min(n, Math.round(.07 * sr)), stray = load ? e.rough * 1.1 : e.rough * 2.6;
  // Die Eigentöne klingen bei jedem Stoß gleich aus: einmal berechnen, nur Stärke, Lage und Zischen wechseln
  const tone = new Float64Array(len), hiss = e.noise * (load ? 1.6 : .7), nd = Math.exp(-1000 / (2.6 * sr)); { const st = rings.map(() => 1); for (let i = 0; i < len; i++) { let v = 0; for (let m = 0; m < rings.length; m++) { const r = rings[m]; v += st[m] * r.a * Math.sin(r.f * i); st[m] *= r.dec; } tone[i] = v; } }
  for (let k = 0; k < cycles * N; k++) {
    const j = k % N, side = e.bank[j], amp = cyl[j] * e.side[side] * (1 + (Math.random() * 2 - 1) * stray), at = Math.round((k / N * per + side * e.lag + (Math.random() - .5) * per / N * .02) * sr), pan = side ? [.62, 1] : [1, .62];
    let nz = 0, ne = 1, q = (at + n) % n; const [L, R] = out, [pl, pr] = pan;
    for (let i = 0; i < len; i++) { nz += (Math.random() * 2 - 1 - nz) * .55; let v = tone[i] + nz * ne * hiss; ne *= nd; v *= amp * (i < 14 ? i / 14 : 1); L[q] += v * pl; R[q] += v * pr; if (++q === n) q = 0; }
  }
  // Gleichanteil weg, verzerren, auf gleiche Lautheit bringen
  for (const d of out) { let m = 0, s = 0; for (const v of d) m += v; m /= n; for (const v of d) s += (v - m) ** 2; const g = 1 / Math.sqrt(s / n), dr = load ? e.drive * 1.7 : e.drive * .8; s = 0; for (let i = 0; i < n; i++) { d[i] = Math.tanh((d[i] - m) * g * dr * .6); s += d[i] ** 2; } const k = .32 / Math.sqrt(s / n); for (let i = 0; i < n; i++) d[i] *= k; }
  return b;
}
