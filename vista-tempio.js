// Il tempio, preso dall'app «Tempio solare» (https://github.com/ProgectRL/tempio-solare): solo la scena 3D, sempre all'ora attuale.
// Pietre e meridiana (tempio.js) e calcolo del sole (sole.js) sono gli stessi file di quell'app.
import * as T from './lib/three.module.min.js';
import { OrbitControls } from './lib/OrbitControls.js';
import { RAD, sole, istante, oraSolare, altAz, azAlba, oraAlba, enoch } from './sole.js';
import { creaTempio, clamp, polare, R, MISURE } from './tempio.js';

const vista = document.getElementById('tempio-stage'), scena = new T.Scene(), cam = new T.PerspectiveCamera(48, 1, .1, 1200);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ren = new T.WebGLRenderer({ antialias: true });
ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
vista.prepend(ren.domElement); ren.domElement.setAttribute('role', 'img');
ren.domElement.setAttribute('aria-label', 'Il tempio solare all\'ora attuale: trascina per girare, pizzica per avvicinarti');
const orb = new OrbitControls(cam, ren.domElement);
orb.enableDamping = !calmo; orb.maxPolarAngle = Math.PI * .53; orb.minDistance = .5; orb.maxDistance = 90;

const luce = new T.DirectionalLight(0xffffff, 3); luce.castShadow = true; luce.shadow.mapSize.set(2048, 2048);
Object.assign(luce.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 130 }); luce.shadow.bias = -.0006; luce.shadow.normalBias = .02;
const ambiente = new T.HemisphereLight(0xcfe2ff, 0x8a7a5c, 1.2);
scena.add(luce, luce.target, ambiente); scena.fog = new T.Fog(0xffffff, 60, 400);

