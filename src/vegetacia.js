// Vegetacia: modely rastlin su v svet/modely.js, tu je rozmiestnenie podla biomu ostrova, vykreslenie ako InstancedMesh
// (tisice kusov = 1 kreslenie), "uzly" (rastliny s hitboxom a zivotmi), zber plodov a dorastanie (ekosystem).
//
// Kazda rastlina je uzol a da sa:
//  (a) ZBIERAT na E bez znicenia (najdiZber): plody zmiznu a po case dorastu (stavRastlin / nacitajStavRastlin ukladaju cakanie),
//  (b) NICIT udieranim (poskod): po zniceni padne vynos zo ZDROJE[typ].vynos.
// Trava nie je uzol: na E sa trha po 3 m polickach s cooldownom.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { ZDROJE, hodVynos } from './obsah/zdroje.js';
import { DRUHY, M } from './svet/modely.js';
import { BUNKA, klucOstrova } from './svet.js';
import * as POMOC from './ostrovy/pomoc.js';
import { VIETOR_UTESOV } from './ostrovceky_utesy.js';
import { BEZ_OPTIM } from './vykon.js';

const perlin = new ImprovedNoise();
const V3 = THREE.Vector3;
const NULA = new THREE.Matrix4().makeScale(0, 0, 0);
const BUNKA_TRAVY = 3;                 // velkost policka na trhanie travy (m)

// ---------- pravidla rozmiestnenia druhov (druh = typ uzla = kluc v ZDROJE) ----------
// ymin/ymax: vyska terenu, sklon: max sklon, odstup: min vzdialenost od ostatnych (m), m: rozsah mierky,
// rK: polomer hitboxu (0 = da sa prejst), rZ: dosah zasahu/zberu, odtien: nahodne zafarbenie, naklon, dy: posun do zeme
const PRAVIDLA = {
  pahyl:    { ymin: 0.7, sklon: 1.8, odstup: 3, m: [0.7, 1.35], rK: 0.34, rZ: 0.6, odtien: 0.1, naklon: 0.14, dy: -0.15 },
  palma:    { ymin: 0.8, ymax: 10, sklon: 0.9, odstup: 3.2, m: [0.65, 1.45], rK: 0.32, rZ: 0.5, odtien: 0.12, naklon: 0.05, dy: -0.1 },
  mangrova: { ymin: -0.9, ymax: 1.1, sklon: 1.2, odstup: 3.6, m: [0.8, 1.2], rK: 0.45, rZ: 0.9, odtien: 0.1, naklon: 0.02, dy: -0.15 },
  strom:    { ymin: 2.5, sklon: 1.3, odstup: 4, m: [0.8, 1.3], rK: 0.38, rZ: 0.6, odtien: 0.15, naklon: 0.06, dy: -0.2 },
  mango:    { ymin: 1.5, ymax: 9, sklon: 1.0, odstup: 4.5, m: [0.8, 1.2], rK: 0.35, rZ: 0.7, odtien: 0.12, naklon: 0.04, dy: -0.15 },
  akacia:   { ymin: 1.2, ymax: 9, sklon: 0.8, odstup: 6, m: [0.8, 1.3], rK: 0.3, rZ: 0.7, odtien: 0.12, naklon: 0.06, dy: -0.15 },
  bambus:   { ymin: 1.0, ymax: 9, sklon: 1.2, odstup: 1.8, m: [0.8, 1.3], rK: 0.3, rZ: 0.7, odtien: 0.1, naklon: 0.04, dy: -0.1 },
  banan:    { ymin: 1.5, ymax: 9, sklon: 1.2, odstup: 2.4, m: [0.8, 1.25], rK: 0, rZ: 0.9, odtien: 0.1, naklon: 0.08, dy: -0.1 },
  bobule:   { ymin: 1.3, sklon: 1.5, odstup: 1.4, m: [0.8, 1.2], rK: 0, rZ: 0.9, odtien: 0.12, naklon: 0.1, dy: -0.1 },
  ker:      { ymin: 1.6, sklon: 1.5, odstup: 1.2, m: [0.8, 1.4], rK: 0, rZ: 0.9, odtien: 0.12, naklon: 0.1, dy: -0.1 },
  ibistek:  { ymin: 1.6, sklon: 1.5, odstup: 1.2, m: [0.8, 1.3], rK: 0, rZ: 0.9, odtien: 0.08, naklon: 0.1, dy: -0.1 },
  ananas:   { ymin: 1.3, ymax: 6, sklon: 1.0, odstup: 1.2, m: [0.9, 1.3], rK: 0, rZ: 0.6, odtien: 0.08, naklon: 0.05, dy: -0.02 },
  aloe:     { ymin: 1.0, ymax: 7, sklon: 1.3, odstup: 1.0, m: [0.8, 1.4], rK: 0, rZ: 0.6, odtien: 0.08, naklon: 0.05, dy: -0.02 },
  taro:     { ymin: 0.1, ymax: 3, sklon: 1.0, odstup: 1.4, m: [0.9, 1.3], rK: 0, rZ: 0.7, odtien: 0.1, naklon: 0.05, dy: -0.03 },
  trstina:  { ymin: 0.15, ymax: 2.2, sklon: 1.2, odstup: 1.0, m: [0.9, 1.4], rK: 0, rZ: 0.7, odtien: 0.1, naklon: 0.08, dy: -0.05 },
  papradie: { ymin: 1.8, sklon: 1.5, odstup: 0, m: [0.7, 1.4], rK: 0, rZ: 0.7, odtien: 0.15, naklon: 0.1, dy: 0 },
  huba:     { ymin: 2.0, sklon: 1.2, odstup: 0, m: [0.8, 1.4], rK: 0, rZ: 0.5, odtien: 0.1, naklon: 0.1, dy: 0 },
  kvet:     { ymin: 1.7, sklon: 1.0, odstup: 0, m: [0.8, 1.4], rK: 0, rZ: 0.6, odtien: 0.05, naklon: 0.1, dy: 0 },
  // dekoracie bez zberu (nie su v ZDROJE): uzol = null
  monstera: { ymin: 1.5, ymax: 8, sklon: 0.9, odstup: 0, m: [0.9, 1.3], rK: 0, rZ: 0, odtien: 0.1, naklon: 0.1, dy: -0.05 },
  hibiskus: { ymin: 1.5, ymax: 9, sklon: 1.1, odstup: 1.6, m: [0.8, 1.25], rK: 0, rZ: 0, odtien: 0.06, naklon: 0.08, dy: -0.05 },
  spiral:   { ymin: 2.0, sklon: 1.2, odstup: 1.2, m: [0.8, 1.3], rK: 0, rZ: 0, odtien: 0.1, naklon: 0.1, dy: 0 },
  svetlonos: { ymin: 1.5, sklon: 1.2, odstup: 1.6, m: [0.8, 1.3], rK: 0, rZ: 0, odtien: 0.08, naklon: 0.08, dy: -0.05 },
  // suroviny rucnych ostrovov
  hlina:    { ymin: 0.6, ymax: 12, sklon: 0.6, odstup: 4, m: [0.9, 1.5], rK: 0, rZ: 1.2, odtien: 0.08, naklon: 0.05, dy: -0.05 },
  sira:     { ymin: 0.5, sklon: 1.4, odstup: 3, m: [0.8, 1.4], rK: 0.6, rZ: 0.6, odtien: 0.06, naklon: 0.2, dy: -0.1 },
  zelezna_ruda: { ymin: -0.45, ymax: 0.9, sklon: 1.0, odstup: 5, m: [0.85, 1.2], rK: 0.55, rZ: 0.7, odtien: 0.08, naklon: 0.1, dy: -0.06 },
  gumovnik: { ymin: 1.5, sklon: 1.0, odstup: 6, m: [0.85, 1.25], rK: 0.5, rZ: 0.7, odtien: 0.1, naklon: 0.03, dy: -0.2 },
};
const PORADIE = ['zelezna_ruda', 'gumovnik', 'palma', 'mangrova', 'strom', 'pahyl', 'mango', 'akacia', 'bambus', 'balvan', 'obsidian', 'banan', 'bobule', 'ker', 'ibistek', 'ananas',
  'aloe', 'taro', 'trstina', 'hlina', 'sira', 'papradie', 'huba', 'kvet', 'monstera', 'hibiskus', 'spiral', 'svetlonos', 'trava', 'kamienky'];

