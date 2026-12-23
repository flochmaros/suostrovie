// PRISTAVNE MESTO Z VRAKOV na Ciernom zube (mola, sklady, domy, krcma, vazenie, sidlo kapitana na skale, mosty) + Strazna veza +
// Paseracka jaskyna za behu: stavby, kolizie (mriezka kvadrov), fakle a svetla, tma v jaskyni, brana sidla, tajna chodba,
// signalny ohen, kotviaca piratska lod a DATA PRE AI (export PEVNOST).
// Rozlozenie (cisla) je v ostrovy/pevnost_plan.js, modely v pevnost_model.js. Zona 'pevnost' = cely ostrov (u = x, v = z lokalne).
// Smer (`smer`) vsade ako u lode a postavy: dopredu = (-sin smer, -cos smer). Vsetko v PEVNOST su SVETOVE suradnice.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import './kanoe.js';                                    // musi byt pred lod_piratska.js (importuju sa navzajom)
import { ROZMERY_OSADY, OSADA_Z_MODELU, FORT_Z_MODELU, ZONY, AI, LOD, MOLO, SIDLO, F, TY, OY, CHODBA, STROP_OD, STROP_Y, KONIEC, DVERE, PAKA, naChodbe, sirkaJaskyne, naOstrov, doZony } from './ostrovy/pevnost_plan.js';
import { ZMENA } from './ostrovy/osada_z_modelu.js';
import { BUDOVY, padY } from './ostrovy/osada_teren.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OSTROVY } from './ostrovy/index.js';
import { zluc, dielec } from './pevnost_model.js';
import { postavPirata, PIRAT } from './lod_piratska.js';
import { vytvorCastice, MAPA_KRUH } from './castice.js';
import { pridajTerc, odoberTerc, vybuchDreva } from './delo.js';
import { stlacene, spotrebuj } from './vstup.js';
import { tmaNoci } from './pocasie.js';
import { smooth } from './ostrovy/pomoc.js';
import { initDvere, postavDvere, aktualizujDvere, akcieDvere, ulozDvere, nacitajDvere, DVERE as DVERE_API, najdiDvere } from './osada_dvere.js';

const OSTROV = Object.fromEntries(OSTROVY.map(o => [o.id, o]));
const zony = Object.values(ZONY).map(Z => {
  const o = OSTROV[Z.ostrov], [lx, lz] = [Z.x, Z.z];
  return { ...Z, plan: Z, X: o.x + lx, Z: o.z + lz, cos: Math.cos(Z.a), sin: Math.sin(Z.a), skupina: null };
});
const [pevnost, veza, jaskyna] = zony;

// svet <-> zona
const doSveta = (z, u, v, y) => [z.X + u * z.cos + v * z.sin, y, z.Z - u * z.sin + v * z.cos];
const zoSveta = (z, x, w) => { const dx = x - z.X, dz = w - z.Z; return [dx * z.cos - dz * z.sin, dx * z.sin + dz * z.cos]; };
const smerZ = (z, du, dv) => Math.atan2(-(du * z.cos + dv * z.sin), -(-du * z.sin + dv * z.cos));
const DOSAH_ZONY = 175;                                  // dalej od stredu zony sa kolizie neriesia (zona pevnost ma vlastny `dosah`)
const blizkaZona = (x, w, navyse = 0) => zony.find(z => { const d = (z.dosah || DOSAH_ZONY) + navyse; return Math.abs(x - z.X) < d && Math.abs(w - z.Z) < d; });

// ---------- mriezka kvadrov: kolizie nehladaju v tisicoch kvadrov, len v okoli ----------
const CELA = 16;
function mriezka(z) {
  const g = new Map();
  for (const k of z.K) for (let i = Math.floor(k.u0 / CELA); i <= Math.floor(k.u1 / CELA); i++) for (let j = Math.floor(k.v0 / CELA); j <= Math.floor(k.v1 / CELA); j++) {
    const kl = i * 10000 + j; let l = g.get(kl); if (!l) g.set(kl, l = []); l.push(k);
  }
  z.grid = g;
}
let znacka = 0;
function kvadry(z, u0, u1, v0, v1) {                     // kvadre, ktore mozu pretat obdlzbnik (bez duplikatov)
  if (!z.grid) mriezka(z);
  const out = [], id = ++znacka;
  for (let i = Math.floor(u0 / CELA); i <= Math.floor(u1 / CELA); i++) for (let j = Math.floor(v0 / CELA); j <= Math.floor(v1 / CELA); j++) {
    const l = z.grid.get(i * 10000 + j);
    if (l) for (const k of l) if (k.zn !== id) { k.zn = id; out.push(k); }
  }
  return out;
}

// ---------- kolizie ----------
const R = 0.35, VYSKA = 1.6, KROK = 0.7;                 // polomer a vyska postavy, na kolko vysoky schod vyjde
const vrch = (k, u, v) => {
  if (k.a === k.b) return k.a;
  const t = k.os === 'u' ? (u - k.u0) / (k.u1 - k.u0) : (v - k.v0) / (k.v1 - k.v0);
  return k.a + (k.b - k.a) * Math.min(1, Math.max(0, t));
};
const spodok = (k, t) => (k.th ? t - k.th : k.y0);

// jaskyna: [lokalne x, z, vzdialenost od osi, bod na osi, polsirka] alebo null mimo nej
function vJaskyni(x, w) {
  const lx = x - jaskyna.X, lz = w - jaskyna.Z;
  if (lz < STROP_OD || lz > KONIEC || Math.abs(lx) > 30) return null;
  const [d, px, pz] = naChodbe(lx, lz);
  return { lx, lz, d, px, pz, w: sirkaJaskyne(lz) };
}

