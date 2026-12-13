// Nove predmety pirátskej osady Čierny zub (O3): rum, sušené mäso, kľúče. Import tohto súboru stačí (side effect).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PREDMETY, predmet } from './predmety.js';
import { ik } from '../ikony.js';
import { SUSENE } from '../ikony.js';
import { modelMaso } from './modely_koristi.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
// geometria s jednou farbou vo vrcholoch (aby sa dalo spojit viac farieb do jedneho modelu)
function fv(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const MAT_V = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });

if (!PREDMETY.rum) {
  predmet('rum', { meno: 'Fľaša rumu', ikona: ik('flasticka', '#8a4a1c'), kopa: 10, popis: 'Pirátsky rum. Zahreje a dodá odvahu, ale nezasýti.',
    jedlo: { sytost: 2, voda: 6, zdravie: 8 },
    model: [mergeGeometries([
      fv(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 8).translate(0, 0.1, 0), 0x3d2a14),
      fv(new THREE.CylinderGeometry(0.022, 0.05, 0.08, 8).translate(0, 0.24, 0), 0x3d2a14),
      fv(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 6).translate(0, 0.3, 0), 0xb89a6a),
      fv(new THREE.CylinderGeometry(0.062, 0.062, 0.07, 8).translate(0, 0.1, 0), 0xd9cca4),
    ]), MAT_V] });
}
if (!PREDMETY.susene_maso) {
  predmet('susene_maso', { meno: 'Sušené mäso', ikona: ik('meat', '#8a3a2a', SUSENE), kopa: 20, popis: 'Pásiky mäsa usušené na sušiaku. Dlho vydrží a dobre zasýti.',
    jedlo: { sytost: 30, voda: 0, zdravie: 3 }, model: modelMaso(true) });
}
const kluc = (id, meno, farba, popis) => {
  if (PREDMETY[id]) return;
  predmet(id, { meno, ikona: ik('padlock', farba), kopa: 1, popis,
    model: [mergeGeometries([
      fv(new THREE.TorusGeometry(0.05, 0.015, 6, 12).rotateX(Math.PI / 2).translate(0, 0.02, 0.0), 0x6a5a2a),
      fv(new THREE.BoxGeometry(0.02, 0.02, 0.16).translate(0, 0.02, 0.13), 0x6a5a2a),
      fv(new THREE.BoxGeometry(0.02, 0.02, 0.04).translate(0, 0.02, 0.2), 0x6a5a2a),
    ]), MAT_V] });
};
kluc('kluc_ciel', 'Kľúč od cely', '#c9a23a', 'Ťažký železný kľúč z väzenia pirátskej osady. Otvára klietky a zámky truhlíc.');
kluc('kluc_prachare', 'Kľúč od prachárne', '#8a8f98', 'Kľúč od železných dverí prachárne. Kapitán ho nosí pri sebe.');
