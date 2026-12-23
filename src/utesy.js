// Utesy pod hladinou (pasmo 4): skaly, ktore trhaju trup lode. Rucne pasy okolo Cierneho zuba a Zubatych utesov
// + generovane po celom kruhu (zo SEED): skupiny pozdlz barierovych retazi (polomerRetaze v svet.js) s volnymi
// priechodmi medzi nimi a par skal okolo ostrovcekov. Generovane sa vyhybaju rucnym ostrovom (aj novym).
// Vacsina skal ma vrch tesne pri hladine (-0.6 .. +0.15 m): pri odlive vycnievaju, pri prilive su skryte a prezradi ich
// len pena. Kazda piata je vysoky zub - vystraha viditelna z dialky.
// API:  zoznamUtesov()                 vsetky skaly [{ x, z, r, vrch, pas }] (svetove suradnice, r = polomer zasahu)
//       utesPod(x, z, polomer = 0)     skala pod bodom (kruhom) alebo null
//       narazUtesu(lod, kruhy, dt)     volaju lode (kanoe.js): spomali lod a vrati poskodenie trupu (0 = nic)
//       initUtesy(scena)               modely skal;  aktualizujUtesy(dt, x, z)  pena a viditelnost skal pri hracovi
import * as THREE from 'three';
import { OSTROVY } from './ostrovy/index.js';
import { vyskaTerenu, ostrovVBunke, pasmo, polomerRetaze, polomerPasma, POCET_RETAZI, MENOVANE_OSTROVY, SEED, BUNKA } from './svet.js';
import { stopaLode } from './ocean.js';
import { rng, distUsecka } from './ostrovy/pomoc.js';
import { generujPolia, initSkalyMore, aktualizujSkalyMore, vJadre } from './skaly_more.js';
import { zoznamPrudov } from './prudy.js';

const stred = id => OSTROVY.find(o => o.id === id);
const HRANA = 24;                      // velkost bunky mriezky na rychle hladanie (m)
const POSKODENIE = { odRychlosti: 1.0, zaklad: 4, zaMs: 2, cas: 0.9, brzda: 0.55, voda: 0.03 };   // pomalou plavbou sa da prekĺznut

// pasy skal: generator navrhne bod, filter ho moze zamietnut
function navrhy() {
  const out = [];
  // 1) Zubate utesy: pas pozdlz hrebena ostrova (a kus za oboma koncami), cez stred vedie klukaty priechod
  const Z = stred('zubate_utesy'), os = [[105, -250], ...Z.def.os, [-125, 252]];
  const PRIECHOD = [[-130, -10], [-55, 25], [5, 10], [55, 45], [140, 25]];
  const doUsecky = (x, z, l) => Math.min(...l.slice(1).map((b, i) => distUsecka(x, z, ...l[i], ...b)));
  out.push({ pas: 'zubate', pocet: 150, seed: 91, bod: r => {
    const i = Math.floor(r() * (os.length - 1)), u = r(), [ax, az] = os[i], [bx, bz] = os[i + 1];
    const x = ax + (bx - ax) * u + (r() - 0.5) * 150, z = az + (bz - az) * u + (r() - 0.5) * 60;
    return doUsecky(x, z, PRIECHOD) < 13 ? null : [Z.x + x, Z.z + z];
  } });
  // 2) prstenec okolo Cierneho zuba; volny je len vjazd do pristavu (JZ) a paseracka cesta zo severu
  const F = stred('cierny_zub'), MEDZERY = [[2.31, 0.2], [-1.45, 0.13]];   // uhol (+z = juh), polovica sirky (rad)
  out.push({ pas: 'pevnost', pocet: 150, seed: 92, bod: r => {
    const a = r() * 6.283 - 3.1416, d = 345 + r() * 95;
    if (MEDZERY.some(([u, w]) => Math.abs(Math.atan2(Math.sin(a - u), Math.cos(a - u))) < w)) return null;
    return [F.x + Math.cos(a) * d, F.z + Math.sin(a) * d];
  } });
  generovane(out);
  return out;
}

