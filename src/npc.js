// NPC: bublinky s krátkymi vetami, menu na E pri priateľskom NPC a zajatí námorníci.
// Námorník: klietka (prosí) -> kľúč / páčenie -> beží do zbrojnice (žiadne teleporty) -> vezme šabľu / pištoľ -> nasleduje hráča
// a bojuje s pirátmi (piráti útočia aj na neho) -> padnutý je 'raneny' (leží, hráč ho zdvihne na E) -> na lodi 'posadka'.
// Povely na E: za mnou / čakaj tu. Stavy: klietka, zbrojnica, nasleduje, caka, raneny, posadka.
import * as THREE from 'three';
import { vytvorCloveka } from './ludia.js';
import { PEVNOST, vidno } from './pevnost.js';
import { DELA_Z, PIRAT as LOD_STAT } from './lod_piratska.js';
import { stlacene, spotrebuj, drziE } from './vstup.js';
import { pocet, odober, pridaj, vykresli } from './inventar.js';
import { PREDMETY } from './obsah/predmety.js';
import { zvuky } from './zvuk.js';
import { NAMORNICI, NAMORNIK, PACENIE, VETY } from './obsah/pirati.js';
import { chodK, otoc } from './pirati_zmysly.js';
import { zoberZoStojana } from './osada_veci.js';

let S = null;                                       // { scena, kamera, oznam, hrac, zamkni, opravLod() }
export const vyber = a => a[Math.floor(Math.random() * a.length)];

// ---------- bublinky ----------
const bubliny = [];                                 // { kto, el, t, vyska }
const v3 = new THREE.Vector3();
export function povedz(kto, text, trvanie = 3.2, zla = false) {
  const g = kto.c?.g ?? kto.g;
  if (!S || !g) return;
  let b = bubliny.find(x => x.kto === kto);
  if (!b) {
    if (bubliny.length >= 5) zrusBublinu(0);
    const el = document.createElement('div');
    document.body.appendChild(el);
    bubliny.push(b = { kto, el });
  }
  b.el.className = 'bublina' + (zla ? ' zla' : '');
  b.el.textContent = text; b.t = trvanie;
}
function zrusBublinu(i) { bubliny[i].el.remove(); bubliny.splice(i, 1); }
function aktualizujBubliny(dt) {
  for (let i = bubliny.length - 1; i >= 0; i--) {
    const b = bubliny[i], g = b.kto.c?.g ?? b.kto.g;
    b.t -= dt;
    if (b.t <= 0 || !g?.parent) { zrusBublinu(i); continue; }
    g.getWorldPosition(v3); v3.y += 2.25;
    const d = v3.distanceTo(S.kamera.position);
    v3.project(S.kamera);
    const vidno = v3.z < 1 && d < 34 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
    b.el.style.display = vidno ? '' : 'none';
    b.el.style.left = (v3.x * 0.5 + 0.5) * innerWidth + 'px';
    b.el.style.top = (-v3.y * 0.5 + 0.5) * innerHeight + 'px';
    b.el.style.opacity = Math.min(1, b.t * 3);
  }
}

// ---------- menu priatelskeho NPC ----------
let menu = null, menuNpc = null;
const OBCHOD = [
  { za: ['zlata_minca', 1], co: ['delova_gula', 10] },
  { za: ['perla', 1], co: ['sipka_spanok', 8] },
  { za: ['zlata_minca', 2], co: ['sipka_jed', 8] },
];
export const jeNpcMenu = () => !!menuNpc;
export function zavriNpcMenu(zamkni = true) {
  if (!menuNpc) return false;
  menuNpc = null; menu.hidden = true;
  if (zamkni) S.zamkni();
  return true;
}
function otvorMenu(npc, strana = 'hlavne', odpoved = '') {
  menuNpc = npc; menu.hidden = false;
  const P = id => PREDMETY[id]?.meno ?? id;
  const tlacidla = strana === 'obchod'
    ? [...OBCHOD.map((o, i) => [`o${i}`, `${o.co[1]}× ${P(o.co[0])} za ${o.za[1]}× ${P(o.za[0])}`]), ['spat', '← Späť']]
    : [['rada', 'Rada'], ['obchod', 'Obchod'], ['oprava', 'Oprava lode (4× drevo)'], ['koniec', 'Zbohom (E)']];
  menu.innerHTML = `<h4>${npc.meno}</h4><p>${odpoved}</p>` + tlacidla.map(([a, t]) => `<button data-a="${a}">${t}</button>`).join('');
}
function akciaMenu(a) {
  const n = menuNpc;
  if (!n) return;
  if (a === 'koniec') return zavriNpcMenu();
  if (a === 'spat') return otvorMenu(n);
  if (a === 'obchod') return otvorMenu(n, 'obchod', 'Čo to bude?');
  if (a === 'rada') return otvorMenu(n, 'hlavne', vyber(VETY.rady));
  if (a === 'oprava') return otvorMenu(n, 'hlavne', S.opravLod());
  const o = OBCHOD[+a.slice(1)];
  if (pocet(o.za[0]) < o.za[1]) return otvorMenu(n, 'obchod', 'Na to nemáš.');
  odober(o.za[0], o.za[1]);
  const zvysok = pridaj(o.co[0], o.co[1]);
  vykresli(); zvuky.zober();
  otvorMenu(n, 'obchod', zvysok ? 'Batoh máš plný.' : 'Platí!');
}

