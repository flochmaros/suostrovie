// Vtacia brana (pasmo 4, sever) - dve vysoke ostrohy rozdelene hlbokym prielivom. API: src/ostrovy/index.js
// Pred severnym ustim stoji obrovsky kamenny obluk, pod ktorym prepláva lod; ponad prieliv vedie dlhy lanovy most.
// Na juhu dve male zatoky: zapadna s ciernym pieskom (skrysa zberaca vajec), vychodna s vrakom.
// Objavy: skrysa v ciernej zatoke a stara strazna vatra na vychodnom vrchu.
import { breh, plocha, farbyTerenu, FARBY, stavitel, ZONY, strmy } from './p4s_spolocne.js';

const MOST = [-27, -26.3, 43, -28, 2.2, 2.2];
const OBLUK = [-37, -138, 45, -138];
const VATRA = [92, -42];
const ZATOKY = [[-86, 128, 48], [96, 106, 42]];
const IHLY = [[-198, -80, 10, 28], [-172, -142, 6, 15], [176, -108, 12, 35], [196, 42, 7, 18], [-206, 58, 8, 20], [8, 176, 5, 9], [124, -164, 6, 22]];
const brehZ = (x, P) => { for (let z = 170; z > 40; z -= 1) if (OSTROV.vyska(x, z, P) > 0.9) return z; return 90; };

