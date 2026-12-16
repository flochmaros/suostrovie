// Preživší z Lastovičky na Slanom Brode (infiltrácia Čierneho zuba, PLAN_INFILTRACIA.md, časť B).
// Lodník sedí pri ohníku v úkryte na čiernej pláži (ostrovy/p4z_osada.js, PREZIVSI). E = rozhovor v krokoch:
//   kto je → čo sa stalo (falošné svetlo, kamaráti v klietkach, obeta krakenovi na splň) → šaty mŕtveho piráta + verbovací list.
// Dá 3 kusy prevleku (pirat_satka, pirat_vesta, pirat_nohavice) a verbovaci_list. Stav (rozhovor, čo už dal) sa ukladá.
// Udalosť `lov` {typ:'infiltracia', id:'prezivsi'} po prvom rozhovore a id:'prevlek' keď má hráč nasadený celý prevlek.
// API: initPrezivsi(scena, { oznam, zamkni }), aktualizujPrezivsi(dt, { hrac, pesi }) → text nápovedy | null,
//      jeDialogPrezivsi(), ulozPrezivsi()/nacitajPrezivsi(o), konzolaPribehu(...) (hra.pribeh()).
import * as THREE from 'three';
import { nacitajLudi, vytvorCloveka } from './ludia.js';
import { OSTROVY } from './ostrovy/index.js';
import { PREZIVSI } from './ostrovy/p4z_osada.js';
import { vyskaTerenu } from './svet.js';
import { pocet, pridaj, vykresli } from './inventar.js';
import { stlacene, spotrebuj } from './vstup.js';
import { PREDMETY } from './obsah/predmety.js';
import { PIRAT_PREVLEK } from './obsah/vystroj.js';
import { prevlek } from './vystroj.js';
import { zvuky } from './zvuk.js';

const MENO = 'Matúš, lodník z Lastovičky';
const DAR = [...PIRAT_PREVLEK, 'verbovaci_list'];
const osv = OSTROVY.find(o => o.id === 'p4z_osada');
export const POLOHA = { x: osv.x + PREZIVSI.x, z: osv.z + PREZIVSI.z };     // svetove suradnice (m)
const DOSAH_E = 3.2, DOSAH_MODEL = 220;

let S = null, clovek = null, nacitava = false, dialog = null, krok = null;
const st = { hovoril: false, dane: [], prevlekHlaseny: false };
const hlas = id => dispatchEvent(new CustomEvent('lov', { detail: { typ: 'infiltracia', id } }));

