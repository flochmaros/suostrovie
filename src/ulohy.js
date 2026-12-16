// Dennik uloh: sleduje postup, ukladanie, oznamenie, HUD panel (vpravo hore) a okno Dennika (J).
import { UI } from './ikony.js';
import { KAPITOLY } from './obsah/ulohy.js';
import { pocet, pridaj, vykresli as vykresliInventar } from './inventar.js';
import { PREDMETY } from './obsah/predmety.js';
import { diely } from './stavba.js';
import { pasmo } from './svet.js';
import { polohaMajaka, jeZapaleny, precitane, textSpravy } from './majak.js';
import { SPRAVY } from './obsah/spravy.js';

const $ = id => document.getElementById(id);
let ctx = { poz: () => ({ x: 0, z: 0 }), lodUroven: () => 0, oznam: () => {}, zvuk: () => {}, zavrel: () => {} };
let hotove = new Set();     // id splnenych uloh
let udal = {};              // pocitadla udalosti: 'vyrob:id', 'ohen', 'upec', 'zjedz'
let skryty = false;
let otvorene = false;
let t = 0;

const vsetky = KAPITOLY.flatMap(k => k.ulohy);
const kapHotova = k => k.ulohy.every(u => hotove.has(u.id));
const odhalena = k => !k.odhal || !!udal['odhal:' + k.id];   // skryta kapitola (Piratska pevnost) sa ukaze az na mieste
const kapOdomknuta = i => odhalena(KAPITOLY[i]) && (i === 0 || KAPITOLY[i].volna || kapHotova(KAPITOLY[i - 1]));   // `volna` kapitola je dostupna hned (vedla hlavneho pribehu)

// postup ulohy: [aktualne, cielove]
function postup(u) {
  const n = u.pocet || 1;
  switch (u.typ) {
    case 'mat': return [pocet(u.ciel), n];
    case 'postav': return [diely.filter(d => d.typ === u.ciel).length, n];
    case 'pasmo': { const p = ctx.poz(); return [pasmo(p.x, p.z) >= u.ciel ? 1 : 0, 1]; }
    case 'lod': return [ctx.lodUroven() >= u.ciel ? 1 : 0, 1];
    case 'sprava': return [precitane.size, n];
    case 'majak_blizko': { const m = polohaMajaka(u.ciel), p = ctx.poz(); return [m && Math.hypot(m.x - p.x, m.z - p.z) < 30 ? 1 : 0, 1]; }
    case 'majak': return [jeZapaleny(u.ciel) ? 1 : 0, 1];
    case 'blizko': { const [x, z, r] = u.ciel, p = ctx.poz(); return [Math.hypot(x - p.x, z - p.z) < r ? 1 : 0, 1]; }
    case 'uloven': case 'uspi': case 'pevnost': case 'infiltracia': return [udal[u.typ + ':' + u.ciel] || 0, n];
    case 'zabi': return [udal['zabi:' + u.ciel] || 0, n];
    case 'vyrob': return [udal['vyrob:' + u.ciel] || 0, n];
    default: return [udal[u.typ] || 0, n];   // ohen, upec, zjedz
  }
}
const splnena = u => { const [a, n] = postup(u); return a >= n; };

function odmen(u) {
  const text = [];
  for (const [id, n] of u.odmena || []) {
    if (!PREDMETY[id]) continue;                  // neznamy predmet sa preskoci
    if (pridaj(id, n) < n) text.push(`${n}× ${PREDMETY[id].ikona}`);
  }
  vykresliInventar();
  return text.join(' ');
}

// aktualna uloha = prva nesplnena v prvej odomknutej kapitole s nesplnenou ulohou
function aktualna() {
  for (let i = 0; i < KAPITOLY.length; i++) {
    if (!kapOdomknuta(i)) break;
    if (KAPITOLY[i].volna) continue;
    const u = KAPITOLY[i].ulohy.find(x => !hotove.has(x.id));
    if (u) return { u, kap: KAPITOLY[i] };
  }
  return null;
}