// hustota = pokusov na 100 m2 ostrova (k = nasobok poctu pokusov pre biomy, kde je sucho malo)
const HUSTOTY = {
  palmovy:  { palma: 0.9, strom: 0.08, ker: 0.5, ibistek: 0.25, papradie: 0.2, trava: 22, kvet: 0.6, balvan: 0.12, kamienky: 0.4, aloe: 0.15, bobule: 0.12, banan: 0.08, trstina: 0.2, taro: 0.1, monstera: 0.2, hibiskus: 0.2, spiral: 0.05 },
  dzungla:  { palma: 0.3, strom: 0.9, mango: 0.12, banan: 0.5, ker: 0.6, ibistek: 0.15, bobule: 0.35, papradie: 1.6, trava: 14, kvet: 0.4, huba: 0.6, taro: 0.3, balvan: 0.18, kamienky: 0.3, bambus: 0.1, monstera: 0.5, hibiskus: 0.25, spiral: 0.3, svetlonos: 0.12 },
  skalnaty: { palma: 0.2, strom: 0.1, ker: 0.3, aloe: 0.35, papradie: 0.1, trava: 8, kvet: 0.2, balvan: 0.7, kamienky: 1.2, bobule: 0.1, spiral: 0.05 },
  atol:     { k: 1.8, palma: 1.4, ker: 0.3, trava: 8, aloe: 0.15, kvet: 0.15, kamienky: 1, trstina: 0.2, ibistek: 0.2, hibiskus: 0.12 },
  sopecny:  { palma: 0.06, papradie: 0.15, aloe: 0.1, balvan: 0.8, obsidian: 0.22, kamienky: 1.5, trava: 1.5 },
  mangrovy: { k: 1.2, mangrova: 1.6, palma: 0.1, trstina: 0.6, taro: 0.3, papradie: 0.2, kamienky: 0.3 },
  bambusovy: { bambus: 1.0, strom: 0.15, papradie: 0.5, ker: 0.3, banan: 0.1, trava: 8, kvet: 0.2, huba: 0.15, balvan: 0.1, trstina: 0.05, kamienky: 0.2, spiral: 0.25, svetlonos: 0.1, monstera: 0.15 },
  savana:   { akacia: 0.12, strom: 0.05, mango: 0.05, ker: 0.3, bobule: 0.15, ibistek: 0.15, aloe: 0.2, ananas: 0.05, trava: 38, kvet: 1.2, hibiskus: 0.1, balvan: 0.1, kamienky: 0.4 },
  plytcina: { k: 1.6, palma: 0.5, ker: 0.2, trava: 3, kamienky: 0.6, trstina: 0.05 },
  ostrovcek: { k: 1.6, palma: 0.9, ker: 0.25, trava: 6, kvet: 0.15, kamienky: 0.6 },   // maly ostrovcek medzi rucnymi ostrovmi
  utesovy:  { k: 1.6, palma: 0.75, ker: 0.4, trava: 14, kvet: 0.35, kamienky: 0.8, balvan: 0.12, aloe: 0.1, trstina: 0.06 },   // ostrovcek pasma 4
  ovocny:   { mango: 0.6, banan: 0.7, palma: 0.3, ananas: 0.6, bobule: 0.5, ker: 0.3, ibistek: 0.2, kvet: 0.5, trava: 14, taro: 0.1, papradie: 0.2, strom: 0.1, monstera: 0.2, hibiskus: 0.3 },
};

