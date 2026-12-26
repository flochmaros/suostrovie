// Rekvizity a zariadenie pirátskej osady Čierny zub (O3).
//   modely:      modely/osada/rekvizity.glb (nastroje/blender/osada_rekvizity.py), objekty `rek_<meno>`, farby vo vrcholoch
//   zariadenie:  src/obsah/osada_veci.js (ZARIADENIE: pre každé id budovy zoznam rekvizít v lokálnych súradniciach budovy)
//   API:         postavVeci(scena, budovy)  budovy = [{ id, x, y, z, rot }]  (svetové súradnice, rot = otočenie okolo y, +z = dvere)
//                initOsadaVeci(scena, ctx), aktualizujOsadaVeci(dt, t, { hrac, pesi, tma, hodina }), udriOsadaVec(poz, fx, fz),
//                ulozOsadaVeci() / nacitajOsadaVeci(d), stavOsadaVeci() (konzola hra.osadaVeci())
// Rovnaké rekvizity jednej budovy sa kreslia cez InstancedMesh; budova mimo dosahu (160 m) sa nekreslí.
// Interakcie (E): truhlica (sklad, páčenie/kľúč), debna, posteľ (spánok), stojan so zbraňami, sud (rozbiť úderom / naliať),
// sušiak a iné zdroje (dorastajú), kľúče na klinci, listy a mapy (Denník → Listy), ohnisko (skutočný oheň z ohen.js).
import { BEZ_OPTIM } from './vykon.js';
import * as THREE from 'three';
import { uNoc } from './ocean.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { vyskaTerenu } from './svet.js';
import { ZARIADENIE, PODLAZIA, KORIST, INTERAKCIA, DOMY } from './obsah/osada_veci.js';
import { PREDMETY } from './obsah/predmety.js';
import { pridaj, pocet, odober, vykresli as vykresliInventar } from './inventar.js';
import { novaTruhla, nacitajTruhlu, otvorTruhlu, plnych } from './truhla.js';
import { stlacene, spotrebuj, drziE } from './vstup.js';
import { polozOhen, najblizsiOhen } from './ohen.js';
import { precitajSpravu } from './majak.js';
import { polozPredmet } from './polozene.js';
import { stav as stavPreziti } from './preziti.js';
import { PACENIE } from './obsah/pirati.js';
import { zvuky } from './zvuk.js';

const DOSAH = 160, DOSAH_E = 2.1, MAX_SVETIEL = 3;
const velkostBudovy = { dom: [8, 6], krcma: [14, 10], kovacstvo: [8, 7], sklad: [16, 10], tesaren: [12, 8], studna: [20, 20], molo: [40, 8], bateria: [18, 10], vezicka: [5, 5], vazenie: [12, 8], sidlo: [14, 10], kasaren: [16, 8], prachar: [6, 5], pozorovatelna: [4, 4] };
const rozmer = id => velkostBudovy[id] || velkostBudovy[id.replace(/_\d+$/, '')] || [8, 6];

