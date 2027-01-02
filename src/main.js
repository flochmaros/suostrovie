// Start hry a hlavna slucka: spaja grafiku, svet, hraca, kanoe, kameru, inventar, zvuk a HUD.
import * as THREE from 'three';
import { vytvorGrafiku, FARBA_HMLY } from './grafika.js';
import { skuskaLudi } from './ludia.js';
import { zasahni, aktualizujBoj, initBoj, stav as bojStav } from './boj.js';
import { initHarpunu, pripojLano, aktualizujHarpunu, harpunaTaha, napovedaHarpuny, stavHarpuny } from './harpuna.js';
import { initStrely, vstupStrely, aktualizujStrely, mieriSa, napovedaStrelby, najdiLeziace, zoberLeziace, ulozStrely, nacitajStrely, ulozPrask, nacitajPrask, zoomMierenia, stavStrely, vystrelProjektil } from './strely.js';
import { initVstup, klavesy, mys, stlacene, stlac, spotrebuj, koniecSnimku } from './vstup.js';
import { sladkaVodaPri, initSvet, aktualizujSvet, vyskaTerenu, ostrovPri, startovaciaPozicia, najblizsiPredmet, zober, zobrate, uzlyPri, BIOM_MENO, pasmo, PASMA, MENOVANE_OSTROVY } from './svet.js';
import { vytvorOcean, vyskaVody, priliv, uNoc, stopaLode, uVlnySila } from './ocean.js';
import { initHororovaZona, aktualizujOdliv, aktualizujHororovuZonu, naznakTicha, hororovaZona, stavZony } from './horor_zona.js';
import { vytvorHraca } from './hrac.js';
import { vytvorKanoe, vietor, DRUHY, maxPasmo, kolizieLodi, odtlacOdLode, naLokalne, zLokalnych, maxTrup, priPotopeni } from './kanoe.js';
import { vytvorKameru } from './kamera.js';
import { initDelo, aktualizuj as aktualizujDela, stavDiel } from './delo.js';
import { initDeloLod, aktualizujDeloLod, nastavTlak, pridajSkusobnyTerc, zrusSkusobneTerce, pocetTercov, vypalSalvu, mierenie } from './delo_lod.js';
import { vytvorCastice, MAPA_KRUH } from './castice.js';
import { HL } from './hladanost.js';
import { orezVegetaciu, nastavDohladVegetacie } from './vegetacia.js';
import { najdiCiel, poskod, aktualizujUzly, najdiZber, stavRastlin, nacitajStavRastlin } from './vegetacia.js';
import { poskodenie, opotrebuj } from './nastroje.js';
import { menoOstrova, jePomenovany, pomenujOstrov, dialogOtvoreny, ulozZnacky, nacitajZnacky } from './znacky.js';
import { precitajSpravu, runaPri, bossPri, initMajaky, aktualizujMajak, ulozMajaky, nacitajMajaky, majaky, zavriSpravu, jeSprava, jeZapaleny } from './majak.js';
import { initKraken, aktualizujKraken, stavKraken } from './kraken_suboj.js';
import { initNepriatelia, aktualizujNepriatelov, udalosti as nepUdalosti, zoznamNepriatelov, spawnPriHracovi } from './nepriatelia.js';
import { nastavLodenicu } from './obsah/vylepsenia.js';
import { initLodenice, polozLodenicu, najblizsiaLodenica, miestoSpustenia, ulozLodenice, nacitajLodenice, podLodenicou } from './lodenica.js';
import { initZivocichy, aktualizujZivocichy, najdiUlovok, udalosti } from './zivocichy.js';
import './obsah/jedlo.js';
import './obsah/mapy.js';
import { aktualizujHmlu, pouziUtrzok, ulozHmlu, nacitajHmlu } from './hmla.js';
import { aktualizujPreziti, zjedz, zran, oziv, ulozPreziti, nacitajPreziti, vykresliPreziti, udalosti as udalostiPreziti, rychlostNasobok, stav as stavPreziti } from './preziti.js';
import { initMore, aktualizujMore, najdiMorskyZber, udalosti as moreUdalosti, vypustNaklad } from './more.js';
import { initUtesy, aktualizujUtesy } from './utesy.js';
import { initPrudy, aktualizujPrudy, konzolaPrudov, cit as prudCit } from './prudy.js';
import { prepniKotvu, ulozKotvu, nacitajKotvu } from './kotva.js';
import { aktualizujVietorHud, uzly } from './vietor_hud.js';
import { initPocasie, aktualizujPocasie, casText, ulozPocasie, nacitajPocasie, MLHA, POD_VODOU, nastavPocasie, spustiFront, zrusFront, stavBurky, silaBurky, zonaBurky, nastavVietor, nastavFazu, nociDoSplnu, nastavSplnO, menoFazy, fazaMesiaca, tmaNoci, sekundDoHodiny, stavDna, snapExpozicia } from './pocasie.js';
import { hodinaHry as hodinaZCasuHry, hodinaZCasu } from './obsah/den_noc.js';
import { initNastavenia } from './nastavenia.js';
import { initPauza, jePauza, otacajKameru, vratKameru, pocitaj, ulozStaty, nacitajStaty } from './pauza.js';
import { initBledi, aktualizujBledych, stavBledych, stavRezie, hluk, bledi as zoznamBledych, nastavenia as bledyNast, bledySem, vykukniSem } from './bledi.js';
import { initTahak, tahakOtvoreny, zatvorTahak } from './klavesy_tahak.js';
import { dev, initDev, aktualizujDev, teleport as teleportDev } from './dev.js';
import { M as vykonM, zacniBody, bod, konzolaVykonu } from './vykon.js';
import { foto, vytvorFoto } from './foto.js';
import { jeBujny } from './vegetacia.js';
import { initZvuk, aktualizujZvuk, zvuky } from './zvuk.js';
import { initOhen, polozOhen, najblizsiOhen, aktualizujOhne, ulozOhne, nacitajOhne, udalostiOhna } from './ohen.js';
import { OHEN as STARE_OHNISKO } from './ostrovy/domov.js';
import { initVarenie, obsluhaOhna, aktualizujVarenie, uvarene, jeHrniec, zavriHrniec, ulozVarenie, nacitajVarenie } from './varenie.js';
import { initFakla, aktualizujFaklu, skusZapalit, zapichni, najblizsiaFakla, zoberFaklu, horiVRuke, horiaceFakle, minHorenie, ulozFakle, nacitajFakle } from './fakla.js';
import { aktualizujStrach, nastavStrach, pridajStrach, nastavZonu, hororZvuk, skusZvuk, stavStrachu, diagnostika as strachStav } from './strach.js';
import { initStavba, aktualizujStavby, zacniStavat, zrusStavanie, stavim, najdiDiel, uderDiel, ulozStavby, nacitajStavby, diely as postaveneDiely, stavStanice } from './stavba.js';
import { initPolozene, vyhod as polozVec, najdiPolozene, zdvihni as zdvihniPolozene, vratZvysok, aktualizujPolozene, ulozPolozene, nacitajPolozene, zoznamPolozenych } from './polozene.js';
import { sloty, pocet, pridaj, pridajSlot, vyhod as vyhodZBatohu, odober, nacitaj, vyber, prepniBatoh, jeOtvoreny, rezimOkna, vykresli as vykresliInventar, initInventar, vybranyPredmet, vybranyIndex, otvorVyrobu } from './inventar.js';
import { nacitajRecepty, ulozRecepty, nastavStanice } from './recepty_odomknute.js';
import { initDielnu, aktualizujDielnu, prvaRuda, ulozDielnu, nacitajDielnu, opravZnacku, stavDielne, kujeSa, kameraKovania, ladenieKovania } from './dielna.js';
import { initPrezivsi, aktualizujPrezivsi, jeDialogPrezivsi, ulozPrezivsi, nacitajPrezivsi, konzolaPribehu } from './brod_prezivsi.js';   // preživší z Lastovičky (infiltrácia, B)
import { initOsadaVeci, postavVeci, aktualizujOsadaVeci, udriOsadaVec, ulozOsadaVeci, nacitajOsadaVeci, stavOsadaVeci } from './osada_veci.js';
import { initZbrojnicu, aktualizujZbrojnicu, ulozZbrojnicu, nacitajZbrojnicu, stavZbrojnice, priStoleZbrojara, podStrechouZbrojnice } from './dielna_zbrojnica.js';
import { PREDMETY } from './obsah/predmety.js';
import { UI } from './ikony.js';
import { podStrechou, pocitajKomfort, vykresliUkryt } from './ukryt.js';
import { nastavOddych, nastavMokrotu } from './preziti.js';
import { initVystroj } from './vystroj.js';
import { aktualizujRuiny } from './ruiny_zona.js';
import { initPoklad, aktualizujPoklad, ulozPoklad, nacitajPoklad } from './jaskyna_poklad.js';
import { initPevnost, aktualizujPevnost, atmosferaPevnosti, ulozPevnost, nacitajPevnost, podStrechouOsady, PEVNOST } from './pevnost.js';
import { hracObsluhuje } from './pevnost_dela.js';
import { konzolaInf, jeDialogInf } from './infiltracia.js';   // infiltrácia (C): Kryt, brána
import { initPirati, aktualizujPirati, ulozPirati, nacitajPirati, konzolaPiratov, jeNpcMenu, jeDialogPrace, konzolaPrace } from './pirati.js';
import { initTermal, aktualizujTermal, vPrameni, ponukaKalenia } from './termal.js';
import { aktualizujFunkcne, najdiFunkcnu, obsluha, nastavDym } from './funkcne.js';
import { ZDROJE } from './obsah/zdroje.js';
import { aktivnySlot, klucSlotu, klucVystroje } from './sloty.js';
import { initPlavba, aktualizujPlavbu, spustiPlavbu, stavPlavby } from './plavba_udalosti.js';
import { initZaver, aktualizujZaver, priSplneni } from './zaver.js';
import { initUlohy, hlas as hlasUlohy, aktualizujUlohy, ukazUvod, jeSplnena, cielUlohy, prepniOkno as prepniDennik, jeOknoOtvorene as jeDennik, ulozUlohy, nacitajUlohy, stavUloh } from './ulohy.js';

const $ = id => document.getElementById(id);
const g = vytvorGrafiku();
const { scena, kamera } = g;

initSvet(scena);
const ocean = vytvorOcean(g);
const pena = vytvorCastice(scena, { pocet: 700, velkost: 0.28, aditivne: true });
const triesky = vytvorCastice(scena, { pocet: 300, velkost: 0.11 });
const dymPece = vytvorCastice(scena, { pocet: 120, velkost: 0.7, nepriehladnost: 0.35 });
nastavDym(dymPece);
const start = startovaciaPozicia();
const hrac = vytvorHraca(scena);
// lode: kanoe = aktivna lod (ta, v ktorej sedis, alebo najblizsia k hracovi)
const lode = [];
let kanoe = null;
const priBrehu = l => { for (let r = 3; r <= 16; r += 2) for (let i = 0; i < 16; i++) if (vyskaTerenu(l.poz.x + Math.cos(i * 0.393) * r, l.poz.y + Math.sin(i * 0.393) * r) > 0.4) return true; return false; };
const novaLod = (druh, x, z) => { const l = vytvorKanoe(scena, x, z, { pena, zvuky }, druh); lode.push(l); return l; };
initZivocichy(scena);
initNepriatelia(scena);
initKraken(scena, { oznam: t => oznam(t), kam: { zatras: k => kam.zatras(k) }, hrac, cas: () => cas, lod: () => kanoe, naLodi: () => vKanoe || naPalube, naPalube: () => naPalube });   // suboj s krakenom (kraken_suboj.js)
initBledi(scena, g.renderer, kamera);
initMajaky(scena, { oznam: t => oznam(t), nastavPostel: p => { postel = p; }, slava: t => { $('ostrov').innerHTML = `${t}<small>Lampa po rokoch opäť horí</small>`; $('ostrov').style.opacity = 1; casNapisu = 7; } });   // majaky, strazca, flase so spravami (src/majak.js)
nepUdalosti.priZabiti = (id, def) => { pocitaj('porazeni'); hlasUlohy('zabi', id); oznam(`☠ ${def.meno} porazený`); if (def.boss) setTimeout(() => oznam('🏆 Z trofejí strážcu sa dá vyrobiť niečo výnimočné…'), 600); };
udalosti.priSplachu = (x, y, z, s) => {
  zvuky.splach(Math.min(s, 1) * 0.6);
  for (let i = 0; i < 10 * s + 4; i++) pena.vypust(x, y + 0.1, z, (Math.random() - 0.5) * 3 * s, 2 + Math.random() * 3 * s, (Math.random() - 0.5) * 3 * s, 0xffffff, 0.8);
};
initMore(scena);
initUtesy(scena);
initPlavba(scena, { oznam: t => oznam(t), ziara: () => MAPA_KRUH, pena: (x, y, z, vx, vy, vz, zivot) => pena.vypust(x, y, z, vx, vy, vz, 0xffffff, zivot),   // udalosti na dlhej plavbe
  pokoj: () => !HL.u && stavKraken().mod !== 'lod' && !hrac.vBoji });
