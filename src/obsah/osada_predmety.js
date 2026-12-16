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

// ---------------------------------------------------------------- loot osady (D-loot): kľúče, dublóny, šperky, mapa pokladu, lieky
kluc('kluc_skladu', 'Kľúč od skladu', '#b8863a', 'Mosadzný kľúč od zamknutej truhlice v sklade osady. Poskladník ho nechal vo väzení.');
kluc('kluc_kapitana', 'Kapitánov kľúč', '#d9b24a', 'Zdobený kľúč. Otvára kapitánovu truhlicu v sídle na kopci.');

// zlato: mince (zlata_minca z obsah/more.js) sa dajú vymeniť u NPC a rozmeniť/zložiť v recepte (obsah/recepty.js, skupina Obchod); dublóna = 5 mincí
const ZLATO = 0xe3b63a, ZLATO_T = 0xb98a22, STRIEBRO = 0xc8ccd2, CERVENA = 0xc02a38;
const mincaGeo = (x, z, r, h = 0.02) => fv(new THREE.CylinderGeometry(r, r, h, 12).translate(x, h / 2, z), ZLATO);
if (!PREDMETY.dublona) {
  predmet('dublona', { meno: 'Dublóna', ikona: ik('two-coins', '#f0a82a'), kopa: 30, hodnota: 5,
    popis: 'Ťažká španielska zlatá minca, hodnota 5 bežných mincí. V recepte (Obchod) ju rozmeníš na drobné.',
    model: [mergeGeometries([mincaGeo(0, 0, 0.075, 0.03), mincaGeo(0.1, 0.05, 0.075, 0.03), fv(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 12).rotateZ(1.3).translate(-0.02, 0.07, 0.09), ZLATO_T)]), MAT_V] });
}
if (!PREDMETY.zlaty_prsten) {
  predmet('zlaty_prsten', { meno: 'Zlatý prsteň', ikona: ik('glass-ball', '#e8c43a'), kopa: 10, hodnota: 3,
    popis: 'Prsteň s červeným kameňom. Niekto ho veľmi postrádal. Hodnota 3 mince.',
    model: [mergeGeometries([fv(new THREE.TorusGeometry(0.05, 0.012, 6, 14).rotateX(Math.PI / 2).translate(0, 0.02, 0), ZLATO), fv(new THREE.OctahedronGeometry(0.018).translate(0, 0.075, 0), CERVENA)]), MAT_V] });
}
if (!PREDMETY.zlaty_retaz) {
  predmet('zlaty_retaz', { meno: 'Zlatá reťaz', ikona: ik('rope-coil', '#e8c43a'), kopa: 10, hodnota: 6,
    popis: 'Hrubá zlatá reťaz s medailónom. Hodnota 6 mincí.',
    model: [mergeGeometries([fv(new THREE.TorusGeometry(0.09, 0.012, 6, 18).rotateX(Math.PI / 2).translate(0, 0.012, 0), ZLATO), fv(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 10).translate(0, 0.02, 0.1), ZLATO_T)]), MAT_V] });
}
if (!PREDMETY.strieborny_pohar) {
  predmet('strieborny_pohar', { meno: 'Strieborný pohár', ikona: ik('flasticka', '#c8ccd2'), kopa: 10, hodnota: 4,
    popis: 'Pohár z kostola, ktorý piráti nikdy nevrátili. Hodnota 4 mince.',
    model: [mergeGeometries([fv(new THREE.CylinderGeometry(0.05, 0.03, 0.09, 10).translate(0, 0.12, 0), STRIEBRO), fv(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 6).translate(0, 0.06, 0), STRIEBRO), fv(new THREE.CylinderGeometry(0.045, 0.05, 0.015, 10).translate(0, 0.008, 0), STRIEBRO)]), MAT_V] });
}
if (!PREDMETY.drahokam) {
  predmet('drahokam', { meno: 'Rubín', ikona: ik('crystal-growth', '#d0343c'), kopa: 10, hodnota: 10,
    popis: 'Brúsený rubín veľkosti orecha. Hodnota 10 mincí.',
    model: [mergeGeometries([fv(new THREE.OctahedronGeometry(0.055).scale(1, 1.3, 1).translate(0, 0.07, 0), CERVENA)]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.3, emissive: 0x300008 })] });
}

// mapa pokladu: vybrať v lište a stlačiť F (main.js) – zakreslí do mapy dva vzdialené neznáme ostrovy (hmla.js, pouziUtrzok)
if (!PREDMETY.mapa_pokladu) {
  predmet('mapa_pokladu', { meno: 'Mapa pokladu', ikona: ik('scroll-unfurled', '#c8402e'), kopa: 5,
    popis: 'Pirátska mapa s červeným krížikom. Vyber ju a stlač F – zakreslí ti dva vzdialené neznáme ostrovy.',
    model: [mergeGeometries([fv(new THREE.CylinderGeometry(0.065, 0.065, 0.3, 10).rotateZ(Math.PI / 2).translate(0, 0.065, 0), 0xe6d2a0), fv(new THREE.CylinderGeometry(0.068, 0.068, 0.04, 10).rotateZ(Math.PI / 2).translate(0, 0.065, 0), 0xa83a28), fv(new THREE.BoxGeometry(0.03, 0.004, 0.03).translate(0.07, 0.132, 0), 0xb02020)]), MAT_V] });
}

// lieky: jedlo.zdravie (F v lište)
if (!PREDMETY.obvaz) {
  predmet('obvaz', { meno: 'Plátenný obvaz', ikona: ik('hearts', '#e8e2d2'), kopa: 10, popis: 'Čistý obväz s trochou masti. Zahojí menšie rany (+25 zdravia).',
    jedlo: { sytost: 0, voda: 0, zdravie: 25 },
    model: [mergeGeometries([fv(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 12).translate(0, 0.035, 0), 0xeee8d8), fv(new THREE.CylinderGeometry(0.071, 0.071, 0.012, 12).translate(0, 0.04, 0), 0xb83a30)]), MAT_V] });
}
if (!PREDMETY.liecivy_napoj) {
  predmet('liecivy_napoj', { meno: 'Liečivý nápoj', ikona: ik('flasticka', '#5fbf6a'), kopa: 10, popis: 'Zelený bylinný výluh v čistej fľaštičke. Silno lieči (+50 zdravia).',
    jedlo: { sytost: 0, voda: 4, zdravie: 50 },
    model: [mergeGeometries([fv(new THREE.CylinderGeometry(0.045, 0.055, 0.14, 8).translate(0, 0.07, 0), 0x4fae5a), fv(new THREE.CylinderGeometry(0.02, 0.045, 0.06, 8).translate(0, 0.17, 0), 0x4fae5a), fv(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 6).translate(0, 0.215, 0), 0x8a6a3a)]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, emissive: 0x0a2a10 })] });
}
