// Veterna plan (pasmo 4, sever, vychodny okraj) - dlhy ostrov s vlniacou sa lukou na vysokej planine. API: src/ostrovy/index.js
// Na severe utesy, na juhu tyrkysova zatoka s ciernou plazou. Uprostred planiny stoja zvysky osady zberacov vajec;
// uzka roklina vedie z planiny do skrytej zatocky na severnom brehu.
// Objavy: opustena osada s veternym kohutom a skryta zatocka s clnom a truhlou.
import { breh, plocha, farbyTerenu, FARBY, stavitel, ZONY, strmy } from './p4s_spolocne.js';

const ZATOKA = [-45, 152];
const OSADA = [14, -14];
const ZLAB = [84, -30, 128, -176];                    // roklina do skrytej zatocky
const DOMY = [[-6, -22, 0.2, 4.2], [26, -30, -0.4, 3.6], [32, 2, 2.5, 3.8]];   // x, z, natocenie dveri, polomer
const IHLY = [[-282, -58, 12, 31], [-228, -142, 8, 20], [-62, -192, 14, 39], [30, -208, 6, 13], [232, -168, 11, 34], [292, -52, 9, 22], [262, 88, 6, 12], [-272, 74, 5, 9]];
const brehZ = (x, P) => { for (let z = 190; z > -20; z -= 1) if (OSTROV.vyska(x, z, P) > 0.9) return z; return 80; };

