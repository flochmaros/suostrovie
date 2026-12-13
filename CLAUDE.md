# Hra – inštrukcie pre Claude

Vlastná 3D hra v prehliadači (PC): **open world tropické súostrovie** – nekonečne veľa náhodne generovaných ostrovov, plavba na kanoe, neskôr zbieranie, výroba, stavanie. Inšpirácia žánrom „cozy survival“ – nekopírujeme žiadnu konkrétnu hru (názov, vzhľad, mapy).

## Používateľ (rovnaký režim ako Hydrofonic Farm)
- Píše po slovensky → odpovedaj po slovensky, stručne.
- Začiatočník (Arduino). **Ty píšeš kód a git, on hrá a testuje.** Krátko vysvetli, čo kód robí – chce sa učiť.
- **Automaticky, bez pýtania:**
  1. po každom dokončenom kroku zapíš do `dennik/RRRR-MM-DD.md` (čo sa robilo, čo som sa naučil),
  2. hneď commitni (a pushni, ak má repo `git remote`).
  Nepýtaj sa „mám commitnúť?“ – len povedz, čo si urobil.

## Šetrenie tokenov
- Používaj open-source knižnice (Three.js z CDN, `three/addons`) namiesto písania vlastných.
- Čítaj súbory cielene (Grep), nie celé, ak to nie je nutné.
- **Testovanie v hre – úsporne:**
  - Logiku over textom: `javascript_tool` (`hra.sim(...)`, `hra.dielna()`, stav objektov), `read_console_messages` na chyby. Žiadny screenshot na overenie čísel, UI textu či chýb.
  - Na načítanie **nečakaj screenshotmi** – čakaj v JS: `await new Promise(r=>{const t=setInterval(()=>{if(window.hra&&!document.getElementById('nacitanie')?.textContent){clearInterval(t);r()}},500)})`.
  - Screenshot len pri **vizuálnej** zmene (model, shader, UI vzhľad), vždy `scale: 0.4`, výrez cez `zoom` namiesto celej obrazovky.
  - **Najviac 3 screenshoty na úlohu.** Viac len keď niečo vizuálne opravuješ – a po oprave 1 kontrolný, nie sériu.
  - Ak úlohu robí podriadená session, ona testuje; hlavná session už screenshoty neopakuje.
- Jedna väčšia funkcia = jedna session.

## Technika
- Bez buildu: `index.html` + ES moduly v `src/`, Three.js 0.160.0 cez importmap z jsDelivr.
- **Web (verejný):** https://flochmaros.github.io/suostrovie/ – repo `flochmaros/suostrovie`, GitHub Pages z vetvy `main`; každý push sa do ~1 min objaví na webe.
- Spustenie lokálne: `python server.py` v tomto priečinku (server bez cache) → http://localhost:8125 (alebo `.claude/launch.json` „hra“).
- Repo: https://github.com/flochmaros/suostrovie (GitHub Pages) – po každom commite **push**.
- Svet je deterministický zo `SEED` (`src/svet.js`): rovnaký seed = rovnaké ostrovy.

