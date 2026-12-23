// Infiltrácia Čierneho zuba (vlna 2, C · Prevlek a Kryt) – zmluva v PLAN_INFILTRACIA.md.
// Režimy: 'cudzinec' (osada ťa nepozná) -> pri bráne citadely ukážeš verbovací list / povieš heslo -> 'naborar' (prijatý nováčik, ukazovateľ Kryt)
//         -> pri Kryte 0 alebo útoku 'odhaleny' (poplach, piráti útočia ako doteraz) · 'nepriatel' nastaví noc útoku (E/F).
// Ako to funguje:
//  - pirati.js volá infVidi(p, v) v zmysloch: vráti násobok plnenia meradla (0 = berú ťa ako svojho, 1 = cudzí ako doteraz).
//  - aktualizujInf(dt, o) každý snímok (z aktualizujPirati): pravidlá Krytu, reakcie pirátov, brána, spánok v kasárňach, HUD.
//  - Kryt klesá, len keď ťa pirát VIDÍ robiť niečo zlé (beh, zbraň, zakázané miesto, nesenie tela), jednorazovo pri páčení a nájdenom tele.
// Ostatné časti: D (práce) posiela udalosť `praca` -> Kryt +10, kocky volajú zmenKryt(KRYT.kocky, 'kocky');
//  dočasné povolenie zakázaného miesta pri práci: INF.povolene.add('vazenie') / .delete(...).
import { PEVNOST } from './pevnost.js';
import { BUDOVY } from './ostrovy/osada_teren.js';
import { prevlek } from './vystroj.js';
import { PIRAT_PREVLEK } from './obsah/vystroj.js';
import { vybranyPredmet, pocet, pridaj, vykresli } from './inventar.js';
import { stlacene, spotrebuj } from './vstup.js';
import { nastavSplnO } from './pocasie.js';
import { STOPY } from './obsah/pirati.js';
import { zvuky } from './zvuk.js';

// ---------- stav (zmluva) ----------
export const INF = {
  rezim: 'cudzinec',   // 'cudzinec' | 'naborar' | 'odhaleny' | 'nepriatel'
  kryt: 100,           // 0..100, len v režime 'naborar'
  list: false,         // ukázal verbovací list pri bráne
  heslo: false,        // pozná heslo (rozhovor, kocky, výsluch – D)
  prijatyCas: null,    // herný čas prijatia
  sabotaze: new Set(), // id sabotáží (vlastní E)
  prace: {},           // id práce -> počet (vlastní D)
  noci: 0,             // nocí prespaných v kasárňach
  povolene: new Set(), // zakázané miesta dočasne povolené prácou (D): 'sidlo' | 'zbrojnica' | 'vazenie'
};

// ---------- čísla (ladí G) ----------
export const KRYT = {
  list: 100, heslo: 80, bezListu: 60,          // Kryt pri prijatí
  beh: 2, zbran: 6, zakazane: 4, nesie: 20,    // strata za sekundu, keď ťa pirát vidí
  pacenie: 35, telo: 25,                        // jednorazovo
  praca: 10, kocky: 5, noc: 10,                 // zisk
  obnova: 0.1, obnovaStrop: 70, obnovaPo: 30,   // pomaly sa dorovná do 70, keď 30 s nerobíš nič zlé
  behDosah: 15, zbranDosah: 18, nesieDosah: 25, // m: odkiaľ si to pirát všimne
  pozdravDosah: 5, cudziDosah: 9,               // m: pozdrav nováčika / oslovenie cudzinca
  prevlekPlny: 1,                               // podiel prevleku, od ktorého ťa cudzinca neútočia (3/3 kusy)
};

