// Dela a delove gule - spolocny system pre hracovu lod, piratske cluny, dela na hradbach aj krakena.
// Gula leti po balistickej drahe (len gravitacia, bez odporu - preto ukazovatel drahy sedi presne),
// konci vo vode (spliech), na zemi (hlina) alebo v terci (triesky). Nevie nic o lodiach ani nepriateloch.
//
// API:
//   initDelo(scena, { zvuky, kam, kamera })
//   vystrel(poloha, smer, rychlost, vlastnik, { dmg, rychNavyse, tichy }) -> gula
//   aktualizuj(dt, t)                         volat kazdy snimok
//   pridajTerc({ poloha, polomer, zasah(dmg, info), vlastnik, aktivny }) -> terc;  odoberTerc(terc)
//       poloha = Vector3 alebo funkcia, ktora ho vrati (pohyblivy ciel; viac gul na jednej lodi = viac tercov)
//       info = { bod, rychlost, vlastnik, gula };  gula nezasiahne terc s rovnakym vlastnikom
//   draha(poloha, smer, rychlost, t, { rychNavyse, vlastnik, body }) -> { body, dopad, typ: 'voda'|'zem'|'terc'|null, terc, cas }
//   zamierSmer(od, ciel, rychlost, { vysoky }) -> Vector3 smer, alebo null ak je ciel mimo dostrelu (pre AI)
//   udalosti.priDopade = (typ, bod, gula) => {}   (volitelne; napr. kraken, poplach v pevnosti)
//   efekty: splech(x, z, sila), vybuchDreva(bod), efektVystrelu(poloha, smer, rychNavyse)
import * as THREE from 'three';
import { vyskaVody, stopaLode, porucha, uNoc } from './ocean.js';
import { vyskaTerenu } from './svet.js';
import { MAPA_KRUH, vytvorCastice } from './castice.js';

export const GRAVITACIA = 9.81;
export const udalosti = { priDopade: null };
const MAX_GUL = 80, MAX_ZIVOT = 14, KROK = 1 / 60, POLOMER_GULE = 0.22;

let scena = null, ctx = {}, t = 0;
let kvapky, iskry, triesky;
const gule = [], terce = [], zablesky = [], obluky = [];
let meshGule;
const dummy = new THREE.Object3D();

export function initDelo(s, moznosti = {}) {
  scena = s; ctx = moznosti;
  kvapky = vytvorCastice(scena, { pocet: 900, velkost: 0.7 });
  iskry = vytvorCastice(scena, { pocet: 300, velkost: 0.22, aditivne: true, jas: 5 });
  triesky = vytvorCastice(scena, { pocet: 250, velkost: 0.24 });
  meshGule = new THREE.InstancedMesh(new THREE.SphereGeometry(POLOMER_GULE, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.4, metalness: 0.7 }), MAX_GUL);
  meshGule.count = 0; meshGule.frustumCulled = false; meshGule.castShadow = true;
  scena.add(meshGule);
  for (let i = 0; i < 220; i++) {                       // oblacky: dym, vodna trist, zablesky
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: MAPA_KRUH, transparent: true, depthWrite: false }));
    sp.visible = false; sp.layers.set(1); scena.add(sp);
    obluky.push({ sp, v: new THREE.Vector3(), vek: 0, zivot: 0, s0: 1, s1: 2, a: 1, odpor: 1, g: 0, svetly: false });
  }
  for (let i = 0; i < 2; i++) {                         // svetla zablesku su v scene stale (pridanie za behu by prekompilovalo shadery)
    const l = new THREE.PointLight(0xffa040, 0, 45, 1.8); scena.add(l);
    zablesky.push({ l, t: 0, max: 1, sila: 0 });
  }
}
let iObl = 0, iZab = 0;

