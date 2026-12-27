// Il globo, preso dall'app «Globo terrestre» (https://github.com/ProgectRL/globo-terrestre): solo la rappresentazione 3D.
// Sono stati tolti pannello, scheda, ricerca, carta politica e scelta del momento: il globo segue l'orologio e il luogo.
// Globe, d3 e topojson arrivano dagli script in vendor/.
const { Globe, d3, topojson } = window;
const $=s=>document.querySelector(s),stage=$('#globo-stage');
const W=4096,H=2048,LAGO='#9cc3e6';
const on={idro:true,confini:true,stati:true,cap:true,citta:true,acque:true,mari:true,reg:true,vette:true};
// distanza a cui si vedono anche assi, Sole e Luna; nei riquadri stretti ci si allontana
const ALT=2.5,altezza=()=>{const a=stage.clientWidth/stage.clientHeight||1;return(ALT+1)*Math.max(1,1.02/a)-1};
let luogo={lat:44.79,lon:9.72,nome:''},alt=ALT,pov={lat:luogo.lat,lng:luogo.lon,altitude:ALT},VIS=[],tex=null,tier='',P=[],E=null;
const fmt=new Intl.NumberFormat('it-IT');

const TIPI_REG=new Set(['Range/mtn','Desert','Plateau','Plain','Basin','Tundra','Lowland','Peninsula','Pen/cape','Delta','Island group','Island','Geoarea','Valley','Gorge','Foothills','Isthmus','Wetlands','Depression','Coast','Waterfall','Pole']);
const TIPI_MARE=new Set(['ocean','sea','gulf','bay','strait','channel','sound','fjord','lagoon','inlet']);

// livello di dettaglio, sulla scala degli zoom web usata da Natural Earth (min_zoom, min_label)
const zl=a=>2+Math.log2(2.4/a);
const RETE={};
const BUMP=7;let STRATO=null;

const cv=document.createElement('canvas');cv.width=W;cv.height=H;const cx=cv.getContext('2d');
// precisione 0: nessun ricampionamento, inutile in una proiezione lineare e costoso con i dati 1:10m
const proj=d3.geoEquirectangular().scale(W/(2*Math.PI)).translate([W/2,H/2]).precision(0);

