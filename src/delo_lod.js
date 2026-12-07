// Strelba z hracovej lode (lod s k.dela, zatial pirátska): pri kormidle mieris kamerou na bok lode,
// ukazovatel kresli drahu a miesta dopadu, lave tlacidlo = salva celeho boku, kazdy bok sa nabija zvlast.
// Fyziku gul, efekty a terce robi delo.js. Tu su aj skusobne plavajuce terce pre dev rezim.
import * as THREE from 'three';
import { klavesy, stlacene } from './vstup.js';
import { vystrel, draha, pridajTerc, odoberTerc, vybuchDreva, splech } from './delo.js';
import { vyskaVody } from './ocean.js';
import { pocet, odober, vykresli } from './inventar.js';
import { dev } from './dev.js';

export const RYCHLOST_GULE = 55;      // m/s: dostrel asi 40 az 220 m
export const NABIJANIE = 4.5;         // s na jeden bok
const MAX_VYBOCENIE = 0.55;           // o kolko radianov sa da delo otocit od kolmice na bok
export const SKODA_GULE = 25;

const salva = [];                     // cakajuce vystrely: { lod, delo, za, dir }
const terce = [];                     // skusobne terce
let priblizenie = 0;                  // 0..1: kamera presunuta nad strielajuci bok (drzane prave tlacidlo)
let ctx, scena, bodky, kruhy, panel, ukazat = 0, zasahCas = 0, zasahText = '', cas = 0;
const dummy = new THREE.Object3D(), farba = new THREE.Color();
const N_BODIEK = 48;

export function initDeloLod(s, moznosti) {
  scena = s; ctx = moznosti;                          // { oznam, zvuky, kam, kamera }
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
  bodky = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat, N_BODIEK);
  const matK = mat.clone(); matK.depthTest = false; matK.opacity = 0.75; matK.side = THREE.DoubleSide;
  kruhy = new THREE.InstancedMesh(new THREE.RingGeometry(0.6, 1, 28).rotateX(-Math.PI / 2), matK, 8);
  for (const m of [bodky, kruhy]) { m.layers.set(1); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scena.add(m); }
  for (let i = 0; i < N_BODIEK; i++) bodky.setColorAt(i, farba.set(0xffffff));
  for (let i = 0; i < 8; i++) kruhy.setColorAt(i, farba);
  panel = document.createElement('div');
  panel.id = 'delo-panel';
  panel.innerHTML = '<div class="bok" data-b="-1"><span>◀ Ľavý bok</span><i><b></b></i></div>'
    + '<div class="stred"><span class="gule"></span><span class="zasah"></span></div>'
    + '<div class="bok" data-b="1"><span>Pravý bok ▶</span><i><b></b></i></div>';
  panel.hidden = true;
  document.getElementById('hud').appendChild(panel);
}

// ---------- gule ----------
const guleVSklade = lod => lod.sklad.reduce((n, s) => n + (s?.typ === 'delova_gula' ? s.pocet : 0), 0);
export const guli = lod => (dev.nekonecneGule ? Infinity : pocet('delova_gula') + guleVSklade(lod));
function zoberGulu(lod) {
  if (dev.nekonecneGule) return true;
  if (pocet('delova_gula') > 0) { odober('delova_gula', 1); vykresli(); return true; }
  const i = lod.sklad.findIndex(s => s?.typ === 'delova_gula');
  if (i < 0) return false;
  if (--lod.sklad[i].pocet <= 0) lod.sklad[i] = null;
  return true;
}

