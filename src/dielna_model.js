// 3D casti Kovacskej dielne predkov: model z Blenderu (modely/dielna/dielna.glb, skript nastroje/blender/dielna.py),
// nahradny model z kodu (ked .glb chyba alebo ?bezglb) a animovana lava / tekute zelezo (shader + stuhy).
// Suradnice modelu: x = t (do boku), y = vyska nad morom, z = s (od stredu krateru dolu svahom).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
const loader = new GLTFLoader().setDRACOLoader(draco);
let VZOR = null;
if (!(typeof location !== 'undefined' && new URLSearchParams(location.search).has('bezglb'))) {
  try { VZOR = (await loader.loadAsync(new URL('../modely/dielna/dielna.glb', import.meta.url).href)).scene; }
  catch (e) { console.warn('Dielna: model z Blenderu sa nenacital, ostava model z kodu', e.message); }
}

export function modelDielne() {
  const g = VZOR || modelZKodu(), uzly = {}, mat = {};
  g.traverse(o => {
    if (o.name && !uzly[o.name]) uzly[o.name] = o;
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    mat[o.material.name] ??= o.material;
  });
  return { g, uzly, mat };
}

// ---------- nahradny model z kodu: rovnake mena objektov, jednoduche kvadre ----------
function modelZKodu() {
  const M = (meno, farba, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: farba, roughness: 0.95, flatShading: true, ...o }); m.name = meno; return m; };
  const kam = M('kamen', 0x4a443f), svet = M('kamen2', 0x7a7064), kov = M('kov', 0x8a6a34, { metalness: 0.6, roughness: 0.5 }), tvar = M('tvar', 0xffa040);
  const zar = n => M(n, 0x2a140a, { emissive: 0xff6a14, emissiveIntensity: 1 });
  const runy = Object.fromEntries(['stavidlo', 'kotol', 'formy', 'kovadlina'].map(c => [c, zar('runa_' + c)]));
  const zk = zar('zar_kotol'), oci = zar('oci'), kom = zar('zar_komin');
  const koren = new THREE.Group();
  const uzol = (meno, poz = [0, 0, 0], rodic = koren) => { const u = new THREE.Group(); u.name = meno; u.userData.abs = poz; const p = rodic.userData.abs || [0, 0, 0]; u.position.set(poz[0] - p[0], poz[1] - p[1], poz[2] - p[2]); rodic.add(u); return u; };
  const daj = (u, geo, m, x, y, z) => { const k = new THREE.Mesh(geo, m), p = u.userData.abs; k.position.set(x - p[0], y - p[1], z - p[2]); u.add(k); return k; };
  const B = (u, w, h, d, x, y, z, m = kam, rz = 0) => { const k = daj(u, new THREE.BoxGeometry(w, h, d), m, x, y, z); k.rotation.z = rz; return k; };
  const st = uzol('stavba');
  const FACE = [99, 113, 127, 143], Y = [38, 30, 23, 16], SCH = [15, 9, 15, 0];
  FACE.forEach((c, i) => {
    const z0 = i ? FACE[i - 1] : 83, dole = Y[i + 1] ?? 4.2, d = i < 3 ? 11 : 14;
    B(st, 40.6, 14, c - z0, 0, Y[i] - 7.02, (c + z0) / 2);
    B(st, 40.8, 0.4, 0.8, 0, Y[i] - 0.1, c, svet);
    for (let j = 0; j < 20; j++) { const top = Y[i] - (j + 0.5) * (Y[i] - dole) / 20; B(st, 5.4, 2, d / 20 + 0.05, SCH[i], top - 1, c + (j + 0.5) * d / 20, svet); }
    for (const x of [-12, 4]) B(st, 1.6, 1.6, 0.2, x, Y[i] - 2.6, c + 0.45, runy[['stavidlo', 'kotol', 'formy', 'kovadlina'][i]]);
  });
  B(st, 40, 12, 2, 0, 41, 82.4); B(st, 12, 14, 2, 0, 47, 82.8, svet); B(st, 3.6, 2.3, 0.4, 0, 43.7, 83.9, M('tma', 0x0d0a09));
  for (const x of [-3, 3]) B(st, 1.6, 0.6, 0.3, x, 50, 83.9, oci);
  for (const [x, h] of [[-16.5, 20], [16.5, 17]]) { daj(st, new THREE.CylinderGeometry(1.3, 2.5, h, 10), kam, x, 37.6 + h / 2, 87); daj(st, new THREE.CircleGeometry(1.1, 10).rotateX(-Math.PI / 2), kom, x, 37.7 + h, 87); }
  for (const x of [-8.5, 8.5]) { B(st, 6, 8, 4.6, x, 5.5, 147); B(st, 4, 7, 2.6, x, 13, 146.5, svet); B(st, 3, 3.4, 2.4, x, 18.4, 146.5, svet); }
  for (const x of [-5, 5]) B(st, 1, 2.6, 6, x, 39, 86.4, svet);
  const cast = {};
  for (const c of ['stavidlo', 'kotol', 'formy', 'kovadlina']) cast[c] = [uzol(c + '_cele'), uzol(c + '_zrucanina')];
  const sut = (u, x, y, z, rx, rz) => { for (let i = 0; i < 18; i++) { const s = 0.35 + (i * 7 % 5) * 0.14; B(u, s, s * 0.7, s, x + Math.sin(i * 2.4) * rx, y + s * 0.3, z + Math.cos(i * 1.7) * rz, i % 2 ? kam : svet, i); } };
  sut(cast.stavidlo[1], 0, 38, 91, 3, 2); sut(cast.kotol[1], 0, 30, 106, 3.5, 3); sut(cast.formy[1], 0, 23, 120.5, 4, 1.6); sut(cast.kovadlina[1], 0, 16, 134.5, 4, 2);
  for (const x of [-2.7, 2.7]) B(cast.stavidlo[0], 1.5, 7.4, 1.6, x, 41.7, 89.2, svet);
  B(cast.stavidlo[0], 4.1, 0.9, 1.3, 0, 45, 89.2, svet); B(cast.stavidlo[0], 1.1, 0.7, 1.5, 4.6, 38.35, 93, svet);
  B(uzol('brana', [0, 38, 89.45], cast.stavidlo[0]), 3.75, 2.7, 0.34, 0, 39.35, 89.45, kov);
  B(uzol('paka_stavidla', [4.6, 39.05, 93], cast.stavidlo[0]), 0.2, 1.7, 0.2, 4.6, 39.9, 93, kov);
  for (const x of [-2.95, 2.95]) B(cast.kotol[0], 0.9, 2.6, 1.4, x, 31.3, 106, svet);
  const kt = uzol('kotol_tavny', [0, 32.2, 106], cast.kotol[0]);
  daj(kt, new THREE.CylinderGeometry(2.25, 1.3, 2.7, 18, 1, true), M('kamen3', 0x55493f, { side: THREE.DoubleSide }), 0, 31.8, 106);
  daj(kt, new THREE.TorusGeometry(2.25, 0.15, 6, 24).rotateX(Math.PI / 2), zk, 0, 33.1, 106); B(kt, 0.9, 0.2, 0.9, 0, 33, 108.45, kov);
  daj(uzol('koleso', [3.75, 32.2, 106], cast.kotol[0]), new THREE.TorusGeometry(1.15, 0.12, 6, 20).rotateY(Math.PI / 2), kov, 3.75, 32.2, 106);
  const usek = (u, a, b) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), s = vb.clone().sub(va), k = B(u, 0.8, 0.2, s.length(), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.2, (a[2] + b[2]) / 2, svet); k.rotation.x = Math.atan2(-s.y, s.z); };
  const KOR = [[0, 31.05, 108.55], [0, 30.95, 112.9], [0, 24.85, 114.35], [0, 24.2, 119.3]];
  for (let i = 0; i < 3; i++) usek(cast.kotol[0], KOR[i], KOR[i + 1]);
  B(cast.formy[0], 7.8, 1.05, 2.7, 0, 23.5, 120.7, svet); B(cast.formy[0], 7.5, 0.1, 0.42, 0, 24.1, 119.25);
  const rozmery = { hruda: [0.8, 1.1], noz: [0.28, 1.5], sekera: [1, 0.65], krompac: [1.2, 0.5], mec: [0.5, 1.68] };
  Object.entries(rozmery).forEach(([meno, [w, d]], i) => {
    const x = -3 + i * 1.5;
    B(cast.formy[0], w + 0.1, 0.04, d + 0.1, x, 24.04, 120.82, M('tma', 0x0d0a09));
    daj(uzol('tvar_' + meno, [x, 24.07, 120.82]), new THREE.BoxGeometry(w, 0.09, d), tvar, x, 24.11, 120.82);
  });
  B(cast.kovadlina[0], 2.9, 0.7, 2, 0, 16.35, 134.5, svet); B(cast.kovadlina[0], 0.8, 0.5, 0.6, 0, 16.95, 134.5, kov); B(cast.kovadlina[0], 1.8, 0.35, 0.9, 0, 17.375, 134.5, kov);
  B(cast.kovadlina[0], 1, 3.6, 1.2, -2.9, 17.8, 134.5, svet);
  const kl = uzol('kladivo', [-2.9, 19.9, 134.5], cast.kovadlina[0]);
  B(kl, 3.7, 0.3, 0.34, -1.55, 19.9, 134.5); B(kl, 0.34, 1.5, 0.34, -0.05, 19.05, 134.5); B(kl, 1, 0.9, 0.78, 0, 18.07, 134.5, kov);
  for (const x of [3.88, 5.32]) B(cast.kovadlina[0], 0.38, 0.92, 3, x, 16.46, 134.5, svet);
  for (const z of [133.15, 135.85]) B(cast.kovadlina[0], 1.8, 0.92, 0.36, 4.6, 16.46, z, svet);
  return koren;
}

