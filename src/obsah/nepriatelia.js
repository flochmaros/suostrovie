// Obsah: nepriatelia. Logiku (stavy, pohyb, boj) ma src/nepriatelia.js, tu su len cisla a loot.
// stavy: tula -> honi -> napriah (telegraf) -> utok -> oddych -> honi ... ; pri nizkom zdravi utek.
//   zdravie   - zivoty;            rychlost - [tulanie, chodza, beh] (m/s)
//   zbadaj    - dosah zbadania hraca (m);   utok - dosah utoku (m)
//   napriah   - cas napriahnutia v s (viditelny telegraf, da sa uhnut);  oddych - pauza po utoku
//   dmg       - poskodenie hraca;  knock - sila odhodenia hraca;  utek - pod tolko % zdravia uteka (0 = neuteka)
//   pasmo     - najnizsie pasmo;  noc - len v noci;  biom - len na ostrove daneho biomu (null = plaz kdekolvek)
//   max       - strop poctu naraz;  bar/vyska - velkost a vyska HP pruhu
//   loot      - [[predmet, min, max, sanca 0..1]]
//   boss: true - strazca majaka: nespawnuje sa sam (pri majaku ho vyvola src/majak.js), velky HP pruh dole na obrazovke;
//     scale - nasobok modelu, polomer - polomer tela (dosah uderu hraca), dupot - druhy utok {dosah, napriah, dmg, knock} (kruh okolo seba),
//     fazaHp - pri tomto podiele zivotov zbesnie (rychlejsi, kratsi napriah)
//     vrh    - strela na hraca {dosah, min, napriah, sanca (za s), dmg, r (polomer dopadu), pocet, pocet2 (v 2. faze), druh 'lava'|'kamen'|'chapadlo'}
//              miesto dopadu je vopred oznacene kruhom na zemi - treba z neho odbehnut
//     vypad  - rychly vypad rovno na hraca {dosah, napriah, cas, rychlost, dmg, knock, sanca}
//     predok - m od stredu k tlame/pastiam (utok sa meria odtial; dlhi bossovia)
//   utek plati aj po strele; kluckuje - po strele sa k hracovi blizi kluckovanim (tazsi ciel)
//     slabe  - slabe miesto bossa, trafi ho LEN projektil (udriNepriatela s o.strela, vid src/nepriatelia.js):
//              { meno, tvar 'krystal'|'gula', r (polomer v m), farba, nasobok (poskodenia), omraci (s), spredu (netrafi sa
//                zozadu), lenPri (zranitelne a viditelne len pocas tychto utokov), body: [{ uzol (meno dielu modelu),
//                poz (v nom), zaloha (poloha v celom modeli, ked diel chyba) }] }
//     staticky - nehybe sa (kraken);  voda - sedi na hladine;  farba - farba castic;  ohnivzdorny - nehori (zeravy mec)
import * as THREE from 'three';
import { predmet } from './predmety.js';
import { ik } from '../ikony.js';
import { modelyNaZem } from '../modely_trofeji.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// korist na zemi ma mat citatelny tvar (nie gulka): srdce a klepeto
function geoSrdce() {
  const t = new THREE.Shape(); t.moveTo(0, -0.2); t.bezierCurveTo(-0.34, 0.02, -0.2, 0.27, 0, 0.12); t.bezierCurveTo(0.2, 0.27, 0.34, 0.02, 0, -0.2);
  return new THREE.ExtrudeGeometry(t, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 8 }).translate(0, 0.3, -0.035);
}
function geoKlepeto() {
  const prst = (sy, hrub) => { const v = [], b = [[0, 0], [0.16, 0.13], [0.33, 0.13], [0.46, 0.02]];      // oblukovy prst z klesajucich gul
    for (let i = 0; i <= 8; i++) { const k = i / 8 * 3, j = Math.min(2, Math.floor(k)), f = k - j, x = b[j][0] + (b[j + 1][0] - b[j][0]) * f, y = b[j][1] + (b[j + 1][1] - b[j][1]) * f; v.push(new THREE.SphereGeometry(hrub * (1 - i / 8 * 0.8), 8, 6).scale(1.4, 1, 0.8).translate(x + 0.08, 0, y * sy)); }
    return v; };
  return mergeGeometries([new THREE.SphereGeometry(0.17, 12, 8).scale(1.25, 0.8, 1).translate(-0.08, 0, 0), new THREE.CylinderGeometry(0.05, 0.07, 0.2, 8).rotateZ(Math.PI / 2).translate(-0.34, 0, 0), ...prst(1, 0.1), ...prst(-1, 0.075)]).translate(0, 0.13, 0);
}

