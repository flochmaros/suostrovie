// Piráti v pevnosti Čierny zub: rozpis posádky (deň/noc), zmysly a poplach, boj, kapitán, krádež lode.
// Čísla: obsah/pirati.js, zrak a chôdza: pirati_zmysly.js, delá a člny: pirati_more.js, námorníci a bublinky: npc.js.
// Stavy piráta: pokoj -> podozrenie (ide pozrieť) -> boj -> hlada; signal (hliadka na veži), delo, uspaty, mrtvy, vzdal.
import * as THREE from 'three';
import { vytvorCloveka, nacitajLudi } from './ludia.js';
import { PEVNOST, svetloV, vidno } from './pevnost.js';
import { uzlyPri, polozPredmet } from './svet.js';
import { klavesy, stlacene, spotrebuj } from './vstup.js';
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
import { ZMYSLY, POPLACH, PIRAT, KAPITAN, DELA, POSADKA, KAPITAN_POSTEL, POSILY_BODY, MIN_POSADKA, GULE_V_LODI, VETY } from './obsah/pirati.js';
import { svet, uholZony, stredZony, vyskaPod, zrak, krokPo, chodK, otoc } from './pirati_zmysly.js';
import { initNpc, aktualizujNpc, povedz, vyber, namornici, volni, oslobod, naPalubuLode, ulozNpc, nacitajNpc, stavNpc, jeNpcMenu, zavriNpcMenu } from './npc.js';
import { initMore, aktualizujMorePiratov, dela, deloAktivne, deloDosiahne, obnovDela, clny, ulozDela, nacitajDela } from './pirati_more.js';

export { jeNpcMenu, zavriNpcMenu };

const rnd = (a, b) => a + Math.random() * (b - a);
let S = null;                    // { scena, kamera, kam, hrac, lode, novaLod, nastupNaLod, oznam, zamkni }
let dym = null, cas = 0, noc = false, pripravene = false;

// ---------- spoločný stav ----------
const G = {
  poplachT: 0,                   // s od posledného videnia hráča počas poplachu
  kluc: false, lodUkradnuta: false, kapitanPreč: false, utiekolDoHmly: false,
  utocnici: 0, ochrana: 0,       // najviac 2 sekajú naraz; krátka ochrana hráča po zásahu
};
const ludia = [];                // všetci piráti (objekt žije aj bez 3D modelu)

// ---------- pirát ----------
function novyPirat(id, rozpis, extra = {}) {
  const p = {
    id, rozpis, zona: rozpis.zona, kap: false, posila: false, c: null, poz: { x: 0, y: 0, z: 0 }, hd: 0, nav: null,
    def: { vyska: 1.75, polomer: 0.35, meno: 'Pirát' }, sc: 1, maxHp: PIRAT.hp, hp: PIRAT.hp, stav: 'pokoj',
    meter: 0, videl: null, vidi: false, t: 0, bojT: 0, krical: false, uspaty: 0, jed: 0, jedT: 0, mrtvyCas: 0, cd: 0, nabija: 0,
    akcia: null, hovor: rnd(8, 40), bod: 0, pauza: 0, delo: -1, senseT: rnd(0, 0.15), animT: 0, blik: 0, znacka: null, zzz: null,
    seed: 1000 + id * 97, ...extra,
    get x() { return this.poz.x; }, get z() { return this.poz.z; },
    get g() { return this.c?.g; }, get mrtvy() { return this.stav === 'mrtvy' || this.stav === 'preč'; },
  };
  return p;
}
const uloha = p => (noc && p.rozpis.noc) || p.rozpis.den;

