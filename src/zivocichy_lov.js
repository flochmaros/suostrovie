// Zvierata na lov: diva sliepka, leguan, divé prasa, jedova zabka. Je ich malo a ziju len na svojich ostrovoch,
// na stalych miestach (rovnaky seed = rovnake miesta). Kazde ma stavovy automat, animacia je procedurálna cez pivoty
// modelu z Blenderu (src/modely_zvierat.js). Po zabiti padne korist na zem (zdvihne sa na E), zviera sa casom vrati.
// Volaju ho: zivocichy.js (init + aktualizacia), boj.js (uder zbranou), strely (zasiahniZviera), dev.js (spawn).
import * as THREE from 'three';
import { vyskaTerenu, ostrovNa, polozPredmet, uzlyPri, MENOVANE_OSTROVY } from './svet.js';
import { priliv, uNoc } from './ocean.js';
import { rng, hash } from './nahoda.js';
import { zran, stav as stavPreziti, efekty as efektyHraca, udalosti as udalostiPreziti } from './preziti.js';
import { vybranyPredmet } from './inventar.js';
import { STAVY, vytvorZzz, animujZzz } from './stavy.js';
import { vytvorCastice } from './castice.js';
import { zvuky } from './zvuk.js';
import { modelZvierata, nastavSvetielkovanie } from './modely_zvierat.js';
import './obsah/zivocichy.js';

// hit: zasahova kapsula (r = polomer, pol = polovica dlzky pozdlz tela, y = vyska stredu nad zemou), loot: [id, min, max]
export const ZVIERATA = {
  sliepka: { meno: 'Divá sliepka', hp: 6, mierka: 1.15, hit: { r: 0.26, pol: 0.1, y: 0.3 }, bar: 0.8, loot: [['maso', 1, 1], ['pierko', 2, 4]], bonus: [['vajce', 1, 2], ['pierko', 1, 2]],
    ostrovy: { zahrada: 8, sumivy_haj: 5 }, kridel: 4, vyska: [0.9, 22] },
  leguan: { meno: 'Leguán', hp: 8, mierka: 1.1, hit: { r: 0.17, pol: 0.38, y: 0.13 }, bar: 0.55, loot: [['maso', 1, 1]], bonus: [['maso', 1, 1]],
    ostrovy: { hlinisko: 3, strazna_skala: 2 }, kridel: 1, vyska: [0.6, 14] },
  prasa: { meno: 'Divé prasa', hp: 48, mierka: 1.05, hit: { r: 0.4, pol: 0.38, y: 0.55 }, bar: 1.35, loot: [['maso', 3, 4], ['koza', 1, 2]], bonus: [['maso', 1, 2], ['koza', 1, 1]],
    ostrovy: { dzungla_predkov: 3 }, kridel: 1, vyska: [1.2, 30], dmg: 13, knock: 12 },
  zaba: { meno: 'Jedová žabka', hp: 1, mierka: 1.15, hit: { r: 0.18, pol: 0.05, y: 0.08 }, bar: 0.4, loot: [['jed', 1, 1]],
    ostrovy: { krokodili_mociar: 6 }, kridel: 1, vyska: [0.25, 3] },
};

const NAVRAT = 480;                          // za kolko sekund sa ulovene zviera vrati
const zvierata = [];
const mrtveDo = new Map();                   // kluc miesta -> cas, kedy sa smie vratit
const miesta = new Map();                    // 'ostrov:druh' -> [[x, z], ...] stale miesta
let skupina = null, castice = null, casNow = 0, casKontroly = 0, uzol = 0;
const hracRych = { x: 0, z: 0, v: 0 };
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tlm = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const tlmU = (a, b, k, dt) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-k * dt));
const smerNa = (e, x, z) => Math.atan2(x - e.x, z - e.z);           // rotation.y, model hlada na +z

export const zoznamZvierat = () => zvierata;

export function initZvieratLov(scena) {
  skupina = new THREE.Group(); skupina.name = 'zvierata_lov'; scena.add(skupina);
  castice = vytvorCastice(scena, { pocet: 260, velkost: 0.09 });
  setTimeout(() => { if (window.hra) window.hra.zvierata = stavZvierat; }, 0);     // window.hra vznika az na konci main.js
}

// konzola hra.zvierata(): zive zvierata v okoli + stale miesta nahranych ostrovov
function stavZvierat() {
  return {
    zive: zvierata.map(e => ({ druh: e.druh, x: Math.round(e.x), z: Math.round(e.z), hp: +e.hp.toFixed(1), stav: e.stav, mrtve: e.mrtve, zviera: e })),
    miesta: Object.fromEntries(miesta),
    spawn: (druh, poz = window.hra.hrac.poz) => spawnZvieraPriHracovi(druh, poz),
  };
}

// ---------- stale miesta na ostrove ----------
const sklon = (x, z) => Math.hypot(vyskaTerenu(x + 0.7, z) - vyskaTerenu(x - 0.7, z), vyskaTerenu(x, z + 0.7) - vyskaTerenu(x, z - 0.7)) / 1.4;
function najdiMiesta(o, druh, n) {
  const kluc = o.id + ':' + druh;
  if (miesta.has(kluc)) return miesta.get(kluc);
  const d = ZVIERATA[druh], R = rng(hash(o.seed, druh.length * 131 + druh.charCodeAt(0), 77)), out = [];
  for (let i = 0; i < 4000 && out.length < n; i++) {
    const a = R() * 6.283, r = Math.sqrt(R()) * o.R * 1.15, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
    if (ostrovNa(x, z) !== o) continue;
    const h = vyskaTerenu(x, z);
    if (h < d.vyska[0] || h > d.vyska[1] || sklon(x, z) > 0.4) continue;
    if (o.majak && Math.hypot(x - o.x - o.majak[0], z - o.z - o.majak[1]) < 30) continue;   // nie v arene strazcu majaka
    if (out.some(([px, pz]) => Math.hypot(px - x, pz - z) < o.R * (i < 2500 ? 0.4 : 0.15))) continue;
    out.push([x, z]);
  }
  miesta.set(kluc, out);
  return out;
}

// plochy kamen, na ktorom sa leguan vyhrieva
const geoKamen = (() => {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3(), col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const s = Math.sin(v.x * 5.1 + v.z * 3.3) * Math.sin(v.z * 4.7 - v.y * 2.9) + Math.sin(v.x * 11 + v.y * 7) * 0.4;
    v.multiplyScalar(1 + s * 0.09);
    if (v.y > 0.55) v.y = 0.55 + (v.y - 0.55) * 0.15;          // zrezany vrch = plocha na slnenie
    p.setXYZ(i, v.x, v.y, v.z);
    c.set(0x6e685c).multiplyScalar(0.72 + 0.36 * clamp(v.y + 0.3, 0, 1) + s * 0.16 + Math.sin(v.x * 23 + v.z * 19) * Math.sin(v.y * 17 + v.x * 13) * 0.12);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
})();
const matKamen = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
const KAMEN_V = 0.2;                                   // vyska plochy kamena nad zemou
function kamenNaSlnenie(x, z) {
  const k = new THREE.Mesh(geoKamen, matKamen);
  k.scale.set(0.62, KAMEN_V / 0.55 * 1.1, 0.55); k.position.set(x, vyskaTerenu(x, z) - 0.02, z);
  k.rotation.y = (x * 7.3 + z) % 6.28; k.receiveShadow = true; k.castShadow = true;
  skupina.add(k);
  return k;
}
const vyskaZeme = (e, x = e.x, z = e.z) => {
  let h = vyskaTerenu(x, z);
  if (e.kamen) {                                       // na kameni stoji vyssie
    const d = Math.hypot(x - e.kamen.position.x, z - e.kamen.position.z);
    if (d < 0.66) h += KAMEN_V * clamp((0.66 - d) / 0.28, 0, 1);
  }
  return h;
};

