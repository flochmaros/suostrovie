// Infiltrácia E · Sabotáže a noc obety (čísla a texty: obsah/osada_sabotaz.js, zmluva: PLAN_INFILTRACIA.md).
// Sabotáže (každá raz -> INF.sabotaze, udalosti `sabotaz` a `lov`): prášok do rumu, voda do pušného prachu, zaklinené delo
// (klinec rieši pevnost_dela.js, tu sa len zaráta) a falošné svetlo, ktoré navedie hliadkový čln na útes.
// Noc obety (spln): čln so zajatcom vyvezie kapitán kanálom k Kotlu a nakŕmi krakena. Hráč môže zajatca odrezať (E)
// alebo čln potopiť delom -> noc útoku; keď obetu zmešká, príde o jedného námorníka (nikdy nie pod MIN_POSADKA).
// Noc útoku: poplach s oneskorením a posilami podľa počtu príprav.
// Napojenie (háčiky `// E:`): pirati.js, pirati_more.js (mokrý prach, čln na útes), npc.js (stavy 'obeta' / 'obetovany').
import { majaky } from './majak.js';
import * as THREE from 'three';
import { PEVNOST } from './pevnost.js';
import { INF, zmenKryt, nastavRezim, odhal, jeNaborar, prijmi, SKOKY, konzolaPomoc } from './infiltracia.js';
import { PR } from './osada_prace.js';
import { nociDoSplnu, nastavSplnO } from './pocasie.js';
import { cisloNoci } from './obsah/den_noc.js';
import { vyskaTerenu } from './svet.js';
import { vyskaVody } from './ocean.js';
import { trup } from './kanoe.js';
import { vytvorCloveka } from './ludia.js';
import { chapadloZoZeme } from './modely_bossov.js';
import { pridajTerc, odoberTerc, splech, vybuchDreva } from './delo.js';
import { vytvorCastice } from './castice.js';
import { pocet, odober, pridaj, vykresli } from './inventar.js';
import { spotrebuj, drziE } from './vstup.js';
import { zran } from './preziti.js';
import { zvuky } from './zvuk.js';
import { MIN_POSADKA } from './obsah/pirati.js';
import { SABOTAZE, SAB, RUM, PRACH, OBETA, NOC, RECI_OBETY, RECI_CESTA, RECI_OBRAD, RECI_VIDIA, RECI_UNIKOL, VIDI_VETY, STUDNA_POMOC } from './obsah/osada_sabotaz.js';

// z pirati.js: { scena, hrac, oznam, povedz, ludia, cas, spi(p), poplach(kam), posily(n, kam), namornici, dela, clny }
let S = null;
export const SB = {
  vedro: false,            // nesie vodu zo studne
  cln: -1,                 // index potopeného hliadkového člna (falošné svetlo)
  pend: null,              // číslo noci obety, ktorá práve čaká
  hotova: null,            // číslo poslednej vyriešenej noci obety
  zmeskane: 0,
  noc: null,               // noc útoku: { t: s do poplachu, alarm, trva: s od začiatku, prip, koniec }
};
const st = {
  hodina: 12, cas: 0, drz: 0, drzId: null, pauza: 0, varoval: false, delaPred: null, predVolni: null, hpDane: false,
  scena: null, titulok: null, titulokT: 0, lampa: null, vedro: null, svetlo: null, zara: null, dym: null,
};
const rnd = (a, b) => a + Math.random() * (b - a);
const vyber = a => a[Math.floor(Math.random() * a.length)];
const vzd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const noc = () => st.hodina >= 21 || st.hodina < 6;
const oknoObety = () => st.hodina >= OBETA.od || st.hodina < OBETA.do;

// ---------- účinky na pirátov (háčiky) ----------
const rum = () => INF.sabotaze.has('rum') && noc();
export const sabHluk = spiaci => (rum() ? (spiaci ? RUM.sluchSpiaci : RUM.sluch) : 1);
export const sabZrak = () => (rum() ? RUM.zrak : 1);
export const sabVstavanie = () => (rum() ? RUM.vstavanie : 1);
export const sabZlyha = (sanca = PRACH.piratZlyha) => INF.sabotaze.has('prach') && Math.random() < sanca;
export const sabZlyhaDelo = () => sabZlyha(PRACH.deloZlyha);
// kapitán sedí v člne -> ten v osade sa nekreslí ani nevníma
export const sabSkryty = p => !!(st.scena?.kapitan && p.kap);
// mokrý prach: namiesto výstrelu cvakne kohútik a z panvičky ide obláčik
export function sabCvak(x, y, z) {
  zvuky.cvak?.();
  for (let i = 0; i < 4; i++) st.dym?.vypust(x, y, z, rnd(-0.3, 0.3), rnd(0.2, 0.8), rnd(-0.3, 0.3), 0x6a6660, rnd(0.5, 1), -0.2);
}

