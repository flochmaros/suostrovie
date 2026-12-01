# Návrh: cieľ hry – Päť majákov

Stroskotanec na súostroví. Fľaše so správami od starého moreplavca: kedysi v každom pásme svietil **maják**, ktorý krotil búrky. Majáky zhasli, more sa rozbúrilo. Cieľ: opraviť a zapáliť 5 majákov. Potom záverečná scéna (loď na obzore) – hráč môže odplávať alebo hrať ďalej (open world).

## Pásma (`pasmo(x,z)` v `src/svet.js`, vzdialenosť od štartu)
| # | Pásmo | do (m) | Materiál | Loď | Nepriatelia | Strážca majáka |
|---|---|---|---|---|---|---|
| 1 | Domovské ostrovy | 1200 | drevo, kameň, vlákno | — | nočné kraby | obrovský krab |
| 2 | Sopečné ostrovy | 2400 | **obsidián**, síra, čadič | kanoe II | lávové jaštery | lávový jašter |
| 3 | Mangrovové močiare | 3800 | živica, jedové liany | kanoe III + lano | hady, krokodíl | krokodíl |
| 4 | Búrkové útesy | 5400 | železo z vrakov, perly | katamarán / plachta | žraloky, chobotnica | kraken |
| 5 | Hmlisté ostrovy | ∞ | srdce súostrovia | kompas + mapa | kamenní strážcovia | golem |

- Vlny rastú s pásmom; slabá loď sa vo vyššom pásme prevráti.
- Zapálený maják: upokojí more v pásme, odkryje mapu, miesto prebudenia.

## Denník úloh (questbook)
Kniha s kapitolami podľa pásiem, úlohy sa plnia samy (`src/obsah/ulohy.js`), odmeny/recepty. Prvá kapitola = návod.

## Poradie práce
1. ✅ Pásma + biomy podľa vzdialenosti + obsidián a obsidiánové nástroje
2. ✅ Vlny podľa pásma + prevrátenie slabej lode
3. ✅ Denník úloh (kapitola 1–2)
4. ✅ Boj + prví nepriatelia (nočné kraby, lávový jašter)
5. ✅ Prvý maják + strážca + fľaše so správami
5b. ✅ Strážcovia 2–5 (lávový jašter, krokodíl, kraken, golem) + majáky 2–5 + zbrane z trofejí (24. 11.)
6. Ďalšie pásma – pásmo 4: piráti a kraken (rozpracované, viď nižšie)

## Trofeje bossov (nápad 21. 11.)
Každý strážca dá okrem srdca (na maják) aj **trofejný materiál**, z ktorého sa vyrobí unikátna zbraň a predmet:
| Strážca | Trofej | Zbraň | Predmet |
|---|---|---|---|
| Obrovský krab | krabí pancier, obrie klepeto | **Klepetový kyj** (pomalý, veľký knockback, omráči) | **Krabia prilba** (−25 % poškodenia) |
| Lávový jašter | lávová šupina, žeravé jadro | **Žeravý meč** (podpáli nepriateľa) | **Ohnivzdorný plášť** (láva, sopka) |
| Krokodíl | krokodílí zub, koža | **Harpúna** (zatiaľ: dlhý dosah; hádzanie neskôr) | **Kožené čižmy** (rýchlejší beh v močiari) |
| Kraken | atrament, chápadlo | **Trojzubec** (bonus vo vode) | **Amulet hlbín** (dlhšie pod vodou) |
| Golem | kamenné jadro | **Runové kladivo** | **Kompas hmly** (ukáže cestu v hmle) |

## Pásmo 4 – Búrkové útesy: piráti a kraken (návrh 1. 12. 2026)
Pásmo 4 už nebude náhodné, bude **ručne navrhnuté** ako pásma 1–3 (`RUCNE_PASMA = 4` v `src/svet.js`).

