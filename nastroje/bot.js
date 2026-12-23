// Testovaci "hrac": hra hru cez klavesy a mys (hra.sim), na skusanie bez cloveka. Do hry sa nenacitava.
// V konzole: const B = await import('/nastroje/bot.js'); B.chod(x, z); B.zober('kamen', 7); B.plav(x, z); B.denn()
// Obrazovka sa pocas behu nekresli (rychlejsie). Co hra hlasi hracovi, vrati B.hlasky().
import * as SV from '/src/svet.js';
import * as INV from '/src/inventar.js';
import { uzlyPri, vyskaTerenu } from '/src/svet.js';
import { RECEPTY } from '/src/obsah/recepty.js';
import { PREDMETY } from '/src/obsah/predmety.js';
import { zoznamZvierat } from '/src/zivocichy_lov.js';
import { jeOdomknuty, objavRecept } from '/src/recepty_odomknute.js';
import { utesPod } from '/src/utesy.js';
import { stav as zdr } from '/src/preziti.js';
import { zoznamNepriatelov } from '/src/nepriatelia.js';

const h = hra.hrac, $ = id => document.getElementById(id), kresli = hra.g.vykresli;
const poz = () => (hra.vKanoe ? { x: hra.kanoe.poz.x, z: hra.kanoe.poz.y } : { x: h.poz.x, z: h.poz.z });
const vzd = (x, z) => { const p = poz(); return Math.hypot(p.x - x, p.z - z); };
const smerK = (x, z) => { const p = poz(); return Math.atan2(-(x - p.x), -(z - p.z)); };
export { INV, SV, zdr, vzd, poz };

// ---------- hlasky hry ----------
const hl = [], poz_ = new MutationObserver(z => citaj(z));
const citaj = z => z.forEach(m => m.addedNodes.forEach(n => n.textContent && hl.push(n.textContent.replace(/\s+/g, ' ').slice(0, 110))));
poz_.observe($('oznamy'), { childList: true });
export function hlasky(n = 25) { citaj(poz_.takeRecords()); const v = hl.splice(0).reduce((a, t) => { const p = a[a.length - 1]; if (p?.t === t) p.n++; else a.push({ t, n: 1 }); return a; }, []); return v.slice(-n).map(p => p.n > 1 ? `${p.t} (${p.n}x)` : p.t); }

// ---------- krok ----------
export let simulovane = 0;
export function krok(s = 1 / 60, drz = [], stlac = []) {
  hra.g.vykresli = () => {};
  try { hra.sim(s, drz, stlac); } finally { hra.g.vykresli = kresli; }
  simulovane += s;
}
export const obraz = () => hra.g.vykresli();
export const napoveda = () => $('napoveda').textContent;
export const co = () => ({ poz: Object.values(poz()).map(Math.round), y: +h.poz.y.toFixed(1), zdr: Math.round(zdr.zdravie), hlad: Math.round(zdr.hlad), smad: Math.round(zdr.smad), mrtvy: zdr.mrtvy, hod: +hra.hodina().toFixed(1),
  vKanoe: hra.vKanoe, nap: napoveda(), min: Math.round(simulovane / 60) });
export const batoh = () => INV.sloty.reduce((o, s) => { if (s) o[s.typ] = (o[s.typ] || 0) + s.pocet; return o; }, {});
export const denn = () => { const u = hra.ulohy(); return u.aktualna; };

// ---------- pesi ----------
// true = dosiel; obchadza prekazky uhybanim (ako clovek), po `max` sekundach vrati false
export function chod(x, z, { tol = 1.2, beh = true, max = 90, stop = null, strelnost = null } = {}) {
  let t = 0, posl = { ...poz() }, tk = 0, uhyb = 0, str = 1;
  while (t < max) {
    if (vzd(x, z) < tol) return true;
    if (zdr.mrtvy) return 'mrtvy';
    if (stop?.()) return 'stop';
    branSa();
    hra.otoc(smerK(x, z) + (uhyb > 0 ? str * 1.2 : 0), -0.2);
    const kl = ['KeyW']; if (beh) kl.push('ShiftLeft');
    krok(0.1, kl, uhyb > 0 && Math.random() < 0.3 ? ['Space'] : []); t += 0.1; tk += 0.1; uhyb -= 0.1;
    if (tk > 0.8) { const p = poz(); if (Math.hypot(p.x - posl.x, p.z - posl.z) < 0.7) { uhyb = 0.6 + Math.random(); str = Math.random() < 0.5 ? 1 : -1; } posl = p; tk = 0; }
  }
  return false;
}
export function otocK(x, z, pitch = -0.2) { hra.otoc(smerK(x, z), pitch); krok(0.05, ['KeyW']); hra.otoc(smerK(x, z), pitch); krok(0.1); }
export function E(re) { if (re && !re.test(napoveda())) return false; krok(1 / 60, ['KeyE'], ['KeyE']); krok(0.25); return true; }