initZaver(scena, { hotova: jeSplnena, majak4: () => majaky.some(m => m.def.pasmo === 4 && m.lit), majakov: () => majaky.filter(m => m.lit).length, ostrovov: () => objavene.size, den: () => hodinaZCasu(cas).den });
initPrudy(scena);                                     // morske prudy (prudy.js)
priPotopeni(vypustNaklad);                           // potopena lod: naklad vyplava v sudoch (more.js)
moreUdalosti.priSplachu = udalosti.priSplachu;
moreUdalosti.priZraneni = (dmg, pricina) => zran(dmg, pricina);
initPocasie(g);
initOhen(scena);
initTermal(scena, { oznam: t => oznam(t) });
initPoklad({ oznam: t => oznam(t) });
initVarenie({ hrac, oznam: t => oznam(t), zavrete: () => zamkni() });
initFakla(scena, { oznam: t => oznam(t) });
initLodenice(scena);
initStavba(scena, { oznam: t => oznam(t), pad: () => zvuky.pad(),   // stavanie: taborak a lodenicu polozi ich vlastny kod
  specialne: { taborak: (x, z) => polozOhen(x, z) || 'Príliš blízko iného ohňa', lodenica: (x, z) => polozLodenicu(x, z) } });
let poc = null;                                   // posledny stav pocasia (hodina, svetlo, dazd...)
const kam = vytvorKameru(kamera);
initPolozene(scena);                               // vyhodene veci z batohu (src/polozene.js)
initStrely(scena, { hrac, kamera, kam, oznam: t => oznam(t), dazd: () => poc?.dazd ?? 0,     // mierenie a hadzanie (src/strely.js)
  priVystrele: (sila, smer, v) => {                                // spatny ras kolise kanoe; harpuna dostane lano
    if (vKanoe && kanoe) { const s = Math.sin(kanoe.smer), c = Math.cos(kanoe.smer); kanoe.vRoll -= (smer.x * c - smer.z * s) * (0.3 + 0.9 * sila); kanoe.vPitch += (smer.x * -s + smer.z * -c) * 0.25 * sila; }
    if (v?.def.lano) pripojLano(v);
  } });
initHarpunu(scena, { hrac, kam, oznam: t => oznam(t), zober: v => zoberVsetko(v) });   // harpuna na lane (src/harpuna.js)
initDelo(scena, { zvuky, kam, kamera });             // dela a delove gule (delo.js), strelba z lode (delo_lod.js)
initDeloLod(scena, { oznam: t => oznam(t), zvuky, kam, kamera });
nastavTlak((x, z) => stopaLode(1, x, z, 0, 0, 0, 2.4, 2.4, 0.05, 0.5, 0.8, 4));
initDielnu(scena, { oznam: t => oznam(t), kam, kamera, hrac });   // kovacska dielna predkov na Ohnivej hore (zelezo)
initPevnost(scena, { oznam: t => oznam(t), hrac });   // piratska pevnost, Strazna veza, Paseracka jaskyna
initPirati(scena, { kamera, kam, hrac, lode: { find: f => lode.findLast(f) }, oznam: t => oznam(t), zamkni: () => zamkni(), kanoe: () => kanoe,   // pirati, namornici, delá a clny (pirati.js)
  novaLod: (d, x, z) => novaLod(d, x, z), nastupNaLod: l => { kanoe = l; nastup(); } });
initZbrojnicu(scena, { oznam: t => oznam(t), kam, hrac });   // zbrojnica a sklad predkov na 2. terase dielne
initOsadaVeci(scena, { oznam: t => oznam(t), hrac, kam, spi: (d, noc) => spi(d, noc) });   // rekvizity a zariadenie osady Cierny zub (O3)
initPrezivsi(scena, { oznam: t => oznam(t), zamkni: () => zamkni() });   // preživší z Lastovičky na Slanom Brode
if (PEVNOST.budovy?.length) postavVeci(scena, PEVNOST.budovy);   // budovy dodava O1 (pevnost_plan.js)
hrac.poz.set(start.hrac.x, vyskaTerenu(start.hrac.x, start.hrac.z), start.hrac.z);

// ---------- stav + ukladanie ----------
let vKanoe = false, naPalube = false, cas = 0, casKoef = 1;   // casKoef = dev "casozber" (hra.cas('pretoc', n))   // vKanoe = sedi pri kormidle/padle, naPalube = chodi po palube (barza, katamaran)
const objavene = new Set();
let postel = null;                                  // [x, z] hamaky, kde si naposledy spal (miesto prebudenia)
const KLUC = klucSlotu(aktivnySlot());
let ulozene = null;                                   // surove ulozenie (kvoli receptom)
try {
  const u = JSON.parse(localStorage.getItem(KLUC));
  if (u) {
    ulozene = u;
    hrac.poz.fromArray(u.hrac);
    // lode (stary format ulozenia: jedno kanoe v u.kanoe)
    const popisy = Array.isArray(u.lode) ? u.lode : [{ d: 'kanoe', x: u.kanoe[0], z: u.kanoe[1], s: u.kanoe[2], u: u.kanoeUroven, v: u.kanoeVyl }];
    for (const d of popisy) {
      if (!DRUHY[d.d]) continue;
      const l = novaLod(d.d, d.x, d.z); l.smer = d.s;
      if (d.u) l.nastavUroven(d.u);
      if (d.v) for (const [kl, n] of Object.entries(d.v)) l.vylepsi(kl, n);
      if (Array.isArray(d.sk)) d.sk.slice(0, l.sklad.length).forEach((p, i) => { l.sklad[i] = p && PREDMETY[p.typ] ? p : null; });
      l.trup = Math.min(d.tr ?? Infinity, maxTrup(l)); l.voda = d.vo ?? 0;     // stav trupu a voda v lodi
      nacitajKotvu(l, d.kt);
      if (d.uv ?? priBrehu(l)) l.priviaz();          // stare ulozenie: lod blizko brehu ostane priviazana
    }
    kanoe = lode[Math.max(0, Math.min(u.aktivna | 0, lode.length - 1))] || null;
    nacitajLodenice(u.lodenice);
    u.objavene.forEach(o => objavene.add(o));
    u.zobrate.forEach(id => zobrate.add(id));
    nacitaj(u.inventar);
    cas = u.cas || 0;
    nacitajStavRastlin(u.rastliny || {});
    nacitajPreziti(u.preziti);
    nacitajPocasie(u.pocasie);
    nacitajOhne(u.ohne);
    nacitajVarenie(u.varenie);
    nacitajFakle(u.fakle);
    nacitajStavby(u.stavby);
    nacitajUlohy(u.ulohy);
    nacitajMajaky(u.majaky);
    nacitajZnacky(u.znacky);
    nacitajDielnu(u.dielna, u.lavovaPec, u.recepty);   // stare ulozenie: mala lavova pec sa prevedie na dielnu
    opravZnacku();
    nacitajZbrojnicu(u.zbrojnica);
    nacitajOsadaVeci(u.osadaVeci);
    nacitajPrezivsi(u.prezivsi);
    nacitajPoklad(u.zatoka);
    nacitajPevnost(u.pevnost);
    nacitajPirati(u.pirati);
    nacitajStaty(u.staty);
    nacitajHmlu(u);
    nacitajStrely(u.strely);
    nacitajPrask(u.prask);
    nacitajPolozene(u.polozene, u.cas || 0);
    if (Array.isArray(u.postel)) postel = u.postel;
    if ((u.vKanoe || u.naPalube) && kanoe) nastup();
  }
} catch (e) { /* nova hra */ }
// odomknute recepty; stare ulozenie bez zoznamu: odomkni podla toho, co hrac uz ma
nacitajRecepty(ulozene?.recepty, ulozene && { veci: new Set([...sloty, ...lode.flatMap(l => l.sklad), ...postaveneDiely.flatMap(d => d.st?.sk ?? [])].filter(Boolean).map(s => s.typ).concat(vystrojUlozena())),
  stavby: new Set(postaveneDiely.map(d => d.typ).concat(ulozene.lodenice?.length ? ['lodenica'] : [])), lode });
function vystrojUlozena() { try { return Object.values(JSON.parse(localStorage.getItem(klucVystroje(aktivnySlot()))).n).filter(Boolean); } catch (e) { return []; } }
if (!lode.length) novaLod('kanoe', start.kanoe.x, start.kanoe.z).priviaz();
if (!kanoe) kanoe = lode[0];
function uloz() {
  if (foto.bezi) return false;                        // hra.foto docasne presuva hraca a cas
  try {
    localStorage.setItem(KLUC, JSON.stringify({ hrac: hrac.poz.toArray(),
      lode: lode.map(l => ({ d: l.druh, x: +l.poz.x.toFixed(1), z: +l.poz.y.toFixed(1), s: +l.smer.toFixed(3), u: l.uroven, v: l.vyl, sk: l.sklad, tr: Math.round(l.trup), vo: +l.voda.toFixed(2), kt: ulozKotvu(l), uv: l.uviazana ? 1 : 0 })), aktivna: lode.indexOf(kanoe), lodenice: ulozLodenice(),
      ts: Date.now(), dielna: ulozDielnu(), zbrojnica: ulozZbrojnicu(), osadaVeci: ulozOsadaVeci(), prezivsi: ulozPrezivsi(), vKanoe, naPalube, objavene: [...objavene], zobrate: [...zobrate], inventar: sloty, cas, rastliny: stavRastlin(), preziti: ulozPreziti(), pocasie: ulozPocasie(), ohne: ulozOhne(), varenie: ulozVarenie(), fakle: ulozFakle(), stavby: ulozStavby(), ulohy: ulozUlohy(), majaky: ulozMajaky(), znacky: ulozZnacky(), hmla: ulozHmlu(), postel, staty: ulozStaty(), recepty: ulozRecepty(), zatoka: ulozPoklad(), pevnost: ulozPevnost(), pirati: ulozPirati(), strely: ulozStrely(), prask: ulozPrask(), polozene: ulozPolozene() }));
    return true;
  } catch (e) { return false; /* ukladanie nedostupne */ }
}
if (!ulozene) document.addEventListener('pointerlockchange', () => ukazUvod(), { once: true });   // nova hra: kratky uvod po prvom Hrat
setInterval(uloz, 5000);
addEventListener('beforeunload', uloz);

function oznam(text) {
  const druh = text.replace(/\d+/g, '#');                 // to iste hlasenie s novym cislom nahradi stare, nekopi sa
  for (const e of [...$('oznamy').children]) if (e.dataset.druh === druh && !/^\+/.test(text)) e.remove();
  const d = document.createElement('div'); d.dataset.druh = druh;
  d.className = 'oznam panel'; d.innerHTML = text;
  $('oznamy').appendChild(d);
  setTimeout(() => d.remove(), 2700);
}

// ---------- kanoe: nastup / vystup ----------
// nastup: kanoe a pretekove = sadnes si; barza a katamaran = vstupis na palubu (kormidlo: E pri kormidle)
function sadniSa() {
  kanoe.uviazana = null;
  vKanoe = true; naPalube = false;
  kanoe.model.add(hrac.model);
  hrac.model.position.copy(kanoe.SEDADLO);
  hrac.model.rotation.set(0, 0, 0);
}
// lod sedi pri odlive na piesku: E = odtlacit ju na najblizsiu hlbsiu vodu (sklzne po piesku, hrac pride za nou)
const naSuchu = () => kanoe.nasucho && !kanoe.tlaci;
function odtlacLod() {
  const hl = -1.05 - (kanoe.stat.ponor ?? 0.3);                      // dost vody aj pri najnizsom odlive (-0,8 m), aby znova neuviazla
  for (let r = 2; r <= 90; r += 1) for (let i = 0; i < 24; i++) {
    const x = kanoe.poz.x + Math.cos(i * 0.2618) * r, z = kanoe.poz.y + Math.sin(i * 0.2618) * r;
    if (vyskaTerenu(x, z) > hl || vyskaTerenu(x + Math.cos(i * 0.2618) * 3, z + Math.sin(i * 0.2618) * 3) > hl) continue;
    kanoe.tlaci = { x, z }; kanoe.kotva = null; zvuky.uder('drevo'); hrac.zdvihni();
    if (!vKanoe && !naPalube) nastup();                               // naskoci a doklze na vodu uz v lodi
    return oznam(`${UI.lod} Odtláčaš loď na vodu…`);
  }
  oznam('V okolí nie je hlbšia voda – počkaj na príliv');
}
let casUviaznutia = 0;
function posunOdtlacanu(dt) {
  casUviaznutia = vKanoe && naSuchu() && !kanoe.kotva && (klavesy.has('KeyW') || klavesy.has('KeyS')) ? casUviaznutia + dt : 0;
  if (casUviaznutia > 1.5) { casUviaznutia = 0; odtlacLod(); }          // sedis v lodi na plytcine a padlujes: odtlaci sa sama
  const c = kanoe.tlaci; if (!c) return;
  const dx = c.x - kanoe.poz.x, dz = c.z - kanoe.poz.y, d = Math.hypot(dx, dz), v = Math.min(d, 4 * dt);
  kanoe.rych.set(0, 0);
  if (d > 0.05) {
    kanoe.poz.x += dx / d * v; kanoe.poz.y += dz / d * v;
    const u = Math.atan2(-dx, -dz) - kanoe.smer; kanoe.smer += Math.atan2(Math.sin(u), Math.cos(u)) * (1 - Math.exp(-1.5 * dt));   // provou na more
  }
  if (!vKanoe && !naPalube) kanoe.uviazana = [kanoe.poz.x, kanoe.poz.y];
  if (d < 0.1) { kanoe.tlaci = null; zvuky.splach(0.5); oznam(`${UI.lod} Loď je na vode`); }
}
function nastup() {
  kanoe.uviazana = null;
  if (kanoe.stat.paluba) { naPalube = true; vKanoe = false; hrac.naPalubu(kanoe, hrac.poz.x, hrac.poz.z); }
  else sadniSa();
}
function vstan() {                                  // od kormidla na palubu (vedla sedadla)
  const [x, z] = zLokalnych(kanoe, kanoe.SEDADLO.x + 0.9, kanoe.SEDADLO.z);
  vKanoe = false; naPalube = true;
  hrac.naPalubu(kanoe, x, z);
  hrac.poz.set(x, hrac.pal.y, z);
}
// vzdialenost bodu od trupu lode (obdlznik): velka lod ma stred daleko od boku
function odTrupu(l, x, z) {
  const { hl, hw } = l.hitbox(), [lx, lz] = naLokalne(l, x, z);
  return Math.hypot(Math.max(0, Math.abs(lx) - hw), Math.max(0, Math.abs(lz) - hl));
}
const priLodi = () => Math.hypot(hrac.poz.x - kanoe.poz.x, hrac.poz.z - kanoe.poz.y) < 4.5 + kanoe.stat.dlzka * 0.12
  || (kanoe.stat.dlzka > 12 && odTrupu(kanoe, hrac.poz.x, hrac.poz.z) < 2.2);