// vyska pochodznej plochy pod postavou (ochodze, schody, mola, strecha jaskyne); -Infinity = nic
export function vyskaPevnosti(x, w, y) {
  const z = blizkaZona(x, w);
  if (!z) return -Infinity;
  let naj = -Infinity;
  const [u, v] = zoSveta(z, x, w);
  for (const k of kvadry(z, u - 0.05, u + 0.05, v - 0.05, v + 0.05)) {
    if (k.vyp || u < k.u0 - 0.04 || u > k.u1 + 0.04 || v < k.v0 - 0.04 || v > k.v1 + 0.04) continue;
    const t = vrch(k, u, v);
    if (y >= t - KROK && t > naj) naj = t;
  }
  if (z === jaskyna) { const j = vJaskyni(x, w); if (j && j.d < j.w + 2 && y >= 11.5) naj = Math.max(naj, 12.2); }
  return naj;
}

// odtlaci postavu zo stien; meni poz.x, poz.z
export function odtlacOdPevnosti(poz) {
  const z = blizkaZona(poz.x, poz.z);
  if (!z) return;
  let [u, v] = zoSveta(z, poz.x, poz.z), posunute = false;
  const blizko = kvadry(z, u - 2, u + 2, v - 2, v + 2);
  for (let kolo = 0; kolo < 2; kolo++) for (const k of blizko) {
    if (k.vyp || u <= k.u0 - R || u >= k.u1 + R || v <= k.v0 - R || v >= k.v1 + R) continue;
    const t = vrch(k, u, v);
    if (poz.y >= t - KROK || poz.y + VYSKA <= spodok(k, t)) continue;
    const l = u - (k.u0 - R), p = k.u1 + R - u, d = v - (k.v0 - R), h = k.v1 + R - v, m = Math.min(l, p, d, h);
    if (m === l) u = k.u0 - R; else if (m === p) u = k.u1 + R; else if (m === d) v = k.v0 - R; else v = k.v1 + R;
    posunute = true;
  }
  if (posunute) [poz.x, , poz.z] = doSveta(z, u, v, 0);
  if (z === jaskyna && poz.y < 5.5) {                     // skalne steny chodby
    const j = vJaskyni(poz.x, poz.z);
    if (j && j.d > j.w - 0.3 && j.d < j.w + 5) {
      const k = (j.w - 0.3) / j.d;
      poz.x = jaskyna.X + j.px + (j.lx - j.px) * k; poz.z = jaskyna.Z + j.pz + (j.lz - j.pz) * k;
    }
  }
}

const jeVBode = (z, u, v, y, zoz) => zoz.some(k => {
  if (u < k.u0 - 0.15 || u > k.u1 + 0.15 || v < k.v0 - 0.15 || v > k.v1 + 0.15) return false;
  const t = vrch(k, u, v);
  return y < t + 0.1 && y > spodok(k, t) - 0.1;
});
// najblizsie kvadre pozdlz usecky (u, v) -> mensi zoznam na krokovanie
function okolo(z, a, b, min = 0) {
  const u0 = Math.min(a[0], b[0]) - 0.5, u1 = Math.max(a[0], b[0]) + 0.5, v0 = Math.min(a[1], b[1]) - 0.5, v1 = Math.max(a[1], b[1]) + 0.5;
  return kvadry(z, u0, u1, v0, v1).filter(k => !k.vyp && k.u1 > u0 && k.u0 < u1 && k.v1 > v0 && k.v0 < v1 && Math.min(k.u1 - k.u0, k.v1 - k.v0) >= min);
}
// kamera: kolko metrov od `ciel` v smere `smer` je volnych
export function vzdialenostKPevnosti(ciel, smer, max) {
  const z = blizkaZona(ciel.x, ciel.z);
  if (!z) return Infinity;
  const a = zoSveta(z, ciel.x, ciel.z), b = zoSveta(z, ciel.x + smer.x * max, ciel.z + smer.z * max);
  const zoz = okolo(z, a, b, 0.3);                       // tenke stlpiky a mreze kameru nezastavia
  for (let d = 0.3; d <= max; d += 0.3) {
    const k = d / max, y = ciel.y + smer.y * d;
    if (jeVBode(z, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, y, zoz)) return d - 0.3;
    if (z === jaskyna) {
      const j = vJaskyni(ciel.x + smer.x * d, ciel.z + smer.z * d);
      if (j && ((j.d < j.w + 2 && y > STROP_Y - 0.4 && y < 12) || (j.d > j.w + 0.3 && j.d < j.w + 5 && y < STROP_Y))) return d - 0.3;
    }
  }
  return Infinity;
}

// vidi bod b z bodu a? (mury a vacsie veci zakryvaju) - pre zrak strazi. a, b = { x, y, z }
export function vidno(a, b) {
  const z = blizkaZona(a.x, a.z);
  if (!z) return true;
  const p = zoSveta(z, a.x, a.z), q = zoSveta(z, b.x, b.z), zoz = okolo(z, p, q, 0.15);
  const n = Math.ceil(Math.hypot(q[0] - p[0], b.y - a.y, q[1] - p[1]) / 0.25);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    if (jeVBode(z, p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, a.y + (b.y - a.y) * k, zoz)) return false;
  }
  return true;
}

// ---------- svetla ----------
const svetla = [];                                       // { x, y, z, r, typ, zona }
for (const z of zony) for (const l of z.L) { const [x, y, w] = doSveta(z, l.u, l.v, l.y); svetla.push({ x, y, z: w, r: l.r, typ: l.typ, zona: z.id }); }

