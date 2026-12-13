// Stavebnica pevnosti: moduly z Blenderu (modely/pevnost/moduly.glb, skript nastroje/blender/pevnost.py), nahradne
// moduly z kodu (ked .glb chyba alebo ?bezglb) a zlucovanie: tisice kamenov a rekvizit = JEDEN mesh na zonu (1 draw call).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const MATERIAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true, side: THREE.DoubleSide });
const MODULY = {};                                       // meno -> geometria (position, color, index)

// z lubovolnej geometrie urobi tvar { poz, farby, idx }
function tvar(geo, matica) {
  const g = matica ? geo.clone().applyMatrix4(matica) : geo;
  const p = g.attributes.position, c = g.attributes.color, poz = new Float32Array(p.count * 3), farby = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    poz.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
    farby.set(c ? [c.getX(i), c.getY(i), c.getZ(i)] : [1, 1, 1], i * 3);
  }
  const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: p.count }, (_, i) => i);
  return { poz, farby, idx };
}

if (!(typeof location !== 'undefined' && new URLSearchParams(location.search).has('bezglb'))) {
  try {
    const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
    const scena = (await new GLTFLoader().setDRACOLoader(draco).loadAsync(new URL('../modely/pevnost/moduly.glb', import.meta.url).href)).scene;
    scena.updateMatrixWorld(true);
    for (const uzol of scena.children) {
      const casti = [];
      uzol.traverse(o => { if (o.isMesh) casti.push(tvar(o.geometry, o.matrixWorld)); });
      if (casti.length) MODULY[uzol.name] = casti.length === 1 ? casti[0] : spojTvary(casti);
    }
  } catch (e) { console.warn('Pevnost: moduly z Blenderu sa nenacitali, ostavaju tvary z kodu', e.message); }
}

function spojTvary(casti) {
  const n = casti.reduce((a, c) => a + c.poz.length, 0), ni = casti.reduce((a, c) => a + c.idx.length, 0);
  const poz = new Float32Array(n), farby = new Float32Array(n), idx = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const c of casti) {
    poz.set(c.poz, o); farby.set(c.farby, o);
    for (let i = 0; i < c.idx.length; i++) idx[oi + i] = c.idx[i] + o / 3;
    o += c.poz.length; oi += c.idx.length;
  }
  return { poz, farby, idx };
}