// zober zo zeme najblizsie volne predmety daneho typu
function predmetyNa(typ) {
  const out = [], p = poz();
  hra.scena.traverse(m => { if (m.userData.typ === typ && m.parent && m.visible) out.push(m); });
  return out.map(m => ({ x: m.position.x, z: m.position.z, d: Math.hypot(m.position.x - p.x, m.position.z - p.z), m })).sort((a, b) => a.d - b.d);
}
export function zober(typ, kolko, { dosah = 200, max = 40 } = {}) {
  const vynech = new Set(); let n = 0;
  while (INV.pocet(typ) < kolko && n++ < max) {
    const c = predmetyNa(typ).find(o => !vynech.has(o.m) && o.d < dosah);
    if (!c) return INV.pocet(typ);
    const r = chod(c.x, c.z, { tol: 0.9, max: 40 });
    if (r === 'mrtvy') return r;
    const pred = INV.pocet(typ); krok(0.2);
    if (r !== true || !E(/zdvihnúť/) || INV.pocet(typ) === pred) vynech.add(c.m);
  }
  return INV.pocet(typ);
}
export const uzly = typ => { const p = poz(); return (uzlyPri(p.x, p.z) || []).filter(u => (!typ || u.typ === typ) && !u.zniceny && !u.skryty).map(u => ({ u, d: Math.hypot(u.x - p.x, u.z - p.z) })).sort((a, b) => a.d - b.d); };
export const typyUzlov = () => uzly().reduce((o, { u }) => { o[u.typ] = (o[u.typ] || 0) + 1; return o; }, {});
// zber na E z rastlin typov `typy`, kym nemam `kolko` predmetu id
export function trhaj(id, typy, kolko, { max = 40, dosah = 150 } = {}) {
  const vyn = new Set(); let n = 0;
  while (INV.pocet(id) < kolko && n++ < max) {
    const c = typy.flatMap(t => uzly(t)).filter(o => o.u.zber && !vyn.has(o.u) && o.d < dosah).sort((a, b) => a.d - b.d)[0];
    if (!c) break;
    vyn.add(c.u);
    if (chod(c.u.x, c.u.z, { tol: Math.min((c.u.rZasah ?? 0.5) + 0.7, 1.8), max: 30 }) === 'mrtvy') return 'mrtvy';
    otocK(c.u.x, c.u.z); E();
  }
  return INV.pocet(id);
}
export function trava(kolko, max = 60) {      // vlakno z travy: chodi po okoli a trha
  const s = poz(); let n = 0;
  while (INV.pocet('vlakno') < kolko && n++ < max) {
    if (/tráv/i.test(napoveda())) E(); else { const a = Math.random() * 6.28, r = 5 + Math.random() * 25; const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (vyskaTerenu(x, z) > 0.8) chod(x, z, { max: 8, stop: () => /tráv/i.test(napoveda()) }); }
  }
  return INV.pocet('vlakno');
}
export function doRuky(id) {
  let i = INV.sloty.findIndex(s => s?.typ === id);
  if (i < 0) return false;
  if (i > 7) { let j = INV.sloty.findIndex((s, k) => k < 8 && !s); if (j < 0) j = 7; INV.presun(i, j); i = j; }
  krok(1 / 60, [], ['Digit' + (i + 1)]); INV.obnov(); krok(0.1);
  return true;
}
export function klik(drz = 0.05) { krok(drz, ['Mys0'], ['Mys0']); krok(0.05); }
// rube / tazi uzly typov `typy` nastrojom, kym nemam `kolko`
export function rubaj(id, typy, nastroj, kolko, { max = 40, dosah = 200 } = {}) {
  const vyn = new Set(); let n = 0, uderov = 0;
  while (INV.pocet(id) < kolko && n++ < max && !zdr.mrtvy) {
    if (nastroj && !doRuky(nastroj)) return { stop: 'nemam ' + nastroj, ma: INV.pocet(id) };
    const c = typy.flatMap(t => uzly(t)).filter(o => !vyn.has(o.u) && o.d < dosah).sort((a, b) => a.d - b.d)[0];
    if (!c) return { stop: 'ziadny uzol', ma: INV.pocet(id), uderov };
    vyn.add(c.u);
    const r = chod(c.u.x, c.u.z, { tol: (c.u.rZasah ?? 0.5) + 0.9, max: 40 });
    if (r === 'mrtvy') return r;
    if (r !== true) continue;
    for (let i = 0; i < 40 && !c.u.zniceny && !zdr.mrtvy; i++) { branSa(); if (nastroj && INV.vybranyPredmet()?.id !== nastroj && !doRuky(nastroj)) break; hra.otoc(smerK(c.u.x, c.u.z), -0.2); klik(); krok(0.45); uderov++; if (vzd(c.u.x, c.u.z) > (c.u.rZasah ?? 0.5) + 1.2) chod(c.u.x, c.u.z, { tol: (c.u.rZasah ?? 0.5) + 0.8, max: 5 }); }
    krok(1.5);
  }
  return { ma: INV.pocet(id), uderov, uzlov: n };
}
// vyroba: rovnake podmienky ako okno (odomknuty recept, stanica, suroviny); vrati true alebo co chyba
export function vyrob(id, n = 1) {
  const r = RECEPTY.find(r => r.id === id || r.vysledok?.[0] === id);
  if (!r) return 'neznamy recept';
  if (r.objav && !jeOdomknuty(r) && r.suroviny.every(([s, k]) => INV.pocet(s) >= k)) objavRecept(r);   // v okne: spravna kombinacia na rohozi
  for (let i = 0; i < n; i++) if (!INV.vyrob(r)) return { nejde: id, chyba: r.suroviny.filter(([s, k]) => INV.pocet(s) < k).map(([s, k]) => `${s} ${INV.pocet(s)}/${k}`), dostupny: INV.jeDostupny(r), r: r.stanica };
  INV.obnov(); krok(0.1); return true;
}
export function postav(typ, pokusy = 16) {      // stavba cez menu B: miesto hlada otacanim
  const rec = RECEPTY.find(r => r.stavba === typ || r.id === typ || r.vysledok?.[0] === typ);
  if (!rec) return 'neznama stavba';
  if (!INV.mozeVyrobit(rec) && !(rec.vysledok && INV.pocet(rec.vysledok[0]))) return { nejde: typ, chyba: rec.suroviny.filter(([s, k]) => INV.pocet(s) < k).map(([s, k]) => `${s} ${INV.pocet(s)}/${k}`) };
  const pred = INV.pocet(rec.suroviny[0][0]); let y = hra.kam.yaw, dov = '';
  for (let i = 0; i < pokusy; i++) {
    dispatchEvent(new CustomEvent('stavaj', { detail: rec })); hra.otoc(y + i * 0.4, -0.35); krok(0.5); dov = napoveda();
    krok(0.1, [], ['Mys0']);
    if (INV.pocet(rec.suroviny[0][0]) < pred) { krok(0.05, [], ['Mys2']); return true; }
  }
  krok(0.05, [], ['Mys2']); return { nejde: typ, dovod: dov };
}
export function zjedz(id) { if (!doRuky(id)) return false; const p = INV.pocet(id); krok(0.1, [], ['KeyF']); return INV.pocet(id) < p; }
export function najedz(min = 70) {        // zje, co ma, kym nie je syty
  const j = [...new Set(INV.sloty.filter(Boolean).map(s => s.typ))].filter(t => PREDMETY[t].jedlo && !/^(krab|ryba|maso|spalene|taro)$|surov/.test(t));
  let n = 0; for (const id of j) while (n < 30 && (zdr.hlad < min || zdr.smad < min) && INV.pocet(id) && zjedz(id)) n++;
  return { hlad: Math.round(zdr.hlad), smad: Math.round(zdr.smad), n };
}

