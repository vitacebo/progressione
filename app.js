const $ = s => document.querySelector(s);

// ---------- ICONE (SVG outline) ----------
const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICONA = {
  campana: svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
  piu: svg('<path d="M12 5v14M5 12h14"/>'),
  occhio: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  cestino: svg('<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>'),
  x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  check: svg('<path d="M20 6 9 17l-5-5"/>'),
  fuoco: svg('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'),
  orologio: svg('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
  calendario: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
};
$('#btnNotifiche').innerHTML = ICONA.campana;
$('#btnNuova').innerHTML = ICONA.piu;
document.querySelectorAll('.chiudi').forEach(b => b.innerHTML = ICONA.x);
$('#eliminaVideo').innerHTML = ICONA.cestino;

// Giorni: ordine lun→dom, valore = getDay() (0 = domenica)
const GIORNI = [[1, 'L'], [2, 'M'], [3, 'M'], [4, 'G'], [5, 'V'], [6, 'S'], [0, 'D']];
const NOMI_G = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const TUTTI = [0, 1, 2, 3, 4, 5, 6];

let categorie = [], segnati = [], videoCatId = null, videoAperto = null, catVideoAperta = null;
const urlVideo = [];

// ---------- SWEETALERT ----------
const conferma = (titolo, testo) => Swal.fire({
  title: titolo, text: testo, icon: 'warning', iconColor: '#ff4d4d',
  showCancelButton: true, confirmButtonText: 'Elimina', cancelButtonText: 'Annulla', reverseButtons: true,
  buttonsStyling: false, customClass: { popup: 'nero', confirmButton: 'rosso', cancelButton: 'grigio' },
}).then(r => r.isConfirmed);
const toast = (titolo, icon = 'success') => Swal.fire({
  toast: true, position: 'top', title: titolo, icon, timer: 2200, showConfirmButton: false,
  customClass: { popup: 'nero' },
});

// ---------- AVVIO ----------
async function avvia() {
  $('#oggiData').textContent = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  if ('serviceWorker' in navigator) {
    await navigator.serviceWorker.register('sw.js');
    attivaPeriodicSync();
  }
  aggiornaBtnNotifiche();
  disegnaScelteGiorni(TUTTI);
  await carica();
  controllaPromemoria();
  setInterval(controllaPromemoria, 60 * 1000);
}

async function carica() {
  categorie = (await DB.tutti('categorie')).sort((a, b) => a.creato - b.creato);
  segnati = await DB.tutti('segnati');
  disegnaLista();
}

// ---------- LOGICA GIORNI ----------
const giorniDi = c => Array.isArray(c.giorni) && c.giorni.length ? c.giorni : TUTTI;
const previsto = (c, d) => giorniDi(c).includes(d.getDay());
const fatto = (catId, data) => segnati.some(s => s.catId === catId && s.data === data);

// Giorni di fila: conta solo i giorni scelti, oggi non rompe la serie se non è ancora fatto
function serie(c) {
  let n = 0; const d = new Date();
  for (let i = 0; i < 400; i++) {
    if (previsto(c, d)) {
      if (fatto(c.id, oggiISO(d))) n++;
      else if (i > 0) break;
    }
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function testoGiorni(c) {
  const g = giorniDi(c);
  if (g.length === 7) return 'Tutti i giorni';
  if (g.length === 5 && ![0, 6].some(x => g.includes(x))) return 'Lun–Ven';
  return GIORNI.filter(([v]) => g.includes(v)).map(([v]) => NOMI_G[v]).join(' ');
}

// ---------- LISTA CARD ----------
function disegnaLista() {
  const oggi = oggiISO();
  const lista = $('#lista');
  lista.innerHTML = '';
  $('#vuoto').hidden = categorie.length > 0;
  categorie.forEach((c, i) => {
    const ok = fatto(c.id, oggi), s = serie(c);
    let sett = '';
    for (let k = 6; k >= 0; k--) {
      const d = new Date(); d.setDate(d.getDate() - k);
      const cls = fatto(c.id, oggiISO(d)) ? 'si' : (previsto(c, d) ? '' : 'off');
      sett += `<div class="${k === 0 ? 'oggi' : ''}"><i class="${cls}"></i>${NOMI_G[d.getDay()][0]}</div>`;
    }
    const el = document.createElement('article');
    el.className = 'card' + (ok ? ' fatta' : '');
    el.style.animationDelay = (i * 40) + 'ms';
    el.innerHTML = `
      <button class="icon-btn elimina-card" data-a="elimina" aria-label="Elimina categoria">${ICONA.cestino}</button>
      <div class="card-testa">
        <button class="check ${ok ? 'fatto' : ''}" aria-pressed="${ok}" aria-label="Segna come fatto">${ICONA.check}</button>
        <div class="card-info">
          <div class="card-nome"></div>
          <div class="meta">
            <span class="fuoco">${ICONA.fuoco} ${s}</span>
            <span>${ICONA.orologio} ${c.ora}</span>
            <span>${ICONA.calendario} ${testoGiorni(c)}</span>
          </div>
        </div>
      </div>
      <div class="card-piede">
        <div class="settimana" aria-hidden="true">${sett}</div>
        <div class="card-azioni">
          <button class="icon-btn" data-a="video" aria-label="Aggiungi video">${ICONA.piu}</button>
          <button class="icon-btn" data-a="vedi" aria-label="Vedi video">${ICONA.occhio}</button>
        </div>
      </div>`;
    el.querySelector('.card-nome').textContent = c.nome;
    el.querySelector('.check').onclick = e => segna(c.id, e.currentTarget);
    el.querySelector('[data-a=video]').onclick = () => { videoCatId = c.id; $('#inputVideo').click(); };
    el.querySelector('[data-a=vedi]').onclick = () => apriVideoCategoria(c);
    el.querySelector('[data-a=elimina]').onclick = () => eliminaCategoria(c);
    lista.appendChild(el);
  });
}

async function segna(catId, btn) {
  const oggi = oggiISO(), chiave = catId + '|' + oggi;
  const eraFatto = fatto(catId, oggi);
  if (eraFatto) await DB.elimina('segnati', chiave);
  else await DB.salva('segnati', { chiave, catId, data: oggi });
  segnati = await DB.tutti('segnati');
  if (!eraFatto && navigator.vibrate) navigator.vibrate(15);
  disegnaLista();
  if (!eraFatto) {
    const nuovo = [...document.querySelectorAll('.check')][categorie.findIndex(c => c.id === catId)];
    nuovo && nuovo.classList.add('pop');
  }
}

// ---------- NUOVA CATEGORIA ----------
function apri(id) { $('#' + id).hidden = false; }
function chiudi(id) { $('#' + id).hidden = true; }
document.querySelectorAll('[data-chiudi]').forEach(b => b.onclick = () => chiudi(b.dataset.chiudi));
document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m && m.id !== 'player') chiudi(m.id); }));