const OSTROV = {
  meno: 'Vtáčia brána', podnadpis: 'Vtáčie útesy', biom: 'skalnaty', R: 175, ext: 340, H: 38, seed: 4703,
  farby: FARBY,
  farba(x, z, h, f, P) { farbyTerenu(x, z, h, f, P, () => (x < 10 && z > 40 ? P.smooth(10, -10, x) : z < -70 ? 0.8 : 0)); },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.0115, z * 0.0115, 4703);                     // 3x noise
    let t = Math.max(1 - P.elipsa(x + 90, z - 4, 94, 124, 0.16), 1 - P.elipsa(x - 90, z + 8, 82, 110, -0.2)) + 0.22 * n;
    if (t < -0.35) return breh(t, 0, 1, P);
    const det = P.noise(x * 0.04, z * 0.04, 4713);
    const dp = P.distUsecka(x + 9 * n + 4 * det, z, 6, -190, 2, 190);   // prieliv
    t = Math.min(t, (dp - 25) / 85);
    for (const [zx, zz, zr] of ZATOKY) {
      const d = Math.hypot(x - zx, z - zz) / zr;
      if (d < 1.6) t -= 0.6 * (1 - P.smooth(0.5, 1.6, d));
    }
    const vych = x > 4;
    const top = (vych ? 13 + 27 * P.smooth(95, -70, z) : 10 + 23 * P.smooth(85, -60, z)) + 4 * det + 3 * n;
    const cl = Math.max(P.smooth(70, 15, z + 35 * n), P.smooth(58, 34, dp) * P.smooth(110, 70, z));
    let h = breh(t, top, cl, P);
    if (t > 0) h = plocha(h, x, z, VATRA[0], VATRA[1], 9, 39, P, 14);
    h = plocha(h, x, z, -84, 71, 6, 3.4, P, 8);                       // rovinka pod skrysou
    return h;
  },

  vegetacia: {
    zony: { plaz: ZONY.plaz, haj: ZONY.haj, les: ZONY.les, luka: ZONY.luka, planina: ZONY.planina, kroviny: ZONY.kroviny, skaly: ZONY.skaly },
    zona(x, z, h, P) {
      if (h < 0.4) return null;
      if (P.dist(x, z, ...VATRA) < 8 || P.dist(x, z, -84, 72) < 8) return null;
      if (P.distUsecka(x, z, MOST[0], MOST[1], -42, -26) < 3 || P.distUsecka(x, z, MOST[2], MOST[3], 56, -28) < 3) return null;
      if (h < 1.9) return 'plaz';
      if (strmy(OSTROV, x, z, h, P)) return 'skaly';
      const n = P.noise(x * 0.022, z * 0.022, 49);
      if (h > 25) return n > 0.22 ? 'kroviny' : 'planina';
      if (h < 9) return n < -0.22 ? 'luka' : 'haj';
      return n > 0.05 ? 'les' : n < -0.22 ? 'kroviny' : 'luka';
    },
  },

  predmety: { nahodne: ['kamen', 'palica', 'kamen', 'palica', 'kokos', 'musla', 'pierko'], pocet: 95,
    pevne: [['zlata_minca', -86, 73], ['zlata_minca', -83, 74], ['utrzok_mapy', -82, 71.5], ['pierko', 88, -38], ['pierko', -62, -78]] },
  mosty: [MOST],
  teleport: [-80, 76],
  pamiatkyNahlad: [[4, -138, 41, 'kamenný oblúk'], [4, -27, 39, 'lanový most'], [VATRA[0], VATRA[1], 7, 'strážna vatra'], [-84, 72, 7, 'skrýša zberača']],

  pamiatky(P) {
    const S = stavitel(P, 4703), r = S.r, T = P.THREE;
    S.obluk(...OBLUK, 36, 7);
    S.kolizie.push([OBLUK[0], OBLUK[1], 7], [OBLUK[2], OBLUK[3], 7]);
    for (const [x, z] of [[OBLUK[0], OBLUK[1]], [OBLUK[2], OBLUK[3]]]) S.stlp(x + (x < 0 ? -6 : 6), z + 5, 6, 12);
    S.most(MOST);

    // ===== stara strazna vatra na vychodnom vrchu: kamenny podstavec s kovovym kosom =====
    const [vx, vz] = VATRA, y = P.vyska(vx, vz);
    for (let v = 0; v < 6; v++) for (let i = 0; i < 12; i++) {
      const a = (i + (v % 2) * 0.5) / 12 * 6.283, rr = 2.4 - v * 0.17;
      S.kocka((i + v) % 3 ? 0x8f99a8 : 0x778293, vx + Math.cos(a) * rr, y + 0.25 + v * 0.52, vz + Math.sin(a) * rr, 0.8, 0.52, 1.25 - v * 0.08, -a);
    }
    S.kus(0x3a3f47, new T.CylinderGeometry(1.5, 0.8, 1.1, 10, 1, true), vx, y + 3.9, vz);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; S.tyc(0x3a3f47, [vx + Math.cos(a) * 1.5, y + 4.4, vz + Math.sin(a) * 1.5], [vx + Math.cos(a) * 1.75, y + 5.2, vz + Math.sin(a) * 1.75], 0.06, 4); }
    for (let i = 0; i < 9; i++) S.tyc(0x2a2420, [vx + (r() - 0.5) * 2, y + 3.9, vz + (r() - 0.5) * 2], [vx + (r() - 0.5) * 1.4, y + 5, vz + (r() - 0.5) * 1.4], 0.1, 5);
    S.kolizie.push([vx, vz, 2.7]);
    S.muzik(vx - 6, vz + 5, 5); S.kos(vx + 4, vz + 3);

    // ===== skrysa zberaca vajec v ciernej zatoke: pristresok medzi balvanmi =====
    const sy = P.vyska(-84, 70);
    for (const [u, v, s] of [[-5, -1, 2.6], [5, -2, 2.2], [-3, -5, 3], [2, -6, 3.2], [6, 2, 1.4]]) { S.kamen(0x6f7b8d, -84 + u, P.vyska(-84 + u, 70 + v) + s * 0.3, 70 + v, s, 0.85); S.kolizie.push([-84 + u, 70 + v, s * 0.85]); }
    for (const u of [-2.4, 2.4]) { S.tyc(0x6e4e2c, [-84 + u, sy - 0.4, 73], [-84 + u, sy + 2.2, 73], 0.12); S.kolizie.push([-84 + u, 73, 0.3]); }
    for (let i = 0; i < 26; i++) S.tyc(i % 3 ? 0xb39a52 : 0x8f7c3e, [-86.6 + i * 0.21, sy + 2.35 + (r() - 0.5) * 0.15, 73.5], [-86.6 + i * 0.21, sy + 3 + (r() - 0.5) * 0.2, 68], 0.1, 4);
    S.truhla(-84, 69.5, 0.15); S.kos(-86.4, 70.5); S.kos(-81.7, 70.2);
    S.ohnisko(-78, 77);

    S.vrak(86, brehZ(86, P) - 2, 2.6, 1);

    // ===== vtaky =====
    for (const [x, z, pol, v] of IHLY) { S.stlp(x, z, pol, v); S.kolonia(x, z, pol * 0.4, 6); }
    S.obklad(-60, -10, 1.9, 4.9, 240, 7);
    S.obklad(64, -10, -1.75, 1.2, 240, 7);
    for (let z = -100; z <= 40; z += 7) for (const k of [-1, 1]) if (Math.abs(z + 27) > 9) S.pilier(4, z, 4 + k * 60, z, 12);
    S.rimsy(-6, -20, 2.4, 4.9, 230, 28, 8, 30);
    S.rimsy(14, -20, -1.8, 0.7, 230, 28, 8, 34);
    for (let z = -95; z <= 40; z += 15) {                               // rimsy v stenach prielivu (zo stredu prielivu do stran)
      for (const k of [-1, 1]) {
        for (let d = 6; d < 60; d++) {
          const x = 4 + k * d, yy = P.vyska(x, z), cielY = 6 + r() * 16;
          if (yy > cielY) { S.kocka(0x7d889a, x - k * 0.8, yy - 0.5, z, 2.2, 0.8, 4); for (let i = 0; i < 4; i++) S.vtak(x - k * 1.2, yy - 0.12, z - 1.5 + i, k > 0 ? -1.57 : 1.57, 1.2); break; }
        }
      }
    }
    S.kolonia(-72, -66, 12, 34); S.kolonia(70, -80, 11, 30); S.kolonia(124, -6, 9, 18);
    for (let i = 0, k = 0; i < 300 && k < 30; i++) {
      const x = (r() - 0.5) * 330, z = (r() - 0.5) * 260, h = P.vyska(x, z);
      if (h < 1.5 || Math.abs(P.vyska(x + 2, z) - h) > 1.4 || P.dist(x, z, vx, vz) < 10 || P.dist(x, z, -83, 73) < 11 || Math.abs(z + 27) < 6) continue;
      S.palma(x, z, 0.5 + (r() - 0.5) * 0.4, 0.75 + r() * 0.55); k++;
    }
    S.kridle([[4, 48, -138, 38, 40], [-100, 52, -80, 45, 24], [105, 58, -60, 45, 24], [4, 55, -30, 80, 18]]);
    return S.hotovo();
  },
};
export default OSTROV;
