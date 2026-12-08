// Bledi: nocni lovci hororoveho ostrova Ticha zatoka. Model: modely_bledych.js, zmysly a pohyb: bledi_zmysly.js.
// Rozmiestnenie dodava ostrov v tichaZatoka.bledi / lesneUkryty; ak tam nie su, pouzije sa docasne rozmiestnenie (docasne()).
//
// Stavovy automat (b.stav):
//   skryty   - cez den (a ked ho rezia nepotrebuje) neviditelny
//   hliadka  - chodi po trase, obcas len postava a obzera sa
//   patra    - nieco pocul / stratil hraca: ide na poslednu znamu polohu a prehladava okolie
//   pozoruje - stoji na okraji svetla a pozera; ako zareaguje na pohlad hraca, sa zakazdym losuje (b.reakcia)
//   vykuk    - schova sa za strom, vidno len hlavu a ruku
//   obchadza - kym iny upútava pozornost vpredu, tento ide oblukom za chrbat
//   plizi    - po styroch za hraca (zmrzne, ked sa naň pozeras)
//   utok     - sprint -> naprah (varovanie 0.45-0.7 s) -> vypad v smere zamknutom este pocas naprahu (da sa uhnut) -> ustup
//   kruzi    - hrac je vo svetle: krúzi po jeho okraji
//   cuva     - sam je vo svetle: cuva a zakryva si tvar
//   ustup    - rychly utek do tmy (po utoku, po uderi hraca, pri rannom svitani)
//   mrtvy    - porazeny; vrati sa az o par minut
//
// Vnimanie (b.vnim): zrak = kuzel pred Bledym, v tme kratky dosah, so svetlom hraca dlhy, stromy/teren/skala zakryvaju;
// sluch = beh, udery, rubanie, zapalenie ohna (hluk()). Pamata si poslednu znamu polohu hraca.
// Rezia (rezia): davkuje napatie vo fazach pokoj -> narast -> vrchol -> oddych. Vacsinou posiela na scenu jedneho Bledeho
// (rola 'hlavny'), vo vrchole k nemu druheho na obchvat (rola 'boc'). Utok povoli len obcas.
// Matka (typ 'matka') zije v jaskyni: ozve sa, ked hrac ide hlbsie, a po zabiti Bledeho ide po hracovi aj von.
import * as THREE from 'three';
import { modelBledeho, animuj } from './modely_bledych.js';
import { tichaZatoka, hororovaZona, STRED } from './ostrovy/ticha_zatoka.js';
import { odtlacOdStienJaskyne } from './horor_zona.js';
import { vyskaTerenu, uzlyPri } from './svet.js';
import { zran, stav as stavPreziti } from './preziti.js';
import { horiaceFakle, horiVRuke } from './fakla.js';
import { najblizsiOhen, hori, udalostiOhna } from './ohen.js';
import * as strach from './strach.js';
import { obnovPrekazky, prekazka, vidnoMedzi, hlbkaJaskyne, krok, otocK, angRozdiel, brodi } from './bledi_zmysly.js';

// druhy: 'vykuknutie', 'plizenie', 'naprah' (varovanie pred utokom), 'utok', 'zmiznutie', 'cuvanie', 'matka' (zburila sa)
const udalost = (druh, poz) => strach.udalostBledeho(druh, poz);
const zvukPri = (b, druh) => udalost(druh, { x: b.x, y: b.g.position.y + 1.7, z: b.z });

const TYPY = {
  bledy: { meno: 'Bledý', hp: 45, chod: 1.3, plizi: 2.1, sprint: 8.5, dmg: 16, dosah: 2.5, polomer: 0.55 },
  matka: { meno: 'Matka', hp: 150, chod: 0.95, plizi: 1.4, sprint: 6.2, dmg: 30, dosah: 3.2, polomer: 0.9 },
};
const VODA = 0.25, TIK = 0.2;                        // rozhodovanie a zmysly bezia 5x za sekundu, pohyb kazdy snimok
const rnd = (a, b) => a + Math.random() * (b - a);
const medzi = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sucho = (x, z) => vyskaTerenu(x, z) > VODA;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nahodny = moznosti => {                        // vahovany vyber: [[hodnota, vaha], ...]
  let s = 0; for (const [, v] of moznosti) s += Math.max(0, v);
  let r = Math.random() * s;
  for (const [h, v] of moznosti) if (v > 0 && (r -= v) <= 0) return h;
  return moznosti[0][0];
};

export const bledi = [];                             // vsetci Bledi (aj skryti)
export const nastavenia = { ai: true };              // dev: prepinac AI
let skupina = null;
const v3 = new THREE.Vector3();
const pohlad = { x: 0, z: 1 }, kamPoz = { x: 0, z: 0 };   // smer kamery (rovina) a jej poloha
let nezranitelny = 0, tikZvysok = 0, casHry = 0;
const kHrac = { x: 0, z: 0 };
// co robi hrac (pre zmysly)
const hr = { poz: { x: 0, y: 0, z: 0 }, px: 0, pz: 0, rychlost: 0, svieti: false, vJask: 0, pesi: true };

// ---------- rezia ----------
const FAZY = { pokoj: [16, 38], narast: [40, 85], vrchol: [25, 45], oddych: [28, 55] };
export const rezia = {
  faza: 'pokoj', t: 30, dalsi: 8, vzdial: 28, odUtoku: 999, utokov: 0, zjaveni: 0,
  priSvetle: 0,          // ako dlho sa hrac drzi pri svetle (0..1): cim viac, tym blizsie sa odvazia
  hnevMatky: 0,          // sekundy: po zabiti Bledeho ide Matka po hracovi
  zaznam: [],            // poslednych 150 udalosti (ladenie)
  pohlady: new Array(12).fill(-99),                  // kedy sa hrac naposledy pozrel do ktoreho smeru (po 30 stupnoch)
};
function zapis(text) { rezia.zaznam.push(`${casHry.toFixed(1)} [${rezia.faza}] ${text}`); if (rezia.zaznam.length > 150) rezia.zaznam.shift(); }
function nastavFazu(f, t) {
  rezia.faza = f; rezia.t = t ?? rnd(...FAZY[f]); rezia.utokov = 0;
  rezia.dalsi = f === 'vrchol' ? rnd(0.5, 3) : rnd(3, 12);
  if (f === 'oddych') rezia.vzdial = rnd(24, 30);
  zapis('faza ' + f + ' ' + Math.round(rezia.t) + ' s');
}
const smiePoUtoku = () => rezia.odUtoku > 35;
function smieUtocit(b, dh) {
  if (!hr.pesi || b.typ === 'pozorovatel') return false;
  if (b.typ === 'matka') return rezia.odUtoku > 9 && (hr.vJask > 0.7 || rezia.hnevMatky > 0);
  if (dh < 4.5 && b.vnim.vidi && rezia.odUtoku > 14) return true;          // vyprovokovany: hrac prisiel az k nemu
  return rezia.faza === 'vrchol' && rezia.utokov === 0 && smiePoUtoku();
}

// ---------- rozmiestnenie ----------
function sucheMiesto(cx, cz, r0, r1, pokusy = 40) {
  for (let i = 0; i < pokusy; i++) {
    const a = rnd(0, 6.283), d = rnd(r0, r1), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (vyskaTerenu(x, z) > 1.0 && hororovaZona(x, z) > 0.6) return { x, z };
  }
  return { x: cx, z: cz };
}
// DOCASNE: kym ostrov nema vlastny zoznam tichaZatoka.bledi. 4 Bledi po ostrove + Matka v jaskyni.
function docasne() {
  const s = tichaZatoka.stred, out = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.4, d = 45 + (i % 2) * 18;
    const domov = sucheMiesto(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, 0, 12);
    const trasa = []; for (let k = 0; k < 4; k++) trasa.push(sucheMiesto(domov.x, domov.z, 8, 22));
    out.push({ id: 'b' + i, typ: 'bledy', domov, ukryt: tichaZatoka.jaskyna.vchod, trasa });
  }
  const k = tichaZatoka.jaskyna.komora, v = tichaZatoka.jaskyna.vchod;
  out.push({ id: 'matka', typ: 'matka', domov: { x: k.x, z: k.z }, ukryt: { x: k.x, z: k.z },
    trasa: [{ x: k.x, z: k.z }, { x: (k.x + v.x) / 2, z: (k.z + v.z) / 2 }, { x: k.x, z: k.z }] });
  return out;
}