// ---------- nahradne moduly z kodu: rovnake rozmery, jednoduche kvadre a valce ----------
function zKodu(meno) {
  const casti = [], farbi = (g, hex) => {
    const c = new THREE.Color(hex), n = g.attributes.position.count, f = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) f.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(f, 3));
    g.deleteAttribute('uv');
    casti.push(g);
  };
  const B = (w, h, d, x, y, z, f) => farbi(new THREE.BoxGeometry(w, h, d).translate(x, y, z), f);
  const V = (r1, r2, h, x, y, z, f, n = 8) => farbi(new THREE.CylinderGeometry(r1, r2, h, n).translate(x, y, z), f);
  const DREVO = 0x7a5232, TMAVE = 0x4a311c, KOV = 0x3a3d44;
  switch (meno) {
    case 'blok': case 'doska': B(0.97, 0.98, 0.98, 0, 0, 0, 0xeeeae4); break;
    case 'kol': V(0.47, 0.52, 1, 0, 0, 0, 0xeadfd0); break;
    case 'sudl': V(0.4, 0.4, 1.12, 0, 0.56, 0, DREVO, 8); V(0.45, 0.45, 0.07, 0, 0.3, 0, KOV, 8); V(0.45, 0.45, 0.07, 0, 0.85, 0, KOV, 8); break;
    case 'skala': farbi(new THREE.IcosahedronGeometry(0.62, 0), 0xe8e6e8); break;
    case 'sud': V(0.4, 0.4, 1.12, 0, 0.56, 0, DREVO, 10); V(0.48, 0.48, 0.08, 0, 0.3, 0, KOV, 10); V(0.48, 0.48, 0.08, 0, 0.85, 0, KOV, 10); break;
    case 'debna': B(0.94, 0.94, 0.94, 0, 0.5, 0, 0x94693f); B(1, 0.12, 1, 0, 0.94, 0, TMAVE); B(1, 0.12, 1, 0, 0.06, 0, TMAVE); break;
    case 'truhla': B(1.15, 0.5, 0.7, 0, 0.25, 0, TMAVE); B(1.15, 0.2, 0.6, 0, 0.6, 0, DREVO); B(0.15, 0.2, 0.05, 0, 0.45, 0.37, 0xd9a83a); break;
    case 'zelezo': B(1.2, 0.2, 0.8, 0, 0.1, 0, KOV); B(0.6, 0.15, 0.4, 0, 0.27, 0, 0x6a4130); break;
    case 'kotva': V(0.09, 0.09, 2, 0, 1.1, 0, KOV); B(1.6, 0.14, 0.14, 0, 0.2, 0, KOV); B(1, 0.12, 0.12, 0, 1.7, 0, TMAVE); break;
    case 'delo':
      B(0.7, 0.35, 1.2, 0, 0.4, -0.1, TMAVE); farbi(new THREE.CylinderGeometry(0.17, 0.27, 1.9, 10).rotateX(Math.PI / 2).translate(0, 0.78, 0.3), 0x25272c);
      for (const x of [-0.48, 0.48]) for (const z of [-0.5, 0.42]) farbi(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10).rotateZ(Math.PI / 2).translate(x, 0.24, z), DREVO);
      break;
    case 'fakla': V(0.06, 0.075, 2.2, 0, 1.1, 0, TMAVE); V(0.18, 0.08, 0.3, 0, 2.3, 0, KOV, 6); break;
    case 'lampas': V(0.08, 0.09, 3.15, 0, 1.57, 0, TMAVE); B(0.08, 0.08, 0.7, 0, 3.05, 0.32, TMAVE); B(0.34, 0.42, 0.34, 0, 2.55, 0.55, KOV); break;
    case 'stan':
      for (const s of [-1, 1]) farbi(new THREE.BoxGeometry(0.06, 2.62, 2.4).rotateZ(s * 0.61).translate(s * 0.75, 1.07, 0), 0xb9a98a);
      V(0.05, 0.05, 2.3, 0, 1.15, 1.2, TMAVE); break;
    case 'stol': B(2.1, 0.1, 1, 0, 0.84, 0, DREVO); for (const x of [-0.9, 0.9]) B(0.13, 0.8, 0.8, x, 0.4, 0, TMAVE); break;
    case 'lavica': B(2, 0.11, 0.42, 0, 0.45, 0, DREVO); for (const x of [-0.8, 0.8]) B(0.14, 0.42, 0.36, x, 0.2, 0, TMAVE); break;
    case 'postel': B(0.98, 0.35, 2.05, 0, 0.22, 0, TMAVE); B(0.9, 0.16, 1.9, 0, 0.46, 0, 0xb79a55); B(0.6, 0.12, 0.36, 0, 0.58, -0.7, 0xb9a98a); break;
    case 'ohnisko':
      for (let i = 0; i < 10; i++) B(0.45, 0.3, 0.45, Math.cos(i * 0.628) * 1.1, 0.13, Math.sin(i * 0.628) * 1.1, 0x55535a);
      B(0.9, 0.2, 0.9, 0, 0.1, 0, 0x2a1a10); V(0.28, 0.2, 0.4, 0, 0.98, 0, KOV); break;
    case 'studna': V(1.2, 1.2, 0.95, 0, 0.47, 0, 0x6c6a70, 12); for (const x of [-1.05, 1.05]) V(0.08, 0.08, 1.6, x, 1.7, 0, TMAVE); B(2.7, 0.1, 1.3, 0, 2.6, 0, DREVO); break;
    case 'kos': for (const x of [-0.6, 0.6]) V(0.08, 0.08, 1.6, x, 0.75, 0, KOV); V(0.86, 0.4, 0.8, 0, 1.8, 0, KOV, 10); break;
    case 'vlajka': V(0.07, 0.11, 7, 0, 3.5, 0, TMAVE); B(1.9, 1.25, 0.04, 1.05, 6.2, 0, 0x16130f); B(0.45, 0.4, 0.07, 1, 6.3, 0, 0xe6dfcc); break;
    case 'cln': B(1.7, 0.5, 2.8, 0, 0.08, 0.2, DREVO); B(0.9, 0.5, 0.9, 0, 0.08, -1.5, TMAVE); break;
    case 'brana_kridlo': B(4, 4.4, 0.3, 2, 2.2, 0, DREVO); for (const y of [0.5, 2.2, 3.85]) B(3.96, 0.22, 0.4, 2, y, 0, KOV); break;
    case 'mreza': for (let i = 0; i < 12; i++) V(0.05, 0.05, 3.6, -2.2 + i * 0.4, 1.8, 0, KOV, 6); for (const y of [0.35, 1.5, 3.55]) B(4.5, 0.11, 0.09, 0, y, 0, KOV); break;
    case 'mreza_klietky': for (let i = 0; i < 5; i++) V(0.028, 0.028, 2.8, -0.4 + i * 0.2, 1.4, 0, KOV, 5); for (const y of [0.08, 2.74]) B(1, 0.07, 0.07, 0, y, 0, KOV); break;
    case 'dvere_klietky': for (let i = 0; i < 8; i++) V(0.032, 0.032, 2.55, 0.06 + i * 0.21, 1.32, 0, KOV, 5); for (const y of [0.1, 1.3, 2.55]) B(1.62, 0.1, 0.09, 0.8, y, 0, KOV); break;
    case 'paka': V(0.055, 0.055, 1.05, 0, 0.52, 0, KOV); B(0.2, 0.2, 0.2, 0, 1.12, 0, 0x8c2f26); break;
    case 'podstavec_paky': B(0.5, 0.5, 0.8, 0, 0.25, 0, 0x55535a); break;
    case 'trup': {                                           // obrateny trup lode ako strecha: oblúk dlzky 1 (z), sirky 1 (x), vysky 1 (y), spodok otvoreny
      const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1, true, -Math.PI / 2, Math.PI), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getZ(i) * 2, p.getY(i));      // os valca -> z, obluk hore
      farbi(g, 0xe8e4de);
      for (const a of [-1.05, -0.62, 0.62, 1.05]) B(0.035, 0.035, 1.02, 0.5 * Math.sin(a) * 1.01, Math.cos(a) * 1.01, 0, 0x8c887e);   // lajsny po boku
      B(0.07, 0.05, 1.04, 0, 1.0, 0, 0x6a665e);                                                // kýl navrchu
      for (const z of [-0.35, 0, 0.35]) B(1.0, 0.035, 0.05, 0, 0.02, z, 0x7a7168);              // rebra pod strechou
      break;
    }
    case 'stojan':                                           // stojan na zbrane: ram so zbranami (siroky 1.8, vysoky 1.6)
      for (const x of [-0.85, 0.85]) B(0.1, 1.55, 0.1, x, 0.78, 0, TMAVE);
      B(1.8, 0.09, 0.12, 0, 1.45, 0, TMAVE); B(1.8, 0.09, 0.12, 0, 0.55, 0, TMAVE);
      for (const x of [-0.55, -0.2, 0.15, 0.5]) { B(0.06, 1.35, 0.06, x, 0.9, 0.02, KOV); B(0.09, 0.45, 0.09, x, 0.5, 0.02, DREVO); }
      break;
    default: B(1, 1, 1, 0, 0.5, 0, 0xff00ff);
  }
  return tvar(mergeGeometries(casti.map(g => g.index ? g.toNonIndexed() : g)));
}
export const modul = meno => (MODULY[meno] ??= zKodu(meno));

