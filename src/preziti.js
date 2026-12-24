// Preziti: hlad, smad, zdravie. Cisto logika + HUD (ziadny import z ineho modulu hry).
// hlad/smad: 100 = sity/napity, 0 = prazdne. zdravie: 100 = plne.

export const stav = { hlad: 90, smad: 90, zdravie: 100, mrtvy: false, mokrota: 0 };   // mokrota 0 = sucho, 100 = premoknuty
// docasne ucinky jedal: { veslo|dych|regen|odvaha: zostavajuce sekundy } (zoznam v obsah/jedlo.js)
export const efekty = {};   // + 'jed' = otrava z zabky (src/stavy.js)
import { STAVY } from './stavy.js';
export const maEfekt = k => efekty[k] > 0;

// callbacky, ktore nastavi main.js
export const udalosti = { priSmrti: null, priVarovani: null, priZobudeni: null };

const HLAD_ZA_S = 100 / (25 * 60);   // prazdny za ~25 min
const SMAD_ZA_S = 100 / (15 * 60);   // prazdny za ~15 min
const UBYTOK_ZDRAVIA = 0.5;          // za sekundu pri hlade/smade 0 (kazde zvlast)
const REGEN_JEDLA = 1.2;             // ucinok 'regen': za sekundu navyse (aj ked si hladny)
const OBNOVA_ZDRAVIA = 0.6;          // za sekundu pri hlade aj smade > 60
const TEPLO_OHNA = 0.5;              // za sekundu navyse pri horiacom ohni (ak nie si hladny/smadny)

// ---- premoknutie a oddych (ladenie cisel) ----
const MOK_DAZD = 1.0;                // mokrota (0-100) za sekundu pri dazdi sily 1 (bezny dazd ma ~0.65)
const MOK_BURKA = 1.6;               // nasobok pri burke
const MOK_PLAVANIE = 40;             // za sekundu pri plavani/potapani (hned mokry)
const SCHNE_SLNKO = 0.35;            // za sekundu na slnku (krat poc.svetlo, ked neprsi)
const SCHNE_OHEN = 4;                // za sekundu pri horiacom ohni
const SCHNE_STRECHA = 2;             // za sekundu pod strechou
const SCHNE_PRAMEN = 30;             // v teplom prameni: teply kupel mokrotu rychlo „vyzenie“ (vylezies zohriaty a suchy)
const KUPEL_HOJI = 1.2;              // zdravie za sekundu navyse v teplom prameni (ak nie si uplne hladny/smadny)
const MOKRY_PRAH = 50;               // nad tymto je hrac mokry: rychlejsi hlad/smad, v noci strata zdravia
const MOKRY_NASOBOK = 1.3;           // hlad/smad ×1.3 ked je mokry
const MOKRY_NOC_UBYTOK = 0.1;        // zdravie za sekundu (mokry v noci bez ohna a strechy) = ~1 HP / 10 s
const MOKRY_NOC_MIN_ZDRAVIE = 10;    // nizsie to uz nezraňuje (nezabije)
const ODDYCH_TRVANIE = 300;          // sekund realneho casu bonusu „Oddychnuty“ (~5 min = 5 hernych hodin)
const ODDYCH_ZA_KOMFORT = 0.1;       // o kolko pomalsi hlad/smad za bod komfortu
const ODDYCH_MAX = 0.4;              // maximalne spomalenie (−40 %)

export const oddych = { zostava: 0, komfort: 0 };   // bonus po prebudeni v hamake
export function nastavOddych(komfort) {
  if (komfort < 1) return false;
  oddych.zostava = ODDYCH_TRVANIE; oddych.komfort = komfort;
  return true;
}
export const oddychNasobok = () => (oddych.zostava > 0 ? 1 - Math.min(ODDYCH_MAX, ODDYCH_ZA_KOMFORT * oddych.komfort) : 1);
/** dev/spanok: nastav mokrotu */
export function nastavMokrotu(v) { stav.mokrota = clamp(v); }

let blesk = 0;            // cervene zablesnutie po zraneni (0..1)
let casLiecby = 0;
let casVarovania = 0;     // rate-limit varovani
let posHlad = 100, posSmad = 100; // na detekciu prechodu pod prah

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

function varuj(text) {
  if (casVarovania > 0) return;
  casVarovania = 30; // sekund medzi varovaniami
  if (udalosti.priVarovani) udalosti.priVarovani(text);
}

