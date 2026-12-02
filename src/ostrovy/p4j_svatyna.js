// Svatyna prilivu (pasmo 4, juh - Zatopene ruiny): prstenec troch oblukovych ostrovov okolo laguny, uprostred
// skalny ostroh so svatynou na vrchole. Pod ostrohom lezi Komora odlivu - ohradene nadvorie, ktore je pri prilive
// zaplavene a pri odlive sa don da vojst suchou nohou. Na juznom obluku stoji kamenny kalendar prilivu.
// API: src/ostrovy/index.js
import { FARBY, stavba, rampa, hradza, terasa, dCiara, svieza, ciernyPiesok, dlazdi, K } from './p4j_spolocne.js';

const RP = 126;                                  // polomer prstenca
const A0 = -Math.PI / 4;                         // stred prveho obluka (SV); dalsie o 120 stupnov (J, Z)
const OSTROH = [4, 18];
const KOMORA = { x: -6, z: -52, a: 13, b: 11, y: -0.42 };
const CESTY = [[[86, -86], [44, -70], [8, -72], [-6, -66]], [[-116, -31], [-80, -20], [-46, 2]]];
const VYSTUP = [[34, -12, 1.6], [48, 26, 7], [26, 52, 11.5], [4, 20, 16.5]];
const KAL = [33, 122];                           // kalendar prilivu
const KAPLNKA = [-121, -32];

