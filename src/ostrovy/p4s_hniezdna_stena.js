// Hniezdna stena (pasmo 4, sever) - najvacsi z Vtacich utesov. API: src/ostrovy/index.js
// Na severe 60 m vysoka stena plna vtakov, navrchu veterna planina, ktora na juh klesa do hajov a skrytej Ciernej zatoky
// (cierny piesok, tabor). Zo severu sa do ostrova zarezava roklina Prasklina s morskym fjordom; preklenuje ju lanovy most.
// Objavy: pozorovatelna zberacov vajec na vrchu steny a tabor s vrakom v Ciernej zatoke.
import { breh, plocha, farbyTerenu, FARBY, stavitel, ZONY, riedke, strmy } from './p4s_spolocne.js';

const PRASKLINA = [-70, -320, 0, 40];                 // os rokliny (zo severu na juh)
const ZATOKA = [70, 255];                             // stred vykroja Ciernej zatoky
const VEZ = [112, -178];                              // pozorovatelna
const MOST = [-70, -164, -12, -176, 1.3, 2.2];
const IHLY = [[-270, -285, 14, 38], [-215, -330, 8, 21], [60, -335, 11, 30], [180, -318, 17, 47], [232, -352, 7, 17], [325, -248, 11, 28], [-372, -190, 9, 22], [-120, -352, 6, 13], [400, -70, 8, 19]];

// bod na plazi zatoky: od mora na sever po prvu such u zem
const brehZ = (o, x, P) => { for (let z = 250; z > 40; z -= 1) if (o.vyska(x, z, P) > 1.0) return z; return 120; };

