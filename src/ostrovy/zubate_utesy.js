// Zubate utesy (pasmo 4) - dlhy pas ostrych skal medzi Pristavom a Ciernym zubom: nebezpecna skratka.
// Diagonalny hreben (SSV -> JJZ) zo zubov a skalnych ihiel, medzi nimi klukaty priechod s kamennym oblukom.
// Dva skalne ostrovy: severny so zrucaninou stareho strazneho svetla (piráti ho zhasli), juzny so skrytou ciernou
// plazou, pasarackou skrysou a truhlicou. Skaly pod hladinou, ktore trhaju trup: src/utesy.js (pas 'zubate', os OS).
// API: src/ostrovy/index.js
import { smooth, lerp, fbm, noise, ridge, distUsecka } from './pomoc.js';
import * as R from './p4_vychod_rekvizity.js';

const SEED = 4404;
const OS = [[75, -195], [20, -70], [-20, 60], [-85, 190]];   // os hrebena (lokalne)
// skalne zuby nad vodou: [x, z, polomer, vyska]
const ZUBY = [[88, -196, 15, 22], [60, -172, 10, 11], [22, -132, 9, 15], [66, -92, 11, 18], [8, -86, 11, 16], [34, -46, 13, 11], [-8, -34, 11, 19],
  [-26, 46, 15, 26], [-2, 72, 8, 9], [-34, 98, 9, 12], [-86, 186, 13, 12], [-100, 214, 9, 18], [100, -138, 8, 8], [-70, 62, 8, 7], [-112, 132, 7, 11]];
// ostrovy s rovinou: [x, z, polomer, vyska roviny]
const SVETLO = [50, -128, 34, 11];             // severny ostrov so zrucaninou svetla
const SKRYSA = [-58, 140, 42, 7];              // juzny ostrov so skrytou plazou
const PLAZ = [-80, 137];                       // zatocinka na zapadnej strane juzneho ostrova
const TRUHLA = [-62, 139];
const RUINA = [52, -130];
// skalne ihly v mori (modely): [x, z, polomer, vyska]
const IHLY = [[104, -168, 4, 13], [36, -182, 3, 9], [84, -112, 3.4, 12], [-26, -100, 4.5, 15], [-4, -62, 2.6, 7], [54, -18, 4, 14], [24, -14, 2.4, 6],
  [-52, -8, 5, 18], [12, 36, 3, 10], [26, 70, 4.2, 13], [-58, 38, 3.2, 8], [-4, 112, 4, 14], [-20, 150, 3, 9], [-118, 108, 3.6, 9], [-34, 188, 5, 16],
  [-126, 184, 3, 7], [112, -204, 3.4, 10], [-134, 220, 4, 12], [124, -108, 3, 6]];

const vyskaTer = (x, z) => {
  const n = fbm(x * 0.02, z * 0.02, SEED);                             // 3x noise
  let d = 999;
  for (let i = 1; i < OS.length; i++) d = Math.min(d, distUsecka(x, z, ...OS[i - 1], ...OS[i]));
  let h = -4.8 + 2.6 * n - Math.max(0, d - 48) * 0.4;                  // plytka lavica pod hrebenom
  if (h < -24 && d > 110) return h;
  const ryhy = ridge(x * 0.11, z * 0.11, SEED + 3);                    // zvisle ryhy v skalach (1x noise)
  for (const [zx, zz, zr, zv] of ZUBY) {
    const u = Math.hypot(x - zx, z - zz) / zr + 0.34 * n;
    if (u < 1.6) h = Math.max(h, u < 1 ? 0.4 + zv * Math.pow(1 - u, 0.62) * (0.72 + 0.38 * ryhy) : 0.4 - (u - 1) * 13);
  }
  for (const [ox, oz, r, v] of [SVETLO, SKRYSA]) {
    const dd = Math.hypot(x - ox, z - oz) + 9 * n;
    if (dd > r * 1.5) continue;
    const zaklad = dd < r ? 1.2 : 1.2 - (dd - r) * 0.6;
    h = Math.max(h, zaklad + (v - 1.2) * smooth(r * 0.86, r * 0.56, dd) * (0.9 + 0.14 * ryhy));
  }
  // severny ostrov: rovina pre zrucaninu
  const ds = Math.hypot(x - RUINA[0], z - RUINA[1]);
  if (ds < 16) h = lerp(h, SVETLO[3], smooth(16, 8, ds));
  // juzny ostrov: zatocinka s ciernou plazou vyrezana zo zapadu
  const dp = Math.hypot(x - PLAZ[0], (z - PLAZ[1]) * 1.15);
  const dk = distUsecka(x, z, PLAZ[0], PLAZ[1], -165, 128);
  if (dp < 34 || dk < 22) {
    // dno: more na zapade, smerom na vychod stupa plaz
    const g = Math.max(-3.2, Math.min(1.7, -0.5 + (x - PLAZ[0]) * 0.1));
    const w = Math.max(smooth(30, 17, dp), smooth(20, 9, dk) * smooth(-62, -76, x));
    h = lerp(h, g, w);
  }
  const dt = Math.hypot(x - TRUHLA[0], z - TRUHLA[1]);
  if (dt < 10) h = lerp(h, 1.6, smooth(10, 4, dt));
  return h;
};

