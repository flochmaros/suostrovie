// Pristav stroskotancov (pasmo 4) - prve miesto, kam sa doplava z pasma 3: utulne zazemie stroskotancov.
// Podkova otvorena na zapad (k startu): ticha zatoka s bielou plazou a molom, za nou taborisko s chatrcou z obrateneho
// trupu. Na vychode zeleny chrbat s utesmi a skalnymi stlpmi, na severnom myse vyhliadka so signalnym ohnom,
// na juhovychode skryta zatocina s ciernym pieskom, vrakom a truhlicou. API: src/ostrovy/index.js
import { smooth, clamp, lerp, hmax, fbm, noise, ridge, distUsecka, elipsa, profil } from './pomoc.js';
import * as R from './p4_vychod_rekvizity.js';

const SEED = 4303;
const ZATOKA = [-68, 4];                 // stred hlavnej zatoky
const TABOR = [22, 6];                   // rovina taboriska
const VYHLAD = [-62, -112];              // vyhliadka na severnom myse
const SKRYTA = [112, 104];               // skryta zatocina (JV) s ciernym pieskom
const JAZIERKO = [34, -34];              // sladka voda za taborom
const CHATA = [34, 24];                  // chatrc z obrateneho trupu
const OHEN = [14, 8];
const TRUHLA = [95, 90];
// skalne stlpy v mori: [x, z, polomer, vyska]
const STLPY = [[178, -62, 7, 17], [192, -30, 4, 9], [182, 34, 5.5, 13], [158, -118, 5, 11], [172, 128, 6, 15],
  [-150, -122, 5, 12], [-168, -92, 3, 6], [-148, 108, 4.5, 9], [140, 150, 4, 7]];

const vyskaTer = (x, z) => {
  const n = fbm(x * 0.012, z * 0.012, SEED);                          // 3x noise
  // hlavne telo + dve ramena podkovy
  const telo = 1 - elipsa(x - 40, z, 108, 148);
  const sever = (44 - distUsecka(x, z, 30, -112, -82, -108)) / 60;
  const juh = (38 - distUsecka(x, z, 30, 116, -76, 104)) / 60;
  const t = Math.max(telo, sever, juh) + 0.17 * n;
  let h = profil(t, 6.5, 0.72);
  if (h < -22) return h;
  const vych = smooth(55, 90, x);                                      // vychodne pobrezie = utesy
  if (vych > 0 && t > -0.05) h = lerp(h, Math.max(h, 9.5 + 2.5 * n), vych * smooth(-0.03, 0.07, t));
  // zeleny chrbat na vychode a dva vrcholy
  const dch = distUsecka(x, z, 84, -82, 92, 46);
  if (t > 0 && dch < 66) h += 20 * smooth(66, 6, dch) * smooth(0.02, 0.22, t) * (0.8 + 0.3 * ridge(x * 0.035, z * 0.035, 8));
  // severny mys s vyhliadkou (plochy vrch 15 m)
  const dm = Math.hypot(x - VYHLAD[0], z - VYHLAD[1]);
  if (dm < 40) h = lerp(h, 15 + 0.5 * n, smooth(40, 9, dm) * smooth(-0.13, 0.05, t));
  // pahorok juzneho ramena
  const dj = Math.hypot(x + 20, z - 112);
  if (dj < 34) h += 7 * smooth(34, 0, dj) * smooth(0, 0.2, t);
  // taborisko: rovina 2.7 m
  const dt = Math.hypot(x - TABOR[0], z - TABOR[1]);
  if (dt < 56) h = lerp(h, 2.7 + 0.18 * n, smooth(56, 33, dt));
  // hlavna zatoka: dno stupa od -3.6 m k sirokej plazi, vjazd na zapad
  const dz = elipsa(x - ZATOKA[0], z - ZATOKA[1], 66, 54) - 0.1 * n;
  let g = dz < 1 ? -3.6 + 2.8 * dz * dz : -0.8 + (dz - 1) * 8.5 + Math.max(0, dz - 1.6) * 14;
  const dv = distUsecka(x, z, ZATOKA[0], ZATOKA[1], -290, 8) - 34;
  g = Math.min(g, dv < 0 ? -3.8 : -3.8 + dv * 0.3);
  h = Math.min(h, g);
  // skryta zatocina: vykrojena do utesov, vjazd od juhovychodu
  const ds = elipsa(x - SKRYTA[0], z - SKRYTA[1], 30, 24, -0.8) - 0.12 * n;
  let k = ds < 0.6 ? -2.8 : ds < 1 ? -2.8 + (ds - 0.6) * 5 : -0.8 + (ds - 1) * 6.5;
  const dk = distUsecka(x, z, SKRYTA[0], SKRYTA[1], 220, 200) - 15;
  k = Math.min(k, dk < 0 ? -3 : -3 + dk * 0.35);
  if (ds > 2 && dk > 40) k = 99;
  h = Math.min(h, k);
  // plocha pod truhlicou
  const du = Math.hypot(x - TRUHLA[0], z - TRUHLA[1]);
  if (du < 9) h = lerp(h, 1.5, smooth(9, 3.5, du));
  return h;
};

