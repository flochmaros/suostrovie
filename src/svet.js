// Nekonecny svet: more je rozdelene na stvorce (bunky) 520 x 520 m. Kazda bunka ma 0 alebo 1 ostrov.
// Ostrov sa vypocita zo SEED a suradnic bunky -> rovnaky seed = vzdy rovnaky svet.
// Do grafiky nahravame len bunky okolo hraca, vzdialene mazeme.
import { BEZ_OPTIM } from './vykon.js';
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { hash, rng } from './nahoda.js';
import { uCas, uPriliv, uNoc, uKaust, uMokraZem, nastavVodneZony } from './ocean.js';
import { postavVegetaciu, uvolniVegetaciu } from './vegetacia.js';
import { PREDMETY } from './obsah/predmety.js';
import { OSTROVY, MAX_EXT } from './ostrovy/index.js';
import * as POMOC from './ostrovy/pomoc.js';
import { nastavUtesovy, vyskaUtesoveho } from './ostrovceky_utesy.js';

export const SEED = 1337;
export const BUNKA = 520;
export const DNO = -32;
const POLOMER_NAHRAVANIA = 2;          // 5 x 5 buniek okolo hraca

// ---------- pasma (cim dalej od startu, tym drsnejsie more a vzacnejsie ostrovy) ----------
// hranice v metroch od stredu startovej bunky; pasmo 1..5
export const PASMA = [null,
  { meno: 'Domovské ostrovy', do: 1200, lod: 'kanoe (I)' },
  { meno: 'Mangrovové močiare', do: 2400, lod: 'kanoe s plachtou (II)' },
  { meno: 'Sopečné ostrovy', do: 3800, lod: 'veľké kanoe (III)' },
  { meno: 'Búrkové útesy', do: 5400, lod: 'dvojtrupová plachetnica (IV)' },
  { meno: 'Hmlisté ostrovy', do: Infinity, lod: 'dvojtrupová plachetnica (IV) a kompas' },
];
// vzdialenost od startu so setrvacnym sumom podla uhla (+-12 %): hranice pasiem nie su dokonale kruhy, ale maju zalivy a vyspy
export function vzdialenostOdStartu(x, z) {
  const dx = x - BUNKA / 2, dz = z - BUNKA / 2, d = Math.hypot(dx, dz);
  if (d < 1) return d;
  const a = Math.atan2(dz, dx);
  return d / (1 + 0.12 * sumUhol(a));
}
const sumUhol = a => 0.5 * Math.sin(2 * a + 1.3) + 0.3 * Math.sin(3 * a + 4.1) + 0.2 * Math.sin(5 * a + 0.7);
// presny polomer hranice pasma i (vonkajsia hranica) v smere uhla a od stredu startovej bunky (na kreslenie mapy)
export function polomerPasma(i, a) { return PASMA[i].do * (1 + 0.12 * sumUhol(a)); }
export function pasmo(x, z) {
  const d = vzdialenostOdStartu(x, z);
  for (let i = 1; i < PASMA.length; i++) if (d < PASMA[i].do) return i;
  return 5;
}
// pasmo 4: dve nepravidelne "barierove" retaze - pozdlz nich lezia ostrovceky aj generovane skupiny utesov (utesy.js)
const RETAZE = [a => 4150 + 120 * Math.sin(7 * a + 0.5) + 70 * Math.sin(17 * a), a => 4980 + 150 * Math.sin(5 * a + 2) + 80 * Math.sin(13 * a + 1)];
export const POCET_RETAZI = RETAZE.length;
// polomer retaze k v smere uhla a od stredu startovej bunky (m); rovnako zvlneny sumom ako hranice pasiem
export const polomerRetaze = (k, a) => RETAZE[k](a) * polomerPasma(4, a) / PASMA[4].do;
// plynula hodnota 1.0..5.0 (na prechody vln medzi pasmami)
export function pasmoPlynule(x, z) {
  const d = vzdialenostOdStartu(x, z);
  for (let i = 1; i < PASMA.length; i++) {
    if (d < PASMA[i].do) return i + (isFinite(PASMA[i].do) ? Math.max(0, (d - (PASMA[i].do - 200)) / 200) : 0);
  }
  return 5;
}

const perlin = new ImprovedNoise();
const ostrovy = new Map();             // "x,z" -> data ostrova alebo null
const nahrate = new Map();             // "x,z" -> { skupina, teren, uzly } alebo null
export const zobrate = new Set();      // id zobratych predmetov a znicenych uzlov (uklada sa)
let scena;

function fbm(x, z, s) {
  return perlin.noise(x, z, s) + 0.5 * perlin.noise(x * 2.1, z * 2.1, s + 3.3) + 0.25 * perlin.noise(x * 4.3, z * 4.3, s + 7.7);
}

const SLABIKY = ['ka', 'lo', 'ma', 'nu', 'te', 'ri', 'wa', 'po', 'le', 'hi', 'ko', 'mo', 'na', 'ta', 'vai', 'ru', 'ae', 'li'];
function meno(r) {
  let s = '';
  for (let i = 0, n = 2 + Math.floor(r() * 2); i < n; i++) s += SLABIKY[Math.floor(r() * SLABIKY.length)];
  return s[0].toUpperCase() + s.slice(1);
}

// ---------- data ostrova ----------
// Typy ostrovov (biomy) a ich pravdepodobnost; kazdy ma vlastny tvar terenu (vyskaOstrova) a farby (TEREN)
const TYPY = [['palmovy', 0.17], ['dzungla', 0.12], ['skalnaty', 0.08], ['atol', 0.11], ['sopecny', 0.07],
  ['mangrovy', 0.09], ['bambusovy', 0.09], ['savana', 0.10], ['plytcina', 0.08], ['ovocny', 0.09]];
export const BIOM_MENO = {
  palmovy: 'Palmový ostrov', dzungla: 'Džungľa', skalnaty: 'Skalnatý ostrov', atol: 'Atol s lagúnou', sopecny: 'Sopečný ostrov',
  mangrovy: 'Mangrovový močiar', bambusovy: 'Bambusový ostrov', savana: 'Savana', plytcina: 'Piesočná plytčina', ovocny: 'Ovocný ostrov',
  ostrovcek: 'Ostrovček',
};

// ---------- rucne navrhnute ostrovy (pasma 1-4, src/ostrovy/) ----------
// V pasmach 1-4 su len tieto ostrovy + male ostrovceky medzi nimi; od pasma 5 dalej nahodny svet.
const RUCNE_PASMA = 4;
const MENOVANE = OSTROVY.map(({ id, def, x, z }) => {
  const ext = Math.min(def.ext, MAX_EXT[id] ?? def.ext);
  return { ...def, id, x, z, ext, menovany: true, bx: Math.floor(x / BUNKA), bz: Math.floor(z / BUNKA), pasmo: 0, seed: def.seed ?? 1, H: def.H ?? 10 };
});
for (const o of MENOVANE) o.pasmo = pasmo(o.x, o.z);
export const MENOVANE_OSTROVY = MENOVANE;
export const sladkaVodaPri = (x, z) => MENOVANE.some(o => o.sladka && Math.hypot(x - o.x, z - o.z) < o.ext && o.sladka(x - o.x, z - o.z));   // potok / jazierko na dosah
nastavVodneZony(MENOVANE.flatMap(o => (o.voda?.kruhy || []).map(([x, z, r]) => [o.x + x, o.z + z, r])));   // ostrov moze mat vlastnu farbu vody (zatoka)
// ostrov, ktoreho stvorec terenu obsahuje bod (rucne navrhnute maju prednost), inak ostrov bunky
export function ostrovNa(x, z) {
  for (const o of MENOVANE) if (Math.abs(x - o.x) < o.ext && Math.abs(z - o.z) < o.ext) return o;
  return ostrovVBunke(Math.floor(x / BUNKA), Math.floor(z / BUNKA));
}
// kluc zaznamu nahrateho ostrova pre bod (bunka stredu ostrova)
export function klucOstrova(x, z) {
  const o = ostrovNa(x, z);
  return o ? o.bx + ',' + o.bz : Math.floor(x / BUNKA) + ',' + Math.floor(z / BUNKA);
}
// pochodzne podlahy rucneho ostrova (mola, chatrce na koloch): def.podlahy = [{ x, z, u, a, b, y }] (lokalne, a/b = polovice rozmerov)
export function podlahaOstrova(x, z, y) {
  let v = -Infinity;
  const o = ostrovNa(x, z);
  for (const p of o?.podlahy || []) {
    const dx = x - o.x - p.x, dz = z - o.z - p.z, c = Math.cos(p.u), s = Math.sin(p.u);
    if (Math.abs(dx * c - dz * s) <= p.a && Math.abs(dx * s + dz * c) <= p.b && y >= p.y - 0.7) v = Math.max(v, p.y);
  }
  return v;
}
// pomocne funkcie pre subory ostrovov (P)
const P_ZAKLAD = { ...POMOC };

