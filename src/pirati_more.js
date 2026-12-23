// Piráti na mori: delá na hradbách (strieľajú pri poplachu, dajú sa rozbiť guľami alebo zakliniť),
// terč na hráčovej lodi (inak by ju nepriateľské gule nezasiahli) a hliadkové člny.
import * as THREE from 'three';
import { PEVNOST } from './pevnost.js';
import { vystrel, zamierSmer, draha, pridajTerc, odoberTerc, vybuchDreva, splech } from './delo.js';
import { vyskaVody } from './ocean.js';
import { vyskaTerenu } from './svet.js';
import { vypustNaklad } from './more.js';
import { trup } from './kanoe.js';
import { vytvorCloveka } from './ludia.js';
import { zran } from './preziti.js';
import { stlacene, spotrebuj } from './vstup.js';
import { tmaNoci } from './pocasie.js';
import { prudNa, JAZDA } from './prudy.js';
import { vytvorCastice } from './castice.js';
import { zvuky } from './zvuk.js';
import { HLADANOST, MUSKETA, VLAJKA } from './obsah/hladanost.js';   // F: naháňačka
import { DELA, CLNY } from './obsah/pirati.js';
import { akoPirat } from './infiltracia.js';
import { sabZlyhaDelo, sabCvak } from './osada_sabotaz.js';   // E: mokrý prach
import { initPevnostDela, aktualizujDelaModely, mierDela, ustieDela, napalDelo, spatnyRazDela, hracObsluhuje, interakciaDela, varovanieLode } from './pevnost_dela.js';

const V3 = THREE.Vector3;
const rnd = (a, b) => a + Math.random() * (b - a);
let S = null;                                        // { scena, hrac, oznam }

// ---------- delá na hradbách ----------
export const dela = PEVNOST.dela.map((d, i) => ({ i, d, hp: DELA.hp, znicene: false, zakline: false, t: rnd(2, 5), terc: null, trosky: null }));
const dopady = [];                                   // { t, x, y, z } - zasah pesieho hraca

function znicDelo(k, ticho = false) {
  if (k.znicene) return;
  k.znicene = true; k.hp = 0;
  if (k.terc) { odoberTerc(k.terc); k.terc = null; }
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x1c1612, roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(rnd(0.15, 0.9), rnd(0.1, 0.35), rnd(0.15, 0.5)), mat);
    m.position.set(rnd(-0.7, 0.7), rnd(0.2, 1.1), rnd(-0.7, 0.7)); m.rotation.set(rnd(-1, 1), rnd(0, 6), rnd(-1, 1)); g.add(m);
  }
  g.position.set(k.d.x, k.d.y, k.d.z);
  S.scena.add(g); k.trosky = g;
  if (!ticho) { vybuchDreva(new V3(k.d.x, k.d.y + 0.8, k.d.z), 2.2); S.oznam(`💥 Delo rozbité (zostáva ${dela.filter(x => !x.znicene && !x.zakline).length})`); }
}
export function obnovDela() {
  for (const k of dela) {
    k.znicene = k.zakline = false; k.hp = DELA.hp;
    if (k.trosky) { S.scena.remove(k.trosky); k.trosky = null; }
    if (!k.terc) pridajTercDela(k);
  }
}
function pridajTercDela(k) {
  k.terc = pridajTerc({
    poloha: new V3(k.d.x, k.d.y + 0.7, k.d.z), polomer: 1.5, vlastnik: 'pevnost',
    zasah(dmg) { k.hp -= dmg; if (k.hp <= 0) znicDelo(k); else S.oznam('✸ Zásah dela!'); },
  });
}
export const deloAktivne = i => !dela[i].znicene && !dela[i].zakline && hracObsluhuje() !== i;
// da sa z dela mierit na bod?
export function deloDosiahne(i, ciel) {
  const d = dela[i].d, dx = ciel.x - d.x, dz = ciel.z - d.z, vzd = Math.hypot(dx, dz);
  if (vzd < DELA.min || vzd > DELA.max) return false;
  return Math.abs(Math.atan2(Math.sin(Math.atan2(-dx, -dz) - d.smer), Math.cos(Math.atan2(-dx, -dz) - d.smer))) < DELA.oblok;
}

