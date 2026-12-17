// Čísla hľadanosti a naháňačky (Infiltrácia F). Logika: src/hladanost.js a hliadkové člny v src/pirati_more.js.
export const HLADANOST = {
  max: 3,
  skryty: 45,                 // s bez dohľadu, kým sa začne zabúdať
  pokles: 360,                // s mimo dohľadu na −1 hviezdu (mimo pásma 4 dvakrát rýchlejšie)
  dosah1: 1.4,                // pri 1 hviezde vidia člny o toľkoto ďalej
  lovci: [0, 0, 1, 2],        // koľko člnov vyrazí za tebou podľa počtu hviezd
  prveVyslanie: 6, rozostup: 30,          // s pred prvým a medzi ďalšími člnmi
  vzdialenost: [260, 340],    // m: kde sa lovec objaví za tebou
  zrychlenie: 1.3, dobiehaOd: 90,         // lovec ďaleko pridá, aby ťa dobehol
  stratia: 700,               // m: lovca, ktorý takto zaostane, nahradí ďalší
};
export const MUSKETA = { dosah: 70, pauza: [3.5, 6], sanca: 0.4, dmg: 7, trup: 3 };
// obchodná vlajka namiesto lebky: člny ťa spoznajú až zblízka
export const VLAJKA = { drz: 2.5, dosah: 1.9, stozar: [0, 2.9], spoznaju: 85 };
// kapitán v člne pri súboji s krakenom a jeho útek cez Prieliv do Hmly (svetové súradnice)
export const KAPITAN_CLN = {
  vjazd: 235, kruh: 150, rychlost: 6, utekRychlost: 13, hlaskaKazdych: 22,
  utek: [[5655, 786], [5710, 786], [6150, 790], [6720, 800]],
  hlasky: ['„Tá loď je MOJA, ty krysa!“', '„Posledný koráb! Vráť mi ho!“', '„Nechajte ho krakenovi… a potom si vezmeme, čo ostane!“', '„Sto ľudí by som mu dal, len aby si ten koráb nepotopil!“'],
};
