// Piráti v pevnosti Čierny zub: rozpis posádky (deň/noc), zmysly a poplach, boj, kapitán, krádež lode.
// Čísla: obsah/pirati.js, zrak a chôdza: pirati_zmysly.js, delá a člny: pirati_more.js, námorníci a bublinky: npc.js.
// Stavy piráta: pokoj (žije: chodí po miestach činností) -> podozrenie (ide pozrieť) -> boj -> hlada; signal (hliadka na veži), delo,
// uspaty, mrtvy, vzdal (ruky hore, zbraň pustená), utek (beží k móle) -> utiekol (skrytý, po čase sa vráti).
// Taktika v boji: 2-3 útočia nablízko (rola 'utok'), ostatní krúžia ('kruh'), strelci držia odstup a kryjú sa ('strelec').
import * as THREE from 'three';
import { vytvorCloveka, nacitajLudi } from './ludia.js';
import { PEVNOST, svetloV, vidno } from './pevnost.js';
import { uzlyPri, polozPredmet } from './svet.js';
import { stlacene, spotrebuj, drziE } from './vstup.js';
import { zran, stav as zivot } from './preziti.js';
import { pridaj, vykresli, pocet, odober } from './inventar.js';
import { PREDMETY } from './obsah/predmety.js';
import { STAVY, vytvorZzz, animujZzz } from './stavy.js';
import { vytvorCastice } from './castice.js';
import { zvuky } from './zvuk.js';
import { cislo, cieleNavyse } from './boj.js';
import { tmaNoci } from './pocasie.js';
import { horiVRuke } from './fakla.js';
import { maxTrup } from './kanoe.js';
import { majaky } from './majak.js';
import { ZMYSLY, POPLACH, PIRAT, KAPITAN, DELA, POSADKA, KAPITAN_DOM, MIN_POSADKA, GULE_V_LODI, VETY, TAKTIKA, STRACH, ZIVOT, SCENA, FAZY, TELA, STOPY } from './obsah/pirati.js';
import { volneMiesto, uvolniMiesta, miesta, postele, prideLozko, uvolniLozka, jedalen } from './pirati_miesta.js';
import { svet, stredZony, zrak, krokPo, chodK, otoc, diagnostikaSiete, navrhniSpoje, zahrejSiet } from './pirati_zmysly.js';
import { initTela, aktualizujTela, zmenTelo, poloz as polozTelo, umiestni as umiestniTelo, plavajuce, nesenePirat, stavTiel } from './pirati_tela.js';
import { initStopy, aktualizujStopy, najdiStopu, nasledujStopu, zoznamStop, vymazStopy, pridajTrasu } from './stopy.js';
import { initDvereAI, aktualizujDvereAI, zbadajDvere, dvereStav, zavriNpc } from './pirati_dvere.js';
import { nastavKlucCely } from './osada_dvere.js';
import { initNpc, aktualizujNpc, povedz, vyber, namornici, volni, oslobod, naPalubuLode, ulozNpc, nacitajNpc, stavNpc, jeNpcMenu, zavriNpcMenu, cieleNamornici, zranNamornika, pripraveni } from './npc.js';
import { initInf, aktualizujInf, infVidi, tichoKroky, infUtok, odhal as odhalInf, ulozInf, nacitajInf } from './infiltracia.js';
import { initPrace, aktualizujPrace, praceUloha, tlmHluku, tlmZrak, ulozPrace, nacitajPrace, konzolaPrace, jeDialogPrace, zavriDialogPrace } from './osada_prace.js';   // D: život v osade
import { nocTicho, initSab, aktualizujSab, sabHluk, sabZrak, sabVstavanie, sabZlyha, sabCvak, sabSkryty, ulozSab, nacitajSab } from './osada_sabotaz.js';   // E: sabotáže a noc obety
import { initMore, aktualizujMorePiratov, dela, deloAktivne, deloDosiahne, obnovDela, clny, ulozDela, nacitajDela, rozbehniClny } from './pirati_more.js';

import { initHladanost, aktualizujHladanost, kradezLode, ulozHladanost, nacitajHladanost } from './hladanost.js';   // F: hľadanosť a útek

export { jeNpcMenu, zavriNpcMenu, jeDialogPrace, zavriDialogPrace };

const rnd = (a, b) => a + Math.random() * (b - a);
let S = null;                    // { scena, kamera, kam, hrac, lode, novaLod, nastupNaLod, oznam, zamkni }
let dym = null, cas = 0, noc = false, pripravene = false;
const siet = { hotova: false };          // zahrievanie navigacnej siete osady

// ---------- spoločný stav ----------
const G = {
  poplachT: 0,                   // s od posledného videnia hráča počas poplachu
  kluc: false, lodUkradnuta: false, kapitanPreč: false, utiekolDoHmly: false,
  utocnici: 0, ochrana: 0,       // koľko práve sekajú; krátka ochrana hráča po zásahu
  krikT: 0,                      // pauza medzi výkrikmi o pomoc (volá jeden, nie všetci)
  moraleT: 1, rozpyl: false,     // strach: padol kapitán / polovica posádky -> rozpŕchnu sa
  odplavba: 0, vypI: 0,          // sekundy pomalej odplavby ukradnutej lode
};
const SC = { zacata: false, hotova: false, lana: [false, false], kotva: false, p: [0, 0, 0], vlnaT: -1, vlny: [false, false, false], markery: null, pasik: null, hlukT: 0 };
const ludia = [];                // všetci piráti (objekt žije aj bez 3D modelu)

// ---------- pirát ----------
function novyPirat(id, rozpis, extra = {}) {
  const p = {
    id, rozpis, zona: rozpis.zona, kap: false, posila: false, c: null, poz: { x: 0, y: 0, z: 0 }, hd: 0, nav: null,
    def: { vyska: 1.75, polomer: 0.35, meno: 'Pirát' }, sc: 1, maxHp: PIRAT.hp, hp: PIRAT.hp, stav: 'pokoj',
    meter: 0, videl: null, vidi: false, t: 0, bojT: 0, krical: false, uspaty: 0, jed: 0, jedT: 0, mrtvyCas: 0, cd: 0, nabija: 0,
    akcia: null, hovor: rnd(8, 40), bod: 0, pauza: 0, delo: -1, senseT: rnd(0, 0.15), animT: 0, blik: 0, znacka: null, zzz: null,
    seed: 1000 + id * 97, cielN: null, cielT: 0, rola: 'kruh', bok: 0, kruhA: 0, smerK: 1, odvaha: 0.3 + ((id * 37) % 100) / 100 * 0.7, zv: null, krytT: 0, kryt: null, odpoved: null, ...extra,
    lozko: null, dverePodozr: null, doorT: 0,
    telo: null, skryte: null, nesene: false, polozene: false, chybaT: 0, chybaHlasena: false, stopa: null, stopaId: 0,
    get x() { return this.poz.x; }, get z() { return this.poz.z; },
    get g() { return this.c?.g; }, get mrtvy() { return this.stav === 'mrtvy' || this.stav === 'preč' || this.stav === 'utiekol'; },
  };
  const moje = new Set(rozpis.kluce || []);          // 'kapitan' = obyčajný pirátsky kľúč (domy, sklad, kasárne); brána citadely sa otvára len pri poplachu
  p.kluce = { has: z => p.kap || z === 'kapitan' || moje.has(z) || (z === 'brana' && (PEVNOST.poplach || p.lozko?.b === 'kasaren')) };
  return p;
}
// fáza dňa: noc | rano | obed | vecer | den (z hodiny hry); piráti s domovom (`dom`) jedia, večer sedia v krčme a v noci spia doma
let faza = 'den';
const SPI = { co: 'spi' };
const JEDLO = { co: 'zivot', jedlo: true, typy: ['kuchyna', 'ohen', 'krcma'] };
const VECER = { co: 'zivot', typy: ['krcma', 'kocky', 'ohen'] };
function fazaDna(hodina) {
  if (hodina >= FAZY.noc[0] || hodina < FAZY.noc[1]) return 'noc';
  for (const f of ['rano', 'obed', 'vecer']) if (hodina >= FAZY[f][0] && hodina < FAZY[f][1]) return f;
  return 'den';
}
function uloha(p) {
  const prace = praceUloha(p); if (prace) return prace;   // D: večer v krčme
  const r = p.rozpis;
  if (!r.dom) return (noc && r.noc) || r.den;                // veža, jaskyňa, posily
  if (faza === 'noc') return r.noc ?? SPI;
  if (r.den.co !== 'zivot') return r.den;                    // stráž a hliadka držia post
  if (faza === 'rano' || faza === 'obed') return JEDLO;
  if (faza === 'vecer') return VECER;
  return r.den;
}

// miesto podľa rozpisu: kam patrí v pokoji (bod + natočenie)
function domov(p) {
  const u = uloha(p);
  if (u.co === 'hliadka') {
    const tr = PEVNOST.hliadky.find(h => h.meno === u.meno).body;
    return { ...tr[(p.bod + u.od) % tr.length], hd: null };
  }
  if (u.co === 'straz') { const s = PEVNOST.straze[u.i]; return { x: s.x, y: s.y, z: s.z, hd: s.smer + Math.PI }; }
  if (u.co === 'delo') { const d = PEVNOST.dela[u.i], o = d.obsluha; return { x: o.x, y: o.y, z: o.z, hd: d.smer + Math.PI }; }
  if (u.co === 'zivot') {
    p.zv ??= { m: null, t: -1, nesie: false, faza: 0 };
    const m = p.zv.m ??= vyberMiesto(p, u, p.zv);
    if (m) { m.obsad = p; return { x: m.x, y: m.y, z: m.z, hd: m.smer }; }
    return { x: p.poz.x, y: p.poz.y, z: p.poz.z, hd: p.hd };
  }
  if (u.co === 'spi') {
    const b = p.lozko ?? postele().pirati[0];
    return { x: b.x, y: b.y, z: b.z, hd: b.smer };
  }
  if (u.x !== undefined) return { x: u.x, y: u.y, z: u.z, hd: u.hd ?? 0 };
  return { x: p.poz.x, y: p.poz.y, z: p.poz.z, hd: p.hd };
}

function postavNaMiesto(p) {
  p.bod = 0;
  if (p.zv?.m) p.zv.m.obsad = null;
  p.zv = null;
  const d = domov(p);
  p.poz.x = d.x; p.poz.y = d.y; p.poz.z = d.z;
  p.hd = d.hd ?? rnd(0, 6.28); p.nav = null;
}

function ozivPirata(p) {
  Object.assign(p, { hp: p.maxHp, stav: 'pokoj', meter: 0, videl: null, uspaty: 0, jed: 0, mrtvyCas: 0, bojT: 0, krical: false, akcia: null, delo: -1, korist: false, cielN: null, zbranPustena: false, telo: null, skryte: null, nesene: false, polozene: false, chybaT: 0, chybaHlasena: false, najdeny: false, vodaT: 0 });
  if (p.c) { p.c.g.visible = true; if (p.c.vzhlad && !p.kap) p.c.drz(p.rozpis.zbran ?? p.c.vzhlad.zbran); }
  postavNaMiesto(p);
}

function vytvorModel(p) {
  if (p.c) return;
  p.c = vytvorCloveka(p.kap ? { druh: 'kapitan' } : { druh: 'pirat', seed: p.seed, zbran: p.rozpis.zbran });
  if (!p.c) return;
  p.zbran = p.kap ? 'sabla' : p.c.vzhlad.zbran;
  p.c.g.position.set(p.poz.x, p.poz.y, p.poz.z);
  S.scena.add(p.c.g);
  if (p.stav === 'mrtvy') { p.c.hraj('smrt', { slucka: false }); p.c.aktualizuj(9); }
  if (p.stav === 'vzdal' && !p.kap) { p.c.drz(null); p.zbranPustena = true; p.c.hraj('poplach'); }
  if (p.zbranPustena && p.stav !== 'vzdal') p.c.drz(null);
}
function zrusModel(p) {
  if (!p.c) return;
  if (p.bedna) { p.c.g.remove(p.bedna); p.bedna = null; }
  if (p.znacka) { p.c.g.remove(p.znacka.s); p.znacka.s.material.map.dispose(); p.znacka.s.material.dispose(); p.znacka = null; }
  if (p.zzz) { p.c.g.remove(p.zzz); p.zzz = null; }
  p.c.zrus(); p.c = null;
}

// ---------- značka nad hlavou: ? / ! a pás života ----------
function znacka(p, znak, podiel) {
  const kluc = znak + '|' + Math.round(podiel * 20);
  if (!p.znacka) {
    if (!znak && podiel >= 1) return;
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.scale.set(0.8, 0.6, 1); s.position.y = 2.3;
    p.c.g.add(s);
    p.znacka = { s, cv, kluc: '' };
  }
  const z = p.znacka;
  z.s.visible = !!znak || podiel < 1;
  if (z.kluc === kluc) return;
  z.kluc = kluc;
  const g = z.cv.getContext('2d');
  g.clearRect(0, 0, 128, 96);
  if (znak) {
    g.font = '900 68px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 10; g.strokeStyle = '#1a0d08';
    g.strokeText(znak, 64, 66); g.fillStyle = znak === '!' ? '#ff4a30' : '#ffd24a'; g.fillText(znak, 64, 66);
  }
  if (podiel < 1) { g.fillStyle = '#000a'; g.fillRect(14, 78, 100, 14); g.fillStyle = '#ff5040'; g.fillRect(16, 80, 96 * Math.max(0, podiel), 10); }
  z.s.material.map.needsUpdate = true;
}