// dt v sekundach; akcie: { beh, plava, vKanoe, padluje, teplo (nasobok smadu, 1 = normal, ~1.5 na slnku), priOhni (pri horiacom taboraku) }
export function aktualizujPreziti(dt, { beh = false, plava = false, vKanoe = false, padluje = false, teplo = 1, priOhni = false, dazd = 0, burka = 0, slnko = 0, podStrechou = false, noc = false, vPrameni = false } = {}) {
  if (stav.mrtvy) return;
  if (cheat.nesmrtelny) { stav.hlad = stav.smad = stav.zdravie = 100; stav.mokrota = 0; return; }
  dt = Math.min(dt, 0.25);
  // premoknutie: dazd (mimo strechy) a plavanie mocia, slnko/ohen/strecha susia
  if (vPrameni) stav.mokrota = clamp(stav.mokrota - SCHNE_PRAMEN * dt);
  else if (plava) stav.mokrota = clamp(stav.mokrota + MOK_PLAVANIE * dt);
  else if (dazd > 0.05 && !podStrechou) stav.mokrota = clamp(stav.mokrota + MOK_DAZD * dazd * (burka > 0.3 ? MOK_BURKA : 1) * dt);
  else {
    let s = SCHNE_SLNKO * slnko * (dazd > 0.05 ? 0 : 1);
    if (podStrechou) s += SCHNE_STRECHA;
    if (priOhni) s += SCHNE_OHEN;
    stav.mokrota = clamp(stav.mokrota - s * dt);
  }
  const mokry = stav.mokrota > MOKRY_PRAH;
  if (oddych.zostava > 0) oddych.zostava = Math.max(0, oddych.zostava - dt);
  const spotreba = (mokry ? MOKRY_NASOBOK : 1) * oddychNasobok();
  let akt = 1;
  if (plava) akt = 1.8; else if (padluje) akt = 1.5; else if (beh) akt = 1.6; else if (vKanoe) akt = 1.1;
  stav.hlad = clamp(stav.hlad - HLAD_ZA_S * akt * spotreba * dt);
  stav.smad = clamp(stav.smad - SMAD_ZA_S * akt * spotreba * Math.max(0.5, teplo) * dt);
  const chlad = mokry && noc && !priOhni && !podStrechou && !vPrameni;   // mokry v noci bez ohna a strechy: zdravie neregeneruje a pomaly klesa
  if (chlad && stav.zdravie > MOKRY_NOC_MIN_ZDRAVIE) zranTichy(MOKRY_NOC_UBYTOK * dt, 'chlad');

  if (stav.hlad <= 0) zranTichy(UBYTOK_ZDRAVIA * dt, 'hlad');
  if (stav.smad <= 0) zranTichy(UBYTOK_ZDRAVIA * dt, 'smad');
  if (!stav.mrtvy && !chlad && stav.hlad > 60 && stav.smad > 60 && stav.zdravie < 100) {
    stav.zdravie = clamp(stav.zdravie + OBNOVA_ZDRAVIA * dt);
  }
  if (!stav.mrtvy && maEfekt('regen')) stav.zdravie = clamp(stav.zdravie + REGEN_JEDLA * dt);
  if (!stav.mrtvy && vPrameni && stav.hlad > 0 && stav.smad > 0) stav.zdravie = clamp(stav.zdravie + KUPEL_HOJI * dt);
  if (!stav.mrtvy && efekty.jed > 0 && stav.zdravie > STAVY.jed.hrac.minZdravie) zranTichy(STAVY.jed.hrac.dmg * dt, 'jed');   // mierna otrava, sama nezabije
  for (const k in efekty) if ((efekty[k] -= dt) <= 0) delete efekty[k];
  // teplo ohna: pomale hojenie, ak nie si hladny ani smadny
  if (!stav.mrtvy && priOhni && stav.hlad > 25 && stav.smad > 25 && stav.zdravie < 100) {
    stav.zdravie = clamp(stav.zdravie + TEPLO_OHNA * dt);
  }

  // ranený a nehoji sa: povedz preco (raz za 90 s)
  casLiecby = Math.max(0, casLiecby - dt);
  if (stav.zdravie < 45 && !casLiecby && !stav.mrtvy && (stav.hlad <= 60 || stav.smad <= 60)) { casLiecby = 90; udalosti.priVarovani?.('Zdravie sa hojí, až keď si najedený a napitý (oba pásiky nad 60 %) – jedz a pi (F)'); }
  casVarovania = Math.max(0, casVarovania - dt);
  blesk = Math.max(0, blesk - dt * 1.5);
  if (posHlad > 20 && stav.hlad <= 20) varuj('Si hladný');
  if (posSmad > 20 && stav.smad <= 20) varuj('Máš smäd');
  if (stav.hlad <= 20 || stav.smad <= 20) { // opakovane pripomenutie
    if (stav.smad <= stav.hlad) varuj('Máš smäd'); else varuj('Si hladný');
  }
  posHlad = stav.hlad; posSmad = stav.smad;
}

