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
- **Kraken** v Krakenovom kotle zatarasil prieliv do Hmly (pásmo 5). **Hmla je jediná cesta zo súostrovia do sveta** (okolo pásma 4 je neprejazdná bariéra skál), preto sú piráti na útesoch uväznení a boja sa ho. Hlbšie do súostrovia nejdú: nie sú tam lode na lúpenie, je to slepá ulička. Chcú von.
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
| **P2-E Integrácia** | dorovnať AI na novú osadu (`PEVNOST.uzly/hrany`), stojany zbraní, prejsť celý priebeh útokom aj potichu | `pirati*.js`, `npc.js`, `obsah/pirati.js` | A + B + C ✅ zlúčené |
| **P2-F Piráti na mori** (= M4) | hliadkové člny v pirátskych vodách a na Búrkovom prstenci: zbadajú, prenasledujú, hodia hák a pritiahnu loď (boj na palube); uhnúť, ujsť s vetrom/prúdom, prerezať lano. Falošné svetlá: v noci a v búrke ohne na skalných poliach lákajú loď na skaly, dajú sa zhasiť. Viď „More…“ (M4). Moduly M1–M3 (`prudNa`, skaly, vietor) **len číta** | `pirati_more.js`, nový `falosne_svetla.js` | P2-E, M1–M3 |

### Čierny zub v2 – stará pevnosť v skrytej zátoke (schválené 13. 12. 2026)
Osadu z P2-B (34 prázdnych chatrčí na pilótach) používateľ zamietol: „nedáva to logicky zmysel, nie je to pekné“. Nová osada sa navrhla logicky, podľa toho, ako by reálne fungovala.
**Príbeh miesta:** kedysi tu bola **námorná stanica**, ktorá strážila prieliv. Keď majáky zhasli, opustili ju. Piráti ju obsadili a opravujú ju **drevom z vrakov**. Preto je dole kameň s drevenými záplatami a nadstavbami, hore stará citadela.
**Rozloženie:** ostrov má **skrytú zátoku** s úzkym vjazdom na **západ** (smerom k Strážnej veži). Zátoku z mora nevidno, voda v nej je pokojná a hlboká. Osada leží okolo zátoky a stúpa na kopec na východe. Vzadu na severe je **pašerácka zátoka** (tajná chodba od Pašeráckej jaskyne). Sever = −z. Súradnice sú lokálne na ostrove (zóna `pevnost`, a = 0), približné, O1 ich doladí.
**Zásady:** menej budov, ale **do každej sa dá vojsť**, každá má účel a zariadenie. Všetko je postavené z toho, čo tu bolo (kameň stanice) a čo more prinieslo (trupy, sťažne, plachty, laná). Prirodzené tlmené farby. „Trochu high-res“: zaoblené hrany, jednotlivé dosky a kamene, detaily (kovania, klince, laná). Rozpočet ~5–15 tis. trojuholníkov na budovu a 2 úrovne LOD. Opakované rekvizity sa kreslia cez instancing.