const dj2 = (x, z, b) => Math.hypot(x - b[0], z - b[1]);
const CHODNIKY = [[[-8, 12], [14, 8]], [[14, 8], [4, -52]], [[4, -52], [-26, -92]], [[-26, -92], [-57, -110]], [[24, 18], [62, 62]], [[62, 62], [93, 90]]];
const chodnik = (x, z) => Math.min(...CHODNIKY.map(([a, b]) => distUsecka(x, z, ...a, ...b)));

export default {
  meno: 'Prístav stroskotancov', podnadpis: 'Útočisko pred búrkou', biom: 'palmovy', R: 165, ext: 300, H: 26, seed: SEED,
  farby: { tr: [0x7acb45, 0x55aa38], piesok: 0xf0e0b6, skala: 0x77828f, hl: 0xa98f62, hlPrah: 0.42, plaz: 1.25 },
  // cierny sopecny piesok na vychodnej strane a v skrytej zatocine
  farba(x, z, h, f) {
    const c = Math.max(smooth(55, 95, x + noise(x * 0.03, z * 0.03, 5) * 25), smooth(60, 34, dj2(x, z, SKRYTA)));
    if (c > 0) R.primiesaj(f.piesok, R.CIERNY_PIESOK, c * 0.9 * smooth(-7, -1, h) * smooth(6, 2.5, h));
    if (chodnik(x, z) < 1.8 && h > 1) R.primiesaj(f.trava, [0.36, 0.26, 0.13], 0.8 * smooth(1.8, 0.8, chodnik(x, z)));
  },

  vyska: vyskaTer,

  vegetacia: {
    zony: {
      plaz: { palma: 0.65, trava: 5, kamienky: 0.5, ker: 0.05, aloe: 0.05 },
      zahradka: { trava: 14, kvet: 1.0, bobule: 0.35, ker: 0.12, hibiskus: 0.15, aloe: 0.2, ibistek: 0.15 },
      luka: { palma: 0.18, trava: 30, kvet: 1.1, ker: 0.25, bobule: 0.2, ibistek: 0.18, aloe: 0.1, balvan: 0.03 },
      haj: { palma: 0.55, strom: 0.35, papradie: 1.0, monstera: 0.35, hibiskus: 0.2, trava: 14, huba: 0.15, ker: 0.3, spiral: 0.15 },
      les: { strom: 0.85, palma: 0.15, ker: 0.45, papradie: 1.1, trava: 12, bobule: 0.15, huba: 0.3, monstera: 0.2, svetlonos: 0.1, balvan: 0.1 },
      skaly: { balvan: 0.45, kamienky: 1.2, trava: 14, aloe: 0.25, kvet: 0.35, ker: 0.2 },
    },
    zona(x, z, h, P) {
      if (h < 0.5) return null;
      const dt = dj2(x, z, TABOR);
      if (dj2(x, z, OHEN) < 7 || dj2(x, z, CHATA) < 8.5 || dj2(x, z, JAZIERKO) < 8 || dj2(x, z, VYHLAD) < 8 || dj2(x, z, TRUHLA) < 4) return null;
      if (chodnik(x, z) < 1.8) return null;
      if (h < 1.75) return 'plaz';
      if (dt < 26) return x > 22 ? 'zahradka' : null;
      if (dt < 44) return 'luka';
      const n = P.noise(x * 0.022, z * 0.022, 43);
      if (h > 21 + n * 4) return 'skaly';
      if (h > 8 + n * 5) return n > -0.2 ? 'les' : 'luka';
      return n > 0.08 ? 'haj' : n < -0.28 ? 'les' : 'luka';
    },
  },

  predmety: {
    nahodne: ['palica', 'kamen', 'kokos', 'palica', 'musla'], pocet: 130,
    pevne: [['lano', 17, 22], ['lano', -3, 6], ['drevo', 28, 12], ['drevo', 29, 13.5], ['drevo', 9, -4], ['kokos', 18, 15], ['kokos', 19, 14],
      ['utrzok_mapy', 96.4, 91.2], ['zlata_minca', 95.8, 92], ['zlata_minca', 97.2, 90.4], ['lano', 93, 93], ['nacrt', -59, -109]],
  },
  teleport: [14, 15],
  pamiatkyNahlad: [[OHEN[0], OHEN[1], 8, 'tábor'], [ZATOKA[0], ZATOKA[1], 30, 'zátoka'], [VYHLAD[0], VYHLAD[1], 7, 'vyhliadka'],
    [TRUHLA[0], TRUHLA[1], 5, 'truhla + vrak'], [JAZIERKO[0], JAZIERKO[1], 6, 'jazierko']],

  pamiatky(P) {
    const S = R.stavebnica(P), T = S.T, v = (x, z) => P.vyska(x, z);

    // ===== chatrc z obrateneho trupu: stoji na stlpoch, otvorena k zatoke (na zapad) =====
    {
      const [cx, cz] = CHATA, y = v(cx, cz), L = 5.2, B = 3.1;
      const sirka = u => B * Math.sqrt(Math.max(0.08, 1 - 0.85 * u * u));
      // obrateny trup = strecha (os trupu v smere z)
      const bod = (u, th) => [cx + sirka(u) * Math.sin(th), y + 2.15 + 1.75 * (Math.cos(th) - 0.12), cz + u * L];
      for (let k = -7; k <= 7; k++) {
        const th = k * 0.205;
        for (let i = 0; i < 6; i++) {
          const a = bod(-1 + i / 3, th), b = bod(-1 + (i + 1) / 3, th);
          S.tyc(['drevo', 'staré', 'tmave'][(k + i + 21) % 3], ...a, ...b, 0.17, 4);
        }
      }
      S.tyc('dechet', cx, y + 3.74, cz - L - 0.3, cx, y + 3.74, cz + L + 0.3, 0.2, 6);
      for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
        const px = cx + sx * sirka(0.75) * 0.95, pz = cz + sz * L * 0.75;
        S.tyc('tmave', px, v(px, pz) - 0.4, pz, px, y + 2.2, pz, 0.17, 6);
        S.kol(px, pz, 0.4);
      }
      // zadna stena z dosiek (vychod) a police
      for (let i = 0; i < 17; i++) S.box(i % 3 ? 'staré' : 'naplav', 0.14, 2.0 + S.r() * 0.25, 0.46, cx + 2.35, y + 1.02, cz - 3.9 + i * 0.49, (S.r() - 0.5) * 0.04);
      for (let k = -4; k <= 4; k += 1.2) S.kol(cx + 2.4, cz + k, 0.6);
      for (const pz of [-2.4, 2.2]) { S.box('plachtaC', 2.0, 0.18, 0.9, cx + 1.1, y + 0.45, cz + pz); S.box('tmave', 2.1, 0.36, 1.0, cx + 1.1, y + 0.2, cz + pz); }
      S.box('drevo', 0.9, 0.1, 1.7, cx + 1.7, y + 0.95, cz);
      for (const k of [-0.6, 0.6]) S.box('tmave', 0.12, 0.9, 0.12, cx + 1.7, y + 0.45, cz + k);
      S.kus('svetlo', new T.SphereGeometry(0.16, 6, 4), cx + 0.2, y + 2.55, cz);
      S.tyc('lano', cx + 0.2, y + 2.7, cz, cx + 0.2, y + 3.6, cz, 0.015, 3);
      R.sud(S, cx + 1.6, cz - 4.3); R.sud(S, cx + 0.7, cz - 4.6); R.bedna(S, cx + 1.6, cz + 4.4, 0.4);
    }

    // ===== ohnisko, pristresky, zasoby =====
    R.ohnisko(S, OHEN[0], OHEN[1]);
    R.pristresok(S, 18, -9, 0.15, 3.6, 3.0);
    R.pristresok(S, 8, 24, 3.0, 3.4, 2.8, 'plachtaC');
    R.susiak(S, 0, -8, 0.35);
    R.susiak(S, -4, -3, 0.1);
    for (const [x, z] of [[24, -4], [25.2, -4.6], [24.8, -2.8]]) R.sud(S, x, z, { ry: x });
    R.sud(S, 26.8, -3.5, { lezi: true, ry: 0.7 });
    for (const [x, z, ry] of [[17, 20, 0.3], [18, 20.6, 1.0], [-14, 20, 0.7]]) R.bedna(S, x, z, ry);
    R.bedna(S, 17.4, 20.2, 0.7, 0.7, 0.72);
    for (const [x, z] of [[6, 13], [27, 1], [-12, -2], [4, -46], [-30, -94], [64, 62]]) R.lucerna(S, x, z);
    R.vlajka(S, 23, v(23, 14), 14, 6.5, 'plachtaC', 2.9);
    // zahradka stroskotancov: nizky plot z naplaveneho dreva
    for (let i = 0; i <= 26; i++) {
      const a = -1.35 + i / 26 * 2.7, x = TABOR[0] + Math.cos(a) * 25, z = TABOR[1] + Math.sin(a) * 25;
      if (chodnik(x, z) < 2.5) continue;
      S.tyc('naplav', x, v(x, z) - 0.3, z, x, v(x, z) + 0.9 + S.r() * 0.25, z, 0.09, 5);
      if (i < 26) {
        const a2 = a + 2.7 / 26, x2 = TABOR[0] + Math.cos(a2) * 25, z2 = TABOR[1] + Math.sin(a2) * 25;
        if (chodnik(x2, z2) > 2.5) S.tyc('lano', x, v(x, z) + 0.7, z, x2, v(x2, z2) + 0.7, z2, 0.035, 4);
      }
    }

    // ===== sladka voda: jazierko s kamennym lemom a bambusovym zlabom =====
    {
      const [x, z] = JAZIERKO, y = v(x, z);
      S.kus('voda', new T.CircleGeometry(5.2, 20).rotateX(-Math.PI / 2), x, y + 0.12, z);
      for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; R.balvan(S, x + Math.cos(a) * 5.4, y + 0.15, z + Math.sin(a) * 5.4, 0.55 + S.r() * 0.4, i % 3 ? 'skala' : 'skalaS'); }
      R.balvan(S, x + 7.4, y + 1.1, z - 2, 2.1, 'skalaT', 1.1);
      R.balvan(S, x + 7.2, y + 2.8, z - 2, 1.0, 'mach', 0.4);
      S.tyc('naplav', x + 6.4, y + 1.7, z - 1.8, x + 3.2, y + 0.9, z - 1, 0.13, 6);
      S.tyc('voda', x + 3.2, y + 0.9, z - 1, x + 2.8, y + 0.1, z - 0.9, 0.07, 5);
      for (let a = 0; a < 6.2; a += 0.9) S.kol(x + Math.cos(a) * 4, z + Math.sin(a) * 4, 1.6);
    }

    // ===== molo do zatoky + uviazany cln a naklad =====
    R.molo(S, -2, 12, -46, 12, 2.8);
    R.molo(S, -44, 12, -44, -2, 2.2);
    R.vrak(S, { x: -40, z: 22, y: -0.42, ry: 0.06, naklon: 0, sklon: 0, d: 7, casti: 'cely', stazen: false, kolizie: false });
    S.tyc('lano', -37, 0.8, 21, -37, 1.6, 13.3, 0.03, 3);
    for (const [x, z] of [[-44.7, -1], [-43.2, 0.4]]) R.sud(S, x, z, { y: 1.5, s: 0.85 });
    R.lucerna(S, -22, 9.6, 2.6);

    // ===== zvysky trupov vyplavene v zatoke =====
    R.vrak(S, { x: -72, z: 47, ry: 0.55, naklon: 0.5, d: 17, casti: 'rebra', plachta: false });
    R.vrak(S, { x: -66, z: -46, ry: -0.75, naklon: -0.55, d: 14, casti: 'predok' });
    R.kotva(S, -24, 40, 0.8, 1.1);
    for (const [x, z, ry] of [[-18, 34, 0.5], [-14, -26, 1.9], [-27, 52, 2.5]]) R.sud(S, x, z, { lezi: true, ry });
    for (let i = 0; i < 20; i++) {
      const a = -2.1 + i * 0.22 + S.r() * 0.15, x = ZATOKA[0] + Math.cos(a) * (68 + S.r() * 6), z = ZATOKA[1] + Math.sin(a) * (56 + S.r() * 6), h = v(x, z);
      if (h > 0.4 && h < 2) S.box(i % 2 ? 'naplav' : 'staré', 1.2 + S.r() * 2.2, 0.1, 0.3, x, h + 0.06, z, 0, S.r() * 6, (S.r() - 0.5) * 0.1);
    }

    // ===== vyhliadka: plosina zo stazna, signalny ohen a zvon =====
    {
      const [x, z] = VYHLAD, y = v(x, z);
      for (const [u, w] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
        S.tyc('tmave', x + u * 1.2, v(x + u * 1.2, z + w * 1.2) - 0.5, z + w * 1.2, x + u, y + 5.4, z + w, 0.16, 6);
        S.kol(x + u * 1.15, z + w * 1.15, 0.4);
      }
      for (let i = 0; i < 12; i++) S.box(i % 3 ? 'staré' : 'drevo', 0.3, 0.1, 3.8, x - 1.75 + i * 0.32, y + 4.2, z);
      for (const [a, b, c, d] of [[-1.7, -1.7, 1.7, -1.7], [1.7, -1.7, 1.7, 1.7], [-1.7, -1.7, -1.7, 1.7]]) S.tyc('naplav', x + a, y + 5.2, z + b, x + c, y + 5.2, z + d, 0.07, 5);
      for (const w of [-1.6, 1.6]) { S.tyc('tmave', x - 1.6, y + 0.6, z + w, x + 1.6, y + 3.8, z + w, 0.07, 4); S.tyc('tmave', x + 1.6, y + 0.6, z + w, x - 1.6, y + 3.8, z + w, 0.07, 4); }
      for (const w of [-0.35, 0.35]) S.tyc('tmave', x + w, y - 0.2, z + 3.6, x + w, y + 5.1, z + 1.8, 0.07, 5);
      for (let i = 1; i < 10; i++) { const t = i / 10; S.tyc('naplav', x - 0.35, y + 4.4 * t, z + 3.55 - 1.7 * t, x + 0.35, y + 4.4 * t, z + 3.55 - 1.7 * t, 0.04, 4); }
      // signalny kos s ohnom a vlajka
      S.kus('zelezo', new T.CylinderGeometry(0.7, 0.4, 0.7, 8, 1, true), x - 0.6, y + 4.6, z - 0.6);
      R.balvan(S, x - 0.6, y + 4.8, z - 0.6, 0.45, 'zerav', 0.7);
      S.kus('svetlo', new T.ConeGeometry(0.28, 0.9, 6), x - 0.6, y + 5.4, z - 0.6);
      R.vlajka(S, x + 1.5, y + 5, z - 1.5, 4.5, 'cervena', 0.5);
      S.kus('zlato', new T.ConeGeometry(0.32, 0.5, 8, 1, true), x + 1.4, y + 5.85, z + 1.2);
      S.tyc('tmave', x + 1.4, y + 5.2, z + 1.6, x + 1.4, y + 6.4, z + 1.2, 0.05, 4);
    }

    // ===== skryta zatocina: vrak na ciernom piesku a truhlica =====
    R.vrak(S, { x: 108, z: 94, ry: -0.85, naklon: 0.5, sklon: 0.08, d: 19, casti: 'cely' });
    R.truhla(S, TRUHLA[0], TRUHLA[1], 0.9);
    R.sud(S, 92, 94, { lezi: true, ry: 1.1 }); R.bedna(S, 93.5, 86, 0.5); R.kotva(S, 100, 114, 2.2, 0.9);

    // ===== skalne stlpy, balvany pod utesmi a veterne palmy =====
    STLPY.forEach(([x, z, r, h], i) => R.skalnyStlp(S, x, z, r, h, { naklon: (i % 3) * 0.04 }));
    R.kamennyObluk(S, 166, -4, 190, 16, 11, 2.6);
    for (let a = -1.5; a < 1.5; a += 0.17) {
      // najdi pobrezie na vychode a rozhad balvany po pate utesu
      const c = Math.cos(a), s = Math.sin(a);
      for (let r = 190; r > 60; r -= 2) {
        const x = 40 + c * r, z = s * r * 1.15;
        if (v(x, z) < 0.2) continue;
        if (dj2(x, z, SKRYTA) > 42) for (let k = 0; k < 3; k++) R.balvan(S, x + c * (1 + k * 2) + (S.r() - 0.5) * 6, 0.1, z + s * (1 + k * 2) + (S.r() - 0.5) * 6, 1.1 + S.r() * 1.8, k ? 'skalaT' : 'skala');
        break;
      }
    }
    for (const [x, z, smer, vys] of [[-96, -106, 3.0, 7], [-84, -96, 2.6, 6], [-88, 96, 3.4, 7.5], [-78, 108, 2.9, 6], [-44, -126, -2.2, 6],
      [86, -118, -0.9, 6.5], [-30, 46, 2.7, 7], [-20, -40, 3.5, 6.5]]) {
      if (v(x, z) > 0.7) R.veternaPalma(S, x, z, smer, vys);
    }

    return S.hotovo();
  },
};