// 0 = tma .. 1 = jasne svetlo (pre zrak strazi): denne svetlo + fakle, lampase a ohniska (mur ich zatieni)
export function svetloV(x, w, y) {
  y ??= Math.max(TY, vyskaPevnosti(x, w, 100)) + 1;
  let v = vJaskyni(x, w) && y < STROP_Y ? 0 : 1 - tmaNoci();
  const bod = { x, y, z: w };
  for (const s of svetla) {
    const d = Math.hypot(s.x - x, s.z - w, (s.y - y) * 0.6);
    if (d >= s.r) continue;
    const sila = Math.min(1, (1 - d / s.r) * 1.6);
    if (sila > v && vidno(s, bod)) v = sila;
  }
  return v;
}

// ---------- stav ----------
const stav = { brana: 'zavreta', branaHp: 100, mreza: false, signal: 'pripraveny', poplach: false, klietky: [false, false, false, false], lodPrec: false };
let scena = null, oznam = () => {}, hracRef = null, terc = null;
let pool = [], mesiac = null, oci = null, plamene, dym, signalSvetlo = null;
const pohyb = {};                                        // pohyblive meshe
const lodK = { u0: LOD.u - 7.4, u1: LOD.u + 7.4, v0: LOD.v - 2.5, v1: LOD.v + 2.5, y0: -2, a: 1.66, b: 1.66 };   // paluba kotviacej lode
const branaD = AI.brana.dvere, branaK = branaD.k;                  // kolizia branu je v plane (otvor v hradbe citadely)
pevnost.K.push(lodK);

const bod = (z, u, v, y) => { const [x, , w] = doSveta(z, u, v, y); return { x, y, z: w }; };
const [dx, dz] = DVERE;
const SU = 237, SV = 0;
const MIESTA = {
  pakaBrany: bod(pevnost, ...AI.pakaBrany), poklop: bod(pevnost, ...AI.poklop), zaPoklopom: bod(pevnost, ...AI.vstupZaPoklopom),
  pakaMreze: bod(jaskyna, PAKA[0], PAKA[1], 0.9), dvere: bod(jaskyna, dx, dz + 3, 0.9), zaDverami: bod(jaskyna, dx, dz + 2, 0.9),
  signal: bod(veza, 0.6, 0.6, 36),
};

