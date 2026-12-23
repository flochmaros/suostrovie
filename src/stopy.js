// Stopy hráča v piesku (A: stealth). Na plaži (terén 0,3–1,7 m) zostáva za chôdzou stopa každých ~0,85 m (striedavo ľavá/pravá).
// Stopa sa zmyje, keď ju zaleje príliv (`priliv` z ocean.js), alebo po čase (mokrý piesok 150 s, suchý 420 s). Max `STOPY.max` naraz.
// Pirát ju môže zbadať v kuželi zraku (`najdiStopu`) a ísť po nej (`nasledujStopu` = ďalšia stopa tej istej stopy v poradí).
import * as THREE from 'three';
import { vyskaTerenu, ostrovNa, hranicaPlaze } from './svet.js';
import { vyskaPevnosti } from './pevnost.js';
import { priliv } from './ocean.js';
import { STOPY } from './obsah/pirati.js';

let im = null, hrac = null;
const S = [];                        // živé stopy: { id, x, y, z, rot, t0, mokry }
let nextId = 1, dalka = 0, lava = false, posl = null, kontrolaT = 0;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
const FARBA_SUCHY = new THREE.Color(0x6b5a3c), FARBA_MOKRY = new THREE.Color(0x45382a), FARBA_ZMIZ = new THREE.Color(0xf0e2bc);

function textura() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.filter = 'blur(2px)';
  const el = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, Math.PI * 2); g.fill(); };
  el(31, 50, 15, 17, 0.15); el(33, 74, 10, 20, 0.05); el(32, 98, 11.5, 14);                       // brusko, klenba, päta (zhora = špička)
  for (const [x, y, r] of [[19, 26, 6], [29, 21, 4.6], [37, 23, 4.2], [44, 28, 3.8], [49, 35, 3.4]]) el(x, y, r, r * 1.15);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function initStopy(scena, h) {
  hrac = h;
  const geo = new THREE.PlaneGeometry(0.3, 0.6); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: textura(), transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  im = new THREE.InstancedMesh(geo, mat, STOPY.max);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false; im.renderOrder = 2; im.count = 0;
  scena.add(im);
}

function prekresli() {
  for (let i = 0; i < S.length; i++) {
    const s = S[i];
    _m.compose(_v.set(s.x, s.y + 0.03, s.z), _q.setFromEuler(_e.set(0, s.rot, 0)), _s);
    im.setMatrixAt(i, _m);
    im.setColorAt(i, _c.copy(s.mokry ? FARBA_MOKRY : FARBA_SUCHY));
  }
  im.count = S.length;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
}

// je tu piesok (plaž), nie stavba osady? vráti { mokry } alebo null
function piesok(x, z, y) {
  const t = vyskaTerenu(x, z);
  if (t < STOPY.vyskaMin || t > STOPY.vyskaMax) return null;
  const o = ostrovNa(x, z);
  if (!o || t > hranicaPlaze(o, x, z)) return null;            // nad hranicou pláže rastie tráva
  if (vyskaPevnosti(x, z, y) > t + 0.12) return null;
  return { y: t, mokry: t < STOPY.mokryDo };
}

// volať každý snímok: t = herný čas (rovnaký ako pre ocean.js), o = { pesi }
export function aktualizujStopy(dt, t, o = {}) {
  if (!im) return;
  const h = hrac.poz;
  if (o.pesi && hrac.naZemi && !hrac.plava) {
    if (posl) dalka += Math.hypot(h.x - posl.x, h.z - posl.z);
    posl = { x: h.x, z: h.z };
    if (dalka >= STOPY.krok) {
      dalka = 0;
      const sm = hrac.smer, pr = (lava = !lava) ? -1 : 1, ox = Math.cos(sm) * 0.13 * pr, oz = -Math.sin(sm) * 0.13 * pr;
      const x = h.x + ox, z = h.z + oz, p = piesok(x, z, h.y);
      if (p) {
        if (S.length >= STOPY.max) S.shift();
        S.push({ id: nextId++, x, y: p.y, z, rot: sm, t0: t, mokry: p.mokry });
        prekresli();
      }
    }
  } else posl = null;
  if ((kontrolaT -= dt) <= 0) {                 // príliv a čas: zmývanie
    kontrolaT = 0.5;
    const voda = priliv(t) + STOPY.prilivPresah;
    const n = S.length;
    for (let i = S.length - 1; i >= 0; i--) {
      const s = S[i], vek = t - s.t0;
      if (s.y < voda || vek > (s.mokry ? STOPY.zivotMokry : STOPY.zivotSuchy) || vek < 0) S.splice(i, 1);
    }
    if (S.length !== n) prekresli();
  }
}

// pirát p ({x, y, z, hd}) zbadá stopu? zrakF(o, c) -> viditeľnosť. Vráti najbližšiu čerstvú stopu v kuželi, ktorú ešte nesledoval (id > p.stopaId), alebo null
export function najdiStopu(p, t, zrakF) {
  if (!STOPY.vsimaj) return null;
  let naj = null, nd = STOPY.dosah;
  for (const s of S) {
    if (s.id <= (p.stopaId || 0) || t - s.t0 > STOPY.starsia) continue;
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d >= nd || Math.abs(s.y - p.y) > 3) continue;
    if (zrakF({ x: p.x, y: p.y, z: p.z, hd: p.hd }, { x: s.x, y: s.y, z: s.z })) { naj = s; nd = d; }
  }
  return naj;
}
// ďalšia stopa v poradí (tá istá stopa, nie ďalšia vzdialenejšia ako 4 m) alebo null
export function nasledujStopu(s) {
  for (let k = 1; k <= 3; k++) {                    // preskoč 1–2 zmyté
    const n = S.find(q => q.id === s.id + k);
    if (n) return Math.hypot(n.x - s.x, n.z - s.z) < 4 ? n : null;
  }
  return null;
}

// ladenie: n stôp z (x, z) smerom sm (smer modelu hráča), bez ohľadu na terén (hra.pirati().stopy().trasa(n))
export function pridajTrasu(x, z, sm, n, t) {
  for (let i = n - 1; i >= 0; i--) {
    const px = x + Math.sin(sm) * i * STOPY.krok, pz = z + Math.cos(sm) * i * STOPY.krok;
    if (S.length >= STOPY.max) S.shift();
    S.push({ id: nextId++, x: px, y: Math.max(vyskaTerenu(px, pz), vyskaPevnosti(px, pz, hrac.poz.y)), z: pz, rot: sm, t0: t, mokry: false });
  }
  prekresli();
}
export const zoznamStop = () => S.map(s => ({ id: s.id, x: +s.x.toFixed(1), z: +s.z.toFixed(1), y: +s.y.toFixed(2), mokry: s.mokry, vek: s.t0 }));
export const vymazStopy = () => { S.length = 0; prekresli(); };
export const ulozStopy = () => null;      // stopy sa neukladajú (zmyje ich príliv)
