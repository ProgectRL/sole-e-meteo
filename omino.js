// I figurini del meteo: un uomo o una donna, eleganti, vestiti secondo la temperatura percepita, nella scena del tempo che fa.
const PIOVE = ['pioggia', 'rovesci', 'gelo', 'temporale'];
const P = '#ecc0a0', P2 = '#d9a582', INCHIOSTRO = '#2a2430';

/** Che cosa indossa e che cosa ha intorno; gradi: temperatura percepita, segno: quello di tempo() in meteo.js. */
export function scegliAbiti({ gradi, segno, giorno = true, vento = 0, donna = false }) {
  const abito = gradi <= 3 ? 'gelo' : gradi <= 11 ? 'freddo' : gradi <= 18 ? 'fresco' : gradi <= 26 ? 'mite' : 'caldo';
  const ombrello = PIOVE.includes(segno), sereno = segno === 'sereno' || segno === 'poco';
  return { donna, abito, ombrello, neve: segno === 'neve', nebbia: segno === 'nebbia', temporale: segno === 'temporale', giorno, sereno, vento: vento >= 30, occhiali: giorno && sereno && (abito === 'mite' || abito === 'caldo') };
}
const NOMI = {
  uomo: { gelo: 'cappotto lungo, sciarpa, guanti e cappello', freddo: 'cappotto e sciarpa', fresco: 'giacca e camicia', mite: 'camicia e pantaloni chiari', caldo: 'camicia di lino, accaldato' },
  donna: { gelo: 'cappotto lungo, colbacco e guanti', freddo: 'cappotto e sciarpa', fresco: 'trench e foulard', mite: 'abito leggero', caldo: 'abito estivo e ventaglio, accaldata' },
};
export function descrizione(s) {
  const chi = s.donna ? 'donna' : 'uomo';
  return `${s.donna ? 'Una donna' : 'Un uomo'} con ${!s.donna && s.abito === 'fresco' && s.ombrello ? 'trench e cravatta' : NOMI[chi][s.abito]}${s.ombrello ? ', sotto l\'ombrello' : ''}${s.neve ? ', nella neve' : ''}${s.nebbia ? ', nella nebbia' : ''}`;
}