// ---------- rozhovor ----------
// krok = { text, volby: [[popis, dalsi | funkcia]] }; dalsi = id kroku, 'koniec', alebo funkcia vracajuca id kroku
const KROKY = {
  kto: () => ({
    text: st.hovoril
      ? 'Zasa ty. Pridaj k ohňu, aspoň ťa nezbadajú z mora. Čo ešte chceš vedieť?'
      : 'Pst! Sadni si, nech ťa nevidia z hrebeňa… Volám sa Matúš a bol som lodníkom na Lastovičke. Ak si prišiel odtiaľ, kde ten maják svieti, si prvý živý človek, ktorého som za mesiac videl.',
    volby: st.hovoril
      ? [['Čo sa stalo s Lastovičkou?', 'lod'], ['Kde sú tvoji kamaráti?', 'klietky'], ['Ako sa dostať do osady?', 'prevlek'], ['Zbohom', 'koniec']]
      : [['Čo sa stalo s Lastovičkou?', 'lod']],
  }),
  lod: () => ({
    text: 'Na útesoch svietilo svetlo, ako keby tam stál maják. Kapitán Tobiáš zamieril rovno k nemu – a o chvíľu nám trhalo dno. To svetlo zapálili piráti. Prežili sme len niekoľkí, zatiaľ čo oni nás vyťahovali z vody ako ryby do siete. Tých, čo vládali pracovať, odviezli do Čierneho zuba. Mňa tu ukryl starý kormidelník Tomáš. Nechal mi oheň a nôž, no sám sa nevrátil.',
    volby: [['A čo kamaráti?', 'klietky']],
  }),
  klietky: () => ({
    text: 'Sedia v klietkach vzadu na nádvorí. A čo je horšie: počul som od pašeráka, čo tadiaľ plával – pri najbližšom splne ich piráti odvedú ku Krakenovmu kotlu. Kraken je od jesene hladný a zaplatili mu jedného po druhom, len aby nechal pirátov na pokoji. Je to ich spôsob, ako dostať loď cez prieliv. Mám asi dve noci, než sa stane zasa to isté.',
    volby: [['Čo s tým môžem robiť?', 'prevlek']],
  }),
  prevlek: () => {
    const uz = DAR.every(id => st.dane.includes(id));
    return {
      text: uz
        ? 'Tie šaty už máš. Pri bráne ukáž verbovací list, strážca ťa vezme za nováčika. Drž hlavu dolu, rob, čo ti povedia, a v krčme počúvaj. Keď príde večer pred splnom, môžeš konať.'
        : 'V rokline pod hrebeňom som našiel pirátsku hliadku, čo sa utopila pri odlive. Vzal som jej šatku, vestu a nohavice – a v kapsáči mala verbovací list z Čierneho zuba. Mne sú malé, tebe dobré. Obleč si to, ukáž list pri bráne a budeš mať vstup. Ale pozor: v osade sa nesmieš túlať, kde nemáš čo robiť – kapitánova veža, zbrojnica, väzenie. Kryt nie je večný.',
      volby: uz ? [['Rozumiem', 'koniec']] : [['Vezmem si to', 'dat']],
    };
  },
  dat: () => {
    const chybajuce = DAR.filter(id => !st.dane.includes(id));
    const nepridane = [];
    for (const id of chybajuce) { if (pridaj(id, 1) === 0) st.dane.push(id); else nepridane.push(id); }
    vykresli(); if (chybajuce.length > nepridane.length) zvuky.zober();
    if (nepridane.length) {
      return { text: 'Máš plný batoh! Uvoľni si miesto a vráť sa pre zvyšok (' + nepridane.map(id => PREDMETY[id].meno).join(', ') + ').', volby: [['Dobre', 'koniec']] };
    }
    S.oznam(`${PREDMETY.pirat_vesta.ikona} Dostal si pirátsky prevlek a verbovací list`);
    return { text: 'Tak. Šatka, vesta, nohavice a list. Nasaď si ich v batohu (Tab) – pravý klik na každý kus. A hlavne: kým neprídeš k osade, ukrývaj sa pred loďami. Maj sa, nováčik.', volby: [['Rozumiem', 'koniec']] };
  },
};

function otvorDialog(id) {
  if (!dialog) vytvorDialog();
  document.exitPointerLock();
  krok = id; dialog.hidden = false; zobraz();
}
function zobraz() {
  const k = KROKY[krok]();
  if (!st.hovoril && krok === 'lod') { st.hovoril = true; hlas('prezivsi'); }
  dialog.innerHTML = `<h4>${MENO}</h4><p>${k.text}</p>` + k.volby.map(([t, d], i) => `<button data-i="${i}">${t}</button>`).join('');
  dialog._volby = k.volby;
}
export function zavriDialogPrezivsi() {
  if (!dialog || dialog.hidden) return false;
  dialog.hidden = true; krok = null; S.zamkni(); return true;
}
export const jeDialogPrezivsi = () => !!dialog && !dialog.hidden;
function vytvorDialog() {
  const css = document.createElement('style');
  css.textContent = `#prezivsi-okno{position:fixed;z-index:30;left:50%;bottom:120px;transform:translateX(-50%);width:min(420px,92vw);padding:14px 16px;border-radius:18px;background:var(--sklo);border:1px solid var(--okraj-skla);backdrop-filter:var(--rozmaz);color:var(--text-svetly);display:flex;flex-direction:column;gap:8px}
#prezivsi-okno[hidden]{display:none}#prezivsi-okno h4{margin:0;font-size:18px}#prezivsi-okno p{margin:0;line-height:1.4;font-size:15px}
#prezivsi-okno button{font:inherit;font-weight:700;padding:7px 10px;border-radius:10px;border:1px solid var(--okraj-skla);background:rgba(255,255,255,.14);color:inherit;cursor:pointer;text-align:left}
#prezivsi-okno button:hover{background:rgba(255,255,255,.28)}`;
  document.head.appendChild(css);
  dialog = document.createElement('div'); dialog.id = 'prezivsi-okno'; dialog.hidden = true;
  dialog.addEventListener('click', e => {
    const i = e.target.dataset?.i; if (i == null) return;
    const d = dialog._volby[+i][1];
    if (d === 'koniec') zavriDialogPrezivsi(); else { krok = d; zobraz(); }
  });
  document.body.appendChild(dialog);
}

