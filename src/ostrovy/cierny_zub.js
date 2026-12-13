// Cierny zub (pasmo 4) - piratske pristavne mesto z vrakov. API: src/ostrovy/index.js
// Vysoky cierny skalny ostrov so strmymi stenami. Na severovychode vrchol "zub"; na juhozapade chraneny pristav (nabrezie 1.8 m,
// hlbka -7 m, vjazd siroky ~70 m aj pre piratsku lod) s molami. Od pristavu sa po svahu tahne mesto z vrakov (rokliny s visutymi
// mostami), hore na skale je Kapitanovo sidlo. Teren mesta je ANALYTICKY v pevnost_plan.js (`teren`, `maskaMesta`), aby domy stali
// presne; stavby a kolizie: pevnost_plan.js + src/pevnost.js. Poklop tajnej chodby je v sklade vrakov pri pristave.
import { TY, LOD, SIDLO, AI, ZONY, teren, maskaMesta } from './pevnost_plan.js';

const PRISTAV = { x: -110, z: 130, r: 78 };                 // kotlina pristavu
const VJAZD = [[-115, 135], [-175, 205], [-330, 360]];      // kanal z pristavu na juhozapad
const NABREZIE = 1.8;
const ZUB = [[105, -165, 125, 68], [-40, -190, 75, 28]];    // vrcholy: x, z, polomer zakladne, vyska navyse
const BRANA = [SIDLO.u, SIDLO.v + 20];
const POKLOP = [AI.poklop[0], AI.poklop[1]];
const [KX, KZ] = [LOD.u, LOD.v];

export default {
  meno: 'Čierny zub', podnadpis: 'Pirátska pevnosť', biom: 'skalnaty', R: 300, ext: 520, H: 60, seed: 4101,
  farby: { tr: [0x55663a, 0x3c4a30], piesok: 0x8d8474, dno: 0x6a6a62, skala: 0x35343a, hl: 0x4a4038, hlPrah: 0.05, plaz: 1.2, tmavy: true },

  // udaje pre mapu a S4 (lokalne suradnice); vsetko ostatne pre AI je PEVNOST v src/pevnost.js
  pevnost: { terasa: { x: SIDLO.u, z: SIDLO.v, y: TY }, pristav: PRISTAV, vjazd: VJAZD, brana: BRANA, poklopChodby: POKLOP, kotviskoLode: { x: KX, z: KZ, smer: Math.PI } },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.007, z * 0.007, 4101);                       // 3x noise
    const r = P.ridge(x * 0.028, z * 0.028, 4107);                     // 1x noise
    const t = 1 - P.elipsa(x, z + 10, 285, 262, -0.15) + 0.17 * n;
    let h;
    if (t >= 0) h = (17 + 7 * r + 5 * n) * P.smooth(0, 0.07, t) + 0.5;  // strme cierne steny hned pri brehu
    else { const s = -t; h = 0.5 - (s * 70 + s * s * 140); }
    if (h < -30) return h;
    // zuby: spicaty vrchol
    for (const [zx, zz, zr, zv] of ZUB) {
      const u = 1 - Math.hypot(x - zx, z - zz) / zr;
      if (u > 0 && t > 0) h += zv * Math.pow(u, 1.5) * (0.78 + 0.3 * r) * P.smooth(0, 0.12, t);
    }
    const dp = Math.hypot(x - PRISTAV.x, z - PRISTAV.z);
    // pristav: nabrezie okolo kotliny, kotlina a vjazd na juhozapad
    if (dp < PRISTAV.r + 55 && t > -0.1) {
      const w = P.smooth(PRISTAV.r + 55, PRISTAV.r + 24, dp);          // pas nabrezia siroky ~24 m
      h = P.lerp(h, Math.min(h, NABREZIE), w);
    }
    // mesto: analyticky teren (svah od pristavu ku skale sidla, rokliny); len na pevnine
    const m = maskaMesta(x, z) * P.smooth(0, 0.06, t);
    if (m > 0) h = P.lerp(h, teren(x, z), m);
    // voda pristavu: kotlina so zvislym murom nabrezia + kanal von
    let dv = dp - PRISTAV.r;
    for (let i = 1; i < VJAZD.length; i++)
      dv = Math.min(dv, P.distUsecka(x, z, VJAZD[i - 1][0], VJAZD[i - 1][1], VJAZD[i][0], VJAZD[i][1]) - 36);
    if (dv < 3) h = Math.min(h, P.lerp(-7, NABREZIE, P.smooth(-4, 3, dv)));
    return h;
  },

  vegetacia: {
    zony: {
      skaly: { balvan: 0.12, kamienky: 0.35, trava: 1.2, aloe: 0.05, ker: 0.04 },
      vrchy: { trava: 3, strom: 0.05, ker: 0.1, balvan: 0.08, kamienky: 0.2 },
    },
    zona(x, z, h, P) {
      if (h < 1.0) return null;
      if (maskaMesta(x, z) > 0.45) return null;                          // mesto (domy, cesty, rokliny)
      if (Math.hypot(x - PRISTAV.x, z - PRISTAV.z) < PRISTAV.r + 30) return null;
      return h > 12 && P.noise(x * 0.02, z * 0.02, 41) > 0 ? 'vrchy' : 'skaly';
    },
  },

  predmety: { nahodne: ['kamen', 'kamen', 'palica'], pocet: 60 },
  teleport: [-56, 70],
  pamiatkyNahlad: [[SIDLO.u, SIDLO.v, 30, 'sídlo kapitána'], [-45, 66, 40, 'osada z vrakov'], [PRISTAV.x, PRISTAV.z, PRISTAV.r, 'prístav'], [BRANA[0], BRANA[1], 6, 'brána'], [POKLOP[0], POKLOP[1], 4, 'poklop chodby']],

  // stavby kresli src/pevnost.js; tu su len prekazky pre lode (mólo a kotviaca pirátska loď)
  pamiatky() {
    const kolizie = [];
    for (const [u, v, r, lod] of AI.kolizieLode) kolizie.push([u, v, r, lod ? { lenLode: true, lodPevnosti: true } : { lenLode: true }]);
    return { kolizie };
  },
};
