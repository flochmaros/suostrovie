// Ohniva hora (pasmo 2): velka sopka s kraterom zeravej lavy, ryhy a hrebene na svahoch, tri siroke lavove polia
// (jedine miesto s obsidianom), cierne piesocne plaze a starsi zarastený vybezok na ZJZ (smerom k startu) - pristanie a tabor.
// Biom 'sopecny' musi zostat (podla neho sa spawnuju lavove jastery).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KOLIZIE as KOLIZIE_ZBROJNICE, PODLAHA as ZBROJNICA_Y } from '../obsah/zbrojnica.js';

const R = 185, SEED = 11190;
const CX = 25, CZ = -15;                 // stred kuzela (krater)
const RK = 30;                           // polomer krateru (okraj)
const KUZEL_R = 165, KUZEL_H = 128;      // kuzel: na KUZEL_R klesne na 0
// smer od ostrova k startu: svet (260,260) - (1850,-540) -> ZJZ
const UX = -0.893, UZ = 0.449, UHOL = Math.atan2(UZ, UX);
const PX = UX * 185, PZ = UZ * 185;      // stred zeleneho vybezku
// lavove prudy (od upatia kuzela k moru, na konci sa rozsiruju do vejara): [ax, az, bx, bz, sirka]
const PRUDY = [[55, -58, 150, -150, 40], [55, 45, 100, 175, 38], [-15, -75, -45, -195, 34], [80, 105, 165, 95, 22]];
// zatoky: [x, z, polomer, hlbka]
const ZATOKY = [[-92, 172, 55, 0.32], [60, -196, 45, 0.25], [-205, -40, 50, 0.22]];

// lavove prieduchy [x, z, vyska terasy]
export const PRIEDUCHY = [[44, 140, 7.8], [-68, -172, 6.7]];

// ---------- Kovacska dielna predkov: 4 kamenne terasy na JZ svahu pod kraterom (logika a lava: src/dielna.js) ----------
// Vlastne suradnice dielne: s = vzdialenost od stredu krateru dolu svahom, t = do boku (t > 0 vpravo, ked stojis pri
// dielni a pozeras hore je to nalavo). Rovnake cisla pouziva aj nastroje/blender/dielna.py (model) - menit na oboch miestach!
export const DIELNA = {
  cx: CX, cz: CZ, ux: UX, uz: UZ, HW: 20,                       // HW = polovica sirky terasy
  // terasy: [koniec (celo oporneho muru), vyska]; prva sa zacina na s = 84
  zaciatok: 84, terasy: [[99, 38], [113, 30], [127, 23], [143, 16]],
  schody: [15, 9, 15, 0], dlzkaSchodov: [11, 11, 11, 14], pata: 4.2,   // pata = vyska spodku vstupneho schodiska       // t stredu schodiska pod kazdym murom
};
// lokalne suradnice ostrova <-> suradnice dielne
export const doDielne = (x, z) => [(x - CX) * UX + (z - CZ) * UZ, (x - CX) * UZ - (z - CZ) * UX];     // [s, t]
export const zDielne = (t, s) => [CX + UX * s + UZ * t, CZ + UZ * s - UX * t];                          // [x, z]

