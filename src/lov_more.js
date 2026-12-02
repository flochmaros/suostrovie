// Lov na mori: spolocne pre projektily (strely.js) a harpunu na lane (harpuna.js).
// Ciel = { druh, ref }: 'zralok' (tvor z more.js), 'plav' (sud / naplavene drevo), 'korist' (zostrelena ryba), 'zviera' (zivocichy_lov.js).
//   trafMore(p, r, dmg, cas, pripni) - gula (p, r) proti rybam a zralokom (a pri `pripni` aj proti sudom, dreve a koristi)
//   poloha / posun / jePlatny / drzSa / ulov / uvolni - to, co s ciel potrebuje lano
import * as THREE from 'three';
import { vyskaVody } from './ocean.js';
import { vyskaTerenu } from './svet.js';
import { zoznamTvorov, plavajucePredmety, uvolniPlavajuci, ulovPlavajuci, koristi, pridajKorist } from './more.js';
import { zasiahniRybu, vytvorMrtvuRybu } from './zivocichy.js';
import { zoznamZvierat } from './zivocichy_lov.js';

// hmotnost: kolko "tazko" sa ciel necha tahat voci kanoe (kanoe = 1); zralok je tazsi ako kanoe
export const HMOTNOST = { zralok: 2.4, plav: 0.3, korist: 0.08, zviera: 0.6 };
export const ZRALOK_ZIVOTY = 30;

export function zraniZraloka(t, dmg) {
  t.hp = (t.hp ?? ZRALOK_ZIVOTY) - dmg;
  if (t.hp <= 0) { t.mrtvy = true; t.mod = 'mrtvy'; }
  else { t.mod = 'ustup'; t.tm = 8; t.cd = 3; }        // zraneny zralok odpláva (more.js: 'ustup' = utek od hraca)
  return t.mrtvy;
}

export function trafMore(p, r, dmg, cas, pripni = false) {
  if (p.y > vyskaVody(p.x, p.z, cas) + 0.5) return null;
  const f = zasiahniRybu(p.x, p.y, p.z, r);
  if (f) {                                              // ryba vyplava na hladinu ako koristi (E ju vylovi, harpuna pritiahne)
    const k = pridajKorist({ mesh: vytvorMrtvuRybu(f.farba, f.sc), x: f.x, z: f.z, obsah: [['ryba', 1]], text: 'vylovať rybu' });
    return { druh: 'korist', ref: k, ryba: true };
  }
  for (const t of zoznamTvorov()) {
    if (t.druh !== 'zralok' || t.zobraty || (t.mrtvy && !pripni)) continue;
    if (Math.hypot(p.x - t.x, p.z - t.z) < 1.5 * t.sc + r && Math.abs(p.y - t.y) < 0.9 * t.sc + r) {
      if (!t.mrtvy) zraniZraloka(t, dmg);
      return { druh: 'zralok', ref: t, zasah: true };
    }
  }
  if (!pripni) return null;
  for (const q of plavajucePredmety()) if (Math.hypot(p.x - q.x, p.z - q.z) < 0.9 + r && Math.abs(p.y - q.y) < 1) return { druh: 'plav', ref: q };
  for (const k of koristi) if (!k.hotovo && Math.hypot(p.x - k.x, p.z - k.z) < 0.7 + r && Math.abs(p.y - k.y) < 1) return { druh: 'korist', ref: k };
  return null;
}

// najblizsie zive zviera k bodu (harpuna sa zapichne do zvierata, ktore trafil strely.js)
export function najblizsieZviera(p, dosah = 3) {
  let naj = null, nd = dosah;
  for (const e of zoznamZvierat()) {
    if (e.mrtve) continue;
    const d = Math.hypot(p.x - e.x, p.y - e.g.position.y - 0.4, p.z - e.z);
    if (d < nd) { nd = d; naj = e; }
  }
  return naj ? { druh: 'zviera', ref: naj } : null;
}

export function poloha(c, out) {
  const r = c.ref;
  return c.druh === 'zviera' ? out.set(r.x, r.g.position.y + 0.4, r.z) : out.set(r.x, r.y ?? 0, r.z);
}
export function jePlatny(c) {
  const r = c.ref;
  switch (c.druh) {
    case 'zralok': return !r.zobraty && !!r.mesh?.parent;
    case 'zviera': return !r.mrtve && zoznamZvierat().includes(r);
    default: return !r.hotovo;
  }
}
export const jeZivy = c => c.druh === 'zviera' || (c.druh === 'zralok' && !c.ref.mrtvy);

// posun ciela o (dx, dz); do hlbokej vody sa zralok vtiahnut necha, zviera len po suchu
export function posun(c, dx, dz, cas) {
  const r = c.ref, nx = r.x + dx, nz = r.z + dz;
  if (c.druh === 'zviera') { if (vyskaTerenu(nx, nz) > vyskaVody(nx, nz, cas) + 0.1) { r.x = nx; r.z = nz; } return; }
  if (c.druh === 'zralok' && vyskaTerenu(nx, nz) > -2.5) return;
  r.x = nx; r.z = nz;
  if (r.vlec) { r.vlec.x = nx; r.vlec.z = nz; }
}
// kazdy snimok, kym ho lano drzi: zralok nepatroluje, ale uteka; sud sa nekruzi
export function drzSa(c) {
  const r = c.ref;
  if (c.druh === 'zralok' && !r.mrtvy) { r.mod = 'ustup'; r.tm = Math.max(r.tm ?? 0, 2); r.lanoSila ??= 1; }   // lanoSila: 0..1 nasobok rychlosti plavby (riadi harpuna.js)
  else if (c.druh === 'plav' && !r.vlec) r.vlec = { x: r.x, z: r.z };
}
// priradene do kanoe / k hracovi: vrati polozky [[id, n]] (alebo null, ked sa ciel neda zobrat)
export function ulov(c) {
  const r = c.ref;
  if (c.druh === 'zralok') { if (!r.mrtvy) return null; r.zobraty = true; r.mesh.visible = false; return [['zralocie_maso', 3], ['zraloci_zub', 2 + Math.floor(Math.random() * 3)], ['ryba', 1]]; }
  if (c.druh === 'plav') { uvolniPlavajuci(r); return ulovPlavajuci(r); }
  if (c.druh === 'korist') { r.hotovo = true; return r.obsah; }
  return null;
}
export function uvolni(c) {
  if (c.druh === 'plav' && !c.ref.hotovo) uvolniPlavajuci(c.ref);
  if (c.druh === 'zralok') delete c.ref.lanoSila;
}
