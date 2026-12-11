// Miesta činností pirátov (oheň, kocky, krčma, sklad, oprava, móle, postele…).
// Zdroj: PEVNOST.miesta = [{ typ, x, y, z, smer }] (svetové súradnice; smer = natočenie postavy hd, pozerá (sin hd, cos hd);
// miesto môže mať namiesto x,z aj u,v v súradniciach zóny pevnosť). Ak PEVNOST.miesta chýba, odvodí sa z dnešných dát
// (postele, stráže, truhlice, móle) + niekoľko pevných bodov v starom pôdoryse.
import { PEVNOST } from './pevnost.js';
import { svet, uholZony } from './pirati_zmysly.js';
import { TY } from './ostrovy/pevnost_plan.js';

let zoznam = null;

function zStarychDat() {
  const m = [];
  const z = (typ, u, v, du, dv, y = TY) => m.push({ typ, ...svet('pevnost', u, v, y), smer: uholZony('pevnost', du, dv) });
  z('ohen', -8, 13.4, 0, -1); z('ohen', -4.8, 10, -1, 0);
  z('krcma', -37.15, 14, 1, 0); z('krcma', -34.35, 21, -1, 0); z('krcma', -36, 18, 1, 0);
  z('kocky', -35.75, 16.5, 0, 1); z('kocky', -35.75, 18.5, 0, -1);
  z('oprava', 32.1, 18, 1, 0); z('oprava', 33, 21, 1, 0);
  PEVNOST.truhly.forEach(t => m.push({ typ: 'sklad', x: t.x, y: t.y, z: t.z, smer: 0 }));
  PEVNOST.postele.forEach((b, i) => m.push({ typ: 'postel', x: b.x, y: b.y, z: b.z, smer: uholZony('pevnost', 0, i < 5 ? 1 : -1) }));
  PEVNOST.straze.filter(s => s.miesto === 'pevnost').forEach(s => m.push({ typ: 'stoj_straz', x: s.x, y: s.y, z: s.z, smer: s.smer + Math.PI }));
  // móle: dve miesta po stranách mostíka
  const l = PEVNOST.lod, a = Math.atan2(l.kormidlo.x - l.x, l.kormidlo.z - l.z);   // smer na zadok lode
  for (const k of [-3, 5]) m.push({ typ: 'molo_ryby', x: l.mostik.x + Math.sin(a) * k, y: l.mostik.y, z: l.mostik.z + Math.cos(a) * k, smer: Math.atan2(l.x - l.mostik.x, l.z - l.mostik.z) });
  return m;
}

export function miesta() {
  if (zoznam) return zoznam;
  const zdroj = Array.isArray(PEVNOST.miesta) && PEVNOST.miesta.length ? PEVNOST.miesta : zStarychDat();
  zoznam = zdroj.map(m => {
    const w = m.x !== undefined ? m : { ...m, ...svet('pevnost', m.u, m.v, m.y ?? TY) };
    return { typ: m.typ, x: w.x, y: m.y ?? w.y, z: w.z, smer: m.smer ?? 0, obsad: null };
  });
  return zoznam;
}

// volné miesto z daných typov (najbližšie k pirátovi, náhodne medzi 3 najbližšími), alebo null
export function volneMiesto(typy, p, okrem = null) {
  const k = [];
  for (const m of miesta()) {
    if (!typy.includes(m.typ) || m === okrem || (m.obsad && m.obsad !== p && !m.obsad.mrtvy)) continue;
    k.push([m, Math.hypot(m.x - p.x, m.z - p.z) + Math.abs(m.y - p.poz.y) * 3]);
  }
  k.sort((a, b) => a[1] - b[1]);
  return k.length ? k[Math.floor(Math.random() * Math.min(3, k.length))][0] : null;
}
export function uvolniMiesta() { if (zoznam) zoznam.forEach(m => (m.obsad = null)); }
