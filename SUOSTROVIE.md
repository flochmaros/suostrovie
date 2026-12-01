# Súostrovie – ručne navrhnuté ostrovy

Namiesto stoviek podobných náhodných ostrovov má každé pásmo **pár ručne navrhnutých ostrovov**, každý s vlastným tvarom,
príbehom a **surovinou, ktorá je len tam**. Medzi nimi sú už len malé **ostrovčeky** (palmy, kokosy, palice – miesto na oddych).
Za 4. pásmom (Búrkové útesy) zostáva nekonečný náhodný svet.

## Príbeh v skratke
Stroskotáš na pláži. Starý moreplavec (fľaše so správami) tu kedysi žil a pomáhal **strážcom majákov**. Jeho listy ťa vedú
ostrov po ostrove: kde si postavil chatrč (bambus), kde strážcovia pestovali ovocie, kde pálili hlinu na pece a lampy,
kde stojí prvý maják a kde stroskotala jeho loď. Každý ostrov teda **existuje z dôvodu** – v hre aj v príbehu.

## Mapa (stred štartu = 260, 260; sever = −z)
```
                       Džungľa predkov (P2, S)
              Perlový atol (SZ)        Šumivý háj (SV)                              Ohnivá hora (P3, V, maják 3)
 Krokodílí močiar      Ostrov Stroskotanca (štart)      Strážna skala (V, maják 1)
 (P2, Z, maják 2)    Záhrada strážcov (JZ)      Hlinisko (J)                       Sírne pramene (P3, V)

                                                                          Tichá zátoka (P3, JV, bokom)
```

Pásma (vzdialenosť od štartu, hranice zvlnené ±12 %): **1** Domovské ostrovy do 1200 m · **2** Mangrovové močiare 1200–2400 m ·
**3** Sopečné ostrovy 2400–3800 m · **4** Búrkové útesy 3800–5400 m. Horor (Tichá zátoka) prichádza až v 3. pásme.

## Mapa pásma 4 – Búrkové útesy (východne od Ohnivej hory a Sírnych prameňov)
```
   západ (od pásma 3)                                                          východ (pásmo 5, Hmla)

                                               Pašerácka jaskyňa (zadný vchod)
             Perlová laguna                          ¦ chodba pod morom
              (perly, bokom)                         ¦
                                              ░░ ČIERNY ZUB (pevnosť) ░░
                              Strážna veža    ░  útesy okolo, vjazd JZ  ░
                           (stráži bezpečnú cestu)  ↗
                                              ╲╲ Zubaté útesy (skratka)
   → → →   Prístav stroskotancov  → → → → → → → ╲╲
              (prvé pristátie)
                                                      KRAKENOV KOTOL (maják 4) ═ prieliv do Hmly →
                 Cintorín lodí
                (železo z vrakov)
```
| Ostrov | Poloha (x, z) | ext | Prečo práve tam |
|---|---|---|---|
| **Prístav stroskotancov** | 4420, 330 | 260 | prvé, na čo hráč z pásma 3 narazí; zátoka otvorená na západ, chrbát ho kryje pred pevnosťou |
| **Cintorín lodí** | 4520, 1150 | 370 | juh od prístavu: bezpečná odbočka po železo, ešte mimo dosahu pirátov |
| **Perlová laguna** | 4300, -1150 | 300 | severná odbočka po perly (maják 4), bokom od bojov |
| **Strážna veža** | 4560, -470 | 170 | stojí na pohodlnej severnej ceste k pevnosti: kto ju nevyradí, toho piráti zbadajú |
| **Zubaté útesy** | 4940, 0 | 260 | priama cesta popod vežu: kratšia, ale skaly trhajú trup (priechod je kľukatý) |
| **Čierny zub** | 5280, -780 | 520 | srdce pásma; prstenec útesov, voľný len vjazd do prístavu (JZ) a pašerácka medzera (S) |
| **Pašerácka jaskyňa** | 5300, -1480 | 175 | za pevnosťou, zátočina na severe (z hradieb ju nevidno); dvere → chodba pod morom → poklop na terase |
| **Krakenov kotol** | 5450, 800 | 540 | na vonkajšom okraji pásma: vjazd od západu, **prieliv do Hmly** na východe, maják 4 vedľa neho |

Cesta hráča: prístav → (cintorín, laguna: materiál) → veža alebo útesy → pevnosť (útokom spredu / potichu jaskyňou zozadu) → s ukradnutou loďou do kotla → maják 4 → Hmla.
Útesy pod hladinou sú samostatné dáta v `src/utesy.js` (`utesPod(x, z)`).

