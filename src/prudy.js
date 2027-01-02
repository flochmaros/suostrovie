// Morske prudy: 23 prudov po svete (lomene ciary s rychlostou a sirkou) + vir Kotla (kruh).
// Hrac cita more ocami: pruhy peny a drobne vlnky v smere prudu, plavajuce riasy a drevo, sum vody.
//   prudNa(x, z, out?)  -> { vx, vz, sila, id }   vektor prudu v m/s (mak. okraje), sila 0..1; rychle (mriezka 128 m)
//   aktualizujPrudy(dt, cas, k)   z main.js kazdy snimok: unasa lode a plavajuceho hraca, objavuje useky na mape, kresli pruhy
//   kresliPrudyNaMape(c, X, Z, m, w, h, vsetko)   sipky prudov na namornej mape (mapa.js)
//   ulozPrudy() / nacitajPrudy(d)                  useky, ktorymi hrac preplaval (uklada sa spolu s hmlou, hmla.js)
//   zoznamPrudov()                                 dalsie moduly (skalne polia): [{ id, meno, v, hw, body: [[x,z]..] }]
// Polohy bodov su vypocitane vopred (obsah/prudy_data.js): prud vedie vodou aspon 150 m od brehu; Burkovy prstenec a Protiprud
// su vygenerovane okolo pasma 4 tak, aby kazdy ostrov pasma 4 lezal do 300 m od niektoreho prudu. Prepocet: hra.prudy().prepocitaj().
import * as THREE from 'three';
import { vyskaTerenu, MENOVANE_OSTROVY, ostrovVBunke, pasmo, polomerRetaze, BUNKA } from './svet.js';
import { vyskaVody, prudUniformy, stopaLode, burkaVlny } from './ocean.js';
import { klavesy } from './vstup.js';
import { zvukovyKontext } from './zvuk.js';
import { PRUDY_DATA } from './obsah/prudy_data.js';
import { dev as devF2 } from './dev.js';
import { KOTVA } from './kotva.js';

// ---------- tabulka prudov (NAVRH.md, sekcia More) ----------
// v = rychlost v strede (m/s), sirka = cela sirka (m), p4 = pasmo 4 (burka a majak 4 menia silu), breh = min. vzdialenost od brehu (m)
export const DEFS = [
  { id: 'kolotoc', meno: 'Domovský kolotoč', v: 0.8, sirka: 220, zavrety: true, body: [[700, -450], [1150, -100], [1450, 450], [1000, 1000], [400, 1350], [-250, 1050], [-700, 600], [-750, -150], [-200, -700]] },
  { id: 'zivicna_stopa', meno: 'Živičná stopa', v: 1.5, sirka: 160, body: [[300, -700], [500, -1150]] },
  { id: 'zivicny_navrat', meno: 'Živičný návrat', v: 1.5, sirka: 160, body: [[850, -1300], [1000, -600], [700, -450]] },
  { id: 'mangrovovy_tah', meno: 'Mangrovový ťah', v: 1.5, sirka: 160, body: [[-700, 700], [-1150, 650]] },
  { id: 'mangrovovy_navrat', meno: 'Mangrovový návrat', v: 1.5, sirka: 160, body: [[-1200, 350], [-750, 0], [-750, -150]] },
  { id: 'zelezna_cesta', meno: 'Železná cesta', v: 2.5, sirka: 200, body: [[-1350, 200], [-600, -850], [500, -950], [1500, -800], [2400, -650], [2650, -600]] },
  { id: 'sirny_navrat', meno: 'Sírny návrat', v: 2.0, sirka: 200, body: [[2750, 400], [2000, 700], [1500, 900], [1000, 1000], [300, 1450], [-400, 1300], [-1100, 1000], [-1350, 850]] },
  { id: 'teply_prieliv', meno: 'Teplý prieliv', v: 1.5, sirka: 140, body: [[3050, -250], [3080, 100]] },
  { id: 'tichy_prud', meno: 'Tichý prúd', v: 1.0, sirka: 200, body: [[700, 1350], [1500, 1900], [2150, 2250]] },
  { id: 'zatocky_navrat', meno: 'Zátocký návrat', v: 1.5, sirka: 160, body: [[2550, 2100], [2900, 1200], [3050, 650]] },
  { id: 'brana_burok', meno: 'Brána búrok', v: 3.0, sirka: 220, p4: true, body: [[3350, 380], [4150, 550]] },
  { id: 'dlha_cesta_domov', meno: 'Dlhá cesta domov', v: 2.5, sirka: 220, p4: true, body: [[4000, -1000], [3300, -1100], [2200, -1500], [1300, -1500], [900, -450]] },
  { id: 'perlova_spojka', meno: 'Perlová spojka', v: 1.5, sirka: 160, p4: true, body: [[4400, 250], [4350, -500], [4300, -850]] },
  { id: 'zubata_skratka', meno: 'Zubatá skratka', v: 3.5, sirka: 180, p4: true, past: true, body: [[4750, 450], [4940, 0], [5200, -500]] },
  { id: 'paseracky_kanal', meno: 'Pašerácky kanál', v: 2.0, sirka: 140, p4: true, skryty: true, breh: 95, body: [[5300, -1480], [5420, -1300], [5300, -1050]] },
  { id: 'vrakovy_tah', meno: 'Vrakový ťah', v: 3.0, sirka: 180, p4: true, past: true, body: [[5300, 1500], [4750, 1450]] },
  { id: 'burkovy_prstenec', meno: 'Búrkový prstenec', v: 3.0, sirka: 260, p4: true, zavrety: true, gen: { k: 1, smer: 1 } },
  { id: 'protiprud', meno: 'Protiprúd', v: 1.5, sirka: 220, p4: true, zavrety: true, gen: { k: 0, smer: -1 } },
  { id: 'severna_brana', meno: 'Severná brána', v: 3.0, sirka: 220, body: [[560, -1950], [450, -3000], [200, -3600]] },
  { id: 'zapadny_navrat', meno: 'Západný návrat', v: 2.5, sirka: 200, body: [[-4100, 200], [-2800, 450], [-1900, 600]] },
  // M7: z laguny Kotla von cez vychodnu branu a dalej ~1 km do Hmly. Kym kraken zije, tlaci spat do viru (blokada); po nom je to rychla cesta von.
  { id: 'prieliv_do_hmly', meno: 'Prieliv do Hmly', v: 3.0, sirka: 90, p4: true, kraken: true, rucny: true, body: [[5655, 786], [5710, 786], [6150, 790], [6720, 800]] },
  { id: 'juzny_navrat', meno: 'Južný návrat', v: 2.5, sirka: 200, body: [[420, 4300], [1200, 3300], [2200, 2700]] },
];
// vir Kotla: kruh okolo laguny Krakenovho kotla; krúti v smere hodin a tiahne do stredu
export const VIR = { id: 'vir_kotla', meno: 'Vír Kotla', x: 5450, z: 800, R: 250, vt: 2.4, vin: 1.5, p4: true };

const BLOKADA = 0.9;                  // sila spatneho tahu v Prielive do Hmly, kym zije kraken (nasobok prudu; ~15 m/s > veslo i plachta)
const BH = 0.35;                      // jadro (plna sila) = BH * polsirka, od jadra po okraj mak. dozvukanie
const MAX_V = 5.0;                    // strop sucet prudov (m/s)
const CELL = 128;
const SEG_USEK = 3;
// M6: prudy ako cesty. Lod v prude ide JAZDA-krat rychlejsie nez "fyzicky" prud (pri Zeleznej ceste ~14 m/s = ~5,5 min na 4,7 km);
// plavec len 2x (5 m/s), vizualne vlnky/pruhy sa posuvaju 0,8 * JAZDA (lod voci vode mierne ide)
export const JAZDA = 5.8, JAZDA_PLAVEC = 2.0, VIZ = JAZDA * 0.8;
const ZAB = 1.4;                       // s: zotrvacnost lode (rozbeh do prudu)
const TEX_N = 128, TEX_L = 1536, TEX_C = TEX_L / TEX_N;     // flow-map: 128 x 128 buniek po 12 m okolo hraca                   // 1 usek na mape = 3 body ciary (~330 m)

