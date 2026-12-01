// Rekvizity pre vychodne ostrovy pasma 4 (Piratske vody): vraky, skalne stlpy, truhly, mola, veterne palmy...
// Vsetko sa sklada cez "stavebnicu": geometrie s rovnakym materialom sa na konci zlucia do 1 siete (malo draw calls).
// Pouzitie:  const S = stavebnica(P);  vrak(S, {...});  truhla(S, x, z, ry);  return S.hotovo();
// Suradnice su lokalne suradnice ostrova (ako vsade v src/ostrovy). Funguje v hre aj v nastroje/ostrov.html.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FARBY = {
  drevo: [0x8a6038], tmave: [0x4e3622], staré: [0x6e5a46], naplav: [0xc4b595], dechet: [0x2e231a],
  plachta: [0xe6dabb, { side: 2 }], plachtaC: [0xa8503c, { side: 2 }], lano: [0xcdb98a],
  hrdza: [0x94502c, { metalness: 0.45, roughness: 0.7 }], zelezo: [0x44464c, { metalness: 0.55, roughness: 0.55 }],
  skala: [0x3f4a55, { flatShading: true }], skalaS: [0x4b5661, { flatShading: true }], skalaT: [0x2e3640, { flatShading: true }],
  mach: [0x6fbe3e, { flatShading: true }], machT: [0x4f9e34, { flatShading: true }],
  list: [0x58b236, { side: 2, flatShading: true }], listS: [0x86cc42, { side: 2, flatShading: true }], kmen: [0x93704a, { flatShading: true }],
  zlato: [0xe3ae34, { metalness: 0.7, roughness: 0.35, emissive: 0x6a4608, emissiveIntensity: 0.6 }],
  svetlo: [0xffd27a, { emissive: 0xffaa30, emissiveIntensity: 2.2 }], zerav: [0xff7a2a, { emissive: 0xff5a10, emissiveIntensity: 1.6 }],
  uhlie: [0x2a2420], biela: [0xe9e2d2], cervena: [0xc4452f, { side: 2 }],
  voda: [0x45b8c8, { transparent: true, opacity: 0.78, roughness: 0.15, emissive: 0x14607a, emissiveIntensity: 0.35 }],
  perla: [0xf6f2ff, { roughness: 0.2, metalness: 0.2, emissive: 0xbcd4ff, emissiveIntensity: 1.8 }],
  lastura: [0xd9c3cf, { side: 2, flatShading: true }], perlet: [0xfbe3ee, { side: 2, roughness: 0.35, emissive: 0x6a3a58, emissiveIntensity: 0.45 }],
  koralR: [0xf0709c, { flatShading: true }], koralO: [0xf8963f, { flatShading: true }], koralF: [0x9a74d8, { flatShading: true }],
};

export function stavebnica(P) {
  const T = P.THREE, kose = new Map(), kolizie = [], extra = [];
  const e = new T.Euler(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), m4 = new T.Matrix4(), HORE = new T.Vector3(0, 1, 0);
  const S = {
    P, T, kolizie, baza: null, r: P.rng(4040),
    mat: meno => P.mat(FARBY[meno][0], FARBY[meno][1] || {}),
    daj(meno, g, matica) {
      if (matica) g.applyMatrix4(matica);
      if (S.baza) g.applyMatrix4(S.baza);
      g = g.index ? g.toNonIndexed() : g;
      if (g.attributes.uv) g.deleteAttribute('uv');
      if (!kose.has(meno)) kose.set(meno, []);
      kose.get(meno).push(g);
    },
    // kus: geometria na poziciu (x, y, z) s natocenim a mierkou
    kus(meno, g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
      S.daj(meno, g, m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), sc.set(sx, sy, sz)));
    },
    box(meno, w, h, d, x, y, z, rx, ry, rz) { S.kus(meno, new T.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); },
    // tyc z bodu a do bodu b (r = polomer dole, r2 = hore)
    tyc(meno, ax, ay, az, bx, by, bz, r, seg = 5, r2 = r) {
      const d = new T.Vector3(bx - ax, by - ay, bz - az), l = d.length();
      if (l < 0.01) return;
      const g = new T.CylinderGeometry(r2, r, l, seg, 1).translate(0, l / 2, 0);
      S.daj(meno, g, new T.Matrix4().compose(new T.Vector3(ax, ay, az), new T.Quaternion().setFromUnitVectors(HORE, d.normalize()), new T.Vector3(1, 1, 1)));
    },
    // vsetko, co postavi fn(), sa umiestni a natoci ako celok (poradie rotacii: naklon okolo osi x, potom smer ry)
    skupina(x, y, z, ry, rx, rz, fn) {
      const pred = S.baza;
      const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(1, 1, 1));
      S.baza = pred ? pred.clone().multiply(m) : m;
      fn();
      S.baza = pred;
    },
    kol(x, z, r, navyse) { kolizie.push(navyse ? [x, z, r, navyse] : [x, z, r]); },
    pridaj(objekt) { extra.push(objekt); },
    hotovo() {
      const objekty = [...extra];
      for (const [meno, geos] of kose) {
        const g = mergeGeometries(geos);
        g.computeBoundingSphere();
        const m = new T.Mesh(g, S.mat(meno));
        if (['svetlo', 'zerav', 'voda', 'perla'].includes(meno)) m.castShadow = false;
        objekty.push(m);
      }
      return { objekty, kolizie };
    },
  };
  return S;
}

