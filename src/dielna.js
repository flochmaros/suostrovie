// Kovacska dielna predkov na Ohnivej hore: jedine miesto, kde sa spracuje zelezo. Terasy su v teréne
// (ostrovy/ohniva_hora.js, DIELNA), modely v dielna_model.js, cisla v obsah/dielna.js.
// 1) Oprava po castiach (E pri casti): stavidlo, kotol, formy, kovadlina. Dielna postupne ozije.
// 2) Tavba (E pri kazdom kroku): ruda do kotla -> paka stavidla (lava stecie, kotol sa rozzeravi) -> vyber formy
//    a sklop kotol (zelezo natecie do formy) -> vychladne, alebo ho ponor do vody -> na kovadline rucne vykuj (dielna_kovanie.js).
// Kym zije Lavovy obor (dielna_obor.js), dielna je mrtva. Okolie (spalenisko, lava do mora, dym): dielna_okolie.js.
// Vsetky animacie sa pocitaju zo stavu (faza + cas), takze po nacitani ulozenia pokracuju tam, kde skoncili.
import * as THREE from 'three';
import { vyskaTerenu, MENOVANE_OSTROVY } from './svet.js';
import { DIELNA, doDielne, zDielne } from './ostrovy/ohniva_hora.js';
import { CASTI, ZIAR, DAVKA, FORMY, MEC_PO, CAS } from './obsah/dielna.js';
import { modelDielne, lavaMaterial, stuha, hladina } from './dielna_model.js';
import { PREDMETY } from './obsah/predmety.js';
import { pocet, odober, pridaj, vykresli as vykresliInventar } from './inventar.js';
import { stlacene, spotrebuj } from './vstup.js';
import { odkry } from './hmla.js';
import { znacky, pridajZnacku } from './znacky.js';
import { vytvorCastice, MAPA_KRUH } from './castice.js';
import { tmaNoci } from './pocasie.js';
import { zvuky, lavaHukot } from './zvuk.js';
import { vytvorOkolie } from './dielna_okolie.js';
import { vytvorObor } from './dielna_obor.js';
import { vytvorKovanie, postupKovania } from './dielna_kovanie.js';
import { majaky } from './majak.js';

const MENA = Object.keys(CASTI);                       // stavidlo, kotol, formy, kovadlina
const VYSKA_CASTI = { stavidlo: 38, kotol: 30, formy: 23, kovadlina: 16 };
// miesta, kde sa da stlacit E: [t, s, vyska terasy, dosah]
const MIESTA = {
  stavidlo: [4.6, 94.4, 38, 2.8],
  kotol: [5.7, 106, 30, 2.9],
  formy: [0, 123.4, 23, 3.8],
  vana: [4.6, 137.1, 16, 2.1],
  kovadlina: [0, 137, 16, 2.6],
};
const FORMA_T = i => -3 + i * 1.5;                     // stred i-tej formy na stole
const FORMA_Y = 24.07, FORMA_S = 120.82;

// ---------- stav (uklada sa) ----------
const novy = () => ({
  o: {}, v: {}, ziar: false, znama: false, ruda: false, obor: false, vzal: false,   // obor = porazeny, vzal = korist vyzdvihnuta z lozka
  faza: 'prazdny', cas: 0, forma: null, kov: null,      // kov = { f: id formy, faza: tvar/ostrie/hotovo, b: body } (dielna_kovanie.js)
  vyber: 'hruda', vykovane: [], mec: false,
});
let st = novy();
let ctx = { oznam: () => {} }, d = null, panel = null, panelHtmlPosl = '';
let tok = { celo: 0, chvost: 0 };                      // tecuca lava za stavidlom (metre od brany)
const anim = { brana: 0, sklon: 0, opravy: {}, zhas: 0, srdce: 0 };
let oborPadolTeraz = false;                            // padol v tejto relacii (korist este lezi na zemi)
const HEART = 'srdce_strazcu_3';
const majak3 = () => majaky.find(m => m.def.strazcaV === 'dielna');
const srdceZije = () => !!st.o.stavidlo;               // jadro je v stavidle -> lava sa rozzeravi, runy svietia
// obor je porazeny: padol (majak to vidi), alebo hrac uz ma to, co sa da ziskat len z neho (stare ulozenia)
function oborPorazeny() {
  const m = majak3();
  if (!st.obor && (m?.porazeny || m?.lit || st.ziar || st.o.stavidlo || mamZiar() || pocet(HEART))) st.obor = true;
  if (st.obor && m) m.porazeny = true;                 // porazeny sa uz nevrati
  return st.obor;
}
// po nacitani hry bez koristi (lezala na zemi): da sa raz vyzdvihnut z lozka obra
function chybajucaKorist() {
  const m = majak3(), out = [];
  if (!st.obor || st.vzal || oborPadolTeraz) return out;
  if (!st.ziar && !mamZiar()) out.push('zerave_jadro');
  if (m && !m.lit && !m.vlozene[HEART] && !pocet(HEART)) out.push(HEART);
  return out;
}
const jeOpravene = c => !!st.o[c];
const vsetko = () => MENA.every(jeOpravene);
const forma = id => FORMY.find(f => f.id === id);
const mecOdomknuty = () => st.mec || st.vykovane.filter(id => id !== 'hruda').length >= MEC_PO;
const dostupneFormy = () => FORMY.filter(f => !f.zamknuta || mecOdomknuty());
const brana = () => st.faza === 'zohrieva' || st.faza === 'roztavene';
const meno = id => PREDMETY[id]?.meno ?? id;
const ikona = id => PREDMETY[id]?.ikona ?? '';

// =====================================================================================================
//  scena: model, lava, zelezo, svetla, castice
// =====================================================================================================
// cesty lavy [[t, y, s]]; kamenne zlaby k nim su v dielna.py
const PRUD_NADRZ = [[0, 42.75, 83.4], [0, 42.72, 84.8], [0, 42.2, 85.3], [0, 41, 85.65], [0, 39.5, 85.85]];
const PRUD_HLAVNY = [[0, 39.5, 88.5], [0, 39.1, 89.4], [0, 38.4, 90.1], [0, 38.22, 90.8], [0, 38.22, 98.4], [0, 38.1, 99.3], [0, 37, 99.7], [0, 34, 99.95], [0, 30.3, 100.1], [0, 30.22, 101], [0, 30.22, 102.3]];
const kruh = zn => Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI; return [zn * Math.sin(a) * 3.75, 30.2 + zn * 0.004, 106 - Math.cos(a) * 3.75]; });
const PRUD_BOK = [[-3.75, 30.23, 106], [-5, 30.23, 106.2], [-10, 30.23, 107.7], [-10, 30.22, 112.5], [-10, 30.1, 113.3], [-10, 28.8, 113.7], [-10, 25.5, 114], [-10, 23.3, 114.1],
  [-10, 23.22, 115], [-10, 23.22, 126.5], [-10, 23.1, 127.3], [-10, 21.8, 127.7], [-10, 18.5, 128], [-10, 16.3, 128.1], [-10, 16.22, 129], [-10, 16.22, 139.6]];
