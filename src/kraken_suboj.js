// SUBOJ S KRAKENOM Z LODE (Krakenov kotol, pasmo 4). Popis a ovladanie: NAVRH.md - "Kraken suboj". Cisla: obsah/kraken_suboj.js.
//
// Kraken (boss `kraken` z obsah/nepriatelia.js, spawnuje ho TENTO modul, nie majak.js) spi v strede laguny. Ked do nej vplavi lod:
//  FAZA 1 (100-60 %): z vody sa vynaraju chapadla (4-6) a utocia na lod: UDER ZHORA (kruh na palube), ZMIETNUTIE (pas cez palubu),
//     OBTOCENIE (drvi trup, kym ho hrac neodseka). Chapadla sa seku z paluby (hook v nepriatelia.js), strielaju sa z diel (terce v delo.js).
//     Kazde odseknute chapadlo ubere krakenovi 10 % zdravia. Kraken je pod vodou, nezranitelny (e.nepristupny).
//  FAZA 2 (60-25 %): vynori sa HLAVA, kruzi okolo stredu. Utoky: TROSKY (balisticke gule + kruhy dopadu), ATRAMENT (tma na obrazovke),
//     VIR (tiahne lod k stredu), CHAPADLA. Oko pred kazdym utokom svieti = slabe miesto (def.slabe, x2,5 + omracenie).
//  FAZA 3 (25-0 %): zurivost - kraken sa ponara, plavi pod vodou a vynara sa inde (kruh na hladine = varovanie), vir stale, chapadla naraz.
//  FINALE (pod 10 %): otvorena tlama - vsetko x3, 16 s na salvu; ak sa nestihne, kraken sa ponori, trochu sa vylieci a vrati.
// PREHRA: potopi/prevrati sa lod -> hraca vyplavi na plaz vo vnutri kotla, kraken si necha zdravie a pritiahne sa k plazi
//     (pesi sa dobojuje povodnymi utokmi dupot/vrh z nepriatelia.js). S opravenou lodou sa suboj z lode obnovi.
// Ladenie: hra.kraken() = stav, hra.kraken().skok(faza 1|2|3|'final'), .start(), .pridajChapadla(n), .spustVir(sila), .spustAtrament(), .vyhra()
import * as THREE from 'three';
import { KR } from './obsah/kraken_suboj.js';
import { majaky } from './majak.js';
import { MENOVANE_OSTROVY, vyskaTerenu } from './svet.js';
import { spawnNepriatela, odstranNepriatela, hooky, ublizBossovi, udriNepriatela } from './nepriatelia.js';
import { pomocMierenia } from './delo_lod.js';
import { pridajTerc, odoberTerc, vystrel as vystrelGulu, zamierSmer, splech, vybuchDreva, udalosti as deloUdalosti } from './delo.js';
import { naLokalne, zLokalnych } from './kanoe.js';
import { vyskaVody, porucha } from './ocean.js';
import { zvuky } from './zvuk.js';
import { zran, stav as stavPreziti } from './preziti.js';
import { stav as bojStav } from './boj.js';
import { vytvorCastice } from './castice.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0);
const NSEG = 16;
const S = {
  ok: false, mode: 'spi', e: null, maj: null, o: null, cx: 0, cz: 0, faza: 0, H: { stav: 'spi', t: 0 },
  ch: [], terceLode: [], lodTerc: null, prehra: 0, nezr: 0, orb: 0, virSila: 0, virZ: 0, atr: 0, vykon: 0, spawnT: 0,
  rinky: [], varovane: false, hpPam: null, konec: 0, final: 0, vyhra: false, dopady: [], vyhryNasob: 1, otras: 0,
};
let scena, ctx, castice, ink, bar, viryM = [], virM = null, texVir = null;
const matKuza = new THREE.MeshStandardMaterial({ color: 0x6a2a4a, roughness: 0.45 });
const segGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
const vv = new THREE.Vector3(), vv2 = new THREE.Vector3(), qq = new THREE.Quaternion();

// ---------- inicializacia ----------
export function initKraken(s, moznosti) {
  scena = s; ctx = moznosti;                                  // { oznam, kam }
  castice = vytvorCastice(scena, { pocet: 500, velkost: 0.35 });
  ink = document.createElement('div'); ink.id = 'kraken-atrament'; document.body.appendChild(ink);
  bar = document.createElement('div'); bar.id = 'kraken-bar'; bar.hidden = true;
  bar.innerHTML = '<div class="n"><b>Kraken</b><span class="f"></span></div><div class="l"><i></i><u style="left:60%"></u><u style="left:25%"></u></div><div class="v"></div>';
  document.body.appendChild(bar);
  const c = document.createElement('canvas'); c.width = c.height = 256;                     // textura viru: 3 ramena ako vlna
  const g = c.getContext('2d');
  g.translate(128, 128);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 90; i++) {
    const a = k * 2.094 + i * 0.045, r = 14 + i * 1.25;
    const gr = g.createRadialGradient(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r, 9);
    gr.addColorStop(0, `rgba(235,250,255,${0.5 * (1 - i / 100)})`); gr.addColorStop(1, 'rgba(235,250,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 9, 0, 7); g.fill();
  }
  texVir = new THREE.CanvasTexture(c);
  const vmat = () => new THREE.MeshBasicMaterial({ map: texVir, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, fog: false });
  virM = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), vmat()); virM.layers.set(1); virM.visible = false; virM.renderOrder = 4; scena.add(virM);
  S.vmat = vmat;
  hooky.udri = udriChapadla;
  pomocMierenia.fn = pomocSalvy;
  deloUdalosti.priDopade = priDopade;
  S.ok = true;
}
function zalozViry(o) {                                       // male viry na hladine = varovanie pred kotlom
  for (const [x, z, r] of o.kotol?.viry || []) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), S.vmat()); m.layers.set(1); m.renderOrder = 4;
    m.position.set(o.x + x, 0.25, o.z + z); m.scale.setScalar(r); m.material.opacity = 0.35; scena.add(m); viryM.push(m);
  }
}

// ---------- pomocne ----------
const ship = () => S.lod;
const hladina = (x, z, t) => vyskaVody(x, z, t);
function kruh(r, farba) {                                     // telegraf: obrys + vypln, kresli sa cez vsetko (aj cez palubu)
  const g = new THREE.Group(), mk = (geo, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: farba, transparent: true, opacity: op, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false })); m.layers.set(1); m.renderOrder = 6; return m; };
  g.add(mk(new THREE.RingGeometry(r * 0.92, r, 40).rotateX(-Math.PI / 2), 0.85), mk(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), 0.1));
  g.userData.vypln = g.children[1]; scena.add(g); S.rinky.push(g);
  return g;
}
function zrusKruh(g) { if (!g) return; scena.remove(g); const i = S.rinky.indexOf(g); if (i >= 0) S.rinky.splice(i, 1); }
function stuha(w, d, farba) {                                 // telegraf zmietnutia: pas cez palubu (otacia sa s lodou)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: farba, transparent: true, opacity: 0.4, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
  m.layers.set(1); m.renderOrder = 6; scena.add(m); S.rinky.push(m);
  return m;
}
const spl = (x, z, s = 1) => splech(x, z, s);
function pena(x, y, z, n, sila = 3, farba = 0xffffff) { for (let i = 0; i < n; i++) castice.vypust(x + rnd(-1, 1), y, z + rnd(-1, 1), rnd(-sila, sila), rnd(1, sila * 1.4), rnd(-sila, sila), farba, rnd(0.6, 1.2), 9); }
function otras(k) { ctx.kam.zatras(k); }
function oznam(t) { ctx.oznam(t); }
const dolu = (a, b, k, dt) => THREE.MathUtils.damp(a, b, k, dt);
function palubaY(lod) { return lod.y + (lod.stat.paluba?.y ?? 1); }
function hracLokalne(lod, hrac) { return naLokalne(lod, hrac.poz.x, hrac.poz.z); }
const multTrup = lod => (lod.dela ? 1 : 3.5);                  // loď bez diel kraken rychlo znici

function trupRana(dmg, text) {
  const lod = ship(); if (!lod?.poskod) return;
  lod.poskod(dmg * multTrup(lod), text);
}
function zranHraca(dmg) {
  if (S.nezr > 0 || stavPreziti.mrtvy) return false;
  zran(dmg, 'nepriatel'); S.nezr = 0.9; otras(0.06);
  return true;
}
function odhodHraca(lod, hrac, lx, lz, sila) {                // odhodenie hraca na palube (lokalny smer od dopadu)
  if (!ctx.naPalube()) return;
  const [px, pz] = hracLokalne(lod, hrac), dx = px - lx, dz = pz - lz, d = Math.hypot(dx, dz) || 1;
  hrac.pal.vx += dx / d * sila; hrac.pal.vz += dz / d * sila; hrac.pal.vy = Math.max(hrac.pal.vy, 4);
}