function kriknut(p, vety) { if (p.c) povedz(p, vyber(vety), 2.6, true); }

// ---------- poplach ----------
export function poplach(odkial = null, tichoOznam = false) {
  G.poplachT = 0;
  if (!PEVNOST.poplach) {
    PEVNOST.poplach = true;
    for (let i = 0; i < 6; i++) setTimeout(() => zvuky.cink(), i * 260);
    if (!tichoOznam) S.oznam('🔔 POPLACH! Pevnosť je na nohách');
  }
  const h = odkial ?? S.hrac.poz;
  for (const p of ludia) {
    if (p.mrtvy || p.stav === 'uspaty' || p.stav === 'vzdal' || p.stav === 'boj' || p.stav === 'signal' || p.stav === 'utek') continue;
    const spal = p.stav === 'pokoj' && uloha(p).co === 'spi';
    p.videl = { x: h.x, y: h.y, z: h.z };
    if (p.stav !== 'delo') { p.stav = 'hlada'; p.t = 40; }
    p.cakaj = spal ? rnd(2.5, 6) * sabVstavanie() : rnd(0, 0.8);   // spiaci sa musia pozbierať (E: po rume dlhšie)
  }
}

export function upokoj() {
  PEVNOST.poplach = false;
  G.poplachT = 0; G.rozpyl = false;
  PEVNOST.signal.uhas?.();
  if (PEVNOST.brana.stav === 'otvorena' && ![S.hrac.poz, ...ludia.filter(p => !p.mrtvy).map(p => p.poz)].some(q => Math.hypot(q.x - PEVNOST.brana.x, q.z - PEVNOST.brana.z) < 5 && Math.abs(q.y - PEVNOST.brana.y) < 3)) PEVNOST.brana.zavri();
  for (let i = ludia.length - 1; i >= 0; i--) {
    const p = ludia[i];
    if (p.posila) { zrusModel(p); ludia.splice(i, 1); continue; }
    if (['boj', 'hlada', 'podozrenie', 'delo', 'signal'].includes(p.stav)) { p.stav = 'pokoj'; p.meter = 0; p.nav = null; p.krical = false; p.bojT = 0; p.delo = -1; }
  }
}

// svetové body, odkiaľ pribehnú posily: námestie, brána citadely, kasárne (PEVNOST.posily ich môže určiť sama)
function posilyBody() {
  if (PEVNOST.posily?.length) return PEVNOST.posily;
  const u = PEVNOST.uzly.pevnost, m = PEVNOST.uzlyMena, uz = n => u[m[n]];
  return [PEVNOST.pristav?.ohnisko, uz('cit_brana_von'), uz('kasaren_stred'), PEVNOST.pristav?.krcmar].filter(Boolean);
}
// posily: dočasní piráti navyše (po konci poplachu zmiznú)
function posily(pocet, zona = 'pevnost', kam = null, odkial = null) {
  const uz = ludia.filter(p => p.posila && !p.mrtvy).length;
  for (let i = 0; i < Math.min(pocet, (kam ? 14 : 9) - uz); i++) {
    const b = posilyBody(), t = b[(uz + i) % b.length];
    const p = novyPirat(100 + uz + i + Math.floor(rnd(0, 50)), { zona, den: { co: 'sedi', x: t.x + i * 0.5, y: t.y, z: t.z, hd: 0 } }, { posila: true });
    postavNaMiesto(p);
    if (odkial) { p.poz.x = odkial.x + rnd(-1.5, 1.5); p.poz.y = odkial.y; p.poz.z = odkial.z + rnd(-1.5, 1.5); }
    p.stav = 'hlada'; p.t = 60; p.videl = kam ? { ...kam } : { x: S.hrac.poz.x, y: S.hrac.poz.y, z: S.hrac.poz.z };
    ludia.push(p);
  }
}

// ---------- hluk (výstrely, beh, boj, páčenie) ----------
export function hlukPiratov(x, z, dosah, druh) {
  dosah *= tlmHluku(x, z, druh);   // D: hluk krčmy prekryje hráča
  if (druh === 'delo' && Math.hypot(x - PEVNOST.stred.x, z - PEVNOST.stred.z) < dosah) { poplach({ x, y: 0, z }); return; }
  for (const p of ludia) {
    if (p.mrtvy || p.stav === 'uspaty' || p.stav === 'boj' || p.stav === 'vzdal' || p.stav === 'signal' || p.stav === 'utek' || !p.c) continue;
    const spi = p.stav === 'pokoj' && uloha(p).co === 'spi';
    const d = Math.hypot(p.x - x, p.z - z);
    if (d > dosah * (spi ? 0.35 * sabHluk(true) : sabHluk(false))) continue;   // E: po rume počujú horšie
    p.videl = { x, y: p.poz.y, z };
    p.meter = Math.min(0.9, p.meter + 0.45 * (1 - d / dosah) + 0.12);
    if (p.stav === 'pokoj' && p.meter >= ZMYSLY.podozrenie) zacniPodozrenie(p);
    else if (p.stav === 'podozrenie' || p.stav === 'hlada') p.t = Math.max(p.t, 12);
  }
}

// jediné miesto, kde veci zvyšujú podozrenie piráta (otvorené dvere, telo, stopa, chýbajúci kolega; C: reakcie na nováčika)
// kolko = o koľko sa plní meradlo (0..1; od ZMYSLY.podozrenie ide pozrieť), dovod = text pre udalosť, kam = {x, y?, z} kam sa pozrie
export function pridajPodozrenie(p, kolko, dovod, kam = null) {
  if (!p || p.mrtvy || !p.c || ['uspaty', 'boj', 'vzdal', 'utek', 'signal', 'delo'].includes(p.stav)) return false;
  if (p.stav === 'pokoj' && uloha(p).co === 'spi' && kolko < 0.6) return false;
  const k = kam || S.hrac.poz;
  p.videl = { x: k.x, y: k.y ?? p.poz.y, z: k.z };
  p.meter = Math.min(0.95, p.meter + kolko);
  if (p.stav === 'pokoj' && (p.meter >= ZMYSLY.podozrenie || kolko >= ZMYSLY.podozrenie)) zacniPodozrenie(p);
  else if (p.stav === 'podozrenie' || p.stav === 'hlada') p.t = Math.max(p.t, 12);
  dispatchEvent(new CustomEvent('podozrenie', { detail: { p: p.id, pirat: p, kolko, dovod, x: k.x, z: k.z } }));
  return true;
}

function zacniPodozrenie(p) {
  if (p.stav === 'utek' || p.stav === 'vzdal') return;
  p.stav = 'podozrenie'; p.t = 16; p.nav = null; p.cakaj = 1.2;
  kriknut(p, VETY.podozrenie);
}
function zacniBoj(p) {
  if (p.stav === 'boj' || p.stav === 'utek' || p.stav === 'vzdal') return;
  if (G.rozpyl && !p.kap && p.zona === 'pevnost' && p.odvaha < 0.75) return utec(p);
  p.stav = 'boj'; p.bojT = 0; p.krical = false; p.meter = 1; p.nav = null; p.delo = -1; p.cd = Math.max(p.cd, rnd(0.4, 1)); p.cakaj = 0;
  if (p.kap) povedz(p, 'Do mojej pevnosti? Na to doplatíš!', 3, true);
}

// ---------- zásahy od hráča (rovnaký tvar ako udriNepriatela) ----------
export function udriPiratov(x, z, fx, fz, dmg, o = {}) {
  if (!pripravene) return [];
  const dosah = o.dosah ?? 2.3, kuzel = o.kuzel ?? 0.45, hy = S.hrac.poz.y, zDialky = !!o.strela;
  const kandidati = [];
  for (const p of ludia) {
    if (p.mrtvy || !p.c || p.stav === 'vzdal' || p.nesene || p.skryte) continue;
    const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 0.001, d = l - 0.3 - p.def.polomer;
    if (d > dosah || (d > 0.5 && (dx * fx + dz * fz) / l < kuzel)) continue;
    if (!zDialky && (Math.abs(p.poz.y - hy) > 1.8 || !vidno({ x: S.hrac.poz.x, y: hy + 1.2, z: S.hrac.poz.z }, { x: p.x, y: p.poz.y + 1, z: p.z }))) continue;
    if (zDialky && (o.strela.poz.y < p.poz.y - 0.3 || o.strela.poz.y > p.poz.y + 2.2)) continue;
    kandidati.push({ p, d });
  }
  kandidati.sort((a, b) => a.d - b.d);
  const ciele = (o.vsetkych ? kandidati : kandidati.slice(0, 1)).map(k => k.p);
  const zasiahnuti = ciele.filter(p => zasiahniPirata(p, fx, fz, dmg, o, zDialky));
  infUtok(zasiahnuti);                                           // C: videli ťa útočiť -> odhalený
  return zasiahnuti;
}

// vráti false, ak sa pirát úderu vyhol
function zasiahniPirata(p, fx, fz, dmg, o, zDialky) {
  const bdely = p.stav === 'boj' || p.stav === 'hlada';
  const spiVPosteli = p.stav === 'pokoj' && uloha(p).co === 'spi';
  const spiaci = p.stav === 'uspaty' || spiVPosteli;
  if (o.spanok > 0 && !p.kap) { uspi(p, PIRAT.uspatie); return true; }
  if (o.spanok > 0 && p.kap) { p.spomal = 8; povedz(p, 'Ten jed na mňa neplatí… takmer.', 2.5, true); }
  // úder zozadu na nič netušiaceho = omráčenie
  if (!zDialky && !p.kap && !bdely && !spiaci && Math.sin(p.hd) * fx + Math.cos(p.hd) * fz > 0.35) {
    uspi(p, PIRAT.omracenie);
    cislo(p.x, p.poz.y + 1.9, p.z, 'omráčený', true, '#8ae8ff');
    zvuky.uder('drevo');
    return true;
  }
  // obrana: kryt šabľou alebo úskok (len keď o hráčovi vie a nie je to nabitý úder)
  if (!zDialky && p.stav === 'boj' && !o.silny && !p.akcia && p.nabija <= 0) {
    const r = Math.random();
    if (r < PIRAT.kryt) { cislo(p.x, p.poz.y + 1.8, p.z, 'kryt', false, '#c8d0ff'); zvuky.cink(); p.akcia = { t: 0.35, zasah: -1 }; p.c.hraj('strehu', { znova: true }); return false; }
    if (r < PIRAT.kryt + PIRAT.uhyb) {
      cislo(p.x, p.poz.y + 1.8, p.z, 'úskok', false, '#c8d0ff');
      const s = Math.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < 4; i++) krokPo(p.poz, p.x - fz * s, p.z + fx * s, 0.3, 0.1);
      return false;
    }
  }
  const nasobok = spiaci ? 3 : !bdely && !zDialky ? 1.6 : 1;
  p.hp -= dmg * nasobok;
  p.blik = 0.2;
  if (o.jed > 0) { p.jed = Math.max(p.jed, o.jed); p.jedT = STAVY.jed.perioda; }
  if (o.horenie) { p.jed = Math.max(p.jed, o.horenie); p.jedT = 0.5; }
  if (p.hp <= 0) { zabi(p); return true; }
  if (p.kap && p.hp <= p.maxHp * KAPITAN.vzda) { vzdaj(p); return true; }
  if (p.stav === 'uspaty') zobud(p);
  if (skontrolujStrach(p)) return true;
  if (o.namornik) {                                          // zasiahol ho námorník, nie hráč
    p.cielN = o.namornik; p.videl = { ...o.namornik.poz };
    zacniBoj(p);
    if (!p.akcia && !p.kap && p.stav === 'boj') { p.akcia = { t: 0.4, zasah: -1 }; p.c.hraj('zasah', { slucka: false, znova: true }); }
  } else if (!o.ticho) {
    p.videl = { x: S.hrac.poz.x, y: S.hrac.poz.y, z: S.hrac.poz.z };
    zacniBoj(p);
    if (!p.akcia && !p.kap && p.stav === 'boj') { p.akcia = { t: 0.4, zasah: -1 }; p.c.hraj('zasah', { slucka: false, znova: true }); }
  } else if (p.stav === 'pokoj') { p.videl = { x: p.x - fx * 6, y: p.poz.y, z: p.z - fz * 6 }; zacniPodozrenie(p); }
  const k = (o.knock ?? 1) * (p.kap ? 0.1 : 0.35);
  krokPo(p.poz, p.x + fx, p.z + fz, k, 0.1);
  return true;
}

