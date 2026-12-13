// Vyhodene veci z batohu: lezia na zemi (alebo plavaju na hladine) ako 3D model predmetu, zdvihnu sa na E.
// Su nezavisle od nahravania ostrovov (svet.js) -> nezmiznu, ked sa vzdialis, a ukladaju sa (ulozPolozene / nacitajPolozene).
// Limit: najviac MAX veci naraz (najstarsia zmizne) a kazda vec po VYDRZ sekundach hry zmizne –
//   inak by sa po hodinach hry nahromadili stovky meshov a ulozenie by rastlo donekonecna.
// API: initPolozene(scena), polozPredmet(typ, pocet, x, z, cas?) -> mesh (rovno na zem), vyhod(slot, x, z, ody, doy) -> mesh, najdiPolozene(x, z, d), zdvihni(mesh) -> slot | null,
//      vratZvysok(mesh, kusov), aktualizujPolozene(dt, cas, hracPoz), ulozPolozene(), nacitajPolozene(zoznam), zoznamPolozenych()
import * as THREE from 'three';
import { PREDMETY } from './obsah/predmety.js';
import { vyskaTerenu } from './svet.js';
import { vyskaVody } from './ocean.js';

export const MAX = 80;            // najviac vyhodenych veci naraz
export const VYDRZ = 2700;        // sekundy hry (~45 min, ~2 hernych dni) kym vec sama zmizne
const DOSAH_VIDITELNOSTI = 140;   // dalej od hraca sa mesh skryje (setri vykon)

let scena = null;
const veci = [];                                   // { typ, pocet, trv, kaleny, x, z, t0, mesh, y, plava, anim }
const zalozny = [new THREE.BoxGeometry(0.25, 0.25, 0.25), new THREE.MeshStandardMaterial({ color: 0xaa8855 })];
let idc = 0, casHry = 0;

export function initPolozene(s) { scena = s; }
export const zoznamPolozenych = () => veci;

function postavMesh(v) {
  const [geo, mat] = PREDMETY[v.typ]?.model ?? zalozny;
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.rotation.y = v.rot;
  m.userData = { id: `v${idc++}`, typ: v.typ, polozene: true };
  v.mesh = m;
  scena.add(m);
}

// kde vec lezi: na zemi alebo na hladine
function umiestni(v, cas) {
  const zem = vyskaTerenu(v.x, v.z), voda = vyskaVody(v.x, v.z, cas);
  v.plava = zem < voda + 0.05;
  v.yZem = v.plava ? voda : Math.max(zem, 0.05);
  v.mesh.position.set(v.x, v.yZem, v.z);
}

function pridajVec(d, cas) {
  if (!scena || !PREDMETY[d.typ]) return null;
  while (veci.length >= MAX) odstran(veci[0]);       // najstarsia ustupi
  const v = { typ: d.typ, pocet: d.pocet, x: d.x, z: d.z, t0: d.t0, rot: d.rot ?? Math.random() * 6.28, anim: null };
  if (d.trv !== undefined) v.trv = d.trv;
  if (d.kaleny) v.kaleny = d.kaleny;
  postavMesh(v);
  umiestni(v, cas);
  veci.push(v);
  return v;
}

function odstran(v) {
  scena.remove(v.mesh);                              // geometria a material su zdielane s predmetmi -> nic nerusime
  const i = veci.indexOf(v); if (i >= 0) veci.splice(i, 1);
}

// vyhodi slot { typ, pocet, trv?, kaleny? } z ruky hraca (ox, oy, oz = ruka) na miesto x, z; vrati mesh (alebo null)
export function vyhod(slot, x, z, ruka, cas) {
  const v = pridajVec({ typ: slot.typ, pocet: slot.pocet, trv: slot.trv, kaleny: slot.kaleny, x, z, t0: cas }, cas);
  if (!v) return null;
  v.anim = { t: 0, od: ruka.clone(), dlzka: 0.45 };   // maly oblúk z ruky na zem
  v.mesh.position.copy(ruka);
  return v.mesh;
}

