# 🧭 STAV projektu Súostrovie
*Nástenka. Vedie ju Veliteľ, robotníci ju upravujú na konci svojej práce. Pravidlá: `CLAUDE.md` → „Organizácia práce“.*
*Naposledy upravené: 23. 12. 2026*

## 🧭 Kam písať
Všetky nápady, chyby a požiadavky píš do pripnutej session **🧭 Veliteľ**. Robotníci bežia skryto pod ním.

## ⚙️ Beží teraz (max 3)
| Robotník | Čo robí | Vetva |
|---|---|---|
| Veliteľ + „Hráč“ | **Slepé hranie (zadanie 23. 12., Maroš je preč a v noci spí, nič sa ho nepýtať):** nová session bez akýchkoľvek info o hre ju hrá na webe ako bežný hráč, bez dev konzoly, kódu a súborov; keď si nevie rady, prestane; píše report. Hráč = subagent `Explore` (Sonnet; nevidí CLAUDE.md, nesmie zapisovať), zadanie `D:/Hranie/zadanie-hraca.md`, hrá na karte tab-1; po zastávke pošle report, Veliteľ ho uloží do `D:/Hranie/report-<kolo>-<časť>.md` a pokračuje cez SendMessage. **Stav 4:05:** 10. report opravený (`report-2-10.md`: prúd v paneli vetra, brázda, voda v trupe, lišta bossa, odtláčanie lode). Hráč stojí v Krokodílom močiari pri 2. majáku a ČAKÁ na pokyn k 11. časti (krokodíl, maják, dielňa): poslať po obnove limitu o 4:20. **Predtým 0:25:** 2. report opravený (lodenica, noc na mori, minimapa; `report-2-2.md`), hráč hrá 3. časť (plachta, strážca, pásmo 2), čaká sa na `report-2-3`; denník `2026-12-24.md` založený. **Predtým 0:00:** 1. report 2. kola prišiel (`report-2-1.md`, dole v ňom stav opráv), opravené v commitoch 5f6f4a3, 40fc59b a ďalších; hráč hrá 2. časť od 23:52, čaká sa na `report-2-2`. **Predtým 23:36:** 2. kolo beží od 23:24 (nový hráč, subagent `a3c731454e96e3735`, prázdny slot na 127.0.0.1:8125, karta tab-1), čaká sa na jeho 1. report → uložiť ako `report-2-1.md`. Veliteľ medzitým prešiel všetky ostrovy (`hra.foto('ostrovy'|'ostrovy_zapad'|'ostrovy_noc'[, id])`, nálezy a opravy v `D:/Hranie/vizual-2.md`, commity 7f2b107 a 52f4676: prúdy, balvany, kríky, pena, dym, prechod piesok/tráva, sieť na dne, svietiace skaly, loď vo vlnách). Zostáva: animácie po snímkach, opravy z reportu, denník `2026-12-24.md`, ranná správa. **Predtým 22:40:** 1. kolo ukončené (9 častí v `D:/Hranie`): hráč prešiel od začiatku po prvého bossa, maják 1 nezapálil (drevo 11/20), opravy na webe, denník zapísaný. **Pre 2. kolo zapísané vizuálne podozrenia:** hranaté štvorce na vode v Krakenovom kotli, žlté čiary odleskov v plytčine ráno, zelené fľaky na prechode pláž/tráva, ostrý prechod skala/tráva na útesoch Strážnej skaly. Hráč hrá od 19:30 na **http://127.0.0.1:8125/?krok** (server „hra“ z `D:/Hra`, bez cache, vlastné uloženia; web mu dával 10 min staré súbory). Preto počas jeho hrania nenechávaj kód v `D:/Hra` rozbitý. 2. kolo nech ide tiež tam, v prázdnom slote (slot 1 nemazať). **1. kolo 23. 12. o 18:20** (po resete 5 h limitu): po pásme 1 pozrieť report, doladiť zadanie/kritickosť hráča, nechať hrať ďalej, potom Veliteľ opraví, čo report našiel. **2. kolo v noci po ďalšom resete** (~23:20) s novým hráčom a novým zadaním, znova opraviť, push. **Maroš 23. 12. o 21:50 k 2. kolu:** veľa nálezov z 1. kola sú chyby hráča, ktorý neplánuje (stroskotá, je smädný, hladný) – tie hre nepripisovať a neopravovať. 2. kolo zamerať na **vizuálne a kozmetické chyby, na to, či hra dáva zmysel, na pocit z hrania a na bugy**. Zadanie je už prepísané. Pohyb hráč nevidí (hra stojí medzi ťahmi), preto Veliteľ po jeho hraní sám prejde ostrovy cez `hra.foto` vo dne, pri západe a v noci a pozrie animácie po snímkach. Pri triedení: opraviť len to, na čo by narazil aj rozumný hráč. Ráno správa Marošovi: výsledky oboch kôl, opravy, čo je na ňom | `main` |