function uspi(p, trvanie) {
  p.stav = 'uspaty'; p.uspaty = trvanie; p.meter = 0; p.nav = null; p.akcia = null; p.delo = -1; p.nabija = 0;
  p.c.hraj('spanok', { prechod: 0.5 });
  if (!p.zzz) { p.zzz = vytvorZzz(1.3); p.c.g.add(p.zzz); }
}
function zobud(p, kto = null) {
  p.uspaty = 0; p.stav = 'pokoj'; p.cakaj = 1.5;
  if (p.skryte === 'voda') { p.skryte = null; postavNaMiesto(p); if (p.c) p.c.g.visible = true; }   // z vody sa vráti na miesto
  p.skryte = null; p.telo = null; p.polozene = false; p.chybaT = 0; p.chybaHlasena = false; p.najdeny = false;
  if (kto) { p.videl = { x: kto.x, y: kto.poz.y, z: kto.z }; zacniPodozrenie(p); }
}

function zabi(p) {
  p.hp = 0; p.stav = 'mrtvy'; p.mrtvyCas = cas; p.akcia = null; p.nav = null; p.delo = -1;
  p.c?.hraj('smrt', { slucka: false, prechod: 0.15 });
  zvuky.smrtNepr?.();
  pustiZbran(p);
  pustiKorist(p, p.kap ? KAPITAN.loot : p.rozpis.kluce?.includes('cely') ? [...PIRAT.loot, ['kluc_ciel', 1, 1, 1]] : PIRAT.loot);
}
// strelná zbraň: pri smrti / vzdaní vznikne udalosť (predmet na zemi rieši strely.js / P2-C)
function pustiZbran(p) {
  if (p.zbranPustena) return;
  const zbran = p.kap ? 'pistol' : p.zbran;
  if (zbran !== 'pistol' && zbran !== 'musketa') return;
  p.zbranPustena = true;
  p.c?.drz(null);
  dispatchEvent(new CustomEvent('piratZbran', { detail: { x: p.x, y: p.poz.y, z: p.z, zbran } }));
}
// korisť spadne na zem (alebo rovno do batohu, ak sa na zem nedá)
function pustiKorist(p, zoznam) {
  if (p.korist) return;
  p.korist = true;
  const ziskal = [];
  for (const [id, od, po, sanca] of zoznam) {
    if (Math.random() > sanca || !PREDMETY[id]) continue;
    const n = od + Math.floor(Math.random() * (po - od + 1));
    const zvysok = pridaj(id, n);
    if (n - zvysok > 0) ziskal.push(`+${n - zvysok} ${PREDMETY[id].meno}`);
    for (let i = 0; i < Math.min(zvysok, 4); i++) polozPredmet(id, p.x + rnd(-0.5, 0.5), p.z + rnd(-0.5, 0.5));
  }
  if (ziskal.length) { vykresli(); S.oznam(ziskal.join(', ')); zvuky.zober(); }
}

// ---------- strach: vzdanie sa, útek, rozpŕchnutie ----------
const PADLI = ['mrtvy', 'vzdal', 'preč', 'utiekol', 'utek', 'uspaty'];
function skontrolujStrach(p) {
  if (p.kap || p.zona !== 'pevnost' || !p.c || p.hp > p.maxHp * STRACH.hp || p.stav === 'vzdal' || p.stav === 'utek' || p.stav === 'mrtvy') return false;
  if (Math.random() < STRACH.vzda) vzdajSa(p); else utec(p);
  return true;
}
function vzdajSa(p) {
  p.stav = 'vzdal'; p.t = 0; p.akcia = null; p.nav = null; p.jed = 0; p.cielN = null; p.delo = -1;
  pustiZbran(p); p.c.drz(null); p.zbranPustena = true;
  p.c.hraj('poplach', { prechod: 0.2 });
  if (p.zzz) { p.c.g.remove(p.zzz); p.zzz = null; }
  povedz(p, vyber(VETY.vzdal), 4, true);
}
function utec(p) {
  if (p.stav === 'utek') return;
  p.stav = 'utek'; p.t = 0; p.akcia = null; p.nav = null; p.delo = -1; p.cielN = null; p.cakaj = rnd(0, 0.6);
  if (p.c) povedz(p, vyber(VETY.utek), 2.4, true);
}
function vrat(p) {
  p.hp = Math.max(p.hp, p.maxHp * 0.6); p.stav = 'pokoj'; p.meter = 0; p.cielN = null; p.nav = null;
  postavNaMiesto(p);
  if (p.c) p.c.g.visible = true;
}
// padol kapitán alebo polovica posádky: odvážni zostanú, ostatní bežia k móle / člnom
function kontrolaMorale(dt) {
  if ((G.moraleT -= dt) > 0) return;
  G.moraleT = 1;
  if (!PEVNOST.poplach || G.rozpyl) return;
  const pev = ludia.filter(p => p.zona === 'pevnost' && !p.posila && !p.kap);
  const k = kapitan();
  const kapDole = !!k && ['mrtvy', 'vzdal', 'preč', 'utiekol'].includes(k.stav);
  const dole = pev.filter(p => PADLI.includes(p.stav)).length;
  if (!(kapDole || (pev.length && dole / pev.length >= STRACH.rozpyl))) return;
  G.rozpyl = true;
  S.oznam(kapDole ? (G.utiekolDoHmly && k.stav === 'preč' ? 'Kapitán ušiel do Hmly. Posádka sa rozpŕcha.' : 'Kapitán padol! Posádka sa rozpŕcha.') : 'Piráti strácajú odvahu a utekajú k člnom!');
  let prvy = true;
  for (const p of ludia) {
    if (p.kap || p.mrtvy || p.zona !== 'pevnost' || !['boj', 'hlada', 'podozrenie', 'pokoj'].includes(p.stav) || p.odvaha >= 0.75) continue;
    utec(p);
    if (prvy && p.c) { prvy = false; povedz(p, vyber(VETY.rozpyl), 3, true); }
  }
}

// ---------- kapitán ----------
const kapitan = () => ludia.find(p => p.kap);
function vzdaj(p) {
  p.stav = 'vzdal'; p.t = 6; p.akcia = null; p.nav = null; p.jed = 0;
  G.kluc = true; G.kapitanPreč = true;
  p.c.hraj('zasah', { slucka: false, potom: 'stoj' });
  povedz(p, 'Dosť! Tu máš kľúč… ešte sa stretneme!', 5, true);
  S.oznam('🔑 Kapitán pustil kľúč od klietok');
  pustiZbran(p);
  pustiKorist(p, KAPITAN.loot);
}

// ---------- zmysly ----------
function viditelnost(p) {
  const h = S.hrac;
  if (!S.zivy) return 0;
  const veza = p.rozpis.veza ? ZMYSLY.veza : 1;
  if (S.lod) {                                                  // hráč na lodi: veľký cieľ, vidno ho ďaleko
    if (!veza && !PEVNOST.poplach && p.zona !== 'pevnost') return 0;
    return zrak({ x: p.x, y: p.poz.y, z: p.z, hd: p.hd }, h.poz, { dosah: ZMYSLY.more * veza * (S.lod.druh === 'piratska' && !G.lodUkradnuta ? 0 : 1), svetlo: 1 - tmaNoci(), kuzel: 0.2, vyska: 1.2 });
  }
  const svetlo = horiVRuke() ? 1 : svetloV(h.poz.x, h.poz.z, h.poz.y);
  return zrak({ x: p.x, y: p.poz.y, z: p.z, hd: p.hd }, h.poz, {
    dosah: ZMYSLY.dosahZrak * veza, svetlo: p.stav === 'boj' ? Math.max(0.7, svetlo) : svetlo,
    plizi: !!h.plizi, kuzel: p.stav === 'boj' ? -0.3 : ZMYSLY.kuzel,
  });
}

// bdelý pirát zbadá spiaceho / mŕtveho kamaráta
function skontrolujKamaratov(p) {
  for (const k of ludia) {
    if (k === p || (k.stav !== 'uspaty' && k.stav !== 'mrtvy') || !k.c?.g.visible || Math.abs(k.poz.y - p.poz.y) > 2.5) continue;
    const d = Math.hypot(k.x - p.x, k.z - p.z);
    if (k.skryte || k.nesene) continue;
    if (d > 11 || (d > 2 && zrak({ x: p.x, y: p.poz.y, z: p.z, hd: p.hd }, k.poz, { dosah: 11, svetlo: Math.max(0.35, svetloV(k.x, k.z, k.poz.y)), vyska: 0.4 }) <= 0)) continue;
    if (k.stav === 'mrtvy') {
      if (k.najdeny) continue;
      k.najdeny = true; zmenTelo(k, 'najdene'); kriknut(p, VETY.nasiel); pridajPodozrenie(p, 0.6, 'telo', k.poz); poplach(k.poz);
    } else {                                                    // ide k nemu a zobudí ho
      p.budi = k; zmenTelo(k, 'najdene');
      if (p.stav === 'pokoj') pridajPodozrenie(p, 0.5, 'telo', k.poz);
    }
    return;
  }
}

function zmysli(p, dt) {
  const spi = p.stav === 'pokoj' && uloha(p).co === 'spi';
  const v = spi ? 0 : Math.min(1, viditelnost(p) * (nesenePirat() ? TELA.vidiNesenie : 1));
  p.vidi = v > 0;
  const cudzi = v > 0 ? infVidi(p, v) : 1;   // C (aj v lodi): prevlek / nováčik s Krytom (0 = berie ťa ako svojho)
  if (v > 0 && cudzi <= 0) p.meter = Math.max(0, p.meter - dt * ZMYSLY.zabudanie);
  else if (v > 0) {
    p.videl = { x: S.hrac.poz.x, y: S.hrac.poz.y, z: S.hrac.poz.z };
    if (PEVNOST.poplach) { G.poplachT = 0; zacniBoj(p); return; }
    p.meter = Math.min(1, p.meter + dt * ZMYSLY.rychlost * (0.25 + v * 1.6) * cudzi * tlmZrak(p) * sabZrak());   // D: v krčme sú opití, E: uspávací rum
    if (p.meter >= 1) zacniBoj(p);
    else if (p.meter >= ZMYSLY.podozrenie && p.stav === 'pokoj') zacniPodozrenie(p);
  } else if (p.stav !== 'boj') p.meter = Math.max(0, p.meter - dt * ZMYSLY.zabudanie);
  if (!spi && p.stav !== 'boj' && p.stav !== 'utek') {                 // slobodný námorník v dohľade = nepriateľ
    for (const n of cieleNamornici()) {
      if (Math.hypot(n.poz.x - p.x, n.poz.z - p.z) > 16 || zrak({ x: p.x, y: p.poz.y, z: p.z, hd: p.hd }, n.poz, { dosah: 16, svetlo: 1, kuzel: -0.2 }) <= 0) continue;
      p.cielN = n; p.videl = { ...n.poz }; zacniBoj(p);
      if (!PEVNOST.poplach && p.stav === 'boj' && !nocTicho()) poplach(n.poz, true);
      return;
    }
  }
  if (!spi && p.stav !== 'boj' && !PEVNOST.poplach) skontrolujKamaratov(p);
  if (!spi && p.stav === 'pokoj' && !PEVNOST.poplach) {                     // dvere, ktoré nemajú byť otvorené
    const dv = zbadajDvere(p, (o, c) => zrak(o, c, { dosah: 15, svetlo: Math.max(0.45, svetloV(c.x, c.z, c.y)), kuzel: ZMYSLY.kuzel, vyska: 1.0 }) > 0);
    if (dv) { p.dverePodozr = dv.id; pridajPodozrenie(p, ZMYSLY.podozrenie, 'dvere', dv); kriknut(p, ['Kto nechal otvorené dvere?', 'Tie dvere mali byť zatvorené…']); }
  }
  if (!spi && p.stav === 'pokoj' && !PEVNOST.poplach && !p.stopa) {        // čerstvá stopa v piesku: ide po nej
    const st = najdiStopu({ x: p.x, y: p.poz.y, z: p.z, hd: p.hd, stopaId: p.stopaId }, S.cas, (o, c) => zrak(o, c, { dosah: STOPY.dosah, svetlo: Math.max(0.4, svetloV(c.x, c.z, c.y)), kuzel: ZMYSLY.kuzel, vyska: 0.05 }) > 0);
    if (st) { p.stopa = st; p.stopaId = st.id; pridajPodozrenie(p, STOPY.podozr, 'stopa', st); kriknut(p, ['Stopy… čerstvé.', 'Niekto tadiaľto šiel.']); }
  }
}

// ---------- boj ----------
const MA_STRELNU = p => p.kap || p.zbran === 'pistol' || p.zbran === 'musketa';
const cielPoz = p => (p.cielN ? p.cielN.poz : S.hrac.poz);
function zasiahniHraca(dmg, strela) {
  if (G.ochrana > 0 || !S.zivy) return;
  G.ochrana = 0.35;
  if (S.lod && Math.random() < 0.5) { S.lod.poskod?.(dmg * 0.4, 'Guľky trhajú drevo!'); return; }
  zran(dmg, 'nepriatel');
  zvuky.zasah();
  S.kam.zatras(strela ? 0.04 : 0.025);
}
// zásah cieľa pirátom: hráč alebo námorník
function zasiahniCiel(p, dmg, strela) { if (p.cielN) zranNamornika(p.cielN, dmg); else zasiahniHraca(dmg, strela); }