// ---------- stav rastlin: zber a dorastanie ----------
let cas = 0;                           // herny cas (sekundy), nastavuje aktualizujUzly
const zber = new Map();                // id uzla / policka travy -> cas, kedy dorastie (uklada sa)
const cakajuce = new Map();            // id -> { koniec, isl, obnov } len pre nahrate ostrovy
const ostrovy = new Map();             // "bx,bz" -> { uzly, travaBunky, trava, kl }
const aktivne = new Set();             // uzly s animaciou (trasenie, padanie)

// ---------- vykon: vegetacia po dlazdiciach + dohlad ----------
// Kazdy druh rastliny je rozdeleny na dlazdice (InstancedMesh na dlazdicu), takze kamera kresli len dlazdice v zabere
// a drobnosti (trava, kvety) len do urcitej vzdialenosti. Velke stromy vidno az po hmlu.
const VELKE = new Set(['palma', 'strom', 'mango', 'akacia', 'gumovnik', 'bambus', 'mangrova', 'pahyl', 'balvan']);
const MALE = new Set(['trava', 'kvet', 'huba', 'kamienky', 'ananas', 'taro']);
const dlazdica = d => BEZ_OPTIM ? 1e9 : VELKE.has(d) ? 128 : MALE.has(d) ? 48 : 64;
const dohladDruhu = d => BEZ_OPTIM || VELKE.has(d) ? Infinity : MALE.has(d) ? 90 : 220;
const orezat = [];                     // { im, dohlad, kl }
let nasobokDohladu = 1, orezT = 0;
export function nastavDohladVegetacie(n) { nasobokDohladu = n; orezT = 0; }
// volat kazdy snimok (stacia kazdych 8): skryje dlazdice drobnych rastlin za dohladom
export function orezVegetaciu(x, z) {
  if (--orezT > 0) return;
  orezT = 8;
  for (const o of orezat) {
    const s = o.im.boundingSphere;
    o.im.visible = Math.hypot(s.center.x - x, s.center.z - z) - s.radius < o.dohlad * nasobokDohladu;
  }
}

export function stavRastlin() {
  const o = {};
  for (const [k, v] of zber) if (v > cas) o[k] = Math.round(v);
  return o;
}
export function nacitajStavRastlin(obj) {
  zber.clear();
  if (obj) for (const k of Object.keys(obj)) zber.set(k, Number(obj[k]));
}

const mScr = new THREE.Matrix4(), qScr = new THREE.Quaternion(), pScr = new V3(), sScr = new V3();
const zapisCast = c => {
  mScr.compose(c.poz, c.q, c.s);
  c.im.setMatrixAt(c.i, mScr);
  c.im.instanceMatrix.needsUpdate = true;
};
function skryPlod(u) {
  u.skryty = true;
  for (const c of u.casti) if (c.plod) { c.im.setMatrixAt(c.i, NULA); c.im.instanceMatrix.needsUpdate = true; }
}
function zobrazPlod(u) {
  u.skryty = false;
  if (u.zniceny) return;
  for (const c of u.casti) if (c.plod) zapisCast(c);
}

// ---------- rozmiestnenie na ostrove ----------
const WIND_ROT = Math.atan2(-VIETOR_UTESOV.z, VIETOR_UTESOV.x);      // model palmy je ohnuty smerom +x
const qVietor = new THREE.Quaternion(), osVetra = new V3(VIETOR_UTESOV.z, 0, -VIETOR_UTESOV.x).normalize();
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new V3(), p3 = new V3(), farba = new THREE.Color();