| # | Ostrov | Pásmo | Veľkosť | Len tu (výhradná surovina) | Ďalej | Príbeh / účel |
|---|---|---|---|---|---|---|
| 1 | **Ostrov Stroskotanca** | 1 | stredný | – | palmy, kokosy, palice, kamene, vlákno, pár mušlí | štart, vrak tvojej lode, 2 fľaše |
| 2 | **Šumivý háj** | 1 | stredný, kopcovitý | **bambus** | huby, papraď, svetlonosy | moreplavcova bambusová chatrč, fľaša → maják |
| 3 | **Záhrada strážcov** | 1 | veľký, hora + vodopád | **mango, banány, ananás** | bobule, taro, kvety | zarastené terasy strážcov, jedlo |
| 4 | **Hlinisko** | 1 | malý, plochý | **hlina, trstina** | akácie, taro, aloe | hlinené jamy a pec strážcov |
| 5 | **Strážna skala** | 1 | malý, vysoké útesy | veľa kameňa | aloe, prílivové jazierka | **maják 1** + Obrovský krab |
| 6 | **Perlový atol** | 1 | veľký prstenec | **mušle** (veľa) | palmy, koraly v lagúne | vrak moreplavcovej lode, poklad |
| 7 | **Krokodílí močiar** | 2 | veľký, rozliaty | mangrovy | trstina, taro | kanály, **maják 2** + Prastarý krokodíl |
| 8 | **Džungľa predkov** | 2 | veľký | **živica** (gumovník) | obrie stromy, liany | ruiny predkov |
| 9 | **Ohnivá hora** | 3 | veľmi veľký | **obsidián** | lávové jaštery | sopka, **maják 3** + Pradávny lávový jašter |
| 10 | **Sírne pramene** | 3 | stredný | **síra** | čadičové stĺpy, teplé pramene | blízko Ohnivej hory |
| 11 | **Tichá zátoka** | 3 | stredný, lagúna + útes | – (žiadna výhradná) | palmy, kokosy, bobule, kvety | cez deň najmilší ostrovček, v noci horor: pri nočnom odlive sa otvorí jaskyňa (`PLAN_HOROR.md`) |

## Zvieratá na lov (výhradné pre svoje ostrovy)
| Zviera | Kde | Korisť | Správanie |
|---|---|---|---|
| divá sliepka (kohút + sliepky) | Záhrada strážcov (8), Šumivý háj (5) | mäso, **pierko** | zobe v kŕdliku, uteká, preletí; po prelete je zadýchaná |
| leguán | Hlinisko (3), Strážna skala (2) | mäso | slní sa na kameni, šprintuje; po šprinte oddychuje |
| divé prasa | Džungľa predkov (3) | veľa mäsa, **koža** | ryje; zblízka alebo po zásahu zaútočí (uhni nabok) |
| jedová žabka | Krokodílí močiar (6) | **jed** (len nožom) | skáče, v noci svieti |

Ulovené zviera sa vráti po 8 minútach. Korytnačka sa neloví.

## Postup hráča (prečo plávať ďalej)
1. Štart: sekera, oheň, kanoe I (drevo, listy, vlákno).
2. **Bambus** je len na Šumivom háji → lodenica, plachta (kanoe II), lepšie pádlo.
3. **Jedlo** pestrejšie v Záhrade (mango, banány, ananás).
4. **Hlina** z Hliniska → kamenná pec, utesnenie trupu (kanoe III).
5. **Mušle** z atolu → lastúrová sekera, rýchle lode.
6. Strážna skala → maják 1 → more sa upokojí → pásmo 2 (močiare).
7. Pásmo 2: **živica** z Džungle predkov (kamenná dielňa, kanoe IV – dvojtrup), mangrovy, Krokodílí močiar → maják 2 (krokodíl: harpúna, kožené čižmy).
8. Pásmo 3: **obsidián** a **síra** (sopky), lávové jaštery, Ohnivá hora → maják 3 (žeravý meč, šupinová zbroj, ohňovzdorný plášť).

**Plánovaný kov** (pridávajú ho ďalšie kroky):
1. P2: **močiarna železná ruda** v Krokodílom močiari – dá sa vykopať, ale ešte sa nedá roztaviť.
2. P3: **Kováčska dielňa predkov** na Ohnivej hore (oprava po častiach, odlievanie a kovanie) → **železná hruda**.
3. Z hrudy **nástroje na výhni**.
4. **Kalenie** nástrojov v Sírnych prameňoch.

## Technika
- Každý ostrov = jeden súbor `src/ostrovy/<id>.js` (tvar terénu, farby, zóny vegetácie, predmety, pamiatky).
- Poloha ostrova je v `src/ostrovy/index.js` (zoznam `OSTROVY`). Rámec je v `svet.js`.
- Náhľad ostrova bez hry: `http://localhost:8125/nastroje/ostrov.html?id=<id>` (mapa zhora).
- V hre: konzola `hra.naOstrov('<id>')` = teleport.

