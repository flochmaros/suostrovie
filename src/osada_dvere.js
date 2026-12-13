// DVERE, POKLOPY A ZERIAV OSADY CIERNY ZUB (sucast src/pevnost.js).
// - dvere (E): otvorenie/zatvorenie s animaciou okolo pantu, kolizia sa vypina; zamknute dvere sa odomknu klucom alebo sa pacia (drz E 4 s,
//   robi hluk); poklop skladu -> pivnica; kluce na klincoch (E); prechody tajnym tunelom (pasericka zatoka <-> pivnica skladu).
// - zeriav na mole: E otoci rameno, R spusti/zdvihne bremeno, T pusti bremeno -> dopad zrani pirátov pod nim (udalosti `hluk`, `osadaZasah`).
// - udalost `dvere` { id, otvorene } pre AI. Stav dveri a klucov sa uklada (ulozDvere / nacitajDvere).
// Dvere su v plane (ostrovy/osada_stavby.js, Z.dvere): { id, typ, u, v, pant, ry, dl, y, vyska, k (kolizia), zam, otv (strana otvorenia), von, vnut }.
// typy: dvere | vrata | mreza | klietka | poklop | brana (brana ma vlastnu logiku v pevnost.js) | otvor (len otvor bez listu).
import * as THREE from 'three';
import { stlacene, spotrebuj, klavesy } from './vstup.js';
import { dielec } from './pevnost_model.js';
import { terenOsady } from './ostrovy/osada_teren.js';

const PACENIE_DVERI = 4;                     // s drzania E bez kluca (rovnaky princip ako PACENIE v pirati)
const UHOL_OTVORENIA = 1.6;
const stavy = new Map();                     // id -> { otvorene, odomknute, a (aktualny uhol), mesh }
const kluce = new Set();
let Z = null, hrac = null, oznam = () => {}, prejdiFn = null, zoSveta = null, skupina = null, plan = null;
let pacena = null, pacenie = 0, hlukPacenia = 0;
const zeriav = { uhol: 0, cielUhol: 0, vyska: 0, cielVyska: 0, padanie: null, cakaj: 0, mesh: null, laser: null };
export const DVERE = [];                     // verejny zoznam (API pre AI): { id, typ, x, y, z, otvorene, zamknute, otvor(), zavri() }

const mat = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const MAT = { dvere: mat(0x6b4a2e), vrata: mat(0x5a3d26), mreza: mat(0x2f3138, 0.6), poklop: mat(0x54402c) };

export function initDvere(o) {
  ({ zona: Z, hrac, oznam, prejdi: prejdiFn, zoSveta, plan } = o);
  for (const d of plan.dvere) {
    if (d.typ === 'otvor') continue;
    if (!stavy.has(d.id)) stavy.set(d.id, { otvorene: false, odomknute: !d.zam, a: 0, mesh: null });
    const s = stavy.get(d.id), [wx, , wz] = o.doSveta(d.u, d.v, 0);
    const api = {
      id: d.id, typ: d.typ, x: wx, y: d.y, z: wz, d,
      get otvorene() { return s.otvorene; }, get zamknute() { return !!d.zam && !s.odomknute; },
      otvor() { nastav(d.id, true, true); }, zavri() { nastav(d.id, false); },
    };
    DVERE.push(api);
  }
}
export const najdiDvere = id => DVERE.find(d => d.id === id);

// zdroj: 'hrac' | 'npc' (AI pirátov; kto drží kľúč, otvorí zamknuté dvere bez trvalého odomknutia)
function nastav(id, otvorene, odomkni = false, zdroj = 'hrac', sKlucom = false) {
  const d = plan.dvere.find(x => x.id === id), s = stavy.get(id);
  if (!d || !s || d.typ === 'brana') return false;
  if (odomkni) s.odomknute = true;
  if (otvorene && d.zam && !s.odomknute && !sKlucom) return false;
  if (s.otvorene === otvorene) return true;
  s.otvorene = otvorene;
  if (d.k) d.k.vyp = otvorene;
  dispatchEvent(new CustomEvent('dvere', { detail: { id, otvorene, zdroj } }));
  return true;
}
export const otvorDvere = (id, odomkni = true) => nastav(id, true, odomkni);
// API pre AI: pirát / námorník otvorí (zamknuté len s kľúčom) alebo zavrie dvere
export const otvorNpc = (id, sKlucom = false) => nastav(id, true, false, 'npc', sKlucom);
export const zavriNpc = id => nastav(id, false, false, 'npc');

