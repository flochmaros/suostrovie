// Strelba a hadzanie: mierenie (prave tlacidlo) -> nabijanie (lave) -> hod; let po obluku, zasahy, zapichnutie a zber.
// API pre dalsie zbrane: vystrelProjektil({ typ, poz, smer, sila, dmg, efekty, strelec, slot }), typy su v obsah/strelne.js.
// Strelne zbrane (prak, luk): predmet so `strelna` - strelivo berie z batohu, pustenie laveho = vystrel.
// Kazdy snimok: vstupStrely() PRED pohybom hraca, aktualizujStrely() PO kamere.
import * as THREE from 'three';
import { STRELNE } from './obsah/strelne.js';
import { NAB_ZVUKY } from './obsah/modely_strelnych.js';
import { LAD } from './hrac_strelba.js';
import { PREDMETY } from './obsah/predmety.js';
import { klavesy, stlacene, spotrebuj, mys } from './vstup.js';
import { vyskaTerenu, uzlyPri } from './svet.js';
import { polozPredmet } from './polozene.js';
import { vyskaVody } from './ocean.js';
import { vzdialenostKStavbe } from './stavba.js';
import { vzdialenostKZbrojnici } from './dielna_zbrojnica.js';
import { vzdialenostKJaskyni } from './horor_zona.js';
import { plodVoSvete, zhodPlody, zatras } from './vegetacia.js';
import { zoznamNepriatelov, udriNepriatela } from './nepriatelia.js';
import { bledi, udriBledych, hluk } from './bledi.js';
import { stav as bojStav, cislo, cieleNavyse } from './boj.js';
import { sloty, vybranyIndex, vybranyPredmet, pridaj, obnov, pocet, odober } from './inventar.js';
import { vytvorCastice } from './castice.js';
import { zvuky } from './zvuk.js';
import { trafMore, najblizsieZviera } from './lov_more.js';       // ryby, zraloky a sudy na mori (kanoe, harpuna)
import { initZapichnute, zapichniDoCiela, aktualizujZapichnute, stavZapichnutych } from './zapichnute.js';

// zvierata na lov (zivocichy_lov.js) su samostatny balik: ked modul chyba, hra ide dalej bez nich
let zasiahniZviera = null, zoznamZvierat = () => [];
import('./zivocichy_lov.js').then(m => { zasiahniZviera = m.zasiahniZviera ?? null; zoznamZvierat = m.zoznamZvierat ?? zoznamZvierat; }).catch(() => {});

const V3 = THREE.Vector3, HROT = new V3(-1, 0, 0), HORE = new V3(0, 1, 0);
const MAX_VECI = 60, MAX_VEK = 25, BODOV = 36;
const PADAJU = new Set(['palma', 'mango', 'banan']);       // z tychto stromov sa daju plody zhodit hodom do koruny
const veci = [];                                           // projektily: stav 'leti' | 'lezi' | 'pichnute'
let S = null;                                              // { scena, hrac, kamera, kam, oznam }
const zvolene = {};                                        // druh zbrane -> hracom vybrane strelivo
let plamene, svetlo, panel, panelText = '', plamenT = 0;
let dym, zablesk, zblT = 0, dymT = 0, kopanie = 0, kopSpat = 0;      // prachove zbrane: dym z hlavne, zablesk, spatny ras kamery
let castice, bodky, kruh, kriz, mier = null, cakajuci = null, oddych = 0, posledny = null, sedi = false;

const R = (a = 1) => (Math.random() - 0.5) * 2 * a;
const t1 = new V3(), t2 = new V3(), t3 = new V3(), qt = new THREE.Quaternion(), mt = new THREE.Matrix4(), stlpec = new V3();

export function initStrely(scena, sluzby) {
  S = { scena, ...sluzby };
  castice = vytvorCastice(scena, { pocet: 300, velkost: 0.13 });
  // bodkovana predpoved drahy + kruh v mieste dopadu (vrstva 1 ako castice)
  bodky = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false }), BODOV);
  kruh = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 28), new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
  for (const o of [bodky, kruh]) { o.layers.set(1); o.frustumCulled = false; o.visible = false; scena.add(o); }
  kriz = document.createElement('div');
  kriz.id = 'zameriavac';
  kriz.innerHTML = '<i></i><b></b>';
  document.getElementById('hud').appendChild(kriz);
  panel = document.createElement('div');                    // pocitadlo streliva pri zbrani v ruke
  panel.id = 'municia';
  document.getElementById('hud').appendChild(panel);
  plamene = vytvorCastice(scena, { pocet: 220, velkost: 0.1 });
  svetlo = new THREE.PointLight(0xff8a30, 0, 11, 1.8);      // jedno spolocne svetlo ohniveho sipu (stale v scene)
  scena.add(svetlo);
  dym = vytvorCastice(scena, { pocet: 160, velkost: 0.55, nepriehladnost: 0.5 });
  zablesk = new THREE.PointLight(0xffb464, 0, 16, 1.7);
  scena.add(zablesk);
  initZapichnute(scena, pustiZTela);
  // padnuty / vzdany pirat pusti zbran (udalost posiela pirati.js): zbran + par gulek a prachu pri nom
  addEventListener('piratZbran', e => dropZbrane(e.detail));
}

// ---------- model ----------
function vytvorModel(def) {
  const [geo, mat] = def.model ?? PREDMETY[def.predmet].model;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox, mesh = new THREE.Mesh(geo, mat), g = new THREE.Group();
  const c = bb.getCenter(new V3());
  if (def.tvar === 'tyc') mesh.position.set(-bb.min.x - 0.16, -c.y, -c.z);     // pociatok skupiny = tesne za hrotom
  else mesh.position.copy(c).negate();                                          // pociatok = stred (kvoli toceniu)
  mesh.castShadow = true;
  mesh.position.multiplyScalar(def.mierka);
  mesh.scale.setScalar(def.mierka);
  g.add(mesh);
  g.userData.dlzka = bb.max.x - bb.min.x;
  return g;
}
function pridajVec(v) {
  S.scena.add(v.g);
  veci.push(v);
  if (veci.length > MAX_VECI) {                            // najstarsie lezace kamene zmiznu, nastroje (s vydrzou) ostanu
    const i = veci.findIndex(w => w.stav !== 'leti' && !w.slot?.trv);
    zmaz(veci[i < 0 ? 0 : i]);
  }
  return v;
}
function zmaz(v) {
  v.g.removeFromParent();                                  // aj zo zvierata, v ktorom bol zapichnuty
  const i = veci.indexOf(v);
  if (i >= 0) veci.splice(i, 1);
  v.stav = 'prec';
}

// ---------- API ----------
// typ = kluc v STRELNE; poz, smer = Vector3 alebo {x,y,z}; sila 0..1; slot = polozka batohu, ktoru sa da zobrat spat (null = nic)
export function vystrelProjektil({ typ, poz, smer, sila = 1, dmg, efekty, strelec = 'hrac', slot }) {
  const def = STRELNE[typ];
  if (!def || !S) return null;
  const k = THREE.MathUtils.clamp(sila, 0, 1), rychlost = THREE.MathUtils.lerp(def.rychlost[0], def.rychlost[1], k);
  const v = {
    typ, def, strelec, sila: k, dmg: (dmg ?? def.dmg) * (0.45 + 0.55 * k), efekty: efekty ?? def.efekty,
    slot: slot !== undefined ? slot : def.predmet ? { typ: def.predmet, pocet: 1 } : null,
    poz: new V3().copy(poz), rych: new V3().copy(smer).normalize().multiplyScalar(rychlost),
    stav: 'leti', vek: 0, hori: def.ohen, voVode: false, zasiahol: false, naZemi: false, g: vytvorModel(def),
    toc: new V3(R(1), R(0.4), R(1)).normalize(), tocR: 6 + rychlost * 0.4,
  };
  v.g.position.copy(v.poz);
  if (strelec === 'hrac' && !v.efekty?.ticho) hluk(poz.x, poz.z, def.hluk ?? 7, 'vystrel');   // fukacka je ticha, pistol a musketa maju velky dosah (def.hluk)
  if (def.tvar === 'tyc') v.g.quaternion.setFromUnitVectors(HROT, t1.copy(v.rych).normalize());
  return pridajVec(v);
}

