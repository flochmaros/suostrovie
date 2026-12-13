// Skalne polia v mori: viditelne zhluky skal, stlpov a plochych platni (nie ostrovy) s uzkymi prielivmi, okolo nich pena a prieboj.
// Deterministicky zo SEED. Hustota: pasmo 4 husto (stovky zhlukov), pasmo 3 par desiatok, pasmo 2 takmer nic, pasmo 1 nic.
// Hustejsie na barierovych retaziach (polomerRetaze), pri vonkajsom okraji Burkoveho prstenca, v Zubatej skratke a na vonkajsich
// skalach Cintorina lodi (Vrakovy tah). V strede prudov (tabulka v NAVRH.md) je volno, skaly lezia az pri ich okrajoch.
// Kolizie: skaly sa pridavaju do zoznamu utesov (utesy.js), takze lod narazi cez existujuci narazUtesu.
// API:  generujPolia(volne)            [{ x, z, r, vrch, tvar, pas:'pole', faza, zhluk }]  (vola utesy.js; volne(x,z,r) = volna voda)
//       initSkalyMore(scena, utesy)    modely (instancing po sektoroch) + pena; utesy = zoznam podvodnych utesov (dostanu penu)
//       aktualizujSkalyMore(dt, t, x, z)  viditelnost sektorov a animacia peny
//       stavSkal()                     pre konzolu hra.skaly()
import * as THREE from 'three';
import { pasmo, vzdialenostOdStartu, polomerRetaze, POCET_RETAZI, MENOVANE_OSTROVY, ostrovVBunke, vyskaTerenu, SEED, BUNKA } from './svet.js';
import { VRSTVA_VODA } from './grafika.js';
import { rng, distUsecka } from './ostrovy/pomoc.js';

const CELA = 240;
// volna voda: nie na rucnych ostrovoch (+ pas 110 m: pristavy, mola), nie pri ostrovcekoch, dost hlboko
function volne(x, z, r) {
  for (const m of MENOVANE_OSTROVY) if (Math.max(Math.abs(x - m.x), Math.abs(z - m.z)) < m.ext + 90 + r) return false;
  const bx = Math.floor(x / BUNKA), bz = Math.floor(z / BUNKA);
  for (let a = bx - 1; a <= bx + 1; a++) for (let b = bz - 1; b <= bz + 1; b++) {
    const o = ostrovVBunke(a, b);
    if (o && Math.hypot(o.x - x, o.z - z) < (o.R ?? 60) * 1.5 + 45 + r) return false;
  }
  return vyskaTerenu(x, z) < -3;
}                                     // mriezka kandidatov na zhluky (m)

// ---------- hustota ----------
const HUSTOTA = { 1: 0, 2: 0.006, 3: 0.07, 4: 0.5 };  // pravdepodobnost zhluku na bunku mriezky
const BONUS = { retaz: 2.4, prstenec: 2.0, skratka: 5, cintorin: 4 };

