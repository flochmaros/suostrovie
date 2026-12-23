// Vystroj (nositelne veci): 6 sad brnenia x 4 kusy (hlava, telo, nohy, cizmy) + specialne kusy (plast, cizmy z kroka, amulet).
// VYBAVA[id] = { slot, obrana (0-1 = o kolko znizi poskodenie), efekt, tier }. Kusy brnenia sa skladaju: spolu max 80 %, cela sada +5 %.
// Novy kus = zaznam v SADY / predmet + VYBAVA tu. Nasadzuje sa v batohu (src/vystroj.js), model: src/modely_vystroja.js.
import './nepriatelia.js';                      // aby sa predmety z trofeji registrovali pred nami (a my ich mohli doplnit)
import { predmet, PREDMETY } from './predmety.js';
import { recept } from './recepty.js';
import { pocet } from '../inventar.js';
import { ik } from '../ikony.js';
import { modelKusu, TIERY } from '../modely_vystroja.js';

export const SLOTY = [['hlava', 'Hlava'], ['telo', 'Telo'], ['nohy', 'Nohy'], ['cizmy', 'Čižmy'], ['plast', 'Plášť'], ['amulet', 'Amulet']];
export const VYBAVA = {};
export const BONUS_SADY = 0.05, MAX_OBRANA = 0.8;
const PODIEL = { hlava: 0.2, telo: 0.4, nohy: 0.25, cizmy: 0.15 };   // z celkovej obrany sady

// sada: [tier, nazov, celkova obrana, [hlava, telo, nohy, cizmy] id + meno, [recepty...], podmienka]
const SADY = [
  ['list', 'Listová', 0.10, [['listova_koruna', 'Listová koruna'], ['listova_vesta', 'Listová vesta'], ['listova_sukna', 'Listová sukňa'], ['listove_sandale', 'Listové sandále']],
    [[['list', 4], ['vlakno', 1]], [['list', 8], ['vlakno', 3]], [['list', 6], ['vlakno', 2]], [['list', 4], ['vlakno', 1]]]],
  ['bambus', 'Bambusová', 0.20, [['bambusova_prilba', 'Bambusová prilba'], ['bambusovy_pancier', 'Bambusový pancier'], ['bambusove_nohavice', 'Bambusové nohavice'], ['bambusove_cizmy', 'Bambusové čižmy']],
    [[['bambus', 3], ['vlakno', 2]], [['bambus', 6], ['vlakno', 4]], [['bambus', 5], ['vlakno', 3]], [['bambus', 3], ['vlakno', 2]]]],
  ['lastura', 'Lastúrová', 0.30, [['lasturova_prilba', 'Lastúrová prilba'], ['lasturovy_pancier', 'Lastúrový pancier'], ['lasturove_nohavice', 'Lastúrové nohavice'], ['lasturove_cizmy', 'Lastúrové čižmy']],
    [[['musla', 4], ['vlakno', 2]], [['musla', 8], ['bambus', 2], ['lano', 1], ['vlakno', 2]], [['musla', 6], ['vlakno', 3]], [['musla', 4], ['vlakno', 2]]]],
  ['krab', 'Krabia', 0.40, [['krabia_prilba', 'Krabia prilba'], ['krabie_brnenie', 'Krabie brnenie'], ['krabie_nohavice', 'Krabie nohavice'], ['krabie_cizmy', 'Krabie čižmy']],
    [[['krabi_pancier', 3], ['vlakno', 1]], [['krabi_pancier', 5], ['lano', 1], ['vlakno', 2]], [['krabi_pancier', 3], ['vlakno', 2]], [['krabi_pancier', 2], ['vlakno', 1]]], 'krabi_pancier'],
  ['supina', 'Šupinová', 0.50, [['supinova_prilba', 'Šupinová prilba'], ['supinove_brnenie', 'Šupinové brnenie'], ['supinove_nohavice', 'Šupinové nohavice'], ['supinove_cizmy', 'Šupinové čižmy']],
    [[['lavova_supina', 1], ['jasterie_supiny', 2], ['vlakno', 1]], [['lavova_supina', 3], ['jasterie_supiny', 4], ['vlakno', 3]], [['lavova_supina', 2], ['jasterie_supiny', 3], ['vlakno', 2]], [['lavova_supina', 1], ['jasterie_supiny', 2], ['vlakno', 1]]], 'lavova_supina'],
  // zelezo z Dielne predkov (pasmo 3): najsilnejsia sada, navyse tlmi lavu (OHEN_SADY)
  ['zelezo', 'Železná', 0.60, [['zelezna_prilba', 'Železná prilba'], ['zelezny_pancier', 'Železný pancier'], ['zelezne_nohavice', 'Železné nohavice'], ['zelezne_cizmy', 'Železné čižmy']],
    [[['zelezna_hruda', 2], ['vlakno', 2]], [['zelezna_hruda', 5], ['obsidian', 2], ['lano', 2], ['vlakno', 3]], [['zelezna_hruda', 4], ['lano', 1], ['vlakno', 3]], [['zelezna_hruda', 2], ['obsidian', 1], ['vlakno', 3]]]],
];
export const OHEN_SADY = { zelezo: 0.3 };   // cela sada: o kolko menej zranuje lava
// vlastne ikony sady (ostatne sady maju spolocny tvar vo farbe sady)
const IKONY_SADY = { zelezo: ['zel_prilba', 'zel_pancier', 'zel_nohavice', 'zel_cizmy'] };
const SLOTY_SADY = ['hlava', 'telo', 'nohy', 'cizmy'];
// odomykanie a stanica podla sady (vid recepty_odomknute.js); sady z trofeji chrani podmienka
const ODOMKNUTIE = { list: { kluc: 'list', stanica: 'zbrojnica' }, bambus: { kluc: 'bambus', stanica: 'zbrojnica' }, lastura: { nacrt: 'lastura', stanica: 'zbrojnica' }, krab: { stanica: 'zbrojnica' }, supina: { stanica: 'zbrojnica' }, zelezo: { kluc: 'zelezna_hruda', stanica: 'zbrojnica' } };
export const SADA_PODLA_TIERU = {};   // tier -> [id x4] (pre bonus celej sady)

