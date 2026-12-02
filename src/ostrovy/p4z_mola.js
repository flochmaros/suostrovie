// Sietove plytciny (pasmo 4, Zapad) - styri nizke ostrovceky okolo plytkej tyrkysovej laguny. Rybari zo Slaneho Brodu
// tu mali sezonny tabor: dlhe molo s rybarskou bastou, udiaren, susiace sa siete a koly rybich pasci.
// Juzny ostrovcek je z cierneho piesku a sivomodrych skal. API: src/ostrovy/index.js
import { stavitel, farbaZapad, usek, podlahaChaty, FARBY } from './p4z_rekvizity.js';

const TABOR = [-74, -16];
const UDIAREN = [-96, -44];
const PRISTAV = [22, -20];                               // zaciatok mola (breh 1.1 m)
// ostrovceky: [x, z, polos a, polos b, vyska, natocenie]
const OSTROVKY = [[-60, -20, 96, 74, 6.5, 0], [48, -138, 80, 40, 4.2, 0.2], [5, 128, 104, 54, 11, -0.12], [152, 98, 34, 24, 2.8, 0.5]];
const DY = 1.15;
const MOLA = [[22, -20, 113, -20, 2.4], [80, -20, 80, 20.6, 2]];
const CHATY = [
  { x: 117.4, z: -20, u: -Math.PI / 2, y: DY, w: 5.6, d: 5, stav: 'cela', dvere: 'predok', lampaSvieti: true },
  { x: 80, z: 22.6, u: 0, y: DY, w: 3.8, d: 3.8, stav: 'deravá', dvere: 'zadok' },
];
const DOMY = [
  { x: -84, z: -4, u: 1.4, y: 3.25, stav: 'cela', dvere: 'predok' },
  { x: -68, z: -34, u: 0.2, y: 3.25, w: 3.8, d: 3.6, stav: 'deravá', dvere: 'predok' },
  { x: -92, z: -24, u: 1.1, y: 3.25, w: 4, d: 3.6, stav: 'zrutena', dvere: 'predok' },
];
// rybie pasce: [x, z, smer otvorenia]
const PASCE = [[55, -72, 0.4], [102, 52, 2.6], [12, 62, 4.4], [118, -62, 1.2]];