export function initBledi(scena, renderer, kamera) {
  skupina = new THREE.Group(); skupina.name = 'bledi'; scena.add(skupina);
  let cislo = 0;                                    // vzhlad podla poradia v zozname: rovnaky Bledy vyzera vzdy rovnako
  for (const d of (tichaZatoka.bledi ?? docasne())) {
    const matka = d.typ === 'matka';
    const def = matka ? TYPY.matka : TYPY.bledy, m = modelBledeho(matka ? 'matka' : 'bledy_' + (cislo++ % 6 + 1));
    m.g.visible = false; skupina.add(m.g);
    bledi.push({ id: d.id, typ: d.typ || 'bledy', def, m, g: m.g, x: d.domov.x, z: d.domov.z, hd: rnd(0, 6.28), hp: def.hp,
      domov: d.domov, trasa: d.trasa?.length ? d.trasa : [d.domov], bod: 0, ukryt: d.ukryt,
      stav: 'skryty', rola: null, t: rnd(5, 35), cd: 0, videny: 0, pozT: 0, odvaha: 0, unava: 0, faza: rnd(0, 6), ph: rnd(0, 6), u: 0, amp: 0, poza: 'stoj',
      povaha: { smelost: Math.random(), zvedavost: Math.random(), trpezlivost: Math.random() },
      vnim: { vidi: false, pocul: 0, podozr: 0, pamat: null, vidnoHracovi: false },
      strana: Math.random() < 0.5 ? -1 : 1, zasek: 0, strom: null, sv: null, vyp: 0, dev: 0, pauza: 0 });
  }
  udalostiOhna.priZapaleni = (x, z) => hluk(x, z, 24, 'ohen');
  // zahriatie shaderov: inak by prve zjavenie Bledeho na ~0.1 s zasekalo hru
  if (renderer && bledi[0]) { bledi[0].g.visible = true; try { renderer.compile(scena, kamera); } catch (e) { /* ignoruj */ } bledi[0].g.visible = false; }
}

// ---------- sluch ----------
// hlucna udalost vo svete (rubanie, udery, zapalenie ohna): kto je v dosahu, ide sa pozriet
export function hluk(x, z, dosah, druh = 'hluk') {
  dispatchEvent(new CustomEvent('hluk', { detail: { x, z, dosah, druh } }));   // pocuju aj pirati (pirati.js)
  for (const b of bledi) {
    const d = Math.hypot(b.x - x, b.z - z);
    if (d > dosah * (b.typ === 'matka' ? 1.3 : 1) || b.stav === 'mrtvy') continue;
    if (!b.g.visible) { if (b.typ !== 'matka') b.t = Math.min(b.t, rnd(2, 8)); continue; }
    zapocul(b, x, z, d, 0.6);
    zapis(`${b.id} pocul ${druh} (${Math.round(d)} m)`);
  }
}
function zapocul(b, x, z, d, sila) {
  const n = b.vnim, chyba = d * 0.14;                       // cim dalej, tym nepresnejsie vie, odkial to slo
  n.pocul = 3; n.podozr = Math.min(1.5, n.podozr + sila);
  if (!n.vidi) n.pamat = { x: x + rnd(-chyba, chyba), z: z + rnd(-chyba, chyba), vek: 0 };
}

// ---------- zrak ----------
function vnimaj(b, dh, dt) {
  const n = b.vnim, hp = hr.poz, by = b.g.position.y;
  // vidi hrac Bledeho? (zhruba na obrazovke a nic nestoji medzi)
  const dx = b.x - kamPoz.x, dz = b.z - kamPoz.z, dk = Math.hypot(dx, dz) || 1;
  const naObraze = dk < 42 && (dx * pohlad.x + dz * pohlad.z) / dk > 0.62;
  const sledujuci = ['pozoruje', 'vykuk', 'plizi', 'obchadza', 'kruzi'].includes(b.stav);   // tieto sa na hraca cielene pozeraju
  let dosah = hr.svieti ? 42 : 15;
  if (hr.rychlost > 6) dosah += 6;
  if (sledujuci) dosah += 8;
  const kuzel = Math.abs(angRozdiel(b.hd, Math.atan2(hp.x - b.x, hp.z - b.z))) < 1.25 || sledujuci || dh < 3.5;
  const moze = hr.pesi && dh < dosah && kuzel;
  const los = (moze || naObraze) && dh < 45 && vidnoMedzi(b.x, by + 2.3 * (b.m.scale || 1), b.z, hp.x, hp.y + 1.4, hp.z);
  n.vidnoHracovi = naObraze && los;
  n.vidi = moze && los;
  if (n.vidi) {
    n.pamat = { x: hp.x, z: hp.z, vek: 0 };
    n.podozr = Math.min(1.5, n.podozr + dt * (0.5 + 2.2 * (1 - dh / dosah)));
  } else n.podozr = Math.max(0, n.podozr - dt * 0.12);
  // kroky: beh pocut daleko, chodza len zblizka, stojaceho hraca nepocuje
  const sluch = hr.rychlost > 6.2 ? 24 : hr.rychlost > 1.2 ? 4.5 : 0;
  if (hr.pesi && dh < sluch) zapocul(b, hp.x, hp.z, dh, dt * 0.9);
}
function pozorovany(b) {                             // pozera sa hrac priamo na Bledeho?
  const dx = b.x - kamPoz.x, dz = b.z - kamPoz.z, d = Math.hypot(dx, dz) || 1;
  return b.vnim.vidnoHracovi && d < 36 && (dx * pohlad.x + dz * pohlad.z) / d > 0.93;
}
const vKuzeli = (x, z, min = 0.45) => { const dx = x - kamPoz.x, dz = z - kamPoz.z, d = Math.hypot(dx, dz) || 1; return (dx * pohlad.x + dz * pohlad.z) / d > min; };

// ---------- svetlo ----------
// kazde svetlo ma pre daneho Bledeho vlastny polomer: casom sa osmeli, a ked ohen/fakla dohara, kruh sa zmensuje
function svetla(b) {
  const sl = medzi(1 - 0.22 * b.odvaha - 0.36 * rezia.priSvetle, 0.42, 1), out = [];
  for (const f of horiaceFakle()) out.push({ x: f.x, z: f.z, r: (4.8 + 3.2 * medzi(f.sila)) * sl });
  const o = najblizsiOhen(b.x, b.z, 40) ?? najblizsiOhen(hr.poz.x, hr.poz.z, 14);
  if (o && hori(o)) out.push({ x: o.x, z: o.z, r: 12 * sl * (0.6 + 0.4 * medzi(o.palivo / 90)) });
  return out;
}
function zmeranieSvetla(b) {
  let moje = null, hracovo = null;                    // moje: v nom stoji Bledy; hracovo: chrani hraca
  for (const s of svetla(b)) {
    const d = Math.hypot(s.x - b.x, s.z - b.z);
    if (d < s.r && (!moje || d / s.r < moje.k)) moje = { ...s, k: d / s.r };
    const dp = Math.hypot(s.x - hr.poz.x, s.z - hr.poz.z);
    if (dp < s.r * 0.85 && (!hracovo || s.r > hracovo.r)) hracovo = s;
  }
  b.sv = moje; b.svHraca = hracovo;
}

// ---------- miesta na scene ----------
function dobreMiesto(x, z) { return vyskaTerenu(x, z) > 0.5 && hororovaZona(x, z) > 0.3 && !prekazka(x, z, 0.5) && Math.abs(vyskaTerenu(x, z) - hr.poz.y) < 7; }
// bod vo vzdialenosti d od hraca tam, kam sa hrac najdlhsie nepozrel (typicky za chrbtom)
function miestoMimoPohladu(d, zaChrbtom = false) {
  const hp = hr.poz, kand = [];
  for (let i = 0; i < 18; i++) {
    const a = rnd(-Math.PI, Math.PI), r = d * rnd(0.8, 1.2), x = hp.x + Math.sin(a) * r, z = hp.z + Math.cos(a) * r;
    if (vKuzeli(x, z, zaChrbtom ? -0.2 : 0.55) || !dobreMiesto(x, z)) continue;
    const nevidene = Math.min(30, casHry - rezia.pohlady[sektor(Math.sin(a), Math.cos(a))]);
    const los = vidnoMedzi(x, vyskaTerenu(x, z) + 2.2, z, hp.x, hp.y + 1.4, hp.z);
    kand.push({ x, z, s: nevidene / 10 + (los ? 2.5 : 0) + rnd(0, 1.5) });     // ma ho byt vidno, ked sa otocis
  }
  return kand.sort((a, c) => c.s - a.s)[0] ?? null;
}
const sektor = (x, z) => Math.floor((Math.atan2(x, z) + Math.PI) / (Math.PI / 6)) % 12;
function stromBlizko(hx, hz, d0 = 9, d1 = 30) {      // strom pre vykuknutie: lesneUkryty alebo uzly ostrova
  const zoz = (tichaZatoka.lesneUkryty ?? []).concat(uzlyPri(hx, hz).filter(u => !u.zniceny && (u.typ === 'strom' || u.typ === 'palma') && u.rKolizia >= 0.3));
  const c = zoz.filter(u => { const d = Math.hypot(u.x - hx, u.z - hz); return d > d0 && d < d1 && hororovaZona(u.x, u.z) > 0.3 && vyskaTerenu(u.x, u.z) > 0.5 && Math.abs(vyskaTerenu(u.x, u.z) - hr.poz.y) < 5; });
  if (!c.length) return null;
  const u = c[Math.floor(Math.random() * c.length)];
  return { x: u.x, z: u.z, r: u.rKolizia ?? u.r ?? 0.5 };
}
function postav(b, x, z) {                            // zjavenie na novom mieste, tvarou k hracovi
  b.x = x; b.z = z; b.hd = Math.atan2(hr.poz.x - x, hr.poz.z - z);
  b.g.position.set(x, vyskaTerenu(x, z), z); b.g.rotation.x = 0; b.g.visible = true;
  b.zx = undefined; b.zT = 0; b.zasek = 0; b.videny = 0; b.pauza = 0; b.strom = null;
  vnimaj(b, dist(b, hr.poz), TIK);
}