// ---------- chapadla ----------
function noveChapadlo(typ = null, hned = false) {
  const lod = ship(); if (!lod) return null;
  const { hw } = lod.hitbox(), strana = Math.random() < 0.5 ? -1 : 1, lz = rnd(-lod.stat.dlzka * 0.3, lod.stat.dlzka * 0.3);
  const [bx, bz] = zLokalnych(lod, strana * (hw + rnd(6, 11)), lz);
  if (Math.hypot(bx - S.cx, bz - S.cz) > KR.polomerLaguny - 12 || vyskaTerenu(bx, bz) > -4) return null;
  const g = new THREE.Group(), mat = matKuza.clone(), seg = [];
  for (let i = 0; i < NSEG; i++) {
    const m = new THREE.Mesh(segGeo, mat); m.castShadow = true; g.add(m); seg.push(m);
  }
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc06080, roughness: 0.5 })); g.add(bulb);
  scena.add(g);
  const t = { stav: 'vynara', t: 1.0, ext: 0, strana, lz, B: new THREE.Vector3(bx, 0, bz), tip: new THREE.Vector3(), tipC: new THREE.Vector3(), g, seg, bulb, mat,
    hp: KR.chapadlo.hp, utokov: 0, zivot: 0, ph: rnd(0, 6), typ: null, tl: null, kruh: null, stuha: null, cil: null, hit: [new THREE.Vector3(), new THREE.Vector3()], pts: [], terc: [], blik: 0, jedenUtok: hned || typ === 'jeden', obt: 0, padT: 0 };
  for (let i = 0; i <= NSEG; i++) t.pts.push(new THREE.Vector3());
  t.B.y = hladina(bx, bz, ctx.cas()) - 2;
  for (let k = 0; k < 2; k++) t.terc.push(pridajTerc({ poloha: () => t.hit[k], polomer: 1.9, vlastnik: 'kraken', krakenCiel: true, aktivny: () => t.stav !== 'padlo' && t.stav !== 'ustup' && t.ext > 0.5,
    zasah: (dmg, info) => ranChapadlo(t, dmg, info?.bod) }));
  zvuky.chapadloVynor(0.8);
  pena(bx, t.B.y + 2, bz, 14, 3); spl(bx, bz, 1.1);
  S.ch.push(t);
  return t;
}
function vyberUtok(t) {
  const w = { ...KR.chapadlo.vahy };
  if (S.ch.filter(c => c.stav === 'obtoc').length >= (S.faza >= 3 ? 2 : 1) || S.ch.some(c => c.stav === 'napriah' && c.typ === 'obtoc') || S.faza === 2) w.obtoc = 0;
  let s = 0; for (const k in w) s += w[k];
  let r = Math.random() * s; for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'slam';
}
function zacniUtok(t, hrac) {
  const lod = ship(), typ = vyberUtok(t), T = KR.chapadlo.napriah[typ];
  t.typ = typ; t.stav = 'napriah'; t.t = T; t.T = T;
  const naLodi = ctx.naLodi();
  if (typ === 'slam') {                                       // cil v lokalnych suradniciach lode (kruh sa drzi lode, hrac musi uhnut)
    let lx, lz; const { hw } = lod.hitbox();
    if (naLodi) [lx, lz] = hracLokalne(lod, hrac); else { lx = rnd(-hw * 0.6, hw * 0.6); lz = rnd(-lod.stat.dlzka * 0.3, lod.stat.dlzka * 0.3); }
    t.cil = { lx: THREE.MathUtils.clamp(lx, -hw, hw), lz: THREE.MathUtils.clamp(lz, -lod.stat.dlzka / 2 + 1, lod.stat.dlzka / 2 - 1) };
    t.kruh = kruh(KR.chapadlo.polomerSlam, 0xff3020);
  } else if (typ === 'sweep') {
    const lz = naLodi ? hracLokalne(lod, hrac)[1] : rnd(-lod.stat.dlzka * 0.3, lod.stat.dlzka * 0.3);
    t.cil = { lz: THREE.MathUtils.clamp(lz, -lod.stat.dlzka / 2 + 2, lod.stat.dlzka / 2 - 2) }; t.lz = t.cil.lz;
    t.stuha = stuha(lod.hitbox().hw * 2 + 6, KR.chapadlo.sirkaSweep * 2, 0xff5020);
    const [bx, bz] = zLokalnych(lod, t.strana * (lod.hitbox().hw + 5), t.lz); t.B.x = bx; t.B.z = bz;
  } else {
    t.cil = { lz: THREE.MathUtils.clamp(t.lz, -lod.stat.dlzka * 0.3, lod.stat.dlzka * 0.3) };
    t.kruh = kruh(lod.hitbox().hw + 2.5, 0xc040ff); t.kruh.userData.ob = true;
    oznam('⚠ Chápadlo sa chystá obtočiť loď – odsekni ho!');
  }
  zvuky.napriah();
}
function ranChapadlo(t, dmg, bod) {
  if (t.stav === 'padlo' || t.stav === 'ustup' || t.stav === 'vynara' && t.ext < 0.5) return;
  t.hp -= dmg; t.blik = 0.3;
  const b = bod || t.hit[0];
  pena(b.x, b.y, b.z, 10, 3, 0xe090c0);
  if (t.hp <= 0) odsekni(t);
  return t;
}
function odsekni(t) {
  t.stav = 'padlo'; t.padT = 2.2; zrusKruh(t.kruh); zrusKruh(t.stuha); t.kruh = t.stuha = null;
  zvuky.chapadloSek(); otras(0.08); bojStav.hitstop = Math.max(bojStav.hitstop, 0.12);
  pena(t.hit[0].x, t.hit[0].y, t.hit[0].z, 30, 5, 0xc06080);
  if (S.e && !S.e.mrtvy && S.faza === 1) { ublizBossovi(S.e, S.e.def.zdravie * KR.chapadlo.ubytok); oznam(`✂ Chápadlo odseknuté! Kraken: ${Math.max(0, Math.round(S.e.hp / S.e.def.zdravie * 100))} %`); }
  S.odsekle = (S.odsekle || 0) + 1;
}
function zrusChapadlo(t) {
  scena.remove(t.g); for (const c of t.terc) odoberTerc(c); zrusKruh(t.kruh); zrusKruh(t.stuha);
  t.mat.dispose();
  const i = S.ch.indexOf(t); if (i >= 0) S.ch.splice(i, 1);
}
function zrusVsetkyChapadla(plynule = false) {
  for (const t of [...S.ch]) { if (plynule && t.stav !== 'padlo') { t.stav = 'ustup'; t.t = 1; zrusKruh(t.kruh); zrusKruh(t.stuha); t.kruh = t.stuha = null; } else zrusChapadlo(t); }
}

// svetovy bod z lokalnych suradnic lode (lx, lz) vo vyske y nad palubou
function zLod(lod, lx, lz, y, out) { const [x, z] = zLokalnych(lod, lx, lz); return out.set(x, y, z); }