// ---------- miesta a pomôcky ----------
// bod v lokálnych súradniciach budovy -> svet
function naB(id, lx, lz) {
  const w = PEVNOST.budovy.find(b => b.id === id), c = Math.round(Math.cos(w.rot)), s = Math.round(Math.sin(w.rot));
  return { x: w.x + lx * c + lz * s, y: w.y, z: w.z - lx * s + lz * c };
}
const miesto = ([x, z]) => ({ x, y: vyskaTerenu(x, z), z });
const blizko = (b, r = SAB.dosah, dy = 1.8) => vzd(S.hrac.poz, b) < r && Math.abs(S.hrac.poz.y - b.y) < dy;
function titulok(text, t = 4) {
  if (!st.titulok) { st.titulok = document.createElement('div'); st.titulok.id = 'sabTitulok'; document.body.appendChild(st.titulok); }
  st.titulok.textContent = text; st.titulok.hidden = false; st.titulokT = t;
}
// (vzdialenosť sa kontroluje tu: ďaleko od hráča sa zmysly nepočítajú a `vidi` by ostalo staré)
const svedok = () => S.ludia().find(p => p.c && !p.mrtvy && p.vidi && p.stav !== 'uspaty' && p.stav !== 'vzdal' && !S.spi(p) && vzd(p, S.hrac.poz) < 30);
function pristihnuty(p) {
  S.povedz(p, vyber(VIDI_VETY), 3, true);
  if (jeNaborar()) { zmenKryt(-SAB.kryt, 'sabotaz'); S.oznam('👁 Videli ťa pri sabotáži!'); }
  else if (INF.rezim === 'cudzinec') { odhal('sabotaz'); S.poplach(S.hrac.poz); }
}

// ---------- sabotáž ----------
export function sabotuj(id) {
  if (INF.sabotaze.has(id)) return false;
  INF.sabotaze.add(id);
  dispatchEvent(new CustomEvent('sabotaz', { detail: { id } }));
  dispatchEvent(new CustomEvent('lov', { detail: { typ: 'infiltracia', id: 'sabotaz' } }));
  zvuky.cink?.();
  S.oznam(`🗡 ${SABOTAZE[id].nazov}: ${SABOTAZE[id].hotovo}`);
  return true;
}
// drž E pri mieste; keď ťa niekto uvidí (tajne), sabotáž sa preruší. Vráti nápovedu.
function drz(dt, id, text, hotovo, { trvanie = SAB.drz, tajne = true } = {}) {
  if (st.drzId !== id) { st.drzId = id; st.drz = 0; }
  st.pouzite = true;
  if (!drziE() || st.pauza > 0) { st.drz = 0; return `${tajne && svedok() ? '👁 niekto sa díva · ' : ''}drž <kbd>E</kbd> ${text}`; }
  spotrebuj('KeyE');
  const p = tajne && svedok();
  if (p) { st.drz = 0; st.pauza = 3; pristihnuty(p); return null; }
  st.drz += dt;
  if (st.drz < trvanie) return `${text}… ${(st.drz / trvanie * 100) | 0} %`;
  st.drz = 0; st.pauza = 0.8;
  hotovo();
  return null;
}

function miestaSabotazi(dt) {
  if (!INF.sabotaze.has('rum')) {
    const b = naB(SAB.sudRum.bud, ...SAB.sudRum.lok);
    if (blizko(b)) {
      if (!pocet('uspavaci_prasok')) return 'Sud s rumom… Keby si mal uspávací prášok (1 jed + 2 kvet + 1 huba).';
      return drz(dt, 'rum', 'nasypať uspávací prášok do rumu', () => { odober('uspavaci_prasok', 1); vykresli(); sabotuj('rum'); });
    }
  }
  if (!INF.sabotaze.has('prach')) {
    if (!SB.vedro) {
      const s = PEVNOST.budovy.find(x => x.id === 'studna');
      if (blizko(s, 2.8, 2.5)) return drz(dt, 'studna', 'nabrať vodu do vedra', () => { SB.vedro = true; zvuky.pad?.(); S.oznam('🪣 ' + STUDNA_POMOC); }, { trvanie: 0.8, tajne: false });
    } else {
      for (const d of SAB.sudyPrach) {
        const b = naB(d.bud, ...d.lok);
        if (blizko(b)) return drz(dt, 'prach', 'vyliať vodu do sudov s prachom', () => { SB.vedro = false; zvuky.splech?.(); sabotuj('prach'); });
      }
    }
  }
  if (!INF.sabotaze.has('svetlo')) {
    const l = miesto(SAB.lampa);
    if (blizko(l, 3, 2.5)) {
      const c = volnyCln();
      if (!c) return 'Pirátska lampa na skale. Žiadna hliadka nie je na mori.';
      if (!noc()) return 'Pirátska lampa: v noci ňou lákajú lode na útesy. Počkaj na tmu.';
      return drz(dt, 'svetlo', 'prestaviť falošné svetlo na útes', () => navedCln(c));
    }
  }
  return null;
}

