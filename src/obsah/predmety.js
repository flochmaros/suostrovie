// Register predmetov. Novy predmet = jedno volanie predmet('id', {...}).
// model: [geometria, material] pre predmet lezaci na zemi / v ruke (spodok na y = 0)
// jedlo: { sytost, voda } - o kolko predmet zasyti / zavlazi pri zjedeni
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ik } from '../ikony.js';
import { modelKokos, modelKamen, modelMusla, modelDrevo, modelPalica, modelObsidian, modelSira, modelList, modelVlakno, modelBambus, modelBobule, modelBanan, modelMango, modelAnanas, modelTrstina, modelKvet, modelHuba, modelAloe, modelHlina, modelZivica, modelTaro, modelTaborak, modelLodenica, modelFakla, modelZeleznaRuda, modelZeleznaHruda } from './modely_predmetov.js';

export const PREDMETY = {};
export function predmet(id, def) { PREDMETY[id] = { id, kopa: 20, popis: '', ...def }; }

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const matV = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, ...o });
const DREVO = mat(0x8a6240);
const MAT_V = matV();

// geometria s jednou farbou vo vrcholoch (kvoli spajaniu viac farieb do jedneho modelu)
function fv(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const spoj = (...g) => mergeGeometries(g);

predmet('drevo', { meno: 'Drevo', ikona: ik('log', '#b07a45'), popis: 'Poleno zo zoťatého stromu.',
  model: modelDrevo() });
predmet('palica', { meno: 'Palica', ikona: ik('wood-stick', '#c9a06a'), popis: 'Suchá palica.',
  model: modelPalica() });
predmet('kamen', { meno: 'Kameň', ikona: ik('rock', '#a19d95'), popis: 'Hodí sa na nástroje.',
  model: modelKamen(), modelZem: modelKamen(4) });     // modelZem = jednoduchsi model lezaci na zemi (vykon)
predmet('obsidian', { meno: 'Obsidián', ikona: ik('crystal-growth', '#56487e'), popis: 'Čierne sopečné sklo, ostré ako britva.',
  model: modelObsidian() });
predmet('sira', { meno: 'Síra', ikona: ik('ore', '#e8d040'), popis: 'Žltá hrudka z kráteru.',
  model: modelSira() });
predmet('kokos', { meno: 'Kokos', ikona: ik('coconuts', '#8a5a32'), popis: 'Jedlo aj pitie.', jedlo: { sytost: 10, voda: 30 },
  model: modelKokos() });
predmet('musla', { meno: 'Mušľa', ikona: ik('spiral-shell', '#f2cdb5'), popis: 'Pekná mušľa z pláže.',
  model: modelMusla(), modelZem: modelMusla(56, 10) });
predmet('list', { meno: 'Palmový list', ikona: ik('monstera-leaf', '#5fae4c'), popis: 'Na strechy a vlákno.',
  model: modelList() });
predmet('vlakno', { meno: 'Vlákno', ikona: ik('herbs-bundle', '#d6c08a'), popis: 'Z kríkov a trávy, na viazanie.',
  model: modelVlakno() });

// ---- nove suroviny a jedlo z rastlin ----
predmet('bambus', { meno: 'Bambus', ikona: ik('bamboo', '#a5c75a'), popis: 'Pevný a ľahký. Na stavbu a nástroje.',
  model: modelBambus() });
predmet('bobule', { meno: 'Bobule', ikona: ik('elderberry', '#6a6ad0'), popis: 'Sladké lesné bobule.', jedlo: { sytost: 6, voda: 8 },
  model: modelBobule() });
predmet('banan', { meno: 'Banán', ikona: ik('banana', '#f2d34a'), popis: 'Sýty a sladký.', jedlo: { sytost: 18, voda: 4 },
  model: modelBanan() });
predmet('mango', { meno: 'Mango', ikona: ik('kiwi-fruit', '#f5a742'), popis: 'Šťavnaté tropické ovocie.', jedlo: { sytost: 16, voda: 12 },
  model: modelMango() });
predmet('ananas', { meno: 'Ananás', ikona: ik('pineapple', '#e8b13a'), popis: 'Sladký, osviežujúci.', jedlo: { sytost: 20, voda: 14 },
  model: modelAnanas() });
predmet('trstina', { meno: 'Cukrová trstina', ikona: ik('sugar-cane', '#b5c46a'), popis: 'Sladká šťava, dá sa žuť.', jedlo: { sytost: 4, voda: 12 },
  model: modelTrstina() });
predmet('kvet', { meno: 'Kvet', ikona: ik('lotus-flower', '#e8507a'), popis: 'Voňavý kvet.',
  model: modelKvet() });
predmet('huba', { meno: 'Huba', ikona: ik('mushroom', '#c9a27a'), popis: 'Lesná huba.', jedlo: { sytost: 10, voda: 2 },
  model: modelHuba() });
predmet('aloe', { meno: 'Aloe', ikona: ik('agave', '#6fae7a'), popis: 'Šťava z aloe hojí a osviežuje.', jedlo: { sytost: 1, voda: 6 },
  model: modelAloe() });
predmet('hlina', { meno: 'Hlina', ikona: ik('rock', '#b5703a'), popis: 'Lepkavá červená hlina z Hliniska. Na pece a utesnenie trupu.',
  model: modelHlina() });
predmet('zivica', { meno: 'Živica', ikona: ik('water-drop', '#d89a30'), popis: 'Lepkavá šťava gumovníka z Džungle predkov. Spája a utesňuje.',
  model: modelZivica() });
predmet('taro', { meno: 'Taro', ikona: ik('potato', '#a07a8a'), popis: 'Škrobový koreň, treba ho uvariť.', jedlo: { sytost: 12, voda: 0 },
  model: modelTaro() });
predmet('zelezna_ruda', { meno: 'Močiarna železná ruda', ikona: ik('ore', '#c0652e'), popis: 'Ťažké hrdzavé hrudy z bahna Krokodílieho močiara. Obyčajný oheň ich neroztaví.',
  model: modelZeleznaRuda() });
// zelezo z vrakov: zhrdzavene kovanie, lezi len pri vrakoch na Cintorine lodi (pasmo 4)
predmet('zelezo_z_vrakov', { meno: 'Železo z vrakov', ikona: ik('ore', '#9a5a38'), popis: 'Zhrdzavené kovanie z potopených lodí na Cintoríne lodí.',
  model: [spoj(fv(new THREE.TorusGeometry(0.17, 0.045, 5, 10).rotateX(Math.PI / 2 - 0.25).translate(0.05, 0.1, 0), 0x9a5230),
    fv(new THREE.BoxGeometry(0.46, 0.07, 0.13).rotateY(0.6).translate(-0.03, 0.05, 0.02), 0x6e4a38),
    fv(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 6).rotateZ(Math.PI / 2).rotateY(-0.8).translate(0, 0.13, -0.03), 0x55565c)), matV({ metalness: 0.45, roughness: 0.6 })] });