## 👉 Čaká na teba
- **Vyskúšaj v hre:** nový úvod, Denník a lode. Najlepšie **nová hra v prázdnom slote** (stará hra ide ďalej tiež). Sleduj, či vždy vieš, čo robiť, prečo a kam. V lodenici (E) si pozri Cesta ďalej a Vylepšenia. Zlúčené 22. 12.
- **Vyskúšaj v hre:** Infiltrácia F – útek a hľadanosť. Konzola `hra.infiltracia().skok('nahanacka')` (ukradnutá loď, 3 hviezdy, člny za tebou; skús zísť od kormidla k hlavnému stožiaru a drž **E** = obchodná vlajka, z diaľky ťa nespoznajú), `'kotol'` (kraken + kapitán v člne; `hra.kraken().zabi()` = kapitán uteká), `'utek'` na novej hre (laná a kotva pri móle). Zlúčené 17. 12.
- **Vyskúšaj v hre:** s nenabitou pištoľou pri lodi stlač **R** (nabije; po nabití R otvorí sklad). Polož vec (**Z**) pred dvere a stlač **E** – najprv ju zdvihne, druhé E otvorí dvere. Zlúčené 17. 12.
- **Vyskúšaj v hre:** Infiltrácia E – sabotáže (drž **E**: prášok do rumu v krčme, vedro zo studne do sudov s prachom, zakliniť delo, lampa na brehu pri ústí kanála) a noc obety na spln (čln so zajatcom: drž E pri ňom = záchrana). Konzola `hra.infiltracia().skok('sabotaz')`, `'prach'`, `'svetlo'`, `'obeta'`, `'noc'`. Zlúčené 17. 12.
- **Vyskúšaj v hre:** v silnom prúde zakormiduj **A** alebo **D** provou von a pádluj (alebo plachta po vetre) – za ~4–5 s si vonku. **K** spustí kotvu (loď stojí, pomaly sa natočí proti prúdu), **K** ju zdvihne. Kotva dosiahne dno do **32 m** (pri pôvodných 25 m by nefungovala na 2/3 prúdov) – ak chceš inú hĺbku, napíš. Zlúčené 17. 12.
- **Vyskúšaj v hre:** Infiltrácia D – po prijatí stlač E pri Kvartirmajstrovi Hákovi (za bránou citadely, žltá značka) a vyber prácu; večer od 19:00 sa zastav v krčme (spev, kapitán ohlási obetu). Skratky v konzole: `hra.infiltracia().skok('praca1')` … `'praca4'`, `'krcma'`. Zlúčené 17. 12.
- **Vyskúšaj v hre:** stlač **F1** (ťahák kláves pre to, čo práve robíš: pešo, v lodi, so zbraňou) a pozri Esc → Nastavenia → Ovládanie. Nová oprava: s otvoreným skladom lode už E nevysadí z lode. Zlúčené 17. 12.
- **Vyskúšaj v hre:** Infiltrácia C – na Slanom Brode si od Matúša vezmi prevlek a list, obleč všetky 3 kusy, dopláva do Čierneho zuba a pri bráne citadely stlač E pri stráži → ukáž list. Sleduj Kryt hore (nebehaj, schovaj zbraň, nechoď do kapitánovej veže), v noci si ľahni na palandu v kasárňach. Skratka: konzola `hra.infiltracia().skok('brana')`. Zlúčené 16. 12.
- **Vyskúšaj v hre:** Čierny zub – domy (krčma, sklad): sudy, vedrá, fľaše a hrnce majú byť celé aj pri otáčaní kamery, tráva nepresvitá cez podlahu; otvorenou bránou pevnosti vidno na nádvorie a dá sa prejsť. Zlúčené 16. 12.
- **Zmeraj FPS** na svojom PC na Čiernom zube (F2 ukáže FPS) a napíš číslo Veliteľovi.
- **Otázka pre teba:** po zapálení majáka 4 je panel úlohy **prázdny**, príbeh skončí bez slova. Prieliv do Hmly je voľný, ale hra nepovie, čo ďalej. Čo tam má byť?
- **Otázka pre teba:** cesta na Slaný Brod po prevlek a späť je asi 22 minút plavby. Nechať, alebo dať preživšieho bližšie?
- **Otázka pre teba:** kraken po odseknutí chápadiel padol za 36 s (pálil som zblízka). Je to málo?
- **Otázka pre teba:** noc som 23. 12. trochu zosvetlil (slepý hráč v čiernej noci nenašiel vlastný oheň). Sedí ti tak? (`pocasie.js`, `jas = 0.25`)
- **Otázka pre teba:** aký je cieľ pásma 4 a na čo bude zlato? (lepšia loď, posádka, Priateľský prístav H…)
- **Vyskúšaj v hre:** novú oblohu (hviezdy, večernica, tieň Zeme, mesiac podľa fázy, červánky). Zlúčené 16. 12.

