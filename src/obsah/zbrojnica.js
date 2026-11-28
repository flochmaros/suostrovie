// Zbrojnica a sklad predkov v Kovacskej dielni (logika: src/dielna_zbrojnica.js). Cisla bez importov,
// aby ich mohol citat aj ostrov (kolizie v ostrovy/ohniva_hora.js).
// Suradnice dielne: t = do boku, s = od krateru dolu svahom. Rovnake cisla ma nastroje/blender/dielna_zbrojnica.py!
export const OPRAVA = {
  meno: 'Zbrojnica a sklad', popis: 'Vchod do skladu je zasypaný, police rozpadnuté a strecha prepadnutá.',
  potreby: [['kamen', 16], ['obsidian', 4], ['zelezna_hruda', 3], ['drevo', 10]],
};
export const PODLAHA = 30;                                  // vyska 2. terasy
export const PLOCHA = { t0: -19.45, t1: -11.45, s0: 105.55, s1: 112.25 };
export const PRIECKA = { t: -16.2, dvereOd: 107.9, dvereDo: 110.3 };   // medzi sienou a komorou skladu
export const STOL = { t: -13.85, s: 111.25 };               // pracovny stol zbrojara
export const TRUHLA_T = -18.6;
export const TRUHLY = [107.15, 109.1, 111.05];              // s stredov truhlic
export const POLICOK = 24;                                  // policok v jednej truhlici

// kolizne kruhy [t, s, polomer]
const rad = (t0, s0, t1, s1, r = 0.32) => {
  const n = Math.max(1, Math.ceil(Math.hypot(t1 - t0, s1 - s0) / 0.55));
  return Array.from({ length: n + 1 }, (_, i) => [t0 + (t1 - t0) * i / n, s0 + (s1 - s0) * i / n, r]);
};
export const KOLIZIE = [
  ...rad(-19.2, 105.9, -19.2, 111.9),                       // zadna stena skladu
  ...rad(-19.2, 105.85, -14.45, 105.85),                    // severna stena (vedla nej je vchod)
  ...rad(-19.2, 112.0, -11.8, 112.0),                       // juzny nizky mur
  ...rad(PRIECKA.t, 106.1, PRIECKA.t, PRIECKA.dvereOd - 0.25, 0.28),
  ...rad(PRIECKA.t, PRIECKA.dvereDo + 0.25, PRIECKA.t, 111.8, 0.28),
  ...[105.9, 109.0, 112.0].map(s => [-11.8, s, 0.36]),      // predne stlpy
  ...TRUHLY.flatMap(s => [[TRUHLA_T - 0.1, s - 0.35, 0.42], [TRUHLA_T - 0.1, s + 0.35, 0.42]]),
  ...rad(STOL.t - 0.85, STOL.s + 0.1, STOL.t + 0.85, STOL.s + 0.1, 0.45),
  [-15.5, 106.65, 0.4],                                     // figurina v brneni
];