// ---------- co je v ceste ----------
const polomerTrupu = u => u.rKolizia || 0;
function vyskaUzla(u) {
  if (u.yMax !== undefined) return u.yMax - u.y;
  if (u.vyska) return u.vyska * 0.8;
  return u.typ === 'balvan' || u.typ === 'obsidian' || u.typ === 'sira' || u.typ === 'zelezna_ruda' ? u.rKolizia * 1.15 : 2.2;
}
// kmen palmy je nahnuty: od paty smeruje k trsu kokosov
function osKmena(u, y, out) {
  const k = u.typ === 'palma' && plodVoSvete(u, t3);
  const p = k && t3.y > u.y + 1 ? THREE.MathUtils.clamp((y - u.y) / (t3.y - u.y), 0, 1) : 0;
  return out.set(u.x + (p ? (t3.x - u.x) * p : 0), y, u.z + (p ? (t3.z - u.z) * p : 0));
}
function zasahNepriatela(p, r) {
  for (const e of zoznamNepriatelov()) {
    if (e.mrtvy || e.nepristupny) continue;
    const y0 = e.g.position.y, h = Math.max((e.def.vyska ?? 1.6) * (e.sc || 1) * 0.8, 0.8);
    if (p.y > y0 - r && p.y < y0 + h + r && Math.hypot(p.x - e.x, p.z - e.z) < (e.def.polomer || 0.4) + 0.2 + r) return { druh: 'nepriatel', e, y: y0 };
  }
  for (const e of cieleNavyse.zoznam()) {                // pirati
    if (e.mrtvy || !e.g) continue;
    const y0 = e.poz.y;
    if (p.y > y0 - r && p.y < y0 + 1.9 + r && Math.hypot(p.x - e.x, p.z - e.z) < e.def.polomer + 0.15 + r) return { druh: 'pirat', e, y: y0 };
  }
  for (const b of bledi) {
    if (!b.g.visible || b.stav === 'mrtvy') continue;
    const y0 = b.g.position.y;
    if (p.y > y0 && p.y < y0 + 2.2 && Math.hypot(p.x - b.x, p.z - b.z) < b.def.polomer + 0.15 + r) return { druh: 'bledy', e: b, y: y0 };
  }
  return null;
}
function cielZviera(p, r) {                                 // len na mierenie (zasah robi zasiahniZviera)
  for (const e of zoznamZvierat()) {
    if (e.mrtve) continue;
    const h = e.def.hit, m = e.mierka;
    if (Math.hypot(p.x - e.x, p.y - e.g.position.y - h.y * m, p.z - e.z) < h.r * m + r) return true;
  }
  return false;
}
function zasahUzla(p, r) {
  for (const u of uzlyPri(p.x, p.z)) {
    if (u.zniceny || u.lenLode || Math.abs(u.x - p.x) > 5 || Math.abs(u.z - p.z) > 5) continue;
    if (PADAJU.has(u.typ) && u.zber && !u.skryty && plodVoSvete(u, t2) && p.distanceTo(t2) < (u.typ === 'banan' ? 0.7 : 1.0) + r) return { druh: 'plody', u };
    const rk = polomerTrupu(u);
    if (!rk || p.y < u.y - 0.2 || p.y > u.y + vyskaUzla(u)) continue;
    osKmena(u, p.y, stlpec);
    const dx = p.x - stlpec.x, dz = p.z - stlpec.z, d = Math.hypot(dx, dz);
    if (d < rk + r * 0.6) return { druh: 'uzol', u, nx: dx / (d || 1), nz: dz / (d || 1), os: { x: stlpec.x, z: stlpec.z, r: rk + r * 0.6 } };
  }
  return null;
}
// stavby, mury zbrojnice a jaskyna: luc po poslednom kuse drahy
function zasahSteny(od, smer, dlzka) {
  const d = Math.min(vzdialenostKStavbe(od, smer, dlzka + 0.02), vzdialenostKZbrojnici(od, smer, dlzka + 0.02), vzdialenostKJaskyni(od, smer, dlzka));
  return d < dlzka ? { druh: 'stena', d } : null;
}
function normalaTerenu(x, z, out) {
  const e = 0.35;
  return out.set(vyskaTerenu(x - e, z) - vyskaTerenu(x + e, z), 2 * e, vyskaTerenu(x, z - e) - vyskaTerenu(x, z + e)).normalize();
}

// jeden maly krok letu (rovnaka fyzika pre skutocny hod aj pre bodkovanu predpoved)
function krokLetu(poz, rych, def, h, voVode) {
  rych.y -= (voVode ? 7 : def.gravitacia) * h;
  rych.multiplyScalar(Math.exp(-(voVode ? 3.2 : def.odpor) * h));
  poz.addScaledVector(rych, h);
}

// ---------- ucinky ----------
function ciastocky(p, n, farby, sila = 2.5, hore = 2.5, g = 12) {
  for (let i = 0; i < n; i++) castice.vypust(p.x + R(0.12), p.y + 0.05, p.z + R(0.12), R(sila), Math.random() * hore, R(sila), farby[i % farby.length], 0.45 + Math.random() * 0.4, g);
}
function dopadNaZem(p, rychlost) {
  const mokro = vyskaTerenu(p.x, p.z) < 1.6;
  ciastocky(p, Math.min(22, 4 + rychlost), mokro ? [0xe8d49a, 0xd8bf80] : [0x8a6a44, 0x6a8a3a, 0x9a8a70], 1.4, 1 + rychlost * 0.09);
  zvuky.dopad(Math.min(1, rychlost / 18));
}
function rozbi(v, text) {
  if (v.typ === 'kokos') ciastocky(v.poz, 26, [0x6a4a2a, 0xf6f0e0, 0x8a6238], 3.2, 3.5);
  else if (v.def.tvar === 'tyc') ciastocky(v.poz, 22, [0xd2c070, 0x8a6a3a, 0xcfb87c], 2.6, 3);
  else ciastocky(v.poz, 18, [0x8f8c86, 0xb9b6ae, 0x6a6862], 3, 3);
  zvuky.zlomenie();
  if (v.slot && v.strelec === 'hrac' && text) S.oznam(text);
  zmaz(v);
}
function poloz(v) {                                        // vec doleti a ostane lezat -> da sa zobrat
  v.stav = 'lezi'; v.rych.set(0, 0, 0); v.vek = 0;
  if (!v.slot) return zmaz(v);
  const dno = vyskaTerenu(v.poz.x, v.poz.z) + (v.def.tvar === 'tyc' ? 0.05 : v.def.polomer * 0.8);
  if (v.poz.y < dno || (v.voVode && v.poz.y > dno)) { v.poz.y = dno; v.g.position.copy(v.poz); }
  if (v.def.tvar === 'tyc') {                              // ostep lahne na plocho
    const smer = t1.copy(HROT).applyQuaternion(v.g.quaternion).setY(0);
    if (smer.lengthSq() < 0.01) smer.set(1, 0, 0);
    v.g.quaternion.setFromUnitVectors(HROT, smer.normalize());
    v.g.position.copy(v.poz);
  }
}
function zapichni(v, uzol) {
  v.stav = 'pichnute'; v.rych.set(0, 0, 0); v.uzol = uzol ?? null; v.vek = 0; v.chveje = 0.45;
  v.qZaklad = v.g.quaternion.clone();
  v.g.position.copy(v.poz);
  zvuky.zapichnutie(!!uzol);
}
// opotrebenie nastroja a nahodne zlomenie; vrati true ak sa vec rozbila
function skusZlomit(v, nasobok = 1) {
  const meno = PREDMETY[v.slot?.typ]?.meno;
  if (v.slot?.trv !== undefined && v.def.opotrebenie) {
    v.slot.trv -= v.def.opotrebenie;
    if (v.slot.trv <= 0) { rozbi(v, `${meno} sa rozpadol od opotrebenia`); return true; }
  }
  if (v.bezpecne || Math.random() >= v.def.zlomi * nasobok) return false;
  rozbi(v, v.def.opotrebenie ? `💥 ${meno} sa zlomil` : null);
  return true;
}

function trafilZivy(v, text) {
  posledny = { ...text, typ: v.typ, sila: +v.sila.toFixed(2), poz: v.poz.toArray().map(n => +n.toFixed(1)) };
  v.zasiahol = true;
}
// zapichnutie do zivej veci (typy s `doTela`), inak odraz; kandidati = ciele s modelom `g` v okoli zasahu
function zasiahnute(v, kandidati) {
  if (v.def.doTela && zapichniDoCiela(v, kandidati)) return;
  odrazOdCiela(v);
}
function pustiZTela(v) {                                   // ciel zomrel / zmizol / ma uz 8 sipov: sip padne a mozno sa zlomi
  v.stav = 'leti'; v.vek = 0.05; v.naZemi = false; v.zlomSkusene = true; v.zasiahol = true;
  v.rych.set(R(0.7), 0.5, R(0.7)); v.toc.set(R(1), R(1), R(1)).normalize(); v.tocR = 5;
  v.g.visible = true;
  skusZlomit(v, 0.8);
}
function odrazOdCiela(v) {                                 // po zasahu zivej veci: strati rychlost a spadne vedla
  if (!v.zlomSkusene && skusZlomit(v, 0.7)) return;
  v.zlomSkusene = true;
  v.rych.set(-v.rych.x * 0.12 + R(1), 2, -v.rych.z * 0.12 + R(1));
  v.toc.set(R(1), R(1), R(1)).normalize(); v.tocR = 9;
}

