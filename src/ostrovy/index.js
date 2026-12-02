// Rucne navrhnute ostrovy (pasma 1-4). Navrh a pribeh: SUOSTROVIE.md. Ramec (teren, vegetacia, predmety): svet.js + vegetacia.js.
// Tu je len POLOHA kazdeho ostrova (stred vo svete) - tvar a obsah su v samostatnom subore src/ostrovy/<id>.js.
//
// ===== API suboru ostrova (export default { ... }) =====
// Vsetky suradnice v suboroch su LOKALNE: (0, 0) = stred ostrova, +x = vychod, +z = juh (sever = -z). Vyska 0 = hladina mora.
//   meno        'Šumivý háj'                 nazov (HUD pri priplavani, mapa)
//   podnadpis   'Bambusový háj'               kratky popis pod nazvom
//   biom        'bambusovy'                   zakladne farby terenu (TEREN v svet.js) a spravanie (napr. 'sopecny' = lavove jastery)
//   R           115                           priblizny polomer brehu (m) - HUD, mapa, hladanie plaze
//   ext         240                           polovica stvorca terenu (m); vsetko (aj svah pod vodou) musi byt vnutri. Vzdy ext >= R * 1.6
//   H           20                            priblizna max. vyska (m) - farby travy podla vysky
//   seed        123                           cislo pre sum
//   vyska(x, z, P)                            VYSKA TERENU v bode (m). Musi byt rychla (vola sa ~100 000x). Pri okraji stvorca
//                                             nech je hlboko (< -10); ramec plynulo prejde do morskeho dna na poslednych 18 % ext.
//   farby?      { tr: [0xnizka, 0xvysoka], piesok, dno, skala, hl, hlPrah, plaz, tmavy }   prepisu farby biomu (vsetko nepovinne)
//   farba?(x, z, h, f, P)                     uprava farby bodu terenu: f.trava a f.piesok su {r,g,b} (0..1), menit na mieste
//   vegetacia   { zony: { meno: { druh: hustota, ... } }, zona(x, z, h, P) -> meno zony | null }
//               hustota = pokusov na 100 m2 (palma 0.9 = hustý palmový háj, trava 20 = lúka). Druhy:
//               stromy: palma, strom, mango, akacia, mangrova, bambus, gumovnik
//               kriky/byliny: banan, bobule, ker, ibistek, ananas, aloe, taro, trstina, papradie, huba, kvet
//               ozdoby: monstera, hibiskus, spiral, svetlonos;  trava (zber vlakna), kamienky (drobne kamene, ozdoba)
//               suroviny: balvan (kamen), obsidian, hlina (hlinena jama), sira (sirny vyver)
//               Kazdy druh ma vlastne podmienky (vyska nad morom, sklon) v PRAVIDLA vo vegetacia.js.
//   bujny?      true = vegetacia 2.5x hustejsia
//   predmety?   { nahodne: ['palica', 'kamen'], pocet: 60, pevne: [['musla', x, z], ...] }  veci lezace na zemi (zdvihnu sa na E)
//   pamiatky?(P) -> { objekty: [THREE.Object3D...], kolizie: [[x, z, polomer], ...] }   modely (ruiny, chatrc, vrak) v lokalnych
//               suradniciach; P.THREE je kniznica Three.js, P.vyska(x, z) je hotovy teren. Kolizie = kruhy, cez ktore sa neprejde.
//   majak?      [x, z]                         kde stoji majak (rovne miesto, vyska 2-4.5 m)
//   flase?      [[x, z], ...]                  flase so spravou (plaz, vyska 0.5-1.1 m); domov 2, ostatne 1 (poradie: majak.js FLASE_OSTROVY)
//   start?      { hrac: [x, z], kanoe: [x, z] } len startovaci ostrov
//   pamiatkyNahlad? [[x, z, polomer, 'popis'], ...]  len pre nahlad nastroje/ostrov.html (kde su pamiatky)
//
// P = pomocne funkcie z pomoc.js: noise, fbm, ridge, smooth, clamp, lerp, hmax, hmin, dist, distUsecka, rng, profil, zem, elipsa
//   teleport?   [x, z]                         kam skoci hra.naOstrov(id)
//   (kolizie mozu mat 4. prvok { lenLode: true } = brani len lodiam, { yMax } = len ked je hrac nizsie)
//   strazcaBod? [x, z]                         kde sa vynori strazca majaka (vo vode); inak najblizsia voda pri majaku
//     (+ v pamiatky: THREE, vyska, mat(farba, {..}) -> MeshStandardMaterial)
import domov from './domov.js';
import strazna_skala from './strazna_skala.js';
import sumivy_haj from './sumivy_haj.js';
import hlinisko from './hlinisko.js';
import zahrada from './zahrada.js';
import perlovy_atol from './perlovy_atol.js';
import ohniva_hora from './ohniva_hora.js';
import sirne_pramene from './sirne_pramene.js';
import krokodili_mociar from './krokodili_mociar.js';
import dzungla_predkov from './dzungla_predkov.js';
import ticha_zatoka, { STRED as ZATOKA } from './ticha_zatoka.js';
import pristav_stroskotancov from './pristav_stroskotancov.js';
import cierny_zub from './cierny_zub.js';
import krakenov_kotol from './krakenov_kotol.js';
import zubate_utesy from './zubate_utesy.js';
import cintorin_lodi from './cintorin_lodi.js';
import perlova_laguna from './perlova_laguna.js';
import strazna_veza from './strazna_veza.js';
import paseracka_jaskyna from './paseracka_jaskyna.js';
// pasmo 4 juh - Zatopene ruiny
import p4j_schody from './p4j_schody.js';
import p4j_kolonady from './p4j_kolonady.js';
import p4j_nahara from './p4j_nahara.js';
import p4j_strazcovia from './p4j_strazcovia.js';
import p4j_svatyna from './p4j_svatyna.js';