// generovane utesy po celom kruhu
const volneMore = (x, z) => pasmo(x, z) === 4 && !MENOVANE_OSTROVY.some(m => Math.max(Math.abs(x - m.x), Math.abs(z - m.z)) < m.ext + 90);
function generovane(out) {
  // 3) skupiny na barierovych retaziach: pretiahnuty zhluk 90-300 m, za nim aspon 150 m volnej vody na preplavanie
  const r = rng(SEED * 7 + 4);
  for (let k = 0; k < POCET_RETAZI; k++) {
    const zaciatok = r() * 6.283;
    for (let a = zaciatok; ;) {
      const R = polomerRetaze(k, a), dlzka = 90 + r() * r() * 230, da = dlzka / R;
      if (a + da > zaciatok + 6.283 - 150 / R) break;
      const a0 = a, posun = (r() - 0.5) * 150, sklon = (r() - 0.5) * 110, luk = (r() - 0.5) * 90, sirka = 14 + r() * 30;
      out.push({ pas: 'kruh', pocet: Math.round(dlzka / 15), seed: Math.floor(r() * 1e9), bod: q => {
        const u = q(), uhol = a0 + da * u;
        const d = polomerRetaze(k, uhol) + posun + sklon * (u - 0.5) + luk * Math.sin(u * Math.PI) + (q() - 0.5) * sirka * (0.4 + 1.2 * Math.sin(u * Math.PI));
        const x = BUNKA / 2 + Math.cos(uhol) * d, z = BUNKA / 2 + Math.sin(uhol) * d;
        return volneMore(x, z) ? [x, z] : null;
      } });
      a += da + (150 + r() * 280) / R;
    }
  }
  // 4) par skal okolo ostrovcekov (okolo skalnych stlpov viac)
  for (let bx = -14; bx <= 14; bx++) for (let bz = -14; bz <= 14; bz++) {
    const o = ostrovVBunke(bx, bz);
    if (!o?.utes) continue;
    const smer = r() * 6.283;                              // skaly len z jednej strany: z druhej sa da pristat
    out.push({ pas: 'ostrovcek', pocet: o.utes.typ === 'stlp' ? 7 : 3 + Math.floor(r() * 3), seed: Math.floor(r() * 1e9), bod: q => {
      const a = smer + (q() - 0.5) * 3.4, d = o.R * (1.2 + q() * 0.9) + 6, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d;
      return volneMore(x, z) ? [x, z] : null;
    } });
  }
}