// ---------- DATA PRE AI (S4c) ----------
export const PEVNOST = {
  stred: bod(pevnost, SU, SV, TY), nadvorieY: TY, ochodzaY: OY,          // stred = nadvorie Kapitanovho sidla na skale
  get poplach() { return stav.poplach; },
  set poplach(v) { stav.poplach = !!v; },
  brana: {
    ...bod(pevnost, branaD.u, branaD.v, TY), sirka: branaD.dl, paka: MIESTA.pakaBrany,
    get stav() { return stav.brana; },
    otvor() { nastavBranu('otvorena'); }, zavri() { nastavBranu('zavreta'); }, znic() { nastavBranu('znicena'); },
  },
  hliadky: AI.hliadky.map(h => ({ meno: h.meno, body: h.body.map(([u, v, y]) => bod(pevnost, u, v, y)) })),
  straze: [
    ...AI.straze.map(([u, v, y, du, dv]) => ({ ...bod(pevnost, u, v, y), smer: smerZ(pevnost, du, dv), miesto: 'pevnost' })),
    ...veza.plan.straze.map(([u, v, y, s]) => ({ ...bod(veza, u, v, y), smer: s, miesto: 'veza' })),
    ...jaskyna.plan.straze.map(([u, v, y, s]) => ({ ...bod(jaskyna, u, v, y), smer: s, miesto: 'jaskyna' })),
  ],
  postele: AI.postele.map(([u, v, y]) => bod(pevnost, u, v, y)),
  dela: pevnost.plan.dela.map(([u, v, y, ry]) => {
    const du = Math.sin(ry), dv = Math.cos(ry);
    return { ...bod(pevnost, u, v, y), ustie: bod(pevnost, u + du * 1.3, v + dv * 1.3, y + 0.78), smer: smerZ(pevnost, du, dv), rozsah: 0.62,
      obsluha: bod(pevnost, u - du * 1.15, v - dv * 1.15, y) };
  }),
  lod: {
    ...bod(pevnost, LOD.u, LOD.v, 0), smer: smerZ(pevnost, -1, 0), mostik: bod(pevnost, LOD.u, -5.3, 1.8), kormidlo: bod(pevnost, LOD.u + 6.75, LOD.v, 1.62),
    lana: AI.lana.map(([u, v, y]) => bod(pevnost, u, v, y)),          // 2 laná: odviazať (E) pri móle
    kotva: bod(pevnost, ...AI.kotva),                                   // kotva na prove lode: zdvihnúť (E)
    vyplavanie: [...AI.vyplavanie.map(([u, v]) => { const [x, , w] = doSveta(pevnost, u, v, 0); return { x, z: w }; }),
      ...OSTROV.cierny_zub.def.pevnost.vjazd.slice(0, -1).reverse().map(([x, w]) => ({ x: OSTROV.cierny_zub.x + x, z: OSTROV.cierny_zub.z + w }))],
    model: null,
    get prec() { return stav.lodPrec; },
    // S4c: ked hrac lod ukradne, staticky model zmizne (namiesto neho sa vytvori jazdiaca lod 'piratska')
    odstran(uzly = []) { stav.lodPrec = true; lodK.vyp = true; if (this.model) this.model.visible = false; for (const u of uzly) if (u.lodPevnosti) u.zniceny = true; },
  },
  klietky: pevnost.plan.klietky.map((k, i) => ({
    ...bod(pevnost, k.u, k.v, k.y), dvere: bod(pevnost, k.dvereBod[0], k.dvereBod[1], k.y),    // dvere = miesto pred zámkom (vonku)
    get otvorena() { return stav.klietky[i]; },
    otvor() { stav.klietky[i] = true; najdiDvere('vazenie_cela' + (i + 1))?.otvor(); },
  })),
  kapitan: { ...bod(pevnost, AI.kapitan[0], AI.kapitan[1], AI.kapitan[2]), smer: smerZ(pevnost, AI.kapitan[3], AI.kapitan[4]) },
  budovy_zona: BUDOVY.map(b => ({ id: b.id, x: b.x, y: padY(b.id), z: b.z, rot: b.rot })),
  budovy: BUDOVY.map(b => ({ id: b.id, ...bod(pevnost, b.x, b.z, b.y), rot: b.rot })),
  signal: {
    ...MIESTA.signal,
    get stav() { return stav.signal; },                  // 'pripraveny' | 'hori' | 'zhodeny'
    zapal() { if (stav.signal !== 'pripraveny') return false; stav.signal = 'hori'; stav.poplach = true; return true; },
    uhas() { if (stav.signal === 'hori') stav.signal = 'pripraveny'; },
    zhod() { stav.signal = 'zhodeny'; if (pohyb.kos) pohyb.kos.visible = false; veza.plan.kos.vyp = true; },
  },
  tajneDvere: {
    jaskyna: MIESTA.dvere, pevnost: MIESTA.poklop, paka: MIESTA.pakaMreze,
    get otvorene() { return stav.mreza; },
    otvor() { otvorMrezu(true); },
  },
  svetla,
  domy: AI.domy, kluce: AI.kluce.map(k => ({ meno: k.meno, ...bod(pevnost, k.u, k.v, k.y), kde: k.kde })),
  get dvere() { return DVERE_API; },
  ukryty: zony.flatMap(z => (z.plan.ukryty || []).map(([u, v, y]) => bod(z, u, v, y))),
  truhly: pevnost.plan.truhly.map(([u, v, y]) => bod(pevnost, u, v, y)),
  // po porazke krakena: priatelsky pristav
  pristav: Object.fromEntries(Object.entries(AI.pristav).map(([k, [u, v, y]]) => [k, bod(pevnost, u, v, y)])),
  // --- nove (osada z vrakov) ---
  uzly: Object.fromEntries(Object.entries(AI.uzly).map(([zona, l]) => [zona, l.map(([u, v, y]) => bod(zona === 'pevnost' ? pevnost : zona === 'veza' ? veza : jaskyna, u, v, y))])),
  hrany: AI.hrany,                                         // [[i, j]] indexy do uzly[zona]; navrh, AI si ich overi priechodne()
  uzlyMena: AI.uzlyMena,                                   // meno uzla -> index v uzly.pevnost
  miesta: AI.miesta.map(m => ({ typ: m.typ, ...bod(pevnost, m.u, m.v, m.y), smer: smerZ(pevnost, m.smer[0], m.smer[1]) })),
  zbrojnica: { ...bod(pevnost, AI.zbrojnica.u, AI.zbrojnica.v, AI.zbrojnica.y), stojany: AI.zbrojnica.stojany.map(s => ({ ...bod(pevnost, s.u, s.v, s.y), zbran: s.zbran })) },
  get pocty() {                                             // prehlad pre konzolu hra.pevnost().pocty
    const typy = {}; for (const m of this.miesta) typy[m.typ] = (typy[m.typ] || 0) + 1;
    return { miesta: this.miesta.length, miestaTypy: typy, uzly: this.uzly.pevnost.length, hrany: this.hrany.pevnost.length, straze: this.straze.length, postele: this.postele.length,
      dela: this.dela.length, klietky: this.klietky.length, stojany: this.zbrojnica.stojany.length, truhly: this.truhly.length, ukryty: this.ukryty.length, svetla: this.svetla.length, K: pevnost.K.length, D: pevnost.D.length };
  },
  svetloV, vidno,
};

function nastavBranu(s) {
  if (stav.brana === 'znicena') return;
  stav.brana = s;
  branaK.vyp = s !== 'zavreta';
  if (s === 'zavreta') stav.branaHp = 100;
  if (terc && s !== 'zavreta') { odoberTerc(terc); terc = null; }
  if (!terc && s === 'zavreta') pridajBranu();
  if (s === 'znicena' && pohyb.kridla) pohyb.kridla.forEach(k => (k.visible = false));
}
function pridajBranu() {
  const [x, , w] = doSveta(pevnost, branaD.u, branaD.v, 0);
  terc = pridajTerc({
    poloha: new THREE.Vector3(x, TY + 2.2, w), polomer: 3.4, vlastnik: 'pevnost',
    zasah(dmg) {
      stav.branaHp -= dmg;
      vybuchDreva(this.poloha, 1.2);
      if (stav.branaHp <= 0) { nastavBranu('znicena'); vybuchDreva(this.poloha, 3); oznam('Brána pevnosti sa rozletela na triesky!'); }
      else oznam(`Brána praská (${Math.max(0, Math.round(stav.branaHp))} %)`);
    },
  });
}
function otvorMrezu(v) { stav.mreza = v; jaskyna.plan.mreza.vyp = v; }