export const NEPRIATELIA = {
  nocny_krab: { meno: 'Nočný krab', zdravie: 3, rychlost: [0.6, 2.4, 3.4], zbadaj: 9, utok: 1.1, napriah: 0.5, oddych: 1.1,
    dmg: 6, knock: 7, utek: 0.5, pasmo: 1, noc: true, biom: null, max: 5, bar: [0.8, 0.12], vyska: 0.75,
    loot: [['krab', 1, 2, 1], ['musla', 1, 1, 0.3]] },
  lavovy_jaster: { meno: 'Lávový jašter', zdravie: 26, rychlost: [0.9, 2.6, 4.0], zbadaj: 14, utok: 2.0, napriah: 0.65, oddych: 1.3,
    dmg: 22, knock: 10, utek: 0.2, kluckuje: true, pasmo: 3, noc: false, biom: 'sopecny', max: 3, bar: [1.3, 0.16], vyska: 1.2,
    loot: [['jasterie_supiny', 2, 3, 1], ['sira', 1, 2, 0.5]] },
  obrovsky_krab: { meno: 'Obrovský krab', zdravie: 60, rychlost: [0.4, 1.4, 2.2], zbadaj: 24, utok: 3.6, napriah: 1.0, oddych: 1.7,
    dmg: 22, knock: 12, utek: 0, pasmo: 1, noc: false, biom: null, max: 1, bar: [3, 0.3], vyska: 2.6,
    boss: true, scale: 3.6, polomer: 1.2, dupot: { dosah: 6.5, napriah: 1.8, dmg: 28, knock: 16 }, fazaHp: 0.5,
    slabe: { meno: 'kĺb klepeta', tvar: 'gula', r: 0.3, farba: 0xffc850, nasobok: 2, omraci: 1.8, spredu: true,
      body: [{ uzol: 'lakt_L', poz: [0, 0.06, 0], zaloha: [0.32, 0.31, 0.36] }, { uzol: 'lakt_P', poz: [0, 0.06, 0], zaloha: [-0.32, 0.31, 0.36] }] },
    loot: [['srdce_strazcu_1', 1, 1, 1], ['nacrt', 1, 1, 1], ['krabi_pancier', 2, 2, 1], ['obrie_klepeto', 1, 1, 1], ['krab', 3, 4, 1], ['musla', 2, 3, 1]] },
  // ===== strazcovia majakov 2-5: velki a tazki (hrac ma 100 zivotov, ich uder berie tretinu) =====
  lavovy_obr: { meno: 'Pradávny lávový jašter', zdravie: 230, rychlost: [0.5, 2.0, 3.6], zbadaj: 32, utok: 3.5, predok: 4.5, napriah: 0.9, oddych: 1.3,
    dmg: 34, knock: 14, utek: 0, pasmo: 3, noc: false, biom: null, max: 1, bar: [3, 0.3], vyska: 4.5,
    boss: true, scale: 4.2, polomer: 2.4, farba: 0xff6a20, ohnivzdorny: true, fazaHp: 0.5,
    dupot: { dosah: 8, napriah: 1.6, dmg: 38, knock: 18 },
    vrh: { dosah: 32, min: 7, napriah: 1.2, sanca: 0.35, dmg: 30, r: 2.8, pocet: 1, pocet2: 3, druh: 'lava' },
    slabe: { meno: 'žeravé kryštály na chrbte', tvar: 'krystal', r: 0.62, farba: 0xfff4b0, nasobok: 2, omraci: 1.8,
      body: [{ uzol: 'trup', poz: [0.17, 0.56, -0.32], zaloha: [0.17, 1.18, -0.32] }, { uzol: 'trup', poz: [-0.15, 0.63, 0.04], zaloha: [-0.15, 1.25, 0.04] }, { uzol: 'trup', poz: [0.13, 0.61, 0.4], zaloha: [0.13, 1.23, 0.4] }] },
    loot: [['srdce_strazcu_3', 1, 1, 1], ['nacrt', 1, 1, 1], ['lavova_supina', 3, 3, 1], ['zerave_jadro', 1, 1, 1], ['obsidian', 3, 5, 1], ['sira', 2, 3, 1]] },
  obrovsky_krokodil: { meno: 'Prastarý krokodíl', zdravie: 170, rychlost: [0.4, 1.8, 3.0], zbadaj: 32, utok: 3.5, predok: 7, napriah: 0.8, oddych: 1.5,
    dmg: 28, knock: 14, utek: 0, pasmo: 2, noc: false, biom: null, max: 1, bar: [3, 0.3], vyska: 3,
    boss: true, scale: 4, polomer: 2.4, farba: 0x9ab060, fazaHp: 0.5,
    dupot: { dosah: 9, napriah: 1.4, dmg: 24, knock: 18 },
    vypad: { dosah: 24, napriah: 1.1, cas: 0.8, rychlost: 19, dmg: 32, knock: 20, sanca: 0.4 },
    slabe: { meno: 'oko (len keď otvorí papuľu)', tvar: 'gula', r: 0.34, farba: 0xfff040, nasobok: 2, omraci: 1.8, spredu: true, lenPri: ['klepeto', 'vypad'],
      body: [{ uzol: 'horna', poz: [0.215, 0.19, 0.18], zaloha: [0.17, 0.69, 1.06] }, { uzol: 'horna', poz: [-0.215, 0.19, 0.18], zaloha: [-0.17, 0.69, 1.06] }] },
    loot: [['srdce_strazcu_2', 1, 1, 1], ['nacrt', 1, 1, 1], ['krokodili_zub', 4, 4, 1], ['krokodilia_koza', 2, 2, 1]] },
  kraken: { meno: 'Kraken', zdravie: 850, rychlost: [0, 0, 0], zbadaj: 42, utok: 9, napriah: 1.0, oddych: 1.2,
    dmg: 32, knock: 16, utek: 0, pasmo: 4, noc: false, biom: null, max: 1, bar: [3, 0.3], vyska: 6,
    boss: true, scale: 3, polomer: 3.6, farba: 0xb070a0, staticky: true, voda: true, fazaHp: 0.5,
    dupot: { dosah: 11, napriah: 1.5, dmg: 30, knock: 22 },
    vrh: { dosah: 42, min: 0, napriah: 1.0, sanca: 0.6, dmg: 28, r: 2.4, pocet: 2, pocet2: 5, druh: 'chapadlo' },
    slabe: { meno: 'oko', tvar: 'gula', r: 0.55, farba: 0x80ff60, nasobok: 2, omraci: 1.6, spredu: true, lenPri: ['vrh', 'dupot', 'trosky', 'atrament', 'vir', 'final'],   // oko svieti pred utokom (suboj z lode, kraken_suboj.js; cisla v obsah/kraken_suboj.js)
      body: [{ uzol: 'trup', poz: [0.6, 0.2, 0.82], zaloha: [0.66, 1.05, 0.84] }, { uzol: 'trup', poz: [-0.6, 0.2, 0.82], zaloha: [-0.66, 1.05, 0.84] }] },
    loot: [['srdce_strazcu_4', 1, 1, 1], ['nacrt', 1, 1, 1], ['atrament', 3, 3, 1], ['krakenove_chapadlo', 1, 1, 1], ['perla', 2, 4, 1]] },
  kamenny_golem: { meno: 'Kamenný golem', zdravie: 330, rychlost: [0.3, 1.3, 2.3], zbadaj: 36, utok: 4, predok: 2.5, napriah: 1.2, oddych: 1.5,
    dmg: 40, knock: 18, utek: 0, pasmo: 5, noc: false, biom: null, max: 1, bar: [3, 0.3], vyska: 9,
    boss: true, scale: 4.6, polomer: 2.2, farba: 0x9ad8e8, ohnivzdorny: true, fazaHp: 0.5,
    dupot: { dosah: 10, napriah: 1.8, dmg: 36, knock: 22 },
    vrh: { dosah: 38, min: 8, napriah: 1.4, sanca: 0.4, dmg: 34, r: 3.2, pocet: 1, pocet2: 3, druh: 'kamen' },
    slabe: { meno: 'runa na čele', tvar: 'krystal', r: 0.45, farba: 0xff50e0, nasobok: 2, omraci: 1.8, spredu: true,
      body: [{ uzol: 'hlava', poz: [0, 0.3, 0.31], zaloha: [0, 2.23, 0.39] }] },
    loot: [['srdce_strazcu_5', 1, 1, 1], ['nacrt', 1, 1, 1], ['kamenne_jadro', 2, 2, 1], ['kamen', 8, 10, 1]] },
};