// gira i poligoni con verso sbagliato (altrimenti d3 riempirebbe tutto il mondo).
// d3 vuole l'esterno in senso orario: si controlla in piano e si ricorre al calcolo sferico, lento, solo nei casi dubbi
// (antimeridiano, poli, verso antiorario). Gli anelli di area nulla, che d3 leggerebbe come il mondo intero, si scartano.
const areaPiana=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=(r[i][0]-r[j][0])*(r[i][1]+r[j][1]);return s/2}; // >0 orario
function rewind(f){
 const g=f.geometry;if(!g||!g.type.includes('Polygon'))return f;
 const fix=poly=>{
  const r=poly[0],a=areaPiana(r);if(Math.abs(a)<1e-9)return null;
  let lo=180,hi=-180,la=0;for(const p of r){if(p[0]<lo)lo=p[0];if(p[0]>hi)hi=p[0];if(Math.abs(p[1])>la)la=Math.abs(p[1])}
  return (hi-lo>180||la>85||a<0)&&d3.geoArea({type:'Polygon',coordinates:poly})>2*Math.PI?poly.map(r=>r.slice().reverse()):poly;
 };
 const pp=(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(fix).filter(Boolean);
 if(!pp.length)f.geometry=null;else if(g.type==='Polygon')g.coordinates=pp[0];else g.coordinates=pp;
 return f;
}

const carica=(u,t)=>fetch(u).then(r=>{if(!r.ok)throw new Error(u);return t==='img'?r.blob():r.json()});

const globo=new Globe($('#globo'),{animateIn:false})
 .backgroundColor('rgba(0,0,0,0)')
 .globeImageUrl('img/fisica.jpg').bumpImageUrl('img/rilievo.png')
 .showAtmosphere(true).atmosphereColor('#9cc8ff').atmosphereAltitude(0.17)
 .htmlLat('lat').htmlLng('lon').htmlAltitude(0.003).htmlElement(d=>d.el).htmlTransitionDuration(0)
 .onZoom(p=>{pov=p;alt=p.altitude;rilievo();aggiornaEtichette();programma()});
globo.pointOfView(pov);
const ctr=globo.controls();ctr.minDistance=112;ctr.maxDistance=900;ctr.zoomSpeed=0.8;
globo.renderer().setPixelRatio(Math.min(devicePixelRatio||1,2));

// Il tablet resta acceso tutto il giorno: si disegna solo quando qualcosa cambia, poi l'animazione si ferma.
let attivo=true,riposo=0,fine=0;
export function sveglia(ms){
 fine=Math.max(fine,Date.now()+ms);
 if(!attivo){attivo=true;globo.resumeAnimation();requestAnimationFrame(ciclo)}
 clearTimeout(riposo);riposo=setTimeout(()=>{attivo=false;globo.pauseAnimation()},fine-Date.now());
}
const fermo=matchMedia('(prefers-reduced-motion: reduce)').matches;
function vola(){
 const ms=fermo?0:1600;sveglia(ms+800);
 globo.pointOfView({lat:luogo.lat,lng:luogo.lon,altitude:altezza()},ms);
 setTimeout(()=>{pov=globo.pointOfView();alt=pov.altitude;aggiornaEtichette();programma()},ms+60);
}
// si puo' girare e ingrandire con le dita; dopo un minuto senza tocchi il globo torna sul luogo
let ritorno=0;
const tocco=()=>{sveglia(4000);clearTimeout(ritorno);ritorno=setTimeout(vola,60000)};
for(const t of['pointerdown','pointermove','wheel','touchmove'])stage.addEventListener(t,e=>{if(t!=='pointermove'||e.buttons)tocco()},{passive:true,capture:true});
new ResizeObserver(()=>{
 if(!stage.clientWidth||!stage.clientHeight)return;
 globo.width(stage.clientWidth).height(stage.clientHeight);globo.pointOfView({lat:luogo.lat,lng:luogo.lon,altitude:altezza()});sveglia(1500);
}).observe(stage);

/** Porta il globo sul luogo scelto e lo segna. */
export function vaiA(l){
 luogo=l;meta={lat:l.lat,lon:l.lon,pt:1,el:punto('qui',l.nome)};meta.el.style.visibility='hidden';
 tier='';aggiornaEtichette();vola();
}

/** Carica i dati e completa il globo; la promessa si chiude quando e' pronto. */
export const pronto=Promise.all([carica('data/paesi.json'),carica('data/idrografia.json'),carica('data/etichette.json')]).then(([tp,ti,et])=>{
 E=et;
 const ob=tp.objects[Object.keys(tp.objects)[0]];
 P=topojson.feature(tp,ob).features.map(rewind);
 RETE.confini=topojson.mesh(tp,ob,(a,b)=>a!==b);
 RETE.coste=topojson.mesh(tp,ob,(a,b)=>a===b);
 const idro=Object.keys(ti.objects).flatMap(k=>topojson.feature(ti,ti.objects[k]).features.map(rewind)).filter(f=>f.geometry);
 RETE.fiumi=idro.filter(f=>f.geometry.type.includes('Line'));
 RETE.laghi=idro.filter(f=>f.geometry.type.includes('Polygon'));
 preparaEtichette();
 return new Promise(aggancia);
});

// superficie dei laghi, su uno strato trasparente appena sopra la carta (rive, fiumi, confini e coste sono linee vettoriali)
function componi(){
 const pth=d3.geoPath(proj,cx);cx.fillStyle=LAGO;RETE.laghi.forEach(f=>{cx.beginPath();pth(f);cx.fill()});
 tex.needsUpdate=true;
}
function aggancia(fatto){
 sveglia(3000);
 const m=globo.globeMaterial();let ret=null,gm=null;
 globo.scene().traverse(o=>{if(!ret&&o.isLineSegments)ret=o;if(!gm&&o.isMesh&&o.material===m)gm=o});
 if(!(m&&m.map&&m.map.image&&m.map.image.width&&ret&&gm)){setTimeout(aggancia,120,fatto);return}
 classi(ret,gm,m);
 SOLE={dir:{value:new T3.V(0,0,1)},on:{value:1}};
 LUCE=(globo.lights()||[]).find(l=>l.isDirectionalLight)||null;if(LUCE)LUCE.intensity*=0.5; // di fronte al Sole la carta sarebbe sovraesposta
 conLuce(m,1);
 const an=globo.renderer().capabilities.getMaxAnisotropy();
 m.map.anisotropy=an;m.map.needsUpdate=true;
 tex=new m.map.constructor(cv);tex.colorSpace=m.map.colorSpace;tex.anisotropy=an;
 // polygonOffset: senza spinta verso la camera, al bordo del globo la carta compariva a chiazze (z-fighting)
 const om=new m.constructor({map:tex,bumpMap:m.bumpMap,bumpScale:m.bumpScale,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
 if('shininess' in m)om.shininess=m.shininess;
 STRATO=new gm.constructor(gm.geometry,conLuce(om,1));STRATO.scale.setScalar(1.0002);STRATO.renderOrder=1;STRATO.raycast=()=>{};gm.add(STRATO);rilievo();
 costruisciLinee(ret);preparaSole(ret.parent);preparaLuna(ret.parent);aggiornaSole();componi();aggiornaEtichette();fatto();
}
/** Rimette Sole, ombra e Luna all'ora attuale. */
export function adesso(){T=Date.now();aggiornaSole();sveglia(400)}

// rilievo 3D: sfuma sotto quota 0,31, perché da vicino ogni pixel della mappa delle altitudini diventa un gradino;
// lì basta l'ombreggiatura disegnata nella carta
function rilievo(){
 const b=BUMP*Math.min(1,Math.max(0,(alt-0.06)/0.25)),m=globo.globeMaterial();if(!m)return;m.bumpScale=b;
 if(STRATO){const o=STRATO.material;if(o.bumpMap!==m.bumpMap){o.bumpMap=m.bumpMap;o.needsUpdate=true}o.bumpScale=b} // la mappa può arrivare dopo
}

// Sole. Posizione con le formule approssimate dell'Astronomical Almanac (errore di circa 0,01°): il punto in cui il Sole
// è allo zenit ha per latitudine la declinazione e per longitudine l'ascensione retta meno il tempo siderale di Greenwich;
// il polo nord dell'eclittica ha ascensione retta 18h e declinazione 90° − ε (ε = inclinazione dell'asse terrestre)
const K=Math.PI/180,giro=x=>((x+180)%360+360)%360-180,norm=x=>(x%360+360)%360;
function astro(ms){
 const n=ms/864e5-10957.5; // giorni da J2000, 1° gennaio 2000 ore 12 UT
 const L=280.460+0.9856474*n,g=(357.528+0.9856003*n)*K;
 const lam=(L+1.915*Math.sin(g)+0.020*Math.sin(2*g))*K,eps=(23.439-4e-7*n)*K;
 const ra=Math.atan2(Math.cos(eps)*Math.sin(lam),Math.cos(lam)),dec=Math.asin(Math.sin(eps)*Math.sin(lam));
 const gmst=280.46061837+360.98564736629*n;
 return{lat:dec/K,lng:giro(ra/K-gmst),eps:eps/K,lngEcl:giro(270-gmst),lam:norm(lam/K),ra:norm(ra/K),gmst:norm(gmst)};
}

// Luna. Posizione con le serie di Meeus (Astronomical Algorithms, 2ª ed., cap. 47), forma ridotta della teoria
// ELP-2000/82: errore di circa 10″ in longitudine e 4″ in latitudine. La nutazione è trascurata: vale uguale per Sole e
// Luna e si annulla nella loro differenza di longitudine, che è ciò che decide le fasi.
const DT=69e3; // ΔT: il tempo dinamico delle serie anticipa il tempo civile di circa 69 secondi
// righe: multipli di D, M, M′, F; coefficiente della longitudine (milionesimi di grado) e della distanza (metri)
const LUNA_LR=[[0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],
 [0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],[2,0,1,0,53322,-170733],
 [2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],[0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],
 [0,0,1,2,-12528,0],[0,0,1,-2,10980,79661],[4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],
 [2,1,-1,0,-7888,24208],[2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],
 [2,0,2,0,3994,-10445],[4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403],[0,1,-2,0,-2689,-7003],[2,0,-1,2,-2602,0],
 [2,-1,-2,0,2390,10056],[1,0,1,0,-2348,6322],[2,-2,0,0,2236,-9884],[0,1,2,0,-2120,5751],[0,2,0,0,-2069,0],
 [2,-2,-1,0,2048,-4950],[2,0,1,-2,-1773,4130],[2,0,0,2,-1595,0],[4,-1,-1,0,1215,-3958],[0,0,2,2,-1110,0],
 [3,0,-1,0,-892,3258],[2,1,1,0,-810,2616],[4,-1,-2,0,759,-1897],[0,2,-1,0,-713,-2117],[2,2,-1,0,-700,2354],
 [2,1,-2,0,691,0],[2,-1,0,-2,596,0],[4,0,1,0,549,-1423],[0,0,4,0,537,-1117],[4,-1,0,0,520,-1571],[1,0,-2,0,-487,-1739],
 [2,1,0,-2,-399,0],[0,0,2,-2,-381,-4421],[1,1,1,0,351,0],[3,0,-2,0,-340,0],[4,0,-3,0,330,0],[2,-1,2,0,327,0],
 [0,2,1,0,-323,1165],[1,1,-1,0,299,0],[2,0,3,0,294,0],[2,0,-1,-2,0,8752]];
// righe: multipli di D, M, M′, F; coefficiente della latitudine (milionesimi di grado)
const LUNA_B=[[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],
 [2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],[2,0,1,1,4200],
 [2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],[2,-1,-1,-1,2065],[0,1,-1,-1,-1870],[4,0,-1,-1,1828],[0,1,0,1,-1794],
 [0,0,0,3,-1749],[0,1,-1,1,-1565],[1,0,0,1,-1491],[0,1,1,1,-1475],[0,1,1,-1,-1410],[0,1,0,-1,-1344],[1,0,0,-1,-1335],
 [0,0,3,1,1107],[4,0,0,-1,1021],[4,0,-1,1,833],[0,0,1,-3,777],[4,0,-2,1,671],[2,0,0,-3,607],[2,0,2,-1,596],
 [2,-1,1,-1,491],[2,0,-2,1,-451],[0,0,3,-1,439],[2,0,2,1,422],[2,0,-3,-1,421],[2,1,-1,1,-366],[2,1,0,1,-351],
 [4,0,0,1,331],[2,-1,1,1,315],[2,-2,0,-1,302],[0,0,1,3,-283],[2,1,1,-1,-229],[1,1,0,-1,223],[1,1,0,1,223],
 [0,1,-2,-1,-220],[2,1,-1,-1,-220],[1,0,1,1,-185],[2,-1,-2,-1,181],[0,1,2,1,-177],[4,0,-2,-1,176],[4,-1,-1,-1,166],
 [1,0,1,-1,-164],[4,0,1,-1,132],[1,0,-1,-1,-119],[4,-1,0,-1,115],[2,-2,0,1,107]];
// da coordinate eclittiche (λ, β) a equatoriali (α, δ), con ε inclinazione dell'asse terrestre
function eclEq(lam,bet,eps){
 const l=lam*K,b=bet*K,e=eps*K;
 return{ra:norm(Math.atan2(Math.sin(l)*Math.cos(b)*Math.cos(e)-Math.sin(b)*Math.sin(e),Math.cos(l)*Math.cos(b))/K),
  dec:Math.asin(Math.sin(b)*Math.cos(e)+Math.cos(b)*Math.sin(e)*Math.sin(l))/K};
}

function luna(ms){
 const T=((ms+DT)/864e5+2440587.5-2451545)/36525,T2=T*T,T3=T2*T,T4=T3*T;
 const Lp=218.3164477+481267.88123421*T-0.0015786*T2+T3/538841-T4/65194000;
 const D=297.8501921+445267.1114034*T-0.0018819*T2+T3/545868-T4/113065000;
 const M=357.5291092+35999.0502909*T-0.0001536*T2+T3/24490000;
 const Mp=134.9633964+477198.8675055*T+0.0087414*T2+T3/69699-T4/14712000;
 const F=93.2720950+483202.0175233*T-0.0036539*T2-T3/3526000+T4/863310000;
 const A1=119.75+131.849*T,A2=53.09+479264.290*T,A3=313.45+481266.484*T,E=1-0.002516*T-0.0000074*T2;
 const om=125.0445479-1934.1362891*T+0.0020754*T2+T3/467441-T4/60616000; // nodo ascendente
 let sl=0,sr=0,sb=0;
 // i termini con M dipendono dall'eccentricità dell'orbita terrestre, che diminuisce: si moltiplicano per E o E²
 for(const[d,m,mp,f,l,r]of LUNA_LR){const a=(d*D+m*M+mp*Mp+f*F)*K,e=m?E**Math.abs(m):1;sl+=l*e*Math.sin(a);sr+=r*e*Math.cos(a)}
 for(const[d,m,mp,f,b]of LUNA_B){const a=(d*D+m*M+mp*Mp+f*F)*K,e=m?E**Math.abs(m):1;sb+=b*e*Math.sin(a)}
 sl+=3958*Math.sin(A1*K)+1962*Math.sin((Lp-F)*K)+318*Math.sin(A2*K);
 sb+=-2235*Math.sin(Lp*K)+382*Math.sin(A3*K)+175*Math.sin((A1-F)*K)+175*Math.sin((A1+F)*K)+127*Math.sin((Lp-Mp)*K)-115*Math.sin((Lp+Mp)*K);
 const lam=norm(Lp+sl/1e6),bet=sb/1e6,s=astro(ms),q=eclEq(lam,bet,s.eps);
 return{lam,bet,dist:385000.56+sr/1000,ra:q.ra,dec:q.dec,lat:q.dec,lng:giro(q.ra-s.gmst),om:norm(om)};
}

// stesso sistema di coordinate di globo.getCoords e delle linee vettoriali
const vett=(lat,lng)=>{const f=(90-lat)*K,t=(90-lng)*K,s=Math.sin(f);return new T3.V(s*Math.cos(t),Math.cos(f),s*Math.sin(t))};
const liscio=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};

let T=Date.now(),SOLE=null,LUCE=null,D=null,DL=null,vista='';
// giorno e notte: il colore di globo, strato e linee si scurisce sul lato in ombra, con una fascia di crepuscolo
// (da 12° sotto l'orizzonte a 4° sopra) e una tinta calda vicino al terminatore. forza 1 per la carta, meno per le linee
const GLSL_SOLE=`{
 float dS=dot(normalize(vPosSole),uSole);
 vec3 k=mix(mix(vec3(1.0),vec3(.10,.13,.24),uForza),vec3(1.0),smoothstep(-.21,.07,dS));
 k*=mix(vec3(1.0),vec3(1.0,.74,.55),exp(-pow((dS+.03)/.07,2.0))*.5*uForza);
 gl_FragColor.rgb*=mix(vec3(1.0),k,uNotte);
}
`;
function conLuce(mt,forza){
 mt.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{uSole:SOLE.dir,uNotte:SOLE.on,uForza:{value:forza}});
  sh.vertexShader='varying vec3 vPosSole;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n\tvPosSole=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader='varying vec3 vPosSole;\nuniform vec3 uSole;\nuniform float uNotte,uForza;\n'+sh.fragmentShader.replace('#include <tonemapping_fragment>',GLSL_SOLE+'\t#include <tonemapping_fragment>');
 };
 mt.customProgramCacheKey=()=>'sole1';mt.needsUpdate=true;return mt;
}