// ---------- stavba 3D (az ked sa hrac priblizi) ----------
function textSvetiel(z) {                                // ziariace body plamenov (vidno ich aj z dialky) = 1 draw call
  const poz = [], far = [], c = new THREE.Color();
  for (const l of z.L) {
    c.set(l.typ === 'lampas' ? 0xffc060 : 0xff8428);
    poz.push(l.u, l.y + (l.typ === 'ohen' ? -0.4 : 0), l.v); far.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(far, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.1, map: MAPA_KRUH, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.material.color.setScalar(2.2);
  return m;
}

// zluci vsetky meshe skupiny, ktore maju rovnaky material (menej "draw calls")
function zlucPodlaMaterialu(skupina) {
  skupina.updateMatrixWorld(true);
  const podla = new Map(), stare = [];
  skupina.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || !o.visible) return;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    for (const meno of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(meno)) g.deleteAttribute(meno);
    const kluc = o.material.uuid + Object.keys(g.attributes).sort().join();
    if (!podla.has(kluc)) podla.set(kluc, { mat: o.material, geo: [] });
    podla.get(kluc).geo.push(g); stare.push(o);
  });
  for (const o of stare) o.removeFromParent();
  for (const { mat, geo } of podla.values()) {
    const g = mergeGeometries(geo);
    if (!g) continue;
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    skupina.add(m);
  }
}

// Modely budov z Blenderu (modely/osada/budovy.glb, popis v budovy.json). Dvere/poklopy/branu/zeriav kreslime sami (osada_dvere.js), preto ich z modelu vyhodime.
// POZOR: dvere v modeli O2 nesedia presne s kolizami z osada_stavby.js - preto je to zatial len volitelne (?osadaGlb).
async function nacitajBudovyGlb(g) {
  try {
    const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
    const gl = await new GLTFLoader().setDRACOLoader(draco).loadAsync(new URL('../modely/osada/budovy.glb', import.meta.url).href);
    const pohybliveMeno = /_dvere_|_mreza_|_poklop|_brana|_bremeno|_rameno/;
    // podlahy lezia len ~1 cm nad terenom a ten ma polygonOffset -2 (svet.js) -> prebijal ich; budovy (aj _lod1) preto posunieme o kus viac
    gl.scene.traverse(o => { if (o.isMesh) Object.assign(o.material, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); });
    for (const b of PEVNOST.budovy_zona) {
      const src = ZMENA.includes(b.id) ? gl.scene.getObjectByName(b.id) : null;
      if (!src) continue;
      const kopia = src.clone(true), vyhod = [];
      kopia.traverse(o => { if (pohybliveMeno.test(o.name)) vyhod.push(o); });
      vyhod.forEach(o => o.parent?.remove(o));
      const lod = gl.scene.getObjectByName(b.id + '_lod1')?.clone(true);        // ~20 % trojuholnikov, kresli sa z dialky
      if (lod) { lod.position.set(b.x, b.y, b.z); lod.rotation.y = b.rot; lod.visible = false; g.add(lod); (pohyb.budovyLod ||= []).push({ hi: kopia, lo: lod, x: b.x, z: b.z }); }
      kopia.position.set(b.x, b.y, b.z); kopia.rotation.y = b.rot; g.add(kopia);
    }
  } catch (e) { console.warn('Osada: budovy.glb sa nenacitalo, ostavaju sive boxy', e.message); }
}

// Drevený fort (citadela) z Blenderu: modely/osada/fort.glb (nastroje/blender/osada_fort.py). Sivé boxy citadely sa pri ňom nekreslia.
async function nacitajFortGlb(g) {
  try {
    const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
    const gl = await new GLTFLoader().setDRACOLoader(draco).loadAsync(new URL('../modely/osada/fort.glb', import.meta.url).href);
    const b = PEVNOST.budovy_zona.find(x => x.id === 'citadela'), hi = gl.scene.getObjectByName('fort'), lo = gl.scene.getObjectByName('fort_lod1');
    if (!b || !hi) return;
    for (const o of [hi, lo]) if (o) { o.position.set(b.x, b.y, b.z); o.rotation.y = b.rot; o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); g.add(o); }
    if (lo) { lo.visible = false; (pohyb.budovyLod ||= []).push({ hi, lo, x: b.x, z: b.z, r: 140 }); }
  } catch (e) { console.warn('Osada: fort.glb sa nenacitalo', e.message); }
}

