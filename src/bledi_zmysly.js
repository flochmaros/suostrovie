// Zmysly a pohyb Bledych (pouziva bledi.js): prekazky, priama viditelnost a obchadzanie.
import { tichaZatoka, STRED, vyskaBezJaskyne } from './ostrovy/ticha_zatoka.js';
import * as J from './ostrovy/ticha_zatoka_jaskyna.js';
import { vyskaTerenu, uzlyPri } from './svet.js';
import { priliv } from './ocean.js';

// ---------- prekazky: stromy a balvany ostrova v mriezke po 4 m (uzlov su tisice, prechadzat vsetky je drahe) ----------
const BUNKA = 4;
let zdroj = null, pocet = 0, mriezka = new Map();
const kluc = (i, k) => i * 100003 + k;
function obnov() {
  const uzly = uzlyPri(tichaZatoka.stred.x, tichaZatoka.stred.z);
  if (uzly === zdroj && uzly.length === pocet) return;
  zdroj = uzly; pocet = uzly.length; mriezka = new Map();
  for (const u of uzly) {
    if (!u.rKolizia || u.lenLode) continue;
    const k = kluc(Math.floor(u.x / BUNKA), Math.floor(u.z / BUNKA));
    let z = mriezka.get(k); if (!z) mriezka.set(k, z = []);
    z.push(u);
  }
}
export function prekazka(x, z, polomer = 0, minR = 0) {    // uzol, do ktoreho bod zasahuje, alebo null
  const ci = Math.floor(x / BUNKA), ck = Math.floor(z / BUNKA);
  for (let i = ci - 1; i <= ci + 1; i++) for (let k = ck - 1; k <= ck + 1; k++) {
    const zoz = mriezka.get(kluc(i, k)); if (!zoz) continue;
    for (const u of zoz) {
      if (u.zniceny || u.rKolizia < minR) continue;
      const r = u.rKolizia + polomer, dx = x - u.x, dz = z - u.z;
      if (dx * dx + dz * dz < r * r) return u;
    }
  }
  return null;
}
export const obnovPrekazky = obnov;

// je bod v skale jaskyne (alebo na jej streche - tam Bledi nechodia)?
const vSkale = (x, y, z) => J.vSkale(x - STRED[0], y, z - STRED[1], vyskaBezJaskyne);
export const hlbkaJaskyne = (x, y, z) => J.hlbkaVJaskyni(x - STRED[0], y, z - STRED[1]);

// ---------- priama viditelnost (oci -> cil): zakryju ju hrubsie kmene a balvany, teren a skala ----------
export function vidnoMedzi(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
  if (d < 2) return true;
  const n = Math.ceil(d / 0.9);
  for (let i = 1; i < n; i++) {
    const k = i / n, s = k * d;
    if (s < 1 || d - s < 1) continue;                       // tesne pri koncoch nerataj (Bledy vykukuje spoza kmena)
    const x = ax + dx * k, z = az + dz * k, y = ay + (by - ay) * k;
    if (prekazka(x, z, 0, 0.35)) return false;
    if (i % 2 === 0 && (vyskaTerenu(x, z) > y || vSkale(x, y, z))) return false;
  }
  return true;
}

// ---------- pohyb ----------
export const brodi = (h, cas) => h > priliv(cas) - 0.35;      // sucho alebo len plytcina (v noci je odliv)
function volne(b, x, z, cas) {
  const h = vyskaTerenu(x, z), h0 = vyskaTerenu(b.x, b.z);
  if (!brodi(h, cas) && h < h0 + 0.02) return false;          // do hlbsej vody nie (z vody von smie)
  if (h - h0 > 1.15 || h0 - h > 1.8) return false;            // strma stena / zraz
  if (vSkale(x, h + 1.2, z) && !vSkale(b.x, h0 + 1.2, b.z)) return false;
  const u = prekazka(x, z, b.def.polomer * 0.6);
  if (!u) return true;
  return Math.hypot(b.x - u.x, b.z - u.z) < Math.hypot(x - u.x, z - u.z);   // uz v nom stoji: smie len von
}

