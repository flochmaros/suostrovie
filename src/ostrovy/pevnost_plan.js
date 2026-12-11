// PLAN pirátskej pevnosti, Strážnej veže a Pašeráckej jaskyne (len cisla, ziadne Three.js).
// Pouzivaju ho: teren ostrovov (cierny_zub / strazna_veza / paseracka_jaskyna.js), stavby a kolizie (src/pevnost.js).
//
// Kazda ZONA ma vlastne suradnice: u = do boku, v = dopredu, y = vyska nad morom. Pocatok (x, z) je lokalne na ostrove,
// a = natocenie (ako rotation.y v Three.js). Pevnost: v+ = celo k pristavu (JZ), brana je v strede cela (u = 0, v = 48).
//   K = kolizie: kvader u0..u1, v0..v1 plny od y0 po vrch. Na vrchu sa da stat (vyssie max o 0.7 m sa na neho vyjde).
//       Schody = kvader s vrchom, ktory sa meni od `a` (na zaciatku osi `os`) po `b` (na konci).
//   D = co sa kresli: [modul, u, v, y, ry, sx, sy, sz, farba, rx, rz]   (moduly: nastroje/blender/pevnost.py)
//   L = svetla (fakle, lampase, ohniska): { u, v, y, r = dosah, typ }

const KAMEN = [0x564e4a, 0x48423f, 0x5f5650, 0x413c3b], KAMEN_VRCH = [0x74685f, 0x675d57];
const DREVO = [0x7a5a3e, 0x68503a, 0x86694a], DREVO_T = [0x4e3a26, 0x44321f, 0x5a4530];      // tlmene, vyblednute drevo
const STRECHA = [0x7a3b2c, 0x69322a, 0x86472f], SLAMA = [0xa88a4a, 0x97793d, 0xb89a58], SKALA = [0x3a3940, 0x45434b, 0x333238, 0x4c4850];

// deterministicka "nahoda" na farby a drobne posuny
let s0 = 7;
const rnd = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647);
const vyber = p => p[Math.floor(rnd() * p.length)];

