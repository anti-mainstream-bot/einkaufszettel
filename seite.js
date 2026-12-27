/* © 2026 CP. Alle Rechte vorbehalten. */
/* Anzeige des Einkaufszettels. Einträge kommen aus einem fremden Link und werden nur als Text eingesetzt, nie als HTML. */
'use strict';
(() => {
  const $ = id => document.getElementById(id), SCHLUESSEL = 'einkaufszettel.listen', basis = location.origin + location.pathname.replace(/index\.html$/, '');
  let listen = [], liste = null, teile = [], teil = 0, ordnen = 0, unterwegs = false;

  // Speicher kann fehlen oder gesperrt sein (privater Modus): dann läuft die Seite ohne Merken weiter
  const laden = () => { try { const l = JSON.parse(localStorage.getItem(SCHLUESSEL)); if (Array.isArray(l)) listen = l; } catch (x) { } };
  const sichern = () => { try { localStorage.setItem(SCHLUESSEL, JSON.stringify(listen)); } catch (x) { } };

  function hinweis(t) { $('hinweis').textContent = t || ''; $('hinweis').hidden = !t; }

  function oeffnen() {
    laden();
    const g = Zettel.lesen(location.hash);
    if (!g.fehler) { listen = Zettel.merken(listen, g); sichern(); liste = listen[0]; } else liste = g.fehler === 'leer' ? listen[0] || null : null;
    $('letzte').hidden = !(g.fehler && g.fehler !== 'leer' && listen.length);
    const f = liste && Zettel.fehlt(liste);
    hinweis(g.fehler === 'kaputt' ? 'Dieser Link ist unvollständig oder beschädigt. Bitte den QR-Code noch einmal scannen oder den Link neu schicken lassen.'
      : g.fehler === 'neuer' ? 'Diese Liste kommt von einer neueren Fassung. Bitte die Seite mit Internet neu laden.'
        : !liste ? 'Noch keine Liste. Am Intercom in der Einkaufsliste auf „Mitnehmen“ tippen und den QR-Code mit der Handykamera scannen.'
          : f.length ? 'Diese Liste hat ' + liste.anzahl + ' QR-Codes. Es ' + (f.length === 1 ? 'fehlt noch Code ' : 'fehlen noch die Codes ') + f.join(', ') + '.' : '');
    zeichnen();
  }

  const NS = 'http://www.w3.org/2000/svg';
  function pfad(d, klasse) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); if (klasse) p.setAttribute('class', klasse); return p; }

  function zeile(e) {
    const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    svg.append(pfad('M5.5 4.2 18.700 4l1.200 1.500-.2 13.300-1.500 1.200L5.300 20.200 4 18.600 4.200 5.500z'), pfad('M7 12l3.500 3.500L21.500 4.500', 'haken'));
    b.className = 'zeile'; b.type = 'button'; b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', e.ab);
    s.textContent = e.text; b.append(svg, s); li.append(b);
    b.onclick = () => {
      laden();
      liste = Zettel.haken(listen.find(l => l.nummer === liste.nummer) || liste, e.id);
      listen = listen.map(l => l.nummer === liste.nummer ? liste : l); sichern();
      b.setAttribute('aria-checked', liste.ab.includes(e.id));
      kopf();
      // erst umsortieren, wenn kurz nicht getippt wurde – sonst rutscht die nächste Zeile unter dem Finger weg
      clearTimeout(ordnen); ordnen = setTimeout(zeichnen, 1200);
    };
    return li;
  }

  function kopf() {
    const alle = liste ? Zettel.eintraege(liste) : [], n = alle.filter(e => !e.ab).length;
    $('stand').textContent = !liste ? '' : n ? 'noch ' + n : 'Alles erledigt';
    $('offline').hidden = !(liste && unterwegs); $('fuss').hidden = !liste; $('weitergeben').disabled = !n;
  }

  function zeichnen() {
    clearTimeout(ordnen);
    const alle = liste ? Zettel.eintraege(liste) : [], ab = alle.filter(e => e.ab);
    $('offen').replaceChildren(...alle.filter(e => !e.ab).map(zeile));
    $('fertig').replaceChildren(...ab.map(zeile));
    $('wagen').textContent = 'Erledigt (' + ab.length + ')'; $('wagen').hidden = !ab.length;
    kopf();
  }

  // ---------------------------------------------------------------- Weitergeben

  $('weitergeben').onclick = () => {
    $('wahl-text').textContent = Zettel.sachen(Zettel.offene(liste).length) + ' noch offen. Abgehakt wird danach auf jedem Handy für sich.';
    $('verschicken').textContent = navigator.share ? 'Verschicken' : 'Kopieren';
    $('wahl').showModal();
  };
  document.querySelectorAll('[data-zu]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

  $('verschicken').onclick = async () => {
    const offen = Zettel.offene(liste), text = Zettel.nachricht(offen, Zettel.link(basis, offen, Zettel.neueNummer()));
    if (navigator.share) {
      try { await navigator.share({ title: 'Einkaufsliste', text }); $('wahl').close(); return; } catch (x) { if (x.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); $('verschicken').textContent = 'Kopiert'; } catch (x) { $('wahl-text').textContent = 'Das hat nicht geklappt. Bitte „QR-Code zeigen“ nehmen.'; }
  };

  $('qr-zeigen').onclick = () => {
    teile = Zettel.links(basis, Zettel.offene(liste), Zettel.neueNummer()); teil = 0;
    $('wahl').close(); $('code').showModal(); malen();
  };
  $('vor').onclick = () => { teil--; malen(); };
  $('naechster').onclick = () => { teil++; malen(); };

  function malen() {
    const q = qrcode(0, 'L'); q.addData(teile[teil], 'Byte'); q.make();
    const rand = 4, n = q.getModuleCount() + 2 * rand, dichte = window.devicePixelRatio || 1;
    const platz = Math.min($('code').clientWidth - 24, innerHeight - (teile.length > 1 ? 290 : 220)), k = Math.max(2, Math.floor(platz * dichte / n));
    const c = $('qr'), z = c.getContext('2d');
    c.width = c.height = n * k; c.style.width = c.style.height = n * k / dichte + 'px';
    z.fillStyle = '#fff'; z.fillRect(0, 0, c.width, c.height); z.fillStyle = '#111';
    for (let y = 0; y < n - 2 * rand; y++) for (let x = 0; x < n - 2 * rand; x++) if (q.isDark(y, x)) z.fillRect((x + rand) * k, (y + rand) * k, k, k);
    $('blaettern').hidden = teile.length < 2; $('vor').disabled = teil === 0; $('naechster').disabled = teil === teile.length - 1;
    $('code-text').textContent = teile.length < 2 ? 'Mit der Kamera des anderen Handys scannen.' : 'Code ' + (teil + 1) + ' von ' + teile.length + ' – bitte alle nacheinander scannen.';
  }

  // ----------------------------------------------------------------

  $('letzte').onclick = () => { history.replaceState(null, '', basis); oeffnen(); };
  addEventListener('hashchange', oeffnen);
  // zweiter Code landet in einem neuen Tab: der alte Tab zieht nach
  addEventListener('storage', e => { if (e.key === SCHLUESSEL) oeffnen(); });
  oeffnen();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { unterwegs = true; kopf(); }).catch(() => { });
})();