| # | Budova | Kde (x, z) | Rozmer (m) | Účel a vnútro |
|---|---|---|---|---|
| 1 | **Batéria** | severný výbežok vjazdu (−150, −30) | plošina 18×10, parapet 1,2 m | 4 delá na vjazd, sklad gúľ, kryt pre obsluhu |
| 2 | **Vežička pri vjazde** | južný výbežok (−160, 50) | 5×5, výška 10 | hliadka, rebrík, lampáš hore |
| 3 | **Mólo + žeriav** | východný breh zátoky (40, 0) | kamenné nábrežie 40×8, 2 drevené móla 25×3; žeriav: stĺp 8 m, rameno 7 m, rumpál | kotvisko pirátskej lode (2 laná, kotva), vykladanie koristi; **žeriav sa otáča a bremeno sa dá pustiť** |
| 4 | **Sklad koristi** | pri móle (70, −20) | kameň 16×10, výška 5, strecha z prevráteného trupu | vráta, regály, debny a sudy; **pivnica s poklopom** = koniec tajnej chodby |
| 5 | **Vyťahovacia pláž + tesáreň** | južný breh (−50, 90) | prístrešok 12×8 | loď naklonená na boku, lešenie, drevo z vrakov, laná, smola |
| 6 | **Námestie so studňou** | (110, 20) | 20×20 | studňa s rumpálom, z neho vedú cesty |
| 7 | **Krčma** (stará colnica) | (130, 55) | kamenné prízemie 14×10 + drevené poschodie | výčap, stoly, kocky, sudy rumu, pivnica |
| 8 | **Kováčstvo** | (95, 65) | 8×7, jedna strana otvorená | výheň, mech, kovadlina, komín; bokom od domov kvôli ohňu |
| 9 | **Domy pirátov ×5** | terasy na svahu (140–200, −60…80) | kamenný základ 8×6 + drevená nadstavba, niektoré s podkrovím | postele / hojdacie siete, stôl, ohnisko, **truhlica** (niektoré zamknuté), stojan so zbraňami, listy a mapy; obyvateľ tu je a spí. Po krakenovi si jeden dom hráč vezme ako **vlastnú základňu** |
| 10 | **Väzenie** (stará strážnica) | (160, −110) | 12×8 | 4 cely s mrežami, strážna miestnosť, kľúče na klinci |
| 11 | **Kapitánovo sídlo** | citadela (250, −10) | kameň 14×10, 2 podlažia, balkón na zátoku | pracovňa s mapami, spálňa, truhlica, kľúč od ciel |
| 12 | **Kasáreň + zbrojnica** | citadela (215, 30) | 16×8 | palandy; zbrojnica za mrežou: stojany s pištoľami, mušketami, šabľami, strelivo |
| 13 | **Prachareň** | do svahu pri citadele (270, −90) | 6×5, hrubé múry | zamknuté železné dvere, sudy prachu, guľky |
| 14 | **Pozorovateľňa** | vrchol (230, −170) | drevená veža 4×4, výška 12, na skale | zvon, signálny kôš k Strážnej veži |
| 15 | **Pašerácka zátoka** | sever (80, −250) | malé mólo, kamenný oblúk tunela | tichý vstup, chodba do pivnice skladu |
| – | **Citadela** | (240, 0) | hradby ~80×70, brána s pákou, 2 bašty | stará pevnosť stanice, opravovaná drevom |
Cesty: mólo → námestie → serpentíny pomedzi domy → brána citadely; vedľajšie chodníky k batérii, k pozorovateľni a dozadu k pašeráckej zátoke. Kamenné schody na strmých miestach.

**Interakcia:** dvere sa otvárajú a zatvárajú (E), zamknuté sa dajú páčiť (`PACENIE`) alebo otvoriť kľúčom; poklopy a pivnice; žeriav (otočiť, spustiť, pustiť bremeno na pirátov). Rekvizity: truhlica (korisť), posteľ (oddych), ohnisko (varenie), stojan (zbrane z P2-C), sudy (rozbiť → korisť / rum), sušiaky (sušené ryby a mäso), listy a mapy (Denník → Listy).
**Život:** sudy, debny, truhlice, sušiaky na ryby a mäso, udiareň, siete, kotúče lán, lampáše, fakle, vedrá, hrnce, fľaše, kopy gúľ, kotvy a kormidlá z vrakov ako dekor, plachty ako prístrešky. Všetko tam, kde by to naozaj bolo (sušiaky pri mori a pri domoch, siete na móle, sudy pri sklade a v krčme).