// ---------- stav ----------
export const PODM = { burka: 0, burkaCiel: 0, maj4: false, krakenVyhra: false, svetlo: 1, nasobok: 1 };
export const prudy = [];              // { id, meno, v, hw, p4, skryty, zavrety, body:[{x,z}], seg:[...], objavene: Uint8Array }
const grid = new Map();
let pripravene = false, verziaPrudov = 0;
export const verziaMapy = () => verziaPrudov;
const LAD = { zobraz: false };                 // ladenie: hra.prudy().ukaz()

const hladke = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function pripravPrud(d, body) {
  const p = { past: !!d.past, id: d.id, meno: d.meno, v: d.v, hw: d.sirka / 2, p4: !!d.p4, skryty: !!d.skryty, kraken: !!d.kraken, zavrety: !!d.zavrety, body: body.map(([x, z]) => ({ x, z })), seg: [], objavene: null };
  const n = p.body.length, m = p.zavrety ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = p.body[i], b = p.body[(i + 1) % n], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    p.seg.push({ x0: a.x, z0: a.z, dx, dz, len, len2: len * len, ux: dx / len, uz: dz / len, i });
  }
  p.objavene = new Uint8Array(Math.ceil(p.seg.length / SEG_USEK));
  return p;
}

function zaradDoMriezky(p) {
  for (const s of p.seg) {
    const x0 = Math.min(s.x0, s.x0 + s.dx) - p.hw, x1 = Math.max(s.x0, s.x0 + s.dx) + p.hw;
    const z0 = Math.min(s.z0, s.z0 + s.dz) - p.hw, z1 = Math.max(s.z0, s.z0 + s.dz) + p.hw;
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      const k = i * 65536 + j;
      let l = grid.get(k);
      if (!l) grid.set(k, l = []);
      l.push(p, s);
    }
  }
}

function postav() {
  if (pripravene) return;
  pripravene = true;
  for (const d of DEFS) {
    const f = PRUDY_DATA[d.id], body = f ? Array.from({ length: f.length >> 1 }, (_, i) => [f[2 * i], f[2 * i + 1]]) : d.body;     // data su plocha pole x, z, x, z...
    if (!body) continue;                                          // vygenerovany prud bez dat: zatial nie je
    const p = pripravPrud(d, body);
    prudy.push(p); zaradDoMriezky(p);
  }
}

// ---------- vektor prudu ----------
const TMP_P = [], TMP_D = [], TMP_S = [], TMP_T = [];
let posledny = { p: null, s: null, d: 0, t: 0 };                // prud s najvacsou silou v poslednom volani prudNa
const NUL = { vx: 0, vz: 0, sila: 0, id: null };

export function prudNa(x, z, out) {
  if (!pripravene) postav();
  const r = out || { vx: 0, vz: 0, sila: 0, id: null };
  r.vx = 0; r.vz = 0; r.sila = 0; r.id = null; posledny.p = null;
  let best = 0;
  const l = grid.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL));
  if (l) {
    let n = 0;
    for (let q = 0; q < l.length; q += 2) {                      // z kazdeho prudu len najblizsi usek (v zlomoch by sa inak scitali dva)
      const p = l[q], s = l[q + 1];
      let t = ((x - s.x0) * s.dx + (z - s.z0) * s.dz) / s.len2;
      const tr = t;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - s.x0 - t * s.dx, z - s.z0 - t * s.dz);
      if (d >= p.hw) continue;
      let k = TMP_P.indexOf(p);
      if (k < 0 || k >= n) { TMP_P[n] = p; TMP_D[n] = d; TMP_S[n] = s; TMP_T[n] = tr; n++; }
      else if (d < TMP_D[k]) { TMP_D[k] = d; TMP_S[k] = s; TMP_T[k] = tr; }
    }
    for (let k = 0; k < n; k++) {
      const p = TMP_P[k], s = TMP_S[k];
      let mag = p.v * (1 - hladke(p.hw * BH, p.hw, TMP_D[k])) * (p.p4 ? PODM.nasobok : PODM.burkaNas);
      if (p.kraken && !PODM.krakenVyhra) mag *= -BLOKADA;               // M7: kym kraken zije, Prieliv do Hmly tlaci spat do viru (nedostanes sa von)
      if (!p.zavrety) {                                              // zaciatok a koniec prudu: plynuly nabeh / dobeh (nie nahly stop)
        if (s.i === 0) mag *= hladke(0, p.kraken ? 25 : 90, TMP_T[k] * s.len);
        if (s.i === p.seg.length - 1) mag *= hladke(0, 260, (1 - TMP_T[k]) * s.len);
      }
      r.vx += s.ux * mag; r.vz += s.uz * mag;
      if (Math.abs(mag) > best) { best = Math.abs(mag); r.id = p.id; posledny.p = p; posledny.s = s; posledny.d = TMP_D[k]; posledny.t = TMP_T[k]; }
    }
  }
  // vir Kotla
  const vx = x - VIR.x, vz = z - VIR.z, vd2 = vx * vx + vz * vz, lim = VIR.R * 1.15;
  if (vd2 < lim * lim) {
    const d = Math.sqrt(vd2) || 1, f = (1 - hladke(VIR.R * 0.6, lim, d)) * hladke(8, 50, d) * PODM.virNas;
    const tx = -vz / d, tz = vx / d;                                // dotycnica v smere hodin (z smeruje dole na mape)
    const mx = tx * VIR.vt * f - vx / d * VIR.vin * f, mz = tz * VIR.vt * f - vz / d * VIR.vin * f, mg = Math.hypot(mx, mz);
    r.vx += mx; r.vz += mz;
    if (mg > best) { best = mg; r.id = VIR.id; posledny.p = VIR; posledny.s = null; posledny.d = Math.abs(d - VIR.R * 0.8); }
  }
  const mv = Math.hypot(r.vx, r.vz);
  if (mv > Math.max(best * 1.3, 0.001) && mv > 0) { const k = Math.max(best * 1.3, 0.001) / mv; r.vx *= k; r.vz *= k; }
  if (mv > MAX_V) { r.vx *= MAX_V / mv; r.vz *= MAX_V / mv; }
  r.sila = Math.min(1, Math.hypot(r.vx, r.vz) / 3);
  return r;
}
PODM.burkaNas = 1; PODM.virNas = 1;

export const zoznamPrudov = () => { postav(); return prudy.map(p => ({ id: p.id, meno: p.meno, v: p.v, hw: p.hw, p4: p.p4, kraken: p.kraken, zavrety: p.zavrety, body: p.body.map(b => [b.x, b.z]) })).concat([{ id: VIR.id, meno: VIR.meno, v: VIR.vt, hw: VIR.R, p4: true, kruh: [VIR.x, VIR.z, VIR.R], body: [] }]); };

// ---------- generovanie bodov (dev / konzola: hra.prudy().prepocitaj()) ----------
const jeSuch = (x, z) => vyskaTerenu(x, z) > -0.8;
const SMERY = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);