// asse terrestre, asse e piano dell'eclittica, raggio del Sole. L'asse terrestre è fisso nel sistema del globo; il gruppo
// dell'eclittica è costruito con il Sole sull'asse x e il polo dell'eclittica sull'asse y, e a ogni aggiornamento si orienta
function preparaSole(dove){
 const {G,A,V,Mesh,MP,ML,LS,Grp}=T3,RG=globo.getGlobeRadius(),mats=[];
 const geo=(pos,idx)=>{const g=new G();g.setAttribute('position',new A(new Float32Array(pos),3));if(idx){g.setIndex(idx);g.computeVertexNormals()}return g};
 // materiali che non risentono delle luci: colore nero, emissione del colore voluto
 const mat=(col,op,x)=>{const m=new MP(Object.assign({color:0,emissive:col,specular:0,shininess:0,transparent:true,opacity:op,depthWrite:false,side:2},x));m.userData.op=op;mats.push(m);return m};
 const matL=(col,op)=>{const m=new ML({color:col,transparent:true,opacity:op,depthWrite:false});m.userData.op=op;mats.push(m);return m};
 const metti=(o,p)=>{o.renderOrder=4;o.raycast=()=>{};p.add(o);return o};
 const mesh=(g,m,p)=>metti(new Mesh(g,m),p),linea=(pos,m,p)=>metti(new LS(geo(pos),m),p);
 const giri=(c,d,r,n)=>{const u=(Math.abs(d.y)<.9?new V(0,1,0):new V(1,0,0)).cross(d).normalize(),w=d.clone().cross(u),p=[];
  for(let i=0;i<n;i++){const t=2*Math.PI*i/n;p.push(c.clone().addScaledVector(u,r*Math.cos(t)).addScaledVector(w,r*Math.sin(t)))}return p};
 const cilindro=(a,b,r,n=12)=>{const d=b.clone().sub(a).normalize(),ca=giri(a,d,r,n),cb=giri(b,d,r,n),pos=[],idx=[];
  for(let i=0;i<n;i++){pos.push(...ca[i].toArray(),...cb[i].toArray());const j=(i+1)%n;idx.push(2*i,2*j,2*i+1,2*i+1,2*j,2*j+1)}return geo(pos,idx)};
 const cono=(a,b,r,n=20)=>{const d=b.clone().sub(a).normalize(),ca=giri(a,d,r,n),pos=[...a.toArray(),...b.toArray()],idx=[];
  for(let i=0;i<n;i++){pos.push(...ca[i].toArray());const j=(i+1)%n;idx.push(1,2+i,2+j,0,2+j,2+i)}return geo(pos,idx)};
 const sfera=(c,r,n=14)=>{const pos=[],idx=[],m=2*n+1;
  for(let i=0;i<=n;i++){const f=Math.PI*i/n;for(let j=0;j<=2*n;j++){const t=Math.PI*j/n;pos.push(c.x+r*Math.sin(f)*Math.cos(t),c.y+r*Math.cos(f),c.z+r*Math.sin(f)*Math.sin(t))}}
  for(let i=0;i<n;i++)for(let j=0;j<2*n;j++){const a=i*m+j,b=a+m;idx.push(a,b,a+1,a+1,b,b+1)}return geo(pos,idx)};
 // cerchio e anello nel piano xz
 const cerchio=(r,n=180)=>{const p=[];for(let i=0;i<n;i++){const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;p.push(r*Math.cos(a),0,r*Math.sin(a),r*Math.cos(b),0,r*Math.sin(b))}return p};
 const anello=(r1,r2,n=160)=>{const pos=[],idx=[];for(let i=0;i<n;i++){const t=2*Math.PI*i/n,c=Math.cos(t),s=Math.sin(t);pos.push(r1*c,0,r1*s,r2*c,0,r2*s);const j=(i+1)%n;idx.push(2*i,2*i+1,2*j,2*j,2*i+1,2*j+1)}return geo(pos,idx)};

 const asse=metti(new Grp(),dove),ecl=metti(new Grp(),dove),bianco='#e3ecfb',oro='#f2bd45',giallo='#ffd23f';
 mesh(cilindro(new V(0,-1.42*RG,0),new V(0,1.4*RG,0),.7),mat(bianco,.95),asse);
 mesh(cono(new V(0,1.4*RG,0),new V(0,1.52*RG,0),2.6),mat(bianco,.95),asse);
 linea(cerchio(1.45*RG),matL('#a9c8f0',.55),asse); // piano dell'equatore
 mesh(cilindro(new V(0,-1.36*RG,0),new V(0,1.34*RG,0),.6),mat(oro,.95),ecl);
 mesh(cono(new V(0,1.34*RG,0),new V(0,1.45*RG,0),2.4),mat(oro,.95),ecl);
 mesh(anello(1.015*RG,1.45*RG),mat(oro,.13,{blending:2}),ecl); // additivo: schiarisce senza velare la carta
 linea(cerchio(1.45*RG),matL(oro,.85),ecl);
 const ms=[mat(giallo,1),mat('#ffe9a0',.22,{blending:2}),mat(giallo,.95),mat(giallo,.95)],ps=new V(1.95*RG,0,0);
 ms.forEach(m=>m.userData.sole=1);
 mesh(sfera(ps,7),ms[0],ecl);mesh(sfera(ps,12),ms[1],ecl);
 mesh(cilindro(new V(1.12*RG,0,0),new V(1.86*RG,0,0),.55),ms[2],ecl);
 mesh(cono(new V(1.125*RG,0,0),new V(1.004*RG,0,0),3),ms[3],ecl);
 // arco dell'inclinazione tra i due assi, ricalcolato a ogni aggiornamento
 const arco=linea(new Array(6*32).fill(0),matL('#f6e3a8',.95),dove);
 const et=t=>{const s=document.createElement('span');s.textContent=t;$('#etsole').appendChild(s);return s};
 D={dove,asse,ecl,arco,mats,RG,ver:0,et:[{el:et('N'),v:new V(0,1.6*RG,0)},{el:et('S'),v:new V(0,-1.52*RG,0)},{el:et(''),v:new V()}]};
}

