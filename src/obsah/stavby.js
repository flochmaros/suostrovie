// Stavby a nabytok pre stavebne menu (B). Kazdy model = jeden Group s 1-4 zlucenymi meshmi (podla materialu).
// Geometrie sa vyrabaju raz na urovni modulu, model() len vytvori nove Mesh so zdielanou geometriou.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ik } from '../ikony.js';

const M = 2;                                   // mriezka 2 m
const PI = Math.PI;

// ---------- materialy ----------
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });
const DREVO = mat(0x8a6240);
const KMEN = mat(0x74512f, { roughness: 0.95 });
const SLAMA = mat(0xa8873f, { roughness: 1 });
const BAMBUS = mat(0xc4ad55);
const LANO = mat(0xb89a68, { roughness: 1 });
const KAMEN = mat(0x8c8a82, { roughness: 1 });
const SAZE = mat(0x2b2623, { roughness: 1 });
const LIST = mat(0x3f7f3c, { side: THREE.DoubleSide });
const HLINA = mat(0xa5593a);
// kamenna pec: tri odtiene kamena, zacadeny kamen a malta v skarach
const PEC1 = mat(0x776b5a, { roughness: 1 }), PEC2 = mat(0x675a4a, { roughness: 1 }), PEC3 = mat(0x866f54, { roughness: 1 });
const PEC_CADY = mat(0x433d37, { roughness: 1 }), MALTA = mat(0x4a433a, { roughness: 1 });
const PLATNO = mat(0xd9c79a, { side: THREE.DoubleSide, roughness: 1 });
const CERVENA = mat(0xa8402f);
const VLAJKA = mat(0xb8442f, { side: THREE.DoubleSide, roughness: 1 });
const BIELA = mat(0xe8dcc0);
const TYRKYS = mat(0x2f7f7a);
const RYBA = mat(0xb4c2c8, { roughness: 0.5 });
const KOV = mat(0x4a4a4e, { roughness: 0.6, metalness: 0.3 });
const VODA = mat(0x3a86b8, { roughness: 0.2, transparent: true, opacity: 0.85 });
const PLAMEN = mat(0xff8a20, { emissive: 0xff7a10, emissiveIntensity: 1.6 });
const PLAMEN2 = mat(0xffd860, { emissive: 0xffc040, emissiveIntensity: 1.8 });
const LAMPION = mat(0xffe0a0, { emissive: 0xffb050, emissiveIntensity: 1.4 });
const UHLIK = mat(0x5a1a10, { emissive: 0xc03010, emissiveIntensity: 0.8 });
for (const m of [PLAMEN, PLAMEN2, LAMPION, UHLIK]) m.userData.bezTiena = true;

// ---------- pomocnici na geometriu ----------
const tr = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  return g.translate(x, y, z);
};
const B = (w, h, d, ...r) => tr(new THREE.BoxGeometry(w, h, d), ...r);
const C = (rt, rb, h, seg, ...r) => tr(new THREE.CylinderGeometry(rt, rb, h, seg), ...r);
const Sph = (sx, sy, sz, x, y, z) => new THREE.SphereGeometry(1, 6, 4).scale(sx, sy, sz).translate(x, y, z);

// zlozi model z dielov [[material, [geometrie]], ...] - zluci geometrie podla materialu
function zloz(casti) {
  const hotove = casti.map(([m, geos]) => [m, geos.length > 1 ? mergeGeometries(geos) : geos[0]]);
  return () => {
    const g = new THREE.Group();
    for (const [m, geo] of hotove) {
      const me = new THREE.Mesh(geo, m);
      me.castShadow = me.receiveShadow = !m.userData.bezTiena;
      g.add(me);
    }
    return g;
  };
}

// deterministicke nahodne cisla (aby kamene boli vzdy rovnake)
let semeno = 11;
const rnd = () => { semeno = (semeno * 16807) % 2147483647; return semeno / 2147483647; };

// rad kamenov od A po B (vo vodorovnej rovine) - steny pece
function kamene(ax, az, bx, bz, riadky, y0, v, hr) {
  const out = [];
  const dx = bx - ax, dz = bz - az, dlzka = Math.hypot(dx, dz), uhol = -Math.atan2(dz, dx);
  for (let r = 0; r < riadky; r++) {
    let t = 0, prvy = true;
    while (t < dlzka - 0.01) {
      let w = prvy && r % 2 ? 0.17 : 0.3 + rnd() * 0.12;
      prvy = false;
      w = Math.min(w, dlzka - t);
      const c = t + w / 2;
      out.push(B(w * 1.03, v * (0.92 + rnd() * 0.14), hr * (0.9 + rnd() * 0.2),
        ax + dx / dlzka * c, y0 + r * v, az + dz / dlzka * c, 0, uhol + (rnd() - 0.5) * 0.18, 0));
      t += w;
    }
  }
  return out;
}