const KORYTO = [[0, 31.0, 108.75], [0, 30.91, 112.9], [0, 29.6, 113.6], [0, 24.81, 114.45], [0, 24.19, 119.25]];

// lava z krateru po svahu k hlave predka (kopiruje teren)
function potokZKrateru() {
  const body = [];
  for (let s = 30.5; s <= 82.5; s += 1.3) {
    const t = Math.sin(s * 0.16) * 2.2 * Math.min(1, (82.5 - s) / 14);
    let y = -99;
    for (const dt of [-1.4, 0, 1.4]) { const [x, z] = zDielne(t + dt, s); y = Math.max(y, vyskaTerenu(d.ox + x, d.oz + z)); }
    if (s > 76) y = THREE.MathUtils.lerp(y, 45.5, THREE.MathUtils.smoothstep(s, 76, 82.5));
    body.push([t, y + 0.55, s]);
  }
  return body;
}
function brehyPotoka(body) {                            // cierne balvany pozdlz lavoveho potoka
  const geo = new THREE.DodecahedronGeometry(1, 0), m = new THREE.MeshStandardMaterial({ color: 0x1e1815, roughness: 1, flatShading: true });
  const im = new THREE.InstancedMesh(geo, m, body.length * 2), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sk = new THREE.Vector3();
  let i = 0;
  for (const [t, y, s] of body) for (const str of [-1, 1]) {
    const r = 0.75 + ((i * 37) % 10) / 11;
    q.setFromEuler(e.set(i, i * 2.3, i * 0.7));
    im.setMatrixAt(i, M.compose(v.set(t + str * (2 + (i % 3) * 0.25), y - 0.35, s + (i % 5) * 0.2), q, sk.set(r, r * 0.75, r * 1.1)));
    i++;
  }
  im.castShadow = im.receiveShadow = true;
  return im;
}

function postav(scena) {
  const o = MENOVANE_OSTROVY.find(o => o.id === 'ohniva_hora');
  if (!o) return;
  const g = new THREE.Group(), model = modelDielne();
  g.position.set(o.x + DIELNA.cx, 0, o.z + DIELNA.cz);
  g.rotation.y = Math.atan2(DIELNA.ux, DIELNA.uz);      // lokalna os z = dolu svahom
  g.add(model.g);
  const [sx, sz] = zDielne(0, 114);
  d = { g, ...model, ox: o.x, oz: o.z, stred: { x: o.x + sx, z: o.z + sz } };
  scena.add(g);
  const cas = { value: 0 };
  d.cas = cas;
  const L = (opt) => lavaMaterial(cas, opt);

  // stale tecuca lava: potok z krateru, usta predka, hladina v nadrzi
  const potok = potokZKrateru();
  g.add(stuha(potok, (dd) => 2.8 + Math.sin(dd * 0.35) * 0.7, L({ rychlost: 0.35, hustota: 0.45 }), 1.3), brehyPotoka(potok));
  d.matNadrz = L({ rychlost: 1.2 });
  g.add(stuha(PRUD_NADRZ, 2.5, d.matNadrz, 0.3));
  const pool = new THREE.PlaneGeometry(9.1, 5.4, 6, 4).rotateX(-Math.PI / 2).translate(0, 39.52, 85.9);
  d.matPool = L({ rychlost: 0.18, hustota: 0.5 });
  g.add(hladina(pool, d.matPool));

  // lava za stavidlom (tecie, len ked je brana otvorena); offset = kolko metrov od brany sa usek zacina
  d.prudy = [];
  const prud = (body, sirka, offset) => {
    const s = stuha(body, sirka, L({ rychlost: 1 }), 0.35);
    g.add(s); s.visible = false;
    d.prudy.push({ s, offset });
    return offset + s.userData.dlzka;
  };
  const kruhOd = prud(PRUD_HLAVNY, dd => (dd < 2 ? 3 : 1.7), 0);
  prud(kruh(1), 1.55, kruhOd); const kKonc = prud(kruh(-1), 1.55, kruhOd);
  d.dlzkaTok = prud(PRUD_BOK, 1.25, kKonc - 5.9);

  // tavenina v kotli + kusy rudy
  const zeleznaL = () => L({ farby: [0x6a1a04, 0xff8a14, 0xffe49a], rychlost: 0.45, hustota: 1.3 });
  d.tavenina = hladina(new THREE.CircleGeometry(1.8, 28).rotateX(-Math.PI / 2), zeleznaL());
  d.tavenina.position.set(0, 32.7, 106); d.tavenina.visible = false; g.add(d.tavenina);
  d.rudaMat = new THREE.MeshStandardMaterial({ color: 0x9a4a1e, roughness: 0.85, metalness: 0.2, emissive: 0xff4a08, emissiveIntensity: 0, flatShading: true });
  d.ruda = new THREE.Group();
  for (let i = 0; i < 11; i++) {
    const k = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34 + (i % 3) * 0.1, 0), d.rudaMat);
    k.position.set(Math.sin(i * 2.4) * (0.25 + (i % 4) * 0.3), (i % 3) * 0.16, Math.cos(i * 2.4) * (0.25 + (i % 4) * 0.3)); k.rotation.set(i, i * 2, i);
    d.ruda.add(k);
  }
  d.ruda.position.set(0, 32.4, 106); d.ruda.visible = false; g.add(d.ruda);

  // tekute zelezo: koryto + zliabok k vybranej forme (stuhy sa postavia pre kazdu formu raz)
  d.korytoMat = zeleznaL(); d.korytoMat.userData.u.uRych.value = 2.2;
  d.prudZeleza = {};
  FORMY.forEach((f, i) => {
    const s = stuha([...KORYTO, [FORMA_T(i) * 0.5, 24.19, 119.25], [FORMA_T(i), 24.19, 119.27], [FORMA_T(i), 24.15, FORMA_S - 0.55]], 0.42, d.korytoMat, 0.25);
    s.visible = false; g.add(s); d.prudZeleza[f.id] = s;
  });

  // odliatky: tvar z modelu + vlastny material, ktory podla teploty ziari alebo tmavne
  d.tvary = {};
  for (const f of FORMY) {
    const vzor = d.uzly['tvar_' + f.id];
    if (!vzor) continue;
    vzor.visible = false;
    const mat = new THREE.MeshStandardMaterial({ color: 0x59606a, roughness: 0.45, metalness: 0.5, emissive: 0xff7a14, emissiveIntensity: 3 });
    const kus = vzor.clone(true); kus.visible = true; kus.position.set(0, 0, 0);
    kus.traverse(m => { if (m.isMesh) m.material = mat; });
    d.tvary[f.id] = { vzor: kus, mat, stred: vzor.position.clone() };
  }
  const kopia = (id) => { const t = d.tvary[id], k = t.vzor.clone(true), m = t.mat.clone(); k.traverse(x => { if (x.isMesh) x.material = m; }); return { k, m }; };
  d.vForme = {}; d.nesene = {}; d.naKovadline = {};
  FORMY.forEach((f, i) => {
    if (!d.tvary[f.id]) return;
    const a = kopia(f.id); a.k.position.set(FORMA_T(i), FORMA_Y, FORMA_S); a.k.visible = false; g.add(a.k); d.vForme[f.id] = a;
    const b = kopia(f.id); b.k.visible = false; scena.add(b.k); d.nesene[f.id] = b;
    const c = kopia(f.id); c.k.position.set(0.05, 17.56, 134.5); c.k.rotation.y = Math.PI / 2; c.k.scale.setScalar(0.85); c.k.visible = false; g.add(c.k); d.naKovadline[f.id] = c;
  });

  // voda v korytku (po oprave kovadliny)
  d.voda = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 2.4).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2c6f7a, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.85 }));
  d.voda.position.set(4.6, 16.74, 134.5); g.add(d.voda);

  // makke ziary (viditelne z mora, hlavne v noci): usta predka, kotol, komin, potok z krateru
  d.ziary = [[0, 41, 87, 20, 'nadrz'], [0, 33, 106, 17, 'kotol'], [-16.5, 58.4, 87, 12, 'komin'], [16.5, 55.4, 87, 12, 'komin'],
    ...potok.filter((_, i) => i % 9 === 4).map(([t, y, s]) => [t, y + 1, s, 15, 'potok'])].map(([t, y, s, v, druh]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: MAPA_KRUH, color: 0xff5a14, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sp.position.set(t, y, s); sp.scale.set(v, v, 1); g.add(sp);
    return { sp, druh };
  });

  // dve svetla su v scene stale (menia len silu), aby sa pri zapnuti neprekompilovali shadery
  d.svetlo = new THREE.PointLight(0xff7420, 0, 34, 1.7);
  d.svetlo2 = new THREE.PointLight(0xffa850, 0, 22, 1.8);
  scena.add(d.svetlo, d.svetlo2);

  d.okolie = vytvorOkolie(scena, g, cas, o.x, o.z);
  d.obor = vytvorObor(scena, g, { ox: o.x, oz: o.z, ctx });

  d.iskry = vytvorCastice(scena, { pocet: 420, velkost: 0.13, aditivne: true, jas: 3.2 });
  d.dym = vytvorCastice(scena, { pocet: 260, velkost: 2.6, nepriehladnost: 0.32 });
  d.prach = vytvorCastice(scena, { pocet: 300, velkost: 0.9, nepriehladnost: 0.5 });
  d.kovanie = vytvorKovanie(g, { obrobky: d.naKovadline, ctx: { get hrac() { return ctx.hrac; }, get kam() { return ctx.kam; }, oznam: t => ctx.oznam(t) }, teploMat: teplo,
    iskry: (t, y, s, n, sila) => { iskry(t, y, s, n, sila); if (n > 20) anim.zablesk = 0.55; } });
}

