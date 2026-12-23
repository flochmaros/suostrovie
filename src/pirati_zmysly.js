// Zmysly a pohyb pirátov: súradnice zón, zrak (kužel, svetlo, kryt), chôdza s kolíziami pevnosti
// a jednoduché hľadanie cesty po navigačných bodoch (obsah/pirati.js UZLY, A*).
import { ZONY, naOstrov } from './ostrovy/pevnost_plan.js';
import { OSTROVY } from './ostrovy/index.js';
import { PEVNOST, vidno, vyskaPevnosti, odtlacOdPevnosti } from './pevnost.js';
import { vyskaTerenu } from './svet.js';
import { ZMYSLY, UZLY, SPOJE } from './obsah/pirati.js';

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
export function priechodne(a, b, krok = 0.4) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / krok);
  if (!n) return Math.abs(a.y - b.y) < 1;
  const p = { x: a.x, y: a.y, z: a.z };
  for (let i = 1; i <= n; i++) {
    const tx = a.x + (b.x - a.x) * i / n, tz = a.z + (b.z - a.z) * i / n;
    krokPo(p, tx, tz, 1, 1);
    if (Math.hypot(p.x - tx, p.z - tz) > 0.25 * krok / 0.4 + 0.02) return false;
  }
  return Math.abs(p.y - vyskaPod(b.x, b.z, b.y)) < 0.9;
}

// ---------- cesta po navigacnych bodoch ----------
// Osada: uzly a hrany zo PEVNOST.uzly / PEVNOST.hrany (O1: cesty, serpentiny, dvere von-dv-vnut, schody, poschodia). Hrana sa pri prvom pouziti
// overi cez priechodne() (dvere sa na chvilu povazuju za otvorene) - zla hrana sa vyhodi a zapise do s.zle (hra.pirati().siet()).
// Veza a jaskyna nemaju hrany: tam sa susedia hladaju priamo (priechodne medzi uzlami do 50 m).
// Dvere: hrana, ktora ide cez zamknute dvere, je pre toho, kto nema kluc, neprechodna (obide ich); zatvorene odomknute dvere si otvori pri chodzi.
const siet = {};                                  // zona -> { uzly, hrany: Map, brana, zle, dvere, hr }
const TYPY_DVERI = new Set(['dvere', 'vrata', 'mreza', 'brana']);
const jeOtvorena = d => (d.typ === 'brana' ? PEVNOST.brana.stav !== 'zavreta' : d.otvorene);
const jeZamknuta = d => (d.typ === 'brana' ? PEVNOST.brana.stav === 'zavreta' : d.zamknute);
const zamokDveri = d => (d.typ === 'brana' ? 'brana' : d.d.zam);
function sietZony(zona) {
  let s = siet[zona];
  const brana = PEVNOST.brana.stav !== 'zavreta';
  if (!s) {
    const nove = PEVNOST.uzly?.[zona], zdroj = nove?.length ? nove : UZLY[zona] || [];
    const uzly = zdroj.map(b => {
      const w = Array.isArray(b) ? svet(zona, b[0], b[1], b[2]) : { x: b.x, y: b.y, z: b.z };
      if (zona === 'pevnost') { const g = vyskaPod(w.x, w.z, w.y); if (Number.isFinite(g) && Math.abs(g - w.y) < 3.2) w.y = g; }   // uzly sedia na skutocnom teréne a podlahách
      return w;
    });
    const hr = zona === 'pevnost' && PEVNOST.hrany?.pevnost?.length ? PEVNOST.hrany.pevnost : null;
    s = siet[zona] = { uzly, hrany: new Map(), brana, zle: [], hr: null, dvere: null };
    if (hr) {
      s.hr = uzly.map(() => []);
      const mena = PEVNOST.uzlyMena || {};
      const spoje = SPOJE.map(([a, b]) => [mena[a], mena[b]]).filter(([a, b]) => a !== undefined && b !== undefined);
      for (const [i, j] of [...hr, ...spoje]) if (uzly[i] && uzly[j] && !s.hr[i].includes(j)) { s.hr[i].push(j); s.hr[j].push(i); }
    }
  }
  if (s.brana !== brana) { s.brana = brana; s.hrany.clear(); }
  return s;
}
// dvere, cez ktore vedie usecka a-b (iba skutocne dvere, nie brana ani poklopy)
function dvereNaHrane(a, b) {
  const out = [];
  for (const d of PEVNOST.dvere) {
    if (!TYPY_DVERI.has(d.typ) || Math.abs(d.y - (a.y + b.y) / 2) > 2.6) continue;
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((d.x - a.x) * dx + (d.z - a.z) * dz) / l2));
    if (Math.hypot(a.x + dx * t - d.x, a.z + dz * t - d.z) < 0.9) out.push(d);
  }
  return out;
}
// priechodne(), ale dvere sa na tu chvilu tvaria otvorene
function bezDveri(f) {
  const spat = PEVNOST.dvere.filter(d => d.d.k && !d.d.k.vyp);
  for (const d of spat) d.d.k.vyp = true;
  try { return f(); } finally { for (const d of spat) d.d.k.vyp = false; }
}
const priechodneBezDveri = (a, b) => bezDveri(() => priechodne(a, b, 0.15));
// skutocna chodza z a do b (smeruje stale k cielu a kĺže po prekazkach ako pirat v chodK): da sa tam dojst?
function dojdeSa(a, b) {
  const p = { x: a.x, y: a.y, z: a.z }, n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15) * 2 + 10;
  for (let i = 0; i < n; i++) { krokPo(p, b.x, b.z, 0.15, 1); if (Math.hypot(p.x - b.x, p.z - b.z) < 0.3) break; }
  return Math.hypot(p.x - b.x, p.z - b.z) < 0.45 && Math.abs(p.y - b.y) < 1.2;
}
const jeRebrik = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 1.2 && Math.abs(a.y - b.y) >= 1.5;
function susedia(s, i) {
  let h = s.hrany.get(i);
  if (h) return h;
  h = [];
  const a = s.uzly[i];
  if (s.hr) {
    for (const j of s.hr[i]) {
      const b = s.uzly[j], reb = jeRebrik(a, b);
      if (Math.hypot(b.x - a.x, b.z - a.z) > 60 || (!reb && !bezDveri(() => dojdeSa(a, b)))) { s.zle.push([i, j]); continue; }
      h.push([j, Math.hypot(Math.hypot(b.x - a.x, b.z - a.z), b.y - a.y) * (reb ? 2 : 1), dvereNaHrane(a, b), reb]);
    }
  } else {
    s.uzly.forEach((b, j) => {
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (j !== i && d < 50 && Math.abs(b.y - a.y) < 14 && priechodne(a, b)) h.push([j, Math.hypot(d, b.y - a.y), []]);
    });
  }
  s.hrany.set(i, h);
  return h;
}
const blizke = (s, p) => s.uzly.map((u, i) => [i, Math.hypot(u.x - p.x, u.z - p.z) + Math.abs(u.y - p.y) * 4]).sort((a, b) => a[1] - b[1]);
// moze prejst cez dvere d? (zamknute len s klucom; klietky a poklopy nikdy)
const moze = (d, kluce) => !jeZamknuta(d) || (kluce && kluce.has(zamokDveri(d)));

