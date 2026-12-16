// Cisla pre pirátov, kapitána, delá na hradbách, hliadkové člny a námorníkov (logika: pirati.js, pirati_zmysly.js,
// pirati_more.js, npc.js). Body zón (u, v, y) su v súradniciach z ostrovy/pevnost_plan.js.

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
  loot: [['zlata_minca', 6, 10, 1], ['perla', 1, 2, 1], ['delova_gula', 6, 10, 1], ['kluc_ciel', 1, 1, 1]],
};

export const DELA = {
  hp: 50, pauza: [6.5, 9.5], rychlost: 48, dmg: 18, min: 22, max: 260,
  rozptyl: 0.035,         // chyba mierenia (m na meter vzdialenosti)
  oblok: 1.05,            // rad od osi dela
  obsluh: 4,              // kolko diel naraz obsadia pri poplachu
  pesi: 22,               // zranenie pesieho hraca pri dopade do 3.2 m
  varuj: 235,             // lod blizsie ako toto (a v zornom poli dela) = pevnost ju zacne varovat
  varCas: [6, 9],         // s: kym zaznie varovny vystrel; po nom este s kym zacne strielat naostro (poplach)
  zasoba: 4,              // gule pripravene pri kazdom dele pre hraca
  hrac: { rychlost: 55, nabijanie: 4.5, dmg: 25 },   // delo obsluhovane hracom
};

export const CLNY = {
  pocet: 3, hp: 60, rychlost: 7.5, otacanie: 0.75, drz: 34, dmg: 10, pauza: [6, 9], zbadaj: 140, voľne: 700,
  trasy: [[5280 - 330, -780 + 300], [5280 - 520, -780 - 40], [5280 - 160, -780 + 520]],   // stredy hliadkovych kruhov
  polomer: 60, respawn: 900, korist: [['delova_gula', 8], ['zlata_minca', 3], ['drevo', 5]],
};