// nepravidelny balvan: dvadsatsten s posunutymi vrcholmi
function geoBalvan(S, detail = 0) {
  const g = new S.T.IcosahedronGeometry(1, detail), p = g.attributes.position, faza = S.r() * 9;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = 1 + 0.24 * Math.sin(x * 3.1 + z * 2.3 + faza) * Math.cos(y * 2.7 + faza);
    p.setXYZ(i, x * w, y * w, z * w);
  }
  g.computeVertexNormals();
  return g;
}
export function balvan(S, x, y, z, s, meno = 'skala', sy = 0.7) {
  S.kus(meno, geoBalvan(S), x, y, z, S.r() * 0.4, S.r() * 6.28, S.r() * 0.4, s, s * sy, s * (0.8 + S.r() * 0.4));
}

// sivomodry skalny stlp trciaci z mora: vrstvene bloky, hore zelena ciapka (voliteľne); vrch = vyska nad morom
export function skalnyStlp(S, x, z, r, vrch, { ciapka = true, naklon = 0, kolizia = true } = {}) {
  const { T } = S, dno = Math.max(S.P.vyska(x, z), -9) - 1.5, v = vrch - dno, n = Math.max(3, Math.round(v / (r * 0.75)));
  const dx = Math.cos(naklon * 9) * naklon, dz = Math.sin(naklon * 9) * naklon;
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, hr = u => r * (1.15 - 0.5 * u + (i % 2 ? 0.1 : -0.04));
    const g = new T.CylinderGeometry(hr(b) * 0.92, hr(a), v / n * 1.12, 7, 1), p = g.attributes.position, posun = new Map();
    for (let k = 0; k < p.count; k++) {                     // rovnaky vrchol = rovnaky posun (bez dier)
      const kl = p.getX(k).toFixed(2) + p.getY(k).toFixed(2) + p.getZ(k).toFixed(2);
      if (!posun.has(kl)) posun.set(kl, [0.78 + S.r() * 0.45, (S.r() - 0.5) * v / n * 0.22]);
      const [s, dy] = posun.get(kl);
      p.setXYZ(k, p.getX(k) * s, p.getY(k) + dy, p.getZ(k) * s);
    }
    g.computeVertexNormals();
    S.kus(['skalaT', 'skala', 'skalaS'][i === 0 ? 0 : 1 + (i % 2)], g, x + dx * a * v, dno + v * (a + b) / 2, z + dz * a * v, 0, S.r() * 6.28, 0);
  }
  const tx = x + dx * v, tz = z + dz * v;
  if (ciapka) {
    balvan(S, tx, vrch, tz, r * 0.72, 'mach', 0.34);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.35 + S.r(), d = r * 0.45 * S.r();
      balvan(S, tx + Math.cos(a) * d, vrch + r * 0.18, tz + Math.sin(a) * d, r * (0.16 + S.r() * 0.16), i % 2 ? 'machT' : 'mach', 0.8);
    }
    // visiace zelene previsy
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + S.r() * 0.5, d = r * 0.66, l = r * (0.5 + S.r() * 0.9);
      S.kus('machT', new T.ConeGeometry(r * 0.16, l, 4), tx + Math.cos(a) * d, vrch - l / 2, tz + Math.sin(a) * d, Math.PI, a, 0);
    }
  } else S.kus('skalaS', new T.ConeGeometry(r * 0.55, r * 1.6, 6), tx, vrch + r * 0.5, tz, 0, S.r() * 6, 0);
  // sutina pri pate
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + S.r(), d = r * (1.05 + S.r() * 0.35);
    balvan(S, x + Math.cos(a) * d, -0.5 + S.r() * 0.5, z + Math.sin(a) * d, r * (0.22 + S.r() * 0.2), 'skalaT');
  }
  if (kolizia) S.kol(x, z, r * 1.05);
}

