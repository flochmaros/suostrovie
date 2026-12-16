// Plynuly den a noc: kluce podla hodin + mapovanie cas -> hodina na jednom mieste.
// Bez Three.js (len cisla), aby to mohol importovat aj main.js / sloty.js.
//
// 1) CAS: den trva stale DEN_MINUT realnych minut, ale okolo vychodu a zapadu (6:00 a ~18:00) ide cas
//    pomalsie (sunset/sunrise ~4 realne minuty namiesto 2), zvysok dna rychlejsie. Tabulka T[hodina] = sekundy od polnoci.
// 2) KLUCE: kazdy riadok `KLUCE` = hodina + hodnoty svetla v tej chvili (denna strana, jasno). Medzi nimi sa
//    plynule interpoluje (cyklicky Catmull-Rom). Nocne hodnoty (mesiac, jasNoci, oblaky) si miesa pocasie.js
//    podla `nk` (vaha noci 0..1).

export const DEN_MINUT = 24;            // jeden herny den = 24 realnych minut
export const START_HODINA = 9;          // hra zacina o 9:00
const D_SEK = DEN_MINUT * 60;

// ---------- cas ----------
const KROK = 0.01, N = 2400;            // tabulka po 0.01 hodiny
const zvon = (h, c, sirka) => Math.exp(-(((h - c) / sirka) ** 2));
// rychlost casu v hodine h (1 = priemer pred normalizaciou): pomalsie okolo vychodu a zapadu
const POMALE = h => 1 - 0.68 * (zvon(h, 6.0, 1.8) + zvon(h, 18.1, 1.8));
const T = new Float64Array(N + 1);      // T[i] = sekundy od polnoci po hodinu i*KROK
{
  let s = 0; T[0] = 0;
  for (let i = 1; i <= N; i++) { s += 1 / POMALE((i - 0.5) * KROK); T[i] = s; }
  const k = D_SEK / s; for (let i = 0; i <= N; i++) T[i] *= k;
}
const sekDoH = h => { const x = Math.min(N - 1e-9, Math.max(0, h / KROK)), i = Math.floor(x); return T[i] + (T[i + 1] - T[i]) * (x - i); };
const hDoSek = s => {                   // inverzia: sekundy od polnoci -> hodina
  let lo = 0, hi = N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= s) lo = m; else hi = m; }
  return (lo + (s - T[lo]) / (T[lo + 1] - T[lo])) * KROK;
};
const T_START = sekDoH(START_HODINA);

let _cas = NaN, _vys = { hh: START_HODINA, hodina: START_HODINA, den: 1 };
/** cas (sekundy hry) -> { hh: hodiny od zaciatku 1. dna (24*(den-1)+hodina), hodina 0..24, den od 1 } */
export function hodinaZCasu(cas) {
  if (cas === _cas) return _vys;
  const ps = cas + T_START, k = Math.floor(ps / D_SEK), hod = hDoSek(ps - k * D_SEK);
  _cas = cas; _vys = { hh: k * 24 + hod, hodina: hod, den: k + 1 };
  return _vys;
}
export const hodinaHry = cas => hodinaZCasu(cas).hodina;
/** o kolko sekund hry treba posunut cas, aby bola dana hodina (najblizsie dopredu) */
export function sekundDoHodiny(cas, h) {
  const ps = cas + T_START, vCykle = ps - Math.floor(ps / D_SEK) * D_SEK;
  return ((sekDoH(((h % 24) + 24) % 24) - vCykle) % D_SEK + D_SEK) % D_SEK;
}
/** cislo noci: meni sa napoludnie, takze cela noc (aj po polnoci) ma jednu fazu mesiaca */
export const cisloNoci = cas => Math.floor((hodinaZCasu(cas).hh - 12) / 24);

// ---------- obloha (cisla pre pocasie.js) ----------
// e = vyska slnka (y smeroveho vektora): 0 = obzor, -0.13 ~ 18:30, -0.25 ~ 19:00, -0.37 ~ 19:30
export const OBLOHA = {
  hviezdy: { od: -0.05, po: -0.38 },        // od kedy sa objavia najjasnejsie / kedy vidno aj najslabsie
  vecernica: { odstup: 27, velkost: 11 },    // uhol od slnka (stupne): vecer za slnkom (zapad), rano pred nim (zornicka)
  pas: { tien: [0.11, 0.16, 0.30], ruz: [0.62, 0.30, 0.38], sila: 0.85 },   // tien Zeme + Venusin pas
  zore: { oranz: [1.0, 0.40, 0.10], ruz: [0.55, 0.17, 0.20], sila: 0.55 },  // nasvietene spodky oblakov
  mliecnaDraha: 0.045,
  // sumrak: Sky shader po zapade rychlo scernie, preto pridavame vlastny prechod (farby zen/obz z KLUCE + ziara nad slnkom)
  sumrak: { sila: 0.55, ziara: [0.95, 0.36, 0.10] },
};
// uhol mesiaca od slnka (stupne) podla fazy 0..7: nov pri slnku, spln oproti; kosaky o nieco blizsie k slnku
export const ODSTUP_MESIACA = [0, 40, 90, 135, 180, 225, 270, 320];