// asi 40 % ostrovov je "bujnych" - vegetacia 2.5x hustejsia (nie sopky a plytciny)
export const jeBujny = o => o.menovany ? !!o.bujny : o.biom !== 'sopecny' && o.biom !== 'plytcina' && (o.seed % 100) < 40;
export let nasobokHustoty = 1;                      // dev rezim: globalny nasobok hustoty
export function nastavHustotu(n) { nasobokHustoty = n; }

export function postavVegetaciu(o, skupina, r, h, zobrate) {
  // rucny ostrov: zony (zona(x,z,h) -> meno), hustota druhu = hustota v zone bodu; vzorkuje sa cely stvorec terenu
  const V = o.menovany ? o.vegetacia : null;
  let B = HUSTOTY[o.utes ? 'utesovy' : o.biom] || HUSTOTY.palmovy, zonaBodu = null;
  if (V) {
    B = {};
    for (const z of Object.values(V.zony)) for (const d in z) B[d] = Math.max(B[d] || 0, z[d]);
    zonaBodu = b => { if (b.zona === undefined) b.zona = V.zony[V.zona(b.x - o.x, b.z - o.z, b.y, POMOC)] || null; return b.zona; };
  }
  const kl = o.bx + ',' + o.bz;
  const bujnost = (jeBujny(o) ? 2.5 : 1) * nasobokHustoty;
  const rozsah = V ? o.ext * 0.9 : o.R * 1.25;
  const ob = V?.oblast || null;                          // rucny ostrov: [x0, x1, z0, z1] = kde sa vzorkuje (menej mora = viac rastlin na tej istej hranici poctu)
  const plocha = V ? (ob ? (ob[1] - ob[0]) * (ob[3] - ob[2]) : (2 * rozsah) * (2 * rozsah)) / 100 * bujnost : Math.PI * o.R * o.R / 100 * 1.18 * (B.k || 1) * bujnost;
  const prijmi = (druh, b) => { if (!V) return true; const z = zonaBodu(b); return !!z && !!z[druh] && r() * B[druh] < z[druh]; };
  const obsadene = new Map();          // jednoducha mriezka 2 m, aby stromy neboli v sebe
  const volne = (x, z, d) => {
    const k = Math.ceil(d / 2), gx = Math.floor(x / 2), gz = Math.floor(z / 2);
    for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) {
      const o2 = obsadene.get((gx + i) + ',' + (gz + j));
      if (o2 && Math.hypot(o2[0] - x, o2[1] - z) < d) return false;
    }
    return true;
  };
  const obsad = (x, z) => obsadene.set(Math.floor(x / 2) + ',' + Math.floor(z / 2), [x, z]);
  const bod = () => {
    const x = ob ? o.x + ob[0] + r() * (ob[1] - ob[0]) : o.x + (r() * 2 - 1) * rozsah, z = ob ? o.z + ob[2] + r() * (ob[3] - ob[2]) : o.z + (r() * 2 - 1) * rozsah;
    const vStlpe = o.utes?.stlpy.some(p => Math.hypot(x - o.x - p.x, z - o.z - p.z) < p.r * 1.35);   // nic nerastie vnutri skalneho stlpu
    return { x, z, y: vStlpe ? -99 : h(x, z) };
  };
  const sklon = b => Math.abs(h(b.x + 1, b.z) - b.y) + Math.abs(h(b.x, b.z + 1) - b.y);

  // rastlina so sirokym spodkom na svahu: posadit nizsie, aby dolna strana nevisela vo vzduchu (bez r(), aby sa nezmenilo rozmiestnenie)
  const SIROKE = { ker: 1.05, ibistek: 1.05, bobule: 0.8, hibiskus: 0.7, balvan: 1.05 };
  const zapust = (druh, x, z, y, m) => {
    const R = (SIROKE[druh] || 0) * m;
    if (!R) return 0;
    const dole = Math.min(h(x + R, z), h(x - R, z), h(x, z + R), h(x, z - R));
    return Math.min(Math.max(0, y - dole), 0.65 * m);
  };

  const davky = new Map();             // "druh:varianta" -> [{x,y,z,rot,nx,nz,mierka,odtien,uzol}]
  const pridaj = (druh, v, x, y, z, mierka, odtien, uzol, naklon = 0.1, strom = null) => {
    const D = dlazdica(druh), k = druh + ':' + v + ':' + Math.floor(x / D) + ':' + Math.floor(z / D);   // dlazdica (vykon)
    if (!davky.has(k)) davky.set(k, []);
    davky.get(k).push({ x, y, z, rot: r() * 6.28, nx: (r() - 0.5) * naklon, nz: (r() - 0.5) * naklon, mierka, odtien, uzol, strom });
  };
  const uzly = [];
  const pocty = {};
  const travaBunky = new Set();
  const uzol = (typ, x, y, z, rKolizia, rZasah) => {
    if (!ZDROJE[typ]) return null;      // dekoracia bez zberu/zivotov
    pocty[typ] = (pocty[typ] || 0) + 1;
    const id = `${kl},${typ}${pocty[typ]}`;
    const zdroj = ZDROJE[typ];
    const u = { id, kl, typ, x, y, z, rKolizia, rZasah, zivoty: zdroj.zivoty, zdroj, zber: zdroj.zber || null,
      zniceny: zobrate.has(id), skryty: false, casti: [], tras: 0, pad: -1, osX: 1, osZ: 0 };
    uzly.push(u);
    return u;
  };
  const druhBalvanu0 = o.biom === 'dzungla' ? 'kamenMach' : o.biom === 'sopecny' ? 'kamenSopka' : 'kamen';
  const druhB = b => (V?.druhBalvanu && V.druhBalvanu(b.x - o.x, b.z - o.z, POMOC)) || druhBalvanu0;     // rucny ostrov: kamen alebo kamen s machom podla miesta

  // jeden pokus o rastlinu `druh` v bode b (nahodny alebo z rucneho zhluku)
  const skus = (druh, b) => {
    if (druh === 'trava') {
      const maska = o.biom === 'savana' ? -0.7 : -0.2;
      if (b.y > (o.plazH ? Math.max(0.6, o.plazH(b.x, b.z) - 0.3) : 1.5) && (b.zhluk || perlin.noise(b.x * 0.05, b.z * 0.05, o.seed) > maska) && sklon(b) < 1.4) {
        pridaj('trava', Math.floor(r() * 2), b.x, b.y - 0.05, b.z, 0.9 + r() * 0.8, 0.25);
        travaBunky.add(Math.floor(b.x / BUNKA_TRAVY) + ',' + Math.floor(b.z / BUNKA_TRAVY));
      }
      return;
    }
    if (druh === 'kamienky') {
      if (b.y > -3) pridaj(druhB(b), 0, b.x, b.y - 0.03, b.z, 0.05 + r() * 0.1, 0.1, null, 1);   // len strk: vacsie vyzerali ako kamen na zbieranie
      return;
    }
    if (druh === 'balvan') {
      if (b.y < 0.4 || !volne(b.x, b.z, 2.5)) return;
      obsad(b.x, b.z);
      const mierka = 0.8 + r() * 1.0, db = druhB(b);
      if (sklon(b) > 1.25) { r(); r(); r(); r(); pocty.balvan = (pocty.balvan || 0) + 1; return; }   // na kolmej stene by visel; pocitadlo a nahoda idu dalej (stare ulozenia)
      pridaj(db, Math.floor(r() * DRUHY[db].varianty.length), b.x, b.y - 0.15 * mierka - zapust('balvan', b.x, b.z, b.y, mierka), b.z, mierka, 0.1,
        uzol('balvan', b.x, b.y, b.z, 0.85 * mierka, 0.3), 0.4);
      return;
    }
    if (druh === 'obsidian') {                       // obsidianova zila (len sopecny ostrov), ostra, treba krompac
      if (b.y < 1 || !volne(b.x, b.z, 2.5)) return;
      obsad(b.x, b.z);
      const mierka = 0.8 + r() * 0.7;
      pridaj('obsidianZila', Math.floor(r() * DRUHY.obsidianZila.varianty.length), b.x, b.y - 0.1 * mierka, b.z, mierka, 0.05,
        uzol('obsidian', b.x, b.y, b.z, 0.7 * mierka, 0.3), 0.15);
      return;
    }
    const P = PRAVIDLA[druh];
    if (b.y < P.ymin || b.y > (P.ymax ?? 99)) return;
    if (P.sklon !== undefined && sklon(b) > P.sklon) return;
    if (P.odstup && !volne(b.x, b.z, P.odstup)) return;
    if (P.odstup >= 2.5) obsad(b.x, b.z);
    const mierka = (P.m[0] + r() * (P.m[1] - P.m[0])) * (b.mierka || 1);
    const v = Math.floor(r() * DRUHY[druh].varianty.length);
    const uz = uzol(druh, b.x, b.y, b.z, P.rK * mierka, P.rZ);
    if (uz) uz.vyska = (DRUHY[druh].varianty[v].vyska || 6) * mierka;     // vyska koruny (pre liany)
    pridaj(druh, v, b.x, b.y + P.dy - zapust(druh, b.x, b.z, b.y, mierka), b.z, mierka, P.odtien, uz, P.naklon);
  };
  // rucne zhluky (len rucne ostrovy): V.zhluky(h, P) -> [[druh, x, z, mierka?], ...] v lokalnych suradniciach, napr. zahonky pri domoch
  const zhluky = V?.zhluky ? V.zhluky(POMOC) : [];

  for (const druh of PORADIE) {
    const hustota = B[druh];
    if (hustota) {
      const pokusov = Math.min(plocha * hustota, (druh === 'trava' ? (bujnost > 1 ? 18000 : 12000) : 9000) * (V ? 3 * (V.limit || 1) : 1));
      for (let i = 0; i < pokusov; i++) {
        const b = bod();
        if (prijmi(druh, b)) skus(druh, b);
      }
    }
    for (const [d, lx, lz, mi] of zhluky) if (d === druh) { const x = o.x + lx, z = o.z + lz; skus(druh, { x, z, y: h(x, z), zhluk: true, mierka: mi }); }
  }

  // vrstvy pod korunami: podrast zhlukmi okolo kmenov (3-5 rastlin) a liany visiace z korun
  const KORUNY = new Set(['palma', 'strom', 'mango', 'akacia', 'gumovnik']);   // mangrova nie: liany a podrast do vody nepatria
  const podrast = ['ker', 'papradie', 'monstera', 'hibiskus', 'kvet', 'spiral', 'bobule', 'ibistek'].filter(d => B[d]);
  for (const u of uzly.slice()) {
    if (!KORUNY.has(u.typ)) continue;
    if (podrast.length && r() < 0.7) {
      for (let i = 0, n = 3 + Math.floor(r() * 3); i < n; i++) {
        const a = r() * Math.PI * 2, d = 1.2 + r() * 2.8, x = u.x + Math.cos(a) * d, z = u.z + Math.sin(a) * d, y = h(x, z);
        if (y < 1.6 || y > 9 || sklon({ x, y, z }) > 1.0) continue;     // pláže a strmé svahy zostanu otvorené
        const druh = podrast[Math.floor(r() * podrast.length)], P = PRAVIDLA[druh];
        if (V && !zonaBodu({ x, y, z })?.[druh]) continue;          // rucny ostrov: podrast len tam, kde ho zona dovoluje
        const mierka = P.m[0] + r() * (P.m[1] - P.m[0]), v = Math.floor(r() * DRUHY[druh].varianty.length);
        pridaj(druh, v, x, y + P.dy - zapust(druh, x, z, y, mierka), z, mierka, P.odtien, uzol(druh, x, y, z, P.rK * mierka, P.rZ), P.naklon);
      }
    }
    if (u.typ !== 'akacia' && r() < 0.35) {               // liana: dlzka modelu 3.6 m (LIANA_L v modely.js), vrch pod korunou
      const s = 0.8 + r() * 0.6; r(); r();       // (r() navyse drzi poradie nahody) stred instancie = kmen, model je posunuty o 0.65 m: s kmenom aj zmizne pred kamerou
      const vrch = u.y + (u.vyska || 6) - 0.4;
      pridaj('liana', 0, u.x, vrch - 3.6 * s, u.z, s, 0.05, null, 0.03, u);      // visi na strome u: zmizne s nim
    }
  }

  // davky -> InstancedMesh (zaklad + volitelne plody ako samostatna vrstva)
  const trava = [];
  for (const [k, polozky] of davky) {
    const [druh, v] = k.split(':');
    const D = DRUHY[druh], va = D.varianty[v], mat = M[D.mat];
    const vyrob = geo => {
      const im = new THREE.InstancedMesh(geo, mat, polozky.length);
      im.receiveShadow = true; im.userData.cast = 'vegetacia'; im.userData.druh = druh;   // cast = prepinac merania (vykon.js)
      skupina.add(im);
      return im;
    };
    const zak = vyrob(va.zaklad);
    zak.castShadow = D.stin;
    const plod = va.plody ? vyrob(va.plody) : null;
    {                                                   // gula dlazdice (z poloh, nie z matic: zniceny uzol ma nulovu maticu v 0,0,0)
      const st = new V3();
      for (const it of polozky) st.x += it.x, st.y += it.y, st.z += it.z;
      st.divideScalar(polozky.length);
      let rr = 0;
      for (const it of polozky) rr = Math.max(rr, Math.hypot(it.x - st.x, it.y - st.y, it.z - st.z) + (va.vyska || 6) * it.mierka + 2);
      const dohlad = dohladDruhu(druh);
      for (const im of [zak, plod]) if (im) {
        im.boundingSphere = new THREE.Sphere(st.clone(), rr);
        if (dohlad < Infinity) orezat.push({ im, dohlad, kl });
      }
    }
    if (druh === 'trava') trava.push({ im: zak, polozky });
    polozky.forEach((it, i) => {
      e.set(it.nx, it.rot, it.nz); q.setFromEuler(e);
      if (o.utes && druh === 'palma') {                  // veterne palmy: ohnute vsetky jednym smerom
        e.set(it.nx, WIND_ROT + (it.rot - Math.PI) * 0.12, it.nz);
        q.setFromEuler(e).premultiply(qVietor.setFromAxisAngle(osVetra, 0.18 + (it.rot % 1) * 0.22));
      }
      s3.setScalar(it.mierka);
      m4.compose(p3.set(it.x, it.y, it.z), q, s3);
      const t = (r() - 0.5) * it.odtien * 2, jas = 1 + (r() - 0.5) * it.odtien * 1.5;   // trochu zltsie/modrejsie + jas
      farba.setRGB((1 + t * 0.5) * jas, (1 + t * 0.15) * jas, (1 - t * 0.6) * jas);
      const skry = (it.uzol && it.uzol.zniceny) || (it.strom && (it.strom.zniceny || it.strom.typ === 'palma'));   // ohnuta palma ma korunu inde, liana by visela vo vzduchu
      zak.setMatrixAt(i, skry ? NULA : m4); zak.setColorAt(i, farba);
      if (plod) { plod.setMatrixAt(i, skry ? NULA : m4); plod.setColorAt(i, farba); }
      if (it.strom && !skry) (it.strom.visi ||= []).push({ im: zak, i, poz: p3.clone(), q: q.clone(), s: s3.clone() });
      if (it.uzol) {
        const cast = (im, plodova) => ({ im, i, poz: p3.clone(), q: q.clone(), s: s3.clone(), plod: plodova });
        it.uzol.casti = plod ? [cast(zak, false), cast(plod, true)] : [cast(zak, false)];
      }
    });
  }

  const data = { uzly, travaBunky, trava, kl };
  ostrovy.set(kl, data);

  // obnovenie ulozeneho stavu: plody, ktore este dorastaju, ostanu skryte
  for (const u of uzly) {
    if (!u.zber || u.zniceny) continue;
    const koniec = zber.get(u.id);
    if (koniec === undefined) continue;
    if (koniec <= cas) { zber.delete(u.id); continue; }
    skryPlod(u);
    cakajuce.set(u.id, { koniec, isl: kl, obnov: () => zobrazPlod(u) });
  }
  const predpona = kl + ',T';
  for (const [k, koniec] of zber) {
    if (!k.startsWith(predpona)) continue;
    if (koniec <= cas) { zber.delete(k); continue; }
    const [gx, gz] = k.slice(predpona.length).split('_').map(Number);
    skryTravu(data, gx, gz, k, koniec);
  }
  return uzly;
}