// ---------- lod ----------
export function nastup() {
  const k = hra.kanoe; const d0 = vzd(k.poz.x, k.poz.y);
  for (let i = 0; i < 40 && !/nastúpiť/.test(napoveda()); i++) chod(k.poz.x, k.poz.y, { tol: 2.2, max: 3, stop: () => /nastúpiť/.test(napoveda()) });
  E(/nastúpiť/); return hra.vKanoe || { d0, d: vzd(k.poz.x, k.poz.y), nap: napoveda() };
}
// plavi sa na (x, z): kormidluje A/D, pádluje, plytcinu obchadza; plachta = drzi Shift
export function plav(x, z, { tol = 12, max = 600, plachta = false, stop = null, pristan = 0, volne = false } = {}) {   // pristan = polomer ciela (m): na breh v nom ide rovno a pomaly
  const k = hra.kanoe; let t = 0, tk = 0, posl = { ...poz() }, cuv = 0, str = 1; const trat = [];
  while (t < max) {
    if (!hra.vKanoe && !zdr.mrtvy) return { r: 'nie som v lodi', t: Math.round(t), kde: poz(), trat };
    if (zdr.mrtvy) return { r: 'mrtvy', t: Math.round(t), trat };
    if (vzd(x, z) < tol) return { r: true, t: Math.round(t), trat };
    const s = stop?.(); if (s) return { r: 'stop', s, t: Math.round(t), trat };
    let ciel = smerK(x, z); const p = poz(), D = Math.min(45, vzd(x, z) - 4);
    const volno = a => { for (let d = 6; d < D; d += 5) if (vyskaTerenu(p.x - Math.sin(a) * d, p.z - Math.cos(a) * d) > -1.3) return false; return true; };
    const pomaly = !!(utesPod(p.x, p.z, 26) || utesPod(p.x - Math.sin(k.smer) * 30, p.z - Math.cos(k.smer) * 30, 20));   // medzi skalami pomaly
    let naBreh = false; if (pristan) for (let d = 4, C = vzd(x, z); d < C; d += 4) if (vyskaTerenu(p.x - Math.sin(ciel) * d, p.z - Math.cos(ciel) * d) > -1.3) { naBreh = C - d < pristan && d < 70; break; }
    if (D > 6 && !naBreh && !volne) for (const o of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8, 2.4, -2.4]) if (volno(ciel + o * str)) { ciel += o * str; break; }
    const od = Math.atan2(Math.sin(ciel - k.smer), Math.cos(ciel - k.smer));
    const kl = cuv > 0 ? ['KeyS', str > 0 ? 'KeyA' : 'KeyD'] : (Math.abs(od) > 1 && k.rychlost() > 2) || ((naBreh || pomaly) && k.rychlost() > (naBreh ? 3.5 : 4)) ? [] : ['KeyW']; if (cuv <= 0) { if (od > 0.08) kl.push('KeyA'); else if (od < -0.08) kl.push('KeyD'); }
    if (plachta && !pomaly && !naBreh) { kl.push('ShiftLeft'); const dm = k.plachtaIdeal - k.plachtaM; if (dm > 0.08) kl.push('ArrowRight'); else if (dm < -0.08) kl.push('ArrowLeft'); } if (k.voda > 0.15) kl.push('KeyV');
    hra.otoc(k.smer, -0.2); krok(0.2, kl); t += 0.2; tk += 0.2; cuv -= 0.2;
    if (tk > 5) { const q = poz(); if (Math.hypot(q.x - posl.x, q.z - posl.z) < 3) { cuv = 2.5; str = -str; } posl = q; tk = 0; trat.push([Math.round(q.x), Math.round(q.z), +k.rychlost().toFixed(1), Math.round(k.trup), +k.voda.toFixed(2)]); }
  }
  return { r: false, t: Math.round(t), kde: poz(), trat };
}
export const vystup = () => { for (let i = 0; i < 12 && hra.vKanoe; i++) { if (!E(/vystúpiť/)) krok(0.5, i > 5 ? ['KeyW'] : []); } return !hra.vKanoe; };

// ---------- boj ----------
export const zbran = { id: null };          // co brat do ruky na obranu (null = co prave drzi)
let branimSa = false;
const utocnici = () => [...zoznamNepriatelov().filter(e => !e.mrtvy && !e.def?.boss && e.stav !== 'tula' && vzd(e.x, e.z) < 4.5), ...zoznamZvierat().filter(e => e.druh === 'prasa' && !e.mrtvy && e.hp > 0 && !/ryje|chod|stoj|spi|utek/.test(e.stav))];
export function branSa() {                    // bezny nepriatel na dosah: otoc sa a zabi ho (straz majaka nie)
  if (branimSa || hra.vKanoe) return;
  const e = utocnici().find(e => vzd(e.x, e.z) < 7);
  if (!e) return;
  branimSa = true; if (zbran.id) doRuky(zbran.id);
  try { boj({ max: 25, dosah: 8, uhyb: e.id === 'lavovy_jaster', boss: false }); } finally { branimSa = false; }
}
export function omdlel() { document.getElementById('smrt-znova').click(); krok(0.5); return co(); }
// bije najblizsieho nepriatela; pri napriahnuti ustupi (ako hrac, co cita telegraf)
export function boj({ max = 180, dosah = 60, uhyb = true, silny = false, koniec = 0, boss = true, lakaj = 0, uteky = null } = {}) {
  let t = 0, uderov = 0; const zac = zdr.zdravie, zapis = [];
  while (t < max) {
    if (zdr.mrtvy) return { r: 'mrtvy', t: Math.round(t), uderov, zapis };
    if (zdr.zdravie < koniec) return { r: 'malo zdravia', t: Math.round(t), uderov, zapis };
    const e = (boss ? zoznamNepriatelov() : utocnici()).filter(e => !e.mrtvy && e.x !== undefined).map(e => ({ e, d: vzd(e.x, e.z) })).filter(o => o.d < dosah).sort((a, b) => a.d - b.d)[0];
    if (!e) return { r: true, t: Math.round(t), uderov, zdravie: Math.round(zdr.zdravie), zac: Math.round(zac), zapis };
    if (Math.floor(t / 10) !== Math.floor((t - 0.1) / 10)) zapis.push([Math.round(t), e.e.stav, Math.round(e.e.hp), Math.round(zdr.zdravie), +e.d.toFixed(1)]);
    const dos = (e.e.def?.polomer ?? 0.5) + 1.3;
    if (uhyb && /napriah|utok|dupot|vypad/.test(e.e.stav)) { if (uteky) { const q = uteky(e.e); hra.otoc(smerK(q[0], q[1]), -0.2); krok(0.1, ['KeyW', 'ShiftLeft']); t += 0.1; continue; } hra.otoc(smerK(e.e.x, e.e.z) + (/vypad|vrh/.test(e.e.typ) ? Math.PI * 0.55 : Math.PI + 0.5), -0.2); krok(0.1, ['KeyW', 'ShiftLeft']); t += 0.1; continue; }
    if (lakaj && e.e.stav === 'honi' && e.d < lakaj && !(e.e.omraceny > 0)) { hra.otoc(smerK(e.e.x, e.e.z) + Math.PI * (e.d < lakaj * 0.7 ? 0.7 : 0.5), -0.2); krok(0.1, ['KeyW', 'ShiftLeft']); t += 0.1; continue; }   // pocka na jeho utok a bije v oddychu
    hra.otoc(smerK(e.e.x, e.e.z), -0.2);
    if (e.d > dos) { krok(0.1, ['KeyW', 'ShiftLeft']); t += 0.1; }
    else { klik(silny ? 0.65 : 0.05); krok(0.3); t += 0.4; uderov++; }
  }
  return { r: false, t: Math.round(t), uderov, zapis };
}