// 3D: listy dveri a zeriav (skupina zony)
export function postavDvere(g) {
  skupina = g;
  for (const d of plan.dvere) {
    if (d.typ === 'otvor' || d.typ === 'brana') continue;
    const s = stavy.get(d.id);
    let m;
    if (d.typ === 'klietka') { m = dielec('dvere_klietky'); m.scale.x = d.dl / 1.62; }
    else if (d.typ === 'poklop') {
      m = new THREE.Mesh(new THREE.BoxGeometry(d.dl, 0.12, d.dl).translate(d.dl / 2, 0.0, 0), MAT.poklop); m.castShadow = true;
      m.position.set(d.pant[0], d.y - 0.02, d.pant[1]); m.rotation.set(0, d.ry, 0);
      m.userData.poklop = true;
    } else {
      m = new THREE.Mesh(new THREE.BoxGeometry(d.dl, d.vyska, 0.1).translate(d.dl / 2, d.vyska / 2, 0), MAT[d.typ] || MAT.dvere); m.castShadow = m.receiveShadow = true;
    }
    if (d.typ !== 'poklop') { m.position.set(d.pant[0], d.y, d.pant[1]); m.rotation.y = d.ry; }
    s.mesh = m; g.add(m);
    s.a = s.otvorene ? uholCiel(d, true) : 0;
    posun(d, s);
  }
  // zeriav: stlp je v plane, rameno + lano + bremeno su pohyblive
  const zr = plan.zeriav;
  if (zr) {
    const ram = new THREE.Group(), ramBox = new THREE.Mesh(new THREE.BoxGeometry(zr.dlzka, 0.35, 0.35).translate(zr.dlzka / 2, 0, 0), mat(0x6a5a48)); ramBox.castShadow = true;
    ram.add(ramBox); ram.position.set(zr.u, zr.y, zr.v);
    const lano = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 5), mat(0x8a7550)), bremeno = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(0x94693f));
    bremeno.castShadow = true; g.add(ram, lano, bremeno);
    Object.assign(zeriav, { mesh: ram, lano, bremeno });
  }
}
const uholCiel = (d, otv) => (otv ? d.otv * UHOL_OTVORENIA : 0);
function posun(d, s) {
  if (!s.mesh) return;
  if (d.typ === 'poklop') s.mesh.rotation.z = s.a; else s.mesh.rotation.y = d.ry + s.a;
}

const pri = (d, r = 2.0) => { const [u, v] = zoSveta(hrac.poz.x, hrac.poz.z); return Math.hypot(u - d.u, v - d.v) < r && Math.abs(hrac.poz.y - d.y) < 2.2; };
let klucCely = () => false;                   // pirati.js sem da funkciu (kluc od ciel ukradnuty kapitanovi / zo zaluznika / z klinca)
export const nastavKlucCely = f => { klucCely = f; };
const maKluc = m => kluce.has(m) || (m === 'cely' && klucCely());

export function aktualizujDvere(dt, cas) {
  for (const d of plan.dvere) {
    const s = stavy.get(d.id); if (!s?.mesh) continue;
    const ciel = d.typ === 'poklop' ? (s.otvorene ? 1.5 : 0) : uholCiel(d, s.otvorene);
    s.a = THREE.MathUtils.damp(s.a, ciel, 6, dt); posun(d, s);
  }
  aktualizujZeriav(dt);
  void cas;
}