// ostrov sa uvolnil z pamate (volat zo svet.js)
export function uvolniVegetaciu(kl) {
  for (let i = orezat.length - 1; i >= 0; i--) if (orezat[i].kl === kl) orezat.splice(i, 1);
  ostrovy.delete(kl);
  for (const [k, v] of cakajuce) if (v.isl === kl) cakajuce.delete(k);
  for (const u of aktivne) if (u.kl === kl) aktivne.delete(u);
}

// ---------- trava: zber po policku 3 x 3 m ----------
function skryTravu(d, gx, gz, kluc, koniec) {
  const povodne = [], m = new THREE.Matrix4(), p = new V3(), qq = new THREE.Quaternion(), s = new V3();
  for (const { im, polozky } of d.trava) {
    polozky.forEach((it, i) => {
      if (Math.floor(it.x / BUNKA_TRAVY) !== gx || Math.floor(it.z / BUNKA_TRAVY) !== gz) return;
      im.getMatrixAt(i, m);
      povodne.push([im, i, m.clone()]);
      m.decompose(p, qq, s);
      s.y *= 0.15;
      im.setMatrixAt(i, m.compose(p, qq, s));
      im.instanceMatrix.needsUpdate = true;
    });
  }
  cakajuce.set(kluc, { koniec, isl: d.kl, obnov: () => {
    for (const [im, i, mat] of povodne) { im.setMatrixAt(i, mat); im.instanceMatrix.needsUpdate = true; }
  } });
}