// koho pirát napadne: viditeľného hráča, alebo bližšieho námorníka
function vyberCiel(p) {
  const h = S.hrac.poz;
  let naj = null, nd = p.vidi && S.zivy ? Math.hypot(h.x - p.x, h.z - p.z) : Infinity;
  for (const n of cieleNamornici()) {
    const d = Math.hypot(n.poz.x - p.x, n.poz.z - p.z);
    if (d < 14 && Math.abs(n.poz.y - p.poz.y) < 2.2 && d < nd * 0.85 + (p.cielN === n ? 3 : 0)) { nd = d; naj = n; }
  }
  p.cielN = naj;
}

const ust = new THREE.Vector3();
function vystrelZbrane(p, dmg, dosah) {
  p.c.ustie(ust);
  if (sabZlyha()) { sabCvak(ust.x, ust.y, ust.z); return; }   // E: mokrý prach
  const h = cielPoz(p), d = Math.hypot(h.x - p.x, h.z - p.z) || 1;
  for (let i = 0; i < 14; i++) dym.vypust(ust.x, ust.y, ust.z, (h.x - p.x) / d * rnd(0.5, 3) + rnd(-0.4, 0.4), rnd(0, 0.8), (h.z - p.z) / d * rnd(0.5, 3) + rnd(-0.4, 0.4), i < 4 ? 0xffc060 : 0xb8b4ac, i < 4 ? 0.12 : rnd(0.6, 1.4), -0.3);
  zvuky.delo(0.25, Math.max(0, 1 - d / 80));
  hlukPiratov(p.x, p.z, 18, 'vystrel');
  let sanca = THREE.MathUtils.lerp(PIRAT.presnost[0], PIRAT.presnost[1], Math.min(1, d / dosah));
  if (!p.cielN) {
    const pohyb = Math.hypot(S.hrac.rych.x, S.hrac.rych.z);
    if (pohyb > 5) sanca *= 0.5; else if (S.hrac.plizi) sanca *= 0.6;
  }
  if (vidno({ x: p.x, y: p.poz.y + 1.45, z: p.z }, { x: h.x, y: h.y + 1, z: h.z }) && Math.random() < sanca) zasiahniCiel(p, dmg, true);
}

function sek(p, klip, dmg, dalsi = null) {
  const kedy = klip === 'sek_2' ? 0.46 : 0.44;
  p.c.hraj(klip, { slucka: false, znova: true, prechod: 0.1 });
  p.akcia = { t: dalsi ? kedy + 0.2 : kedy + 0.45, zasah: dalsi ? 0.2 : 0.45, dmg, dalsi, utok: 'sek' };
  zvuky.napriah?.();
}
function strela(p, musketa, dmg, dosah) {
  const klip = musketa ? 'vystrel_musketa' : 'vystrel', kedy = musketa ? 1.05 : 0.8;
  p.c.hraj(klip, { slucka: false, znova: true });
  p.akcia = { t: kedy + 0.4, zasah: 0.4, dmg, dosah, utok: 'strela' };
}

function akcia(p, dt) {
  const a = p.akcia;
  const h = cielPoz(p);
  p.hd = otoc(p.hd, Math.atan2(h.x - p.x, h.z - p.z), (a.utok === 'strela' ? 8 : 4) * dt);
  const pred = a.t;
  a.t -= dt;
  if (a.zasah >= 0 && pred > a.zasah && a.t <= a.zasah) {
    if (a.utok === 'sek') {
      const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1;
      zvuky.mach?.();
      if (d < PIRAT.sek.dosah + 0.35 && Math.abs(h.y - p.poz.y) < 1.6 && (dx * Math.sin(p.hd) + dz * Math.cos(p.hd)) / d > 0.35) zasiahniCiel(p, a.dmg, false);
    } else if (a.utok === 'strela') vystrelZbrane(p, a.dmg, a.dosah);
  }
  if (a.t <= 0) {
    p.akcia = null;
    if (a.dalsi) sek(p, a.dalsi, a.dmg);
    else if (a.utok === 'strela' && p.kap) { p.c.drz('sabla'); p.zbran = 'sabla'; }
  }
}

// role v boji (každých ~0.4 s): najviac 2 (3 pri veľkej výprave) útočia nablízko, ostatní krúžia; strelci sú vždy strelci
let roleT = 0;
function prideluRole(dt) {
  if ((roleT -= dt) > 0) return;
  roleT = 0.4;
  const bojovnici = ludia.filter(p => p.stav === 'boj' && p.c && !p.mrtvy && !p.kap && !MA_STRELNU(p));
  for (const p of bojovnici) { const h = cielPoz(p); p.dc = Math.hypot(h.x - p.x, h.z - p.z) - (p.rola === 'utok' ? 3 : 0); }
  bojovnici.sort((a, b) => a.dc - b.dc);
  const max = bojovnici.length >= TAKTIKA.velaPiratov ? TAKTIKA.blizkoVela : TAKTIKA.blizko;
  bojovnici.forEach((p, i) => {
    const nova = i < max ? 'utok' : 'kruh';
    if (nova !== p.rola) {
      p.rola = nova;
      if (nova === 'kruh') { const h = cielPoz(p); p.kruhA = Math.atan2(p.z - h.z, p.x - h.x); p.smerK = Math.random() < 0.5 ? 1 : -1; }
    }
    p.bok = nova === 'utok' ? (i === 0 ? 0 : (i % 2 ? 1 : -1) * TAKTIKA.bok) : 0;   // druhý útočník ide z boku
  });
  for (const p of ludia) if (p.stav === 'boj' && MA_STRELNU(p)) p.rola = p.kap ? 'utok' : 'strelec';
}

// kryt pre strelca: najbližšie ukryté miesto, ktoré cieľ nevidí
function najdiKryt(p, h) {
  if (p.krytT > 0) return p.kryt;
  p.krytT = 1.5; p.kryt = null;
  let nd = TAKTIKA.kryt;
  for (const k of PEVNOST.ukryty) {
    if (Math.abs(k.y - p.poz.y) > 2) continue;
    const dd = Math.hypot(k.x - p.x, k.z - p.z);
    if (dd >= nd || vidno({ x: h.x, y: h.y + 1.4, z: h.z }, { x: k.x, y: k.y + 1.2, z: k.z })) continue;
    nd = dd; p.kryt = k;
  }
  return p.kryt;
}

function bojuj(p, dt) {
  if ((p.cielT -= dt) <= 0) { p.cielT = 0.35; vyberCiel(p); }
  const h = cielPoz(p), vidiCiel = p.cielN ? true : p.vidi;
  const d = Math.hypot(h.x - p.x, h.z - p.z), zdolaHore = Math.abs(h.y - p.poz.y);
  p.bojT += dt;
  if (!p.krical && p.bojT > POPLACH.oneskorenie) {
    p.krical = true;
    if (G.krikT <= 0) {                                       // na posily volá jeden
      G.krikT = TAKTIKA.krikPauza;
      kriknut(p, VETY.poplach); zvuky.utokNepr?.();
      for (const k of ludia) {
        if (k === p || k.mrtvy || k.stav === 'uspaty' || k.stav === 'boj' || k.stav === 'vzdal' || k.stav === 'signal' || k.stav === 'utek' || !k.c || Math.hypot(k.x - p.x, k.z - p.z) > POPLACH.krik) continue;
        k.videl = { ...p.videl }; k.stav = 'hlada'; k.t = 30; k.nav = null; k.cakaj = rnd(0.2, 1.2);
      }
    }
  }
  if (p.bojT > POPLACH.zvon && !PEVNOST.poplach && !nocTicho()) poplach();
  // hliadka na veži zapáli signálny kôš
  if (p.rozpis.veza && p.bojT > POPLACH.signal && PEVNOST.signal.stav === 'pripraveny' && !ludia.some(k => k.stav === 'signal')) { p.stav = 'signal'; p.nav = null; kriknut(p, ['Zapaľujem signál!']); return; }
  if (!vidiCiel && p.videl) {
    p.t += dt;
    if (p.t > 2.5) { p.stav = 'hlada'; p.t = 25; p.nav = null; kriknut(p, VETY.hlada); return; }
  } else p.t = 0;
  if (p.akcia) return akcia(p, dt);

  const spomal = p.spomal > 0 || p.jed > 0 ? 0.65 : 1;
  const rychlost = (p.kap ? KAPITAN.beh : PIRAT.beh) * spomal;
  if (p.kap && p.prah < KAPITAN.posily.length && p.hp <= p.maxHp * KAPITAN.posily[p.prah]) {
    p.prah++; poplach(); posily(2);
    povedz(p, 'Chlapi! Ku mne!', 3, true); p.c.hraj('poplach', { slucka: false, znova: true }); p.akcia = { t: 1.2, zasah: -1 };
    return;
  }
  const strelna = MA_STRELNU(p), Z = p.zbran === 'musketa' ? PIRAT.musketa : PIRAT.pistol;
  const dosahSek = PIRAT.sek.dosah - 0.35;
  const vidiNaStrelu = p.cielN ? vidno({ x: p.x, y: p.poz.y + 1.45, z: p.z }, { x: h.x, y: h.y + 1, z: h.z }) : p.vidi;
  const smerK = Math.atan2(h.x - p.x, h.z - p.z);
  const naStrelu = strelna && p.cd <= 0 && p.nabija <= 0 && vidiNaStrelu && d > 3.5 && d < (p.kap ? 24 : Z.dosah);
  if (naStrelu) {
    if (p.kap) { p.c.drz('pistol'); p.zbran = 'pistol'; strela(p, false, KAPITAN.vystrel, 24); p.nabija = KAPITAN.nabijanie; }
    else { strela(p, p.zbran === 'musketa', Z.dmg, Z.dosah); p.nabija = Z.nabijanie; }
    return;
  }
  const sekac = d < dosahSek + 0.15 && zdolaHore < 1.4;
  if (sekac && (p.rola === 'utok' || p.kap || strelna || d < 1.5)) {
    p.hd = otoc(p.hd, smerK, 8 * dt);
    p.c.hraj('strehu');
    if (p.cd <= 0 && G.utocnici < TAKTIKA.blizkoVela) {
      const dmg = p.kap ? KAPITAN.sek : PIRAT.sek.dmg * (PIRAT.zbrane[p.zbran] ?? 0.9);
      if (p.kap) sek(p, 'sek_1', dmg, 'sek_2'); else sek(p, Math.random() < 0.5 ? 'sek_1' : 'sek_2', dmg);
      p.cd = rnd(...PIRAT.sek.pauza) * (p.kap ? 0.8 : 1) + 0.7;
    }
    return;
  }
  if (strelna && !p.kap) {                                    // strelec: odstup, kryt počas nabíjania, výhľad na cieľ
    p.hd = otoc(p.hd, smerK, 5 * dt);
    if (p.nabija > 0 || p.cd > 0.5) {                          // nabíja: za kryt
      const k = najdiKryt(p, h);
      if (k && Math.hypot(k.x - p.x, k.z - p.z) > 0.7 && choAHraj(p, k, rychlost, dt) !== Infinity) return;
      p.c.hraj('strehu'); return;
    }
    if (d < TAKTIKA.strelecMin) {                              // príliš blízko: cúvne
      if (choAHraj(p, { x: p.x - Math.sin(smerK) * 6, y: p.poz.y, z: p.z - Math.cos(smerK) * 6 }, rychlost * 0.8, dt) !== Infinity) return;
      p.c.hraj('strehu'); return;
    }
    if (!vidiNaStrelu || d > Z.dosah * 0.85) { choAHraj(p, h, rychlost, dt); return; }   // nemá výhľad: vyjde z krytu / priblíži sa
    p.c.hraj('strehu'); return;
  }
  if (p.rola === 'kruh' && !p.kap) {                           // kruh: obchádza cieľ v odstupe a čaká na svoj rad
    p.kruhA += p.smerK * 0.3 * dt;
    const R = TAKTIKA.kruh + (p.id % 3) * 0.7;
    const bod = { x: h.x + Math.cos(p.kruhA) * R, y: h.y, z: h.z + Math.sin(p.kruhA) * R };
    if (Math.hypot(bod.x - p.x, bod.z - p.z) > 0.9 && choAHraj(p, bod, rychlost * 0.7, dt) !== Infinity) { p.hd = otoc(p.hd, smerK, 3 * dt); return; }
    p.hd = otoc(p.hd, smerK, 6 * dt); p.c.hraj('strehu'); return;
  }
  // útočník: beží na cieľ; druhý z boku (oblúkom)
  let ciel = h;
  if (p.bok && d > 7) { const a = Math.atan2(p.z - h.z, p.x - h.x) + p.bok; ciel = { x: h.x + Math.cos(a) * 4.5, y: h.y, z: h.z + Math.sin(a) * 4.5 }; }
  const zostava = chodK(p, p.zona, vidiCiel ? ciel : p.videl, rychlost, dt, cas);
  if (zostava === Infinity) { p.hd = otoc(p.hd, smerK, 6 * dt); p.c.hraj('strehu'); }
  else p.c.hraj('beh', { rychlost: rychlost / 3.3 });
}