const ZBRANE = new Set(['mec', 'kyj', 'klepeto', 'ostep']);
const NAZVY = { sidlo: 'kapitánova veža', zbrojnica: 'zbrojnica', vazenie: 'väzenie', citadela: 'citadela' };
const VETY = {
  pozdrav: ['Ahoj, nováčik.', 'Nová tvár, čo?', 'Hm. Ty si ten nový.', 'Drž sa, mladý.', 'Ešte žiješ? Dobre.', 'Rum večer v krčme, nováčik!'],
  cudzi: ['Nová tvár… Si nový? Ohlás sa hore pri bráne citadely.', 'Ty si kto? Choď sa ukázať strážcovi pri bráne.', 'Nepoznám ťa. Strážca pri bráne citadely ti povie, kde spíš.'],
  beh: ['Kam sa ženieš, nováčik?', 'Pomaly! Horí niekde?', 'Nebehaj tu ako splašená sliepka.'],
  zbran: ['Schovaj tú zbraň, kým niekoho neporežeš!', 'Čo máváš tou zbraňou? Daj ju preč.', 'Zbraň dolu, nováčik!'],
  nesie: ['Čo to nesieš?! Stoj!', 'Hej! Čo to máš na pleci?!'],
  sidlo: ['Čo robíš v kapitánovej veži?! Von!', 'Sem nováčikovia nesmú. Von, kým ťa kapitán nevidí!', 'Ak ťa tu nájde kapitán, skončíš v Kotle. Von!'],
  zbrojnica: ['Do zbrojnice nováčikovia nesmú. Von!', 'Ruky preč od zbraní! Von odtiaľto.'],
  vazenie: ['Väzni nie sú tvoja starosť. Zmizni.', 'Čo tu hľadáš? Väzenie stráži žalárnik, nie ty.'],
  kapitan: ['Čo robíš v mojej veži, nováčik?! Von!', 'Ty si ten nový? Moja veža nie je krčma. Von!', 'Ešte raz ťa tu nájdem a pôjdeš krakenovi ako prvý.'],
  von: ['A nech ťa tu už nevidím.', 'Tak. Pamätaj si to.', 'Ešte raz a poviem kvartirmajstrovi.'],
  vratnik: ['Otvorte, to je ten nováčik!', 'Otvor bránu, ide nový.'],
};
const vyber = a => a[Math.floor(Math.random() * a.length)];

let S = null;                 // služby z pirati.js: { hrac, oznam, ludia, povedz, pridajPodozrenie, poplach, spi(p), zamkni }
const st = {
  strata: 0, dovod: '', flushT: 0, zleT: 99, lastCas: null, poslednaNoc: -1e9, branaT: 0, branaOtvoril: false,
  vyhana: null, vyhanaZona: null, recT: 0, pozdravT: 0, pacenieT: 0, hudT: 0, flashT: 0, zona: null,
};

// ---------- zóny ----------
const bud = id => ({ b: BUDOVY.find(x => x.id === id), w: PEVNOST.budovy.find(x => x.id === id) });
// lokálne súradnice budovy (inverzia naSvet z osada_teren.js); +z = predok, x = pravá strana pri pohľade zvnútra
function lokal(id, x, z) {
  const { b, w } = bud(id);
  const c = Math.round(Math.cos(b.rot)), s = Math.round(Math.sin(b.rot)), dx = x - w.x, dz = z - w.z;
  return [dx * c - dz * s, dx * s + dz * c, b, w];
}
function vBudove(id, p, okraj = 0.3, rozmer = null) {
  const [lx, lz, b, w] = lokal(id, p.x, p.z);
  const [sw, sd] = rozmer || [b.w, b.d];
  return Math.abs(lx) < sw / 2 + okraj && Math.abs(lz) < sd / 2 + okraj && p.y > w.y - 1.5 && p.y < w.y + 12 ? [lx, lz] : null;
}
export function zona(p) {
  const k = vBudove('kasaren', p);
  if (k && k[0] > 3.2) return 'zbrojnica';                          // pravá časť kasární (za mrežou), stojany so zbraňami
  if (k) return 'kasaren';
  if (vBudove('sidlo', p)) return 'sidlo';
  if (vBudove('vazenie', p)) return 'vazenie';
  if (vBudove('citadela', p, -1, [76, 61]) && p.y > PEVNOST.nadvorieY - 4) return 'citadela';
  return null;
}
const zakazane = z => (z === 'sidlo' || z === 'zbrojnica' || z === 'vazenie') && !INF.povolene.has(z);
const vOsade = p => Math.hypot(p.x - PEVNOST.stred.x, p.z - PEVNOST.stred.z) < 330;

// ---------- API zmluvy ----------
export const jeNaborar = () => INF.rezim === 'naborar';
export function zmenKryt(o, dovod = '') {
  if (INF.rezim !== 'naborar' || !o) return INF.kryt;
  const pred = INF.kryt;
  INF.kryt = Math.max(0, Math.min(100, INF.kryt + o));
  const zmena = INF.kryt - pred;
  if (zmena) dispatchEvent(new CustomEvent('kryt', { detail: { hodnota: INF.kryt, zmena, dovod } }));
  if (o > 0 && zmena > 0.5) { ukazDovod(`+${Math.round(zmena)} ${DOVODY[dovod] ?? dovod}`, true); }
  if (o < 0) { st.zleT = 0; if (-o >= 5) ukazDovod(`${Math.round(zmena)} ${DOVODY[dovod] ?? dovod}`, false); }
  if (INF.kryt <= 0) odhal(dovod);
  return INF.kryt;
}
const DOVODY = { beh: 'beh pred pirátmi', zbran: 'zbraň v ruke', zakazane: 'zakázané miesto', nesie: 'nesieš telo', pacenie: 'videli ťa páčiť', telo: 'našli telo', praca: 'práca', kocky: 'kocky', noc: 'noc v kasárňach', konzola: 'konzola', sidlo: 'kapitánova veža', zbrojnica: 'zbrojnica', vazenie: 'väzenie', sabotaz: 'sabotáž', obeta: 'zásah pri obete' };