// cielo: colori in sRGB scritti direttamente, perche' lo shader non passa dalla conversione di three
const grezzo = h => new T.Color().setHex(h, T.LinearSRGBColorSpace);
const uC = { sole: { value: new T.Vector3() }, alto: { value: grezzo(0) }, basso: { value: grezzo(0) }, caldo: { value: 0 }, disco: { value: 1 } };
const cielo = new T.Mesh(new T.SphereGeometry(900, 48, 32), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, uniforms: uC,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 sole,alto,basso;uniform float caldo,disco;void main(){vec3 n=normalize(d);
    vec3 c=mix(basso,alto,pow(clamp(n.y,0.,1.),.55));float a=max(dot(n,sole),0.);
    c+=vec3(1.,.55,.2)*caldo*pow(a,6.)*(1.-clamp(n.y*2.,0.,1.))*.34;
    c+=vec3(1.,.85,.6)*pow(a,90.)*mix(.35,.08,caldo);c=mix(c,mix(vec3(1.,.97,.86),vec3(1.,.8,.16),caldo),disco*smoothstep(.99965,.9998,a));gl_FragColor=vec4(c,1.);}`,
})); scena.add(cielo);
const stelle = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
{ const p = []; let k = 0; while (p.length < 2100) { k++; const y = (k * .618034) % 1, a = k * 2.39996 + Math.sin(k * 12.9) * 3, r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800); }
  stelle.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); scena.add(stelle); }

// arco del sole attorno al tempio, raggio che passa dalla sfera, anello sulla punta dell'ombra
const mBase = (c, x) => new T.MeshBasicMaterial({ color: c, ...x });
const arcoSole = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffd23f, fog: false }));
const palla = new T.Mesh(new T.SphereGeometry(.55, 24, 16), mBase(0xffdf6b, { fog: false }));
const raggio = new T.Mesh(new T.CylinderGeometry(.022, .022, 1, 6).translate(0, .5, 0).rotateX(Math.PI / 2), mBase(0xffd23f, { transparent: true, opacity: .8 }));
const anello = new T.Mesh(new T.RingGeometry(.2, .32, 32).rotateX(-Math.PI / 2), mBase(0xffd23f));
const fascio = new T.Mesh(new T.PlaneGeometry(MISURE.LUCE - .1, 1).rotateX(-Math.PI / 2).translate(0, 0, -.5), mBase(0xffc861, { transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending }));
// tacche sull'arco delle porte: il punto esatto dell'alba e del tramonto del giorno
const tacche = [0, 1].map(() => new T.Mesh(new T.PlaneGeometry(.16, .8).rotateX(-Math.PI / 2), mBase(0xd93a12)));
scena.add(arcoSole, palla, raggio, anello, fascio, ...tacche);

const tempio = creaTempio(scena);
let luogo = null, dati = null, sporco = true, volo = null;
const mescola = (a, b, t) => grezzo(a).lerp(grezzo(b), clamp(t));

function disegnaCielo() {
  const l = luogo, q0 = oraSolare(Date.now(), l.lon), ora = q0.ora, s = sole(istante(q0.anno, q0.giorno, ora, l.lon)), p = altAz(l.lat, s.decl, ora), v = new T.Vector3(...p.dir), a = p.alt;
  // con il sole raso le ombre sono lunghissime: la luce resta almeno a 0,3 gradi
  const vl = v.clone(); vl.y = Math.max(vl.y, .005); vl.normalize();
  luce.position.copy(vl).multiplyScalar(60);
  luce.intensity = a > -.9 ? .5 + 2.6 * Math.sqrt(clamp((a + .9) / 9)) : 0;
  luce.color.setHex(0xff9a4a).lerp(new T.Color(0xfff6e4), clamp(a / 22));
  const g = clamp((a + 10) / 13); ambiente.intensity = .95 + .6 * g; ambiente.color.setHex(0x7189c9).lerp(new T.Color(0xd8e8ff), g);
  const notte = clamp(-a / 12);
  uC.sole.value.copy(v); uC.alto.value = a > 0 ? mescola(0x47639b, 0x2f7cc4, a / 18) : mescola(0x47639b, 0x0a1433, notte);
  uC.basso.value = a > 0 ? mescola(0xf0b98a, 0xcfe3f0, a / 16) : mescola(0xf0b98a, 0x1d2c55, notte);
  uC.caldo.value = clamp(1 - Math.abs(a) / 12);
  const b = uC.basso.value; scena.fog.color.setRGB(b.r, b.g, b.b, T.SRGBColorSpace);
  stelle.material.opacity = clamp(-a / 10); stelle.visible = a < 0;

  // Da vicino l'arco sta in cielo e coincide col sole vero; dall'alto diventa una cupola attorno alla piazza,
  // perche' il cielo non si vede. Mai tutti e due i soli insieme: da un lato sembrerebbero disallineati.
  const vicino = cam.position.y < 12, D = vicino ? 700 : 21; uC.disco.value = vicino ? 1 : 0;
  const h = dati.h, a0 = oraAlba(l.lat, s.decl, 0), pt = [];
  for (let i = 0; i <= 90; i++) { const d = altAz(l.lat, s.decl, a0 + (24 - 2 * a0) * i / 90).dir; pt.push(new T.Vector3(d[0] * D, d[1] * D + h, d[2] * D)); }
  arcoSole.geometry.dispose(); arcoSole.geometry = new T.BufferGeometry().setFromPoints(pt);
  const su = a > 0; palla.visible = su && !vicino; palla.position.set(v.x * D, v.y * D + h, v.z * D);
  const cima = new T.Vector3(0, h, 0), q = su ? new T.Vector3(-v.x / v.y * h, .06, -v.z / v.y * h) : null, r = q && Math.hypot(q.x, q.z);
  anello.visible = su && r < R + 1.4; raggio.visible = su;
  if (q) { anello.position.copy(q); const fine = r > 30 ? q.clone().sub(cima).multiplyScalar(30 / r).add(cima) : q; raggio.position.copy(palla.position); raggio.lookAt(fine); raggio.scale.z = palla.position.distanceTo(fine); }
  // fascio di luce quando il sole basso passa da una finestra
  const f = a > -.9 && a < 9 && dati.finestre.slice(0, 6).find(f => Math.abs(f.az - p.az) < 2.2);
  fascio.visible = !!f;
  if (f) { fascio.position.copy(polare(f.az, R)).sub(polare(p.az, R + 6)).setY(.07); fascio.rotation.y = -p.az * RAD; fascio.scale.set(1, 1, R + 6); fascio.material.opacity = 1.1 * clamp((9 - a) / 6); }
  const A = azAlba(l.lat, s.decl);
  tacche.forEach((m, i) => { const z = i ? 360 - A : A; m.position.copy(polare(z, 12.9, .06)); m.rotation.y = -z * RAD; });
  tempio.accendi(enoch(s.lon).porta);
}

function disegna() {
  if (!dati) return;
  disegnaCielo(); cielo.position.copy(cam.position); stelle.position.copy(cam.position); ren.render(scena, cam);
}
/** Vista dall'alto, appena inclinata da sud: la piu' vicina in cui stanno tutta la piazza e tutto l'arco del sole di oggi. */
const INCLINAZIONE = 14, prova = new T.PerspectiveCamera();
function inquadra() {
  const q = oraSolare(Date.now(), luogo.lon), d = sole(Date.now()).decl, a0 = oraAlba(luogo.lat, d, 0), punti = [];
  for (let az = 0; az < 360; az += 10) punti.push(polare(az, R + 1.6), polare(az, R + .5, MISURE.ALT + MISURE.ARCH));
  for (let i = 0; i <= 40; i++) { const v = new T.Vector3(...altAz(luogo.lat, d, a0 + (24 - 2 * a0) * i / 40).dir).multiplyScalar(21.7); v.y += dati.h; punti.push(v); }
  prova.fov = cam.fov; prova.aspect = cam.aspect; prova.updateProjectionMatrix();
  const verso = new T.Vector3(0, Math.cos(INCLINAZIONE * RAD), Math.sin(INCLINAZIONE * RAD)), a = new T.Vector3(), p = new T.Vector3();
  for (let dist = 30; ; dist += .5) {
    let y0, y1, x;
    for (let k = 0; k < 6; k++) { // si sposta il centro finche' il margine sopra e sotto e' uguale
      prova.position.copy(verso).multiplyScalar(dist).add(a); prova.lookAt(a); prova.updateMatrixWorld(); y0 = 9; y1 = -9; x = 0;
      for (const o of punti) { p.copy(o).project(prova); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); x = Math.max(x, Math.abs(p.x)); }
      a.z -= (y0 + y1) / 2 * dist * Math.tan(cam.fov / 2 * RAD);
    }
    if ((x < .96 && y0 > -.96 && y1 < .96) || dist >= 88) return { giorno: q.giorno, a, da: prova.position.clone() };
  }
}
let casa = true, giornoVista = 0; // casa: la vista e' quella fissa, non girata con le dita
function torna(subito = calmo) {
  if (!dati) return;
  const { giorno, a, da } = inquadra(); giornoVista = giorno; casa = true;
  volo = { da0: cam.position.clone(), a0: orb.target.clone(), da, a, t: subito ? 1 : 0 }; sveglia(subito ? 200 : 1800);
}

// Il tablet resta acceso tutto il giorno: il ciclo gira solo mentre si tocca o ci si muove, poi si ferma.
let gira = false, fine = 0, prima = 0, ritorno = 0;
function sveglia(ms) { fine = Math.max(fine, performance.now() + ms); if (!gira) { gira = true; prima = performance.now(); requestAnimationFrame(giro); } }
function giro(t) {
  const dt = Math.max(0, Math.min(.1, (t - prima) / 1000)); prima = t;
  if (volo) {
    volo.t = Math.min(1, volo.t + dt / 1.4); const k = 1 - (1 - volo.t) ** 3;
    cam.position.lerpVectors(volo.da0, volo.da, k); orb.target.lerpVectors(volo.a0, volo.a, k); if (volo.t >= 1) volo = null; sporco = true;
  }
  orb.update();
  if (sporco) { sporco = false; disegna(); }
  if (volo || t < fine) requestAnimationFrame(giro); else gira = false;
}
orb.addEventListener('change', () => { sporco = true; sveglia(600); });
orb.addEventListener('start', () => { volo = null; casa = false; clearTimeout(ritorno); });
orb.addEventListener('end', () => { clearTimeout(ritorno); ritorno = setTimeout(torna, 60000); sveglia(1500); }); // dopo un minuto si torna alla vista fissa

new ResizeObserver(() => {
  const w = vista.clientWidth, h = vista.clientHeight; if (!w || !h) return;
  cam.aspect = w / h; cam.updateProjectionMatrix(); ren.setSize(w, h, false); torna(true); disegna();
}).observe(vista);

/** Il tempio e' disegnato per le latitudini da 0 a 60 gradi nord, come nell'app di partenza. */
export const possibile = l => l.lat >= 0 && l.lat <= 60;
export function vaiA(l) {
  luogo = l;
  if (!possibile(l)) { dati = null; return false; }
  dati = tempio.costruisci(l.lat); sporco = true; torna(true); return true;
}
export function adesso() {
  sporco = true; sveglia(100);
  if (dati && casa && oraSolare(Date.now(), luogo.lon).giorno !== giornoVista) torna(true); // l'arco cambia ogni giorno
}
