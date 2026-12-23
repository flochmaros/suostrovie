// DELA PEVNOSTI: 3D modely diel (otacaju sa, spatny raz, lunt), varovanie lode pred strelbou a OVLADANIE DELA HRACOM.
// Data o delach (poloha, smer, obsluha) su v PEVNOST.dela (pevnost.js), stav (znicene / zakline) a AI v pirati_more.js + pirati.js.
// Tu je: vzhlad a pohyb diel, varovny vystrel + poplach, hrac pri volnom dele (E = obsluhovat, drzat E = zaklinit, mys = mierit,
// lave tlacidlo = vystrel, E / Esc = pustit). Fyziku gul robi delo.js.
//
// API (vola pirati_more.js):
//   initPevnostDela(scena, { oznam, hrac })
//   aktualizujDelaModely(dt, cas, dela)     polohy, viditelnost, animacie (volat kazdy snimok)
//   mierDela(i, ciel)                       AI: ukaz hlavnou na bod {x,y,z} (plynule)
//   ustieDela(i, smer)                      AI tesne pred vystrelom: otoci hlaven do `smer` a vrati polohu ustia {x,y,z} | null
//   napalDelo(i)                            lunt (iskry) - AI 1 s pred vystrelom
//   spatnyRazDela(i)                        animacia po vystrele
//   hracObsluhuje()                         index dela, ktore obsluhuje hrac, alebo -1 (pouziva main.js: hrac stoji a nebije)
//   interakciaDela(k, o)                    hrac stoji pri dele k: vrati text napovedy (spracuje E, drzanie E, mierenie, strelbu)
//   varovanieLode(dt, cas, o, dela)         lod sa priblizila na dostrel: varovny vystrel, potom poplach
import * as THREE from 'three';
import { PEVNOST } from './pevnost.js';
import { vystrel, zamierSmer, draha } from './delo.js';
import { stlacene, spotrebuj, drziE } from './vstup.js';
import { pocet, odober, vykresli } from './inventar.js';
import { vytvorCastice } from './castice.js';
import { dev } from './dev.js';
import { DELA } from './obsah/pirati.js';
import { akoPirat } from './infiltracia.js';

const V3 = THREE.Vector3;
const rnd = (a, b) => a + Math.random() * (b - a);
const zalom = a => Math.atan2(Math.sin(a), Math.cos(a));
const ZMENA_REST = 0.07;                                   // pokojovy sklon hlavne (rad)
const USTIE_Z = -1.3, USTIE_Y = 0.78;                      // ustie hlavne voci stredu dela (lokalne)

let S = null, scena = null, iskry = null, ukazovatel = null;
const st = { i: -1, nab: 0, ziva: 0, drz: 0, yaw: 0, pitch: 0, rukoJeDole: false, hlas: 0 };
const modely = [];                                         // { g, telo, hlaven, yawOff, pitch, cYaw, cPitch, rv, ciel, ciel_t }
let varov = { t: 0, faza: 0, t2: 0, napalene: false, hold: 0 };

