// Rekvizity oblasti Zapad - Opustene osady (pasmo 4, ostrovy p4z_*.js): chatrce na koloch, mola, siete, cluny,
// ohnute palmy, sivomodre skaly... Vsetko sa na konci zluci do 1 siete na material (malo vykresleni).
// Pouzitie v pamiatky(P):  const S = stavitel(P); S.chata({...}); S.molo(...); return S.hotovo();
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './pomoc.js';

// spolocna paleta ostrovov: sviezo zelena trava, biely piesok, sivomodre skaly
export const FARBY = { tr: [0x72c63c, 0x4faa34], piesok: 0xf4e9cb, skala: 0x7b8d9d, hl: 0xb89a66, hlPrah: 0.42, plaz: 1.2 };

// linearne farby (teren pocita v linearnom priestore)
const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const CIERNY = lin(0x41424c), SVIEZA = lin(0x68c238);
const zmes = (c, ciel, w) => { c.r += (ciel[0] - c.r) * w; c.g += (ciel[1] - c.g) * w; c.b += (ciel[2] - c.b) * w; };
// uprava farby terenu: zelene miesta ostanu sviezo zelene aj na kopcoch, cierne (0..1) = sopecny cierny piesok
export function farbaZapad(f, cierne = 0) {
  const t = f.trava;
  if (t.g > t.r * 1.15 && t.g > t.b * 1.15) zmes(t, SVIEZA, 0.35);
  if (cierne > 0) zmes(f.piesok, CIERNY, cierne);
}

// ---------- pochodzne podlahy (mola, podlahy chatrci) ----------
// obdlznik { x, z, u (natocenie), a (polovica sirky, lokalne x), b (polovica dlzky, lokalne z), y }; vsetko lokalne k ostrovu.
// Rovnake suradnice ako S.chata / S.molo; hra ich cita z pola `podlahy` ostrova (stavba.js: vyskaPodlahy).
export function usek(ax, az, bx, bz, sirka, y) {
  return { x: (ax + bx) / 2, z: (az + bz) / 2, u: Math.atan2(bx - ax, bz - az), a: sirka / 2, b: Math.hypot(bx - ax, bz - az) / 2 + 0.15, y };
}
export const podlahaChaty = c => ({ x: c.x, z: c.z, u: c.u || 0, a: (c.w || 4.4) / 2 + 0.15, b: (c.d || 4) / 2 + 0.15, y: c.y });