## Štruktúra
| Cesta | Obsah |
|---|---|
| `src/menu.js`, `src/sloty.js` | hlavné menu + loading, 3 sloty ukladania (slot 1 = starý kľúč) |
| `src/main.js` | štart, hlavná slučka, HUD, udalosti (úder, zber), ukladanie, `window.hra.sim()` na testy |
| `src/grafika.js` | renderer, obloha, slnko + tiene, bloom; 2 prechody (svet bez vody → textúra pre vodu) |
| `src/ocean.js` | shader vody (vlny, lom, hĺbka, pena, odlesky) + `vyskaVody(x,z,t)` (rovnaký vzorec v JS aj GLSL), príliv |
| `src/svet.js` | bunky 520 m, ostrovy + biómy, terén (kaustiky, mokrý piesok), predmety na zemi; v pásmach 1–4 len ručné ostrovy (P2 močiare, P3 sopky + Tichá zátoka, P4 Búrkové útesy: pevnosť, Krakenov kotol…) + ostrovčeky (`ostrovNa`, `klucOstrova`); v pásme 4 ostrovčeky (62 % buniek) aj útesy ležia pri dvoch bariérových reťazcoch (`polomerRetaze`) |
| `src/skaly_more.js` | **skalné polia v mori**: zhluky skál/stĺpov/platní (`generujPolia()` zo `SEED`, hustota po pásmach, jadrá prúdov z NAVRH.md voľné), kolízie cez zoznam útesov v `utesy.js`, modely po sektoroch (instancing), pena na vrstve vody aj pri podvodných útesoch; konzola `hra.skaly()` (`'tp'`, `'zhluk', n`, `'zobraz', false`) |
| `src/ostrovceky_utesy.js` | ostrovčeky pásma 4: skalný stĺp, skalka s plážou, dvojitý stĺp, piesočná kosa; tvar terénu, modely stĺpov, naplavené drevo, hniezda, vraky; smer veterných paliem `VIETOR_UTESOV` |
| `src/ostrovy/` | **ručne navrhnuté ostrovy** (1 súbor = 1 ostrov: tvar, farby, zóny vegetácie, predmety, pamiatky); polohy + API v `index.js`, pomocné funkcie `pomoc.js`; návrh a príbeh `SUOSTROVIE.md` |
| `src/utesy.js` | útesy pod hladinou v pásme 4 (trhajú trup, pena, skaly pri odlive): `utesPod(x, z, r)`, `zoznamUtesov()`, `narazUtesu` (háčik v kanoe.js); ručné pásy + generované po celom kruhu zo `SEED` (skupiny s priechodmi, skaly pri ostrovčekoch, vyhýbajú sa ručným ostrovom); kreslia sa po 32 sektoroch, vidno ich aj na mape |
| `src/prudy.js`, `src/obsah/prudy_data.js` | **morské prúdy** (M1): 22 prúdov z `NAVRH.md` (`DEFS`: rýchlosť, šírka, `p4`, `skryty`) + vír Kotla (`VIR`, kruh); `prudNa(x, z)` → `{ vx, vz, sila, id }` (mriežka 128 m, mäkké okraje, súčet prúdov so stropom), `zoznamPrudov()` pre skalné polia. Body sú predpočítané v `prudy_data.js` (≥150 m od brehu; Búrkový prstenec a Protiprúd vedú okolo pásma 4 tak, že každý ostrov pásma 4 je do 300 m od prúdu) – prepočet `hra.prudy().prepocitaj()` a nové dáta uložiť do súboru. Háčik `aktualizujPrudy(dt, cas, k)` volá `main.js` pred `kanoe.aktualizuj` (posúva `poz` lodí a plávajúceho hráča, nie je v `kanoe.js`); burka ×1,5 (všetky prúdy), pásmo 4 po majáku 4 ×0,6, vír po krakenovi ×0,25. Vzhľad: pruhy peny a plávajúce drevo/riasy (instancing, len ≤120 m od hráča), vlastný šum vody cez `zvukovyKontext()`. Mapa: šípky prúdov (`kresliPrudyNaMape` v `mapa.js`; hrúbka podľa sily, pasce `past` červenkasté, neobjavené len slabé čiarkované; tlačidlo „Prúdy“ a kláves **P** na otvorenej mape, stav v localStorage `prudyNaMape`), úseky sa odkryjú preplávaním, ukladá `hmla.js` (`hmla.p`); Pašerácky kanál až po 5 s v ňom, dev bez hmly ukáže všetko. Konzola `hra.prudy()` (`zoznam()`, `na(x,z)`, `odkry()`, `teleport(id)`, `ukaz()`, `nepokryte()`), F2 → Svet → Prúdy |
| `src/horor_zona.js` | hororový ostrov Tichá zátoka za behu: nočný odliv, kolízie a tma v jaskyni, nočná hmla; ostrov je v `ostrovy/ticha_zatoka*.js` (`hororovaZona(x,z)`, `tichaZatoka`) |
| `src/pevnost.js`, `src/pevnost_model.js`, `src/ostrovy/pevnost_plan.js`, `modely/pevnost/`, `nastroje/blender/pevnost.py` | **Čierny zub = prístavné mesto z vrakov** (+ Strážna veža, Pašerácka jaskyňa): zóna `pevnost` je v počiatku ostrova (a=0, zóna u,v = lokálne x,z ostrova, `dosah` 340). Terén dáva analytická `teren(x,z)` + maska `maskaMesta` (rampa z prístavu na skalu kapitána, rokliny, kopce pre stráže, terasy pod budovami; `cierny_zub.js` ju zmieša do `vyska`). Pôdorys (kolízie `K`, kreslenie `D`, svetlá `L`) je v `pevnost_plan.js`: móla A–D, kotvisko lode s 2 lanami, loďenica, sklad z vraku s poklopom, zbrojnica, krčma, kuchyňa, námestie, ~34 chatrčí na pilótach, väznica s 4 klietkami, pevnosť na skale (hradby, 4 veže, brána s pákou, 6 diel, kasárne, dom kapitána, signálny kôš), mosty B1–B4, 3 strážne kopce. Meshe sa zlievajú po 70 m úsekoch; kolízie cez mriežku 16 m. Modul z Blenderu `trup`, `stojan` (`?bezglb` = tvary z kódu). **Dáta pre AI** `PEVNOST` (hliadky 6 mien, `straze` presne 11, delá, `lod` + `lana`/`kotva`, klietky, kapitán, `svetloV`, `vidno`, **`uzly`/`hrany`/`uzlyMena`**, **`miesta`** (typ,x,y,z,smer), **`zbrojnica`** (stojany so zbraňou), `postele`, rozšírený `pristav`); konzola `hra.pevnost()` (`.pocty`). Podrobnosti: `side-session-notes/…/P2B-odovzdanie.md` |
| `src/pirati.js`, `src/pirati_zmysly.js`, `src/pirati_more.js`, `src/pirati_miesta.js`, `src/npc.js`, `src/obsah/pirati.js`, `src/ui/pirati.css` | **živí piráti a NPC** (P2-A): život cez deň (`zivot` v `POSADKA` = chodia po miestach činností z `PEVNOST.miesta`, fallback `pirati_miesta.js`), taktika (`TAKTIKA`: 2–3 útočia, ostatní krúžia, strelci kryt `PEVNOST.ukryty`), strach/vzdanie/útek/rozpŕchnutie (`STRACH`, udalosť `piratZbran`), námorníci po oslobodení bez teleportov (zbrojnica → nasledujú → bojujú, padnutý = `raneny`, E zdvihne / za mnou–čakaj), útek k lodi ako scéna (laná, kotva, vlny, odplavba; `SCENA`), konzola `hra.pirati()` (`taktika()`, `vzdaj(i)`, `scena()`, `zivot()`); pôvodne: rozpis posádky deň/noc (`POSADKA`), zmysly (kužeľ, `svetloV`, zakrádanie C, udalosť `hluk`), podozrenie → poplach → signál z veže + posily, boj (šabľa, pištoľ, mušketa, kapitán), uspávacia šípka a úder zozadu, delá na hradbách (rozbiť guľou / zakliniť E), hliadkové člny, klietky (kľúč / páčenie E), krádež lode s posádkou (min. 2), bublinky a menu na E; cesty po bodoch `UZLY`; zásahy hráča cez `cieleNavyse` v boj.js; konzola `hra.pirati()` (`poplach()`, `upokoj()`, `oslobod()`, `kluc()`, `ukradni()`, `obnov()`, `zoznam()`), F2 → Piráti |
| `nastroje/ostrov.html` | náhľad ostrova zhora bez hry (`?id=<id>`, `?id=vsetky`); zadanie pre tvorcu ostrova `nastroje/ZADANIE_OSTROVA.md` |
| `src/vegetacia.js` | rozmiestnenie rastlín podľa biómu, uzly (hitbox, životy, pád), zber plodov + dorastanie (`najdiZber`, `stavRastlin`) |
| `src/svet/modely.js` | modely rastlín kódom + materiály s vetrom |
| `src/moby_glb.js`, `modely/moby/`, `nastroje/blender/moby_*.py`, `mob.py` | **nepriatelia z Blenderu**: pivoty s menami ako v JS (animácia ostáva v kóde), `mobGLB(meno)` → `{ g, uzol, mat }`, pôvodné modely kódom = fallback; postup v `nastroje/blender/MOBY.md` |
| `src/ludia.js`, `modely/ludia/clovek.glb`, `nastroje/blender/ludia_*.py` | **ľudia** (piráti, kapitán, zajatí námorníci): kostra + 19 klipov z Blenderu, `await nacitajLudi()`, `vytvorCloveka({ druh, seed, variant, zbran })` → `hraj/aktualizuj/kost` (API v hlavičke, `KLIPY`, `VARIANTY`); pirát bez `variant` = náhodná kombinácia zo seedu (12 ručných vzhľadov, 6 stavieb tela `STAVBY`), diely spojené do 1 meshu; skript `ludia_clovek.py` (diely `ludia_diely.py`, animácie cez IK `ludia_anim.py`); náhľad `nastroje/ludia.html`, v hre `hra.ludia(klip)` / `hra.ludia('dav')` / `hra.ludia(false)` |
| `src/svet/glb.js`, `modely/rastliny/`, `nastroje/blender/` | **modely z Blenderu**: `.glb` (objekt `zaklad` + `plody`, farby vo vrcholoch) nahradia varianty v `DRUHY` (zoznam `GLB`); skripty pre Blender 4.5 (`blender -b --python nastroje/blender/palma.py`); `?bezglb` = pôvodné modely; strážiť počet trojuholníkov |
| `src/zivocichy.js` | kraby, ryby, vtáky, motýle, korytnačka, delfín (`najdiUlovok`) |
| `src/zivocichy_lov.js`, `src/modely_zvierat.js`, `modely/zvierata/`, `nastroje/blender/zviera_*.py` | **zvieratá na lov** (sliepka, leguán, prasa, žabka; `ZVIERATA`: HP, hitbox, korisť, počty na ostrovoch), modely z Blenderu (farby vo vrcholoch, pomocník `zviera_pomoc.py`; z neho je aj korytnačka), korisť `obsah/modely_koristi.js`; `zasiahniZviera(x,y,z,polomer,dmg,efekty)`; F2 → Boj / príkaz `zviera <druh>`, konzola `hra.zvierata()` |
| `src/postava.js` | model postavy (kĺby `J` používa `hrac.js`) |
| `src/strely.js`, `src/obsah/strelne.js`, `src/ui/strely.css` | **hádzanie a streľba**: pravé tlačidlo mieri, ľavé nabíja, pustenie hodí; `vystrelProjektil({ typ, poz, smer, sila, dmg, efekty, strelec, slot })`, typy v `STRELNE`, hádzateľný predmet má `hod`, **strelná zbraň** `strelna` (prak, luk, **fúkačka** – tichá, šípky obyčajná/jedová/uspávacia; strelivo z batohu, Q/koliesko mení šíp, po dlhom natiahnutí sa trasie ruka), ohnivý šíp (`ohen` v type, `efekty.horenie`); postoj a ruky pri zbrani (IK) `src/hrac_strelba.js`, modely `obsah/modely_strelnych.js`; zber zapichnutých vecí (E), zvieratá cez `zasiahniZviera` z `zivocichy_lov.js`; konzola `hra.strely()`, `hra.vystrel({...})` |
| `src/strely.js` (prachové zbrane) | **pištoľ a mušketa** (`pistol`, `musketa`, `strelna.prask`): nabíjanie R / ľavé pri mierení (3 s / 5,5 s, spotrebuje `gulka` + `pusny_prach`, pomalšia chôdza `h.nabijaSa`, pásik v `#municia`), výstrel okamžitý (ľavé pri mierení), spätný ráz kamery, záblesk + dym, `hluk` 80/110 m (`def.hluk`), zlyhanie v daždi/brode (`sancaZlyhania`), `piratZbran` {x,y,z,zbran} → zbraň + guľky + prach na zem (`polozPredmet` v polozene.js); recepty uhlie/prach/guľky v `obsah/recepty.js` |
| `src/stavy.js` | **jed a spánok** z fúkačky (čísla `STAVY`: trvanie, tik, spomalenie, otrava hráča; Zzz sprite). `efekty.jed/spanok/ticho` posiela projektil, spracúva `zivocichy_lov.js` (spiace zviera sa chytí na E → korisť + bonus `bonus`, `najdiChytenie`; žabka holou rukou otrávi hráča) a `nepriatelia.js` (bossa spánok len spomalí) |
| `src/harpuna.js`, `src/lov_more.js`, `src/obsah/harpuna_obsah.js` | **harpúna na lane a lov na mori**: `lanova_harpuna` (typ `harpuna` v `STRELNE`, `lano: true`) letí s viditeľným lanom, zapichne sa do ryby/žraloka/suda/dreva/zvieraťa/zeme; ľavé = navíjanie, pružina, čísla `LANO` a `ZRALOK` na začiatku súboru; napätie vidno na farbe lana a oblúku `#lanoUkaz`, lano praskne až po 1 s nad hranicou; **žralok bojuje v trhnutiach** (príprava → trhnutie → únava, vitalita; počas trhnutia povoľ, v únave navíjaj, vyčerpaného dorazíš pri lodi, korisť `zralocie_maso`/`zraloci_zub`), X = pustiť; `lov_more.js` = zásahy projektilov na mori (`trafMore`: ryba → plávajúca korisť, žralok má 30 HP) a práca s cieľmi lana; strelba z kanoe (`vstupStrely(dt, povolene, sedi)`, `kanoe.mieri`); konzola `hra.harpuna()` |
| `src/zapichnute.js` | **zapichnuté projektily v zvieratách/nepriateľoch/bossoch**: typ s `doTela` (šípy, oštepy) sa pripne (`attach`) k mesh-u modelu cieľa presne v mieste zásahu a hýbe sa s ním; limit 8 na cieľ, po smrti/despawne spadnú a dajú sa zobrať; `zapichniDoCiela(v, kandidati)`, v `strely.js` stav `'telo'`; konzola `hra.strely().vTele` |
| `src/nastroje.js` | poškodenie podľa nástroja, opotrebenie |
| `src/preziti.js` | hlad, smäd, zdravie, jedenie (F), omdletie |
| `src/more.js` | morské dno, koraly, riasy, vraky s pokladom, žraloky, medúzy, sudy (`najdiMorskyZber`) |
| `src/pocasie.js` | deň/noc (24 min), mesiac, hviezdy, oblaky, dážď, búrka; nastavuje `uNoc` (plankton, medúzy) a nočné farby |
| `src/noc.js` | svetlušky (volá sa z pocasie.js); svietiaci plankton je v `ocean.js` (`porucha(x,z,r)`) |
| `src/dev.js` | dev režim (F2): lietanie, teleport na biom, predmety, úroveň kanoe, hustota vegetácie, FPS |
| `src/bledi.js`, `src/bledi_zmysly.js` | Bledí na Tichej zátoke: stavový automat + réžia napätia (`rezia`); zmysly (zrak, `hluk(x,z,dosah)`) a obchádzanie prekážok v `bledi_zmysly.js`; ladenie F2 → Bledí, `hra.bledi()`, `hra.rezia()` |
| `src/kraken_suboj.js`, `src/obsah/kraken_suboj.js`, `src/ui/kraken.css` | **súboj s krakenom z lode** v Krakenovom kotle (pásmo 4): kraken spí v strede laguny, fázy chápadlá → hlava → zúrivosť → finále (tlama), vír, atrament, trosky (`delo.js`), prehra = vyplavenie na pláž a dobojovanie pešo; spawnuje bossa sám (majak.js ho preskakuje), hooky `hooky.udri`, `e.riadim`, `e.nepristupny`, `e.hpFloor`, `e.yOvr` v `nepriatelia.js`, `k.poskod` v `kanoe.js`; konzola `hra.kraken()` (`skok(faza)`, `obnov()`), popis v NAVRH.md |
| `src/nepriatelia.js`, `src/modely_bossov.js` | nepriatelia + bossovia (strážcovia majákov 1–5): útoky klepeto/dupot/vrh (kruh na zemi)/vypad, lávové kaluže; **reakcia na streľbu** (poplach aj spoza dosahu, nočný krab uteká, jašter kľukuje) a **slabé miesta bossov** len pre projektily (`def.slabe`, ×2 + omráčenie, svietia pri napriahnutí; potrebuje `o.strela = { poz, rych }` v `udriNepriatela`, viď hlavička); čísla v `obsah/nepriatelia.js`, majáky v `obsah/majaky.js` + `src/majak.js` |
| `src/hrac.js` | postava s kĺbmi, procedurálne animácie, pohyb, kolízie, potápanie, úder |
| `src/kamera.js` | kamera tretej osoby (rýchla, kolízia s terénom) |
| `src/ulohy.js`, `src/obsah/ulohy.js`, `src/ui/dennik.css` | Denník úloh (J) ako kniha: záložky Úlohy a Listy z fliaš; úloha má krátky `text` + `tip`; `id` úloh nemeniť (ukladanie); kapitola s `volna: true` (Lovec) beží vedľa príbehu, strelba/lov ju plní cez udalosť `lov` (`dispatchEvent(new CustomEvent('lov', {detail:{typ,id}}))` → `hlasUlohy` v main.js) |
| `src/ohen.js` | táborák: položenie, palivo/pahreba, plamene+dym+svetlo, pečenie (`PECENIE` v `obsah/jedlo.js`), praskanie |
| `src/dielna.js`, `src/dielna_model.js`, `src/dielna_obor.js`, `src/dielna_okolie.js`, `src/obsah/dielna.js` | **železo**: Kováčska dielňa predkov na JZ svahu Ohnivej hory (terasy v teréne: `DIELNA` v `ostrovy/ohniva_hora.js`, model `modely/dielna/dielna.glb` z `nastroje/blender/dielna.py`, fallback kódom, animovaná láva). Oprava po častiach (stavidlo + žeravé jadro/meč, kotol, formy, kovadlina), tavba klávesou E: ruda → stavidlo → forma (Q) → liatie → korýtko → ručné kovanie. **Lávový obor** spí v nádrži (`dielna_obor.js`; maják 3 ho nespawnuje, `strazcaV`), bez neho a jadra v stavidle je dielňa mŕtva. Okolie: spálenisko a lávová rieka do mora (`RIEKA`, `spalene` v `ohniva_hora.js`, za behu `dielna_okolie.js`). Železné nástroje sa nerobia na podložke; ruda len na Krokodílom močiari; konzola `hra.dielna()` |
| `src/dielna_kovanie.js` | **ručné kovanie** na kovadline: myš hýbe kladivom, tvarovanie → ostrie, chladnutie a nahrievanie (R / pravý klik); čísla `KOVANIE` v `obsah/dielna.js`; konzola `hra.kovanie()` (`namier()`, `stav()`) |
| `src/dielna_zbrojnica.js`, `src/obsah/zbrojnica.js`, `src/ui/zbrojnica.css` | **Zbrojnica a sklad predkov** na 2. terase dielne (ľavá polovica): oprava na E, stôl zbrojára = stanica `zbrojnica`, 3 truhlice; model `modely/dielna/zbrojnica.glb` z `nastroje/blender/dielna_zbrojnica.py` (čísla meniť na oboch miestach); konzola `hra.zbrojnica()` |
| `src/polozene.js` | **vyhodené veci z batohu**: `vyhod(slot,…)` položí 3D model na zem / hladinu (pláva), E ich zdvihne (`najdiPolozene`, `zdvihni`; v `main.js` ako `predmet`), pamätajú výdrž a kalenie; nezávislé od nahrávania ostrovov, ukladajú sa (`ulozPolozene`/`nacitajPolozene`); limit `MAX` 80 a zmiznú po `VYDRZ` 45 min hry. Ovládanie v `inventar.js` (`vyhod`, `pridajSlot`): **Z** (hore z ruky, v batohu nad políčkom) = 1 kus, **Shift/Ctrl+Z** = stoh, ťahať mimo batoh = stoh; v lodi spadne do skladu lode, inak na vodu; konzola `hra.polozene()` |
| `src/truhla.js` | znovupoužiteľná truhla s úložiskom (pole políčok, okno skladu z `inventar.js`, načítanie z uloženia) |
| `src/termal.js` | Sírne pramene: kúpeľ (suší, lieči), kalenie predmetov s `kalitelny: true` (E pri prameni → `kaleny`, výdrž ×1,5) |
| `src/jaskyna_poklad.js` | truhlica s pokladom v jaskyni Tichej zátoky (jednorazová) |
| `src/kanoe.js` | lode: `DRUHY` (kanoe 4 úrovne `STATY`, pretekárske, barža, katamaran, pirátska), sklad, vylepšenia, fyzika, plachta + vietor, brázda; voda v lodi + trup (`VODA`, `maxTrup`, V = vylievať, G = oprava), potopenie → sudy s nákladom (`vypustNaklad` v more.js); `stat.maska` = voda pod palubou (ocean.js) |
| `src/lode_modely.js`, `src/lodenica.js` | 3D modely nových lodí; lodenica (stavba pri vode, spúšťanie lodí) |
| `src/delo.js` | **delá a gule** (spoločné): `vystrel(poloha, smer, rychlost, vlastnik)`, `aktualizuj(dt, t)`, `pridajTerc({poloha, polomer, zasah(dmg, info), vlastnik})` / `odoberTerc`, `draha(...)`, `zamierSmer(od, ciel, rychlost)` pre AI, efekty `splech`, `vybuchDreva`; popis API v hlavičke |
| `src/delo_lod.js`, `src/lod_piratska.js`, `src/ui/delo.css` | streľba z hráčovej lode (mierenie, salvy, nabíjanie, skúšobné terče); model a staty pirátskej lode; konzola `hra.lod()`, `hra.stavLode()`, `hra.salva(1|-1)`, `hra.terce(n)` |
| `src/stavba.js` | stavanie: podlaha/stena/strecha na mriežke 2 m (F), náhľad, kolízie (`odtlacOdStien`, `vyskaPodlahy` v hrac.js), rozobratie úderom, ukladanie |
| `src/vystroj.js`, `src/modely_vystroja.js`, `src/obsah/vystroj.js` | **výstroj**: panel Postava v batohu (3D náhľad + 6 slotov hlava/telo/nohy/čižmy/plášť/amulet), 6 sád brnenia × 4 kusy (`SADY` v obsah/vystroj.js, modely v modely_vystroja.js), obrana sa sčíta (`vystroj.obrana` → `zran`), kompas hmly |
| `src/castice.js`, `src/zvuk.js` | častice; zvuky generované Web Audio (bez súborov) |
| `src/vyroba.js`, `src/podlozka.js` | manuálna výroba: suroviny → 3D rohož → rozpoznanie receptu, kniha receptov, animácia; `podlozka.js` je len 3D scéna; recept s `objav: true` sa odomkne len experimentom |
| `src/ui/` | štýl „tyrkysové more“: `tema.css` (farby, písmo Baloo 2) + CSS po častiach (`vyroba`, `pauza`, `mapa`, `varenie`) |
| `src/ikony.js` | ikony: `ik(tvar, farba, ...vrstvy)` → SVG (game-icons.net CC BY 3.0 + vlastné), `UI` ikony HUD, `data-ik` v HTML |
| `src/ui/` | **téma UI „tyrkysové more“** (`tema.css` premenné; staré mená --drevo/--pergamen sú aliasy) + CSS po častiach (`vyroba.css`, `mapa.css`, `pauza.css`, `varenie.css`) – nové štýly sem, nie do index.html |
| `src/vyroba.js`, `src/podlozka.js`, `src/recepty_odomknute.js` | výroba na 3D podložke (suroviny sa kladú, rozpoznanie receptu, animácia), odomykanie receptov (kľúčová surovina, náčrty, objavenie experimentom), stanice ponk/dielňa |
| `src/hmla.js` | hmla na mape (odkrývanie, ukladanie), útržky máp; dev: klik na mapu = teleport |
| `src/pauza.js` | pauzové menu (Esc), Denník výpravy (štatistiky `pocitaj`) |
| `src/varenie.js` | prepečenie na ražni, hrniec + kuchárska kniha, účinky jedál |
| `src/inventar.js` | batoh 32 políčok (prvých 8 = lišta), ťahanie, Shift+klik, delenie stohu, zoradenie; výroba so záložkami (Tab); stavebné menu (B) |
| `src/obsah/` | **obsah hry**: `predmety.js`, `zdroje.js` (čo dáva/čo treba), `recepty.js`, `nastroje.js` (nástroje), `vylepsenia.js` (kanoe), `zivocichy.js`, `jedlo.js`, `more.js` |
| `server.py` | lokálny server bez cache |
| `dennik/` | denník vývoja |

