// Modely zvierat z Blenderu (modely/zvierata/<meno>.glb, skripty nastroje/blender/zviera_<meno>.py).
// Rovnaky princip ako moby_glb.js: diely zavesene na pivotoch s menami, animacia je v kode. Farby su vo vrcholoch.
// Ked .glb chyba (alebo ?bezglb), postavi sa jednoduchy model kodom s rovnakymi menami pivotov.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const MENA = ['sliepka', 'kohut', 'leguan', 'prasa', 'zaba', 'korytnacka'];
const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
const loader = new GLTFLoader().setDRACOLoader(draco);
const URL_ZVIERAT = new URL('../modely/zvierata/', import.meta.url);
const VZORY = {};

const vypnute = typeof location !== 'undefined' && new URLSearchParams(location.search).has('bezglb');
if (!vypnute) await Promise.all(MENA.map(async m => {
  try {
    VZORY[m] = (await loader.loadAsync(new URL(m + '.glb', URL_ZVIERAT).href)).scene;
  } catch { /* subor chyba -> model z kodu */ }
}));
console.log('GLB zvierata:', Object.keys(VZORY).join(', ') || 'ziadne');

// kopia modelu pre jedno zviera: geometria sa zdiela, materialy su vlastne (blikanie pri zasahu, ziara zaby)
export function modelZvierata(meno) {
  const vzor = VZORY[meno];
  const g = vzor ? vzor.clone(true) : zKodu(meno), mat = {}, uzly = {};
  g.traverse(o => {
    if (o.name) uzly[o.name] = o;
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const m = o.material;
    o.material = mat[m.name] ??= m.clone();
  });
  // zakladne natocenie pivotov: animacia pricita k nule, preto si pamatame povodne polohy
  for (const o of Object.values(uzly)) o.userData.y0 = o.position.y;
  return { g, mat: Object.values(mat), materialy: mat, uzol: m => uzly[m] || PRAZDNY };
}
const PRAZDNY = new THREE.Object3D(); PRAZDNY.userData.y0 = 0;     // chybajuci pivot nic nepokazi

// ---------- nahradny model z kodu: elipsoidy na pivotoch ----------
// [meno, rodic, [x, y, z] pivotu, [[farba, rx, ry, rz, x, y, z], ...]]
const K = {
  sliepka: [['telo', null, [0, 0.27, 0], [[0x7a5436, 0.12, 0.1, 0.18, 0, 0, 0]]], ['krk', 'telo', [0, 0.07, 0.13], [[0xa87838, 0.04, 0.09, 0.04, 0, 0.06, 0.03]]],
    ['hlava', 'krk', [0, 0.14, 0.05], [[0x8a5a32, 0.035, 0.035, 0.045, 0, 0, 0]]], ['noha_L', null, [0.06, 0.21, 0], [[0xa08a58, 0.012, 0.11, 0.012, 0, -0.1, 0]]],
    ['noha_P', null, [-0.06, 0.21, 0], [[0xa08a58, 0.012, 0.11, 0.012, 0, -0.1, 0]]]],
  leguan: [['trup', null, [0, 0.12, 0], [[0x6a7440, 0.1, 0.07, 0.25, 0, 0, 0]]], ['hlava', 'trup', [0, 0.03, 0.22], [[0x6a7440, 0.045, 0.04, 0.09, 0, 0, 0.08]]],
    ['chvost', 'trup', [0, 0, -0.22], [[0x565e34, 0.035, 0.03, 0.3, 0, -0.04, -0.28]]]],
  prasa: [['trup', null, [0, 0.55, 0], [[0x4c3a2a, 0.22, 0.23, 0.55, 0, 0, 0]]], ['hlava', 'trup', [0, 0, 0.38], [[0x3a2c20, 0.13, 0.13, 0.25, 0, -0.06, 0.18]]],
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, v]) => [`noha_${s > 0 ? 'L' : 'P'}${v > 0 ? 'P' : 'Z'}`, null, [s * 0.13, 0.45, v * 0.3], [[0x2a2018, 0.05, 0.23, 0.05, 0, -0.22, 0]]])],
  zaba: [['trup', null, [0, 0.055, 0], [[0x1f8fc4, 0.05, 0.04, 0.1, 0, 0, 0]]]],
  korytnacka: [['trup', null, [0, 0.17, 0], [[0x5a4a24, 0.34, 0.14, 0.42, 0, 0.03, 0]]], ['hlava', 'trup', [0, 0, 0.33], [[0x4a4e36, 0.065, 0.05, 0.14, 0, 0, 0.12]]],
    ['plutva_LP', null, [0.22, 0.13, 0.23], [[0x4a4e36, 0.26, 0.02, 0.07, 0.23, -0.03, 0]]], ['plutva_PP', null, [-0.22, 0.13, 0.23], [[0x4a4e36, 0.26, 0.02, 0.07, -0.23, -0.03, 0]]]],
};
K.kohut = K.sliepka;
function zKodu(meno) {
  const g = new THREE.Group(), uzly = {};
  for (const [m, rodic, poz, diely] of K[meno]) {
    const p = new THREE.Group(); p.name = m; p.position.set(...poz); (uzly[rodic] || g).add(p); uzly[m] = p;
    for (const [farba, rx, ry, rz, x, y, z] of diely) {
      const mat = new THREE.MeshStandardMaterial({ color: farba, roughness: 0.75 }); mat.name = 'telo' + farba;
      const k = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9).scale(rx, ry, rz), mat); k.position.set(x, y, z); p.add(k);
    }
  }
  return g;
}

// zabka v noci jemne svieti vlastnymi farbami (emissive nasobeny farbou vrcholu)
export function nastavSvetielkovanie(model) {
  for (const m of model.mat) {
    if (m.name !== 'koza') continue;
    m.emissive.set(0xffffff); m.emissiveIntensity = 0;
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n  totalEmissiveRadiance *= vColor.rgb;\n#elif defined( USE_COLOR_ALPHA )\n  totalEmissiveRadiance *= vColor.rgb;\n#endif'); };
  }
}