// ---------- M7: uzavreta vonkajsia bariera pasma 4 ----------
// Suvisla retaz skal po celom obvode (okraj pasma 4 - 60 m). Obchadza rucne ostrovy zvonku (ostanu vo vnutri) a pri Krakenovom
// kotle prechadza stredom laguny: JEDINY priechod von je vjazd -> laguna -> prieliv do Hmly. Skaly su "tvrde": lod cez ne neprejde
// (odtlacOdBariery), pri rychlosti navyse trhaju trup.
const BAR = { odstup: 60, okraj: 60, krok: 7, vzorky: 3600, kotolSigma: 0.04, laguna: 250 };
const KOTOL = () => MENOVANE_OSTROVY.find(m => m.id === 'krakenov_kotol');
const SCx = BUNKA / 2;
const zaokruhli = a => Math.atan2(Math.sin(a), Math.cos(a));
// prekazky, ktore ma bariera obist zvonku: rucne ostrovy (disk = ext) a useky prudov blizko nej (disk = polsirka + 70 m)
let diskyC = null;
function disky() {
  if (diskyC) return diskyC;
  const K = KOTOL(), out = MENOVANE_OSTROVY.filter(m => m !== K).map(m => ({ x: m.x, z: m.z, rho: m.ext + BAR.okraj }));
  for (const p of zoznamPrudov()) {
    if (p.id === 'prieliv_do_hmly' || p.zavrety || !p.body.length) continue;
    for (const [x, z] of p.body) {
      const a = Math.atan2(z - SCx, x - SCx);
      if (Math.abs(Math.hypot(x - SCx, z - SCx) - (polomerPasma(4, a) - BAR.odstup)) < 450) out.push({ x, z, rho: p.hw + 70 });
    }
  }
  return diskyC = out;
}
export function polomerBariery(a) {
  let R = polomerPasma(4, a) - BAR.odstup;
  const K = KOTOL(), dK = Math.hypot(K.x - SCx, K.z - SCx), aK = Math.atan2(K.z - SCx, K.x - SCx);
  R += (dK - (polomerPasma(4, aK) - BAR.odstup)) * Math.exp(-Math.pow(zaokruhli(a - aK) / BAR.kotolSigma, 2));   // zalie az do stredu Kotla
  for (let pass = 0; pass < 3; pass++) for (const m of disky()) {                    // ostrovy a prudy ostanu vnutri
    const dx = m.x - SCx, dz = m.z - SCx, d = Math.hypot(dx, dz), D = zaokruhli(a - Math.atan2(dz, dx)), q = d * Math.sin(D), rho = m.rho;
    if (Math.abs(D) > 1.5 || Math.abs(q) >= rho) continue;
    const c = d * Math.cos(D), w = Math.sqrt(rho * rho - q * q);
    if (c - w <= R && c + w > R) R = c + w;
  }
  return R;
}
function barieraBody() {
  const out = [], K = KOTOL(), r = rng(SEED * 13 + 5);
  const P = Array.from({ length: BAR.vzorky }, (_, i) => { const a = -Math.PI + (i / BAR.vzorky) * 2 * Math.PI, R = polomerBariery(a); return [SCx + Math.cos(a) * R, SCx + Math.sin(a) * R]; });
  let zost = 0;
  for (let i = 0; i < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], dl = Math.hypot(bx - ax, bz - az);
    for (let t = zost; t < dl; t += BAR.krok) {
      const u = t / dl, nx = (bx - ax) / dl, nz = (bz - az) / dl, j = (r() - 0.5) * 5;
      const x = ax + (bx - ax) * u - nz * j, z = az + (bz - az) * u + nx * j;
      zost = t + BAR.krok - dl;
      if (Math.hypot(x - K.x, z - K.z) < BAR.laguna || vyskaTerenu(x, z) > 1.5) continue;
      const q = r(), zub = q < 0.22, vys = q < 0.5;
      out.push({ x, z, r: 4.6 + r() * 2, vrch: zub ? 1 + r() * 2.4 : vys ? 0.3 + r() * 0.9 : -0.5 + r() * 0.6, pas: 'bariera', faza: r() });
    }
    if (zost > 0) zost = Math.max(0, zost); 
  }
  return out;
}