// hlasenie udalosti z hry: hlas('vyrob', 'kamenna_sekera'), hlas('ohen'), hlas('upec'), hlas('zjedz')
export function hlas(typ, id) {
  const k = id ? `${typ}:${id}` : typ;
  udal[k] = (udal[k] || 0) + 1;
  skontroluj();
}

export function skontroluj() {
  let zmena = false;
  for (let i = 0; i < KAPITOLY.length; i++) {
    if (!kapOdomknuta(i)) continue;
    for (const u of KAPITOLY[i].ulohy) {
      if (hotove.has(u.id) || !splnena(u)) continue;
      hotove.add(u.id); zmena = true;
      const o = odmen(u);
      ctx.zvuk();
      ctx.oznam(`${UI.dennik} Úloha splnená: ${casti(u)[0]}${o ? ' · odmena ' + o : ''}`);
      if (kapHotova(KAPITOLY[i])) ctx.oznam(KAPITOLY[i + 1] && !KAPITOLY[i + 1].volna && !KAPITOLY[i].volna ? `${UI.dennik} Nová kapitola: ${KAPITOLY[i + 1].meno}` : `${UI.dennik} Kapitola dokončená`);
    }
  }
  if (zmena) { vykresliHud(); if (otvorene) vykresliOkno(); }
}

// prva nesplnena uloha vo volnej kapitole (Lovec) - ukazuje sa v HUD pod hlavnou
function aktualnaVolna() {   // odhalena miestna kapitola (odhal) ma prednost pred Lovcom
  for (const k of [...KAPITOLY].sort((a, b) => !!b.odhal - !!a.odhal)) if (k.volna && odhalena(k)) { const u = k.ulohy.find(x => !hotove.has(x.id)); if (u) return { u, kap: k }; }
  return null;
}

// ---------- HUD ----------
function vykresliHud() {
  const h = $('uloha-hud');
  if (!h) return;
  const a = aktualna();
  h.style.display = skryty ? 'none' : 'block';
  $('uloha-ukaz').style.display = skryty ? 'block' : 'none';
  const v = aktualnaVolna();
  const vedla = v ? `<div style="opacity:.8;margin-top:4px"><small>${v.kap.meno}:</small> ${v.u.text}${(v.u.pocet || 1) > 1 ? ` <span class="uloha-p">${Math.min(postup(v.u)[0], v.u.pocet)}/${v.u.pocet}</span>` : ''}</div>` : '';
  if (!a) { h.innerHTML = `<b>${UI.dennik} Denník</b><div>Všetky úlohy splnené – ďalšie pribudnú.</div>${vedla}`; return; }
  const [x, n] = postup(a.u);
  h.innerHTML = `<b>${UI.dennik} ${a.kap.meno}</b><div>${a.u.text}${n > 1 ? ` <span class="uloha-p">${Math.min(x, n)}/${n}</span>` : ''}</div>${vedla}<small>J – denník · klik skryje</small>`;
}

// ---------- okno: otvorena kniha (styly src/ui/dennik.css) ----------
const RIMSKE = ['I', 'II', 'III', 'IV', 'V'];
let zalozka = 'ulohy';      // 'ulohy' | 'listy'
let vybranaKap = null;      // index kapitoly; null = aktualna
let vybranyList = null;     // index spravy; null = posledna najdena
let splneneOtvorene = false;
let kluc = '';              // stav naposledy vykresleneho okna
let strana = '';            // zalozka + kapitola/list; na tej istej strane sa drzi rolovanie

// kratky nadpis + tip; ak uloha nema pole tip, rozdeli sa text pri ' ('
function casti(u) {
  if (u.tip !== undefined) return [u.text, u.tip];
  const i = u.text.indexOf(' (');
  return i < 0 ? [u.text, ''] : [u.text.slice(0, i), u.text.slice(i + 2).replace(/\)$/, '')];
}

function zobrazenaKap() {
  if (vybranaKap !== null && kapOdomknuta(vybranaKap)) return vybranaKap;
  const a = aktualna();
  return a ? KAPITOLY.indexOf(a.kap) : KAPITOLY.length - 1;
}

const najdeneListy = () => [...precitane].filter(i => SPRAVY[i]);
const zobrazenyList = () => precitane.has(vybranyList) ? vybranyList : najdeneListy().pop();