## Ako pridávať obsah
- Nový predmet: `predmet('id', {...})` v `src/obsah/predmety.js` (ikona, model).
- Nový recept: `recept({...})` v `src/obsah/recepty.js` – zobrazí sa v batohu sám.
- Nový zdroj (strom, kameň…): `src/obsah/zdroje.js` + druh a hustota v `src/vegetacia.js` (`DRUHY`, `BIOMY`).
- Dev režim v hre: **F2**.
- Testovanie bez hrania: v konzole `hra.sim(sekundy, ['KeyW'], ['Mys0'])`, `hra.otoc(yaw, pitch)`.
- Nový ručný ostrov: súbor v `src/ostrovy/` + riadok v `OSTROVY` a `MAX_EXT` (`index.js`); teleport v konzole `hra.naOstrov('id')`.
- Výhradné suroviny ostrovov (bambus len na Šumivom háji, hlina na Hlinisku…) sú v `SUOSTROVIE.md` – nepridávať ich inam.

## Pracovný štýl (spätná väzba 19. 11. 2026)
- Nezastavuj po malých úlohách – rob väčšie celky poriadne a sám ich vyskúšaj v hre (podľa pravidiel testovania v „Šetrenie tokenov“), kým to nevyzerá dobre.
- Cieľ: imerzívne, trochu realistické, „satisfying“ (voda, kanoe, pocit z ovládania).
