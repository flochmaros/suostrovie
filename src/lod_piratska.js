// Piratska lod (jednoduchy model kodom, pekny z Blenderu pride v S5): trup 20 m, rovna paluba, 2 stozare so
// stvorcovymi plachtami, celen s kosatcom, kormidlo, 4 + 4 dela. Suradnice: x = vpravo, y = hore (0 = hladina), z < 0 = predok.
// PIRAT = rozmery a staty (kanoe.js DRUHY), postavPirata() vrati to iste co ostatne lode + dela[] a animujPlachty().
import * as THREE from 'three';
import { spoj, texturaTrupu, texturaPlatna } from './kanoe.js';
import { presvitPlatno } from './svet/presvit.js';

const L = 10;                     // polovica dlzky
const B = 2.9;                    // polovica sirky
const PALUBA = 1.62;
export const DELA_Z = [-4.4, -1.5, 1.4, 4.3];
const DELO_Y = 2.12, DELO_X = 2.25;

const t01 = z => THREE.MathUtils.clamp(z / L, -1, 1);
// polsirka trupu na vrchu boku: ostra prida, siroky stred, trochu zuzena rovna korma
function sirkaV(z) {
  const t = t01(z);
  if (t < -0.3) return Math.max(0.06, B * (1 - ((-t - 0.3) / 0.7) ** 2));
  if (t > 0.4) return B * (1 - 0.24 * ((t - 0.4) / 0.6) ** 2);
  return B;
}
const okrajY = z => { const t = t01(z); return 2.55 + 0.95 * Math.max(0, -t - 0.35) ** 2 * 2.4 + 1.1 * Math.max(0, t - 0.55) ** 2 * 4; };   // horna hrana boku (vyssia prida a korma)
const kylY = z => { const t = t01(z); return -1.5 + 1.5 * Math.max(0, -t - 0.55) ** 2 * 4.9 + 0.7 * Math.max(0, t - 0.6) ** 2 * 6; };
// bod na plasti: s = 0 okraj, 1 = kyl
const plastX = (z, s) => sirkaV(z) * Math.pow(Math.max(0, 1 - s ** 3.2), 0.55);
// polsirka trupu vo vyske y
export const sirkaVoVyske = (z, y) => plastX(z, THREE.MathUtils.clamp((okrajY(z) - y) / (okrajY(z) - kylY(z)), 0, 1));

const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const valec = (r1, r2, h, mat, x, y, z, seg = 10) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); m.position.set(x, y, z); return m; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// siet bodov nu x nv -> geometria
function plocha(nu, nv, bod) {
  const poz = [], uv = [], idx = [], p = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { bod(i / nu, j / nv, p); poz.push(p.x, p.y, p.z); uv.push(i / nu * 3, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// pas na plasti medzi dvoma vyskami (obe strany), mierne pred trupom
function pasNaBoku(mat, y0, y1, von = 0.03, z0 = -L, z1 = L) {
  return [-1, 1].map(s => new THREE.Mesh(plocha(48, 1, (u, v, p) => {
    const z = z0 + u * (z1 - z0), y = THREE.MathUtils.lerp(y0(z), y1(z), v);
    p.set(s * (sirkaVoVyske(z, y) + von), y, z);
  }), mat));
}
function trubka(body, r, mat, seg = 64) { return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(body), seg, r, 6), mat); }

// vlajka s lebkou (canvas)
function texturaVlajky() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = '#15120f'; g.fillRect(0, 0, 128, 80);
  g.strokeStyle = g.fillStyle = '#e8e0cc'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(38, 52); g.lineTo(90, 70); g.moveTo(90, 52); g.lineTo(38, 70); g.stroke();
  g.beginPath(); g.arc(64, 30, 19, 0, 7); g.fill(); g.fillRect(53, 40, 22, 14);
  g.fillStyle = '#15120f';
  for (const x of [56, 72]) { g.beginPath(); g.arc(x, 31, 5.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// delo: skupina otocena tak, ze lokalne +x mieri von z lode; hlaven (rura) sa pri vystrele posunie dozadu
function deloModel(strana, z, mat) {
  const g = new THREE.Group();
  g.position.set(strana * DELO_X, DELO_Y, z);
  if (strana < 0) g.rotation.y = Math.PI;
  const rura = new THREE.Group();
  const hlaven = valec(0.15, 0.24, 1.55, mat.zelezo, 0.3, 0, 0, 12); hlaven.rotation.z = -Math.PI / 2;
  const hrdlo = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 6, 14).rotateY(Math.PI / 2), mat.zelezo); hrdlo.position.x = 1.07;
  const diera = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12).rotateY(Math.PI / 2), mat.cierna); diera.position.x = 1.085;
  const zadok = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat.zelezo); zadok.position.x = -0.47;
  rura.add(hlaven, hrdlo, diera, zadok);
  g.add(rura, box(0.9, 0.2, 0.62, mat.tmave, -0.1, -0.25, 0));
  for (const x of [-0.45, 0.2]) for (const dz of [-0.34, 0.34]) {
    const k = valec(0.16, 0.16, 0.09, mat.tmave, x, -0.34, dz, 10); k.rotation.x = Math.PI / 2; g.add(k);
  }
  return { g, rura };
}

