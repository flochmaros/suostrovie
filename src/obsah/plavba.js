// Udalosti na dlhej plavbe: cisla a texty. Logika a modely su v src/plavba_udalosti.js.
//   prva / dalsia - kolko metrov na sirom mori ubehne, kym nieco pride [od, do]
//   vaha          - ako casto sa udalost vyberie; od = najnizsie pasmo; hlbka = kolko vody potrebuje (m)
export const PLAVBA = { prva: [400, 700], dalsia: [900, 1500], minRychlost: 2.5 };
export const UDALOSTI = {
  delfiny: { vaha: 3, od: 1, hlbka: 5, trvanie: 40, text: () => '🐬 Delfíny! Chvíľu ťa odprevadia.' },
  velryba: { vaha: 2, od: 2, hlbka: 10, trvanie: 52, text: kde => `🐋 ${kde} sa vynorila veľryba` },
  trosky: { vaha: 3, od: 1, hlbka: 4, trvanie: 200, text: kde => `🛢 ${kde} plávajú trosky lode – vylov ich (E)` },
  hejno: { vaha: 3, od: 1, hlbka: 4, trvanie: 90, text: kde => `🐟 ${kde} krúžia čajky nad húfom rýb` },
  flasa: { vaha: 2, od: 1, hlbka: 4, trvanie: 200, text: kde => `🍾 ${kde} sa niečo leskne na vode` },
};
// listy z plavajucich flias (id z obsah/spravy.js) v poradi, v akom ich hrac najde
export const LISTY_MORA = ['more_kuchar', 'more_rybar', 'more_mama', 'more_hmla'];
// co je v troskach: [sudy, debna] podla pasma
export const TROSKY = {
  sud: () => [['lano', 1], ['drevo', 1 + Math.floor(Math.random() * 2)]],
  debna: pasmo => pasmo < 2 ? [['kokos', 2], ['vlakno', 6]] : [['zlata_minca', 2 + Math.floor(Math.random() * pasmo * 2)], ['perla', 1], ['vlakno', 4]],
};