// oblacik: rastie z s0 na s1, brzdi (odpor), stupa alebo pada (g), postupne mizne. aditivny = svieti (zablesk)
function oblak(x, y, z, vx, vy, vz, { zivot = 2, s0 = 0.6, s1 = 3, alfa = 0.6, farba = 0xcfc8bb, odpor = 1.6, g = 0, aditivny = false, jas = 1 } = {}) {
  const o = obluky[iObl]; iObl = (iObl + 1) % obluky.length;
  const m = o.sp.material;
  m.blending = aditivny ? THREE.AdditiveBlending : THREE.NormalBlending;
  o.zaklad = (o.zaklad ?? new THREE.Color()).set(farba).multiplyScalar(jas);
  o.svetly = aditivny;
  m.color.copy(o.zaklad);
  o.sp.position.set(x, y, z); o.v.set(vx, vy, vz);
  Object.assign(o, { vek: 0, zivot, s0, s1, a: alfa, odpor, g });
  o.sp.scale.setScalar(s0); m.opacity = alfa; m.rotation = Math.random() * 6.28;
  o.sp.visible = true;
}
function zablesk(p, sila, trvanie = 0.16) {
  const z = zablesky[iZab]; iZab = (iZab + 1) % zablesky.length;
  z.l.position.copy(p); z.t = z.max = trvanie; z.sila = sila;
}

// hlasitost a oneskorenie zvuku podla vzdialenosti od kamery
const vzdialenost = p => ctx.kamera ? ctx.kamera.position.distanceTo(p) : 0;
function zvuk(meno, p, navyse = 1) {
  const f = ctx.zvuky?.[meno];
  if (!f) return;
  const d = vzdialenost(p), h = navyse * THREE.MathUtils.clamp(1.1 - d / 380, 0.08, 1);
  if (d < 40) f(h, d); else setTimeout(() => f(h, d), Math.min(d / 340, 1.2) * 1000);
}
function otras(p, sila, dosah = 60) {
  const k = 1 - vzdialenost(p) / dosah;
  if (k > 0) ctx.kam?.zatras(sila * k);
}

const nah = (a = 1) => (Math.random() - 0.5) * 2 * a;

// ---------- efekty ----------
export function efektVystrelu(poloha, smer, rychNavyse = null) {
  const { x, y, z } = poloha, rx = rychNavyse?.x ?? 0, rz = rychNavyse?.z ?? 0;
  zablesk(poloha, 160);
  oblak(x + smer.x * 0.4, y + smer.y * 0.4, z + smer.z * 0.4, rx, 0, rz, { zivot: 0.14, s0: 1.5, s1: 3.4, alfa: 1, farba: 0xffc060, aditivny: true, jas: 5 });
  for (let i = 1; i <= 3; i++) oblak(x + smer.x * i * 0.8, y + smer.y * i * 0.8, z + smer.z * i * 0.8, rx + smer.x * 3, smer.y * 3, rz + smer.z * 3,
    { zivot: 0.1 + 0.03 * i, s0: 1.1 - i * 0.2, s1: 2.2 - i * 0.4, alfa: 1, farba: i === 1 ? 0xffd890 : 0xff7a20, aditivny: true, jas: 4 });
  for (let i = 0; i < 20; i++) {                        // iskry z ustia
    const v = 8 + Math.random() * 20;
    iskry.vypust(x, y, z, smer.x * v + nah(4) + rx, smer.y * v + nah(4), smer.z * v + nah(4) + rz, i % 3 ? 0xff9a30 : 0xffe0a0, 0.15 + Math.random() * 0.4, 12);
  }
  for (let i = 0; i < 13; i++) {                        // husty dym: vyleti dopredu, zabrzdi a rozplyva sa
    const v = 1 + i * 1.15;
    oblak(x + smer.x * 0.4, y + smer.y * 0.4, z + smer.z * 0.4, smer.x * v + nah(1) + rx * 0.5, smer.y * v + nah(0.8) + 0.2, smer.z * v + nah(1) + rz * 0.5,
      { zivot: 2.4 + Math.random() * 2.4, s0: 0.7, s1: 3.1 + Math.random() * 2.1, alfa: 0.56, farba: i < 4 ? 0x9a9184 : 0xe4dfd3, odpor: 2.1, g: -0.35 });
  }
}

