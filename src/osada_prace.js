// Infiltrácia D · Život v osade: 4 práce pre nováčika (sudy, nočná hliadka, kocky, jedlo väzňom) a krčma večer (spev, hluk prekryje
// kroky, kapitán ohlási obetu). Čísla a texty: obsah/osada_prace.js, zmluva: PLAN_INFILTRACIA.md.
// Napojenie (háčiky `// D:` v pirati.js): initPrace v initPirati, aktualizujPrace pred aktualizujNpc (aby E patrilo práci),
// praceUloha (kam ide pirát večer), tlmHluku / tlmZrak (hluk krčmy), ulozPrace / nacitajPrace.
// Robotu dáva Kvartirmajster Hák pri bráne citadely (E), v kockách je súper Starý Kosť v krčme – dvaja piráti navyše (id 70, 71).
// Hotová práca: udalosť `praca` {id, hotovo, kryt?} (C pridá Kryt a počíta INF.prace) + `lov` {typ:'infiltracia', id:'praca'}.
import * as THREE from 'three';
import { PEVNOST } from './pevnost.js';
import { INF, KRYT, jeNaborar, prijmi, SKOKY, konzolaPomoc, zona } from './infiltracia.js';
import { nociDoSplnu } from './pocasie.js';
import { dajKluc, najdiDvere } from './osada_dvere.js';
import { miesta } from './pirati_miesta.js';
import { klavesy, stlacene, spotrebuj } from './vstup.js';
import { zvuky, zvukovyKontext } from './zvuk.js';
import { KVARTIRMAJSTER, PRACE, SUDY, HLIADKA, KOCKY, JEDLO, KRCMA, PIESEN, RECI, OBETA_REC, SEPOT } from './obsah/osada_prace.js';

let S = null;   // z pirati.js: { scena, hrac, oznam, zamkni, povedz, ludia, spi, cas, namornici, pridajPirata }
export const PR = {
  aktivna: null,          // 'sudy' | 'hliadka' | 'kocky' | 'jedlo'
  sud: 0,                 // koľko sudov je donesených
  nosi: false,            // sud na rukách
  hlI: 0, hlT: 0,         // nasledujúce stanovište hliadky, čas od prvého
  jedlo: [],              // indexy klietok, ktoré dostali jedlo
  obeta: false,           // kapitán ohlásil obetu
  tunel: false,           // hráč objavil pivnicu a tajné dvere (E/F)
};
const st = {
  hodina: 12, cas: 0, kvartir: null, kost: null, sedadla: false, spevT: 2, verse: 0, recT: 8, recI: 0, recOdp: null,
  rec: null, znacka: null, sudy: [], nesenySud: null, hud: null, hudT: 0, titulok: null, titulokT: 0, hudba: null, kazdyT: 0,
};

// ---------- miesta ----------
const bud = id => PEVNOST.budovy.find(b => b.id === id);
// bod v lokálnych súradniciach budovy -> svet
function naB(id, lx, lz, dy = 0) {
  const w = bud(id), c = Math.round(Math.cos(w.rot)), s = Math.round(Math.sin(w.rot));
  return { x: w.x + lx * c + lz * s, y: w.y + dy, z: w.z - lx * s + lz * c };
}
const smerB = (id, a) => a + bud(id).rot;
const stredKrcmy = () => naB('krcma', ...KRCMA.stred);
const vzd = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const blizko = (b, r, dy = 1.8) => vzd(S.hrac.poz, b) < r && Math.abs(S.hrac.poz.y - b.y) < dy;
const noc = () => st.hodina >= HLIADKA.od || st.hodina < HLIADKA.do;
export const krcmaVecer = () => st.hodina >= KRCMA.od && st.hodina < KRCMA.do && !PEVNOST.poplach;

const stanovista = () => HLIADKA.body.map(n => PEVNOST.uzly.pevnost[PEVNOST.uzlyMena[n]]);

// ---------- háčiky pre pirati.js ----------
let krcmaCo = null;
// kam ide pirát počas krčmy večer (null = nerobíme nič)
export function praceUloha(p) {
  if (!S) return null;
  if (p.kap) {                                               // kapitán príde ohlásiť obetu (vyráža o hodinu skôr, ide z citadely)
    if (PR.obeta || !jeNaborar() || PEVNOST.poplach || st.hodina < KRCMA.od - 1 || st.hodina >= KRCMA.do) return null;
    return { co: 'stoj', ...naB('krcma', ...KRCMA.kapitan), hd: smerB('krcma', 0) };
  }
  if (!krcmaVecer() || !p.rozpis.dom || p.rozpis.den.co !== 'zivot') return null;
  return (krcmaCo ??= { co: 'zivot', typy: ['krcma', 'kocky'], b: 'krcma' });
}
// hluk krčmy prekryje hluk hráča v jej okolí (násobok dosahu)
export function tlmHluku(x, z, druh) {
  if (!S || druh === 'delo' || !krcmaVecer()) return 1;
  const c = stredKrcmy();
  return Math.hypot(x - c.x, z - c.z) < KRCMA.dosahTlmenia ? KRCMA.tlmKroky : 1;
}
// pirát sediaci v krčme má vypité, všíma si pomalšie
export const tlmZrak = p => (S && krcmaVecer() && (p === st.kost || p.zv?.m?.b === 'krcma') ? KRCMA.tlmZrak : 1);