// ziara okolo zabky (vidno ju v noci medzi koreni)
let texZiara = null;
function ziaraZaby() {
  if (!texZiara) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(120,240,255,.55)'); gr.addColorStop(0.4, 'rgba(60,190,255,.18)'); gr.addColorStop(1, 'rgba(40,150,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    texZiara = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texZiara, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(0.9); s.position.y = 0.08;
  return s;
}

// ---------- vytvorenie / odstranenie ----------
const PIVOTY = ['telo', 'trup', 'krk', 'hlava', 'chvost', 'chvost2', 'chvost3', 'hrdlo', 'ucho_L', 'ucho_P', 'kridlo_L', 'kridlo_P', 'noha_L', 'noha_P',
  'noha_PP', 'noha_LP', 'noha_PZ', 'noha_LZ', 'holen_PP', 'holen_LP', 'holen_PZ', 'holen_LZ'];
export function spawnZviera(druh, x, z, o = {}) {
  const d = ZVIERATA[druh];
  if (!d || !skupina) return null;
  const meno = druh === 'sliepka' && o.kohut ? 'kohut' : druh;
  const model = modelZvierata(meno), g = new THREE.Group(), telo = new THREE.Group();
  telo.add(model.g); g.add(telo);
  const mierka = d.mierka * (o.kohut ? 1.12 : rnd(0.92, 1.06));
  model.g.scale.setScalar(mierka);
  const P = {};
  for (const m of PIVOTY) P[m] = model.uzol(m);
  g.rotation.order = 'YXZ';
  const e = { druh, def: d, g, telo, model, P, mierka, x, z, hd: o.hd ?? rnd(0, 6.28), hp: d.hp, stav: druh === 'zaba' ? 'sedi' : druh === 'leguan' ? 'slni' : 'stoj', t: rnd(0.5, 3), ph: rnd(0, 6),
    domov: o.domov ?? [x, z], kluc: o.kluc ?? null, kridelId: o.kridelId ?? null, ostrov: o.ostrov ?? null, v: 0, y: 0, blik: 0, barT: 0, mrtve: false, smrt: 0,
    kridla: 0, hlavaX: 0, krkX: 0, ciel: null, let: null, skok: null, unava: 0, hnev: false, kamen: o.kamen ?? null, tmax: 0,
    spi: 0, lez: 0, jed: 0, jedT: 0, zel: false };
  if (druh === 'zaba') { nastavSvetielkovanie(model); e.ziara = ziaraZaby(); g.add(e.ziara); }
  pruh(e);
  e.zzz = vytvorZzz(d.bar * mierka + 0.3); g.add(e.zzz);
  g.position.set(x, vyskaZeme(e), z); g.rotation.y = e.hd;
  skupina.add(g);
  zvierata.push(e);
  return e;
}
export function spawnZvieraPriHracovi(druh, poz) {
  if (!ZVIERATA[druh]) return null;
  uzol += 1.3;
  for (let d = 4.5; d >= 2.5; d -= 0.5) for (let k = 0; k < 10; k++) {
    const x = poz.x + Math.cos(uzol + k * 0.65) * d, z = poz.z + Math.sin(uzol + k * 0.65) * d;
    if (vyskaTerenu(x, z) > priliv(casNow) + REZERVA(druh) + 0.05) {
      const kohut = druh === 'sliepka' && !zvierata.some(e => e.druh === 'sliepka' && e.dev && e.model.kohut);
      const e = spawnZviera(druh, x, z, { kohut: kohut && Math.random() < 0.5, kamen: druh === 'leguan' ? kamenNaSlnenie(x, z) : null });
      e.dev = true;
      return e;
    }
  }
  return null;
}
export function odstranZviera(e) {
  const i = zvierata.indexOf(e);
  if (i < 0) return;
  zvierata.splice(i, 1); skupina.remove(e.g);
  e.model.mat.forEach(m => m.dispose()); e.bar.tex.dispose(); e.bar.s.material.dispose(); e.ziara?.material.dispose(); e.zzz.material.dispose();
  if (e.kamen) skupina.remove(e.kamen);
}

// posunie miesto dalej od ruin a velkych prekazok (kolizie su zname az po nahrati ostrova)
function volneMiesto(x, z, druh = 'sliepka') {
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4, r = i ? 2 + i * 0.4 : 0, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (vyskaTerenu(px, pz) > priliv(casNow) + REZERVA(druh) && !uzlyPri(px, pz).some(u => u.rKolizia > 0.6 && Math.hypot(u.x - px, u.z - pz) < u.rKolizia + 3)) return [px, pz];
  }
  return [x, z];
}

// jedna skupina (sliepky: kohut + sliepky okolo neho; ostatne po jednom)
function spawnMiesto(o, druh, i, x, z, dm) {
  const d = ZVIERATA[druh];
  [x, z] = volneMiesto(x, z);
  const kamen = druh === 'leguan' ? kamenNaSlnenie(x, z) : null;
  const n = druh === 'sliepka' ? Math.min(d.kridel, o.ostrovPocet - i * d.kridel) : 1;
  for (let k = 0; k < n; k++) {
    const kluc = `${o.id}:${druh}:${i}:${k}`;
    if ((mrtveDo.get(kluc) ?? 0) > casNow || (mrtveDo.has(kluc) && dm < 35) || zvierata.some(e => e.kluc === kluc)) continue;   // nevrati sa hracovi pred ocami
    const a = k * 2.4, r = k ? 1 + k * 0.35 : 0;
    let px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (vyskaTerenu(px, pz) < priliv(casNow) + REZERVA(druh)) { px = x + rnd(-0.3, 0.3); pz = z + rnd(-0.3, 0.3); }   // clen skupiny nesmie zacat vo vode
    spawnZviera(druh, px, pz, { kluc, domov: [x, z], kohut: k === 0, kridelId: `${o.id}:${i}`, ostrov: o.id, kamen: k === 0 ? kamen : null });
  }
}

function kontrolaSpawnu(hx, hz) {
  for (const o of MENOVANE_OSTROVY) {
    const vzd = Math.hypot(o.x - hx, o.z - hz);
    if (vzd > o.R * 1.5 + 70) continue;
    for (const [druh, d] of Object.entries(ZVIERATA)) {
      const pocet = d.ostrovy[o.id];
      if (!pocet) continue;
      const skupin = druh === 'sliepka' ? Math.ceil(pocet / d.kridel) : pocet;
      najdiMiesta(o, druh, skupin).forEach(([x, z], i) => {
        const dm = Math.hypot(x - hx, z - hz);
        if (dm < 130 && uzlyPri(x, z).length) spawnMiesto({ id: o.id, ostrovPocet: pocet }, druh, i, x, z, dm);
      });
    }
  }
  for (let i = zvierata.length - 1; i >= 0; i--) {
    const e = zvierata[i];
    if (Math.hypot(e.x - hx, e.z - hz) > 175) odstranZviera(e);
  }
}