export default {
  meno: 'Sieťové plytčiny', podnadpis: 'Rybárske mólo bez rybárov', biom: 'plytcina', R: 180, ext: 340, H: 11, seed: 4503,
  farby: { ...FARBY, dno: 0xeee2b8 },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.014, z * 0.014, 4503);                       // 3x noise
    // spolocna plytka lavica (po nej sa da brodit)
    const ds = P.elipsa(x - 12, z, 182, 188) + 0.14 * n;
    let h = ds < 1 ? -1.45 + 0.55 * P.noise(x * 0.05, z * 0.05, 4513) : -1.4 - (ds - 1) * 45;
    for (const [ox, oz, a, b, v, u] of OSTROVKY) {
      const t = 1 - P.elipsa(x - ox, z - oz, a, b, u) + 0.2 * n;
      if (t > -0.25) h = Math.max(h, t >= 0 ? v * Math.pow(t, 0.7) : t * 9);
    }
    h += 6 * P.smooth(34, 0, Math.hypot(x + 18, z - 134)) * P.smooth(0.5, 3, h);        // skalny vrsok na juhu
    // rovina tabora a nastup na molo
    const dt = Math.hypot(x - TABOR[0], z - TABOR[1]);
    if (dt < 44 && h > 0.5) h = P.lerp(h, 3.05, P.smooth(44, 26, dt));
    const dm = Math.hypot(x - PRISTAV[0], z - PRISTAV[1]);
    if (dm < 16) h = P.lerp(h, 1.05, P.smooth(16, 6, dm));
    // kanal pre clny z vychodu
    const dv = P.distUsecka(x, z, 96, 52, 360, 30) - 17;
    if (dv < 22) h = Math.min(h, dv < 0 ? -3.2 : -3.2 + dv * 0.16);
    return h;
  },

  farba(x, z, h, f, P) {
    farbaZapad(f, P.smooth(58, 92, z) * P.smooth(112, 92, x));
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.6, trava: 4, kamienky: 0.5, ker: 0.08, trstina: 0 },
      luka: { palma: 0.35, trava: 28, kvet: 0.8, ker: 0.3, bobule: 0.25, hibiskus: 0.2, aloe: 0.15 },
      haj: { strom: 0.4, palma: 0.6, papradie: 0.9, ker: 0.4, monstera: 0.35, spiral: 0.15, huba: 0.2, trava: 12, bobule: 0.15, ibistek: 0.2 },
      skaly: { balvan: 0.7, kamienky: 1.2, aloe: 0.35, trava: 10, papradie: 0.2 },
    },
    zona(x, z, h, P) {
      if (h < 0.45) return null;
      if (Math.hypot(x - TABOR[0], z - TABOR[1]) < 12) return null;
      for (const d of DOMY) if (Math.hypot(x - d.x, z - d.z) < 6) return null;
      if (Math.hypot(x - UDIAREN[0], z - UDIAREN[1]) < 7 || Math.hypot(x - PRISTAV[0], z - PRISTAV[1]) < 12) return null;
      if (h < 1.7) return 'plaz';
      if (z > 70 && x < 110) return h > 6 || P.noise(x * 0.03, z * 0.03, 63) > 0.05 ? 'skaly' : 'haj';
      if (Math.hypot(x - TABOR[0], z - TABOR[1]) < 36) return 'luka';
      return P.noise(x * 0.022, z * 0.022, 64) > -0.02 ? 'haj' : 'luka';
    },
  },

  predmety: {
    nahodne: ['palica', 'kokos', 'kamen', 'list'], pocet: 75,
    pevne: [['utrzok_mapy', -22, 137], ['vlakno', 8, -34], ['vlakno', 9, -35], ['vlakno', 46, -128], ['drevo', -70, -20], ['musla', 150, 94]],
  },
  podlahy: [...MOLA.map(([ax, az, bx, bz, s]) => usek(ax, az, bx, bz, s, DY)), ...CHATY.map(podlahaChaty), ...DOMY.map(podlahaChaty)],
  teleport: [14, -20],
  pamiatkyNahlad: [[70, -20, 46, 'mólo + bašta'], [TABOR[0], TABOR[1], 26, 'tábor'], [UDIAREN[0], UDIAREN[1], 5, 'udiareň'], [-18, 134, 8, 'výhľad']],

  pamiatky(P) {
    const S = stavitel(P, 4503), m = S.m, T = P.THREE;
    for (const [ax, az, bx, bz, s] of MOLA) S.molo(ax, az, bx, bz, s, DY, { chybaju: 0.07 });
    for (const c of CHATY) S.chata(c);
    for (const c of DOMY) S.chata(c);
    S.sud(50, -19.2, DY); S.sud(50.8, -20.3, DY); S.debna(100, -19.1, DY, 0.5); S.debna(119.5, -21.5, DY, 0.6); S.truhlica(119, -17.8, Math.PI, DY);
    S.clun(62, -15.5, 1.62, { y: -0.3, naklon: 0.08 });
    S.clun(95, -25, 1.5, { y: -0.3, naklon: -0.06, farba: m.cervena });
    S.clun(23, -4, 0.6, { naklon: 0.3, farba: m.biela });
    S.clun(18, -48, 2.3, { hore: true, farba: m.drevo });
    S.clun(12, 6, -0.3, { naklon: -0.35 });
    // susiaren sieti: rady sieti na brehu
    for (const [x, z, u, d] of [[2, -38, 1.25, 6], [-7, -46, 1.1, 5.5], [6, 12, 1.9, 6], [-4, 22, 2.1, 5], [40, -124, 0.15, 6], [28, -140, 0.35, 5]]) S.siet(x, z, u, d);
    S.susiak(-52, -4, 1.55, 4.4); S.susiak(-46, -28, 1.2); S.susiak(62, -132, 0.3);
    S.ohnisko(-70, -16);
    for (const [x, z] of [[-60, -8], [-61.3, -6.8], [9, -29], [52, -131]]) S.sud(x, z);
    for (const [x, z] of [[-62, -25], [12, -31], [49, -129]]) S.debna(x, z);
    S.zastava(8, -12, 6.5, m.cervena);
    // udiaren: kamenny domcek s kominom a hakmi
    const [ux, uz] = UDIAREN, uy = P.vyska(ux, uz);
    for (let k = 0; k < 6; k++) for (let i = 0; i < 16; i++) {
      const a = (i + k % 2 * 0.5) / 16 * 6.283;
      if (k < 5 && Math.cos(a - 0.5) > 0.86) continue;                                       // vchod
      S.balvan(ux + Math.cos(a) * 2.4, uz + Math.sin(a) * 2.4, 0.55, { y: uy + 0.25 + k * 0.46, vyska: 0.7, kolizia: false });
      if (k === 0) S.kruh(ux + Math.cos(a) * 2.4, uz + Math.sin(a) * 2.4, 0.45);
    }
    S.kus(m.slama2, new T.ConeGeometry(3.2, 2.2, 10, 1, true), ux, uy + 3.9, uz);
    S.kus(m.skalaT, new T.CylinderGeometry(0.35, 0.5, 1.4, 7), ux, uy + 5.1, uz);
    S.tyc(m.drevoT, ux - 2, uy + 2.3, uz, ux + 2, uy + 2.3, uz, 0.08);
    for (let i = 0; i < 6; i++) S.kus(m.drevo, new T.ConeGeometry(0.1, 0.6, 5).scale(1, 1, 0.35), ux - 1.2 + i * 0.48, uy + 1.85, uz, Math.PI, 0, 0);
    S.kus(m.svetlo, new T.DodecahedronGeometry(0.18, 0), ux, uy + 0.1, uz);
    // rybie pasce: lievik z kolov v plytcine s pletenim
    for (const [x, z, smer] of PASCE) {
      for (const s of [-1, 1]) {
        let prev = null;
        for (let i = 0; i <= 10; i++) {
          const t = i / 10, a = smer + s * (0.35 + 0.25 * t), px = x + Math.cos(a) * t * 16 + Math.cos(smer + s * 1.57) * 1.2, pz = z + Math.sin(a) * t * 16 + Math.sin(smer + s * 1.57) * 1.2;
          const d = P.vyska(px, pz), vrch = Math.max(d, 0) + 0.65 + S.r() * 0.3;
          S.tyc(m.drevoT, px, d - 0.4, pz, px + (S.r() - 0.5) * 0.2, vrch, pz, 0.08);
          if (prev) for (const o of [0.12, 0.38]) S.tyc(m.drevo, prev[0], prev[2] - o, prev[1], px, vrch - o, pz, 0.035, 3);
          prev = [px, pz, vrch];
        }
      }
      for (let i = 0; i < 9; i++) { const a = smer + Math.PI * (0.55 + i / 9 * 0.9), px = x + Math.cos(a) * 2.4, pz = z + Math.sin(a) * 2.4; S.tyc(m.drevoT, px, P.vyska(px, pz) - 0.4, pz, px, 0.8, pz, 0.08); }
    }
    // vyhliadka na juznom skalnom vrsku: lavicka z vesiel a stoziar
    const vg = P.vyska(-18, 134);
    S.zastava(-18, 134, 6, m.plachta);
    S.doska(m.drevo, -15.5, vg + 0.55, 135, 0.45, 0.1, 2.2, 0.2);
    for (const z of [134.2, 135.8]) S.tyc(m.drevoT, -15.5, vg - 0.2, z, -15.5, vg + 0.55, z, 0.1);
    S.truhlica(-21.5, 137, 0.6);
    // sivomodre skaly a cadicove stlpy na juhu
    S.stlpy(-92, 146, 22, 11, 11); S.stlpy(94, 140, 16, 9, 8); S.stlpy(-40, 178, 10, 6, 6);
    for (const [x, z, s] of [[-68, 172, 3.4], [-55, 180, 2], [70, 172, 2.8], [34, 184, 3.6], [-104, 108, 2.4], [-168, -34, 2.2], [-160, 6, 1.6], [128, -150, 2.4], [-30, -165, 1.8], [172, 122, 2]]) S.balvan(x, z, s, { vyska: 1.5 });
    // veterne palmy
    for (const [x, z, rr, n] of [[-112, 0, 30, 9], [-40, 28, 26, 7], [-40, -62, 22, 6], [88, -142, 26, 7], [152, 98, 22, 6], [45, 112, 30, 8], [-70, 112, 26, 6]]) S.haj(x, z, rr, n, 0.2, 0.6);
    S.clun(86, -112, 0.9, { naklon: 0.45, diera: true, farba: m.drevo });
    S.hrob(-124, -28, 1.3); S.hrob(-125, -24, 1.5, true);
    return S.hotovo();
  },
};