// vodny stlp po dopade: kvapky hore, biela trist, kruh peny na hladine
export function splech(x, z, sila = 1) {
  const y = vyskaVody(x, z, t);
  for (let i = 0; i < 80 * sila; i++) {
    const stred = i < 45 * sila, u = Math.random() * 6.28, r = stred ? Math.random() * 1.2 : 2 + Math.random() * 4;
    kvapky.vypust(x + nah(0.3), y + 0.1, z + nah(0.3), Math.cos(u) * r, stred ? 7 + Math.random() * 12 * sila : 2 + Math.random() * 5, Math.sin(u) * r,
      i % 4 ? 0xeaf8ff : 0xa8dce8, 0.7 + Math.random() * 1.1, 13);
  }
  for (let i = 0; i < 9; i++) oblak(x + nah(0.4), y + 0.3 + i * 0.25, z + nah(0.4), nah(0.8), 2 + i * 1.5 * sila, nah(0.8),
    { zivot: 1 + Math.random() * 0.9, s0: 1.2 * sila, s1: (3.6 + Math.random() * 1.6) * sila, alfa: 0.8, farba: 0xf2fbff, odpor: 1.4, g: 5 });
  for (let i = 0; i < 6; i++) {
    const u = i / 6 * 6.28;
    oblak(x, y + 0.2, z, Math.cos(u) * 4.5, 0.4, Math.sin(u) * 4.5, { zivot: 0.9, s0: 0.8, s1: 2.4, alfa: 0.55, farba: 0xe8f6fa, odpor: 2.5, g: 1.5 });
  }
  stopaLode(1, x, z, 0, 0, 0, 2.2 * sila, 2.2 * sila, 0.28 * sila, 1.2, 3.2, 3.2);
  stopaLode(1, x, z, 0.8, 0, 0, 1.2, 1.2, 0.1, 1.3, 4.5, 1.0);
  porucha(x, z, 3 * sila);
}

export function vybuchDreva(bod, sila = 1) {
  zablesk(bod, 90 * sila, 0.22);
  oblak(bod.x, bod.y, bod.z, 0, 0.5, 0, { zivot: 0.22, s0: 2.2 * sila, s1: 6.5 * sila, alfa: 1, farba: 0xff8a28, aditivny: true, jas: 4 });
  for (let i = 0; i < 60 * sila; i++) {
    triesky.vypust(bod.x, bod.y, bod.z, nah(7), 2 + Math.random() * 9, nah(7), [0x9a6c40, 0x6a4428, 0xc9a06a][i % 3], 0.7 + Math.random(), 15);
    if (i % 2) iskry.vypust(bod.x, bod.y, bod.z, nah(9), nah(7) + 3, nah(9), 0xffa040, 0.25 + Math.random() * 0.4, 10);
  }
  for (let i = 0; i < 10; i++) oblak(bod.x + nah(0.6), bod.y + nah(0.4), bod.z + nah(0.6), nah(2.5), 0.6 + Math.random() * 2, nah(2.5),
    { zivot: 1.8 + Math.random() * 1.8, s0: 1.4 * sila, s1: 5 * sila, alfa: 0.7, farba: i < 4 ? 0x3c352c : 0x857a68, odpor: 1.8, g: -0.5 });
}

function vybuchZeme(bod) {
  for (let i = 0; i < 40; i++) triesky.vypust(bod.x, bod.y + 0.1, bod.z, nah(5), 3 + Math.random() * 8, nah(5), [0x7a6448, 0x9a8a6a, 0x6a6a64][i % 3], 0.6 + Math.random() * 0.8, 16);
  for (let i = 0; i < 9; i++) oblak(bod.x + nah(0.5), bod.y + 0.4, bod.z + nah(0.5), nah(2), 1 + Math.random() * 2.5, nah(2),
    { zivot: 1.4 + Math.random() * 1.4, s0: 0.8, s1: 3.4, alfa: 0.7, farba: 0x9c8c70, odpor: 1.8, g: 0.2 });
}