// vahy biomov podla pasma (poradie = TYPY); chybajuci biom = 0
const VAHY_PASMA = [null,
  { palmovy: 0.22, dzungla: 0.14, atol: 0.14, plytcina: 0.1, savana: 0.12, ovocny: 0.1, bambusovy: 0.1, skalnaty: 0.08 },
  { mangrovy: 0.5, dzungla: 0.28, bambusovy: 0.22 },
  { sopecny: 0.45, skalnaty: 0.2, plytcina: 0.15, palmovy: 0.2 },
  { skalnaty: 0.4, atol: 0.3, plytcina: 0.3 },
  null,                                                   // pasmo 5: zmes vsetkeho (TYPY)
];
function vyberBiom(b, p) {
  const tab = VAHY_PASMA[p];
  if (!tab) { let suma = 0; for (const [biom, vaha] of TYPY) { suma += vaha; if (b < suma) return biom; } return 'palmovy'; }
  let suma = 0, posledny = 'palmovy';
  const celkom = Object.values(tab).reduce((a, v) => a + v, 0);
  for (const biom in tab) { suma += tab[biom] / celkom; posledny = biom; if (b < suma) return biom; }
  return posledny;
}

export function ostrovVBunke(bx, bz) {
  const kluc = bx + ',' + bz;
  if (ostrovy.has(kluc)) return ostrovy.get(kluc);
  const r = rng(hash(bx, bz, SEED));
  let o = null;
  if (pasmo(bx * BUNKA + BUNKA / 2, bz * BUNKA + BUNKA / 2) <= RUCNE_PASMA || MENOVANE.some(m => m.bx === bx && m.bz === bz)) {
    o = rucnaBunka(bx, bz, r);
    ostrovy.set(kluc, o);
    return o;
  }
  const start = false;
  if (r() < 0.72) {
    const b = r();
    const pas = pasmo(bx * BUNKA + BUNKA / 2, bz * BUNKA + BUNKA / 2);
    const biom = start ? 'palmovy' : vyberBiom(b, pas);
    let R;
    if (start) R = 95;
    else if (biom === 'plytcina') R = 14 + 16 * r();
    else if (biom === 'atol') R = 55 + 70 * r();
    else if (biom === 'sopecny') R = 35 + 75 * r();
    else if (biom === 'mangrovy') R = 40 + 80 * r();
    else R = 30 + 115 * r() * r();
    const ext = R * 1.8;
    const volno = BUNKA - 2 * ext;
    const v = r();                                        // nahodne cislo na vysku (volat vzdy)
    const H = {
      sopecny: 12 + R * (0.3 + 0.2 * v), atol: 2.6 + v, mangrovy: 3, plytcina: 2.2 + v, savana: 3.5 + R * 0.04 * (1 + v),
      skalnaty: (5 + R * (0.08 + v * 0.2)) * 1.6, bambusovy: 6 + R * (0.08 + v * 0.15), ovocny: 5 + R * (0.06 + v * 0.1),
    }[biom] ?? (5 + R * (0.08 + v * 0.2));
    o = {
      bx, bz, R, ext, biom, pasmo: pas,
      x: bx * BUNKA + ext + (start ? volno / 2 : r() * volno),
      z: bz * BUNKA + ext + (start ? volno / 2 : r() * volno),
      H,
      seed: Math.floor(r() * 1000),
      meno: meno(r),
    };
    if (pasmo(o.x, o.z) <= RUCNE_PASMA) o = null;         // nahodny ostrov nesmie vyliezt do kruhu pasma 4
    else if (o.x > 5600 && o.x < 7300 && Math.abs(o.z - 795) < ext + 90) o = null;   // Prieliv do Hmly ostane volny (prud v prudy.js niesol lod rovno na ostrov)
    else if (MENOVANE.some(n => Math.abs(o.x - n.x) < n.ext + ext + 40 && Math.abs(o.z - n.z) < n.ext + ext + 40)) o = null;   // ani do stvorca rucneho ostrova (Cierny zub, Krakenov kotol presahuju do pasma 5)
  }
  ostrovy.set(kluc, o);
  return o;
}

// bunka v pasmach 1-4: rucne navrhnuty ostrov (ak tu ma stred), inak mozno maly ostrovcek (ak nezasahuje do rucneho)
function rucnaBunka(bx, bz, r) {
  const m = MENOVANE.find(m => m.bx === bx && m.bz === bz);
  if (m) return m;
  const hustota = r();                                    // pasma 1-3: ostrovcek v 30 % buniek, pasmo 4: v 62 %
  if (hustota > 0.62) return null;
  const R = 13 + 22 * r() * r(), ext = R * 1.8, volno = BUNKA - 2 * ext;
  const o = { bx, bz, R, ext, biom: 'ostrovcek', pasmo: 0, x: bx * BUNKA + ext + r() * volno, z: bz * BUNKA + ext + r() * volno,
    H: 2.2 + r() * 3.5, seed: Math.floor(r() * 1000), meno: meno(r) };
  o.pasmo = pasmo(o.x, o.z);
  if (o.pasmo === 4) pritiahniKRetazi(o);
  else if (hustota > 0.3) return null;
  for (const n of MENOVANE) if (Math.abs(o.x - n.x) < n.ext + o.ext + 60 && Math.abs(o.z - n.z) < n.ext + o.ext + 60) return null;
  if (o.pasmo === 4) nastavUtesovy(o);                    // skalne stlpy, kosy... (ostrovceky_utesy.js)
  return o;
}
// ostrovcek pasma 4 sa posunie k najblizsej retazi (v ramci svojej bunky), aby z mapy netvorili nahodne bodky
function pritiahniKRetazi(o) {
  const dx = o.x - BUNKA / 2, dz = o.z - BUNKA / 2, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  let ciel = polomerRetaze(0, a);
  for (let k = 1; k < POCET_RETAZI; k++) if (Math.abs(polomerRetaze(k, a) - d) < Math.abs(ciel - d)) ciel = polomerRetaze(k, a);
  const novy = d + (ciel + (o.seed % 200 - 100) - d) * 0.85;
  const x = THREE.MathUtils.clamp(BUNKA / 2 + Math.cos(a) * novy, o.bx * BUNKA + o.ext, (o.bx + 1) * BUNKA - o.ext);
  const z = THREE.MathUtils.clamp(BUNKA / 2 + Math.sin(a) * novy, o.bz * BUNKA + o.ext, (o.bz + 1) * BUNKA - o.ext);
  if (pasmo(x, z) === 4) { o.x = x; o.z = z; }
}

