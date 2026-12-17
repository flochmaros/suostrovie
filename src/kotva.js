// Kotva (klavesa K): lod stoji, prud ani vietor ju neunasaju, len sa pomaly otaca okolo kotvy provou proti toku.
// Stav je na lodi: k.kotva = null | { stav: 'spusta' | 'dole' | 'dviha', t, x, z (bod kotvy), dno, R (vzdialenost stredu lode od kotvy) }.
// kanoe.js vola drzKotva (pohyb) a kresliKotvu (retaz), prudy.js podla k.kotva lod neunasa, main.js klavesu a ukladanie.
import * as THREE from 'three';
import { vyskaTerenu } from './svet.js';
import { vyskaVody } from './ocean.js';
import { vietor } from './pocasie.js';

export const KOTVA = { hlbka: 32, spust: 2, zdvih: 1.6 };   // hlbka = na akej najhlbsej vode este dosiahne dno (m)

const dAng = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// K: spustit / zdvihnut. zakaz = dovod, preco sa teraz spustit neda (kraken). Vrati hlasku pre hraca.
export function prepniKotvu(k, zakaz, zvuky) {
  const K = k.kotva;
  if (K?.stav === 'dviha') return null;
  if (K) {                                             // dvihanie (aj prerusene spustanie: retaz sa vracia odtial, kde je)
    K.t = K.stav === 'spusta' ? KOTVA.zdvih * (1 - K.t / KOTVA.spust) : 0;
    K.stav = 'dviha';
    zvuky.retaz(KOTVA.zdvih - K.t);
    return '⚓ Dvíham kotvu…';
  }
  if (zakaz) return zakaz;
  if (k.prevratCas > 0) return null;
  const hlbka = -vyskaTerenu(k.poz.x, k.poz.y);
  if (hlbka > KOTVA.hlbka) return `⚓ Pod loďou je ${Math.round(hlbka)} m – kotva nedosiahne dno (najviac ${KOTVA.hlbka} m)`;
  k.kotva = { stav: 'spusta', t: 0, x: k.poz.x, z: k.poz.y, dno: -hlbka, R: 0 };
  zvuky.retaz(KOTVA.spust);
  return '⚓ Spúšťam kotvu…';
}

// kotva dosadne na dno kusok pred provou
function zahryzni(k, dlzka) {
  const K = k.kotva, fx = -Math.sin(k.smer), fz = -Math.cos(k.smer);
  const hlbka = -vyskaTerenu(k.poz.x, k.poz.y);
  if (hlbka > KOTVA.hlbka) { k.kotva = null; k.hlaska = '⚓ Kotva nenašla dno – pod loďou je príliš hlboko'; return; }
  K.R = dlzka / 2 + Math.min(9, 2 + Math.max(0, hlbka) * 0.25);
  K.x = k.poz.x + fx * K.R; K.z = k.poz.y + fz * K.R; K.dno = Math.min(-0.3, vyskaTerenu(K.x, K.z));
  K.stav = 'dole';
  k.hlaska = '⚓ Loď stojí na kotve';
}

// pohyb lode na kotve (kanoe.js kazdy snimok po kolizii). k._tok = prud pod lodou (prudy.js).
export function drzKotva(k, dt, t, dlzka) {
  const K = k.kotva;
  if (K.stav === 'spusta') { if ((K.t += dt) >= KOTVA.spust) zahryzni(k, dlzka); return; }
  if (K.stav === 'dviha' && (K.t += dt) >= KOTVA.zdvih) { k.kotva = null; k.hlaska = '⚓ Kotva je hore'; return; }
  if (!K.R) return;                                    // zdvihnuta skor, ako dosadla
  if (Math.hypot(k.poz.x - K.x, k.poz.y - K.z) > K.R + 15) { k.kotva = null; return; }   // lod niekto presunul (teleport)
  const w = vietor.sila * 1.2, tok = k._tok;
  const fx = -Math.sin(vietor.smer) * w + (tok?.x ?? 0) * 0.5, fz = -Math.cos(vietor.smer) * w + (tok?.z ?? 0) * 0.5;
  const kyv = Math.sin(t * 0.42 + K.x) * 0.14;
  const ciel = Math.hypot(fx, fz) > 0.15 ? Math.atan2(fx, fz) + kyv : k.smer;       // prova proti toku
  const smer = k.smer + Math.max(-0.22, Math.min(0.22, dAng(k.smer, ciel) * 0.4)) * dt;
  const px = K.x + Math.sin(smer) * K.R, pz = K.z + Math.cos(smer) * K.R;
  if (vyskaTerenu(px, pz) > -0.5) return;              // k brehu sa netoci
  const a = 1 - Math.exp(-2.5 * dt);
  k.smer = smer; k.poz.x += (px - k.poz.x) * a; k.poz.y += (pz - k.poz.y) * a;
}

export const ulozKotvu = k => k.kotva?.stav === 'dole' ? [+k.kotva.x.toFixed(2), +k.kotva.z.toFixed(2)] : undefined;
export function nacitajKotvu(k, d) {
  if (!Array.isArray(d)) return;
  const [x, z] = d;
  k.kotva = { stav: 'dole', t: 0, x, z, dno: Math.min(-0.3, vyskaTerenu(x, z)), R: Math.hypot(k.poz.x - x, k.poz.y - z) };
}