export default {
  meno: 'Zubaté útesy', podnadpis: 'Nebezpečná skratka', biom: 'skalnaty', R: 175, ext: 260, H: 22, seed: SEED,
  farby: { tr: [0x76c244, 0x52a238], piesok: 0xb9ad95, dno: 0x6c7268, skala: 0x68737f, hl: 0x5c5a58, hlPrah: 0.3, plaz: 1.3 },
  farba(x, z, h, f) {
    // vacsina brehov je cierny sopecny piesok
    const c = smooth(-0.35, 0.05, noise(x * 0.018, z * 0.018, 12) + smooth(60, 25, Math.hypot(x - PLAZ[0], z - PLAZ[1])));
    if (c > 0) R.primiesaj(f.piesok, R.CIERNY_PIESOK, c * 0.9 * smooth(-4, -0.5, h));
  },

  vyska: vyskaTer,

  vegetacia: {
    zony: {
      brehy: { balvan: 0.35, kamienky: 1.2, trava: 2, aloe: 0.12, palma: 0.1 },
      lucka: { trava: 28, kvet: 0.9, aloe: 0.35, ker: 0.35, bobule: 0.25, balvan: 0.12, kamienky: 0.6, ibistek: 0.12 },
      haj: { palma: 0.45, strom: 0.5, ker: 0.4, papradie: 0.9, trava: 14, huba: 0.2, spiral: 0.15 },
    },
    zona(x, z, h, P) {
      if (h < 0.8) return null;
      if (Math.hypot(x - RUINA[0], z - RUINA[1]) < 8 || Math.hypot(x - TRUHLA[0], z - TRUHLA[1]) < 4.5) return null;
      if (h < 2.8) return 'brehy';
      return P.noise(x * 0.045, z * 0.045, 49) > 0.03 ? 'haj' : 'lucka';
    },
  },

  predmety: {
    nahodne: ['kamen', 'kamen', 'palica', 'musla'], pocet: 60,
    pevne: [['nacrt', -60.6, 139.8], ['zlata_minca', -61, 137.8], ['zlata_minca', -60.2, 138.8], ['lano', -65, 134], ['lano', -64, 145], ['utrzok_mapy', 55, -127],
      ['stary_kompas', 54, -132], ['drevo', -66, 133], ['drevo', 49, -124]],
  },
  os: OS,                                               // utesy.js: pas skal pozdlz hrebena
  teleport: [-68, 139],
  pamiatkyNahlad: [[4, 12, 25, 'priechod + oblúk'], [RUINA[0], RUINA[1], 8, 'zrúcanina svetla'], [TRUHLA[0], TRUHLA[1], 6, 'skrýša']],

  pamiatky(P) {
    const S = R.stavebnica(P), T = S.T, v = (x, z) => P.vyska(x, z);

    IHLY.forEach(([x, z, r, h], i) => R.skalnyStlp(S, x, z, r, h, { ciapka: i % 3 !== 1, naklon: (i % 4) * 0.035 }));
    // ostre skalne hroty na vrcholoch zubov (silueta)
    for (const [x, z, r, h] of ZUBY) {
      // skalne bloky trciace zo svahov (rozbiju hladky teren) a ostry hrebienok na vrchole
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4 + S.r(), d = i < 4 ? r * 0.16 * S.r() : r * (0.2 + S.r() * 0.62), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = v(px, pz);
        if (y < 0.8) continue;
        const k = 0.9 + S.r() * r * 0.13;
        R.balvan(S, px, y - k * 0.15, pz, k, ['skala', 'skalaT', 'skala', 'skalaS'][i % 4], i < 4 ? 2.1 : 1.25);
        if (i % 7 === 5) R.balvan(S, px, y + k * 1.05, pz, k * 0.7, 'mach', 0.32);
      }
      S.kol(x, z, r * 0.35);
      for (let i = 0; i < 7; i++) {                              // balvany pri pate
        const a = i / 7 * 6.283 + S.r(), d = r * (0.95 + S.r() * 0.4);
        R.balvan(S, x + Math.cos(a) * d, -0.2 + S.r() * 0.5, z + Math.sin(a) * d, 0.9 + S.r() * 1.5, i % 2 ? 'skalaT' : 'skala');
      }
    }
    // kamenny obluk nad priechodom (pas 'zubate' v utesy.js nechava cestu volnu)
    R.kamennyObluk(S, -8, -4, 6, 30, 17, 3.2);

    // ===== zrucanina stareho strazneho svetla =====
    {
      const [x, z] = RUINA, y = v(x, z);
      // valcova veza z kamennych blokov, jedna strana zrutena
      for (let rad = 0; rad < 11; rad++) {
        const rr = 3.4 - rad * 0.09;
        for (let i = 0; i < 16; i++) {
          const a = i / 16 * 6.283 + (rad % 2) * 0.196;
          const vyrez = Math.cos(a - 2.3);                       // zrutena strana
          if (rad > 3 && vyrez > 1.25 - rad * 0.14) continue;
          if (rad < 3 && Math.cos(a - 2.9) > 0.9) continue;     // dvere
          S.box(['skala', 'skalaS', 'skala', 'skalaT'][(i + rad * 3) % 4], 0.62, 0.72, 1.32, x + Math.cos(a) * rr, y + 0.3 + rad * 0.7, z + Math.sin(a) * rr, 0, -a + (S.r() - 0.5) * 0.08, 0);
        }
      }
      for (let a = 0; a < 6.28; a += 0.45) if (Math.cos(a - 2.9) < 0.85) S.kol(x + Math.cos(a) * 3.3, z + Math.sin(a) * 3.3, 0.65);
      // rozpadnuty kos svetla na vrchu a zhasnuty popol
      S.kus('hrdza', new T.CylinderGeometry(1.2, 0.7, 1.1, 8, 1, true), x - 0.8, y + 8.1, z - 1.2, 0.3, 0, 0.35);
      S.kus('uhlie', new T.CylinderGeometry(0.9, 0.9, 0.2, 8), x - 0.8, y + 7.9, z - 1.2, 0.3, 0, 0.35);
      // spadnute bloky a mach
      for (let i = 0; i < 18; i++) {
        const a = 2.3 + (S.r() - 0.5) * 1.6, d = 4.5 + S.r() * 5, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        S.box(i % 2 ? 'skala' : 'skalaS', 1.1, 0.6, 0.65, px, v(px, pz) + 0.22, pz, S.r() * 0.6, S.r() * 6, S.r() * 0.6);
      }
      for (let i = 0; i < 6; i++) R.balvan(S, x + Math.cos(i * 1.1) * 3.4, y + 0.7 + (i % 3) * 1.6, z + Math.sin(i * 1.1) * 3.4, 0.55, 'mach', 0.7);
      R.vlajka(S, x + 6, v(x + 6, z - 3), z - 3, 5, 'cervena', 0.7);            // piratska znacka
      R.sud(S, x - 5, z + 2); R.bedna(S, x - 4.6, z + 3.4, 0.7);
      R.veternaPalma(S, x + 9, z + 4, 0.5, 6);
    }

    // ===== skrysa na juznom ostrove: plachta, truhlica, sudy, vyplavene zvysky =====
    {
      R.truhla(S, TRUHLA[0], TRUHLA[1], -1.57);
      R.pristresok(S, TRUHLA[0] + 1.5, TRUHLA[1] - 6.5, -0.5, 3.2, 2.6, 'plachtaC');
      R.ohnisko(S, TRUHLA[0] - 5, TRUHLA[1] + 5, false);
      for (const [px, pz] of [[-60, 143], [-59, 141.8], [-61.4, 144]]) R.sud(S, px, pz);
      R.bedna(S, -61, 134.5, 0.4); R.bedna(S, -62.3, 133.6, 1.2, 0.8);
      R.lucerna(S, -64.5, 142, 2);
      R.molo(S, -76, 137, -94, 135, 1.8, 0.8);
      R.vrak(S, { x: -92, z: 150, y: -1.4, ry: 0.35, naklon: 0.7, d: 11, casti: 'predok', stazen: false });
      R.veternaPalma(S, -70, 122, 3.6, 6.5);
      R.veternaPalma(S, -72, 153, 2.6, 5.5);
    }

    // ===== lode, ktore skratku neprezili =====
    R.vrak(S, { x: 46, z: -62, y: 0.6, ry: 0.5, naklon: 0.45, sklon: 0.32, d: 22, casti: 'cely' });      // nabodnuta na skale
    R.vrak(S, { x: -44, z: 18, y: -1.9, ry: -1.1, naklon: -0.6, d: 17, casti: 'rebra', plachta: false });
    R.vrak(S, { x: 16, z: 94, y: -2.6, ry: 2.2, naklon: 0.35, sklon: -0.18, d: 18, casti: 'zad' });
    R.potopenyStazen(S, 70, -44, 5, 0.3, 1);
    R.potopenyStazen(S, -64, 84, 4, -0.35, 2.4);
    R.potopenyStazen(S, 44, 22, 3.4, 0.4, 0.4);
    R.kotva(S, 30, -112, 1.4, 1.3);

    return S.hotovo();
  },
};
