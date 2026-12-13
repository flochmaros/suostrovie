// Cisla pre pirátov, kapitána, delá na hradbách, hliadkové člny a námorníkov (logika: pirati.js, pirati_zmysly.js,
// pirati_more.js, npc.js). Body zón (u, v, y) su v súradniciach z ostrovy/pevnost_plan.js.
import { TY, OY, PRISTAV_Y } from '../ostrovy/pevnost_plan.js';

export const ZMYSLY = {
  dosahZrak: 30,          // m: kam dovidi cez den na stojaceho hraca
  kuzel: 0.42,            // cos polovicneho uhla zorneho pola (~65 st.)
  blizko: 2.6,            // m: toho, kto nezakrada, vyciti aj chrbtom
  tma: 0.22,              // v uplnej tme ostane tento podiel dosahu
  plizenie: 0.55,         // nasobok dosahu, ked sa hrac zakrada (C)
  more: 110,              // m: lod na mori cez den (v noci x tma)
  veza: 1.8,              // hliadka na vezi vidi o tolko dalej
  podozrenie: 0.35,       // od tejto hodnoty meradla ide pozriet
  rychlost: 1.5,          // ako rychlo sa meradlo plni pri hracovi (1/s, na blizko)
  zabudanie: 0.12,        // 1/s
  beh: 13,                // m: pocut beh
  chodza: 5,              // m: pocut chodzu (zakradanie = nic)
};

export const POPLACH = {
  krik: 22,               // m: krik zobudi / prida ostatnych
  oneskorenie: 1.1,       // s od zbadania po prvy krik (da sa stihnut uspat ho)
  zvon: 4.5,              // s: ak pirat prezije tak dlho v boji, rozozvoni zvon (cela pevnost)
  signal: 4,              // s: hliadka na vezi potom bezi zapalit kos
  upokojenie: 45,         // s bez hraca na ocich -> koniec poplachu
  posily: 5,              // pocet posil po signali z veze
};

export const PIRAT = {
  hp: 28, chodza: 1.4, beh: 4.3,
  sek: { dmg: 7, dosah: 2.0, pauza: [1.1, 2.0] },
  zbrane: { sabla: 1, dyka: 0.8, sekera: 1.25, palica: 0.9 },   // nasobok dmg
  pistol: { dmg: 11, dosah: 22, nabijanie: 4.2 },
  musketa: { dmg: 17, dosah: 40, nabijanie: 6.5 },
  presnost: [0.78, 0.12],  // sanca zasahu na blizko / na plny dostrel
  kryt: 0.28,             // sanca odrazit lahky uder
  uhyb: 0.15,             // sanca uskocit
  uspatie: 90,            // s spanku po uspavacej sipke
  omracenie: 120,         // s po uderi zozadu
  respawn: 1200,          // s hry, kym mrtveho nahradi novy (len ked si daleko)
  loot: [['zlata_minca', 1, 2, 0.45], ['delova_gula', 1, 3, 0.35], ['sipka', 2, 4, 0.2], ['lano', 1, 1, 0.12]],
};

export const KAPITAN = {
  meno: 'Kapitán Čierny zub', hp: 170, beh: 4.6,
  sek: 11, vystrel: 16, nabijanie: 7,
  posily: [0.66, 0.4],    // pri tychto podieloch zivotov zapiska na posily
  vzda: 0.18,             // pod tymto sa vzda: pusti kluc a utecie
  loot: [['zlata_minca', 6, 10, 1], ['perla', 1, 2, 1], ['delova_gula', 6, 10, 1]],
};

export const DELA = {
  hp: 50, pauza: [6.5, 9.5], rychlost: 48, dmg: 18, min: 22, max: 260,
  rozptyl: 0.035,         // chyba mierenia (m na meter vzdialenosti)
  oblok: 1.05,            // rad od osi dela
  obsluh: 4,              // kolko diel naraz obsadia pri poplachu
  pesi: 22,               // zranenie pesieho hraca pri dopade do 3.2 m
};

export const CLNY = {
  pocet: 3, hp: 60, rychlost: 7.5, otacanie: 0.75, drz: 34, dmg: 10, pauza: [6, 9], zbadaj: 140, voľne: 700,
  trasy: [[5280 - 330, -780 + 300], [5280 - 520, -780 - 40], [5280 - 160, -780 + 520]],   // stredy hliadkovych kruhov
  polomer: 60, respawn: 900, korist: [['delova_gula', 8], ['zlata_minca', 3], ['drevo', 5]],
};