// ---------- mierenie ----------
// z kamery: ktory bok (+1 pravy, -1 lavy), smer v rovine (obmedzeny okolo kolmice na bok) a naklon hlavni
export const pomocMierenia = { fn: null };         // kraken_suboj.js: (lod, dir, strana) -> upraveny smer salvy (aim assist)
export function mierenie(lod, yaw, pitch) {
  const fx = -Math.sin(lod.smer), fz = -Math.cos(lod.smer), rx = Math.cos(lod.smer), rz = -Math.sin(lod.smer);
  const kx = -Math.sin(yaw), kz = -Math.cos(yaw);
  const doBoku = kx * rx + kz * rz, strana = doBoku >= 0 ? 1 : -1;
  const a = THREE.MathUtils.clamp(Math.atan2(kx * fx + kz * fz, Math.abs(doBoku)), -MAX_VYBOCENIE, MAX_VYBOCENIE);
  const el = THREE.MathUtils.clamp(0.15 - (pitch - 0.3) * 0.6, -0.04, 0.42);   // kamera nizsie (pozeras hore) = dalej
  const c = Math.cos(el);
  const dir = new THREE.Vector3((rx * strana * Math.cos(a) + fx * Math.sin(a)) * c, Math.sin(el), (rz * strana * Math.cos(a) + fz * Math.sin(a)) * c);
  return { strana, dir: pomocMierenia.fn?.(lod, dir, strana) ?? dir, el, doBoku: Math.abs(doBoku) };
}
const ustie = (lod, d) => { lod.model.updateMatrixWorld(); return lod.model.localToWorld(d.ustie.clone()); };
const rychLode = lod => ({ x: lod.rych.x, z: lod.rych.y });
const nabitie = lod => (lod.nabijanie ??= { '-1': 0, 1: 0 });        // zostavajuci cas nabijania

// salva celeho boku; vrati false, ak sa este nabija alebo nie su gule
export function vypalSalvu(lod, strana, dir) {
  const n = nabitie(lod);
  if (!lod.dela || n[strana] > 0) return false;
  const dela = lod.dela.filter(d => d.strana === strana);
  let za = 0, pocetVystr = 0;
  for (const d of [...dela].sort(() => Math.random() - 0.5)) {        // delá nevystrelia naraz: rychly "rachot"
    if (!zoberGulu(lod)) break;
    salva.push({ lod, delo: d, za, dir: dir.clone() });
    za += 0.07 + Math.random() * 0.1;
    pocetVystr++;
  }
  if (!pocetVystr) { ctx.oznam('Nemáš delové gule'); ctx.zvuky.cvak(); return false; }
  n[strana] = NABIJANIE * (lod.posadkaNamornikov ? 0.7 : 1);   // namornici nabijaju rychlejsie
  return true;
}

function odpal({ lod, delo: d, dir }) {
  const s = dir.clone();
  s.x += (Math.random() - 0.5) * 0.016; s.y += (Math.random() - 0.5) * 0.012; s.z += (Math.random() - 0.5) * 0.016;   // rozptyl
  vystrel(ustie(lod, d), s, RYCHLOST_GULE, 'hrac', { dmg: SKODA_GULE, rychNavyse: rychLode(lod) });
  d.spat = 1;                                            // hlaven skoci dozadu
  lod.vRoll += d.strana * 0.05;                          // spätný ráz: lod sa nakloni od vystrelu
  lod.vPitch += d.z * 0.0016;
  const rx = Math.cos(lod.smer), rz = -Math.sin(lod.smer);
  lod.rych.x -= rx * d.strana * 0.22; lod.rych.y -= rz * d.strana * 0.22;
  const p = ustie(lod, d);                               // tlakova vlna rozciaci hladinu pri boku
  splashTlak(p.x + rx * d.strana * 1.5, p.z + rz * d.strana * 1.5);
}
let splashTlak = () => {};
export function nastavTlak(fn) { splashTlak = fn; }

