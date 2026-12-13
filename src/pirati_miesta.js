// Miesta činností a postele pirátov v osade Čierny zub.
// Zdroj: PEVNOST.miesta = [{ typ, x, y, z, smer }] (svetové súradnice; smer = natočenie postavy hd, pozerá (sin hd, cos hd)).
// Každé miesto dostane budovu `b` (najbližšia z PEVNOST.budovy), aby sa dalo povedať „tesár v tesárni“, „kováč v kováčstve“.
// Doplnené: miesto 'zeriav' pri rumpáli žeriavu, 4 provizórne postele v dielňach (tesáreň ×2, kováčstvo, sklad).
// Ak PEVNOST.miesta chýba, odvodí sa z postelí, stráží, truhlíc a móla (staré dáta).
import { PEVNOST } from './pevnost.js';
import { svet, uholZony, miestoDostupne } from './pirati_zmysly.js';
import { TY } from './ostrovy/pevnost_plan.js';

let zoznam = null, posteleZ = null;

function zStarychDat() {
  const m = [];
  const z = (typ, u, v, du, dv, y = TY) => m.push({ typ, ...svet('pevnost', u, v, y), smer: uholZony('pevnost', du, dv) });
  z('ohen', -8, 13.4, 0, -1); z('krcma', -37.15, 14, 1, 0); z('kocky', -35.75, 16.5, 0, 1); z('oprava', 32.1, 18, 1, 0);
  PEVNOST.truhly.forEach(t => m.push({ typ: 'sklad', x: t.x, y: t.y, z: t.z, smer: 0 }));
  PEVNOST.postele.forEach((b, i) => m.push({ typ: 'postel', x: b.x, y: b.y, z: b.z, smer: uholZony('pevnost', 0, i < 5 ? 1 : -1) }));
  PEVNOST.straze.filter(s => s.miesto === 'pevnost').forEach(s => m.push({ typ: 'stoj_straz', x: s.x, y: s.y, z: s.z, smer: s.smer + Math.PI }));
  return m;
}

// budova, do ktorej miesto patrí (zo zoznamu PEVNOST.budovy); mólo a žeriav = 'molo'
function budovaPri(x, y, z) {
  let naj = null, nd = 24;
  for (const b of PEVNOST.budovy || []) {
    if (Math.abs(b.y - y) > 8 && b.id !== 'molo' && b.id !== 'pasericka') continue;
    const d = Math.hypot(b.x - x, b.z - z);
    if (d < nd) { nd = d; naj = b.id; }
  }
  return naj === 'zeriav' ? 'molo' : naj;
}

function sprav() {
  if (zoznam) return;
  const zdroj = Array.isArray(PEVNOST.miesta) && PEVNOST.miesta.length ? PEVNOST.miesta : zStarychDat();
  zoznam = zdroj.map(m => {
    const w = m.x !== undefined ? m : { ...m, ...svet('pevnost', m.u, m.v, m.y ?? TY) };
    return { typ: m.typ, x: w.x, y: m.y ?? w.y, z: w.z, smer: m.smer ?? 0, b: budovaPri(w.x, m.y ?? w.y, w.z), obsad: null };
  });
  // žeriav: obsluha pri rumpáli (kľuka na zemi vedľa stĺpa)
  const zr = (PEVNOST.budovy || []).find(b => b.id === 'zeriav');
  if (zr) zoznam.push({ typ: 'zeriav', x: zr.x - 1.6, y: zr.y, z: zr.z + 1.2, smer: Math.PI / 2, b: 'molo', obsad: null });
  // postele: miesta typu postel; posteľ kapitána (sídlo) zvlášť
  const lozka = zoznam.filter(m => m.typ === 'postel');
  const kap = lozka.filter(m => m.b === 'sidlo').sort((a, b) => b.y - a.y)[0] ?? null;
  posteleZ = { kapitan: kap, pirati: lozka.filter(m => m !== kap) };
  const dielna = (b, dx = 1.1, dz = 0.4) => {
    const s = zoznam.find(m => m.b === b && m.typ === 'sklad'); if (!s) return;
    posteleZ.pirati.push({ typ: 'postel', x: s.x + dx, y: s.y, z: s.z + dz, smer: Math.PI / 2, b, obsad: null, hamaka: true });
  };
  dielna('tesaren'); dielna('tesaren', 1.1, 1.8); dielna('kovacstvo'); dielna('sklad', 1.2, 1.5);
}

export function miesta() { sprav(); return zoznam; }
export function postele() { sprav(); return posteleZ; }

// pridelí piráta k posteli: najprv voľná v budove `dom` (id budovy), inak najbližšia voľná kdekoľvek
const pridelene = new Set();
export function prideLozko(dom, p = null) {
  sprav();
  const volne = posteleZ.pirati.filter(b => !pridelene.has(b) && miestoDostupne(b));
  const v = volne.filter(b => b.b === dom);
  const z = v.length ? v : volne.sort((a, b) => Math.hypot(a.x - (p?.x ?? 0), a.z - (p?.z ?? 0)) - Math.hypot(b.x - (p?.x ?? 0), b.z - (p?.z ?? 0)));
  const b = z[0] ?? posteleZ.pirati[0];
  pridelene.add(b);
  return b;
}
export function uvolniLozka() { pridelene.clear(); }
// obsadene postele a ich stav; po zahriati siete sa prideluju znova
export const pridelenych = () => pridelene.size;

// miesto, kde sa pirát naje: kuchyňa / ohnisko v budove postele, inak krčma, inak ohnisko na námestí
export function jedalen(lozko, p) {
  sprav();
  const typy = ['kuchyna', 'ohen', 'krcma'];
  const v = zoznam.filter(m => typy.includes(m.typ) && m.b === lozko?.b && (!m.obsad || m.obsad === p || m.obsad.mrtvy));
  if (v.length) return v[Math.floor(Math.random() * v.length)];
  return volneMiesto(['krcma', 'ohen'], p);
}

// volné miesto z daných typov (najbližšie k pirátovi, náhodne medzi 3 najbližšími), voliteľne len v budove `b`; alebo null
export function volneMiesto(typy, p, okrem = null, b = null) {
  const k = [];
  for (const m of miesta()) {
    if (!typy.includes(m.typ) || m === okrem || (b && m.b !== b) || (m.obsad && m.obsad !== p && !m.obsad.mrtvy) || !miestoDostupne(m)) continue;
    k.push([m, Math.hypot(m.x - p.x, m.z - p.z) + Math.abs(m.y - p.poz.y) * 3]);
  }
  k.sort((a, c) => a[1] - c[1]);
  return k.length ? k[Math.floor(Math.random() * Math.min(3, k.length))][0] : null;
}
export function uvolniMiesta() { if (zoznam) zoznam.forEach(m => (m.obsad = null)); }
