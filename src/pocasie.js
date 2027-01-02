// Denny cyklus + pocasie: slnko/mesiac, hviezdy, oblaky, dazd, burka s bleskmi.
// Vsetko riadi aktualizujPocasie(dt, cas, stred) - vola sa raz za snimok z main.js.
// Menime zdielane objekty z grafika.js (SLNKO, FARBA_HMLY - na mieste) a uniformy vody (ocean.js).
//
// ROZHRANIE PRE OSTATNE MODULY (M3: vietor a burky; M1 prudy a ine citaju, nemenia):
//   vietor            { smer, sila, naraz } - zivy objekt. smer = kam vietor FUKA (uhol ako smer lode: dopredu = (-sin, -cos)),
//                     pasat fuka z vychodu => smer ~ PI/2 (+-20 st.). sila ~0.3..1.7 (1 = silny vietor), naraz = prave prebiehajuci
//                     naraz (0..1, pricitava sa k sile; len pasmo 4 a burka). Importuje sa aj z kanoe.js (re-export).
//   stavBurky()       { aktivna, sila, front, vzdialenost, smerFrontu, pasmoFaktor } - burka na mieste, kde stoji hrac (alebo kamera)
//   silaBurky(x, z)   0..1 sila burky v danom bode sveta (0 = ziadna, >0.5 = pravá burka; prudy x1.5 pri 1)
//   zonaBurky(x, z)   0..1 nakolko "burkove" je miesto (pasmo 1 slabo/zriedka, pasmo 4 casto, po majaku 4 utlmene)
//   nastavVietor({smer, sila}) / nastavVietor(null) - dev, vynuti vietor
//   spustiFront(opts) / zrusFront() - dev; konzola hra.pocasie() / hra.vietor() (main.js)
// Burka = BURKOVY FRONT: pohybujuca sa stena (priamka), ktora sa blizi z jednej strany rychlostou ~6-7 m/s (lod ju predbehne).
// Pred nou vietor silnie a otaca sa, na obzore je vidno tmavu stenu mrakov s dalekymi bleskami; za hranou nasleduje pas burky
// (dazd, vlny, narazy, blesky) hlboky ~1500 m a potom sa vyjasni.
import * as THREE from 'three';
import { SLNKO, FARBA_HMLY } from './grafika.js';
import { VODA, uNoc, uKaust, uMokraZem, upokojenePasma, burkaVlny } from './ocean.js';
import { initNoc, aktualizujNoc } from './noc.js';
import { pasmoPlynule } from './svet.js';
import { dazd as zvukDazd, noc as zvukNoc, hrom } from './zvuk.js';
import { nastavenia } from './nastavenia.js';

import { DEN_MINUT, hodinaZCasu, sekundDoHodiny, cisloNoci, krivky, OBLOHA, ODSTUP_MESIACA } from './obsah/den_noc.js';
export { DEN_MINUT, sekundDoHodiny };   // cas -> hodina (nerovnomerne: pomalsi vychod/zapad) je v obsah/den_noc.js

// Hmla pre main.js (nad vodou): scena.fog.near/far = MLHA.near/far; POD_VODOU = farba hmly pod hladinou
const PAS_T2 = new THREE.Color(), PAS_T3 = new THREE.Color(), PAS_T4 = new THREE.Color(), PAS_T5 = new THREE.Color();
export let pasmoVietor = 0, pasmoPopol = 0;   // doplnky pre vietor (main.js) a popol (castice)
export const MLHA = { near: 220, far: 1300 };
export const POD_VODOU = new THREE.Color(0x0d5468);

// ---------- fazy mesiaca + tma ----------
export const NOCI_V_CYKLE = 8;
export const MENA_FAZ = ['Nov', 'Dorastajúci kosák', 'Prvá štvrť', 'Dorastajúci mesiac', 'Spln', 'Ubúdajúci mesiac', 'Posledná štvrť', 'Ubúdajúci kosák'];
let fazaPosun = 0;                  // posun cyklu (meni ho len dev rezim), uklada sa s pocasim
let fazaIdx = 4, tma = 0;           // 0 = nov, 4 = spln (prva noc hry je spln)
const fazaPre = cas => (((cisloNoci(cas) + 4 + fazaPosun) % NOCI_V_CYKLE) + NOCI_V_CYKLE) % NOCI_V_CYKLE;

export const fazaMesiaca = () => fazaIdx / NOCI_V_CYKLE;          // poloha v cykle 0..1: 0 = nov, 0.5 = spln
export const svitMesiaca = () => 0.5 - 0.5 * Math.cos(fazaIdx / NOCI_V_CYKLE * Math.PI * 2);   // osvetlena cast 0 (nov) .. 1 (spln)
export const tmaNoci = () => tma;                                 // 0 = svetlo (den) .. 1 = uplna tma (noc za novu)
export const menoFazy = () => MENA_FAZ[fazaIdx];
export function nastavFazu(idx, cas) { fazaPosun += idx - fazaPre(cas); fazaIdx = fazaPre(cas); }   // dev
// "dnesna noc" = noc, ktora prave bezi (do 6:00) alebo sa o chvilu zacne; cisloNoci sa meni napoludnie, takze rano (6-12 h) treba pripocitat 1
const hodinaDna = cas => hodinaZCasu(cas).hodina;
const nocDnes = cas => cisloNoci(cas) + (hodinaDna(cas) >= 6 && hodinaDna(cas) < 12 ? 1 : 0);
const fazaNoci = n => (((n + 4 + fazaPosun) % NOCI_V_CYKLE) + NOCI_V_CYKLE) % NOCI_V_CYKLE;
// kolko noci do najblizsieho splnu (0 = dnes v noci je spln); pouziva infiltracia (obeta krakenovi na spln)
export const nociDoSplnu = cas => ((4 - fazaNoci(nocDnes(cas))) % NOCI_V_CYKLE + NOCI_V_CYKLE) % NOCI_V_CYKLE;
// posunie mesiac tak, aby bol spln o `noci` noci (0 = dnes v noci); posun sa uklada spolu s pocasim (fazaPosun)
export function nastavSplnO(noci, cas) {
  fazaPosun += (((4 - noci) % NOCI_V_CYKLE) + NOCI_V_CYKLE) % NOCI_V_CYKLE - fazaNoci(nocDnes(cas));
  fazaIdx = fazaPre(cas);
}

// ---------- pomocne ----------
const clamp01 = x => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };   // smoothstep (aj opacne a>b)
const lerp = (a, b, t) => a + (b - a) * t;
const C = h => new THREE.Color(h);

// ---------- stav ----------
let G = null;
let hodinaEnv = -99, envJasPosledny = 1;              // pri ktorej hodine / jase sme naposledy prepocitali prostredie
const SUN = new THREE.Vector3(), MESIAC = new THREE.Vector3(), SMER = new THREE.Vector3();
const t1 = new THREE.Color(), t2 = new THREE.Color();

// pocasie: 0 jasno, 1 oblacno, 2 dazd, 3 burka
const CIELE = [{ c: 0.15, d: 0, b: 0 }, { c: 0.6, d: 0, b: 0 }, { c: 0.88, d: 0.65, b: 0 }, { c: 1, d: 1, b: 1 }];
const PRECHODY = [[0.4, 0.5, 0.1, 0], [0.45, 0.25, 0.3, 0], [0.15, 0.5, 0.35, 0], [1, 0, 0, 0]];   // burka (3) uz nepride sama: len cez front
const DLZKY = [[150, 360], [90, 200], [90, 240], [60, 150]];   // (stav 3 sa pouziva len pri dev vynuteni)   // trvanie v realnych sekundach
const W = { stav: 0, casovac: 240, cover: 0.15, dazd: 0, burka: 0, sila: 0.65 };
let blesk = 1e9, hromZa = -1, hromBlizko = 0.5, dalsiBlesk = 8, vietorOff = new THREE.Vector2();

