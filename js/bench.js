// Messmodus: ?bench=1 fährt feste Kamerafahrten ab und zeigt Bildzeiten, Zeichenaufrufe, Dreiecke und GPU-Zeit.
//   &gfx=0..3   Grafikstufe (Niedrig, Mittel, Hoch, Ultra), sonst Ultra
//   &ort=hochwald oder &ort=stadt   nur diesen Ort messen, sonst beide nacheinander
//   &ohne=flakes,...   einzelne Effekte weglassen, um ihren Preis zu messen: flakes, blur, haze, rauch, wellen
// Jede Messung zeichnet dieselben Bilder: feste Zeitschritte, fester Zufall, Autos auf Schienen, volle Auflösung ohne Anpassung.
// Eigene Einstellungen und Spielstand werden weder gelesen noch verändert.
const q = new URLSearchParams(globalThis.location?.search ?? ''), TIERS = ['Niedrig', 'Mittel', 'Hoch', 'Ultra'];
const city = q.get('ort') === 'stadt', gfx = /^[0-3]$/.test(q.get('gfx')) ? q.get('gfx') : '3';
export const without = name => (q.get('ohne') ?? '').split(',').includes(name);
export const BENCH = q.get('bench') === '1' ? { both: !q.has('ort'), more: q.has('folge'), city, gfx, track: city ? 'welt' : 'hochwald', set: { track: city ? 'welt' : 'hochwald', mode: city ? 'roam' : 'race', gfx, gfxV: 1, blur: true, mir: true, fps: false, voice: false, vol: 0, cam: 0 } } : null;
if (BENCH) Date.now = () => 1; // Startwert für Verkehr und Fußgänger

const WARM = 45, SHOTS = 300, STEP = 1 / 60, STOPS = 10, REPEAT = 4;
// Abschnitte: Anteil der Strecke, Tempo in m/s, Kamera (0 nah, 1 weit, 2 Cockpit), Bremsen und Reifenqualm
const RUNS = city
  ? [{ name: 'Stadt trocken', wx: 'dry', parts: [{ at: .05, v: 18, cam: 0 }, { at: .3, v: 14, cam: 1, slide: true }, { at: .55, v: 18, cam: 2 }, { at: .8, v: 22, cam: 0 }] }]
  : ['dry', 'rain'].map(wx => ({ name: 'Hochwaldring ' + (wx === 'dry' ? 'trocken' : 'Regen'), wx, parts: [{ at: 0, v: 45, cam: 0 }, { at: .22, v: 38, cam: 0, slide: true }, { at: .5, v: 50, cam: 2 }, { at: .76, v: 60, cam: 1 }] }));

const mean = a => a.reduce((s, v) => s + v, 0) / a.length, sorted = a => [...a].sort((x, y) => x - y), next = () => new Promise(requestAnimationFrame);
const de = (v, n = 1) => v == null ? '–' : v.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });

// GPU-Zeit je Bild. Die Erweiterung fehlt in Safari und Firefox; Ergebnisse kommen einige Bilder später an
class GpuTimer {
  constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.open = []; this.ms = []; }
  begin() { if (this.x) this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.q = this.gl.createQuery()); }
  end(keep) { if (!this.x) return; this.gl.endQuery(this.x.TIME_ELAPSED_EXT); this.open.push([this.q, keep]); this.poll(); }
  poll() {
    const { gl, x } = this; if (gl.getParameter(x.GPU_DISJOINT_EXT)) { for (const [o] of this.open) gl.deleteQuery(o); this.open = []; return; }
    while (this.open.length && gl.getQueryParameter(this.open[0][0], gl.QUERY_RESULT_AVAILABLE)) { const [o, keep] = this.open.shift(), ms = gl.getQueryParameter(o, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(o); if (keep) this.ms.push(ms); }
  }
  async take() { for (let i = 0; this.open.length && i < 90; i++) { await next(); this.poll(); } const l = this.ms; this.ms = []; return l; }
}

