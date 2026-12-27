/* © 2026 CP. Alle Rechte vorbehalten. */
/* Läuft nach dem ersten Öffnen ohne Empfang: alles kommt sofort aus dem Speicher des Handys. Eine neue Fassung kommt als Ganzes,
   sobald sich FASSUNG ändert (tests/seite.test.js rechnet den Wert aus den Dateien nach und nennt den richtigen). */
'use strict';
const FASSUNG = '24518bcdf23a', LAGER = 'einkaufszettel-' + FASSUNG;
const DATEIEN = ['./', 'seite.css', 'zettel.js', 'qrcode.js', 'seite.js', 'PatrickHandSC.woff2', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(LAGER)).addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' }))); await self.skipWaiting();
})()));
// Der Speicher gehört allen Seiten dieser Adresse gemeinsam: nur eigene alte Fassungen löschen
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('einkaufszettel-') && k !== LAGER) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), hier = new URL('./', self.location.href);
  if (e.request.method !== 'GET' || u.origin !== hier.origin || !u.pathname.startsWith(hier.pathname)) return;
  const name = u.pathname.slice(hier.pathname.length), datei = name === '' || name === 'index.html' ? './' : name;
  if (DATEIEN.includes(datei)) e.respondWith((async () => await (await caches.open(LAGER)).match(datei) || fetch(e.request))());
});
