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

### Kraken súboj (z lode) ✅ S3 (2. 12. 2026)
Kód `src/kraken_suboj.js`, čísla `src/obsah/kraken_suboj.js` (a `kraken` v `obsah/nepriatelia.js`: 500 HP), aréna `src/ostrovy/krakenov_kotol.js`. Kraken **spí v strede laguny** (0, 0; lagúna ~190 m, úzky vjazd na západe, trosky starých lodí = prekážky, víry na hladine = varovanie). Súboj sa spustí, keď loď vpláva do 170 m od stredu (pri 260 m varovanie; loď bez diel kraken rozdrví – trup ×3,5).
- **Fáza 1 – chápadlá (100–60 %).** Kraken je pod vodou (nezranitelný). 4–6 chápadiel okolo lode; každé po vynorení: *úder zhora* (červený kruh na palube, drží sa lode – uhni), *zmietnutie* (pás cez palubu – posuň sa dopredu/dozadu), *obtočenie* (fialový kruh; drví trup 4/s a spomaľuje loď, kým ho neodsekneš: hráč na palube pri kruhu seká, alebo salva z diel). Každé odseknuté chápadlo ubere krakenovi 10 %.
- **Fáza 2 – hlava (60–25 %).** Hlava sa vynorí a kruží okolo stredu. Útoky v cykle: *trosky* (balistické gule cez `delo.js`, oranžové kruhy dopadu na hladine), *atrament* (tma na obrazovke 6,5 s), *vír* (ťahá loď k stredu, plachta a kormidlo proti; ~45 m od stredu už loď neuplávaš pri plnom víre), *chápadlá*. **Oko svieti pred každým útokom = slabé miesto** (×2,5 + omráčenie, preruší útok).
- **Fáza 3 – zúrivosť (25–10 %).** Kraken sa ponára, pláva pod vodou (kruh na hladine = kde sa vynorí; pod lodou jej uberie trup a odhodí ju), vír je stále, chápadlá naraz s hlavou.
- **Finále (pod 10 %).** Tlama otvorená 16 s, všetky zásahy ×3 – jedna salva ho zabije. Ak sa nestihne, kraken sa ponorí, vylieči sa o 4 % a vráti.
- **Smrť:** pomaly klesá, lagúna sa upokojí, na hladine vyplávajú trofeje (srdce strážcu 4, atrament, chápadlo, perly) → maják 4 sa dá opraviť a zapáliť.
- **Prehra:** potopí/prevráti sa loď → čierna obrazovka, hráča vyplaví na južnú pláž kotla, kraken si nechá zdravie a pritiahne sa k pláži (dobojovanie pešo pôvodnými útokmi dupot/vrh). S opravenou loďou (G) sa súboj z lode obnoví podľa zdravia (fáza sa pamätá). Opustenie lagúny súboj preruší, kraken zaspí s rovnakým zdravím.
- **Ladenie po prvom hraní (2. 12.):** fáza 1 má naraz najviac 2 (neskôr 3) chápadlá a vždy útočí len jedno s pauzou 1,6 s; hlava je 8× veľká (vrchol ~36 m, nad sťažňami), nový plášť + plutvy + svietiace bodky (`modelDekor`), vynára sa 6 s s penou a stekajúcou vodou, väčší terč a väčšie oko; salva má aim assist k hlave (`pomocMierenia` v `delo_lod.js`) a dráha sa pri mierení na krakena/chápadlá sfarbí na zeleno; v 3. fáze stojí na hladine na 2 útoky pred ponorom.
- Ovládanie: kormidlo (E) alebo chôdza po palube s mečom/delami (salvy z kormidla); chápadlá a hlava majú terče pre delá (`delo.js`), mečom sa seká cez hook `hooky.udri` v `nepriatelia.js`.
- Ladenie: `hra.kraken()` (stav) + `.skok(1|2|3|'final')`, `.pridajChapadla(n)`, `.odsek()`, `.spustVir(s)`, `.spustAtrament()`, `.potop()`, `.zabi()`, `.obnov()` (znova nastaví súboj po víťazstve).
- Čo ešte chýba (nápady): harpúna a šípy na chápadlá, výraznejší model chápadla a hlavy (S5), hlučná réžia hudby, korisť plávajúca k lodi.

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