// ---------- rozpis posadky: den / noc ----------
// druh: hliadka (meno trasy) | straz (index PEVNOST.straze) | delo (index PEVNOST.dela) | sedi / praca [u, v, y, du, dv] | spi (index postele)
const h = (meno, od = 0) => ({ co: 'hliadka', meno, od });
const s = i => ({ co: 'straz', i });
const d = i => ({ co: 'delo', i });
const sed = (u, v, du, dv, y = TY) => ({ co: 'sedi', u, v, y, du, dv });
const spi = i => ({ co: 'spi', i });
// zivot: pirat chodi medzi miestami cinnosti (typy z PEVNOST.miesta: ohen, kocky, krcma, sklad, oprava, molo_ryby, postel...)
const zv = (typy, rola = null) => ({ co: 'zivot', typy, rola });
export const POSADKA = [
  { zona: 'pevnost', den: h('ochodza', 0) }, { zona: 'pevnost', den: h('ochodza', 3), noc: spi(0) },
  { zona: 'pevnost', den: h('nadvorie', 0) }, { zona: 'pevnost', den: h('nadvorie', 3), noc: spi(1) },
  { zona: 'pevnost', den: h('vazenie') }, { zona: 'pevnost', den: h('zadny_dvor'), noc: spi(2) },
  { zona: 'pevnost', den: h('molo') }, { zona: 'pevnost', den: h('brana_dole') },
  { zona: 'pevnost', den: s(0) }, { zona: 'pevnost', den: s(1) }, { zona: 'pevnost', den: s(3), noc: spi(3) },
  { zona: 'pevnost', den: s(4) }, { zona: 'pevnost', den: s(5) }, { zona: 'pevnost', den: s(7), noc: sed(30, -20, 1, 0) },
  { zona: 'pevnost', den: s(8) }, { zona: 'pevnost', den: s(10), zbran: 'musketa' },
  { zona: 'pevnost', den: d(1), noc: spi(4) }, { zona: 'pevnost', den: d(2) },
  { zona: 'pevnost', den: zv(['krcma', 'kocky']), noc: spi(5) }, { zona: 'pevnost', den: zv(['kocky', 'krcma']), noc: spi(6) },
  { zona: 'pevnost', den: zv(['ohen', 'krcma']), noc: zv(['ohen']) },
  { zona: 'pevnost', den: zv(['oprava', 'sklad']), noc: spi(7), zbran: 'kladivo' },
  { zona: 'pevnost', den: spi(8) },
  { zona: 'veza', den: s(11), zbran: 'musketa', veza: true }, { zona: 'veza', den: s(12), veza: true },
  { zona: 'veza', den: s(13) }, { zona: 'veza', den: s(14) },
  { zona: 'jaskyna', den: s(15) },
  // dalsi, co len zijú (id 26+; v noci su hore len dvaja-traja)
  { zona: 'pevnost', den: zv(['molo_ryby']), noc: zv(['ohen', 'krcma']) },
  { zona: 'pevnost', den: zv(['sklad', 'oprava'], 'nosic'), noc: zv(['krcma']) },
  { zona: 'pevnost', den: zv(['ohen', 'kocky', 'krcma']), noc: zv(['krcma']) },
  { zona: 'pevnost', den: zv(['sklad', 'oprava'], 'nosic'), noc: zv(['ohen']) },
];
export const KAPITAN_POSTEL = { u: 3.4, v: -37.2, y: 18.55, du: 0, dv: 1 };
// kde sa objavia posily (kasarne, pristav)
export const POSILY_BODY = [[-34.7, -19, TY], [-32, -28, TY], [-18, 2, TY], [-2, 36, TY], [0, 100, PRISTAV_Y]];