// ---------- kazdy snimok ----------
// lod = lod pri ktorej kormidle hrac sedi (alebo null), vsetky = vsetky lode (animacia spatneho chodu diel).
// Vrati { aktivne, volnaKamera, napoveda, kamera: { x, y, z, blizko } (posun ciela kamery pri mierení) }
export function aktualizujDeloLod(dt, t, { lod, vsetky, yaw, pitch }) {
  cas = t;
  for (let i = salva.length - 1; i >= 0; i--) if ((salva[i].za -= dt) <= 0) { odpal(salva[i]); salva.splice(i, 1); }
  for (const l of vsetky) {
    if (!l.dela) continue;
    const n = nabitie(l);
    for (const s of [-1, 1]) if (n[s] > 0 && (n[s] -= dt) <= 0) { n[s] = 0; if (l === lod) ctx.zvuky.deloNabite(); }
    for (const d of l.dela) {
      if (!d.spat) continue;
      d.spat = Math.max(0, d.spat - dt / 1.1);
      d.rura.position.x = -0.55 * Math.min(1, (1 - d.spat) * 14) * Math.min(1, d.spat * 1.4);   // rychlo dozadu, pomaly spat
    }
  }
  aktualizujTerce(dt, t);
  zasahCas = Math.max(0, zasahCas - dt);

  const strelec = !!lod?.dela;
  panel.hidden = !strelec;
  bodky.visible = kruhy.visible = false;
  if (!strelec) { for (const l of vsetky) l.priehladnePlachty = false; ukazat = 0; priblizenie = 0; return { aktivne: false }; }

  const m = mierenie(lod, yaw, pitch), n = nabitie(lod);
  const mieri = klavesy.has('Mys2');
  ukazat = mieri || m.doBoku > 0.55 ? 0.3 : Math.max(0, ukazat - dt);
  if (stlacene('Mys0')) { vypalSalvu(lod, m.strana, m.dir); ukazat = Math.max(ukazat, 2.5); }
  lod.priehladnePlachty = m.doBoku < 0.75 || mieri;       // pri pohlade pozdlz lode plachty nezaclanaju
  if (ukazat > 0) kresliDrahu(lod, m, n[m.strana] > 0);
  priblizenie = THREE.MathUtils.damp(priblizenie, mieri ? 1 : 0, 5, dt);
  const rx = Math.cos(lod.smer) * m.strana, rz = -Math.sin(lod.smer) * m.strana;

  for (const el of panel.querySelectorAll('.bok')) {
    const s = +el.dataset.b, k = 1 - n[s] / NABIJANIE;
    el.classList.toggle('akt', s === m.strana);
    el.classList.toggle('nabite', n[s] <= 0);
    el.querySelector('b').style.width = k * 100 + '%';
  }
  const g = guli(lod);
  panel.querySelector('.gule').textContent = `● ${g === Infinity ? '∞' : g} gúľ`;
  panel.querySelector('.zasah').textContent = zasahCas > 0 ? zasahText : '';
  return {
    aktivne: true,
    kamera: { x: rx * 12.5 * priblizenie, y: 2.6 * priblizenie, z: rz * 12.5 * priblizenie, blizko: priblizenie },
    volnaKamera: mieri || m.doBoku > 0.7,                 // kym mieris do boku, kamera sa sama nevracia za lod
    napoveda: '<kbd>Ľavý klik</kbd> salva · <kbd>Pravý klik</kbd> mieriť · <kbd>Shift</kbd> plachty · <kbd>E</kbd> vstať',
  };
}

function kresliDrahu(lod, m, nabija) {
  const dela = lod.dela.filter(d => d.strana === m.strana), r = rychLode(lod);
  const drahy = dela.map(d => draha(ustie(lod, d), m.dir, RYCHLOST_GULE, cas, { rychNavyse: r, vlastnik: 'hrac', body: N_BODIEK / 2 }));
  const kam = ctx.kamera.position;
  // dve ciary bodiek: z krajnych diel (ohranicuju pas, kam salva dopadne)
  let i = 0;
  const krajne = [dela.reduce((a, d, j) => (d.z < dela[a].z ? j : a), 0), dela.reduce((a, d, j) => (d.z > dela[a].z ? j : a), 0)];
  const posun = (cas * 2.2) % 1;                          // bodky "teciu" smerom k cielu
  for (const j of krajne) {
    const b = drahy[j].body;
    for (let s = 0; s < N_BODIEK / 2; s++, i++) {
      const u = (s + posun) / (N_BODIEK / 2) * (b.length - 1), a = Math.floor(u);
      if (b.length < 2 || s === 0) { dummy.scale.setScalar(0); }
      else {
        dummy.position.lerpVectors(b[a], b[Math.min(a + 1, b.length - 1)], u - a);
        dummy.scale.setScalar(0.07 + dummy.position.distanceTo(kam) * 0.0034);
      }
      dummy.updateMatrix(); bodky.setMatrixAt(i, dummy.matrix);
      bodky.setColorAt(i, farba.set(nabija ? 0x8a8a8a : drahy[j].terc?.krakenCiel ? 0x70ff40 : drahy[j].typ === 'terc' ? 0xff5030 : 0xfff1c8));
    }
  }
  let nk = 0;
  for (const d of drahy) {
    if (!d.typ) continue;
    const zasah = d.typ === 'terc';
    dummy.position.copy(d.dopad); if (!zasah) dummy.position.y += 0.25;
    dummy.scale.setScalar(Math.max(2.2, dummy.position.distanceTo(kam) * 0.028) * (zasah ? 1.25 + Math.sin(cas * 12) * 0.12 : 1));
    dummy.updateMatrix(); kruhy.setMatrixAt(nk, dummy.matrix);
    kruhy.setColorAt(nk++, farba.set(nabija ? 0x8a8a8a : d.terc?.krakenCiel ? 0x70ff40 : zasah ? 0xff4020 : 0xffdf90));
  }
  kruhy.count = nk;
  for (const x of [bodky, kruhy]) { x.visible = true; x.instanceMatrix.needsUpdate = true; x.instanceColor.needsUpdate = true; }
}

