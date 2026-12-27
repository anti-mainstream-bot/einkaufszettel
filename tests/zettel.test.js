/* © 2026 CP. Alle Rechte vorbehalten. Starten: node --test "einkauf-web/tests/*.test.js" */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), Z = require('../zettel.js'), B = require('./beispiele.json');
const hash = l => l.slice(l.indexOf('#'));
const sauber = e => e.map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);

test('erzeugt genau die gemeinsamen Beispiel-Links (wie die App)', () => {
  for (const f of B.faelle) assert.deepEqual(Z.links(B.basis, f.eintraege, f.nummer), f.links, f.name);
});

test('Beispiele kommen heil an, auch auf mehrere Codes verteilt und in falscher Reihenfolge', () => {
  for (const f of B.faelle) {
    let listen = [];
    for (const l of [...f.links].reverse()) { const g = Z.lesen(hash(l)); assert.equal(g.fehler, undefined, f.name); listen = Z.merken(listen, g); }
    assert.equal(listen.length, 1); assert.deepEqual(Z.fehlt(listen[0]), []);
    assert.deepEqual(Z.offene(listen[0]), sauber(f.eintraege), f.name);
  }
});

test('kein Code über der Grenze, die lange Liste braucht mehrere', () => {
  for (const f of B.faelle) for (const l of f.links) assert.ok(l.length <= B.max, f.name + ' ' + l.length);
  assert.ok(B.faelle.at(-1).links.length > 1);
});

test('fehlender Teil wird genannt', () => {
  const [eins] = B.faelle.at(-1).links, l = Z.merken([], Z.lesen(hash(eins)))[0];
  assert.equal(Z.fehlt(l)[0], 2);
});

test('kaputte, abgeschnittene, veränderte und fremde Links geben eine Meldung', () => {
  const h = hash(B.faelle[1].links[0]);
  for (let i = 1; i < h.length; i++) assert.ok(Z.lesen(h.slice(0, i)).fehler, 'abgeschnitten bei ' + i);
  for (const x of ['#x', '#1.abcd.1.1.0000.', '#1.abcd2345.2.1.0000.TWlsY2g', '#__proto__', '#%3Cscript%3E', h.replace('.1.1.', '.1.2.'), '#1.' + 'a'.repeat(70000)]) assert.equal(Z.lesen(x).fehler, 'kaputt', x.slice(0, 40));
  assert.equal(Z.lesen('').fehler, 'leer'); assert.equal(Z.lesen('#2.abc').fehler, 'neuer');
});

test('gleiche Nummer behält Häkchen, neue Nummer ist eine neue Liste, höchstens 5 gemerkt', () => {
  const g = n => Z.lesen(hash(Z.link(B.basis, ['Milch', 'Brot'], n)));
  let l = Z.merken([], g('aaaa')); l[0] = Z.haken(l[0], '1:0');
  l = Z.merken(l, g('aaaa')); assert.deepEqual(Z.offene(l[0]), ['Brot']);
  l = Z.merken(l, g('bbbb')); assert.deepEqual(Z.offene(l[0]), ['Milch', 'Brot']);
  l = Z.merken(l, g('aaaa')); assert.equal(l.length, 2); assert.deepEqual(Z.offene(l[0]), ['Brot'], 'alte Liste kennt ihre Häkchen noch');
  assert.deepEqual(Z.offene(Z.haken(l[0], '1:0')), ['Milch', 'Brot'], 'nochmal tippen nimmt den Haken weg');
  for (const n of ['cccc', 'dddd', 'eeee', 'ffff', 'gggg']) l = Z.merken(l, g(n));
  assert.equal(l.length, 5);
});

test('Weitergeben: nur Offenes, lesbar auch ohne Link, neue Nummer', () => {
  const url = Z.link(B.basis, ['Brot'], 'aaaa'), t = Z.nachricht(['Brot'], url);
  assert.ok(t.startsWith('Einkaufsliste (1 Sache):\n- Brot\n') && t.endsWith(url));
  const n = new Set(Array.from({ length: 50 }, Z.neueNummer)); assert.equal(n.size, 50);
  for (const x of n) assert.match(x, /^[a-z2-7]{8}$/);
});