// ---------- kluce svetla ----------
const hex = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
// skalarne: nk vaha noci (0 den .. 1 noc) | d "denna jasnost" (0..1) | tw sirka teplého sumraku | sk sila slnka (x3.2) | mk sila mesiaca | hi hemi | ex expozicia
// farby: sun, hemi, gnd, fog, obz (obzor vody), zen (zenit vody), amb (oblaky)
const NOC = { nk: 1, d: 0, tw: 0, sk: 0, mk: 1, sun: 0x8fa8e0, hemi: 0x1b2a55, gnd: 0x0c0e14, hi: 0.42, fog: 0x070c18, obz: [0.01, 0.015, 0.035], zen: [0.004, 0.008, 0.025], amb: [0.012, 0.02, 0.045], ex: 0.72 };
const KLUCE = [
  { h: 0, ...NOC },
  { h: 4.0, ...NOC },
  { h: 5.0, nk: 0.78, d: 0.08, tw: 0.3, sk: 0, mk: 0.3, sun: 0x8fa8e0, hemi: 0x3a4f8a, gnd: 0x1a1c2a, hi: 0.5, fog: 0x1c2a4a, obz: [0.10, 0.14, 0.28], zen: [0.03, 0.06, 0.16], amb: [0.08, 0.10, 0.20], ex: 0.85 },       // modra hodina
  { h: 5.75, nk: 0.36, d: 0.2, tw: 0.7, sk: 0, mk: 0, sun: 0xff8a40, hemi: 0x7a7fb0, gnd: 0x3a3040, hi: 0.55, fog: 0x8a7a9a, obz: [0.55, 0.38, 0.45], zen: [0.12, 0.14, 0.32], amb: [0.30, 0.22, 0.28], ex: 0.8 },     // prve svetlo
  { h: 6.25, nk: 0.1, d: 0.45, tw: 1, sk: 0.22, mk: 0, sun: 0xff8a40, hemi: 0xffb08a, gnd: 0x8a6a4a, hi: 0.55, fog: 0xf0a070, obz: [0.9, 0.5, 0.35], zen: [0.22, 0.2, 0.42], amb: [0.55, 0.3, 0.28], ex: 0.76 }, // vychod
  { h: 7.0, nk: 0, d: 0.8, tw: 0.55, sk: 0.5, mk: 0, sun: 0xffc080, hemi: 0xffd8b0, gnd: 0xc0a070, hi: 0.62, fog: 0xe8c8a0, obz: [0.85, 0.7, 0.6], zen: [0.2, 0.34, 0.65], amb: [0.5, 0.46, 0.5], ex: 0.74 }, // zlata hodina rano
  { h: 8.5, nk: 0, d: 1, tw: 0.1, sk: 0.8, mk: 0, sun: 0xffe2b8, hemi: 0xb8dcff, gnd: 0xc9a86a, hi: 0.68, fog: 0xa8d8e8, obz: [0.62, 0.78, 0.9], zen: [0.16, 0.38, 0.72], amb: [0.5, 0.56, 0.66], ex: 0.7 },       // dopoludnie
  { h: 11.0, nk: 0, d: 1, tw: 0, sk: 0.95, mk: 0, sun: 0xfff0d4, hemi: 0xb0dcff, gnd: 0xc9a86a, hi: 0.7, fog: 0xa2d8ee, obz: [0.6, 0.79, 0.93], zen: [0.14, 0.36, 0.75], amb: [0.5, 0.56, 0.68], ex: 0.7 },
  { h: 12.5, nk: 0, d: 1, tw: 0, sk: 1, mk: 0, sun: 0xfff6e8, hemi: 0xa8d4ff, gnd: 0xbba070, hi: 0.7, fog: 0x9fd8f0, obz: [0.6, 0.8, 0.95], zen: [0.12, 0.34, 0.78], amb: [0.5, 0.57, 0.7], ex: 0.68 },     // ostre poludnie
  { h: 14.5, nk: 0, d: 1, tw: 0, sk: 0.98, mk: 0, sun: 0xffecd0, hemi: 0xb4d8f4, gnd: 0xc4a468, hi: 0.69, fog: 0xaad6e4, obz: [0.63, 0.78, 0.9], zen: [0.15, 0.37, 0.72], amb: [0.5, 0.56, 0.66], ex: 0.7 },
  { h: 16.5, nk: 0, d: 1, tw: 0.15, sk: 0.85, mk: 0, sun: 0xffd4a0, hemi: 0xc8d8e8, gnd: 0xd0a860, hi: 0.66, fog: 0xc8d4c8, obz: [0.75, 0.72, 0.7], zen: [0.18, 0.34, 0.62], amb: [0.52, 0.5, 0.56], ex: 0.72 }, // teple popoludnie
  { h: 17.5, nk: 0, d: 0.85, tw: 0.7, sk: 0.55, mk: 0, sun: 0xffa860, hemi: 0xffc298, gnd: 0xc08850, hi: 0.6, fog: 0xf0b888, obz: [0.92, 0.6, 0.4], zen: [0.22, 0.28, 0.55], amb: [0.55, 0.38, 0.34], ex: 0.74 }, // zlata hodina vecer
  { h: 18.1, nk: 0.1, d: 0.5, tw: 1, sk: 0.1, mk: 0, sun: 0xff7a38, hemi: 0xffa07a, gnd: 0x8a5a40, hi: 0.52, fog: 0xf0905f, obz: [0.95, 0.45, 0.3], zen: [0.26, 0.2, 0.42], amb: [0.55, 0.3, 0.28], ex: 0.78 },     // zapad
  { h: 18.45, nk: 0.3, d: 0.25, tw: 0.9, sk: 0, mk: 0.1, sun: 0xff7a38, hemi: 0xb07890, gnd: 0x40303a, hi: 0.5, fog: 0x7a5a78, obz: [0.55, 0.3, 0.38], zen: [0.10, 0.10, 0.28], amb: [0.28, 0.18, 0.26], ex: 0.82 },    // dozvuky
  { h: 19.4, nk: 0.78, d: 0.06, tw: 0.3, sk: 0, mk: 0.5, sun: 0x8fa8e0, hemi: 0x3a4f8a, gnd: 0x1a1c2a, hi: 0.5, fog: 0x1c2a4a, obz: [0.10, 0.14, 0.28], zen: [0.03, 0.06, 0.16], amb: [0.08, 0.10, 0.20], ex: 0.85 },       // modra hodina
  { h: 20.75, ...NOC },
];
const SKAL = ['nk', 'd', 'tw', 'sk', 'mk', 'hi', 'ex'], FARBY = ['sun', 'hemi', 'gnd', 'fog', 'obz', 'zen', 'amb'];
const NK = SKAL.length + FARBY.length * 3;            // pocet kanalov
const KAN = KLUCE.map(k => {
  const v = SKAL.map(s => k[s]);
  for (const f of FARBY) v.push(...(Array.isArray(k[f]) ? k[f] : hex(k[f])));
  return v;
});
// cyklicke body (pridane predchadzajuci a nasledujuci cez polnoc)
const M = KLUCE.length;
const cas_k = i => KLUCE[((i % M) + M) % M].h + 24 * Math.floor(i / M);
const kan_k = i => KAN[((i % M) + M) % M];