export default {
  meno: 'Svätyňa prílivu', podnadpis: 'Brána, ktorú otvára odliv', biom: 'atol', R: 165, ext: 330, H: 20, seed: 4705,
  farby: FARBY,

  vyska(x, z, P) {
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    const n = P.fbm(x * 0.014, z * 0.014, 4705);                                  // 3x noise
    let h = -3.4 + 0.8 * P.noise(x * 0.05, z * 0.05, 4715);                       // 1x noise
    if (r > RP) h -= (r - RP) * 0.12 + (r - RP) * (r - RP) * 0.006;
    // tri obluky prstenca
    const oblukovy = P.smooth(-0.5, 0.35, Math.cos(3 * (a - A0)));
    if (oblukovy > 0) {
      const dr = r - RP - 12 * n, w = 40 * oblukovy;
      const t = 1 - Math.abs(dr) / (w + 0.01);
      if (t > -0.4) h = Math.max(h, t > 0 ? 6.5 * Math.pow(t, 0.8) * (1 + 0.3 * n) : t * 10);
    }
    // stredovy skalny ostroh
    const ds = Math.hypot(x - OSTROH[0], z - OSTROH[1]) * (1 + 0.16 * n);
    if (ds < 62) h = Math.max(h, 19 * Math.pow(P.smooth(62, 16, ds), 0.75) * (0.9 + 0.2 * P.ridge(x * 0.06, z * 0.06, 51)) - 3.6 * P.smooth(40, 62, ds));   // 1x noise
    h = terasa(h, x, z, OSTROH[0], OSTROH[1], 15, 16.5, 9);
    for (let i = 1; i < VYSTUP.length; i++) h = rampa(h, x, z, VYSTUP[i - 1], VYSTUP[i], 7, 6);
    h = terasa(h, x, z, KAL[0], KAL[1], 14, 3.2, 10);
    // prilivove cesty cez lagunu
    for (const c of CESTY) h = hradza(h, x, z, c, 10);
    // Komora odlivu: ploche nadvorie tesne pod strednou hladinou
    const dk = Math.hypot(Math.max(Math.abs(x - KOMORA.x) - KOMORA.a, 0), Math.max(Math.abs(z - KOMORA.z) - KOMORA.b, 0));
    if (dk < 6) h = P.lerp(h, KOMORA.y, 1 - P.smooth(0.5, 6, dk));
    return h;
  },

  farba(x, z, h, f, P) {
    svieza(f, 0.5);
    const r = Math.hypot(x, z);
    // zapadny obluk ma cierny piesok
    ciernyPiesok(f, P.smooth(-62, -98, x) * P.smooth(70, 95, r));
    dlazdi(f, (1 - P.smooth(11, 16, Math.hypot(x - OSTROH[0], z - OSTROH[1]))) * 0.85, x, z);
    dlazdi(f, (1 - P.smooth(10, 14, Math.hypot(x - KAL[0], z - KAL[1]))) * 0.7, x, z);
    if (h > 0) dlazdi(f, (1 - P.smooth(3.5, 6, dCiara(x, z, VYSTUP))) * 0.8, x, z);
    if (h < 0.5) {
      for (const c of CESTY) dlazdi(f, (1 - P.smooth(4, 7, dCiara(x, z, c))) * 0.85, x, z);
      dlazdi(f, (1 - P.smooth(0, 3, Math.hypot(Math.max(Math.abs(x - KOMORA.x) - KOMORA.a, 0), Math.max(Math.abs(z - KOMORA.z) - KOMORA.b, 0)))) * 0.9, x, z);
    }
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.75, trava: 4.5, kamienky: 0.5, ker: 0.09, aloe: 0.1 },
      haj: { palma: 0.95, monstera: 0.35, hibiskus: 0.22, ibistek: 0.11, ker: 0.18, kvet: 0.9, trava: 18, bobule: 0.11, papradie: 0.3 },
      luka: { trava: 27, kvet: 1.6, ker: 0.15, hibiskus: 0.11, akacia: 0.09, aloe: 0.15, palma: 0.15 },
      ostroh: { balvan: 0.35, aloe: 0.4, trava: 12.6, kamienky: 0.7, ker: 0.18, strom: 0.35, papradie: 0.5, spiral: 0.15, kvet: 0.4 },
    },
    zona(x, z, h, P) {
      if (h < 0.55) return null;
      if (Math.hypot(x - OSTROH[0], z - OSTROH[1]) < 15 || Math.hypot(x - KAL[0], z - KAL[1]) < 13 || Math.hypot(x - KAPLNKA[0], z - KAPLNKA[1]) < 9) return null;
      if (dCiara(x, z, VYSTUP) < 5) return null;
      if (Math.hypot(x, z) < 70) return 'ostroh';
      if (h < 1.7) return 'plaz';
      return P.noise(x * 0.025, z * 0.025, 52) > 0.05 ? 'luka' : 'haj';
    },
  },

  predmety: {
    nahodne: ['palica', 'palica', 'kamen', 'kokos'], pocet: 60,
    pevne: [['zlata_minca', -6, -49], ['zlata_minca', -4.6, -48], ['zlata_minca', -7.6, -48.4], ['zlata_minca', -3.4, -49.6], ['nacrt', -8.6, -50],
      ['zlata_minca', KAPLNKA[0], KAPLNKA[1] + 2.4], ['zlata_minca', KAPLNKA[0] + 1.4, KAPLNKA[1] + 2.8], ['musla', 92, -70], ['musla', -100, -48]],
  },
  napisy: [
    [KAL[0] - 3, KAL[1] - 9, 'Kalendár prílivu', 'Dvanásť kameňov, dvanásť hodín vody. More stúpa a klesá bez ohľadu na to, či sa naň niekto pozerá. Kto počká, tomu sa otvorí aj to, čo je zatvorené. Komora pod skalou sa ukáže, keď voda opadne.'],
    [8, 6, 'Svätyňa prílivu', 'Tu sme prosili more, aby nám vrátilo, čo vzalo. Neodpovedalo. Odpoveď je vo svetle: zapáľ maják nad kotlom a voda sa upokojí.'],
  ],
  teleport: [104, -96],
  pamiatkyNahlad: [[OSTROH[0], OSTROH[1], 14, 'svätyňa'], [KOMORA.x, KOMORA.z, 14, 'komora odlivu'], [KAL[0], KAL[1], 12, 'kalendár'], [KAPLNKA[0], KAPLNKA[1], 8, 'kaplnka']],

  pamiatky(Q) {
    const s = stavba(Q, this.seed);
    // ---------- svatyna na vrchole ----------
    s.rotunda(OSTROH[0], OSTROH[1], 11, 9, 5.5, { rad: 0.55, dno: false });
    s.socha(OSTROH[0], OSTROH[1] + 2, Math.PI, 1.1);
    s.misa(OSTROH[0] - 5.5, OSTROH[1] - 4);
    s.misa(OSTROH[0] + 5.5, OSTROH[1] - 4);
    s.stela(8, 6, 0.2);

    // ---------- Komora odlivu ----------
    const { x: kx, z: kz, a, b } = KOMORA;
    s.mur(kx - a, kz - b, kx - 3.5, kz - b, 3, { vrchY: 2.8, zuby: 0.25 });
    s.mur(kx + 3.5, kz - b, kx + a, kz - b, 3, { vrchY: 2.8, zuby: 0.25 });
    s.mur(kx - a, kz - b, kx - a, kz + b, 3, { vrchY: 3.2, zuby: 0.35 });
    s.mur(kx + a, kz - b, kx + a, kz + b, 3, { vrchY: 3.2, zuby: 0.35 });
    s.mur(kx - a, kz + b, kx + a, kz + b, 3, { vrchY: 4.4, zuby: 0.15 });
    s.obluk(kx, kz - b, 0, { sirka: 5, vyskaP: 3.8, y: KOMORA.y - 0.3 });
    s.hlava(kx, KOMORA.y - 0.5, kz + b - 2.2, Math.PI, 1.35);
    s.truhla(kx, kz + 1.2, Math.PI);
    s.misa(kx - 8, kz + 4);
    s.misa(kx + 8, kz + 4);
    s.nadoby(kx + 8, kz - 4, 5, 2.5);
    s.dlazba([[kx, kz - b], [kx, kz + b - 4]], 6, { diery: 0.25 });
    for (const sx of [-1, 1]) s.obelisk(kx + sx * 17, kz - b - 5, 7, { y: -3.6 });

    // ---------- prilivove cesty ----------
    for (const c of CESTY) s.dlazba(c, 6.5);
    s.obluk(64, -78, 1.25, { sirka: 8, vyskaP: 5, y: -2.8 });
    s.obluk(-80, -20, 1.85, { sirka: 8, vyskaP: 5, y: -2.8, zlom: true });
    for (const [x, z] of [[58, -62], [30, -82], [20, -62], [-64, -6], [-96, -38], [-60, -30]]) s.stlp(x, z, 4 + s.r() * 2.5, { zlom: s.r() < 0.55 });

    // ---------- vystup na ostroh ----------
    s.schody(34, -12, 46, 22, 5, { zabradlie: false, stupen: 1.15 });
    s.schody(46, 28, 28, 51, 5, { zabradlie: false, stupen: 1.15 });
    s.obluk(34, -12, -0.4, { sirka: 6, vyskaP: 4 });
    for (const [x, z] of [[55, 22], [36, 62], [20, 58]]) s.stlp(x, z, 3.5, { zlom: true });

    // ---------- kalendar prilivu na juznom obluku ----------
    for (let i = 0; i < 12; i++) {
      const ang = i / 12 * 6.283, x = KAL[0] + Math.sin(ang) * 10, z = KAL[1] + Math.cos(ang) * 10, g = Q.vyska(x, z);
      s.kvader(i % 2 ? K.kamen : K.tmavy, 1.5, 2.2 + (i % 3 === 0 ? 1.2 : 0), 0.8, x, g + 1, z, ang);
      for (let k = 0; k <= i % 4; k++) s.kvader(K.runa, 0.16, 0.5, 0.06, x - Math.sin(ang) * 0.43 + Math.cos(ang) * (k * 0.28 - 0.4), g + 1.6, z - Math.cos(ang) * 0.43 - Math.sin(ang) * (k * 0.28 - 0.4), ang);
      s.kolizia(x, z, 0.8);
    }
    const gk = Q.vyska(...KAL);
    s.valec(K.svetly, 3.6, 3.9, 0.6, KAL[0], gk + 0.2, KAL[1], 24);
    s.daj(K.runa, new Q.THREE.TorusGeometry(2.4, 0.1, 4, 32), s.matica(KAL[0], gk + 0.55, KAL[1], Math.PI / 2));
    s.kvader(K.zlato, 0.25, 0.18, 5.4, KAL[0], gk + 0.65, KAL[1], 0.7);
    s.kamen(K.runa, 0.5, KAL[0], gk + 1.1, KAL[1], 1.4);
    s.stela(KAL[0] - 3, KAL[1] - 9, 0.1);
    s.nadoby(KAL[0] + 12, KAL[1] - 6, 5);

    // ---------- kaplnka rybarov na zapadnom obluku ----------
    const [px, pz] = KAPLNKA;
    s.mur(px - 6, pz - 5, px - 6, pz + 5, 3.2);
    s.mur(px - 6, pz + 5, px + 3, pz + 5, 2.6);
    s.mur(px - 6, pz - 5, px - 1, pz - 5, 2.2);
    s.obluk(px + 6, pz, Math.PI / 2, { sirka: 5, vyskaP: 4 });
    s.truhla(px, pz, Math.PI / 2);
    s.nadoby(px - 3, pz - 2, 6);
    s.hlava(px - 9, Q.vyska(px - 9, pz + 2) - 0.6, pz + 2, Math.PI / 2, 1.2);

    // ---------- zatopene ruiny a koraly v lagune ----------
    for (const [x, z, h] of [[-58, 52, 6], [-40, 74, 4.5], [-72, 34, 3], [78, 30, 5.5], [70, 54, 3.5], [-22, 88, 5]]) s.stlp(x, z, h + s.r() * 2, { zlom: s.r() < 0.5, rad: 0.65 });
    s.lezStlp(-52, 62, 8, 0.65, 1.1);
    s.hlava(-70, -3.8, 62, 2.4, 1.8, { naklon: 0.22, bok: 0.2 });
    s.sutina(-50, 56, 20, 30, 1.2);
    s.sutina(76, 40, 16, 20);
    s.koraly(-58, 56, 40, 110);
    s.koraly(74, 40, 36, 90);
    s.koraly(-8, 86, 34, 70);
    s.koraly(20, -90, 34, 60);
    s.koraly(-44, -62, 28, 50);

    // ---------- skalne veze v prielivoch a za prstencom ----------
    for (const [x, z, h, p] of [[-48, -128, 18, 6], [-72, -112, 9, 3.5], [130, 46, 15, 5], [118, 76, 8, 3.5], [-82, 112, 21, 7], [-106, 92, 10, 4], [178, -112, 12, 4.5], [-186, -44, 13, 4.5]]) s.vezaSkaly(x, z, h, p);
    s.skaliska(OSTROH[0] - 38, OSTROH[1] + 14, 18, 22, 2.4);
    s.skaliska(OSTROH[0] + 6, OSTROH[1] + 48, 18, 16, 2);
    return s.hotovo();
  },
};