export function initNpc(sluzby) {
  S = sluzby;
  menu = document.createElement('div');
  menu.id = 'npc-menu'; menu.hidden = true;
  menu.addEventListener('click', e => { const a = e.target.dataset?.a; if (a) akciaMenu(a); });
  document.body.appendChild(menu);
  pasik = document.createElement('div');
  pasik.id = 'pacenie'; pasik.hidden = true; pasik.innerHTML = '<b></b>';
  document.body.appendChild(pasik);
}

// ---------- namornici ----------
export const namornici = NAMORNICI.map((d, i) => ({
  i, meno: d.meno, def: d, stav: 'klietka', c: null, poz: { x: 0, y: 0, z: 0 }, hd: 0, nav: null, t: 0, hovor: 3 + i * 4,
  hp: NAMORNIK.hp, maxHp: NAMORNIK.hp, zbran: null, cd: 0, akcia: null, vonku: false, stoji: 0,
  kluce: { has: z => z === 'zbrojnica' || z === 'cely' || z === 'kapitan' },     // oslobodení vedia, kde visia kľúče; bránu citadely otvárajú pákou
}));
let pasik = null, pacenie = 0, pacena = -1, hlukPacenia = 0, cas = 0;

export const volni = () => namornici.filter(n => n.stav === 'posadka').length;
// namornici pripraveni k odplavbe (nasleduju / cakaju) v okruhu r m od bodu
export const pripraveni = (x, z, r) => namornici.filter(n => (n.stav === 'nasleduje' || n.stav === 'caka') && Math.hypot(n.poz.x - x, n.poz.z - z) < r).length;
// ciele pre pirátov: namornici, ktorych mozu napadnut
export const cieleNamornici = () => namornici.filter(n => n.c && (n.stav === 'zbrojnica' || n.stav === 'nasleduje' || n.stav === 'caka'));

// zbrojnica: PEVNOST.zbrojnica.bod | PEVNOST.zbrojnica {x,y,z} | (fallback) prva truhlica
export function zbrojnicaBod() {
  const z = PEVNOST.zbrojnica;
  return z?.bod ?? (z && z.x !== undefined ? z : null) ?? PEVNOST.truhly[0];
}
const miestoVKlietke = i => { const k = PEVNOST.klietky[i]; return { x: k.x, y: k.y + 0.08, z: k.z }; };
const pozPriZbrojnici = i => { const b = zbrojnicaBod(); return { x: b.x + (i - 1.5) * 0.9, y: b.y, z: b.z + 1 }; };

export function oslobod(i, hned = false) {
  const n = namornici[i];
  if (!n || n.stav !== 'klietka') return false;
  PEVNOST.klietky[i].otvor();
  n.stav = 'zbrojnica'; n.t = 0; n.nav = null; n.vonku = false;
  if (hned) { Object.assign(n.poz, pozPriZbrojnici(i)); vyzbroj(n, true); }   // len dev: bez cesty
  povedz(n, vyber(VETY.volny));
  zvuky.cink();
  dispatchEvent(new CustomEvent('lov', { detail: { typ: 'pevnost', id: 'oslobod' } }));   // uloha v Denniku
  return true;
}
// zbrane: strelná zo stojana v zbrojnici (len ak tam ešte nejaká je), inak šabľa zo steny
function vyzbroj(n, ticho = false) {
  n.zbran = zoberZoStojana(n.poz.x, n.poz.z, 10) ?? 'sabla';
  n.c?.drz(n.zbran);
  n.stav = 'nasleduje'; n.nav = null; n.hp = Math.max(n.hp, n.maxHp * 0.7);
  if (!ticho) { povedz(n, vyber(VETY.namorniciZbroj)); zvuky.cink(); }
}

