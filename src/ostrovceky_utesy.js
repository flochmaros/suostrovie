// Ostrovceky pasma 4 (Burkove utesy): skalne stlpy, skalky s plazou, dvojite stlpy a piesocne kosy.
// Vsetko je deterministicke zo seedu ostrovceka. Teren (vyska) dava zaklad a pláže, vysoke stlpy su samostatne modely.
// API pre svet.js:  nastavUtesovy(o)             vyberie typ a doplni farby, farba(), pamiatky() (modely + kolizie)
//                   vyskaUtesoveho(o, dx, dz)    vyska terenu (dx, dz = od stredu ostrovceka; volat len po d <= 1.8 * R)
// o.utes = { typ, cierny: 0 biely piesok | 1 cierny | 2 pol na pol, c, s (smer dlhej osi), stlpy: [{u, v, r, h, x, z}], vrak }
// u = pozdlz ostrovceka (po obvode kruhu pasma), v = naprieč.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, fbm, rng, smooth, lerp, clamp } from './ostrovy/pomoc.js';

export const VIETOR_UTESOV = { x: -0.98, z: 0.2 };     // veterne palmy sa ohybaju tymto smerom = po vetre (pasat fuka z vychodu na zapad: -x), cele pasmo rovnako

const stlp = (u, v, r, h) => ({ u, v, r, h });
const TVARY = {
  stlp(R, r) {                                          // vysoky skalny stlp + 1-2 ihly okolo
    const st = [stlp((r() - 0.5) * 0.2 * R, (r() - 0.5) * 0.1 * R, clamp(R * 0.24, 4.5, 8.5), 17 + r() * 13)];
    for (let i = 0, n = 1 + Math.floor(r() * 2); i < n; i++) {
      const a = r() * 6.283;
      st.push(stlp(st[0].u + Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.42, 1.6 + r() * 1.6, 5 + r() * 8));
    }
    return st;
  },
  plaz(R, r) { return [stlp(R * 0.62, (r() - 0.5) * 0.2 * R, clamp(R * 0.17, 3, 6), 10 + r() * 10), stlp(R * 1.2, (r() - 0.5) * 0.4 * R, 1.8 + r(), 4 + r() * 5)]; },
  dvojstlp(R, r) {
    const a = clamp(R * 0.2, 3.8, 7);
    return [stlp(-R * 0.46, (r() - 0.5) * 0.12 * R, a, 14 + r() * 11), stlp(R * 0.46, (r() - 0.5) * 0.12 * R, a * (0.7 + r() * 0.2), 9 + r() * 9)];
  },
  kosa(R, r) { return r() < 0.75 ? [stlp(-R * 1.2, -R * 0.2, 1.8 + r() * 1.8, 5 + r() * 8)] : []; },
};

export function nastavUtesovy(o) {
  const r = rng(o.seed * 91 + o.bx * 7919 + o.bz * 104729);
  const t = r();
  const typ = t < 0.28 ? 'stlp' : t < 0.6 ? 'plaz' : t < 0.78 ? 'dvojstlp' : 'kosa';
  // dlha os lezi pozdlz kruhu pasma -> na mape tvoria ostrovceky retaz
  const uhol = Math.atan2(o.z - 260, o.x - 260) + Math.PI / 2 + (r() - 0.5) * 0.6;
  const stlpy = TVARY[typ](o.R, r);
  const c = Math.cos(uhol), s = Math.sin(uhol);
  for (const p of stlpy) { p.x = p.u * c - p.v * s; p.z = p.u * s + p.v * c; }   // lokalne x, z
  const cierny = typ === 'stlp' || typ === 'dvojstlp' ? 1 : typ === 'plaz' ? (r() < 0.65 ? 2 : 1) : 0;
  o.utes = { typ, c, s, uhol, cierny, stlpy, ohyb: (r() < 0.5 ? -1 : 1) * (0.2 + r() * 0.2), hora: 5 + o.R * 0.16 + r() * 3,
    vrak: (typ === 'kosa' || typ === 'plaz') && r() < 0.4, hniezdo: typ === 'stlp' || r() < 0.35, seed: Math.floor(r() * 1e6) };
  o.farby = { tr: [0x7ecb4a, 0x5cb03c], piesok: 0xf4ead0, dno: 0xd9cfae, skala: 0x76818d, hl: 0xa48a5c, hlPrah: 0.42, plaz: 1.0 };
  o.farba = farbaUtesoveho.bind(null, o);
  o.pamiatky = P => modelyUtesoveho(o, P);
}

