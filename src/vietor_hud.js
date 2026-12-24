// HUD vetra: ruzica (smer a sila vetra voci lodi), rameno plachty + idealne nastavenie, stav plachty a burkovy front.
// Zobrazuje sa len na lodi. Styl: src/ui/vietor.css (tema "tyrkysove more").
// aktualizujVietorHud(dt, { lod, vLodi }) - volat raz za snimok z main.js (hud()).
import { vietor, stavBurky } from './pocasie.js';
import { PL } from './kanoe.js';
import { prudNa } from './prudy.js';
import { cielUlohy } from './ulohy.js';

let koren = null, e = null;
const NS = 'http://www.w3.org/2000/svg';
const R = 44;
const klin = (a, r) => `M0 0 L${(-Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)} A${r} ${r} 0 0 1 ${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)} Z`;

function postav() {
  koren = document.createElement('div');
  koren.id = 'vietorHud'; koren.className = 'panel';
  koren.innerHTML = `<svg viewBox="-50 -50 100 100" width="104" height="104">
      <circle r="${R}" class="kruh"/>
      <path class="mrtva" d="${klin(0.7, R)}"/>
      <g class="znacky"><path d="M0 -44V-39M44 0H39M0 44V39M-44 0H-39"/></g>
      <g class="lod"><path d="M0 -17 C6 -8 6 8 3 15 L-3 15 C-6 8 -6 -8 0 -17Z"/></g>
      <line class="rameno" x1="0" y1="-4" x2="0" y2="26"/>
      <path class="ideal" d="M0 -4 L-3 0 L0 4 L3 0Z"/>
      <g class="sipka"><path class="telo" d="M0 -40 L0 -14"/><path class="hrot" d="M0 -12 L-5 -21 L5 -21Z"/></g>
    </svg>
    <div class="riadok"><b class="sila"></b><small class="naraz"></small></div>
    <div class="plachta"></div>
    <div class="prud"></div>
    <div class="front"></div>
    <div class="klavesy"><span><kbd>←</kbd> <kbd>→</kbd> plachta</span> <span><kbd>↓</kbd> povoľ</span></div>`;
  document.body.appendChild(koren);
  const q = s => koren.querySelector(s);
  e = { rameno: q('.rameno'), ideal: q('.ideal'), sipka: q('.sipka'), sila: q('.sila'), naraz: q('.naraz'), plachta: q('.plachta'), front: q('.front'), prud: q('.prud'), klavesy: q('.klavesy') };
}

// 1 uzol, 2 uzly, 5 uzlov
export const uzly = v => { const n = Math.round(v); return `${n} ${n === 1 ? 'uzol' : n > 1 && n < 5 ? 'uzly' : 'uzlov'}`; };

export function aktualizujVietorHud(dt, { lod = null, vLodi = false } = {}) {
  if (!koren) postav();
  koren.style.display = vLodi && lod ? '' : 'none';
  if (!vLodi || !lod) return;
  const rel = Math.atan2(Math.sin(vietor.smer - lod.smer), Math.cos(vietor.smer - lod.smer));   // + = vietor fuka dolava
  const al = Math.PI - Math.abs(rel), strana = rel >= 0 ? 1 : -1;
  const ma = !!(lod.plachta || lod.animujPlachty), hore = ma && lod.plachtaV > 0.5;
  // sipka vetra: stoji tam, odkial vietor fuka, smeruje do stredu
  e.sipka.setAttribute('transform', `rotate(${(-(rel + Math.PI) * 180 / Math.PI).toFixed(1)})`);
  e.sipka.style.opacity = 0.55 + 0.45 * Math.min(1, vietor.sila);
  e.sipka.classList.toggle('naraz', vietor.naraz > 0.2);
  e.sipka.style.transform = '';
  e.sipka.firstElementChild.setAttribute('stroke-width', (2 + vietor.sila * 2.2).toFixed(1));
  // rameno plachty a idealna poloha
  koren.classList.toggle('bezPlachty', !ma);
  const m = Math.min(lod.plachtaM, Math.max(al, 0.05));
  const xy = (uhol, d) => [-strana * Math.sin(uhol) * d, -4 + Math.cos(uhol) * d];
  const [x2, y2] = xy(m, 28), [xi, yi] = xy(lod.plachtaIdeal, 36);
  e.rameno.setAttribute('x2', x2.toFixed(1)); e.rameno.setAttribute('y2', y2.toFixed(1));
  e.ideal.setAttribute('transform', `translate(${xi.toFixed(1)} ${yi.toFixed(1)})`);
  e.rameno.style.opacity = hore ? 1 : 0.25;
  // texty
  e.sila.textContent = `Vietor ${uzly(vietor.sila * 18)}`;
  e.naraz.textContent = vietor.naraz > 0.2 ? 'náraz!' : '';
  let t = '', c = '';
  if (lod.kotva) t = '⚓ Na kotve – plachta zvinutá';
  else if (!ma) t = 'Vesluješ – vietor skoro necítiš';
  else if (!hore) t = 'Drž <kbd>Shift</kbd> = plachta hore';
  else if (al < PL.mrtvaMax - 0.1) { const ide = Math.abs(lod.rychlost?.() ?? 0) > 4; t = ide ? 'Vietor je proti – ťahajú ťa veslá' : 'Proti vetru – križuj!'; c = ide ? 'stred' : 'zle'; }
  else if (lod.vyvetrava > 0.5) { t = 'Plachta vyvetráva – pritiahni'; c = 'stred'; }
  else { const u = Math.round(lod.ucinnost * 100); t = `Plachta ${u} %`; c = u >= 70 ? 'dobre' : u >= 35 ? 'stred' : 'zle'; }
  if (hore && lod.naklonCiel > PL.naklonVoda * 0.8) { t = 'Povoľ plachtu! (→ / ↓)'; c = 'zle'; }
  if (e.plachta.dataset.t !== t) { e.plachta.innerHTML = t; e.plachta.dataset.t = t; }
  e.plachta.className = 'plachta ' + c;
  const pr = lod.kotva ? null : prudNa(lod.poz.x, lod.poz.y), sp = pr ? Math.hypot(pr.vx, pr.vz) : 0;   // prud vo vode zblizka lahko prehliadnes
  let tp = '', zle = false;
  if (pr?.sila > 0.12 && sp > 0.4) {
    const SM = ['sever', 'severovýchod', 'východ', 'juhovýchod', 'juh', 'juhozápad', 'západ', 'severozápad'], cu = cielUlohy();
    tp = `🌊 Prúd ťa nesie na ${SM[(Math.round(Math.atan2(pr.vx, -pr.vz) / (Math.PI / 4)) + 8) % 8]}`;
    if (cu && Math.hypot(cu.x - lod.poz.x, cu.z - lod.poz.y) > 150) { const dx = cu.x - lod.poz.x, dz = cu.z - lod.poz.y; zle = (dx * pr.vx + dz * pr.vz) / (Math.hypot(dx, dz) * sp) < 0.1; }
    if (zle) tp += ' – preč od cieľa, vybočuj (A/D)';
  }
  if (e.prud.textContent !== tp) e.prud.textContent = tp;
  e.prud.classList.toggle('zle', zle);
  const b = stavBurky();
  e.front.textContent = b.aktivna ? '⛈ Búrka' : b.front && b.vzdialenost > 0 ? `Búrkový front za ${(b.vzdialenost / 1000).toFixed(1)} km` : '';
  e.front.classList.toggle('blizko', b.aktivna || (b.front && b.vzdialenost > 0 && b.vzdialenost < 700));
}
