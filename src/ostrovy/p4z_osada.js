// Slany Brod (pasmo 4, Zapad) - velky ostrov s opustenou osadou stroskotancov. API: src/ostrovy/index.js
// Na vychode (k startu) tyrkysova laguna medzi dvoma ramenami pevniny, na jej zapadnom brehu osada: mola a chatrce
// na koloch, namestie s domom rady. Na zapade vysoky hreben s utesmi; cezen vedie roklina na skrytu ciernu plaz
// s ukrytom pred piratmi. Na severnom ramene straznou vatrou strazili more.
import { stavitel, farbaZapad, usek, podlahaChaty, FARBY } from './p4z_rekvizity.js';

const LAG = [105, 10];                                   // stred laguny
const NAM = [-80, 5];                                    // namestie (rovina 3.2 m)
const POLE = [-98, -72];                                 // opustene zahony
const ZATOKA = [-262, 85];                               // skryta ciernu plaz na zapade
const VATRA = [138, -296];                               // strazny kopec na severnom ramene
const UKRYT = [-258, 66];
// Preživší z Lastovičky (NPC, src/brod_prezivsi.js): sedí pri ohnisku v úkryte; lokálne súradnice ostrova, pozerá na oheň
export const PREZIVSI = { x: UKRYT[0] + 2.4, z: UKRYT[1] + 5.6, ohen: [UKRYT[0] - 0.5, UKRYT[1] + 5] };

const DY = 1.15;                                         // vyska mol a chatrci nad lagunou
const CHATY = [
  { x: 16, z: -38.6, u: 0, y: DY, stav: 'cela', dvere: 'predok', lampaSvieti: true },
  { x: 16, z: 57, u: 0, y: DY, stav: 'deravá', dvere: 'zadok' },
  { x: 45.4, z: 10, u: -Math.PI / 2, y: DY, w: 5.4, d: 4.8, stav: 'cela', dvere: 'predok' },
  { x: 31.8, z: -16, u: -Math.PI / 2, y: DY, w: 3.8, d: 3.8, stav: 'zrutena', dvere: 'predok' },
  { x: 31.8, z: 30, u: -Math.PI / 2, y: DY, w: 4, d: 3.8, stav: 'deravá', dvere: 'predok' },
];
const DOMY = [                                           // chatrce na suchu okolo namestia
  { x: -112, z: 5, u: Math.PI / 2, y: 3.4, w: 7.4, d: 6, stav: 'deravá', dvere: 'predok', lampaSvieti: true },
  { x: -84, z: -30, u: 0, y: 3.4, stav: 'cela', dvere: 'predok' },
  { x: -60, z: -22, u: -0.55, y: 3.4, w: 3.8, d: 3.6, stav: 'deravá', dvere: 'predok' },
  { x: -76, z: 40, u: Math.PI, y: 3.4, stav: 'zrutena', dvere: 'predok' },
  { x: -100, z: 34, u: 2.35, y: 3.4, w: 4, d: 3.8, stav: 'cela', dvere: 'predok' },
];
// mola: [ax, az, bx, bz, sirka]
const MOLA = [[-23, 10, 43, 10, 2.4], [16, 10, 16, -37, 2], [16, 10, 16, 55.4, 2], [16, -16, 30.4, -16, 1.8], [16, 30, 30.4, 30, 1.8]];

function vyskaZaklad(x, z, P, n) {
  let t = 1 - P.elipsa(x + 60, z - 10, 230, 330) + 0.2 * n;
  // ramena okolo laguny a juzna kosa
  t = Math.max(t,
    1 - P.distUsecka(x, z, 0, -230, 190, -318) / 80 + 0.2 * n,
    1 - P.distUsecka(x, z, 40, -140, 225, -75) / 55 + 0.18 * n,
    1 - P.distUsecka(x, z, 30, 170, 235, 125) / 60 + 0.18 * n,
    1 - P.distUsecka(x, z, 0, 240, 225, 285) / 52 + 0.22 * n);
  return t;
}

