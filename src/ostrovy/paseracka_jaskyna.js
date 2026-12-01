// Paseracka jaskyna (pasmo 4) - tajny zadny vchod do Cierneho zuba (ticha cesta, S4). HRUBY TVAR. API: src/ostrovy/index.js
// Skalnaty ostrov za pevnostou. Skryta zatocina je na SEVERE (z pevnosti ju nevidno). Z nej vedie uzka skalna chodba
// na juh do vnutra skaly; strop su zatial bloky. Na konci su dvere do chodby POD MOROM, ktora vyusti poklopom na terase
// pevnosti (cierny_zub.pevnost.poklopChodby). Terén je vyskova mapa, takze previs ani tunel pod morom sa neda vymodelovat -
// prechod medzi dverami a poklopom spravi S4.
const ZATOKA = [4, -78];
const CHODBA = [[2, -70], [-6, -34], [10, -4], [4, 26]];   // lomena chodba
const PODLAHA = 1.4;
const DVERE = [4, 30];

function dChodba(x, z, P) {
  let d = 99;
  for (let i = 1; i < CHODBA.length; i++) d = Math.min(d, P.distUsecka(x, z, ...CHODBA[i - 1], ...CHODBA[i]));
  return d;
}

export default {
  meno: 'Pašerácka jaskyňa', podnadpis: 'Skrytá zátočina', biom: 'skalnaty', R: 90, ext: 175, H: 24, seed: 4808,
  farby: { tr: [0x4c6036, 0x38482c], piesok: 0xa89c84, skala: 0x3a3940, plaz: 1.2, tmavy: true },
  tunel: { dvere: DVERE, vychodNa: 'cierny_zub' },         // pre S4

  vyska(x, z, P) {
    const n = P.fbm(x * 0.018, z * 0.018, 4808);                       // 3x noise
    const t = 1 - P.elipsa(x, z, 92, 82, 0.2) + 0.2 * n;
    let h = t >= 0 ? 0.6 + (15 + 9 * P.ridge(x * 0.035, z * 0.035, 4811)) * P.smooth(0, 0.2, t) : 0.6 + t * 55;
    // zatocina na severe: plytka voda a uzka plaz
    const dz = P.elipsa(x - ZATOKA[0], z - ZATOKA[1], 30, 22) - 0.1 * n;
    if (dz < 1.8) h = Math.min(h, dz < 1 ? -2.6 + 1.9 * dz * dz : -0.7 + (dz - 1) * 6);
    const dk = P.distUsecka(x, z, ZATOKA[0], ZATOKA[1], 20, -170) - 11;   // vjazd zo severu
    h = Math.min(h, dk < 0 ? -2.6 : -2.6 + dk * 0.9);
    // chodba: rovna podlaha, zvisle steny
    const d = dChodba(x, z, P);
    if (d < 6 && h > PODLAHA) h = P.lerp(PODLAHA, h, P.smooth(3.2, 6, d));
    return h;
  },

  vegetacia: {
    zony: { skaly: { balvan: 0.25, kamienky: 0.6, trava: 3, ker: 0.15, strom: 0.05 }, plaz: { kamienky: 0.6, palma: 0.25 } },
    zona(x, z, h, P) { return h < 0.6 || dChodba(x, z, P) < 7 ? null : h < 2 ? 'plaz' : 'skaly'; },
  },

  predmety: { nahodne: ['kamen', 'palica'], pocet: 20 },
  teleport: [0, -60],
  pamiatkyNahlad: [[CHODBA[0][0], CHODBA[0][1], 5, 'vchod'], [DVERE[0], DVERE[1], 4, 'dvere pod more'], [ZATOKA[0], ZATOKA[1], 18, 'zátočina']],

  // docasny strop chodby (skalne dosky nad hlavou) a tmave dvere na konci
  pamiatky(P) {
    const T = P.THREE, objekty = [], kolizie = [], r = P.rng(4808);
    const skala = P.mat(0x2f2e34, { flatShading: true }), geo = new T.BoxGeometry(1, 1, 1);
    for (let i = 1; i < CHODBA.length; i++) {
      const [ax, az] = CHODBA[i - 1], [bx, bz] = CHODBA[i], l = Math.hypot(bx - ax, bz - az);
      for (let s = i === 1 ? 10 : 0; s < l; s += 4) {
        const m = new T.Mesh(geo, skala);
        m.position.set(ax + (bx - ax) * s / l, PODLAHA + 6.2 + r() * 0.5, az + (bz - az) * s / l);
        m.rotation.y = Math.atan2(bx - ax, bz - az) + (r() - 0.5) * 0.3; m.scale.set(11 + r() * 2, 2.2 + r(), 5);
        objekty.push(m);
      }
    }
    const dvere = new T.Mesh(geo, P.mat(0x1c140e, { flatShading: true }));
    dvere.position.set(DVERE[0], PODLAHA + 2, DVERE[1]); dvere.scale.set(7, 4.4, 0.8); dvere.rotation.y = -0.2;
    objekty.push(dvere); kolizie.push([DVERE[0] - 2, DVERE[1] + 0.4, 2], [DVERE[0] + 2, DVERE[1] - 0.4, 2]);
    return { objekty, kolizie };
  },
};