const najdiDochodom = (s, p, da) => bezDveri(() => blizke(s, p).slice(0, 14).find(([i]) => Math.abs(s.uzly[i].y - p.y) < 5 && da(s.uzly[i]))?.[0] ?? -1);
// vrati pole bodov od p k cielu (vratane ciela), alebo null ak cesta nie je. kluce = Set mien zamkov, ktore nositel otvori
export function cesta(zona, p, ciel, kluce = null) {
  if (Math.hypot(ciel.x - p.x, ciel.z - p.z) < 40 && priechodneBezDveri(p, ciel) && !dvereNaHrane(p, ciel).some(d => !moze(d, kluce))) return [ciel];
  const s = sietZony(zona);
  if (!s.uzly.length) return null;
  let start = -1, koniec = -1, k = 0;
  for (const [i] of blizke(s, p)) { if (priechodne(p, s.uzly[i], 0.15)) { start = i; break; } if (++k > 7) break; }
  k = 0;
  for (const [i] of blizke(s, ciel)) { if (priechodne(s.uzly[i], ciel, 0.15)) { koniec = i; break; } if (++k > 7) break; }
  // mimo cestičiek (boj, skratka za hráčom): stačí, ak sa k uzlu dá dôjsť kĺzaním po prekážkach
  if (start < 0) start = najdiDochodom(s, p, u => dojdeSa(p, u));
  if (koniec < 0) koniec = najdiDochodom(s, ciel, u => dojdeSa(u, ciel));
  if (start < 0 || koniec < 0) return null;
  const g = new Map([[start, 0]]), od = new Map(), otvorene = new Set([start]);
  const h = i => Math.hypot(s.uzly[i].x - s.uzly[koniec].x, s.uzly[i].z - s.uzly[koniec].z);
  while (otvorene.size) {
    let naj = null, najF = Infinity;
    for (const i of otvorene) { const f = g.get(i) + h(i); if (f < najF) { najF = f; naj = i; } }
    if (naj === koniec) {
      const body = [ciel];
      for (let i = koniec; i !== undefined; i = od.get(i)) body.unshift(s.uzly[i]);
      while (body.length > 1 && priechodne(p, body[1], 0.15)) body.shift();   // nevracaj sa k bodu, ktory mas za sebou
      return body;
    }
    otvorene.delete(naj);
    for (const [j, d, dv] of susedia(s, naj)) {
      if (dv.length && dv.some(x => !moze(x, kluce))) continue;                          // zamknute dvere bez kluca: obchadzka
      const nove = g.get(naj) + d + dv.length * 1.5;                                   // dvere trochu predlzuju cestu
      if (nove < (g.get(j) ?? Infinity)) { g.set(j, nove); od.set(j, naj); otvorene.add(j); }
    }
  }
  return null;
}

