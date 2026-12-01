// Cintorin lodi (pasmo 4) - rozlahla tyrkysova plytcina plna vrakov: sem more nanasa lode, ktore v tme narazili na utesy.
// Uprostred skalnaty ostrovcek Vrakovisko s taborom lupicov vrakov a vyhliadkou, na severe obrovska galeona prelomena
// na dve polovice (truhlica v kajute), vsade zhrdzavene zelezo (predmet zelezo_z_vrakov - jedine tu).
// Piesocne kosy: na severe biele, na juhu cierne. Cez plytcinu vedu hlbsie ryhy pre lode. API: src/ostrovy/index.js
import { smooth, lerp, fbm, noise, ridge, distUsecka, rng } from './pomoc.js';
import * as R from './p4_vychod_rekvizity.js';

const SEED = 4505;
const KOSY = [[-130, -50, -40, -100, 17], [30, 36, 150, 72, 20], [-70, 118, 14, 160, 14], [92, -112, 140, -62, 13], [-180, 66, -142, 22, 11], [-20, -150, 40, -172, 12]];
// skalnate ostrovceky: [x, z, polomer, vyska]
const OSTROVCEKY = [[-34, 2, 52, 15], [132, -78, 30, 10], [-96, 150, 24, 8], [168, 96, 20, 12]];
const GALEONA = [34, 52];                      // stred prelomenej galeony (na velkej kose)
// miesta mensich vrakov: [x, z, natocenie, dlzka, naklon, casti]
const VRAKY = [[-112, -66, 0.4, 24, 0.35, 'cely'], [26, -62, 2.1, 18, -0.5, 'rebra'], [96, 6, -0.9, 27, 0.62, 'cely'],
  [-30, 76, 1.4, 19, 0.25, 'zad'], [-130, 54, -2.2, 16, -0.4, 'predok'], [62, 128, 0.1, 22, 0.55, 'cely'],
  [158, -18, 1.8, 17, -0.3, 'rebra'], [-44, -152, -0.5, 25, 0.45, 'cely'], [122, 152, 2.6, 15, -0.6, 'rebra'],
  [-170, -14, 0.9, 18, 0.5, 'zad'], [72, -158, -2.5, 16, 0.3, 'predok'], [-8, 188, 2.9, 20, -0.35, 'cely'], [78, -44, 0.8, 13, 0.9, 'rebra']];
const STAZNE = [[-150, 100, 5.5, 0.18, 0.3], [60, -100, 4, -0.3, 1.2], [180, 34, 6, 0.25, 2.2], [-70, -190, 4.5, -0.2, 0.8], [30, 100, 3.2, 0.4, 2.8],
  [-110, 8, 5, -0.15, 1.7], [112, -130, 3.5, 0.3, 0.1], [40, 190, 4.8, -0.22, 2]];
const STLPY = [[-214, -90, 6, 14], [-230, -52, 3.5, 7], [196, -128, 5, 12], [212, 150, 6.5, 16], [-182, 166, 4, 9], [96, 214, 3.5, 6]];
const TABOR = [-24, 14];                       // tabor lupicov na Vrakovisku
const VRCH = [-48, -8];                        // vyhliadka
const TRUHLA = [18, 54];                       // truhlica pri zadnej polovici galeony

const vyskaTer = (x, z) => {
  const n = fbm(x * 0.011, z * 0.011, SEED);                           // 3x noise
  const t = 1 - Math.hypot(x / 1.15, z) / 232 + 0.2 * n;
  let h;
  if (t < 0) { const s = -t; h = -2.4 - (s * 26 + s * s * 90); if (h < -22) return h; }
  else {
    const ryha = smooth(0.8, 0.97, ridge(x * 0.012, z * 0.012, SEED + 6));   // 1x noise
    h = -1.45 + 0.65 * noise(x * 0.05, z * 0.05, SEED + 8) - 2.0 * ryha - 0.9 * smooth(0.12, 0, t);
  }
  for (const [ax, az, bx, bz, w] of KOSY) {
    const d = distUsecka(x, z, ax, az, bx, bz) + 5 * n;
    if (d < w * 2) h = Math.max(h, 1.75 - (d / w) * (d / w) * 1.75);
  }
  for (const [ox, oz, r, v] of OSTROVCEKY) {
    const d = Math.hypot(x - ox, z - oz) + 8 * n;
    if (d > r * 1.7) continue;
    // piesocny lem, nad nim strmy skalny stupen a zelena nahorna plosina
    const lem = 1.6 - Math.pow(d / (r * 1.12), 4) * 1.6;
    const hrb = ridge(x * 0.075, z * 0.075, SEED + 12);                // 1x noise: rozoklany okraj
    const plosina = v * (0.8 * smooth(r * 0.82, r * 0.68, d - 7 * hrb + 3) + 0.2 * smooth(r * 0.6, r * 0.1, d)) * (0.88 + 0.2 * hrb);
    h = Math.max(h, lem + plosina);
  }
  // rovne miesta: tabor a vyhliadka
  const dt = Math.hypot(x - TABOR[0], z - TABOR[1]);
  if (dt < 17) h = lerp(h, 9, smooth(17, 9, dt));
  const dv = Math.hypot(x - VRCH[0], z - VRCH[1]);
  if (dv < 14) h = lerp(h, 17, smooth(14, 6, dv));
  return h;
};

