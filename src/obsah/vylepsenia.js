// Lodenica: recepty s lodenica:true (vidno ich len v okne lodenice, viz inventar.js). Tri zalozky:
//   - Cesta ďalej:  jedna rada kanoe I -> II -> III -> IV. Kazdy stupen otvori dalsie pasmo mora (maxPasmo v kanoe.js)
//                   a potrebuje surovinu z pasma, v ktorom hrac prave je (bambus -> zivica -> obsidian).
//   - Vylepšenia:   rychlost, pevnost, sklad (po 3 stupne) pre hocijaku lod pri lodenici
//   - Ďalšie lode:  nepovinne lode na nieco specialne (treba nacrt) + nahradne kanoe
// Polia navyse: ucinok = co to realne da (karta receptu), stupen = 2..4 v rade kanoe (kresli sa rada).
// main.js po starte zavola nastavLodenicu({ lod, postav }).
import { recept } from './recepty.js';
import { DRUHY, SKLAD_PRIRASTOK, maxTrup } from '../kanoe.js';
import { ik } from '../ikony.js';

let ctx = { lod: () => null, kanoe: () => null, hocikde: () => null, postav: () => false };   // lod() = najblizsia lod (alebo null), kanoe() = najblizsie kanoe, postav(druh) = false ked nie je miesto
const oprav = l => { l.trup = maxTrup(l); l.voda = 0; };   // v lodenici sa trup zaroven opravi (inak by po zvyseni maxima zdrava lod zacala tiect)
export const nastavLodenicu = c => { ctx = c; };
export const lodPriLodenici = () => ctx.lod();

const R = d => recept({ ...d, lodenica: true });   // lodenica: true = recept sa ukaze len v okne lodenice

// ---------- hlavna rada ----------
export const RADA = [
  { n: 1, rim: 'I', meno: 'Kanoe', kde: 'domov' },
  { n: 2, rim: 'II', meno: 'Plachta', kde: 'močiare' },
  { n: 3, rim: 'III', meno: 'Veľké kanoe', kde: 'sopky' },
  { n: 4, rim: 'IV', meno: 'Dvojtrup', kde: 'útesy' },
];
const STUPNE = [
  { na: 2, meno: 'Kanoe II – plachta', ikona: ik('sail', '#efe6cf'), suroviny: [['drevo', 10], ['bambus', 4], ['vlakno', 6], ['list', 8]],
    popis: 'Bambusový sťažeň a plachta z listov.', ucinok: ['Doplávaš do 2. pásma (Mangrovové močiare)', 'Plachta: drž Shift, ťahá ťa vietor', 'Trup vydrží viac (50 → 70)'] },
  { na: 3, meno: 'Kanoe III – veľké kanoe', ikona: ik('wood-canoe', '#b07a45'), suroviny: [['drevo', 20], ['bambus', 10], ['vlakno', 12], ['list', 10], ['hlina', 6], ['zivica', 4]],
    popis: 'Väčší trup s plavákom, utesnený hlinou a živicou.', ucinok: ['Doplávaš do 3. pásma (Sopečné ostrovy)', 'Rýchlejšie a lepšie zatáča', 'Trup vydrží viac (70 → 90)'] },
  { na: 4, meno: 'Kanoe IV – dvojtrupová plachetnica', ikona: ik('sailboat', '#efe6cf'), suroviny: [['drevo', 40], ['bambus', 20], ['vlakno', 25], ['list', 20], ['zivica', 8], ['obsidian', 6]],
    popis: 'Dva trupy vydlabané obsidiánom. V búrke stiahni plachtu, inak sa prevráti aj ona.', ucinok: ['Doplávaš do 4. pásma (Búrkové útesy) aj ďalej', 'Najrýchlejšie kanoe, na vlnách najstabilnejšie', 'Trup vydrží viac (90 → 110)'] },
];
for (const u of STUPNE) R({
  id: `kanoe_ur${u.na}`, skupina: 'Cesta ďalej', stupen: u.na, meno: u.meno, ikona: u.ikona, suroviny: u.suroviny, popis: u.popis, ucinok: u.ucinok,
  podmienka: () => (ctx.kanoe() ?? ctx.hocikde())?.uroven === u.na - 1,   // cenu vidno, aj ked je kanoe daleko (alebo je blizsie ina lod)
  caka: () => (ctx.kanoe() ? '' : 'Najprv priveď kanoe k lodenici (do 30 m)'),
  akcia: () => { const l = ctx.kanoe(); l.nastavUroven(u.na); oprav(l); },
});