function aggiornaSole(){
 const s=astro(T);
 if(D){
  const {V,M4}=T3,RG=D.RG,S=vett(s.lat,s.lng),E=vett(90-s.eps,s.lngEcl);
  SOLE.dir.value.copy(S).transformDirection(D.dove.matrixWorld);
  if(LUCE)LUCE.position.copy(SOLE.dir.value);
  D.ecl.quaternion.setFromRotationMatrix(new M4().makeBasis(S,E,S.clone().cross(E)));
  const N=new V(0,1,0),e=s.eps*K,pt=(t,r)=>N.clone().multiplyScalar(Math.sin((1-t)*e)).addScaledVector(E,Math.sin(t*e)).multiplyScalar(r/Math.sin(e));
  const a=D.arco.geometry.attributes.position;
  for(let i=0;i<32;i++){const p=pt(i/32,1.2*RG),q=pt((i+1)/32,1.2*RG);a.setXYZ(2*i,p.x,p.y,p.z);a.setXYZ(2*i+1,q.x,q.y,q.z)}
  a.needsUpdate=true;D.arco.geometry.computeBoundingSphere();
  D.et[2].v.copy(pt(.5,1.31*RG));D.et[2].el.textContent=s.eps.toFixed(1).replace('.',',')+'°';
  D.ver++;
 }
 aggiornaLuna(s);
}