function postav(z) {
  const g = new THREE.Group();
  g.position.set(z.X, 0, z.Z); g.rotation.y = z.a;
  const pridaj = (m, u, v, y, ry = 0) => { m.position.set(u, y, v); m.rotation.y = ry; g.add(m); return m; };
  let staticke = z.D;
  const glbOsada = z === pevnost && OSADA_Z_MODELU;   // volitelne: modely budov z Blenderu (O2) namiesto sivych boxov
  if (glbOsada) { const mimo = new Set(ZMENA); if (FORT_Z_MODELU) mimo.add('citadela'); staticke = z.D.filter(d => !mimo.has(d[11])); nacitajBudovyGlb(g); if (FORT_Z_MODELU) nacitajFortGlb(g); }
  if (z === veza) {                                      // signalny kos je zvlast (da sa zhodit)
    staticke = z.D.filter(d => d[0] !== 'kos');
    pohyb.kos = pridaj(dielec('kos'), 0.6, 0.6, 36);
    pohyb.kos.visible = stav.signal !== 'zhodeny';
  }
  const kusy = new Map();                                // delime na kusy 70 m (orezavanie mimo pohladu)
  for (const d of staticke) { const kl = Math.floor(d[1] / 70) + ',' + Math.floor(d[2] / 70); (kusy.get(kl) || kusy.set(kl, []).get(kl)).push(d); }
  for (const l of kusy.values()) g.add(zluc(l));
  z.zeravie = textSvetiel(z); g.add(z.zeravie);
  if (z === pevnost) {
    const d = branaD, hx = d.dl / 2, dxw = Math.cos(d.ry) * d.dl, dzw = -Math.sin(d.ry) * d.dl;      // dve kridla: pant + druhy koniec
    const kr = [pridaj(dielec('brana_kridlo'), d.pant[0], d.pant[1], TY, d.ry), pridaj(dielec('brana_kridlo'), d.pant[0] + dxw, d.pant[1] + dzw, TY, d.ry + Math.PI)];
    kr.forEach(k => (k.scale.x = hx / 4));
    pohyb.kridla = kr;
    if (stav.brana === 'znicena') kr.forEach(k => (k.visible = false));
    else if (stav.brana === 'otvorena') { kr[0].rotation.y = d.ry + d.otv * 1.75; kr[1].rotation.y = d.ry + Math.PI - d.otv * 1.75; }
    if (!OSADA_Z_MODELU && pevnost.plan.nab.length) g.add(zluc(pevnost.plan.nab.map(([m, u, v, y, ry]) => [m, u, v, y, ry, 1, 1, 1, 0xffffff, 0, 0])));      // nabytok (nahradny, kym nie su rekvizity z O3)
    postavDvere(g);
    pohyb.pakaBrany = pridaj(dielec('paka'), AI.pakaBrany[0], AI.pakaBrany[1], TY + 0.45);
    // kotviaca piratska lod so zvinutymi plachtami
    const lod = new THREE.Group(), m = postavPirata(PIRAT);
    lod.add(...m.objekty);
    for (let i = 0; i < 40; i++) m.animujPlachty(0.1, 0, 0, { uhlRych: 0 });
    zlucPodlaMaterialu(lod);                             // stoji na mieste: stovky dielov -> par meshov
    pridaj(lod, LOD.u, LOD.v, 0, Math.PI / 2);          // predok lode (-z) mieri na zapad (-u), k vjazdu do zatoky
    lod.visible = !stav.lodPrec;
    PEVNOST.lod.model = lod;
  }
  if (z === jaskyna) {
    pohyb.mreza = pridaj(dielec('mreza'), dx, dz - 0.07, stav.mreza ? 4.2 : 0.9);
    pohyb.pakaMreze = pridaj(dielec('paka'), PAKA[0], PAKA[1], 1.35);
  }
  z.skupina = g; g.userData.cast = 'osada';
  scena.add(g);
}

// ---------- hlavna slucka ----------
export function initPevnost(s, o) {
  scena = s; oznam = o.oznam; hracRef = o.hrac;
  // staly pocet svetiel (intenzita 0 = vypnute) -> shadery sa neprekompiluvaju
  for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xff9a40, 0, 16, 1.4); scena.add(l); pool.push(l); }
  oci = new THREE.PointLight(0x8aa0b8, 0, 13, 1.1); scena.add(oci);
  mesiac = new THREE.HemisphereLight(0x93b0e8, 0x7a6450, 0); scena.add(mesiac);
  signalSvetlo = new THREE.PointLight(0xff7a20, 0, 90, 1.4); scena.add(signalSvetlo);
  plamene = vytvorCastice(scena, { pocet: 420, velkost: 0.4, aditivne: true, vrstva: 0, jas: 2.2 });
  dym = vytvorCastice(scena, { pocet: 200, velkost: 1.6, vrstva: 0, nepriehladnost: 0.25 });
  pridajBranu();
  const [OX, OZ] = [pevnost.X, pevnost.Z];
  initDvere({ zona: pevnost, hrac: hracRef, oznam, plan: { dvere: pevnost.plan.dvere, kluce: pevnost.plan.kluce, prechody: pevnost.plan.prechody, zeriav: pevnost.plan.zeriav, doSveta: (u, v, y) => doSveta(pevnost, u, v, y) },
    doSveta: (u, v, y) => doSveta(pevnost, u, v, y), zoSveta: (x, w) => zoSveta(pevnost, x, w), prejdi: (c, h) => prejdi(bod(pevnost, c.u, c.v, c.y), h) });
  void OX; void OZ;
}

let casPlamena = 0;
const blizke = [];
function plamen(x, y, w, sirka, sila, pocet) {
  for (let i = 0; i < pocet; i++) {
    plamene.vypust(x + (Math.random() - 0.5) * sirka, y + Math.random() * 0.15, w + (Math.random() - 0.5) * sirka,
      (Math.random() - 0.5) * 0.25, 0.5 + Math.random() * sila, (Math.random() - 0.5) * 0.25, Math.random() < 0.35 ? 0xffc83a : 0xff6a12, 0.25 + Math.random() * 0.4, -0.6);
  }
}