// ---------- zver a varenie ----------
import { najdiUlovok } from '/src/zivocichy.js';
import { najblizsiOhen } from '/src/ohen.js';
export function najdiKraba() {
  const p = poz(); let b = null;
  for (let a = -60; a <= 60; a += 2.4) for (let c = -60; c <= 60; c += 2.4) { const u = najdiUlovok(p.x + a, p.z + c); if (u && /kraba/.test(u.text)) { const d = Math.hypot(a, c); if (!b || d < b.d) b = { x: u.x, z: u.z, d }; } }
  return b;
}
export function chytKraba(n = 1, body = [], max = 240) {
  const t0 = simulovane, je = () => /kraba/.test(napoveda());
  while (INV.pocet('krab') < n && simulovane - t0 < max && !zdr.mrtvy) {
    const k = najdiKraba();
    if (!k) { const q = body[Math.floor(Math.random() * body.length)]; if (q) chod(q[0], q[1], { max: 12, stop: je }); krok(1); continue; }
    chod(k.x, k.z, { tol: 0.8, max: 1.2, stop: je }); E(/kraba/);
  }
  return [INV.pocet('krab'), Math.round(simulovane - t0)];
}
// upecie `n` kusov surového `id` na ohni (stoji pri nom)
export function upec(id, n = 1, ohen = najblizsiOhen(poz().x, poz().z, 40)) {
  if (!ohen) return 'nie je ohen';
  chod(ohen.x, ohen.z, { tol: 1.9 }); if (!doRuky(id)) return 'nemam ' + id;
  for (let i = 0; i < n; i++) E(/upiecť/);
  const videl = [napoveda()]; let hot = 0;
  for (let i = 0; i < 90 && hot < n; i++) { krok(1); const t = napoveda(); if (t.split('·')[0] !== videl[videl.length - 1].split('·')[0]) videl.push(t); if (/zobrať:.*(upečen|dokonal|spálen|hotov)/i.test(t)) { E(); hot++; } }
  return { hot, videl };
}

// ---------- dlhe ulohy na pozadi: volanie z konzoly inak vyprsi (~30 s). B.job(async z => {...}); potom await B.cakaj() ----------
export let praca = null;
const oddych = () => new Promise(r => setTimeout(r, 0));
export function job(f) {
  const p = praca = { L: [], hotovo: false };
  const z = async (n, v) => { v = await v; p.L.push([n, v, denn(), Math.round(simulovane)]); await oddych(); return v; };
  f(z).catch(e => p.L.push(['CHYBA', String(e?.stack ?? e).slice(0, 300)])).finally(() => { p.hotovo = true; });
}
export async function cakaj(s = 25) {
  const t0 = performance.now(); while (praca && !praca.hotovo && performance.now() - t0 < s * 1000) await new Promise(r => setTimeout(r, 200));
  return JSON.stringify({ hotovo: praca?.hotovo, L: praca?.L.splice(0), co: co(), lod: { p: [hra.kanoe.poz.x, hra.kanoe.poz.y].map(Math.round), trup: Math.round(hra.kanoe.trup), voda: +hra.kanoe.voda.toFixed(2), v: +hra.kanoe.rychlost().toFixed(1) }, hl: hlasky(30) });
}
export async function plavA(x, z, o = {}) { if (vzd(x, z) > 150 && !o.rovno) return plavTrasou(x, z, o); const t0 = simulovane, trat = []; while (true) { const r = plav(x, z, { ...o, max: 30 }); trat.push(...r.trat.slice(-1)); if (r.r !== false) return { ...r, t: Math.round(simulovane - t0), trat: trat.slice(-8) }; if (simulovane - t0 > (o.max ?? 900)) return { r: false, t: Math.round(simulovane - t0), trat: trat.slice(-10) }; await oddych(); } }
export async function chodA(x, z, o = {}) { const t0 = simulovane; while (true) { const r = chod(x, z, { ...o, max: 30 }); if (r !== false) return r; if (simulovane - t0 > (o.max ?? 240)) return { r: false, kde: poz(), y: h.poz.y }; await oddych(); } }
// nova stranka: spusti posledny slot a pocka na svet (volat z konzoly po reload)
export async function spanok(hod = 6) {            // bez postele: precka noc pri ohni, prikladá a je
  const t0 = simulovane;
  while (Math.abs(hra.hodina() - hod) > 0.3 && simulovane - t0 < 900 && !zdr.mrtvy) { krok(5); const e = zoznamNepriatelov().find(e => !e.mrtvy && vzd(e.x, e.z) < 4); if (e) boj({ max: 15, dosah: 5, uhyb: false }); if (INV.pocet('drevo') && /priložiť/.test(napoveda()) && najblizsiOhen(poz().x, poz().z)?.palivo < 60) E(); najedz(62); await oddych(); }
  return co();
}
// mat aspon tolko (jednoduche suroviny z okolia); vrati, co stale chyba
export async function zasoba(co, { sek = 'kamenna_sekera', kr = 'kamenny_krompac' } = {}) {
  const mam = id => INV.pocet(id) >= (co[id] ?? 0);
  if (co.palica && !mam('palica')) { zober('palica', co.palica, { max: 6 }); trhaj('palica', ['ker', 'mangrova', 'akacia'], co.palica); await oddych(); }
  if (co.vlakno && !mam('vlakno')) { trava(co.vlakno, 80); await oddych(); }
  const nastroj = async (id) => { if (INV.pocet(id)) return true; if (INV.pocet('kamen') < 3) zober('kamen', 3, { max: 8 }); if (INV.pocet('vlakno') < 2) trava(4); if (!INV.pocet('palica')) trhaj('palica', ['ker'], 1); await oddych(); return vyrob(id) === true; };
  for (let i = 0; i < 12 && co.drevo && !mam('drevo'); i++) { await nastroj(sek); rubaj('drevo', ['palma', 'strom', 'pahyl', 'mangrova', 'akacia'], sek, co.drevo, { max: 4 }); await oddych(); }
  for (let i = 0; i < 12 && co.kamen && !mam('kamen'); i++) { await nastroj(kr); await taz('kamen', 'balvan', kr, co.kamen, { max: 3 }); await oddych(); }
  if (co.list && !mam('list')) { trhaj('list', ['papradie'], co.list); await oddych(); }
  return Object.fromEntries(Object.entries(co).filter(([id, n]) => INV.pocet(id) < n).map(([id, n]) => [id, `${INV.pocet(id)}/${n}`]));
}
// ujde na `d` m a caka, kym sa zahoji (je sa, co ma)
export async function zahoj(na = 90, x, z, max = 600) {
  const t0 = simulovane; if (x !== undefined) await chodA(x, z, { tol: 4, max: 60 });
  while (zdr.zdravie < na && !zdr.mrtvy && simulovane - t0 < max) { najedz(75); branSa(); krok(3); await oddych(); }
  return { zdr: Math.round(zdr.zdravie), s: Math.round(simulovane - t0), hlad: Math.round(zdr.hlad) };
}