// ---------- kamenna pec ----------
let sp = 23;                                   // vlastne nahodne cisla, aby sa nezmenili kamene ostatnych stavieb
const rp = () => { sp = (sp * 16807) % 2147483647; return sp / 2147483647; };
// obly nepravidelny kamen: kocka s mriezkou 2x2x2 (48 trojuholnikov), rohy zaoblene a kazdy bod trochu posunuty
function kamenPece(w, h, d, x, y, z, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), p = g.attributes.position;
  const posun = new Map();                       // rovnaky bod na dvoch stenach = rovnaky posun (bez dier)
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], k = v.join();
    if (!posun.has(k)) {
      const oblo = [1, 0.97, 0.9, 0.77][v.filter(a => a !== 0).length];     // hrany a rohy viac dnu
      posun.set(k, v.map(a => a * oblo * 1.04 + (rp() - 0.5) * 0.13));
    }
    p.setXYZ(i, ...posun.get(k));
  }
  return tr(g.scale(w, h, d), x, y, z, 0, ry, rz);
}
// kamenna pec: otvor je vpredu (-z), komin vzadu; rozmery ako povodne (kolizia a dym sa nemenia)
function castiPece() {
  const kam = [[], [], []], cady = [], malta = [];
  const daj = (...a) => kam[Math.floor(rp() * 3)].push(kamenPece(...a));
  const rad = (ax, az, bx, bz, y, v, hr) => {                // jeden rad kamenov od A po B s nahodnymi dlzkami
    const dx = bx - ax, dz = bz - az, dlzka = Math.hypot(dx, dz), n = Math.max(1, Math.round(dlzka / 0.32));
    const w = Array.from({ length: n }, () => 0.7 + rp() * 0.6), spolu = w.reduce((a, b) => a + b);
    let t = 0;
    for (const k of w) {
      const s = k / spolu * dlzka, c = (t + s / 2) / dlzka;
      daj(s - 0.012, v * (0.88 + rp() * 0.14), hr * (0.9 + rp() * 0.18), ax + dx * c, y + (rp() - 0.5) * 0.025, az + dz * c,
        -Math.atan2(dz, dx) + (rp() - 0.5) * 0.12, (rp() - 0.5) * 0.09);
      t += s;
    }
  };
  const vysky = [0.25, 0.21, 0.23, 0.19, 0.22];
  let y = 0;
  for (const v of vysky) {
    rad(-0.55, -0.64, -0.55, 0.62, y + v / 2, v, 0.25);
    rad(0.55, -0.64, 0.55, 0.62, y + v / 2, v, 0.25);
    rad(-0.43, 0.52, 0.43, 0.52, y + v / 2, v, 0.22);
    y += v;
  }
  // predok: zarubne, klenba z klinov a kamene nad nou
  for (const s of [-1, 1]) for (const [yy, h] of [[0.11, 0.22], [0.33, 0.2]]) daj(0.16, h, 0.22, s * 0.41, yy, -0.54, 0, (rp() - 0.5) * 0.08);
  for (let i = 0; i < 7; i++) {
    const a = PI * (i + 0.5) / 7, g = kamenPece(0.155, 0.17, 0.25, Math.cos(a) * 0.4, 0.42 + Math.sin(a) * 0.4, -0.545, 0, a - PI / 2);
    (i > 1 && i < 5 ? cady : kam[i % 3]).push(g);
  }
  rad(-0.44, -0.54, -0.24, -0.54, 0.75, 0.17, 0.2);
  rad(0.24, -0.54, 0.44, -0.54, 0.75, 0.17, 0.2);
  cady.push(kamenPece(0.36, 0.17, 0.21, 0.03, 0.96, -0.535));
  rad(-0.45, -0.54, -0.15, -0.54, 0.95, 0.2, 0.21);
  rad(0.21, -0.54, 0.45, -0.54, 0.95, 0.2, 0.21);
  rad(-0.44, -0.54, 0.44, -0.54, 1.07, 0.09, 0.2);
  // vrchne platne
  for (const [x, z, w, d] of [[-0.43, -0.34, 0.65, 0.68], [0.3, -0.36, 0.83, 0.66], [-0.28, 0.35, 0.9, 0.68], [0.48, 0.34, 0.6, 0.66]])
    daj(w, 0.13, d, x, 1.165 + (rp() - 0.5) * 0.015, z, (rp() - 0.5) * 0.08);
  // komin: striedavo previazane kamene, hore uzsi; posledne dva rady zacadene
  for (let i = 0, yy = 1.23; i < 7; i++) {
    const v = 0.19 + rp() * 0.035, a = 0.56 - i * 0.015, hr = 0.15, o = (i % 2 ? 1 : -1) * hr / 2;
    for (const [x, z, ry] of [[o, -a / 2 + hr / 2, 0], [-o, a / 2 - hr / 2, 0], [-a / 2 + hr / 2, -o, PI / 2], [a / 2 - hr / 2, o, PI / 2]]) {
      const g = kamenPece(a - hr - 0.005, v * 0.98, hr, x, yy + v / 2, 0.35 + z, ry + (rp() - 0.5) * 0.08);
      (i > 5 ? cady : kam[Math.floor(rp() * 3)]).push(g);
    }
    yy += v;
  }
  for (const [x, z, w, d] of [[0, -0.23, 0.6, 0.16], [0, 0.23, 0.6, 0.16], [-0.23, 0, 0.16, 0.34], [0.23, 0, 0.16, 0.34]])
    cady.push(kamenPece(w, 0.09, d, x, 2.72, 0.35 + z));
  // malta za kamenmi (vidno ju len v skarach)
  malta.push(B(0.17, 1.1, 1.12, -0.53, 0.55, -0.01), B(0.17, 1.1, 1.12, 0.53, 0.55, -0.01), B(0.9, 1.1, 0.14, 0, 0.55, 0.5),
    B(1.3, 0.06, 1.2, 0, 1.11, 0), B(0.38, 1.46, 0.38, 0, 1.94, 0.35));
  const celo = new THREE.Shape();                            // celo s klenutym otvorom
  celo.moveTo(-0.5, 0); celo.lineTo(-0.34, 0); celo.lineTo(-0.34, 0.42); celo.absarc(0, 0.42, 0.34, PI, 0, true);
  celo.lineTo(0.34, 0); celo.lineTo(0.5, 0); celo.lineTo(0.5, 1.12); celo.lineTo(-0.5, 1.12);
  malta.push(new THREE.ExtrudeGeometry(celo, { depth: 0.12, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -0.57));
  return [
    [PEC1, kam[0]], [PEC2, kam[1]], [PEC3, kam[2]], [PEC_CADY, cady],
    [MALTA, malta.map(g => g.index ? g.toNonIndexed() : g)],
    [SAZE, [B(0.92, 0.06, 1.05, 0, 0.03, -0.02), B(0.88, 0.8, 0.02, 0, 0.43, 0.39), B(0.02, 0.8, 0.9, -0.405, 0.43, -0.02), B(0.02, 0.8, 0.9, 0.405, 0.43, -0.02), B(0.3, 0.02, 0.3, 0, 2.74, 0.35)]],
  ];
}

// ---------- steny ----------
// zrubove kmene pozdlz X (ako stena v stavba.js); vynechaj[i] = [od, do] = medzera v i-tom rade
function kmeneSteny(vynechaj = {}) {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const y = 0.2 + i * 0.4, m = vynechaj[i];
    if (!m) { out.push(C(0.2, 0.2, M + 0.15, 7, 0, y, 0, 0, 0, PI / 2)); continue; }
    for (const [a, b] of [[-1.075, m[0]], [m[1], 1.075]]) out.push(C(0.2, 0.2, b - a, 7, (a + b) / 2, y, 0, 0, 0, PI / 2));
  }
  return out;
}

