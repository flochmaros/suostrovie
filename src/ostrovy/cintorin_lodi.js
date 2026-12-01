// Cintorin lodi (pasmo 4) - rozlahla plytcina plna vrakov (zelezo z vrakov a truhly pridá S6). HRUBY TVAR. API: src/ostrovy/index.js
// Siroka lavica -1.2 az -3 m s piesocnymi kosami nad vodou. Cez plytcinu vedu hlbsie ryhy, takze kanoe prejde,
// ale pri odlive treba davat pozor kadial.
const KOSY = [[-120, -40, -30, -95, 15], [40, 30, 150, 70, 18], [-60, 110, 10, 150, 12], [95, -110, 135, -60, 10], [-170, 70, -140, 20, 9]];
// miesta vrakov: [x, z, natocenie, dlzka, naklon]
const VRAKY = [[-70, -35, 0.4, 22, 0.35], [25, -60, 2.1, 17, -0.5], [88, 18, -0.9, 26, 0.7], [-20, 55, 1.4, 19, 0.25], [-115, 55, -2.2, 15, -0.4],
  [60, 120, 0.1, 21, 0.55], [150, -20, 1.8, 16, -0.3], [-40, -150, -0.5, 24, 0.45], [120, 140, 2.6, 14, -0.6]];

export default {
  meno: 'Cintorín lodí', podnadpis: 'Plytčina plná vrakov', biom: 'plytcina', R: 200, ext: 370, H: 4, seed: 4505,
  farby: { tr: [0x6a8a40, 0x52702f], piesok: 0xcfc09a, dno: 0xa89c7a, plaz: 1.3 },
  vraky: VRAKY,                                         // pre S6 (zelezo z vrakov, truhly)

  vyska(x, z, P) {
    const n = P.fbm(x * 0.011, z * 0.011, 4505);                       // 3x noise
    const t = 1 - Math.hypot(x / 1.15, z) / 235 + 0.2 * n;
    if (t < 0) { const s = -t; return -2.4 - (s * 26 + s * s * 90); }
    // lavica s vlnitym dnom a hlbsimi ryhami
    const ryha = P.smooth(0.8, 0.97, P.ridge(x * 0.012, z * 0.012, 4511));   // 1x noise
    let h = -1.5 + 0.6 * P.noise(x * 0.05, z * 0.05, 4513) - 1.9 * ryha - 0.9 * P.smooth(0.12, 0, t);
    for (const [ax, az, bx, bz, w] of KOSY) {
      const d = P.distUsecka(x, z, ax, az, bx, bz) + 5 * n;
      if (d < w * 2) h = Math.max(h, 1.7 - (d / w) * (d / w) * 1.7);
    }
    return h;
  },

  vegetacia: {
    zony: { piesok: { palma: 0.2, trava: 4, kamienky: 0.5, ker: 0.08 } },
    zona(x, z, h) { return h > 0.7 ? 'piesok' : null; },
  },

  predmety: { nahodne: ['palica', 'palica', 'musla', 'kamen'], pocet: 260 },
  teleport: [-75, -68],
  pamiatkyNahlad: VRAKY.map(([x, z, , d]) => [x, z, d / 2, 'vrak']),

  // docasne vraky: nakloneny trup, rebra a zlomeny stazen
  pamiatky(P) {
    const T = P.THREE, objekty = [], kolizie = [];
    const drevo = P.mat(0x55402c, { flatShading: true, side: T.DoubleSide }), tmave = P.mat(0x38291c, { flatShading: true });
    for (const [x, z, ry, d, naklon] of VRAKY) {
      const g = new T.Group(), sirka = d * 0.16;
      const trup = new T.Mesh(new T.CylinderGeometry(sirka, sirka * 0.7, d, 9, 1, true, 0, Math.PI).rotateZ(-Math.PI / 2), drevo);
      const stazen = new T.Mesh(new T.CylinderGeometry(0.2, 0.3, d * 0.55, 6), tmave);
      stazen.position.set(d * 0.08, d * 0.22, 0); stazen.rotation.z = 0.2;
      const kyl = new T.Mesh(new T.BoxGeometry(d * 1.06, 0.4, 0.4), tmave); kyl.position.y = -sirka;
      g.add(trup, stazen, kyl);
      g.position.set(x, Math.max(P.vyska(x, z), -2) + sirka * 0.7, z); g.rotation.set(naklon, ry, 0.08, 'YXZ');
      objekty.push(g);
      for (const k of [-0.32, 0, 0.32]) kolizie.push([x + Math.cos(ry) * d * k, z - Math.sin(ry) * d * k, sirka * 0.9]);
    }
    return { objekty, kolizie };
  },
};
