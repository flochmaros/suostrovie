// Nosenie a skrývanie tiel (A: stealth). Uspatého / mŕtveho piráta zdvihne hráč na plece (E), nesie ho pomaly (bez boja, behu, skoku)
// a položí ho (E). Skryté telo = položené v kroví (ker, papradie...), za debnami osady, alebo vo vode (odpláva) – skryté telo piráti nenájdu.
// Stav tela sa drží na pirátovi: `p.nesene` (nesie ho hráč), `p.polozene` (hráč ho presunul), `p.skryte` (null | 'krovie' | 'debna' | 'voda'), `p.telo` (posledný stav pre udalosť).
// Udalosť `telo` {id, stav: 'nesie' | 'polozene' | 'skryte' | 'najdene'} (zmluva v PLAN_INFILTRACIA.md).
import { vyskaTerenu, uzlyPri } from './svet.js';
import { vyskaPod } from './pirati_zmysly.js';
import { debnyPri } from './osada_veci.js';
import { stlacene, spotrebuj } from './vstup.js';
import { TELA } from './obsah/pirati.js';

let C = { ludia: () => [], hrac: null, oznam: () => {}, lod: () => null };
let nesie = null;
export const initTela = c => { C = { ...C, ...c }; };
export const nesenePirat = () => nesie;

export function zmenTelo(p, stav) {
  if (p.telo === stav) return;
  p.telo = stav;
  dispatchEvent(new CustomEvent('telo', { detail: { id: p.id, stav } }));
}
const hluk = (x, z, dosah, druh = 'telo') => dispatchEvent(new CustomEvent('hluk', { detail: { x, z, dosah, druh } }));

// kam by sa telo skrylo na mieste (x, z)? 'voda' | 'krovie' | 'debna' | null
export function skrytie(x, z, y) {
  if (vyskaPod(x, z, y) < TELA.voda) return 'voda';
  for (const u of uzlyPri(x, z)) if (!u.zniceny && TELA.krovie.includes(u.typ) && Math.hypot(u.x - x, u.z - z) < TELA.krovieR) return 'krovie';
  if (debnyPri(x, z, TELA.debnaR).length >= TELA.debnyMin) return 'debna';
  return null;
}
const POPIS = { voda: 'vo vode odpláva', krovie: 'v kroví', debna: 'za debnami' };

function najblizsieTelo() {
  const h = C.hrac.poz;
  let naj = null, nd = TELA.dosah;
  for (const p of C.ludia()) {
    if (p.kap || !p.c || (p.stav !== 'uspaty' && p.stav !== 'mrtvy') || p.skryte === 'voda') continue;
    const d = Math.hypot(p.x - h.x, p.z - h.z);
    if (d < nd && Math.abs(p.poz.y - h.y) < 1.6) { naj = p; nd = d; }
  }
  return naj;
}

function zdvihni(p) {
  nesie = p; p.nesene = true; p.polozene = true; p.skryte = null;
  p.c.hraj('stoj');
  C.hrac.zdvihni?.();
  zmenTelo(p, 'nesie');
}

// položí nesené telo pred hráča; pri vode ho necháme odplávať
export function poloz() {
  const p = nesie, h = C.hrac;
  if (!p) return;
  nesie = null; p.nesene = false;
  const f = h.plava ? 0 : TELA.predHraca;
  const x = h.poz.x - Math.sin(h.smer) * f, z = h.poz.z - Math.cos(h.smer) * f;
  p.poz.x = x; p.poz.z = z; p.poz.y = h.plava ? h.poz.y : vyskaPod(x, z, h.poz.y);
  p.hd = h.smer; p.nav = null;
  p.mrtvyCas = C.cas();                                          // mŕtvy nezmizne hneď po položení
  p.c.g.rotation.set(0, p.hd, 0);
  p.c.hraj(p.stav === 'mrtvy' ? 'smrt' : 'spanok', { slucka: p.stav !== 'mrtvy', prechod: 0.2 });
  h.zdvihni?.();
  const kde = h.plava ? 'voda' : skrytie(x, z, h.poz.y);
  p.skryte = kde;
  if (kde === 'voda') { p.vodaT = 0; hluk(x, z, TELA.hlukVoda, 'splech'); }
  else hluk(x, z, TELA.hluk);
  zmenTelo(p, kde ? 'skryte' : 'polozene');
  C.oznam(kde ? `🫥 Telo skryté ${POPIS[kde]}` : 'Telo položené (nikto ho nesmie nájsť)');
}