### Piráti a NPC – rozhodnutia (4. 12. 2026)
- **Priateľské NPC (zajatí námorníci):** krátke vety v bubline + menu na E (obchod, oprava lode, rada). Žiadne dlhé dialógy.
- **Pevnosť:** dá sa dobyť **útokom** (spredu, delá na hradbách, Strážna veža) aj **potichu** (v noci cez Pašerácku jaskyňu, fúkačka s uspávacími šípkami, obchádzanie stráží).
- **Vzhľad:** ako postava hráča (rovnaké proporcie), ale **modely aj animácie z Blenderu** (kostra + animačné klipy v .glb, v hre `AnimationMixer`); piráti a námorníci sa líšia oblečením (šatka, klobúk, brada, vesta).
- Rozdelenie S4: **S4a** ľudia z Blenderu, **S4b** stavby pevnosti, veže a jaskyne, **S4c** AI pirátov, krádež lode, hliadkové člny, kapitán, NPC (po S4a + S4b).

## Piráti 2.0 (návrh 11. 12. 2026)
Spätná väzba po hraní S4: AI je strnulá, súboj o pevnosť je „divný“ (hlavne po oslobodení námorníkov), pevnosť je malá a kompaktná, chýbajú ukradnuteľné strelné zbrane a nie je jasné, čo bude ďalej.
**Čo je dnes zle:** oslobodení námorníci bežia bez zbraní k mólu, piráti si ich nevšímajú, kto je ďaleko, ten sa **teleportne** k lodi (`caka` + `miestoPriLodi`), krádež lode je okamžitá (nástup = hotovo).

### Rozhodnutia používateľa
- **Osada nanovo: prístavné mesto z vrakov** na celom Čiernom zube (`ext` 520, R 300). Kompaktná kamenná pevnosť zmizne.
  - **Prístavná štvrť dole:** mólá a lávky na kôloch nad vodou, kotvisko pirátskej lode, sklady vrakov (trosky, sudy, železo), dielňa na opravu lodí.
  - **Domy a chatrče z trosiek lodí** (trupy ako strechy, sťažne ako stĺpy) po svahoch, krčma (pirátska), kuchyňa s ohniskom, väzenie s klietkami, zbrojnica.
  - **Visuté mosty a lávky** cez rokliny a medzi skalami: veľa vertikálnosti a viac ciest (aj obchádzky pre tichý prístup).
  - **Kapitánovo sídlo hore na skale** (opevnené, delá smerom k moru, signálny oheň/zvon), **strážne posty na kopcoch** (výhľad, lampáše).
  - Strážna veža a Pašerácka jaskyňa ostávajú. Tajná chodba z jaskyne vyjde v novej osade (napr. pod skladom), veža naďalej hlási poplach.
- **AI pirátov:**
  - **Život cez deň:** práca (nosia korisť z vrakov do skladov, opravujú, rybárčia na móle), jedlo pri ohni, kocky a spev v krčme, spánok. Rozprávajú sa medzi sebou v bublinách. Noc = menej ľudí hore, viac spáčov.
  - **Tímová taktika:** obchádzanie z bokov, strelci držia odstup a kryjú sa, na posily volá jeden, nehrnú sa všetci naraz (najviac 2–3 útočia nablízko, ostatní čakajú v kruhu / mieria).
  - **Strach a vzdanie sa:** zranený pirát (pod ~25 % HP) uteká alebo sa vzdá (ruky hore, odhodí zbraň). Keď padne kapitán alebo väčšina posádky, ostatní sa rozpŕchnu k člnom.
- **Námorníci po oslobodení: vyzbroja sa a bojujú.** Najprv bežia do zbrojnice (šable, pištole), potom idú s hráčom (za ním, nie pred ním) a bojujú s pirátmi; piráti bojujú aj proti nim. Padnutý námorník je len **zranený**: leží, kým ho hráč nezdvihne (E). **Žiadne teleporty.**
- **Útek k lodi ako scéna:** pri lodi treba **odviazať laná** (2 body, E) a **zdvihnúť kotvu**, kým námorníci bránia mólo pred vlnou pirátov. Potom loď pomaly vypláva pod paľbou delových batérií z kapitánovho sídla a za ňou vyrazia hliadkové člny (už existujú v `pirati_more.js`).
- **Strelné zbrane (pištoľ, mušketa): silné, pomalé, hlučné.** Zdroje: padnutý alebo vzdaný pirát (zostane ležať zbraň), stojan v zbrojnici (potichu, E), truhlice. Strelivo = **olovené/železné guľky + pušný prach** (oboje u pirátov a v skladoch; guľky sa dajú neskôr odliať v Kováčskej dielni zo železa, prach z drveného dreveného uhlia + síry zo Sírnych prameňov). Nabíjanie 3 s (pištoľ) / 5,5 s (mušketa), počas neho sa nedá bežať. Výstrel = udalosť `hluk` s veľkým dosahom (stráže pribehnú), dym z hlavne. V daždi alebo vo vode môže zlyhať (vlhký prach).
- **Prístav postupne:**
  1. **Po oslobodení (pred krakenom):** námorníci, ktorí neidú na loď, si spravia **tajný tábor v Pašeráckej jaskyni** (oheň, rady, oprava lode, výmena).
  2. **Po krakenovi:** kapitán ujde do Hmly, zvyšní piráti sa vzdajú alebo odplávajú. Osada sa zmení na **priateľský prístav**: obchodník (výmena za mince z vrakov), **lodiar** (učí stavať veľkú loď na koniec hry: náčrty a diely), krčma s fámami o Hmle (rady k pásmu 5) a úlohy (vyčistiť útesy, nájsť stratených námorníkov v pásme 4, priviesť zásoby).
  3. Hráč s nimi do konca hry nezostáva. Lodiar je mostík k záverečnej vlastnej lodi.