export function stavitel(P, seed = 7) {
  const T = P.THREE, r = rng(seed);
  const K = new Map(), kol = [];
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), HORE = new T.Vector3(0, 1, 0);
  const daj = (mat, g, m4) => {
    if (m4) g.applyMatrix4(m4);
    if (g.index) g = g.toNonIndexed();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!K.has(mat)) K.set(mat, []);
    K.get(mat).push(g);
  };
  const kus = (mat, g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
    daj(mat, g, M.compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz)));
  const tyc = (mat, ax, ay, az, bx, by, bz, rad, seg = 5, rad2 = rad) => {
    V.set(bx - ax, by - ay, bz - az);
    const l = V.length();
    if (l < 0.01) return;
    const g = new T.CylinderGeometry(rad2, rad, l, seg, 1).translate(0, l / 2, 0);
    daj(mat, g, M.compose(new T.Vector3(ax, ay, az), Q.setFromUnitVectors(HORE, V.normalize()), new T.Vector3(1, 1, 1)));
  };
  const doska = (mat, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => kus(mat, new T.BoxGeometry(sx, sy, sz), x, y, z, rx, ry, rz);

  const m = {
    drevo: P.mat(0x8a6a48), drevoT: P.mat(0x5e4532), drevoS: P.mat(0xb3a48c), sive: P.mat(0x93887a),
    slama: P.mat(0xcfae5c, { side: T.DoubleSide }), slama2: P.mat(0xa98a44, { side: T.DoubleSide }),
    lano: P.mat(0xe0cfa2), siet: P.mat(0x4f7d78), korok: P.mat(0xd8863e),
    skala: P.mat(0x7f92a3, { flatShading: true }), skalaT: P.mat(0x5c6b7c, { flatShading: true }), cadic: P.mat(0x3d424e, { flatShading: true }),
    kmen: P.mat(0x9a7a52, { flatShading: true }), listy: P.mat(0x4fae34, { side: T.DoubleSide, flatShading: true }),
    listy2: P.mat(0x7cc83e, { side: T.DoubleSide, flatShading: true }),
    plachta: P.mat(0xe8dcc0, { side: T.DoubleSide }), cervena: P.mat(0xb5503c, { side: T.DoubleSide }),
    modra: P.mat(0x2f86a0), biela: P.mat(0xe9e2cf), uhlie: P.mat(0x2a2422), kov: P.mat(0x4a4e57, { roughness: 0.55, metalness: 0.4 }),
    pergamen: P.mat(0xe6d3a2), atrament: P.mat(0x5a2f14), zlato: P.mat(0xe0b23e, { roughness: 0.4, metalness: 0.6 }),
    svetlo: P.mat(0xffd27a, { emissive: 0xffa838, emissiveIntensity: 2 }),
  };

  // suradnice v ramci otocenej veci (stred cx, cz, natocenie u): lokalne (a = doprava, b = dopredu) -> ostrov
  const ram = (cx, cz, u) => { const c = Math.cos(u), s = Math.sin(u); return (a, b) => [cx + a * c + b * s, cz - a * s + b * c]; };
  const kruh = (x, z, rad, navyse) => kol.push(navyse ? [x, z, rad, navyse] : [x, z, rad]);

  // ---------- drobnosti ----------
  function sud(x, z, y = P.vyska(x, z), lezi = false) {
    const g = new T.CylinderGeometry(0.34, 0.34, 0.85, 9, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1.14 - Math.abs(p.getY(i)) * 0.32; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals();
    kus(m.drevo, g, x, y + (lezi ? 0.34 : 0.43), z, lezi ? Math.PI / 2 : 0, r() * 6.28, 0);
    if (!lezi) for (const v of [0.2, 0.66]) kus(m.kov, new T.TorusGeometry(0.375, 0.025, 4, 10), x, y + v, z, Math.PI / 2);
  }
  function debna(x, z, y = P.vyska(x, z), s = 0.7, ry = r() * 6.28) {
    doska(m.drevo, x, y + s / 2, z, s, s, s, ry);
    doska(m.drevoT, x, y + s / 2, z, s * 1.04, s * 0.12, s * 1.04, ry);
    doska(m.drevoT, x, y + s - 0.02, z, s * 1.06, 0.07, s * 1.06, ry);
  }
  function truhlica(x, z, u = 0, y = P.vyska(x, z)) {
    doska(m.drevoT, x, y + 0.3, z, 1.2, 0.6, 0.7, u);
    kus(m.drevo, new T.CylinderGeometry(0.35, 0.35, 1.2, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), x, y + 0.6, z, 0, u, 0);
    const R = ram(x, z, u);
    for (const a of [-0.42, 0.42]) { const [px, pz] = R(a, 0); doska(m.zlato, px, y + 0.42, pz, 0.09, 0.86, 0.74, u); }
    const [zx, zz] = R(0, 0.37); doska(m.zlato, zx, y + 0.52, zz, 0.2, 0.22, 0.06, u);
    kruh(x, z, 0.7);
  }
  function lampa(x, y, z) {
    kus(m.svetlo, new T.SphereGeometry(0.13, 6, 4), x, y, z);
    kus(m.kov, new T.ConeGeometry(0.2, 0.16, 6), x, y + 0.18, z);
  }
  function ohnisko(x, z, klady = true) {
    const y = P.vyska(x, z);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * 6.283;
      kus(i % 3 ? m.skala : m.skalaT, new T.DodecahedronGeometry(0.22 + r() * 0.07, 0), x + Math.cos(a) * 0.75, y + 0.08, z + Math.sin(a) * 0.75, r() * 3, r() * 3);
    }
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; tyc(m.uhlie, x + Math.cos(a) * 0.55, y + 0.05, z + Math.sin(a) * 0.55, x - Math.cos(a) * 0.25, y + 0.25, z - Math.sin(a) * 0.25, 0.07); }
    if (klady) {
      tyc(m.drevoT, x - 1.7, y + 0.2, z - 0.9, x - 1.6, y + 0.2, z + 1, 0.2, 7);
      tyc(m.drevoT, x + 0.6, y + 0.2, z + 1.8, x + 2.1, y + 0.2, z + 0.7, 0.2, 7);
    }
    kruh(x, z, 0.9);
  }
  // susiak s rybami: dve A-ka a zrd
  function susiak(x, z, u = 0, dlzka = 3.4) {
    const R = ram(x, z, u), y = P.vyska(x, z);
    for (const s of [-1, 1]) {
      const [tx, tz] = R(s * dlzka / 2, 0);
      for (const k of [-0.55, 0.55]) { const [px, pz] = R(s * dlzka / 2, k); tyc(m.drevo, px, P.vyska(px, pz) - 0.2, pz, tx, y + 1.85, tz, 0.055); }
      kruh(tx, tz, 0.35);
    }
    const [ax, az] = R(-dlzka / 2 - 0.2, 0), [bx, bz] = R(dlzka / 2 + 0.2, 0);
    tyc(m.drevoS, ax, y + 1.82, az, bx, y + 1.82, bz, 0.045);
    const n = Math.floor(dlzka / 0.42);
    for (let i = 0; i < n; i++) {
      const [px, pz] = R(-dlzka / 2 + 0.35 + i * 0.4, 0);
      tyc(m.lano, px, y + 1.5, pz, px, y + 1.82, pz, 0.01, 3);
      kus(m.drevoS, new T.ConeGeometry(0.09, 0.5, 5).scale(1, 1, 0.35), px, y + 1.26, pz, Math.PI, u, 0, 0.8 + r() * 0.35);
    }
  }
  // susiaca sa siet na dvoch koloch (trochu prevesena)
  function siet(x, z, u = 0, dlzka = 5, vys = 1.9) {
    const R = ram(x, z, u), y = P.vyska(x, z), NX = Math.round(dlzka / 0.34), NY = 6;
    for (const s of [-1, 1]) {
      const [px, pz] = R(s * dlzka / 2, 0);
      tyc(m.drevo, px, P.vyska(px, pz) - 0.3, pz, px + (r() - 0.5) * 0.25, y + vys + 0.35, pz + (r() - 0.5) * 0.25, 0.09, 6, 0.06);
      kruh(px, pz, 0.3);
    }
    const bod = (i, j) => {
      const t = i / NX, prehyb = Math.sin(t * Math.PI), [px, pz] = R((t - 0.5) * dlzka, Math.sin(t * 9 + j) * 0.05 + prehyb * 0.22 * (1 - j / NY));
      return [px, y + vys - j / NY * (vys - 0.45) - prehyb * (0.22 + j * 0.02), pz];
    };
    for (let j = 0; j <= NY; j++) for (let i = 0; i < NX; i++) tyc(j ? m.siet : m.lano, ...bod(i, j), ...bod(i + 1, j), j ? 0.012 : 0.03, 3);
    for (let i = 0; i <= NX; i++) for (let j = 0; j < NY; j++) tyc(m.siet, ...bod(i, j), ...bod(i + (i < NX && j % 2 ? 0.4 : 0), j + 1), 0.011, 3);
    for (let i = 1; i < NX; i += 3) kus(m.korok, new T.SphereGeometry(0.1, 6, 4), ...bod(i, 0));
  }

  // trup maleho rybarskeho clna ako loft cez priecne rezy
  function trup(d, s, h, diera) {
    const N = 12, J = 6, v = [];
    const bod = (i, j) => {
      const t = i / N * 2 - 1, w = s / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.2)), 0.7) + 0.04, a = (j / J - 0.5) * Math.PI;
      return [Math.sin(a) * w, h * (1 - Math.cos(a) * (1 - 0.35 * t * t * t * t)) + 0.22 * t * t * t * t, t * d / 2];
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < J; j++) {
      if (diera && i > 5 && i < 9 && j > 0 && j < 3) continue;
      v.push(...bod(i, j), ...bod(i + 1, j), ...bod(i + 1, j + 1), ...bod(i, j), ...bod(i + 1, j + 1), ...bod(i, j + 1));
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return { g, bod, N, J };
  }
  const dvojstranne = new Map();
  const obojstr = mat => { if (!dvojstranne.has(mat)) { const k = mat.clone(); k.side = T.DoubleSide; dvojstranne.set(mat, k); } return dvojstranne.get(mat); };
  // clun na plazi alebo na vode: u = natocenie, naklon = prevratenie na bok, y = spodok kylu
  function clun(x, z, u = 0, { d = 4.6, s = 1.5, naklon = 0.18, y, farba = m.modra, diera = false, hore = false } = {}) {
    y ??= Math.max(P.vyska(x, z), -0.15);
    const h = 0.62, { g, bod, N, J } = trup(d, s, h, diera);
    const mx = new T.Matrix4().compose(new T.Vector3(x, y + (hore ? h : 0.02), z), Q.setFromEuler(E.set(0, u, naklon + (hore ? Math.PI : 0), 'YXZ')), new T.Vector3(1, 1, 1));
    const lok = (mat, geo) => daj(mat, geo, mx);
    lok(obojstr(farba), g);
    const tycL = (mat, a, b, rad) => {
      const av = new T.Vector3(...a), bv = new T.Vector3(...b), dir = bv.clone().sub(av), l = dir.length();
      const gg = new T.CylinderGeometry(rad, rad, l, 5, 1).translate(0, l / 2, 0);
      gg.applyMatrix4(new T.Matrix4().compose(av, new T.Quaternion().setFromUnitVectors(HORE, dir.normalize()), new T.Vector3(1, 1, 1)));
      lok(mat, gg);
    };
    for (const j of [0, J]) for (let i = 0; i < N; i++) tycL(m.biela, bod(i, j), bod(i + 1, j), 0.055);
    for (let i = 0; i < N; i++) tycL(m.drevoT, bod(i, J / 2), bod(i + 1, J / 2), 0.05);
    for (const t of [-0.28, 0.05, 0.36]) lok(m.drevo, new T.BoxGeometry(s * 0.84, 0.07, 0.28).translate(0, h - 0.14, t * d));
    for (const k of [-d * 0.3, 0, d * 0.3]) { const [px, pz] = ram(x, z, u)(0, k); kruh(px, pz, s * 0.5); }
  }
  function veslo(ax, ay, az, bx, by, bz) {
    tyc(m.drevoS, ax, ay, az, bx, by, bz, 0.045);
    V.set(bx - ax, by - ay, bz - az).normalize();
    const g = new T.BoxGeometry(0.28, 0.75, 0.05);
    daj(m.drevo, g, M.compose(new T.Vector3(bx, by, bz), Q.setFromUnitVectors(HORE, V), new T.Vector3(1, 1, 1)));
  }

  // ---------- molo: dosky napriec, nosne tramy, koly po dno; lode cez neho neprejdu ----------
  function molo(ax, az, bx, bz, sirka, y, { chybaju = 0.05, zabradlie = false } = {}) {
    const dl = Math.hypot(bx - ax, bz - az), u = Math.atan2(bx - ax, bz - az), R = ram(ax, az, u);
    const n = Math.floor(dl / 0.34);
    for (let i = 0; i <= n; i++) {
      if (i > 2 && i < n - 2 && r() < chybaju) continue;
      const [px, pz] = R((r() - 0.5) * 0.12, i / n * dl);
      doska(i % 7 === 3 ? m.drevoS : r() < 0.5 ? m.sive : m.drevo, px, y - 0.05, pz, sirka + r() * 0.15, 0.08, 0.29, u + (r() - 0.5) * 0.04);
    }
    for (const s of [-1, 1]) {
      const [px, pz] = R(s * sirka * 0.38, 0), [qx, qz] = R(s * sirka * 0.38, dl);
      tyc(m.drevoT, px, y - 0.18, pz, qx, y - 0.18, qz, 0.09);
      const st = Math.max(1, Math.round(dl / 3));
      for (let i = 0; i <= st; i++) {
        const [kx, kz] = R(s * (sirka / 2 + 0.05), i / st * dl), dno = P.vyska(kx, kz), vrch = y + (i % 2 ? 0.55 : 0.12) + (zabradlie ? 0.8 : 0);
        tyc(m.drevoT, kx, Math.min(dno, y) - 0.6, kz, kx + (r() - 0.5) * 0.1, vrch, kz, 0.13, 6, 0.1);
        if (dno < -0.4) kruh(kx, kz, 0.45, { lenLode: true });
      }
      if (zabradlie) { const [a0, b0] = R(s * (sirka / 2 + 0.05), 0), [a1, b1] = R(s * (sirka / 2 + 0.05), dl); tyc(m.lano, a0, y + 0.82, b0, a1, y + 0.82, b1, 0.035, 4); }
    }
    for (let t = 1; t < dl; t += 1.4) { const [px, pz] = R(0, t); if (P.vyska(px, pz) < -0.4) kruh(px, pz, sirka * 0.4, { lenLode: true }); }
  }

  // ---------- chatrc na koloch ----------
  // c = { x, z, u, y (vyska podlahy), w, d, stav: 'cela' | 'deravá' | 'zrutena', dvere: 'predok'|'zadok'|'bok' }; predok = lokalne +z
  function chata(c) {
    const { x, z, u = 0, y, w = 4.4, d = 4, stav = 'cela', dvere = 'predok', lampaSvieti = false } = c;
    const R = ram(x, z, u), W = w / 2, D = d / 2, H = 2.25;
    const tycC = (mat, a, ya, b, a2, yb, b2, rad, seg) => { const [px, pz] = R(a, b), [qx, qz] = R(a2, b2); tyc(mat, px, ya, pz, qx, yb, qz, rad, seg); };
    // podlaha z dosiek, tramy, koly (sikme vystuze)
    for (let b = -D; b <= D; b += 0.36) { const [px, pz] = R((r() - 0.5) * 0.12, b); doska(r() < 0.5 ? m.drevo : m.sive, px, y - 0.05, pz, w + 0.2, 0.08, 0.32, u); }
    for (const a of [-W, 0, W]) tycC(m.drevoT, a, y - 0.18, -D, a, y - 0.18, D, 0.1);
    for (const [a, b] of [[-W, -D], [W, -D], [-W, D], [W, D], [-W, 0], [W, 0]]) {
      const [px, pz] = R(a, b), g = P.vyska(px, pz);
      tyc(m.drevoT, px, Math.min(g, y) - 0.6, pz, px, y + (stav === 'zrutena' ? 0.5 + r() * 1.6 : b ? H : 0.1), pz, 0.14, 6, 0.11);
    }
    if (y - P.vyska(x, z) > 1.1) for (const a of [-W, W]) tycC(m.drevoT, a, Math.max(P.vyska(...R(a, -D)) + 0.1, y - 1.9), -D, a, y - 0.2, D, 0.05);
    // steny zo zvislych dosiek, dvere a okna
    const stena = (a0, b0, a1, b1, otvor, okno) => {
      const l = Math.hypot(a1 - a0, b1 - b0), n = Math.round(l / 0.27);
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = a0 + (a1 - a0) * t, b = b0 + (b1 - b0) * t, s = (t - 0.5) * l;
        if (otvor && Math.abs(s) < 0.75) continue;
        if (stav === 'zrutena' && r() < 0.72) continue;
        if (stav === 'deravá' && r() < 0.14) continue;
        const mat = r() < 0.55 ? m.drevo : r() < 0.6 ? m.sive : m.drevoS;
        const vys = stav === 'zrutena' ? 0.3 + r() * 1.3 : H - r() * 0.1;
        const [px, pz] = R(a, b), uu = u + (a0 === a1 ? Math.PI / 2 : 0), naklon = stav === 'cela' ? 0 : (r() - 0.5) * 0.12;
        if (okno && Math.abs(s) < 0.6 && stav !== 'zrutena') {
          doska(mat, px, y + 0.45, pz, 0.24, 0.9, 0.07, uu);
          doska(mat, px, y + 2.02, pz, 0.24, 0.4, 0.07, uu);
        } else doska(mat, px, y + vys / 2, pz, 0.24, vys, 0.07, uu, 0, naklon);
      }
      if (stav !== 'zrutena') for (const yy of [0.5, 1.9]) {
        if (otvor && yy < 1.9) continue;
        tycC(m.drevoT, a0, y + yy, b0, a1, y + yy, b1, 0.045, 4);
      }
      const k = Math.ceil(l / 0.6);
      for (let i = 0; i <= k; i++) {
        const t = i / k, s = (t - 0.5) * l;
        if (otvor && Math.abs(s) < 0.95) continue;
        kruh(...R(a0 + (a1 - a0) * t, b0 + (b1 - b0) * t), 0.22);
      }
    };
    stena(-W, D, W, D, dvere === 'predok', dvere !== 'predok');
    stena(-W, -D, W, -D, dvere === 'zadok', dvere !== 'zadok');
    stena(-W, -D, -W, D, dvere === 'bok', true);
    stena(W, -D, W, D, false, true);
    // sedlova strecha zo slamy (2 sikme plochy po pasoch) + krokvy
    const hreben = y + H + 1.35, okap = y + H - 0.05, presah = 0.55;
    if (stav !== 'zrutena') {
      for (const s of [-1, 1]) {
        const uhol = Math.atan2(hreben - okap, W + presah), dlS = Math.hypot(hreben - okap, W + presah);
        for (let k = 0; k < 4; k++) {
          const t = (k + 0.5) / 4, yy = hreben - (hreben - okap) * t + k % 2 * 0.03;
          for (let j = 0; j < 4; j++) {
            if (stav === 'deravá' && r() < 0.28) continue;
            const b = -D - 0.35 + (j + 0.5) * (d + 0.7) / 4, [px, pz] = R(s * (W + presah) * t, b);
            doska((k + j) % 2 ? m.slama : m.slama2, px, yy + 0.05, pz, dlS / 4 + 0.14, 0.09, (d + 0.7) / 4 + 0.03, u, 0, -s * uhol);
          }
        }
        for (const b of [-D, 0, D]) tycC(m.drevoT, 0, hreben - 0.05, b, s * (W + presah), okap - 0.05, b, 0.06);
      }
      tycC(m.drevoT, 0, hreben + 0.04, -D - 0.45, 0, hreben + 0.04, D + 0.45, 0.1);
      for (const b of [-D, D]) for (let a = -W + 0.2; a < W; a += 0.28) {     // stity
        const vys = (1 - Math.abs(a) / (W + presah)) * (hreben - okap) - 0.12;
        if (vys > 0.1 && !(stav === 'deravá' && r() < 0.25)) { const [px, pz] = R(a, b); doska(m.drevo, px, y + H - 0.05 + vys / 2, pz, 0.25, vys, 0.06, u); }
      }
    } else {
      // spadnuta strecha: dve plochy opreté o zem + holé krokvy
      const [px, pz] = R(W * 0.4, 0.2);
      doska(m.slama2, px, y + 0.75, pz, w * 0.8, 0.1, d * 0.8, u, 0.12, 0.42);
      for (let i = 0; i < 5; i++) tycC(m.drevoT, -W + r() * w, y + 0.1, -D + r() * d, -W + r() * w, y + 0.5 + r() * 1.6, -D + r() * d, 0.07);
    }
    // vybavenie: lehatko, sud, polica
    const [lx, lz] = R(W - 0.6, -D + 1.2);
    doska(m.drevoT, lx, y + 0.28, lz, 0.85, 0.18, 1.9, u);
    doska(stav === 'cela' ? m.plachta : m.sive, lx, y + 0.41, lz, 0.8, 0.09, 1.7, u);
    sud(...R(-W + 0.55, -D + 0.55), y);
    if (stav === 'cela') debna(...R(-W + 0.5, D - 0.65), y, 0.55, u);
    if (lampaSvieti) { const [px, pz] = R(0.95, D + 0.15); lampa(px, y + 1.8, pz); }
  }

  // rebrik / schodiky z podlahy dolu na zem
  function rebrik(ax, ay, az, bx, bz) {
    const g = P.vyska(bx, bz), dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, ox = -dz / l * 0.35, oz = dx / l * 0.35;
    for (const s of [-1, 1]) tyc(m.drevoT, ax + ox * s, ay + 0.1, az + oz * s, bx + ox * s, g - 0.1, bz + oz * s, 0.055);
    for (let i = 1; i < 6; i++) { const t = i / 6, px = ax + dx * t, pz = az + dz * t, py = ay + (g - ay) * t; tyc(m.drevo, px + ox, py, pz + oz, px - ox, py, pz - oz, 0.04, 4); }
  }

  // ---------- veterna (ohnuta) palma: kmen sa ohyba po vetre (smer = uhol v rovine xz, 0 = +x), listy vlaju jednym smerom ----------
  function palmaOhnuta(x, z, vys = 6, smer = 0.2, sila = 0.55) {
    const y = P.vyska(x, z);
    if (y < 0.5) return;
    const s = smer + (r() - 0.5) * 0.35, cs = Math.cos(s), sn = Math.sin(s), ohyb = vys * sila * (0.8 + r() * 0.4);
    const bod = t => [x + cs * ohyb * t * t, y - 0.2 + vys * (t - 0.18 * t * t) / 0.82, z + sn * ohyb * t * t];
    const N = 6;
    for (let i = 0; i < N; i++) {
      const r0 = 0.3 - i * 0.028;
      tyc(i % 2 ? m.kmen : m.drevo, ...bod(i / N), ...bod((i + 1.04) / N), r0, 6, r0 - 0.045);
    }
    const [vx, vy, vz] = bod(1);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.283 + r() * 0.5;
      // list: smer okolo koruny, silne potiahnuty po vetre
      const lx = Math.cos(a) * 1.1 + cs * 1.7, lz = Math.sin(a) * 1.1 + sn * 1.7, ln = Math.hypot(lx, lz) || 1;
      const dl = (1.9 + r() * 1.1) * Math.min(1.2, vys / 5.5) * (0.55 + ln / 4), dx = lx / ln, dz = lz / ln;
      const v = [], SEG = 5, zdvih = 0.5 + r() * 0.7;
      const rez = k => {
        const t = k / SEG, w = Math.sin(Math.PI * (t * 0.85 + 0.08)) * 0.42, py = vy + zdvih * Math.sin(t * 2.4) - 1.3 * t * t;
        const px = vx + dx * dl * t, pz = vz + dz * dl * t;
        return [[px - dz * w, py - w * 0.45, pz + dx * w], [px, py, pz], [px + dz * w, py - w * 0.45, pz - dx * w]];
      };
      for (let k = 0; k < SEG; k++) {
        const A = rez(k), B = rez(k + 1);
        for (const j of [0, 1]) v.push(...A[j], ...B[j], ...B[j + 1], ...A[j], ...B[j + 1], ...A[j + 1]);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
      daj(i % 3 ? m.listy : m.listy2, g);
    }
    for (let i = 0; i < 3; i++) kus(m.drevoT, new T.SphereGeometry(0.2, 6, 5), vx + Math.cos(i * 2.1) * 0.25, vy - 0.22, vz + Math.sin(i * 2.1) * 0.25);
    kruh(x, z, 0.36);
  }
  // viac ohnutych paliem v kruhu
  function haj(cx, cz, polomer, pocet, smer, sila = 0.55) {
    const umiestnene = [];
    for (let i = 0; i < pocet * 4 && umiestnene.length < pocet; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * polomer, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (P.vyska(x, z) < 0.8 || umiestnene.some(q => Math.hypot(q[0] - x, q[1] - z) < 4)) continue;
      umiestnene.push([x, z]);
      palmaOhnuta(x, z, 4 + r() * 3.5, smer, sila);
    }
  }

  // ---------- sivomodre skaly ----------
  function balvan(x, z, s, { mat, y, vyska = 1, kolizia = true } = {}) {
    const g = new T.DodecahedronGeometry(1, 0), p = g.attributes.position, f = 3.1 + r() * 5;
    for (let i = 0; i < p.count; i++) {
      const k = 0.82 + 0.34 * Math.abs(Math.sin(p.getX(i) * f + p.getY(i) * 2.3 * f + p.getZ(i) * 4.1));
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    kus(mat ?? (r() < 0.65 ? m.skala : m.skalaT), g, x, y ?? P.vyska(x, z) + s * vyska * 0.35, z, (r() - 0.5) * 0.3, r() * 6.28, (r() - 0.5) * 0.3, s, s * vyska, s);
    if (kolizia && s > 0.8) kruh(x, z, s * 0.85);
  }
  // skupina cadicovych stlpov
  function stlpy(cx, cz, pocet, polomer, vys) {
    for (let i = 0; i < pocet; i++) {
      const a = i * 2.399, d = polomer * Math.sqrt((i + 0.5) / pocet), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const g = P.vyska(x, z), h = vys * (1 - d / polomer * 0.7) * (0.7 + r() * 0.6), rad = 0.75 + r() * 0.35;
      tyc(r() < 0.6 ? m.cadic : m.skalaT, x, Math.max(g, -3) - 1, z, x + (r() - 0.5) * 0.2, Math.max(g, 0) + h, z + (r() - 0.5) * 0.2, rad, 6, rad * 0.93);
      kruh(x, z, rad * 0.9);
    }
  }
  // kamenna mohyla (znacka cesty)
  function mohyla(x, z, n = 4) {
    let y = P.vyska(x, z);
    for (let i = 0; i < n; i++) {
      const s = 0.55 - i * 0.09;
      balvan(x + (r() - 0.5) * 0.12, z + (r() - 0.5) * 0.12, s, { y: y + s * 0.34, vyska: 0.6, kolizia: false });
      y += s * 0.66;
    }
    kruh(x, z, 0.55);
  }
  // hrob stroskotanca: kopcek z kamenov a kriz z dvoch dosiek alebo zapichnute veslo
  function hrob(x, z, u = 0, sVeslom = false) {
    const R = ram(x, z, u), y = P.vyska(x, z);
    for (let i = 0; i < 6; i++) { const [px, pz] = R((i % 2 - 0.5) * 0.45, 0.35 + Math.floor(i / 2) * 0.45); balvan(px, pz, 0.28, { vyska: 0.7, kolizia: false }); }
    if (sVeslom) veslo(x, y - 0.3, z, x + (r() - 0.5) * 0.3, y + 1.7, z + (r() - 0.5) * 0.3);
    else { doska(m.drevoS, x, y + 0.6, z, 0.12, 1.3, 0.08, u, 0, (r() - 0.5) * 0.18); doska(m.drevoS, x, y + 0.95, z, 0.75, 0.11, 0.09, u, 0, (r() - 0.5) * 0.22); }
    kruh(x, z, 0.3);
  }
  // kolikovy plot po lomenej ciare, miestami spadnuty
  function plot(body, vynechaj = 0.18) {
    for (let i = 1; i < body.length; i++) {
      const [ax, az] = body[i - 1], [bx, bz] = body[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.1));
      let prev = null;
      for (let k = 0; k <= n; k++) {
        if (r() < vynechaj) { prev = null; continue; }
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, g = P.vyska(x, z);
        tyc(m.drevoS, x, g - 0.2, z, x + (r() - 0.5) * 0.18, g + 0.85 + r() * 0.25, z + (r() - 0.5) * 0.18, 0.07);
        if (prev) { tyc(m.drevo, prev[0], prev[1] + 0.45, prev[2], x, g + 0.45, z, 0.035, 4); }
        prev = [x, g, z];
      }
    }
  }
  // stlp s potrhanou zastavou / signalnou plachtou
  function zastava(x, z, vys = 5, mat = m.cervena, smer = 0.2) {
    const y = P.vyska(x, z);
    tyc(m.drevo, x, y - 0.4, z, x, y + vys, z, 0.12, 6, 0.07);
    for (let i = 0; i < 4; i++) {
      const t = 0.3 + i * 0.42, h = 0.95 - i * 0.18;
      doska(mat, x + Math.cos(smer) * t, y + vys - 0.55 - i * 0.07 + Math.sin(i * 2) * 0.08, z + Math.sin(smer) * t, 0.44, h, 0.03, -smer + Math.sin(i * 2.3) * 0.3);
    }
    kruh(x, z, 0.25);
  }
  // mapa: pergamen s pobrezim, trasou a krizikom; stoji zvisle, lic smerom +z po otoceni o u
  function mapaNaStene(x, y, z, u, w = 2.4, h = 1.6) {
    const R = ram(x, z, u);
    doska(m.drevoT, x, y, z, w + 0.18, h + 0.18, 0.08, u);
    const [px, pz] = R(0, 0.05); doska(m.pergamen, px, y, pz, w, h, 0.04, u);
    const ciara = (mat, a0, b0, a1, b1, rad = 0.014) => { const [x0, z0] = R(a0 * w, 0.085), [x1, z1] = R(a1 * w, 0.085); tyc(mat, x0, y + b0 * h, z0, x1, y + b1 * h, z1, rad, 4); };
    const ostrovcek = (a, b, rr) => { let p = null; for (let i = 0; i <= 9; i++) { const f = i / 9 * 6.283, k = rr * (1 + 0.35 * Math.sin(i % 9 * 2.7 + a * 20)); const q = [a + Math.cos(f) * k, b + Math.sin(f) * k * 1.3]; if (p) ciara(m.atrament, ...p, ...q); p = q; } };
    ostrovcek(-0.32, 0.18, 0.09); ostrovcek(-0.08, -0.2, 0.07); ostrovcek(0.2, 0.12, 0.11); ostrovcek(-0.34, -0.24, 0.05); ostrovcek(0.38, -0.22, 0.06);
    const trasa = [[-0.32, 0.04], [-0.24, -0.1], [-0.12, -0.12], [0.02, -0.05], [0.08, 0.03], [0.17, 0.0], [0.27, -0.08], [0.33, -0.18]];
    for (let i = 1; i < trasa.length; i++) { const [a0, b0] = trasa[i - 1], [a1, b1] = trasa[i]; ciara(m.cervena, a0, b0, (a0 + a1) / 2, (b0 + b1) / 2, 0.018); }
    ciara(m.cervena, 0.34, -0.17, 0.43, -0.28, 0.025); ciara(m.cervena, 0.43, -0.17, 0.34, -0.28, 0.025);
    for (let i = 0; i < 8; i++) { const f = i / 8 * 6.283; ciara(m.atrament, 0.36, 0.28, 0.36 + Math.cos(f) * (i % 2 ? 0.035 : 0.075), 0.28 + Math.sin(f) * (i % 2 ? 0.05 : 0.11)); }
  }

  function hotovo() {
    const objekty = [];
    for (const [mat, geos] of K) {
      const g = mergeGeometries(geos);
      g.computeBoundingSphere();
      const siet = new T.Mesh(g, mat);
      if (mat === m.svetlo || mat === m.siet) siet.castShadow = false;
      objekty.push(siet);
    }
    return { objekty, kolizie: kol };
  }

  return { m, r, daj, kus, tyc, doska, kruh, ram, sud, debna, truhlica, lampa, ohnisko, susiak, siet, clun, veslo, molo, chata,
    rebrik, palmaOhnuta, haj, balvan, stlpy, mohyla, hrob, plot, zastava, mapaNaStene, hotovo };
}