// ---------- okolie dielne: spalenisko az k moru + lavova rieka od dielne do mora (stuhu lavy kresli src/dielna.js) ----------
// body rieky [t, s] v suradniciach dielne, s rastie; MOST = usek, kde lava tecie pod stuhnutou korou (da sa prejst)
export const RIEKA = [[-10, 143.6], [-14.5, 147], [-13.8, 153], [-9, 163], [-3, 176], [2, 190], [6, 204], [1, 220], [-5, 236], [-1, 252], [5, 266], [2, 280], [0, 297], [0.5, 307]];
export const MOST = [186, 193];
export const MORE_S = 295;                                       // tu sa lava dotkne mora
const MAJAK_TS = [-22, 160];                                     // majak 3 stoji pri dielni (teren okolo neho sa nemeni)
export function riekaT(s) {                                      // t stredu rieky vo vzdialenosti s
  let i = 1;
  while (i < RIEKA.length - 1 && s > RIEKA[i][1]) i++;
  const [ta, sa] = RIEKA[i - 1], [tb, sb] = RIEKA[i];
  return ta + (tb - ta) * Math.min(1, Math.max(0, (s - sa) / (sb - sa)));
}
const KORYTO_H = [[143, 8.4], [147, 7.4], [156, 5.1], [175, 3.5], [200, 2.5], [240, 1.55], [270, 1.0], [290, 0.45], [297, 0.15]];
function dnoRieky(s) {
  let i = 1;
  while (i < KORYTO_H.length - 1 && s > KORYTO_H[i][0]) i++;
  const [sa, a] = KORYTO_H[i - 1], [sb, b] = KORYTO_H[i];
  return a + (b - a) * Math.min(1, Math.max(0, (s - sa) / (sb - sa)));
}
// spalena zem 0..1: vejar od krateru cez terasy az k moru
export function spalene(s, t, P) {
  if (s < 35 || s > 320) return 0;
  const w = s < 150 ? P.lerp(46, 58, P.smooth(80, 150, s)) : P.lerp(58, 76, P.smooth(150, 240, s));
  const kraj = Math.abs(t) + P.noise(s * 0.07, t * 0.07, 3.3) * 14;
  return P.smooth(w + 9, w - 7, kraj) * P.smooth(35, 66, s);
}
function okolie(x, z, h, P) {
  const [s, t] = doDielne(x, z), at = Math.abs(t), D = DIELNA;
  // bocny svah nesmie trcat nad terasy (kamera by narazala do kopca)
  if (s > 84 && s < 150 && at > D.HW + 0.5 && at < D.HW + 30) {
    const T = [[84, 38], [92, 38], [106, 30], [120, 23], [135, 16], [150, 8]];
    let i = 1;
    while (i < T.length - 1 && s > T[i][0]) i++;
    const strop = P.lerp(T[i - 1][1], T[i][1], P.clamp((s - T[i - 1][0]) / (T[i][0] - T[i - 1][0]), 0, 1)) + 1 + Math.max(0, at - D.HW - 2) * 0.5;
    if (h > strop) h = P.lerp(h, strop, P.smooth(84, 93, s) * P.smooth(D.HW + 30, D.HW + 20, at));
  }
  if (s < 143 || s > 316 || at > 90) return h;
  const dm = Math.hypot(t - MAJAK_TS[0], s - MAJAK_TS[1]), mimoMajaka = P.smooth(9, 17, dm);
  const d = Math.abs(t - riekaT(s)), bed = dnoRieky(s);
  const schodisko = P.smooth(5.6, 4, at) * P.smooth(160, 156.5, s);        // vstupne schody musia sediet s modelom
  // udolie: kopce na vybezku sa znizia, aby lava tiekla dolu a dielnu bolo vidno z mora
  if (s < 297) {
    const strop = bed + Math.max(0, d - 3) * 0.13;
    if (h > strop) h = P.lerp(h, strop, P.smooth(144, 158, s) * mimoMajaka * (1 - schodisko));
  }
  // pod spodkom schodiska plynuly napoj na okolity teren
  if (s >= 157 && s < 163 && at < 5.6) h = P.lerp(h, P.lerp(D.pata, h, P.smooth(157, 163, s)), P.smooth(5.6, 4, at));
  // plytke koryto presne vo vyske dna (na moste je zaplnene)
  if (s < 297) {
    const most = P.smooth(MOST[0] - 3, MOST[0], s) * P.smooth(MOST[1] + 3, MOST[1], s);
    h = P.lerp(h, bed - 0.45 * (1 - most) + 0.15 * most, P.smooth(5.2, 2.2, d) * P.smooth(143.8, 146, s) * mimoMajaka);
  }
  // stuhnuty cierny lavovy jazyk do mora
  if (s > 286) {
    const sirka = 9 * Math.max(0, 1 - Math.max(0, s - 296) / 16) + P.noise(s * 0.3, t * 0.3, 8) * 2.5;
    const w = P.smooth(sirka, sirka * 0.45, d) * P.smooth(286, 294, s);
    if (w > 0) h = Math.max(h, P.lerp(h, 0.55 - Math.max(0, s - 297) * 0.07 + P.noise(x * 0.5, z * 0.5, 4) * 0.3, w));
  }
  return h;
}
// dymiace pukliny v spalenisku [t, s, uhol] (dym z nich puska src/dielna.js)
export const DYMY = [[24, 156, 1.9], [-34, 182, 0.7], [27, 205, 2.6], [-22, 226, 1.2], [20, 250, 0.4], [-28, 262, 2.2], [33, 140, 1.3], [-34, 128, 1.8]];