const tmpV = new THREE.Vector3();
const svet = (t, y, s) => d.g.localToWorld(tmpV.set(t, y, s));
const nahoda = k => (Math.random() - 0.5) * k;
function iskry(t, y, s, n, sila = 3, farba = 0xffa030) {
  const p = svet(t, y, s);
  for (let i = 0; i < n; i++) d.iskry.vypust(p.x + nahoda(0.3), p.y, p.z + nahoda(0.3), nahoda(sila), Math.random() * sila * 1.2 + 0.5, nahoda(sila), Math.random() < 0.35 ? 0xffe080 : farba, 0.35 + Math.random() * 0.7, 9);
}
function para(t, y, s, n, farba = 0xe8eef2, rozptyl = 0.7) {
  const p = svet(t, y, s);
  for (let i = 0; i < n; i++) d.dym.vypust(p.x + nahoda(rozptyl), p.y + Math.random() * 0.3, p.z + nahoda(rozptyl), nahoda(0.8), 1.2 + Math.random() * 1.6, nahoda(0.8), farba, 1 + Math.random() * 1.4, -0.3);
}
function prach(t, y, s, n, rx, rz) {
  const p = svet(t, y, s);
  for (let i = 0; i < n; i++) d.prach.vypust(p.x + nahoda(rx), p.y + Math.random() * 1.5, p.z + nahoda(rz), nahoda(2.5), Math.random() * 1.8, nahoda(2.5), 0x8c8074, 0.7 + Math.random() * 1.3, 0.8);
}
const hlasitost = (hrac, t, s) => { const p = svet(t, hrac.y, s); return THREE.MathUtils.clamp(1.25 - Math.hypot(p.x - hrac.x, p.z - hrac.z) / 40, 0, 1); };

// =====================================================================================================
//  mapa, ruda, init
// =====================================================================================================
export function initDielnu(scena, c) {
  ctx = { ...ctx, ...c };
  postav(scena);
  panel = document.createElement('div');
  panel.id = 'dielna-panel';
  document.body.appendChild(panel);
  addEventListener('odhal-pec', () => {
    zakresli();
    ctx.oznam('🗺 K listu je pripnutý útržok mapy – dielňu predkov máš na mape (N)');
  });
}
// odkryje okolie dielne na mape a prida znacku (len raz; hrac si ju moze zmazat)
function zakresli() {
  if (st.znama || !d) return;
  st.znama = true;
  odkry(d.stred.x, d.stred.z, 190);
  if (!znacky.some(m => m.t === 'pec')) pridajZnacku({ x: d.stred.x, z: d.stred.z, t: 'pec', n: 'Dielňa predkov' });
}
// stare ulozenia: znacka "Pec predkov" ukazovala na malu pec pri prieduchu -> presun ju na dielnu
export function opravZnacku() {
  if (!d) return;
  for (const m of znacky) if (m.t === 'pec' && m.n === 'Pec predkov') { m.n = 'Dielňa predkov'; m.x = d.stred.x; m.z = d.stred.z; odkry(m.x, m.z, 190); }
}
export function prvaRuda() {
  if (st.ruda) return;
  st.ruda = true;
  ctx.oznam('Ťažká hrdzavá hruda… v obyčajnom ohni sa neroztaví.');
}

// =====================================================================================================
//  akcie (E)
// =====================================================================================================
const chyba = c => CASTI[c].potreby.filter(([id, n]) => (st.v[c]?.[id] || 0) < n);
const mamZiar = () => ZIAR.find(id => pocet(id) > 0);