function zhusti(body, krok, zavrety) {
  const o = [], n = body.length, m = zavrety ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = body[i], b = body[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(d / krok));
    for (let j = 0; j < k; j++) o.push({ x: a[0] + (b[0] - a[0]) * j / k, z: a[1] + (b[1] - a[1]) * j / k });
  }
  if (!zavrety) o.push({ x: body[n - 1][0], z: body[n - 1][1] });
  return o;
}
// odsunie ciaru od brehu (suchy bod do polomeru breh m): odpudiva sily od suchych vzoriek + jemne vyhladenie
function odsunOdBrehu(p, breh, zavrety, kolo = 16, maxPosun = 450) {
  const orig = p.map(q => ({ x: q.x, z: q.z })), n = p.length;
  for (let it = 0; it < kolo; it++) {
    let zmena = 0;
    for (let i = 0; i < n; i++) {
      const q = p[i]; let px = 0, pz = 0, hit = 0;
      for (const rad of [breh * 0.5, breh]) for (const [c, s] of SMERY) if (jeSuch(q.x + c * rad, q.z + s * rad)) { const w = (breh + 25 - rad) / breh; px -= c * w; pz -= s * w; hit++; }
      if (hit) { const l = Math.hypot(px, pz) || 1; q.x += px / l * 28; q.z += pz / l * 28; zmena++; }
    }
    for (let i = zavrety ? 0 : 1; i < (zavrety ? n : n - 1); i++) {            // vyhladenie (konce ostanu)
      const a = p[(i + n - 1) % n], b = p[(i + 1) % n], q = p[i];
      q.x += ((a.x + b.x) / 2 - q.x) * 0.25; q.z += ((a.z + b.z) / 2 - q.z) * 0.25;
    }
    for (let i = 0; i < n; i++) {                                              // nezosmykni sa daleko od zadania
      const dx = p[i].x - orig[i].x, dz = p[i].z - orig[i].z, d = Math.hypot(dx, dz);
      if (d > maxPosun) { p[i].x = orig[i].x + dx / d * maxPosun; p[i].z = orig[i].z + dz / d * maxPosun; }
    }
    if (!zmena && it > 2) break;
  }
  return p;
}
function prevzorkuj(p, krok, zavrety) {
  const n = p.length, o = [];
  let ost = 0, a = p[0]; o.push([Math.round(a.x), Math.round(a.z)]);
  const m = zavrety ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const b = p[(i + 1) % n], d = Math.hypot(b.x - a.x, b.z - a.z);
    let t = krok - ost;
    while (t <= d) { o.push([Math.round(a.x + (b.x - a.x) * t / d), Math.round(a.z + (b.z - a.z) * t / d)]); t += krok; }
    ost = d - (t - krok);
    a = b;
  }
  if (!zavrety) o.push([Math.round(p[n - 1].x), Math.round(p[n - 1].z)]);
  else if (Math.hypot(o[o.length - 1][0] - o[0][0], o[o.length - 1][1] - o[0][1]) < krok * 0.4) o.pop();
  return o;
}

// ostrovy pasma 4 (rucne + ostrovceky); R = polomer
export function ostrovyPasma4() {
  const v = [], videne = new Set();
  const pridaj = o => { if (o && !videne.has(o)) { videne.add(o); if (pasmo(o.x, o.z) === 4) v.push(o); } };
  MENOVANE_OSTROVY.forEach(pridaj);
  for (let bz = -14; bz <= 14; bz++) for (let bx = -14; bx <= 14; bx++) pridaj(ostrovVBunke(bx, bz));
  return v;
}
const SC = BUNKA / 2;
const PRIEMER = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// okruh okolo pasma 4 pozdlz retaze k (0 vnutorna, 1 vonkajsia): vnutornou stranou ostrovov skupiny, ktore su k nej najblizsie
function okruh(k, smer, ostrovy, zakladPosun, N = 360) {
  const skup = ostrovy.filter(o => {
    const a = Math.atan2(o.z - SC, o.x - SC), r = Math.hypot(o.x - SC, o.z - SC);
    return Math.abs(r - polomerRetaze(k, a)) <= Math.abs(r - polomerRetaze(1 - k, a));
  }).map(o => {
    const a = Math.atan2(o.z - SC, o.x - SC), r = Math.hypot(o.x - SC, o.z - SC);
    return { a, d: Math.max(-400, Math.min(520, r - o.R - 190 - (polomerRetaze(k, a) - zakladPosun))) };
  });
  const body = [];
  for (let i = 0; i < N; i++) {
    const a = -Math.PI + i * 2 * Math.PI / N;
    let sw = 0, sd = 0;
    for (const s of skup) { const w = Math.exp(-Math.pow(PRIEMER(a, s.a) / 0.018, 2)); sw += w; sd += w * s.d; }
    const r = polomerRetaze(k, a) - zakladPosun + sd / (sw + 0.02);
    body.push([SC + Math.cos(a) * r, SC + Math.sin(a) * r]);
  }
  return smer > 0 ? body : body.reverse();
}

export function nepokryteOstrovy(data, dosah = 300) {
  const ciary = Object.entries(data).map(([id, b]) => b);
  return ostrovyPasma4().filter(o => {
    let naj = Infinity;
    for (const b of ciary) for (let i = 0; i < b.length; i++) {
      const a = b[i], c = b[(i + 1) % b.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((o.x - a[0]) * dx + (o.z - a[1]) * dz) / l2));
      naj = Math.min(naj, Math.hypot(o.x - a[0] - t * dx, o.z - a[1] - t * dz));
    }
    return naj - o.R > dosah;
  }).map(o => ({ id: o.id || `${o.bx},${o.bz}`, x: Math.round(o.x), z: Math.round(o.z), R: Math.round(o.R) }));
}

export function prepocitajPrudy(P = {}) {
  const ostrovy = ostrovyPasma4(), data = {}, t0 = performance.now();
  const posun = P.posun ?? [100, 300];
  for (const d of DEFS) {
    const zav = !!d.zavrety;
    let hr = d.gen ? zhusti(okruh(d.gen.k, d.gen.smer, ostrovy, posun[d.gen.k]), 70, true) : zhusti(d.body, 70, zav);
    if (!d.rucny) odsunOdBrehu(hr, d.breh ?? 150, zav);                     // rucny prud (uzka brana Kotla) sa od brehu neodsuva
    data[d.id] = prevzorkuj(hr, 110, zav);
  }
  return { data, ms: Math.round(performance.now() - t0), nepokryte: nepokryteOstrovy(data) };
}

// ---------- objavovanie (mapa) ----------
const objavId = p => p.id;
function objavUsek(p, s) {
  const u = Math.floor(s.i / SEG_USEK);
  if (!p.objavene[u]) { p.objavene[u] = 1; verziaPrudov++; }
}
export function ulozPrudy() {
  const o = {};
  for (const p of prudy) { const u = []; for (let i = 0; i < p.objavene.length; i++) if (p.objavene[i]) u.push(i); if (u.length) o[p.id] = u; }
  o._videny = prudy.filter(p => p.videny).map(p => p.id);      // prudy, ktorych nazov uz hrac videl (fanfara len prvy raz)
  return o;
}
export function nacitajPrudy(d) {
  postav();
  if (!d) return;
  for (const id of d._videny || []) { const p = prudy.find(q => q.id === id); if (p) p.videny = true; }
  for (const p of prudy) for (const i of d[p.id] || []) if (i < p.objavene.length) p.objavene[i] = 1;
  verziaPrudov++;
}
export function odkryVsetkyPrudy() { postav(); for (const p of prudy) p.objavene.fill(1); verziaPrudov++; }