// ---------- falošné svetlo ----------
const volnyCln = () => [S.clny[2], S.clny[0], S.clny[1]].find(c => c && c.mrtvyCas === null && c.potapa < 0 && !c.vabi);
function navedCln(c) {
  [c.x, c.z] = SAB.clnOd;                                  // vracia sa z hliadky a ide podľa svetla
  c.smer = Math.atan2(c.x - SAB.utes[0], c.z - SAB.utes[1]);
  c.hon = false; c.vabi = SAB.utes;
  SB.cln = c.i;
  sabotuj('svetlo');
  titulok('Na mori zhasne a znova blikne lampáš – hliadka mieri rovno na tvoje svetlo.', 6);
}
function postavLampu() {
  const g = new THREE.Group();
  const drevo = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.95 });
  const kol = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 2.6, 7), drevo); kol.position.y = 1.3; g.add(kol);
  const rameno = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.8), drevo); rameno.position.set(0, 2.5, -0.32); g.add(rameno);
  const sklo = new THREE.MeshStandardMaterial({ color: 0x2a1c08, emissive: 0xffa030, emissiveIntensity: 3 });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.34, 8), sklo); lamp.position.set(0, 2.2, -0.66); g.add(lamp);
  const strecha = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.2, 8), drevo); strecha.position.set(0, 2.47, -0.66); g.add(strecha);
  for (let i = 0; i < 5; i++) {                              // kopa kameňov, ktorá kôl drží
    const k = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(0.25, 0.45)), new THREE.MeshStandardMaterial({ color: 0x55524c, roughness: 1, flatShading: true }));
    k.position.set(Math.cos(i * 1.26) * 0.42, 0.12, Math.sin(i * 1.26) * 0.42); g.add(k);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;           // žiara, ktorú vidno z mora
  const k = cv.getContext('2d'), gr = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,210,130,.9)'); gr.addColorStop(0.3, 'rgba(255,150,50,.35)'); gr.addColorStop(1, 'rgba(255,120,30,0)');
  k.fillStyle = gr; k.fillRect(0, 0, 64, 64);
  const ziara = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ziara.scale.setScalar(2.6); ziara.position.set(0, 2.2, -0.66); ziara.layers.set(1); g.add(ziara);
  g.scale.setScalar(1.45);
  g.userData.sklo = sklo; g.userData.ziara = ziara;
  return g;
}
function aktualizujLampu() {
  const l = st.lampa ??= (() => { const g = postavLampu(), b = miesto(SAB.lampa); g.position.set(b.x, b.y, b.z); S.scena.add(g); return g; })();
  const d = vzd(S.hrac.poz, l.position);
  l.visible = d < 450;
  if (!l.visible) return;
  // svetlo sa díva na more (-z modelu); po sabotáži je otočené na útes
  const ciel = INF.sabotaze.has('svetlo') ? SAB.utes : OBETA.cil;
  l.rotation.y = Math.atan2(l.position.x - ciel[0], l.position.z - ciel[1]);
  l.userData.sklo.emissiveIntensity = noc() ? 3 + Math.sin(st.cas * 7) * 0.4 : 0.15;
  l.userData.ziara.visible = noc();
}

// ---------- zaklinené delo ----------
function sledujDela() {
  const teraz = S.dela.map(k => k.zakline);
  if (st.delaPred && teraz.some((z, i) => z && !st.delaPred[i])) {
    const p = svedok();
    if (p) pristihnuty(p);
    sabotuj('delo');
  }
  st.delaPred = teraz;
}

// ---------- obeta: námorníci ----------
const volni = () => S.namornici.filter(n => n.stav === 'klietka');
const nezjedeni = () => S.namornici.filter(n => n.stav !== 'obetovany').length;
const znama = () => (PR.obeta || INF.prijatyCas != null) && !majaky.some(m => m.def.pasmo === 4 && m.porazeny);   // F: po krakenovi už niet komu obetovať
const udalostObety = (stav, n = SB.pend) => dispatchEvent(new CustomEvent('obeta', { detail: { noc: n, stav } }));
export const obetaStav = () => ({ pend: SB.pend, hotova: SB.hotova, zmeskane: SB.zmeskane, scena: st.scena?.faza ?? null, lodka: st.scena && [+st.scena.x.toFixed(1), +st.scena.zz.toFixed(1)], noc: SB.noc && { ...SB.noc } });

function zmeskana(n) {
  SB.hotova = n; SB.pend = null; SB.zmeskane++; st.varoval = false;
  const z = volni()[0];
  if (z && nezjedeni() > MIN_POSADKA) {
    z.stav = 'obetovany';
    S.oznam(`🌕 Spln minul. ${z.meno} skončil v Kotle. Ďalšia obeta o 8 nocí.`);
  } else S.oznam('🌕 Spln minul – piráti nakŕmili krakena stroskotancom. Ďalšia obeta o 8 nocí.');
  udalostObety('zmeskana', n);
}

function sledujObetu() {
  if (!znama() || SB.noc) return;
  const n = cisloNoci(st.cas), h = st.hodina;
  if (nociDoSplnu(st.cas) === 0 && (h >= 12 || h < OBETA.do) && SB.hotova !== n && SB.pend === null) SB.pend = n;
  if (SB.pend === null) return;
  const dnes = n === SB.pend && !(h >= OBETA.do && h < 12);
  if (dnes && h >= 19 && !st.varoval) { st.varoval = true; udalostObety('dnes'); S.oznam('🌕 Dnes je spln – o desiatej v noci povezú zajatca k Kotlu. Neľahni si spať!'); }
  if (st.scena) return;
  if (!dnes) return zmeskana(SB.pend);
  if (oknoObety() && vzd(S.hrac.poz, { x: OBETA.trasa[5][0], z: OBETA.trasa[5][1] }) < OBETA.dosah) zacniScenu();
}

