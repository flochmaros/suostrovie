// Zubate utesy (pasmo 4) - dlhy pas skal medzi Pristavom a Ciernym zubom: riskantna skratka. HRUBY TVAR (detail: S6). API: src/ostrovy/index.js
// Diagonalny hreben (SSV -> JJZ) z ostrych skal a plytcin. Cez stred vedie klukaty priechod; skaly pod hladinou,
// ktore trhaju trup, su v src/utesy.js (pas 'zubate' sleduje rovnaku os OS).
export const OS = [[75, -195], [20, -70], [-20, 60], [-85, 190]];   // os hrebena (lokalne)
// skalne zuby nad vodou: [x, z, polomer, vyska]
const ZUBY = [[78, -188, 16, 17], [55, -152, 11, 9], [48, -118, 19, 24], [14, -86, 9, 12], [32, -54, 13, 8], [-4, -30, 10, 15],
  [-24, 44, 15, 21], [-6, 78, 8, 7], [-46, 92, 20, 13], [-52, 140, 11, 18], [-84, 160, 14, 10], [-88, 196, 9, 14],
  [96, -140, 7, 6], [-62, 62, 7, 5], [38, -8, 6, 4]];

export default {
  meno: 'Zubaté útesy', podnadpis: 'Nebezpečná skratka', biom: 'skalnaty', R: 160, ext: 260, H: 24, seed: 4404,
  farby: { tr: [0x4c5c36, 0x3a482c], piesok: 0x8d8474, dno: 0x55584e, skala: 0x3d3b42, hl: 0x4a4038, hlPrah: 0.1, plaz: 1.2, tmavy: true },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.02, z * 0.02, 4404);                         // 3x noise
    let d = 999;
    for (let i = 1; i < OS.length; i++) d = Math.min(d, P.distUsecka(x, z, ...OS[i - 1], ...OS[i]));
    // plytka lavica pod hrebenom
    let h = -4.5 + 2.5 * n - Math.max(0, d - 45) * 0.4;
    for (const [zx, zz, zr, zv] of ZUBY) {
      const u = Math.hypot(x - zx, z - zz) / zr + 0.35 * n;
      if (u < 1.6) h = Math.max(h, u < 1 ? 0.5 + zv * Math.pow(1 - u, 0.7) : 0.5 - (u - 1) * 14);
    }
    return h;
  },

  vegetacia: {
    zony: { skaly: { balvan: 0.3, kamienky: 0.8, trava: 1.5, aloe: 0.1 } },
    zona(x, z, h) { return h > 0.8 ? 'skaly' : null; },
  },

  predmety: { nahodne: ['kamen'], pocet: 20 },
  os: OS,                                               // utesy.js: pas skal pozdlz hrebena
  teleport: [48, -112],
  pamiatkyNahlad: [[4, 12, 25, 'priechod']],
};