let skaly = null;
const mriezka = new Map();
const kluc = (i, j) => i + ',' + j;
export function zoznamUtesov() {
  if (skaly) return skaly;
  skaly = [];
  for (const P of navrhy()) {
    const r = rng(P.seed);
    for (let pokus = 0, n = 0; n < P.pocet && pokus < P.pocet * 8; pokus++) {
      const b = P.bod(r);
      if (!b) continue;
      const [x, z] = b, polomer = 2.6 + r() * 2.6, zub = r() < 0.2;
      if (vyskaTerenu(x, z) > -2.5 || utesPriBode(x, z, polomer + 4) || ((P.pas === 'kruh' || P.pas === 'ostrovcek') && vJadre(x, z, polomer))) continue;   // jadro prudu ostava volne (ako pri skalnych poliach); rucne pasy (zubate, pevnost) a pasce ostavaju
      const u = { x, z, r: polomer, vrch: zub ? 0.9 + r() * 2.4 : -0.6 + r() * 0.75, pas: P.pas, faza: r() };
      skaly.push(u); n++;
      const k = kluc(Math.floor(x / HRANA), Math.floor(z / HRANA));
      if (!mriezka.has(k)) mriezka.set(k, []);
      mriezka.get(k).push(u);
    }
  }
  // uzavreta vonkajsia bariera (M7)
  for (const u of barieraBody()) {
    skaly.push(u);
    const k = kluc(Math.floor(u.x / HRANA), Math.floor(u.z / HRANA));
    if (!mriezka.has(k)) mriezka.set(k, []);
    mriezka.get(k).push(u);
  }
  // viditelne skalne polia (skaly_more.js): maju vlastny model, ale rovnaku koliziu
  for (const u of generujPolia()) {
    skaly.push(u);
    const k = kluc(Math.floor(u.x / HRANA), Math.floor(u.z / HRANA));
    if (!mriezka.has(k)) mriezka.set(k, []);
    mriezka.get(k).push(u);
  }
  // kazdy siesty podvodny utes vycnieva nad vodu (varovanie, ze pod hladinou su dalsie)
  skaly.forEach((u, i) => { if (u.pas !== 'pole' && u.vrch < 0.5 && (Math.imul(i, 2654435761) >>> 0) % 6 === 0) u.vrch = 0.4 + ((i * 37) % 10) / 10; });
  return skaly;
}

export function utesPod(x, z, polomer = 0) {
  zoznamUtesov();
  return utesPriBode(x, z, polomer);
}
function utesPriBode(x, z, polomer) {                   // len okolite policka mriezky (staci do polomeru ~18 m)
  const i = Math.floor(x / HRANA), j = Math.floor(z / HRANA);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++)
    for (const u of mriezka.get(kluc(a, b)) ?? []) if (Math.hypot(u.x - x, u.z - z) < u.r + polomer) return u;
  return null;
}

// bariera je pevna: lod sa od nej odtlaci ako od brehu; vracia true, ak sa dotkla
export function odtlacOdBariery(lod, kruhy) {
  zoznamUtesov();
  let dotyk = false;
  for (const [cx, cz, r] of kruhy) {
    const i = Math.floor(cx / HRANA), j = Math.floor(cz / HRANA);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const u of mriezka.get(kluc(a, b)) ?? []) {
      if (u.pas !== 'bariera') continue;
      const dx = cx - u.x, dz = cz - u.z, d = Math.hypot(dx, dz), min = u.r + r * 0.6;
      if (d >= min || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, p = (min - d);
      lod.poz.x += nx * p; lod.poz.y += nz * p;
      const vn = lod.rych.x * nx + lod.rych.y * nz;
      if (vn < 0) { lod.rych.x -= nx * vn * 1.2; lod.rych.y -= nz * vn * 1.2; }
      dotyk = true;
    }
  }
  return dotyk;
}

export function narazUtesu(lod, kruhy, dt) {
  lod.casUtes = Math.max(0, (lod.casUtes ?? 0) - dt);
  lod.casTohoUtesu = Math.max(0, (lod.casTohoUtesu ?? 0) - dt);
  const v = lod.rych.length();
  if (lod.casUtes > 0 || v <= POSKODENIE.odRychlosti) return 0;
  let tvrda = true, utes = null;                                         // bariera (M7): pomaly dotyk je zadarmo, trhaju ju az narazy nad ~4 m/s
  if (!kruhy.some(([x, z, r]) => { const u = utesPod(x, z, r * 0.6); if (u && u.pas !== 'bariera') tvrda = false; if (u) utes = u; return u; })) return 0;
  if (tvrda && v < 4) return 0;
  if (utes === lod.utesPosl && lod.casTohoUtesu > 0) return 0;   // ta ista skala trha len raz za chvilu: dlha lod sa cez nu stihne dostat
  lod.utesPosl = utes; lod.casTohoUtesu = 6;
  lod.casUtes = POSKODENIE.cas;
  lod.rych.multiplyScalar(POSKODENIE.brzda);
  if (lod.posadka) lod.voda = Math.min(1, lod.voda + POSKODENIE.voda);
  return POSKODENIE.zaklad + (v - POSKODENIE.odRychlosti) * POSKODENIE.zaMs;
}