function skontroluj(v, predosly, smer, dlzka) {
  const p = v.poz, def = v.def, rychlost = v.rych.length();
  if (!v.zasiahol && v.strelec === 'hrac') {
    const n = zasahNepriatela(p, def.polomer);
    if (n) {
      const l = Math.hypot(v.rych.x, v.rych.z) || 1, fx = v.rych.x / l, fz = v.rych.z / l, dmg = Math.round(v.dmg * 10) / 10;
      const o = { dosah: 0.6, kuzel: -2, knock: 0.35 * def.hmotnost * (0.4 + v.sila), ...v.efekty,
        strela: { poz: p.clone(), rych: v.rych.clone() } };   // podla tohto nepriatelia.js zisti zasah slabeho miesta bossa
      (n.druh === 'bledy' ? udriBledych : n.druh === 'pirat' ? cieleNavyse.udri : udriNepriatela)(n.e.x - fx * 0.25, n.e.z - fz * 0.25, fx, fz, v.dmg, o);
      cislo(n.e.x, p.y + 0.3, n.e.z, Math.round(dmg * (o.slabe || 1) * 10) / 10, v.sila > 0.85 || !!o.slabe);
      ciastocky(p, 14, [0xffe9a0, 0xffffff, 0xff6a50], 3.5, 3.5);
      if (!v.efekty?.ticho) { bojStav.hitstop = Math.max(bojStav.hitstop, 0.04 + 0.06 * v.sila); S.kam.zatras(0.015 + 0.03 * v.sila); zvuky.zasah(); }
      trafilZivy(v, { co: 'nepriatel', meno: n.e.def.meno ?? n.e.id ?? 'Bledý', dmg });
      if (n.druh === 'pirat') odrazOdCiela(v); else zasiahnute(v, [n.e]);   // na animovanom cloveku by sip plaval
      return;
    }
    if (zasiahniZviera?.(p.x, p.y, p.z, def.polomer + 0.1, v.dmg, v.efekty)) {
      ciastocky(p, 12, [0xffe9a0, 0xffffff], 2.5, 3);
      if (!v.efekty?.ticho) { bojStav.hitstop = Math.max(bojStav.hitstop, 0.05); S.kam.zatras(0.02); zvuky.zasah(); }
      trafilZivy(v, { co: 'zviera', dmg: Math.round(v.dmg * 10) / 10 });
      const c = def.lano && najblizsieZviera(p);              // harpuna sa do zvierata zapichne a drzi ho lano (harpuna.js)
      if (c) { v.cielMora = c; zapichni(v, null); return; }
      zasiahnute(v, zoznamZvierat());
      return;
    }
    if (p.y < vyskaVody(p.x, p.z, S.cas) + 0.5) {            // more: ryba, zralok (a pri harpune sud, drevo, koristi)
      const m = trafMore(p, def.polomer + 0.1, v.dmg, S.cas, !!def.lano);
      if (m) {
        const hl = vyskaVody(p.x, p.z, S.cas);
        for (let i = 0; i < 18; i++) castice.vypust(p.x + R(0.15), hl + 0.05, p.z + R(0.15), R(1.6), 2 + Math.random() * 3, R(1.6), i % 3 ? 0xffffff : 0xbfeef4, 0.5 + Math.random() * 0.4, 12);
        zvuky.splach(0.55); zvuky.zasah();
        trafilZivy(v, { co: 'more', druh: m.druh, ryba: !!m.ryba, dmg: Math.round(v.dmg * 10) / 10 });
        if (def.lano) { v.cielMora = m; zapichni(v, null); } else odrazOdCiela(v);
        return;
      }
    }
  }
  if (v.vek > 0.04) {
    const u = zasahUzla(p, def.polomer);
    if (u?.druh === 'plody' && v.plodyZ !== u.u) {
      v.plodyZ = u.u;
      const vynos = zhodPlody(u.u, v.rych.x / (rychlost || 1), v.rych.z / (rychlost || 1));
      const stred = new V3();
      plodVoSvete(u.u, stred);
      let spolu = 0;
      if (vynos.some(([id]) => id === 'kokos')) dispatchEvent(new CustomEvent('lov', { detail: { typ: 'kokos_hod' } }));
      for (const [id, n] of vynos) for (let i = 0; i < n; i++, spolu++) {
        if (STRELNE[id]) {                                  // kokos spadne ako skutocna vec
          const c = vystrelProjektil({ typ: id, poz: t1.set(stred.x + R(0.35), stred.y - 0.25 - i * 0.12, stred.z + R(0.35)), smer: t2.set(R(1), 0.25, R(1)), sila: 0, strelec: 'strom' });
          c.rych.set(R(1.1), 0.6, R(1.1)); c.bezpecne = true;
        } else { const zvysok = pridaj(id, 1); if (!zvysok) S.oznam(`+1 ${PREDMETY[id].ikona} ${PREDMETY[id].meno}`); obnov(); }
      }
      ciastocky(stred, 16, [0x4f8a35, 0x7ab04a, 0x8a6238], 2.4, 2);
      zvuky.uder('list');
      if (spolu) { S.oznam('🥥 Plody padajú!'); trafilZivy(v, { co: 'plody', strom: u.u.typ, pocet: spolu }); v.zasiahol = false; }
      v.rych.multiplyScalar(0.35);
      return;
    }
    if (u?.druh === 'uzol') {
      const material = u.u.zdroj?.material ?? 'kamen';
      zatras(u.u, v.rych.x / (rychlost || 1), v.rych.z / (rychlost || 1));
      zvuky.uder(material === 'list' ? 'list' : material);
      ciastocky(p, 10, material === 'kamen' ? [0x9a978f, 0xd0ccc0] : [0x8a6240, 0xb08a5a], 2.2, 2);
      posledny = { co: 'strom', strom: u.u.typ, typ: v.typ, poz: p.toArray().map(n => +n.toFixed(1)) };
      if (def.hluk) { zmaz(v); return; }
      if (!v.efekty?.ticho) hluk(p.x, p.z, 16, 'hod');
      if (def.zapichne && material === 'drevo' && rychlost > 9) {
        if (skusZlomit(v)) return;
        zapichni(v, u.u);
        return;
      }
      const bod = v.rych.x * u.nx + v.rych.z * u.nz;
      if (bod < 0) { v.rych.x -= 2 * bod * u.nx; v.rych.z -= 2 * bod * u.nz; v.rych.multiplyScalar(def.odraz + 0.05); }
      p.x = u.os.x + u.nx * (u.os.r + 0.02); p.z = u.os.z + u.nz * (u.os.r + 0.02);
      if (material === 'kamen' && rychlost > 10 && !v.zlomSkusene) { v.zlomSkusene = true; skusZlomit(v, def.zapichne ? 2 : 1); }
      return;
    }
    const s = zasahSteny(predosly, smer, dlzka);
    if (s) {
      p.copy(predosly).addScaledVector(smer, Math.max(0, s.d - 0.05));
      zvuky.uder('drevo');
      ciastocky(p, 10, [0x8a6240, 0x9a978f], 2, 2);
      posledny = { co: 'stavba', typ: v.typ, poz: p.toArray().map(n => +n.toFixed(1)) };
      v.rych.multiplyScalar(-0.18);
      return;
    }
  }
  const voda = vyskaVody(p.x, p.z, S.cas), zem = vyskaTerenu(p.x, p.z);
  if (!v.voVode && p.y < voda && zem < voda - 0.2) {
    v.voVode = true;
    v.rych.multiplyScalar(def.tvar === 'tyc' ? 0.4 : 0.28);
    zvuky.splach(Math.min(0.7, rychlost / 30));
    for (let i = 0; i < 22; i++) castice.vypust(p.x + R(0.15), voda + 0.05, p.z + R(0.15), R(1.4), 1.5 + Math.random() * rychlost * 0.12, R(1.4), i % 3 ? 0xffffff : 0xbfeef4, 0.5 + Math.random() * 0.35, 12);
    posledny = { co: 'voda', typ: v.typ, poz: p.toArray().map(n => +n.toFixed(1)) };
  }
  const dno = zem + (def.tvar === 'tyc' ? 0.02 : def.polomer * 0.8);
  if (p.y > dno) { v.naZemi = false; return; }
  p.y = dno;
  const n = normalaTerenu(p.x, p.z, t3), vn = v.rych.dot(n);
  if (!v.naZemi && vn < -2.5) {                             // poriadny dopad (nie kotulanie)
    if (!v.voVode) dopadNaZem(p, rychlost);
    if (!v.efekty?.ticho) hluk(p.x, p.z, 12, 'hod');
    if (def.hluk) { zmaz(v); return; }                       // gulka sa po dopade nekotula
    if (!v.zasiahol && !v.dopadol) posledny = { co: 'teren', typ: v.typ, poz: p.toArray().map(x => +x.toFixed(1)) };
    const prvy = !v.dopadol;
    v.dopadol = true;
    if (def.tvar !== 'tyc') v.rych.multiplyScalar(prvy ? 0.55 : 0.8);     // dopad zoberie cast rychlosti
    if (def.zapichne && !v.voVode && !v.zasiahol && prvy && vn < -def.zapichUhol) {
      if (skusZlomit(v)) return;
      zapichni(v);
      return;
    }
    if (prvy && !v.zlomSkusene && !v.voVode && rychlost > 9) { v.zlomSkusene = true; if (skusZlomit(v)) return; }
  }
  if (def.tvar === 'tyc') return poloz(v);
  if (vn < 0) v.rych.addScaledVector(n, -vn * (vn < -2 ? 1 + def.odraz : 1));      // odraz alebo kotulanie po povrchu
  v.naZemi = true;
}

