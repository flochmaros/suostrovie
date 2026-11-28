// Termalne pramene za behu: zistenie kupela, stupajuca para a kalenie nastrojov (predmety s `kalitelny: true`).
// Kde jazierka su, vie subor ostrova (ostrovy/sirne_pramene.js, lokalne suradnice); poloha ostrova sa berie z ostrovy/index.js.
import { OSTROVY } from './ostrovy/index.js';
import { vTermalnomPrameni, PRAMENE } from './ostrovy/sirne_pramene.js';
import { vytvorCastice } from './castice.js';
import { sloty, vybranyIndex, obnov, trvMaxKusu, KALENIE_NASOBOK } from './inventar.js';
import { PREDMETY } from './obsah/predmety.js';
import { zvuky } from './zvuk.js';

const ostrov = OSTROVY.find(o => o.id === 'sirne_pramene');
const DLZKA_KALENIA = 1.8;      // s
let para = null, oznam = () => {}, zvysokPary = 0, kalenie = null;   // kalenie = { kus, hrac, t }

const pri = (poz, okraj) => vTermalnomPrameni(poz.x - ostrov.x, poz.y, poz.z - ostrov.z, okraj);
/** stoji hrac (svetova poloha) vo vode teplého prameňa? */
export const vPrameni = poz => !!pri(poz, 0);

export function initTermal(scena, ctx) {
  oznam = ctx.oznam;
  para = vytvorCastice(scena, { pocet: 300, velkost: 2.1, nepriehladnost: 0.34 });
}

function obluk(x, y, z, rozptyl, hore, zivot) {
  para.vypust(x + (Math.random() - 0.5) * rozptyl, y, z + (Math.random() - 0.5) * rozptyl,
    (Math.random() - 0.5) * 0.25, hore * (0.6 + Math.random() * 0.8), (Math.random() - 0.5) * 0.25, 0xf4f6f2, zivot * (0.7 + Math.random() * 0.6), -0.05);
}

/** ponuka pre klavesu E: { text, akcia? } alebo null */
export function ponukaKalenia(hrac) {
  if (kalenie) return { text: '♨ Kalíš…' };
  const kus = sloty[vybranyIndex()], def = kus && PREDMETY[kus.typ];
  if (!def?.kalitelny || kus.kaleny || !trvMaxKusu(kus) || !pri(hrac.poz, 1.8)) return null;
  return {
    text: `<kbd>E</kbd> zakaliť v teplom prameni: ${def.meno}`,
    akcia() { kalenie = { kus, hrac, t: 0 }; hrac.zdvihni(); zvuky.kalenie(); },
  };
}

function dokonciKalenie({ kus }) {
  const trv = kus.trv ?? trvMaxKusu(kus);
  kus.kaleny = true;
  kus.trv = Math.round(trv * KALENIE_NASOBOK);        // pomer opotrebenia ostane, maximum je o polovicu vyssie
  obnov();
  const def = PREDMETY[kus.typ];
  oznam(`♨ ${def.ikona} ${def.meno}: zakalené – vydrží o polovicu viac`);
}

/** volat kazdy snimok; poz = hrac, tma 0..1 (para nema osvetlenie, v noci ju treba stmavit) */
export function aktualizujTermal(dt, poz, tma) {
  if (kalenie) {
    const { hrac } = kalenie;
    const x = hrac.poz.x - Math.sin(hrac.smer) * 0.8, z = hrac.poz.z - Math.cos(hrac.smer) * 0.8;
    for (let i = 0; i < 2; i++) obluk(x, hrac.poz.y + 0.6, z, 0.4, 1.3, 1.1);
    if ((kalenie.t += dt) >= DLZKA_KALENIA) { dokonciKalenie(kalenie); kalenie = null; }
  }
  if (Math.hypot(poz.x - ostrov.x, poz.z - ostrov.z) < 260) {
    const blizke = PRAMENE.filter(j => Math.hypot(poz.x - ostrov.x - j.x, poz.z - ostrov.z - j.z) < 45), zdroje = blizke.length ? blizke : PRAMENE;
    zvysokPary += dt * 45;                            // obláčikov za sekundu (hlavne nad jazierkami pri hracovi)
    for (; zvysokPary >= 1; zvysokPary--) {
      const j = zdroje[Math.floor(Math.random() * zdroje.length)], a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * j.r * 0.9;
      obluk(ostrov.x + j.x + Math.cos(a) * d, j.y + 0.3, ostrov.z + j.z + Math.sin(a) * d, 0.2, 0.55, 4.5);
    }
  }
  para.jas(Math.max(0.08, 1 - 0.9 * tma));
  para.aktualizuj(dt);
}
