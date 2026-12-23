// PLAN pirátskej pevnosti, Strážnej veže a Pašeráckej jaskyne (len cisla, ziadne Three.js).
// Pouzivaju ho: teren ostrovov (cierny_zub / strazna_veza / paseracka_jaskyna.js), stavby a kolizie (src/pevnost.js).
//
// Kazda ZONA ma vlastne suradnice: u = do boku, v = dopredu, y = vyska nad morom. Pocatok (x, z) je lokalne na ostrove,
// a = natocenie (ako rotation.y v Three.js). Pevnost: v+ = celo k pristavu (JZ), brana je v strede cela (u = 0, v = 48).
//   K = kolizie: kvader u0..u1, v0..v1 plny od y0 po vrch. Na vrchu sa da stat (vyssie max o 0.7 m sa na neho vyjde).
//       Schody = kvader s vrchom, ktory sa meni od `a` (na zaciatku osi `os`) po `b` (na konci).
//   D = co sa kresli: [modul, u, v, y, ry, sx, sy, sz, farba, rx, rz]   (moduly: nastroje/blender/pevnost.py)
//   L = svetla (fakle, lampase, ohniska): { u, v, y, r = dosah, typ }

import { postavOsadu } from './osada_stavby.js';
import { TY, PRISTAV_Y, terenOsady } from './osada_teren.js';
const KAMEN = [0x564e4a, 0x48423f, 0x5f5650, 0x413c3b], KAMEN_VRCH = [0x74685f, 0x675d57];
const DREVO = [0x7a5a3e, 0x68503a, 0x86694a], DREVO_T = [0x4e3a26, 0x44321f, 0x5a4530];      // tlmene, vyblednute drevo
const STRECHA = [0x7a3b2c, 0x69322a, 0x86472f], SLAMA = [0xa88a4a, 0x97793d, 0xb89a58], SKALA = [0x3a3940, 0x45434b, 0x333238, 0x4c4850];

// deterministicka "nahoda" na farby a drobne posuny
let s0 = 7;
const rnd = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647);
const vyber = p => p[Math.floor(rnd() * p.length)];