export function nastavRezim(r, o = {}) {
  const predtym = INF.rezim;
  if (predtym === r) return;
  INF.rezim = r;
  if (r === 'naborar') { INF.kryt = o.kryt ?? KRYT.list; INF.prijatyCas = o.cas ?? INF.prijatyCas; st.zleT = 99; }
  STOPY.vsimaj = r !== 'naborar';
  dispatchEvent(new CustomEvent('infRezim', { detail: { rezim: r, predtym } }));
  kresliHud(true);
}
// kryt padol / hráč zaútočil: poplach, piráti útočia
export function odhal(dovod = '') {
  if (INF.rezim !== 'naborar' && INF.rezim !== 'cudzinec') return;
  const bol = INF.rezim;
  INF.kryt = 0;
  nastavRezim('odhaleny');
  if (bol === 'naborar') {
    S?.oznam(`🚨 Odhalili ťa${DOVODY[dovod] ? ' (' + DOVODY[dovod] + ')' : ''}! Piráti vedia, že nie si jeden z nich.`);
    S?.poplach(S.hrac.poz);
  }
}

// ---------- pirát ťa vidí: ako veľmi ťa berie ako cudzieho (násobok plnenia meradla v zmysloch) ----------
// 0 = berie ťa ako svojho (nováčik s Krytom, alebo cudzinec v plnom prevleku, ktorý nerobí nič čudné), 1 = nepriateľ ako doteraz
export function infVidi(p, v) {
  if (!S) return 1;
  const h = S.hrac;
  if (INF.rezim === 'naborar') return 0;
  if (INF.rezim !== 'cudzinec') return 1;
  const m = prevlek();
  if (m < KRYT.prevlekPlny) return 1 - 0.5 * m;                     // čiastočný prevlek: všimnú si ťa pomalšie
  if (PEVNOST.poplach || h.nesieTelo) return 1;                      // pri poplachu je každá neznáma tvár podozrivá
  const z = st.zona;
  if (z === 'citadela' || z === 'kasaren' || zakazane(z)) return 1; // cudzinec za bránou citadely
  if (zbranVRuke() && !h.vLodi) return 0.6;   // v lodi zbran nevidno (drzis padlo)
  if (S.noc() && Math.hypot(p.x - h.poz.x, p.z - h.poz.z) < 12) return 0.35;   // v noci sa nováčik nemá čo motať
  return 0;
}
// celý prevlek (alebo prijatý nováčik) bez poplachu: aj delá a hliadkové člny ho berú za svojho
export const akoPirat = () => !!S && !PEVNOST.poplach && (INF.rezim === 'naborar' || (INF.rezim === 'cudzinec' && prevlek() >= KRYT.prevlekPlny));
// má sa ignorovať hluk krokov (prevlečený hráč chodí po osade ako ostatní)
export const tichoKroky = () => INF.rezim === 'naborar' || (INF.rezim === 'cudzinec' && prevlek() >= KRYT.prevlekPlny && !PEVNOST.poplach);

export function zbranVRuke() {
  const d = vybranyPredmet();
  if (!d) return false;
  return !!d.strelna || ZBRANE.has(d.nastroj?.typ) || S?.hrac.mierenie;
}

// hráč zasiahol piráta: ak to niekto videl (alebo obeť o ňom vedela), kryt padá
export function infUtok(zasiahnuti) {
  if (!zasiahnuti.length || (INF.rezim !== 'naborar' && INF.rezim !== 'cudzinec')) return;
  const svedok = S.ludia().some(p => p.c && !p.mrtvy && p.vidi && p.stav !== 'uspaty' && !S.spi(p) && !zasiahnuti.includes(p));
  const vie = zasiahnuti.some(p => p.stav === 'boj');                 // obeť ťa videla (nie tichý úder zozadu / uspávacia šípka)
  if (svedok || vie) odhal('utok');
}

