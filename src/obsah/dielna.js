// Cisla Kovacskej dielne predkov (logika: src/dielna.js). Suroviny na opravu, davka rudy, formy a casy.

// oprava po castiach: [predmet, pocet]; ziar: true = treba zerave_jadro (alebo zeravy mec), nespotrebuje sa
export const CASTI = {
  stavidlo: { meno: 'Stavidlo', popis: 'Brána v lávovom žľabe je zrútená a ústa predka zavalené.', potreby: [['kamen', 14], ['obsidian', 6]], ziar: true },
  kotol: { meno: 'Tavný kotol', popis: 'Kotol sa zvalil z čapov a koryto na železo je polámané.', potreby: [['kamen', 12], ['hlina', 8], ['obsidian', 4]] },
  formy: { meno: 'Formy', popis: 'Kamenný stôl s formami je puknutý a zasypaný.', potreby: [['kamen', 8], ['hlina', 10]] },
  kovadlina: { meno: 'Kovadlina', popis: 'Kovadlina je prevrátená, buchar zlomený a korytko suché.', potreby: [['kamen', 10], ['obsidian', 4], ['zelezna_ruda', 4]] },
};
// ziar strazcu: samotne jadro, alebo mec, v ktorom jadro je (aby sa vyrobou meca nedalo o zelezo prist)
export const ZIAR = ['zerave_jadro', 'zeravy_mec'];

export const DAVKA = ['zelezna_ruda', 2];          // 1 tavba = 1 odliatok

// formy v poradi na stole; odliatok = polotovar po vychladnuti, vysledok = co vykujes na kovadline,
// rukovat = co sa na kovadline prida
export const FORMY = [
  { id: 'hruda', meno: 'Hruda', odliatok: 'odliatok_hrudy', vysledok: 'zelezna_hruda', rukovat: [] },
  { id: 'noz', meno: 'Nôž', odliatok: 'odliatok_noza', vysledok: 'zelezny_noz', rukovat: [['palica', 1], ['vlakno', 1]] },
  { id: 'sekera', meno: 'Sekera', odliatok: 'odliatok_sekery', vysledok: 'zelezna_sekera', rukovat: [['palica', 1], ['vlakno', 2]] },
  { id: 'krompac', meno: 'Krompáč', odliatok: 'odliatok_krompaca', vysledok: 'zelezny_krompac', rukovat: [['palica', 2], ['vlakno', 2]] },
  // mec zveria predkovia az skusenemu kovacovi: najprv vykuj MEC_PO roznych nastrojov
  { id: 'mec', meno: 'Meč', odliatok: 'odliatok_meca', vysledok: 'zelezny_mec', rukovat: [['drevo', 1], ['vlakno', 3]], zamknuta: true },
];
export const MEC_PO = 2;

// casy v sekundach
export const CAS = { oprava: 2.2, tavenie: 9, liatie: 6.5, chladnutie: 25, vana: 2.8, kovanie: 4.2 };