function miestoNaVystup(t) {
  const { hl, hw } = kanoe.hitbox();
  for (let r = 1.5; r <= Math.max(12, hl + 8); r += 0.5) for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, x = kanoe.poz.x + Math.cos(a) * r, z = kanoe.poz.y + Math.sin(a) * r;
    const [lx, lz] = naLokalne(kanoe, x, z);
    if (Math.abs(lx) < hw + 0.5 && Math.abs(lz) < hl + 0.5) continue;     // musi byt mimo trupu
    if (vyskaTerenu(x, z) > vyskaVody(x, z, t) + 0.15) return [x, z];
  }
  return null;
}
function zlez() { vKanoe = false; naPalube = false; scena.add(hrac.model); hrac.rych.set(0, 0, 0); }
function vystup([x, z]) {
  zlez();
  hrac.poz.set(x, vyskaTerenu(x, z), z);
  hrac.vy = 0;
}
function vystupDoVody() {                             // skok z lode do vody (na pravom boku, mimo trupu)
  const { hw } = kanoe.hitbox();
  const [x, z] = zLokalnych(kanoe, hw + 0.9, naPalube ? hrac.pal.z : kanoe.SEDADLO.z);
  zlez();
  hrac.poz.set(x, vyskaVody(x, z, cas) - 0.3, z);
  hrac.vy = -3;                                       // splach pri dopade
}

// ---------- udalosti hraca ----------
const FARBA_TRIESOK = { drevo: 0x8a6240, kamen: 0x9a978f, list: 0x4f8a35 };
hrac.priUdere = info => {
  const fx = info.fx, fz = info.fz;
  hluk(hrac.poz.x, hrac.poz.z, 12, 'uder');      // Bledi pocuju
  const diel = !info.dalsi && najdiDiel(hrac.poz.x, hrac.poz.z, fx, fz);   // stavba ma prednost (je blizko pred hracom); viac zasahov v 1 utoku = len prvy
  if (diel) {
    zvuky.uder('drevo'); kam.zatras(0.02);
    hluk(hrac.poz.x, hrac.poz.z, 28, 'stavba');
    const vynos = uderDiel(diel);
    if (vynos) { zvuky.pad(); zoberVsetko(vynos); }
    return;
  }
  if (!info.dalsi && udriOsadaVec(hrac.poz, fx, fz)) { kam.zatras(0.02); return; }   // sud v osade (osada_veci.js)
  const nast0 = vybranyPredmet();                  // najprv nepriatel (kuzel pred hracom, vid boj.js)
  if (zasahni(hrac, info, nast0, dev.silaUderu)) {
    if (!info.dalsi && nast0?.nastroj && !dev.bezOpotrebenia && opotrebuj(vybranyIndex())) oznam(`${nast0.ikona} ${nast0.meno} – nástroj sa zlomil!`);
    return;
  }
  if (info.dalsi || info.aoe) return;                                 // stromy a kamene len prvym zasahom pred sebou
  const u = najdiCiel(uzlyPri(hrac.poz.x, hrac.poz.z), hrac.poz.x, hrac.poz.z, fx, fz, vybranyPredmet()?.nastroj?.typ);
  if (!u) return;
  const zdroj = ZDROJE[u.typ], material = zdroj.material;
  const nastroj = vybranyPredmet();
  const dmg = poskodenie(nastroj?.nastroj ? nastroj : null, zdroj) * dev.silaUderu * Math.min(info.mult, 2);
  zvuky.uder(material);
  hluk(u.x, u.z, material === 'list' ? 16 : 32, 'rubanie');
  if (dmg <= 0.01) { oznam(zdroj.nastroj === 'krompac' ? 'Potrebuješ krompáč' : 'Potrebuješ nástroj'); return; }
  if (nastroj?.nastroj && !dev.bezOpotrebenia && opotrebuj(vybranyIndex())) oznam(`${nastroj.ikona} ${nastroj.meno} – nástroj sa zlomil!`);
  kam.zatras(material === 'list' ? 0.012 : 0.03);
  const d = Math.max(u.rKolizia, 0.3);
  for (let i = 0; i < 14; i++) triesky.vypust(u.x - fx * d, hrac.poz.y + 1.1, u.z - fz * d,
    -fx * 2 + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2.5, -fz * 2 + (Math.random() - 0.5) * 3, FARBA_TRIESOK[material], 0.9);
  const vynos = poskod(u, fx, fz, dmg);
  if (!vynos) { if (zdroj.nastroj && !nastroj?.nastroj) oznam('Rukami to pôjde pomaly – vyrob si nástroj (Tab)'); return; }
  zobrate.add(u.id);
  if (u.typ === 'zelezna_ruda') prvaRuda();
  if (material === 'drevo' && u.rKolizia > 0.2) pocitaj('stromy');
  if (material === 'drevo' && u.rKolizia > 0.2) setTimeout(() => { zvuky.pad(); kam.zatras(0.05); }, 1100);
  for (const [id, n] of vynos) {
    const navyse = pridaj(id, n);
    if (n - navyse > 0) oznam(`+${n - navyse} ${PREDMETY[id].ikona} ${PREDMETY[id].meno}`);
    if (navyse) oznam('Batoh je plný');
  }
  vykresliInventar();
};
// co s tym, co mam pred sebou: strom rubat, balvan lamat (a cim)
let vecer = false;
function napovedaUderu(u, kratko = false) {
  const z = u && ZDROJE[u.typ];
  if (!z || (z.material !== 'drevo' && z.material !== 'kamen')) return '';
  const v = vybranyPredmet(), ma = v?.nastroj?.typ === z.nastroj, krompac = z.nastroj === 'krompac';
  const vBatohu = sloty.some(s => s && PREDMETY[s.typ].nastroj?.typ === z.nastroj);
  if (krompac && !ma) return kratko ? 'na balvan treba krompáč' : vBatohu ? 'Balvan sa láme krompáčom – vezmi ho do ruky' : 'Na toto treba krompáč (Tab → Výroba → Nástroje: palica, 3 kamene, 2 vlákna)';
  return `<kbd>ľavé tlačidlo</kbd> ${krompac ? 'lámať' : 'rúbať'}${!ma && vBatohu && !kratko ? ' (sekerou v ruke to pôjde rýchlejšie)' : ''}`;
}
hrac.priKroku = () => zvuky.krok(vyskaTerenu(hrac.poz.x, hrac.poz.z) < 1.6);
hrac.priSplachu = sila => {
  zvuky.splach(sila);
  const y = vyskaVody(hrac.poz.x, hrac.poz.z, cas);
  for (let i = 0; i < 30 * sila + 8; i++) pena.vypust(hrac.poz.x, y, hrac.poz.z, (Math.random() - 0.5) * 4, 2 + Math.random() * 4 * sila, (Math.random() - 0.5) * 4, 0xffffff, 0.8);
};

// ---------- vstup, inventar ----------
// ---------- lodenica a lode ----------
const lodBlizko = (d = 30, zoz = lode) => zoz.reduce((n, l) => { const k = odTrupu(l, hrac.poz.x, hrac.poz.z); return k < d && (!n || k < n.k) ? { l, k } : n; }, null)?.l ?? null;
nastavLodenicu({
  lod: () => lodBlizko(), kanoe: () => lodBlizko(30, lode.filter(l => l.druh === 'kanoe')), hocikde: () => lodBlizko(1e9, lode.filter(l => l.druh === 'kanoe')),
  postav(druh) {
    const L = najblizsiaLodenica(hrac.poz.x, hrac.poz.z, 14);
    if (!L) { oznam('Si ďaleko od lodenice'); return false; }
    const m = miestoSpustenia(L, (x, z) => lode.some(l => Math.hypot(l.poz.x - x, l.poz.y - z) < 9));
    if (!m) { oznam('Pri lodenici nie je voľné miesto na vode'); return false; }
    const l = novaLod(druh, m.x, m.z); l.smer = m.smer; l.priviaz();
    zvuky.pad(); oznam(`${UI.lod} Postavená loď: ${DRUHY[druh].nazov} – čaká na vode pri splave`);
    return true;
  },
});
// dev: lod na najblizsie vodne miesto pri hracovi
function volnaVoda(x, z, dlzka) {
  if (lode.some(l => Math.hypot(l.poz.x - x, l.poz.y - z) < Math.max(10, (l.stat.dlzka + dlzka) / 2 + 2))) return false;
  if (dlzka <= 12) return vyskaTerenu(x, z) < -1.8;
  for (let i = 0; i < 9; i++) if (vyskaTerenu(x + (i ? Math.cos(i * 0.785) * dlzka * 0.65 : 0), z + (i ? Math.sin(i * 0.785) * dlzka * 0.65 : 0)) > -3.2) return false;
  return true;
}
function spawnLod(druh) {
  const px = vKanoe ? kanoe.poz.x : hrac.poz.x, pz = vKanoe ? kanoe.poz.y : hrac.poz.z;
  const dlzka = DRUHY[druh].stat?.dlzka ?? 7;
  for (let r = 6; r <= (dlzka > 12 ? 200 : 80); r += 3) for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
    if (volnaVoda(x, z, dlzka)) { const l = novaLod(druh, x, z); oznam(`Dev: ${DRUHY[druh].nazov}`); return l; }
  }
  oznam('Dev: v okolí nie je voda');
  return null;
}
// dev: skusobne terce (sudy s vlajkou) v oblukoch po oboch bokoch lode / okolo hraca
function spawnTerce(n = 6) {
  const naLodi = vKanoe || naPalube, s = naLodi ? kanoe.smer : kam.yaw;
  const px = naLodi ? kanoe.poz.x : hrac.poz.x, pz = naLodi ? kanoe.poz.y : hrac.poz.z;
  let hotovo = 0;
  for (let i = 0; i < n * 4 && hotovo < n; i++) {
    const bok = i % 2 ? 1 : -1, uh = ((i >> 1) % 3 - 1) * 0.38, d = 55 + ((i >> 1) % 3) * 30 + (i >= 6 ? 50 : 0);
    const dx = Math.cos(s) * bok * Math.cos(uh) - Math.sin(s) * Math.sin(uh), dz = -Math.sin(s) * bok * Math.cos(uh) - Math.cos(s) * Math.sin(uh);
    const x = px + dx * d, z = pz + dz * d;
    if (vyskaTerenu(x, z) < -2) { pridajSkusobnyTerc(x, z); hotovo++; }
  }
  oznam(`Dev: ${hotovo} terčov`);
  return hotovo;
}
// dev / konzola: hotova situacia na skusanie - burka v pasme 4, piratska lod, hrac pri kormidle, terce, gule zadarmo
function skusPiratsku({ pasmoCislo = 4, burka = true, terce = 6, teleport = true } = {}) {
  if (vKanoe || naPalube) vystup([hrac.poz.x, hrac.poz.z]);
  if (teleport) {
    hladaj: for (let r = (PASMA[pasmoCislo - 1].do ?? 3800) + 500; r < 6500; r += 70) for (let a = 0; a < 6.28; a += 0.21) {
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      let volne = pasmo(x, z) === pasmoCislo;
      for (let i = 0; volne && i < 17; i++) volne = vyskaTerenu(x + (i ? Math.cos(i * 0.39) * (i % 2 ? 60 : 150) : 0), z + (i ? Math.sin(i * 0.39) * (i % 2 ? 60 : 150) : 0)) < -4;
      if (volne) { hrac.poz.set(x, 0, z); break hladaj; }
    }
  }
  const stara = lode.find(l => l.druh === 'piratska' && Math.hypot(l.poz.x - hrac.poz.x, l.poz.y - hrac.poz.z) < 60);
  const l = stara || spawnLod('piratska');
  if (!l) return 'nie je kde spawnovať';
  kanoe = l; sadniSa(); hrac.poz.set(l.poz.x, 2, l.poz.y);
  dev.nekonecneGule = true;
  kam.yaw = l.smer;
  nastavPocasie(burka ? 3 : 0);
  zrusSkusobneTerce();
  if (terce) spawnTerce(terce);
  return stavLode();
}
const stavLode = () => ({ druh: kanoe.druh, x: Math.round(kanoe.poz.x), z: Math.round(kanoe.poz.y), pasmo: pasmo(kanoe.poz.x, kanoe.poz.y),
  smer: +kanoe.smer.toFixed(2), uzly: +(kanoe.rychlost() * 1.944).toFixed(1), trup: Math.round(kanoe.trup), voda: +kanoe.voda.toFixed(2),
  naklon: +kanoe.roll.toFixed(2), nabijanie: kanoe.nabijanie, terce: pocetTercov(), ...stavDiel() });