// ---------- rozpis posadky: den / noc ----------
// Osada Čierny zub (nová): každý pirát v osade má domov `dom` = id budovy s posteľou (kasaren, krcma, dom_1..5, vazenie, tesaren, kovacstvo, sklad);
// ak v nej nie je voľná posteľ, dostane najbližšiu voľnú (pirati_miesta.js). V noci spí doma, ak nemá nočnú službu `noc`.
// druh: hliadka (meno trasy) | straz (index PEVNOST.straze) | delo (index PEVNOST.dela) | sedi / praca [u, v, y, du, dv] | zivot (typy miest, rola, budova)
// `jedi: false` = stráž sa počas jedla nevymení; `kluce` = zámky, ktoré pirát otvorí (zámok 'kapitan' = obyčajný pirátsky kľúč má každý).
const h = (meno, od = 0) => ({ co: 'hliadka', meno, od });
const s = i => ({ co: 'straz', i });
const d = i => ({ co: 'delo', i });
const spi = i => ({ co: 'spi', i });
// zivot: pirat chodi medzi miestami cinnosti (typy z PEVNOST.miesta: ohen, kocky, krcma, sklad, oprava, molo_ryby, zeriav...), v budove `b`
// rola 'nosic' = nosi bednu medzi dvoma miestami: nosic [typ1, budova1, typ2, budova2]
const zv = (typy, b = null, nosic = null) => ({ co: 'zivot', typy, b, nosic });
export const POSADKA = [
  // citadela (kasárne): hradby, brána, prachareň
  { zona: 'pevnost', dom: 'kasaren', den: h('ochodza', 0), noc: h('ochodza', 0) },
  { zona: 'pevnost', dom: 'kasaren', den: h('nadvorie', 0) },
  { zona: 'pevnost', dom: 'kasaren', den: h('zadny_dvor') },
  { zona: 'pevnost', dom: 'kasaren', den: s(0), noc: s(0) },
  { zona: 'pevnost', dom: 'kasaren', den: s(1) },
  { zona: 'pevnost', dom: 'kasaren', den: s(9), kluce: ['prachar'] },
  { zona: 'pevnost', dom: 'kasaren', den: zv(['kocky', 'sklad'], 'kasaren') },
  { zona: 'pevnost', dom: 'kasaren', den: h('ochodza', 3) },
  // vonkajšie stráže: batéria, vežička, väzenie, mólo, cesta, sklad, pozorovateľňa
  { zona: 'pevnost', dom: 'dom_1', den: s(2), noc: s(2) },
  { zona: 'pevnost', dom: 'dom_1', den: s(3), zbran: 'musketa' },
  { zona: 'pevnost', dom: 'vazenie', den: s(6), kluce: ['cely'] },                    // žalárnik: nosí kľúč od ciel
  { zona: 'pevnost', dom: 'kasaren', den: h('vazenie'), noc: h('vazenie') },
  { zona: 'pevnost', dom: 'dom_2', den: h('molo'), noc: h('molo') },
  { zona: 'pevnost', dom: 'kasaren', den: s(4) },
  { zona: 'pevnost', dom: 'dom_3', den: h('brana_dole') },
  { zona: 'pevnost', dom: 'dom_4', den: s(8) },
  { zona: 'pevnost', dom: 'dom_4', den: s(5), zbran: 'musketa' },
  { zona: 'pevnost', dom: 'dom_5', den: s(7), noc: zv(['ohen']) },
  // pracujú a žijú v osade
  { zona: 'pevnost', dom: 'krcma', den: zv(['molo_ryby'], 'molo'), noc: zv(['ohen', 'krcma']) },
  { zona: 'pevnost', dom: 'kasaren', den: zv(['oprava'], 'molo'), zbran: 'kladivo' },
  { zona: 'pevnost', dom: 'kasaren', den: zv(['zeriav'], 'molo') },
  { zona: 'pevnost', dom: 'tesaren', den: zv(['oprava'], 'tesaren'), zbran: 'kladivo' },
  { zona: 'pevnost', dom: 'tesaren', den: zv(['oprava', 'sklad'], 'tesaren', ['sklad', 'tesaren', 'oprava', 'molo']), zbran: 'kladivo' },
  { zona: 'pevnost', dom: 'kovacstvo', den: zv(['oprava', 'ohen'], 'kovacstvo'), zbran: 'kladivo' },
  { zona: 'pevnost', dom: 'sklad', den: zv(['sklad'], 'sklad', ['sklad', 'sklad', 'oprava', 'molo']) },
  { zona: 'pevnost', dom: 'krcma', den: zv(['krcma', 'kuchyna'], 'krcma'), noc: zv(['krcma'], 'krcma') },
  { zona: 'pevnost', dom: 'krcma', den: zv(['kocky', 'krcma'], 'krcma') },
  { zona: 'pevnost', dom: 'kasaren', den: zv(['ohen', 'kocky'], 'studna') },
  // strážna veža a pašerácka jaskyňa (mimo osady, bez postelí)
  { zona: 'veza', den: s(11), zbran: 'musketa', veza: true }, { zona: 'veza', den: s(12), veza: true },
  { zona: 'veza', den: s(13) }, { zona: 'veza', den: s(14) },
  { zona: 'jaskyna', den: s(15) },
];
// kde sa objavia posily (svetové body sa skladajú v pirati.js z PEVNOST: námestie, brána citadely, kasárne)
export const KAPITAN_DOM = 'sidlo';
export const UZLY = { veza: [], jaskyna: [] };   // veža a jaskyňa berú uzly z PEVNOST.uzly

// Doplnkove hrany navigacnej siete osady (meno uzla, meno uzla): O1 graf ma na par miestach diery (sidlo, kovacstvo, ochodza, domy...).
// Vznikli automaticky (spojenie osamotenych castí s najblizsim prechodnym uzlom); za behu sa kazda hrana overi (pirati_zmysly.js).
export const SPOJE = [
  ['cit_nad_6', 'och_s0'], ['och_1', 'cit_brana'], ['dom_3_sch0a', 'dom_3_dvere_1_von'], ['dom_3_hore1', 'dom_3_dvere_4_dv'], ['dom_3_dvere_4_von', 'dom_3_sch1a'],
  ['krcma_hore0', 'krcma_sch0a'], ['dom_3_hore0', 'dom_3_dvere_4_vnut'], ['kasaren_dvere_2_von', 'cit_nad_7'], ['ms1', 'c_k_juh_0'], ['c_k_kovacovi_5', 'kovacstvo_dvere_1_vnut'],
  ['dom_3_sch1a', 'dom_3_dvere_2_von'], ['vazenie_dvere_2_von', 'c_k_pozorovatelni_2'], ['bateria_stred', 'c_k_bateria_28'], ['mn1', 'c_k_bateria_0'], ['c_k_kovacovi_3', 'c_k_kovacovi_1'],
  ['c_nadvorie_3', 'cit_nad_4'], ['och_z', 'och_s0'], ['c_k_vezicka_5', 'c_k_vezicka_3'], ['c_k_zatoke_2', 'vazenie_dvere_1_von'], ['c_k_bateria_0', 'c_hlavna_0'],
];