// ---------- scéna: čln so zajatcom ----------
function modelClna() {
  const g = new THREE.Group();
  const drevo = new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.82, side: THREE.DoubleSide });
  const tmave = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.85 });
  const telo = new THREE.Mesh(trup(6.4, 1.15, 0.7, 0.4), drevo); telo.position.y = 0.5; g.add(telo);
  const podlaha = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 4.4), tmave); podlaha.position.y = 0.16; g.add(podlaha);
  for (const z of [-1.3, 0.3, 1.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(2, 0.08, 0.3), drevo); l.position.set(0, 0.52, z); g.add(l); }
  const vesla = [];
  for (const sx of [-1, 1]) {
    const v = new THREE.Group(); v.position.set(sx * 1.1, 0.62, 0.3);
    const ry = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6).rotateZ(Math.PI / 2), tmave); ry.position.x = sx * 0.7; v.add(ry);
    const list = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.18), tmave); list.position.x = sx * 1.95; v.add(list);
    g.add(v); vesla.push({ v, sx });
  }
  const tyc = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2, 6), tmave); tyc.position.set(0, 1.4, -2.4); g.add(tyc);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0x302008, emissive: 0xffb040, emissiveIntensity: 4 }));
  lamp.position.set(0, 2.45, -2.4); g.add(lamp);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { g, vesla };
}
function clovek(lod, def, x, y, z, hd, klip) {
  const c = vytvorCloveka(def);
  if (!c) return null;
  c.g.position.set(x, y, z); c.g.rotation.y = hd; lod.add(c.g); c.hraj(klip);
  return { c };
}

export function zacniScenu() {
  if (st.scena) return;
  const z = volni()[0] ?? null;
  const { g, vesla } = modelClna();
  const kap = S.ludia().find(p => p.kap);
  const kapZije = kap && !kap.mrtvy && kap.stav !== 'vzdal' && kap.stav !== 'uspaty';
  // čln má provu na -z modelu
  const k = clovek(g, kapZije ? { druh: 'kapitan' } : { druh: 'pirat', seed: 4242 }, 0, 0.2, 2.2, Math.PI, 'stoj');
  const veslari = [[-0.35, 0.3], [0.35, 1.6]].map(([x, zz], i) => clovek(g, { druh: 'pirat', seed: 7001 + i * 13, zbran: 'pistol' }, x, 0.05, zz, 0, 'sedenie')).filter(Boolean);
  const zajatec = clovek(g, { druh: 'namornik', variant: z ? z.def.variant : 2 }, 0, 0.05, -1.2, 0, 'sedenie');
  if (z) z.stav = 'obeta';
  S.scena.add(g);
  const [x, zz] = OBETA.trasa[0];
  const sc = st.scena = {
    g, vesla, k, veslari, zajatec, z, meno: z ? z.meno : 'Stroskotanec', kapitan: !!kapZije,
    x, zz, smer: Math.PI / 2, i: 1, faza: 'molo', t: 0, rec: 0, recT: 1, videny: false, strelT: 3, zlyhalPovedane: false, chap: null, terc: null,
  };
  const v = new THREE.Vector3();
  sc.terc = pridajTerc({
    poloha: () => v.set(sc.x, vyskaVody(sc.x, sc.zz, st.cas) + 0.7, sc.zz), polomer: 2.2, vlastnik: 'piratclun',
    zasah(dmg, info) { if (info?.vlastnik === 'hrac') potop(); },
  });
  umiestniScenu(0);
  S.oznam(`🌕 Na móle nakladajú zajatca do člna (${sc.meno}). Vezú ho kanálom k Kotlu!`);
}

function zrusScenu() {
  const sc = st.scena;
  if (!sc) return;
  for (const o of [sc.k, ...sc.veslari, sc.zajatec]) o?.c.zrus();
  if (sc.terc) odoberTerc(sc.terc);
  if (sc.chap) S.scena.remove(sc.chap.g);
  S.scena.remove(sc.g);
  sc.g.traverse(m => { if (m.isMesh && !m.isSkinnedMesh) { m.geometry.dispose(); m.material.dispose?.(); } });
  st.svetlo.intensity = st.zara.intensity = 0;
  if (sc.z?.stav === 'obeta') sc.z.stav = 'klietka';
  st.scena = null;
}