// ---------- HUD, značka, sudy ----------
function ukazovatel() {
  if (!st.hud) { st.hud = document.createElement('div'); st.hud.id = 'praceUkaz'; st.hud.hidden = true; document.body.appendChild(st.hud); }
  return st.hud;
}
function titulok(text, t = 4.5) {
  if (!st.titulok) { st.titulok = document.createElement('div'); st.titulok.id = 'praceTitulok'; document.body.appendChild(st.titulok); }
  st.titulok.textContent = text; st.titulok.hidden = false; st.titulokT = t;
}
function znacka(bod, vyska = 1.9) {
  if (!st.znacka) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = '#ffd24a'; g.strokeStyle = '#3a2408'; g.lineWidth = 6; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(32, 58); g.lineTo(8, 20); g.lineTo(32, 6); g.lineTo(56, 20); g.closePath(); g.stroke(); g.fill();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    st.znacka = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
    st.znacka.renderOrder = 20;
    S.scena.add(st.znacka);
  }
  const z = st.znacka;
  z.visible = !!bod;
  if (!bod) return;
  const d = vzd(S.hrac.poz, bod), k = Math.min(1.1, 0.35 + d * 0.012);
  z.scale.set(k, k, 1);
  z.position.set(bod.x, bod.y + vyska + Math.sin(st.cas * 3) * 0.12, bod.z);
}

function sudModel() {
  const g = new THREE.Group();
  const profil = [[0, 0], [0.24, 0], [0.3, 0.16], [0.32, 0.34], [0.3, 0.52], [0.24, 0.68], [0, 0.68]].map(([r, y]) => new THREE.Vector2(r, y));
  const drevo = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.85, flatShading: true });
  const telo = new THREE.Mesh(new THREE.LatheGeometry(profil, 14), drevo); telo.castShadow = true; g.add(telo);
  const kov = new THREE.MeshStandardMaterial({ color: 0x35363a, roughness: 0.5, metalness: 0.5 });
  for (const [y, r] of [[0.1, 0.285], [0.58, 0.285]]) { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 6, 18), kov); o.rotation.x = Math.PI / 2; o.position.y = y; g.add(o); }
  return g;
}
// sudy na móle a doručené v sklade podľa stavu
function obnovSudy() {
  for (const m of st.sudy) S.scena.remove(m);
  st.sudy = [];
  const hotove = INF.prace.sudy > 0;
  if (PR.aktivna !== 'sudy' && !hotove) return;
  const postav = (bod, lezi) => { const m = sudModel(); m.position.set(bod.x, bod.y, bod.z); if (lezi) m.rotation.y = 0.7; S.scena.add(m); st.sudy.push(m); };
  if (PR.aktivna === 'sudy') SUDY.molo.slice(PR.sud + (PR.nosi ? 1 : 0)).forEach(([x, z]) => postav(naB('molo', x, z), true));
  const n = hotove ? 3 : PR.sud;
  SUDY.cielHore.slice(0, n).forEach(([x, z]) => postav(naB('sklad', x, z)));
  if (n > 2) postav(naB('sklad', ...SUDY.cielDole, SUDY.pivnica));
}
function nesie(ano) {
  PR.nosi = ano;
  S.hrac.nesieSud = ano;
  if (ano && !st.nesenySud) { st.nesenySud = sudModel(); S.scena.add(st.nesenySud); }
  if (st.nesenySud) st.nesenySud.visible = ano;
}