// ---------- HUD ----------
let hud = null, dialog = null;
function vytvorHud() {
  hud = document.createElement('div');
  hud.id = 'infKryt'; hud.hidden = true;
  hud.innerHTML = '<div class="ik-hlava"><span class="ik-ikona">🎭</span><b class="ik-rezim"></b><span class="ik-cislo"></span></div><div class="ik-pas"><i></i></div><div class="ik-info"></div><div class="ik-dovod"></div>';
  document.body.appendChild(hud);
}
function ukazDovod(text, dobre) {
  if (!hud) return;
  const d = hud.querySelector('.ik-dovod');
  d.textContent = text; d.className = 'ik-dovod ' + (dobre ? 'plus' : 'minus') + ' ukaz';
  st.flashT = 2.2;
  if (!dobre) { hud.classList.remove('blik'); void hud.offsetWidth; hud.classList.add('blik'); }
}
function kresliHud(hned = false, dt = 0) {
  if (!hud || !S) return;
  if (st.flashT > 0 && (st.flashT -= dt) <= 0) hud.querySelector('.ik-dovod').classList.remove('ukaz');
  if (!hned && (st.hudT -= dt) > 0) return;
  st.hudT = 0.2;
  const h = S.hrac.poz, blizko = vOsade(h);
  const plny = prevlek() >= KRYT.prevlekPlny;
  const ukaz = blizko && (INF.rezim === 'naborar' || INF.rezim === 'odhaleny' || (INF.rezim === 'cudzinec' && plny));
  hud.hidden = !ukaz;
  if (!ukaz) return;
  hud.dataset.rezim = INF.rezim;
  const k = Math.round(INF.kryt);
  hud.querySelector('.ik-rezim').textContent = INF.rezim === 'naborar' ? 'Kryt' : INF.rezim === 'odhaleny' ? 'Odhalený' : 'Neznáma tvár';
  hud.querySelector('.ik-cislo').textContent = INF.rezim === 'naborar' ? k : '';
  const pas = hud.querySelector('.ik-pas i');
  pas.style.width = (INF.rezim === 'naborar' ? k : INF.rezim === 'odhaleny' ? 0 : 100) + '%';
  hud.dataset.uroven = k > 60 ? 'ok' : k > 30 ? 'pozor' : 'zle';
  let info = '';
  if (INF.rezim === 'cudzinec') info = 'Ohlás sa u stráže pri bráne citadely';
  else if (INF.rezim === 'odhaleny') info = 'Piráti ťa hľadajú';
  else if (zakazane(st.zona)) info = '⚠ ' + NAZVY[st.zona] + ' – sem nesmieš';
  else if (zbranVRuke()) info = '⚠ zbraň v ruke';
  else if (st.zona === 'kasaren') info = S.noc() ? 'Ľahni si na palandu (E)' : 'Kasárne – tu spíš';
  hud.querySelector('.ik-info').textContent = info;
}