function vytvor(n) {
  if (n.c) return;
  n.c = vytvorCloveka({ druh: 'namornik', variant: n.def.variant });
  if (!n.c) return;
  if (n.stav === 'klietka') { Object.assign(n.poz, miestoVKlietke(n.i)); n.hd = Math.atan2(PEVNOST.klietky[n.i].dvere.x - n.poz.x, PEVNOST.klietky[n.i].dvere.z - n.poz.z); }
  else if (!n.poz.x) Object.assign(n.poz, pozPriZbrojnici(n.i));
  if (n.zbran) n.c.drz(n.zbran);
  if (n.stav === 'raneny') { n.c.hraj('smrt', { slucka: false }); n.c.aktualizuj(9); }
  S.scena.add(n.c.g);
}
function zrus(n) { n.c?.zrus(); n.c = null; n.lod = null; n.akcia = null; }

// zranenie namornika (od pirata): padnuty je len zraneny
export function zranNamornika(n, dmg) {
  if (n.stav === 'raneny' || n.stav === 'klietka' || n.stav === 'posadka' || !n.c) return;
  n.hp -= dmg; n.c.mat.emissive?.setScalar(0.5); n.blik = 0.15;
  if (n.hp <= 0) {
    n.hp = 0; n.stav = 'raneny'; n.akcia = null; n.nav = null;
    n.c.hraj('smrt', { slucka: false, prechod: 0.15 });
    povedz(n, vyber(VETY.namorniciZran), 3, true);
    S.oznam(`${n.meno} je zranený! Zdvihni ho (E).`);
  } else if (Math.random() < 0.25) povedz(n, vyber(VETY.namorniciBoj), 2, true);
}

// na ukradnutu lod nastupia tí, čo su pri nej: stanu si k delam
export function naPalubuLode(lod) {
  let pocetNa = 0;
  namornici.forEach(n => {
    if (!(n.stav === 'nasleduje' || n.stav === 'caka') || Math.hypot(n.poz.x - lod.poz.x, n.poz.z - lod.poz.y) > 40) return;
    n.stav = 'posadka'; n.nav = null; pocetNa++;
    zrus(n); vytvor(n);
    pripniNaLod(n, lod);
  });
  lod.posadkaNamornikov = volni();
  return pocetNa;
}
function pripniNaLod(n, lod) {
  if (!n.c || n.lod === lod) return;
  const strana = n.i % 2 ? 1 : -1;
  lod.model.add(n.c.g);
  n.c.g.position.set(strana * 1.15, LOD_STAT.paluba.y, DELA_Z[1 + (n.i >> 1)] + 0.75);
  n.c.g.rotation.y = strana * Math.PI / 2;
  n.lod = lod;
}

// chôdza po ceste; zavretá brána: otvoria ju pákou
function chodN(n, ciel, rychlost, dt, o) {
  let zostava = chodK(n, 'pevnost', ciel, rychlost, dt, cas);
  if (zostava === Infinity && PEVNOST.brana.stav === 'zavreta') {
    const paka = PEVNOST.brana.paka;
    zostava = chodK(n, 'pevnost', paka, rychlost, dt, cas);
    if (Math.hypot(paka.x - n.poz.x, paka.z - n.poz.z) < 1.8) { PEVNOST.brana.otvor(); S.oznam(`${n.meno} otvoril bránu`); o.hluk(paka.x, paka.z, 20); n.nav = null; }
  }
  return zostava;
}
function bezi(n, rychlost) { n.c.hraj(rychlost > 3 ? 'beh' : 'chodza', { rychlost: rychlost / (rychlost > 3 ? 3.3 : 1.14) }); }

// najblizsi pirat, ktoreho ma zmysel napadnut
function najblizsiPirat(n, dosah) {
  let naj = null, nd = dosah;
  for (const p of S.piraty()) {
    if (!(p.stav === 'boj' || p.stav === 'hlada' || p.stav === 'podozrenie' || PEVNOST.poplach)) continue;
    const d = Math.hypot(p.x - n.poz.x, p.z - n.poz.z);
    if (d < nd && Math.abs(p.poz.y - n.poz.y) < 2.2) { nd = d; naj = p; }
  }
  return naj;
}