// ---------- kreslenie na mape ----------
// prepinac "Prudy" na mape (tlacidlo + klavesa P v mapa.js), stav sa pamata v prehliadaci
let zapnuteNaMape = true;
try { zapnuteNaMape = localStorage.getItem('prudyNaMape') !== '0'; } catch (e) { /* nic */ }
export const prudyNaMape = () => zapnuteNaMape;
export function prepniPrudyNaMape(b = !zapnuteNaMape) {
  zapnuteNaMape = !!b;
  try { localStorage.setItem('prudyNaMape', b ? '1' : '0'); } catch (e) { /* nic */ }
  return zapnuteNaMape;
}
// pasce (cervenkaste): Vrakovy tah, Zubata skratka, Vir Kotla
const FARBY = { norm: ['rgba(28,98,122,.68)', 'rgba(14,70,92,.95)'], past: ['rgba(176,52,38,.72)', 'rgba(130,28,20,.95)'] };
export function kresliPrudyNaMape(c, X, Z, m, w, h, vsetko) {
  if (!zapnuteNaMape) return;
  postav();
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  const obrys = 'rgba(240,226,190,.55)';
  for (const p of prudy) {
    const n = p.body.length, nm = p.zavrety ? n : n - 1, F = FARBY[p.past ? 'past' : 'norm'];
    const ukaz = i => vsetko || p.objavene[Math.floor(i / SEG_USEK)];
    if (p.skryty && !vsetko && !p.objavene.some(v => v)) continue;          // Pasersky kanal: uplne skryty do objavenia
    if (p.kraken && !PODM.krakenVyhra) { if (vsetko || VIR.objaveny || p.objavene.some(v => v)) kresliZatarasene(c, p, X, Z, m); continue; }   // M7: zatarasene krakenom
    const hr = 1.6 + p.v * 0.95;                                              // hrubka podla sily prudu
    const kresliUsek = (a, b, objav) => {
      if (b <= a) return;
      c.beginPath(); c.moveTo(X(p.body[a % n].x), Z(p.body[a % n].z));
      for (let i = a + 1; i <= b; i++) c.lineTo(X(p.body[i % n].x), Z(p.body[i % n].z));
      if (objav) {
        c.lineWidth = hr + 2.5; c.strokeStyle = obrys; c.stroke();
        c.lineWidth = hr; c.strokeStyle = F[0]; c.stroke();
      } else {                                                                // neobjavene: slabe ciarkovane sipky (hrac tusi, ze tam nieco je)
        c.setLineDash([7, 9]); c.lineWidth = 1.4; c.strokeStyle = p.past ? 'rgba(150,50,36,.4)' : 'rgba(30,90,110,.4)'; c.stroke(); c.setLineDash([]);
      }
      let dl = 40;
      for (let i = a; i < b; i++) {
        const A = p.body[i % n], B = p.body[(i + 1) % n], sx = X(A.x), sy = Z(A.z), ex = X(B.x), ey = Z(B.z);
        dl += Math.hypot(ex - sx, ey - sy);
        if (dl >= 64) {
          dl = 0; const t = Math.atan2(ey - sy, ex - sx), mx = (sx + ex) / 2, my = (sy + ey) / 2, s = 4 + hr * 0.9;
          c.beginPath(); c.moveTo(mx - Math.cos(t - 0.5) * s * 1.5, my - Math.sin(t - 0.5) * s * 1.5); c.lineTo(mx + Math.cos(t) * s * 0.4, my + Math.sin(t) * s * 0.4); c.lineTo(mx - Math.cos(t + 0.5) * s * 1.5, my - Math.sin(t + 0.5) * s * 1.5);
          if (objav) { c.lineWidth = hr * 0.5 + 2.4; c.strokeStyle = obrys; c.stroke(); c.lineWidth = hr * 0.5 + 0.8; c.strokeStyle = F[1]; c.stroke(); }
          else { c.lineWidth = 1.2; c.strokeStyle = p.past ? 'rgba(150,50,36,.4)' : 'rgba(30,90,110,.4)'; c.stroke(); }
        }
      }
    };
    let uz = 0, a = 0, stav = ukaz(0);
    for (let i = 1; i <= nm; i++) {
      const st = i < nm ? ukaz(i) : null;
      if (st !== stav) {
        if (stav || !p.skryty) kresliUsek(a, i, !!stav);
        if (stav && m > 0.2 && !uz) { uz = 1; menoPrudu(c, p, X, Z, a, i, n); }
        a = i; stav = st;
      }
    }
  }
  if (vsetko || VIR.objaveny) {                                      // vir Kotla: ked sa don dostal hrac (alebo dev)
    const x = X(VIR.x), y = Z(VIR.z), r = VIR.R * m;
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(150,40,28,.85)'; c.setLineDash([6, 5]);
    for (let q = 0; q < 2; q++) { c.beginPath(); c.arc(x, y, r * (q ? 0.55 : 1), 0.3, 0.3 + 4.9); c.stroke(); }
    c.setLineDash([]);
  } else {
    c.setLineDash([4, 9]); c.lineWidth = 1.2; c.strokeStyle = 'rgba(150,50,36,.35)'; c.beginPath(); c.arc(X(VIR.x), Z(VIR.z), VIR.R * m, 0.3, 5.2); c.stroke(); c.setLineDash([]);
  }
  c.restore();
}
// Prieliv do Hmly, kym zije kraken: siva prerusovana ciara s krizikom a napisom (po krakenovi sa kresli ako kazdy iny prud)
function kresliZatarasene(c, p, X, Z, m) {
  c.beginPath(); c.moveTo(X(p.body[0].x), Z(p.body[0].z));
  for (let i = 1; i < p.body.length; i++) c.lineTo(X(p.body[i].x), Z(p.body[i].z));
  c.setLineDash([7, 8]); c.lineWidth = 3; c.strokeStyle = 'rgba(120,124,128,.85)'; c.stroke(); c.setLineDash([]);
  const q = p.body[1], x = X(q.x), y = Z(q.z), r = 7;
  c.lineWidth = 2.6; c.strokeStyle = 'rgba(150,40,28,.9)';
  c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke();
  if (m > 0.2) {
    c.font = 'italic 15px "Caveat Brush", cursive'; c.textAlign = 'center';
    c.lineWidth = 4; c.strokeStyle = 'rgba(240,226,190,.9)'; c.strokeText('Zatarasené krakenom', x + 40, y - 14);
    c.fillStyle = '#5a5e62'; c.fillText('Zatarasené krakenom', x + 40, y - 14);
  }
}
function menoPrudu(c, p, X, Z, a, b, n) {
  const i = Math.floor((a + b) / 2) % n, q = p.body[i];
  c.font = 'italic 15px "Caveat Brush", cursive'; c.textAlign = 'center';
  c.lineWidth = 4; c.strokeStyle = 'rgba(240,226,190,.9)'; c.strokeText(p.meno, X(q.x), Z(q.z) - 10);
  c.fillStyle = '#1d5a70'; c.fillText(p.meno, X(q.x), Z(q.z) - 10);
}

// ---------- vzhlad: pruhy peny, vlnky, plavajuce riasy a drevo (len okolo hraca) ----------
const R_VIS = 120;
let scena = null, pruhy = null, drevo = null, riasy = null, ladLinie = null;
const N_PRUHOV = 340, N_PLAV = 22;
const pr = { x: new Float32Array(N_PRUHOV), z: new Float32Array(N_PRUHOV), vek: new Float32Array(N_PRUHOV).fill(1e9), zivot: new Float32Array(N_PRUHOV), L: new Float32Array(N_PRUHOV), W: new Float32Array(N_PRUHOV), a: new Float32Array(N_PRUHOV) };
const pl = [];                                                        // plavajuce veci: { x, z, rot, typ, zije }
const _m = new THREE.Matrix4(), _col = new THREE.Color(), _o = new THREE.Object3D();
const _v = { vx: 0, vz: 0, sila: 0, id: null };

