// Nahara - potopene mesto (pasmo 4, juh - Zatopene ruiny): velky ostrov. Na severe zatopena stvrt - ulice su
// prilivove hradze (sucha cesta len pri odlive), medzi nimi domy a kanaly pre kanoe. Dva vlnolamy zviraju pristav,
// pri vjazde stoja obri strazcovia. Uprostred horne mesto s namestim a velkym chramom, za nim akvadukt, jazierko
// a hory: na zapadnom stite svatyna s vyhladom. Na vychode zarastena Zahrada hlav. Juzne pobrezie: cierny piesok a utesy.
// API: src/ostrovy/index.js
import { FARBY, CESTA_Y, stavba, rampa, hradza, terasa, dCiara, svieza, ciernyPiesok, dlazdi, K } from './p4j_spolocne.js';

// hory [x, z, polomer, vyska]
const HORY = [[-150, 170, 150, 46], [55, 215, 125, 33], [215, 105, 95, 21]];
const MESTO = { x: 0, z: 14, a: 96, b: 60, y: 4.6 };                   // horne mesto (obdlznik)
const PYRAMIDA = [0, 46];
const ULICE = [
  [[0, -92], [0, -262]],                                              // hlavna trieda
  [[-152, -108], [152, -108]], [[-158, -170], [158, -170]], [[-150, -232], [150, -232]],
  [[-95, -86], [-95, -246]], [[95, -86], [95, -246]],
];
const KANALY = [-47, 47];                                             // x kanalov (pre kanoe)
const VLNOLAMY = [
  [[-165, -45], [-214, -140], [-204, -245], [-132, -296], [-50, -306]],
  [[170, -45], [220, -140], [208, -245], [136, -296], [50, -306]],
];
const BRANA = [[-48, -306], [48, -306]];
const STIT = [-146, 174], ZAHRADA = [158, 40], BAZEN = [-112, 62];
const CHODNIK = [[-78, 58, 4.8], [-176, 106, 22], [-182, 156, 36], [STIT[0], STIT[1], 47]];

function boxD(x, z, cx, cz, a, b) { return Math.hypot(Math.max(Math.abs(x - cx) - a, 0), Math.max(Math.abs(z - cz) - b, 0)); }