let bolDnu = false;
// `pesi` = hrac chodi pesky (moze pouzivat E); vrati text napovedy alebo null
export function aktualizujPevnost(dt, cas, { stred, pesi }) {
  let niekde = false;
  for (const z of zony) {
    const d = Math.hypot(stred.x - z.X, stred.z - z.Z);
    if (!z.skupina && d < 900) postav(z);
    if (z.skupina) { z.skupina.visible = d < 1300; niekde ||= d < 400; }
  }
  // uloha v Denniku: hrac pesky na nadvori za hradbami (raz za hru, pocitadlo v ulohy.js)
  if (pesi && !bolDnu && stred.y > TY - 1.5 && Math.hypot(stred.x - PEVNOST.stred.x, stred.z - PEVNOST.stred.z) < 30) {
    bolDnu = true; dispatchEvent(new CustomEvent('lov', { detail: { typ: 'pevnost', id: 'dnu' } }));
  }
  const tma = Math.max(tmaNoci(), vJaskyni(stred.x, stred.z) ? 0.9 : 0);
  // ziariace body: cez den takmer nevidno
  for (const z of zony) if (z.zeravie) z.zeravie.material.opacity = z === jaskyna ? 0.85 : 0.12 + 0.75 * tmaNoci();
  // 6 skutocnych svetiel dostanu najblizsie fakle
  blizke.length = 0;
  if (niekde) for (const s of svetla) { s.d = Math.hypot(s.x - stred.x, s.z - stred.z, (s.y - stred.y) * 1.5); if (s.d < 70) blizke.push(s); }
  blizke.sort((a, b) => a.d - b.d);
  pool.forEach((l, i) => {
    const s = blizke[i];
    if (!s) { l.intensity = 0; return; }
    l.position.set(s.x, s.y + 0.25, s.z);
    l.distance = s.r * 2.4;
    l.color.setHex(s.typ === 'lampas' ? 0xffb35a : 0xff8a2e);
    const mih = 0.88 + 0.12 * Math.sin(cas * 9 + s.x * 3) * Math.sin(cas * 13 + s.z);
    l.intensity = s.r * 11 * mih * (0.1 + 0.9 * tma) * smooth(70, 50, s.d);
  });
  casPlamena += dt;
  while (casPlamena > 0.05) {
    casPlamena -= 0.05;
    for (let i = 0; i < Math.min(blizke.length, 9); i++) {
      const s = blizke[i];
      if (s.typ === 'fakla') plamen(s.x, s.y - 0.12, s.z, 0.2, 0.7, 2);
      else if (s.typ === 'ohen') { plamen(s.x, s.y - 0.75, s.z, 0.8, 1.4, 6); if (Math.random() < 0.15) dym.vypust(s.x, s.y + 0.6, s.z, 0.2, 0.9, 0.1, 0x555050, 3.5, -0.1); }
    }
    if (stav.signal === 'hori') {
      const s = MIESTA.signal;
      plamen(s.x, s.y + 2, s.z, 1.4, 4, 9);
      dym.vypust(s.x + Math.random() - 0.5, s.y + 5, s.z, 0.8, 3, 0.3, 0x2a2624, 6, -0.3);
    }
  }
  plamene.aktualizuj(dt); dym.aktualizuj(dt);
  signalSvetlo.position.set(MIESTA.signal.x, MIESTA.signal.y + 3.2, MIESTA.signal.z);
  signalSvetlo.intensity = stav.signal === 'hori' ? 260 * (0.85 + 0.15 * Math.sin(cas * 11)) : 0;

  // pohyblive diely
  if (pohyb.kridla && stav.brana !== 'znicena') {
    const u = stav.brana === 'otvorena' ? 1.75 : 0, d = branaD;
    pohyb.kridla[0].rotation.y = THREE.MathUtils.damp(pohyb.kridla[0].rotation.y, d.ry + d.otv * u, 3, dt);
    pohyb.kridla[1].rotation.y = THREE.MathUtils.damp(pohyb.kridla[1].rotation.y, d.ry + Math.PI - d.otv * u, 3, dt);
    pohyb.pakaBrany.rotation.x = THREE.MathUtils.damp(pohyb.pakaBrany.rotation.x, u ? 0.7 : -0.7, 8, dt);
  }
  aktualizujDvere(dt, cas);
  if (pohyb.budovyLod?.length) {                                         // blízko = plný model, ďaleko = lod1 (menej trojuholníkov)
    const [pu, pv] = zoSveta(pevnost, hracRef.poz.x, hracRef.poz.z);
    for (const o of pohyb.budovyLod) { const blizko = Math.hypot(pu - o.x, pv - o.z) < (o.r || 75); o.hi.visible = blizko; o.lo.visible = !blizko; }
  }
  if (pohyb.mreza) {
    pohyb.mreza.position.y = THREE.MathUtils.damp(pohyb.mreza.position.y, stav.mreza ? 4.2 : 0.9, 1.6, dt);
    pohyb.pakaMreze.rotation.x = THREE.MathUtils.damp(pohyb.pakaMreze.rotation.x, stav.mreza ? 0.7 : -0.7, 8, dt);
  }
  if (PEVNOST.lod.model && !stav.lodPrec) {
    PEVNOST.lod.model.position.y = Math.sin(cas * 0.9) * 0.07;
    PEVNOST.lod.model.rotation.z = Math.sin(cas * 0.7) * 0.012;
  }
  return pesi ? akcie() : null;
}