// ---------- dvere pri chodzi ----------
// Zatvorene dvere pred nosom: odomknute (alebo ked ma nositel kluc) otvori. Volajuci da funkciu otvor(d) (kto, ako) - vrati true ak otvoril.
let hakDvere = null;
export const nastavHakDvere = f => { hakDvere = f; };
function dverePredKrokom(a, bod) {
  if (!hakDvere) return;
  const p = a.poz;
  for (const d of PEVNOST.dvere) {
    if (!TYPY_DVERI.has(d.typ) || jeOtvorena(d) || Math.abs(d.y - p.y) > 2.3) continue;
    const vz = Math.hypot(d.x - p.x, d.z - p.z);
    if (vz > 1.9) continue;
    const smer = (bod.x - p.x) * (d.x - p.x) + (bod.z - p.z) * (d.z - p.z);
    if (vz > 0.9 && smer <= 0) continue;                                           // ide od dveri prec
    hakDvere(a, d);
  }
}

const jeRebrikNaZona = zona => zona === 'pevnost';
// chod k cielu po ceste; a = { poz, nav, kluce? }. Vrati zostavajucu vzdialenost k cielu (Infinity = nevie sa tam dostat)
export function chodK(a, zona, ciel, rychlost, dt, cas) {
  const p = a.poz, d = Math.hypot(ciel.x - p.x, ciel.z - p.z);
  if (d < 0.35 && Math.abs(ciel.y - p.y) < 1.5) return 0;
  if (a.dverePauza > 0) { a.dverePauza -= dt; return d; }
  let n = a.nav;
  if (!n || cas > n.cas || Math.hypot(n.ciel.x - ciel.x, n.ciel.z - ciel.z) > 3) {
    n = a.nav = { ciel: { x: ciel.x, y: ciel.y, z: ciel.z }, cas: cas + 7 + Math.random() * 3, body: cesta(zona, p, ciel, a.kluce), i: 0, stoji: 0 };
  }
  if (!n.body) return Infinity;
  if (n.i === n.body.length - 1) { n.body[n.i] = ciel; }
  const bod = n.body[n.i];
  if (Math.hypot(bod.x - p.x, bod.z - p.z) < 1.2 && Math.abs(bod.y - p.y) >= 1.2 && jeRebrikNaZona(zona)) {   // rebrik: lezie hore / dole
    const dy = bod.y - p.y;
    p.y += Math.sign(dy) * Math.min(Math.abs(dy), 1.7 * dt);
    p.x += (bod.x - p.x) * Math.min(1, 6 * dt); p.z += (bod.z - p.z) * Math.min(1, 6 * dt);
    a.lezie = 0.2;
    if (Math.abs(bod.y - p.y) < 0.15 && n.i < n.body.length - 1) n.i++;
    return d;
  }
  dverePredKrokom(a, bod);
  const posun = krokPo(p, bod.x, bod.z, rychlost * dt, dt);
  a.hd = otoc(a.hd, Math.atan2(bod.x - p.x, bod.z - p.z), 10 * dt);
  if (Math.hypot(bod.x - p.x, bod.z - p.z) < 0.45 && n.i < n.body.length - 1) n.i++;
  n.stoji = posun < rychlost * dt * 0.3 ? n.stoji + dt : 0;
  if (n.stoji > 0.8) a.nav = null;                 // zaseknuty: nova cesta
  return d;
}