function opravuj(c) {
  if (c === 'stavidlo' && !oborPorazeny()) { d?.obor.zobud(); return; }
  const v = st.v[c] ||= {}, vlozil = [];
  for (const [id, n] of chyba(c)) {
    const k = Math.min(pocet(id), n - (v[id] || 0));
    if (k > 0) { odober(id, k); v[id] = (v[id] || 0) + k; vlozil.push(`${k}× ${ikona(id)}`); }
  }
  if (vlozil.length) { vykresliInventar(); zvuky.uder('kamen'); ctx.oznam(`Vložené: ${vlozil.join(' ')}`); }
  if (chyba(c).length) { if (!vlozil.length) ctx.oznam('Nemáš nič z potrebných vecí'); return; }
  if (CASTI[c].ziar && !st.ziar) {
    const z = mamZiar();
    if (!z) { ctx.oznam('Stavidlo je zavalené a studené. Potrebuje žiar, aký nosí len strážca hory.'); return; }
    st.ziar = true;
    ctx.oznam(`🔥 Runy si vzali len iskru – ${meno(z)} ti ostáva.`);
  }
  st.o[c] = 1;
  anim.opravy[c] = 0;                                   // animacia: sut sa prepadne, nova cast vystupi zo zeme
  zvuky.oprava();
  ctx.kam?.zatras(0.04);
  ctx.hrac?.zdvihni();
  ctx.oznam(`🛠 Opravené: ${CASTI[c].meno}`);
  if (c === 'stavidlo') { anim.srdce = 1; setTimeout(() => { zvuky.majak(); ctx.kam?.zatras(0.07); ctx.oznam('❤️‍🔥 Srdce dielne sa vrátilo – láva sa rozžeravila!'); }, 1400); }
  if (vsetko()) setTimeout(() => { zvuky.majak(); ctx.oznam('🔥 Dielňa predkov ožila!'); }, CAS.oprava * 1000);
}

function vlozRudu() {
  const [id, n] = DAVKA;
  if (pocet(id) < n) { ctx.oznam(`Do kotla treba ${n}× ${ikona(id)} ${meno(id)}`); return; }
  odober(id, n); vykresliInventar();
  st.faza = 'ruda'; st.cas = 0;
  ctx.hrac?.zdvihni(); zvuky.rudaDoKotla();
  ctx.oznam('Ruda zarachotila v kotli. Teraz otvor stavidlo – páka je na hornej terase.');
}
function otvorStavidlo() {
  st.faza = 'zohrieva'; st.cas = 0;
  tok = { celo: 0, chvost: 0 };
  ctx.hrac?.zdvihni(); zvuky.stavidlo(); ctx.kam?.zatras(0.035);
  ctx.oznam('⛓ Stavidlo sa dvíha – láva steká ku kotlu!');
}
function nalej() {
  const f = dostupneFormy().find(f => f.id === st.vyber) || FORMY[0];
  st.faza = 'liatie'; st.cas = 0; st.forma = f.id;
  ctx.hrac?.zdvihni(); zvuky.stavidlo(); zvuky.liatie(CAS.liatie - 2);
  ctx.oznam(`Kotol sa sklápa – železo tečie do formy: ${f.meno}`);
}
function daj(f) {                                        // hotovy polotovar do batohu
  if (pridaj(f.odliatok, 1)) { ctx.oznam('Batoh je plný – uvoľni miesto'); return false; }
  vykresliInventar(); zvuky.zober(); ctx.hrac?.zdvihni();
  st.faza = 'prazdny'; st.forma = null; st.cas = 0;
  ctx.oznam(`+1 ${ikona(f.odliatok)} ${meno(f.odliatok)} – vykuj ho na kovadline (spodná terasa)`);
  return true;
}
const odliatkyVBatohu = () => FORMY.filter(f => pocet(f.odliatok) > 0);
function kuj(f) {
  const chybaR = f.rukovat.filter(([id, n]) => pocet(id) < n);
  if (chybaR.length) { ctx.oznam(`Na rukoväť chýba: ${chybaR.map(([id, n]) => `${n - pocet(id)}× ${ikona(id)} ${meno(id)}`).join(', ')}`); return; }
  odober(f.odliatok, 1);
  for (const [id, n] of f.rukovat) odober(id, n);
  vykresliInventar();
  st.kov = { f: f.id, faza: 'tvar', b: 0 };
  d.kovanie.zacni(st.kov);
}
function vezmiVykovane() {
  const f = forma(st.kov.f);
  if (pridaj(f.vysledok, 1)) { ctx.oznam('Batoh je plný – uvoľni miesto'); return; }
  const bolMec = mecOdomknuty();
  st.kov = null;
  if (!st.vykovane.includes(f.id)) st.vykovane.push(f.id);
  vykresliInventar(); zvuky.cink(); ctx.hrac?.zdvihni();
  ctx.oznam(`⚒ Hotovo: ${ikona(f.vysledok)} ${meno(f.vysledok)}`);
  dispatchEvent(new CustomEvent('vyrobene', { detail: { id: f.vysledok, vysledok: [f.vysledok, 1] } }));   // dennik uloh
  if (!bolMec && mecOdomknuty()) setTimeout(() => { zvuky.objav(); ctx.oznam('💡 Predkovia ti zverili aj formu na meč!'); }, 900);
}