// ---------- pruh zdravia (len ked je zranene) ----------
function pruh(e) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 10;
  const tex = new THREE.CanvasTexture(c), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(e.druh === 'prasa' ? 1 : 0.6, e.druh === 'prasa' ? 0.14 : 0.09, 1);
  s.position.y = e.def.bar * e.mierka; s.visible = false;
  e.bar = { s, c, tex };
  e.g.add(s);
}
function vykresliPruh(e) {
  const g = e.bar.c.getContext('2d'), f = Math.max(0, e.hp / e.def.hp);
  g.clearRect(0, 0, 64, 10);
  g.fillStyle = 'rgba(20,10,10,.8)'; g.fillRect(0, 0, 64, 10);
  g.fillStyle = f > 0.5 ? '#6fd36b' : f > 0.25 ? '#e8c03a' : '#e0453a'; g.fillRect(2, 2, 60 * f, 6);
  e.bar.tex.needsUpdate = true;
}

function pustCastice(x, y, z, hex, n, sila = 2, zivot = 0.6, g = 9) {
  for (let i = 0; i < n; i++) castice.vypust(x + rnd(-0.1, 0.1), y, z + rnd(-0.1, 0.1), rnd(-sila, sila) / 2, rnd(0.3, 1) * sila, rnd(-sila, sila) / 2, hex, zivot * rnd(0.6, 1.4), g);
}
const pierka = (e, n) => { const far = [0x7a5436, 0xc89a60, 0x3a2a1c, 0xd88a2a]; for (let i = 0; i < n; i++) pustCastice(e.x, e.g.position.y + 0.35, e.z, far[i % 4], 1, 1.8, 1.1, 2.2); };

// ---------- zasahy ----------
function zran_(e, odX, odZ, dmg, efekty = {}) {
  if (e.spi > 0) zobud(e);                                     // uder (aj sip) zobudi spiaceho
  e.hp -= dmg; e.blik = 0.2; e.barT = 6; vykresliPruh(e); e.bar.s.visible = e.hp > 0;
  const y = e.g.position.y + e.def.hit.y;
  if (e.druh === 'sliepka') pierka(e, 7);
  else pustCastice(e.x, y, e.z, e.druh === 'zaba' ? 0x40c0e0 : 0x9a3028, 8, 2);
  if (e.hp <= 0) return zabi(e, odX, odZ, efekty);
  if (e.druh === 'prasa') {
    e.hnev = true;
    if (e.hp < e.def.hp * 0.2) { e.stav = 'utek'; e.t = 6; }
    else if (e.stav !== 'utok' && e.stav !== 'hrozi') { e.stav = 'hrozi'; e.t = 0.7; zvuky.napriah(); }
  } else if (e.druh === 'sliepka') {
    if (efekty.ticho) { e.stav = 'utek'; e.t = rnd(1.5, 2.5); e.hd = smerNa(e, odX, odZ) + Math.PI + rnd(-0.6, 0.6); e.ciel = null; }   // tichy zasah: ani plesk kridiel, ani poplach susedov
    else { vzlietni(e, odX, odZ); poplachKridla(e, odX, odZ); }
  }
  else if (e.druh === 'leguan') { e.stav = 'utek'; e.t = 2.2; e.hd = smerNa(e, odX, odZ) + Math.PI + rnd(-0.5, 0.5); }
}

function zabi(e, odX, odZ, efekty) {
  e.mrtve = true; e.smrt = 0; e.hp = 0; e.bar.s.visible = false; e.skok = null; e.let = null;
  e.bok = Math.random() < 0.5 ? 1 : -1;
  if (e.kluc) mrtveDo.set(e.kluc, casNow + NAVRAT);
  if (e.druh === 'prasa') zvuky.smrtNepr();
  if (e.druh === 'sliepka') pierka(e, 18);
  for (const [id, min, max] of e.def.loot) {
    const n = min + Math.floor(Math.random() * (max - min + 1));
    for (let i = 0; i < n; i++) polozPredmet(id, e.x + rnd(-0.55, 0.55), e.z + rnd(-0.55, 0.55));
  }
  udalosti.priUloveni?.(e.druh, e.def);
  hlasLov('uloven', e.druh);
}
// udalost pre Dennik uloh (main.js ju posle do hlasUlohy): addEventListener('lov', e => ...e.detail = { typ, id })
const hlasLov = (typ, id) => dispatchEvent(new CustomEvent('lov', { detail: { typ, id } }));
export const udalosti = { priUloveni: null };     // priUloveni(druh, def) - pre ulohy a statistiky

// ---------- stavy: spanok a jed (src/stavy.js) ----------
function uspi(e, s) {
  e.spi = s; e.stav = 'spi'; e.let = null; e.skok = null; e.y = 0; e.hnev = false; e.ciel = null; e.v = 0; e.odhod = null;
  e.bok ??= Math.random() < 0.5 ? 1 : -1;
}
function zobud(e) { e.spi = 0; e.stav = 'stoj'; e.t = 0.6; e.hnev = false; }
function tonuj(e) {                                             // zelenkavy nadych otraveneho (a navrat po otrave)
  const zel = e.jed > 0 && !e.mrtve;
  if (!zel && !e.zel) return;
  e.zel = zel;
  const k = zel ? 0.5 + 0.2 * Math.sin(casNow * 6 + e.ph) : 0;
  for (const m of e.model.mat) if (m.name !== 'koza' || e.druh !== 'zaba') { if (zel && !(e.blik > 0)) m.emissive.setRGB(0.03 * k, 0.4 * k, 0.07 * k); else if (!zel) m.emissive.setRGB(0, 0, 0); }
}
// Spiace zviera / zabka na dosah ruky: vrati { text, akcia } ako najdiUlovok (E). Spiace dava plnu korist + bonus (bez straty),
// zabku chyti holou rukou za cenu miernej otravy, nozom bezpecne.
export function najdiChytenie(x, z) {
  let best = null, bd = 1e9;
  for (const e of zvierata) {
    if (e.mrtve) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d > (e.druh === 'zaba' ? 1.3 : 1.9) + e.def.hit.r || d >= bd) continue;
    if (e.druh === 'zaba' ? e.skok : !(e.spi > 0)) continue;
    best = e; bd = d;
  }
  if (!best) return null;
  const e = best;
  if (e.druh === 'zaba') {
    const noz = vybranyPredmet()?.nastroj?.typ === 'noz';
    return { text: noz ? 'Chytiť žabku (nožom, bezpečne)' : 'Chytiť žabku holou rukou (jedovatá!)', x: e.x, z: e.z, zviera: true, akcia: () => {
      const vynos = zachyt(e, e.def.loot);
      if (noz) hlasLov('zaba_noz');
      if (!noz) { efektyHraca.jed = Math.max(efektyHraca.jed || 0, STAVY.jed.hrac.trvanie); udalostiPreziti.priVarovani?.('Žabka ťa otrávila – nabudúce ju chyť nožom'); }
      return vynos;
    } };
  }
  return { text: `Chytiť spiace zviera: ${e.def.meno}`, x: e.x, z: e.z, zviera: true, akcia: () => zachyt(e, e.def.loot, e.def.bonus) };
}
function zachyt(e, loot, bonus = []) {                          // zviera zmizne zive, korist bez straty (maximum + bonus)
  const spolu = new Map();
  for (const [id, , max] of loot) spolu.set(id, (spolu.get(id) || 0) + max);
  for (const [id, min, max] of bonus) spolu.set(id, (spolu.get(id) || 0) + min + Math.floor(Math.random() * (max - min + 1)));
  if (e.kluc) mrtveDo.set(e.kluc, casNow + NAVRAT);
  udalosti.priUloveni?.(e.druh, e.def);
  hlasLov('uloven', e.druh);
  odstranZviera(e);
  return [...spolu];
}

