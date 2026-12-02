// Spolocne veci pre severnu oblast pasma 4 (Vtacie utesy): tvar pobrezia, farby terenu a rekvizity
// (skalne stlpy, hniezda s vajcami, sediace vtaky, rimsy na utesoch, lanove mosty, veterne palmy, kriedle vtakov).
// Vsetky nehybne modely sa zlucia do JEDNEJ siete s farbami vo vrcholoch -> 1 kreslenie na ostrov.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- tvar pobrezia ----------
// t > 0 = sucho (0 na brehu). cl = 0 pozvolny breh so sirokou plazou, 1 = kolmy utes. top = vyska vnutrozemia.
export function breh(t, top, cl, P) {
  if (t < 0) { const s = -t, k = 1 + 2 * cl; return -(s * 14 * k + s * s * 80 * k); }
  const g = Math.min(top, 1.9) * P.smooth(0, 0.1, t) + Math.max(0, top - 1.9) * P.smooth(0.09, 0.45, t);
  return cl > 0 ? P.lerp(g, top * P.smooth(0, 0.045, t), cl) : g;
}
// zrovna teren v kruhu na vysku y (pod stavby a konce mostov)
export function plocha(h, x, z, cx, cz, r, y, P, okraj = 8) {
  const d = Math.hypot(x - cx, z - cz);
  return d < r + okraj ? P.lerp(h, y, P.smooth(r + okraj, r, d)) : h;
}

// ---------- farby terenu: svieza trava + cierny / biely piesok ----------
const lin = hex => { const c = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map(v => ((v / 255 + 0.055) / 1.055) ** 2.4); return c; };
const SVIEZA = lin(0x63c23a), SVIEZA2 = lin(0x8ad348), CIERNY = lin(0x3b383e), BIELY = lin(0xf6efd8);
const miesaj = (c, d, t) => { c.r += (d[0] - c.r) * t; c.g += (d[1] - c.g) * t; c.b += (d[2] - c.b) * t; };
// trava ma malo modrej; sivomodra skala ma modrej viac nez zelenej
export const jeTrava = c => c.g > c.b * 1.35;
// cierny(x, z) -> 0..1: kde je cierny sopecny piesok (inde biely)
export function farbyTerenu(x, z, h, f, P, cierny) {
  const n = P.noise(x * 0.021, z * 0.021, 71);
  if (jeTrava(f.trava)) miesaj(f.trava, n > 0.12 ? SVIEZA2 : SVIEZA, 0.72);   // skaly (sive) ostanu
  if (h > -4 && h < 3.2) {
    const k = cierny(x, z);
    if (k > 0) miesaj(f.piesok, CIERNY, k * 0.95);
    else miesaj(f.piesok, BIELY, 0.5);
  }
}
export const FARBY = { tr: [0x66bd3c, 0x55a834], piesok: 0xf2e7c6, dno: 0xe6dab0, skala: 0x7c8494, hl: 0x8c939c, hlPrah: 0.42, plaz: 1.5 };

