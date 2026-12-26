# 🧭 STAV projektu Súostrovie
*Nástenka. Vedie ju Veliteľ, robotníci ju upravujú na konci svojej práce. Pravidlá: `CLAUDE.md` → „Organizácia práce“.*
*Naposledy upravené: 24. 12. 2026*

## 🧭 Kam písať
Všetky nápady, chyby a požiadavky píš do pripnutej session **🧭 Veliteľ**. Robotníci bežia skryto pod ním.

## ⚙️ Beží teraz (max 3)
| Robotník | Čo robí | Vetva |
|---|---|---|
| Veliteľ | **Grafika z videa o three.js (26. 12., zadanie prišlo z iného Marošovho chatu, má byť lacné).** Zistené: kaustiky na dne (`svet.js`, `more.js`) a lom vody (`ocean.js`) už v hre sú, nerobiť znova. **Maroš 26. 12.: spustiť až po 21:00 (reset limitu), automaticky, cez subagenta `robotnik`.** Kód ešte nezmenený, celé zadanie je v `D:/Hranie/zadanie-grafika.md`. Návrh: **1. lúče slnka** v `grafika.js` = prechod v štvrtinovom rozlíšení, z hĺbky textúry `podvod` (obloha = hĺbka 1) radiálne rozmazanie k slnku na obrazovke, pripočíta sa v `grad`; len keď je slnko pred kamerou a nízko alebo za korunami, v daždi a v noci nie. **2. presvitanie** listov (`material()` v `svet/modely.js`: protisvetlo pridané k emissive), plachiet (`kanoe.js`, `lod_piratska.js` `platnoMat`) a lampášov (`osada_veci.js`). Oboje pole v `KVALITY` (`vykon.js`): nízka vypnuté, stredná/vysoká zapnuté, a vypínač `hra.vykon('vyp', …)`. **3. ambient occlusion** len ak ostane rozpočet a len pre „vysoká“. Hotovo = zábery pred/po (`hra.foto('porovnaj', …)`), `await hra.vykon('miesta')` pred/po do denníka, push, správa Marošovi (čo pribudlo, kde pozrieť, koľko stojí výkonu). Nerobiť: stromy s vetvami, procedurálne budovy, PBR textúry, padajúce lístky, filmový finiš. | main |

## 👉 Čaká na teba
- **Vyskúšaj v hre (24. 12.):** súboj s Prastarým krokodílom s Klepetovým kyjom. Slepý hráč ho neporazil, ale hral na ťahy, takže či je boj férový, posúdiš len ty. Pozri aj noc na ostrove, či nie je zem príliš tmavá.
- **Vyskúšaj v hre (24. 12.):** dlhú plavbu (delfíny, veľryba, trosky, fľaše s listami) a po štvrtom majáku plavbu Prielivom do Hmly, kde je teraz záver prvej časti.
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
- **Otázka pre teba:** cesta na Slaný Brod po prevlek a späť je asi 22 minút plavby. Nechať, alebo dať preživšieho bližšie?
- **Otázka pre teba:** kraken po odseknutí chápadiel padol za 36 s (pálil som zblízka). Je to málo?
- **Otázka pre teba:** aký je cieľ pásma 4 a na čo bude zlato? (lepšia loď, posádka, Priateľský prístav H…)
- **Vyskúšaj v hre:** novú oblohu (hviezdy, večernica, tieň Zeme, mesiac podľa fázy, červánky). Zlúčené 16. 12.

## 📋 Ďalej v pláne (Veliteľ spúšťa po jednom, max 3 naraz)
0. **Vzhľad, čo ostal z dohrávania.** Už vidno na záberoch: zvislý šev v búrkovej stene na západe (`pocasie.js`, `atan` v oblakoch) · pruhy peny na prúde sú veľmi široké s ostrými hranami · vnútra domov v Čiernom zube sú bledé a ploché · osada má najmenej FPS (34 v paneli).
   Neoverené po vlne 3: výstrel z dela do člna, streľba posádky a mokrý prach v boji (E).
1. **Infiltrácia vlna 3** (po C): D a E sú hotové (zlúčené 17. 12.), vlna 3 uzavretá.
2. **Infiltrácia vlna 4:** F je hotová (zlúčená 17. 12.)
3. ~~Infiltrácia vlna 5: G · Prehratie celého oblúka~~ hotové 23. 12. (spolu s dohrávaním)
4. Neskôr: H · Priateľský prístav (osada po víťazstve)
5. **Zo slepého hrania ostalo:** hladké strmé svahy · hranatá pec a tehly · strecha prístrešku zakrýva kameru · sudy bez obsahu.
6. **Osada – drobnosti** (jeden robotník, po nábytku): sieť pirátov hlási 67 zlých hrán (`hra.pirati().siet()`) · nikto nevyskúšal paľbu z fortu na loď · kamenné cesty z diaľky miznú. Odovzdania O/A–E sú v shared notes session Piráti 2.0.

## 💤 Odložené (nezlúčené staré vetvy, nič sa nestratilo)
- `claude/panel-uloh-93e43b` (11. 12.): panel so šípkou je už v hre; ostali nepoužité nápovedy krokov pri dielni, bossoch a krakenovi (`napoveda_miest.js`)
- `claude/relaxed-hawking-f11873` (2. 12.): vodopád zo Záhrady strážcov z Blenderu
- `claude/zbrojnica-sklad-aac28c` (1. 12.): starší pokus o Zbrojnicu (zrejme nahradený tým, čo je v main)

## ✅ Hotové posledné dni
- 24. 12.: Udalosti na plavbe, záver príbehu v Hmle, varovanie pred pásmom, krokodíl obchádza domy, svetlejšia noc, lacnejší druhý maják, listová výstroj od začiatku
- 24. 12.: **Slepé hranie, 2 kolá.** V 2. kole 12 reportov, hráč prišiel po krokodíla pri 2. majáku. Opravy: loď v piesku, prúdy, pena, noc, úlohy, súboj so strážcom. Reporty `D:/Hranie/report-2-*.md`, podrobne `dennik/2026-12-24.md`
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