// Zasah projektilom (alebo hocicim): gula (x, y, z, polomer) proti kapsule zvierata. Vrati true, ak nieco trafil.
// efekty: { jed, spanok, ticho } (fukacka, src/stavy.js), { horenie }, { zbran } = styl zbrane pri udere zblizka
export function zasiahniZviera(x, y, z, polomer, dmg, efekty = {}) {
  for (const e of zvierata) {
    if (e.mrtve) continue;
    const h = e.def.hit, m = e.mierka, fx = Math.sin(e.hd), fz = Math.cos(e.hd);
    const dx = x - e.x, dz = z - e.z, t = clamp(dx * fx + dz * fz, -h.pol * m, h.pol * m);
    if (Math.hypot(dx - fx * t, y - (e.g.position.y + h.y * m), dz - fz * t) > h.r * m + polomer) continue;
    e.efekty = { ...e.efekty, ...efekty };
    if (efekty.horenie) e.horenie = efekty.horenie;             // ohnivy sip: chvilu hori
    zran_(e, x - fx * 0.01, z - fz * 0.01, dmg, efekty);
    if (!e.mrtve && e.druh !== 'zaba') {
      if (efekty.jed > 0) { e.jed = Math.max(e.jed, efekty.jed); e.jedT = STAVY.jed.perioda; }
      if (efekty.spanok > 0) { uspi(e, efekty.spanok); hlasLov('uspi', e.druh); }
    }
    return true;
  }
  return false;
}

// Uder zbranou zblizka (vola boj.js): kuzel pred hracom, rovnako ako udriNepriatela. Vrati zasiahnute zvierata.
// Zabku chyti len noz - na iny uder uskoci (v zozname ma uskocila: true, aby boj.js ukazal napovedu).
export function udriZvierata(x, z, fx, fz, dmg, o = {}) {
  const dosah = o.dosah ?? 2.3, kuzel = o.kuzel ?? 0.45, kandidati = [];
  for (const e of zvierata) {
    if (e.mrtve) continue;
    const dx = e.x - x, dz = e.z - z, l = Math.hypot(dx, dz) || 0.001, d = l - 0.3 - e.def.hit.r;
    if (d > dosah || (d > 0.5 && (dx * fx + dz * fz) / l < kuzel)) continue;
    kandidati.push({ e, d });
  }
  kandidati.sort((a, b) => a.d - b.d);
  const ciele = (o.vsetkych ? kandidati : kandidati.slice(0, 1)).map(k => k.e);
  for (const e of ciele) {
    e.uskocila = e.druh === 'zaba' && o.typ !== 'noz';
    if (e.uskocila) skocZabu(e, smerNa(e, x, z) + Math.PI + rnd(-0.7, 0.7), 1.3);
    else zran_(e, x, z, dmg, { zbran: o.typ });
  }
  return ciele;
}

// ---------- pohyb ----------
// Rezerva nad hladinou: zviera nechodi do plytkej vody pri brehu (tam by sip skoncil ako zasah vody, nie zvierata). Zabka (mociar) smie nizsie.
const REZERVA = druh => druh === 'zaba' ? 0.2 : 0.5;
// posun po zemi; do vody a do kmenov nejde. Vrati false, ked sa neda.
function posun(e, uhol, krok, minH = REZERVA(e.druh)) {
  const nx = e.x + Math.sin(uhol) * krok, nz = e.z + Math.cos(uhol) * krok;
  const h = vyskaTerenu(nx, nz);
  if (h < priliv(casNow) + minH || Math.abs(h - vyskaTerenu(e.x, e.z)) > krok * 1.6 + 0.05) return false;
  const ox = e.x, oz = e.z;
  e.x = nx; e.z = nz;
  const r = e.def.hit.r * 0.7;
  for (const u of uzlyPri(nx, nz)) {
    if (!(u.rKolizia > 0.15) || u.padnuty) continue;
    const dx = e.x - u.x, dz = e.z - u.z, d = Math.hypot(dx, dz), min = u.rKolizia + r;
    if (d < min && d > 0.001) { e.x = u.x + dx / d * min; e.z = u.z + dz / d * min; }
  }
  if (Math.hypot(e.x - ox, e.z - oz) < krok * 0.35) { e.x = ox; e.z = oz; return false; }   // prekazka ho len vytlaca spat
  return true;
}
// beh danym smerom, pri prekazke skusi odbocit
function bez(e, uhol, v, dt) {
  for (const o of [0, 0.7, -0.7, 1.5, -1.5, 2.4, -2.4]) {
    if (!posun(e, uhol + o, v * dt)) continue;
    e.hd = tlmU(e.hd, uhol + o, 12, dt); e.v = v;
    if (o) e.obchadza = uhol + o;
    return true;
  }
  e.v = 0; return false;
}
function chodKCielu(e, v, dt) {
  if (!e.ciel) return false;
  const d = Math.hypot(e.ciel[0] - e.x, e.ciel[1] - e.z);
  if (d < 0.25 || !bez(e, smerNa(e, ...e.ciel), v, dt)) { e.ciel = null; return false; }
  return true;
}
function novyCiel(e, r) {
  const a = rnd(0, 6.28), d = rnd(r * 0.3, r);
  e.ciel = [e.domov[0] + Math.cos(a) * d, e.domov[1] + Math.sin(a) * d];
}
// za akou vzdialenostou sa zviera zlakne: behajuci hrac plasi zdaleka, stojaci/zakradajuci az zblizka
const plachost = (stoji, chodi, bezi) => hracRych.v > 4.4 ? bezi : hracRych.v > 0.4 ? chodi : stoji;

