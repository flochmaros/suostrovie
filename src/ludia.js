// Ludia z Blenderu: pirati, kapitan a namornici (modely/ludia/clovek.glb z nastroje/blender/ludia_clovek.py).
// Jeden subor = jedna kostra, vsetky diely oblecenia, zbrane a animacie. Variant sa zlozi z dielov do JEDNEJ
// geometrie (1 clovek = 1 draw call + 1 za zbran), geometrie aj klipy sa medzi ludmi zdielaju.
//
// API (pre AI):
//   await nacitajLudi();                                   // raz, pred prvym vytvorCloveka
//   const c = vytvorCloveka({ druh: 'pirat', seed, variant, zbran });  // druh: 'pirat' | 'kapitan' | 'namornik'
//     pirat bez variant  = nahodna kombinacia zo seedu (rovnaky seed = rovnaky pirat); bez seedu sa vyberie nahodny
//                          a taky, ktory sa nepodoba na naposledy vytvorenych (v skupine nestoja dvaja rovnaki)
//     variant            = rucne navrhnuty vzhlad VARIANTY[druh][variant] (pirat 0-11, modulo pocet)
//     zbran: 'sabla'|'dyka'|'sekera'|'palica'|'pistol'|'musketa'|'kladivo'|null (vynechana = podla vzhladu)
//     c.seed (null pri variante), c.vzhlad = { diely, stavba, zbran, ... };  na ulozenie hry staci druh + seed/variant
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

// Telesne stavby: vyska = mierka postavy, hrubka = sirka tela a koncatin, brucho = vypuklina
export const STAVBY = {
  bezny: { vyska: 1, hrubka: 1, brucho: 0 }, chudy: { vyska: 0.99, hrubka: 0.85, brucho: 0 },
  statny: { vyska: 1.04, hrubka: 1.16, brucho: 0.25 }, bruchaty: { vyska: 0.97, hrubka: 1.06, brucho: 1 },
  vysoky: { vyska: 1.11, hrubka: 0.95, brucho: 0 }, nizky: { vyska: 0.89, hrubka: 1.08, brucho: 0.2 },
};

// Vzhlad = zoznam dielov + stavba + jas (tienovanie) vybranych dielov. Farby su v dieloch rovnake pre vsetkych.
const v = (diely, o = {}) => ({ diely: ('telo ' + diely).split(' '), stavba: 'bezny', tiene: {}, zbran: null, ...o });
export const VARIANTY = {
  pirat: [
    v('paze triko_pruhy vesta nohavice cizmy serpa satka strnisko obocie_zle nausnica', { zbran: 'sabla' }),
    v('kosela vesta nohavice cizmy opasok remen vlasy_kratke klobuk brada obocie_zle',
      { zbran: 'pistol', stavba: 'vysoky', tiene: { vesta: 0.72, nohavice: 1.18 } }),
    v('kosela nohavice_kratke lytka bose serpa remen vlasy_dlhe paska strnisko fuzy obocie_zle',
      { zbran: 'sabla', stavba: 'chudy', tiene: { kosela: 0.74 } }),
    v('paze trup vesta nohavice cizmy opasok satka brada_dlha nausnica obocie_zle',
      { zbran: 'musketa', stavba: 'statny', tiene: { satka: 0.68, nohavice: 0.85 } }),
    v('paze kosela_bez nohavice_naberane cizmy_vysoke serpa brada_zapletena jazva nausnica obocie_zle',   // holohlavy
      { zbran: 'sekera', stavba: 'bruchaty' }),
    v('kosela kabatik nohavice cizmy opasok vrkoc klobuk fuzy obocie_zle', { zbran: 'pistol', tiene: { kabatik: 0.8 } }),
    v('paze triko_pruhy nohavice_trhane lytka bose serpa ciapka strnisko jazva obocie_zle',
      { zbran: 'dyka', stavba: 'nizky', tiene: { ciapka: 0.62 } }),
    v('kosela vesta nohavice_naberane cizmy_vysoke serpa satka vrkoc paska brada hak obocie_zle',
      { zbran: 'sabla', tiene: { vesta: 1.2, satka: 0.8 } }),
    v('paze trup kabatik nohavice drevena_noha cizmy opasok remen klobuk vlasy_dlhe brada_seda obocie_zle',
      { zbran: 'pistol', stavba: 'statny', tiene: { kabatik: 1.25 } }),
    v('paze trup nohavice_trhane lytka bose serpa remen vrkoc fuzy jazva nausnica obocie_zle',            // do pol pasa
      { zbran: 'palica', stavba: 'vysoky' }),
    v('kosela_bez paze vesta nohavice_kratke lytka bose opasok vlasy_dlhe satka brada obocie_zle',
      { zbran: 'musketa', stavba: 'chudy', tiene: { satka: 1.2, kosela_bez: 1.2 } }),
    v('paze triko_pruhy kabatik nohavice_naberane cizmy_vysoke serpa ciapka brada_dlha obocie_zle',
      { zbran: 'palica', stavba: 'bruchaty', tiene: { ciapka: 0.8, kabatik: 0.7 } }),
  ],
  kapitan: [
    v('kosela kabat nohavice cizmy serpa vlasy_dlhe klobuk_kapitan brada_seda paska obocie_zle',
      { zbran: 'sabla', stavba: { vyska: 1.09, hrubka: 1.07, brucho: 0 }, tiene: { kosela: 1.08, nohavice: 0.8 } }),
  ],
  namornik: [
    v('paze trup kosela_trhana nohavice_kratke lytka bose vlasy_kratke strnisko obocie_smutne puta',
      { stavba: { vyska: 0.97, hrubka: 0.86, brucho: 0 } }),
    v('paze triko_pruhy nohavice lytka bose ciapka vlasy_kratke fuzy obocie_smutne',
      { stavba: { vyska: 1, hrubka: 0.93, brucho: 0 }, tiene: { triko_pruhy: 0.86, nohavice: 1.25 } }),
    v('paze trup kosela_trhana nohavice lytka bose vlasy_dlhe brada obvaz obocie_smutne',
      { stavba: { vyska: 1.02, hrubka: 0.88, brucho: 0 }, tiene: { kosela_trhana: 0.78, nohavice: 0.9 } }),
  ],
};

