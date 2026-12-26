// Anzeigengröße: node test/hud.cjs <ordner> (Server muss laufen). Prüft Regler und Überdeckungen
const { chromium } = require('playwright'), out = process.argv[2] || '.'; let bad = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => ok(false, e.message));
  await p.addInitScript(() => { window.__test = true; }); await p.goto('http://localhost:5173/'); await p.waitForFunction(() => window.__game, null, { timeout: 30000 });
  await p.evaluate(() => { const r = __game.renderer, f = r.render; window.__real = on => { r.render = on ? f : () => {}; }; __real(false); __game.begin(); __game.render(.1); });
  await p.keyboard.press('Escape'); ok(await p.isVisible('#phud'), 'Regler in der Pause');
  const set = v => p.evaluate(v => { const e = document.querySelector('#phud input'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v), w = () => p.evaluate(() => document.getElementById('dash').getBoundingClientRect().width);
  const base = await w();
  for (const [vw, vh] of [[1280, 720], [1440, 790], [1512, 860], [1728, 1000], [1920, 1080], [900, 620], [700, 640]]) { await p.setViewportSize({ width: vw, height: vh }); for (const v of [60, 100, 150, 200, 250]) { await set(v); await p.waitForTimeout(50);
    const hit = await p.evaluate(() => { document.getElementById('delta').hidden = false; const n = ['times', 'board', 'map', 'dash', 'mirror', 'delta'], r = n.map(i => document.getElementById(i).getBoundingClientRect()), o = []; r.forEach((a, i) => { if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) o.push(n[i] + ' außerhalb'); r.forEach((c, j) => { if (j > i && !(n[i] === 'board' && n[j] === 'delta') /* nie gleichzeitig: Rennen bzw. Zeitfahren */ && a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom) o.push(n[i] + '/' + n[j]); }); }); return o; });
    const real = await p.evaluate(() => [document.querySelector('#phud output').textContent, document.querySelector('#phud ~ .hudnote').hidden]); if (vw >= 1440) ok(real[0] === v + ' %', `${vw}x${vh} erreicht ${v} %`); else if (v === 250) ok(!real[1], `${vw}x${vh} Grenze ${real[0]} mit Hinweis`);
    ok(!hit.length, `${vw}x${vh} ${v} %: ` + (hit.join(', ') || 'keine Überdeckung')); } }
  await p.setViewportSize({ width: 1440, height: 790 });
  for (const v of [60, 250]) { await set(v); await p.waitForTimeout(50); const q = await w() / base; ok(q > v / 100 - .02 && q < v / 100 + .02, `Tacho bei ${v} %: Faktor ${q.toFixed(2)}`); await p.evaluate(() => { document.getElementById('delta').hidden = true; document.getElementById('pause').hidden = true; __real(true); __game.render(.001); __real(false); }); await p.screenshot({ path: `${out}/hud${v}.png` }); }
  await p.reload(); await p.waitForFunction(() => window.__game); ok(await p.evaluate(() => __game.set.hud === 250 && document.querySelector('#menu .hudsize').value === '250'), 'Größe bleibt nach Neuladen gespeichert');
  await b.close(); process.exit(bad ? 1 : 0); })();