// ---------- SLIEPKA ----------
function vzlietni(e, odX, odZ) {
  const a = smerNa(e, odX, odZ) + Math.PI + rnd(-0.6, 0.6);
  let L = rnd(4.5, 7);
  while (L > 1 && vyskaTerenu(e.x + Math.sin(a) * L, e.z + Math.cos(a) * L) < priliv(casNow) + REZERVA(e.druh)) L -= 1;
  e.let = { t: 0, T: 0.8 + L * 0.09, H: rnd(1.1, 1.9), x0: e.x, z0: e.z, dx: Math.sin(a) * L, dz: Math.cos(a) * L };
  e.hd = a; e.stav = 'let'; pierka(e, 5); zvuky.padlo?.();
}
function poplachKridla(e, odX, odZ) {
  for (const s of zvierata) if (s !== e && !s.mrtve && s.druh === 'sliepka' && s.stav !== 'utek' && s.stav !== 'let' && Math.hypot(s.x - e.x, s.z - e.z) < 9) {
    s.stav = 'utek'; s.t = rnd(1.8, 3.2); s.hd = smerNa(s, odX, odZ) + Math.PI + rnd(-0.8, 0.8);
  }
}
function aiSliepka(e, dt, d, hx, hz) {
  e.v = 0;
  if (e.stav === 'let') {
    const l = e.let; l.t += dt;
    const k = Math.min(1, l.t / l.T);
    e.x = l.x0 + l.dx * k; e.z = l.z0 + l.dz * k;
    e.y = l.H * Math.sin(Math.PI * Math.pow(k, 0.75));
    if (Math.random() < dt * 7) pierka(e, 1);
    if (k >= 1) { e.let = null; e.y = 0; e.stav = 'utek'; e.t = rnd(1.2, 2.4); e.zadych = 5; }
    return;
  }
  e.zadych = Math.max(0, (e.zadych || 0) - dt);                       // po prelete chvilu nevzlietne -> da sa dobehnut
  if (!e.zadych && d < plachost(1.7, 2.4, 3)) { vzlietni(e, hx, hz); poplachKridla(e, hx, hz); return; }
  if (e.stav !== 'utek' && d < plachost(2.8, 5, 9)) { e.stav = 'utek'; e.t = rnd(1.5, 2.5); e.ciel = null; poplachKridla(e, hx, hz); }
  e.t -= dt;
  if (e.stav === 'utek') {
    const a = smerNa(e, hx, hz) + Math.PI + Math.sin(casNow * 3 + e.ph) * 0.55;        // kľučkuje
    bez(e, a, e.zadych ? 2.8 : 3.8, dt);
    if (e.t <= 0) { if (d > 11) { e.stav = 'stoj'; e.t = 1.5; e.domov = [e.x, e.z]; } else e.t = 1; }
    return;
  }
  // pokoj: drzi sa kridla (kohut vedie, sliepky idu za nim)
  if (e.t <= 0) {
    const r = Math.random();
    if (r < 0.45) { e.stav = 'pas'; e.t = rnd(1.5, 4); }
    else if (r < 0.72) { e.stav = 'stoj'; e.t = rnd(0.8, 2.2); e.pozera = rnd(-1, 1); }
    else {
      e.stav = 'chod'; e.t = rnd(1.5, 4);
      const vodca = zvierata.find(s => s !== e && !s.mrtve && s.kridelId && s.kridelId === e.kridelId);
      if (vodca) e.domov = [tlm(e.domov[0], vodca.x, 1, 0.6), tlm(e.domov[1], vodca.z, 1, 0.6)];
      novyCiel(e, 3.5);
    }
  }
  if (e.stav === 'chod' && !chodKCielu(e, 0.55, dt)) { e.stav = 'pas'; e.t = rnd(1, 3); }
}
function animSliepka(e, dt) {
  const P = e.P, v = e.v;
  e.ph += dt * (v > 2 ? 22 : v > 0 ? 11 : 0);
  const letim = e.stav === 'let';
  const s = v > 0 ? Math.sin(e.ph) * (v > 2 ? 0.85 : 0.5) : 0;
  P.noha_L.rotation.x = letim ? tlm(P.noha_L.rotation.x, 0.9, 10, dt) : s;
  P.noha_P.rotation.x = letim ? tlm(P.noha_P.rotation.x, 0.7, 10, dt) : -s;
  // zobanie: telo sa nakloni, krk ide dole, hlava rychlo klove
  let tx = 0, kx = 0, hx = 0, hy = 0;
  if (e.stav === 'pas') {
    const cykl = (casNow * 1.3 + e.ph) % 2;
    if (cykl < 1.25) { const zob = Math.max(0, Math.sin(cykl * 14)); tx = 0.45; kx = 1.45 + zob * 0.35; hx = -0.5 + zob * 0.5; }
    else hy = Math.sin(casNow * 2 + e.ph) * 0.5;
  } else if (e.stav === 'stoj') { hy = Math.sin(casNow * 1.1 + e.ph) > 0 ? 0.7 * (e.pozera ?? 0.5) : -0.5; kx = -0.1; }
  else if (v > 2) { tx = 0.3; kx = 0.45; hx = -0.4; }
  else if (v > 0) kx = 0.12 + Math.sin(e.ph * 2) * 0.16;               // typicke pohupovanie hlavy pri chodzi
  P.telo.rotation.x = tlm(P.telo.rotation.x, letim ? -0.15 : tx, 9, dt);
  P.krk.rotation.x = tlm(P.krk.rotation.x, letim ? 0.7 : kx, 16, dt);
  P.hlava.rotation.x = tlm(P.hlava.rotation.x, letim ? -0.5 : hx, 20, dt);
  P.hlava.rotation.y = tlm(P.hlava.rotation.y, hy, 14, dt);
  P.telo.position.y = P.telo.userData.y0 + (v > 0 ? Math.abs(Math.cos(e.ph)) * 0.014 : 0);
  // kridla: prilozene; pri utlaku trepotaju, v lete sa roztiahnu a mavaju
  const cielK = letim ? 1.45 + Math.sin(casNow * 34) * 0.85 : v > 2 ? 0.45 + Math.sin(casNow * 26 + e.ph) * 0.35 : 0;
  e.kridla = tlm(e.kridla, cielK, 28, dt);
  P.kridlo_L.rotation.z = e.kridla; P.kridlo_P.rotation.z = -e.kridla;
  P.kridlo_L.rotation.y = -e.kridla * 0.75; P.kridlo_P.rotation.y = e.kridla * 0.75;
  P.chvost.rotation.x = Math.sin(casNow * 2.3 + e.ph) * 0.05 + (letim ? -0.3 : 0);
}

// ---------- LEGUAN ----------
function aiLeguan(e, dt, d, hx, hz) {
  e.v = 0; e.t -= dt;
  e.zadych = Math.max(0, (e.zadych || 0) - dt);
  const lak = e.zadych ? 1.0 : plachost(1.8, 3.2, 7);
  if (e.stav !== 'utek' && d < lak) { e.stav = 'utek'; e.t = rnd(1.6, 2.4); e.hd = smerNa(e, hx, hz) + Math.PI + rnd(-0.9, 0.9); e.ciel = null; zvuky.padlo?.(); }
  if (e.stav === 'utek') {
    if (e.t > 0) {
      const prec = smerNa(e, hx, hz) + Math.PI;
      const a = e.hd + Math.atan2(Math.sin(prec - e.hd), Math.cos(prec - e.hd)) * Math.min(1, dt * 2);
      bez(e, a, 6.4, dt);
      if (Math.random() < dt * 14) pustCastice(e.x, e.g.position.y + 0.05, e.z, 0xc8b088, 1, 1, 0.5);
    } else { e.stav = 'ostrazity'; e.t = rnd(4, 7); e.zadych = 3.5; }   // po sprinte zastane zadychany - vtedy sa da dobehnut
    return;
  }
  const doma = Math.hypot(e.x - e.domov[0], e.z - e.domov[1]);
  if (e.stav === 'ostrazity') {
    if (e.t <= 0) { if (d > 13) { e.stav = doma > 0.3 ? 'navrat' : 'slni'; e.ciel = [...e.domov]; e.t = 20; } else e.t = 2; }
    return;
  }
  if (e.stav === 'navrat') {
    if (d < 11) { e.stav = 'ostrazity'; e.t = 3; return; }
    if (!chodKCielu(e, 0.8, dt)) { if (doma > 1.5) e.domov = [e.x, e.z]; e.stav = 'slni'; }
    return;
  }
  if (d < 9) { e.stav = 'ostrazity'; e.t = 3; }
}
function animLeguan(e, dt) {
  const P = e.P, v = e.v, bezi = v > 2;
  e.ph += dt * (bezi ? 24 : v > 0 ? 8 : 0);
  const A = bezi ? 0.75 : v > 0 ? 0.45 : 0;
  for (const [m, faza] of [['noha_LP', 0], ['noha_PZ', 0], ['noha_PP', Math.PI], ['noha_LZ', Math.PI]]) {
    const n = P[m], s = m[5] === 'L' ? 1 : -1;
    n.rotation.y = tlm(n.rotation.y, -Math.sin(e.ph + faza) * A * s, 30, dt);                      // noha ide dopredu-dozadu
    n.rotation.z = tlm(n.rotation.z, s * Math.max(0, Math.cos(e.ph + faza)) * A * 0.45, 30, dt);    // zdvih pri prenose
  }
  const vlna = v > 0 ? Math.sin(e.ph) * (bezi ? 0.4 : 0.2) : Math.sin(casNow * 0.6 + e.ph) * 0.12;
  P.trup.rotation.y = v > 0 ? vlna * 0.35 : 0;
  P.chvost.rotation.y = -vlna * 0.9; P.chvost2.rotation.y = v > 0 ? -Math.sin(e.ph - 1.2) * (bezi ? 0.5 : 0.25) : vlna * 0.8;
  P.chvost3.rotation.y = v > 0 ? -Math.sin(e.ph - 2.4) * (bezi ? 0.6 : 0.3) : vlna * 1.6;
  const ostrazity = e.stav === 'ostrazity';
  const kyv = e.stav === 'slni' && Math.sin(casNow * 0.37 + e.ph) > 0.82 ? Math.sin(casNow * 9) * 0.22 : 0;   // obcas prikyvuje
  P.hlava.rotation.x = tlm(P.hlava.rotation.x, (ostrazity ? -0.45 : bezi ? 0 : -0.15) + kyv, 14, dt);
  P.hlava.rotation.y = tlm(P.hlava.rotation.y, ostrazity ? Math.sin(casNow * 0.8 + e.ph) * 0.35 : 0, 5, dt);
  P.trup.rotation.x = tlm(P.trup.rotation.x, ostrazity ? -0.13 : 0, 6, dt);
  P.trup.position.y = P.trup.userData.y0 + (bezi ? 0.025 : ostrazity ? 0.012 : Math.sin(casNow * 1.8 + e.ph) * 0.004);
}