predmet('zelezna_hruda', { meno: 'Železná hruda', ikona: ik('ingot', '#aab6c0'), popis: 'Kovaný ingot z Dielne predkov na Ohnivej hore.',
  model: modelZeleznaHruda() });

// odliatky z foriem v Dielni predkov (src/dielna.js): ploche surove tvary, vykuju sa na kovadline
const MAT_ODLIATOK = mat(0x6a6460, { roughness: 0.6, metalness: 0.55 });
const odliatok = (id, meno, ikona, obrys) => {
  const tvar = new THREE.Shape(obrys.map(([x, y]) => new THREE.Vector2(x * 0.32, y * 0.32)));
  predmet(id, { meno, ikona, kopa: 5, popis: 'Surový odliatok z formy predkov. Vykuj ho na kovadline v Dielni predkov.',
    model: [new THREE.ExtrudeGeometry(tvar, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, 0.01, 0), MAT_ODLIATOK] });
};
odliatok('odliatok_hrudy', 'Odliatok hrudy', ik('ingot', '#8a8078'), [[-0.55, -0.34], [0.55, -0.44], [0.55, 0.44], [-0.55, 0.34]]);
odliatok('odliatok_noza', 'Odliatok noža', ik('plain-dagger', '#8a8078'), [[-0.75, -0.13], [-0.68, 0.1], [0.05, 0.17], [0.22, 0.14], [0.24, 0.3], [0.34, 0.3], [0.36, 0.1], [0.76, 0.1], [0.76, -0.1], [0.36, -0.1], [0.3, -0.16], [-0.35, -0.15]]);
odliatok('odliatok_sekery', 'Odliatok sekery', ik('stone-axe', '#8a8078'), [[-0.62, -0.52], [-0.5, -0.14], [-0.5, 0.16], [-0.66, 0.18], [-0.66, 0.42], [0.06, 0.42], [0.06, 0.18], [-0.1, 0.16], [-0.1, -0.14], [0.05, -0.52], [-0.28, -0.6]]);
odliatok('odliatok_krompaca', 'Odliatok krompáča', ik('war-pick', '#8a8078'), [[0.12, -0.6], [-0.26, -0.44], [-0.47, -0.17], [-0.47, 0.17], [-0.26, 0.44], [0.12, 0.6], [-0.08, 0.38], [-0.2, 0.14], [-0.06, 0.12], [-0.06, -0.12], [-0.2, -0.14], [-0.08, -0.38]]);
odliatok('odliatok_meca', 'Odliatok meča', ik('shard-sword', '#8a8078'), [[-0.84, 0], [-0.6, 0.14], [0.28, 0.13], [0.3, 0.42], [0.43, 0.42], [0.45, 0.09], [0.68, 0.09], [0.74, 0.16], [0.84, 0], [0.74, -0.16], [0.68, -0.09], [0.45, -0.09], [0.43, -0.42], [0.3, -0.42], [0.28, -0.13], [-0.6, -0.14]]);

