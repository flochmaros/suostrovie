// Modely praku, luku a sipov (kodom, tlmene prirodne farby).
// Zbran ma dve podoby: staticky model [geometria, material] (lezi na zemi, ikona) a "zivu" zbran pre ruku
// (zivaZbran), ktorej sa pri natahovani ohyba luk / napina guma.
// Suradnice zivej zbrane: pociatok = uchop (dlan), smer strelby = -z, hore = +y, tetiva sa taha k +z.
import * as THREE from 'three';
import { tvar, dokonci, lano, fbm, smooth, stylMat, naZem, ao, jednofarebna } from './styl.js';
import { tuba, krivka } from './modely_predmetov.js';

const MAT = stylMat({ roughness: 0.78 });
const MAT_TENKY = stylMat({ roughness: 0.8, side: THREE.DoubleSide });
const C = hex => new THREE.Color(hex);

// rurka po bodoch s farbou: zaklad s jemnymi fladrami
const rurka = (body, rf, hex, radial = 7, n = 16) => {
  const a = C(hex), tm = a.clone().multiplyScalar(0.62), sv = a.clone().lerp(C(0xe8d2a0), 0.3);
  return tuba(krivka(body, n), rf, radial, (p, c) => {
    const s = fbm(p.x * 70, p.y * 9, p.z * 70, 3);
    c.copy(a).lerp(sv, smooth(0.5, 0.8, s) * 0.7).lerp(tm, smooth(0.45, 0.2, s) * 0.7);
  });
};
const omotavka = (x, y, z, r, hex = 0x8a6a46) => lano(r, 0.0045, hex, 16).rotateX(Math.PI / 2).translate(x, y, z);

// valec medzi dvoma bodmi (tetiva, guma) - mesh sa da kazdy snimok natiahnut
const OS = new THREE.Vector3(0, 1, 0), vD = new THREE.Vector3();
const valcek = (r, hex) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 5), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9 }));
  m.frustumCulled = false;
  return m;
};
const natiahniValcek = (m, a, b) => {
  vD.subVectors(b, a);
  const l = vD.length() || 1e-4;
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.scale.set(1, l, 1);
  m.quaternion.setFromUnitVectors(OS, vD.divideScalar(l));
};

// ---------- sipy (os x, hrot na -x, dlzka asi 0.72 m) ----------
const DRIEK = 0.62;
function sipGeo(druh) {
  const diely = [rurka([[0, 0, 0], [DRIEK * 0.5, 0, 0], [DRIEK, 0, 0]], () => 0.0085, 0xb09263, 6, 8)];
  // hrot: hranaty listovity kamen / ciernofialovy obsidian
  const obs = druh === 'obsidian';
  const hrot = new THREE.OctahedronGeometry(1, 0).scale(obs ? 0.062 : 0.048, obs ? 0.024 : 0.022, 0.008).translate(obs ? -0.045 : -0.032, 0, 0);
  const H = C(obs ? 0x2c2a36 : 0x8c8880), Hs = C(obs ? 0x8d86a8 : 0xc6c1b4);
  diely.push(tvar(hrot, (v, c) => c.copy(H).lerp(Hs, smooth(-0.045, -0.095, v.x) * 0.8 + (fbm(v.x * 90, v.y * 90, v.z * 90, 2) - 0.5) * 0.5)));
  for (let i = 0; i < 3; i++) diely.push(lano(0.011, 0.0032, 0x9a8258, 14).rotateY(Math.PI / 2).translate(0.004 + i * 0.008, 0, 0));
  // letky: tri pierka okolo drieku
  for (let k = 0; k < 3; k++) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(0.05, 0.036); s.lineTo(0.14, 0.03); s.lineTo(0.12, 0); s.closePath();
    const f = new THREE.ShapeGeometry(s).translate(DRIEK - 0.17, 0.006, 0);
    const z = C(obs ? 0x4c4a52 : 0x8a6038), sv = C(obs ? 0x9a96a0 : 0xd8bd8c);
    diely.push(tvar(f, (v, c) => c.copy(z).lerp(sv, Math.sin(v.x * 160 - v.y * 120) > 0.2 ? 0.75 : 0.05)).rotateX(k * Math.PI * 2 / 3 + 0.3));
  }
  diely.push(lano(0.0105, 0.003, 0x5a3c22, 12).rotateY(Math.PI / 2).translate(DRIEK - 0.035, 0, 0));
  if (druh === 'ohnivy') {                                  // handricka nasiaknuta zivicou a sirou za hrotom
    const g = new THREE.SphereGeometry(1, 10, 8).scale(0.042, 0.022, 0.022).translate(0.04, 0, 0);
    diely.push(tvar(g, (v, c) => {
      const n = fbm(v.x * 120, v.y * 120, v.z * 120, 3);
      c.set(0x4a3220).lerp(C(0xb88a2a), smooth(0.45, 0.75, n)).lerp(C(0x1e140c), smooth(0.42, 0.25, n));
    }));
    diely.push(lano(0.022, 0.003, 0x7a5a30, 12).rotateY(Math.PI / 2).translate(0.04, 0, 0));
  }
  return dokonci(...diely);
}
export function modelSip(druh) {
  const g = sipGeo(druh).translate(-DRIEK / 2, 0.026, 0);
  return [g, MAT_TENKY];
}