$('#btnNuova').onclick = () => {
  $('#formCat').reset();
  disegnaScelteGiorni(TUTTI);
  apri('sheetNuova');
  setTimeout(() => $('#nomeCat').focus(), 250);
};

function disegnaScelteGiorni(scelti) {
  const box = $('#giorniCat');
  box.innerHTML = '';
  GIORNI.forEach(([v, l]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = l; b.dataset.v = v;
    b.setAttribute('aria-label', NOMI_G[v]);
    b.setAttribute('aria-pressed', scelti.includes(v));
    b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    box.appendChild(b);
  });
}

$('#formCat').onsubmit = async e => {
  e.preventDefault();
  const nome = $('#nomeCat').value.trim(); if (!nome) return;
  const giorni = [...document.querySelectorAll('#giorniCat button[aria-pressed=true]')].map(b => +b.dataset.v);
  if (!giorni.length) return toast('Scegli almeno un giorno', 'warning');
  await DB.salva('categorie', { id: crypto.randomUUID(), nome, ora: $('#oraCat').value || '09:00', giorni, creato: Date.now() });
  chiudi('sheetNuova');
  await carica();
  toast('Categoria aggiunta');
};

async function eliminaCategoria(c) {
  if (!await conferma(`Eliminare "${c.nome}"?`, 'Verranno cancellati anche i giorni segnati e i suoi video.')) return;
  await DB.elimina('categorie', c.id);
  for (const s of segnati.filter(s => s.catId === c.id)) await DB.elimina('segnati', s.chiave);
  for (const v of (await DB.tutti('video')).filter(v => v.catId === c.id)) await DB.elimina('video', v.id);
  await carica();
  toast('Categoria eliminata');
}