// ---- svetlo do tmy ----
// horenie: sekundy horenia (zostatok je v policku batohu ako trv, ukazovatel ako pri nastrojoch); logika je v fakla.js
// drzanie: ruka je pri fakli zdvihnuta pred telom (hrac.js), preto je palica otocena naspat do zvislej polohy
const drzanieFakle = (() => {
  const rot = new THREE.Euler(-1.92, 0, -0.74);
  const v = new THREE.Vector3(0.01, 0.2, 0).applyEuler(rot).negate();     // uchop (y = 0.2) do dlane
  return { poz: v.toArray(), rot: [rot.x, rot.y, rot.z] };
})();
predmet('fakla', { meno: 'Fakľa', ikonaSklon: -0.75, ikona: ik('wood-stick', '#c9a06a', ['fire', '#ff9a3a', .55, 220, -30]), kopa: 1, horenie: 180, drzanie: drzanieFakle,
  popis: 'Svieti v ruke (3 minúty horenia, odložená nehorí). F ju zapichne do zeme. Vo vode a silnom daždi zhasne.',
  model: modelFakla() });

// ---- delove gule (strelba z lode, delo_lod.js); zatial ich dava dev rezim ----
predmet('delova_gula', { meno: 'Delová guľa', ikona: ik('rock', '#4a4e57'), kopa: 50, popis: 'Ťažká železná guľa do lodného dela.',
  model: [new THREE.SphereGeometry(0.12, 14, 10).translate(0, 0.12, 0), mat(0x25282c, { roughness: 0.4, metalness: 0.7 })] });

// ---- strelny prach a gulky do pistole a musket (obsah/strelne.js): suroviny na vyrobu su v recepty.js ----
predmet('gulka', { meno: 'Olovená guľka', ikona: ik('gulka', '#8a8f98'), kopa: 40, popis: 'Ťažká guľka do pištole a mušety. Odlej ju vo výhni zo železa (alebo ju nájdeš u pirátov).',
  model: [mergeGeometries([new THREE.SphereGeometry(0.035, 10, 8).translate(-0.04, 0.035, 0), new THREE.SphereGeometry(0.035, 10, 8).translate(0.04, 0.035, 0.02), new THREE.SphereGeometry(0.035, 10, 8).translate(0, 0.035, -0.045)]), mat(0x6c7078, { roughness: 0.35, metalness: 0.7 })] });
predmet('pusny_prach', { meno: 'Pušný prach', ikona: ik('prach', '#4a4640'), kopa: 40, popis: 'Čierny prach v koženom mechúriku. Vo vlhku a v daždi sa zničí. Vyrobíš ho z dreveného uhlia a síry.',
  model: [mergeGeometries([new THREE.SphereGeometry(0.1, 10, 8).scale(1, 0.85, 1).translate(0, 0.085, 0), new THREE.CylinderGeometry(0.03, 0.045, 0.06, 8).translate(0, 0.19, 0)]), mat(0x5a4632)] });
predmet('drevene_uhlie', { meno: 'Drevené uhlie', ikona: ik('rock', '#2a2a2e'), kopa: 40, popis: 'Čierne ľahké uhlie z vypáleného dreva. Na pušný prach.',
  model: [mergeGeometries([new THREE.DodecahedronGeometry(0.07, 0).translate(0, 0.06, 0), new THREE.DodecahedronGeometry(0.05, 0).translate(0.09, 0.045, 0.03)]), mat(0x25252a, { roughness: 0.95 })] });

// ---- nacrt: vzacny zvitok, po zobrati sa hned precita a nauci recept (recepty_odomknute.js) ----
predmet('nacrt', { meno: 'Starý náčrt', ikona: ik('spiral-shell', '#e8d6a8'), kopa: 10, popis: 'Zvitok s nákresom. Naučí ťa vzácny recept.',
  model: [mergeGeometries([new THREE.CylinderGeometry(0.07, 0.07, 0.34, 10).rotateZ(Math.PI / 2).translate(0, 0.075, 0),
    new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10).rotateZ(Math.PI / 2).translate(0, 0.075, 0)]), mat(0xe8d6a8)] });

