// Cierny zub (pasmo 4) - piratska osada v skrytej zatoke. Strma cierna skala; na zapade kroviaci sa kanal (~40 m) vedie do pokojnej zatoky,
// pri nej nabrezie, mola a zeriav, na vychodnom svahu terasy s domami, hore citadela, na vrchole pozorovatelna, na severe pasericka zatoka.
// Teren a rozlozenie: osada_teren.js (cisla), osada_stavby.js (budovy a kolizie), src/pevnost.js (3D). Struktura: NAVRH.md "Cierny zub v2".
import { TY, LOD, AI, ZONY } from './pevnost_plan.js';
import { capVoda, terenOsady, vahaMesta, maskaMesta, KANAL, ZATOKA, budova } from './osada_teren.js';
import { smooth } from './pomoc.js';

const POKLOP = [AI.poklop[0], AI.poklop[1]];
const BRANA = [AI.brana.u, AI.brana.v];
const SKLAD = budova('sklad');

export default {
  meno: 'Čierny zub', podnadpis: 'Pirátska osada', biom: 'skalnaty', R: 300, ext: 520, H: 60, seed: 4101,
  farby: { tr: [0x55663a, 0x3c4a30], piesok: 0x8d8474, dno: 0x6a6a62, skala: 0x35343a, hl: 0x4a4038, hlPrah: 0.05, plaz: 1.2, tmavy: true },

  // udaje pre mapu a AI (lokalne suradnice)
  pevnost: { terasa: { x: 237, z: 0, y: TY }, pristav: { x: ZATOKA.cx, z: ZATOKA.cz, r: 80 }, vjazd: KANAL.map(([x, z]) => [x, z]).reverse(), brana: BRANA, poklopChodby: POKLOP, kotviskoLode: { x: LOD.u, z: LOD.v, smer: Math.PI / 2 } },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.007, z * 0.007, 4101), r = P.ridge(x * 0.028, z * 0.028, 4107);
    const t = 1 - P.elipsa(x, z + 10, 285, 262, -0.15) + 0.17 * n;
    if (t < 0) {
      const s = -t, h = 0.5 - (s * 70 + s * s * 140);
      return h < -30 ? h : Math.min(h, capVoda(x, z));              // kanal a zatoka siahaju aj za breh
    }
    const stary = 17 + 7 * r + 5 * n, m = vahaMesta(x, z);
    const zaklad = m > 0 ? stary + (terenOsady(x, z) - stary) * m : stary;
    return Math.min(zaklad * smooth(0, 0.07, t) + 0.5, capVoda(x, z));
  },

  vegetacia: {
    zony: {
      skaly: { balvan: 0.12, kamienky: 0.35, trava: 1.2, aloe: 0.05, ker: 0.04 },
      vrchy: { trava: 3, strom: 0.05, ker: 0.1, balvan: 0.08, kamienky: 0.2 },
    },
    zona(x, z, h, P) {
      if (h < 1.0 || maskaMesta(x, z)) return null;
      return h > 12 && P.noise(x * 0.02, z * 0.02, 41) > 0 ? 'vrchy' : 'skaly';
    },
  },

  predmety: { nahodne: ['kamen', 'kamen', 'palica'], pocet: 60 },
  teleport: [44, 24],
  pamiatkyNahlad: [[237, 0, 40, 'citadela'], [112, 22, 14, 'námestie'], [42, 0, 24, 'mólo'], [-150, -34, 10, 'batéria'], [70, -208, 8, 'pašerácka zátoka'], [200, -158, 6, 'pozorovateľňa'], [SKLAD.x, SKLAD.z, 8, 'sklad']],

  // stavby kresli src/pevnost.js; tu su len prekazky pre lode (mola a kotviaca pirátska lod)
  pamiatky() {
    const kolizie = [];
    for (const [u, v, r, lod] of AI.kolizieLode) kolizie.push([u, v, r, lod ? { lenLode: true, lodPevnosti: true } : { lenLode: true }]);
    return { kolizie };
  },
};
void ZONY;
