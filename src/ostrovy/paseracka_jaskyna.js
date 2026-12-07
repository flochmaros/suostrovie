// Paseracka jaskyna (pasmo 4) - tajny zadny vchod do Cierneho zuba (ticha cesta). API: src/ostrovy/index.js
// Skalnaty ostrov za pevnostou. Skryta zatocina je na SEVERE (z pevnosti ju nevidno). Z nej sa da vplavat KANOE do chodby
// so stropom, na konci je sucha sien so skladom, paka, mreza a dvere do chodby POD MOROM, ktora vyusti poklopom v pevnosti
// (terén je vyskova mapa, tunel pod morom sa neda vymodelovat - prechod robi src/pevnost.js). Skaly a strop: pevnost_plan.js.
import { CHODBA, VODA_DO, STROP_OD, KONIEC, DVERE, sirkaJaskyne, naChodbe } from './pevnost_plan.js';
const ZATOKA = [4, -78];

export default {
  meno: 'Pašerácka jaskyňa', podnadpis: 'Skrytá zátočina', biom: 'skalnaty', R: 90, ext: 175, H: 24, seed: 4808,
  farby: { tr: [0x4c6036, 0x38482c], piesok: 0xa89c84, skala: 0x3a3940, plaz: 1.2, tmavy: true },
  tunel: { dvere: DVERE, vychodNa: 'cierny_zub' },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.018, z * 0.018, 4808);                       // 3x noise
    const t = 1 - P.elipsa(x, z, 92, 82, 0.2) + 0.2 * n;
    let h = t >= 0 ? 0.6 + (15 + 9 * P.ridge(x * 0.035, z * 0.035, 4811)) * P.smooth(0, 0.2, t) : 0.6 + t * 55;
    // zatocina na severe: plytka voda a uzka plaz
    const dz = P.elipsa(x - ZATOKA[0], z - ZATOKA[1], 30, 22) - 0.1 * n;
    if (dz < 1.8) h = Math.min(h, dz < 1 ? -2.6 + 1.9 * dz * dz : -0.7 + (dz - 1) * 6);
    const dk = P.distUsecka(x, z, ZATOKA[0], ZATOKA[1], 20, -170) - 11;   // vjazd zo severu
    h = Math.min(h, dk < 0 ? -2.6 : -2.6 + dk * 0.9);
    // chodba: v strede voda pre kanoe, po bokoch lavica, na konci sucha sien; steny su zvisle
    if (z > STROP_OD - 3 && z < KONIEC + 4) {
      const d = naChodbe(x, z)[0], w = sirkaJaskyne(z);
      if (d < w + 3) {
        const voda = -2.4 + 3.05 * P.smooth(4.7, 5.6, d);
        const dno = P.lerp(voda, 0.9, P.smooth(VODA_DO - 2, VODA_DO + 4, z));
        h = P.lerp(dno, h, P.smooth(w + 0.8, w + 3, d));
      }
    }
    return h;
  },

  vegetacia: {
    zony: { skaly: { balvan: 0.25, kamienky: 0.6, trava: 3, ker: 0.15, strom: 0.05 }, plaz: { kamienky: 0.6, palma: 0.25 } },
    zona(x, z, h) { return h < 0.6 || naChodbe(x, z)[0] < 13 ? null : h < 2 ? 'plaz' : 'skaly'; },
  },

  predmety: { nahodne: ['kamen', 'palica'], pocet: 20 },
  teleport: [1.8, -32],
  pamiatkyNahlad: [[CHODBA[0][0], CHODBA[0][1], 5, 'vchod'], [DVERE[0], DVERE[1], 4, 'dvere pod more'], [ZATOKA[0], ZATOKA[1], 18, 'zátočina']],
};