// kamenny obluk medzi bodmi a a b: dva piliere a klenba; pod nim sa da preplavat (kolizie len na pilieroch)
export function kamennyObluk(S, ax, az, bx, bz, vyska, hrubka) {
  const n = 18, mx = (bx - ax), mz = (bz - az);
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 2 * t - 1, x = ax + mx * t, z = az + mz * t;
    const y = -2 + (vyska + 2) * Math.pow(Math.max(0, 1 - u * u * u * u), 0.55);
    const s = hrubka * (1 + 0.75 * u * u * u * u);
    balvan(S, x, y, z, s, i % 3 === 0 ? 'skalaT' : i % 3 === 1 ? 'skala' : 'skalaS', 0.95);
    if (Math.abs(u) < 0.65) balvan(S, x, y + s * 0.75, z, s * 0.65, i % 2 ? 'mach' : 'machT', 0.38);
    if (Math.abs(u) < 0.5 && i % 2) S.kus('machT', new S.T.ConeGeometry(0.4, 2.4, 4), x, y - s - 0.7, z, Math.PI, i, 0);
  }
  for (const [x, z] of [[ax, az], [bx, bz]]) S.kol(x, z, hrubka * 1.7);
}

// ---------- vrak lode ----------
// casti: 'cely' (trup s dierami + paluba + kormova kajuta), 'rebra' (holy skelet), 'predok' / 'zad' (rozlomena polovica)
export function vrak(S, { x, z, y, ry = 0, naklon = 0.3, sklon = 0.05, d = 20, casti = 'cely', stazen = true, plachta = true, kolizie = true }) {
  const { T } = S, L = d / 2, B = d * 0.17, H = d * 0.2;
  const od = casti === 'predok' ? 0.05 : -1, po = casti === 'zad' ? 0.05 : 1;
  const sirka = u => B * Math.sqrt(Math.max(0.03, 1 - 0.93 * u * u * (u > 0 ? 1 : 0.7)));
  const bod = (u, th) => [u * L, H * (1 - Math.cos(th)) + (u * u) * H * 0.22, sirka(u) * Math.sin(th) / 0.99];
  const yy = y ?? Math.max(S.P.vyska(x, z), -2.4) - H * 0.16;
  S.skupina(x, yy, z, ry, naklon, sklon, () => {
    // kyl a stevne
    S.tyc('dechet', od * L, bod(od, 0)[1], 0, po * L, bod(po, 0)[1], 0, 0.2, 5);
    for (const u of [od, po]) if (Math.abs(u) === 1) S.tyc('tmave', u * L, bod(u, 0)[1], 0, u * (L + d * 0.07), H * 1.55, 0, 0.19, 5, 0.12);
    // rebra
    const nr = Math.round((po - od) * L / 1.5);
    for (let i = 0; i <= nr; i++) {
      const u = od + (po - od) * (i + 0.001) / (nr + 0.002), zlom = (casti === 'rebra' || casti !== 'cely' && Math.abs(u) < 0.25) ? 0.7 + S.r() * 0.6 : 1.45;
      for (const strana of [-1, 1]) {
        const kon = casti === 'rebra' ? 0.65 + S.r() * 0.85 : zlom;
        for (let k = 0; k < 5; k++) {
          const a = bod(u, strana * kon * k / 5), b = bod(u, strana * kon * (k + 1) / 5);
          S.tyc(casti === 'rebra' ? 'staré' : 'tmave', ...a, ...b, 0.14, 4);
        }
      }
    }
    // dosky trupu (s dierami)
    if (casti !== 'rebra') {
      const useky = Math.max(4, Math.round((po - od) * L / 2.4));
      for (const strana of [-1, 1]) for (let k = 0; k < 8; k++) {
        const th = strana * (0.1 + k * 0.18);
        for (let i = 0; i < useky; i++) {
          const u0 = od + (po - od) * i / useky, u1 = od + (po - od) * (i + 1) / useky;
          const diera = (k > 4 ? 0.28 : 0.07) + (strana > 0 ? 0.12 : 0) + (casti !== 'cely' && Math.abs(u0) < 0.2 ? 0.45 : 0);
          if (S.r() < diera) continue;
          const a = bod(u0, th), b = bod(u1, th);
          const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
          const g = new T.BoxGeometry(len * 1.04, 0.09, d * 0.034).applyMatrix4(new T.Matrix4().makeRotationX(-th));
          S.kus(['drevo', 'staré', 'tmave', 'drevo'][(k + i) % 4], g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
            0, -Math.atan2(dz, dx), Math.asin(dy / len));
        }
      }
      // zvysky paluby
      for (let i = 0; i < Math.round(d * 0.9); i++) {
        const u = od + (po - od) * S.r();
        if (Math.abs(u) > 0.85) continue;
        S.box(i % 3 ? 'staré' : 'drevo', 1.6 + S.r() * 2, 0.08, 0.34, u * L, H * 0.86 + u * u * H * 0.22, (S.r() - 0.5) * sirka(u) * 1.7, 0, (S.r() - 0.5) * 0.12, (S.r() - 0.5) * 0.06);
      }
      // zabradlie po okraji
      for (const strana of [-1, 1]) for (let i = 0; i < 12; i++) {
        const u0 = od + (po - od) * i / 12, u1 = od + (po - od) * (i + 1) / 12;
        if (S.r() < 0.3) continue;
        const a = bod(u0, strana * 1.44), b = bod(u1, strana * 1.44);
        S.tyc('tmave', a[0], a[1] + 0.6, a[2], b[0], b[1] + 0.6, b[2], 0.09, 4);
        S.tyc('tmave', ...a, a[0], a[1] + 0.6, a[2], 0.07, 4);
      }
    }
    // kormova kajuta s oknami
    if (od === -1 && casti !== 'rebra' && d >= 18) {
      const kx = -L * 0.72, kw = sirka(-0.72) * 1.6, ky = H * 1.0;
      for (const strana of [-1, 1]) S.box('drevo', d * 0.2, H * 0.55, 0.14, kx, ky + H * 0.2, strana * kw / 2);
      S.box('drevo', 0.14, H * 0.55, kw, kx - d * 0.1, ky + H * 0.2, 0);
      S.box('tmave', d * 0.23, 0.18, kw + 0.5, kx - 0.1, ky + H * 0.52, 0, 0, 0, 0.04);
      for (let i = -1; i <= 1; i++) {
        S.box('dechet', 0.06, H * 0.2, kw * 0.2, kx - d * 0.1 - 0.1, ky + H * 0.26, i * kw * 0.28);
        S.box('zlato', 0.08, 0.07, kw * 0.23, kx - d * 0.1 - 0.12, ky + H * 0.37, i * kw * 0.28);
      }
    }
    // stazen s rahnom a roztrhanou plachtou (pri rozlomenej / holej lodi zlomeny)
    if (stazen) {
      const sx = casti === 'zad' ? -L * 0.35 : L * 0.2, vys = casti === 'cely' ? d * 0.72 : d * 0.46;
      S.tyc('tmave', sx, H * 0.2, 0, sx + d * 0.03, H + vys, 0, d * 0.016, 6, d * 0.008);
      const ry2 = H + vys * 0.74, rw = d * 0.24;
      S.tyc('tmave', sx + d * 0.02, ry2, -rw, sx + d * 0.025, ry2 + 0.5, rw, 0.11, 5);
      S.tyc('lano', sx + d * 0.03, H + vys * 0.96, 0, od * L * 0.9 + (od === -1 ? 0 : L * 0.1), H * 1.2, 0, 0.03, 3);
      S.tyc('lano', sx + d * 0.03, H + vys * 0.96, 0, po * L, H * 1.5, 0, 0.03, 3);
      if (plachta) {
        const g = new T.PlaneGeometry(rw * 1.75, vys * 0.42, 9, 6).rotateY(Math.PI / 2), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const pz = p.getZ(i), py = p.getY(i), dole = Math.max(0, -py / (vys * 0.21));
          p.setY(i, py + dole * (S.r() * vys * 0.2));                       // roztrhany spodok
          p.setX(i, 0.9 * Math.cos(pz / rw * 1.4) * (0.4 + 0.6 * dole) + Math.sin(pz * 1.7) * 0.18);
        }
        g.computeVertexNormals();
        S.kus('plachta', g, sx + d * 0.03, ry2 - vys * 0.22, 0);
      }
    }
  });
  if (kolizie) {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0, n = 5; i < n; i++) {
      const u = od + (po - od) * (i + 0.5) / n;
      S.kol(x + c * u * L, z - s * u * L, Math.max(1.1, sirka(u) * 0.85));
    }
  }
}