function zona(id, ostrov, x, z, a = 0) {
  const Z = { id, ostrov, x, z, a, K: [], D: [], L: [], tag: null, vstupy: {} };
  // kolizny kvader; vrati zaznam (da sa vypnut: zaznam.vyp = true)
  Z.k = (u0, u1, v0, v1, y0, top, navyse) => { const k = { u0, u1, v0, v1, y0, a: top, b: top, bud: Z.tag, ...navyse }; Z.K.push(k); return k; };
  // kresleny prvok
  Z.d = (m, u, v, y, ry = 0, sx = 1, sy = sx, sz = sx, farba = 0xffffff, rx = 0, rz = 0) => Z.D.push([m, u, v, y, ry, sx, sy, sz, farba, rx, rz, Z.tag]);
  // kvader z jedneho prvku podla rozmerov
  Z.box = (m, u0, u1, v0, v1, y0, y1, farba) => Z.d(m, (u0 + u1) / 2, (v0 + v1) / 2, (y0 + y1) / 2, 0, u1 - u0, y1 - y0, v1 - v0, farba);

  // kamenny mur: rady tesanych kamenov + kolizia. Hrube telesa (veze) len obvod + dlazba navrchu.
  Z.mur = (u0, u1, v0, v1, y0, y1, o = {}) => {
    if (o.kolizia !== false) Z.k(u0, u1, v0, v1, y0, y1);
    const w = u1 - u0, d = v1 - v0, rada = 1.05, n = Math.max(1, Math.round((y1 - y0) / rada)), h = (y1 - y0) / n;
    const pas = (a0, a1, c0, c1, y, os, j, farby) => {          // jeden rad kamenov pozdlz osi os
      const dl = a1 - a0, k = Math.max(1, Math.round(dl / 2.2)), b = dl / k;
      let p = a0;
      for (let i = 0; i <= k; i++) {
        const dlzka = j % 2 && (i === 0 || i === k) ? b / 2 : b;
        if (j % 2 === 0 && i === k) break;
        const s = p + dlzka / 2;
        if (os === 'u') Z.d('blok', s, (c0 + c1) / 2, y, 0, dlzka, h, c1 - c0 + (rnd() - 0.5) * 0.1, vyber(farby));
        else Z.d('blok', (c0 + c1) / 2, s, y, 0, c1 - c0 + (rnd() - 0.5) * 0.1, h, dlzka, vyber(farby));
        p += dlzka;
      }
    };
    for (let j = 0; j < n; j++) {
      const y = y0 + h * (j + 0.5), f = j === n - 1 && o.vrch !== false ? KAMEN_VRCH : KAMEN;
      if (Math.min(w, d) <= 5) { if (w >= d) pas(u0, u1, v0, v1, y, 'u', j, f); else pas(v0, v1, u0, u1, y, 'v', j, f); }
      else {
        pas(u0, u1, v0, v0 + 1, y, 'u', j, f); pas(u0, u1, v1 - 1, v1, y, 'u', j, f);
        pas(v0 + 1, v1 - 1, u0, u0 + 1, y, 'v', j, f); pas(v0 + 1, v1 - 1, u1 - 1, u1, y, 'v', j, f);
      }
    }
    if (Math.min(w, d) > 5) for (let p = u0 + 1; p < u1 - 1.01; p += 2) for (let q = v0 + 1; q < v1 - 1.01; q += 2)
      Z.box('blok', p, Math.min(p + 2, u1 - 1), q, Math.min(q + 2, v1 - 1), y1 - 0.5, y1 - 0.01, vyber(KAMEN_VRCH));
  };
  // ochranny muradik na ochodzi: nizka stienka + zuby
  Z.zuby = (u0, u1, v0, v1, y) => {
    Z.k(u0, u1, v0, v1, y, y + 1.1);
    const w = u1 - u0, d = v1 - v0, os = w >= d;
    Z.box('blok', u0, u1, v0, v1, y, y + 0.55, vyber(KAMEN));
    const dl = os ? w : d, k = Math.max(1, Math.round(dl / 1.7));
    for (let i = 0; i < k; i++) {
      const a = (os ? u0 : v0) + dl * (i + 0.2) / k, b = a + dl * 0.6 / k;
      if (os) Z.box('blok', a, b, v0, v1, y + 0.55, y + 1.15, vyber(KAMEN_VRCH));
      else Z.box('blok', u0, u1, a, b, y + 0.55, y + 1.15, vyber(KAMEN_VRCH));
    }
  };
  // schody: vrch stupa od `a` (zaciatok osi) po `b` (koniec osi)
  Z.schody = (u0, u1, v0, v1, y0, a, b, os, farby = KAMEN_VRCH, th) => {
    Z.k(u0, u1, v0, v1, y0, a, { b, os, th });
    const n = Math.max(2, Math.round(Math.abs(b - a) / 0.34));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, top = a + (b - a) * (a < b ? t1 : t0), dno = th ? top - th : y0;
      if (os === 'u') Z.box(th ? 'doska' : 'blok', u0 + (u1 - u0) * t0, u0 + (u1 - u0) * t1, v0, v1, dno, top, vyber(farby));
      else Z.box(th ? 'doska' : 'blok', u0, u1, v0 + (v1 - v0) * t0, v0 + (v1 - v0) * t1, dno, top, vyber(farby));
    }
  };
  // drevena stena z dosiek na stojato + kolizia
  Z.stena = (u0, u1, v0, v1, y0, y1, farby = DREVO) => {
    Z.k(u0, u1, v0, v1, y0, y1);
    const w = u1 - u0, d = v1 - v0, os = w >= d, dl = os ? w : d, k = Math.max(1, Math.round(dl / 0.45));
    for (let i = 0; i < k; i++) {
      const a = (os ? u0 : v0) + dl * i / k, b = a + dl / k, h = y1 - rnd() * 0.08;
      if (os) Z.box('doska', a, b, v0 + rnd() * 0.04, v1, y0, h, vyber(farby));
      else Z.box('doska', u0 + rnd() * 0.04, u1, a, b, y0, h, vyber(farby));
    }
  };
  // podlaha / plosina z dosiek (os = smer, v ktorom lezia dosky vedla seba)
  Z.podlaha = (u0, u1, v0, v1, y, th = 0.4, os = 'v', farby = DREVO) => {
    Z.k(u0, u1, v0, v1, y - th, y);
    const dl = os === 'u' ? u1 - u0 : v1 - v0, k = Math.max(1, Math.round(dl / 0.55));
    for (let i = 0; i < k; i++) {
      const a = (os === 'u' ? u0 : v0) + dl * i / k, b = a + dl / k, h = y - rnd() * 0.035;
      if (os === 'u') Z.box('doska', a, b, v0, v1, h - th, h, vyber(farby));
      else Z.box('doska', u0, u1, a, b, h - th, h, vyber(farby));
    }
  };
  // sedlova strecha: hreben pozdlz osi os, y = spodny okraj
  Z.strecha = (u0, u1, v0, v1, y, vys, os = 'u', farby = STRECHA) => {
    Z.k(u0, u1, v0, v1, y, y + 0.35);
    const pol = (os === 'u' ? v1 - v0 : u1 - u0) / 2, dl = os === 'u' ? u1 - u0 : v1 - v0;
    const uhol = Math.atan2(vys, pol), svah = Math.hypot(pol, vys), n = Math.max(3, Math.round(svah / 0.8));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, od = s * pol * (1 - t), h = y + vys * t + 0.06 + (i % 2) * 0.02;
      if (os === 'u') Z.d('doska', (u0 + u1) / 2, (v0 + v1) / 2 + od, h, 0, dl + 0.5 - rnd() * 0.15, 0.12, svah / n + 0.2, vyber(farby), s * uhol);
      else Z.d('doska', (u0 + u1) / 2 + od, (v0 + v1) / 2, h, 0, svah / n + 0.2, 0.12, dl + 0.5 - rnd() * 0.15, vyber(farby), 0, -s * uhol);
    }
    if (os === 'u') Z.d('kol', (u0 + u1) / 2, (v0 + v1) / 2, y + vys + 0.1, 0, 0.3, dl + 0.7, 0.3, DREVO_T[0], 0, Math.PI / 2);
    else Z.d('kol', (u0 + u1) / 2, (v0 + v1) / 2, y + vys + 0.1, 0, 0.3, dl + 0.7, 0.3, DREVO_T[0], Math.PI / 2);
  };
  Z.stlp = (u, v, y0, y1, r = 0.34, farba = DREVO_T[1]) => { Z.k(u - r / 2, u + r / 2, v - r / 2, v + r / 2, y0, y1); Z.d('kol', u, v, (y0 + y1) / 2, 0, r, y1 - y0, r, farba); };
  // rekvizita s koliziou (stvorec 2r x 2r, vyska h)
  Z.vec = (m, u, v, y, ry = 0, r = 0, h = 1, mierka = 1) => { Z.d(m, u, v, y, ry, mierka); if (r) Z.k(u - r, u + r, v - r, v + r, y, y + h); };
  Z.sud = (u, v, y) => Z.vec('sud', u, v, y, rnd() * 6, 0.43, 1.12);
  Z.debna = (u, v, y, mierka = 1) => Z.vec('debna', u, v, y, (rnd() - 0.5) * 0.5, 0.48 * mierka, mierka, mierka);
  // kopka na schovanie: debny a sudy (kolizia az do vysky, kde postavu v podrepe nevidno)
  Z.ukryt = (u, v, y) => {
    Z.debna(u, v, y, 1.25); Z.debna(u + 1.2, v + 0.1, y); Z.debna(u + 0.2, v, y + 1.25, 0.8); Z.sud(u - 1.15, v + 0.2, y); Z.sud(u + 0.5, v + 1.1, y);
    (Z.ukryty ??= []).push([u + 0.3, v - 1.5, y]);
  };
  Z.svetlo = (typ, u, v, y, ry = 0, r = 9) => {
    if (typ === 'fakla') { Z.d('fakla', u, v, y); Z.k(u - 0.1, u + 0.1, v - 0.1, v + 0.1, y, y + 2.2); Z.L.push({ u, v, y: y + 2.55, r, typ }); }
    else if (typ === 'lampas') { Z.d('lampas', u, v, y, ry); Z.k(u - 0.12, u + 0.12, v - 0.12, v + 0.12, y, y + 3); Z.L.push({ u: u + Math.sin(ry) * 0.55, v: v + Math.cos(ry) * 0.55, y: y + 2.55, r, typ }); }
    else Z.L.push({ u, v, y, r, typ });
  };
  // ---- NOVE pomocniky pre pristavne mesto z vrakov ----
  Z.sudL = (u, v, y) => Z.vec('sudl', u, v, y, rnd() * 6, 0.43, 1.12);        // lacnejsi sud (~60 trojuholnikov namiesto 540)
  Z.luc = (u, v, y, r = 7, typ = 'lampas') => Z.L.push({ u, v, y, r, typ });          // svetlo bez stlpa
  // lano / tyc medzi dvoma bodmi [u, v, y] (jednotkovy modul 'kol' natoceny a natiahnuty)
  Z.lano = (a, b, r = 0.05, farba = 0x8a7550, m = 'kol') => {
    const dx = b[0] - a[0], dz = b[1] - a[1], dy = b[2] - a[2], h = Math.hypot(dx, dz), L = Math.hypot(h, dy);
    Z.d(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(dx, dz), r, L, r, farba, Math.atan2(h, dy));
  };
  // stena z jedneho velkeho panela + zvisle laty (lacnejsie nez Z.stena); kolizia
  Z.panel = (u0, u1, v0, v1, y0, y1, farby = DREVO, o = {}) => {
    if (o.kolizia !== false) Z.k(u0, u1, v0, v1, y0, y1);
    const poU = (u1 - u0) >= (v1 - v0), dl = poU ? u1 - u0 : v1 - v0;
    Z.box('doska', u0, u1, v0, v1, y0, y1, vyber(farby));
    const n = Math.max(1, Math.floor(dl / 1.0));
    for (let i = 0; i < n; i++) {
      const a = (poU ? u0 : v0) + dl * (i + 0.5) / n, w = 0.09, fy = y0 + rnd() * 0.25, hy = y1 - rnd() * 0.45;
      if (poU) Z.box('doska', a - w, a + w, v0 - 0.03, v1 + 0.03, fy, hy, vyber(farby));
      else Z.box('doska', u0 - 0.03, u1 + 0.03, a - w, a + w, fy, hy, vyber(farby));
    }
  };
  // vrak-trup obratene ako strecha; os = 'u' | 'v' (po ktorej osi leziaci), y = spodok, sirka = druha os
  Z.trup = (cu, cv, dlzka, sirka, y, vys, os = 'v', farba = 0x5a5a52, kolizia = true) => {
    Z.d('trup', cu, cv, y, os === 'u' ? Math.PI / 2 : 0, sirka, vys, dlzka, farba);
    if (kolizia) {
      const hs = sirka * 0.34, hd = dlzka * 0.42;
      if (os === 'u') Z.k(cu - hd, cu + hd, cv - hs, cv + hs, y, y + vys * 0.62); else Z.k(cu - hs, cu + hs, cv - hd, cv + hd, y, y + vys * 0.62);
    }
  };
  // vysunuty kolik pod plosinou (pilota): od y0 az po y1
  Z.pilota = (u, v, y0, y1, r = 0.4, farba = DREVO_T[1]) => Z.d('kol', u, v, (y0 + y1) / 2, 0, r, y1 - y0, r, farba);
  // plosina na pilotach nad vodou / svahom (kolizia + dosky + kole po obvode)
  Z.molo = (u0, u1, v0, v1, y, o = {}) => {
    const dno = o.dno ?? -6.8;
    Z.podlaha(u0, u1, v0, v1, y, 0.4, (u1 - u0) > (v1 - v0) ? 'v' : 'u', o.farby || DREVO_T);
    const pU = (u1 - u0) >= (v1 - v0), dl = pU ? u1 - u0 : v1 - v0, n = Math.max(1, Math.round(dl / 6));
    for (let i = 0; i <= n; i++) for (const s of [0, 1]) {
      const a = (pU ? u0 : v0) + dl * i / n, b = (pU ? v0 : u0) + 0.2 + s * ((pU ? v1 - v0 : u1 - u0) - 0.4);
      Z.pilota(pU ? a : b, pU ? b : a, dno, y - 0.1);
    }
  };
  // zabradlie z kolov a lana pozdlz osi; os = 'u' | 'v'; c = poloha na druhej osi; od/do = rozsah
  Z.zabradlie = (os, c, od, doo, y, vys = 1.0) => {
    const n = Math.max(1, Math.round(Math.abs(doo - od) / 3));
    for (let i = 0; i <= n; i++) { const a = od + (doo - od) * i / n; Z.d('kol', os === 'u' ? a : c, os === 'u' ? c : a, y + vys / 2, 0, 0.13, vys, 0.13, DREVO_T[1]); }
    const P = (a, h) => os === 'u' ? [a, c, y + h] : [c, a, y + h];
    Z.lano(P(od, vys * 0.92), P(doo, vys * 0.92), 0.04); Z.lano(P(od, vys * 0.5), P(doo, vys * 0.5), 0.035);
  };
  // visuty most po osi `os` na polohe c (druha os), od a0 do a1; vysky y0 -> y1; vizualne prehnuty, kolizia vzdy tenka
  Z.most = (os, c, a0, a1, y0, y1, sirka = 2.2, sag = 1.0) => {
    const L = Math.abs(a1 - a0), dir = Math.sign(a1 - a0), n = Math.max(3, Math.round(L / 3.3));
    const yy = t => y0 + (y1 - y0) * t - sag * 4 * t * (1 - t);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, p0 = a0 + dir * L * t0, p1 = a0 + dir * L * t1, ya = yy(t0), yb = yy(t1), pm = (p0 + p1) / 2, dl = Math.abs(p1 - p0);
      const lo = Math.min(p0, p1), hi = Math.max(p0, p1), vLo = dir > 0 ? ya : yb, vHi = dir > 0 ? yb : ya, phi = Math.atan2(vHi - vLo, dl);
      if (os === 'v') {
        Z.k(c - sirka / 2, c + sirka / 2, lo, hi, Math.min(ya, yb) - 0.7, vLo, { b: vHi, os: 'v', th: 0.45 });
        Z.d('doska', c, pm, (ya + yb) / 2 - 0.1, 0, sirka, 0.2, dl / Math.cos(phi) + 0.12, vyber(DREVO), -phi);
      } else {
        Z.k(lo, hi, c - sirka / 2, c + sirka / 2, Math.min(ya, yb) - 0.7, vLo, { b: vHi, os: 'u', th: 0.45 });
        Z.d('doska', pm, c, (ya + yb) / 2 - 0.1, 0, dl / Math.cos(phi) + 0.12, 0.2, sirka, vyber(DREVO), 0, phi);
      }
    }
    for (const s of [-1, 1]) {                                        // zabradlie z kolov a lan
      const q = c + s * (sirka / 2 - 0.12), P = (a, h) => os === 'v' ? [q, a, yy(Math.abs(a - a0) / L) + h] : [a, q, yy(Math.abs(a - a0) / L) + h];
      for (let i = 0; i <= n; i++) { const a = a0 + dir * L * i / n, t = i / n; Z.d('kol', os === 'v' ? q : a, os === 'v' ? a : q, yy(t) + 0.55, 0, 0.12, 1.1, 0.12, DREVO_T[1]); if (i) { const b = a0 + dir * L * (i - 1) / n; Z.lano(P(b, 1.05), P(a, 1.05), 0.04); Z.lano(P(b, 0.5), P(a, 0.5), 0.035); } }
      for (const [a, y] of [[a0, y0], [a1, y1]]) Z.d('kol', os === 'v' ? q : a, os === 'v' ? a : q, y + 1.5, 0, 0.3, 3.2, 0.3, DREVO_T[0]);   // koncove stlpy
    }
  };
  // schody od zeme k plosine: dvere na strane `strana` (N = v0, S = v1, W = u0, E = u1), zem v ground(u, v)
  Z.vstup = (strana, u0, u1, v0, v1, yf, ground, sirka = 1.5) => {
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const koniec = strana === 'N' ? [cu, v0 - 1.2] : strana === 'S' ? [cu, v1 + 1.2] : strana === 'W' ? [u0 - 1.2, cv] : [u1 + 1.2, cv];
    const g = ground(...koniec), vys = yf - g;
    if (vys < 0.35) return 0;
    const L = Math.max(1.4, vys / 0.45), top = g + 0.05, hs = sirka / 2;
    if (strana === 'N') Z.schody(cu - hs, cu + hs, v0 - L, v0, Math.min(top, yf) - 1.2, top, yf, 'v');
    else if (strana === 'S') Z.schody(cu - hs, cu + hs, v1, v1 + L, Math.min(top, yf) - 1.2, yf, top, 'v');
    else if (strana === 'W') Z.schody(u0 - L, u0, cv - hs, cv + hs, Math.min(top, yf) - 1.2, top, yf, 'u');
    else Z.schody(u1, u1 + L, cv - hs, cv + hs, Math.min(top, yf) - 1.2, yf, top, 'u');
    return L;
  };
  return Z;
}