const pri = (m, d = 2.2) => Math.hypot(hracRef.poz.x - m.x, hracRef.poz.z - m.z) < d && Math.abs(hracRef.poz.y - m.y) < 1.8;
function akcie() {
  const dv = akcieDvere();
  if (dv) return dv;
  let p = null;
  if (pri(MIESTA.pakaBrany) && stav.brana !== 'znicena') p = stav.brana === 'zavreta'
    ? { text: 'otvoriť bránu', akcia: () => { nastavBranu('otvorena'); oznam('Reťaze zarachotili – brána sa otvára'); } }
    : { text: 'zavrieť bránu', akcia: () => nastavBranu('zavreta') };
  else if (pri(MIESTA.pakaMreze)) p = { text: stav.mreza ? 'spustiť mrežu' : 'potiahnuť páku (mreža)', akcia: () => { otvorMrezu(!stav.mreza); if (stav.mreza) oznam('Niekde vzadu zaškrípala mreža'); } };
  else if (pri(MIESTA.dvere, 2.4) && stav.mreza) p = { text: 'prejsť chodbou pod morom do pevnosti', akcia: () => prejdi(MIESTA.zaPoklopom, 'Vyliezaš poklopom v kôlni. Si vnútri pevnosti.') };
  else if (pri({ x: MIESTA.dvere.x, y: 0.9, z: MIESTA.dvere.z - 5 }, 2) && !stav.mreza) p = { text: null, popis: 'Mreža je spustená. Niekde v sklade musí byť páka.' };
  else if (pri(MIESTA.poklop)) p = { text: 'zísť poklopom do chodby pod morom', akcia: () => { otvorMrezu(true); prejdi(MIESTA.zaDverami, 'Chodba ťa vyviedla do Pašeráckej jaskyne. Mrežu si otvoril zvnútra.'); } };
  else if (pri(MIESTA.signal, 2.8) && stav.signal !== 'zhodeny') p = { text: 'zhodiť signálny kôš do mora', akcia: () => { PEVNOST.signal.zhod(); oznam('Kôš letí dolu. Strážna veža už pevnosť nevaruje.'); } };
  else if (PEVNOST.klietky.some(k => !k.otvorena && pri(k.dvere, 1.8))) p = { text: null, popis: 'Zamknuté. Kľúč nosí pri sebe kapitán.' };
  if (!p) return null;
  if (!p.text) return p.popis;
  if (stlacene('KeyE')) { spotrebuj('KeyE'); p.akcia(); return null; }
  return `<kbd>E</kbd> ${p.text}`;
}

// prechod pod morom: kratke stmavenie a presun
let clona = null;
function prejdi(ciel, hlaska) {
  if (!clona) {
    clona = document.createElement('div');
    clona.style.cssText = 'position:fixed;inset:0;background:#02060a;opacity:0;pointer-events:none;transition:opacity .5s;z-index:50';
    document.body.appendChild(clona);
  }
  clona.style.transition = 'none'; clona.style.opacity = 1;
  hracRef.poz.set(ciel.x, ciel.y + 0.2, ciel.z);
  hracRef.rych?.set(0, 0, 0);
  setTimeout(() => { clona.style.transition = 'opacity .9s'; clona.style.opacity = 0; oznam(hlaska); }, 450);
}

// tma v jaskyni (volat po pocasi, rovnako ako hororova zona)
const TMA = new THREE.Color(0x05080b);
export function atmosferaPevnosti({ scena: s, kamera, g, stred, podVodou }) {
  const j = vJaskyni(kamera.position.x, kamera.position.z);
  const k = j && j.d < j.w + 1 && kamera.position.y < STROP_Y + 0.5 ? smooth(STROP_OD, STROP_OD + 14, j.lz) : 0;
  oci.intensity = 4.5 * k;
  oci.position.set(stred.x, stred.y + 2.2, stred.z);
  // mesacny svit pri stavbach: v noci musi byt vidno obrysy hradieb (aj za novu)
  const z = blizkaZona(stred.x, stred.z);
  mesiac.intensity = z ? 2.4 * tmaNoci() * (1 - k) * smooth(z.dosah || DOSAH_ZONY, (z.dosah || DOSAH_ZONY) - 85, Math.hypot(stred.x - z.X, stred.z - z.Z)) : 0;
  if (!k) return;
  g.hemi.intensity = THREE.MathUtils.lerp(g.hemi.intensity, 0.3, k);
  g.slnko.intensity *= 1 - k;
  if (!podVodou) {
    s.fog.color.lerp(TMA, k);
    s.fog.near = THREE.MathUtils.lerp(s.fog.near, 8, k);
    s.fog.far = THREE.MathUtils.lerp(s.fog.far, 60, k);
  }
}

// ---------- ukladanie ----------
export const ulozPevnost = () => ({ brana: stav.brana, mreza: stav.mreza, signal: stav.signal === 'zhodeny' ? 'zhodeny' : 'pripraveny', klietky: stav.klietky, lodPrec: stav.lodPrec, dvere: ulozDvere() });
export function nacitajPevnost(u) {
  if (!u) return;
  nastavBranu(u.brana || 'zavreta');
  otvorMrezu(!!u.mreza);
  if (u.signal === 'zhodeny') PEVNOST.signal.zhod();
  (u.klietky || []).forEach((v, i) => v && PEVNOST.klietky[i].otvor());
  if (u.lodPrec) PEVNOST.lod.odstran();
  nacitajDvere(u.dvere);
}

// je bod (nohy hráča) pod strechou niektorej budovy osady? (dážď, chlad – main.js); terasy, móla a plošiny veží nie
const BEZ_STRECHY = new Set(['bateria', 'molo', 'zeriav', 'studna', 'citadela']);
export function podStrechouOsady({ x, y, z }) {
  if (Math.hypot(x - PEVNOST.stred.x, z - PEVNOST.stred.z) > 460) return false;
  for (const b of PEVNOST.budovy) {
    const r = ROZMERY_OSADY[b.id];
    if (!r || BEZ_STRECHY.has(b.id) || y < b.y - 4 || y > b.y + r[2] - 2.6) continue;
    const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
    if (Math.abs(dx * c - dz * s) < r[0] / 2 && Math.abs(dx * s + dz * c) < r[1] / 2) return true;
  }
  return false;
}