// ---------- brána: stráž preverí nováčika ----------
function strazcaBrany() {
  const b = PEVNOST.brana, ox = b.x - 4, oz = b.z;                  // pred bránou (zo strany osady)
  let naj = null, nd = 9;
  for (const p of S.ludia()) {
    if (!p.c || p.mrtvy || p.kap || !['pokoj', 'podozrenie'].includes(p.stav) || S.spi(p)) continue;
    const d = Math.hypot(p.x - ox, p.z - oz);
    if (d < nd && Math.abs(p.poz.y - b.y) < 3) { nd = d; naj = p; }
  }
  return naj;
}
let rozhovor = null;          // { p, krok }
const KROKY = {
  stoj: () => {
    const m = prevlek(), maList = pocet('verbovaci_list') > 0;
    const volby = [];
    if (maList) volby.push(['Ukázať verbovací list', 'list']);
    if (INF.heslo) volby.push(['Povedať heslo', 'heslo']);
    volby.push(['Prišiel som sa pridať k posádke.', 'pridat'], ['Nič, už idem.', 'koniec']);
    return { text: m >= KRYT.prevlekPlny ? 'Stoj! Kto si? Takú tvár som tu ešte nevidel.' : 'Stoj! Ty nie si od nás. Čo tu chceš?', volby };
  },
  list: () => {
    const chyba = PIRAT_PREVLEK.length - Math.round(prevlek() * PIRAT_PREVLEK.length);
    if (chyba > 0) return { text: `List je pravý… ale ty vyzeráš ako suchozemec z nejakej obchodnej lode. Bez poriadnych šiat ťa pustiť nemôžem (chýba ${chyba === 1 ? 'jeden kus' : chyba + ' kusy'} prevleku).`, volby: [['Dobre, vrátim sa.', 'koniec']] };
    return { text: 'Hm… pečať Čierneho zuba, podpis kvartirmajstra. Dobre, nováčik, vitaj v Čiernom zube. Spíš v kasárňach tu za bránou – voľné palandy sú vzadu. Ráno ti niekto dá robotu. A drž sa ďalej od kapitánovej veže, zbrojnice a väzenia, inak skončíš v Kotle.', volby: [['Rozumiem.', 'prijaty_list']] };
  },
  heslo: () => {
    if (prevlek() < KRYT.prevlekPlny) return { text: 'Heslo poznáš, ale v týchto handrách ťa nepustím. Prezleč sa.', volby: [['Dobre.', 'koniec']] };
    return { text: 'Heslo sedí. Nováčik, čo? Kasárne sú za bránou, palandy vzadu. Do kapitánovej veže, zbrojnice ani väzenia ti nič nie je.', volby: [['Rozumiem.', 'prijaty_heslo']] };
  },
  pridat: () => ({ text: pocet('verbovaci_list') > 0 ? 'Každý sa chce pridať. Máš list od verbovača? Tak ho ukáž.' : 'Každý sa chce pridať. Bez listu od kvartirmajstra ťa nepoznám. Zmizni, kým ťa nehodím krakenovi.', volby: pocet('verbovaci_list') > 0 ? [['Ukázať verbovací list', 'list'], ['Nič, už idem.', 'koniec']] : [['Už idem.', 'koniec']] }),
};
function otvorRozhovor(p) {
  if (!dialog) { dialog = document.createElement('div'); dialog.id = 'infDialog'; dialog.hidden = true; dialog.addEventListener('click', e => { const i = e.target.dataset?.i; if (i != null) volba(+i); }); document.body.appendChild(dialog); }
  document.exitPointerLock();
  rozhovor = { p, krok: 'stoj' };
  dialog.hidden = false;
  zobrazKrok();
}
function zobrazKrok() {
  const k = KROKY[rozhovor.krok]();
  dialog.innerHTML = `<h4>Strážca pri bráne</h4><p>${k.text}</p>` + k.volby.map(([t], i) => `<button data-i="${i}">${t}</button>`).join('');
  dialog._volby = k.volby;
  S.povedz(rozhovor.p, k.text.split(/(?<=[.!?])\s/)[0], 3);
}
function volba(i) {
  const v = dialog?._volby?.[i];
  if (!v) return;
  const d = v[1];
  if (d === 'koniec') return zavriDialogInf();
  if (d === 'prijaty_list' || d === 'prijaty_heslo') {
    const p = rozhovor.p;
    zavriDialogInf();
    prijmi(d === 'prijaty_list' ? 'list' : 'heslo', p);
    return;
  }
  rozhovor.krok = d; zobrazKrok();
}
export function zavriDialogInf() {
  if (!dialog || dialog.hidden) return false;
  dialog.hidden = true; rozhovor = null; S.zamkni?.(); return true;
}
export const jeDialogInf = () => !!dialog && !dialog.hidden;

// prijatie: režim naborar, Kryt podľa spôsobu, obeta o 2 noci, úloha k6_brana, brána sa otvorí
export function prijmi(sposob = 'list', strazca = null) {
  if (sposob === 'list') INF.list = true;
  const cas = S.cas();
  nastavRezim('naborar', { kryt: sposob === 'list' ? KRYT.list : sposob === 'heslo' ? KRYT.heslo : KRYT.bezListu, cas });
  try { nastavSplnO(2, cas); } catch (e) { console.warn('nastavSplnO', e); }
  dispatchEvent(new CustomEvent('lov', { detail: { typ: 'infiltracia', id: 'brana' } }));
  if (PEVNOST.brana.stav === 'zavreta') { PEVNOST.brana.otvor(); st.branaT = 14; st.branaOtvoril = true; }
  if (strazca) S.povedz(strazca, vyber(VETY.vratnik), 2.6);
  zvuky.cink?.();
  S.oznam('🏴‍☠️ Prijali ťa za nováčika. Sleduj Kryt – nebehaj, neukazuj zbraň a nechoď, kam nemáš.');
}

// ---------- reakcie pirátov ----------
function povedzRaz(p, vety, t = 2.8) { if (st.recT > 0 || !p) return; S.povedz(p, vyber(vety), t, true); st.recT = 4.5; }