// co spravi E na danom mieste: { text, akcia?, html? } alebo null
function ponuka(kde) {
  const E = '<kbd>E</kbd> ';
  const cast = kde === 'vana' ? 'kovadlina' : kde;
  const korist = kde === 'stavidlo' ? chybajucaKorist() : [];
  if (korist.length) return { text: E + `prehrabať lôžko obra: ${korist.map(meno).join(', ')}`, akcia: () => {
    for (const id of korist) if (pridaj(id, 1)) { ctx.oznam('Batoh je plný – uvoľni miesto'); return; }
    st.vzal = true; vykresliInventar(); zvuky.zober(); ctx.oznam(`+ ${korist.map(id => `${ikona(id)} ${meno(id)}`).join(' ')}`);
  } };
  if (kde === 'stavidlo' && !jeOpravene(kde) && !oborPorazeny()) {
    if (d.obor.faza() !== 'spi') return null;
    return { text: E + 'opraviť: Stavidlo', akcia: () => opravuj(kde), html: '<h4>Stavidlo – zrúcanina</h4><p>V lávovej nádrži nad stavidlom ktosi spí. Predkovia strážcu hory spútali a jeho žeravé srdce bolo ohňom dielne. Kým žije, dielňa je mŕtva.</p><small>Poraz ho a jeho jadro vráť do stavidla.</small>' };
  }
  if (!jeOpravene(cast)) {
    if (kde === 'vana') return null;
    const c = CASTI[kde];
    const riadky = c.potreby.map(([id, n]) => {
      const v = st.v[kde]?.[id] || 0, ok = v >= n;
      return `<div class="${ok ? 'ok' : 'nie'}">${ok ? '✔' : '✖'} ${ikona(id)} ${meno(id)}: <b>${v}/${n}</b>${ok ? '' : ` <span>(máš ${pocet(id)})</span>`}</div>`;
    }).join('') + (c.ziar ? `<div class="${st.ziar || mamZiar() ? 'ok' : 'nie'}">${st.ziar || mamZiar() ? '✔' : '✖'} ${ikona('zerave_jadro')} Žiar strážcu hory</div>` : '');
    return { text: E + `opraviť: ${c.meno}`, akcia: () => opravuj(kde), html: `<h4>${c.meno} – zrúcanina</h4><p>${c.popis}</p>${riadky}<small>E – vložiť materiály z batohu · opravené ${MENA.filter(jeOpravene).length}/4</small>` };
  }
  if (anim.opravy[cast] !== undefined) return null;
  const treba = ['stavidlo', 'kotol', 'formy'].filter(c => !jeOpravene(c)).map(c => CASTI[c].meno.toLowerCase());
  const pct = () => Math.min(99, Math.floor(st.cas / CAS.tavenie * 100));
  if (kde === 'kotol') {
    if (treba.length) return { text: `Kotol je opravený, ale dielňa ešte nie je celá (chýba: ${treba.join(', ')})` };
    if (st.faza === 'prazdny') {
      const [id, n] = DAVKA;
      return { text: E + `vložiť rudu do kotla (${n}× ${meno(id)}, máš ${pocet(id)})`, akcia: vlozRudu };
    }
    if (st.faza === 'ruda') return { text: 'Ruda čaká v kotli – potiahni páku stavidla na hornej terase' };
    if (st.faza === 'zohrieva') return { text: `Kotol sa rozžeravuje… ${pct()} %` };
    if (st.faza === 'roztavene') return { text: 'Železo je roztavené! Choď k formám o terasu nižšie' };
    return null;
  }
  if (kde === 'stavidlo') {
    if (st.faza === 'ruda' && !treba.length) return { text: E + 'potiahnuť páku – otvoriť stavidlo', akcia: otvorStavidlo };
    if (st.faza === 'zohrieva') return { text: `Láva obteká kotol… ${pct()} %` };
    if (st.faza === 'roztavene') return { text: 'Železo je roztavené – nalej ho do formy (E pri formách)' };
    return { text: treba.length ? `Stavidlo je v poriadku. Ešte treba opraviť: ${treba.join(', ')}` : 'Stavidlo drží lávu v nádrži. Najprv vlož rudu do kotla.' };
  }
  if (kde === 'formy') {
    const f = forma(st.forma);
    if (st.faza === 'roztavene') {
      const zoz = dostupneFormy();
      if (!zoz.some(x => x.id === st.vyber)) st.vyber = 'hruda';
      if (stlacene('KeyQ')) { st.vyber = zoz[(zoz.findIndex(x => x.id === st.vyber) + 1) % zoz.length].id; zvuky.drzanie(0.4); }
      const html = '<h4>Vyber formu</h4>' + FORMY.map(x => {
        const zamk = x.zamknuta && !mecOdomknuty();
        const ruk = x.rukovat.length ? 'rukoväť: ' + x.rukovat.map(([id, n]) => `${n}× ${ikona(id)}`).join(' ') : 'surovina';
        return `<div class="forma${x.id === st.vyber ? ' vybrana' : ''}${zamk ? ' zamknuta' : ''}">${zamk ? '🔒' : ikona(x.vysledok)} <b>${zamk ? '???' : x.meno}</b><span>${zamk ? `najprv vykuj ${MEC_PO} rôzne nástroje` : ruk}</span></div>`;
      }).join('') + '<small>Q – iná forma · E – sklopiť kotol a naliať</small>';
      return { text: E + `sklopiť kotol a naliať: ${forma(st.vyber).meno} · <kbd>Q</kbd> iná forma`, akcia: nalej, html };
    }
    if (st.faza === 'liatie') return { text: 'Železo tečie do formy…' };
    if (st.faza === 'chladne' && !jeOpravene('kovadlina')) return { text: `Odliatok chladne vo forme… ${Math.ceil(CAS.chladnutie - st.cas)} s` };
    if (st.faza === 'chladne') return { text: E + `vytiahnuť žeravý odliatok a ponoriť ho do korýtka (alebo počkať ${Math.ceil(CAS.chladnutie - st.cas)} s)`, akcia: () => { st.faza = 'nesie'; zvuky.syc(); ctx.hrac?.zdvihni(); ctx.oznam('Nesieš žeravý odliatok v kliešťach – korýtko s vodou je pri kovadline'); } };
    if (st.faza === 'stuhnute') return { text: E + `vybrať odliatok: ${f.meno}`, akcia: () => daj(f) };
    if (st.faza === 'ruda' || st.faza === 'zohrieva') return { text: 'Formy sú pripravené – počkaj, kým sa ruda roztaví' };
    if (st.faza === 'nesie' || st.faza === 'vana') return { text: 'Ochlaď odliatok v korýtku s vodou pri kovadline' };
    return { text: 'Formy predkov. Tavba sa začína rudou v kotli.' };
  }
  if (kde === 'vana') {
    if (st.faza === 'nesie') return { text: E + 'ponoriť odliatok do vody', akcia: () => { st.faza = 'vana'; st.cas = 0; zvuky.kalenie(); ctx.hrac?.zdvihni(); } };
    if (st.faza === 'vana') return { text: 'Voda syčí a vrie…' };
    return null;
  }
  // kovadlina
  if (st.kov) {
    if (st.kov.faza !== 'hotovo') return { text: E + `pokračovať v kovaní: ${meno(forma(st.kov.f).vysledok)}`, akcia: () => d.kovanie.zacni(st.kov) };
    return { text: E + `zobrať: ${meno(forma(st.kov.f).vysledok)}`, akcia: vezmiVykovane };
  }
  const mam = odliatkyVBatohu();
  if (!mam.length) return { text: st.faza === 'nesie' ? 'Žeravý odliatok najprv ochlaď v korýtku vedľa' : 'Kovadlina predkov – prines sem vychladnutý odliatok' };
  const f = mam[0];
  const ruk = f.rukovat.length ? ' + ' + f.rukovat.map(([id, n]) => `${n}× ${meno(id)}`).join(', ') : '';
  return { text: E + `ručne vykovať: ${meno(f.vysledok)}${ruk}`, akcia: () => kuj(f) };
}

// =====================================================================================================
//  animacie
// =====================================================================================================
const SMOOTH = THREE.MathUtils.smoothstep;
const blizit = (a, b, krok) => (a < b ? Math.min(b, a + krok) : Math.max(b, a - krok));
let casIskier = 0;

function ukazCasti(dt) {
  for (const c of MENA) {
    const cele = d.uzly[c + '_cele'], zruc = d.uzly[c + '_zrucanina'];
    if (!cele || !zruc) continue;
    let k = anim.opravy[c];
    if (k !== undefined) {
      k = anim.opravy[c] = k + dt / CAS.oprava;
      const ml = MIESTA[c];
      if (Math.random() < 0.8) prach(0, VYSKA_CASTI[c] + 0.2, ml[1] - 3, 5, 7, 4);
      if (k >= 1) { delete anim.opravy[c]; k = undefined; zvuky.pad(); iskry(0, VYSKA_CASTI[c] + 2, ml[1] - 3, 50, 5, 0xffb040); }
    }
    if (k === undefined) {
      cele.visible = jeOpravene(c); zruc.visible = !jeOpravene(c);
      cele.position.y = cele.userData.y ?? (cele.userData.y = cele.position.y);
      zruc.position.y = zruc.userData.y ?? (zruc.userData.y = zruc.position.y);
    } else {                                             // sut sa prepadava, nova cast sa sklada zdola
      cele.userData.y ??= cele.position.y; zruc.userData.y ??= zruc.position.y;
      zruc.visible = k < 0.6; cele.visible = k > 0.25;
      zruc.position.y = zruc.userData.y - SMOOTH(k, 0.05, 0.6) * 3;
      cele.position.y = cele.userData.y - (1 - SMOOTH(k, 0.25, 0.95)) * 4;
    }
  }
}