// po nacitani stranky: await B.start() spusti posledny slot
export async function doLode() { const k = hra.kanoe; await chodA(k.poz.x, k.poz.y, { tol: 4, max: 200, stop: () => /nastúpiť/.test(napoveda()) }); return nastup(); }
export async function cesta(x, z, R = 220, o = {}) { najedz(80); const a = await doLode(); if (a !== true) return a; const r = await plavA(x, z, { tol: 20, max: 1200, plachta: true, pristan: R, stop: () => /breh/.test(napoveda()) && vzd(x, z) < R * 1.25, ...o }); return { ...r, von: vystup(), trat: r.trat.slice(-3) }; }

// ---------- trasa po mori: A* po mriezke, voda aspon 2 m hlboka aj okolo ----------
const odstupU = () => (hra.kanoe?.stat?.dlzka > 15 ? 17 : 12);      // velka lod potrebuje viac miesta medzi skalami
export function trasa(x, z, R = 0) {
  const G = 16, a = poz(), m = 500, x0 = Math.min(a.x, x) - m, z0 = Math.min(a.z, z) - m, W = Math.ceil((Math.abs(a.x - x) + 2 * m) / G), H = Math.ceil((Math.abs(a.z - z) + 2 * m) / G);
  const hod = new Float32Array(W * H), X = i => x0 + (i % W) * G, Z = i => z0 + Math.floor(i / W) * G, id = (x, z) => Math.round((z - z0) / G) * W + Math.round((x - x0) / G);
  const vol = i => { if (!hod[i]) { let v = 1; for (const [p, q] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) if (vyskaTerenu(X(i) + p, Z(i) + q) > -1.6) v = 2; if (v === 1 && utesPod(X(i), Z(i), odstupU())) v = 2; hod[i] = v; } return hod[i] === 1; };
  const s = id(a.x, a.z), g = new Float32Array(W * H).fill(Infinity), od = new Int32Array(W * H).fill(-1), q = []; g[s] = 0;
  const dal = i => Math.hypot(X(i) - x, Z(i) - z), push = (i, f) => { q.push([f, i]); let k = q.length - 1; while (k) { const p = (k - 1) >> 1; if (q[p][0] <= q[k][0]) break; [q[p], q[k]] = [q[k], q[p]]; k = p; } };
  const pop = () => { const v = q[0], l = q.pop(); if (q.length) { q[0] = l; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= q.length) break; if (c + 1 < q.length && q[c + 1][0] < q[c][0]) c++; if (q[k][0] <= q[c][0]) break; [q[c], q[k]] = [q[k], q[c]]; k = c; } } return v[1]; };
  push(s, dal(s)); let naj = s, najD = dal(s), n = 0;
  while (q.length && n++ < 400000) {
    const i = pop(), d = dal(i); if (d < najD) { najD = d; naj = i; } if (d < G * 1.5) break;
    for (const [p, r] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const cx = i % W + p, cz = Math.floor(i / W) + r; if (cx < 0 || cz < 0 || cx >= W || cz >= H) continue; const j = cz * W + cx; if (g[i] > 40 && !vol(j)) continue;
      if (g[i] <= 40 && vyskaTerenu(X(j), Z(j)) > -0.8) continue;
      const c = g[i] + G * Math.hypot(p, r); if (c < g[j]) { g[j] = c; od[j] = i; push(j, c + dal(j)); }
    }
  }
  const b = []; for (let i = naj; i !== -1; i = od[i]) b.push([X(i), Z(i)]); b.reverse();
  const jasno = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let d = 0; d < L; d += 8) for (const o of [-9, 0, 9]) if (vyskaTerenu(p[0] + (q[0] - p[0]) * d / L - (q[1] - p[1]) / L * o, p[1] + (q[1] - p[1]) * d / L + (q[0] - p[0]) / L * o) > -1.5 || (!o && utesPod(p[0] + (q[0] - p[0]) * d / L, p[1] + (q[1] - p[1]) * d / L, odstupU() - 1))) return false; return true; };
  const v = [b[0]]; for (let i = 0; i < b.length - 1;) { let j = Math.min(b.length - 1, i + 90); while (j > i + 1 && !jasno(b[i], b[j])) j--; v.push(b[j]); i = j; }
  return { body: v.slice(1), zvysok: Math.round(najD), n };
}
export async function plavTrasou(x, z, o = {}) {
  const t0 = simulovane, T = trasa(x, z), stop = o.stop; const trat = [];
  for (let i = 0; i < T.body.length; i++) {
    const [bx, bz] = T.body[i], posl = i === T.body.length - 1; const [nx, nz] = T.body[i + 1] ?? [bx, bz], usek = Math.hypot(nx - bx, nz - bz), prejdeny = () => !posl && vzd(nx, nz) < usek - 25 && !utesPod(bx, bz, 40);   // prúd ho uniesol za bod
    while (true) {
      const r = plav(bx, bz, { ...o, tol: posl ? 14 : utesPod(bx, bz, 40) ? 7 : 16, max: 25, pristan: 0, plachta: o.plachta, stop: () => stop?.() || (prejdeny() && 'prejdeny'), volne: true });
      if (r.s === 'prejdeny') break;
      if (Math.min(zdr.hlad, zdr.smad) < 45) najedz(75);
      if (r.r === true) break; if (r.r !== false) return { ...r, t: Math.round(simulovane - t0), trat };
      if (simulovane - t0 > (o.max ?? 1200)) return { r: false, t: Math.round(simulovane - t0), kde: poz(), ciel: [bx, bz], i, trat };
      await oddych();
    }
    trat.push([Math.round(bx), Math.round(bz), Math.round(simulovane - t0), Math.round(hra.kanoe.trup)]);
  }
  const r = await plavA(x, z, { ...o, rovno: true, max: 120 }); return { ...r, t: Math.round(simulovane - t0), trat };
}

