// Startplätze, Umsehen, Rückspiegel: node test/features.cjs <ordner> (Server muss laufen)
const { chromium } = require('playwright'), out = process.argv[2] || '.'; let bad = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', e => ok(false, e.message + e.stack)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) || /THREE|shader/i.test(m.text())) ok(false, m.text().slice(0, 900)); });
  await p.addInitScript(() => { window.__test = true; window.__pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })) }; navigator.getGamepads = () => [window.__pad]; });
  await p.goto('http://localhost:5173/'); await p.waitForFunction(() => window.__game, null, { timeout: 30000 });
  // Ohne Grafikkarte ist Zeichnen langsam: Logik läuft mit stillgelegtem Renderer, nur Bilder werden wirklich gezeichnet
  await p.evaluate(() => { const r = __game.renderer, f = r.render; window.__real = on => { r.render = on ? f : () => {}; }; __real(false); });
  const run = (t, n = 1) => p.evaluate(([t, n]) => { for (let i = 0; i < t * 120; i++) __game.tick(); for (let i = 0; i < n; i++) __game.render(.5); }, [t, n]);
  const shot = async n => { const t = Date.now(); await p.evaluate(() => { __real(true); __game.render(.001); __real(false); }); await p.screenshot({ path: `${out}/${n}.png` }); console.log('     Bild', n, Date.now() - t, 'ms'); };
  const lat = () => p.evaluate(() => __game.cars.map(c => +c.car.q.lat.toFixed(2)));
  await run(0); await shot('menu'); await p.evaluate(() => __game.begin()); const a = await lat(); ok(a.every(v => Math.abs(Math.abs(v) - 3) < .1), 'Aufstellung ' + a);
  await run(5); await shot('start'); await p.evaluate(() => { while (__game.clock === 0) __game.tick(); }); await run(.5); const c = await lat(); ok(c.every((v, i) => !i || Math.abs(v - a[i]) < .4), '0,5 s nach Start noch auf der Spur ' + c);
  await run(3); const l3 = await lat(); ok(l3.every(v => Math.abs(v) < 6.5), '3,5 s nach Start ' + l3);
  const dir = () => p.evaluate(() => { const g = __game; g.cam.updateMatrixWorld(); const e = g.cam.matrixWorld.elements, a = Math.atan2(-e[8], -e[10]) - g.cars[0].car.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); });
  for (const cam of [0, 1, 2]) { const set = v => p.evaluate(([v, cam]) => { __game.set.cam = cam; __pad.axes[2] = v; for (let i = 0; i < 4; i++) __game.render(.5); }, [v, cam]);
    await set(1); const r = await dir(); await set(-1); const l = await dir(); await set(0); const m = await dir(); ok(r < -1.5 && l > 1.5 && Math.abs(m) < .15, `Kamera ${cam}: rechts ${r.toFixed(2)}, links ${l.toFixed(2)}, Mitte ${m.toFixed(2)}`); }
  const pad = f => p.evaluate(f => { __game.set.cam = 0; __pad.buttons[11].pressed = f.back; __pad.axes[2] = f.x; __pad.axes[3] = f.y; for (let i = 0; i < 4; i++) __game.render(.5); }, f);
  await pad({ back: true, x: 0, y: 0 }); ok(Math.abs(await dir()) > 3, 'Stick gedrückt schaut nach hinten'); await shot('hinten');
  await pad({ back: false, x: 0, y: -1 }); ok(await p.evaluate(() => __game.look.pitch > .9), 'Stick hoch schaut nach oben');
  await pad({ back: false, x: 0, y: 1 }); ok(Math.abs(await dir()) > 3, 'Stick nach unten schaut nach hinten'); await p.evaluate(() => { __pad.axes[3] = 0; });
  await p.evaluate(() => { __pad.mapping = ''; __pad.id = 'Wireless Controller (Vendor: 054c)'; __pad.axes = [0, 0, 1, -1, -1, 0]; for (let i = 0; i < 4; i++) __game.render(.5); }); ok(await p.evaluate(() => Math.abs(__game.look.yaw + Math.PI / 2) < .1), 'Controller ohne Standardbelegung: Stick rechts schaut nach rechts'); await p.evaluate(() => { __pad.mapping = 'standard'; __pad.axes = [0, 0, 0, 0]; });
  // Auto links hinten muss links im Spiegel stehen
  await pad({ back: false, x: 0, y: 0 }); await p.evaluate(() => { const g = __game, q = g.cars[0].car.q; g.put(g.cars[0], q.s, 0, 0); g.put(g.cars[1], q.s - 12, 3, 0); }); await run(0, 3); ok(await p.isVisible('#mirror'), 'Rückspiegel sichtbar'); await shot('spiegel');
  await b.close(); process.exit(bad ? 1 : 0); })();