function aktualizujTok(dt) {
  const otvorene = anim.brana > 0.35;
  if (otvorene) { tok.chvost = 0; tok.celo = Math.min(d.dlzkaTok + 2, tok.celo + dt * 13); }
  else if (tok.celo > 0) {                               // po zatvoreni lava dotecie: chvost dobieha celo
    tok.chvost += dt * 16;
    if (tok.chvost > tok.celo) tok = { celo: 0, chvost: 0 };
  }
  for (const p of d.prudy) {
    p.s.visible = tok.celo > p.offset && tok.chvost < p.offset + p.s.userData.dlzka;
    const u = p.s.material.userData.u;
    u.uCelo.value = tok.celo - p.offset; u.uChvost.value = tok.chvost - p.offset;
  }
}

// teplota odliatku 1 = biele ziarenie, 0 = studeny sivy kov
function teplo(mat, k) {
  mat.emissiveIntensity = 0.02 + 3.4 * k * k;
  mat.emissive.setRGB(1, 0.06 + 0.5 * k * k, 0.01 + 0.12 * k ** 4);
}

function animujTavbu(dt, hrac) {
  const f = st.faza;
  anim.brana = blizit(anim.brana, brana() ? 1 : 0, dt / 1.6);
  const bu = d.uzly.brana, pa = d.uzly.paka_stavidla;
  if (bu) { bu.userData.y ??= bu.position.y; bu.position.y = bu.userData.y + SMOOTH(anim.brana, 0, 1) * 2.75; }
  if (pa) pa.rotation.x = -0.55 + SMOOTH(anim.brana, 0, 0.5) * 1.1;
  if (anim.brana > 0.02 && anim.brana < 0.98 && Math.random() < 0.5) prach(0, 40.5, 89.5, 2, 4, 0.6);
  aktualizujTok(dt);

  // sklon kotla pocas liatia: 0-1.4 s sklapa, drzi, na konci sa vrati
  const sklon = f === 'liatie' ? SMOOTH(st.cas, 0.1, 1.5) * (1 - SMOOTH(st.cas, CAS.liatie - 1.4, CAS.liatie)) : 0;
  anim.sklon = blizit(anim.sklon, sklon, dt * 1.2);
  const kt = d.uzly.kotol_tavny, ko = d.uzly.koleso;
  if (kt) kt.rotation.x = anim.sklon * 0.6;
  if (ko) ko.rotation.x = anim.sklon * 7;

  // ruda a tavenina v kotli
  const zoh = f === 'zohrieva' ? Math.min(1, st.cas / CAS.tavenie) : f === 'roztavene' ? 1 : f === 'liatie' ? 1 - SMOOTH(st.cas, 3, CAS.liatie) : 0;
  anim.zhas = blizit(anim.zhas, zoh, dt * 0.25);
  d.ruda.visible = f === 'ruda' || (f === 'zohrieva' && zoh < 0.85);
  d.ruda.position.y = 32.45 - (f === 'zohrieva' ? SMOOTH(zoh, 0.35, 0.85) * 0.75 : 0);
  d.rudaMat.emissiveIntensity = f === 'zohrieva' ? zoh * zoh * 3.2 : 0;
  const naliate = f === 'liatie' ? SMOOTH(st.cas, 1.2, CAS.liatie - 1.4) : 0;
  d.tavenina.visible = (f === 'zohrieva' && zoh > 0.45) || f === 'roztavene' || (f === 'liatie' && naliate < 0.97);
  d.tavenina.position.y = 32.2 + (f === 'zohrieva' ? SMOOTH(zoh, 0.45, 1) * 0.5 : 0.5 - naliate * 0.5);
  d.tavenina.scale.setScalar((f === 'zohrieva' ? 0.7 + 0.3 * SMOOTH(zoh, 0.45, 1) : 1 - naliate * 0.55));
  const zk = d.mat.zar_kotol;
  if (zk) zk.emissiveIntensity = 0.04 + anim.zhas * 3.4;

  // prud zeleza: celo tecie korytom od 0.9 s, chvost odtecie na konci
  for (const [id, s] of Object.entries(d.prudZeleza)) {
    s.visible = f === 'liatie' && id === st.forma && st.cas > 0.9;
    if (!s.visible) continue;
    const L = s.userData.dlzka, u = d.korytoMat.userData.u;
    u.uCelo.value = (st.cas - 0.9) * 11;
    u.uChvost.value = Math.max(-1, (st.cas - (CAS.liatie - 1.9)) * L / 1.4);
    if (u.uCelo.value > L && st.cas < CAS.liatie - 1) {
      const i = FORMY.findIndex(x => x.id === id);
      if (Math.random() < dt * 30) iskry(FORMA_T(i), 24.25, FORMA_S - 0.4, 3, 2.2);
    }
  }
  // odliatok vo forme
  for (const [id, k] of Object.entries(d.vForme)) {
    const tu = id === st.forma && (f === 'liatie' || f === 'chladne' || f === 'stuhnute');
    const plni = f === 'liatie' ? SMOOTH(st.cas, 2.4, CAS.liatie - 0.8) : 1;
    k.k.visible = tu && plni > 0.02;
    if (!k.k.visible) continue;
    k.k.scale.set(0.55 + 0.45 * plni, 0.15 + 0.85 * plni, 0.55 + 0.45 * plni);
    const t = f === 'liatie' ? 1 : f === 'chladne' ? 1 - st.cas / CAS.chladnutie : 0;
    teplo(k.m, t);
    if (f === 'chladne' && t > 0.4 && Math.random() < dt * 2.5) para(FORMA_T(FORMY.findIndex(x => x.id === id)), 24.25, FORMA_S, 1, 0x6a625c, 0.4);
  }
  // nesený zeravy odliatok pred postavou
  for (const [id, k] of Object.entries(d.nesene)) {
    k.k.visible = (f === 'nesie' && id === st.forma) || (f === 'vana' && id === st.forma);
    if (!k.k.visible) continue;
    if (f === 'nesie') {
      const sm = ctx.hrac?.smer ?? 0;
      k.k.position.set(hrac.x - Math.sin(sm) * 0.75, hrac.y + 1.05, hrac.z - Math.cos(sm) * 0.75);
      k.k.rotation.set(0.15, sm, 0); k.k.scale.setScalar(0.6);
      teplo(k.m, Math.max(0.45, 1 - st.cas / CAS.chladnutie));
      if (Math.random() < dt * 4) d.iskry.vypust(k.k.position.x, k.k.position.y, k.k.position.z, nahoda(0.6), Math.random(), nahoda(0.6), 0xff8020, 0.5, 6);
    } else {
      const u = Math.min(1, st.cas / CAS.vana);
      const p = svet(4.6, 17.35 - SMOOTH(u, 0, 0.3) * 0.75, 134.5);
      k.k.position.copy(p); k.k.rotation.set(0, d.g.rotation.y, 0); k.k.scale.setScalar(0.65);
      teplo(k.m, Math.max(0, 0.7 - u));
      if (u > 0.2 && Math.random() < dt * 60 * (1.1 - u)) { const q = svet(4.6, 16.85, 134.5); for (let i = 0; i < 2; i++) d.prach.vypust(q.x + nahoda(0.9), q.y, q.z + nahoda(1.6), nahoda(0.5), 1 + Math.random() * 1.5, nahoda(0.5), 0xdfe8ea, 0.6 + Math.random(), -0.4); }
    }
  }
  d.voda.visible = jeOpravene('kovadlina') && anim.opravy.kovadlina === undefined;
  d.voda.position.y = 16.74 + (f === 'vana' ? Math.sin(st.cas * 38) * 0.025 : Math.sin(d.cas.value * 1.3) * 0.006);
}