// ciel = { x, y, z, vx, vz, pesi } alebo null; obsluhuje(i) = pri dele stoji pirat; vystrelil(i) pre animaciu
function strielajDela(dt, cas, ciel, obsluhuje) {
  for (const k of dela) {
    if (k.t > 0) k.t -= dt;
    const pripraveny = !!ciel && deloAktivne(k.i) && obsluhuje(k.i) && deloDosiahne(k.i, ciel);
    if (pripraveny) {
      const vzd0 = Math.hypot(ciel.x - k.d.x, ciel.z - k.d.z);
      if (k.t < 2.6) mierDela(k.i, new V3(ciel.x + ciel.vx * vzd0 / (DELA.rychlost * 0.92) * 0.8, ciel.y + 0.4, ciel.z + ciel.vz * vzd0 / (DELA.rychlost * 0.92) * 0.8));
      if (k.t > 0 && k.t < 1.0 && !k.napal) { k.napal = true; napalDelo(k.i); }       // lunt: 1 s pred vystrelom iskry (varovanie)
    }
    if (!pripraveny || k.t > 0) continue;
    k.napal = false;
    const u0 = k.d.ustie, vzd = Math.hypot(ciel.x - u0.x, ciel.z - u0.z), let_ = vzd / (DELA.rychlost * 0.92);
    const chyba = vzd * DELA.rozptyl * (1 + tmaNoci());
    const bod = new V3(ciel.x + ciel.vx * let_ * 0.8 + rnd(-chyba, chyba), ciel.y + 0.4, ciel.z + ciel.vz * let_ * 0.8 + rnd(-chyba, chyba));
    const smer0 = zamierSmer(new V3(u0.x, u0.y, u0.z), bod, DELA.rychlost);
    k.t = rnd(...DELA.pauza);
    if (!smer0) continue;
    if (sabZlyhaDelo()) { sabCvak(u0.x, u0.y + 0.2, u0.z); continue; }   // E: mokrý prach
    const u = ustieDela(k.i, smer0) ?? u0, od = new V3(u.x, u.y, u.z), smer = zamierSmer(od, bod, DELA.rychlost) ?? smer0;
    vystrel(od, smer, DELA.rychlost, 'pevnost', { dmg: DELA.dmg });
    spatnyRazDela(k.i);
    if (ciel.pesi) { const dr = draha(od, smer, DELA.rychlost, cas, { vlastnik: 'pevnost', body: 4 }); dopady.push({ t: dr.cas, x: dr.dopad.x, y: dr.dopad.y, z: dr.dopad.z }); }
  }
  for (let i = dopady.length - 1; i >= 0; i--) {
    const p = dopady[i];
    if ((p.t -= dt) > 0) continue;
    dopady.splice(i, 1);
    const h = S.hrac.poz, d = Math.hypot(h.x - p.x, h.y + 0.8 - p.y, h.z - p.z);
    if (d < 3.2) zran(DELA.pesi * (1 - d / 5), 'nepriatel');
  }
}

