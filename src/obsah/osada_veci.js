// Zariadenie pirátskej osady Čierny zub (O3). Dáta, žiadna logika (logika je v src/osada_veci.js).
//
// SÚRADNICE: lokálne súradnice budovy. Počiatok = stred pôdorysu na podlahe, +z = predná strana (hlavné dvere),
// +x doprava (keď stojíš pri dverách a pozeráš dnu, je to vpravo). Rekvizita sa otočí o `rot` okolo y
// (rot = 0 pozerá k +z = k dverám; ľavá stena (x<0) → rot = π/2, pravá stena → −π/2, zadná stena (z<0) → 0, predná → π).
// Záznam: [meno, x, z, rot, { y, ...nastavenia }]; meno = objekt `rek_<meno>` z modely/osada/rekvizity.glb.
//   y      výška od podlahy budovy (stôl, poschodie, polica)
//   podl   číslo podlažia (0 = prízemie, 1 = poschodie) – y poschodia je v PODLAZIA
//   ter    true = rekvizita stojí na teréne (okolo budovy) namiesto na podlahe budovy
//   id     vlastné meno, ak chceš stabilný kľúč uloženia (inak sa berie poradie v zozname)
//   zam    1 = zamknutá truhlica (kľúč alebo páčenie), kluc = id predmetu, ktorý ju otvorí
//   korist = meno tabuľky v KORIST, zb = zbrane na stojane, list = id listu pre Denník (SPRAVY)
// Rozmery budov (w × d) sú z tabuľky v NAVRH.md; O1/O2 ich môžu doladiť, rekvizity sa potom iba posunú.
import './osada_predmety.js';

export const PODLAZIA = { krcma: [0, 3.2], sidlo: [0, 3.2], vezicka: [0, 8.0], pozorovatelna: [0, 9.0], dom_2: [0, 2.9], dom_5: [0, 2.9] };

// obyvatelia domov (pre O1: PEVNOST.domy) a ich postele
export const DOMY = {
  dom_1: { obyvatelia: 2, kto: 'rybár' },
  dom_2: { obyvatelia: 2, kto: 'kuchár' },
  dom_3: { obyvatelia: 1, kto: 'strelec' },
  dom_4: { obyvatelia: 2, kto: 'kartár' },
  dom_5: { obyvatelia: 1, kto: 'opilec' },
};

// čo padne z truhlíc, debien a súdkov: [id, min, max, šanca]
export const KORIST = {
  // bežné truhlice (kasáreň, sklad, domy): drobné, jedlo, občas obväz alebo prsteň
  truhlica: [['zlata_minca', 2, 6, 0.8], ['lano', 1, 2, 0.4], ['sipka', 2, 5, 0.4], ['susena_ryba', 1, 2, 0.4], ['rum', 1, 1, 0.3], ['obvaz', 1, 1, 0.2], ['zlaty_prsten', 1, 1, 0.08]],
  osobne: [['zlata_minca', 1, 4, 0.85], ['rum', 1, 1, 0.4], ['obvaz', 1, 1, 0.3], ['susena_ryba', 1, 2, 0.4], ['zlaty_prsten', 1, 1, 0.12], ['lano', 1, 1, 0.2]],        // domy pirátov
  kasaren_truhla: [['zlata_minca', 1, 3, 0.7], ['gulka', 2, 4, 0.6], ['sipka', 2, 4, 0.4], ['rum', 1, 1, 0.4], ['obvaz', 1, 1, 0.4]],
  lieky: [['obvaz', 2, 4, 1], ['liecivy_napoj', 1, 2, 0.7], ['rum', 1, 1, 0.4]],                                                                                          // lekárnička v kasárni
  strelec: [['kluc_prachare', 1, 1, 1], ['gulka', 6, 10, 1], ['pusny_prach', 3, 5, 1], ['zlata_minca', 2, 5, 0.8]],                                                         // dom strelca: kľúč od prachárne
  zamknuta: [['dublona', 1, 3, 0.8], ['zlata_minca', 6, 15, 1], ['gulka', 3, 8, 0.7], ['pusny_prach', 2, 4, 0.6], ['perla', 1, 1, 0.3], ['zelezo_z_vrakov', 1, 2, 0.4], ['strieborny_pohar', 1, 1, 0.3], ['zlaty_prsten', 1, 1, 0.3], ['obvaz', 1, 2, 0.4]],
  vazenie: [['kluc_skladu', 1, 1, 1], ['kluc_kapitana', 1, 1, 1], ['obvaz', 1, 2, 0.8], ['zlata_minca', 3, 8, 0.7]],                                                        // truhlica strážcu väzňov (otvorí ju kľúč od cely)
  sklad_zam: [['dublona', 4, 10, 1], ['mapa_pokladu', 1, 1, 0.85], ['zlaty_retaz', 1, 1, 0.5], ['drahokam', 1, 1, 0.5], ['zlaty_prsten', 1, 1, 0.6], ['strieborny_pohar', 1, 1, 0.5], ['zlata_minca', 10, 20, 1]],
  pokladnica: [['zlata_minca', 10, 25, 1], ['dublona', 1, 3, 0.7], ['strieborny_pohar', 1, 1, 0.4], ['rum', 1, 2, 0.5]],                                                      // krčmárova pokladnica (páčenie)
  kapitan: [['dublona', 8, 15, 1], ['zlata_minca', 15, 30, 1], ['drahokam', 1, 2, 0.8], ['zlaty_retaz', 1, 1, 1], ['perla', 1, 3, 0.7], ['stary_kompas', 1, 1, 0.5], ['pistol', 1, 1, 0.6], ['gulka', 6, 12, 1], ['pusny_prach', 3, 6, 0.8], ['nacrt', 1, 1, 1], ['mapa_pokladu', 1, 1, 1]],
  kapitan_spalna: [['zlata_minca', 5, 12, 1], ['dublona', 1, 3, 0.7], ['zlaty_prsten', 1, 1, 0.6], ['liecivy_napoj', 1, 1, 0.8], ['rum', 1, 2, 0.6], ['utrzok_mapy', 1, 1, 0.5]],
  debna: [['lano', 1, 2, 0.5], ['drevo', 2, 4, 0.6], ['susena_ryba', 1, 3, 0.5], ['rum', 1, 1, 0.4], ['zlata_minca', 1, 3, 0.3]],
  debna_otv: [['zlata_minca', 8, 16, 1], ['perla', 1, 2, 0.5]],
  zbrojnica: [['gulka', 4, 10, 1], ['pusny_prach', 2, 5, 1], ['sipka', 3, 6, 0.5]],
  kuchyna: [['susena_ryba', 2, 4, 1], ['susene_maso', 1, 3, 0.8], ['mango', 1, 2, 0.5], ['rum', 1, 1, 0.3]],
  pracharen: [['gulka', 5, 10, 1], ['pusny_prach', 4, 8, 1], ['delova_gula', 1, 3, 0.6]],
  naradie: [['drevo', 2, 4, 1], ['lano', 1, 2, 0.6], ['vlakno', 2, 4, 0.7], ['zelezo_z_vrakov', 1, 3, 0.7], ['drevene_uhlie', 2, 4, 0.6]],
};

