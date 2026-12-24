// Krokovy rezim (?krok v adrese): hra stoji a cas bezi len pocas tahu, ktory hrac napise do riadku hore.
// Pre testovacieho hraca, ktory nevie drzat klavesu ani pohybovat zamknutou mysou. Je to len klavesnica a mys -
// ziadne informacie navyse: vypisuje iba to, co hra pocas tahu ukazala na obrazovke (hlasenia, napoveda).
// Nacita ho menu.js az po main.js (skor by rozbil kruhove importy). Zamknutie mysi je len napodobnene (funguje aj v skrytom okne).
import { klavesy, mys, koniecSnimku } from './vstup.js';
import { CITLIVOST } from './kamera.js';
import { nastavenia } from './nastavenia.js';
import { jePauza, pocitaj } from './pauza.js';
import { stav as stavPreziti } from './preziti.js';

const MAX = 60, KUS = 0.25;           // najdlhsi jeden tah (s) a ako casto sa kontroluje prerusenie
let zamok = null;
const zmena = () => document.dispatchEvent(new Event('pointerlockchange'));
Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => zamok });
Element.prototype.requestPointerLock = function () { zamok = this; zmena(); return Promise.resolve(); };
Document.prototype.exitPointerLock = function () { if (zamok) { zamok = null; zmena(); } };

const KODY = { MEDZERA: 'Space', SPACE: 'Space', SHIFT: 'ShiftLeft', CTRL: 'ControlLeft', TAB: 'Tab', ESC: 'Escape', ENTER: 'Enter', F1: 'F1', KLIK: 'Mys0', PRAVY: 'Mys2',
  SIPKAVLAVO: 'ArrowLeft', SIPKAVPRAVO: 'ArrowRight', SIPKAHORE: 'ArrowUp', SIPKADOLE: 'ArrowDown' };
const KLAV = { Space: ' ', ShiftLeft: 'Shift', ControlLeft: 'Control' };
const kod = t => KODY[t] || (/^[A-Z]$/.test(t) ? 'Key' + t : /^[0-9]$/.test(t) ? 'Digit' + t : null);
const bezDia = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const box = document.createElement('div');
box.id = 'krok-panel';
box.innerHTML = `<style>
body:has(#batoh[style*="flex"],#batoh[style*="block"]) #krok-panel{top:auto;bottom:4px}   /* nezakryva karty okna */
#krok-panel{position:fixed;top:6px;left:50%;transform:translateX(-50%);width:min(620px,60vw);z-index:9999;background:#0b2a36e6;color:#fff;border-radius:10px;padding:6px 10px;font:600 13px/1.35 system-ui,sans-serif}
#krok-panel input{width:100%;box-sizing:border-box;font:600 14px system-ui;padding:4px 8px;border-radius:6px;border:0;background:#fff;color:#111}
#krok-von{margin-top:4px;max-height:92px;overflow:auto;white-space:pre-wrap}
#dev{display:none!important}#majak-boss{top:128px!important}#ostrov{top:186px!important}</style>
<input id="krok-vstup" type="text" autocomplete="off" aria-label="Ťah" placeholder="Ťah, napr.: W 3; vpravo 45; E   (Enter = vykonaj, ? = pomoc)"><div id="krok-von" aria-live="polite">Hra stojí, kým nenapíšeš ťah. Napíš ? pre pomoc.</div>`;
document.body.appendChild(box);
const vstup = box.querySelector('input'), von = box.querySelector('#krok-von');
const POMOC = `W 3 = drž W 3 sekundy · E = stlač E · Shift+W 5 = drž obe · klik = ľavé tlačidlo, klik 1 = drž ho · pravy+klik 1 = obe
vpravo 45 / vlavo 45 / hore 10 / dole 10 = otoč pohľad o stupne · cakaj 5 = nerob nič 5 s
Ďalšie klávesy: medzera, tab, esc, enter, ctrl, f1, 1–8, sipkavlavo… · viac ťahov oddeľ bodkočiarkou.
Ťah sa preruší, keď ťa niečo zraní alebo sa otvorí okno. V oknách klikaj myšou priamo.`;

const ulovene = [];
const poz = new MutationObserver(z => zober(z));
const zober = z => z.forEach(m => m.addedNodes.forEach(n => { const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t && ulovene[ulovene.length - 1] !== t) ulovene.push(t); }));
poz.observe(document.getElementById('oznamy'), { childList: true });