// ---------- zber (E) ----------
// Najblizsia zberatelna rastlina pred hracom do ~2 m (fx, fz = smer pohladu), inak travne policko.
// Vrati null alebo { text, akcia }; akcia() vykona zber a vrati pole [[predmet, pocet], ...].
export function najdiZber(x, z, fx, fz, prednost = null) {   // prednost = uzol, ku ktoremu vedie uloha (vyhra nad krovinou vedla)
  const d = ostrovy.get(klucOstrova(x, z));
  if (!d) return null;
  let naj = null, najD = Infinity;
  for (const u of d.uzly) {
    if (!u.zber || u.zniceny || u.skryty) continue;
    const dx = u.x - x, dz = u.z - z, dd = Math.hypot(dx, dz), vaha = u === prednost ? -1 : dd;
    if (dd > Math.min(u.rZasah + 1.0, 2.2) || vaha >= najD) continue;
    if (dd > 0.7 && (dx * fx + dz * fz) / dd < 0.3) continue;
    naj = u; najD = vaha;
  }
  if (naj) {
    const u = naj;
    return { text: u.zber.text, akcia: () => zberUzla(u, fx, fz) };
  }
  for (const [px, pz] of [[x + fx * 0.9, z + fz * 0.9], [x, z]]) {
    const gx = Math.floor(px / BUNKA_TRAVY), gz = Math.floor(pz / BUNKA_TRAVY);
    if (!d.travaBunky.has(gx + ',' + gz)) continue;
    const kluc = `${d.kl},T${gx}_${gz}`;
    if (zber.has(kluc)) continue;
    return { text: ZDROJE.trava.zber.text, akcia: () => zberTravy(d, gx, gz, kluc) };
  }
  return null;
}

