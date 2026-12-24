// Zaver pribehu: po zapaleni stvrteho majaka kratky text a blikajuce svetlo v Hmle na vychode, po preplavani Prielivu koniec prvej casti.
// Texty su tu, okno kresli ukazPribeh (ulohy.js). Ulohy: k7_zapal -> k7_hmla (obsah/ulohy.js).
import * as THREE from 'three';
import { ukazPribeh } from './ulohy.js';
import { zvuky } from './zvuk.js';
import { vyskaTerenu } from './svet.js';

const SVETLO = { x: 7300, y: 34, z: 805, perioda: 5 };        // smer Prielivu do Hmly
let sprite = null, ctx = null, sklon = -1, casObzoru = 0, obzor = 0;
// makka ziara: maly jasny stred a dlhy prechod do stratena (ako svetlo v hmle)
function ziara() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 10; i++) gr.addColorStop(i / 10, `rgba(255,255,255,${i < 10 ? (Math.exp(-i * 0.62) * (1 - i / 10)).toFixed(3) : 0})`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
export function initZaver(scena, c) {                          // c = { hotova: id => bool, majakov: () => n, den: () => n, ostrovov: () => n }
  ctx = c;
  sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: ziara(), color: 0xffd98a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sprite.visible = false; scena.add(sprite);
}
export function priSplneni(id) {
  if (id === 'k7_zapal') setTimeout(() => { zvuky.vlna?.(0.4); ukazPribeh([
    'Štvrtý maják svieti. Búrky nad útesmi slabnú a prieliv von je voľný.',
    'Vtom sa na východe, ďaleko v Hmle, niečo zablesklo. Raz. A o chvíľu znova.',
    'Nie je to blesk. Niekto ti odpovedá.']); }, 7500);       // az po napise „Maják svieti!“
  if (id === 'k7_hmla') setTimeout(() => { zvuky.majak(); ukazPribeh([
    'Útesy ostali za tebou. Obzrieš sa: na obzore svietia majáky, ktoré ešte nedávno boli len kopou kameňa.',
    'Svetlo pred tebou sa ani o kúsok nepriblížilo. Hmla je väčšia, než sa zdala.',
    `<b>Koniec prvej časti</b><br><span class="pr-male">Deň ${ctx.den()} · zapálené majáky ${ctx.majakov()} · objavené ostrovy ${ctx.ostrovov()}</span>`],
    { dlzka: 22000, dole: 'Hra pokračuje: súostrovie je teraz tvoje · klikni alebo stlač kláves' }); }, 1200);
}
const D = new THREE.Vector3();
export function aktualizujZaver(cas, kamera) {
  if (!sprite) return;
  const svieti = ctx.hotova('k7_zapal') || ctx.majak4();
  D.set(SVETLO.x, SVETLO.y, SVETLO.z).sub(kamera.position); const d = D.length();
  const vid = svieti ? THREE.MathUtils.clamp((2600 - d) / 600, 0, 1) * THREE.MathUtils.clamp((d - 350) / 300, 0, 1) : 0;   // zblizka sa strati v hmle
  sprite.visible = vid > 0.01; if (!sprite.visible) return;
  // hreben kratera ho nesmie zakryt: svetlo sa drzi tesne nad obzorom (raz za sekundu zmeria teren v tom smere)
  if (cas - casObzoru > 1 || cas < casObzoru) {
    casObzoru = cas; obzor = 0; const dh = Math.hypot(D.x, D.z);
    for (let i = 5; i < 900; i += i < 150 ? 5 : 25) obzor = Math.max(obzor, (vyskaTerenu(kamera.position.x + D.x / dh * i, kamera.position.z + D.z / dh * i) - kamera.position.y) / i);
  }
  const ciel = Math.max(D.y / Math.hypot(D.x, D.z), obzor > 0.002 ? Math.min(0.5, obzor + 0.03) : 0);
  sklon = sklon < 0 ? ciel : sklon + (ciel - sklon) * 0.03;
  D.y = sklon * Math.hypot(D.x, D.z);
  const f = (cas % SVETLO.perioda) / SVETLO.perioda, blik = Math.exp(-(((f - 0.2) / 0.05) ** 2)) + Math.exp(-(((f - 0.42) / 0.05) ** 2));   // dva zablesky, pauza
  sprite.position.copy(kamera.position).addScaledVector(D.normalize(), Math.min(d, 900));
  sprite.scale.setScalar(40 + 170 * blik); sprite.material.opacity = vid * (0.12 + 0.88 * Math.min(1, blik));
}