function udalost(k, dole) {
  if (k.startsWith('Mys')) {
    hra.g.renderer.domElement.dispatchEvent(new MouseEvent(dole ? 'mousedown' : 'mouseup', { button: +k[3], buttons: dole ? 1 : 0, bubbles: true, cancelable: true }));
  } else {
    const key = KLAV[k] || k.replace(/^Key|^Digit/, '').toLowerCase();
    document.body.dispatchEvent(new KeyboardEvent(dole ? 'keydown' : 'keyup', { code: k, key: /^(Escape|Enter|Tab|Arrow|F1)/.test(k) ? k : key, shiftKey: klavesy.has('ShiftLeft'), ctrlKey: klavesy.has('ControlLeft'), bubbles: true, cancelable: true }));
  }
}
// odohra `s` sekund; vrati dovod prerusenia alebo null
let zdravie = 0;
function bez(s, otoc = null) {
  for (let t = 0; t < s - 1e-6; t += KUS) {
    if (jePauza()) { koniecSnimku(); return 'hra je v menu'; }
    const z = !!zamok, d = Math.min(KUS, s - t);
    if (otoc) { mys.dx += otoc[0] * d / s; mys.dy += otoc[1] * d / s; }
    hra.sim(d); pocitaj('hrane', d);
    if (stavPreziti.mrtvy) return 'omdlel si';
    if (stavPreziti.zdravie < zdravie - 5) return `zranilo ťa: ${stavPreziti.zranil || 'neznáme'}`;
    if (z && !zamok) return 'otvorilo sa okno';
  }
  return null;
}
function tah(txt) {
  const [co, n] = txt.split(/\s+/), c = Math.min(MAX, parseFloat((n || '').replace(',', '.')) || 0);
  if (parseFloat(n) > MAX && !/^(VPRAVO|VLAVO|HORE|DOLE)$/.test(co)) ulovene.push(`(jeden ťah trvá najviac ${MAX} s)`);
  if (/^CAKAJ$/.test(co)) return bez(c || 1);
  const o = { VPRAVO: [1, 0], VLAVO: [-1, 0], HORE: [0, -1], DOLE: [0, 1] }[co];
  if (o) { const st = Math.min(180, parseFloat(n) || 30) * Math.PI / 180 / (CITLIVOST * nastavenia.citlivost); return bez(0.25, o.map(v => v * st)); }
  if (co === 'ESC' && zamok) { document.exitPointerLock(); return null; }   // skutocny prehliadac pri Esc uvolni mys (= pauza)
  const kody = co.split('+').map(kod);
  if (kody.includes(null)) return `nerozumiem „${txt}“ (napíš ?)`;
  kody.forEach((k, i) => { udalost(k, true); if (k === 'Mys2' && i < kody.length - 1) bez(0.5); });   // najprv zamierit, potom nabijat
  const r = bez(c || 1 / 60);
  kody.reverse().forEach((k, i) => { udalost(k, false); if (k === 'Mys0' && i < kody.length - 1) bez(0.1); });   // vystrel skor, nez pusti mierenie
  return r || bez(0.2);
}
function vykonaj(txt) {
  if (!window.hra) return von.textContent = 'Hra sa ešte načítava.';
  if (txt.trim() === '?') return von.textContent = POMOC;
  const kresli = hra.g.vykresli, t0 = performance.now(); let r = null, posl = '';
  zdravie = stavPreziti.zdravie; ulovene.length = 0;
  hra.g.vykresli = () => {};
  try { for (const t of bezDia(txt).toUpperCase().split(';').map(s => s.trim()).filter(Boolean)) { posl = t; if ((r = tah(t))) break; } }
  finally { hra.g.vykresli = kresli; }
  if (!jePauza()) hra.g.vykresli();
  zober(poz.takeRecords());
  const nap = document.getElementById('napoveda');
  von.textContent = [r ? `⚠ ${posl}: ${r}` : 'Hotovo.', ulovene.length ? 'Hlásenia: ' + ulovene.join(' | ') : '', nap?.textContent && !jePauza() ? 'Nápoveda: ' + nap.textContent.replace(/\s+/g, ' ') : ''].filter(Boolean).join('\n');
  console.debug('krok', txt, Math.round(performance.now() - t0) + ' ms');
}
for (const typ of ['keydown', 'keyup', 'keypress']) vstup.addEventListener(typ, e => {
  e.stopPropagation();
  if (typ === 'keydown' && e.key === 'Enter') { const t = vstup.value; vstup.value = ''; vykonaj(t); }
});
addEventListener('keydown', e => { if (e.code === 'F2') { e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // bez dev panelu
window.krokovy = true;