// =====================================================================================
//   CIERNY ZUB v2 - osada okolo skrytej zatoky: terén a budovy su v osada_teren.js a osada_stavby.js
// =====================================================================================
export const F = { x: 0, z: 0, a: 0 };
export { TY, PRISTAV_Y, teren0 as teren, maskaMesta } from './osada_teren.js';
export { OY, LOD, MOLO } from './osada_stavby.js';
export const SIDLO = { u: 254, v: -14 };

// =====================================================================================
//                                    STRAZNA VEZA
// =====================================================================================
export const VEZA = { x: 12, z: -4, y: 26 };
function postavVezu() {
  s0 = 4707;
  const Z = zona('veza', 'strazna_veza', VEZA.x, VEZA.z), Y = VEZA.y, T = Y + 10;
  Z.mur(-3.5, 3.5, -3.5, 3.5, Y - 1.5, T);
  // tri ramena schodov okolo veze (juh -> vychod -> sever)
  Z.schody(-3.5, 3.5, 3.5, 5.4, Y - 1.5, Y, Y + 3.4, 'u'); Z.mur(3.5, 5.4, 3.5, 5.4, Y - 1.5, Y + 3.4);
  Z.schody(3.5, 5.4, -3.5, 3.5, Y - 1.5, Y + 6.8, Y + 3.4, 'v'); Z.mur(3.5, 5.4, -5.4, -3.5, Y - 1.5, Y + 6.8);
  Z.schody(-3.5, 3.5, -5.4, -3.5, Y - 1.5, T, Y + 6.8, 'u');
  Z.podlaha(-5.4, -3.5, -5.4, -3.5, T, 0.4);
  Z.stlp(-5.2, -5.2, Y - 1, T - 0.4, 0.4);
  // plosina: zuby (medzera na severe pri schodoch) a signalny kos
  Z.zuby(-3.5, 3.5, 3.05, 3.5, T); Z.zuby(-3.5, -3.05, -3.5, 3.05, T); Z.zuby(3.05, 3.5, -3.5, 3.05, T); Z.zuby(0.4, 3.05, -3.5, -3.05, T);
  Z.d('kos', 0.6, 0.6, T); Z.kos = Z.k(0, 1.2, 0, 1.2, T, T + 2.1);
  Z.vec('vlajka', -2.6, 2.6, T, Math.PI, 0.1, 6); Z.sud(2.3, 2.3, T);
  Z.svetlo('fakla', -2.7, -0.4, T, 0, 9);
  // tabor pri pate veze
  Z.d('stan', -9, -3, Y, 1.5); Z.k(-10.2, -7.8, -4.2, -1.8, Y, Y + 1.7);
  Z.vec('ohnisko', -8.5, 4, Y, 0, 1.0, 0.5); Z.svetlo('ohen', -8.5, 4, Y + 1, 0, 12);
  Z.vec('lavica', -8.5, 6.6, Y, 0, 0.3, 0.45); Z.ukryt(7.5, 8.5, Y); Z.ukryt(-3, -9.5, Y);
  Z.svetlo('fakla', -2, 8, Y, 0, 9);
  // kotvisko pri plazi na zapade
  Z.podlaha(-88, -63, 14.4, 17.6, 0.9, 0.4, 'u');
  for (let u = -87; u <= -66; u += 4.2) for (const v of [14.6, 17.4]) Z.d('kol', u, v, -1.2, 0, 0.35, 4.6, 0.35, DREVO_T[1]);
  Z.d('cln', -78, 20, 0.12, Math.PI / 2 + 0.1);
  Z.sud(-65, 15, 0.9); Z.debna(-70, 17, 0.9, 0.8);
  Z.svetlo('lampas', -64, 14.7, 0.9, 0, 9);
  Z.straze = [[1.5, -1.5, T, Math.PI], [-1.5, 1.5, T, -Math.PI / 2], [-8.5, 2, Y, 0], [-66, 16, 0.9, -Math.PI / 2]];
  return Z;
}