export function oznamZasah(text) { zasahText = text; zasahCas = 1.4; }

// ---------- skusobne terce: plavajuci sud s vlajkou ----------
let geoSud, matSud, matObruc, matVlajka;
function modelTerca() {
  geoSud ??= new THREE.CylinderGeometry(0.75, 0.75, 1.8, 14);
  matSud ??= new THREE.MeshStandardMaterial({ color: 0x9a6c40, roughness: 0.8 });
  matObruc ??= new THREE.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.5, metalness: 0.5 });
  matVlajka ??= new THREE.MeshStandardMaterial({ color: 0xd8362a, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x500c08 });
  const g = new THREE.Group();
  const sud = new THREE.Mesh(geoSud, matSud); sud.position.y = 0.55;
  g.add(sud);
  for (const y of [0.1, 0.95, 1.35]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.79, 0.12, 14), matObruc); o.position.y = y; g.add(o); }
  const tyc = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), matObruc); tyc.position.y = 2.6; g.add(tyc);
  const v = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.85).translate(0.7, 0, 0), matVlajka); v.position.y = 3.4; g.add(v);
  g.traverse(c => { if (c.isMesh) c.castShadow = true; });
  return g;
}

export function pridajSkusobnyTerc(x, z) {
  const c = { x, z, hp: 50, g: modelTerca(), tras: 0, potapa: -1, faza: Math.random() * 6.28, stred: new THREE.Vector3(x, 1, z) };
  scena.add(c.g);
  c.terc = pridajTerc({
    poloha: () => c.stred, polomer: 1.7,
    zasah(dmg, info) {
      c.hp -= dmg; c.tras = 1;
      if (c.hp > 0) { oznamZasah('✸ Zásah!'); return; }
      oznamZasah('✸ Terč zničený!');
      odoberTerc(c.terc);
      c.potapa = 0;
      vybuchDreva(c.stred, 1.6);
      splech(c.x, c.z, 0.8);
    },
  });
  terce.push(c);
  return c;
}
export function zrusSkusobneTerce() {
  for (const c of terce) { odoberTerc(c.terc); scena.remove(c.g); }
  terce.length = 0;
}
export const pocetTercov = () => terce.filter(c => c.potapa < 0).length;

function aktualizujTerce(dt, t) {
  for (let i = terce.length - 1; i >= 0; i--) {
    const c = terce[i], y = vyskaVody(c.x, c.z, t);
    c.tras = Math.max(0, c.tras - dt * 1.6);
    let dole = 0, naklon = Math.sin(t * 1.3 + c.faza) * 0.09 + Math.sin(t * 22) * c.tras * 0.3;
    if (c.potapa >= 0) {
      c.potapa += dt; dole = c.potapa * c.potapa * 0.55; naklon += c.potapa * 0.6;
      if (c.potapa > 3.2) { scena.remove(c.g); terce.splice(i, 1); continue; }
    }
    c.g.position.set(c.x, y - 0.35 - dole, c.z);
    c.g.rotation.set(Math.cos(t * 1.1 + c.faza) * 0.07, c.faza, naklon);
    c.stred.set(c.x, y + 0.55, c.z);
  }
}