// ---------- model dela ----------
function postavModel() {
  const drevo = new THREE.MeshStandardMaterial({ color: 0x5c4129, roughness: 0.92 });
  const drevoT = new THREE.MeshStandardMaterial({ color: 0x3e2c1b, roughness: 0.95 });
  const zelezo = new THREE.MeshStandardMaterial({ color: 0x25282d, roughness: 0.42, metalness: 0.6 });
  const obruc = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.7 });
  const g = new THREE.Group(), telo = new THREE.Group(), hlaven = new THREE.Group();
  const B = (w, h, d, x, y, z, m, rot) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rot) o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; telo.add(o); return o; };
  const C = (rt, rb, h, x, y, z, m, os, n = 14, rodic = telo) => {
    const geo = new THREE.CylinderGeometry(rt, rb, h, n);
    if (os === 'z') geo.rotateX(-Math.PI / 2); else if (os === 'x') geo.rotateZ(Math.PI / 2);
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; rodic.add(o); return o;
  };
  // lafeta: dve bocnice, priecne tramy, naprava, kolesa
  for (const sx of [-1, 1]) B(0.16, 0.5, 1.7, sx * 0.4, 0.58, 0.1, drevo, [-0.06, 0, 0]);
  B(1.0, 0.16, 0.2, 0, 0.42, -0.45, drevoT); B(1.0, 0.16, 0.2, 0, 0.5, 0.7, drevoT);
  B(0.5, 0.1, 0.9, 0, 0.2, 0.95, drevoT, [0.12, 0, 0]);                      // chvost
  C(0.07, 0.07, 1.5, 0, 0.36, 0.2, obruc, 'x', 8);
  for (const sx of [-1, 1]) { C(0.36, 0.36, 0.14, sx * 0.66, 0.36, 0.2, drevoT, 'x', 14); C(0.1, 0.1, 0.2, sx * 0.66, 0.36, 0.2, obruc, 'x', 8); }
  B(0.38, 0.12, 0.46, 0, 0.64, 0.55, drevo);                                  // klin (podstavec pod zadnu cast hlavne)
  // hlaven na cape (pivot v osi capov)
  hlaven.position.set(0, USTIE_Y, -0.1);
  C(0.16, 0.27, 2.0, 0, 0, -0.1 - 0.2, zelezo, 'z', 16, hlaven);                // telo hlavne (u ustia uzsia)
  for (const z of [0.38, -0.05, -0.55]) C(0.285 - (0.38 - z) * 0.06, 0.285 - (0.38 - z) * 0.06, 0.1, 0, 0, z, obruc, 'z', 16, hlaven);
  C(0.2, 0.17, 0.22, 0, 0, USTIE_Z + 0.1 + 0.1, obruc, 'z', 16, hlaven);       // rozsirene ustie
  const kn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), zelezo); kn.position.set(0, 0, 0.82); hlaven.add(kn);
  C(0.07, 0.07, 1.0, 0, 0, 0, obruc, 'x', 8, hlaven);                         // capy
  const kap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.06), obruc); kap.position.set(0, 0.28, 0.55); hlaven.add(kap);
  hlaven.traverse(o => { if (o.isMesh) o.castShadow = true; });
  telo.add(hlaven); g.add(telo);
  return { g, telo, hlaven };
}

function modelDela(i) {
  if (!modely[i]) {
    const d = PEVNOST.dela[i], m = postavModel();
    m.g.position.set(d.x, d.y, d.z); m.g.visible = false; scena.add(m.g);
    Object.assign(m, { yawOff: 0, pitch: ZMENA_REST, rv: 0, ciel: null, cielT: 0 });
    modely[i] = m; m.g.rotation.y = d.smer;
  }
  return modely[i];
}

export function initPevnostDela(s, sluzby) {
  scena = s; S = sluzby;
  iskry = vytvorCastice(scena, { pocet: 160, velkost: 0.2, aditivne: true, jas: 5 });
  const geo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 48 }, () => new V3()));
  ukazovatel = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.85, depthTest: false, fog: false }));
  ukazovatel.frustumCulled = false; ukazovatel.visible = false; ukazovatel.renderOrder = 6; ukazovatel.layers.set(1);
  scena.add(ukazovatel);
  addEventListener('keydown', e => { if (e.code === 'Escape' && st.i >= 0) pusti('Delo pustené'); });
}

const _v = new V3();
function ustieSvet(i) {
  const m = modely[i]; m.g.updateMatrixWorld(true);
  return m.hlaven.localToWorld(_v.set(0, 0, USTIE_Z));
}