// ---------- luk: bambusove ramena, kozena rukovat, tetiva ----------
const POL = 0.64;                                          // polovica vysky luku
const rameno = s => {
  const g = rurka([[0, 0.02 * s, 0], [0, 0.2 * s, -0.012], [0, 0.4 * s, 0.025], [0, 0.55 * s, 0.1], [0, POL * s, 0.135], [0, (POL + 0.035) * s, 0.12]],
    u => 0.019 - 0.011 * u, 0xb7a160, 7, 22);
  return dokonci(g, omotavka(0, 0.2 * s, -0.012, 0.0175, 0x6a4a2a), omotavka(0, 0.41 * s, 0.028, 0.0145, 0x6a4a2a), omotavka(0, 0.6 * s, 0.128, 0.0105, 0xcdb88c), omotavka(0, 0.615 * s, 0.132, 0.01, 0xcdb88c));
};
const rukovatLuku = () => dokonci(
  rurka([[0, -0.1, 0.002], [0, 0, 0], [0, 0.1, 0.002]], () => 0.023, 0x5a3a24, 9, 6),
  ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => omotavka(0, i * 0.021, 0, 0.0235, i % 2 ? 0x7a5636 : 0x4a2e1c)),
  omotavka(0, 0.105, 0.002, 0.022, 0xcdb88c), omotavka(0, -0.105, 0.002, 0.022, 0xcdb88c));

export function modelLuk() {                               // staticky: lezi na zemi naplocho, dlzka pozdlz x
  const tet = new THREE.CylinderGeometry(0.0035, 0.0035, POL * 2, 4).translate(0, 0, 0.135);
  const g = dokonci(rameno(1), rameno(-1), rukovatLuku(), tvar(tet, (v, c) => c.set(0xe6dcc0)));
  g.rotateZ(Math.PI / 2).rotateX(Math.PI / 2);
  return [ao(naZem(g), 0.03, 0.3), MAT];
}

