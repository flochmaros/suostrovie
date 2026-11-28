// Zbrojnica a sklad predkov na 2. terase Kovacskej dielne (cisla: obsah/zbrojnica.js).
// 1) Zrucanina -> E vlozi suroviny (ako ostatne casti dielne). Vchod do skladu je dovtedy zasypany.
// 2) Po oprave: pri pracovnom stole funguje stanica 'zbrojnica' (netreba stavat vlastnu) a v komore su 3 truhlice (truhla.js).
// Model: modely/dielna/zbrojnica.glb (nastroje/blender/dielna_zbrojnica.py), bez neho jednoduche kvadre z kodu.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MENOVANE_OSTROVY } from './svet.js';
import { DIELNA, doDielne, zDielne } from './ostrovy/ohniva_hora.js';
import { OPRAVA, PODLAHA, PLOCHA, PRIECKA, STOL, TRUHLA_T, TRUHLY, POLICOK } from './obsah/zbrojnica.js';
import { PREDMETY } from './obsah/predmety.js';
import { pocet, odober, vykresli as vykresliInventar, jeOtvoreny, rezimOkna, otvorVyrobu } from './inventar.js';
import { novaTruhla, nacitajTruhlu, otvorTruhlu, plnych } from './truhla.js';
import { stlacene, spotrebuj } from './vstup.js';
import { vytvorCastice } from './castice.js';
import { zvuky } from './zvuk.js';

const F = PODLAHA, CAS_OPRAVY = 2.2;

const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
let VZOR = null;
if (!new URLSearchParams(location.search).has('bezglb')) {
  try { VZOR = (await new GLTFLoader().setDRACOLoader(draco).loadAsync(new URL('../modely/dielna/zbrojnica.glb', import.meta.url).href)).scene; }
  catch (e) { console.warn('Zbrojnica: model z Blenderu sa nenacital, ostava model z kodu', e.message); }
}

// nahradny model z kodu: rovnake mena objektov, jednoduche kvadre (x = t, z = s)
function modelZKodu() {
  const M = (meno, farba, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: farba, roughness: 0.95, flatShading: true, ...o }); m.name = meno; return m; };
  const kam = M('kamen', 0x4a443f), svet = M('kamen2', 0x6e6258), drevo = M('drevo', 0x5a3a22), kov = M('kov', 0x8a6430, { metalness: 0.6, roughness: 0.5 });
  const lampa = M('lampa', 0x3a1a08, { emissive: 0xff8a24, emissiveIntensity: 3 });
  const koren = new THREE.Group();
  const uzol = (meno, [x, y, z] = [0, 0, 0]) => { const u = new THREE.Group(); u.name = meno; u.position.set(x, y, z); koren.add(u); return u; };
  const B = (u, w, h, d, x, y, z, m = kam) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(x - u.position.x, y - u.position.y, z - u.position.z); u.add(k); return k; };
  const st = uzol('stavba'), op = uzol('opravene'), zr = uzol('zrucanina');
  B(st, 7.9, 0.2, 6.6, -15.45, F - 0.07, 108.9, svet);
  B(st, 0.46, 3.5, 6.6, -19.22, F + 1.75, 108.9); B(st, 4.55, 3.5, 0.46, -16.72, F + 1.75, 105.83); B(st, 6.9, 1.05, 0.42, -15.55, F + 0.52, 112.02);
  for (const [a, b] of [[106, PRIECKA.dvereOd - 0.1], [PRIECKA.dvereDo + 0.1, 111.85]]) B(st, 0.34, 3.5, b - a, PRIECKA.t, F + 1.75, (a + b) / 2);
  B(st, 0.5, 0.7, PRIECKA.dvereDo - PRIECKA.dvereOd + 0.8, PRIECKA.t, F + 3.1, (PRIECKA.dvereOd + PRIECKA.dvereDo) / 2, svet);
  for (const s of [105.9, 109, 111.98]) { B(st, 0.5, 3.5, 0.5, -11.8, F + 1.75, s, svet); B(st, 8.1, 0.34, 0.5, -15.5, F + 3.69, s, svet); }
  B(st, 3.45, 0.2, 6.75, -17.72, F + 3.97, 108.93);
  B(op, 4.5, 0.2, 6.75, -13.7, F + 3.97, 108.93);
  B(op, 2.65, 0.16, 0.95, STOL.t, F + 0.9, STOL.s + 0.1, svet);
  for (const x of [-1.05, 1.05]) B(op, 0.3, 0.82, 0.72, STOL.t + x, F + 0.42, STOL.s + 0.1);
  for (let i = 0; i < 4; i++) B(op, 0.06, 2.4, 0.06, -15.24 + i * 0.2, F + 1.35, 106.3, drevo);
  for (const y of [1, 1.75, 2.5]) B(op, 2.2, 0.08, 0.34, -17.75, F + y, 106.22, drevo);
  B(op, 0.5, 1.7, 0.36, -15.5, F + 1.05, 106.66, kov);
  for (const [x, z] of [[-14.45, 106.2], [-18.86, 108.12], [-18.86, 110.08]]) B(op, 0.22, 0.16, 0.22, x, F + 2.45, z, lampa);
  for (let i = 0; i < 40; i++) { const r = 0.25 + (i % 5) * 0.1; B(zr, r, r * 0.8, r, PRIECKA.t + Math.sin(i * 2.4) * 0.4, F + (i % 8) * 0.27, 108.1 + (i % 7) * 0.34).rotation.set(i, i * 2, i); }
  B(zr, 1, 0.2, 2.6, -13.5, F + 0.6, 108).rotation.set(0.3, 0.4, 0.5);
  TRUHLY.forEach((s, i) => { B(st, 0.78, 0.74, 1.4, TRUHLA_T, F + 0.37, s, svet); const v = uzol('veko_' + i, [TRUHLA_T - 0.4, F + 0.74, s]); B(v, 0.84, 0.18, 1.46, TRUHLA_T, F + 0.83, s); });
  return koren;
}

