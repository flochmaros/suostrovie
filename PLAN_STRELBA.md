# Plán: strelné zbrane, hádzanie a lov

Koordinuje hlavná session (Opus): píše zadania, kontroluje, merguje do `main`, pushuje.
Prácu robia **Sonnet sessions vo vlastnom worktree**, každá jeden balík. Hráč testuje po každej vlne na webe.

## Prečo to celé (gameplay)
Strelba má zmysel, len keď je na čo strieľať → spolu s ňou pribudnú **zvieratá na lov**, ktoré dávajú
suroviny pre ďalšie zbrane. Vznikne slučka: **lov → suroviny → lepšia zbraň → ďalší ostrov/boss**.

## Postup hráča (kde čo získa)
| Pásmo / ostrov | Nové zviera | Dáva | Odomkne |
|---|---|---|---|
| P1 všade | – | kamene, kokosy | **hod** kameňa / kokosu / oštepu (kokos z palmy zhodíš kameňom) |
| P1 Ostrov Stroskotanca | – | vlákno, palice | **prak** (kamienky ako munícia) |
| P1 Záhrada strážcov, Šumivý háj | **divá sliepka** (uteká, plaší sa) | mäso, **pierko** | šípy |
| P1 Šumivý háj (bambus) | – | bambus | **luk** (bambus + vlákno), kamenné šípy (palica + kameň + pierko) |
| P1 Hlinisko, Strážna skala | **leguán** (rýchly, malý cieľ) | mäso | tréning presnosti |
| P2 Ohnivá hora | – | obsidián | obsidiánové šípy |
| P2/P3 Sírne pramene + Džungľa | – | síra + živica | **ohnivé šípy**, ohnivá bomba (hod) |
| P3 Džungľa predkov | **divé prasa** (keď ho raníš, zaútočí) | veľa mäsa, **koža** | tulec (viac šípov), lepší prak |
| P3 Krokodílí močiar | **jedová žabka** (pestrá, svieti v noci) | **jed** | **fúkačka** + jedové šípky (otrávi / uspí) |
| po dielni (železo) | – | železo | železné šípy, **harpúna na lane**, kuša (neskôr) |

Pravidlo: nové suroviny sú výhradné pre svoje ostrovy (dopísať do `SUOSTROVIE.md`).

## Rozhodnutia (predvolené, dá sa zmeniť)
- **Pravé tlačidlo = mierenie** (kamera cez rameno), ľavé = hod/výstrel, dĺžka držania = sila.
  Pri kovaní a stavaní ostáva pravé tlačidlo ako doteraz (tam sa mieriť nedá).
- **Realistický oblúk** (gravitácia), pri hode ukáže bodkovanú dráhu; pri luku len zameriavač.
- Šípy/oštepy ostanú zapichnuté → dajú sa pozbierať (časť sa zlomí).

## Balíky a vlny
Sessions v jednej vlne nesmú meniť tie isté súbory. Ďalšia vlna začne až po merge predošlej.

### Vlna 1 (2 sessions naraz)
**A – Jadro strelby** · `src/strely.js` (nový), `src/obsah/strelne.js` (nový), `hrac.js`, `kamera.js`, `main.js`
- mierenie (Mys2), kamera cez rameno, zameriavač, nabíjanie sily
- fyzika projektilu (gravitácia, voda spomalí), zásah terénu/stromu/nepriateľa (`udriNepriatela`) / zvieraťa
- hod kameňa, kokosu, oštepu; kokos z palmy zhodený kameňom; zapichnutie + zber; animácia hodu postavy
- API pre ostatných: `vystrelProjektil({ typ, poz, smer, sila, dmg, efekty })`, definície projektilov v `obsah/strelne.js`
- konzola `hra.strely()`

**B – Zvieratá na lov** · `src/zivocichy_lov.js` (nový), `src/obsah/zivocichy.js`, `src/modely_zvierat.js` (nový), spawn podľa ostrova
- divá sliepka, leguán, divé prasa, jedová žabka (modely kódom, animácia, útek/útok, smrť → korisť)
- predmety: pierko, koža, jed, mäso (surové/pečené cez `PECENIE`)
- API: `zasiahniZviera(x, y, z, polomer, dmg, efekty) → bool` (volá ho A; dovtedy A volá cez bezpečný import)
- konzola `hra.zvierata()`

### Vlna 2 (2 sessions naraz)
**C – Prak, luk, šípy** · `obsah/strelne.js`, `obsah/recepty.js`, `obsah/nastroje.js`, modely zbraní
- prak, luk (natiahnutie = presnosť), šípy kamenné/obsidiánové/ohnivé, munícia v batohu, recepty + odomykanie