// ---------- pokoj a hľadanie ----------
function choAHraj(p, ciel, rychlost, dt) {
  const z = chodK(p, p.zona, ciel, rychlost, dt, cas);
  if (z === Infinity) { p.c.hraj('stoj'); return z; }
  if (z > 0) p.c.hraj(rychlost > 2.5 ? 'beh' : 'chodza', { rychlost: rychlost / (rychlost > 2.5 ? 3.3 : 1.14) });
  return z;
}

const KLIP_CINNOSTI = { ohen: 'sedenie', kocky: 'sedenie', krcma: 'sedenie', kuchyna: 'praca', molo_ryby: 'sedenie', oprava: 'praca', zeriav: 'praca', postel: 'spanok', sklad: 'stoj', stoj_straz: 'stoj', zachod: 'stoj' };
let bednaGeo = null, bednaMat = null;
function bednaModel() {
  bednaGeo ??= new THREE.BoxGeometry(0.45, 0.35, 0.35);
  bednaMat ??= new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.9 });
  const m = new THREE.Mesh(bednaGeo, bednaMat);
  m.position.set(0, 1.0, 0.38); m.castShadow = true;
  return m;
}

// život cez deň: pirát chodí medzi miestami činností (oheň, kocky, krčma, sklad, oprava, móle...) a občas sa s niekým rozpráva
// kam pôjde pirát pracovať / jesť: voľné miesto požadovaného typu (v budove `b`), nosič striedá dve miesta
function vyberMiesto(p, u, z) {
  let typy = u.typy, b = u.b ?? (u.jedlo ? p.lozko?.b : null);
  if (u.nosic) { const [t1, b1, t2, b2] = u.nosic; if (z.faza % 2) { typy = [t1]; b = b1; } else { typy = [t2]; b = b2; } }
  return volneMiesto(typy, p, null, b) ?? volneMiesto(typy, p) ?? (u.jedlo ? jedalen(p.lozko, p) : null) ?? volneMiesto(u.typy, p);
}
function zivotPirata(p, dt, u) {
  const z = p.zv ??= { m: null, t: -1, nesie: false, faza: 0 };
  if (!z.m) {
    z.m = vyberMiesto(p, u, z);
    if (!z.m) { p.c.hraj('stoj'); return; }
    z.m.obsad = p; z.t = -1;
  }
  const m = z.m;
  if (z.t < 0) {                                              // ide na miesto
    if (Math.hypot(m.x - p.x, m.z - p.z) > 0.5 || Math.abs(m.y - p.poz.y) > 1.5) {
      const r = choAHraj(p, m, PIRAT.chodza, dt);
      if (r === Infinity) {
        if (Math.hypot(p.x - S.hrac.poz.x, p.z - S.hrac.poz.z) > 25) { p.poz.x = m.x; p.poz.y = m.y; p.poz.z = m.z; }   // nikto nevidí: preskočí
        else { m.obsad = null; z.m = null; }
      }
      return;
    }
    z.t = rnd(...(ZIVOT.cinnost[m.typ] ?? [20, 40]));
    if (u.nosic) { z.faza++; if (m.typ === u.nosic[2]) z.nesie = false; }
    p.hovor = Math.min(p.hovor, rnd(2, 8));
  }
  p.hd = otoc(p.hd, m.smer, 4 * dt);
  p.c.hraj(KLIP_CINNOSTI[m.typ] ?? 'stoj', { prechod: 0.4 });
  if ((z.t -= dt) <= 0) { m.obsad = null; z.m = null; if (u.nosic && m.typ === u.nosic[0]) z.nesie = true; return; }
  p.hovor -= dt;
  if (p.hovor <= 0) {
    p.hovor = rnd(10, 26);
    if (Math.hypot(p.x - S.hrac.poz.x, p.z - S.hrac.poz.z) < 24) {
      const sused = ludia.find(k => k !== p && k.c && !k.mrtvy && k.stav === 'pokoj' && k.zv?.m && k.zv.t >= 0 && Math.hypot(k.x - p.x, k.z - p.z) < ZIVOT.rozhovor);
      povedz(p, vyber(VETY.zivot[m.typ] ?? VETY.pirat_pokoj), 3.2);
      if (sused) { sused.odpoved = { t: 2.4, text: vyber(VETY.zivot.odpoved) }; if (m.typ === 'ohen' || m.typ === 'krcma') p.c.hraj('rozhovor', { slucka: false, znova: true, potom: 'sedenie' }); }
    }
  }
}

function pokoj(p, dt) {
  const u = uloha(p);
  if (u.co === 'zivot') return zivotPirata(p, dt, u);
  const d = domov(p);
  const vzd = Math.hypot(d.x - p.x, d.z - p.z);
  if (vzd > 0.6 || Math.abs(d.y - p.poz.y) > 1.5) {
    const z = choAHraj(p, d, PIRAT.chodza, dt);
    // nedá sa tam dôjsť a hráč nevidí -> preskoč
    if (z === Infinity && Math.hypot(p.x - S.hrac.poz.x, p.z - S.hrac.poz.z) > 25) postavNaMiesto(p);
    else if (z === Infinity && u.co === 'hliadka') p.bod++;
    return;
  }
  if (u.co === 'hliadka') {
    if (p.pauza <= 0) { p.pauza = rnd(1.5, 5); }
    p.pauza -= dt;
    p.c.hraj('stoj');
    if (p.pauza <= 0) { p.bod++; p.nav = null; }
    return;
  }
  p.hd = otoc(p.hd, d.hd, 4 * dt);
  if (u.co === 'spi') { p.poz.x = d.x; p.poz.z = d.z; p.poz.y = d.y; p.hd = d.hd; p.c.hraj('spanok', { prechod: 0.4 }); }
  else if (u.co === 'sedi') p.c.hraj('sedenie');
  else if (u.co === 'praca') p.c.hraj('praca');
  else p.c.hraj('stoj');
  p.hovor -= dt;
  if (p.hovor <= 0) {
    p.hovor = rnd(18, 45);
    if (u.co !== 'spi' && Math.hypot(p.x - S.hrac.poz.x, p.z - S.hrac.poz.z) < 20) { povedz(p, vyber(VETY.pirat_pokoj), 3); if (u.co !== 'sedi') p.c.hraj('rozhovor', { slucka: false, znova: true, potom: 'stoj' }); }
  }
}

function hladaj(p, dt, rychlost) {
  p.t -= dt;
  const cielovy = p.budi && p.budi.stav === 'uspaty' ? p.budi.poz : p.videl;
  if (p.t <= 0 || !cielovy) { p.stav = 'pokoj'; p.nav = null; p.budi = null; p.meter = 0; p.dverePodozr = null; p.stopa = null; return; }
  const d = Math.hypot(cielovy.x - p.x, cielovy.z - p.z);
  if (p.dverePodozr && d <= 2.0) {                                // prišiel zavrieť dvere, ktoré niekto nechal otvorené
    zavriNpc(p.dverePodozr); p.dverePodozr = null; p.t = Math.min(p.t, 3.5);
    povedz(p, vyber(['Hm… takto to nenechám.', 'Dvere sa samé neotvoria.', 'Niekto tu bol.']), 2.6);
  }
  if (p.stopa && d <= 1.6) {                                       // došiel k stope: ďalšia v poradí, alebo stopa končí
    const n = nasledujStopu(p.stopa);
    if (n) { p.stopa = n; p.stopaId = n.id; p.videl = { x: n.x, y: n.y, z: n.z }; p.t = Math.max(p.t, 10); return; }
    p.stopa = null; p.t = Math.min(p.t, 7);
  }
  if (d > 1.4 && choAHraj(p, cielovy, rychlost, dt) !== Infinity) return;
  if (p.budi && d <= 1.6) { kriknut(p, VETY.nasiel); zobud(p.budi, p); p.budi = null; p.t = 10; return; }
  p.c.hraj(p.stav === 'hlada' ? 'strehu' : 'stoj');
  p.hd += Math.sin(cas * 1.1 + p.id) * 1.6 * dt;             // rozhliada sa
  if (p.stav === 'hlada' && PEVNOST.poplach && p.pauza <= 0) {   // prechádza okolie
    p.videl = { x: cielovy.x + rnd(-8, 8), y: cielovy.y, z: cielovy.z + rnd(-8, 8) };
    p.pauza = rnd(3, 6);
  }
  p.pauza -= dt;
}

function mysli(p, dt) {
  if (p.cakaj > 0) { p.cakaj -= dt; p.c.hraj(p.stav === 'hlada' ? 'poplach' : 'stoj'); return; }
  switch (p.stav) {
    case 'pokoj': return pokoj(p, dt);
    case 'podozrenie': return hladaj(p, dt, PIRAT.chodza);
    case 'hlada': return hladaj(p, dt, PIRAT.beh * 0.8);
    case 'boj': return bojuj(p, dt);
    case 'utek': {                                             // beží k móle / člnom a zmizne
      const ciel = PEVNOST.lod.mostik;
      p.t += dt;
      const z = chodK(p, p.zona, ciel, PIRAT.beh * 1.1, dt, cas);
      p.c.hraj('beh', { rychlost: 1.4 });
      if (z < 3 || z === Infinity && p.t > 3 || p.t > STRACH.utekT) {
        p.stav = 'utiekol'; p.vratT = STRACH.vratenie + rnd(0, 60); p.c.g.visible = false; p.nav = null;
      }
      return;
    }
    case 'signal': {
      const s = PEVNOST.signal;
      if (s.stav !== 'pripraveny') { p.stav = 'boj'; return; }
      const z = chodK(p, p.zona, s, PIRAT.beh, dt, cas);
      p.c.hraj('beh', { rychlost: 1.3 });
      if (Math.hypot(s.x - p.x, s.z - p.z) < 1.8) {
        s.zapal(); p.c.hraj('praca');
        S.oznam('🔥 Strážna veža zapálila signál! Pevnosť zosilňuje stráže.');
        poplach(null, true); posily(POPLACH.posily); p.stav = 'boj';
      } else if (z === Infinity) p.stav = 'boj';
      return;
    }
    case 'delo': {
      const d = PEVNOST.dela[p.delo];
      if (!d || !deloAktivne(p.delo)) { p.stav = 'hlada'; p.t = 30; p.delo = -1; return; }
      const o = d.obsluha;
      if (Math.hypot(o.x - p.x, o.z - p.z) > 0.7) { if (choAHraj(p, o, PIRAT.beh, dt) === Infinity) { p.stav = 'hlada'; p.delo = -1; p.t = 30; } }
      else { p.hd = otoc(p.hd, d.smer + Math.PI, 5 * dt); p.c.hraj(dela[p.delo].t < 2.5 ? 'strehu' : 'nabijanie_dela'); }
    }
  }
}

// kto obsluhuje delá (pri poplachu a cieli mimo hradieb)
function obsadDela(ciel) {
  for (const p of ludia) if (p.stav === 'delo' && (!ciel || !deloDosiahne(p.delo, ciel))) { p.stav = 'hlada'; p.t = 30; p.delo = -1; }
  if (!ciel) return;
  let obsadene = ludia.filter(p => p.stav === 'delo').length;
  for (const k of dela) {
    if (obsadene >= DELA.obsluh) break;
    if (!deloAktivne(k.i) || !deloDosiahne(k.i, ciel) || ludia.some(p => p.delo === k.i)) continue;
    let naj = null, nd = 80;
    for (const p of ludia) {
      if (!p.c || p.mrtvy || p.kap || p.zona !== 'pevnost' || !['hlada', 'pokoj', 'boj'].includes(p.stav) || p.cakaj > 0) continue;
      if (p.stav === 'boj' && Math.hypot(p.x - S.hrac.poz.x, p.z - S.hrac.poz.z) < 12) continue;
      const d = Math.hypot(p.x - k.d.obsluha.x, p.z - k.d.obsluha.z) + Math.abs(p.poz.y - k.d.obsluha.y) * 3;
      if (d < nd) { nd = d; naj = p; }
    }
    if (naj) { naj.stav = 'delo'; naj.delo = k.i; naj.nav = null; obsadene++; }
  }
}

