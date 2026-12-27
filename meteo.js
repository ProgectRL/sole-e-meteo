// Previsioni e ricerca dei luoghi: Open-Meteo, gratuito per uso non commerciale e senza chiave.
const PREVISIONI = 'https://api.open-meteo.com/v1/forecast', LUOGHI = 'https://geocoding-api.open-meteo.com/v1/search';

/** Codice meteo WMO: descrizione e disegno. */
export function tempo(c) {
  const v = [
    [[0], 'Sereno', 'sereno'], [[1], 'Quasi sereno', 'poco'], [[2], 'Poco nuvoloso', 'poco'], [[3], 'Coperto', 'nuvole'],
    [[45, 48], 'Nebbia', 'nebbia'], [[51, 53, 55], 'Pioviggine', 'pioggia'], [[56, 57], 'Pioviggine gelata', 'gelo'],
    [[61], 'Pioggia debole', 'pioggia'], [[63], 'Pioggia', 'pioggia'], [[65], 'Pioggia forte', 'pioggia'], [[66, 67], 'Pioggia gelata', 'gelo'],
    [[71], 'Neve debole', 'neve'], [[73], 'Neve', 'neve'], [[75], 'Neve forte', 'neve'], [[77], 'Neve granulosa', 'neve'],
    [[80, 81], 'Rovesci', 'rovesci'], [[82], 'Rovesci forti', 'pioggia'], [[85, 86], 'Rovesci di neve', 'neve'],
    [[95], 'Temporale', 'temporale'], [[96, 97, 99], 'Temporale forte', 'temporale'],
  ].find(([k]) => k.includes(c));
  return v ? { testo: v[1], segno: v[2] } : { testo: 'Dato non disponibile', segno: 'nuvole' };
}

const SOLE = '<g stroke="#ffd23f" stroke-width="3.4" stroke-linecap="round"><path d="M32 6v6M32 52v6M6 32h6M52 32h6M13.6 13.6l4.3 4.3M46.1 46.1l4.3 4.3M13.6 50.4l4.3-4.3M46.1 17.9l4.3-4.3"/></g><circle cx="32" cy="32" r="12.5" fill="#ffd23f"/>';
const LUNA = '<path d="M42 40.5A19 19 0 0 1 25 14a19 19 0 1 0 22.500 25.500a19 19 0 0 1-5.500 1z" fill="#dfe7f7"/>';
const nube = (y = 0, c = '#dbe6f4') => `<path transform="translate(0 ${y})" d="M18 46a10 10 0 0 1-.6-20A15 15 0 0 1 46 23.500a11.300 11.300 0 0 1 1 22.500z" fill="${c}"/>`;
const gocce = (n, c = '#6fb4ff') => [[21, 48], [32, 50], [43, 48]].slice(0, n).map(([x, y]) => `<path d="M${x} ${y}l-3 9" stroke="${c}" stroke-width="3.400" stroke-linecap="round"/>`).join('');
const fiocchi = [[20, 51], [32, 56], [44, 51]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.700" fill="#fff"/>`).join('');
const astro = g => `<g transform="translate(${g ? '20 -5' : '18 -6'}) scale(.68)">${g ? SOLE : LUNA}</g>`;
/** Icona SVG; giorno falso mostra la Luna al posto del Sole. */
export function icona(segno, giorno = true) {
  const d = {
    sereno: () => giorno ? SOLE : LUNA, poco: () => astro(giorno) + nube(6), nuvole: () => `<g transform="translate(13 -5) scale(.8)">${nube(0, '#8fa6c6')}</g>` + nube(5),
    nebbia: () => nube(-8) + '<path d="M12 45h40M17 53h30" stroke="#aebfd6" stroke-width="3.400" stroke-linecap="round"/>',
    pioggia: () => nube(-6) + gocce(3), rovesci: () => astro(giorno) + nube(-1) + gocce(3), gelo: () => nube(-6) + gocce(2) + '<circle cx="42" cy="53" r="2.700" fill="#fff"/>',
    neve: () => nube(-6) + fiocchi, temporale: () => nube(-6, '#a9bad3') + '<path d="M34 38l-9 12h7l-3 10 11-14h-7l4-8z" fill="#ffd23f"/>',
  }[segno]();
  return `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none">${d}</svg>`;
}

/** Data e ora locali di un fuso, come "2026-12-27T08:15": lo stesso formato delle risposte di Open-Meteo. */
export const oraLocale = (ms, tz) => new Date(ms).toLocaleString('sv-SE', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).replace(' ', 'T');

async function json(base, q) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
  try { const r = await fetch(base + '?' + new URLSearchParams(q), { signal: stop.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}
export async function previsioni(l) {
  const d = await json(PREVISIONI, {
    latitude: l.lat.toFixed(2), longitude: l.lon.toFixed(2), timezone: l.tz || 'auto', forecast_days: 7,
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m',
    hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  });
  if (!d.current || !d.hourly || !d.daily) throw new Error('risposta incompleta');
  return { preso: Date.now(), lat: l.lat, lon: l.lon, tz: d.timezone, current: d.current, hourly: d.hourly, daily: d.daily };
}
export async function cercaLuoghi(nome) {
  const d = await json(LUOGHI, { name: nome, count: 8, language: 'it' });
  return (d.results || []).filter(r => r.timezone).map(r => ({
    nome: r.name, dove: [...new Set([r.admin3, r.admin2, r.admin1, r.country].filter(x => x && x !== r.name))].join(', '), lat: r.latitude, lon: r.longitude, tz: r.timezone,
  }));
}

/** Il tempo con cui vestire il figurino: quello misurato, o se e' vecchio di oltre due ore quello previsto per l'ora attuale; null se manca. */
export function perVestirsi(p, ms) {
  const c = p.current; if (ms - p.preso < 2 * 36e5) return { gradi: c.apparent_temperature ?? c.temperature_2m, codice: c.weather_code, giorno: !!c.is_day, vento: c.wind_speed_10m };
  const h = p.hourly, i = h.time.indexOf(oraLocale(ms, p.tz).slice(0, 13) + ':00');
  return i < 0 ? null : { gradi: h.temperature_2m[i], codice: h.weather_code[i], giorno: !!h.is_day[i], vento: 0 };
}

/** Da previsioni gia' scaricate: le ore a passo di tre dopo adesso e i giorni dopo oggi. */
export function prossime(p, ms, nOre = 5, nGiorni = 5) {
  const ora = oraLocale(ms, p.tz), h = p.hourly, g = p.daily, ore = [], giorni = [];
  let i = h.time.findIndex(t => t > ora);
  for (; i >= 0 && i < h.time.length && ore.length < nOre; i += 3) ore.push({ t: h.time[i].slice(11, 16), gradi: h.temperature_2m[i], codice: h.weather_code[i], pioggia: h.precipitation_probability[i], giorno: !!h.is_day[i] });
  g.time.forEach((t, k) => { if (t > ora.slice(0, 10) && giorni.length < nGiorni) giorni.push({ t, min: g.temperature_2m_min[k], max: g.temperature_2m_max[k], codice: g.weather_code[k], pioggia: g.precipitation_probability_max[k] }); });
  const k = g.time.indexOf(ora.slice(0, 10));
  return { ore, giorni, oggi: k < 0 ? null : { min: g.temperature_2m_min[k], max: g.temperature_2m_max[k] } };
}
