// Pec predkov na Ohnivej hore: jedine miesto, kde sa da tavit zelezo (stanica 'lavova_pec' pre recepty).
// Tri stavy: 0 = zrucanina (E vklada kamen, hlinu, obsidian), 1 = opravena, ale studena (treba ziar strazcu hory),
// 2 = zapalena natrvalo. List z Dzungle predkov (udalost 'odhal-pec') ju zakresli na mapu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vyskaTerenu, MENOVANE_OSTROVY } from './svet.js';
import { PEC_PREDKOV } from './ostrovy/ohniva_hora.js';
import { PREDMETY } from './obsah/predmety.js';
import { pocet, odober, vykresli as vykresliInventar } from './inventar.js';
import { stlacene } from './vstup.js';
import { odkry } from './hmla.js';
import { znacky, pridajZnacku } from './znacky.js';
import { zvuky } from './zvuk.js';

export const OPRAVA = [['kamen', 20], ['hlina', 8], ['obsidian', 4]];
const DOSAH = 4.5, DOSAH_VYROBY = 5;
// ziar strazcu: samotne jadro, alebo mec, v ktorom jadro je (aby sa vyrobou meca nedalo o zelezo prist)
const ZIAR = ['zerave_jadro', 'zeravy_mec'];

let stav = 0, vlozene = {}, znama = false, ruda = false;
let pec = null, ctx = {}, panel = null, panelObsah = '';

// ---------- modely ----------
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true, ...o });
const KAMEN = mat(0x8c8a82), TMAVY = mat(0x55514c), HLINA = mat(0xa5593a), SAZE = mat(0x2b2623), KOV = mat(0x4a4a4e, { roughness: 0.6, metalness: 0.3 });
const ZLAB = mat(0xff5a10, { emissive: 0xff4008, emissiveIntensity: 1.8 });             // lava v zlabe od prieduchu (svieti vzdy)
const RUNA = mat(0xffa040, { emissive: 0xff7a18, emissiveIntensity: 1.1 });
const PLAMEN = mat(0xff8a20, { emissive: 0xff7a10, emissiveIntensity: 1.8 }), PLAMEN2 = mat(0xffd860, { emissive: 0xffc040, emissiveIntensity: 2.2 });
const SVIETIACE = [ZLAB, RUNA, PLAMEN, PLAMEN2];       // nevrhaju tien

