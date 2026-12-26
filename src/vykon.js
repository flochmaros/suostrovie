// Vykon: meranie (cas snimky, prechody grafiky, aktualizuj volania) + nastavenie kvality + sprava bodovych svetiel.
//
// Meranie:  hra.vykon()                 prehlad (FPS, renderer.info, kvalita, posledne meranie)
//           hra.vykon('meraj', 60)      odohra 60 snimok synchronne (gl.finish po kazdom prechode = cas GPU+CPU)
//           await hra.vykon('miesta')    4 stale miesta (more, dzungla, osada, skaly) -> tabulka
//           hra.vykon('porovnaj')       zmeria snimku s kazdou castou vypnutou (tiene, bloom, voda, vegetacia…)
//           hra.vykon('vyp', 'tiene')   / ('zap', 'tiene') prepinace casti (zoznam CASTI)
//           hra.vykon('kvalita', 'nizka'|'stredna'|'vysoka')
// V kode: bod('meno') zapise cas od posledneho bodu (len ked M.zap), bodG('meno') to iste pre grafiku (s gl.finish).
import * as THREE from 'three';
import { uPresvit } from './svet/presvit.js';

// ?bezoptim v adrese = povodne spravanie (bez optimalizacii z 14. 12. 2026) na porovnanie pred/po
export const BEZ_OPTIM = typeof location !== 'undefined' && new URLSearchParams(location.search).has('bezoptim');

export const M = { zap: false, sync: false, cpu: {}, gpu: {}, snimky: 0 };
let t0 = 0, gl = null;

export function zacniBody() { if (M.zap) t0 = performance.now(); }
export function bod(meno) {
  if (!M.zap) return;
  const t = performance.now();
  M.cpu[meno] = (M.cpu[meno] || 0) + t - t0; t0 = t;
}
export function bodG(meno) {
  if (!M.zap) return;
  if (M.sync && gl) gl.finish();                   // pocka, kym GPU dokresli -> cas prechodu
  const t = performance.now();
  M.gpu[meno] = (M.gpu[meno] || 0) + t - t0; t0 = t;
}

// ---------- kvalita ----------
// pomer = pixelRatio (strop), tien = velkost mapy tienov, tienKazdy = prepocet tienov kazdy n-ty snimok,
// msaa = vzorky antialiasingu, bloom = 0 vyp / 0.5 polovicne / 1 plne, podvod = zmensenie textury pod vodou,
// svetla = kolko bodovych svetiel naraz (najblizsie zapnute), dohlad = koniec hmly (m),
// luce = luce slnka (grafika.js), presvit = presvitanie listov a plachiet (svet/presvit.js)
export const KVALITY = {
  nizka:   { meno: 'Nízka',   pomer: 0.75, tien: 1024, tienKazdy: 2, tienPcfSoft: false, msaa: 0, bloom: 0,   podvod: 3, svetla: 3, vegetacia: 0.6, luce: 0, presvit: 0 },
  stredna: { meno: 'Stredná', pomer: 1.0,  tien: 2048, tienKazdy: 1, tienPcfSoft: true, msaa: 2, bloom: 0.5, podvod: 2, svetla: 5, vegetacia: 0.85, luce: 1, presvit: 1 },
  povodna: { meno: 'Pôvodná (?bezoptim)', pomer: 1.25, tien: 4096, tienKazdy: 1, tienPcfSoft: true, msaa: 4, bloom: 1, podvod: 2, svetla: 99, vegetacia: 1, luce: 0, presvit: 0 },
  vysoka:  { meno: 'Vysoká',  pomer: 1.25, tien: 4096, tienKazdy: 1, tienPcfSoft: true,  msaa: 4, bloom: 1,   podvod: 2, svetla: 8, vegetacia: 1, luce: 1, presvit: 1 },
};

