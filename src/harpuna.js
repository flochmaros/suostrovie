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
// ---- cisla lana a suboja (vsetko na jednom mieste) ----
const LANO = {
  MAX: 42,            // m, najdlhsie lano
  MIN_L: 1.8,         // m, najkratsie (inak sa ciel "zasekne" v ruke)
  NAVIJANIE: 3.4,     // m/s, rychlost navijania pri drzanom lavom
  TUHOST: 7,          // sila pruziny lana za 1 m natiahnutia
  HRANICA: 5,         // m natiahnutia: nad nou sa lano "unavuje" (cervena zona)
  VYDRZ: 1.0,         // s nad hranicou, po ktorych lano praskne (nie okamzite)
  ZOTAVENIE: 0.5,     // pod hranicou sa unava lana vracia 0,5 s za sekundu (cize 2 s na 1 s unavy)
  BRZDA_VOLNE: 1.0,   // m: pustene lano sa odvija tak, aby napatie kleslo k tejto hodnote
  GATE: 2.2,          // m: nad tymto napatim sa (bez trhnutia ciela) uz nenavija
};
// ---- zralok: trhnutia a unava ----
const ZRALOK = {
  PRIPRAVA: 0.6,          // s, nez sa zrubne: plutva a striekanie varuju
  TRHNUTIE: [2, 3],       // s, silny tah od lode
  PAUZA: [3, 3.8],        // s unavy (pri nizkej vitalite az o 2,5 s dlhsia)
  RAST: 4.5,              // m/s: o kolko sa napatie zvysuje, ak v trhnuti navijas (x sila trhnutia); pustenim klesa o ZPAD za sekundu
  ZPAD: 8,
  SILA_MIN: 0.55,         // nasobok plavby (vmax) pri vycerpani; pri plnych silach 1.0
  VIT_TRHNUTIE: 0.03,     // vitalita (0..1) ubudne za sekundu trhnutia
  VIT_PAUZA: 0.012,       // ... za sekundu unavy
  VIT_NAVIJANIE: 0.05,    // ... navyse, ak ho v unave navijas
  ODDYCH: 0.12,           // nasobok plavby v unave (len pomaly pluje)
};
const SEGMENTOV = 26;
const HMOTNOST_LODE = { kanoe: 1, pretekove: 0.8, barza: 3, katamaran: 2.2 };
const R = (a = 1) => (Math.random() - 0.5) * 2 * a;
const rnd = ([a, b]) => a + Math.random() * (b - a);
const FARBA_LANA = [new THREE.Color(0xc9a36a), new THREE.Color(0xffd23a), new THREE.Color(0xff3320)];   // svetle -> zlta -> cervena

let S = null, lano = null, rope = null, castice = null, posledne = null, ukaz = null, plutva = null;
const A = new V3(), B = new V3(), dir = new V3(), p1 = new V3(), p2 = new V3(), up = new V3(0, 1, 0), mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new V3();

export function initHarpunu(scena, sluzby) {
  S = { scena, ...sluzby };
  rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5), new THREE.MeshStandardMaterial({ color: 0xc9a36a, roughness: 0.9 }), SEGMENTOV);
  rope.frustumCulled = false; rope.visible = false; rope.castShadow = false;
  scena.add(rope);
  castice = vytvorCastice(scena, { pocet: 120, velkost: 0.12 });
  plutva = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8, 4).translate(0, 0.4, 0).scale(0.35, 1, 1), new THREE.MeshStandardMaterial({ color: 0x4c5a64, roughness: 0.6 }));
  plutva.visible = false; plutva.castShadow = false; scena.add(plutva);
  // obluk napatia pri zameriavaci: vonkajsi = napatie, vnutorny tenky = unava lana (pretrhne sa, ked sa naplni)
  ukaz = document.createElement('div');
  ukaz.id = 'lanoUkaz';
  ukaz.innerHTML = '<svg viewBox="0 0 100 58"><path class="pozadie" pathLength="100" d="M8 52 A42 42 0 0 1 92 52"/><path class="napatie" pathLength="100" d="M8 52 A42 42 0 0 1 92 52"/><path class="unava" pathLength="100" d="M20 52 A30 30 0 0 1 80 52"/><path class="hranica" d="M0 0"/></svg><span></span>';
  document.getElementById('hud').appendChild(ukaz);
  ukaz.ds = { n: ukaz.querySelector('.napatie'), u: ukaz.querySelector('.unava'), t: ukaz.querySelector('span') };
}