// ---------- namornici ----------
// ---------- taktika, strach, život, námorníci, útek k lodi ----------
export const TAKTIKA = { blizko: 2, blizkoVela: 3, velaPiratov: 6, kruh: 5.5, strelecMin: 6.5, strelecOdstup: 12, kryt: 14, bok: 0.9, krikPauza: 10 };
export const STRACH = { hp: 0.25, vzda: 0.5, rozpyl: 0.5, vratenie: 100, utekT: 30 };
export const ZIVOT = {
  cinnost: { ohen: [25, 50], kocky: [25, 55], krcma: [30, 60], sklad: [4, 8], oprava: [14, 26], kuchyna: [30, 50], zeriav: [20, 40], molo_ryby: [40, 80], postel: [60, 120], stoj_straz: [30, 60], zachod: [6, 12] },
  rozhovor: 3.6,           // m: do akej vzdialenosti sa dvaja rozpravaju
};
export const NAMORNIK = {
  hp: 34, beh: 4.7, detekcia: 12, caka: 6, odstup: 3.2, zbrane: ['sabla', 'pistol', 'sabla', 'pistol'],
  sabla: { dmg: 6, dosah: 1.9, pauza: 1.4 }, pistol: { dmg: 10, dosah: 15, nabijanie: 4.5 }, musketa: { dmg: 15, dosah: 26, nabijanie: 6.5 },
  praca: { od: 7.5, do: 19 },          // hodina hry: v reťaziach pracuje na móle a na pláži (ak ho nikto nehľadá), inak je v cele
};
// fazy dna: noc, rano (raňajky), obed, vecer (krcma, kocky), inak praca
export const FAZY = { noc: [21, 6], rano: [6, 7.5], obed: [12, 13.5], vecer: [19, 21] };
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

// ---------- A: stealth – telá a stopy (logika: pirati_tela.js, stopy.js) ----------
export const TELA = {
  dosah: 1.9,             // m: odkiaľ sa dá telo zdvihnúť (E)
  rychlost: 0.55,         // nasobok rychlosti hraca pri nesení (nebeží, nebojuje, neskáče)
  vidiNesenie: 3,         // pirát, ktorý hráča s telom na pleci vidí, sa plní 3x rýchlejšie
  predHraca: 1.0,         // m: kam sa telo položí pred hráča
  krovieR: 1.5,           // m: krovina (ker, papradie, trstina...) do tejto vzdialenosti telo skryje
  debnaR: 2.2, debnyMin: 2,   // m a počet debien/sudov okolo, ktoré telo zakryjú
  voda: 0.25,             // terén nižšie ako toto = voda: telo odpláva
  vodaCas: 5,             // s kým telo úplne zmizne pod hladinou
  chybaT: 25,             // s: stráž/hliadka chýba na stanovišti -> sused sa ide pozrieť
  chybaDosah: 45,         // m: kto z kolegov si všimne, že chýba
  chybaPodozr: 0.45,
  hluk: 5, hlukVoda: 9,   // m: tlmený hluk položenia / šplechnutie
  krovie: ['ker', 'papradie', 'hibiskus', 'ibistek', 'mangrova', 'monstera', 'trstina', 'taro', 'bambus', 'aloe', 'svetlonos'],
};

export const STOPY = {
  max: 140,               // najviac stôp naraz (najstaršie sa prepíšu)
  krok: 0.85,             // m medzi stopami
  zivotSuchy: 420, zivotMokry: 150,   // s: ako dlho vydrží stopa v suchom / mokrom piesku
  vyskaMin: 0.3, vyskaMax: 1.7,       // m: pás terénu, kde je piesok (plaž)
  mokryDo: 0.9,           // m: terén nižšie = mokrý piesok (tmavšia, kratšie žije)
  prilivPresah: 0.12,     // m: voda prekryje stopu, keď hladina presiahne terén o toľko
  dosah: 10,              // m: pirát vidí stopu (v kuželi zraku)
  starsia: 360,           // s: staršie stopy si pirát nevšimne
  podozr: 0.4,            // o koľko sa plní meradlo pri stope
  vsimaj: true,           // C môže vypnúť (prevlečený nováčik v osade nechá stopy bez následkov)
};