// =====================================================================================
//                                 PASERACKA JASKYNA
// =====================================================================================
// Chodba = lomena ciara (lokalne na ostrove). Voda pre kanoe az po z = -2, potom sucha sien so skladom.
export const CHODBA = [[2, -70], [-6, -34], [10, -4], [4, 30]];
export const VODA_DO = -3;                     // do tohto z je v chodbe voda
export const STROP_OD = -58, STROP_Y = 7.2;
export const KONIEC = 33;
export const sirkaJaskyne = z => 7.2 + 2.8 * Math.min(1, Math.max(0, (z + 6) / 8)) * Math.min(1, Math.max(0, (27 - z) / 5));
// najblizsi bod chodby: [vzdialenost, x, z]
export function naChodbe(x, z) {
  let naj = [Infinity, 0, 0];
  for (let i = 1; i < CHODBA.length; i++) {
    const [ax, az] = CHODBA[i - 1], [bx, bz] = CHODBA[i], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < naj[0]) naj = [d, px, pz];
  }
  return naj;
}
export const stredX = z => {                   // x stredu chodby pri danom z
  for (let i = 1; i < CHODBA.length; i++) if (z <= CHODBA[i][1] || i === CHODBA.length - 1) {
    const [ax, az] = CHODBA[i - 1], [bx, bz] = CHODBA[i];
    return ax + (bx - ax) * Math.min(1, Math.max(0, (z - az) / (bz - az)));
  }
  return 0;
};
export const DVERE = [4.35, 28], PAKA = [-0.6, 20.4];
const PY = 0.9;                                // podlaha siene