function bojujN(n, p, dt, o) {
  const d = Math.hypot(p.x - n.poz.x, p.z - n.poz.z), c = n.c;
  const smer = Math.atan2(p.x - n.poz.x, p.z - n.poz.z);
  if (n.akcia) { n.hd = otoc(n.hd, smer, 8 * dt); return; }
  if (n.hovor <= 0 && Math.random() < 0.02) { n.hovor = 10; povedz(n, vyber(VETY.namorniciBoj), 2.2, true); }
  if (n.zbran === 'pistol' || n.zbran === 'musketa') {
    const Z = NAMORNIK[n.zbran];
    if (d < 4) { chodN(n, { x: n.poz.x - Math.sin(smer) * 6, y: n.poz.y, z: n.poz.z - Math.cos(smer) * 6 }, NAMORNIK.beh * 0.8, dt, o); bezi(n, 3.5); return; }
    if (d > Z.dosah || !vidno({ x: n.poz.x, y: n.poz.y + 1.4, z: n.poz.z }, { x: p.x, y: p.poz.y + 1.2, z: p.z })) { chodN(n, p.poz, NAMORNIK.beh, dt, o); bezi(n, NAMORNIK.beh); return; }
    n.hd = otoc(n.hd, smer, 8 * dt); c.hraj('strehu');
    if (n.cd <= 0) { c.hraj('vystrel', { slucka: false, znova: true }); n.akcia = { t: 1.2, zasah: 0.8, typ: 'strela', p }; n.cd = Z.nabijanie; }
    return;
  }
  const Z = NAMORNIK.sabla;
  if (d > Z.dosah - 0.2) { chodN(n, p.poz, NAMORNIK.beh, dt, o); bezi(n, NAMORNIK.beh); return; }
  n.hd = otoc(n.hd, smer, 8 * dt); c.hraj('strehu');
  if (n.cd <= 0) { c.hraj(Math.random() < 0.5 ? 'sek_1' : 'sek_2', { slucka: false, znova: true, prechod: 0.1 }); n.akcia = { t: 0.9, zasah: 0.44, typ: 'sek', p }; n.cd = Z.pauza + Math.random() * 0.6; }
}
function akciaN(n, dt, o) {
  const a = n.akcia, pred = a.t;
  a.t -= dt;
  if (a.zasah >= 0 && pred > a.zasah && a.t <= a.zasah) {
    const p = a.p, dx = p.x - n.poz.x, dz = p.z - n.poz.z, d = Math.hypot(dx, dz) || 1;
    if (a.typ === 'sek') { if (!p.mrtvy && d < NAMORNIK.sabla.dosah + 0.5) S.zasahPirata(p, dx / d, dz / d, NAMORNIK.sabla.dmg, n); }
    else {
      zvuky.delo?.(0.2, 0.5); o.hluk(n.poz.x, n.poz.z, 18, 'vystrel');
      if (!p.mrtvy && Math.random() < 0.7 - d * 0.02) S.zasahPirata(p, dx / d, dz / d, NAMORNIK[n.zbran]?.dmg ?? NAMORNIK.pistol.dmg, n);
    }
  }
  if (a.t <= 0) n.akcia = null;
}