function zivyLuk() {
  const g = new THREE.Group();
  const ramena = [1, -1].map(s => {
    const m = new THREE.Mesh(rameno(s), MAT);
    m.castShadow = true; g.add(m);
    return { m, s };
  });
  const ruk = new THREE.Mesh(rukovatLuku(), MAT);
  ruk.castShadow = true; g.add(ruk);
  const tetivy = [valcek(0.0032, 0xe8dfc4), valcek(0.0032, 0xe8dfc4)];
  g.add(...tetivy);
  const sip = new THREE.Group();                            // zalozeny sip (hrot na -z)
  let sipDruh = null;
  g.add(sip);
  const stred = new THREE.Vector3(), konce = [new THREE.Vector3(), new THREE.Vector3()];
  // k = 0..1 natiahnutie, druh = typ zalozeneho sipu ('kamenny' | 'obsidian' | 'ohnivy' | null)
  g.userData.natiahni = (k, druh) => {
    stred.set(0, 0, 0.135 + k * 0.34);
    ramena.forEach(({ m, s }, i) => {
      const uhol = k * 0.2;                                  // konce ramien sa ohnu k strelcovi
      m.rotation.x = s * uhol;
      konce[i].set(0, s * POL * 0.985, 0.132).applyAxisAngle(vD.set(1, 0, 0), s * uhol);
      natiahniValcek(tetivy[i], konce[i], stred);
    });
    if (druh !== sipDruh) {
      sipDruh = druh;
      sip.clear();
      if (druh) {
        const m = new THREE.Mesh(sipGeo(druh).rotateY(-Math.PI / 2).translate(0, 0, -DRIEK), MAT_TENKY);   // koniec drieku v pociatku
        m.castShadow = true; sip.add(m);
      }
    }
    sip.position.set(0.026, 0.012, stred.z);
  };
  g.userData.sip = sip;
  g.userData.tah = () => stred;                              // kde drzi prava ruka tetivu
  g.userData.hrotSipu = out => g.localToWorld(out.set(0.026, 0.012, stred.z - DRIEK + 0.03));
  g.userData.natiahni(0, null);
  return g;
}

// ---------- prak: rozsochata palica, guma z pleteneho vlakna, listove lozko ----------
const VIDLICA = s => [[0, 0.04, 0], [0.032 * s, 0.1, 0], [0.058 * s, 0.17, 0], [0.062 * s, 0.215, 0]];
const prakDiely = () => [
  rurka([[0, -0.13, 0.004], [0, -0.04, -0.004], [0, 0.045, 0]], u => 0.019 + 0.002 * u, 0x6e4c2e, 8, 10),
  ...[-1, 1].map(s => rurka(VIDLICA(s), u => 0.0165 - 0.006 * u, 0x7a5634, 7, 12)),
  ...[-1, 1].flatMap(s => [0, 1, 2].map(i => omotavka(0.061 * s, 0.19 + i * 0.008, 0, 0.0128, 0xcdb88c))),
  ...[0, 1, 2, 3, 4, 5].map(i => omotavka(0, -0.085 + i * 0.016, -0.001, 0.021, i % 2 ? 0x59793c : 0x6c8a48)),     // list namotany na uchope
];
const lozko = () => {
  const g = new THREE.SphereGeometry(0.036, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55).scale(1.1, 0.8, 0.75);
  return tvar(g, (v, c) => c.set(0x4f6e34).lerp(C(0x8aa458), smooth(0.4, 0.8, fbm(v.x * 90, v.y * 90, v.z * 90, 2))));
};

export function modelPrak() {
  const guma = [-1, 1].map(s => tvar(new THREE.CylinderGeometry(0.0045, 0.0045, 0.1, 5).rotateZ(s * 0.65).translate(0.031 * s, 0.17, 0.004), (v, c) => c.set(0xcfb87c)));
  const g = dokonci(...prakDiely(), ...guma, lozko().translate(0, 0.14, 0.006));
  g.rotateZ(Math.PI / 2).rotateX(Math.PI / 2);
  return [ao(naZem(g), 0.03, 0.3), MAT_TENKY];
}

function zivyPrak() {
  const g = new THREE.Group();
  const telo = new THREE.Mesh(dokonci(...prakDiely()), MAT);
  telo.castShadow = true; g.add(telo);
  const gumy = [valcek(0.0048, 0xcfb87c), valcek(0.0048, 0xcfb87c)];
  const miska = new THREE.Mesh(dokonci(lozko()), MAT_TENKY);
  const kamen = new THREE.Mesh(new THREE.IcosahedronGeometry(0.027, 0), new THREE.MeshStandardMaterial({ color: 0x8f8c86, roughness: 0.9, flatShading: true }));
  g.add(...gumy, miska, kamen);
  const stred = new THREE.Vector3(), a = new THREE.Vector3();
  g.userData.natiahni = (k, druh) => {
    stred.set(0, 0.205 - (1 - k) * 0.06, 0.03 + k * 0.32);
    [-1, 1].forEach((s, i) => natiahniValcek(gumy[i], a.set(0.062 * s, 0.205, 0), stred));
    miska.position.copy(stred);
    kamen.position.copy(stred).z -= 0.012;
    kamen.visible = !!druh;
  };
  g.userData.tah = () => stred;
  g.userData.natiahni(0, null);
  return g;
}