const SUPINY = new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.5, metalness: 0.3, emissive: 0xff5a10, emissiveIntensity: 0.6 });
predmet('jasterie_supiny', { meno: 'Jašterie šupiny', ikona: ik('spiral-shell', '#e0772f'), popis: 'Tvrdé šupiny lávového jaštera, ešte teplé. Hodia sa na pancier.',
  model: [new THREE.ConeGeometry(0.1, 0.22, 4).rotateZ(0.4).translate(0, 0.1, 0), SUPINY] });

predmet('srdce_strazcu_1', { meno: 'Srdce strážcu', kopa: 1, ikona: ik('hearts', '#e8473c'), popis: 'Ešte teplé srdce Obrovského kraba. Patrí do lampy majáka domovských ostrovov.',
  model: [geoSrdce(), new THREE.MeshStandardMaterial({ color: 0xc02a2a, roughness: 0.4, emissive: 0xff2010, emissiveIntensity: 0.9 })] });

// ---- trofeje Obrovského kraba (z nich sa vyrába Klepetový kyj a Krabie brnenie, obsah/recepty.js + obsah/vystroj.js) ----
const KRABI = new THREE.MeshStandardMaterial({ color: 0xc8422c, roughness: 0.55, metalness: 0.1 });
predmet('krabi_pancier', { meno: 'Krabí pancier', ikona: ik('spiral-shell', '#d0452f'), popis: 'Tvrdý červený pancier strážcu. Trofej – hodí sa na výnimočnú výbavu.',
  model: [new THREE.SphereGeometry(0.18, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1.2).translate(0, 0.04, 0), KRABI] });
