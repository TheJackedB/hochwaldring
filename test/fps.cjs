// Bildrate: node test/fps.cjs (Server auf 5173). Prüft FPS-Anzeige und die automatische Anpassung mit gespielten Bildzeiten.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 400 } }); let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n); }; p.on('pageerror', e => ok(e.message, false));
  await p.addInitScript(() => { window.__test = true; }); await p.goto('http://localhost:5173/'); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
  const r = await p.evaluate(() => { const g = __game; g.renderer.render = () => { }; document.getElementById('g-3').click(); g.begin(); const o = {}; let t = 1e6; // Rechenzeit fällt mit der inneren Auflösung
    const L = [1, .87, .76, .66, .57, .5], run = (sec, f) => { const end = t + sec * 1000; while (t < end) { const ms = f(); t += ms; g.pace(ms, t); g.showFps(ms); } };
    const gpu = (full, hz = 60) => () => Math.max(1000 / hz, Math.ceil(full * (.15 + .85 * L[g.lv] ** 2) * hz / 1000 - .001) * 1000 / hz);
    g.lv = 0; run(20, gpu(12)); o.fast = [g.lv, g.tier, document.getElementById('fpsv').textContent];
    run(30, gpu(24)); o.mid = [g.lv, g.tier]; let ch = 0, was = g.lv; run(60, () => { if (g.lv !== was) { ch++; was = g.lv; } return gpu(24)(); }); o.calm = ch;
    g.lv = 0; run(20, () => g.tier > 2 ? 50 : 16.7); o.slow = [g.lv, g.tier];
    g.quality(3); g.lv = 1; run(20, () => 33.35); o.cap30 = [g.lv, g.tier]; document.getElementById('fps').click(); g.begin(); o.off = document.getElementById('fpsrow').hidden; return o; });
  ok('schnell genug: volle Auflösung bleibt ' + r.fast, r.fast[0] === 0 && r.fast[1] === 3); ok('FPS-Anzeige ' + r.fast[2], /^60, min\. 60$/.test(r.fast[2]));
  ok('zu langsam: Auflösung sinkt, Stufe bleibt ' + r.mid, r.mid[0] > 0 && r.mid[1] === 3); ok('kein ständiges Hin und Her, Wechsel je Minute: ' + r.calm, r.calm <= 4);
  ok('viel zu langsam: Stufe sinkt ' + r.slow, r.slow[1] === 2); ok('fester 30-Hz-Takt senkt nichts ' + r.cap30, r.cap30[0] === 0 && r.cap30[1] === 3); ok('Anzeige abschaltbar', r.off);
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