export async function runBench(g) {
  const { renderer, cars } = g, gl = renderer.getContext(), dom = document.createElement('div'), timer = new GpuTimer(gl), info = renderer.info; let hidden = document.hidden;
  dom.id = 'bench'; dom.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:50;background:#14181c;color:#fff;border-radius:6px;padding:10px 18px;font-variant-numeric:tabular-nums'; document.body.append(dom);
  for (const e of ['keydown', 'keyup', 'pointerdown', 'click']) addEventListener(e, v => { if (!dom.contains(v.target)) { v.stopImmediatePropagation(); v.preventDefault(); } }, true);
  document.addEventListener('visibilitychange', () => { hidden ||= document.hidden; });
  // Bei jedem Lauf derselbe Zufall für Qualm, Funken und Flammen
  let seed = 1; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // Alle Autos auf Bild n des Abschnitts setzen, das eigene hinten
  const place = (p, n) => {
    const { T } = g; g.active.forEach((c, i) => {
      const k = c.car, marks = c.marks, s = p.at * T.L + p.v * n * STEP + i * 8; g.put(c, s, i ? (i % 2 ? 2.6 : -2.6) : 0, p.v); c.marks = marks; c.prog = s; c.brake = p.slide ? .8 : 0; k.thr = p.slide ? 0 : .8; k.rpm = 5200;
      k.w.forEach((w, j) => { w.rot += p.v / k.spec.R * STEP; if (p.slide && j > 1) { w.slip = 2.2; w.Fz = 3200; } });
    });
    if (g.roam) for (let i = 0; i < 2; i++) g.roam.life(STEP / 2, cars[0].car); g.clock += STEP;
  };
  const start = p => { g.set.cam = p.cam; g.look.yaw = g.look.pitch = 0; for (const c of cars) c.marks = [0, 0, 0, 0]; g.jump(); place(p, 0); g.render(STEP, 1); g.world.stream?.(g.cam.position, 0, true); };
  const pixel = new Uint8Array(4), finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // wartet, bis die Grafikkarte fertig ist

  const rows = [];
  for (const [r, run] of RUNS.entries()) {
    seed = 1; document.getElementById('w-' + run.wx).checked = true; g.begin(); g.count = 0; g.clock = 60; g.quality(+BENCH.gfx); g.lv = 0; info.autoReset = false;
    const raf = [], cpu = [], calls = [], tris = []; let slow = null;
    for (const [m, p] of run.parts.entries()) {
      start(p); let last = await next();
      for (let n = 0; n < WARM + SHOTS; n++) {
        const on = n >= WARM; if (n % 30 === 0) dom.textContent = `Messung läuft: ${run.name}, Teil ${m + 1} von ${run.parts.length}. Bitte Fenster im Vordergrund lassen.`;
        const t = performance.now(); info.reset(); timer.begin(); place(p, n); g.render(STEP, 1); timer.end(on); const c = performance.now() - t, now = await next();
        if (on) { raf.push(now - last); cpu.push(c); calls.push(info.render.calls); tris.push(info.render.triangles); if (!slow || now - last > slow[0]) slow = [now - last, m + 1]; } last = now;
      }
    }
    // Zweiter Durchgang ohne Bildschirmtakt: mehrere Bilder zeichnen, dann auf die Grafikkarte warten. So zählt die echte Arbeit auch unter 16,7 ms
    const gpu = await timer.take(), work = [];
    for (const p of run.parts) { start(p); for (let s = 0; s < STOPS; s++) { dom.textContent = `Messung läuft: ${run.name}, reine Rechenzeit`; const n = WARM + s * SHOTS / STOPS; for (let i = 0; i < 2; i++) { place(p, n + i); g.render(STEP, 1); } finish(); const t = performance.now(); for (let i = 0; i < REPEAT; i++) { place(p, n + 2 + i); g.render(STEP, 1); } finish(); work.push((performance.now() - t) / REPEAT); await next(); } }
    const o = sorted(raf); rows.push({ name: run.name, mean: mean(raf), p99: o[Math.floor(o.length * .99)], worst: slow[0], part: slow[1], work: mean(work), workMax: Math.max(...work), cpu: mean(cpu), gpu: gpu.length ? mean(gpu) : null, gpuMax: gpu.length ? sorted(gpu)[Math.floor(gpu.length * .99)] : null, calls: mean(calls), tris: mean(tris), trisMax: Math.max(...tris) });
  }

  const x = gl.getExtension('WEBGL_debug_renderer_info'), card = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)), soft = /swiftshader|llvmpipe|software|basic render/i.test(card);
  let all = { rows, hidden }; if (BENCH.more) try { const o = JSON.parse(decodeURIComponent(location.hash.slice(1))); all = { rows: [...o.rows, ...rows], hidden: o.hidden || hidden }; } catch { }
  if (BENCH.both) { location.replace(`${location.pathname}?bench=1&gfx=${BENCH.gfx}&ort=stadt&folge=1${q.has('ohne') ? '&ohne=' + encodeURIComponent(q.get('ohne')) : ''}#${encodeURIComponent(JSON.stringify(all))}`); return all; }
  report(dom, all, { card, soft, tier: TIERS[+BENCH.gfx], w: gl.drawingBufferWidth, h: gl.drawingBufferHeight, timer: !!timer.x }); return all;
}

