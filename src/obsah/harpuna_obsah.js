// Lanova harpuna (src/harpuna.js): predmet, projektil a recept. Hadze sa ako oštep (pravé = mieriť, ľavé = nabiť a pustiť),
// ale visi na lane: ľavé držané potom navíja. Recept: stol zbrojara (stanica zbrojnica), zelezo + lano + vlakno.
import { predmet, PREDMETY } from './predmety.js';
import './nastroje.js';
import { projektil } from './strelne.js';
import { ik } from '../ikony.js';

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