const OSTROV = {
  meno: 'Veterná pláň', podnadpis: 'Vtáčie útesy', biom: 'skalnaty', R: 215, ext: 400, H: 27, seed: 4705,
  farby: FARBY,
  farba(x, z, h, f, P) { farbyTerenu(x, z, h, f, P, () => P.smooth(150, 100, Math.hypot(x - ZATOKA[0], z - ZATOKA[1])) || (z < -90 ? 0.85 : 0)); },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.009, z * 0.009, 4705);                       // 3x noise
    let t = 1 - P.elipsa(x, z, 250, 148, -0.2) + 0.2 * n;
    const dz = P.elipsa(x - ZATOKA[0], z - ZATOKA[1], 95, 80, -0.2);
    if (dz < 1.55) t -= 0.55 * (1 - P.smooth(0.5, 1.55, dz));
    if (t < -0.35) return breh(t, 0, 1, P);
    const det = P.noise(x * 0.028, z * 0.028, 4715);
    const sever = P.smooth(105, -105, z + x * 0.2);
    const top = 8 + 17 * sever + 2.8 * det + 2 * n;
    let h = breh(t, top, P.smooth(35, -55, z + x * 0.15 + 45 * n), P);
    if (t > 0) {
      h = plocha(h, x, z, OSADA[0], OSADA[1], 30, 20.5, P, 22);
      const d = P.distUsecka(x + 7 * det, z, ...ZLAB);
      if (d < 26) h = P.lerp(h, Math.min(h, -3 + (z + 174) * 0.17), P.smooth(25, 9, d));
    }
    return h;
  },

  vegetacia: {
    zony: { plaz: ZONY.plaz, haj: ZONY.haj, les: ZONY.les, luka: ZONY.luka, planina: ZONY.planina, kroviny: ZONY.kroviny, skaly: ZONY.skaly },
    zona(x, z, h, P) {
      if (h < 0.4) return null;
      for (const [dx, dz, , r] of DOMY) if (P.dist(x, z, dx, dz) < r + 1.5) return null;
      if (P.dist(x, z, ...OSADA) < 8) return null;
      if (h < 1.9) return 'plaz';
      if (strmy(OSTROV, x, z, h, P)) return 'skaly';
      const n = P.noise(x * 0.019, z * 0.019, 51);
      if (P.distUsecka(x, z, ...ZLAB) < 26 && h < 17) return 'les';      // zavetrie v rokline
      if (h > 14) return n > 0.3 ? 'kroviny' : 'planina';
      if (h < 7) return n < -0.22 ? 'luka' : 'haj';
      return n > 0.12 ? 'les' : n < -0.2 ? 'kroviny' : 'luka';
    },
  },

  predmety: { nahodne: ['palica', 'kamen', 'palica', 'kamen', 'kokos', 'musla', 'pierko'], pocet: 130,
    pevne: [['nacrt', -5, -22], ['pierko', 24, -30], ['pierko', 30, 3], ['delova_gula', 4, 4], ['zlata_minca', 119, -130], ['zlata_minca', 121, -129]] },
  mosty: [],
  teleport: [-40, 74],
  pamiatkyNahlad: [[OSADA[0], OSADA[1], 28, 'osada zberačov'], [122, -135, 10, 'skrytá zátočka']],

  pamiatky(P) {
    const S = stavitel(P, 4705), r = S.r, T = P.THREE;
    // ===== osada: tri rozpadnute kruhove chatrce (kamenny podklad, tramy, kus slamenej strechy) =====
    DOMY.forEach(([x, z, dvere, pol], k) => {
      const y = P.vyska(x, z), n = Math.round(pol * 7);
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283;
        if (Math.abs(Math.atan2(Math.sin(a - dvere), Math.cos(a - dvere))) < 0.42) continue;
        const vys = 1 + Math.floor(r() * 2 + (k === 0 ? 1.4 : 0.4));
        for (let v = 0; v < vys; v++) S.kocka((i + v) % 3 ? 0x8f99a8 : 0x737e90, x + Math.cos(a) * pol, y + 0.22 + v * 0.46, z + Math.sin(a) * pol, 0.75, 0.48, 0.95, -a + (r() - 0.5) * 0.15);
        S.kolizie.push([x + Math.cos(a) * pol, z + Math.sin(a) * pol, 0.55]);
      }
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * 6.283 + 0.5;
        if (k > 0 && i % 3 === 1) continue;
        S.tyc(0x6e4e2c, [x + Math.cos(a) * pol * 1.05, y + 1.1, z + Math.sin(a) * pol * 1.05], [x, y + 4.1 - k * 0.2, z], 0.1, 5);
        if (k === 0 ? i < 5 : i < 2) for (let j = 0; j < 9; j++) {
          const u = a + (j / 9) * 0.9;
          S.tyc(j % 2 ? 0xb39a52 : 0x927f40, [x + Math.cos(u) * pol * 1.18, y + 1.15 + r() * 0.25, z + Math.sin(u) * pol * 1.18], [x, y + 4.05, z], 0.09, 3);
        }
      }
    });
    S.kocka(0xd8c89a, -6, P.vyska(-6, -22) + 0.15, -22, 2.4, 0.2, 1.2, 0.4);        // lozko
    S.kos(-4, -24); S.kos(24, -31); S.kos(25.4, -29); S.kos(34, 3); S.truhla(-8, -24, 0.9);
    S.ohnisko(12, -12);
    for (const u of [-2.3, 2.3]) { const y = P.vyska(12 + u, -8.5); S.tyc(0x6e4e2c, [12 + u, y - 0.3, -8.5], [12 + u, y + 0.6, -8.5], 0.3, 8); }
    // susiak sieti a lan
    for (let k = 0; k < 3; k++) {
      const x = 2 + k * 3.2, z = 16 + k * 0.4, y = P.vyska(x, z);
      S.tyc(0x6e4e2c, [x, y - 0.3, z], [x, y + 2.4, z], 0.11); S.kolizie.push([x, z, 0.35]);
      if (k < 2) for (let v = 0; v < 4; v++) S.tyc(0xcdb27c, [x, y + 2.3 - v * 0.45, z], [x + 3.2, P.vyska(x + 3.2, z + 0.4) + 2.1 - v * 0.45, z + 0.4], 0.02, 3);
      if (k < 2) for (let v = 1; v < 8; v++) S.tyc(0xcdb27c, [x + v * 0.4, y + 2.25, z + v * 0.05], [x + v * 0.4, y + 0.85, z + v * 0.05], 0.015, 3);
    }
    // veterny kohut: vysoky stazen s drevenym vtakom a farebnymi stuhami
    const ky = P.vyska(6, -30);
    S.tyc(0x5a3e24, [6, ky - 0.5, -30], [6, ky + 10, -30], 0.24, 8, 0.12);
    S.tyc(0x8a6338, [4.3, ky + 9.2, -30], [7.7, ky + 9.2, -30], 0.07);
    S.vtak(6, ky + 9.95, -30, 2.0, 2.4);
    for (const [u, f] of [[4.4, 0xd8523a], [7.6, 0x3aa9c4]]) for (let i = 0; i < 6; i++) S.kocka(f, u + 0.55 * i + 0.3, ky + 9 - i * 0.14, -30 + Math.sin(i * 1.4) * 0.2, 0.58, 0.34 - i * 0.03, 0.04, Math.sin(i * 1.4) * 0.5, 0, -0.18);
    S.kolizie.push([6, -30, 0.45]);
    // stare kamenne muriky ako zavetrie pre zahonky
    for (const [ax, az, bx, bz] of [[-24, -2, -14, 14], [40, -18, 46, -2], [-20, -38, -2, -44]]) {
      const l = Math.hypot(bx - ax, bz - az), uh = Math.atan2(-(bz - az), bx - ax);
      for (let s = 0; s < l; s += 0.85) { const x = ax + (bx - ax) * s / l, z = az + (bz - az) * s / l, y = P.vyska(x, z); for (let v = 0; v < 1 + (r() < 0.7); v++) S.kamen(v ? 0x8d97a6 : 0x717c8d, x, y + 0.2 + v * 0.42, z, 0.48); S.kolizie.push([x, z, 0.5]); }
    }
    for (const [x, z] of [[-90, -50], [-165, -20], [150, -75], [190, -30], [60, 40], [-70, 20], [84, -46]]) S.muzik(x, z, 4 + Math.floor(r() * 4), 1.15);

    // ===== skryta zatocka na severe =====
    S.vrak(121, -139, 0.15, 0.75);
    S.truhla(118, -132, 2.8); S.ohnisko(113, -127);

    // ===== vtaky a veterne palmy =====
    for (const [x, z, pol, v] of IHLY) { S.stlp(x, z, pol, v); S.kolonia(x, z, pol * 0.4, 6); }
    S.obklad(0, 30, -3.1, -0.05, 340, 7);
    S.rimsy(0, 30, -3.0, -0.15, 340, 52, 6, 20);
    S.kolonia(-130, -58, 13, 36); S.kolonia(60, -96, 12, 34); S.kolonia(176, -62, 11, 24); S.kolonia(-40, -92, 9, 18);
    for (let i = 0, k = 0; i < 500 && k < 70; i++) {
      const x = (r() - 0.5) * 470, z = (r() - 0.5) * 300, h = P.vyska(x, z);
      if (h < 1.2 || Math.abs(P.vyska(x + 2, z) - h) > 1.3 || P.dist(x, z, ...OSADA) < 36 || P.dist(x, z, 118, -134) < 14) continue;
      S.palma(x, z, 0.35 + (r() - 0.5) * 0.35, 0.7 + r() * 0.65); k++;
    }
    S.kridle([[-60, 52, -140, 55, 34], [150, 48, -125, 50, 30], [14, 62, -14, 90, 22], [-50, 20, 130, 50, 12]]);
    return S.hotovo();
  },
};
export default OSTROV;