function postavJaskynu() {
  s0 = 4808;
  const Z = zona('jaskyna', 'paseracka_jaskyna', 0, 0);
  // strop: previsnute balvany a kvaple; steny: balvany pri krajoch
  for (let z = STROP_OD; z <= KONIEC + 2; z += 2.6) {
    const cx = stredX(z), w = sirkaJaskyne(z);
    for (let u = -w - 1.5; u <= w + 1.6; u += 4.4) {
      const kraj = Math.abs(u) / w;
      Z.d('skala', cx + u + (rnd() - 0.5) * 1.5, z + (rnd() - 0.5), STROP_Y + 2.3 - kraj * 0.9 + rnd() * 0.8, rnd() * 6, 5.4 + rnd() * 1.5, 3.2 + rnd() * 1.6, 4.6 + rnd(), vyber(SKALA), rnd() * 0.5, rnd() * 0.5);
    }
    for (const s of [-1, 1]) {
      Z.d('skala', cx + s * (w + 1.3), z, 1.2 + rnd(), rnd() * 6, 3 + rnd(), 4 + rnd() * 2, 3.4 + rnd(), vyber(SKALA));
      Z.d('skala', cx + s * (w + 1.6), z + 1.3, 4.8 + rnd(), rnd() * 6, 3.2 + rnd(), 3.8 + rnd(), 3.4 + rnd(), vyber(SKALA));
    }
    if (rnd() > 0.45) Z.d('skala', cx + (rnd() - 0.5) * w * 1.4, z, STROP_Y - 0.1, rnd() * 6, 0.45, 1.6 + rnd() * 1.4, 0.45, vyber(SKALA));
  }
  // portal vchodu
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) Z.d('skala', stredX(STROP_OD) + s * (8.2 - i * 0.5), STROP_OD - 1.4, 1 + i * 2.5, rnd() * 6, 4.4, 3.6, 4, vyber(SKALA));
  for (let u = -8; u <= 8; u += 3.2) Z.d('skala', stredX(STROP_OD) + u, STROP_OD - 1.2, STROP_Y + 2.6 + rnd(), rnd() * 6, 4.6, 3.8, 4.2, vyber(SKALA));
  // zadna stena okolo tajnych dveri + zamurovany vyklenok
  const [dx, dz] = DVERE;
  for (const s of [-1, 1]) {
    Z.k(dx + (s < 0 ? -9 : 2.3), dx + (s < 0 ? -2.3 : 9), dz - 0.5, KONIEC + 3, -4, STROP_Y);
    for (let i = 0; i < 3; i++) for (let u = 3.4; u < 8.5; u += 2.4) Z.d('skala', dx + s * u, dz + 0.9, 1.4 + i * 2.2, rnd() * 6, 3.1, 2.8, 2.6, vyber(SKALA));
    Z.mur(dx + (s < 0 ? -2.9 : 2.2), dx + (s < 0 ? -2.2 : 2.9), dz - 0.5, dz + 0.4, 0, 4.8, { kolizia: false, vrch: false });
  }
  Z.mur(dx - 2.9, dx + 2.9, dz - 0.5, dz + 0.4, 4.8, 6.1, { kolizia: false, vrch: false });
  for (let u = -2.4; u <= 2.5; u += 2.4) Z.d('skala', dx + u, dz + 0.5, 7, rnd() * 6, 3.4, 2.4, 2.4, vyber(SKALA));
  // dvere pod more (na konci vyklenku)
  Z.k(dx - 2.3, dx + 2.3, dz + 3.4, dz + 4.2, -4, STROP_Y);
  for (let i = 0; i < 6; i++) Z.box('doska', dx - 1.2 + i * 0.4, dx - 0.82 + i * 0.4, dz + 3.35, dz + 3.55, PY, PY + 3 - Math.abs(i - 2.5) * 0.14, DREVO_T[i % 3]);
  for (const y of [PY + 0.5, PY + 2.2]) Z.box('blok', dx - 1.2, dx + 1.2, dz + 3.3, dz + 3.4, y, y + 0.14, 0x2c2e33);
  Z.mur(dx - 2.3, dx - 1.25, dz + 3.3, dz + 4, 0, 4.4, { kolizia: false, vrch: false }); Z.mur(dx + 1.25, dx + 2.3, dz + 3.3, dz + 4, 0, 4.4, { kolizia: false, vrch: false });
  Z.mur(dx - 2.3, dx + 2.3, dz + 3.3, dz + 4, PY + 3.1, 5.6, { kolizia: false, vrch: false });
  Z.mreza = Z.k(dx - 2.2, dx + 2.2, dz - 0.25, dz + 0.1, -4, 4.8);
  // paserácky sklad
  for (const [u, v] of [[13, 10], [13.4, 11.2], [12.4, 12.4], [13.8, 16], [-0.6, 6], [0, 7.2], [12, 22], [11, 23.2]]) Z.sud(u, v, PY);
  Z.debna(13.6, 13.8, PY, 1.2); Z.debna(13.5, 13.8, PY + 1.2, 0.8); Z.debna(-1.3, 13, PY); Z.debna(-1.4, 14.2, PY, 0.8);
  Z.ukryt(0.2, 17.2, PY);
  Z.vec('truhla', 12.8, 19, PY, -Math.PI / 2, 0.55, 0.7); Z.vec('truhla', -0.9, 10, PY, Math.PI / 2, 0.55, 0.7);
  Z.vec('zelezo', 10.5, 7.5, PY, 1, 0.65, 0.35, 1.2); Z.vec('stol', 10.6, 15.5, PY, 0.4, 0.8, 0.9); Z.vec('lavica', 10.6, 14, PY, 0.4);
  Z.d('cln', 11, 3.4, 1.0, 0.6); Z.vec('kotva', 12.9, 5.4, PY - 0.2, 0.5, 0.35, 1.8);
  Z.d('podstavec_paky', PAKA[0], PAKA[1], PY); Z.k(PAKA[0] - 0.4, PAKA[0] + 0.4, PAKA[1] - 0.4, PAKA[1] + 0.4, PY, PY + 0.6);
  // svetla: vchod, zakruta, sien, dvere
  Z.svetlo('fakla', stredX(-40) + 6.4, -40, 0.5, 0, 12);
  Z.svetlo('fakla', stredX(-18) - 6.4, -18, 0.5, 0, 12);
  Z.svetlo('lampas', 11.6, 13.6, PY, -Math.PI / 2, 13);
  Z.svetlo('fakla', dx - 3.2, dz - 1.4, PY, 0, 10);
  Z.straze = [[9, 12, PY, -Math.PI / 2]];
  return Z;
}


