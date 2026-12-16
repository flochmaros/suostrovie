// Obsah Dennika uloh: kapitoly podla pasiem. Ulohy sa plnia same (logika v src/ulohy.js).
// uloha = { id, text (kratky nadpis), tip (rucna poznamka v Denniku), typ, ciel, pocet, odmena: [[predmet, n], ...] }
// typy:
//   'mat'    - maj v batohu `pocet` kusov predmetu `ciel`
//   'vyrob'  - vyrob predmet/recept `ciel` (id vysledku alebo receptu)
//   'postav' - postav stavbu typu `ciel` (podlaha, stena, kamenna_pec...)
//   'pasmo'  - dostan sa do pasma `ciel` (1..5)
//   'lod'    - nejaka tvoja lod ma uroven >= `ciel`
//   'ohen'   - poloz taborak (pocet kusov)
//   'upec'   - upec jedlo na ohni (pocet kusov)
//   'zabi'   - poraz `pocet` nepriatelov druhu `ciel` (id z obsah/nepriatelia.js)
//   'zjedz'  - zjedz/vypi `pocet` krat
//   'sprava' - najdi a precitaj `pocet` flias so spravou
//   'majak_blizko' - dostan sa do 30 m od majaka pasma `ciel`
//   'majak'  - zapal maják pasma `ciel`
//   'uloven' - ulov / chyt `pocet` zvierat druhu `ciel` (id z obsah/zivocichy.js); 'uspi' - uspi zviera druhu `ciel` fukackou
//   'kokos_hod' (zhod kokos z palmy), 'slabe_miesto' (trafi slabe miesto bossa), 'zaba_noz' (chyt zabku nozom), 'harpuna_plav' (harpunou pritiahni sud/drevo)
//   'pevnost' - udalost z piratskej pevnosti `ciel`: 'dnu', 'oslobod', 'lod' (hlasi pevnost.js, npc.js, pirati.js)
//   'blizko' - dostan sa na miesto `ciel` = [x, z, polomer]
// kapitola s `odhal: { x, z, r }` je skryta, kym hrac nepripava do r metrov od x, z
// kapitola s `volna: true` je dostupna hned a netreba dokoncit predosle (Lovec bezi vedla hlavneho pribehu)
// Nezname id predmetu v odmene sa preskoci (nespadne).
export const KAPITOLY = [
  { id: 'k1', meno: 'Stroskotanec', popis: 'Prežiť prvé dni na pustom ostrove.', ulohy: [
    { id: 'k1_drevo', text: 'Nazbieraj 10 kusov dreva', tip: 'Udieraj do stromov.', typ: 'mat', ciel: 'drevo', pocet: 10, odmena: [['vlakno', 3]] },
    { id: 'k1_kamen', text: 'Pozbieraj 5 kameňov', tip: 'Ležia na zemi alebo ich vysekáš z balvanov.', typ: 'mat', ciel: 'kamen', pocet: 5, odmena: [['palica', 2]] },
    { id: 'k1_sekera', text: 'Vyrob si kamennú sekeru', tip: 'Tab → Nástroje.', typ: 'vyrob', ciel: 'kamenna_sekera', pocet: 1, odmena: [['drevo', 4]] },
    { id: 'k1_ohen', text: 'Vyrob a polož táborák', tip: 'Vyber ho z lišty a stlač F.', typ: 'ohen', pocet: 1, odmena: [['drevo', 4]] },
    { id: 'k1_upec', text: 'Upeč niečo na táboráku', tip: 'Surové jedlo polož na oheň (E), upečené zober tiež cez E.', typ: 'upec', pocet: 1, odmena: [['kokos', 2]] },
    { id: 'k1_zjedz', text: 'Zjedz alebo vypi niečo', tip: 'Vyber jedlo a stlač F.', typ: 'zjedz', pocet: 1, odmena: [['banan', 2]] },
    { id: 'k1_podlaha', text: 'Postav podlahu', tip: 'Stavebné menu otvoríš klávesom B.', typ: 'postav', ciel: 'podlaha', pocet: 1, odmena: [['list', 6]] },
    { id: 'k1_bambus', text: 'Nazbieraj 10 bambusu', tip: 'Doplávaj na Šumivý háj (severovýchod) – inde bambus nerastie.', typ: 'mat', ciel: 'bambus', pocet: 10, odmena: [['vlakno', 4]] },
    { id: 'k1_kanoe', text: 'Pridaj kanoe plachtu (úroveň 2)', tip: 'Vylepšenia lode nájdeš v lodenici.', typ: 'lod', ciel: 2, pocet: 1, odmena: [['vlakno', 6], ['musla', 2]] },
    { id: 'k1_sprava', text: 'Nájdi a prečítaj fľašu so správou', tip: 'Hľadaj na pláži štartovacieho ostrova.', typ: 'sprava', pocet: 1, odmena: [['kokos', 2]] },
    { id: 'k1_majak', text: 'Nájdi prvý maják', tip: 'Priplávaj do 30 m od neho. Smer je v správe z fľaše.', typ: 'majak_blizko', ciel: 1, pocet: 1, odmena: [['palica', 4]] },
    { id: 'k1_krab', text: 'Poraz strážcu majáka – Obrovského kraba', tip: 'Uhýbaj pred nápřahom a pri dupote odstúp.', typ: 'zabi', ciel: 'obrovsky_krab', pocet: 1, odmena: [['banan', 4]] },
    { id: 'k1_kyj', text: 'Vyrob Klepetový kyj', tip: 'Z trofejí strážcu: Tab → Nástroje. Krabiu prilbu nájdeš vo Výstroji.', typ: 'vyrob', ciel: 'klepetovy_kyj', pocet: 1, odmena: [['vlakno', 4], ['drevo', 4]] },
    { id: 'k1_zapal', text: 'Zapáľ prvý maják', tip: 'E pri päte veže: vlož 20 dreva, 15 kameňa, 10 vlákna a srdce strážcu.', typ: 'majak', ciel: 1, pocet: 1, odmena: [['vlakno', 8], ['kamen', 8]] },
  ] },
  { id: 'k2', meno: 'Močiare predkov', popis: 'Maják svieti a more je pokojnejšie. Na západe a severe ležia mangrovové močiare a džungľa so starými ruinami.', ulohy: [
    { id: 'k2_pasmo', text: 'Doplávaj do Mangrovových močiarov', tip: 'Asi 1200 m od štartu, na západ alebo sever.', typ: 'pasmo', ciel: 2, pocet: 1, odmena: [['vlakno', 6]] },
    { id: 'k2_majak', text: 'Nájdi druhý maják', tip: 'Stojí v Krokodílom močiari na západe. Priplávaj do 30 m od neho.', typ: 'majak_blizko', ciel: 2, pocet: 1, odmena: [['banan', 4]] },
    { id: 'k2_zivica', text: 'Získaj 5 kusov živice', tip: 'Dáva ju gumovník v Džungli predkov. Stopa je v liste pri zrúcanom majáku.', typ: 'mat', ciel: 'zivica', pocet: 5, odmena: [['kamen', 6]] },
    { id: 'k2_hlina', text: 'Vykop 6 hliny', tip: 'Na Hlinisku, na juhu domovských ostrovov.', typ: 'mat', ciel: 'hlina', pocet: 6, odmena: [['kamen', 4]] },
    { id: 'k2_pec', text: 'Postav kamennú pec', tip: 'Z kameňa a hliny, v stavebnom menu (B).', typ: 'postav', ciel: 'kamenna_pec', pocet: 1, odmena: [['drevo', 10]] },
    { id: 'k2_upec', text: 'Upeč na ohni ďalšie 2 jedlá', tip: 'Počítadlo ráta aj tvoje prvé upečené jedlo.', typ: 'upec', pocet: 3, odmena: [['vlakno', 8]] },
    { id: 'k2_krokodil', text: 'Poraz strážcu majáka – Prastarého krokodíla', tip: 'Pred jeho výpadom uhni do strany.', typ: 'zabi', ciel: 'obrovsky_krokodil', pocet: 1, odmena: [['vlakno', 6], ['drevo', 6]] },
    { id: 'k2_zapal', text: 'Zapáľ druhý maják', tip: 'E pri päte veže: 30 dreva, 8 živice, 10 hliny a srdce strážcu.', typ: 'majak', ciel: 2, pocet: 1, odmena: [['vlakno', 8], ['kamen', 8]] },
  ] },
  { id: 'k3', meno: 'Ohnivé ostrovy', popis: 'Za močiarmi, ďaleko na východe, sa dymia sopky. Čierne sklo z nich ti dá ostrejšie nástroje.', ulohy: [
    { id: 'k3_pasmo', text: 'Doplávaj na Sopečné ostrovy', tip: 'Asi 2400 m od štartu, na východ.', typ: 'pasmo', ciel: 3, pocet: 1, odmena: [['vlakno', 6]] },
    { id: 'k2_obsidian', text: 'Získaj 5 kusov obsidiánu', tip: 'Čierne sopečné sklo.', typ: 'mat', ciel: 'obsidian', pocet: 5, odmena: [['kamen', 6]] },
    { id: 'k3_dielna', text: 'Postav Kamennú dielňu', tip: 'Len v nej sa dá opracovať obsidián. Stavebné menu B.', typ: 'postav', ciel: 'kamenna_dielna', pocet: 1, odmena: [['drevo', 6]] },
    { id: 'k2_mec', text: 'Vyrob obsidiánový meč', tip: '', typ: 'vyrob', ciel: 'obsidianovy_mec', pocet: 1, odmena: [['bambus', 6]] },
    { id: 'k2_jastery', text: 'Poraz 3 lávové jaštery', tip: 'Uhýbaj počas ich nápřahu, meč pomôže.', typ: 'zabi', ciel: 'lavovy_jaster', pocet: 3, odmena: [['jasterie_supiny', 2], ['kamen', 4]] },
    { id: 'k3_obor', text: 'Poraz strážcu – Pradávneho lávového jaštera', tip: 'Stráži maják na Ohnivej hore.', typ: 'zabi', ciel: 'lavovy_obr', pocet: 1, odmena: [['banan', 4]] },
    { id: 'k3_zapal', text: 'Zapáľ tretí maják', tip: 'E pri päte veže: 20 obsidiánu, 20 kameňa, 10 síry a srdce strážcu.', typ: 'majak', ciel: 3, pocet: 1, odmena: [['vlakno', 8], ['kamen', 8]] },
  ] },
  { id: 'k4', meno: 'Lovec', volna: true, popis: 'Kameň, prak, luk a fúkačka – naučíš sa loviť zďaleka. Úlohy plníš popri príbehu, v ľubovoľnom poradí.', ulohy: [
    { id: 'k4_kokos', text: 'Zhoď kokos z palmy kameňom', tip: 'Pravé tlačidlo mieri, ľavé nabíja hod. Trafíš trs kokosov a padnú.', typ: 'kokos_hod', pocet: 1, odmena: [['kamen', 4]] },
    { id: 'k4_prak', text: 'Vyrob si prak', tip: 'Tab → Nástroje: 2 palice, 3 vlákna, list. Munícia sú kamene z batohu.', typ: 'vyrob', ciel: 'prak', pocet: 1, odmena: [['kamen', 6]] },
    { id: 'k4_leguan', text: 'Ulov leguána', tip: 'Je malý a rýchly. Žije na Hlinisku a Strážnej skale.', typ: 'uloven', ciel: 'leguan', pocet: 1, odmena: [['vlakno', 4]] },
    { id: 'k4_sliepka', text: 'Ulov divú sliepku a získaj pierka', tip: 'Beháva v Záhrade strážcov a na Šumivom háji. Pierka sú na šípy.', typ: 'uloven', ciel: 'sliepka', pocet: 1, odmena: [['palica', 4]] },
    { id: 'k4_luk', text: 'Vyrob si luk', tip: 'Bambus zo Šumivého hája a vlákno. Q / koliesko mení šípy.', typ: 'vyrob', ciel: 'luk', pocet: 1, odmena: [['palica', 4], ['kamen', 4]] },
    { id: 'k4_sipy', text: 'Vyrob kamenné šípy', tip: 'Palica, kameň a pierko dajú 4 šípy.', typ: 'vyrob', ciel: 'sip_kamenny', pocet: 1, odmena: [['pierko', 2]] },
    { id: 'k4_slabe', text: 'Trafi slabé miesto strážcu', tip: 'Len zo strelnej zbrane a len keď svieti (krokodíl má otvorenú papuľu).', typ: 'slabe_miesto', pocet: 1, odmena: [['sip_kamenny', 4]] },
    { id: 'k4_zaba', text: 'Chyť jedovú žabku nožom', tip: 'Krokodílí močiar. Holou rukou ťa otrávi – nôž do ruky a E.', typ: 'zaba_noz', pocet: 1, odmena: [['bambus', 4]] },
    { id: 'k4_prasa', text: 'Uspi divé prasa fúkačkou', tip: 'Fúkačka a uspávacia šípka (jed + kvet). Prasa v Džungli predkov po zásahu zaútočí.', typ: 'uspi', ciel: 'prasa', pocet: 1, odmena: [['sipka', 6]] },
    { id: 'k4_harpuna', text: 'Harpúnou pritiahni sud alebo drevo z mora', tip: 'Lanová harpúna (železo z dielne predkov). Ľavé = navíjať, X = pustiť lano.', typ: 'harpuna_plav', pocet: 1, odmena: [['lano', 2]] },
  ] },
  // skryta kapitola: objavi sa v Denniku, az ked hrac priplava k Ciernemu zubu (`odhal` = stred a polomer v metroch)
  { id: 'k5', meno: 'Pirátska pevnosť', volna: true, odhal: { x: 5280, z: -780, r: 950 },
    popis: 'Na Čiernom zube sedia piráti – lupiči vrakov. V prístave kotví ich veľká loď s delami a v klietkach držia zajatých námorníkov. ' +
      'S tou loďou a posádkou by sa dalo postaviť krakenovi.<br><br>' +
      '<b>Dve cesty dnu:</b><br>' +
      '⚔ <b>Útokom</b> – spredu z mora cez bránu. Najprv Strážna veža na západe: ak ťa zbadá, zapáli signál a pevnosť dostane posily (kôš so signálom sa dá zhodiť do mora, E). ' +
      'Delá na hradbách strieľajú na loď – rozbi ich guľou alebo zaklin (E). Bránu otvorí páka zvnútra alebo 4 zásahy z diel.<br>' +
      '🌙 <b>Potichu</b> – v noci kanoe do Pašeráckej jaskyne na severe, chodbou k mreži (páka) a tajným poklopom priamo do pevnosti. ' +
      'Zakrádaj sa (C), drž sa v tieni mimo fakieľ, stráže uspávaj fúkačkou alebo omráč úderom zozadu.',
    ulohy: [
    { id: 'k5_dnu', text: 'Dostaň sa do pevnosti', tip: 'Útokom cez bránu z mora, alebo v noci potichu cez Pašerácku jaskyňu na severe ostrova (vplávaš kanoe).', typ: 'pevnost', ciel: 'dnu', pocet: 1, odmena: [['sipka', 6]] },
    { id: 'k5_namornici', text: 'Osloboď zajatých námorníkov', tip: 'Klietky sú vo väzení vzadu na nádvorí. Kľúč nosí kapitán: potichu mu ho vezmi, keď spí alebo je uspaný (E), alebo ho porazíš a vzdá sa. Zámok sa dá aj vypáčiť (drž E) – ale robí to hluk.', typ: 'pevnost', ciel: 'oslobod', pocet: 2, odmena: [['delova_gula', 6]] },
    { id: 'k5_lod', text: 'Ukradni pirátsku loď', tip: 'Oslobodení námorníci bežia k móle. Keď sú pri lodi aspoň dvaja, nastúp na palubu.', typ: 'pevnost', ciel: 'lod', pocet: 1, odmena: [['delova_gula', 10], ['zlata_minca', 5]] },
    { id: 'k5_kotol', text: 'Vyplávaj do Krakenovho kotla', tip: 'Laguna asi 1,6 km južne od pevnosti. Kraken spí v jej strede.', typ: 'blizko', ciel: [5450, 800, 350], pocet: 1, odmena: [['delova_gula', 6]] },
    { id: 'k5_kraken', text: 'Poraz krakena', tip: 'Posádka obsluhuje delá: najprv chápadlá, potom hlava. Pri víre drž loď mimo stredu.', typ: 'zabi', ciel: 'kraken', pocet: 1, odmena: [['zlata_minca', 15]] },
  ] },

  // Infiltracia Cierneho zuba (PLAN_INFILTRACIA.md): objavi sa na Slanom Brode (`odhal`). Ulohy plnia casti hry cez udalost
  // `lov` { typ: 'infiltracia', id } (viz hlas v ulohy.js): prezivsi, prevlek (B); brana (C); praca, krcma (D); sabotaz, noc (E); utek (F).
  { id: 'k6', meno: 'Infiltrácia', volna: true, odhal: { x: -4490, z: 180, r: 900 },
    popis: 'Na Slanom Brode sa skrýva preživší z Lastovičky – lode, ktorú piráti zviedli falošným svetlom na útesy. Jeho kamaráti sedia v klietkach v Čiernom zube a piráti ich chcú pri splne nakŕmiť krakenovi.<br><br>' +
      'Hlavná zbraň tentoraz nie je šabľa: <b>prevlek mŕtveho piráta a jeho verbovací list</b> ťa dostanú cez bránu. V osade sa správaj ticho, robí si prácu a počúvaj v krčme – a keď príde noc pred obetou, vieš, čo robiť.',
    ulohy: [
    { id: 'k6_prezivsi', text: 'Nájdi preživšieho z Lastovičky', tip: 'Skrýva sa na Slanom Brode, v rokline cez západný hrebeň, na čiernej pláži pri ohníku (strážna vatra a hroby sú na severe).', typ: 'infiltracia', ciel: 'prezivsi', pocet: 1, odmena: [['rum', 1]] },
    { id: 'k6_prevlek', text: 'Obleč pirátsky prevlek', tip: 'Šatku, vestu a nohavice nasadíš v batohu (Tab): ťahaj na postavu alebo pravý klik. Verbovací list prečítaš na F.', typ: 'infiltracia', ciel: 'prevlek', pocet: 1, odmena: [['uspavaci_prasok', 1]] },
    // ---- placeholdery pre dalsie casti (C-F) ----
    { id: 'k6_brana', text: 'Dostaň sa do osady ako nováčik', tip: 'Strážca pri bráne chce vidieť verbovací list. Bez prevleku ťa nepustí.', typ: 'infiltracia', ciel: 'brana', pocet: 1, odmena: [['zlata_minca', 2]] },
    { id: 'k6_praca', text: 'Odpracuj prácu pre pirátov', tip: 'Sudy do skladu, hliadka na hradbe, jedlo pre väzňov… každá práca zvýši tvoj Kryt.', typ: 'infiltracia', ciel: 'praca', pocet: 1, odmena: [['zlata_minca', 2]] },
    { id: 'k6_obeta', text: 'Zisti, kedy je obeta krakenovi', tip: 'Večer sa v krčme rozpráva všeličo.', typ: 'infiltracia', ciel: 'obeta', pocet: 1, odmena: [['zlata_minca', 2]] },
    { id: 'k6_sabotaz', text: 'Priprav aspoň jednu sabotáž', tip: 'Uspávací prášok do rumu, mokrý prach v zbrojnici, zaklinené delo… viac príprav = ľahšia noc.', typ: 'infiltracia', ciel: 'sabotaz', pocet: 1, odmena: [['zlata_minca', 3]] },
    { id: 'k6_noc', text: 'Prežiješ noc pred obetou', tip: 'Zaútoč skôr, než piráti odvedú zajatcov k Kotlu.', typ: 'infiltracia', ciel: 'noc', pocet: 1, odmena: [['zlata_minca', 5]] },
    { id: 'k6_utek', text: 'Uteč z pásma Čierneho zuba živý', tip: 'Jediná cesta von vedie cez Krakenov kotol.', typ: 'infiltracia', ciel: 'utek', pocet: 1, odmena: [['zlata_minca', 5]] },
  ] },
];