**E – Nepriatelia vs. strelba** · `nepriatelia.js`, `obsah/nepriatelia.js`, `modely_bossov.js`
- zásah z diaľky = nepriateľ ťa zbadá a príde, menší sa skryje/uteká
- 1 slabé miesto na bossa, ktoré sa dá trafiť len z diaľky (napr. žeravé kryštály lávového jaštera)

### Vlna 3 (2 sessions naraz)
**D – Fúkačka a jed** · stavy na nepriateľoch/zvieratách (otrava, spánok), fúkačka z bambusu, jedové šípky
**F – Strelba z kanoe + harpúna na lane** · `kanoe.js`, harpúna pritiahne rybu/korisť, hádzanie z lode na žraloky

### Vlna 4 (1 session + kontrola)
**G – Zapadnutie do hry** · úlohy v denníku (`obsah/ulohy.js`), listy z fliaš s náčrtmi luku/fúkačky,
`SUOSTROVIE.md`, vyváženie poškodenia a ceny munície, prejsť celý postup od štartu.

## Hotové?
- [x] Vlna 1: A, B (zlúčené 1. 12.)
- [x] Vlna 2: C, E (zlúčené 1. 12.)
- [x] Vlna 3: D, F + zapichnuté šípy (zlúčené 2. 12.) (F hotové 2. 12. – vetva kanoe-harpuna)
- [x] Vlna 4: G (2. 12., vetva strelba-zapadnutie – úlohy Lovec, listy, vyváženie, voda)

## Vyváženie (balík G, 2. 12.)
Melee zostáva silnejšie: obsidiánový meč 9, železný 8, Klepetový kyj 12 na úder (~1 úder/s) proti luku ~6 dmg/s (šíp 9 a ~1,75 s medzi výstrelmi).

| Strelivo / zbraň | dmg (plná sila) | Poznámka | Cena (recept) |
|---|---|---|---|
| hod kameňa / kokosu | 2,5 / 2 | omráčenie 0,35 / 0,8 s | zadarmo |
| prak (kameň) | 6 | rýchly, tichý; zlomí sa 30 % | 2 palice, 3 vlákna, list |
| kamenný šíp | 9 | zlomí sa 20 % | 4 ks = palica + kameň + pierko |
| obsidiánový šíp | 14 | zlomí sa 30 % | 4 ks = palica + obsidián + pierko |
| ohnivý šíp | 9 + horenie 4 s | zlomí sa 50 % | 4 ks = 4 kamenné + síra + živica |
| šípka (fúkačka) | 1,6 | tichá | 6 ks = bambus + pierko |
| jedová šípka | 1 + jed 12 s × 1,2 = ~15 | | 4 ks = 4 šípky + jed |
| uspávacia šípka | 0,4 + spánok 20 s | boss len spomalí | 4 ks = 4 šípky + jed + kvet |

| Cieľ | HP | Kamenný šíp | Obsidiánový šíp | Poznámka |
|---|---|---|---|---|
| sliepka | 6 | 1 | 1 | prak 1 zásah |
| leguán | 8 | 1 | 1 | prak 2 |
| divé prasa | 48 | 6 | 4 | zaútočí (13 dmg), po spánku sa chytí |
| žabka | 1 | – | – | chytiť nožom |
| Obrovský krab (boss) | 60 | 7 (slabé miesto ×2: 4) | 5 (slabé miesto: 3) | |
| Prastarý krokodíl | 170 | 19 (slabé: 10) | 13 (slabé: 7) | oko len pri otvorenej papuli |
| Pradávny lávový jašter | 230 | 26 (slabé: 13) | 17 (slabé: 9) | |
| Kraken | 270 | 30 (slabé: 15) | 20 (slabé: 10) | |
| Kamenný golem | 330 | 37 (slabé: 19) | 24 (slabé: 12) | |

Zmena: násobok slabého miesta bossov ×2,5 → ×2 (`obsah/nepriatelia.js`). Pierka dá 1 sliepka 2–4, takže kamenné šípy nie sú ani zadarmo, ani drahé.

## Prechod postupom (kontrola)
- Kameň → hod kokosu (úloha Lovec 1) → prak (len palice, vlákno, list) → leguán/sliepka (pierka) → luk (bambus len na Šumivom háji) → šípy (pierko) → obsidiánové šípy (P3) → fúkačka (bambus) + šípky (pierko) → jed zo žabky (Krokodílí močiar, nožom) → uspávacia šípka (jed + kvet) → harpúna (železo z dielne predkov, zbrojnica).
- Všetky úlohy overené udalosťami v konzole; recepty sa odomykajú predmetom (bambus, pierko, jed), nič nechýba.
