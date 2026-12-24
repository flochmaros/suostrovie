// Dennik uloh: sleduje postup, ukladanie, oznamenie, HUD panel (vpravo hore) a okno Dennika (J).
import { RECEPTY } from './obsah/recepty.js';
import { UI } from './ikony.js';
import { KAPITOLY } from './obsah/ulohy.js';
import { pocet, pridaj, vykresli as vykresliInventar } from './inventar.js';
import { PREDMETY } from './obsah/predmety.js';
import { diely } from './stavba.js';
import { pasmo, MENOVANE_OSTROVY } from './svet.js';
import { polohaMajaka, jeZapaleny, precitane, textSpravy, polohaFlase, majaky } from './majak.js';
import { PEVNOST } from './pevnost.js';
import { pocetOhnov, zoznamOhnov, hori } from './ohen.js';
import { zDielne } from './ostrovy/ohniva_hora.js';
import { SPRAVY } from './obsah/spravy.js';

const $ = id => document.getElementById(id);
let ctx = { poz: () => ({ x: 0, z: 0 }), lodUroven: () => 0, lodenice: () => [], smer: () => 0, oznam: () => {}, zvuk: () => {}, zavrel: () => {} };
let hotove = new Set();     // id splnenych uloh
let udal = {};              // pocitadla udalosti: 'vyrob:id', 'ohen', 'upec', 'zjedz'
let skryty = false;
let otvorene = false;
let t = 0, polovica = false;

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
    case 'pasmo': { const p = ctx.poz(), o = u.kde && ostrov(u.kde); return [o ? (Math.hypot(o.x - p.x, o.z - p.z) < o.R * 1.1 + 40 ? 1 : 0) : pasmo(p.x, p.z) >= u.ciel ? 1 : 0, 1]; }   // splni sa az pri ostrove, nie na hranici pasma
    case 'lod': return [ctx.lodUroven() >= u.ciel ? 1 : 0, 1];
    case 'lodenica': return [ctx.lodenice().length, n];
    case 'ohen': return [Math.max(udal.ohen || 0, pocetOhnov()), n];   // taborak sa da postavit cez B aj polozit z listy (F)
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
    if (pridaj(id, n) < n) text.push(`${n}× ${PREDMETY[id].ikona} ${PREDMETY[id].meno}`);
  }
  vykresliInventar();
  return text.join(', ');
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
      ctx.zvuk(); ctx.splnena?.(u.id);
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

// ---------- HUD (vpravo hore; styly src/ui/ulohy_hud.css) ----------
const NA_MIESTE = 40;                     // blizsie nez tolko metrov uz sipku netreba (flasa: 6)
const LOVEC_PO = 'k1_kanoe';              // vedlajsia kapitola Lovec sa v HUD ukaze az po tejto ulohe (na zaciatku by len plietla)
let predtym = null;                       // id hlavnej ulohy v paneli - podla neho sa vie, ze pribudla nova
let novaDo = 0, minula = '';              // do kedy blika "Nová úloha" (performance.now) a co bolo splnene
let hudHtml = '', ciel = null, uhol = null;