function leti(v, dt) {
  v.vek += dt;
  const krokov = Math.min(14, Math.max(1, Math.ceil(v.rych.length() * dt / 0.18))), h = dt / krokov;
  const predosly = new V3(), smer = new V3();
  for (let i = 0; i < krokov && v.stav === 'leti'; i++) {
    predosly.copy(v.poz);
    krokLetu(v.poz, v.rych, v.def, h, v.voVode);
    const dlzka = smer.subVectors(v.poz, predosly).length();
    if (dlzka > 1e-5) smer.divideScalar(dlzka);
    skontroluj(v, predosly, smer, dlzka);
    if (v.stav === 'leti' && v.naZemi) {                    // trenie pri kotulani, po zastaveni lezi
      v.rych.multiplyScalar(Math.exp(-h * 3.5));
      if (v.rych.length() < 0.7 || v.vek > MAX_VEK) poloz(v);
    }
  }
  if (v.stav === 'prec') return;
  if (v.stav === 'leti' && (v.vek > MAX_VEK || v.poz.y < -60)) poloz(v);
  if (v.stav === 'leti') {
    if (v.def.tvar === 'tyc') {
      if (!v.zasiahol && v.rych.lengthSq() > 1) v.g.quaternion.slerp(qt.setFromUnitVectors(HROT, t1.copy(v.rych).normalize()), 1 - Math.exp(-dt * 30));
      else v.g.rotateOnWorldAxis(v.toc, dt * 4);
    } else v.g.rotateOnWorldAxis(v.toc, dt * (v.naZemi ? v.rych.length() * 4 : v.tocR));
  }
  if (v.stav !== 'telo') v.g.position.copy(v.poz);          // zapichnuty v cieli ma polohu vzhladom na jeho kus modelu
}

// ---------- mierenie a hod ----------
export const hadzatelne = (d = vybranyPredmet()) => (d?.hod && STRELNE[d.hod] ? STRELNE[d.hod] : null);
export const mieriSa = () => !!mier;
const strelnaVRuke = () => { const d = vybranyPredmet(); return d?.strelna ? d : null; };
const maStrelivo = Z => Z.municia.filter(id => pocet(id) > 0);               // v poradi od najlepsieho
const vybraneStrelivo = Z => { const m = maStrelivo(Z); return m.includes(zvolene[Z.druh]) ? zvolene[Z.druh] : m[0] ?? null; };
const SIP_MODEL = { sip_kamenny: 'kamenny', sip_obsidianovy: 'obsidian', sip_ohnivy: 'ohnivy', kamen: 'kamen', sipka: 'obycajna', sipka_jed: 'jedova', sipka_spanok: 'uspavacia' };
const CHYBA_STRELIVA = { pistol: 'Nemáš guľky', musketa: 'Nemáš guľky', luk: 'Nemáš šípy – vyrob si ich z palice, kameňa a pierka', fukacka: 'Nemáš šípky – vyrob si ich z bambusu a pierka', prak: 'Nemáš kamene' };
const ZVUK_ZBRANE = { luk: 'tetiva', fukacka: 'fukacka', prak: 'guma' };
const rozptyl = (Z, nab, tras) => THREE.MathUtils.lerp(Z.rozptyl[0], Z.rozptyl[1], nab) + tras * 0.012;

// ---------- pistol a musketa: nabijanie (3 s / 5,5 s), kresadlova zamka s oneskorenim, zlyhanie vo vlhku ----------
// Nabijanie ma casovy plan v modely_strelnych.js (NAB): ruka k rozku, prach, gulka, nabijak, kohutik. Pocas neho sa nemieri
// (mierenie sa prerusi a po nabiti, ak drzis pravé tlacidlo, sa obnovi). Po stlaceni spustu kohutik padne, na panvicke
// zasyci a zablyskne a az potom (ZAMOK s) buchne vystrel; smer sa berie az v okamihu vystrelu.
const PR = {};                                              // druh zbrane -> { nabite, bezi, t, zv, spust }
const ZAMOK = { pistol: 0.12, musketa: 0.18 };              // oneskorenie vystrelu po stlaceni spustu (s)
let mierPo = false;                                         // pravé tlacidlo je stale drzane, mierenie sa po nabiti vrati
const stavZbrane = Z => (PR[Z.druh] ??= { druh: Z.druh, nabite: false, bezi: false, t: 0, zv: 0, spust: null });

function zacniNabijat(Z, st) {
  if (pocet(Z.municia[0]) <= 0) { S.oznam(CHYBA_STRELIVA[Z.druh]); return false; }
  if (pocet(Z.prach) <= 0) { S.oznam('Nemáš pušný prach'); return false; }
  odober(Z.municia[0], 1); odober(Z.prach, 1); obnov();     // spotreba hned, pri nabijani
  Object.assign(st, { bezi: true, t: 0, zv: 0 });
  return true;
}
// sanca na zlyhanie: dazd a burka (podla sily) + brod / voda
function sancaZlyhania() {
  const dz = S.dazd?.() ?? 0, h = S.hrac.poz;
  const brod = !sedi && vyskaVody(h.x, h.z, S.cas) > h.y + 0.6;
  return Math.min(0.92, (dz > 0.25 ? 0.18 + dz * 0.5 : 0) + (brod ? 0.7 : 0));
}
const rozptylG = Z => { const r = S.hrac.rych, v = r ? Math.min(1, Math.hypot(r.x, r.z) / 4.5) : 0; return THREE.MathUtils.lerp(Z.rozptyl[0], Z.rozptyl[1], v); };

let bezQ = false;
function vstupPraskom(dt, z) {
  const Z = z.strelna, h = S.hrac, st = stavZbrane(Z), drzi = klavesy.has('Mys2');
  if (mier && mier.zbran !== z) mier = null;
  if (!drzi) { mier = null; mierPo = false; }
  else if (st.bezi) mierPo = true;
  else if (!mier && (stlacene('Mys2') || mierPo)) { mier = { zbran: z, nab: 0, drzi: 0, tras: 0, ox: 0, oy: 0, smer: new V3(0, 0, -1) }; mierPo = false; }
  const rko = stlacene('KeyR');                             // nenabita zbran si R berie (inak ho dostane sklad lode, main.js)
  if (!st.nabite && !st.bezi && !oddych && ((mier && stlacene('Mys0')) || rko)) {
    if (zacniNabijat(Z, st)) { spotrebuj('KeyR'); if (mier) mierPo = true; mier = null; }          // pocas nabijania sa nemieri
  } else if (rko && !st.nabite) spotrebuj('KeyR');          // uz sa nabija
  if (st.bezi) {                                            // zvuky podla casoveho planu animacie
    st.t += dt;
    const k = Math.min(1, st.t / Z.nabijanie);
    while (st.zv < NAB_ZVUKY.length && k >= NAB_ZVUKY[st.zv][0]) zvuky.nabijaj(NAB_ZVUKY[st.zv++][1]);
    if (st.t >= Z.nabijanie) { st.bezi = false; st.nabite = true; zvuky.nabijaj(4); }
  }
  h.nabijaSa = st.bezi;                                     // hrac.js: pomalsia chodza pocas nabijania
  if (!mier) return;
  mier.def = STRELNE[Z.projektil.gulka];
  mier.nab = st.nabite ? 1 : 0;
  if (st.nabite && !st.spust && !oddych && stlacene('Mys0')) stlacSpust(Z, st);
}

