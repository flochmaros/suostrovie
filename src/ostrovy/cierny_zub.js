// Cierny zub (pasmo 4) - piratska pevnost. API: src/ostrovy/index.js
// Vysoky cierny skalny ostrov so strmymi stenami. Na severovychode vrchol "zub", uprostred rovna plosina pre pevnost
// (hradby, budovy a molo: pevnost_plan.js + src/pevnost.js), na juhozapade chraneny pristav (nabrezie 1.8 m, hlbka -7 m,
// vjazd siroky ~70 m aj pre piratsku lod). Od brany vedie cesta dole na nabrezie. Vzadu v kolni je poklop tajnej chodby.
import { F, TY, LOD, MOLO, AI, naOstrov, doZony } from './pevnost_plan.js';

const PRISTAV = { x: -110, z: 130, r: 78 };                 // kotlina pristavu
const VJAZD = [[-115, 135], [-175, 205], [-330, 360]];      // kanal z pristavu na juhozapad
const NABREZIE = 1.8;
const ZUB = [[105, -165, 125, 68], [-40, -190, 75, 28]];    // vrcholy: x, z, polomer zakladne, vyska navyse
const BRANA = naOstrov(F, 0, 48);
const POKLOP = naOstrov(F, AI.poklop[0], AI.poklop[1]);
const [KX, KZ] = naOstrov(F, LOD.u, LOD.v);

export default {
  meno: 'Čierny zub', podnadpis: 'Pirátska pevnosť', biom: 'skalnaty', R: 300, ext: 520, H: 60, seed: 4101,
  farby: { tr: [0x55663a, 0x3c4a30], piesok: 0x8d8474, dno: 0x6a6a62, skala: 0x35343a, hl: 0x4a4038, hlPrah: 0.05, plaz: 1.2, tmavy: true },

  // udaje pre mapu a S4 (lokalne suradnice); vsetko ostatne pre AI je PEVNOST v src/pevnost.js
  pevnost: { terasa: { x: F.x, z: F.z, y: TY }, pristav: PRISTAV, vjazd: VJAZD, brana: BRANA, poklopChodby: POKLOP, kotviskoLode: { x: KX, z: KZ, smer: Math.PI * 0.75 } },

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
    // plosina pevnosti: uplne rovna a okolo nej pas, ktory nie je vyssie (aby sa z kopca nedalo preskocit hradby)
    const [u, v] = doZony(F, x, z);
    const dt = Math.max(Math.abs(u) - 62, Math.abs(v) - 54);
    if (dt <= 0) h = TY;
    else if (dt < 30) h = P.lerp(Math.min(h, TY), h, P.smooth(12, 30, dt));
    // pristav: nabrezie okolo kotliny, kotlina a vjazd na juhozapad
    const dp = Math.hypot(x - PRISTAV.x, z - PRISTAV.z);
    if (dp < PRISTAV.r + 55 && t > -0.1) {
      const w = P.smooth(PRISTAV.r + 55, PRISTAV.r + 24, dp);          // pas nabrezia siroky ~24 m
      h = P.lerp(h, Math.min(h, NABREZIE), w);
    }
    // svah pred hradbami a cesta od brany dole na nabrezie
    if (v > 54 && v < 100 && Math.abs(u) < 75) {
      const celo = P.lerp(TY, NABREZIE, P.clamp((v - 54) / 38, 0, 1));
      h = P.lerp(h, Math.min(h, celo + 1.5 * Math.abs(n)), P.smooth(75, 55, Math.abs(u)));
      h = P.lerp(h, celo, P.smooth(16, 9, Math.abs(u)));
    }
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
      const [u, v] = doZony(F, x, z);
      if (Math.abs(u) < 68 && v > -60 && v < 106) return null;          // pevnost a cesta k pristavu
      if (Math.hypot(x - PRISTAV.x, z - PRISTAV.z) < PRISTAV.r + 30) return null;
      return h > 12 && P.noise(x * 0.02, z * 0.02, 41) > 0 ? 'vrchy' : 'skaly';
    },
  },

  predmety: { nahodne: ['kamen', 'kamen', 'palica'], pocet: 60 },
  teleport: naOstrov(F, -4, 92),
  pamiatkyNahlad: [[F.x, F.z, 62, 'pevnosť'], [PRISTAV.x, PRISTAV.z, PRISTAV.r, 'prístav'], [BRANA[0], BRANA[1], 6, 'brána'], [POKLOP[0], POKLOP[1], 4, 'poklop chodby']],

  // stavby kresli src/pevnost.js; tu su len prekazky pre lode (mólo a kotviaca pirátska loď)
  pamiatky() {
    const kolizie = [], kruh = (u, v, r, navyse) => { const [x, z] = naOstrov(F, u, v); kolizie.push([x, z, r, { lenLode: true, ...navyse }]); };
    for (let v = MOLO.v0 + 3; v <= MOLO.v1; v += 3) kruh(0, v, 1.9);
    kruh(-5.5, 139.5, 3);
    for (let v = LOD.v - 7; v <= LOD.v + 7; v += 2.8) kruh(LOD.u, v, 2.7, { lodPevnosti: true });
    return { kolizie };
  },
};
