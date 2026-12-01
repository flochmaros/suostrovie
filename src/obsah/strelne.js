// Definicie projektilov (to, co leti vzduchom). Fyziku a zasahy robi src/strely.js.
// Hadzatelna vec = predmet s vlastnostou `hod: 'typ'` (pridava sa dole). Luk / prak / fukacka si sem len pridaju dalsi typ.
//  predmet:   id predmetu -> z neho model a to, co sa da znova zobrat (alebo model: [geometria, material] a bez predmetu)
//  tvar:      'tyc' = leti hrotom dopredu a vie sa zapichnut (hrot modelu je na -x), 'gula' = toci sa, odraza a kotula
//  rychlost:  [pri tuknuti, pri plnom nabiti] m/s       gravitacia: m/s2       odpor: brzdenie vzduchom (1/s)
//  hmotnost:  tazsia vec viac odhodi nepriatela         dmg: poskodenie pri plnej sile
//  efekty:    posiela sa nepriatelom a zvieratam ({ stun: s, horenie: s, ... })
//  mierka:    velkost modelu v lete a v ruke
//  zapichne:  zapichne sa do zeme a dreva               zlomi: sanca, ze sa pri dopade rozbije (0..1)
//  odraz:     kolko rychlosti ostane po odraze          opotrebenie: kolko vydrze ubuda za hod (nastroje)
//  nabijanie: sekundy do plnej sily                     draha: ukazat bodkovanu predpoved pri miereni
import { PREDMETY } from './predmety.js';
import './nastroje.js';

const zaklad = { tvar: 'gula', rychlost: [9, 24], gravitacia: 13, odpor: 0.08, hmotnost: 1, dmg: 1, efekty: {}, zapichne: false, zlomi: 0, odraz: 0.35, polomer: 0.09, opotrebenie: 0, nabijanie: 0.8, draha: true, mierka: 1 };

export const STRELNE = {};
export function projektil(id, def) { STRELNE[id] = { id, ...zaklad, ...def }; }

projektil('kamen', { predmet: 'kamen', rychlost: [9, 25], hmotnost: 1, dmg: 2.5, efekty: { stun: 0.35 }, zlomi: 0.12, odraz: 0.35, polomer: 0.09, mierka: 0.7 });
projektil('kokos', { predmet: 'kokos', rychlost: [8, 19], hmotnost: 1.6, dmg: 2, efekty: { stun: 0.8 }, zlomi: 0.12, odraz: 0.25, polomer: 0.15, nabijanie: 0.9, mierka: 0.8 });
projektil('bambusova_ostep', { predmet: 'bambusova_ostep', tvar: 'tyc', rychlost: [13, 30], gravitacia: 12, odpor: 0.05, hmotnost: 1.2, dmg: 5, zapichne: true, zlomi: 0.14, polomer: 0.06, opotrebenie: 2, nabijanie: 0.9 });
projektil('kamenna_ostep', { predmet: 'kamenna_ostep', tvar: 'tyc', rychlost: [12, 28], gravitacia: 13, odpor: 0.05, hmotnost: 1.6, dmg: 7.5, zapichne: true, zlomi: 0.09, polomer: 0.06, opotrebenie: 2, nabijanie: 1 });

// co sa da hodit z ruky
for (const id of ['kamen', 'kokos', 'bambusova_ostep', 'kamenna_ostep']) PREDMETY[id].hod = id;