// spust: kohutik padne, na panvicke zasyci -> o chvilu vystrel (alebo "flash in the pan" pri zvlhnutom prachu)
function stlacSpust(Z, st) {
  const zlyha = Math.random() < sancaZlyhania(), dlzka = ZAMOK[Z.druh] ?? 0.15;
  st.spust = { t: 0, dlzka, zlyha, iskra: false };
  oddych = Z.oddych + dlzka;
  (zlyha ? zvuky.cvak : zvuky.zamok)();
}
// kazdy snimok (aj ked zbran uz nie je v ruke): odpocitava oneskorenie, iskra na panvicke, vystrel
function spustTik(dt, z) {
  for (const st of Object.values(PR)) {
    const sp = st.spust;
    if (!sp) continue;
    if (z?.strelna.druh !== st.druh) { st.spust = null; continue; }   // zbran odlozena: vystrel sa zrusi (ostava nabita)
    sp.t += dt;
    const Z = z.strelna, h = S.hrac;
    if (!sp.iskra && sp.t >= sp.dlzka * 0.4) { sp.iskra = true; iskraNaPanvicke(h, sp.zlyha); }
    if (sp.t >= sp.dlzka) { st.spust = null; sp.zlyha ? zlyhanie(Z, st, h) : vystrelPraskom(Z, st, h); }
  }
}
function iskraNaPanvicke(h, zlyha) {
  const r = h.ruka;
  if (!r?.userData.panvicka) return;
  r.updateWorldMatrix(true, true);
  r.userData.panvicka(t1);
  for (let i = 0; i < 9; i++) plamene.vypust(t1.x, t1.y, t1.z, R(1.6), 0.6 + Math.random() * 1.8, R(1.6), PLAMEN[i % 4], 0.05 + Math.random() * 0.07, 0);
  for (let i = 0; i < (zlyha ? 9 : 5); i++) dym.vypust(t1.x, t1.y + 0.02, t1.z, R(0.25), 0.25 + Math.random() * 0.35, R(0.25), 0xe4e0d8, (zlyha ? 0.9 : 0.5) + Math.random() * 0.5, -0.1);
  zblT = Math.max(zblT, zlyha ? 0.28 : 0.45); zablesk.position.copy(t1);
}
function zlyhanie(Z, st, h) {                               // zvlhnuty prach: obláčik, gulka sa vrati, prach je fuc
  st.nabite = false;
  const ustie = h.ruka?.userData.hrotSipu;
  if (ustie) { h.ruka.updateWorldMatrix(true, true); ustie(t1); dym.vypust(t1.x, t1.y, t1.z, R(0.3), 0.4, R(0.3), 0xcfcbc2, 1.1, -0.1); }
  pridaj(Z.municia[0], 1); obnov();
  S.oznam('💧 Prach zvlhol – cvak! Zbraň treba nabiť znova');
}
function vystrelPraskom(Z, st, h) {
  st.nabite = false;
  cakajuci = { cas: 0, typ: Z.projektil.gulka, sila: 1, slot: null, zbran: Z, chyba: rozptylG(Z), ox: mier?.ox ?? 0, oy: mier?.oy ?? 0 };
  h.vystrelZbranou();
  (Z.druh === 'musketa' ? zvuky.vystrelMusketa : zvuky.vystrelPistol)();
  kopanie += Z.ras; kopSpat += Z.ras * 0.45;                 // spatny ras: kamera vyskoci a pomaly sa vrati
  S.kam.zatras(Z.ras * 0.5);
}

// zablesk, plamen a dym z ustia hlavne (volane v okamihu, ked gulka opusti zbran)
function efektVystrelu(Z, ustie, smer) {
  const mus = Z.druh === 'musketa';
  zblT = 1;
  zablesk.position.copy(ustie);
  for (let i = 0; i < (mus ? 18 : 12); i++) plamene.vypust(ustie.x, ustie.y, ustie.z, smer.x * (5 + Math.random() * 9) + R(1.6), smer.y * (5 + Math.random() * 9) + R(1.6), smer.z * (5 + Math.random() * 9) + R(1.6), PLAMEN[i % 4], 0.07 + Math.random() * 0.1, 0);
  for (let i = 0; i < (mus ? 34 : 22); i++) dym.vypust(ustie.x + smer.x * 0.15, ustie.y, ustie.z + smer.z * 0.15, smer.x * (0.6 + Math.random() * (mus ? 3.2 : 2.2)) + R(0.5), smer.y * 1.5 + 0.25 + Math.random() * 0.5, smer.z * (0.6 + Math.random() * (mus ? 3.2 : 2.2)) + R(0.5), i % 3 ? 0xd9d5cc : 0xa9a59d, 1.3 + Math.random() * 1.5, -0.12);
  dymT = mus ? 2.2 : 1.3;
}

