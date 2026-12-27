// Schermata per tablet: un solo luogo comanda globo, tempio e previsioni.
import { sole, istante, oraSolare, oraAlba } from './sole.js';
import * as meteo from './meteo.js';
import { omino } from './omino.js';
import { NUMERO } from './versione.js';

const $ = id => document.getElementById(id);
const PREDEFINITO = { nome: 'Val Chero', dove: 'Piacenza, Italia', lat: 44.79, lon: 9.72, tz: 'Europe/Rome' };
const leggi = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const scrivi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* memoria non disponibile */ } };
const buono = l => !!l && typeof l.nome === 'string' && Number.isFinite(l.lat) && Number.isFinite(l.lon) && typeof l.tz === 'string';
let luogo = leggi('solemeteo-luogo'); if (!buono(luogo)) luogo = PREDEFINITO;
let dati = leggi('solemeteo-dati'), errore = false, giro = 0;
let globo = null, tempio = null;

const gradi = n => Number.isFinite(n) ? `${Math.round(n)}°`.replace('-', '−').replace('−0°', '0°') : '–';
const crea = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo !== undefined) e.textContent = testo; return e; };
const disegno = (segno, giorno) => { const e = crea('span', 'icona'); e.innerHTML = meteo.icona(segno, giorno); return e; };

// ---------- orologio, alba e tramonto ----------
function orologio() {
  const ora = Date.now(), f = o => new Intl.DateTimeFormat('it-IT', { timeZone: luogo.tz, ...o });
  $('ora').textContent = f({ hour: '2-digit', minute: '2-digit' }).format(ora);
  $('data').textContent = f({ weekday: 'long', day: 'numeric', month: 'long' }).format(ora);
  const q = oraSolare(ora, luogo.lon), decl = sole(ora).decl, a = oraAlba(luogo.lat, decl);
  const alle = o => f({ hour: '2-digit', minute: '2-digit' }).format(istante(q.anno, q.giorno, o, luogo.lon));
  $('sole').textContent = a <= 0 ? 'Il sole non tramonta' : a >= 12 ? 'Il sole non sorge' : `Alba ${alle(a)}, tramonto ${alle(24 - a)}`;
}