function otvorOkno(rezim, pole, nazov) { prepniBatoh(true, rezim, pole, nazov); document.exitPointerLock(); }

const platno = g.renderer.domElement;
const zamkni = () => platno.requestPointerLock()?.catch?.(() => {});
initVstup(platno, zamknuta => { if (!zamknuta) zatvorTahak(); $('start').style.display = zamknuta || jeOtvoreny() || jeDennik() || jeHrniec() || dialogOtvoreny() || jeNpcMenu() || jeDialogPrezivsi() || jeDialogInf() || jeDialogPrace() || dev.zapnuty || stavPreziti.mrtvy ? 'none' : 'flex'; });
udalostiPreziti.priVarovani = t => oznam(/smäd|napit/.test(t) ? t + kuKokosom() : t);
function kuKokosom() {                       // smadny: kam po kokos
  if (stavPreziti.smad > 60) return '';
  if (pocet('kokos') || pocet('kokosova_voda')) return ' – kokos máš v batohu (F)';
  const p = hrac.poz, dal = u => Math.hypot(u.x - p.x, u.z - p.z);
  const u = uzlyPri(p.x, p.z).filter(u => u.typ === 'palma' && u.zber && !u.zniceny && !u.skryty).sort((a, b) => dal(a) - dal(b))[0];
  if (!u || dal(u) > 300) return '';
  return `. Najbližšie kokosy: ${Math.round(dal(u))} m, ${['sever', 'severovýchod', 'východ', 'juhovýchod', 'juh', 'juhozápad', 'západ', 'severozápad'][Math.round(((Math.atan2(u.x - p.x, p.z - u.z) * 4 / Math.PI) + 8)) % 8]} (E pri palme)`;
}
udalostiOhna.priDohoreni = () => oznam(`${UI.ohen} Táborák dohorel – prilož drevo (E) a znova ho zapáliš`);
const DOMOV = MENOVANE_OSTROVY.find(o => o.id === 'domov') || MENOVANE_OSTROVY[0];
udalostiPreziti.priSmrti = () => document.exitPointerLock();
// sucho pri najblizsej priviazanej / zakotvenej lodi do `max` m od hraca
function brehPriLodi(max) {
  const l = lode.filter(l => l.uviazana || l.kotva).map(l => ({ l, d: Math.hypot(l.poz.x - hrac.poz.x, l.poz.y - hrac.poz.z) })).filter(o => o.d < max).sort((a, b) => a.d - b.d)[0]?.l;
  if (l) for (let r = 3; r <= 110; r += 1.5) for (let i = 0; i < 24; i++) {
    const x = l.poz.x + Math.cos(i * 0.2618) * r, z = l.poz.y + Math.sin(i * 0.2618) * r, v = vyskaTerenu(x, z);
    if (v > 0.7 && v < 6) return { x, z };
  }
  return null;
}
// omdlel si daleko od miesta prebudenia: priliv prinesie poslednu lod k brehu (inak by si na ostrove uviazol bez lode)
function prinesLod(s) {
  if (lode.some(l => Math.hypot(l.poz.x - s.x, l.poz.y - s.z) < 250)) return;
  const l = kanoe, dlzka = l.stat.dlzka ?? 7;
  for (let r = 6; r <= 250; r += 3) for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
    if (!volnaVoda(x, z, dlzka)) continue;
    l.poz.set(x, z); l.rych.set(0, 0); l.kotva = null; l.prvy = true; l.priviaz();
    return oznam(`${UI.lod} Príliv ti priniesol loď k brehu`);
  }
}
udalostiPreziti.priZobudeni = () => {
  oziv();
  let s = postel ? { x: postel[0], z: postel[1] } : start.hrac;   // zobudis sa pri hamake, ak si v nej spal
  const breh = vKanoe || naPalube ? null : brehPriLodi(Math.min(700, Math.hypot(s.x - hrac.poz.x, s.z - hrac.poz.z)));   // lod je blizsie ako postel: zobudis sa pri nej (nie cez pol mapy)
  if (breh) { s = breh; oznam(`${UI.lod} Zobudil si sa pri svojej lodi${postel ? ' – je bližšie než hamaka' : ''}`); }
  if (vKanoe || naPalube) vystup([s.x, s.z]);
  hrac.poz.set(s.x, vyskaTerenu(s.x, s.z), s.z); hrac.rych.set(0, 0, 0); hrac.vy = 0;
  prinesLod(s);
  zamkni();
};
initHororovaZona(scena, oznam);
initDev({ platno, hrac, get kanoe() { return kanoe; }, pirati: co => devPirati(co), spawnLod, spawnTerce, zrusTerce: zrusSkusobneTerce, skusPiratsku, kam, jeVKanoe: () => vKanoe, jeNaPalube: () => naPalube, vystup, oznam, posunCas: s => { cas += s; }, skokNaHodinu: h => { cas += sekundDoHodiny(cas, h); },
  mesiac: i => { nastavFazu(i, cas); return menoFazy(); }, pocasie: nastavPocasie, front: () => spustiFront({ x: kanoe.poz?.x ?? hrac.poz.x, z: kanoe.poz?.y ?? hrac.poz.z }), start: start.hrac, uloz, kluc: KLUC });
g.K.priZmene = q => nastavDohladVegetacie(q.vegetacia);   // kvalita grafiky (vykon.js KVALITY) -> dohlad drobnych rastlin
const menu = initNastavenia(g, $('start'), { kluc: KLUC, uloz, menu: () => { uloz(); removeEventListener('beforeunload', uloz); location.reload(); } });
$('start').addEventListener('click', initZvuk);      // zvuk smie zacat az po kliknuti
initPauza({ platno, uloz, info: () => ({ den: hodinaZCasu(cas).den, ostrovy: objavene.size, spolu: majaky.length,
  strazcovia: majaky.filter(x => x.porazeny || x.lit).length, majaky: majaky.filter(x => x.lit).length, ulohy: stavUloh().hotove.length }) });
initBoj({ scena, kamera, kam, hrac });
initTahak(() => {                                        // F1: ktore skupiny klaves (obsah/klavesy.js) prave platia
  if ($('mapa-okno')?.style.display === 'block') return ['mapa'];
  if (jeOtvoreny()) return ['batoh'];
  if (kujeSa()) return ['kovanie'];
  if (hracObsluhuje() >= 0) return ['delo'];
  const g = [!vKanoe ? (naPalube ? 'paluba' : 'pesi') : kanoe.dela ? 'pirlod' : 'lod'];
  if (stavim()) g.unshift('stavba');
  else if (!(vKanoe && kanoe.dela) && (mieriSa() || napovedaStrelby())) g.unshift('strelba');
  if (!vKanoe && !naPalube && Math.hypot(hrac.poz.x - PEVNOST.stred.x, hrac.poz.z - PEVNOST.stred.z) < 330) g.push('osada');
  return g;
});
initVystroj(hrac, t => oznam(t), kam, triesky);
let napovedaZbrane = false;
initInventar(() => { hrac.drz(vybranyPredmet()); if (!napovedaZbrane && hrac.zbran !== 'pest') { napovedaZbrane = true; oznam('⚔ Ľavé tlačidlo = sek, klikaj rýchlo = kombo, podrž = silný úder'); } });
// najblizsia rastlina / lozisko, z ktoreho je surovina (strom, bambus, hlinena jama, gumovnik, obsidian)
const ZO_ZDROJA = { drevo: ['palma', 'strom'], bambus: ['bambus'], hlina: ['hlina'], zivica: ['gumovnik'], obsidian: ['obsidian'] };
let poslZdroj = null;                                  // drzi sa vybraneho stromu, kym iny nie je o 8 m blizsie (sipka neskace)
const najblizsiZdroj = typ => {
  const p = hrac.poz, d = u => Math.hypot(u.x - p.x, u.z - p.z) - (u === poslZdroj ? 8 : 0);
  const u = uzlyPri(p.x, p.z).filter(u => !u.zniceny && ZO_ZDROJA[typ].includes(u.typ)).sort((a, b) => d(a) - d(b))[0];
  poslZdroj = u ?? null;
  return u && { position: { x: u.x, z: u.z } };
};
// zlata sipka nad surovinou, ku ktorej vedie uloha (vidno ju aj cez listy)
const znackaSuroviny = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffb020, depthTest: false, transparent: true, opacity: 0.95, fog: false, toneMapped: false }));
znackaSuroviny.renderOrder = 20; znackaSuroviny.visible = false; scena.add(znackaSuroviny);
function aktualizujZnackuSuroviny() {
  const c = cielUlohy(), d = c?.blizko === 2 ? Math.hypot(c.x - hrac.poz.x, c.z - hrac.poz.z) : 99;
  if (!(znackaSuroviny.visible = d < 45 && !vKanoe)) return;
  znackaSuroviny.material.opacity = Math.min(0.95, 0.25 + d / 6);                       // zblizka nezakryva strom
  znackaSuroviny.position.set(c.x, vyskaTerenu(c.x, c.z) + 3 + Math.sin(cas * 3) * 0.15, c.z);
  znackaSuroviny.rotation.y = cas * 1.5; znackaSuroviny.scale.setScalar(0.8 + d / 14);
}
initUlohy({ naZemi: typ => ZO_ZDROJA[typ] ? najblizsiZdroj(typ) : najblizsiPredmet(hrac.poz.x, hrac.poz.z, 200, typ), lod: () => ({ x: kanoe.poz.x, z: kanoe.poz.y }), poz: () => (vKanoe || naPalube ? { x: kanoe.poz.x, z: kanoe.poz.y } : hrac.poz), smer: () => kam.yaw, lodUroven: () => Math.max(0, ...lode.map(maxPasmo)), lodenice: () => ulozLodenice().map(([x, z]) => ({ x, z })), oznam, splnena: priSplneni, zvuk: () => zvuky.zober(),
  zavrel: cezEsc => { if (cezEsc) $('start').style.display = 'flex'; else zamkni(); } });   // po Esc prehliadac mys nezamkne hned -> pauza
addEventListener('lov', e => hlasUlohy(e.detail.typ, e.detail.id));   // strelba a lov (strely.js, zivocichy_lov.js, nepriatelia.js, harpuna.js)
addEventListener('vyrobene', e => { const r = e.detail; if (r.vysledok) hlasUlohy('vyrob', r.vysledok[0]); if (r.id) hlasUlohy('vyrob', r.id); });
addEventListener('stavaj', e => { if (stavPreziti.mrtvy || vKanoe) return; prepniBatoh(false); zamkni(); zacniStavat(e.detail); });   // klik na stavbu v menu B
vykresliInventar();
hrac.drz(vybranyPredmet());

// pracovne stanice: hrac musi stat do 5 m od ponku / kamennej dielne (zbrojnicu nahradi aj stol zbrojara v dielni predkov)
nastavStanice(typ => (typ === 'zbrojnica' && priStoleZbrojara(hrac.poz)) || stavStanice(typ, hrac.poz));

// ---------- funkcne stavby: sluzby pre funkcne.js + spanok v hamake ----------
const hodinaHry = () => hodinaZCasuHry(cas);   // mapovanie cas -> hodina je v obsah/den_noc.js (pomalsi vychod/zapad)
function sluzbyStavieb() {
  return { vybrany: vybranyPredmet(), pocet, odober, pridaj, zjedz, smad: stavPreziti.smad, hodina: hodinaHry(), oznam,
    otvorSklad: (pole, nazov) => otvorOkno('sklad', pole, nazov), spi, otvorVyrobu: () => { otvorVyrobu(); document.exitPointerLock(); } };
}
let spim = false;
function spi(d, noc) {
  if (spim) return;
  if (stavPreziti.hlad < 15 || stavPreziti.smad < 15) return oznam('Si príliš hladný alebo smädný na spánok');
  spim = true;
  postel = [d.x - Math.sin(d.u) * 1.2, d.z - Math.cos(d.u) * 1.2];
  const z = $('zatmenie'); z.style.opacity = 1;
  setTimeout(() => {
    const h = hodinaHry(), dalej = noc ? ((6.75 - h + 24) % 24) : 1;   // noc -> do 6:45 (uz je svetlo), cez den 1 hodina
    cas += sekundDoHodiny(cas, (h + dalej) % 24);                     // cas -> hodina nie je rovnomerny, preto cez den_noc.js
    snapExpozicia();
    stavPreziti.hlad = Math.max(20, stavPreziti.hlad - dalej * 2);
    stavPreziti.smad = Math.max(20, stavPreziti.smad - dalej * 2);
    const podStrechouSpanok = podStrechou(d.x, d.z, d.y + 1.2);   // hamaka pod strechou = plne zdravie + uschnes
    stavPreziti.zdravie = podStrechouSpanok ? 100 : Math.min(100, stavPreziti.zdravie + dalej * 8);
    if (podStrechouSpanok) { nastavMokrotu(0); oznam('☂ V úkryte si sa vyspal do sucha a zotavil'); }
    hrac.poz.set(postel[0], vyskaTerenu(postel[0], postel[1]), postel[1]);
    oznam(noc ? '☀️ Dobré ráno! Vyspal si sa do rána' : '😴 Zdriemol si si hodinku');
    oznam(`${UI.hamaka} Tu sa zobudíš, ak omdlieš`);
    const komfort = pocitajKomfort(d.x, d.z);
    if (nastavOddych(komfort)) oznam(`😌 Oddýchnutý (komfort ${komfort}) – pomalší hlad a smäd`);
    setTimeout(() => { z.style.opacity = 0; spim = false; }, 700);
  }, 1300);
}

