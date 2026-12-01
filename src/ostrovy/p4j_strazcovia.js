// Spiaci strazcovia (pasmo 4, juh - Zatopene ruiny): dlhy zvlneny ostrov s ciernym piesocnym pobrezim na severe.
// V severnej zatoke stoja napoly ponorene obrie hlavy, dalsie spia v piesku a v trave. Na vychodnom kopci "Oko strazcu"
// (vyhliadka s pokladom). K utesu s kamennou rukou obra vedie prilivova cesta. Na juhu sivomodre utesy a skalne veze.
// API: src/ostrovy/index.js
import { FARBY, stavba, hradza, terasa, dCiara, svieza, ciernyPiesok, dlazdi, K } from './p4j_spolocne.js';

const OS = [[-175, 30], [-100, -4], [-25, 24], [60, 32], [158, -14]];          // chrbtica ostrova
const KOPCE = [[-102, 8, 62, 17], [72, 46, 76, 27]];                           // [x, z, polomer, vyska]
const ZATOKA = [-8, -40];
const OKO = [72, 48];
const RUKA = [38, -168];
const CESTA = [[88, -22], [74, -90], [46, -150]];

export default {
  meno: 'Spiaci strážcovia', podnadpis: 'Obrie hlavy predkov', biom: 'palmovy', R: 185, ext: 360, H: 28, seed: 4704,
  farby: FARBY,

  vyska(x, z, P) {
    const n = P.fbm(x * 0.012, z * 0.012, 4704);                                  // 3x noise
    const d = dCiara(x, z, OS);
    const t = 1 - d / 76 + 0.24 * n;
    let h = P.profil(t, 6, 0.8);
    if (t > -0.07) {
      const na = P.smooth(-0.02, 0.22, t);
      let kop = 0;
      for (const [kx, kz, r, v] of KOPCE) {
        const u = ((x - kx) ** 2 + (z - kz) ** 2) / (r * r);
        if (u < 1) kop = Math.max(kop, v * (1 - u) * (1 - u));
      }
      if (kop > 0) h += kop * na * (0.88 + 0.22 * P.ridge(x * 0.035, z * 0.035, 41));      // 1x noise
      // juzne utesy
      if (z > 46) h = Math.max(h, (11 + 6 * P.ridge(x * 0.04, z * 0.04, 42)) * P.smooth(46, 74, z) * P.smooth(-0.03, 0.04, t));
    }
    // severna zatoka s hlavami
    const dz = P.elipsa(x - ZATOKA[0], z - ZATOKA[1], 68, 46) - 0.12 * n;
    if (dz < 1.6) h = Math.min(h, dz < 1 ? -3.8 + 2.4 * dz * dz : -1.4 + (dz - 1) * 8);
    h = terasa(h, x, z, OKO[0], OKO[1], 13, 25, 15);
    // utes s rukou obra + prilivova cesta
    const du = Math.hypot(x - RUKA[0], z - RUKA[1]) + 6 * n;
    if (du < 44) h = Math.max(h, 2.4 - du * du / 190);
    return hradza(h, x, z, CESTA, 10);
  },

  farba(x, z, h, f, P) {
    svieza(f, 0.5);
    // sever a utes s rukou = cierny piesok, vychodny a zapadny cip biely
    const severny = P.smooth(14, -26, z) * P.smooth(-165, -120, x) * P.smooth(150, 105, x);
    ciernyPiesok(f, Math.max(severny, P.smooth(-90, -125, z)));
    dlazdi(f, (1 - P.smooth(8, 13, Math.hypot(x - OKO[0], z - OKO[1]))) * 0.75, x, z);
    if (h < 0.5) dlazdi(f, (1 - P.smooth(4, 7, dCiara(x, z, CESTA))) * 0.85, x, z);
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.55, trava: 3.6, kamienky: 0.6, ker: 0.09, aloe: 0.12 },
      haj: { palma: 0.85, monstera: 0.3, hibiskus: 0.19, ker: 0.21, kvet: 0.6, trava: 18, bobule: 0.11, ibistek: 0.07 },
      les: { strom: 0.85, palma: 0.2, papradie: 1.2, monstera: 0.4, spiral: 0.3, svetlonos: 0.14, huba: 0.4, ker: 0.24, bobule: 0.09, trava: 7.2, balvan: 0.06 },
      luka: { trava: 28.8, kvet: 1.5, ker: 0.12, akacia: 0.1, hibiskus: 0.11, aloe: 0.12, kamienky: 0.2 },
      skaly: { balvan: 0.5, aloe: 0.4, trava: 8.1, kamienky: 0.8, ker: 0.11 },
    },
    zona(x, z, h, P) {
      if (h < 0.55) return null;
      if (Math.hypot(x - OKO[0], z - OKO[1]) < 13 || Math.hypot(x - RUKA[0], z - RUKA[1]) < 14) return null;
      if (h < 1.8) return 'plaz';
      const n = P.noise(x * 0.022, z * 0.022, 50);
      if (z > 56) return n > 0.05 ? 'luka' : 'skaly';
      if (h > 19 + n * 4) return 'luka';
      return n < -0.1 ? 'les' : n > 0.2 ? 'luka' : 'haj';
    },
  },

  predmety: {
    nahodne: ['palica', 'palica', 'kamen', 'kokos'], pocet: 75,
    pevne: [['zlata_minca', OKO[0] - 3, OKO[1] + 4.6], ['zlata_minca', OKO[0] - 1.6, OKO[1] + 5], ['utrzok_mapy', OKO[0] - 4.4, OKO[1] + 4.2],
      ['zlata_minca', 32, -163], ['zlata_minca', 33.4, -161.8], ['zlata_minca', 30.8, -161.4], ['musla', -60, -22], ['musla', 96, -26]],
  },
  napisy: [
    [OKO[0] + 6, OKO[1] - 5, 'Oko strážcu', 'Strážcovia nespia. Dívajú sa na juh, odkiaľ prišla veľká voda, a na sever, odkiaľ má prísť ten, kto zažne svetlo. Zatiaľ sa dočkali len tmy.'],
    [44, -158, 'Ruka obra', 'Najväčší zo strážcov držal nad vodou svetlo, aby rybári našli domov. Keď sa mesto prepadlo, trčí z mora už len jeho ruka. Svetlo v nej nezhaslo.'],
  ],
  teleport: [30, 20],
  pamiatkyNahlad: [[ZATOKA[0], ZATOKA[1], 40, 'hlavy v zátoke'], [OKO[0], OKO[1], 11, 'oko strážcu'], [RUKA[0], RUKA[1], 16, 'ruka obra']],

  pamiatky(Q) {
    const s = stavba(Q, this.seed);
    const S = Math.PI;                       // hladia na sever
    // tri napoly ponorene hlavy v zatoke a jedna uplne naklonena
    s.hlava(-38, -3.2, -50, S + 0.25, 2.5, { naklon: 0.05, bok: 0.06 });
    s.hlava(-4, -3.7, -64, S - 0.05, 3.1, { naklon: -0.04 });
    s.hlava(32, -3.0, -46, S - 0.35, 2.3, { bok: -0.1 });
    s.hlava(10, -3.6, -28, S - 1.1, 1.5, { naklon: 0.35, bok: 0.55 });
    // spiace hlavy v piesku a trave
    const zem = (x, z, d = 0.9) => Q.vyska(x, z) - d;
    s.hlava(-80, zem(-80, -36), -36, S + 0.4, 1.9, { bok: 0.12 });
    s.hlava(-128, zem(-128, -20, 1.6), -20, S + 0.9, 1.6, { naklon: -0.25, bok: -0.15 });
    s.hlava(62, zem(62, -26), -26, S - 0.5, 2.0);
    s.hlava(112, zem(112, -30, 2.4), -30, S - 1.0, 2.2, { naklon: -0.5, bok: 0.2 });
    s.hlava(-52, zem(-52, 30, 1.2), 30, S + 0.2, 1.3);
    // lezica hlava (padla na bok)
    s.hlava(-100, zem(-100, -40, -0.8), -40, 0.9, 1.4, { bok: 1.45, oci: false });
    s.sutina(-96, -34, 8, 14);

    // ruka obra: predlaktie a prsty zdvihnute z mora, v dlani svietiaca gula
    const [rx, rz] = RUKA, y0 = Q.vyska(rx, rz) - 1;
    s.valec(K.kamen, 2.0, 2.7, 6, rx, y0 + 2.8, rz, 9, 0, 0.12, 0.08);
    s.valec(K.svetly, 2.45, 2.2, 0.9, rx, y0 + 5.4, rz, 12);
    s.kvader(K.tmavy, 5.4, 1.8, 3.6, rx, y0 + 6.5, rz, 0, 0.1);
    for (let i = 0; i < 4; i++) {
      const u = -1.95 + i * 1.3;
      s.kvader(K.kamen, 1.0, 2.6, 1.1, rx + u, y0 + 8.4, rz + 1.5, 0, 0.28, -u * 0.07);
      s.kvader(K.svetly, 0.92, 1.9, 1.0, rx + u * 1.08, y0 + 10.4, rz + 1.45, 0, -0.42);
      s.kvader(K.zlato, 1.05, 0.25, 1.15, rx + u * 1.04, y0 + 9.55, rz + 1.75, 0, -0.1);
    }
    s.kvader(K.kamen, 1.2, 3.0, 1.2, rx - 3.3, y0 + 7.6, rz - 0.3, 0, 0, 0.7);
    s.kvader(K.svetly, 1.0, 2.0, 1.0, rx - 3.7, y0 + 9.6, rz - 0.3, 0, 0, -0.25);
    s.kamen(K.runa, 1.5, rx, y0 + 9.6, rz - 0.3, 1);
    s.kamen(K.plamen, 0.7, rx, y0 + 11.4, rz - 0.3, 1.4);
    s.kolizia(rx, rz, 3.2);
    s.truhla(32, -165.5, 0.4);
    s.stela(44, -158, -0.5);
    s.nadoby(27, -162, 4);
    s.dlazba(CESTA, 6.5);
    for (const [x, z] of [[84, -48], [72, -70], [80, -100], [64, -122], [58, -138]]) s.stlp(x, z, 2.2 + s.r() * 1.8, { zlom: true, rad: 0.45 });

    // Oko strazcu: kruh kamenov, obelisk, truhla
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.283, x = OKO[0] + Math.cos(a) * 10, z = OKO[1] + Math.sin(a) * 10;
      if (i === 4) { s.lezStlp(x, z, 4, 0.5, a); continue; }
      s.stlp(x, z, 2.4 + (i % 3) * 0.7, { rad: 0.55, zlom: i % 2 === 0 });
    }
    s.obelisk(OKO[0], OKO[1], 8);
    s.truhla(OKO[0] - 3, OKO[1] + 3, 0);
    s.stela(OKO[0] + 6, OKO[1] - 5, -0.8);
    s.misa(OKO[0] + 4, OKO[1] + 5);

    // brana na ceste od zatoky na kopec a mala svatyna na zapadnom cipe
    s.obluk(36, 22, 1.1, { sirka: 6, vyskaP: 5 });
    s.mur(40, 8, 56, 14, 2.4);
    s.mur(20, 30, 28, 44, 2);
    s.sutina(40, 18, 12, 18);
    s.rotunda(-142, 18, 6, 6, 4.2, { rad: 0.45, dno: false });
    s.misa(-142, 18);
    s.nadoby(-136, 24, 6);

    // zatopene ruiny a koraly v zatoke
    for (const [x, z] of [[-52, -62], [-24, -34], [18, -66], [50, -64], [-18, -80], [30, -24]]) s.stlp(x, z, 3.5 + s.r() * 3, { zlom: s.r() < 0.65, rad: 0.55 });
    s.obluk(16, -86, 0.2, { sirka: 8, vyskaP: 6, y: -6 });
    s.sutina(-18, -52, 30, 34, 1.2);
    s.koraly(ZATOKA[0], ZATOKA[1] - 20, 62, 170);
    s.koraly(40, -140, 46, 90);
    s.koraly(-110, -70, 34, 40);

    // skalne veze a balvany pred juznymi utesmi
    for (const [x, z, h, p] of [[-118, 118, 21, 6.5], [-96, 140, 10, 4], [-14, 126, 14, 5], [36, 150, 24, 7], [120, 112, 17, 5.5], [146, 92, 8, 3.5], [198, -34, 12, 4], [-218, 52, 13, 4.5]]) s.vezaSkaly(x, z, h, p);
    s.skaliska(-70, 104, 28, 26, 2.4);
    s.skaliska(66, 118, 30, 28, 2.6);
    return s.hotovo();
  },
};