// Luna: sfera con la carta lunare, illuminata dal Sole; orbita tratteggiata e nodi. Distanza e dimensioni simboliche,
// come per il Sole: l'orbita sta fra il bordo del piano dell'eclittica (1,45) e il Sole (1,95), così alla Luna nuova
// la Luna passa fra la Terra e il Sole senza coprirlo. La fase vista dalla Terra resta giusta a qualunque distanza,
// perché la luce del Sole arriva parallela
const R_ORB=1.7,R_LUNA=0.11,INCL=5.145,ARGENTO='#cfd6e4';
function preparaLuna(dove){
 const {G,A,Mesh,MP,ML,LS,Grp,V}=T3,RG=globo.getGlobeRadius();
 // sfera con le coordinate della carta, nella convenzione di vett: lat 0, lng 0 su +z, nord su +y
 const sfera=(r,n)=>{const pos=[],uv=[],idx=[],m=2*n+1;
  for(let i=0;i<=n;i++){const la=90-180*i/n;for(let j=0;j<=2*n;j++){const lo=-180+180*j/n,p=vett(la,lo);pos.push(r*p.x,r*p.y,r*p.z);uv.push((lo+180)/360,(la+90)/180)}}
  for(let i=0;i<n;i++)for(let j=0;j<2*n;j++){const a=i*m+j,b=a+m;idx.push(a,b,a+1,a+1,b,b+1)}
  const g=new G();g.setAttribute('position',new A(new Float32Array(pos),3));g.setAttribute('uv',new A(new Float32Array(uv),2));g.setIndex(idx);
  g.setAttribute('normal',new A(new Float32Array(pos.map(x=>x/r)),3));return g}; // normali esatte: calcolate dai triangoli lasciano una cucitura a ±180°
 const metti=o=>{o.renderOrder=4;o.raycast=()=>{};dove.add(o);return o};
 // la luce viene dalla direzione del Sole e non dalle luci della scena, così resta giusta anche con «Giorno e notte»
 // spento; il lato in ombra resta appena visibile, come con la luce cinerea
 const mat=new MP({color:0,specular:0,shininess:0,emissive:'#9aa0a8',transparent:true});
 mat.onBeforeCompile=sh=>{
  sh.uniforms.uSole=SOLE.dir;
  sh.vertexShader='varying vec3 vNorL;\n'+sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n\tvNorL=normalize(mat3(modelMatrix)*objectNormal);');
  sh.fragmentShader='varying vec3 vNorL;\nuniform vec3 uSole;\n'+sh.fragmentShader.replace('#include <tonemapping_fragment>',
   '{float d=dot(normalize(vNorL),uSole);gl_FragColor.rgb*=mix(.07,1.,smoothstep(-.02,.05,d)*(.55+.45*max(d,0.)));}\n\t#include <tonemapping_fragment>');
 };
 mat.customProgramCacheKey=()=>'luna1';
 const lu=metti(new Mesh(sfera(R_LUNA*RG,32),mat));
 const img=new Image();
 img.onload=()=>{const t=new T3.Tx(img),m=globo.globeMaterial();t.colorSpace=m.map.colorSpace;t.anisotropy=m.map.anisotropy;t.needsUpdate=true;
  mat.emissive.set('#ffffff');mat.emissiveMap=t;mat.needsUpdate=true;aggiornaLuna(astro(T))};
 img.src='img/luna.jpg'; // se non arriva, la Luna resta grigia
 // orbita: cerchio tratteggiato nel piano xz, orientato a ogni aggiornamento sul polo dell'orbita; nodi come due perle
 const mo=new ML({color:ARGENTO,transparent:true,opacity:.7,depthWrite:false});mo.userData.op=.7;
 const pos=[],n=240,r=R_ORB*RG;
 for(let i=0;i<n;i+=2){const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;pos.push(r*Math.cos(a),0,r*Math.sin(a),r*Math.cos(b),0,r*Math.sin(b))}
 const g=new G();g.setAttribute('position',new A(new Float32Array(pos),3));
 const orb=metti(new Grp()),ls=new LS(g,mo);ls.renderOrder=4;ls.raycast=()=>{};orb.add(ls);
 const mn=new MP({color:0,specular:0,shininess:0,emissive:ARGENTO,transparent:true,opacity:.9,depthWrite:false});mn.userData.op=.9;
 const gn=sfera(2.2,8),nodi=[metti(new Mesh(gn,mn)),metti(new Mesh(gn,mn))];
 DL={luna:lu,mat,orbita:orb,nodi,mo:[mo,mn],M:new V(0,0,1)};
}
function aggiornaLuna(s){
 const l=luna(T);
 if(DL){
  const {V,M4}=T3,r=R_ORB*globo.getGlobeRadius(),M=vett(l.lat,l.lng);
  DL.M.copy(M);DL.luna.position.copy(M).multiplyScalar(r);
  // la faccia visibile guarda la Terra (rotazione sincrona), il nord lunare verso il polo dell'eclittica
  const z=M.clone().negate(),y=vett(90-s.eps,s.lngEcl);y.addScaledVector(z,-y.dot(z)).normalize();
  DL.luna.quaternion.setFromRotationMatrix(new M4().makeBasis(y.clone().cross(z),y,z));
  const p=eclEq(l.om-90,90-INCL,s.eps),nd=eclEq(l.om,0,s.eps);
  DL.orbita.quaternion.setFromUnitVectors(new V(0,1,0),vett(p.dec,giro(p.ra-s.gmst)));
  const N=vett(nd.dec,giro(nd.ra-s.gmst)).multiplyScalar(r);DL.nodi[0].position.copy(N);DL.nodi[1].position.copy(N).negate();
  if(D)D.ver++;
 }
}