// ---------- terč hráčovej lode ----------
const terceLode = [];
let lodSTercom = null, ohrozenie = false;
function terceHraca(lod) {
  if (lod === lodSTercom) return;
  terceLode.splice(0).forEach(odoberTerc);
  lodSTercom = lod;
  if (!lod) return;
  const dl = lod.stat.dlzka, n = dl > 12 ? 4 : dl > 7 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const lz = n === 1 ? 0 : (i / (n - 1) - 0.5) * dl * 0.7, v = new V3();
    terceLode.push(pridajTerc({
      poloha: () => v.set(lod.poz.x + Math.sin(lod.smer) * lz, lod.y + (dl > 12 ? 1.4 : 0.4), lod.poz.y + Math.cos(lod.smer) * lz),
      polomer: dl > 12 ? 2.8 : 1.3, vlastnik: 'hrac', aktivny: () => ohrozenie,
      zasah(dmg, info) {
        if (info.vlastnik !== 'pevnost' && info.vlastnik !== 'piratclun') return;
        lod.poskod?.(dmg, 'Guľa zasiahla loď!');
        lod.vRoll += rnd(-0.15, 0.15);
      },
    }));
  }
}

// ---------- hliadkové člny ----------
export const clny = [];
export function modelClna() {
  const g = new THREE.Group(), drevo = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.8, side: THREE.DoubleSide });
  const tmave = new THREE.MeshStandardMaterial({ color: 0x241812, roughness: 0.8 });
  const telo = new THREE.Mesh(trup(8, 1.25, 0.8, 0.55), drevo); telo.position.y = 0.55; g.add(telo);
  const paluba = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 5.2), tmave); paluba.position.y = 0.3; g.add(paluba);
  const stozar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 5, 8), tmave); stozar.position.set(0, 2.8, -0.4); g.add(stozar);
  const plachta = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.6, 6, 4), new THREE.MeshStandardMaterial({ color: 0x3a3230, roughness: 0.95, side: THREE.DoubleSide }));
  const p = plachta.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -Math.cos(p.getX(i) / 2.8 * Math.PI) * 0.45);
  plachta.geometry.computeVertexNormals(); plachta.position.set(0, 3.3, -0.5); g.add(plachta);
  const vlajka = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: 0x8a1c14, side: THREE.DoubleSide }));
  vlajka.position.set(0.45, 5.2, -0.4); g.add(vlajka);
  const delko = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 1.1, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x25282c, metalness: 0.6, roughness: 0.45 }));
  delko.position.set(0, 0.85, -2.6); g.add(delko);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return g;
}

function vytvorCln(i) {
  const [sx, sz] = CLNY.trasy[i], c = { i, x: sx + CLNY.polomer, z: sz, smer: 0, v: 0, hp: CLNY.hp, t: rnd(3, 6), uhol: 0, potapa: -1, hon: false, g: null, ludia: [], terce: [], mrtvyCas: null };
  return c;
}
for (let i = 0; i < CLNY.pocet; i++) clny.push(vytvorCln(i));

function postavCln(c) {
  c.g = modelClna();
  for (const [x, z, hd] of [[0.45, 1.6, Math.PI], [-0.35, -1.6, Math.PI]]) {
    const l = vytvorCloveka({ druh: 'pirat', seed: 900 + c.i * 7 + c.ludia.length });
    if (!l) continue;
    l.g.position.set(x, 0.34, z); l.g.rotation.y = hd; c.g.add(l.g); c.ludia.push(l);
  }
  S.scena.add(c.g);
  for (const lz of [-2, 2]) {
    const v = new V3();
    c.terce.push(pridajTerc({
      poloha: () => v.set(c.x + Math.sin(c.smer) * lz, vyskaVody(c.x, c.z, c.cas || 0) + 0.7, c.z + Math.cos(c.smer) * lz),
      polomer: 1.7, vlastnik: 'piratclun',
      zasah(dmg) {
        if (c.potapa >= 0) return;
        c.hp -= dmg; c.hon = true;
        if (c.hp > 0) return S.oznam('✸ Zásah člna!');
        c.potapa = 0;
        c.terce.splice(0).forEach(odoberTerc);
        vybuchDreva(v, 2.4); splech(c.x, c.z, 1.2);
        vypustNaklad(c.x, c.z, CLNY.korist);
        S.oznam('☠ Hliadkový čln ide ku dnu! Náklad pláva v sudoch.');
      },
    }));
  }
}
export function zrusCln(c) {
  if (!c.g) return;
  c.terce.splice(0).forEach(odoberTerc);
  c.ludia.splice(0).forEach(l => l.zrus());
  c.g.traverse(m => { if (m.isMesh && !m.isSkinnedMesh) { m.geometry.dispose(); m.material.dispose?.(); } });
  S.scena.remove(c.g); c.g = null;
}