// ---------- teren ----------
export function vyskaUtesoveho(o, dx, dz) {
  const U = o.utes, R = o.R, u = dx * U.c + dz * U.s;
  let v = -dx * U.s + dz * U.c;
  const n = fbm(dx * 0.045, dz * 0.045, o.seed);
  let t, h;
  if (U.typ === 'kosa') {                               // uzka zahnuta kosa, na jednom konci sirsia s travou
    v -= U.ohyb * (u * u / R - R * 0.4);
    const sirka = R * (0.26 + 0.14 * smooth(0, 0.7 * R, u) );
    t = 1 - Math.hypot(u / (1.28 * R), v / sirka) + 0.16 * n;
    h = t >= 0 ? Math.min(t * 2.6, 1) * (1.35 + 1.5 * smooth(0.1 * R, 0.65 * R, u)) + n * 0.25 : -(-t * 9 + t * t * 55);
  } else {
    const [a, b] = U.typ === 'stlp' ? [0.62, 0.5] : U.typ === 'dvojstlp' ? [0.98, 0.52] : [1.14, 0.64];
    t = 1 - Math.hypot(u / (a * R), v / (b * R)) + 0.26 * n;
    if (t < 0) h = -(-t * 13 + t * t * 70);
    else if (U.typ === 'plaz') {                        // plocha plaz, smerom k +u stupa skalnata hlava
      const hlava = smooth(0.62, 0.12, Math.hypot(u - 0.52 * R, v * 1.15) / R + 0.12 * n);
      let skala = hlava * U.hora * Math.min(t * 3.2, 1) * (1 + 0.4 * fbm(dx * 0.16, dz * 0.16, o.seed + 5));
      const stupen = skala / 2.4;                       // skalne stupne: rovne police a strme steny
      skala = lerp(skala, (Math.floor(stupen) + smooth(0.55, 0.95, stupen % 1)) * 2.4, 0.75);
      h = Math.min(t * 3, 1) * (1.9 + 0.8 * n) + skala;
    } else h = 0.15 + 1.5 * Math.sqrt(t) + 0.4 * n;
    if (U.typ === 'dvojstlp' && h > -2) h = lerp(h, -2.2, smooth(0.17 * R, 0.07 * R, Math.abs(u + n * 3)));   // prieliv medzi stlpmi
  }
  for (const p of U.stlpy) {                            // skalna pata pod kazdym stlpom (vidno ju aj na mape)
    const q = Math.hypot(dx - p.x, dz - p.z) / (p.r * 1.75) + 0.18 * n;
    if (q < 1.7) h = Math.max(h, q < 1 ? 0.35 + p.r * 0.42 * (1 - q * q) : 0.35 - (q - 1) * 9);
  }
  return h;
}

const CIERNY = new THREE.Color(0x2e2c2f), PATA = new THREE.Color(0x737c86), VRSTVA = new THREE.Color();
function farbaUtesoveho(o, x, z, h, f) {
  const U = o.utes;
  let k = U.cierny === 1 ? 1 : U.cierny === 2 ? smooth(4, -4, -x * U.s + z * U.c + noise(x * 0.07, z * 0.07, o.seed) * 7) : 0;
  if (k > 0) {
    k *= smooth(-2.4, -0.5, h);
    f.piesok.lerp(CIERNY, k * 0.95);
  }
  if (U.typ === 'plaz') {                               // skalna hlava: sivomodre vrstvy, zelen len na policiach
    const w = smooth(2.6, 4.2, h);
    if (w > 0) {
      f.trava.lerp(VRSTVA.copy(PATA).multiplyScalar(0.88 + 0.3 * (Math.floor(h * 0.7 + noise(x * 0.15, z * 0.15, 3)) & 1)), w * smooth(-0.25, 0.15, noise(x * 0.13, z * 0.13, o.seed)));
      f.piesok.lerp(PATA, w);
    }
  }
  for (const p of U.stlpy) {
    const w = smooth(1.6, 1.05, Math.hypot(x - p.x, z - p.z) / (p.r * 1.2) + noise(x * 0.3, z * 0.3, 7) * 0.25);
    if (w > 0) { f.piesok.lerp(PATA, w * smooth(-1, 0.4, h)); f.trava.lerp(PATA, w * 0.8); }
  }
}