// ---------- začatie / koniec práce ----------
// väzenie je povolené počas práce s jedlom; po nej ostáva povolené, kým z neho neodídeš (inak by ti Kryt padal hneď po dokončení)
function povolene() {
  if (PR.aktivna === 'jedlo') INF.povolene.add('vazenie');
  else if (!S || zona(S.hrac.poz) !== 'vazenie') INF.povolene.delete('vazenie');
}
export function vezmi(id) {
  zrus(true);
  PR.aktivna = id; PR.sud = 0; PR.hlI = 0; PR.hlT = 0; PR.jedlo = [];
  povolene(); obnovSudy();
  S.oznam('📋 Nová práca: ' + PRACE[id].nazov);
}
export function zrus(ticho = false) {
  if (!S) return;
  if (PR.nosi) nesie(false);
  const bola = PR.aktivna;
  PR.aktivna = null; povolene(); obnovSudy();
  if (bola && !ticho) S.oznam('Práca zrušená.');
}
export function dokonci(id = PR.aktivna, kryt) {
  if (!id) return;
  if (PR.nosi) nesie(false);
  PR.aktivna = null; povolene();
  dispatchEvent(new CustomEvent('praca', { detail: { id, hotovo: true, ...(kryt != null ? { kryt } : {}) } }));
  dispatchEvent(new CustomEvent('lov', { detail: { typ: 'infiltracia', id: 'praca' } }));
  obnovSudy();
  zvuky.cink?.();
  S.oznam(`✅ ${PRACE[id].hotovo}`);
  if (st.kvartir && vzd(S.hrac.poz, st.kvartir.poz) < 20) S.povedz(st.kvartir, 'Dobrá práca.', 3);
}

// ---------- dialógy ----------
let okno = null, akt = null;           // akt = { typ, p, volby, ... }
export const jeDialogPrace = () => !!okno && !okno.hidden;
export function zavriDialogPrace() {
  if (!jeDialogPrace()) return false;
  okno.hidden = true; akt = null; S.zamkni?.(); return true;
}
function otvor(p, nadpis) {
  if (!okno) {
    okno = document.createElement('div'); okno.id = 'praceDialog'; okno.hidden = true;
    okno.addEventListener('click', e => { const el = e.target.closest('[data-i],[data-k]'); if (!el || !akt) return; if (el.dataset.k != null) return drz(+el.dataset.k); akt.volby[+el.dataset.i]?.[1](); });
    document.body.appendChild(okno);
  }
  document.exitPointerLock();
  akt = { p, nadpis, volby: [] };
  okno.hidden = false;
}
function ukaz(text, volby, navyse = '') {
  akt.volby = volby;
  okno.innerHTML = `<h4>${akt.nadpis}</h4><p>${text}</p>${navyse}` + volby.map(([t, f], i) => `<button data-i="${i}"${f ? '' : ' disabled'}>${t}</button>`).join('');
}

const volneKlietky = () => PEVNOST.klietky.map((k, i) => i).filter(i => S.namornici[i]?.stav === 'klietka');
function menuPrac() {
  const hotove = id => INF.prace[id] > 0;
  const volby = Object.entries(PRACE).map(([id, p]) => {
    if (hotove(id)) return [`✔ ${p.nazov}`, null];
    if (id === 'jedlo' && !volneKlietky().length) return [`${p.nazov} (väzenie je prázdne)`, null];
    return [PR.aktivna === id ? `▶ ${p.nazov} (robíš)` : p.nazov, () => zadanie(id)];
  });
  if (PR.aktivna) volby.push(['Tú prácu nechám tak.', () => { zrus(); menuPrac(); }]);
  volby.push(['Zbohom.', () => zavriDialogPrace()]);
  const vsetko = Object.keys(PRACE).every(hotove);
  ukaz(vsetko ? 'Odrobil si, čo sa dalo. Večer sa zastav v krčme – kapitán tam bude mať reč.' : PR.aktivna ? 'Ešte nemáš hotové. Na čo čakáš?' : 'Nováčik, robota sa vždy nájde. Vyber si, kým mám dobrú náladu.', volby);
}
function zadanie(id) {
  ukaz(PRACE[id].zadanie, [['Beriem.', () => { vezmi(id); zavriDialogPrace(); }], ['Späť.', () => menuPrac()]]);
}

