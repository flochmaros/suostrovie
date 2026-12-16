// Cierny zub (pasmo 4) - piratska osada v skrytej zatoke. Strma cierna skala; na zapade kroviaci sa kanal (~40 m) vedie do pokojnej zatoky,
// pri nej nabrezie, mola a zeriav, na vychodnom svahu terasy s domami, hore citadela, na vrchole pozorovatelna, na severe pasericka zatoka.
// Teren a rozlozenie: osada_teren.js (cisla), osada_stavby.js (budovy a kolizie), src/pevnost.js (3D). Struktura: NAVRH.md "Cierny zub v2".
import { TY, LOD, AI, ZONY } from './pevnost_plan.js';
import { terenOsady, sietOsady, KANAL, ZATOKA, budova } from './osada_teren.js';
import { farbaCZ, zonaCZ, ZONY as ZONY_CZ, druhBalvanuCZ, zhlukyCZ } from './cierny_zub_porast.js';

const POKLOP = [AI.poklop[0], AI.poklop[1]];
const BRANA = [AI.brana.u, AI.brana.v];
const SKLAD = budova('sklad');

export default {
  meno: 'Čierny zub', podnadpis: 'Pirátska osada', biom: 'skalnaty', R: 300, ext: 520, H: 60, seed: 4101,
  farby: { tr: [0x55663a, 0x3c4a30], piesok: 0x8d8474, dno: 0x6a6a62, skala: 0x35343a, hl: 0x4a4038, hlPrah: 0.05, plaz: 1.2, tmavy: true },

  // udaje pre mapu a AI (lokalne suradnice)
  pevnost: { terasa: { x: 237, z: 0, y: TY }, pristav: { x: ZATOKA.cx, z: ZATOKA.cz, r: 80 }, vjazd: KANAL.map(([x, z]) => [x, z]).reverse(), brana: BRANA, poklopChodby: POKLOP, kotviskoLode: { x: LOD.u, z: LOD.v, smer: Math.PI / 2 } },

  // konecna vyska (breh, more, mesto, cesty, pady pod budovami) je v osada_teren.js: `terenOsady` - tam sa budovy, cesty aj AI berú z rovnakej zeme
  vyska(x, z) { return terenOsady(x, z); },
  vyskaSiete(x, z, y) { return sietOsady(x, z, y); },      // len kreslena siet: o kus nizsie pod podlahami budov

  // farba terenu (zatoka, breh, trava, hlina, skaly) a porast: cierny_zub_porast.js; `detaily` zapne dodatocne detaily v shaderi terenu
  detaily: true,
  // voda v zatoke a kanali ma tlmenejsiu farbu (ocean.js: uZatoka): kruhy [x, z, polomer] kryju zatoku aj kanal
  voda: { kruhy: [[ZATOKA.cx, ZATOKA.cz, 110], ...KANAL.map(([x, z, w]) => [x, z, w + 26])].slice(0, 11) },
  farba: farbaCZ,
  vegetacia: {
    zony: ZONY_CZ,
    zona: zonaCZ,
    druhBalvanu: druhBalvanuCZ,
    zhluky: zhlukyCZ,
    oblast: [-300, 330, -300, 300],     // vzorkuje sa len tam, kde je ostrov (viac rastlin na jednotku plochy)
    limit: 2.5,                          // strop poctu pokusov x2,5 (osada ma hustu travu a kriky)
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