// stvorcova plachta zavesena na rahne (hore y = 0, visi dole), jemne vypukla dopredu
function plachtaStvorec(sirkaHore, sirkaDole, vyska, mat) {
  const m = new THREE.Mesh(plocha(10, 8, (u, v, p) => {
    const s = THREE.MathUtils.lerp(sirkaHore, sirkaDole, v), x = (u - 0.5) * s;
    const vydutie = Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.1 + 0.8 * v));
    p.set(x, -v * vyska + 0.25 * v * v * Math.sin(Math.PI * u), -0.28 - 0.85 * vydutie);
  }), mat);
  return m;
}

export function postavPirata(S) {
  const mat = {
    trup: M(0x7a5038, { map: texturaTrupu(), roughness: 0.75, side: THREE.DoubleSide }),
    paluba: M(0xa98660, { map: texturaTrupu(), roughness: 0.85, side: THREE.DoubleSide }),
    tmave: M(0x3a2618), svetle: M(0x9a6c40), cierna: M(0x100c0a, { roughness: 1 }),
    cervena: M(0x7e2a1e, { roughness: 0.7, side: THREE.DoubleSide }),
    zelezo: M(0x25282c, { roughness: 0.45, metalness: 0.65 }), lano: M(0x8d7a55, { roughness: 0.95 }),
    okno: M(0xffc766, { emissive: 0xff9a30, emissiveIntensity: 0.7 }),
  };
  const o = [];

  // ---- trup ----
  for (const strana of [-1, 1]) o.push(new THREE.Mesh(plocha(56, 16, (u, v, p) => {
    const z = (u * 2 - 1) * L;
    p.set(strana * plastX(z, v), THREE.MathUtils.lerp(okrajY(z), kylY(z), v), z);
  }), mat.trup));
  o.push(new THREE.Mesh(plocha(16, 12, (u, v, p) => {                 // rovna zadna stena (zrkadlo)
    p.set((u * 2 - 1) * plastX(L, v), THREE.MathUtils.lerp(okrajY(L), kylY(L), v), L);
  }), mat.trup));
  o.push(...pasNaBoku(mat.cervena, () => 1.62, () => 1.86));
  o.push(...pasNaBoku(mat.tmave, () => 0.55, () => 0.78, 0.04));
  o.push(...pasNaBoku(mat.tmave, z => okrajY(z) - 0.16, z => okrajY(z), 0.04));
  for (const s of [-1, 1]) {                                          // madlo okolo paluby + kyl
    const body = [];
    for (let i = 0; i <= 30; i++) { const z = -L + i / 30 * 2 * L; body.push(V(s * (sirkaV(z) + 0.02), okrajY(z) + 0.02, z)); }
    o.push(trubka(body, 0.09, mat.tmave));
  }
  const predok = [];
  for (let i = 0; i <= 10; i++) { const z = -L + i * 0.45; predok.push(V(0, i === 0 ? okrajY(-L) + 0.2 : kylY(z) - 0.05, z)); }
  o.push(trubka(predok, 0.13, mat.tmave, 24));
  // strielne: tmave otvory a sklopene poklopy pod hlavnami
  for (const s of [-1, 1]) for (const z of DELA_Z) {
    const x = s * (sirkaVoVyske(z, DELO_Y) + 0.045);
    o.push(box(0.06, 0.52, 0.66, mat.cierna, x, DELO_Y, z));
    o.push(box(0.1, 0.1, 0.82, mat.cervena, x, DELO_Y + 0.33, z));
  }

  // ---- paluba ----
  o.push(new THREE.Mesh(plocha(48, 6, (u, v, p) => {
    const z = -L * 0.93 + u * L * 1.93;
    p.set((v * 2 - 1) * Math.max(0.02, sirkaVoVyske(z, PALUBA) - 0.02), PALUBA - 0.02, z);
  }), mat.paluba));
  for (let x = -2.4; x <= 2.41; x += 0.4) o.push(box(0.025, 0.012, 13.6, mat.tmave, x, PALUBA - 0.01, 0.9));   // spary
  // poklop do podpalubia, sudy a debny
  o.push(box(1.5, 0.22, 1.7, mat.tmave, 0, PALUBA + 0.1, 0.1), box(1.3, 0.06, 1.5, mat.cierna, 0, PALUBA + 0.22, 0.1));
  for (let i = -2; i <= 2; i++) o.push(box(0.07, 0.05, 1.5, mat.svetle, i * 0.26, PALUBA + 0.25, 0.1));
  for (const [x, z] of [[-0.8, -6.3], [-0.15, -6.5]]) o.push(valec(0.3, 0.3, 0.75, mat.svetle, x, PALUBA + 0.37, z), valec(0.315, 0.315, 0.08, mat.zelezo, x, PALUBA + 0.55, z));
  o.push(box(0.8, 0.6, 0.8, mat.svetle, 0.7, PALUBA + 0.3, -6.3));
  for (const z of [-2.9, 2.9]) for (const x of [-1.15, 1.15]) for (let i = 0; i < 4; i++) {       // pyramidy guli
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat.zelezo);
    g.position.set(x + (i < 3 ? (i % 2) * 0.24 : 0.08), PALUBA + (i < 3 ? 0.13 : 0.33), z + (i === 2 ? 0.22 : i === 3 ? 0.08 : 0)); o.push(g);
  }

  // ---- kajuta na korme, kormidlo, lavicka kormidelnika ----
  o.push(box(3.5, 1.25, 1.9, mat.trup, 0, PALUBA + 0.62, 8.65), box(3.8, 0.14, 2.2, mat.tmave, 0, PALUBA + 1.3, 8.65));
  o.push(box(0.75, 1.0, 0.07, mat.tmave, 0, PALUBA + 0.5, 7.68));
  for (const x of [-1.15, 1.15]) o.push(box(0.55, 0.38, 0.06, mat.okno, x, PALUBA + 0.75, 7.69));
  for (const x of [-1.3, 0, 1.3]) o.push(box(0.7, 0.45, 0.06, mat.okno, x, 2.25, L + 0.04), box(0.84, 0.07, 0.1, mat.tmave, x, 2.52, L + 0.04));
  o.push(valec(0.09, 0.11, 0.85, mat.tmave, 0, PALUBA + 0.42, 6.15));
  const koleso = new THREE.Group();
  koleso.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 20), mat.svetle));
  for (let i = 0; i < 4; i++) { const sp = box(1.18, 0.05, 0.05, mat.svetle, 0, 0, 0); sp.rotation.z = i * Math.PI / 4; koleso.add(sp); }
  koleso.position.set(0, PALUBA + 0.95, 6.15); o.push(koleso);
  for (const x of [-1.7, 1.7]) {                                      // lampase na korme
    o.push(valec(0.04, 0.04, 0.9, mat.zelezo, x, okrajY(L) + 0.4, L - 0.15, 6), box(0.28, 0.34, 0.28, mat.okno, x, okrajY(L) + 0.98, L - 0.15), box(0.36, 0.08, 0.36, mat.zelezo, x, okrajY(L) + 1.19, L - 0.15));
  }
  // kormidlovy list pod hladinou
  o.push(box(0.18, 2.4, 0.8, mat.tmave, 0, -0.1, L + 0.35));

  // ---- stozare, rahna a plachty ----
  const platnoMat = presvitPlatno(new THREE.MeshStandardMaterial({ color: 0xc9bb9a, map: texturaPlatna(), roughness: 0.95, side: THREE.DoubleSide, transparent: true }));
  const plachty = [], rahna = [];
  function stozar(z, vyska, kk) {
    o.push(valec(0.13 * kk, 0.26 * kk, vyska, mat.tmave, 0, PALUBA + vyska / 2, z));
    o.push(valec(0.55 * kk, 0.45 * kk, 0.14, mat.tmave, 0, PALUBA + vyska * 0.66, z, 12));    // kos
    const skupina = new THREE.Group(); skupina.position.set(0, 0, z); o.push(skupina); rahna.push(skupina);
    // [vyska rahna, sirka rahna, sirka plachty hore / dole, vyska plachty]
    for (const [y, sr, s1, s2, h] of [[vyska * 0.62, 7.6 * kk, 7.0 * kk, 7.5 * kk, vyska * 0.37], [vyska * 0.9, 5.4 * kk, 4.8 * kk, 5.8 * kk, vyska * 0.23]]) {
      const r = valec(0.07 * kk, 0.07 * kk, sr, mat.tmave, 0, PALUBA + y, -0.28, 8); r.rotation.z = Math.PI / 2; skupina.add(r);
      const zvitok = valec(0.16 * kk, 0.16 * kk, sr * 0.86, platnoMat, 0, PALUBA + y - 0.14, -0.3, 8); zvitok.rotation.z = Math.PI / 2; skupina.add(zvitok);
      const p = plachtaStvorec(s1, s2, h, platnoMat); p.position.y = PALUBA + y - 0.06; skupina.add(p); plachty.push(p);
    }
    // bocne lana k okrajom lode (rebrinky)
    for (const s of [-1, 1]) for (const dz of [-0.2, 0.5, 1.2]) o.push(spoj(V(s * 0.1, PALUBA + vyska * 0.66, z), V(s * (sirkaV(z + dz) - 0.05), okrajY(z + dz), z + dz), 0.022, mat.lano, 4));
    return V(0, PALUBA + vyska - 0.1, z);
  }
  const prednyVrch = stozar(-3.0, 11.2, 0.88), hlavnyVrch = stozar(2.9, 13.4, 1);
  // celen, ztuhy, kosatec
  const celenA = V(0, 2.7, -8.6), celenB = V(0, 4.6, -13.6);
  o.push(spoj(celenA, celenB, 0.11, mat.tmave, 8));
  o.push(spoj(prednyVrch, celenB, 0.02, mat.lano, 4), spoj(prednyVrch, hlavnyVrch, 0.02, mat.lano, 4), spoj(hlavnyVrch, V(0, okrajY(L), L - 0.2), 0.02, mat.lano, 4));
  const kosG = new THREE.BufferGeometry().setFromPoints([V(0, 10.4, -4.0), V(0, 4.75, -13.1), V(0, 3.9, -6.6)]);
  kosG.setAttribute('uv', new THREE.Float32BufferAttribute([0, 6, 9, 0, 3, 0], 2)); kosG.computeVertexNormals();
  const kos = new THREE.Mesh(kosG, platnoMat); o.push(kos);
  const vlajka = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.2).translate(1.0, 0, 0), new THREE.MeshStandardMaterial({ map: texturaVlajky(), roughness: 0.9, side: THREE.DoubleSide }));
  vlajka.position.set(0, PALUBA + 14.0, 2.9);
  vlajka.name = 'vlajka';                                              // hladanost.js ju vie vymeniť
  o.push(vlajka, valec(0.04, 0.05, 1.6, mat.tmave, 0, PALUBA + 14.0, 2.9, 6));

  // ---- dela ----
  const dela = [];
  for (const strana of [-1, 1]) for (const z of DELA_Z) {
    const d = deloModel(strana, z, mat);
    o.push(d.g);
    dela.push({ strana, z, rura: d.rura, ustie: V(strana * (DELO_X + 1.15), DELO_Y, z), spat: 0 });
  }

  // rozvinutie (v 0..1) a natocenie rahien podla vetra; priehladnost = ked sa kormidelnik pozera cez plachty
  let uhol = 0, cas = 0, otocKolesa = 0;
  function animujPlachty(dt, v, rel, k) {
    cas += dt;
    uhol = THREE.MathUtils.damp(uhol, THREE.MathUtils.clamp(rel * 0.45, -0.6, 0.6), 1.6, dt);
    for (const r of rahna) r.rotation.y = uhol;
    for (const p of plachty) { p.scale.set(1, 0.05 + 0.95 * v, 0.1 + 0.9 * v); p.visible = v > 0.02; }
    kos.visible = v > 0.3;
    vlajka.rotation.y = -(rel + Math.PI / 2) + Math.sin(cas * 6) * 0.14;
    otocKolesa = THREE.MathUtils.damp(otocKolesa, k.uhlRych * 3.5, 5, dt);
    koleso.rotation.z = otocKolesa;
    platnoMat.opacity = THREE.MathUtils.damp(platnoMat.opacity, k.priehladnePlachty ? 0.38 : 1, 5, dt);
  }

  o.forEach(m => m.traverse(c => { if (c.isMesh) c.castShadow = true; }));
  return { objekty: o, plachta: null, padlo: null, K: 1, S, dela, animujPlachty };
}

