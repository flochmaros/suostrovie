// NPC: bublinky s krátkymi vetami, menu na E pri priateľskom NPC a zajatí námorníci
// (v klietke prosia o pomoc -> kľúč alebo páčenie -> bežia k lodi -> posádka na ukradnutej lodi).
import * as THREE from 'three';
import { vytvorCloveka } from './ludia.js';
import { PEVNOST } from './pevnost.js';
import { DELA_Z, PIRAT as LOD_STAT } from './lod_piratska.js';
import { klavesy, stlacene, spotrebuj } from './vstup.js';
import { pocet, odober, pridaj, vykresli } from './inventar.js';
import { PREDMETY } from './obsah/predmety.js';
import { zvuky } from './zvuk.js';
import { NAMORNICI, PACENIE, VETY } from './obsah/pirati.js';
import { chodK, otoc, svet } from './pirati_zmysly.js';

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
export const namornici = NAMORNICI.map((d, i) => ({ i, meno: d.meno, def: d, stav: 'klietka', c: null, poz: { x: 0, y: 0, z: 0 }, hd: 0, nav: null, t: 0, hovor: 3 + i * 4 }));
let pasik = null, pacenie = 0, pacena = -1, hlukPacenia = 0;

export const volni = () => namornici.filter(n => n.stav !== 'klietka').length;

export function oslobod(i, hned = false) {
  const n = namornici[i];
  if (!n || n.stav !== 'klietka') return false;
  PEVNOST.klietky[i].otvor();
  n.stav = hned ? 'caka' : 'bezi'; n.t = 0; n.nav = null; n.vonku = false;
  if (hned) Object.assign(n.poz, miestoPriLodi(i));
  povedz(n, vyber(VETY.volny));
  zvuky.cink();
  dispatchEvent(new CustomEvent('lov', { detail: { typ: 'pevnost', id: 'oslobod' } }));   // uloha v Denniku
  return true;
}

const miestoPriLodi = i => svet('pevnost', -0.3 + (i % 2) * 0.9, 120 + i * 2, 1.8);
const miestoVKlietke = i => { const k = PEVNOST.klietky[i]; return { x: k.x, y: k.y + 0.08, z: k.z }; };

function vytvor(n) {
  if (n.c) return;
  n.c = vytvorCloveka({ druh: 'namornik', variant: n.def.variant });
  if (!n.c) return;
  if (n.stav === 'klietka') { Object.assign(n.poz, miestoVKlietke(n.i)); n.hd = Math.atan2(PEVNOST.klietky[n.i].dvere.x - n.poz.x, PEVNOST.klietky[n.i].dvere.z - n.poz.z); }
  else if (n.stav === 'bezi' || n.stav === 'caka') { if (!n.poz.x) Object.assign(n.poz, miestoPriLodi(n.i)); }
  S.scena.add(n.c.g);
}
function zrus(n) { n.c?.zrus(); n.c = null; n.lod = null; }

// namornici nastupia na ukradnutu lod: stanu si k delam
export function naPalubuLode(lod) {
  namornici.forEach(n => {
    if (n.stav === 'klietka') return;
    n.stav = 'posadka'; n.nav = null;
    zrus(n); vytvor(n);
    pripniNaLod(n, lod);
  });
  lod.posadkaNamornikov = volni();
}
function pripniNaLod(n, lod) {
  if (!n.c || n.lod === lod) return;
  const strana = n.i % 2 ? 1 : -1;
  lod.model.add(n.c.g);
  n.c.g.position.set(strana * 1.15, LOD_STAT.paluba.y, DELA_Z[1 + (n.i >> 1)] + 0.75);
  n.c.g.rotation.y = strana * Math.PI / 2;
  n.lod = lod;
}