function zona(id, ostrov, x, z, a = 0) {
  const Z = { id, ostrov, x, z, a, K: [], D: [], L: [] };
  // kolizny kvader; vrati zaznam (da sa vypnut: zaznam.vyp = true)
  Z.k = (u0, u1, v0, v1, y0, top, navyse) => { const k = { u0, u1, v0, v1, y0, a: top, b: top, ...navyse }; Z.K.push(k); return k; };
  // kresleny prvok
  Z.d = (m, u, v, y, ry = 0, sx = 1, sy = sx, sz = sx, farba = 0xffffff, rx = 0, rz = 0) => Z.D.push([m, u, v, y, ry, sx, sy, sz, farba, rx, rz]);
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
//                       CIERNY ZUB - PRISTAVNE MESTO Z VRAKOV
// =====================================================================================
// Zona 'pevnost' ma pocatok v strede ostrova a a = 0: u = x, v = z (lokalne suradnice ostrova). Vsetko je v nej.
// Rozlozenie: pristav (SZ okraj kotliny SW), mesto sa tahne po svahu na SV ku Kapitanovmu sidlu na skale (SV),
// dve rokliny (R1 sever-juh, R2 vychod-zapad) s visutymi mostami, vychodne vazenie, 3 strazne posty na kopcoch.
export const F = { x: 0, z: 0, a: 0 };
export const TY = 33, OY = 37.6;                     // nadvorie sidla na skale, ochodza hradieb
export const PRISTAV_Y = 1.8;
export const BASEN = { x: -110, z: 130, r: 78 };
export const SIDLO = { u: 40, v: -40, ploska: 30, pata: 56 };
export const MOLO = { v0: 50, v1: 122, u: -100 };     // hlavne molo (os x = -100)
export const LOD = { u: -93.5, v: 100 };             // kotviaca piratska lod (provou na +z)
const OSA = { qx: -58, qz: 70, cx: 40, cz: -40, dx: 0.665, dz: -0.747, L: 147 };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lim = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------- TEREN (analyticky: rovnaky vzorec pouziva ostrov aj plan, aby domy stali presne) ----------
const KOPCE = [[-68, 8, 9, 24], [100, 42, 8, 22], [30, -104, 10, 24]];   // u, v, vyska, polomer (strazne posty)
export function rokliny(x, z) {                      // 0..1 (1 = dno rokliny), druhy cislo = hlbka v m
  const prof = (d, hw, plocha) => 1 - sm(plocha, hw, d);
  const r1 = prof(Math.abs(x - 12), 9.5, 3.5) * sm(12, 26, z) * sm(78, 62, z);
  const r2 = prof(Math.abs(z - 20), 9.5, 3.5) * sm(40, 54, x) * sm(122, 106, x);
  return [Math.max(r1 * 7.5, r2 * 8.5), Math.max(r1, r2)];
}
export function sOsou(x, z) { return ((x - OSA.qx) * OSA.dx + (z - OSA.qz) * OSA.dz); }   // metre od mola po osi
export function maskaMesta(x, z) {
  const ax = OSA.qx, az = OSA.qz, bx = OSA.cx, bz = OSA.cz, dx = bx - ax, dz = bz - az;
  const t = lim(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
  return sm(150, 112, d) * sm(-50, -12, sOsou(x, z));
}
function teren0(x, z) {
  const s = lim(sOsou(x, z) / OSA.L, 0, 1);
  let y = 1.8 + 15 * Math.pow(s, 1.2);
  const dC = Math.hypot(x - SIDLO.u, z - SIDLO.v);
  const kopec = 0.7 * lim((SIDLO.pata - dC) / (SIDLO.pata - SIDLO.ploska), 0, 1) + 0.3 * sm(SIDLO.pata, SIDLO.ploska, dC);
  y += 0.7 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.083) * (1 - kopec);
  for (const [ku, kv, kh, kr] of KOPCE) y += kh * Math.exp(-((x - ku) ** 2 + (z - kv) ** 2) / (2 * (kr / 2) ** 2));
  y += (TY - y) * kopec;
  const dp = Math.hypot(x - BASEN.x, z - BASEN.z);
  y += (Math.min(y, 1.8) - y) * sm(133, 102, dp);                   // nabrezie
  const [hl] = rokliny(x, z);
  if (hl > 0) y = Math.max(y - hl, Math.min(y, 0.9));
  return y;
}

// rovne plosiny pod velkymi stavbami (teren sa k nim plynule pripaja v pase `okraj` m)
const TERASY = [[-62, -36, 36, 58, 6], [-34, -12, 36, 54, 6], [-39, -10, 58, 84, 6, 2.2], [-10, 10, 58, 74, 5, 2.2], [73, 99, -11, 8, 7], [-58, -40, 60, 76, 5, 2.2]]
  .map(([u0, u1, v0, v1, okraj, y]) => ({ u0, u1, v0, v1, okraj, y: y ?? teren0((u0 + u1) / 2, (v0 + v1) / 2) }));
export function teren(x, z) {
  let y = teren0(x, z);
  for (const p of TERASY) {
    const d = Math.hypot(Math.max(p.u0 - x, 0, x - p.u1), Math.max(p.v0 - z, 0, z - p.v1));
    if (d < p.okraj) y += (p.y - y) * (1 - sm(0, p.okraj, d));
  }
  return y;
}

// ---------- usporiadanie: pomocne zoznamy (obsadene obdlzniky, cesty) ----------
const OBSAD = [];                                             // [u0, u1, v0, v1]
const prekryv = (a, b, m = 0) => a[0] < b[1] + m && a[1] > b[0] - m && a[2] < b[3] + m && a[3] > b[2] - m;
const volne = (r, m = 2.5) => !OBSAD.some(o => prekryv(r, o, m));
const zapis = (u0, u1, v0, v1) => { OBSAD.push([u0, u1, v0, v1]); };
const UZ = {}, CESTY = [], MIESTA = [];
const uz = (meno, u, v, y) => { UZ[meno] = [u, v, y ?? teren(u, v)]; return meno; };
const cesta = (...mena) => CESTY.push(mena);
const miesto = (typ, u, v, y, du = 0, dv = 1) => MIESTA.push({ typ, u, v, y, smer: [du, dv] });
const vzdUsecka = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = lim(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };

const SIVE = [0x6b6559, 0x5d584e, 0x77705f, 0x4f4a42], MORSKE = [0x56625c, 0x4a5650, 0x646a5c], BLEDA_CERV = [0x7d4f45, 0x6f453d, 0x8a5c4b];
const TRUPY = [0x4f5b5d, 0x61564a, 0x434f52, 0x6e5240, 0x555a4d, 0x6a6658, 0x4a5256];
const PLATNO = [0xb3a78a, 0xa09478, 0xbcb094, 0x93886e];
const STEN_SADY = [DREVO, SIVE, MORSKE, BLEDA_CERV, DREVO_T];

function postavOsadu() {
  s0 = 4101;
  const Z = zona('pevnost', 'cierny_zub', 0, 0, 0);
  Z.dosah = 340;
  Z.klietky = []; Z.postele = []; Z.truhly = []; Z.ukryty = []; Z.dela = []; Z.stojany = []; Z.hliadkyBody = {};
  const ty = teren;
  const Y = PRISTAV_Y;
  const bed = (u, v, y, ry, du = 0, dv = 1) => { Z.vec('postel', u, v, y, ry, 0.5, 0.55); Z.postele.push([u, v, y]); miesto('postel', u, v, y, du, dv); };

  // ======================= UNIVERZALNY DOM NA PILOTACH =======================
  // o: dvere 'N'|'S'|'W'|'E' (inak strana s najvyssou zemou), strecha 'trup'|'sedlo'|'plachta'|'ziadna', vyska, vysoko (dlhe piloty + schody),
  //    steny (sada farieb), postele (zoznam [u, v, ry]), vnutro(yf) (rekvizity), y (pevna vyska podlahy)
  Z.dom = (u0, u1, v0, v1, o = {}) => {
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, w = u1 - u0, d = v1 - v0, T = 0.26;
    const body = [ty(u0, v0), ty(u1, v0), ty(u0, v1), ty(u1, v1), ty(cu, cv)];
    const yf = o.y ?? Math.max(...body) + (o.vysoko ? 3.4 : 0.35), H = o.vyska ?? 2.6, yw = yf + H;
    const strany = { N: ty(cu, v0 - 1), S: ty(cu, v1 + 1), W: ty(u0 - 1, cv), E: ty(u1 + 1, cv) };
    const dv = o.dvere || Object.keys(strany).sort((a, b) => strany[b] - strany[a])[0];
    const farby = o.steny || STEN_SADY[Math.floor(rnd() * STEN_SADY.length)];
    // piloty po obvode
    const nu = Math.max(2, Math.round(w / 3) + 1), nv = Math.max(2, Math.round(d / 3) + 1);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      if (i && i < nu - 1 && j && j < nv - 1) continue;
      const u = u0 + 0.2 + (w - 0.4) * i / (nu - 1), v = v0 + 0.2 + (d - 0.4) * j / (nv - 1), g = ty(u, v);
      if (yf - g > 0.2) Z.pilota(u, v, g - 0.8, yf - 0.1, 0.34);
    }
    Z.podlaha(u0, u1, v0, v1, yf, 0.25, w > d ? 'v' : 'u', DREVO_T);
    const sirDv = 1.5;
    const stena = (a0, a1, b0, b1, poU, dverna) => {        // jedna strana; poU = stena lezi pozdlz u
      const dl = poU ? a1 - a0 : b1 - b0, c = (poU ? a0 : b0) + dl / 2;
      if (!dverna) return Z.panel(a0, a1, b0, b1, yf, yw, farby);
      const l = c - sirDv / 2, r = c + sirDv / 2, vyska = yf + 2.15;
      if (poU) { Z.panel(a0, l, b0, b1, yf, yw, farby); Z.panel(r, a1, b0, b1, yf, yw, farby); Z.panel(l, r, b0, b1, vyska, yw, farby, { kolizia: false }); Z.k(l, r, b0, b1, vyska, yw); }
      else { Z.panel(a0, a1, b0, l, yf, yw, farby); Z.panel(a0, a1, r, b1, yf, yw, farby); Z.panel(a0, a1, l, r, vyska, yw, farby, { kolizia: false }); Z.k(a0, a1, l, r, vyska, yw); }
    };
    stena(u0, u1, v0, v0 + T, true, dv === 'N'); stena(u0, u1, v1 - T, v1, true, dv === 'S');
    stena(u0, u0 + T, v0 + T, v1 - T, false, dv === 'W'); stena(u1 - T, u1, v0 + T, v1 - T, false, dv === 'E');
    // strecha
    const dlhoU = w >= d;
    if (o.strecha === 'sedlo') Z.strecha(u0 - 0.4, u1 + 0.4, v0 - 0.4, v1 + 0.4, yw, Math.min(w, d) * 0.3, dlhoU ? 'u' : 'v', vyber([SLAMA, STRECHA]));
    else if (o.strecha === 'plachta') {
      Z.k(u0, u1, v0, v1, yw, yw + 0.3);
      Z.d('doska', cu, cv, yw + 0.55, 0, w + 1.3, 0.07, d + 1.3, vyber(PLATNO), 0.08 * (dlhoU ? 1 : 0), dlhoU ? 0 : 0.08);
      for (const [u, v] of [[u0, v0], [u1, v1]]) Z.d('kol', u, v, yw + 0.8, 0, 0.22, 2.4, 0.22, DREVO_T[0]);
    } else if (o.strecha !== 'ziadna') {
      const hl = vyber(TRUPY), dl = (dlhoU ? w : d) + 1.8, sr = (dlhoU ? d : w) + 1.2;
      Z.trup(cu, cv, dl, sr, yw - 0.1, Math.min(2.3, 1.2 + Math.min(w, d) * 0.22), dlhoU ? 'u' : 'v', hl);
    }
    // schody / schodik pred dverami
    const kzem = (u, v) => ty(u, v);
    Z.vstup(dv, u0, u1, v0, v1, yf, kzem);
    // vnutro
    const pocet = o.postele ? o.postele.length : (w * d > 28 ? 2 : 1);
    if (o.postele) for (const [u, v, ry] of o.postele) bed(u, v, yf, ry); else {
      const ryB = dv === 'N' || dv === 'S' ? 0 : Math.PI / 2;
      bed(u0 + 1.0, v0 + 1.4, yf, ryB === 0 ? 0 : Math.PI / 2, 0, 1);
      if (pocet > 1) bed(u1 - 1.0, v1 - 1.4, yf, ryB === 0 ? Math.PI : -Math.PI / 2, 0, -1);
    }
    if (o.vnutro) o.vnutro(yf, yw);
    else if (rnd() < 0.7) { const t = rnd() < 0.5; (t ? Z.vec('truhla', u1 - 0.8, v0 + 0.8, yf, rnd() * 6, 0.55, 0.7) : Z.sudL(u1 - 0.8, v0 + 0.8, yf)); if (t && rnd() < 0.5) Z.truhly.push([u1 - 0.8, v0 + 0.8, yf]); }
    if (o.svetlo !== false && rnd() < 0.8) Z.luc(cu, cv, yf + 1.7, 7, 'lampas');
    // rekvizity pri dverach
    if (o.rekvizity !== false) { const p = dv === 'N' ? [cu + 1.7, v0 - 0.9] : dv === 'S' ? [cu - 1.7, v1 + 0.9] : dv === 'W' ? [u0 - 0.9, cv - 1.7] : [u1 + 0.9, cv + 1.7]; Z.sudL(p[0], p[1], ty(p[0], p[1])); }
    zapis(u0, u1, v0, v1);
    return { yf, yw, dv };
  };

  // ======================= PRISTAV =======================
  // hlavne molo (os x = -100), vychodne molo, zapadne rybarske molo, T-hlava, spojka k dielni
  Z.molo(-102.2, -97.8, 50, 122.4, Y);
  Z.molo(-98, -46, 70, 74.4, Y);
  Z.molo(-150, -102.2, 96, 100.4, Y);
  Z.molo(-112, -88, 118, 122.4, Y);
  Z.molo(-52, -30, 108.2, 111.6, Y);
  // lod: mostik (lavka) na palubu
  Z.podlaha(-97.8, -96, 98.8, 101.2, Y - 0.05, 0.12, 'u', DREVO_T);
  // pachole na laná (2 miesta pri lodi), zabradlie, lampasy, sudy a debny
  for (const v of [93.5, 106.5]) { Z.d('kol', -98.35, v, Y + 0.35, 0, 0.34, 0.7, 0.34, DREVO_T[0]); Z.d('kol', -98.35, v, Y + 0.72, 0, 0.5, 0.1, 0.5, 0x3a3d44); }
  Z.zabradlie('v', -102.0, 52, 92, Y); Z.zabradlie('v', -102.0, 108, 120, Y);
  Z.zabradlie('v', -98.0, 52, 69, Y); Z.zabradlie('v', -98.0, 75.4, 91, Y);
  Z.zabradlie('u', 74.2, -96, -48, Y);
  for (const [u, v, ry] of [[-98.6, 56, 0], [-101.4, 76, Math.PI], [-98.7, 112, Math.PI / 2], [-85, 71, 0], [-62, 73.6, 0], [-125, 97, 0], [-146, 99.4, 0], [-104, 120.6, 0]]) Z.svetlo('lampas', u, v, Y, ry, 10);
  for (const [u, v] of [[-101.3, 62], [-98.9, 80], [-101.5, 86], [-99, 116], [-110, 120.2], [-92, 120.3]]) Z.sudL(u, v, Y);
  for (const [u, v] of [[-101.4, 68], [-99, 88], [-100.8, 118.5]]) Z.debna(u, v, Y, 0.9);
  for (const [u, v] of [[-100, 120.5]]) Z.vec('truhla', u, v, Y, 0.3, 0.55, 0.7);
  // ryby / siete na zapadnom mole
  for (const u of [-140, -134, -128]) { Z.debna(u, 97.2, Y, 0.8); Z.vec('lavica', u + 3, 99.6, Y, 0); }
  Z.vec('cln', -140, 90, 0.12, Math.PI / 2 + 0.1); Z.vec('cln', -122, 104, 0.12, Math.PI / 2 - 0.15);
  // kotva a ine veci od lode pripravene na palube sa kresli v pevnost.js (model lode)
  Z.d('kotva', -98.8, 114, Y, 0.8);
  Z.vec('zelezo', -99.6, 84, Y, 0.3, 0.65, 0.35, 1.2);
  zapis(-103, -97, 50, 122.4); zapis(-98, -46, 69, 75); zapis(-151, -102, 95, 101); zapis(-113, -87, 117.5, 123);
  // pristavne miesta
  for (const [u, v] of [[-146, 98.2], [-138, 98.2], [-130, 98.2], [-118, 98.2]]) miesto('molo_ryby', u, v, Y, 0, 1);
  miesto('molo_ryby', -105, 120, Y, 0, 1); miesto('molo_ryby', -95, 120.4, Y, 0, 1);

  // ---- LODNA DIELNA nad vodou (oprava lodi) ----
  Z.molo(-74, -52, 100, 118, Y);
  { const u0 = -74, u1 = -53, v0 = 101, v1 = 117;
    for (const [a, b, c, e] of [[u0, u1, v0, v0 + 0.25], [u0, u1, v1 - 0.25, v1], [u0, u0 + 0.25, v0, v1]]) Z.panel(a, b, c, e, Y, Y + 3.6, MORSKE);
    Z.panel(u1 - 0.25, u1, v0, 106, Y, Y + 3.6, MORSKE); Z.panel(u1 - 0.25, u1, 112, v1, Y, Y + 3.6, MORSKE);
    Z.strecha(u0 - 0.5, u1 + 0.5, v0 - 0.5, v1 + 0.5, Y + 3.6, 2.8, 'u', SLAMA);
    // trup lode na stoloch (opravuje sa) + lesenie
    Z.d('trup', -63.5, 109, Y + 2.9, 0, 4.6, 2.6, 10, 0x5a4e42, 0, Math.PI);
    for (const v of [105, 109, 113]) for (const s of [-1, 1]) Z.d('kol', -63.5 + s * 2.6, v, Y + 1.6, 0, 0.3, 3.2, 0.3, DREVO_T[0]);
    for (const s of [-1, 1]) Z.d('doska', -63.5 + s * 3.5, 109, Y + 2.0, 0, 0.9, 0.12, 11, DREVO[0]);
    Z.k(-64.6, -62.4, 103.5, 114.5, Y, Y + 1.5);
    Z.vec('zelezo', -70, 104.5, Y, 1, 0.65, 0.35, 1.2); Z.vec('zelezo', -70.2, 114, Y, 2, 0.65, 0.35, 1.2); Z.vec('stol', -70.5, 109, Y, Math.PI / 2, 0.6, 0.9);
    for (const [u, v] of [[-56, 103], [-55.5, 115.5], [-72.8, 102.5]]) Z.sudL(u, v, Y);
    Z.luc(-70, 109, Y + 3, 9, 'lampas'); Z.luc(-57, 109, Y + 3, 9, 'lampas');
    for (const [u, v] of [[-70, 103.5], [-70, 109], [-70, 114.5]]) miesto('oprava', u, v, Y, 1, 0);
    miesto('oprava', -63.5, 102.4, Y, 0, 1);
    zapis(-75, -52, 99, 119);
  }

  // ======================= SKLAD VRAKOV (poklop tajnej chodby) =======================
  const sk = Z.dom(-60, -38, 38, 56, { dvere: 'S', vyska: 3.4, strecha: 'ziadna', steny: SIVE, svetlo: false, rekvizity: false, vnutro: (yf) => {
    for (const [u, v] of [[-56, 40.5], [-54.6, 40.8], [-53.2, 40.6], [-44, 41], [-46, 40.5], [-50, 41]]) Z.sudL(u, v, yf);
    for (let u = -58.5; u <= -52; u += 2.2) { Z.debna(u, 53.4, yf, 1.0); Z.debna(u + 0.2, 53.4, yf + 1, 0.8); }
    for (const [u, v] of [[-40.8, 46], [-40.8, 49.5], [-40.8, 53]]) { Z.vec('truhla', u, v, yf, -Math.PI / 2, 0.55, 0.7); Z.truhly.push([u, v, yf]); }
    for (const [u, v] of [[-56, 47], [-52, 49], [-47, 47]]) Z.vec('zelezo', u, v, yf, rnd() * 6, 0.65, 0.35, 1.2);
    Z.vec('kotva', -58.6, 45, yf, Math.PI / 2, 0.35, 2); Z.vec('stol', -48, 44, yf, 0.1, 0.9, 0.9);
    Z.luc(-54, 47, yf + 2.4, 9, 'lampas'); Z.luc(-44, 51, yf + 2.4, 9, 'lampas');
    // poklop v severovychodnom rohu: tajna chodba z Pasberackej jaskyne
    const y = yf;
    for (let i = 0; i < 5; i++) Z.box('doska', -43.4 + i * 0.4, -43.02 + i * 0.4, 39.6, 41.6, y, y + 0.12, DREVO[i % 3]);
    Z.box('blok', -43.3, -41.5, 40.0, 40.15, y + 0.1, y + 0.17, 0x33343a); Z.box('blok', -43.3, -41.5, 41.1, 41.25, y + 0.1, y + 0.17, 0x33343a);
    for (const [u, v] of [[-52, 44], [-49, 45], [-45, 44.4]]) miesto('sklad', u, v, yf, 0, 1);
  } });
  // trupy na streche skladu: dva prevratene trupy vedla seba
  { const yw = sk.yw;
    Z.trup(-54.5, 47, 24, 12, yw - 0.1, 3.0, 'v', TRUPY[0]); Z.trup(-43.5, 47, 24, 11.5, yw - 0.1, 2.8, 'v', TRUPY[3]);
    Z.d('kol', -60.2, 36.8, yw + 2.2, 0, 0.45, 9, 0.45, DREVO_T[0]); Z.d('doska', -60.2, 36.8, yw + 5, 0, 0.1, 0.1, 0.1, 0xb3a78a);
    Z.d('doska', -48.5, 47, yw + 3.3, 0, 0.12, 4, 6, vyber(PLATNO), 0, 0.05);
  }
  Z.poklopMiesto = [-42.5, 40.6, sk.yf]; Z.zaPoklopom = [-42.5, 44.2, sk.yf];

  // ======================= ZBROJNICA (stojany so zbranami) =======================
  const zb = Z.dom(-32, -14, 38, 52, { dvere: 'S', vyska: 2.8, strecha: 'sedlo', steny: BLEDA_CERV, svetlo: false, vnutro: (yf) => {
    const typy = ['pistol', 'musketa', 'sabla', 'pistol', 'sabla', 'musketa'];
    [[-30.6, 40.2, 0], [-27.4, 40.2, 0], [-24.2, 40.2, 0], [-21, 40.2, 0], [-30.6, 46.5, Math.PI / 2], [-30.6, 43.5, Math.PI / 2]].forEach(([u, v, ry], i) => {
      Z.vec('stojan', u, v, yf, ry, 0.5, 1.6); Z.stojany.push({ u, v, y: yf, zbran: typy[i] });
    });
    Z.vec('stol', -20, 45, yf, 0, 0.9, 0.9); Z.vec('truhla', -15.5, 40.6, yf, -Math.PI / 2, 0.55, 0.7); Z.truhly.push([-15.5, 40.6, yf]);
    Z.luc(-23, 44, yf + 2.2, 9, 'lampas'); Z.luc(-27, 50, yf + 2.2, 7, 'lampas');
    miesto('sklad', -18.5, 49.5, yf, 0, -1);
  } });
  Z.zbrojnica = { u: -23, v: 47.2, y: zb.yf };

  // ======================= KRCMA =======================
  { const u0 = -36, u1 = -12, v0 = 60, v1 = 82, yf = Math.max(ty(u0, v0), ty(u1, v0), ty(u0, v1), ty(u1, v1), ty(-24, 71)) + 0.35;
    Z.dom(u0, u1, v0, v1, { dvere: 'W', vyska: 3.1, strecha: 'ziadna', steny: MORSKE, svetlo: false, rekvizity: false, postele: [[-14.5, 63, Math.PI], [-14.5, 79.5, 0]], vnutro: (y) => {
      Z.stena(-25.6, -25.3, 72, 81.7, y, y + 1.05, DREVO_T);                                   // vycap
      for (let v = 73; v <= 81; v += 1.2) Z.sudL(-27.4, v, y);
      Z.box('doska', -25.9, -24.2, 71.7, 81.8, y + 1.05, y + 1.2, DREVO[2]);
      for (const [u, v, ry] of [[-31, 65.5, 0.2], [-29.5, 72.5, -0.3], [-32, 78, 0.4], [-21.5, 67, 0.1], [-20.5, 74, 0]]) {
        Z.vec('stol', u, v, y, Math.PI / 2 + ry, 0.6, 0.9); Z.vec('lavica', u - 1.15, v, y, Math.PI / 2); Z.vec('lavica', u + 1.15, v, y, Math.PI / 2);
      }
      miesto('kocky', -31, 65.5, y, 1, 0); miesto('kocky', -29.5, 72.5, y, 1, 0); miesto('kocky', -32, 78, y, 1, 0); miesto('krcma', -21.5, 67, y, 0, 1); miesto('krcma', -20.5, 74, y, -1, 0);
      miesto('krcma', -28.4, 71.2, y, 0, 1); miesto('krcma', -23.5, 80, y, 0, -1);
      Z.vec('truhla', -35.2, 61, y, 0, 0.55, 0.7); Z.truhly.push([-35.2, 61, y]);
      Z.luc(-30, 66, y + 2.3, 11, 'lampas'); Z.luc(-30, 78, y + 2.3, 11, 'lampas'); Z.luc(-19, 71, y + 2.3, 10, 'lampas');
      Z.vec('ohnisko', -18, 82.2 - 1.6, y, 0, 0.1, 0.1, 0.55);
    } });
    // dva trupy, veranda pred vstupom, vlajka
    Z.trup(-30, 71, 26, 12.5, yf + 3.0, 3.2, 'v', TRUPY[1]); Z.trup(-18, 71, 26, 11.5, yf + 3.0, 2.9, 'v', TRUPY[5]);
    Z.molo(-43, -36, 63.5, 78.5, yf, { dno: ty(-40, 70) - 1.4 }); Z.vstup('W', -43, -36, 63.5, 78.5, yf, ty, 2.4);
    for (const [u, v] of [[-41, 65], [-40, 76]]) { Z.vec('stol', u, v, yf, 0, 0.6, 0.9); Z.vec('lavica', u, v - 1.1, yf, 0); }
    Z.vec('vlajka', -12.6, 61, yf + 3.2, 0, 0.1, 6); Z.luc(-38.5, 71, yf + 2.4, 9, 'lampas');
    zapis(-44, -11, 59, 83);
    Z.krcmaYf = yf;
  }

  // ======================= KUCHYNA (ohnisko, stoly) + NAMESTIE =======================
  { const u0 = -8, u1 = 8, v0 = 60, v1 = 72, yf = Math.max(ty(u0, v0), ty(u1, v0), ty(u0, v1), ty(u1, v1)) + 0.3;
    Z.podlaha(u0, u1, v0, v1, yf, 0.3, 'u', DREVO_T);
    for (let i = 0; i <= 2; i++) for (const v of [v0 + 0.2, v1 - 0.2]) for (const u of [u0 + 0.3, u1 - 0.3, 0]) { if (i === 1 && u !== 0) continue; Z.pilota(u, v, ty(u, v) - 0.8, yf - 0.1, 0.3); }
    for (const [u, v] of [[u0 + 0.4, v0 + 0.4], [u1 - 0.4, v0 + 0.4], [u0 + 0.4, v1 - 0.4], [u1 - 0.4, v1 - 0.4]]) Z.stlp(u, v, yf, yf + 3.0, 0.34);
    Z.trup(0, 66, 18, 14, yf + 3.0, 2.6, 'u', TRUPY[2]);
    Z.vec('ohnisko', -3, 66, yf, 0, 1.1, 0.5); Z.luc(-3, 66, yf + 1, 16, 'ohen');
    Z.vec('stol', 4.5, 63, yf, 0, 0.9, 0.9); Z.vec('stol', 4.5, 69, yf, 0, 0.9, 0.9);
    for (const [u, v] of [[-6.3, 61.4], [6.3, 70.6], [-6.5, 70.5]]) Z.sudL(u, v, yf);
    Z.vec('truhla', 6.8, 61.2, yf, 0, 0.55, 0.7);
    miesto('ohen', -3, 66, yf, 0, 1); miesto('kuchyna', 1.5, 63, yf, -1, 0); miesto('kuchyna', 1.5, 69, yf, -1, 0); miesto('kuchyna', 6.5, 66, yf, -1, 0);
    miesto('sklad', 6.5, 61, yf, 0, 1); miesto('ohen', -3, 63, yf, 0, 1);
    zapis(-9, 9, 59, 73);
    Z.kuchynaYf = yf;
  }
  // namestie: ohen s lavicami, trzny stanok, studna
  { const y = ty(-48, 68);
    Z.vec('ohnisko', -48, 68, y, 0, 1.1, 0.5); Z.luc(-48, 68, y + 1, 17, 'ohen');
    for (const [u, v, ry] of [[-51.4, 68, Math.PI / 2], [-44.6, 68, Math.PI / 2], [-48, 71.4, 0], [-48, 64.6, 0]]) Z.vec('lavica', u, v, y, ry, 0.3, 0.45);
    miesto('ohen', -48, 68, y, 0, 1); miesto('kocky', -51.4, 65.5, y, 1, 0); miesto('kocky', -44.6, 71.6, y, -1, 0);
    for (const [u, v, s] of [[-48, 66, 0.5], [-46, 70, 0.5]]) Z.vec('lavica', u, v, y, s, 0, 0);
    Z.vec('studna', -62, 65, ty(-62, 65), 0.3, 1.15, 0.95);
    // trzny stanok: 4 stlpy, plachta, debny
    const sy = ty(-34, 56);
    for (const [du, dv] of [[-1.6, -1.1], [1.6, -1.1], [-1.6, 1.1], [1.6, 1.1]]) Z.stlp(-37 + du, 53.5 + dv, sy, sy + 2.5, 0.2);
    Z.d('doska', -37, 53.5, sy + 2.55, 0, 3.8, 0.06, 2.8, vyber(PLATNO), 0, 0.12); Z.vec('stol', -37, 53.5, sy, 0, 1.0, 0.9); Z.debna(-35.3, 55, sy, 0.8);
    miesto('sklad', -37, 55.5, sy, 0, -1);
    zapis(-53.5, -42, 62.5, 73.5); zapis(-65, -59, 62, 68); zapis(-39, -34.5, 51.5, 56.5);
  }

  // ======================= KAPITANOVO SIDLO NA SKALE =======================
  const [CU, CV] = [SIDLO.u, SIDLO.v], U0 = CU - 20, U1 = CU + 20, V0 = CV - 20, V1 = CV + 20, W2 = 1.2;     // hradby po osi +-20, hrubka 2.4
  { // --- hradby: spodok z kamena, zuby hore, 4 rohove veze, brana na juhu (v = V1)
    const spodok = TY - 4;
    Z.mur(U0 - W2, U0 + W2, V0 - W2, V1 + W2, spodok, OY); Z.mur(U1 - W2, U1 + W2, V0 - W2, V1 + W2, spodok, OY);
    Z.mur(U0 + W2, U1 - W2, V0 - W2, V0 + W2, spodok, OY);
    Z.mur(U0 + W2, CU - 10, V1 - W2, V1 + W2, spodok, OY); Z.mur(CU + 10, U1 - W2, V1 - W2, V1 + W2, spodok, OY);
    for (const su of [-1, 1]) {                                  // brana: dve veze a preklad nad priechodom
      Z.mur(su > 0 ? CU + 4 : CU - 10, su > 0 ? CU + 10 : CU - 4, V1 - 4, V1 + 4, spodok, OY + 0.4);
      Z.zuby(su > 0 ? CU + 4 : CU - 10, su > 0 ? CU + 10 : CU - 4, V1 + 3.55, V1 + 4, OY + 0.4);
      Z.vec('vlajka', CU + su * 7, V1 + 2, OY + 0.4, su > 0 ? 0 : Math.PI, 0.12, 7);
      Z.svetlo('fakla', CU + su * 5.4, V1 + 6.2, TY, 0, 11); Z.svetlo('lampas', CU + su * 5, V1 - 5, TY, Math.PI, 10);
    }
    Z.mur(CU - 4, CU + 4, V1 - W2, V1 + W2, TY + 4.4, OY, { vrch: false }); Z.zuby(CU - 4, CU + 4, V1 + W2 - 0.45, V1 + W2, OY);
    Z.box('doska', CU - 3.4, CU + 3.4, V1 + W2, V1 + W2 + 0.12, TY + 4.7, TY + 5.9, DREVO_T[0]);
    for (const [cx, cz] of [[U0, V0], [U1, V0], [U0, V1], [U1, V1]]) {      // rohove veze + strieska na stlpoch
      Z.mur(cx - 4, cx + 4, cz - 4, cz + 4, spodok, OY + 0.2);
      for (const a of [-1, 1]) for (const b of [-1, 1]) Z.stlp(cx + a * 3.3, cz + b * 3.3, OY + 0.2, OY + 3.6, 0.35);
      Z.strecha(cx - 4.2, cx + 4.2, cz - 4.2, cz + 4.2, OY + 3.6, 2.2, 'u');
      Z.svetlo('fakla', cx + (cx < CU ? 3 : -3), cz + (cz < CV ? 3 : -3), OY + 0.2, 0, 10);
    }
    // zuby na vonkajsej strane hradieb (medzery pre dela)
    Z.zuby(U0 - W2, U0 - W2 + 0.45, V0 + 4, V1 - 4, OY); Z.zuby(U1 + W2 - 0.45, U1 + W2, V0 + 4, V1 - 4, OY); Z.zuby(U0 + 4, U1 - 4, V0 - W2, V0 - W2 + 0.45, OY);
    Z.zuby(U0 + 4, CU - 10, V1 + W2 - 0.45, V1 + W2, OY); Z.zuby(CU + 10, U1 - 4, V1 + W2 - 0.45, V1 + W2, OY);
    // schody na ochodzu (vnutri): zapad pri brane, vychod, sever
    Z.schody(U0 + W2, U0 + W2 + 3.6, V0 + 16, V0 + 30, TY, OY, TY, 'v');   // zapadne schody (hore na severe)
    Z.schody(U1 - W2 - 3.6, U1 - W2, V0 + 16, V0 + 30, TY, OY, TY, 'v');   // vychodne schody
    // dela mieria k moru (juh a zapad)
    Z.dela = [[U0 + 5, V1 + 0.6, OY, 0], [U1 - 5, V1 + 0.6, OY, 0], [U0 - 0.6, V0 + 14, OY, -Math.PI / 2], [U0 - 0.6, V0 + 28, OY, -Math.PI / 2], [U0 - 1.5, V1 + 1.5, OY + 0.2, -Math.PI / 4], [U1 + 1.5, V1 + 1.5, OY + 0.2, Math.PI / 4]];
    for (const [u, v, y, ry] of Z.dela) { Z.d('delo', u, v, y, ry); Z.k(u - 0.5, u + 0.5, v - 0.7, v + 0.6, y, y + 0.9); }
    for (const [u, v] of [[U0 + 8, V1 + 0.2], [U1 - 8, V1 + 0.2]]) { Z.debna(u, v, OY, 0.7); }
    zapis(U0 - 4, U1 + 4, V0 - 4, V1 + 8);
  }
  // paka brany, pochodne a nadvorie
  Z.pakaBrany = [CU - 8, V1 - 6, TY];
  Z.d('podstavec_paky', CU - 8, V1 - 6, TY); Z.k(CU - 8.4, CU - 7.6, V1 - 6.4, V1 - 5.6, TY, TY + 0.6);
  // kasarne (zapadne krido nadvoria) - posteli prve indexy spi(0..8)
  Z.dom(U0 + 3, U0 + 15, V0 + 5, V0 + 14, { y: TY + 0.2, dvere: 'S', vyska: 2.7, strecha: 'trup', steny: SIVE, rekvizity: false, postele: [
    [U0 + 4.2, V0 + 6.3, 0], [U0 + 6.4, V0 + 6.3, 0], [U0 + 8.6, V0 + 6.3, 0], [U0 + 10.8, V0 + 6.3, 0], [U0 + 13.0, V0 + 6.3, 0],
    [U0 + 4.2, V0 + 12.6, Math.PI], [U0 + 6.4, V0 + 12.6, Math.PI], [U0 + 8.6, V0 + 12.6, Math.PI], [U0 + 10.8, V0 + 12.6, Math.PI]] });
  // kapitanov dom: prizemie (sklad lupeze) + horne poschodie s balkonom, trupova strecha
  { const a = CU + 1, b = U1 - 3, c = V0 + 3, e = V0 + 15, y = TY + 0.1, y2 = y + 3.5;
    const T = 0.26;
    Z.podlaha(a, b, c, e, y, 0.2, 'u', DREVO_T);
    Z.panel(a, b, c, c + T, y, y2 - 0.3, MORSKE); Z.panel(a, a + T, c + T, e, y, y2 - 0.3, MORSKE); Z.panel(b - T, b, c + T, e, y, y2 - 0.3, MORSKE);
    Z.panel(a + T, CU + 6, e - T, e, y, y2 - 0.3, MORSKE); Z.panel(CU + 8.6, b - T, e - T, e, y, y2 - 0.3, MORSKE); Z.panel(CU + 6, CU + 8.6, e - T, e, y + 2.15, y2 - 0.3, MORSKE, { kolizia: false });
    Z.podlaha(a, b, c, e + 3, y2, 0.35, 'u', DREVO_T);                    // horna palubka s balkonom k juhu
    for (const u of [a + 1, CU + 7.3, b - 1]) Z.stlp(u, e + 2.7, y, y2, 0.34);
    Z.zabradlie('u', e + 2.9, a, b - 0.3, y2);
    Z.schody(a - 3.8, a, c + 1, e + 2.8, y - 0.1, y2, y, 'v');                  // schody na poschodie (zapadna strana)
    Z.panel(a, b, c, c + T, y2, y2 + 2.4, MORSKE); Z.panel(a, a + T, c + 1.7, e, y2, y2 + 2.4, MORSKE); Z.panel(a, a + T, c + T, c + 1.7, y2 + 2.15, y2 + 2.4, MORSKE, { kolizia: false }); Z.k(a, a + T, c + T, c + 1.7, y2 + 2.15, y2 + 2.4); Z.panel(b - T, b, c + T, e, y2, y2 + 2.4, MORSKE);
    Z.panel(a + T, CU + 6, e - T, e, y2, y2 + 2.4, MORSKE); Z.panel(CU + 8.6, b - T, e - T, e, y2, y2 + 2.4, MORSKE); Z.panel(CU + 6, CU + 8.6, e - T, e, y2 + 2.15, y2 + 2.4, MORSKE, { kolizia: false }); Z.k(CU + 6, CU + 8.6, e - T, e, y2 + 2.15, y2 + 2.4);
    Z.trup((a + b) / 2, (c + e) / 2 + 0.5, 21, 14, y2 + 2.3, 3.4, 'u', 0x4a5d63);
    Z.vec('stol', CU + 11, c + 5, y2, 0, 0.9, 0.9); Z.vec('postel', a + 2, c + 1.7, y2, 0, 0.5, 0.55); Z.vec('truhla', b - 2, c + 1.2, y2, 0, 0.55, 0.7); Z.truhly.push([b - 2, c + 1.2, y2]);
    Z.vec('vlajka', (a + b) / 2 + 4, (c + e) / 2, y2 + 5.2, 0);
    Z.luc(CU + 8, c + 7, y2 + 1.8, 10, 'lampas'); Z.luc(CU + 8, e + 1.5, y2 + 2, 10, 'lampas');
    for (const [u, v] of [[a + 2, c + 3], [b - 3, c + 3], [a + 3, e - 3]]) Z.sudL(u, v, y);
    Z.vec('truhla', b - 1.5, e - 2, y, Math.PI, 0.55, 0.7); Z.truhly.push([b - 1.5, e - 2, y]);
    Z.kapitanPoz = [CU + 11, c + 8, y2]; Z.kapitanVyska = y2;
    Z.kapDvere = [CU + 7.3, e + 0.8, y]; Z.kapPoschodie = [a - 1.8, c + 2, y2];
    miesto('postel', a + 2, c + 1.7, y2, 0, 1);
  }
  // signalny ohen (zvon + koš) na vychode, dielna s kovadlinou sa neuvazuje
  { const u = U1 - 5, v = V1 - 5;
    Z.d('kos', u, v, TY); Z.k(u - 0.8, u + 0.8, v - 0.8, v + 0.8, TY, TY + 2.2); Z.luc(u, v, TY + 2.2, 22, 'ohen'); Z.signalKos = [u, v, TY];
    Z.stlp(U0 + 6, V1 - 6, TY, TY + 4.6, 0.3); Z.d('stol', U0 + 6, V1 - 6, TY + 3.3, 0, 0.4, 0.05, 0.1, 0x8a6a34);   // tyc so zvonom
    Z.d('kol', U0 + 6, V1 - 6, TY + 3.6, 0, 0.5, 0.7, 0.5, 0x8a6a34);
  }
  for (const [u, v] of [[CU + 4, V0 + 20], [CU + 15.5, CV + 8], [U0 + 7, CV - 1]]) Z.ukryt(u, v, TY);
  Z.vec('studna', CU - 8, CV + 2, TY, 0.3, 1.15, 0.95);
  Z.vec('ohnisko', CU - 4, CV - 4, TY, 0, 1.1, 0.5); Z.luc(CU - 4, CV - 4, TY + 1, 15, 'ohen'); miesto('ohen', CU - 4, CV - 4, TY, 0, 1);
  for (const [u, v, ry] of [[CU - 7.4, CV - 4, Math.PI / 2], [CU - 0.6, CV - 4, Math.PI / 2], [CU - 4, CV - 0.6, 0]]) Z.vec('lavica', u, v, TY, ry, 0.3, 0.45);
  miesto('kocky', CU - 7.4, CV - 4.8, TY, 1, 0); miesto('straz', CU, V1 - 2.5, TY, 0, 1); miesto('straz', CU, V1 + 3, TY, 0, 1);
  // zbrojnica nema vlastne miesto v sidle; sklad prace
  for (const [u, v] of [[U1 - 6, V0 + 4], [U1 - 3.4, V0 + 4.5]]) { Z.sudL(u, v, TY); }
  miesto('sklad', U1 - 5, V0 + 6.5, TY, 0, 1);
  // cesta zdola k bráne: zabradlie z lavic a lampasy podel schodov
  for (let i = 0; i < 5; i++) Z.svetlo('lampas', CU + (i % 2 ? 6.4 : -6.4), V1 + 14 + i * 9, ty(CU, V1 + 14 + i * 9) - 0.2, 0, 10);

  // ======================= VAZENIE (4 klietky, vychod) =======================
  { const u0 = 76, v0 = -8, v1 = -3, yf = Math.max(ty(76, -8), ty(97, -8), ty(76, 6), ty(97, 6)) + 0.3;
    Z.molo(75, 97, v0 - 1, 6.5, yf, { dno: Math.min(ty(75, -9), ty(97, 6.5)) - 1.2 });
    for (let i = 0; i < 4; i++) {
      const a = u0 + i * 5, b = a + 4.6, dv = a + 1.4;
      const pas = (p, q, r, s) => {
        Z.k(p, q, r, s, yf, yf + 2.8);
        const poU = q - p > s - r, dl = poU ? q - p : s - r, n = Math.max(1, Math.round(dl));
        for (let j = 0; j < n; j++) Z.d('mreza_klietky', poU ? p + dl * (j + 0.5) / n : (p + q) / 2, poU ? (r + s) / 2 : r + dl * (j + 0.5) / n, yf, poU ? 0 : Math.PI / 2, dl / n, 1, 1);
      };
      pas(a, b, v0, v0 + 0.15); pas(a, a + 0.15, v0, v1); pas(b - 0.15, b, v0, v1);
      pas(a, dv, v1 - 0.15, v1); pas(dv + 1.6, b, v1 - 0.15, v1);
      Z.box('doska', a, b, v0, v1, yf + 2.8, yf + 2.92, DREVO_T[2]);
      Z.vec('lavica', (a + b) / 2, v0 + 0.6, yf, 0, 0.2, 0.4);
      const dvere = Z.k(dv, dv + 1.6, v1 - 0.15, v1, yf, yf + 2.8);
      Z.klietky.push({ u: (a + b) / 2, v: (v0 + v1) / 2, y: yf, pant: [dv, v1 - 0.07], dvere });
    }
    Z.trup(86, -5.5, 24, 9, yf + 3.0, 2.0, 'u', TRUPY[4]);
    for (const [u, v] of [[75.5, -8.5], [96.5, -8.5], [75.5, 6], [96.5, 6]]) Z.stlp(u, v, yf, yf + 3.1, 0.34);
    Z.luc(86, 2.5, yf + 2.2, 10, 'lampas'); Z.luc(79, -1, yf + 1.2, 6, 'lampas');
    Z.svetlo('lampas', 74.6, 0, yf, Math.PI / 2, 10);
    Z.vec('stol', 90, 3.4, yf, 0, 0.9, 0.9); miesto('straz', 86, 3.4, yf, 0, -1); miesto('straz', 78, 3.4, yf, 0, -1);
    Z.vstup('W', 75, 97, 3, 6, yf, ty);
    zapis(74, 98, -10, 8);
    Z.vazenieYf = yf;
  }

  // ======================= MOSTY (visute) =======================
  const hr = (x, z) => ty(x, z);
  Z.most('u', 40, 0.8, 23.2, hr(0.8, 40) + 0.15, hr(23.2, 40) + 0.15, 2.4, 1.1);            // B1 pri rokline R1 (sever)
  Z.most('u', 56, 0.8, 23.2, hr(0.8, 56) + 0.15, hr(23.2, 56) + 0.15, 2.4, 1.1);            // B2
  Z.most('v', 84, 8.8, 31.2, hr(84, 8.8) + 0.15, hr(84, 31.2) + 0.15, 2.4, 1.2);            // B3 cez R2
  Z.most('v', 64, 8.8, 31.2, hr(64, 8.8) + 0.15, hr(64, 31.2) + 0.15, 2.0, 1.2);            // B4 uzsi
  zapis(-1, 25, 38, 42); zapis(-1, 25, 54, 58); zapis(82.5, 85.5, 7, 33); zapis(62.5, 65.5, 7, 33);
  // skalne veze pri moste: balvany
  for (const [u, v, r] of [[-1, 36, 1.8], [25, 42, 2], [-2, 58, 1.8], [26, 52, 1.7], [62, 6, 1.9], [86, 34, 1.8]]) Z.d('skala', u, v, hr(u, v) + r * 0.3, rnd() * 6, r * 2.2, r * 1.8, r * 2, vyber(SKALA));

  // ======================= STRAZNE POSTY NA KOPCOCH =======================
  const posty = [];
  for (const [pu, pv, , ] of KOPCE) {
    const g = ty(pu, pv), y = g + 6.6, h = 2.1;
    for (const a of [-1, 1]) for (const b of [-1, 1]) Z.pilota(pu + a * 1.9, pv + b * 1.9, g - 1.5, y + 2.6, 0.38);
    Z.podlaha(pu - 2.4, pu + 2.4, pv - 2.4, pv + 2.4, y, 0.3, 'u');
    for (const [a, b, c, e] of [[pu - 2.4, pu + 2.4, pv - 2.4, pv - 2.15], [pu - 2.4, pu + 2.4, pv + 2.15, pv + 2.4], [pu - 2.4, pu - 2.15, pv - 2.15, pv + 2.15]]) Z.panel(a, b, c, e, y, y + 1.05, DREVO_T);
    Z.panel(pu + 2.15, pu + 2.4, pv - 2.15, pv - 0.8, y, y + 1.05, DREVO_T); Z.panel(pu + 2.15, pu + 2.4, pv + 0.8, pv + 2.15, y, y + 1.05, DREVO_T);
    Z.trup(pu, pv, 7.2, 6.2, y + 2.6, 1.9, 'u', vyber(TRUPY), false);
    Z.schody(pu + 2.4, pu + 2.4 + (y - g) / 0.42, pv - 0.75, pv + 0.75, g - 1.2, y, g + 0.05, 'u');
    Z.svetlo('lampas', pu - 1.5, pv - 1.5, y, Math.PI / 4, 15); Z.luc(pu, pv, y + 2.6, 13, 'ohen');
    miesto('straz', pu, pv, y, 0, 1);
    posty.push([pu, pv, y, g]);
  }
  Z.posty = posty;
  zapis(-72, -60, 2, 14); zapis(92, 104, 36, 48); zapis(24, 36, -110, -98);

  // ======================= DOMY A CHATRCE Z TROSIEK PO SVAHOCH =======================
  // trasy ciest (nahlad pre zaber miesta: domy nestoja na hlavnych cestach)
  const spine = [[-46, 72], [-44, 66], [-30, 56], [-14, 56], [4, 55], [0.5, 40], [23.5, 40], [30, 34], [34, 22], [36, 8], [38, -6], [40, -14]];
  const bypass = [[-52, 44], [-48, 24], [-34, 6], [-14, -8], [8, -16], [26, -12]];
  const nablizko = (u, v, m) => [spine, bypass].some(ch => ch.some((p, i) => i && vzdUsecka(u, v, ch[i - 1][0], ch[i - 1][1], p[0], p[1]) < m));
  const vRokline = (u0, u1, v0, v1, m = 3.5) => { for (let a = u0 - m; a <= u1 + m; a += 3) for (let b = v0 - m; b <= v1 + m; b += 3) if (rokliny(a, b)[1] > 0.01) return true; return false; };
  let pocet = 0, pokusy = 0;
  while (pocet < 34 && pokusy++ < 9000) {
    const w = 4.4 + rnd() * 2.8, d = 3.8 + rnd() * 2.4, u0 = -92 + rnd() * 220, v0 = -88 + rnd() * 190, u1 = u0 + w, v1 = v0 + d, cu = u0 + w / 2, cv = v0 + d / 2;
    const vysoko = rnd() < 0.2, ext = vysoko ? 8.4 : 3, R = [u0 - ext, u1 + ext, v0 - ext, v1 + ext];
    if (maskaMesta(cu, cv) < 0.97 || Math.hypot(cu - SIDLO.u, cv - SIDLO.v) < SIDLO.pata + 7) continue;
    if ([[u0, v0], [u1, v0], [u0, v1], [u1, v1]].some(([a, b]) => Math.hypot(a - BASEN.x, b - BASEN.z) < 92)) continue;
    if (vRokline(u0, u1, v0, v1) || nablizko(cu, cv, 5 + Math.max(w, d) / 2)) continue;
    const g = [ty(u0, v0), ty(u1, v0), ty(u0, v1), ty(u1, v1), ty(cu, cv)];
    if (Math.max(...g) - Math.min(...g) > (vysoko ? 3.4 : 2.6)) continue;
    if (!volne(R, 3.5)) continue;
    const r = rnd(), strecha = r < 0.5 ? 'trup' : r < 0.78 ? 'plachta' : 'sedlo';
    Z.dom(u0, u1, v0, v1, { strecha, vysoko, vyska: 2.4 + rnd() * 0.5 });
    if (vysoko) zapis(...R);
    pocet++;
  }
  Z.pocetDomov = pocet;
  // vonkajsie ohniska s lavicami (kde boli miesta ohna)
  for (const m of MIESTA.filter(m => m.typ === 'ohen' && m.u > -40 && m.v > -85)) {
    if (m.y < 0 || !volne([m.u - 1.2, m.u + 1.2, m.v - 1.2, m.v + 1.2], 0.2)) continue;
    Z.vec('ohnisko', m.u, m.v, m.y, 0, 1.1, 0.5); Z.luc(m.u, m.v, m.y + 1, 14, 'ohen'); zapis(m.u - 1.4, m.u + 1.4, m.v - 1.4, m.v + 1.4);
    Z.vec('lavica', m.u + 2, m.v, m.y, Math.PI / 2, 0.3, 0.45); Z.vec('lavica', m.u - 2, m.v, m.y, Math.PI / 2, 0.3, 0.45);
  }
  // ukryte miesta: kopky debien (tiche cesty)
  for (const [u, v] of [[-30, 30], [-5, 22], [-72, 56], [-44, 20], [60, 56], [18, -30], [-20, -26], [70, -24], [104, 20], [-44, 86]]) {
    if (maskaMesta(u, v) < 0.9 || rokliny(u, v)[1] > 0.01 || Math.hypot(u - BASEN.x, v - BASEN.z) < 88 || !volne([u - 2.6, u + 2.6, v - 2.6, v + 2.6], 0.5)) continue;
    Z.ukryt(u, v, ty(u, v)); zapis(u - 2.6, u + 2.6, v - 2.6, v + 2.6);
  }
  // vraky ako kulisa: polovica trupu a sťažen v pristave (nad vodou nie, na sekom brehu)
  for (const [u, v, ry] of [[-26, 112, 0.5], [-34, 128, -0.3]]) {
    if (Math.hypot(u - BASEN.x, v - BASEN.z) < 84 || !volne([u - 6, u + 6, v - 6, v + 6], 0)) continue;
    const g = ty(u, v); Z.d('trup', u, v, g - 0.4, ry, 5, 3.2, 14, 0x4d4a42, 0, Math.PI * 0.12); Z.d('kol', u + 1, v - 2, g + 4, 0, 0.5, 11, 0.5, DREVO_T[0], 0.1); zapis(u - 6, u + 6, v - 6, v + 6);
  }
  return Z;
}