// ---------- stav (uklada sa) ----------
const novy = () => ({ o: 0, v: {}, sk: TRUHLY.map(() => novaTruhla(POLICOK)) });
let st = novy();
let ctx = {}, d = null, panel = null, panelPosl = '', oprava = -1, otvorena = -1;
const vlozene = () => OPRAVA.potreby.filter(([id, n]) => (st.v[id] || 0) < n);

export function initZbrojnicu(scena, c) {
  ctx = c;
  const o = MENOVANE_OSTROVY.find(o => o.id === 'ohniva_hora');
  if (!o) return;
  const g = new THREE.Group(), model = VZOR || modelZKodu(), uzly = {}, mat = {};
  model.traverse(m => {
    if (m.name && !uzly[m.name]) uzly[m.name] = m;
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    mat[m.material.name] ??= m.material;
  });
  g.position.set(o.x + DIELNA.cx, 0, o.z + DIELNA.cz);
  g.rotation.y = Math.atan2(DIELNA.ux, DIELNA.uz);     // rovnake otocenie ako dielna
  g.add(model);
  scena.add(g);
  // svetlo je v scene stale (meni len silu), aby sa pri zapnuti neprekompilovali shadery
  const svetlo = new THREE.PointLight(0xffa458, 0, 13, 1.6);
  svetlo.position.set(-15.2, F + 2.7, 109.1);
  g.add(svetlo);
  const [sx, sz] = zDielne((PLOCHA.t0 + PLOCHA.t1) / 2, (PLOCHA.s0 + PLOCHA.s1) / 2);
  d = { g, uzly, mat, svetlo, ox: o.x, oz: o.z, stred: { x: o.x + sx, z: o.z + sz }, prach: vytvorCastice(scena, { pocet: 260, velkost: 0.8, nepriehladnost: 0.5 }) };
  panel = document.createElement('div');
  panel.id = 'zbrojnica-panel';
  document.body.appendChild(panel);
  ukazStav(0);
}

// ---------- pomocne ----------
// poloha hraca v suradniciach dielne { t, s } (null = nie je na ostrove / ina vyska)
function lokalne(p) {
  if (!d || Math.abs(p.x - d.stred.x) > 80 || Math.abs(p.z - d.stred.z) > 80) return null;
  const [s, t] = doDielne(p.x - d.ox, p.z - d.oz);
  return { t, s };
}
const naSvet = (t, y, s) => d.g.localToWorld(new THREE.Vector3(t, y, s));
const vzd = (l, t, s) => Math.hypot(l.t - t, l.s - s);