// staty pre kanoe.js (DRUHY.piratska)
export const PIRAT = {
  dlzka: 20, sirka: 2.9, hlbka: 1.5, zdvih: 1.0, pad: 3.2, plachta: 9, zat: 0.26, odpor: 0.8, ponor: 1.25,
  rozchod: 2.8, boky: [-2.6, 2.6], rollK: 0.4, sym: true, sedadlo: [0, PALUBA, 6.75], stoji: true, kam: 12, kamY: 5.2, kotvaY: 2.1, hit: 3.0, nazov: 'Pirátska loď',
  maska: [2.05, -6.8, 9.6, 1.45],
  paluba: {
    x: [-2.5, 2.5], z: [-7.4, 7.35], y: PALUBA, polsirka: z => sirkaVoVyske(z, PALUBA + 0.3) - 0.35,
    boxy: [
      ...DELA_Z.flatMap(z => [[-3, -1.55, z - 0.42, z + 0.42], [1.55, 3, z - 0.42, z + 0.42]]),
      [-0.8, 0.8, -0.8, 1.0], [-0.25, 0.25, -3.25, -2.75], [-0.28, 0.28, 2.62, 3.18], [-0.25, 0.25, 6.0, 6.3], [-1.15, 1.15, -6.9, -5.9],
    ],
  },
};
