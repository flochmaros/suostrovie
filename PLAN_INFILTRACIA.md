# Plán: Infiltrácia Čierneho zuba (15. 12. 2026)

Príbehový oblúk pásma 4 od Slaného Brodu po maják 4. Hub (hlavná session) koordinuje, každá vlna = samostatné sessions vo worktree, hub po každej vlne zlúči do `main`, otestuje a pushne. **Toto je zmluva** – mená, udalosti a čísla tu platia pre všetky sessions. Ak ich session potrebuje zmeniť, zapíše zmenu sem (sekcia *Zmeny zmluvy*) a povie to v odovzdaní.

Súvisí s: `NAVRH.md` (Pásmo 4 – piráti a kraken), `SUOSTROVIE.md` (Slaný Brod, Lastovička), `CLAUDE.md` (piráti, osada).

## Príbeh v skratke
1. **Slaný Brod (háčik):** v rokline na čiernej pláži sa skrýva **preživší z Lastovičky** (lodník, NPC). Povie, že jeho kamaráti sú zajatí v Čiernom zube a že piráti ich **kŕmia krakenovi**, aby ich nechal na pokoji. Dá hráčovi **šaty mŕtveho piráta** a jeho **verbovací list**.
2. **Príchod – voľba:** spredu cez bránu ako nováčik (prevlek + list), z mora kanálom na JZ (v noci, bez krytu), zozadu cez útesy (prevlek zo sušiaka, „objaví sa“ v osade).
3. **Život v osade (1–2 herné dni):** ukazovateľ **Kryt**, práce pre pirátov (sudy, hliadka, kocky, jedlo väzňom), krčma večer. V krčme sa hráč dozvie o **obete na splň**.
4. **Sabotáže (voliteľné):** uspávací prášok do rumu, mokrý prach v zbrojnici, zaklinené delo, falošné svetlo na útesoch (zapáliť alebo sabotovať = morálna voľba), väzni varovaní.
5. **Noc útoku = noc pred obetou:** čím lepšia príprava, tým ľahšie. Oslobodenie námorníkov, krádež lode, kapitánova truhlica.
6. **Útek + Hľadanosť:** hliadkové člny (veľké lode im potopil kraken, viď `SUOSTROVIE.md`); ukradnutý koráb je ich posledná loď, preto naháňajú zúfalo; jediná cesta von je Krakenov kotol.
7. **Kraken → maják 4:** kapitán sleduje hráča k kotlu, po krakenovi ujde cez prieliv do Hmly. Hľadanosť zmizne, osada sa neskôr zmení na priateľský prístav (`NAVRH.md`).

**Pravidlá dizajnu:** infiltrácia je voliteľná (útok z mora bez prevleku musí stále dokončiť príbeh, len ťažšie) · termín obete je mäkký (zmeškaný splň = prídeš o jedného námorníka, obeta sa posunie na ďalší splň, nikdy game over) · Kryt nesmie byť prísny (žiadne odhalenie za jeden krok).

## Zmluva – spoločné mená

### Stav infiltrácie – `src/infiltracia.js` (vlastní C)
```js
export const INF = {
  rezim: 'cudzinec',   // 'cudzinec' (osada ťa nepozná) | 'naborar' (prijatý nováčik) | 'odhaleny' (kryt padol / zaútočil) | 'nepriatel' (po noci útoku)
  kryt: 100,           // 0..100, len v režime 'naborar'
  list: false,         // ukázal verbovací list pri bráne
  heslo: false,        // pozná heslo (rozhovor, kocky, výsluch)
  prijatyCas: null,    // herný čas prijatia
  sabotaze: new Set(), // id sabotáží (vlastní E)
  prace: {},           // id práce -> počet (vlastní D)
};
```
Do vlny 2 súbor neexistuje; A a B naň **nesiahajú**.

