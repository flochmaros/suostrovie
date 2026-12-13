// Dvere osady a AI: piráti a námorníci si dvere otvárajú (zamknuté len s kľúčom), v noci ich zatvárajú a zbadajú, keď niekto nechá dvere otvorené.
// - hák `nastavHakDvere` (pirati_zmysly.js): pri chôdzi pred zatvorenými dverami otvorí; kľúče: a.kluce.has(zámok)
// - udalosť `dvere` {id, otvorene, zdroj}: pamätá, kto dvere otvoril (hráč / AI) a kedy
// - zatvárač: dvere, ktoré otvorila AI, sa po odchode (cez deň 8 s, v noci 2 s) zavrú; dvere otvorené hráčom v noci / zamknuté-typu zbadá
//   pirát v dohľade (volá `zbadaj(p)` z pirati.js) -> podozrenie, príde ich zavrieť
import { PEVNOST } from './pevnost.js';
import { otvorNpc, zavriNpc } from './osada_dvere.js';
import { nastavHakDvere } from './pirati_zmysly.js';

let branaAI = null;                              // s od chvile, ked bránu otvorila AI a nikto pri nej nie je
const stav = new Map();                         // id dveri -> { zdroj, t, hrac, videne }
let ctx = { ludia: () => [], hrac: null, noc: () => false, zrak: () => 0, cas: 0 };

export function initDvereAI(c) {
  ctx = { ...ctx, ...c };
  nastavHakDvere((a, d) => {
    if (d.typ === 'brana') {
      if (PEVNOST.brana.stav === 'zavreta' && a.kluce?.has('brana')) { PEVNOST.brana.otvor(); a.dverePauza = 0.6; branaAI = 0; }
      return;
    }
    if (d.otvorene) return;
    if (!d.zamknute || a.kluce?.has(d.d.zam)) { if (otvorNpc(d.id, !!d.zamknute)) a.dverePauza = 0.45; }
  });
  addEventListener('dvere', e => {
    const { id, otvorene, zdroj } = e.detail;
    if (!otvorene) { stav.delete(id); return; }
    stav.set(id, { zdroj: zdroj || 'hrac', t: 0, hrac: zdroj !== 'npc', videne: false });
  });
}

// dvere, ktore by mali byt zatvorene: v noci vsetky, inak zamknutelne (zamok v plane) a poklopy
function malyByByt(d) { return ctx.noc() || !!d.d.zam || d.typ === 'mreza'; }

// kazdy snimok: zatvaranie dveri po AI; vrati zoznam dveri otvorenych hracom (pre zrak pirátov)
let tikT = 0;
export function aktualizujDvereAI(dt) {
  if ((tikT -= dt) > 0) return;
  tikT = 0.5;
  const h = ctx.hrac?.poz, noc = ctx.noc();
  if (branaAI !== null) {                                                   // bránu citadely, ktorú otvoril pirát, po chvíli zavrú (nie počas poplachu)
    const B = PEVNOST.brana, blizkoB = q => Math.hypot(q.x - B.x, q.z - B.z) < 7 && Math.abs(q.y - B.y) < 3;
    if (B.stav !== 'otvorena') branaAI = null;
    else if (!PEVNOST.poplach && !(h && blizkoB(h)) && !ctx.ludia().some(p => !p.mrtvy && blizkoB({ x: p.x, z: p.z, y: p.poz.y }))) { if ((branaAI += 0.5) > (noc ? 3 : 10)) { B.zavri(); branaAI = null; } }
    else branaAI = 0;
  }
  for (const [id, r] of stav) {
    const d = PEVNOST.dvere.find(x => x.id === id);
    if (!d || !d.otvorene) { stav.delete(id); continue; }
    let blizko = h && Math.hypot(h.x - d.x, h.z - d.z) < 3.2 && Math.abs(h.y - d.y) < 2.5;
    if (!blizko) for (const p of ctx.ludia()) if (!p.mrtvy && Math.hypot(p.x - d.x, p.z - d.z) < 3.2 && Math.abs(p.poz.y - d.y) < 2.5) { blizko = true; break; }
    if (blizko) { r.t = 0; continue; }
    r.t += 0.5;
    if (r.zdroj === 'npc' && r.t > (noc ? 2 : 8)) zavriNpc(id);           // AI po sebe zavrie
    else if (r.zdroj === 'hrac' && r.t > 60 && ctx.nikdeVidno?.(d)) zavriNpc(id);   // dlho zabudnute dvere: niekto ich zavrie (nikto nevidi)
  }
}

// pirát s očami: zbadá otvorené dvere, ktoré nemajú byť otvorené? vráti dvere alebo null
export function zbadajDvere(p, zrakF) {
  for (const [id, r] of stav) {
    if (!r.hrac) continue;
    const d = PEVNOST.dvere.find(x => x.id === id);
    if (!d || !d.otvorene || !malyByByt(d)) continue;
    if (Math.abs(d.y - p.poz.y) > 2.5 || Math.hypot(d.x - p.x, d.z - p.z) > 15) continue;
    if (zrakF({ x: p.x, y: p.poz.y, z: p.z, hd: p.hd }, { x: d.x, y: d.y, z: d.z })) return d;
  }
  return null;
}
export const dvereStav = () => [...stav].map(([id, r]) => ({ id, ...r }));
export { zavriNpc };
