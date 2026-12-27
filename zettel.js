/* © 2026 CP. Alle Rechte vorbehalten. */
/* Einkaufszettel: die Liste steckt vollständig im Link, hinter dem # (das schickt der Browser nie an einen Server).
   Aufbau:  #1.<Nummer>.<Teil>.<Anzahl>.<Prüfwert>.<Einträge: Zeilen als UTF-8, base64url>
   Dieselbe Regel steht in der App (Zettel.kt); tests/beispiele.json prüft beide Seiten gegeneinander. */
'use strict';
(function (wurzel) {
  const FASSUNG = '1', MAX_LINK = 60000, MAX_TEILE = 50, MAX_QR = 900, ZEICHEN = 'abcdefghijklmnopqrstuvwxyz234567';

  const putzen = t => String(t).replace(/\s+/g, ' ').trim();

  /** 16-Bit-Prüfwert: erkennt abgeschnittene oder veränderte Links. */
  function pruefwert(text) {
    let h = 7;
    for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) & 0xffff;
    return h.toString(16).padStart(4, '0');
  }

  function zuText(eintraege) {
    const b = new TextEncoder().encode(eintraege.map(putzen).join('\n'));
    let s = '';
    for (const x of b) s += String.fromCharCode(x);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function ausText(daten) {
    const s = atob(daten.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, c => c.charCodeAt(0))).split('\n').map(putzen).filter(Boolean);
  }

  function anhang(eintraege, nummer, teil, anzahl) {
    const kopf = [FASSUNG, nummer, teil, anzahl].join('.'), daten = zuText(eintraege);
    return '#' + kopf + '.' + pruefwert(kopf + '.' + daten) + '.' + daten;
  }

  /** Ein Link mit allem (zum Verschicken). */
  const link = (basis, eintraege, nummer) => basis + anhang(eintraege, nummer, 1, 1);

  /** Links für QR-Codes: höchstens [max] Zeichen je Code; ein Eintrag wird nie zerschnitten. */
  function links(basis, eintraege, nummer, max = MAX_QR) {
    const platz = max - basis.length - ('#1.' + nummer + '.99.99.ffff.').length, teile = [];
    let teil = [];
    for (const e of eintraege.map(putzen).filter(Boolean)) {
      if (teil.length && zuText([...teil, e]).length > platz) { teile.push(teil); teil = []; }
      teil.push(e);
    }
    if (teil.length) teile.push(teil);
    return teile.map((t, i) => basis + anhang(t, nummer, i + 1, teile.length));
  }

  /** Liest den Teil hinter dem #. Ergebnis {nummer, teil, anzahl, eintraege} oder {fehler: 'leer'|'neuer'|'kaputt'}. */
  function lesen(hash) {
    const h = String(hash || '').replace(/^#/, '');
    if (!h) return { fehler: 'leer' };
    if (h.length > MAX_LINK) return { fehler: 'kaputt' };
    if (/^[0-9]+\./.test(h) && !h.startsWith(FASSUNG + '.')) return { fehler: 'neuer' };
    const m = /^1\.([a-z0-9]{4,16})\.([0-9]{1,2})\.([0-9]{1,2})\.([0-9a-f]{4})\.([A-Za-z0-9_-]+)$/.exec(h);
    if (!m) return { fehler: 'kaputt' };
    const [, nummer, t, a, p, daten] = m, teil = +t, anzahl = +a;
    if (teil < 1 || teil > anzahl || anzahl > MAX_TEILE) return { fehler: 'kaputt' };
    if (pruefwert([FASSUNG, nummer, teil, anzahl].join('.') + '.' + daten) !== p) return { fehler: 'kaputt' };
    try {
      const eintraege = ausText(daten);
      return eintraege.length ? { nummer, teil, anzahl, eintraege } : { fehler: 'kaputt' };
    } catch (x) { return { fehler: 'kaputt' }; }
  }

  function neueNummer() {
    return Array.from(crypto.getRandomValues(new Uint8Array(8)), b => ZEICHEN[b & 31]).join('');
  }

  // ---------------------------------------------------------------- gemerkte Listen (die letzten 5, neueste zuerst)

  const MERKEN = 5;

  /** Gelesenen Teil in die gemerkten Listen einfügen: gleiche Nummer = Häkchen bleiben, sonst neue Liste. */
  function merken(listen, g) {
    const alt = listen.find(l => l.nummer === g.nummer && l.anzahl === g.anzahl);
    const l = alt ? { ...alt, teile: { ...alt.teile, [g.teil]: g.eintraege } }
      : { nummer: g.nummer, anzahl: g.anzahl, teile: { [g.teil]: g.eintraege }, ab: [] };
    return [l, ...listen.filter(x => x !== alt && x.nummer !== g.nummer)].slice(0, MERKEN);
  }

  /** Alle Einträge in Reihenfolge: {id, text, ab}. */
  function eintraege(l) {
    const out = [];
    for (let t = 1; t <= l.anzahl; t++) (l.teile[t] || []).forEach((text, i) => out.push({ id: t + ':' + i, text, ab: l.ab.includes(t + ':' + i) }));
    return out;
  }

  const fehlt = l => Array.from({ length: l.anzahl }, (_, i) => i + 1).filter(t => !l.teile[t]);
  const offene = l => eintraege(l).filter(e => !e.ab).map(e => e.text);
  const haken = (l, id) => ({ ...l, ab: l.ab.includes(id) ? l.ab.filter(x => x !== id) : [...l.ab, id] });
  const sachen = n => n === 1 ? '1 Sache' : n + ' Sachen';

  /** Text zum Verschicken: lesbar auch ohne den Link. */
  const nachricht = (offen, url) => 'Einkaufsliste (' + sachen(offen.length) + '):\n' + offen.map(t => '- ' + t).join('\n') + '\n\nZum Abhaken: ' + url;

  const Zettel = { MAX_QR, pruefwert, link, links, lesen, neueNummer, merken, eintraege, fehlt, offene, haken, sachen, nachricht };
  if (typeof module !== 'undefined' && module.exports) module.exports = Zettel; else wurzel.Zettel = Zettel;
})(typeof self !== 'undefined' ? self : globalThis);
