// Biela skala (pasmo 4, sever) - okruhla stolova hora vybielena vtakmi, okolo siroke biele plaze. API: src/ostrovy/index.js
// Na vrchol vedie skalna cesta tocena okolo hory (zacina na juhu). Navrchu je Kruh vetra: stojace kamene a zvonkohra
// zberacov, ktora pred burkou zvoni. Objavy: Kruh vetra s modrou runou a vrak na juhovychodnej plazi.
import { breh, farbyTerenu, FARBY, stavitel, ZONY, strmy, jeTrava } from './p4s_spolocne.js';

const HORA = [0, -18], VYSKA = 44;
const START = 2.0, DLZKA = 5.4;                       // uhol (rad, +z = juh), kde cesta zacina, a kolko obide
const IHLY = [[-198, -64, 10, 25], [180, -118, 14, 41], [162, 128, 6, 14], [-122, -178, 8, 21], [64, -190, 11, 31], [-190, 96, 5, 11]];
const uholCesty = (x, z) => { let u = Math.atan2(z - HORA[1], x - HORA[0]) - START; u -= Math.PI * 2 * Math.floor(u / (Math.PI * 2)); return u / DLZKA; };
const brehZ = (x, P) => { for (let z = 200; z > 40; z -= 1) if (OSTROV.vyska(x, z, P) > 0.9) return z; return 110; };