function aktChapadlo(t, dt, cas, hrac) {
  const lod = ship(), { hw } = lod.hitbox(), K = KR.chapadlo, dk = palubaY(lod), vz = hladina(t.B.x, t.B.z, cas);
  t.t -= dt; t.zivot += dt; t.blik = Math.max(0, t.blik - dt);
  const naLodi = ctx.naLodi();
  // vzdialenost od lode: stiahne sa, ked lod odplavala
  const dl = Math.hypot(t.B.x - lod.poz.x, t.B.z - lod.poz.y);
  if (dl > K.maxVzd && t.stav !== 'obtoc' && t.stav !== 'padlo' && t.stav !== 'ustup') { t.stav = 'ustup'; t.t = 1; zrusKruh(t.kruh); zrusKruh(t.stuha); t.kruh = t.stuha = null; }
  const dir = vv.set(lod.poz.x - t.B.x, 0, lod.poz.y - t.B.z).normalize();
  let arch = 2.5, wig = 0.9, tipExt = t.ext;
  const tip = t.tipC;
  switch (t.stav) {
    case 'vynara':
      t.ext = Math.min(1, t.ext + dt); if (t.ext >= 1) { t.stav = 'idle'; t.t = rnd(1.0, 2.0); }
      tip.set(t.B.x + dir.x * 6, vz + 4.2, t.B.z + dir.z * 6); break;
    case 'idle': case 'oddych':
      tip.set(t.B.x + dir.x * 6.5 + Math.sin(cas * 1.3 + t.ph) * 1.2, vz + 4.4 + Math.sin(cas * 1.7 + t.ph) * 0.7, t.B.z + dir.z * 6.5);
      if (t.t <= 0) {
        if (t.utokov >= (t.jedenUtok ? 1 : K.zivotUtokov)) { t.stav = 'ustup'; t.t = 1.1; } else if (S.ch.filter(c => c.stav === 'napriah' || c.stav === 'utok').length >= KR.chapadlo.naraz || (S.utokKoniec ?? 0) > cas - KR.chapadlo.pauza) { t.t = 0.5; } else if (S.faza !== 2 || t.jedenUtok) { zacniUtok(t, hrac); } else { t.stav = 'ustup'; t.t = 1; }
      } break;
    case 'napriah': {
      const k = 1 - Math.max(t.t, 0) / t.T;
      if (t.typ === 'slam') {
        zLod(lod, t.cil.lx, t.cil.lz, dk, vv2); const [x, z] = [vv2.x, vv2.z];
        tip.set(x, dk + 3 + 6.5 * k, z); wig = 0.12 + 0.25 * k; arch = 4;
        t.kruh.position.set(x, dk + 0.15, z); t.kruh.userData.vypln.material.opacity = 0.1 + 0.4 * k;
      } else if (t.typ === 'sweep') {
        zLod(lod, t.strana * (hw + 3.5), t.cil.lz, dk + 2 + 2.5 * k, tip); wig = 0.2; arch = 4;
        const [x, z] = zLokalnych(lod, 0, t.cil.lz); t.stuha.position.set(x, dk + 0.16, z); t.stuha.rotation.y = lod.smer; t.stuha.material.opacity = 0.15 + 0.4 * k;
        const [bx, bz] = zLokalnych(lod, t.strana * (hw + 5), t.cil.lz); t.B.x = bx; t.B.z = bz;
      } else {
        const [bx, bz] = zLokalnych(lod, t.strana * (hw + 3), t.cil.lz); t.B.x += (bx - t.B.x) * Math.min(1, dt * 3); t.B.z += (bz - t.B.z) * Math.min(1, dt * 3);
        zLod(lod, t.strana * (hw + 1.5), t.cil.lz, vz + 3 + 3 * k, tip); wig = 0.5; arch = 3;
        const [x, z] = zLokalnych(lod, 0, t.cil.lz); t.kruh.position.set(x, vz + 0.2, z); t.kruh.rotation.y = lod.smer; t.kruh.scale.set(1, 1, 0.45 * lod.stat.dlzka / (hw + 2.5) * 0.5);
        t.kruh.userData.vypln.material.opacity = 0.1 + 0.3 * k;
      }
      if (t.t <= 0) {
        zrusKruh(t.kruh); zrusKruh(t.stuha); t.kruh = t.stuha = null; t.utokov++;
        if (t.typ === 'obtoc') { t.stav = 'obtoc'; t.t = 0; zvuky.chapadloPlesk(0.9); t.obtU = 0; }
        else { t.stav = 'utok'; t.t = t.typ === 'slam' ? 0.22 : 0.7; t.T = t.t; t.zasiahol = false; if (t.typ === 'sweep') zvuky.svist?.(); }
      } break;
    }
    case 'utok': {
      const k = 1 - Math.max(t.t, 0) / t.T;
      if (t.typ === 'slam') {
        zLod(lod, t.cil.lx, t.cil.lz, dk + 9 - 9 * Math.min(1, k * 1.6), tip); wig = 0; arch = 1;
        if (!t.zasiahol && k >= 0.6) {
          t.zasiahol = true; zvuky.chapadloPlesk(1); otras(0.1);
          const [x, z] = zLokalnych(lod, t.cil.lx, t.cil.lz); pena(x, dk + 0.3, z, 26, 5, 0xffffff); vybuchDreva(vv2.set(x, dk, z), 0.6);
          trupRana(K.dmgTrup.slam, '🐙 Chápadlo udrelo do paluby!');
          if (naLodi) { const [px, pz] = hracLokalne(lod, hrac); if (Math.hypot(px - t.cil.lx, pz - t.cil.lz) < K.polomerSlam + 0.3 && zranHraca(K.dmgHrac.slam)) { odhodHraca(lod, hrac, t.cil.lx, t.cil.lz, 7); oznam('Chápadlo ťa zasiahlo!'); } }
          else if (Math.hypot(hrac.poz.x - x, hrac.poz.z - z) < K.polomerSlam + 0.3) zranHraca(K.dmgHrac.slam);
        }
      } else {                                                 // zmietnutie: spicka prejde z jedneho boku na druhy
        const lx = t.strana * (hw + 3.5) * (1 - 2 * k);
        zLod(lod, lx, t.cil.lz, dk + 0.9 + Math.sin(k * Math.PI) * 0.5, tip); wig = 0.3; arch = 1.5;
        if (!t.zasiahol && k > 0.35 && k < 0.8) {
          if (naLodi && Math.abs(hracLokalne(lod, hrac)[1] - t.cil.lz) < K.sirkaSweep + 0.3 && zranHraca(K.dmgHrac.sweep)) {
            t.zasiahol = true; odhodHraca(lod, hrac, hracLokalne(lod, hrac)[0] - t.strana * 3, t.cil.lz, 11); oznam('Chápadlo ťa zmietlo po palube!');
          }
        }
        if (!t.sweepT) { t.sweepT = true; trupRana(K.dmgTrup.sweep, '🐙 Chápadlo zmietlo palubu!'); zvuky.chapadloPlesk(0.9); otras(0.06); }
      }
      if (t.t <= 0) { t.stav = 'oddych'; S.utokKoniec = cas; t.t = rnd(1.4, 2.4); t.sweepT = false; if (t.utokov >= (t.jedenUtok ? 1 : K.zivotUtokov)) t.t = 0.5; } break;
    }
    case 'obtoc': {
      t.obtU += dt; arch = 0; wig = 0.15;
      lod.rych.multiplyScalar(Math.exp(-0.5 * dt));
      const [bx, bz] = zLokalnych(lod, t.strana * (hw + 3), t.cil.lz); t.B.x = bx; t.B.z = bz;
      if ((t.obt = (t.obt || 0) - dt) <= 0) { t.obt = 1; trupRana(K.dmgTrup.obtoc, '🐙 Chápadlo drví trup!'); zvuky.chapadloPlesk(0.5); otras(0.04); pena(lod.poz.x, vz + 0.3, lod.poz.y, 5, 2); }
      tip.set(0, 0, 0); break;
    }
    case 'ustup':
      t.ext = Math.max(0, t.ext - dt * 1.0); tip.set(t.B.x + dir.x * 5, vz + 3, t.B.z + dir.z * 5); if (t.ext <= 0) { zrusChapadlo(t); return; } break;
    case 'padlo':
      t.padT -= dt; t.ext = Math.max(0, t.padT / 2.2); tip.set(t.B.x + dir.x * 4, vz - 0.3 * (2.2 - t.padT), t.B.z + dir.z * 4); wig = 1.6 * (t.padT / 2.2); arch = 0.5;
      if (t.padT <= 0) { zrusChapadlo(t); return; } break;
  }
  // geometria: bezier od zakladne k spicke (alebo kruh okolo trupu pri obtoceni)
  const P = t.pts, B = t.B; B.y = vz - 2;
  if (t.stav === 'obtoc') {
    const y0 = dk - 0.2, rx = hw + 0.5, ry = 1.9, th0 = t.strana > 0 ? 0 : Math.PI;
    for (let i = 0; i <= NSEG; i++) {
      const s = i / NSEG;
      if (s < 0.3) { const a = s / 0.3, st = t.strana; zLod(lod, st * (hw + 3) + (st * rx - st * (hw + 3)) * a, t.cil.lz, vz - 2 + (y0 - vz + 2) * a * a, P[i]); P[i].x += Math.sin(cas * 3 + i) * 0.1; }
      else { const th = th0 + (s - 0.3) / 0.7 * Math.PI * 1.85 * -t.strana * 1, lx = Math.cos(th) * rx, y = y0 + 0.4 + Math.sin(th) * ry; zLod(lod, lx, t.cil.lz + (s - 0.65) * 0.8, Math.max(y, vz - 0.3), P[i]); }
    }
    t.tip.copy(P[NSEG]);
    zLod(lod, 0, t.cil.lz, y0 + 0.4 + ry, t.hit[0]); t.hit[1].copy(P[Math.floor(NSEG * 0.45)]);
  } else {
    const ex = Math.max(t.ext, 0.001);
    const tp = vv2.copy(tip); tp.y = B.y + (tp.y - B.y) * ex; tp.x = B.x + (tp.x - B.x) * ex; tp.z = B.z + (tp.z - B.z) * ex;
    const cx = (B.x + tp.x) / 2, cy = Math.max(B.y, tp.y) + arch * ex, cz = (B.z + tp.z) / 2;
    const px = -(tp.z - B.z), pz = tp.x - B.x, pl = Math.hypot(px, pz) || 1;
    for (let i = 0; i <= NSEG; i++) {
      const s = i / NSEG, a = (1 - s) * (1 - s), b = 2 * s * (1 - s), c = s * s, w = Math.sin(cas * 2.2 + s * 5 + t.ph) * wig * s * (1 - 0.3 * s) * ex;
      P[i].set(a * B.x + b * cx + c * tp.x + px / pl * w, a * B.y + b * cy + c * tp.y, a * B.z + b * cz + c * tp.z + pz / pl * w);
    }
    t.tip.copy(P[NSEG]); t.hit[0].copy(P[NSEG - 1]); t.hit[1].copy(P[Math.floor(NSEG * 0.62)]);
  }
  // meshe clankov
  for (let i = 0; i < NSEG; i++) {
    const a = P[i], b = P[i + 1], m = t.seg[i], d = vv.subVectors(b, a), l = d.length() || 0.01, r = 0.62 * (1 - i / NSEG * 0.82) + 0.1;
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.copy(qq.setFromUnitVectors(UP, d.multiplyScalar(1 / l))); m.scale.set(r, l * 1.05, r);
  }
  t.bulb.position.copy(P[NSEG]); t.bulb.scale.setScalar(0.22);
  t.mat.emissive.setHex(t.blik > 0 ? 0xff2010 : t.stav === 'napriah' ? 0xff3010 : 0x000000);
  t.mat.emissiveIntensity = t.blik > 0 ? 1.2 : t.stav === 'napriah' ? 0.35 + 0.35 * Math.sin(cas * 18) : 0;
  t.g.visible = t.ext > 0.02;
}