// ---------- pruhy (NAVRH.md): body trasy, polosirka jadra, ktore ostane volne (m) ----------
const PRUDY = [
  { m: 'Domovsky kolotoc', j: 60, b: [[700, -450], [1150, -100], [1450, 450], [1000, 1000], [400, 1350], [-250, 1050], [-700, 600], [-750, -150], [-200, -700], [700, -450]] },
  { m: 'Zivicna stopa', j: 70, b: [[300, -700], [500, -1150]] },
  { m: 'Zivicny navrat', j: 70, b: [[850, -1300], [1000, -600]] },
  { m: 'Mangrovovy tah', j: 70, b: [[-700, 700], [-1150, 650]] },
  { m: 'Mangrovovy navrat', j: 70, b: [[-1200, 350], [-750, 0]] },
  { m: 'Zelezna cesta', j: 80, b: [[-1350, 200], [-600, -850], [500, -950], [1500, -800], [2400, -650], [2650, -600]] },
  { m: 'Sirny navrat', j: 80, b: [[2750, 400], [2000, 700], [1500, 900], [1000, 1000], [300, 1450], [-400, 1300], [-1100, 1000], [-1350, 850]] },
  { m: 'Teply prieliv', j: 70, b: [[3050, -250], [3080, 100]] },
  { m: 'Tichy prud', j: 70, b: [[700, 1350], [1500, 1900], [2150, 2250]] },
  { m: 'Zatocky navrat', j: 70, b: [[2550, 2100], [2900, 1200], [3050, 650]] },
  { m: 'Brana burok', j: 90, b: [[3350, 380], [4150, 550]] },
  { m: 'Dlha cesta domov', j: 80, b: [[4000, -1000], [3300, -1100], [2200, -1500], [1300, -1500], [900, -450]] },
  { m: 'Perlova spojka', j: 70, b: [[4400, 250], [4350, -500], [4300, -850]] },
  { m: 'Zubata skratka', j: 55, b: [[4750, 450], [4940, 0], [5200, -500]] },
  { m: 'Paseracky kanal', j: 60, b: [[5300, -1480], [5300, -1050]] },
  { m: 'Vrakovy tah', j: 70, b: [[5300, 1500], [4750, 1450]] },
  { m: 'Severna brana', j: 90, b: [[560, -1950], [450, -3000], [200, -3600]] },
  { m: 'Zapadny navrat', j: 80, b: [[-4100, 200], [-2800, 450], [-1900, 600]] },
  { m: 'Juzny navrat', j: 80, b: [[420, 4300], [1200, 3300], [2200, 2700]] },
];
const VIR = { x: 5450, z: 800, r: 250 };               // Vir Kotla (volny, kraken ma svoje more)
const PRSTENEC = { d: 4600, j: 75 };                  // Burkovy prstenec: nominalna vzdialenost od startu, polosirka jadra
const PROTIPRUD = { d: 4100, j: 50 };
const SKRATKA = PRUDY.find(p => p.m === 'Zubata skratka').b, VRAKOVY = PRUDY.find(p => p.m === 'Vrakovy tah').b;

const doPrudu = (x, z, p) => Math.min(...p.b.slice(1).map((b, i) => distUsecka(x, z, ...p.b[i], ...b)));
function vJadre(x, z, okraj = 0) {                    // x,z lezi v strede niektoreho prudu?
  for (const p of PRUDY) if (doPrudu(x, z, p) < p.j + okraj) return true;
  if (Math.hypot(x - VIR.x, z - VIR.z) < VIR.r + okraj) return true;
  const d = vzdialenostOdStartu(x, z);
  return Math.abs(d - PRSTENEC.d) < PRSTENEC.j + okraj || Math.abs(d - PROTIPRUD.d) < PROTIPRUD.j + okraj;
}
function bonusMiesta(x, z) {
  let b = 1;
  const a = Math.atan2(z - BUNKA / 2, x - BUNKA / 2), d = Math.hypot(x - BUNKA / 2, z - BUNKA / 2);
  for (let k = 0; k < POCET_RETAZI; k++) if (Math.abs(d - polomerRetaze(k, a)) < 130) b = Math.max(b, BONUS.retaz);
  const dn = vzdialenostOdStartu(x, z);
  if (dn > PRSTENEC.d + PRSTENEC.j && dn < PRSTENEC.d + PRSTENEC.j + 130) b = Math.max(b, BONUS.prstenec);   // vonkajsi okraj prstenca
  if (doPrudu(x, z, { b: SKRATKA }) < 260) b = Math.max(b, BONUS.skratka);
  if (doPrudu(x, z, { b: VRAKOVY }) < 330 || Math.hypot(x - 4750, z - 1450) < 330) b = Math.max(b, BONUS.cintorin);
  return b;
}

