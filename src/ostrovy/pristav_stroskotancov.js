// Pristav stroskotancov (pasmo 4) - prve miesto, kam sa doplava z pasma 3; bezpecne zazemie. HRUBY TVAR (detail: S6). API: src/ostrovy/index.js
// Podkova otvorena na zapad: tichá zatoka s plytkym pristavom a sirokou plazou, za nou rovna luka na tabor a vyssi
// chrbat na vychode, ktory kryje zazemie pred pohladom z Cierneho zuba.
const ZATOKA = [-80, 0];                 // stred zatoky
const TABOR = [12, 4];                   // rovna plocha na tabor (ohen, voda, stany - S6/S7)

export default {
  meno: 'Prístav stroskotancov', podnadpis: 'Útočisko pred búrkou', biom: 'palmovy', R: 130, ext: 260, H: 22, seed: 4303,
  farby: { tr: [0x57913a, 0x3f742e], piesok: 0xd8c79e, skala: 0x66626a, plaz: 1.3 },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.012, z * 0.012, 4303);                       // 3x noise
    const t = 1 - P.elipsa(x - 5, z, 128, 142) + 0.2 * n;
    let h = P.profil(t, 6, 0.75);
    if (h < -20) return h;
    // chrbat na vychode
    const dch = P.distUsecka(x, z, 70, -75, 80, 70);
    if (t > 0 && dch < 55) h += 19 * P.smooth(55, 5, dch) * P.smooth(0, 0.2, t) * (0.85 + 0.25 * P.ridge(x * 0.04, z * 0.04, 8));
    // tabor: rovno 2.8 m
    const dt = Math.hypot(x - TABOR[0], z - TABOR[1]);
    if (dt < 46) h = P.lerp(h, 2.8 + 0.2 * n, P.smooth(46, 28, dt));
    // zatoka: dno stupa od -3.5 m pri vjazde po plaz
    const dz = P.elipsa(x - ZATOKA[0], z - ZATOKA[1], 62, 46) - 0.12 * n;
    let g = dz < 1 ? -3.4 + 2.6 * dz * dz : -0.8 + (dz - 1) * 9;
    const dv = P.distUsecka(x, z, ZATOKA[0], ZATOKA[1], -230, 6) - 30;   // vjazd na zapad
    g = Math.min(g, dv < 0 ? -3.6 : -3.6 + dv * 0.35);
    return Math.min(h, g);
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.5, trava: 3, kamienky: 0.5 },
      luka: { palma: 0.2, ker: 0.2, trava: 18, bobule: 0.2, kvet: 0.3, aloe: 0.15 },
      les: { strom: 0.6, palma: 0.25, ker: 0.4, papradie: 0.6, trava: 8, bobule: 0.1, huba: 0.2 },
      skaly: { balvan: 0.4, kamienky: 0.8, trava: 4 },
    },
    zona(x, z, h, P) {
      if (h < 0.5) return null;
      const dt = Math.hypot(x - TABOR[0], z - TABOR[1]);
      if (dt < 12) return null;
      if (h < 1.7) return 'plaz';
      if (dt < 42) return 'luka';
      if (h > 14) return 'skaly';
      return P.noise(x * 0.02, z * 0.02, 43) > -0.05 ? 'les' : 'luka';
    },
  },

  predmety: { nahodne: ['palica', 'kamen', 'kokos'], pocet: 70 },
  teleport: [TABOR[0], TABOR[1]],
  pamiatkyNahlad: [[TABOR[0], TABOR[1], 14, 'tábor'], [ZATOKA[0], ZATOKA[1], 30, 'zátoka'], [-72, 40, 8, 'vraky']],

  // docasne bloky: dva zvysky trupov vyplavene v zatoke
  pamiatky(P) {
    const T = P.THREE, objekty = [], kolizie = [], drevo = P.mat(0x6b4a2e, { flatShading: true });
    for (const [x, z, ry, d] of [[-72, 42, 0.5, 14], [-52, -44, -0.8, 10]]) {
      const m = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, d, 8, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), drevo);
      m.material.side = T.DoubleSide;
      m.position.set(x, Math.max(P.vyska(x, z), -0.5) + 0.6, z); m.rotation.set(0.5, ry, 0.12, 'YXZ'); objekty.push(m);
      for (const k of [-0.3, 0.3]) kolizie.push([x + Math.cos(ry) * d * k, z - Math.sin(ry) * d * k, 2]);
    }
    return { objekty, kolizie };
  },
};
