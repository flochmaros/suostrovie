// Strazna veza (pasmo 4) - piratska hliadka na skale pred Ciernym zubom (signalny ohen). API: src/ostrovy/index.js
// Strma skala s plochym vrcholom 26 m (veza), na zapadnej strane mala plaz na pristatie a z nej cestička hore.
// Vezu, tabor a kotvisko kresli src/pevnost.js (cisla v pevnost_plan.js).
import { VEZA } from './pevnost_plan.js';
const VRCH = { ...VEZA, r: 17 };
const PLAZ = [-52, 12];
const CESTA = [[-48, 11, 1.6], [-8, 34, 12], [30, 18, 21], [10, 6, 26]];   // x, z, vyska

export default {
  meno: 'Strážna veža', podnadpis: 'Pirátska hliadka', biom: 'skalnaty', R: 62, ext: 170, H: 26, seed: 4707,
  farby: { tr: [0x55663a, 0x3f4e30], piesok: 0xa89c84, skala: 0x3f3d44, plaz: 1.2, tmavy: true },
  veza: VRCH,

  vyska(x, z, P) {
    const n = P.fbm(x * 0.02, z * 0.02, 4707);                         // 3x noise
    const t = 1 - Math.hypot(x, z) / 62 + 0.2 * n;
    let h = t >= 0 ? 1 + 21 * P.smooth(0, 0.28, t) : 1 + t * 60;
    const dv = Math.hypot(x - VRCH.x, z - VRCH.z);
    if (dv < VRCH.r + 14) h = P.lerp(h, VRCH.y, P.smooth(VRCH.r + 14, VRCH.r, dv));
    // plaz na zapade
    const dp = Math.hypot(x - PLAZ[0], z - PLAZ[1]);
    if (dp < 30) h = P.lerp(h, -0.6 + P.clamp((x - PLAZ[0] + 8) * 0.13, -1.6, 2.4), P.smooth(30, 15, dp));
    // cesticka hore: useky s plynulym stupanim, vyrezane do skaly
    let naj = 99, vys = 0;
    for (let i = 1; i < CESTA.length; i++) {
      const [ax, az, ay] = CESTA[i - 1], [bx, bz, by] = CESTA[i];
      const k = P.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      const d = Math.hypot(x - ax - (bx - ax) * k, z - az - (bz - az) * k);
      if (d < naj) { naj = d; vys = ay + (by - ay) * k; }
    }
    if (naj < 9) h = P.lerp(h, vys, P.smooth(9, 3.5, naj));
    return h;
  },

  vegetacia: {
    zony: { skaly: { balvan: 0.3, kamienky: 0.7, trava: 3, ker: 0.08 } },
    zona(x, z, h, P) { return h < 1.2 || Math.hypot(x - VRCH.x, z - VRCH.z) < VRCH.r ? null : 'skaly'; },
  },

  predmety: { nahodne: ['kamen', 'palica'], pocet: 20 },
  teleport: [-48, 11],
  pamiatkyNahlad: [[VRCH.x, VRCH.z, 6, 'veža'], [PLAZ[0], PLAZ[1], 10, 'pláž']],

  // prekazky pre lode: kotvisko
  pamiatky() {
    const kolizie = [];
    for (let x = -74; x <= -56; x += 3) kolizie.push([x, 12, 1.6, { lenLode: true }]);
    return { kolizie };
  },
};
