// Harpuna na lane: hadze sa cez strely.js (typ 'harpuna', obsah/harpuna_obsah.js); tento modul kresli lano a robi fyziku.
//  - pocas letu lano "vyviha" za harpunou (max. MAX m); po zapichnuti sa napne
//  - ciel = ryba/korist, zralok, sud/drevo (lov_more.js), zviera, alebo "pevny bod" (zem, strom, dno)
//  - lave tlacidlo drzane = navijanie: lahky ciel pritiahne, pevny bod pritiahne kanoe, tazky ciel (zralok) tiahne kanoe
//  - lano je pruzina: napatie = o kolko je dlhsie nez dovolena dlzka; pri velkom napati sa pretrhne
//  - dotiahnuty ciel sa vylovi do batohu, harpuna sa vrati do rúk; pustena harpuna sa da pritiahnut lanom
// Volat: initHarpunu(scena, sluzby) raz, pripojLano(v) po vyhodeni, aktualizujHarpunu() kazdy snimok PO more.js.
import * as THREE from 'three';
import { klavesy, stlacene } from './vstup.js';
import { vyskaTerenu } from './svet.js';
import { vyskaVody } from './ocean.js';
import { vytvorCastice } from './castice.js';
import { zvuky } from './zvuk.js';
import { mieriSa, zoberLeziace } from './strely.js';
import * as Lov from './lov_more.js';
import './obsah/harpuna_obsah.js';

const V3 = THREE.Vector3;
const MAX = 42, MIN_L = 1.8, NAVIJANIE = 3.4, TUHOST = 7, PRETRHNUTIE = 5, SEGMENTOV = 26;
const HMOTNOST_LODE = { kanoe: 1, pretekove: 0.8, barza: 3, katamaran: 2.2 };
const R = (a = 1) => (Math.random() - 0.5) * 2 * a;

let S = null, lano = null, rope = null, castice = null, posledne = null;
const A = new V3(), B = new V3(), dir = new V3(), p1 = new V3(), p2 = new V3(), up = new V3(0, 1, 0), mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new V3();

export function initHarpunu(scena, sluzby) {
  S = { scena, ...sluzby };
  rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5), new THREE.MeshStandardMaterial({ color: 0xc9a36a, roughness: 0.9 }), SEGMENTOV);
  rope.frustumCulled = false; rope.visible = false; rope.castShadow = false;
  scena.add(rope);
  castice = vytvorCastice(scena, { pocet: 120, velkost: 0.12 });
}

export const harpunaTaha = () => !!lano;
export function napovedaHarpuny() {
  if (!lano) return '';
  return lano.v.stav === 'leti' ? '' : '<kbd>drž ľavé</kbd> navíjať lano · <kbd>X</kbd> pustiť lano';
}

// strely.js hodil harpunu: v je projektil (v.poz, v.stav, v.cielMora, v.slot, v.g)
export function pripojLano(v) {
  if (lano) pusti(false);
  lano = { v, L: 4, ciel: null, vc: 0, skub: 1.5, pretrh: 0, cvak: 0, vrz: 0, napatie: 0 };
  zvuky.harpunaVystrel();
}

// lano sa pusti (harpuna ostane, kde je); pretrhnute = true -> zvuk a hlaska
function pusti(pretrhnute, text) {
  if (!lano) return;
  if (lano.ciel) Lov.uvolni(lano.ciel);
  if (pretrhnute) {
    zvuky.lanoPretrhne();
    if (text) S.oznam(text);
    const v = lano.v;
    if (v.stav === 'pichnute' && lano.ciel) odpadni(v);
  }
  lano = null;
}
function odpadni(v) {                                      // harpuna uz nic nedrzi: spadne a lezi na dne / zemi
  v.stav = 'leti'; v.vek = 0.05; v.cielMora = null; v.zasiahol = true; v.zlomSkusene = true; v.uzol = null; v.naZemi = false; v.voVode = false;
  v.rych.set(R(0.5), -1, R(0.5));
}

function kotva(vKanoe) {                                    // odkial lano vychadza: z ruky / z kanoe
  const h = S.hrac.poz;
  return A.set(h.x, h.y + (vKanoe ? 0.95 : 1.3), h.z);
}

