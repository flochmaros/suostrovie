// Zmysly a pohyb pirátov: súradnice zón, zrak (kužel, svetlo, kryt), chôdza s kolíziami pevnosti
// a jednoduché hľadanie cesty po navigačných bodoch (obsah/pirati.js UZLY, A*).
import { ZONY, naOstrov } from './ostrovy/pevnost_plan.js';
import { OSTROVY } from './ostrovy/index.js';
import { PEVNOST, vidno, vyskaPevnosti, odtlacOdPevnosti } from './pevnost.js';
import { vyskaTerenu } from './svet.js';
import { ZMYSLY, UZLY } from './obsah/pirati.js';

const OSTROV = Object.fromEntries(OSTROVY.map(o => [o.id, o]));
// bod zony (u, v, y) -> svet
export function svet(zona, u, v, y) {
  const Z = ZONY[zona], o = OSTROV[Z.ostrov], [x, z] = naOstrov(Z, u, v);
  return { x: o.x + x, y, z: o.z + z };
}
// smer (du, dv) v zone -> uhol postavy (pozera na (sin hd, cos hd))
export function uholZony(zona, du, dv) {
  const a = ZONY[zona].a, c = Math.cos(a), s = Math.sin(a);
  return Math.atan2(du * c + dv * s, -du * s + dv * c);
}
export const stredZony = zona => svet(zona, 0, 0, 0);

export const vyskaPod = (x, z, y) => Math.max(vyskaTerenu(x, z), vyskaPevnosti(x, z, y));

// ---------- zrak ----------
// pozorovatel {x, y, z, hd}, ciel {x, y (nohy), z}; vrati 0 (nevidi) alebo 0..1 = ako zretelne
export function zrak(p, ciel, { dosah = ZMYSLY.dosahZrak, svetlo = 1, plizi = false, kuzel = ZMYSLY.kuzel, vyska = 1.5 } = {}) {
  const dx = ciel.x - p.x, dz = ciel.z - p.z, d = Math.hypot(dx, dz);
  const r = dosah * (ZMYSLY.tma + (1 - ZMYSLY.tma) * svetlo) * (plizi ? ZMYSLY.plizenie : 1);
  const tesne = !plizi && d < ZMYSLY.blizko && Math.abs(ciel.y - p.y) < 2;
  if (!tesne) {
    if (d > r || Math.abs(ciel.y - p.y) > 4 + d * 0.7) return 0;
    if ((dx * Math.sin(p.hd) + dz * Math.cos(p.hd)) / (d || 1) < kuzel) return 0;
  }
  const oci = { x: p.x, y: p.y + 1.55, z: p.z }, bod = { x: ciel.x, y: ciel.y + (plizi ? 0.75 : vyska), z: ciel.z };
  if (!vidno(oci, bod)) return 0;
  if (d > 12) for (let k = 0.2; k < 0.95; k += 0.12)                       // kopec medzi nami
    if (vyskaTerenu(oci.x + (bod.x - oci.x) * k, oci.z + (bod.z - oci.z) * k) > oci.y + (bod.y - oci.y) * k) return 0;
  return Math.max(0.1, 1 - d / Math.max(r, ZMYSLY.blizko));
}

// ---------- chodza ----------
// posunie p (x, y, z) o krok smerom k (tx, tz); vrati kolko metrov sa naozaj posunul
const poz = { x: 0, y: 0, z: 0 };
export function krokPo(p, tx, tz, vzd, dt) {
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  if (d < 1e-3) return 0;
  const s = Math.min(vzd, d);
  poz.x = p.x + dx / d * s; poz.y = p.y; poz.z = p.z + dz / d * s;
  odtlacOdPevnosti(poz);
  const zem = vyskaPod(poz.x, poz.z, p.y);
  if (zem < 0.4 && zem < p.y - 0.05) return 0;                             // do vody nejde
  // hore: na teren aj 2.2 m (priekopka pred branou), na stavby len schod; dole: z hradieb neskacu
  if (zem - p.y > (zem > vyskaTerenu(poz.x, poz.z) + 0.05 ? 1.1 : 2.2) || p.y - zem > 2.5) return 0;
  const posun = Math.hypot(poz.x - p.x, poz.z - p.z);
  p.x = poz.x; p.z = poz.z;
  p.y = zem < p.y - 0.5 ? Math.max(zem, p.y - 7 * dt) : zem;
  return posun;
}

// da sa z a dojst rovno do b? (simulacia chodze po 0.4 m)
export function priechodne(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.4);
  if (!n) return Math.abs(a.y - b.y) < 1;
  const p = { x: a.x, y: a.y, z: a.z };
  for (let i = 1; i <= n; i++) {
    const tx = a.x + (b.x - a.x) * i / n, tz = a.z + (b.z - a.z) * i / n;
    krokPo(p, tx, tz, 1, 1);
    if (Math.hypot(p.x - tx, p.z - tz) > 0.25) return false;
  }
  return Math.abs(p.y - vyskaPod(b.x, b.z, b.y)) < 0.9;
}