// miesto podľa rozpisu: kam patrí v pokoji (bod + natočenie)
function domov(p) {
  const u = uloha(p);
  if (u.co === 'hliadka') {
    const tr = PEVNOST.hliadky.find(h => h.meno === u.meno).body;
    return { ...tr[(p.bod + u.od) % tr.length], hd: null };
  }
  if (u.co === 'straz') { const s = PEVNOST.straze[u.i]; return { x: s.x, y: s.y, z: s.z, hd: s.smer + Math.PI }; }
  if (u.co === 'delo') { const d = PEVNOST.dela[u.i], o = d.obsluha; return { x: o.x, y: o.y, z: o.z, hd: d.smer + Math.PI }; }
  if (u.co === 'spi') {
    if (p.kap) return { ...svet('pevnost', KAPITAN_POSTEL.u, KAPITAN_POSTEL.v, KAPITAN_POSTEL.y), hd: uholZony('pevnost', KAPITAN_POSTEL.du, KAPITAN_POSTEL.dv) };
    const b = PEVNOST.postele[u.i];
    return { x: b.x, y: b.y, z: b.z, hd: uholZony('pevnost', 0, u.i < 5 ? 1 : -1) };
  }
  return { ...svet(p.zona, u.u, u.v, u.y), hd: uholZony(p.zona, u.du, u.dv) };
}

function postavNaMiesto(p) {
  p.bod = 0;
  const d = domov(p);
  p.poz.x = d.x; p.poz.y = d.y; p.poz.z = d.z;
  p.hd = d.hd ?? rnd(0, 6.28); p.nav = null;
}

function ozivPirata(p) {
  Object.assign(p, { hp: p.maxHp, stav: 'pokoj', meter: 0, videl: null, uspaty: 0, jed: 0, mrtvyCas: 0, bojT: 0, krical: false, akcia: null, delo: -1, korist: false });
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
}
function zrusModel(p) {
  if (!p.c) return;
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
    if (p.mrtvy || p.stav === 'uspaty' || p.stav === 'vzdal' || p.stav === 'boj' || p.stav === 'signal') continue;
    const spal = p.stav === 'pokoj' && uloha(p).co === 'spi';
    p.videl = { x: h.x, y: h.y, z: h.z };
    if (p.stav !== 'delo') { p.stav = 'hlada'; p.t = 40; }
    p.cakaj = spal ? rnd(2.5, 6) : rnd(0, 0.8);            // spiaci sa musia pozbierať
  }
}

export function upokoj() {
  PEVNOST.poplach = false;
  G.poplachT = 0;
  PEVNOST.signal.uhas?.();
  for (let i = ludia.length - 1; i >= 0; i--) {
    const p = ludia[i];
    if (p.posila) { zrusModel(p); ludia.splice(i, 1); continue; }
    if (['boj', 'hlada', 'podozrenie', 'delo', 'signal'].includes(p.stav)) { p.stav = 'pokoj'; p.meter = 0; p.nav = null; p.krical = false; p.bojT = 0; p.delo = -1; }
  }
}

// posily: dočasní piráti navyše (po konci poplachu zmiznú)
function posily(pocet, zona = 'pevnost') {
  const uz = ludia.filter(p => p.posila && !p.mrtvy).length;
  for (let i = 0; i < Math.min(pocet, 9 - uz); i++) {
    const [u, v, y] = POSILY_BODY[(uz + i) % POSILY_BODY.length];
    const p = novyPirat(100 + uz + i + Math.floor(rnd(0, 50)), { zona, den: { co: 'sedi', u: u + i * 0.5, v, y, du: 0, dv: 1 } }, { posila: true });
    postavNaMiesto(p);
    p.stav = 'hlada'; p.t = 60; p.videl = { x: S.hrac.poz.x, y: S.hrac.poz.y, z: S.hrac.poz.z };
    ludia.push(p);
  }
}

// ---------- hluk (výstrely, beh, boj, páčenie) ----------
export function hlukPiratov(x, z, dosah, druh) {
  if (druh === 'delo' && Math.hypot(x - PEVNOST.stred.x, z - PEVNOST.stred.z) < dosah) { poplach({ x, y: 0, z }); return; }
  for (const p of ludia) {
    if (p.mrtvy || p.stav === 'uspaty' || p.stav === 'boj' || p.stav === 'vzdal' || p.stav === 'signal' || !p.c) continue;
    const spi = p.stav === 'pokoj' && uloha(p).co === 'spi';
    const d = Math.hypot(p.x - x, p.z - z);
    if (d > dosah * (spi ? 0.35 : 1)) continue;
    p.videl = { x, y: p.poz.y, z };
    p.meter = Math.min(0.9, p.meter + 0.45 * (1 - d / dosah) + 0.12);
    if (p.stav === 'pokoj' && p.meter >= ZMYSLY.podozrenie) zacniPodozrenie(p);
    else if (p.stav === 'podozrenie' || p.stav === 'hlada') p.t = Math.max(p.t, 12);
  }
}