// zajatec je voľný: skočil z člna a dopláva k mólu, potom beží po zbraň
function zachran() {
  const sc = st.scena;
  if (!sc?.zajatec) return;
  splech(sc.x, sc.zz, 1.4);
  sc.zajatec.c.zrus(); sc.zajatec = null;
  const z = sc.z;
  if (z) {
    PEVNOST.klietky[z.i].otvor();
    Object.assign(z.poz, PEVNOST.lod.mostik);
    Object.assign(z, { stav: 'zbrojnica', t: 0, nav: null, vonku: true });
    dispatchEvent(new CustomEvent('lov', { detail: { typ: 'pevnost', id: 'oslobod' } }));
  }
  S.oznam(`🌊 ${sc.meno} skočil do vody! ${z ? 'Dopláva k mólu a beží po zbraň.' : 'Zachránil si mu život.'}`);
  S.povedz(sc.k, vyber(RECI_UNIKOL), 3.5, true);
  titulok('Kapitán: „' + RECI_UNIKOL[1] + '“', 4);
  sc.faza = 'utek'; sc.t = 0;
  zacniNoc(PEVNOST.lod.mostik);
}
// delová guľa: čln sa prevráti, zajatec sa dostane von
function potop() {
  const sc = st.scena;
  if (!sc || sc.faza === 'potapa') return;
  vybuchDreva(new THREE.Vector3(sc.x, vyskaVody(sc.x, sc.zz, st.cas) + 0.6, sc.zz), 2);
  if (sc.zajatec) zachran();
  sc.faza = 'potapa'; sc.t = 0;
  odoberTerc(sc.terc); sc.terc = null;
}

function umiestniScenu(dt) {
  const sc = st.scena, y = vyskaVody(sc.x, sc.zz, st.cas);
  const vesluje = sc.faza === 'plavba' || sc.faza === 'utek';
  sc.g.position.set(sc.x, y - 0.12, sc.zz);
  if (sc.faza === 'potapa') { sc.g.position.y -= sc.t * sc.t * 0.2; sc.g.rotation.set(sc.t * 0.1, sc.smer, sc.t * 0.55, 'YXZ'); }
  else sc.g.rotation.set(Math.sin(st.cas * 1.5) * 0.03, sc.smer, Math.sin(st.cas * 1.1) * 0.05, 'YXZ');
  for (const { v, sx } of sc.vesla) {
    const f = st.cas * 2.6;
    v.rotation.y = vesluje ? Math.sin(f) * 0.5 * sx : 0.9 * sx;
    v.rotation.z = (vesluje ? -0.22 + Math.cos(f) * 0.12 : -0.05) * sx;
  }
  st.svetlo.position.set(sc.x + Math.sin(sc.smer) * -2.4, y + 2.4, sc.zz + Math.cos(sc.smer) * -2.4);
  st.svetlo.intensity = noc() ? 14 : 0;
  for (const o of [sc.k, ...sc.veslari, sc.zajatec]) o?.c.aktualizuj(dt);
}
// posun po trase; spat = veslujú domov. Vráti true na konci.
function pluj(dt, spat) {
  const sc = st.scena;
  const bod = OBETA.trasa[sc.i] ?? OBETA.cil;
  const dx = bod[0] - sc.x, dz = bod[1] - sc.zz, d = Math.hypot(dx, dz);
  if (d < 1.5) {
    sc.i += spat ? -1 : 1;
    return spat ? sc.i < 0 : sc.i > OBETA.trasa.length;
  }
  const krok = Math.min(d, OBETA.rychlost * (spat ? 1.3 : 1) * dt);
  sc.x += dx / d * krok; sc.zz += dz / d * krok;
  const chce = Math.atan2(-dx, -dz);
  sc.smer += Math.atan2(Math.sin(chce - sc.smer), Math.cos(chce - sc.smer)) * Math.min(1, dt * 2);
  return false;
}
function hovor(kto, text, t = 3.6) {
  if (!kto) return;
  S.povedz(kto, text, t, true);
  if (vzd(S.hrac.poz, { x: st.scena.x, z: st.scena.zz }) < 90) titulok(`${kto === st.scena.k && st.scena.kapitan ? 'Kapitán' : 'Pirát'}: „${text}“`, t);
}

function strelba(dt, d) {
  const sc = st.scena;
  if (!sc.videny || d > OBETA.strelDosah || (sc.strelT -= dt) > 0 || !sc.veslari.length) return;
  sc.strelT = rnd(...OBETA.strelPauza);
  const p = vyber(sc.veslari), u = new THREE.Vector3();
  p.c.ustie(u);
  if (sabZlyha()) {
    sabCvak(u.x, u.y, u.z);
    if (!sc.zlyhalPovedane) { sc.zlyhalPovedane = true; hovor(p, 'Prach je mokrý?! Kto ho polial?!'); }
    return;
  }
  for (let i = 0; i < 10; i++) st.dym.vypust(u.x, u.y, u.z, rnd(-1, 1), rnd(0, 1), rnd(-1, 1), i < 3 ? 0xffc060 : 0xb8b4ac, i < 3 ? 0.12 : rnd(0.6, 1.3), -0.3);
  zvuky.delo(0.25, Math.max(0, 1 - d / 80));
  if (Math.random() < OBETA.strelPresnost) { zran(OBETA.strelDmg, 'nepriatel'); zvuky.zasah?.(); }
}