const OSTROV = {
  meno: 'Biela skala', podnadpis: 'Vtáčie útesy', biom: 'skalnaty', R: 155, ext: 320, H: 40, seed: 4704,
  farby: FARBY,
  farba(x, z, h, f, P) {
    farbyTerenu(x, z, h, f, P, () => (z < -100 && x < 0 ? 0.8 : 0));
    // vybielene steny hory: biele zateky na skale
    if (h > 14 && !jeTrava(f.trava)) {
      const k = P.smooth(14, 34, h) * P.smooth(-0.15, 0.25, P.noise(x * 0.16, z * 0.16, 8) + P.noise(x * 0.05, z * 0.05, 9));
      f.trava.r += (0.78 - f.trava.r) * k; f.trava.g += (0.77 - f.trava.g) * k; f.trava.b += (0.7 - f.trava.b) * k;
    }
  },

  vyska(x, z, P) {
    const n = P.fbm(x * 0.012, z * 0.012, 4704);                       // 3x noise
    const t = 1 - P.elipsa(x, z - 4, 164, 150, 0.2) + 0.17 * n;
    if (t < -0.35) return breh(t, 0, 0, P);
    const det = P.noise(x * 0.04, z * 0.04, 4714);
    let h = breh(t, 5.5 + 3 * det + 2 * n, 0, P);
    const d = Math.hypot(x - HORA[0], z - HORA[1]) + 4.5 * det;
    if (d < 100) {
      if (d < 66) h = P.lerp(h, VYSKA + 1.6 * n + P.smooth(30, 5, d) * 1.5, P.smooth(65, 55, d));
      const u = uholCesty(x, z);                                       // cesta: pas medzi 62 a 80 m od stredu, stupa dookola
      if (u <= 1 && d > 48) h = P.lerp(h, Math.max(h, 4.5 + (VYSKA - 4.5) * u), P.smooth(90, 80, d) * P.smooth(48, 59, d));
    }
    return h;
  },

  vegetacia: {
    zony: { plaz: ZONY.plaz, haj: ZONY.haj, les: ZONY.les, luka: ZONY.luka, vrch: ZONY.planina, kroviny: ZONY.kroviny, skaly: ZONY.skaly },
    zona(x, z, h, P) {
      if (h < 0.4) return null;
      const d = P.dist(x, z, ...HORA);
      if (d < 16) return null;                                         // kruh vetra
      if (d > 66 && d < 77 && uholCesty(x, z) <= 1) return null;       // cesta
      if (h < 1.9) return 'plaz';
      if (strmy(OSTROV, x, z, h, P)) return 'skaly';
      const n = P.noise(x * 0.025, z * 0.025, 50);
      if (h > 36) return n > 0.2 ? 'kroviny' : 'vrch';
      if (d > 112) return n < -0.1 ? 'luka' : 'haj';
      return n > 0.05 ? 'les' : n < -0.22 ? 'luka' : 'kroviny';
    },
  },

  predmety: { nahodne: ['musla', 'palica', 'kamen', 'palica', 'kokos', 'kamen', 'pierko'], pocet: 90,
    pevne: [['stary_kompas', 3, -14], ['pierko', -8, -24], ['pierko', 9, -22], ['pierko', -4, -10]] },
  mosty: [],
  teleport: [-30, 108],
  pamiatkyNahlad: [[HORA[0], HORA[1], 13, 'kruh vetra'], [-32, 52, 8, 'začiatok cesty']],

  pamiatky(P) {
    const S = stavitel(P, 4704), r = S.r, T = P.THREE, [hx, hz] = HORA;
    // ===== Kruh vetra: stojace kamene, uprostred rám so zvonkohrou z musli a medi =====
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.283 + 0.2, x = hx + Math.cos(a) * 12, z = hz + Math.sin(a) * 12, y = P.vyska(x, z), v = 3.4 + r() * 2.2;
      S.kus(i % 2 ? 0x8d97a6 : 0x717c8d, new T.CylinderGeometry(0.4, 0.8, v, 5), x, y + v / 2 - 0.3, z, (r() - 0.5) * 0.14, r() * 3, (r() - 0.5) * 0.14);
      S.kolizie.push([x, z, 0.85]);
    }
    const y = P.vyska(hx, hz);
    for (const u of [-3, 3]) { S.tyc(0x7a5a38, [hx + u * 1.2, y - 0.4, hz - 1.6], [hx + u, y + 4.6, hz], 0.18, 6); S.tyc(0x7a5a38, [hx + u * 1.2, y - 0.4, hz + 1.6], [hx + u, y + 4.6, hz], 0.18, 6); S.kolizie.push([hx + u * 1.15, hz, 0.9]); }
    S.tyc(0x8a6338, [hx - 3.8, y + 4.35, hz], [hx + 3.8, y + 4.35, hz], 0.17, 7);
    for (let i = 0; i < 13; i++) {
      const x = hx - 2.7 + i * 0.45, l = 0.9 + (i % 5) * 0.22;
      S.tyc(0xd9c08a, [x, y + 4.3, hz], [x, y + 4.3 - l, hz], 0.015, 3);
      S.kus(i % 3 === 0 ? 0xd9a93a : i % 3 === 1 ? 0xf2e2d2 : 0xe8b6a0, i % 3 ? new T.ConeGeometry(0.17, 0.4, 7, 1, true) : new T.CylinderGeometry(0.07, 0.07, 0.8, 7), x, y + 4.1 - l, hz);
    }
    S.kos(hx - 7, hz + 5); S.kos(hx + 7.5, hz - 3); S.muzik(hx - 20, hz - 14, 7, 1.2);
    // vlajocky na lanach medzi dvomi stazňami
    for (const u of [-24, 24]) S.tyc(0x5a3e24, [hx + u, P.vyska(hx + u, hz + 8) - 0.4, hz + 8], [hx + u * 0.9, y + 6, hz + 8], 0.15, 6);
    for (let i = 0; i < 40; i++) {
      const t = i / 39, x = hx - 21.6 + 43.2 * t, yy = y + 6 - Math.sin(t * Math.PI) * 1.6;
      S.kocka([0xd8523a, 0xf0c33a, 0x3aa9c4, 0xf2ece0][i % 4], x, yy - 0.35, hz + 8 + Math.sin(i) * 0.15, 0.5, 0.62, 0.03, Math.sin(i * 2) * 0.4);
    }

    // ===== mohyly pozdlz tocenej cesty =====
    for (let i = 0; i <= 8; i++) {
      const u = i / 8, a = START + DLZKA * u, x = hx + Math.cos(a) * 80, z = hz + Math.sin(a) * 80;
      S.muzik(x, z, 4, 0.9);
    }

    // ===== vrak a tabor na juhovychodnej plazi =====
    S.vrak(64, brehZ(64, P) - 3, -0.4, 1.2);
    S.ohnisko(48, brehZ(48, P) - 13); S.truhla(44, brehZ(44, P) - 14, 0.3);

    // ===== vtaky =====
    for (const [x, z, pol, v] of IHLY) { S.stlp(x, z, pol, v); S.kolonia(x, z, pol * 0.4, 6); }
    for (let i = 0; i < 90; i++) {                                    // piliere pod tocenou cestou
      const a = i / 90 * 6.283;
      S.pilier(hx + Math.cos(a) * 102, hz + Math.sin(a) * 102, hx + Math.cos(a) * 66, hz + Math.sin(a) * 66, 19, 11);
    }
    S.rimsy(hx, hz, -3.14, 3.14, 108, 70, 12, 40);
    S.kolonia(hx + 30, hz - 24, 11, 40); S.kolonia(hx - 34, hz - 18, 11, 34); S.kolonia(hx + 8, hz - 40, 9, 24); S.kolonia(hx + 26, hz + 28, 8, 18);
    for (let i = 0, k = 0; i < 300 && k < 36; i++) {
      const a = r() * 6.283, d = 92 + r() * 55, x = Math.cos(a) * d, z = Math.sin(a) * d, h = P.vyska(x, z);
      if (h < 1.2 || Math.abs(P.vyska(x + 2, z) - h) > 1.2 || P.dist(x, z, 52, 118) < 16) continue;
      S.palma(x, z, 0.5 + (r() - 0.5) * 0.4, 0.75 + r() * 0.55); k++;
    }
    S.kridle([[hx, 64, hz, 60, 60], [hx, 82, hz, 110, 28], [180, 56, -118, 28, 18], [60, 20, 140, 50, 12]]);

    // modra runa v strede kruhu (svieti - bloom)
    const v = S.hotovo();
    const runa = new T.Mesh(new T.TorusGeometry(2.2, 0.09, 5, 40).rotateX(Math.PI / 2), P.mat(0x7fe8ff, { emissive: 0x2fbfe8, emissiveIntensity: 1.8 }));
    runa.position.set(hx, y + 0.12, hz);
    const runa2 = new T.Mesh(new T.TorusGeometry(1.1, 0.07, 5, 3).rotateX(Math.PI / 2), runa.material);
    runa2.position.copy(runa.position);
    v.objekty.push(runa, runa2);
    return v;
  },
};
export default OSTROV;