// ---------- HUD ----------
const opytane = new Set();                             // na meno sa pyta raz; "Neskor" = pomenujes ho na mape
let poslednyOstrov = null, casNapisu = 0, caka = null;   // caka = ostrov, ktory ma hrac pomenovat
const STRANY = ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'];
const BIOM = BIOM_MENO;
const uhol = smer => ((Math.atan2(-Math.sin(smer), Math.cos(smer)) * 180 / Math.PI) + 360) % 360;
// pasmo: hlaska pri prechode (hysteria 1.5 s, aby neblikala na hranici)
let pasmoAkt = 0, pasmoNove = 0, pasmoCas = 0, pasmoNapis = 0;
const PAS_FARBY_HUD = ['#30d5c8', '#8fbf4a', '#ff7a3c', '#8fa6c0', '#c2a8e8'];
let casVarPasma = 0; const varovanePasmo = {};      // pasmo -> cas posledneho varovania
// plavis rovno do pasma, na ktore lod nestaci: povedz to uz ~350 m vopred, nech sa da otocit
function varujPredPasmom(dt, p, n) {
  if ((casVarPasma -= dt) > 0) return;
  casVarPasma = 1;
  if (!(vKanoe || naPalube) || kanoe.rychlost() < 1.5) return;
  const d = 350, r = kanoe.rych, l = r.length(), n2 = pasmo(p.x + r.x / l * d, p.z + r.y / l * d), m = maxPasmo(kanoe);
  if (n2 <= n || n2 <= (m >= 4 ? 5 : m) || cas - (varovanePasmo[n2] ?? -999) < 240) return;
  varovanePasmo[n2] = cas;
  oznam(`⚠ Pred tebou je pásmo ${n2} · ${PASMA[n2].meno}. Tvoja loď tam neobstojí – najprv si priprav: ${PASMA[n2].lod}`);
}
function hlaskaPasma(dt, p) {
  const n = pasmo(p.x, p.z);
  varujPredPasmom(dt, p, n);
  if (n !== pasmoNove) { pasmoNove = n; pasmoCas = 0; } else pasmoCas += dt;
  if (n !== pasmoAkt && (pasmoCas > 1.5 || !pasmoAkt)) {
    pasmoAkt = n;
    const lod = vKanoe || naPalube ? kanoe : null;
    const slaba = lod && n > (maxPasmo(lod) >= 4 ? 5 : maxPasmo(lod));
    $('pasmo').style.setProperty('--pasmo-farba', PAS_FARBY_HUD[n - 1]);
    $('pasmo').innerHTML = `Pásmo ${n} · ${PASMA[n].meno}` + (slaba ? `<small>Tvoja loď tu neobstojí – odporúčame: ${PASMA[n].lod}</small>` : n > 1 ? `<small>Odporúčaná loď: ${PASMA[n].lod}</small>` : '');
    $('pasmo').style.opacity = 1; pasmoNapis = 4;
  }
  if ((pasmoNapis -= dt) < 0) $('pasmo').style.opacity = 0;
}
function hud(dt, p) {
  aktualizujVietorHud(dt, { lod: kanoe, vLodi: vKanoe || naPalube });
  hlaskaPasma(dt, p);
  const o = ostrovPri(p.x, p.z, 1.3);
  if (o && o !== poslednyOstrov) {
    const kluc = o.bx + ',' + o.bz, novy = !objavene.has(kluc);
    objavene.add(kluc);
    $('ostrov').innerHTML = menoOstrova(o) + `<small>${novy ? 'Nový ostrov objavený!' : (o.podnadpis || BIOM[o.biom]) + (jeBujny(o) ? ' · bujný' : '')}</small>`;
    if (!jePomenovany(o) && !opytane.has(kluc)) { caka = o; opytane.add(kluc); }                      // este nema meno -> opytame sa hraca (ked sa lod spomali)
    $('ostrov').style.opacity = 1;
    casNapisu = 4;
  }
  poslednyOstrov = o;
  if (caka && document.pointerLockElement === platno && !dialogOtvoreny() && !stavPreziti.mrtvy && !(vKanoe && kanoe.rychlost() > 1.5)) {
    const ost = caka; caka = null;
    pomenujOstrov(ost, { nove: true, navrh: ost.meno, hotovo: m => { $('ostrov').firstChild.textContent = m; oznam(`🏝 Ostrov pomenovaný: ${m}`); }, zatvorene: () => { if (!document.pointerLockElement) zamkni(); } });
  }
  if ((casNapisu -= dt) < 0) $('ostrov').style.opacity = 0;

  const s = uhol(kam.yaw), v = uhol(vietor.smer), pr = priliv(cas);
  $('kompas').innerHTML = `<span class="smer">${STRANY[Math.round(s / 45) % 8]} ${Math.round(s)}°</span><br>`
    + `Vietor → ${STRANY[Math.round(v / 45) % 8]} ${'▮'.repeat(Math.round(vietor.sila * 5))}<br>`
    + `${Math.cos(cas * 2 * Math.PI / 300) > 0 ? 'Príliv ↑' : 'Odliv ↓'} ${pr >= 0 ? '+' : ''}${pr.toFixed(1)} m<br>${casText(poc)}${poc.burka ? ' · ⛈' : poc.dazd > 0.3 ? ' · 🌧' : ''}`;
  const stav = vKanoe ? `${kanoe.stat.nazov} · ${uzly(kanoe.rychlost() * 1.944).replace(/^\d+/, '<b>$&</b>')}` + (kanoe.plachtaV > 0.5 ? ` · plachta ${Math.round(kanoe.ucinnost * 100)} %` : '')
    : hrac.potapa ? 'Potápaš sa' : hrac.plava ? 'Plávaš' : 'Pešo';
  // stav lode: trup a voda v lodi (cervene, ked hrozi potopenie)
  const lodStav = vKanoe || naPalube ? (() => {
    const tr = Math.round(kanoe.trup / maxTrup(kanoe) * 100), vo = Math.round(kanoe.voda * 100);
    const f = (txt, zle) => zle ? `<b style="color:#ff8a6a">${txt}</b>` : txt;
    const kt = kanoe.kotva ? `<br><b style="color:#ffd76a">⚓ ${{ spusta: 'Spúšťam kotvu…', dole: 'Na kotve', dviha: 'Dvíham kotvu…' }[kanoe.kotva.stav]}</b>` : '';
    return `<br>${f(`Trup ${tr} %`, tr < 30)} · ${f(`Voda v lodi ${vo} %`, vo > 50)}${vo > 5 ? ' <span style="opacity:.7">(drž V)</span>' : ''}${tr < 70 ? ' <span style="opacity:.7">(dierami tečie, oprava G: 2 drevo, 1 vlákno)</span>' : ''}${kt}`;
  })() : '';
  $('info').innerHTML = `<b>${o ? menoOstrova(o) : 'Otvorené more'}</b> <span style="opacity:.75">· pásmo ${pasmoAkt}</span><br>${stav}${lodStav}<br>Objavené ostrovy: ${objavene.size}`;
  $('dych').style.display = hrac.dych < 1 && !vKanoe ? 'block' : 'none';
  $('dych').firstChild.style.width = hrac.dych * 100 + '%';
}

// vyhodenie veci z batohu (inventar.js posiela udalost 'vyhod'): na zem pred hraca, na hladinu, v lodi do skladu lode
addEventListener('vyhod', e => {
  const sl = e.detail.slot, P = PREDMETY[sl.typ];
  const f = [-Math.sin(hrac.smer), -Math.cos(hrac.smer)];
  const ruka = new THREE.Vector3(hrac.poz.x + f[0] * 0.4, hrac.poz.y + 1.0, hrac.poz.z + f[1] * 0.4);
  if (vKanoe || naPalube) {                                  // v lodi: spadne do skladu lode, ak je tam miesto, inak za palubu na vodu
    const i = kanoe.sklad.findIndex(s => !s);
    if (i >= 0) { kanoe.sklad[i] = { ...sl }; oznam(`${P.ikona} ${P.meno} spadlo do skladu lode`); zvuky.vyhod(); return; }
    const bok = kanoe.stat.dlzka * 0.25 + 1.8;
    polozVec(sl, kanoe.poz.x - f[1] * bok, kanoe.poz.y + f[0] * bok, ruka, cas);
  } else polozVec(sl, hrac.poz.x + f[0] * 1.3, hrac.poz.z + f[1] * 1.3, ruka, cas);
  zvuky.vyhod();
  if (!hrac.plava && !vKanoe && !naPalube) hrac.zdvihni();      // zohnutie pri hode
  oznam(`Vyhodené: ${sl.pocet > 1 ? sl.pocet + '× ' : ''}${P.ikona} ${P.meno}`);
});

// pridanie viacerych predmetov do batohu + oznamy
function zoberVsetko(vynos) {
  for (const [id, n] of vynos) {
    const navyse = pridaj(id, n);
    if (n - navyse > 0) oznam(`+${n - navyse} ${PREDMETY[id].ikona} ${PREDMETY[id].meno}`);
    if (navyse) oznam('Batoh je plný');
  }
  zvuky.zober(); vykresliInventar();
}