// ---------- kocky ----------
const PLOSKY = '⚀⚁⚂⚃⚄⚅';
const hod = () => 1 + Math.floor(Math.random() * 6);
export function body(k) {
  const pocet = Math.max(...[1, 2, 3, 4, 5, 6].map(v => k.filter(x => x === v).length));
  return k.reduce((a, b) => a + b, 0) + (pocet === 3 ? KOCKY.trojica : pocet === 2 ? KOCKY.par : 0);
}
let hra = null;                        // { ja, on, moje, drzim, faza }
const riadok = (k, drzim) => `<div class="kocky">${k.map((v, i) => `<span class="kocka${drzim?.[i] ? ' drzim' : ''}"${drzim ? ` data-k="${i}"` : ''}>${PLOSKY[v - 1]}</span>`).join('')}</div>`;
function drz(i) { if (hra?.faza !== 'vyber') return; hra.drzim[i] = !hra.drzim[i]; zvuky.cvak?.(); kresliKolo(); }
function otvorKocky() {
  otvor(st.kost, KOCKY.superi + ' · lodné kocky');
  const hrat = () => { hra = { ja: 0, on: 0 }; kolo(); };
  ukaz(`Kosť zarachotí kockami: „Kto vyhrá ${KOCKY.vitazstva} kolá, dozvie sa, čo vie. Tri kocky, jeden prehod. Dvojica +${KOCKY.par}, trojica +${KOCKY.trojica}.“`, [['Hrajme.', hrat], ['Inokedy.', () => zavriDialogPrace()]]);
}
function kolo() {
  hra.moje = [hod(), hod(), hod()]; hra.drzim = [false, false, false]; hra.faza = 'vyber';
  zvuky.cvak?.(); kresliKolo();
}
function kresliKolo() {
  ukaz(`Kolo · ty <b>${hra.ja}</b> : <b>${hra.on}</b> Kosť. Klikni na kocky, ktoré si <b>necháš</b>, ostatné prehodíš.`,
    [['Prehodiť zvyšné', () => { hra.moje = hra.moje.map((v, i) => (hra.drzim[i] ? v : hod())); vyhodnot(); }], ['Nechať tak', () => vyhodnot()]],
    riadok(hra.moje, hra.drzim));
}
function vyhodnot() {
  hra.faza = 'vysledok';
  let on = [hod(), hod(), hod()];
  const par = on.find((v, i) => on.indexOf(v) !== i);                                                     // Kosť si nechá dvojicu (ak ju má) a štvorky+
  on = on.map(v => (v === par || v >= 4 ? v : hod()));
  const moj = body(hra.moje), jeho = body(on);
  if (moj > jeho) hra.ja++; else if (jeho > moj) hra.on++;
  zvuky.cvak?.();
  const koniec = hra.ja >= KOCKY.vitazstva || hra.on >= KOCKY.vitazstva;
  const vysledok = `<div class="kosti"><span>Ty</span>${riadok(hra.moje)}<b>${moj}</b></div><div class="kosti"><span>Kosť</span>${riadok(on)}<b>${jeho}</b></div>`;
  const text = moj > jeho ? 'Tvoje kolo!' : jeho > moj ? 'Kosťovo kolo.' : 'Remíza – hrá sa znova.';
  if (!koniec) return ukaz(`${text} Stav <b>${hra.ja}</b> : <b>${hra.on}</b>.`, [['Ďalšie kolo', () => kolo()]], vysledok);
  const vyhral = hra.ja > hra.on;
  let koncovka = vyhral ? 'Vyhral si. Kosť si zašomre do brady.' : 'Kosť zhrabne kocky: „Skús to znova, mladý.“';
  if (vyhral && PR.aktivna === 'kocky') {
    INF.heslo = true;
    dajKluc('prachar');
    koncovka = `„Nočné heslo je <b>‚${KOCKY.heslo}‘</b>. A tento kľúč od prachárne si nevidel.“ <br>🔑 Dostal si heslo a kľúč od prachárne.`;
    dokonci('kocky', KRYT.kocky);
  }
  ukaz(koncovka, [...(vyhral ? [] : [['Ešte raz', () => { hra = { ja: 0, on: 0 }; kolo(); }]]), ['Hotovo', () => zavriDialogPrace()]], vysledok);
}

