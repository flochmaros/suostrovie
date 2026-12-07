// Ludia z Blenderu: pirati, kapitan a namornici (modely/ludia/clovek.glb z nastroje/blender/ludia_clovek.py).
// Jeden subor = jedna kostra, vsetky diely oblecenia, zbrane a animacie. Variant sa zlozi z dielov do JEDNEJ
// geometrie (1 clovek = 1 draw call + 1 za zbran), geometrie aj klipy sa medzi ludmi zdielaju.
//
// API (pre AI):
//   await nacitajLudi();                                   // raz, pred prvym vytvorCloveka
//   const c = vytvorCloveka({ druh: 'pirat', variant: 0, zbran });  // druh: 'pirat' | 'kapitan' | 'namornik'
//     variant: cislo (modulo pocet, vynechany = nahodny); zbran: 'sabla'|'pistol'|'musketa'|'kladivo'|null
//   scena.add(c.g);   c.g.position = nohy na zemi;   c.g.rotation.y = hd  ->  pozera smerom (sin hd, cos hd), ako mobky
//   c.hraj(meno, { slucka, prechod = 0.25, rychlost = 1, znova = false, potom })  // vrati dlzku klipu v sekundach
//       slucka sa urci sama podla klipu; jednorazovy klip ostane na konci, alebo prejde na `potom`
//       opakovane volanie s tym istym menom nic nerestartuje (okrem znova: true) -> mozes volat kazdy snimok
//   c.aktualizuj(dt)        // posun animacie (vzdialenych mozes aktualizovat zriedkavejsie so scitanym dt)
//   c.klip                  // meno prave hraneho klipu;  c.hotovo = jednorazovy klip dobehol
//   c.cas()                 // kolko sekund klip hra (na casovanie zasahu: c.cas() >= KLIPY.sek_1.zasah)
//   c.kost(meno)            // THREE.Bone: boky, chrbat, hrud, krk, hlava, rameno_L/P, laket_L/P, dlan_L/P, drziak_L/P,
//                           //             stehno_L/P, koleno_L/P, chodidlo_L/P   (P = prava ruka, v nej je zbran)
//   c.drz(zbran | null)     // vymeni zbran v pravej ruke
//   c.ustie(v3)             // svetova poloha usti pistole/muskety (zablesk, strela); inak ruky
//   c.mat                   // vlastny material cloveka (c.mat.emissive na bliknutie pri zasahu)
//   c.zrus()                // odstrani zo sceny a uvolni material
// KLIPY[meno] = { slucka, zasah (s od zaciatku: uder / vystrel / dopad), rychlost (m/s pri chodzi, rychlost: 1) }
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const sl = (o = {}) => ({ slucka: true, ...o }), raz = (o = {}) => ({ slucka: false, ...o });
export const KLIPY = {
  stoj: sl(), chodza: sl({ rychlost: 1.14 }), beh: sl({ rychlost: 3.3 }), plizenie: sl({ rychlost: 0.58 }), strehu: sl(),
  sek_1: raz({ zasah: 0.44 }), sek_2: raz({ zasah: 0.46 }), vystrel: raz({ zasah: 0.8 }), vystrel_musketa: raz({ zasah: 1.05 }),
  nabijanie_dela: sl(), zasah: raz(), smrt: raz({ zasah: 1.12 }), sedenie: sl(), spanok: sl(), praca: sl({ zasah: 1.0 }),
  mavnutie: raz(), ukazanie: raz(), rozhovor: sl(), poplach: sl(),
};
const CHODZE = new Set(['chodza', 'beh', 'plizenie']);

// Varianty = zoznam dielov + vyska, hrubka tela a jas (tienovanie) vybranych dielov. Farby su v dieloch rovnake pre vsetkych.
const v = (diely, o = {}) => ({ diely: ('telo ' + diely).split(' '), vyska: 1, hrubka: 1, tiene: {}, zbran: null, ...o });
export const VARIANTY = {
  pirat: [
    v('paze triko_pruhy vesta nohavice cizmy serpa satka strnisko obocie_zle nausnica', { zbran: 'sabla' }),
    v('kosela vesta nohavice cizmy opasok remen vlasy_kratke klobuk brada obocie_zle',
      { zbran: 'pistol', vyska: 1.03, tiene: { vesta: 0.72, nohavice: 1.18 } }),
    v('kosela nohavice_kratke lytka bose serpa remen vlasy_dlhe paska strnisko fuzy obocie_zle',
      { zbran: 'sabla', vyska: 0.97, hrubka: 0.95, tiene: { kosela: 0.74 } }),
    v('paze trup vesta nohavice cizmy opasok satka brada_dlha nausnica obocie_zle',
      { zbran: 'musketa', vyska: 1.04, hrubka: 1.14, tiene: { satka: 0.68, nohavice: 0.85 } }),
  ],
  kapitan: [
    v('kosela kabat nohavice cizmy serpa vlasy_dlhe klobuk_kapitan brada_seda paska obocie_zle',
      { zbran: 'sabla', vyska: 1.09, hrubka: 1.07, tiene: { kosela: 1.08, nohavice: 0.8 } }),
  ],
  namornik: [
    v('paze trup kosela_trhana nohavice_kratke lytka bose vlasy_kratke strnisko obocie_smutne puta', { vyska: 0.97, hrubka: 0.86 }),
    v('paze triko_pruhy nohavice lytka bose ciapka vlasy_kratke fuzy obocie_smutne', { hrubka: 0.93, tiene: { triko_pruhy: 0.86, nohavice: 1.25 } }),
    v('paze trup kosela_trhana nohavice lytka bose vlasy_dlhe brada obvaz obocie_smutne',
      { vyska: 1.02, hrubka: 0.88, tiene: { kosela_trhana: 0.78, nohavice: 0.9 } }),
  ],
};