// ---------- hlavna slucka ----------
let qForma = false;               // v dielni pri formach patri Q forme, nie sipu
let prudKrakenT = 0, prudKrakenVyhra = false, prudKrakenBoj = false;
function aktualizuj(dt) {
  zacniBody();
  aktualizujBoj(dt);
  if (bojStav.hitstop > 0) { bojStav.hitstop -= dt; dt *= 0.08; }     // hitstop: kratke spomalenie pri zasahu
  cas += dt * casKoef;
  { const s = vKanoe ? kanoe.model.position : hrac.poz; aktualizujOdliv(s.x, s.z, hodinaHry()); }   // Ticha zatoka: nocny odliv
  const letim = aktualizujDev(dt, g);
  if (!vKanoe && !naPalube) kanoe = lodBlizko(1e9) || kanoe;                    // na brehu je aktivna najblizsia lod
  const lx = vKanoe || naPalube ? kanoe.poz.x : hrac.poz.x, lz = vKanoe || naPalube ? kanoe.poz.y : hrac.poz.z;
  if (--prudKrakenT <= 0) {
    prudKrakenT = 60;
    const kr = stavKraken();
    prudKrakenVyhra = kr.vyhra; prudKrakenBoj = kr.mod === 'lod';
    if (prudKrakenBoj && kanoe.kotva) { kanoe.kotva = null; kanoe.hlaska = '⚓ Kraken pretrhol lano kotvy!'; if (kanoe._kv) kanoe._kv.g.visible = false; }
  }
  aktualizujPrudy(dt, cas, { hrac, lode, aktivna: kanoe, pena, naLodi: vKanoe || naPalube, poz: { x: lx, z: lz }, burka: poc?.burka, svetlo: poc?.svetlo ?? 1, maj4: jeZapaleny(4), krakenVyhra: prudKrakenVyhra, bojKraken: prudKrakenBoj });   // unasanie lodi a plavca, vzhlad prudov
  for (const l of lode) l.posadka = (vKanoe || naPalube) && l === kanoe;          // len posadka moze vylievat vodu (V)
  for (const l of lode) if (!(vKanoe && l === kanoe) && Math.hypot(l.poz.x - lx, l.poz.y - lz) < 250) l.aktualizuj(dt, cas, false);
  posunOdtlacanu(dt);
  kolizieLodi(lode);
  bod('prudy+lode');
  if (jeSprava() && stlacene('KeyE')) zavriSpravu();   // otvoreny list: E ho len zavrie, nic ine neurobi
  if (jeHrniec() && ['Tab', 'KeyB', 'KeyJ', 'Escape', 'KeyE'].some(stlacene)) {   // okno hrnca
    zavriHrniec();
    if (stlacene('Escape')) $('start').style.display = 'flex'; else zamkni();     // po Esc prehliadac mys nezamkne hned -> pauza
    return;
  }
  if (['Tab', 'KeyB'].some(stlacene)) prepniDennik(false);   // batoh a stavba dennik zavru
  if (stlacene('Tab')) { if (prepniBatoh(!jeOtvoreny() || rezimOkna() === 'stavba', 'batoh')) document.exitPointerLock(); else zamkni(); }
  if (stlacene('KeyJ') && !stavPreziti.mrtvy) { if (prepniDennik()) { if (jeOtvoreny()) prepniBatoh(false); document.exitPointerLock(); } else zamkni(); }   // dennik uloh
  if (stlacene('KeyM')) oznam(menu.prepniTicho() ? '🔇 Zvuk vypnutý (M)' : '🔊 Zvuk zapnutý (M)');
  if (stlacene('KeyB') && !stavPreziti.mrtvy && !vKanoe) {   // stavebne menu
    zrusStavanie();
    if (jeOtvoreny() && rezimOkna() === 'stavba') { prepniBatoh(false); zamkni(); }
    else { prepniBatoh(true, 'stavba'); document.exitPointerLock(); }
  }
  if (stlacene('KeyG') && !stavPreziti.mrtvy && (vKanoe || naPalube || priLodi())) {   // oprava trupu
    if (kanoe.trup >= maxTrup(kanoe)) oznam('Trup je v poriadku');
    else if (pocet('drevo') < 2 || pocet('vlakno') < 1) oznam(`Na opravu treba 2 ${PREDMETY.drevo.ikona} drevo a 1 ${PREDMETY.vlakno.ikona} vlákno`);
    else { kanoe.opravTrup(); odober('drevo', 2); odober('vlakno', 1); vykresliInventar(); zvuky.uder('drevo'); oznam(`🔨 Trup opravený: ${Math.round(kanoe.trup / maxTrup(kanoe) * 100)} % · −2 ${PREDMETY.drevo.ikona} drevo, −1 ${PREDMETY.vlakno.ikona} vlákno`); }
  }
  if (stlacene('KeyK') && !stavPreziti.mrtvy && !jeOtvoreny() && (vKanoe || naPalube)) {   // kotva
    const h = prepniKotvu(kanoe, prudKrakenBoj ? '⚓ Kraken trhá lano – kotva tu nedrží' : null, zvuky);
    if (h) oznam(h);
  }
  if (jeOtvoreny()) spotrebuj('KeyE');   // otvorene okno (sklad, lodenica, stavba): E vo svete nic nerobi (inak by hrac napr. vystupil z lode)
  for (let i = 0; i < 8; i++) if (stlacene('Digit' + (i + 1))) { vyber(i); skusZapalit(!vKanoe && !naPalube && hrac.plava); }
  if (stlacene('KeyZ') && !jeOtvoreny() && !stavPreziti.mrtvy && !stavim() && !kujeSa() && vybranyPredmet()) vyhodZBatohu(sloty, vybranyIndex(), klavesy.has('ShiftLeft') || klavesy.has('ControlLeft') ? Infinity : 1);   // Z = vyhodit 1 kus z ruky, Shift/Ctrl+Z = cely stoh
  if (stlacene('KeyF') && !stavPreziti.mrtvy) {           // zjest / vypit vybrany predmet
    const d = vybranyPredmet();
    if (d?.id === 'fakla') {                              // zapichnut faklu do zeme pred postavu
      if (vKanoe || naPalube || hrac.plava) oznam('Fakľu sa dá zapichnúť len na súši');
      else {
        const x = hrac.poz.x - Math.sin(hrac.smer) * 1.1, z = hrac.poz.z - Math.cos(hrac.smer) * 1.1;
        const r = zapichni(x, z, vyskaVody(x, z, cas));
        if (r !== true) oznam(r);
        else { hrac.zdvihni(); zvuky.uder('list'); oznam('Fakľa zapichnutá – <kbd>E</kbd> ju zoberieš späť'); }
      }
    } else if (d?.cita) {                                  // list: prečíta sa a zapíše do Denníka (Listy)
      precitajSpravu(d.cita);
    } else if (d?.id === 'utrzok_mapy' || d?.id === 'mapa_pokladu') {
      const u = pouziUtrzok(hrac.poz.x, hrac.poz.z), u2 = u && d.id === 'mapa_pokladu' ? pouziUtrzok(hrac.poz.x, hrac.poz.z) : null;   // mapa pokladu zakresli dva ostrovy
      if (!u) oznam(d.id === 'mapa_pokladu' ? 'Mapa ukazuje len miesta, ktoré už poznáš' : 'Na útržku je len to, čo už poznáš');
      else { odober(d.id, 1); vykresliInventar(); hrac.drz(vybranyPredmet()); zvuky.zober(); if (u2) zvuky.poklad?.(); oznam(`🗺 ${d.id === 'mapa_pokladu' ? 'Mapa pokladu' : 'Útržok'} ukazuje ostrov: ${u.smer}, asi ${u.vzd} m${u2 ? ` a ďalší: ${u2.smer}, asi ${u2.vzd} m` : ''} – pozri mapu (<kbd>N</kbd>)`); }
    } else if (d?.jedlo) {
      if (zjedz(d)) { pocitaj('jedla'); hlasUlohy('zjedz'); odober(d.id, 1); vykresliInventar(); zvuky.zober(); oznam(`Zjedené: ${d.ikona} ${d.meno}`); }
      else oznam('Nie si hladný ani smädný');
    } else if (d?.polozit === 'taborak') {                // polozit taborak pred postavu
      const x = hrac.poz.x - Math.sin(hrac.smer) * 1.9, z = hrac.poz.z - Math.cos(hrac.smer) * 1.9;
      if (vKanoe || hrac.plava) oznam('Oheň sa dá položiť len na súši');
      else if (vyskaTerenu(x, z) < vyskaVody(x, z, cas) + 0.15) oznam('Tu je voda – oheň polož na suchú zem');
      else if (!polozOhen(x, z)) oznam('Príliš blízko iného ohňa');
      else { hlasUlohy('ohen'); odober(d.id, 1); vykresliInventar(); hrac.drz(vybranyPredmet()); zvuky.pad(); oznam(`${UI.ohen} Táborák horí – prikladaj drevo (E)`); }
    } else if (d?.polozit === 'lodenica' && !vKanoe) {      // polozit lodenicu 5 m pred postavu (pri brehu)
      const r = polozLodenicu(hrac.poz.x - Math.sin(hrac.smer) * 5, hrac.poz.z - Math.cos(hrac.smer) * 5);
      if (r !== true) oznam(r);
      else { odober(d.id, 1); vykresliInventar(); hrac.drz(vybranyPredmet()); zvuky.pad(); oznam(`${PREDMETY.lodenica.ikona} Lodenica postavená – E pri nej staviaš lode`); }
    }
  }
  const zivy = !stavPreziti.mrtvy;

  if (kanoe.hlaska) { if (vKanoe || naPalube || Math.hypot(kanoe.poz.x - hrac.poz.x, kanoe.poz.y - hrac.poz.z) < 40) oznam(kanoe.hlaska); kanoe.hlaska = null; }      // divoke more (kanoe.js)
  if (kanoe.prevrat) { kanoe.prevrat = false; if (vKanoe || naPalube) vystupDoVody(); }
  let napoveda = '';
  // pirati idu pred pohybom hraca, aby si E pri klietke / dele / namornikovi zobrali prvi
  bod('vstup+ui');
  const pir = aktualizujPirati(dt, { kanoe, vKanoe, naPalube, hodina: hodinaHry(), zivy, cas, otvorene: jeOtvoreny() || jeDennik() || jeHrniec(), yaw: kam.yaw, pitch: kam.pitch });
  vstupStrely(dt, zivy && !hrac.nesieTelo && !hrac.nesieSud && (!vKanoe || !kanoe.dela) && !stavim() && !kujeSa() && hracObsluhuje() < 0 && !jeOtvoreny() && !jeDennik() && !jeHrniec(), vKanoe, qForma);   // pred pohybom hraca (z kanoe sa strieľa tiež, nie však z pirátskej lode s delami)
  if (stlacene('KeyR') && !stavPreziti.mrtvy && (vKanoe || naPalube || priLodi())) {   // az po strelbe: nenabita pistol / musketa si R berie na nabitie
    if (jeOtvoreny()) { prepniBatoh(false); zamkni(); } else otvorOkno('sklad', kanoe.sklad, `Sklad: ${kanoe.stat.nazov}`);
  }
  kanoe.mieri = vKanoe && mieriSa();                         // pocas mierenia padlo stoji
  hrac.vLodi = vKanoe; hrac.smerLode = kanoe.smer;           // trup postavy sa pri strelbe otaca voci lodi
  if (vKanoe) {
    kanoe.aktualizuj(dt, cas, true);
    hrac.animuj(dt, kanoe.stat.stoji ? 'stoj' : 'sedi', 0, kanoe.faza);   // na velkej lodi stoji pri kormidle
    hrac.poz.set(kanoe.poz.x, kanoe.y, kanoe.poz.y);
    const palubna = !!kanoe.stat.paluba;
    const miesto = palubna ? null : miestoNaVystup(cas);
    const more = !miesto && najdiMorskyZber(hrac.poz.x, hrac.poz.y, hrac.poz.z);
    napoveda = miesto ? '<kbd>E</kbd> vystúpiť na breh' : more ? `<kbd>E</kbd> ${more.text}` : palubna ? '<kbd>E</kbd> vstať a chodiť po palube' : '<kbd>E</kbd> skočiť do vody';
    if (stlacene('KeyE')) {
      if (miesto) { kanoe.priviaz(); vystup(miesto); }
      else if (more) zoberVsetko(more.akcia());
      else if (palubna) vstan();
      else vystupDoVody();
    }
  } else if (naPalube) {
    hrac.nasobok = rychlostNasobok();
    if (!letim && zivy) hrac.aktualizujNaPalube(dt, kam.yaw, kanoe);
    if (stlacene('Mys0') && zivy && !mieriSa() && !harpunaTaha()) hrac.uder();
    const [lx2, lz2] = [hrac.pal.x, hrac.pal.z], sed = kanoe.SEDADLO;
    const uKormidla = Math.hypot(lx2 - sed.x, lz2 - sed.z) < 1.9;
    const more = najdiMorskyZber(hrac.poz.x, hrac.poz.y, hrac.poz.z);
    napoveda = uKormidla ? '<kbd>E</kbd> sadnúť si ku kormidlu · <kbd>R</kbd> sklad' : more ? `<kbd>E</kbd> ${more.text}` : '<kbd>E</kbd> zísť z lode · <kbd>R</kbd> sklad';
    if (stlacene('KeyE')) {
      if (uKormidla) sadniSa();
      else if (more) zoberVsetko(more.akcia());
      else { const m = miestoNaVystup(cas); if (m) { kanoe.priviaz(); vystup(m); } else vystupDoVody(); }
    }
  } else {
    hrac.nasobok = rychlostNasobok();
    if (!letim && zivy && !kujeSa() && hracObsluhuje() < 0) hrac.aktualizuj(dt, kam.yaw, cas);       // pri kovadline mys ovlada kladivo
    else if (hracObsluhuje() >= 0) hrac.animuj(dt, 'stoj', 0, 0);           // pri dele (pevnost_dela.js) stoji
    for (const l of lode) if (Math.hypot(l.poz.x - hrac.poz.x, l.poz.y - hrac.poz.z) < 25) odtlacOdLode(l, hrac.poz);   // trup lode je pevny
    if (stlacene('Mys0') && zivy && !stavim() && !kujeSa() && hracObsluhuje() < 0 && !mieriSa() && !harpunaTaha()) hrac.uder();
    const blizko = priLodi();
    const predmet = !blizko && (najblizsiPredmet(hrac.poz.x, hrac.poz.z) || najdiPolozene(hrac.poz.x, hrac.poz.z));   // predmet na zemi / vyhodeny z batohu
    const ohen = !blizko && !predmet && najblizsiOhen(hrac.poz.x, hrac.poz.z);   // taborak ma prednost pred zberom
    const stojaca = !blizko && !predmet && !ohen && najblizsiaFakla(hrac.poz.x, hrac.poz.z);   // zapichnuta fakla
    const stare = !blizko && !predmet && !ohen && Math.hypot(hrac.poz.x - DOMOV.x - STARE_OHNISKO[0], hrac.poz.z - DOMOV.z - STARE_OHNISKO[1]) < 2.4;   // kamenny kruh pri vraku = hotove ohnisko
    const funk = !blizko && !predmet && !ohen && !stare && !stojaca && najdiFunkcnu(hrac.poz.x, hrac.poz.z, -Math.sin(hrac.smer), -Math.cos(hrac.smer));   // truhlica, pec, hamaka...
    const obs = funk && obsluha(funk, sluzbyStavieb());
    const ulovok = !blizko && !predmet && !ohen && !stare && !stojaca && !funk && najdiUlovok(hrac.poz.x, hrac.poz.z);
    const pramen = zivy && !blizko && !predmet && !ohen && !funk && !ulovok && !hrac.plava && stavPreziti.smad < 90 && sladkaVodaPri(hrac.poz.x, hrac.poz.z);   // potok na ostrove (ostrov ma sladka(x, z)); pred zberom ma prednost
    const zber = !pramen && !runaPri(hrac.poz.x, hrac.poz.z) && !blizko && !predmet && !ohen && !stare && !stojaca && !funk && !ulovok && najdiZber(hrac.poz.x, hrac.poz.z, -Math.sin(hrac.smer), -Math.cos(hrac.smer), cielUlohy()?.blizko === 2 ? poslZdroj : null);
    const more = !pramen && !blizko && !predmet && !ohen && !stojaca && !funk && !ulovok && !zber && najdiMorskyZber(hrac.poz.x, hrac.poz.y, hrac.poz.z);
    const kal = zivy && !blizko && !predmet && !ohen && !funk && !ulovok && !zber && ponukaKalenia(hrac);   // teply pramen (termal.js)
    const lezi = zivy && !blizko && najdiLeziace(hrac.poz.x, hrac.poz.y, hrac.poz.z);   // hodeny ostep / kamen na zemi (strely.js)
    if (lezi && stlacene('KeyE')) { if (zoberLeziace(lezi) && !hrac.plava) hrac.zdvihni(); }
    if (kal?.akcia && stlacene('KeyE')) kal.akcia();
    if (ohen) {                                            // taborak: pecenie, hrniec, drevo (varenie.js)
      const ob = obsluhaOhna(ohen);
      napoveda = ob.text;
      if (stlacene('KeyE')) ob.akcia();
    } else if (stare) {
      const ma = pocet('drevo') >= 2;
      napoveda = ma ? '<kbd>E</kbd> zapáliť staré ohnisko (2 drevá)' : 'Staré ohnisko – na zapálenie treba 2 drevá';
      if (ma && stlacene('KeyE') && polozOhen(DOMOV.x + STARE_OHNISKO[0], DOMOV.z + STARE_OHNISKO[1])) { odober('drevo', 2); vykresliInventar(); hrac.zdvihni(); zvuky.pad(); oznam(`${UI.ohen} Ohnisko horí – prikladaj drevo (E)`); }
    } else if (vybranyPredmet()?.polozit === 'taborak') napoveda = '<kbd>F</kbd> položiť táborák';
    const lodUk = !blizko && !predmet && !ohen && !stojaca && !funk && !ulovok && !zber && !more && najblizsiaLodenica(hrac.poz.x, hrac.poz.z, 7);
    if (blizko && naSuchu()) napoveda = '<kbd>E</kbd> odtlačiť loď na vodu · <kbd>R</kbd> sklad';
    else if (blizko) napoveda = `<kbd>E</kbd> nastúpiť: ${kanoe.stat.nazov} · <kbd>R</kbd> sklad`;
    else if (lodUk) napoveda = '<kbd>E</kbd> lodenica – stavba a vylepšenie lodí';
    else if (ohen) { /* napoveda uz je */ }
    else if (stojaca) napoveda = `<kbd>E</kbd> zobrať faklu (${Math.ceil(stojaca.trv)} s)`;
    else if (obs) napoveda = obs.text;
    else if (predmet) napoveda = `<kbd>E</kbd> ${predmet.userData.text ?? `zdvihnúť: ${PREDMETY[predmet.userData.typ].meno}`}`;
    else if (ulovok) napoveda = `<kbd>E</kbd> ${ulovok.text}`;
    else if (zber) napoveda = `<kbd>E</kbd> ${zber.text[0].toLowerCase()}${zber.text.slice(1)}`;
    else if (more) napoveda = `<kbd>E</kbd> ${more.text}`;
    else if (kal) napoveda = kal.text;
    else if (pramen) { napoveda = '<kbd>E</kbd> napiť sa z potoka'; if (stlacene('KeyE')) { stavPreziti.smad = Math.min(100, stavPreziti.smad + 30); hrac.zdvihni(); zvuky.splach(0.4); oznam(`${UI.voda} Čerstvá voda osviežila`); hlasUlohy('zjedz'); } }
    if (lezi) napoveda = `<kbd>E</kbd> ${lezi.text}`;
    else if (!hrac.plava && (!napoveda || (zber && !stare))) {
      const u = najdiCiel(uzlyPri(hrac.poz.x, hrac.poz.z), hrac.poz.x, hrac.poz.z, -Math.sin(hrac.smer), -Math.cos(hrac.smer), vybranyPredmet()?.nastroj?.typ);
      const nu = napovedaUderu(u, !!napoveda);
      napoveda = napoveda ? napoveda + (nu && ` · ${nu}`) : nu || napovedaStrelby();
    }
    if (obs?.akcia && stlacene('KeyE')) { obs.akcia(); vykresliInventar(); hrac.drz(vybranyPredmet()); zvuky.zober(); }
    if ((ulovok || zber || more) && stlacene('KeyE')) { if (ulovok && !ulovok.zviera) pocitaj('kraby'); zoberVsetko((ulovok || zber || more).akcia()); hrac.zdvihni(); }
    if (stojaca && stlacene('KeyE')) { if (zoberFaklu(stojaca)) { hrac.zdvihni(); zvuky.zober(); } else oznam('Batoh je plný'); }
    if (blizko && stlacene('KeyE')) { if (naSuchu()) odtlacLod(); else nastup(); }
    else if (lodUk && stlacene('KeyE')) otvorOkno('lodenica');
    else if (predmet && stlacene('KeyE')) {
      const typ = predmet.userData.typ;
      if (predmet.userData.polozene) {                       // vyhodena vec: zober cely stoh (aj s vydrzou); co sa nezmesti, ostane lezat
        const sl = zdvihniPolozene(predmet), zvysok = pridajSlot(sl);
        vratZvysok(sl, zvysok, predmet.position.x, predmet.position.z, cas);
        if (zvysok === sl.pocet) oznam('Batoh je plný');
        else { hrac.zdvihni(); zvuky.zober(); oznam(`+${sl.pocet - zvysok} ${PREDMETY[typ].ikona} ${PREDMETY[typ].meno}`); vykresliInventar(); hrac.drz(vybranyPredmet()); }
      }
      else if (pridaj(typ) === 0) { zober(predmet); hrac.zdvihni(); zvuky.zober(); oznam(`+1 ${PREDMETY[typ].ikona} ${PREDMETY[typ].meno}`); vykresliInventar(); }
      else oznam('Batoh je plný');
    }
  }
  bod('pirati+hrac+kanoe');
  const tStavba = aktualizujStavby({ kamera, hlava: new THREE.Vector3(hrac.poz.x, hrac.poz.y + 1.55, hrac.poz.z), yaw: kam.yaw, t: cas, hrac: hrac.poz, aktivne: !vKanoe && !naPalube && zivy && !jeOtvoreny() });
  // jedno E = jedna akcia a spravi ju prva v poradi, preto neskorsia neprepise napovedu, co uz ponuka E
  const daj = t => { if (t && !tStavba && !napoveda?.includes('E</kbd>')) napoveda = t; };
  { const mj = aktualizujMajak(dt, cas, { hrac, tma: 1 - Math.min(1, poc?.svetlo ?? 1), pesi: !vKanoe && !naPalube && zivy && !jeOtvoreny() }); daj(mj);
    const pk = aktualizujPoklad(dt, { hrac, pesi: !mj && !vKanoe && !naPalube && zivy && !jeOtvoreny() }); daj(pk); }
  { const pv = aktualizujPevnost(dt, cas, { stred: vKanoe || naPalube ? kanoe.model.position : hrac.poz, pesi: !vKanoe && !naPalube && zivy && !jeOtvoreny() }); daj(pv); }
  { const rn = aktualizujRuiny(vKanoe || naPalube ? kanoe.model.position : hrac.poz, !vKanoe && !naPalube && zivy && !jeOtvoreny()); daj(rn); }
  { const dn = aktualizujDielnu(dt, cas, { hrac: hrac.poz, pesi: !vKanoe && !naPalube && zivy && !jeOtvoreny() }); daj(dn); qForma = !!dn?.includes('<kbd>Q</kbd>'); }
  { const pz = aktualizujPrezivsi(dt, { hrac: hrac.poz, pesi: !vKanoe && !naPalube && zivy && !jeOtvoreny() }); daj(pz); }
  { const ov = aktualizujOsadaVeci(dt, cas, { hrac: hrac.poz, pesi: !vKanoe && !naPalube && zivy && !jeOtvoreny(), tma: 1 - Math.min(1, poc?.svetlo ?? 1), hodina: hodinaHry() }); daj(ov); }
  { const zb = aktualizujZbrojnicu(dt, cas, { hrac: hrac.poz, pesi: !vKanoe && !naPalube && zivy && !jeOtvoreny() }); daj(zb); }
  if (pir && !tStavba) napoveda = pir;
  // dela: mierenie a salvy pri kormidle, potom let gul (aj cudzich)
  bod('stavby+majak+osada+dielna');
  const strelba = aktualizujDeloLod(dt, cas, { lod: vKanoe && zivy && !jeOtvoreny() ? kanoe : null, vsetky: lode, yaw: kam.yaw, pitch: kam.pitch });
  if (strelba.aktivne && !napoveda.includes('breh')) napoveda = strelba.napoveda;
  aktualizujDela(dt, cas);
  if (vKanoe && !kanoe.dela && !napoveda.includes('<kbd>pravé')) napoveda += (napovedaStrelby() ? ' · ' + napovedaStrelby() : '');   // z kanoe sa da mieriť
  if ((vKanoe || naPalube) && napoveda && (kanoe.kotva || prudCit.vPrude || (vKanoe && napoveda.includes('skočiť do vody') && kanoe.rychlost() < 1.5))) napoveda += ` · <kbd>K</kbd> ${kanoe.kotva ? 'zdvihnúť kotvu' : 'spustiť kotvu'}`;
  { const nh = napovedaHarpuny(); if (nh) napoveda = nh + ' · ' + napoveda; }
  if (kujeSa()) napoveda = '';                           // kovanie ma vlastny panel
  if (tStavba) napoveda = tStavba;                       // rezim umiestnovania stavby (nahlad, klik, otacanie)
  $('napoveda').innerHTML = napoveda ? `<span class="np">${napoveda}</span>` : '';

  const stred = vKanoe ? kanoe.model.position : hrac.poz;
  const cielKamery = vKanoe ? new THREE.Vector3(kanoe.poz.x, kanoe.y + (kanoe.stat.kamY ?? 1.5), kanoe.poz.y) : new THREE.Vector3(hrac.poz.x, hrac.poz.y + 1.55, hrac.poz.z);
  if (strelba.kamera) cielKamery.add(strelba.kamera);       // pri mierení z diel sa kamera presunie nad strielajuci bok
  kam.aktualizuj(dt, cas, cielKamery, { vKanoe, bossBlizko: bossPri(hrac.poz.x, hrac.poz.z, 20), smerKanoe: kanoe.smer, extra: (kanoe.stat.kam ?? 0) * (1 - 0.7 * (strelba.kamera?.blizko ?? 0)), rychlost: vKanoe ? kanoe.rychlost() : 0, podVodu: hrac.potapa, mierenie: mieriSa(), volna: !!strelba.volnaKamera || mieriSa(), priblizenie: strelba.kamera?.blizko ?? 0, zoom: zoomMierenia() });
  kameraKovania(kamera);                                // detail na kovadlinu pri rucnom kovani

  bod('delo+kamera');
  poc = aktualizujPocasie(dt, cas, stred);
  // pod vodou: modra hmla nablizko
  const podVodou = kamera.position.y < vyskaVody(kamera.position.x, kamera.position.z, cas) - 0.05;
  scena.fog.color.set(podVodou ? POD_VODOU : FARBA_HMLY);
  scena.fog.near = podVodou ? 0.5 : MLHA.near;
  scena.fog.far = podVodou ? 40 : MLHA.far;
  aktualizujHororovuZonu(cas, { scena, kamera, g, stred, podVodou });
  atmosferaPevnosti({ scena, kamera, g, stred, podVodou });
  if (naznakTicha(stred)) oznam('Aké ticho… ani jeden vták.');

  bod('pocasie+horor');
  ocean.aktualizuj(stred.x, stred.z, cas);
  const hotovo = aktualizujSvet(stred.x, stred.z);
  bod('ocean+svet');
  $('nacitanie').textContent = hotovo ? '' : 'Načítavam ostrovy…';
  aktualizujUzly(dt, cas);
  orezVegetaciu(kamera.position.x, kamera.position.z);   // drobne rastliny len do dohladu (vykon)
  bod('vegetacia');
  aktualizujStrely(dt, cas);
  aktualizujPolozene(dt, cas, hrac.poz);
  bod('strely+polozene');
  aktualizujZivocichy(dt, cas, hrac.poz, kanoe.poz, vKanoe);
  bod('zivocichy');
  { const h = hodinaHry(); aktualizujNepriatelov(dt, cas, hrac, { pesi: !vKanoe && !naPalube, noc: h >= 19.5 || h < 5.5 }); hrac.vBoji = zoznamNepriatelov().some(e => !e.mrtvy && e.stav !== 'tula' && Math.hypot(e.x - hrac.poz.x, e.z - hrac.poz.z) < 10); }
  { const h = hodinaHry(); aktualizujBledych(dt, { hrac, kamera, cas, pesi: !vKanoe && !naPalube, noc: h >= 20 || h < 5 || stavStrachu.vynutNoc }); }
  bod('nepriatelia+bledi');
  aktualizujKraken(dt, cas, { lod: kanoe, vKanoe, naPalube, hrac });
  aktualizujMore(dt, cas, hrac.poz, podVodou, kanoe.poz, vKanoe);
  aktualizujHarpunu(dt, cas, { vKanoe, kanoe });
  bod('kraken+more+harpuna');
  aktualizujUtesy(dt, hrac.poz.x, hrac.poz.z);
  aktualizujPlavbu(dt, cas, { lod: kanoe, vLodi: vKanoe || naPalube });
  aktualizujZaver(cas, kamera);
  bod('utesy');
  const ohne = aktualizujOhne(dt, cas, hrac.poz, vietor);
  hrac.model.updateWorldMatrix(true, false);
  aktualizujFaklu(dt, { hrac, vLodi: vKanoe || naPalube, dazd: poc.dazd, vietor, zivy });
  aktualizujFunkcne(dt, { dazd: poc.dazd, svetlo: poc.svetlo });
  dymPece.aktualizuj(dt);
  aktualizujUlohy(dt); aktualizujZnackuSuroviny();
  ohne.uvarene.forEach(uvarene);
  aktualizujVarenie({ ohen: !vKanoe && !naPalube && !jeOtvoreny() && najblizsiOhen(hrac.poz.x, hrac.poz.z, 5), kamera });
  const podStrechouHrac = !vKanoe && !naPalube && (podStrechou(hrac.poz.x, hrac.poz.z, hrac.poz.y + 1.8) || podStrechouZbrojnice(hrac.poz) || podStrechouOsady(hrac.poz) || podLodenicou(hrac.poz, kamera));   // ukryt pred dazdom (src/ukryt.js)
  const hh = hodinaHry();
  if (hh < 17) vecer = false;
  else if (!vecer && hh > 17.4 && hh < 20) {            // prve tri vecery: co s nocou
    vecer = true;
    if (cas < 3 * 1440 && zivy) oznam('🌙 Stmieva sa. Noc prespíš v hamake (B → Nábytok: 2 drevá, 6 vlákna, 3 listy), svieti fakľa (Výroba) alebo oheň');
  }
  const kupel = !vKanoe && !naPalube && vPrameni(hrac.poz);
  aktualizujTermal(dt, hrac.poz, tmaNoci());
  if (zivy) aktualizujPreziti(dt, { vPrameni: kupel, dazd: poc.dazd, burka: poc.burka, slnko: poc.svetlo, podStrechou: podStrechouHrac, noc: hh >= 19.5 || hh < 5.5, priOhni: ohne.priOhni && !vKanoe, beh: !vKanoe && klavesy.has('ShiftLeft') && hrac.rych.length() > 5, plava: hrac.plava && !vKanoe,
    vKanoe, padluje: vKanoe && (klavesy.has('KeyW') || klavesy.has('KeyS')), teplo: 0.6 + 0.8 * poc.svetlo });
  bod('ohne+fakle+ulohy+preziti');
  vykresliPreziti();
  vykresliUkryt({ dazd: poc.dazd, pod: podStrechouHrac, pramen: kupel });
  pena.aktualizuj(dt);
  pena.jas(Math.min(1, 0.04 + 0.96 * (1 - tmaNoci()) ** 2));      // biela pena (castice nemaju osvetlenie) v tme nesvieti
  triesky.aktualizuj(dt);
  g.sledujSlnkom(stred);
  const zem = vyskaTerenu(stred.x, stred.z);
  aktualizujZvuk(cas, { silaVetra: vietor.sila, rychlost: vKanoe ? kanoe.rychlost() : 0, pobrezie: THREE.MathUtils.clamp(1 - Math.abs(zem + 1) / 5, 0, 1), podVodou });
  // strach: zvuky a efekty obrazu (zona sa neskor napoji na hororovaZona(x, z) z ostrova)
  const svetlo = (horiVRuke() ? 0.4 : 0) + (najblizsiOhen(stred.x, stred.z) ? 0.3 : 0);
  const ob = aktualizujStrach(dt, { hracPoz: stred, kamera, hrac, noc: uNoc.value, zona: hororovaZona(stred.x, stred.z), jaskyna: stavZony.jaskyna, svetlo });
  g.nastavStrachObrazu(ob.strach, ob.pulz);
  bod('pena+zvuk+strach');
  aktualizujHmlu(stred.x, stred.z, { naLodi: vKanoe || naPalube, suchy: zivy && !vKanoe && !naPalube && !hrac.plava });
  hud(dt, stred);
  bod('hmla+hud');
}