// stanica 'zbrojnica' bez vlastnej stavby: po oprave staci stat pri pracovnom stole zbrojara
export function priStoleZbrojara(p) {
  const l = st.o && oprava < 0 && lokalne(p);
  return !!l && Math.abs(p.y - F) < 2.5 && vzd(l, STOL.t, STOL.s) < 4;
}
// strecha: cela nad skladom drzi stale, nad sienou az po oprave (ukryt pred dazdom)
export function podStrechouZbrojnice(p) {
  const l = lokalne(p);
  return !!l && p.y > F - 1 && p.y < F + 3 && l.t > PLOCHA.t0 && l.t < (st.o ? PLOCHA.t1 : PRIECKA.t) && l.s > PLOCHA.s0 && l.s < PLOCHA.s1;
}
// kamera nesmie prejst cez mury a strechu: vrati najdlhsiu volnu vzdialenost od bodu `od` v smere `smer`
const RAY = new THREE.Raycaster();
export function vzdialenostKZbrojnici(od, smer, max) {
  if (!d || Math.hypot(od.x - d.stred.x, od.z - d.stred.z) > max + 6 || Math.abs(od.y - F - 2) > 9) return max;
  RAY.set(od, smer); RAY.far = max; RAY.near = 0.05;
  const casti = [d.uzly.stavba, st.o ? d.uzly.opravene : d.uzly.zrucanina].filter(Boolean);
  return RAY.intersectObjects(casti, true)[0]?.distance ?? max;
}

