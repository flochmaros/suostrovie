// Truhla s ulozisom, pouzitelna kdekolvek (zatial sklad zbrojnice predkov).
// Truhla = obycajne pole policok. Okno vedla batohu, tahanie, Shift+klik a delenie stohu robi inventar.js (rezim 'sklad').
import { PREDMETY } from './obsah/predmety.js';
import { prepniBatoh, trvMaxKusu } from './inventar.js';

export const novaTruhla = (n = 24) => Array(n).fill(null);

// z ulozenia: neznáme predmety zahodi; opotrebenie (trv), kalenie (kaleny) a zhasnutie ostavaju na kuse
export function nacitajTruhlu(data, n = 24) {
  return novaTruhla(n).map((_, i) => {
    const s = data?.[i];
    if (!s || !PREDMETY[s.typ]) return null;
    const k = { ...s }, max = trvMaxKusu(k);
    if (max && !(k.trv > 0)) k.trv = max;
    return k;
  });
}

export const plnych = sk => sk.filter(Boolean).length;

export function otvorTruhlu(sk, nazov) {
  prepniBatoh(true, 'sklad', sk, nazov);
  document.exitPointerLock();
}