// ---------- animacie a viditelnost ----------
export function aktualizujDelaModely(dt, cas, dela) {
  if (!scena) return;
  const kp = S.hrac.poz;
  for (const k of dela) {
    const d = k.d, dist = Math.hypot(d.x - kp.x, d.z - kp.z);
    if (dist > 520 || k.znicene) { if (modely[k.i]) modely[k.i].g.visible = false; continue; }
    const m = modelDela(k.i);
    m.g.visible = true;
    const hr = st.i === k.i;
    if (hr) { m.yawOff = THREE.MathUtils.damp(m.yawOff, st.yaw, 14, dt); m.pitch = THREE.MathUtils.damp(m.pitch, st.pitch, 14, dt); }
    else {
      m.cielT = Math.max(0, m.cielT - dt);
      const ty = m.ciel && m.cielT > 0 ? m.ciel.yaw : 0, tp = m.ciel && m.cielT > 0 ? m.ciel.pitch : ZMENA_REST;
      m.yawOff = THREE.MathUtils.damp(m.yawOff, ty, 2.6, dt); m.pitch = THREE.MathUtils.damp(m.pitch, tp, 2.6, dt);
    }
    m.g.rotation.y = d.smer + m.yawOff;
    m.hlaven.rotation.x = m.pitch;
    m.rv = Math.max(0, m.rv - dt * 1.7);
    m.telo.position.z = m.rv * 0.65 * (m.rv > 0.7 ? 1 : 0.55 + 0.45 * m.rv / 0.7);
  }
  iskry.aktualizuj(dt);
}

export function mierDela(i, ciel) {
  if (!scena) return;
  const d = PEVNOST.dela[i], m = modelDela(i), od = ustieSvet(i);
  const s = zamierSmer(od, ciel, DELA.rychlost);
  if (!s) return;
  m.ciel = { yaw: THREE.MathUtils.clamp(zalom(Math.atan2(-s.x, -s.z) - d.smer), -DELA.oblok, DELA.oblok), pitch: Math.asin(THREE.MathUtils.clamp(s.y, -0.5, 0.9)) };
  m.cielT = 2.5;
}

export function ustieDela(i, smer) {
  if (!scena) return null;
  const d = PEVNOST.dela[i], m = modelDela(i);
  m.yawOff = THREE.MathUtils.clamp(zalom(Math.atan2(-smer.x, -smer.z) - d.smer), -DELA.oblok, DELA.oblok);
  m.pitch = Math.asin(THREE.MathUtils.clamp(smer.y, -0.5, 0.9));
  m.g.rotation.y = d.smer + m.yawOff; m.hlaven.rotation.x = m.pitch;
  const u = ustieSvet(i);
  return { x: u.x, y: u.y, z: u.z };
}

export function napalDelo(i) {
  if (!scena) return;
  const m = modelDela(i); m.g.updateMatrixWorld(true);
  const p = m.hlaven.localToWorld(_v.set(0, 0.32, 0.56));
  for (let j = 0; j < 4; j++) iskry.vypust(p.x, p.y, p.z, rnd(-1.5, 1.5), rnd(1.5, 4), rnd(-1.5, 1.5), j % 2 ? 0xffd070 : 0xff8a30, rnd(0.2, 0.5), 9);
}

export function spatnyRazDela(i) { if (scena) modelDela(i).rv = 1; }

