// Karriere: Geld, Fahrerlevel, Freischaltungen, Upgrades, Aufgaben, Medaillen und Meisterschaft. Reine Rechenlogik ohne Anzeige, geprüft in test/career.mjs.
import { TRACKS, trackById } from './tracks.js';
// Preis je Auto (kein Level nötig, nur Geld); f = Preisfaktor der Upgrades
export const SHOP = { m2: { price: 0, f: 1 }, burger: { price: 12000, f: .8 }, m4: { price: 20000, f: 1.15 }, supra: { price: 28000, f: 1.25 }, c63: { price: 38000, f: 1.35 }, gtr: { price: 48000, f: 1.45 }, gt3: { price: 60000, f: 1.6 }, lambo: { price: 0, f: 2, code: 42125 } };
// Prüfwert eines Geheimcodes, damit er nicht im Klartext dasteht
const codeSum = t => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 65521, 7);
export const UPS = [
  { id: 'motor', name: 'Motor', text: '+5 % Drehmoment je Stufe', cost: 1.2 }, { id: 'reifen', name: 'Reifen', text: '+2,2 % Haftung je Stufe', cost: 1.1 }, { id: 'bremsen', name: 'Bremsen', text: '+7 % Bremskraft je Stufe', cost: .7 },
  { id: 'gewicht', name: 'Leichtbau', text: '−3 % Gewicht je Stufe', cost: 1 }, { id: 'aero', name: 'Aerodynamik', text: '+8 % Abtrieb je Stufe', cost: .9 },
];
const STAGE = [1500, 3500, 7500], round = v => Math.round(v / 50) * 50, int = (v, a, b) => Math.min(b, Math.max(a, Math.floor(+v) || 0));
export const upPrice = (car, up, lv) => lv > 2 ? null : round(STAGE[lv] * SHOP[car].f * UPS.find(u => u.id === up).cost);
// Fahrwerte eines Autos mit seinen Upgrades
export function tune(spec, u) {
  if (!u || !UPS.some(o => u[o.id])) return spec; const { motor = 0, reifen = 0, bremsen = 0, gewicht = 0, aero = 0 } = u, m = 1 - .03 * gewicht;
  return { ...spec, torque: spec.torque.map(([r, t]) => [r, t * (1 + .05 * motor)]), mu: spec.mu * (1 + .022 * reifen), brake: spec.brake * (1 + .07 * bremsen), m: Math.round(spec.m * m), Iz: spec.Iz * m, cla: spec.cla * (1 + .08 * aero), cda: spec.cda * (1 + .008 * aero) };
}
// Eigener Lack: { c, a, f } = Farbe, Zweitfarbe, Oberfläche; sonst null
export const LACK = 500, cleanLack = p => p && [p.c, p.a].every(v => /^#[0-9a-f]{6}$/i.test(v)) ? { c: p.c, a: p.a, f: int(p.f, 0, 3) } : null;
export const FULL = { motor: 3, reifen: 3, bremsen: 3, gewicht: 3, aero: 3 }, HALF = { motor: 2, reifen: 2, bremsen: 2, gewicht: 2, aero: 2 };
// Das Lachgas gibt es nicht mehr: Bezahltes aus alten Spielständen kommt zurück
const refund = ups => Object.keys(SHOP).reduce((s, c) => s + STAGE.slice(0, int(ups?.[c]?.nitro, 0, 3)).reduce((a, p) => a + round(p * SHOP[c].f * .8), 0), 0);
// Mit dem Geheimauto füllt sich das Konto einmalig auf diesen Betrag
export const JACKPOT = 1e6;
export const levelAt = xp => { let n = 1; while (xp >= need(n + 1)) n++; return n; }, need = n => 250 * n * (n - 1); // Erfahrung bis Level n
const DIFF = [.4, .5, .6, .7, .85, 1, 1.2, 1.5, 2, 3], POS = [1, .65, .45, .3, .2, .12], WX = { dry: 1, rain: 1.15, snow: 1.25 };
export const POINTS = [25, 18, 15, 12, 10, 8], CUP_PRIZE = [15000, 8000, 4000], CUP_LAPS = 2;
// Aufgaben: n = Ziel, f(e) = Fortschritt durch ein Ergebnis e, best = nur der größte Einzelwert zählt
export const TASKS = [
  { id: 'win2', text: 'Gewinne 2 Rennen', n: 2, pay: 3000, f: e => +(e.pos === 1) }, { id: 'km40', text: 'Fahre 40 km in Rennen', n: 40, pay: 2500, unit: 'km', f: e => e.km ?? 0 },
  { id: 'clean', text: 'Komm ohne Ausritt unter die ersten drei', n: 1, pay: 2500, f: e => +(e.clean && e.pos <= 3) }, { id: 'canyon', text: 'Gewinne im Rotfels Canyon', n: 1, pay: 3000, f: e => +(e.pos === 1 && e.track === 'canyon') },
  { id: 'fast2', text: 'Fahre in 2 Rennen die schnellste Runde', n: 2, pay: 3000, f: e => +!!e.fastest }, { id: 'rain', text: 'Gewinne ein Rennen im Regen', n: 1, pay: 2500, f: e => +(e.pos === 1 && e.weather === 'rain') },
  { id: 'v260', text: 'Erreiche 260 km/h', n: 260, pay: 2000, unit: 'km/h', best: 1, f: e => e.top ?? 0 }, { id: 'kueste', text: 'Gewinne auf der Costa Palma', n: 1, pay: 3000, f: e => +(e.pos === 1 && e.track === 'kueste') },
  { id: 'time', text: 'Fahre im Zeitfahren eine neue Bestzeit', n: 1, pay: 2000, f: e => +!!e.record }, { id: 'nacht', text: 'Gewinne in der Neonstadt', n: 1, pay: 3000, f: e => +(e.pos === 1 && e.track === 'nacht') },
  { id: 'hard', text: 'Gewinne gegen schwere Gegner', n: 1, pay: 5000, f: e => +(e.pos === 1 && e.diff >= 7) }, { id: 'long', text: 'Beende 2 Rennen über mindestens 3 Runden', n: 2, pay: 3000, f: e => +(e.pos > 0 && e.laps >= 3) },
];
const taskById = id => TASKS.find(t => t.id === id);

export class Career {
  constructor(data, save = () => { }) {
    const d = data && typeof data === 'object' ? data : {}; this.save = save; this.money = int(d.money ?? 3000, 0, 1e9) + refund(d.ups); this.xp = int(d.xp, 0, 1e9); this.streak = int(d.streak, 0, 999); this.wins = int(d.wins, 0, 1e6); this.races = int(d.races, 0, 1e6); this.cups = int(d.cups, 0, 1e6); this.next = int(d.next, 0, 1e6);
    this.owned = ['m2', ...Object.keys(SHOP).filter(c => c !== 'm2' && Array.isArray(d.owned) && d.owned.includes(c))];
    this.rich = !!d.rich; this.jackpot();
    this.ups = Object.fromEntries(Object.keys(SHOP).map(c => [c, Object.fromEntries(UPS.map(u => [u.id, int(d.ups?.[c]?.[u.id], 0, 3)]))]));
    this.paint = Object.fromEntries(Object.keys(SHOP).map(c => [c, cleanLack(d.paint?.[c])]).filter(e => e[1]));
    this.medals = Object.fromEntries(TRACKS.map(t => [t.id, int(d.medals?.[t.id], 0, 3)]));
    // Offene Welt: Sterne je Blitzer und Schanze, gefundene Tafeln und Orte, beste Plätze, letzter Standort
    const w = d.world ?? {}, map = (o, hi) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 99).map(([k, v]) => [k, int(v, 0, hi)])), ids = a => [...new Set(Array.isArray(a) ? a.filter(v => typeof v === 'string' || Number.isInteger(v)) : [])].slice(0, 99); this.world = { cams: map(w.cams, 3), jumps: map(w.jumps, 3), boards: ids(w.boards), places: ids(w.places), races: map(w.races, 6), pos: Array.isArray(w.pos) && w.pos.length === 3 && w.pos.every(Number.isFinite) ? w.pos : null };
    this.tasks = (Array.isArray(d.tasks) ? d.tasks : []).filter(t => t && taskById(t.id)).slice(0, 3).map(t => ({ id: t.id, v: Math.max(0, +t.v || 0) })); this.fill();
    const c = d.cup; this.cup = c && Array.isArray(c.points) && c.points.length === 6 ? { round: int(c.round, 0, TRACKS.length - 1), diff: c.v === 2 ? int(c.diff, 0, 9) : [3, 5, 7, 8][int(c.diff, 0, 3)], v: 2, points: c.points.map(p => int(p, 0, 999)), wx: TRACKS.map((t, i) => t.weather.includes(c.wx?.[i]) ? c.wx[i] : 'dry') } : null;
  }
  data() { const { money, xp, streak, wins, races, cups, next, owned, ups, paint, medals, tasks, cup, world, rich } = this; return { money, xp, streak, wins, races, cups, next, owned, ups, paint, medals, tasks, cup, world, rich }; }
  commit() { this.save(this.data()); }
  get level() { return levelAt(this.xp); }
  // Anteil bis zum nächsten Level
  get progress() { const n = this.level; return (this.xp - need(n)) / (need(n + 1) - need(n)); }
  has(car) { return this.owned.includes(car); }
  // Warum ein Auto nicht kaufbar ist: 'owned', 'code', 'money' oder null
  block(car) { const s = SHOP[car]; return !s || this.has(car) ? 'owned' : s.code ? 'code' : this.money < s.price ? 'money' : null; }
  buy(car) { if (this.block(car)) return false; this.money -= SHOP[car].price; this.owned.push(car); this.commit(); return true; }
  jackpot() { if (this.rich || !this.owned.some(c => SHOP[c].code)) return; this.rich = true; this.money = Math.max(this.money, JACKPOT); }
  // Geheimcode einlösen: liefert das freigeschaltete Auto oder null
  redeem(text) { const t = String(text).trim(), car = Object.keys(SHOP).find(c => SHOP[c].code && SHOP[c].code === codeSum(t)); if (!car) return null; if (!this.has(car)) { this.owned.push(car); this.jackpot(); this.commit(); } return car; }
  lacquer(car, p) { p = cleanLack(p); if (!p || !this.has(car) || this.money < LACK) return false; this.money -= LACK; this.paint[car] = p; this.commit(); return true; }
  upgrade(car, up) { if (!this.has(car) || !UPS.some(u => u.id === up)) return false; const p = upPrice(car, up, this.ups[car][up]); if (p == null || p > this.money) return false; this.money -= p; this.ups[car][up]++; this.commit(); return true; }
  fill() { while (this.tasks.length < 3) { const t = TASKS[this.next++ % TASKS.length]; if (!this.tasks.some(o => o.id === t.id)) this.tasks.push({ id: t.id, v: 0 }); } }
  taskPay(t) { return round(t.pay * (1 + .1 * (this.level - 1))); }
  list() { return this.tasks.map(t => { const d = taskById(t.id); return { ...d, v: Math.min(t.v, d.n), pay: this.taskPay(d) }; }); }
  run(e, out) { for (const t of this.tasks) { const d = taskById(t.id), g = d.f(e) || 0; t.v = d.best ? Math.max(t.v, g) : t.v + g; if (t.v >= d.n) { out.push([`Aufgabe: ${d.text}`, this.taskPay(d)]); t.done = 1; } } this.tasks = this.tasks.filter(t => !t.done); this.fill(); }
  // Ergebnis eines Rennens: e = { pos, km, laps, diff, weather, track, clean, fastest, top }. Liefert die Abrechnung
  finish(e) {
    const before = this.level, out = [], base = 260 * e.km * DIFF[e.diff] * WX[e.weather]; this.races++;
    out.push([e.pos === 1 ? 'Siegprämie' : `Platz ${e.pos}`, round(base * POS[e.pos - 1])]); if (e.fastest) out.push(['Schnellste Runde', round(base * .12)]); if (e.clean) out.push(['Ohne Ausritt', round(base * .1)]);
    if (e.pos === 1) { this.wins++; this.streak++; if (this.streak > 1) out.push([`Serie: ${this.streak} Siege`, round(base * Math.min(.25, .05 * (this.streak - 1)))]); } else this.streak = 0;
    this.run(e, out); const xp = Math.round(30 * e.km * DIFF[e.diff] * (.4 + .6 * POS[e.pos - 1])); return this.book(out, xp, before);
  }
  book(out, xp, before) { this.xp += xp; const had = this.money, sum = out.reduce((a, l) => a + l[1], 0); this.money += sum; const level = this.level, r = { lines: out, sum, xp, level: level > before ? level : 0, unlocked: Object.keys(SHOP).filter(c => !SHOP[c].code && SHOP[c].price > had && SHOP[c].price <= this.money && !this.has(c)) }; this.commit(); return r; }
  // Verdienst in der offenen Welt: ein Posten, sofort gutgeschrieben
  gain(text, cr, xp = 0) { const before = this.level; return this.book([[text, Math.round(cr)]], Math.round(xp), before); }
  // Zeitfahren: medal 0..3 (Bronze, Silber, Gold); jede Medaille zahlt je Strecke einmal
  record(track, medal) { const before = this.level, out = [], old = this.medals[track] ?? 0; for (let m = old + 1; m <= medal; m++) out.push([`${['', 'Bronze', 'Silber', 'Gold'][m]} auf ${trackById(track).name}`, [0, 1500, 3000, 6000][m]]); this.medals[track] = Math.max(old, medal); this.run({ record: 1 }, out); return this.book(out, 40, before); }
  // Meisterschaft über alle Strecken
  startCup(diff, rnd = Math.random) { this.cup = { round: 0, diff: int(diff, 0, 9), v: 2, points: [0, 0, 0, 0, 0, 0], wx: TRACKS.map(t => rnd() < .6 ? 'dry' : t.weather[Math.floor(rnd() * t.weather.length)]) }; this.commit(); }
  // order: Fahrernummern (0 = Spieler) in Zielreihenfolge
  cupRace(order) {
    const c = this.cup; order.forEach((n, i) => c.points[n] += POINTS[i] ?? 0); const table = c.points.map((p, i) => [i, p]).sort((a, b) => b[1] - a[1] || a[0] - b[0]); if (++c.round < TRACKS.length) { this.commit(); return { table, done: false }; }
    const pos = table.findIndex(t => t[0] === 0) + 1, prize = round((CUP_PRIZE[pos - 1] ?? 1000) * DIFF[c.diff]); this.money += prize; if (pos === 1) this.cups++; this.cup = null; this.commit(); return { table, done: true, pos, prize };
  }
}