// opravi trup (G) pri lodi, kym je co a z coho
export function opravLod() { let n = 0; const k = hra.kanoe; while (n < 12) { const t = k.trup; krok(0.1, [], ['KeyG']); if (k.trup <= t) break; n++; } return [Math.round(k.trup), n]; }

// ---------- trasa pesi: A* po mriezke 2.5 m, len kde sa da vyjst ----------
export function trasaPesi(x, z, { tol = 3, sklon = 0.9, okraj = 90, voda = false } = {}) {
  const G = 2.5, a = poz(), x0 = Math.min(a.x, x) - okraj, z0 = Math.min(a.z, z) - okraj, W = Math.ceil((Math.abs(a.x - x) + 2 * okraj) / G), H = Math.ceil((Math.abs(a.z - z) + 2 * okraj) / G);
  const X = i => x0 + (i % W) * G, Z = i => z0 + Math.floor(i / W) * G, vys = new Float32Array(W * H).fill(NaN), V = i => { if (vys[i] !== vys[i]) vys[i] = vyskaTerenu(X(i), Z(i)); return vys[i]; };
  const plne = new Set(); for (const u of uzlyPri(a.x, a.z) || []) if (u.rKolizia && !u.zniceny) { const r = u.rKolizia + 0.4; for (let p = -Math.ceil(r / G); p <= Math.ceil(r / G); p++) for (let q = -Math.ceil(r / G); q <= Math.ceil(r / G); q++) { const i = Math.round((u.z - z0) / G + q) * W + Math.round((u.x - x0) / G + p); if (i >= 0 && i < W * H && Math.hypot(X(i) - u.x, Z(i) - u.z) < r) plne.add(i); } }
  const s = Math.round((a.z - z0) / G) * W + Math.round((a.x - x0) / G), g = new Float32Array(W * H).fill(Infinity), od = new Int32Array(W * H).fill(-1), dal = i => Math.hypot(X(i) - x, Z(i) - z);
  const kos = []; const vloz = (i, f) => { (kos[f | 0] ||= []).push(i); }; g[s] = 0; vloz(s, dal(s)); let naj = s, najD = dal(s);
  hladaj: for (let f = 0; f < kos.length; f++) while (kos[f]?.length) {
    const i = kos[f].pop(), d = dal(i); if (d < najD) { najD = d; naj = i; } if (d < tol) break hladaj;
    for (const [p, r] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const cx = i % W + p, cz = Math.floor(i / W) + r; if (cx < 0 || cz < 0 || cx >= W || cz >= H) continue; const j = cz * W + cx; if (plne.has(j)) continue;
      const L = G * Math.hypot(p, r), dh = V(j) - V(i); if (V(j) < 0.2 && V(i) > 0.2 && !voda) continue; if (dh / L > sklon || dh / L < -1.6) continue;
      const c = g[i] + L * (1 + Math.abs(dh / L)); if (c < g[j] - 0.01) { g[j] = c; od[j] = i; vloz(j, Math.max(f, c + dal(j))); }
    }
  }
  const b = []; for (let i = naj; i !== -1; i = od[i]) b.push([X(i), Z(i)]); return { body: b.reverse(), zvysok: +najD.toFixed(1) };
}
export async function id(x, z, o = {}) { if (hra.vKanoe && !vystup()) return { uviazol: 'v lodi' };       // ide po trase; vrati true alebo kde uviazol
  for (let pokus = 0; pokus < 4; pokus++) {
    const T = trasaPesi(x, z, o); let zle = null;
    for (let i = 2; i < T.body.length + 1; i += 2) { const b = T.body[Math.min(i, T.body.length - 1)]; const r = chod(b[0], b[1], { tol: 1.6, max: 7, stop: o.stop }); if (r === 'mrtvy' || r === 'stop') return r; if (r !== true) { zle = [b, +vyskaTerenu(b[0], b[1]).toFixed(1), +h.poz.y.toFixed(1)]; break; } await oddych(); if (zdr.hlad < 40 || zdr.smad < 40) najedz(65); }
    if (!zle) return vzd(x, z) < (o.tol ?? 3) + 3 || { zvysok: T.zvysok, kde: Object.values(poz()).map(Math.round) };
    if (pokus === 3) return { uviazol: zle, zvysok: T.zvysok };
  }
}
// tazi uzly s trasou; vynecha nedostupne
export async function taz(id_, typ, nastroj, kolko, { max = 12, dosah = 400 } = {}) {
  const vyn = new Set(), zle = []; let n = 0;
  while (INV.pocet(id_) < kolko && n++ < max && !zdr.mrtvy) {
    const c = uzly(typ).filter(o => !vyn.has(o.u) && o.d < dosah)[0]; if (!c) break; vyn.add(c.u);
    const r = await id(c.u.x, c.u.z, { tol: 3 }); if (r === 'mrtvy') return r; if (r !== true) { zle.push([Math.round(c.u.x), Math.round(c.u.z), JSON.stringify(r).slice(0, 80)]); continue; }
    if (INV.pocet(nastroj) < 1 && vyrob(nastroj) !== true) return { stop: 'nemam ' + nastroj, ma: INV.pocet(id_) };
    rubaj(id_, [typ], nastroj, kolko, { max: 1, dosah: 8 }); await oddych();
  }
  return { ma: INV.pocet(id_), zle: zle.slice(0, 5), n };
}