// pirat zomrel / vzdal sa a pusti zbran (udalost `piratZbran` { x, y, z, zbran })
const ALIAS = { pistol: 'pistol', pistole: 'pistol', pistola: 'pistol', musketa: 'musketa', musket: 'musketa', muskety: 'musketa' };
function dropZbrane(d) {
  const id = ALIAS[String(d?.zbran ?? '').toLowerCase()];
  if (!id || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return;
  const cas = S?.cas ?? 0, o = () => R(0.5);
  polozPredmet(id, 1, d.x, d.z, cas);
  polozPredmet('gulka', 2 + Math.floor(Math.random() * 3), d.x + o(), d.z + o(), cas);
  polozPredmet('pusny_prach', 2 + Math.floor(Math.random() * 3), d.x + o(), d.z + o(), cas);
}

// text do spodnej napovedy (prazdny = v ruke nie je nic na hadzanie ani strielanie)
let hadzTyp = null, hadzKrat = 0;   // napoveda o hadzani sa ukaze len chvilu po vzati do ruky (inak by visela stale)
export function napovedaStrelby() {
  const z = strelnaVRuke();
  if (z?.strelna.prask) {
    const st = PR[z.strelna.druh];
    if (st?.nabite) return mier ? '<kbd>ľavé</kbd> vystreliť' : '<kbd>pravé tlačidlo</kbd> mieriť · zbraň je nabitá';
    return st?.bezi ? 'Nabíjaš… (pomalšia chôdza)' : '<kbd>R</kbd> alebo <kbd>ľavé pri mierení</kbd> nabiť (guľka + prach)';
  }
  if (z) return mier ? `<kbd>drž ľavé</kbd> natiahnuť · <kbd>pusť</kbd> vystreliť${maStrelivo(z.strelna).length > 1 ? ' · <kbd>Q</kbd>/<kbd>koliesko</kbd> iný šíp' : ''}` : '<kbd>pravé tlačidlo</kbd> mieriť';
  const h = hadzatelne();
  if (!h) hadzTyp = null;
  else if (mier) return '<kbd>drž ľavé</kbd> nabiť · <kbd>pusť</kbd> hodiť';
  else {
    if (hadzTyp !== (h.id ?? h)) { hadzTyp = h.id ?? h; hadzKrat = 0; }
    if (hadzKrat++ < 360) return '<kbd>pravé tlačidlo</kbd> mieriť a hádzať';   // ~6 s
  }
  return '';
}

function prepniStrelivo(Z, smer) {
  const m = maStrelivo(Z);
  if (m.length < 2) return;
  const i = m.indexOf(vybraneStrelivo(Z));
  zvolene[Z.druh] = m[(i + smer + m.length) % m.length];
  zvuky.drzanie(0.5);
}

// prak a luk: pravym mieris, lavym natahujes
function vstupZbrane(dt, z) {
  if (z.strelna.prask) return vstupPraskom(dt, z);
  const Z = z.strelna, h = S.hrac;
  if (mier && mier.zbran !== z) mier = null;
  if (!klavesy.has('Mys2')) mier = null;
  else if (!mier && stlacene('Mys2')) mier = { zbran: z, nab: -1, drzi: 0, tras: 0, ox: 0, oy: 0, smer: new V3(0, 0, -1) };
  if (!bezQ && stlacene('KeyQ')) prepniStrelivo(Z, 1);
  if (mier && mys.koliesko) { prepniStrelivo(Z, Math.sign(mys.koliesko)); mys.koliesko = 0; }    // pri miereni koliesko nezoomuje
  const typ = vybraneStrelivo(Z);
  if (!mier) return;
  mier.def = STRELNE[Z.projektil[typ ?? Z.municia.at(-1)]];
  if (mier.nab < 0) {
    if (stlacene('Mys0') && !oddych) {
      if (!typ) S.oznam(CHYBA_STRELIVA[Z.druh]);
      else { mier.nab = 0; mier.drzi = 0; (Z.druh === 'fukacka' ? zvuky.nadych : zvuky.tetivaNatah)(); }
    }
  } else if (!typ) mier.nab = -1;
  else if (klavesy.has('Mys0')) {
    const pred = mier.nab;
    mier.nab = Math.min(1, mier.nab + dt / Z.nabijanie);
    if (mier.nab >= 1) mier.drzi += dt;
    if (pred < 1 && mier.nab >= 1) zvuky.plnaSila();
  } else {                                                  // pustenie = vystrel
    if (mier.nab >= Z.minNab) {
      cakajuci = { cas: 0, typ: Z.projektil[typ], sila: mier.nab, slot: { typ, pocet: 1 }, zbran: Z, chyba: rozptyl(Z, mier.nab, mier.tras), ox: mier.ox, oy: mier.oy };
      oddych = Z.oddych;
      h.vystrelZbranou();
      zvuky[ZVUK_ZBRANE[Z.druh]](mier.nab);
      S.kam.zatras(0.006 + 0.008 * mier.nab);
      odober(typ, 1);
      obnov();
    }
    mier.nab = -1; mier.drzi = 0; mier.tras = 0;
  }
}

function ukazPanel(z) {
  let html = '';
  if (z?.strelna.prask) {
    const Z = z.strelna, st = stavZbrane(Z), g = Z.municia[0], pr = Z.prach, k = st.nabite ? 1 : st.bezi ? st.t / Z.nabijanie : 0;
    html = `<span title="${PREDMETY[g].meno}"><i>${PREDMETY[g].ikona}</i><b>${pocet(g)}</b></span><span title="${PREDMETY[pr].meno}"><i>${PREDMETY[pr].ikona}</i><b>${pocet(pr)}</b></span>`
      + `<small class="${st.nabite ? 'hotova' : ''}">${st.nabite ? 'Nabitá' : st.bezi ? 'Nabíjam…' : 'Nenabitá'}<u><s style="width:${Math.round(k * 100)}%"></s></u></small>`;
  } else if (z) {
    const Z = z.strelna, typ = vybraneStrelivo(Z), mam = maStrelivo(Z);
    html = mam.length
      ? mam.map(id => `<span class="${id === typ ? 'vybrane' : ''}" title="${PREDMETY[id].meno}"><i>${PREDMETY[id].ikona}</i><b>${pocet(id)}</b></span>`).join('')
        + `<small>${PREDMETY[typ].meno}${mam.length > 1 ? ' · <kbd>Q</kbd>' : ''}</small>`
      : `<small class="prazdne">${Z.druh === 'prak' ? 'Nemáš kamene' : 'Nemáš šípky'}</small>`;
  }
  if (html === panelText) return;
  panelText = html;
  panel.innerHTML = html;
  panel.style.display = html ? 'flex' : 'none';
}

// zaciatok ruky, odkial vec vyleti
function bodRuky(smerYaw, out) {
  const h = S.hrac.poz, fx = -Math.sin(smerYaw), fz = -Math.cos(smerYaw);
  return out.set(h.x - fz * 0.34 + fx * 0.35, h.y + (sedi ? 1.25 : S.hrac.plizi ? 1.38 : 1.72), h.z + fx * 0.34 + fz * 0.35);   // v kanoe sedis nizsie
}
// smer hodu: najdi, na co ukazuje stred obrazovky, a mier z ruky tam (+ maly nadhod, nech je obluk prirodzeny)
function smerMierenia(out, ruka, strelivo = null, sila = 1) {
  const C = S.kamera.position, F = S.kamera.getWorldDirection(new V3()), p = new V3();
  const od = C.distanceTo(S.hrac.poz) + 0.6, max = strelivo ? (strelivo.dosah ?? 60) : 34, krok = strelivo ? ((strelivo.dosah ?? 60) > 60 ? 0.5 : 0.25) : 0.35;
  let ciel = max;
  for (let d = od; d < max; d += krok) {
    p.copy(C).addScaledVector(F, d);
    if (p.y < Math.max(vyskaTerenu(p.x, p.z), vyskaVody(p.x, p.z, S.cas)) || zasahNepriatela(p, 0.05) || cielZviera(p, 0.02) || zasahUzla(p, 0.05)) { ciel = d; break; }
  }
  p.copy(C).addScaledVector(F, Math.max(ciel, od + 2));
  // strelna zbran: uhol, pri ktorom sip pri tejto sile naozaj trafi bod pod zameriavacom (aj s gravitaciou a odporom)
  if (strelivo) return zamierNa(out, ruka, p, strelivo, THREE.MathUtils.lerp(strelivo.rychlost[0], strelivo.rychlost[1], sila));
  out.subVectors(p, ruka).normalize();
  out.y += 0.07;                                            // hod ma prirodzeny nadhod
  return out.normalize();
}
// najde uhol vystrelu z bodu `od` do bodu `ciel` rychlostou v: par krokov "vystrel naskusku a oprav uhol"
const _zp = new V3(), _zr = new V3();
function zamierNa(out, od, ciel, def, v) {
  const dx = ciel.x - od.x, dz = ciel.z - od.z, hor = Math.hypot(dx, dz) || 0.001, sx = dx / hor, sz = dz / hor;
  let uhol = Math.atan2(ciel.y - od.y, hor);
  for (let it = 0; it < 6; it++) {
    _zp.copy(od); _zr.set(sx * Math.cos(uhol), Math.sin(uhol), sz * Math.cos(uhol)).multiplyScalar(v);
    let y = null, d0 = 0;
    for (let k = 0; k < 720; k++) {
      const py = _zp.y;
      krokLetu(_zp, _zr, def, 1 / 120, false);
      const d = (_zp.x - od.x) * sx + (_zp.z - od.z) * sz;
      if (d >= hor) { y = py + (_zp.y - py) * (hor - d0) / ((d - d0) || 1e-6); break; }
      if (d <= d0 && k > 2) break;                           // uz nejde dopredu (nedoletí)
      d0 = d;
    }
    if (y === null) { uhol = Math.min(uhol + 0.1, 0.78); continue; }
    const chyba = Math.atan2(ciel.y - od.y, hor) - Math.atan2(y - od.y, hor);
    uhol = THREE.MathUtils.clamp(uhol + chyba, -1.5, 0.78);
    if (Math.abs(ciel.y - y) < 0.02) break;
  }
  return out.set(sx * Math.cos(uhol), Math.sin(uhol), sz * Math.cos(uhol));
}
// odkial vyleti sip / kamen: z tetivy luku alebo gumy praku, inak z ruky
function zaciatokStrely(out) {
  bodRuky(S.kam.yaw, out);
  const r = S.hrac.ruka;
  if (r?.userData.tah) {
    r.updateWorldMatrix(true, true);
    const b = r.userData.hrotSipu ? r.userData.hrotSipu(new V3()) : r.localToWorld(new V3(0, 0.205, -0.05));
    if (b.distanceTo(S.hrac.poz) < 3) out.copy(b);
  }
  return out;
}
function zatrasSmer(smer, ox, oy) {                          // ox = do strany (rad), oy = hore (rad)
  const prava = t2.crossVectors(smer, HORE).normalize();
  return smer.applyAxisAngle(prava, oy).applyAxisAngle(HORE, ox);
}

// volat PRED pohybom hraca; povolene = hrac je na nohach, nic nestavia, nekuje, nema otvorene okno
// sediDoLode = hrac je v kanoe (ruka je nizsie)
export function vstupStrely(dt, povolene, sediDoLode = false, qObsadene = false) {
  sedi = sediDoLode; bezQ = qObsadene;
  const h = S.hrac, plava = h.plava && !sediDoLode, def = povolene && !plava ? hadzatelne() : null, z = povolene && !plava ? strelnaVRuke() : null;   // v kanoe sa plavanie z predosleho stavu nepocita
  oddych = Math.max(0, oddych - dt);
  h.nabijaSa = false;
  ukazPanel(z);
  spustTik(dt, z);
  h.prach = null;
  if (z) { vstupZbrane(dt, z); h.mierenie = stavPostavy(); if (z.strelna.prask) h.prach = stavPrachu(z.strelna); return; }
  if (mier?.zbran) mier = null;
  if (!def || !klavesy.has('Mys2')) mier = null;
  else if (!mier && stlacene('Mys2')) mier = { nab: -1, def, smer: new V3(0, 0, -1) };
  if (mier) {
    mier.def = def;
    if (mier.nab < 0) { if (stlacene('Mys0') && !oddych) { mier.nab = 0; zvuky.napriahHod(); } }
    else if (klavesy.has('Mys0')) {
      const pred = mier.nab;
      mier.nab = Math.min(1, mier.nab + dt / def.nabijanie);
      if (pred < 1 && mier.nab >= 1) zvuky.plnaSila();
    } else {                                                // pustenie = hod
      const i = vybranyIndex(), s = sloty[i], slot = { ...s, pocet: 1 };
      cakajuci = { cas: 0.1, typ: def.id, sila: mier.nab, slot };
      if (--s.pocet <= 0) sloty[i] = null;
      mier.nab = -1; oddych = Math.max(0.55, def.nabijanie * 0.6);
      h.hodit();
      zvuky.hod(cakajuci.sila);
      obnov();
      if (!hadzatelne()) mier = null;
    }
  }
  h.mierenie = stavPostavy();
}
// stav prachovej zbrane pre postavu (hrac.js, aj ked sa nemieri): nabijanie k 0..1, nabite, pad kohutika 0..1 pocas spustu
function stavPrachu(Z) {
  const st = stavZbrane(Z);
  return { druh: Z.druh, bezi: st.bezi, k: st.bezi ? Math.min(1, st.t / Z.nabijanie) : 0, nabite: st.nabite, pad: st.spust ? Math.min(1, st.spust.t / st.spust.dlzka) : null };
}
// zuzenie zorneho uhla pri miereni (kamera.js, stupne): mušketa viac, pistol len jemne
export const zoomMierenia = () => (mier?.zbran?.strelna.prask ? (mier.zbran.strelna.druh === 'musketa' ? 10 : 4) : 0);
// co ma robit postava (hrac.js): nab, smer; pri zbrani aj zalozene strelivo a trasenie ruky
function stavPostavy() {
  if (!mier) return null;
  const m = { nab: Math.max(0, mier.nab), tyc: !mier.zbran && mier.def.tvar === 'tyc', smer: mier.smer };
  if (mier.zbran) {
    const typ = vybraneStrelivo(mier.zbran.strelna);
    Object.assign(m, { zbran: mier.zbran.strelna.druh, sip: typ && oddych < 0.28 ? SIP_MODEL[typ] : null, tras: mier.tras });
    if (mier.zbran.strelna.prask) m.sip = stavZbrane(mier.zbran.strelna).nabite ? 'nabite' : null;
  }
  return m;
}

function ukazDrahu() {
  const def = mier.def, nab = Math.max(0, mier.nab), Z = mier.zbran?.strelna;
  // luk, prak, fukacka: draha az pri natahovani, z tetivy a presne takou silou, akou by sip prave vyletel
  const ukaz = Z ? mier.nab >= 0 : def.draha;
  bodky.visible = kruh.visible = ukaz;
  if (!ukaz) return;
  const poz = Z ? zaciatokStrely(new V3()) : bodRuky(S.kam.yaw, new V3());
  const rych = mier.smer.clone().multiplyScalar(THREE.MathUtils.lerp(def.rychlost[0], def.rychlost[1], Z ? Math.max(nab, Z.minNab) : mier.nab < 0 ? 0.5 : nab));
  const h = 1 / 90, odstup = Z ? 1.1 : 0.55, predosly = new V3(), usek = new V3();
  let i = 0, presla = 0, koniec = false;
  const beh = (S.cas * 1.6) % 1;                            // bodky "tecu" smerom k cielu
  let dalsia = odstup * (0.6 + beh);
  for (let k = 0; k < 360 && !koniec; k++) {
    predosly.copy(poz);
    krokLetu(poz, rych, def, h, false);
    presla += predosly.distanceTo(poz);
    const dlzka = usek.subVectors(poz, predosly).length();
    const zem = vyskaTerenu(poz.x, poz.z), voda = vyskaVody(poz.x, poz.z, S.cas);
    koniec = poz.y < Math.max(zem, voda) || (k > 3 && (!!zasahUzla(poz, def.polomer) || !!zasahNepriatela(poz, def.polomer))) || (k % 4 === 3 && !!zasahSteny(predosly, usek.divideScalar(dlzka || 1), dlzka));
    if (presla > dalsia && i < BODOV) {
      const m = Math.max(0.35, 1 - i / BODOV * 0.8) * (Z ? 0.6 : 1);
      bodky.setMatrixAt(i++, mt.makeScale(m, m, m).setPosition(poz));
      dalsia += odstup;
    }
  }
  bodky.count = i;
  bodky.instanceMatrix.needsUpdate = true;
  bodky.material.opacity = mier.nab < 0 ? 0.45 : 0.9;
  bodky.material.color.set(nab >= 1 ? 0xffd24a : 0xfff6d8);
  kruh.material.color.copy(bodky.material.color);
  const nz = vyskaTerenu(poz.x, poz.z), naZemi = poz.y < nz + 0.3;
  if (naZemi) { normalaTerenu(poz.x, poz.z, t1); kruh.position.set(poz.x, nz + 0.06, poz.z); kruh.quaternion.setFromUnitVectors(t2.set(0, 0, 1), t1); }
  else { kruh.position.copy(poz); kruh.quaternion.copy(S.kamera.quaternion); }
  kruh.visible = koniec;
}

// volat kazdy snimok po kamere
export function aktualizujStrely(dt, cas) {
  S.cas = cas;
  const h = S.hrac;
  if (cakajuci && (cakajuci.cas -= dt) <= 0) {              // vec opusti ruku az v strede svihu
    const Z = cakajuci.zbran, ruka = Z ? zaciatokStrely(new V3()) : bodRuky(S.kam.yaw, new V3());   // zbran: vyleti priamo z luku / praku
    const smer = smerMierenia(new V3(), ruka, Z ? STRELNE[cakajuci.typ] : null, cakajuci.sila);
    if (Z) {                                                 // trasenie ruky + nepresnost slabo natiahnutej zbrane
      const a = Math.random() * Math.PI * 2, o = Math.sqrt(Math.random()) * cakajuci.chyba;
      zatrasSmer(smer, cakajuci.ox + Math.cos(a) * o, cakajuci.oy + Math.sin(a) * o);
    }
    const pv = vystrelProjektil({ typ: cakajuci.typ, poz: ruka, smer, sila: cakajuci.sila, slot: cakajuci.slot });
    if (Z?.prask) efektVystrelu(Z, ruka, smer);
    S.priVystrele?.(cakajuci.sila, smer, pv);                // main.js: kolisanie lode, lano harpuny
    cakajuci = null;
  }
  kriz.style.display = mier ? 'block' : 'none';
  kriz.classList.toggle('zbran', !!mier?.zbran);
  if (mier) {
    const nab = Math.max(0, mier.nab);
    if (mier.zbran) smerMierenia(mier.smer, zaciatokStrely(new V3()), mier.def, mier.zbran.strelna.prask ? 1 : Math.max(nab, mier.zbran.strelna.minNab));
    else smerMierenia(mier.smer, bodRuky(S.kam.yaw, new V3()));
    if (mier.zbran) {                                        // po dlhom drzani sa ruka rozochveje, zameriavac ukazuje kam
      const Z = mier.zbran.strelna;
      mier.tras = THREE.MathUtils.clamp((mier.drzi - Z.unava) / 2.5, 0, 1);
      const A = Z.trasenie * mier.tras;
      mier.ox = (Math.sin(cas * 5.3) + Math.sin(cas * 13.1) * 0.3) * A;
      mier.oy = (Math.sin(cas * 7.4 + 1) + Math.sin(cas * 17.3) * 0.25) * A * 0.8;
      zatrasSmer(mier.smer, mier.ox, mier.oy);
      const px = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(S.kamera.fov / 2));
      kriz.style.transform = `translate(${(-mier.ox * px).toFixed(1)}px, ${(-mier.oy * px).toFixed(1)}px)`;
      kriz.style.setProperty('--r', (rozptyl(Z, nab, mier.tras) * px + 5).toFixed(1) + 'px');
    } else kriz.style.transform = '';
    kriz.style.setProperty('--nab', nab.toFixed(3));
    kriz.classList.toggle('nabija', mier.nab >= 0);
    kriz.classList.toggle('plne', nab >= 1);
    if (mier.zbran?.strelna.prask) bodky.visible = kruh.visible = false; else ukazDrahu();
  } else bodky.visible = kruh.visible = false;

  for (let i = veci.length - 1; i >= 0; i--) {
    const v = veci[i];
    if (!v) continue;
    if (v.stav === 'leti') leti(v, dt);
    else if (v.stav === 'telo') continue;                   // zapichnuty v zivom cieli: hybe sa s nim (zapichnute.js)
    else {
      v.g.visible = Math.abs(v.poz.x - h.poz.x) < 150 && Math.abs(v.poz.z - h.poz.z) < 150;
      if (v.chveje > 0) {                                    // zapichnuty ostep sa chvilu chveje
        v.chveje -= dt;
        v.g.quaternion.copy(v.qZaklad).multiply(qt.setFromAxisAngle(HORE, Math.sin(v.chveje * 70) * 0.09 * Math.max(0, v.chveje)));
      }
      // strom, v ktorom vec trci, spadol -> spadne aj ona; privysoko zapichnuta po chvili vypadne
      if (v.stav === 'pichnute' && v.uzol) {
        v.vek += dt;
        if (v.uzol.zniceny || (v.vek > 3 && v.poz.y - v.uzol.y > 3)) {
          const o = t1.copy(HROT).applyQuaternion(v.g.quaternion);
          v.stav = 'leti'; v.vek = 0.05; v.zasiahol = true; v.zlomSkusene = true; v.uzol = null; v.naZemi = false;
          v.poz.addScaledVector(o, -0.45);
          v.rych.set(-o.x * 1.5, 0.5, -o.z * 1.5);
          v.toc.set(o.z, 0, -o.x).normalize();
        }
      }
    }
  }
  aktualizujZapichnute(dt);
  prachoveEfekty(dt);
  horenie(dt, cas);
  castice.aktualizuj(dt);
  plamene.aktualizuj(dt);
  dym.aktualizuj(dt);
}

