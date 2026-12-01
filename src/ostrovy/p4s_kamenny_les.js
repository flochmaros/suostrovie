// Kamenny les (pasmo 4, sever, zapadny okraj) - tyrkysova laguna uprostred lesa skalnych stlpov. API: src/ostrovy/index.js
// Styri stolove skaly s travnatym vrchom spajaju tri lanove mosty; na prvu vedie skalna rampa od juhozapadnej plaze.
// Objavy: obrie hniezdo morskeho orla na najvyssom stole a tabor lanarov pri lagune.
import { breh, farbyTerenu, FARBY, stavitel, ZONY, strmy } from './p4s_spolocne.js';

const LAGUNA = [0, 32];
const STOLY = [[-108, 5, 24, 22], [-62, -82, 22, 27], [32, -108, 27, 34], [112, -40, 22, 24]];   // x, z, r, vyska
const RAMPA = [-124, 98, -110, 22];
// mosty: konce 3 m od hrany stolov
const MOSTY = [[-98.3, -13.6, -71.2, -65.2, 1.7, 2.2], [-43.6, -87.1, 8.8, -101.6, 1.6, 2.2], [50.3, -92.4, 97.5, -52.3, 1.9, 2.2]];
const IHLY = [[-198, -62, 12, 33], [-222, 42, 8, 21], [-165, -136, 10, 27], [-82, -190, 15, 44], [10, -202, 7, 19], [96, -184, 12, 36],
  [182, -112, 9, 24], [214, -8, 14, 41], [188, 94, 8, 17], [130, 168, 10, 25], [-168, 142, 12, 30], [-78, 196, 6, 13], [78, 206, 5, 10],
  [-18, 28, 5, 13], [24, 52, 3, 7], [-120, -48, 5, 15], [78, -142, 6, 22]];