function nahoda(seed) {                                     // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// nahodny pirat: kazda "priehradka" sa vyberie zvlast (vaha = ako casto)
function pirat(seed) {
  const r = nahoda(seed), diely = [], tiene = {};
  const vyber = zoznam => {
    let x = r() * zoznam.reduce((s, [w]) => s + w, 0);
    for (const [w, co] of zoznam) if ((x -= w) < 0) return co;
    return zoznam[0][1];
  };
  const daj = co => { if (co) diely.push(...co.split(' ')); };
  const tien = (...mena) => { const j = vyber([[3, 1], [2, 0.72], [2, 0.86], [2, 1.18]]); for (const m of mena) tiene[m] = j; };

  const stavba = vyber([[3, 'bezny'], [2, 'chudy'], [2, 'statny'], [2, 'bruchaty'], [2, 'vysoky'], [2, 'nizky']]);
  const pokryvka = vyber([[3, ''], [3, 'satka'], [2, 'klobuk'], [2, 'ciapka']]);
  daj(pokryvka);
  daj(vyber(pokryvka === 'satka' ? [[4, ''], [2, 'vrkoc'], [2, 'vlasy_dlhe']]
    : pokryvka === 'ciapka' ? [[2, ''], [3, 'vlasy_kratke']]
      : [[pokryvka ? 1 : 3, ''], [3, 'vlasy_kratke'], [2, 'vlasy_dlhe'], [2, 'vrkoc']]));
  daj(vyber([[1, ''], [3, 'strnisko'], [2, 'brada'], [2, 'brada_dlha'], [2, 'brada_zapletena'], [2, 'fuzy'], [1, 'strnisko fuzy'], [1, 'brada_seda']]));
  if (r() < 0.18) daj('paska');
  if (r() < 0.25) daj('jazva');
  if (r() < 0.4) daj('nausnica');
  daj('obocie_zle');

  const spodok = vyber([[4, 'kosela'], [3, 'triko_pruhy'], [3, 'kosela_bez'], [2, 'trup']]);
  daj(spodok);
  if (spodok !== 'kosela') daj('paze');
  daj(vyber([[spodok === 'trup' ? 2 : 4, ''], [4, 'vesta'], [2, 'kabatik']]));
  daj(vyber([[1, 'opasok'], [1, 'serpa']]));
  if (r() < 0.3) daj('remen');
  daj(vyber([[4, 'nohavice cizmy'], [3, 'nohavice_naberane cizmy_vysoke'], [2, 'nohavice_kratke lytka bose'],
    [2, 'nohavice_trhane lytka bose'], [1, 'nohavice lytka bose']]));
  if (r() < 0.07) daj('drevena_noha');
  else if (r() < 0.07) daj('hak');

  tien('kosela', 'kosela_bez', 'triko_pruhy'); tien('vesta', 'kabatik'); tien('nohavice', 'nohavice_kratke', 'nohavice_naberane', 'nohavice_trhane');
  tien('satka', 'ciapka', 'serpa');
  tiene.vlasy_kratke = tiene.vlasy_dlhe = tiene.vrkoc = tiene.brada = tiene.brada_dlha = tiene.brada_zapletena = tiene.fuzy = vyber([[3, 1], [1, 0.65], [1, 1.5]]);
  tiene.telo = tiene.trup = tiene.paze = tiene.lytka = vyber([[3, 1], [1, 0.9], [1, 1.07]]);
  const zbran = vyber([[7, 'sabla'], [3, 'dyka'], [3, 'sekera'], [3, 'palica'], [4, 'pistol'], [2, 'musketa']]);
  return { diely: ['telo', ...diely], stavba, tiene, zbran };
}

// nedavno vytvoreni: nahodny pirat bez seedu sa im nema podobat (pokryvka, vrch, brada, stavba)
const NEDAVNI = [];
const podobnost = d => [
  d.diely.find(x => ['satka', 'klobuk', 'ciapka'].includes(x)) ?? d.diely.find(x => x.startsWith('vlasy') || x === 'vrkoc') ?? 'hola',
  d.diely.find(x => x === 'vesta' || x === 'kabatik') ?? d.diely.find(x => x.startsWith('kosela') || x.startsWith('triko')) ?? 'trup',
  d.diely.find(x => x.startsWith('brada') || x === 'fuzy' || x === 'strnisko') ?? '',
  d.stavba,
];
function novySeed() {
  let najlepsi = 0, skore = 9, znaky = null;
  for (let i = 0; i < 12 && skore > 1; i++) {
    const seed = Math.floor(Math.random() * 0x7fffffff), z = podobnost(pirat(seed));
    const s = NEDAVNI.reduce((max, n) => Math.max(max, n.filter((x, k) => x === z[k]).length), 0);
    if (s < skore) { najlepsi = seed; skore = s; znaky = z; }
  }
  NEDAVNI.push(znaky);
  if (NEDAVNI.length > 8) NEDAVNI.shift();
  return najlepsi;
}

// zbrane: natocenie v ruke a koniec hlavne (lokalne)
const ZBRANE = {
  sabla: { rx: -0.5 }, dyka: { rx: -0.5 }, sekera: { rx: -0.5 }, palica: { rx: -0.5 }, kladivo: {}, pistol: { ustie: [0, -0.29, -0.058] }, musketa: { ustie: [0, -0.76, -0.05] },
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

// vyhodi trojuholniky, ktorych vsetky vrcholy splnaju podmienku (drevena noha / hak nahradia povodnu cast)
function odrez(geo, prec) {
  const ix = geo.index.array, von = [];
  for (let k = 0; k < ix.length; k += 3) if (!(prec(ix[k]) && prec(ix[k + 1]) && prec(ix[k + 2]))) von.push(ix[k], ix[k + 1], ix[k + 2]);
  geo.setIndex(von);
}

// spojena geometria vzhladu: diely + jas (tienovanie) + telesna stavba. Rovnaky vzhlad = zdielana geometria.
function geometria(def) {
  const st = typeof def.stavba === 'string' ? STAVBY[def.stavba] : def.stavba;
  const kluc = def.diely.map(m => m + (def.tiene[m] ?? '')).join() + st.hrubka + '/' + st.brucho;
  let z = GEO.get(kluc);
  if (z) { z.pocet++; return z; }
  const noha = def.diely.includes('drevena_noha'), hak = def.diely.includes('hak'), dlanL = VZOR.mena.indexOf('dlan_L');
  const casti = def.diely.map(meno => {
    const diel = VZOR.diely[meno];
    if (!diel) { console.warn('ludia: chyba diel', meno); return null; }
    const geo = diel.geometry.clone(), jas = def.tiene[meno];
    if (jas && jas !== 1) {
      const c = geo.attributes.color;
      for (let k = 0; k < c.count; k++) c.setXYZ(k, Math.min(1, c.getX(k) * jas), Math.min(1, c.getY(k) * jas), Math.min(1, c.getZ(k) * jas));
    }
    const p = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    if (noha && meno !== 'drevena_noha') odrez(geo, k => p.getX(k) < 0 && p.getY(k) < 0.41);
    if (hak && meno !== 'hak') odrez(geo, k => [0, 1, 2, 3].some(j => si.getComponent(k, j) === dlanL && sw.getComponent(k, j) > 0.5));
    return geo;
  }).filter(Boolean);
  const geo = mergeGeometries(casti);
  casti.forEach(c => c.dispose());
  if (st.hrubka !== 1 || st.brucho) {
    const p = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    for (let k = 0; k < p.count; k++) {
      let x = 0, z = 0, vaha = 0, hlava = 0, trup = 0;
      for (let j = 0; j < 4; j++) {
        const w = sw.getComponent(k, j), kost = si.getComponent(k, j);
        if (!w) continue;
        x += VZOR.polohy[kost].x * w; z += VZOR.polohy[kost].z * w; vaha += w;
        if (VZOR.mena[kost] === 'hlava') hlava += w;
        if (['boky', 'chrbat', 'hrud'].includes(VZOR.mena[kost])) trup += w;
      }
      x /= vaha; z /= vaha;
      const h = st.hrubka + (1 - st.hrubka) * hlava / vaha;          // hlava ostava rovnako velka
      let nx = x + (p.getX(k) - x) * h, nz = z + (p.getZ(k) - z) * h;
      if (st.brucho) {                                                // model pozera na -z: brucho rastie dopredu
        const b = st.brucho * (trup / vaha) * Math.exp(-(((p.getY(k) - 1.12) / 0.14) ** 2));
        nx *= 1 + 0.16 * b;
        nz *= 1 + (nz < 0 ? 0.75 : 0.1) * b;
      }
      p.setX(k, nx);
      p.setZ(k, nz);
    }
  }
  GEO.set(kluc, z = { geo, kluc, pocet: 1 });
  return z;
}

export function vytvorCloveka({ druh = 'pirat', variant, seed, zbran } = {}) {
  if (!VZOR) { console.warn('ludia: najprv await nacitajLudi()'); return null; }
  if (!VARIANTY[druh]) druh = 'pirat';
  const zoznam = VARIANTY[druh];
  let def, i = null;
  if (variant === undefined && druh === 'pirat') {
    seed ??= novySeed();
    def = pirat(seed);
  } else {
    const k = variant ?? seed ?? Math.floor(Math.random() * zoznam.length);
    i = (k % zoznam.length + zoznam.length) % zoznam.length;
    def = zoznam[i];
    seed = null;
  }
  const stavba = typeof def.stavba === 'string' ? STAVBY[def.stavba] : def.stavba;
  const tvar = geometria(def);

  const koren = VZOR.koren.clone(true), kosti = {};
  koren.traverse(o => { kosti[o.name] = o; });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
  const mesh = new THREE.SkinnedMesh(tvar.geo, mat);
  mesh.castShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.8);      // aj lezaci a mavajuci sa zmesti
  const telo = new THREE.Group();
  telo.rotation.y = Math.PI;                        // model pozera na -z (ako hrac), vonku na +z (ako mobky)
  telo.add(koren, mesh);
  const g = new THREE.Group();
  g.add(telo);
  g.scale.setScalar(stavba.vyska);
  g.updateMatrixWorld(true);
  const inverzie = VZOR.inverzie;
  mesh.bind(new THREE.Skeleton(VZOR.mena.map(m => kosti[m]), inverzie), VZOR.bind);

  const mixer = new THREE.AnimationMixer(koren.parent), akcie = {};
  let akcia = null, potomKlip = null, zbranMesh = null, zbranMeno = null;
  const c = {
    g, mat, mesh, mixer, druh, variant: i, seed, vzhlad: def, klip: null, hotovo: false,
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
    zrus() {
      if (!mesh.parent) return;
      g.removeFromParent(); mesh.removeFromParent(); mixer.stopAllAction(); mesh.skeleton.dispose(); mat.dispose();
      if (!--tvar.pocet) { tvar.geo.dispose(); GEO.delete(tvar.kluc); }
    },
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

// ---------- skuska v hre: hra.ludia() = vsetky rucne vzhlady, hra.ludia('dav') = 20 nahodnych piratov ----------
// hra.ludia('sek_1') prepne klip, hra.ludia(false) ich odstrani; vrati pocty trojuholnikov
let skupina = [], bezi = 0;
export async function skuskaLudi(scena, poz, vyska, yaw, klip) {
  if (klip === false) { skupina.forEach(c => c.zrus()); skupina = []; cancelAnimationFrame(bezi); bezi = 0; return 'odstraneni'; }
  await nacitajLudi();
  const dav = klip === 'dav';
  if (dav) { await skuskaLudi(scena, poz, vyska, yaw, false); klip = undefined; }
  else if (skupina.length) { skupina.forEach(c => c.hraj(klip ?? c.klip, { znova: true })); return skupina.length; }
  if (!skupina.length) {
    const vsetci = dav ? Array.from({ length: 20 }, () => ({}))
      : Object.entries(VARIANTY).flatMap(([druh, zoz]) => zoz.map((_, variant) => ({ druh, variant })));
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw);               // dopredu z pohladu kamery
    vsetci.forEach((o, k) => {
      const c = vytvorCloveka(o), rad = Math.floor(k / 8), bok = (k % 8 - 3.5 + (rad % 2) * 0.5) * 0.9;
      const x = poz.x + dx * (3.2 + rad * 1.3) - dz * bok, z = poz.z + dz * (3.2 + rad * 1.3) + dx * bok;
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
  return skupina.map(c => `${c.druh} ${c.variant ?? 'seed ' + c.seed}: ${c.mesh.geometry.index.count / 3} troj.`);
}