// ---------- fukacka: bambusova trubica s uzlami a drevenym nadychom, sipky su kratke (0.17 m) ----------
const DLZ_F = 0.96, PRED_F = 0.34;                          // dlzka trubice, kolko z nej trci k tvari (+z od uchopu)
const prstenZ = (z, r, hex) => lano(r, 0.0045, hex, 16).translate(0, 0, z);   // kruzok okolo osi trubice (z)
const trubicaF = () => {
  const osy = [[0, 0, PRED_F], [0, 0, PRED_F - DLZ_F * 0.5], [0, 0, PRED_F - DLZ_F]];
  const diely = [rurka(osy, u => 0.0165 - 0.003 * u, 0xb7a160, 8, 14)];
  for (const z of [0.12, -0.2, -0.52]) diely.push(prstenZ(z, 0.0185, 0x8a6a3a));          // uzly bambusu
  diely.push(prstenZ(PRED_F - 0.02, 0.019, 0x4a2e1c), prstenZ(PRED_F - 0.045, 0.0185, 0xcdb88c));   // nadych + omotavka
  diely.push(prstenZ(0.0, 0.0175, 0x5a3a24), prstenZ(0.03, 0.0175, 0x5a3a24));        // uchop
  return dokonci(...diely);
};
export function modelFukacka() {                            // staticky: lezi na zemi, dlzka pozdlz x
  const g = trubicaF().translate(0, 0, -(PRED_F - DLZ_F / 2)).rotateY(Math.PI / 2);
  return [ao(naZem(g), 0.03, 0.3), MAT];
}
const FARBY_SIPKY = { obycajna: [0xc9b266, 0xd8bd8c], jedova: [0x3aa88a, 0x9ad8a8], uspavacia: [0x6a7ad8, 0xe8d8ff] };
const DLZ_S = 0.17;
function sipkaGeo(druh) {                                  // os x, hrot na -x, pocatok v strede
  const [hr, pie] = FARBY_SIPKY[druh] ?? FARBY_SIPKY.obycajna;
  const diely = [rurka([[0, 0, 0], [DLZ_S * 0.5, 0, 0], [DLZ_S, 0, 0]], () => 0.0035, 0xb09263, 5, 6)];
  diely.push(tvar(new THREE.ConeGeometry(0.0075, 0.03, 6).rotateZ(Math.PI / 2).translate(-0.012, 0, 0), (v, c) => c.set(hr)));    // namocena spicka
  diely.push(tvar(new THREE.SphereGeometry(1, 8, 6).scale(0.026, 0.0105, 0.0105).translate(DLZ_S - 0.02, 0, 0), (v, c) => c.set(pie).lerp(C(0xffffff), fbm(v.x * 200, v.y * 200, v.z * 200, 2) * 0.4)));   // vatovy chvost
  return dokonci(...diely).translate(-DLZ_S / 2, 0.01, 0);
}
export const modelSipka = druh => [sipkaGeo(druh), MAT_TENKY];

function zivaFukacka() {
  const g = new THREE.Group();
  const t = new THREE.Mesh(trubicaF(), MAT);
  t.castShadow = true; g.add(t);
  const sipka = new THREE.Group(); g.add(sipka);              // zalozena sipka: len spicka vykukuje z ustia
  let sipDruh = null;
  const stred = new THREE.Vector3(0, 0, 0.1);                 // kam siahne prava ruka (druha podpera trubice)
  g.userData.natiahni = (k, druh) => {
    stred.set(0.004 * k, -0.004 * k, 0.1 + 0.03 * k);          // pri nadychu sa trubica jemne privrie k ustam
    if (druh !== sipDruh) {
      sipDruh = druh; sipka.clear();
      if (druh) { const m = new THREE.Mesh(sipkaGeo(druh).rotateY(-Math.PI / 2).translate(0, 0, 0.07), MAT_TENKY); sipka.add(m); }
    }
    sipka.position.set(0, 0, PRED_F - DLZ_F);
  };
  g.userData.tah = () => stred;
  g.userData.natiahni(0, null);
  return g;
}

