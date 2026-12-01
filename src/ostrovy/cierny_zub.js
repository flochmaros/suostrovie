// Cierny zub (pasmo 4) - piratska pevnost. HRUBY TVAR (detail: S6, budovy a pirati: S4). API: src/ostrovy/index.js
// Vysoky cierny skalny ostrov so strmymi stenami. Na severovychode vrchol "zub", uprostred rovna terasa pre pevnost,
// na juhozapade chraneny pristav (nabrezie 1.8 m, hlbka -7 m, vjazd siroky ~70 m aj pre piratsku lod 20 m).
// Od nabrezia vedie na terasu rampa. Na severnom okraji terasy je poklop tajnej chodby z Paseracky jaskyne.
const TERASA = { x: 10, z: -10, rx: 120, rz: 95, y: 14 };   // rovna plocha pre pevnost
const PRISTAV = { x: -110, z: 130, r: 78 };                 // kotlina pristavu
const VJAZD = [[-115, 135], [-175, 205], [-330, 360]];      // kanal z pristavu na juhozapad
const NABREZIE = 1.8;
const RAMPA = [[-72, 62], [-30, 30]];                       // z nabrezia (1.8) na terasu (14)
const ZUB = [[105, -165, 125, 68], [-40, -190, 75, 28]];    // vrcholy: x, z, polomer zakladne, vyska navyse
const POKLOP = [20, -88];                                   // vyustenie tajnej chodby (S4)
const BRANA = [-30, 30];                                    // brana pevnosti (vrch rampy)

export default {
  meno: 'Čierny zub', podnadpis: 'Pirátska pevnosť', biom: 'skalnaty', R: 300, ext: 520, H: 60, seed: 4101,
  farby: { tr: [0x55663a, 0x3c4a30], piesok: 0x8d8474, dno: 0x6a6a62, skala: 0x35343a, hl: 0x4a4038, hlPrah: 0.05, plaz: 1.2, tmavy: true },

  // udaje pre S4 (pevnost, pirati, kradez lode) - lokalne suradnice
  pevnost: { terasa: TERASA, pristav: PRISTAV, vjazd: VJAZD, brana: BRANA, poklopChodby: POKLOP, kotviskoLode: { x: -112, z: 150, smer: 0.78 } },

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
    // terasa pevnosti: uplne rovna
    const dt = P.elipsa(x - TERASA.x, z - TERASA.z, TERASA.rx, TERASA.rz);
    if (dt < 1.3) h = P.lerp(h, TERASA.y, P.smooth(1.3, 1.0, dt));
    // pristav: nabrezie okolo kotliny, kotlina a vjazd na juhozapad
    const dp = Math.hypot(x - PRISTAV.x, z - PRISTAV.z);
    if (dp < PRISTAV.r + 55 && t > -0.1) {
      const w = P.smooth(PRISTAV.r + 55, PRISTAV.r + 24, dp);          // pas nabrezia siroky ~24 m
      h = P.lerp(h, Math.min(h, NABREZIE), w);
    }
    // rampa z nabrezia na terasu (siroka ~16 m)
    const [[ax, az], [bx, bz]] = RAMPA;
    const dr = P.distUsecka(x, z, ax, az, bx, bz);
    if (dr < 20) {
      const k = P.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      h = P.lerp(h, P.lerp(NABREZIE, TERASA.y, k), P.smooth(20, 8, dr));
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
      if (P.elipsa(x - TERASA.x, z - TERASA.z, TERASA.rx, TERASA.rz) < 1.12) return null;   // terasa je volna pre pevnost
      if (Math.hypot(x - PRISTAV.x, z - PRISTAV.z) < PRISTAV.r + 30) return null;
      if (P.distUsecka(x, z, ...RAMPA[0], ...RAMPA[1]) < 14) return null;
      return h > 12 && P.noise(x * 0.02, z * 0.02, 41) > 0 ? 'vrchy' : 'skaly';
    },
  },

  predmety: { nahodne: ['kamen', 'kamen', 'palica'], pocet: 60 },
  teleport: [-75, 66],
  pamiatkyNahlad: [[TERASA.x, TERASA.z, 100, 'terasa pevnosti'], [PRISTAV.x, PRISTAV.z, PRISTAV.r, 'prístav'], [BRANA[0], BRANA[1], 8, 'brána'],
    [POKLOP[0], POKLOP[1], 5, 'poklop chodby']],

  // docasne sive bloky: kde bude brana, rohove veze a poklop chodby (budovy robi S4)
  pamiatky(P) {
    const T = P.THREE, objekty = [], kolizie = [];
    const sivy = P.mat(0x77747a, { flatShading: true }), tmavy = P.mat(0x3a3638, { flatShading: true });
    const blok = (x, z, w, h, d, m, ry = 0) => {
      const k = new T.Mesh(new T.BoxGeometry(w, h, d), m);
      k.position.set(x, P.vyska(x, z) + h / 2 - 0.3, z); k.rotation.y = ry; objekty.push(k);
    };
    // rohove "veze" na obvode terasy
    for (const a of [-2.7, -1.2, 0.1, 1.5]) {
      const x = TERASA.x + Math.cos(a) * TERASA.rx * 0.9, z = TERASA.z + Math.sin(a) * TERASA.rz * 0.9;
      blok(x, z, 9, 13, 9, sivy, a); kolizie.push([x, z, 5.4]);
    }
    // brana nad rampou: dva piliere
    const [[ax, az], [bx, bz]] = RAMPA, l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
    for (const s of [-1, 1]) {
      const x = BRANA[0] + nx * 10 * s, z = BRANA[1] + nz * 10 * s;
      blok(x, z, 5, 10, 5, sivy, Math.atan2(bx - ax, bz - az)); kolizie.push([x, z, 3]);
    }
    blok(POKLOP[0], POKLOP[1], 4, 0.7, 4, tmavy);
    return { objekty, kolizie };
  },
};