// ---------- animovana lava / tekute zelezo ----------
// uv.x = napriec stuhou (-1..1), uv.y = vzdialenost pozdlz v metroch. uCelo / uChvost = od-do kam tecie.
export function lavaMaterial(cas, { farby = [0x1c0603, 0xff4a06, 0xffc838], jas = 1, rychlost = 1, hustota = 1 } = {}) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const u = {
    uCas: cas, uCelo: { value: 1e6 }, uChvost: { value: -1e6 }, uJas: { value: jas }, uRych: { value: rychlost }, uHust: { value: hustota },
    uA: { value: new THREE.Color(farby[0]) }, uB: { value: new THREE.Color(farby[1]) }, uC: { value: new THREE.Color(farby[2]) },
  };
  m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec2 vLUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLUv = uv;');
    sh.fragmentShader = `varying vec2 vLUv;
      uniform float uCas, uCelo, uChvost, uJas, uRych, uHust; uniform vec3 uA, uB, uC;
      float lh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ls(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(lh(i), lh(i + vec2(1, 0)), f.x), mix(lh(i + vec2(0, 1)), lh(i + 1.0), f.x), f.y); }
    ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (vLUv.y > uCelo || vLUv.y < uChvost) discard;
      float tok = uCas * uRych;
      vec2 p = vec2(vLUv.x * 1.6, vLUv.y * uHust);
      float n = ls(p * vec2(1.0, 0.7) - vec2(0.0, tok * 1.1)) * 0.6 + ls(p * vec2(2.3, 1.9) - vec2(tok * 0.2, tok * 2.3)) * 0.4;
      float okraj = smoothstep(0.55, 1.0, abs(vLUv.x));
      n = n - okraj * 0.35 + smoothstep(1.6, 0.0, uCelo - vLUv.y) * 0.3;
      vec3 c = mix(uA, uB * 1.7, smoothstep(0.3, 0.55, n));
      c = mix(c, uC * 3.3, smoothstep(0.58, 0.8, n));
      diffuseColor.rgb = c * uJas;`);
  };
  return m;
}
// stuha pozdlz bodov [[t, y, s], ...] so sirkou; vodorovne napriec kolmo na smer, na vodopade drzi predchadzajuci smer
export function stuha(body, sirka, material, krok = 0.45) {
  const P = [];
  for (let i = 1; i < body.length; i++) {
    const a = new THREE.Vector3(...body[i - 1]), b = new THREE.Vector3(...body[i]), n = Math.max(1, Math.ceil(a.distanceTo(b) / krok));
    for (let j = i === 1 ? 0 : 1; j <= n; j++) P.push(a.clone().lerp(b, j / n));
  }
  const poz = [], uv = [], idx = [], bok = new THREE.Vector3(1, 0, 0);
  let d = 0;
  P.forEach((p, i) => {
    const smer = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]);
    if (Math.hypot(smer.x, smer.z) > 0.12 * smer.length()) {
      const nb = new THREE.Vector3(smer.z, 0, -smer.x).normalize();
      if (nb.dot(bok) < 0) nb.negate();
      bok.copy(nb);
    }
    if (i) d += p.distanceTo(P[i - 1]);
    const w = (typeof sirka === 'function' ? sirka(d, p) : sirka) / 2;
    for (const k of [-1, 0, 1]) {
      poz.push(p.x + bok.x * w * k, p.y + (k ? 0 : 0.045), p.z + bok.z * w * k);
      uv.push(k, d);
    }
    if (i) for (const k of [0, 1]) { const a = (i - 1) * 3 + k, b = i * 3 + k; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, material);
  m.userData.dlzka = d;
  return m;
}
// vodorovna hladina (kruh alebo obdlznik) s uv v metroch
export function hladina(geo, material) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.12, p.getZ(i));
  return new THREE.Mesh(geo, material);
}