const COLS = [['Abschnitt', r => r.name], ['Bildzeit Mittel', r => de(r.mean) + ' ms'], ['1 % langsamste ab', r => de(r.p99) + ' ms'], ['Schlechteste', r => `${de(r.worst)} ms (Teil ${r.part})`], ['Rechenzeit Mittel', r => de(r.work, 2) + ' ms'], ['Rechenzeit max.', r => de(r.workMax, 2) + ' ms'], ['davon Prozessor', r => de(r.cpu, 2) + ' ms'], ['GPU-Zeit Mittel', r => r.gpu == null ? 'nicht verfügbar' : de(r.gpu, 2) + ' ms'], ['GPU-Zeit 99 %', r => r.gpuMax == null ? 'nicht verfügbar' : de(r.gpuMax, 2) + ' ms'], ['Draw Calls', r => de(r.calls, 0)], ['Dreiecke', r => de(r.tris / 1e6, 2) + ' Mio.'], ['Dreiecke max.', r => de(r.trisMax / 1e6, 2) + ' Mio.']];
function report(dom, { rows, hidden }, m) {
  const version = document.querySelector('meta[name=version]').content, head = `Messung ${version}, Stufe ${m.tier}${q.get('ohne') ? ` ohne ${q.get('ohne')}` : ''}, ${m.w} × ${m.h} Bildpunkte, ${m.card}`, warn = [m.soft && 'Achtung: Der Browser rechnet ohne Grafikkarte. Diese Werte zählen nicht.', hidden && 'Achtung: Das Fenster war zeitweise im Hintergrund. Bitte noch einmal messen.', !m.timer && 'Dieser Browser gibt keine GPU-Zeit heraus. In Chrome ist sie meist verfügbar; die Rechenzeit gilt trotzdem.'].filter(Boolean);
  const text = [head, ...warn, ...rows.map(r => '\n' + COLS.map(([n, f]) => `${n}: ${f(r)}`).join('\n')), '', navigator.userAgent].join('\n');
  dom.style.cssText = 'position:fixed;inset:0;z-index:50;background:#fff;color:#14181c;overflow:auto;padding:28px clamp(18px,4vw,56px);font-variant-numeric:tabular-nums'; dom.textContent = '';
  const add = (tag, t, to = dom) => { const e = document.createElement(tag); if (t != null) e.textContent = t; to.append(e); return e; };
  add('h1', 'Messung fertig').style.margin = '0'; add('p', head); for (const w of warn) add('p', w).style.cssText = 'color:#c9201a;font-weight:700';
  const t = add('table'); t.style.cssText = 'border-collapse:collapse;margin:12px 0'; for (const [n, f] of COLS) { const tr = add('tr', null, t); [add('th', n, tr), ...rows.map(r => add(n === 'Abschnitt' ? 'th' : 'td', f(r), tr))].forEach((c, i) => { c.style.cssText = `padding:6px 22px 6px 0;border-bottom:1px solid #ccd0cc;text-align:${i ? 'right' : 'left'}`; }); }
  const b = add('button', 'Werte kopieren'), box = add('textarea', text); b.type = 'button'; b.className = 'go'; b.style.cssText = 'padding:12px 24px;margin:8px 0;display:block'; box.readOnly = true; box.style.cssText = 'width:100%;max-width:760px;height:220px;font:14px/1.4 monospace;display:block';
  b.onclick = async () => { try { await navigator.clipboard.writeText(text); } catch { box.select(); document.execCommand('copy'); } b.textContent = 'Kopiert'; };
  add('p', 'Bildzeit: Abstand zwischen zwei Bildern, nie kürzer als der Bildschirmtakt. Rechenzeit: reine Arbeit je Bild ohne diesen Takt, daran zeigt sich, was ein Effekt kostet.').style.maxWidth = '760px';
  window.__bench = { rows, text };
}
