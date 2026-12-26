// Versionsnummer aus dem Inhalt aller Spieldateien in index.html eintragen: node tools/version.mjs [--check]
// Neue Nummer = neue Adressen, damit der Browser nie alte und neue Dateien mischt.
import fs from 'node:fs'; import crypto from 'node:crypto';
const root = new URL('../', import.meta.url), files = fs.readdirSync(new URL('js/', root)).filter(f => f.endsWith('.js')).sort(), at = new URL('index.html', root), html = fs.readFileSync(at, 'utf8');
const block = /<!-- version -->[\s\S]*?<!-- \/version -->/, h = crypto.createHash('sha256').update(html.replace(block, '')); for (const f of files) h.update(f).update(fs.readFileSync(new URL('js/' + f, root)));
const v = h.digest('hex').slice(0, 10), imports = Object.fromEntries(files.map(f => ['./js/' + f, `./js/${f}?v=${v}`]));
// Statt der lesbaren three.js-Fassung lädt der Browser die verkleinerte (node tools/vendor.mjs)
imports['./vendor/three.module.js'] = './vendor/three.min.js?r=' + /REVISION\s*=\s*'(\w+)'/.exec(fs.readFileSync(new URL('vendor/three.core.js', root), 'utf8'))[1];
// Alle Module gleich zu Beginn anfordern, sonst entdeckt sie der Browser erst Stufe für Stufe
const preload = `<link rel="preload" href="vendor/saira.woff2" as="font" type="font/woff2" crossorigin>` + Object.values(imports).map(u => `<link rel="modulepreload" href="${u}">`).join('');
const next = html.replace(block, `<!-- version --><meta name="version" content="${v}"><script type="importmap">${JSON.stringify({ imports })}</script>${preload}<!-- /version -->`);
if (process.argv[2] === '--check') { if (next !== html) { console.log('FAIL Version veraltet: node tools/version.mjs ausführen'); process.exit(1); } console.log('ok   Version ' + v); } else { fs.writeFileSync(at, next); console.log(v); }