// ---------- modely (vsetko 1 geometria s farbami vo vrcholoch na ostrovcek) ----------
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
const C = h => new THREE.Color(h);
const PASY = [0x535e69, 0x626a70, 0x444d59, 0x5c6366, 0x4b545f, 0x6a6f70].map(C);
const MOKRA = C(0x353b40), GUANO = C(0xaaa89a), MACH = C(0x44752e), RIASY = C(0x4d6a30);

// ofarbi po trojuholnikoch: fn(stred, normala) -> THREE.Color
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), st = new THREE.Vector3(), no = new THREE.Vector3();
function farbi(g, fn) {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const p = g.attributes.position, f = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    va.fromBufferAttribute(p, i); vb.fromBufferAttribute(p, i + 1); vc.fromBufferAttribute(p, i + 2);
    st.copy(va).add(vb).add(vc).divideScalar(3);
    no.copy(vc).sub(vb).cross(va.sub(vb)).normalize();
    const c = fn(st, no);
    for (let j = 0; j < 3; j++) f.set([c.r, c.g, c.b], (i + j) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(f, 3));
  return g;
}
const jednofarebne = (g, farba, r, rozptyl = 0.12) => { const c = new THREE.Color(); return farbi(g, () => c.setHex(farba).multiplyScalar(1 - rozptyl / 2 + r() * rozptyl)); };

// skalny stlp: zarez od vln pri hladine, vodorovne vrstvy, mierne naklonený, hore zelena ciapka
function geoStlpu(p, r, out) {
  const spodok = -4, V = p.h - spodok, posun = r() * 100, nx = (r() - 0.5) * 0.16, nz = (r() - 0.5) * 0.16;
  const g = new THREE.CylinderGeometry(1, 1, V, p.r > 3 ? 15 : 9, Math.max(7, Math.round(V / 1.5)), false).translate(0, spodok + V / 2, 0);
  const q = g.attributes.position;
  const hrubka = y => {
    const t = clamp(y / p.h, 0, 1);
    const profil = y < 0 ? 1.35 : lerp(1.18, p.r > 3 ? 0.7 : 0.25, Math.pow(t, 1.3));
    const zarez = 1 - 0.2 * Math.exp(-(((y - 1.3) / 0.9) ** 2));        // vymleta skala pri hladine
    return p.r * profil * zarez * (1 + 0.11 * Math.sin(y * 1.35 + posun) * Math.sin(y * 0.47 + posun * 2));
  };
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), d = Math.hypot(x, z);
    const sum = 1 + 0.55 * noise(x * 1.7 + posun, y * 0.17, z * 1.7) + 0.2 * noise(x * 4 + posun, y * 0.6, z * 4);
    const s = d < 0.01 ? 0 : hrubka(y) * sum;
    const dy = d < 0.01 || y <= spodok + 0.1 ? 0 : noise(x * 2.3, y * 0.31 + posun, z * 2.3) * 1.1;
    q.setXYZ(i, p.x + x * s + nx * Math.max(0, y), y + dy, p.z + z * s + nz * Math.max(0, y));
  }
  const sf = new THREE.Color();
  out.push(farbi(g, (s, n) => {
    if (s.y < 1.0 + noise(s.x, s.z, 3) * 0.7) return sf.copy(s.y < 0.3 ? MOKRA : RIASY).lerp(MOKRA, 0.45);
    if (n.y > 0.55 && s.y > p.h * 0.35 && noise(s.x * 0.4, s.y * 0.3, s.z * 0.4) > 0.08) return sf.copy(MACH).multiplyScalar(0.85 + r() * 0.3);
    sf.copy(PASY[Math.floor(Math.abs(s.y * 0.42 + noise(s.x * 0.12, s.z * 0.12, posun) * 1.6)) % PASY.length]);
    if (s.y > p.h * 0.55 && noise(s.x * 0.55, s.y * 0.13, s.z * 0.55) > 0.3) sf.lerp(GUANO, 0.55);
    return sf.multiplyScalar(0.93 + r() * 0.14);
  }));
  const vx = p.x + nx * p.h, vz = p.z + nz * p.h, sirka = p.r * (p.r > 3 ? 0.82 : 0.35);
  if (p.r <= 2.2) return;
  const ciapka = (x, y, z, s, vyska, farba) => out.push(jednofarebne(
    new THREE.IcosahedronGeometry(1, 1).scale(s, s * vyska, s * (0.8 + r() * 0.4)).rotateY(r() * 6.28).translate(x, y, z), farba, r, 0.28));
  ciapka(vx, p.h - 0.15, vz, sirka, 0.42, 0x4c8c30);
  for (let i = 0; i < 6; i++) {                          // kriky a previsnute trsy na okraji
    const a = r() * 6.283, d = sirka * (0.55 + r() * 0.4);
    ciapka(vx + Math.cos(a) * d, p.h - 0.1 - (d / sirka > 0.8 ? 0.7 : 0), vz + Math.sin(a) * d, sirka * (0.2 + r() * 0.22), 0.75, [0x3f7f2a, 0x5f9c38, 0x2f6c2a][i % 3]);
  }
  return [vx, p.h + sirka * 0.3, vz];
}