// tiche poskodenie (bez blesku) pre hlad/smad
const UBUDA = { hlad: 'Zdravie ti klesá od hladu – najedz sa', smad: 'Zdravie ti klesá od smädu – napi sa (kokos)', chlad: 'Si premočený a je ti zima – zdravie klesá. Choď k ohňu alebo pod strechu', jed: 'Zdravie ti klesá od jedu' };
let ubudaDo = 0;          // aby hrac vedel, preco mu ubuda (raz za 25 s hry)
function zranTichy(n, pricina) {
  if (cheat.nesmrtelny) return;
  if (UBUDA[pricina] && (ubudaDo -= n) <= 0) { ubudaDo = n * 60 * 25; udalosti.priVarovani?.(UBUDA[pricina]); }
  stav.zdravie = clamp(stav.zdravie - n); stav.zranil = PRICINY[pricina] || pricina;
  if (stav.zdravie <= 0) umri(pricina);
}

const PRICINY = { hlad: 'od hladu', smad: 'od smädu', chlad: 'od zimy', lava: 'v láve', jed: 'od jedu', nepriatel: 'v boji', bledy: 'v tme' };   // aby hrac vedel, preco
function umri(pricina, kto = '') {
  if (stav.mrtvy) return;
  stav.zdravie = 0;
  stav.mrtvy = true; stav.vBoji = pricina === 'nepriatel';
  const t = document.getElementById('smrt-text'); if (t) t.textContent = `Zatmelo sa ti pred očami ${PRICINY[pricina] ?? 'od zranení'}${kto ? ` (${kto})` : ''}…`;
  if (udalosti.priSmrti) udalosti.priSmrti(pricina);
}

// poskodenie od okolia (zralok, pad...). pricina: text/kod
// vystroj (src/vystroj.js): prilba = -25 % poskodenia, plast = lava nepali, cizmy = +25 % v mociari (mociar nastavuje vystroj.js), amulet = dych (hrac.js)
export const vystroj = { obrana: 0, odolnostLavy: 0, plast: false, cizmy: false, amulet: false, mociar: false };   // obrana 0-1 = sucet kusov brnenia (src/vystroj.js)
export const cheat = { nesmrtelny: false };   // dev panel: ziadne poskodenie, hlad ani smad
export function zran(n, pricina = 'zranenie', kto = '') {   // kto = meno utocnika (do textu)
  if (stav.mrtvy || n <= 0 || cheat.nesmrtelny) return;
  if (vystroj.plast && pricina === 'lava') return;    // ohnivzdorny plast
  n *= 1 - vystroj.obrana;                              // nasadene brnenie
  if (pricina === 'lava') n *= 1 - vystroj.odolnostLavy;   // cela zelezna sada
  stav.zdravie = clamp(stav.zdravie - n);
  blesk = Math.min(1, blesk + 0.4 + n / 40);
  stav.zranil = kto || PRICINY[pricina] || pricina;
  if (stav.zdravie <= 0) umri(pricina, kto);
}

// zjedenie/vypitie predmetu; vrati true ak sa zjedol (main potom odober 1)
export function zjedz(def) {
  if (stav.mrtvy || !def || !def.jedlo) return false;
  const j = def.jedlo;
  const surove = ((def.id === 'krab' || def.id === 'ryba') && !def.vareny) || !!def.rizikove;   // rizikove = spalene
  const ef = surove ? 0.7 : 1;
  const hladnyCo = (j.sytost || 0) > 0 && stav.hlad < 100;
  const smadnyCo = (j.voda || 0) > 0 && stav.smad < 100;
  const lieci = (j.zdravie || 0) > 0 && stav.zdravie < 100;
  if (!hladnyCo && !smadnyCo && !lieci && !j.efekt) return false; // nic by to nezmenilo
  stav.hlad = clamp(stav.hlad + (j.sytost || 0) * ef);
  stav.smad = clamp(stav.smad + (j.voda || 0) * ef);
  if (j.zdravie) stav.zdravie = clamp(stav.zdravie + j.zdravie);
  if (j.efekt) efekty[j.efekt] = Math.max(efekty[j.efekt] || 0, j.trvanie);
  if (surove && Math.random() < 0.2) {
    zran(6, 'surove jedlo');
    if (udalosti.priVarovani) udalosti.priVarovani(def.id === 'spalene' ? 'Spálené jedlo ti nerobí dobre' : 'Surové jedlo ti nerobí dobre');
  }
  return true;
}

// nasobok rychlosti pohybu (hrac)
export function rychlostNasobok() {
  const cizmy = (vystroj.cizmy && vystroj.mociar ? 1.25 : 1) * (efekty.jed > 0 ? STAVY.jed.hrac.spomalenie : 1);   // kozene cizmy v mociari
  if (stav.hlad <= 0 || stav.smad <= 0) return 0.75 * cizmy;
  if (stav.hlad < 15 || stav.smad < 15) return 0.9 * cizmy;
  return cizmy;
}