// ---------- vzhlad: retaz z provy do vody a kotva na jej konci ----------
const CLANKOV = 70, ROZOSTUP = 0.12;
const UP = new THREE.Vector3(0, 1, 0), KOLMO = new THREE.Vector3(1, 0, 0);
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), smer = new THREE.Vector3();
const o = new THREE.Object3D(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();

function postavVzhlad(scena) {
  const zelezo = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.55, metalness: 0.6 });
  const g = new THREE.Group();
  const clanky = new THREE.InstancedMesh(new THREE.TorusGeometry(0.055, 0.017, 5, 10).scale(1, 1.5, 1), zelezo, CLANKOV);
  const zvysok = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5), zelezo);
  const kotva = new THREE.Group();                     // pocatok = ucho kotvy (tam konci retaz)
  const diel = (geo, x, y, rz = 0) => { const m = new THREE.Mesh(geo, zelezo); m.position.set(x, y, 0); m.rotation.z = rz; kotva.add(m); };
  diel(new THREE.TorusGeometry(0.11, 0.03, 6, 14), 0, -0.1);
  diel(new THREE.CylinderGeometry(0.045, 0.055, 0.85, 8), 0, -0.63);
  diel(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 7), 0, -0.3, Math.PI / 2);
  diel(new THREE.TorusGeometry(0.34, 0.05, 6, 20, Math.PI), 0, -0.72, Math.PI);
  for (const s of [-1, 1]) diel(new THREE.ConeGeometry(0.1, 0.2, 4), s * 0.34, -0.66, -s * 0.35);
  kotva.traverse(m => { if (m.isMesh) m.castShadow = true; });
  g.add(clanky, zvysok, kotva);
  clanky.frustumCulled = false; clanky.castShadow = true;
  scena.add(g);
  return { g, clanky, zvysok, kotva };
}

// po nastaveni polohy modelu lode (kanoe.js)
export function kresliKotvu(k, scena, pena, t) {
  const K = k.kotva;
  if (!K) { if (k._kv) k._kv.g.visible = false; return; }
  const v = k._kv || (k._kv = postavVzhlad(scena));
  v.g.visible = true;
  const S = k.stat, m = Math.max(1, Math.min(2.2, S.dlzka / 8)), krok = ROZOSTUP * m;     // velka lod = hrubsia retaz aj kotva
  A.set(0, S.kotvaY ?? 0.34 + S.zdvih * 0.8, -S.dlzka / 2 + 0.12).applyQuaternion(k.model.quaternion).add(k.model.position);   // prova
  const f = K.stav === 'spusta' ? K.t / KOTVA.spust : K.stav === 'dviha' ? 1 - K.t / KOTVA.zdvih : 1;
  // cielovy bod na dne; kym sa spusta (nezahryzla), leti pod provu
  if (K.R) B.set(K.x, K.dno + 0.9, K.z);
  else B.set(A.x - Math.sin(k.smer) * 1.2, -Math.min(14, Math.max(1.5, -K.dno - 0.5)), A.z - Math.cos(k.smer) * 1.2);
  C.lerpVectors(A, B, Math.max(0.03, f));
  const voda = vyskaVody(C.x, C.z, t);
  if (K.stav !== 'dole' && (C.y < voda) !== K.podVodou) {          // kotva preliala hladinu
    if (K.podVodou !== undefined) for (let i = 0; i < 14; i++) pena.vypust(C.x, voda + 0.1, C.z, (Math.random() - 0.5) * 2.4, 1 + Math.random() * 2, (Math.random() - 0.5) * 2.4, 0xffffff, 0.4 + Math.random() * 0.3);
    K.podVodou = C.y < voda;
  }
  smer.subVectors(C, A);
  const dlz = smer.length();
  smer.divideScalar(dlz || 1);
  q.setFromUnitVectors(UP, smer);
  const n = Math.min(CLANKOV, Math.floor(dlz / krok));
  for (let i = 0; i < n; i++) {
    o.position.copy(A).addScaledVector(smer, (i + 0.5) * krok);
    o.scale.setScalar(m);
    o.quaternion.copy(q);
    if (i % 2) o.quaternion.multiply(q2.setFromAxisAngle(UP, Math.PI / 2));
    o.updateMatrix(); v.clanky.setMatrixAt(i, o.matrix);
  }
  v.clanky.count = n; v.clanky.instanceMatrix.needsUpdate = true;
  const hotove = n * krok, zv = dlz - hotove;
  v.zvysok.visible = zv > 0.05;
  if (zv > 0.05) { v.zvysok.position.copy(A).addScaledVector(smer, hotove + zv / 2); v.zvysok.quaternion.copy(q); v.zvysok.scale.set(m, zv, m); }
  v.kotva.position.copy(C);
  v.kotva.scale.setScalar(m);
  v.kotva.quaternion.setFromAxisAngle(UP, k.smer);
  if (K.stav === 'dole') v.kotva.quaternion.multiply(q2.setFromAxisAngle(KOLMO, 0.9));   // na dne lezi nasikmo
}
