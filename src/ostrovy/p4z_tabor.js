// Ukryt moreplavca (pasmo 4, Zapad) - horsky prstenec okolo skrytej laguny. Dnu sa da len uzkym prielivom od vychodu,
// preto ho pirati nikdy nenasli. Na plazi pod previsom je skorsi tabor stareho moreplavca s mapou na stene,
// chodnik z mohyl vedie na vyhliadku, odkial vidno k Ciernemu zubu. API: src/ostrovy/index.js
import { stavitel, farbaZapad, FARBY } from './p4z_rekvizity.js';

const LAG = [30, 10];
const KEMP = [-54, 12];
const VRCH = [-14, -106];
// chodnik z tabora na vyhliadku: [x, z, vyska]
const CHODNIK = [[-56, -2, 2.2], [-82, -42, 11], [-64, -84, 22], [-38, -106, 29], [-16, -106, 31]];

export default {
  meno: 'Úkryt moreplavca', podnadpis: 'Skrytá lagúna a starý tábor', biom: 'palmovy', R: 180, ext: 320, H: 34, seed: 4504,
  farby: FARBY,

  vyska(x, z, P) {
    const n = P.fbm(x * 0.012, z * 0.012, 4504);                       // 3x noise
    const t = 1 - P.elipsa(x, z, 176, 166) + 0.18 * n;
    let h = P.profil(t, 4.5, 0.6);
    if (h < -22) return h;
    if (t > -0.05) {
      const rr = Math.hypot(x - 10, z) + n * 14, u = (rr - 108) / 35;
      const hrebe = 0.72 + 0.4 * P.ridge(x * 0.022, z * 0.022, 4514) + 0.18 * P.noise(x * 0.01, z * 0.01, 4524);
      h += 27 * Math.exp(-u * u) * hrebe * P.smooth(0, 0.14, t);
      h += P.noise(x * 0.06, z * 0.06, 4534) * 1.1 * P.smooth(0, 0.2, t);
      // rovina tabora
      const dk = Math.hypot(x - KEMP[0], z - KEMP[1]);
      if (dk < 30) h = P.lerp(h, 2.1, P.smooth(30, 17, dk));
      // vysliapany chodnik na vrchol + rovina vyhliadky
      let dc = 99, yc = 0;
      for (let i = 1; i < CHODNIK.length; i++) {
        const [ax, az, ay] = CHODNIK[i - 1], [bx, bz, by] = CHODNIK[i], dx = bx - ax, dz = bz - az;
        const k = P.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * k, z - az - dz * k);
        if (d < dc) { dc = d; yc = ay + (by - ay) * k; }
      }
      if (dc < 15) h = P.lerp(h, yc, P.smooth(15, 3.5, dc));
      const dv = Math.hypot(x - VRCH[0], z - VRCH[1]);
      if (dv < 17) h = P.lerp(h, 31, P.smooth(17, 8, dv));
    }
    // vnutorna laguna a prieliv na vychod
    const dl = P.elipsa(x - LAG[0], z - LAG[1], 62, 58) - 0.08 * n * P.smooth(-10, 40, x);
    let g = dl < 1 ? -3 + 2.2 * dl * dl : -0.8 + (dl - 1) * 8.6 + 90 * Math.max(0, dl - 1.28) ** 2;
    const dp = P.distUsecka(x, z, LAG[0], LAG[1], 330, -14) - 13 - 4 * n;
    g = Math.min(g, dp < 0 ? -3.4 : -3.4 + dp * 0.62);
    return Math.min(h, g);
  },

  farba(x, z, h, f, P) {
    farbaZapad(f, P.smooth(70, 115, z) + P.smooth(-120, -150, x));      // vonkajsie plaze na juhu a zapade su cierne
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.5, trava: 4, kamienky: 0.5, ker: 0.08 },
      lagunaLes: { palma: 0.7, papradie: 1.3, monstera: 0.55, hibiskus: 0.35, ibistek: 0.25, spiral: 0.25, svetlonos: 0.2, ker: 0.35, bobule: 0.2, trava: 14 },
      les: { strom: 0.8, ker: 0.45, papradie: 1, huba: 0.35, spiral: 0.15, svetlonos: 0.1, bobule: 0.15, balvan: 0.15, trava: 10 },
      vrch: { balvan: 0.45, kamienky: 0.8, aloe: 0.3, trava: 16, kvet: 0.7, ker: 0.2 },
    },
    zona(x, z, h, P) {
      if (h < 0.5) return null;
      if (Math.hypot(x - KEMP[0], z - KEMP[1]) < 13 || Math.hypot(x - VRCH[0], z - VRCH[1]) < 9) return null;
      for (let i = 1; i < CHODNIK.length; i++) if (P.distUsecka(x, z, CHODNIK[i - 1][0], CHODNIK[i - 1][1], CHODNIK[i][0], CHODNIK[i][1]) < 3) return null;
      if (h < 1.7) return 'plaz';
      if (h > 21 + P.noise(x * 0.03, z * 0.03, 65) * 7) return 'vrch';
      return Math.hypot(x - 10, z) < 90 ? 'lagunaLes' : 'les';
    },
  },

  predmety: {
    nahodne: ['palica', 'kamen', 'kokos', 'palica'], pocet: 85,
    pevne: [['utrzok_mapy', -58.5, 15.5], ['kokos', -50, 17], ['drevo', -49, 6], ['drevo', -47.8, 7.2], ['vlakno', -52, 20], ['kamen', VRCH[0] - 2, VRCH[1] + 3]],
  },
  teleport: [-50, 12],
  pamiatkyNahlad: [[KEMP[0], KEMP[1], 12, 'tábor + mapa'], [VRCH[0], VRCH[1], 8, 'vyhliadka'], [95, 8, 12, 'prieliv']],

  pamiatky(P) {
    const S = stavitel(P, 4504), m = S.m, T = P.THREE;
    const [kx, kz] = KEMP, ky = P.vyska(kx, kz);
    // skalna stena a previs za taborom (zapad), mapa na stene hladi na vychod
    for (const [dx, dz, s, v] of [[-12, -7.5, 3, 1.8], [-12.8, -2, 3.4, 2], [-13, 4.5, 3.2, 2.2], [-12, 10, 2.8, 1.7], [-9, 13.5, 1.9, 1.5], [-9, -11, 2, 1.4]]) S.balvan(kx + dx, kz + dz, s, { vyska: v });
    for (const [dx, dz, s] of [[-9.5, -3.5, 3.6], [-9.8, 3.5, 3.9]]) S.balvan(kx + dx, kz + dz, s, { y: ky + 6.4, vyska: 0.3, kolizia: false, mat: m.skalaT });
    S.mapaNaStene(kx - 8.9, ky + 2.1, kz + 0.5, Math.PI / 2, 3.6, 2.3);
    S.tyc(m.drevoT, kx - 8.9, ky - 0.3, kz - 1.5, kx - 8.9, ky + 3.4, kz - 1.5, 0.1);
    S.tyc(m.drevoT, kx - 8.9, ky - 0.3, kz + 2.5, kx - 8.9, ky + 3.4, kz + 2.5, 0.1);
    S.lampa(kx - 8.5, ky + 3.55, kz + 2.5);
    // pristresok z plachty na tyciach
    for (const [dx, dz, v] of [[-6, -9, 2.7], [-1.5, -9, 1.9], [-6, -4.5, 2.7], [-1.5, -4.5, 1.9]]) { S.tyc(m.drevo, kx + dx, ky - 0.3, kz + dz, kx + dx, ky + v, kz + dz, 0.09); S.kruh(kx + dx, kz + dz, 0.25); }
    S.doska(m.plachta, kx - 3.75, ky + 2.32, kz - 6.75, 4.95, 0.06, 5, 0, 0, -0.175);
    for (let i = 0; i < 7; i++) S.doska(i % 2 ? m.slama : m.slama2, kx - 3.8, ky + 0.12, kz - 8.4 + i * 0.28, 2.2, 0.14, 0.3);
    S.debna(kx - 5.4, kz - 5.2); S.sud(kx - 5.6, kz - 8.2);
    // stol s dennikom, kompasom a sviecou
    S.doska(m.drevo, kx - 5.6, ky + 0.85, kz + 4.8, 1.1, 0.09, 2);
    for (const [dx, dz] of [[-0.45, -0.85], [0.45, -0.85], [-0.45, 0.85], [0.45, 0.85]]) S.tyc(m.drevoT, kx - 5.6 + dx, ky - 0.1, kz + 4.8 + dz, kx - 5.6 + dx, ky + 0.83, kz + 4.8 + dz, 0.06);
    S.doska(m.pergamen, kx - 5.55, ky + 0.92, kz + 4.4, 0.55, 0.03, 0.75, 0.3);
    S.doska(m.cervena, kx - 5.7, ky + 0.96, kz + 5.3, 0.35, 0.12, 0.45, -0.2);
    S.kus(m.zlato, new T.CylinderGeometry(0.14, 0.14, 0.07, 10), kx - 5.35, ky + 0.94, kz + 5);
    S.lampa(kx - 5.9, ky + 1.05, kz + 4.2);
    S.debna(kx - 4.3, kz + 5, undefined, 0.5);
    S.kruh(kx - 5.6, kz + 4.8, 0.7);
    S.truhlica(kx - 6.8, kz + 7.6, Math.PI / 2 + 0.3);
    S.ohnisko(kx + 1, kz + 1);
    // rozostavany cln (len kostra) na kladach pri vode
    const sx = kx + 6, sz = kz - 13, sy = P.vyska(sx, sz) + 0.35;
    S.tyc(m.drevo, sx, sy, sz - 3, sx, sy + 0.05, sz + 3, 0.13);
    S.tyc(m.drevo, sx, sy, sz + 3, sx, sy + 1.1, sz + 3.7, 0.11);
    for (let i = -4; i <= 4; i++) {
      const z = sz + i * 0.66, w = 1.15 * (1 - (i / 5.4) ** 2);
      let p = null;
      for (let k = 0; k <= 8; k++) { const a = (k / 8 - 0.5) * Math.PI, q = [sx + Math.sin(a) * w, sy + (1 - Math.cos(a)) * 0.85, z]; if (p) S.tyc(m.drevoS, ...p, ...q, 0.055, 4); p = q; }
    }
    for (const dz of [-2, 2]) S.tyc(m.drevoT, sx - 1.5, sy - 0.2, sz + dz, sx + 1.5, sy - 0.2, sz + dz, 0.18, 6);
    for (const dz of [-2, 0, 2]) S.kruh(sx, sz + dz, 0.9);
    // hojdacia siet medzi dvoma palmami
    S.palmaOhnuta(kx + 3, kz + 9, 5, 1.8, 0.2); S.palmaOhnuta(kx + 2, kz + 15, 5, -1.2, 0.2);
    for (let i = 0; i < 8; i++) {
      const a = i / 8, b = (i + 1) / 8, y = t => ky + 1.5 - Math.sin(t * Math.PI) * 0.65;
      for (const s of [-0.35, 0, 0.35]) S.tyc(m.siet, kx + 3 - a + s * Math.sin(a * Math.PI), y(a), kz + 9 + 6 * a, kx + 3 - b + s * Math.sin(b * Math.PI), y(b), kz + 9 + 6 * b, 0.06, 4);
    }
    S.clun(-38, 34, 0.9, { naklon: 0.28 });
    // chodnik: mohyly pri zakrutach, zabradlie z lana pri vrchole
    for (const [x, z] of [[-60, -12], [-84, -50], [-74, -78], [-52, -99]]) S.mohyla(x + 4, z + 1, 4);
    // vyhliadka: ruzica z kamenov so sipkou na Cierny zub, dalekohlad na trojnozke, vlajka, mohyla
    const [vx, vz] = VRCH, vy = P.vyska(vx, vz);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, d = i % 4 ? 2.2 : 3.1; S.balvan(vx + Math.cos(a) * d, vz + Math.sin(a) * d, 0.28, { y: vy + 0.12, vyska: 0.55, kolizia: false }); }
    for (let i = 0; i < 6; i++) S.balvan(vx + 0.7 + i * 0.5, vz - 0.1 * i, 0.24, { y: vy + 0.14, vyska: 0.5, kolizia: false, mat: m.biela });
    for (let i = 0; i < 3; i++) { const a = i * 2.09; S.tyc(m.drevoT, vx - 2 + Math.cos(a) * 0.5, vy - 0.1, vz + 3 + Math.sin(a) * 0.5, vx - 2, vy + 1.25, vz + 3, 0.05); }
    S.tyc(m.zlato, vx - 2.45, vy + 1.3, vz + 3.03, vx - 1.45, vy + 1.42, vz + 2.96, 0.09, 8, 0.13);
    S.kruh(vx - 2, vz + 3, 0.5);
    S.mohyla(vx - 4, vz - 3, 5);
    S.zastava(vx + 1, vz - 4.5, 6.5, m.cervena, 0.1);
    // brany prielivu: skalne stlpy po oboch stranach vjazdu
    S.stlpy(150, -40, 14, 8, 12); S.stlpy(150, 30, 14, 8, 10); S.stlpy(168, -26, 6, 4, 7);
    for (const [x, z, s] of [[104, -20, 2.6], [112, 20, 2.2], [128, -28, 3], [-168, 30, 3.2], [-160, 54, 2.1], [30, 168, 3], [52, 160, 1.8], [-110, 122, 2.6]]) S.balvan(x, z, s, { vyska: 1.7 });
    S.haj(120, 70, 30, 8, 0.2); S.haj(105, -88, 26, 6, 0.2); S.haj(-150, -20, 28, 7, 0.15, 0.7); S.haj(0, 150, 32, 8, 0.2, 0.65);
    return S.hotovo();
  },
};