export const volnaVoda = (x, z) => vyskaTerenu(x, z) < -2;
// F: muškety posádky – z člna `c` (x, z, smer, mt) po hráčovej lodi: záblesk, dym, občas zásah hráča alebo trupu
let dymM = null;
export function musketyZClna(c, lod, dt) {
  const dx = lod.poz.x - c.x, dz = lod.poz.y - c.z, d = Math.hypot(dx, dz);
  if (d > MUSKETA.dosah || (c.mt = (c.mt ?? rnd(1, 3)) - dt) > 0) return;
  c.mt = rnd(...MUSKETA.pauza) / 2;                                 // dvaja strelci sa striedajú
  const y = vyskaVody(c.x, c.z, c.cas || 0) + 1.5, ux = dx / (d || 1), uz = dz / (d || 1);
  for (let i = 0; i < 10; i++) dymM.vypust(c.x + ux, y, c.z + uz, ux * rnd(1, 4) + rnd(-0.5, 0.5), rnd(0.2, 1), uz * rnd(1, 4) + rnd(-0.5, 0.5), i < 3 ? 0xffb040 : 0xcfcfcf, i < 3 ? 0.12 : rnd(0.6, 1.3), -0.3);
  if (d < 130) zvuky.vystrelMusketa();
  if (Math.random() > MUSKETA.sanca * (1 - 0.6 * d / MUSKETA.dosah) * (1 - 0.5 * tmaNoci())) return;
  if (Math.random() < 0.45) zran(MUSKETA.dmg, 'nepriatel');
  else lod.poskod?.(MUSKETA.trup, 'Guľka z muškety prerazila dosku!');
}
// ciel = hracova lod { x, z, vx, vz, y } alebo null; o.hl = hľadanosť (hladanost.js)
function aktualizujCln(c, dt, cas, ciel, o) {
  c.cas = cas;
  const h = S.hrac.poz, dH = Math.hypot(c.x - h.x, c.z - h.z);
  const hl2 = o.hl;                                              // F: hľadanosť
  if (c.mrtvyCas !== null) { if (cas - c.mrtvyCas > CLNY.respawn && dH > 500) { Object.assign(c, vytvorCln(c.i)); } return; }
  if (dH > (c.lov ? HLADANOST.stratia : CLNY['voľne'])) { zrusCln(c); c.hon = c.lov = false; return; }
  if (!c.g) { if (dH > 450) return; postavCln(c); }
  const hl = vyskaVody(c.x, c.z, cas);
  if (c.potapa >= 0) {
    c.potapa += dt;
    c.g.position.set(c.x, hl - c.potapa * c.potapa * 0.25, c.z);
    c.g.rotation.set(c.potapa * 0.12, c.smer, c.potapa * 0.35, 'YXZ');
    if (c.potapa > 5) { zrusCln(c); c.mrtvyCas = cas; }
    return;
  }
  if (c.vabi) {                                                 // E: falošné svetlo - čln ide rovno na útes
    const dx = c.vabi[0] - c.x, dz = c.vabi[1] - c.z, d = Math.hypot(dx, dz), k = Math.min(1, CLNY.rychlost * dt / (d || 1));
    c.x += dx * k; c.z += dz * k; c.smer = Math.atan2(-dx, -dz);
    c.g.position.set(c.x, hl - 0.1, c.z); c.g.rotation.set(Math.sin(cas * 1.4) * 0.04, c.smer, Math.sin(cas * 1.1) * 0.07, 'YXZ');
    if (dH < 250) for (const l of c.ludia) { l.hraj('stoj'); l.aktualizuj(dt); }
    if (d < 4) {
      c.vabi = null; c.hp = 0; c.potapa = 0; c.terce.splice(0).forEach(odoberTerc);
      vybuchDreva(new V3(c.x, hl + 0.8, c.z), 2.4); splech(c.x, c.z, 1.6);
      vypustNaklad(c.x, c.z, CLNY.korist);
      S.oznam('💥 Hliadkový čln narazil na útes a ide ku dnu!');
    }
    return;
  }
  let chce;                                                     // kam sa plavit
  const [sx, sz] = CLNY.trasy[c.i];
  if (ciel && !hl2?.mier) {
    const d = Math.hypot(ciel.x - c.x, ciel.z - c.z);
    let dosah = o.alarm || o.ukradnuta ? 320 : CLNY.zbadaj * (1 - 0.55 * tmaNoci()) * (hl2?.u ? HLADANOST.dosah1 : 1);
    if (hl2?.maskovana) {                                        // F: cudzia vlajka – spoznajú ťa až zblízka
      dosah = VLAJKA.spoznaju * (1 - 0.4 * tmaNoci());
      if (d < dosah) hl2.spoznaj(); else { c.hon = false; c.lov = false; }
    }
    if (!o.alarm && !o.ukradnuta && !hl2?.u && akoPirat()) c.hon = false;   // prevlek
    else if (!c.hon && d < dosah) { c.hon = true; if (!o.alarm) S.oznam('⚓ Pirátsky hliadkový čln ťa zbadal!'); o.zbadany(c); }
    if (d > (c.lov ? HLADANOST.stratia : 450)) c.hon = false;
  } else c.hon = c.lov = false;
  if (c.hon && ciel) {
    const dx = ciel.x - c.x, dz = ciel.z - c.z, d = Math.hypot(dx, dz) || 1, k = Math.atan2(-dx, -dz);
    chce = d > CLNY.drz + 12 ? k : k + (c.i % 2 ? 1 : -1) * (d < CLNY.drz - 10 ? 2.1 : Math.PI / 2);   // priblizi sa, potom krúži bokom
    c.t -= dt;
    if (c.t <= 0 && d < 120) {
      const od = new V3(c.x - Math.sin(c.smer) * 3, hl + 1.2, c.z - Math.cos(c.smer) * 3), let_ = d / 38, ch = d * 0.06;
      const smer = zamierSmer(od, new V3(ciel.x + ciel.vx * let_ + rnd(-ch, ch), ciel.y + 0.5, ciel.z + ciel.vz * let_ + rnd(-ch, ch)), 38);
      if (smer) vystrel(od, smer, 38, 'piratclun', { dmg: CLNY.dmg });
      c.t = rnd(...CLNY.pauza);
    }
    musketyZClna(c, o.lod, dt);
  } else {
    c.uhol += dt * CLNY.rychlost * 0.5 / CLNY.polomer;
    const tx = sx + Math.cos(c.uhol) * CLNY.polomer, tz = sz + Math.sin(c.uhol) * CLNY.polomer;
    chce = Math.atan2(-(tx - c.x), -(tz - c.z));
  }
  // pred plytcinou odboci
  for (const o2 of [0, 0.8, -0.8, 1.6, -1.6, 3.1]) {
    const s = chce + o2;
    if (volnaVoda(c.x - Math.sin(s) * 14, c.z - Math.cos(s) * 14)) { chce = s; break; }
  }
  const dr = Math.atan2(Math.sin(chce - c.smer), Math.cos(chce - c.smer));
  c.smer += Math.max(-CLNY.otacanie * dt, Math.min(CLNY.otacanie * dt, dr));
  const pridaj_ = c.lov && ciel && Math.hypot(ciel.x - c.x, ciel.z - c.z) > HLADANOST.dobiehaOd ? HLADANOST.zrychlenie : 1;
  c.v = THREE.MathUtils.damp(c.v, CLNY.rychlost * (c.hon ? 1 : 0.5) * pridaj_, 0.8, dt);
  let nx = c.x - Math.sin(c.smer) * c.v * dt, nz = c.z - Math.cos(c.smer) * c.v * dt;
  if (volnaVoda(nx, nz)) { c.x = nx; c.z = nz; } else c.v = 0;
  if (c.hon) {                                                   // F: pri naháňačke ich prúd nesie rovnako ako teba
    const p = prudNa(c.x, c.z);
    nx = c.x + p.vx * JAZDA * dt; nz = c.z + p.vz * JAZDA * dt;
    if (volnaVoda(nx, nz)) { c.x = nx; c.z = nz; }
  }
  c.g.position.set(c.x, vyskaVody(c.x, c.z, cas) - 0.1, c.z);
  c.g.rotation.set(Math.sin(cas * 1.4 + c.i) * 0.04, c.smer, Math.sin(cas * 1.1 + c.i * 2) * 0.07 + dr * 0.08, 'YXZ');
  if (dH < 120) for (const l of c.ludia) { l.hraj(c.hon ? 'strehu' : 'stoj'); l.aktualizuj(dt); }
}