// ---------- prechody medzi stavmi ----------
function stav(b, s, t = 0) {
  if (b.stav !== s) zapis(`${b.id}: ${b.stav} -> ${s}${b.rola ? ' (' + b.rola + ')' : ''} ${Math.round(dist(b, hr.poz))} m`);
  b.stav = s; b.t = t; b.pozT = 0; b.videny = 0; b.u = 0; b.pauza = 0; b.faz = null; b.zasek = 0;
}
function uvolni(b) {                                  // zisiel zo sceny
  if (b.rola === 'hlavny') rezia.dalsi = Math.max(rezia.dalsi, rezia.faza === 'vrchol' ? rnd(2, 5) : rnd(6, 22));
  b.rola = null;
}
function schovaj(b, cd = 0) { if (b.g.visible) zapis(`${b.id}: ${b.stav} -> skryty`); uvolni(b); b.g.visible = false; b.stav = 'skryty'; b.t = cd; b.dev = 0; b.strom = null; b.vnim.vidi = false; b.vnim.vidnoHracovi = false; }
function zmizni(b, zvuk = true) {                     // proste je prec
  if (zvuk && Math.random() < 0.7) zvukPri(b, 'zmiznutie');
  schovaj(b, rnd(6, 20));
}
function ustup(b, sek, cd = 10) { uvolni(b); stav(b, 'ustup', sek); b.domov_ = false; b.strom = null; b.cd = Math.max(b.cd, cd); }
function zacniPozorovat(b, ciel = null) {
  const smely = b.povaha.smelost;
  stav(b, 'pozoruje', 40); b.ciel = ciel;
  b.vyp = nahodny([[rnd(3, 7), 3], [rnd(8, 15), 4], [rnd(18, 32), 1 + b.povaha.trpezlivost * 2]]);   // ako dlho vydrzi stat
  // ako zareaguje, ked ho hrac uvidi
  b.reakcia = nahodny([['blik', 3.5], ['pockaj', 3], ['cuvni', 2.5 * (1.2 - smely)], ['blizsie', rezia.faza === 'vrchol' ? 1 + smely * 2 : 0.3 * smely]]);
  b.limit = b.reakcia === 'blik' ? rnd(0.3, 0.9) : b.reakcia === 'cuvni' ? rnd(1.4, 3) : rnd(4, 7);
}
function zacniPlizit(b) { stav(b, 'plizi', rnd(18, 32)); b.cd = Math.max(b.cd, rnd(1, 4)); b.odstup = rnd(3.5, 8); zvukPri(b, 'plizenie'); }
function zacniPatrat(b) { stav(b, 'patra', rnd(18, 40) * (0.7 + b.povaha.zvedavost * 0.6)); b.ciel = null; b.prehladane = 0; }
function zacniVykuk(b, strom) { stav(b, 'vykuk', 30); b.strom = strom; b.tam = false; b.vyp = rnd(3, 11); b.limit = rnd(0.5, 1.8); }
function zacniUtok(b) {
  stav(b, 'utok', 6); b.faz = 'beh'; b.trafil = false;
  b.fint = b.typ !== 'matka' && Math.random() < 0.14;       // obcas len nabehne, zastane kusok pred hracom a zmizne
  rezia.utokov++; rezia.odUtoku = 0; zapis(`${b.id} UTOK${b.fint ? ' (finta)' : ''}`);
}
function poUtoku(utocnik) {                            // po utoku ostatni ustupia a pride oddych
  for (const o of bledi) if (o !== utocnik && o.g.visible && o.typ !== 'matka' && o.stav !== 'mrtvy' && o.stav !== 'hliadka' && o.stav !== 'ustup') ustup(o, rnd(2, 4), rnd(15, 30));
  nastavFazu('oddych');
}