// ---- navigacne body (pre AI): pomenovane uzly, potom cesty ako retazce ----
function uzlyCesty(Z) {
  const Y = PRISTAV_Y, y2 = Z.kapitanVyska;
  uz('m1', -100, 54, Y); uz('m2', -100, 72, Y); uz('m3', -100, 98.5, Y); uz('m4', -100, 112, Y); uz('m5', -100, 120.2, Y);
  uz('lod1', -96.9, 100, 1.72); uz('lod2', -93.5, 100, 1.66); uz('lod3', -93.5, 95, 1.66); uz('lod4', -93.5, 105.5, 1.66);
  uz('e1', -80, 72.2, Y); uz('e2', -62, 72.2, Y); uz('e3', -47, 72.2, Y);
  uz('w1', -115, 98.2, Y); uz('w2', -132, 98.2, Y); uz('w3', -146, 98.2, Y);
  uz('q5', -34, 92); uz('q6', -30, 104); uz('d1', -34, 110, Y); uz('d2', -50, 110, Y); uz('d3', -57, 110, Y); uz('d3b', -60, 116, Y); uz('d3c', -67, 116, Y); uz('dm', -67, 110, Y); uz('d4', -67, 104, Y);
  uz('pl', -44, 66); uz('pl2', -41, 57.5); uz('kr', -39.5, 71, Z.krcmaYf); uz('q2', -30, 56); uz('zb', -23, 55.8); uz('q3', -14, 56); uz('ku', 0, 58); uz('q4', -2, 54.5);
  uz('sk', -49, 58.2); uz('skv', -49, 50);
  uz('b1w', 1.4, 40); uz('b1e', 22.6, 40); uz('b2w', 1.4, 56); uz('b2e', 22.6, 56);
  uz('u1', 30, 34); uz('u2', 34, 22); uz('u3', 36, 8); uz('u4', 38, -6); uz('g1', 40, -14); uz('g2', 40, -20, TY); uz('g3', 40, -27, TY);
  uz('sw', -63, 61); uz('x1', -65, 46); uz('x1b', -64, 33); uz('x2', -50, 20); uz('x3', -34, 6); uz('x4', -14, -8); uz('x5', 8, -16); uz('x6', 26, -12);
  uz('p1b', -58, 24);
  uz('m45', 50, 36); uz('s2a', 70, 36); uz('s2b', 90, 38);
  uz('b3n', 84, 7.5); uz('b3s', 84, 32.5); uz('b4n', 64, 7.5); uz('b4s', 64, 32.5);
  uz('v1', 60, 0); uz('v2', 74, 1); uz('v3', 86, 1.0, Z.vazenieYf); uz('v4', 95, 1.0, Z.vazenieYf);
  uz('n1', 100, -6); uz('n2', 94, -40); uz('n3', 72, -82); uz('n4', 46, -98); uz('n5', 36, -100);
  uz('f1', 31, -27, TY); uz('f2', 49, -27, TY); uz('f3', 52, -38, TY); uz('f4', 30, -36, TY); uz('fm', 40, -33, TY); uz('f5', 30, -42, TY); uz('fb', 40, -43, TY);
  uz('cd', 47.3, -43.4, TY + 0.1); uz('ci', 47.3, -49, TY + 0.1);
  uz('cs1', 38.8, -43.5, TY + 0.4); uz('cs2', 38.8, -55.4, y2 - 0.15); uz('cw', 42.4, -56, y2); uz('cb', 44, -42.7, y2); uz('cu', 47.3, -44.2, y2); uz('ck', 48, -50, y2);
  uz('os1a', 23.2, -28.5, TY); uz('os1', 23.2, -31.2, TY + 0.3); uz('os1b', 23.2, -43.4, OY - 0.3); uz('os2a', 56.8, -28.5, TY); uz('os2', 56.8, -31.2, TY + 0.3); uz('os2b', 56.8, -43.4, OY - 0.3);
  uz('o1', 33, -20.6, OY); uz('o2', 40, -20.6, OY); uz('o3', 47, -20.6, OY); uz('o4', 23, -20.6, OY); uz('o5', 57, -20.6, OY);
  uz('o4b', 20.8, -24.5, OY); uz('o5b', 59.2, -24.5, OY); uz('o6', 20.8, -30, OY); uz('o7', 20.8, -43.4, OY); uz('o8', 21, -59.2, OY); uz('o9', 40, -59.2, OY); uz('o10', 59, -59.2, OY); uz('o11', 59.2, -43.4, OY); uz('o12', 59.2, -30, OY);
  Z.posty.forEach(([pu, pv, y, g], i) => { uz('ps' + i + 't', pu, pv, y); uz('ps' + i + 'b', pu + 2.6 + (y - g) / 0.42 - 1, pv, g + 0.1); cesta('ps' + i + 'b', 'ps' + i + 't'); });
  // cesty (retazce)
  cesta('m1', 'm2', 'm3', 'm4', 'm5'); cesta('m2', 'e1', 'e2', 'e3', 'pl'); cesta('m3', 'lod1', 'lod2'); cesta('lod2', 'lod3'); cesta('lod2', 'lod4'); cesta('m3', 'w1', 'w2', 'w3');
  cesta('e3', 'q5', 'q6', 'd1', 'd2', 'd3', 'd3b', 'd3c', 'dm', 'd4');
  cesta('pl', 'sk', 'skv'); cesta('pl', 'kr'); cesta('pl', 'pl2', 'q2', 'zb', 'q3', 'ku', 'q4');
  cesta('q4', 'b1w', 'b1e', 'u1'); cesta('q4', 'b2w', 'b2e', 'u1'); cesta('u1', 'u2', 'u3', 'u4', 'g1', 'g2', 'g3');
  cesta('pl', 'sw', 'x1', 'x1b', 'x2', 'x3', 'x4', 'x5', 'x6', 'g1'); cesta('x2', 'p1b', 'ps0b');
  cesta('u1', 'm45', 's2a', 'b4s', 'b4n', 'v1'); cesta('s2a', 's2b', 'b3s', 'b3n', 'v3'); cesta('s2b', 'ps1b');
  cesta('u4', 'v1', 'v2', 'v3', 'v4'); cesta('v4', 'n1', 'n2', 'n3', 'n4', 'n5', 'ps2b');
  cesta('g3', 'f1'); cesta('g3', 'f2'); cesta('g3', 'fm', 'f4', 'f1'); cesta('fm', 'f3', 'f2'); cesta('f4', 'f5'); cesta('fm', 'cs1', 'cs2', 'cw', 'ck', 'cu', 'cb'); cesta('f3', 'cd', 'ci'); cesta('fm', 'fb');
  cesta('f1', 'os1a', 'os1', 'os1b', 'o7'); cesta('f2', 'os2a', 'os2', 'os2b', 'o11');
  cesta('o6', 'o4b', 'o4', 'o1', 'o2', 'o3', 'o5', 'o5b', 'o12', 'o11', 'o10', 'o9', 'o8', 'o7', 'o6');
}
const Y1 = () => PRISTAV_Y;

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