predmet('obrie_klepeto', { meno: 'Obrie klepeto', kopa: 5, ikona: ik('crab', '#d0452f'), popis: 'Odrezané klepeto Obrovského kraba. Trofej – ťažké ako kladivo.',
  model: [geoKlepeto(), KRABI] });
// ---- srdcia strazcov 2-5 (patria do lampy majaka v danom pasme) ----
const srdce = (n, meno, hex, kde) => predmet(`srdce_strazcu_${n}`, { meno: 'Srdce strážcu', kopa: 1, ikona: ik('hearts', '#' + hex.toString(16).padStart(6, '0')), popis: `Srdce, ktoré vypadlo z ${meno}. Patrí do lampy majáka ${kde}.`,
  model: [geoSrdce(), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4, emissive: hex, emissiveIntensity: 0.9 })] });
srdce(2, 'Prastarého krokodíla', 0x7ac040, 'v močiaroch');
srdce(3, 'Pradávneho lávového jaštera', 0xff7020, 'Sopečných ostrovov');
srdce(4, 'Krakena', 0xb050e0, 'na Búrkových útesoch');
srdce(5, 'Kamenného golema', 0x40d8ff, 'v Hmlistých ostrovoch');

// ---- trofeje strazcov 2-5 (zbrane z nich: obsah/nastroje.js + recepty.js) ----
const trofej = (id, meno, hex, popis, geo, o = {}) => predmet(id, { meno, kopa: 10, ikona: ik('spiral-shell', '#' + hex.toString(16).padStart(6, '0')), popis: popis + ' Trofej strážcu.',
  model: [geo, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5, ...o })] });