// ---------- pistol a musketa: drevo + tmavy kov + trochu mosadze (os -z = smer strelby, uchop v pociatku) ----------
const DR_T = 0x6a4a2e, DR_S = 0x4a3420, KOV = 0x383b40, KOV_S = 0x5a5d63, MOS = 0xa8864a;
const valZ = (r0, z0, z1, hex, y = 0, r1 = r0) => jednofarebna(new THREE.CylinderGeometry(r1, r0, z1 - z0, 10).rotateX(Math.PI / 2).translate(0, y, (z0 + z1) / 2), hex);
const kocka = (sx, sy, sz, x, y, z, hex, rx = 0) => jednofarebna(new THREE.BoxGeometry(sx, sy, sz).rotateX(rx).translate(x, y, z), hex);
const kohutik = hex => jednofarebna(new THREE.BoxGeometry(0.014, 0.05, 0.022).translate(0, 0.025, 0), hex);   // pivot dole

const pistolDiely = () => [
  valZ(0.0125, -0.30, 0.03, KOV, 0.05, 0.0135), valZ(0.0165, -0.31, -0.285, MOS, 0.05), valZ(0.016, -0.1, -0.085, MOS, 0.05),
  kocka(0.038, 0.052, 0.15, 0, 0.034, 0.07, KOV_S), kocka(0.026, 0.02, 0.05, 0.02, 0.07, 0.03, MOS),              // zamok + panvicka
  kocka(0.034, 0.125, 0.052, 0, -0.035, 0.145, DR_T, -0.38), kocka(0.037, 0.018, 0.06, 0, -0.1, 0.178, MOS, -0.38),   // rukovat + mosadzna patka
  kocka(0.01, 0.022, 0.06, 0, -0.005, 0.07, KOV), valZ(0.006, -0.27, 0.0, DR_S, 0.012, 0.007),                    // spusta + vyciera pod hlavnou
];
export function modelPistol() {                              // staticky: lezi na boku, dlzka pozdlz x
  const g = dokonci(...pistolDiely(), valZ(0.004, -0.29, -0.02, 0xb0966a, 0.012), kohutik(KOV).rotateX(0.5).translate(0, 0.06, 0.03)).translate(0, 0, 0.12).rotateY(Math.PI / 2).rotateX(Math.PI / 2);
  return [ao(naZem(g), 0.03, 0.3), MAT];
}
const musketaDiely = () => [
  valZ(0.0145, -0.84, 0.2, KOV, 0.05, 0.0195),
  ...[-0.82, -0.5, -0.2, 0.08].map(z => valZ(0.0215, z, z + 0.014, MOS, 0.05)),
  kocka(0.04, 0.05, 0.78, 0, -0.01, -0.17, DR_T),                                                                // predpazba
  kocka(0.04, 0.085, 0.22, 0, -0.03, 0.31, DR_T, -0.1), kocka(0.037, 0.15, 0.09, 0, -0.07, 0.465, DR_S, -0.16),   // zapastie + pazba
  kocka(0.039, 0.148, 0.012, 0, -0.075, 0.515, MOS, -0.16),
  kocka(0.012, 0.045, 0.12, 0.023, 0.028, 0.14, KOV_S), kocka(0.02, 0.016, 0.05, 0.018, 0.062, 0.1, MOS),        // zamok + panvicka
  kocka(0.008, 0.026, 0.11, 0, -0.065, 0.25, MOS), kocka(0.01, 0.034, 0.008, 0, -0.045, 0.2, KOV),               // chranic spusta, spust
];
// nabijak (prutik): valec z pociatku (zadny koniec) smerom na -z, dlzka `len`
const prutikMesh = (len, r = 0.0065, hex = 0xb0966a) => jednofarebna(new THREE.CylinderGeometry(r, r, len, 7).rotateX(Math.PI / 2).translate(0, 0, -len / 2), hex);
const prutik = () => valZ(0.0065, -0.8, -0.01, 0xb0966a, -0.043);
export function modelMusketa() {
  const g = dokonci(...musketaDiely(), prutik(), kohutik(KOV).rotateX(0.5).translate(0.028, 0.06, 0.12)).translate(0, 0, -0.1).rotateY(Math.PI / 2).rotateX(Math.PI / 2);
  return [ao(naZem(g), 0.03, 0.3), MAT];
}