const nahodnyCas = minuty => cas + minuty * 60 * (0.85 + Math.random() * 0.3);

function zberUzla(u, fx, fz) {
  if (u.zniceny || u.skryty) return [];
  const vynos = hodVynos(u.zber.vynos);
  const koniec = nahodnyCas(u.zber.cas);
  skryPlod(u);
  zber.set(u.id, koniec);
  cakajuce.set(u.id, { koniec, isl: u.kl, obnov: () => zobrazPlod(u) });
  u.tras = 0.35; u.osX = fz; u.osZ = -fx;           // zatrasie sa
  aktivne.add(u);
  return vynos;
}

function zberTravy(d, gx, gz, kluc) {
  const koniec = nahodnyCas(ZDROJE.trava.zber.cas);
  zber.set(kluc, koniec);
  skryTravu(d, gx, gz, kluc, koniec);
  return hodVynos(ZDROJE.trava.zber.vynos);
}

// ---------- hadzanie (strely.js) ----------
// stred plodov (kokosy, mango...) vo svete; false = rastlina ziadne nema
export function plodVoSvete(u, out) {
  if (u.stredPlodov === undefined) {
    const c = u.casti.find(k => k.plod);
    if (!c) u.stredPlodov = null;
    else {
      const g = c.im.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      u.stredPlodov = g.boundingBox.getCenter(new V3()).multiply(c.s).applyQuaternion(c.q).add(c.poz);
    }
  }
  if (!u.stredPlodov) return false;
  out.copy(u.stredPlodov);
  return true;
}
export const zhodPlody = (u, fx, fz) => zberUzla(u, fx, fz);    // rovnake ako zber na E: plody zmiznu a casom dorastu
export function zatras(u, fx, fz) {
  if (u.zniceny || !u.zdroj) return;
  u.tras = 0.35; u.osX = fz; u.osZ = -fx;
  aktivne.add(u);
}