// čo robí E / úder pri ktorej rekvizite (ak záznam nemá vlastné nastavenia)
export const INTERAKCIA = {
  truhlica: { t: 'truhla', korist: 'truhlica', pol: 12, nazov: 'Truhlica' },
  truhlica_zamknuta: { t: 'truhla', korist: 'zamknuta', pol: 12, zam: 1, nazov: 'Zamknutá truhlica' },
  truhlica_kapitan: { t: 'truhla', korist: 'kapitan', pol: 18, zam: 1, nazov: 'Kapitánova truhlica' },
  truhlica_pokladnica: { t: 'truhla', korist: 'pokladnica', pol: 12, zam: 1, nazov: 'Krčmárova pokladnica' },
  debna: { t: 'debna', korist: 'debna' },
  debna_otvorena: { t: 'debna', korist: 'debna_otv', potom: 'debna' },
  debny_stoh: { t: 'debna', korist: 'debna' },
  postel: { t: 'postel' }, postel_modra: { t: 'postel' }, postel_siva: { t: 'postel' }, palanda: { t: 'postel' }, hojdacia_siet: { t: 'postel' },
  sud_rum: { t: 'sud', obsah: 'rum', kus: ['rum', 3], dava: [['rum', 2, 3], ['drevo', 1, 1]] },
  sud_voda: { t: 'sud', obsah: 'voda', dava: [['drevo', 1, 2]] },
  sud_prach: { t: 'sud', obsah: 'prach', kus: ['pusny_prach', 2], dava: [['pusny_prach', 2, 4], ['drevo', 1, 1]] },
  susiak_ryby: { t: 'zdroj', dava: [['susena_ryba', 1, 1]], max: 5, dorast: 240, prazdny: 'susiak_prazdny', nazov: 'sušiak s rybami' },
  susiak_maso: { t: 'zdroj', dava: [['susene_maso', 1, 1]], max: 4, dorast: 300, prazdny: 'susiak_prazdny', nazov: 'sušiak s mäsom' },
  kos_ovocie: { t: 'zdroj', dava: [['mango', 1, 1], ['banan', 1, 1], ['ananas', 1, 1]], max: 4, dorast: 400, nazov: 'kôš s ovocím' },
  kopa_dosiek: { t: 'zdroj', dava: [['drevo', 1, 1]], max: 6, dorast: 200, nazov: 'dosky z vrakov' },
  lano_kotuc: { t: 'zdroj', dava: [['lano', 1, 1]], max: 2, dorast: 600, nazov: 'kotúč lana' },
  vrece: { t: 'zdroj', dava: [['vlakno', 1, 2]], max: 3, dorast: 500, nazov: 'vrecia' },
  stojan_zbrane: { t: 'stojan' },
  klin_kluce: { t: 'klin', kus: ['kluc_ciel', 1] },
  mapa_stol: { t: 'list', list: 'osada_mapa' },
  listy_stol: { t: 'list', list: 'osada_denik' },
  lampas: { svetlo: 1 }, fakla: { svetlo: 1.3 },
};

const U = (...r) => r;        // len pre čitateľnosť
const STENY = { l: Math.PI / 2, p: -Math.PI / 2, z: 0, pr: Math.PI };