// ---------- varovanie lode ----------
// lod = hracova lod { poz{x,y}, y, rych, smer }; plati len ked pevnost este nema poplach
let zamavali = false;
export function varovanieLode(dt, cas, o, dela, aktivne) {
  const lod = o.zivy ? o.lod : null;
  if (!lod || o.alarm || o.ukradnuta) { varov = { t: Math.max(0, varov.t - dt * 2), faza: 0, t2: 0, napalene: false }; return; }
  const bod = { x: lod.poz.x, y: lod.y + 0.5, z: lod.poz.y };
  let naj = null, nd = 1e9;
  for (const k of dela) {
    if (!aktivne(k.i)) continue;
    const d = Math.hypot(k.d.x - bod.x, k.d.z - bod.z);
    if (d < nd && d < DELA.varuj && d > DELA.min && Math.abs(zalom(Math.atan2(-(bod.x - k.d.x), -(bod.z - k.d.z)) - k.d.smer)) < DELA.oblok) { nd = d; naj = k; }
  }
  if (!naj) { varov.t = Math.max(0, varov.t - dt * 0.7); if (varov.t === 0) { varov.faza = 0; varov.t2 = 0; } return; }
  if (varov.faza === 0 && akoPirat()) { if (!zamavali) { zamavali = true; S.oznam('🏴‍☠️ Z pevnosti ti zamávali. V prevleku ťa majú za svojho.'); } varov.t = 0; return; }
  const [c1, c2] = DELA.varCas;
  if (varov.faza === 0) {
    varov.t += dt;
    if (varov.t === dt) S.oznam('👁 Z pevnosti ťa zbadali… Radšej sa drž ďalej.');
    if (varov.t > c1 - 1.1 && !varov.napalene) { varov.napalene = true; mierDela(naj.i, bod); napalDelo(naj.i); }
    if (varov.t > c1 - 0.7 && varov.napalene) mierDela(naj.i, bod);
    if (varov.t >= c1) {
      varov.faza = 1; varov.t2 = 0; varov.napalene = false;
      // varovny vystrel: padne vedla lode (30 m pred / bokom), nikdy nie na nu
      const vzd = nd, bok = (cas | 0) % 2 ? 1 : -1, px = -(bod.z - naj.d.z) / (vzd || 1), pz = (bod.x - naj.d.x) / (vzd || 1);
      const ciel = new V3(bod.x + px * 34 * bok - lod.rych.x * 3, bod.y, bod.z + pz * 34 * bok - lod.rych.y * 3);
      const dir = zamierSmer(new V3(naj.d.x, naj.d.y + 0.78, naj.d.z), ciel, DELA.rychlost);
      if (dir) {
        const u = ustieDela(naj.i, dir) ?? naj.d.ustie;
        const d2 = zamierSmer(new V3(u.x, u.y, u.z), ciel, DELA.rychlost) ?? dir;
        vystrel(new V3(u.x, u.y, u.z), d2, DELA.rychlost, 'pevnost', { dmg: 0 });
        spatnyRazDela(naj.i);
      }
      S.oznam('⚠ Z pevnosti zaznel VÝSTRAŽNÝ výstrel! Otoč loď, inak začnú strieľať naostro.');
    }
    return;
  }
  varov.t2 += dt;
  if (varov.t2 >= c2) { varov.faza = 0; varov.t = c1 - 1.2; varov.t2 = 0; o.poplach?.(); S.oznam('🔔 Pevnosť strieľa naostro! Odplávaj z dostrelu alebo manévruj.'); }
}

// ---------- hrac pri dele ----------
const guliVDele = k => (k.zasoba ??= DELA.zasoba);
const maSurovinu = () => dev.nekonecneGule || pocet('delova_gula') > 0 || (pocet('gulka') > 0 && pocet('pusny_prach') > 0);
function zoberMuniciu(k) {
  if (dev.nekonecneGule) return true;
  if (guliVDele(k) > 0) { k.zasoba--; return true; }
  if (pocet('delova_gula') > 0) { odober('delova_gula', 1); vykresli(); return true; }
  if (pocet('gulka') > 0 && pocet('pusny_prach') > 0) { odober('gulka', 1); odober('pusny_prach', 1); vykresli(); return true; }
  return false;
}
const muniaciaText = k => { const v = pocet('delova_gula') + Math.min(pocet('gulka'), pocet('pusny_prach')); return dev.nekonecneGule ? '∞' : `${guliVDele(k)} v dele${v ? ' + ' + v + ' v batohu' : ''}`; };

function pusti(text) {
  if (st.i < 0) return;
  st.i = -1; st.drz = 0;
  if (ukazovatel) ukazovatel.visible = false;
  if (text) S.oznam(text);
}
export const hracObsluhuje = () => st.i;