// ---------- svet ----------
export function initPrezivsi(scena, sluzby) {
  S = sluzby; S.scena = scena;
}
function postav() {
  if (clovek || nacitava) return;
  nacitava = true;
  nacitajLudi().then(() => {
    clovek = vytvorCloveka({ druh: 'namornik', variant: 2 });
    const y = vyskaTerenu(POLOHA.x, POLOHA.z);
    clovek.g.position.set(POLOHA.x, y - 0.18, POLOHA.z);                 // sedí – trup nižšie, ako keď stojí
    clovek.g.rotation.y = Math.atan2(osv.x + PREZIVSI.ohen[0] - POLOHA.x, osv.z + PREZIVSI.ohen[1] - POLOHA.z);
    clovek.hraj('sedenie');
    S.scena.add(clovek.g);
  });
}
export function aktualizujPrezivsi(dt, { hrac, pesi }) {
  const d = Math.hypot(hrac.x - POLOHA.x, hrac.z - POLOHA.z);
  if (!st.prevlekHlaseny && prevlek() >= 1) { st.prevlekHlaseny = true; hlas('prevlek'); S.oznam('🏴‍☠️ Pirátsky prevlek nasadený – už vyzeráš ako pirát'); }
  if (d < DOSAH_MODEL) postav();
  if (clovek) {
    clovek.g.visible = d < DOSAH_MODEL;
    if (clovek.g.visible) {
      clovek.aktualizuj(dt);
    }
  }
  if (jeDialogPrezivsi()) {
    if (stlacene('KeyE') || d > 7) { spotrebuj('KeyE'); zavriDialogPrezivsi(); }
    return null;
  }
  if (!clovek || !pesi || d > DOSAH_E) return null;
  if (stlacene('KeyE')) { spotrebuj('KeyE'); otvorDialog('kto'); return null; }
  return '<kbd>E</kbd> prehovoriť s lodníkom z Lastovičky';
}

export const ulozPrezivsi = () => ({ hovoril: st.hovoril, dane: [...st.dane], prevlekHlaseny: st.prevlekHlaseny });
export function nacitajPrezivsi(o) {
  if (!o) return;
  st.hovoril = !!o.hovoril; st.dane = Array.isArray(o.dane) ? o.dane.filter(id => DAR.includes(id)) : []; st.prevlekHlaseny = !!o.prevlekHlaseny;
}

// ---------- konzola: hra.pribeh() ----------
// hra.pribeh()            → stav  ·  .k()  teleport k preživšiemu  ·  .prevlek()  daj 3 kusy + list  ·  .nasad()  daj a rovno nasaď (cez batoh)
// .splnO(n)  posunie spln o n nocí  ·  .noci()  koľko nocí do splnu  ·  .reset()  zabudne rozhovor
export function konzolaPribehu({ teleport, nociDoSplnu, nastavSplnO, cas }) {
  return Object.assign(() => ({ ...ulozPrezivsi(), poloha: POLOHA, prevlek: prevlek(), nociDoSplnu: nociDoSplnu(cas()) }), {
    k: () => teleport(POLOHA.x + 3, POLOHA.z + 3),
    prevlek: () => { for (const id of DAR) pridaj(id, 1); vykresli(); return DAR; },
    noci: () => nociDoSplnu(cas()),
    splnO: n => { nastavSplnO(n, cas()); return nociDoSplnu(cas()); },
    reset: () => { st.hovoril = false; st.dane = []; st.prevlekHlaseny = false; },
    stav: () => ({ ...st }),
  });
}