// ---------- jeden snímok ----------
// o = { pesi, zivy, cas (herný), hodina }; vráti nápovedu alebo null
export function aktualizujInf(dt, o) {
  if (!S) return null;
  const h = S.hrac, hp = { x: h.poz.x, y: h.poz.y, z: h.poz.z };
  st.recT -= dt; st.pozdravT -= dt; st.pacenieT -= dt;
  const predZona = st.zona, predHodina = st.hodina;
  st.zona = vOsade(hp) ? zona(hp) : null;
  st.hodina = o.hodina;
  STOPY.vsimaj = !tichoKroky();
  let napoveda = null;

  // spánok v kasárňach: herný čas skočil dopredu (palanda -> spi do rána), hráč leží v kasárňach
  if (st.lastCas != null && o.cas - st.lastCas > 150 && INF.rezim === 'naborar' && st.zona === 'kasaren' && predZona === 'kasaren'
      && (predHodina >= 18 || predHodina < 5) && o.cas - st.poslednaNoc > 400) {
    st.poslednaNoc = o.cas; INF.noci++;
    zmenKryt(KRYT.noc, 'noc');
    S.oznam(`🛏 Prespal si noc v kasárňach medzi pirátmi. Kryt +${KRYT.noc}`);
  }
  st.lastCas = o.cas;

  if (rozhovor) {                                                      // rozhovor pri bráne
    if (rozhovor && (stlacene('Escape') || !o.zivy || rozhovor.p.mrtvy || rozhovor.p.stav === 'boj' || Math.hypot(rozhovor.p.x - h.poz.x, rozhovor.p.z - h.poz.z) > 6)) { spotrebuj('Escape'); zavriDialogInf(); }
  }

  if (INF.rezim === 'cudzinec' && o.pesi && !rozhovor && !PEVNOST.poplach) {
    const s = strazcaBrany();
    if (s && Math.hypot(s.x - h.poz.x, s.z - h.poz.z) < 4.6 && Math.abs(s.poz.y - h.poz.y) < 2) {
      napoveda = '<kbd>E</kbd> ohlásiť sa u stráže pri bráne';
      if (stlacene('KeyE')) { spotrebuj('KeyE'); otvorRozhovor(s); s.hd = Math.atan2(h.poz.x - s.x, h.poz.z - s.z); napoveda = null; }
    }
  }

  // oslovenie cudzinca v plnom prevleku / pozdrav nováčika
  if ((INF.rezim === 'cudzinec' && prevlek() >= KRYT.prevlekPlny) || INF.rezim === 'naborar') {
    const dosah = INF.rezim === 'naborar' ? KRYT.pozdravDosah : KRYT.cudziDosah;
    if (st.pozdravT <= 0 && !PEVNOST.poplach && o.pesi) for (const p of S.ludia()) {
      if (!p.c || !p.vidi || p.stav !== 'pokoj' || S.spi(p) || (p.infPozdrav ?? -1e9) > o.cas - 120) continue;
      if (Math.hypot(p.x - h.poz.x, p.z - h.poz.z) > dosah || Math.abs(p.poz.y - h.poz.y) > 2.5) continue;
      p.infPozdrav = o.cas; st.pozdravT = 7;
      S.povedz(p, vyber(INF.rezim === 'naborar' ? VETY.pozdrav : VETY.cudzi), 3);
      break;
    }
  }

  if (INF.rezim === 'naborar') pravidla(dt, o, hp);

  // nováčik pri zatvorenej bráne: stráž otvorí (a po chvíli zavrie)
  const b = PEVNOST.brana;
  if (INF.rezim === 'naborar' && b.stav === 'zavreta' && !PEVNOST.poplach && Math.hypot(h.poz.x - b.x, h.poz.z - b.z) < 6 && Math.abs(h.poz.y - b.y) < 3) {
    const s = strazcaBrany();
    if (s) { b.otvor(); st.branaT = 12; st.branaOtvoril = true; S.povedz(s, vyber(VETY.vratnik), 2.4); }
  }
  if (st.branaOtvoril && (st.branaT -= dt) <= 0) {
    if (b.stav === 'otvorena' && !PEVNOST.poplach && ![h.poz, ...S.ludia().filter(p => p.c && !p.mrtvy).map(p => p.poz)].some(q => Math.hypot(q.x - b.x, q.z - b.z) < 5 && Math.abs(q.y - b.y) < 3)) { b.zavri(); st.branaOtvoril = false; }
    else st.branaT = 3;
  }

  kresliHud(false, dt);
  return napoveda;
}

