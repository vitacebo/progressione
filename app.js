const $ = s => document.querySelector(s);
const GIORNI = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
let categorie = [], segnati = [], videoCatId = null, videoAperto = null;
const urlVideo = [];

// ---------- AVVIO ----------
async function avvia() {
  $('#oggiData').textContent = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  if ('serviceWorker' in navigator) {
    await navigator.serviceWorker.register('sw.js');
    attivaPeriodicSync();
  }
  aggiornaBtnNotifiche();
  await carica();
  controllaPromemoria();
  setInterval(controllaPromemoria, 60 * 1000);
}

async function carica() {
  categorie = (await DB.tutti('categorie')).sort((a, b) => a.creato - b.creato);
  segnati = await DB.tutti('segnati');
  disegnaOggi();
  disegnaCategorie();
  await disegnaVideo();
}

// ---------- TAB ----------
document.querySelectorAll('.bottom button').forEach(b => b.onclick = () => {
  document.querySelectorAll('.bottom button').forEach(x => x.classList.toggle('attiva', x === b));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('attiva', t.id === 'tab-' + b.dataset.tab));
});

// ---------- OGGI ----------
function fatto(catId, data) { return segnati.some(s => s.catId === catId && s.data === data); }

function serie(catId) {
  let n = 0; const d = new Date();
  if (!fatto(catId, oggiISO(d))) d.setDate(d.getDate() - 1);
  while (fatto(catId, oggiISO(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function ultimi7(catId) {
  let h = '';
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    h += `<span class="${fatto(catId, oggiISO(d)) ? 'si' : ''}" title="${GIORNI[d.getDay()]}"></span>`;
  }
  return h;
}

function disegnaOggi() {
  const oggi = oggiISO();
  const lista = $('#listaOggi');
  lista.innerHTML = '';
  $('#vuotoOggi').hidden = categorie.length > 0;
  let n = 0;
  categorie.forEach(c => {
    const ok = fatto(c.id, oggi); if (ok) n++;
    const s = serie(c.id);
    const el = document.createElement('div');
    el.className = 'card item';
    el.innerHTML = `
      <button class="check ${ok ? 'fatto' : ''}">${ok ? '✓' : ''}</button>
      <div class="info">
        <div class="nome"></div>
        <span class="badge">🔥 ${s} ${s === 1 ? 'giorno' : 'giorni'} di fila · ⏰ ${c.ora}</span>
        <div class="settimana">${ultimi7(c.id)}</div>
      </div>
      <button class="cam" title="Fai un video">🎥</button>`;
    el.querySelector('.nome').textContent = c.nome;
    el.querySelector('.check').onclick = () => segna(c.id);
    el.querySelector('.cam').onclick = () => { videoCatId = c.id; $('#inputVideo').click(); };
    lista.appendChild(el);
  });
  $('#contatore').textContent = `${n}/${categorie.length}`;
}

async function segna(catId) {
  const oggi = oggiISO(), chiave = catId + '|' + oggi;
  if (fatto(catId, oggi)) await DB.elimina('segnati', chiave);
  else await DB.salva('segnati', { chiave, catId, data: oggi });
  segnati = await DB.tutti('segnati');
  disegnaOggi();
}

// ---------- CATEGORIE ----------
$('#formCat').onsubmit = async e => {
  e.preventDefault();
  const nome = $('#nomeCat').value.trim(); if (!nome) return;
  await DB.salva('categorie', { id: crypto.randomUUID(), nome, ora: $('#oraCat').value || '09:00', creato: Date.now() });
  $('#nomeCat').value = '';
  await carica();
};

function disegnaCategorie() {
  const lista = $('#listaCat');
  lista.innerHTML = '';
  categorie.forEach(c => {
    const el = document.createElement('div');
    el.className = 'card item';
    el.innerHTML = `<div class="info"><div class="nome"></div><span class="badge">Promemoria</span></div>
      <input type="time" value="${c.ora}"><button class="btn rosso piccolo">Elimina</button>`;
    el.querySelector('.nome').textContent = c.nome;
    el.querySelector('input').onchange = async ev => { c.ora = ev.target.value; await DB.salva('categorie', c); disegnaOggi(); };
    el.querySelector('button').onclick = () => eliminaCategoria(c);
    lista.appendChild(el);
  });
}

async function eliminaCategoria(c) {
  if (!confirm(`Eliminare "${c.nome}"? Verranno cancellati anche i giorni segnati e i suoi video.`)) return;
  await DB.elimina('categorie', c.id);
  for (const s of segnati.filter(s => s.catId === c.id)) await DB.elimina('segnati', s.chiave);
  for (const v of (await DB.tutti('video')).filter(v => v.catId === c.id)) await DB.elimina('video', v.id);
  await carica();
}

// ---------- VIDEO ----------
$('#inputVideo').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file || !videoCatId) return;
  await DB.salva('video', { id: crypto.randomUUID(), catId: videoCatId, data: oggiISO(), creato: Date.now(), tipo: file.type, blob: file });
  await disegnaVideo();
  alert('Video salvato ✓');
};

$('#filtroVideo').onchange = () => disegnaVideo();

async function disegnaVideo() {
  const filtro = $('#filtroVideo');
  const scelto = filtro.value;
  filtro.innerHTML = '<option value="">Tutte le categorie</option>' +
    categorie.map(c => `<option value="${c.id}">${c.nome.replace(/</g, '&lt;')}</option>`).join('');
  filtro.value = categorie.some(c => c.id === scelto) ? scelto : '';

  urlVideo.splice(0).forEach(u => URL.revokeObjectURL(u));
  let video = (await DB.tutti('video')).sort((a, b) => b.creato - a.creato);
  if (filtro.value) video = video.filter(v => v.catId === filtro.value);

  const lista = $('#listaVideo');
  lista.innerHTML = '';
  $('#vuotoVideo').hidden = video.length > 0;
  const perGiorno = {};
  video.forEach(v => (perGiorno[v.data] ||= []).push(v));
  Object.keys(perGiorno).forEach(data => {
    const t = document.createElement('div');
    t.className = 'giorno';
    t.textContent = new Date(data + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    lista.appendChild(t);
    const g = document.createElement('div'); g.className = 'griglia';
    perGiorno[data].forEach(v => {
      const url = URL.createObjectURL(v.blob); urlVideo.push(url);
      const cat = categorie.find(c => c.id === v.catId);
      const el = document.createElement('div'); el.className = 'thumb';
      el.innerHTML = `<video src="${url}#t=0.1" muted preload="metadata"></video><span class="tag"></span>`;
      el.querySelector('.tag').textContent = cat ? cat.nome : '—';
      el.onclick = () => apriVideo(v, url, cat);
      g.appendChild(el);
    });
    lista.appendChild(g);
  });
}

function apriVideo(v, url, cat) {
  videoAperto = v;
  $('#videoPlayer').src = url;
  $('#playerInfo').textContent = `${cat ? cat.nome : ''} · ${new Date(v.creato).toLocaleString('it-IT')}`;
  $('#player').hidden = false;
  $('#videoPlayer').play().catch(() => {});
}
function chiudiVideo() { $('#videoPlayer').pause(); $('#player').hidden = true; videoAperto = null; }
$('#chiudiPlayer').onclick = chiudiVideo;
$('#eliminaVideo').onclick = async () => {
  if (!videoAperto || !confirm('Eliminare questo video?')) return;
  await DB.elimina('video', videoAperto.id);
  chiudiVideo(); await disegnaVideo();
};

// ---------- NOTIFICHE ----------
function aggiornaBtnNotifiche() {
  const on = 'Notification' in window && Notification.permission === 'granted';
  $('#btnNotifiche').classList.toggle('on', on);
}
$('#btnNotifiche').onclick = async () => {
  if (!('Notification' in window)) return alert('Notifiche non supportate su questo browser.');
  const p = await Notification.requestPermission();
  aggiornaBtnNotifiche();
  if (p === 'granted') { attivaPeriodicSync(); alert('Notifiche attive ✓'); }
};

async function attivaPeriodicSync() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if ('periodicSync' in reg) await reg.periodicSync.register('promemoria', { minInterval: 60 * 60 * 1000 });
  } catch (e) { /* non supportato: si controlla quando l'app è aperta */ }
}

async function controllaPromemoria() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.ready;
  reg.active && reg.active.postMessage('controlla');
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) { carica(); controllaPromemoria(); } });

avvia();