// ---------- stavitel modelov ----------
export function stavitel(P, seed) {
  const r = P.rng(seed), geos = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(),
    V = new THREE.Vector3(), S = new THREE.Vector3(), HORE = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  const kolizie = [], objekty = [];
  function pridaj(g, farba) {
    if (g.index) g = g.toNonIndexed();
    if (g.attributes.uv) g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    if (farba !== null) {
      C.set(farba);
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    geos.push(g);
    return g;
  }
  // jeden kus: poloha, natocenie, mierka (cislo alebo [x, y, z])
  function kus(farba, g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
    const [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s];
    g.applyMatrix4(M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)));
    return pridaj(g, farba);
  }
  // tyc / lano / kmen z bodu a do bodu b
  function tyc(farba, a, b, rr, seg = 5, rr2 = rr) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    const g = new THREE.CylinderGeometry(rr2, rr, l, seg, 1, true).translate(0, l / 2, 0);
    g.applyMatrix4(M.compose(V.set(...a), Q.setFromUnitVectors(HORE, d.normalize()), S.set(1, 1, 1)));
    return pridaj(g, farba);
  }
  const kocka = (farba, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => kus(farba, new THREE.BoxGeometry(sx, sy, sz), x, y, z, rx, ry, rz);
  const kamen = (farba, x, y, z, s, sy = 0.7) => kus(farba, new THREE.DodecahedronGeometry(1, 0), x, y, z, r() * 0.6, r() * 6.3, r() * 0.6, [s, s * sy, s * (0.8 + r() * 0.4)]);

  // ---- skalny stlp: nepravidelny, vodorovne vrstvy sivomodrej skaly, biele fliacky, navrchu trava ----
  const VRSTVY = [0x636d7e, 0x757e8c, 0x545e6f, 0x6c7685, 0x858b92];
  function skala(geo, y0, y1, { trava = true, guano = 0.25 } = {}) {
    if (geo.index) geo = geo.toNonIndexed();
    const p = geo.attributes.position, n = p.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 3) {
      const my = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, u = (my - y0) / (y1 - y0);
      let f = VRSTVY[Math.abs(Math.floor(my / 2.6 + r() * 0.5)) % VRSTVY.length];
      if (my < 1.1) f = my < -0.4 ? 0x3f4b52 : 0x4c5560;                       // mokry tmavy pas pri hladine
      else if (u > 0.62 && r() < guano) f = r() < 0.5 ? 0xd6d4c6 : 0xb4b8b2;     // trus vtakov
      if (trava && u > 0.975) f = r() < 0.5 ? 0x66bd3c : 0x7ccb44;
      C.set(f).multiplyScalar(0.92 + r() * 0.16);
      for (let k = 0; k < 3; k++) a.set([C.r, C.g, C.b], (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    geo.computeVertexNormals();
    return pridaj(geo, null);
  }
  // posun vrcholov podla polohy (rovnaky vrchol = rovnaky posun, bez dier)
  function rozbi(geo, sila, f) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const kx = P.noise(x * f, y * f, z * f + 5), ky = P.noise(x * f + 9, y * f, z * f), kz = P.noise(x * f, y * f + 9, z * f);
      p.setXYZ(i, x + kx * sila, y + ky * sila * 0.35, z + kz * sila);
    }
    return geo;
  }
  function stlp(x, z, polomer, vyska, { trava = true, kol = true, naklon = 0.05 } = {}) {
    const dole = -9, h = vyska - dole, seg = Math.round(THREE.MathUtils.clamp(polomer * 1.6, 9, 18));
    const g = new THREE.CylinderGeometry(polomer * 0.72, polomer * 1.15, h, seg, Math.round(h / 2.8));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {                                   // hubovity tvar: pas vymyty vlnami, previsy
      const y = p.getY(i) + h / 2 + dole;
      const k = 1 - 0.22 * Math.exp(-(((y - 1.5) / 2.6) ** 2)) + 0.09 * Math.sin(y * 0.75 + x) + 0.05 * Math.sin(y * 2.1 + z);
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    g.translate(x, dole + h / 2, z);
    rozbi(g, polomer * 0.5, 0.17);
    const rz = (r() - 0.5) * naklon;
    if (rz) { g.translate(-x, 0, -z); g.rotateZ(rz); g.translate(x, 0, z); }
    skala(g, 0, vyska, { trava, guano: 0.2 });
    for (let i = 0; i < 4; i++) {                                         // balvany na upati
      const a = r() * 6.28;
      kamen(0x5b6474, x + Math.cos(a) * polomer * 1.2, -0.4 + r() * 0.8, z + Math.sin(a) * polomer * 1.2, 1 + r() * polomer * 0.3);
    }
    if (trava) for (let i = 0; i < polomer * 0.8; i++) {
      const a = r() * 6.28, d = r() * polomer * 0.45;
      trs(x + Math.cos(a) * d, vyska - 0.15, z + Math.sin(a) * d, 0.7 + r() * 0.6);
    }
    if (kol) kolizie.push([x, z, polomer * 0.92]);
  }
  // kamenny obluk (prirodna brana) medzi bodmi (ax, az) a (bx, bz), vrchol vo vyske y
  function obluk(ax, az, bx, bz, y, hrubka) {
    const pol = Math.hypot(bx - ax, bz - az) / 2, g = new THREE.TorusGeometry(pol, hrubka, 9, 26, Math.PI);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * y / pol);
    g.rotateY(Math.atan2(-(bz - az), bx - ax)).translate((ax + bx) / 2, 0, (az + bz) / 2);
    rozbi(g, hrubka * 0.75, 0.14);
    skala(g, 0, y + hrubka, { trava: false, guano: 0.14 });
    for (let i = 1; i < 14; i++) {                                        // trava a trsy na chrbte obluka
      const a = Math.PI * (0.2 + 0.6 * i / 14), u = -Math.cos(a), x = (ax + bx) / 2 + u * (bx - ax) / 2, z = (az + bz) / 2 + u * (bz - az) / 2;
      trs(x + (r() - 0.5) * 2, Math.sin(a) * y + hrubka * 0.8, z + (r() - 0.5) * 2, 1 + r());
      if (i % 3 === 0) hniezdo(x, Math.sin(a) * y + hrubka * 0.95, z, 0.9);
    }
  }
  function trs(x, y, z, s = 1) {
    for (let i = 0; i < 5; i++) {
      const a = r() * 6.28;
      kus(i % 2 ? 0x7ccb44 : 0x56ac34, new THREE.ConeGeometry(0.09, 0.8, 3, 1, true), x + Math.cos(a) * 0.2 * s, y + 0.3 * s, z + Math.sin(a) * 0.2 * s, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5, s);
    }
  }

  // ---- vtaky a hniezda ----
  function vtak(x, y, z, ry = r() * 6.28, s = 1) {
    const tmavy = r() < 0.22, telo = tmavy ? 0x2f333b : 0xf4f3ec, kridlo = tmavy ? 0x1c1f25 : 0x9aa6b2;
    const sx = Math.sin(ry), cx = Math.cos(ry), b = (u, v, w) => [x + (u * cx + w * sx) * s, y + v * s, z + (-u * sx + w * cx) * s];
    kus(telo, new THREE.IcosahedronGeometry(0.2, 0), ...b(0, 0.22, 0), 0, ry, 0, [0.85 * s, 0.85 * s, 1.5 * s]);
    kus(telo, new THREE.IcosahedronGeometry(0.11, 0), ...b(0, 0.43, 0.2), 0, ry, 0, s);
    kus(0xf0a020, new THREE.ConeGeometry(0.04, 0.16, 4), ...b(0, 0.42, 0.35), Math.PI / 2, ry, 0, s);
    for (const u of [-0.15, 0.15]) kus(kridlo, new THREE.IcosahedronGeometry(0.13, 0), ...b(u, 0.25, -0.08), 0, ry, 0, [0.4 * s, 0.7 * s, 1.9 * s]);
  }
  function hniezdo(x, y, z, s = 1, vajcia = 2 + Math.floor(r() * 2)) {
    kus(0x8a6a3c, new THREE.TorusGeometry(0.42, 0.16, 5, 9), x, y + 0.12 * s, z, Math.PI / 2, 0, 0, s);
    kus(0x6e5330, new THREE.CylinderGeometry(0.42, 0.34, 0.1, 9), x, y + 0.05 * s, z, 0, 0, 0, s);
    for (let i = 0; i < 6; i++) { const a = r() * 6.28; kocka(0xa5864e, x + Math.cos(a) * 0.45 * s, y + 0.2 * s, z + Math.sin(a) * 0.45 * s, 0.5 * s, 0.035, 0.035, r() * 3, 0, (r() - 0.5) * 0.7); }
    for (let i = 0; i < vajcia; i++) {
      const a = i * 6.28 / Math.max(vajcia, 1) + r(), d = vajcia > 1 ? 0.17 : 0;
      kus(r() < 0.5 ? 0xbfe3e0 : 0xf3ead6, new THREE.IcosahedronGeometry(0.13, 1), x + Math.cos(a) * d * s, y + 0.24 * s, z + Math.sin(a) * d * s, (r() - 0.5), 0, (r() - 0.5), [s, s * 1.3, s]);
    }
  }
  // skupina hniezd a vtakov na zemi
  function kolonia(x, z, polomer, pocet) {
    for (let i = 0; i < pocet; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * polomer, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = P.vyska(px, pz);
      if (y < 0.4) continue;
      if (i % 3 === 0) hniezdo(px, y, pz, 0.8 + r() * 0.4); else vtak(px, y - 0.03, pz, undefined, 0.9 + r() * 0.35);
      if (r() < 0.35) kus(0xe6e4d8, new THREE.CircleGeometry(0.35 + r() * 0.4, 7), px + r() - 0.5, y + 0.07, pz + r() - 0.5, -Math.PI / 2, 0, 0, 1);
    }
  }
  // skalny obklad utesu pozdlz jedneho luca: od (ax, az) v mori k (bx, bz) vo vnutrozemi najde patu steny
  // a postavi pred nu 1-2 hranate skalne piliere s vrstvami (kolko vysoka je stena, tak vysoke piliere)
  function pilier(ax, az, bx, bz, minV = 8, pata = 0.3) {   // pata = vyska, od ktorej sa pocita stena (stoly na susi)
    const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
    for (let d = 0; d < l; d += 1) {
      if (P.vyska(ax + dx * d, az + dz * d) < pata) continue;
      const hore = P.vyska(ax + dx * (d + 7), az + dz * (d + 7));
      if (hore < minV) return;                                              // plaz alebo nizky breh
      for (const [hlbka, podiel] of [[0.3, 0.3 + r() * 0.4], [3.2, 0.66 + r() * 0.28]]) {
        if (r() < 0.2) continue;
        const rr = 2.1 + r() * 2.2, v = hore * podiel, x = ax + dx * (d + hlbka) + (r() - 0.5) * 3, z = az + dz * (d + hlbka) + (r() - 0.5) * 3;
        const g = new THREE.CylinderGeometry(rr * 0.62, rr, v + 4, 6, Math.max(2, Math.round(v / 4))).translate(x, v / 2 - 2, z);
        skala(rozbi(g, rr * 0.45, 0.22), 0, v, { trava: r() < 0.7, guano: 0.12 });
        if (r() < 0.22) for (let i = 0; i < 3; i++) vtak(x + (r() - 0.5) * rr * 0.7, v - 0.1, z + (r() - 0.5) * rr * 0.7, undefined, 1.2);
      }
      return;
    }
  }
  function obklad(cx, cz, odUhla, poUhol, dosah, krok = 7) {
    const n = Math.round((poUhol - odUhla) * dosah * 0.7 / krok);
    for (let i = 0; i < n; i++) {
      const a = odUhla + (poUhol - odUhla) * (i + r() * 0.5) / n;
      pilier(cx + Math.cos(a) * dosah, cz + Math.sin(a) * dosah, cx, cz);
    }
  }
  // rimsy na utesoch: z mora smerom k (cx, cz) najde stenu vo vybranej vyske a osadi policku s vtakmi
  function rimsy(cx, cz, odUhla, poUhol, dosah, pocet, ymin, ymax) {
    for (let i = 0; i < pocet; i++) {
      const a = odUhla + (poUhol - odUhla) * (i + r() * 0.6) / pocet, ca = Math.cos(a), sa = Math.sin(a), cielY = ymin + r() * (ymax - ymin);
      let predtym = P.vyska(cx + ca * dosah, cz + sa * dosah);
      for (let d = dosah - 1; d > 5; d -= 1) {
        const x = cx + ca * d, z = cz + sa * d, y = P.vyska(x, z);
        if (y >= cielY) {
          if (y - predtym < 0.9) break;                                      // tu nie je stena
          const ry = Math.atan2(ca, sa), px = x + ca * 0.7, pz = z + sa * 0.7, sir = 2.5 + r() * 3.5, tx = -sa, tz = ca;
          skala(rozbi(new THREE.BoxGeometry(sir, 0.9, 2.4, 4, 1, 2).rotateY(ry).translate(px, y - 0.45, pz), 0.35, 0.8), y - 6, y + 4, { trava: false, guano: 0.6 });
          for (let k = 0; k < sir; k++) {
            const u = (r() - 0.5) * (sir - 0.6), vx = px + tx * u + ca * 0.5, vz = pz + tz * u + sa * 0.5;
            if (r() < 0.25) hniezdo(vx, y - 0.02, vz, 0.8); else vtak(vx, y - 0.05, vz, ry + (r() - 0.5) * 1.6, 1 + r() * 0.4);
          }
          for (let k = 0; k < 3; k++) kocka(0xdcdcd2, px + tx * (r() - 0.5) * sir + ca * 0.9, y - 1.5 - r() * 1.5, pz + tz * (r() - 0.5) * sir + sa * 0.9, 0.22, 1 + r() * 2.5, 0.12, ry);
          break;
        }
        predtym = y;
      }
    }
  }

  // ---- veterna (ohnuta) palma; vietor ju ohyba smerom 'smer' ----
  function palma(x, z, smer = 0.4, s = 1) {
    let a = [x, P.vyska(x, z) - 0.2, z];
    const dx = Math.cos(smer), dz = Math.sin(smer);
    for (let i = 0; i < 6; i++) {
      const sklon = 0.2 + i * 0.17, b = [a[0] + dx * Math.sin(sklon) * 1.25 * s, a[1] + Math.cos(sklon) * 1.25 * s, a[2] + dz * Math.sin(sklon) * 1.25 * s];
      tyc(i % 2 ? 0x9a7448 : 0x85633c, a, b, (0.34 - i * 0.025) * s, 7, (0.31 - i * 0.025) * s);
      a = b;
    }
    for (let i = 0; i < 9; i++) {                                           // listy: vsetky odfuknute po vetre
      const u = smer + (i - 4) * 0.34 + (r() - 0.5) * 0.2, l = (2.8 + r() * 1.4) * s, g = new THREE.ConeGeometry(0.5 * s, l, 4, 3);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const t = (p.getY(k) + l / 2) / l; p.setXYZ(k, p.getX(k), p.getY(k) + l / 2, p.getZ(k) * 0.12 - t * t * l * 0.28); }
      g.rotateX(Math.PI / 2).rotateY(Math.PI / 2 - u).translate(...a);
      g.computeVertexNormals();
      pridaj(g, i % 2 ? 0x57b536 : 0x3f9c30);
    }
    for (let i = 0; i < 3; i++) kus(0x7a5328, new THREE.IcosahedronGeometry(0.2 * s, 0), a[0] + Math.cos(i * 2.1) * 0.25, a[1] - 0.3, a[2] + Math.sin(i * 2.1) * 0.25);
    kolizie.push([x, z, 0.45 * s]);
  }

  // ---- lanovy most (rovnaka krivka ako chodenie v src/mosty.js) ----
  function most([ax, az, bx, bz, previs = 1.2, sirka = 2]) {
    const ya = P.vyska(ax, az) + 0.25, yb = P.vyska(bx, bz) + 0.25, l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 0.6);
    const px = -(bz - az) / l, pz = (bx - ax) / l, ry = Math.atan2(-(bz - az), bx - ax);
    const bod = (t, u, v) => [ax + (bx - ax) * t + px * u, ya + (yb - ya) * t - previs * 4 * t * (1 - t) + v, az + (bz - az) * t + pz * u];
    for (let i = 0; i <= n; i++) {
      kocka(i % 4 ? 0xa57c4a : 0x8a6338, ...bod(i / n, 0, -0.07), 0.5, 0.09, sirka + (r() - 0.5) * 0.2, ry + (r() - 0.5) * 0.08);
      if (i % 3 === 0) for (const s of [-1, 1]) tyc(0xcdb27c, bod(i / n, s * sirka / 2, -0.05), bod(i / n, s * (sirka / 2 + 0.12), 1.15), 0.035, 3);
      if (i < n) for (const s of [-1, 1]) {
        tyc(0xd9c08a, bod(i / n, s * (sirka / 2 + 0.12), 1.15), bod((i + 1) / n, s * (sirka / 2 + 0.12), 1.15), 0.06, 4);
        tyc(0xb39866, bod(i / n, s * sirka / 2, -0.15), bod((i + 1) / n, s * sirka / 2, -0.15), 0.07, 4);
      }
    }
    for (const t of [0, 1]) for (const s of [-1, 1]) {
      const [x, y, z] = bod(t, s * (sirka / 2 + 0.3), 0);
      tyc(0x6e4e2c, [x, y - 1.4, z], [x, y + 1.7, z], 0.2, 7, 0.16);
      kus(0xcdb27c, new THREE.TorusGeometry(0.19, 0.05, 4, 8), x, y + 1.15, z, Math.PI / 2);
    }
  }

  // ---- drobne rekvizity ----
  function truhla(x, z, ry = 0) {
    const y = P.vyska(x, z);
    kocka(0x7a4c26, x, y + 0.35, z, 1.2, 0.65, 0.75, ry);
    kus(0x8d5a2e, new THREE.CylinderGeometry(0.38, 0.38, 1.2, 10, 1, false, 0, Math.PI), x, y + 0.68, z, 0, ry, Math.PI / 2);
    for (const u of [-0.42, 0.42]) kocka(0xd9a93a, x + Math.cos(ry) * u, y + 0.5, z - Math.sin(ry) * u, 0.09, 0.95, 0.8, ry);
    for (let i = 0; i < 7; i++) kus(0xf2c53a, new THREE.CylinderGeometry(0.1, 0.1, 0.03, 8), x + (r() - 0.5) * 1.8, y + 0.04, z + 0.6 + r() * 0.6, (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4);
    kolizie.push([x, z, 0.7]);
  }
  function ohnisko(x, z) {
    const y = P.vyska(x, z);
    for (let i = 0; i < 9; i++) kamen(0x6f747d, x + Math.cos(i * 0.7) * 0.8, y + 0.1, z + Math.sin(i * 0.7) * 0.8, 0.27);
    for (let i = 0; i < 3; i++) tyc(0x2a2420, [x + Math.cos(i * 2.1) * 0.55, y + 0.08, z + Math.sin(i * 2.1) * 0.55], [x - Math.cos(i * 2.1) * 0.25, y + 0.3, z - Math.sin(i * 2.1) * 0.25], 0.08);
    kolizie.push([x, z, 0.9]);
  }
  function muzik(x, z, n = 6, s = 1) {
    let y = P.vyska(x, z);
    for (let i = 0; i < n; i++) { const v = (0.85 - i * 0.1) * s; kamen(i % 2 ? 0x8d97a6 : 0x727d8e, x + (r() - 0.5) * 0.15, y + v * 0.28, z + (r() - 0.5) * 0.15, v * 0.65, 0.55); y += v * 0.55; }
    kolizie.push([x, z, 0.55 * s]);
  }
  // kos na vajcia
  function kos(x, z) {
    const y = P.vyska(x, z);
    kus(0xb98d4c, new THREE.CylinderGeometry(0.45, 0.32, 0.6, 10, 1, true), x, y + 0.3, z);
    for (const v of [0.15, 0.45, 0.6]) kus(0x8c6630, new THREE.TorusGeometry(0.33 + v * 0.2, 0.04, 4, 12), x, y + v, z, Math.PI / 2);
    for (let i = 0; i < 7; i++) kus(i % 2 ? 0xbfe3e0 : 0xf3ead6, new THREE.IcosahedronGeometry(0.13, 1), x + (r() - 0.5) * 0.5, y + 0.52 + r() * 0.1, z + (r() - 0.5) * 0.5, 0, 0, 0, [1, 1.3, 1]);
  }
  // rozbity cln na plazi
  function vrak(x, z, ry, s = 1) {
    const y = P.vyska(x, z), cr = Math.cos(ry), sr = Math.sin(ry), b = (u, v, w) => [x + (u * cr + w * sr) * s, y + v * s, z + (-u * sr + w * cr) * s];
    tyc(0x4e3520, b(-4, 0.15, 0), b(4, 0.25, 0), 0.2 * s, 6);
    tyc(0x4e3520, b(4, 0.2, 0), b(5, 1.9, 0), 0.18 * s, 6);
    for (let i = -3; i <= 3; i++) {
      const w = 1.6 * (1 - (i / 4.4) ** 2);
      for (const k of [-1, 1]) {
        if (r() < 0.2) continue;
        tyc(0x6b4a2a, b(i * 1.1, 0.2, 0), b(i * 1.1, 0.5, k * w * 0.8), 0.09 * s, 4);
        tyc(0x6b4a2a, b(i * 1.1, 0.5, k * w * 0.8), b(i * 1.1, 1.35 + r() * 0.3, k * w), 0.08 * s, 4);
      }
    }
    for (const [k, v] of [[-1, 0.65], [-1, 1.05], [1, 0.6]]) for (let i = -3; i < 3; i++) {
      if (r() < 0.25) continue;
      const w = j => k * 1.6 * (1 - (j / 4.4) ** 2) * (0.75 + v * 0.22);
      tyc(0x8b6538, b(i * 1.1, v, w(i)), b((i + 1) * 1.1, v, w(i + 1)), 0.13 * s, 4);
    }
    tyc(0x5a3e24, b(-0.5, 0.3, 0.5), b(2.5, 0.35, 4.5), 0.14 * s, 6);             // zlomeny stazen
    kocka(0xe4dcc4, ...b(1.6, 0.22, 3.4), 2.2 * s, 0.05, 1.5 * s, ry + 0.9);
    for (const u of [-2.2, 0, 2.2]) kolizie.push([b(u, 0, 0)[0], b(u, 0, 0)[2], 1.3 * s]);
  }

  // ---- kriedle krúžiacich vtakov (animacia sama v onBeforeRender); kridla = [[x, y, z, polomer, pocet], ...] ----
  function kridle(zoznam) {
    const vtaci = [];
    for (const [x, y, z, pol, n] of zoznam) for (let i = 0; i < n; i++)
      vtaci.push({ x, y: y + (r() - 0.5) * pol * 0.35, z, r: pol * (0.45 + r() * 0.75), w: (0.16 + r() * 0.2) * (r() < 0.8 ? 1 : -1), a: r() * 6.28, f: r() * 6.28, s: 0.9 + r() * 0.6 });
    const matT = P.mat(0xf6f5ee, { flatShading: true }), matK = P.mat(0xb7c1cc, { side: THREE.DoubleSide, flatShading: true });
    const telo = new THREE.OctahedronGeometry(0.22, 0).scale(0.75, 0.7, 2.1);
    const kridlo = new THREE.BufferGeometry();
    kridlo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.2, 0, 0, -0.18, 0.75, 0, 0, 0.75, 0, 0, 0, 0, -0.18, 1.45, 0, -0.32], 3));
    kridlo.computeVertexNormals();
    const T = new THREE.InstancedMesh(telo, matT, vtaci.length), L = new THREE.InstancedMesh(kridlo, matK, vtaci.length), R = new THREE.InstancedMesh(kridlo, matK, vtaci.length);
    const m = new THREE.Matrix4(), k = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s = new THREE.Vector3();
    const hyb = cas => {
      vtaci.forEach((b, i) => {
        const a = b.a + cas * b.w, sm = Math.sign(b.w), mach = 0.5 + 0.5 * Math.sin(cas * 0.4 + b.f);
        e.set(0, Math.atan2(-Math.sin(a) * sm, Math.cos(a) * sm), -sm * 0.3);
        m.compose(v.set(b.x + Math.cos(a) * b.r, b.y + Math.sin(cas * 0.55 + b.f) * 2.2, b.z + Math.sin(a) * b.r), q.setFromEuler(e), s.setScalar(b.s));
        T.setMatrixAt(i, m);
        const kmit = Math.sin(cas * 7.5 + b.f * 3) * 0.55 * mach + 0.14;
        R.setMatrixAt(i, k.makeRotationZ(kmit).premultiply(m));
        L.setMatrixAt(i, k.makeRotationZ(-kmit).scale(s.set(-1, 1, 1)).premultiply(m));
      });
      T.instanceMatrix.needsUpdate = L.instanceMatrix.needsUpdate = R.instanceMatrix.needsUpdate = true;
    };
    hyb(0);
    T.onBeforeRender = () => hyb(performance.now() / 1000);
    for (const im of [T, L, R]) { im.frustumCulled = false; im.castShadow = false; objekty.push(im); }
  }

  function hotovo() {
    const g = mergeGeometries(geos);
    g.computeBoundingSphere();
    objekty.push(new THREE.Mesh(g, P.mat(0xffffff, { vertexColors: true, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 0.3 })));
    return { objekty, kolizie };
  }
  return { r, kus, tyc, kocka, kamen, pilier, obklad, stlp, obluk, trs, vtak, hniezdo, kolonia, rimsy, palma, most, truhla, ohnisko, muzik, kos, vrak, kridle, kolizie, hotovo };
}