### Udalosti (`dispatchEvent(new CustomEvent(meno, { detail }))`)
| meno | detail | kto posiela | kto počúva |
|---|---|---|---|
| `hluk` | `{x, z, dosah, druh}` | už existuje | piráti |
| `podozrenie` | `{p, kolko, dovod, x, z}` | A (zmeny, telá, stopy), C (kryt) | C (kryt), HUD |
| `telo` | `{id, stav: 'nesie'|'polozene'|'skryte'|'najdene'}` | A | C, E |
| `kryt` | `{hodnota, zmena, dovod}` | C | HUD, D, E |
| `infRezim` | `{rezim, predtym}` | C | D, E, F |
| `praca` | `{id, hotovo}` | D | C (kryt +), Denník |
| `sabotaz` | `{id}` | E | C, noc útoku |
| `obeta` | `{noc, stav: 'ohlasena'|'dnes'|'zmeskana'|'zrusena'}` | E | Denník, D |
| `hladanost` | `{uroven}` 0..3 | F | HUD, piráti na mori |
| `lov` | `{typ: 'infiltracia', id}` | všetci | úlohy v Denníku (`hlasUlohy`) |

### Funkcie medzi časťami
- **A** pridá do `pirati.js`: `export function pridajPodozrenie(p, kolko, dovod, kam)` – jediné miesto, kde sa zvyšuje `p.meter` z „podozrivých vecí“ (C cez ňu bude riadiť aj reakcie na nováčika). A tiež `export function videlHraca(p)` netreba – C si zrak vezme z `pirati_zmysly.js` `zrak()`.
- **B** pridá do `src/vystroj.js`: `export function prevlek()` → 0..1 (podiel nasadených kusov pirátskej sady, 3 kusy). Do `src/pocasie.js`: `export function nociDoSplnu(cas)` (0 = dnes v noci je spln) a `export function nastavSplnO(noci, cas)` (posunie `fazaPosun`, ukladá sa ako doteraz).
- **C** pridá `src/infiltracia.js`: `INF`, `zmenKryt(o, dovod)`, `nastavRezim(r)`, `jeNaborar()`, ukladanie `ulozInf/nacitajInf`, konzola `hra.infiltracia()` so skokmi do situácií.
- Každá ďalšia časť pridá do `hra.infiltracia()` svoj skok (`'brana'`, `'den'`, `'krcma'`, `'noc'`, `'utek'`), aby sa dalo testovať bez hrania od začiatku.

### Predmety (vlastní B, v `src/obsah/predmety.js` + `obsah/vystroj.js`)
`pirat_satka` (hlava), `pirat_vesta` (telo), `pirat_nohavice` (nohy) – sada **„Pirátsky prevlek“**, obrana ~0 (nie je to brnenie) · `verbovaci_list` (dá sa prečítať) · `uspavaci_prasok` (recept: kvet + jed? – B navrhne, E použije) · `rum` (fľaša; E použije ako návnadu, B len predmet + model).

### Čísla (štart, ladí G)
- Kryt: prijatie s listom 100, bez listu (cez útesy/sušiak) 60. Strata: beh pred pirátom −2/s, zbraň v ruke −6/s, zakázané miesto −4/s (kapitánova veža, zbrojnica, väzenie bez práce), páčenie videné −35, telo nájdené −25 všetkým nováčikom. Zisk: práca +10, kocky +5, noc v kasárňach +10. Pri 0 → `odhaleny` + poplach.
- Obeta: ohlási sa pri prijatí, **2. noc po prijatí** (C/E posunie mesiac cez `nastavSplnO(2)`), potom každý ďalší splň (cyklus 8 nocí) – zmeškaná = 1 námorník menej.
- Hľadanosť: 1–3, klesá o 1 za herný deň mimo pásma 4 alebo zmenou vlajky; po majáku 4 → 0 natrvalo.