### Rozhranie medzi časťami (dohoda pre sub-sessions)
- **Plán osady = jediný zdroj polôh.** `src/ostrovy/pevnost_plan.js` (vlastní ho P2-B) okrem `K/D/L` exportuje pre AI: navigačné body a hrany zón (`AI.uzly`), **miesta činností** `AI.miesta` = `[{ typ: 'ohen'|'kocky'|'sklad'|'molo_ryby'|'oprava'|'krcma'|'stoj_straz'|'postel'|'zachod'…, u, v, y, smer }]`, posty stráží, delá, klietky, **zbrojnica** (`stojany` so zbraňami, bod pre námorníkov), kotvisko lode s bodmi **lán a kotvy**. `src/pevnost.js` to vystaví ako `PEVNOST.uzly[zona]`, `PEVNOST.miesta`, `PEVNOST.zbrojnica`, `PEVNOST.lod.lana`, `PEVNOST.lod.kotva` (ostatné polia `PEVNOST` zostávajú s rovnakým tvarom).
- **AI (P2-A)** číta polohy len z `PEVNOST` (ak `PEVNOST.uzly` / `miesta` chýba, použije staré `UZLY` z `obsah/pirati.js`). `POSADKA` sa odvoláva na typy miest, nie na súradnice.
- **Zbrane (P2-C)** pridajú predmety a typy striel. Do `pirati.js` len jeden háčik: pri smrti/vzdaní pirát s pištoľou/muškétou nechá na zemi zbraň + trochu streliva (cez `polozene.js` `vyhod`-like API alebo vlastnú funkciu z `strely.js`).

### Rozdelenie práce (sub-sessions, Sonnet, vlastné vetvy)
| Session | Čo | Súbory | Čaká na |
|---|---|---|---|
| **P2-A AI a boj** | život cez deň, taktika, strach/vzdanie, námorníci sa vyzbroja a bojujú, zranený námorník, útek k lodi (laná, kotva, obrana móla), bez teleportov | `pirati.js`, `pirati_zmysly.js`, `pirati_more.js`, `npc.js`, `obsah/pirati.js`, `ui/pirati.css` | – |
| **P2-B Osada z vrakov** | nový pôdorys celého Čierneho zuba, terén, kolízie, Blender stavebnica z trosiek, napojenie jaskyne, dáta pre AI | `ostrovy/pevnost_plan.js`, `ostrovy/cierny_zub.js`, `pevnost.js`, `pevnost_model.js`, `nastroje/blender/pevnost*.py`, `modely/pevnost/` | – |
| **P2-C Strelné zbrane** | pištoľ, mušketa, guľky, pušný prach, nabíjanie, hluk, zlyhanie, modely, recepty (odlievanie guliek) | `strely.js`, `obsah/strelne.js`, `hrac_strelba.js`, `obsah/modely_strelnych.js`, `obsah/predmety.js`, `obsah/recepty.js`, `obsah/dielna.js` | – |
| **P2-D Prístav a príbeh** | tajný tábor v jaskyni, premena na prístav po krakenovi, obchodník, lodiar, krčma, úlohy v Denníku | `npc.js` (menu), `obsah/ulohy.js`, nový `pristav.js` | A + B zlúčené |
| **P2-E Integrácia** (ak treba) | dorovnať AI na novú osadu, prejsť celý priebeh útokom aj potichu | podľa potreby | A + B + C |
