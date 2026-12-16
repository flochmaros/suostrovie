// CIERNY ZUB v2 - STAVBY OSADY (sive kvadre = nahradne modely, kolizie, dvere, cesty, data pre AI).
// Volane z pevnost_plan.js: postavOsadu(zona) vrati zonu 'pevnost'. Ziadne Three.js.
//
// Kazda budova je z "sivych kvadrov" rovnakych rozmerov ako budova v Blenderi (O2). Ked sa objavi modely/osada/budovy.glb a budovy.json,
// pevnost.js sivy model budovy nahradi (kolizie a dvere zostavaju z tohto plánu, kym budovy.json neurci inak).
// Vsetko sa pise v LOKALNYCH suradniciach budovy (x = doprava, z = dopredu, y = nad podlahou) a premiena sa na suradnice zony (u, v, y).
import { BUDOVY, CESTY, JAMY, PADY, TY, PRISTAV_Y, budova, naSvet, rectSvet, terenOsady, KANAL } from './osada_teren.js';

export const OY = TY + 5.0;                                  // ochodza hradieb citadely
export const LOD = { u: 24, v: 0 };                          // kotviaca pirátska lod (provou na zapad)
export const MOLO = { u: 38, v0: -20, v1: 20 };              // nabrezie: zapadna hrana x = 38, tiahne sa po z -20..20

const SIVA = [0x8d8c86, 0x84837d, 0x95948e, 0x7c7b77], TMAVA = [0x6f6e6a, 0x66655f], PODLAHA = [0x77766f, 0x6e6d67], STRECHA = [0x5f5e5b, 0x68675f];
const KAMEN = [0x5c5750, 0x534f49, 0x655f58];
let s0 = 4242;
const rnd = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647);
const vyber = p => p[Math.floor(rnd() * p.length)];
const T = 0.4;                                               // hrubka bezneho muru
const KLUCE = { cely: 'kluc od ciel', zbrojnica: 'kluc od zbrojnice', prachar: 'kluc od prachárne', kapitan: 'kluc od sidla' };

import { zModelu } from './osada_z_modelu.js';
import { distUsecka } from './pomoc.js';