const tratto = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const forma = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`;
const buio = (d, o = .13) => forma(d, '#120c1c', `opacity="${o}"`);
const tondo = (x, y, r, c, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${o}/>`;
const nube = (x, y, k, c, o = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M10 24a9 9 0 0 1 0-18A14 14 0 0 1 36 4a10 10 0 0 1 3 20z" fill="${c}" opacity="${o}"/>`;

function sfondo(s) {
  const notte = !s.giorno, caldo = s.abito === 'caldo';
  const [a, b] = notte ? (s.nebbia ? ['#3a4660', '#6b7890'] : ['#0e1a3c', '#3b5183']) : s.temporale ? ['#4d586e', '#929db0'] : s.nebbia ? ['#b3bdc8', '#dfe3e6'] : s.neve ? ['#a7b9ce', '#e6edf4'] : s.ombrello ? ['#73869e', '#b7c5d3'] : !s.sereno ? ['#94aac2', '#d5dfe8'] : caldo ? ['#5fa9d8', '#fbe3b4'] : ['#5b9fd2', '#d3e8f4'];
  let d = `<defs><linearGradient id="om-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".85" stop-color="${b}"/></linearGradient><clipPath id="om-taglio"><rect width="140" height="212" rx="12"/></clipPath></defs><g clip-path="url(#om-taglio)"><rect width="140" height="212" fill="url(#om-cielo)"/>`;
  if (s.sereno) d += notte ? forma('M32 36A15 15 0 0 1 19 15a15 15 0 1 0 18 20a15 15 0 0 1-5 1z', '#eef2fb') + [[112, 18, 1.3], [98, 40, 1], [124, 58, 1.2], [56, 12, 1], [14, 72, 1.2]].map(([x, y, r]) => tondo(x, y, r, '#fff')).join('')
    : tondo(26, 30, caldo ? 24 : 19, '#fff0b8', 'opacity=".45"') + tondo(26, 30, caldo ? 15 : 12, '#ffd65a');
  const n = notte ? '#61729a' : s.temporale ? '#3d485d' : s.ombrello ? '#5e7089' : '#f6f9fc';
  if (!s.sereno && !s.nebbia) d += nube(3, 14, 1, n, .9) + nube(92, 26, .9, n, .75) + nube(48, 3, .75, n, .6);
  if (s.temporale) d += forma('M20 44l-8 19h7l-5 19 16-25h-8l6-13z', '#ffdf70');
  // colline e cipressi, poi il selciato
  const v = notte ? ['#33476b', '#263858'] : s.neve ? ['#c9d6e4', '#8fa3b8'] : s.nebbia ? ['#b9c2c6', '#96a3a6'] : s.ombrello ? ['#8397a0', '#5e7679'] : caldo ? ['#c9bd7c', '#6f8252'] : s.abito === 'gelo' || s.abito === 'freddo' ? ['#a9b19a', '#66786a'] : ['#8fb283', '#54795a'];
  d += forma('M0 150q30-22 66-9t74-10v60H0z', v[0]);
  d += [[12, 150, 34], [22, 148, 24], [120, 143, 40], [131, 143, 28]].map(([x, y, h]) => forma(`M${x} ${y - h}q6 ${h * .6} 3.500 ${h + 6}h-7q-2.500-${h * .4} 3.500-${h + 6}z`, v[1])).join('');
  d += forma('M0 176q70-8 140 0v36H0z', s.neve ? '#f3f7fb' : notte ? '#46546f' : s.ombrello ? '#8a97a5' : caldo ? '#e3d3ad' : '#c9c3b6');
  d += s.ombrello ? `<ellipse cx="72" cy="203" rx="42" ry="4" fill="#dcebf7" opacity="${notte ? .3 : .55}"/>` : '<ellipse cx="72" cy="202" rx="27" ry="3" fill="#120c1c" opacity=".2"/>';
  if (s.nebbia) d += [[-8, 98, 84], [66, 118, 90], [2, 142, 100]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="10" rx="5" fill="#fff" opacity=".4"/>`).join('');
  return d;
}

/** Ombrello da passeggio, con la mano in (x, y). */
function ombrello(c) {
  return tratto('M98 92L87.500-6', '#4a3423', 1.8) + tratto('M98 92q1.200 6-2 6.500t-3-3', '#7a5232', 2.4)
    + forma('M37 25Q44-6 86-9Q124-9 135 17Q127 13 119 19Q110 14 102 20Q93 15 84 21.500Q75 16 66 23Q57 18 51 24.500Q44 20 37 25z', c)
    + forma('M86-9Q66 0 66 23Q75 16 84 21.500Q93 15 102 20Q101-2 86-9z', '#fff', 'opacity=".16"') + buio('M86-9Q117-4 119 19Q127 13 135 17Q124-9 86-9z', .18) + tratto('M86.800-9l-.4-3.500', '#4a3423', 1.6);
}
const volto = (s, labbra) => (s.occhiali
  ? forma('M61.500 40.500h7.700v2q-.6 3.600-3.900 3.600t-3.800-3.600zM71 40.500h7.700v2q-.6 3.600-3.900 3.600T71 42.500z', '#1d1a22') + tratto('M60.500 41h19', '#1d1a22', 1)
  : tratto('M63.800 42.600q1.700-1.200 3.400 0M73 42.600q1.700-1.200 3.400 0', INCHIOSTRO, 1.3) + tondo(65.6, 43.3, 1, INCHIOSTRO) + tondo(74.7, 43.3, 1, INCHIOSTRO) + tratto('M63 39.400q2.200-1.300 4.300-.3M73 39.100q2.200-1 4.300.3', '#4a3428', 1))
  + tratto('M70.300 43.500l-1 4.200h1.700', '#c08a68', .9) + labbra;
const viso = forma('M61 38Q61 28.500 70 28.500T79 38Q79.500 46 75.500 51Q70 56 64.500 51Q60.500 46 61 38z', P) + forma('M75 30Q79 33 79 38Q79.500 46 75.500 51Q73 53.500 70.500 53.700Q77 46 75 30z', P2, 'opacity=".5"');
const gocce = [[56, 33], [54, 45], [86, 47]].map(([x, y]) => forma(`M${x} ${y}q3 4 0 6q-3-2 0-6z`, '#e4f5ff', 'stroke="#4a9fd4" stroke-width=".7"')).join('');

function uomo(s) {
  const { abito } = s, capp = abito === 'gelo' || abito === 'freddo', T = {
    gelo: { sopra: '#b98a56', sotto: '#2d3140', lung: 152, guanto: '#4a2f22' }, freddo: { sopra: '#27395c', sotto: '#6c7079', lung: 134 },
    fresco: s.ombrello ? { sopra: '#c9b288', sotto: '#2f3a50', lung: 138 } : { sopra: '#2f4a74', sotto: '#b7a486', lung: 116 }, mite: { sopra: '#f5f7fa', sotto: '#c3ae8b', lung: 106 }, caldo: { sopra: '#dcebf4', sotto: '#efe6d3', lung: 109 },
  }[abito], cam = abito === 'mite' || abito === 'caldo', mano = T.guanto || P;
  let d = '';
  // pantaloni con la piega e scarpe di cuoio
  d += forma('M57 104H84L84.500 185H74.500L70.800 122L66.500 185H56.500z', T.sotto) + buio('M71 104H84L84.500 185H74.500L70.800 122z', .12) + tratto('M61.500 124V183M79.500 124V183', '#120c1c', .7, 'opacity=".28"');
  const cuoio = abito === 'mite' || abito === 'caldo' ? '#9a6238' : abito === 'fresco' && !s.ombrello ? '#7a4527' : '#3a231a';
  d += forma('M56.500 184.500H66.500V190.500H51.500Q51.500 187 56.500 184.500zM74.500 184.500H84.500Q89.500 187 89.500 190.500H74.500z', cuoio) + tratto('M51.500 190.700H66.500M74.500 190.700H89.500', '#1a1010', 1.1);
  // braccio a sinistra di chi guarda: mano in tasca col cappotto
  const manica = (p, w = 9) => tratto(p, T.sopra, w) + tratto(p, '#120c1c', w, 'opacity=".09"');
  if (cam) d += tratto('M47 92L48 111', P, 6) + `<ellipse cx="48" cy="114" rx="3.400" ry="4.600" fill="${P}"/>` + manica(abito === 'mite' ? 'M53 68L47 90L47.300 97' : 'M53 68L48.500 84', 8.5);
  else if (capp) d += manica('M53 69L45 92L54 111', 9.5);
  else d += `<ellipse cx="47.500" cy="119" rx="3.400" ry="4.800" fill="${mano}"/>` + manica('M53 69L46.500 92L47.300 112') + tratto('M43.500 114.500h7.500', '#fff', 1.6);
  // busto
  d += forma('M65 50h10v14h-10z', P2);
  const L = T.lung, b = cam ? 0 : 1, sagoma = `M64 59Q53 61 ${50 - b} 69L${55 - b} 94L${(cam ? 56 : 54) - b * (L > 125 ? 2 : 0)} ${L}H${(cam ? 85 : 87) + b * (L > 125 ? 2 : 0)}L${86 + b} 94L${91 + b} 69Q88 61 77 59Q70.500 64 64 59z`;
  d += forma(sagoma, T.sopra) + buio(`M77 59Q88 61 ${91 + b} 69L${86 + b} 94L${(cam ? 85 : 87) + b * (L > 125 ? 2 : 0)} ${L}H72Q76 86 74 62z`, .1);
  if (cam) {
    d += forma('M64 58.500L70.500 72L77 58.500Q70.500 63 64 58.500z', P) + forma('M64 57.500L61.500 62L67 69L70.500 64zM77 57.500L79.500 62L74 69L70.500 64z', '#fff') + tratto('M64 58L61.500 62L67 69L70.500 71L74 69L79.500 62L77 58', '#9fb0c0', .8) + tratto('M70.500 72V105', '#a9bac8', .9) + [78, 86, 94].map(y => tondo(70.5, y, .8, '#8b9cab')).join('');
    d += abito === 'mite' ? `<rect x="56" y="103.500" width="29" height="4" rx="1" fill="#7a4a2a"/><rect x="68.500" y="103.300" width="4.500" height="4.400" rx=".8" fill="#d9b864"/>` : tratto('M76 80h6v6', '#9fb0c0', .8);
  } else {
    // camicia o dolcevita, revers, bottoni
    d += forma('M64 58L70.500 92L77 58z', abito === 'gelo' ? '#2a2c36' : abito === 'freddo' ? '#d8dbe0' : '#f4f6f9');
    if (abito === 'fresco' && !s.ombrello) d += forma('M64 57.500L70.500 63L77 57.500L79 62L73.500 67.500L70.500 63.500L67.500 67.500L62 62z', '#fff') + tratto('M70.500 68V90', '#c7d0da', .8);
    if (abito === 'fresco' && s.ombrello) d += forma('M69 64h3l1.500 20-3 5-3-5z', '#7a2436') + forma('M64 57.500L70.500 64L77 57.500L79 61L73.500 67L70.500 64L67.500 67L62 61z', '#fff');
    d += forma('M64 58.500L56.500 70L61.500 73.500L59.500 76.500L70.500 95L69 82z', T.sopra) + forma('M77 58.500L84.500 70L79.500 73.500L81.500 76.500L70.500 95L72 82z', T.sopra) + tratto('M64 58.500L56.500 70L61.500 73.500L59.500 76.500L70.500 95M77 58.500L84.500 70L79.500 73.500L81.500 76.500L70.500 95', '#120c1c', .8, 'opacity=".42"');
    d += tratto(`M70.500 95V${L - 1}`, '#120c1c', .8, 'opacity=".35"') + (L > 125 ? [[65, 100], [76, 100], [65, 110], [76, 110]] : [[70.5, 98], [70.5, 105]]).map(([x, y]) => tondo(x, y, 1.1, abito === 'freddo' ? '#d5b25e' : '#4a3020')).join('') + tratto('M56.500 107l6.500-1M84.500 107l-6.500-1', '#120c1c', 1, 'opacity=".4"');
    if (abito === 'fresco' && s.ombrello) d += forma('M54 92.500h33v4.500H54z', '#ad9468') + '<rect x="68" y="91.800" width="5.500" height="5.800" rx="1" fill="none" stroke="#5b4326" stroke-width="1.100"/>';
    if (abito === 'fresco' && !s.ombrello) d += forma('M78.500 79.500l1.500-3 1.500 2 1.500-2.500 1 3.500z', '#fff');
  }
  // testa: barba curata, capelli con la riga
  d += tondo(61, 42.5, 2.2, P2) + tondo(79, 42.5, 2.2, P2) + viso + forma('M61 42.500Q62.500 47 65 47.500Q70 45.800 75 47.500Q77.500 47 79 42.500Q79.500 48 75.500 51.500Q70 56.500 64.500 51.500Q60.500 48 61 42.500z', '#4b3529', 'opacity=".78"') + volto(s, tratto('M67.500 49.700q2.500 1.200 5 0', '#c98068', 1.3));
  if (abito === 'gelo' || (abito === 'caldo' && !s.ombrello && s.giorno)) { // borsalino d'inverno, panama d'estate
    const c = abito === 'gelo' ? ['#3a3d49', '#1f212a'] : ['#f3e8cf', '#2b2f3c'];
    d += forma('M61 35.500Q60.500 39 61.500 41L62.500 35zM79 35.500Q79.500 39 78.500 41L77.500 35z', '#3c2a20') + forma('M60 34.500Q60.500 21.500 65.500 21Q70 23.500 74.500 21Q79.500 21.500 80 34.500z', c[0]) + forma('M60 34.500L60.300 30.200Q70 33.500 79.700 30.200L80 34.500z', c[1]) + forma('M51 33.500Q70 38 89 33.500Q85 38.500 70 38.500T51 33.500z', c[0]) + tratto('M53 34.800Q70 39.500 87 34.800', '#120c1c', .7, 'opacity=".3"');
  } else d += forma('M61 40.500Q58 28 66.500 25.500Q77.500 22.500 80.500 31.500Q81 36 79 40.500Q78.500 35.500 76.500 33.500Q69.500 34.500 65 31.500Q62 35 61 40.500z', '#3c2a20') + tratto('M65 31Q69 27 76 27.500', '#6b4d3b', .8);
  if (capp) { // sciarpa annodata
    const c = abito === 'gelo' ? '#7a2436' : '#9aa3b0', c2 = abito === 'gelo' ? '#5f1a29' : '#7e8896';
    d += forma('M61.500 54.500Q70 60.500 79 54.500L80.500 61Q70.500 68.500 60 61z', c) + (s.vento ? forma('M77 58q13-7 22-1t18-4l1 7q-9 6-19 1t-21 3z', c2) : forma('M67 62.500l7-.5 2 25h-7.500z', c2) + tratto('M69.500 87.500v3M72 87.500v3M74.700 87.500v3', c2, 1.1));
  }
  // braccio a destra
  if (s.ombrello) { d += ombrello(abito === 'fresco' ? '#5a2433' : '#23304a'); d += cam ? tratto('M97 91L97 84', P, 6) + manica('M88 68L98.500 92L98 88', 8.5) : manica('M88 69L99 94L98 89'); d += `<ellipse cx="97.300" cy="82" rx="3.800" ry="4.300" fill="${mano}"/>`; }
  else if (abito === 'caldo') d += tratto('M97 78L101 73L82 36', P, 6) + forma('M74 33q5-5 11-2l2 7q-5-1-7 3-2-4-6-8z', '#fff', 'stroke="#c9d3dc" stroke-width=".7"') + tondo(83, 36.5, 3.4, P) + manica('M88 68L98 76', 8.5) + gocce;
  else if (cam) d += tratto('M94 92L93 111', P2, 6) + `<ellipse cx="93" cy="114" rx="3.400" ry="4.600" fill="${P2}"/>` + manica('M88 68L94 90L93.700 97', 8.5);
  else d += `<ellipse cx="94" cy="119" rx="3.400" ry="4.800" fill="${T.guanto || P2}"/>` + manica('M88 69L95 92L94.200 112') + (capp ? '' : tratto('M90.500 114.500h7.500', '#fff', 1.6));
  return d;
}

function donna(s) {
  const { abito } = s, capp = abito === 'gelo' || abito === 'freddo', T = {
    gelo: { sopra: '#7d1f35', lung: 158, guanto: '#1f1a22', gamba: '#1f1a22' }, freddo: { sopra: '#c79a63', lung: 146, gamba: '#2a2530' }, fresco: { sopra: '#d6c19a', lung: 140, gamba: '#25304a' }, mite: { sopra: '#2f6b62', lung: 146, gamba: P }, caldo: { sopra: '#f6f1e6', lung: 150, gamba: P },
  }[abito], nuda = abito === 'mite' || abito === 'caldo', mano = T.guanto || P, L = T.lung;
  const chioma = '#5a3524';
  let d = '';
  // gambe e tacchi
  d += forma(`M62.500 ${L - 6}H69.500L68 183H63.500zM72 ${L - 6}H79L77.500 183H73z`, T.gamba) + buio(`M72 ${L - 6}H79L77.500 183H73z`, .1);
  const sc = nuda ? (abito === 'mite' ? '#b5623c' : '#c99a4e') : abito === 'fresco' ? '#7d1f35' : '#1f1a22';
  if (capp || (s.ombrello && abito === 'fresco')) d += forma(`M62 ${L + 2}H70L69 184L68.500 190.500H60Q60 186 63 184zM71.500 ${L + 2}H79.500L78.500 184Q81.500 186 81.500 190.500H73L72.500 184z`, abito === 'freddo' ? '#4a2c1f' : '#1f1a22');
  else d += forma('M63.300 181.500H68.500L68.800 190.500H67.300L66.500 187Q64 188 63.500 190.500H59.500Q60 186 63.300 181.500zM72.800 181.500H78Q81.500 186 82 190.500H78Q77.500 188 75 187L74.200 190.500H72.700z', sc);
  // capelli dietro le spalle
  const raccolti = abito === 'caldo' || abito === 'mite';
  if (!raccolti) d += forma('M60 34Q55 48 58 60Q60 68 66 69H75Q81 68 83 60Q85 48 80 34z', chioma);
  const manica = (p, w = 8) => tratto(p, T.sopra, w) + tratto(p, '#120c1c', w, 'opacity=".09"');
  // braccio a sinistra di chi guarda, con la borsa
  if (nuda) d += tratto('M57 68L51 90L52 111', P, 5.2) + (abito === 'mite' ? manica('M57 67L54.500 75', 7.5) : '');
  else d += manica('M57 68L50 91L51.500 109');
  d += `<ellipse cx="52" cy="114" rx="2.900" ry="4.200" fill="${mano}"/>`;
  const borsa = { gelo: '#1f1a22', freddo: '#6d2c1f', fresco: '#7d1f35', mite: '#c98a4b', caldo: '#c9a469' }[abito];
  d += tratto('M46 125q0-10 6-10t6 10', borsa, 1.5) + `<rect x="42.500" y="124" width="19" height="14" rx="2.500" fill="${borsa}"/><path d="M42.500 126.500h19v3.500q-9.500 5-19 0z" fill="#fff" opacity=".14"/><rect x="50.500" y="130" width="3" height="3" rx=".6" fill="#e2c06a"/>`;
  // collo, busto e gonna
  d += forma('M66.500 49h7.500v14h-7.500z', P2) + (nuda ? forma('M60 63Q70 60 81 63L78 74H62z', P) : '');
  const ampia = abito === 'mite' || abito === 'caldo' ? 6 : capp ? 3 : 2;
  const alto = abito === 'caldo' ? 'M61.500 62L60.500 72L62.500 92' : nuda ? 'M60.500 61.500Q55 63.500 54.500 69L62 92' : 'M65 58.500Q56 61 54 68L61.500 92', dx = abito === 'caldo' ? 'L78.500 92L80.500 72L79.500 62Q70.500 76 61.500 62z' : nuda ? 'L79 92L86.500 69Q86 63.500 80.500 61.500L70.500 76z' : 'L79.500 92L87 68Q85 61 76 58.500Q70.500 63 65 58.500z';
  d += forma(`${alto}L${57 - ampia} ${L - 2}Q${70.5} ${L + 3} ${84 + ampia} ${L - 2}${dx}`, T.sopra) + buio(`M79 92L${84 + ampia} ${L - 2}Q78 ${L + 1} 72 ${L + .5}Q75 120 72 92Q76 78 74 70L82 64L86 69z`, .1);
  d += tratto(`M66 100Q64 125 62 ${L - 4}M75 100Q77 125 79 ${L - 4}`, '#120c1c', .8, 'opacity=".22"');
  if (nuda) {
    d += forma('M61.500 90.500h18l.3 4.500H61.200z', abito === 'mite' ? '#1f4a44' : '#c9a469');
    if (abito === 'caldo') d += [[64, 108], [74, 104], [69, 120], [79, 119], [60, 126], [73, 134], [83, 138], [64, 142], [66, 82], [74, 84]].map(([x, y]) => tondo(x, y, 1.7, '#d9826a', 'opacity=".75"') + tondo(x + 1.8, y + 1.6, 1.1, '#7fa27a')).join('');
    d += tratto('M64.500 60.500Q70 66 76 60.500', '#e2c06a', .9) + tondo(70.2, 64, 1.1, '#e2c06a');
  } else {
    d += forma('M65 58.500L58 69L64 72.500L70.500 92L70 74zM76 58.500L83 69L77 72.500L70.500 92L71 74z', T.sopra) + tratto('M65 58.500L58 69L64 72.500L70.500 92M76 58.500L83 69L77 72.500L70.500 92', '#120c1c', .8, 'opacity=".42"') + tratto(`M70.500 98V${L - 1}`, '#120c1c', .8, 'opacity=".32"');
    d += forma('M61 90.500h19l.4 5H60.600z', abito === 'gelo' ? '#1f1a22' : abito === 'freddo' ? '#a67b48' : '#b79d6d') + (abito === 'freddo' ? forma('M69 95l-4 15 3.500 1 3-15z', '#a67b48') : '<rect x="67.500" y="89.800" width="6" height="6.400" rx="1" fill="none" stroke="#e2c06a" stroke-width="1.200"/>');
    if (abito === 'fresco') d += [[65, 82], [76, 82], [66, 103], [75, 103]].map(([x, y]) => tondo(x, y, 1, '#6b4d2c')).join('');
  }
  // testa
  if (raccolti) d += tondo(81, 33, 5.2, chioma);
  d += viso + volto(s, forma('M67.500 48.700q1.500-1.200 2.700-.4 1.300-.8 2.800.4-2.700 2.500-5.500 0z', '#b3283f')) + tondo(63.5, 47, 2, '#e28a78', 'opacity=".35"') + tondo(76.5, 47, 2, '#e28a78', 'opacity=".35"');
  if (!s.occhiali) d += tratto('M63.500 42.700l-1.200-.8M76.600 42.700l1.200-.8', INCHIOSTRO, .8);
  d += raccolti ? forma('M61 41Q58.500 27 70 25.500Q81.500 26 79.500 41Q78 33 71 31Q64 33 61 41z', chioma) : forma('M61.500 48Q60 38 68 31Q76 33 79 48Q84 42 81.500 33Q78.500 25 70 25T58.500 33Q56.500 42 61.500 48z', chioma) + tratto('M68 30Q62 34 60.500 44M70 30Q77.500 34 80 44', '#8a5a3f', .8);
  d += tondo(61, 47.5, 1, '#f3ead2') + tondo(79.2, 47.5, 1, '#f3ead2');
  if (abito === 'gelo') d += forma('M57 36Q56 21 70 20.500T83.500 36Q70.500 40.500 57 36z', '#4a3a34') + tratto('M59 31l2 5M64 26l1.500 7M70 24v8M76 26l-1.500 7M81.500 31l-2 5', '#6d5850', 1.2)
    + forma('M58 58Q62 53.500 66 58Q70.500 62 75 58Q79 53.500 83 58Q85 65 78 67.500Q70.500 72 63 67.500Q56 65 58 58z', '#4a3a34') + tratto('M61 60l2 4M67 62l1 5M74 62l-1 5M80 60l-2 4', '#6d5850', 1.2);
  if (abito === 'freddo' || (s.neve && abito !== 'gelo')) d += forma('M57 34Q55 23 69 21.500Q84 21 82.500 31Q70 29 57 34z', '#7d1f35') + tratto('M70 21.500l.5-2.500', '#7d1f35', 1.6);
  if (abito === 'freddo' || abito === 'fresco') { // sciarpa o foulard
    const c = abito === 'freddo' ? '#e6ddcf' : '#2f5f8f', c2 = abito === 'freddo' ? '#cfc3b0' : '#d9a93a';
    d += forma('M61.500 54Q70 60 79 54L81 61Q70.500 69 60 61z', c) + (s.vento ? forma('M78 58q12-7 21-1t17-4l1 7q-9 6-18 1t-20 3z', c2) : abito === 'freddo' ? forma('M71 63l7-1 2 25h-7z', c2) + tratto('M74.500 87.500v2.500M77 87.500v2.500', c2, 1) : forma('M69 63l-6 10 7-3 5 5-1-12z', c2));
  }
  if (abito === 'caldo' && s.giorno && !s.ombrello) d += forma('M60.500 32.500Q60 21 70 20.500T80 32.500z', '#ead6a6') + forma('M60.500 32.500L60.700 28.500Q70 32 79.800 28.500L80 32.500z', '#7d1f35') + forma('M45 34Q70 25 96 34Q86 39 70 36.500T45 34z', '#ead6a6') + tratto('M47 34.500Q70 31.500 94 34.500', '#a98d55', .7);
  // braccio a destra
  if (s.ombrello) { d += ombrello(abito === 'gelo' ? '#2a2632' : '#7d1f35'); d += nuda ? tratto('M84 68L96.500 92L97 84', P, 5.2) + (abito === 'mite' ? manica('M84 67L87.500 75', 7.5) : '') : manica('M84 68L98 93L98 88'); d += `<ellipse cx="97.300" cy="82" rx="3.400" ry="4" fill="${mano}"/>`; }
  else if (abito === 'caldo') { // ventaglio
    d += tratto('M83.500 68L95 89L91 68', P, 5.2) + forma('M91 66L78 57Q82 45 95 45.500Q106 48 107 59z', '#b3283f') + tratto('M91 66L82.500 50.500M91 66L89 46M91 66L96 46M91 66L103 51', '#f3d9c4', .8) + tratto('M78 57Q82 45 95 45.500Q106 48 107 59', '#e2c06a', 1.1) + tondo(91, 67, 3, P) + gocce;
  } else { d += nuda ? tratto('M84 68L90 90L89 111', P2, 5.2) + manica('M84 67L86.500 75', 7.5) : manica('M84 68L91 91L89.500 109'); d += `<ellipse cx="89" cy="114" rx="2.900" ry="4.200" fill="${T.guanto || P2}"/>`; }
  return d;
}

function davanti(s) {
  let d = '';
  // la pioggia non cade sotto l'ombrello
  if (s.ombrello) d += [[8, 58], [24, 70], [15, 88], [30, 104], [6, 118], [22, 136], [12, 156], [31, 170], [127, 50], [135, 74], [120, 92], [131, 112], [118, 132], [134, 150], [122, 168], [14, 34], [28, 46], [36, 6], [20, 12], [54, 2], [134, 10], [118, 3], [44, 122], [108, 150], [40, 152]].map(([x, y]) => tratto(`M${x} ${y}l-2.800 10`, '#e8f4ff', 1.3, 'opacity=".8"')).join('');
  if (s.neve) d += [[10, 12, 2], [30, 30, 1.6], [48, 10, 2.2], [98, 14, 1.8], [122, 26, 2.3], [16, 56, 2.3], [36, 76, 1.7], [108, 48, 2], [130, 66, 1.7], [22, 96, 2], [112, 88, 2.4], [8, 124, 1.7], [34, 118, 2.2], [126, 112, 2], [104, 128, 1.6], [18, 150, 2.3], [116, 158, 2], [40, 168, 1.8], [132, 178, 2.2], [92, 172, 1.8], [10, 184, 2]].map(([x, y, r]) => tondo(x, y, r, '#fff', 'opacity=".95"')).join('');
  if (s.nebbia) d += [[-10, 78, 50, .45], [96, 92, 60, .5], [-6, 128, 74, .5], [58, 146, 96, .55], [-12, 166, 104, .58], [62, 184, 88, .55]].map(([x, y, w, o]) => `<rect x="${x}" y="${y}" width="${w}" height="11" rx="5.500" fill="#f6f8fa" opacity="${o}"/>`).join('');
  if (s.vento) d += tratto('M6 84h20q8 0 7-6t-8-3M2 96h28M108 128h20q7 0 6 6t-7 3', '#fff', 1.6, 'opacity=".8"');
  return d + '</g>';
}
export function omino(dati) { const s = scegliAbiti(dati); return `<svg viewBox="0 0 140 212" role="img" aria-label="${descrizione(s)}">${sfondo(s)}<g transform="translate(0 11)">${(s.donna ? donna : uomo)(s)}</g>${davanti(s)}</svg>`; }