/** hodnoty svetla v danej hodine (objekt sa znovupouziva): skalary + farby ako [r,g,b] */
export const K = { sun: [0, 0, 0], hemi: [0, 0, 0], gnd: [0, 0, 0], fog: [0, 0, 0], obz: [0, 0, 0], zen: [0, 0, 0], amb: [0, 0, 0] };
export function krivky(hodina) {
  let i = 0; const h = ((hodina % 24) + 24) % 24;
  while (i < M - 1 && KLUCE[i + 1].h <= h) i++;
  // segment i .. i+1 (i+1 moze byt cez polnoc)
  const t0 = cas_k(i), t1 = cas_k(i + 1), tm = cas_k(i - 1), tp = cas_k(i + 2), w = t1 - t0, u = (h - t0) / w;
  const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const a = kan_k(i - 1), b = kan_k(i), c = kan_k(i + 1), d = kan_k(i + 2);
  const o = new Array(NK);
  for (let j = 0; j < NK; j++) {
    const m0 = (c[j] - a[j]) / (t1 - tm) * w, m1 = (d[j] - b[j]) / (tp - t0) * w;
    o[j] = h00 * b[j] + h10 * m0 + h01 * c[j] + h11 * m1;
    // nikdy nevyletiet mimo rozsah susednych klucov (Catmull-Rom by mohol prestrelit)
    const lo = Math.min(b[j], c[j]), hi = Math.max(b[j], c[j]);
    o[j] = Math.min(hi, Math.max(lo, o[j]));
  }
  SKAL.forEach((s, j) => { K[s] = o[j]; });
  FARBY.forEach((f, j) => { const p = SKAL.length + j * 3; K[f][0] = o[p]; K[f][1] = o[p + 1]; K[f][2] = o[p + 2]; });
  return K;
}