// pravidlá Krytu nováčika
function pravidla(dt, o, hp) {
  const h = S.hrac;
  const vidia = S.ludia().filter(p => p.c && !p.mrtvy && p.vidi && p.stav !== 'uspaty' && !S.spi(p));
  const d = p => Math.hypot(p.x - hp.x, p.z - hp.z);
  const najblizsi = r => { let n = null, nd = r; for (const p of vidia) { const x = d(p); if (x < nd) { nd = x; n = p; } } return n; };
  let zle = false;
  const strat = (o, dovod) => { st.strata += o * dt; st.dovod = dovod; zle = true; };

  const v = Math.hypot(h.rych.x, h.rych.z);
  if (h.nesieTelo) { const p = najblizsi(KRYT.nesieDosah); if (p) { strat(KRYT.nesie, 'nesie'); povedzRaz(p, VETY.nesie); } }
  if (zbranVRuke()) { const p = najblizsi(KRYT.zbranDosah); if (p) { strat(KRYT.zbran, 'zbran'); povedzRaz(p, VETY.zbran); } }
  if (v > 6 && h.naZemi) { const p = najblizsi(KRYT.behDosah); if (p) { strat(KRYT.beh, 'beh'); povedzRaz(p, VETY.beh); } }
  const z = st.zona;
  if (zakazane(z)) {
    const p = najblizsi(30) ?? S.ludia().find(q => q.c && !q.mrtvy && q.stav !== 'uspaty' && !S.spi(q) && d(q) < 10 && Math.abs(q.poz.y - hp.y) < 3 && zona({ x: q.x, y: q.poz.y, z: q.z }) === z);
    if (p) {
      strat(KRYT.zakazane, z);
      if (!st.vyhana || st.vyhana.mrtvy) {                             // pošlú ťa preč: pirát ide k tebe a vyháňa ťa
        st.vyhana = p; st.vyhanaZona = z;
        if (p.stav === 'pokoj') S.pridajPodozrenie(p, 0.45, 'novacik', hp);
        st.recT = 0; povedzRaz(p, p.kap && z === 'sidlo' ? VETY.kapitan : VETY[z]);
      } else if (st.vyhana.stav === 'podozrenie') { st.vyhana.t = Math.max(st.vyhana.t, 6); povedzRaz(st.vyhana, st.vyhana.kap && z === 'sidlo' ? VETY.kapitan : VETY[z]); }
    }
  } else if (st.vyhana) {                                               // odišiel si: pirát sa upokojí
    const p = st.vyhana; st.vyhana = null;
    if (!p.mrtvy && p.c) { st.recT = 0; povedzRaz(p, VETY.von, 2.4); if (p.stav === 'podozrenie') p.t = Math.min(p.t, 2); }
  }

  if (zle) st.zleT = 0; else st.zleT += dt;
  if ((st.flushT -= dt) <= 0) {                                       // straty po 0,5 s: jedna udalosť `kryt`, nie 60 za sekundu
    st.flushT = 0.5;
    if (st.strata > 0) { const s = st.strata; st.strata = 0; zmenKryt(-s, st.dovod); ukazDovod(`−${Math.max(1, Math.round(s * 2))}/s ${DOVODY[st.dovod] ?? st.dovod}`, false); }
  }
  if (!zle && st.zleT > KRYT.obnovaPo && INF.kryt < KRYT.obnovaStrop) INF.kryt = Math.min(KRYT.obnovaStrop, INF.kryt + KRYT.obnova * dt);
}

// ---------- udalosti od iných častí ----------
function pocuvaj() {
  addEventListener('praca', e => { const d = e.detail || {}; if (d.hotovo === false) return; INF.prace[d.id] = (INF.prace[d.id] || 0) + 1; zmenKryt(d.kryt ?? KRYT.praca, 'praca'); });
  addEventListener('telo', e => { if (e.detail?.stav === 'najdene' && INF.rezim === 'naborar') zmenKryt(-KRYT.telo, 'telo'); });
  addEventListener('hluk', e => {
    const d = e.detail || {};
    if (d.druh !== 'pacenie' || INF.rezim !== 'naborar' || st.pacenieT > 0 || !S) return;
    if (S.ludia().some(p => p.c && !p.mrtvy && p.vidi && !S.spi(p) && Math.hypot(p.x - d.x, p.z - d.z) < 20)) { st.pacenieT = 8; zmenKryt(-KRYT.pacenie, 'pacenie'); }
  });
  addEventListener('sabotaz', e => { if (e.detail?.id) INF.sabotaze.add(e.detail.id); });
}

// ---------- init ----------
// sluzby z pirati.js: { hrac, oznam, ludia: () => [], povedz(p, text, t, krik), pridajPodozrenie, poplach(kam), spi: p => bool, noc: () => bool, cas: () => herný čas, zamkni }
export function initInf(sluzby) {
  S = sluzby;
  vytvorHud();
  pocuvaj();
}

// ---------- uloženie ----------
export function ulozInf() {
  return { rezim: INF.rezim, kryt: Math.round(INF.kryt * 10) / 10, list: INF.list, heslo: INF.heslo, prijatyCas: INF.prijatyCas, sabotaze: [...INF.sabotaze], prace: INF.prace, noci: INF.noci };
}
export function nacitajInf(u) {
  if (!u) return;
  Object.assign(INF, { rezim: u.rezim || 'cudzinec', kryt: u.kryt ?? 100, list: !!u.list, heslo: !!u.heslo, prijatyCas: u.prijatyCas ?? null, prace: u.prace || {}, noci: u.noci || 0 });
  INF.sabotaze = new Set(u.sabotaze || []);
  STOPY.vsimaj = INF.rezim !== 'naborar';
}