// ---------- krčma večer ----------
const vKrcme = c => S.ludia().filter(p => p.c && !p.mrtvy && p.stav === 'pokoj' && !S.spi(p) && !p.kap && Math.hypot(p.x - c.x, p.z - c.z) < 9);
function pridajSedadla() {
  const zoznam = miesta();
  st.sedadla = true;
  for (const [x, z, a] of KRCMA.sedadla) zoznam.push({ typ: 'krcma', ...naB('krcma', x, z), smer: smerB('krcma', a), b: 'krcma', obsad: null });
}
function krcma(dt) {
  if (!st.sedadla) pridajSedadla();
  if (!krcmaVecer()) { if (st.hudba) hudba(99); st.rec = null; return; }
  const c = stredKrcmy(), d = vzd(S.hrac.poz, c);
  hudba(d);
  if (st.recOdp && (st.recOdp.t -= dt) <= 0) { if (st.recOdp.p.c) S.povedz(st.recOdp.p, st.recOdp.text, 3.5); st.recOdp = null; }
  if (d > KRCMA.pocuvat) { st.rec = null; return; }
  const ludia = vKrcme(c);
  if (obetaRec(dt, c, d, ludia)) return;                     // kým kapitán hovorí, nikto nespieva
  if (!ludia.length) return;
  if ((st.spevT -= dt) <= 0) {
    st.spevT = 3.4;
    const p = ludia[st.verse % ludia.length];
    S.povedz(p, PIESEN[st.verse++ % PIESEN.length], 3.2);
  }
  if ((st.recT -= dt) <= 0) {
    st.recT = 13 + Math.random() * 5;
    const [a, b] = RECI[st.recI++ % RECI.length];
    const p = ludia[Math.floor(Math.random() * ludia.length)];
    S.povedz(p, a, 3.8); titulok('Pri stole počuješ: „' + a + '“ – „' + b + '“', 6);
    const q = ludia.find(k => k !== p) ?? p;
    st.recOdp = { p: q, text: b, t: 3 };
    st.spevT = 6;
  }
}
const nociSlovom = n => (n <= 0 ? 'Dnes v noci' : n === 1 ? 'O jednu noc' : n < 5 ? `O ${n} noci` : `O ${n} nocí`);
// kapitánova reč o obete; true = práve sa hovorí
function obetaRec(dt, c, d, ludia) {
  if (PR.obeta || !jeNaborar()) return false;
  if (!st.rec) {
    if (d > 11 || Math.abs(S.hrac.poz.y - c.y) > 3) return false;
    const kap = S.ludia().find(p => p.kap);
    const tu = kap?.c && !kap.mrtvy && kap.stav === 'pokoj' && Math.hypot(kap.x - c.x, kap.z - c.z) < 7;
    if (!tu && st.hodina < KRCMA.kapitanCakat) return false;
    const p = tu ? kap : ludia[0];
    if (!p) return false;
    st.rec = { p, i: 0, t: 1.5 };
  }
  const r = st.rec;
  if (r.p.mrtvy || r.p.stav !== 'pokoj' || !r.p.c) { st.rec = null; return false; }
  if ((r.t -= dt) > 0) return true;
  const noci = nociSlovom(nociDoSplnu(st.cas));
  if (r.i < OBETA_REC.length) {
    const text = OBETA_REC[r.i++].replace('{noci}', noci);
    const kto = r.p.kap ? 'Kapitán' : 'Krčmár (šeptom)';
    S.povedz(r.p, text, 4.2, r.p.kap);
    titulok(`${kto}: „${text}“`, 4.4);
    r.t = 4.4;
    return true;
  }
  st.rec = null;
  ohlasObetu(noci);
  return false;
}
function ohlasObetu(noci = nociSlovom(nociDoSplnu(st.cas))) {
  PR.obeta = true;
  dispatchEvent(new CustomEvent('lov', { detail: { typ: 'infiltracia', id: 'obeta' } }));
  S.oznam(`🌕 Obeta krakenovi: ${noci.toLowerCase()}, pri splne. Musíš zajatcov dostať von skôr.`);
  zvuky.cink?.();
}

// jednoduchý spev / harmonika z krčmy (Web Audio), hlasitosť podľa vzdialenosti
const MELODIA = [0, 3, 7, 7, 5, 3, 2, 0, 3, 7, 10, 7, 5, 3, 5, 0];
function hudba(d) {
  const z = zvukovyKontext();
  if (!z) return;
  if (!st.hudba) {
    const g = z.ctx.createGain(), f = z.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0; f.connect(g); g.connect(z.hudba);
    st.hudba = { g, f, t: 0, n: 0 };
  }
  const h = st.hudba, v = Math.max(0, 1 - d / 34) * 0.09;
  h.g.gain.setTargetAtTime(v, z.ctx.currentTime, 0.4);
  if (!v) return;
  if (h.t < z.ctx.currentTime) h.t = z.ctx.currentTime + 0.05;
  while (h.t < z.ctx.currentTime + 0.25) {
    const ton = 196 * 2 ** (MELODIA[h.n % MELODIA.length] / 12), dlzka = h.n % 4 === 3 ? 0.62 : 0.34;
    for (const [mul, hl, typ] of [[1, 0.6, 'sawtooth'], [1.006, 0.4, 'sawtooth'], [0.5, 0.5, 'triangle']]) {
      const o = z.ctx.createOscillator(), e = z.ctx.createGain();
      o.type = typ; o.frequency.value = ton * mul;
      e.gain.setValueAtTime(0, h.t); e.gain.linearRampToValueAtTime(hl, h.t + 0.04); e.gain.exponentialRampToValueAtTime(0.001, h.t + dlzka);
      o.connect(e); e.connect(h.f); o.start(h.t); o.stop(h.t + dlzka + 0.02);
    }
    h.t += dlzka; h.n++;
  }
}