// obrobok na kovadline; pocas rucneho kovania mu polohu a teplo riadi dielna_kovanie.js
// buchar predkov je pri tom zdvihnuty, aby nezavadzal
function animujKovanie(dt) {
  const kuje = d.kovanie.aktivne(), kl = d.uzly.kladivo;
  if (kl) kl.rotation.z = THREE.MathUtils.damp(kl.rotation.z, kuje ? 1.15 : 0.42, 6, dt);
  for (const [id, k] of Object.entries(d.naKovadline)) {
    k.k.visible = !!st.kov && id === st.kov.f;
    if (!k.k.visible) continue;
    const p = postupKovania(st.kov);                           // hruby odliatok sa stencuje do tvaru
    k.k.scale.set(0.85 * (0.82 + 0.18 * p), 0.85 * (2.7 - 1.7 * p), 0.85 * (0.82 + 0.18 * p));
    if (!kuje) { k.k.position.set(0.05, 17.56, 134.5); teplo(k.m, 0.05); }
  }
}

function animujSvetla(dt, t) {
  // runy: na zrucanine tlmene, po oprave casti sa rozhoria
  for (const c of MENA) {
    const m = d.mat['runa_' + c];
    if (!m) continue;
    // bez srdca (obor / jadro v stavidle) runy opravenych casti len slabo tlejú
    const ciel = !jeOpravene(c) ? 0.02 : !srdceZije() ? 0.09 : 0.75 + (brana() ? 0.45 : 0) + Math.sin(t * 1.7 + MENA.indexOf(c) * 2) * 0.22 + anim.srdce * 3.5;
    m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, ciel, anim.srdce > 0.05 ? 5 : 1.4, dt);
  }
  if (d.mat.oci) d.mat.oci.emissiveIntensity = THREE.MathUtils.damp(d.mat.oci.emissiveIntensity, vsetko() ? 4 + Math.sin(t * 2.2) : 0.15, 0.9, dt);
  if (d.mat.zar_komin) d.mat.zar_komin.emissiveIntensity = THREE.MathUtils.damp(d.mat.zar_komin.emissiveIntensity, brana() || st.faza === 'liatie' ? 5 : vsetko() ? 2 : 0.2, 0.8, dt);

  const mih = 0.88 + 0.12 * Math.sin(t * 13) * Math.sin(t * 7.3);
  anim.srdce = Math.max(0, anim.srdce - dt / 4.5);
  // lava v nadrzi: lozko obra zeravi, po jeho pade chladne do kory, so srdcom v stavidle sa naplno rozhori
  const jas = srdceZije() ? 1 + anim.srdce * 0.7 : st.obor ? 0.28 : 0.72;
  for (const mm of [d.matPool, d.matNadrz]) mm.userData.u.uJas.value = THREE.MathUtils.damp(mm.userData.u.uJas.value, jas, 1.1, dt);
  const noc = tmaNoci(), kam = ctx.kamera?.position;
  for (const z of d.ziary) {
    const sila = z.druh === 'kotol' ? anim.zhas : z.druh === 'komin' ? (brana() || st.faza === 'liatie' ? 1 : vsetko() ? 0.4 : 0) : z.druh === 'potok' ? 0.6 : 0.7;
    // zblizka by ziara zalala obraz, preto naplno az z dialky
    const daleko = kam ? SMOOTH(kam.distanceTo(z.sp.getWorldPosition(tmpV)), 25, 130) : 1;
    z.sp.material.opacity = sila * (0.07 + 0.5 * noc) * (0.12 + 0.88 * daleko) * mih;
  }
  // hlavne svetlo: pri nadrzi, po otvoreni stavidla sa presunie ku kotlu
  const kuKotlu = Math.max(anim.zhas, Math.min(1, tok.celo / 22) * (tok.celo > 0 ? 1 : 0));
  d.svetlo.position.copy(svet(0, THREE.MathUtils.lerp(42.5, 35, kuKotlu), THREE.MathUtils.lerp(90.5, 107, kuKotlu)));
  d.svetlo.intensity = ((srdceZije() ? 45 : st.obor ? 12 : 30) + kuKotlu * 130 + anim.srdce * 120) * mih;
  // pracovne svetlo: liatie (formy) alebo kovanie
  anim.zablesk = Math.max(0, (anim.zablesk || 0) - dt * 5);
  const kuje = d.kovanie.aktivne();
  const lejeSa = st.faza === 'liatie' || st.faza === 'chladne';
  d.svetlo2.position.copy(kuje || !lejeSa ? svet(0.3, 19.2, 135.6) : svet(0, 26, 121));
  d.svetlo2.intensity = anim.zablesk * 60 + (kuje ? 14 : lejeSa ? 26 * (st.faza === 'liatie' ? 1 : 1 - st.cas / CAS.chladnutie) : jeOpravene('kovadlina') ? 6 : 0);
}

function animujCastice(dt, t, hrac) {
  casIskier -= dt;
  if (casIskier <= 0) {
    casIskier = 0.09;
    iskry(nahoda(7), 39.7, 85.9 + nahoda(3), 1, 1.6, 0xff7018);                     // prskanie v nadrzi
    if (tok.celo > 14) iskry(nahoda(1), 30.4, 100.4, 2, 2.6);                       // splechnutie pod vodopadom
    if (tok.celo > 30 && tok.chvost < 40) { const a = Math.random() * 6.283; iskry(Math.sin(a) * 3.7, 30.4, 106 + Math.cos(a) * 3.7, 1, 1.8); }
    if (anim.zhas > 0.5) iskry(nahoda(2.4), 33, 106 + nahoda(2.4), 1, 1.8, 0xffc050);
  }
  d.iskry.aktualizuj(dt); d.dym.aktualizuj(dt); d.prach.aktualizuj(dt);
  d.iskry.jas(1);
}

export const kujeSa = () => !!d?.kovanie.aktivne();
export const kameraKovania = kamera => d?.kovanie.kamera(kamera);
export const ladenieKovania = () => d?.kovanie;

