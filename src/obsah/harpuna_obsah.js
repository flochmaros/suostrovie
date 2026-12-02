// Lanova harpuna (src/harpuna.js): predmet, projektil a recept. Hadze sa ako oštep (pravé = mieriť, ľavé = nabiť a pustiť),
// ale visi na lane: ľavé držané potom navíja. Recept: stol zbrojara (stanica zbrojnica), zelezo + lano + vlakno.
import { predmet, PREDMETY } from './predmety.js';
import './nastroje.js';
import { projektil } from './strelne.js';
import * as THREE from 'three';
import { ik, PECENE } from '../ikony.js';
import { PECENIE, dokonaly } from './jedlo.js';
import { modelMaso } from './modely_koristi.js';

const ostep = PREDMETY.kamenna_ostep;                       // tvar a uchop z oštepa, ocelove zafarbenie
const mat = ostep.model[1].clone();
mat.color.set(0xb4c4d2);

predmet('lanova_harpuna', { kopa: 1, meno: 'Lanová harpúna', ikona: ik('stone-spear', '#aab6c0'),
  popis: 'Železný hrot s háčikmi na lane. Hoď ju do ryby, žraloka, suda alebo dreva a ľavým tlačidlom navíjaj. Ťažký cieľ ťahá kanoe, pri veľkom napätí sa lano pretrhne.',
  model: [ostep.model[0], mat], drzanie: ostep.drzanie });

projektil('harpuna', { predmet: 'lanova_harpuna', tvar: 'tyc', rychlost: [14, 36], gravitacia: 11, odpor: 0.04, hmotnost: 1.8, dmg: 14,
  zapichne: true, zapichUhol: 1, zlomi: 0, polomer: 0.07, nabijanie: 0.8, lano: true });
PREDMETY.lanova_harpuna.hod = 'harpuna';
// recept: src/obsah/recepty.js (importovat recepty odtialto robi kruh importov)

// ---- korist zo zralokov (lov_more.js `ulov`): tuhe mäso (da sa upiect na taboraku) a zuby ----
predmet('zralocie_maso', { meno: 'Žraločie mäso', ikona: ik('meat', '#e08a7a'), popis: 'Tuhé tmavé mäso z žraloka. Radšej ho upeč na ohni.', rizikove: true, jedlo: { sytost: 18, voda: 2 },
  model: modelMaso() });
predmet('zralocie_maso_pecene', { meno: 'Pečené žraločie mäso', ikona: ik('meat', '#b06a48', PECENE), popis: 'Upečené žraločie mäso. Veľmi sýte.', vareny: true, jedlo: { sytost: 48, voda: 3, zdravie: 8 },
  model: modelMaso(true) });
{ const z = PREDMETY.zralocie_maso_pecene, [geo, mat] = z.model, zlaty = mat.clone(); zlaty.color.set(0xffe6a8);
  predmet(dokonaly('zralocie_maso_pecene'), { ...z, id: dokonaly('zralocie_maso_pecene'), meno: `${z.meno} ★`, popis: 'Upečené presne akurát. Zasýti viac a hojí.',
    znacka: '<span class="ik-hviezda">★</span>', jedlo: { sytost: 65, voda: 6, zdravie: 15 }, model: [geo, zlaty] }); }
PECENIE.zralocie_maso = 'zralocie_maso_pecene';
predmet('zraloci_zub', { meno: 'Žraločí zub', kopa: 20, ikona: ik('spiral-shell', '#f1ede0'), popis: 'Trojuholníkový zub z veľkého žraloka. Ostrý ako nôž.',
  model: [new THREE.ConeGeometry(0.05, 0.22, 4).translate(0, 0.11, 0), new THREE.MeshStandardMaterial({ color: 0xf1ede0, roughness: 0.4 })] });