// ---------- bodove svetla ----------
// three.js pocita v shaderi kazde bodove svetlo v scene (aj s intenzitou 0!). V hre ich je ~37 (fakle, ohne, osada,
// delo, sip…) a skoro vsetky su vypnute -> kazdy pixel zbytocne prechadza 37 svetiel. Tu nechame "zapnutych" (vrstva 0)
// presne N svetiel: najprv svietiace a najblizsie ku kamere, zvysok doplnime vypnutymi. Pocet je stale rovnaky,
// takze sa shadery neprekompilovavaju. Ostatne svetla dostanu vrstvu 31, ktoru kamera nevidi.
const VRSTVA_SKRYTE = 31;
let svetla = [], obnovSvetlaT = 0;
const _p = new THREE.Vector3();
function viditelne(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
export function spravujSvetla(scena, kamera, n) {
  if (--obnovSvetlaT <= 0) {                       // zoznam svetiel obnovime raz za ~2 s (nove fakle, ohne…)
    obnovSvetlaT = 120; svetla = [];
    scena.traverse(o => { if (o.isPointLight || o.isSpotLight) svetla.push(o); });
  }
  const kand = [];
  for (const l of svetla) {
    if (!l.parent || !viditelne(l)) { l.layers.set(VRSTVA_SKRYTE); continue; }   // skryte modulom: aj tak sa nepocita
    l.getWorldPosition(_p);
    const d = _p.distanceTo(kamera.position);
    const dosah = l.distance > 0 ? l.distance : 1e9;
    // skore: svietiace v dosahu najprv (blizsie lepsie), potom vypnute
    const sviti = l.intensity > 0 && d < dosah + 40;
    kand.push({ l, s: (sviti ? 0 : 1e7) + d });
  }
  kand.sort((a, b) => a.s - b.s);
  kand.forEach((k, i) => {
    if (i < n) k.l.layers.set(0); else k.l.layers.set(VRSTVA_SKRYTE);
  });
}
export function stavSvetiel() {
  return svetla.map(l => ({ meno: l.name || l.parent?.name || l.type, i: +l.intensity.toFixed(2), vrstva: l.layers.mask === 1 ? 'on' : 'skryte' }));
}

// ---------- prepinace casti (na meranie) ----------
// grafika: tiene, bloom, luce, presvit, voda (textura sveta pod vodou), svetla (sprava svetiel vyp = vsetky svetla v shaderi)
// scena: vegetacia, skaly, osada = objekty s userData.cast -> vrstva 29 (kamera ju nevidi, ani tiene)
export const CASTI = ['tiene', 'bloom', 'luce', 'presvit', 'voda', 'svetla', 'vegetacia', 'skaly', 'osada'];
const SCENOVE = ['vegetacia', 'skaly', 'osada'];
function prepniCast(g, cast, vypnut) {
  g.vyp[cast] = vypnut;
  if (cast === 'bloom') g.bloom.enabled = !vypnut && g.K.bloomZap;
  if (cast === 'presvit') uPresvit.value = vypnut ? 0 : g.K.presvit;
  if (SCENOVE.includes(cast)) g.scena.traverse(o => {
    if (o.userData.cast !== cast) return;
    o.traverse(d => { if (vypnut) d.layers.set(29); else d.layers.set(0); });
  });
}

// odohra n snimok synchronne a vrati priemerne casy v ms
function meraj(ctx, n = 60) {
  const { g, aktualizuj } = ctx;
  gl = g.renderer.getContext();
  M.zap = true; M.sync = true; M.cpu = {}; M.gpu = {};
  const info = { calls: 0, triangles: 0 };
  for (let i = 0; i < 3; i++) { aktualizuj(); g.vykresli(); }   // zahriatie (kompilacia shaderov)
  M.cpu = {}; M.gpu = {};
  gl.finish();
  const t = performance.now(), casy = [];
  for (let i = 0; i < n; i++) {
    const ts = performance.now();
    aktualizuj();
    zacniBody(); g.vykresli();
    casy.push(performance.now() - ts);
    info.calls += g.renderer.info.render.calls; info.triangles += g.renderer.info.render.triangles;
  }
  casy.sort((a, b) => a - b);
  const spolu = casy[Math.floor(n / 2)];             // median: jedna pomala snimka (GC, kompilacia) ho nepokazi
  const priemer = (performance.now() - t) / n;
  M.zap = false; M.sync = false;
  const zaokr = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v / n).toFixed(2)]));
  const cpu = zaokr(M.cpu), gpu = zaokr(M.gpu);
  return {
    snimka: +spolu.toFixed(2), priemer: +priemer.toFixed(2), fpsOdhad: Math.round(1000 / spolu),
    logika: +Object.values(cpu).reduce((a, b) => a + b, 0).toFixed(2),
    grafika: +Object.values(gpu).reduce((a, b) => a + b, 0).toFixed(2),
    volania: Math.round(info.calls / n), trojuholniky: Math.round(info.triangles / n),
    cpu, gpu,
  };
}