// chápadlo sa vynorí pri člne, omotá zajatca a stiahne ho
function chapadlo(dt) {
  const sc = st.scena;
  if (!sc.chap) {
    const ch = chapadloZoZeme();
    const s = Math.sin(sc.smer), c = Math.cos(sc.smer);
    ch.bx = sc.x - s * 1.2 + c * 3.6; ch.bz = sc.zz - c * 1.2 - s * 3.6;           // 3,6 m bokom od zajatca
    ch.g.scale.set(1.6, 1.3, 1.6);
    ch.g.rotation.y = Math.atan2(-c, s);                                             // ohýba sa (+z) k člnu
    ch.g.traverse(m => { if (m.isMesh && m.material.emissive) { m.material = m.material.clone(); m.material.emissive.set(0x2a0c22); m.material.emissiveIntensity = 1; } });
    S.scena.add(ch.g);
    sc.chap = ch;
    splech(ch.bx, ch.bz, 2.5);
    zvuky.delo(0.5, 0.9);
    titulok('Voda vedľa člna sa zdvihla…', 3);
  }
  const ch = sc.chap, t = sc.chapT = (sc.chapT ?? 0) + dt;
  const hore = THREE.MathUtils.smoothstep(t, 0, 2.5), dole = Math.max(0, t - 7) / 3, y = vyskaVody(ch.bx, ch.bz, st.cas);
  ch.g.position.set(ch.bx, y - 9 * (1 - hore) - 0.8 - dole * dole * 11, ch.bz);
  // nakloní sa nad čln, po zovretí sa narovná a stiahne korisť
  const ohyb = THREE.MathUtils.smoothstep(t, 2.5, 4.8) - 0.6 * THREE.MathUtils.smoothstep(t, 5.4, 7.5);
  ch.cl.forEach((c, i) => { c.rotation.x = 0.02 + ohyb * 0.17 + Math.sin(st.cas * 3 - i * 0.7) * 0.05; c.rotation.z = Math.sin(st.cas * 2.2 - i * 0.6) * 0.08; });
  st.zara.position.set(ch.bx - Math.sin(sc.smer) * 0.5, y + 1.6, ch.bz - Math.cos(sc.smer) * 0.5);
  st.zara.intensity = 40 * hore * (1 - Math.min(1, dole)) * (0.85 + Math.sin(st.cas * 5) * 0.15);
  if (Math.random() < 0.3) splech(ch.bx + rnd(-1.5, 1.5), ch.bz + rnd(-1.5, 1.5), 0.3);
  if (t > 5 && sc.zajatec) {                                          // zajatec visí na chápadle (stojí zvislo a kope)
    const c = sc.zajatec.c;
    if (!sc.zajatec.chyteny) {
      sc.zajatec.chyteny = true;
      S.scena.add(c.g); c.hraj('poplach');
      zvuky.zasah?.();
      titulok(`${sc.meno} kričí! Kraken ho sťahuje pod hladinu.`, 4);
    }
    ch.g.updateMatrixWorld(true);
    ch.cl[4].getWorldPosition(c.g.position);
    c.g.position.y -= 1.3;
    c.g.rotation.set(Math.sin(st.cas * 5) * 0.25, ch.g.rotation.y + Math.PI, Math.sin(st.cas * 4) * 0.3);
  }
  if (t > 10) {
    if (sc.zajatec) { sc.zajatec.c.zrus(); sc.zajatec = null; }
    splech(ch.bx, ch.bz, 2);
    S.scena.remove(ch.g); sc.chap = null;
    st.zara.intensity = 0;
    if (sc.z?.stav === 'obeta') sc.z.stav = 'klietka';                 // zmeskana() si ho vyberie
    zmeskana(SB.pend);
    sc.faza = 'domov'; sc.t = 0; sc.i = OBETA.trasa.length - 1;
  }
}

function aktualizujScenu(dt, o) {
  const sc = st.scena;
  sc.t += dt;
  const h = S.hrac.poz, d = Math.hypot(h.x - sc.x, h.z - sc.zz);
  let napoveda = null;

  if (sc.faza === 'molo') {
    if ((sc.recT -= dt) <= 0 && sc.rec < RECI_OBETY.length) { hovor(sc.k, RECI_OBETY[sc.rec++].replace('{meno}', sc.meno), 6.5); sc.recT = 7.5; }
    if (sc.t > OBETA.cakanie) { sc.faza = 'plavba'; sc.t = 0; sc.rec = 0; sc.recT = 9; }
  } else if (sc.faza === 'plavba') {
    if ((sc.recT -= dt) <= 0) { sc.recT = 20; if (sc.zajatec) hovor(sc.k, RECI_CESTA[sc.rec++ % RECI_CESTA.length]); }
    if (pluj(dt, false)) { sc.faza = 'obrad'; sc.t = 0; sc.rec = 0; sc.recT = 0.5; }
  } else if (sc.faza === 'obrad') {
    if ((sc.recT -= dt) <= 0 && sc.rec < RECI_OBRAD.length) { hovor(sc.k, RECI_OBRAD[sc.rec++]); sc.recT = 4.5; sc.k?.c.hraj('mavnutie', { znova: true, potom: 'stoj' }); }
    if (sc.t > OBETA.obrad - 10) chapadlo(dt);
  } else if (sc.faza === 'utek' || sc.faza === 'domov') {
    const doma = pluj(dt, true);
    if (doma || (sc.t > 25 && d > 70) || sc.t > 90) return zrusScenu(), null;
  } else if (sc.faza === 'potapa' && sc.t > 5) return zrusScenu(), null;

  // hráč sa priblížil: zbadajú ho a strieľajú; zajatca sa dá odrezať od lavičky
  if (sc.faza !== 'potapa' && sc.faza !== 'domov' && o.zivy) {
    if (!sc.videny && d < (noc() ? 14 : 30)) {
      sc.videny = true;
      hovor(vyber(sc.veslari) ?? sc.k, vyber(jeNaborar() ? [RECI_VIDIA[2]] : RECI_VIDIA.slice(0, 2)));
      if (jeNaborar()) odhal('obeta');
    }
    strelba(dt, d);
    if (sc.zajatec && !sc.zajatec.chyteny && d < OBETA.zachranaDosah && !o.otvorene) napoveda = drz(dt, 'zachrana', `odrezať zajatcovi laná (${sc.meno})`, zachran, { trvanie: OBETA.zachrana, tajne: false });
  }
  if (st.scena) umiestniScenu(dt);
  return napoveda;
}

