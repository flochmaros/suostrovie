// Cisla suboju s krakenom v Krakenovom kotle (logika: src/kraken_suboj.js, popis: NAVRH.md - Kraken suboj).
// Zdravie bossa (obsah/nepriatelia.js) sa deli na 3 fazy: 100-60 % chapadla (kazde odseknute berie `ubytok`), 60-25 % hlava, 25-0 % zurivost.
export const KR = {
  ostrovId: 'krakenov_kotol',
  polomerLaguny: 190, startR: 170,            // loď v tomto polomere od stredu laguny spusti suboj
  varujR: 260,                                // varovanie pri vplavani
  fazy: [0.6, 0.25, 0.1],                     // hranice zdravia: faza 2, faza 3, finale (tlama)
  ponor: -16, ponorH: -36, hladina: -0.8,                  // vyska stredu modelu pod vodou / na hladine
  chapadlo: {
    hp: 40, ubytok: 0.1,                      // zivoty chapadla; o kolko (z maxima) klesne kraken pri odseknuti
    pocet: [2, 2, 3], ubytokPocet: [0.8, 0.7], naraz: 1, pauza: 1.6,// kolko chapadiel naraz (podla zdravia: pod 80 % a pod 70 % pribudne)
    stagger: 4.2, zivotUtokov: 3, maxVzd: 28, // medzera pri vynarani, kolko utokov urobi, od lode dalej sa stiahne
    napriah: { slam: 1.5, sweep: 1.6, obtoc: 1.7 }, polomerSlam: 2.5, sirkaSweep: 1.5,
    dmgHrac: { slam: 20, sweep: 12 }, dmgTrup: { slam: 16, sweep: 9, obtoc: 4 },   // obtoc = za sekundu
    vahy: { slam: 0.45, sweep: 0.25, obtoc: 0.3 },
  },
  hlava: {
    orbitR: 30, orbitW: 0.06, mierka: 8, vynor: 6, stojPocas: 7, oddych: [2.0, 3.2], oddych3: [1.6, 2.4],
    napriah: 1.5, pocetTroskov: [2, 3, 4], dmgTrosky: 30, rychTrosky: 40, polomerTrosky: 5.5,
    atrament: 6.5, atramentNapriah: 1.3, vir: 8, virNapriah: 1.6,
    ponor: 1.6, pod: 3.4, vynorPoPonore: 1.2, polomerVynoru: 11, dmgVynor: 35,
    tvar: 9, vyskaTerca: 9, finale: 16, finaleNasobok: 3, finaleVylieci: 0.04,
  },
  vir: { polomer: 80, zaklad: [0, 0, 0.3, 0.55], sila: 9.0, dmgStred: 8 },   // sila = zrychlenie lode m/s2 pri plnom vire
  oko: { polomer: 1.8 },
};