function nakresliLano(slack, napnute, cas) {
  const d = A.distanceTo(B), s = napnute ? 0 : Math.min(3, Math.max(slack, d * 0.06));
  const sag = s > 0.01 ? Math.min(2.8, 0.55 * Math.sqrt(s * Math.max(d, 1))) : 0;
  const kmit = napnute ? 0.025 * Math.min(1, lano.napatie / 2) : 0;
  for (let i = 0; i < SEGMENTOV; i++) {
    for (const [t, out] of [[i / SEGMENTOV, p1], [(i + 1) / SEGMENTOV, p2]]) {
      out.lerpVectors(A, B, t);
      out.y -= sag * 4 * t * (1 - t);
      out.y += Math.sin(cas * 40 + t * 18) * kmit * Math.sin(Math.PI * t);
      out.y = Math.max(out.y, vyskaVody(out.x, out.z, cas) + 0.04 * (1 - Math.abs(2 * t - 1)));
    }
    dir.subVectors(p2, p1);
    const l = Math.max(dir.length(), 1e-4);
    qt.setFromUnitVectors(up, dir.divideScalar(l));
    mt.compose(sc.copy(p1).add(p2).multiplyScalar(0.5), qt, new V3(1, l * 1.02, 1));
    rope.setMatrixAt(i, mt);
  }
  rope.instanceMatrix.needsUpdate = true;
  rope.visible = true;
}

function striekanie(p, n, farby) {
  for (let i = 0; i < n; i++) castice.vypust(p.x + R(0.2), p.y + 0.05, p.z + R(0.2), R(2), 1.5 + Math.random() * 3, R(2), farby[i % farby.length], 0.5 + Math.random() * 0.4, 12);
}