// ---------- zasahy (uder) ----------
// najblizsi uzol pred hracom (fx, fz = smer pohladu)
export function najdiCiel(uzly, x, z, fx, fz, nastroj = null) {   // nastroj ('sekera', 'krompac') = najprv to, na co je urceny
  let naj = null, najD = Infinity;
  for (const u of uzly) {
    if (u.zniceny || !u.zdroj) continue;                   // pamiatky (kolizne kruhy) sa neudieraju
    const dx = u.x - x, dz = u.z - z, d = Math.hypot(dx, dz), v = d + (nastroj && u.zdroj.nastroj !== nastroj ? 10 : 0);
    if (d < Math.max(u.rZasah + 1.4, u.rKolizia + 1.2) && v < najD &&   // velky balvan: hrac sa k stredu nedostane blizsie nez po kolizny kruh
      (d < 0.6 || (dx * fx + dz * fz) / d > 0.35)) { naj = u; najD = v; }
  }
  return naj;
}

// uder: poskodenie = kolko zivota ubudne (nastroj; 0 = ziadny efekt). Vrati vynos [[predmet, pocet], ...] ak sa uzol znicil, inak null
export function poskod(u, fx, fz, poskodenie = 1) {
  if (u.zniceny || !(poskodenie > 0)) return null;
  u.zivoty -= poskodenie;
  u.tras = 0.35;
  u.osX = fz; u.osZ = -fx;            // os naklonu kolmo na smer uderu
  aktivne.add(u);
  if (u.zivoty > 0) return null;
  u.zniceny = true;
  u.pad = 0;
  zber.delete(u.id);
  cakajuce.delete(u.id);
  const vynos = hodVynos(u.zdroj.vynos);
  if (u.zber && !u.skryty) vynos.push(...hodVynos(u.zber.vynos));   // nezobrane plody padnu tiez
  return vynos;
}

// ---------- animacie a dorastanie ----------
const PADA = new Set(['gumovnik', 'palma', 'strom', 'mangrova', 'mango', 'akacia', 'bambus', 'banan']);
const qPad = new THREE.Quaternion(), os = new V3();

// volat kazdy snimok; casHry = herny cas v sekundach (ak sa nezada, pocita sa z dt)
export function aktualizujUzly(dt, casHry) {
  cas = casHry === undefined ? cas + dt : casHry;
  for (const [k, v] of cakajuce) {
    if (v.koniec > cas) continue;
    v.obnov();
    zber.delete(k);
    cakajuce.delete(k);
  }
  for (const u of aktivne) {
    let uhol = 0, mierka = 1;
    if (u.pad >= 0) {                  // padanie (stromy) alebo zmiznutie (kriky, balvany)
      u.pad += dt;
      if (PADA.has(u.typ)) {
        uhol = Math.min(Math.pow(u.pad / 1.3, 2.2), 1) * 1.5;
        if (u.pad > 2) mierka = Math.max(0, 1 - (u.pad - 2) / 0.6);
        if (u.pad > 2.6) aktivne.delete(u);
      } else {
        mierka = Math.max(0, 1 - u.pad / 0.3);
        if (u.pad > 0.3) aktivne.delete(u);
      }
    } else {
      u.tras -= dt;
      uhol = Math.sin(u.tras * 45) * 0.05 * Math.max(u.tras / 0.35, 0);
      if (u.tras <= 0) { uhol = 0; aktivne.delete(u); }
    }
    os.set(u.osX, 0, u.osZ).normalize();
    qPad.setFromAxisAngle(os, uhol);
    if (u.pad >= 0 && u.visi) for (const c of u.visi) {        // liany zoťatého stromu
      const k = Math.max(0, 1 - u.pad / 0.5);
      mScr.compose(c.poz, c.q, sScr.copy(c.s).multiplyScalar(k)); c.im.setMatrixAt(c.i, k > 0 ? mScr : NULA); c.im.instanceMatrix.needsUpdate = true;
    }
    for (const c of u.casti) {
      if (c.plod && u.skryty) continue;
      mScr.compose(c.poz, qScr.copy(qPad).multiply(c.q), sScr.copy(c.s).multiplyScalar(mierka));
      c.im.setMatrixAt(c.i, mierka > 0 ? mScr : NULA);
      c.im.instanceMatrix.needsUpdate = true;
    }
  }
}
export const aktualizujRastliny = aktualizujUzly;
