// Obsah Dennika uloh: kapitoly podla pasiem. Ulohy sa plnia same (logika v src/ulohy.js).
// uloha = { id, text (kratky nadpis), preco (naco to je), tip (ako na to), typ, ciel, pocet, odmena: [[predmet, n], ...] }
//   kde (nepovinne) - kam ukazuje sipka v HUD: id ostrova (ostrovy/index.js), 'lodenica' (tvoja), 'dielna' (Dielna predkov);
//                     majaky, strazcovia, flasa a typ 'blizko' maju miesto same (miestoUlohy v ulohy.js)
//   ak (nepovinne)  - uloha pridana neskor: v starom ulozeni sa rata ako splnena, ak je splnena uloha s tymto id
// typy:
//   'mat'    - maj v batohu `pocet` kusov predmetu `ciel`
//   'vyrob'  - vyrob predmet/recept `ciel` (id vysledku alebo receptu)
//   'postav' - postav stavbu typu `ciel` (podlaha, stena, kamenna_pec...)
//   'pasmo'  - dostan sa do pasma `ciel` (1..5)
//   'lod'    - nejaka tvoja lod zvladne pasmo `ciel` (kanoe urovne N zvladne pasmo N)
//   'lodenica' - poloz lodenicu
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
// `ciel` kapitoly = jedna veta, naco to cele je (hore v Denniku aj v HUD). `preco` ulohy = naco ju hrac robi, `tip` = ako.
export const KAPITOLY = [
  { id: 'k1', meno: 'Stroskotanec', ciel: 'Zapáľ prvý maják, aby sa more okolo domova upokojilo.', cesta: ['Tábor na pláži', 'Bambus zo Šumivého hája', 'Lodenica a plachta', 'Maják na Strážnej skale'],
    popis: 'Búrka ti rozbila loď o útesy pustého ostrova. Zostalo ti len malé kanoe. Odkedy zhasli majáky, je more príliš divoké na cestu domov.', ulohy: [
    { id: 'k1_sprava', text: 'Prečítaj list vo fľaši na pláži', preco: 'Niekto tu žil pred tebou. Možno vie, ako sa odtiaľto dostať.', tip: 'Choď za šípkou po pláži a pri fľaši stlač E.', typ: 'sprava', pocet: 1, odmena: [['kokos', 2]] },
    { id: 'k1_kamen', text: 'Pozbieraj 7 kameňov', preco: 'Bez nástrojov tu neprežiješ. Dva kamene budú na sekeru a päť na ohnisko.', tip: 'Hľadaj malé svetlé kamienky na zemi, šípka ukazuje najbližší. Zdvihneš ich klávesom E. Veľké balvany sa zdvihnúť nedajú.', treba: [['kamen', 7]], typ: 'mat', ciel: 'kamen', pocet: 7, odmena: [['palica', 2]] },
    { id: 'k1_sekera', text: 'Vyrob si kamennú sekeru', preco: 'So sekerou zotneš strom oveľa rýchlejšie ako holými rukami.', tip: 'Tab → Výroba → Nástroje: 1 palica, 2 kamene, 2 vlákna. Vlákno natrháš z trávy, palice a kamene ležia na zemi (E).', treba: [['palica', 1], ['kamen', 2]], typ: 'vyrob', ciel: 'kamenna_sekera', pocet: 1, odmena: [['drevo', 4]] },
    { id: 'k1_drevo', text: 'Nazbieraj 10 kusov dreva', preco: 'Drevo treba na oheň hneď a na lodenicu o chvíľu.', tip: 'Vezmi sekeru do ruky (1–8) a udieraj do paliem.', typ: 'mat', ciel: 'drevo', pocet: 10, odmena: [['vlakno', 3]] },
    { id: 'k1_ohen', text: 'Postav táborák', preco: 'Oheň ťa v noci zahreje, vysuší a upečie jedlo.', tip: 'Stlač B → Tábor → Táborák (5 kameňov, 2 drevá, 2 palice). Namier na zem a klikni. Palice ležia pod stromami, šípka ukáže, čo ti chýba. Alebo zapáľ staré ohnisko pri vraku (2 drevá).', treba: [['kamen', 5], ['palica', 2]], typ: 'ohen', pocet: 1, odmena: [['drevo', 4]] },
    { id: 'k1_upec', text: 'Upeč niečo na táboráku', preco: 'Upečené jedlo zasýti viac ako surové.', tip: 'Na pláži dobehni kraba a stlač E. Pri horiacom ohni ho cez E položíš piecť a upečeného zoberieš. Vyhasnutý oheň zapáliš drevom (E).', kde: 'ohen', typ: 'upec', pocet: 1, odmena: [['kokos', 2]] },
    { id: 'k1_zjedz', text: 'Najedz sa alebo sa napi', preco: 'Keď si sýty a napitý, zdravie sa ti samo dopĺňa.', tip: 'Vyber jedlo v lište a stlač F. Kokos zaženie aj smäd.', typ: 'zjedz', pocet: 1, odmena: [['banan', 2]] },
    { id: 'k1_bambus', text: 'Dovez 12 bambusu zo Šumivého hája', preco: 'Z bambusu je lodenica aj sťažeň. Bez nich sa z domovských ostrovov nedostaneš a bambus inde nerastie.', tip: 'Kanoe čaká na vode pri štarte: E nastúpiš, W pádluješ, A a D zatáčaš. Pri brehu spomaľ. Bambus rež sekerou. Vezmi so sebou aj 6 kameňov a drevo, zídu sa na lodenicu.', typ: 'mat', ciel: 'bambus', pocet: 12, kde: 'sumivy_haj', odmena: [['vlakno', 6], ['list', 6]] },
    { id: 'k1_lodenica', text: 'Postav lodenicu', preco: 'Len v lodenici sa dajú lode vylepšovať a stavať.', tip: 'B → Tábor → Lodenica. Namier na breh pri vode a klikni, pokojne aj tu na háji. Šípka vedie k tomu, čo ti ešte chýba.', treba: [['kamen', 6], ['drevo', 20]], typ: 'lodenica', pocet: 1, odmena: [['list', 6], ['drevo', 6]], ak: 'k1_kanoe' },
    { id: 'k1_kanoe', text: 'Daj svojmu kanoe plachtu', preco: 'S plachtou ťa ťahá vietor a kanoe zvládne aj vlny v 2. pásme.', tip: 'Keď máš suroviny, nastúp do kanoe a šípka ťa dovedie k lodenici. Pri nej stlač E a vyber Kanoe II. Na vode drž Shift: plachta je hore, kým ho držíš.', treba: [['drevo', 10]], typ: 'lod', ciel: 2, pocet: 1, kde: 'lodenica', odmena: [['vlakno', 6], ['musla', 2]] },
    { id: 'k1_zbran', text: 'Vyrob si bambusový oštep', preco: 'Maják stráži obrovský krab. Oštep ho zraní oveľa viac ako sekera a dočiahneš ním z diaľky.', tip: 'Tab → Výroba → Nástroje: 2 bambusy a 1 vlákno. Dva oštepy sú istejšie, jeden sa časom opotrebuje.', typ: 'vyrob', ciel: 'bambusova_ostep', pocet: 1, odmena: [['kokos', 3]], ak: 'k1_majak' },
    { id: 'k1_majak', text: 'Doplávaj k prvému majáku', preco: 'Maják kedysi krotil búrky. Ak ho opravíš, more sa v okolí upokojí.', tip: 'Stojí na Strážnej skale na východe. Vezmi si oštep a aspoň päť kusov pečeného jedla. Surové zasýti, ale nehojí.', typ: 'majak_blizko', ciel: 1, pocet: 1, odmena: [['palica', 4]] },
    { id: 'k1_krab', text: 'Poraz Obrovského kraba', preco: 'Stráži maják a jeho srdce je jediné, čo dokáže zažať lampu.', tip: 'Bodaj oštepom (Tab → Výroba: 2 bambusy, 1 vlákno) a hneď cúvni. Keď zdvihne klepeto, uhni, svietiaci kĺb bolí dvakrát viac. Pred dupnutím odbehni z červeného kruhu. Pečené jedlo hojí (F).', typ: 'zabi', ciel: 'obrovsky_krab', pocet: 1, odmena: [['banan', 4]] },
    { id: 'k1_zapal', text: 'Oprav a zapáľ prvý maják', preco: 'More sa upokojí a pri majáku sa zobudíš, keby si omdlel.', tip: 'E pri päte veže vloží, čo máš pri sebe, aj po častiach. Stromy rúb sekerou, skaly krompáčom (Tab → Výroba).', typ: 'majak', ciel: 1, pocet: 1, odmena: [['vlakno', 8], ['kamen', 8]] },
  ] },
  { id: 'k2', meno: 'Močiare predkov', ciel: 'Zapáľ druhý maják a prestav kanoe na ďalekú cestu.', cesta: ['Hlina z Hliniska', 'Živica z Džungle predkov', 'Maják v Krokodílom močiari', 'Veľké kanoe (III)'],
    popis: 'Maják svieti a more je pokojnejšie. Na západe a severe ležia mangrovové močiare a džungľa so starými ruinami. V kanáloch číha niečo väčšie ako krab.', ulohy: [
    { id: 'k2_hlina', text: 'Preplav sa na Hlinisko a vykop 22 hliny', preco: 'Je to prvá zastávka na ceste k druhému majáku: 10 hliny pôjde naň, 6 na pec a 6 na väčšie kanoe. Inde nie je.', tip: 'Je na Hlinisku, na juhu domovských ostrovov. Krompáčom ide rýchlejšie. Čo sa nezmestí do batoha, daj do skladu lode (R).', typ: 'mat', ciel: 'hlina', pocet: 22, kde: 'hlinisko', odmena: [['kamen', 6]] },
    { id: 'k1_ponk', text: 'Postav ponk', preco: 'Pri pracovnom stole vyrobíš lepšie zbrane, aj z trofejí po krabovi.', tip: 'B → Tábor: 6 dreva, 3 kamene, 2 vlákna. Postav ho pokojne hneď tu.', typ: 'postav', ciel: 'ponk', pocet: 1, odmena: [['kamen', 4]], ak: 'k1_kyj' },
    { id: 'k1_kyj', text: 'Vyrob Klepetový kyj', preco: 'Krokodíl v močiari má hrubú kožu, so sekerou naňho nechoď.', tip: 'Pri ponku: Tab → Výroba → Nástroje. Klepeto a pancier máš z Obrovského kraba.', typ: 'vyrob', ciel: 'klepetovy_kyj', pocet: 1, odmena: [['vlakno', 4], ['drevo', 4]] },
    { id: 'k2_pec', text: 'Postav kamennú pec', preco: 'Upečie viac jedla naraz a dážď ju neuhasí.', tip: 'B → Tábor: 10 kameňa, 6 hliny, 2 drevá. Postav ju pokojne hneď tu.', typ: 'postav', ciel: 'kamenna_pec', pocet: 1, odmena: [['drevo', 10]] },
    { id: 'k2_upec', text: 'Priprav si zásobu: upeč spolu 3 jedlá', preco: 'Čaká ťa dlhá plavba a ťažký súboj. Sýty sa hojíš sám.', tip: 'Ráta sa aj to, čo si upiekol predtým.', typ: 'upec', pocet: 3, odmena: [['vlakno', 8]] },
    { id: 'k2_pasmo', text: 'Doplávaj do Džungle predkov', preco: 'Leží už v 2. pásme. Len tam rastie gumovník so živicou.', tip: 'Drž sa šípky na sever. Potrebuješ kanoe s plachtou, slabšie tam vlny zalejú.', typ: 'pasmo', ciel: 2, pocet: 1, kde: 'dzungla_predkov', odmena: [['vlakno', 6]] },
    { id: 'k2_zivica', text: 'Získaj 12 kusov živice', preco: '8 drží trámy majáka a 4 utesnia trup väčšieho kanoe.', tip: 'Dáva ju gumovník: najprv E, potom ho zotni sekerou. Ďalších 8 bude neskôr treba na dvojtrup, tak si ich môžeš vziať rovno.', typ: 'mat', ciel: 'zivica', pocet: 12, kde: 'dzungla_predkov', odmena: [['kamen', 6]] },
    { id: 'k2_majak', text: 'Doplávaj k druhému majáku', preco: 'Hlinu aj živicu máš. Na opravu treba ešte 15 dreva, to nasekáš aj v močiari. Ostáva zistiť, kto maják stráži.', tip: 'Stojí v Krokodílom močiari, drž sa šípky. Vezmi si Klepetový kyj, oštep strážcu len poškriabe. Pozor, keď prídeš k veži.', typ: 'majak_blizko', ciel: 2, pocet: 1, odmena: [['banan', 4]] },
    { id: 'k2_krokodil', text: 'Poraz Prastarého krokodíla', preco: 'Bez jeho srdca druhá lampa nezažne.', tip: 'Klepetový kyj zraní trikrát viac než oštep. Keď krokodíl otvorí papuľu a zažltne, uhni do strany a udri, kým oddychuje.', typ: 'zabi', ciel: 'obrovsky_krokodil', pocet: 1, odmena: [['vlakno', 6], ['drevo', 6]] },
    { id: 'k2_zapal', text: 'Oprav a zapáľ druhý maják', preco: 'Upokojí sa aj more v močiaroch.', tip: 'E pri päte veže: 15 dreva, 8 živice, 10 hliny a srdce strážcu.', typ: 'majak', ciel: 2, pocet: 1, odmena: [['vlakno', 8], ['kamen', 8]] },
    { id: 'k2_lod', text: 'Prestav kanoe na Veľké kanoe (III)', preco: 'K sopkám je ďaleko a vlny sú tam vyššie. Kanoe s jednou plachtou by zaliali.', tip: 'V lodenici (E): drevo, bambus, vlákno, list, 6 hliny a 4 živice.', typ: 'lod', ciel: 3, pocet: 1, kde: 'lodenica', odmena: [['kokos', 4]], ak: 'k3_pasmo' },
    { id: 'k2_brnenie', text: 'Vyrob si bambusový pancier', preco: 'Jaštery pri sopkách ti jednou ranou zoberú štvrtinu zdravia, ich predok tretinu.', tip: 'B → Tábor → Zbrojnica (8 dreva, 4 palice, 4 vlákna). Pri nej Tab → Výroba → Výstroj: 6 bambusu a 4 vlákna. Oblečieš ho v batohu, prilba, nohavice a čižmy chránia ešte viac.', typ: 'vyrob', ciel: 'bambusovy_pancier', pocet: 1, odmena: [['bambus', 6], ['vlakno', 4]], ak: 'k3_pasmo' },
  ] },
  { id: 'k3', meno: 'Ohnivé ostrovy', ciel: 'Zapáľ tretí maják a postav loď, ktorá zvládne búrky.', cesta: ['Ohnivá hora', 'Obsidiánový meč', 'Dielňa predkov a tretí maják', 'Dvojtrup (IV)'],
    popis: 'Ďaleko na východe dymia sopky. Čierne sklo z nich je ostrejšie ako čokoľvek, čo máš, a dá sa ním vydlabať poriadny trup.', ulohy: [
    { id: 'k3_pasmo', text: 'Doplávaj k Ohnivej hore', preco: 'Pod sopkou stojí tretí maják.', tip: 'Plav na východ. Potrebuješ aspoň Veľké kanoe (III).', typ: 'pasmo', ciel: 3, pocet: 1, kde: 'ohniva_hora', odmena: [['vlakno', 6]] },
    { id: 'k2_obsidian', text: 'Získaj 5 kusov obsidiánu', preco: 'Zo sopečného skla je najlepší meč. Treba ho aj na maják a na loď.', tip: 'Čierne lesklé kamene na Ohnivej hore rozbíjaj krompáčom.', typ: 'mat', ciel: 'obsidian', pocet: 5, kde: 'ohniva_hora', odmena: [['kamen', 6]] },
    { id: 'k3_dielna', text: 'Postav kamennú dielňu', preco: 'Obsidián sa inde opracovať nedá.', tip: 'B → Tábor: 14 kameňa, 6 dreva, 4 vlákna.', typ: 'postav', ciel: 'kamenna_dielna', pocet: 1, odmena: [['drevo', 6]] },
    { id: 'k2_mec', text: 'Vyrob obsidiánový meč', preco: 'Lávové jaštery majú tvrdé šupiny.', tip: 'Pri kamennej dielni polož na rohož 1 drevo, 5 obsidiánu a 3 vlákna.', typ: 'vyrob', ciel: 'obsidianovy_mec', pocet: 1, odmena: [['bambus', 6]] },
    { id: 'k2_jastery', text: 'Poraz 3 lávové jaštery', preco: 'Vyskúšaj si meč, kým stretneš ich predka.', tip: 'Uhýbaj počas ich nápřahu.', typ: 'zabi', ciel: 'lavovy_jaster', pocet: 3, kde: 'ohniva_hora', odmena: [['jasterie_supiny', 2], ['kamen', 4]] },
    { id: 'k3_obor', text: 'Poraz Pradávneho lávového jaštera', preco: 'Jeho srdce zažne maják a jeho žiar oživí dielňu predkov.', tip: 'Spí v láve na hornej terase Dielne predkov a zobudí sa, keď prídeš hore. Choď tam zdravý a najedený. Bi ho po útoku, pred skokom a kruhom na zemi odbehni pozdĺž terasy. Klepetový kyj ho omráči.', typ: 'zabi', ciel: 'lavovy_obr', pocet: 1, kde: 'dielna', odmena: [['banan', 4]] },
    { id: 'k3_zapal', text: 'Oprav a zapáľ tretí maják', preco: 'Upokojí more okolo sopiek.', tip: 'E pri päte veže: 20 obsidiánu, 20 kameňa, 10 síry a srdce strážcu. Síra je na Sírnych prameňoch neďaleko. Odlož si 6 obsidiánu na loď.', typ: 'majak', ciel: 3, pocet: 1, odmena: [['vlakno', 8], ['kamen', 8]] },
    { id: 'k3_lod', text: 'Postav Dvojtrupovú plachetnicu (IV)', preco: 'Za sopkami sú Búrkové útesy. Kanoe s jedným trupom tam prevráti prvá búrka, dva trupy držia lepšie.', tip: 'V lodenici (E): 40 dreva, 20 bambusu, 25 vlákna, 20 listov, 8 živice z Džungle predkov a 6 obsidiánu. Čo neunesieš, daj do skladu lode (R).', typ: 'lod', ciel: 4, pocet: 1, kde: 'lodenica', odmena: [['kokos', 4]], ak: 'k7_pasmo' },
  ] },
  { id: 'k7', meno: 'Búrkové útesy', ciel: 'Dostaň sa cez krakena k jedinej ceste von zo súostrovia.', cesta: ['Prístav stroskotancov', 'Krakenov kotol', 'Štvrtý maják', 'Prieliv do Hmly'],
    popis: 'Okolo celého súostrovia je bariéra útesov. Jediný prieliv von vedie cez Krakenov kotol a ten stráži kraken. Uviazli tu aj piráti, a tí majú loď s delami.', ulohy: [
    { id: 'k7_pasmo', text: 'Doplávaj k Búrkovým útesom', preco: 'Jediná cesta domov vedie tadiaľto.', tip: 'Prístav stroskotancov na východe je bezpečné prvé pristátie. Daj pozor na skaly tesne pod hladinou.', typ: 'pasmo', ciel: 4, pocet: 1, kde: 'pristav_stroskotancov', odmena: [['kokos', 4]] },
    { id: 'k7_zub', text: 'Nájdi pirátsku osadu Čierny zub', preco: 'Na krakena potrebuješ loď s delami a jediná kotví u pirátov.', tip: 'Dovnútra sa dá silou alebo v prestrojení. O prestrojení vie viac preživší na Slanom Brode, ďaleko na západe pásma.', typ: 'blizko', ciel: [5280, -780, 700], pocet: 1, odmena: [['sipka', 6]] },
    { id: 'k7_kraken', text: 'Poraz krakena', preco: 'Stráži prieliv a jeho srdce patrí do štvrtého majáka.', tip: 'Najprv získaj pirátsku loď s delami, postup je v kapitole Pirátska pevnosť (J). Kraken spí v strede Krakenovho kotla. Strieľaj na chápadlá, potom na hlavu.', typ: 'zabi', ciel: 'kraken', pocet: 1, kde: 'krakenov_kotol', odmena: [['zlata_minca', 5]] },
    { id: 'k7_zapal', text: 'Oprav a zapáľ štvrtý maják', preco: 'Prieliv von je už voľný. Keď maják zasvieti, zoslabnú aj búrky.', tip: 'E pri päte veže: 30 kameňa, 30 dreva, 5 perál a srdce strážcu. Perly sú v Perlovej lagúne.', typ: 'majak', ciel: 4, pocet: 1, odmena: [['zlata_minca', 10]] },
    { id: 'k7_hmla', text: 'Preplav Prielivom do Hmly', preco: 'Ďaleko na východe v Hmle bliká svetlo. Niekto ti odpovedá.', tip: 'Dopádluj z lagúny Kotla k bráne na východe, za ňou ťa chytí silný prúd. Na cestu si zober vodu a jedlo.', typ: 'blizko', ciel: [6650, 799, 160], meno: 'Prieliv do Hmly', pocet: 1, odmena: [['perla', 3]] },
  ] },
  { id: 'k4', meno: 'Lovec', volna: true, ciel: 'Nauč sa loviť zďaleka.', popis: 'Kameň, prak, luk a fúkačka – naučíš sa loviť zďaleka. Úlohy plníš popri príbehu, v ľubovoľnom poradí.', ulohy: [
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
  { id: 'k5', meno: 'Pirátska pevnosť', volna: true, odhal: { x: 5280, z: -780, r: 950 }, ciel: 'Získaj pirátsku loď s delami a poraz s ňou krakena.',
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
    { id: 'k5_kotol', text: 'Vyplávaj do Krakenovho kotla', tip: 'Laguna asi 1,6 km južne od pevnosti. Kraken spí v jej strede. Najprv loď oprav (G) a vezmi si aspoň 20 dreva a 10 vlákna, trup budeš opravovať aj počas boja.', typ: 'blizko', ciel: [5450, 800, 350], pocet: 1, odmena: [['delova_gula', 6]] },
    { id: 'k5_kraken', text: 'Poraz krakena', tip: 'Posádka obsluhuje delá: najprv chápadlá, potom hlava. Pri víre drž loď mimo stredu.', typ: 'zabi', ciel: 'kraken', pocet: 1, odmena: [['zlata_minca', 15]] },
  ] },

  // Infiltracia Cierneho zuba (PLAN_INFILTRACIA.md): objavi sa na Slanom Brode (`odhal`). Ulohy plnia casti hry cez udalost
  // `lov` { typ: 'infiltracia', id } (viz hlas v ulohy.js): prezivsi, prevlek (B); brana (C); praca, krcma (D); sabotaz, noc (E); utek (F).
  { id: 'k6', meno: 'Infiltrácia', volna: true, odhal: { x: -4490, z: 180, r: 900 }, ciel: 'Dostaň sa medzi pirátov v prestrojení a zachráň zajatcov.',
    popis: 'Na Slanom Brode sa skrýva preživší z Lastovičky – lode, ktorú piráti zviedli falošným svetlom na útesy. Jeho kamaráti sedia v klietkach v Čiernom zube a piráti ich chcú pri splne nakŕmiť krakenovi.<br><br>' +
      'Hlavná zbraň tentoraz nie je šabľa: <b>prevlek mŕtveho piráta a jeho verbovací list</b> ťa dostanú cez bránu. V osade sa správaj ticho, robí si prácu a počúvaj v krčme – a keď príde noc pred obetou, vieš, čo robiť.',
    ulohy: [
    { id: 'k6_prezivsi', text: 'Nájdi preživšieho z Lastovičky', tip: 'Skrýva sa na Slanom Brode, v rokline cez západný hrebeň, na čiernej pláži pri ohníku (strážna vatra a hroby sú na severe).', typ: 'infiltracia', ciel: 'prezivsi', pocet: 1, odmena: [['rum', 1]] },
    { id: 'k6_prevlek', text: 'Obleč pirátsky prevlek', tip: 'Šatku, vestu a nohavice nasadíš v batohu (Tab): ťahaj na postavu alebo pravý klik. Verbovací list prečítaš na F.', typ: 'infiltracia', ciel: 'prevlek', pocet: 1, odmena: [['uspavaci_prasok', 1]] },
    // ---- placeholdery pre dalsie casti (C-F) ----
    { id: 'k6_brana', text: 'Dostaň sa do osady ako nováčik', tip: 'Strážca pri bráne chce vidieť verbovací list. Bez prevleku ťa nepustí.', typ: 'infiltracia', ciel: 'brana', pocet: 1, odmena: [['zlata_minca', 2]] },
    { id: 'k6_praca', text: 'Odpracuj prácu pre pirátov', tip: 'Sudy do skladu, hliadka na hradbe, jedlo pre väzňov… každá práca zvýši tvoj Kryt.', typ: 'infiltracia', ciel: 'praca', pocet: 1, odmena: [['zlata_minca', 2]] },
    { id: 'k6_obeta', text: 'Zisti, kedy je obeta krakenovi', tip: 'Večer sa v krčme rozpráva všeličo.', typ: 'infiltracia', ciel: 'obeta', pocet: 1, odmena: [['zlata_minca', 2]] },
    { id: 'k6_sabotaz', text: 'Priprav aspoň jednu sabotáž', tip: 'Rob to, keď sa nikto nedíva (krčmár ide spať okolo tretej v noci). Uspávací prášok do rumu, mokrý prach v zbrojnici, zaklinené delo… viac príprav = ľahšia noc.', typ: 'infiltracia', ciel: 'sabotaz', pocet: 1, odmena: [['zlata_minca', 3]] },
    { id: 'k6_noc', text: 'Prežiješ noc pred obetou', tip: 'Zaútoč skôr, než piráti odvedú zajatcov k Kotlu.', typ: 'infiltracia', ciel: 'noc', pocet: 1, odmena: [['zlata_minca', 5]] },
    { id: 'k6_utek', text: 'Uteč z pásma Čierneho zuba živý', tip: 'Jediná cesta von vedie cez Krakenov kotol.', typ: 'infiltracia', ciel: 'utek', pocet: 1, odmena: [['zlata_minca', 5]] },
  ] },
];