// ---- tabor ----
// polozit: 'taborak' = klavesa F polozi predmet pred postavu (spracuva main.js + ohen.js)
predmet('taborak', { meno: 'Táborák', ikona: ik('campfire', '#ef7a2f'), kopa: 5, polozit: 'taborak', popis: 'Kruh kameňov s drevom. Polož (F), prikladaj drevo (E), pečie jedlo a hreje.',
  model: modelTaborak() });

// ---- lodenica (polozit: 'lodenica' = klavesa F polozi lodenicu pri brehu, spracuva main.js + lodenica.js) ----
predmet('lodenica', { meno: 'Lodenica', ikona: ik('wood-canoe', '#b07a45', ['claw-hammer', '#b8b2a6', .55, 250, -20]), kopa: 2, polozit: 'lodenica', popis: 'Stavba pri vode. Polož (F) na breh do 40 m od vody; v nej staviaš a vylepšuješ lode (E).',
  model: modelLodenica() });

// ---- infiltracia Cierneho zuba (PLAN_INFILTRACIA.md, cast B): rum, verbovaci list, uspavaci prasok ----
// (pirat_satka / pirat_vesta / pirat_nohavice su vo vystroji: obsah/vystroj.js)
// rum: tmavozelena flasa s korkom a papierovou etiketou (navnada pre pirátov, E ho použije v osade)
predmet('rum', { meno: 'Fľaša rumu', kopa: 6, ikona: ik('rum', '#8a4a22'), popis: 'Pirátsky rum – piráti by za ňu predali aj vlastnú šabľu. Dá sa ním niekoho zabaviť (alebo niečo primiešať).',
  model: [spoj(
    fv(new THREE.CylinderGeometry(0.075, 0.08, 0.2, 10).translate(0, 0.1, 0), 0x2f4a2a),
    fv(new THREE.SphereGeometry(0.075, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.2, 0), 0x2f4a2a),
    fv(new THREE.CylinderGeometry(0.026, 0.04, 0.11, 8).translate(0, 0.29, 0), 0x2f4a2a),
    fv(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8).translate(0, 0.35, 0), 0x9a7a4a),
    fv(new THREE.CylinderGeometry(0.083, 0.083, 0.09, 10, 1, true).translate(0, 0.1, 0), 0xe0d2a8)), MAT_V] });
// verbovaci list: stoceny pergamen s cervenou pecatou, previazany snurou (cita sa cez F -> Dennik, Listy)
predmet('verbovaci_list', { meno: 'Verbovací list', kopa: 1, cita: 'verbovaci_list', ikona: ik('scroll-unfurled', '#d8b88a'),
  popis: 'List s pečaťou Čierneho zuba. Ukáž ho pri bráne – prijmú ťa ako nováčika. Vyber ho a stlač F, ak si ho chceš prečítať.',
  model: [spoj(
    fv(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 10).rotateZ(Math.PI / 2).translate(0, 0.045, 0), 0xe0cfa0),
    fv(new THREE.TorusGeometry(0.047, 0.008, 4, 10).rotateY(Math.PI / 2).translate(0, 0.045, 0), 0x6a3a22),
    fv(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 8).rotateX(Math.PI / 2).translate(0, 0.045, 0.047), 0x8a2a20)), MAT_V] });
// uspavaci prasok: kozeny mechurik zviazany snurou, vo vnutri fialkasty prasok
predmet('uspavaci_prasok', { meno: 'Uspávací prášok', kopa: 10, ikona: ik('prach', '#a98ac8'),
  popis: 'Zomleté okvetie s kvapkou žabieho jedu. Primiešaný do rumu uspí toho, kto ho vypije. (Z kvetu, jedu a huby – Tab.)',
  model: [spoj(
    fv(new THREE.SphereGeometry(0.09, 10, 8).scale(1, 0.9, 1).translate(0, 0.085, 0), 0x6b5a7a),
    fv(new THREE.CylinderGeometry(0.03, 0.05, 0.05, 8).translate(0, 0.18, 0), 0x6b5a7a),
    fv(new THREE.TorusGeometry(0.034, 0.007, 4, 8).rotateX(Math.PI / 2).translate(0, 0.17, 0), 0xc8a060),
    fv(new THREE.CylinderGeometry(0.04, 0.02, 0.03, 8).translate(0, 0.22, 0), 0xa98ac8)), MAT_V] });