// zona (u, v) <-> lokalne suradnice ostrova (x, z)
export function naOstrov(Z, u, v) { const c = Math.cos(Z.a), s = Math.sin(Z.a); return [Z.x + u * c + v * s, Z.z - u * s + v * c]; }
export function doZony(Z, x, z) { const c = Math.cos(Z.a), s = Math.sin(Z.a), dx = x - Z.x, dz = z - Z.z; return [dx * c - dz * s, dx * s + dz * c]; }

// Model budov z Blenderu (O2): kolizie, dvere a schody sa berú z budovy.json. `?bezglb` alebo chýbajúci súbor = sivé boxy z osada_stavby.js.
const JSON_OSADY = (typeof location !== 'undefined' && /[?&]bezglb/.test(location.search)) ? null
  : await fetch(new URL('../../modely/osada/budovy.json', import.meta.url)).then(r => (r.ok ? r.json() : null)).catch(() => null);
const ZARIADENIE_OSADY = JSON_OSADY ? await import('../obsah/osada_veci.js').catch(() => ({})) : {};
// Drevený fort (citadela) z Blenderu: modely/osada/fort.glb + fort.json (nastroje/blender/osada_fort.py). Kolízie ostávajú v osada_stavby.js, model je len vzhľad.
const JSON_FORT = JSON_OSADY ? await fetch(new URL('../../modely/osada/fort.json', import.meta.url)).then(r => (r.ok ? r.json() : null)).catch(() => null) : null;
if (JSON_OSADY && JSON_FORT) JSON_OSADY.fort = JSON_FORT;
export const FORT_Z_MODELU = !!JSON_FORT;
export const OSADA_Z_MODELU = !!JSON_OSADY;
export const ROZMERY_OSADY = Object.fromEntries(Object.entries(JSON_OSADY?.budovy ?? {}).map(([id, b]) => [id, b.rozmer]));   // [šírka x, hĺbka z, výška]
export const ZONY = { pevnost: postavOsadu(zona, JSON_OSADY, ZARIADENIE_OSADY.ZARIADENIE, ZARIADENIE_OSADY.PODLAZIA), veza: postavVezu(), jaskyna: postavJaskynu() };