function textura() {                       // potrhany pruh peny: tenke prerusovane vlakna, okraje aj konce sa rozplynu
  const W = 256, H = 32, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), id = g.createImageData(W, H);
  const hh = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return q - Math.floor(q); };
  const sm = t => t * t * (3 - 2 * t);
  const sum = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return (hh(i, j) * (1 - u) + hh(i + 1, j) * u) * (1 - v) + (hh(i, j + 1) * (1 - u) + hh(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = x / W, b = Math.abs(y / H * 2 - 1 + 0.35 * (sum(x / 45, 3) - 0.5));
    const obal = Math.pow(Math.sin(Math.PI * a), 1.3) * Math.pow(Math.max(0, 1 - b * b), 2);
    const n = sum(x / 34, y / 4) * 0.6 + sum(x / 11, y / 2.2 + 9) * 0.4;
    const k = (y * W + x) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = 255;
    const diery = sm(Math.min(1, Math.max(0, (sum(x / 17, y / 7 + 21) - 0.3) * 2.6)));   // pruh sa trha na chumace
    id.data[k + 3] = Math.round(255 * Math.min(1, Math.max(0, (n - 0.42) * 3.2)) * obal * diery * 0.9);
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function initPrudy(s) {
  scena = s; postav();
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  pruhy = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: textura(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), N_PRUHOV);
  pruhy.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N_PRUHOV * 3), 3);
  pruhy.frustumCulled = false; pruhy.renderOrder = 3; pruhy.count = N_PRUHOV; scena.add(pruhy);
  const gd = new THREE.CylinderGeometry(0.09, 0.11, 1.6, 6).rotateZ(Math.PI / 2);
  drevo = new THREE.InstancedMesh(gd, new THREE.MeshStandardMaterial({ color: 0x6f4f31, roughness: 0.95, flatShading: true }), N_PLAV);
  const gr = new THREE.IcosahedronGeometry(0.55, 0).scale(1.3, 0.2, 1);
  riasy = new THREE.InstancedMesh(gr, new THREE.MeshStandardMaterial({ color: 0x2f6a35, roughness: 1, flatShading: true }), N_PLAV);
  for (const im of [drevo, riasy]) { im.frustumCulled = false; scena.add(im); im.count = 0; }
  for (let i = 0; i < N_PLAV * 2; i++) pl.push({ x: 0, z: 0, rot: 0, typ: i % 2, zije: false, ph: Math.random() * 6.28 });
  // ladiaca vizualizacia (F2): ciary prudov nad vodou
  const poz = [];
  for (const p of prudy) { const n = p.body.length; for (let i = 0; i < (p.zavrety ? n : n - 1); i++) { const a = p.body[i], b = p.body[(i + 1) % n]; poz.push(a.x, 3, a.z, b.x, 3, b.z); } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
  ladLinie = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xff3df0, depthTest: false, fog: false }));
  ladLinie.frustumCulled = false; ladLinie.visible = false; ladLinie.renderOrder = 10; scena.add(ladLinie);
}

function aktualizujVizual(dt, cas, sx, sz) {
  const den = 0.3 + 0.7 * PODM.svetlo;
  const sila0 = prudNa(sx, sz, _v).sila;
  // pruhy a vlnky
  for (let i = 0; i < N_PRUHOV; i++) {
    let zije = pr.vek[i] < pr.zivot[i];
    if (zije) {
      const v = prudNa(pr.x[i], pr.z[i], _v);
      if (v.sila < 0.04 || Math.hypot(pr.x[i] - sx, pr.z[i] - sz) > R_VIS * 1.2) zije = false;
      else { pr.x[i] += v.vx * dt * VIZ; pr.z[i] += v.vz * dt * VIZ; pr.vek[i] += dt; pr.a[i] = Math.sin(Math.PI * pr.vek[i] / pr.zivot[i]) * (0.3 + 0.7 * v.sila); }
    }
    if (!zije) {
      pr.vek[i] = 1e9; pr.a[i] = 0;
      const u = Math.random() * 6.283, d = 8 + Math.random() * (R_VIS - 8), x = sx + Math.cos(u) * d, z = sz + Math.sin(u) * d, v = prudNa(x, z, _v);
      if (v.sila > 0.08 && Math.random() < 0.15 + v.sila) {
        pr.x[i] = x; pr.z[i] = z; pr.vek[i] = 0; pr.zivot[i] = 1.8 + Math.random() * 2.2; pr.L[i] = 4 + Math.random() * (4 + 9 * v.sila) * (1 + v.sila); pr.W[i] = 0.7 + Math.random() * 1.1;
      }
    }
    if (pr.vek[i] < 1e8) {
      prudNa(pr.x[i], pr.z[i], _v);
      const th = -Math.atan2(_v.vz, _v.vx), c = Math.cos(th), s = Math.sin(th), L = pr.L[i] * (1 - 0.6 * burkaVlny.k), W = pr.W[i];
      // pruh lezi na vlne: naklonit podla vysky na oboch koncoch (inak trci z vln ako doska)
      const y1 = vyskaVody(pr.x[i] - c * L * 0.35, pr.z[i] + s * L * 0.35, cas), y2 = vyskaVody(pr.x[i] + c * L * 0.35, pr.z[i] - s * L * 0.35, cas), y = (y1 + y2) / 2 + 0.07;
      _m.set(L * c, 0, W * s, pr.x[i], (y2 - y1) / 0.7, 1, 0, y, -L * s, 0, W * c, pr.z[i], 0, 0, 0, 1);
      pruhy.setMatrixAt(i, _m);
      const dl = Math.hypot(pr.x[i] - sx, pr.z[i] - sz), a = pr.a[i] * 1.7 * den * (1 - 0.65 * burkaVlny.k) * Math.min(1, Math.max(0.15, (dl - 6) / 16));   // tesne pri hracovi a v burke slabsie: tam kresli prud sama voda _col.setRGB(a, a, a); pruhy.setColorAt(i, _col);
    } else { _m.makeScale(0, 0, 0); pruhy.setMatrixAt(i, _m); }
  }
  pruhy.instanceMatrix.needsUpdate = true; pruhy.instanceColor.needsUpdate = true;
  // plavajuce drevo a riasy
  let nd = 0, nr = 0;
  for (const q of pl) {
    if (q.zije) {
      const v = prudNa(q.x, q.z, _v);
      if (v.sila < 0.1 || Math.hypot(q.x - sx, q.z - sz) > R_VIS * 1.15) q.zije = false;
      else { q.x += v.vx * dt * VIZ * 0.95; q.z += v.vz * dt * VIZ * 0.95; q.rot += dt * 0.12 * Math.sin(q.ph + cas * 0.3); }
    }
    if (!q.zije && sila0 > 0.05 && Math.random() < dt * 0.6) {
      const u = Math.random() * 6.283, d = 30 + Math.random() * (R_VIS - 40), x = sx + Math.cos(u) * d, z = sz + Math.sin(u) * d, v = prudNa(x, z, _v);
      if (v.sila > 0.3) { q.x = x; q.z = z; q.zije = true; q.rot = Math.random() * 6.283; }
    }
    if (!q.zije) continue;
    const y = vyskaVody(q.x, q.z, cas) + (q.typ ? 0.02 : 0.05) + Math.sin(cas * 1.3 + q.ph) * 0.03;
    _o.position.set(q.x, y, q.z); _o.rotation.set(q.typ ? 0 : Math.sin(cas + q.ph) * 0.08, q.rot, q.typ ? 0 : Math.cos(cas * 0.8 + q.ph) * 0.08);
    _o.scale.setScalar(q.typ ? 0.8 + (q.ph % 1) * 0.9 : 0.7 + (q.ph % 1) * 0.7); _o.updateMatrix();
    if (q.typ) riasy.setMatrixAt(nr++, _o.matrix); else drevo.setMatrixAt(nd++, _o.matrix);
  }
  drevo.count = nd; riasy.count = nr;
  drevo.instanceMatrix.needsUpdate = true; riasy.instanceMatrix.needsUpdate = true;
}

