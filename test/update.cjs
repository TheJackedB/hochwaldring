// Alter Browser-Cache: node test/update.cjs. Eigener Server mit 10 Minuten Cache wie GitHub Pages; die Dateien ändern sich zwischen zwei Besuchen
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), os = require('os');
let bad = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
(async () => {
  const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hw-')); for (const f of ['index.html', 'js', 'vendor', 'tools', 'textures']) fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(dir, u === '/' ? 'index.html' : u); if (!f.startsWith(dir) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8', 'cache-control': 'max-age=600' }); r.end(fs.readFileSync(f)); }).listen(0, '127.0.0.1'); await new Promise(r => srv.on('listening', r)); const url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: 500, height: 300 } }); await c.addInitScript(() => { window.__test = true; });
  let p = await c.newPage(); await p.goto(url); await p.waitForFunction(() => window.__game, null, { timeout: 30000 }); const v1 = await p.getAttribute('meta[name=version]', 'content'); await p.close();
  fs.appendFileSync(path.join(dir, 'js/main.js'), '\nwindow.__neu = true;\n'); execFileSync('node', [path.join(dir, 'tools/version.mjs')]);
  p = await c.newPage(); let loads = 0; p.on('load', () => loads++); await p.goto(url + '#r-ABCDE'); await p.waitForFunction(() => window.__neu, null, { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => window.__neu === true), 'zweiter Besuch lädt das neue JS trotz Cache'); ok(await p.getAttribute('meta[name=version]', 'content') !== v1, 'Version aktualisiert'); ok(loads <= 2, 'höchstens ein Neuladen, Ladevorgänge: ' + loads); ok(p.url().endsWith('#r-ABCDE'), 'Einladungslink bleibt erhalten');
  await b.close(); srv.close(); fs.rmSync(dir, { recursive: true }); process.exit(bad ? 1 : 0); })();