// kým je telo na pleci: pozícia, natočenie a časovač spánku (vráti 'zobud', keď sa spiaci prebudí)
export function umiestni(p, dt) {
  const h = C.hrac, s = h.smer, g = p.c.g, bob = Math.sin(C.cas() * 6) * (Math.hypot(h.rych.x, h.rych.z) > 0.5 ? 0.04 : 0.01);
  const rx = Math.cos(s), rz = -Math.sin(s);                        // vpravo od hráča
  p.poz.x = h.poz.x; p.poz.y = h.poz.y; p.poz.z = h.poz.z;
  g.visible = true;
  g.rotation.order = 'YXZ';
  g.rotation.set(0.15 + bob, s, Math.PI / 2);                       // telo naležato cez plecia, hlava vľavo
  g.position.set(h.poz.x + rx * 0.82 + Math.sin(s) * 0.12, h.poz.y + 1.25 + bob, h.poz.z + rz * 0.82 + Math.cos(s) * 0.12);
  p.c.aktualizuj(dt);
  if (p.stav === 'uspaty' && (p.uspaty -= dt) <= 0) return 'zobud';
  return null;
}

// telo vo vode: klesá a odpláva; po TELA.vodaCas zmizne (skryté, kým sa neprebudí / neoživí). Vráti true, ak sa o neho staráme
export function plavajuce(p, dt) {
  if (p.skryte !== 'voda' || !p.c) return false;
  p.vodaT = (p.vodaT ?? 0) + dt;
  const g = p.c.g;
  p.poz.x += 0.35 * dt; p.poz.z += 0.2 * dt;
  g.position.set(p.poz.x, Math.max(-0.6, p.poz.y - 0.2 * p.vodaT) + 0.3, p.poz.z);
  g.visible = p.vodaT < TELA.vodaCas;
  return true;
}

// kombinovaná obsluha E: vráti text nápovedy alebo null. o = { pesi, napoveda }
export function aktualizujTela(dt, o) {
  const h = C.hrac;
  h.nesieTelo = !!nesie;
  if (nesie) {
    if (C.lod() || h.plava || !o.zivy) { poloz(); return null; }
    if (!o.pesi) return null;
    const px = h.poz.x - Math.sin(h.smer) * TELA.predHraca, pz = h.poz.z - Math.cos(h.smer) * TELA.predHraca;
    const kde = skrytie(px, pz, h.poz.y);
    if (stlacene('KeyE')) { spotrebuj('KeyE'); poloz(); return null; }
    return `<kbd>E</kbd> položiť telo${kde ? ` · skryje sa ${POPIS[kde]}` : ''}`;
  }
  if (!o.pesi || o.napoveda) return null;
  const p = najblizsieTelo();
  if (!p) return null;
  if (stlacene('KeyE')) { spotrebuj('KeyE'); zdvihni(p); return null; }
  return `<kbd>E</kbd> zdvihnúť ${p.stav === 'uspaty' ? 'spiaceho' : 'mŕtveho'} piráta na plece`;
}

export const stavTiel = () => C.ludia().filter(p => p.telo || p.nesene || p.stav === 'uspaty' || p.stav === 'mrtvy')
  .map(p => ({ id: p.id, stav: p.stav, telo: p.telo, nesene: !!p.nesene, skryte: p.skryte ?? null, polozene: !!p.polozene, najdeny: !!p.najdeny, x: +p.x.toFixed(1), z: +p.z.toFixed(1), uspaty: Math.round(p.uspaty || 0) }));