// ---------- zvuk: tichy sum vody v silnom prude (vlastny sum, bez zasahu do zvuk.js) ----------
let zv = null;
function zvukPrudu(sila) {
  if (!zv) {
    const z = zvukovyKontext();
    if (!z) return;
    const { ctx, prostredie } = z, buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    let st = 0; for (let i = 0; i < d.length; i++) { st = st * 0.9 + (Math.random() * 2 - 1) * 0.1; d[i] = st * 3; }          // hnedy sum
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(prostredie); src.start();
    zv = { ctx, g, f };
  }
  zv.g.gain.setTargetAtTime(sila * sila * (0.07 + 0.12 * cit.sila), zv.ctx.currentTime, 0.6);
  zv.f.frequency.setTargetAtTime(300 + sila * 450 + cit.sila * 350, zv.ctx.currentTime, 0.8);
}

// ---------- flow-map: dataova textura prudov okolo hraca (cita ju shader vody v ocean.js) ----------
// Stavia sa po riadkoch (8 na snimok) do zalozneho pola a ked je hotova, prehodi sa; stred sa obnovi, ked hrac odide >250 m.
const texData = new Uint8Array(TEX_N * TEX_N * 4), texBuf = new Uint8Array(TEX_N * TEX_N * 4);
let tex = null, texStavba = null;                         // { ox, oz, riadok }
const _t = { vx: 0, vz: 0, sila: 0, id: null };
function aktualizujTexturu(sx, sz) {
  if (!tex) {
    tex = new THREE.DataTexture(texData, TEX_N, TEX_N, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = false; tex.needsUpdate = true;
    prudUniformy.uPrudTex.value = tex; prudUniformy.uPrudL.value = TEX_L; prudUniformy.uPrudK.value = VIZ;
  }
  const u = prudUniformy.uPrudStred.value;
  if (!texStavba && Math.hypot(sx - (u.x + TEX_L / 2), sz - (u.y + TEX_L / 2)) > 250) texStavba = { ox: Math.round((sx - TEX_L / 2) / TEX_C) * TEX_C, oz: Math.round((sz - TEX_L / 2) / TEX_C) * TEX_C, riadok: 0 };
  if (!texStavba) return;
  const T = texStavba;
  for (let n = 0; n < 8 && T.riadok < TEX_N; n++, T.riadok++) {
    for (let i = 0; i < TEX_N; i++) {
      const r = prudNa(T.ox + (i + 0.5) * TEX_C, T.oz + (T.riadok + 0.5) * TEX_C, _t), o = (T.riadok * TEX_N + i) * 4;
      const hw = posledny.p === VIR ? VIR.R * 0.4 : posledny.p ? posledny.p.hw : 1;
      texBuf[o] = Math.max(0, Math.min(255, Math.round((r.vx / MAX_V * 0.5 + 0.5) * 255)));
      texBuf[o + 1] = Math.max(0, Math.min(255, Math.round((r.vz / MAX_V * 0.5 + 0.5) * 255)));
      texBuf[o + 2] = Math.round(Math.min(1, r.sila * 1.4) * 255);
      texBuf[o + 3] = r.sila > 0 ? Math.round(Math.min(1, posledny.d / hw) * 255) : 255;
    }
  }
  if (T.riadok >= TEX_N) { texData.set(texBuf); tex.needsUpdate = true; u.set(T.ox, T.oz); texStavba = null; }
}

// ---------- pocit pri vstupe: FOV, hukot, nazov prudu (nastavuje aktualizujPrudy, cita kamera.js a HUD) ----------
export const cit = { sila: 0, fov: 0, id: null, tah: 0, lat: 0, vPrude: false };
const FOV_PRUD = 7;
let nazovEl = null, nazovCas = 0, naposledyId = null, naposledyCas = -999, vstupT = 0;
function ukazNazov(p, prvy) {
  if (!nazovEl) {
    nazovEl = document.createElement('div'); nazovEl.id = 'prudNazov';
    document.body.appendChild(nazovEl);
  }
  const zablok = p.kraken && !PODM.krakenVyhra;
  nazovEl.innerHTML = `<span class="pn-male">${zablok ? 'Zatarasené – kraken ešte žije' : p.past ? 'Nebezpečný prúd' : prvy ? 'Nový prúd objavený' : 'Morský prúd'}</span><span class="pn-meno">${p.meno}</span>${prvy && !zablok && prudy.filter(q => q.videny).length <= 3 ? '<span class="pn-rada">Nesie ťa sám, smer ukazuje mapa (N).<br>Von: zatoč naprieč (A alebo D) a pádluj (W)</span>' : ''}`;
  nazovEl.classList.toggle('past', !!p.past || zablok); nazovEl.classList.toggle('prvy', !!prvy);
  nazovEl.classList.remove('ukaz'); void nazovEl.offsetWidth; nazovEl.classList.add('ukaz');
  nazovCas = prvy ? 7 : 3;
  if (prvy) fanfara();
}
function fanfara() {                                     // kratka trojtonova fanfara (Web Audio)
  const z = zvukovyKontext(); if (!z) return;
  const { ctx, prostredie } = z, t0 = ctx.currentTime;
  [[523.25, 0], [659.25, 0.13], [783.99, 0.26], [1046.5, 0.4]].forEach(([f, d]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.09, t0 + d + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.55);
    o.connect(g).connect(prostredie); o.start(t0 + d); o.stop(t0 + d + 0.6);
  });
}