function hniezdo(x, y, z, r, out) {
  out.push(jednofarebne(new THREE.TorusGeometry(0.75, 0.3, 5, 11).rotateX(Math.PI / 2).translate(x, y + 0.2, z), 0x8a6a40, r, 0.5));
  for (let i = 0; i < 14; i++) {
    const a = r() * 6.283;
    out.push(jednofarebne(new THREE.CylinderGeometry(0.03, 0.04, 0.8 + r() * 0.6, 4).rotateZ(Math.PI / 2 + (r() - 0.5) * 0.5)
      .rotateY(-a + Math.PI / 2 + (r() - 0.5)).translate(x + Math.cos(a) * 0.8, y + 0.2 + r() * 0.3, z + Math.sin(a) * 0.8), 0xa88a58, r, 0.4));
  }
  for (let i = 0; i < 3; i++) out.push(jednofarebne(new THREE.IcosahedronGeometry(0.22, 1).scale(1, 0.85, 1.3)
    .rotateY(r() * 6.28).translate(x + Math.cos(i * 2.1) * 0.3, y + 0.25, z + Math.sin(i * 2.1) * 0.3), 0xeeead8, r, 0.08));
}

// vybieleny naplaveny kmen s dvoma pahylmi konarov
function naplavene(x, y, z, uhol, dlz, r, out) {
  const kus = (l, a, b, dx, dy, dz, rz, ry) => out.push(jednofarebne(new THREE.CylinderGeometry(a, b, l, 6, 3)
    .rotateZ(Math.PI / 2 + rz).rotateY(ry).translate(dx, dy, dz), 0xb7ac99, r, 0.22));
  kus(dlz, 0.16, 0.3, x, y + 0.22, z, (r() - 0.5) * 0.12, uhol);
  for (let i = 0; i < 2; i++) {
    const t = (r() - 0.3) * dlz * 0.6;
    kus(0.8 + r(), 0.04, 0.12, x + Math.cos(uhol) * t, y + 0.5, z - Math.sin(uhol) * t, 0.5 + r() * 0.6, uhol + 0.8 + r() * 1.2);
  }
}