// zakladny tvar: kopec s plazou, za okrajom plytka laguna a hlbka
function tvarZaklad(o, x, z, d) {
  const t = 1 - d + 0.28 * fbm(x * 0.012, z * 0.012, o.seed);   // t > 0 = sucho
  if (t >= 0) return o.H * Math.pow(t, 1.4) + fbm(x * 0.05, z * 0.05, o.seed + 7) * 1.5 * Math.min(1, t * 4);
  return -(-t * 14 + t * t * 80);
}

function surovaVyska(o, x, z) {
  const dx = x - o.x, dz = z - o.z;
  let d = Math.hypot(dx, dz) / o.R;
  let h;
  switch (o.utes ? 'utes' : o.biom) {
    case 'utes':                                          // ostrovcek pasma 4
      if (d > 1.8) return NIC;
      h = vyskaUtesoveho(o, dx, dz);
      break;
    case 'plytcina': {                                    // pretiahnuta piesocna kosa
      const a = o.seed * 0.0063, u = dx * Math.cos(a) + dz * Math.sin(a), v = -dx * Math.sin(a) + dz * Math.cos(a);
      d = Math.hypot(u / 1.2, v * 1.15) / o.R;
      if (d > 1.8) return NIC;
      const t = 1 - d + 0.28 * fbm(x * 0.02, z * 0.02, o.seed);
      h = t >= 0 ? o.H * Math.pow(Math.min(t * 2.2, 1), 0.9) + fbm(x * 0.08, z * 0.08, o.seed + 7) * 0.25 : -(-t * 12 + t * t * 80);
      break;
    }
    case 'atol': {                                        // prstenec okolo plytkej lagúny
      if (d > 1.8) return NIC;
      const t = 1 - Math.abs(d - 0.72) / 0.26 + 0.22 * fbm(x * 0.012, z * 0.012, o.seed);
      if (t >= 0) h = o.H * Math.pow(t, 1.1) + fbm(x * 0.05, z * 0.05, o.seed + 7) * 0.5 * Math.min(1, t * 4);
      else if (d < 0.72) h = -Math.min(-t * 7, 1.7) + fbm(x * 0.04, z * 0.04, o.seed + 3) * 0.12;
      else h = -(-t * 14 + t * t * 80);
      break;
    }
    case 'sopecny': {                                     // kuzel s kraterom a ryhami po lave
      if (d > 1.8) return NIC;
      const t = 1 - d + 0.12 * fbm(x * 0.012, z * 0.012, o.seed);
      if (t >= 0) {
        const c = Math.max(0, 1 - d / 0.2);
        const ryha = Math.max(0, 1 - Math.abs(perlin.noise(x * 0.03, z * 0.03, o.seed + 5)) * 5);
        h = o.H * Math.pow(t, 1.5) - o.H * 0.5 * c * c - ryha * 2.0 * Math.min(1, t * 2) * t
          + fbm(x * 0.06, z * 0.06, o.seed + 7) * 1.1 * Math.min(1, t * 4);
      } else h = -(-t * 16 + t * t * 80);
      break;
    }
    case 'mangrovy': {                                    // plocha blatnata zem s kanalmi
      if (d > 1.8) return NIC;
      const t = 1 - d + 0.3 * fbm(x * 0.012, z * 0.012, o.seed);
      if (t >= 0) {
        const kanal = Math.max(0, 1 - Math.abs(perlin.noise(x * 0.03, z * 0.03, o.seed + 9)) * 6) * Math.min(1, t * 3);
        h = -0.7 + o.H * Math.pow(t, 0.9) + fbm(x * 0.06, z * 0.06, o.seed + 7) * 0.35 - kanal * 0.9;
      } else h = -0.7 - (-t * 14 + t * t * 80);
      break;
    }
    case 'savana': {                                      // siroka nizka plan s jemnymi kopcami
      if (d > 1.8) return NIC;
      const t = 1 - d + 0.22 * fbm(x * 0.01, z * 0.01, o.seed);
      if (t >= 0) {
        const p = Math.min(1, t * 3);
        h = o.H * 0.8 * p * p * (3 - 2 * p) + fbm(x * 0.02, z * 0.02, o.seed + 9) * 0.9 * p;
      } else h = -(-t * 14 + t * t * 80);
      break;
    }
    default:
      if (d > 1.8) return NIC;
      h = tvarZaklad(o, x, z, d);
  }
  _d = d;
  return h;
}

// ---------- morske dno: duny, hlbka -12..-45 m, plytke lavice (-4..-9 m) ----------
const NIC = -9999;                                       // znacka "mimo ostrova"
let _d = 2;                                              // vzdialenost (v polomeroch) z poslednej surovaVyska
function hladkyMax(a, b, k) {
  const d = Math.abs(a - b), m = Math.max(a, b);
  if (d >= k) return m;
  const t = (k - d) / k;
  return m + t * t * k * 0.25;
}
export function dnoMorske(x, z) {
  const a = perlin.noise(x * 0.0042, z * 0.0042, 11.3);   // siroke panvy a vyvysenia
  const b = perlin.noise(x * 0.017, z * 0.017, 4.1);      // duny
  const c = perlin.noise(x * 0.06 + 13, z * 0.06, 9.9);   // drobne vlnenie
  let h = THREE.MathUtils.clamp(-29 + a * 15 + b * 5 + c * 1.2, -46, -11);
  const s = THREE.MathUtils.smoothstep(perlin.noise(x * 0.0065 + 50, z * 0.0065, 21.7), 0.22, 0.5);   // lavice
  if (s > 0) h += (-5.2 - 3.6 * (0.5 + 0.5 * b) + c * 0.5 - h) * s;
  return h;
}
const FD1 = C(0xf0e2b8), FD2 = C(0x7d8a86), FD3 = C(0x3e5260), FD4 = C(0x4f7048);
// farba morskeho dna podla hlbky (+ tmavsie trávne laky); pouziva aj morske dno v more.js
export function farbaDna(h, x, z, out) {
  const g = perlin.noise(x * 0.03 + 7, z * 0.03, 2.2);
  out.copy(FD1).lerp(FD2, 1 - THREE.MathUtils.smoothstep(h, -22, -4));
  out.lerp(FD3, 1 - THREE.MathUtils.smoothstep(h, -46, -20));
  if (g > 0.12) out.lerp(FD4, Math.min((g - 0.12) * 3, 0.7) * THREE.MathUtils.smoothstep(h, -20, -8));
  const r = perlin.noise(x * 0.4, z * 0.4, 1.1);
  out.multiplyScalar(0.94 + r * 0.08);
  return out;
}

// ---------- sopecne vrcholy: 1-3 strmé veže na velkych ostrovoch (len vnutrozemie, plaze zostavaju nezmenene) ----------
const VRCHOLOVE = new Set(['palmovy', 'dzungla', 'skalnaty', 'ovocny', 'bambusovy']);
function vrcholyOstrova(o) {
  if (o.vrch !== undefined) return o.vrch;
  o.vrch = null;
  if (o.R < 60 || !VRCHOLOVE.has(o.biom)) return null;
  const r = rng(o.seed * 17 + 5);
  const pocet = o.R > 110 ? 3 : o.R > 85 ? 2 : 1;
  const mier = THREE.MathUtils.clamp((o.R - 45) / 100, 0.45, 1);   // maly ostrov = nizsi vrchol
  const a0 = r() * 6.283, pole = [];
  for (let i = 0; i < pocet; i++) {
    const a = a0 + i * 6.283 / pocet + (r() - 0.5) * 0.8, d = o.R * (0.12 + 0.22 * r());
    pole.push({ x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d, A: (0.55 + 0.45 * r()) * 140 * mier * (i === 0 ? 1 : 0.7), w: o.R * (0.2 + 0.1 * r()) });
  }
  o.vrch = pole;
  return pole;
}
function vyskaVrcholov(o, x, z, d) {
  const pole = vrcholyOstrova(o);
  if (!pole) return 0;
  const maska = 1 - THREE.MathUtils.smoothstep(d, 0.4, 0.62);   // 0 pri plazi a na svahu k vode
  if (maska <= 0) return 0;
  const ostra = 1 - Math.abs(perlin.noise(x * 0.035, z * 0.035, o.seed + 13));   // ridged sum -> hrebene
  let s = 0;
  for (const p of pole) {
    const u = Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / p.w);
    if (u > 0) s = Math.max(s, p.A * Math.pow(u, 1.7) * (0.82 + 0.3 * ostra * u));
  }
  return s * maska;
}