const najblizsie = (body, p) => body.reduce((n, b) => { const d = Math.hypot(b.x - p.x, b.z - p.z); return !n || d < n.d ? { x: b.x, z: b.z, d } : n; }, null);
const ostrov = id => MENOVANE_OSTROVY.find(o => o.id === id);
// bod vo svete, kam uloha posiela (null = da sa splnit hocikde)
function miestoUlohy(u) {
  for (const [id, n] of u.treba || []) if (pocet(id) < n) {          // sipka k najblizsej chybajucej surovine na zemi
    const m = ctx.naZemi(id);
    if (m) return { x: m.position.x, z: m.position.z, meno: PREDMETY[id].meno, blizko: 2 };
  }
  if (u.kde === 'ohen') { const p = ctx.poz(), dal = o => Math.hypot(o.x - p.x, o.z - p.z), o = [...zoznamOhnov()].sort((a, b) => dal(a) - dal(b))[0]; return o && { x: o.x, z: o.z, meno: hori(o) ? 'Táborák' : 'Vyhasnutý táborák', blizko: 3 }; }
  if (u.kde === 'lodenica') { const l = najblizsie(ctx.lodenice(), ctx.poz()), k = ctx.lod();
    if (l && u.typ === 'lod' && Math.hypot(k.x - ctx.poz().x, k.z - ctx.poz().z) > 5 && !ctx.lodenice().some(b => Math.hypot(b.x - k.x, b.z - k.z) < 30)) return { ...k, meno: 'Tvoja loď', blizko: 4 };   /* najprv dovez lod */ return l && { ...l, meno: 'Lodenica', blizko: 12 }; }
  if (u.kde === 'dielna') { const o = ostrov('ohniva_hora'), b = zDielne(0, 91); return o && { x: o.x + b[0], z: o.z + b[1], meno: 'Dielňa predkov' }; }
  if (u.kde && u.typ === 'mat') { const o = ostrov(u.kde), p = ctx.poz(), m = o && Math.hypot(o.x - p.x, o.z - p.z) < o.R * 1.2 && ctx.naZemi(u.ciel); if (m) return { x: m.position.x, z: m.position.z, meno: PREDMETY[u.ciel].meno, blizko: 2 }; }   // si na ostrove: sipka k najblizsiemu lozisku
  if (u.kde) { const o = ostrov(u.kde); return o && { x: o.x, z: o.z, meno: o.meno, blizko: o.R }; }
  switch (u.typ) {
    case 'sprava': { const f = polohaFlase(0) || polohaFlase(1); return f && { x: f.x, z: f.z, blizko: 6 }; }
    case 'blizko': return { x: u.ciel[0], z: u.ciel[1], meno: u.meno };
    case 'majak_blizko': case 'majak': { const m = polohaMajaka(u.ciel);
      if (m && u.typ === 'majak') {                                     // najprv najblizsia chybajuca surovina, potom majak
        const p = ctx.poz(); let naj = null;
        for (const [id, n] of m.def.potreby) if ((m.vlozene[id] || 0) + pocet(id) < n) {
          const s = ctx.naZemi(id), d = s ? Math.hypot(s.position.x - p.x, s.position.z - p.z) : 1e9;
          if (d < (naj?.d ?? 200)) naj = { d, x: s.position.x, z: s.position.z, meno: PREDMETY[id].meno, blizko: 2 };
        }
        if (naj) return naj;
      }
      return m && { x: m.x, z: m.z, meno: m.ostrov?.meno }; }
    case 'zabi': { const m = majaky.find(m => m.def.strazca === u.ciel); return m ? { x: m.x, z: m.z, meno: m.ostrov?.meno } : null; }
    case 'pevnost': return u.ciel === 'lod' ? PEVNOST.lod : PEVNOST.stred;
    default: return null;
  }
}

