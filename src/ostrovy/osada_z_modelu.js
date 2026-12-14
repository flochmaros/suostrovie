// Kolizie, dvere, schody a pivnica osady Cierny zub PRIAMO z modely/osada/budovy.json (O2), aby sedeli s modelom z Blenderu.
// Volane z osada_stavby.js (postavOsadu) pred stavbou navigacneho grafu. Bez Three.js.
// Zmeni sa len casť budov v `ZMENA`; mólo, žeriav, studňa, pašerácka zátoka a citadela ostávajú z ručného plánu (ich model z Blenderu sa nepoužije).
// Súradnice v JSON: lokálne pre budovu (počiatok = stred pôdorysu na úrovni podlahy, +z = predok, y hore); `rot` budovy je násobok 90°.
import { BUDOVY, budova, naSvet, nastavJamy, JAMY } from './osada_teren.js';

export const ZMENA = ['bateria', 'vezicka', 'sklad', 'tesaren', 'krcma', 'kovacstvo', 'dom_1', 'dom_2', 'dom_3', 'dom_4', 'dom_5', 'vazenie', 'sidlo', 'kasaren', 'prachar', 'pozorovatelna'];
const STARE_UZLY = /^(bat|vez|sk|te|kr|ko|va|si|ka|pr|po)_/;
// ktory kluc odomyka zamknute dvere (JSON ma len `zamok: true`)
const ZAMOK = { vazenie: 'cely', kasaren: 'zbrojnica', prachar: 'prachar', sidlo: 'kapitan' };
const MIN_SIRKA = 0.5;
const lezeNahor = s => !(s.typ === 'rebrik' && s.od[1] < -0.5) && s.do[1] > s.od[1];      // rebrik do pivnice sa preskoci (poklop + teleport), rebriky nahor sa liezli ako strme rampy
// rekvizita z O3 -> miesto cinnosti pre AI pirátov (PEVNOST.miesta)
const TYP_MIESTA = { ohnisko: 'ohen', kocky_karty: 'kocky', vycap: 'krcma', hrniec: 'kuchyna', kotlik_trojnozka: 'kuchyna', kovadlo: 'oprava', tesarsky_stol: 'oprava', debna: 'sklad', sudy_stoh: 'sklad' };