// recept z trofeje je viditelny, ked hrac trofej niekedy mal (pamata si localStorage)
const malTrofej = id => () => { try { if (pocet(id) > 0) localStorage.setItem('hra_trofej_' + id, '1'); return localStorage.getItem('hra_trofej_' + id) === '1'; } catch (e) { return true; } };

for (const [tier, , celkom, kusy, recepty, trofej] of SADY) {
  SADA_PODLA_TIERU[tier] = kusy.map(k => k[0]);
  kusy.forEach(([id, meno], i) => {
    const slot = SLOTY_SADY[i], obrana = Math.round(celkom * PODIEL[slot] * 1000) / 1000;
    VYBAVA[id] = { slot, obrana, tier, efekt: `−${(obrana * 100).toFixed(obrana * 100 % 1 ? 1 : 0)} % poškodenia` };
    const farba = '#' + TIERY[tier].f.toString(16).padStart(6, '0');
    predmet(id, { meno, kopa: 1, vybava: true, ikona: ik(IKONY_SADY[tier]?.[i] ?? 'spiral-shell', farba), model: modelKusu(slot, tier),
      popis: `${SLOTY[i][1]}: znižuje prijaté poškodenie o ${(obrana * 100).toFixed(obrana * 100 % 1 ? 1 : 0)} %. Celá sada +${BONUS_SADY * 100} %${OHEN_SADY[tier] ? ` a láva zraňuje o ${OHEN_SADY[tier] * 100} % menej` : ''}. Nasadíš ju v batohu (Tab) – ťahaj na postavu alebo pravý klik.` });
    recept_(id, recepty[i], trofej, ODOMKNUTIE[tier]);
  });
}
function recept_(id, suroviny, trofej, navyse) { recept({ id, skupina: 'Výstroj', vysledok: [id, 1], suroviny, podmienka: trofej ? malTrofej(trofej) : undefined, ...navyse }); }

// specialne kusy z trofeji strazcov (predmety su v obsah/nepriatelia.js, recepty v obsah/recepty.js)
const SPEC = [
  ['ohnivzdorny_plast', 'plast', 0, 'láva ťa nepáli'],
  ['kozene_cizmy', 'cizmy', 0.03, '+25 % rýchlosť v močiari'],
  ['amulet_hlbin', 'amulet', 0, '2× dlhší dych pod vodou'],
];
for (const [id, slot, obrana, efekt] of SPEC) { VYBAVA[id] = { slot, obrana, efekt, tier: null }; if (PREDMETY[id]) { PREDMETY[id].vybava = true; PREDMETY[id].kopa = 1; } }

// ---------- Pirátsky prevlek (infiltrácia Čierneho zuba, PLAN_INFILTRACIA.md, časť B) ----------
// 3 kusy (hlava, telo, nohy), obrana 0: nie je to brnenie, ale „uniforma“ – prevlek() v src/vystroj.js dáva 0..1 podľa nasadených kusov.
// Bez bonusu sady (nie je v SADA_PODLA_TIERU). Modely: modely_vystroja.js (tier 'pirat'). Šaty sa dajú dostať len od preživšieho
// (brod_prezivsi.js) a v osade (sušiaky) – žiaden recept.
export const PIRAT_PREVLEK = ['pirat_satka', 'pirat_vesta', 'pirat_nohavice'];
[['pirat_satka', 'hlava', 'Pirátska šatka', 'pirat_satka', 'Vyblednutá červená šatka s bielymi bodkami, uviazaná vzadu na uzol.'],
 ['pirat_vesta', 'telo', 'Pirátska vesta', 'pirat_vesta', 'Ošúchaná kožená vesta cez ľanovú košeľu. Smrdí rumom a morom.'],
 ['pirat_nohavice', 'nohy', 'Pirátske nohavice', 'pirat_nohavice', 'Zaplátané nohavice po kolená, previazané povrazom.']].forEach(([id, slot, meno, ikona, popis]) => {
  VYBAVA[id] = { slot, obrana: 0, tier: 'pirat', efekt: 'v osade ťa berú za piráta' };
  predmet(id, { meno, kopa: 1, vybava: true, ikona: ik(ikona, '#' + TIERY.pirat.f.toString(16).padStart(6, '0')), model: modelKusu(slot, 'pirat'),
    popis: `${popis} Pirátsky prevlek (3 kusy): s ním ťa v Čiernom zube nepokladajú hneď za votrelca. Nasadíš ho v batohu (Tab), pravý klik.` });
});
// uspavaci prasok: tu, lebo obsah/recepty.js (aj ine sessions) nechceme menit
recept({ id: 'uspavaci_prasok', kluc: 'jed', skupina: 'Nástroje', vysledok: ['uspavaci_prasok', 3], suroviny: [['jed', 1], ['kvet', 2], ['huba', 1]] });