**Rozhranie (dohoda O1–O3):**
- **O2 budovy (Blender):** `nastroje/blender/osada_budovy.py` → `modely/osada/budovy.glb`. Jeden objekt na budovu, meno = id: `bateria, vezicka, molo, zeriav, zeriav_rameno, sklad, tesaren, studna, krcma, kovacstvo, dom_1…dom_5, vazenie, sidlo, kasaren, prachar, pozorovatelna, citadela_hradby, citadela_brana, pasericka_molo` (+ `_lod1` = LOD). Počiatok = stred pôdorysu na úrovni podlahy, **+z = predná strana (hlavné dvere)**. Dvere, mreže, poklopy a brána sú **samostatné objekty** `<id>_dvere_<n>` / `<id>_poklop` s pivotom v pántoch. Farby vo vrcholoch. Rozmery podľa tabuľky. Do `budovy.json` zapíše otvory dverí a podlahy (výšky) v lokálnych súradniciach, aby O1 vedel spraviť kolízie.
- **O3 rekvizity (Blender + JS):** `nastroje/blender/osada_rekvizity.py` → `modely/osada/rekvizity.glb` (objekty `rek_<meno>`). `src/obsah/osada_veci.js` = zariadenie každej budovy v **lokálnych súradniciach budovy** + rekvizity okolo budov (pred domom, na móle) + tabuľky koristi. `src/osada_veci.js` = načítanie, instancing, interakcie rekvizít.
- **O1 osada (JS):** terén zátoky (`cierny_zub.js`), pôdorys a kolízie (`pevnost_plan.js` z `budovy.json`, sivé kvádre ako fallback), umiestnenie budov `PEVNOST.budovy = [{id, x, y, z, rot}]`, cesty, dvere/poklopy/žeriav (`src/osada_dvere.js`), dáta pre AI v rovnakom tvare ako dnes (`uzly/hrany/uzlyMena`, `miesta`, `zbrojnica`, `lod.lana/kotva`, `straze`, `hliadky`, `klietky`, `kapitan`, `pristav`) + `PEVNOST.domy = [{id, obyvatelia, postele}]`.
- **Potom P2-E:** AI pirátov a námorníkov na novú osadu (život v domoch, dvere), celý priebeh potichu aj útokom.

## More: prúdy, skalné polia, vietor a počasie (návrh 13. 12. 2026)

**Cieľ:** plavba je hra sama osebe. Pásmo 4 je búrlivé a ťažké na navigáciu, ale prežiteľné. Pásma 1–3 sú pokojnejšie a učia, ako more funguje. Prúdy vedú tam, kam hráč chodí po suroviny, a nebezpečenstvo leží hneď vedľa rýchlych ciest.

### Rozhodnutia
- **Ťažkosť pásma 4:** strašidelné, ale prežiteľné. Chyba stojí trup, náklad a čas, nie celú hru.
- **Po zapálení majáka 4** sa more upokojí: prúdy v pásme 4 ×0,6, búrky zriedka, menšie vlny, vír v Kotle po krakenovi zoslabne.
- **Bez navigačných nástrojov.** Hráč číta more očami: pena a pruhy ukazujú smer prúdu, lámajúce sa vlny prezrádzajú skaly, tyrkysová voda je plytká, tmavá hlboká.
- **Námornícka mapa:** prúd sa na mape (šípky) objaví, keď ním hráč preplává. Ukladá sa. Pašerácky kanál je skrytý, kým ho hráč nenájde.
- **Vietor:** pasát fúka **z východu**. Von do pásma 4 sa ide proti vetru (pomáha Brána búrok), domov po vetre. Plachtu treba **natáčať**. Priamo proti vetru (asi ±40°) loď nejde, treba križovať. Kanoe s veslom vietor skoro necíti, prúd áno.
- **Počasie ako cyklus:** jasno → vietor silnie → búrkový front je vidno na obzore (tmavá stena, blesky, prichádza z jednej strany) → búrka (vlny, nárazy vetra, dážď, horšia viditeľnosť, prúdy ×1,5) → vyjasnenie. V pásme 4 sú búrky časté, v pásme 1 zriedka a slabé.
- **Skalné polia:** viditeľné zhluky skál, stĺpov a príboja v mori (nie ostrovy) s prielivmi medzi nimi. Pásmo 4 husto, pásmo 3 pár zhlukov, pásma 1–2 takmer nič. Hustejšie popri okrajoch prúdov a na bariérach. Podvodné útesy (`utesy.js`) ostávajú, skaly ich oznamujú.
- **Piráti na mori** (cez Piráti 2.0): hliadkové člny hodia hák a pritiahnu loď (dá sa uhnúť, ujsť, prerezať lano). V noci a v búrke svietia **falošné svetlá** na skalných poliach a lákajú loď na skaly; dajú sa zhasiť.

