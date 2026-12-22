// Recepty na vyrobu. Pridavaju sa takto:
//   recept({ id, skupina: 'Nástroje', vysledok: ['kamenna_sekera', 1], suroviny: [['palica', 1], ['kamen', 2], ['vlakno', 2]] });
// Nepovinne: meno, ikona (inak z vysledku), podmienka: () => bool (false = recept sa skryje),
// akcia: () => void (zavola sa namiesto pridania vysledku; vrati false = zrusi vyrobu a vrati suroviny)
// (vysledny predmet musi byt v obsah/predmety.js alebo obsah/nastroje.js)
// Odomykanie a stanice (kluc, nacrt, stanica, napoveda): vid src/recepty_odomknute.js
import { ik } from '../ikony.js';
import { pocet } from '../inventar.js';
import './osada_predmety.js';       // dublona, sperky... (recepty Obchod nizsie)
export const RECEPTY = [];
export function recept(def) { RECEPTY.push(def); }

const N = 'Nástroje';
// zaciatocne nastroje: palica + kamen + vlakno
recept({ id: 'kamenna_sekera', skupina: N, vysledok: ['kamenna_sekera', 1], suroviny: [['palica', 1], ['kamen', 2], ['vlakno', 2]] });
recept({ id: 'kamenny_krompac', kluc: 'kamen', skupina: N, vysledok: ['kamenny_krompac', 1], suroviny: [['palica', 1], ['kamen', 3], ['vlakno', 2]] });
recept({ id: 'kamenny_noz', skupina: N, vysledok: ['kamenny_noz', 1], suroviny: [['palica', 1], ['kamen', 1], ['vlakno', 1]] });
recept({ id: 'kyj', objav: true, kluc: 'drevo', skupina: N, vysledok: ['kyj', 1], suroviny: [['drevo', 2], ['vlakno', 1]] });
recept({ id: 'bambusova_ostep', objav: true, kluc: 'bambus', skupina: N, vysledok: ['bambusova_ostep', 1], suroviny: [['bambus', 2], ['vlakno', 1]] });
// druhy stupen: lepsie materialy, vacsia trvanlivost
recept({ id: 'lasturova_sekera', objav: true, kluc: 'musla', stanica: 'ponk', skupina: N, vysledok: ['lasturova_sekera', 1], suroviny: [['palica', 1], ['musla', 3], ['vlakno', 3], ['kamen', 1]] });
recept({ id: 'spevneny_krompac', kluc: 'kamenny_krompac', stanica: 'ponk', skupina: N, vysledok: ['spevneny_krompac', 1], suroviny: [['drevo', 1], ['palica', 1], ['kamen', 4], ['vlakno', 3]] });
recept({ id: 'macheta', kluc: 'bambus', stanica: 'ponk', skupina: N, vysledok: ['macheta', 1], suroviny: [['bambus', 1], ['kamen', 2], ['vlakno', 2]] });
recept({ id: 'kamenna_ostep', objav: true, kluc: 'bambus', stanica: 'ponk', skupina: N, vysledok: ['kamenna_ostep', 1], suroviny: [['bambus', 2], ['kamen', 1], ['vlakno', 2]] });

// obsidian (sopecne ostrovy): silnejsie, ale krehke
recept({ id: 'obsidianova_sekera', kluc: 'obsidian', stanica: 'kamenna_dielna', skupina: N, vysledok: ['obsidianova_sekera', 1], suroviny: [['palica', 1], ['obsidian', 3], ['vlakno', 2]] });
recept({ id: 'obsidianovy_krompac', kluc: 'obsidian', stanica: 'kamenna_dielna', skupina: N, vysledok: ['obsidianovy_krompac', 1], suroviny: [['palica', 1], ['obsidian', 4], ['vlakno', 2]] });
recept({ id: 'obsidianovy_noz', kluc: 'obsidian', stanica: 'kamenna_dielna', skupina: N, vysledok: ['obsidianovy_noz', 1], suroviny: [['palica', 1], ['obsidian', 2], ['vlakno', 1]] });
recept({ id: 'obsidianovy_mec', objav: true, kluc: 'obsidian', stanica: 'kamenna_dielna', skupina: N, vysledok: ['obsidianovy_mec', 1], suroviny: [['drevo', 1], ['obsidian', 5], ['vlakno', 3]] });

// tkacsky stav: lano z vlakna (pouziva sa na brnenie)
recept({ id: 'lano', kluc: 'bambus', stanica: 'tkacsky_stav', skupina: 'Tábor', vysledok: ['lano', 1], suroviny: [['vlakno', 6]] });