// ---------- rezia: 5x za sekundu ----------
function volnyHerec(vynechaj = null) {                 // kto moze prist na scenu: prednost maju ti, co nieco tusia a su blizko
  let naj = null, ns = -Infinity;
  for (const b of bledi) {
    if (b === vynechaj || b.typ === 'matka' || b.typ === 'pozorovatel' || b.stav === 'mrtvy' || b.rola || b.cd > 0) continue;
    if (!b.g.visible ? b.t > 0 : (b.stav === 'ustup' || b.vnim.vidnoHracovi)) continue;
    const s = b.vnim.podozr * 2 + 40 / (dist(b, hr.poz) + 40) * 2 + rnd(0, 1.5) - b.unava * 2;
    if (s > ns) { ns = s; naj = b; }
  }
  return naj;
}
function trik() {                                      // posle na scenu hlavneho herca
  const vrchol = rezia.faza === 'vrchol';
  const co = nahodny(vrchol ? [['obchvat', 5], ['plizenie', 3], ['vykuk', 1.5], ['zjavenie', 1]]
    : [['zjavenie', 4.5], ['vykuk', 3], ['plizenie', 1.2 + rezia.zjaveni * 0.25], ['nic', 1.3]]);
  if (co === 'nic') { rezia.dalsi = rnd(8, 18); udalost(Math.random() < 0.6 ? 'zmiznutie' : 'plizenie', null); zapis('trik: len zvuk'); return; }
  const b = volnyHerec(); if (!b) { rezia.dalsi = 3; return; }
  const d = rezia.vzdial * rnd(0.85, 1.15);
  if (co === 'vykuk') {
    const strom = stromBlizko(hr.poz.x, hr.poz.z, Math.max(7, d - 7), d + 10);
    if (!strom) { rezia.dalsi = 2; return; }
    if (!b.g.visible || dist(b, strom) > 12) {          // objavi sa kusok za stromom a docupi k nemu
      const dx = strom.x - hr.poz.x, dz = strom.z - hr.poz.z, l = Math.hypot(dx, dz) || 1;
      const x = strom.x + dx / l * 3, z = strom.z + dz / l * 3;
      postav(b, dobreMiesto(x, z) ? x : strom.x + dx / l * 1.4, dobreMiesto(x, z) ? z : strom.z + dz / l * 1.4);
    }
    b.rola = 'hlavny'; zacniVykuk(b, strom);
  } else if (co === 'obchvat') {                        // jeden vpredu upútava pozornost, druhy ide za chrbat
    const a = Math.atan2(pohlad.x, pohlad.z) + rnd(-0.7, 0.7), r = rnd(14, 19);
    const x = hr.poz.x + Math.sin(a) * r, z = hr.poz.z + Math.cos(a) * r;
    if (!dobreMiesto(x, z)) { rezia.dalsi = 1.5; return; }
    if (!b.g.visible) postav(b, x, z);
    b.rola = 'hlavny'; zacniPozorovat(b, { x, z }); b.vyp = rnd(10, 18); b.reakcia = 'pockaj'; b.limit = rnd(9, 14);
    const druhy = volnyHerec(b);
    if (druhy) {
      const m = druhy.g.visible && dist(druhy, hr.poz) < 35 ? null : miestoMimoPohladu(rnd(16, 24), true);
      if (m) postav(druhy, m.x, m.z);
      if (druhy.g.visible) { druhy.rola = 'boc'; stav(druhy, 'obchadza', 24); }
    }
  } else {
    const m = miestoMimoPohladu(co === 'plizenie' ? d + 4 : d, co === 'plizenie');
    if (!m) { rezia.dalsi = 1.5; return; }
    postav(b, m.x, m.z); b.rola = 'hlavny';
    if (co === 'plizenie') zacniPlizit(b);
    else { zacniPozorovat(b); b.cd = 0; }
  }
  rezia.zjaveni++; rezia.vzdial = Math.max(9, rezia.vzdial * rnd(0.72, 0.9));   // kazde dalsie zjavenie je blizsie
  zapis(`trik: ${co} -> ${b.id}`);
}
function tikRezie(dt, aktivna) {
  rezia.odUtoku += dt;
  rezia.hnevMatky = Math.max(0, rezia.hnevMatky - dt);
  const chraneny = bledi.some(b => b.g.visible && b.svHraca);
  rezia.priSvetle = medzi(rezia.priSvetle + (chraneny ? dt / 150 : -dt / 60));
  if (!aktivna || !hr.pesi) return;
  const s = strach.stavStrachu.strach;
  // ked je hrac pokojny, ticho trva kratsie; ked je vystraseny, dostane viac casu na vydych
  rezia.t -= dt * (rezia.faza === 'pokoj' ? (s < 0.25 ? 1.4 : s > 0.6 ? 0.6 : 1) : 1);
  rezia.dalsi -= dt * (rezia.faza === 'narast' && s > 0.75 ? 0.4 : 1);
  if (rezia.t <= 0) {
    if (rezia.faza === 'pokoj') nastavFazu('narast');
    else if (rezia.faza === 'narast') {
      // nie vzdy pride vrchol: obcas napatie len opadne (hrac nikdy nevie, ci to uz pride)
      if (smiePoUtoku() && Math.random() < 0.55 + s * 0.2) nastavFazu('vrchol'); else nastavFazu(Math.random() < 0.5 ? 'oddych' : 'narast', rnd(15, 35));
    } else if (rezia.faza === 'vrchol') nastavFazu('oddych');
    else { rezia.zjaveni = 0; nastavFazu(Math.random() < 0.75 ? 'pokoj' : 'narast'); }
  }
  if ((rezia.faza === 'narast' || rezia.faza === 'vrchol') && rezia.dalsi <= 0 && !bledi.some(b => b.rola === 'hlavny')) trik();
}
// po prebudeni zmyslov: Bledy, ktory si nieco vsimol, sa podla situacie prida, ide sa pozriet, alebo sa strati
function zareaguj(b, dh) {
  if (b.typ === 'pozorovatel') return;
  const n = b.vnim;
  if (n.vidi && n.podozr >= 1) {
    const hlavny = bledi.find(o => o.rola === 'hlavny');
    if (!hlavny && (rezia.faza !== 'oddych' || b.typ === 'matka') && b.cd <= 0) {
      b.rola = 'hlavny';
      const co = nahodny([['pozoruj', 4], ['vykuk', 2.5], ['plizi', rezia.faza === 'pokoj' ? 0.3 : 1.5 + b.povaha.smelost], ['stuhni', 1.5]]);
      const strom = co === 'vykuk' ? stromBlizko(b.x, b.z, 0, 12) : null;
      if (co === 'plizi') zacniPlizit(b);
      else if (strom) zacniVykuk(b, strom);
      else {
        const a = Math.atan2(b.x - hr.poz.x, b.z - hr.poz.z), d = medzi(dh + rnd(-5, 3), 11, 24);
        zacniPozorovat(b, co === 'stuhni' ? null : { x: hr.poz.x + Math.sin(a) * d, z: hr.poz.z + Math.cos(a) * d });
      }
    } else if (b.stav === 'hliadka' && !b.dev && b.typ !== 'matka') ustup(b, rnd(2, 3.5), rnd(10, 25));   // scenu ma uz niekto iny
  } else if (b.stav === 'hliadka' && n.podozr >= 0.45 && n.pamat && n.pamat.vek < 4 && bledi.filter(o => o.stav === 'patra').length < 2) zacniPatrat(b);
}
function tikBledeho(b, dt) {                            // zmysly a velke rozhodnutia jedneho viditelneho Bledeho
  const dh = dist(b, hr.poz);
  vnimaj(b, dh, dt);
  zmeranieSvetla(b);
  b.dev = Math.max(0, b.dev - dt);
  // vlastne svetlo ho odpudza
  if (b.sv && b.stav !== 'ustup' && b.stav !== 'cuva') {
    stav(b, 'cuva', rnd(1.5, 3.5)); b.odSvetla = b.sv; b.cd = Math.max(b.cd, 4); zvukPri(b, 'cuvanie');
    return;
  }
  // hrac je vo svetle: lovci neutocia, krúzia po okraji
  if (b.svHraca && dh < 30 && ['plizi', 'obchadza', 'patra'].includes(b.stav)) {
    stav(b, 'kruzi', rnd(14, 35)); b.kruhSmer = Math.random() < 0.5 ? -1 : 1; b.kruhD = rnd(0.8, 4);
    return;
  }
  if (b.stav === 'hliadka' || b.stav === 'patra') zareaguj(b, dh);
  // pozorovatel na vyhliadke prezradi hraca ostatnym
  if (b.typ === 'pozorovatel' && b.vnim.vidi && b.vnim.podozr >= 1 && b.cd <= 0) {
    b.cd = rnd(30, 55); zvukPri(b, 'vykuknutie');
    const o = bledi.filter(v => v !== b && v.typ === 'obycajny' && v.stav !== 'mrtvy').sort((p, q) => dist(p, hr.poz) - dist(q, hr.poz))[0];
    if (o) { o.vnim.pamat = { x: hr.poz.x + rnd(-6, 6), z: hr.poz.z + rnd(-6, 6), vek: 0 }; o.vnim.podozr = 0.8; o.t = Math.min(o.t, 2); rezia.t = Math.min(rezia.t, rezia.faza === 'pokoj' ? 8 : rezia.t); zapis(`${b.id} vola ${o.id}`); }
  }
  // na scene byva vacsinou len jeden: ostatni v blizkosti sa nepozorovane stratia
  if (!b.rola && !b.dev && b.typ === 'obycajny' && dh < 24 && !b.vnim.vidnoHracovi && ['hliadka', 'pozoruje', 'kruzi'].includes(b.stav) && bledi.some(o => o.rola === 'hlavny')) schovaj(b, rnd(12, 30));
  // trvalo zaseknuty a nikto sa nepozera: potichu zmizne
  if (b.zasek >= 5 && !b.vnim.vidnoHracovi && b.typ !== 'matka') { zapis(`${b.id} zaseknuty`); schovaj(b, rnd(5, 15)); }
}