// ---------- noc útoku ----------
export function zacniNoc(kam = null) {
  if (SB.noc) return;
  const prip = INF.sabotaze.size;
  SB.noc = { t: NOC.omeskanie + NOC.omeskanieZa * prip, alarm: false, trva: 0, prip, koniec: false, kam: kam ? { x: kam.x, y: kam.y, z: kam.z } : null };
  SB.hotova = SB.pend ?? cisloNoci(st.cas); SB.pend = null;
  st.varoval = false;
  udalostObety('zrusena', SB.hotova);
  const zoznam = Object.entries(SABOTAZE).map(([id, s]) => `${INF.sabotaze.has(id) ? '✔' : '✘'} ${s.nazov}`).join(' · ');
  S.oznam(`⚔️ Noc útoku! Príprava: ${NOC.slovom[Math.min(prip, NOC.slovom.length - 1)]}.`);
  titulok(zoznam, 9);
}
// náskok po oslobodení (NOC.omeskanie + prípravy): kto ťa uvidí, bojuje, ale zvon ešte nezvoní
export const nocTicho = () => !!SB.noc && !SB.noc.alarm && !SB.noc.koniec;
function sledujNoc(dt, o) {
  const volnychPrec = S.namornici.filter(n => n.stav !== 'klietka' && n.stav !== 'obeta' && n.stav !== 'obetovany').length;
  if (st.predVolni !== null && volnychPrec > st.predVolni && !SB.noc && (INF.prijatyCas != null || INF.sabotaze.size)) zacniNoc(PEVNOST.klietky[0]);
  st.predVolni = volnychPrec;
  const N = SB.noc;
  if (!N) return;
  if (!st.hpDane && INF.prace.jedlo) {                             // väzni boli varovaní (práca s jedlom)
    st.hpDane = true;
    for (const n of S.namornici) { n.maxHp *= NOC.vaznaHp; n.hp *= NOC.vaznaHp; }
  }
  if (N.koniec) return;
  N.trva += dt;
  if (!N.alarm && ((N.t -= dt) <= 0 || PEVNOST.poplach)) {
    N.alarm = true;
    const kam = N.kam ?? S.hrac.poz;
    if (INF.rezim === 'naborar' || INF.rezim === 'odhaleny' || INF.rezim === 'cudzinec') nastavRezim('nepriatel');
    const opiti = INF.sabotaze.has('rum') ? S.ludia().filter(p => !p.mrtvy && p.stav === 'pokoj' && S.spi(p)) : [];
    S.poplach(kam);
    for (const p of opiti) p.cakaj = rnd(...RUM.vstavaNoc);          // po rume sa zbierajú dlho
    S.posily(NOC.posily[Math.min(N.prip, NOC.posily.length - 1)], kam);
  }
  // koniec noci: ráno, alebo s ukradnutou loďou
  if (o.zivy && (o.ukradnuta || (N.trva > 120 && st.hodina >= 6 && st.hodina < 12))) {
    N.koniec = true;
    dispatchEvent(new CustomEvent('lov', { detail: { typ: 'infiltracia', id: 'noc' } }));
    S.oznam('🌅 Prežil si noc pred obetou.');
  }
}

// ---------- vedro ----------
function aktualizujVedro(o) {
  if (SB.vedro && !st.vedro) {
    const g = st.vedro = new THREE.Group();
    const drevo = new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.85, side: THREE.DoubleSide });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.26, 12, 1, true), drevo));
    const voda = new THREE.Mesh(new THREE.CircleGeometry(0.155, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a6a7a, roughness: 0.15 })); voda.position.y = 0.09; g.add(voda);
    const drzadlo = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x35363a, metalness: 0.6, roughness: 0.5 })); drzadlo.position.y = 0.12; g.add(drzadlo);
    S.scena.add(g);
  }
  if (!st.vedro) return;
  st.vedro.visible = SB.vedro && o.pesi;
  if (!st.vedro.visible) return;
  const h = S.hrac, s = h.smer;
  st.vedro.position.set(h.poz.x + Math.cos(s) * 0.38, h.poz.y + 0.62, h.poz.z - Math.sin(s) * 0.38);
}