// po ukradnutí lode vyrazia všetky hliadkové člny za hráčom (už nezabúdajú)
export function rozbehniClny() {
  for (const c of clny) if (c.mrtvyCas === null && c.potapa < 0) { c.hon = true; c.t = Math.min(c.t, rnd(2, 5)); }
  S?.oznam('⚓ Hliadkové člny vyrážajú za loďou!');
}

export function initMore(sluzby) {
  S = sluzby;
  initPevnostDela(S.scena, S);
  dymM = vytvorCastice(S.scena, { pocet: 160, velkost: 0.5 });
  dela.forEach(pridajTercDela);
}

// o = { cas, lod (hracova, ak na nej je), alarm, ukradnuta, obsluhuje(i), zbadany(cln), pesi, zivy, vonku }
// vrati text napovedy (zaklinenie dela) alebo null
export function aktualizujMorePiratov(dt, o) {
  const h = S.hrac.poz, lod = o.zivy ? o.lod : null;
  const cielLod = lod ? { x: lod.poz.x, y: lod.y, z: lod.poz.y, vx: lod.rych.x, vz: lod.rych.y, pesi: false } : null;
  for (const c of clny) aktualizujCln(c, dt, o.cas, cielLod, o);
  dymM.aktualizuj(dt);
  ohrozenie = !!lod && (o.alarm || clny.some(c => c.hon));
  terceHraca(lod);
  const ciel = !o.alarm || !o.zivy ? null : cielLod ?? (o.vonku ? { x: h.x, y: h.y + 0.4, z: h.z, vx: 0, vz: 0, pesi: true } : null);
  varovanieLode(dt, o.cas, o, dela, deloAktivne);
  strielajDela(dt, o.cas, ciel, o.obsluhuje);
  aktualizujDelaModely(dt, o.cas, dela);

  if (!o.pesi) { if (hracObsluhuje() >= 0) interakciaDela(dela[hracObsluhuje()], { ...o, pesi: false }, dt); return null; }
  const obs = hracObsluhuje();
  if (obs >= 0) return interakciaDela(dela[obs], o, dt);
  for (const k of dela) {
    if (k.znicene || k.zakline) continue;
    const p = k.d.obsluha;
    if (Math.hypot(p.x - h.x, p.z - h.z) > 1.7 || Math.abs(p.y - h.y) > 1.2) continue;
    return interakciaDela(k, o, dt);
  }
  return null;
}

export const ulozDela = () => dela.map(k => (k.znicene ? 2 : k.zakline ? 1 : 0));
export function nacitajDela(u) {
  (u || []).forEach((s, i) => { if (s === 2) znicDelo(dela[i], true); else if (s === 1) dela[i].zakline = true; });
}