export function pripraveny() { zdr.zdravie = 100; zdr.hlad = zdr.smad = 95; zdr.mokrota = 0; }      // najedeny a zdravy hrac (preskoci dlhe cakanie)
export function oblec(id_) { const i = INV.sloty.findIndex(s => s?.typ === id_); if (i < 0) return 'nemam'; INV.prepniBatoh(true, 'batoh'); const el = document.querySelector(`#batoh .slot[data-i="${i}"]`); el?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, button: 2 })); el?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 2 })); INV.prepniBatoh(false); return INV.pocet(id_) === 0; }
// chodza po osade: graf uzlov pirátov (PEVNOST.uzly/hrany) + dvere na E
export async function osadou(x, y, z, { tol = 1.2, stop = null, beh = false } = {}) {
  const { PEVNOST: P } = await import('/src/pevnost.js'), U = P.uzly.pevnost, H = P.hrany.pevnost, bl = [];
  const d3 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y) * 3, p0 = { x: h.poz.x, y: h.poz.y, z: h.poz.z };
  const naj = c => U.reduce((m, u, i) => { const d = d3(u, c); return d < m[0] ? [d, i] : m; }, [1e9, -1])[1];
  const ciel = naj({ x, y, z });
  for (let pokus = 0; pokus < 8; pokus++) {
    const p = { x: h.poz.x, y: h.poz.y, z: h.poz.z }, s = naj(p), D = U.map(() => 1e9), O = {}, Q = new Set([s]); D[s] = 0;
    while (Q.size) { const i = [...Q].reduce((a, b) => D[b] < D[a] ? b : a); Q.delete(i); for (const [a, b] of H) { const j = a === i ? b : b === i ? a : -1; if (j < 0 || bl.includes(i + '-' + j)) continue; const n = D[i] + d3(U[i], U[j]); if (n < D[j]) { D[j] = n; O[j] = i; Q.add(j); } } }
    if (D[ciel] === 1e9) return { nejde: 'graf', bl, od: s, ciel };
    const T = [ciel]; while (T[0] !== s) T.unshift(O[T[0]]);
    let zle = null;
    for (let k = 0; k < T.length && !zle; k++) {
      const u = U[T[k]]; let r = false;
      for (let i = 0; i < 4 && r !== true; i++) { if (/otvoriť/.test(napoveda()) && !/poklop|truhl/.test(napoveda())) E(/otvoriť/); r = chod(u.x, u.z, { tol: 0.9, beh, max: 14, stop: () => (stop && stop()) || (/otvoriť dvere|otvoriť bránu/.test(napoveda())) }); if (stop && stop()) return 'stop'; }
      if (vzd(u.x, u.z) > 1.4 || Math.abs(h.poz.y - u.y) > 1.8) zle = [T[k - 1] ?? s, T[k]];
      await new Promise(r => setTimeout(r, 0));
    }
    if (!zle) { chod(x, z, { tol, beh, max: 12 }); return vzd(x, z) < tol + 1.5 ? true : { blizko: vzd(x, z), y: h.poz.y }; }
    bl.push(zle.join('-'));
  }
  return { nejde: bl, kde: co().poz, y: h.poz.y, od: p0 };
}
export const tl = (okno, re) => { const b = [...document.querySelectorAll('#' + okno + ' button')].find(b => re.test(b.textContent)); b?.click(); krok(0.2); return b?.textContent ?? null; };   // tlacidlo v rozhovore
// boj s pirátmi pri hráčovi: otočí sa k najbližšiemu, dobehne a udrie; vráti počet, čo ostali do `r` m
export async function bojPirati({ r = 9, max = 40, zbran: zb = 'klepetovy_kyj', koniec = 25 } = {}) {
  const t0 = simulovane, blizki = () => hra.pirati().zoznam().filter(p => ['boj', 'hlada', 'podozrenie', 'signal', 'delo'].includes(p.stav) && Math.hypot(p.x - h.poz.x, p.z - h.poz.z) < r && Math.abs(p.y - h.poz.y) < 2.5).sort((a, b) => vzd(a.x, a.z) - vzd(b.x, b.z));
  doRuky(zb);
  while (simulovane - t0 < max && zdr.zdravie > koniec && !zdr.mrtvy) {
    const c = blizki()[0]; if (!c) return 0;
    if (Math.hypot(c.x - h.poz.x, c.z - h.poz.z) > 2) { const r_ = chod(c.x, c.z, { tol: 1.7, max: 0.6 }); }
    else { hra.otoc(Math.atan2(h.poz.x - c.x, h.poz.z - c.z), -0.15); klik(); krok(0.35); }
    await new Promise(r => setTimeout(r, 0));
  }
  return blizki().length;
}
// suboj s krakenom z lode: kruzi okolo stredu laguny (R m) a pali tym bokom, na ktorom je ciel; voda V, trup G
export async function bojKraken({ max = 240, R = 95, doTrup = 60 } = {}) {
  const t0 = simulovane, L = []; let tl = 0, tg = 0, posledne = ''; hra.kanoe.maxTrup0 = hra.kanoe.stat.trup ?? 420;
  while (simulovane - t0 < max) {
    const k = hra.kanoe, s = hra.kraken();
    if (zdr.mrtvy || !hra.vKanoe || s.vyhra || s.mrtvy || k.trup < doTrup) break;
    const [cx, cz] = s.stred, dx = k.poz.x - cx, dz = k.poz.y - cz, r = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
    const vp = a + (r > R ? 0.12 : 0.35), rr = R, ciel = smerK(cx + Math.sin(vp + 0.35) * rr, cz + Math.cos(vp + 0.35) * rr);
    const od = Math.atan2(Math.sin(ciel - k.smer), Math.cos(ciel - k.smer)), kl = ['KeyW'];
    if (od > 0.08) kl.push('KeyA'); else if (od < -0.08) kl.push('KeyD'); if (k.voda > 0.1) kl.push('KeyV');
    if (k.trup < 0.62 * k.maxTrup0 && INV.pocet('drevo') >= 2 && INV.pocet('vlakno') >= 1 && simulovane - tg > 1) { tg = simulovane; krok(0.05, [], ['KeyG']); }
    // ciele: chapadla v dostrele boku, inak hlava
    const T = s.chapPoz.map(q => [q[0], q[1] || 3, q[2]]); if (s.faza >= 2 && !s.nepristupny && s.poz) T.push([s.poz[0] + cx, 6, s.poz[1] + cz]);
    const rx = Math.cos(k.smer), rz = -Math.sin(k.smer), fx = -Math.sin(k.smer), fz = -Math.cos(k.smer), n = k.nabijanie ?? {}; let stlac = [];
    for (const [x, y, z] of T.sort((p, q) => vzd(p[0], p[2]) - vzd(q[0], q[2]))) {
      const ex = x - k.poz.x, ez = z - k.poz.y, D = Math.hypot(ex, ez), bok = (ex * rx + ez * rz) / D, st = bok > 0 ? 1 : -1;
      if (Math.abs(Math.atan2(ex * fx + ez * fz, Math.abs(ex * rx + ez * rz))) > 0.5 || n[st] > 0 || D > 160) continue;
      const el = D < 20 ? Math.atan2(y - 3, D) : 0.5 * Math.asin(Math.min(1, 9.81 * D / 3025)) + (y - 3) / D;
      hra.otoc(Math.atan2(-ex, -ez), 0.3 - (Math.max(-0.04, Math.min(0.42, el)) - 0.15) / 0.6); stlac = ['Mys0']; break;
    }
    if (zdr.zdravie < 55 || zdr.hlad < 50) najedz(80);
    krok(0.15, kl.concat(stlac), stlac);
    const st = s.faza + ' ' + s.hlava + ' ch' + s.chapadla.length; if (st !== posledne && simulovane - tl > 4) { tl = simulovane; posledne = st; L.push([Math.round(simulovane - t0), st, s.hpPercent, Math.round(k.trup), Math.round(zdr.zdravie), Math.round(r), s.odsekle]); }
    if (Math.random() < 0.1) await new Promise(r => setTimeout(r, 0));
  }
  const s = hra.kraken(), k = hra.kanoe; return { t: Math.round(simulovane - t0), hp: s.hpPercent, faza: s.faza, vyhra: s.vyhra, odsekle: s.odsekle, trup: Math.round(k.trup), voda: +k.voda.toFixed(2), zdr: Math.round(zdr.zdravie), L };
}
// potopi hliadkove clny, co po nas idu: natoci sa k nim bokom a pali salvy
export async function potopClny({ max = 90, dosah = 170 } = {}) {
  const t0 = simulovane, zive = () => hra.pirati().clny.filter(c => c.hp > 0 && c.model && vzd(c.x, c.z) < dosah).sort((a, b) => vzd(a.x, a.z) - vzd(b.x, b.z));
  let bez = 0;
  while (simulovane - t0 < max && hra.vKanoe && !zdr.mrtvy) {
    const c = zive()[0], k = hra.kanoe; if (!c) { if ((bez += 1) > 3) break; krok(0.5); continue; } bez = 0;
    const ex = c.x - k.poz.x, ez = c.z - k.poz.y, D = Math.hypot(ex, ez), kC = Math.atan2(-ex, -ez);
    const st = Math.sin(kC - k.smer) > 0 ? -1 : 1, od = Math.atan2(Math.sin(kC + st * Math.PI / 2 - k.smer), Math.cos(kC + st * Math.PI / 2 - k.smer));   // chcem mat clna na boku
    const kl = k.rychlost() < 3 ? ['KeyW'] : []; if (od > 0.06) kl.push('KeyA'); else if (od < -0.06) kl.push('KeyD'); if (k.voda > 0.1) kl.push('KeyV');
    let s = []; if (Math.abs(od) < 0.3 && !((k.nabijanie ?? {})[st] > 0)) { const el = 0.5 * Math.asin(Math.min(1, 9.81 * D / 3025)) - 2 / D; hra.otoc(kC, 0.3 - (Math.max(-0.04, Math.min(0.42, el)) - 0.15) / 0.6); s = ['Mys0']; }
    krok(0.15, kl.concat(s), s);
    if (Math.random() < 0.1) await new Promise(r => setTimeout(r, 0));
  }
  return { t: Math.round(simulovane - t0), ostali: zive().map(c => [Math.round(vzd(c.x, c.z)), c.hp]), trup: Math.round(hra.kanoe.trup) };
}
// faza 1 krakena z paluby: uhyba z kruhu / pasu a seka chapadla, co su na dosah
export async function krakenPaluba({ max = 150, zb = 'klepetovy_kyj' } = {}) {
  const t0 = simulovane, L = []; let tl = -9, tg = 0; hra.kanoe.maxTrup0 = hra.kanoe.stat.trup ?? 420;
  if (hra.vKanoe) { krok(1 / 60, ['KeyE'], ['KeyE']); krok(0.3); } doRuky(zb);
  const k = hra.kanoe, os = () => [Math.sin(k.smer), Math.cos(k.smer)];                       // +  = ku korme
  const lok = (x, z) => { const [ax, az] = os(), dx = x - k.poz.x, dz = z - k.poz.y; return [dx * az - dz * ax, dx * ax + dz * az]; };
  const svet = (lx, lz) => { const [ax, az] = os(); return [k.poz.x + lx * az + lz * ax, k.poz.y - lx * ax + lz * az]; };
  const idz = (lx, lz, t = 0.3) => { const [x, z] = svet(Math.max(-1.8, Math.min(1.8, lx)), Math.max(-7, Math.min(6, lz))); const t1 = simulovane; chod(x, z, { tol: 0.5, max: t }); if (simulovane === t1) krok(0.1); };
  let uhol = 0;
  while (simulovane - t0 < max && !zdr.mrtvy && !hra.vKanoe) {
    const s = hra.kraken(); if (s.faza !== 1 || s.hlava === 'start' && s.hpPercent <= 60 || k.trup < 40) break;
    const [mx, mz] = lok(h.poz.x, h.poz.z), nap = s.chapadla.find(c => /^(napriah|utok):(slam|sweep)/.test(c));
    if (nap && !uhol) uhol = mz > 0 ? -1 : 1; if (!nap) uhol = 0;
    if (nap) idz(1.3 * (mx > 0 ? 1 : -1), mz + uhol * 4.5, 0.25);
    else {
      const c = s.chapPoz.filter(q => q[1] < h.poz.y + 5).map(q => [...lok(q[0], q[2]), q]).sort((a, b) => Math.hypot(a[0] - mx, a[1] - mz) - Math.hypot(b[0] - mx, b[1] - mz))[0];
      if (!c) krok(0.2); else if (Math.hypot(c[0] - mx, c[1] - mz) > 2) idz(c[0], c[1], 0.3);
      if (c) { hra.otoc(Math.atan2(h.poz.x - c[2][0], h.poz.z - c[2][2]), 0); klik(0.05); krok(0.2); }
    }
    if (k.trup < 0.6 * k.maxTrup0 && INV.pocet('drevo') >= 2 && INV.pocet('vlakno') && simulovane - tg > 1) { tg = simulovane; krok(0.05, [], ['KeyG']); }
    if (zdr.zdravie < 60) najedz(85);
    if (simulovane - tl > 8) { tl = simulovane; L.push([Math.round(simulovane - t0), s.hpPercent, Math.round(k.trup), Math.round(zdr.zdravie), s.chapadla.join(' ')]); }
    if (Math.random() < 0.1) await new Promise(r => setTimeout(r, 0));
  }
  const s = hra.kraken(); return { t: Math.round(simulovane - t0), hp: s.hpPercent, faza: s.faza, odsekle: s.odsekle, trup: Math.round(k.trup), zdr: Math.round(zdr.zdravie), vKanoe: hra.vKanoe, L };
}