### Príbeh
- Piráti sú **lupiči vrakov**. Žijú z toho, že majáky nesvietia: v tme a búrke lode narážajú na útesy a piráti ich vykrádajú (odtiaľ **železo z vrakov**). Zapálené majáky sú ich koniec, preto stoja proti hráčovi.
- **Kraken** v Krakenovom kotle zatarasil prieliv do Hmly (pásmo 5). Piráti sú preto na útesoch uväznení a boja sa ho.
- Posádku tvoria najmä **zajatí námorníci zo stroskotaných lodí**, ktorých kapitán drží nasilu.

### Priebeh pre hráča
1. Dorazí na Búrkové útesy: útesy trhajú trup, z pevnosti strieľajú delá. Zázemie je v Prístave stroskotancov.
2. Do pevnosti sa dostane **útokom** (najprv padne Strážna veža, potom hradby) alebo **potichu** (Pašerácka jaskyňa, v noci).
3. **Ukradne pirátsku loď** (veľká loď s delami). Potom ho na mori **naháňajú pirátske hliadkové člny** – to je cvičenie streľby pred bossom.
4. S pirátskou loďou a **oslobodenou posádkou** (zajatí námorníci sa pridajú) ide na **krakena**.
5. Kraken padne → maják 4 svieti, prieliv do Hmly je voľný. **Kapitán ujde** do Hmly (háčik na pásmo 5). Posádka ostane, pevnosť sa zmení na **priateľský prístav** (obchod, oprava lodí). Hráč s pirátmi **nezostáva** do konca hry.
6. **Koniec hry:** hráč neodpláva na pirátskej lodi. Neskôr si postaví **vlastnú veľkú loď** (rovnako veľkú, ale nie pirátsku), naučí sa to aj vďaka námorníkom a odpláva na nej (záverečná „loď na obzore“).

### Ostrovy pásma 4 (ručné, súbory v `src/ostrovy/`)
**Veľkosť:** neboj sa veľkých ostrovov. Kde je veľa obsahu (pevnosť, kotol), má byť ostrov veľký (`ext` aj 500–700 m), aby sa všetko zmestilo. Malé môžu byť len tie, kde to dáva zmysel (veža).
| # | Ostrov | Veľkosť | Úloha v hre |
|---|---|---|---|
| 1 | **Čierny zub** – pirátska pevnosť | veľmi veľký | hradby, delá na hradbách, prístav s pirátskou loďou, väzenie námorníkov, kapitán (miniboss) |
| 2 | **Krakenov kotol** | veľký | zatopený kráter: prstenec skál okolo lagúny, kraken vo vnútri, **maják 4** na okraji, prieliv smerom do Hmly |
| 3 | **Prístav stroskotancov** | stredný | bezpečná základňa, zbytky lodí, voda, oheň, prvé úlohy a fľaše |
| 4 | **Zubaté útesy** | dlhý pás | skaly pod hladinou trhajú trup; nebezpečná skratka k pevnosti |
| 5 | **Cintorín lodí** | stredný/veľký | plytčina plná vrakov, **železo z vrakov**, truhly |
| 6 | **Perlová laguna** | stredný | atol, **perly** (treba na maják), potápanie, žraloky |
| 7 | **Strážna veža** | malý | pirátska hliadka; vyradiť ju = pevnosť ťa nezbadá skôr |
| 8 | **Pašerácka jaskyňa** | malý/stredný | tajný vchod do pevnosti zozadu (tichá cesta) |
Medzi nimi ostrovčeky a útesy, ako v pásmach 1–3.

### Kraken súboj (z lode)
- Kraken je v kotle, nie pri brehu. **Fáza 1:** chápadlá vyliezajú z vody a útočia na loď, hráč ich seká z paluby. **Fáza 2:** vynorí sa hlava, hráč strieľa z diel.
- Potopenie lode → hráča vyplaví na breh kotla a dokončí boj pešo (ako doteraz).