// ---------- unasanie lodi: prud ako cesta ----------
export const TAH = { stred: 0.45, okraj: 2.4, riadi: 0.22 };       // priťah k osi (1/s a m/s na okraji), nasobok pri kormidlovani
// Unik z prudu: hrac zakormiduje (A/D) provou von a pohana loď (W alebo plachta) -> prud ho prestane drzat a vypustí bokom.
// uhol/drz = |sin| uhla provy od osi pre zapnutie / udrzanie, bok = bocna rychlost (m/s na meter polsirky; ~4 s z osi na okraj),
// vir = bocna rychlost z viru, brzda = o kolko sa stlmi unasanie pozdlz prudu
export const UNIK = { uhol: 0.5, drz: 0.3, bok: 0.22, vir: 22, brzda: 0.65 };
const dAng = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const _pr = { vx: 0, vz: 0, sila: 0, id: null };
// drzi l._unik = { x, z, kl } (smer uniku vo svete + klavesa, ktorou zacal), kym hrac mieri von
function hladajUnik(l, p, s) {
  if (!p) { l._unik = null; return; }
  let nx, nz;
  if (s) { nx = -s.uz; nz = s.ux; }                                     // kolmica na os prudu
  else { const d = Math.hypot(l.poz.x - p.x, l.poz.y - p.z) || 1; nx = (l.poz.x - p.x) / d; nz = (l.poz.y - p.z) / d; }   // vir: von zo stredu
  const hx = -Math.sin(l.smer), hz = -Math.cos(l.smer), bok = hx * nx + hz * nz;
  const kl = klavesy.has('KeyA') ? 'KeyA' : klavesy.has('KeyD') ? 'KeyD' : null;
  const U = l._unik && Math.abs(l._unik.x * nx + l._unik.z * nz) > 0.5 ? l._unik : (l._unik = null);   // prekryv prudov: smer musi ist naprieč aj tomu, v ktorom lod prave je
  if (!(klavesy.has('KeyW') || (l.plachtaV > 0.5 && l.plachtaTah > 0.15))) l._unik = null;
  else if (U) { if (hx * U.x + hz * U.z < UNIK.drz && kl !== U.kl) l._unik = null; }    // drzanie tej istej klavesy smer nemeni (lod sa toci dookola)
  else if (kl && (s ? Math.abs(bok) : bok) > UNIK.uhol) l._unik = { x: nx * Math.sign(bok), z: nz * Math.sign(bok), kl };
}
// vrati { sila, tah, lat, id } pre aktivnu lod (pre pocit a konzolu); moze = hrac smie z prudu uniknut
function unesLod(l, dt, riadi, aktivna, sp, moze) {
  const v = prudNa(l.poz.x, l.poz.y, _pr), p = posledny.p, s = posledny.s, d = posledny.d;
  const pv = l._pv || (l._pv = { x: 0, z: 0 });
  const pb = l._pb || (l._pb = { x: 0, z: 0 });
  const tok = l._tok || (l._tok = { x: 0, z: 0 });
  tok.x = v.vx * JAZDA; tok.z = v.vz * JAZDA;                           // cita kanoe.js (natacanie na kotve)
  const kt = l.kotva;
  if ((kt && kt.stav !== 'spusta') || (l.uviazana && !l.posadka)) {                                     // na kotve lod prud neunasa
    pv.x = pv.z = pb.x = pb.z = 0; l._unik = null; l._u = 0;
    sp.sila = 0; sp.id = null; sp.tah = 0; sp.lat = 0;
    return;
  }
  const drzi = kt ? Math.max(0, 1 - kt.t / KOTVA.spust) : 1;            // pri spustani kotvy prud postupne pusta
  const vPrude = v.sila >= 0.03 && p;
  const zatarasene = p?.kraken && !PODM.krakenVyhra;                    // Prieliv do Hmly pred krakenom sa neda obist bokom
  if (aktivna && moze && !kt && !zatarasene && !(p === VIR && PODM.bojKraken)) hladajUnik(l, vPrude ? p : null, s);
  else l._unik = null;
  const u = l._u = (l._u || 0) + ((l._unik ? 1 : 0) - (l._u || 0)) * (1 - Math.exp(-dt * 2.5));
  const a = 1 - Math.exp(-dt / ZAB), k = (aktivna ? JAZDA : JAZDA_PLAVEC) * (1 - UNIK.brzda * u);   // prazdnu lod nesie ako plavca, aby si ju po prevrateni dohonil
  pv.x += (v.vx * k - pv.x) * a; pv.z += (v.vz * k - pv.z) * a;
  const bokom = l._unik ? (s ? p.hw * UNIK.bok : UNIK.vir) : 0, a2 = 1 - Math.exp(-dt / 0.5);
  pb.x += ((l._unik?.x ?? 0) * bokom - pb.x) * a2; pb.z += ((l._unik?.z ?? 0) * bokom - pb.z) * a2;
  l.poz.x += (pv.x + pb.x) * drzi * dt; l.poz.y += (pv.z + pb.z) * drzi * dt;
  sp.sila = v.sila; sp.id = v.id; sp.tah = 0; sp.lat = 0;
  if (!vPrude) return;
  const ride = hladke(0.04, 0.3, v.sila);
  // priťah k osi (len polyciarove prudy; vir nema os)
  if (s) {
    const r = Math.min(1, d / p.hw), lat = (l.poz.x - s.x0) * -s.uz + (l.poz.y - s.z0) * s.ux, sg = lat < 0 ? -1 : 1;
    const okraj = 1 - hladke(0.88, 1.0, r);
    const tah = -(Math.max(-60, Math.min(60, lat)) * TAH.stred + sg * TAH.okraj * r * r * r) * okraj * ride * (riadi ? TAH.riadi : 1) * (l._unik ? 0 : 1 - u) * drzi;
    l.poz.x += -s.uz * tah * dt; l.poz.y += s.ux * tah * dt;
    sp.tah = tah; sp.lat = lat;
  }
  // otacanie pozdlz prudu (aj v zakrute): nie pri zataceni, pri veslovani slabsie, pri smerovani proti prudu vobec
  const mg = Math.hypot(v.vx, v.vz);
  if (mg > 0.05 && !l._unik) {
    const ciel = Math.atan2(-v.vx / mg, -v.vz / mg), rozdiel = dAng(l.smer, ciel);
    const veslo = aktivna && (klavesy.has('KeyW') || klavesy.has('KeyS'));
    const zatac = aktivna && (klavesy.has('KeyA') || klavesy.has('KeyD'));
    if (!zatac && !(veslo && Math.abs(rozdiel) > 0.55)) l.smer += rozdiel * Math.min(1, dt * 1.3 * ride * (veslo ? 0.45 : 1)) * drzi;
  }
}

// ---------- jazda: meranie casu prudom (hra.prudy().jazda(id)) ----------
let jazdaStav = null;