// maják, lodenica a prestavba kanoe: kolko z ktorej suroviny uz je (vlozene + v batohu)
function zasoby(u) {
  const m = u.typ === 'majak' && polohaMajaka(u.ciel);
  const r = u.typ === 'lod' ? RECEPTY.find(q => q.id === 'kanoe_ur' + u.ciel) : u.typ === 'lodenica' ? RECEPTY.find(q => q.id === 'lodenica') : null;
  const treba = m ? m.def.potreby : r?.suroviny;
  if (!treba) return '';
  return `<div class="u-tip u-zasoby">${treba.map(([id, n]) => {
    const x = Math.min(n, (m ? m.vlozene[id] || 0 : 0) + pocet(id));
    return `<span style="white-space:nowrap;opacity:${x >= n ? 0.65 : 1}">${x >= n ? '✔' : PREDMETY[id].ikona} ${PREDMETY[id].meno} <b>${x}/${n}</b></span>`;
  }).join(' · ')}</div>`;
}
function vykresliHud() {
  const h = $('uloha-hud');
  if (!h) return;
  h.style.display = skryty ? 'none' : 'block';
  $('uloha-ukaz').style.display = skryty ? 'block' : 'none';
  const vedla = aktualnaVolna(), v = vedla && (vedla.kap.odhal || hotove.has(LOVEC_PO)) ? vedla : null;
  const a = aktualna(), id = a?.u.id || '';
  if (predtym !== null && id !== predtym) {
    const stara = vsetky.find(u => u.id === predtym);
    novaDo = performance.now() + 2600; minula = stara && hotove.has(stara.id) ? stara.text : ''; uhol = null;
  }
  predtym = id;
  const jeNova = a && performance.now() < novaDo;
  let html;
  if (a) {
    const [x, n] = postup(a.u);
    ciel = miestoUlohy(a.u);
    html = `<div class="u-blok${jeNova ? ' u-nova' : ''}">${jeNova ? (minula ? `<div class="u-splnene">✓ ${minula}</div>` : '') + '<span class="u-stitok">Nová úloha</span>' : ''}`
      + `<div class="u-nadpis">${UI.dennik} ${a.kap.meno}</div><div class="u-text">${a.u.text}</div>`
      + (a.u === a.kap.ulohy[0] && a.kap !== KAPITOLY[0] ? `<div class="u-preco"><b>Nová kapitola:</b> ${a.kap.ciel}</div>` : '')
      + (a.u.preco ? `<div class="u-preco">${a.u.preco}</div>` : '')
      + (n > 1 ? `<div class="u-postup"><span class="u-pas"><i style="width:${Math.min(x, n) / n * 100}%"></i></span><b class="uloha-p">${Math.min(x, n)}/${n}</b></div>` : '')
      + (ciel ? '<div class="u-smer"><svg viewBox="0 0 24 24"><path d="M12 2l8 19-8-5-8 5z"/></svg><span></span></div>' : '')
      + zasoby(a.u)
      + (a.u.tip ? `<div class="u-tip">${a.u.tip}</div>` : '') + '</div>';
  } else { ciel = null; html = `<div class="u-blok"><div class="u-nadpis">${UI.dennik} Denník</div><div class="u-text">Prvá časť príbehu je dohraná. Súostrovie je tvoje: objavuj, stavaj a plav sa, kam chceš.</div></div>`; }
  if (v) {
    const [x, n] = postup(v.u);
    html += `<div class="u-blok u-volna"><div class="u-nadpis">Popri tom · ${v.kap.meno}</div><div class="u-text">${v.u.text}${n > 1 ? ` <span class="uloha-p">${Math.min(x, n)}/${n}</span>` : ''}</div></div>`;
  }
  html = `<button class="u-x" title="Skryť">×</button>${html}<div class="u-klavesy">J – denník</div>`;
  if (html !== hudHtml) h.innerHTML = hudHtml = html;
  document.documentElement.style.setProperty('--uloha-dole', (skryty ? 44 : h.offsetTop + h.offsetHeight) + 'px');   // ruzica vetra sa posunie pod panel
  obnovSmer();
}

// sipka a vzdialenost sa menia casto, preto sa kvoli nim neprekresluje cely panel
const STRANY = ['sever', 'severovýchod', 'východ', 'juhovýchod', 'juh', 'juhozápad', 'západ', 'severozápad'];
function obnovSmer() {
  const el = $('uloha-hud').querySelector('.u-smer');
  if (!el || !ciel) return;
  const p = ctx.poz(), yaw = ctx.smer(), dx = ciel.x - p.x, dz = ciel.z - p.z, d = Math.hypot(dx, dz), tu = ciel.blizko !== 2 && d < (ciel.blizko ?? NA_MIESTE);   // surovina (blizko 2): sipka ukazuje az po strom ci kamen, nad nim je aj znacka (main.js)
  const novy = Math.atan2(dx * Math.cos(yaw) - dz * Math.sin(yaw), -dx * Math.sin(yaw) - dz * Math.cos(yaw)) * 180 / Math.PI;
  uhol = uhol === null ? novy : uhol + ((novy - uhol) % 360 + 540) % 360 - 180;     // najkratsou cestou, aby sa sipka netocila dookola
  el.classList.toggle('u-tu', tu);
  el.firstElementChild.style.transform = `rotate(${uhol}deg)`;
  const strana = STRANY[Math.round((Math.atan2(dx, -dz) * 180 / Math.PI + 360) / 45) % 8];
  el.lastElementChild.textContent = tu ? 'Si na mieste' : `${ciel.meno ? ciel.meno + ' · ' : ''}${d < 1000 ? `${d < 10 ? Math.round(d) : Math.round(d / 5) * 5} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`} · ${strana}`;
}

// ---------- text cez obrazovku: par viet jedna po druhej, potom zmizne (alebo klavesou / klikom); uvod novej hry a zaver (zaver.js) ----------
export function ukazPribeh(vety, { dlzka = 16000, drz = 4000, dole = 'Klikni alebo stlač kláves' } = {}) {
  document.getElementById('uvod')?.remove();
  const w = document.createElement('div');
  w.id = 'uvod';
  w.innerHTML = `<div>${vety.map((v, i) => `<p style="animation-delay:${i * 2.6}s">${v}</p>`).join('')}<small>${dole}</small></div>`;
  document.body.appendChild(w);
  const prec = () => { w.style.opacity = 0; setTimeout(() => w.remove(), 1200); removeEventListener('keydown', prec); removeEventListener('mousedown', prec); };
  setTimeout(() => { addEventListener('keydown', prec); addEventListener('mousedown', prec); }, drz);   // drz: aby text hned nezavrela klavesa drzana pri plavbe
  setTimeout(prec, dlzka);
}
export const ukazUvod = () => ukazPribeh(['V noci prišla búrka a hodila tvoju loď na útesy.', 'Zobudil si sa na pustom ostrove. Z vraku zostalo len malé kanoe.', 'Na pláži sa niečo leskne. Fľaša s listom…'], { dlzka: 11000, drz: 600 });