// ---------- generovanie ----------
const TVARY = {
  balvan: { r: [2, 4.2], vrch: [0.7, 2.4] },
  stlp: { r: [1.7, 3.2], vrch: [5, 13] },
  platna: { r: [4, 7.5], vrch: [0.02, 0.28] },
};
let polia = null;
export function generujPolia() {
  if (polia) return polia;
  polia = [];
  const maxB = 1700;                                    // |x|,|z| do ~6500 m (pasmo 4 ma okraj 5400 * 1.12)
  const i0 = Math.floor(-6600 / CELA), i1 = Math.ceil(6600 / CELA);
  let zhluk = 0;
  for (let i = i0; i < i1; i++) for (let j = i0; j < i1; j++) {
    const r = rng((SEED * 31 + i * 7919 + j * 104729) >>> 0);
    const cx = (i + 0.15 + r() * 0.7) * CELA, cz = (j + 0.15 + r() * 0.7) * CELA, p = r(), n = r();
    const pm = pasmo(cx, cz), h = HUSTOTA[pm] ?? 0;
    if (!h || Math.abs(cx - BUNKA / 2) > maxB * 4 || p > h * bonusMiesta(cx, cz)) continue;
    if (!volne(cx, cz, 30) || vJadre(cx, cz, 25)) continue;
    // zhluk: pretiahnuty (os `os`), pri vacsich s priechodom (prieliv) podel dlhej osi
    const os = r() * Math.PI, c = Math.cos(os), s = Math.sin(os);
    const pocet = 4 + Math.floor(n * n * 10), dlzka = 25 + r() * 55, sirka = 12 + r() * 22, prieliv = pocet >= 8 ? 6 + r() * 5 : 0;
    const mojeSkaly = [];
    for (let pokus = 0; pokus < pocet * 12 && mojeSkaly.length < pocet; pokus++) {
      const u = (r() + r() - 1) * dlzka, v = (r() + r() - 1) * sirka;
      if (prieliv && Math.abs(v) < prieliv) continue;
      const x = cx + c * u - s * v, z = cz + s * u + c * v;
      const q = r(), tvar = q < 0.5 ? 'balvan' : q < 0.72 ? 'stlp' : 'platna', T = TVARY[tvar];
      const rr = T.r[0] + r() * (T.r[1] - T.r[0]);
      if (mojeSkaly.some(o => Math.hypot(o.x - x, o.z - z) < o.r + rr + 7)) continue;
      if (vJadre(x, z, rr) || !volne(x, z, rr)) continue;
      mojeSkaly.push({ x, z, r: rr, vrch: T.vrch[0] + r() * (T.vrch[1] - T.vrch[0]), tvar, pas: 'pole', faza: r(), zhluk });
    }
    if (mojeSkaly.length >= 2) { polia.push(...mojeSkaly); zhluk++; }
  }
  return polia;
}