export default {
  meno: 'Nahara', podnadpis: 'Potopené mesto predkov', biom: 'dzungla', R: 330, ext: 620, H: 50, seed: 4703,
  farby: FARBY,

  vyska(x, z, P) {
    const n = P.fbm(x * 0.0085, z * 0.0085, 4703);                               // 3x noise
    const t = 1 - P.elipsa(x, z - 62, 330, 262) + 0.17 * n;
    let h = P.profil(t, 6.5, 0.75);
    if (t > -0.08) {
      const na = P.smooth(-0.02, 0.2, t);
      let hory = 0;
      for (const [hx, hz, r, v] of HORY) {
        const u = ((x - hx) ** 2 + (z - hz) ** 2) / (r * r);
        if (u < 1) hory = Math.max(hory, v * (1 - u) * (1 - u));
      }
      if (hory > 0) h += hory * na * (0.86 + 0.26 * P.ridge(x * 0.022, z * 0.022, 31));   // 1x noise
      // juzne utesy
      if (z > 225) h = Math.max(h, (13 + 7 * P.ridge(x * 0.03, z * 0.03, 32)) * P.smooth(225, 275, z) * P.smooth(-0.03, 0.03, t));
    }
    // horne mesto: rovina
    const dm = boxD(x, z, MESTO.x, MESTO.z, MESTO.a, MESTO.b);
    if (dm < 34) h = P.lerp(h, MESTO.y, 1 - P.smooth(0, 34, dm));
    h = terasa(h, x, z, BAZEN[0], BAZEN[1], 17, 6.2, 16);
    h = terasa(h, x, z, ZAHRADA[0], ZAHRADA[1], 26, 5.5, 18);
    h = terasa(h, x, z, STIT[0], STIT[1], 14, 47, 12);
    for (let i = 1; i < CHODNIK.length; i++) h = rampa(h, x, z, CHODNIK[i - 1], CHODNIK[i], 6, 7);
    // zatopena stvrt: ploche dno
    const dd = boxD(x, z, 0, -174, 160, 94);
    if (dd < 20) h = P.lerp(h, -2.3 + 0.5 * P.noise(x * 0.05, z * 0.05, 4713), 1 - P.smooth(0, 20, dd));   // 1x noise
    // pristavny bazen medzi vlnolamami (hlbsie za stvrtou)
    const dp = boxD(x, z, 0, -280, 150, 14);
    if (dp < 12) h = Math.min(h, P.lerp(h, -4.6, 1 - P.smooth(0, 12, dp)));
    // ulice = prilivove hradze
    for (const u of ULICE) h = hradza(h, x, z, u, 11, CESTA_Y, 5);
    // velke schodisko z horneho mesta do zatopenej stvrte
    h = rampa(h, x, z, [0, -44, MESTO.y], [0, -94, CESTA_Y], 18, 8);
    // kanaly (rozrusia priecne ulice - mosty davno spadli) a vjazd branou
    for (const kx of KANALY) {
      const d = P.distUsecka(x, z, kx, -92, kx, -300);
      if (d < 13) h = Math.min(h, P.lerp(h, -4.2, 1 - P.smooth(6, 13, d)));
    }
    // vlnolamy
    const dw = Math.min(dCiara(x, z, VLNOLAMY[0]), dCiara(x, z, VLNOLAMY[1])) + 6 * n;
    if (dw < 36) h = Math.max(h, 3.5 - dw * dw / 86);
    for (const [bx, bz] of BRANA) h = terasa(h, x, z, bx, bz, 12, 2.4, 6);
    return h;
  },

  farba(x, z, h, f, P) {
    svieza(f, 0.5);
    ciernyPiesok(f, P.smooth(130, 215, z));
    // namestie a hlavna cesta horneho mesta
    const nam = boxD(x, z, 0, 14, 52, 50);
    dlazdi(f, (1 - P.smooth(0, 6, nam)) * 0.85, x, z);
    dlazdi(f, (1 - P.smooth(7, 11, P.distUsecka(x, z, 0, -40, 0, -96))) * 0.9, x, z);
    if (h < 0.6 && z < -60 && Math.abs(x) < 175 && z > -270) {
      let d = 1e9;
      for (const u of ULICE) d = Math.min(d, dCiara(x, z, u));
      dlazdi(f, (1 - P.smooth(5, 8, d)) * 0.85, x, z);
    }
    dlazdi(f, (1 - P.smooth(14, 22, Math.hypot(x - STIT[0], z - STIT[1]))) * 0.7, x, z);
    dlazdi(f, (1 - P.smooth(8, 12, Math.hypot(x - ZAHRADA[0], z - ZAHRADA[1]))) * 0.7, x, z);
    dlazdi(f, (1 - P.smooth(3.5, 5.5, dCiara(x, z, CHODNIK))) * 0.7, x, z);
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.4, trava: 4, kamienky: 0.4, ker: 0.08, aloe: 0.07 },
      vlnolam: { palma: 0.44, trava: 9.6, ker: 0.11, kvet: 0.3, hibiskus: 0.06, kamienky: 0.4 },
      ruiny: { trava: 11.2, kvet: 0.7, hibiskus: 0.08, ker: 0.07, palma: 0.05, kamienky: 0.3, monstera: 0.06 },
      haj: { palma: 0.6, strom: 0.13, monstera: 0.3, hibiskus: 0.17, ibistek: 0.08, ker: 0.17, kvet: 0.6, trava: 14.4, bobule: 0.07 },
      dzungla: { strom: 0.64, palma: 0.16, papradie: 0.88, monstera: 0.4, spiral: 0.22, svetlonos: 0.1, huba: 0.3, ker: 0.19, bobule: 0.11, trava: 5.6, balvan: 0.04 },
      luka: { trava: 24, kvet: 1.5, ker: 0.11, akacia: 0.09, hibiskus: 0.11, aloe: 0.1, ibistek: 0.08 },
      skaly: { balvan: 0.4, aloe: 0.3, trava: 8, kamienky: 0.6, ker: 0.11, strom: 0.07 },
    },
    zona(x, z, h, P) {
      if (h < 0.55) return null;
      if (boxD(x, z, 0, 14, 50, 48) < 1 || Math.hypot(x - STIT[0], z - STIT[1]) < 15) return null;
      if (Math.hypot(x - ZAHRADA[0], z - ZAHRADA[1]) < 12 || Math.hypot(x - BAZEN[0], z - BAZEN[1]) < 16) return null;
      if (Math.abs(x) < 12 && z > -96 && z < -30) return null;
      if (dCiara(x, z, CHODNIK) < 4.5) return null;
      if (z < -55 && Math.abs(x) > 150) return 'vlnolam';
      if (z < -270) return 'vlnolam';
      if (h < 1.7) return 'plaz';
      if (boxD(x, z, MESTO.x, MESTO.z, MESTO.a, MESTO.b) < 14) return 'ruiny';
      if (Math.hypot(x - ZAHRADA[0], z - ZAHRADA[1]) < 28) return 'ruiny';
      const n = P.noise(x * 0.016, z * 0.016, 49);
      if (h > 34 + n * 6) return n > 0.1 ? 'luka' : 'skaly';
      if (z > 238) return 'skaly';
      return n < -0.12 ? 'dzungla' : n > 0.24 ? 'luka' : h > 12 ? 'dzungla' : 'haj';
    },
  },

  predmety: {
    nahodne: ['palica', 'palica', 'kamen', 'kokos'], pocet: 130,
    pevne: [
      ['zlata_minca', STIT[0] + 4, STIT[1] + 5.6], ['zlata_minca', STIT[0] + 5.4, STIT[1] + 5], ['stary_kompas', STIT[0] + 2.8, STIT[1] + 5.2],
      ['zlata_minca', ZAHRADA[0], ZAHRADA[1] + 2.6], ['zlata_minca', ZAHRADA[0] - 1.3, ZAHRADA[1] + 3], ['utrzok_mapy', ZAHRADA[0] + 1.4, ZAHRADA[1] + 3.2],
      ['zlata_minca', -122, -139], ['zlata_minca', -121, -140.4], ['zlata_minca', 126, -202], ['zlata_minca', 127.4, -201], ['nacrt', 124.6, -201.4],
      ['musla', -60, -110], ['musla', 60, -232],
    ],
  },
  napisy: [
    [10, -22, 'Námestie Nahary', 'Tu sa tkali siete a vážilo zlato. Keď zhasol náš maják, prišli búrky a more neodišlo. Dolné mesto sme stratili za jednu zimu. Tí, čo prežili, odplávali na sever k hore, kde sa dá z červeného kameňa vytaviť kov.'],
    [-137, 168, 'Svätyňa na štíte', 'Odtiaľto vidno celé mesto. Pri odlive sa ulice vynoria a ukážu ti cestu, ktorú sme kedysi chodili. V dome so zlatom na západe i na východe niečo ostalo.'],
    [-22, -298, 'Brána strážcov', 'Priateľ, vplávaj kanálom. Kto sa ponáhľa, nech sa drží strednej vody. Ulice patria peším a len keď to dovolí odliv.'],
  ],
  teleport: [14, -30],
  pamiatkyNahlad: [[PYRAMIDA[0], PYRAMIDA[1], 22, 'veľký chrám'], [0, -170, 40, 'zatopená štvrť'], [0, -306, 20, 'brána strážcov'], [STIT[0], STIT[1], 12, 'svätyňa'], [ZAHRADA[0], ZAHRADA[1], 20, 'záhrada hláv'], [BAZEN[0], BAZEN[1], 12, 'jazierko']],

  pamiatky(Q) {
    const s = stavba(Q, this.seed);
    const r = s.r;

    // ---------- brana strazcov: dva kolosy na koncoch vlnolamov, hladia na sever k privracajucim lodiam ----------
    for (const [x, z] of BRANA) {
      s.socha(x, z, Math.PI, 2.6);
      s.misa(x - Math.sign(x) * 9.5, z - 3);
      s.sutina(x + Math.sign(x) * 11, z + 4, 6, 10, 1.4);
    }
    // vlnolamy: stlpy a zvysky hradieb po hrebeni
    for (const w of VLNOLAMY) for (let i = 1; i < w.length; i++) {
      const [ax, az] = w[i - 1], [bx, bz] = w[i], l = Math.hypot(bx - ax, bz - az);
      for (let d = 12; d < l - 8; d += 17) {
        const x = ax + (bx - ax) * d / l, z = az + (bz - az) * d / l;
        if (r() < 0.55) s.stlp(x, z, 3 + r() * 3, { zlom: r() < 0.55, rad: 0.55 });
        else s.mur(x - (bx - ax) / l * 4, z - (bz - az) / l * 4, x + (bx - ax) / l * 4, z + (bz - az) / l * 4, 1.6 + r() * 1.6);
      }
    }

    // ---------- zatopena stvrt: dlazba ulic a domy medzi nimi ----------
    for (const u of ULICE) {
      const [[ax, az], [bx, bz]] = u;
      // dlazba mimo kanalov
      if (az === bz) for (const [od, po] of [[ax, KANALY[0] - 8], [KANALY[0] + 8, KANALY[1] - 8], [KANALY[1] + 8, bx]]) s.dlazba([[od, az], [po, bz]], 8, { diery: 0.18 });
      else s.dlazba(u, 8, { diery: 0.18 });
    }
    const dom = (cx, cz, a, b) => {
      const vrch = () => 0.5 + r() * r() * 3.6 + (r() < 0.12 ? 2.6 : 0);
      const dvere = Math.floor(r() * 4);
      const rohy = [[-a, -b], [a, -b], [a, b], [-a, b]];
      for (let k = 0; k < 4; k++) {
        const [ux, uz] = rohy[k], [vx, vz] = rohy[(k + 1) % 4];
        if (k === dvere) {
          for (const [p, q] of [[0, 0.32], [0.68, 1]]) s.mur(cx + ux + (vx - ux) * p, cz + uz + (vz - uz) * p, cx + ux + (vx - ux) * q, cz + uz + (vz - uz) * q, 3, { vrchY: vrch(), hrubka: 0.9 });
        } else if (r() < 0.85) s.mur(cx + ux, cz + uz, cx + vx, cz + vz, 3, { vrchY: vrch(), hrubka: 0.9, zuby: 0.3 });
      }
      if (r() < 0.45) s.nadoby(cx, cz, 3 + Math.floor(r() * 4), Math.min(a, b) * 0.6);
      else s.sutina(cx, cz, Math.min(a, b), 5);
    };
    // bloky: medzery medzi ulicami a kanalmi
    for (const [x0, x1] of [[-150, -101], [-89, -56], [-38, -7], [7, 38], [56, 89], [101, 150]]) {
      for (const [z0, z1] of [[-164, -114], [-226, -176]]) {
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sirka = (x1 - x0) / 2 - 2;
        // dva bloky nie su domy: potopena trznica (rotunda) a maly chram, nech stvrt nie je pravidelna
        if (x0 === 56 && z0 === -226) { s.rotunda(cx, cz, 13, 10, 8, { y: -2.5, rad: 0.7 }); s.socha(cx, cz, Math.PI, 1.4, { y: -2.5 }); s.koraly(cx, cz, 22, 50); continue; }
        if (x0 === -89 && z0 === -164) { s.chram(cx, cz, [[21, 2.6], [15, 2.4], [9.5, 2.2]], { y: -2.5, smer: Math.PI / 2 }); s.koraly(cx, cz, 24, 40); continue; }
        if (sirka > 18) { dom(cx - sirka / 2 - 1, cz - 11, sirka / 2 - 2, 9); dom(cx + sirka / 2 + 1, cz + 10, sirka / 2 - 2, 10); }
        else { dom(cx, cz - 12, sirka - 2, 8.5); if (r() < 0.75) dom(cx + (r() - 0.5) * 4, cz + 12, sirka - 3, 8); }
        s.koraly(cx, cz, 24, 34);
      }
    }
    // stlporadie hlavnej triedy a brany na krizovatkach
    for (let z = -118; z > -256; z -= 12) for (const sx of [-8, 8]) {
      if ([-108, -170, -232].some(u => Math.abs(z - u) < 7)) continue;
      const g = Q.vyska(sx, z) - 0.2, zlom = r() < 0.45;
      s.stlp(sx, z, (zlom ? 1 + r() * 1.5 : 5) - g, { y: g, zlom, rad: 0.5 });
    }
    s.obluk(0, -100, 0, { sirka: 11, vyskaP: 6.5 });
    s.obluk(0, -201, 0, { sirka: 11, vyskaP: 6, zlom: true });
    // spadnute mosty nad kanalmi
    for (const kx of KANALY) for (const z of [-108, -170, -232]) {
      s.obluk(kx, z - 7, 0, { sirka: 12, vyskaP: 3.2, y: -3.2, zlom: z !== -170, kol: false });
      s.sutina(kx, z + 3, 5, 6, 0.9);
    }
    // potopena veza so zvonom a hlavy v pristave
    for (let i = 0; i < 8; i++) s.kvader(i % 2 ? K.kamen : K.tmavy, 7 - i * 0.2, 1.5, 7 - i * 0.2, -70, -2.6 + i * 1.45, -206, 0.3 + i * 0.02, 0, 0.1);
    s.kamen(0xf2c040, 1.1, -70.8, 9.6, -206, 1.1);
    s.kolizia(-70, -206, 4.2);
    s.hlava(-120, -4.4, -276, Math.PI + 0.5, 2.4, { naklon: 0.12, bok: 0.2 });
    s.hlava(112, -4.2, -270, Math.PI - 0.7, 1.9, { naklon: -0.18, bok: -0.3 });
    s.koraly(-130, -258, 44, 80);
    s.koraly(130, -258, 44, 80);
    s.koraly(0, -330, 50, 60);
    // zlato v dvoch domoch
    s.truhla(-122, -141.5, 0.2);
    s.truhla(126, -204, -0.3);

    // ---------- horne mesto: schodisko, namestie, velky chram ----------
    s.schody(0, -42, 0, -96, 15);
    for (const sx of [-13, 13]) { s.socha(sx, -42, Math.PI, 1.2); s.misa(sx, -54); }
    s.chram(PYRAMIDA[0], PYRAMIDA[1], [[34, 3.2], [26, 3], [19, 2.8], [12.5, 2.6]], { smer: Math.PI, sirkaSchodov: 8 });
    // kolonada okolo namestia
    for (let z = -34; z <= 56; z += 9) for (const x of [-48, 48]) s.stlp(x, z, 6, { zlom: r() < 0.35, rad: 0.6 });
    for (const x of [-48, 48]) for (let z = -34; z < 56; z += 27) s.kvader(K.svetly, 1.3, 0.8, 9.6, x, MESTO.y + 6.9, z + 4.5);
    s.obelisk(-27, -2, 11);
    s.obelisk(27, -2, 11);
    s.stela(10, -22, Math.PI);
    s.misa(-12, 16);
    s.misa(12, 16);
    // domy a dielne po stranach horneho mesta
    dom(-72, -18, 11, 9); dom(-76, 18, 10, 11); dom(72, -20, 12, 8); dom(76, 14, 9, 12); dom(70, 56, 10, 8);
    s.nadoby(-60, 38, 9, 4);
    s.nadoby(58, 36, 7, 3);
    s.lezStlp(-30, -30, 8, 0.65, 0.3);
    s.lezStlp(33, 24, 7, 0.65, 1.8);
    s.sutina(34, -34, 10, 22);
    s.sutina(-36, 62, 10, 18);

    // ---------- akvadukt od jazierka k namestiu ----------
    const A = [-100, 56], B = [-54, 36], N = 5;
    const ang = Math.atan2(-(B[1] - A[1]), B[0] - A[0]);
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N, x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t;
      s.obluk(x, z, ang, { sirka: 7.5, vyskaP: 4.4, y: MESTO.y - 0.2, hrubka: 1.5 });
    }
    s.kvader(K.tmavy, Math.hypot(B[0] - A[0], B[1] - A[1]), 0.5, 1.9, (A[0] + B[0]) / 2, MESTO.y + 8.5, (A[1] + B[1]) / 2, ang);
    s.kvader(0x45f0d4, Math.hypot(B[0] - A[0], B[1] - A[1]) - 1, 0.1, 0.6, (A[0] + B[0]) / 2, MESTO.y + 8.8, (A[1] + B[1]) / 2, ang);
    s.jazierko(BAZEN[0], BAZEN[1], 11, Q.vyska(...BAZEN) + 0.35);
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; s.kamen(i % 2 ? 0x7f90a4 : 0x99a8b6, 0.9 + r() * 0.7, BAZEN[0] + Math.cos(a) * 12, Q.vyska(...BAZEN) + 0.2, BAZEN[1] + Math.sin(a) * 12, 0.8); }
    s.hlava(BAZEN[0] - 4, Q.vyska(BAZEN[0] - 4, BAZEN[1] + 13) - 0.4, BAZEN[1] + 14, Math.PI - 0.3, 1.6);

    // ---------- svatyna na zapadnom stite (vyhliadka) ----------
    s.rotunda(STIT[0], STIT[1], 9, 8, 5, { rad: 0.55, dno: false });
    s.obelisk(STIT[0], STIT[1], 8);
    s.stela(-137, 168, -0.7);
    s.truhla(STIT[0] + 4, STIT[1] + 3.6, 0);

    // ---------- zahrada hlav na vychode ----------
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.283 + 0.35, x = ZAHRADA[0] + Math.cos(a) * 18, z = ZAHRADA[1] + Math.sin(a) * 18;
      s.hlava(x, Q.vyska(x, z) - 0.4 - (i % 3) * 0.5, z, Math.atan2(ZAHRADA[0] - x, ZAHRADA[1] - z), 1.0 + (i % 3) * 0.25, { bok: (r() - 0.5) * 0.25 });
    }
    s.truhla(ZAHRADA[0], ZAHRADA[1], 0);
    s.misa(ZAHRADA[0] - 5, ZAHRADA[1] - 4);
    s.misa(ZAHRADA[0] + 5, ZAHRADA[1] - 4);

    // ---------- skalne veze po obvode (juh a zapad) ----------
    for (const [x, z, h, p] of [[-300, 205, 24, 8], [-345, 160, 13, 5], [-240, 318, 17, 6], [-90, 372, 11, 4.5], [70, 382, 22, 7], [105, 400, 10, 4],
      [262, 300, 18, 6], [330, 225, 12, 5], [392, 60, 15, 5], [-398, -30, 16, 5.5], [-372, 10, 8, 3.5]]) s.vezaSkaly(x, z, h, p);
    s.skaliska(-170, 305, 40, 34, 2.8);
    s.skaliska(150, 318, 40, 34, 2.8);
    s.skaliska(-20, 330, 34, 24, 2.4);
    return s.hotovo();
  },
};