const OSTROV = {
  meno: 'Hniezdna stena', podnadpis: 'Vtáčie útesy', biom: 'skalnaty', R: 340, ext: 640, H: 55, seed: 4701,
  farby: FARBY,
  farba(x, z, h, f, P) { farbyTerenu(x, z, h, f, P, () => P.smooth(190, 130, Math.hypot(x - ZATOKA[0], z - 140)) || (z < -120 ? 0.8 : 0)); },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.0065, z * 0.0065, 4701);                    // 3x noise
    let t = 1 - P.elipsa(x, z, 395, 268, -0.1) + 0.2 * n;
    const dz = P.elipsa(x - ZATOKA[0], z - ZATOKA[1], 108, 125, 0);    // Cierna zatoka na juhu
    if (dz < 1.5) t -= 0.55 * (1 - P.smooth(0.55, 1.5, dz));
    if (t < -0.35) return breh(t, 0, 1, P);
    const det = P.noise(x * 0.019, z * 0.019, 4705);
    const sever = P.smooth(150, -170, z + 40 * n);
    const top = 12 + 47 * sever + 6 * det + 5 * P.ridge(x * 0.011, z * 0.013, 4709) * (1 - sever * 0.6);
    const cl = P.smooth(75, -65, z + 55 * n);
    let h = breh(t, top, cl, P);
    if (t > 0) {
      h = plocha(h, x, z, VEZ[0], VEZ[1], 13, 59, P, 16);
      const dp = P.distUsecka(x + 9 * det, z, ...PRASKLINA);           // roklina: dno stupa zo zatopeneho fjordu na planinu
      if (dp < 25) h = P.lerp(h, Math.min(h, -4 + 46 * P.smooth(-185, 40, z)), P.smooth(24, 13, dp));
    }
    return h;
  },

  vegetacia: {
    zony: riedke({ plaz: ZONY.plaz, haj: ZONY.haj, les: ZONY.les, luka: ZONY.luka, planina: ZONY.planina, kroviny: ZONY.kroviny, skaly: ZONY.skaly }, 0.6),
    zona(x, z, h, P) {
      if (h < 0.4) return null;
      if (P.dist(x, z, VEZ[0], VEZ[1]) < 11) return null;
      if (P.dist(x, z, 70, 128) < 11 && h < 5) return null;           // tabor v zatoke
      if (h < 2) return 'plaz';
      if (strmy(OSTROV, x, z, h, P)) return 'skaly';
      const n = P.noise(x * 0.016, z * 0.016, 47);
      if (h > 40) return n > 0.28 ? 'kroviny' : 'planina';
      if (h < 12) return n < -0.22 ? 'luka' : 'haj';
      return n > 0.1 ? 'les' : n < -0.2 ? 'kroviny' : 'luka';
    },
  },

  predmety: {
    nahodne: ['kamen', 'palica', 'kamen', 'palica', 'kokos', 'pierko'], pocet: 170,
    pevne: [['pierko', 108, -165], ['pierko', 118, -190], ['pierko', -160, -150], ['pierko', -150, -158], ['pierko', 205, -128], ['pierko', 62, -205]],
  },
  mosty: [MOST],
  teleport: [70, 125],
  pamiatkyNahlad: [[VEZ[0], VEZ[1], 11, 'pozorovateľňa'], [70, 128, 11, 'tábor v zátoke'], [-41, -170, 29, 'lanový most']],

  pamiatky(P) {
    const S = stavitel(P, 4701), r = S.r;
    const [vx, vz] = VEZ, y = P.vyska(vx, vz);
    // ===== pozorovatelna: rozpadnuta kruhova bašta z kamena + drevena plosina s dalekohladom =====
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2, x = vx + Math.cos(a) * 5, z = vz + Math.sin(a) * 5;
      if (a > 1.25 && a < 1.95) continue;                             // vchod z juhu
      const vys = 2 + Math.floor((Math.sin(a * 2 + 1) + 1) * 2 + r() * 1.5);
      for (let v = 0; v < vys; v++) S.kocka(v % 3 ? 0x8f99a8 : 0x778293, x, y + 0.2 + v * 0.5, z, 0.95, 0.52, 1.12, -a + (r() - 0.5) * 0.12);
      S.kolizie.push([x, z, 0.65]);
    }
    for (const [u, v] of [[-2, -2], [2, -2], [-2, 1], [2, 1]]) S.tyc(0x6e4e2c, [vx + u, y - 0.3, vz + v], [vx + u, y + 4.4, vz + v], 0.16, 6);
    for (let i = 0; i < 15; i++) S.kocka(i % 3 ? 0xa57c4a : 0x8a6338, vx - 2.4 + i * 0.34, y + 3.2, vz - 0.5, 0.3, 0.1, 3.8, (r() - 0.5) * 0.05);
    for (const [a, b] of [[[-2.4, -2.4], [2.4, -2.4]], [[-2.4, -2.4], [-2.4, 1.4]], [[2.4, -2.4], [2.4, 1.4]]]) S.tyc(0x8a6338, [vx + a[0], y + 4.2, vz + a[1]], [vx + b[0], y + 4.2, vz + b[1]], 0.07);
    // dalekohlad na trojnozke mieri na sever
    for (let i = 0; i < 3; i++) S.tyc(0x6e4e2c, [vx + Math.cos(i * 2.1) * 0.5, y + 3.25, vz - 1.6 + Math.sin(i * 2.1) * 0.5], [vx, y + 4.35, vz - 1.6], 0.04);
    S.tyc(0xd9a93a, [vx, y + 4.35, vz - 1.1], [vx, y + 4.7, vz - 2.9], 0.12, 9, 0.17);
    // stol s knihou pozorovani a lampas
    S.kocka(0x7a5a38, vx - 2.2, y + 0.75, vz + 0.3, 1.6, 0.12, 0.9, 0.3);
    S.tyc(0x5a3e24, [vx - 2.2, y, vz + 0.3], [vx - 2.2, y + 0.75, vz + 0.3], 0.12);
    S.kocka(0xefe6cc, vx - 2.3, y + 0.86, vz + 0.35, 0.55, 0.08, 0.4, 0.7);
    S.kos(vx + 2.6, vz + 1.4); S.kos(vx + 3.2, vz + 0.2); S.truhla(vx - 1.4, vz - 2.8, 0.4);
    S.kolizie.push([vx - 2.2, vz + 0.3, 0.7]);
    // stary stazen s vlajkou na uteku vetra
    S.tyc(0x5a3e24, [vx + 7, P.vyska(vx + 7, vz - 3) - 0.5, vz - 3], [vx + 7, P.vyska(vx + 7, vz - 3) + 9, vz - 3], 0.2, 7, 0.1);
    for (let i = 0; i < 5; i++) S.kocka(i % 2 ? 0xd8523a : 0xe8dcc0, vx + 7.35 + i * 0.6, P.vyska(vx + 7, vz - 3) + 8.4 - i * 0.07, vz - 3 - Math.sin(i) * 0.15, 0.62, 1 - i * 0.13, 0.05, Math.sin(i * 1.7) * 0.25);

    // ===== tabor v Ciernej zatoke: vrak, ohnisko, pristresok z plachty, truhla =====
    const bz = brehZ(OSTROV, 100, P);
    S.vrak(100, bz - 3, 0.5, 1.15);
    S.ohnisko(66, 128);
    const ty = P.vyska(58, 121);
    for (const u of [-2.2, 2.2]) { S.tyc(0x6e4e2c, [58 + u, ty - 0.3, 123], [58 + u, ty + 2.4, 123], 0.12); S.kolizie.push([58 + u, 123, 0.3]); }
    S.kocka(0xe6dcc0, 58, ty + 1.65, 121.2, 5, 0.08, 4.1, 0, -0.42);
    S.truhla(56, 120.5, 0.6); S.kos(60.5, 121);
    S.tyc(0x8a6338, [63, P.vyska(63, 131) + 0.25, 130], [64, P.vyska(64, 133) + 0.25, 133], 0.25, 7);

    // ===== most cez Prasklinu =====
    S.most(MOST);

    // ===== vtaci: skalne ihly, rimsy na stene, kolonie na planine, kridle =====
    for (const [x, z, pol, v] of IHLY) { S.stlp(x, z, pol, v); S.kolonia(x, z, pol * 0.4, 6); }
    S.obklad(0, 40, -3.3, 0.15, 520, 6.5);
    for (let z = -245; z <= -90; z += 7) for (const k of [-1, 1]) {   // steny Praskliny
      const os = -70 + 70 * (z + 320) / 360;
      if (Math.abs(z + 170) > 11) S.pilier(os, z, os + k * 40, z, 14);
    }
    S.rimsy(0, 40, -3.05, -0.1, 520, 80, 9, 48);
    S.kolonia(-165, -152, 13, 40); S.kolonia(208, -122, 14, 40); S.kolonia(58, -208, 10, 26); S.kolonia(-215, -105, 9, 18); S.kolonia(134, -196, 8, 16);
    for (const [x, z] of [[-140, -120], [175, -100], [30, -170], [-250, -60], [262, -70], [20, -90], [96, -140], [96, -112]]) S.muzik(x, z, 5 + Math.floor(r() * 3), 1.2);
    // veterne palmy na planine a pri zatoke
    for (let i = 0, n = 0; i < 400 && n < 55; i++) {
      const x = (r() - 0.5) * 620, z = -230 + r() * 400, h = P.vyska(x, z);
      if (h < 2 || P.dist(x, z, vx, vz) < 14 || P.dist(x, z, 62, 126) < 14 || Math.abs(P.vyska(x + 2, z) - h) > 1.4 || P.distUsecka(x, z, ...PRASKLINA) < 34) continue;
      S.palma(x, z, 0.5 + (r() - 0.5) * 0.4, 0.8 + r() * 0.6); n++;
    }
    S.kridle([[-190, 62, -255, 55, 40], [150, 70, -250, 60, 45], [-30, 46, -245, 40, 30], [30, 90, -180, 130, 24], [180, 55, -330, 35, 18], [80, 22, 190, 45, 10]]);
    return S.hotovo();
  },
};
export default OSTROV;