// ---------- modely: jeden InstancedMesh; model ma vrch vo vyske 0 a zaklad hlboko pod vodou ----------
function geoSkaly() {
  const r = rng(17), casti = [[0, 0, 1, 0], [0.65, 0.2, 0.55, -0.55], [-0.45, -0.55, 0.45, -0.9], [-0.5, 0.5, 0.35, -0.35]];
  const poz = [];
  for (const [cx, cz, sirka, vrch] of casti) {
    const g = new THREE.CylinderGeometry(0.14 * sirka, 1.05 * sirka, 9, 6, 3).toNonIndexed(), p = g.attributes.position, posun = new Map();
    for (let i = 0; i < p.count; i++) {                    // rovnaky vrchol = rovnaky posun (bez dier v plasti)
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
      if (!posun.has(k)) posun.set(k, [0.75 + r() * 0.5, (r() - 0.5) * 0.5]);
      const [s, dy] = posun.get(k);
      poz.push(p.getX(i) * s + cx, p.getY(i) - 4.5 + vrch + dy, p.getZ(i) * s + cz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
  g.computeVertexNormals();
  return g;
}

const SEKTORY = 32, DOHLAD = 1500;      // kruh je ~30 km: skaly su po sektoroch, kreslia sa len tie blizke
const sektory = [];
export function initUtesy(scena) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x3a4452, roughness: 0.9, flatShading: true });
  const geo = geoSkaly(), o = new THREE.Object3D();
  const skupiny = Array.from({ length: SEKTORY }, () => []);
  for (const u of zoznamUtesov().filter(u => u.pas !== 'pole')) skupiny[Math.floor((Math.atan2(u.z - BUNKA / 2, u.x - BUNKA / 2) + Math.PI) / (2 * Math.PI) * SEKTORY) % SEKTORY].push(u);
  for (const zoz of skupiny) {
    if (!zoz.length) continue;
    const im = new THREE.InstancedMesh(geo, mat, zoz.length);
    zoz.forEach((u, i) => {
      o.position.set(u.x, u.vrch, u.z); o.rotation.y = u.faza * 6.28; o.scale.set(u.r * 0.85, 1, u.r * 0.85); o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.receiveShadow = true;
    im.computeBoundingSphere();
    im.visible = false;
    sektory.push(im);
    scena.add(im);
  }
  initSkalyMore(scena, zoznamUtesov().filter(u => u.pas !== 'pole'));
}

// pena: skaly v okoli hraca raz za cas "vypustia" flak peny do textury brazdy (pohybuje sa s vlnami)
let casPeny = 0, casUtes = 0;
export function aktualizujUtesy(dt, x, z) {
  casUtes += dt; aktualizujSkalyMore(dt, casUtes, x, z);
  casPeny -= dt;
  if (casPeny > 0) return;
  casPeny = 0.45;
  for (const im of sektory) { const k = im.boundingSphere; im.visible = Math.hypot(k.center.x - x, k.center.z - z) < k.radius + DOHLAD; }
  for (const u of zoznamUtesov()) {
    if (Math.abs(u.x - x) > 85 || Math.abs(u.z - z) > 85 || Math.random() < 0.45) continue;
    const a = Math.random() * 6.283, d = u.r * 0.35 * Math.random();
    stopaLode(1, u.x + Math.cos(a) * d, u.z + Math.sin(a) * d, 0, 0, 0, u.r * 1.5, u.r * 1.5, 0.03, 0.75, 1.8, 0.7);
  }
}