// ---------- terce ----------
export function pridajTerc(def) {
  const terc = { polomer: 1, vlastnik: null, aktivny: null, ...def };
  terce.push(terc);
  return terc;
}
export function odoberTerc(terc) { const i = terce.indexOf(terc); if (i >= 0) terce.splice(i, 1); }
export const polohaTerca = c => (typeof c.poloha === 'function' ? c.poloha() : c.poloha);

// kde usecka p0 -> p1 vstupi do gule (0..1), alebo null
const _d = new THREE.Vector3(), _m = new THREE.Vector3();
function prienik(p0, p1, stred, r) {
  _d.subVectors(p1, p0); _m.subVectors(p0, stred);
  const a = _d.lengthSq(), b = _m.dot(_d), c = _m.lengthSq() - r * r;
  if (c <= 0) return 0;
  const D = b * b - a * c;
  if (D < 0 || a < 1e-9) return null;
  const k = (-b - Math.sqrt(D)) / a;
  return k >= 0 && k <= 1 ? k : null;
}

// jeden krok letu: posunie p a v, vrati dopad alebo null (spolocne pre gule aj ukazovatel drahy)
const _p0 = new THREE.Vector3();
function krok(p, v, dt, cas, vlastnik) {
  _p0.copy(p);
  p.x += v.x * dt; p.y += (v.y - GRAVITACIA * dt / 2) * dt; p.z += v.z * dt;
  v.y -= GRAVITACIA * dt;
  let naj = null, najK = 2;
  for (const c of terce) {
    if ((c.vlastnik !== null && c.vlastnik === vlastnik) || (c.aktivny && !c.aktivny())) continue;
    const k = prienik(_p0, p, polohaTerca(c), c.polomer + POLOMER_GULE);
    if (k !== null && k < najK) { naj = c; najK = k; }
  }
  if (naj) { p.lerpVectors(_p0, p.clone(), najK); return { typ: 'terc', terc: naj }; }
  if (p.y < vyskaTerenu(p.x, p.z) && vyskaTerenu(p.x, p.z) > vyskaVody(p.x, p.z, cas) - 0.2) return { typ: 'zem' };
  if (p.y < vyskaVody(p.x, p.z, cas)) return { typ: 'voda' };
  return null;
}

export function vystrel(poloha, smer, rychlost, vlastnik = null, { dmg = 25, rychNavyse = null, tichy = false } = {}) {
  const s = smer.clone().normalize();
  if (gule.length >= MAX_GUL) gule.shift();
  const gula = { p: poloha.clone(), v: s.clone().multiplyScalar(rychlost), vlastnik, dmg, vek: 0, zvysok: 0, stopa: 0 };
  if (rychNavyse) { gula.v.x += rychNavyse.x; gula.v.z += rychNavyse.z; }
  gule.push(gula);
  if (vlastnik === 'hrac') dispatchEvent(new CustomEvent('hluk', { detail: { x: poloha.x, z: poloha.z, dosah: 250, druh: 'delo' } }));
  efektVystrelu(poloha, s, rychNavyse);
  if (!tichy) { zvuk('delo', poloha); otras(poloha, 0.03, 70); }
  return gula;
}

function dopad(g, v) {
  if (v.typ === 'voda') { splech(g.p.x, g.p.z, 1); zvuk('gulaVoda', g.p); otras(g.p, 0.012, 40); }
  else if (v.typ === 'zem') { vybuchZeme(g.p); zvuk('gulaZem', g.p); otras(g.p, 0.025, 60); }
  else {
    vybuchDreva(g.p); zvuk('gulaZasah', g.p, 1.15); otras(g.p, 0.03, 130);
    v.terc.zasah?.(g.dmg, { bod: g.p.clone(), rychlost: g.v.clone(), vlastnik: g.vlastnik, gula: g });
  }
  udalosti.priDopade?.(v.typ, g.p, g);
}