// kazdy snimok; vrati text napovedy alebo null.
// o = { cas, pesi, blizko, lod (ukradnuta), kluc, hluk(x, z, dosah), kotvisko ({x,y,z} | null: namornici brania moste) }
export function aktualizujNpc(dt, o) {
  cas = o.cas;
  aktualizujBubliny(dt);
  const h = S.hrac.poz;
  let napoveda = null, paci = false;
  if (menuNpc && (stlacene('KeyE') || stlacene('Escape') || Math.hypot(menuNpc.c.g.getWorldPosition(v3).x - h.x, v3.z - h.z) > 5)) { zavriNpcMenu(); spotrebuj('KeyE'); }

  for (const n of namornici) {
    if (n.stav === 'obeta' || n.stav === 'obetovany') { if (n.c) zrus(n); continue; }   // E: v člne kapitána / v Kotle
    const naLodi = n.stav === 'posadka';
    const blizko = naLodi ? o.lod && Math.hypot(o.lod.poz.x - h.x, o.lod.poz.y - h.z) < 250 : o.blizko;
    if (!blizko) { if (n.c) zrus(n); continue; }
    vytvor(n);
    if (!n.c) continue;
    const c = n.c;
    n.hovor -= dt;
    if (n.cd > 0) n.cd -= dt;
    if (n.blik > 0) { n.blik -= dt; if (n.blik <= 0) c.mat.emissive?.setScalar(0); }

    if (naLodi) {
      if (o.lod) pripniNaLod(n, o.lod);
      const strana = n.i % 2 ? 1 : -1, nabija = o.lod?.nabijanie?.[strana] > 0;
      c.hraj(nabija ? 'nabijanie_dela' : 'stoj');
    } else {
      if (n.stav === 'klietka') {
        const d = Math.hypot(n.poz.x - h.x, n.poz.z - h.z);
        if (n.hovor <= 0 && d < 20) { n.hovor = 7 + Math.random() * 8; povedz(n, vyber(VETY.klietka)); c.hraj('mavnutie', { znova: true, potom: 'stoj' }); }
        if (c.klip !== 'mavnutie') c.hraj(d < 12 ? 'stoj' : 'sedenie');
        if (d < 12) n.hd = otoc(n.hd, Math.atan2(h.x - n.poz.x, h.z - n.poz.z), 3 * dt);
        // otvorenie klietky
        const k = PEVNOST.klietky[n.i];
        if (o.pesi && Math.hypot(k.dvere.x - h.x, k.dvere.z - h.z) < 1.8 && Math.abs(k.dvere.y - h.y) < 1.5) {
          if (o.kluc) {
            napoveda = `<kbd>E</kbd> odomknúť klietku (${n.meno})`;
            if (stlacene('KeyE')) { spotrebuj('KeyE'); oslobod(n.i); napoveda = null; }
          } else {
            napoveda = '<kbd>drž E</kbd> vypáčiť zámok (kľúč má kapitán)';
            if (drziE()) {
              spotrebuj('KeyE'); paci = true;
              if (pacena !== n.i) { pacena = n.i; pacenie = 0; }
              pacenie += dt / PACENIE;
              if ((hlukPacenia -= dt) <= 0) { hlukPacenia = 0.8; zvuky.cvak(); o.hluk(h.x, h.z, 7); }
              if (pacenie >= 1) { pacenie = 0; oslobod(n.i); S.oznam('🔓 Zámok povolil'); napoveda = null; }
            }
          }
        }
      } else if (n.stav === 'zbrojnica') {                                      // bezi do zbrojnice po zbrane
        n.t += dt;
        const k = PEVNOST.klietky[n.i], b = zbrojnicaBod();
        let ciel = b;
        if (!n.vonku) { ciel = k.dvere; if (Math.hypot(ciel.x - n.poz.x, ciel.z - n.poz.z) < 0.6) n.vonku = true; }
        const zostava = chodN(n, ciel, NAMORNIK.beh * 0.9, dt, o);
        if (!n.vonku && zostava === Infinity) n.vonku = true;
        bezi(n, NAMORNIK.beh * 0.9);
        if (n.vonku) vyzbroj(n);                                                 // šabľu berie hneď vo väzení (cez citadelu do zbrojnice by neozbrojený neprebehol)
      } else if (n.stav === 'raneny') {
        if (c.klip !== 'smrt') c.hraj('smrt', { slucka: false });
        if (o.pesi !== false && Math.hypot(n.poz.x - h.x, n.poz.z - h.z) < 1.9 && Math.abs(n.poz.y - h.y) < 1.5 && !napoveda) {
          napoveda = `<kbd>E</kbd> zdvihnúť zraneného: ${n.meno}`;
          if (stlacene('KeyE')) { spotrebuj('KeyE'); n.hp = n.maxHp * 0.5; n.stav = 'nasleduje'; n.nav = null; c.hraj('stoj'); povedz(n, 'Vďaka! Idem ďalej.', 2.6); napoveda = null; }
        }
      } else {                                                                   // nasleduje / caka
        if (n.akcia) akciaN(n, dt, o);
        const nep = n.zbran ? najblizsiPirat(n, n.stav === 'caka' ? NAMORNIK.caka : NAMORNIK.detekcia) : null;
        if (nep) bojujN(n, nep, dt, o);
        else if (!n.akcia) {
          const kot = o.kotvisko, kotva = kot ?? h;
          const d = Math.hypot(n.poz.x - kotva.x, n.poz.z - kotva.z);
          if (n.stav === 'nasleduje' && (o.pesi || kot) && d > NAMORNIK.odstup + 1) {
            const a = Math.atan2(n.poz.z - kotva.z, n.poz.x - kotva.x) + (n.i - 1.5) * 0.3, beh = d > 9, v = beh ? NAMORNIK.beh : 2.8;
            const r = cas < (n.rovno ?? 0) ? 0 : NAMORNIK.odstup;                   // miesto v kruhu okolo hráča môže byť vo vode (mólo): potom rovno k nemu
            if (chodN(n, { x: kotva.x + Math.cos(a) * r, y: kotva.y, z: kotva.z + Math.sin(a) * r }, v, dt, o) === Infinity && r) { n.rovno = cas + 10; n.nav = null; }
            bezi(n, v);
          } else {
            c.hraj('stoj');
            if (n.stav === 'caka' || kot) n.hd = otoc(n.hd, Math.atan2(h.x - n.poz.x, h.z - n.poz.z) + (kot ? Math.PI : 0), 2 * dt);
            if (n.hovor <= 0 && d < 14) { n.hovor = 14 + Math.random() * 12; povedz(n, vyber(VETY.caka)); }
          }
        }
        // povel na E: za mnou / cakaj tu
        if (!napoveda && !menuNpc && o.pesi !== false && Math.hypot(n.poz.x - h.x, n.poz.z - h.z) < 1.9 && Math.abs(n.poz.y - h.y) < 1.5) {
          napoveda = `<kbd>E</kbd> ${n.meno}: ${n.stav === 'caka' ? 'za mnou' : 'čakaj tu'}`;
          if (stlacene('KeyE')) {
            spotrebuj('KeyE'); napoveda = null;
            n.stav = n.stav === 'caka' ? 'nasleduje' : 'caka'; n.nav = null;
            povedz(n, vyber(n.stav === 'caka' ? VETY.namorniciCaka : VETY.namorniciZa), 2.4);
          }
        }
      }
      c.g.position.set(n.poz.x, n.poz.y, n.poz.z);
      c.g.rotation.y = n.hd;
    }
    c.aktualizuj(dt);

    // priatelsky NPC na lodi: menu na E
    if (naLodi && o.pesi !== false && !napoveda && !menuNpc) {
      c.g.getWorldPosition(v3);
      if (Math.hypot(v3.x - h.x, v3.z - h.z) < 1.9 && Math.abs(v3.y - h.y) < 1.5) {
        napoveda = `<kbd>E</kbd> porozprávať sa: ${n.meno}`;
        if (stlacene('KeyE')) { spotrebuj('KeyE'); document.exitPointerLock(); otvorMenu(n, 'hlavne', vyber(VETY.caka)); }
      }
    }
    if (naLodi && n.hovor <= 0 && o.lod && Math.hypot(o.lod.poz.x - h.x, o.lod.poz.y - h.z) < 12) { n.hovor = 14 + Math.random() * 20; povedz(n, vyber(VETY.lod)); }
  }
  if (!paci && pacenie > 0) pacenie = Math.max(0, pacenie - dt * 0.6);
  pasik.hidden = !(pacenie > 0.02);
  pasik.firstChild.style.width = Math.min(1, pacenie) * 100 + '%';
  return napoveda;
}