### Sieť prúdov (svetové súradnice x, z; štart je 260, 260)
Body sú približné. Sub-session ich posunie tak, aby prúd viedol vodou aspoň 150 m od pobrežia. Rýchlosť je pridaná k lodi (m/s), šírka okolo 120–250 m, okraje mäkké.

| # | Prúd | Trasa (body) | Rýchlosť | Prečo (gameplay) |
|---|---|---|---|---|
| 1 | **Domovský kolotoč** (P1, v smere hodín) | (700,-450) → (1150,-100) → (1450,450) → (1000,1000) → (400,1350) → (-250,1050) → (-700,600) → (-750,-150) → (-200,-700) → späť | 0,8 | spája Šumivý háj (bambus), Strážnu skalu (maják 1), Hlinisko (hlina), Záhradu (ovocie), Perlový atol (mušle); učí, že prúdy existujú |
| 2 | **Živičná stopa** (von) | (300,-700) → (500,-1150) | 1,5 | domov → Džungľa predkov (živica) |
| 3 | **Živičný návrat** | (850,-1300) → (1000,-600) → do kolotoča | 1,5 | džungľa → domov |
| 4 | **Mangrovový ťah** | (-700,700) → (-1150,650) | 1,5 | Záhrada → Krokodílí močiar (ruda, maják 2) |
| 5 | **Mangrovový návrat** | (-1200,350) → (-750,0) → atol | 1,5 | močiar → domov |
| 6 | **Železná cesta** | (-1350,200) → (-600,-850) → (500,-950) → (1500,-800) → (2400,-650) → (2650,-600) | 2,5 | **ruda z močiara do dielne** na Ohnivej hore (najčastejšia cesta v hre) |
| 7 | **Sírny návrat** | (2750,400) → (2000,700) → (1500,900) → (1000,1000) → (300,1450) → (-400,1300) → (-1100,1000) → (-1350,850) | 2,0 | Sírne pramene → domov → močiar (okružná linka s č. 6) |
| 8 | **Teplý prieliv** | (3050,-250) → (3080,100) | 1,5 | dielňa → kalenie v Sírnych prameňoch; teplá voda, para |
| 9 | **Tichý prúd** | (700,1350) → (1500,1900) → (2150,2250) | 1,0 | ticho a nenápadne nesie k Tichej zátoke (horor) |
| 10 | **Zátocký návrat** | (2550,2100) → (2900,1200) → (3050,650) | 1,5 | Tichá zátoka → Sírne pramene |
| 11 | **Brána búrok** | (3350,380) → (4150,550) | 3,0 | vstup do pásma 4 → Prístav stroskotancov (proti vetru) |
| 12 | **Dlhá cesta domov** | (4000,-1000) → (3300,-1100) → (2200,-1500) → (1300,-1500) → (900,-450) | 2,5 | z pásma 4 (Perlová laguna, Strážna veža) domov, sever od Ohnivej hory |
| 13 | **Perlová spojka** | (4400,250) → (4350,-500) → (4300,-850) | 1,5 | Prístav → Perlová laguna (perly, maják 4) |
| 14 | **Zubatá skratka** | (4750,450) → (4940,0) → (5200,-500) | 3,5 | rýchla, ale nebezpečná cesta k Čiernemu zubu cez Zubaté útesy, plná skál |
| 15 | **Pašerácky kanál** (skrytý) | (5300,-1480) → popri brehu → (5300,-1050) | 2,0 | cesta pirátskych člnov; hráč sa ním môže nepozorovane prikradnúť k pevnosti |
| 16 | **Vrakový ťah** (pasca) | z prstenca (5300,1500) → (4750,1450) na vonkajšie skaly Cintorína | 3,0 (v búrke ×1,5) | prečo je na Cintoríne toľko vrakov; z Prístavu je cesta na Cintorín bezpečná |
| 17 | **Vír Kotla** | stred (5450,800), polomer asi 250 | krúti a ťahá dnu | Krakenov kotol; po krakenovi slabne |
| 18 | **Búrkový prstenec** (v smere hodín) | okolo celého pásma 4, asi 4600 m od štartu, ohýba sa okolo ostrovov | 3,0 | diaľnica medzi 4 oblasťami; vonkajší okraj tlačí na bariérové skaly (`polomerRetaze`) |
| 19 | **Protiprúd** (proti smeru hodín) | vnútorný pruh asi 4100 m od štartu, od prstenca ho delí reťaz skál s priechodmi | 1,5 | cesta opačným smerom |
| 20 | **Severná brána** | (560,-1950) → (450,-3000) → (200,-3600) | 3,0 | Džungľa predkov → Vtáčie útesy (Hniezdna stena) |
| 21 | **Západný návrat** | (-4100,200) → (-2800,450) → (-1900,600) | 2,5 | Opustené osady → Krokodílí močiar |
| 22 | **Južný návrat** | (420,4300) → (1200,3300) → (2200,2700) | 2,5 | Zatopené ruiny (Nahára) → Tichá zátoka |