// ---------- DIVE PRASA ----------
function aiPrasa(e, dt, d, hrac, mozeUtocit) {
  const hx = hrac.x, hz = hrac.z, def = e.def;
  e.v = 0; e.t -= dt;
  if (!mozeUtocit && (e.stav === 'hrozi' || e.stav === 'utok' || e.stav === 'pozor')) { e.stav = 'stoj'; e.t = 2; e.hnev = false; }
  switch (e.stav) {
    case 'utek':
      bez(e, smerNa(e, hx, hz) + Math.PI + Math.sin(casNow * 2) * 0.3, 5.2, dt);
      if (e.t <= 0) { e.stav = 'stoj'; e.t = 3; e.hnev = false; e.domov = [e.x, e.z]; }
      return;
    case 'hrozi':                                           // telegraf: otoci sa na hraca, hrabe kopytom, odfrkne
      if (d < 2.4) posun(e, smerNa(e, hx, hz) + Math.PI, 2.2 * dt);        // zblizka najprv cuvne na rozbeh
      e.hd = tlmU(e.hd, smerNa(e, hx, hz), 7, dt);
      if (Math.random() < dt * 14) pustCastice(e.x + Math.sin(e.hd) * 0.4, e.g.position.y + 0.05, e.z + Math.cos(e.hd) * 0.4, 0x6a5030, 2, 1.8, 0.5);
      if (e.t <= 0) { e.stav = 'utok'; e.t = Math.min(1.6, 0.55 + d / 9); e.hd = smerNa(e, hx, hz); e.trafil = false; e.rozbeh = 0; zvuky.utokNepr(); }
      return;
    case 'utok': {                                           // naraz: bezi takmer rovno (uhne sa krokom nabok)
      const a = tlmU(e.hd, smerNa(e, hx, hz), d > 3 ? 1.1 : 0, dt);
      const ok = posun(e, a, 8.2 * dt); e.hd = a; e.v = ok ? 8.2 : 0; if (ok) e.rozbeh += 8.2 * dt;
      if (Math.random() < dt * 25) pustCastice(e.x - Math.sin(a) * 0.5, e.g.position.y + 0.05, e.z - Math.cos(a) * 0.5, 0x7a6040, 2, 1.4, 0.5);
      const hlavaX = e.x + Math.sin(e.hd) * 0.55, hlavaZ = e.z + Math.cos(e.hd) * 0.55;
      if (!e.trafil && Math.hypot(hx - hlavaX, hz - hlavaZ) < 0.9 && Math.abs(hrac.y - e.g.position.y) < 1.5) {
        e.trafil = true; zran(def.dmg * (e.rozbeh < 1.2 ? 0.5 : 1), 'nepriatel', def.meno);          // bez rozbehu boli menej
        const l = Math.hypot(hx - e.x, hz - e.z) || 1;
        e.odhod = { x: (hx - e.x) / l * def.knock, z: (hz - e.z) / l * def.knock, t: 0.3 };
        pustCastice(hx, hrac.y + 0.9, hz, 0xd04030, 10, 2.5);
        e.t = Math.min(e.t, 0.2);
      }
      if (e.t <= 0 || !ok) { e.stav = 'oddych'; e.t = rnd(2, 2.8); e.zablokovany = !ok; }
      return;
    }
    case 'oddych':
      e.hd = tlmU(e.hd, smerNa(e, hx, hz), 2.5, dt);
      if (e.t <= 0) {
        if (e.hnev && d < 22) { if (d > 9 || e.zablokovany) { e.stav = 'honi'; e.t = 5; } else { e.stav = 'hrozi'; e.t = 1.0; zvuky.napriah(); } }
        else { e.stav = 'stoj'; e.t = 2; e.hnev = false; }
      }
      return;
    case 'honi':
      bez(e, smerNa(e, hx, hz), 3.6, dt);
      if (d < 8 && !(e.zablokovany && e.t > 3.2)) { e.stav = 'hrozi'; e.t = 0.75; e.zablokovany = false; zvuky.napriah(); }
      else if (d > 24 || e.t <= 0) { e.stav = 'stoj'; e.t = 2; e.hnev = false; }
      return;
    case 'pozor':                                            // zbadalo ta: zdvihne hlavu; ak podides blizsie, zautoci
      e.hd = tlmU(e.hd, smerNa(e, hx, hz), 3.5, dt);
      if (d < 5) { e.stav = 'hrozi'; e.t = 1.0; e.hnev = true; zvuky.napriah(); }
      else if (d > 12 && e.t <= 0) { e.stav = 'stoj'; e.t = 1.5; }
      return;
  }
  if (mozeUtocit && d < plachost(6.5, 9, 12)) { e.stav = 'pozor'; e.t = 2.5; e.ciel = null; return; }
  if (e.t <= 0) {
    const r = Math.random();
    if (r < 0.55) { e.stav = 'ryje'; e.t = rnd(3, 7); }
    else if (r < 0.65) { e.stav = 'stoj'; e.t = rnd(1, 2.5); }
    else { e.stav = 'chod'; e.t = rnd(2, 6); novyCiel(e, 7); }
  }
  if (e.stav === 'chod' && !chodKCielu(e, 0.8, dt)) { e.stav = 'ryje'; e.t = rnd(2, 5); }
  if (e.stav === 'ryje' && Math.random() < dt * 5) pustCastice(e.x + Math.sin(e.hd) * 1.0, e.g.position.y + 0.05, e.z + Math.cos(e.hd) * 1.0, 0x5a4028, 2, 1.2, 0.45);
}
function animPrasa(e, dt) {
  const P = e.P, v = e.v, beh = v > 3;
  e.ph += dt * (beh ? 17 : v > 0 ? 6.5 : 0);
  const A = beh ? 0.75 : v > 0 ? 0.42 : 0;
  for (const [m, faza] of [['LP', 0], ['PP', beh ? 0.5 : Math.PI], ['LZ', beh ? Math.PI : Math.PI], ['PZ', beh ? Math.PI + 0.5 : 0]]) {
    const n = P['noha_' + m], h = P['holen_' + m], s = Math.sin(e.ph + faza);
    n.rotation.x = tlm(n.rotation.x, -s * A, 28, dt);
    const ohyb = Math.max(0, Math.cos(e.ph + faza)) * A * 1.3;
    h.rotation.x = tlm(h.rotation.x, m[1] === 'P' ? ohyb : -ohyb * 0.8, 28, dt);
  }
  let hx = 0.05, tx = 0, hy = 0;
  if (e.stav === 'ryje') { hx = 0.5 + Math.sin(casNow * 7 + e.ph) * 0.09; tx = 0.09; hy = Math.sin(casNow * 3.1 + e.ph) * 0.22; }
  else if (e.stav === 'pozor') { hx = -0.2; hy = Math.sin(casNow * 1.4) * 0.12; }
  else if (e.stav === 'hrozi') {                              // skloni hlavu a hrabe prednou nohou
    hx = 0.38; tx = 0.1;
    P.noha_PP.rotation.x = -0.35 + Math.sin(casNow * 15) * 0.55;
    P.holen_PP.rotation.x = 0.7 + Math.cos(casNow * 15) * 0.5;
  } else if (e.stav === 'utok') { hx = 0.3; tx = Math.sin(e.ph) * 0.09; }
  P.hlava.rotation.x = tlm(P.hlava.rotation.x, hx, 9, dt);
  P.hlava.rotation.y = tlm(P.hlava.rotation.y, hy, 6, dt);
  P.trup.rotation.x = tlm(P.trup.rotation.x, tx, 14, dt);
  P.trup.position.y = P.trup.userData.y0 + (beh ? Math.abs(Math.sin(e.ph)) * 0.06 : v > 0 ? Math.abs(Math.sin(e.ph)) * 0.015 : Math.sin(casNow * 2.2 + e.ph) * 0.006);
  const strih = Math.sin(casNow * 1.7 + e.ph) > 0.93 ? Math.sin(casNow * 28) * 0.35 : 0;
  P.ucho_L.rotation.x = strih + (beh ? -0.4 : 0); P.ucho_P.rotation.x = -strih * 0.6 + (beh ? -0.4 : 0);
  P.chvost.rotation.x = tlm(P.chvost.rotation.x, e.stav === 'utok' || e.stav === 'hrozi' ? 1.5 : 0, 8, dt);
  P.chvost.rotation.z = Math.sin(casNow * (v > 0 ? 9 : 2.5) + e.ph) * 0.25;
}

