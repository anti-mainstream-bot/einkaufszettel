/* © 2026 CP. Alle Rechte vorbehalten. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), krypto = require('node:crypto');
const ordner = path.join(__dirname, '..'), lies = n => fs.readFileSync(path.join(ordner, n));
const text = n => lies(n).toString('utf8').replace(/\r\n/g, '\n'), sw = text('sw.js');
const dateien = JSON.parse(/DATEIEN = (\[.*?\]);/s.exec(sw)[1].replace(/'/g, '"')).map(d => d === './' ? 'index.html' : d);

test('alles, was die Seite lädt, liegt im Speicher für unterwegs', () => {
  const html = text('index.html');
  for (const [, u] of html.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(dateien.includes(u), u + ' fehlt in sw.js');
  for (const [, u] of text('seite.css').matchAll(/url\(([^)]+)\)/g)) assert.ok(dateien.includes(u), u + ' fehlt in sw.js');
});

test('FASSUNG in sw.js passt zum Inhalt (sonst bekämen Handys die neue Seite nie)', () => {
  const h = krypto.createHash('sha256');
  for (const d of dateien) h.update(d + '\n').update(/\.(png|woff2)$/.test(d) ? lies(d) : text(d));
  h.update(sw.replace(/FASSUNG = '[^']*'/, ''));
  const soll = h.digest('hex').slice(0, 12);
  assert.equal(/FASSUNG = '([^']*)'/.exec(sw)[1], soll, 'in sw.js eintragen: ' + soll);
});

test('nichts Fremdes und kein HTML aus Einträgen', () => {
  const alles = text('index.html') + text('seite.js') + text('zettel.js') + text('seite.css');
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write|eval\(/.test(alles));
  assert.ok(!/(?:src|href|url\()=?["']?https?:/.test(alles));
  assert.match(text('index.html'), /default-src 'none'; script-src 'self'; style-src 'self'/);
  assert.match(text('index.html'), /noindex/);
});