// ---------- hlavna aktualizacia ----------
// ctx: { hrac, kamera, noc (bool), cas, pesi }
export function aktualizujBledych(dt, { hrac, kamera, noc, cas, pesi = true }) {
  if (!skupina) return;
  dt = Math.min(dt, 0.1); casHry += dt;
  kamera.getWorldDirection(v3); const l = Math.hypot(v3.x, v3.z) || 1; pohlad.x = v3.x / l; pohlad.z = v3.z / l; kamPoz.x = kamera.position.x; kamPoz.z = kamera.position.z;
  nezranitelny = Math.max(0, nezranitelny - dt);
  if (Math.hypot(kHrac.x, kHrac.z) > 0.2) {          // odhodenie hraca po zasahu
    const nx = hrac.poz.x + kHrac.x * dt, nz = hrac.poz.z + kHrac.z * dt;
    if (sucho(nx, nz)) { hrac.poz.x = nx; hrac.poz.z = nz; }
    const u = Math.exp(-7 * dt); kHrac.x *= u; kHrac.z *= u;
  }
  const zivy = !stavPreziti.mrtvy, zona = hororovaZona(hrac.poz.x, hrac.poz.z);
  const kJask = tichaZatoka.jaskyna.komora;
  hr.poz = hrac.poz; hr.pesi = pesi && zivy;
  const aktivna = nastavenia.ai && noc && zona > 0.15 && zivy;
  if (!aktivna && !bledi.some(b => b.g.visible)) { hr.px = hrac.poz.x; hr.pz = hrac.poz.z; if (!noc && rezia.faza !== 'pokoj') { nastavFazu('pokoj'); rezia.vzdial = 28; rezia.zjaveni = 0; } return; }

  // ----- tik 5x za sekundu: co robi hrac, zmysly, rezia -----
  tikZvysok += dt;
  if (tikZvysok >= TIK) {
    const dtt = tikZvysok; tikZvysok = 0;
    obnovPrekazky();
    const v = Math.hypot(hrac.poz.x - hr.px, hrac.poz.z - hr.pz) / dtt;
    hr.rychlost = v > 20 ? 0 : v; hr.px = hrac.poz.x; hr.pz = hrac.poz.z;     // teleport nerataj
    hr.vJask = hlbkaJaskyne(hrac.poz.x, hrac.poz.y, hrac.poz.z);
    const ohen = najblizsiOhen(hrac.poz.x, hrac.poz.z, 7);
    hr.svieti = horiVRuke() || !!(ohen && hori(ohen)) || horiaceFakle().some(f => Math.hypot(f.x - hrac.poz.x, f.z - hrac.poz.z) < 5);
    for (let i = -1; i <= 1; i++) rezia.pohlady[(sektor(pohlad.x, pohlad.z) + i + 12) % 12] = casHry;
    if (nastavenia.ai) { for (const b of bledi) if (b.g.visible && b.stav !== 'mrtvy') tikBledeho(b, dtt); tikRezie(dtt, aktivna); }
  }

  let strachK = 0;
  for (const b of bledi) {
    const def = b.def, matka = b.typ === 'matka';
    const dh = dist(b, hrac.poz);
    b.t -= dt; b.cd -= dt;
    b.unava = Math.max(0, b.unava - dt / 90);
    b.vnim.pocul = Math.max(0, b.vnim.pocul - dt);
    if (b.vnim.pamat && (b.vnim.pamat.vek += dt) > 45) b.vnim.pamat = null;
    if (b.stav === 'mrtvy') {                        // padne a zmizne, vrati sa o par minut
      b.u = Math.min(1, b.u + dt / 1.2); b.g.rotation.x = -b.u * 1.45;
      if (b.u >= 1) { b.g.rotation.x = 0; b.hp = def.hp; schovaj(b, matka ? 600 : 300); }
      animujB(b, dt, cas); continue;
    }
    const matkaHore = matka && (hr.vJask > 0.1 && dist(hrac.poz, kJask) < 50 || rezia.hnevMatky > 0);
    if (!b.g.visible) {                              // skryty
      // matka a pozorovatelia sa objavuju sami, obycajni aj nahodne hliadkuju daleko od hraca (na scenu ich vola rezia)
      if (aktivna && b.t <= 0 && (!matka || matkaHore)) {
        // matka: ak je hrac priamo pri jej mieste, vylezie z vyklenku; v tme hlbokej jaskyne moze vystupit aj do zorneho pola
        const ciel = matka && dist(hrac.poz, b.domov) < 9 ? b.ukryt : b.domov, d = Math.hypot(ciel.x - hrac.poz.x, ciel.z - hrac.poz.z);
        const volne = matka ? d > 2.5 && (hr.vJask > 0.7 || !(d < 30 && vKuzeli(ciel.x, ciel.z))) : d > 34;
        if (volne) {
          postav(b, ciel.x, ciel.z); b.hd = rnd(-3.14, 3.14); stav(b, 'hliadka'); b.bod = 0; b.cd = rnd(3, 10); b.odvaha = 0; b.hp = Math.max(b.hp, def.hp * 0.6);
          b.povaha = { smelost: Math.random(), zvedavost: Math.random(), trpezlivost: Math.random() };
          b.vnim.podozr = 0; b.vnim.pamat = null;
          if (matka && rezia.hnevMatky > 0) { b.vnim.pamat = { x: hrac.poz.x, z: hrac.poz.z, vek: 0 }; zacniPatrat(b); b.t = rezia.hnevMatky; }
        } else b.t = 3;
      }
      continue;
    }
    if (!nastavenia.ai) { if (b.vynutPoza) { b.poza = b.vynutPoza; b.faza += dt * 5; b.amp = 1; } else pozaStoj(b); animujB(b, dt, cas); continue; }   // vynutPoza = dev/test

    // koniec noci / hrac odisiel: ustup domov a skry sa
    const ukonci = !noc || zona < 0.05 || !zivy || (matka && !matkaHore && dist(hrac.poz, kJask) > 60);
    if (ukonci && !(b.stav === 'ustup' && b.domov_)) { uvolni(b); stav(b, 'ustup', 25); b.domov_ = true; }
    if (b.stav === 'ustup' && b.domov_ && !ukonci) b.domov_ = false;
    // osmelovanie: kym je hrac blizko v noci, pomaly rastie odvaha (blizsie k svetlu)
    if (dh < 35 && zivy) b.odvaha = Math.min(1, b.odvaha + dt / 240);

    const sledujHraca = (r = 2.6) => otocK(b, Math.atan2(hrac.poz.x - b.x, hrac.poz.z - b.z), r, dt);
    const chod = (x, z, v, otoc) => krok(b, x, z, v, dt, cas, otoc);
    const vidiMa = pozorovany(b);
    switch (b.stav) {
      case 'hliadka': {
        const p = b.trasa[b.bod % b.trasa.length];
        if (b.pauza > 0) {                           // len postava, obcas sa pomaly obzrie
          b.pauza -= dt; pozaStoj(b);
          if (b.hladi !== undefined) otocK(b, b.hladi, 0.8, dt);
          if (Math.random() < dt * 0.25) b.hladi = b.hd + rnd(-2.2, 2.2);
        } else {
          b.poza = 'chod';
          const d = chod(p.x, p.z, def.chod * (0.8 + b.povaha.zvedavost * 0.4));
          if (d < 1.5 || b.zasek >= 2) {
            b.zasek = 0; b.hladi = undefined;
            b.pauza = nahodny([[rnd(0.5, 2), 4], [rnd(3, 8), 3], [rnd(10, 20), b.typ === 'pozorovatel' ? 8 : 1]]);
            // niekedy pokracuje, niekedy sa otoci alebo preskoci bod: trasa sa neopakuje rovnako
            b.bod = (b.bod + nahodny([[1, 7], [b.trasa.length - 1, 1.5], [2, 1.5]])) % b.trasa.length;
          } else if (Math.random() < dt * 0.04) b.pauza = rnd(1.5, 6);
        }
        if (b.typ === 'pozorovatel' && (b.vnim.vidi || b.vnim.pocul > 0)) {
          pozaStoj(b); b.pauza = 1; b.hladi = Math.atan2(hrac.poz.x - b.x, hrac.poz.z - b.z); sledujHraca(1.2);
          b.videny = vidiMa && dh < 30 ? b.videny + dt : 0;
          if (b.videny > 2.5) zmizni(b);
        }
        break;
      }
      case 'patra': {
        const n = b.vnim;
        if (!b.ciel) b.ciel = n.pamat ? { x: n.pamat.x, z: n.pamat.z } : null;
        if (n.pocul > 2.8 && n.pamat) { b.ciel = { x: n.pamat.x, z: n.pamat.z }; b.pauza = 0; }   // novy zvuk: zmeni smer
        if (!b.ciel || b.t <= 0) { stav(b, 'hliadka'); break; }
        if (b.pauza > 0) {                            // stoji, pocuva, obzera sa
          b.pauza -= dt; pozaStoj(b); otocK(b, b.hladi, 2.2, dt);
          if (Math.random() < dt * 0.9) b.hladi = b.hd + rnd(-2.5, 2.5);
        } else {
          const rychlo = matka && rezia.hnevMatky > 0 ? 2.4 : 1 + b.povaha.zvedavost * 0.7;
          b.poza = b.povaha.smelost < 0.35 && !matka ? 'plizi' : 'chod';
          if (chod(b.ciel.x, b.ciel.z, def.chod * rychlo) < 1.3 || b.zasek >= 2) {
            if (++b.prehladane > 2 + b.povaha.trpezlivost * 3 && !(matka && rezia.hnevMatky > 0)) { n.pamat = null; stav(b, 'hliadka'); break; }
            // dalsie miesto: okolie poslednej znamej polohy; nahnevana matka tusi, kde si
            const s = matka && rezia.hnevMatky > 0 ? hrac.poz : n.pamat ?? b;
            const a = rnd(0, 6.28), r = rnd(3, 5 + b.prehladane * 2);
            b.ciel = { x: s.x + Math.sin(a) * r, z: s.z + Math.cos(a) * r };
            b.pauza = rnd(0.6, 3.2); b.hladi = b.hd + rnd(-2, 2); b.zasek = 0;
            if (matka && (hr.vJask < 0.1 && rezia.hnevMatky <= 0)) b.ciel = { x: b.domov.x, z: b.domov.z };
          }
        }
        break;
      }
      case 'pozoruje': {
        b.pozT += dt;
        if (b.ciel && dist(b, b.ciel) > 1.5 && b.pozT < 5 && !vidiMa) { b.poza = 'chod'; chod(b.ciel.x, b.ciel.z, def.chod * 1.6); }
        else { b.ciel = null; pozaStoj(b); sledujHraca(1.6); }
        if (vidiMa) { b.videny += dt; b.uvidel = true; } else b.videny = Math.max(0, b.videny - dt * 0.4);
        if (b.pozT < 0.1) b.uvidel = false;
        const prec = b.uvidel && !b.vnim.vidnoHracovi;           // uvidel ho a odvratil zrak
        if (matka) {                                  // matka nemiznie: bud sa vrati k svojmu, alebo zautoci
          if (b.pozT > rnd(1.5, 3) && b.cd <= 0 && dh < 18 && smieUtocit(b, dh)) zacniUtok(b);
          else if (b.pozT > b.vyp) zacniPatrat(b);
          break;
        }
        if (dh < 4.5 || (dh < 9 && b.vnim.vidi && Math.random() < dt * 1.5)) {   // prilis blizko
          if (smieUtocit(b, dh) && b.cd <= 0) zacniUtok(b); else ustup(b, rnd(2, 3.5), rnd(10, 20));
          break;
        }
        if (b.reakcia === 'blik' && b.videny > b.limit) zmizni(b, Math.random() < 0.4);
        else if (b.reakcia === 'pockaj' && ((prec && b.rola !== null) || b.videny > b.limit)) {
          if (prec && !b.vnim.vidnoHracovi) zmizni(b, false); else ustup(b, rnd(2, 3), rnd(8, 18));      // pozries sa znova - a je prec
        } else if (b.reakcia === 'cuvni' && b.videny > b.limit) {
          const strom = stromBlizko(b.x, b.z, 0, 9);
          if (strom && Math.random() < 0.6) zacniVykuk(b, strom); else ustup(b, rnd(2, 3.5), rnd(8, 18));
        } else if (b.reakcia === 'blizsie' && b.videny > 2.5) {           // nezmizne - pomaly kraca k tebe
          b.poza = 'chod'; chod(hrac.poz.x, hrac.poz.z, def.chod * 0.7);
          if (dh < 9) { if (smieUtocit(b, dh) || (rezia.faza === 'vrchol' && smiePoUtoku() && !b.svHraca)) zacniUtok(b); else ustup(b, rnd(2, 3), rnd(10, 20)); }
          else if (b.videny > b.limit + 4) ustup(b, rnd(2, 3), rnd(10, 20));
        } else if (b.pozT > b.vyp && b.cd <= 0) {
          if (b.svHraca) { stav(b, 'kruzi', rnd(12, 30)); b.kruhSmer = Math.random() < 0.5 ? -1 : 1; b.kruhD = rnd(0.8, 4); }
          else {
            const co = nahodny([['plizi', rezia.faza === 'pokoj' ? 0.4 : rezia.faza === 'vrchol' ? 5 : 2], ['zmizni', 2.5], ['este', 1.5], ['vykuk', 1.5]]);
            const strom = co === 'vykuk' ? stromBlizko(hrac.poz.x, hrac.poz.z, 8, Math.max(14, dh)) : null;
            if (co === 'plizi') zacniPlizit(b);
            else if (strom && dist(b, strom) < 14) zacniVykuk(b, strom);
            else if (co === 'este') { b.vyp += rnd(4, 10); b.cd = 1; }
            else if (!b.vnim.vidnoHracovi) zmizni(b); else b.vyp += 3;
          }
        }
        if (b.stav === 'pozoruje' && b.pozT > 38) ustup(b, 3, 10);
        break;
      }
      case 'vykuk': {
        if (!b.strom) { stav(b, 'hliadka'); break; }
        // miesto za kmenom (z pohladu hraca) + kusok bokom, aby bolo vidno hlavu a ruku
        const dx = b.strom.x - hrac.poz.x, dz = b.strom.z - hrac.poz.z, d = Math.hypot(dx, dz) || 1, r = b.strom.r + 0.55;
        const bok = b.strana * 0.5;
        const tx = b.strom.x + dx / d * r - dz / d * bok, tz = b.strom.z + dz / d * r + dx / d * bok;
        const k = Math.hypot(tx - b.x, tz - b.z);
        if (!b.tam && k > 0.8 && b.zasek < 2 && b.t > 18) { b.poza = 'plizi'; chod(tx, tz, def.plizi * 1.3); }
        else {
          if (!b.tam) { b.tam = true; b.pozT = 0; zvukPri(b, 'vykuknutie'); }
          b.poza = 'vykuk'; b.amp = 0;
          if (k > 0.15 && k < 4) chod(tx, tz, 1.5, false);
          b.amp = 0; sledujHraca(4); b.pozT += dt;
        }
        if (vidiMa && b.tam) b.videny += dt; else b.videny = Math.max(0, b.videny - dt * 0.6);
        if (dh < 6) { if (smieUtocit(b, dh)) zacniUtok(b); else ustup(b, rnd(2, 3), rnd(10, 20)); }
        else if (b.videny > b.limit) {                // schova sa: bud uplne zmizne, alebo prebehne k inemu stromu
          const iny = Math.random() < 0.3 ? stromBlizko(b.x, b.z, 3, 10) : null;
          if (iny) zacniVykuk(b, iny); else if (Math.random() < 0.75) zmizni(b); else ustup(b, rnd(1.5, 3), rnd(8, 16));
        } else if (b.tam && b.pozT > b.vyp) {
          const co = nahodny([['plizi', rezia.faza === 'pokoj' ? 0.3 : 3], ['zmizni', 3], ['iny', 2], ['este', 1]]);
          const iny = co === 'iny' ? stromBlizko(b.x, b.z, 3, 12) : null;
          if (co === 'plizi' && !b.svHraca) zacniPlizit(b); else if (iny) zacniVykuk(b, iny);
          else if (co === 'este' || b.vnim.vidnoHracovi) b.vyp += rnd(2, 6); else zmizni(b);
        } else if (b.t <= 0) zmizni(b);
        break;
      }
      case 'obchadza': {                              // oblukom za chrbat, mimo zorneho pola
        if (vidiMa) {                                 // prichyteny: stuhne; ked sa dlho pozeras, stiahne sa
          b.videny += dt; pozaStoj(b, 'plizi'); sledujHraca(4);
          if (b.videny > 1.6) { ustup(b, rnd(2, 3.5), rnd(12, 24)); break; }
        } else {
          const aJa = Math.atan2(b.x - hrac.poz.x, b.z - hrac.poz.z), aZa = Math.atan2(-pohlad.x, -pohlad.z);
          const roz = angRozdiel(aJa, aZa), a = aJa + medzi(roz, -0.7, 0.7);
          const r = medzi(dh - 2, Math.abs(roz) > 0.8 ? 13 : 7, 20);
          b.poza = 'plizi'; chod(hrac.poz.x + Math.sin(a) * r, hrac.poz.z + Math.cos(a) * r, def.plizi * 1.5);
          if (Math.abs(roz) < 0.6 && dh < 13) zacniPlizit(b);
        }
        if (b.stav === 'obchadza' && (b.t <= 0 || !pesi)) ustup(b, 3, 12);
        break;
      }
      case 'plizi': {
        if (vidiMa) {                                 // zmrzne, ked sa naň pozeras
          b.videny += dt; pozaStoj(b, 'plizi'); sledujHraca(4);
          if (b.videny > 2 + b.povaha.smelost * 2.5) {
            if (smieUtocit(b, dh) && dh < 12 && b.cd <= 0 && Math.random() < 0.4 + b.povaha.smelost * 0.4) zacniUtok(b);
            else if (Math.random() < 0.5) ustup(b, rnd(2, 3.5), rnd(8, 18)); else zacniPozorovat(b);
          }
        } else {
          b.videny = Math.max(0, b.videny - dt * 0.5);
          const viem = b.vnim.vidi || b.vnim.pocul > 0 || !b.vnim.pamat || b.vnim.pamat.vek < 4;
          if (!viem) { zacniPatrat(b); break; }        // stratil hraca: ide hladat tam, kde ho naposledy vnimal
          // cielom je miesto za chrbtom hraca, trochu zboku
          const tx = hrac.poz.x - pohlad.x * b.odstup - pohlad.z * b.strana * 2, tz = hrac.poz.z - pohlad.z * b.odstup + pohlad.x * b.strana * 2;
          if (b.pauza > 0) { b.pauza -= dt; pozaStoj(b, 'plizi'); sledujHraca(); }       // nahle zastavenia
          else {
            b.poza = 'plizi'; chod(dh > 14 ? hrac.poz.x : tx, dh > 14 ? hrac.poz.z : tz, def.plizi * (0.75 + b.povaha.smelost * 0.5));
            if (Math.random() < dt * 0.12) b.pauza = rnd(0.5, 2.5);
          }
        }
        if (b.stav !== 'plizi') break;
        if (dh < 11 && b.cd <= 0 && !b.svHraca && smieUtocit(b, dh) && (!vidiMa || dh < 5)) zacniUtok(b);
        else if (dh < 4) ustup(b, rnd(2, 3), rnd(10, 20));       // este nesmie: odskoci do tmy
        else if (b.t <= 0 || !pesi) zacniPozorovat(b);
        break;
      }
      case 'utok': {
        if (b.faz === 'beh') {
          b.poza = 'sprint'; chod(hrac.poz.x, hrac.poz.z, def.sprint * (matka ? 0.85 : 1)); b.amp = 1;
          if (b.svHraca && !matka) { stav(b, 'kruzi', rnd(8, 20)); b.kruhSmer = b.strana; b.kruhD = rnd(0.8, 2.5); break; }
          if (b.fint && dh < 7) { zvukPri(b, 'naprah'); poUtoku(b); zmizni(b, false); break; }
          if (dh < def.dosah + 1.3) { b.faz = 'naprah'; b.fT = rnd(0.45, 0.7) + (matka ? 0.15 : 0); b.fDlzka = b.fT; b.zamknute = false; zvukPri(b, 'naprah'); zapis(`${b.id} naprah ${b.fT.toFixed(2)} s`); }
          else if (b.t <= 0 || b.zasek >= 2) { ustup(b, 2.5, 10); poUtoku(b); }
        } else if (b.faz === 'naprah') {               // VAROVANIE: zastane, zdvihne ruku; smer vypadu zamkne v polovici
          b.fT -= dt; b.poza = 'pazur'; b.amp = 0; b.u = 0.38 * medzi(1 - b.fT / b.fDlzka);
          if (b.fT > b.fDlzka * 0.5) sledujHraca(9);
          else if (!b.zamknute) b.zamknute = true;
          if (b.fT <= 0) { b.faz = 'vypad'; b.u = 0.4; }
        } else {                                       // vypad rovno v zamknutom smere
          b.poza = 'pazur';
          const pred = b.u; b.u += dt / 0.7;
          if (b.u < 0.6 && dh > 1.1) chod(b.x + Math.sin(b.hd) * 4, b.z + Math.cos(b.hd) * 4, 14, false);
          if (!b.trafil && pred < 0.58 && b.u >= 0.58) {
            b.trafil = true;
            const bok = Math.abs(angRozdiel(b.hd, Math.atan2(hrac.poz.x - b.x, hrac.poz.z - b.z)));
            const zasah = dh < def.dosah && (bok < 0.9 || dh < 1.1) && nezranitelny <= 0 && zivy;
            if (zasah) {
              zran(def.dmg * rnd(0.85, 1.15), 'bledy'); nezranitelny = 1.5;
              const ll = dh || 1; kHrac.x = (hrac.poz.x - b.x) / ll * 7; kHrac.z = (hrac.poz.z - b.z) / ll * 7;
              udalost('utok', { x: b.x, y: b.g.position.y + 1.6, z: b.z });
            } else zvukPri(b, 'zmiznutie');
            zapis(`${b.id} ${zasah ? 'ZASAH' : 'minul'} (${dh.toFixed(1)} m)`);
          }
          if (b.u >= 1) { b.unava = Math.min(1, b.unava + 0.7); ustup(b, rnd(2.5, 4), matka ? rnd(10, 18) : rnd(25, 45)); poUtoku(b); }
        }
        break;
      }
      case 'kruzi': {                                 // po okraji hracovho svetla
        const s = b.svHraca;
        if (!s) {                                     // svetlo zhaslo alebo z neho vysiel
          if (smieUtocit(b, dh) && dh < 10 && b.cd <= 0) zacniUtok(b); else zacniPlizit(b);
          break;
        }
        const a = Math.atan2(b.x - s.x, b.z - s.z), r = s.r + b.kruhD;
        if (b.pauza > 0) { b.pauza -= dt; pozaStoj(b, b.povaha.smelost > 0.5 ? 'stoj' : 'plizi'); sledujHraca(); }
        else {
          const na = a + b.kruhSmer * 0.35, tx = s.x + Math.sin(na) * r, tz = s.z + Math.cos(na) * r;
          b.poza = dh < s.r + 2.5 ? 'plizi' : 'chod';
          chod(tx, tz, def.plizi * (0.6 + b.povaha.smelost * 0.5));
          if (b.zasek >= 1) { b.kruhSmer = -b.kruhSmer; b.zasek = 0; }
          if (Math.random() < dt * 0.22) b.pauza = rnd(1, 5);
          if (Math.random() < dt * 0.06) b.kruhSmer = -b.kruhSmer;
          if (Math.random() < dt * 0.1) { b.kruhD = rnd(0.5, 4); if (Math.random() < 0.4) zvukPri(b, 'plizenie'); }
        }
        if (b.t <= 0 || dh > 35) { if (b.vnim.vidnoHracovi) ustup(b, rnd(2, 3.5), rnd(10, 25)); else zmizni(b); }
        break;
      }
      case 'cuva': {
        const s = b.sv ?? b.odSvetla ?? { x: hrac.poz.x, z: hrac.poz.z };
        b.poza = 'cuva';
        const dx = b.x - s.x, dz = b.z - s.z, d = Math.hypot(dx, dz) || 1;
        otocK(b, Math.atan2(-dx, -dz), 6, dt);        // tvarou k svetlu, ide dozadu
        chod(b.x + dx / d * 3, b.z + dz / d * 3, 2.1, false); b.amp = 0.8;
        if (b.zasek >= 3) ustup(b, 2.5, 8);
        else if (b.t <= 0 && !b.sv) {
          if (b.svHraca && Math.random() < 0.65) { stav(b, 'kruzi', rnd(12, 30)); b.kruhSmer = b.strana; b.kruhD = rnd(1, 4); }
          else zacniPozorovat(b);
        } else if (b.t <= -6) ustup(b, rnd(2, 3), 10);
        break;
      }
      case 'ustup': {
        b.poza = 'sprint';
        let tx, tz;
        if (b.domov_) { tx = b.domov.x; tz = b.domov.z; } else if (matka) { tx = b.domov.x; tz = b.domov.z; } else { const ll = dh || 1; tx = b.x + (b.x - hrac.poz.x) / ll * 12; tz = b.z + (b.z - hrac.poz.z) / ll * 12; }
        const k = chod(tx, tz, def.sprint * 0.75); b.amp = 1;
        if (b.domov_) { if (k < 2 || b.t <= 0 || (dh > 22 && !b.vnim.vidnoHracovi) || dh > 60) schovaj(b, rnd(5, 20)); }
        else if (!matka && !b.dev && dh > 9 && !b.vnim.vidnoHracovi) schovaj(b, rnd(8, 22));          // zmizol v tme
        else if (b.t <= 0 || dh > 26) { stav(b, 'hliadka'); pozaStoj(b); }
        break;
      }
    }
    if (b.g.visible) {
      odtlacOdStienJaskyne(b, b.g.position.y);       // Bledy nesmie prejst stenou jaskyne
      if (dh < 22) strachK = Math.max(strachK, (1 - dh / 22) * (b.vnim.vidnoHracovi ? 1 : 0.5));
      animujB(b, dt, cas);
    }
  }
  if (strachK > 0 && zivy) strach.pridajStrach(dt * 0.1 * strachK);
}
function pozaStoj(b, poza = 'stoj') { b.poza = poza; b.amp = 0; }