function zacniPodozrenie(p) {
  p.stav = 'podozrenie'; p.t = 16; p.nav = null; p.cakaj = 1.2;
  kriknut(p, VETY.podozrenie);
}
function zacniBoj(p) {
  if (p.stav === 'boj') return;
  p.stav = 'boj'; p.bojT = 0; p.krical = false; p.meter = 1; p.nav = null; p.delo = -1; p.cd = Math.max(p.cd, rnd(0.4, 1)); p.cakaj = 0;
  if (p.kap) povedz(p, 'Do mojej pevnosti? Na to doplatíš!', 3, true);
}

// ---------- zásahy od hráča (rovnaký tvar ako udriNepriatela) ----------
export function udriPiratov(x, z, fx, fz, dmg, o = {}) {
  if (!pripravene) return [];
  const dosah = o.dosah ?? 2.3, kuzel = o.kuzel ?? 0.45, hy = S.hrac.poz.y, zDialky = !!o.strela;
  const kandidati = [];
  for (const p of ludia) {
    if (p.mrtvy || !p.c || p.stav === 'vzdal') continue;
    const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 0.001, d = l - 0.3 - p.def.polomer;
    if (d > dosah || (d > 0.5 && (dx * fx + dz * fz) / l < kuzel)) continue;
    if (!zDialky && (Math.abs(p.poz.y - hy) > 1.8 || !vidno({ x: S.hrac.poz.x, y: hy + 1.2, z: S.hrac.poz.z }, { x: p.x, y: p.poz.y + 1, z: p.z }))) continue;
    if (zDialky && (o.strela.poz.y < p.poz.y - 0.3 || o.strela.poz.y > p.poz.y + 2.2)) continue;
    kandidati.push({ p, d });
  }
  kandidati.sort((a, b) => a.d - b.d);
  const ciele = (o.vsetkych ? kandidati : kandidati.slice(0, 1)).map(k => k.p);
  return ciele.filter(p => zasiahniPirata(p, fx, fz, dmg, o, zDialky));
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
  if (!o.ticho) {
    p.videl = { x: S.hrac.poz.x, y: S.hrac.poz.y, z: S.hrac.poz.z };
    zacniBoj(p);
    if (!p.akcia && !p.kap) { p.akcia = { t: 0.4, zasah: -1 }; p.c.hraj('zasah', { slucka: false, znova: true }); }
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
  if (kto) { p.videl = { x: kto.x, y: kto.poz.y, z: kto.z }; zacniPodozrenie(p); }
}

function zabi(p) {
  p.hp = 0; p.stav = 'mrtvy'; p.mrtvyCas = cas; p.akcia = null; p.nav = null; p.delo = -1;
  p.c?.hraj('smrt', { slucka: false, prechod: 0.15 });
  zvuky.smrtNepr?.();
  pustiKorist(p, p.kap ? KAPITAN.loot : PIRAT.loot);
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

// ---------- kapitán ----------
const kapitan = () => ludia.find(p => p.kap);
function vzdaj(p) {
  p.stav = 'vzdal'; p.t = 6; p.akcia = null; p.nav = null; p.jed = 0;
  G.kluc = true; G.kapitanPreč = true;
  p.c.hraj('zasah', { slucka: false, potom: 'stoj' });
  povedz(p, 'Dosť! Tu máš kľúč… ešte sa stretneme!', 5, true);
  S.oznam('🔑 Kapitán pustil kľúč od klietok');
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
    if (d > 11 || (d > 2 && zrak({ x: p.x, y: p.poz.y, z: p.z, hd: p.hd }, k.poz, { dosah: 11, svetlo: Math.max(0.35, svetloV(k.x, k.z, k.poz.y)), vyska: 0.4 }) <= 0)) continue;
    if (k.stav === 'mrtvy') {
      if (k.najdeny) continue;
      k.najdeny = true; kriknut(p, VETY.nasiel); p.videl = { ...k.poz }; zacniPodozrenie(p); poplach(k.poz);
    } else {                                                    // ide k nemu a zobudí ho
      p.budi = k; p.videl = { ...k.poz };
      if (p.stav === 'pokoj') zacniPodozrenie(p);
    }
    return;
  }
}

function zmysli(p, dt) {
  const spi = p.stav === 'pokoj' && uloha(p).co === 'spi';
  const v = spi ? 0 : viditelnost(p);
  p.vidi = v > 0;
  if (v > 0) {
    p.videl = { x: S.hrac.poz.x, y: S.hrac.poz.y, z: S.hrac.poz.z };
    if (PEVNOST.poplach) { G.poplachT = 0; zacniBoj(p); return; }
    p.meter = Math.min(1, p.meter + dt * ZMYSLY.rychlost * (0.25 + v * 1.6));
    if (p.meter >= 1) zacniBoj(p);
    else if (p.meter >= ZMYSLY.podozrenie && p.stav === 'pokoj') zacniPodozrenie(p);
  } else if (p.stav !== 'boj') p.meter = Math.max(0, p.meter - dt * ZMYSLY.zabudanie);
  if (!spi && p.stav !== 'boj' && !PEVNOST.poplach) skontrolujKamaratov(p);
}

// ---------- boj ----------
const MA_STRELNU = p => p.kap || p.zbran === 'pistol' || p.zbran === 'musketa';
function zasiahniHraca(dmg, strela) {
  if (G.ochrana > 0 || !S.zivy) return;
  G.ochrana = 0.35;
  if (S.lod && Math.random() < 0.5) { S.lod.poskod?.(dmg * 0.4, 'Guľky trhajú drevo!'); return; }
  zran(dmg, 'nepriatel');
  zvuky.zasah();
  S.kam.zatras(strela ? 0.04 : 0.025);
}
const ust = new THREE.Vector3();
function vystrelZbrane(p, dmg, dosah) {
  p.c.ustie(ust);
  const h = S.hrac.poz, d = Math.hypot(h.x - p.x, h.z - p.z);
  for (let i = 0; i < 14; i++) dym.vypust(ust.x, ust.y, ust.z, (h.x - p.x) / d * rnd(0.5, 3) + rnd(-0.4, 0.4), rnd(0, 0.8), (h.z - p.z) / d * rnd(0.5, 3) + rnd(-0.4, 0.4), i < 4 ? 0xffc060 : 0xb8b4ac, i < 4 ? 0.12 : rnd(0.6, 1.4), -0.3);
  zvuky.delo(0.25, Math.max(0, 1 - d / 80));
  hlukPiratov(p.x, p.z, 18, 'vystrel');
  const pohyb = Math.hypot(S.hrac.rych.x, S.hrac.rych.z);
  let sanca = THREE.MathUtils.lerp(PIRAT.presnost[0], PIRAT.presnost[1], Math.min(1, d / dosah));
  if (pohyb > 5) sanca *= 0.5; else if (S.hrac.plizi) sanca *= 0.6;
  if (vidno({ x: p.x, y: p.poz.y + 1.45, z: p.z }, { x: h.x, y: h.y + 1, z: h.z }) && Math.random() < sanca) zasiahniHraca(dmg, true);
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
  const h = S.hrac.poz;
  p.hd = otoc(p.hd, Math.atan2(h.x - p.x, h.z - p.z), (a.utok === 'strela' ? 8 : 4) * dt);
  const pred = a.t;
  a.t -= dt;
  if (a.zasah >= 0 && pred > a.zasah && a.t <= a.zasah) {
    if (a.utok === 'sek') {
      const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1;
      zvuky.mach?.();
      if (d < PIRAT.sek.dosah + 0.35 && Math.abs(h.y - p.poz.y) < 1.6 && (dx * Math.sin(p.hd) + dz * Math.cos(p.hd)) / d > 0.35) zasiahniHraca(a.dmg, false);
    } else if (a.utok === 'strela') vystrelZbrane(p, a.dmg, a.dosah);
  }
  if (a.t <= 0) {
    p.akcia = null;
    if (a.dalsi) sek(p, a.dalsi, a.dmg);
    else if (a.utok === 'strela' && p.kap) { p.c.drz('sabla'); p.zbran = 'sabla'; }
  }
}

function bojuj(p, dt) {
  const h = S.hrac.poz, d = Math.hypot(h.x - p.x, h.z - p.z), zdolaHore = Math.abs(h.y - p.poz.y);
  p.bojT += dt;
  if (!p.krical && p.bojT > POPLACH.oneskorenie) {
    p.krical = true;
    kriknut(p, VETY.poplach); zvuky.utokNepr?.();
    for (const k of ludia) {
      if (k === p || k.mrtvy || k.stav === 'uspaty' || k.stav === 'boj' || k.stav === 'vzdal' || k.stav === 'signal' || !k.c || Math.hypot(k.x - p.x, k.z - p.z) > POPLACH.krik) continue;
      k.videl = { ...p.videl }; k.stav = 'hlada'; k.t = 30; k.nav = null; k.cakaj = rnd(0.2, 1.2);
    }
  }
  if (p.bojT > POPLACH.zvon && !PEVNOST.poplach) poplach();
  // hliadka na veži zapáli signálny kôš
  if (p.rozpis.veza && p.bojT > POPLACH.signal && PEVNOST.signal.stav === 'pripraveny' && !ludia.some(k => k.stav === 'signal')) { p.stav = 'signal'; p.nav = null; kriknut(p, ['Zapaľujem signál!']); return; }
  if (!p.vidi && p.videl) {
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
  const naStrelu = strelna && p.cd <= 0 && p.nabija <= 0 && p.vidi && d > 3.5 && d < (p.kap ? 24 : Z.dosah);
  if (naStrelu) {
    if (p.kap) { p.c.drz('pistol'); p.zbran = 'pistol'; strela(p, false, KAPITAN.vystrel, 24); p.nabija = KAPITAN.nabijanie; }
    else { strela(p, p.zbran === 'musketa', Z.dmg, Z.dosah); p.nabija = Z.nabijanie; }
    return;
  }
  const musketier = p.zbran === 'musketa' && d > 6;             // mušketier stojí na mieste a nabíja
  const sekac = d < dosahSek + 0.15 && zdolaHore < 1.4;
  if (sekac) {
    p.hd = otoc(p.hd, Math.atan2(h.x - p.x, h.z - p.z), 8 * dt);
    p.c.hraj('strehu');
    if (p.cd <= 0 && G.utocnici < 2) {
      const dmg = p.kap ? KAPITAN.sek : PIRAT.sek.dmg * (PIRAT.zbrane[p.zbran] ?? 0.9);
      if (p.kap) sek(p, 'sek_1', dmg, 'sek_2'); else sek(p, Math.random() < 0.5 ? 'sek_1' : 'sek_2', dmg);
      p.cd = rnd(...PIRAT.sek.pauza) * (p.kap ? 0.8 : 1) + 0.7;
    }
  } else if (musketier && p.vidi) {
    p.hd = otoc(p.hd, Math.atan2(h.x - p.x, h.z - p.z), 6 * dt);
    p.c.hraj('strehu');
  } else {
    const zostava = chodK(p, p.zona, p.vidi ? { x: h.x, y: h.y, z: h.z } : p.videl, rychlost, dt, cas);
    if (zostava === Infinity) { p.hd = otoc(p.hd, Math.atan2(h.x - p.x, h.z - p.z), 6 * dt); p.c.hraj('strehu'); }
    else p.c.hraj('beh', { rychlost: rychlost / 3.3 });
  }
}

// ---------- pokoj a hľadanie ----------
function choAHraj(p, ciel, rychlost, dt) {
  const z = chodK(p, p.zona, ciel, rychlost, dt, cas);
  if (z === Infinity) { p.c.hraj('stoj'); return z; }
  if (z > 0) p.c.hraj(rychlost > 2.5 ? 'beh' : 'chodza', { rychlost: rychlost / (rychlost > 2.5 ? 3.3 : 1.14) });
  return z;
}

function pokoj(p, dt) {
  const u = uloha(p), d = domov(p);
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
  if (p.t <= 0 || !cielovy) { p.stav = 'pokoj'; p.nav = null; p.budi = null; p.meter = 0; return; }
  const d = Math.hypot(cielovy.x - p.x, cielovy.z - p.z);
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

// ---------- jeden pirát za snímok ----------
function aktualizujPirata(p, dt) {
  const h = S.hrac.poz, d = Math.hypot(p.x - h.x, p.z - h.z);
  const c = p.c;
  if (p.stav === 'preč') { c.g.visible = false; return; }
  if (p.stav === 'mrtvy') {
    c.g.visible = cas - p.mrtvyCas < 90;
    if (c.g.visible && d < 80) { c.g.position.set(p.poz.x, p.poz.y, p.poz.z); c.aktualizuj(dt); }
    if (p.znacka) p.znacka.s.visible = false;
    if (!p.kap && cas - p.mrtvyCas > PIRAT.respawn && d > 140) ozivPirata(p);
    return;
  }
  c.g.visible = d < 220;
  p.cd -= dt;
  if (p.nabija > 0) p.nabija -= dt;
  if (p.spomal > 0) p.spomal -= dt;
  if (p.jed > 0) {
    p.jed -= dt;
    if ((p.jedT -= dt) <= 0) {
      p.jedT = STAVY.jed.perioda; p.hp -= STAVY.jed.dmg;
      cislo(p.x, p.poz.y + 1.8, p.z, STAVY.jed.dmg, false, '#8ae070');
      if (p.hp <= 0) return zabi(p);
      if (p.kap && p.hp <= p.maxHp * KAPITAN.vzda) return vzdaj(p);
    }
  }
  if (p.stav === 'uspaty') {
    p.uspaty -= dt;
    c.hraj('spanok');
    if (p.uspaty <= 0) zobud(p);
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
  const lezi = p.stav === 'pokoj' && uloha(p).co === 'spi' && c.klip === 'spanok';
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

// ---------- krádež lode ----------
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
  G.lodUkradnuta = true;
  naPalubuLode(lod);
  S.nastupNaLod(lod);
  S.oznam('⚓ Loď je tvoja! Posádka sa chystá k delám.');
  dispatchEvent(new CustomEvent('lov', { detail: { typ: 'pevnost', id: 'lod' } }));   // uloha v Denniku
  poplach(S.hrac.poz, true);
  return true;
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

// ---------- hlavné API ----------
export function initPirati(scena, sluzby) {
  S = { ...sluzby, scena, lod: null, zivy: true };
  dym = vytvorCastice(scena, { pocet: 260, velkost: 0.35 });
  cieleNavyse.udri = udriPiratov;
  cieleNavyse.zoznam = () => ludia.filter(p => p.c && !p.mrtvy);
  POSADKA.forEach((r, i) => ludia.push(novyPirat(i, r)));
  const k = novyPirat(60, { zona: 'pevnost', den: { co: 'straz', i: 9 }, noc: { co: 'spi' } }, { kap: true, maxHp: KAPITAN.hp, hp: KAPITAN.hp, prah: 0, def: { vyska: 1.85, polomer: 0.4, meno: KAPITAN.meno } });
  ludia.push(k);
  initNpc({ scena, kamera: S.kamera, hrac: S.hrac, oznam: S.oznam, zamkni: S.zamkni, opravLod });
  initMore({ scena, hrac: S.hrac, oznam: S.oznam });
  addEventListener('hluk', e => { if (pripravene) hlukPiratov(e.detail.x, e.detail.z, e.detail.dosah, e.detail.druh); });
  nacitajLudi().then(() => { ludia.forEach(postavNaMiesto); pripravene = true; });
}

let behT = 0, stredy = null;
// o = { hrac, kanoe, vKanoe, naPalube, hodina, zivy, otvorene }; vráti text nápovedy alebo null
export function aktualizujPirati(dt, o) {
  if (!pripravene) return null;
  cas += dt;
  const h = S.hrac;
  S.zivy = o.zivy;
  S.lod = o.vKanoe || o.naPalube ? o.kanoe : null;
  stredy ??= { pevnost: stredZony('pevnost'), veza: stredZony('veza'), jaskyna: stredZony('jaskyna') };
  const bliz = {};
  for (const z in stredy) bliz[z] = Math.hypot(h.poz.x - stredy[z].x, h.poz.z - stredy[z].z) < (z === 'pevnost' ? 330 : 260);

  const bolaNoc = noc;
  noc = o.hodina >= 21 || o.hodina < 6;
  if (bolaNoc !== noc) for (const p of ludia) {
    p.bod = 0; p.nav = null;
    if (!p.c && !p.mrtvy) postavNaMiesto(p);
  }
  if (G.ochrana > 0) G.ochrana -= dt;
  G.utocnici = ludia.filter(p => p.akcia?.utok === 'sek').length;
  if (!G.utiekolDoHmly && majaky.some(m => m.def.pasmo === 4 && m.porazeny)) G.utiekolDoHmly = true;

  // hráč beží / chodí -> počuť ho
  if ((behT -= dt) <= 0) {
    behT = 0.45;
    const v = Math.hypot(h.rych.x, h.rych.z);
    if (!S.lod && h.naZemi && !h.plizi && v > 1) hlukPiratov(h.poz.x, h.poz.z, v > 6 ? ZMYSLY.beh : ZMYSLY.chodza, 'kroky');
  }

  for (let i = ludia.length - 1; i >= 0; i--) {
    const p = ludia[i];
    if (p.stav === 'preč' && p.kap) { zrusModel(p); continue; }
    if (!bliz[p.zona]) { if (p.c) { zrusModel(p); if (!p.mrtvy) { p.stav = p.uspaty > 0 ? 'uspaty' : 'pokoj'; p.meter = 0; postavNaMiesto(p); } } continue; }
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
  if (lod) { lod.posadkaNamornikov = volni(); if (Math.floor(cas) % 3 === 0) for (const u of uzlyPri(PEVNOST.lod.x, PEVNOST.lod.z)) if (u.lodPevnosti) u.zniceny = true; }

  const pesi = !S.lod && !h.plava && o.zivy && !o.otvorene;
  const dStred = Math.hypot(h.poz.x - PEVNOST.stred.x, h.poz.z - PEVNOST.stred.z);
  const mimoHradieb = Math.abs(h.poz.y - PEVNOST.nadvorieY) > 8 || dStred > 75;
  const cielDiel = PEVNOST.poplach && o.zivy && (S.lod || mimoHradieb) && dStred < DELA.max ? { x: h.poz.x, z: h.poz.z } : null;
  obsadDela(cielDiel);

  let napoveda = aktualizujNpc(dt, { cas, pesi, blizko: bliz.pevnost, lod, kluc: G.kluc, hluk: hlukPiratov });
  napoveda = aktualizujMorePiratov(dt, {
    cas, lod: S.lod, alarm: PEVNOST.poplach, ukradnuta: G.lodUkradnuta, zivy: o.zivy, pesi, vonku: mimoHradieb,
    obsluhuje: i => ludia.some(p => p.stav === 'delo' && p.delo === i && p.c && Math.hypot(p.x - PEVNOST.dela[i].obsluha.x, p.z - PEVNOST.dela[i].obsluha.z) < 1),
    strazene: i => ludia.some(p => !p.mrtvy && p.stav !== 'uspaty' && p.c && Math.hypot(p.x - PEVNOST.dela[i].obsluha.x, p.z - PEVNOST.dela[i].obsluha.z) < 3 && Math.abs(p.poz.y - PEVNOST.dela[i].y) < 2),
    zbadany: () => { for (const c of clny) if (c.hon) c.t = Math.max(c.t, 2); },
  }) ?? napoveda;

  // kľúč od spiaceho / omráčeného kapitána
  const k = kapitan();
  if (pesi && !G.kluc && k?.c && !k.mrtvy && !PEVNOST.poplach && (k.stav === 'uspaty' || (k.stav === 'pokoj' && uloha(k).co === 'spi'))
    && Math.hypot(k.x - h.poz.x, k.z - h.poz.z) < 2.4 && Math.abs(k.poz.y - h.poz.y) < 1.6) {
    napoveda = '<kbd>E</kbd> potichu vziať kapitánovi kľúč';
    if (stlacene('KeyE')) { spotrebuj('KeyE'); G.kluc = true; napoveda = null; zvuky.cink(); S.oznam('🔑 Máš kľúč od klietok'); }
  }

  // nástup na kotviacu loď
  if (pesi && !G.lodUkradnuta && naKotviacejLodi()) {
    const caka = namornici.filter(n => n.stav === 'caka').length;
    if (caka >= MIN_POSADKA) ukradniLod();
    else napoveda = `Na túto loď treba posádku: ${caka}/${MIN_POSADKA} námorníkov pri móle`;
  }
  dym.aktualizuj(dt);
  return napoveda;
}

// ---------- uloženie ----------
export function ulozPirati() {
  return {
    ludia: ludia.filter(p => !p.posila && (p.stav === 'mrtvy' || p.stav === 'uspaty' || p.stav === 'preč'))
      .map(p => [p.id, p.stav, Math.round(p.stav === 'uspaty' ? p.uspaty : cas - p.mrtvyCas), +p.x.toFixed(1), +p.poz.y.toFixed(2), +p.z.toFixed(1)]),
    kluc: G.kluc, lod: G.lodUkradnuta, kapitan: G.kapitanPreč || !!kapitan()?.mrtvy, hmla: G.utiekolDoHmly,
    poplach: PEVNOST.poplach, dela: ulozDela(), npc: ulozNpc(),
  };
}
export function nacitajPirati(u) {
  if (!u) return;
  Object.assign(G, { kluc: !!u.kluc, lodUkradnuta: !!u.lod, kapitanPreč: !!u.kapitan, utiekolDoHmly: !!u.hmla });
  nacitajNpc(u.npc);
  nacitajDela(u.dela);
  if (u.lod) odstranKotviacu();
  nacitajLudi().then(() => {                       // beží po postavNaMiesto z initPirati
    for (const [id, stav, t, x, y, z] of u.ludia || []) {
      const p = ludia.find(k => k.id === id);
      if (!p) continue;
      p.stav = stav; p.poz.x = x; p.poz.y = y; p.poz.z = z;
      if (stav === 'uspaty') p.uspaty = t; else p.mrtvyCas = cas - t;
      p.korist = true;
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
    obnov: () => { upokoj(); ludia.forEach(p => { if (!p.kap || !G.kapitanPreč) ozivPirata(p); }); obnovDela(); return 'obnovené'; },
    stav: { ...stavy }, modelov: ludia.filter(p => p.c).length, kluc_mam: G.kluc, lodUkradnuta: G.lodUkradnuta, signal: PEVNOST.signal.stav,
    alarm: PEVNOST.poplach, kapitanPrec: G.kapitanPreč, namornici: stavNpc(), dela: ulozDela(), clny: clny.map(c => ({ x: Math.round(c.x), z: Math.round(c.z), hp: c.hp, hon: c.hon, model: !!c.g })),
    zoznam: () => ludia.map(p => ({ id: p.id, stav: p.stav, uloha: uloha(p).co, hp: Math.round(p.hp), meter: +p.meter.toFixed(2), x: +p.x.toFixed(1), y: +p.poz.y.toFixed(1), z: +p.z.toFixed(1), hd: +p.hd.toFixed(2), vidi: p.vidi, model: !!p.c, zona: p.zona, kap: p.kap })),
    ludia,
  };
}