### Poradie práce (sessions)
Zásada: **najprv mechanika so sivými kockami, až potom krása** (Blender). Každý krok musí byť hrateľný, kým začne ďalší.
| Session | Čo | Čaká na |
|---|---|---|
| S1 Loď a delá | pirátska loď (jednoduchý model), plavba v búrke, mierenie, streľba, „satisfying“ zásah | – |
| S2 Mapa pásma 4 ✅ | 8 ostrovov ako hrubé tvary, útesy trhajú trup, ostrovčeky | – |
| S3 Kraken súboj | kotol, chápadlá na loď, 2 fázy, delá, vyplavenie | S1, S2 |
| S4 Pevnosť a piráti | pirát-nepriateľ, stráže, poplach, jaskyňa, krádež lode, hliadkové člny | S1, S2 |
| S5 Blender | loď, pevnosť, pirát, lepší kraken | S3, S4 |
| S6 Ostrovy do detailu | vegetácia, vraky, perly, pamiatky | S2 |
| S7 Príbeh | fľaše, úlohy, útek kapitána, posádka sa pridá | S3, S4 |

### Pásmo 4 po celom kruhu – oblasti (spätná väzba 1. 12. 2026)
Problém po S2: všetkých 8 ostrovov bolo na východe, zvyšok kruhu (obvod ~29 km) bol prázdny, ostrovy mali tmavú trávu, málo detailov a nudné tvary.
Riešenie: kruh je rozdelený na **4 oblasti** podľa uhla od štartu (stred štartu 260, 260; uhol = `atan2(z − 260, x − 260)` v stupňoch, sever = −z):
| Oblasť | Uhol | Obsah |
|---|---|---|
| **Východ – Pirátske vody** | −35° až 35° | dnešných 8 ostrovov (pevnosť, veža, jaskyňa, kotol = neskôr S3/S4; prístav, cintorín, perlová laguna, zubaté útesy = detail teraz) |
| **Sever – Vtáčie útesy** | −145° až −35° | 4–5 nových ostrovov: vysoké útesy, kolónie vtákov, skalné stĺpy, hniezda |
| **Juh – Zatopené ruiny** | 35° až 145° | 4–5 nových ostrovov: ruiny predkov napoly pod hladinou, pri odlive sa odkryjú, nadväzuje na Džungľu predkov |
| **Západ – Opustené osady** | 145° až 215° | 4–5 nových ostrovov: opustená osada stroskotancov, veterné planiny, rybárske móla; stopy po starom moreplavcovi |

**Nálada: „drsné, ale pekné“** – sviežo zelená tráva (nie tmavá), čierny sopečný aj biely piesok, sivomodré skaly, vysoké útesy s penou, veterné (ohnuté) palmy, tyrkysové lagúny. Stále tropické a farebné.
**Kvalita (game ready):** porovnávať s `domov.js`, `sumivy_haj.js`, `zahrada.js`: zaujímavý tvar (zátoky, útesy, rokliny, stĺpy, pláže), husté zóny vegetácie, veci na zber, aspoň 1–2 miesta na objavenie na ostrov (zrúcanina, truhla, vrak, výhľad). Ostrovy pokojne veľké (`ext` 300–700 m).
Celý ostrov musí ležať v pásme 4 (`pasmo(x, z) === 4`), neprekrývať iné ostrovy a nepoužívať výhradné suroviny iných ostrovov (`SUOSTROVIE.md`).
| Session | Úloha |
|---|---|
| D1 | Východ: detail Prístavu stroskotancov, Cintorína lodí, Perlovej laguny, Zubatých útesov |
| D2 | Sever – Vtáčie útesy (nové ostrovy) |
| D3 | Juh – Zatopené ruiny (nové ostrovy) |
| D4 | Západ – Opustené osady (nové ostrovy) |
| D5 | More pásma 4: ostrovčeky v štýle útesov (stĺpy, čierny piesok), útesy a pena po celom kruhu, prechody medzi oblasťami |