// vsetko, od coho zavisi obsah okna – ked sa nezmeni, okno sa neprekresluje
const klucOkna = () => JSON.stringify([zalozka, zobrazenaKap(), zobrazenyList(), hotove.size, najdeneListy(),
  KAPITOLY[zobrazenaKap()].ulohy.map(u => hotove.has(u.id) ? -1 : Math.min(...postup(u)))]);

function stranyUloh() {
  const vyb = zobrazenaKap(), akt = aktualna();
  const lava = '<h2>Kapitoly</h2>' + KAPITOLY.map((k, i) => {
    const cislo = RIMSKE[i] || i + 1;
    if (!kapOdomknuta(i)) return `<div class="d-kap zamknuta"><span class="d-cislo">${UI.zamok}</span><span class="d-meno">Kapitola ${cislo}</span></div>`;
    const spl = k.ulohy.filter(u => hotove.has(u.id)).length, cela = spl === k.ulohy.length;
    return `<button class="d-kap${i === vyb ? ' vybrana' : ''}${akt?.kap === k ? ' aktualna' : ''}${cela ? ' cela' : ''}" data-kap="${i}">` +
      `<span class="d-cislo">${cislo}</span><span class="d-meno">${k.meno}<small>${cela ? '✓ ' : ''}${spl}/${k.ulohy.length} úloh</small>` +
      `<span class="d-pas"><i style="width:${spl / k.ulohy.length * 100}%"></i></span></span></button>`;
  }).join('');

  const k = KAPITOLY[vyb];
  const zostava = k.ulohy.filter(u => !hotove.has(u.id)), splnene = k.ulohy.filter(u => hotove.has(u.id));
  let prava = `<h2>${k.meno}</h2><p class="d-popis">${k.popis}</p>`;
  if (zostava.length) {
    const u = zostava[0], [nadpis, tip] = casti(u), [x, n] = postup(u);
    const odm = (u.odmena || []).filter(r => PREDMETY[r[0]])
      .map(([id, c]) => `<span class="d-vec" title="${PREDMETY[id].meno}">${PREDMETY[id].ikona}<b>${c}×</b></span>`).join('');
    prava += `<div class="d-teraz"><div class="d-stitok">Teraz</div><h3>${nadpis}</h3>` + (tip ? `<p class="d-tip">${tip}</p>` : '') +
      `<div class="d-postup"><span class="d-pas"><i style="width:${Math.min(x, n) / n * 100}%"></i></span><b>${Math.min(x, n)}/${n}</b></div>` +
      (odm ? `<div class="d-odmena"><span>Odmena</span>${odm}</div>` : '') + '</div>';
    if (zostava[1]) prava += `<div class="d-dalej"><div class="d-stitok">Ďalej</div>${casti(zostava[1])[0]}</div>`;
    if (zostava.length > 2) prava += `<p class="d-skryte">… a ďalšie ${zostava.length - 2}</p>`;
  } else prava += '<div class="d-hotovo">✓ Kapitola dokončená</div>';
  if (splnene.length) prava += `<details class="d-splnene"${splneneOtvorene ? ' open' : ''}><summary>Splnené (${splnene.length})</summary><ul>` +
    splnene.map(u => `<li>${casti(u)[0]}</li>`).join('') + '</ul></details>';
  return [lava, prava];
}

function stranyListov() {
  const vyb = zobrazenyList();
  const lava = '<h2>Listy z fliaš</h2><div class="d-listy">' + SPRAVY.map((s, i) => precitane.has(i)
    ? `<button class="d-list${i === vyb ? ' vybrany' : ''}" data-list="${i}"><span class="d-pecat">✉</span>${s.nadpis}</button>`
    : '<div class="d-list prazdny" title="Ešte nenájdený">?</div>').join('') + '</div><p class="d-popis">Fľaše sa povaľujú na plážach.</p>';
  const prava = vyb === undefined
    ? '<div class="d-nic">Zatiaľ nemáš žiadny list.<br>Poobzeraj sa po pláži.</div>'
    : `<h2>${SPRAVY[vyb].nadpis}</h2><div class="d-text">${textSpravy(vyb)}</div>${SPRAVY[vyb].nakres || ''}`;
  return [lava, prava];
}