// ---------- previsioni ----------
const diQui = p => p && p.lat === luogo.lat && p.lon === luogo.lon;
// uomo o donna, a caso, si cambia ogni dieci minuti
let donna = Math.random() < .5, cambio = Date.now();
function vesti(p) {
  if (Date.now() - cambio > 595e3) { donna = Math.random() < .5; cambio = Date.now(); }
  const v = p && meteo.perVestirsi(p, Date.now()); $('omino').hidden = !v;
  if (v) $('omino').innerHTML = omino({ ...v, segno: meteo.tempo(v.codice).segno, donna });
}
function mostraMeteo() {
  const ore = $('ore'), giorni = $('giorni'), nota = $('nota'); ore.textContent = giorni.textContent = '';
  const p = diQui(dati) ? dati : null, eta = p ? Date.now() - p.preso : Infinity;
  vesti(p);
  const c = eta < 2 * 36e5 ? p.current : null; // piu' vecchia di due ore non e' piu' «adesso»
  const t = c && meteo.tempo(c.weather_code);
  $('gradi').textContent = c ? gradi(c.temperature_2m) : '–';
  $('segno').innerHTML = t ? meteo.icona(t.segno, !!c.is_day) : '';
  $('cielo').textContent = t ? t.testo : errore ? 'Meteo non raggiungibile' : p ? 'Aggiorno le previsioni…' : 'Cerco le previsioni…';
  const v = p && meteo.prossime(p, Date.now());
  $('altro').textContent = c ? `Percepiti ${gradi(c.apparent_temperature)}, umidità ${Math.round(c.relative_humidity_2m)}%, vento ${Math.round(c.wind_speed_10m)} km/h` : '';
  $('oggi').textContent = v && v.oggi ? `Oggi da ${gradi(v.oggi.min)} a ${gradi(v.oggi.max)}` : '';
  nota.textContent = errore && p ? `Senza rete: previsioni delle ${new Date(p.preso).toLocaleString('it-IT', { timeZone: luogo.tz, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : errore ? 'Riprovo tra poco.' : '';
  if (!v) return;
  const voce = (nome, x, giorno, temp) => {
    const e = crea('li'), s = meteo.tempo(x.codice); e.append(crea('span', 'quando', nome), disegno(s.segno, giorno), temp, crea('span', 'pioggia', x.pioggia >= 10 ? `${x.pioggia}%` : ''));
    e.querySelector('.icona').setAttribute('role', 'img'); e.querySelector('.icona').setAttribute('aria-label', s.testo); return e;
  };
  for (const x of v.ore) ore.append(voce(x.t, x, x.giorno, crea('b', '', gradi(x.gradi))));
  for (const x of v.giorni) {
    const b = crea('b', '', gradi(x.max)); b.append(crea('small', '', gradi(x.min)));
    giorni.append(voce(new Date(x.t + 'T12:00Z').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }), x, true, b));
  }
}
let prossimo = 0;
async function aggiorna() {
  const n = ++giro, l = luogo; clearTimeout(prossimo);
  try { const p = await meteo.previsioni(l); if (n !== giro) return; dati = p; errore = false; scrivi('solemeteo-dati', p); }
  catch (e) { if (n !== giro) return; console.warn('meteo', e); errore = true; }
  mostraMeteo(); prossimo = setTimeout(aggiorna, errore ? 2 * 6e4 : 15 * 6e4);
}

// ---------- luogo ----------
function applica() {
  $('nome').textContent = luogo.nome; orologio(); mostraMeteo(); aggiorna();
  if (globo) globo.vaiA(luogo);
  if (tempio) $('fuori').hidden = tempio.vaiA(luogo);
}
function scegli(l) { luogo = l; errore = false; scrivi('solemeteo-luogo', l); $('scelta').close(); applica(); }
$('luogo').onclick = () => { $('cerca').value = ''; $('trovati').textContent = ''; $('esito').textContent = `Ora: ${[luogo.nome, luogo.dove].filter(Boolean).join(', ')}`; $('stato').textContent = pronta ? 'C\'è una versione nuova.' : ''; $('scelta').showModal(); $('cerca').focus(); };
$('chiudi').onclick = () => $('scelta').close();
let attesa = 0, ricerca = 0;
async function cerca() {
  const q = $('cerca').value.trim(), n = ++ricerca, es = $('esito'), ul = $('trovati');
  if (q.length < 2) { ul.textContent = ''; es.textContent = 'Scrivi almeno due lettere.'; return; }
  es.textContent = 'Cerco…';
  let r; try { r = await meteo.cercaLuoghi(q); } catch { if (n === ricerca) { ul.textContent = ''; es.textContent = 'Ricerca non riuscita: controlla la connessione e riprova.'; } return; }
  if (n !== ricerca) return;
  ul.textContent = ''; es.textContent = r.length ? 'Tocca il luogo giusto.' : `Nessun luogo trovato per «${q}». Prova con il comune più vicino.`;
  for (const l of r) { const li = crea('li'), b = crea('button', '', l.nome); b.type = 'button'; b.append(crea('small', '', l.dove)); b.onclick = () => scegli(l); li.append(b); ul.append(li); }
}
$('cerca').oninput = () => { clearTimeout(attesa); ricerca++; attesa = setTimeout(cerca, 350); };
$('modulo').onsubmit = e => { e.preventDefault(); clearTimeout(attesa); cerca(); };

// ---------- schermo sempre acceso ----------
let veglia = null;
async function tieniAcceso() {
  if (!navigator.wakeLock || document.hidden || (veglia && !veglia.released)) return;
  try { veglia = await navigator.wakeLock.request('screen'); } catch { /* batteria bassa o permesso negato: si riprova al prossimo tocco */ }
}
addEventListener('pointerdown', tieniAcceso); tieniAcceso();

// ---------- avvio e ritmo ----------
applica();
const guasto = (id, e) => { console.error(id, e); $(id).textContent = 'Non riesco a mostrare questa parte. Riprovo tra un minuto.'; setTimeout(() => location.reload(), 6e4); };
const caratteri = Promise.race([Promise.all([document.fonts.load('60px Marcellus'), document.fonts.load('600 14px Figtree')]), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
caratteri.then(() => import('./vista-tempio.js')).then(m => { tempio = m; $('fuori').hidden = m.vaiA(luogo); $('attesa-tempio').remove(); }).catch(e => guasto('attesa-tempio', e))
  .then(() => import('./globo.js')).then(async m => { await m.pronto; globo = m; m.vaiA(luogo); $('attesa-globo').remove(); }).catch(e => guasto('attesa-globo', e));

function minuto() { orologio(); if (globo) globo.adesso(); if (tempio) tempio.adesso(); }
(function batti() { setTimeout(() => { minuto(); mostraMeteo(); batti(); }, 60050 - Date.now() % 6e4); })();
document.addEventListener('visibilitychange', () => { if (document.hidden) return; tieniAcceso(); minuto(); if (!dati || Date.now() - dati.preso > 15 * 6e4) aggiorna(); });
addEventListener('online', aggiorna);
// se la scheda grafica perde le immagini (capita sui dispositivi accesi a lungo) si riparte
addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 5000), true);

// ---------- installazione ----------
const installata = () => ['fullscreen', 'standalone'].some(m => matchMedia(`(display-mode: ${m})`).matches) && !document.fullscreenElement || navigator.standalone === true;
const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Proposta di installazione: con il tasto dove il browser lo permette, altrimenti con le istruzioni. */
function proponi() {
  $('testo-invito').textContent = window.invito ? 'L\'app avrà la sua icona, si aprirà a tutto schermo e funzionerà anche senza rete.'
    : apple ? 'In Safari tocca Condividi, poi «Aggiungi alla schermata Home».' : 'Apri il menu del browser (i tre puntini) e tocca «Installa app» o «Aggiungi a schermata Home».';
  $('installa').hidden = !window.invito; $('non-ora').textContent = window.invito ? 'Non ora' : 'Ho capito';
  if (!$('invito').open) $('invito').showModal();
}
const primaVolta = () => { if (!installata() && !leggi('solemeteo-invito') && !$('scelta').open) proponi(); };
$('installa-qui').hidden = installata();
$('installa-qui').onclick = () => { $('scelta').close(); proponi(); };
$('installa').onclick = async () => { const i = window.invito; if (!i) return; window.invito = null; $('invito').close(); try { await i.prompt(); } catch (e) { console.warn('installazione', e); } }; // un invito vale una volta sola
$('non-ora').onclick = () => $('invito').close();
$('invito').addEventListener('close', () => scrivi('solemeteo-invito', true)); // proposto una volta; poi resta il tasto nella finestra del luogo
addEventListener('appinstalled', () => { window.invito = null; $('installa-qui').hidden = true; if ($('invito').open) $('invito').close(); });
// si aspetta l'invito del browser; se non arriva, dopo qualche secondo si danno le istruzioni
if (window.invito) primaVolta(); else { addEventListener('invito', () => { if ($('invito').open) proponi(); else primaVolta(); }); setTimeout(primaVolta, apple ? 1500 : 8000); }

// ---------- versione e aggiornamenti ----------
$('numero').textContent = NUMERO;
let registro = null, pronta = null, voluto = false;
const chiediNumero = w => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = e => ok(e.data); setTimeout(ok, 2000, ''); w.postMessage('numero', [c.port2]); });
async function nuova(w) {
  pronta = w; const n = await chiediNumero(w); if (pronta !== w) return;
  $('aggiorna').textContent = n && n !== NUMERO ? `Aggiorna alla versione ${n}` : 'Aggiorna l\'app'; $('aggiorna').hidden = false; $('stato').textContent = 'C\'è una versione nuova.';
}
$('aggiorna').onclick = () => { if (!pronta) return; voluto = true; $('aggiorna').disabled = true; $('aggiorna').textContent = 'Aggiorno…'; pronta.postMessage('aggiorna'); };
function segui(w) { w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) nuova(w); if (w.state === 'redundant' && w !== pronta) $('stato').textContent = 'Aggiornamento non riuscito: riprova.'; }); }
async function controlla(aMano) {
  if (!registro) { if (aMano) $('stato').textContent = 'Aggiornamenti non disponibili in questo browser.'; return; }
  if (aMano) $('stato').textContent = 'Controllo…';
  try {
    await registro.update();
    if (aMano) $('stato').textContent = registro.waiting ? 'C\'è una versione nuova.' : registro.installing ? 'Scarico la versione nuova…' : 'Hai già la versione più recente.';
  } catch { if (aMano) $('stato').textContent = 'Controllo non riuscito: serve la connessione.'; }
}
$('controlla').onclick = () => controlla(true);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (voluto) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    registro = r; r.addEventListener('updatefound', () => segui(r.installing));
    if (r.waiting && navigator.serviceWorker.controller) nuova(r.waiting); else segui(r.installing);
    setInterval(() => controlla(), 36e5); addEventListener('online', () => controlla());
  }).catch(e => console.warn('service worker', e));
}
