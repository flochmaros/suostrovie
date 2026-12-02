// Spolocne veci oblasti "Zatopene ruiny" (pasmo 4, juh): farby, pomocky na teren (hradze, schody, nadvoria)
// a stavebnica ruin predkov (stlpy, obluky, mury, sochy, skalne veze, koraly). Kusy rovnakej farby sa na konci
// zlucia do jednej siete -> malo kresliacich volani.
// Priliv je +-0.6 m: cesta s vrchom v CESTA_Y je pri odlive sucha a pri prilive pod vodou.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as P from './pomoc.js';

export const CESTA_Y = -0.2;              // vrch prilivovej cesty
export const FARBY = { tr: [0x8edb48, 0x5fbe3c], piesok: 0xf6e9c8, dno: 0xeadfb2, skala: 0x7d8fa2, hl: 0x9fd150, hlPrah: 0.42, plaz: 1.3 };

// ---------- teren ----------
// vzdialenost bodu od lomenej ciary [[x, z], ...]
export function dCiara(x, z, body) {
  let d = 1e9;
  for (let i = 1; i < body.length; i++) d = Math.min(d, P.distUsecka(x, z, body[i - 1][0], body[i - 1][1], body[i][0], body[i][1]));
  return d;
}
// rampa (schodisko, svah): z bodu A = [x, z, y] do B, sirka w, okraj o; teren zareze aj dosype
export function rampa(h, x, z, A, B, w, o = 5) {
  const dx = B[0] - A[0], dz = B[1] - A[1], t = P.clamp(((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  const d = Math.hypot(x - A[0] - dx * t, z - A[1] - dz * t);
  if (d >= w / 2 + o) return h;
  return P.lerp(h, A[2] + (B[2] - A[2]) * t, 1 - P.smooth(w / 2, w / 2 + o, d));
}
// prilivova hradza: teren len zdvihne na vysku y (vyssi teren necha tak)
export function hradza(h, x, z, body, w, y = CESTA_Y, o = 7) {
  if (h >= y) return h;
  const d = dCiara(x, z, body);
  return d >= w / 2 + o ? h : P.lerp(h, y, 1 - P.smooth(w / 2, w / 2 + o, d));
}
// rovna kruhova terasa
export function terasa(h, x, z, cx, cz, r, y, o = 10) {
  const d = Math.hypot(x - cx, z - cz);
  return d >= r + o ? h : P.lerp(h, y, 1 - P.smooth(r, r + o, d));
}

// ---------- farby terenu (hodnoty su linearne, preto prevod z hex) ----------
const lin = hex => [16, 8, 0].map(s => Math.pow(((hex >> s) & 255) / 255, 2.2));
const primiesaj = (c, [r, g, b], k) => { c.r += (r - c.r) * k; c.g += (g - c.g) * k; c.b += (b - c.b) * k; };
const SVIEZA = lin(0x79cc38), CIERNY = lin(0x35313a), DLAZBA = lin(0xaaa892), DLAZBA2 = lin(0x8c9283), KORALOVE = lin(0xe8b59a);
// trava ostane sviezo zelena (nie olivova): upravi len body, kde je terraz zelena (skaly necha sive)
export function svieza(f, k = 0.45) { const t = f.trava; if (t.g > t.r * 1.12 && t.g > t.b * 1.25) primiesaj(t, SVIEZA, k); }
// cierny sopecny piesok (k = 0..1)
export function ciernyPiesok(f, k) { if (k > 0) primiesaj(f.piesok, CIERNY, k * 0.94); }
// kamenna dlazba predkov (nadvoria, ulice, hradze)
export function dlazdi(f, k, x, z) {
  if (k <= 0) return;
  const c = (Math.floor(x / 4) + Math.floor(z / 4)) & 1 ? DLAZBA : DLAZBA2;
  primiesaj(f.trava, c, k); primiesaj(f.piesok, c, k);
}
export function ruzovyPiesok(f, k) { if (k > 0) primiesaj(f.piesok, KORALOVE, k); }

// ---------- stavebnica ruin ----------
export const K = {
  kamen: 0x98977f, tmavy: 0x74796a, svetly: 0xb4ae92, mokry: 0x55695c, mach: 0x66b53c, mach2: 0x4e9a34,
  skala: 0x7f90a4, skala2: 0x687a90, skala3: 0x99a8b6, cierna: 0x45424c,
  drevo: 0x7a5a38, hlinene: 0xb96f45, zlato: 0xf2c040, trava: 0x7cc93e,
  runa: 0x45f0d4, plamen: 0x7affc8,
};
const SVIETI = { [K.runa]: 2.2, [K.plamen]: 3 };
const KORALY = [0xff7a45, 0xf25c8a, 0x9a5cd0, 0xf2d04a, 0x35c0b0, 0xff9bd2];

export function stavba(Q, seed) {
  const kusy = new Map(), kolizie = [], objekty = [], r = P.rng(seed);
  const o3 = new THREE.Object3D();
  const matica = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    o3.position.set(x, y, z); o3.rotation.set(rx, ry, rz, 'YXZ'); o3.scale.set(sx, sy, sz); o3.updateMatrix(); return o3.matrix.clone();
  };
  const daj = (f, g, m) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.applyMatrix4(m);
    if (!kusy.has(f)) kusy.set(f, []);
    kusy.get(f).push(g);
  };
  const kvader = (f, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => daj(f, new THREE.BoxGeometry(w, h, d), matica(x, y, z, rx, ry, rz));
  const valec = (f, r1, r2, h, x, y, z, seg = 10, ry = 0, rx = 0, rz = 0) => daj(f, new THREE.CylinderGeometry(r1, r2, h, seg), matica(x, y, z, rx, ry, rz));
  const kamen = (f, polomer, x, y, z, sy = 0.7, sx = 1) => daj(f, new THREE.DodecahedronGeometry(polomer, 0), matica(x, y, z, r() * 0.4, r() * 6.3, r() * 0.4, sx, sy, 1));
  const vyska = (x, z) => Q.vyska(x, z);
  const tmavsi = () => (r() < 0.55 ? K.kamen : r() < 0.6 ? K.tmavy : K.svetly);
  const kolizia = (x, z, rad, navyse) => kolizie.push(navyse ? [x, z, rad, navyse] : [x, z, rad]);

  // liana / popinava zelen visiaca z hrany
  const liana = (x, y, z, dlzka) => {
    for (let i = 0; i < dlzka / 0.45; i++) kamen(i % 3 ? K.mach : K.mach2, 0.16 + r() * 0.12, x + (r() - 0.5) * 0.2, y - i * 0.42, z + (r() - 0.5) * 0.2, 1.5, 0.8);
  };

  // stlp: vyska h; zlom = odlomeny (bez hlavice). Zaklad sa sam posadi na teren (alebo y)
  const stlp = (x, z, h = 6, { y = null, rad = 0.55, zlom = false, naklon = 0.03, kol = true, hlavica = true } = {}) => {
    const g = y ?? vyska(x, z) - 0.15, ry = r() * 6.3, nx = (r() - 0.5) * naklon, nz = (r() - 0.5) * naklon, f = tmavsi();
    kvader(K.tmavy, rad * 2.9, 0.5, rad * 2.9, x, g + 0.2, z, ry * 0.1);
    valec(f, rad * 0.86, rad, h, x, g + 0.4 + h / 2, z, 10, ry, nx, nz);
    for (let yy = 1.6; yy < h - 0.6; yy += 1.7) valec(K.tmavy, rad * 1.04, rad * 1.04, 0.14, x + nz * (yy - h / 2) * -1, g + 0.4 + yy, z + nx * (yy - h / 2), 10);
    const vrch = g + 0.4 + h;
    if (zlom) { kamen(f, rad * 1.05, x, vrch, z, 0.45); if (r() < 0.7) kamen(f, rad * 0.9, x + 1.2 + r(), vyska(x + 1.2, z + 0.8) + 0.25, z + 0.8, 0.8); }
    else if (hlavica) {
      valec(K.svetly, rad * 1.35, rad * 0.9, 0.35, x, vrch + 0.15, z, 10);
      kvader(K.tmavy, rad * 3, 0.35, rad * 3, x, vrch + 0.5, z, ry * 0.1);
      if (r() < 0.6) kamen(K.mach, rad * 1.3, x, vrch + 0.75, z, 0.28);
    }
    if (r() < 0.4 && h > 3) { const a = r() * 6.3; liana(x + Math.cos(a) * rad, vrch - 0.2, z + Math.sin(a) * rad, 1.2 + r() * Math.min(3, h - 2)); }
    if (kol && vrch > 0.2) kolizia(x, z, rad + 0.25, { yMax: vrch });
    return vrch;
  };

  // spadnuty stlp: valce (bubny) v rade na zemi
  const lezStlp = (x, z, dlzka = 6, rad = 0.55, smer = r() * 3.14) => {
    const n = Math.max(2, Math.round(dlzka / 2)), c = Math.cos(smer), s = Math.sin(smer);
    for (let i = 0; i < n; i++) {
      const t = (i - (n - 1) / 2) * (dlzka / n + 0.15), px = x + c * t + (r() - 0.5) * 0.3, pz = z - s * t + (r() - 0.5) * 0.3;
      daj(tmavsi(), new THREE.CylinderGeometry(rad, rad, dlzka / n, 10).rotateZ(Math.PI / 2), matica(px, vyska(px, pz) + rad * 0.75, pz, 0, smer + (r() - 0.5) * 0.25, (r() - 0.5) * 0.12));
      kolizia(px, pz, rad + 0.2, { yMax: vyska(px, pz) + rad * 1.5 });
    }
  };

  // mur z kvadrov po teréne; zubaty vrch, miestami vypadnute bloky. vrchY = pevna maximalna vyska (inak h nad terenom)
  const mur = (ax, az, bx, bz, h = 3, { hrubka = 1.1, zuby = 0.5, kol = true, vrchY = null } = {}) => {
    const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.8)), ry = Math.atan2(-(bz - az), bx - ax), dl = l / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, g = vyska(x, z) - 0.35;
      const ciel = (vrchY ?? g + h) - r() * h * zuby;
      let y = g;
      for (let k = 0; y < ciel - 0.2; k++) {
        kvader(y < 0.35 ? K.mokry : tmavsi(), dl * (0.96 + r() * 0.06), 0.82, hrubka * (0.92 + r() * 0.16), x, y + 0.4, z, ry + (r() - 0.5) * 0.05);
        y += 0.8;
      }
      if (y > g && r() < 0.35) kamen(r() < 0.5 ? K.mach : K.mach2, dl * 0.5, x, y + 0.05, z, 0.22);
      if (r() < 0.08) liana(x + Math.sin(ry) * hrubka * 0.6, y - 0.1, z + Math.cos(ry) * hrubka * 0.6, 1 + r() * 1.5);
      if (kol && y - g > 1 && y > 0.3) kolizia(x, z, Math.max(dl * 0.55, hrubka * 0.6), { yMax: y - 0.2 });
    }
  };

  // obluk (brana): dva piliere a polkruh z klinov; zlom = chyba vrch
  const obluk = (x, z, ry, { sirka = 5, vyskaP = 4.5, y = null, zlom = false, hrubka = 1.2, kol = true } = {}) => {
    const c = Math.cos(ry), s = Math.sin(ry), g = y ?? Math.min(vyska(x - c * sirka / 2, z + s * sirka / 2), vyska(x + c * sirka / 2, z - s * sirka / 2)) - 0.3;
    const lok = (u, v) => [x + c * u + s * v, z - s * u + c * v];
    for (const strana of [-1, 1]) {
      const [px, pz] = lok(strana * (sirka / 2 + 0.6), 0);
      for (let k = 0; k * 0.9 < vyskaP; k++) kvader(g + k * 0.9 < 0.35 ? K.mokry : tmavsi(), 1.3, 0.9, hrubka + 0.2, px, g + 0.45 + k * 0.9, pz, ry + (r() - 0.5) * 0.05);
      kvader(K.svetly, 1.7, 0.3, hrubka + 0.5, px, g + vyskaP + 0.1, pz, ry);
      if (kol) kolizia(px, pz, 0.95);
    }
    const R = sirka / 2 + 0.6, N = 9;
    for (let i = 0; i < N; i++) {
      if (zlom && i >= 4 && i <= 6) continue;
      const a = Math.PI * (i + 0.5) / N, [px, pz] = lok(Math.cos(a) * R, 0);
      daj(i % 2 ? K.kamen : K.svetly, new THREE.BoxGeometry(1.1, R * Math.PI / N + 0.12, hrubka), matica(px, g + vyskaP + 0.3 + Math.sin(a) * R * 0.75, pz, 0, ry, a));
    }
    if (!zlom) { const [px, pz] = lok(0, 0); kamen(K.mach, 1.3, px, g + vyskaP + 0.95 + R * 0.75, pz, 0.3, 1.5); const [lx, lz] = lok(-sirka * 0.28, hrubka * 0.6); liana(lx, g + vyskaP + R * 0.6, lz, 2 + r() * 2); }
    else { const [px, pz] = lok(sirka * 0.2, 2.2); kamen(K.kamen, 0.8, px, vyska(px, pz) + 0.35, pz); }
  };

  // schodisko po teréne z A do B (rampu v teréne treba mat vo vyska())
  const schody = (ax, az, bx, bz, sirka = 8, { stupen = 1.3, zabradlie = true } = {}) => {
    const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / stupen), ry = Math.atan2(bx - ax, bz - az);
    const ux = (bx - ax) / l, uz = (bz - az) / l;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, g = vyska(x, z);
      const y = Math.max(g, vyska(x - ux * 0.5, z - uz * 0.5)) + 0.06;
      kvader(y < 0.35 ? K.mokry : i % 4 ? K.kamen : K.svetly, sirka * (0.97 + r() * 0.04), 0.5, stupen + 0.12, x, y - 0.22, z, ry + (r() - 0.5) * 0.025);
      if (zabradlie && i % 5 === 0) for (const st of [-1, 1]) {
        const px = x + uz * st * (sirka / 2 + 0.7), pz = z - ux * st * (sirka / 2 + 0.7), vy = 1 + (r() < 0.25 ? 0 : 0.7);
        kvader(y < 0.35 ? K.mokry : K.tmavy, 1.1, vy + 1, 1.1, px, y + vy / 2 - 0.5, pz, ry);
        if (vy > 1) { kamen(K.svetly, 0.55, px, y + vy + 0.3, pz, 0.9); if (y > 0.3) kolizia(px, pz, 0.75, { yMax: y + vy }); }
      }
    }
  };

  // dlazdice pozdlz lomenej ciary (prilivova cesta, chodnik); medzery a naklony = stare dielo
  const dlazba = (body, sirka = 4, { diery = 0.12 } = {}) => {
    for (let s = 1; s < body.length; s++) {
      const [ax, az] = body[s - 1], [bx, bz] = body[s], l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 2.1), ry = Math.atan2(bx - ax, bz - az);
      for (let i = 0; i < n; i++) for (let j = -1; j <= 1; j++) {
        if (r() < diery) continue;
        const t = (i + 0.5) / n, bok = j * sirka / 3, x = ax + (bx - ax) * t + Math.cos(ry) * bok, z = az + (bz - az) * t - Math.sin(ry) * bok, g = vyska(x, z);
        kvader(g < 0.25 ? (r() < 0.6 ? K.mokry : K.tmavy) : tmavsi(), sirka / 3 - 0.18, 0.3, 1.75, x, g - 0.04 + r() * 0.05, z, ry + (r() - 0.5) * 0.12, (r() - 0.5) * 0.05, (r() - 0.5) * 0.05);
      }
    }
  };

  // obria hlava predka; m = mierka (1 = ~4 m vysoka), ry = kam hladi (0 = na juh +z)
  const hlava = (x, y, z, ry = 0, m = 1, { naklon = 0, bok = 0, oci = true, kol = true } = {}) => {
    const M = matica(x, y, z, naklon, ry, bok, m, m, m);
    const k = (f, w, h, d, lx, ly, lz, rz = 0, rx = 0) => daj(f, new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().multiplyMatrices(M, matica(lx, ly, lz, rx, 0, rz)));
    k(K.tmavy, 2.1, 1.1, 1.8, 0, 0.55, 0.05);                       // brada a krk
    k(K.kamen, 2.4, 2.6, 2.1, 0, 2.3, 0);                           // tvar
    k(K.svetly, 2.75, 0.55, 2.35, 0, 3.7, 0);                       // celenka
    k(K.kamen, 2.0, 0.7, 1.75, 0, 4.25, -0.05);
    k(K.tmavy, 2.45, 0.34, 0.5, 0, 3.05, 1.08);                     // obocie
    k(K.svetly, 0.52, 1.3, 0.6, 0, 2.15, 1.22, 0, -0.08);           // nos
    k(K.tmavy, 0.85, 0.2, 0.34, 0, 1.28, 1.1);                      // usta
    k(K.tmavy, 1.3, 0.18, 0.3, 0, 1.0, 1.08);
    for (const s of [-1, 1]) {
      k(K.tmavy, 0.4, 1.7, 0.85, s * 1.36, 2.3, -0.05);              // usi
      k(K.zlato, 0.22, 0.5, 0.5, s * 1.52, 1.5, -0.05);
      k(K.cierna, 0.62, 0.42, 0.12, s * 0.63, 2.63, 1.03);
      if (oci) k(K.runa, 0.4, 0.16, 0.1, s * 0.63, 2.63, 1.11);
    }
    k(oci ? K.runa : K.tmavy, 0.2, 0.42, 0.08, 0, 3.7, 1.2, 0.78);
    const v = new THREE.Vector3(0, 4.7, -0.2).applyMatrix4(M);
    kamen(K.mach, 1.15 * m, v.x, v.y, v.z, 0.3);
    for (let i = 0; i < 3; i++) { const p = new THREE.Vector3((r() < 0.5 ? -1 : 1) * 1.3, 3.5, (r() - 0.5) * 1.6).applyMatrix4(M); liana(p.x, p.y, p.z, (0.8 + r() * 1.6) * Math.min(m, 1.6)); }
    if (kol) kolizia(x, z, 1.5 * m);
  };

  // sediaci strazca na podstavci (socha ~6 m x m)
  const socha = (x, z, ry = 0, m = 1, { y = null, bezHlavy = false } = {}) => {
    const g = y ?? vyska(x, z) - 0.3, M = matica(x, g, z, 0, ry, 0, m, m, m);
    const k = (f, w, h, d, lx, ly, lz, rx = 0, rz = 0) => daj(f, new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().multiplyMatrices(M, matica(lx, ly, lz, rx, 0, rz)));
    k(K.tmavy, 4.2, 0.7, 3.8, 0, 0.35, 0); k(K.svetly, 3.6, 0.5, 3.2, 0, 0.9, 0);
    k(K.kamen, 3.1, 0.75, 1.9, 0, 1.5, 0.45);                       // skrizene nohy
    k(K.kamen, 1.9, 2.1, 1.25, 0, 2.7, -0.3);                       // trup
    k(K.svetly, 2.5, 0.55, 1.4, 0, 3.7, -0.3);                      // plecia
    for (const s of [-1, 1]) { k(K.kamen, 0.55, 1.7, 0.65, s * 1.2, 2.85, -0.2, -0.25, s * 0.12); k(K.kamen, 0.5, 0.45, 1.4, s * 0.85, 2.05, 0.55, 0.15); }
    k(K.tmavy, 1.1, 0.4, 0.7, 0, 2.05, 1.1);                        // misa v rukach
    k(K.runa, 0.5, 0.5, 0.5, 0, 2.5, 1.1, 0.6, 0.6);
    k(K.zlato, 1.0, 0.2, 0.12, 0, 3.15, 0.37);
    if (!bezHlavy) {
      k(K.kamen, 1.35, 1.35, 1.2, 0, 4.65, -0.25); k(K.svetly, 1.75, 0.35, 1.45, 0, 5.45, -0.25); k(K.tmavy, 0.9, 0.45, 0.9, 0, 5.8, -0.25);
      for (const s of [-1, 1]) { k(K.runa, 0.26, 0.12, 0.08, s * 0.33, 4.8, 0.37); k(K.tmavy, 0.22, 0.8, 0.5, s * 0.78, 4.55, -0.25); }
      k(K.tmavy, 0.5, 0.14, 0.12, 0, 4.25, 0.37);
    } else k(K.tmavy, 0.9, 0.35, 0.8, 0, 4.1, -0.3, 0.2, 0.3);
    const p = new THREE.Vector3(1.4, 4.1, -0.4).applyMatrix4(M); liana(p.x, p.y, p.z, 2.2 * m);
    kolizia(x, z, 2.1 * m);
  };

  // obelisk so svietiacimi znakmi
  const obelisk = (x, z, h = 7, { y = null } = {}) => {
    const g = y ?? vyska(x, z) - 0.2, a = Math.PI / 4;
    kvader(K.tmavy, 2.3, 0.6, 2.3, x, g + 0.3, z); kvader(K.svetly, 1.8, 0.35, 1.8, x, g + 0.75, z);
    valec(K.kamen, 0.55, 0.85, h, x, g + 0.9 + h / 2, z, 4, a);
    daj(K.svetly, new THREE.ConeGeometry(0.55, 0.9, 4), matica(x, g + 0.9 + h + 0.45, z, 0, a));
    kamen(K.runa, 0.28, x, g + 0.9 + h + 1.15, z, 1.3);
    for (let i = 0; i < 4; i++) {
      const yy = g + 1.9 + i * (h - 1.6) / 4, rr = (0.85 - 0.3 * (yy - g - 0.9) / h) * 0.72;
      for (const [sx, sz, rot] of [[1, 0, Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, 0], [0, -1, 0]]) {
        daj(K.runa, new THREE.TorusGeometry(0.17, 0.035, 4, i % 2 ? 4 : 8), matica(x + sx * rr, yy, z + sz * rr, 0, rot));
        kvader(K.runa, rot ? 0.05 : 0.05, 0.5, 0.05, x + sx * rr, yy, z + sz * rr);
      }
    }
    kolizia(x, z, 1.2);
  };

  // nizka runova tabula (miesto s napisom)
  const stela = (x, z, ry = 0) => {
    const g = vyska(x, z);
    kvader(K.tmavy, 1.9, 0.35, 1.0, x, g + 0.1, z, ry);
    kvader(K.kamen, 1.45, 1.9, 0.4, x, g + 1.1, z, ry);
    valec(K.kamen, 0.725, 0.725, 0.4, x, g + 2.05, z, 12, ry, Math.PI / 2);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) kvader(K.runa, 0.7 + r() * 0.35, 0.09, 0.05, x + Math.sin(ry) * s * 0.22, g + 0.75 + i * 0.32, z + Math.cos(ry) * s * 0.22, ry);
    daj(K.runa, new THREE.TorusGeometry(0.28, 0.05, 4, 10), matica(x + Math.sin(ry) * 0.22, g + 2.15, z + Math.cos(ry) * 0.22, 0, ry));
    kamen(K.mach, 0.5, x + Math.cos(ry) * 0.8, g + 0.2, z - Math.sin(ry) * 0.8, 0.5);
    kolizia(x, z, 0.8);
  };

  // ohnova misa s modrozelenym plamenom (svieti, scena ma bloom)
  const misa = (x, z, { y = null } = {}) => {
    const g = y ?? vyska(x, z) - 0.1;
    valec(K.tmavy, 0.3, 0.5, 1.2, x, g + 0.6, z, 8);
    valec(K.kamen, 0.75, 0.35, 0.45, x, g + 1.4, z, 10);
    daj(K.plamen, new THREE.ConeGeometry(0.34, 0.85, 6), matica(x, g + 2.0, z));
    daj(K.runa, new THREE.ConeGeometry(0.22, 0.5, 5), matica(x + 0.2, g + 1.82, z + 0.1, 0, 1, -0.25));
    kolizia(x, z, 0.65);
  };

  // otvorena truhlica pokladu (ozdoba; veci na zber daj do predmety.pevne vedla nej, pred nu)
  const truhla = (x, z, ry = 0) => {
    const g = vyska(x, z), c = Math.cos(ry), s = Math.sin(ry);
    kvader(K.drevo, 1.3, 0.65, 0.8, x, g + 0.32, z, ry);
    for (const u of [-0.5, 0.5]) kvader(K.zlato, 0.12, 0.7, 0.86, x + c * u, g + 0.33, z - s * u, ry);
    daj(K.drevo, new THREE.CylinderGeometry(0.4, 0.4, 1.3, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), matica(x - s * 0.62, g + 0.9, z - c * 0.62, -1.9, ry));
    for (let i = 0; i < 14; i++) kamen(K.zlato, 0.12 + r() * 0.07, x + c * (r() - 0.5) * 0.9 - s * (r() - 0.5) * 0.4, g + 0.68 + r() * 0.08, z - s * (r() - 0.5) * 0.9 - c * (r() - 0.5) * 0.4, 0.5);
    kolizia(x, z, 0.75);
  };

  // hlinene nadoby (amfory), niektore rozbite
  const nadoby = (x, z, n = 4, polomer = 1.8) => {
    for (let i = 0; i < n; i++) {
      const px = x + (r() - 0.5) * 2 * polomer, pz = z + (r() - 0.5) * 2 * polomer, g = vyska(px, pz), m = 0.7 + r() * 0.6, lezi = r() < 0.3;
      const body = [[0.01, 0], [0.22, 0.05], [0.42, 0.4], [0.36, 0.75], [0.16, 0.95], [0.2, 1.12]].map(([a, b]) => new THREE.Vector2(a, b));
      daj(K.hlinene, new THREE.LatheGeometry(body, 9), matica(px, g + (lezi ? 0.3 * m : -0.05), pz, lezi ? 1.45 : (r() - 0.5) * 0.2, r() * 6.3, 0, m, m, m));
    }
  };

  // rozhadzane bloky (sutina)
  const sutina = (x, z, polomer, n, mierka = 1) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.3, d = Math.sqrt(r()) * polomer, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, g = vyska(px, pz), m = (0.5 + r() * 0.9) * mierka;
      kvader(g < 0.25 ? K.mokry : tmavsi(), m * 1.5, m * 0.8, m, px, g + m * 0.2, pz, r() * 6.3, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6);
      if (g > 0.5 && r() < 0.25) kamen(K.mach, m * 0.7, px, g + m * 0.55, pz, 0.3);
    }
  };

  // stupnovity chram: stupne = [[sirka, vyska], ...], schody na strane smer (0 = juh +z, PI = sever), na vrchu svatyna
  const chram = (cx, cz, stupne, { y = null, smer = Math.PI, svatyna = true, sirkaSchodov = 6 } = {}) => {
    const y0 = y ?? vyska(cx, cz) - 0.4;
    let yy = y0;
    for (let i = 0; i < stupne.length; i++) {
      const [w, h] = stupne[i];
      kvader(i % 2 ? K.kamen : K.tmavy, w, h, w, cx, yy + h / 2, cz);
      kvader(K.svetly, w + 0.5, 0.3, w + 0.5, cx, yy + h - 0.1, cz);
      for (let k = 0; k < w * 0.35; k++) { const st = Math.floor(r() * 4), u = (r() - 0.5) * w, px = st < 2 ? u : (st === 2 ? -1 : 1) * w / 2, pz = st < 2 ? (st ? 1 : -1) * w / 2 : u; kamen(r() < 0.5 ? K.mach : K.mach2, 0.5 + r() * 0.7, cx + px, yy + h, cz + pz, 0.22); if (r() < 0.2) liana(cx + px * 1.03, yy + h - 0.1, cz + pz * 1.03, 0.8 + r() * 1.4); }
      // runovy pas
      for (let u = -w / 2 + 2; u < w / 2 - 1; u += 3.2) for (const s of [-1, 1]) {
        daj(K.runa, new THREE.TorusGeometry(0.26, 0.05, 4, 8), matica(cx + u, yy + h * 0.45, cz + s * (w / 2 + 0.04)));
        daj(K.runa, new THREE.TorusGeometry(0.26, 0.05, 4, 8), matica(cx + s * (w / 2 + 0.04), yy + h * 0.45, cz + u, 0, Math.PI / 2));
      }
      yy += h;
    }
    const vrch = yy, w0 = stupne[0][0], wn = stupne[stupne.length - 1][0], sx = Math.sin(smer), sz = Math.cos(smer);
    const nS = Math.ceil((vrch - y0) / 0.42);
    for (let i = 0; i < nS; i++) {
      const t = (i + 0.5) / nS, d = P.lerp(w0 / 2 + 2.6, wn / 2 - 0.2, t);
      kvader(i % 5 ? K.svetly : K.kamen, sirkaSchodov, (vrch - y0) / nS + 0.06, 1.1, cx + sx * d, y0 + (vrch - y0) * t, cz + sz * d, smer);
    }
    for (const s of [-1, 1]) {
      const bx = cx + sx * (w0 / 2 + 3) + Math.cos(smer) * s * (sirkaSchodov / 2 + 0.9), bz = cz + sz * (w0 / 2 + 3) - Math.sin(smer) * s * (sirkaSchodov / 2 + 0.9);
      kvader(K.tmavy, 1.7, 2.2, 1.7, bx, y0 + 1, bz, smer); kamen(K.svetly, 0.9, bx, y0 + 2.5, bz, 1);
      for (const rr of [-0.35, 0.35]) kvader(K.runa, 0.28, 0.14, 0.08, bx + sx * 0.82 + Math.cos(smer) * rr, y0 + 2.62, bz + sz * 0.82 - Math.sin(smer) * rr, smer);
    }
    if (svatyna) {
      for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kvader(K.svetly, 0.8, 3, 0.8, cx + px * wn * 0.3, vrch + 1.5, cz + pz * wn * 0.3);
      kvader(K.tmavy, wn * 0.85, 0.6, wn * 0.85, cx, vrch + 3.2, cz);
      daj(K.kamen, new THREE.ConeGeometry(wn * 0.5, 2.2, 4), matica(cx, vrch + 4.6, cz, 0, Math.PI / 4));
      kamen(K.runa, 0.55, cx, vrch + 6.2, cz, 1.4);
      kvader(K.tmavy, 1.4, 1.2, 1.4, cx, vrch + 0.6, cz); kamen(K.zlato, 0.5, cx, vrch + 1.6, cz, 1);
    }
    // kolizie po obvode spodneho stupna
    const n = Math.ceil(w0 / 3.4);
    for (let i = 0; i <= n; i++) { const u = -w0 / 2 + (w0 * i) / n; for (const [ax, az] of [[u, -w0 / 2], [u, w0 / 2], [-w0 / 2, u], [w0 / 2, u]]) kolizia(cx + ax, cz + az, 1.8); }
    kolizia(cx, cz, w0 / 2 - 0.5);
    return vrch;
  };

  // rotunda: kruh stlpov s kusmi prekladu
  const rotunda = (cx, cz, polomer, n, h, { y = null, rad = 0.65, dno = true, kol = true } = {}) => {
    const g = y ?? vyska(cx, cz) - 0.2, body = [];
    if (dno) { valec(K.mokry, polomer + 1.8, polomer + 2.4, 0.7, cx, g - 0.1, cz, 24); valec(K.tmavy, polomer - 1.2, polomer - 1.2, 0.25, cx, g + 0.35, cz, 24); daj(K.runa, new THREE.TorusGeometry(polomer * 0.45, 0.12, 4, 28), matica(cx, g + 0.5, cz, Math.PI / 2)); }
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, x = cx + Math.cos(a) * polomer, z = cz + Math.sin(a) * polomer, zlom = r() < 0.3;
      body.push([x, z, zlom]);
      stlp(x, z, zlom ? h * (0.3 + r() * 0.35) : h, { y: g, rad, zlom, naklon: 0.015, kol });
    }
    for (let i = 0; i < n; i++) {
      const [ax, az, za] = body[i], [bx, bz, zb] = body[(i + 1) % n];
      if (za || zb) continue;
      const l = Math.hypot(bx - ax, bz - az);
      kvader(K.kamen, l + 0.7, 0.75, 1.15, (ax + bx) / 2, g + 0.4 + h + 1.05, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax));
      if (r() < 0.6) kamen(K.mach, l * 0.3, (ax + bx) / 2, g + h + 1.9, (az + bz) / 2, 0.22);
    }
  };

  // skalna veza v mori / na pobrezi: vrstvy sivomodrej skaly, zelena capica
  const vezaSkaly = (x, z, h = 12, polomer = 4, { y = null, capica = true, kol = true } = {}) => {
    const g = y ?? Math.min(vyska(x, z), 0) - 1.2, n = Math.max(3, Math.round(h / 2.6)), hv = (h - g) / n;
    let ox = 0, oz = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, rr = polomer * (1 - 0.45 * t) * (0.85 + r() * 0.3), f = [K.skala, K.skala2, K.skala3][Math.floor(r() * 3)];
      daj(f, new THREE.CylinderGeometry(rr * (0.78 + r() * 0.2), rr, hv * 1.18, 7), matica(x + ox, g + hv * (i + 0.5), z + oz, (r() - 0.5) * 0.12, r() * 6.3, (r() - 0.5) * 0.12));
      if (r() < 0.5) kamen(f, rr * 0.55, x + ox + (r() - 0.5) * rr * 1.7, g + hv * (i + 0.4), z + oz + (r() - 0.5) * rr * 1.7, 0.8);
      ox += (r() - 0.5) * polomer * 0.22; oz += (r() - 0.5) * polomer * 0.22;
    }
    if (capica) {
      kamen(K.trava, polomer * 0.6, x + ox, h + 0.05, z + oz, 0.32);
      for (let i = 0; i < 6; i++) kamen(i % 2 ? K.mach : K.mach2, polomer * 0.2, x + ox + (r() - 0.5) * polomer, h + 0.35, z + oz + (r() - 0.5) * polomer, 0.8);
      liana(x + ox + polomer * 0.5, h, z + oz, 2 + r() * 3);
    }
    for (let i = 0; i < 5; i++) { const a = r() * 6.3; kamen(K.skala2, 0.7 + r() * 1.3, x + Math.cos(a) * polomer * 1.15, -0.2, z + Math.sin(a) * polomer * 1.15, 0.8); }
    if (kol) kolizia(x, z, polomer * 0.95);
  };

  // balvany sivomodrej skaly na brehu (bez zberu)
  const skaliska = (x, z, polomer, n, mierka = 1.6) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.3, d = Math.sqrt(r()) * polomer, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, m = mierka * (0.35 + r() * 0.9);
      kamen([K.skala, K.skala2, K.skala3][i % 3], m, px, vyska(px, pz) + m * 0.2, pz, 0.6 + r() * 0.6);
      if (m > mierka * 0.9 && vyska(px, pz) > -0.5) kolizia(px, pz, m * 0.85, { yMax: vyska(px, pz) + m });
    }
  };

  // farebne koralove zahradky pod vodou (hustejsie okolo ruin, nez ich generuje more.js)
  const koraly = (cx, cz, polomer, n) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.3, d = Math.sqrt(r()) * polomer, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, g = vyska(x, z);
      if (g > -1.3) continue;
      const f = KORALY[Math.floor(r() * KORALY.length)], m = Math.min(0.55 + r() * 0.8, -g * 0.42), typ = r();
      if (typ < 0.4) for (let k = 0; k < 4; k++) daj(f, new THREE.CylinderGeometry(0.05 * m, 0.13 * m, 1.1 * m, 5).translate(0, 0.55 * m, 0), matica(x, g - 0.05, z, (r() - 0.5) * 1.2, r() * 6.3, (r() - 0.5) * 1.2));
      else if (typ < 0.7) kamen(f, 0.55 * m, x, g + 0.18 * m, z, 0.65);
      else if (typ < 0.85) daj(f, new THREE.CircleGeometry(0.8 * m, 9, 0, Math.PI), matica(x, g, z, 0, r() * 6.3));
      else for (let k = 0; k < 5; k++) daj(k % 2 ? 0x4fa84a : 0x6fbf50, new THREE.ConeGeometry(0.09, 1.6 * m, 4).translate(0, 0.8 * m, 0), matica(x + (r() - 0.5), g - 0.05, z + (r() - 0.5), (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4));
    }
  };

  // sladkovodne jazierko / bazen s leknami (rovina vo vyske y)
  const jazierko = (x, z, polomer, y) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(polomer, 28).rotateX(-Math.PI / 2), Q.mat(0x37c4c0, { transparent: true, opacity: 0.74, roughness: 0.12, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.castShadow = false; objekty.push(m);
    for (let i = 0; i < polomer * 1.4; i++) {
      const a = r() * 6.3, d = Math.sqrt(r()) * polomer * 0.85, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      valec(K.mach, 0.35 + r() * 0.25, 0.35, 0.05, px, y + 0.05, pz, 9);
      if (r() < 0.3) kamen(r() < 0.5 ? 0xff9bd2 : 0xfff0f6, 0.18, px, y + 0.16, pz, 0.7);
    }
  };

  const hotovo = () => {
    for (const [f, geo] of kusy) {
      const g = mergeGeometries(geo);
      g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, Q.mat(f, SVIETI[f] ? { flatShading: true, emissive: f, emissiveIntensity: SVIETI[f] } : { flatShading: true, side: THREE.DoubleSide }));
      if (SVIETI[f] || KORALY.includes(f)) m.castShadow = false;
      objekty.push(m);
    }
    return { objekty, kolizie };
  };

  return { r, daj, matica, kvader, valec, kamen, kolizia, liana, stlp, lezStlp, mur, obluk, schody, dlazba, hlava, socha, obelisk, stela, misa, truhla, nadoby, sutina, chram, rotunda, vezaSkaly, skaliska, koraly, jazierko, hotovo };
}