// ---------- VIDEO ----------
$('#inputVideo').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file || !videoCatId) return;
  await DB.salva('video', { id: crypto.randomUUID(), catId: videoCatId, data: oggiISO(), creato: Date.now(), tipo: file.type, blob: file });
  toast('Video salvato');
};

async function apriVideoCategoria(c) {
  catVideoAperta = c;
  $('#titoloVideo').textContent = c.nome;
  await disegnaVideo();
  apri('sheetVideo');
}

async function disegnaVideo() {
  const c = catVideoAperta; if (!c) return;
  urlVideo.splice(0).forEach(u => URL.revokeObjectURL(u));
  const video = (await DB.tutti('video')).filter(v => v.catId === c.id).sort((a, b) => b.creato - a.creato);
  const lista = $('#listaVideo');
  lista.innerHTML = video.length ? '' : '<div class="vuoto"><p>Nessun video.</p><p class="sub">Usa il + sulla card per aggiungerne uno.</p></div>';
  const perGiorno = {};
  video.forEach(v => (perGiorno[v.data] ||= []).push(v));
  Object.keys(perGiorno).forEach(data => {
    const t = document.createElement('div');
    t.className = 'giorno-titolo';
    t.textContent = new Date(data + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    lista.appendChild(t);
    const g = document.createElement('div'); g.className = 'griglia';
    perGiorno[data].forEach((v, i) => {
      const url = URL.createObjectURL(v.blob); urlVideo.push(url);
      const el = document.createElement('button'); el.className = 'thumb';
      el.style.animationDelay = (i * 40) + 'ms';
      el.setAttribute('aria-label', 'Guarda video');
      el.innerHTML = `<video src="${url}#t=0.1" muted preload="metadata"></video><span class="ora">${new Date(v.creato).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</span>`;
      el.onclick = () => apriPlayer(v, url);
      g.appendChild(el);
    });
    lista.appendChild(g);
  });
}

function apriPlayer(v, url) {
  videoAperto = v;
  $('#videoPlayer').src = url;
  $('#playerInfo').textContent = `${catVideoAperta ? catVideoAperta.nome + ' · ' : ''}${new Date(v.creato).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })}`;
  apri('player');
  $('#videoPlayer').play().catch(() => {});
}
function chiudiPlayer() { $('#videoPlayer').pause(); chiudi('player'); videoAperto = null; }
$('#chiudiPlayer').onclick = chiudiPlayer;
$('#eliminaVideo').onclick = async () => {
  if (!videoAperto) return;
  $('#videoPlayer').pause();
  if (!await conferma('Eliminare questo video?', 'Non potrai recuperarlo.')) return;
  await DB.elimina('video', videoAperto.id);
  chiudiPlayer(); await disegnaVideo();
  toast('Video eliminato');
};

// ---------- NOTIFICHE ----------
function aggiornaBtnNotifiche() {
  const on = 'Notification' in window && Notification.permission === 'granted';
  $('#btnNotifiche').classList.toggle('on', on);
}
$('#btnNotifiche').onclick = async () => {
  if (!('Notification' in window)) return toast('Notifiche non supportate', 'error');
  const p = await Notification.requestPermission();
  aggiornaBtnNotifiche();
  if (p === 'granted') { attivaPeriodicSync(); toast('Notifiche attive'); }
  else toast('Notifiche bloccate', 'warning');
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
