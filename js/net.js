// Online-Rennen: Sternnetz über WebRTC. Der Gastgeber verwaltet Lobby und Start,
// leitet Fahrzeugdaten weiter und rechnet die KI. PeerJS vermittelt nur den Verbindungsaufbau.
import { cleanWeather } from './weather.js';
import { cleanCar } from './cars.js';
import { TRACK, WORLD, cleanTrack as ring } from './tracks.js';
import { cleanLack } from './career.js';
const cleanTrack = id => id === WORLD.id ? id : ring(id);
const PREFIX = 'hochwaldring-v6-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 6, SILENT = 12000;
let lib; const load = () => lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; no(new Error('lib')); }; document.head.append(s); });
const cleanName = n => String(n ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 14) || 'Gast', cleanCol = c => Math.min(5, Math.max(0, c | 0));
const okState = a => Array.isArray(a) && a.length === 23 && a.every(Number.isFinite);
export const cleanCode = c => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const TEXT = { 'peer-unavailable': 'Unter diesem Code ist kein Rennen offen.', 'browser-incompatible': 'Dein Browser unterstützt keine Direktverbindungen.', lib: 'Online-Modul konnte nicht geladen werden.' };

export class Net {
  // In der offenen Welt fährt jeder frei; Wetter und Ampeln gelten für alle, Rennen (ev) starten gemeinsam. ask(m): ein Mitspieler möchte ein Rennen starten
  // cb: roster(), start(msg), state(array), track(id) bei anderer Strecke, left(id), lobby(), end(text)
  constructor(cb) { this.cb = cb; this.players = []; this.conns = new Map(); this.offset = 0; this.rtt = Infinity; this.racing = false; this.id = -1; this.next = 1; this.wx = 'dry'; }
  now() { return performance.now() + this.offset; }
  async open(id) {
    const Peer = await load(); if (this.dead) throw new Error('left');
    return new Promise((ok, no) => {
      const p = this.peer = new Peer(id, { debug: 0, ...window.__peer }), to = setTimeout(() => no(new Error('timeout')), 15000);
      p.on('open', () => { clearTimeout(to); ok(p); });
      p.on('error', e => { clearTimeout(to); no(e); if (e.type === 'peer-unavailable') this.fail(TEXT[e.type]); });
      p.on('disconnected', () => { if (!this.dead) setTimeout(() => { if (!this.dead && !p.destroyed) try { p.reconnect(); } catch { } }, 2000); });
    });
  }
  async host(name, color, car, paint) {
    this.isHost = true; this.id = 0;
    for (let n = 0; ; n++) { this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), v => ABC[v % ABC.length]).join(''); try { await this.open(PREFIX + this.code); break; } catch (e) { this.peer?.destroy(); if (e.type !== 'unavailable-id' || n > 3) throw e; } }
    this.players = [{ id: 0, name: cleanName(name), color: cleanCol(color), car: cleanCar(car), paint: cleanLack(paint) }];
    this.peer.on('connection', c => { c.on('data', m => this.fromClient(c, m)); c.on('close', () => this.drop(c)); c.on('error', () => this.drop(c)); });
    this.timer = setInterval(() => { for (const [c, p] of this.conns) if (performance.now() - p.seen > SILENT) { c.close(); this.drop(c); } }, 1000);
    this.cb.roster();
  }
  async join(code, name, color, car, paint) {
    this.code = code; await this.open(); if (this.dead) return;
    const c = this.up = this.peer.connect(PREFIX + code, { reliable: false, serialization: 'json' }); this.seen = performance.now();
    c.on('open', () => { this.linked = true; this.seen = performance.now(); c.send({ k: 'hi', name: cleanName(name), color: cleanCol(color), car: cleanCar(car), paint: cleanLack(paint) }); for (let i = 0; i < 6; i++) setTimeout(() => this.ping(), i * 150); });
    c.on('data', m => this.fromHost(m)); c.on('close', () => this.fail('Verbindung zum Gastgeber verloren.')); c.on('error', () => this.fail('Verbindung fehlgeschlagen.'));
    this.timer = setInterval(() => { this.ping(); if (performance.now() - this.seen > (this.linked ? SILENT : 20000)) this.fail(this.linked ? 'Verbindung zum Gastgeber verloren.' : 'Keine Direktverbindung möglich. Vermutlich blockiert sie eines der beiden Netze.'); }, 1000);
  }
  freeColor(want) { const used = this.players.map(p => p.color); return used.includes(want) ? [0, 1, 2, 3, 4, 5].find(c => !used.includes(c)) ?? want : want; }
  ping() { if (this.up?.open) this.up.send({ k: 'p', t: performance.now() }); }
  fromClient(c, m) {
    if (!m || typeof m !== 'object') return; const p = this.conns.get(c);
    if (m.k === 'hi' && !p) { if (this.conns.size + 1 >= MAX) { c.send({ k: 'full' }); setTimeout(() => c.close(), 500); return; } const n = { id: this.next++, name: cleanName(m.name), color: this.freeColor(cleanCol(m.color)), car: cleanCar(m.car), paint: cleanLack(m.paint), seen: performance.now() }; this.conns.set(c, n); this.players.push(n); this.roster(); return; }
    if (m.k === 'p' && Number.isFinite(m.t)) return void c.send({ k: 'q', t: m.t, h: performance.now() }), p && (p.seen = performance.now());
    if (!p) return; p.seen = performance.now(); if (m.k === 'car') { p.car = cleanCar(m.car); p.paint = cleanLack(m.paint); return this.roster(); }
    if (m.k === 'ev') return this.cb.ask?.({ ev: String(m.ev).slice(0, 12), laps: Math.min(9, Math.max(1, m.laps | 0)), diff: Math.min(3, Math.max(0, m.diff | 0)) }, p); if (m.k === 'quit') return this.gone(p.id);
    if (m.k === 's' && Array.isArray(m.a) && okState(m.a[0])) { const a = m.a[0]; a[0] = p.id; for (const o of this.conns.keys()) if (o !== c && o.open) o.send({ k: 's', a: [a] }); this.cb.state(a); }
  }
  fromHost(m) {
    if (!m || typeof m !== 'object' || this.dead) return; this.seen = performance.now();
    if (m.k === 'q') { const now = performance.now(), r = now - m.t; if (r <= this.rtt * 1.05 + .5 && Number.isFinite(m.h)) { this.rtt = Math.min(r, this.rtt); this.offset = m.h + r / 2 - now; } }
    else if (m.k === 's' && Array.isArray(m.a)) { for (const a of m.a) if (okState(a)) this.cb.state(a); }
    else if (m.k === 'r' && Array.isArray(m.players)) { if (cleanTrack(m.track) !== TRACK.id) return void this.cb.track(cleanTrack(m.track)); this.id = m.you | 0; this.wx = cleanWeather(m.wx); this.racing = !!m.racing; this.players = m.players.slice(0, MAX).map(p => ({ id: p.id | 0, name: cleanName(p.name), color: cleanCol(p.color), car: cleanCar(p.car), paint: cleanLack(p.paint) })); this.cb.roster(); }
    else if (m.k === 'start' && Array.isArray(m.grid) && Number.isFinite(m.t0)) { this.racing = true; this.cb.start({ t0: m.t0, ev: typeof m.ev === 'string' ? m.ev.slice(0, 12) : null, weather: cleanWeather(m.weather), laps: Math.min(99, Math.max(1, m.laps | 0)), diff: Math.min(3, Math.max(0, m.diff | 0)), grid: m.grid.slice(0, MAX).map(g => ({ id: g.id | 0, ai: Math.min(5, Math.max(0, g.ai | 0)), name: cleanName(g.name), color: cleanCol(g.color), car: cleanCar(g.car), paint: cleanLack(g.paint) })) }); }
    else if (m.k === 'left') this.cb.left(m.id | 0); else if (m.k === 'lobby') { this.racing = false; this.cb.lobby(); } else if (m.k === 'full') this.fail('Das Rennen ist voll (6 Fahrer).');
  }
  roster() { const players = this.players.map(({ id, name, color, car, paint }) => ({ id, name, color, car, paint })); for (const [c, p] of this.conns) if (c.open) c.send({ k: 'r', players, you: p.id, racing: this.racing, wx: this.wx, track: TRACK.id }); this.cb.roster(); }
  // Autowahl in der Lobby ändern
  setCar(car, paint = null) { const p = this.players.find(p => p.id === this.id); if (!p || p.car === car && JSON.stringify(p.paint ?? null) === JSON.stringify(paint)) return; p.car = car; p.paint = paint; if (this.isHost) this.roster(); else if (this.up?.open) this.up.send({ k: 'car', car, paint }); }
  weather(wx) { if (!this.isHost || this.wx === wx) return; this.wx = wx; this.roster(); }
  // Rennen in der offenen Welt: Der Gastgeber startet, Gäste bitten ihn darum
  ask(m) { if (this.isHost) this.cb.ask?.(m, null); else if (this.up?.open) this.up.send({ k: 'ev', ...m }); }
  gone(id) { this.all({ k: 'left', id }); this.cb.left(id); }
  quit() { if (!this.isHost && this.up?.open) this.up.send({ k: 'quit' }); }
  all(m) { for (const c of this.conns.keys()) if (c.open) c.send(m); }
  start(m) { this.racing = true; this.all({ k: 'start', ...m }); this.cb.start(m); }
  lobby() { this.racing = false; this.all({ k: 'lobby' }); this.cb.lobby(); }
  send(a) { if (this.isHost) this.all({ k: 's', a }); else if (this.up?.open) this.up.send({ k: 's', a }); }
  drop(c) { const p = this.conns.get(c); if (!p || this.dead) return; this.conns.delete(c); this.players = this.players.filter(o => o !== p); this.all({ k: 'left', id: p.id }); this.cb.left(p.id); this.roster(); }
  fail(t) { if (this.dead) return; this.leave(); this.cb.end(t); }
  leave() { this.dead = true; clearInterval(this.timer); this.peer?.destroy(); }
  static text(e) { return TEXT[e?.type] ?? TEXT[e?.message] ?? 'Der Vermittlungsserver ist nicht erreichbar. Versuch es später noch einmal.'; }
}