// ---------- zariadenie budov ----------
export const ZARIADENIE = {
  // domy pirátov 8 × 6
  dom_1: {   // rybár: siete, sušiaky, vedrá, lano
    vnutri: [
      ['ohnisko', -2.7, -1.9, 0], ['postel', 3.1, -1.9, 0], ['postel_siva', 3.1, 0.3, 0, { id: 'postel2' }],
      ['stol', 0.3, -0.6, 0], ['stolicka', -0.5, -0.5, Math.PI / 2], ['stolicka', 1.1, -0.2, -Math.PI / 2], ['hrniec', 0.0, -0.6, 0, { y: 0.78 }], ['listy_stol', 0.7, -0.7, 0.2, { y: 0.78, list: 'osada_rybar' }],
      ['truhlica', -3.3, 0.8, STENY.l, { korist: 'osobne', nazov: 'Rybárova truhlica' }], ['siet_kopa', -2.6, 2.0, 0.4], ['sud_voda', 3.2, 2.3, 0], ['vedro', 2.2, 2.4, 0], ['lano_kotuc', -3.2, -0.4, 0.5], ['lampas', 0.3, -0.6, 0, { y: 0.78 }],
    ],
    okolo: [['susiak_ryby', 0.5, 5.2, 0], ['siet_zavesena', -5.6, 1.5, STENY.l, { ter: 1 }], ['vedro', 2.4, 3.8, 0], ['siet_kopa', 4.6, 4.2, 0.8], ['sudy_stoh', 5.2, 1.5, 0]],
  },
  dom_2: {   // kuchár: kuchyňa, hrnce, sušiak na mäso
    vnutri: [
      ['ohnisko', -1.5, -2.0, 0], ['kotlik_trojnozka', -2.8, -1.4, 0], ['regal', -3.4, -2.5, 0], ['regal', -1.1, -2.7, 0], ['stol_dlhy', 1.3, -0.4, 0],
      ['lavica', 1.3, 0.7, 0], ['hrniec', 0.6, -0.4, 0, { y: 0.78 }], ['hrniec', 1.8, -0.5, 0.6, { y: 0.78 }], ['kos_ovocie', 2.4, -0.2, 0, { y: 0.78 }],
      ['postel_siva', 3.2, -1.9, 0], ['truhlica', 3.5, 1.6, STENY.p, { korist: 'kuchyna', nazov: 'Kuchárova truhlica' }], ['sud_voda', -3.3, 1.3, 0], ['vrece', -3.2, 2.3, 0.3], ['vedro', 2.9, 2.4, 0],
    ],
    okolo: [['susiak_maso', 0.5, 5.2, 0], ['susiak_ryby', 5.2, 3.5, STENY.l], ['sud_voda', 4.6, 0.5, 0], ['vrece', -4.7, 3.2, 0.5], ['debna', -5.0, 1.4, 0.3]],
  },
  dom_3: {   // strelec: zbrane, prach, gule
    vnutri: [
      ['ohnisko', -2.8, -2.0, 0], ['postel_modra', 3.2, -1.9, 0], ['stojan_zbrane', -0.2, -2.6, 0, { zb: [['pistol', 2], ['musketa', 1], ['gulka', 10], ['pusny_prach', 4]] }],
      ['stol', 0.9, 0.5, 0], ['stolicka', 0.2, 1.4, Math.PI], ['listy_stol', 0.5, 0.3, 0.3, { y: 0.78, list: 'osada_strelec' }], ['zbran_pistol', 1.4, 0.7, 0.8, { y: 0.78 }],
      ['sud_prach', 3.5, 1.5, 0], ['delove_gule', -3.1, 1.2, 0.4], ['truhlica_zamknuta', 3.5, 2.5, -2.2, { zam: 1, korist: 'zbrojnica', nazov: 'Strelcova zbrojná truhlica' }], ['truhlica', -3.6, 0.2, STENY.l, { korist: 'strelec', nazov: 'Strelcov kufor' }], ['lampas', 0.9, 0.5, 0, { y: 0.78 }],
    ],
    okolo: [['debny_stoh', 5.0, 1.0, 0], ['sudy_stoh', 5.3, 3.5, 0], ['delove_gule', -5.0, 1.0, 0.5]],
  },
  dom_4: {   // kartár: stôl s kartami, karty, hrací dlh
    vnutri: [
      ['ohnisko', -2.8, -1.8, 0], ['postel', 3.2, -1.9, 0], ['postel_modra', 3.2, 0.4, 0, { id: 'postel2' }],
      ['stol_maly', 0.0, 0.0, 0], ['taburet', -0.8, 0.2, 0], ['taburet', 0.7, 0.5, 0], ['taburet', 0.1, -0.9, 0], ['kocky_karty', 0.0, 0.0, 0.3, { y: 0.77 }], ['pohare_stol', 0.25, -0.15, 0, { y: 0.77 }],
      ['truhlica_zamknuta', -3.4, 0.7, STENY.l, { zam: 1, korist: 'zamknuta', nazov: 'Kartárova truhlica' }], ['krigel', -2.0, -2.4, 0, { y: 0.0 }], ['flase', 3.7, 2.4, 0.3],
      ['lampas', 0.0, 0.05, 0, { y: 1.55, id: 'lampa_nad_stolom' }], ['stolicka', 2.4, 2.2, 2.5],
    ],
    okolo: [['lavica', 0.5, 4.2, Math.PI], ['stol_maly', 3.5, 4.3, 0], ['kocky_karty', 3.5, 4.3, 0.5, { y: 0.77 }], ['sud_rum', -4.7, 2.0, 0]],
  },
  dom_5: {   // opilec: prázdne fľaše, sudy rumu, hojdacia sieť
    vnutri: [
      ['ohnisko', -2.8, -2.0, 0], ['hojdacia_siet', 0.5, -1.5, 0], ['sud_rum', 3.1, -2.0, 0], ['sud_rum', 3.1, -1.0, 0], ['sud_rozbity', -2.6, 1.6, 0.6],
      ['flase', -0.4, 0.3, 0.1], ['flase', 2.0, 1.2, 1.0], ['flase', -1.6, 2.4, 0.4], ['flase', 0.9, 2.4, 2.2], ['krigel', 0.4, 1.5, 0.5], ['krigel', -0.8, 1.0, 1.9],
      ['stol', -2.8, -0.6, STENY.l], ['pohare_stol', -2.8, -0.6, 0, { y: 0.78 }], ['truhlica', 3.4, 2.3, STENY.p, { korist: 'osobne', nazov: 'Opilcova truhlica' }], ['lampas', -2.8, 0.1, 0, { y: 0.78 }],
    ],
    okolo: [['sud_rum', 5.0, 1.0, 0], ['sud_rum', 5.5, 1.9, 0], ['sud_rozbity', 5.3, 3.8, 0.3], ['flase', 4.4, 4.6, 0.7], ['flase', -5.0, 3.0, 2.0]],
  },

  // krčma 14 × 10 (kamenné prízemie; poschodie = izby pre hostí)
  krcma: {
    vnutri: [
      ['vycap', -2.4, -2.5, 0], ['regal_flase', -4.5, -4.7, 0], ['regal_flase', -2.7, -4.7, 0], ['regal_flase', -0.9, -4.7, 0], ['regal', 0.9, -4.7, 0, { list: null }],
      ['sud_rum', 4.0, -4.2, 0], ['sud_rum', 4.8, -4.2, 0], ['sud_rum', 5.6, -4.2, 0], ['sud_rum', 6.3, -3.4, 0], ['sudy_stoh', 3.7, -3.0, 0], ['truhlica_pokladnica', -6.3, -3.9, 0],
      ['krigel', -3.5, -2.5, 0, { y: 1.06 }], ['krigel', -2.6, -2.4, 1.0, { y: 1.06 }], ['flase', -1.5, -2.5, 0.4, { y: 1.06 }], ['lampas', -0.5, -2.4, 0, { y: 1.06 }],
      ['ohnisko', -6.2, -0.5, 0, { zhav: 1 }], ['kotlik_trojnozka', -6.2, 2.0, 0],
      ['stol_dlhy', 3.0, 0.5, 0], ['lavica', 3.0, -0.6, 0], ['lavica', 3.0, 1.6, Math.PI], ['kocky_karty', 3.3, 0.5, 0.4, { y: 0.78 }], ['pohare_stol', 2.3, 0.5, 0, { y: 0.78 }], ['krigel', 3.9, 0.7, 2.0, { y: 0.78 }],
      ['stol', -3.8, 2.4, 0], ['taburet', -4.6, 2.2, 0], ['taburet', -3.0, 2.5, 0], ['taburet', -3.8, 3.4, 0], ['listy_stol', -3.5, 2.3, 0.5, { y: 0.78, list: 'osada_krcmar' }],
      ['stol_maly', 0.2, 3.0, 0], ['stolicka', -0.6, 3.1, 1.6], ['stolicka', 1.0, 3.0, -1.6], ['kocky_karty', 0.2, 3.0, 0.2, { y: 0.77 }], ['lampas', 0.0, 3.2, 0, { y: 0.77 }],
      ['fakla', 6.4, 4.4, 0], ['fakla', -6.4, 4.4, 0], ['debny_stoh', 5.7, -0.6, 0.1], ['kos_ovocie', 6.2, 1.9, 0],
      // poschodie: hosťovské izby
      ['postel', -5.5, -3.2, 0, { podl: 1 }], ['postel_siva', -3.3, -3.2, 0, { podl: 1 }], ['postel_modra', 0.0, -3.2, 0, { podl: 1 }], ['truhlica', 5.5, -3.8, 0, { podl: 1, korist: 'osobne', nazov: 'Hosťovská truhlica' }],
      ['stol', 4.0, 0.0, 0, { podl: 1 }], ['stolicka', 3.2, 0.2, Math.PI / 2, { podl: 1 }], ['lampas', 4.0, 0.0, 0, { podl: 1, y: 0.78 }], ['flase', 4.4, 0.1, 0, { podl: 1, y: 0.78 }],
    ],
    okolo: [['sudy_stoh', -3.0, 6.0, 0], ['sud_rum', 4.5, 6.2, 0], ['lavica', 5.0, 7.2, Math.PI], ['stol_maly', 5.0, 8.4, 0], ['fakla', -1.5, 6.0, 0], ['fakla', 1.5, 6.0, 0], ['debny_stoh', -6.0, 6.8, 0.2]],
  },
  // kováčstvo 8 × 7 (jedna strana otvorená)
  kovacstvo: {
    vnutri: [
      ['ohnisko', -2.2, -2.7, 0, { zhav: 1 }], ['mech', -3.3, -2.7, Math.PI / 2], ['kovadlo', 0.8, -0.4, 0.3], ['koryto', 2.4, -2.3, 0], ['kovac_naradie', 2.2, -3.35, 0, { y: 0.55 }],
      ['stol', -2.6, 1.4, STENY.l], ['zbran_sabla', -2.6, 1.4, 1.3, { y: 0.78 }], ['kotva', -3.4, 2.7, 0.4], ['sud_voda', 3.4, 1.0, 0], ['vedro', 2.8, 0.4, 0], ['vrece', 3.2, 2.5, 0.4],
      ['truhlica', -3.5, -0.4, STENY.l, { korist: 'naradie', nazov: 'Kováčske náradie' }], ['lampas', -2.6, 1.4, 0, { y: 0.78 }], ['fakla', 3.5, -3.2, 0],
    ],
    okolo: [['kopa_dosiek', 5.0, 2.0, STENY.l], ['sudy_stoh', 5.0, -1.5, 0], ['kotva', -5.0, 1.0, 1.2], ['vrece', -5.2, 3.0, 0.2]],
  },
  // sklad koristi 16 × 10
  sklad: {
    vnutri: [
      ['regal', -6.0, -4.7, 0], ['regal', -3.9, -4.7, 0], ['regal', 3.9, -4.7, 0], ['regal', 6.0, -4.7, 0],
      ['debny_stoh', -7.0, -2.0, STENY.l], ['debny_stoh', -7.0, 0.5, STENY.l], ['debny_stoh', -7.0, 3.0, STENY.l],
      ['sudy_stoh', 7.2, -2.0, 0], ['sudy_stoh', 7.2, 0.4, 0], ['sud_rum', 6.8, 2.4, 0], ['sud_rum', 6.8, 3.4, 0], ['sud_prach', 5.8, 3.8, 0],
      ['truhlica', -2.2, -4.2, 0], ['truhlica', 0.0, -4.2, 0, { korist: 'truhlica' }], ['truhlica_zamknuta', 2.2, -4.2, 0, { zam: 1, kluc: 'kluc_skladu', korist: 'sklad_zam', nazov: 'Zamknutá truhlica skladu' }],
      ['debna_otvorena', 0.0, 0.5, 0.3], ['debna_otvorena', -1.5, 2.2, 1.4, { korist: 'debna_otv' }], ['debna', 2.4, 1.0, 0.5], ['debna', 3.4, 2.6, -0.3], ['debny_stoh', 3.5, 0.0, 0.2],
      ['delove_gule', -4.5, 3.5, 0.2], ['delove_gule', 4.0, -2.2, 0.5], ['lano_kotuc', -4.2, 0.0, 0.7], ['lano_kotuc', -2.6, 3.5, 0.2], ['vrece', 1.2, 3.8, 0.2], ['vrece', -1.0, 4.0, 1.0],
      ['kormidlo', 6.2, -0.9, STENY.p], ['kotva', -5.5, -2.8, 0.3], ['listy_stol', 0.0, -2.0, 0, { y: 0.0, list: 'osada_sklad', ter: 0, id: 'list_sklad' }], ['fakla', -3.2, 4.4, 0], ['fakla', 3.2, 4.4, 0], ['lampas', 0.0, -4.2, 0, { y: 0.45 }],
    ],
    okolo: [['sudy_stoh', -4.0, 6.5, 0], ['sudy_stoh', 4.3, 6.5, 0], ['debny_stoh', 6.5, 6.8, 0.2], ['delove_gule', -6.5, 6.9, 0.4], ['lano_kotuc', 2.5, 7.2, 0.3], ['kotva', -8.8, 4.0, 0.4], ['siet_kopa', 8.9, 4.5, 0.5], ['sud_voda', 0.0, 6.8, 0]],
  },
  // vyťahovacia pláž + tesáreň 12 × 8
  tesaren: {
    vnutri: [
      ['tesarsky_stol', 3.0, -1.5, 0], ['tesarsky_stol', -3.0, 0.5, STENY.l], ['kopa_dosiek', -4.9, -2.4, 0.1], ['kopa_dosiek', 4.9, 1.5, STENY.l], ['smolny_kotol', -3.0, -2.2, 0],
      ['sud_voda', 0.0, -3.4, 0], ['lano_kotuc', 1.3, 2.8, 0.4], ['lano_kotuc', -1.2, -3.2, 0.2], ['rebrik', 5.6, -1.0, STENY.p], ['vedro', 0.8, -3.0, 0], ['vedro', -3.8, 0.1, 0],
      ['truhlica', 5.2, -3.2, 0, { korist: 'naradie', nazov: 'Tesárske náradie' }], ['kotva', 2.2, 3.0, 0.6], ['vrece', 4.0, 3.1, 0.3], ['fakla', -5.5, 3.2, 0], ['fakla', 5.5, 3.2, 0],
    ],
    okolo: [['plachta_pristresok', 7.5, 2.0, 0], ['kopa_dosiek', 8.0, -3.0, 0.6], ['siet_kopa', -7.5, 2.5, 0.5], ['lano_kotuc', -8.0, 4.0, 0.3], ['sud_voda', -6.8, 5.0, 0], ['kormidlo', 3.0, 6.0, 0.8]],
  },
  // námestie so studňou 20 × 20
  studna: {
    vnutri: [],
    okolo: [
      ['lavica', 0.0, 3.4, Math.PI, { ter: 1 }], ['lavica', 0.0, -3.4, 0, { ter: 1 }], ['lavica', 3.4, 0.0, -Math.PI / 2, { ter: 1 }], ['lavica', -3.4, 0.0, Math.PI / 2, { ter: 1 }],
      ['vedro', 1.2, 1.6, 0, { ter: 1 }], ['vedro', -1.5, -1.2, 0.6, { ter: 1 }], ['sud_voda', 2.4, -2.6, 0, { ter: 1 }], ['sud_voda', -2.9, 2.4, 0, { ter: 1 }],
      ['fakla', 6.0, 6.0, 0, { ter: 1 }], ['fakla', -6.0, 6.0, 0, { ter: 1 }], ['fakla', 6.0, -6.0, 0, { ter: 1 }], ['fakla', -6.0, -6.0, 0, { ter: 1 }],
      ['plachta_pristresok', -7.5, -3.0, 0, { ter: 1 }], ['stol_dlhy', -7.5, -3.2, 0, { ter: 1 }], ['kos_ovocie', -7.0, -3.2, 0, { ter: 1, y: 0.78 }], ['kos_ovocie', -8.2, -3.1, 0.3, { ter: 1, y: 0.78 }], ['vrece', -9.0, -1.5, 0.4, { ter: 1 }],
      ['debny_stoh', 8.5, -4.0, 0.2, { ter: 1 }], ['sudy_stoh', 8.0, 4.5, 0, { ter: 1 }], ['susiak_ryby', 7.5, 0.0, STENY.l, { ter: 1 }],
    ],
  },
  // mólo + kamenné nábrežie (40 × 8)
  molo: {
    vnutri: [],
    okolo: [
      ['siet_zavesena', -12.0, -2.5, 0, { ter: 0 }], ['siet_zavesena', -8.0, -2.5, 0, { ter: 0 }], ['siet_kopa', -4.0, -2.0, 0.5, { ter: 0 }], ['siet_kopa', 15.0, -2.0, 1.2, { ter: 0 }],
      ['lano_kotuc', -16.0, 2.0, 0, { ter: 0 }], ['lano_kotuc', -6.0, 2.5, 0.8, { ter: 0 }], ['lano_kotuc', 6.0, 2.0, 0.3, { ter: 0 }], ['lano_kotuc', 17.0, 2.5, 1.0, { ter: 0 }],
      ['debny_stoh', 2.0, -2.5, 0.1, { ter: 0 }], ['debny_stoh', 4.0, -2.4, 0.4, { ter: 0 }], ['sudy_stoh', 10.0, -2.5, 0, { ter: 0 }], ['delove_gule', 12.0, -2.4, 0.3, { ter: 0 }],
      ['fakla', -18.0, 3.5, 0, { ter: 0 }], ['fakla', -9.0, 3.5, 0, { ter: 0 }], ['fakla', 0.0, 3.5, 0, { ter: 0 }], ['fakla', 9.0, 3.5, 0, { ter: 0 }], ['fakla', 18.0, 3.5, 0, { ter: 0 }],
      ['susiak_ryby', -1.0, -3.4, 0, { ter: 0 }], ['kotva', 19.0, -2.0, 0.5, { ter: 0 }], ['vedro', 7.5, 3.0, 0.4, { ter: 0 }], ['sud_voda', 8.5, 3.0, 0, { ter: 0 }],
    ],
  },
  zeriav: { vnutri: [], okolo: [['debny_stoh', 3.0, 2.0, 0.2, { ter: 0 }], ['sudy_stoh', 4.5, 3.5, 0, { ter: 0 }], ['lano_kotuc', -2.5, 2.5, 0.6, { ter: 0 }], ['debny_stoh', -3.5, 1.5, 0.5, { ter: 0 }]] },
  pasericka_molo: { vnutri: [], okolo: [['siet_kopa', 1.2, 0.5, 0.4, { ter: 0 }], ['lano_kotuc', -1.5, 0.5, 0.2, { ter: 0 }], ['debna', 2.2, -0.6, 0.3, { ter: 0 }], ['sud_rum', 0.2, -0.8, 0, { ter: 0 }], ['fakla', 0.0, 3.0, 0, { ter: 0 }]] },
  // batéria: 4 delá na vjazd, parapet
  bateria: {
    vnutri: [
      ['delove_gule', -6.5, 1.0, 0.2], ['delove_gule', -2.2, 1.0, 0.5], ['delove_gule', 2.2, 1.0, 0.0], ['delove_gule', 6.5, 1.0, 0.7],
      ['sud_prach', -8.0, -3.8, 0], ['sud_prach', -7.2, -3.8, 0], ['sud_prach', -7.6, -3.0, 0], ['debna', 7.6, -3.8, 0.2], ['debny_stoh', 6.0, -3.6, 0],
      ['vedro', -4.5, -3.8, 0], ['vedro', 4.0, -3.8, 0.4], ['sud_voda', 0.0, -3.9, 0], ['lano_kotuc', 2.0, -3.5, 0.3], ['stojan_zbrane', -0.2, -4.2, 0, { zb: [['musketa', 2], ['gulka', 6], ['pusny_prach', 2]] }],
      ['lampas', -4.0, -3.9, 0, { y: 0.0 }], ['fakla', -8.4, 3.0, 0], ['fakla', 8.4, 3.0, 0],
    ],
    okolo: [],
  },
  // vežička pri vjazde 5 × 5, hore hliadka
  vezicka: {
    vnutri: [['stolicka', 1.2, -1.5, 0.6], ['stol_maly', 1.5, -0.6, 0], ['lampas', 1.5, -0.6, 0, { y: 0.77 }], ['sud_voda', -1.8, -1.8, 0], ['rebrik', -1.5, 1.0, Math.PI / 2], ['krigel', 1.4, -0.8, 0.3, { y: 0.77 }],
      ['lampas', 0.0, 0.0, 0, { podl: 1, y: 0.4 }], ['stolicka', 1.0, -1.0, 0.8, { podl: 1 }], ['delove_gule', -1.5, -1.5, 0.2, { podl: 1 }]],
    okolo: [['fakla', 0.0, 3.0, 0, { ter: 1 }]],
  },
  // väzenie (stará strážnica) 12 × 8
  vazenie: {
    vnutri: [
      ['stol', -3.5, 2.2, 0], ['stolicka', -4.3, 2.1, Math.PI / 2], ['stolicka', -2.7, 2.2, -Math.PI / 2], ['kocky_karty', -3.4, 2.2, 0.2, { y: 0.78 }], ['krigel', -3.0, 2.5, 1.0, { y: 0.78 }], ['lampas', -3.8, 2.2, 0, { y: 0.78 }],
      ['klin_kluce', -5.7, 0.2, STENY.l, { y: 1.1 }], ['postel_siva', -4.8, -2.6, 0], ['stojan_zbrane', 0.0, 3.5, Math.PI, { zb: [['pistol', 1], ['musketa', 1]] }], ['truhlica_zamknuta', 4.8, 3.2, Math.PI, { zam: 1, kluc: 'kluc_ciel', korist: 'vazenie', nazov: 'Truhlica strážcu väzňov' }],
      ['sud_voda', -5.4, 3.3, 0], ['vedro', -5.0, -0.8, 0.3],
      // cely 1–4 (zadná časť): vedro a slama
      ['vedro', -3.0, -3.1, 0.5], ['vrece', -1.0, -3.0, 0.3], ['vedro', 1.2, -3.1, 1.0], ['vrece', 3.2, -3.0, 0.8], ['fakla', 0.0, -0.5, 0], ['fakla', 5.5, 0.0, 0],
    ],
    okolo: [['fakla', -2.0, 4.8, 0, { ter: 1 }], ['fakla', 2.0, 4.8, 0, { ter: 1 }]],
  },
  // kapitánovo sídlo 14 × 10, 2 podlažia
  sidlo: {
    vnutri: [
      ['stol_dlhy', 0.0, -2.8, 0], ['stolicka', 0.0, -3.8, 0], ['stolicka', -1.0, -1.9, Math.PI], ['stolicka', 1.0, -1.9, Math.PI], ['mapa_stol', -0.5, -2.8, 0.1, { y: 0.78 }], ['listy_stol', 1.0, -2.7, 0.4, { y: 0.78, list: 'osada_kapitan' }], ['lampas', -1.6, -2.7, 0, { y: 0.78 }],
      ['regal', -5.7, -4.7, 0], ['regal', -3.8, -4.7, 0], ['regal', 4.0, -4.7, 0], ['truhlica_kapitan', 5.7, -3.8, 0, { zam: 1, kluc: 'kluc_kapitana' }],
      ['stol', -5.5, 1.5, STENY.l], ['mapa_stol', -5.5, 1.5, 0.5, { y: 0.78, list: 'osada_mapa2', id: 'mapa_steny' }], ['kormidlo', 5.5, 2.5, STENY.p], ['kotva', -6.0, 3.8, 0.7],
      ['ohnisko', 5.7, 0.0, 0, { zhav: 1 }], ['fakla', -2.5, 4.4, 0], ['fakla', 2.5, 4.4, 0], ['flase', -1.8, -2.5, 0.3, { y: 0.78 }],
      ['krigel', 0.6, -2.6, 0.4, { y: 0.78 }], ['pohare_stol', -1.2, -3.0, 0, { y: 0.78 }], ['regal_flase', 1.9, -4.7, 0], ['sud_rum', 6.4, 2.2, 0], ['delove_gule', -6.3, -1.5, 0.3], ['kocky_karty', 0.8, -3.1, 0.2, { y: 0.78 }],
      // poschodie: kapitánova spálňa
      ['postel_modra', -4.5, -3.2, 0, { podl: 1 }], ['truhlica', 5.0, -3.8, 0, { podl: 1, zam: 1, kluc: 'kluc_kapitana', korist: 'kapitan_spalna', nazov: 'Kapitánova skrinka' }], ['stol_maly', 3.5, 1.5, 0, { podl: 1 }], ['stolicka', 2.6, 1.7, 1.6, { podl: 1 }], ['flase', 3.5, 1.5, 0, { podl: 1, y: 0.77 }], ['lampas', 3.8, 1.3, 0, { podl: 1, y: 0.77 }],
      ['regal_flase', 0.0, -4.7, 0, { podl: 1 }], ['kocky_karty', 3.0, 1.6, 0.3, { podl: 1, y: 0.77 }],
    ],
    okolo: [['fakla', -2.5, 6.0, 0, { ter: 1 }], ['fakla', 2.5, 6.0, 0, { ter: 1 }], ['delove_gule', -5.5, 6.4, 0.3, { ter: 1 }], ['kotva', 6.5, 6.5, 0.8, { ter: 1 }]],
  },
  // kasáreň + zbrojnica 16 × 8
  kasaren: {
    vnutri: [
      ['palanda', -7.0, -2.8, 0], ['palanda', -5.2, -2.8, 0], ['palanda', -3.4, -2.8, 0], ['palanda', -1.6, -2.8, 0], ['palanda', -7.0, 1.4, Math.PI], ['palanda', -5.2, 1.4, Math.PI],
      ['stol_dlhy', -2.8, 1.5, 0], ['lavica', -2.8, 0.5, 0], ['lavica', -2.8, 2.5, Math.PI], ['krigel', -3.5, 1.5, 0, { y: 0.78 }], ['kocky_karty', -2.0, 1.5, 0.4, { y: 0.78 }], ['lampas', -2.8, 1.5, 0, { y: 0.78 }],
      ['truhlica', -7.4, 3.3, Math.PI, { korist: 'kasaren_truhla', nazov: 'Vojačka truhlica' }], ['truhlica', -6.2, 3.4, Math.PI, { korist: 'kasaren_truhla', nazov: 'Vojačka truhlica' }], ['sud_voda', -0.2, 3.4, 0], ['truhlica', 1.6, 3.4, Math.PI, { korist: 'lieky', nazov: 'Lekárnička' }],
      // zbrojnica (pravá časť, za mrežou)
      ['stojan_zbrane', 5.0, -3.4, 0, { zb: [['pistol', 3], ['musketa', 2], ['gulka', 12], ['pusny_prach', 6]] }], ['stojan_zbrane', 7.2, -3.4, 0, { zb: [['musketa', 3], ['gulka', 10], ['pusny_prach', 4]] }],
      ['stojan_zbrane', 7.6, 0.0, STENY.p, { zb: [['pistol', 2], ['sipka', 12]] }], ['sud_prach', 4.5, 2.7, 0], ['debna', 5.5, 2.8, 0.2, { korist: 'zbrojnica' }], ['truhlica_zamknuta', 7.0, 2.9, Math.PI, { zam: 1, korist: 'zbrojnica', kluc: 'kluc_prachare' }],
      ['fakla', 0.0, -3.5, 0], ['fakla', 3.4, 0.0, 0],
    ],
    okolo: [['delove_gule', -9.5, 2.0, 0.3, { ter: 1 }], ['debny_stoh', 9.5, 3.0, 0.1, { ter: 1 }]],
  },
  // prachareň 6 × 5, hrubé múry
  prachar: {
    vnutri: [
      ['sud_prach', -2.0, -1.8, 0], ['sud_prach', -1.0, -1.8, 0], ['sud_prach', 0.0, -1.8, 0], ['sud_prach', 1.0, -1.8, 0], ['sud_prach', 2.0, -1.8, 0],
      ['sud_prach', -2.0, -0.6, 0], ['sud_prach', -1.0, -0.6, 0], ['sud_prach', 2.0, -0.6, 0], ['sudy_stoh', -2.2, 0.8, 0.0],
      ['debna', 2.2, 0.8, 0.2, { korist: 'pracharen' }], ['debna', 2.2, 1.7, -0.2, { korist: 'pracharen' }], ['delove_gule', -0.2, 1.2, 0.0], ['truhlica_zamknuta', 0.4, -1.0, Math.PI, { zam: 1, korist: 'pracharen', kluc: 'kluc_prachare' }],
      ['lampas', 0.0, -2.2, 0, { y: 1.2, id: 'lampas_chraneny' }],
    ],
    okolo: [],
  },
  // pozorovateľňa (drevená veža 4 × 4)
  pozorovatelna: {
    vnutri: [['stolicka', 1.0, -1.0, 0.8], ['sud_voda', -1.4, -1.4, 0], ['lampas', 0.0, 0.0, 0, { y: 0.0, podl: 1 }], ['rebrik', 1.6, 1.5, Math.PI]],
    okolo: [['fakla', 0.0, 3.0, 0, { ter: 1 }]],
  },
  citadela_brana: { vnutri: [], okolo: [['fakla', -4.0, 3.0, 0, { ter: 1 }], ['fakla', 4.0, 3.0, 0, { ter: 1 }], ['delove_gule', -7.0, 2.0, 0.3, { ter: 1 }], ['sudy_stoh', 7.5, 2.0, 0, { ter: 1 }], ['kotva', 10.0, 1.0, 0.5, { ter: 1 }]] },
  citadela_hradby: { vnutri: [], okolo: [['delove_gule', -15.0, 2.0, 0.3, { ter: 1 }], ['delove_gule', 15.0, 2.0, 0.6, { ter: 1 }], ['sud_voda', -10.0, 1.5, 0, { ter: 1 }], ['debny_stoh', 10.0, 1.5, 0.3, { ter: 1 }]] },
};

// zbrane na stojane: rozloženie na stojane (lokálne x od stredu, pri háčikoch/priečkach) – viď osada_veci.js
export const ZBRANE_NA_STOJANE = { pistol: 'zbran_pistol', musketa: 'zbran_musketa' };

// listy do Denníka (záložka Listy): súbor sa pridáva do SPRAVY v obsah/spravy.js
export const LISTY_OSADY = ['osada_mapa', 'osada_mapa2', 'osada_denik', 'osada_rybar', 'osada_strelec', 'osada_krcmar', 'osada_sklad', 'osada_kapitan'];