// strelne zbrane a strelivo (obsah/strelne.js): prak hned, luk po prvom bambuse, sipy po prvom pierku
recept({ id: 'prak', skupina: N, vysledok: ['prak', 1], suroviny: [['palica', 2], ['vlakno', 3], ['list', 1]] });
recept({ id: 'luk', kluc: 'bambus', skupina: N, vysledok: ['luk', 1], suroviny: [['bambus', 3], ['vlakno', 4]] });
recept({ id: 'sip_kamenny', kluc: 'pierko', skupina: N, vysledok: ['sip_kamenny', 4], suroviny: [['palica', 1], ['kamen', 1], ['pierko', 1]] });
recept({ id: 'sip_obsidianovy', kluc: 'obsidian', skupina: N, vysledok: ['sip_obsidianovy', 4], suroviny: [['palica', 1], ['obsidian', 1], ['pierko', 1]] });
// fukacka (bambus + vlakno), sipky z bambusu a pierka; jed zo zabky odomkne jedovu aj uspavaciu sipku (jed + kvet)
recept({ id: 'fukacka', kluc: 'bambus', skupina: N, vysledok: ['fukacka', 1], suroviny: [['bambus', 2], ['vlakno', 2]] });
// prachove zbrane (pistol, musketa) ukradnes pirátom; strelivo si vyrobis: guľky odlej vo výhni zo železa, prach z dreveného uhlia a síry
recept({ id: 'drevene_uhlie', stanica: 'vyhen', skupina: N, vysledok: ['drevene_uhlie', 2], suroviny: [['drevo', 3]] });
recept({ id: 'pusny_prach', kluc: 'sira', stanica: 'ponk', skupina: N, vysledok: ['pusny_prach', 4], suroviny: [['drevene_uhlie', 2], ['sira', 1]] });
recept({ id: 'gulka_z_vrakov', kluc: 'zelezo_z_vrakov', stanica: 'vyhen', skupina: N, vysledok: ['gulka', 8], suroviny: [['zelezo_z_vrakov', 1]] });
recept({ id: 'gulka_z_hrudy', kluc: 'zelezna_hruda', stanica: 'vyhen', skupina: N, vysledok: ['gulka', 14], suroviny: [['zelezna_hruda', 1]] });
recept({ id: 'sipka', kluc: 'bambus', skupina: N, vysledok: ['sipka', 6], suroviny: [['bambus', 1], ['pierko', 1]] });
recept({ id: 'sipka_jed', kluc: 'jed', skupina: N, vysledok: ['sipka_jed', 4], suroviny: [['sipka', 4], ['jed', 1]] });
recept({ id: 'sipka_spanok', kluc: 'jed', skupina: N, vysledok: ['sipka_spanok', 4], suroviny: [['sipka', 4], ['jed', 1], ['kvet', 1]] });
recept({ id: 'sip_ohnivy', kluc: 'sira', skupina: N, vysledok: ['sip_ohnivy', 4], suroviny: [['sip_kamenny', 4], ['sira', 1], ['zivica', 1]] });

// svetlo do tmy: lacne od zaciatku
recept({ id: 'fakla', skupina: N, vysledok: ['fakla', 1], suroviny: [['palica', 1], ['vlakno', 2]] });

// tabor: taborak (polozi sa klavesou F)
recept({ id: 'taborak', skupina: 'Tábor', vysledok: ['taborak', 1], suroviny: [['kamen', 5], ['drevo', 2], ['palica', 2]] });
recept({ id: 'hrniec', kluc: 'hlina', stanica: 'hrnciarsky_kruh', skupina: 'Tábor', vysledok: ['hrniec', 1], suroviny: [['hlina', 4], ['palica', 1]] });

// stavba: zakladne diely sa stavaju z menu B na mriezku 2 m (stavba.js), nevyrabaju sa do batohu
recept({ id: 'podlaha', kluc: 'drevo', stavba: 'podlaha', skupina: 'Stavba', meno: 'Podlaha', ikona: ik('packed-planks', '#b88a56'), popis: 'Drevená plošina 2×2 m na nohách.', suroviny: [['drevo', 3], ['palica', 4], ['vlakno', 2]] });
recept({ id: 'stena', kluc: 'drevo', stavba: 'stena', skupina: 'Stavba', meno: 'Stena', ikona: ik('wood-pile', '#a87340'), popis: 'Zrubová stena 2×2 m. Prichytí sa na hranu podlahy.', suroviny: [['drevo', 4], ['vlakno', 2]] });
recept({ id: 'strecha', kluc: 'list', stavba: 'strecha', skupina: 'Stavba', meno: 'Strecha', ikona: ik('hut', '#d6b86a'), popis: 'Šikmá strecha z listov na vrch stien. Dá sa na nej stáť.', suroviny: [['list', 6], ['palica', 3], ['vlakno', 2]] });

// lodenica: polozi sa klavesou F pri brehu; v nej sa stavaju a vylepsuju lode. Bez `kluc`: hrac ju vidi od zaciatku, aby vedel, naco je bambus.
recept({ id: 'lodenica', skupina: 'Tábor', vysledok: ['lodenica', 1], suroviny: [['drevo', 20], ['bambus', 8], ['vlakno', 12], ['list', 10], ['kamen', 6]] });