## Vlny a vlastníci súborov
| vlna | session | úloha | vlastní súbory (nikto iný v tej vlne) |
|---|---|---|---|
| 1 | **A · Základ stealthu** | piráti si všímajú zmeny (otvorené dvere, chýbajúci kolega, telo), nosenie a skrývanie tiel (uspatý/mŕtvy pirát: E zdvihne, pomalá chôdza, skrýša = krovie, debna, voda), stopy v mokrom piesku (príliv ich zmyje), `pridajPodozrenie` | `pirati.js`, `pirati_zmysly.js`, `pirati_dvere.js`, nové `pirati_tela.js`, `stopy.js`, `obsah/pirati.js` |
| 1 | **B · Príbehový obsah** | preživší na Slanom Brode (NPC s menu na E, rozhovor v 2–3 krokoch), pirátsky prevlek (3 kusy + modely, `prevlek()`), verbovací list, rum, uspávací prášok, kapitánove listy (2–3, príbeh obete a krakena), kapitola v Denníku (pokračovanie k5 alebo nová `k6 Infiltrácia`), `nociDoSplnu`/`nastavSplnO` | `ostrovy/p4z_osada.js` (+ `p4z_*`), `obsah/predmety.js`, `obsah/vystroj.js`, `modely_vystroja.js`, `vystroj.js`, `obsah/ulohy.js`, `pocasie.js` (len 2 funkcie), nový `brod_prezivsi.js` |
| 2 | **C · Prevlek a Kryt** (silnejší model) | `infiltracia.js`, HUD Krytu, pravidlá, brána (stráž preverí, list/heslo), piráti k nováčikovi (pozdrav, „čo tu robíš?“, pošlú preč z kapitánovej veže), prijatie → režim `naborar`, posteľ v kasárňach | `infiltracia.js`, `pirati.js`, `pirati_zmysly.js`, nový `ui/infiltracia.css` |
| 3 | **D · Život v osade** | 4 práce (sudy do skladu → pivnica/tunel, nočná hliadka na hradbe, kocky v krčme → kľúč/heslo, jedlo väzňom → varovanie), krčma večer (spev, hluk prekryje kroky) | nový `osada_prace.js`, `obsah/osada_prace.js` |
| 3 | **E · Sabotáže a noc obety** | uspávací rum (piráti spia tvrdšie), mokrý prach (muškety zlyhajú), delo, falošné svetlo na útesoch (voľba), obeta na splň (scéna; zmeškaná = námorník menej), noc útoku podľa prípravy | nový `osada_sabotaz.js`, `obsah/osada_sabotaz.js` |
| 4 | **F · Útek a Hľadanosť** | hviezdy v HUD, lovecké hliadkové člny (spoznajú ukradnutú loď), vlajka, kapitán sleduje do kotla, po krakenovi ujde do Hmly, hľadanosť → 0 po majáku 4 | nový `hladanost.js`, `pirati_more.js`, `kraken_suboj.js` (len háčik) |
| 5 | **G · Prehratie oblúka** (silnejší model) | celé od Slaného Brodu po maják 4 oboma cestami, ladenie čísel, tempa, chýb medzi časťami | všetko |
| neskôr | H · Priateľský prístav | osada po víťazstve (obchod, oprava lodí) | – |

V vlne 3 D a E bežia naraz: do `pirati.js` / `infiltracia.js` pridávajú len **háčiky** (malé, na konci súboru, označené komentárom `// D:` / `// E:`), hub ich pri zlúčení skombinuje.

## Každá session – „hotové, keď…“
- Funguje v hre, otestované podľa `CLAUDE.md` (JS konzola, screenshoty pri vizuálnych veciach), konzola bez chýb, `hra.sim` scenár.
- Skok v `hra.infiltracia()` (od vlny 2) alebo vlastný konzolový príkaz (vlna 1).
- Riadok v `CLAUDE.md` (tabuľka Štruktúra), záznam v `dennik/`, commit na vlastnej vetve.
- Krátke odovzdanie: čo je hotové, čo nie, zmeny zmluvy.

## Zmeny zmluvy
_(sessions sem píšu zmeny mien/udalostí/čísel)_