const PI = Math.PI;
const B = (w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
const C = (rt, rb, h, seg, x, y, z, rx = 0, rz = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).rotateX(rx).rotateZ(rz).translate(x, y, z);
function skupina(casti) {
  const g = new THREE.Group();
  for (const [m, geo] of casti) {
    const k = new THREE.Mesh(mergeGeometries(geo.map(x => x.index ? x.toNonIndexed() : x)), m);
    k.castShadow = !SVIETIACE.includes(m); k.receiveShadow = true;
    g.add(k);
  }
  return g;
}
const veniec = (r, n, h, vynechaj = () => false) => Array.from({ length: n }, (_, i) => {
  const a = i / n * 2 * PI;
  return vynechaj(i) ? null : B(0.5, h + (i % 3) * 0.06, 0.32, Math.sin(a) * r, h / 2, Math.cos(a) * r, a);
}).filter(Boolean);

// ustie pece je na +z (k hracovi), zlab s lavou vedie dozadu (-z) k prieduchu
function model(dlzkaZlabu) {
  const g = new THREE.Group();
  // spolocny zaklad: kamenna plosina, zlab od prieduchu, stare runove kamene
  g.add(skupina([
    [TMAVY, [C(1.35, 1.5, 0.5, 11, 0, -0.18, 0), ...[-0.33, 0.33].map(x => B(0.18, 0.22, dlzkaZlabu, x, 0.1, -1 - dlzkaZlabu / 2))]],
    [ZLAB, [B(0.48, 0.1, dlzkaZlabu + 0.3, 0, 0.08, -1 - dlzkaZlabu / 2)]],
    [KAMEN, [B(0.5, 1.15, 0.28, -1.55, 0.5, 0.75, 0.5, 0, 0.1), B(0.5, 0.85, 0.28, 1.6, 0.35, 0.55, -0.5, 0, -0.16)]],
    [RUNA, [B(0.07, 0.46, 0.05, -1.48, 0.68, 0.89, 0.5, 0, 0.1), B(0.24, 0.07, 0.05, -1.49, 0.76, 0.89, 0.5, 0, 0.1), B(0.07, 0.3, 0.05, 1.53, 0.48, 0.69, -0.5, 0, -0.16)]],
  ]));
  // zrucanina: rozbite murivo, zruteny komin a sut
  const sut = [];
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.283, d = 0.35 + r() * 1.7, v = 0.16 + r() * 0.3;
    sut.push(B(v * 1.4, v * 0.8, v, Math.sin(a) * d, v * 0.25 + (d < 0.8 ? 0.15 : 0), Math.cos(a) * d, r() * 3, r() * 0.7, r() * 0.7));
  }
  const zrucanina = skupina([
    [KAMEN, [...veniec(0.86, 11, 0.34, i => i === 0 || i === 1), ...sut]],
    [HLINA, [B(0.55, 0.9, 0.24, -0.62, 0.6, -0.25, -1.2, 0, 0.14), B(0.5, 0.6, 0.24, 0.05, 0.45, -0.68, 0.1, -0.12, 0), B(0.42, 0.35, 0.22, 0.66, 0.35, -0.3, 1.15),
      C(0.2, 0.27, 1.1, 8, 1.35, 0.25, -0.7, 0, 1.42)]],
    [SAZE, [C(0.55, 0.6, 0.06, 10, 0, 0.12, 0)]],
  ]);
  // opravena pec (telo je rovnake pre studenu aj zapalenu)
  const cela = skupina([
    [KAMEN, veniec(0.86, 11, 0.32)],
    [HLINA, [C(0.6, 0.82, 0.8, 10, 0, 0.62, 0), C(0.3, 0.6, 0.65, 10, 0, 1.34, 0), C(0.2, 0.26, 0.6, 8, 0, 1.94, 0)]],
    [SAZE, [B(0.62, 0.56, 0.2, 0, 0.56, 0.66), C(0.25, 0.25, 0.1, 8, 0, 2.28, 0), C(0.64, 0.64, 0.07, 10, 0, 1.02, 0), C(0.34, 0.34, 0.06, 10, 0, 1.66, 0), B(0.34, 0.07, 0.75, 0, 0.08, 1.2)]],
    [KOV, [B(0.76, 0.07, 0.08, 0, 0.88, 0.77), ...[-0.35, 0.35].map(x => B(0.07, 0.6, 0.08, x, 0.57, 0.77)), B(0.36, 0.08, 0.22, 0.6, 0.1, 1.45)]],
  ]);
  const ohen = skupina([
    [PLAMEN, [B(0.5, 0.42, 0.05, 0, 0.55, 0.77), B(0.2, 0.06, 0.8, 0, 0.13, 1.2), C(0.19, 0.19, 0.04, 8, 0, 2.35, 0)]],
    [PLAMEN2, [new THREE.ConeGeometry(0.13, 0.28, 6).translate(-0.04, 0.55, 0.82), new THREE.ConeGeometry(0.11, 0.5, 5).translate(0.02, 2.6, 0)]],
  ]);
  g.add(zrucanina, cela, ohen);
  // svetlo je v scene stale (len meni silu), aby sa pri zapaleni neprekompilovali shadery
  const svetlo = new THREE.PointLight(0xff8a30, 0, 14, 2);
  svetlo.position.set(0, 1, 1.6);
  g.add(svetlo);
  return { g, zrucanina, cela, ohen, svetlo };
}

function ukazStav() {
  pec.zrucanina.visible = stav === 0;
  pec.cela.visible = stav > 0;
  pec.ohen.visible = stav === 2;
}

export function initPec(scena, c) {
  ctx = c;
  const o = MENOVANE_OSTROVY.find(o => o.id === 'ohniva_hora');
  if (!o) return;
  const x = o.x + PEC_PREDKOV.x, z = o.z + PEC_PREDKOV.z, dx = o.x + PEC_PREDKOV.prieduch[0] - x, dz = o.z + PEC_PREDKOV.prieduch[1] - z;
  pec = { x, z, y: vyskaTerenu(x, z), ...model(Math.hypot(dx, dz) - 2.7) };
  pec.g.position.set(x, pec.y, z);
  pec.g.rotation.y = Math.atan2(-dx, -dz);                // chrbtom k prieduchu
  scena.add(pec.g);
  ukazStav();
  panel = document.createElement('div');
  panel.id = 'pec-panel';
  document.body.appendChild(panel);
  addEventListener('odhal-pec', () => {
    zakresli();
    ctx.oznam('🗺 K listu je pripnutý útržok mapy – pec predkov máš na mape (N)');
  });
}

// odkryje okolie pece na mape a prida znacku (len raz; hrac si ju moze zmazat)
function zakresli() {
  if (znama || !pec) return;
  znama = true;
  odkry(pec.x, pec.z, 170);
  if (!znacky.some(m => m.t === 'pec')) pridajZnacku({ x: pec.x, z: pec.z, t: 'pec', n: 'Pec predkov' });
}