// chýbajúci kolega: stráž / hliadka / obsluha dela nie je na stanovišti (uspatý, mŕtvy, odnesený) dlhšie než TELA.chybaT -> najbližší bdelý
// kolega sa ide pozrieť na jeho stanovište (skryté telo nenájde, ale vie, že niečo nie je v poriadku)
let chybaTik = 0;
function kontrolaStanovist(dt) {
  if ((chybaTik -= dt) > 0) return;
  chybaTik = 1;
  for (const p of ludia) {
    const co = uloha(p).co;
    const preč = p.nesene || p.skryte || p.stav === 'uspaty' || p.stav === 'mrtvy';
    if (!preč || !p.polozene || p.chybaHlasena || (co !== 'straz' && co !== 'hliadka' && co !== 'delo')) { if (!preč) p.chybaT = 0; continue; }
    if ((p.chybaT += 1) < TELA.chybaT) continue;
    const post = domov(p);
    let naj = null, nd = TELA.chybaDosah;
    for (const q of ludia) {
      if (q === p || !q.c || q.mrtvy || q.stav !== 'pokoj' || uloha(q).co === 'spi') continue;
      const d = Math.hypot(q.x - post.x, q.z - post.z);
      if (d < nd && Math.abs(q.poz.y - post.y) < 4) { naj = q; nd = d; }
    }
    if (!naj) continue;
    p.chybaHlasena = true;
    pridajPodozrenie(naj, TELA.chybaPodozr, 'chyba', post);
    povedz(naj, vyber(['Kde je ten lenivec? Mal tu stáť.', 'Hm, niekto tu chýba…', 'Straž je prázdna!']), 2.8);
  }
}

// ---------- jeden pirát za snímok ----------
function aktualizujPirata(p, dt) {
  const h = S.hrac.poz, d = Math.hypot(p.x - h.x, p.z - h.z);
  const c = p.c;
  if (p.stav === 'preč') { c.g.visible = false; return; }
  if (sabSkryty(p)) { c.g.visible = false; return; }          // E: kapitán je v člne s obetou
  if (p.nesene) {                                                // hráč ho nesie na pleci
    if (umiestniTelo(p, dt) === 'zobud') { polozTelo(); zobud(p, S.hrac); S.oznam('Pirát sa prebral na tvojom pleci!'); odhalInf('nesie'); }
    return;
  }
  if (p.skryte === 'voda') {                                     // odplával po vode; spiaci sa po čase prebudí
    if (p.stav === 'uspaty' && (p.uspaty -= dt) <= 0) zobud(p);
    else if (plavajuce(p, dt)) return;
  }
  if (p.stav === 'mrtvy') {
    c.g.visible = cas - p.mrtvyCas < 90;
    if (c.g.visible && d < 80) { c.g.position.set(p.poz.x, p.poz.y, p.poz.z); c.aktualizuj(dt); }
    if (p.znacka) p.znacka.s.visible = false;
    if (!p.kap && cas - p.mrtvyCas > PIRAT.respawn && d > 140) ozivPirata(p);
    return;
  }
  c.g.visible = d < 220;
  p.cd -= dt;
  if (p.krytT > 0) p.krytT -= dt;
  if (p.odpoved && (p.odpoved.t -= dt) <= 0) { povedz(p, p.odpoved.text, 2.6); p.odpoved = null; }
  if (p.stav !== 'pokoj' && p.zv?.m) { p.zv.m.obsad = null; p.zv.m = null; p.zv.t = -1; p.zv.nesie = false; }
  if (p.bedna || p.zv?.nesie) {
    if (p.zv?.nesie && !p.bedna) { p.bedna = bednaModel(); c.g.add(p.bedna); }
    if (p.bedna) p.bedna.visible = !!p.zv?.nesie;
  }
  if (p.nabija > 0) p.nabija -= dt;
  if (p.spomal > 0) p.spomal -= dt;
  if (p.jed > 0) {
    p.jed -= dt;
    if ((p.jedT -= dt) <= 0) {
      p.jedT = STAVY.jed.perioda; p.hp -= STAVY.jed.dmg;
      cislo(p.x, p.poz.y + 1.8, p.z, STAVY.jed.dmg, false, '#8ae070');
      if (p.hp <= 0) return zabi(p);
      if (p.kap && p.hp <= p.maxHp * KAPITAN.vzda) return vzdaj(p);
      if (skontrolujStrach(p)) return;
    }
  }
  if (p.stav === 'uspaty') {
    p.uspaty -= dt;
    c.hraj('spanok');
    if (p.uspaty <= 0) zobud(p);
  } else if (p.stav === 'vzdal' && !p.kap) {                    // vzdal sa: ruky hore, otáča sa k hráčovi
    c.hraj('poplach');
    p.hd = otoc(p.hd, Math.atan2(h.x - p.x, h.z - p.z), 2 * dt);
  } else if (p.stav === 'vzdal') {
    p.t -= dt;
    if (p.t < 2) for (let i = 0; i < 4; i++) dym.vypust(p.x + rnd(-0.4, 0.4), p.poz.y + rnd(0, 1.8), p.z + rnd(-0.4, 0.4), rnd(-0.5, 0.5), rnd(0.3, 1), rnd(-0.5, 0.5), 0x706a64, rnd(0.8, 1.6), -0.2);
    if (p.t <= 0) { p.stav = 'preč'; S.oznam('Kapitán zmizol v dyme.'); }
  } else {
    // AI ďaleko od hráča beží zjednodušene (menej často, bez zmyslov)
    if (d < 120 || PEVNOST.poplach) {
      if ((p.senseT -= dt) <= 0) { zmysli(p, 0.125); p.senseT = 0.125; }
    } else p.meter = 0;
    mysli(p, dt);
  }
  c.g.position.set(p.poz.x, p.poz.y, p.poz.z);
  const lezi = p.stav === 'pokoj' && c.klip === 'spanok';
  if (lezi) { c.g.position.x += Math.sin(p.hd) * 0.85; c.g.position.z += Math.cos(p.hd) * 0.85; c.g.position.y += 0.55; }
  c.g.rotation.y = p.hd;
  if (p.zzz) animujZzz(p.zzz, cas, p.stav === 'uspaty' && d < 40, dt);
  // animácia: ďalekí menej často, bez tieňov
  p.animT += dt;
  const krok = d < 35 ? 0 : d < 80 ? 0.066 : 0.2;
  if (c.g.visible && p.animT >= krok) { c.aktualizuj(p.animT); p.animT = 0; }
  if (c.mesh) c.mesh.castShadow = d < 40;
  if (p.blik > 0) { p.blik -= dt; c.mat.emissive.setScalar(p.blik > 0 ? 0.5 : 0); }
  const znak = d > 60 ? '' : p.stav === 'boj' || p.stav === 'signal' || (p.stav === 'hlada' && !PEVNOST.poplach) ? '!' : p.stav === 'podozrenie' || (p.meter > 0.1 && p.stav === 'pokoj') ? '?' : '';
  znacka(p, znak, p.hp / p.maxHp);
}

// ---------- útek k lodi (scéna) ----------
// Pri lodi: odviazať 2 laná (drž E) -> zdvihnúť kotvu (drž E) -> loď pomaly vypláva pod paľbou diel a člnov.
// Prvé lano spustí vlny pirátov; námorníci medzitým bránia mólo. Body: PEVNOST.lod.lana[2], PEVNOST.lod.kotva (fallback z mostíka a kormidla).
function bodyLode() {
  const l = PEVNOST.lod, k = l.kormidlo, m = l.mostik;
  const dl = Math.hypot(k.x - l.x, k.z - l.z) || 1, ax = (k.x - l.x) / dl, az = (k.z - l.z) / dl;      // jednotkový smer na zadok lode
  const lana = l.lana?.length >= 2 ? l.lana : [{ x: m.x + ax * 5, y: m.y, z: m.z + az * 5 }, { x: m.x - ax * 5, y: m.y, z: m.z - az * 5 }];
  const kotva = l.kotva ?? { x: l.x - ax * (dl - 0.5), y: k.y, z: l.z - az * (dl - 0.5) };
  return { lana, kotva };
}
function naKotviacejLodi() {
  const l = PEVNOST.lod, h = S.hrac.poz, dx = h.x - l.x, dz = h.z - l.z;
  const pozdlz = dx * Math.sin(l.smer) + dz * Math.cos(l.smer), napriec = dx * Math.cos(l.smer) - dz * Math.sin(l.smer);
  return Math.abs(napriec) < 2.8 && Math.abs(pozdlz) < 8 && h.y > 0.9 && h.y < 3.6;
}
function odstranKotviacu() {
  const l = PEVNOST.lod;
  l.odstran(uzlyPri(l.x, l.z));
}
export function ukradniLod() {
  if (G.lodUkradnuta) return false;
  const l = PEVNOST.lod;
  odstranKotviacu();
  const lod = S.novaLod('piratska', l.x, l.z);
  lod.smer = l.smer;
  lod.sklad[0] = { typ: 'delova_gula', pocet: GULE_V_LODI };
  G.lodUkradnuta = true; SC.hotova = true; G.odplavba = SCENA.odplavba; G.vypI = 0;
  kradezLode();   // F:
  naPalubuLode(lod);
  S.nastupNaLod(lod);
  S.oznam('⚓ Kotva hore! Loď vyplavuje, delá aj člny po nás idú!');
  dispatchEvent(new CustomEvent('lov', { detail: { typ: 'pevnost', id: 'lod' } }));   // uloha v Denniku
  poplach(S.hrac.poz, true);
  rozbehniClny();
  return true;
}

function markery() {
  if (SC.markery) return SC.markery;
  const mat = () => new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.8, depthWrite: false });
  SC.markery = [0, 1, 2].map(i => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(i === 2 ? 0.35 : 0.22), mat());
    m.visible = false; S.scena.add(m); return m;
  });
  return SC.markery;
}
const vlnaVsetko = () => SC.vlny.every(Boolean);
// vlny pirátov z prístavu k mólu
function vlnyPiratov(dt) {
  if (SC.vlnaT < 0 || vlnaVsetko()) return;
  SC.vlnaT += dt;
  SCENA.vlny.forEach(([t, n], i) => {
    if (SC.vlny[i] || SC.vlnaT < t) return;
    SC.vlny[i] = true;
    const odkial = posilyBody()[0];
    const kam = PEVNOST.lod.mostik;
    poplach(S.hrac.poz, true);
    posily(n, 'pevnost', { x: kam.x, y: kam.y, z: kam.z }, odkial);
    const prvy = ludia.find(p => p.posila && p.c && !p.mrtvy);
    if (prvy) povedz(prvy, 'Zastavte ich pri móle!', 3, true);
    S.oznam(`⚔ Vlna pirátov ${i + 1}/${SCENA.vlny.length} beží k móle!`);
    const nam = namornici.find(x => x.c && (x.stav === 'nasleduje' || x.stav === 'caka'));
    if (nam) povedz(nam, vyber(VETY.scena), 3);
  });
}

// vráti text nápovedy alebo null
function aktualizujScenu(dt, pesi) {
  const mk = markery(), h = S.hrac.poz, l = PEVNOST.lod;
  mk.forEach(m => (m.visible = false));
  if (G.lodUkradnuta || SC.hotova) { if (SC.pasik) SC.pasik.hidden = true; return null; }
  if (SC.zacata) vlnyPiratov(dt);
  const blizko = pesi && Math.hypot(h.x - l.x, h.z - l.z) < 16 && Math.abs(h.y - l.y) < 6;
  const nam = pripraveni(l.x, l.z, 45);
  let napoveda = null, drzi = false;
  if (blizko && nam < MIN_POSADKA && !SC.zacata) napoveda = `Na túto loď treba posádku: ${nam}/${MIN_POSADKA} námorníkov pri tebe (oslobodení ťa nasledujú)`;
  else if (blizko || SC.zacata) {
    const { lana, kotva } = bodyLode();
    const ciele = [0, 1].map(i => ({ i, bod: lana[i], hotovo: SC.lana[i], cas: SCENA.lano, text: `odviazať lano ${i + 1}/2` }));
    ciele.push({ i: 2, bod: kotva, hotovo: SC.kotva, cas: SCENA.kotva, text: 'zdvihnúť kotvu', caka: !(SC.lana[0] && SC.lana[1]) });
    const t = performance.now() / 1000;
    for (const c of ciele) {
      if (c.hotovo || c.caka) continue;
      const m = mk[c.i];
      m.visible = true; m.position.set(c.bod.x, c.bod.y + 1.1 + Math.sin(t * 3) * 0.12, c.bod.z); m.rotation.y = t * 2;
      if (!pesi || napoveda || Math.hypot(c.bod.x - h.x, c.bod.z - h.z) > SCENA.dosah || Math.abs(c.bod.y - h.y) > 2) continue;
      napoveda = `<kbd>drž E</kbd> ${c.text}`;
      if (drziE()) {
        spotrebuj('KeyE'); drzi = true;
        if (SC.vlnaT < 0) { SC.zacata = true; SC.vlnaT = 0; }
        SC.p[c.i] += dt / c.cas;
        if ((SC.hlukT -= dt) <= 0) { SC.hlukT = 0.8; zvuky.cvak?.(); hlukPiratov(c.bod.x, c.bod.z, c.i === 2 ? 22 : 10, 'lano'); }
        SC.aktivnyP = SC.p[c.i];
        if (SC.p[c.i] >= 1) {
          SC.p[c.i] = 1; zvuky.cink();
          if (c.i === 2) SC.kotva = true; else SC.lana[c.i] = true;
          S.oznam(c.i === 2 ? '⚓ Kotva je hore!' : `🪢 Lano ${c.i + 1}/2 odviazané`);
        }
      }
    }
    if (SC.lana[0] && SC.lana[1] && SC.kotva) {
      if (nam >= MIN_POSADKA) ukradniLod();
      else napoveda = `Počkaj na námorníkov: ${nam}/${MIN_POSADKA} pri lodi`;
    }
  }
  if (!drzi) for (let i = 0; i < 3; i++) if (!(i < 2 ? SC.lana[i] : SC.kotva)) SC.p[i] = Math.max(0, SC.p[i] - dt * 0.5);
  const akt = Math.max(...SC.p.map((v, i) => (i < 2 ? SC.lana[i] : SC.kotva) ? 0 : v));
  if (!SC.pasik) { SC.pasik = document.createElement('div'); SC.pasik.id = 'scena-pasik'; SC.pasik.innerHTML = '<b></b>'; document.body.appendChild(SC.pasik); }
  SC.pasik.hidden = !(akt > 0.02);
  SC.pasik.firstChild.style.width = Math.min(1, akt) * 100 + '%';
  return napoveda;
}
// loď pomaly vypláva z prístavu (pár sekúnd jemne tlačená po trase vyplavanie)
function odplavba(lod, dt) {
  if (G.odplavba <= 0) return;
  G.odplavba -= dt;
  const trasa = PEVNOST.lod.vyplavanie, t = trasa[Math.min(G.vypI, trasa.length - 1)];
  const dx = t.x - lod.poz.x, dz = t.z - lod.poz.y, d = Math.hypot(dx, dz) || 1;
  if (d < 14 && G.vypI < trasa.length - 1) G.vypI++;
  const dv = lod.rych.x * dx / d + lod.rych.y * dz / d;
  if (dv < SCENA.rychlost) lod.rych.addScaledVector({ x: dx / d, y: dz / d }, (SCENA.rychlost - dv) * Math.min(1, dt * 1.2));
}
const ukradnuta = () => (G.lodUkradnuta ? S.lode.find(l => l.druh === 'piratska') ?? null : null);

