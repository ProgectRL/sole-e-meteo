// Schermata per tablet: un solo luogo comanda globo, tempio e previsioni.
import { sole, istante, oraSolare, oraAlba } from './sole.js';
import * as meteo from './meteo.js';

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
function mostraMeteo() {
  const ore = $('ore'), giorni = $('giorni'), nota = $('nota'); ore.textContent = giorni.textContent = '';
  const p = diQui(dati) ? dati : null, eta = p ? Date.now() - p.preso : Infinity;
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
$('luogo').onclick = () => { $('cerca').value = ''; $('trovati').textContent = ''; $('esito').textContent = `Ora: ${[luogo.nome, luogo.dove].filter(Boolean).join(', ')}`; $('scelta').showModal(); $('cerca').focus(); };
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

if ('serviceWorker' in navigator) {
  const aveva = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => setInterval(() => r.update().catch(() => {}), 6 * 36e5)).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (aveva) location.reload(); }); // versione nuova pubblicata
}