// 4 stale miesta (more, dzungla, osada, skalne pole), rovnaky pohlad -> tabulka pred/po. Async: await hra.vykon('miesta')
async function merajMiesta(ctx, n = 40) {
  const hra = window.hra, cakaj = ms => new Promise(r => setTimeout(r, ms));
  const nacitaj = async () => {
    for (let i = 0; i < 200; i++) { hra.sim(0.2); if (!document.getElementById('nacitanie')?.textContent) break; await cakaj(5); }
    hra.sim(1);
  };
  const miesta = {
    more: () => { hra.naOstrov('domov'); hra.hrac.poz.x += 900; hra.hrac.poz.y = 0; },
    dzungla: () => hra.naOstrov('dzungla_predkov'),
    osada: () => hra.naOstrov('cierny_zub'),
    skaly: () => hra.skaly('tp'),
  };
  const out = {};
  for (const [m, f] of Object.entries(miesta)) {
    f(); hra.otoc(0.8, 0.12); await nacitaj(); hra.otoc(0.8, 0.12); await cakaj(50);
    const r = meraj(ctx, n);
    out[m] = { ms: r.snimka, fps: r.fpsOdhad, logika: r.logika, volania: r.volania, trojuholniky: Math.round(r.trojuholniky / 1000) + 'k', gpu: r.gpu };
    await cakaj(50);
  }
  return out;
}

export function konzolaVykonu(ctx) {
  const { g } = ctx;
  let posledne = null;
  return function vykon(co, a) {
    if (co === 'meraj') return (posledne = meraj(ctx, a));
    if (co === 'miesta') return merajMiesta(ctx, a);
    if (co === 'vyp' || co === 'zap') { prepniCast(g, a, co === 'vyp'); return { ...g.vyp }; }
    if (co === 'kvalita') return ctx.kvalita(a);   // nastavenia.js (uklada sa)
    if (co === 'svetla') return stavSvetiel();
    if (co === 'porovnaj') {                         // snimka s kazdou castou vypnutou (n snimok na meranie)
      const n = a || 30, zaklad = meraj(ctx, n), vys = { vsetko: zaklad.snimka };
      for (const c of CASTI) {
        prepniCast(g, c, true);
        vys['bez ' + c] = meraj(ctx, n).snimka;
        prepniCast(g, c, false);
      }
      return { ...vys, detail: zaklad };
    }
    const r = g.renderer, ri = r.info;
    return {
      kvalita: g.K.meno, pixelRatio: r.getPixelRatio(), rozlisenie: r.getDrawingBufferSize(new THREE.Vector2()).toArray(),
      volania: ri.render.calls, trojuholniky: ri.render.triangles, textury: ri.memory.textures, geometrie: ri.memory.geometries,
      programy: ri.programs?.length, vypnute: { ...g.vyp }, posledneMeranie: posledne,
    };
  };
}