function prach(n) {
  for (let i = 0; i < n; i++) {
    const p = naSvet(-16.2 + Math.random() * 4.5, F + 0.2 + Math.random() * 2.5, 106 + Math.random() * 6);
    d.prach.vypust(p.x, p.y, p.z, (Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2, 0x8c8074, 0.7 + Math.random() * 1.2, 0.8);
  }
}

// viditelnost casti: sut sa prepada, opravene sa sklada zdola (rovnaka animacia ako v dielni)
function ukazStav() {
  const op = d.uzly.opravene, zr = d.uzly.zrucanina;
  const k = oprava, S = THREE.MathUtils.smoothstep;
  if (op) { op.visible = k < 0 ? !!st.o : k > 0.3; op.position.y = k < 0 ? 0 : -(1 - S(k, 0.3, 0.95)) * 3.8; }
  if (zr) { zr.visible = k < 0 ? !st.o : k < 0.65; zr.position.y = k < 0 ? 0 : -S(k, 0.05, 0.65) * 2.6; }
}

function opravuj() {
  const hotovo = [];
  for (const [id, n] of vlozene()) {
    const k = Math.min(pocet(id), n - (st.v[id] || 0));
    if (k > 0) { odober(id, k); st.v[id] = (st.v[id] || 0) + k; hotovo.push(`${k}× ${PREDMETY[id].ikona}`); }
  }
  if (!hotovo.length) { ctx.oznam('Nemáš nič z potrebných vecí'); return; }
  vykresliInventar(); zvuky.uder('kamen'); ctx.oznam(`Vložené: ${hotovo.join(' ')}`);
  if (vlozene().length) return;
  st.o = 1; oprava = 0;
  zvuky.oprava(); ctx.kam?.zatras(0.04); ctx.hrac?.zdvihni();
  ctx.oznam(`🛠 Opravené: ${OPRAVA.meno}`);
}

function htmlOpravy() {
  const riadky = OPRAVA.potreby.map(([id, n]) => {
    const v = st.v[id] || 0, ok = v >= n;
    return `<div class="${ok ? 'ok' : 'nie'}">${ok ? '✔' : '✖'} ${PREDMETY[id].ikona} ${PREDMETY[id].meno}: <b>${v}/${n}</b>${ok ? '' : ` <span>(máš ${pocet(id)})</span>`}</div>`;
  }).join('');
  return `<h4>${OPRAVA.meno} – zrúcanina</h4><p>${OPRAVA.popis}</p>${riadky}<small>E – vložiť materiály z batohu</small>`;
}

// co spravi E na mieste, kde hrac stoji: { text, akcia?, html? } alebo null
function ponuka(l) {
  const E = '<kbd>E</kbd> ';
  if (!st.o) {
    if (l.t > -10.9 || l.t < PRIECKA.t - 0.2 || l.s < 104.4 || l.s > 112) return null;
    return { text: E + 'opraviť: zbrojnica a sklad predkov', akcia: opravuj, html: htmlOpravy() };
  }
  if (oprava >= 0) return null;
  if (l.t < PRIECKA.t + 0.1 && l.t > PLOCHA.t0 && l.s > 106 && l.s < 112) {
    let i = 0;
    TRUHLY.forEach((s, k) => { if (Math.abs(l.s - s) < Math.abs(l.s - TRUHLY[i])) i = k; });
    return { text: E + `otvoriť ${i + 1}. truhlicu skladu (${plnych(st.sk[i])}/${POLICOK})`, akcia: () => { otvorena = i; otvorTruhlu(st.sk[i], `Sklad predkov · truhlica ${i + 1}`); zvuky.uder('kamen'); } };
  }
  if (vzd(l, STOL.t, STOL.s) < 2.3) return { text: E + 'vyrábať na stole zbrojára (Zbrojnica)', akcia: () => { otvorVyrobu(); document.exitPointerLock(); } };
  return null;
}

// volat kazdy snimok; vrati text napovedy alebo null
export function aktualizujZbrojnicu(dt, t, { hrac, pesi = true }) {
  if (!d) return null;
  const dist = Math.hypot(hrac.x - d.stred.x, hrac.z - d.stred.z);
  d.g.visible = dist < 600;
  if (dist > 600) { panel.style.display = 'none'; d.svetlo.intensity = 0; return null; }
  d.g.updateMatrixWorld();

  if (oprava >= 0) {
    oprava += dt / CAS_OPRAVY;
    if (Math.random() < 0.8) prach(5);
    if (oprava >= 1) { oprava = -1; zvuky.pad(); setTimeout(() => { zvuky.objav(); ctx.oznam('⚔ Zbrojnica predkov je tvoja: vyrábaj pri stole, veci ulož do truhlíc v sklade'); }, 500); }
  }
  ukazStav();
  d.prach.aktualizuj(dt);

  const plam = 0.9 + 0.1 * Math.sin(t * 11) * Math.sin(t * 6.7);
  d.svetlo.intensity = (st.o ? 22 : 3) * plam;
  if (d.mat.runa_zbrojnica) d.mat.runa_zbrojnica.emissiveIntensity = THREE.MathUtils.damp(d.mat.runa_zbrojnica.emissiveIntensity, st.o ? 0.9 + Math.sin(t * 1.6) * 0.25 : 0.04, 1.4, dt);
  if (d.mat.lampa) d.mat.lampa.emissiveIntensity = 2.6 * plam;

  // veko otvorenej truhlice sa zdvihne, kym je okno skladu otvorene
  if (!jeOtvoreny() || rezimOkna() !== 'sklad') otvorena = -1;
  TRUHLY.forEach((_, i) => {
    const v = d.uzly['veko_' + i];
    if (v) v.rotation.z = THREE.MathUtils.damp(v.rotation.z, i === otvorena ? 1.15 : 0, 7, dt);
  });

  const l = lokalne(hrac), hore = l && Math.abs(hrac.y - F) < 2.5;
  // zasypany vchod: do komory skladu sa pred opravou neda vojst
  if (hore && !st.o && l.t < PRIECKA.t + 0.75 && l.t > PRIECKA.t - 0.4 && l.s > PRIECKA.dvereOd - 0.4 && l.s < PRIECKA.dvereDo + 0.4) {
    const [x, z] = zDielne(PRIECKA.t + 0.75, l.s);
    hrac.x = d.ox + x; hrac.z = d.oz + z;
  }
  const p = pesi && hore ? ponuka(l) : null;
  if (p?.akcia && stlacene('KeyE')) {
    spotrebuj('KeyE'); p.akcia();
    panel.style.display = 'none';
    return null;
  }
  const html = p?.html || '';
  panel.style.display = html ? 'block' : 'none';
  if (html && html !== panelPosl) panel.innerHTML = panelPosl = html;
  return p?.text || null;
}

// ---------- ukladanie ----------
export const stavZbrojnice = () => st;                  // na testy
export const ulozZbrojnicu = () => st;
export function nacitajZbrojnicu(u) {
  st = novy();
  if (u) st = { o: u.o ? 1 : 0, v: u.v || {}, sk: TRUHLY.map((_, i) => nacitajTruhlu(u.sk?.[i], POLICOK)) };
  oprava = -1;
}