// zablesk dozneva, dym sa este chvilu vali z hlavne, kamera po vystrele vyskoci a vrati sa
function prachoveEfekty(dt) {
  zblT = Math.max(0, zblT - dt * 12);
  zablesk.intensity = zblT * zblT * 45;
  const r = S.hrac.ruka;
  if (dymT > 0 && r?.userData.hrotSipu) {
    dymT -= dt;
    if (Math.random() < dt * 28) {
      r.updateWorldMatrix(true, true);
      r.userData.hrotSipu(t1);
      dym.vypust(t1.x, t1.y, t1.z, R(0.25), 0.35 + Math.random() * 0.3, R(0.25), 0xd9d5cc, 1.4 + Math.random(), -0.1);
    }
  }
  if (kopanie > 0.0004) { const d = kopanie * (1 - Math.exp(-dt * 24)); S.kam.pitch += d; S.kam.yaw += R(0.12) * d; kopanie -= d; }
  else if (kopSpat > 0.0004) { const d = kopSpat * (1 - Math.exp(-dt * 4.5)); S.kam.pitch -= d; kopSpat -= d; }
}

// ---------- ohnive sipy: plamene, svetlo, zhasnutie vo vode ----------
const poz2 = new V3(), svetloPoz = new V3(), PLAMEN = [0xffd060, 0xff8a20, 0xff5a10, 0xffa830, 0x4a4440];
function plamienok(p, n) {
  for (let i = 0; i < n; i++) plamene.vypust(p.x + R(0.03), p.y + R(0.02), p.z + R(0.03), R(0.18), 0.25 + Math.random() * 0.55, R(0.18), PLAMEN[Math.floor(Math.random() * PLAMEN.length)], 0.18 + Math.random() * 0.28, -1.5);
}
function horenie(dt, cas) {
  let svieti = false;
  plamenT -= dt;
  const teraz = plamenT <= 0;
  if (teraz) plamenT = 0.035;
  for (const v of veci) {
    if (!(v.hori > 0)) continue;
    v.hori -= dt;
    poz2.copy(HROT).applyQuaternion(v.g.quaternion).multiplyScalar(v.stav === 'pichnute' ? -0.04 : 0.1).add(v.poz);
    if (v.voVode || poz2.y < vyskaVody(poz2.x, poz2.z, cas)) {   // zhasne so zasycanim
      v.hori = 0; v.efekty = {};
      zvuky.faklaZhasne?.();
      ciastocky(poz2, 6, [0xb8b8b8, 0x8a8a8a], 0.6, 1, -1);
      continue;
    }
    if (teraz) plamienok(poz2, v.stav === 'leti' ? 3 : 2);
    if (!svieti || v.stav === 'leti') { svetloPoz.copy(poz2); svieti = true; }
  }
  const r = S.hrac.ruka;
  if (S.hrac.mierenie?.sip === 'ohnivy' && r?.userData.hrotSipu) {   // zalozeny ohnivy sip uz hori
    r.updateWorldMatrix(true, true);
    r.userData.hrotSipu(poz2);
    if (teraz) plamienok(poz2, 2);
    svetloPoz.copy(poz2); svieti = true;
  }
  if (svieti) svetlo.position.set(svetloPoz.x, svetloPoz.y + 0.12, svetloPoz.z);
  svetlo.intensity = svieti ? 7 + Math.sin(cas * 31) * 1.4 + Math.sin(cas * 17) : 0;
}

