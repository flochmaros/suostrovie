// Krakenov kotol (pasmo 4) - zatopeny krater na vonkajsom okraji pasma. HRUBY TVAR (detail: S6, suboj: S3). API: src/ostrovy/index.js
// Prstenec zubatych skal okolo hlbokej laguny (-20 m). Dve uzke brany: VJAZD na zapade (od Cierneho zuba) a PRIELIV DO HMLY
// na vychode (smer pasmo 5). Obe su splavne aj pre piratsku lod (sirka hlbokej vody ~45 m).
// Vedla prielivu stoji na plosine majak 4; z plosiny klesa do laguny plaz, kde (zatial) caka kraken.
// Na juhu vo vnutri je druha plaz - tam more vyplavi hraca, ked sa mu v boji potopi lod (S3).
// SUBOJ (S3, src/kraken_suboj.js): kraken spi v STREDE laguny (0, 0); lagunou sa plavi 20 m lod (polomer ~190 m), trosky starych lodi sluzia
// ako prekazky a zdroj "trosiek", viry na hladine varuju pred vplavanim. Ak sa hracovi potopi lod, vyplavi ho na plaz VYPLAVENIE.
const TAU = Math.PI * 2;
const RR = 255;                                      // polomer hrebena prstenca
const BRANY = [[Math.PI - 0.12, 'vjazd'], [-0.06, 'prieliv do Hmly']];
const BRANA_POL = 24;                                // polsirka hlbokej vody v brane (m)
const A_MAJAK = -0.42;                               // maják: VSV, hned severne od prielivu
const smer = (a, r) => [+(Math.cos(a) * r).toFixed(1), +(Math.sin(a) * r).toFixed(1)];
const MAJAK = smer(A_MAJAK, 238);
const KRAKEN = [0, 0];                               // kraken spi v strede laguny (suboj z lode)
const KRAKEN_PESO = smer(1.65, 186);                 // ked hraca vyplavi na plaz, kraken sa pritiahne k jeho plazi (dobojovanie pesi)
// trosky starych lodi [polomer od stredu, uhol, natocenie]; od vjazdu (uhol pi) a prielivu (0) drzia odstup, aby sa dalo plavit
const VRAKY = [[70, -1.3, 0.4], [85, 1.5, 2.2], [110, -2.6, 1.0], [135, 1.7, 0.1], [165, -1.0, 2.8], [150, 2.75, 1.4]];
// viry na hladine (varovanie): lokalne [x, z, polomer]
const VIRY = [[-120, 40, 14], [60, -90, 18], [95, 75, 12], [-35, -115, 16], [-175, -30, 10]];
const VYPLAVENIE = smer(1.65, 214);                  // juzna plaz vo vnutri kotla
const PLOSINY = [[MAJAK, 24, 3.2], [VYPLAVENIE, 18, 1.4]];   // stred, polomer rovnej casti, vyska

export default {
  meno: 'Krakenov kotol', podnadpis: 'Zatopený kráter', biom: 'skalnaty', R: 310, ext: 540, H: 45, seed: 4202,
  farby: { tr: [0x4f6338, 0x394a2e], piesok: 0x9a8e7a, dno: 0x2c3a40, skala: 0x3a3840, hl: 0x50403a, hlPrah: 0.05, plaz: 1.2, tmavy: true },

  // udaje pre S3 (suboj) - lokalne suradnice
  kotol: { polomerLaguny: 190, krakenPeso: KRAKEN_PESO, viry: VIRY, brany: BRANY.map(([a, m]) => ({ meno: m, uhol: a, bod: smer(a, RR) })), vyplavenie: VYPLAVENIE, kraken: KRAKEN },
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
    // trosky starych lodi v lagune: naklonene trupy s tycou (prekazky pre plavbu, zdroj trosiek pre krakena)
    const drevo = P.mat(0x4a3a2c, { flatShading: true }), tmave = P.mat(0x2c2320, { flatShading: true });
    for (const [r, a, rot] of VRAKY) {
      const [x, z] = smer(a, r), g = new T.Group();
      const trup = new T.Mesh(new T.BoxGeometry(4.2, 2.6, 15), drevo); trup.position.set(0, 0.5, 0); trup.rotation.set(0.12, 0, 0.28); g.add(trup);
      const kr = new T.Mesh(new T.BoxGeometry(3.4, 1.2, 6), tmave); kr.position.set(0.3, 1.9, 3.5); kr.rotation.z = 0.28; g.add(kr);
      for (let i = 0; i < 4; i++) { const reb = new T.Mesh(new T.BoxGeometry(0.25, 3.4, 0.4), tmave); reb.position.set(-1.6 + i * 1.1, 1.8, -4 + i * 1.6); reb.rotation.z = 0.3 + i * 0.12; g.add(reb); }
      const tyc = new T.Mesh(new T.CylinderGeometry(0.28, 0.4, 9, 6), tmave); tyc.position.set(0, 5, -2); tyc.rotation.z = -0.55; g.add(tyc);
      const ver = new T.Mesh(new T.BoxGeometry(0.2, 0.2, 5), tmave); ver.position.set(-2, 7.6, -2); ver.rotation.set(0, 0.5, -0.55); g.add(ver);
      g.position.set(x, 0, z); g.rotation.y = rot; objekty.push(g);
      const c = Math.cos(rot), sn = Math.sin(rot);
      for (const d of [-4.5, 0, 4.5]) kolizie.push([x + sn * d, z + c * d, 3.2]);
    }
    return { objekty, kolizie };
  },
};
