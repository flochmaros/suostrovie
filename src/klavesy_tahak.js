// Tahak klaves na F1: prekrytie s klavesami pre to, co hrac prave robi (pesi, v lodi, mieri...). Kym je otvoreny, hra stoji.
// Data su v obsah/klavesy.js, rovnaky zoznam (cely) je v Esc -> Nastavenia -> Ovladanie.
import { KLAVESY } from './obsah/klavesy.js';

// html skupin klaves; bez ids = vsetky
export function htmlKlaves(ids) {
  return (ids ? ids.map(id => KLAVESY.find(s => s.id === id)) : KLAVESY).map(s => `<section class="kl-skup"><h3>${s.nazov}</h3>`
    + s.riadky.map(([kl, co]) => `<div class="kl-r"><span>${kl.map(k => `<kbd>${k}</kbd>`).join('')}</span><span>${co}</span></div>`).join('')
    + '</section>').join('');
}

let okno = null;
export const tahakOtvoreny = () => !!okno && !okno.hidden;
export function zatvorTahak() { if (okno) okno.hidden = true; }

// rezim() vrati id skupin pre aktualnu situaciu (main.js); 'vzdy' sa prida samo
export function initTahak(rezim) {
  okno = document.createElement('div');
  okno.id = 'tahak'; okno.hidden = true;
  document.body.appendChild(okno);
  okno.addEventListener('click', zatvorTahak);
  // capture: kym je tahak otvoreny, ostatne klavesy sa k hre ani k pauze nedostanu
  addEventListener('keydown', e => {
    if (e.code === 'F1') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (tahakOtvoreny()) return zatvorTahak();
      okno.innerHTML = `<div class="th-okno tema-panel"><h2 class="tema-nadpis">Ťahák kláves</h2><div class="th-mriezka">${htmlKlaves([...rezim(), 'vzdy'])}</div>`
        + '<p><kbd>F1</kbd> alebo <kbd>Esc</kbd> zavrieť · všetky klávesy: <kbd>Esc</kbd> → Nastavenia → Ovládanie</p></div>';
      okno.hidden = false;
    } else if (tahakOtvoreny()) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code === 'Escape') zatvorTahak();
    }
  }, true);
}