// ---------- burkovy front + vietor ----------
const FRONT = { aktivny: false, nx: 1, nz: 0, s: 0, v: 6.5, sila: 1, hlbka: 1500, vek: 0 };
const FRONT_VZDIALENOST = 1800;                          // v tejto vzdialenosti sa objavi na obzore
let vynutena = false;                                    // dev: burka vsade a stale (nastavPocasie(3))
let dalsiFront = 600 + Math.random() * 300;              // sekundy do dalsieho frontu (ked ziadny nejde)
let bLok = 0, preLok = 0, dFront = 1e9, frZona = 0;      // lokalna burka 0..1, predpolie 0..1, vzdialenost k fronte (m), burkovost miesta
let vzdBlesk = 1e9, vzdHromZa = -1, dalsiVzd = 5;        // dalekie blesky v stene frontu
const ZONA_BURKY = [0, 0.45, 0.65, 0.85, 1, 0.7];        // index = pasmo 1..5: sila burky
const INTERVAL = [null, [1800, 3000], [1100, 1800], [800, 1300], [300, 600], [700, 1200]];   // realne sekundy medzi frontmi
const zPasma = (p, tab) => { const i = Math.max(1, Math.min(4, Math.floor(p))), q = Math.min(1, p - i); return [tab[i], tab[i + 1], q]; };
const majak4 = p => upokojenePasma.has(4) ? 1 - 0.55 * Math.max(0, 1 - Math.abs(p - 4)) : 1;   // zapaleny maják 4: burky v pasme 4 slabsie
export function zonaBurky(x, z) {
  const p = pasmoPlynule(x, z), [a, b, q] = zPasma(p, ZONA_BURKY);
  return (a + (b - a) * q) * majak4(p);
}
function intervalFrontu(p) {
  const i = Math.max(1, Math.min(4, Math.floor(p))), q = Math.min(1, p - i);
  const lo = INTERVAL[i][0] + (INTERVAL[i + 1][0] - INTERVAL[i][0]) * q, hi = INTERVAL[i][1] + (INTERVAL[i + 1][1] - INTERVAL[i][1]) * q;
  const k = upokojenePasma.has(4) ? 1 + 1.8 * Math.max(0, 1 - Math.abs(p - 4)) : 1;       // po majaku 4: v pasme 4 zriedka
  return [lo * k, hi * k];
}
export function spustiFront(o = {}) {
  const px = o.x ?? lastX, pz = o.z ?? lastZ, fi = o.smer ?? (Math.random() * 1.6 - 0.8);
  FRONT.nx = Math.cos(fi); FRONT.nz = Math.sin(fi);
  FRONT.v = o.rychlost ?? 6 + Math.random() * 1.5; FRONT.sila = o.sila ?? 0.7 + 0.3 * Math.random();
  FRONT.s = FRONT.nx * px + FRONT.nz * pz - (o.vzdialenost ?? FRONT_VZDIALENOST);
  FRONT.vek = 0; FRONT.aktivny = true; vynutena = false; vzdBlesk = 1e9; dalsiVzd = 2 + Math.random() * 3;
}
export function zrusFront() { FRONT.aktivny = false; vynutena = false; dalsiFront = 900; }
let lastX = 0, lastZ = 0;
export const silaBurky = (x, z) => {
  if (vynutena) return 1;
  if (!FRONT.aktivny) return 0;
  const d = FRONT.nx * x + FRONT.nz * z - FRONT.s;
  return sm(600, -150, d) * sm(-FRONT.hlbka, -FRONT.hlbka + 600, d) * FRONT.sila * zonaBurky(x, z);
};
export const stavBurky = () => ({
  aktivna: bLok > 0.5, sila: +bLok.toFixed(3), front: FRONT.aktivny || vynutena, vzdialenost: Math.round(dFront),
  smerFrontu: FRONT.aktivny ? Math.atan2(-FRONT.nz, -FRONT.nx) : null,   // smer, odkial front pride (uhol atan2(z, x))
  predpolie: +preLok.toFixed(3), pasmoFaktor: +frZona.toFixed(2), dalsiZa: Math.round(dalsiFront), rychlost: FRONT.v, hlbka: FRONT.hlbka, vynutena,
});
function aktualizujFront(dt, px, pz, pf) {
  lastX = px; lastZ = pz;
  frZona = zonaBurky(px, pz);
  if (vynutena) { bLok = 1; preLok = 1; dFront = -1; return; }
  if (!FRONT.aktivny) {
    const [lo, hi] = intervalFrontu(pf);
    dalsiFront = Math.min(dalsiFront - dt, hi);
    if (dalsiFront <= 0) spustiFront();
    bLok = 0; preLok = 0; dFront = 1e9; return;
  }
  FRONT.s += FRONT.v * dt; FRONT.vek += dt;
  const d = FRONT.nx * px + FRONT.nz * pz - FRONT.s; dFront = d;
  bLok = silaBurky(px, pz);
  preLok = sm(2000, 200, d) * sm(-FRONT.hlbka - 300, -FRONT.hlbka + 300, d) * FRONT.sila * (0.35 + 0.65 * frZona);
  if (d < -FRONT.hlbka - 250) { FRONT.aktivny = false; const [lo, hi] = intervalFrontu(pf); dalsiFront = lo + Math.random() * (hi - lo); }
}

// vietor: pasat z vychodu, +-20 st. kolisanie, pred frontom silnie a otaca sa, narazy v pasme 4 a v burke
export const vietor = { smer: Math.PI / 2, sila: 0.7, naraz: 0 };
let vynutenyVietor = null;
const NARAZ = { t: 9, d: 3, a: 0, smer: 0, cakaj: 6 };
export function nastavVietor(o) { vynutenyVietor = o ? { ...o } : null; }
function aktualizujVietor(dt, cas, pf, vietorSila) {
  const w = i => Math.max(0, 1 - Math.abs(pf - i));
  const gi = clamp01(0.1 + 0.55 * w(4) + 0.2 * w(3) + 0.6 * bLok + 0.25 * preLok);   // sklon k narazom
  NARAZ.t += dt; NARAZ.cakaj -= dt;
  if (NARAZ.cakaj <= 0 && NARAZ.t >= NARAZ.d) {
    NARAZ.t = 0; NARAZ.d = 1.8 + Math.random() * 2.2; NARAZ.a = (0.3 + 0.5 * Math.random()) * gi * 1.5;
    NARAZ.smer = (Math.random() - 0.5) * 0.5; NARAZ.cakaj = lerp(16, 4.5, gi) * (0.6 + 0.8 * Math.random());
  }
  const bump = NARAZ.t < NARAZ.d ? Math.sin(Math.PI * NARAZ.t / NARAZ.d) ** 2 : 0;
  const naraz = NARAZ.a * bump;
  const dev = 0.22 * Math.sin(cas / 131) + 0.13 * Math.sin(cas / 43 + 2);                 // +-20 st. (0.35 rad)
  const veer = 0.5 * preLok + 0.7 * bLok;                                                 // cez front sa vietor otoci
  let sila = 0.3 + 0.7 * vietorSila + pasmoVietor + 0.35 * preLok + 0.3 * bLok + naraz;
  let smer = Math.PI / 2 + dev + veer + NARAZ.smer * bump;
  if (vynutenyVietor) { if (vynutenyVietor.sila !== undefined) sila = vynutenyVietor.sila + naraz; if (vynutenyVietor.smer !== undefined) smer = vynutenyVietor.smer + NARAZ.smer * bump * 0.3; }
  vietor.smer = smer; vietor.sila = Math.min(1.7, Math.max(0.05, sila)); vietor.naraz = naraz;
}

function vyberStav(z) {
  let r = Math.random(); const p = PRECHODY[z];
  for (let i = 0; i < 4; i++) { r -= p[i]; if (r <= 0) return i; }
  return z;
}
function novyStav(s) {
  W.stav = s;
  const d = DLZKY[s];
  W.casovac = d[0] + Math.random() * (d[1] - d[0]);
  W.sila = s === 3 ? 1 : 0.45 + Math.random() * 0.4;           // intenzita dazda v tomto useku
}