// ---------- navigacne body (chodza bez blúdenia: schody, dvere, rohy) ----------
export const UZLY = {
  pevnost: [
    // nadvorie
    [-2, 36, TY], [18, 18, TY], [22, -14, TY], [-2, -20, TY], [-18, 2, TY], [-18, 26, TY], [0, 43, TY], [0, 22, TY], [0, 4, TY], [14, 4, TY],
    [-2, -6, TY], [-14, -12, TY], [-20, -20, TY], [-20, -42, TY], [-4, -38, TY], [0, -24, TY], [-7, -41.2, TY], [-11, -41.2, TY], [18, -22, TY],
    [31, -36, TY], [31, -25, TY], [31, -14, TY], [28, -2, TY], [33.8, -34.6, TY], [33.8, -28.6, TY], [33.8, -22.6, TY], [33.8, -16.6, TY],
    // kasarne (dvere vpredu a vzadu), krcma, sklad
    [-34.7, -19, TY], [-34.7, -28, TY], [-28, -28.5, TY], [-40.8, -28.5, TY], [-40.8, -37, TY], [-28, -18, TY], [-48, -18, TY],
    [-28, 8, TY], [-28, 20, TY], [-33, 17.5, TY], [-33, 24, TY], [22.5, 19, TY], [29, 19, TY],
    // schody na ochodzu (dole, hore)
    [-28, 44.5, TY], [-13.2, 44.5, 20], [-13.2, 47.5, 20], [28, 44.5, TY], [13.2, 44.5, 20], [13.2, 47.5, 20],
    [31.5, -44.5, TY], [16.5, -44.5, 20], [16.5, -48, 20], [-52.5, -6, TY], [-52.5, 9.5, 20], [-56, 9.5, 20], [52.5, 16, TY], [52.5, 0.5, 20], [56, 0.5, 20],
    // ochodza
    [-56, 47, 20], [-30, 47.4, 20], [-27, 47.4, 20], [27, 47.4, 20], [30, 47.4, 20], [56, 47, 20], [56, -48, 20], [-56, -48, 20], [0, 47.5, 20], [0, -48, 20], [-30, -48, 20],
    // kapitanova veza
    [15.2, -41, TY], [8, -43, TY], [15.2, -27.7, 18], [8, -27.7, 18], [8, -31.5, 18], [8, -37, 18],
    // brana, cesta, mola
    [0, 53, TY], [0, 74, 8.1], [0, 94, PRISTAV_Y], [0, 99, PRISTAV_Y], [0, 120, PRISTAV_Y], [0, 124, PRISTAV_Y], [0, 134, PRISTAV_Y], [-6, 139.5, PRISTAV_Y], [0, 139.5, PRISTAV_Y],
    [-3.5, 53, TY], [3.5, 53, TY], [-6.8, 39, TY],
  ],
  veza: [
    [-5, 4.5, 26], [4.45, 4.45, 29.4], [4.45, -4.45, 32.8], [-4.45, -4.45, 36], [-1.5, -4.4, 36], [-1.5, -2, 36], [1.5, -1.5, 36], [-1.5, 1.5, 36],
    [-8, 2, 26], [-6, 8, 26], [-40, 12, 12], [-66, 16, 0.9],
  ],
  jaskyna: [],
};

// ---------- namornici ----------
// ---------- taktika, strach, život, námorníci, útek k lodi ----------
export const TAKTIKA = { blizko: 2, blizkoVela: 3, velaPiratov: 6, kruh: 5.5, strelecMin: 6.5, strelecOdstup: 12, kryt: 14, bok: 0.9, krikPauza: 10 };
export const STRACH = { hp: 0.25, vzda: 0.5, rozpyl: 0.5, vratenie: 100, utekT: 30 };
export const ZIVOT = {
  cinnost: { ohen: [25, 50], kocky: [25, 55], krcma: [30, 60], sklad: [4, 8], oprava: [14, 26], molo_ryby: [40, 80], postel: [60, 120], stoj_straz: [30, 60], zachod: [6, 12] },
  rozhovor: 3.6,           // m: do akej vzdialenosti sa dvaja rozpravaju
};
export const NAMORNIK = {
  hp: 34, beh: 4.7, detekcia: 12, caka: 6, odstup: 3.2, zbrane: ['sabla', 'pistol', 'sabla', 'pistol'],
  sabla: { dmg: 6, dosah: 1.9, pauza: 1.4 }, pistol: { dmg: 10, dosah: 15, nabijanie: 4.5 },
};
export const SCENA = {
  lano: 1.8, kotva: 4.5, dosah: 2.3,       // s drzania E, m od bodu
  vlny: [[0.5, 2], [9, 2], [18, 3]],       // [s od prveho lana, pocet pirátov]
  odplavba: 14, rychlost: 2.2,             // s a m/s pomalej odplavby
};