// ---------- hamaka (latka s prehybom) ----------
function geoHamaka() {
  const g = new THREE.PlaneGeometry(2.5, 0.8, 10, 2).rotateX(-PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, 1.35 - 0.6 * (1 - (x / 1.25) ** 2) + 0.12 * (z / 0.4) ** 2);
  }
  g.computeVertexNormals();
  return g;
}

// vlajka s vlnenim
function geoVlajka() {
  const g = new THREE.PlaneGeometry(1, 0.6, 5, 1).translate(0.5, 0, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.06 * p.getX(i));
  g.computeVertexNormals();
  return g;
}

// ryba visiaca na snurke: [x, y stredu]
const ryby = (xs, yHore, dlzka) => {
  const telo = [], ocas = [], snurky = [];
  for (const x of xs) {
    const y = yHore - 0.1 - dlzka;
    telo.push(Sph(0.07, 0.2, 0.035, x, y, 0));
    ocas.push(B(0.12, 0.1, 0.015, x, y - 0.22, 0, 0, 0, 0.2));
    snurky.push(C(0.007, 0.007, dlzka, 4, x, yHore - 0.05 - dlzka / 2, 0));
  }
  return [[RYBA, [...telo, ...ocas]], [LANO, snurky]];
};

// ---------- definicie ----------
export const STAVBY = {
  stena_okno: {
    meno: 'Stena s oknom', ikona: ik('window', '#a87340'), skupina: 'Stavba', kluc: 'drevo',
    suroviny: [['drevo', 4], ['vlakno', 1]],
    popis: 'Zrubová stena s oknom a bambusovými mrežami.',
    prichyt: 'stena', polomer: 0.5,
    model: zloz([
      [KMEN, kmeneSteny({ 2: [-0.4, 0.4], 3: [-0.4, 0.4] })],
      [DREVO, [B(0.1, 0.8, 0.46, -0.45, 1.2, 0), B(0.1, 0.8, 0.46, 0.45, 1.2, 0),
        B(1.0, 0.08, 0.54, 0, 0.8, 0), B(1.0, 0.08, 0.46, 0, 1.6, 0)]],
      [BAMBUS, [-0.2, 0, 0.2].map(x => C(0.022, 0.022, 0.8, 5, x, 1.2, 0))],
    ]),
  },

  stena_dvere: {
    meno: 'Stena s dverami', ikona: ik('wooden-door', '#a87340'), skupina: 'Stavba', kluc: 'drevo',
    suroviny: [['drevo', 4], ['vlakno', 1]],
    popis: 'Zrubová stena s otvorom na dvere. Prejdeš cez ňu.',
    prichyt: 'stena', polomer: 0,
    model: zloz([
      [KMEN, kmeneSteny({ 0: [-0.5, 0.5], 1: [-0.5, 0.5], 2: [-0.5, 0.5], 3: [-0.5, 0.5], 4: [-0.5, 0.5] })],
      [DREVO, [B(0.1, 1.8, 0.46, -0.55, 0.9, 0), B(0.1, 1.8, 0.46, 0.55, 0.9, 0),
        B(1.2, 0.2, 0.46, 0, 1.9, 0)]],
      [LANO, [C(0.03, 0.03, 0.14, 5, 0.5, 1.0, 0.24, PI / 2)]],
    ]),
  },

  plot: {
    meno: 'Bambusový plot', ikona: ik('stakes-fence', '#a5c75a'), skupina: 'Stavba', kluc: 'bambus',
    suroviny: [['bambus', 3], ['vlakno', 1]],
    popis: 'Dvojmetrový plot z bambusu zviazaný lanom.',
    prichyt: 'volne', polomer: 0.5,
    model: zloz([
      [BAMBUS, [
        ...[-0.9, 0, 0.9].map(x => C(0.06, 0.06, 1.25, 6, x, 0.55, 0)),
        ...[0.35, 0.8].map(y => C(0.04, 0.04, 2.0, 6, 0, y, 0.07, 0, 0, PI / 2)),
        ...[-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8].map((x, i) => C(0.03, 0.045, 0.95 + (i % 2) * 0.06, 5, x, 0.45, -0.05)),
      ]],
      [LANO, [-0.9, 0, 0.9].flatMap(x => [0.35, 0.8].map(y => C(0.07, 0.07, 0.05, 6, x, y, 0.03)))],
    ]),
  },

  lavica: {
    meno: 'Lavica', ikona: ik('lavica', '#a87340'), skupina: 'Nábytok', kluc: 'drevo',
    suroviny: [['drevo', 3], ['vlakno', 1]],
    popis: 'Pevná drevená lavica pre dvoch.',
    prichyt: 'volne', polomer: 0.6,
    model: zloz([
      [DREVO, [
        ...[0, 1, 2].map(i => B(1.4, 0.06, 0.12, 0, 0.45, -0.14 + i * 0.14)),
        B(1.3, 0.05, 0.06, 0, 0.3, 0),
      ]],
      [KMEN, [-0.6, 0.6].flatMap(x => [-0.14, 0.14].map(z => B(0.09, 0.45, 0.09, x, 0.225, z)))],
    ]),
  },

  stol: {
    meno: 'Stôl', ikona: ik('table', '#a87340'), skupina: 'Nábytok', kluc: 'drevo',
    suroviny: [['drevo', 5], ['vlakno', 1]],
    popis: 'Jedálenský stôl z dosiek.',
    prichyt: 'volne', polomer: 0.7,
    model: zloz([
      [DREVO, [...[0, 1, 2, 3, 4].map(i => B(1.3, 0.06, 0.15, 0, 0.78, -0.32 + i * 0.16)),
        B(1.0, 0.06, 0.06, 0, 0.62, 0)]],
      [KMEN, [-0.55, 0.55].flatMap(x => [-0.3, 0.3].map(z => B(0.1, 0.78, 0.1, x, 0.39, z)))],
    ]),
  },

  stolicka: {
    meno: 'Stolička', ikona: ik('bar-stool', '#a87340'), skupina: 'Nábytok', kluc: 'drevo',
    suroviny: [['drevo', 3], ['vlakno', 1]],
    popis: 'Jednoduchá stolička s opierkou. Predok je smerom od teba.',
    prichyt: 'volne', polomer: 0.3,
    model: zloz([
      [DREVO, [B(0.42, 0.06, 0.42, 0, 0.45, 0),
        B(0.42, 0.06, 0.05, 0, 0.85, 0.2), B(0.42, 0.06, 0.05, 0, 0.7, 0.2)]],
      [KMEN, [...[-0.17, 0.17].flatMap(x => [-0.17, 0.17].map(z => B(0.06, 0.45, 0.06, x, 0.225, z))),
        ...[-0.17, 0.17].map(x => B(0.05, 0.45, 0.05, x, 0.68, 0.2))]],
    ]),
  },

  hamaka: {
    meno: 'Hamaka', ikona: ik('hamaka', '#c9a06a'), skupina: 'Nábytok', kluc: 'list',
    suroviny: [['drevo', 2], ['vlakno', 6], ['list', 3]],
    popis: 'Hojdacia sieť medzi dvoma kolmi.',
    prichyt: 'volne', polomer: 0.5,
    model: (() => {
      const gHam = geoHamaka();
      const lana = [1, -1].flatMap(s => [-0.3, 0, 0.3].map(z =>
        C(0.012, 0.012, 0.58, 4, s * 1.33, 1.62, z, 0, 0, -s * 0.28)));
      return zloz([
        [KMEN, [-1.4, 1.4].map(x => C(0.07, 0.09, 2.3, 6, x, 0.9, 0))],
        [PLATNO, [gHam]],
        [LANO, lana],
        [LIST, [B(0.45, 0.05, 0.3, 0.4, 0.82, 0)]],
      ]);
    })(),
  },

  truhlica: {
    meno: 'Truhlica', ikona: ik('chest', '#9a6a3a'), skupina: 'Nábytok', kluc: 'drevo',
    suroviny: [['drevo', 6], ['vlakno', 2]],
    popis: 'Drevená truhlica s oblým vekom a kovaním.',
    prichyt: 'volne', polomer: 0.5,
    model: zloz([
      [DREVO, [B(0.9, 0.42, 0.56, 0, 0.21, 0),
        new THREE.CylinderGeometry(0.28, 0.28, 0.9, 8, 1, false, 0, PI).rotateZ(PI / 2).translate(0, 0.42, 0)]],
      [KOV, [-0.3, 0.3].map(x => B(0.06, 0.44, 0.6, x, 0.21, 0)).concat([B(0.1, 0.12, 0.04, 0, 0.42, -0.3)])],
    ]),
  },

  police: {
    meno: 'Polica', ikona: ik('police', '#a87340'), skupina: 'Nábytok', kluc: 'drevo',
    suroviny: [['drevo', 6], ['vlakno', 2]],
    popis: 'Regál s nádobami. Zadná strana je k stene.',
    prichyt: 'volne', polomer: 0.6,
    model: zloz([
      [DREVO, [
        B(0.07, 1.7, 0.4, -0.6, 0.85, 0), B(0.07, 1.7, 0.4, 0.6, 0.85, 0),
        ...[0.05, 0.55, 1.05, 1.55].map(y => B(1.25, 0.05, 0.4, 0, y, 0)),
        B(1.2, 1.6, 0.03, 0, 0.85, 0.185),
      ]],
      [HLINA, [
        C(0.1, 0.07, 0.26, 7, -0.35, 0.21, -0.02), C(0.07, 0.11, 0.2, 7, 0.1, 0.18, -0.02),
        C(0.09, 0.06, 0.24, 7, 0.4, 0.7, 0), C(0.08, 0.1, 0.18, 7, -0.3, 1.22, 0),
        C(0.06, 0.1, 0.3, 7, 0.3, 1.2, 0),
      ]],
      [BAMBUS, [C(0.06, 0.06, 0.12, 6, -0.05, 0.64, -0.03), C(0.06, 0.06, 0.12, 6, 0.05, 0.64, 0.06)]],
      [BIELA, [Sph(0.08, 0.05, 0.08, -0.35, 1.62, 0), Sph(0.06, 0.04, 0.06, 0.15, 1.6, 0.0), Sph(0.07, 0.04, 0.07, 0.4, 1.6, 0)]],
      [LANO, [C(0.15, 0.15, 0.03, 7, -0.05, 1.12, 0), C(0.01, 0.01, 0.2, 4, 0.0, 1.75, 0)]],
    ]),
  },

  // ---------- pracovne stanice (recepty so stanica: ... sa daju vyrabat len v ich blizkosti) ----------
  ponk: {
    meno: 'Ponk', ikona: ik('claw-hammer', '#c9a06a'), skupina: 'Tábor', kluc: 'drevo',
    suroviny: [['drevo', 6], ['kamen', 3], ['vlakno', 2]],
    popis: 'Pracovný stôl s náradím. Pri ňom vyrobíš lepšie nástroje a brnenie.',
    prichyt: 'volne', polomer: 0.7,
    model: zloz([
      [DREVO, [...[-0.2, 0, 0.2].map(z => B(1.5, 0.1, 0.2, 0, 0.86, z)), B(1.3, 0.05, 0.5, 0, 0.28, 0),
        B(0.3, 0.04, 0.06, 0.35, 0.93, -0.08, 0, 0.5, 0), B(1.5, 0.2, 0.05, 0, 1.01, 0.31)]],
      [KMEN, [-0.65, 0.65].flatMap(x => [-0.22, 0.22].map(z => B(0.13, 0.82, 0.13, x, 0.41, z)))],
      [KAMEN, [B(0.2, 0.12, 0.12, 0.52, 0.97, -0.08, 0, 0.5, 0), B(0.22, 0.16, 0.2, -0.45, 0.99, -0.05, 0, 0.3, 0)]],
      [KOV, [B(0.34, 0.02, 0.1, 0.05, 0.93, 0.14, 0, -0.3, 0), B(0.12, 0.14, 0.14, -0.72, 0.9, -0.3)]],
      [LANO, [C(0.12, 0.12, 0.07, 9, 0.25, 0.34, 0.02), ...[-0.65, 0.65].map(x => B(0.15, 0.06, 0.6, x, 0.74, 0))]],
    ]),
  },

  kamenna_dielna: {
    meno: 'Kamenná dielňa', ikona: ik('fireplace', '#8f7ab8'), skupina: 'Tábor', kluc: 'zivica',
    suroviny: [['kamen', 14], ['drevo', 6], ['vlakno', 4]],
    popis: 'Kamenný stôl s brúsom a nákovou. Len tu sa dá opracovať obsidián.',
    prichyt: 'volne', polomer: 0.9,
    model: zloz([
      [KAMEN, [
        ...kamene(-0.65, -0.3, -0.65, 0.3, 4, 0.1, 0.2, 0.3), ...kamene(0.65, -0.3, 0.65, 0.3, 4, 0.1, 0.2, 0.3),
        B(1.8, 0.18, 0.9, 0, 0.89, 0),
        C(0.28, 0.28, 0.12, 12, 0.55, 1.28, 0.05, PI / 2),
      ]],
      [KMEN, [B(0.08, 0.36, 0.08, 0.55, 1.15, 0.18), B(0.08, 0.36, 0.08, 0.55, 1.15, -0.08), B(0.34, 0.04, 0.04, 0.78, 1.28, 0.05),
        C(0.2, 0.24, 0.5, 8, -1.15, 0.25, 0.1)]],
      [KOV, [B(0.3, 0.1, 0.18, -1.15, 0.55, 0.1), B(0.46, 0.12, 0.2, -1.15, 0.66, 0.1), C(0.02, 0.02, 0.4, 5, 0.55, 1.28, 0.05, PI / 2)]],
      [SAZE, [new THREE.ConeGeometry(0.07, 0.24, 4).rotateZ(1.3).translate(-0.35, 1.03, -0.12), new THREE.ConeGeometry(0.05, 0.18, 4).rotateZ(1.7).rotateY(0.8).translate(-0.15, 1.02, 0.16)]],
    ]),
  },

  tkacsky_stav: {
    meno: 'Tkáčsky stav', ikona: ik('rope-coil', '#d9c79a'), skupina: 'Tábor', kluc: 'bambus', strecha: true,
    suroviny: [['bambus', 8], ['drevo', 4], ['vlakno', 10]],
    popis: 'Bambusový rám s napnutými niťami. Pri ňom upleješ lano. Musí stáť pod strechou.',
    prichyt: 'volne', polomer: 0.9,
    model: zloz([
      [BAMBUS, [...[-0.75, 0.75].map(x => C(0.05, 0.05, 1.6, 6, x, 0.8, -0.1)), C(0.05, 0.05, 1.7, 6, 0, 1.55, -0.1, 0, 0, PI / 2),
        C(0.04, 0.04, 1.6, 6, 0, 0.22, -0.1, 0, 0, PI / 2), C(0.04, 0.04, 1.6, 6, 0, 0.95, -0.1, 0, 0, PI / 2),
        ...[-0.75, 0.75].map(x => C(0.04, 0.04, 0.8, 6, x, 0.05, 0.25, PI / 2))]],
      [LANO, Array.from({ length: 13 }, (_, i) => B(0.012, 1.3, 0.012, -0.6 + i * 0.1, 0.9, -0.1))],
      [TYRKYS, [B(1.2, 0.2, 0.03, 0, 0.35, -0.1), B(1.2, 0.06, 0.035, 0, 0.55, -0.1)]],
      [CERVENA, [B(1.2, 0.05, 0.035, 0, 0.45, -0.1), B(1.2, 0.05, 0.035, 0, 0.27, -0.1)]],
      [PLATNO, [B(0.3, 0.06, 0.06, 0.2, 0.7, -0.05, 0, 0.3, 0.15)]],
      [DREVO, [B(0.9, 0.07, 0.3, 0, 0.42, 0.6), ...[-0.35, 0.35].map(x => B(0.07, 0.4, 0.07, x, 0.2, 0.6)), B(1.3, 0.04, 0.06, 0, 1.3, -0.1)]],
    ]),
  },

  hrnciarsky_kruh: {
    meno: 'Hrnčiarsky kruh', ikona: ik('rock', '#b5603a'), skupina: 'Tábor', kluc: 'hlina', strecha: true,
    suroviny: [['kamen', 8], ['drevo', 3], ['hlina', 6]],
    popis: 'Točivý kruh na hlinu. Pri ňom vypáliš hrnce. Musí stáť pod strechou.',
    prichyt: 'volne', polomer: 0.7,
    model: zloz([
      [KAMEN, [C(0.32, 0.4, 0.55, 8, 0, 0.28, 0), C(0.52, 0.52, 0.07, 12, 0, 0.6, 0), C(0.2, 0.22, 0.06, 8, 0.8, 0.03, 0.2)]],
      [DREVO, [B(0.7, 0.07, 0.3, -0.05, 0.4, 0.78), ...[-0.35, 0.3].map(x => B(0.07, 0.38, 0.07, x, 0.19, 0.78)),
        B(0.4, 0.04, 0.28, 0.8, 0.5, -0.4), ...[0.65, 0.95].flatMap(x => [-0.3, -0.5].map(z => B(0.04, 0.5, 0.04, x, 0.25, z)))]],
      [HLINA, [Sph(0.22, 0.2, 0.22, 0, 0.74, 0), C(0.13, 0.17, 0.3, 9, 0, 0.8, 0), Sph(0.15, 0.1, 0.15, 0.8, 0.58, -0.4),
        C(0.12, 0.09, 0.2, 8, 0.75, 0.1, 0.3), Sph(0.15, 0.1, 0.15, 0.82, 0.12, 0.2)]],
      [VODA, [C(0.17, 0.14, 0.12, 8, 0.8, 0.12, 0.2)]],
    ]),
  },

  vyhen: {
    meno: 'Výheň', ikona: ik('fire', '#e8742a'), skupina: 'Tábor', kluc: 'obsidian',
    suroviny: [['kamen', 20], ['hlina', 6], ['drevo', 4], ['obsidian', 2]],
    popis: 'Kamenná pec s mechom a nákovou. Pri nej sa tavia a kujú žeravé a lávové veci.',
    prichyt: 'volne', polomer: 1.0,
    model: zloz([
      [KAMEN, [B(1.2, 0.8, 1.0, 0, 0.4, 0), B(1.0, 0.3, 0.8, 0, 0.95, 0), C(0.2, 0.3, 1.1, 8, 0, 1.55, -0.1),
        ...kamene(-0.65, -0.55, 0.65, -0.55, 3, 0.1, 0.18, 0.3)]],
      [SAZE, [B(0.55, 0.4, 0.06, 0, 0.5, 0.5), C(0.2, 0.2, 0.04, 8, 0, 2.12, -0.1)]],
      [UHLIK, [B(0.45, 0.1, 0.1, 0, 0.32, 0.5)]],
      [PLAMEN, [new THREE.ConeGeometry(0.16, 0.3, 6).translate(0, 0.48, 0.52)]],
      [PLAMEN2, [new THREE.ConeGeometry(0.08, 0.18, 5).translate(0.05, 0.44, 0.54)]],
      [DREVO, [B(0.4, 0.05, 0.3, 0.95, 0.55, 0.1, 0, 0, 0.35), B(0.4, 0.05, 0.3, 0.95, 0.55, 0.1, 0, 0, -0.35), B(0.08, 0.6, 0.08, 0.8, 0.3, 0.4)]],
      [LANO, [C(0.2, 0.2, 0.05, 8, 0.95, 0.62, 0.1, 0, 0, 0.35)]],
      [KMEN, [C(0.28, 0.32, 0.6, 8, -1.2, 0.3, 0.1)]],
      [KOV, [B(0.5, 0.1, 0.22, -1.2, 0.66, 0.1), B(0.2, 0.16, 0.16, -1.2, 0.76, 0.1), B(0.2, 0.05, 0.05, -1.5, 0.72, 0.1), C(0.03, 0.03, 0.4, 5, 0.95, 0.7, 0.35, PI / 2, 0, 0.35)]],
    ]),
  },

  zbrojnica: {
    meno: 'Zbrojnica', ikona: ik('shard-sword', '#9aa7ad'), skupina: 'Tábor', kluc: 'drevo',
    suroviny: [['drevo', 8], ['palica', 4], ['vlakno', 4]],
    popis: 'Stojan s figurínou a policou na výstroj. Pri nej vyrobíš brnenie.',
    prichyt: 'volne', polomer: 0.8,
    model: zloz([
      [DREVO, [B(0.9, 0.07, 0.55, 0, 0.04, 0), C(0.045, 0.045, 1.5, 6, 0, 0.8, 0), B(0.8, 0.06, 0.06, 0, 1.4, 0),
        ...[0.65, 1.15].map(x => B(0.07, 1.5, 0.07, x, 0.75, 0.05)), B(0.07, 0.07, 0.5, 0.65, 1.5, 0.05), B(0.07, 0.07, 0.5, 1.15, 1.5, 0.05)]],
      [LANO, [B(0.42, 0.55, 0.26, 0, 1.12, 0), Sph(0.14, 0.15, 0.14, 0, 1.58, 0), Sph(0.12, 0.08, 0.12, 0, 0.82, 0)]],
      [TYRKYS, [B(0.5, 0.3, 0.3, 0, 1.2, 0), B(0.46, 0.1, 0.3, 0, 1.0, 0)]],
      [KOV, [new THREE.SphereGeometry(0.17, 7, 4, 0, PI * 2, 0, PI / 2).translate(0, 1.6, 0), B(0.2, 0.04, 0.04, 0, 1.58, 0.15),
        B(0.05, 0.04, 0.3, -0.38, 1.38, 0)]],
      [CERVENA, [C(0.28, 0.28, 0.05, 12, 0.9, 1.05, 0.1, PI / 2)]],
      [KAMEN, [C(0.07, 0.07, 0.06, 8, 0.9, 1.05, 0.14, PI / 2)]],
      [DREVO, [C(0.3, 0.3, 0.03, 12, 0.9, 1.05, 0.07, PI / 2)]],
    ]),
  },

  pochoden: {
    meno: 'Tiki pochodeň', ikona: ik('primitive-torch', '#ef7a2f'), skupina: 'Tábor', kluc: 'palica', svetlo: true,
    suroviny: [['palica', 2], ['vlakno', 1], ['list', 1]],
    popis: 'Pochodeň zapichnutá v zemi. Svieti v noci.',
    prichyt: 'volne', polomer: 0.15,
    model: zloz([
      [BAMBUS, [C(0.045, 0.05, 2.1, 6, 0, 0.7, 0)]],
      [KMEN, [C(0.14, 0.09, 0.22, 7, 0, 1.76, 0)]],
      [LANO, [C(0.15, 0.15, 0.04, 7, 0, 1.68, 0), C(0.1, 0.1, 0.04, 6, 0, 1.2, 0)]],
      [PLAMEN, [new THREE.ConeGeometry(0.13, 0.42, 6).translate(0, 2.07, 0)]],
      [PLAMEN2, [new THREE.ConeGeometry(0.07, 0.26, 5).translate(0, 2.03, 0)]],
    ]),
  },

  zberac_vody: {
    meno: 'Zberač vody', ikona: ik('full-wood-bucket', '#a87340', ['water-drop', '#4aa8ea', .46, 290, 290]), skupina: 'Tábor', kluc: 'kokos',
    suroviny: [['bambus', 3], ['list', 6], ['vlakno', 2], ['kokos', 1]],
    popis: 'Lievik z listov zachytáva dažďovú vodu do nádoby.',
    prichyt: 'volne', polomer: 0.7,
    model: zloz([
      [KMEN, [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([x, z]) => C(0.05, 0.06, 1.8, 6, x, 0.9, z))],
      [LIST, [new THREE.CylinderGeometry(1.0, 0.14, 0.7, 8, 1, true).translate(0, 1.45, 0)]],
      [HLINA, [C(0.36, 0.3, 0.7, 10, 0, 0.35, 0)]],
      [BAMBUS, [C(0.035, 0.035, 0.7, 5, 0, 1.0, 0.0)]],
      [LANO, [C(0.38, 0.38, 0.05, 10, 0, 0.5, 0), C(0.33, 0.33, 0.05, 10, 0, 0.2, 0)]],
      [VODA, [C(0.3, 0.3, 0.02, 10, 0, 0.66, 0)]],
    ]),
  },

  susiak: {
    meno: 'Sušiak na ryby', ikona: ik('fish-smoking', '#b08850'), skupina: 'Tábor', kluc: 'palica',
    suroviny: [['palica', 5], ['vlakno', 3]],
    popis: 'Rám, na ktorom sa sušia ryby.',
    prichyt: 'volne', polomer: 0.5,
    model: (() => {
      const [telo1, lano1] = ryby([-0.7, -0.35, 0, 0.35, 0.7], 1.7, 0.2);
      const [telo2, lano2] = ryby([-0.5, 0, 0.5], 1.2, 0.1);
      return zloz([
        [KMEN, [1, -1].flatMap(sx => [1, -1].map(s =>
          C(0.04, 0.05, 1.85, 6, sx * 0.95, 0.9, s * 0.2, -s * 0.2187)))
          .concat([C(0.045, 0.045, 2.2, 6, 0, 1.7, 0, 0, 0, PI / 2), C(0.04, 0.04, 2.0, 6, 0, 1.2, 0, 0, 0, PI / 2)])],
        [telo1[0], [...telo1[1], ...telo2[1]]],
        [LANO, [...lano1[1], ...lano2[1], ...[-0.95, 0.95].map(x => C(0.06, 0.06, 0.05, 6, x, 1.7, 0))]],
      ]);
    })(),
  },

  kamenna_pec: {
    meno: 'Kamenná pec', ikona: ik('fireplace', '#a19d95'), skupina: 'Tábor', kluc: 'hlina',
    suroviny: [['kamen', 10], ['hlina', 6], ['drevo', 2]],
    popis: 'Ohnisko z kameňov s komínom.',
    prichyt: 'volne', polomer: 0.9,
    model: zloz([
      ...castiPece(),
      [KMEN, [C(0.06, 0.06, 0.6, 6, -0.1, 0.1, -0.05, 0, 0.3, PI / 2), C(0.06, 0.06, 0.6, 6, 0.1, 0.1, 0.1, 0, -0.5, PI / 2)]],
      [UHLIK, [B(0.2, 0.06, 0.2, 0, 0.09, 0.05)]],
    ]),
  },

  molo: {
    meno: 'Drevené mólo', ikona: ik('wooden-pier', '#a87340'), skupina: 'Prístav', kluc: 'drevo',
    suroviny: [['drevo', 12], ['palica', 6], ['vlakno', 4]],
    popis: 'Mólo 2×4 m na nohách. Stavia sa pri brehu na plytčine.',
    prichyt: 'voda', polomer: 0,
    model: zloz([
      [DREVO, [
        ...Array.from({ length: 10 }, (_, i) => B(2.0, 0.1, 0.37, 0, -0.05, -1.8 + i * 0.4)),
        ...[-0.8, 0.8].map(x => B(0.16, 0.16, 4.0, x, -0.18, 0)),
        ...[-1.8, 0, 1.8].map(z => B(2.0, 0.12, 0.12, 0, -0.5, z)),
      ]],
      [KMEN, [
        ...[-1.8, 0, 1.8].flatMap(z => [-0.85, 0.85].map(x => C(0.1, 0.11, 3.1, 7, x, -1.55, z))),
        ...[-0.9, 0.9].flatMap(z => [-0.85, 0.85].map(x => B(0.07, 0.07, 1.8, x, -1.2, z))),
        ...[-1, 1].map(z => C(0.09, 0.09, 0.45, 7, 0.85, 0.2, z * 1.85)),
      ]],
      [LANO, [...[-1, 1].map(z => C(0.115, 0.115, 0.06, 7, 0.85, 0.32, z * 1.85)),
        ...[-1, 1].map(z => C(0.115, 0.115, 0.06, 7, 0.85, 0.1, z * 1.85))]],
    ]),
  },

  lampa: {
    meno: 'Bambusová lampa', ikona: ik('asian-lantern', '#f0a848'), skupina: 'Tábor', kluc: 'bambus', svetlo: true,
    suroviny: [['bambus', 3], ['list', 2], ['vlakno', 1]],
    popis: 'Lampión na bambusovom stojane. Jemne svieti.',
    prichyt: 'volne', polomer: 0.2,
    model: zloz([
      [BAMBUS, [
        C(0.045, 0.05, 2.1, 6, 0, 1.0, 0),
        C(0.03, 0.03, 0.55, 5, 0.27, 2.05, 0, 0, 0, PI / 2),
        ...[0, 1, 2, 3].map(i => C(0.012, 0.012, 0.42, 4, 0.5 + Math.cos(i * PI / 2) * 0.17, 1.65, Math.sin(i * PI / 2) * 0.17)),
      ]],
      [KAMEN, [B(0.2, 0.12, 0.18, 0.15, 0.06, 0.12, 0, 0.3, 0), B(0.18, 0.1, 0.16, -0.14, 0.05, -0.1, 0, 0.8, 0), B(0.16, 0.1, 0.18, 0.1, 0.05, -0.18, 0, 0.1, 0)]],
      [LAMPION, [C(0.15, 0.15, 0.36, 8, 0.5, 1.65, 0)]],
      [SLAMA, [new THREE.ConeGeometry(0.25, 0.16, 8).translate(0.5, 1.93, 0), C(0.16, 0.16, 0.04, 8, 0.5, 1.45, 0)]],
      [LANO, [C(0.008, 0.008, 0.14, 4, 0.5, 2.02, 0), C(0.008, 0.008, 0.1, 4, 0.5, 2.02, 0)]],
    ]),
  },

  totem: {
    meno: 'Totem', ikona: ik('totem', '#9a7048'), skupina: 'Tábor', kluc: 'musla',
    suroviny: [['drevo', 6], ['kamen', 2], ['musla', 2]],
    popis: 'Vyrezávaný totem so strážcami ostrova.',
    prichyt: 'volne', polomer: 0.4,
    model: zloz([
      [DREVO, [
        C(0.3, 0.34, 0.9, 8, 0, 0.45, 0),
        C(0.27, 0.3, 0.75, 8, 0, 1.275, 0),
        C(0.22, 0.27, 0.65, 8, 0, 2.0, 0),
        
        B(1.0, 0.12, 0.2, 0, 1.65, -0.02),
        new THREE.ConeGeometry(0.1, 0.32, 5).rotateX(-PI / 2).translate(0, 2.55, -0.28),
      ]],
      [CERVENA, [B(0.3, 0.1, 0.06, 0, 0.62, -0.3), B(0.28, 0.1, 0.06, 0, 1.12, -0.27),
        B(0.7, 0.08, 0.05, 0, 1.45, -0.3), B(0.18, 0.1, 0.05, 0, 2.2, -0.25),
        B(0.9, 0.08, 0.05, 0, 1.68, -0.12, 0, 0, 0)]],
      [TYRKYS, [B(0.2, 0.2, 0.06, 0, 0.85, -0.3), B(0.14, 0.12, 0.05, 0, 1.35, -0.28),
        Sph(0.2, 0.2, 0.16, 0, 2.5, 0)]],
      [BIELA, [...[-0.1, 0.1].flatMap(x => [Sph(0.045, 0.045, 0.02, x, 2.0, -0.23), Sph(0.045, 0.045, 0.02, x, 0.97, -0.3),
        Sph(0.04, 0.04, 0.02, x * 0.8, 1.52, -0.28)]),
        Sph(0.1, 0.03, 0.02, 0, 0.7, -0.33)]],
      [KMEN, [B(0.7, 0.14, 0.5, 0, 0.07, 0), B(0.3, 0.05, 0.2, 0, 2.18, -0.22)]],
    ]),
  },

  lehatko: {
    meno: 'Lehátko', ikona: ik('lehatko', '#c9a06a'), skupina: 'Nábytok', kluc: 'list',
    suroviny: [['drevo', 3], ['palica', 2], ['list', 3]],
    popis: 'Plážové lehátko. Hlavou k zadnej strane.',
    prichyt: 'volne', polomer: 0.7,
    model: zloz([
      [PLATNO, [B(0.6, 0.05, 0.95, 0, 0.32, -0.15), B(0.6, 0.05, 0.8, 0, 0.58, 0.58, -0.9, 0, 0)]],
      [DREVO, [
        ...[-0.32, 0.32].map(x => B(0.06, 0.06, 1.0, x, 0.28, -0.15)),
        ...[-0.32, 0.32].flatMap(x => [B(0.06, 0.3, 0.06, x, 0.15, -0.6), B(0.06, 0.3, 0.06, x, 0.15, 0.25)]),
        ...[-0.32, 0.32].map(x => B(0.06, 0.06, 0.82, x, 0.56, 0.58, -0.9, 0, 0)),
        B(0.6, 0.04, 0.04, 0, 0.5, 0.2),
      ]],
    ]),
  },

  vlajka: {
    meno: 'Vlajka', ikona: ik('flying-flag', '#d9453a'), skupina: 'Tábor', kluc: 'bambus',
    suroviny: [['bambus', 2], ['list', 2], ['vlakno', 1]],
    popis: 'Vlajka na bambusovom žrdi - označí tvoj tábor.',
    prichyt: 'volne', polomer: 0.15,
    model: (() => {
      const f = geoVlajka().translate(0.04, 2.7, 0);
      return zloz([
        [BAMBUS, [C(0.045, 0.055, 3.2, 6, 0, 1.4, 0), new THREE.SphereGeometry(0.07, 6, 4).translate(0, 3.05, 0)]],
        [VLAJKA, [f]],
        [KAMEN, [B(0.22, 0.14, 0.2, 0.2, 0.07, 0.1, 0, 0.4, 0), B(0.2, 0.12, 0.18, -0.18, 0.06, -0.1, 0, 1.0, 0)]],
      ]);
    })(),
  },
};