export function ulozPocasie() {
  return { stav: W.stav, casovac: W.casovac, cover: W.cover, dazd: W.dazd, burka: W.burka, sila: W.sila, mesiac: fazaPosun,
    front: FRONT.aktivny ? { nx: FRONT.nx, nz: FRONT.nz, s: FRONT.s, v: FRONT.v, sila: FRONT.sila, vek: FRONT.vek } : null, dalsiFront };
}
// dev: okamzite prepne pocasie (0 jasno, 1 oblacno, 2 dazd, 3 burka)
export function nastavPocasie(s) {
  novyStav(s); W.casovac = 600;
  W.cover = CIELE[s].c; W.dazd = CIELE[s].d * W.sila; W.burka = CIELE[s].b;
  if (s === 3) { vynutena = true; FRONT.aktivny = false; } else { vynutena = false; FRONT.aktivny = false; }   // 3 = burka vsade (dev), inak bez frontu
}
export function nacitajPocasie(o) {
  if (!o || typeof o !== 'object') return;
  for (const k of ['stav', 'casovac', 'cover', 'dazd', 'burka', 'sila']) if (Number.isFinite(o[k])) W[k] = o[k];
  W.stav = Math.min(2, Math.max(0, W.stav | 0));            // burka sa po novom robi frontom
  W.burka = 0; if (W.stav < 2) W.dazd = Math.min(W.dazd, 0.7);
  if (Number.isFinite(o.mesiac)) fazaPosun = o.mesiac | 0;
  if (o.front && [o.front.nx, o.front.nz, o.front.s, o.front.v].every(Number.isFinite)) { Object.assign(FRONT, o.front, { aktivny: true, hlbka: 1500 }); }
  if (Number.isFinite(o.dalsiFront)) dalsiFront = o.dalsiFront;
}

// ---------- obloha: oblaky (kupola so shaderom) ----------
const OBLAKY_VS = `
varying vec3 vSmer;
void main() { vSmer = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 7000.0, 1.0); }`;
const OBLAKY_FS = `
uniform vec2 uOff; uniform vec2 uSlnkoXZ;
uniform float uCover, uDark, uFlash;
uniform vec3 uAmb, uSlnkoF, uZore;                                   // uZore: cervanky na spodkoch oblakov
uniform vec2 uFrSmer; uniform float uFrD, uFrStr, uFrH, uFrFlash;   // burkovy front: smer k fronte, vzdialenost, sila, vyska, blesk
varying vec3 vSmer;
float hs(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float sum(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * sum(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vSmer);
  float h = d.y;
  if (h < 0.0) discard;
  vec2 uv = d.xz / (h + 0.14) * 0.9 + uOff;
  float n = fbm(uv);
  float prah = mix(0.78, 0.30, uCover);
  float hust = smoothstep(prah, prah + 0.22, n);
  hust = mix(hust, 1.0, smoothstep(0.75, 1.0, uCover) * 0.85);
  // osvetlenie: hrany obrate k slnku su svetlejsie (rozdiel hustoty smerom k slnku)
  float n2 = fbm(uv + uSlnkoXZ * 0.07);
  float lt = clamp((n - n2) * 4.0 + 0.55, 0.0, 1.0);
  vec3 col = uAmb * (1.0 - 0.45 * uDark * hust) + uSlnkoF * (0.35 + 0.9 * lt) * (1.0 - uDark * 0.8);
  col += vec3(0.8, 0.85, 1.0) * uFlash * (0.4 + 0.9 * hust);
  vec2 sm = d.xz / max(length(d.xz), 1e-4);
  float kSlnku = 0.5 + 0.5 * dot(sm, uSlnkoXZ);
  col += uZore * (0.2 + 0.9 * kSlnku * kSlnku) * (0.3 + 1.1 * (1.0 - lt) * hust + 0.4 * lt) * (1.0 - uDark * 0.8);
  float a = hust * smoothstep(0.0, 0.14, h) * 0.95;
  // velke kopovite oblaky (kumulusy) pri obzore: obrys vrchu = sum podla smeru (bez svu okolo dokola)
  float t = fbm(sm * 2.2 + uOff * 0.15 + 5.0);
  float bubl = fbm(sm * 11.0 + vec2(h * 18.0, 3.0));                 // mensie "bubliny" na okraji
  float bubl2 = fbm(sm * 34.0 + vec2(h * 40.0, 7.0));
  float vrch = 0.02 + 0.2 * smoothstep(0.4, 0.78, t) + 0.07 * (bubl - 0.5) + 0.03 * (bubl2 - 0.5);
  float a2 = smoothstep(vrch, vrch - 0.012, h) * smoothstep(0.42, 0.5, t) * smoothstep(-0.005, 0.03, h);
  a2 *= 1.0 - 0.6 * uCover;
  float hr = clamp(h / max(vrch, 0.02), 0.0, 1.0);                 // 0 spodok .. 1 vrch oblaku
  vec3 colK = mix(uAmb * vec3(1.05, 1.12, 1.25), uAmb * 0.8 + uSlnkoF * (1.0 + 0.5 * kSlnku), smoothstep(0.0, 0.7, hr));
  colK *= 0.85 + 0.3 * bubl2;                                                  // tienovanie bublin
  colK += uSlnkoF * 0.4 * smoothstep(0.7, 1.0, hr) * kSlnku * (0.5 + bubl);   // presvetleny okraj
  colK += uZore * (0.2 + 1.1 * kSlnku * kSlnku) * (1.0 - 0.65 * hr) * (0.7 + 0.6 * bubl2);
  colK *= 1.0 - 0.5 * uDark;
  // spojenie: kumulusy su za hornou vrstvou oblakov
  float alfa = a + a2 * (1.0 - a);
  vec3 c = (col * a + colK * a2 * (1.0 - a)) / max(alfa, 1e-4);
  // stena burkoveho frontu na obzore: tmava, rozstrapkana, blesky vnutri
  float ca = dot(sm, uFrSmer);
  if (uFrStr > 0.002 && ca > 0.01 && h < uFrH * ca / uFrD * 2.1 + 0.1) {   // nad stenou sa nepocita nic
    float dist = uFrD / ca;
    float top = uFrH / sqrt(uFrH * uFrH + dist * dist);                 // sin(vyska hornej hrany)
    float ang = atan(sm.x * uFrSmer.y - sm.y * uFrSmer.x, ca);        // uhol od stredu steny: sev atan je za chrbtom frontu, nie v oblohe
    // sum lezi na skutocnej zvislej stene (m doboku, m do vysky): chumace su rovnako siroke ako vysoke aj vysoko nad hlavou
    // (uhol a vyska na oblohe ich tam natiahli do zvislych smuh) a pri priblizovani rastu
    vec2 stena = vec2(sm.x * uFrSmer.y - sm.y * uFrSmer.x, h / sqrt(max(1.0 - h * h, 0.02))) / max(ca, 0.06) * max(uFrD, 220.0);
    vec2 q = stena / vec2(330.0, 230.0) + uOff * 3.0;
    q += (vec2(sum(q * 1.3 + 11.0), sum(q * 1.3 + 27.0)) - 0.5) * 0.45;         // skrutenie, nech okraj nie je pravidelny
    float n = fbm(q), jemny = sum(q * 4.0 + 5.0) * 0.65 + sum(q * 9.0) * 0.35;
    float t2 = top * (0.9 + 0.75 * (fbm(vec2(ang * 2.6, 1.3) + uOff * 2.0) - 0.4)) * (0.35 + 0.65 * smoothstep(0.05, 0.7, ca));  // vysoke a nizke veze mrakov
    float boky = smoothstep(0.02, 0.85, ca);
    float hr = (t2 - h) / (0.05 + 0.5 * top + 0.9 * smoothstep(500.0, 150.0, uFrD)) + (n - 0.5) * 1.9 + (jemny - 0.5) * 0.4 - (1.0 - boky) * 1.3
      + 0.9 * boky * (1.0 - smoothstep(0.1, 0.8, h / t2));                      // spodok je suvisly, trha sa az vrch a boky
    float st = smoothstep(-0.3, 0.75, hr) * smoothstep(0.01, 0.35, ca) * min(1.0, uFrStr * 1.4) * 0.97;
    float v = clamp(h / max(t2, 0.01), 0.0, 1.0);
    vec3 sc = mix(vec3(0.085, 0.105, 0.14), vec3(0.27, 0.31, 0.37), v * v);
    float svit = clamp((n - fbm(q + vec2(0.0, 0.35))) * 3.5 + 0.5, 0.0, 1.0);      // vrchy chumacov svetlejsie, spodky tmavsie
    sc *= 0.7 + 0.6 * svit;
    sc = mix(sc, uAmb * 0.85 + uSlnkoF * 0.12, (1.0 - smoothstep(-0.2, 1.3, hr)) * 0.75);   // redsi okraj prechadza do farby oblohy
    sc *= clamp(uAmb.b * 1.7, 0.12, 1.0);                                        // v noci nech stena nesvieti
    if (uFrFlash > 0.001) sc += vec3(0.7, 0.78, 1.0) * uFrFlash * (0.12 + 0.7 * smoothstep(0.42, 0.7, fbm(q * 0.6 + 3.0))) * smoothstep(0.0, 0.8, hr);   // blesk svieti v hniezde mrakov
    float al2 = st + alfa * (1.0 - st);
    c = (c * alfa * (1.0 - st) + sc * st) / max(al2, 1e-4);
    alfa = al2;
  }
  gl_FragColor = vec4(c, alfa);
}`;