// ---------- modely (vrch v y = 0, spodok hlboko pod vodou; skaluje sa podla polomeru) ----------
function skalaGeo(hore, dole, vyska, strany, rozptyl, seed, zdvih = 0) {
  const r = rng(seed), g = new THREE.CylinderGeometry(hore, dole, vyska, strany, 4).toNonIndexed(), p = g.attributes.position, posun = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
    if (!posun.has(k)) posun.set(k, [1 - rozptyl + r() * rozptyl * 2, (r() - 0.5) * rozptyl * 1.6]);
    const [s, dy] = posun.get(k);
    p.setXYZ(i, p.getX(i) * s, p.getY(i) - vyska / 2 + zdvih + (p.getY(i) > vyska * 0.4 ? dy : 0), p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}
const GEO = {
  balvan: () => skalaGeo(0.45, 1.05, 8, 7, 0.28, 3),
  stlp: () => skalaGeo(0.35, 0.95, 16, 6, 0.18, 5),     // vysoky, zuzujuci sa
  platna: () => skalaGeo(0.85, 1.1, 4, 8, 0.15, 7),     // plocha, siroka
};
// mokry tmavsi spodok: farba podla svetovej vysky (pri vode tmava, vyssie sivomodra, cim vyssie tym svetlejsia)
function materialSkaly() {
  const m = new THREE.MeshStandardMaterial({ color: 0x4a5461, roughness: 0.9, flatShading: true });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 wp0 = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vWY = wp0.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float mokro = smoothstep(0.9, 2.6, vWY);
      diffuseColor.rgb *= mix(vec3(0.34, 0.37, 0.42), vec3(1.0), mokro) * (0.86 + 0.22 * smoothstep(2.0, 9.0, vWY));`);
  };
  return m;
}

// pena: ploche kruhy s hrubym okrajom, pulzuju (lamu sa vlny); texturu kreslime na platno
function texturaPeny() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), r = rng(11), id = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot(x - N / 2, y - N / 2) / (N / 2), uhol = Math.atan2(y - N / 2, x - N / 2);
    const okraj = 0.62 + 0.14 * Math.sin(uhol * 7 + 1) + 0.08 * Math.sin(uhol * 13 + 2);
    const kruh = d < okraj ? Math.min(1, (okraj - d) * 5) : 0, vnutro = d < 0.3 ? 0.35 : 1;
    const smum = 0.55 + 0.45 * Math.sin(x * 0.55 + Math.sin(y * 0.4) * 2) * Math.sin(y * 0.5 + Math.sin(x * 0.3) * 2);
    const a = kruh * vnutro * Math.min(1, smum + 0.35) * (0.8 + r() * 0.2), k = (y * N + x) * 4;
    id.data[k] = 245; id.data[k + 1] = 250; id.data[k + 2] = 252; id.data[k + 3] = Math.round(255 * a);
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const SEKTORY = 32, DOHLAD = { balvan: 1500, stlp: 2600, platna: 1100, pena: 1300 };
const sektory = [];     // { im, druh, zhluky, kruh }
const uT = { value: 0 };
let zapnute = true, vsetky = [], polePocet = 0, scenaRef = null;

export function initSkalyMore(scena, utesy) {
  scenaRef = scena;
  vsetky = generujPolia().slice();
  polePocet = vsetky.length;
  const mat = materialSkaly(), geo = Object.fromEntries(Object.entries(GEO).map(([k, f]) => [k, f()]));
  const o = new THREE.Object3D();
  const sektor = u => Math.floor((Math.atan2(u.z - BUNKA / 2, u.x - BUNKA / 2) + Math.PI) / (2 * Math.PI) * SEKTORY) % SEKTORY;
  const skupiny = {};
  const daj = (druh, u) => ((skupiny[druh] ??= Array.from({ length: SEKTORY }, () => []))[sektor(u)]).push(u);
  for (const u of vsetky) { daj(u.tvar, u); daj('pena', { x: u.x, z: u.z, s: u.r * (u.tvar === 'platna' ? 2.9 : 2.5) + u.vrch * 0.2, a: u.faza }); }
  // podvodne utesy: pena (aj tie, co su hlboko pod hladinou, aby ich bolo vidno z dialky)
  for (const u of utesy) daj('pena', { x: u.x, z: u.z, s: u.r * (u.vrch > 0.5 ? 2.6 : 2.2), a: u.faza, utes: true });
  for (const druh of ['balvan', 'stlp', 'platna']) for (const zoz of skupiny[druh] ?? []) if (zoz.length) {
    const im = new THREE.InstancedMesh(geo[druh], mat, zoz.length);
    zoz.forEach((u, i) => {
      o.position.set(u.x, u.vrch, u.z); o.rotation.set(0, u.faza * 6.28, 0);
      const s = druh === 'platna' ? 1 : druh === 'stlp' ? 1 : 1;
      o.scale.set(u.r * s, druh === 'platna' ? 1 : druh === 'stlp' ? 1 : u.r * 0.5 + 0.5, u.r * s * (druh === 'platna' ? 0.8 : 1)); o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.receiveShadow = im.castShadow = true;
    im.computeBoundingSphere(); im.visible = false; sektory.push({ im, druh }); scena.add(im);
  }
  // pena
  const penaMat = new THREE.MeshBasicMaterial({ map: texturaPeny(), transparent: true, depthWrite: false, opacity: 0.85, fog: true });
  penaMat.onBeforeCompile = sh => {
    sh.uniforms.uT = uT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; varying float vPulz;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      float fz = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      float cyk = 0.5 + 0.5 * sin(uT * 1.5 + fz);
      transformed.xy *= 0.9 + 0.22 * cyk; vPulz = 0.55 + 0.45 * cyk;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPulz;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a *= vPulz;\n#include <opaque_fragment>');
  };
  const penaGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  for (const zoz of skupiny.pena ?? []) if (zoz.length) {
    const im = new THREE.InstancedMesh(penaGeo, penaMat, zoz.length);
    zoz.forEach((u, i) => { o.position.set(u.x, 0.55, u.z); o.rotation.set(0, u.a * 6.28, 0); o.scale.set(u.s, 1, u.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.computeBoundingSphere(); im.visible = false; im.renderOrder = 3; im.layers.set(VRSTVA_VODA);   // len v hlavnom prechode (nie v textúre dna pre vodu)
    sektory.push({ im, druh: 'pena' }); scena.add(im);
  }
  registrujKonzolu();
}

export function aktualizujSkalyMore(dt, t, x, z) {
  uT.value = t;
  for (const s of sektory) { const k = s.im.boundingSphere; s.im.visible = zapnute && Math.hypot(k.center.x - x, k.center.z - z) < k.radius + DOHLAD[s.druh]; }
}

// ---------- konzola ----------
function stavSkal() {
  const pocty = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, zhluky = { 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set() };
  for (const u of vsetky) { const p = pasmo(u.x, u.z); pocty[p]++; zhluky[p].add(u.zhluk); }
  const tvary = {}; for (const u of vsetky) tvary[u.tvar] = (tvary[u.tvar] ?? 0) + 1;
  return { skaly: vsetky.length, zhlukyPoPasmach: Object.fromEntries(Object.entries(zhluky).map(([p, s]) => [p, s.size])), skalyPoPasmach: pocty, tvary, sektoryZobrazene: sektory.filter(s => s.im.visible).length, sektoryVsetky: sektory.length };
}
export { stavSkal };
function registrujKonzolu() {
  const cakaj = setInterval(() => {
    const h = window.hra; if (!h) return;
    clearInterval(cakaj);
    h.skaly = (co, ...arg) => {
      const px = h.vKanoe ? h.kanoe.poz.x : h.hrac.poz.x, pz = h.vKanoe ? h.kanoe.poz.y : h.hrac.poz.z;
      const najblizsi = () => {
        let b = null, bd = 1e9;
        for (const u of vsetky) { const d = Math.hypot(u.x - px, u.z - pz); if (d < bd) { bd = d; b = u; } }
        return b && { zhluk: b.zhluk, x: Math.round(b.x), z: Math.round(b.z), vzdialenost: Math.round(bd), tvar: b.tvar };
      };
      const sem = (x, z) => {                          // teleport (hrac aj lod) na volnu vodu blizko bodu
        if (h.vKanoe) h.kanoe.poz.set(x, z); h.hrac.poz.set(x, 2, z); return { x: Math.round(x), z: Math.round(z) };
      };
      if (co === 'zobraz') { zapnute = arg[0] !== false; return zapnute; }   // len na meranie FPS
      if (co === 'najblizsi') return najblizsi();
      if (co === 'tp') {                               // hra.skaly('tp', cislo zhluku | pasmo) -> k zhluku, 80 m juzne od neho
        const z = typeof arg[0] === 'number' ? vsetky.find(u => u.zhluk === arg[0]) : vsetky.find(u => pasmo(u.x, u.z) === 4);
        return z ? sem(z.x, z.z + 80) : 'nic';
      }
      if (co === 'zhluk') { const zoz = vsetky.filter(u => u.zhluk === arg[0]); return zoz; }
      return { ...stavSkal(), najblizsi: najblizsi() };
    };
  }, 400);
}
