// Zatoka vesiel (pasmo 4, Zapad) - kosacik cierneho piesku. Sem narazali lode, ktore piraticke falosne svetlo zviedlo
// na utesy: v zatoke lezi rebrovie velkej lode osadnikov, na brehu spalene chatrce a na myse pohrebisko, kde
// namiesto krizov stoja zapichnute vesla. API: src/ostrovy/index.js
import { stavitel, farbaZapad, FARBY } from './p4z_rekvizity.js';

const ZAT = [96, 52];
const MYS = [58, -92];                                   // pohrebisko
const KEMP = [-10, 34];                                  // spalene chatrce
const VRAK = [50, 62];

export default {
  meno: 'Zátoka vesiel', podnadpis: 'Tu odpočívajú stroskotanci', biom: 'skalnaty', R: 175, ext: 310, H: 24, seed: 4505,
  farby: { ...FARBY, tr: [0x6cc23e, 0x4a9e36], dno: 0xa8a890 },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.012, z * 0.012, 4505);                       // 3x noise
    const t = 1 - P.elipsa(x, z, 185, 148, 0.45) + 0.2 * n;
    let h = P.profil(t, 6, 0.65);
    if (h < -22) return h;
    if (t > -0.05) {
      const m = P.smooth(0, 0.15, t);
      h += 19 * P.smooth(88, 8, Math.hypot(x + 82, z + 6)) * m * (0.8 + 0.35 * P.ridge(x * 0.03, z * 0.03, 4515));
      h += 11 * P.smooth(74, 20, Math.hypot(x - 15, z - 118)) * m;
      h += P.noise(x * 0.05, z * 0.05, 4525) * 1.2 * m;
      const dm = Math.hypot(x - MYS[0], z - MYS[1]);
      if (dm < 52) h = P.lerp(h, 11 + n * 1.2, P.smooth(52, 24, dm) * P.smooth(0, 0.07, t));
      const dk = Math.hypot(x - KEMP[0], z - KEMP[1]);
      if (dk < 38) h = P.lerp(h, 2.3, P.smooth(38, 22, dk));
    }
    const dz = P.elipsa(x - ZAT[0], z - ZAT[1], 84, 74) - 0.1 * n * P.smooth(0, 60, x);
    let g = dz < 1 ? -3.6 + 2.8 * dz * dz : -0.8 + (dz - 1) * 8.5 + 70 * Math.max(0, dz - 1.4) ** 2;
    const dv = P.distUsecka(x, z, ZAT[0], ZAT[1], 320, 90) - 36;
    g = Math.min(g, dv < 0 ? -3.8 : -3.8 + dv * 0.3 + Math.max(0, dv - 30) * 0.6);
    return Math.min(h, g);
  },

  farba(x, z, h, f, P) {
    farbaZapad(f, P.smooth(-115, -62, x));                             // cierny piesok; biela plaz ostala len na zapade
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.4, trava: 3, kamienky: 0.8, ker: 0.05, aloe: 0.08 },
      luka: { trava: 30, kvet: 1.6, hibiskus: 0.3, aloe: 0.2, ker: 0.25, bobule: 0.2, palma: 0.1 },
      les: { strom: 0.75, palma: 0.25, ker: 0.45, papradie: 1.1, huba: 0.35, spiral: 0.2, svetlonos: 0.25, monstera: 0.2, trava: 10, balvan: 0.12 },
      skaly: { balvan: 0.55, kamienky: 1, trava: 10, aloe: 0.3 },
    },
    zona(x, z, h, P) {
      if (h < 0.5) return null;
      const dm = Math.hypot(x - MYS[0], z - MYS[1]);
      if (dm < 32) return dm < 8 ? null : 'luka';
      const dk = Math.hypot(x - KEMP[0], z - KEMP[1]);
      if (dk < 20) return null;
      if (h < 1.8) return 'plaz';
      if (dk < 38) return 'luka';
      if (h > 18) return 'skaly';
      return P.noise(x * 0.022, z * 0.022, 66) > -0.08 ? 'les' : 'luka';
    },
  },

  predmety: {
    nahodne: ['palica', 'kamen', 'kamen', 'kokos'], pocet: 80,
    pevne: [['utrzok_mapy', MYS[0] - 2, MYS[1] + 3], ['kvet', MYS[0] + 2, MYS[1] + 2], ['delova_gula', -4, 46], ['delova_gula', -3, 47], ['delova_gula', -2, 24], ['drevo', 0, 68], ['drevo', 1, 70], ['vlakno', 2, 12]],
  },
  teleport: [-8, 30],
  pamiatkyNahlad: [[MYS[0], MYS[1], 18, 'pohrebisko'], [KEMP[0], KEMP[1], 18, 'spálené chatrče'], [VRAK[0], VRAK[1], 16, 'vrak']],

  pamiatky(P) {
    const S = stavitel(P, 4505), m = S.m, T = P.THREE;
    // ---------- rebrovie lode "Lastovicka" na plytcine ----------
    const [vx, vz] = VRAK, u = 1.25, R = S.ram(vx, vz, u), y0 = -0.9;
    const tycL = (mat, a, y, b, a2, y2, b2, rad, seg) => { const [x1, z1] = R(a, b), [x2, z2] = R(a2, b2); S.tyc(mat, x1, y, z1, x2, y2, z2, rad, seg); };
    tycL(m.drevoT, 0, y0, -13, 0, y0, 12, 0.38, 6);
    tycL(m.drevoT, 0, y0, 12, 0, y0 + 5.4, 16.5, 0.3, 6);                          // predny vaz
    for (let i = -6; i <= 6; i++) {
      const b = i * 1.9, w = 4.3 * (1 - (i / 7.6) ** 2);
      for (const s of [-1, 1]) {
        const zlomene = S.r() < 0.35, K = zlomene ? 4 : 7;
        let p = null;
        for (let k = 0; k <= K; k++) {
          const t = k / 7, q = [s * w * Math.sin(t * 1.75), y0 + 3.9 * (1 - Math.cos(t * 1.75)) / 1.18, b];
          if (p) tycL(m.drevoT, ...p, ...q, 0.2 - t * 0.07, 5);
          p = q;
        }
      }
      if (i % 3 === 0) { const [cx, cz] = R(0, b); S.kruh(cx, cz, w * 0.75, { lenLode: true }); }
    }
    for (const [a, y] of [[-2.9, 0.35], [-3.7, 1.35], [2.6, 0.15]]) for (let b = -9; b < 7; b += 3.2) if (S.r() < 0.75) tycL(m.sive, a, y + y0 + 0.9, b, a, y + y0 + 0.95, b + 3, 0.17, 4);
    tycL(m.drevo, 0.4, y0, 1, 1.6, y0 + 11, -0.5, 0.32, 7);                          // zlomeny stozer
    tycL(m.drevo, -2.6, y0 + 8.4, -0.4, 5, y0 + 9.6, -0.2, 0.15, 6);
    for (let i = 0; i < 5; i++) { const [px, pz] = R(-1.8 + i * 1.35, -0.3); S.doska(m.plachta, px, y0 + 7.6 + i * 0.2 - (i % 2) * 0.4, pz, 1.25, 1.6 - (i % 3) * 0.4, 0.04, u, 0, 0.16); }
    S.tyc(m.drevo, 26, -0.7, 30, 38, 1.1, 36, 0.3, 7);                                 // spadnuta cast stozara
    // trosky na brehu
    for (const [x, z] of [[12, 52], [15, 42], [10, 76], [22, 90], [24, 20]]) S.sud(x, z, undefined, S.r() < 0.6);
    for (const [x, z] of [[11, 59], [18, 82], [20, 28]]) S.debna(x, z);
    for (let i = 0; i < 14; i++) {
      const x = 8 + S.r() * 16, z = 30 + S.r() * 55;
      S.doska(S.r() < 0.5 ? m.drevoT : m.sive, x, Math.max(P.vyska(x, z), -0.1) + 0.12, z, 0.24, 0.08, 1.4 + S.r() * 2, S.r() * 3.1, (S.r() - 0.5) * 0.3);
    }
    S.truhlica(25, 88, 2.1);
    // ---------- spalene chatrce ----------
    const [kx, kz] = KEMP, ky = P.vyska(kx, kz);
    for (const [dx, dz, uu] of [[-8, -9, 1.2], [-11, 5, 1.7], [-2, 15, 2.5]]) {
      const x = kx + dx, z = kz + dz, C = S.ram(x, z, uu);
      S.chata({ x, z, u: uu, y: ky + 0.25, w: 4.2, d: 3.8, stav: 'zrutena', dvere: 'predok' });
      for (let i = 0; i < 4; i++) { const [px, pz] = C((S.r() - 0.5) * 4, (S.r() - 0.5) * 4); S.tyc(m.uhlie, px, ky + 0.3, pz, px + (S.r() - 0.5) * 2, ky + 0.4 + S.r() * 1.8, pz + (S.r() - 0.5) * 2, 0.12, 5); }
    }
    S.ohnisko(kx + 2, kz);
    S.siet(kx + 9, kz - 12, 0.7, 4.5, 1.5); S.susiak(kx + 8, kz + 12, 2.2);
    S.clun(14, 4, 2.4, { naklon: 0.5, diera: true, farba: m.drevo });
    S.clun(13, 97, 0.7, { hore: true, farba: m.cervena });
    S.zastava(kx + 6, kz + 3, 5.5, m.uhlie);
    // ---------- pohrebisko na myse: rady vesiel, pamatnik so zvonom ----------
    const [px, pz] = MYS;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
      if ((i * 3 + j) % 7 === 3) continue;
      S.hrob(px - 13 + i * 4.4 + (j % 2) * 1.2, pz - 17 + j * 3.6 + (i % 2) * 0.5, (S.r() - 0.5) * 0.5, (i + j) % 3 !== 0);
    }
    const gy = P.vyska(px + 8, pz + 6), bx = px + 8, bz = pz + 6;
    for (const s of [-1.4, 1.4]) { S.tyc(m.drevoT, bx, gy - 0.4, bz + s, bx, gy + 3.6, bz + s, 0.17, 7); S.kruh(bx, bz + s, 0.3); }
    S.tyc(m.drevoT, bx, gy + 3.45, bz - 1.9, bx, gy + 3.45, bz + 1.9, 0.14, 6);
    S.kus(m.zlato, new T.CylinderGeometry(0.28, 0.62, 0.85, 10), bx, gy + 2.7, bz);
    S.kus(m.zlato, new T.SphereGeometry(0.28, 8, 6), bx, gy + 3.1, bz);
    S.tyc(m.lano, bx, gy + 2.5, bz, bx + 0.1, gy + 1.3, bz, 0.025, 3);
    S.doska(m.drevo, bx + 0.1, gy + 0.75, bz, 0.14, 1, 2.2);
    S.doska(m.pergamen, bx + 0.19, gy + 0.75, bz, 0.04, 0.75, 1.9);
    for (let i = 0; i < 4; i++) S.doska(m.atrament, bx + 0.22, gy + 1 - i * 0.17, bz, 0.02, 0.05, 1.5 - (i % 2) * 0.35);
    S.lampa(px + 9.2, P.vyska(px + 9.2, pz + 4) + 0.5, pz + 4);
    S.plot([[px - 18, pz + 1], [px - 18, pz - 21], [px + 8, pz - 22], [px + 13, pz - 8]], 0.3);
    S.mohyla(px - 8, pz + 14, 5); S.mohyla(38, -58, 4); S.mohyla(14, -22, 3);
    // ---------- cadicove stlpy, skaly, veterne palmy ----------
    S.stlpy(62, 146, 34, 15, 13); S.stlpy(95, 134, 14, 8, 8); S.stlpy(138, -58, 20, 11, 10); S.stlpy(160, -40, 8, 5, 6); S.stlpy(-80, -146, 18, 10, 9);
    for (const [x, z, s] of [[182, 6, 3.4], [190, 22, 2], [118, 150, 2.6], [-20, 172, 3], [112, -110, 2.8], [30, -150, 2.2], [-160, -60, 2.4], [90, 130, 1.6]]) S.balvan(x, z, s, { vyska: 1.7 });
    for (const [x, z, rr, n] of [[-130, 30, 32, 10], [-120, 74, 26, 7], [-20, -40, 26, 7], [8, 108, 24, 6], [112, -72, 24, 6], [-70, -90, 32, 8]]) S.haj(x, z, rr, n, 0.15, 0.7);
    return S.hotovo();
  },
};