// pasmo 4 sever (Vtacie utesy)
import p4s_kamenny_les from './p4s_kamenny_les.js';
import p4s_vtacia_brana from './p4s_vtacia_brana.js';
import p4s_hniezdna_stena from './p4s_hniezdna_stena.js';
import p4s_biela_skala from './p4s_biela_skala.js';
import p4s_veterna_plan from './p4s_veterna_plan.js';
// pasmo 4 zapad
import p4z_osada from './p4z_osada.js';
import p4z_planiny from './p4z_planiny.js';
import p4z_tabor from './p4z_tabor.js';
import p4z_mola from './p4z_mola.js';
import p4z_vesla from './p4z_vesla.js';

// [id, modul, stred x, stred z] - stred startu je (260, 260); pasmo 1 do ~1050 m, pasmo 2 (mociare) 1200-2400 m, pasmo 3 (sopky) 2400-3800 m, pasmo 4 (utesy) 3800-5400 m od startu (+-12 % sum hranice)
export const OSTROVY = [
  ['domov', domov, 260, 260],
  ['sumivy_haj', sumivy_haj, 830, -180],
  ['zahrada', zahrada, -380, 720],
  ['hlinisko', hlinisko, 400, 1080],
  ['strazna_skala', strazna_skala, 1200, 470],
  ['perlovy_atol', perlovy_atol, -420, -400],
  ['ohniva_hora', ohniva_hora, 3050, -560],
  ['sirne_pramene', sirne_pramene, 3080, 330],
  ['krokodili_mociar', krokodili_mociar, -1480, 640],
  ['dzungla_predkov', dzungla_predkov, 560, -1500],
  ['ticha_zatoka', ticha_zatoka, ...ZATOKA],
  // pasmo 4 - Burkove utesy (3800-5400 m), schema v SUOSTROVIE.md; stvorce (stred +- ext) sa nesmu prekryvat
  ['pristav_stroskotancov', pristav_stroskotancov, 4440, 570],
  ['cierny_zub', cierny_zub, 5280, -780],
  ['krakenov_kotol', krakenov_kotol, 5450, 800],
  ['zubate_utesy', zubate_utesy, 4940, 0],
  ['cintorin_lodi', cintorin_lodi, 4440, 1260],
  ['perlova_laguna', perlova_laguna, 4300, -1150],
  ['strazna_veza', strazna_veza, 4560, -470],
  ['paseracka_jaskyna', paseracka_jaskyna, 5300, -1480],
  // pasmo 4 sever - Vtacie utesy (uhol od startu -145 az -35 stupnov)
  ['p4s_kamenny_les', p4s_kamenny_les, -2960, -3190],
  ['p4s_vtacia_brana', p4s_vtacia_brana, -1250, -3480],
  ['p4s_hniezdna_stena', p4s_hniezdna_stena, 190, -3960],
  ['p4s_biela_skala', p4s_biela_skala, 1720, -3750],
  ['p4s_veterna_plan', p4s_veterna_plan, 3400, -3350],
  // pasmo 4 juh - Zatopene ruiny (uhol 35-145 stupnov od startu)
  ['p4j_schody', p4j_schody, 3450, 3560],
  ['p4j_kolonady', p4j_kolonady, 2150, 4500],
  ['p4j_nahara', p4j_nahara, 420, 4700],
  ['p4j_strazcovia', p4j_strazcovia, -1180, 4220],
  ['p4j_svatyna', p4j_svatyna, -2600, 3430],
  // pasmo 4 zapad - Opustene osady (uhol 145..215 od startu)
  ['p4z_osada', p4z_osada, -4490, 180],
  ['p4z_planiny', p4z_planiny, -4380, 1680],
  ['p4z_tabor', p4z_tabor, -3800, 2550],
  ['p4z_mola', p4z_mola, -4160, -1010],
  ['p4z_vesla', p4z_vesla, -3880, -2080],
].map(([id, def, x, z]) => ({ id, def, x, z }));
// maximalne ext (m) pre kazdy ostrov - aby sa neprekryvali (subor ostrova musi mat ext <= tomuto)
export const MAX_EXT = { domov: 240, sumivy_haj: 250, zahrada: 310, hlinisko: 220, strazna_skala: 190, perlovy_atol: 290,
  ohniva_hora: 390, sirne_pramene: 250, krokodili_mociar: 420, dzungla_predkov: 400,
  ticha_zatoka: 300,
  pristav_stroskotancov: 300, cierny_zub: 520, krakenov_kotol: 540, zubate_utesy: 260,
  cintorin_lodi: 370, perlova_laguna: 330, strazna_veza: 170, paseracka_jaskyna: 175,
  // pasmo 4 sever
  p4s_kamenny_les: 380, p4s_vtacia_brana: 340, p4s_hniezdna_stena: 640, p4s_biela_skala: 320, p4s_veterna_plan: 400,
  // pasmo 4 juh
  p4j_schody: 340, p4j_kolonady: 335, p4j_nahara: 620, p4j_strazcovia: 360, p4j_svatyna: 330,
  // pasmo 4 zapad
  p4z_osada: 560, p4z_planiny: 400, p4z_tabor: 320, p4z_mola: 340, p4z_vesla: 310 };