// predmety: zelezo z vrakov okolo kazdeho vraku (na dne aj na kosach) + poklad pri galeone
const rr = rng(SEED + 20), PEVNE = [];
const rozhod = (x, z, n, r0, r1) => {
  for (let i = 0, najdene = 0; i < n * 14 && najdene < n; i++) {
    const a = rr() * 6.283, d = r0 + rr() * (r1 - r0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const h = vyskaTer(px, pz);
    if (h < -2.2 || h > 2) continue;
    PEVNE.push(['zelezo_z_vrakov', +px.toFixed(1), +pz.toFixed(1)]); najdene++;
  }
};
for (const [x, z, , d] of VRAKY) rozhod(x, z, 3, d * 0.2, d * 0.65);
rozhod(GALEONA[0], GALEONA[1], 12, 5, 24);
rozhod(TABOR[0], TABOR[1], 0, 4, 9);
PEVNE.push(['zelezo_z_vrakov', -17, 19], ['zelezo_z_vrakov', -16, 20], ['zelezo_z_vrakov', -18, 21], ['lano', -30, 22], ['lano', -29, 23], ['drevo', -19, 6], ['drevo', -18.2, 7],
  ['nacrt', TRUHLA[0] + 1.3, TRUHLA[1] + 0.6], ['zlata_minca', TRUHLA[0] + 1.2, TRUHLA[1] - 0.5], ['zlata_minca', TRUHLA[0] + 1.7, TRUHLA[1]],
  ['stary_kompas', VRCH[0] + 1.5, VRCH[1] + 1], ['utrzok_mapy', VRCH[0] + 2.2, VRCH[1] - 0.6], ['lano', 134, -78], ['lano', -96, 150], ['zlata_minca', -46, -10]);

export default {
  meno: 'Cintorín lodí', podnadpis: 'Plytčina plná vrakov', biom: 'plytcina', R: 220, ext: 370, H: 17, seed: SEED,
  farby: { tr: [0x7cc846, 0x57a83a], piesok: 0xf0e0b4, dno: 0xcfc59e, skala: 0x77828f, plaz: 1.35 },
  vraky: VRAKY.map(v => v.slice(0, 5)),
  farba(x, z, h, f) {
    const c = smooth(55, 120, z + noise(x * 0.02, z * 0.02, 9) * 60);          // juh = cierny sopecny piesok
    if (c > 0) R.primiesaj(f.piesok, R.CIERNY_PIESOK, c * 0.88 * smooth(-4.5, -0.6, h));
  },

  vyska: vyskaTer,

  vegetacia: {
    zony: {
      kosa: { palma: 0.28, trava: 4, kamienky: 0.5, ker: 0.05, aloe: 0.05 },
      luka: { trava: 28, kvet: 0.8, ker: 0.3, aloe: 0.3, bobule: 0.2, palma: 0.2, ibistek: 0.1, balvan: 0.1, hibiskus: 0.1 },
      haj: { strom: 0.6, palma: 0.45, ker: 0.4, papradie: 0.8, trava: 14, huba: 0.2, monstera: 0.2, bobule: 0.15 },
      skaly: { balvan: 0.4, kamienky: 1.2, trava: 5, aloe: 0.2 },
    },
    zona(x, z, h, P) {
      if (h < 0.55) return null;
      if (Math.hypot(x - TABOR[0], z - TABOR[1]) < 10 || Math.hypot(x - VRCH[0], z - VRCH[1]) < 6) return null;
      if (Math.hypot(x - TRUHLA[0], z - TRUHLA[1]) < 4) return null;
      if (h < 1.9) return 'kosa';
      if (h < 3.4) return 'skaly';
      return P.noise(x * 0.04, z * 0.04, 47) > 0.02 ? 'haj' : 'luka';
    },
  },

  predmety: { nahodne: ['palica', 'palica', 'musla', 'kamen', 'drevo'], pocet: 300, pevne: PEVNE },
  teleport: [4, 40],
  pamiatkyNahlad: [...VRAKY.map(([x, z, , d]) => [x, z, d / 2, '']), [GALEONA[0], GALEONA[1], 24, 'galeóna + truhla'], [TABOR[0], TABOR[1], 9, 'tábor lupičov'], [VRCH[0], VRCH[1], 6, 'vyhliadka']],

  pamiatky(P) {
    const S = R.stavebnica(P), T = S.T, v = (x, z) => P.vyska(x, z);

    // ===== male a stredne vraky + zhrdzavene zelezo okolo =====
    VRAKY.forEach(([x, z, ry, dl, naklon, casti], i) => {
      const d = dl * 1.25;
      R.vrak(S, { x, z, ry, d, naklon, casti, stazen: i % 4 !== 1, plachta: i % 2 === 0 });
      const c = Math.cos(ry), s = Math.sin(ry);
      R.kopaZeleza(S, x + s * d * 0.3 + c * 2, z + c * d * 0.3 - s * 2, 0.9);
      for (let k = 0; k < 3; k++) {
        const px = x + (S.r() - 0.5) * d * 1.4, pz = z + (S.r() - 0.5) * d * 1.4;
        if (k === 0) R.sud(S, px, pz, { lezi: true, ry: S.r() * 6, y: Math.max(v(px, pz) + 0.35, -0.1) });
        else S.box(k % 2 ? 'staré' : 'tmave', 2 + S.r() * 3, 0.14, 0.34, px, Math.max(v(px, pz) + 0.1, -0.05), pz, 0, S.r() * 6, (S.r() - 0.5) * 0.15);
      }
    });
    STAZNE.forEach(([x, z, vys, naklon, ry]) => R.potopenyStazen(S, x, z, vys, naklon, ry));

    // ===== velka galeona prelomena na dve polovice (medzi nimi sa da prejst) =====
    {
      const [x, z] = GALEONA;
      R.vrak(S, { x: x - 19, z: z - 7, ry: 0.22, naklon: 0.24, sklon: -0.05, d: 36, casti: 'zad' });
      R.vrak(S, { x: x + 16, z: z + 11, ry: -0.34, naklon: -0.5, sklon: 0.1, d: 36, casti: 'predok' });
      for (let i = 0; i < 26; i++) {
        const px = x + (S.r() - 0.5) * 22, pz = z + (S.r() - 0.5) * 22;
        S.box(['staré', 'tmave', 'drevo'][i % 3], 1.2 + S.r() * 3, 0.12, 0.32, px, v(px, pz) + 0.07, pz, 0, S.r() * 6, (S.r() - 0.5) * 0.2);
      }
      // zlomeny hlavny stazen lezi krizom cez kosu
      S.tyc('tmave', x - 6, v(x - 6, z + 12) + 0.3, z + 12, x + 14, v(x + 14, z - 7) + 1.2, z - 7, 0.42, 7, 0.25);
      for (const [px, pz] of [[x + 2, z - 9], [x - 12, z + 8], [x + 9, z + 2]]) R.kopaZeleza(S, px, pz, 1.3);
      // dela, ktore sa zosunuli z paluby
      for (const [px, pz, a] of [[x - 4, z + 7, 0.6], [x + 5, z - 4, 2.4], [x - 9, z - 1, 1.5]]) {
        const y = v(px, pz) + 0.35, cx = Math.cos(a), cz = Math.sin(a);
        S.tyc('zelezo', px - cx * 1.1, y, pz - cz * 1.1, px + cx * 1.2, y + 0.25, pz + cz * 1.2, 0.38, 9, 0.24);
        S.kus('hrdza', new T.TorusGeometry(0.28, 0.07, 4, 10), px + cx * 1.2, y + 0.25, pz + cz * 1.2, 0, Math.PI / 2 - a, 0);
        S.kol(px, pz, 0.8);
      }
      R.truhla(S, TRUHLA[0], TRUHLA[1], 1.5);
      R.sud(S, TRUHLA[0] - 1, TRUHLA[1] + 1.8); R.lucerna(S, TRUHLA[0] + 0.2, TRUHLA[1] - 1.8, 2);
      R.kotva(S, x + 30, z + 2, 0.5, 2.2);
    }

    // ===== tabor lupicov vrakov na Vrakovisku: zeriav, hromady zeleza, pristresok =====
    {
      const [x, z] = TABOR, y = v(x, z);
      R.ohnisko(S, x, z);
      R.pristresok(S, x - 5.5, z + 6, 2.45, 3.6, 2.8, 'plachtaC');
      R.vlajka(S, x + 5, v(x + 5, z - 4), z - 4, 6.5, 'cervena', 2.4);
      for (const [px, pz, s] of [[x + 7, z + 5, 1.6], [x + 8.5, z + 7, 1.1]]) R.kopaZeleza(S, px, pz, s);
      for (const [px, pz] of [[x + 6, z - 1], [x + 6.8, z + 0.2], [x - 7.5, z + 1]]) R.sud(S, px, pz);
      R.bedna(S, x + 5, z + 7.5, 0.3); R.bedna(S, x - 6.6, z - 2.2, 1.1);
      R.lucerna(S, x - 3, z - 5);
      // drevený zeriav s kladkou: vytahuje kovanie z vrakov
      const kx = x + 2, kz = z + 9;
      for (const [a, b] of [[-1.4, -0.8], [1.4, -0.8], [0, 1.4]]) S.tyc('tmave', kx + a, v(kx + a, kz + b) - 0.3, kz + b, kx, y + 5.2, kz, 0.16, 6);
      S.tyc('drevo', kx - 0.6, y + 4.7, kz - 1.4, kx + 1.2, y + 6.0, kz + 3.8, 0.16, 6);
      S.tyc('lano', kx + 1.2, y + 6.0, kz + 3.8, kx + 1.2, y + 2.2, kz + 3.8, 0.03, 3);
      S.kus('hrdza', new T.TorusGeometry(0.55, 0.13, 4, 10), kx + 1.2, y + 1.7, kz + 3.8, 0.2, 0.4, 0);
      S.kol(kx, kz, 1.2);
    }

    // ===== vyhliadka na vrchole: stazen s kosom a kamenny stol s mapou =====
    {
      const [x, z] = VRCH, y = v(x, z);
      S.tyc('tmave', x, y - 0.5, z, x, y + 11, z, 0.34, 8, 0.18);
      S.kus('staré', new T.CylinderGeometry(1.1, 0.9, 1.0, 10, 1, true), x, y + 8.6, z);
      S.kus('tmave', new T.CylinderGeometry(0.95, 0.95, 0.12, 10), x, y + 8.15, z);
      S.tyc('tmave', x - 3, y + 7, z, x + 3, y + 7.3, z, 0.13, 5);
      for (const [a, b] of [[4, 2], [-4, 1.5], [0.5, -4]]) S.tyc('lano', x, y + 10.4, z, x + a, v(x + a, z + b), z + b, 0.035, 3);
      R.vlajka(S, x, y + 10.6, z, 2, 'plachtaC', 0.6);
      R.balvan(S, x + 2.6, y + 0.3, z + 1.8, 0.9, 'skalaS', 0.55);
      S.box('plachta', 0.8, 0.03, 0.55, x + 2.6, y + 0.82, z + 1.8, 0, 0.5, 0);
      S.kol(x, z, 0.5);
    }

    // ===== obrie rebra davneho vraku na ciernej kose, kamenny obluk a stlpy =====
    for (let i = 0; i < 6; i++) {
      const t = i / 5, x = -62 + 64 * t, z = 121 + 36 * t, y = v(x, z);
      for (const s of [-1, 1]) {
        let px = x - s * 3.8, pz = z + s * 6.6, py = y - 0.6;
        for (let k = 1; k <= 4; k++) {
          const u = k / 4, nx = x - s * 3.8 * (1 - u * u * 0.75), nz = z + s * 6.6 * (1 - u * u * 0.75), ny = y - 0.6 + (6 + Math.sin(t * 3.14) * 2.5) * Math.sin(u * 1.35);
          S.tyc('naplav', px, py, pz, nx, ny, nz, 0.42 - 0.07 * k, 6, 0.35 - 0.07 * k);
          px = nx; py = ny; pz = nz;
        }
        S.kol(x - s * 3.6, z + s * 6.3, 0.55);
      }
    }
    R.kamennyObluk(S, -226, 24, -204, 52, 13, 3);
    STLPY.forEach(([x, z, r, h], i) => R.skalnyStlp(S, x, z, r, h, { naklon: (i % 3) * 0.045 }));
    // skalne ihly opreté o utesy Vrakoviska
    for (const [x, z, r, h] of [[-80, -4, 4.5, 15], [-62, 34, 3.5, 11], [4, -32, 4, 13], [160, -90, 3.2, 10]]) R.skalnyStlp(S, x, z, r, h);
    // balvany na pate ostrovcekov
    for (const [ox, oz, r] of OSTROVCEKY) for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.283 + S.r() * 0.3, d = r * (0.92 + S.r() * 0.35), x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d;
      if (v(x, z) < 1.1 && Math.hypot(x - TRUHLA[0], z - TRUHLA[1]) > 6) R.balvan(S, x, v(x, z) + 0.2, z, 0.9 + S.r() * 1.4, i % 2 ? 'skala' : 'skalaT');
    }
    for (const [x, z, smer, vys] of [[-96, -88, 2.8, 7], [130, 66, 0.4, 6.5], [112, -86, -0.8, 6], [-170, 54, 3.3, 5.5], [8, -170, -1.4, 6], [-60, 24, 2.9, 7]]) {
      if (v(x, z) > 0.7) R.veternaPalma(S, x, z, smer, vys);
    }
    return S.hotovo();
  },
};