// trofeje bossov: recepty sa zobrazia, az ked hrac niekedy mal trofej (pamata si to v localStorage)
const MA_TROFEJ = () => { try { if (pocet('krabi_pancier') + pocet('obrie_klepeto') > 0) localStorage.setItem('hra_trofej', '1'); return localStorage.getItem('hra_trofej') === '1'; } catch (e) { return true; } };
recept({ id: 'klepetovy_kyj', stanica: 'ponk', skupina: N, vysledok: ['klepetovy_kyj', 1], podmienka: MA_TROFEJ, suroviny: [['obrie_klepeto', 1], ['krabi_pancier', 2], ['drevo', 1], ['vlakno', 1]] });
// trofeje strazcov 2-5: recept sa ukaze, ked hrac niekedy mal danu trofej
const malTrofej = id => () => { try { if (pocet(id) > 0) localStorage.setItem('hra_trofej_' + id, '1'); return localStorage.getItem('hra_trofej_' + id) === '1'; } catch (e) { return true; } };
recept({ id: 'zeravy_mec', stanica: 'vyhen', skupina: N, vysledok: ['zeravy_mec', 1], podmienka: malTrofej('zerave_jadro'), suroviny: [['zerave_jadro', 1], ['lavova_supina', 2], ['obsidian', 3], ['drevo', 1]] });
recept({ id: 'krokodilia_harpuna', stanica: 'ponk', skupina: N, vysledok: ['krokodilia_harpuna', 1], podmienka: malTrofej('krokodili_zub'), suroviny: [['krokodili_zub', 3], ['krokodilia_koza', 1], ['drevo', 2], ['vlakno', 2]] });
recept({ id: 'trojzubec', stanica: 'ponk', skupina: N, vysledok: ['trojzubec', 1], podmienka: malTrofej('krakenove_chapadlo'), suroviny: [['krakenove_chapadlo', 1], ['atrament', 2], ['perla', 3], ['drevo', 2]] });
recept({ id: 'runove_kladivo', stanica: 'kamenna_dielna', skupina: N, vysledok: ['runove_kladivo', 1], podmienka: malTrofej('kamenne_jadro'), suroviny: [['kamenne_jadro', 1], ['kamen', 10], ['zivica', 2], ['drevo', 2]] });
// vystroj z trofeji strazcov 2-5 (src/vystroj.js)
recept({ id: 'ohnivzdorny_plast', stanica: 'zbrojnica', skupina: 'Výstroj', vysledok: ['ohnivzdorny_plast', 1], podmienka: malTrofej('lavova_supina'), suroviny: [['lavova_supina', 1], ['jasterie_supiny', 4], ['vlakno', 3]] });
recept({ id: 'kozene_cizmy', stanica: 'zbrojnica', skupina: 'Výstroj', vysledok: ['kozene_cizmy', 1], podmienka: malTrofej('krokodilia_koza'), suroviny: [['krokodilia_koza', 1], ['vlakno', 2]] });
recept({ id: 'amulet_hlbin', stanica: 'ponk', skupina: 'Výstroj', vysledok: ['amulet_hlbin', 1], podmienka: malTrofej('atrament'), suroviny: [['atrament', 1], ['perla', 1], ['vlakno', 1]] });
recept({ id: 'kompas_hmly', stanica: 'ponk', skupina: 'Výstroj', vysledok: ['kompas_hmly', 1], podmienka: malTrofej('kamenne_jadro'), suroviny: [['kamenne_jadro', 1], ['kamen', 3], ['zivica', 1]] });

// zelezo nema recepty na podlozke: tavi, odlieva a kuje sa len v Dielni predkov na Ohnivej hore (src/dielna.js, obsah/dielna.js)
// lanova harpuna (src/harpuna.js, obsah/harpuna_obsah.js): zelezo sa spracuje na stole zbrojara
recept({ id: 'lanova_harpuna', stanica: 'zbrojnica', skupina: N, vysledok: ['lanova_harpuna', 1], suroviny: [['zelezna_hruda', 2], ['palica', 1], ['lano', 2], ['vlakno', 2]] });

// ---- Obchod: zlato z pirátskej osady sa dá meniť (mince idú aj k NPC obchodníkom v npc.js) ----
const O = 'Obchod';
recept({ id: 'dublona_rozmen', skupina: O, vysledok: ['zlata_minca', 5], suroviny: [['dublona', 1]] });
recept({ id: 'dublona_zloz', skupina: O, vysledok: ['dublona', 1], suroviny: [['zlata_minca', 5]] });
recept({ id: 'prsten_rozmen', skupina: O, vysledok: ['zlata_minca', 3], suroviny: [['zlaty_prsten', 1]] });
recept({ id: 'retaz_rozmen', skupina: O, vysledok: ['zlata_minca', 6], suroviny: [['zlaty_retaz', 1]] });
recept({ id: 'pohar_rozmen', skupina: O, vysledok: ['zlata_minca', 4], suroviny: [['strieborny_pohar', 1]] });
recept({ id: 'rubin_rozmen', skupina: O, vysledok: ['zlata_minca', 10], suroviny: [['drahokam', 1]] });