function vykresliOkno() {
  const l = $('dennik-lava'), p = $('dennik-prava');
  if (!l || !p) return;
  kluc = klucOkna();
  const nova = `${zalozka} ${zalozka === 'listy' ? zobrazenyList() : zobrazenaKap()}`;
  const roluj = [l.scrollTop, nova === strana ? p.scrollTop : 0];
  strana = nova;
  [l.innerHTML, p.innerHTML] = zalozka === 'listy' ? stranyListov() : stranyUloh();
  [l.scrollTop, p.scrollTop] = roluj;
  for (const b of $('dennik').querySelectorAll('[data-zalozka]')) b.classList.toggle('aktivna', b.dataset.zalozka === zalozka);
  $('dennik-pocet').textContent = `${najdeneListy().length}/${SPRAVY.length}`;
}

function klikVOkne(e) {
  const b = e.target.closest('button, summary');
  if (!b) return;
  if (b.tagName === 'SUMMARY') { splneneOtvorene = !b.parentElement.open; return; }   // klik pride pred prepnutim <details>
  b.blur();                                                  // aby medzernik v hre neklikal na tlacidlo
  if (b.id === 'dennik-zavri') { prepniOkno(false); ctx.zavrel(false); return; }
  const d = b.dataset;
  if (d.zalozka) zalozka = d.zalozka;
  if (d.kap) { vybranaKap = +d.kap; splneneOtvorene = false; }
  if (d.list) vybranyList = +d.list;
  vykresliOkno();
}

export const jeOknoOtvorene = () => otvorene;
export function prepniOkno(stav = !otvorene) {
  if (stav && !otvorene) { vybranaKap = vybranyList = null; splneneOtvorene = false; strana = ''; }
  otvorene = stav;
  const w = $('dennik');
  if (w) w.style.display = otvorene ? 'flex' : 'none';
  if (otvorene) vykresliOkno();
  return otvorene;
}

// skryte kapitoly: ked hrac priplava blizko, objavia sa v Denniku
function odhalKapitoly() {
  const p = ctx.poz();
  for (const k of KAPITOLY) {
    if (!k.odhal || udal['odhal:' + k.id] || Math.hypot(k.odhal.x - p.x, k.odhal.z - p.z) > k.odhal.r) continue;
    udal['odhal:' + k.id] = 1;
    ctx.zvuk();
    ctx.oznam(`${UI.dennik} Nová kapitola v denníku: ${k.meno} (J)`);
    vykresliHud();
  }
}

export function aktualizujUlohy(dt) {            // volat kazdy snimok; kontrola 2x za sekundu
  t += dt;
  if (t < 0.5) return;
  t = 0;
  odhalKapitoly();
  skontroluj();
  vykresliHud();
  if (otvorene && klucOkna() !== kluc) vykresliOkno();
}

export const ulozUlohy = () => ({ h: [...hotove], u: udal, s: skryty });
export function nacitajUlohy(d) {
  if (!d) return;
  hotove = new Set((d.h || []).filter(id => vsetky.some(u => u.id === id)));
  udal = d.u || {}; skryty = !!d.s;
}
export const stavUloh = () => ({ hotove: [...hotove], udalosti: udal, aktualna: aktualna()?.u.id || null,
  kapitoly: KAPITOLY.map((k, i) => ({ id: k.id, odomknuta: kapOdomknuta(i), hotova: kapHotova(k) })) });

// o = { poz: () => ({x,z}), lodUroven: () => cislo, oznam, zvuk, zavrel: cezEsc => {} }
export function initUlohy(o) {
  ctx = { ...ctx, ...o };
  $('uloha-hud').addEventListener('click', () => { skryty = true; vykresliHud(); });
  $('uloha-ukaz').addEventListener('click', () => { skryty = false; vykresliHud(); });
  $('dennik').addEventListener('click', klikVOkne);
  addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat && otvorene) { prepniOkno(false); ctx.zavrel(true); } });
  vykresliHud();
}