// ---------- hlavny haciek (main.js) ----------
// k = { hrac, lode, aktivna (lod hraca), naLodi, poz: {x, z}, pena (castice), burka (0|1), svetlo (0..1), maj4, krakenVyhra }
export function aktualizujPrudy(dt, cas, k) {
  if (!pripravene) postav();
  PODM.svetlo = k.svetlo ?? 1; PODM.maj4 = !!k.maj4; PODM.krakenVyhra = !!k.krakenVyhra; PODM.bojKraken = !!k.bojKraken;
  PODM.burka += ((k.burka ? 1 : 0) - PODM.burka) * (1 - Math.exp(-dt / 8));
  PODM.burkaNas = 1 + 0.5 * PODM.burka;                                 // v burke su vsetky prudy o polovicu silnejsie
  PODM.nasobok = PODM.burkaNas * (PODM.maj4 ? 0.6 : 1);                 // pasmo 4: po zapaleni majaka 4 clovek dycha
  PODM.virNas = PODM.burkaNas * (PODM.maj4 ? 0.6 : 1) * (PODM.krakenVyhra ? 0.25 : 1);
  // unasanie lodi (kazda lod vo vode) a plavajuceho hraca
  const mojaId = { sila: 0, id: null, tah: 0, lat: 0 };
  let mojaLod = null;
  for (const l of k.lode) {
    const moja = k.naLodi && l === k.aktivna;
    const sp = moja ? mojaId : { sila: 0, id: null, tah: 0, lat: 0 };
    const riadi = moja && ['KeyW', 'KeyS', 'KeyA', 'KeyD'].some(c => klavesy.has(c));
    unesLod(l, dt, riadi, moja, sp, moja);
    if (moja) mojaLod = l;
    if (jazdaStav && l === k.aktivna) jazdaTik(l, dt, sp);
  }
  const v = prudNa(k.poz.x, k.poz.z, _v);
  const plava = !k.naLodi && k.hrac.plava;
  if (plava && v.sila > 0) { k.hrac.poz.x += v.vx * dt * JAZDA_PLAVEC; k.hrac.poz.z += v.vz * dt * JAZDA_PLAVEC; }
  const posl = { p: posledny.p, s: posledny.s };
  // objavovanie a zvuk (podla prudu pod hracom / jeho lodou)
  if (v.sila > 0.25 && posl.p) {
    if (posl.p === VIR) { if (!VIR.objaveny) { VIR.objaveny = true; verziaPrudov++; } }
    else if (posl.s && (!posl.p.skryty || (posl.p.vObjav = (posl.p.vObjav || 0) + dt) > 5) && (k.naLodi || k.hrac.plava)) objavUsek(posl.p, posl.s);
  }
  // pocit: silny prud pod lodou -> FOV, hukot, sprej, nazov
  const silna = k.naLodi && mojaId.sila > 0.4 ? hladke(0.4, 0.75, mojaId.sila) : 0;
  cit.sila += (silna - cit.sila) * (1 - Math.exp(-dt / (silna > cit.sila ? 1.2 : 2.2)));
  cit.fov = FOV_PRUD * cit.sila; cit.id = mojaId.id; cit.tah = mojaId.tah; cit.lat = mojaId.lat; cit.vPrude = mojaId.sila > 0.03 && k.naLodi;
  zvukPrudu(k.naLodi || k.hrac.plava ? v.sila : 0);
  if (nazovCas > 0) { nazovCas -= dt; if (nazovCas <= 0) nazovEl?.classList.remove('ukaz'); }
  if (silna > 0.5 && mojaId.id) {
    vstupT += dt;
    const p = prudy.find(q => q.id === mojaId.id) || (mojaId.id === VIR.id ? VIR : null);
    if (p && vstupT > 0.4 && (naposledyId !== p.id || cas - naposledyCas > 40) && (!p.skryty || p.vObjav > 5)) {
      const prvy = !p.videny;
      p.videny = true;
      ukazNazov(p, prvy && p !== VIR);
      naposledyId = p.id; naposledyCas = cas;
    }
  } else vstupT = 0;
  // sprej z prydy + brazda za kormou
  if (mojaLod && cit.sila > 0.15 && k.pena) {
    const l = mojaLod, S = l.stat, fx = -Math.sin(l.smer), fz = -Math.cos(l.smer), rx = Math.cos(l.smer), rz = -Math.sin(l.smer), pv = l._pv || { x: 0, z: 0 };
    const rychl = Math.hypot(pv.x, pv.z), bx = l.poz.x + fx * (S.dlzka || 4) * 0.45, bz = l.poz.y + fz * (S.dlzka || 4) * 0.45;
    sprejAk += dt * cit.sila * 38; stopaAk += dt;
    while (sprejAk >= 1) {
      sprejAk--; const str = Math.random() < 0.5 ? -1 : 1, bok = (0.4 + Math.random() * 0.6) * str;
      k.pena.vypust(bx + rx * bok * 0.4, l.y + 0.25, bz + rz * bok * 0.4, rx * bok * (1.5 + Math.random() * 2.5) + fx * rychl * 0.35, 1.2 + Math.random() * 2.2, rz * bok * (1.5 + Math.random() * 2.5) + fz * rychl * 0.35, 0xffffff, 0.45 + Math.random() * 0.35);
    }
    if (stopaAk > 0.12) { stopaAk = 0; const kx = l.poz.x - fx * (S.dlzka || 4) * 0.4, kz = l.poz.y - fz * (S.dlzka || 4) * 0.4; stopaLode(1, kx, kz, 0, 0, 0, 3.2, 3.2, 0.03, 0.8 * cit.sila, 2.2, 0.9); }
  }
  ladLinie.visible = LAD.zobraz || !!devF2.prudy;
  aktualizujTexturu(k.poz.x, k.poz.z);
  aktualizujVizual(dt, cas, k.poz.x, k.poz.z);
}
let sprejAk = 0, stopaAk = 0;

function jazdaTik(l, dt, sp) {
  const J = jazdaStav; if (!J || J.hotovo) return;
  J.t += dt;
  const koniec = J.p.body[J.p.body.length - 1], d = Math.hypot(l.poz.x - koniec.x, l.poz.y - koniec.z);
  const pv = l._pv || { x: 0, z: 0 };
  J.najd = Math.max(J.najd, Math.hypot(sp.lat || 0)); J.vrchol = Math.max(J.vrchol, Math.hypot(pv.x, pv.z));
  J.cesta += Math.hypot(pv.x, pv.z) * dt;
  if (d < 90 || J.t > 1500) { J.hotovo = true; J.vysledok = { id: J.id, sekundy: Math.round(J.t), minuty: +(J.t / 60).toFixed(2), cestaM: Math.round(J.cesta), maxBocnaOdchylkaM: Math.round(J.najd), maxRychlost: +J.vrchol.toFixed(1), dosiel: d < 90 }; }
}

// ---------- konzola: hra.prudy() ----------
export function konzolaPrudov(teleport, ctx = () => ({})) {
  postav();
  return {
    // postavi aktivnu lod na zaciatok prudu (ak sa da) a meria cas jazdy bez veslovania: hra.prudy().jazda('zelezna_cesta'), potom hra.sim(400) a hra.prudy().jazda()
    jazda: id => {
      if (!id) return jazdaStav ? (jazdaStav.hotovo ? jazdaStav.vysledok : { bezi: true, sekundy: Math.round(jazdaStav.t), cestaM: Math.round(jazdaStav.cesta) }) : 'najprv jazda(id)';
      const p = prudy.find(q => q.id === id), c = ctx();
      if (!p || !c.aktivna) return 'neznamy prud alebo ziadna lod';
      const a = p.body[0], b = p.body[1], l = c.aktivna, dx = b.x - a.x, dz = b.z - a.z, dl = Math.hypot(dx, dz) || 1;
      l.poz.set(a.x + dx / dl * 20, a.z + dz / dl * 20); l.rych.set(0, 0); l.smer = Math.atan2(-dx, -dz); l.uhlRych = 0; l._pv = { x: 0, z: 0 }; l._pb = null; l._unik = null; l._u = 0; l.kotva = null;
      jazdaStav = { id, p, t: 0, najd: 0, vrchol: 0, cesta: 0, hotovo: false };
      if (!c.naLodi) teleport(a.x, a.z);
      return `lod postavena pred zaciatok '${id}'; teraz hra.sim(sekundy) a hra.prudy().jazda() ukaze vysledok`;
    },
    stav: () => ({ unik: !!ctx().aktivna?._unik, vPrude: cit.vPrude, id: cit.id, sila: +cit.sila.toFixed(2), tahKStredu: +cit.tah.toFixed(2), bocnaOdchylka: +cit.lat.toFixed(1), fovPrirastok: +cit.fov.toFixed(1) }),
    zoznam: () => zoznamPrudov().map(p => `${p.id} · ${p.meno} · ${p.v} m/s · šírka ${Math.round(p.hw * 2)} · body ${p.body.length}` + (p.p4 ? ' · pásmo 4' : '')),
    na: (x, z) => { const r = prudNa(x, z); return { vx: +r.vx.toFixed(2), vz: +r.vz.toFixed(2), rychlost: +Math.hypot(r.vx, r.vz).toFixed(2), sila: +r.sila.toFixed(2), id: r.id }; },
    odkry: () => { odkryVsetkyPrudy(); return 'všetky prúdy sú na mape'; },
    teleport: id => { const p = prudy.find(q => q.id === id), v = id === VIR.id; if (!p && !v) return 'neznáme id: ' + prudy.map(q => q.id).concat(VIR.id).join(', '); const b = v ? { x: VIR.x + VIR.R * 0.9, z: VIR.z } : p.body[Math.floor(p.body.length / 2)]; teleport(b.x, b.z); return `${id}: ${Math.round(b.x)}, ${Math.round(b.z)}`; },
    ukaz: (b = !LAD.zobraz) => (LAD.zobraz = !!b),
    podmienky: () => ({ ...PODM }),
    nepokryte: () => nepokryteOstrovy(Object.fromEntries(prudy.map(p => [p.id, p.body.map(b => [b.x, b.z])]))),
    prepocitaj: P => { const r = prepocitajPrudy(P); return { ms: r.ms, nepokryte: r.nepokryte, data: r.data }; },
  };
}