export const ZONY = { pevnost: postavOsadu(), veza: postavVezu(), jaskyna: postavJaskynu() };
uzlyCesty(ZONY.pevnost);

// zona (u, v) <-> lokalne suradnice ostrova (x, z)
export function naOstrov(Z, u, v) { const c = Math.cos(Z.a), s = Math.sin(Z.a); return [Z.x + u * c + v * s, Z.z - u * s + v * c]; }
export function doZony(Z, x, z) { const c = Math.cos(Z.a), s = Math.sin(Z.a), dx = x - Z.x, dz = z - Z.z; return [dx * c - dz * s, dx * s + dz * c]; }

// =====================================================================================
//             Body pre AI pirátov - v suradniciach zony pevnosti [u, v, y] (= lokalne x, z ostrova)
// =====================================================================================
const ZP = ZONY.pevnost, Y = PRISTAV_Y, [CU, CV] = [SIDLO.u, SIDLO.v], U0 = CU - 20, U1 = CU + 20, V0 = CV - 20, V1 = CV + 20;
const mena = Object.keys(UZ), idx = Object.fromEntries(mena.map((m, i) => [m, i]));
const hr = new Set();
for (const ch of CESTY) for (let i = 1; i < ch.length; i++) { const a = idx[ch[i - 1]], b = idx[ch[i]]; if (a !== undefined && b !== undefined && a !== b) hr.add(Math.min(a, b) + ',' + Math.max(a, b)); }
// navigacne body strazneho veze (zona 'veza' v jej suradniciach)
const UZLY_VEZA = [[-5, 4.5, 26], [4.45, 4.45, 29.4], [4.45, -4.45, 32.8], [-4.45, -4.45, 36], [-1.5, -4.4, 36], [-1.5, -2, 36], [1.5, -1.5, 36], [-1.5, 1.5, 36],
  [-8, 2, 26], [-6, 8, 26], [-40, 12, 12], [-66, 16, 0.9]];