// vrati text napovedy (alebo null); E vykona akciu
export function akcieDvere() {
  if (!plan) return null;
  const [u, v] = zoSveta(hrac.poz.x, hrac.poz.z);
  // kluce na klincoch
  for (const k of plan.kluce) if (!kluce.has(k.meno) && Math.hypot(u - k.u, v - k.v) < 1.9 && Math.abs(hrac.poz.y - k.y) < 2.6) {
    if (stlacene('KeyE')) { spotrebuj('KeyE'); kluce.add(k.meno); oznam('🔑 Vzal si ' + k.nazov); return null; }
    return `<kbd>E</kbd> vziať ${k.nazov} (${k.kde})`;
  }
  // prechody tajnym tunelom
  for (const p of plan.prechody) if (Math.hypot(u - p.od[0], v - p.od[1]) < 1.8 && Math.abs(hrac.poz.y - p.od[2]) < 2.2) {
    if (p.dvere && !stavy.get(p.dvere)?.otvorene && false) continue;
    if (stlacene('KeyE')) { spotrebuj('KeyE'); prejdiFn({ x: 0, y: p.ciel[2], z: 0, u: p.ciel[0], v: p.ciel[1] }, p.hlaska); return null; }
    return `<kbd>E</kbd> ${p.text}`;
  }
  // dvere: najblizsie v dosahu
  let naj = null, dn = 1e9;
  for (const d of plan.dvere) {
    if (d.typ === 'otvor' || d.typ === 'brana') continue;
    const dd = Math.hypot(u - d.u, v - d.v);
    if (dd < (d.typ === 'poklop' ? 1.6 : 2.0) && Math.abs(hrac.poz.y - d.y) < 2.2 && dd < dn) { dn = dd; naj = d; }
  }
  const zk = zeriavAkcia(u, v); if (zk && !naj) return zk;
  if (!naj) { pacena = null; return null; }
  const s = stavy.get(naj.id), nazov = naj.nazov || 'dvere';
  if (naj.typ === 'poklop' && s.otvorene && naj.spod && Math.hypot(u - naj.u, v - naj.v) < 1.1) {
    if (stlacene('KeyE')) { spotrebuj('KeyE'); prejdiFn({ x: 0, y: naj.spod[2], z: 0, u: naj.spod[0], v: naj.spod[1] }, 'Zlieza si po rebríku do pivnice.'); return null; }
    return '<kbd>E</kbd> zísť do pivnice';
  }
  if (naj.zam && !s.odomknute && !s.otvorene) {
    if (maKluc(naj.zam)) {
      if (stlacene('KeyE')) { spotrebuj('KeyE'); nastav(naj.id, true, true); oznam('🔓 Odomkol si: ' + nazov); return null; }
      return `<kbd>E</kbd> odomknúť (${nazov})`;
    }
    if (klavesy.has('KeyE')) {
      spotrebuj('KeyE');
      if (pacena !== naj.id) { pacena = naj.id; pacenie = 0; }
      pacenie += 1 / 60 / PACENIE_DVERI * 1;                         // priblizne (volane raz za snimok)
      if ((hlukPacenia -= 1 / 60) <= 0) { hlukPacenia = 0.8; dispatchEvent(new CustomEvent('hluk', { detail: { x: hrac.poz.x, z: hrac.poz.z, dosah: 7, druh: 'pacenie' } })); }
      if (pacenie >= 1) { pacenie = 0; nastav(naj.id, true, true); oznam('🔓 Zámok povolil'); }
      return `Páčiš zámok… ${Math.round(Math.min(1, pacenie) * 100)} %`;
    }
    pacena = null;
    return '<kbd>drž E</kbd> vypáčiť zámok (kľúč je niekde v osade)';
  }
  if (naj.typ === 'klietka' && !s.otvorene) return nazov + ': otvoria sa kľúčom od ciel';
  if (stlacene('KeyE')) { spotrebuj('KeyE'); nastav(naj.id, !s.otvorene); return null; }
  return `<kbd>E</kbd> ${s.otvorene ? 'zatvoriť' : 'otvoriť'} (${naj.typ === 'poklop' ? 'poklop' : nazov})`;
}