// zoznam [modul, u, v, y, ry, sx, sy, sz, farba, rx, rz] -> jeden mesh (suradnice zony: x = u, z = v)
export function zluc(zoznam) {
  let n = 0, ni = 0;
  for (const d of zoznam) { const m = modul(d[0]); n += m.poz.length; ni += m.idx.length; }
  const poz = new Float32Array(n), farby = new Float32Array(n), idx = new Uint32Array(ni);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  let o = 0, oi = 0;
  for (const [meno, u, w, y, ry, sx, sy, sz, farba, rx, rz] of zoznam) {
    const m = modul(meno);
    M.compose(p.set(u, y, w), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s.set(sx, sy, sz));
    c.set(farba);
    for (let i = 0; i < m.poz.length; i += 3) {
      v.set(m.poz[i], m.poz[i + 1], m.poz[i + 2]).applyMatrix4(M);
      poz[o + i] = v.x; poz[o + i + 1] = v.y; poz[o + i + 2] = v.z;
      farby[o + i] = m.farby[i] * c.r; farby[o + i + 1] = m.farby[i + 1] * c.g; farby[o + i + 2] = m.farby[i + 2] * c.b;
    }
    for (let i = 0; i < m.idx.length; i++) idx[oi + i] = m.idx[i] + o / 3;
    o += m.poz.length; oi += m.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(poz, 3));
  g.setAttribute('color', new THREE.BufferAttribute(farby, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();                              // pre tiene; vzhlad je aj tak hranaty (flatShading)
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, MATERIAL);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
// samostatny (pohyblivy) diel
export const dielec = (meno, farba = 0xffffff) => zluc([[meno, 0, 0, 0, 0, 1, 1, 1, farba, 0, 0]]);