const hodiny = new THREE.Clock();
const stredPauzy = new THREE.Vector3();
function snimok() {
  requestAnimationFrame(snimok);
  const dt = Math.min(hodiny.getDelta(), 0.05);
  if (window.krokovy && !jePauza()) return;            // ?krok: cas bezi len pocas tahu (krokovy.js)
  if (foto.bezi || tahakOtvoreny()) return koniecSnimku();   // hra.foto kresli sam; tahak klaves (F1): hra stoji, ostava posledny obraz
  if (jePauza()) {                                    // pauza: hra stoji, len sa pomaly otaca kamera
    const s = vKanoe ? kanoe.model.position : hrac.poz;
    stredPauzy.set(s.x, s.y + 1.3, s.z);
    $('nacitanie').textContent = aktualizujSvet(s.x, s.z) ? '' : 'Načítavam ostrovy…';
    otacajKameru(dt, kamera, stredPauzy, uzlyPri(s.x, s.z));
  } else {
    vratKameru(kamera);
    pocitaj('hrane', dt);
    aktualizuj(dt);
  }
  g.vykresli();
  koniecSnimku();
}
aktualizuj(1 / 60);                                   // prvy krok vzdy (kamera, pocasie, HUD), aj keby uz bola pauza
snimok();

// ---------- ladenie z konzoly: hra.sim(sekundy, ['KeyW'], ['Mys0']) odohra cas bez cakania na snimky ----------
// F2 -> Piráti: teleporty a skratky
function devPirati(co) {
  const miesta = { veza: ['strazna_veza', -8, 20], jaskyna: ['paseracka_jaskyna', 0, 40], brana: ['cierny_zub', 0, 0], vazenie: ['cierny_zub', 0, 0], molo: ['cierny_zub', 0, 0] };
  if (miesta[co]) {
    if (vKanoe || naPalube) zlez();
    const L = PEVNOST.lod, b = { brana: PEVNOST.hliadky.find(h => h.meno === 'brana_dole').body[0], vazenie: PEVNOST.klietky[0].dvere, molo: L.mostik }[co];
    if (b) { hrac.poz.set(b.x, b.y + 0.1, b.z); hrac.rych.set(0, 0, 0); hrac.vy = 0; }
    else window.hra.naOstrov(...miesta[co]);
    return;
  }
  const k = konzolaPiratov();
  k[co]?.();
  oznam('Piráti: ' + co);
}
window.hra = {
  pirati: () => konzolaPiratov(), osadaVeci: stavOsadaVeci, prace: () => konzolaPrace(),
  infiltracia: () => konzolaInf({ teleport: (x, z) => teleportDev(x, z), hodina: h => { cas += sekundDoHodiny(cas, h); }, cas: () => cas }),
  pribeh: () => konzolaPribehu({ teleport: (x, z) => teleportDev(x, z), nociDoSplnu, nastavSplnO, cas: () => cas }),
  prudy: () => konzolaPrudov((x, z) => teleportDev(x, z), () => ({ aktivna: kanoe, naLodi: vKanoe || naPalube })),
  g, hrac, kamera, objavene, oznam, get kanoe() { return kanoe; }, lode, kam, scena, zobrate, sloty, stavPreziti,
  hodina: hodinaHry, bledi: () => stavBledych(), rezia: stavRezie, hluk, bledyZoz: zoznamBledych, bledyAI: v => (bledyNast.ai = v ?? !bledyNast.ai), bledySem: () => bledySem(hrac)?.id, vykuk: () => vykukniSem(hrac)?.id ?? 'nie je strom',
  plavba: id => id ? spustiPlavbu(id, kanoe) : stavPlavby(), zaver: priSplneni,
  pevnost: () => PEVNOST, kraken: stavKraken, polozene: zoznamPolozenych, strely: stavStrely, vystrel: vystrelProjektil, harpuna: stavHarpuny,
  nepriatelia: zoznamNepriatelov, spawn: druh => spawnPriHracovi(druh, hrac.poz),
  ludia: klip => skuskaLudi(scena, hrac.poz, vyskaTerenu, kam.yaw, klip),
  get vKanoe() { return vKanoe; },
  // cas dna: hra.cas() = stav kriviek; ('pretoc', n) = cas bezi n-krat rychlejsie (1 = normalne); ('hodina', h) = skok na hodinu
  cas(co, h) {
    if (co === 'pretoc') { casKoef = h ?? 1; return 'casozber ×' + casKoef; }
    if (co === 'hodina') { cas += sekundDoHodiny(cas, h); snapExpozicia(); return hodinaZCasu(cas).hodina.toFixed(2); }
    return stavDna(cas);
  },
  // pocasie: hra.pocasie() stav; ('front', {smer, vzdialenost, sila, rychlost}) burkovy front; ('burka') burka vsade; ('jasno'|'oblacno'|'dazd'); ('zrus'); (cislo 0-3)
  pocasie(co, o) {
    const l = vKanoe || naPalube ? kanoe.poz : { x: hrac.poz.x, y: hrac.poz.z };
    if (co === 'front') spustiFront({ x: l.x, z: l.y, ...o });
    else if (co === 'burka') nastavPocasie(3);
    else if (co === 'zrus') { zrusFront(); nastavPocasie(0); }
    else if (['jasno', 'oblacno', 'dazd'].includes(co)) nastavPocasie(['jasno', 'oblacno', 'dazd'].indexOf(co));
    else if (typeof co === 'number') nastavPocasie(co);
    return { ...stavBurky(), burkaTu: +silaBurky(l.x, l.y).toFixed(2), zona: +zonaBurky(l.x, l.y).toFixed(2), vietor: { ...vietor }, vlny: +uVlnySila.value.toFixed(2) };
  },
  // vietor: hra.vietor() stav + plachta lode; hra.vietor({ smer, sila }) vynuti (smer = kam fuka, PI/2 = pasat z vychodu); hra.vietor(null) obnovi
  vietor(o) {
    if (o !== undefined) nastavVietor(o);
    const k = kanoe;
    return { smer: +vietor.smer.toFixed(2), odkial: Math.round((uhol(vietor.smer) + 180) % 360), kam: Math.round(uhol(vietor.smer)),   // kompas: 0 = S, 90 = V; pasat ma byt odkial ~ 90 sila: +vietor.sila.toFixed(2), naraz: +vietor.naraz.toFixed(2),
      lod: { druh: k.druh, plachtaM: +k.plachtaM.toFixed(2), ideal: +k.plachtaIdeal.toFixed(2), ucinnost: +k.ucinnost.toFixed(2), tah: +k.plachtaTah.toFixed(2), vyvetrava: +k.vyvetrava.toFixed(2),
        roll: +k.roll.toFixed(3), naklonCiel: +k.naklonCiel.toFixed(3), voda: +k.voda.toFixed(3), rychlost: +k.rychlost().toFixed(2), smer: +k.smer.toFixed(2) } };
  },
  sim(sekundy, drz = [], stlac1 = []) {
    drz.forEach(k => klavesy.add(k));
    stlac1.forEach(stlac);
    for (let i = 0; i < sekundy * 60; i++) { aktualizuj(1 / 60); koniecSnimku(); }
    drz.forEach(k => klavesy.delete(k));
    g.vykresli();
  },
  posunCas(s) { cas += s; },
  // piratska lod: hra.lod() = burka v pasme 4 + lod + terce; hra.lod({ burka: false, terce: 0, teleport: false });
  // hra.stavLode(); hra.salva(1 pravy | -1 lavy) podla kamery; hra.terce(n)
  lod: skusPiratsku, stavLode, terce: spawnTerce,
  salva(strana) { const m = mierenie(kanoe, kam.yaw, kam.pitch); return vypalSalvu(kanoe, strana ?? m.strana, m.dir); },
  kovanie: ladenieKovania, zbrojnica: stavZbrojnice, dielna: stavDielne, ulohy: stavUloh, hlasUlohy, majaky, fazaMesiaca, tmaNoci, horiaceFakle,
  // ladenie strachu: hra.strach(0.8), hra.zona(1), hra.hororZvuk('sepot') (zvuk az po kliknuti do hry)
  strach(x) { if (x !== undefined) nastavStrach(x); return strachStav(); },
  pridajStrach, zona: nastavZonu, strachStav,
  hororZvuk: (druh, pozicia, sila) => (pozicia || sila !== undefined ? hororZvuk(druh, pozicia, sila) : skusZvuk(druh)),
  // teleport na rucne navrhnuty ostrov (id zo src/ostrovy/index.js), na suche miesto pri brehu; dx,dz = presny lokalny bod
  naOstrov(id, dx, dz) {
    const o = MENOVANE_OSTROVY.find(o => o.id === id);
    if (!o) return 'nezname id: ' + MENOVANE_OSTROVY.map(o => o.id).join(', ');
    if (dx === undefined && o.teleport) [dx, dz] = o.teleport;
    let x = o.x + (dx ?? 0), z = o.z + (dz ?? 0);
    if (dx === undefined) for (let d = o.R * 1.5; d > 0; d -= 1) { x = o.x + d * 0.7; z = o.z + d * 0.7; if (vyskaTerenu(x, z) > 1) break; }
    if (vKanoe || naPalube) vystup([x, z]);
    hrac.poz.set(x, vyskaTerenu(x, z) + 1, z);
    return o.meno;
  },
  // vykon: hra.vykon() prehlad, ('meraj', n), ('porovnaj'), ('vyp'|'zap', cast), ('kvalita', meno) – pozri src/vykon.js
  vykon: konzolaVykonu({ g, kvalita: menu.kvalita, aktualizuj: () => { aktualizuj(1 / 60); koniecSnimku(); } }),
  // zabery na disk (foto/<sada>/): hra.foto() zoznam, await hra.foto('osada') – pozri src/foto.js
  foto: vytvorFoto({ g, ocean, hrac, lod: () => kanoe, cas: () => cas, nastavCas: v => { cas = v; } }),
  otoc(yaw, pitch) { kam.yaw = yaw; if (pitch !== undefined) kam.pitch = pitch; mys.posledny = performance.now(); },
};
