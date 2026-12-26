// Browsertest: node test/browser.cjs [Ausgabeordner] (Server muss laufen)
const { chromium } = require('playwright'), out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', e => console.log('PAGEERROR', e.stack)); p.on('console', m => { if (m.type() === 'error' || /THREE|shader/i.test(m.text())) console.log(m.text().slice(0, 600)); });
  await p.addInitScript(() => { window.__test = true; }); await p.goto('http://localhost:5173/'); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
  const shot = async n => p.screenshot({ path: `${out}/${n}.png` });
  await p.evaluate(() => { __game.render(.016); }); await shot('menu');
  const go = (s, cam) => p.evaluate(([s, cam]) => { const g = __game; g.set.cam = cam; for (let i = 0; i < s * 120; i++) { g.tick(); if (i % 8 === 0 && i > s * 120 - 900) { g.cars.forEach(c => c.pos); } } const k = g.renderer.info; for (let i = 0; i < 12; i++) { g.tick(); g.tick(); g.render(.016); } return { st: g.state, clock: g.clock.toFixed(1), laps: g.cars.map(c => c.lap), calls: k.render.calls, tris: k.render.triangles, v: g.cars[0].car.u.toFixed(1) }; }, [s, cam]);
  await p.evaluate(() => { window.__auto = true; document.getElementById('l-1').click(); __game.begin(); });
  console.log(await go(4, 0)); await shot('grid'); console.log(await go(14, 0)); await shot('race1'); console.log(await go(16, 1)); await shot('race2'); console.log(await go(20, 2)); await shot('hood');
  console.log(await go(110, 0)); await p.evaluate(() => { for (let i = 0; i < 40; i++) __game.render(.016); }); await shot('result');
  await p.evaluate(() => { document.getElementById('tomenu').click(); document.getElementById('m-time').click(); __game.begin(); }); console.log(await go(170, 0)); console.log(await go(20, 0)); await shot('time');
  await p.evaluate(() => { window.__auto = false; __game.begin(); __game.keys.KeyW = true; }); console.log('Tastatur', await go(5, 0)); await p.evaluate(() => { __game.keys.KeyA = true; }); console.log(await go(1.2, 0)); await shot('kbd');
  await p.setViewportSize({ width: 700, height: 640 }); await p.evaluate(() => { __game.render(.016); }); await shot('small'); await b.close();
})();