function vyskaOstrova(o, x, z) {
  const f = dnoMorske(x, z);
  if (o.menovany) {                                       // rucny ostrov: vlastna funkcia, na okraji stvorca prechod do dna
    const lx = x - o.x, lz = z - o.z, e = Math.max(Math.abs(lx), Math.abs(lz)) / o.ext;
    if (e >= 1) return f;
    const h = o.vyska(lx, lz, P_ZAKLAD);
    const w = THREE.MathUtils.smoothstep(e, 0.82, 1.0);
    const m = hladkyMax(h, f, 6);
    return m + (f - m) * w;
  }
  let h = surovaVyska(o, x, z);
  if (h <= NIC + 1) return f;
  h += vyskaVrcholov(o, x, z, _d);
  const w = THREE.MathUtils.smoothstep(_d, 1.3, 1.8);   // svah ostrova plynule prejde do dna
  const m = hladkyMax(h, f, 6);
  return m + (f - m) * w;
}

export function vyskaTerenu(x, z) {
  const o = ostrovNa(x, z);
  return o ? vyskaOstrova(o, x, z) : dnoMorske(x, z);
}

export function ostrovPri(x, z, faktor = 1.0) {
  const o = ostrovNa(x, z);
  return o && Math.hypot(x - o.x, z - o.z) < o.R * faktor ? o : null;
}