function animujB(b, dt, t) {
  b.g.position.set(b.x, b.stav === 'mrtvy' || !b.g.visible ? b.g.position.y : yTerenu(b), b.z);
  b.g.rotation.y = b.hd;
  animuj(b.m, { poza: b.stav === 'mrtvy' ? 'mrtvy' : b.poza, faza: b.faza, amp: b.amp, u: Math.min(1, b.u), ph: b.ph }, dt, t);
}
function yTerenu(b) { const y = vyskaTerenu(b.x, b.z); return Number.isFinite(y) ? y : 0; }

function zabi(b) {                                      // smrt Bledeho zobudi Matku
  stav(b, 'mrtvy'); uvolni(b); b.poza = 'mrtvy'; b.hp = 0;
  if (b.typ !== 'matka') {
    rezia.hnevMatky = rnd(70, 110);
    const m = bledi.find(v => v.typ === 'matka');
    if (m && m.stav !== 'mrtvy') {
      m.t = Math.min(m.t, rnd(4, 9)); m.cd = Math.min(m.cd, 5);
      udalost('matka', { x: m.x, y: 2, z: m.z });
      if (m.g.visible) { m.vnim.pamat = { x: hr.poz.x, z: hr.poz.z, vek: 0 }; zacniPatrat(m); m.t = rezia.hnevMatky; }
      zapis('Matka sa nahnevala');
    }
    poUtoku(b);
  }
}