// 0..1 sila rozmazania obrazu (nizke zdravie / vycerpanie)
export function rozmazanie() {
  const z = stav.zdravie < 30 ? (30 - stav.zdravie) / 30 : 0;
  const v = Math.min(stav.hlad, stav.smad) <= 0 ? 0.4 : 0;
  return clamp(Math.max(z * 0.8, v), 0, 1);
}

// po smrti: bezpecne hodnoty (inventar sa nemeni)
export function oziv() {
  const m = stav.vBoji ? 65 : 35;                      // prehrany boj: pasiky nad 60, aby sa zdravie hned hojilo a dalo sa skusit znova
  stav.hlad = Math.max(stav.hlad, m); stav.smad = Math.max(stav.smad, m); stav.zdravie = 60; stav.mrtvy = false;   // omdletie nesmie byt lacnejsie nez sa najest a napit
  for (const k in efekty) delete efekty[k];
  blesk = 0; casVarovania = 5; posHlad = 50; posSmad = 50;
  stav.mokrota = 0; oddych.zostava = 0;
}

export function ulozPreziti() {
  return { hlad: stav.hlad, smad: stav.smad, zdravie: stav.zdravie, efekty: { ...efekty }, mokrota: stav.mokrota, oddych: { ...oddych } };
}

export function nacitajPreziti(o) {
  if (!o || typeof o !== 'object') return;
  const c = (v, d) => (typeof v === 'number' && isFinite(v) ? clamp(v) : d);
  stav.hlad = c(o.hlad, stav.hlad);
  stav.smad = c(o.smad, stav.smad);
  stav.zdravie = c(o.zdravie, stav.zdravie);
  if (stav.zdravie <= 0) stav.zdravie = 30;
  stav.mrtvy = false;
  stav.mokrota = c(o.mokrota, 0);
  oddych.zostava = o.oddych && o.oddych.zostava > 0 ? +o.oddych.zostava : 0;
  oddych.komfort = o.oddych && o.oddych.komfort > 0 ? +o.oddych.komfort : 0;
  for (const k in efekty) delete efekty[k];
  for (const k in o.efekty || {}) if (o.efekty[k] > 0) efekty[k] = +o.efekty[k];
  posHlad = stav.hlad; posSmad = stav.smad;
}

// ---- HUD ----
let el = null;
function najdiElementy() {
  el = {
    z: document.querySelector('#bar-zdravie > div'),
    h: document.querySelector('#bar-hlad > div'),
    s: document.querySelector('#bar-smad > div'),
    zr: document.getElementById('zranenie'),
    smrt: document.getElementById('smrt'),
    znova: document.getElementById('smrt-znova'),
  };
  if (el.znova) el.znova.addEventListener('click', (e) => {
    e.stopPropagation();
    if (udalosti.priZobudeni) udalosti.priZobudeni();
  });
}

export function vykresliPreziti() {
  if (!el) najdiElementy();
  if (el.z) el.z.style.width = stav.zdravie.toFixed(1) + '%';
  if (el.h) el.h.style.width = stav.hlad.toFixed(1) + '%';
  if (el.s) el.s.style.width = stav.smad.toFixed(1) + '%';
  if (el.h) el.h.parentElement.classList.toggle('nizke', stav.hlad < 20);
  if (el.s) el.s.parentElement.classList.toggle('nizke', stav.smad < 20);
  if (el.z) el.z.parentElement.classList.toggle('nizke', stav.zdravie < 30);
  if (el.zr) {
    const nizke = stav.zdravie < 30 ? (30 - stav.zdravie) / 30 * 0.6 : 0;
    el.zr.style.opacity = Math.min(1, Math.max(blesk, nizke)).toFixed(2);
  }
  if (el.smrt) el.smrt.style.display = stav.mrtvy ? 'flex' : 'none';
}

// maly self-check
(() => {
  const ulozene = ulozPreziti();
  const mrtvyPred = stav.mrtvy, sm = udalosti.priSmrti;
  let spustene = 0; udalosti.priSmrti = () => { spustene++; };
  stav.zdravie = 10; stav.mrtvy = false;
  zran(20, 'test');
  console.assert(stav.mrtvy && spustene === 1, 'preziti: smrt sa nespustila');
  oziv();
  console.assert(!stav.mrtvy && stav.zdravie > 0, 'preziti: oziv zlyhalo');
  stav.hlad = 50; stav.smad = 50;
  console.assert(zjedz({ id: 'x', jedlo: { sytost: 10, voda: 10 } }) && stav.hlad === 60, 'preziti: zjedz zlyhalo');
  udalosti.priSmrti = sm; stav.mrtvy = mrtvyPred;
  stav.hlad = ulozene.hlad; stav.smad = ulozene.smad; stav.zdravie = ulozene.zdravie;
  blesk = 0; casVarovania = 0;
})();