// ---------- okno: otvorena kniha (styly src/ui/dennik.css) ----------
const RIMSKE = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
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
  let prava = `<h2>${k.meno}</h2>${k.ciel ? `<div class="d-ciel"><span class="d-stitok">Cieľ kapitoly</span>${k.ciel}</div>` : ''}<p class="d-popis">${k.popis}</p>`;
  if (zostava.length) {
    const u = zostava[0], [nadpis, tip] = casti(u), [x, n] = postup(u);
    const odm = (u.odmena || []).filter(r => PREDMETY[r[0]])
      .map(([id, c]) => `<span class="d-vec" title="${PREDMETY[id].meno}">${PREDMETY[id].ikona}<b>${c}×</b></span>`).join('');
    prava += `<div class="d-teraz"><div class="d-stitok">Teraz</div><h3>${nadpis}</h3>` + (u.preco ? `<p class="d-preco"><b>Prečo:</b> ${u.preco}</p>` : '') + (tip ? `<p class="d-tip">${tip}</p>` : '') +
      `<div class="d-postup"><span class="d-pas"><i style="width:${Math.min(x, n) / n * 100}%"></i></span><b>${Math.min(x, n)}/${n}</b></div>` +
      (odm ? `<div class="d-odmena"><span>Odmena</span>${odm}</div>` : '') + '</div>';
    if (zostava[1]) prava += `<div class="d-dalej"><div class="d-stitok">Ďalej</div>${casti(zostava[1])[0]}</div>`;
    if (k.cesta) prava += `<div class="d-dalej"><div class="d-stitok">Cesta kapitolou</div>${k.cesta.join(' → ')}</div>`;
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

export function aktualizujUlohy(dt) {            // volat kazdy snimok
  t += dt;
  if (t < 0.25) return;                         // HUD (sipka) 4x za sekundu, kontrola uloh 2x
  t = 0;
  if ((polovica = !polovica)) { odhalKapitoly(); skontroluj(); }
  vykresliHud();
  if (otvorene && klucOkna() !== kluc) vykresliOkno();
}

export const ulozUlohy = () => ({ h: [...hotove], u: udal, s: skryty });
export function nacitajUlohy(d) {
  if (!d) return;
  hotove = new Set((d.h || []).filter(id => vsetky.some(u => u.id === id)));
  for (const u of vsetky) if (u.ak && hotove.has(u.ak)) hotove.add(u.id);   // ulohy pridane neskor nezablokuju stare ulozenie
  udal = d.u || {}; skryty = !!d.s;
  predtym = null; novaDo = 0;                    // po nacitani nic neblika
}
export const jeSplnena = id => hotove.has(id);
export const stavUloh = () => ({ hotove: [...hotove], udalosti: udal, aktualna: aktualna()?.u.id || null,
  kapitoly: KAPITOLY.map((k, i) => ({ id: k.id, odomknuta: kapOdomknuta(i), hotova: kapHotova(k) })) });

// o = { poz: () => ({x,z}), smer: () => yaw kamery, lodUroven: () => najvyssie pasmo, ktore zvladne niektora lod, lodenice: () => [{x,z}], oznam, zvuk, zavrel: cezEsc => {} }
export const cielUlohy = () => ciel;              // kam ukazuje sipka hlavnej ulohy (mapa.js)
export function initUlohy(o) {
  ctx = { ...ctx, ...o };
  $('uloha-hud').addEventListener('click', e => { if (e.target.closest('.u-x')) { skryty = true; vykresliHud(); } });
  $('uloha-ukaz').addEventListener('click', () => { skryty = false; vykresliHud(); });
  $('dennik').addEventListener('click', klikVOkne);
  addEventListener('keydown', e => { if (e.code === 'Escape' && !e.repeat && otvorene) { prepniOkno(false); ctx.zavrel(true); } });
  vykresliHud();
}
