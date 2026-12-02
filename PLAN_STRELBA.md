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
- [ ] Vlna 4: G
