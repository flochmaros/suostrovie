// Perlova laguna (pasmo 4) - atol s hlbokou lagunou na potapanie: perly pre majak 4 (perly, zraloky: S6). HRUBY TVAR. API: src/ostrovy/index.js
// Prstenec nizkych piesocnych ostrovcekov, uprostred -9 m, po obvode plytsia lavica. Dva priechody (juh a vychod).
const TAU = Math.PI * 2, RR = 135;
const PRIECHODY = [1.45, -0.25];
const uhol = (a, b) => { let d = a - b; d -= TAU * Math.round(d / TAU); return Math.abs(d); };

export default {
  meno: 'Perlová laguna', podnadpis: 'Hlboký atol', biom: 'atol', R: 170, ext: 300, H: 4, seed: 4606,

  vyska(x, z, P) {
    const r = Math.hypot(x, z) + 1e-6, a = Math.atan2(z, x), cx = x / r, cz = z / r;
    const n = P.noise(cx * 2.2 + 3, cz * 2.2 + 7, 4606), m = P.noise(cx * 5 + 1, cz * 5 + 2, 4611);
    const fine = P.noise(x * 0.03, z * 0.03, 4613);
    const w = 28 + 14 * m, dr = r - RR - 20 * n;
    const motu = P.smooth(-0.35, 0.05, n * 1.4 + m * 0.6);             // kde je prstenec nad vodou
    let h = -1.4 + motu * 4 * P.smooth(0, 0.65, 1 - Math.abs(dr) / w);
    if (dr < 0) h = P.lerp(h, -9 + 2.5 * fine, P.smooth(22, 75, -dr));  // hlboke dno laguny
    else if (dr > w * 0.8) { const o = dr - w * 0.8; h = Math.min(h, -1.4 - o * 0.6 - o * o * 0.012); }
    for (const pa of PRIECHODY) {
      const bok = uhol(a, pa) * r;
      if (bok < 34 && r > 70) h = Math.min(h, P.lerp(-4.5, 2, P.smooth(14, 34, bok)));
    }
    return h;
  },

  vegetacia: {
    zony: { motu: { palma: 0.5, ker: 0.2, trava: 6, aloe: 0.1, kvet: 0.15, kamienky: 0.5 }, piesok: { kamienky: 0.6, trava: 1 } },
    zona(x, z, h) { return h < 0.4 ? null : h > 1.2 ? 'motu' : 'piesok'; },
  },

  predmety: { nahodne: ['musla', 'kokos', 'palica', 'kamen'], pocet: 500 },
  teleport: [-RR, 0],
  pamiatkyNahlad: PRIECHODY.map(a => [Math.cos(a) * RR, Math.sin(a) * RR, 14, 'priechod']),
};