// ---------- JEDOVA ZABKA ----------
function skocZabu(e, uhol, L) {
  if (e.skok) return false;
  for (const o of [0, 0.9, -0.9, 1.9, -1.9, 3.1]) {
    const a = uhol + o, x = e.x + Math.sin(a) * L, z = e.z + Math.cos(a) * L;
    if (vyskaTerenu(x, z) < priliv(casNow) + 0.1) continue;
    e.skok = { t: 0, T: 0.22 + L * 0.2, H: 0.12 + L * 0.2, x0: e.x, z0: e.z, x1: x, z1: z };
    e.hd = a; e.stav = 'skok';
    return true;
  }
  return false;
}
function aiZaba(e, dt, d, hx, hz) {
  e.v = 0; e.t -= dt;
  if (e.skok) {
    const s = e.skok; s.t += dt;
    const k = Math.min(1, s.t / s.T);
    e.x = s.x0 + (s.x1 - s.x0) * k; e.z = s.z0 + (s.z1 - s.z0) * k;
    e.y = 4 * s.H * k * (1 - k);
    if (k >= 1) { e.skok = null; e.y = 0; e.stav = 'sedi'; e.t = d < 3 ? rnd(0.35, 0.7) : rnd(1.8, 5); }
    return;
  }
  e.unava = Math.max(0, e.unava - dt * (d > 3 ? 1.5 : 0));
  // blizky hrac: par rychlych skokov, potom zadychana sedi (vtedy sa da chytit)
  if (d < plachost(0.9, 2.1, 3.5) && e.t <= 0) {
    if (e.unava < 3) { if (skocZabu(e, smerNa(e, hx, hz) + Math.PI + rnd(-0.8, 0.8), rnd(0.7, 1.1))) e.unava++; }
    else { e.t = 2.8; e.unava = 0; }
    return;
  }
  if (e.t <= 0) {
    const doma = Math.hypot(e.x - e.domov[0], e.z - e.domov[1]);
    if (Math.random() < 0.6) skocZabu(e, doma > 4 ? smerNa(e, ...e.domov) : rnd(0, 6.28), rnd(0.3, 0.7));
    else e.t = rnd(1.5, 4);
  }
}
function animZaba(e, dt) {
  const P = e.P, k = e.skok ? e.skok.t / e.skok.T : 0;
  const nat = e.skok ? Math.sin(Math.PI * Math.min(1, k * 1.15)) : 0;     // vystrete zadne nohy v lete
  for (const [m, s] of [['LZ', 1], ['PZ', -1]]) {
    P['noha_' + m].rotation.y = s * nat * 1.5; P['noha_' + m].rotation.x = nat * 0.25;
    P['holen_' + m].rotation.y = s * nat * 0.9;
  }
  P.noha_LP.rotation.x = P.noha_PP.rotation.x = nat * -0.8;
  P.trup.rotation.x = e.skok ? -0.45 + k * 0.85 : -0.1;
  const hrdlo = e.skok ? 0 : Math.max(0, Math.sin(casNow * 13 + e.ph)) * (Math.sin(casNow * 0.9 + e.ph) > 0.1 ? 1 : 0.15);   // kvakanie
  P.hrdlo.scale.setScalar(1 + hrdlo * 0.38);
  const noc = uNoc.value;
  for (const m of e.model.mat) if (m.name === 'koza') m.emissiveIntensity = noc * (1.15 + 0.3 * Math.sin(casNow * 2.4 + e.ph));
  if (e.ziara) e.ziara.material.opacity = e.mrtve ? 0 : noc * (0.55 + 0.15 * Math.sin(casNow * 2.4 + e.ph));
}

const AI = { sliepka: aiSliepka, leguan: aiLeguan, zaba: aiZaba };
const ANIM = { sliepka: animSliepka, leguan: animLeguan, prasa: animPrasa, zaba: animZaba };