// k = delo { i, d, znicene, zakline }, o = { pesi, strazene(i), yaw, pitch, otvorene }
export function interakciaDela(k, o, dt = 1 / 60) {
  if (st.i >= 0 && st.i !== k.i) return null;
  const d = k.d, m = modelDela(k.i);
  if (st.i === k.i) return riadDelo(k, m, o, dt);
  if (o.strazene(k.i)) return 'Pri dele stojí pirát';
  // E: klepnutie = obsluhovat, drzanie 1,1 s = zakliniť
  if (drziE()) {
    spotrebuj('KeyE');
    st.drz += dt;
    if (st.drz >= 1.1) { st.drz = -9; k.zakline = true; S.oznam('🔩 Delo zaklinené – už nevystrelí'); return null; }
    return `Zakliniť delo… ${(st.drz / 1.1 * 100) | 0} %`;
  }
  if (st.drz > 0 && st.drz < 1.1) {                     // E pustene pred koncom drzania = obsluha dela
    st.drz = 0;
    st.i = k.i; st.nab = 0.6; st.yaw = 0; st.pitch = m.pitch; st.ziva = 0;
    S.oznam('💣 Obsluhuješ delo – mieri myšou, ľavé tlačidlo = výstrel, E alebo Esc = pustiť');
    return null;
  }
  if (st.drz < 0) st.drz = Math.min(0, st.drz + dt * 4);
  return k.zakline || k.znicene ? null : '<kbd>E</kbd> obsluhovať delo · drž <kbd>E</kbd> zakliniť';
}

function riadDelo(k, m, o, dt) {
  const d = k.d;
  if (!o.pesi || o.otvorene || k.znicene) { pusti(); return null; }
  if (stlacene('KeyE')) { spotrebuj('KeyE'); if (st.ziva > 0.3) { pusti('Delo pustené'); return null; } }
  st.ziva += dt;
  // mierenie: kamera urcuje smer (obmedzene okolo osi dela), sklon podla pohladu
  const yawK = zalom(o.yaw - d.smer);
  st.yaw = THREE.MathUtils.clamp(yawK, -DELA.oblok, DELA.oblok);
  st.pitch = THREE.MathUtils.clamp(0.15 - (o.pitch - 0.3) * 0.6, -0.05, 0.5);
  st.nab = Math.max(0, st.nab - dt);
  m.g.rotation.y = d.smer + st.yaw; m.hlaven.rotation.x = st.pitch;
  const u = ustieSvet(k.i), dir = new V3(-Math.sin(d.smer + st.yaw) * Math.cos(st.pitch), Math.sin(st.pitch), -Math.cos(d.smer + st.yaw) * Math.cos(st.pitch));
  // ukazovatel drahy
  const dr = draha(new V3(u.x, u.y, u.z), dir, DELA.hrac.rychlost, undefined, { vlastnik: 'hrac', body: 46, maxCas: 14 });
  const pos = ukazovatel.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) { const p = dr.body[Math.min(i, dr.body.length - 1)]; pos.setXYZ(i, p.x, p.y, p.z); }
  pos.needsUpdate = true; ukazovatel.visible = true;
  const mimoOblast = Math.abs(yawK) > DELA.oblok;
  if (stlacene('Mys0')) {
    spotrebuj('Mys0');
    if (st.nab > 0) { /* nabija sa */ }
    else if (mimoOblast) S.oznam('Delo sa tam nedá otočiť');
    else if (!zoberMuniciu(k)) S.oznam('Nemáš čím nabiť: delová guľa (alebo guľka + pušný prach)');
    else {
      vystrel(new V3(u.x, u.y, u.z), dir, DELA.hrac.rychlost, 'hrac', { dmg: DELA.hrac.dmg });
      m.rv = 1; st.nab = DELA.hrac.nabijanie;
    }
  }
  const stavTxt = st.nab > 0 ? `nabíjam ${st.nab.toFixed(1)} s` : mimoOblast ? 'mimo dosahu otáčania' : 'pripravené';
  return `DELO · ${stavTxt} · ${muniaciaText(k)} · mieri myšou, <kbd>ľavé</kbd> výstrel, <kbd>E</kbd> pustiť`;
}