// cesta medzi vonkajskom a jaskynou vedie cez usta jaskyne
function cezVchod(b, tx, tz) {
  const vx = STRED[0] + J.JX, vz = STRED[1] + J.JZ;
  const dnu = (x, z) => z > vz - 0.5 && z < vz + J.DLZKA + 2 && Math.abs(x - vx - J.os(Math.max(0, z - vz))) < J.sirka(Math.max(0, z - vz)) + 1;
  const ja = dnu(b.x, b.z), ciel = dnu(tx, tz);
  if (ja === ciel) {
    if (!ja || Math.abs(tz - b.z) < 5) return [tx, tz];
    const v = Math.max(0.3, b.z - vz + Math.sign(tz - b.z) * 3);    // v chodbe sleduj jej os
    return [vx + J.os(v), vz + v];
  }
  if (ja) { const v = b.z - vz - 3; return v < 0 ? [vx, vz - 2.5] : [vx + J.os(v), vz + v]; }
  return Math.abs(b.x - vx) < 1.6 && b.z > vz - 3.5 ? [vx, vz + 1.5] : [vx, vz - 2.5];
}

const ODBOCKY = [0, 0.45, -0.45, 0.95, -0.95, 1.5, -1.5, 2.2, -2.2];
export const angRozdiel = (a, b) => ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
export function otocK(b, uhol, rychl, dt) {                    // plynule otacanie s obmedzenou uhlovou rychlostou
  const d = angRozdiel(b.hd, uhol), max = rychl * dt;
  b.hd += Math.max(-max, Math.min(max, d * Math.min(1, 8 * dt)));
}

// posun k cielu s obchadzanim; vrati vzdialenost od ciela. otoc=false: ide bokom/dozadu, smer pohladu si riadi volajuci
export function krok(b, tx, tz, v, dt, cas, otoc = true) {
  const dCiel = Math.hypot(tx - b.x, tz - b.z);
  if (dCiel < 0.1) { b.amp = 0; return dCiel; }
  const [mx, mz] = cezVchod(b, tx, tz);
  const smer = Math.atan2(mx - b.x, mz - b.z), s = Math.min(dCiel, v * dt);
  const dopredu = Math.min(dCiel, 1.1);
  b.bocT = Math.max(0, (b.bocT || 0) - dt);
  let vybrany = null;
  for (const o of ODBOCKY) {
    const a = smer + (b.bocT > 0 ? b.strana * 1.4 : 0) + o * b.strana;
    const sx = Math.sin(a), sz = Math.cos(a);
    if (volne(b, b.x + sx * dopredu, b.z + sz * dopredu, cas) && volne(b, b.x + sx * s, b.z + sz * s, cas)) { vybrany = a; break; }
  }
  if (vybrany !== null) {
    b.x += Math.sin(vybrany) * s; b.z += Math.cos(vybrany) * s;
    if (otoc) otocK(b, vybrany, 3 + v, dt);
  }
  // zaseknutie: ak sa za sekundu skoro nepriblizil ani neposunul, skus obist z druhej strany
  b.zT = (b.zT || 0) + dt;
  if (b.zT >= 1) {
    const posun = Math.hypot(b.x - (b.zx ?? b.x), b.z - (b.zz ?? b.z));
    if (b.zx !== undefined && b.zT < 1.5 && posun < v * 0.3 && dCiel > 1.5) { b.strana = -b.strana; b.bocT = 0.7 + Math.random(); b.zasek++; }
    else b.zasek = 0;
    b.zx = b.x; b.zz = b.z; b.zT = 0;
  }
  b.faza += dt * (3 + v * 1.6); b.amp = Math.min(1, v / 2.2);
  return dCiel;
}