// a ogni fotogramma, solo se la vista è cambiata: assi che sfumano da vicino, Sole che si attenua se copre il globo, etichette
function ciclo(){
 if(!attivo)return;
 requestAnimationFrame(ciclo);
 if(!D)return;
 const cam=globo.camera(),p=cam.position,w=stage.clientWidth,h=stage.clientHeight;
 const k=p.x.toFixed(1)+','+p.y.toFixed(1)+','+p.z.toFixed(1)+'|'+D.ver+'|'+w+'x'+h+'|'+cam.aspect;
 if(k===vista)return;vista=k;
 programma(); // anche i nomi: globe.gl adegua la camera un momento dopo il cambio di dimensione, e fino ad allora i conti sono sbagliati
 const RG=D.RG,dist=p.length(),f=liscio(1.4,2.1,dist/RG);
 const fs=1-liscio(Math.cos(34*K),Math.cos(16*K),p.dot(SOLE.dir.value)/dist);
 D.asse.visible=D.ecl.visible=D.arco.visible=f>0;
 for(const m of D.mats)m.opacity=m.userData.op*f*(m.userData.sole?fs:1);
 // Luna e orbita sfumano prima degli assi, perché l'orbita circonda la camera quando ci si avvicina; la Luna si
 // attenua anche quando sta fra la camera e il globo, come il Sole
 if(DL){
  const fL=liscio(1.9,2.4,dist/RG),fM=1-liscio(Math.cos(34*K),Math.cos(16*K),p.dot(DL.M.clone().transformDirection(D.dove.matrixWorld))/dist);
  DL.mat.opacity=fL*fM;DL.luna.visible=fL*fM>0.01;
  for(const m of DL.mo)m.opacity=m.userData.op*fL;
  DL.orbita.visible=DL.nodi[0].visible=DL.nodi[1].visible=fL>0;
 }
 for(const x of D.et){
  let ok=f>0.3;
  if(ok){
   // nascosta se il segmento dalla camera all'etichetta passa dentro il globo
   const q=x.v.clone().applyMatrix4(D.dove.matrixWorld),d=q.clone().sub(p),t=Math.min(1,Math.max(0,-p.dot(d)/d.lengthSq()));
   ok=p.clone().addScaledVector(d,t).length()>RG;
   const s=q.project(cam);ok=ok&&s.z<1;
   if(ok)x.el.style.transform='translate('+((s.x+1)*w/2).toFixed(1)+'px,'+((1-s.y)*h/2).toFixed(1)+'px) translate(-50%,-50%)';
  }
  x.el.style.visibility=ok?'visible':'hidden';x.el.style.opacity=String(f);
 }
}