// =====================================================================================================
//  hlavna aktualizacia (volat kazdy snimok); vrati text napovedy alebo null
// =====================================================================================================
export function aktualizujDielnu(dt, t, { hrac, pesi = true }) {
  if (!d) return null;
  const dist = Math.hypot(hrac.x - d.stred.x, hrac.z - d.stred.z);
  d.g.visible = dist < 1100;

  // casovac tavby (bezi aj ked hrac odisiel)
  if (['zohrieva', 'liatie', 'chladne', 'nesie', 'vana'].includes(st.faza)) st.cas += dt;
  if (st.faza === 'zohrieva' && st.cas >= CAS.tavenie) {
    st.faza = 'roztavene'; st.cas = 0;
    if (dist < 90) { zvuky.nabite(); ctx.oznam('✨ Ruda sa roztavila! Vyber formu o terasu nižšie.'); }
  } else if (st.faza === 'liatie' && st.cas >= CAS.liatie) {
    st.faza = 'chladne'; st.cas = 0;
    if (dist < 90) ctx.oznam('Odliatok je vo forme. Počkaj, alebo ho schlaď v korýtku.');
  } else if (st.faza === 'chladne' && st.cas >= CAS.chladnutie) {
    st.faza = 'stuhnute'; st.cas = 0;
    if (dist < 90) { zvuky.cink(); ctx.oznam('Odliatok vo forme vychladol'); }
  } else if (st.faza === 'nesie' && st.cas >= CAS.chladnutie * 1.6) { if (!daj(forma(st.forma))) st.cas -= 8; }   // vychladol v kliestach (plny batoh: skusi o 8 s)
  else if (st.faza === 'vana' && st.cas >= CAS.vana && !daj(forma(st.forma))) { st.faza = 'nesie'; st.cas = 0; }

  // obor: padol? potom sa o nom viac nerozhoduje inde
  const bolPorazeny = st.obor, porazeny = oborPorazeny();
  if (porazeny && !bolPorazeny && d.obor.faza() === 'boj') {
    oborPadolTeraz = true;
    setTimeout(() => ctx.oznam('🌋 Strážca padol. Jeho žeravé jadro je srdce dielne – vráť ho do stavidla.'), 2500);
  }
  if (dist > 1100) { d.svetlo.intensity = d.svetlo2.intensity = 0; panel.style.display = 'none'; lavaHukot(0); return null; }
  if (dist < 55) zakresli();                             // ked ju hrac najde sam, tiez sa zakresli
  d.cas.value = t;
  d.g.updateMatrixWorld();
  d.okolie.aktualizuj(dt, hrac, { dist, zije: srdceZije(), pracuje: brana() || st.faza === 'liatie', kamera: ctx.kamera });
  d.obor.aktualizuj(dt, t, hrac, { dist, majak: majak3(), porazeny, pesi });
  ukazCasti(dt);
  animujTavbu(dt, hrac);
  animujKovanie(dt);
  animujSvetla(dt, t);
  animujCastice(dt, t, hrac);
  lavaHukot(Math.max(hlasitost(hrac, 0, 87) * 0.45, tok.celo > 10 ? hlasitost(hrac, 0, 106) : 0));

  // rucne kovanie: kym bezi, ostatne miesta su vypnute (batoh, nastup do lode ci pad ho ukoncia)
  if (d.kovanie.aktivne()) {
    const p = svet(0, 16, 134.5);
    if (!pesi || Math.hypot(hrac.x - p.x, hrac.z - p.z) > 5) d.kovanie.koniec();
    else { panel.style.display = 'none'; return d.kovanie.aktualizuj(dt, t) ? '' : null; }
  }

  // najblizsie miesto, kde sa da nieco robit
  let kde = null, naj = 1e9;
  if (pesi && dist < 75) for (const [meno_, [mt, ms, my, dosah]] of Object.entries(MIESTA)) {
    const p = svet(mt, my, ms), vz = Math.hypot(hrac.x - p.x, hrac.z - p.z);
    if (vz < dosah && vz / dosah < naj && Math.abs(hrac.y - my) < 2.4) { naj = vz / dosah; kde = meno_; }
  }
  const p = kde && ponuka(kde);
  if (p?.akcia && stlacene('KeyE')) {
    spotrebuj('KeyE'); p.akcia();
    panel.style.display = 'none';
    return null;
  }
  const html = p?.html || '';
  panel.style.display = html ? 'block' : 'none';
  if (html && html !== panelHtmlPosl) panel.innerHTML = panelHtmlPosl = html;
  return p?.text || (st.faza === 'nesie' && dist < 75 ? '🔥 Nesieš žeravý odliatok – ponor ho do korýtka pri kovadline' : null);
}

// ---------- ukladanie ----------
export const stavDielne = () => st;                     // na testy a ulohy
export const ulozDielnu = () => ({ ...st, kov: st.kov && { ...st.kov }, cas: +st.cas.toFixed(1) });
// u = nove ulozenie; stara = povodna "lavovaPec" { s: 0 zrucanina | 1 opravena | 2 zapalena, v: vlozene, z, r }
export function nacitajDielnu(u, stara, recepty) {
  st = novy();
  if (u) st = { ...st, ...u, o: u.o || {}, v: u.v || {}, vykovane: u.vykovane || [] };
  else if (stara) {
    st.znama = !!stara.z; st.ruda = !!stara.r;
    // zapalena pec = cela dielna funguje; opravena studena = vsetko okrem stavidla (to caka na ziar)
    const hotove = stara.s >= 2 ? MENA : stara.s === 1 ? ['kotol', 'formy', 'kovadlina'] : [];
    for (const c of hotove) st.o[c] = 1;
    st.ziar = stara.s >= 2;
    if (!stara.s) {                                       // rozrobena oprava: vlozene suroviny sa pripocitaju k castiam
      const zvysok = { ...(stara.v || {}) };
      for (const c of MENA) for (const [id, n] of CASTI[c].potreby) {
        const k = Math.min(n, zvysok[id] || 0);
        if (k > 0) { (st.v[c] ||= {})[id] = k; zvysok[id] -= k; }
      }
    }
  }
  if (recepty?.includes('zelezny_mec')) st.mec = true;     // kto uz mec objavil na podlozke, forma mu ostava
  // rozrobene kovanie zo starsej verzie (buchar) malo len { f, t }
  if (st.kov) st.kov = forma(st.kov.f) ? { f: st.kov.f, faza: st.kov.faza || (st.kov.t >= 4.2 ? 'hotovo' : 'tvar'), b: st.kov.b || 0 } : null;
  d?.kovanie.koniec();
  if (st.faza !== 'prazdny' && st.faza !== 'ruda' && st.faza !== 'zohrieva' && st.faza !== 'roztavene' && !forma(st.forma)) st.faza = 'prazdny';
  anim.opravy = {}; anim.srdce = 0; oborPadolTeraz = false;
  d?.obor.reset();
  anim.brana = brana() ? 1 : 0;
  tok = brana() ? { celo: d ? d.dlzkaTok + 2 : 0, chvost: 0 } : { celo: 0, chvost: 0 };
  anim.zhas = st.faza === 'roztavene' ? 1 : st.faza === 'zohrieva' ? Math.min(1, st.cas / CAS.tavenie) : 0;
}
