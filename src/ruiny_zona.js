// Zatopene ruiny (pasmo 4, juh) za behu:
//   - zatopene mury a utesy lamu vlny, takze pri ruinach je more pokojnejsie a prilivove cesty je pri odlive vidno
//   - runove tabule s napismi: ostrov ich ma v poli `napisy: [[x, z, nadpis, text]]`, citaju sa na E
import { MENOVANE_OSTROVY } from './svet.js';
import { miestnyPokoj } from './ocean.js';
import { stlacene } from './vstup.js';
import { zvuky } from './zvuk.js';
import { smooth } from './ostrovy/pomoc.js';

const TLMENIE = 0.72;                     // o tolko sa najviac zmensia vlny
const DOSAH = 3.2;                        // m od tabule
const RUINY = MENOVANE_OSTROVY.filter(o => o.id.startsWith('p4j_'));
const NAPISY = MENOVANE_OSTROVY.flatMap(o => (o.napisy || []).map(([x, z, nadpis, text]) => ({ x: o.x + x, z: o.z + z, nadpis, text })));

let okno = null, otvoreny = null;

function ukaz(n) {
  if (!okno) {
    okno = document.createElement('div');
    okno.id = 'napis';
    okno.style.cssText = 'position:fixed;left:50%;top:24%;transform:translateX(-50%);width:min(470px,86vw);padding:20px 24px;border-radius:10px;' +
      'background:linear-gradient(#2c4a4e,#1b3238);border:2px solid #45f0d4aa;color:#e6f7ee;font:17px/1.5 Georgia,serif;z-index:7;pointer-events:none;box-shadow:0 8px 30px #000a';
    document.body.appendChild(okno);
  }
  okno.innerHTML = `<b style="display:block;margin-bottom:8px;color:#7affd8">${n.nadpis}</b>${n.text}`;
  okno.style.display = 'block';
  otvoreny = n;
}
function zavri() {
  if (okno) okno.style.display = 'none';
  otvoreny = null;
}

/** volat kazdy snimok; stred = poloha hraca alebo lode; vrati text napovedy alebo null */
export function aktualizujRuiny(stred, pesi) {
  let k = 0;
  for (const o of RUINY) {
    const d = Math.hypot(stred.x - o.x, stred.z - o.z);
    if (d < o.R * 1.8) k = Math.max(k, smooth(o.R * 1.8, o.R * 1.15, d));
  }
  miestnyPokoj.k = TLMENIE * k;
  if (otvoreny && (!pesi || Math.hypot(stred.x - otvoreny.x, stred.z - otvoreny.z) > DOSAH + 1.5)) zavri();
  if (!pesi || !k) return null;
  const n = NAPISY.find(n => Math.hypot(stred.x - n.x, stred.z - n.z) < DOSAH);
  if (!n) return null;
  if (stlacene('KeyE')) {
    if (otvoreny) zavri(); else { ukaz(n); zvuky.objav(); }
  }
  return otvoreny ? '<kbd>E</kbd> zavrieť nápis' : '<kbd>E</kbd> prečítať nápis predkov';
}