// zvysok malej lode: kyl, rebra, kus bocnice a zlomeny stozar
function vrakModel(x, y, z, uhol, r, out) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, uhol, 0.04, 'YXZ')), new THREE.Vector3(1, 1, 1));
  const diel = (g, farba) => out.push(jednofarebne(g.applyMatrix4(m), farba, r, 0.35));
  diel(new THREE.BoxGeometry(8.4, 0.28, 0.34).translate(0, 0.14, 0), 0x4a3524);
  for (let i = 0; i < 7; i++) {
    const px = -3.3 + i * 1.1, W = 1.75 * Math.sqrt(1 - (px / 4.6) ** 2);
    for (const s of [-1, 1]) {
      if (r() < 0.18) continue;
      const k = new THREE.QuadraticBezierCurve3(new THREE.Vector3(px, 0.15, 0), new THREE.Vector3(px, 0.15, s * W * 1.25), new THREE.Vector3(px, 1.2 + r() * 0.9, s * W));
      diel(new THREE.TubeGeometry(k, 7, 0.11, 4, false), 0x5b432d);
    }
  }
  for (let i = 0; i < 3; i++) diel(new THREE.BoxGeometry(3.2 + r() * 3, 0.26, 0.09).rotateX(-0.45 - i * 0.12).translate((r() - 0.5) * 1.5, 0.45 + i * 0.32, 1.15 + i * 0.2), i % 2 ? 0x7a5c3e : 0x6b4f35);
  diel(new THREE.CylinderGeometry(0.11, 0.18, 4.6, 6).rotateZ(1.15).translate(0.4, 1.15, -0.5), 0x6e5438);
  diel(new THREE.BoxGeometry(1.0, 0.7, 0.8).rotateY(0.5).translate(-4.6, 0.4, 1.9), 0x8a6236);
}

// bod na suchej plazi: z vonku dovnutra po ceste pod uhlom a, kym vyska neprekroci h0
function bodNaPlazi(o, P, a, h0) {
  for (let d = o.R * 1.6; d > 0; d -= 0.8) {
    const x = Math.cos(a) * d, z = Math.sin(a) * d, h = P.vyska(x, z);
    if (h > h0) return h < h0 + 1 && !o.utes.stlpy.some(p => Math.hypot(x - p.x, z - p.z) < p.r * 1.8) ? [x, h, z] : null;
  }
  return null;
}

function modelyUtesoveho(o, P) {
  const U = o.utes, r = rng(U.seed), geo = [], kolizie = [];
  U.stlpy.forEach((p, i) => {
    const vrch = geoStlpu(p, r, geo);
    kolizie.push([p.x, p.z, p.r * 1.05, { lenLode: false }]);
    if (i === 0 && U.hniezdo && vrch && U.typ === 'stlp') hniezdo(vrch[0], vrch[1] - 0.25, vrch[2], r, geo);
  });
  let polozene = 0;
  const drevo = U.typ === 'kosa' || U.typ === 'plaz' ? 3 : 1;
  for (let pokus = 0; pokus < 14 && polozene < drevo; pokus++) {
    const b = bodNaPlazi(o, P, r() * 6.283, 0.55);
    if (!b) continue;
    naplavene(b[0], b[1], b[2], r() * 6.283, 2 + r() * 2.8, r, geo);
    polozene++;
  }
  if (U.vrak) for (let pokus = 0; pokus < 12; pokus++) {
    const a = r() * 6.283, b = bodNaPlazi(o, P, a, 0.25);
    if (!b) continue;
    vrakModel(b[0], b[1], b[2], -a + 1.2, r, geo);
    kolizie.push([b[0], b[2], 1.8]);
    break;
  }
  if (U.hniezdo && U.typ !== 'stlp') {
    const b = bodNaPlazi(o, P, r() * 6.283, 0.9);
    if (b) hniezdo(b[0], b[1] - 0.1, b[2], r, geo);
  }
  if (!geo.length) return { objekty: [], kolizie };
  const mesh = new THREE.Mesh(mergeGeometries(geo), MAT);
  mesh.userData.vlastnaGeo = true;                      // svet.js ju uvolni spolu s ostrovom
  for (const g of geo) g.dispose();
  return { objekty: [mesh], kolizie };
}