// ---------- cesta po navigacnych bodoch ----------
const siet = {};                                  // zona -> { uzly, hrany: Map, brana }
function sietZony(zona) {
  let s = siet[zona];
  const brana = PEVNOST.brana.stav !== 'zavreta';
  // PEVNOST.uzly[zona] (nová osada): pole {x,y,z} alebo [u,v,y]; inak staré UZLY z obsah/pirati.js
  const nove = PEVNOST.uzly?.[zona];
  if (!s) s = siet[zona] = { uzly: (nove?.length ? nove : UZLY[zona] || []).map(b => (Array.isArray(b) ? svet(zona, b[0], b[1], b[2]) : { x: b.x, y: b.y, z: b.z })), hrany: new Map(), brana };
  if (s.brana !== brana) { s.brana = brana; s.hrany.clear(); }
  return s;
}
function susedia(s, i) {
  let h = s.hrany.get(i);
  if (h) return h;
  h = [];
  const a = s.uzly[i];
  s.uzly.forEach((b, j) => {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    if (j !== i && d < 50 && Math.abs(b.y - a.y) < 14 && priechodne(a, b)) h.push([j, Math.hypot(d, b.y - a.y)]);
  });
  s.hrany.set(i, h);
  return h;
}
const blizke = (s, p) => s.uzly.map((u, i) => [i, Math.hypot(u.x - p.x, u.z - p.z) + Math.abs(u.y - p.y) * 4]).sort((a, b) => a[1] - b[1]);

// vrati pole bodov od p k cielu (vratane ciela), alebo null ak cesta nie je
export function cesta(zona, p, ciel) {
  if (Math.hypot(ciel.x - p.x, ciel.z - p.z) < 40 && priechodne(p, ciel)) return [ciel];
  const s = sietZony(zona);
  if (!s.uzly.length) return null;
  let start = -1, koniec = -1, k = 0;
  for (const [i] of blizke(s, p)) { if (priechodne(p, s.uzly[i])) { start = i; break; } if (++k > 7) break; }
  k = 0;
  for (const [i] of blizke(s, ciel)) { if (priechodne(s.uzly[i], ciel)) { koniec = i; break; } if (++k > 7) break; }
  if (start < 0 || koniec < 0) return null;
  const g = new Map([[start, 0]]), od = new Map(), otvorene = new Set([start]);
  const h = i => Math.hypot(s.uzly[i].x - s.uzly[koniec].x, s.uzly[i].z - s.uzly[koniec].z);
  while (otvorene.size) {
    let naj = null, najF = Infinity;
    for (const i of otvorene) { const f = g.get(i) + h(i); if (f < najF) { najF = f; naj = i; } }
    if (naj === koniec) {
      const body = [ciel];
      for (let i = koniec; i !== undefined; i = od.get(i)) body.unshift(s.uzly[i]);
      while (body.length > 1 && priechodne(p, body[1])) body.shift();   // nevracaj sa k bodu, ktory mas za sebou
      return body;
    }
    otvorene.delete(naj);
    for (const [j, d] of susedia(s, naj)) {
      const nove = g.get(naj) + d;
      if (nove < (g.get(j) ?? Infinity)) { g.set(j, nove); od.set(j, naj); otvorene.add(j); }
    }
  }
  return null;
}

// chod k cielu po ceste; a = { poz, nav }. Vrati zostavajucu vzdialenost k cielu (Infinity = nevie sa tam dostat)
export function chodK(a, zona, ciel, rychlost, dt, cas) {
  const p = a.poz, d = Math.hypot(ciel.x - p.x, ciel.z - p.z);
  if (d < 0.35 && Math.abs(ciel.y - p.y) < 1.5) return 0;
  let n = a.nav;
  if (!n || cas > n.cas || Math.hypot(n.ciel.x - ciel.x, n.ciel.z - ciel.z) > 3) {
    n = a.nav = { ciel: { x: ciel.x, y: ciel.y, z: ciel.z }, cas: cas + 7 + Math.random() * 3, body: cesta(zona, p, ciel), i: 0, stoji: 0 };
  }
  if (!n.body) return Infinity;
  if (n.i === n.body.length - 1) { n.body[n.i] = ciel; }
  const bod = n.body[n.i];
  const posun = krokPo(p, bod.x, bod.z, rychlost * dt, dt);
  a.hd = otoc(a.hd, Math.atan2(bod.x - p.x, bod.z - p.z), 10 * dt);
  if (Math.hypot(bod.x - p.x, bod.z - p.z) < 0.45 && n.i < n.body.length - 1) n.i++;
  n.stoji = posun < rychlost * dt * 0.3 ? n.stoji + dt : 0;
  if (n.stoji > 0.8) a.nav = null;                 // zaseknuty: nova cesta
  return d;
}

export function otoc(a, b, k) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * Math.min(1, k);
}