// ---------- hlavna aktualizacia (vola zivocichy.js) ----------
export function aktualizujZvieratLov(dt, cas, hracPoz, vKanoe) {
  if (!skupina) return;
  casNow = cas;
  const hx = hracPoz.x, hz = hracPoz.z;
  // rychlost hraca (kvoli plasivosti)
  const v = Math.hypot(hx - hracRych.x, hz - hracRych.z) / Math.max(dt, 1e-3);
  hracRych.v = v > 30 ? 0 : tlm(hracRych.v, v, 8, dt); hracRych.x = hx; hracRych.z = hz;
  casKontroly -= dt;
  if (casKontroly <= 0 || v > 30) { casKontroly = 0.7; kontrolaSpawnu(hx, hz); }
  const zivy = !stavPreziti.mrtvy;
  for (let i = zvierata.length - 1; i >= 0; i--) {
    const e = zvierata[i], d = Math.hypot(e.x - hx, e.z - hz);
    e.g.visible = d < 95;
    if (e.kamen) e.kamen.visible = d < 120;
    if (e.odhod) {                                              // odhodenie hraca po naraze prasata
      const o = e.odhod; o.t -= dt;
      const nx = hracPoz.x + o.x * o.t * 3 * dt, nz = hracPoz.z + o.z * o.t * 3 * dt;
      if (vyskaTerenu(nx, nz) < vyskaTerenu(hracPoz.x, hracPoz.z) + 0.4) { hracPoz.x = nx; hracPoz.z = nz; }
      if (o.t <= 0) e.odhod = null;
    }
    if (e.mrtve) {                                              // padne na bok, po chvili sa vytrati
      e.smrt += dt;
      const k = Math.min(1, e.smrt / 0.45);
      e.y = Math.max(0, e.y - dt * 5);
      e.telo.rotation.z = e.bok * k * k * 1.5;
      e.telo.position.y = (e.druh === 'prasa' ? 0.28 : e.druh === 'sliepka' ? 0.12 : 0.03) * k;
      if (e.smrt > 2.6) e.g.scale.setScalar(Math.max(0.01, 1 - (e.smrt - 2.6) / 0.6));
      e.g.position.set(e.x, vyskaZeme(e) + e.y, e.z);
      if (e.smrt > 3.2) odstranZviera(e);
      continue;
    }
    if (e.druh !== 'zaba' && !e.let && !e.skok && vyskaTerenu(e.x, e.z) < priliv(casNow) + REZERVA(e.druh) - 0.3) {   // priliv zaliava breh: vystupi vyssie
      let best = 0, bh = -9;
      for (let k = 0; k < 8; k++) { const h = vyskaTerenu(e.x + Math.sin(k * 0.785) * 1.5, e.z + Math.cos(k * 0.785) * 1.5); if (h > bh) { bh = h; best = k * 0.785; } }
      e.x += Math.sin(best) * 1.4 * dt; e.z += Math.cos(best) * 1.4 * dt; e.hd = best;
    }
    if (e.horenie > 0) {                                        // zapalene ohnivym sipom: plamienky a postupne zranenie
      e.horenie -= dt;
      if ((e.horT = (e.horT ?? 0.5) - dt) <= 0) {
        e.horT = 0.5; e.hp -= 1.5; e.blik = 0.12; e.barT = 4; vykresliPruh(e);
        pustCastice(e.x, e.g.position.y + e.def.hit.y, e.z, 0xff7a20, 7, 1.4, 0.5, -2);
        if (e.hp <= 0) { zabi(e, e.x, e.z, {}); continue; }
      }
    }
    if (e.jed > 0) {                                            // otrava: zelene bublinky, zranenie po tikoch
      e.jed -= dt;
      if (Math.random() < dt * 9) pustCastice(e.x, e.g.position.y + e.def.hit.y + 0.15, e.z, STAVY.jed.farba, 1, 0.9, 0.9, -1.6);
      if ((e.jedT -= dt) <= 0) {
        e.jedT = STAVY.jed.perioda; e.hp -= STAVY.jed.dmg; e.barT = 5; vykresliPruh(e); e.bar.s.visible = e.hp > 0;
        pustCastice(e.x, e.g.position.y + e.def.hit.y, e.z, STAVY.jed.farba, 5, 1.4, 0.7, -1);
        if (e.hp <= 0) { zabi(e, e.x, e.z, {}); continue; }
      }
    }
    if (e.spi > 0 || e.lez > 0.01) {                            // spi: lezi na boku, Zzz, nehybe sa; po case sa sam zobudi
      if (e.spi > 0 && (e.spi -= dt) <= 0) zobud(e);
      e.lez = tlm(e.lez, e.spi > 0 ? 1 : 0, e.spi > 0 ? 7 : 9, dt);
      const k = e.lez, dych = e.spi > 0 ? Math.sin(casNow * 2.1 + e.ph) * 0.012 : 0;
      e.telo.rotation.z = e.bok * k * 1.45;
      e.telo.position.y = (e.druh === 'prasa' ? 0.28 : e.druh === 'sliepka' ? 0.12 : 0.03) * k + dych;
      e.g.position.set(e.x, vyskaZeme(e) + e.y, e.z);
      animujZzz(e.zzz, casNow, e.spi > 0, dt);
      tonuj(e);
      if (e.spi > 0 || e.lez > 0.01) continue;
      e.lez = 0; e.telo.rotation.z = 0; e.telo.position.y = 0;
    }
    if (e.zzz.visible) animujZzz(e.zzz, casNow, false, dt);
    if (d > 95) continue;                                       // daleko: nehybe sa
    const dtz = e.jed > 0 ? dt * STAVY.jed.spomalenie : dt;      // otraveny je pomalsi
    if (e.druh === 'prasa') aiPrasa(e, dtz, d, hracPoz, zivy && !vKanoe);
    else AI[e.druh](e, dtz, vKanoe || !zivy ? 99 : d, hx, hz);
    if (e.druh === 'prasa' && !vKanoe && zivy) {                // telo prasata neprechadza cez postavu
      const dx = e.x - hx, dz = e.z - hz, l = Math.hypot(dx, dz), f = dx * Math.sin(e.hd) + dz * Math.cos(e.hd);
      const min = f < 0 ? 1.05 : 0.7;                           // pred nim je hlava dalej od stredu
      if (l < min && l > 0.001) { e.x = hx + dx / l * min; e.z = hz + dz / l * min; }
    }
    ANIM[e.druh](e, dtz);
    // vyska a naklon podla terenu
    const zem = vyskaZeme(e);
    e.g.position.set(e.x, zem + e.y, e.z);
    e.g.rotation.y = e.hd;
    if (e.druh === 'prasa' || e.druh === 'leguan') {
      const fx = Math.sin(e.hd) * 0.5, fz = Math.cos(e.hd) * 0.5;
      const sk = Math.atan2(vyskaZeme(e, e.x - fx, e.z - fz) - vyskaZeme(e, e.x + fx, e.z + fz), 1);
      e.g.rotation.x = tlm(e.g.rotation.x, clamp(sk, -0.4, 0.4), 8, dt);
    }
    // bliknutie pri zasahu
    if (e.blik > 0) {
      e.blik -= dt;
      for (const m of e.model.mat) if (m.name !== 'koza' || e.druh !== 'zaba') m.emissive.setRGB(Math.max(0, e.blik) * 1.8, Math.max(0, e.blik) * 0.4, Math.max(0, e.blik) * 0.3);
    }
    tonuj(e);
    if (e.barT > 0) { e.barT -= dt; if (e.barT <= 0 && e.hp >= e.def.hp) e.bar.s.visible = false; }
    e.bar.s.visible = e.hp < e.def.hp && d < 25;
  }
  castice.aktualizuj(dt);
}