// ulozenie: klietka | posadka | raneny | nasleduje (vsetko ostatne); stare 'caka' / 'bezi' sa nacita ako 'nasleduje'
// za stavom je poloha ('nasleduje|x|y|z'), aby sa po načítaní neobjavili v citadele
export const ulozNpc = () => namornici.map(n => (n.stav === 'klietka' || n.stav === 'posadka' || n.stav === 'raneny' || n.stav === 'obetovany' ? n.stav : n.stav === 'obeta' ? 'klietka' : 'nasleduje')
  + (n.poz.x && !['klietka', 'obeta', 'obetovany', 'posadka'].includes(n.stav) ? '|' + [n.poz.x, n.poz.y, n.poz.z].map(v => v.toFixed(1)).join('|') : ''));   // E: obeta
export function nacitajNpc(u) {
  (u || []).forEach((zapis, i) => {
    const [stav, x, y, z] = zapis.split('|');
    const n = namornici[i];
    if (!n || stav === 'klietka') return;
    if (stav === 'obetovany') { n.stav = stav; return; }   // E:
    PEVNOST.klietky[i].otvor();
    n.stav = stav === 'posadka' || stav === 'raneny' ? stav : 'nasleduje';
    n.zbran = n.zbran ?? NAMORNIK.zbrane[i % NAMORNIK.zbrane.length];
    if (n.stav === 'raneny') n.hp = 0;
    Object.assign(n.poz, z ? { x: +x, y: +y, z: +z } : pozPriZbrojnici(i));
  });
}
export const stavNpc = () => namornici.map(n => ({ meno: n.meno, stav: n.stav, hp: Math.round(n.hp), zbran: n.zbran, poz: n.c ? [n.poz.x, n.poz.y, n.poz.z].map(Math.round) : null }));