function opravLod() {
  const lod = ukradnuta() ?? S.kanoe();
  if (!lod) return 'Nemáš čo opravovať.';
  if (lod.trup >= maxTrup(lod) - 1) return 'Loď je v poriadku, kapitán.';
  if (pocet('drevo') < 4) return 'Prines 4 kusy dreva.';
  odober('drevo', 4); vykresli();
  lod.trup = maxTrup(lod);
  zvuky.uder('drevo');
  return 'Hotovo. Trup drží ako nový!';
}

// žeriav pustil bremeno: pirát pod ním je zranený a omráčený (stráca vedomie na ~20 s), hráč dostane úder
function zasahBremena(d) {
  if (d.hrac) { zran(d.dmg ?? 40, 'zeriav'); S.kam.zatras(0.06); return; }
  for (const p of ludia) {
    if (p.mrtvy || !p.c || Math.hypot(p.x - d.x, p.z - d.z) > (d.polomer ?? 3) || Math.abs(p.poz.y - d.y) > 2.5) continue;
    p.hp -= p.kap ? 40 : 24; p.blik = 0.3;
    cislo(p.x, p.poz.y + 1.9, p.z, 'bremeno!', true, '#ffb050');
    if (p.hp <= 0) { zabi(p); continue; }
    if (!p.kap) uspi(p, 20); else { p.videl = { x: d.x, y: d.y, z: d.z }; zacniBoj(p); }
  }
}

// ---------- hlavné API ----------
export function initPirati(scena, sluzby) {
  S = { ...sluzby, scena, lod: null, zivy: true };
  dym = vytvorCastice(scena, { pocet: 260, velkost: 0.35 });
  cieleNavyse.udri = udriPiratov;
  cieleNavyse.zoznam = () => ludia.filter(p => p.c && !p.mrtvy);
  POSADKA.forEach((r, i) => ludia.push(novyPirat(i, r)));
  const k = novyPirat(60, { zona: 'pevnost', dom: KAPITAN_DOM, den: { co: 'zivot', typy: ['ohen', 'kocky', 'sklad'], b: 'sidlo' } }, { kap: true, maxHp: KAPITAN.hp, hp: KAPITAN.hp, prah: 0, def: { vyska: 1.85, polomer: 0.4, meno: KAPITAN.meno } });
  ludia.push(k);
  for (const p of ludia) p.lozko = p.kap ? postele().kapitan : null;
  initNpc({ scena, kamera: S.kamera, hrac: S.hrac, oznam: S.oznam, zamkni: S.zamkni, opravLod,
    piraty: () => ludia.filter(p => p.c && !p.mrtvy && p.stav !== 'vzdal' && p.stav !== 'uspaty' && p.stav !== 'utek'),
    zasahPirata: (p, fx, fz, dmg, n) => zasiahniPirata(p, fx, fz, dmg, { namornik: n, knock: 0.6 }, true) });
  initMore({ scena, hrac: S.hrac, oznam: S.oznam });
  initTela({ ludia: () => ludia, hrac: S.hrac, oznam: S.oznam, lod: () => S.lod, cas: () => cas });
  initStopy(scena, S.hrac);
  addEventListener('hluk', e => { if (pripravene) hlukPiratov(e.detail.x, e.detail.z, e.detail.dosah, e.detail.druh); });
  initDvereAI({ ludia: () => ludia.filter(p => !(p.stav === 'pokoj' && uloha(p).co === 'spi')), hrac: S.hrac, noc: () => faza === 'noc' });
  nastavKlucCely(() => G.kluc || pocet('kluc_ciel') > 0);
  addEventListener('osadaZasah', e => { if (pripravene) zasahBremena(e.detail); });
  nacitajLudi().then(() => { ludia.forEach(postavNaMiesto); pripravene = true; });
  initInf({ hrac: S.hrac, oznam: S.oznam, zamkni: S.zamkni, ludia: () => ludia, povedz, pridajPodozrenie, poplach: kam => { if (!nocTicho()) poplach(kam); },   // C: infiltrácia
    spi: p => p.stav === 'pokoj' && uloha(p).co === 'spi', noc: () => noc, cas: () => S.cas ?? cas });
  initSab({ scena, hrac: S.hrac, oznam: S.oznam, povedz, ludia: () => ludia, cas: () => S.cas ?? cas, spi: p => p.stav === 'pokoj' && uloha(p).co === 'spi',   // E:
    poplach: kam => poplach(kam), posily: (n, kam) => posily(n, 'pevnost', kam), namornici, dela, clny });
  initHladanost({ scena, hrac: S.hrac, oznam: S.oznam, namornici, ukradni: () => ukradniLod(), stopOdplavbu: () => (G.odplavba = 0),   // F: hľadanosť
    oslobod: kde => namornici.forEach((n, i) => { oslobod(i, true); if (n.stav === 'nasleduje') Object.assign(n.poz, { x: kde.x + (i - 1.5) * 1.1, y: kde.y, z: kde.z }); }), lode: S.lode, nastupNaLod: l => S.nastupNaLod(l),
    kapitanZije: () => !G.kapitanPreč && !!kapitan() && !['mrtvy', 'preč', 'vzdal'].includes(kapitan().stav),
    kapitanUsiel: () => { const k = kapitan(); if (k && !k.mrtvy) { G.kapitanPreč = true; k.stav = 'preč'; k.hp = 0; zrusModel(k); } G.utiekolDoHmly = true; } });
  initPrace({ scena, hrac: S.hrac, oznam: S.oznam, zamkni: S.zamkni, povedz, ludia: () => ludia, namornici, pridajPirata, spi: p => p.stav === 'pokoj' && uloha(p).co === 'spi' });   // D:
}

let behT = 0, stredy = null;
// o = { hrac, kanoe, vKanoe, naPalube, hodina, zivy, otvorene }; vráti text nápovedy alebo null
export function aktualizujPirati(dt, o) {
  if (!pripravene) return null;
  cas += dt;
  const h = S.hrac;
  S.cas = o.cas ?? cas;                                       // herný čas (príliv, stopy)
  S.zivy = o.zivy;
  S.lod = o.vKanoe || o.naPalube ? o.kanoe : null;
  stredy ??= { pevnost: stredZony('pevnost'), veza: stredZony('veza'), jaskyna: stredZony('jaskyna') };
  const bliz = {};
  for (const z in stredy) bliz[z] = Math.hypot(h.poz.x - stredy[z].x, h.poz.z - stredy[z].z) < (z === 'pevnost' ? 330 : 260);

  const bolaFaza = faza;
  faza = fazaDna(o.hodina);
  noc = faza === 'noc';
  if (bolaFaza !== faza) for (const p of ludia) {
    p.bod = 0; p.nav = null;
    if (p.zv?.m) { p.zv.m.obsad = null; p.zv.m = null; p.zv.t = -1; }
    if (!p.c && !p.mrtvy) postavNaMiesto(p);
  }
  if (G.ochrana > 0) G.ochrana -= dt;
  G.utocnici = ludia.filter(p => p.akcia?.utok === 'sek').length;
  if (!G.utiekolDoHmly && majaky.some(m => m.def.pasmo === 4 && m.porazeny)) G.utiekolDoHmly = true;

  // hráč beží / chodí -> počuť ho
  if ((behT -= dt) <= 0) {
    behT = 0.45;
    const v = Math.hypot(h.rych.x, h.rych.z);
    if (!S.lod && h.naZemi && !h.plizi && v > 1 && !tichoKroky()) hlukPiratov(h.poz.x, h.poz.z, v > 6 ? ZMYSLY.beh : ZMYSLY.chodza, 'kroky');
  }

  if (G.krikT > 0) G.krikT -= dt;
  prideluRole(dt);
  kontrolaMorale(dt);
  aktualizujDvereAI(dt);
  kontrolaStanovist(dt);
  if (bliz.pevnost && !siet.hotova && zahrejSiet('pevnost', 3)) {          // siet overena: pridel postele (len dostupne) a postav pirátov bez modelu na miesta
    siet.hotova = true; uvolniLozka();
    for (const p of ludia) { if (p.rozpis.dom && !p.kap) p.lozko = prideLozko(p.rozpis.dom, p.poz); }
    for (const p of ludia) { p.nav = null; if (!p.c && !p.mrtvy) postavNaMiesto(p); }
  }
  for (let i = ludia.length - 1; i >= 0; i--) {
    const p = ludia[i];
    if (p.stav === 'utiekol') {                                   // skrytý; po poplachu sa po čase vráti na svoje miesto
      if (p.c) p.c.g.visible = false;
      if (!PEVNOST.poplach && (p.vratT -= dt) <= 0) vrat(p);
      continue;
    }
    if (p.stav === 'preč' && p.kap) { zrusModel(p); continue; }
    if (!bliz[p.zona]) { if (p.c) { zrusModel(p); if (!p.mrtvy) { p.stav = p.uspaty > 0 ? 'uspaty' : 'pokoj'; p.meter = 0; if (!p.polozene) postavNaMiesto(p); } } continue; }
    if (!p.c) { vytvorModel(p); if (!p.c) continue; if (p.stav === 'uspaty') uspi(p, p.uspaty); }
    aktualizujPirata(p, dt);
  }

  // brána rozbitá -> poplach
  if (PEVNOST.brana.stav === 'znicena' && !G.branaHlasena) { G.branaHlasena = true; poplach(); }
  if (PEVNOST.poplach) {
    if (ludia.some(p => p.stav === 'boj' && p.vidi) || (S.lod && clny.some(c => c.hon)) || (S.lod && Math.hypot(h.poz.x - PEVNOST.stred.x, h.poz.z - PEVNOST.stred.z) < 260)) G.poplachT = 0;
    else G.poplachT += dt;
    if (G.poplachT > POPLACH.upokojenie || !o.zivy) { upokoj(); if (o.zivy) S.oznam('Poplach utíchol. Stráže sa vracajú na miesta.'); }
  }

  const lod = ukradnuta();
  if (G.lodUkradnuta && PEVNOST.lod.prec !== true) odstranKotviacu();
  if (lod) odplavba(lod, dt);
  if (lod) { lod.posadkaNamornikov = volni(); if (Math.floor(cas) % 3 === 0) for (const u of uzlyPri(PEVNOST.lod.x, PEVNOST.lod.z)) if (u.lodPevnosti) u.zniceny = true; }

  const pesi = !S.lod && !h.plava && o.zivy && !o.otvorene;
  const dStred = Math.hypot(h.poz.x - PEVNOST.stred.x, h.poz.z - PEVNOST.stred.z);
  const mimoHradieb = Math.abs(h.poz.y - PEVNOST.nadvorieY) > 8 || dStred > 75;
  const hl = aktualizujHladanost(dt, { cas, lod: S.lod, naPalube: o.naPalube, ukradnutaLod: lod, zivy: o.zivy, poplach: PEVNOST.poplach,   // F:
    vidia: ludia.some(p => p.stav === 'boj' && p.vidi) });
  const cielDiel = PEVNOST.poplach && o.zivy && (S.lod || mimoHradieb) && dStred < DELA.max ? { x: h.poz.x, z: h.poz.z } : null;
  obsadDela(cielDiel);

  const prace = aktualizujPrace(dt, { pesi, zivy: o.zivy, cas: S.cas, hodina: o.hodina });   // D: práce pred námorníkmi (E patrí práci)
  let napoveda = aktualizujNpc(dt, { cas, pesi, blizko: bliz.pevnost, lod, kluc: G.kluc || pocet('kluc_ciel') > 0, hodina: o.hodina, alarm: PEVNOST.poplach, hluk: hlukPiratov, kotvisko: SC.zacata && !SC.hotova && !G.lodUkradnuta ? PEVNOST.lod.mostik : null });
  napoveda = aktualizujMorePiratov(dt, {
    cas, lod: S.lod, alarm: PEVNOST.poplach, ukradnuta: G.lodUkradnuta, zivy: o.zivy, pesi, vonku: mimoHradieb, hl,
    yaw: o.yaw, pitch: o.pitch, otvorene: o.otvorene, poplach: () => poplach(null, true),
    obsluhuje: i => ludia.some(p => p.stav === 'delo' && p.delo === i && p.c && Math.hypot(p.x - PEVNOST.dela[i].obsluha.x, p.z - PEVNOST.dela[i].obsluha.z) < 1),
    strazene: i => ludia.some(p => !p.mrtvy && p.stav !== 'uspaty' && p.c && Math.hypot(p.x - PEVNOST.dela[i].obsluha.x, p.z - PEVNOST.dela[i].obsluha.z) < 3 && Math.abs(p.poz.y - PEVNOST.dela[i].y) < 2),
    zbadany: () => { for (const c of clny) if (c.hon) c.t = Math.max(c.t, 2); },
  }) ?? napoveda;

  // kľúč od ciel nosí kapitán a žalárnik: od spiaceho / omráčeného ho môže hráč potichu vziať
  if (pesi && !G.kluc && !PEVNOST.poplach) {
    const nosic = ludia.find(k => k.c && !k.mrtvy && (k.kap || k.rozpis.kluce?.includes('cely')) && (k.stav === 'uspaty' || (k.stav === 'pokoj' && uloha(k).co === 'spi'))
      && Math.hypot(k.x - h.poz.x, k.z - h.poz.z) < 2.4 && Math.abs(k.poz.y - h.poz.y) < 1.6);
    if (nosic) {
      napoveda = `<kbd>E</kbd> potichu vziať ${nosic.kap ? 'kapitánovi' : 'žalárnikovi'} kľúč od ciel`;
      if (stlacene('KeyE')) { spotrebuj('KeyE'); G.kluc = true; napoveda = null; zvuky.cink(); S.oznam('🔑 Máš kľúč od klietok'); }
    }
  }

  // A: nosenie tiel (E) a stopy v piesku
  napoveda = aktualizujTela(dt, { pesi, zivy: o.zivy, napoveda }) ?? napoveda;
  aktualizujStopy(dt, S.cas, { pesi: !S.lod && !h.plava && o.zivy });

  // C: infiltrácia (Kryt, brána, reakcie na nováčika)
  napoveda = aktualizujInf(dt, { pesi, zivy: o.zivy, cas: S.cas, hodina: o.hodina }) ?? napoveda;

  // E: sabotáže, noc obety, noc útoku
  napoveda = aktualizujSab(dt, { pesi, zivy: o.zivy, otvorene: o.otvorene, cas: S.cas, hodina: o.hodina, ukradnuta: G.lodUkradnuta, napoveda: napoveda ?? prace }) ?? napoveda;

  napoveda = hl.napoveda ?? napoveda;   // F: výmena vlajky

  // útek k lodi: laná, kotva, vlny pirátov
  napoveda = aktualizujScenu(dt, pesi) ?? napoveda;
  napoveda = prace ?? napoveda;   // D:
  dym.aktualizuj(dt);
  return napoveda;
}