// ---------- zasah hraca (volane z boj.js vedla udriNepriatela) ----------
// vyrati pole zasiahnutych Bledych (maju x, z, g ako nepriatelia -> boj.js im ukaze cislo a iskry)
export function udriBledych(x, z, fx, fz, dmg, o = {}) {
  const dosah = o.dosah ?? 2.3, kuzel = o.kuzel ?? 0.45, out = [];
  for (const b of bledi) {
    if (!b.g.visible || b.stav === 'mrtvy') continue;
    const dx = b.x - x, dz = b.z - z, l = Math.hypot(dx, dz) || 0.001, d = l - 0.3 - b.def.polomer;
    if (d > dosah || (d > 0.5 && (dx * fx + dz * fz) / l < kuzel)) continue;
    out.push({ b, d });
  }
  out.sort((a, c) => a.d - c.d);
  const vyber = (o.vsetkych ? out : out.slice(0, 1)).map(v => v.b);
  for (const b of vyber) {
    b.hp -= dmg; b.odvaha = 0; b.povaha.smelost *= 0.6;
    if (b.hp <= 0) { zabi(b); continue; }
    const utocil = b.stav === 'utok';
    if (b.typ === 'matka' && b.hp > b.def.hp * 0.3 && Math.random() < 0.6) { b.cd = Math.min(b.cd, 2); continue; }   // Matku uder len tak neodplasi
    ustup(b, rnd(2.5, 4), rnd(20, 35));              // uder ho odplasi
    if (utocil) poUtoku(b);
  }
  return vyber;
}