// ---------- zahrievanie siete a dostupnost miest ----------
// Siet sa overuje po kuskoch (nieco ms za snimok), potom sa vypocita, ktore uzly su navzajom dosiahnutelne s hlavnou casou osady.
// Miesta a postele mimo nej (vnutro budovy so zlymi dverami...) piráti nepouzivaju.
export function zahrejSiet(zona = 'pevnost', rozpoctMs = 3) {
  const s = sietZony(zona);
  if (s.hotova) return true;
  const t0 = performance.now();
  s.zahrej ??= 0;
  while (s.zahrej < s.uzly.length && performance.now() - t0 < rozpoctMs) susedia(s, s.zahrej++);
  if (s.zahrej < s.uzly.length) return false;
  const N = s.uzly.length, rev = Array.from({ length: N }, () => []);
  for (let i = 0; i < N; i++) { if (!s.hrany.has(i)) susedia(s, i); for (const [j] of s.hrany.get(i)) rev[j].push(i); }   // brana sa pocas zahrievania mohla zmenit (hrany sa vymazali)
  const bfs = nasl => { const v = new Set([start]), f = [start]; while (f.length) { const i = f.pop(); for (const j of nasl(i)) if (!v.has(j)) { v.add(j); f.push(j); } } return v; };
  const start = PEVNOST.uzlyMena?.m_st ?? 0;
  const F = bfs(i => s.hrany.get(i).map(h => h[0])), R = bfs(i => rev[i]);
  s.ok = new Set([...F].filter(i => R.has(i)));
  s.hotova = true;
  return true;
}
// je miesto (x,y,z) spojene s hlavnou sietou? (kym sa siet nezahriala, vsetko ano)
export function miestoDostupne(m, zona = 'pevnost') {
  const s = sietZony(zona);
  if (!s.hotova) return true;
  if (m.ok !== undefined) return m.ok;
  let ok = false, k = 0;
  for (const [i] of blizke(s, m)) { if (priechodneBezDveri(s.uzly[i], m)) { ok = s.ok.has(i); break; } if (++k > 7) break; }
  return (m.ok = ok);
}

// diagnostika grafu: pocet uzlov/hran, vyhodene hrany, nedosiahnutelne uzly z uzla `od` (meno alebo index)
export function diagnostikaSiete(zona = 'pevnost', od = 0) {
  const s = sietZony(zona);
  s.uzly.forEach((_, i) => susedia(s, i));
  const start = typeof od === 'string' ? PEVNOST.uzlyMena[od] : od, videne = new Set([start]), fronta = [start];
  while (fronta.length) { const i = fronta.pop(); for (const [j] of susedia(s, i)) if (!videne.has(j)) { videne.add(j); fronta.push(j); } }
  const mena = Object.entries(PEVNOST.uzlyMena || {}), nm = i => mena.find(([, v]) => v === i)?.[0] ?? i;
  return { uzlov: s.uzly.length, zleHrany: s.zle.map(([i, j]) => nm(i) + '->' + nm(j)), nedosiahnutelne: s.uzly.map((_, i) => i).filter(i => !videne.has(i)).map(nm), siet: s };
}

export function otoc(a, b, k) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * Math.min(1, k);
}

// vyvojarsky nastroj: navrhne doplnkove hrany (SPOJE v obsah/pirati.js), ktore spoja osamotene casti siete osady (obe smery overene chodzou)
export function navrhniSpoje(zona = 'pevnost') {
  const s = sietZony(zona), N = s.uzly.length, mena = Object.keys(PEVNOST.uzlyMena);
  const obe = (a, b) => jeRebrik(a, b) || bezDveri(() => dojdeSa(a, b) && dojdeSa(b, a));
  const adj = Array.from({ length: N }, () => new Set());
  for (const [i, j] of PEVNOST.hrany.pevnost) if (obe(s.uzly[i], s.uzly[j])) { adj[i].add(j); adj[j].add(i); }
  const komp = () => { const comp = new Array(N).fill(-1), comps = []; for (let i = 0; i < N; i++) { if (comp[i] >= 0) continue; const c = [i]; comp[i] = comps.length; for (let k = 0; k < c.length; k++) for (const j of adj[c[k]]) if (comp[j] < 0) { comp[j] = comps.length; c.push(j); } comps.push(c); } return { comp, comps }; };
  const pridane = [];
  for (let kolo = 0; kolo < 60; kolo++) {
    const { comp, comps } = komp();
    if (comps.length === 1) break;
    const najv = Math.max(...comps.map(c => c.length));
    let spojene = false;
    for (const ci of comps.map((_, i) => i).sort((a, b) => comps[a].length - comps[b].length)) {
      if (comps[ci].length === najv) continue;
      const kand = [];
      for (const i of comps[ci]) for (let j = 0; j < N; j++) {
        if (comp[j] === ci) continue;
        const h = Math.hypot(s.uzly[i].x - s.uzly[j].x, s.uzly[i].z - s.uzly[j].z);
        if (h < 30 && Math.abs(s.uzly[i].y - s.uzly[j].y) < 6) kand.push([h, i, j]);
      }
      kand.sort((a, b) => a[0] - b[0]);
      for (const [, i, j] of kand.slice(0, 80)) if (obe(s.uzly[i], s.uzly[j])) { adj[i].add(j); adj[j].add(i); pridane.push([mena[i], mena[j]]); spojene = true; break; }
      if (spojene) break;
    }
    if (!spojene) break;
  }
  const { comps } = komp();
  return { pridane, zostava: comps.map(c => c.map(i => mena[i])).filter(c => c.length < N / 2).map(c => c.slice(0, 5).join(',') + ' (' + c.length + ')') };
}