// polozi vec rovno na zem na (x, z) bez letu z ruky (loot z padnuteho pirata, stojan...): polozPredmet(typ, pocet, x, z, cas?)
export function polozPredmet(typ, pocet, x, z, cas = casHry) {
  const v = pridajVec({ typ, pocet, x, z, t0: cas }, cas);
  return v ? v.mesh : null;
}
const vecPreMesh = m => veci.find(v => v.mesh === m);

export function najdiPolozene(x, z, d = 2.0) {
  let naj = null;
  for (const v of veci) {
    if (v.anim) continue;
    const k = Math.hypot(v.x - x, v.z - z);
    if (k < d) { d = k; naj = v.mesh; }
  }
  return naj;
}

// vrati co lezalo (slot) a vec zmaze; volajuci pridava do batohu a nezmestene vrati cez vratZvysok
export function zdvihni(m) {
  const v = vecPreMesh(m);
  if (!v) return null;
  const slot = { typ: v.typ, pocet: v.pocet };
  if (v.trv !== undefined) slot.trv = v.trv;
  if (v.kaleny) slot.kaleny = v.kaleny;
  odstran(v);
  return slot;
}
// do batohu sa zmestila len cast: zvysok polozi na to iste miesto
export function vratZvysok(slot, kusov, x, z, cas) {
  if (kusov <= 0) return;
  const v = pridajVec({ typ: slot.typ, pocet: kusov, trv: slot.trv, kaleny: slot.kaleny, x, z, t0: cas }, cas);
  if (v) v.mesh.position.y = v.yZem;
}

const tmp = new THREE.Vector3();
export function aktualizujPolozene(dt, cas, hrac) {
  casHry = cas;
  for (let i = veci.length - 1; i >= 0; i--) {
    const v = veci[i];
    if (cas - v.t0 > VYDRZ) { odstran(v); continue; }
    const m = v.mesh;
    if (v.anim) {                                    // let z ruky
      const a = v.anim; a.t += dt;
      const k = Math.min(1, a.t / a.dlzka);
      tmp.set(v.x, v.yZem, v.z);
      m.position.lerpVectors(a.od, tmp, k);
      m.position.y += Math.sin(k * Math.PI) * 0.5;   // oblúk
      m.rotation.x = k * 6.28; m.rotation.x *= (1 - k);
      if (k >= 1) { v.anim = null; m.rotation.x = 0; umiestni(v, cas); }
      continue;
    }
    const d2 = (v.x - hrac.x) ** 2 + (v.z - hrac.z) ** 2;
    m.visible = d2 < DOSAH_VIDITELNOSTI * DOSAH_VIDITELNOSTI;
    if (v.plava && m.visible) {                      // na hladine sa hojda s vlnami
      m.position.y = vyskaVody(v.x, v.z, cas) + 0.03;
      m.rotation.z = Math.sin(cas * 1.7 + v.x) * 0.12;
    }
  }
}

// ---------- ulozenie ----------
export const ulozPolozene = () => veci.map(v => ({ t: v.typ, n: v.pocet, x: +v.x.toFixed(2), z: +v.z.toFixed(2), a: Math.round(v.t0), r: +v.rot.toFixed(2), ...(v.trv !== undefined ? { v: v.trv } : {}), ...(v.kaleny ? { k: 1 } : {}) }));
export function nacitajPolozene(zoznam, cas = 0) {
  if (!Array.isArray(zoznam)) return;
  for (const d of zoznam) {
    if (!PREDMETY[d.t] || !(d.n > 0) || cas - d.a > VYDRZ) continue;
    pridajVec({ typ: d.t, pocet: d.n, trv: d.v, kaleny: d.k, x: d.x, z: d.z, t0: d.a, rot: d.r }, cas);
  }
}