// zasah z paluby: bliz k niektoremu zraniteľnemu bodu chapadla; vrati pseudo-nepriatelov (boj.js z nich cita x, z, g.position.y)
function udriChapadla(x, z, fx, fz, dmg, o) {
  if (S.mode !== 'lod' || !S.ch.length || o.zHlavy) return null;
  const dosah = (o.dosah ?? 2.3) + 1.1, ciele = [];
  for (const t of S.ch) {
    if (t.stav === 'padlo' || t.stav === 'ustup' || t.ext < 0.5) continue;
    let nd = 1e9, nb = null;
    for (const h of t.hit) { const d = Math.hypot(h.x - x, h.z - z); if (d < nd) { nd = d; nb = h; } }
    const hy = ctx.hrac.poz.y;
    if (nd > dosah || Math.abs(nb.y - hy) > 4.5) continue;
    ciele.push({ t, d: nd, nb });
  }
  if (!ciele.length) return null;
  ciele.sort((a, b) => a.d - b.d);
  const vyber = o.vsetkych ? ciele : ciele.slice(0, 1), out = [];
  for (const c of vyber) { ranChapadlo(c.t, dmg, c.nb); zvuky.zasah(); out.push({ x: c.nb.x, z: c.nb.z, hp: c.t.hp, g: { position: { y: c.nb.y - 0.9 } }, def: { boss: false, meno: 'Chápadlo' }, mrtvy: false }); }
  return out;
}

// ---------- hlava (faza 2/3/finale) ----------
const hlavaPoz = (e, out) => out.set(e.x, (e.yOvr ?? KR.hladina) + KR.hlava.vyskaTerca, e.z);
function pripojHlavuTerc() {
  if (S.hTerc) return;
  S.hStred = new THREE.Vector3();
  S.hTerc = pridajTerc({ poloha: () => hlavaPoz(S.e, S.hStred), polomer: KR.hlava.tvar, vlastnik: 'kraken', krakenCiel: true, aktivny: () => !!S.e && !S.e.nepristupny && !S.e.mrtvy,
    zasah: (dmg, info) => {
      const e = S.e, f = S.H.stav === 'final' ? KR.hlava.finaleNasobok : 1;
      const dir = info?.rychlost?.clone().normalize() || new THREE.Vector3(0, 0, 1), bod = info?.bod || S.hStred;
      const o = { dosah: 40, kuzel: -2, vsetkych: false, strela: { poz: bod.clone(), rych: dir.clone().multiplyScalar(40) }, aoe: false };
      zasahHlavy(e, o, bod, dir, dmg * f);
    } });
}
function zasahHlavy(e, o, bod, dir, dmg) {                      // cez udriNepriatela: slabe miesto (oko x2,5 + omracenie), cisla zivotov
  const l = Math.hypot(dir.x, dir.z) || 1;
  udriNepriatela(e.x - dir.x / l * 0.25, e.z - dir.z / l * 0.25, dir.x / l, dir.z / l, dmg, { ...o, zHlavy: true });
}