// ---------- teren: farby vo vrcholoch + shader (mokry piesok, jemna struktura, kaustiky pod vodou) ----------
const KAUSTIKA = /* glsl */`
float kaustika(vec2 p, float t) {
  p *= 0.45;
  vec2 w = p + vec2(sin(p.y * 1.3 + t * 0.8), cos(p.x * 1.1 - t * 0.6));
  float a = abs(sin(w.x * 2.0 + t) + sin(w.y * 2.0 - t * 0.7));
  vec2 w2 = p * 1.7 + vec2(cos(p.y * 0.9 - t * 0.5), sin(p.x * 1.4 + t * 0.7));
  float b = abs(sin(w2.x * 2.0 - t * 0.8) + sin(w2.y * 2.0 + t * 0.6));
  return pow(1.0 - min(a, 1.0), 6.0) + pow(1.0 - min(b, 1.0), 6.0) * 0.6;
}
`;
export const KAUSTIKA_GLSL = KAUSTIKA;
// hodnotovy sum 0..1 pre farbu terenu
const SUM_T = `
float hashT(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sumT(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hashT(i), hashT(i + vec2(1, 0)), f.x), mix(hashT(i + vec2(0, 1)), hashT(i + 1.0), f.x), f.y);
}
`;
export const matTeren = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, envMapIntensity: 0.3,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });   // ostrov vyhra nad morskym dnom (z-fighting)
matTeren.defaultAttributeValues = { aDet: [0, 0, 0] };   // geometria bez aDet (napr. jaskyna) = bez detailov
matTeren.onBeforeCompile = sh => {
  sh.uniforms.uCas = uCas; sh.uniforms.uNoc = uNoc; sh.uniforms.uKaust = uKaust;
  sh.uniforms.uPriliv = uPriliv; sh.uniforms.uMokraZem = uMokraZem;
  sh.vertexShader = 'varying vec3 vSvetN;\nvarying vec3 vSvetP;\nattribute vec4 aPiesok;\nvarying vec4 vPiesok;\nattribute vec3 aDet;\nvarying vec3 vDet;\n' + sh.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvSvetN = mat3(modelMatrix) * objectNormal;\nvSvetP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvPiesok = aPiesok;\nvDet = aDet;');
  sh.fragmentShader = 'varying vec3 vSvetN;\nuniform float uCas;\nuniform float uPriliv;\nuniform float uNoc;\nuniform float uKaust;\nuniform float uMokraZem;\nvarying vec3 vSvetP;\nvarying vec4 vPiesok;\nvarying vec3 vDet;\n' + KAUSTIKA + SUM_T + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      // prechod piesok -> trava: nie ostra ciara, ale trsy travy v piesku (sum v 2 velkostiach)
      float blizkoT = exp(-length(vViewPosition) / 16.0);        // zblizka jemne steblá, z dialky len mäkký prechod (bez blikania)
      float trs = sumT(vSvetP.xz * 0.8) * 0.4 + sumT(vSvetP.xz * 3.1) * 0.3 + mix(0.5, sumT(vSvetP.xz * vec2(13.0, 9.0)) * 0.6 + sumT(vSvetP.xz * vec2(23.0, 31.0)) * 0.4, blizkoT) * 0.3;
      diffuseColor.rgb = mix(vPiesok.rgb, diffuseColor.rgb, smoothstep(0.3, 0.7, vPiesok.w + (trs - 0.5) * 0.9));
      float nadVodou = vSvetP.y - uPriliv;
      float jemny = sin(vSvetP.x * 2.3 + sin(vSvetP.z * 1.7)) * sin(vSvetP.z * 2.1 + sin(vSvetP.x * 1.3))
                  + 0.5 * sin(vSvetP.x * 7.1 + vSvetP.z * 3.3) * sin(vSvetP.z * 6.3 - vSvetP.x * 2.9);
      diffuseColor.rgb *= 1.0 + jemny * 0.045;
      // trava nie je jednoliata: suchsie zltkave a sviezejsie tmave flaky + drobna zrnitost (aj piesok)
      float zelen = smoothstep(0.0, 0.06, diffuseColor.g - diffuseColor.r) * step(0.0, nadVodou);
      float flak = sumT(vSvetP.xz * 0.07) * 0.7 + sumT(vSvetP.xz * 0.21) * 0.3;
      float zrno = sumT(vSvetP.xz * 1.3) * 0.6 + sumT(vSvetP.xz * 4.7) * 0.4;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.1, 0.7), smoothstep(0.55, 0.78, flak) * zelen * 0.75);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.92, 0.68), smoothstep(0.42, 0.2, flak) * zelen);
      diffuseColor.rgb *= 1.0 + (zrno - 0.5) * (0.1 + 0.3 * zelen);
      // detaily rucnych ostrovov (aDet, inde 0): x = okruhliaky, y = mach a lisajnik na kameni, z = svetlejsie a tmavsie trsy travy
      if (vDet.x > 0.01) {
        vec2 pp = vSvetP.xz * 3.4, gi = floor(pp), gf = fract(pp);
        vec2 oj = vec2(hashT(gi), hashT(gi + 7.3)) * 0.4 + 0.3;
        vec2 od = gf - oj; od += (vec2(sumT(pp * 2.7), sumT(pp * 2.7 + 9.0)) - 0.5) * 0.3;            // nepravidelny tvar, nie kruh
        float uk = hashT(gi + 5.7) * 3.1416; od = vec2(od.x * cos(uk) - od.y * sin(uk), (od.x * sin(uk) + od.y * cos(uk)) * 1.5);
        float rad = (0.1 + 0.2 * hashT(gi + 3.1)) * step(0.3, hashT(gi + 19.1)), kam = smoothstep(rad, rad - 0.1, length(od)) * step(0.01, rad);
        vec3 kc = diffuseColor.rgb * 0.6 + mix(vec3(0.02), vec3(0.1, 0.092, 0.08), hashT(gi + 11.7));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 0.8, kc, kam), vDet.x);
      }
      if (vDet.y > 0.01) {
        float f1 = sumT(vSvetP.xz * 0.9) * 0.6 + sumT(vSvetP.xz * 3.7) * 0.4;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.08, 0.028) * (0.8 + 0.5 * zrno), smoothstep(0.48, 0.64, f1) * vDet.y * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.21, 0.15), smoothstep(0.68, 0.8, sumT(vSvetP.xz * 2.1 + 17.0)) * vDet.y * 0.5);
      }
      if (vDet.z > 0.01) {
        float t1 = sumT(vSvetP.xz * 2.2), t2 = sumT(vSvetP.xz * 0.45 + 5.0);
        diffuseColor.rgb *= 1.0 + ((t1 - 0.5) * 0.4 + (t2 - 0.5) * 0.45) * vDet.z;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.12, 1.02, 0.8), smoothstep(0.55, 0.8, t2) * vDet.z * 0.6);
      }
      // strme svahy: skalne vrstvy podla vysky, zvisle pukliny a zrno z troch stran (xz samo by sa na stene rozmazalo)
      vec3 sn = normalize(vSvetN);
      float skH = 0.0, strmo = smoothstep(0.14, 0.34, 1.0 - abs(sn.y)) * smoothstep(1.5, 4.5, vSvetP.y);
      if (strmo > 0.0) {
        float bx = abs(sn.x) / (abs(sn.x) + abs(sn.z) + 1e-4);
        float ux = vSvetP.z, uz = vSvetP.x, y = vSvetP.y;
        float dial = length(vViewPosition);
        // vrstvy: nerovne, mierne sklonene pasy roznej hrubky, miestami sa stracaju
        float vlna = y + sumT(vSvetP.xz * 0.06) * 5.0 + sumT(vSvetP.xz * 0.23 + 3.0) * 1.3 + sumT(vec2(uz + ux, y * 0.4) * 0.6) * 0.9;
        float pas = sumT(vec2(vlna * 0.55, 7.3)) * 0.65 + sumT(vec2(vlna * 1.7, 19.1)) * 0.35;
        float hruby2 = sumT(vec2(uz + ux, y) * 0.45 + 23.0);
        float skara = 1.0 - smoothstep(0.0, 0.11, abs(sumT(vec2(vlna * 0.8, 31.7)) - 0.5));          // tmava skara medzi vrstvami
        skara *= smoothstep(0.42, 0.72, sumT(vSvetP.xz * 0.17 + 11.0)) * smoothstep(0.25, 0.65, hruby2);
        float puk = mix(sumT(vec2(uz * 0.55, y * 0.11)), sumT(vec2(ux * 0.55 + 40.0, y * 0.11)), bx);
        float hruby = mix(sumT(vec2(uz, y * 1.5) * 0.75), sumT(vec2(ux + 40.0, y * 1.5) * 0.75), bx);
        float drobny = mix(sumT(vec2(uz, y) * 3.3), sumT(vec2(ux + 40.0, y) * 3.3), bx);
        float blizko = 1.0 - smoothstep(25.0, 90.0, dial);                                              // jemne zrno len zblizka (bez blikania)
        float vzor = (pas - 0.5) * 0.55 + (hruby - 0.5) * 0.35 + (puk - 0.5) * 0.25 + (drobny - 0.5) * 0.3 * blizko
          - skara * 0.11 - (1.0 - smoothstep(0.0, 0.08, abs(puk - 0.5))) * 0.1;
        float zel = smoothstep(0.0, 0.08, diffuseColor.g - diffuseColor.r);                             // travnaty svah: len jemne
        float sila = strmo * (1.0 - 0.45 * zel);
        diffuseColor.rgb *= 1.0 + vzor * sila * 0.75;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.1, 1.0, 0.88), (smoothstep(0.52, 0.7, pas) - 0.4) * sila * 0.8);   // teplejsie a chladnejsie vrstvy
        skH = (pas * 0.5 + hruby * 0.45 + drobny * 0.12 * blizko + puk * 0.3) * sila * (1.0 - smoothstep(150.0, 400.0, dial));
      }
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.84, 0.78, 0.66), (1.0 - smoothstep(-0.1, 1.0, nadVodou)) * smoothstep(-3.0, -0.4, nadVodou));   // mokry piesok: zlatobezovy, nie hnedy; do hlbky plynulo (nie rovna ciara na dne)
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.6, 0.5, 0.38), vec3(0.74, 0.8, 0.68), zelen), uMokraZem * smoothstep(-0.2, 0.4, nadVodou));   // dazd: zem stmavne do teplej hnedej`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {   // reliéf skaly: naklon normaly podla skH (ako bumpmap)
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
        float det = dot(px, r1) * faceDirection;
        vec3 grad = sign(det) * (dFdx(skH) * r1 + dFdy(skH) * r2) * 0.4;
        if (strmo > 0.0 && abs(det) > 0.0) normal = normalize(abs(det) * normal - grad);
      }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, uMokraZem);')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float hl = uPriliv - vSvetP.y;
      totalEmissiveRadiance += vec3(0.85, 1.0, 0.95) * kaustika(vSvetP.xz, uCas * 1.3) * diffuseColor.rgb * (1.0 - 0.995 * uNoc) * uKaust
        * smoothstep(0.4, 1.0, hl) * (1.0 - smoothstep(3.0, 12.0, hl)) * 2.3;`);
};

const FARBY = {
  dno: C(0xeedcae), piesok: C(0xefe0bb), hlina: C(0x8a6c48), skala: C(0x87827a),
};
function C(h) { return new THREE.Color(h); }
// farby terenu podla biomu: tr = [nizsia, vyssia] trava, piesok (plaz), dno, skala (strme svahy), hl (flaky), hlPrah (kolko flakov),
// plaz = vyska, od ktorej zacina vegetacia
const TEREN = {
  palmovy:   { tr: [0x5fae3a, 0x3f8f2e], plaz: 1.4 },
  dzungla:   { tr: [0x3a8a2c, 0x2a6a24], plaz: 1.3 },
  skalnaty:  { tr: [0x72a043, 0x5a8a38], plaz: 1.4 },
  atol:      { tr: [0x74bd48, 0x5aa83c], piesok: 0xf4e8c4, dno: 0xeee0b4, skala: 0xa6a094, hl: 0xc9b27a, hlPrah: 0.2, plaz: 0.9 },
  sopecny:   { tr: [0x4e5c3a, 0x2e2a28], piesok: 0x2b2927, dno: 0x3a3835, skala: 0x34302e, hl: 0x5a3226, hlPrah: -0.15, plaz: 0.7, tmavy: true },
  mangrovy:  { tr: [0x4a7a34, 0x3c6a2c], piesok: 0x6e5f45, dno: 0x5a5040, skala: 0x5f5a4c, hl: 0x4a4030, hlPrah: 0.1, plaz: 0.3, tmavy: true },
  bambusovy: { tr: [0x62b03c, 0x4a9a30], plaz: 1.4 },
  savana:    { tr: [0xa8b04c, 0x8fa044], piesok: 0xecdcb0, hl: 0xa3834d, hlPrah: 0.0, plaz: 1.0 },
  plytcina:  { tr: [0x6cb948, 0x55a23a], piesok: 0xf2e4bc, dno: 0xece0b4, plaz: 1.5 },
  ovocny:    { tr: [0x68b23e, 0x4e9a32], plaz: 1.4 },
  ostrovcek: { tr: [0x6cb948, 0x55a23a], piesok: 0xf2e4bc, dno: 0xece0b4, plaz: 1.3 },
};
for (const t of Object.values(TEREN)) {
  t.tr = t.tr.map(C);
  for (const k of ['piesok', 'dno', 'skala', 'hl']) t[k] = t[k] === undefined ? FARBY[k === 'hl' ? 'hlina' : k] : C(t[k]);
  t.hlPrah ??= 0.35;
}
// farby terenu konkretneho ostrova (rucny ostrov moze prepisat farby biomu)
function terenOstrova(o) {
  if (o.T) return o.T;
  const zak = TEREN[o.biom] || TEREN.palmovy;
  if (!o.farby) return (o.T = zak);
  const f = o.farby, T = { ...zak };
  if (f.tr) T.tr = f.tr.map(C);
  for (const k of ['piesok', 'dno', 'skala', 'hl']) if (f[k] !== undefined) T[k] = C(f[k]);
  for (const k of ['hlPrah', 'plaz', 'tmavy']) if (f[k] !== undefined) T[k] = f[k];
  return (o.T = T);
}
const MACH = C(0x2f5a2c), SKALA_V = C(0x3b4a3a);
const SUCHA = C(0x9cae4c), SVIEZA = C(0x3f9a30), TMAVY_PIESOK = C(0xcdb98c), KORAL = C(0xeae2d2);

// kde konci plaz a zacina trava: sirka plaze sa meni pozdlz pobrezia (niekde siroky piesok, inde trava az k vode)
export function hranicaPlaze(o, x, z) {
  const n = perlin.noise(x * 0.08, z * 0.08, o.seed + 1);
  const s = perlin.noise(x * 0.018, z * 0.018, o.seed + 31);
  return Math.max(0.35, terenOstrova(o).plaz + n * 0.5 + s * 2.4);
}
// typ useku pobrezia: m > 0 skaly, m < 0 tmavsi piesok; kor = koralova drt
function typBrehu(o, x, z) {
  return { m: perlin.noise(x * 0.025, z * 0.025, o.seed + 41), kor: perlin.noise(x * 0.03, z * 0.03, o.seed + 57) };
}
// kazdy ostrov ma trochu iny odtien travy (podla seedu ostrova)
function odtienOstrova(o, farba) {
  const r = rng(o.seed * 31 + 7), hsl = {};
  farba.getHSL(hsl);
  return new THREE.Color().setHSL(hsl.h + (r() - 0.5) * 0.05, hsl.s * (0.88 + r() * 0.24), hsl.l * (0.92 + r() * 0.14));
}

const FB = { trava: null, piesok: null, det: [0, 0, 0] };
let NULY_DET = null;                                   // spolocny nulovy atribut aDet pre ostrovy bez detailov (shader ho cita vzdy)
function postavTeren(o) {
  const seg = o.menovany ? Math.round(THREE.MathUtils.clamp(o.ext * 0.8, 120, 300)) : Math.round(THREE.MathUtils.clamp(o.R * 1.15, 70, 170));
  const geo = new THREE.PlaneGeometry(o.ext * 2, o.ext * 2, seg, seg).rotateX(-Math.PI / 2);
  geo.deleteAttribute('uv');
  const poz = geo.attributes.position;
  for (let i = 0; i < poz.count; i++) {
    const y = vyskaOstrova(o, o.x + poz.getX(i), o.z + poz.getZ(i));
    poz.setY(i, o.vyskaSiete ? o.vyskaSiete(poz.getX(i), poz.getZ(i), y, P_ZAKLAD) : y);   // napr. dielna predkov: siet pod murivom
  }
  geo.computeVertexNormals();

  // color = trava/hora, aPiesok = farba plaze (rgb) + kolko travy (w); shader ich zmiesa (trsy travy na okraji plaze)
  const nor = geo.attributes.normal, farby = new Float32Array(poz.count * 3), piesky = new Float32Array(poz.count * 4), det = o.farba && o.detaily ? new Float32Array(poz.count * 3) : null;
  const t2 = new THREE.Color(), t3 = new THREE.Color(), ps = new THREE.Color();
  const T = terenOstrova(o), tr1 = odtienOstrova(o, T.tr[0]), tr2 = odtienOstrova(o, T.tr[1]);
  const S = THREE.MathUtils.smoothstep;
  for (let i = 0; i < poz.count; i++) {
    const x = poz.getX(i) + o.x, z = poz.getZ(i) + o.z, h = poz.getY(i), strmost = 1 - nor.getY(i);
    const n = perlin.noise(x * 0.08, z * 0.08, o.seed + 1);
    const hranica = hranicaPlaze(o, x, z);
    // trava: nizko a pri vode sviezejsia, hore a na svahoch suchsia (olivova / slamova)
    t2.copy(tr1).lerp(tr2, THREE.MathUtils.clamp((h - 2) / (o.H * 0.8) + n * 0.4, 0, 1));
    if (!T.tmavy) {
      const vlh = perlin.noise(x * 0.015, z * 0.015, o.seed + 77);
      const sucho = THREE.MathUtils.clamp((h - hranica) / (o.H * 0.9 + 4) + strmost * 1.5 - vlh * 0.8 - 0.05, 0, 1);
      t2.lerp(SUCHA, sucho * 0.55);
      t2.lerp(SVIEZA, (1 - S(h, hranica, hranica + 4)) * 0.25 + Math.max(0, vlh) * 0.25);
    }
    if (perlin.noise(x * 0.04, z * 0.04, o.seed + 5) > T.hlPrah) t2.lerp(T.hl, 0.5);   // flaky hliny
    // plaz: dno -> piesok; podla useku brehu skaly / tmavsi piesok / koralova drt
    farbaDna(h, x, z, t3);
    ps.copy(T.dno).lerp(t3, 1 - S(h, -9, -4)).lerp(T.piesok, S(h, -2, 0.3));
    if (!T.tmavy) {
      const { m, kor } = typBrehu(o, x, z), nad = S(h, -1.5, 0.2);
      ps.lerp(TMAVY_PIESOK, S(-m, 0.2, 0.4) * 0.8 * nad);
      ps.lerp(KORAL, S(kor, 0.2, 0.4) * 0.7 * nad);
      ps.lerp(T.skala, S(m, 0.2, 0.35) * (0.45 + 0.4 * perlin.noise(x * 0.35, z * 0.35, 3)) * nad);
    }
    const sk = S(strmost, 0.22, 0.38) * (h > 0.5 ? 1 : 0.3);
    t2.lerp(T.skala, sk); ps.lerp(T.skala, sk);
    if (o.vrch && h > 8) {                               // strme steny vrcholov: tmavy lisajnik, na velmi strmych tmava sopecna skala
      const v = S(h, 8, 25);
      t2.lerp(MACH, S(strmost, 0.1, 0.26) * 0.8 * v);
      t2.lerp(SKALA_V, S(strmost, 0.3, 0.5) * 0.9 * v);
    }
    t2.offsetHSL(0, 0, n * 0.03); ps.offsetHSL(0, 0, n * 0.03);
    if (o.farba) { FB.trava = t2; FB.piesok = ps; FB.det[0] = FB.det[1] = FB.det[2] = 0; o.farba(x - o.x, z - o.z, h, FB, P_ZAKLAD); if (det) det.set(FB.det, i * 3); }
    farby.set([t2.r, t2.g, t2.b], i * 3);
    piesky.set([ps.r, ps.g, ps.b, S(h, hranica - 0.4, hranica + 1.8)], i * 4);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(farby, 3));
  geo.setAttribute('aPiesok', new THREE.BufferAttribute(piesky, 4));
  if (det) geo.setAttribute('aDet', new THREE.BufferAttribute(det, 3));
  else {
    if (!NULY_DET || NULY_DET.count < poz.count) NULY_DET = new THREE.BufferAttribute(new Float32Array(poz.count * 3), 3);
    geo.setAttribute('aDet', NULY_DET);
  }
  const teren = new THREE.Mesh(geo, matTeren);
  teren.position.set(o.x, 0, o.z);
  teren.receiveShadow = true;
  return teren;
}

// naplaveniny na ciare prilivu: drevo, riasy, musle (+ kamene na skalnatych usekoch) - len ozdoba, lacne InstancedMesh
// kopka vyplavenych chaluh: zvlnene stuhy cez seba (jeden splosteny kamen vyzeral ako diera v piesku)
function geoChaluha() {
  const p = [], r = rng(417);
  for (let k = 0; k < 9; k++) {
    const a0 = k / 9 * 6.283 + r() * 0.6, L = 0.3 + r() * 0.32, ohyb = (r() - 0.5) * 3, vlna = r() * 6;
    let x = (r() - 0.5) * 0.12, z = (r() - 0.5) * 0.12, a = a0, pred = null;
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, w = 0.035 * Math.sin(Math.PI * (0.15 + 0.8 * t)) + 0.004, y = 0.012 + 0.05 * Math.sin(Math.PI * t) * (0.4 + 0.6 * Math.abs(Math.sin(t * 5 + vlna)));
      const l = [x - Math.sin(a) * w, y, z + Math.cos(a) * w], q = [x + Math.sin(a) * w, y + 0.012, z - Math.cos(a) * w];
      if (pred) p.push(...pred[0], ...l, ...pred[1], ...pred[1], ...l, ...q);
      pred = [l, q]; a += ohyb / 6 + Math.sin(i * 1.7 + vlna) * 0.35; x += Math.cos(a) * L / 6; z += Math.sin(a) * L / 6;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  return g;
}
const NAPL = (() => {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  return {
    riasa: { geo: geoChaluha(), mat: new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }), farby: [0x4a4a26, 0x5c4c2c, 0x3e4424] },
    drevo: { geo: new THREE.CylinderGeometry(0.05, 0.08, 1.6, 5).rotateZ(Math.PI / 2), mat, farby: [0xa09684, 0x8a7f70, 0xb5ab98] },
    musla: { geo: new THREE.ConeGeometry(0.05, 0.08, 5).rotateX(-1.3), mat, farby: [0xf0e6d6, 0xe8c0a8, 0xd8ccb8] },
    kamen: { geo: new THREE.IcosahedronGeometry(0.45, 0).scale(1, 0.55, 0.85), mat, farby: [0x8a857c, 0x76726a, 0x9a948a] },
  };
})();
function postavNaplaveniny(o, skupina, r) {
  if (terenOstrova(o).tmavy) return;
  const body = { riasa: [], drevo: [], musla: [], kamen: [] };
  const N = Math.round(o.R * 1.3);
  for (let k = 0; k < N; k++) {
    const a = k / N * 6.283 + r() * 0.05, ca = Math.cos(a), sa = Math.sin(a);
    // od mora k ostrovu najdi vysku ~0,6 m (najvyssi priliv je +0,6 m)
    let d = o.R * 1.7, h = -1;
    for (; d > o.R * 0.2; d -= 2) { h = vyskaOstrova(o, o.x + ca * d, o.z + sa * d); if (h > 0.55) break; }
    if (h < 0.55 || h > 1.6) continue;
    d += r() * 1.2;
    const x0 = o.x + ca * d, z0 = o.z + sa * d, tx = -sa, tz = ca;
    if (hranicaPlaze(o, x0, z0) < 0.7) continue;           // trava az k vode = bez naplavenin
    const { m } = typBrehu(o, x0, z0);
    const pridaj = (typ, s, roz) => {
      const t = (r() - 0.5) * 3, q = (r() - 0.5) * roz;
      const x = x0 + tx * t + ca * q, z = z0 + tz * t + sa * q;
      body[typ].push([x, vyskaOstrova(o, x, z), z, r() * 6.28, s * (0.7 + r() * 0.6), Math.floor(r() * 3)]);
    };
    if (m > 0.22) { for (let j = 0; j < 2; j++) pridaj('kamen', 0.6 + r() * 1.4, 4); continue; }
    const ria = 2 + Math.floor(r() * 4);
    for (let j = 0; j < ria; j++) pridaj('riasa', 1, 0.8);
    if (r() < 0.22) pridaj('drevo', 0.7 + r() * 0.9, 1.5);
    for (let j = 0; j < 2; j++) if (r() < 0.7) pridaj('musla', 1, 2.5);
  }
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  for (const [typ, zoznam] of Object.entries(body)) {
    if (!zoznam.length) continue;
    const D = NAPL[typ];
    const im = new THREE.InstancedMesh(D.geo, D.mat, zoznam.length);
    zoznam.forEach(([x, y, z, rot, s, f], i) => {
      e.set((r() - 0.5) * 0.15, rot, (r() - 0.5) * 0.15);
      const dvih = typ === 'drevo' ? 0.03 : typ === 'kamen' ? 0.05 * s : 0.015;
      mt.compose(v.set(x, y + dvih, z), q.setFromEuler(e), sc.setScalar(s));
      im.setMatrixAt(i, mt);
      im.setColorAt(i, col.setHex(D.farby[f]).multiplyScalar(0.9 + r() * 0.2));
    });
    im.receiveShadow = true;
    im.castShadow = typ === 'drevo' || typ === 'kamen';
    skupina.add(im);
  }
}

// predmety lezace na zemi (zdvihnu sa na E)
function postavPredmety(o, skupina, r) {
  let i = 0;
  const pridaj = (typ, x, z) => {
    const id = `${o.bx},${o.bz},p${i++}`;
    const otocenie = r() * 6.28;                         // r() volat vzdy, aby sa neposunuli dalsie nahodne cisla
    if (zobrate.has(id)) return;
    const [geo, mat] = (!BEZ_OPTIM && PREDMETY[typ].modelZem) || PREDMETY[typ].model;   // modelZem: menej trojuholnikov (vykon)
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, vyskaOstrova(o, x, z), z);
    m.rotation.y = otocenie;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    m.castShadow = BEZ_OPTIM || geo.boundingSphere.radius > 0.25;     // drobnosti (mušle, kamienky) tien takmer nevidno
    m.userData = { id, typ };
    skupina.add(m);
  };
  if (o.menovany) {                                      // rucny ostrov: pevne predmety + nahodne po celom ostrove
    const def = o.predmety || {};
    for (const [typ, lx, lz] of def.pevne || []) if (PREDMETY[typ]) pridaj(typ, o.x + lx, o.z + lz);
    const typy = def.nahodne || ['palica', 'kamen'];
    for (let k = 0; k < (def.pocet ?? o.R * 0.5); k++) {
      const x = o.x + (r() * 2 - 1) * o.R * 1.2, z = o.z + (r() * 2 - 1) * o.R * 1.2, h = vyskaOstrova(o, x, z);
      const typ = typy[Math.floor(r() * typy.length)];
      if (h > 0.3 && h < 25 && PREDMETY[typ]) pridaj(typ, x, z);
    }
    // `neskor`: predmety pridane po vydani ostrova - az na konci, aby sa neposunuli id uz zobratych veci v ulozeniach
    for (const [typ, lx, lz] of def.neskor || []) if (PREDMETY[typ]) pridaj(typ, o.x + lx, o.z + lz);
    return;
  }
  const inland = { palmovy: ['palica', 'kamen', 'kokos'], atol: ['palica', 'kokos', 'kamen'], plytcina: ['palica', 'kokos'],
    bambusovy: ['bambus', 'palica', 'kamen'], sopecny: ['kamen', 'kamen', 'palica'], skalnaty: ['kamen', 'kamen', 'palica'] }[o.biom]
    || ['palica', 'palica', 'kamen'];
  for (let k = 0; k < o.R * 0.6; k++) {
    const a = r() * 6.28, d = o.R * (0.45 + r() * 0.7);
    const x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, h = vyskaOstrova(o, x, z);
    const typ = h < 1.5 ? (r() < 0.4 ? 'musla' : r() < 0.6 ? 'palica' : 'kamen') : inland[Math.floor(r() * inland.length)];
    if (h > 0.25) pridaj(typ, x, z);
  }
}

// utrzok mapy vo flasi: lezi na plazi asi kazdeho tretieho ostrova (vlastne nahodne cisla, aby sa nic ine neposunulo)
function postavUtrzok(o, skupina, r) {
  const id = `${o.bx},${o.bz},mapa`;
  if (!PREDMETY.utrzok_mapy || o.R < 24 || r() > 0.35 || zobrate.has(id)) return;
  for (let pokus = 0; pokus < 12; pokus++) {
    const a = r() * 6.283;
    for (let d = o.R * 1.4; d > 0; d -= 1.5) {          // od mora dovnutra po prvu suchu plaz
      const x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, h = vyskaOstrova(o, x, z);
      if (h < 0.5) continue;
      if (h > 1.3) break;
      const [geo, mat] = PREDMETY.utrzok_mapy.model, m = new THREE.Mesh(geo, mat);
      m.position.set(x, h, z); m.rotation.y = r() * 6.283; m.castShadow = true;
      m.userData = { id, typ: 'utrzok_mapy' };
      skupina.add(m);
      return;
    }
  }
}

// pamiatky rucneho ostrova (ruiny, chatrc, vrak): modely + kolizne kruhy (ako uzly bez zberu)
const matCache = new Map();
const P_PAMIATKY = { ...P_ZAKLAD, THREE, matTeren,
  mat: (farba, o = {}) => { const k = farba + JSON.stringify(o); if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: farba, roughness: 0.9, envMapIntensity: 0.45, ...o })); return matCache.get(k); } };
function postavPamiatky(o, skupina, uzly) {
  if (!o.pamiatky) return;
  let v;
  try { v = o.pamiatky({ ...P_PAMIATKY, vyska: (x, z) => vyskaOstrova(o, o.x + x, o.z + z) }) || {}; }
  catch (e) { console.error('Pamiatky ostrova ' + o.id, e); return; }
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  for (const obj of v.objekty || []) {
    obj.traverse(m => { if (m.isMesh) { m.castShadow = m.castShadow !== false; m.receiveShadow = true; } });
    g.add(obj);
  }
  skupina.add(g);
  // nalezy: neviditelny bod v sude / debne, zbiera sa ako predmet zo zeme (raz, ulozi sa v `zobrate`)
  (v.nalezy || []).forEach(([lx, lz, typ, co], i) => {
    const id = `${o.bx},${o.bz},n${i}`;
    if (zobrate.has(id)) return;
    const m = new THREE.Object3D();
    m.position.set(o.x + lx, vyskaOstrova(o, o.x + lx, o.z + lz), o.z + lz);
    m.userData = { id, typ, text: `prehľadať ${co}` };
    skupina.add(m);
  });
  for (const [lx, lz, r, navyse] of v.kolizie || [])
    uzly.push({ id: `${o.bx},${o.bz},k${uzly.length}`, typ: 'pamiatka', x: o.x + lx, y: 0, z: o.z + lz, rKolizia: r, rZasah: 0, zniceny: false, casti: [], ...navyse });
}

function postavOstrov(o) {
  const skupina = new THREE.Group();
  o.plazH ??= (x, z) => hranicaPlaze(o, x, z);           // pre vegetaciu (trava zacina tam, kde konci plaz)
  const teren = postavTeren(o);
  skupina.add(teren);
  postavNaplaveniny(o, skupina, rng(o.seed * 6113 + 5));
  const uzly = postavVegetaciu(o, skupina, rng(o.seed * 7919 + 1), (x, z) => vyskaOstrova(o, x, z), zobrate);
  postavPredmety(o, skupina, rng(o.seed * 104729 + 3));
  postavUtrzok(o, skupina, rng(hash(o.bx, o.bz, SEED + 71)));
  postavPamiatky(o, skupina, uzly);
  return { skupina, teren, uzly };
}

export function initSvet(s) { scena = s; }

// Volat kazdy snimok: nahra najblizsiu chybajucu bunku (max 1 za snimok, aby hra nesekala)
function uvolni(kluc, z) {
  if (z) {
    scena.remove(z.skupina);
    uvolniVegetaciu(kluc);
    z.teren.geometry.dispose();                      // ostatne geometrie su zdielane
    z.skupina.traverse(m => { if (m.isInstancedMesh) m.dispose(); if (m.userData.vlastnaGeo) m.geometry.dispose(); });
  }
  nahrate.delete(kluc);
}

// dev rezim: zahodi vsetky nahrate ostrovy, postupne sa postavia znova (napr. po zmene hustoty vegetacie)
export function prestavSvet() { for (const [kluc, z] of [...nahrate]) uvolni(kluc, z); }

export function aktualizujSvet(x, z) {
  const bx = Math.floor(x / BUNKA), bz = Math.floor(z / BUNKA);
  let najlepsia = null, najmenej = Infinity;
  for (let i = -POLOMER_NAHRAVANIA; i <= POLOMER_NAHRAVANIA; i++) {
    for (let j = -POLOMER_NAHRAVANIA; j <= POLOMER_NAHRAVANIA; j++) {
      const kluc = (bx + i) + ',' + (bz + j);
      if (nahrate.has(kluc)) continue;
      const d = i * i + j * j;
      if (d < najmenej) { najmenej = d; najlepsia = [bx + i, bz + j, kluc]; }
    }
  }
  if (najlepsia) {
    const o = ostrovVBunke(najlepsia[0], najlepsia[1]);
    const zaznam = o ? postavOstrov(o) : null;
    if (zaznam) scena.add(zaznam.skupina);
    nahrate.set(najlepsia[2], zaznam);
  }
  for (const [kluc, z] of nahrate) {
    const [kx, kz] = kluc.split(',').map(Number);
    if (Math.abs(kx - bx) > POLOMER_NAHRAVANIA + 1 || Math.abs(kz - bz) > POLOMER_NAHRAVANIA + 1) uvolni(kluc, z);
  }
  return najlepsia === null;                             // true = vsetko okolo je nahrate
}

// uzly (stromy, kriky, balvany) ostrova v bunke, kde je bod
export function uzlyPri(x, z) {
  return nahrate.get(klucOstrova(x, z))?.uzly ?? [];
}

export function najblizsiPredmet(x, z, d = 2.0, typ = null) {
  let naj = null;
  const zaznam = nahrate.get(klucOstrova(x, z));
  if (!zaznam) return null;
  for (const m of zaznam.skupina.children) {
    if (!m.userData.typ || (typ && m.userData.typ !== typ)) continue;
    const v = Math.hypot(m.position.x - x, m.position.z - z);
    if (v < d) { d = v; naj = m; }
  }
  return naj;
}

// polozi predmet na zem (napr. loot z nepriatela); vrati false, ak tam nie je nahrata bunka
let dropId = 0;
export function polozPredmet(typ, x, z) {
  const zaznam = nahrate.get(klucOstrova(x, z));
  if (!zaznam || !PREDMETY[typ]) return false;
  const [geo, mat] = PREDMETY[typ].model;
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, Math.max(vyskaTerenu(x, z), 0.05), z);
  m.rotation.y = Math.random() * 6.28;
  m.castShadow = true;
  m.userData = { id: `d${Date.now().toString(36)}_${dropId++}`, typ };
  zaznam.skupina.add(m);
  return true;
}

export function zober(m) {
  zobrate.add(m.userData.id);
  m.parent.remove(m);
}

// Startovacie miesto: plaz na vychodnej strane startovacieho ostrova
export function startovaciaPozicia() {
  const o = ostrovVBunke(0, 0);
  if (o.start) {
    const [hx, hz] = o.start.hrac, [kx, kz] = o.start.kanoe;
    return { hrac: { x: o.x + hx, z: o.z + hz }, kanoe: { x: o.x + kx, z: o.z + kz } };
  }
  let x = o.x;
  while (vyskaOstrova(o, x, o.z) > 0.8) x += 1;
  const plaz = { x: x - 5, z: o.z };
  while (vyskaOstrova(o, x, o.z) > -1.0) x += 1;
  return { hrac: plaz, kanoe: { x: x + 2, z: o.z } };
}