// linee vettoriali (confini, coste, fiumi, rive): restano nitide a ogni ingrandimento, a differenza della texture.
// globe.gl non espone three.js: le classi si ricavano dal reticolato interno, che esiste sempre (nascosto).
const LIN={fiumi:[],rive:[]};
const tratti=g=>!g?[]:g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'||g.type==='Polygon'?g.coordinates:g.type==='MultiPolygon'?g.coordinates.flat():[];
let T3=null;
function classi(ret,gm,m){
 let G=ret.geometry.constructor;while(G&&!Object.prototype.hasOwnProperty.call(G.prototype,'setAttribute'))G=Object.getPrototypeOf(G);
 T3={G,A:ret.geometry.attributes.position.constructor,ML:ret.material.constructor,LS:ret.constructor,
  Mesh:gm.constructor,MP:m.constructor,V:gm.position.constructor,M4:gm.matrix.constructor,Grp:ret.parent.constructor,Tx:m.map.constructor};
}

function costruisciLinee(ret){
 const {G,A,ML:M,LS:S}=T3,dove=ret.parent;
 const RG=globo.getGlobeRadius()*1.0005;
 const crea=(linee,col,op)=>{
  // stessa formula di globo.getCoords, che chiamata centinaia di migliaia di volte è troppo lenta
  const v=[],K=Math.PI/180,pt=p=>{const f=(90-p[1])*K,t=(90-p[0])*K,s=Math.sin(f);v.push(RG*s*Math.cos(t),RG*Math.cos(f),RG*s*Math.sin(t))};
  for(const l of linee)for(let i=1;i<l.length;i++){
   const a=l[i-1],b=l[i];
   if(Math.abs(a[0])>179.99&&a[0]===b[0]||Math.abs(a[1])>89.9&&Math.abs(b[1])>89.9)continue; // tagli dell'antimeridiano e del polo
   if(Math.abs(b[0]-a[0])<1&&Math.abs(b[1]-a[1])<1){pt(a);pt(b);continue}
   const n=Math.ceil(d3.geoDistance(a,b)/K); // tratti lunghi spezzati ogni grado, altrimenti la corda affonda nel globo
   if(n<=1){pt(a);pt(b);continue}
   const f=d3.geoInterpolate(a,b);let p=a;for(let k=1;k<=n;k++){const q=k===n?b:f(k/n);pt(p);pt(q);p=q}
  }
  const g=new G();g.setAttribute('position',new A(new Float32Array(v),3));
  const o=new S(g,conLuce(new M({color:col,transparent:true,opacity:op,depthWrite:false}),0.6));o.renderOrder=2;dove.add(o);return o;
 };
 LIN.crea=crea;LIN.dove=dove;
 LIN.coste=crea(tratti(RETE.coste),'#1d3a5c',0.45);
 LIN.confini=crea(tratti(RETE.confini),'#26242f',0.85);
 // fiumi e rive a gruppi secondo il min_zoom di Natural Earth: i minori compaiono ingrandendo
 const gruppi=(fs,col,op)=>{const g={};fs.forEach(f=>{const z=Math.floor(f.properties.z||0);(g[z]=g[z]||[]).push(...tratti(f.geometry))});return Object.entries(g).map(([z,l])=>({z:+z,o:crea(l,col,op)}))};
 LIN.fiumi=gruppi(RETE.fiumi,'#2f6db0',0.9);
 LIN.rive=gruppi(RETE.laghi,'#3f78b5',0.75);
 mostraLinee();
}

function mostraLinee(){
 if(!LIN.confini)return;
 LIN.confini.visible=LIN.coste.visible=on.confini;
 const z=zl(alt);
 LIN.fiumi.forEach(x=>x.o.visible=on.idro&&x.z<=z+1);
 LIN.rive.forEach(x=>x.o.visible=on.idro&&x.z<=z+1);
}

// etichette
function crea(cls,testo,extra){const d=document.createElement('div');d.className='et '+cls;d.textContent=testo;return d}
// etichetta ancorata: il simbolo cade esattamente sul luogo, il nome sta a destra
function punto(cls,testo,extra){const d=document.createElement('div');d.className='et pt '+cls;const i=document.createElement('i');const t=document.createElement('span');t.textContent=testo;
 if(extra){const s=document.createElement('small');s.textContent=extra;t.appendChild(s)}d.append(i,t);return d}