- **A (16. 12.):** udalosť `podozrenie` má `p` = **id** piráta (číslo) a navyše `pirat` = objekt. `pridajPodozrenie(p, …)` berie objekt piráta, `kolko` 0..1 (od 0.35 ide pozrieť), boj nespustí (meradlo max 0.95).
- **A:** `telo` posiela `nesie | polozene | skryte | najdene`; prebudenie stav vynuluje bez udalosti.
- **A → C:** prevlečený nováčik má v osade stopy ignorovať: `STOPY.vsimaj = false` (`obsah/pirati.js`). Nesenie tela pred pirátom plní meradlo 3× (`TELA.vidiNesenie`) – C by mal pri tom zhodiť Kryt (`hrac.nesieTelo`).
- **A:** malé zásahy mimo vlastných súborov: `hrac.js` (`nesieTelo`: pomalšie, bez behu, skoku, úderu), `main.js` (bez streľby pri nesení, `cas` do `aktualizujPirati`), `osada_veci.js` (`debnyPri`).
**B (príbehový obsah):**
- `nociDoSplnu(cas)` počíta „dnešnú noc“: po 6:00 do poludnia už nasledujúcu; `nastavSplnO(noci, cas)` posúva rovnako (na začiatku hry `nociDoSplnu` = 0).
- Predmety s poľom `cita: '<id listu v SPRAVY>'` sa čítajú na F (main.js volá `precitajSpravu`). `verbovaci_list` má id listu `verbovaci_list`.
- Listy pre osadu sú v `obsah/spravy.js` (id `kapitan_obeta`, `kapitan_svetlo`, `kapitan_prieliv`); C/D ich môžu pridať do `ZARIADENIE` (`list: '<id>'`) – napr. kapitánova veža. B ich tam nepoložil (súbory `obsah/osada_veci.js` vlastní niekto iný).
- Úlohy `k6_*` sa plnia udalosťou `lov` `{typ:'infiltracia', id}` s id: `prezivsi`, `prevlek` (B, hotové), `brana` (C), `praca`, `obeta` (D/E: ohlásená v krčme), `sabotaz` (E), `noc` (E), `utek` (F).
- `uspavaci_prasok`: recept 1 jed + 2 kvet + 1 huba → 3 kusy (kľúč `jed`). E ho môže primiešať do `rum` (obe predmety existujú, bez mechaniky).
- Šaty sa dajú dostať aj inde: `pirat_*` nemajú recept; C/D môžu dať sušiak v osade (zloží 3 kusy) – `PIRAT_PREVLEK` v `obsah/vystroj.js`.
**C (prevlek a Kryt, 16. 12.):**
- `INF` má navyše `noci` (prespané noci v kasárňach) a `povolene` (Set zakázaných miest, ktoré práca dočasne povolí: `'sidlo' | 'zbrojnica' | 'vazenie'`) – D si ich pri práci pridá a potom zmaže.
- Ďalšie exporty: `KRYT` (čísla), `odhal(dovod)`, `prijmi('list'|'heslo'|'bez')`, `infVidi(p, v)`, `tichoKroky()`, `zona(p)`, `SKOKY` (D/E/F sem pridajú svoje skoky pre `hra.infiltracia().skok(...)`).
- Heslo pri bráne = Kryt **80** (list 100, bez listu 60 cez `prijmi('bez')`). Pri bráne treba **plný** prevlek (3/3).
- „Brána“ = brána citadely (stráže `straze[0]`, `[1]`); kasárne aj kapitánovo sídlo sú za ňou. Kapitánova veža = budova `sidlo`, zbrojnica = pravá časť kasární (lokálne x > 3,2).
- `praca` detail môže mať `kryt` (vlastný zisk namiesto +10); `hotovo: false` sa ignoruje. Kocky: D volá `zmenKryt(KRYT.kocky, 'kocky')`.
- Pomalá obnova Krytu: po 30 s bez priestupku +0,1/s, najviac do 70 (aby Kryt nebol prísny).
- Obetu pri prijatí C len posunie (`nastavSplnO(2, cas)`), udalosť `obeta` neposiela (to je E).
- Uloženie: `ulozInf()` je v `ulozPirati().inf` (main.js sa nemení).
- Cudzinec v plnom prevleku: piráti ho neútočia (oslovia ho a pošlú k bráne), kým nemá zbraň v ruke, nie je za bránou citadely / v zakázanom mieste, nenesie telo a nie je poplach; v noci zblízka ho plnia pomalšie. Odhalenie je zatiaľ trvalé (`reset()` v konzole) – G môže pridať návrat.
**D (život v osade, 17. 12.):**
- Prácu dáva **Kvartirmajster Hák** (pirát id 70, pri bráne citadely), v kockách je súper **Starý Kosť** (id 71, v krčme). Piráti id 70–71 sú obsadené.
- Udalosť `praca` posiela D s `{id: 'sudy'|'hliadka'|'kocky'|'jedlo', hotovo: true}` (kocky s `kryt: KRYT.kocky`); každá práca raz. `lov` id `praca` a `obeta`.
- Udalosť `obeta` (`{noc, stav}`) D **neposiela** – ohlásenie v krčme je `lov {typ:'infiltracia', id:'obeta'}` a `PR.obeta` v `osada_prace.js` (`export const PR`). E na to môže naviazať.
- Pre E/F: `PR.tunel` (hráč objavil pivnicu a tajné dvere), výhra v kockách dá `INF.heslo` a kľúč od prachárne (`dajKluc('prachar')`); krčma večer je `krcmaVecer()`.
- Nové: `hrac.nesieSud` (nesie sud: pomalšie, bez behu, skoku, boja), `konzolaPomoc.p` v `infiltracia.js` (teleport, hodina, postav, daj) pre skoky ďalších častí, `KOCKY.heslo` = „Kraken spí“.
**E (sabotáže a noc obety, 17. 12.):**
- Id sabotáží: `rum`, `prach`, `delo`, `svetlo` (`INF.sabotaze`, udalosť `sabotaz` {id} + `lov` `sabotaz`). `svetlo` je jediná podoba „falošného svetla“: prestaviť lampu tak, aby hliadkový čln narazil na útes (morálna voľba „rozbiť lampu“ nie je).
- Udalosť `obeta` {noc, stav} posiela E (`ohlasena` po `lov obeta` od D, `dnes` večer splnu, `zmeskana`, `zrusena`); `noc` = číslo noci (`cisloNoci`).
- Noc útoku: začne zásahom pri člne alebo prvým oslobodením z klietky, ak bol hráč prijatý / niečo sabotoval. Po 25 s + 20 s za sabotáž poplach, režim `nepriatel`, posily 6/4/2/1/0. `lov noc` sa pošle ráno (po 2 min) alebo s ukradnutou loďou.
- Námorníci majú nové stavy `obeta` (sedí v člne, neukladá sa) a `obetovany` (ukladá sa). Obeta nikdy nezníži počet námorníkov pod `MIN_POSADKA`; potom je obeťou stroskotanec.
- Bez prevleku (útok z mora) sa noc útoku ani obeta nezapínajú, kým hráč nepočul o obete (`PR.obeta` / `INF.prijatyCas`) alebo nesabotoval.
- **Pre F:** `SB` a `obetaStav()` v `osada_sabotaz.js`; potopený čln = `clny[SB.cln].mrtvyCas = Infinity`.
**F (útek a hľadanosť, 17. 12.):**
- Hviezdy 0–3 v `HL.u` (`hladanost.js`), udalosť `hladanost` {uroven}. Krádež lode = 3; odhalenie +1, noc útoku aspoň 2, prvý oslobodený zajatec +1, poplach pri 0 hviezdach → 1.
- Klesanie (namiesto „1 za herný deň“): po 45 s bez dohľadu −1 za 6 min, mimo pásma 4 dvakrát rýchlejšie; na ukradnutej lodi v pásme 4 neklesne pod 1. Výmena vlajky −1 len raz.
- Veľké lode nie sú: naháňajú len 3 hliadkové člny (pri 2 hviezdach 1 lovec, pri 3 dvaja; `c.lov`).
- Koniec naháňačky: víťazstvo nad krakenom / maják 4 → `HL.koniec`, `lov utek`, kapitán `preč`, člny sú mierumilovné; obeta na spln sa už neohlasuje (`znama()` v `osada_sabotaz.js`).
- Háčik `krakenPre()` v `kraken_suboj.js`; loveckým člnom sa vyhýba súboj (počas neho `mier`).
- **Pre G:** delá pevnosti po krakenovi stále strieľajú pri poplachu (priateľský prístav rieši H). Trasa `PEVNOST.lod.vyplavanie` opravená (ide kanálom von).