const OP = { trosky: 'trosky', atrament: 'atrament', vir: 'vir', chapadla: 'vrh' };
function vyberHlavuUtok() {
  const zoz = S.faza >= 3 ? ['trosky', 'vir', 'chapadla', 'atrament', 'trosky'] : ['trosky', 'atrament', 'vir', 'trosky', 'chapadla'];
  S.hCyklus = ((S.hCyklus ?? -1) + 1 + Math.floor(Math.random() * 2)) % zoz.length;
  let u = zoz[S.hCyklus]; if (u === S.hPosledny) u = zoz[(S.hCyklus + 1) % zoz.length];
  return (S.hPosledny = u);
}
function hlavaPoloha(lod, dt, rychlost) {                       // kruzi okolo stredu laguny
  S.orb += KR.hlava.orbitW * rychlost * dt;
  S.orbR = (S.orbR ?? KR.hlava.orbitR) + (KR.hlava.orbitR - (S.orbR ?? KR.hlava.orbitR)) * Math.min(1, dt * 0.12);
  const e = S.e, R = S.orbR;
  e.x = S.cx + Math.cos(S.orb) * R; e.z = S.cz + Math.sin(S.orb) * R;
}
function natocHlavu(e, lod, dt) { const ang = Math.atan2(lod.poz.x - e.x, lod.poz.y - e.z); let d = ((ang - e.hd + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; e.hd += d * Math.min(1, 2.2 * dt); }

function modelDekor() {                                         // dokresli model krakena: vysoky plast, plutvy, svietiace bodky (len v suboji z lode)
  const g = new THREE.Group(), kuza = new THREE.MeshStandardMaterial({ color: 0x7a2a62, roughness: 0.5, emissive: 0x30081c, emissiveIntensity: 0.6 });
  const bio = new THREE.MeshStandardMaterial({ color: 0x80ff60, emissive: 0x70ff50, emissiveIntensity: 2.2 });
  const plast = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12).scale(1.05, 2.2, 1.3), kuza); plast.position.set(0, 3.1, -0.9); plast.rotation.x = -0.25; g.add(plast);
  for (const s of [-1, 1]) { const pl = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.9, 6).scale(1, 1, 0.25), kuza); pl.position.set(s * 1.0, 4.0, -1.6); pl.rotation.z = -s * 0.9; g.add(pl); }
  for (let i = 0; i < 14; i++) { const a = i * 2.4, b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), bio); b.position.set(Math.cos(a) * 0.95, 2.0 + (i % 7) * 0.45, -0.9 + Math.sin(a) * 1.15 - (i % 7) * 0.08); g.add(b); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function aktMierku(e, dt) {                                      // v suboji z lode je hlava velka (nad sťažňami), inak povodna
  const ciel = S.velky ? KR.hlava.mierka : 3;
  e.sc = dolu(e.sc, ciel, 2, dt); e.g.scale.setScalar(e.sc);
}
function aktHlavu(dt, cas, hrac) {
  const e = S.e, H = S.H, lod = ship(), K = KR.hlava, vz = hladina(e.x, e.z, cas);
  if (e.mrtvy) return;
  if (S.final > 0) S.final -= dt;
  H.t -= dt;
  if (e.omraceny > 0 || (e.stav === 'oddych' && (H.stav === 'napriah' || H.stav === 'utok'))) {   // slabe miesto prerusilo utok
    if (H.stav === 'napriah' || H.stav === 'utok') { zrusHlavuUtok(); H.stav = 'oddych'; H.t = 1.8; e.omraceny = Math.max(e.omraceny || 0, 0); oznam('💥 Zásah do oka! Kraken je omráčený'); otras(0.12); }
  }
  const pod = H.stav === 'ponor' || H.stav === 'pod';
  const ciel = pod ? KR.ponorH : KR.hladina;
  if (H.stav !== 'vynor') e.yOvr = dolu(e.yOvr ?? KR.ponorH, ciel, H.stav === 'ponor' ? 2.2 : 3, dt);
  e.nepristupny = pod || H.stav === 'vynor' && H.t > K.vynor * 0.45;
  switch (H.stav) {
    case 'vynor':                                              // vynorenie: hlava vystreli z vody, vlny, rev
      e.yOvr = THREE.MathUtils.lerp(KR.ponorH, KR.hladina, 1 - Math.pow(Math.max(H.t, 0) / H.T, 2)); hlavaPoloha(lod, dt, 0.3); natocHlavu(e, lod, dt);
      if (Math.random() < dt * 16) pena(e.x + rnd(-12, 12), vz + 0.5, e.z + rnd(-12, 12), 3, 6);
      for (let i = 0; i < 4; i++) castice.vypust(e.x + rnd(-8, 8), (e.yOvr ?? 0) + rnd(3, 20), e.z + rnd(-8, 8), 0, -2, 0, 0xd8f0ff, 1.4, 9);   // voda steka z hlavy
      otras(0.035);
      if (H.t <= 0) { H.stav = 'idle'; H.t = rnd(...(S.faza >= 3 ? K.oddych3 : K.oddych)); spl(e.x, e.z, 2.5); otras(0.15); zvuky.krakenVynor(); }
      break;
    case 'idle': case 'oddych':
      hlavaPoloha(lod, dt, S.faza >= 3 ? 1.5 : 1); natocHlavu(e, lod, dt);
      if (S.final > 0 && S.faza >= 3 && S.finaleAktiv) { H.stav = 'final'; break; }
      if (H.t <= 0) {
        if (S.faza >= 3 && !S.finaleAktiv && S.h3Utokov >= 2) { zacniPonor(); break; }
        zacniHlavuUtok(hrac);
      } break;
    case 'napriah': {
      hlavaPoloha(lod, dt, 0.5); natocHlavu(e, lod, dt);
      if (H.typ === 'trosky') for (const r of H.rinky) { r.userData.vypln.material.opacity = 0.1 + 0.4 * (1 - H.t / H.T); }
      if (H.t <= 0) vykonajUtok(hrac);
    } break;
    case 'utok':
      natocHlavu(e, lod, dt); if (H.t <= 0) { H.stav = 'oddych'; H.t = rnd(...(S.faza >= 3 ? K.oddych3 : K.oddych)); S.h3Utokov = (S.h3Utokov || 0) + 1; } break;
    case 'ponor':
      if (H.t <= 0) { H.stav = 'pod'; H.t = K.pod; zvuky.krakenDunenie(1.2); pripravVynor(lod); } break;
    case 'pod': {                                              // pod vodou: bubliny na ceste a kruh varovania
      const k = 1 - H.t / K.pod; S.orb = H.a0 + (H.a1 - H.a0) * k; S.orbR = H.r0 + (H.r1 - H.r0) * k;
      e.x = S.cx + Math.cos(S.orb) * S.orbR; e.z = S.cz + Math.sin(S.orb) * S.orbR;
      if (Math.random() < dt * 20) pena(e.x, vz + 0.3, e.z, 2, 2, 0xcfe8f0);
      H.rinok.position.set(H.vx, vz + 0.25, H.vz); H.rinok.userData.vypln.material.opacity = 0.1 + 0.45 * k;
      if (Math.random() < dt * 14) { const a = rnd(0, 6.28), r = rnd(2, K.polomerVynoru); pena(H.vx + Math.cos(a) * r, vz + 0.3, H.vz + Math.sin(a) * r, 2, 2.5, 0xcfe8f0); }
      if (H.t <= 0) vynorInde(lod, hrac);
    } break;
    case 'final':
      natocHlavu(e, lod, dt); hlavaPoloha(lod, dt, 0.25);
      if (S.final <= 0) { oznam('Kraken sa ponára a lieči si rany…'); e.hp = Math.min(e.def.zdravie, e.hp + e.def.zdravie * K.finaleVylieci); S.finaleAktiv = false; e.hpFloor = e.def.zdravie * KR.fazy[2] - 1; zacniPonor(); }
      break;
  }
  S.orbR = S.orbR ?? K.orbitR;
  if (!pod && H.stav !== 'vynor' && Math.random() < dt * 9) castice.vypust(e.x + rnd(-8, 8), (e.yOvr ?? 0) + rnd(4, 18), e.z + rnd(-8, 8), 0, -1, 0, 0xd8f0ff, 1.2, 9);
  // mapovanie na stav modelu (animacia chapadiel, oko, tlama): napriah/utok/oddych
  if (H.stav === 'napriah') { e.stav = 'napriah'; e.typ = OP[H.typ] || H.typ; e.napT = H.T; e.t = H.t; }
  else if (H.stav === 'utok') { e.stav = 'utok'; e.typ = OP[H.typ] || H.typ; e.t = 0.2; }
  else if (H.stav === 'final') { e.stav = 'napriah'; e.typ = 'final'; e.napT = 1; e.t = 0.12; }
  else { e.stav = 'honi'; e.typ = 'klepeto'; e.t = 1; e.napT = 1; }
}
function zrusHlavuUtok() { const H = S.H; for (const r of H.rinky || []) zrusKruh(r); H.rinky = []; if (H.rinok && H.stav !== 'pod') { zrusKruh(H.rinok); H.rinok = null; } }
function zacniHlavuUtok(hrac) {
  const H = S.H, K = KR.hlava, lod = ship(), u = vyberHlavuUtok();
  H.typ = u; H.stav = 'napriah'; H.rinky = [];
  const T = u === 'atrament' ? K.atramentNapriah : u === 'vir' ? K.virNapriah : u === 'chapadla' ? 1.0 : K.napriah;
  H.t = H.T = T; zvuky.napriah(); S.e.omracPauza = 0;
  if (u === 'trosky') {
    const n = K.pocetTroskov[Math.min(2, S.faza - 1)] + (S.finaleAktiv ? 0 : 0), e = S.e;
    H.ciele = [];
    for (let i = 0; i < n; i++) {                              // ciel = predpokladana poloha lode v case dopadu (+ rozptyl)
      const let_ = Math.hypot(lod.poz.x - e.x, lod.poz.y - e.z) / 30 + T;
      const [lx, lz] = [rnd(-3, 3), rnd(-lod.stat.dlzka * 0.35, lod.stat.dlzka * 0.35)] ;
      const off = i === 0 ? [0, 0] : [rnd(-9, 9), rnd(-9, 9)];
      const [cx, cz] = zLokalnych(lod, lx, lz);
      const x = cx + lod.rych.x * let_ * (i === 0 ? 0.9 : 0.5) + off[0], z = cz + lod.rych.y * let_ * (i === 0 ? 0.9 : 0.5) + off[1];
      H.ciele.push({ x, z }); const r = kruh(KR.hlava.polomerTrosky, 0xff8030); r.position.set(x, 0.3, z); H.rinky.push(r);
    }
  } else if (u === 'vir') {
    oznam('🌀 Kraken rozvíril vír! Plachta a kormidlo proti stredu!'); zvuky.krakenVir();
  } else if (u === 'atrament') oznam('⚠ Kraken sa chystá striekať atrament!');
}
function vykonajUtok(hrac) {
  const H = S.H, K = KR.hlava, e = S.e, lod = ship();
  H.stav = 'utok'; H.t = 0.8; zvuky.utokNepr(); otras(0.06);
  if (H.typ === 'trosky') {
    const od = new THREE.Vector3(e.x, (e.yOvr ?? KR.hladina) + K.vyskaTerca * 1.2, e.z);
    for (const c of H.ciele) {
      const ciel = new THREE.Vector3(c.x, 1, c.z), dir = zamierSmer(od, ciel, K.rychTrosky, { vysoky: true }) || zamierSmer(od, ciel, K.rychTrosky + 25, { vysoky: true });
      if (dir) vystrelGulu(od, dir, K.rychTrosky, 'kraken', { dmg: K.dmgTrosky, tichy: false });
    }
    pena(e.x, od.y - 2, e.z, 20, 5);
    S.rinkyOdstran = S.rinky.filter(r => H.rinky.includes(r)); S.rinkyCas = 3.8; S.rinkyZ = H.rinky; H.rinky = [];
  } else if (H.typ === 'atrament') {
    S.atr = K.atrament; zvuky.krakenAtrament(); pena(e.x, e.yOvr + 5, e.z, 50, 6, 0x1a1030);
    for (let i = 0; i < 40; i++) castice.vypust(e.x + rnd(-2, 2), e.yOvr + 4, e.z + rnd(-2, 2), rnd(-8, 8), rnd(2, 9), rnd(-8, 8), 0x120a22, rnd(1.5, 2.8), 3);
  } else if (H.typ === 'vir') {
    S.vykon = K.vir; zvuky.krakenVir(1.3);
  } else if (H.typ === 'chapadla') {
    const n = S.faza >= 3 ? 3 : 2; for (let i = 0; i < n; i++) noveChapadlo('jeden', true);
  }
}
function zacniPonor() {
  const H = S.H; zrusHlavuUtok(); H.stav = 'ponor'; H.t = KR.hlava.ponor; S.h3Utokov = 0;
  zvuky.krakenDunenie(1.2); spl(S.e.x, S.e.z, 2.5); otras(0.1);
}
function pripravVynor(lod) {                                    // kam sa vynori: pred lod (predpokladana poloha o ~4 s), v lagune
  const H = S.H, T = KR.hlava.pod, e = S.e;
  let x = lod.poz.x + lod.rych.x * (T + 1.2), z = lod.poz.y + lod.rych.y * (T + 1.2);
  const d = Math.hypot(x - S.cx, z - S.cz), dm = KR.polomerLaguny - 25; if (d > dm) { x = S.cx + (x - S.cx) / d * dm; z = S.cz + (z - S.cz) / d * dm; }
  H.vx = x; H.vz = z; H.a0 = S.orb; H.r0 = Math.hypot(e.x - S.cx, e.z - S.cz);
  H.a1 = H.a0 + (Math.atan2(z - S.cz, x - S.cx) - H.a0 + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  H.r1 = Math.hypot(x - S.cx, z - S.cz);
  H.rinok = kruh(KR.hlava.polomerVynoru, 0xff3020); oznam('⚠ Kraken pláva pod vodou – pozor na kruh!');
}
function vynorInde(lod, hrac) {
  const H = S.H, K = KR.hlava, e = S.e;
  e.x = H.vx; e.z = H.vz; S.orb = Math.atan2(e.z - S.cz, e.x - S.cx); S.orbR = Math.hypot(e.x - S.cx, e.z - S.cz);
  zrusKruh(H.rinok); H.rinok = null;
  H.stav = 'vynor'; H.t = H.T = K.vynorPoPonore;
  zvuky.krakenVynor(1.4); otras(0.3); spl(e.x, e.z, 3); pena(e.x, 1, e.z, 60, 8);
  const d = Math.hypot(lod.poz.x - e.x, lod.poz.y - e.z);
  if (d < K.polomerVynoru + lod.stat.dlzka * 0.3) {              // vynoril sa pod lodou
    trupRana(K.dmgVynor, '🐙 Kraken sa vynoril pod lodou!');
    const ux = (lod.poz.x - e.x) / (d || 1), uz = (lod.poz.y - e.z) / (d || 1); lod.rych.x += ux * 5; lod.rych.y += uz * 5;
    if (ctx.naPalube()) { hrac.pal.vy = 6; hrac.pal.vx += 3; zranHraca(10); }
  }
}

// ---------- vir ----------
function aktVir(dt, cas, lod) {
  const cl = KR.vir, faza = S.faza, base = cl.zaklad[Math.min(3, faza)] ?? 0;
  S.vykon = Math.max(0, S.vykon - dt);
  const cielSila = S.vykon > 0 ? 1 : base;
  S.virSila = dolu(S.virSila, cielSila, 1.6, dt);
  virM.visible = S.virSila > 0.02 || S.mode === 'spi';
  virM.position.set(S.cx, hladina(S.cx, S.cz, cas) + 0.3, S.cz);
  const r = cl.polomer * (0.55 + 0.45 * S.virSila); virM.scale.setScalar(r); virM.rotation.y -= dt * (0.6 + 1.5 * S.virSila);
  virM.material.opacity = 0.25 + 0.4 * S.virSila;
  if (S.virSila > 0.05 && Math.random() < dt * 40 * S.virSila) { const a = rnd(0, 6.28), rr = rnd(8, r); castice.vypust(S.cx + Math.cos(a) * rr, 0.3, S.cz + Math.sin(a) * rr, -Math.sin(a) * 6 - Math.cos(a) * 1.5, 0.4, Math.cos(a) * 6 - Math.sin(a) * 1.5, 0xe0f4ff, rnd(0.8, 1.6), 0.5); }
  if (S.virSila > 0.02 && lod) {
    const dx = S.cx - lod.poz.x, dz = S.cz - lod.poz.y, d = Math.hypot(dx, dz) || 1;
    if (d < cl.polomer) {
      const k = Math.pow(1 - d / cl.polomer, 0.5) * S.virSila * cl.sila;
      lod.rych.x += dx / d * k * dt + -dz / d * k * 0.25 * dt; lod.rych.y += dz / d * k * dt + dx / d * k * 0.25 * dt;
      S.virPotah = +k.toFixed(2);
    } else S.virPotah = 0;
    if (d < 14 && S.faza >= 2) { S.virStred = (S.virStred || 0) - dt; if (S.virStred <= 0) { S.virStred = 1; trupRana(cl.dmgStred * Math.max(0.3, S.virSila), '🌀 Vír drví trup!'); otras(0.05); } }
  }
}

// pomoc pri mierení salvy: smer k hlave krakena, ak je na strane boku a v rozumnom uhle
function pomocSalvy(lod, dir, strana) {
  const e = S.e; if (S.mode !== 'lod' || !e || e.nepristupny || e.mrtvy || S.faza < 2 || lod !== S.lod) return null;
  const T = hlavaPoz(e, vv2.set(0, 0, 0)), od = new THREE.Vector3(lod.poz.x, lod.y + 3, lod.poz.y);
  const hx = T.x - od.x, hz = T.z - od.z, hl = Math.hypot(hx, hz) || 1, rx = Math.cos(lod.smer), rz = -Math.sin(lod.smer);
  if ((hx * rx + hz * rz) * strana <= 0) return null;
  const dl = Math.hypot(dir.x, dir.z) || 1, cosu = (dir.x * hx + dir.z * hz) / (dl * hl);
  if (cosu < Math.cos(0.45)) return null;
  const r = zamierSmer(od, T, 55); if (!r) return null;
  const k = 0.75, bx = dir.x / dl * (1 - k) + hx / hl * k, bz = dir.z / dl * (1 - k) + hz / hl * k, bl = Math.hypot(bx, bz) || 1, tg = r.y / (Math.hypot(r.x, r.z) || 1);
  return new THREE.Vector3(bx / bl, tg, bz / bl).normalize();
}

// ---------- ostatne: trosky (dopad gule), terce lode, atrament, HUD ----------
function priDopade(typ, bod, g) {
  if (S.mode !== 'lod' || g.vlastnik !== 'kraken') return;
  const lod = ship(); if (!lod) return;
  const [lx, lz] = naLokalne(lod, bod.x, bod.z), { hw, hl } = lod.hitbox();
  if (typ === 'terc') { otras(0.1); return; }
  if (Math.abs(lx) < hw + 2.5 && Math.abs(lz) < hl + 2.5) { trupRana(g.dmg * 0.6, '🪵 Troska dopadla na loď!'); otras(0.08); }
  else if (Math.abs(lx) < hw + 8 && Math.abs(lz) < hl + 8) otras(0.05);
}
function pridajTerceLode() {
  const lod = ship(); if (!lod || S.terceLode.length || !lod.poskod) return;
  S.lodTerc = lod;
  const n = Math.max(1, Math.round(lod.stat.dlzka / 5)), hw = lod.hitbox().hw;
  for (let i = 0; i < n; i++) {
    const lz = n === 1 ? 0 : (i / (n - 1) * 2 - 1) * (lod.stat.dlzka / 2 - 2), v = new THREE.Vector3();
    S.terceLode.push(pridajTerc({ poloha: () => zLod(lod, 0, lz, lod.y + 1.5, v), polomer: hw + 1.2, vlastnik: 'hrac',
      zasah: (dmg, info) => { if (info?.vlastnik === 'kraken') trupRana(dmg, '🪵 Troska zasiahla loď!'); } }));
  }
}
function odoberTerceLode() { for (const t of S.terceLode) odoberTerc(t); S.terceLode.length = 0; }

function aktInk(dt) {
  S.atr = Math.max(0, S.atr - dt);
  const k = S.atr > 0 ? Math.min(1, S.atr / 1.2, (KR.hlava.atrament - S.atr) / 0.5 + 0.0) : 0;
  ink.style.opacity = k.toFixed(3); ink.style.display = k > 0.01 ? 'block' : 'none';
}
function aktBar(dt) {
  const e = S.e, vid = e && !e.mrtvy && (S.mode === 'lod' || S.mode === 'peso');
  bar.hidden = !vid; if (!vid) return;
  const f = Math.max(0, e.hp / e.def.zdravie), nazov = ['', 'Chápadlá', 'Hlava', 'Zúrivosť'][S.faza] || '';
  bar.querySelector('i').style.width = (f * 100).toFixed(1) + '%';
  bar.querySelector('.f').textContent = S.mode === 'peso' ? 'dobojovanie pešo' : S.H.stav === 'final' ? `TLAMA OTVORENÁ! ${Math.ceil(S.final)} s` : `${S.faza}/3 · ${nazov}`;
  bar.className = (S.faza >= 3 ? 'z' : S.faza === 2 ? 'h' : '') + (S.H.stav === 'final' ? ' fin' : '');
  const v = bar.querySelector('.v'); const t = S.mode === 'lod' && S.faza === 1 ? `Chápadlá: ${S.ch.filter(c => c.stav !== 'padlo').length}` : '';
  if (v.textContent !== t) v.textContent = t;
}

// ---------- fazy ----------
const fazaPodlaHp = e => { const f = e.hp / e.def.zdravie; return f > KR.fazy[0] ? 1 : f > KR.fazy[1] ? 2 : 3; };
function zacniFazu(f, hrac) {
  const e = S.e, lod = ship(), predtym = S.faza;
  S.faza = f; S.h3Utokov = 0;
  zrusHlavuUtok(); if (S.H.rinok) { zrusKruh(S.H.rinok); }
  S.finaleAktiv = false; S.final = 0;
  if (f === 1) { S.velky = false; if (S.dekor) S.dekor.visible = false; e.nepristupny = true; e.hpFloor = undefined; S.H = { stav: 'spi', t: 0 }; e.x = S.cx; e.z = S.cz; e.yOvr = KR.ponor; S.spawnT = 1.5; return; }
  zrusVsetkyChapadla(true);
  S.velky = true; if (S.dekor) S.dekor.visible = true;
  e.hpFloor = f === 2 ? e.def.zdravie * KR.fazy[1] - 1 : e.def.zdravie * KR.fazy[2] - 1;
  e.nepristupny = true; pripojHlavuTerc(); S.orbR = KR.hlava.orbitR; S.orbR0 = S.orbR;
  const a = Math.atan2(lod.poz.y - S.cz, lod.poz.x - S.cx) + Math.PI + rnd(-0.5, 0.5); S.orb = a;
  e.x = S.cx + Math.cos(a) * S.orbR; e.z = S.cz + Math.sin(a) * S.orbR;
  S.H = { stav: 'vynor', t: KR.hlava.vynor, T: KR.hlava.vynor, rinky: [] };
  e.yOvr = KR.ponorH; zvuky.krakenRev(); otras(0.35); spl(e.x, e.z, 3); S.spawnT = 3;
  if (f === 2 && predtym) { oznam('🐙 Hlava krakena sa vynára! Pálte salvy – oko svieti pred útokom!'); }
  else if (f === 3 && predtym) { oznam('🐙 Kraken zbesnel! Ponára sa a vynára inde – sleduj kruhy na hladine!'); S.vykon = 6; }
}
function skontrolujFinale() {
  const e = S.e;
  if (S.faza === 3 && !S.finaleAktiv && e.hp <= e.def.zdravie * KR.fazy[2] && !e.mrtvy) {
    S.finaleAktiv = true; S.final = KR.hlava.finale; e.hpFloor = undefined; zrusVsetkyChapadla(true);
    oznam('🔥 KRAKEN JE SLABÝ – tlama otvorená! Salva do tlamy!'); zvuky.krakenRev(0.8); otras(0.2);
    if (S.H.stav === 'pod' || S.H.stav === 'ponor') { if (S.H.stav === 'ponor') pripravVynor(ship()); zrusKruh(S.H.rinok); S.H.rinok = null; vynorInde(ship(), ctx.hrac); }
    else { zrusHlavuUtok(); S.H = { stav: 'oddych', t: 0, rinky: [] }; }
  }
}

// ---------- prehra, koniec ----------
function zacniPrehru() {
  S.prehra = 4.5; zrusVsetkyChapadla(true); odoberTerceLode(); S.atr = 0; zrusHlavuUtok(); if (S.H.rinok) { zrusKruh(S.H.rinok); S.H.rinok = null; }
  oznam('💀 Loď sa potopila! Kraken ťa pustil…'); zvuky.krakenDunenie(1.4);
  ink.style.opacity = 0; S.hpPam = S.e.hp; S.prehraN = (S.prehraN || 0) + 1;
}
function nasadNaBreh(hrac) {
  const [bx, bz] = [S.o.x + S.o.kotol.vyplavenie[0], S.o.z + S.o.kotol.vyplavenie[1]];
  hrac.poz.set(bx, vyskaTerenu(bx, bz) + 0.6, bz); hrac.rych.set(0, 0, 0); hrac.vy = 0;
  oznam('Vlny ťa vyplavili na breh kotla. Kraken sa pritiahol k tvojej pláži – bojuj pešo, alebo sa vráť s opravenou loďou (G).');
}
function koniec() {
  S.konec = 1; S.vyhra = true; zrusVsetkyChapadla(true); odoberTerceLode(); S.atr = 0; S.vykon = 0;
  zvuky.krakenSmrt(); otras(0.35); bojStav.hitstop = Math.max(bojStav.hitstop, 0.35);
  oznam('☠ Kraken pomaly klesá do hlbín… more sa upokojuje. Z hladiny vypláva korisť!');
  spl(S.e.x, S.e.z, 4); pena(S.e.x, 1, S.e.z, 80, 9);
}

// ---------- modus a spawn ----------
function pripravBossa() {
  const maj = majaky.find(m => m.def.pasmo === 4);
  if (!maj || maj.porazeny || maj.lit) { S.maj = maj || null; return false; }
  const o = MENOVANE_OSTROVY.find(o => o.id === KR.ostrovId); if (!o) return false;
  S.maj = maj; S.o = o; S.cx = o.x; S.cz = o.z;
  if (!viryM.length && o.kotol) zalozViry(o);
  return true;
}
function zalozBossa() {
  const e = spawnNepriatela('kraken', S.cx, S.cz); if (!e) return;
  S.dekor = modelDekor(); e.g.add(S.dekor); S.dekor.visible = false; S.velky = false;
  S.e = e; e.suboj = S; e.riadim = true; e.nepristupny = true; e.yOvr = KR.ponor; e.priSmrti = () => { S.vykon = 0; };
  if (S.hpPam != null) e.hp = S.hpPam;
  S.maj.boss = e; S.faza = 0; S.H = { stav: 'spi', t: 0 }; pripojHlavuTerc();
  e.hd = 0;
}
function zrusBossa() {
  if (S.e) { S.hpPam = S.e.mrtvy ? null : S.e.hp; if (!S.e.mrtvy) odstranNepriatela(S.e); }
  zrusVsetkyChapadla(); odoberTerceLode(); if (S.hTerc) { odoberTerc(S.hTerc); S.hTerc = null; }
  if (S.maj && S.maj.boss === S.e) S.maj.boss = null;
  S.e = null; S.faza = 0; S.mode = 'spi'; S.atr = 0; S.vykon = 0; S.finaleAktiv = false; bar.hidden = true;
  for (const r of [...S.rinky]) zrusKruh(r);
}
function vstupDoModu(m, hrac) {
  const e = S.e, pred = S.mode; S.mode = m;
  if (m !== 'lod') { S.velky = false; if (S.dekor) S.dekor.visible = false; }
  if (m === 'lod') {
    S.lod = ctx.lod(); e.riadim = true; pripojHlavuTerc(); pridajTerceLode();
    if (!S.zacal) { S.zacal = true; oznam('🐙 Z hlbín sa ozve dunenie… KRAKEN! Chápadlá vychádzajú z vody!'); zvuky.krakenRev(); otras(0.3); }
    else oznam('🐙 Kraken sa vracia!');
    S.faza = 0; zacniFazu(fazaPodlaHp(e), hrac);
    if (S.faza === 1) S.H = { stav: 'start', t: 2.5 };
  } else if (m === 'peso') {
    zrusVsetkyChapadla(); odoberTerceLode(); S.atr = 0; S.vykon = 0; S.faza = 0;
    const [bx, bz] = [S.o.x + S.o.kotol.krakenPeso[0], S.o.z + S.o.kotol.krakenPeso[1]];
    e.x = bx; e.z = bz; e.riadim = false; e.nepristupny = false; e.yOvr = null; e.hpFloor = undefined; e.stav = 'honi'; e.hd = 0; e.omraceny = 0;
    e.faza2 = e.hp <= e.def.zdravie * 0.5;
  } else if (m === 'spi') {
    zrusVsetkyChapadla(); odoberTerceLode(); S.atr = 0; S.vykon = 0; S.faza = 0; S.finaleAktiv = false;
    e.riadim = true; e.nepristupny = true; e.yOvr = KR.ponor; e.x = S.cx; e.z = S.cz; e.hpFloor = undefined; S.H = { stav: 'spi', t: 0 };
    if (pred === 'lod') S.hpPam = e.hp;
  }
}

// ---------- hlavna aktualizacia (po aktualizujNepriatelov) ----------
export function aktualizujKraken(dt, cas, { lod, vKanoe, naPalube, hrac }) {
  if (!S.ok) return;
  dt = Math.min(dt, 0.1);
  if (!pripravBossa()) {
    if (S.e) { if (S.e.mrtvy) { zrusVsetkyChapadla(); odoberTerceLode(); if (S.hTerc) { odoberTerc(S.hTerc); S.hTerc = null; } S.e = null; S.mode = 'spi'; bar.hidden = true; } else zrusBossa(); }
    aktInk(dt); return;
  }
  S.nezr = Math.max(0, S.nezr - dt);
  const naLodi = vKanoe || naPalube;
  const dh = Math.hypot(hrac.poz.x - S.cx, hrac.poz.z - S.cz), dLod = lod ? Math.hypot(lod.poz.x - S.cx, lod.poz.y - S.cz) : 1e9;
  // varovanie pred vplavanim
  if (naLodi && dLod < KR.varujR && dLod > KR.startR && !S.varovane) {
    S.varovane = true;
    oznam(lod.dela ? '⚠ Krakenov kotol: voda sa tu točí… Z hlbín dunie. Priprav delá a opravné drevo!' : '⚠ Krakenov kotol: loď bez diel tu NEMÁ ŠANCU – kraken ju rozdrví! Vráť sa.');
  }
  if (dLod > KR.varujR + 60) S.varovane = false;
  // spawn / despawn strazcu
  if (!S.e && dh < 330 && !stavPreziti.mrtvy) zalozBossa();
  else if (S.e && !S.e.mrtvy && (dh > 460 && dLod > 460)) { zrusBossa(); return; }
  const e = S.e; if (!e) { aktInk(dt); return; }
  if (e.mrtvy) {                                               // koniec: lagunu upokojime, chapadla klesnu
    if (!S.konec) koniec();
    zrusVsetkyChapadla(true); for (const t of S.ch) aktChapadlo(t, dt, cas, hrac);
    S.vykon = 0; S.virSila = dolu(S.virSila, 0, 1.5, dt); virM.visible = S.virSila > 0.03; virM.material.opacity = 0.65 * S.virSila;
    aktInk(dt); aktBar(dt); castice.aktualizuj(dt); return;
  }
  S.lod = lod; aktMierku(e, dt);
  // vyber modu
  const lodVLagune = lod && dLod < KR.startR + (S.mode === 'lod' ? 25 : 0), lodOk = lod && lod.prevratCas <= 0 && lod.trup > 0.5;
  const blizkoLode = lod ? Math.hypot(hrac.poz.x - lod.poz.x, hrac.poz.z - lod.poz.y) < 45 : false;
  const [pbx, pbz] = [S.o.x + S.o.kotol.vyplavenie[0], S.o.z + S.o.kotol.vyplavenie[1]];
  let m;
  if (S.prehra > 0) m = 'prehra';
  else if (S.mode === 'lod' && lod && lodVLagune && !lodOk && !stavPreziti.mrtvy) { zacniPrehru(); m = 'prehra'; }
  else if (lod && lodVLagune && lodOk && (naLodi || blizkoLode) && !stavPreziti.mrtvy) m = 'lod';
  else if (!naLodi && Math.hypot(hrac.poz.x - pbx, hrac.poz.z - pbz) < 90) m = 'peso';
  else m = 'spi';
  if (m === 'prehra') S.mode = 'prehra'; else if (m !== S.mode) vstupDoModu(m, hrac);

  if (S.mode === 'prehra') {
    S.prehra -= dt;
    ink.style.opacity = Math.min(1, (4.5 - S.prehra) / 1.5, S.prehra / 1.0).toFixed(2); ink.style.display = 'block'; ink.classList.add('prehra');
    if (S.prehra <= 0) { ink.classList.remove('prehra'); ink.style.opacity = 0; nasadNaBreh(hrac); S.mode = 'po-prehre'; }
    S.virSila = dolu(S.virSila, 0, 1.5, dt); virM.visible = S.virSila > 0.03;
    aktBar(dt); castice.aktualizuj(dt); return;
  }
  // zivotny cyklus podla modu
  if (S.mode === 'lod') {
    if (S.lodTerc !== lod) { odoberTerceLode(); pridajTerceLode(); }
    const f = fazaPodlaHp(e);
    if (f > S.faza) zacniFazu(f, hrac);
    skontrolujFinale();
    // stvorenie chapadiel
    const K = KR.chapadlo;
    if (S.faza === 1 || S.faza === 3 && !S.finaleAktiv) {
      const hpF = e.hp / e.def.zdravie, cielPocet = S.faza === 1 ? (hpF < K.ubytokPocet[1] ? K.pocet[2] : hpF < K.ubytokPocet[0] ? K.pocet[1] : K.pocet[0]) : (S.H.stav === 'pod' || S.H.stav === 'ponor' ? 4 : 2);
      S.spawnT -= dt;
      if (S.H.stav !== 'start' && S.spawnT <= 0 && S.ch.filter(c => c.stav !== 'padlo' && c.stav !== 'ustup').length < cielPocet) { if (noveChapadlo()) S.spawnT = K.stagger; else S.spawnT = 0.5; }
    }
    if (S.faza === 1) {                                        // pod vodou: kraken sa nehybe, bubliny pod lodou
      if (S.H.stav === 'start') { S.H.t -= dt; otras(0.025); if (S.H.t <= 0) { S.H = { stav: 'spi', t: 0 }; S.spawnT = 0.2; } }
      if (Math.random() < dt * 4) pena(S.cx + rnd(-10, 10), 0.3, S.cz + rnd(-10, 10), 2, 2, 0xcfe8f0);
    } else aktHlavu(dt, cas, hrac);
    for (const t of [...S.ch]) aktChapadlo(t, dt, cas, hrac);
    aktVir(dt, cas, lod);
    if (S.rinkyCas > 0) { S.rinkyCas -= dt; if (S.rinkyCas <= 0) { for (const r of S.rinkyZ || []) zrusKruh(r); S.rinkyZ = []; } }
    if (!lodOk) { /* spracuje sa v dalsom snimku */ }
  } else if (S.mode === 'spi') {
    if (Math.random() < dt * 3) pena(S.cx + rnd(-8, 8), 0.3, S.cz + rnd(-8, 8), 2, 2, 0xcfe8f0);
    aktVir(dt, cas, null); virM.visible = true; virM.material.opacity = 0.3; virM.scale.setScalar(35);
    e.x = S.cx; e.z = S.cz;
  } else if (S.mode === 'peso') {
    S.virSila = dolu(S.virSila, 0, 2, dt); virM.visible = S.virSila > 0.03;
  }
  for (const m2 of viryM) m2.rotation.y -= dt * 0.7;
  aktInk(dt); aktBar(dt); castice.aktualizuj(dt);
}

// F: háčik pre kapitána v člne a hľadanosť (hladanost.js)
// vyhra plati aj po nacitani ulozenia (strazca majaka 4 je porazeny), inak by sa prieliv znova zatarasil
const porazil = () => S.vyhra || !!majaky.find(m => m.def.pasmo === 4)?.porazeny;
export const krakenPre = () => ({ boj: S.mode === 'lod' || S.mode === 'peso', vyhra: porazil(), x: S.cx, z: S.cz });

// ---------- ladenie z konzoly ----------
export function stavKraken() {
  const e = S.e;
  const r = {
    mod: S.mode, faza: S.faza, hp: e ? Math.round(e.hp) : null, hpPercent: e ? Math.round(e.hp / e.def.zdravie * 100) : null, mrtvy: !!e?.mrtvy, hlava: S.H.stav, utok: S.H.typ, final: Math.round(S.final),
    chapadla: S.ch.map(c => `${c.stav}${c.typ ? ':' + c.typ : ''}:${Math.round(c.hp)}`), odsekle: S.odsekle || 0, vir: +S.virSila.toFixed(2), virPotah: S.virPotah ?? 0, atrament: +S.atr.toFixed(1),
    poz: e ? [Math.round(e.x - S.cx), Math.round(e.z - S.cz)] : null, stred: [S.cx, S.cz], chapPoz: S.ch.filter(c => c.stav !== 'padlo' && c.stav !== 'ustup').flatMap(c => c.hit.map(h => [h.x, h.y, h.z])), nepristupny: !!e?.nepristupny, prehra: S.prehraN || 0, vyhra: porazil(),
  };
  r.skok = f => {
    if (!e) return 'kraken este nie je v lagune (priplav sa)';
    const Z = e.def.zdravie;
    if (f === 'final') e.hp = Z * KR.fazy[2] - 1; else e.hp = Z * (f === 1 ? 1 : f === 2 ? KR.fazy[0] - 0.01 : KR.fazy[1] - 0.01);
    e.hpFloor = undefined; return stavKraken();
  };
  r.start = () => { if (!S.e) return 'najprv priplav'; return 'staci vplavat do laguny (lod do ' + KR.startR + ' m od stredu)'; };
  r.pridajChapadla = (n = 1) => { for (let i = 0; i < n; i++) noveChapadlo(); return S.ch.length; };
  r.spustVir = (s = 1) => { S.vykon = 8 * s; return S.vykon; };
  r.spustAtrament = () => { S.atr = KR.hlava.atrament; return 'ok'; };
  r.odsek = () => { const t = S.ch.find(c => c.stav !== 'padlo'); if (t) odsekni(t); return !!t; };
  r.zabi = () => { if (e) { e.hpFloor = undefined; ublizBossovi(e, 1e6); } return 'ok'; };
  r.obnov = () => { if (S.e?.mrtvy) { S.e.smrt = 100; } const m = S.maj; zrusBossa(); if (m) { m.porazeny = false; m.boss = null; } S.hpPam = null; S.vyhra = false; S.zacal = false; S.konec = 0; S.prehraN = 0; return 'kraken obnoveny'; };   // dev: znova nastavi suboj
  r.sever = () => [S.cx, S.cz];
  r.potop = () => { const l = S.lod; if (l) { l.poskod(1e5); } return 'ok'; };
  return r;
}
