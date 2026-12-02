// Modely koristi z lovu (lezia na zemi / v ruke): maso, pierko, koza, jed. [geometria, material], spodok na y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { naZem, ao, MAT_STYL } from './styl.js';

// geometria s farbou vo vrcholoch podla funkcie(bod) -> hex alebo THREE.Color
function farbi(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, a = new Float32Array(p.count * 3), v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const f = fn(v); c.set(f); a.set([c.r, c.g, c.b], i * 3); }
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
const hotovo = (diely, vyska = 0.05) => { const g = naZem(mergeGeometries(diely)); ao(g, vyska, 0.35); return [g, MAT_STYL]; };
const zvln = (g, s, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + s * Math.sin(x * f + z * f * 1.3) * Math.sin(y * f * 0.8 + x); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

// kus masa s kostou; pecene = zlatohnede s tmavymi pasikmi od ohna
export function modelMaso(pecene = false) {
  const F = pecene ? { telo: 0xa85a24, tmava: 0x5a2a10, tuk: 0xd89a4a } : { telo: 0xb83a34, tmava: 0x7a201c, tuk: 0xe8c0a8 };
  const kus = farbi(zvln(new THREE.SphereGeometry(1, 22, 14).scale(0.13, 0.065, 0.095), 0.07, 38), v => {
    const prerast = Math.sin(v.x * 70 + Math.sin(v.z * 55) * 2 + v.y * 30);
    if (pecene && Math.sin(v.x * 85 - v.z * 40) > 0.78 && v.y > 0) return F.tmava;
    return prerast > 0.86 ? F.tuk : mix(F.tmava, F.telo, 0.75 + v.y * 5);
  });
  const kost = farbi(new THREE.CylinderGeometry(0.016, 0.02, 0.13, 10).rotateZ(Math.PI / 2).translate(0.15, 0, 0), () => 0xe8dcc0);
  const hlavice = [-1, 1].map(s => farbi(new THREE.SphereGeometry(0.022, 10, 8).translate(0.215, 0.004, s * 0.016), () => 0xf0e6cc));
  return hotovo([kus, kost, ...hlavice], 0.07);
}

// pierko: plocha vlajka s brkom, pruhovana
export function modelPierko() {
  const poz = [], N = 16;
  const sirka = t => 0.045 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) * (1 + 0.08 * Math.sin(t * 40));
  const bod = (t, s) => [-0.16 + t * 0.32, 0.012 + Math.sin(t * 2.6) * 0.012 - Math.abs(s) * 0.006, s * sirka(t) + Math.sin(t * 2) * 0.012 - Math.abs(s) * 0.004];
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
    const a = bod(i / N, 0), b = bod((i + 1) / N, 0), c = bod((i + 1) / N, s), d = bod(i / N, s);
    poz.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c);   // obe strany
  }
  const v = new THREE.BufferGeometry();
  v.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
  v.computeVertexNormals();
  const vlajka = farbi(v, p => (Math.sin(p.x * 95 - Math.abs(p.z) * 90) > 0.35 ? 0x4a2e1a : mix(0xb87a3a, 0xe8cc98, p.x * 4 + 0.35)));
  const brko = farbi(new THREE.CylinderGeometry(0.0015, 0.004, 0.37, 6).rotateZ(Math.PI / 2).translate(-0.025, 0.022, 0.008), () => 0xe8dcc0);
  const [g, m] = hotovo([vlajka, brko], 0.03);
  return [g.scale(1.35, 1.35, 1.35), m];
}

// koza: zvinuta rola previazana vlaknom
export function modelKoza() {
  const rola = farbi(zvln(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 20, 8).rotateZ(Math.PI / 2), 0.05, 45), v =>
    Math.abs(v.x) > 0.147 ? mix(0xc89a6a, 0x8a5a34, Math.sin(Math.hypot(v.y, v.z) * 260) * 0.5 + 0.5)
      : mix(0x5a3a22, 0x93643e, 0.5 + Math.sin(v.x * 60 + v.z * 45) * Math.sin(v.y * 80) * 0.6));
  const okraj = farbi(new THREE.BoxGeometry(0.29, 0.012, 0.07).rotateX(0.5).translate(0, 0.035, 0.068), v => mix(0xc89a6a, 0xa87a4a, Math.sin(v.x * 90) * 0.5 + 0.5));
  const snurky = [-0.075, 0.075].map(x => farbi(new THREE.TorusGeometry(0.074, 0.008, 6, 22).rotateY(Math.PI / 2).translate(x, 0, 0), () => 0xd6c08a));
  return hotovo([rola, okraj, ...snurky], 0.06);
}

// jed: zvinuty zeleny list zviazany ako vrecusko, navrchu modrozelena kvapka
export function modelJed() {
  const profil = [[0.001, 0], [0.055, 0.008], [0.072, 0.04], [0.06, 0.078], [0.028, 0.1], [0.024, 0.112], [0.045, 0.14]].map(([x, y]) => new THREE.Vector2(x, y));
  const list = farbi(new THREE.LatheGeometry(profil, 18), v => mix(0x2f5a24, 0x6a9a3a, v.y * 6 + Math.sin(Math.atan2(v.z, v.x) * 9) * 0.2));
  const snurka = farbi(new THREE.TorusGeometry(0.028, 0.007, 6, 18).rotateX(Math.PI / 2).translate(0, 0.108, 0), () => 0xd6c08a);
  const kvapka = farbi(new THREE.SphereGeometry(0.027, 12, 9).scale(1, 0.75, 1).translate(0, 0.128, 0), v => mix(0x1a8a8a, 0x7af0d8, (v.y - 0.11) * 25));
  return hotovo([list, snurka, kvapka], 0.1);
}

// vajce: smotanova s hnedymi pehami (bonus z chytenej spiacej sliepky)
export function modelVajce() {
  const g = farbi(new THREE.SphereGeometry(1, 16, 12).scale(0.033, 0.045, 0.033).translate(0, 0.045, 0), v => mix(0xf0e4c8, 0xd8c49a, Math.sin(v.x * 190 + v.z * 120) * 0.3 + 0.3 + (0.045 - v.y) * 2));
  return hotovo([g], 0.04);
}