// ---------- zber (E) ----------
// najblizsia lezaca / zapichnuta vec na dosah (hrac stoji alebo sa potapa)
export function najdiLeziace(x, y, z) {
  let naj = null, najD = 2.1;
  for (const v of veci) {
    if (v.stav === 'leti' || v.stav === 'telo' || !v.slot) continue;
    // pri ostepe sa da chytit hrot aj koniec rukovate
    let d = Infinity;
    for (const k of v.def.tvar === 'tyc' ? [0, 0.5, 1] : [0]) {
      t1.copy(HROT).applyQuaternion(v.g.quaternion).multiplyScalar(-v.g.userData.dlzka * k).add(v.poz);
      const dy = t1.y - y;
      if (dy > -1.6 && dy < 3.2) d = Math.min(d, Math.hypot(t1.x - x, t1.z - z));
    }
    if (d < najD) { najD = d; naj = v; }
  }
  if (!naj) return null;
  const P = PREDMETY[naj.slot.typ];
  return { vec: naj, text: `${naj.stav === 'pichnute' ? 'vytiahnuť' : 'zdvihnúť'}: ${P.meno}` };
}
export function zoberLeziace({ vec }) {
  const s = vec.slot, P = PREDMETY[s.typ];
  if (s.trv !== undefined || P.kopa === 1) {                // nastroj si drzi svoju vydrz a kalenie
    const i = sloty.findIndex(x => !x);
    if (i < 0) { S.oznam('Batoh je plný'); return false; }
    sloty[i] = { ...s, pocet: 1 };
  } else if (pridaj(s.typ, 1)) { S.oznam('Batoh je plný'); return false; }
  zmaz(vec);
  obnov();
  zvuky.zober();
  S.oznam(`+1 ${P.ikona} ${P.meno}`);
  return true;
}

// ---------- ulozenie (aby sa hodeny ostep po nacitani nestratil) ----------
const zaokruhli = a => a.map(n => +n.toFixed(3));
export const ulozStrely = () => veci.filter(v => v.slot && v.stav !== 'telo').map(v => ({ t: v.typ, s: v.slot, p: zaokruhli(v.poz.toArray()), q: zaokruhli(v.g.quaternion.toArray()), z: v.stav === 'pichnute' ? 1 : 0 }))
  .concat(cakajuci ? [{ t: cakajuci.typ, s: cakajuci.slot, p: zaokruhli(S.hrac.poz.toArray()), q: [0, 0, 0, 1], z: 0 }] : []);
export function nacitajStrely(zoznam) {
  for (const d of zoznam ?? []) {
    if (!STRELNE[d.t] || !PREDMETY[d.s?.typ]) continue;
    const v = vystrelProjektil({ typ: d.t, poz: new V3().fromArray(d.p), smer: HORE, sila: 0, slot: d.s });
    v.rych.set(0, 0, 0); v.stav = d.z ? 'pichnute' : 'lezi'; v.hori = 0;
    v.g.quaternion.fromArray(d.q);
  }
}

// nabitie prachovych zbrani: rozbehnute nabijanie sa ulozi ako hotove (guľka a prach su uz minuté)
export const ulozPrask = () => Object.fromEntries(Object.entries(PR).filter(([, v]) => v.nabite || v.bezi).map(([k]) => [k, 1]));
export function nacitajPrask(u) {
  for (const k of Object.keys(PR)) delete PR[k];
  for (const [druh, v] of Object.entries(u ?? {})) if (v && ZAMOK[druh]) PR[druh] = { druh, nabite: true, bezi: false, t: 0, zv: 0, spust: null };
}

// ---------- ladenie: hra.strely() ----------
export const stavStrely = () => ({
  mierenie: mier ? { typ: mier.def.id, nabitie: +Math.max(0, mier.nab).toFixed(2), trasenie: +(mier.tras ?? 0).toFixed(2) } : null,
  leti: veci.filter(v => v.stav === 'leti').length,
  lezia: veci.filter(v => v.stav !== 'leti').map(v => ({ typ: v.typ, stav: v.stav, poz: v.poz.toArray().map(n => +n.toFixed(1)), trv: v.slot?.trv })),
  poslednyZasah: posledny,
  vTele: stavZapichnutych(),
  lad: LAD,                                                  // postoj pri nabijani (laditelny z konzoly)
  zvierataNapojene: !!zasiahniZviera,
  prask: Object.fromEntries(Object.entries(PR).map(([k, v]) => [k, { nabite: v.nabite, bezi: v.bezi, t: +v.t.toFixed(2), spust: v.spust ? +v.spust.t.toFixed(2) : null }])),
});