// kazdy snimok po more.js; ctx = { vKanoe, kanoe }
export function aktualizujHarpunu(dt, cas, { vKanoe, kanoe }) {
  castice.aktualizuj(dt);
  if (!lano) { rope.visible = false; return; }
  const v = lano.v;
  if (v.stav === 'prec') { lano = null; rope.visible = false; return; }     // harpunu niekto zobral (E) alebo zmizla
  if (stlacene('KeyX')) { S.oznam('Lano pustené'); pusti(false); if (v.stav === 'pichnute' && lano === null && v.cielMora) odpadni(v); rope.visible = false; return; }
  kotva(vKanoe);
  const L = lano;

  // --- ciel: strely.js zapichol harpunu do niecoho na mori ---
  if (!L.ciel && v.cielMora) { L.ciel = v.cielMora; L.L = Math.max(MIN_L, Math.min(MAX, A.distanceTo(Lov.poloha(L.ciel, B)))); L.napatie = 0; Lov.drzSa(L.ciel); }
  if (L.ciel) {
    if (!Lov.jePlatny(L.ciel)) { L.ciel = null; v.cielMora = null; if (v.stav === 'pichnute') odpadni(v); }
    else if (v.stav === 'pichnute') { Lov.poloha(L.ciel, v.poz); v.g.position.copy(v.poz); Lov.drzSa(L.ciel); }
  }
  B.copy(v.poz);
  const dx = B.x - A.x, dz = B.z - A.z, dh = Math.hypot(dx, dz) || 1e-3, d = A.distanceTo(B);
  const smerX = dx / dh, smerZ = dz / dh;

  // --- let: lano sa vyviha, na konci sa harpuna zastavi ---
  if (v.stav === 'leti') {
    L.L = Math.min(d, MAX);
    if (d > MAX) { v.poz.copy(A).addScaledVector(B.sub(A).normalize(), MAX); v.rych.multiplyScalar(0.3); v.g.position.copy(v.poz); }
    nakresliLano(0, false, cas);
    return;
  }

  // --- co je na konci lana ---
  const ciel = L.ciel;
  const pevny = !ciel && v.stav === 'pichnute' && vKanoe;      // zapichnuta v zemi / strome: tiahne kanoe k sebe
  const lahky = !ciel && !pevny;                                // lezi / z brehu sa vytrhne a pritiahne sa k tebe
  const mLod = vKanoe ? (HMOTNOST_LODE[kanoe.druh] ?? 1) : Infinity;
  const mCiel = ciel ? Lov.HMOTNOST[ciel.druh] : pevny ? Infinity : 0.05;

  // navijanie: pri silno napnutom lane sa nenavija (najprv pockaj, kym ciel unavi)
  const navija = klavesy.has('Mys0') && !mieriSa();
  let e = d - L.L;
  if (navija && e < 2.2) { L.L = Math.max(MIN_L, L.L - NAVIJANIE * dt); e = d - L.L; }

  L.napatie = Math.max(0, e);
  if (e > 0.02) {
    const F = TUHOST * e;
    if (vKanoe && mLod > 0) { kanoe.rych.x += smerX * (F / mLod) * dt; kanoe.rych.y += smerZ * (F / mLod) * dt; }    // loď ide k cielu
    if (lahky) {                                              // harpuna sa vlecie po zemi / dne k tebe
      const k = Math.min(e, 9 * dt);
      v.poz.x -= smerX * k; v.poz.z -= smerZ * k;
      const dno = vyskaTerenu(v.poz.x, v.poz.z);
      v.poz.y = Math.max(dno + 0.05, Math.min(v.poz.y, vyskaVody(v.poz.x, v.poz.z, cas)));
      v.stav = 'lezi'; v.uzol = null; v.g.position.copy(v.poz);
    } else if (ciel && mCiel !== Infinity) {                   // ciel sa vlecie ku kanoe / ku mne
      L.vc = Math.min(9, L.vc + (F / mCiel) * dt);
    }
  }
  if (ciel) {
    L.vc *= Math.exp(-2.2 * dt);
    if (L.vc > 0.01) Lov.posun(ciel, -smerX * L.vc * dt, -smerZ * L.vc * dt, cas);
    // zralok sa zmieta: skubne lanom a lano ho boli
    if (ciel.druh === 'zralok' && Lov.jeZivy(ciel)) {
      if ((L.skub -= dt) <= 0) { L.skub = 1.3 + Math.random() * 1.4; const j = 1.5 + Math.random() * 2; Lov.posun(ciel, smerX * j, smerZ * j, cas); zvuky.lanoNapnute(0.8); striekanie(B, 8, [0xffffff, 0xbfeef4]); }
      if (L.napatie > 0.6 && Lov.zraniZraloka(ciel.ref, L.napatie * 0.7 * dt)) { S.oznam('🦈 Žralok vyčerpaný – navíjaj ho ku kanoe'); striekanie(B, 14, [0xffffff, 0xbfeef4]); }
    }
  }

  // --- pretrhnutie a zvuky ---
  L.pretrh = L.napatie > PRETRHNUTIE ? L.pretrh + dt : Math.max(0, L.pretrh - dt * 2);
  if (L.pretrh > 0.12) { pusti(true, '💥 Lano sa pretrhlo!'); rope.visible = false; return; }
  if (navija && e > -0.2) { if ((L.cvak -= dt) <= 0) { L.cvak = 0.13; zvuky.lanoNavija(Math.min(1, L.napatie / 3)); } }
  if (L.napatie > 2.2 && (L.vrz -= dt) <= 0) { L.vrz = 0.35; zvuky.lanoNapnute(Math.min(1, L.napatie / PRETRHNUTIE)); }

  // --- dotiahnuty ciel / harpuna: vylov ---
  const blizko = Math.hypot(B.x - A.x, B.z - A.z) < (vKanoe ? 3.1 : 2.4);
  if (blizko && (navija || pevny || !ciel || !Lov.jeZivy(ciel))) {
    if (ciel) {
      const polozky = Lov.ulov(ciel);
      if (polozky) { if (ciel.druh === 'plav') dispatchEvent(new CustomEvent('lov', { detail: { typ: 'harpuna_plav' } })); S.zober(polozky); striekanie(B, 16, [0xffffff, 0xbfeef4]); }
      else if (ciel.druh === 'zralok') { nakresliLano(0, true, cas); return; }    // ziveho zralocika k lodi nedotiahnes
      else if (ciel.druh === 'zviera') { Lov.uvolni(ciel); odpadni(v); lano = null; rope.visible = false; return; }
    }
    v.cielMora = null; v.stav = 'lezi'; v.uzol = null;
    if (!zoberLeziace({ vec: v })) S.oznam('Batoh je plný – harpúna ostala ležať');
    lano = null; rope.visible = false;
    return;
  }
  nakresliLano(L.L - d, e > -0.05, cas);
}

// ladenie: hra.harpuna()
export const stavHarpuny = () => lano && ({
  stav: lano.v.stav, dlzka: +lano.L.toFixed(1), napatie: +lano.napatie.toFixed(2),
  ciel: lano.ciel ? { druh: lano.ciel.druh, zivy: Lov.jeZivy(lano.ciel) } : null, poz: lano.v.poz.toArray().map(n => +n.toFixed(1)),
});