// ---------- hviezdy ----------
// uTma = ako tmava je obloha (0..1); jasne hviezdy (velke aVel) sa objavia prve, slabe az v noci
const HVIEZDY_VS = `
attribute float aVel; attribute float aFaza;
uniform float uCas, uTma;
varying float vJas, vA; varying vec3 vFarba;
void main() {
  vJas = 0.65 + 0.35 * sin(uCas * (1.2 + aFaza * 2.0) + aFaza * 40.0);
  vFarba = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.88, 0.7), step(0.8, fract(aFaza * 7.0)));
  float r = pow(clamp((aVel - 1.4) / 3.2, 0.0, 1.0), 0.25);          // poradie jasnosti 0..1 (rovnomerne)
  float prah = 0.9 - 0.88 * r;
  vec4 w = modelMatrix * vec4(position, 1.0);
  float h = normalize(w.xyz - cameraPosition).y;
  vA = smoothstep(prah, prah + 0.12, uTma) * smoothstep(0.0, 0.16, h) * (0.55 + 0.45 * r);   // pri obzore zhasinaju
  gl_PointSize = aVel * (0.8 + 0.4 * vJas);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const HVIEZDY_FS = `
uniform float uAlfa;
varying float vJas, vA; varying vec3 vFarba;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d);
  gl_FragColor = vec4(vFarba * 1.6 * vJas, a * uAlfa * vA);
}`;
// vecernica / zornicka: jeden jasny nemihotavy bod s jemnou ziarou
const VENUSA_VS = `
uniform float uVel;
void main() { gl_PointSize = uVel; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const VENUSA_FS = `
uniform float uAlfa;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(0.45, 0.1, d) + 0.18 * max(0.0, 1.0 - d);
  gl_FragColor = vec4(vec3(1.0, 0.95, 0.84) * 2.6, a * uAlfa);
}`;

// ---------- nebo: tien Zeme + Venusin pas (opacna strana od slnka) a Mliecna draha ----------
// miesanie ONE, 1-a: rgb sa pripocita, alfa zakryje pozadie (tak zvladne tmavy tien aj svietiaci pas)
const NEBO_VS = `
varying vec3 vSmer;
void main() { vSmer = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 7200.0, 1.0); }`;
const NEBO_FS = `
uniform vec2 uProti; uniform float uPas, uTienH, uMl;
uniform vec3 uTienF, uRuzF, uZen, uObz, uZiara; uniform mat3 uRot;
varying vec3 vSmer;
float hs(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sum(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  vec3 d = normalize(vSmer);
  float h = d.y;
  if (h < -0.02) discard;
  float a = 0.0;
  float kProti = dot(d.xz / max(length(d.xz), 1e-4), uProti), hk = max(h, 0.0);
  // sumrakovy prechod: obzor -> zenit + teple svetlo nad miestom, kde zapadlo slnko
  vec3 rgb = mix(uObz, uZen, smoothstep(0.0, 0.45, hk)) + uZiara * exp(-hk / 0.085) * pow(0.5 - 0.5 * kProti, 2.5);
  if (uPas > 0.001) {
    float w = smoothstep(-0.5, 0.95, kProti);
    float top = uTienH * (0.55 + 0.45 * w);
    float tien = 1.0 - smoothstep(top - 0.035, top + 0.035, h);
    float pas = exp(-pow((h - top - 0.055) / 0.06, 2.0));
    float at = tien * 0.9, ap = pas * 0.8 * (1.0 - tien);
    a = (at + ap) * w * uPas;
    rgb = rgb * (1.0 - a) + (uTienF * at + uRuzF * ap) * w * uPas;
  }
  if (uMl > 0.0001) {
    vec3 p = uRot * d;
    float sirka = dot(p, normalize(vec3(0.45, 0.35, 0.82)));
    float pas = exp(-sirka * sirka / 0.028);
    if (pas > 0.02) {
      float n = sum(p * 7.0) * 0.6 + sum(p * 19.0) * 0.4;
      float prach = smoothstep(0.35, 0.75, sum(p * 11.0 + 4.0)) * exp(-sirka * sirka / 0.004);   // tmave prachove pruhy
      rgb += vec3(0.6, 0.68, 0.95) * pas * (0.25 + 1.3 * n * n) * (1.0 - 0.7 * prach) * uMl * smoothstep(0.02, 0.3, h);
    }
  }
  gl_FragColor = vec4(rgb, a);
}`;

// ---------- mesiac ----------
const MESIAC_VS = `
varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MESIAC_FS = `
uniform float uAlfa, uFaza, uSvit, uZar;
uniform vec3 uTon;
varying vec2 vUv;
void main() {
  const float R = 0.125;                                   // polomer kotuca
  float d = length(vUv);
  float disk = smoothstep(R, R - 0.006, d);
  // faza: kotuc beriem ako gulu a osvetlim ju "slnkom" z uhla podla fazy (0 nov .. 0.5 spln)
  vec2 q = vUv / R;
  vec3 n = vec3(q, sqrt(max(1.0 - dot(q, q), 0.0)));
  float u = uFaza * 6.28318;
  float lit = smoothstep(-0.06, 0.16, dot(n, vec3(sin(u), 0.0, -cos(u))));
  float mora = 0.74 + 0.26 * sin(q.x * 9.0 + sin(q.y * 6.0) * 2.0) * sin(q.y * 8.0 + 1.3);
  float tvar = disk * mora * (lit * 2.3 + 0.035);          // 0.035 = popolavy svit tmavej casti
  float zar = (exp(-d * d * 30.0) * 0.32 + exp(-d * d * 9.0) * 0.045) * uSvit * uZar;   // ziara podla velkosti osvetlenej casti (cez den nie)
  vec3 col = uTon * (tvar + zar) * smoothstep(0.95, 0.45, d);
  gl_FragColor = vec4(col * uAlfa, 1.0);
}`;

// ---------- dazd: ciary okolo kamery, pohyb pocita vertex shader ----------
const DAZD_VS = `
attribute float aKraj; attribute float aNah;
uniform vec3 uStred; uniform float uCas, uSila, uAlfa; uniform vec2 uVietor;
varying float vA;
void main() {
  const float B = 40.0; const float H = 24.0;
  vec3 w;
  w.x = uStred.x + mod(position.x * B - uStred.x, B) - B * 0.5;
  w.z = uStred.z + mod(position.z * B - uStred.z, B) - B * 0.5;
  float yy = mod(position.y * H - uCas * (15.0 + aNah * 6.0), H);
  w.y = uStred.y - 6.0 + yy;
  vec3 pad = normalize(vec3(uVietor.x * 0.3, -1.0, uVietor.y * 0.3));
  w -= pad * (0.9 * aKraj);                                   // druhy koniec ciary je nad prvym
  float dz = length(w.xz - uStred.xz);
  vA = uAlfa * (0.35 + 0.65 * (1.0 - aKraj)) * (1.0 - smoothstep(14.0, 20.0, dz));
  if (aNah > uSila) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }   // mimo zaberu = nevidno
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const DAZD_FS = `
uniform vec3 uFarba;
varying float vA;
void main() { gl_FragColor = vec4(uFarba, vA); }`;

let oblaky, hviezdy, venusa, nebo, mesiac, dazdLinie, uObl, uHv, uVen, uNebo, uMes, uDz;
const ROT = new THREE.Matrix4(), BX = new THREE.Vector3(), BY = new THREE.Vector3(), BZ = new THREE.Vector3(), VEN = new THREE.Vector3(), HORE = new THREE.Vector3(0, 1, 0);

export function initPocasie(g) {
  G = g;
  const scena = g.scena;
  initNoc(scena);

  // jas oblohy: v noci z nej ide takmer vsetko "okolite" svetlo (odrazy PBR), preto ho treba vediet stlmit
  const mo = g.obloha.material;
  mo.uniforms.uJas = { value: 1 };
  mo.fragmentShader = 'uniform float uJas;\n' + mo.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', 'gl_FragColor = vec4( retColor * uJas, 1.0 );');
  mo.needsUpdate = true;

  // oblaky
  uObl = {
    uOff: { value: new THREE.Vector2() }, uSlnkoXZ: { value: new THREE.Vector2(1, 0) },
    uCover: { value: 0.15 }, uDark: { value: 0 }, uFlash: { value: 0 },
    uAmb: { value: new THREE.Color(0.5, 0.56, 0.66) }, uSlnkoF: { value: new THREE.Color(1, 0.95, 0.85) }, uZore: { value: new THREE.Color(0, 0, 0) },
    uFrSmer: { value: new THREE.Vector2(-1, 0) }, uFrD: { value: 2000 }, uFrStr: { value: 0 }, uFrH: { value: 800 }, uFrFlash: { value: 0 },
  };
  oblaky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.ShaderMaterial({
      vertexShader: OBLAKY_VS, fragmentShader: OBLAKY_FS, uniforms: uObl,
      transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    }));
  oblaky.frustumCulled = false; oblaky.renderOrder = 3;

  // hviezdy: cela gula (otaca sa) + zhustenie slabych v pase Mliecnej drahy
  const N = 3400, NM = 2200, poz = new Float32Array((N + NM) * 3), vel = new Float32Array(N + NM), faza = new Float32Array(N + NM);
  const os = new THREE.Vector3(0.45, 0.35, 0.82).normalize(), v = new THREE.Vector3();
  for (let i = 0; i < N + NM; i++) {
    v.randomDirection();
    if (i >= N) v.addScaledVector(os, -v.dot(os) + (Math.random() - Math.random()) * 0.16).normalize();
    poz.set([v.x * 6500, v.y * 6500, v.z * 6500], i * 3);
    vel[i] = i < N ? 1.4 + Math.pow(Math.random(), 4) * 3.2 : 1.1 + Math.random() * 0.6;
    faza[i] = Math.random();
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(poz, 3));
  hg.setAttribute('aVel', new THREE.BufferAttribute(vel, 1));
  hg.setAttribute('aFaza', new THREE.BufferAttribute(faza, 1));
  uHv = { uCas: { value: 0 }, uAlfa: { value: 0 }, uTma: { value: 0 } };
  hviezdy = new THREE.Points(hg, new THREE.ShaderMaterial({
    vertexShader: HVIEZDY_VS, fragmentShader: HVIEZDY_FS, uniforms: uHv,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  hviezdy.frustumCulled = false; hviezdy.renderOrder = 1;

  // vecernica / zornicka
  uVen = { uAlfa: { value: 0 }, uVel: { value: OBLOHA.vecernica.velkost } };
  venusa = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]), new THREE.ShaderMaterial({
    vertexShader: VENUSA_VS, fragmentShader: VENUSA_FS, uniforms: uVen,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  venusa.frustumCulled = false; venusa.renderOrder = 1;

  // tien Zeme, Venusin pas, ziara Mliecnej drahy
  uNebo = {
    uProti: { value: new THREE.Vector2(1, 0) }, uPas: { value: 0 }, uTienH: { value: 0.05 }, uMl: { value: 0 },
    uTienF: { value: new THREE.Color() }, uRuzF: { value: new THREE.Color() }, uRot: { value: new THREE.Matrix3() },
    uZen: { value: new THREE.Color() }, uObz: { value: new THREE.Color() }, uZiara: { value: new THREE.Color() },
  };
  nebo = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.53), new THREE.ShaderMaterial({
    vertexShader: NEBO_VS, fragmentShader: NEBO_FS, uniforms: uNebo,
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  nebo.frustumCulled = false; nebo.renderOrder = 0;

  // mesiac (plocha otocena ku kamere)
  uMes = { uAlfa: { value: 0 }, uFaza: { value: 0.5 }, uSvit: { value: 1 }, uZar: { value: 1 }, uTon: { value: new THREE.Color() } };
  mesiac = new THREE.Mesh(new THREE.PlaneGeometry(1700, 1700), new THREE.ShaderMaterial({
    vertexShader: MESIAC_VS, fragmentShader: MESIAC_FS, uniforms: uMes,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  mesiac.frustumCulled = false; mesiac.renderOrder = 2;

  // dazd
  const KAP = 3200, dp = new Float32Array(KAP * 6), dk = new Float32Array(KAP * 2), dn = new Float32Array(KAP * 2);
  for (let i = 0; i < KAP; i++) {
    const x = Math.random(), y = Math.random(), z = Math.random(), nh = Math.random();
    dp.set([x, y, z, x, y, z], i * 6);
    dk[i * 2] = 0; dk[i * 2 + 1] = 1; dn[i * 2] = dn[i * 2 + 1] = nh;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  dg.setAttribute('aKraj', new THREE.BufferAttribute(dk, 1));
  dg.setAttribute('aNah', new THREE.BufferAttribute(dn, 1));
  uDz = {
    uStred: { value: new THREE.Vector3() }, uCas: { value: 0 }, uSila: { value: 0 }, uAlfa: { value: 0.3 },
    uVietor: { value: new THREE.Vector2(1, 0.3) }, uFarba: { value: new THREE.Color(0.55, 0.6, 0.68) },
  };
  dazdLinie = new THREE.LineSegments(dg, new THREE.ShaderMaterial({
    vertexShader: DAZD_VS, fragmentShader: DAZD_FS, uniforms: uDz,
    transparent: true, depthWrite: false, fog: false,
  }));
  dazdLinie.frustumCulled = false; dazdLinie.renderOrder = 4; dazdLinie.visible = false;

  scena.add(oblaky, nebo, hviezdy, venusa, mesiac, dazdLinie);
}

// ---------- farby (kluce pre denny cyklus) ----------
const H_DEN = C(0x9fd6ea), H_SUM = C(0xf0a070), H_NOC = C(0x070c18);
const SED_DEN = C(0x8a9299), SED_BURKA = C(0x4a5058), SED_NOC = C(0x06080b);
const SL_DEN = C(0xffe6c0), SL_NIZKE = C(0xff8a40), SL_SEDE = C(0xb8c4d0), SL_MESIAC = C(0x8fa8e0);
const HS_DEN = C(0xa8d8ff), HS_NOC = C(0x1b2a55), HS_SUM = C(0xffb08a), HS_SEDA = C(0x9aa4ae);
const HZ_DEN = C(0xc9a86a), HZ_NOC = C(0x0c0e14);
// nocne farby pre nov (tma) a spln (modrasta noc); medzi nimi sa miesa podla svitu mesiaca
const H_NOV = C(0x010204), H_SPLN = C(0x0a1428);
const HS_NOV = C(0x16203c), HS_SPLN = C(0x4a68a8), HS_JAS = C(0x7a8cb4);
const HZ_NOV = C(0x07080c), HZ_SPLN = C(0x1a1e2a);
const NOC_H = new THREE.Color(), NOC_HS = new THREE.Color(), NOC_HZ = new THREE.Color();
const AMB_DEN = new THREE.Color(0.5, 0.56, 0.66), AMB_NOC = new THREE.Color(0.012, 0.02, 0.045), AMB_SUM = new THREE.Color(0.55, 0.3, 0.28);
const ZEN_DEN = new THREE.Color(0.16, 0.38, 0.72), ZEN_NOC = new THREE.Color(0.004, 0.008, 0.025), ZEN_SUM = new THREE.Color(0.25, 0.22, 0.42), ZEN_SEDA = new THREE.Color(0.28, 0.31, 0.35);
const OB_DEN = new THREE.Color(0.62, 0.78, 0.9), OB_NOC = new THREE.Color(0.01, 0.015, 0.035), OB_SUM = new THREE.Color(0.9, 0.5, 0.35), OB_SEDA = new THREE.Color(0.4, 0.43, 0.47);
const SLF = new THREE.Color(), AMB = new THREE.Color(), HS_SEDA_K = new THREE.Color(), OB_SEDA_K = new THREE.Color(), ZEN_SEDA_K = new THREE.Color();
// najtmavsia noc: tolko svetla, aby hrac bez fakle videl zem, stromy a nepriatelov par metrov pred sebou
const ZAKLAD_NOCI = 2.2, HS_ZAKLAD = new THREE.Color(0.24, 0.34, 0.54);
let expo = -1, expoSnap = false;      // expozicia (oko) dobieha cieľ pomaly

// ---------- hlavna aktualizacia ----------
export function aktualizujPocasie(dt, cas, stred) {
  dt = Math.min(dt, 0.25);
  const g = G;

  // --- cas ---
  const { den, hodina, hh } = hodinaZCasu(cas);
  const K = krivky(hodina);                                    // kluce svetla podla hodiny (obsah/den_noc.js)
  const den2 = K.d, noc = K.nk;                                // den2: denna jasnost, noc: vaha nocnych hodnot (0..1, plynule)

  // --- pocasie: striedanie useku + plynule dobiehanie cielov ---
  W.casovac -= dt;
  if (W.casovac <= 0 && !vynutena) novyStav(vyberStav(W.stav));
  const px = stred ? stred.x : g.kamera.position.x, pz = stred ? stred.z : g.kamera.position.z;
  const pf = pasmoPlynule(px, pz);
  aktualizujFront(dt, px, pz, pf);
  const ciel = CIELE[vynutena ? 3 : W.stav];
  let cielCover = Math.max(ciel.c, (0.4 + 0.6 * Math.max(bLok, preLok * 0.8)) * (preLok > 0.02 || bLok > 0.02 ? 1 : 0));
  // kym stena prechadza ponad hraca, zatiahne sa cela obloha (inak by tmava stena zmizla do jasneho neba)
  if (FRONT.aktivny && dFront < 620 && dFront > 400 - FRONT.hlbka) cielCover = Math.max(cielCover, 0.95);
  const cielDazd = Math.max(ciel.d * W.sila, bLok > 0.12 ? (0.3 + 0.7 * bLok) : 0);
  W.cover += (cielCover - W.cover) * (1 - Math.exp(-dt / (vynutena ? 18 : 8)));
  W.dazd += (cielDazd - W.dazd) * (1 - Math.exp(-dt / (vynutena ? 20 : 10)));
  W.burka += (bLok - W.burka) * (1 - Math.exp(-dt / 2.5));
  const cover = clamp01(W.cover), dazd = clamp01(W.dazd), burkaF = clamp01(W.burka);
  const burka = burkaF > 0.5;
  burkaVlny.k = burkaF;

  // --- blesk + hrom ---
  // dalekie blesky v stene frontu (este nepriel): iba osvetlia stenu, hrom prichadza neskor a tisie
  vzdBlesk += dt;
  if (FRONT.aktivny && dFront > 150 && dFront < 2400) {
    dalsiVzd -= dt;
    if (dalsiVzd <= 0) { vzdBlesk = 0; dalsiVzd = 2.5 + Math.random() * 7; vzdHromZa = 2 + dFront / 343 * 0.35 * Math.random() + Math.random() * 2; }
  }
  if (vzdHromZa >= 0) { vzdHromZa -= dt; if (vzdHromZa < 0) { hrom(0.12 + 0.25 * (1 - clamp01(dFront / 2000))); vzdHromZa = -1; } }
  if (burkaF > 0.4) {
    dalsiBlesk -= dt * burkaF;
    if (dalsiBlesk <= 0) {
      blesk = 0; dalsiBlesk = 4 + Math.random() * 12;
      hromZa = 0.2 + Math.random() * 3.5; hromBlizko = 1 - hromZa / 4;
    }
  }
  blesk += dt;
  let flash = 0;
  if (blesk < 1.5) flash = Math.max(Math.exp(-blesk * 10), blesk > 0.16 ? 0.8 * Math.exp(-(blesk - 0.16) * 8) : 0);
  if (hromZa >= 0) { hromZa -= dt; if (hromZa < 0) { hrom(hromBlizko); hromZa = -1; } }

  // --- slnko / mesiac ---
  const a = (hodina - 6) / 24 * Math.PI * 2;
  SUN.set(Math.cos(a), Math.sin(a), 0.3).normalize();          // vychod = +X, zapad = -X
  // mesiac: uhol od slnka podla fazy (medzi noc a dalsou plynule, aby cez den neposkocil)
  const cn = (hh - 24) / 24, n0 = Math.floor(cn), o0 = ODSTUP_MESIACA[fazaNoci(n0)], o1 = ODSTUP_MESIACA[fazaNoci(n0 + 1)];
  const am = a - (o0 + ((o1 - o0 + 360) % 360) * (cn - n0)) * Math.PI / 180;
  MESIAC.set(Math.cos(am), Math.sin(am), 0.3).normalize();
  const mesHore = sm(-0.02, 0.18, MESIAC.y);                   // pod obzorom nesvieti
  const e = SUN.y;
  const twi = Math.exp(-Math.pow(e / 0.17, 2)) * (1 - cover * 0.6);   // len pre fyzikalnu oblohu (Sky)
  const svetlo = sm(0.0, 0.3, e) * (1 - 0.7 * cover);

  // --- mesiac: faza a kolko jeho svetla prejde cez oblaky ---
  fazaIdx = fazaPre(cas);
  const svit = svitMesiaca();
  const oblacnost = sm(0.2, 0.95, cover);                       // jasno 0 .. zatiahnute 1
  const mm = svit * mesHore * (1 - 0.85 * oblacnost) * (1 - 0.6 * burkaF);   // "mesacne svetlo na zemi" 0..1
  const zatah = Math.max(oblacnost * 0.7, burkaF);              // oblaky pohltia aj zvysok svetla hviezd
  const jas = 0.25 + 0.75 * clamp01(nastavenia.jasNoci ?? 0);   // 0.25 = aj pri nove vidno zem pod nohami (slepe hranie 23. 12.)                 // posuvnik "Jas noci"
  tma = noc * clamp01(1 - 0.55 * mm + 0.1 * zatah);

  // --- obloha (Sky) ---
  const u = g.obloha.material.uniforms;
  u.sunPosition.value.copy(SUN);
  u.turbidity.value = 1.0 + twi * 4.5 + cover * 2;
  u.rayleigh.value = 0.7 + twi * 1.8;
  u.mieCoefficient.value = 0.002 + twi * 0.008;
  g.obloha.position.copy(g.kamera.position);
  u.uJas.value = lerp(1, 0.16 + 0.5 * mm + jas, noc);                // viditelna obloha
  const envJas = lerp(1, (lerp(0.07, 0.62, mm ** 0.75) * (1 - 0.4 * zatah) + 0.75 * jas), noc);   // svetlo z oblohy na zem

  // --- hlavne svetlo: slnko, v noci mesiac ---
  // slnko aj mesiac sa prelinaju cez intenzitu (K.sk / K.mk su ~0 uz pred prepnutim), smer sa prepne az pri ~0 svetle => ziadny skok tienov
  let farbaSvetla, intenzita, smer;
  if (e > -0.1) {
    smer = SUN; intenzita = 3.2 * K.sk * (1 - 0.78 * cover);
    SLF.setRGB(...K.sun).lerp(SL_SEDE, cover * 0.6);
    farbaSvetla = SLF;
  } else {
    smer = SMER.set(0.2, 1, 0.3).normalize().lerp(MESIAC, mesHore).normalize(); intenzita = (lerp(0.015, 0.55, mm) + 0.25 * jas) * K.mk;
    farbaSvetla = SL_MESIAC;
  }
  SLNKO.copy(smer); if (SLNKO.y < 0.1) { SLNKO.y = 0.1; SLNKO.normalize(); }
  g.slnko.color.copy(farbaSvetla);
  g.slnko.intensity = intenzita;

  const hs = g.hemi;
  hs.color.setRGB(...K.hemi).lerp(HS_SEDA_K.copy(HS_SEDA).multiplyScalar(0.25 + 0.75 * den2), cover * 0.7);
  hs.groundColor.setRGB(...K.gnd);
  // v noci (noc -> 1) prejdu farby aj sila na nocne hodnoty podla mesiaca; cez den sa nic nemeni
  NOC_HS.copy(HS_NOV).lerp(HS_SPLN, mm).lerp(HS_JAS, jas);
  NOC_HZ.copy(HZ_NOV).lerp(HZ_SPLN, mm).lerp(HS_JAS, jas * 0.5);
  NOC_HS.lerp(HS_ZAKLAD, 1 - mm); NOC_HZ.lerp(HS_ZAKLAD, 0.5 * (1 - mm));
  hs.color.lerp(NOC_HS, noc); hs.groundColor.lerp(NOC_HZ, noc);
  const hemiNoc = Math.max(0, lerp(0.05, 0.3, mm) * (1 - 0.5 * zatah) + 0.55 * jas - ZAKLAD_NOCI) + ZAKLAD_NOCI * lerp(2.5, 1.7, mm);   // zaklad svieti vzdy, aj bez mesiaca a pod mrakmi
  hs.intensity = lerp(K.hi * (1 - 0.2 * cover), hemiNoc, noc) + flash * 2.5;
  // oko sa prispôsobuje pomaly (tau ~3 s), blesk je okamzity
  const expoCiel = lerp(K.ex, 0.72 * (1 + 0.5 * jas), noc);
  expo = expoSnap || expo < 0 ? expoCiel : expo + (expoCiel - expo) * (1 - Math.exp(-dt / 3)); expoSnap = false;
  g.renderer.toneMappingExposure = expo * (1 + flash * 0.35);

  // --- hmla (farba sa meni na mieste; main.js ju kopiruje do scena.fog) ---
  const mokro = clamp01(Math.max(dazd * 0.7, burkaF, cover * 0.3));
  t1.setRGB(...K.fog);
  t2.copy(SED_BURKA).lerp(SED_DEN, 1 - burkaF * 0.6).multiplyScalar(0.15 + 0.85 * den2);
  t2.lerp(SED_NOC, noc * 0.6);
  FARBA_HMLY.copy(t1).lerp(t2, clamp01(cover * 0.85));
  NOC_H.copy(H_NOV).lerp(H_SPLN, mm).lerp(HS_JAS, jas * 0.12);   // nocna hmla: za novu takmer cierna
  FARBA_HMLY.lerp(NOC_H, noc);
  FARBA_HMLY.r += flash * 0.25; FARBA_HMLY.g += flash * 0.25; FARBA_HMLY.b += flash * 0.3;
  MLHA.near = 220 * (1 - 0.65 * mokro);
  MLHA.far = 1300 * (1 - 0.55 * mokro) * (1 - 0.2 * noc);
  const hustaTma = tma * (1 - 0.7 * jas);                       // cim tmavsie, tym blizsie sa dialka straca v tme
  MLHA.near *= 1 - 0.8 * hustaTma; MLHA.far *= 1 - 0.4 * hustaTma;
  // atmosfera podla pasma (plynule): 2 zelenkava hustejsia hmla, 3 oranzovy opar, 4 sivsie, 5 hustá biela hmla
  if (stred) {
    const pf = pasmoPlynule(stred.x, stred.z), w = i => Math.max(0, 1 - Math.abs(pf - i));   // vaha pasma i (1..5)
    const svetlo = lerp(0.35 + 0.65 * den2, 0.01 + 0.07 * mm, noc);   // v noci nech tinty nesvietia
    FARBA_HMLY.lerp(PAS_T2.set(0.42, 0.62, 0.38).multiplyScalar(svetlo), 0.45 * w(2));
    FARBA_HMLY.lerp(PAS_T3.set(1.0, 0.62, 0.38).multiplyScalar(svetlo), 0.35 * w(3));
    FARBA_HMLY.lerp(PAS_T4.set(0.52, 0.56, 0.62).multiplyScalar(svetlo), 0.5 * w(4));
    FARBA_HMLY.lerp(PAS_T5.set(0.9, 0.93, 0.96).multiplyScalar(lerp(0.25 + 0.75 * den2, 0.015 + 0.09 * mm, noc)), 0.75 * w(5));
    const hustota = 1 + 0.55 * w(2) + 0.25 * w(3) + 0.35 * w(4) + 1.6 * w(5);   // vacsie = hustejsia hmla
    MLHA.near /= hustota; MLHA.far /= hustota;
    pasmoVietor = 0.18 * w(4) + 0.08 * w(3);
    pasmoPopol = w(3);
  }
  POD_VODOU.set(0x0d5468).multiplyScalar(lerp(0.1 + 0.9 * clamp01(den2 * (1 - 0.35 * cover)), 0.012 + 0.06 * mm + 0.08 * jas, noc));

  // --- voda: farby oblohy pre odraz, farba slnka, celkove svetlo ---
  const vu = VODA.u;
  if (vu) {
    vu.uObzor.value.setRGB(...K.obz).lerp(OB_SEDA_K.copy(OB_SEDA).multiplyScalar(0.3 + 0.7 * den2), cover * 0.75).multiplyScalar(1 + flash);
    vu.uZenit.value.setRGB(...K.zen).lerp(ZEN_SEDA_K.copy(ZEN_SEDA).multiplyScalar(0.2 + 0.8 * den2), cover * 0.8).multiplyScalar(1 + flash);
    const k = e > -0.1 ? intenzita / 3.2 : intenzita / 3.2 * 0.5 * (0.25 + 0.75 * mm);   // mesacna cesticka na vode len ked mesiac svieti
    // odraz oblohy na vode: za novu skoro cierny
    const obl = lerp(1, 0.75 + 0.8 * mm + 2.5 * jas, noc);
    vu.uObzor.value.multiplyScalar(obl); vu.uZenit.value.multiplyScalar(obl);
    vu.uSlnkoFarba.value.copy(farbaSvetla).multiplyScalar(k);
    vu.uSvetlo.value = lerp(lerp(0.07, 1, den2 * (1 - 0.45 * cover)), 0.045 + 0.03 * mm + 0.09 * jas, noc) + flash * 0.5;
  }

  // --- oblaky ---
  vietorOff.x += dt * 0.004 * (1 + 2 * burkaF); vietorOff.y += dt * 0.0016;
  oblaky.position.copy(g.kamera.position);
  uObl.uOff.value.copy(vietorOff);
  uObl.uSlnkoXZ.value.set(SUN.x, SUN.z).normalize();
  uObl.uCover.value = cover;
  uObl.uDark.value = clamp01(dazd * 0.6 + burkaF * 0.5 + cover * 0.25);
  uObl.uFlash.value = flash;
  {
    const viditelna = FRONT.aktivny && dFront > 20 ? sm(0, 20, FRONT.vek) * sm(20, 520, dFront) * (0.65 + 0.35 * clamp01(frZona + 0.15)) : 0;
    uObl.uFrStr.value = viditelna;
    if (viditelna > 0) {
      uObl.uFrSmer.value.set(-FRONT.nx, -FRONT.nz);                  // front prichadza z opacnej strany, nez sa pohybuje
      uObl.uFrD.value = Math.max(dFront, 60);
      uObl.uFrH.value = 800 * (0.6 + 0.4 * FRONT.sila);
      uObl.uFrFlash.value = (vzdBlesk < 1.2 ? Math.max(Math.exp(-vzdBlesk * 8), vzdBlesk > 0.18 ? 0.7 * Math.exp(-(vzdBlesk - 0.18) * 7) : 0) : 0) * 0.55;
    }
  }
  AMB.setRGB(...K.amb).multiplyScalar(1 - 0.5 * Math.max(dazd, burkaF));
  AMB.multiplyScalar(lerp(1, 0.1 + 0.9 * mm + 1.5 * jas, noc));   // oblaky v noci: bez mesiaca takmer neviditelne
  uObl.uAmb.value.copy(AMB);
  uObl.uSlnkoF.value.setRGB(...K.sun).multiplyScalar(0.9 * K.sk * (1 - cover * 0.6));

  const Z = OBLOHA.zore, zSila = Z.sila * sm(0.22, 0.03, e) * sm(-0.25, -0.09, e) * (1 - 0.7 * sm(0.6, 1, cover)), zk = sm(0.02, -0.13, e);
  uObl.uZore.value.setRGB(lerp(Z.oranz[0], Z.ruz[0], zk), lerp(Z.oranz[1], Z.ruz[1], zk), lerp(Z.oranz[2], Z.ruz[2], zk)).multiplyScalar(zSila);

  // --- hviezdy, nebo a mesiac (nasleduju kameru) ---
  const kp = g.kamera.position;
  const OH = OBLOHA.hviezdy, tmaOblohy = clamp01((e - OH.od) / (OH.po - OH.od)) * (1 - 0.3 * mm);   // mesiac prezari slabe hviezdy
  const hviezdAlfa = 1 - cover * 0.92;
  hviezdy.visible = tmaOblohy > 0.01;
  hviezdy.position.copy(kp);
  hviezdy.rotation.set(0.6, hodina / 24 * Math.PI * 2, 0);   // pomaly otoc oblohy
  uHv.uAlfa.value = hviezdAlfa; uHv.uCas.value = cas; uHv.uTma.value = tmaOblohy;

  // vecernica (po zapade na zapade) / zornicka (pred vychodom na vychode)
  const av = a + (hodina > 12 ? -1 : 1) * OBLOHA.vecernica.odstup * Math.PI / 180;
  VEN.set(Math.cos(av), Math.sin(av), 0.3).normalize();
  uVen.uAlfa.value = sm(0.02, -0.08, e) * (1 - cover * 0.9) * sm(0.0, 0.07, VEN.y);
  venusa.visible = uVen.uAlfa.value > 0.01;
  venusa.position.copy(kp).addScaledVector(VEN, 6500);

  // tien Zeme + Venusin pas (tesne po zapade / pred vychodom) a Mliecna draha (tmava noc)
  const P = OBLOHA.pas;
  uNebo.uPas.value = P.sila * sm(0.05, -0.04, e) * sm(-0.29, -0.14, e) * (1 - cover * 0.85);
  uNebo.uMl.value = OBLOHA.mliecnaDraha * sm(0.7, 1, tmaOblohy) * (1 - cover) * (1 - 0.8 * mm);
  const Su = OBLOHA.sumrak, sumrak = Su.sila * sm(0.03, -0.1, e) * sm(-0.42, -0.14, e) * (1 - cover * 0.8);
  uNebo.uZen.value.setRGB(...K.zen).multiplyScalar(sumrak);
  uNebo.uObz.value.setRGB(...K.obz).multiplyScalar(sumrak * 0.7);
  uNebo.uZiara.value.setRGB(...Su.ziara).multiplyScalar(sm(0.02, -0.07, e) * sm(-0.32, -0.1, e) * (1 - cover * 0.8) * 0.5);
  nebo.visible = sm(0.03, -0.1, e) > 0.001 || uNebo.uPas.value > 0.001 || uNebo.uMl.value > 0.0001;
  if (nebo.visible) {
    nebo.position.copy(kp);
    uNebo.uProti.value.set(-SUN.x, -SUN.z).normalize();
    uNebo.uTienH.value = 0.025 + 0.5 * Math.max(0, Math.min(0.26, -e));
    uNebo.uTienF.value.setRGB(...P.tien).multiplyScalar(lerp(0.45, 1, sm(-0.26, -0.05, e)));
    uNebo.uRuzF.value.setRGB(...P.ruz).multiplyScalar(lerp(0.35, 1, sm(-0.24, -0.05, e)));
    uNebo.uRot.value.setFromMatrix4(ROT.makeRotationFromEuler(hviezdy.rotation)).transpose();
  }

  // mesiac: cez den bledy bez ziary, osvetlena strana otocena k slnku, pri obzore teplejsi
  const tmave = sm(0.12, -0.12, e);
  const mesAlfa = lerp(0.6, 1, tmave) * (1 - cover * 0.92) * sm(0.03, 0.14, svit);
  uMes.uFaza.value = fazaMesiaca(); uMes.uSvit.value = svit;
  mesiac.visible = mesAlfa > 0.01 && MESIAC.y > -0.05;
  if (mesiac.visible) {
    mesiac.position.copy(kp).addScaledVector(MESIAC, 6000);
    BZ.copy(MESIAC).negate();
    BX.copy(SUN).addScaledVector(MESIAC, -SUN.dot(MESIAC));
    if (BX.length() < 0.25) BX.crossVectors(MESIAC, HORE);
    else if (fazaIdx > 4) BX.negate();                        // ubudajuci: shader svieti zlava
    BX.normalize(); BY.crossVectors(BZ, BX);
    mesiac.quaternion.setFromRotationMatrix(ROT.makeBasis(BX, BY, BZ));
    uMes.uAlfa.value = mesAlfa; uMes.uZar.value = tmave;
    const vys = sm(0.0, 0.3, MESIAC.y);
    uMes.uTon.value.setRGB(1.0, lerp(0.7, 0.97, vys), lerp(0.42, 0.88, vys));
  }

  // --- dazd ---
  const podHladinou = g.kamera.position.y < -0.2;
  dazdLinie.visible = dazd > 0.02 && !podHladinou;
  if (dazdLinie.visible) {
    dazdLinie.position.set(0, 0, 0);
    uDz.uStred.value.copy(kp);
    uDz.uCas.value = cas;
    uDz.uSila.value = dazd;
    uDz.uAlfa.value = 0.22 + 0.18 * burkaF;
    const vs = 0.4 + 0.6 * burkaF;
    uDz.uVietor.value.set(-Math.sin(vietor.smer) * vs * 4, -Math.cos(vietor.smer) * vs * 4);
    uDz.uFarba.value.set(0.55, 0.6, 0.68).multiplyScalar(0.12 + 0.88 * clamp01(den2 + 0.2) + flash);
  }

  // --- zvuky ---
  const pod = stred ? stred.y < -0.3 : false;
  zvukDazd(dazd, pod);
  zvukNoc(noc * (1 - dazd), pod);
  // noc: farebne ladenie obrazu, svietiaci plankton + meduzy, svetlusky
  uNoc.value = noc; uKaust.value = 0.06 + 0.94 * svetlo; uMokraZem.value = clamp01(uMokraZem.value + (dazd > 0.05 ? dazd / 12 : -1 / 80) * Math.min(dt, 1));   // zmokne za ~15 s, schne ~80 s
  if (g.uNocGrad) g.uNocGrad.value = noc * (1 - flash);
  aktualizujNoc(cas, noc, dazd, stred);

  // --- vietor pre hru (0..1) ---
  const zaklad = 0.28 + 0.14 * Math.sin(cas / 53) + 0.1 * Math.sin(cas / 17.3 + 1);
  const vietorSila = clamp01(zaklad + cover * 0.2 + dazd * 0.15 + burkaF * 0.35);
  aktualizujVietor(dt, cas, pf, vietorSila);

  // --- prostredie (odrazy PBR): cez den/noc zriedka (vykon), v sumraku a usvite cca kazdych 7 hernych minut (~14 s) ---
  const rychle = (hodina > 4.5 && hodina < 8) || (hodina > 16.5 && hodina < 20.5);
  let dh = Math.abs(hodina - hodinaEnv); if (dh > 12) dh = 24 - dh;
  if (dh > (rychle ? 0.12 : 0.35) || Math.abs(envJas - envJasPosledny) > 0.012 + 0.12 * envJasPosledny) {
    hodinaEnv = hodina; envJasPosledny = envJas;
    const vidJas = u.uJas.value;
    u.uJas.value = envJas; g.obnovProstredie(); u.uJas.value = vidJas;
  }

  return { hodina, den, svetlo, dazd, burka, vietorSila };
}

// text pre HUD: "Den 2 · 14:20"
export function casText(p) {
  const h = Math.floor(p.hodina), m = Math.floor((p.hodina - h) * 60);
  return `Deň ${p.den} · ${h}:${String(m).padStart(2, '0')}`;
}

// ladenie (konzola hra.cas()): aktualne hodnoty kriviek a pomocnik na expoziciu
export function stavDna(cas) {
  const { hodina, den } = hodinaZCasu(cas), K = krivky(hodina), r = a => a.map(x => +x.toFixed(3));
  return { den, hodina: +hodina.toFixed(2), nk: +K.nk.toFixed(3), d: +K.d.toFixed(3), sk: +K.sk.toFixed(3), mk: +K.mk.toFixed(3), hi: +K.hi.toFixed(3), ex: +K.ex.toFixed(3),
    expozicia: +G.renderer.toneMappingExposure.toFixed(3), slnko: +G.slnko.intensity.toFixed(3), hemi: +G.hemi.intensity.toFixed(3), sun: r(K.sun), hemiF: r(K.hemi), fog: r(K.fog), obz: r(K.obz), zen: r(K.zen) };
}
export const snapExpozicia = () => { expoSnap = true; hodinaEnv = -99; };