export const harpunaTaha = () => !!lano;
export function napovedaHarpuny() {
  if (!lano) return '';
  return lano.v.stav === 'leti' ? '' : '<kbd>drž ľavé</kbd> navíjať lano · <kbd>X</kbd> pustiť lano';
}

// strely.js hodil harpunu: v je projektil (v.poz, v.stav, v.cielMora, v.slot, v.g)
export function pripojLano(v) {
  if (lano) pusti(false);
  lano = { v, L: 4, ciel: null, vc: 0, pretrh: 0, extra: 0, cvak: 0, vrz: 0, napatie: 0, boj: null, trhaj: 2, farba: 0 };
  zvuky.harpunaVystrel();
}

// lano sa pusti (harpuna ostane, kde je); pretrhnute = true -> zvuk a hlaska
function pusti(pretrhnute, text) {
  if (!lano) return;
  if (plutva) plutva.visible = false;
  if (ukaz) ukaz.style.display = 'none';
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
  const r = Math.min(1, lano.napatie / LANO.HRANICA), blik = lano.pretrh > 0 && Math.sin(cas * 36) > 0;
  const f = r < 0.5 ? FARBA_LANA[0].clone().lerp(FARBA_LANA[1], r * 2) : FARBA_LANA[1].clone().lerp(FARBA_LANA[2], (r - 0.5) * 2);
  rope.material.color.copy(blik ? FARBA_LANA[2].clone().lerp(new THREE.Color(0xffffff), 0.7) : f);
  rope.material.emissive.copy(f).multiplyScalar(r > 0.5 ? (r - 0.5) * 1.2 : 0);
  const d = A.distanceTo(B), s = napnute ? 0 : Math.min(3, Math.max(slack, d * 0.06));
  const sag = s > 0.01 ? Math.min(2.8, 0.55 * Math.sqrt(s * Math.max(d, 1))) : 0;
  const kmit = napnute ? 0.025 * Math.min(1, lano.napatie / 2) + (lano.pretrh > 0 ? 0.09 : r > 0.7 ? 0.04 : 0) : 0;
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

// boj so zralokom: L.boj = { faza: 'priprava'|'trhne'|'unava', t, vit }; riadi zr.lanoSila (rychlost plavby, viď more.js) a plutvu
function bojZralok(L, zr, dt, navija, smerX, smerZ, cas) {
  const b = L.boj ??= { faza: 'unava', t: 1.5, vit: 1, ozn: false };
  b.t -= dt;
  const vyp = b.vit <= 0;
  if (vyp) { b.faza = 'unava'; zr.lanoSila = 0; if (!b.ozn) { b.ozn = true; S.oznam('🦈 Žralok je vyčerpaný – dotiahni ho ku kanoe!'); } }
  else if (b.faza === 'priprava') {
    zr.lanoSila = 0.1;
    if (b.t <= 0) { b.faza = 'trhne'; b.t = rnd(ZRALOK.TRHNUTIE); }
  } else if (b.faza === 'trhne') {
    zr.lanoSila = ZRALOK.SILA_MIN + (1 - ZRALOK.SILA_MIN) * b.vit;
    b.vit -= ZRALOK.VIT_TRHNUTIE * dt;
    if (b.t <= 0) { b.faza = 'unava'; b.t = rnd(ZRALOK.PAUZA) + (1 - b.vit) * 2.5; S.oznam('🦈 Žralok poľavil – navíjaj!'); }
  } else {
    zr.lanoSila = ZRALOK.ODDYCH;
    b.vit -= (ZRALOK.VIT_PAUZA + (navija ? ZRALOK.VIT_NAVIJANIE : 0)) * dt;
    if (b.t <= 0 && b.vit > 0) { b.faza = 'priprava'; b.t = ZRALOK.PRIPRAVA; S.oznam('🦈 Žralok sa rozbieha – povoľ lano!'); zvuky.lanoNapnute(0.7); }
  }
  // plutva nad vodou pri priprave a trhnuti + striekanie
  const aktivny = b.faza !== 'unava';
  plutva.visible = aktivny || (b.faza === 'unava' && !vyp);
  if (plutva.visible) {
    const y = vyskaVody(zr.x, zr.z, cas);
    plutva.position.set(zr.x, y - (aktivny ? 0.15 : 0.55), zr.z);
    plutva.rotation.y = Math.atan2(smerX, smerZ) + Math.PI / 2;
    if (aktivny && (L.strik = (L.strik ?? 0) - dt) <= 0) { L.strik = 0.12; striekanie(plutva.position, b.faza === 'trhne' ? 5 : 2, [0xffffff, 0xbfeef4]); }
  }
}

const farbaCSS = r => r < 0.5 ? '#ffe9a8' : r < 0.85 ? '#ffd23a' : '#ff4030';
function ukazNapatie(L, r) {
  if (!ukaz) return;
  ukaz.style.display = 'block';
  const { n, u, t } = ukaz.ds, rr = Math.min(1, r);
  n.style.strokeDasharray = `${rr * 100} 100`; n.style.stroke = L.pretrh > 0 ? '#ff2a1a' : farbaCSS(rr);
  u.style.strokeDasharray = `${Math.min(1, L.pretrh / LANO.VYDRZ) * 100} 100`;
  const f = L.boj?.faza;
  t.textContent = L.boj && L.boj.vit > 0 ? (f === 'trhne' ? 'TRHÁ! povoľ' : f === 'priprava' ? '⚠ pozor' : 'navíjaj') : L.boj ? 'dotiahni' : '';
  ukaz.classList.toggle('blik', L.pretrh > 0);
}

// kazdy snimok po more.js; ctx = { vKanoe, kanoe }
export function aktualizujHarpunu(dt, cas, { vKanoe, kanoe }) {
  castice.aktualizuj(dt);
  if (!lano) { rope.visible = false; plutva.visible = false; ukaz.style.display = 'none'; return; }
  const v = lano.v;
  if (v.stav === 'prec') { lano = null; rope.visible = false; return; }     // harpunu niekto zobral (E) alebo zmizla
  if (stlacene('KeyX')) { S.oznam('Lano pustené'); pusti(false); if (v.stav === 'pichnute' && lano === null && v.cielMora) odpadni(v); rope.visible = false; return; }
  kotva(vKanoe);
  const L = lano;

  // --- ciel: strely.js zapichol harpunu do niecoho na mori ---
  if (!L.ciel && v.cielMora) { L.ciel = v.cielMora; L.L = Math.max(LANO.MIN_L, Math.min(LANO.MAX, A.distanceTo(Lov.poloha(L.ciel, B)))); L.napatie = 0; Lov.drzSa(L.ciel); }
  if (L.ciel) {
    if (!Lov.jePlatny(L.ciel)) { L.ciel = null; v.cielMora = null; if (v.stav === 'pichnute') odpadni(v); }
    else if (v.stav === 'pichnute') { Lov.poloha(L.ciel, v.poz); v.g.position.copy(v.poz); Lov.drzSa(L.ciel); }
  }
  B.copy(v.poz);
  const dx = B.x - A.x, dz = B.z - A.z, dh = Math.hypot(dx, dz) || 1e-3, d = A.distanceTo(B);
  const smerX = dx / dh, smerZ = dz / dh;

  // --- let: lano sa vyviha, na konci sa harpuna zastavi ---
  if (v.stav === 'leti') {
    L.L = Math.min(d, LANO.MAX);
    if (d > LANO.MAX) { v.poz.copy(A).addScaledVector(B.sub(A).normalize(), LANO.MAX); v.rych.multiplyScalar(0.3); v.g.position.copy(v.poz); }
    nakresliLano(0, false, cas);
    return;
  }

  // --- co je na konci lana ---
  const ciel = L.ciel;
  const pevny = !ciel && v.stav === 'pichnute' && vKanoe;      // zapichnuta v zemi / strome: tiahne kanoe k sebe
  const lahky = !ciel && !pevny;                                // lezi / z brehu sa vytrhne a pritiahne sa k tebe
  const mLod = vKanoe ? (HMOTNOST_LODE[kanoe.druh] ?? 1) : Infinity;
  const mCiel = ciel ? Lov.HMOTNOST[ciel.druh] : pevny ? Infinity : 0.05;

  // --- zralok: boj v trhnutiach (priprava -> trhnutie -> unava), vitalita klesa ---
  const zr = ciel && ciel.druh === 'zralok' && Lov.jeZivy(ciel) ? ciel.ref : null;
  const navija = klavesy.has('Mys0') && !mieriSa();
  if (zr) bojZralok(L, zr, dt, navija, smerX, smerZ, cas);
  else if (plutva) plutva.visible = false;
  if (ciel && ciel.druh === 'korist' && ciel.ryba && (L.trhaj -= dt) <= 0) {     // ryba jemne trhne (sud nie)
    L.trhaj = 1.5 + Math.random() * 2; Lov.posun(ciel, -smerX * 0.9, -smerZ * 0.9, cas); zvuky.lanoNapnute(0.3); striekanie(B, 4, [0xffffff, 0xbfeef4]);
  }

  // navijanie: pri silno napnutom lane sa nenavija (najprv pockaj, kym ciel unavi); zralok v trhnuti navijat dovoli – riskujes lano
  const trhne = zr && L.boj.faza === 'trhne';
  let e = d - L.L;
  if (navija && (e < LANO.GATE || trhne)) { L.L = Math.max(LANO.MIN_L, L.L - LANO.NAVIJANIE * dt); e = d - L.L; }
  else if (!navija && zr && e > LANO.BRZDA_VOLNE) { L.L = Math.min(LANO.MAX, L.L + (e - LANO.BRZDA_VOLNE) * Math.min(1, 6 * dt)); e = d - L.L; }   // pustene lano sa volne odvija

  // trhnutie zralokom: kym ho v trhnuti navijas, napatie rastie (lod ho nestihne vyrovnat); pustenie ho rychlo znizi
  L.extra = trhne && navija ? L.extra + ZRALOK.RAST * (zr.lanoSila ?? 1) * dt : Math.max(0, L.extra - ZRALOK.ZPAD * dt);
  L.napatie = Math.max(0, e) + L.extra;
  if (e > 0.02) {
    const F = LANO.TUHOST * e;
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
  }

  // --- pretrhnutie (s rezervou: unava lana sa plni nad hranicou, pod nou sa zotavuje) a zvuky ---
  const r = L.napatie / LANO.HRANICA;
  L.pretrh = L.napatie > LANO.HRANICA ? L.pretrh + dt : Math.max(0, L.pretrh - dt * LANO.ZOTAVENIE);
  if (L.pretrh > LANO.VYDRZ) { pusti(true, zr ? '💥 Lano prasklo – žralok odplával s harpúnou!' : '💥 Lano sa pretrhlo!'); rope.visible = false; return; }
  if (navija && e > -0.2) { if ((L.cvak -= dt) <= 0) { L.cvak = 0.13; zvuky.lanoNavija(Math.min(1, r)); } }
  if (r > 0.3 && (L.vrz -= dt) <= 0) { L.vrz = 0.55 - 0.4 * Math.min(1, r); zvuky.lanoNapnute(Math.min(1, r)); }   // vrzganie silnie a zhusti sa
  if (r > 0.7 && S.kam) S.kam.otras = Math.max(S.kam.otras || 0, 0.002 + 0.008 * Math.min(1, (r - 0.7) / 0.3) + (L.pretrh > 0 ? 0.004 : 0));
  ukazNapatie(L, r);

  // --- dotiahnuty ciel / harpuna: vylov ---
  const blizko = Math.hypot(B.x - A.x, B.z - A.z) < (vKanoe ? 3.1 : 2.4);
  if (blizko && zr && L.boj.vit <= 0) { Lov.zraniZraloka(zr, 999); S.oznam('🦈 Žralok dorazený'); striekanie(B, 20, [0xffffff, 0xbfeef4]); }   // vycerpany zralok pri lodi sa dorazi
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
  ciel: lano.ciel ? { druh: lano.ciel.druh, zivy: Lov.jeZivy(lano.ciel) } : null, unavaLana: +lano.pretrh.toFixed(2), boj: lano.boj && { faza: lano.boj.faza, vit: +lano.boj.vit.toFixed(2), t: +lano.boj.t.toFixed(1) }, poz: lano.v.poz.toArray().map(n => +n.toFixed(1)),
});
