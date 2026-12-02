// Laguna stlpov (pasmo 4, juh - Zatopene ruiny): podkovovity ostrov otvoreny na SSZ. V tyrkysovej lagune stoji
// zatopena rotunda so sediacim strazcom, od juznej plaze k nej vedie stlporadie po prilivovej ceste. Vychodne od rotundy
// je hlboka jama na potapanie s pokladom. Na juhu vysoky hreben s vyhliadkou, zvonka cierny piesok a sivomodre utesy.
// API: src/ostrovy/index.js
import { FARBY, stavba, hradza, terasa, svieza, ciernyPiesok, ruzovyPiesok, dlazdi, K } from './p4j_spolocne.js';

const RP = 122;                              // polomer prstenca
const OTVOR = -1.85;                         // uhol otvoru (atan2(z, x)), SSZ
const ROT = [0, -12];                        // zatopena rotunda
const JAMA = [52, -4];                       // hlboka jama
const CESTA = [[0, 94], [0, 14]];            // stlporadie od juznej plaze
const VRCH = [6, 138], DOM = [-122, 22], OBEL = [116, -34];
const uhol = (a, b) => { let d = a - b; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); return Math.abs(d); };

export default {
  meno: 'Lagúna stĺpov', podnadpis: 'Zatopená rotunda', biom: 'atol', R: 165, ext: 335, H: 26, seed: 4702,
  farby: FARBY,

  vyska(x, z, P) {
    const r = Math.hypot(x, z), a = Math.atan2(z, x), da = uhol(a, OTVOR);
    const n = P.fbm(x * 0.013, z * 0.013, 4702);                                  // 3x noise
    const dr = r - RP - 14 * n;
    // dno: hladka laguna vnutri, zvonka svah do hlbky
    let h = -4.3 + 0.9 * P.noise(x * 0.045, z * 0.045, 4712);                     // 1x noise
    if (r > RP) h -= (r - RP) * 0.12 + (r - RP) * (r - RP) * 0.006;
    const w = 52 * P.smooth(0.34, 1.15, da) * (1 + 0.25 * n) * (1 + 0.28 * P.smooth(2, 2.9, da));
    if (w > 3) {
      const t = 1 - Math.abs(dr) / w;
      if (t > -0.35) {
        const juh = P.smooth(1.9, 2.9, da);
        let suc = t > 0 ? 6.5 * Math.pow(t, 0.85) : t * 12;
        if (t > 0) {
          suc += juh * 17 * P.smooth(0.12, 0.75, t) * (0.8 + 0.3 * P.ridge(x * 0.04, z * 0.04, 22));   // 1x noise
          if (dr > 0) suc = Math.max(suc, juh * 13 * P.smooth(0.02, 0.2, t));      // vonkajsie utesy
        }
        h = Math.max(h, suc);
      }
    }
    h = terasa(h, x, z, VRCH[0], VRCH[1] - 4, 10, 21, 12);
    h = terasa(h, x, z, ROT[0], ROT[1], 21, -2.7, 7);
    const dj = Math.hypot(x - JAMA[0], z - JAMA[1]);
    if (dj < 26) h = P.lerp(h, -11.5, 1 - P.smooth(11, 26, dj));
    return hradza(h, x, z, CESTA, 12, -0.25, 6);
  },

  farba(x, z, h, f, P) {
    svieza(f, 0.5);
    const r = Math.hypot(x, z);
    if (r > RP) ciernyPiesok(f, P.smooth(36, 78, z - 0.25 * Math.abs(x)) * P.smooth(RP, RP + 14, r));
    else ruzovyPiesok(f, 0.35);
    if (h < 0.5) {
      dlazdi(f, (1 - P.smooth(6, 9, P.distUsecka(x, z, 0, CESTA[0][1], 0, CESTA[1][1]))) * 0.85, x, z);
      dlazdi(f, (1 - P.smooth(18, 22, Math.hypot(x - ROT[0], z - ROT[1]))) * 0.8, x, z);
    }
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.75, trava: 4.5, kamienky: 0.5, ker: 0.09, aloe: 0.08, hibiskus: 0.03 },
      haj: { palma: 1.0, monstera: 0.35, hibiskus: 0.22, ibistek: 0.11, ker: 0.18, kvet: 0.8, trava: 16.2, bobule: 0.09 },
      les: { strom: 0.8, palma: 0.3, papradie: 1.1, monstera: 0.45, spiral: 0.25, svetlonos: 0.1, huba: 0.3, ker: 0.21, bobule: 0.12, trava: 7.2 },
      luka: { trava: 27, kvet: 1.5, ker: 0.12, hibiskus: 0.11, akacia: 0.08, aloe: 0.15, palma: 0.1 },
      skaly: { balvan: 0.45, aloe: 0.4, trava: 9, kamienky: 0.7, ker: 0.12 },
    },
    zona(x, z, h, P) {
      if (h < 0.55) return null;
      if (Math.hypot(x - VRCH[0], z - VRCH[1] + 4) < 11 || Math.hypot(x - DOM[0], z - DOM[1]) < 10 || Math.hypot(x - OBEL[0], z - OBEL[1]) < 6) return null;
      if (Math.abs(x) < 8 && z > 60 && z < 100) return null;
      if (h < 1.7) return 'plaz';
      const n = P.noise(x * 0.025, z * 0.025, 48);
      if (h > 17 + n * 4) return n > 0 ? 'luka' : 'skaly';
      return n < -0.1 ? 'les' : n > 0.25 ? 'luka' : 'haj';
    },
  },

  predmety: {
    nahodne: ['palica', 'palica', 'kamen', 'kokos'], pocet: 60,
    pevne: [['zlata_minca', 54, -1], ['zlata_minca', 52.8, 0.4], ['zlata_minca', 55.4, 0.2], ['zlata_minca', 53.6, -2.6], ['stary_kompas', 51.4, -1.8],
      ['zlata_minca', -122, 24.5], ['zlata_minca', -120.6, 23.6], ['musla', 20, 92], ['musla', -24, 90]],
  },
  napisy: [
    [-8, 96, 'Cesta stĺpov', 'Tadiaľto chodili kňazi k Strážcovi vĺn. Pri odlive po suchom, pri prílive po kolená vo vode – a hovorili, že aj to je modlitba. Strážca sedí dodnes. Len voda mu stúpla k bruchu.'],
    [10, 135, 'Oko nad lagúnou', 'Odtiaľto uvidíš v hĺbke tmavú jamu na východ od rotundy. Sem sme ukryli, čo bolo cenné, keď prišla veľká voda. Nadýchni sa zhlboka.'],
  ],
  teleport: [10, 100],
  pamiatkyNahlad: [[ROT[0], ROT[1], 20, 'rotunda'], [JAMA[0], JAMA[1], 14, 'jama (potápanie)'], [VRCH[0], VRCH[1], 8, 'vyhliadka'], [DOM[0], DOM[1], 9, 'dom kňaza'], [OBEL[0], OBEL[1], 4, 'obelisk']],

  pamiatky(Q) {
    const s = stavba(Q, this.seed);
    // zatopena rotunda so sediacim strazcom
    s.rotunda(ROT[0], ROT[1], 16, 14, 7.5, { y: -2.9, rad: 0.7 });
    s.socha(ROT[0], ROT[1], 0, 1.35, { y: -2.9 });
    // stlporadie pozdlz prilivovej cesty
    for (let i = 0; i < 8; i++) for (const sx of [-8.5, 8.5]) {
      const z = 80 - i * 9, zlom = (i * 3 + (sx > 0 ? 1 : 0)) % 5 === 0;
      const dole = Q.vyska(sx, z) - 0.2;
      const vrch = zlom ? 1.5 : 5.2;
      s.stlp(sx, z, vrch - dole, { y: dole, zlom, rad: 0.55 });
      if (!zlom && i % 2 === 0 && i < 7) {
        const z2 = z - 9;
        if ((((i + 1) * 3 + (sx > 0 ? 1 : 0)) % 5) !== 0) s.kvader(K.kamen, 1.1, 0.7, 9.4, sx, vrch + 1.25, (z + z2) / 2);
      }
    }
    s.dlazba(CESTA, 9);
    s.obluk(0, 94, 0, { sirka: 9, vyskaP: 6 });
    s.lezStlp(15, 52, 7, 0.55, 0.9);
    s.lezStlp(-16, 36, 6, 0.55, 2.4);

    // jama: spadnute stlpy, truhla na dne, hlava na boku
    s.lezStlp(45, -10, 8, 0.6, 0.5);
    s.lezStlp(61, 3, 6, 0.6, 2.2);
    s.truhla(55, -3.5, 0.9);
    s.nadoby(49, 3, 6, 3);
    s.hlava(64, Q.vyska(64, -14) - 0.8, -14, -1.2, 1.3, { bok: 0.5, kol: false });
    s.obluk(36, -2, Math.PI / 2, { sirka: 6, vyskaP: 4.5, zlom: true, kol: false });
    s.koraly(JAMA[0], JAMA[1], 34, 110);
    s.koraly(-48, -20, 46, 120);
    s.koraly(10, -62, 40, 80);
    s.koraly(-30, 52, 30, 50);
    s.sutina(-26, -30, 14, 22, 1.1);
    s.sutina(18, -40, 12, 18);
    for (const [x, z] of [[-52, -48], [-70, 6], [-40, 40], [34, 42], [72, 30]]) s.stlp(x, z, 4.5 + s.r() * 2, { zlom: s.r() < 0.6 });
    s.hlava(-58, -3.2, 22, 1.9, 1.5, { naklon: 0.2, bok: -0.18 });

    // vyhliadka na juznom hrebeni
    s.obluk(VRCH[0], VRCH[1] - 4, 0, { sirka: 5, vyskaP: 4.2 });
    s.stela(10, 135, Math.PI);
    s.misa(VRCH[0] - 7, VRCH[1] - 4);
    s.misa(VRCH[0] + 7, VRCH[1] - 4);
    s.sutina(VRCH[0], VRCH[1] + 3, 7, 10);

    // dom knaza na zapadnom ramene
    const [dx, dz] = DOM;
    s.mur(dx - 6, dz - 5, dx + 6, dz - 5, 3.2);
    s.mur(dx - 6, dz - 5, dx - 6, dz + 6, 3.6);
    s.mur(dx + 6, dz - 5, dx + 6, dz + 1, 2.2);
    s.mur(dx - 6, dz + 6, dx - 2, dz + 6, 1.8);
    s.truhla(dx - 1, dz + 0.5, 0);
    s.nadoby(dx - 3.5, dz - 2.5, 7, 1.8);
    s.stlp(dx + 8, dz + 7, 4, { zlom: true });

    // obelisk na vychodnom rohu
    s.obelisk(OBEL[0], OBEL[1], 9);
    s.sutina(OBEL[0] - 4, OBEL[1] + 6, 6, 10);

    s.stela(-8, 96, 0.4);

    // vstup do laguny: dve skalne veze, dalsie za juznymi utesmi
    for (const [x, z, h, p] of [[-78, -118, 13, 4.5], [14, -140, 17, 5], [-96, 162, 12, 4.5], [-36, 196, 18, 6], [62, 192, 9, 3.5], [122, 150, 14, 5]]) s.vezaSkaly(x, z, h, p);
    s.skaliska(-30, 175, 26, 24, 2.2);
    s.skaliska(70, 165, 24, 20, 2);
    return s.hotovo();
  },
};