// ---------- vegetacia: rovnake zony pre celu oblast ----------
export const ZONY = {
  plaz:     { palma: 0.45, trava: 3, kamienky: 0.5, ker: 0.04 },
  haj:      { palma: 0.9, monstera: 0.35, papradie: 0.4, hibiskus: 0.17, ker: 0.17, ibistek: 0.08, trava: 16, kvet: 0.3, huba: 0.1 },
  les:      { strom: 0.85, papradie: 1.2, monstera: 0.35, spiral: 0.2, huba: 0.35, bobule: 0.11, ker: 0.19, balvan: 0.05, trava: 10 },
  luka:     { trava: 30, kvet: 0.84, ker: 0.11, bobule: 0.1, hibiskus: 0.08, aloe: 0.08, kamienky: 0.25, balvan: 0.03 },
  planina:  { trava: 26, kvet: 1.08, aloe: 0.25, ker: 0.09, balvan: 0.07, kamienky: 0.5 },
  kroviny:  { ker: 0.5, bobule: 0.25, ibistek: 0.19, aloe: 0.2, strom: 0.12, trava: 14, kvet: 0.3, papradie: 0.3 },
  skaly:    { balvan: 0.45, kamienky: 1.4, aloe: 0.3, trava: 7, ker: 0.06, kvet: 0.09 },
};
// redsia verzia zon pre velke ostrovy (vykon): kriky, kvety a stromy krat k, trava ostava
export const riedke = (zony, k) => Object.fromEntries(Object.entries(zony).map(([m, z]) => [m, Object.fromEntries(Object.entries(z).map(([d, h]) => [d, d === 'trava' || d === 'balvan' || d === 'kamienky' ? h : h * k]))]));
// strmost bodu terenu (na vyber skalnej zony); vyska = funkcia vyska ostrova
export const strmy = (o, x, z, h, P) => Math.abs(o.vyska(x + 2, z, P) - h) + Math.abs(o.vyska(x, z + 2, P) - h) > 2.2;