// ---------- jednotlivé práce ----------
function praceSudy(o) {
  if (PR.nosi) {
    const h = S.hrac, s = h.smer;
    st.nesenySud.position.set(h.poz.x - Math.sin(s) * 0.45, h.poz.y + 0.75 + Math.abs(Math.sin(st.cas * 7)) * 0.03, h.poz.z - Math.cos(s) * 0.45);
    st.nesenySud.rotation.y = s;
    if (!o.pesi) { nesie(false); obnovSudy(); S.oznam('Sud ti vypadol – vrátil sa na mólo.'); return null; }
    if (PR.sud >= 2) {                                                  // posledný: dole do pivnice
      const dole = naB('sklad', ...SUDY.cielDole, SUDY.pivnica);
      if (blizko(dole, SUDY.dosah, 1.5)) {
        if (stlacene('KeyE')) {
          spotrebuj('KeyE'); nesie(false); PR.sud = 3; PR.tunel = true;
          titulok('Za sudmi začína tajný tunel k pašeráckej zátoke! Von z pivnice: E uprostred miestnosti.', 9);
          dokonci('sudy'); return null;
        }
        return '<kbd>E</kbd> položiť sud v pivnici';
      }
      const poklop = naB('sklad', -5, -2.6), dv = najdiDvere('sklad_poklop');
      znacka(S.hrac.poz.y < poklop.y - 1.5 ? dole : poklop, 1.6);
      if (dv && !dv.otvorene && blizko(poklop, 2.2)) {                  // inak by nápovedu prekryli debny v sklade
        if (stlacene('KeyE')) { spotrebuj('KeyE'); dv.otvor(); zvuky.pad?.(); return null; }
        return '<kbd>E</kbd> otvoriť poklop do pivnice';
      }
    } else {
      const [x, z] = SUDY.cielHore[PR.sud], ciel = naB('sklad', x, z);
      znacka(ciel, 1.6);
      if (blizko(ciel, SUDY.dosah)) {
        if (stlacene('KeyE')) { spotrebuj('KeyE'); nesie(false); PR.sud++; obnovSudy(); zvuky.pad?.(); S.oznam(PR.sud === 2 ? 'Ešte jeden – ten patrí dole do pivnice (poklop vzadu vľavo).' : 'Jeden sud v sklade. Vráť sa po ďalší.'); return null; }
        return '<kbd>E</kbd> položiť sud';
      }
    }
    return null;
  }
  const rest = SUDY.molo.slice(PR.sud);
  const [x, z] = rest[0], bod = naB('molo', x, z);
  znacka(bod, 1.7);
  if (o.pesi && blizko(bod, SUDY.dosah)) {
    if (stlacene('KeyE')) { spotrebuj('KeyE'); nesie(true); obnovSudy(); zvuky.zober?.(); return null; }
    return '<kbd>E</kbd> zdvihnúť sud';
  }
  return null;
}

function praceHliadka(dt) {
  const bodyH = stanovista();
  if (!noc()) { znacka(null); return null; }
  if (PR.hlI > 0 && (PR.hlT += dt) > HLIADKA.cas) { PR.hlI = 0; PR.hlT = 0; S.oznam('Meškal si, stráž sa vymenila. Skús obchôdzku znova od začiatku.'); }
  const p = bodyH[PR.hlI];
  znacka(p, 1.6);
  if (vzd(S.hrac.poz, p) < HLIADKA.polomer && Math.abs(S.hrac.poz.y - p.y) < 1.8) {
    PR.hlI++; zvuky.cvak?.();
    if (PR.hlI >= bodyH.length) { titulok('Z hradby vidíš v zátoke jediný koráb, ktorý im po krakenovi ostal.', 7); dokonci('hliadka'); }
    else if (PR.hlI === 1) S.oznam(`Hliadka začala – máš ${HLIADKA.cas} s na zvyšných ${bodyH.length - 1} stanovíšť.`);
  }
  return null;
}

function praceJedlo(o) {
  const volne = volneKlietky().filter(i => !PR.jedlo.includes(i));
  if (!volne.length) { if (PR.jedlo.length) dokonci('jedlo'); else zrus(); return null; }
  const dvere = naB('vazenie', -3.5, 3.7);
  const zavrete = najdiDvere('vazenie_dvere_1');
  if (zavrete && !zavrete.otvorene && blizko(dvere, 4, 2.5)) {
    zavrete.otvor();
    const g = S.ludia().find(p => p.c && !p.mrtvy && p.rozpis.kluce?.includes('cely') && vzd(p.poz, dvere) < 25);
    if (g) S.povedz(g, 'Jedlo pre tých dole? Choď, ale rýchlo.', 3);
    S.oznam('Žalárnik ti otvoril väzenie.');
  }
  let naj = null, nd = JEDLO.dosah;
  for (const i of volne) { const k = PEVNOST.klietky[i].dvere, d = vzd(S.hrac.poz, k); if (d < nd && Math.abs(S.hrac.poz.y - k.y) < 1.6) { nd = d; naj = i; } }
  const k = PEVNOST.klietky[volne[0]];
  znacka(S.hrac.poz.y > k.y - 1.5 && vzd(S.hrac.poz, k) < 6 ? k.dvere : { x: dvere.x, y: dvere.y, z: dvere.z }, 1.8);
  if (naj == null || !o.pesi) return null;
  const n = S.namornici[naj];
  if (stlacene('KeyE')) {
    spotrebuj('KeyE'); klavesy.delete('KeyE');
    PR.jedlo.push(naj);
    const text = SEPOT[(PR.jedlo.length - 1) % SEPOT.length];
    S.povedz(n, text, 6);
    titulok(`${n.meno} pošepky: „${text}“`, 7);
    zvuky.zober?.();
    if (PR.jedlo.length && !volneKlietky().some(i => !PR.jedlo.includes(i))) dokonci('jedlo');
    return null;
  }
  return `<kbd>E</kbd> podať jedlo (${n.meno})`;
}