// ---------- jeden snímok (z aktualizujPirati) ----------
// o = { pesi, zivy, otvorene, cas (herný), hodina, ukradnuta, napoveda }; vráti nápovedu alebo null
export function aktualizujSab(dt, o) {
  if (!S) return null;
  st.cas = o.cas; st.hodina = o.hodina; st.pauza -= dt; st.pouzite = false;
  if (st.titulok && !st.titulok.hidden && (st.titulokT -= dt) <= 0) st.titulok.hidden = true;
  sledujDela();
  sledujObetu();
  sledujNoc(dt, o);
  aktualizujLampu();
  aktualizujVedro(o);
  st.dym.aktualizuj(dt);
  let napoveda = null;
  if (st.scena) napoveda = aktualizujScenu(dt, o);
  if (!napoveda && !o.napoveda && o.pesi && o.zivy && !o.otvorene && !PEVNOST.poplach) napoveda = miestaSabotazi(dt);
  if (!st.pouzite) { st.drz = 0; st.drzId = null; }
  return napoveda;
}

export function initSab(sluzby) {
  S = sluzby;
  st.dym = vytvorCastice(S.scena, { pocet: 80, velkost: 0.35 });
  st.svetlo = new THREE.PointLight(0xffa850, 0, 16, 1.6);                // lampáš člna (počet svetiel ostáva stály)
  st.zara = new THREE.PointLight(0x50e8c0, 0, 22, 1.4);                  // žiara z hlbiny pri obrade
  S.scena.add(st.svetlo, st.zara);
  addEventListener('lov', e => { if (e.detail?.typ === 'infiltracia' && e.detail.id === 'obeta') udalostObety('ohlasena', cisloNoci(st.cas) + nociDoSplnu(st.cas)); });
}

// ---------- uloženie ----------
export const ulozSab = () => ({ vedro: SB.vedro, cln: SB.cln, pend: SB.pend, hotova: SB.hotova, zmeskane: SB.zmeskane, noc: SB.noc });
export function nacitajSab(u) {
  if (!u || !S) return;
  zrusScenu();
  Object.assign(SB, { vedro: !!u.vedro, cln: u.cln ?? -1, pend: u.pend ?? null, hotova: u.hotova ?? null, zmeskane: u.zmeskane || 0, noc: u.noc || null });
  st.predVolni = null; st.delaPred = null;
  if (SB.cln >= 0 && S.clny[SB.cln]) S.clny[SB.cln].mrtvyCas = Infinity;   // potopený čln sa nevráti
}

// ---------- skoky hra.infiltracia().skok('sabotaz' | 'prach' | 'svetlo' | 'obeta' | 'noc' | 'sab') ----------
function zacni(hodina) {
  const P = konzolaPomoc.p;
  P.daj();
  if (!jeNaborar()) { INF.rezim = 'cudzinec'; prijmi('list'); }
  P.hodina(hodina);
  return P;
}
const postav = (P, b) => P.postav(b.x, b.y + 0.3, b.z);
function obnov(id) { INF.sabotaze.delete(id); if (SB.noc) SB.noc = null; }
Object.assign(SKOKY, {
  sabotaz: () => { const P = zacni(11); obnov('rum'); pridaj('uspavaci_prasok', 1); vykresli(); postav(P, naB(SAB.sudRum.bud, ...SAB.sudRum.lok)); return 'krčma: drž E pri sudoch s rumom'; },
  prach: () => { const P = zacni(11); obnov('prach'); SB.vedro = false; const s = PEVNOST.budovy.find(x => x.id === 'studna'); P.postav(s.x - 2.2, s.y + 0.3, s.z); return 'studňa: drž E, potom choď k sudom s prachom (kasárne / prachareň)'; },
  svetlo: () => { const P = zacni(22); obnov('svetlo'); SB.cln = -1; const c = S.clny[2]; Object.assign(c, { mrtvyCas: null, potapa: -1, hp: 60, vabi: null }); const b = miesto(SAB.lampa); P.postav(b.x + 1.8, b.y + 0.3, b.z); return 'pri lampe na útese: drž E'; },
  obeta: () => {
    const P = zacni(22);
    zrusScenu(); Object.assign(SB, { noc: null, pend: null, hotova: null });
    for (const n of S.namornici) if (n.stav === 'obetovany') n.stav = 'klietka';
    st.cas = P.cas(); nastavSplnO(0, st.cas);
    postav(P, PEVNOST.lod.mostik);
    return 'noc splnu na móle – scéna začne o chvíľu';
  },
  noc: () => { const P = zacni(23); SB.noc = null; postav(P, PEVNOST.lod.mostik); zacniNoc(PEVNOST.lod.mostik); return `noc útoku, príprav ${INF.sabotaze.size}`; },
  sab: () => ({ sabotaze: [...INF.sabotaze], vedro: SB.vedro, cln: SB.cln, ...obetaStav(), namornici: S.namornici.map(n => n.stav), spln: nociDoSplnu(st.cas) }),
});