const posteleBez = ZP.postele.filter(p => p[2] < TY + 2).sort((a, b) => Math.hypot(a[0] - CU, a[1] - CV) - Math.hypot(b[0] - CU, b[1] - CV));
const kasarenBed = posteleBez;
export const AI = {
  hliadky: [
    { meno: 'ochodza', body: [[20, -26, OY], [20, -56, OY], [40, -60, OY], [60, -56, OY], [60, -26, OY], [52, -20, OY], [28, -20, OY]] },
    { meno: 'nadvorie', body: [[27, -27, TY], [49, -27, TY], [52, -38, TY], [40, -34, TY], [30, -36, TY]] },
    { meno: 'vazenie', body: [[80, 2.5, ZP.vazenieYf], [93, 2.5, ZP.vazenieYf]] },
    { meno: 'zadny_dvor', body: [[26, -42, TY], [26, -34, TY], [36, -34, TY], [36, -42, TY]] },
    { meno: 'molo', body: [[-100, 54, Y], [-100, 96, Y], [-100, 118, Y], [-106, 120.3, Y]] },
    { meno: 'brana_dole', body: [[40, -14, TY], [36, 8, teren(36, 8)], [30, 34, teren(30, 34)], [-30, 56, teren(-30, 56)], [-46, 72, teren(-46, 72)], [-100, 72, Y]] },
  ],
  // stojaci strazcovia: [u, v, y, du, dv] (du, dv = kam sa pozera); pozor: pevnostnych je presne 11 (indexy veze/jaskyne nasleduju)
  straze: [
    [CU - 3, V1 + 5.5, TY, 0, 1], [CU + 3, V1 + 5.5, TY, 0, 1], [U0 + 5, V1, OY, -1, 1], [U1 - 5, V1, OY, 1, 1], [U0 + 1, V1 - 1, OY + 0.2, -1, 1],
    [U1 - 1, V1 - 1, OY + 0.2, 1, 1], [U1 - 1, V0 + 1, OY + 0.2, 1, -1], [CU + 12, CV + 4, TY, 1, 0], [-98.9, 82, Y, 1, 0],
    [CU + 11, V0 + 11, ZP.kapitanVyska, 0, 1], [-98.6, 103, Y, 1, 0],
  ],
  kapitan: [CU + 11, V0 + 11, ZP.kapitanVyska, 0, 1],
  pakaBrany: ZP.pakaBrany,
  poklop: ZP.poklopMiesto, vstupZaPoklopom: ZP.zaPoklopom,
  brana: { u0: CU - 4, u1: CU + 4, v: V1, y0: TY - 1, vrch: TY + 4.4, pant: [[CU - 4, V1], [CU + 4, V1]] },
  pristav: {
    obchodnik: [-35.4, 57, teren(-35.4, 57)], lodiar: [-58, 109.5, Y], ohnisko: [-48, 68, teren(-48, 68)], krcmar: [-26.2, 70.4, ZP.krcmaYf],
    nastenka: [-52.5, 64.5, teren(-52.5, 64.5)],
  },
  vyplavanie: [[-93.5, 125], [-108, 150]],           // dalej po vjazde (cierny_zub.VJAZD)
  lana: [[-98.2, 93.5, Y + 0.7], [-98.2, 106.5, Y + 0.7]],
  kotva: [-94.6, 104.8, 1.66],
  uzly: { pevnost: mena.map(m => UZ[m]), veza: UZLY_VEZA, jaskyna: [] },
  uzlyMena: idx,
  hrany: { pevnost: [...hr].map(s => s.split(',').map(Number)), veza: UZLY_VEZA.slice(0, 10).map((_, i) => [i, i + 1]).filter(([a]) => a < 9), jaskyna: [] },
  miesta: MIESTA,
  zbrojnica: { u: ZP.zbrojnica.u, v: ZP.zbrojnica.v, y: ZP.zbrojnica.y, stojany: ZP.stojany },
  postele: kasarenBed,
  kolizieLode: [],        // [u, v, r, lodPevnosti?] kruhy pre kanoe okolo mol a kotviacej lode
};
// kruhy pre lode okolo mol a kotviacej lode
for (let v = 50; v <= 122; v += 3) AI.kolizieLode.push([-100, v, 2.7]);
for (let u = -98; u <= -46; u += 3) AI.kolizieLode.push([u, 72.2, 2.7]);
for (let u = -150; u <= -103; u += 3) AI.kolizieLode.push([u, 98.2, 2.7]);
for (let u = -110; u <= -90; u += 3) AI.kolizieLode.push([u, 120.2, 2.7]);
for (let u = -72; u <= -52; u += 3) for (let v = 101; v <= 117; v += 4) AI.kolizieLode.push([u, v, 3]);
for (let v = LOD.v - 7; v <= LOD.v + 7; v += 2.8) AI.kolizieLode.push([LOD.u, v, 2.7, true]);