function textUkazovatela() {
  if (!PR.aktivna) return null;
  const n = PRACE[PR.aktivna].nazov;
  if (PR.aktivna === 'sudy') return `${n} · ${PR.sud}/3 · ${PR.nosi ? (PR.sud >= 2 ? 'do pivnice pod skladom' : 'do skladu') : 'zdvihni sud na móle'}`;
  if (PR.aktivna === 'hliadka') {
    return !noc() ? `${n} · počkaj do ${HLIADKA.od}:00` : PR.hlI ? `${n} · ${PR.hlI}/${HLIADKA.body.length} · ${Math.ceil(HLIADKA.cas - PR.hlT)} s` : `${n} · vyjdi na hradbu k značke`;
  }
  if (PR.aktivna === 'kocky') return `${n} · zahraj si so Starým Kosťom v krčme`;
  const celkom = new Set([...volneKlietky(), ...PR.jedlo]).size;
  return `${n} · ${PR.jedlo.length}/${celkom} väzňov`;
}

// ---------- jeden snímok (z aktualizujPirati, pred npc) ----------
// o = { pesi, zivy, cas, hodina }; vráti nápovedu alebo null
export function aktualizujPrace(dt, o) {
  if (!S) return null;
  st.cas = o.cas; st.hodina = o.hodina;
  const h = S.hrac;
  if (st.titulok && !st.titulok.hidden && (st.titulokT -= dt) <= 0) st.titulok.hidden = true;
  const vOsade = vzd(h.poz, PEVNOST.stred) < 330;
  const ukaz_ = ukazovatel();
  if (!jeNaborar()) {                                              // odhalený / cudzinec: rozrobená práca prepadá
    if (PR.aktivna || PR.nosi) zrus(true);
    if (INF.rezim === 'cudzinec' && PR.obeta) Object.assign(PR, { obeta: false, tunel: false });
    znacka(null); ukaz_.hidden = true;
    if (jeDialogPrace()) zavriDialogPrace();
    if (vOsade) krcma(dt);
    return null;
  }
  if (!vOsade) { znacka(null); ukaz_.hidden = true; return null; }
  krcma(dt);
  if (PR.aktivna !== 'jedlo' && INF.povolene.has('vazenie')) povolene();
  if (jeDialogPrace()) {
    if (stlacene('Escape') || !o.zivy || (akt.p?.poz && vzd(akt.p.poz, h.poz) > 6)) { spotrebuj('Escape'); zavriDialogPrace(); }
  }
  znacka(null);
  let napoveda = null;
  if (o.zivy && !jeDialogPrace()) {
    if (PR.aktivna === 'sudy') napoveda = praceSudy(o);
    else if (PR.aktivna === 'hliadka') napoveda = praceHliadka(dt);
    else if (PR.aktivna === 'jedlo') napoveda = praceJedlo(o);
    const kv = st.kvartir, ko = st.kost;
    if (PR.aktivna === 'kocky' && ko) znacka(ko.poz, 2.2);
    if (!PR.aktivna && kv && !Object.keys(PRACE).every(id => INF.prace[id] > 0)) znacka(kv.poz, 2.3);
    if (!napoveda && o.pesi && !PEVNOST.poplach) {
      if (ko && ko.stav === 'pokoj' && blizko(ko.poz, KOCKY.dosah)) {
        napoveda = '<kbd>E</kbd> zahrať si kocky so Starým Kosťom';
        if (stlacene('KeyE')) { spotrebuj('KeyE'); otvorKocky(); return null; }
      } else if (kv && kv.stav === 'pokoj' && blizko(kv.poz, KVARTIRMAJSTER.dosah)) {
        napoveda = '<kbd>E</kbd> opýtať sa na robotu';
        if (stlacene('KeyE')) { spotrebuj('KeyE'); otvor(kv, KVARTIRMAJSTER.meno); menuPrac(); kv.hd = Math.atan2(h.poz.x - kv.x, h.poz.z - kv.z); return null; }
      }
    }
  }
  const t = textUkazovatela();
  ukaz_.hidden = !t;
  if (t && (st.hudT -= dt) <= 0) { st.hudT = 0.2; ukaz_.textContent = '📋 ' + t; }
  return napoveda;
}