// ---------- nabijanie: casovy plan (k = 0..1 celeho nabijania, rovnaky pre obe zbrane) ----------
// ruka k rozku -> sypanie prachu -> vrecko -> gulka do ustia -> nabijak von -> otocit k ustiu -> 3x pritlacit -> vratit -> natiahnut kohutik
export const NAB = { rozok: [0, 0.1], prach: [0.1, 0.27], vrecko: [0.27, 0.35], gulka: [0.35, 0.44], vytiahni: [0.44, 0.54], otoc: [0.54, 0.62], tlac: [0.62, 0.84], vrat: [0.84, 0.92], kohutik: [0.92, 0.985] };
// kedy zaznie ktory zvuk `zvuky.nabijaj(krok)`: 0 prach, 1 gulka, 2 pritlacenie nabijakom, 3 kohutik
export const NAB_ZVUKY = [[0.12, 0], [0.42, 1], [0.66, 2], [0.732, 2], [0.805, 2], [0.935, 3]];
const fz = (k, [a, b]) => THREE.MathUtils.clamp((k - a) / (b - a), 0, 1);
const hl = x => x * x * (3 - 2 * x);
const lerp = THREE.MathUtils.lerp;
// rozmery nabijaka: len = dlzka, zB = zadny koniec v kluci, y = vyska v ulozeni, ustie = z ustia hlavne, yHl = os hlavne, vysun = ako daleko sa vytiahne, vnor = max. hlbka v hlavni
const PRUT = {
  musketa: { len: 0.79, zB: -0.01, y: -0.043, ustie: -0.84, yHl: 0.05, vysun: 0.85, vnor: 0.3, r: 0.0065 },
  pistol: { len: 0.27, zB: -0.02, y: 0.012, ustie: -0.31, yHl: 0.05, vysun: 0.3, vnor: 0.1, r: 0.0042 },
};
// poloha nabijaka v case k: { z, y, tilt, g } (z = zadny koniec, g = kde ho drzi ruka, merane od zadneho konca)
function prutPoza(k, P, o) {
  const v = fz(k, NAB.vytiahni), ot = fz(k, NAB.otoc), t = fz(k, NAB.tlac), vr = fz(k, NAB.vrat);
  const sub = (x, a, b) => THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  let s = 0, bore = 0, ins = 0, tilt = 0, g = P.len * 0.97;
  if (k >= NAB.vrat[0] && k < NAB.kohutik[0]) {                // vratit: von z hlavne, spat pod hlaven
    const a = sub(vr, 0, 0.3), b = sub(vr, 0.3, 1);
    ins = P.vnor * 0.12 * (1 - hl(a)); bore = 1 - hl(a); s = P.vysun * (1 - hl(b)); g = P.len * (0.36 + 0.24 * hl(a));
  } else if (k >= NAB.tlac[0] && k < NAB.vrat[0]) {            // tri pritlacenia: zrazu dole, potom povolit
    s = P.vysun; bore = 1; g = P.len * 0.36;
    const c = t * 3, i = Math.min(2, Math.floor(c)), ph = c - i;
    const dole = ph < 0.55 ? hl(ph / 0.55) : 1 - hl((ph - 0.55) / 0.45) * 0.88;
    ins = P.vnor * (0.12 + 0.88 * dole * (0.72 + 0.14 * i));
  } else if (k >= NAB.otoc[0] && k < NAB.tlac[0]) {            // otocit a priložit k ustiu
    s = P.vysun; bore = hl(ot); g = P.len * (0.55 - 0.19 * hl(ot)); tilt = Math.sin(ot * Math.PI) * 0.55;
  } else if (k >= NAB.vytiahni[0] && k < NAB.otoc[0]) {        // vytiahnut dvoma tahmi s prehmatom
    s = P.vysun * (0.5 * hl(sub(v, 0, 0.42)) + 0.5 * hl(sub(v, 0.58, 1)));
    g = P.len * (0.97 - 0.42 * hl(sub(v, 0.42, 0.58)));
  }
  o.z = lerp(P.zB - s, P.ustie + ins, bore);
  o.y = lerp(P.y, P.yHl, bore); o.tilt = tilt; o.g = g;
  return o;
}

