// Messmodus: node test/bench.cjs (Server auf 5173). Verkürzter Lauf ohne Grafikkarte: läuft durch, zeichnet jedes Mal dasselbe, lässt Einstellungen in Ruhe.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n); };
  const run = async query => {
    const p = await (await b.newContext({ viewport: { width: 240, height: 160 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/THREE\.|GL_INVALID|shader error/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
    await p.addInitScript(() => { localStorage.setItem('hochwald.set', '{"track":"kueste","gfx":"1","gfxV":1,"mode":"time"}'); });
    await p.route('**/bench.js*', async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace('WARM = 45, SHOTS = 300', 'WARM = 2, SHOTS = 4').replace('STOPS = 10, REPEAT = 4', 'STOPS = 1, REPEAT = 1') }); });
    await p.goto('http://localhost:5173/?bench=1' + query); await p.waitForFunction(() => window.__bench, null, { timeout: 170000 });
    return { errs, ...await p.evaluate(() => ({ rows: __bench.rows, text: __bench.text, lv: __game.lv, tier: __game.tier, set: localStorage.getItem('hochwald.set'), keys: Object.keys(localStorage).length })) };
  };
  const [all, one] = await Promise.all([run('&gfx=0'), run('&gfx=0&ort=stadt')]), same = (x, y) => ['calls', 'tris', 'trisMax'].every(k => Math.abs(x[k] / y[k] - 1) < .01); // Blinker des Verkehrs folgen der echten Uhr
  ok('beide Orte nacheinander: ' + all.rows.map(r => r.name).join(', '), all.rows.length === 3); ok('nur ein Ort', one.rows.length === 1 && one.rows[0].name === 'Stadt trocken');
  ok(`gleiche Bilder bei jedem Lauf (${all.rows[2].calls} und ${one.rows[0].calls} Draw Calls, ${all.rows[2].tris} und ${one.rows[0].tris} Dreiecke)`, same(all.rows[2], one.rows[0])); ok('volle Auflösung, gewählte Stufe', one.lv === 0 && one.tier === 0);
  ok('eigene Einstellungen unverändert', one.set === '{"track":"kueste","gfx":"1","gfxV":1,"mode":"time"}' && one.keys === 1); ok('Software-Rendering wird als ungültig gemeldet', /ohne Grafikkarte/.test(one.text)); ok('keine Fehler ' + [...all.errs, ...one.errs].slice(0, 3).join(' | '), !all.errs.length && !one.errs.length);
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