export function zModelu(Z, J, ZAR = {}, PODL = {}) {
  const hotove = [];
  const zmaz = new Set(ZMENA.filter(id => J?.budovy?.[id] && budova(id)));
  if (!zmaz.size) return hotove;
  // 1) vyhodit stare kolizie, sive prvky, dvere a uzly tychto budov
  Z.K = Z.K.filter(k => !zmaz.has(k.bud));
  Z.D = Z.D.filter(d => !zmaz.has(d[11]));
  Z.dvere.splice(0, Z.dvere.length, ...Z.dvere.filter(d => !zmaz.has(d.b)));
  Z.nab = Z.nab.filter(n => !n.bud);
  const hrany = Z.hrany.filter(([a, b]) => !(STARE_UZLY.test(a) || STARE_UZLY.test(b)) && ![...zmaz].some(id => a.startsWith(id + '_') || b.startsWith(id + '_')));
  Z.hrany.splice(0, Z.hrany.length, ...hrany);
  for (const m of [...Z.uzly.keys()]) if (STARE_UZLY.test(m) || [...zmaz].some(id => m.startsWith(id + '_'))) Z.uzly.delete(m);
  Z.klietky.splice(0, Z.klietky.length);
  Z.kluce.splice(0, Z.kluce.length);
  Z.miesta = Z.miesta.filter(m => !zmaz.has(m.b));
  Z.postele.splice(0, Z.postele.length); Z.truhly.splice(0, Z.truhly.length); Z.stojany.splice(0, Z.stojany.length);
  for (const d of Z.domy) d.postele = [];
  Z.kasarenPostele = [];

  const uzel = (m, u, v, y) => { Z.uzly.set(m, [u, v, y]); return m; };
  const hrana = (...m) => { for (let i = 1; i < m.length; i++) if (m[i] && m[i - 1]) Z.hrany.push([m[i - 1], m[i]]); };
  const K = (b, u0, u1, v0, v1, y0, top, nav) => { const k = { u0, u1, v0, v1, y0, a: top, b: top, bud: b.id, ...nav }; Z.K.push(k); return k; };
  const rot = (b, x, z) => { const [a0, c0] = naSvet(b, 0, 0), [a1, c1] = naSvet(b, x, z); return [a1 - a0, c1 - c0]; };   // vektor (bez posunu)

  for (const id of zmaz) {
    const b = budova(id), j = J.budovy[id], y0 = b.y;
    // 2) kolizne kvadre (steny, podlahy)
    for (const c of j.kolizie) {
      const ry = c.ry || 0, ca = Math.abs(Math.cos(ry)), sa = Math.abs(Math.sin(ry)), hx = (c.s[0] * ca + c.s[2] * sa) / 2, hz = (c.s[0] * sa + c.s[2] * ca) / 2;
      const [p, q] = naSvet(b, c.c[0], c.c[2]), [r0, r1] = [Math.abs(Math.round(Math.cos(b.rot))), Math.abs(Math.round(Math.sin(b.rot)))];
      const hu = hx * r0 + hz * r1, hv = hx * r1 + hz * r0;
      K(b, p - hu, p + hu, q - hv, q + hv, y0 + c.c[1] - c.s[1] / 2, y0 + c.c[1] + c.s[1] / 2);
    }
    // 3) schody (rampa; rebriky nie - tie su len vizual, do pivnice sa ide cez poklop)
    for (const s of j.schody || []) {
      if (!lezeNahor(s)) continue;
      const [u1, v1] = naSvet(b, s.od[0], s.od[2]), [u2, v2] = naSvet(b, s.do[0], s.do[2]), w = (s.sirka || 1) / 2;
      const poU = Math.abs(u2 - u1) >= Math.abs(v2 - v1), ya = y0 + s.od[1], yb = y0 + s.do[1];
      if (poU) { const lo = u1 < u2; K(b, Math.min(u1, u2), Math.max(u1, u2), v1 - w, v1 + w, Math.min(ya, yb) - 0.3, lo ? ya : yb, { b: lo ? yb : ya, os: 'u', th: 0.3 }); }
      else { const lo = v1 < v2; K(b, u1 - w, u1 + w, Math.min(v1, v2), Math.max(v1, v2), Math.min(ya, yb) - 0.3, lo ? ya : yb, { b: lo ? yb : ya, os: 'v', th: 0.3 }); }
    }
    // 4) dvere
    const poschodia = Object.entries(j.podlahy || {}).filter(([n, y]) => y > 1.5 && n !== 'plosina').sort((a, b2) => a[1] - b2[1]);
    const maHore = poschodia.length > 0;
    let nCely = 0;
    const [cu, cv] = naSvet(b, 0, 0);
    for (const d of j.dvere) {
      const oc = d.otvor?.stred || [d.pant[0], d.pant[1] + 1, d.pant[2]], w = Math.max(MIN_SIRKA, d.otvor?.sirka || d.sirka);
      const vonL = d.von || [0, 1], [vx, vz] = rot(b, vonL[0], vonL[1]), tL = [-vonL[1], vonL[0]];
      const [pu, pv] = naSvet(b, d.pant[0], d.pant[2]), [ocu, ocv] = naSvet(b, oc[0], oc[2]);
      let du = ocu - pu, dv = ocv - pv; const dl0 = Math.hypot(du, dv) || 1; du /= dl0; dv /= dl0;
      const ry = Math.atan2(-dv, du), y = y0 + d.pant[1], vyska = d.vyska || 2.2;
      const swing = d.otvaranie === 'dovnutra' ? [-vx, -vz] : [vx, vz];                      // kam sa list otvara
      const otv = Math.cos(ry + Math.PI / 2) * swing[0] - Math.sin(ry + Math.PI / 2) * swing[1] > 0 ? 1 : -1;
      const hw = w / 2, tw = [Math.abs(rot(b, tL[0], tL[1])[0]), Math.abs(rot(b, tL[0], tL[1])[1])];
      const typ = /mreza/.test(d.id) ? 'klietka' : d.typ === 'vrata' ? 'vrata' : 'dvere';
      let did = d.id, zam = null;
      if (d.zamok) zam = ZAMOK[id] || 'kapitan';
      if (typ === 'klietka') { nCely++; did = 'vazenie_cela' + nCely; zam = 'cely'; }
      if (id === 'vazenie' && d.id.endsWith('dvere_1')) zam = null;                         // vchod do strazovne je otvoreny (kluc od ciel je u pirata)
      if (id === 'sidlo' && d.id.endsWith('dvere_1')) zam = 'kapitan';
      if (id === 'kasaren') zam = d.id.endsWith('dvere_3') ? 'zbrojnica' : d.id.endsWith('dvere_2') ? 'kapitan' : null;
      const k = K(b, ocu - (tw[0] ? hw : 0.12), ocu + (tw[0] ? hw : 0.12), ocv - (tw[1] ? hw : 0.12), ocv + (tw[1] ? hw : 0.12), y, y + vyska);
      const rec = { id: did, b: id, typ, u: ocu, v: ocv, pant: [pu, pv], ry, dl: w, y, vyska, k, zam, otv, smer: swing, von: [ocu + vx * 1.4, ocv + vz * 1.4], vnut: [ocu - vx * 1.4, ocv - vz * 1.4], nazov: typ === 'klietka' ? 'cela' : 'dvere', jsonId: d.id };
      if (d.pant[1] > 1.5 && !maHore) rec.typ = 'otvor';
      Z.dvere.push(rec);
      if (typ === 'klietka') {
        const dvereBod = [ocu + vx * 1.2, ocv + vz * 1.2];
        Z.klietky.push({ u: ocu - vx * 1.0, v: ocv - vz * 1.0, y, pant: [pu, pv], dvere: k, dvereBod });
      }
    }
    // 5) poklop do pivnice (len sklad: tajny tunel); ostatne poklopy nemaju pivnicu
    const pk = (j.otvory || []).find(o => o.typ === 'poklop');
    if (id === 'sklad' && pk) {
      const hl = -(j.podlahy.pivnica ?? -3), cs = j.kolizie.filter(c => c.c[1] + c.s[1] / 2 <= 0.05 && c.c[1] < -0.5);
      const [rw, rd] = j.rozmer, x0 = Math.max(-rw / 2 + 0.45, Math.min(...cs.map(c => c.c[0] - c.s[0] / 2)) + 0.45), x1 = Math.min(rw / 2 - 0.45, Math.max(...cs.map(c => c.c[0] + c.s[0] / 2)) - 0.45);   // jama nesmie vybehnut za steny budovy (schodisko von z pivnice)
      const z0 = Math.max(-rd / 2 + 0.45, Math.min(...cs.map(c => c.c[2] - c.s[2] / 2)) + 0.45), z1 = Math.min(rd / 2 - 0.45, Math.max(...cs.map(c => c.c[2] + c.s[2] / 2)) - 0.45);
      nastavJamy([...JAMY.filter(q => q.b !== 'sklad'), { b: 'sklad', x0, x1, z0, z1, hl }]);
      // podlaha nad jamou s otvorom pre poklop (pod nou sa da chodit, hore sa stoji na doskach)
      const [hx, hz] = pk.s.length === 2 ? pk.s : [pk.s[0], pk.s[1]], px0 = pk.c[0] - hx / 2, px1 = pk.c[0] + hx / 2, pz0 = pk.c[2] - hz / 2, pz1 = pk.c[2] + hz / 2;
      const doska = (a0, a1, c0, c1) => { if (a1 - a0 < 0.05 || c1 - c0 < 0.05) return; const [p, q] = naSvet(b, a0, c0), [r, s] = naSvet(b, a1, c1); K(b, Math.min(p, r), Math.max(p, r), Math.min(q, s), Math.max(q, s), y0 - 0.3, y0); };
      doska(x0, x1, z0, pz0); doska(x0, x1, pz1, z1); doska(x0, px0, pz0, pz1); doska(px1, x1, pz0, pz1);
      const [hu, hv] = naSvet(b, pk.pant[0], pk.pant[2]), [pcu, pcv] = naSvet(b, pk.c[0], pk.c[2]);
      let du = pcu - hu, dv = pcv - hv; const dl = Math.hypot(du, dv) || 1; du /= dl; dv /= dl;
      const kp = K(b, pcu - hx / 2 - 0.0, pcu + hx / 2, pcv - hz / 2, pcv + hz / 2, y0 - 0.3, y0);
      const kp2 = { ...kp, u0: Math.min(...[naSvet(b, px0, pz0)[0], naSvet(b, px1, pz1)[0]]), u1: Math.max(...[naSvet(b, px0, pz0)[0], naSvet(b, px1, pz1)[0]]), v0: Math.min(...[naSvet(b, px0, pz0)[1], naSvet(b, px1, pz1)[1]]), v1: Math.max(...[naSvet(b, px0, pz0)[1], naSvet(b, px1, pz1)[1]]) };
      Object.assign(kp, kp2);
      const sc = naSvet(b, (x0 + x1) / 2, (z0 + z1) / 2), yp = y0 - hl, spod = [pcu, pcv - 0, yp];
      Z.dvere.push({ id: 'sklad_poklop', b: id, typ: 'poklop', u: pcu, v: pcv, pant: [hu, hv], ry: Math.atan2(-dv, du), dl: hx, y: y0, vyska: 0.1, k: kp, zam: null, otv: 1, smer: [0, 0], von: [pcu, pcv], vnut: [pcu, pcv], nazov: 'poklop do pivnice', spod });
      Z.pivnica = { landing: spod, tunel: [sc[0], sc[1], yp], zatoka: [sc[0], sc[1], yp] };
      for (const p of Z.prechody) { if (p.id === 'zatoka_do_skladu') p.ciel = [sc[0], sc[1], yp]; if (p.id === 'sklad_k_zatoke') p.od = [sc[0], sc[1], yp]; }
      Z.poklopMiesto = [pcu, pcv, y0]; Z.zaPoklopom = spod;
    }
    // 6) navigacia: stred, schody a horne poschodie; dvere dostanu uzly v hlavnom cykle osada_stavby.js
    const stred = uzel(id + '_stred', cu, cv, y0);
    let hore = null;
    let predch = stred;
    (j.schody || []).filter(lezeNahor).forEach((s, i) => {
      const [u1, v1] = naSvet(b, s.od[0], s.od[2]), [u2, v2] = naSvet(b, s.do[0], s.do[2]);
      const a = uzel(id + '_sch' + i + 'a', u1, v1, y0 + s.od[1]), c = uzel(id + '_sch' + i + 'b', u2, v2, y0 + s.do[1]);
      hore = uzel(id + '_hore' + i, u2 + (u2 - u1) * 0.15, v2 + (v2 - v1) * 0.15, y0 + s.do[1]);
      hrana(predch, a, c, hore); predch = hore;
    });
    hotove.push({ id, stred, hore });
  }
  // 7) kluce na klincoch: kapitanov kluc vo vazeni pri vchode, kluce od prachare a zbrojnice v sidle
  const kl = (meno, id, kde, dx, dz) => {
    const d = Z.dvere.find(x => x.b === id && x.typ !== 'klietka' && x.jsonId?.endsWith('dvere_1')); if (!d) return;
    const b = budova(id); const [tu, tv] = [-(d.von[0] - d.u), -(d.von[1] - d.v)];
    Z.kluce.push({ meno, u: d.u + tu * 1.2 / 1.4 + dx, v: d.v + tv * 1.2 / 1.4 + dz, y: d.y, kde, nazov: { cely: 'kľúč od cieľ', zbrojnica: 'kľúč od zbrojnice', prachar: 'kľúč od prachárne', kapitan: 'kľúč od sídla' }[meno] });
    void b;
  };
  kl('kapitan', 'vazenie', 'na klinci pri vchode do stráže', 0, 0);
  kl('prachar', 'sidlo', 'na klinci pri vchode', 0.5, 0); kl('zbrojnica', 'sidlo', 'na klinci pri vchode', -0.5, 0);
  // 8) pozicie pre AI, ktore lezali v starom pôdoryse: kapitan a zbrojnica
  const sd = budova('sidlo'), ka = budova('kasaren');
  if (zmaz.has('sidlo')) { const p = naSvet(sd, 0, -1.5); Z.kapitanBod = [p[0], p[1], sd.y]; }
  if (zmaz.has('kasaren')) { const p = naSvet(ka, 5.2, 0.4); Z.zbrojnicaBod = [p[0], p[1], ka.y]; }
  // 9) podlazia, postele, truhly a stojany so zbranami podla zariadenia z O3 (rovnake miesta ako vidno v hre)
  for (const id of zmaz) {
    const b = budova(id), j = J.budovy[id], p = j.podlahy || {};
    const horne = p.plosina ?? p.poschodie ?? p.galeria ?? p.podlaha_dosky;
    if (horne && PODL) PODL[id] = [0, horne];
    const zar = ZAR[id]?.vnutri || [], ys = n => (n ? (PODL[id]?.[n] ?? 0) : 0);
    const moje = [];
    for (const [m, x, z, , o = {}] of zar) {
      const [u, v] = naSvet(b, x, z), y = b.y + ys(o.podl) + (o.y || 0);
      if (m === 'postel' || m === 'postel_modra' || m === 'postel_siva' || m === 'hojdacia_siet' || m === 'palanda') {
        for (const dy of m === 'palanda' ? [0, 0.9] : [0]) { Z.postele.push([u, v, y + dy]); moje.push(Z.postele.length - 1); Z.miesta.push({ typ: 'postel', u, v, y: y + dy, smer: [0, 1], b: id }); }
      } else if (/^truhlica/.test(m)) { Z.truhly.push([u, v, y]); Z.miesta.push({ typ: 'sklad', u, v, y, smer: [0, 1], b: id }); }
      else if (TYP_MIESTA[m]) Z.miesta.push({ typ: TYP_MIESTA[m], u, v, y, smer: [0, 1], b: id });
      else if (m === 'stojan_zbrane' && id === 'kasaren') Z.stojany.push({ u, v, y, zbran: o.zb?.[0]?.[0] || 'pistol' });
    }
    if (id === 'kasaren') Z.kasarenPostele = moje;
    const dm = Z.domy.find(d => d.id === id); if (dm) dm.postele = moje.slice(0, 4);
  }
  return hotove;
}
void BUDOVY;