export const NAMORNICI = [
  { meno: 'Bartoloméj', variant: 0 }, { meno: 'Janko Plachta', variant: 1 }, { meno: 'Starý Kormidelník', variant: 2 }, { meno: 'Malý Filip', variant: 1 },
];
export const PACENIE = 4;                 // s drzania E bez kluca
export const MIN_POSADKA = 2;             // tolko namornikov treba na ukradnutie lode
export const GULE_V_LODI = 60;

export const VETY = {
  zivot: {
    ohen: ['Ten králik je skoro hotový.', 'Pridaj drevo, nech sa to nepodpáli.', 'Kto ukradol soľ?'],
    kocky: ['Šestka! Platíš!', 'Tie kocky sú falošné!', 'Ešte jedno kolo.', 'Tentoraz vyhrám ja.'],
    krcma: ['Nalej, kamarát!', 'Znova ten istý rum…', 'Spievajme o kraken!', 'Za kapitána!'],
    sklad: ['Ťažký sud…', 'Kam s tým?', 'Položím ho tu.'],
    oprava: ['Treba zabiť ešte jeden klinec.', 'Táto loď sa rozpadá.', 'Podaj kladivo.'],
    molo_ryby: ['Nič neberie.', 'Mám jednu! … Nie, stará čižma.', 'Ryby dnes spia.'],
    odpoved: ['Hm.', 'Aj ja si myslím.', 'Haha, to si povedal!', 'Drž hubu a hraj.', 'Presne tak.'],
  },
  vzdal: ['Vzdávam sa! Nestrieľaj!', 'Mier! Mier!', 'Ruky hore! Nechaj ma žiť!'],
  utek: ['Idem preč!', 'Toto nie je moja vojna!', 'Zachráňte sa!'],
  rozpyl: ['Kapitán padol! Utekajte!', 'Je po nás!', 'K člnom!'],
  namorniciBoj: ['Za slobodu!', 'Dostanete to späť!', 'Drž sa!', 'Hajde na nich!'],
  namorniciZbroj: ['Konečne zbraň!', 'Šabľa! Teraz sa to otočí.', 'Poďme to dokončiť.'],
  namorniciZran: ['Aaach…', 'Padol som… pomôž mi!', 'Zdvihni ma…'],
  namorniciCaka: ['Dobre, počkám tu.', 'Strážim.'],
  namorniciZa: ['Idem za tebou!', 'Vedie ma, kapitán!'],
  scena: ['Rýchlo, odviaž laná!', 'Držíme mólo!', 'Ďalší idú! Braňte loď!'],
  klietka: ['Pomoc! Pusti nás!', 'Psst… sem!', 'Kapitán má kľúč!', 'Nenechaj nás tu…', 'Ten zámok je starý, vypáčiš ho.'],
  volny: ['Ďakujeme! Bežíme k lodi.', 'Konečne na slobode!', 'Stretneme sa na móle!'],
  caka: ['Nasadni na loď, ideme!', 'Sme pripravení.', 'Ponáhľaj sa, kapitán!'],
  ceka_dalsich: ['Sám som na takú loď málo. Pusti ešte niekoho.'],
  lod: ['Vytiahnuť plachty!', 'Delá nabité!', 'Smer Krakenov kotol?', 'Dobrý vietor.'],
  pirat_pokoj: ['Zasa len ryby na večeru…', 'Rum došiel. Kto ho vypil?', 'Kraken ma strašne desí.', 'Tá noc je nejaká tichá.', 'Kapitán má zlú náladu.', 'Dnes by som spal celý deň.'],
  podozrenie: ['Hm? Čo to bolo?', 'Je tam niekto?', 'Idem sa pozrieť…', 'Niečo som počul.'],
  poplach: ['VOTRELEC!', 'Poplach! K zbraniam!', 'Tam je! Chyťte ho!', 'Zvoňte na poplach!'],
  hlada: ['Kam sa podel?', 'Hľadajte ho!', 'Nemohol ďaleko.'],
  nasiel: ['Hej! Zobuď sa!', 'Niekto ho zložil!'],
  rady: [
    'Hliadku na Strážnej veži zlož ako prvú, inak zapáli signál.',
    'V noci väčšina posádky spí. Choď cez Pašerácku jaskyňu.',
    'Zakrádaj sa (drž C) a drž sa tieňa, fakle ťa prezradia.',
    'Delá na hradbách rozbiješ guľami, alebo ich zvnútra zakliníš.',
    'Na krakena mier do oka, keď sa rozsvieti.',
    'Z fúkačky ich uspíš potichu. Úder zozadu funguje tiež.',
  ],
};
