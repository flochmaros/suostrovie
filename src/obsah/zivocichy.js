// Predmety, ktore davaju zivocichy (krab, ryba, lov). Importuje sa zo src/zivocichy.js a zivocichy_lov.js.
import * as THREE from 'three';
import { predmet } from './predmety.js';
import { ik } from '../ikony.js';
import { modelRyba, modelKrab } from './modely_predmetov.js';
import { modelMaso, modelPierko, modelKoza, modelJed, modelVajce } from './modely_koristi.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
const KRAB = mat(0xd9532b);

predmet('krab', { meno: 'Krab', ikona: ik('crab', '#d08a4a'), popis: 'Chytený na pláži. Sýty, ale treba sa predrať cez škrupinu.',
  jedlo: { sytost: 18, voda: 2 },
  model: modelKrab() });
predmet('ryba', { meno: 'Ryba', ikona: ik('flatfish', '#7fa7c4'), popis: 'Čerstvá ryba z laguny.',
  jedlo: { sytost: 28, voda: 4 },
  model: modelRyba() });

// ---------- korist z lovu (src/zivocichy_lov.js) ----------
predmet('maso', { meno: 'Surové mäso', ikona: ik('meat', '#d8645a'), popis: 'Čerstvé mäso z lovu. Radšej ho upeč na ohni.', rizikove: true, jedlo: { sytost: 14, voda: 2 },
  model: modelMaso() });
predmet('pierko', { meno: 'Pierko', ikona: ik('pierko', '#c9a878'), popis: 'Pierko z divej sliepky. Zíde sa na šípy.', kopa: 50,
  model: modelPierko() });
predmet('vajce', { meno: 'Vajce', ikona: ik('water-drop', '#f0e4c8'), popis: 'Vajce divej sliepky. Dostaneš ho, keď chytíš spiacu sliepku.', rizikove: true, jedlo: { sytost: 8, voda: 1 }, kopa: 10,
  model: modelVajce() });
predmet('koza', { meno: 'Koža', ikona: ik('koza', '#9a6a42'), popis: 'Hrubá koža z divého prasaťa.',
  model: modelKoza() });
predmet('jed', { meno: 'Žabí jed', ikona: ik('flasticka', '#5ad0c0'), popis: 'Sliz z jedovej žabky v listovom zvitku. Nejedz!',
  model: modelJed() });