## 📋 Ďalej v pláne (Veliteľ spúšťa po jednom, max 3 naraz)
0. **Vzhľad, čo ostal z dohrávania.** Už vidno na záberoch: zvislý šev v búrkovej stene na západe (`pocasie.js`, `atan` v oblakoch) · pruhy peny na prúde sú veľmi široké s ostrými hranami · vnútra domov v Čiernom zube sú bledé a ploché · osada má najmenej FPS (34 v paneli).
   Neoverené po vlne 3: výstrel z dela do člna, streľba posádky a mokrý prach v boji (E).
1. **Infiltrácia vlna 3** (po C): D a E sú hotové (zlúčené 17. 12.), vlna 3 uzavretá.
2. **Infiltrácia vlna 4:** F je hotová (zlúčená 17. 12.)
3. ~~Infiltrácia vlna 5: G · Prehratie celého oblúka~~ hotové 23. 12. (spolu s dohrávaním)
4. Neskôr: H · Priateľský prístav (osada po víťazstve)
5. **Osada – drobnosti** (jeden robotník, po nábytku): sieť pirátov hlási 67 zlých hrán (`hra.pirati().siet()`) · nikto nevyskúšal paľbu z fortu na loď · kamenné cesty z diaľky miznú. Odovzdania O/A–E sú v shared notes session Piráti 2.0.

## 💤 Odložené (nezlúčené staré vetvy, nič sa nestratilo)
- `claude/panel-uloh-93e43b` (11. 12.): panel so šípkou je už v hre; ostali nepoužité nápovedy krokov pri dielni, bossoch a krakenovi (`napoveda_miest.js`)
- `claude/relaxed-hawking-f11873` (2. 12.): vodopád zo Záhrady strážcov z Blenderu
- `claude/zbrojnica-sklad-aac28c` (1. 12.): starší pokus o Zbrojnicu (zrejme nahradený tým, čo je v main)

## ✅ Hotové posledné dni
- 23. 12.: **Celá hra prejdená od novej hry po maják 4**, vyše 20 opráv (loď sa priväzuje, zobudíš sa pri nej, prevlek v lodi, útek s námorníkmi, výhra nad krakenom po načítaní…). Podrobne `dennik/2026-12-23.md`
- 22. 12.: Nový úvod, Denník s dôvodmi a šípkou, kapitola Búrkové útesy, jedna rada lodí v lodenici
- 17. 12.: Infiltrácia F – hľadanosť, naháňačka hliadkovými člnmi, vlajka, kapitán pri krakenovi
- 17. 12.: Klávesy – nenabitá zbraň si R berie na nabitie, jedno E spraví jednu vec, v dielni Q mení len formu
- 17. 12.: Infiltrácia E – sabotáže, noc obety s krakenom, noc útoku podľa prípravy
- 17. 12.: More – z morského prúdu sa dá vyplávať (A/D + pádlo alebo plachta) a nová kotva na klávese K
- 17. 12.: Infiltrácia D – 4 práce pre nováčika, krčma večer a ohlásenie obety
- 17. 12.: Prehľad kláves – úplný zoznam v Esc → Ovládanie, ťahák F1, E pri otvorenom okne už nič nerobí vo svete
- 16. 12.: `hra.foto()` – sessions si hru fotia na disk a pozerajú (sady osada, more, štart); vizuálna práca bez záberov pred/po nie je hotová
- 16. 12.: Infiltrácia C – prevlek a Kryt (brána citadely s listom/heslom, režim nováčik, Kryt v HUD, vyháňanie zo zakázaných miest, noc v kasárňach)
- 16. 12.: Čierny zub F – nábytok už nemizne (obojstranný materiál rekvizít), brána pevnosti bez steny za ňou
- 16. 12.: Čierny zub E – podlahy domov bez presvitajúcej trávy (zostáva: kamenné cesty z diaľky čiastočne miznú v teréne)
- 16. 12.: Deň a noc krok 1 (plynulý) + krok 2 (obloha) · Infiltrácia A (telá, stopy) a B (príbeh, prevlek) · M7 bariéra a Prieliv do Hmly
- 15. 12.: Čierny zub O1–O7 (osada, budovy, rekvizity, pevnosť s delami) · mušketa a pištoľ · optimalizácia FPS
- Staršie: `dennik/`