const maiusc=t=>t.charAt(0).toLocaleUpperCase('it')+t.slice(1);
let ET={},meta=null; // meta: etichetta della città cercata, che ha la precedenza sulle altre
function preparaEtichette(){
 ET.stati=P.map(f=>{const p=f.properties;return{lat:p.ly,lon:p.lx,lr:p.lr||9,ml:p.ml||0,el:crea('stato'+((p.lr||9)<=2?' g':''),p.n)}}).sort((a,b)=>a.lr-b.lr);
 ET.cap=E.capitali.slice().sort((a,b)=>a.s-b.s).map(c=>({lat:c.lat,lon:c.lon,s:c.s,pt:1,el:punto('cap',c.n)}));
 // i nomi sono migliaia: l'elemento si crea solo quando il nome deve comparire (mk).
 // z è il livello di zoom da cui Natural Earth lo mostra; l'ordine dà la precedenza quando i nomi si sovrappongono
 const perZ=(a,b)=>a.z-b.z;
 ET.mari=E.mari.filter(m=>TIPI_MARE.has(m.t)).map(m=>({lat:m.lat,lon:m.lon,z:m.z??9,t:m.t,mk:()=>crea('mare'+(m.t==='ocean'?' oc':''),m.t==='ocean'?maiusc(m.n):m.n)})).sort(perZ);
 ET.reg=E.regioni.filter(r=>TIPI_REG.has(r.t)).map(r=>({lat:r.lat,lon:r.lon,z:r.z??9,t:r.t,pt:r.t==='Waterfall'?1:0,mk:()=>r.t==='Waterfall'?punto('acqua',r.n):crea('reg',maiusc(r.n))})).sort(perZ);
 ET.vette=E.vette.map(v=>({lat:v.lat,lon:v.lon,z:v.z??9,e:v.e,pt:1,mk:()=>punto('vetta'+(v.t==='pass'?' passo':v.t==='depression'?' depr':''),v.n,' '+fmt.format(v.e)+' m')})).sort((a,b)=>a.z-b.z||b.e-a.e);
 ET.citta=(E.citta||[]).map(x=>({lat:x.lat,lon:x.lon,z:x.z,n:x.n,c:'citta',pt:1}));
 ET.laghi=(E.laghi||[]).map(x=>({lat:x.lat,lon:x.lon,z:x.z,n:x.n,c:'acqua'}));
 ET.fiumi=(E.fiumi||[]).map(x=>({lat:x.lat,lon:x.lon,z:x.z,n:x.n,c:'acqua'}));
}

function aggiornaEtichette(){
 mostraLinee();
 if(!ET.stati)return;
 const a=alt,z=zl(a);
 const lrMax=a>2.1?2:a>1.5?3:a>1.0?4:a>0.6?6:10;
 // i nomi di dettaglio si scelgono solo nella parte di globo visibile: la scelta si rifà quando la vista si sposta
 const hor=Math.acos(1/(1+a))*180/Math.PI,q=Math.max(2,hor/3),dett=a<1.9;
 const k=[lrMax,a<1.5,a<1.9,a<1.1,a<1.4,Object.values(on).join(),meta?meta.lon+','+meta.lat:'',dett?[Math.round(z*4),Math.round(pov.lat/q),Math.round(pov.lng/q)].join():''].join('|');
 if(k===tier)return;tier=k;
 const cen=[pov.lng,pov.lat],lim=(hor+q*1.5)*Math.PI/180,vede=x=>d3.geoDistance(cen,[x.lon,x.lat])<lim;
 const v=[];
 if(meta)v.push(meta);
 if(on.mari)ET.mari.forEach(x=>{if(x.t==='ocean')v.push(x)});
 // i micro-Stati (Vaticano, Monaco, Jersey…) cedono il posto alle capitali vicine, come Roma
 const statoOk=x=>x.lr<=lrMax&&x.ml<=z+1.5;
 if(on.stati)ET.stati.forEach(x=>{if(x.ml<=4&&statoOk(x))v.push(x)});
 if(on.cap&&a<1.5)ET.cap.forEach(x=>{if(x.s<=(a>1.0?1:a>0.6?4:10))v.push(x)});
 if(on.stati)ET.stati.forEach(x=>{if(x.ml>4&&statoOk(x))v.push(x)});
 if(on.mari&&a<1.9)ET.mari.forEach(x=>{if(x.t!=='ocean'&&x.z<=z+1&&vede(x))v.push(x)});
 if(on.reg)ET.reg.forEach(x=>{if(x.z<=z+1&&(x.t!=='Island'||a<1.1)&&(!dett||vede(x)))v.push(x)});
 if(on.citta&&a<1.5)ET.citta.forEach(x=>{if(x.z<=z+0.3&&vede(x))v.push(x)});
 if(on.acque&&a<1.5){ET.laghi.forEach(x=>{if(x.z<=z+0.5&&vede(x))v.push(x)});ET.fiumi.forEach(x=>{if(x.z<=z+0.5&&vede(x))v.push(x)})}
 // le vette di Natural Earth hanno min_zoom prudenti: compaiono un po' prima
 if(on.vette&&a<1.4)ET.vette.forEach(x=>{if(x.z<=z+2.5&&vede(x))v.push(x)});
 const unici=new Set(v);v.length=0;v.push(...unici);
 v.forEach(x=>{if(!x.el)x.el=x.mk?x.mk():x.pt?punto(x.c,x.n):crea(x.c,x.n);x.el.style.visibility='hidden'});
 VIS=v;globo.htmlElementsData(v);programma();setTimeout(programma,60);
}

// sfoltisce: nasconde i nomi vicini all'orizzonte e quelli che si sovrappongono, in ordine di importanza
let sq=0;const programma=()=>{if(!sq)sq=requestAnimationFrame(()=>{sq=0;sfoltisci()})};
function sfoltisci(){
 const hor=Math.acos(1/(1+pov.altitude))*180/Math.PI,c=[pov.lng,pov.lat],box=[];
 for(const x of VIS){
  let ok=d3.geoDistance(c,[x.lon,x.lat])*180/Math.PI<hor-5;
  if(ok){
   const t=x.pt?x.el.lastChild:x.el,ow=t.offsetWidth;if(ow){x.w=ow;x.h=t.offsetHeight}
   const w=(x.w||t.textContent.length*7)+6,h=(x.h||14)+2,s=globo.getScreenCoords(x.lat,x.lon,0.003);
   const b=x.pt?[s.x-5,s.y-h/2,s.x+8+w,s.y+h/2]:[s.x-w/2,s.y-h/2,s.x+w/2,s.y+h/2];
   ok=!box.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1]);
   if(ok)box.push(b);
  }
  x.el.style.visibility=ok?'visible':'hidden';
 }
}

document.fonts?.addEventListener('loadingdone',()=>{programma();sveglia(300)}); // con i caratteri definitivi cambia la larghezza dei nomi
requestAnimationFrame(ciclo);