// upravi vysku h na terasy; mimo okolia dielne vrati h bez zmeny
function terasy(x, z, h, P) {
  const [s, t] = doDielne(x, z), at = Math.abs(t), D = DIELNA;
  if (s < 79 || s > 157 || at > D.HW + 9) return h;
  const T = D.terasy, n = T.length;
  let ciel = null;
  for (let i = 0; i < n; i++) if (s < T[i][0]) { ciel = T[i][1]; break; }
  // schodiska: rovna rampa od cela muru dolu
  for (let i = 0; i < n; i++) {
    const [celo, vys] = T[i], d = D.dlzkaSchodov[i];
    if (Math.abs(t - D.schody[i]) < 3 && s >= celo && s < celo + d) ciel = P.lerp(vys, i + 1 < n ? T[i + 1][1] : D.pata, (s - celo) / d);
  }
  if (ciel === null) return h;                                   // pod poslednym murom je povodny svah
  const w = (1 - P.smooth(D.HW + 1, D.HW + 9, at)) * P.smooth(79, D.zaciatok, s);
  return P.lerp(h, ciel, w);
}
// kolizie: oporne mury (so zabradlim hore), boky schodisk, vzadu stena s maskou, kotol, stoly, sochy...
function kolizieDielne(P) {
  const k = [], D = DIELNA;
  const bod = (t, s, r, yMax) => { const [x, z] = zDielne(t, s); k.push(yMax === undefined ? [x, z, r] : [x, z, r, { yMax }]); };
  D.terasy.forEach(([celo, vys], i) => {
    const ts = D.schody[i], d = D.dlzkaSchodov[i], dole = D.terasy[i + 1]?.[1] ?? 5;
    for (let t = -D.HW; t <= D.HW + 0.01; t += 1.25) if (Math.abs(t - ts) > 3.5) bod(t, celo - 0.5, 0.9, vys + 1.5);
    for (let u = 1.4; u < d - 1.6; u += 1.2) for (const str of [-3.25, 3.25]) bod(ts + str, celo + u, 0.45, vys + (dole - vys) * u / d + 1.5);
  });
  for (let t = -D.HW; t <= D.HW; t += 1.6) bod(t, 83.6, 1.1);                        // zadna stena
  for (let t = -4.6; t <= 4.6; t += 1.15) bod(t, 88.4, 0.8, 41);                     // nadrz s lavou
  for (const t of [-5, 5]) for (let s = 84.5; s < 88; s += 1.3) bod(t, s, 0.8, 41);
  for (const t of [-2.7, 2.7]) bod(t, 89.2, 0.8);                                    // piliere stavidla
  bod(4.6, 93, 0.35, 40);                                                            // paka
  for (const t of [-1.9, 1.9]) for (const s of [104.4, 107.6]) bod(t, s, 2, 33);    // kotol v lavovom prstenci
  for (const s of [109.8, 111]) bod(0, s, 0.55, 32);                                 // koryto na zelezo
  for (let t = -3.3; t <= 3.3; t += 1.3) bod(t, 120.5, 1.35, 25);                   // stol s formami
  bod(0, 134.5, 1.2, 18); bod(-2.6, 134.5, 0.8);                                     // kovadlina a stlp buchara
  for (const s of [133.7, 135.3]) bod(4.6, s, 0.75, 18);                             // vana s vodou
  for (const [t, s] of [[-4.4, 106], [-6.2, 106.6], [-8.2, 107.2]]) bod(t, s, 0.8, 31.5);      // bocny lavovy zlab
  for (let s = 107.8; s < 139; s += 1.3) bod(-10, s, 0.8, s < 112.6 ? 31.5 : s < 126.6 ? 24.5 : 17.5);
  bod(-10, 140, 1.8, 17.5);                                                          // jama na konci
  for (const t of [-16.5, 16.5]) bod(t, 87, 2.6);                                    // kominy
  for (const t of [-8.5, 8.5]) bod(t, 148.5, 3);                                     // sochy strazcov
  for (const [t, s] of [[-18.2, 95], [-18.2, 104], [18.2, 108], [-18.2, 117], [18.2, 121], [-18.2, 133], [18.2, 138], [-15, 139]]) bod(t, s, 1);   // stlpy
  for (const [t, s, r] of KOLIZIE_ZBROJNICE) bod(t, s, r, ZBROJNICA_Y + 3);       // zbrojnica a sklad (src/dielna_zbrojnica.js)
  return k;
}
const vzdPrieduch = (x, z) => Math.min(...PRIEDUCHY.map(([px, pz]) => Math.hypot(x - px, z - pz)));