export default {
  meno: 'Slaný Brod', podnadpis: 'Opustená osada stroskotancov', biom: 'palmovy', R: 270, ext: 560, H: 30, seed: 4501,
  farby: FARBY,

  vyska(x, z, P) {
    const n = P.fbm(x * 0.008, z * 0.008, 4501);                       // 3x noise
    const t = vyskaZaklad(x, z, P, n);
    let h = P.profil(t, 5.5, 0.6);
    if (h < -22) return h;
    if (t > -0.05) {
      const m = P.smooth(0, 0.16, t);
      // zapadny hreben s utesmi
      const dh = P.distUsecka(x, z, -205, -210, -205, 190);
      if (dh < 115) h += 27 * P.smooth(115, 20, dh) * P.smooth(0, 0.09, t) * (0.75 + 0.35 * P.ridge(x * 0.018, z * 0.018, 12));
      // mensie kopce vo vnutrozemi a strazny kopec na severe
      h += 7 * P.smooth(70, 0, Math.hypot(x + 70, z + 175)) * m + 6 * P.smooth(80, 0, Math.hypot(x + 75, z - 180)) * m;
      h += 9 * P.smooth(52, 8, Math.hypot(x - VATRA[0], z - VATRA[1])) * m;
      h += P.noise(x * 0.04, z * 0.04, 4511) * 1.4 * m;
      // namestie a zahony na rovine
      const dn = Math.hypot(x - NAM[0], z - NAM[1]);
      if (dn < 66) h = P.lerp(h, 3.2, P.smooth(66, 44, dn));
      const dp = Math.hypot(x - POLE[0], z - POLE[1]);
      if (dp < 40) h = P.lerp(h, 4.2 + n, P.smooth(40, 22, dp));
      // roklina cez hreben na zapadnu plaz
      const dg = P.distUsecka(x, z, -315, 92, -110, 48), dc = Math.hypot(x - ZATOKA[0], z - ZATOKA[1]);
      const w = Math.max(P.smooth(30, 9, dg), P.smooth(52, 30, dc));
      if (w > 0) {
        const dno = x < -266 ? 1 + (x + 266) * 0.09 : 1 + 3.6 * P.smooth(-246, -115, x);
        if (h > dno) h = P.lerp(h, dno, w);
      }
    }
    // laguna s vjazdom na vychod
    const dl = P.elipsa(x - LAG[0], z - LAG[1], 105, 125) - 0.1 * n * P.smooth(40, 120, x);
    let g = dl < 1 ? -2.8 + 2 * dl * dl : -0.8 + (dl - 1) * 9 + 60 * Math.max(0, dl - 1.55) ** 2;
    const dv = P.distUsecka(x, z, LAG[0], LAG[1] + 5, 400, 40) - 24;
    g = Math.min(g, dv < 0 ? -3.4 : -3.4 + dv * 0.32 + Math.max(0, dv - 35) * 0.6);
    return Math.min(h, g);
  },

  farba(x, z, h, f, P) {
    farbaZapad(f, P.smooth(-195, -235, x));                            // zapadna strana = cierny sopecny piesok
  },

  vegetacia: {
    zony: {
      plaz: { palma: 0.28, trava: 4, kamienky: 0.4, ker: 0.05, aloe: 0.05 },
      luka: { trava: 30, kvet: 0.9, ker: 0.25, bobule: 0.15, hibiskus: 0.15, ibistek: 0.1, palma: 0.1, kamienky: 0.2 },
      les: { strom: 0.42, palma: 0.16, ker: 0.35, papradie: 0.65, huba: 0.25, monstera: 0.3, spiral: 0.15, svetlonos: 0.08, bobule: 0.12, balvan: 0.1, trava: 12 },
      hreben: { balvan: 0.35, kamienky: 0.6, trava: 14, aloe: 0.25, ker: 0.2, kvet: 0.2 },
      pole: { bobule: 0.9, kvet: 1.6, ibistek: 0.45, aloe: 0.3, trava: 20 },
      roklina: { papradie: 1.4, monstera: 0.6, spiral: 0.45, svetlonos: 0.35, huba: 0.35, palma: 0.2, balvan: 0.08, trava: 6 },
    },
    zona(x, z, h, P) {
      if (h < 0.5) return null;
      if (Math.hypot(x - NAM[0], z - NAM[1]) < 43) return Math.hypot(x - NAM[0], z - NAM[1]) < 15 ? null : (P.noise(x * 0.09, z * 0.09, 3) > 0.25 ? 'luka' : null);
      for (const d of DOMY) if (Math.hypot(x - d.x, z - d.z) < 7) return null;
      if (x > -40 && x < 55 && z > -50 && z < 70 && h < 2.4) return null;                    // breh pri molach
      if (Math.hypot(x - UKRYT[0], z - UKRYT[1]) < 8 || Math.hypot(x - VATRA[0], z - VATRA[1]) < 9) return null;
      if (Math.abs(x - POLE[0]) < 22 && Math.abs(z - POLE[1]) < 16) return 'pole';
      if (h < 1.8) return 'plaz';
      if (P.distUsecka(x, z, -250, 83, -125, 52) < 22) return 'roklina';
      const n = P.noise(x * 0.018, z * 0.018, 61);
      if (h > 19 + n * 6) return 'hreben';
      return n > -0.02 ? 'les' : 'luka';
    },
  },

  predmety: {
    nahodne: ['palica', 'kamen', 'kokos', 'palica', 'list'], pocet: 130,
    pevne: [['utrzok_mapy', UKRYT[0] + 2.2, UKRYT[1] + 2.4], ['delova_gula', UKRYT[0] - 2.5, UKRYT[1] + 2], ['delova_gula', UKRYT[0] - 3.1, UKRYT[1] + 2.5],
      ['drevo', -72, 8], ['drevo', -73, 9.5], ['vlakno', -32, -27], ['vlakno', -35, 47], ['kokos', -68, -4]],
  },
  podlahy: [...MOLA.map(([ax, az, bx, bz, s]) => usek(ax, az, bx, bz, s, DY)), ...CHATY.map(podlahaChaty), ...DOMY.map(podlahaChaty)],
  teleport: [-40, 10],
  pamiatkyNahlad: [[-80, 5, 44, 'námestie'], [20, 10, 36, 'mólo + chatrče'], [UKRYT[0], UKRYT[1], 8, 'úkryt'], [VATRA[0], VATRA[1], 8, 'vatra'], [POLE[0], POLE[1], 20, 'záhony']],

  pamiatky(P) {
    const S = stavitel(P, 4501), m = S.m;
    for (const [ax, az, bx, bz, s] of MOLA) S.molo(ax, az, bx, bz, s, DY);
    for (const c of CHATY) S.chata(c);
    for (const c of DOMY) S.chata(c);
    // vybavenie na molach
    S.sud(-2, 11, DY); S.debna(24, 9.1, DY, 0.5); S.sud(15.4, -30, DY); S.debna(16.6, 46, DY, 0.55); S.lampa(3, DY + 1.5, 11.25);
    S.tyc(m.drevo, 3, DY - 1, 11.25, 3, DY + 1.35, 11.25, 0.08);
    // cluny v lagune a na brehu
    S.clun(4, -44, 0.35, { naklon: 0.3 });
    S.clun(-2, 64, -0.5, { naklon: -0.25, farba: m.cervena });
    S.clun(-5, -20, 1.9, { hore: true, farba: m.drevo });
    S.clun(25, 18, 1.55, { y: -0.25, naklon: 0.06, farba: m.biela });
    S.clun(21, -8, 0.1, { y: -0.3, naklon: 0.1 });
    S.veslo(-3, 1.2, -42, -1, 0.2, -39);
    // siete a susiaky na brehu
    S.siet(-31, -28, 1.35, 6); S.siet(-35, -42, 0.9, 5); S.siet(-33, 46, 1.8, 6.5);
    S.susiak(-36, 27, 1.5, 4); S.susiak(-43, 36, 0.8);
    for (const [x, z] of [[-27, -10], [-28.5, -8.6], [-26.6, -7.8], [-27, 27], [-52, 12]]) S.sud(x, z);
    for (const [x, z] of [[-28, -12.5], [-29.5, 28.5], [-66, -6]]) S.debna(x, z);
    // namestie: ohnisko, studna, vlajka, stoly
    S.ohnisko(-80, 5);
    const sx = -66, sz = 18, sy = P.vyska(sx, sz);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; for (let k = 0; k < 2; k++) S.balvan(sx + Math.cos(a + k * 0.26) * 1.2, sz + Math.sin(a + k * 0.26) * 1.2, 0.34, { y: sy + 0.2 + k * 0.36, vyska: 0.65, kolizia: false }); }
    S.kruh(sx, sz, 1.4);
    for (const s of [-1, 1]) S.tyc(m.drevoT, sx + s * 1.3, sy - 0.2, sz, sx + s * 1.3, sy + 2.4, sz, 0.1);
    S.tyc(m.drevo, sx - 1.5, sy + 2.3, sz, sx + 1.5, sy + 2.3, sz, 0.08);
    S.tyc(m.lano, sx, sy + 2.3, sz, sx, sy + 1.3, sz, 0.02, 3);
    S.sud(sx, sz, sy + 0.9);
    S.doska(m.drevo, -91, 4.0, 5, 1.1, 0.1, 3.4);
    for (const z of [3.7, 6.3]) S.doska(m.drevoT, -91, 3.6, z, 0.9, 0.8, 0.12);
    for (const x of [-92.1, -89.9]) S.tyc(m.drevoT, x, 3.55, 3.4, x, 3.55, 6.6, 0.16, 6);
    S.kruh(-91, 5, 0.9);
    S.zastava(-70, -10, 7, m.plachta);
    // tabula s menami na dome rady a mapa suostrovia vo vnutri
    S.mapaNaStene(-114.6, 4.9, 5, Math.PI / 2, 2.6, 1.5);
    S.truhlica(-113.6, 2.6, Math.PI / 2, 3.4);
    // zahony: plot a strasiak z vesiel
    const [px, pz] = POLE;
    S.plot([[px - 23, pz - 17], [px + 23, pz - 17], [px + 23, pz + 17], [px + 4, pz + 17]], 0.22);
    S.plot([[px - 4, pz + 17], [px - 23, pz + 17], [px - 23, pz - 17]], 0.3);
    const gp = P.vyska(px, pz);
    S.veslo(px, gp + 2.3, pz, px, gp + 0.1, pz);
    S.doska(m.drevo, px, gp + 1.6, pz, 1.5, 0.1, 0.1, 0.4);
    S.doska(m.cervena, px, gp + 1.25, pz, 0.8, 0.75, 0.1, 0.4);
    S.kus(m.slama, new P.THREE.ConeGeometry(0.55, 0.35, 8), px, gp + 2.45, pz);
    // skryty ukryt pred piratmi: skalny previs, truhlica, zasoby
    const [ux, uz] = UKRYT, uy = P.vyska(ux, uz);
    for (const [dx, dz, s, v] of [[-4.5, -3, 2.6, 1.5], [0, -4.6, 3, 1.4], [4.6, -3.2, 2.4, 1.6]]) S.balvan(ux + dx, uz + dz, s, { vyska: v });
    S.balvan(ux, uz - 2.6, 3.4, { y: uy + 5.1, vyska: 0.32, kolizia: false, mat: m.skalaT });
    S.truhlica(ux, uz - 0.8, 0, uy);
    S.sud(ux + 1.7, uz - 0.6); S.sud(ux + 2.4, uz + 0.3, undefined, true); S.debna(ux - 1.8, uz - 0.8); S.lampa(ux - 1.8, uy + 0.95, uz - 0.8);
    S.ohnisko(ux - 0.5, uz + 5, false);
    S.clun(-276, 97, 0.9, { naklon: 0.4, diera: true, farba: m.drevo });
    S.stlpy(-300, 128, 16, 9, 9); S.stlpy(-297, 50, 12, 7, 7);
    S.mohyla(-112, 50); S.mohyla(-160, 66); S.mohyla(-215, 78, 5);
    // straznu vatra na severnom ramene
    const [vx, vz] = VATRA, vy = P.vyska(vx, vz);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const o = (i % 2) * Math.PI / 2, ox = Math.cos(o) * s * 0.8, oz = Math.sin(o) * s * 0.8, dx = -Math.sin(o) * 1.3, dz = Math.cos(o) * 1.3;
      S.tyc(i > 3 ? m.uhlie : m.drevoT, vx + ox - dx, vy + 0.15 + i * 0.34, vz + oz - dz, vx + ox + dx, vy + 0.15 + i * 0.34, vz + oz + dz, 0.17, 6);
    }
    S.kruh(vx, vz, 1.7);
    S.zastava(vx - 4, vz + 2, 8, m.cervena);
    S.debna(vx + 3.2, vz + 1); S.sud(vx + 3, vz - 1.2);
    for (let i = 0; i < 5; i++) S.hrob(106 + i * 3.2, -268 + i * 1.1, 0.25 * i, i === 2);
    // veterne palmy
    S.haj(150, -312, 40, 9, 0.15); S.haj(180, 135, 40, 10, 0.2); S.haj(160, 265, 45, 12, 0.25); S.haj(190, -85, 28, 6, 0.1);
    S.haj(-235, -150, 40, 8, 0.1, 0.75); S.haj(-232, 160, 40, 8, 0.2, 0.75);
    for (const [x, z] of [[-30, -52], [-24, -62], [-33, 70], [-22, 80], [-48, 60], [-118, -24], [-125, 22]]) S.palmaOhnuta(x, z, 6.5);
    // vraky vyplavene na juznej kose
    S.clun(80, 292, 1.2, { d: 6, s: 2, naklon: 0.5, diera: true, farba: m.drevo });
    S.clun(60, 218, 2.6, { naklon: 0.3, diera: true });
    // skaly pri brehoch
    for (const [x, z, s] of [[235, -82, 3.4], [242, -66, 2.2], [246, 118, 3], [238, 135, 1.8], [228, 296, 2.6], [200, -336, 3.2], [-282, -60, 4], [-290, -20, 2.6], [-268, -140, 3]]) S.balvan(x, z, s, { vyska: 1.5 });
    return S.hotovo();
  },
};
