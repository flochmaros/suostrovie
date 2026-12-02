// Veterne planiny (pasmo 4, Zapad) - naklonena nahorna plosina: na juhu vysoke utesy so skalnymi stlpmi, na severe
// siroka biela plaz. Navrchu veterna luka s ohnutymi palmami, zruceny veterny mlyn osadnikov a ruiny gazdovstva.
// Roklina z juhu skryva plaz s rozbitym clnom. API: src/ostrovy/index.js
import { stavitel, farbaZapad, FARBY } from './p4z_rekvizity.js';

const MLYN = [-95, 8];
const GAZD = [8, -52];                                   // ruiny gazdovstva
const VYHL = [-38, 104];                                 // kamenny kruh vetra nad utesom
const ZATOKA = [245, -25];
const ROKLINA = [[66, 215], [42, 105], [78, 5]];
// skalne stlpy v mori: [x, z, polomer, vyska]
const STLPY = [[-150, 208, 15, 24], [-112, 234, 8, 15], [-236, 150, 11, 19], [150, 185, 12, 21], [190, 158, 8, 12], [-60, 236, 6, 8], [118, 214, 6, 10]];

export default {
  meno: 'Veterné planiny', podnadpis: 'Kde nikdy neprestane fúkať', biom: 'savana', R: 225, ext: 400, H: 30, seed: 4502,
  farby: { ...FARBY, tr: [0x7cc83e, 0x62b438] },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.01, z * 0.01, 4502);                         // 3x noise
    const t = 1 - P.elipsa(x, z, 265, 175, -0.22) + 0.18 * n;
    let h = P.profil(t, 4.5, 0.6);
    if (t > -0.05) {
      const m = P.smooth(0, 0.25, t);
      const juh = P.smooth(-110, 100, z + 0.15 * x);                   // plosina sa dviha k juhu
      h += 21 * juh * P.smooth(0, 0.075, t);
      h += 10 * P.smooth(80, 12, Math.hypot(x - MLYN[0], z - MLYN[1])) * m;
      h += (n * 3 + P.noise(x * 0.035, z * 0.035, 4512) * 1.2) * m;
      const dg = Math.hypot(x - GAZD[0], z - GAZD[1]);
      if (dg < 34) h = P.lerp(h, 11, P.smooth(34, 17, dg) * m);
      // roklina: dno stupa od plaze na juhu hore na plosinu
      const dr = Math.min(P.distUsecka(x, z, ...ROKLINA[0], ...ROKLINA[1]), P.distUsecka(x, z, ...ROKLINA[1], ...ROKLINA[2]));
      const w = P.smooth(34, 10, dr);
      if (w > 0) {
        const dno = z > 152 ? 1.1 - (z - 152) * 0.1 : 1.1 + 13 * P.smooth(145, -5, z);
        if (h > dno) h = P.lerp(h, dno, w);
      }
    }
    for (const [sx, sz, sr, sv] of STLPY) {
      const u = Math.hypot(x - sx, z - sz) / sr + 0.28 * n;
      if (u < 1.8) h = Math.max(h, u < 1 ? 0.5 + sv * Math.pow(1 - u, 0.34) : 0.5 - (u - 1) * 14);
    }
    // zatoka na vychode (pristatie)
    const dz = P.elipsa(x - ZATOKA[0], z - ZATOKA[1], 78, 62) - 0.1 * n;
    return Math.min(h, dz < 1 ? -3.2 + 2.4 * dz * dz : -0.8 + (dz - 1) * 10 + 60 * Math.max(0, dz - 1.45) ** 2);
  },

  farba(x, z, h, f, P) {
    farbaZapad(f, P.smooth(75, 140, z));                               // juzne utesy: cierny piesok
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.35, trava: 4, kamienky: 0.5, aloe: 0.08 },
      planina: { trava: 36, kvet: 1.1, ker: 0.12, aloe: 0.12, hibiskus: 0.08, balvan: 0.07, kamienky: 0.3, bobule: 0.06 },
      kvety: { trava: 30, kvet: 4, ibistek: 0.35, hibiskus: 0.5, bobule: 0.15 },
      zavetrie: { strom: 0.65, akacia: 0.25, ker: 0.7, bobule: 0.3, papradie: 0.6, huba: 0.2, trava: 14, monstera: 0.2 },
      okraj: { balvan: 0.45, kamienky: 0.8, trava: 14, aloe: 0.3 },
      roklina: { papradie: 1.5, monstera: 0.6, spiral: 0.4, svetlonos: 0.3, huba: 0.4, palma: 0.3, ker: 0.3, trava: 6 },
    },
    zona(x, z, h, P) {
      if (h < 0.5) return null;
      if (Math.hypot(x - MLYN[0], z - MLYN[1]) < 9 || Math.hypot(x - GAZD[0], z - GAZD[1]) < 17 || Math.hypot(x - VYHL[0], z - VYHL[1]) < 9) return null;
      if (h < 1.8) return 'plaz';
      for (const [sx, sz, sr] of STLPY) if (Math.hypot(x - sx, z - sz) < sr * 1.3) return 'okraj';
      if (Math.min(P.distUsecka(x, z, ...ROKLINA[0], ...ROKLINA[1]), P.distUsecka(x, z, ...ROKLINA[1], ...ROKLINA[2])) < 20) return 'roklina';
      if (z + 0.15 * x > 105) return 'okraj';
      const n = P.noise(x * 0.017, z * 0.017, 62);
      if (n > 0.2 || (z < -50 && n > -0.05)) return 'zavetrie';
      return n < -0.22 ? 'kvety' : 'planina';
    },
  },

  predmety: {
    nahodne: ['palica', 'kamen', 'kamen', 'kokos'], pocet: 90,
    pevne: [['utrzok_mapy', 57, 148], ['drevo', 55, 142], ['drevo', 56.5, 141], ['vlakno', MLYN[0] + 7, MLYN[1] + 4], ['kamen', VYHL[0] + 2, VYHL[1]]],
  },
  teleport: [150, -45],
  pamiatkyNahlad: [[MLYN[0], MLYN[1], 9, 'mlyn'], [GAZD[0], GAZD[1], 16, 'gazdovstvo'], [VYHL[0], VYHL[1], 8, 'kruh vetra'], [56, 148, 8, 'čln v rokline']],

  pamiatky(P) {
    const S = stavitel(P, 4502), m = S.m, T = P.THREE;
    // ---------- veterny mlyn: kamenna veza, polovica strechy, 3 lopatky + 1 na zemi ----------
    const [mx, mz] = MLYN, g = P.vyska(mx, mz);
    S.kus(m.skala, new T.CylinderGeometry(2.7, 3.6, 8.4, 11, 4), mx, g + 3.9, mz);
    for (const [y, rr] of [[0.2, 3.68], [3.9, 3.2], [8.1, 2.8]]) S.kus(m.skalaT, new T.CylinderGeometry(rr, rr, 0.4, 11, 1, true), mx, g + y, mz);
    S.kus(m.slama2, new T.ConeGeometry(3.3, 2.8, 11, 1, true, 0, 4.4), mx, g + 9.5, mz, 0, 2.6, 0);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; S.tyc(m.drevoT, mx + Math.cos(a) * 3, g + 8.2, mz + Math.sin(a) * 3, mx, g + 10.9, mz, 0.09); }
    S.doska(m.drevoT, mx + 3.32, g + 1.25, mz, 0.35, 2.5, 1.5);                                     // dvere na vychod
    for (const [y, a] of [[4.8, 0.9], [6.4, -1.8], [5.4, 2.7]]) { const rr = 3.15 - (y - 4) * 0.08; S.doska(m.uhlie, mx + Math.cos(a) * rr, g + y, mz + Math.sin(a) * rr, 0.25, 0.8, 0.6, -a); }
    // lopatky vo zvislej rovine pred vezou (rovina y-z, na vychodnej strane)
    const ax = mx + 3.7, ay = g + 7.4;
    S.tyc(m.drevoT, mx + 2, ay, mz, ax + 0.2, ay, mz, 0.28, 8);
    for (let i = 0; i < 3; i++) {
      const a = 0.45 + i * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), L = i === 2 ? 4 : 6.4;
      const bod = (d, bok) => [ax, ay + sa * d + ca * bok, mz + ca * d - sa * bok];
      S.tyc(m.drevo, ...bod(0, 0), ...bod(L, 0), 0.11);
      S.tyc(m.drevoS, ...bod(1.4, 1.3), ...bod(L - 0.1, 1.3), 0.05);
      for (let d = 1.4; d <= L; d += 0.6) S.tyc(m.drevoS, ...bod(d, 0), ...bod(d, 1.3), 0.04, 4);
      for (let d = 1.7; d < L - 0.4; d += 1.2) if (S.r() < 0.65) S.doska(m.plachta, ax - 0.06, ay + sa * (d + 0.3) + ca * 0.65, mz + ca * (d + 0.3) - sa * 0.65, 0.03, 1.15, 0.9, 0, Math.PI / 2 - a);
    }
    const lz = mz + 8, lg = P.vyska(mx + 5, lz);
    S.tyc(m.drevo, mx + 4, lg + 0.2, lz - 2, mx + 9, P.vyska(mx + 9, lz + 1) + 0.25, lz + 1, 0.11);
    for (let i = 0; i < 6; i++) S.tyc(m.drevoS, mx + 4.5 + i * 0.75, lg + 0.25, lz - 1.7 + i * 0.45, mx + 3.8 + i * 0.75, lg + 0.3, lz - 0.6 + i * 0.45, 0.04, 4);
    S.kruh(mx, mz, 3.7);
    // mlynske kamene a vrecia
    S.kus(m.skalaT, new T.CylinderGeometry(1.1, 1.1, 0.4, 12), mx + 5.5, P.vyska(mx + 5.5, mz - 3) + 0.6, mz - 3, 1.1, 0.4, 0);
    S.sud(mx + 4.6, mz + 2.6); S.debna(mx + 5.2, mz + 4);
    // ---------- ruiny gazdovstva: dva domy, plot, studna ----------
    const [gx, gz] = GAZD, gy = P.vyska(gx, gz);
    S.chata({ x: gx - 6, z: gz - 4, u: 0.3, y: gy + 0.25, w: 5, d: 4.2, stav: 'zrutena', dvere: 'predok' });
    S.chata({ x: gx + 8, z: gz + 2, u: -1.3, y: gy + 0.25, stav: 'deravá', dvere: 'predok' });
    S.plot([[gx - 17, gz - 13], [gx + 17, gz - 13], [gx + 19, gz + 14], [gx - 2, gz + 16]], 0.28);
    S.plot([[gx - 10, gz + 15], [gx - 18, gz + 10], [gx - 17, gz - 13]], 0.35);
    S.ohnisko(gx - 1, gz + 8);
    S.susiak(gx + 12, gz - 8, 0.4);
    S.siet(gx - 12, gz + 6, 1.2, 4.5);
    // ---------- kruh vetra: stojace kamene a stlp so zdrapmi plachty ----------
    const [vx, vz] = VYHL;
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.283;
      if (i === 2) continue;
      S.balvan(vx + Math.cos(a) * 7, vz + Math.sin(a) * 7, 0.75, { vyska: 2.2 + (i % 3) * 0.5 });
    }
    S.kus(m.skalaT, new T.CylinderGeometry(1.7, 1.9, 0.35, 10), vx, P.vyska(vx, vz) + 0.15, vz);
    S.zastava(vx, vz, 7.5, m.plachta, 0.15);
    // cesta z mohyl: zatoka -> gazdovstvo -> mlyn -> kruh vetra
    for (const [x, z] of [[150, -40], [108, -50], [62, -52], [-30, -38], [-62, -12], [-72, 48], [-56, 78], [28, 20], [8, 70]]) S.mohyla(x, z, 3 + (x & 1));
    // ---------- plaz v rokline: rozbity cln, zvysky tabora ----------
    S.clun(52, 154, 0.5, { d: 5.6, s: 1.9, naklon: 0.55, diera: true, farba: m.drevo });
    S.sud(60, 143); S.sud(62, 145.5, undefined, true); S.debna(54, 139);
    S.ohnisko(51, 134, false); S.veslo(58, P.vyska(58, 150) + 0.15, 150, 61, P.vyska(61, 156) + 0.1, 156);
    // ---------- veterne palmy (vsetky ohnute na vychod) ----------
    for (const [x, z, rr, n] of [[-175, -30, 38, 11], [-140, 55, 32, 9], [-20, 10, 38, 10], [95, 45, 36, 10], [130, -5, 28, 7], [-60, -100, 45, 11], [75, -105, 40, 9], [150, 70, 28, 7], [-200, 40, 24, 6]]) S.haj(x, z, rr, n, 0.12, 0.72);
    // skaly na brehoch
    for (const [x, z, s] of [[-255, 40, 3.5], [-262, 62, 2.2], [210, 90, 2.8], [196, 112, 1.9], [-190, 140, 2.6], [20, 196, 2.4], [-5, 202, 1.6], [214, -92, 2]]) S.balvan(x, z, s, { vyska: 1.6 });
    S.stlpy(-196, 128, 14, 8, 8); S.stlpy(105, 176, 12, 7, 7);
    return S.hotovo();
  },
};
