// Infiltrácia D · Život v osade: čísla a texty (logika: ../osada_prace.js, zmluva: PLAN_INFILTRACIA.md).
// Miesta sú lokálne súradnice budovy osady: x = doprava, z = smerom k hlavným dverám, y = nad podlahou.

export const KVARTIRMAJSTER = {
  id: 70, meno: 'Kvartirmajster Hák',
  brana: [9.5, 3.5],               // m od brány citadely dovnútra (x) a do boku (z)
  dosah: 2.8,
};

// poradie = poradie v menu
export const PRACE = {
  sudy: {
    nazov: 'Sudy z móla do skladu', zadanie: 'Na móle pri žeriave ležia tri sudy. Odnes ich do skladu koristi. Posledný patrí dole do pivnice – poklop je vzadu vľavo.',
    hotovo: 'Sudy sú v sklade. A tie dvere v pivnici si nevidel, jasné?',
  },
  hliadka: {
    nazov: 'Nočná hliadka na hradbe', zadanie: 'Po deviatej večer obíď hradby pevnosti: osem stanovíšť, v poradí a kým sa vymení stráž. Schody na hradbu sú za bránou.',
    hotovo: 'Obišiel si to celé a nezaspal. Na nováčika celkom slušné.',
  },
  kocky: {
    nazov: 'Kocky v krčme', zadanie: 'Starý Kosť pri dlhom stole v krčme vie nočné heslo. Kto ho porazí v kockách, ten sa ho dozvie. Večer tam býva plno.',
    hotovo: 'Kosť prehral? To sa nestáva. Tak teraz si jeden z nás.',
  },
  jedlo: {
    nazov: 'Jedlo väzňom', zadanie: 'Vezmi kotlík s polievkou a nakŕm zajatcov vo väzení. Žalárnik ti otvorí. Nebav sa s nimi – tí pôjdu pri splne krakenovi.',
    hotovo: 'Nakŕmení? Dobre. Kraken nemá rád chudých.',
  },
};

// sudy: kde ležia na móle, kde ich skladuje sklad (2 hore, 1 v pivnici)
export const SUDY = {
  molo: [[8, -0.6], [9.1, -1.4], [9.0, 0.4]],          // budova 'molo'
  cielHore: [[-2.6, -1.4], [-1.6, -1.4]],               // budova 'sklad' (prízemie, pri poklope)
  cielDole: [-2.4, -2.4],                               // budova 'sklad' (pivnica)
  pivnica: -3.0,                                        // hĺbka podlahy pivnice
  dosah: 1.9,
};

export const HLIADKA = {
  od: 21, do: 5,                // hodina hry, kedy sa smie obchádzať
  cas: 110,                     // s od prvého stanovišťa
  polomer: 2.6,
  // uzly navigačnej siete na ochodzi (od schodov pri bráne dookola) – po nich sa dá prejsť bez zaseknutia
  body: ['och_1', 'och_3', 'och_4', 'och_5', 'och_7', 'och_9', 'och_10', 'och_11'],
};

// kocky: stôl v krčme
export const KOCKY = {
  stol: [3.0, 0.5],             // budova 'krcma'
  dosah: 2.3,
  superi: 'Starý Kosť',
  par: 5, trojica: 15,          // bonus k súčtu
  vitazstva: 2,                 // na koľko víťazných kôl
  heslo: 'Kraken spí',
};

export const JEDLO = { dosah: 2.0 };

// krčma večer: zišli sa, spievajú, hluk prekryje kroky, kapitán ohlási obetu
export const KRCMA = {
  od: 19, do: 22.5,
  stred: [0, 0],                // budova 'krcma'
  dosahTlmenia: 20,             // m od krčmy, kde hluk pirátov prekryje tvoje kroky
  tlmKroky: 0.3,                // násobok dosahu hluku
  tlmZrak: 0.5,                 // násobok plnenia meradla pirátov sediacich v krčme (majú vypité)
  pocuvat: 16,                  // m: odkiaľ počuť spev a reči
  // kde sedia / stoja navyše (lokálne x, z, smer v rad: 0 = pozerá k dverám +z)
  sedadla: [[2.2, -0.55, 0], [3.8, -0.55, 0], [2.2, 1.55, Math.PI], [3.8, 1.55, Math.PI], [-4.55, 2.2, Math.PI / 2], [-3.05, 2.45, -Math.PI / 2], [-3.8, 3.35, Math.PI], [-0.55, 3.05, Math.PI / 2], [0.95, 3.0, -Math.PI / 2]],
  kapitan: [-1.2, -0.9],        // kde stojí kapitán, keď ohlasuje obetu (lokálne)
  kapitanCakat: 21.5,             // hodina: keď dovtedy nepríde, povie to krčmár
};

// spev (vlastné verše)
export const PIESEN = [
  '♪ Hej-ho, rum nám tečie, more spí, ♪',
  '♪ kapitán má kompas, ja mám len sny, ♪',
  '♪ koráby nám leží na dne, hej, ♪',
  '♪ už len jeden pláva, len ten náš, hej! ♪',
  '♪ Nalej do džbána, kým je noc, ♪',
  '♪ v Kotli spí obluda, veľká moc. ♪',
];

// reči v krčme: prezrádzajú príbeh
export const RECI = [
  ['Veľké koráby nám kraken roztrhal ako hračky.', 'Ostal len ten jeden v zátoke.'],
  ['Kto ide cez Kotol, musí zaplatiť.', 'A platí sa ľuďmi, nie zlatom.'],
  ['Ja cez Kotol bez obety nejdem.', 'Ani ja. Videl si, čo spravil s Morským vlkom?'],
  ['Kŕmime ho, kým nás nepustí.', 'A keď nás nepustí?', 'Potom kŕmime ďalej.'],
  ['Zajatcov z Lastovičky držíme dobre.', 'Na splň pôjde prvý z nich.'],
  ['Kapitán sa bojí viac ako my.', 'Tíško, hlupák!'],
];

// reč kapitána: obeta. {noci} = za koľko nocí je spln
export const OBETA_REC = [
  'Ticho! Počúvajte, psi!',
  'Kraken nám potopil veľké lode. Ostal nám jeden koráb a jedna cesta: cez Kotol.',
  'Tá beštia chce mäso. Dáme jej ho.',
  '{noci} pri splne vyplávame a hodíme mu prvého zajatca.',
  'Kto sa bojí, môže ísť namiesto neho!',
];

// čo pošepne každý väzeň (poradie podľa toho, kedy ho nakŕmiš)
export const SEPOT = [
  'Psst… ďakujem. Pri splne nás hodia krakenovi. Nenechaj nás tu.',
  'Kraken im potopil veľké lode. Majú už len jeden koráb. Kŕmia ho nami, aby ich pustil cez Kotol.',
  'Kľúč od klietok nosí žalárnik. A kapitán. Vezmi ho, keď spia.',
  'Pozor na kapitána. Vie, kto v osade spí a kto len predstiera. Nauč sa byť nenápadný.',
];