// ---------- model: rekvizity.glb ----------
const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
// DoubleSide je nutny: tocene tvary v rekvizity.glb (sudy, vedra, flase...) maju plochy otocene dovnutra - pri FrontSide miznu pol steny
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
const VZORY = {};      // meno -> geometria (pocatok na zemi)
// lampas: ten isty material, ale teple svetle vrcholy (sklo) samy ziaria, v tme silnejsie
const MAT_LAMPAS = MAT.clone();
MAT_LAMPAS.onBeforeCompile = sh => {
  sh.uniforms.uNoc = uNoc;
  sh.fragmentShader = 'uniform float uNoc;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float sklo = step(0.8, vColor.r) * step(0.45, vColor.g) * step(vColor.b, 0.45);
    totalEmissiveRadiance += vec3(1.0, 0.55, 0.16) * sklo * mix(0.35, 2.6, uNoc);`);
};
MAT_LAMPAS.customProgramCacheKey = () => 'lampas';
let nacitany = false;
if (!new URLSearchParams(location.search).has('bezglb')) {
  try {
    const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(new URL('../modely/osada/rekvizity.glb', import.meta.url).href);
    gltf.scene.traverse(m => { if (m.isMesh && m.name.startsWith('rek_')) VZORY[m.name.slice(4)] = m.geometry; });
    nacitany = true;
  } catch (e) { console.warn('Rekvizity osady: model z Blenderu sa nenacital, ostanu kvadre', e.message); }
}
const ALIAS = { truhlica_pokladnica: 'truhlica_zamknuta' };      // rekvizita bez vlastného modelu = model iného mena
const vzor = meno => VZORY[meno] || VZORY[ALIAS[meno]] || (VZORY[meno] = new THREE.BoxGeometry(0.5, 0.5, 0.5).translate(0, 0.25, 0));

// ---------- stav (uklada sa) ----------
let st = { v: {} };
const S = k => (st.v[k] ??= {});
let ctx = {}, scena = null, svetla = [];
const budovy = [];     // { id, g, polozky, x, y, z, rot, dosah }
let tCas = 0;

// pseudonahoda podla retazca (rovnaka truhlica = rovnaka korist)
function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const losuj = (tabulka, r) => tabulka.flatMap(([id, a, b, p]) => (PREDMETY[id] && r() < p ? [[id, a + Math.floor(r() * (b - a + 1))]] : []));

// cenné nálezy: zvuk a oznam (truhlica, debna)
const CENNE = new Set(['dublona', 'zlaty_prsten', 'zlaty_retaz', 'strieborny_pohar', 'drahokam', 'mapa_pokladu', 'perla', 'nacrt', 'stary_kompas', 'kluc_skladu', 'kluc_kapitana', 'kluc_prachare', 'kluc_ciel']);
function lesk(zoz) {
  const c = zoz.filter(([id]) => CENNE.has(id));
  if (!c.length) return;
  zvuky.poklad?.();
  ctx.oznam?.('✨ Cenný nález: ' + c.map(([id]) => PREDMETY[id].ikona + ' ' + PREDMETY[id].meno).join(', '));
}
// žiara nad neotvorenými truhlicami (sprity v skupine budovy; zamknuté svietia silnejšie)
let TEX_ZIARA = null;
function matZiara(hex) {
  if (!TEX_ZIARA) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    TEX_ZIARA = new THREE.CanvasTexture(c);
  }
  return new THREE.SpriteMaterial({ map: TEX_ZIARA, color: hex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95 });
}
const MAT_ZIARA = { bezna: null, zamknuta: null };

// da veci hracovi; co sa nezmesti, ostane lezat pri nom
function daj(zoznam, poz) {
  const t = [];
  for (const [id, n] of zoznam) {
    const zvysok = pridaj(id, n);
    if (zvysok > 0) polozPredmet(id, zvysok, poz.x, poz.z, tCas);
    if (n - zvysok > 0) t.push(`${n - zvysok}× ${PREDMETY[id].ikona}`);
  }
  vykresliInventar();
  if (t.length) { ctx.oznam?.('+ ' + t.join(' ')); zvuky.zober(); }
  return t.length > 0;
}

// ---------- stavba budovy ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
const lokalnaMatica = (lx, ly, lz, eul) => _m.compose(_v.set(lx, ly, lz), _q.setFromEuler(_e.set(eul[0], eul[1], eul[2], 'YXZ')), _s).clone();

function postavBudovu(b) {
  const zar = ZARIADENIE[b.id];
  if (!zar) return null;
  const g = new THREE.Group();
  g.position.set(b.x, b.y, b.z);
  g.rotation.y = b.rot || 0;
  g.updateMatrixWorld(true);
  const cr = Math.cos(b.rot || 0), sr = Math.sin(b.rot || 0);
  const naSvet = (lx, lz) => [b.x + lx * cr + lz * sr, b.z - lx * sr + lz * cr];
  const podl = PODLAZIA[b.id] || [0];
  const polozky = [];
  const pridajPolozku = (zoz, zaznam, i, vnutri) => {
    const [meno, lx, lz, rot = 0, o = {}] = zaznam;
    const def = { ...(INTERAKCIA[meno] || {}), ...o };
    const [wx, wz] = naSvet(lx, lz);
    let ly = o.y || 0;
    if (!vnutri && o.ter !== 0) ly += vyskaTerenu(wx, wz) - b.y;       // okolo budovy: na teren (ter: 0 = na podlahu/molo)
    else ly += (podl[o.podl || 0] || 0);
    polozky.push({ key: `${b.id}:${vnutri ? 'i' : 'o'}${o.id ?? i}`, meno, def, lx, ly, lz, rot, wx, wy: b.y + ly, wz, yaw: (b.rot || 0) + rot, stoj: null, mat: null, slot: {} });
  };
  (zar.vnutri || []).forEach((z, i) => pridajPolozku(polozky, z, i, true));
  (zar.okolo || []).forEach((z, i) => pridajPolozku(polozky, z, i, false));
  // zbrane na stojanoch su samostatne instancie (zmiznu, ked ich hrac zoberie)
  for (const p of [...polozky]) {
    if (p.meno !== 'stojan_zbrane') continue;
    const zb = p.def.zb || [['pistol', 1], ['musketa', 1], ['gulka', 6], ['pusny_prach', 4]];
    p.zb = zb;
    const uloz = (meno, n, pozicia) => { for (let i = 0; i < n; i++) polozky.push({ key: null, meno, def: {}, deti: p, typ: meno === 'zbran_pistol' ? 'pistol' : 'musketa', i, lx: 0, ly: 0, lz: 0, rot: 0, wx: p.wx, wy: p.wy, wz: p.wz, yaw: p.yaw, eul: pozicia(i), slot: {} }); };
    uloz('zbran_pistol', Math.min(5, zb.find(z => z[0] === 'pistol')?.[1] || 0), i => [Math.PI / 2, 0, 0, -0.6 + i * 0.24, 1.3, 0.1]);
    uloz('zbran_musketa', Math.min(4, zb.find(z => z[0] === 'musketa')?.[1] || 0), i => [0, Math.PI / 2, 0, 0, 0.9 - i * 0.17, -0.08]);
    for (const d of polozky.filter(x => x.deti === p)) {      // zrata vlastnu lokalnu maticu v ramci stojana
      const e = d.eul;
      d.matLok = lokalnaMatica(p.lx + (e[3] * Math.cos(p.rot) + e[5] * Math.sin(p.rot)), p.ly + e[4], p.lz + (-e[3] * Math.sin(p.rot) + e[5] * Math.cos(p.rot)), [e[0], e[1] + p.rot, e[2]]);
    }
  }
  // instancovane meshe: (meno -> zoznam {polozka, variant})
  const skupiny = new Map();
  for (const p of polozky) {
    if (p.meno === 'ohnisko') continue;
    const v = [p.meno]; if (p.def.prazdny) v.push(p.def.prazdny); if (p.def.potom) v.push(p.def.potom); if (p.def.t === 'sud') v.push('sud_rozbity');
    for (const m of new Set(v)) { if (!skupiny.has(m)) skupiny.set(m, []); skupiny.get(m).push(p); }
  }
  // gula celej budovy v LOKALNYCH suradniciach skupiny (skupina je posunuta a otocena; bounding sphere sa transformuje jej maticou - svetove
  // suradnice tu davali gulu daleko od budovy a rekvizity sa mizli, ked kamera nesmerovala na to "falosne" miesto): kamera aj tiene kreslia len budovy v zabere
  let mx = 0, my = 0, mz = 0;
  for (const p of polozky) { mx += p.lx; my += p.ly; mz += p.lz; }
  const np = Math.max(1, polozky.length); mx /= np; my /= np; mz /= np;
  let polomer = 4;
  for (const p of polozky) polomer = Math.max(polomer, Math.hypot(p.lx - mx, p.ly - my, p.lz - mz) + 3);
  const gula = new THREE.Sphere(new THREE.Vector3(mx, my, mz), polomer + 4);
  for (const [meno, zoz] of skupiny) {
    const im = new THREE.InstancedMesh(vzor(meno), meno === 'lampas' ? MAT_LAMPAS : MAT, zoz.length);
    if (BEZ_OPTIM) im.frustumCulled = false; else im.boundingSphere = gula;
    im.receiveShadow = true; im.castShadow = zoz.length > 0 && !/^(zbran|krigel|flase|lampas|kocky|mapa|listy|pohare)/.test(meno);
    zoz.forEach((p, i) => { p.slot[meno] = { im, i }; });
    g.add(im);
  }
  const ziary = [];
  for (const p of polozky) if (p.def.t === 'truhla' && p.key) {
    const zam = !!p.def.zam, sp = new THREE.Sprite(zam ? (MAT_ZIARA.zamknuta ||= matZiara(0xffc850)) : (MAT_ZIARA.bezna ||= matZiara(0xffe8b0)));
    sp.position.set(p.lx, p.ly + (zam ? 0.95 : 0.8), p.lz); sp.scale.setScalar(zam ? 1.0 : 0.65); sp.renderOrder = 5; sp.userData = { p, zam, f: Math.random() * 6 };
    g.add(sp); ziary.push(sp);
  }
  const obj = { id: b.id, ziary, g, polozky, x: b.x, y: b.y, z: b.z, rot: b.rot || 0, naSvet };
  for (const p of polozky) ukaz(p, null, true);
  g.visible = false; g.userData.cast = 'osada';
  scena.add(g);
  budovy.push(obj);
  return obj;
}

// zobrazi polozku ako dany variant (ostatne varianty sa skryju); null = povodny
function ukaz(p, variant, silou = false) {
  const chcem = variant || p.meno;
  if (!silou && p.aktualny === chcem) return;
  p.aktualny = chcem;
  for (const [m, { im, i }] of Object.entries(p.slot)) {
    if (m === chcem) {
      if (p.matLok) im.setMatrixAt(i, p.matLok);
      else im.setMatrixAt(i, _m.compose(_v.set(p.lx, p.ly, p.lz), _q.setFromEuler(_e.set(0, p.rot, 0)), _s));
    } else im.setMatrixAt(i, _m.makeScale(0, 0, 0));
    im.instanceMatrix.needsUpdate = true;
  }
}

export function postavVeci(sc, zoznam) {
  scena = sc || scena;
  zrusVeci();
  const vysledok = {};
  for (const b of zoznam || []) { const o = postavBudovu(b); if (o) vysledok[b.id] = o.polozky.length; }
  obnovStav();
  return vysledok;
}
export function zrusVeci() {
  for (const b of budovy) { scena.remove(b.g); b.g.traverse(o => o.isInstancedMesh && o.dispose()); }
  budovy.length = 0;
}
// ulozeny stav -> vizual (sud rozbity, susiak prazdny, stojan bez zbrani...)
function obnovStav() {
  for (const b of budovy) for (const p of b.polozky) {
    if (p.deti) { const vz = S(p.deti.key).vz || {}; ukaz(p, p.i < (p.deti.zb.find(z => z[0] === p.typ)?.[1] || 0) - (vz[p.typ] || 0) ? null : 'skryte'); continue; }
    if (!p.key) continue;
    const s = st.v[p.key];
    if (p.def.t === 'sud') ukaz(p, s?.rozb ? 'sud_rozbity' : null);
    else if (p.def.t === 'debna' && s?.l && p.def.potom) ukaz(p, p.def.potom);
    else if (p.def.t === 'zdroj' && p.def.prazdny) ukaz(p, zasoba(p) > 0 ? null : p.def.prazdny);
  }
}

// AI: námorník zoberie jednu strelnú zbraň (pištoľ / mušketa) zo stojana v okruhu r m od (x, z); vráti id zbrane alebo null (prázdne stojany nekradne)
export function zoberZoStojana(x, z, r = 9) {
  let naj = null, nd = r;
  for (const b of budovy) for (const p of b.polozky) {
    if (p.meno !== 'stojan_zbrane' || !p.zb || !p.key) continue;
    const d = Math.hypot(p.wx - x, p.wz - z), vz = S(p.key).vz || {};
    if (d < nd && p.zb.some(([id, n]) => (id === 'pistol' || id === 'musketa') && n - (vz[id] || 0) > 0)) { nd = d; naj = p; }
  }
  if (!naj) return null;
  const s = S(naj.key), vz = s.vz = { ...(s.vz || {}) };
  const [id] = naj.zb.find(([i, n]) => (i === 'pistol' || i === 'musketa') && n - (vz[i] || 0) > 0);
  vz[id] = (vz[id] || 0) + 1;
  obnovStav();
  dispatchEvent(new CustomEvent('hluk', { detail: { x: naj.wx, z: naj.wz, dosah: 6, druh: 'zbrane' } }));
  return id;
}
// kolko strelnych zbrani este ostava na stojanoch (pre diagnostiku)
export const zbraneNaStojanoch = () => budovy.flatMap(b => b.polozky).filter(p => p.meno === 'stojan_zbrane' && p.key).map(p => ({ key: p.key, x: p.wx, z: p.wz, ostava: p.zb.filter(([id]) => id === 'pistol' || id === 'musketa').map(([id, n]) => [id, n - ((S(p.key).vz || {})[id] || 0)]) }));

// ---------- zdroje, ktore dorastaju (susiak, kos, dosky...) ----------
function zasoba(p) {
  const s = st.v[p.key], d = p.def;
  if (!s || s.z === undefined) return d.max;
  return Math.min(d.max, s.z + Math.floor((tCas - s.t) / d.dorast));
}

// ---------- ohnisko: skutocny taborak z ohen.js ----------
function zabezpecOhne(b) {
  for (const p of b.polozky) {
    if (p.meno !== 'ohnisko') continue;
    let o = najblizsiOhen(p.wx, p.wz, 0.9);
    if (!o) { polozOhen(p.wx, p.wz, p.def.zhav ? 240 : 0); o = najblizsiOhen(p.wx, p.wz, 0.9); }
    if (!o) continue;
    if (Math.abs(o.y - p.wy) > 0.01) { o.y = p.wy; o.model?.position.set(o.x, p.wy, o.z); }
    if (p.def.zhav && o.palivo < 90) o.palivo = 260;                       // piráti v krčme, kováčstve a sídle udržujú oheň
  }
}

// ---------- svetla (lampasy a fakle): len 3 svetla, presuvaju sa k hracovi ----------
function svetlaPool(sc) {
  for (let i = 0; i < MAX_SVETIEL; i++) { const l = new THREE.PointLight(0xffa458, 0, 12, 1.6); l.position.set(0, -999, 0); sc.add(l); svetla.push(l); }
}
function aktualizujSvetla(hrac, t, tma) {
  const kand = [];
  for (const b of budovy) {
    if (!b.g.visible) continue;
    for (const p of b.polozky) if (p.def.svetlo) { const d = Math.hypot(p.wx - hrac.x, p.wz - hrac.z); if (d < 26 && Math.abs(p.wy - hrac.y) < 6) kand.push([d, p]); }
  }
  kand.sort((a, b) => a[0] - b[0]);
  svetla.forEach((l, i) => {
    const k = kand[i];
    if (!k) { l.intensity = 0; return; }
    const p = k[1];
    l.position.set(p.wx, p.wy + (p.meno === 'fakla' ? 1.9 : 0.25), p.wz);
    const mih = 0.9 + 0.1 * Math.sin(t * 9 + p.wx * 3) * Math.sin(t * 5.3 + p.wz);
    l.intensity = (p.meno === 'fakla' ? 11 : 6) * mih * (0.4 + 0.6 * (tma ?? 1)) * Math.min(1, (26 - k[0]) / 8);
  });
}

// ---------- ponuka E: { text, akcia?, drzi? } pre najblizsiu rekvizitu ----------
const bezne = (id) => `${PREDMETY[id].ikona} ${PREDMETY[id].meno}`;
let pacenie = 0, pacenaKluc = null, hlukPacenia = 0;

function ponukaPre(p, hrac, dt, hodina) {
  const d = p.def, s = p.key ? S(p.key) : null, E = '<kbd>E</kbd> ';
  switch (d.t) {
    case 'truhla': {
      const meno = d.nazov || 'Truhlica', ot = !d.zam || s.o;
      if (ot) return { text: E + `otvoriť: ${meno}` + (s.sk ? ` (${plnych(s.sk)}/${d.pol})` : ''), akcia: () => otvor(p, s) };
      if (d.kluc && pocet(d.kluc) > 0) return { text: E + `odomknúť kľúčom: ${meno}`, akcia: () => { s.o = 1; ctx.oznam?.('🔓 Zámok povolil'); zvuky.cvak(); } };
      return { text: `<kbd>drž E</kbd> vypáčiť zámok: ${meno}${pacenie > 0 && pacenaKluc === p.key ? ' ' + Math.round(pacenie * 100) + ' %' : ''}`, pacit: true };
    }
    case 'debna':
      if (s.l) return { text: 'prázdne' + (d.potom ? '' : ''), akcia: null, tichy: true };
      return { text: E + 'prehľadať debnu', akcia: () => { s.l = 1; zvuky.uder('drevo'); const zoz = losuj(KORIST[d.korist] || KORIST.debna, rng(p.key)); if (!zoz.length) ctx.oznam?.('Debna je prázdna'); else { daj(zoz, hrac); lesk(zoz); } if (d.potom) ukaz(p, d.potom); } };
    case 'postel': {
      const noc = hodina >= 19 || hodina < 5;
      return { text: E + (noc ? 'ľahnúť si a spať do rána' : 'zdriemnuť si'), akcia: () => ctx.spi?.({ x: p.wx, z: p.wz, y: p.wy, u: p.yaw + Math.PI }, noc) };
    }
    case 'sud': {
      if (s.rozb) return null;
      if (d.obsah === 'voda') return { text: E + 'napiť sa zo súdka · úder ho rozbije', akcia: () => { stavPreziti.smad = Math.min(100, stavPreziti.smad + 30); ctx.oznam?.('💧 Napil si sa'); zvuky.zober(); } };
      const [id, n] = d.kus, ostava = n - (s.n || 0);
      return { text: ostava > 0 ? E + `vziať: ${bezne(id)} (zostáva ${ostava}) · úder ho rozbije` : 'súdok je skoro prázdny · úder ho rozbije', akcia: ostava > 0 ? () => { s.n = (s.n || 0) + 1; daj([[id, 1]], hrac); } : null };
    }
    case 'zdroj': {
      const n = zasoba(p);
      if (n <= 0) return { text: `${d.nazov || 'zásoba'}: prázdne (dorastá)`, akcia: null };
      return { text: E + `vziať z: ${d.nazov || 'zásoba'} (${n}/${d.max})`, akcia: () => {
        const r = Math.random;
        const vyber = d.dava[Math.floor(r() * d.dava.length)];
        daj([[vyber[0], vyber[1] + Math.floor(r() * (vyber[2] - vyber[1] + 1))]], hrac);
        s.z = n - 1; s.t = tCas;
        ukaz(p, d.prazdny && s.z <= 0 ? d.prazdny : null);
      } };
    }
    case 'stojan': {
      const vz = s.vz || {};
      const ostava = p.zb.map(([id, n]) => [id, n - (vz[id] || 0)]).filter(([, n]) => n > 0);
      if (!ostava.length) return { text: 'prázdny stojan', akcia: null };
      return { text: E + 'vziať zo stojana: ' + ostava.map(([id, n]) => `${n}× ${PREDMETY[id].ikona}`).join(' '), akcia: () => {
        s.vz = { ...vz };
        for (const [id, n] of ostava) s.vz[id] = (s.vz[id] || 0) + n;
        daj(ostava, hrac); obnovStav();
        dispatchEvent(new CustomEvent('hluk', { detail: { x: p.wx, z: p.wz, dosah: 6, druh: 'zbrane' } }));
      } };
    }
    case 'klin': {
      if (s.l) return { text: 'prázdny klin', akcia: null };
      return { text: E + 'vziať kľúče z klinca', akcia: () => { s.l = 1; daj([d.kus], hrac); lesk([d.kus]); } };
    }
    case 'list': return { text: E + 'prečítať list', akcia: () => { precitajSpravu(d.list); } };
  }
  return null;
}

function otvor(p, s) {
  const d = p.def;
  if (!s.sk) {                                                     // prvy raz: vylosuje obsah (rovnaky pri rovnakom kluci)
    const r = rng(p.key), zoz = d.korist ? losuj(KORIST[d.korist] || [], r) : [];
    s.sk = novaTruhla(d.pol || 12);
    zoz.forEach(([id, n], i) => { s.sk[i] = { typ: id, pocet: n }; });
    lesk(zoz);
  }
  zvuky.uder('drevo');
  otvorTruhlu(s.sk, d.nazov || 'Truhlica');
}

// najblizsia interaktivna rekvizita, ktoru ma hrac na dosah
function najdi(hrac) {
  let best = null, bd = DOSAH_E;
  for (const b of budovy) {
    if (!b.g.visible || Math.hypot(b.x - hrac.x, b.z - hrac.z) > DOSAH) continue;
    for (const p of b.polozky) {
      if (!p.def.t || p.deti || Math.abs(p.wy - hrac.y) > 1.9) continue;
      const d = Math.hypot(p.wx - hrac.x, p.wz - hrac.z) - (p.meno === 'truhlica_kapitan' || /palanda|hojdacia|postel/.test(p.meno) ? 0.5 : 0);
      if (d < bd) { bd = d; best = p; }
    }
  }
  return best;
}

// volat kazdy snimok; vrati text napovedy alebo null
export function aktualizujOsadaVeci(dt, t, { hrac, pesi = true, tma = 1, hodina = 12 }) {
  tCas = t;
  if (!budovy.length) return null;
  let blizko = false;
  for (const b of budovy) {
    const d = Math.hypot(b.x - hrac.x, b.z - hrac.z), v = d < DOSAH;
    if (b.g.visible !== v) { b.g.visible = v; if (v) obnovStav(); }
    if (d < 70) { blizko = true; zabezpecOhne(b); }
    if (v) for (const sp of b.ziary) {
      const { p, zam, f } = sp.userData, ot = !!S(p.key).sk;
      sp.visible = !ot;
      if (!ot) sp.scale.setScalar((zam ? 1.0 : 0.65) * (0.85 + 0.2 * Math.sin(t * 2.2 + f)));
    }
  }
  if (blizko) aktualizujSvetla(hrac, t, tma); else svetla.forEach(l => (l.intensity = 0));
  // dorastanie zasob: vizual sa obnovi pri zmene
  if (Math.floor(t) !== Math.floor(t - dt)) obnovStav();
  const p = pesi ? najdi(hrac) : null;
  if (!p) { pacenie = 0; return null; }
  const o = ponukaPre(p, hrac, dt, hodina);
  if (!o) return null;
  if (o.pacit) {
    if (drziE()) {
      spotrebuj('KeyE');
      if (pacenaKluc !== p.key) { pacenaKluc = p.key; pacenie = 0; }
      pacenie += dt / PACENIE;
      if ((hlukPacenia -= dt) <= 0) { hlukPacenia = 0.8; zvuky.cvak(); dispatchEvent(new CustomEvent('hluk', { detail: { x: p.wx, z: p.wz, dosah: 8, druh: 'pacenie' } })); }
      if (pacenie >= 1) { pacenie = 0; S(p.key).o = 1; ctx.oznam?.('🔓 Zámok povolil'); }
    } else pacenie = Math.max(0, pacenie - dt * 0.5);
    return o.text;
  }
  pacenie = 0;
  if (o.akcia && stlacene('KeyE')) { spotrebuj('KeyE'); o.akcia(); obnovStav(); return null; }
  return o.tichy ? null : o.text;
}

// uder hraca (hrac.priUdere v main.js): rozbije sud pred hracom; true = zasiahnute
export function udriOsadaVec(poz, fx, fz) {
  let best = null, bd = 2.0;
  for (const b of budovy) {
    if (!b.g.visible) continue;
    for (const p of b.polozky) {
      if (p.def.t !== 'sud' || Math.abs(p.wy - poz.y) > 1.6 || S(p.key).rozb) continue;
      const dx = p.wx - poz.x, dz = p.wz - poz.z, d = Math.hypot(dx, dz);
      if (d < bd && (dx * fx + dz * fz) > 0.3 * d) { bd = d; best = p; }
    }
  }
  if (!best) return false;
  const s = S(best.key);
  s.hp = (s.hp ?? 3) - 1;
  zvuky.uder('drevo');
  if (s.hp > 0) return true;
  s.rozb = 1;
  ukaz(best, 'sud_rozbity');
  zvuky.pad?.();
  const d = best.def, r = Math.random;
  for (const [id, a, b2] of d.dava || []) if (PREDMETY[id]) polozPredmet(id, a + Math.floor(r() * (b2 - a + 1)), best.wx + (r() - 0.5) * 0.8, best.wz + (r() - 0.5) * 0.8, tCas);
  ctx.oznam?.(d.obsah === 'rum' ? '🍶 Súdok sa rozbil, rum steká po dlážke' : d.obsah === 'prach' ? '💥 Súdok s prachom praskol' : '🪵 Súdok sa rozbil');
  dispatchEvent(new CustomEvent('hluk', { detail: { x: best.wx, z: best.wz, dosah: 16, druh: 'sud' } }));
  return true;
}

// ---------- ukladanie ----------
export const ulozOsadaVeci = () => st;
export function nacitajOsadaVeci(u) {
  st = { v: {} };
  if (u?.v) for (const [k, v] of Object.entries(u.v)) {
    const o = { ...v };
    if (Array.isArray(o.sk)) o.sk = nacitajTruhlu(o.sk, o.sk.length || 12);
    st.v[k] = o;
  }
  obnovStav();
}

// ---------- init a konzola ----------
export function initOsadaVeci(sc, c) {
  scena = sc; ctx = c || {};
  svetlaPool(sc);
}

let testB = null;
export function stavOsadaVeci() {
  const meshov = budovy.reduce((a, b) => a + b.g.children.length, 0);
  return {
    model: nacitany ? 'rekvizity.glb' : 'zalozne kvadre', druhov: Object.keys(VZORY).length,
    budovy: budovy.map(b => ({ id: b.id, polozky: b.polozky.length, meshov: b.g.children.length, viditelna: b.g.visible })),
    meshov, polozky: budovy.reduce((a, b) => a + b.polozky.length, 0),
    stav: st.v, DOMY, najblizsia: p => najdi(p),
    hladaj: meno => budovy.flatMap(b => b.polozky.filter(p => p.meno === meno || p.key === meno).map(p => ({ key: p.key, x: p.wx, y: p.wy, z: p.wz, yaw: p.yaw }))),
    // postaví dočasnú budovu so zariadením pred hráča (na suchú zem) a postaví ho pred dvere; test('vsetky') = všetky v rade
    test(id = 'dom_1', rot0) {
      if (!ctx.hrac) return 'chyba hrac';
      const h = ctx.hrac.poz, ids = id === 'vsetky' ? Object.keys(ZARIADENIE) : [id];
      const [w0, d0] = rozmer(ids[0]);
      for (let k = 0; k < 8; k++) {                                   // najde smer, kde je suchá zem
        const rot = rot0 ?? k * Math.PI / 4, cr = Math.cos(rot), sr = Math.sin(rot);
        const cx = h.x - (d0 / 2 + 2) * sr, cz = h.z - (d0 / 2 + 2) * cr;
        if (vyskaTerenu(cx, cz) < 0.6 && rot0 === undefined) continue;
        let x = -w0 / 2 - 1;
        const zoznam = ids.map(i => { const [w] = rozmer(i); x += w / 2 + 1; const lx = x; x += w / 2 + 3; const wx = cx + lx * cr - 0, wz = cz - lx * sr; return { id: i, x: wx, z: wz, y: vyskaTerenu(wx, wz) + 0.05, rot }; });
        const v = postavVeci(scena, zoznam);
        h.set(h.x, vyskaTerenu(h.x, h.z), h.z);
        ctx.kam && (ctx.kam.yaw = rot);
        testB = zoznam;
        return v;
      }
      return 'nenasiel som suchu zem, skus hra.naOstrov("domov")';
    },
    zrus: zrusVeci,
  };
}

// A (stealth): debny a sudy okolo bodu (x, z) v okruhu r m – kam sa dá skryť telo
export function debnyPri(x, z, r) {
  const out = [];
  for (const b of budovy) for (const p of b.polozky) if ((p.def.t === 'debna' || p.def.t === 'sud') && Math.hypot(p.wx - x, p.wz - z) < r) out.push(p);
  return out;
}