// zbrane: natocenie v ruke a koniec hlavne (lokalne)
const ZBRANE = {
  sabla: { rx: -0.5 }, kladivo: {}, pistol: { ustie: [0, -0.29, -0.058] }, musketa: { ustie: [0, -0.76, -0.05] },
};

let nacitanie = null, VZOR = null;
const GEO = new Map();

export function nacitajLudi() {
  return nacitanie ??= (async () => {
    const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
    const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(new URL('../modely/ludia/clovek.glb', import.meta.url).href);
    const diely = {}, zbrane = {};
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => {
      if (o.isSkinnedMesh) diely[o.name] = o;
      else if (o.isMesh && o.name.startsWith('zbran_')) zbrane[o.name.slice(6)] = o.geometry;
    });
    const prvy = diely.telo, kostra = prvy.skeleton, mena = kostra.bones.map(b => b.name);
    for (const [meno, d] of Object.entries(diely))
      if (d.skeleton.bones.some((b, i) => b.name !== mena[i])) console.warn('ludia: diel ma ine poradie kosti', meno);
    VZOR = {
      diely, zbrane, mena, inverzie: kostra.boneInverses, bind: prvy.bindMatrix.clone(),
      koren: kostra.bones[mena.indexOf('koren')],
      polohy: kostra.boneInverses.map(m => new THREE.Vector3().setFromMatrixPosition(m.clone().invert())),
      klipy: Object.fromEntries(gltf.animations.map(a => [a.name, a])),
      matZbrane: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide }),
    };
    for (const meno of Object.keys(KLIPY)) if (!VZOR.klipy[meno]) console.warn('ludia: v .glb chyba klip', meno);
  })();
}

// spojena geometria variantu: diely + jas (tienovanie) + hrubka tela okolo osi kosti
function geometria(druh, i) {
  const kluc = druh + i;
  if (GEO.has(kluc)) return GEO.get(kluc);
  const def = VARIANTY[druh][i];
  const casti = def.diely.map(meno => {
    const diel = VZOR.diely[meno];
    if (!diel) { console.warn('ludia: chyba diel', meno); return null; }
    const geo = diel.geometry.clone(), jas = def.tiene[meno];
    if (jas) {
      const c = geo.attributes.color;
      for (let k = 0; k < c.count; k++) c.setXYZ(k, Math.min(1, c.getX(k) * jas), Math.min(1, c.getY(k) * jas), Math.min(1, c.getZ(k) * jas));
    }
    return geo;
  }).filter(Boolean);
  const geo = mergeGeometries(casti);
  casti.forEach(c => c.dispose());
  if (def.hrubka !== 1) {
    const p = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    for (let k = 0; k < p.count; k++) {
      let x = 0, z = 0, vaha = 0, hlava = 0;
      for (let j = 0; j < 4; j++) {
        const w = sw.getComponent(k, j), kost = si.getComponent(k, j);
        if (!w) continue;
        x += VZOR.polohy[kost].x * w; z += VZOR.polohy[kost].z * w; vaha += w;
        if (VZOR.mena[kost] === 'hlava') hlava += w;
      }
      x /= vaha; z /= vaha;
      const h = def.hrubka + (1 - def.hrubka) * hlava / vaha;          // hlava ostava rovnako velka
      p.setX(k, x + (p.getX(k) - x) * h);
      p.setZ(k, z + (p.getZ(k) - z) * h);
    }
  }
  GEO.set(kluc, geo);
  return geo;
}