export function postavOsadu(zona, J = null, ZAR = {}, PODL = {}) {
  s0 = 4242;
  const Z = zona('pevnost', 'cierny_zub', 0, 0, 0);
  Z.dosah = 340;
  Object.assign(Z, { klietky: [], postele: [], truhly: [], ukryty: [], dela: [], stojany: [], dvere: [], budovy: [], miesta: [], uzly: new Map(), hrany: [], prechody: [], kluce: [], domy: [], nab: [], lodKolizie: [] });
  const DVERE = Z.dvere;

  // ------------------------------------------------------------ pomocnik pre jednu budovu
  const stavba = B => {
    const y0 = B.y, c = (a, b, v = 0) => a + b * v;
    const L = {
      B, y0,
      p: (lx, lz) => naSvet(B, lx, lz),
      r: (x0, x1, z0, z1) => rectSvet(B, x0, x1, z0, z1),
      // kolizia v lokalnych suradniciach (y relativne k podlahe)
      k(x0, x1, z0, z1, ya, yb, ex) { const [u0, u1, v0, v1] = rectSvet(B, x0, x1, z0, z1); return Z.k(u0, u1, v0, v1, y0 + ya, y0 + yb, ex); },
      box(x0, x1, z0, z1, ya, yb, f = vyber(SIVA), m = 'blok') { const [u0, u1, v0, v1] = rectSvet(B, x0, x1, z0, z1); Z.box(m, u0, u1, v0, v1, y0 + ya, y0 + yb, f); },
      tvrd(x0, x1, z0, z1, ya, yb, f = vyber(SIVA)) { L.k(x0, x1, z0, z1, ya, yb); L.box(x0, x1, z0, z1, ya, yb, f); },
      // schody po lokalnej osi: smer = '+x' | '-x' | '+z' | '-z' (kam stupaju), vyska od ya po yb
      schody(x0, x1, z0, z1, ya, yb, smer) {
        const [u0, u1, v0, v1] = rectSvet(B, x0, x1, z0, z1);
        const [dx, dz] = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[smer];
        const [a0, b0] = naSvet(B, 0, 0), [a1, b1] = naSvet(B, dx, dz), du = a1 - a0, dv = b1 - b0;
        const os = Math.abs(du) > 0.5 ? 'u' : 'v', hore = (os === 'u' ? du : dv) > 0;
        const a = hore ? y0 + ya : y0 + yb, b = hore ? y0 + yb : y0 + ya;
        Z.schody(u0, u1, v0, v1, y0 + Math.min(ya, yb) - 0.3, a, b, os, SIVA, 0.5);
      },
      // vodorovna doska (podlaha poschodia, strecha) s dierami
      doska(x0, x1, z0, z1, y, diery = [], hr = 0.35, f = PODLAHA) {
        let casti = [[x0, x1, z0, z1]];
        for (const [h0, h1, g0, g1] of diery) {
          const n = [];
          for (const [a0, a1, b0, b1] of casti) {
            if (h1 <= a0 || h0 >= a1 || g1 <= b0 || g0 >= b1) { n.push([a0, a1, b0, b1]); continue; }
            if (h0 > a0) n.push([a0, h0, b0, b1]); if (h1 < a1) n.push([h1, a1, b0, b1]);
            const m0 = Math.max(h0, a0), m1 = Math.min(h1, a1);
            if (g0 > b0) n.push([m0, m1, b0, g0]); if (g1 < b1) n.push([m0, m1, g1, b1]);
          }
          casti = n;
        }
        for (const [a0, a1, b0, b1] of casti) { L.k(a0, a1, b0, b1, y - hr, y); L.box(a0, a1, b0, b1, y - hr, y, vyber(f)); }
      },
    };
    Z.tag = B.id;
    return L;
  };

  // dvere / otvor v stene: spec { s: '+z|-z|+x|-x', p (stred na osi steny), sir, v (vyska), meno, zam: kluc | null, typ, k: +1/-1 (strana, na ktoru sa otvara), pant: 'lo'|'hi', uroven }
  // stena = obdlznik (x0,x1,z0,z1) v lokalnych suradniciach s dverami; vyska od ya po yb
  function stena(L, x0, x1, z0, z1, ya, yb, dvere = [], f = SIVA) {
    for (const d of dvere) d.v ??= 2.2;
    const poX = (x1 - x0) >= (z1 - z0), a0 = poX ? x0 : z0, a1 = poX ? x1 : z1, w0 = poX ? z0 : x0, w1 = poX ? z1 : x1;
    const pas = (p, q, y1, y2, farba) => { if (q - p < 0.02 || y2 - y1 < 0.02) return; poX ? L.tvrd(p, q, w0, w1, y1, y2, vyber(farba)) : L.tvrd(w0, w1, p, q, y1, y2, vyber(farba)); };
    const ds = dvere.filter(d => d.uroven !== 2).sort((a, b) => a.p - b.p), hore = dvere.filter(d => d.uroven === 2).sort((a, b) => a.p - b.p);
    // spodna vrstva (po dvere); ak su aj horne otvory, stena sa deli pri y = vrstva2
    const prechod = (zoznam, y1, y2) => {
      let cur = a0;
      for (const d of zoznam) {
        const lo = d.p - d.sir / 2, hi = d.p + d.sir / 2;
        pas(cur, lo, y1, y2, f); pas(lo, hi, y1 + d.v, y2, f); cur = hi;
        otvor(L, d, poX, lo, hi, w0, w1, y1);
      }
      pas(cur, a1, y1, y2, f);
    };
    if (!hore.length) prechod(ds, ya, yb);
    else { const ys = hore[0].y1 ?? ((ya + yb) / 2); prechod(ds, ya, ys); prechod(hore, ys, yb); }
  }
  // zaznam dveri (kolizia otvoru + data pre osada_dvere.js)
  function otvor(L, d, poX, lo, hi, w0, w1, y1) {
    const B = L.B, zc = (w0 + w1) / 2, k = d.k ?? (zc === 0 ? 1 : zc > 0 ? -1 : 1), meno = d.meno || ('d' + DVERE.length);
    const id = B.id + '_' + meno, vv = d.v ?? 2.2, sir = hi - lo;
    // kolizny kvader otvoru (vypne sa pri otvoreni)
    const kk = d.typ === 'otvor' ? null : poX ? L.k(lo, hi, zc - 0.12, zc + 0.12, y1, y1 + vv) : L.k(zc - 0.12, zc + 0.12, lo, hi, y1, y1 + vv);
    const hiPant = d.pant === 'hi', h0 = hiPant ? hi : lo;
    const [hu, hv] = poX ? L.p(h0, zc) : L.p(zc, h0), [fu, fv] = poX ? L.p(hiPant ? lo : hi, zc) : L.p(zc, hiPant ? lo : hi);
    const ry = Math.atan2(-(fv - hv), fu - hu);                                   // smer dveri v zavretom stave (os x modelu)
    const nL = poX ? [0, k] : [k, 0], [n0u, n0v] = L.p(0, 0), [n1u, n1v] = L.p(nL[0], nL[1]), nu = n1u - n0u, nv = n1v - n0v;
    // na ktoru stranu sa dvere otvaraju: sucin smeru listu po otoceni s normalou
    const s = Math.cos(ry + Math.PI / 2) * nu - Math.sin(ry + Math.PI / 2) * nv > 0 ? 1 : -1;
    const [cu, cv] = poX ? L.p((lo + hi) / 2, zc) : L.p(zc, (lo + hi) / 2);
    const von = [cu - nu * 1.3, cv - nv * 1.3], vnut = [cu + nu * 1.3, cv + nv * 1.3];     // kam sa dvere otvaraju = "vnutri"
    DVERE.push({ id, b: B.id, typ: d.typ || 'dvere', u: cu, v: cv, pant: [hu, hv], ry, dl: sir, y: y1 + L.y0, vyska: vv, k: kk, zam: d.zam || null, otv: s, smer: [nu, nv], von, vnut, nazov: d.nazov });
    return id;
  }

  // obvod (4 steny) + strecha: o = { dvere: [...], vyska, strecha: true, f, hrubka }
  const obvod = (L, o = {}) => {
    const { w, d } = L.B, t = o.hrubka ?? T, H = o.vyska ?? 3.0, hw = w / 2, hd = d / 2, ds = o.dvere || [];
    const na = s => ds.filter(x => x.s === s);
    stena(L, -hw, hw, hd - t, hd, 0, H, na('+z'), o.f); stena(L, -hw, hw, -hd, -hd + t, 0, H, na('-z'), o.f);
    stena(L, -hw, -hw + t, -hd + t, hd - t, 0, H, na('-x'), o.f); stena(L, hw - t, hw, -hd + t, hd - t, 0, H, na('+x'), o.f);
    if (o.strecha !== false) { L.tvrd(-hw - 0.2, hw + 0.2, -hd - 0.2, hd + 0.2, H, H + 0.35, vyber(STRECHA)); }
    return { hw, hd, t, H };
  };

  // miesto cinnosti pre AI (lokalne suradnice budovy): typ, x, z, ya = vyska, smer = kam sa pozera (lokalny vektor)
  const miesto = (L, typ, x, z, ya = 0, sx = 0, sz = 1) => {
    const [u, v] = L.p(x, z), [a0, b0] = L.p(0, 0), [a1, b1] = L.p(sx, sz);
    Z.miesta.push({ typ, u, v, y: L.y0 + ya, smer: [a1 - a0, b1 - b0], b: L.B.id });
  };
  const postel = (L, x, z, ya = 0, ry = 0, sx = 0, sz = 1) => {
    const [u, v] = L.p(x, z), r = L.B.rot;
    Z.nab.push(['postel', u, v, L.y0 + ya, ry + r]); Z.k(u - 0.5, u + 0.5, v - 0.55, v + 0.55, L.y0 + ya, L.y0 + ya + 0.55);
    Z.postele.push([u, v, L.y0 + ya]); miesto(L, 'postel', x, z, ya, sx, sz);
    return Z.postele.length - 1;
  };
  const vec = (L, m, x, z, ya = 0, ry = 0, r = 0.5, h = 1) => { const [u, v] = L.p(x, z); Z.nab.push([m, u, v, L.y0 + ya, ry + L.B.rot]); if (r) Z.k(u - r, u + r, v - r, v + r, L.y0 + ya, L.y0 + ya + h); return [u, v, L.y0 + ya]; };
  const svetlo = (L, x, z, ya, r = 9, typ = 'lampas') => { const [u, v] = L.p(x, z); Z.luc(u, v, L.y0 + ya, r, typ); };
  const bodB = (L, x, z, ya = 0) => { const [u, v] = L.p(x, z); return [u, v, L.y0 + ya]; };
  const kluc = (L, meno, x, z, ya, kde) => { const [u, v] = L.p(x, z); Z.kluce.push({ meno, u, v, y: L.y0 + ya, kde, nazov: KLUCE[meno] }); };
  const dom = (id, obyv, postele) => Z.domy.push({ id, obyvatelia: obyv, postele });
  const uzel = (meno, u, v, y) => { Z.uzly.set(meno, [u, v, y]); return meno; };
  const hrana = (...mena) => { for (let i = 1; i < mena.length; i++) Z.hrany.push([mena[i - 1], mena[i]]); };
  const lok = (L, meno, x, z, ya = 0) => { const [u, v] = L.p(x, z); return uzel(meno, u, v, L.y0 + ya); };

  // poschodie: doska, schody, uzly. o = { H, schody: [x0,x1,z0,z1,smer], doska: [x0,x1,z0,z1] }
  const poschodie = (L, o) => {
    const [sx0, sx1, sz0, sz1, smer] = o.schody;
    L.schody(sx0, sx1, sz0, sz1, 0, o.H, smer);
    L.doska(...o.doska, o.H, [[sx0, sx1, sz0, sz1]]);
  };

  // =============================================================== 1. BATERIA (severny vybezok vjazdu)
  { const B = budova('bateria'), L = stavba(B);
    // plosina je pad terenu; parapet vpredu a po bokoch, kryt na munici vzadu
    L.tvrd(-9, 9, 4.6, 5.0, 0, 1.2, vyber(KAMEN)); L.tvrd(-9, -8.6, -5, 4.6, 0, 1.2, vyber(KAMEN)); L.tvrd(8.6, 9, -5, 4.6, 0, 1.2, vyber(KAMEN));
    // kryt: x -8..-3, z -4.6..-1.4, dvere na +z
    stena(L, -8, -3, -1.8, -1.4, 0, 2.6, [{ s: '+z', p: -5.5, sir: 1.1, meno: 'kryt', nazov: 'kryt munície' }]); stena(L, -8, -3, -4.6, -4.2, 0, 2.6); stena(L, -8, -7.6, -4.2, -1.8, 0, 2.6); stena(L, -3.4, -3, -4.2, -1.8, 0, 2.6);
    L.tvrd(-8.2, -2.8, -4.8, -1.2, 2.6, 2.95, vyber(STRECHA));
    [-6.4, -2.2, 2.2, 6.4].forEach(x => { const [u, v] = L.p(x, 3.3); Z.dela.push([u, v, B.y, B.rot]); Z.k(u - 0.5, u + 0.5, v - 0.6, v + 0.6, B.y, B.y + 0.9); });
    vec(L, 'debna', -5.8, -2.4, 0, 0.3, 0.45, 0.9); vec(L, 'sud', -4.4, -3.2, 0, 0, 0.4, 1.1);
    miesto(L, 'sklad', -5.5, -2.8); miesto(L, 'straz', 0, 2, 0, 0, 1); miesto(L, 'straz', -8, 2, 0, 0, 1);
    svetlo(L, 0, 4.2, 1.5, 11); svetlo(L, -5.5, -1.0, 2, 6);
    lok(L, 'bat_a', 0, -1.5); lok(L, 'bat_b', -5.5, -1.0); lok(L, 'bat_c', 5, 2);
    hrana('bat_a', 'bat_b'); hrana('bat_a', 'bat_c');
  }

  // =============================================================== 2. VEZICKA pri vjazde (juzny vybezok)
  { const B = budova('vezicka'), L = stavba(B), H = 4.4;
    obvod(L, { dvere: [{ s: '+z', p: 0, sir: 1.1, meno: 'dvere' }], vyska: H, strecha: false, hrubka: 0.5 });
    L.doska(-2.5, 2.5, -2.5, 2.5, H, [], 0.4, STRECHA);
    // parapet na streche, otvor pre schody na strane +x (z = -2.5..-1.0)
    L.tvrd(-2.5, 2.5, 2.1, 2.5, H, H + 1.0, vyber(KAMEN)); L.tvrd(-2.5, 2.5, -2.5, -2.1, H, H + 1.0, vyber(KAMEN)); L.tvrd(-2.5, -2.1, -2.1, 2.1, H, H + 1.0, vyber(KAMEN)); L.tvrd(2.1, 2.5, -0.6, 2.1, H, H + 1.0, vyber(KAMEN));
    L.schody(2.5, 3.5, -2.5, 6.3, 0, H, '-z');                                      // vonkajsie schody po boku
    const [mu, mv] = L.p(-1.2, -1.2); Z.d('kol', mu, mv, B.y + H + 2.4, 0, 0.18, 4.8, 0.18, 0x4e3a26); Z.luc(mu, mv, B.y + H + 4.9, 20, 'lampas');
    miesto(L, 'straz', 0, 0, H, 0, 1); lok(L, 'vez_dole', 0, 3.4); lok(L, 'vez_vnut', 0, 0); lok(L, 'vez_sch0', 3, 6.0); lok(L, 'vez_sch1', 3, -2.0, H - 0.1); lok(L, 'vez_hore', 0, 0.5, H);
    hrana('vez_dole', 'vez_vnut'); hrana('vez_dole', 'vez_sch0', 'vez_sch1', 'vez_hore');
  }

  // =============================================================== 3. MOLO + ZERIAV (vychodny breh zatoky)
  const kolizieLode = Z.lodKolizie;
  { Z.tag = 'molo';
    const y = PRISTAV_Y;
    Z.box('blok', 37.6, 46, -20, 20, -7, y, 0x77736a);                              // kamenne nabrezie (zvisla stena do vody)
    Z.box('blok', 37.6, 46, -20, 20, y - 0.2, y + 0.05, vyber(SIVA));
    for (const sg of [-1, 1]) Z.molo(13, 38, sg * 7 - 1.5, sg * 7 + 1.5, y, { dno: -6.8 });     // dve drevene mola 25 x 3
    Z.k(22.4, 24.6, -5.8, -2.3, 1.2, 1.74);                                         // lavka z mola na lod
    Z.box('doska', 22.4, 24.6, -5.8, -2.3, 1.45, 1.74, 0x7a5a3e);
    for (const [u, v] of [[LOD.u - 5.5, -5.9], [LOD.u + 5.5, 5.9], [LOD.u + 5.5, -5.9], [LOD.u - 5.5, 5.9]]) { Z.d('kol', u, v, y + 0.4, 0, 0.3, 0.8, 0.3, 0x4a311c); }
    Z.svetlo('lampas', 40, -16, y, -Math.PI / 2, 12); Z.svetlo('lampas', 40, 16, y, -Math.PI / 2, 12); Z.svetlo('lampas', 14, -8.8, y, 0, 9); Z.svetlo('lampas', 14, 8.8, y, 0, 9);
    for (let x = 38; x >= 14; x -= 2.9) for (const sg of [-1, 1]) kolizieLode.push([x - 1, sg * 7, 2.3]);
    for (let z = -20; z <= 20; z += 3) kolizieLode.push([37.2, z, 2.6]);
    for (let u = LOD.u - 7; u <= LOD.u + 7.1; u += 2.8) kolizieLode.push([u, LOD.v, 2.7, true]);
    // žeriav: stlp v (41.5, -12), rameno sa otaca (kresli osada_dvere.js)
    const zu = 41.5, zv = -12;
    Z.k(zu - 0.5, zu + 0.5, zv - 0.5, zv + 0.5, y, y + 8); Z.d('kol', zu, zv, y + 4, 0, 0.8, 8, 0.8, 0x6a5a48);
    Z.zeriav = { u: zu, v: zv, y: y + 8, dlzka: 7, rumpal: [zu - 1.6, zv + 1.2, y], rameno: 0 };
    Z.k(zu - 1.2, zu - 0.2, zv + 0.8, zv + 1.7, y, y + 1.1); Z.d('debna', zu - 0.7, zv + 1.25, y, 0, 1, 1.1, 1, 0x7a5a3e);       // rumpal (kolo na hriadeli)
    // sklady a ryby na nabrezi
    Z.vec('sudl', 43.5, -16, y, 0.3, 0.43, 1.1); Z.vec('sudl', 44.6, -15, y, 1.1, 0.43, 1.1); Z.vec('debna', 43.8, 12, y, 0.2, 0.5, 1); Z.vec('debna', 43.8, 13.2, y, 0.4, 0.5, 1);
    Z.miesta.push({ typ: 'molo_ryby', u: 36, v: -10, y, smer: [-1, 0], b: 'molo' }, { typ: 'molo_ryby', u: 36, v: 12, y, smer: [-1, 0], b: 'molo' }, { typ: 'molo_ryby', u: 30, v: 7.4, y, smer: [0, -1], b: 'molo' },
      { typ: 'oprava', u: 40, v: 4, y, smer: [-1, 0], b: 'molo' }, { typ: 'straz', u: 15, v: -7, y, smer: [-1, 0], b: 'molo' }, { typ: 'straz', u: 15, v: 7, y, smer: [-1, 0], b: 'molo' });
    uzel('m_n', 42, -16, y); uzel('m_s', 42, 16, y); uzel('m_st', 42, 0, y); uzel('mn1', 34, -7, y); uzel('mn2', 24, -7, y); uzel('mn3', 15, -7, y); uzel('ms1', 34, 7, y); uzel('ms2', 24, 7, y); uzel('ms3', 15, 7, y);
    uzel('lod_most', LOD.u, -5.3, y); uzel('lod_palub', LOD.u, -1.4, 1.66); uzel('lod_stred', LOD.u, 0, 1.66);
    hrana('m_n', 'm_st', 'm_s'); hrana('m_st', 'mn1', 'mn2', 'mn3'); hrana('m_st', 'ms1', 'ms2', 'ms3'); hrana('mn2', 'lod_most', 'lod_palub', 'lod_stred');
  }

  // =============================================================== 4. SKLAD KORISTI (+ pivnica s poklopom a tajnou chodbou)
  { const B = budova('sklad'), L = stavba(B), jm = JAMY.find(j => j.b === 'sklad'), H = 4.6;
    // obvod: velke vrata vpredu (+z), bocne dvere na -x strane
    obvod(L, { dvere: [{ s: '+z', p: 0, sir: 1.9, v: 2.6, meno: 'vrata', typ: 'vrata' }, { s: '+x', p: 2.5, sir: 1.1, meno: 'bok' }], vyska: H, hrubka: 0.5 });
    // podlaha nad pivnicou s poklopom (x 3.0..4.2, z -0.6..0.6)
    const hatch = [3.0, 4.2, -0.6, 0.6];
    L.doska(-7.5, 7.5, -4.5, 4.5, 0, [hatch], 0.4, PODLAHA);
    const poklop = L.k(...hatch, -0.4, 0);                                          // zatvoreny poklop = pevna plocha (vypne sa pri otvoreni)
    const [pu, pv] = L.p(3.6, 0);
    DVERE.push({ id: 'sklad_poklop', b: 'sklad', typ: 'poklop', u: pu, v: pv, pant: L.p(3.0, 0), ry: B.rot, dl: 1.2, y: B.y, vyska: 0.1, k: poklop, zam: null, otv: 1, smer: [0, 0], von: [pu, pv], vnut: [pu, pv], nazov: 'poklop do pivnice', spod: [pu, pv, B.y - jm.hl] });
    // steny pivnice (pod podlahou), tunel na zapadnej a severnej strane
    const hl = jm.hl;
    L.k(jm.x0 - 0.5, jm.x0, jm.z0 - 0.5, jm.z1 + 0.5, -hl - 0.4, -0.4); L.k(jm.x1, jm.x1 + 0.5, jm.z0 - 0.5, jm.z1 + 0.5, -hl - 0.4, -0.4);
    L.k(jm.x0, jm.x1, jm.z0 - 0.5, jm.z0, -hl - 0.4, -0.4); L.k(jm.x0, jm.x1, jm.z1, jm.z1 + 0.5, -hl - 0.4, -0.4);
    // dvere chodby v pivnici: zapadna stena (x = -5.5) -> tunel k Paseracke jaskyni; severna (z = -3.5) -> pasericka zatoka
    const sj = bodB(L, 3.6, 0, -hl);
    Z.pivnica = { landing: sj, tunel: bodB(L, -4.7, 0, -hl), zatoka: bodB(L, 0, -2.8, -hl) };
    Z.vec('sud', -4.2, -2.6, B.y - hl, 0.2, 0.4, 1.1); Z.vec('debna', -2.4, 2.4, B.y - hl, 0.1, 0.5, 1); Z.vec('debna', -3.6, 2.6, B.y - hl, 0.4, 0.5, 1);
    L.box(jm.x0 - 0.1, jm.x0 + 0.05, -1.2, 1.2, -hl, -hl + 2.6, 0x4a4036);               // zapadne dvere chodby (vizual)
    L.box(-1.2, 1.2, jm.z0 - 0.1, jm.z0 + 0.05, -hl, -hl + 2.6, 0x4a4036);
    Z.luc(...L.p(-1, 0), B.y - hl + 2.2, 7, 'lampas');
    // zariadenie skladu: regaly a debny (hlavne miesta pre pracu a koristi)
    for (const [x, z] of [[-6.5, -3.6], [-6.5, 3.4], [6.2, -3.6]]) { vec(L, 'truhla', x, z, 0, 0, 0.55, 0.7); Z.truhly.push(bodB(L, x, z)); }
    vec(L, 'debna', -5.5, 0, 0, 0.2, 0.5, 1); vec(L, 'sudl', -3.5, -3.6, 0, 0, 0.43, 1.1); vec(L, 'sudl', 3.5, 3.4, 0, 0, 0.43, 1.1);
    miesto(L, 'sklad', -5.2, 2.6); miesto(L, 'sklad', 0, -3.4, 0, 0, 1); miesto(L, 'sklad', 5, 2.5);
    Z.ukryty.push(bodB(L, -5.5, -2.8));
    svetlo(L, -4, 0, 3.2, 10); svetlo(L, 4, 0, 3.2, 10);
    Z.poklopMiesto = Z.pivnica.tunel; Z.zaPoklopom = Z.pivnica.landing;
    lok(L, 'sk_von', 0, 6.2); lok(L, 'sk_vnut', 0, 3.2); lok(L, 'sk_stred', 0, 0); lok(L, 'sk_zad', -5, 2); lok(L, 'sk_bok', 4.5, -2);
    hrana('sk_von', 'sk_vnut', 'sk_stred', 'sk_zad'); hrana('sk_stred', 'sk_bok');
  }

  // =============================================================== 5. TESAREN + vytahovacia plaz (juh)
  { const B = budova('tesaren'), L = stavba(B), H = 3.6, hw = 6, hd = 4;
    L.tvrd(-hw, hw, -hd, -hd + T, 0, H, vyber(SIVA)); L.tvrd(-hw, -hw + T, -hd + T, hd, 0, H, vyber(SIVA)); L.tvrd(hw - T, hw, -hd + T, hd, 0, H, vyber(SIVA));       // 3 steny, predok otvoreny
    L.tvrd(-hw - 0.3, hw + 0.3, -hd - 0.3, hd + 0.3, H, H + 0.35, vyber(STRECHA));
    vec(L, 'debna', -4.5, -2.6, 0, 0.3, 0.5, 1); vec(L, 'debna', -3.4, -2.8, 0, 0.1, 0.5, 1); vec(L, 'sudl', 4.6, -2.8, 0, 0, 0.43, 1.1); vec(L, 'stol', 0, -3.0, 0, 0, 0.9, 0.9);
    miesto(L, 'oprava', -2, 1); miesto(L, 'oprava', 2, 1); miesto(L, 'oprava', 0, -1.2); miesto(L, 'sklad', -4.2, -1.6);
    lok(L, 'te_von', 0, 5.6); lok(L, 'te_vnut', 0, 0.5); hrana('te_von', 'te_vnut');
    svetlo(L, -4, 2.6, 2.2, 8);
    // lod na boku na plazi (nepatri do kolizii)
    const [bu, bv] = L.p(10.5, 2); Z.d('trup', bu, bv, B.y - 0.2, B.rot + 0.3, 4.2, 2.6, 11, 0x4d4a42, 0, 0.3);
  }

  // =============================================================== 6. NAMESTIE SO STUDNOU
  { const B = budova('studna'), L = stavba(B);
    for (let x = -9; x <= 9; x += 2) for (let z = -9; z <= 9; z += 2) { const [u, v] = L.p(x, z); if ((x * x + z * z) < 1.4) continue; Z.d('blok', u, v, B.y - 0.08, 0, 1.96, 0.16, 1.96, vyber(TMAVA)); }
    const [wu, wv] = L.p(0, 0); Z.d('studna', wu, wv, B.y, 0); Z.k(wu - 1.35, wu + 1.35, wv - 1.35, wv + 1.35, B.y, B.y + 1.0);
    Z.k(wu - 1.15, wu - 0.95, wv - 0.2, wv + 0.2, B.y + 1, B.y + 2.9); Z.k(wu + 0.95, wu + 1.15, wv - 0.2, wv + 0.2, B.y + 1, B.y + 2.9);
    for (const [x, z, ry] of [[-3.5, -3.6, 0], [3.5, -3.6, 0], [-3.5, 3.6, Math.PI], [3.5, 3.6, Math.PI]]) vec(L, 'lavica', x, z, 0, ry, 0.45, 0.5);
    vec(L, 'ohnisko', 6.4, -6.6, 0, 0, 1.1, 0.5); svetlo(L, 6.4, -6.6, 1, 14, 'ohen'); miesto(L, 'ohen', 6.4, -4.6, 0, 0, -1); miesto(L, 'ohen', 4.4, -6.6, 0, 1, 0); miesto(L, 'ohen', 8.4, -6.6, 0, -1, 0);
    vec(L, 'stol', -6.4, 6.0, 0, 0, 0.9, 0.9); Z.miesta.push({ typ: 'kocky', u: wu - 6.4, v: wv + 6, y: B.y, smer: [0, -1], b: 'studna' });
    svetlo(L, -8.5, -8.5, 3, 12); svetlo(L, 8.5, 8.5, 3, 12); svetlo(L, -8.5, 8.5, 3, 12);
    Z.studna = [wu, wv, B.y];
    lok(L, 'nam_stred', 0, 3); lok(L, 'nam_s', 0, 9.5); lok(L, 'nam_z', -9.5, 0); lok(L, 'nam_v', 9.5, 0); lok(L, 'nam_sv', 0, -9.5); lok(L, 'nam_ohen', 6, -4);
    hrana('nam_stred', 'nam_s'); hrana('nam_stred', 'nam_z'); hrana('nam_stred', 'nam_v'); hrana('nam_stred', 'nam_sv'); hrana('nam_sv', 'nam_ohen'); hrana('nam_ohen', 'nam_v');
    Z.pristavMiesta = { obchodnik: bodB(L, -7.5, -3.5), nastenka: bodB(L, -9, 4), ohnisko: bodB(L, 5.2, -5.8) };
    Z.d('stol', ...bodB(L, -7.5, -3.5).slice(0, 2), B.y, 0, 1, 1, 1); Z.nab.push(['stan', ...L.p(-7.8, -5.5), B.y, B.rot]);
  }

  // =============================================================== 7. KRCMA (stara colnica, 2 podlazia)
  { const B = budova('krcma'), L = stavba(B), H1 = 3.4, H = 6.7;
    obvod(L, { dvere: [{ s: '+z', p: -3.5, sir: 1.4, meno: 'hlavne', nazov: 'krčma' }, { s: '-z', p: 4, sir: 1.1, meno: 'zadne' }, { s: '+z', p: 3.6, sir: 1.2, meno: 'hore', uroven: 2, y1: H1, v: 2.2, typ: 'otvor' }], vyska: H, hrubka: 0.45 });
    const sch = [5.5, 6.5, -2.2, 4.6, '-z'];
    L.schody(sch[0], sch[1], sch[2], sch[3], 0, H1, '-z');
    L.doska(-7, 7, -5, 5, H1, [[sch[0], sch[1], sch[2], sch[3]]], 0.4, PODLAHA);
    L.tvrd(-0.2, 0.2, -5, 5, H1, H1 + 2.9, vyber(SIVA));                           // priecka na poschodi (dvere nizsie)
    // vycap
    L.tvrd(-6.3, -1.2, -4.5, -3.8, 0, 1.1, vyber(KAMEN)); vec(L, 'sud', -6.4, -3.1, 0, 0, 0.43, 1.1); vec(L, 'sud', -5.3, -3.1, 0, 0, 0.43, 1.1);
    for (const [x, z] of [[2.5, 1.5], [-2.2, 1.5], [2.5, -2.4]]) { vec(L, 'stol', x, z, 0, 0, 0.9, 0.9); miesto(L, 'krcma', x - 0.2, z + 0.9, 0, 0, -1); miesto(L, 'kocky', x + 0.4, z - 0.9, 0, 0, 1); }
    miesto(L, 'krcma', -1, -2.8, 0, 0, -1); miesto(L, 'kuchyna', 5.6, -4, 0, 0, 1); miesto(L, 'kuchyna', 3.8, -4.3, 0, 0, 1);
    Z.ukryty.push(bodB(L, -3.5, -3.0));
    const b1 = postel(L, -5.5, -3.2, H1), b2 = postel(L, -3.2, -3.2, H1), b3 = postel(L, 2.5, -3.2, H1), b4 = postel(L, 5.0, -3.2, H1);
    dom('krcma', ['krcmar'], [b1, b2, b3, b4]);
    Z.pristavMiesta.krcmar = bodB(L, -3.5, -2.6);
    svetlo(L, -3, 0, 3, 11); svetlo(L, 3, 0, 3, 11); svetlo(L, -3.5, 0, H1 + 2.6, 9); svetlo(L, 3.5, 0, H1 + 2.6, 9);
    lok(L, 'kr_von', -3.5, 7.4); lok(L, 'kr_vnut', -3.5, 3.5); lok(L, 'kr_stred', 0, 1); lok(L, 'kr_vycap', -3, -2.4); lok(L, 'kr_zadvon', 4, -7); lok(L, 'kr_zad', 4, -3.5);
    lok(L, 'kr_sch0', 6.0, 4.0); lok(L, 'kr_sch1', 6.0, -2.0, H1 - 0.1); lok(L, 'kr_hore', 3.5, -0.5, H1); lok(L, 'kr_hore2', -3.5, -1.0, H1);
    hrana('kr_von', 'kr_vnut', 'kr_stred', 'kr_vycap'); hrana('kr_stred', 'kr_sch0', 'kr_sch1', 'kr_hore', 'kr_hore2'); hrana('kr_stred', 'kr_zad', 'kr_zadvon');
  }

  // =============================================================== 8. KOVACSTVO (jedna strana otvorena)
  { const B = budova('kovacstvo'), L = stavba(B), H = 3.4, hw = 4, hd = 3.5;
    L.tvrd(-hw, hw, -hd, -hd + T, 0, H, vyber(SIVA)); L.tvrd(-hw, -hw + T, -hd + T, hd, 0, H, vyber(SIVA)); L.tvrd(hw - T, hw, -hd + T, hd - 1.5, 0, H, vyber(SIVA));
    L.tvrd(-hw - 0.3, hw + 0.3, -hd - 0.3, hd + 0.3, H, H + 0.35, vyber(STRECHA));
    L.tvrd(2.2, 3.6, -3.1, -1.9, 0, 5.2, vyber(KAMEN));                            // vyhen s komínom
    vec(L, 'zelezo', -1.5, -2.6, 0, 0, 0.6, 0.6); vec(L, 'debna', -3.2, -2.4, 0, 0.4, 0.5, 1); vec(L, 'sudl', -3.2, 0.8, 0, 0, 0.43, 1.1);
    miesto(L, 'oprava', 0.3, -1.4, 0, 0, -1); miesto(L, 'oprava', 2, 0.5, 0, 1, -1);
    svetlo(L, 2.9, -1.2, 1.2, 9, 'ohen'); svetlo(L, -2, 2.4, 2.6, 8);
    lok(L, 'ko_von', 0, 5.2); lok(L, 'ko_vnut', 0, 1); hrana('ko_von', 'ko_vnut');
  }

  // =============================================================== 9. DOMY PIRATOV x5
  const domOpis = {
    dom_1: { loft: true }, dom_2: { loft: true }, dom_3: {}, dom_4: { zam: true }, dom_5: {},
  };
  for (const id of ['dom_1', 'dom_2', 'dom_3', 'dom_4', 'dom_5']) {
    const B = budova(id), L = stavba(B), o = domOpis[id], H1 = 2.4, H = o.loft ? 4.8 : 3.0;
    obvod(L, { dvere: [{ s: '+z', p: 0.8, sir: 1.2, meno: 'dvere', zam: o.zam ? 'kapitan' : null, nazov: 'dom' }], vyska: H });
    const be = [];
    if (o.loft) {
      L.schody(-3.6, -2.6, -1.6, 3.0, 0, H1, '-z');
      L.doska(-3.6, 3.6, -2.6, 2.6, H1, [[-3.6, -2.6, -1.6, 3.0]], 0.3, PODLAHA);
      be.push(postel(L, 1.4, -1.9, H1, 0, 0, 1), postel(L, 2.8, -1.9, H1, 0, 0, 1));
      be.push(postel(L, 2.4, 0.2, 0, 0, 0, 1));
    } else { be.push(postel(L, 2.6, -1.9, 0, 0, 0, 1), postel(L, 1.2, -1.9, 0, 0, 0, 1)); }
    vec(L, 'stol', -1.4, -1.8, 0, 0, 0.9, 0.9); vec(L, 'truhla', -3.0, -2.0, 0, 0, 0.55, 0.7); Z.truhly.push(bodB(L, -3.0, -2.0));
    vec(L, 'ohnisko', -3.1, 1.2, 0, 0, 0.6, 0.45);
    miesto(L, 'sklad', -2.4, -1.4, 0, 0, -1); miesto(L, 'ohen', -2.2, 1.2, 0, -1, 0);
    svetlo(L, -1.8, 0.4, 2.1, 8, 'lampas');
    dom(id, [id.replace('_', ' ') + ' a', id.replace('_', ' ') + ' b'], be.slice(0, 2));
    lok(L, id + '_von', 0.8, 4.6); lok(L, id + '_vnut', 0.8, 1.6); lok(L, id + '_stred', -0.8, 0); hrana(id + '_von', id + '_vnut', id + '_stred');
    if (o.loft) { lok(L, id + '_sch0', -3.1, 2.4); lok(L, id + '_sch1', -3.1, -1.4, H1 - 0.1); lok(L, id + '_hore', 0, -1.8, H1); hrana(id + '_stred', id + '_sch0', id + '_sch1', id + '_hore'); }
    // zaujimava vec: vonkajsia lavica a sudy pred domom
    vec(L, 'sudl', 3.6, 4.0, 0, 0, 0.43, 1.1);
  }

  // =============================================================== 10. VAZENIE (stara strazna miestnost, 4 cely)
  { const B = budova('vazenie'), L = stavba(B), H = 3.2, hw = 6, hd = 4;
    obvod(L, { dvere: [{ s: '+z', p: 0, sir: 1.3, meno: 'dvere', nazov: 'väzenie' }], vyska: H });
    // cely pri zadnej stene: priecky, mreze vpredu
    const cx = [[-5.6, -3.0], [-2.8, -0.2], [0, 2.6], [2.8, 5.4]];
    for (const x of [-2.9, -0.1, 2.7]) L.tvrd(x - 0.1, x + 0.1, -3.6, -0.3, 0, H, vyber(TMAVA));
    L.tvrd(-5.6, -5.45, -3.6, -0.3, 0, H, vyber(TMAVA)); L.tvrd(5.4, 5.6, -3.6, -0.3, 0, H, vyber(TMAVA));
    cx.forEach(([a, b], i) => {
      // pevna cast mreze (1 m) + dvere cely (1.6 m)
      L.tvrd(a, a + 1.0, -0.35, -0.2, 0, 2.8, vyber(TMAVA));
      const dv = a + 1.0, kk = L.k(dv, dv + 1.6, -0.35, -0.2, 0, 2.8);
      const [hu, hv] = L.p(dv, -0.28), [fu, fv] = L.p(dv + 1.6, -0.28), ry = Math.atan2(-(fv - hv), fu - hu), [c0u, c0v] = L.p(0, 0), [c1u, c1v] = L.p(0, 1);
      const s = Math.cos(ry + Math.PI / 2) * (c1u - c0u) - Math.sin(ry + Math.PI / 2) * (c1v - c0v) > 0 ? 1 : -1;     // do straznej miestnosti
      const [ku, kv] = L.p((a + b) / 2, -1.9);
      const vonB = L.p(dv + 0.8, 1.0);
      DVERE.push({ id: 'vazenie_cela' + (i + 1), b: 'vazenie', typ: 'klietka', klietka: i, u: (hu + fu) / 2, v: (hv + fv) / 2, pant: [hu, hv], ry, dl: 1.6, y: B.y, vyska: 2.8, k: kk, zam: 'cely', otv: s, smer: [c1u - c0u, c1v - c0v], von: vonB, vnut: [ku, kv], nazov: 'cela ' + (i + 1) });
      Z.klietky.push({ u: ku, v: kv, y: B.y, pant: [hu, hv], dvere: kk, dvereBod: vonB });
      L.box(a, a + 1.0, -0.35, -0.2, 0, 2.8, 0x55545a);
      vec(L, 'lavica', (a + b) / 2, -3.1, 0, Math.PI / 2, 0.3, 0.4);
    });
    L.tvrd(-5.6, 5.6, -3.6, 3.6, H - 0.3, H, vyber(TMAVA));
    vec(L, 'stol', 3.6, 2.2, 0, 0, 0.9, 0.9); kluc(L, 'kapitan', 5.3, 3.4, 1.4, 'klinec vo väzení');
    miesto(L, 'straz', 3.6, 0.9, 0, 0, -1); miesto(L, 'straz', -3, 2.2, 0, 0, -1);
    svetlo(L, 0, 2.4, 2.5, 10); svetlo(L, 0, -2, 2.5, 8, 'lampas');
    lok(L, 'va_von', 0, 6.4); lok(L, 'va_vnut', 0, 2.5); lok(L, 'va_stred', 0, 1.0); hrana('va_von', 'va_vnut', 'va_stred');
    Z.vazenieDvere = bodB(L, 0, 2.4);
  }

  // =============================================================== 11. CITADELA (hradby, brana s pakou, bastiony, schody na ochodzu)
  { const B = budova('citadela'), L = stavba(B), hw = 38, hd = 30.5, t = 2.4, H = 5.0;
    // steny: predna (+z = zapad) s branou, zadna, bocne
    const bran = { s: '+z', p: 0, sir: 5.2, v: 4.6, meno: 'brana', typ: 'brana', nazov: 'brána citadely' };
    stena(L, -hw, hw, hd - t, hd, 0, H, [bran], KAMEN); stena(L, -hw, hw, -hd, -hd + t, 0, H, [], KAMEN); stena(L, -hw, -hw + t, -hd + t, hd - t, 0, H, [], KAMEN); stena(L, hw - t, hw, -hd + t, hd - t, 0, H, [], KAMEN);
    // parapet po vonkajsom okraji
    const P = 0.5, PH = 1.1;
    L.tvrd(-hw, hw, hd - P, hd, H, H + PH, vyber(KAMEN)); L.tvrd(-hw, hw, -hd, -hd + P, H, H + PH, vyber(KAMEN)); L.tvrd(-hw, -hw + P, -hd + P, hd - P, H, H + PH, vyber(KAMEN)); L.tvrd(hw - P, hw, -hd + P, hd - P, H, H + PH, vyber(KAMEN));
    // bastiony vo vsetkych rohoch (plosina na ochodzi, na nej dela)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x0 = sx > 0 ? hw - 8 : -hw, x1 = x0 + 8, z0 = sz > 0 ? hd - 8 : -hd, z1 = z0 + 8; L.tvrd(x0, x1, z0, z1, 0, H, vyber(KAMEN)); L.tvrd(sx > 0 ? x1 - 0.5 : x0, sx > 0 ? x1 : x0 + 0.5, z0, z1, H, H + PH, vyber(KAMEN)); L.tvrd(x0, x1, sz > 0 ? z1 - 0.5 : z0, sz > 0 ? z1 : z0 + 0.5, H, H + PH, vyber(KAMEN)); }
    // schody na ochodzu: pri bráne (juzne od nej) a pri zadnej stene
    L.schody(6, 16, hd - t - 1.5, hd - t, 0, H, '+x'); L.tvrd(16, 18.4, hd - t - 1.5, hd - t, 0, H, vyber(TMAVA)); L.schody(-16, -6, -hd + t, -hd + t + 1.5, 0, H, '-x');   // + podesta na konci predneho schodiska
    // dela na predných hradbach (smeruju na zapad)
    // (kresli ich pevnost_dela.js: otacaju sa a hrac ich moze obsluhovat; tu su len data a kolizia)
    for (const x of [-35, -14, 14, 35]) { const [u, v] = L.p(x, hd - 0.95); Z.dela.push([u, v, B.y + H, B.rot]); Z.k(u - 0.6, u + 0.6, v - 0.5, v + 0.5, B.y + H, B.y + H + 0.9); }
    // strazny dom pri brane (zrub): x -13..-6, z 20.5..26; dvere na strane k bránovej osi (z = 23.25); model z Blenderu je osada_fort.py
    { const x0 = -13, x1 = -6, z0 = 20.5, z1 = 26, tt = 0.3, hh = 2.8;
      stena(L, x0, x1, z1 - tt, z1, 0, hh, [], TMAVA); stena(L, x0, x1, z0, z0 + tt, 0, hh, [], TMAVA); stena(L, x0, x0 + tt, z0 + tt, z1 - tt, 0, hh, [], TMAVA);
      stena(L, x1 - tt, x1, z0 + tt, z1 - tt, 0, hh, [{ s: '+x', p: 23.25, sir: 1.2, v: 2.1, k: -1, meno: 'straznica', nazov: 'strážny dom' }], TMAVA);
      L.tvrd(x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4, hh, hh + 0.35, vyber(STRECHA));
      lok(L, 'cit_str_stred', -9.8, 23.25); miesto(L, 'straz', -9.9, 22.2, 0, 1, 0); miesto(L, 'straz', -9.9, 24.4, 0, 1, 0);
      svetlo(L, -9.5, 23.2, 2.3, 7); hrana('cit_nad_1', 'citadela_straznica_von'); hrana('citadela_straznica_vnut', 'cit_str_stred'); }
    // brana: 2 kridla, paka vo vnutri
    const [pku, pkv] = L.p(4.0, hd - t - 1.3);
    Z.pakaBrany = [pku, pkv, B.y]; Z.d('podstavec_paky', pku, pkv, B.y);
    svetlo(L, 4, hd - t - 1.2, 3.4, 12, 'ohen'); svetlo(L, -4, hd - t - 1.2, 3.4, 12, 'ohen');
    Z.svetlo('lampas', ...L.p(-12, hd - 4), B.y, 0, 12); Z.svetlo('lampas', ...L.p(12, hd - 4), B.y, 0, 12);
    Z.svetlo('lampas', ...L.p(0, -hd + 6), B.y, 0, 12); Z.svetlo('lampas', ...L.p(3, 2), B.y, 0, 12);
    for (const x of [-30, -24, 24, 30]) { svetlo(L, x, hd - 2.2, H + 1.1, 7, 'fakla'); }
    vec(L, 'debna', -26, hd - 5, 0, 0.1, 0.5, 1); vec(L, 'debna', -25, hd - 6.2, 0, 0.4, 0.5, 1); vec(L, 'sudl', -27.5, hd - 5.8, 0, 0, 0.43, 1.1);
    Z.ukryty.push(bodB(L, -26, hd - 5.5));
    // uzly: nadvorie, brana, ochodza (okruh), schody
    lok(L, 'cit_brana_von', 0, hd + 4); lok(L, 'cit_brana', 0, hd - 1.2); lok(L, 'cit_nad_1', 0, 14); lok(L, 'cit_nad_2', -12, 4); lok(L, 'cit_nad_3', 12, 4); lok(L, 'cit_nad_4', 0, -6); lok(L, 'cit_nad_5', -24, -6); lok(L, 'cit_nad_6', 24, 20); lok(L, 'cit_nad_7', 24, -10); lok(L, 'cit_nad_8', -4, -22);
    hrana('cit_brana_von', 'cit_brana', 'cit_nad_1'); hrana('cit_nad_1', 'cit_nad_2', 'cit_nad_5'); hrana('cit_nad_1', 'cit_nad_3', 'cit_nad_9', 'cit_nad_6'); hrana('cit_nad_1', 'cit_nad_4', 'cit_nad_8'); hrana('cit_nad_3', 'cit_nad_7'); hrana('cit_nad_4', 'cit_nad_7');
    const OZ = hd - 2.0;                                      // pruh ochodze pri vnutornom okraji predneho muru (delá stoja bližšie k vonkajšiemu okraju)
    lok(L, 'och_s0', 6, hd - t - 0.7); lok(L, 'och_s1', 15.4, hd - t - 0.7, H - 0.1); lok(L, 'och_land', 17.3, hd - t - 0.7, H); lok(L, 'och_s3', 17.7, OZ, H); lok(L, 'och_z', 21, OZ, H); lok(L, 'och_b0', -6, -hd + t + 0.7); lok(L, 'och_b1', -15.4, -hd + t + 0.7, H - 0.1);
    lok(L, 'och_1', 0, OZ, H); lok(L, 'och_2', -30, OZ, H); lok(L, 'och_3', -hw + 1.2, OZ, H); lok(L, 'och_4', -hw + 1.2, 0, H); lok(L, 'och_5', -hw + 1.2, -hd + 1.2, H); lok(L, 'och_6', -15, -hd + 1.2, H);
    lok(L, 'och_7', 0, -hd + 1.2, H); lok(L, 'och_8', 30, -hd + 1.2, H); lok(L, 'och_9', hw - 1.2, -hd + 1.2, H); lok(L, 'och_10', hw - 1.2, 0, H); lok(L, 'och_11', hw - 1.2, OZ, H); lok(L, 'och_12', 30, OZ, H);
    lok(L, 'cit_nad_9', 14, 19.5);
    hrana('cit_nad_1', 'och_s0', 'och_s1', 'och_land', 'och_s3', 'och_z'); hrana('och_z', 'och_1', 'och_2', 'och_3', 'och_4', 'och_5', 'och_6'); hrana('och_6', 'och_b1', 'och_b0', 'cit_nad_4'); hrana('och_6', 'och_7', 'och_8', 'och_9', 'och_10', 'och_11', 'och_12', 'och_z');
    Z.citadelaB = B;
  }

  // =============================================================== 12. KAPITANOVO SIDLO (2 podlazia, balkon)
  { const B = budova('sidlo'), L = stavba(B), H1 = 3.4, H = 6.8;
    obvod(L, { dvere: [{ s: '+z', p: 0, sir: 1.4, meno: 'hlavne', zam: 'kapitan', nazov: 'sídlo kapitána' }, { s: '+z', p: 0, sir: 1.4, meno: 'balkon', uroven: 2, y1: H1, v: 2.2, typ: 'otvor' }, { s: '-z', p: -3, sir: 1.1, meno: 'zadne' }], vyska: H, hrubka: 0.5 });
    L.schody(5.5, 6.5, -2.2, 4.6, 0, H1, '-z'); L.doska(-7, 7, -5, 5, H1, [[5.5, 6.5, -2.2, 4.6]], 0.4, PODLAHA);
    L.tvrd(-0.2, 0.2, -5, 3.2, H1, H1 + 2.9, vyber(SIVA));                         // priecka na poschodi: pracovna / spalna
    // balkon (nad vstupom, pozera na zatoku)
    L.doska(-3.5, 3.5, 5.0, 7.4, H1, [], 0.35, PODLAHA); L.tvrd(-3.5, 3.5, 7.0, 7.4, H1, H1 + 1.0, vyber(KAMEN)); L.tvrd(-3.5, -3.1, 5.0, 7.0, H1, H1 + 1.0, vyber(KAMEN)); L.tvrd(3.1, 3.5, 5.0, 7.0, H1, H1 + 1.0, vyber(KAMEN));
    L.tvrd(-1.4, 1.4, 7.6, 8.0, 0, H1 - 0.3, vyber(KAMEN));
    // dolne podlazie: sien, jedalen, sklad
    vec(L, 'stol', 3, 1, 0, 0, 0.9, 0.9); vec(L, 'truhla', -6.2, -4.2, 0, 0, 0.55, 0.7); Z.truhly.push(bodB(L, -6.2, -4.2));
    // poschodie: pracovna (mapy, kluce), spalna kapitana
    vec(L, 'stol', 3.4, -3.4, H1, 0, 0.9, 0.9); vec(L, 'truhla', 5.7, -4.1, H1, 0, 0.55, 0.7); Z.truhly.push(bodB(L, 5.7, -4.1, H1)); kluc(L, 'prachar', 3.4, -3.4, H1 + 0.9, 'stôl v pracovni'); kluc(L, 'zbrojnica', 5.7, -4.1, H1 + 0.7, 'truhlica v pracovni');
    const kb = postel(L, -4.2, -3.3, H1, 0, 0, 1); Z.kapitanBod = bodB(L, -4.2, -2.0, H1); Z.kapitanPostel = kb; Z.postele.pop(); Z.miesta = Z.miesta.filter(m => !(m.typ === 'postel' && m.b === 'sidlo'));   // posteľ kapitána sa nerata medzi postele posádky
    svetlo(L, 0, 0, 2.6, 12); svetlo(L, -3, -2.5, H1 + 2.4, 10); svetlo(L, 3, -2.5, H1 + 2.4, 10); svetlo(L, 0, 6.4, H1 + 1.2, 9, 'fakla');
    miesto(L, 'sklad', 5, -3.8, H1, 0, -1);
    lok(L, 'si_von', 0, 9.2); lok(L, 'si_vnut', 0, 3.4); lok(L, 'si_stred', 0, 0); lok(L, 'si_sch0', 6.0, 4.0); lok(L, 'si_sch1', 6.0, -2.0, H1 - 0.1); lok(L, 'si_hore', 3.5, -0.5, H1); lok(L, 'si_pracovna', 3, -2.5, H1); lok(L, 'si_spalna', -3.5, -1.5, H1); lok(L, 'si_balkon', 0, 6.3, H1);
    hrana('si_von', 'si_vnut', 'si_stred', 'si_sch0', 'si_sch1', 'si_hore', 'si_pracovna'); hrana('si_hore', 'si_spalna'); hrana('si_hore', 'si_balkon'); hrana('si_hore', 'si_spalna');
  }

  // =============================================================== 13. KASAREN + ZBROJNICA
  { const B = budova('kasaren'), L = stavba(B), H = 3.4;
    obvod(L, { dvere: [{ s: '+z', p: 0.4, sir: 1.4, meno: 'hlavne', nazov: 'kasárne' }], vyska: H });
    // zbrojnica za mrezou: x 3.0..7.6, z -3.6..0.4
    L.tvrd(2.9, 3.1, -3.6, 0.5, 0, H, vyber(SIVA));
    stena(L, 3.1, 7.6, 0.3, 0.5, 0, 2.8, [{ s: '+z', p: 5.2, sir: 1.2, meno: 'zbrojnica', zam: 'zbrojnica', typ: 'mreza', nazov: 'zbrojnica', k: -1 }], TMAVA);
    const typy = ['pistol', 'musketa', 'sabla', 'pistol', 'musketa', 'sabla'], pos = [[4.4, -3.15, 0], [6.4, -3.15, 0], [7.15, -2.2, Math.PI / 2], [7.15, -0.5, Math.PI / 2], [3.65, -2.3, -Math.PI / 2], [3.65, -0.6, -Math.PI / 2]];
    pos.forEach(([x, z, ry], i) => { const [u, v] = L.p(x, z); Z.nab.push(['stojan', u, v, B.y, ry + B.rot]); Z.k(u - 0.5, u + 0.5, v - 0.5, v + 0.5, B.y, B.y + 1.6); Z.stojany.push({ u, v, y: B.y, zbran: typy[i] }); });
    Z.zbrojnicaBod = bodB(L, 5.2, -1.2);
    vec(L, 'truhla', 7.0, -3.3, 0, 0, 0.55, 0.7); Z.truhly.push(bodB(L, 7.0, -3.3)); vec(L, 'sudl', 3.8, -3.2, 0, 0, 0.43, 1.1);
    // palandy: 9 postelí
    const be = [];
    for (const x of [-6.6, -4.6, -2.6, -0.6, 1.4]) be.push(postel(L, x, -2.5, 0, 0, 0, 1));
    for (const x of [-6.6, -4.6, -2.6, 1.9]) be.push(postel(L, x, 2.4, 0, Math.PI, 0, -1));
    Z.kasarenPostele = be;
    kluc(L, 'zbrojnica', -7.2, 0, 1.4, 'klinec v kasárňach');
    vec(L, 'stol', -1.2, 0.2, 0, 0, 0.9, 0.9); miesto(L, 'kocky', -1.2, 1.2, 0, 0, -1); miesto(L, 'kocky', -1.2, -0.8, 0, 0, 1);
    svetlo(L, -3, 0, 2.6, 10); svetlo(L, 5, -1.5, 2.4, 9);
    lok(L, 'ka_von', 0.4, 5.6); lok(L, 'ka_vnut', 0.4, 2.8); lok(L, 'ka_stred', -1.2, 0); lok(L, 'ka_zbrojnica_pred', 5.2, 1.8); lok(L, 'ka_zbrojnica', 5.2, -1.2);
    hrana('ka_von', 'ka_vnut', 'ka_stred'); hrana('ka_vnut', 'ka_zbrojnica_pred', 'ka_zbrojnica');
  }

  // =============================================================== 14. PRACHAREN (do svahu, zamknute zelezne dvere)
  { const B = budova('prachar'), L = stavba(B), H = 2.8;
    obvod(L, { dvere: [{ s: '+z', p: 0, sir: 1.2, meno: 'dvere', zam: 'prachar', typ: 'mreza', nazov: 'prachareň' }], vyska: H, hrubka: 0.8, f: KAMEN });
    for (const [x, z] of [[-1.5, -1.0], [-1.5, 0.2], [1.5, -1.0], [1.5, 0.2], [0, -1.2]]) vec(L, 'sud', x, z, 0, 0.3, 0.4, 1.1);
    vec(L, 'debna', 1.6, 1.0, 0, 0.1, 0.5, 1); miesto(L, 'sklad', 0, 0.8);
    svetlo(L, 0, 0, 2.2, 6);
    lok(L, 'pr_von', 0, 3.6); lok(L, 'pr_vnut', 0, 0.2); hrana('pr_von', 'pr_vnut');
  }

  // =============================================================== 15. POZOROVATELNA (vrchol, vezicka so zvonom)
  { const B = budova('pozorovatelna'), L = stavba(B), H = 4.8, HC = 2.8;
    obvod(L, { dvere: [{ s: '+z', p: 0, sir: 1.1, meno: 'dvere' }], vyska: H, hrubka: 0.5 });
    L.doska(-3.4, 3.4, -3.4, 3.4, H, [], 0.4, STRECHA);                            // paluba nad kamennym podstavcom
    L.schody(3.4, 4.5, -3.4, 7.2, 0, H, '-z');
    // dreveny dom na palube (otvor na strane +z)
    L.tvrd(-2.2, 2.2, -2.2, -1.8, H, H + HC, vyber(SIVA)); L.tvrd(-2.2, -1.8, -1.8, 1.8, H, H + HC, vyber(SIVA)); L.tvrd(1.8, 2.2, -1.8, 1.8, H, H + HC, vyber(SIVA));
    L.tvrd(-2.2, -0.6, 1.8, 2.2, H, H + HC, vyber(SIVA)); L.tvrd(0.6, 2.2, 1.8, 2.2, H, H + HC, vyber(SIVA)); L.tvrd(-0.6, 0.6, 1.8, 2.2, H + 2.1, H + HC, vyber(SIVA));
    L.tvrd(-2.6, 2.6, -2.6, 2.6, H + HC, H + HC + 0.35, vyber(STRECHA));
    L.tvrd(-3.4, 3.4, 3.0, 3.4, H, H + 1.0, vyber(KAMEN)); L.tvrd(-3.4, -3.0, -3.4, 3.0, H, H + 1.0, vyber(KAMEN)); L.tvrd(-3.4, 3.4, -3.4, -3.0, H, H + 1.0, vyber(KAMEN)); L.tvrd(3.0, 3.4, -2.4, 3.0, H, H + 1.0, vyber(KAMEN));
    const [mu, mv] = L.p(0, 0); Z.d('kol', mu, mv, B.y + H + HC + 2.6, 0, 0.22, 5.2, 0.22, 0x4e3a26); Z.d('lampas', mu, mv, B.y + H + HC + 2.4, 0);
    Z.luc(mu, mv, B.y + H + HC + 5, 24, 'lampas');
    Z.pozorBod = bodB(L, 0, 0, H);
    miesto(L, 'straz', 0, 2.8, H, 0, 1);
    lok(L, 'po_von', 0, 4.4); lok(L, 'po_vnut', 0, 0); lok(L, 'po_sch0', 4, 6.8); lok(L, 'po_sch1', 4, -2.8, H - 0.1); lok(L, 'po_hore', 0, 2.8, H);
    hrana('po_von', 'po_vnut'); hrana('po_von', 'po_sch0', 'po_sch1', 'po_hore');
  }

  // =============================================================== 16. PASERACKA ZATOKA (maly pristav, kamenny obluk tunela)
  { const B = budova('pasericka'), L = stavba(B), H = 3.6;
    // kamenny portal: dve steny, strecha, v zadnej casti dvere tunela
    obvod(L, { dvere: [{ s: '+z', p: 0, sir: 2.4, v: 2.8, meno: 'portal', typ: 'otvor', nazov: 'tunel' }], vyska: H, hrubka: 0.9, f: KAMEN });
    L.tvrd(-1.6, 1.6, -3.5, -3.2, 0, 2.8, 0x3a362f);                               // dvere tunela (E)
    Z.zatokaMolo = [70, -224];
    Z.molo(68.5, 71.5, -232, -219, 1.3, { dno: -5 });
    Z.vec('sud', 71.1, -221, 1.3, 0.2, 0.4, 1.1); Z.vec('debna', 68.9, -226, 1.3, 0.5, 0.5, 1);
    Z.svetlo('fakla', 72.4, -218, 1.3, 0, 8);
    Z.prechody.push({ id: 'zatoka_do_skladu', od: bodB(L, 0, -2.4, 0), ciel: Z.pivnica.zatoka, text: 'prejsť tajným tunelom do pivnice skladu', hlaska: 'Tunel vedie pod kopcom. Vyliezaš v pivnici skladu.', dvere: 'pasericka_portal' });
    Z.prechody.push({ id: 'sklad_k_zatoke', od: Z.pivnica.zatoka, ciel: bodB(L, 0, 4.0, 0), text: 'prejsť tajným tunelom do pašeráckej zátoky', hlaska: 'Tunel ťa vyviedol do skrytej zátoky na severe.' });
    miesto(L, 'straz', 0, 6, 0, 0, 1);
    lok(L, 'pz_molo', 0, 10); lok(L, 'pz_von', 0, 5); lok(L, 'pz_dvere', 0, -2); hrana('pz_molo', 'pz_von', 'pz_dvere');
    Z.zatokaBod = bodB(L, 0, 5);
  }

  // =============================================================== CESTY: dlazba a svetla
  Z.tag = 'cesty';
  const cestaKamen = [0x6a675f, 0x615e57, 0x726f66];
  // Z-fighting: dlazdice na seba nesmu lezat koplanarne. 1) dlazdica, ktorej stred je v koridore inej (skor postavenej) cesty alebo v pôdoryse budovy, sa preskoci;
  // 2) susedne dlazdice maju vyskovy odstup (j % 2 = 3 cm) a kazda cesta vlastny (ri % 3 = 1 cm) - hlbkovy buffer ich vzdy rozlisi; 3) vrch je 6 cm nad terenom
  //    (pri 3 cm sa miestami prelinal s trojuholnikmi siete terenu).
  const budovyPodlah = BUDOVY.filter(b => b.id !== 'citadela' && b.id !== 'molo' && b.id !== 'zeriav').map(b => ({ b, w: b.pad?.[0] ?? b.w, d: b.pad?.[1] ?? b.d }));
  const vBudove = (x, z, m) => budovyPodlah.some(({ b, w, d }) => { const c = Math.round(Math.cos(b.rot)), s2 = Math.round(Math.sin(b.rot)), dx = x - b.x, dz = z - b.z, lx = dx * c - dz * s2, lz = dx * s2 + dz * c; return Math.abs(lx) < w / 2 + m && Math.abs(lz) < d / 2 + m; });
  const vInejCeste = (x, z, ri) => { for (let k = 0; k < ri; k++) { const o = CESTY[k]; for (let i = 1; i < o.body.length; i++) if (distUsecka(x, z, o.body[i - 1].x, o.body[i - 1].z, o.body[i].x, o.body[i].z) < o.hw * 0.8) return true; } return false; };
  CESTY.forEach((c, ri) => {
    for (let i = 1; i < c.body.length; i++) {
      const a = c.body[i - 1], b = c.body[i], dx = b.x - a.x, dz = b.z - a.z, Ls = Math.hypot(dx, dz), n = Math.max(1, Math.round(Ls / 1.9)), ry = Math.atan2(dx, dz), sr = Math.sin(ry), cr = Math.cos(ry);
      const dl = Ls / n + 0.05;
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n, x = a.x + dx * t, z = a.z + dz * t, w = c.hw * 1.7 + (j % 2) * 0.25 - 0.1, h0 = terenOsady(x, z);
        if (vInejCeste(x, z, ri) || vBudove(x, z, 0.4)) continue;
        // dlazdica lezi na ceste: sklon pozdlz usekov (a.y -> b.y), naprec rovno (cesta je zarezana naplocho); vyska podla najvyssieho rohu (nikdy pod zemou),
        // hrubka kryje miesta, kde je teren pod rohmi nizsie (nic nevisi vo vzduchu)
        const sklon = (b.y - a.y) / Ls;
        let vyc = 0, nizke = 0;
        for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const lx = su * w / 2, lz = sv * dl / 2, qx = x + lx * cr + lz * sr, qz = z - lx * sr + lz * cr, o = terenOsady(qx, qz) - (h0 + sklon * lz);
          vyc = Math.max(vyc, o); nizke = Math.min(nizke, o);
        }
        const rx = -Math.atan(sklon), rz = 0;
        const hr = 0.25 - nizke, vrch = h0 + vyc + 0.06 + (j % 2) * 0.03 + (ri % 3) * 0.01;
        Z.d('blok', x, z, vrch - hr / 2, ry, w, hr, dl, vyber(cestaKamen), rx, rz);
      }
    }
    // lampy pozdlz hlavnych ciest
    if (['hlavna', 'serpentina', 'k_bateria', 'k_juh', 'k_vezicka', 'k_vazeniu'].includes(c.id)) {
      let akum = 0;
      for (let i = 1; i < c.body.length; i++) {
        const a = c.body[i - 1], b = c.body[i], Ls = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / Ls, dz = (b.z - a.z) / Ls;
        for (let d = 0; d < Ls; d += 2) { akum += 2; if (akum >= (c.id === 'hlavna' ? 24 : 34)) { akum = 0; const x = a.x + dx * d - dz * (c.hw + 1.2), z = a.z + dz * d + dx * (c.hw + 1.2); Z.svetlo('lampas', x, z, terenOsady(x, z) - 0.1, 0, 10); } }
      }
    }
  });

  // =============================================================== NAVIGACNY GRAF: cesty (uzly po ~9 m), dvere, zluceny strom
  for (const c of CESTY) {
    const mena = [];
    for (let i = 1; i < c.body.length; i++) {
      const a = c.body[i - 1], b = c.body[i], Ls = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(Ls / 9));
      for (let j = (i === 1 ? 0 : 1); j <= n; j++) {
        const x = a.x + (b.x - a.x) * j / n, z = a.z + (b.z - a.z) * j / n, y = a.y + (b.y - a.y) * j / n;
        // sluzba: existujuci uzol do 2 m = spolocny (krizovatka)
        let naj = null, dn = 2.2;
        for (const [m, [u, v, yy]] of Z.uzly) if (m.startsWith('c_') && Math.hypot(u - x, v - z) < dn && Math.abs(yy - y) < 1.5) { naj = m; dn = Math.hypot(u - x, v - z); }
        mena.push(naj || uzel('c_' + c.id + '_' + mena.length, x, z, y));
      }
    }
    for (let i = 1; i < mena.length; i++) if (mena[i] !== mena[i - 1]) hrana(mena[i - 1], mena[i]);
  }
  const najblizsi = (u, v, y, filter) => { let naj = null, dn = 1e9; for (const [m, [a, b, c]] of Z.uzly) { if (!filter(m)) continue; const d = Math.hypot(a - u, b - v) + Math.abs(c - y) * 2; if (d < dn) { dn = d; naj = m; } } return naj; };
  // dvere, kolizie, schody a pivnica z modelu z Blenderu (budovy.json) nahradia ručný plán budov
  Z.zModelu = J ? zModelu(Z, J, ZAR, PODL) : [];
  // dvere: uzly pred a za dverami
  for (const d of DVERE) {
    if (d.typ === 'klietka' || d.typ === 'poklop' || d.uroven === 2) continue;
    const y = d.y, von = uzel(d.id + '_von', d.von[0], d.von[1], y), dv = uzel(d.id + '_dv', d.u, d.v, y), vnut = uzel(d.id + '_vnut', d.vnut[0], d.vnut[1], y);
    hrana(von, dv, vnut);
    d.uzly = [von, dv, vnut];
  }
  // hlavne vchody budov: uzol `_von` sa napoji na najblizsiu cestu
  for (const d of DVERE) {
    if (!d.uzly || d.uzly[0] === undefined) continue;
    const n = Z.uzly.get(d.uzly[0]);
    // iba dvere, ktorych vonkajsia strana je vonku z budovy (nie vnutorne priecky): skus napojit na cestu v okruhu 40 m
    const c = najblizsi(n[0], n[1], n[2], m => m.startsWith('c_'));
    if (c) { const cc = Z.uzly.get(c); if (Math.hypot(cc[0] - n[0], cc[1] - n[1]) < 45) hrana(d.uzly[0], c); }
  }
  // budovy, kde uzly maju vlastne vchody: spojenie `x_von` s najblizsou cestou a miestnych uzlov s dverami
  const pripoj = (uz, dverePrefix) => { const d = DVERE.find(x => x.id === dverePrefix); if (d?.uzly) hrana(d.uzly[2], uz); };
  pripoj('bat_a', 'bateria_kryt');
  const vchody = [['vez_dole', 'vezicka_dvere', 0], ['sk_vnut', 'sklad_vrata', 2], ['kr_vnut', 'krcma_hlavne', 2], ['kr_zad', 'krcma_zadne', 2], ['ko_vnut', null], ['te_vnut', null], ['va_vnut', 'vazenie_dvere', 2], ['si_vnut', 'sidlo_hlavne', 2], ['ka_vnut', 'kasaren_hlavne', 2], ['pr_vnut', 'prachar_dvere', 2], ['po_vnut', 'pozorovatelna_dvere', 2], ['pz_dvere', 'pasericka_portal', 2]];
  for (const [uz, did, idx] of vchody) if (did) { const d = DVERE.find(x => x.id === did); if (d?.uzly) hrana(uz, d.uzly[idx]); }
  for (const id of ['dom_1', 'dom_2', 'dom_3', 'dom_4', 'dom_5']) { const d = DVERE.find(x => x.id === id + '_dvere'); if (d?.uzly) hrana(id + '_vnut', d.uzly[2]); }
  // jednoduche (otvorene) budovy: `_von` sa napoji na cestu
  for (const [uz] of [['te_von'], ['ko_von'], ['bat_c'], ['vez_dole']]) { const n = Z.uzly.get(uz); if (!n) continue; const c = najblizsi(n[0], n[1], n[2], m => m.startsWith('c_')); if (c) hrana(uz, c); }
  // vchody do budov bez dveri (otvor): napoj uzol "_von"
  for (const [u, pre] of [['sk_von', 'sklad'], ['kr_von', 'krcma'], ['va_von', 'vazenie'], ['si_von', 'sidlo'], ['ka_von', 'kasaren'], ['pr_von', 'prachar'], ['po_von', 'pozorovatelna'], ['pz_von', 'pasericka'], ['pz_molo', 'pasericka'],
    ['dom_1_von'], ['dom_2_von'], ['dom_3_von'], ['dom_4_von'], ['dom_5_von'], ['nam_s'], ['nam_stred'], ['cit_brana_von'], ['m_n'], ['m_s'], ['m_st']]) {
    const n = Z.uzly.get(u); if (!n) continue;
    const c = najblizsi(n[0], n[1], n[2], m => m.startsWith('c_')); if (c) { const cc = Z.uzly.get(c); if (Math.hypot(cc[0] - n[0], cc[1] - n[1]) < 50) hrana(u, c); }
    void pre;
  }
  hrana('m_st', 'c_hlavna_0'); hrana('nam_stred', najblizsi(...Z.uzly.get('nam_stred'), m => m.startsWith('c_')));
  // vstupy novych budov: uzol `_vnut` kazdych dveri sa spoji so stredom (alebo horou) budovy
  for (const h of Z.zModelu) for (const d of DVERE.filter(x => x.b === h.id && x.uzly)) { const hore = d.y > Z.uzly.get(h.stred)[2] + 1.5; if (!hore || h.hore) hrana(d.uzly[2], hore ? h.hore : h.stred); }
  // tesaren je otvorena zo strany cesty: stred sa napoji priamo na najblizsi uzol cesty (dvere v zadnej kolni su len doplnok)
  if (Z.uzly.has('tesaren_stred')) {                     // stlpy v strede predu (x = -50) blokuju priamu cestu: obid medzi stlpmi
    const yt = budova('tesaren').y, v1 = uzel('te_v1', -47.2, 83.6, yt), v2 = uzel('te_v2', -47.2, 88, yt);
    hrana(najblizsi(-47.2, 83.6, yt, m => m.startsWith('c_')), v1, v2, 'tesaren_stred');
  }
  Z.tag = null;
  // poradie postelí: prvych 9 = kasarne (POSADKA spi(0..8)), potom domy a krcma
  const poradie = [...Z.kasarenPostele, ...Z.postele.map((_, i) => i).filter(i => !Z.kasarenPostele.includes(i))];
  const mapa = new Map(poradie.map((stary, novy) => [stary, novy]));
  Z.postele = poradie.map(i => Z.postele[i]);
  for (const d of Z.domy) d.postele = d.postele.map(i => mapa.get(i));
  return Z;
}
