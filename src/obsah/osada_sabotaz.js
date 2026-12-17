// Infiltrácia E · Sabotáže a noc obety: čísla a texty (logika: ../osada_sabotaz.js, zmluva: PLAN_INFILTRACIA.md).
// Miesta v budovách sú lokálne súradnice budovy (x = doprava, z = k hlavným dverám), ostatné sú svetové [x, z].

export const SABOTAZE = {
  rum: { nazov: 'Uspávací prášok v rume', hotovo: 'Prášok zmizol v sude. V noci budú spať ako zarezaní.' },
  prach: { nazov: 'Mokrý pušný prach', hotovo: 'Prach je premočený. Ich muškety a delá budú len cvakať.' },
  delo: { nazov: 'Zaklinené delo', hotovo: 'Delo zaklinené. O jedno menej, ktoré by po vás strieľalo.' },
  svetlo: { nazov: 'Falošné svetlo na útesoch', hotovo: 'Kormidelník hliadky uveril vlastnému svetlu. Jeden čln leží na útese.' },
};

export const SAB = {
  drz: 2.5,                  // s držania E pri sabotáži
  dosah: 2.0,
  kryt: 35,                  // strata Krytu, keď ťa pri sabotáži vidia (nováčik; cudzinec je rovno odhalený)
  sudRum: { bud: 'krcma', lok: [4.8, -3.2] },
  sudyPrach: [{ bud: 'kasaren', lok: [4.5, 1.9] }, { bud: 'prachar', lok: [-1.1, 0.2] }],
  lampa: [5166.5, -555],       // breh pri ústí kanála (svet)
  utes: [5159, -451],        // útes pred ústím: naň navedie lampa hliadkový čln
  clnOd: [5150, -330],       // odkiaľ čln priplláva, keď ho hráč nevidí
};

// uspávací rum: násobky (sluch, zrak, ako dlho sa zbierajú po poplachu)
export const RUM = { sluch: 0.65, sluchSpiaci: 0.3, zrak: 0.7, vstavanie: 4, vstavaNoc: [30, 60] };
export const PRACH = { piratZlyha: 0.7, deloZlyha: 0.65 };

// noc obety
export const OBETA = {
  od: 22, do: 4,             // hodiny, v ktorých sa obeta koná
  dosah: 650,                // m od ústia: bližšie sa scéna odohrá na očiach, ďalej sa len zmešká
  cakanie: 24,               // s reči na móle pred vyplávaním
  rychlost: 3.6,             // m/s veslovanie
  obrad: 16,                 // s od dorazenia po chňapnutie chápadla
  zachrana: 2.0,             // s držania E pri člne
  zachranaDosah: 5,          // m
  strelDosah: 30, strelPauza: [3.5, 5.5], strelDmg: 8, strelPresnost: 0.4,
  cil: [5124, -500],         // kde čaká kraken
  // cesta člna od móla kanálom von (svetové [x, z]); končí v `cil`
  trasa: [[5286, -764], [5250, -773], [5200, -772], [5155, -771], [5115, -771], [5084, -764], [5066, -742], [5059, -708], [5065, -670], [5080, -630], [5096, -592], [5115, -555]],
};

// reč pri móle: {meno} = zajatec
export const RECI_OBETY = [
  'Kraken nám potopil veľké lode. Ostal nám tento jeden koráb.',
  'Kým ho neopravíme, Kotlom neprejdeme. Prechod sa platí.',
  '{meno}, dnes platíš ty. Do člna s ním!',
];
export const RECI_CESTA = ['Veslujte ticho. Nech nás nepočuje priskoro.', 'Vidíte tie trosky? To bola naša Morská vdova.', 'Spln. Vtedy je hladný.'];
export const RECI_OBRAD = ['Kraken! Tvoj diel!', 'Vezmi si ho a nechaj nás prejsť Kotlom!'];
export const RECI_VIDIA = ['Čo tu chceš?! Zmizni od člna!', 'Niekto pláva za nami! Strieľaj!', 'To je ten nováčik! Zradca!'];
export const RECI_UNIKOL = ['Utiekol nám! Chyťte ho!', 'Kraken to tak nenechá… Na pevnosť! Poplach!'];

// noc útoku: čím viac príprav, tým neskorší poplach a menej posíl
export const NOC = {
  omeskanie: 25,             // s od prvého oslobodenia do poplachu bez príprav
  omeskanieZa: 20,           // + za každú prípravu
  posily: [6, 4, 2, 1, 0],   // podľa počtu príprav
  vaznaHp: 1.3,              // varovaní väzni (práca s jedlom) vydržia viac
  slovom: ['ťažká noc', 'tvrdá noc', 'vyrovnaný boj', 'dobre pripravená', 'pripravená dokonale'],
};

export const VIDI_VETY = ['Čo to tam stváraš?!', 'Hej! Ruky preč!', 'Videl som ťa, ty potkan!'];
export const STUDNA_POMOC = 'Vedro s vodou – vylej ho do sudov s prachom (zbrojnica v kasárňach alebo prachareň).';