export function vytvorCloveka({ druh = 'pirat', variant, zbran } = {}) {
  if (!VZOR) { console.warn('ludia: najprv await nacitajLudi()'); return null; }
  const zoznam = VARIANTY[druh] ?? VARIANTY.pirat;
  if (!VARIANTY[druh]) druh = 'pirat';
  const i = ((variant ?? Math.floor(Math.random() * zoznam.length)) % zoznam.length + zoznam.length) % zoznam.length;
  const def = zoznam[i];

  const koren = VZOR.koren.clone(true), kosti = {};
  koren.traverse(o => { kosti[o.name] = o; });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
  const mesh = new THREE.SkinnedMesh(geometria(druh, i), mat);
  mesh.castShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.8);      // aj lezaci a mavajuci sa zmesti
  const telo = new THREE.Group();
  telo.rotation.y = Math.PI;                        // model pozera na -z (ako hrac), vonku na +z (ako mobky)
  telo.add(koren, mesh);
  const g = new THREE.Group();
  g.add(telo);
  g.scale.setScalar(def.vyska);
  g.updateMatrixWorld(true);
  const inverzie = VZOR.inverzie;
  mesh.bind(new THREE.Skeleton(VZOR.mena.map(m => kosti[m]), inverzie), VZOR.bind);

  const mixer = new THREE.AnimationMixer(koren.parent), akcie = {};
  let akcia = null, potomKlip = null, zbranMesh = null, zbranMeno = null;
  const c = {
    g, mat, mesh, mixer, druh, variant: i, klip: null, hotovo: false,
    hraj(meno, { slucka, prechod = 0.25, rychlost = 1, znova = false, potom = null } = {}) {
      const klip = VZOR.klipy[meno];
      if (!klip) { console.warn('ludia: neznamy klip', meno); return 0; }
      slucka ??= KLIPY[meno]?.slucka ?? true;
      potomKlip = potom;
      if (c.klip === meno && !znova) { akcia.timeScale = rychlost; return klip.duration; }
      const stara = akcia, nova = akcie[meno] ??= mixer.clipAction(klip);
      nova.reset();
      nova.setLoop(slucka ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      nova.clampWhenFinished = !slucka;
      nova.timeScale = rychlost;
      // chodza <-> beh: pokracuj v rovnakej faze kroku; ine slucky zacni na nahodnom mieste (nech ludia nie su "v zakryte")
      if (stara && CHODZE.has(meno) && CHODZE.has(c.klip)) nova.time = (stara.time / stara.getClip().duration) * klip.duration;
      else if (!stara && slucka) nova.time = Math.random() * klip.duration;
      nova.play();
      if (stara && stara !== nova && prechod > 0) nova.crossFadeFrom(stara, prechod, false);
      else if (stara && stara !== nova) stara.stop();
      akcia = nova;
      c.klip = meno;
      c.hotovo = false;
      return klip.duration;
    },
    aktualizuj(dt) { mixer.update(dt); },
    cas: () => akcia?.time ?? 0,
    kost: meno => kosti[meno],
    drz(meno) {
      if (zbranMesh) zbranMesh.removeFromParent();
      zbranMesh = null; zbranMeno = null;
      const geo = meno && VZOR.zbrane[meno];
      if (!geo) return;
      zbranMeno = meno;
      zbranMesh = new THREE.Mesh(geo, VZOR.matZbrane);
      zbranMesh.rotation.x = ZBRANE[meno]?.rx ?? 0;
      zbranMesh.castShadow = true;
      kosti.drziak_P.add(zbranMesh);
    },
    ustie(ciel = new THREE.Vector3()) {
      const u = ZBRANE[zbranMeno]?.ustie, o = u ? zbranMesh : kosti.drziak_P;
      o.updateWorldMatrix(true, false);
      return u ? o.localToWorld(ciel.set(...u)) : ciel.setFromMatrixPosition(o.matrixWorld);
    },
    zrus() { g.removeFromParent(); mixer.stopAllAction(); mesh.skeleton.dispose(); mat.dispose(); },
  };
  mixer.addEventListener('finished', e => {
    if (e.action !== akcia) return;
    c.hotovo = true;
    if (potomKlip) c.hraj(potomKlip);
  });
  c.drz(zbran === undefined ? def.zbran : zbran);
  c.hraj('stoj', { prechod: 0 });
  c.aktualizuj(0);
  return c;
}

// ---------- skuska v hre: hra.ludia() = rad vsetkych variantov pred hracom ----------
// hra.ludia('sek_1') prepne klip, hra.ludia(false) ich odstrani; vrati pocty trojuholnikov
let skupina = [], bezi = 0;
export async function skuskaLudi(scena, poz, vyska, yaw, klip) {
  if (klip === false) { skupina.forEach(c => c.zrus()); skupina = []; cancelAnimationFrame(bezi); bezi = 0; return 'odstraneni'; }
  await nacitajLudi();
  if (!skupina.length) {
    const vsetci = Object.entries(VARIANTY).flatMap(([druh, zoz]) => zoz.map((_, variant) => ({ druh, variant })));
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw);               // dopredu z pohladu kamery
    vsetci.forEach((o, k) => {
      const c = vytvorCloveka(o), bok = (k - (vsetci.length - 1) / 2) * 0.85;
      const x = poz.x + dx * 3.2 - dz * bok, z = poz.z + dz * 3.2 + dx * bok;
      c.g.position.set(x, vyska(x, z), z);
      c.g.rotation.y = Math.atan2(-dx, -dz);                      // celom k hracovi
      scena.add(c.g);
      skupina.push(c);
    });
    let minule = performance.now();
    const krok = t => { const dt = Math.min(0.05, Math.max(0, (t - minule) / 1000)); minule = t; skupina.forEach(c => c.aktualizuj(dt)); bezi = requestAnimationFrame(krok); };
    bezi = requestAnimationFrame(krok);
  }
  if (klip) skupina.forEach(c => c.hraj(klip, { znova: true }));
  return skupina.map(c => `${c.druh} ${c.variant}: ${c.mesh.geometry.index.count / 3} troj.`);
}