const OSTROV = {
  meno: 'Kamenný les', podnadpis: 'Vtáčie útesy', biom: 'skalnaty', R: 190, ext: 380, H: 30, seed: 4702,
  farby: FARBY,
  farba(x, z, h, f, P) { farbyTerenu(x, z, h, f, P, () => (x > 30 || z < -60 ? 0.9 : 0)); },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.012, z * 0.012, 4702);                       // 3x noise
    const t = 1 - P.elipsa(x, z, 188, 166, 0.3) + 0.2 * n;
    if (t < -0.35) return breh(t, 0, 1, P);
    const det = P.noise(x * 0.045, z * 0.045, 4712);
    let h = breh(t, 6 + 3 * n + 2.5 * det, P.smooth(40, -50, z + 40 * n), P);
    // laguna s priechodom na juh
    const dl = P.dist(x + 22 * n, z + 8 * det, ...LAGUNA);
    if (dl < 82) h = P.lerp(h, Math.min(h, -3.2 + det), P.smooth(80, 50, dl));
    const dk = P.distUsecka(x + 14 * n, z, 0, 40, 22, 230);
    if (dk < 36) h = P.lerp(h, Math.min(h, -3.4), P.smooth(35, 16, dk));
    // stolove skaly
    for (const [sx, sz, r, v] of STOLY) {
      const d = Math.hypot(x - sx, z - sz) + 2.2 * det;
      if (d < r + 11) h = P.lerp(h, Math.max(h, v + 0.7 * n), P.smooth(r + 10, r + 0.5, d));
    }
    // skalna rampa na prvy stol
    const dr = P.distUsecka(x, z, ...RAMPA);
    if (dr < 13) {
      const u = P.clamp((RAMPA[1] - z) / (RAMPA[1] - RAMPA[3]), 0, 1);
      h = P.lerp(h, Math.max(h, P.lerp(2.2, 22, u)), P.smooth(12, 5, dr));
    }
    return h;
  },

  vegetacia: {
    zony: { plaz: ZONY.plaz, haj: ZONY.haj, les: ZONY.les, luka: ZONY.luka, stol: ZONY.planina, kroviny: ZONY.kroviny, skaly: ZONY.skaly },
    zona(x, z, h, P) {
      if (h < 0.4) return null;
      if (P.dist(x, z, 32, -108) < 7 || P.dist(x, z, -52, -8) < 9) return null;      // orlie hniezdo, tabor
      if (P.distUsecka(x, z, ...RAMPA) < 4) return null;
      if (h < 1.9) return 'plaz';
      if (strmy(OSTROV, x, z, h, P)) return 'skaly';
      if (h > 17) return 'stol';
      const nn = P.noise(x * 0.025, z * 0.025, 48);
      if (P.dist(x, z, ...LAGUNA) < 100) return nn < -0.2 ? 'luka' : 'haj';
      return nn > 0.1 ? 'les' : nn < -0.2 ? 'kroviny' : 'luka';
    },
  },

  predmety: { nahodne: ['kamen', 'palica', 'kamen', 'palica', 'kokos', 'musla', 'pierko'], pocet: 100,
    pevne: [['pierko', 26, -104], ['pierko', 37, -111], ['pierko', 35, -101], ['nacrt', 28, -112], ['pierko', 115, -36]] },
  mosty: MOSTY,
  teleport: [-122, 108],
  pamiatkyNahlad: [[32, -108, 6, 'orlie hniezdo'], [-52, -8, 8, 'tábor lanárov'], [112, -40, 6, 'strážna lávka'], [-124, 98, 6, 'rampa']],

  pamiatky(P) {
    const S = stavitel(P, 4702), r = S.r;
    for (const m of MOSTY) S.most(m);

    // ===== obrie hniezdo morskeho orla na najvyssom stole =====
    const y = P.vyska(32, -108);
    for (let i = 0; i < 150; i++) {
      const a = r() * 6.283, d = 2.6 + r() * 1.5, v = r() * 1.2, u = a + 1.57 + (r() - 0.5) * 0.9, l = 0.9 + r() * 1.4;
      const x = 32 + Math.cos(a) * d, z = -108 + Math.sin(a) * d;
      S.tyc([0x8a6a3c, 0x6e5330, 0xa5864e][i % 3], [x - Math.cos(u) * l, y + v + (r() - 0.5) * 0.4, z - Math.sin(u) * l], [x + Math.cos(u) * l, y + v + (r() - 0.5) * 0.4, z + Math.sin(u) * l], 0.1, 4);
    }
    for (const [u, v] of [[-0.7, 0.2], [0.6, -0.4], [0.3, 0.8]]) S.kus(0xcfe8e0, new P.THREE.IcosahedronGeometry(0.55, 1), 32 + u, y + 0.75, -108 + v, u * 0.3, 0, v * 0.3, [1, 1.35, 1]);
    for (let i = 0; i < 9; i++) S.tyc(0xe8e2cc, [32 + (r() - 0.5) * 4, y + 0.15, -108 + (r() - 0.5) * 4], [32 + (r() - 0.5) * 4, y + 0.3, -108 + (r() - 0.5) * 4], 0.07, 4);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; if (i > 2) S.kolizie.push([32 + Math.cos(a) * 3.4, -108 + Math.sin(a) * 3.4, 0.55]); }
    S.vtak(32.2, y + 1.1, -111.5, 0.2, 3.2);                                       // orol strazi hniezdo

    // ===== strazna lavka na vychodnom stole =====
    const y4 = P.vyska(112, -40);
    for (const [u, v] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { S.tyc(0x6e4e2c, [112 + u * 1.2, y4 - 0.4, -40 + v * 1.2], [112 + u, y4 + 5, -40 + v], 0.14, 6); S.kolizie.push([112 + u * 1.2, -40 + v * 1.2, 0.35]); }
    for (let i = 0; i < 12; i++) S.kocka(i % 3 ? 0xa57c4a : 0x8a6338, 110.3 + i * 0.31, y4 + 3.6, -40, 0.27, 0.1, 3.6);
    S.kus(0xd8c89a, new P.THREE.ConeGeometry(2.8, 1.4, 4, 1, true), 112, y4 + 5.6, -40, 0, 0.79, 0);
    S.kos(115.5, -36); S.muzik(104, -48, 6);

    // ===== tabor lanarov pri lagune: navijak na lana, stojany, kose =====
    const ty = P.vyska(-52, -8);
    for (const u of [-1.6, 1.6]) { S.tyc(0x6e4e2c, [-52 + u, ty - 0.3, -9], [-52 + u * 0.6, ty + 1.7, -8], 0.12); S.tyc(0x6e4e2c, [-52 + u, ty - 0.3, -7], [-52 + u * 0.6, ty + 1.7, -8], 0.12); S.kolizie.push([-52 + u, -8, 0.5]); }
    S.tyc(0x8a6338, [-53.4, ty + 1.45, -8], [-50.6, ty + 1.45, -8], 0.12);
    for (let i = 0; i < 6; i++) S.kus(0xd9c08a, new P.THREE.TorusGeometry(0.4, 0.07, 5, 12), -52.6 + i * 0.24, ty + 1.45, -8, 0, Math.PI / 2, 0);
    for (let i = 0; i < 3; i++) S.kus(0xcdb27c, new P.THREE.TorusGeometry(0.55 - i * 0.08, 0.12, 5, 14), -48, P.vyska(-48, -5) + 0.15 + i * 0.2, -5, Math.PI / 2, 0, 0);
    S.ohnisko(-48, -12); S.kos(-55, -4); S.kos(-56, -5.4); S.truhla(-57, -11, 1.1);
    S.vrak(-6, -34, 0.25, 0.9);

    // ===== skalne stlpy, vtaky =====
    for (const [x, z, pol, v] of IHLY) {
      S.stlp(x, z, pol, v);
      if (pol > 5) { S.kolonia(x, z, pol * 0.4, Math.round(pol * 0.7)); if (r() < 0.6) S.palma(x + 1, z, 0.5, 0.6); }
    }
    for (const [sx, sz, pol] of STOLY) for (let i = 0; i < pol * 0.9; i++) {     // piliere okolo stolov (nie pod mostmi a na rampe)
      const a = i / (pol * 0.9) * 6.283, x = sx + Math.cos(a) * (pol + 13), z = sz + Math.sin(a) * (pol + 13);
      if (P.distUsecka(x, z, ...RAMPA) > 15 && MOSTY.every(m => P.distUsecka(sx + Math.cos(a) * pol, sz + Math.sin(a) * pol, ...m.slice(0, 4)) > 6)) S.pilier(x, z, sx, sz, 17, 10.5);
    }
    for (const [sx, sz, pol] of STOLY) S.rimsy(sx, sz, -3.14, 3.14, pol + 16, 14, 6, 18);
    S.kolonia(-70, -94, 8, 14); S.kolonia(46, -118, 8, 20); S.kolonia(122, -30, 8, 14);
    for (let i = 0, k = 0; i < 300 && k < 28; i++) {
      const x = (r() - 0.5) * 320, z = (r() - 0.5) * 290, h = P.vyska(x, z);
      if (h < 1.4 || h > 12 || Math.abs(P.vyska(x + 2, z) - h) > 1.2 || P.distUsecka(x, z, ...RAMPA) < 9 || P.dist(x, z, -52, -8) < 11) continue;
      S.palma(x, z, 0.5 + (r() - 0.5) * 0.4, 0.7 + r() * 0.5); k++;
    }
    S.kridle([[32, 52, -108, 28, 18], [-80, 55, -185, 35, 25], [200, 52, -20, 35, 25], [0, 40, 30, 90, 22]]);
    return S.hotovo();
  },
};
export default OSTROV;