// ---------- vylepsenia: 3 druhy po 3 stupne ----------
// kluce = polia lod.vyl v kanoe.js (ukladaju sa po starom, preto stare ulozenia sedia); stupen = najnizsie z nich
const S_VLASTNYM = ['pretekove', 'barza', 'katamaran'];   // tieto lode maju aj vyl.tr (vacsia plachta na modeli)
const VYL = [
  { id: 'rychlost', kluce: l => ['pad', 'plachta', 'kyl', ...(S_VLASTNYM.includes(l.druh) ? ['tr'] : [])], meno: 'Rýchlosť', ikona: ik('paddles', '#c9a06a'), popis: 'Lepšie pádla, plachta a kormidlo.',
    ucinok: ['Pádlo ťahá o 15 % viac', 'Plachta ťahá o 20 % viac', 'Loď zatáča o 15 % ostrejšie'],
    cena: [[['bambus', 4], ['vlakno', 6], ['list', 6]], [['drevo', 8], ['bambus', 8], ['vlakno', 10]], [['bambus', 10], ['vlakno', 14], ['musla', 6], ['zivica', 4]]] },
  { id: 'pevnost', kluce: () => ['trup'], meno: 'Pevný trup', ikona: ik('ship-bow', '#b07a45'), popis: 'Hladké vystužené dosky.',
    ucinok: ['Trup vydrží o 20 % viac a hneď sa opraví', 'Nateká menej vody', 'Loď ľahšie kĺže po vode'],
    cena: [[['drevo', 8], ['vlakno', 4]], [['drevo', 14], ['vlakno', 8], ['kamen', 4]], [['drevo', 20], ['kamen', 8], ['zivica', 4]]] },
  { id: 'sklad', kluce: () => ['sklad'], meno: 'Väčší sklad', ikona: ik('wooden-crate', '#a87340'), popis: 'Viac miesta na náklad (R pri lodi).',
    ucinok: [`+${SKLAD_PRIRASTOK} políčka v sklade lode`],
    cena: [[['drevo', 6], ['vlakno', 6]], [['drevo', 12], ['vlakno', 10], ['bambus', 6]], [['drevo', 20], ['vlakno', 16], ['bambus', 10], ['kamen', 4]]] },
];
const stupen = (v, l) => Math.min(...v.kluce(l).map(k => l.vyl[k]));
for (const v of VYL) v.cena.forEach((suroviny, i) => R({
  id: `lod_${v.id}_${i + 1}`, skupina: 'Vylepšenia', meno: `${v.meno} ${'I'.repeat(i + 1)}`, ikona: v.ikona, suroviny, popis: v.popis, ucinok: v.ucinok,
  podmienka: () => { const l = ctx.lod(); return !!l && stupen(v, l) === i; },
  akcia: () => { const l = ctx.lod(); for (const k of v.kluce(l)) l.vylepsi(k, Math.max(l.vyl[k], i + 1)); oprav(l); },
}));

// ---------- dalsie lode ----------
const LODE = [
  { druh: 'kanoe', ikona: ik('wood-canoe', '#b07a45'), suroviny: [['drevo', 12], ['vlakno', 8], ['list', 4]], popis: 'Náhradné kanoe, keby si o svoje prišiel.', ucinok: ['Len pre 1. pásmo, začína bez plachty', 'Sklad: 6 políčok'] },
  { druh: 'pretekove', nacrt: 'pretekove', ikona: ik('canoe', '#d0643a'), suroviny: [['drevo', 20], ['bambus', 14], ['vlakno', 14], ['list', 10], ['musla', 6]], popis: 'Úzke a veľmi rýchle, na krátke cesty naľahko.', ucinok: ['Najrýchlejšie pádlovanie', 'Zvládne 1. a 2. pásmo', 'Sklad: len 4 políčka'] },
  { druh: 'barza', nacrt: 'barza', ikona: ik('raft', '#a87340'), suroviny: [['drevo', 40], ['bambus', 10], ['vlakno', 20], ['list', 8], ['kamen', 6]], popis: 'Pomalá pltť na zvážanie materiálu.', ucinok: ['Sklad: 36 políčok', 'Zvládne 1. a 2. pásmo', 'Pevný trup, dá sa po nej chodiť'] },
  { druh: 'katamaran', nacrt: 'katamaran', ikona: ik('sailboat', '#efe6cf'), suroviny: [['drevo', 60], ['bambus', 30], ['vlakno', 40], ['list', 30], ['kamen', 12], ['musla', 12]], popis: 'Veľká loď na dlhé výpravy.', ucinok: ['Zvládne všetky pásma', 'Sklad: 40 políčok', 'Najsilnejšia plachta, dá sa po nej chodiť'] },
];
for (const l of LODE) R({
  id: `lod_${l.druh}`, skupina: 'Ďalšie lode', meno: DRUHY[l.druh].nazov, ikona: l.ikona, suroviny: l.suroviny, nacrt: l.nacrt, popis: l.popis, ucinok: l.ucinok,
  akcia: () => ctx.postav(l.druh),
});