function zivaPrachova(druh) {
  const mus = druh === 'musketa', g = new THREE.Group(), P = PRUT[druh];
  const telo = new THREE.Mesh(dokonci(...(mus ? musketaDiely() : pistolDiely())), MAT);
  telo.castShadow = true; g.add(telo);
  // dokonci() dopocita normaly (tvar() ich maze) - bez nich shader vyrata NaN a bloom spravi cierne stvorce
  const koh = new THREE.Mesh(dokonci(kohutik(KOV)), MAT), kx = mus ? 0.028 : 0, kz = mus ? 0.12 : 0.03;
  koh.position.set(kx, 0.06, kz); g.add(koh);
  const prut = new THREE.Group();                            // nabijak: pivot v zadnom konci, valec smeruje na -z
  prut.add(new THREE.Mesh(dokonci(prutikMesh(P.len, P.r)), MAT));
  g.add(prut);
  const stred = new THREE.Vector3(0, mus ? -0.07 : -0.03, mus ? 0.3 : 0.1);   // kde drzi prava ruka (zapastie / rukovat)
  const op = { mier: new THREE.Vector3(0, mus ? -0.065 : -0.04, mus ? -0.3 : -0.02), nab: new THREE.Vector3(0, -0.06, mus ? -0.5 : 0.14) };
  const pp = { z: 0, y: 0, tilt: 0, g: 0 };
  // k = postup nabijania 0..1, stav = 'nabite' ked je zbran pripravena na vystrel, pad = 0..1 pocas padu kohutika (spustenie), inak null
  g.userData.natiahni = (k, stav, pad = null) => {
    const n = stav === 'nabite';
    if (pad != null) koh.rotation.x = lerp(0.75, 0.05, hl(THREE.MathUtils.clamp(pad / 0.4, 0, 1)));
    else koh.rotation.x = n ? 0.75 : lerp(0.05, 0.75, hl(fz(k, NAB.kohutik)));
    prutPoza(n ? 0 : k, P, pp);
    prut.position.set(0, pp.y, pp.z); prut.rotation.x = pp.tilt;
  };
  g.userData.tah = () => stred;
  g.userData.opora = op;                                     // kam siaha lava ruka: pri mierení / pri nabijani
  g.userData.nabijak = out => prut.localToWorld(out.set(0, 0, -pp.g));   // kde nabijak drzi prava ruka (svet)
  g.userData.kohutik = out => g.localToWorld(out.set(kx, 0.085, kz));
  g.userData.panvicka = out => g.localToWorld(out.set(mus ? 0.018 : 0.02, 0.075, mus ? 0.1 : 0.03));
  g.userData.hrotSipu = out => g.localToWorld(out.set(0, 0.05, mus ? -0.88 : -0.34));   // ustie hlavne (odtial vyleti gulka a dym)
  g.userData.natiahni(0, null);
  return g;
}

export const zivaZbran = druh => (druh === 'luk' ? zivyLuk() : druh === 'fukacka' ? zivaFukacka() : druh === 'pistol' || druh === 'musketa' ? zivaPrachova(druh) : zivyPrak());