// =====================================================================================
//             Body pre AI pirátov - v suradniciach zony pevnosti [u, v, y] (= lokalne x, z ostrova)
// =====================================================================================
const ZP = ZONY.pevnost, Y = PRISTAV_Y;
const mena = [...ZP.uzly.keys()], idx = Object.fromEntries(mena.map((m, i) => [m, i]));
const hr = new Set();
for (const [a, b] of ZP.hrany) { const i = idx[a], j = idx[b]; if (i !== undefined && j !== undefined && i !== j) hr.add(Math.min(i, j) + ',' + Math.max(i, j)); }
const UZLY_VEZA = [[-5, 4.5, 26], [4.45, 4.45, 29.4], [4.45, -4.45, 32.8], [-4.45, -4.45, 36], [-1.5, -4.4, 36], [-1.5, -2, 36], [1.5, -1.5, 36], [-1.5, 1.5, 36],
  [-8, 2, 26], [-6, 8, 26], [-40, 12, 12], [-66, 16, 0.9]];
const yT = (u, v) => terenOsady(u, v);
const OCH = OY_FN();
function OY_FN() { return TY + 5.0; }
const hl = (meno, body) => ({ meno, body });
const sidlo = ZP.kapitanBod, ZK = ZP.klietky;
export const AI = {
  hliadky: [
    hl('ochodza', [[208.2, -10, OCH], [208.2, -36.8, OCH], [237, -36.8, OCH], [266.8, -36.8, OCH], [266.8, 36.8, OCH], [237, 36.8, OCH], [208.2, 36.8, OCH], [208.2, 10, OCH]]),
    hl('nadvorie', [[216, 8, TY], [226, -10, TY], [240, 4, TY], [236, 16, TY], [218, 18, TY]]),
    hl('vazenie', [[ZK[0].dvereBod[0], ZK[0].dvereBod[1] + 0.5, ZK[0].dvereBod[2] ?? ZK[0].y], [ZK[3].dvereBod[0], ZK[3].dvereBod[1] + 0.5, ZK[3].y]]),
    hl('zadny_dvor', [[262, -22, TY], [262, -6, TY], [262, 10, TY]]),
    hl('molo', [[42, -16, Y], [42, 16, Y], [34, 7, Y], [16, 7, Y], [34, -7, Y], [16, -7, Y]]),
    hl('brana_dole', [[203, 0, yT(203, 0)], [184, 12, yT(184, 12)], [170, 2, yT(170, 2)], [142, 6, yT(142, 6)], [112, 26, yT(112, 26)], [62, 4, yT(62, 4)], [46, 0, Y]]),
  ],
  // stojaci strazcovia [u, v, y, du, dv]; pevnostnych je presne 11 (indexy veze/jaskyne nasleduju)
  straze: [
    [204, -3.8, yT(204, -3.8), -1, 0], [204, 3.8, yT(204, 3.8), -1, 0], [-152, -29, ZP.dela[0][2], 0, 1], [-158, 44, yT(-158, 44) + 4.4 + 0.1, 1, 0], [15, -7, Y, -1, 0], [200, -158, yT(200, -158) + 4.9, 0, 1],
    [ZK[0].dvereBod[0] , ZK[0].dvereBod[1] + 3, ZK[0].y, 0, -1], [112, 28, yT(112, 28), 0, -1], [70, -12, yT(70, -12), -1, 0], [240, -72.6, yT(240, -72.6), 0, 1], [208.2, -5, OCH, -1, 0],
  ],
  kapitan: [...sidlo, 0, -1],
  pakaBrany: ZP.pakaBrany,
  poklop: ZP.poklopMiesto, vstupZaPoklopom: ZP.zaPoklopom,
  brana: (() => { const d = ZP.dvere.find(x => x.id === 'citadela_brana'); return { u: d.u, v: d.v, y0: d.y - 1, vrch: d.y + 4.6, pant: d.pant, dvere: d }; })(),
  pristav: {
    obchodnik: ZP.pristavMiesta.obchodnik, lodiar: [-50, 85.6, yT(-50, 85.6)], ohnisko: ZP.pristavMiesta.ohnisko, krcmar: ZP.pristavMiesta.krcmar, nastenka: ZP.pristavMiesta.nastenka,
  },
  vyplavanie: [[8, 0], [-30, 4], [-80, 6], [-125, 8]],
  lana: [[LOD_U() - 5.5, -5.8, Y + 0.7], [LOD_U() + 5.5, 5.8, Y + 0.7]],
  kotva: [LOD_U() - 4.8, -1.1, 1.66],
  uzly: { pevnost: mena.map(m => ZP.uzly.get(m)), veza: UZLY_VEZA, jaskyna: [] },
  uzlyMena: idx,
  hrany: { pevnost: [...hr].map(s => s.split(',').map(Number)), veza: UZLY_VEZA.slice(0, 10).map((_, i) => [i, i + 1]).filter(([a]) => a < 9), jaskyna: [] },
  miesta: ZP.miesta,
  zbrojnica: { u: ZP.zbrojnicaBod[0], v: ZP.zbrojnicaBod[1], y: ZP.zbrojnicaBod[2], stojany: ZP.stojany },
  postele: ZP.postele,
  domy: ZP.domy, kluce: ZP.kluce,
  kolizieLode: ZP.lodKolizie,
};
function LOD_U() { return 24; }