// ---------------------------------------------------------------- zeriav
const PREDVOLBY = ['východ', 'juh', 'západ', 'sever'];
function zeriavAkcia(u, v) {
  const zr = plan.zeriav; if (!zr || !zr.rumpal) return null;
  if (Math.hypot(u - zr.rumpal[0], v - zr.rumpal[1]) > 2.1 || Math.abs(hrac.poz.y - zr.rumpal[2]) > 2) return null;
  if (stlacene('KeyE')) { spotrebuj('KeyE'); zeriav.cielUhol += Math.PI / 2; }
  if (stlacene('KeyR')) { spotrebuj('KeyR'); if (!zeriav.padanie) zeriav.cielVyska = zeriav.cielVyska > 0.5 ? 0 : 1; }
  if (stlacene('KeyT') && zeriav.vyska > 0.6 && !zeriav.padanie) { spotrebuj('KeyT'); pustiBremeno(); }
  const smer = PREDVOLBY[((Math.round(zeriav.cielUhol / (Math.PI / 2)) % 4) + 4) % 4];
  return `Žeriav (rameno: ${smer}) · <kbd>E</kbd> otočiť · <kbd>R</kbd> ${zeriav.cielVyska > 0.5 ? 'spustiť' : 'zdvihnúť'} bremeno · <kbd>T</kbd> pustiť`;
}
const koniecRamena = () => { const zr = plan.zeriav; return [zr.u + Math.cos(zeriav.uhol) * zr.dlzka, zr.v - Math.sin(zeriav.uhol) * zr.dlzka]; };
function pustiBremeno() {
  const [bu, bv] = koniecRamena(), zr = plan.zeriav, y = zr.y - (zr.y - 2.0) * (1 - zeriav.vyska) - 0.6;
  zeriav.padanie = { u: bu, v: bv, y, vy: 0 };
}
function aktualizujZeriav(dt) {
  const zr = plan.zeriav, z = zeriav; if (!zr || !z.mesh) return;
  z.uhol = THREE.MathUtils.damp(z.uhol, z.cielUhol, 2.2, dt);
  z.vyska = THREE.MathUtils.damp(z.vyska, z.cielVyska, 1.6, dt);
  z.mesh.rotation.y = z.uhol;
  const [bu, bv] = koniecRamena();
  let by, bu2 = bu, bv2 = bv;
  if (z.padanie) {
    const p = z.padanie; p.vy -= 22 * dt; p.y += p.vy * dt; by = p.y; bu2 = p.u; bv2 = p.v;
    const zem = Math.max(terenOsady(p.u, p.v), p.v > -22 && p.v < 22 && p.u > 12 && p.u < 46 ? 1.8 : -99);
    if (p.y <= zem + 0.5) {                                               // dopad
      const [wx, , wz] = plan.doSveta(p.u, p.v, 0);
      dispatchEvent(new CustomEvent('hluk', { detail: { x: wx, z: wz, dosah: 45, druh: 'zeriav' } }));
      dispatchEvent(new CustomEvent('osadaZasah', { detail: { x: wx, y: zem, z: wz, dmg: 60, polomer: 3, zdroj: 'zeriav' } }));
      if (Math.hypot(hrac.poz.x - wx, hrac.poz.z - wz) < 3 && Math.abs(hrac.poz.y - zem) < 2) dispatchEvent(new CustomEvent('osadaZasah', { detail: { hrac: true, dmg: 40 } }));
      z.padanie = null; z.cakaj = 8; z.vyska = 0; z.cielVyska = 0;
      by = zem + 0.5;
    }
  } else if (z.cakaj > 0) { z.cakaj -= dt; by = -99; }
  else by = zr.y - (zr.y - 2.0) * (1 - z.vyska) - 0.6;
  z.bremeno.visible = by > -50;
  z.bremeno.position.set(bu2, by, bv2);
  const lanoDlzka = Math.max(0.05, zr.y - by - 0.5);
  z.lano.visible = !z.padanie && z.bremeno.visible; z.lano.scale.y = lanoDlzka; z.lano.position.set(bu, zr.y - lanoDlzka / 2, bv);
}

// ---------------------------------------------------------------- ukladanie
export const ulozDvere = () => ({ dvere: [...stavy].filter(([, s]) => s.otvorene || s.odomknute).map(([id, s]) => [id, s.otvorene ? 1 : 0, s.odomknute ? 1 : 0]), kluce: [...kluce] });
export function nacitajDvere(u) {
  if (!u) return;
  for (const [id, o, od] of u.dvere || []) { const s = stavy.get(id); if (s) { s.odomknute = !!od || s.odomknute; if (o) nastav(id, true, true); } }
  for (const k of u.kluce || []) kluce.add(k);
}
export const dajKluc = m => kluce.add(m);
export const stavDveri = () => ({ dvere: DVERE.map(d => ({ id: d.id, typ: d.typ, otvorene: d.otvorene, zamknute: d.zamknute })), kluce: [...kluce], zeriav: { ...zeriav, mesh: undefined, lano: undefined, bremeno: undefined } });
void skupina; void Z;

// ladenie: vsetky dvere zatvorit a zamknut podla planu, kluce zabudnut (konzola: (await import('/src/osada_dvere.js')).resetDvere())
export function resetDvere() {
  kluce.clear();
  for (const d of plan.dvere) { const s = stavy.get(d.id); if (!s) continue; s.otvorene = false; s.odomknute = !d.zam; if (d.k) d.k.vyp = false; }
}