## Tichá zátoka – život Bledých (vlna 2)
Ostrov je ~2,5× väčší (6,3 ha, `ext` 300): cez deň cozy pláž a lagúna, vnútrozemie = **hustý tmavý les** na vyvýšenej plošine (vysoké stromy, popadané kmene, papradie, huby).
- **Prečo vyzerá cozy:** je to návnada. Chatka s prestretým stolom a hojdacia sieť lákajú stroskotancov na pláž; odtiaľ vedú dlhé stopy k jaskyni.
- **Kde spia (cez deň):** hlavné hniezdo je jaskyňa pod útesom (matka v komore, dvaja obyčajní v chodbe); vchod je cez deň pod vodou. Ďalší dvaja majú **lesné hniezda** (veniec z konárov a kostí pod popadaným stromom) – `L.HNIEZDA`.
- **Kde jedia:** **obetisko** – tmavá jama v lese s kamenným kruhom, hromadou kostí a lebkami na koloch (`L.OBETISKO`).
- **Kadiaľ chodia:** vyšliapané chodníky s dlhými úzkymi stopami: jaskyňa → pod útesom na východ → obetisko → východná a severná pláž, plus lagúna → les (`CESTY`).
- **Pozorovatelia:** skalný prst nad pláží (`VYHLIADKY[0]`) a krivý strom nad východným chodníkom (`VYHLIADKY[1]`) – stoja a sledujú, kto pristál.
- **Zásoby a korisť:** rozbité kanoe stroskotancov s debnami na severovýchodnej pláži, klobúky a topánky v komore.
- **Počet:** 7 Bledých – 4 obyčajní (`jaskyna1`, `jaskyna2`, `les1`, `les2`), 2 pozorovatelia (`skala`, `strom`), 1 matka (`matka`). Dáta: `tichaZatoka.bledi` (svetové x,z: `domov`, `ukryt`, `trasa`) a `tichaZatoka.lesneUkryty` (22 miest za stromami pri chodníkoch).
- **Cesta k jaskyni v noci:** svietiace huby popri stopách a vo vchode, kostené totemy s lebkami po stranách vchodu; v lese hubky popri chodníku z jaskyne.

## Pásmo 4 – Západ: Opustené osady (uhol 145° až 215°)
**Príbeh:** Posádka obchodnej lode **Lastovička** narazila na útesy, keď ju piráti zviedli falošným svetlom (maják nesvietil).
Prežili a postavili si osadu **Slaný Brod** na koloch nad lagúnou. Chytali ryby na Sieťových plytčinách a mleli v mlyne na
Veterných planinách. Pomáhal im starý moreplavec – skôr než sa usadil na hráčovom ostrove, táboril v skrytej lagúne
a na stenu si nakreslil mapu s trasou ku krížiku. Potom prišli piráti: osadu vyplienili, chatrče v zátoke spálili,
zajatých odviezli na Čierny zub (to sú námorníci, ktorých tam neskôr oslobodíš). Mŕtvych pochovali tí, čo ušli – namiesto
krížov zapichli veslá.

| Ostrov (súbor) | Poloha (x, z) | ext | Čo tam je | Na objavenie |
|---|---|---|---|---|
| **Slaný Brod** (`p4z_osada`) | -4490, 180 | 560 | veľký ostrov: lagúna, móla a 5 chatrčí na koloch, námestie s domom rady, záhony, západné útesy | roklina na čiernu plaž s úkrytom pred pirátmi; strážna vatra a hroby na severnom ramene |
| **Veterné planiny** (`p4z_planiny`) | -4380, 1680 | 400 | naklonená plošina, vysoké južné útesy so skalnými stĺpmi, ohnuté palmy, ruiny gazdovstva | veterný mlyn; kruh vetra nad útesom; pláž v rokline s rozbitým člnom |
| **Sieťové plytčiny** (`p4z_mola`) | -4160, -1010 | 340 | 4 ostrovčeky okolo plytkej lagúny, dlhé mólo s rybárskou baštou, siete, rybie pasce | udiareň; vyhliadka s truhlicou na čiernom južnom ostrovčeku |
| **Úkryt moreplavca** (`p4z_tabor`) | -3800, 2550 | 320 | horský prstenec so skrytou lagúnou, vjazd len úzkym prielivom od východu | starý tábor s mapou na stene; chodník na vyhliadku s ukazovateľom na Čierny zub |
| **Zátoka vesiel** (`p4z_vesla`) | -3880, -2080 | 310 | kosáčik čierneho piesku, rebrovie vraku Lastovičky, spálené chatrče, čadičové stĺpy | pohrebisko s veslami a zvonom na myse |

Spoločné rekvizity oblasti sú v `src/ostrovy/p4z_rekvizity.js`. Pochôdzne móla a podlahy: pole `podlahy` v súbore ostrova.
Truhlice sú zatiaľ len ozdoba; pri úkrytoch ležia na zemi útržky máp a pár vecí na zber.

**Návrh vlastnej suroviny oblasti (zatiaľ nie je v hre): stará lodná plachtovina** – zbierala by sa zo sietí, vrakov
a mlyna; neskôr by bola potrebná na plachty vlastnej veľkej lode (koniec hry).
