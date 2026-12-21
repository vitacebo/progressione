importScripts('db.js');

const CACHE = 'progressione-v4';
const FILE = ['./', 'index.html', 'style.css', 'app.js', 'db.js', 'manifest.json', 'sweetalert2.all.min.js',
  'icons/logo.svg', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))));
  self.clients.claim();
});
// Prima la rete (così gli aggiornamenti arrivano subito), se offline usa la cache
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      if (r.ok && new URL(e.request.url).origin === location.origin) {
        const copia = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, copia));
      }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

// Controllo promemoria: categorie non segnate oggi e con ora già passata
async function controllaPromemoria() {
  const oggi = oggiISO();
  const ora = new Date().toTimeString().slice(0, 5);
  const cat = await DB.tutti('categorie');
  const segnati = await DB.tutti('segnati');
  const fatti = new Set(segnati.filter(s => s.data === oggi).map(s => s.catId));
  const notificato = (await DB.prendi('impostazioni', 'notificato')) || { k: 'notificato', v: {} };
  const giorno = new Date().getDay();
  const daFare = cat.filter(c => {
    const giorni = Array.isArray(c.giorni) && c.giorni.length ? c.giorni : [0, 1, 2, 3, 4, 5, 6];
    return giorni.includes(giorno) && !fatti.has(c.id) && c.ora <= ora && notificato.v[c.id] !== oggi;
  });
  for (const c of daFare) {
    await self.registration.showNotification('Progressione', {
      body: `Hai fatto "${c.nome}" oggi?`,
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'cat-' + c.id,
    });
    notificato.v[c.id] = oggi;
  }
  await DB.salva('impostazioni', notificato);
}

self.addEventListener('message', e => { if (e.data === 'controlla') e.waitUntil(controllaPromemoria()); });
self.addEventListener('periodicsync', e => { if (e.tag === 'promemoria') e.waitUntil(controllaPromemoria()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