export function aktualizuj(dt, cas) {
  t = cas ?? t + dt;
  for (let i = gule.length - 1; i >= 0; i--) {
    const g = gule[i];
    g.vek += dt;
    let zostava = dt, v = null;
    while (zostava > 1e-5 && !v) { const h = Math.min(zostava, KROK); v = krok(g.p, g.v, h, t, g.vlastnik); zostava -= h; }
    g.stopa += dt;
    if (!v && g.stopa > 0.025 && g.vek < 2.5) {          // jemna dymova ciara za gulou, aby ju bolo vidno
      g.stopa = 0;
      oblak(g.p.x, g.p.y, g.p.z, 0, 0, 0, { zivot: 0.45, s0: 0.32, s1: 0.7, alfa: 0.35, farba: 0xe8e2d4, odpor: 0 });
    }
    if (v) dopad(g, v);
    if (v || g.vek > MAX_ZIVOT) gule.splice(i, 1);
  }
  gule.forEach((g, i) => { dummy.position.copy(g.p); dummy.updateMatrix(); meshGule.setMatrixAt(i, dummy.matrix); });
  meshGule.count = gule.length; meshGule.instanceMatrix.needsUpdate = true;

  const tma = 1 - 0.82 * uNoc.value;                     // dym a trist v noci nesvietia
  for (const o of obluky) {
    if (!o.sp.visible) continue;
    o.vek += dt;
    const k = o.vek / o.zivot;
    if (k >= 1) { o.sp.visible = false; continue; }
    o.v.multiplyScalar(Math.exp(-o.odpor * dt)); o.v.y -= o.g * dt;
    o.sp.position.addScaledVector(o.v, dt);
    o.sp.scale.setScalar(o.s0 + (o.s1 - o.s0) * (1 - (1 - k) ** 3));
    o.sp.material.opacity = o.a * (1 - k) ** 1.4 * Math.min(1, o.vek * 20 + 0.4);
    if (!o.svetly) o.sp.material.color.copy(o.zaklad).multiplyScalar(tma);
  }
  for (const z of zablesky) { z.t = Math.max(0, z.t - dt); z.l.intensity = z.sila * (z.t / z.max) ** 2; }
  kvapky.jas(tma);
  kvapky.aktualizuj(dt); iskry.aktualizuj(dt); triesky.aktualizuj(dt);
}

// predpoved drahy (ukazovatel mierenia): ta ista fyzika ako gula, hladina v case t
export function draha(poloha, smer, rychlost, cas = t, { rychNavyse = null, vlastnik = null, body = 40, maxCas = MAX_ZIVOT } = {}) {
  const p = poloha.clone(), v = smer.clone().normalize().multiplyScalar(rychlost);
  if (rychNavyse) { v.x += rychNavyse.x; v.z += rychNavyse.z; }
  const vsetky = [p.clone()];
  let s = 0, d = null;
  while (s < maxCas && !d) { d = krok(p, v, 1 / 30, cas + s, vlastnik); s += 1 / 30; vsetky.push(p.clone()); }
  const kazdy = Math.max(1, Math.ceil(vsetky.length / body));
  return { body: vsetky.filter((_, i) => i % kazdy === 0 || i === vsetky.length - 1), dopad: p, typ: d?.typ ?? null, terc: d?.terc ?? null, cas: s };
}

// balisticky smer z bodu od na ciel (pre AI strelcov). vysoky = strmy oblukovy vystrel (cez hradby)
export function zamierSmer(od, ciel, rychlost, { vysoky = false } = {}) {
  const dx = ciel.x - od.x, dz = ciel.z - od.z, x = Math.hypot(dx, dz), y = ciel.y - od.y, v2 = rychlost * rychlost;
  const D = v2 * v2 - GRAVITACIA * (GRAVITACIA * x * x + 2 * y * v2);
  if (D < 0 || x < 0.01) return null;
  const tg = (v2 + (vysoky ? 1 : -1) * Math.sqrt(D)) / (GRAVITACIA * x);
  const c = 1 / Math.hypot(1, tg);
  return new THREE.Vector3(dx / x * c, tg * c, dz / x * c);
}

export const stavDiel = () => ({ gule: gule.length, terce: terce.length });
