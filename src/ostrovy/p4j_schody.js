// Schody do mora (pasmo 4, juh - Zatopene ruiny): obradny vstup do rise predkov. Na vychode vysoky ostroh so
// stupnovitym chramom, z neho velke schodisko klesa na severozapad do zatoky a pokracuje pod hladinu medzi obeliskami.
// Na JZ ostrovcek s osamelym oblukom - suchou nohou sa nan da len pri odlive. Strme sivomodre utesy na JV, cierny piesok na JZ.
// API: src/ostrovy/index.js
import { FARBY, stavba, rampa, hradza, terasa, dCiara, svieza, ciernyPiesok, dlazdi } from './p4j_spolocne.js';

const CH = [40, 40];                          // stred hornej terasy s chramom
const S0 = [14, 14, 18], S1 = [-42, -42, 1.4], S2 = [-92, -92, -6.5];      // schodisko: vrch, breh, koniec pod vodou
const OSTROVCEK = [-152, 138];
const HRADZA = [[-58, 78], [-96, 112], [-146, 134]];
const VYHLAD = [96, 96];
const D = Math.SQRT1_2;

export default {
  meno: 'Schody do mora', podnadpis: 'Vstup do zatopenej ríše', biom: 'palmovy', R: 180, ext: 340, H: 28, seed: 4701,
  farby: FARBY, bujny: false,

  vyska(x, z, P) {
    const n = P.fbm(x * 0.012, z * 0.012, 4701);                                  // 3x noise
    const t = 1 - P.elipsa(x - 8, z - 8, 188, 130, Math.PI / 4) + 0.2 * n;
    let h = P.profil(t, 7, 0.85);
    const v = (x + z) * D;                                                        // os SZ (-) -> JV (+)
    if (t > -0.06) {
      const na = P.smooth(-0.03, 0.16, t);
      const d = Math.hypot(x - 52, z - 52);
      if (d < 112) h += 17 * P.smooth(112, 22, d) * na * (1 + 0.16 * n);
      // JV utesy: stena az do mora
      if (v > 55) h = Math.max(h, (12 + 6 * P.ridge(x * 0.035, z * 0.035, 12)) * P.smooth(55, 95, v) * P.smooth(-0.03, 0.04, t));
    }
    // zatoka na SZ + vjazd
    const dz = P.elipsa(x + 88, z + 88, 74, 56, Math.PI / 4) - 0.1 * n;
    if (dz < 1.7) h = Math.min(h, dz < 1 ? -5.2 + 3.9 * dz * dz : -1.3 + (dz - 1) * 8);
    const dv = P.distUsecka(x, z, -88, -88, -240, -240) - 30;
    h = Math.min(h, dv < 0 ? -5.4 : -5.4 + dv * 0.35);
    // horna terasa, vyhliadka a schodisko
    h = terasa(h, x, z, CH[0], CH[1], 31, 18, 20);
    h = terasa(h, x, z, VYHLAD[0], VYHLAD[1], 11, 17, 9);
    h = rampa(h, x, z, S0, S1, 14, 9);
    h = rampa(h, x, z, S1, S2, 14, 5);
    // JZ ostrovcek + prilivova hradza
    const di = Math.hypot(x - OSTROVCEK[0], z - OSTROVCEK[1]) + 7 * n;
    if (di < 52) h = Math.max(h, 4.6 - di * di / 150);
    return hradza(h, x, z, HRADZA, 10);
  },

  farba(x, z, h, f, P) {
    svieza(f, 0.5);
    ciernyPiesok(f, P.smooth(60, 120, z - x));
    const dc = Math.hypot(x - CH[0], z - CH[1]);
    dlazdi(f, (1 - P.smooth(24, 31, dc)) * 0.85, x, z);
    dlazdi(f, (1 - P.smooth(6, 9, P.distUsecka(x, z, S0[0], S0[1], S2[0], S2[1]))) * 0.9, x, z);
    if (h < 0.4) dlazdi(f, (1 - P.smooth(4, 7, dCiara(x, z, HRADZA))) * 0.9, x, z);
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.65, trava: 5.4, kamienky: 0.4, ker: 0.12, aloe: 0.08 },
      haj: { palma: 0.8, strom: 0.15, monstera: 0.35, hibiskus: 0.19, ker: 0.21, ibistek: 0.08, kvet: 0.7, trava: 16.2, bobule: 0.09 },
      les: { strom: 0.85, palma: 0.25, papradie: 1.2, monstera: 0.45, spiral: 0.25, svetlonos: 0.12, huba: 0.35, ker: 0.24, bobule: 0.12, trava: 7.2, balvan: 0.05 },
      luka: { trava: 27, kvet: 1.4, ibistek: 0.14, hibiskus: 0.14, ker: 0.12, akacia: 0.07, aloe: 0.12, kamienky: 0.2 },
      skaly: { balvan: 0.45, aloe: 0.35, trava: 8.1, kamienky: 0.7, ker: 0.12, strom: 0.06 },
      nadvorie: { trava: 2.25, kvet: 0.25, kamienky: 0.4 },
    },
    zona(x, z, h, P) {
      if (h < 0.55) return null;
      if (P.distUsecka(x, z, S0[0], S0[1], S2[0], S2[1]) < 11) return null;
      const dc = Math.hypot(x - CH[0], z - CH[1]);
      if (dc < 27) return null;
      if (dc < 36) return 'nadvorie';
      if (Math.hypot(x - VYHLAD[0], z - VYHLAD[1]) < 11) return 'nadvorie';
      if (h < 1.7) return 'plaz';
      const n = P.noise(x * 0.022, z * 0.022, 47);
      if ((x + z) * D > 100) return 'skaly';
      if (h > 9 + n * 5) return n > 0.2 ? 'luka' : 'les';
      return n < -0.15 ? 'les' : n > 0.22 ? 'luka' : 'haj';
    },
  },

  predmety: {
    nahodne: ['palica', 'palica', 'kamen', 'kokos'], pocet: 70,
    pevne: [['zlata_minca', -150, 131], ['zlata_minca', -148.5, 132], ['zlata_minca', -147.3, 130.6], ['utrzok_mapy', -151, 130],
      ['zlata_minca', 94, 94], ['zlata_minca', 92.8, 95.4], ['musla', -62, -30], ['musla', -30, -64]],
  },
  napisy: [
    [20, 44, 'Prvý schod', 'Kto prichádza po vode, nech vystúpi po schodoch. Kedysi ich bolo trikrát toľko – spodné dnes patria rybám. Naše mesto Nahara leží ďalej na juhozápade. Cesty k nemu otvára odliv.'],
    [-160, 137, 'Strážny oblúk', 'More sa dvíha o dlaň za každý rok, čo majáky mlčia. Kameň, po ktorom si sem prišiel, bol voľakedy široká cesta. Choď, kým je suchá.'],
  ],
  teleport: [28, 24],
  pamiatkyNahlad: [[CH[0], CH[1], 24, 'chrám'], [-52, -52, 14, 'schody do mora'], [OSTROVCEK[0], OSTROVCEK[1], 20, 'ostrovček'], [VYHLAD[0], VYHLAD[1], 9, 'vyhliadka']],

  pamiatky(Q) {
    const s = stavba(Q, this.seed);
    const SZ = -3 * Math.PI / 4;                       // smer na severozapad (dole po schodoch)

    // chram na terase, schody k severu
    s.chram(46, 46, [[19, 2.4], [14, 2.2], [9.5, 2]], { smer: Math.PI, sirkaSchodov: 5 });
    for (const [x, z] of [[24, 56], [56, 24], [31, 31]]) s.misa(x, z);
    // stlporadie po okraji terasy (strany do JZ a SV)
    for (let i = 0; i < 7; i++) {
      s.stlp(16 + i * 2.6, 46 + i * 3.4, 5.5, { zlom: i === 2 || i === 5, rad: 0.5 });
      s.stlp(46 + i * 3.4, 16 + i * 2.6, 5.5, { zlom: i === 1 || i === 4, rad: 0.5 });
    }
    s.lezStlp(55, 15, 6, 0.5, 0.4);
    s.lezStlp(17, 62, 5, 0.5, 2.0);

    // velke schodisko, dvaja strazcovia na vrchu, tri brany (posledna uz v mori)
    s.schody(S0[0], S0[1], S2[0], S2[1], 11.5);
    s.socha(26, 3, SZ, 1.25);
    s.socha(3, 26, SZ, 1.25);
    s.obluk(-4, -4, Math.PI / 4, { sirka: 13, vyskaP: 6 });
    s.obluk(-34, -34, Math.PI / 4, { sirka: 13, vyskaP: 6, zlom: true });
    s.obluk(-68, -68, Math.PI / 4, { sirka: 13, vyskaP: 7.5, y: -5 });
    // obelisky pri vjazde do zatoky stoja v mori
    s.obelisk(-112, -84, 10, { y: -5.6 });
    s.obelisk(-84, -112, 10, { y: -5.6 });
    // zatopene stlpy a hlavy po stranach schodov
    for (let i = 0; i < 6; i++) {
      s.stlp(-52 - i * 9, -30 - i * 9, 4 + (i % 3) * 1.6, { zlom: i % 2 === 1, rad: 0.6 });
      s.stlp(-30 - i * 9, -52 - i * 9, 4 + ((i + 1) % 3) * 1.6, { zlom: i % 3 === 0, rad: 0.6 });
    }
    s.hlava(-102, -3.6, -52, SZ + 0.5, 1.7, { naklon: 0.16, bok: 0.14 });
    s.hlava(-48, -3.4, -108, SZ - 0.4, 1.4, { naklon: -0.1, bok: -0.22 });
    s.sutina(-72, -74, 26, 40, 1.1);
    s.koraly(-95, -95, 62, 170);

    // prilivova hradza a ostrovcek s oblukom
    s.dlazba(HRADZA, 6.5);
    for (const [x, z] of [[-76, 90], [-104, 124], [-128, 120]]) s.stlp(x, z, 3.4, { zlom: true, rad: 0.45 });
    s.obluk(-154, 144, -0.7, { sirka: 6, vyskaP: 5 });
    s.stela(-160, 137, 1.9);
    s.truhla(-149, 128.5, 0.3);
    s.nadoby(-157, 128, 4);
    s.koraly(-130, 165, 40, 60);
    s.koraly(-108, 92, 28, 40);

    // vyhliadka na JV ostrohu: mala rotunda nad utesom
    s.rotunda(VYHLAD[0], VYHLAD[1], 6.5, 7, 4.5, { rad: 0.45, dno: false });
    s.truhla(97, 93, -0.8);
    s.misa(96, 99);

    // runova tabula pri chrame, sutina, nadoby
    s.stela(20, 44, 2.1);
    s.nadoby(32, 62, 6);
    s.nadoby(62, 33, 5);
    s.sutina(42, 12, 8, 14);
    s.sutina(10, 42, 8, 14);
    s.sutina(-52, -22, 9, 16);

    // skalne veze pred JV utesmi
    for (const [x, z, h, p] of [[176, 118, 19, 6], [198, 138, 11, 4], [120, 178, 15, 5], [96, 200, 8, 3.5], [196, 62, 9, 4], [166, 176, 6, 3]]) s.vezaSkaly(x, z, h, p);
    s.skaliska(130, 118, 34, 30, 2.4);
    s.skaliska(110, 135, 28, 22, 2);
    return s.hotovo();
  },
};