trofej('lavova_supina', 'Lávová šupina', 0x3a1a12, 'Šupina veľká ako dlaň, zvnútra stále žeravá.', new THREE.ConeGeometry(0.14, 0.26, 4).rotateZ(0.4).translate(0, 0.12, 0), { emissive: 0xff5010, emissiveIntensity: 0.8 });
trofej('zerave_jadro', 'Žeravé jadro', 0xff5a10, 'Kus magmy, ktorý nevychladne.', new THREE.IcosahedronGeometry(0.15, 0).translate(0, 0.15, 0), { emissive: 0xff5a10, emissiveIntensity: 2 });
trofej('krokodili_zub', 'Krokodílí zub', 0xf3ecd6, 'Zub dlhý ako nôž.', new THREE.ConeGeometry(0.05, 0.3, 6).translate(0, 0.15, 0));
trofej('krokodilia_koza', 'Krokodília koža', 0x4a5a30, 'Hrubá pancierová koža.', new THREE.BoxGeometry(0.4, 0.04, 0.3).translate(0, 0.02, 0), { roughness: 0.9 });
trofej('atrament', 'Atrament krakena', 0x1a1030, 'Fľaštička čierneho atramentu z hlbín.', new THREE.CylinderGeometry(0.06, 0.08, 0.2, 8).translate(0, 0.1, 0), { roughness: 0.2 });
trofej('krakenove_chapadlo', 'Chápadlo krakena', 0x6a2a4a, 'Odseknuté chápadlo, ešte sa mykne.', new THREE.CylinderGeometry(0.04, 0.1, 0.6, 8).rotateZ(1.4).translate(0, 0.08, 0));
trofej('kamenne_jadro', 'Kamenné jadro', 0x40e8ff, 'Runový kameň, ktorý golemovi dával život.', new THREE.DodecahedronGeometry(0.16, 0).translate(0, 0.16, 0), { emissive: 0x40e8ff, emissiveIntensity: 1.5 });

// ---- vystroj z trofeji strazcov 2-5 (nasadenie pravym klikom na liste, logika src/vystroj.js) ----
// modely na zem / ikony: zlepene geometrie zo src/modely_trofeji.js (nasadene modely + animacie tiez tam)
const vyst = (id, meno, ikona, popis) => predmet(id, { meno, kopa: 1, ikona, popis, model: modelyNaZem[id] });
vyst('ohnivzdorny_plast', 'Ohnivzdorný plášť', ik('spiral-shell', '#c8501e'), 'Plášť zo šupín lávového jaštera. Nasadený (pravý klik na lište) ťa ochráni pred lávovými kalužami.');
vyst('kozene_cizmy', 'Kožené čižmy', ik('spiral-shell', '#6a7a3a'), 'Čižmy z krokodílej kože. Nasadené (pravý klik na lište) – o 25 % rýchlejší pohyb v močiari.');
vyst('amulet_hlbin', 'Amulet hlbín', ik('glass-ball', '#a060e0'), 'Perla v atramente krakena. Nasadený (pravý klik na lište) – vydržíš pod vodou dvakrát dlhšie.');
vyst('kompas_hmly', 'Kompas hmly', ik('glass-ball', '#40d8ff'), 'Úlomok kamenného jadra sa vždy otočí k nezapálenému majáku. Stačí ho mať v batohu.');