// trciaci stazen potopenej lode (nad hladinou len vrch)
export function potopenyStazen(S, x, z, vys, naklon, ry) {
  const dno = S.P.vyska(x, z);
  S.skupina(x, dno, z, ry, naklon, 0, () => {
    const h = vys - dno;
    S.tyc('tmave', 0, 0, 0, 0, h, 0, 0.28, 6, 0.13);
    S.tyc('tmave', -2.6, h * 0.82, 0, 2.6, h * 0.86, 0, 0.12, 5);
    const g = new S.T.PlaneGeometry(2.8, 1.9, 5, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { if (p.getY(i) < 0) p.setY(i, p.getY(i) + S.r() * 0.9); p.setZ(i, Math.sin(p.getX(i) * 2) * 0.25); }
    g.computeVertexNormals();
    S.kus('plachta', g, 0.6, h * 0.83 - 1, 0.1);
    S.tyc('lano', 0, h * 0.98, 0, 2.6, h * 0.5, 0.4, 0.025, 3);
  });
  S.kol(x, z, 0.4);
}

// ---------- drobnosti ----------
export function sud(S, x, z, { y, lezi = false, ry = 0, s = 1 } = {}) {
  const { T } = S, yy = y ?? S.P.vyska(x, z) + (lezi ? 0.4 : 0.52) * s;
  S.skupina(x, yy, z, ry, 0, lezi ? Math.PI / 2 : 0, () => {
    const prof = [[0, -0.52], [0.34, -0.52], [0.43, -0.25], [0.45, 0], [0.43, 0.25], [0.34, 0.52], [0, 0.52]].map(([a, b]) => new T.Vector2(a * s, b * s));
    S.daj('drevo', new T.LatheGeometry(prof, 9));
    for (const h of [-0.28, 0.28]) S.daj('zelezo', new T.TorusGeometry(0.43 * s, 0.035 * s, 3, 10).rotateX(Math.PI / 2).translate(0, h * s, 0));
  });
}
export function bedna(S, x, z, ry = 0, s = 1, dy = 0) {
  const y = S.P.vyska(x, z) + 0.36 * s + dy;
  S.skupina(x, y, z, ry, 0, 0, () => {
    S.box('staré', 0.78 * s, 0.72 * s, 0.78 * s, 0, 0, 0);
    for (const h of [-0.34, 0.34]) S.box('tmave', 0.84 * s, 0.1 * s, 0.84 * s, 0, h * s, 0);
    S.box('tmave', 0.82 * s, 0.1 * s, 0.82 * s, 0, 0, 0, 0, 0, 0.74);
  });
}
// otvorena truhlica so zlatom; vracia bod pred truhlicou (sem daj predmety do predmety.pevne)
export function truhla(S, x, z, ry = 0, y) {
  const { T } = S, yy = y ?? S.P.vyska(x, z);
  S.skupina(x, yy - 0.05, z, ry, 0, 0, () => {
    S.box('drevo', 1.1, 0.6, 0.68, 0, 0.3, 0);
    for (const bx of [-0.38, 0.38]) S.box('zlato', 0.09, 0.62, 0.71, bx, 0.3, 0);
    S.box('zlato', 0.96, 0.1, 0.56, 0, 0.58, 0);
    for (let i = 0; i < 12; i++) S.kus('zlato', new T.CylinderGeometry(0.07, 0.07, 0.025, 7), (S.r() - 0.5) * 0.8, 0.65 + S.r() * 0.05, (S.r() - 0.5) * 0.42, S.r() - 0.5, 0, S.r() - 0.5);
    S.skupina(0, 0.62, -0.34, 0, -1.25, 0, () => {
      S.daj('tmave', new T.CylinderGeometry(0.34, 0.34, 1.1, 9, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, 0.34));
      for (const bx of [-0.38, 0.38]) S.daj('zlato', new T.TorusGeometry(0.345, 0.035, 3, 8, Math.PI).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(bx, 0, 0.34));
    });
  });
  S.kol(x, z, 0.65);
}
export function lucerna(S, x, z, v = 2.2) {
  const y = S.P.vyska(x, z);
  S.tyc('tmave', x, y - 0.3, z, x, y + v, z, 0.09, 5);
  S.tyc('tmave', x, y + v, z, x + 0.5, y + v + 0.05, z, 0.05, 4);
  S.box('zelezo', 0.28, 0.06, 0.28, x + 0.5, y + v - 0.12, z);
  S.box('svetlo', 0.19, 0.25, 0.19, x + 0.5, y + v - 0.28, z);
  S.box('zelezo', 0.28, 0.06, 0.28, x + 0.5, y + v - 0.43, z);
}
export function ohnisko(S, x, z, laviny = true) {
  const y = S.P.vyska(x, z);
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; balvan(S, x + Math.cos(a) * 1.05, y + 0.08, z + Math.sin(a) * 1.05, 0.25 + (i % 3) * 0.04, i % 2 ? 'skala' : 'skalaT'); }
  for (let i = 0; i < 3; i++) { const a = i * 2.1; S.tyc('uhlie', x + Math.cos(a) * 0.65, y + 0.05, z + Math.sin(a) * 0.65, x - Math.cos(a) * 0.35, y + 0.34, z - Math.sin(a) * 0.35, 0.08, 5); }
  balvan(S, x, y + 0.06, z, 0.24, 'zerav');
  if (laviny) for (const a of [0.4, 2.5, 4.4]) {
    const px = x + Math.cos(a) * 2.6, pz = z + Math.sin(a) * 2.6, tx = -Math.sin(a) * 1.1, tz = Math.cos(a) * 1.1, gy = S.P.vyska(px, pz) + 0.22;
    S.tyc('naplav', px - tx, gy, pz - tz, px + tx, gy, pz + tz, 0.24, 7);
  }
  S.kol(x, z, 0.9);
}
// drevene molo od bodu a (na brehu) k bodu b (vo vode)
export function molo(S, ax, az, bx, bz, sirka = 2.4, y = 0.95) {
  const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, ry = -Math.atan2(dz, dx);
  const n = Math.round(l / 0.42);
  for (let i = 0; i <= n; i++) {
    const t = i / n * l;
    if (S.r() < 0.04 && i > 3) continue;
    S.box(i % 4 ? 'staré' : 'naplav', 0.36, 0.1, sirka * (0.94 + S.r() * 0.12), ax + dx * t, y + (S.r() - 0.5) * 0.04, az + dz * t, 0, ry + (S.r() - 0.5) * 0.05, 0);
  }
  for (const s of [-1, 1]) {
    const ox = -dz * s * sirka * 0.44, oz = dx * s * sirka * 0.44;
    S.tyc('tmave', ax + ox, y - 0.14, az + oz, bx + ox, y - 0.14, bz + oz, 0.1, 5);
    for (let t = 0.5; t <= l; t += 3.2) {
      const px = ax + dx * t + ox, pz = az + dz * t + oz, vysoko = Math.round(t / 3.2) % 2 === 0;
      S.tyc('tmave', px, Math.min(S.P.vyska(px, pz), 0) - 0.6, pz, px, y + (vysoko ? 0.65 : 0.1), pz, 0.15, 6);
    }
  }
}
// ohnuta (veterna) palma - ozdoba, ktora sa neda zotat; smer = kam ju ohol vietor
export function veternaPalma(S, x, z, smer, v = 7) {
  const { T } = S, y = S.P.vyska(x, z), cx = Math.cos(smer), cz = Math.sin(smer);
  let px = x, py = y - 0.3, pz = z;
  for (let i = 1; i <= 7; i++) {
    const t = i / 7, nx = x + cx * v * 0.62 * t * t, nz = z + cz * v * 0.62 * t * t, ny = y + v * (t - 0.22 * t * t);
    S.tyc(i % 2 ? 'kmen' : 'staré', px, py, pz, nx, ny, nz, 0.3 - 0.15 * (i - 1) / 7, 6, 0.3 - 0.15 * i / 7);
    px = nx; py = ny; pz = nz;
  }
  for (let i = 0; i < 9; i++) {                                    // listy: viac ich veje po vetre
    const a = smer + (i / 9 * 6.283 - 3.14) * 0.72 + (S.r() - 0.5) * 0.3, l = v * (0.34 + S.r() * 0.14);
    const g = new T.PlaneGeometry(l, 0.95, 6, 2).translate(l / 2, 0, 0), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const u = p.getX(k) / l, w = p.getY(k), zub = Math.round(u * 6) % 2 ? 1 : 0.55;
      p.setXYZ(k, p.getX(k), (0.9 * u - 1.9 * u * u) * l * 0.42 - Math.abs(w) * 0.5, w * Math.sin(Math.PI * Math.min(0.95, u * 0.85 + 0.08)) * zub);
    }
    g.computeVertexNormals();
    S.kus(i % 3 ? 'list' : 'listS', g, px, py, pz, 0, -a, (S.r() - 0.4) * 0.35);
  }
  for (let i = 0; i < 3; i++) balvan(S, px + Math.cos(i * 2.1) * 0.25, py - 0.28, pz + Math.sin(i * 2.1) * 0.25, 0.2, 'tmave', 1);
  S.kol(x, z, 0.4);
}
export function vlajka(S, x, y, z, v = 4, farba = 'cervena', smer = 0.4) {
  S.tyc('tmave', x, y - 0.3, z, x, y + v, z, 0.08, 5, 0.05);
  const g = new S.T.PlaneGeometry(2, 1.1, 8, 2).translate(1, 0, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 2; p.setZ(i, Math.sin(u * 6) * 0.2 * u); p.setY(i, p.getY(i) * (1 - u * 0.45) + (u > 0.9 && Math.abs(p.getY(i)) < 0.2 ? 0 : -u * u * 0.3)); }
  g.computeVertexNormals();
  S.kus(farba, g, x, y + v - 0.65, z, 0, smer, 0);
}
// lodna kotva zapichnuta v piesku
export function kotva(S, x, z, ry = 0, s = 1) {
  const { T } = S, y = S.P.vyska(x, z);
  S.skupina(x, y, z, ry, 0.35, 0.18, () => {
    S.tyc('hrdza', 0, -0.4 * s, 0, 0, 2.6 * s, 0, 0.16 * s, 6);
    S.tyc('hrdza', -0.85 * s, 2.1 * s, 0, 0.85 * s, 2.1 * s, 0, 0.11 * s, 5);
    S.daj('hrdza', new T.TorusGeometry(1.15 * s, 0.15 * s, 5, 12, Math.PI).rotateZ(Math.PI).translate(0, 0.8 * s, 0));
    S.daj('hrdza', new T.TorusGeometry(0.3 * s, 0.07 * s, 4, 10).translate(0, 2.85 * s, 0));
    for (const k of [-1, 1]) S.kus('hrdza', new T.ConeGeometry(0.3 * s, 0.6 * s, 4), k * 1.15 * s, 1.05 * s, 0);
  });
  S.kol(x, z, 0.5 * s);
}
// kopka zhrdzaveneho zeleza (kovanie, retaze, platy) - ozdoba pri vrakoch
export function kopaZeleza(S, x, z, s = 1) {
  const { T } = S;
  for (let i = 0; i < 9; i++) {
    const a = S.r() * 6.28, d = S.r() * 1.1 * s, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = S.P.vyska(px, pz) + 0.08 + S.r() * 0.2 * s;
    if (i % 3 === 0) S.kus('hrdza', new T.TorusGeometry(0.3 * s, 0.06 * s, 4, 9), px, y, pz, 1.3 + S.r() * 0.4, S.r() * 6, 0);
    else if (i % 3 === 1) S.box(i % 2 ? 'hrdza' : 'zelezo', 0.8 * s, 0.08, 0.34 * s, px, y, pz, S.r() * 0.5, S.r() * 6, S.r() * 0.5);
    else S.tyc('zelezo', px, y, pz, px + Math.cos(a * 3) * 0.8 * s, y + 0.15, pz + Math.sin(a * 3) * 0.8 * s, 0.06 * s, 4);
  }
}
// plachtovy pristresok: sikma plachta na styroch zrdiach
export function pristresok(S, x, z, ry, sirka = 3.4, hlbka = 2.8, farba = 'plachta') {
  const { T } = S, c = Math.cos(ry), s = Math.sin(ry), y = S.P.vyska(x, z);
  const w = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  for (const [u, v, h] of [[-1, 1, 2.3], [1, 1, 2.3], [-1, -1, 1.35], [1, -1, 1.35]]) {
    const [px, pz] = w(u * sirka / 2, v * hlbka / 2);
    S.tyc('tmave', px, S.P.vyska(px, pz) - 0.3, pz, px, y + h, pz, 0.09, 5);
    S.kol(px, pz, 0.25);
  }
  const g = new T.PlaneGeometry(sirka + 0.5, Math.hypot(hlbka + 0.4, 0.95), 8, 5).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, -Math.sin(Math.PI * (p.getX(i) / (sirka + 0.5) + 0.5)) * 0.16);
  g.computeVertexNormals();
  S.kus(farba, g, x, y + 1.86, z, -0.33, ry, 0);
  // lezovisko a debnicka vnutri
  const [lx, lz] = w(-sirka * 0.18, -0.2);
  S.box('plachtaC', 0.9, 0.14, 2, lx, y + 0.14, lz, 0, ry, 0);
  const [bx, bz] = w(sirka * 0.28, -0.5);
  bedna(S, bx, bz, ry + 0.3, 0.8);
}
// susiak so sietou / rybami
export function susiak(S, x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry), y = S.P.vyska(x, z);
  for (const k of [-1.6, 1.6]) {
    for (const j of [-0.55, 0.55]) S.tyc('tmave', x + c * k - s * j, S.P.vyska(x + c * k, z - s * k) - 0.2, z - s * k - c * j, x + c * k, y + 1.85, z - s * k, 0.06, 4);
    S.kol(x + c * k, z - s * k, 0.35);
  }
  S.tyc('naplav', x - c * 1.8, y + 1.8, z + s * 1.8, x + c * 1.8, y + 1.8, z - s * 1.8, 0.05, 5);
  for (let i = 0; i < 8; i++) {
    const k = -1.3 + i * 0.37;
    S.kus('skalaS', new S.T.ConeGeometry(0.1, 0.52, 5).scale(1, 1, 0.35), x + c * k, y + 1.35, z - s * k, Math.PI, ry, 0);
    S.tyc('lano', x + c * k, y + 1.55, z - s * k, x + c * k, y + 1.8, z - s * k, 0.012, 3);
  }
}
// koralove trsy na dne (vetvy a bochniky)
export function koraly(S, x, z, s = 1) {
  const f = ['koralR', 'koralO', 'koralF'];
  for (let i = 0; i < 4; i++) {
    const px = x + (S.r() - 0.5) * 4 * s, pz = z + (S.r() - 0.5) * 4 * s, y = S.P.vyska(px, pz), m = f[Math.floor(S.r() * 3)];
    if (i % 2) balvan(S, px, y + 0.2 * s, pz, (0.4 + S.r() * 0.5) * s, m, 0.65);
    else for (let k = 0; k < 5; k++) S.tyc(m, px, y - 0.1, pz, px + (S.r() - 0.5) * 1.2 * s, y + (0.5 + S.r() * 0.9) * s, pz + (S.r() - 0.5) * 1.2 * s, 0.13 * s, 4, 0.05 * s);
  }
}

// zmiesa farbu terenu (linearne RGB 0..1) - na cierny / biely piesok v ostrov.farba()
export function primiesaj(c, [r, g, b], t) { c.r += (r - c.r) * t; c.g += (g - c.g) * t; c.b += (b - c.b) * t; }
export const CIERNY_PIESOK = [0.035, 0.032, 0.036], BIELY_PIESOK = [0.86, 0.78, 0.6];
