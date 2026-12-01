// Krakenov kotol (pasmo 4) - zatopeny krater na vonkajsom okraji pasma. HRUBY TVAR (detail: S6, suboj: S3). API: src/ostrovy/index.js
// Prstenec zubatych skal okolo hlbokej laguny (-20 m). Dve uzke brany: VJAZD na zapade (od Cierneho zuba) a PRIELIV DO HMLY
// na vychode (smer pasmo 5). Obe su splavne aj pre piratsku lod (sirka hlbokej vody ~45 m).
// Vedla prielivu stoji na plosine majak 4; z plosiny klesa do laguny plaz, kde (zatial) caka kraken.
// Na juhu vo vnutri je druha plaz - tam more vyplavi hraca, ked sa mu v boji potopi lod (S3).
const TAU = Math.PI * 2;
const RR = 255;                                      // polomer hrebena prstenca
const BRANY = [[Math.PI - 0.12, 'vjazd'], [-0.06, 'prieliv do Hmly']];
const BRANA_POL = 24;                                // polsirka hlbokej vody v brane (m)
const A_MAJAK = -0.42;                               // maják: VSV, hned severne od prielivu
const smer = (a, r) => [+(Math.cos(a) * r).toFixed(1), +(Math.sin(a) * r).toFixed(1)];
const MAJAK = smer(A_MAJAK, 238);
const KRAKEN = smer(A_MAJAK, 197);                   // voda tesne pri plazi pod majakom
const VYPLAVENIE = smer(1.65, 214);                  // juzna plaz vo vnutri kotla
const PLOSINY = [[MAJAK, 24, 3.2], [VYPLAVENIE, 18, 1.4]];   // stred, polomer rovnej casti, vyska

export default {
  meno: 'Krakenov kotol', podnadpis: 'Zatopený kráter', biom: 'skalnaty', R: 310, ext: 540, H: 45, seed: 4202,
  farby: { tr: [0x4f6338, 0x394a2e], piesok: 0x9a8e7a, dno: 0x2c3a40, skala: 0x3a3840, hl: 0x50403a, hlPrah: 0.05, plaz: 1.2, tmavy: true },

  // udaje pre S3 (suboj) - lokalne suradnice
  kotol: { polomerLaguny: 190, brany: BRANY.map(([a, m]) => ({ meno: m, uhol: a, bod: smer(a, RR) })), vyplavenie: VYPLAVENIE, kraken: KRAKEN },
  strazcaBod: KRAKEN,                                 // majak.js: kde sa vynori strazca majaka

  vyska(x, z, P) {
    const r = Math.hypot(x, z) + 1e-6, a = Math.atan2(z, x);
    const n = P.fbm(x * 0.009, z * 0.009, 4202);                       // 3x noise
    const zub = P.ridge(x * 0.024, z * 0.024, 4209);                   // 1x noise
    const dr = r - RR - 16 * n, sirka = 56 + 18 * n;
    const t = 1 - Math.abs(dr) / sirka;                                // > 0 = skalny val
    let h;
    if (t >= 0) h = (14 + 24 * zub * zub + 9 * n) * Math.pow(t, 0.75);
    else if (dr < 0) h = Math.max(-21 + 2 * n, -(-t) * 42);            // vnutro: strmo do hlbokej laguny
    else h = -((-t) * 40 + t * t * 90);                                // von: strmo do mora
    if (h < -45) return h;
    // plosiny s plazou: rovna cast, okolo mierny svah do vody (len smerom do laguny, vonku ostava skala)
    for (const [[px, pz], pr, py] of PLOSINY) {
      const d = Math.hypot(x - px, z - pz);
      if (d > pr + 60) continue;
      if (d < pr) h = py;
      else if (r < Math.hypot(px, pz)) {                               // strana k lagune: plaz klesa do vody
        const plaz = py - (d - pr) * 0.28;
        h = P.lerp(h, plaz, P.smooth(pr + 40, pr + 14, d));
      } else h = P.lerp(py, h, P.smooth(pr, pr + 22, d));
    }
    // brany: vyrezane uzke kanaly cez val
    for (const [ba] of BRANY) {
      let da = a - ba; da -= TAU * Math.round(da / TAU);
      if (Math.abs(da) > 0.7 || r < 140) continue;
      const bok = Math.abs(da) * r - 3 * n;                            // vzdialenost od osi brany v metroch
      if (bok < BRANA_POL + 10) h = Math.min(h, P.lerp(-9, 8, P.smooth(BRANA_POL - 4, BRANA_POL + 10, bok)));
    }
    return h;
  },

  vegetacia: {
    zony: {
      skaly: { balvan: 0.14, kamienky: 0.35, trava: 1.5, aloe: 0.05 },
      vrchy: { trava: 3, ker: 0.1, strom: 0.04, balvan: 0.08, kamienky: 0.2 },
      plaz: { kamienky: 0.6, palma: 0.2, trava: 2 },
    },
    zona(x, z, h, P) {
      if (h < 0.8) return null;
      if (Math.hypot(x - MAJAK[0], z - MAJAK[1]) < 30) return null;     // arena pri majaku
      if (h < 3) return 'plaz';
      return h > 10 && P.noise(x * 0.025, z * 0.025, 42) > 0 ? 'vrchy' : 'skaly';
    },
  },

  predmety: { nahodne: ['kamen', 'kamen', 'palica'], pocet: 70 },
  majak: MAJAK,
  teleport: [MAJAK[0] + 14, MAJAK[1] + 6],
  pamiatkyNahlad: [[KRAKEN[0], KRAKEN[1], 6, 'kraken'], [VYPLAVENIE[0], VYPLAVENIE[1], 18, 'pláž vyplavenia'],
    ...BRANY.map(([a, m]) => [...smer(a, RR), BRANA_POL, m])],

  // skalne stlpy po stranach oboch bran: orientacne body z dialky
  pamiatky(P) {
    const T = P.THREE, objekty = [], kolizie = [];
    const mat = P.mat(0x34323a, { flatShading: true }), geo = new T.ConeGeometry(1, 1, 6).translate(0, 0.5, 0);
    for (const [a] of BRANY) for (const s of [-1, 1]) {
      const [x, z] = smer(a + s * (BRANA_POL + 20) / (RR + 40), RR + 40);
      const y = Math.min(P.vyska(x, z), 6) - 2, vys = 24 + 6 * s;
      const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(6, vys, 6); objekty.push(m);
      kolizie.push([x, z, 4.5]);
    }
    return { objekty, kolizie };
  },
};