| 23 | **Prieliv do Hmly** (M7) | (5655,786) → (5710,786) → (6150,790) → (6720,800) | 3,0 | jediná cesta zo súostrovia do sveta; kým kraken žije, tlačí späť do víru (na mape sivý, zatarasený), po ňom rýchla cesta von |

Každý ostrov pásma 4 má byť do 300 m od niektorého prúdu.

### Hmla a bariéra okolo pásma 4 (M7, 15. 12. 2026)
- **Hmla je jediná cesta do sveta.** Okolo celého vonkajšieho okraja pásma 4 je súvislá reťaz útesov a skál (`polomerBariery` v `src/utesy.js`), loď cez ňu neprejde. Ručné ostrovy a Pašerácky kanál ostávajú vnútri.
- **Jediný priechod:** Krakenov kotol (vjazd zo západu → lagúna → prieliv na východ). Kraken ho zatarasil, takže zo súostrovia sa nedá odísť.
- **Piráti nejdú dnu do súostrovia:** nie sú tam lode na lúpenie, je to slepá ulička. Chcú von – do Hmly a za ňou do sveta.

### Texty pre P2-D (návrh, do pirátskych súborov zatiaľ nepridané)
**Fáma v krčme:**
> „Vraj sa pýtaš, prečo neplávame na západ? A čo by sme tam robili? Kanoe a kokosy. Niet koho olúpiť a za tými ostrovmi nie je nič, len more, čo sa vracia samo do seba. Von vedie jediná cesta – cez Hmlu. A na nej sedí to z kotla.“

**List z fľaše:**
> „Obišiel som celé vonkajšie more. Skaly, skaly a zase skaly, ani škára, ktorou by prekĺzol čln. Jediná brána do Hmly je Krakenov kotol. Kým tá obluda žije, všetci sme tu zavretí – poctiví aj piráti. Ak to niekto číta: nehľadaj inú cestu. Priprav si loď s delami.“

### Rozdelenie práce (Sonnet, vlastné vetvy, žiadne spoločné súbory)
| Session | Súbory | Čo |
|---|---|---|
| **M1 Prúdy** | nový `src/prudy.js`, `src/hmla.js` / kreslenie mapy, `main.js` (len háčik a `hra.prudy()`) | dáta prúdov, `prudNa(x,z)` → vektor, unášanie lode a plávajúceho hráča, vizuál (pruhy peny, plávajúce riasy a drevo, šum), vír Kotla, mapa a objavovanie, slabnutie po majáku 4 a krakenovi. `kanoe.js` nemení |
| **M2 Skalné polia** | `src/utesy.js`, `src/ostrovceky_utesy.js`, nový `src/skaly_more.js` | viditeľné zhluky skál, príboj a pena, náraz lode cez existujúci `narazUtesu`, rozmiestnenie podľa tabuľky prúdov, výkon (instancing, sektory) |
| **M3 Vietor, plachta, počasie** | `src/kanoe.js`, `src/pocasie.js`, `src/ocean.js`, nový HUD vetra | pasát z východu, natáčanie plachty, križovanie, nárazy vetra, cyklus počasia s viditeľným frontom, búrky podľa pásma, upokojenie po majáku 4 |
| **M4 Piráti na mori** | `src/pirati_more.js` (cez sub-hub Piráti 2.0, až po P2-E) | hliadky s hákom, falošné svetlá |