// kazdy snimok; vrati text napovedy alebo null. o = { cas, pesi, blizko, lod (ukradnuta), kluc, hluk(x, z, dosah) }
export function aktualizujNpc(dt, o) {
  aktualizujBubliny(dt);
  const h = S.hrac.poz;
  let napoveda = null, paci = false;
  if (menuNpc && (stlacene('KeyE') || stlacene('Escape') || Math.hypot(menuNpc.c.g.getWorldPosition(v3).x - h.x, v3.z - h.z) > 5)) { zavriNpcMenu(); spotrebuj('KeyE'); }

  for (const n of namornici) {
    if (n.stav === 'caka' && o.lod) { n.stav = 'posadka'; zrus(n); }   // neskor oslobodeny sa prida k posadke
    const naLodi = n.stav === 'posadka';
    const blizko = naLodi ? o.lod && Math.hypot(o.lod.poz.x - h.x, o.lod.poz.y - h.z) < 250 : o.blizko;
    if (!blizko) { if (n.c) zrus(n); if (n.stav === 'bezi') { n.stav = 'caka'; Object.assign(n.poz, miestoPriLodi(n.i)); } continue; }
    vytvor(n);
    if (!n.c) continue;
    const c = n.c;
    n.hovor -= dt;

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
            if (klavesy.has('KeyE')) {
              spotrebuj('KeyE'); paci = true;
              if (pacena !== n.i) { pacena = n.i; pacenie = 0; }
              pacenie += dt / PACENIE;
              if ((hlukPacenia -= dt) <= 0) { hlukPacenia = 0.8; zvuky.cvak(); o.hluk(h.x, h.z, 7); }
              if (pacenie >= 1) { pacenie = 0; oslobod(n.i); S.oznam('🔓 Zámok povolil'); napoveda = null; }
            }
          }
        }
      } else if (n.stav === 'bezi') {
        n.t += dt;
        const k = PEVNOST.klietky[n.i];
        let ciel = miestoPriLodi(n.i);
        if (!n.vonku) { ciel = k.dvere; if (Math.hypot(ciel.x - n.poz.x, ciel.z - n.poz.z) < 0.6) n.vonku = true; }
        const px = n.poz.x, pz = n.poz.z;
        let zostava = chodK(n, 'pevnost', ciel, 4.2, dt, o.cas);
        if (zostava === Infinity && PEVNOST.brana.stav === 'zavreta') {          // zavreta brana: otvoria si ju pakou
          const paka = PEVNOST.brana.paka;
          zostava = chodK(n, 'pevnost', paka, 4.2, dt, o.cas);
          if (Math.hypot(paka.x - n.poz.x, paka.z - n.poz.z) < 1.8) { PEVNOST.brana.otvor(); S.oznam(`${n.meno} otvoril bránu`); o.hluk(paka.x, paka.z, 20); n.nav = null; }
        }
        if (!n.vonku && zostava === Infinity) n.vonku = true;
        c.hraj('beh', { rychlost: 4.2 / 3.3 });
        const dH = Math.hypot(n.poz.x - h.x, n.poz.z - h.z);
        const kLodi = miestoPriLodi(n.i);
        n.stoji = Math.hypot(n.poz.x - px, n.poz.z - pz) < dt ? (n.stoji || 0) + dt : 0;
        const dLod = Math.hypot(kLodi.x - n.poz.x, kLodi.z - n.poz.z);
        if (dLod < 0.8 || (dLod < 14 && n.stoji > 1.5) || (n.t > 120 && dH > 15) || n.t > 180) { n.stav = 'caka'; Object.assign(n.poz, miestoPriLodi(n.i)); n.nav = null; }
      } else {                                                                 // caka pri lodi
        n.hd = otoc(n.hd, Math.atan2(PEVNOST.lod.x - n.poz.x, PEVNOST.lod.z - n.poz.z), 3 * dt);
        c.hraj('stoj');
        if (n.hovor <= 0 && Math.hypot(n.poz.x - h.x, n.poz.z - h.z) < 14) { n.hovor = 8 + Math.random() * 8; povedz(n, vyber(VETY.caka)); }
      }
      c.g.position.set(n.poz.x, n.poz.y, n.poz.z);
      c.g.rotation.y = n.hd;
    }
    c.aktualizuj(dt);

    // priatelsky NPC: menu na E
    if (n.stav !== 'klietka' && n.stav !== 'bezi' && o.pesi !== false && !napoveda && !menuNpc) {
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

export const ulozNpc = () => namornici.map(n => (n.stav === 'bezi' ? 'caka' : n.stav));
export function nacitajNpc(u) {
  (u || []).forEach((stav, i) => {
    const n = namornici[i];
    if (!n || stav === 'klietka') return;
    n.stav = stav; PEVNOST.klietky[i].otvor();
    Object.assign(n.poz, miestoPriLodi(i));
  });
}
export const stavNpc = () => namornici.map(n => ({ meno: n.meno, stav: n.stav, poz: n.c ? [n.poz.x, n.poz.y, n.poz.z].map(Math.round) : null }));