// ---------- init (z initPirati) ----------
export function initPrace(sluzby) {
  S = sluzby;
  const b = PEVNOST.brana;
  const kv = { x: b.x + KVARTIRMAJSTER.brana[0], y: PEVNOST.nadvorieY, z: b.z + KVARTIRMAJSTER.brana[1] };
  st.kvartir = S.pridajPirata(KVARTIRMAJSTER.id, { zona: 'pevnost', den: { co: 'stoj', ...kv, hd: -Math.PI / 2 }, zbran: 'dyka' }, KVARTIRMAJSTER.meno);
  const s = naB('krcma', 3.8, -0.55);
  st.kost = S.pridajPirata(KVARTIRMAJSTER.id + 1, { zona: 'pevnost', den: { co: 'sedi', ...s, hd: smerB('krcma', 0) }, zbran: 'dyka' }, KOCKY.superi);
  addEventListener('infRezim', e => { if (e.detail.rezim !== 'naborar') zrus(true); });
}

// ---------- uloženie ----------
export const ulozPrace = () => ({ a: PR.aktivna, sud: PR.sud, hl: PR.hlI, hlt: Math.round(PR.hlT), jedlo: PR.jedlo, obeta: PR.obeta, tunel: PR.tunel });
export function nacitajPrace(u) {
  if (!u || !S) return;
  nesie(false);                                             // sud v rukách sa neukladá, ostane na móle
  Object.assign(PR, { aktivna: u.a ?? null, sud: u.sud || 0, nosi: false, hlI: u.hl || 0, hlT: u.hlt || 0, jedlo: u.jedlo || [], obeta: !!u.obeta, tunel: !!u.tunel });
  povolene(); obnovSudy();
}

// ---------- konzola hra.prace() a skoky hra.infiltracia().skok('praca1'..'praca4' | 'krcma') ----------
export function konzolaPrace() {
  return {
    ...ulozPrace(), nosi: PR.nosi, hotove: INF.prace, hodina: +st.hodina.toFixed(2), krcmaVecer: krcmaVecer(),
    kvartir: st.kvartir && { ...st.kvartir.poz, stav: st.kvartir.stav }, kost: st.kost && { ...st.kost.poz, stav: st.kost.stav },
    vKrcme: S ? vKrcme(stredKrcmy()).length : 0, sedia: S ? S.ludia().filter(p => p.zv?.m?.b === 'krcma').length : 0,
    vezmi: id => { vezmi(id); return PR.aktivna; }, dokonci: id => { dokonci(id ?? PR.aktivna); return INF.prace; }, ohlas: () => { ohlasObetu(); return PR.obeta; },
    body, naB,
  };
}
function zacniSkok() {                       // prevlek, prijatie za nováčika
  const P = konzolaPomoc.p;
  P.daj();
  if (!jeNaborar()) { INF.rezim = 'cudzinec'; prijmi('list'); }
  return P;
}
function skokPraca(id, hodina, bod, popis) {
  return () => {
    const P = zacniSkok();
    delete INF.prace[id];
    P.hodina(hodina); vezmi(id);
    const p = bod();
    P.postav(p.x, p.y + 0.3, p.z);
    return popis;
  };
}
Object.assign(SKOKY, {
  praca1: skokPraca('sudy', 10, () => naB('molo', SUDY.molo[0][0] - 1.5, SUDY.molo[0][1]), 'sudy: pri prvom sude na móle (E)'),
  praca2: skokPraca('hliadka', 22, () => stanovista()[0], 'hliadka: na hradbe pri 1. stanovišti'),
  praca3: skokPraca('kocky', 20, () => naB('krcma', 3.8, 1.55), 'kocky: pri stole Starého Kosťa (E)'),
  praca4: skokPraca('jedlo', 11, () => naB('vazenie', -3.5, 6), 'jedlo: pred väzením'),
  krcma: () => { const P = zacniSkok(); PR.obeta = false; st.rec = null; P.hodina(19.2); const p = naB('krcma', -1.5, 1.5); P.postav(p.x, p.y + 0.3, p.z); return 'krčma večer (počkaj na kapitána; hra.prace().ohlas() = hneď)'; },
});
