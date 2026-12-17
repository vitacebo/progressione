// Database locale (IndexedDB): categorie, segnati (giorni fatti), video.
// Usato sia dall'app sia dal service worker.
const DB = (() => {
  let conn;
  function apri() {
    if (conn) return conn;
    conn = new Promise((ok, ko) => {
      const r = indexedDB.open('progressione', 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        db.createObjectStore('categorie', { keyPath: 'id' });
        db.createObjectStore('segnati', { keyPath: 'chiave' }); // chiave = catId|data
        const v = db.createObjectStore('video', { keyPath: 'id' });
        v.createIndex('data', 'data');
        db.createObjectStore('impostazioni', { keyPath: 'k' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    return conn;
  }
  async function op(store, mode, fn) {
    const db = await apri();
    return new Promise((ok, ko) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => ok(req && req.result);
      tx.onerror = () => ko(tx.error);
    });
  }
  return {
    tutti: (s) => op(s, 'readonly', st => st.getAll()),
    prendi: (s, k) => op(s, 'readonly', st => st.get(k)),
    salva: (s, v) => op(s, 'readwrite', st => st.put(v)),
    elimina: (s, k) => op(s, 'readwrite', st => st.delete(k)),
  };
})();

function oggiISO(d = new Date()) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