// prve vykopanie rudy
export function prvaRuda() {
  if (ruda) return;
  ruda = true;
  ctx.oznam?.('Ťažká hrdzavá hruda… v obyčajnom ohni sa neroztaví.');
}

// vyrobna stanica: len zapalena pec v blizkosti
export const pecBlizko = poz => stav === 2 && !!pec && Math.hypot(pec.x - poz.x, pec.z - poz.z) < DOSAH_VYROBY && Math.abs(pec.y - poz.y) < 3;

const chyba = () => OPRAVA.filter(([id, n]) => (vlozene[id] || 0) < n);
const ziarVBatohu = () => ZIAR.find(id => pocet(id) > 0);
const riadok = ([id, n]) => {
  const v = vlozene[id] || 0, p = PREDMETY[id], ok = v >= n;
  return `<div class="${ok ? 'ok' : 'nie'}">${ok ? '✔' : '✖'} ${p?.ikona || ''} ${p?.meno || id}: <b>${v}/${n}</b>${ok ? '' : ` <span>(máš ${pocet(id)})</span>`}</div>`;
};
function panelHtml() {
  if (stav === 0) return `<h4>Zrúcanina pece predkov</h4><p>Rozpadnutá taviaca pec. Žľab k lávovému prieduchu ešte drží.</p>${OPRAVA.map(riadok).join('')}<small>E – vložiť materiály z batohu</small>`;
  const mam = ziarVBatohu();
  return `<h4>Pec predkov (studená)</h4><p>Pec je studená. Potrebuje žiar, aký v sebe nosí len strážca hory.</p><small>${mam ? `E – zapáliť (${PREDMETY[mam].meno})` : 'E – skúsiť zapáliť'}</small>`;
}

function pouzi() {
  if (stav === 0) {
    const vlozil = [];
    for (const [id, n] of chyba()) {
      const k = Math.min(pocet(id), n - (vlozene[id] || 0));
      if (k > 0) { odober(id, k); vlozene[id] = (vlozene[id] || 0) + k; vlozil.push(`${k}× ${PREDMETY[id]?.ikona || id}`); }
    }
    if (!vlozil.length) { ctx.oznam('Nemáš nič z potrebných vecí'); return; }
    vykresliInventar(); zvuky.uder?.('kamen'); ctx.oznam(`Vložené: ${vlozil.join(' ')}`);
    if (!chyba().length) { stav = 1; ukazStav(); zvuky.pad(); ctx.oznam('Pec predkov je opravená. Ešte je však studená.'); }
    return;
  }
  const mam = ziarVBatohu();
  if (!mam) { ctx.oznam('Pec je studená. Potrebuje žiar, aký v sebe nosí len strážca hory.'); return; }
  stav = 2; ukazStav(); zvuky.majak?.();
  ctx.oznam(`🔥 Lávová pec horí! Vzala si len iskru – ${PREDMETY[mam].meno} ti ostáva.`);
}

// volat kazdy snimok; vrati text napovedy alebo null
export function aktualizujPec(dt, t, { hrac, pesi = true }) {
  if (!pec) return null;
  if (stav === 2) pec.svetlo.intensity = 7 * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3));
  const d = Math.hypot(hrac.x - pec.x, hrac.z - pec.z);
  if (d < 40) zakresli();                       // ked ju hrac najde sam, tiez sa zakresli
  const pri = pesi && d < DOSAH && Math.abs(hrac.y - pec.y) < 3;
  panel.style.display = pri && stav < 2 ? 'block' : 'none';
  if (!pri) return null;
  if (stav === 2) return 'Lávová pec horí – železo vytavíš v batohu (<kbd>Tab</kbd>)';
  if (stlacene('KeyE')) pouzi();
  const html = panelHtml();
  if (panelObsah !== html) panel.innerHTML = panelObsah = html;
  if (stav === 2) { panel.style.display = 'none'; return null; }
  return stav === 0 ? '<kbd>E</kbd> opraviť pec predkov' : '<kbd>E</kbd> zapáliť pec predkov';
}

// ---------- ukladanie ----------
export const ulozPec = () => ({ s: stav, v: vlozene, z: znama ? 1 : 0, r: ruda ? 1 : 0 });
export function nacitajPec(d) {
  if (!d) return;
  stav = Math.min(2, Math.max(0, d.s | 0)); vlozene = d.v || {}; znama = !!d.z; ruda = !!d.r;
  if (pec) ukazStav();
}
