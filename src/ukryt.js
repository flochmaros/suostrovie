// Ukryt: strecha nad hlavou, komfort okolo hamaky a HUD (mokrota, „V ukryte“, „Oddychnuty“).
// Logika premoknutia je v preziti.js; tu je len zistovanie okolia a zobrazenie.
import { diely, podStrechou as podStrechouStavba } from './stavba.js';
import { stav, oddych } from './preziti.js';

const KOMFORT_DOSAH = 6;      // m: v tomto okruhu sa pocita nabytok
const KOMFORT_MAX = 5;        // max bodov komfortu
const KOMFORT_TYPY = ['lavica', 'stol', 'stolicka', 'totem', 'lampa', 'pochoden', 'vlajka', 'police', 'lehatko'];
const DAZD_PRAH = 0.15;       // od kolkej sily dazda sa zobrazuje „V ukryte“

/** je nad bodom (x,z) strecha vyssie ako y? (stavba.js ma vlastnu implementaciu bez alokacii) */
export const podStrechou = podStrechouStavba;

/** komfort 0-5: pocet roznych typov nabytku/dekoracie do ~6 m */
export function pocitajKomfort(x, z) {
  let maska = 0, n = 0;
  const r2 = KOMFORT_DOSAH * KOMFORT_DOSAH;
  for (let i = 0; i < diely.length; i++) {
    const d = diely[i];
    const k = KOMFORT_TYPY.indexOf(d.typ);
    if (k < 0 || (maska & (1 << k))) continue;
    const dx = d.x - x, dz = d.z - z;
    if (dx * dx + dz * dz > r2) continue;
    maska |= 1 << k; n++;
  }
  return Math.min(KOMFORT_MAX, n);
}

// ---- HUD ----
let el = null;
function vytvor() {
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = 'src/ui/ukryt.css';
  document.head.appendChild(l);
  const box = document.createElement('div');
  box.id = 'ukryt-hud';
  box.innerHTML = '<span id="uk-mokry" class="uk"></span><span id="uk-strecha" class="uk">V úkryte ☂</span><span id="uk-oddych" class="uk"></span><span id="uk-pramen" class="uk">♨ Teplý prameň</span>';
  document.body.appendChild(box);
  el = { box, mokry: box.querySelector('#uk-mokry'), strecha: box.querySelector('#uk-strecha'), oddych: box.querySelector('#uk-oddych'), pramen: box.querySelector('#uk-pramen') };
}

let posMokry = -1, posOddych = -1;
/** volat kazdy snimok */
export function vykresliUkryt({ dazd = 0, pod = false, pramen = false } = {}) {
  if (!el) vytvor();
  el.pramen.style.display = pramen ? 'inline-flex' : 'none';
  const m = stav.mokrota;
  el.mokry.style.display = m > 5 ? 'inline-flex' : 'none';
  const mm = Math.round(m);
  if (mm !== posMokry) {
    posMokry = mm;
    el.mokry.textContent = `💧 ${mm < 25 ? 'Vlhký' : m > 50 ? 'Mokrý' : 'Navlhnutý'} ${mm} %`;
    el.mokry.classList.toggle('mokry', m > 50);
  }
  el.strecha.style.display = pod && dazd > DAZD_PRAH ? 'inline-flex' : 'none';
  const o = oddych.zostava > 0;
  el.oddych.style.display = o ? 'inline-flex' : 'none';
  const oo = Math.ceil(oddych.zostava / 10);
  if (o && oo !== posOddych) { posOddych = oo; el.oddych.textContent = `😌 Oddýchnutý (komfort ${oddych.komfort}) ${Math.ceil(oddych.zostava / 60)} min`; }
}