// vyska kuzela bez krateru; za KUZEL_R strmo klesa pod more (aby hmax nevytvoril plytcinu)
function kuzel(rc) {
  const u = 1 - rc / KUZEL_R;
  return u > 0 ? KUZEL_H * Math.pow(u, 1.45) : u * 100;
}
const DNO = kuzel(RK) - 24;              // dno krateru (~72 m) - hladina lavy

// maska lavovych prudov 0..1 (cf = nizkofrekvencny sum -> prudy sa vlnia a rozlievaju)
function lava(x, z, P, cf) {
  const wx = x + cf * 26, wz = z - cf * 20;
  let m = 0;
  for (const [ax, az, bx, bz, w] of PRUDY) {
    const dx = bx - ax, dz = bz - az, u = P.clamp(((wx - ax) * dx + (wz - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = Math.hypot(wx - ax - dx * u, wz - az - dz * u), ww = w * (0.55 + 0.8 * u) * (1 + cf * 0.3);
    m = Math.max(m, P.smooth(ww, ww * 0.6, d));
  }
  return m;
}
const mix = (c, hex, k) => {                 // c = {r,g,b}, zmiesa s farbou hex v pomere k
  if (k <= 0) return;
  k = Math.min(1, k);
  c.r += (((hex >> 16) & 255) / 255 - c.r) * k; c.g += (((hex >> 8) & 255) / 255 - c.g) * k; c.b += ((hex & 255) / 255 - c.b) * k;
};

export default {
  meno: 'Ohnivá hora', podnadpis: 'Sopka čierneho skla', biom: 'sopecny', R, ext: 385, H: 100, seed: SEED,

  vyska(x, z, P) {
    const cf = P.fbm(x * 0.007, z * 0.007, SEED, 2);        // tvar brehu (2 volania sumu)
    const m = lava(x, z, P, cf);
    let zat = 0;
    for (const [zx, zz, zr, zh] of ZATOKY) zat += zh * P.smooth(zr, zr * 0.3, Math.hypot(x - zx, z - zz));
    // hlavny ostrov: plaz + nizke svahy (s = vzdialenost od brehu do vnutra)
    const t = 1 - P.elipsa(x, z, R * 1.08, R * 0.94, 0.5) + 0.22 * cf + 0.18 * m - zat;
    let h;
    if (t >= 0) { const s = t * R; h = s < 18 ? s * 0.09 : 1.62 + (s - 18) * 0.075; }
    else h = -(-t * 14 + t * t * 80);
    // kuzel: ryhy a hrebene od krateru dolu (sum po kruznici okolo krateru -> radialne ryhy)
    const dx = x - CX, dz = z - CZ, rc = Math.hypot(dx, dz) || 1e-6;
    let hk = kuzel(rc), rk = RK;
    if (rc < KUZEL_R) {                                        // sum len na kuzeli (za nim netreba)
      const rr = P.noise(dx / rc * 5.5, dz / rc * 5.5, rc * 0.013 + 3.1);
      rk = RK + rr * 6;                                        // nepravidelny okraj krateru
      hk += (1 - Math.abs(rr) * 2 - 0.55) * 9 * P.smooth(RK, RK + 25, rc) * P.smooth(KUZEL_R, 95, rc);
      hk += 3 * Math.max(0, 1 - Math.abs(rc - rk) / 6);        // ostry hreben okraja
      if (rc < rk + 2) hk = P.lerp(hk, DNO, P.smooth(rk - 1, rk - 11, rc));   // strma stena dolu na rovne dno
    }
    h = P.hmax(h, hk, 8);
    // lavove pole: nadvihnuty prud s ostrym celom a hrubym povrchom (aa lava), pri mori nizky utes
    if (m > 0 && t > -0.04) h += m * (2.5 + 1.2 * P.ridge(x * 0.09, z * 0.09, 7)) * P.smooth(-0.04, 0.03, t);
    // zeleny vybezok (starsi, zvetrany): siroka plaz a oble kopceky
    const tp = 1 - P.elipsa(x - PX, z - PZ, 85, 55, UHOL) + 0.18 * cf - zat * 0.6;
    const hp = tp >= 0 ? (tp < 0.3 ? tp * 5.5 : 1.65 + 12 * Math.pow((tp - 0.3) / 0.7, 1.2)) : -(-tp * 9 + tp * tp * 50);
    h = P.hmax(h, hp, 6);
    // drobne nerovnosti (v krateri skoro ziadne - rovna hladina lavy)
    const nad = P.smooth(0, 0.12, Math.max(t, tp));
    if (nad > 0) h += P.fbm(x * 0.045, z * 0.045, SEED + 7, 2) * (1.3 + 1.5 * P.smooth(0.2, 0.5, tp)) * nad * (rc < rk - 8 ? 0.1 : 1);
    // rovna terasa okolo prieduchov, nech sa pri nich da stavat
    for (const [px, pz, py] of PRIEDUCHY) {
      const d = Math.hypot(x - px, z - pz);
      if (d < 18) h = P.lerp(h, py + P.noise(x * 0.2, z * 0.2, 11) * 0.12, P.smooth(18, 9.5, d));
    }
    return Math.max(okolie(x, z, terasy(x, z, h, P), P), -45);
  },

  // siet terenu je pod murivom dielne znizena, aby cez kamenne terasy netrcala trava (chodi sa po vyska())
  vyskaSiete(x, z, y, P) {
    const [s, t] = doDielne(x, z);
    if (s < 83 || s > 156 || Math.abs(t) > DIELNA.HW + 0.8) return y;
    for (const dx of [-2.6, 0, 2.6]) for (const dz of [-2.6, 0, 2.6]) y = Math.min(y, this.vyska(x + dx, z + dz, P));
    return y - 0.5;
  },

  // cierna lava, popol na vrchu, cervenkasty krater, zeleny vybezok
  farba(x, z, h, f, P) {
    const rc = Math.hypot(x - CX, z - CZ);
    const cf = P.fbm(x * 0.007, z * 0.007, SEED, 2);
    const m = lava(x, z, P, cf);
    const tp = 1 - P.elipsa(x - PX, z - PZ, 85, 55, UHOL);
    const n = P.noise(x * 0.07, z * 0.07, 5);
    if (m > 0) {                                                // lavove pole: takmer cierne, miestami hrdzave
      mix(f.trava, n > 0.15 ? 0x3a2018 : 0x161414, m * 0.9);
      mix(f.piesok, 0x1c1a19, m * 0.6);
    }
    mix(f.trava, 0x4d4743, P.smooth(110, 60, rc) * 0.7);       // popol okolo vrcholu
    mix(f.trava, 0x6a3324, P.smooth(RK + 2, RK - 6, rc) * 0.8); // vnutro krateru do cervena
    mix(f.trava, 0x9a8a3a, P.smooth(0.25, 0.45, n) * P.smooth(RK + 10, RK, rc) * P.smooth(RK - 10, RK - 2, rc) * 0.6); // siricne povlaky na okraji
    if (tp > -0.1) {                                            // zelen na vybezku
      const k = P.smooth(-0.1, 0.35, tp);
      mix(f.trava, n > 0 ? 0x4f9236 : 0x3f8030, k * 0.85);
    }
    const [ds, dt] = doDielne(x, z), sp = spalene(ds, dt, P);   // spalenisko okolo dielne: popol a cierny cadic
    if (sp > 0) {
      const fl = P.fbm(x * 0.05, z * 0.05, 21, 2);
      const zem = fl > 0.22 ? 0x262120 : fl < -0.2 ? 0x080706 : 0x131010;
      mix(f.trava, zem, sp); mix(f.piesok, 0x0f0d0c, sp);
      if (ds > 143 && ds < 306) {                                // rozpalena kora pri lavovej rieke
        const dr = Math.abs(dt - riekaT(ds));
        mix(f.trava, 0x0b0807, P.smooth(11, 4, dr)); mix(f.piesok, 0x0b0807, P.smooth(11, 4, dr));
        mix(f.trava, 0x4a1a0c, P.smooth(4.6, 2.4, dr) * 0.8); mix(f.piesok, 0x4a1a0c, P.smooth(4.6, 2.4, dr) * 0.8);
      }
    }
  },

  vegetacia: {
    zony: {
      lava: { obsidian: 0.3, balvan: 0.35, kamienky: 1.6 },
      spalenisko: { pahyl: 0.22, balvan: 0.16, kamienky: 1.1 },     // ziadna zelen; ohorene pahyle davaju drevo
      breh: { palma: 0.1, aloe: 0.18, papradie: 0.15, trava: 3, kamienky: 0.8, balvan: 0.1 },
      svah: { balvan: 0.35, kamienky: 1.3, trava: 1.5, aloe: 0.06, papradie: 0.05 },
      vrch: { kamienky: 1.1, balvan: 0.12 },
      vybezok: { palma: 0.6, strom: 0.25, ker: 0.5, papradie: 0.6, trava: 20, kvet: 0.3, bobule: 0.1, ibistek: 0.15,
        monstera: 0.15, hibiskus: 0.1, aloe: 0.08, balvan: 0.1, kamienky: 0.4 },
    },
    zona(x, z, h, P) {
      if (h < 0 || vzdPrieduch(x, z) < 10) return null;      // okolie prieduchov je hole
      const [ds, dt] = doDielne(x, z);                       // dielna a lavovy potok z krateru su hole
      if ((ds > 77 && ds < 158 && Math.abs(dt) < DIELNA.HW + 3) || (ds > 20 && ds <= 77 && Math.abs(dt) < 5)) return null;
      if (ds > 143 && ds < 310 && Math.abs(dt - riekaT(ds)) < 5) return null;   // lavova rieka
      if (spalene(ds, dt, P) > 0.12) return 'spalenisko';
      const rc = Math.hypot(x - CX, z - CZ);
      if (1 - P.elipsa(x - PX, z - PZ, 85, 55, UHOL) > -0.06 && rc > 120) return 'vybezok';
      if (rc < 75) return 'vrch';
      if (lava(x, z, P, P.fbm(x * 0.007, z * 0.007, SEED, 2)) > 0.45) return 'lava';
      if (h < 7) return 'breh';
      return 'svah';
    },
  },

  majak: zDielne(MAJAK_TS[0], MAJAK_TS[1]),          // pevne miesto (to iste ako doteraz), strazca spi v dielni

  predmety: { nahodne: ['kamen', 'kamen', 'palica'], pocet: 45 },

  pamiatky(P) {
    const r = P.rng(SEED + 1), objekty = [], kolizie = [];
    const yDno = P.vyska(CX, CZ);

    // --- zeravé jazero lavy v krateri (nepravidelny disk) ---
    const jg = new THREE.CircleGeometry(16, 30);
    const pos = jg.attributes.position;
    for (let i = 1; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), a = Math.atan2(vy, vx);
      const k = 1 + 0.14 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7 + 2);
      pos.setXY(i, vx * k, vy * k);
    }
    jg.rotateX(-Math.PI / 2);
    const jazero = new THREE.Mesh(jg, P.mat(0xff6a1a, { emissive: 0xff4810, emissiveIntensity: 2.2, roughness: 0.5 }));
    jazero.position.set(CX, yDno + 0.45, CZ);
    objekty.push(jazero);
    // stuhnuta kora na lave (tmave platne)
    const platne = [];
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.28, d = 3 + r() * 9, g = new THREE.CircleGeometry(1.2 + r() * 2, 5);
      g.scale(1, 0.5 + r() * 0.5, 1).rotateZ(r() * 6.28).rotateX(-Math.PI / 2).translate(CX + Math.cos(a) * d, yDno + 0.52, CZ + Math.sin(a) * d);
      platne.push(g);
    }
    objekty.push(new THREE.Mesh(mergeGeometries(platne), P.mat(0x2a1c18, { emissive: 0x401008, emissiveIntensity: 0.6 })));

    // --- zeravé pukliny: lomene ciary tenkych kvadrov po terene ---
    const pukliny = [];
    function puklina(x, z, uhol, dlzka, sirka, hrubka = 0.3, dvih = 0.06) {
      for (let s = 0; s < dlzka; s += 2) {
        uhol += (r() - 0.5) * 0.7;
        const nx = x + Math.cos(uhol) * 2, nz = z + Math.sin(uhol) * 2;
        const y0 = P.vyska(x, z), y1 = P.vyska(nx, nz);
        const g = new THREE.BoxGeometry(2.3, hrubka, sirka * (1 - s / dlzka * 0.6));
        g.rotateZ(Math.atan2(y1 - y0, 2)).rotateY(-uhol).translate((x + nx) / 2, (y0 + y1) / 2 + dvih, (z + nz) / 2);
        pukliny.push(g);
        x = nx; z = nz;
      }
    }
    for (let i = 0; i < 6; i++) {                               // v krateri okolo jazera
      const a = i * 1.05 + r() * 0.4;
      puklina(CX + Math.cos(a) * 15, CZ + Math.sin(a) * 15, a, 6 + r() * 5, 0.7);
    }
    const PUKLINY = [[88, -82, -0.75], [80, 88, 1.1], [-26, -112, -1.7], [62, -38, -0.5], [-8, 58, 1.9]];
    for (const [x, z, u] of PUKLINY) { puklina(x, z, u, 14 + r() * 8, 0.9); puklina(x + 3, z + 2, u + 0.6, 8, 0.6); }

    // --- spalenisko okolo dielne: zeravejuce pukliny (z nich dymi) a ostre cierne brala ---
    for (const [t, s, u] of DYMY) {
      const [x, z] = zDielne(t, s);
      puklina(x - Math.cos(u) * 4, z - Math.sin(u) * 4, u, 7 + r() * 4, 0.28, 0.1, 0.0);
      puklina(x, z, u + 1.3, 4, 0.18, 0.08, 0.0);
    }
    const brala = [];
    const BRALA = [[31, 150], [-37, 150], [34, 172], [-40, 195], [38, 196], [-34, 214], [31, 228], [-42, 240], [36, 262], [-33, 278], [27, 286],
      [30, 118], [-31, 108], [28, 96], [-29, 88], [-27, 140], [44, 220], [-48, 168]];
    for (const [bt, bs] of BRALA) {
      const [bx, bz] = zDielne(bt + (r() - 0.5) * 4, bs + (r() - 0.5) * 4);
      if (P.vyska(bx, bz) < 0.5) continue;
      const n = 3 + Math.floor(r() * 3), hlavne = 4 + r() * 7;
      for (let j = 0; j < n; j++) {
        const a = r() * 6.28, d = j ? 1 + r() * 2.4 : 0, x = bx + Math.cos(a) * d, z = bz + Math.sin(a) * d;
        const v = j ? hlavne * (0.25 + r() * 0.4) : hlavne, rb = v * (0.17 + r() * 0.1);
        const g = new THREE.ConeGeometry(rb, v, 4 + Math.floor(r() * 3), 3);
        const p = g.attributes.position;
        for (let k = 0; k < p.count; k++) { const q = Math.sin(p.getY(k) * 3.1 + j) * 0.18; p.setX(k, p.getX(k) * (1 + q)); p.setZ(k, p.getZ(k) * (1 - q * 0.6)); }
        g.translate(0, v / 2 - 0.6, 0).rotateY(r() * 6).rotateX((r() - 0.5) * 0.45).rotateZ((r() - 0.5) * 0.45).translate(x, P.vyska(x, z), z);
        brala.push(g);
        if (v > 3) kolizie.push([x, z, rb * 0.8]);
      }
    }
    const br = new THREE.Mesh(mergeGeometries(brala), P.mat(0x191412, { flatShading: true, roughness: 0.85 }));
    br.castShadow = true;
    objekty.push(br);

    // --- lavove prieduchy: nizky val z ciernych kamenov, ziariace jazierko a praskliny okolo ---
    kolizie.push(...kolizieDielne(P));
    const val = [], zeravo = [], zlto = [];
    for (const [px, pz] of PRIEDUCHY) {
      const y = P.vyska(px, pz);
      for (let i = 0; i < 22; i++) {
        const a = i / 22 * 6.283 + r() * 0.2, d = 1.75 + r() * 0.35, s = 0.38 + r() * 0.34;
        val.push(new THREE.DodecahedronGeometry(s, 0).scale(1, 0.75 + r() * 0.7, 1).rotateY(r() * 6).translate(px + Math.cos(a) * d, y + s * 0.4, pz + Math.sin(a) * d));
      }
      zeravo.push(new THREE.CircleGeometry(1.75, 18).rotateX(-Math.PI / 2).translate(px, y + 0.3, pz));
      zlto.push(new THREE.CircleGeometry(0.7, 9).rotateX(-Math.PI / 2).translate(px + 0.15, y + 0.33, pz - 0.1));
      for (let i = 0; i < 4; i++) zlto.push(new THREE.SphereGeometry(0.14 + r() * 0.14, 7, 5).translate(px + (r() - 0.5) * 1.9, y + 0.3, pz + (r() - 0.5) * 1.9));
      for (let i = 0; i < 5; i++) puklina(px + Math.cos(i * 1.26 + 0.3) * 2.2, pz + Math.sin(i * 1.26 + 0.3) * 2.2, i * 1.26 + 0.3, 3 + r() * 3, 0.2, 0.12, 0.02);
      kolizie.push([px, pz, 2.2]);
    }
    const kamene = new THREE.Mesh(mergeGeometries(val), P.mat(0x221a18, { flatShading: true, emissive: 0x30100a, emissiveIntensity: 0.5 }));
    kamene.castShadow = true;
    objekty.push(kamene,
      new THREE.Mesh(mergeGeometries(zeravo), P.mat(0xff5a10, { emissive: 0xff4008, emissiveIntensity: 2.4, roughness: 0.5 })),
      new THREE.Mesh(mergeGeometries(zlto), P.mat(0xffb030, { emissive: 0xffa020, emissiveIntensity: 2.8, roughness: 0.4 })));

    objekty.push(new THREE.Mesh(mergeGeometries(pukliny), P.mat(0xff5a14, { emissive: 0xff4a0a, emissiveIntensity: 2.6 })));

    // --- stlpy dymu z krateru (gule nad sebou, vietor ich unasa na vychod) ---
    const DYM = [[CX, CZ, 11, 1], [CX - 9, CZ + 6, 7, 0.7], [62, -38, 5, 0.45]];
    let pocet = 0;
    for (const d of DYM) pocet += d[2];
    const dym = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshStandardMaterial({ color: 0x8c8682, transparent: true, opacity: 0.6, depthWrite: false, roughness: 1 }), pocet);
    dym.material.onBeforeCompile = sh => {              // okraj gule sa strati, inak bolo vidno jednotlive gule
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= pow(max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), 2.2);\n#include <opaque_fragment>');
    };
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), farba = new THREE.Color();
    let i = 0;
    for (const [x, z, n, k] of DYM) {
      const y0 = P.vyska(x, z);
      for (let j = 0; j < n; j++) {
        const u = j / n, rad = (4 + j * 2.1 + r() * 2) * k;
        V.set(x + u * u * 45 * k + (r() - 0.5) * 3, y0 + 6 + j * 8 * k + rad * 0.4, z - u * 10 * k + (r() - 0.5) * 3);
        S.set(rad, rad * 0.85, rad);
        dym.setMatrixAt(i, M.compose(V, q, S));
        dym.setColorAt(i, farba.setHex(j < 2 && k > 0.6 ? 0xc0866a : 0x9a9894));   // spodok podsvieteny lavou
        i++;
      }
    }
    dym.castShadow = false;
    objekty.push(dym);

    // --- obsidianove ihly pri lavovych poliach (leskle cierne) ---
    const ihly = [];
    const SKUPINY = [[108, -98], [118, -118], [80, 112], [92, 138], [-30, -140], [-24, -118]];
    for (const [sx, sz] of SKUPINY) {
      const n = 4 + Math.floor(r() * 4);
      for (let j = 0; j < n; j++) {
        const a = r() * 6.28, d = j === 0 ? 0 : 1.5 + r() * 4, x = sx + Math.cos(a) * d, z = sz + Math.sin(a) * d;
        const v = (j === 0 ? 5.5 : 1.8 + r() * 3.5) * (0.8 + r() * 0.4), rb = v * 0.22;
        const g = new THREE.ConeGeometry(rb, v, 5);
        g.translate(0, v / 2 - 0.3, 0).rotateY(r() * 6).rotateX((r() - 0.5) * 0.5).rotateZ((r() - 0.5) * 0.5);
        g.translate(x, P.vyska(x, z), z);
        ihly.push(g);
        if (v > 3) kolizie.push([x, z, rb * 0.9]);
      }
    }
    const obs = new THREE.Mesh(mergeGeometries(ihly), P.mat(0x16121c, { roughness: 0.12, metalness: 0.35, flatShading: true }));
    obs.castShadow = true;
    objekty.push(obs);

    return { objekty, kolizie };
  },

  pamiatkyNahlad: [[...zDielne(0, 91), 8, 'dielna predkov: stavidlo'], [...zDielne(0, 106), 8, 'kotol'], [...zDielne(0, 120), 8, 'formy'], [...zDielne(0, 135), 8, 'kovadlina'], ...PRIEDUCHY.map(([x, z]) => [x, z, 4, 'lavovy prieduch']), [CX, CZ, 18, 'krater s lavou + dym'], [108, -105, 12, 'obsidianove ihly'], [86, 125, 12, 'obsidianove ihly'],
    [-27, -130, 12, 'obsidianove ihly'], [88, -82, 8, 'puklina'], [-160, 80, 10, 'zeleny vybezok (pristanie)']],
};