// ---------- dev / konzola ----------
function devPostav(b, hrac, a, vzdialenosti) {
  hr.poz = hrac.poz; obnovPrekazky();
  for (const d of vzdialenosti) {
    const x = hrac.poz.x + Math.sin(a) * d, z = hrac.poz.z + Math.cos(a) * d;
    if (sucho(x, z)) { b.x = x; b.z = z; break; }
  }
  postav(b, b.x, b.z); b.hp = Math.max(b.hp, b.def.hp * 0.5); b.cd = 0; b.domov_ = false; b.dev = 30;
  zacniPozorovat(b); b.reakcia = 'cuvni'; b.limit = 3;
}
export function bledySem(hrac) {                      // najblizsi neaktivny (alebo prvy) Bledy 14 m pred hraca, ide pozorovat
  const b = bledi.find(v => !v.g.visible && v.typ === 'obycajny') ?? bledi.find(v => v.typ === 'obycajny') ?? bledi.find(v => v.typ !== 'matka') ?? bledi[0];
  if (!b) return null;
  for (const o of bledi) if (o.rola === 'hlavny') o.rola = null;
  b.rola = 'hlavny';
  devPostav(b, hrac, Math.atan2(pohlad.x, pohlad.z), [14, 11, 17, 8]);
  return b;
}
export function vykukniSem(hrac) {                    // dev: Bledy vykukne spoza najblizsieho stromu
  const b = bledySem(hrac); if (!b) return null;
  const strom = stromBlizko(hrac.poz.x, hrac.poz.z);
  if (!strom) return null;
  zacniVykuk(b, strom); b.x = strom.x + 2; b.z = strom.z + 2;
  return b;
}
const zaokr = v => Math.round(v * 10) / 10;
export const stavBledych = () => bledi.map(b => ({ id: b.id, stav: b.stav, faz: b.faz, rola: b.rola, viditelny: b.g.visible, hp: Math.round(b.hp), x: zaokr(b.x), z: zaokr(b.z), d: Math.round(dist(b, hr.poz)),
  cd: Math.round(b.cd), odvaha: +b.odvaha.toFixed(2), vidi: b.vnim.vidi, pocuje: b.vnim.pocul > 0, podozr: +b.vnim.podozr.toFixed(2),
  pamat: b.vnim.pamat ? [Math.round(b.vnim.pamat.x), Math.round(b.vnim.pamat.z), Math.round(b.vnim.pamat.vek)] : null, vidnoHracovi: b.vnim.vidnoHracovi, zasek: b.zasek }));
export const stavRezie = () => ({ faza: rezia.faza, t: Math.round(rezia.t), dalsiTrik: Math.round(rezia.dalsi), vzdial: Math.round(rezia.vzdial), zjaveni: rezia.zjaveni,
  odUtoku: Math.round(rezia.odUtoku), priSvetle: +rezia.priSvetle.toFixed(2), hnevMatky: Math.round(rezia.hnevMatky), hrac: { rychlost: zaokr(hr.rychlost), svieti: hr.svieti, vJaskyni: zaokr(hr.vJask) }, zaznam: rezia.zaznam });
// dev panel: hromadne prikazy pre Bledych (akcia: vsetci | matka | utok | faza | schovaj | zabi | lieci)
export function bledyPrikaz(akcia, hrac) {
  const vid = bledi.filter(b => b.g.visible && b.stav !== 'mrtvy');
  if (akcia === 'vsetci') {     // vsetci (okrem matky) do polkruhu pred hraca
    const ini = bledi.filter(b => b.typ !== 'matka' && (!b.g.visible || b.stav === 'mrtvy'));
    ini.forEach((b, i) => {
      if (b.stav === 'mrtvy') b.hp = b.def.hp;
      devPostav(b, hrac, Math.atan2(pohlad.x, pohlad.z) + (i - (ini.length - 1) / 2) * 0.45, [13, 10, 16]);
    });
    return ini.length;
  }
  if (akcia === 'matka') {
    const m = bledi.find(b => b.typ === 'matka'); if (!m) return 0;
    devPostav(m, hrac, Math.atan2(pohlad.x, pohlad.z), [14, 10, 18, 7]);
    rezia.hnevMatky = Math.max(rezia.hnevMatky, 60);
    return 1;
  }
  if (akcia === 'utok') {       // najblizsi viditelny Bledy hned zautoci
    const b = vid.sort((p, q) => dist(p, hrac.poz) - dist(q, hrac.poz))[0]; if (!b) return 0;
    b.cd = 0; b.dev = 30; b.strom = null; zacniUtok(b);
    return 1;
  }
  if (akcia === 'faza') { const p = ['pokoj', 'narast', 'vrchol', 'oddych']; nastavFazu(p[(p.indexOf(rezia.faza) + 1) % 4]); if (rezia.faza === 'vrchol') rezia.odUtoku = 999; return 1; }
  if (akcia === 'schovaj') { for (const b of vid) schovaj(b, 60); return vid.length; }
  if (akcia === 'zabi') { for (const b of vid) zabi(b); return vid.length; }
  if (akcia === 'lieci') { for (const b of bledi) b.hp = b.def.hp; return bledi.length; }
  return 0;
}
// prehlad pre dev panel: rezia + co kazdy viditelny vnima
export function bledyPrehlad() {
  const skryti = bledi.filter(b => !b.g.visible).length;
  const riadky = bledi.filter(b => b.g.visible).map(b => {
    const n = b.vnim;
    return `${b.id}: ${b.stav}${b.faz ? '/' + b.faz : ''}${b.rola ? ' [' + b.rola + ']' : ''} ${Math.round(dist(b, hr.poz))} m${n.vidi ? ' 👁vidí' : ''}${n.pocul > 0 ? ' 👂počuje' : ''} ?${n.podozr.toFixed(1)}${n.pamat ? ' 🧠' + Math.round(n.pamat.vek) + ' s' : ''}${n.vidnoHracovi ? ' (vidíš ho)' : ''}`;
  });
  return `Réžia: ${rezia.faza} ${Math.round(rezia.t)} s · ďalší trik ${Math.max(0, Math.round(rezia.dalsi))} s · vzdial. ${Math.round(rezia.vzdial)} m · od útoku ${Math.round(Math.min(999, rezia.odUtoku))} s · pri svetle ${rezia.priSvetle.toFixed(1)}${rezia.hnevMatky ? ' · hnev Matky ' + Math.round(rezia.hnevMatky) + ' s' : ''} · skrytí ${skryti}${nastavenia.ai ? '' : ' · AI vypnutá'}\n${riadky.join('\n')}`;
}