// ---------- konzola hra.infiltracia() ----------
// hra.infiltracia()                 -> stav · .skok('brana' | 'prijaty' | 'kasarne' | 'veza' | 'zbrojnica' | 'osada')
// .kryt(n) · .rezim(r) · .prijmi('list'|'heslo'|'bez') · .odhal() · .heslo() · .reset() · .zona() · .KRYT (čísla)
// D/E/F pridajú svoje skoky ('den', 'krcma', 'noc', 'utek') do SKOKY.
export const SKOKY = {};
export function konzolaInf({ teleport, hodina, cas }) {
  const h = () => S.hrac;
  const daj = () => {                                                   // prevlek + list (nasadí cez udalosť 'nasad' z vystroj.js)
    for (const id of [...PIRAT_PREVLEK, 'verbovaci_list']) if (pocet(id) < 1 && prevlek() < 1) pridaj(id, 1);
    vykresli();
    for (const id of PIRAT_PREVLEK) dispatchEvent(new CustomEvent('nasad', { detail: { id } }));
  };
  const postav = (x, y, z) => { teleport(x, z); h().poz.set(x, y, z); h().vy = 0; };
  const b = PEVNOST.brana;
  Object.assign(SKOKY, {
    osada: () => { daj(); hodina(10); nastavRezim('cudzinec'); postav(PEVNOST.pristav?.ohnisko?.x ?? 5392, (PEVNOST.pristav?.ohnisko?.y ?? 11) + 0.3, (PEVNOST.pristav?.ohnisko?.z ?? -758) + 3); return 'osada (cudzinec v prevleku)'; },
    brana: () => { daj(); hodina(10); nastavRezim('cudzinec'); postav(b.x - 7, b.y + 0.3, b.z); return 'pred bránou citadely (E pri stráži)'; },
    prijaty: () => { daj(); if (INF.rezim !== 'naborar') { INF.rezim = 'cudzinec'; prijmi('list'); } postav(b.x + 4, b.y + 0.3, b.z); return 'nováčik za bránou'; },
    kasarne: () => { daj(); if (INF.rezim !== 'naborar') { INF.rezim = 'cudzinec'; prijmi('list'); } hodina(22); const k = PEVNOST.budovy.find(x => x.id === 'kasaren'); postav(k.x + 4, k.y + 0.3, k.z - 0); return 'kasárne v noci (E pri palande)'; },
    veza: () => { daj(); if (INF.rezim !== 'naborar') { INF.rezim = 'cudzinec'; prijmi('list'); } hodina(11); const s = PEVNOST.budovy.find(x => x.id === 'sidlo'); postav(s.x, s.y + 0.3, s.z); return 'v kapitánovej veži (zakázané)'; },
    zbrojnica: () => { daj(); if (INF.rezim !== 'naborar') { INF.rezim = 'cudzinec'; prijmi('list'); } hodina(11); const z = PEVNOST.zbrojnica; postav(z.x, z.y + 0.3, z.z); return 'v zbrojnici (zakázané)'; },
  });
  konzolaPomoc.p = { teleport, hodina, postav, daj, cas };                  // D: pre skoky iných častí
  return Object.assign(() => ({ ...ulozInf(), zona: st.zona, prevlek: prevlek(), vsimajStopy: STOPY.vsimaj, povolene: [...INF.povolene], zbranVRuke: zbranVRuke(), dialog: jeDialogInf() }), {
    skok: co => (SKOKY[co] ? SKOKY[co]() : 'skoky: ' + Object.keys(SKOKY).join(', ')),
    kryt: n => { if (n == null) return INF.kryt; zmenKryt(n - INF.kryt, 'konzola'); return INF.kryt; },
    rezim: r => { nastavRezim(r); return INF.rezim; },
    prijmi: (s = 'list') => { INF.rezim = 'cudzinec'; prijmi(s); return INF.rezim; },
    odhal: () => { odhal('konzola'); return INF.rezim; },
    heslo: () => (INF.heslo = true),
    reset: () => { nacitajInf({ rezim: 'cudzinec', kryt: 100 }); INF.list = false; INF.heslo = false; INF.prijatyCas = null; INF.noci = 0; st.poslednaNoc = -1e9; kresliHud(true); return 'reset'; },
    zona: () => st.zona,
    KRYT, INF,
  });
}

// D: pomocníci konzoly (teleport, hodina, prevlek) pre skoky z osada_prace.js; naplnia sa pri prvom hra.infiltracia()
export const konzolaPomoc = {};