// ---------- uloženie ----------
export function ulozPirati() {
  return {
    ludia: ludia.filter(p => !p.posila && (p.stav === 'mrtvy' || p.stav === 'uspaty' || p.stav === 'preč' || (p.stav === 'vzdal' && !p.kap)))
      .map(p => [p.id, p.stav, Math.round(p.stav === 'uspaty' ? p.uspaty : cas - p.mrtvyCas), +p.x.toFixed(1), +p.poz.y.toFixed(2), +p.z.toFixed(1), p.skryte || (p.polozene ? 1 : 0)]),
    kluc: G.kluc, lod: G.lodUkradnuta, kapitan: G.kapitanPreč || !!kapitan()?.mrtvy, hmla: G.utiekolDoHmly,
    poplach: PEVNOST.poplach, dela: ulozDela(), npc: ulozNpc(),
    sc: { lana: SC.lana, kotva: SC.kotva, zacata: SC.zacata },
    inf: ulozInf(),
    prace: ulozPrace(),   // D:
    sab: ulozSab(),   // E:
    hl: ulozHladanost(),   // F:
  };
}
export function nacitajPirati(u) {
  if (!u) return;
  Object.assign(G, { kluc: !!u.kluc, lodUkradnuta: !!u.lod, kapitanPreč: !!u.kapitan, utiekolDoHmly: !!u.hmla });
  nacitajNpc(u.npc);
  nacitajInf(u.inf);
  nacitajPrace(u.prace);   // D:
  nacitajSab(u.sab);   // E:
  nacitajHladanost(u.hl);   // F:
  if (u.sc) { SC.lana = [!!u.sc.lana?.[0], !!u.sc.lana?.[1]]; SC.kotva = !!u.sc.kotva; SC.zacata = !!u.sc.zacata; SC.p = [SC.lana[0] ? 1 : 0, SC.lana[1] ? 1 : 0, SC.kotva ? 1 : 0]; if (SC.zacata) { SC.vlnaT = 99; SC.vlny = [true, true, true]; } }
  if (u.lod) SC.hotova = true;
  nacitajDela(u.dela);
  if (u.lod) odstranKotviacu();
  nacitajLudi().then(() => {                       // beží po postavNaMiesto z initPirati
    for (const [id, stav, t, x, y, z, skr] of u.ludia || []) {
      const p = ludia.find(k => k.id === id);
      if (!p) continue;
      p.stav = stav; p.poz.x = x; p.poz.y = y; p.poz.z = z;
      if (stav === 'uspaty') p.uspaty = t; else p.mrtvyCas = cas - t;
      p.korist = true;
      if (skr) { p.polozene = true; if (typeof skr === 'string') { p.skryte = skr; p.vodaT = skr === 'voda' ? 99 : 0; } p.telo = p.skryte ? 'skryte' : 'polozene'; }
      if (stav === 'vzdal' || stav === 'mrtvy') p.zbranPustena = true;
    }
    if (G.kapitanPreč) { const k = kapitan(); k.stav = 'preč'; k.hp = 0; }
    if (u.poplach) { PEVNOST.poplach = true; G.poplachT = POPLACH.upokojenie - 15; }
  });
}

// ---------- konzola hra.pirati() ----------
export function konzolaPiratov() {
  const stavy = {};
  for (const p of ludia) stavy[p.stav] = (stavy[p.stav] || 0) + 1;
  return {
    pripravene, noc, poplach: () => { poplach(); return 'poplach'; }, upokoj: () => { upokoj(); return 'pokoj'; },
    oslobod: (vsetkych = true, hned = true) => { namornici.forEach((n, i) => (vsetkych || i < 2) && oslobod(i, hned)); return stavNpc(); },
    kluc: () => (G.kluc = true), ukradni: ukradniLod,
    tela: () => stavTiel(),
    stopy: () => ({ pocet: zoznamStop().length, vsimaj: STOPY.vsimaj, nastav: o => Object.assign(STOPY, o), zoznam: zoznamStop().slice(-12), sleduju: ludia.filter(p => p.stopa).map(p => p.id), vymaz: vymazStopy, trasa: (n = 10) => pridajTrasu(S.hrac.poz.x, S.hrac.poz.z, S.hrac.smer, n, S.cas) }),
    podozrenie: (i, kolko = 0.5, kam = null) => pridajPodozrenie(ludia[i], kolko, 'konzola', kam),
    uspi: i => { const p = ludia[i]; if (!p?.c) return 'nie'; uspi(p, PIRAT.uspatie); return p.stav; },
    skok: co => {
      const h = S.hrac;
      if (co === 'telo') {                                       // uspí najbližšieho bdelého pirátu a postaví hráča vedľa neho (E zdvihne)
        const ref = h.poz; let naj = null, nd = 1e9;
        for (const p of ludia) { if (p.kap || p.mrtvy || p.stav !== 'pokoj' || uloha(p).co === 'spi') continue; const d = Math.hypot(p.x - ref.x, p.z - ref.z); if (d < nd) { nd = d; naj = p; } }
        if (!naj) return 'nikto';
        if (nd > 100) h.poz.set(naj.x + 2.2, naj.poz.y + 0.2, naj.z);
        if (!naj.c) { vytvorModel(naj); }
        if (!naj.c) return 'bez modelu (počkaj na načítanie)';
        h.poz.set(naj.x + 1.4, naj.poz.y + 0.1, naj.z); h.vy = 0;
        uspi(naj, PIRAT.uspatie); naj.polozene = false;
        return { id: naj.id, x: +naj.x.toFixed(1), z: +naj.z.toFixed(1), uloha: uloha(naj).co };
      }
      return 'skoky: telo';
    },
    taktika: () => ludia.filter(p => p.stav === 'boj').map(p => ({ id: p.id, rola: p.rola, ciel: p.cielN ? p.cielN.meno : 'hrac', hp: Math.round(p.hp), zbran: p.zbran, vidi: p.vidi, kryt: !!p.kryt })),
    vzdaj: i => { const p = ludia[i]; if (!p?.c || p.kap) return 'nie'; vzdajSa(p); return p.stav; },
    utec: i => { const p = ludia[i]; if (!p?.c || p.kap) return 'nie'; utec(p); return p.stav; },
    zrani: (i, dmg = 20) => { const p = ludia[i]; if (!p?.c) return 'nie'; zasiahniPirata(p, 0, 1, dmg, { ticho: false }, true); return { stav: p.stav, hp: Math.round(p.hp) }; },
    zivot: () => ludia.filter(p => p.zv).map(p => ({ id: p.id, stav: p.stav, miesto: p.zv.m?.typ ?? null, t: Math.round(p.zv.t), nesie: p.zv.nesie, x: +p.x.toFixed(1), z: +p.z.toFixed(1) })),
    miesta: () => miesta().map(m => ({ typ: m.typ, x: +m.x.toFixed(1), y: +m.y.toFixed(1), z: +m.z.toFixed(1), obsad: m.obsad?.id ?? null })),
    siet: () => { const d = diagnostikaSiete('pevnost', 'm_st'); return { uzlov: d.uzlov, zleHrany: d.zleHrany, nedosiahnutelne: d.nedosiahnutelne }; },
    navrhniSpoje, dvereAI: () => dvereStav(), faza: () => faza, postele: () => ludia.map(p => [p.id, p.lozko?.b ?? null]),
    scena: () => ({ ...SC, markery: undefined, pasik: undefined, body: bodyLode(), posadka: pripraveni(PEVNOST.lod.x, PEVNOST.lod.z, 45), odplavba: G.odplavba, rozpyl: G.rozpyl, dokonci: () => { SC.lana = [true, true]; SC.kotva = true; } }),
    obnov: () => { upokoj(); ludia.forEach(p => { if (!p.kap || !G.kapitanPreč) ozivPirata(p); }); obnovDela(); return 'obnovené'; },
    stav: { ...stavy }, modelov: ludia.filter(p => p.c).length, kluc_mam: G.kluc, lodUkradnuta: G.lodUkradnuta, signal: PEVNOST.signal.stav,
    alarm: PEVNOST.poplach, kapitanPrec: G.kapitanPreč, namornici: stavNpc(), dela: ulozDela(), clny: clny.map(c => ({ x: Math.round(c.x), z: Math.round(c.z), hp: c.hp, hon: c.hon, model: !!c.g })),
    zoznam: () => ludia.map(p => ({ id: p.id, stav: p.stav, uloha: uloha(p).co, hp: Math.round(p.hp), meter: +p.meter.toFixed(2), x: +p.x.toFixed(1), y: +p.poz.y.toFixed(1), z: +p.z.toFixed(1), hd: +p.hd.toFixed(2), vidi: p.vidi, model: !!p.c, zona: p.zona, kap: p.kap })),
    ludia, nam: namornici,
  };
}

// D: piráti navyše pre život v osade (kvartirmajster, kockár) a konzola prác
function pridajPirata(id, rozpis, meno) {
  const p = novyPirat(id, rozpis, { def: { vyska: 1.75, polomer: 0.35, meno } });
  ludia.push(p);
  return p;
}
export { konzolaPrace };
