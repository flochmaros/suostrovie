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
const DREVO = [0x8a5f3a, 0x74502f, 0x9a6d44], DREVO_T = [0x55391f, 0x4a311c, 0x62432a];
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
  return Z;
}

// =====================================================================================
//                                    PEVNOST (Cierny zub)
// =====================================================================================
export const F = { x: 5, z: -8, a: -Math.PI / 4 };
export const TY = 14, OY = 20;                       // nadvorie, ochodza
export const PRISTAV_Y = 1.8;
export const MOLO = { v0: 97, v1: 142, u: 2.1 };
export const LOD = { u: 5.9, v: 124 };               // kotviaca piratska lod (provou von z pristavu)

function postavPevnost() {
  s0 = 4101;
  const Z = zona('pevnost', 'cierny_zub', F.x, F.z, F.a);
  const H = 2.2, W = 56, D = 48;                     // pol hrubky muru, osi murov
  // ---- hradby ----
  Z.mur(-51, -11, D - H, D + H, 12, OY); Z.mur(11, 51, D - H, D + H, 12, OY);
  Z.mur(-51, 51, -D - H, -D + H, 12, OY);
  Z.mur(-W - H, -W + H, -43, 43, 12, OY); Z.mur(W - H, W + H, -43, 43, 12, OY);
  // rohove veze: rovnaka vyska ako ochodza (da sa obist dookola), nad nimi strieska na stlpoch
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const cu = su * W, cv = sv * D;
    Z.mur(cu - 5, cu + 5, cv - 5, cv + 5, 11, OY);
    for (const a of [-1, 1]) for (const b of [-1, 1]) Z.stlp(cu + a * 3.6, cv + b * 3.6, OY, OY + 3.4, 0.35);
    Z.strecha(cu - 4.4, cu + 4.4, cv - 4.4, cv + 4.4, OY + 3.4, 2.4, 'u');
    // zuby na vonkajsich stranach veze
    if (sv > 0) { Z.zuby(cu - 5, cu - 0.9, cv + 4.5, cv + 5, OY); Z.zuby(cu + 0.9, cu + 5, cv + 4.5, cv + 5, OY); }   // medzera = delo
    else Z.zuby(cu - 5, cu + 5, cv - 5, cv - 4.5, OY);
    Z.zuby(su > 0 ? cu + 4.5 : cu - 5, su > 0 ? cu + 5 : cu - 4.5, Math.min(cv - sv * 5, cv + sv * 4.5), Math.max(cv - sv * 5, cv + sv * 4.5), OY);
    Z.svetlo('fakla', cu - su * 3.6, cv - sv * 1.5, OY, 0, 10);
  }
  // zuby na hradbach (na cele medzery pre dela)
  for (const s of [-1, 1]) {
    for (const [a, b] of [[11, 19.1], [20.9, 33.1], [34.9, 51]]) Z.zuby(s > 0 ? a : -b, s > 0 ? b : -a, D + H - 0.45, D + H, OY);
    Z.zuby(s > 0 ? W + H - 0.45 : -W - H, s > 0 ? W + H : -W - H + 0.45, -43, 43, OY);
  }
  Z.zuby(-51, 51, -D - H, -D - H + 0.45, OY);
  // ---- hlavna brana: dve veze a most nad priechodom ----
  for (const s of [-1, 1]) {
    Z.mur(s > 0 ? 4 : -11, s > 0 ? 11 : -4, D - 4, D + 4.5, 12, OY);
    Z.zuby(s > 0 ? 4 : -11, s > 0 ? 11 : -4, D + 4.05, D + 4.5, OY);
    Z.vec('vlajka', s * 9.6, D + 2.5, OY, s > 0 ? 0 : Math.PI, 0.12, 7);
    Z.svetlo('fakla', s * 6, D + 6, TY - 0.5, 0, 11);                 // pred branou
    Z.svetlo('lampas', s * 5.4, D - 5, TY, Math.PI, 10);             // za branou
  }
  Z.mur(-4, 4, D - H, D + H, 18.4, OY, { vrch: false });
  Z.zuby(-4, 4, D + H - 0.45, D + H, OY);
  Z.box('doska', -3.4, 3.4, D + H, D + H + 0.12, 18.7, 19.9, DREVO_T[0]);                    // stit nad branou
  // ---- schody na ochodzu ----
  Z.schody(-26, -15, 43.3, D - H, TY, TY, OY, 'u'); Z.mur(-15, -11, 43.3, D - H, TY, OY);
  Z.schody(15, 26, 43.3, D - H, TY, OY, TY, 'u'); Z.mur(11, 15, 43.3, D - H, TY, OY);
  Z.schody(18, 30, -D + H, -43.3, TY, OY, TY, 'u'); Z.mur(15, 18, -D + H, -43.3, TY, OY);
  Z.schody(-W + H, -51.3, -4, 8, TY, TY, OY, 'v'); Z.mur(-W + H, -51.3, 8, 11, TY, OY);
  Z.schody(51.3, W - H, 2, 14, TY, OY, TY, 'v'); Z.mur(51.3, W - H, -1, 2, TY, OY);

  // ---- KRCMA (vlavo vpredu): otvoreny pristresok s vycapom ----
  Z.stena(-45, -44.5, 10, 30, TY, 17.6); Z.stena(-44.5, -34, 29.5, 30, TY, 17.6);
  for (const v of [10.4, 20, 29.6]) Z.stlp(-30.4, v, TY, 17.8);
  for (const u of [-44.6, -37.5]) Z.stlp(u, 10.4, TY, 17.8);
  Z.strecha(-45.4, -29.8, 9.6, 30.4, 17.8, 3.2, 'v', SLAMA);
  Z.stena(-41.5, -40.8, 13, 23, TY, 15.15, DREVO_T);                                             // vycap
  Z.podlaha(-41.8, -40.5, 12.8, 23.2, 15.25, 0.14);
  for (let v = 13; v <= 26; v += 1.15) Z.sud(-43.6, v, TY);
  for (const [u, v] of [[-36, 14], [-35.5, 21], [-37, 26.5]]) {
    Z.vec('stol', u, v, TY, Math.PI / 2 + (rnd() - 0.5) * 0.3, 0.6, 0.9);
    Z.vec('lavica', u - 1.15, v, TY, Math.PI / 2); Z.vec('lavica', u + 1.15, v, TY, Math.PI / 2);
  }
  Z.svetlo('lampas', -31.2, 15, TY, Math.PI / 2, 11);
  // ---- ohnisko uprostred nadvoria ----
  Z.vec('ohnisko', -8, 10, TY, 0, 1.1, 0.5);
  Z.svetlo('ohen', -8, 10, TY + 1, 0, 17);
  for (const [u, v, ry] of [[-11.2, 10, Math.PI / 2], [-4.8, 10, Math.PI / 2], [-8, 13.4, 0]]) Z.vec('lavica', u, v, TY, ry, 0.3, 0.45);
  Z.vec('studna', 9, 14, TY, 0.3, 1.15, 0.95);

  // ---- KASARNE (vlavo vzadu): dlhy dom s postelami, predne aj zadne dvere ----
  Z.stena(-45, -36, -22.4, -22, TY, 17.2); Z.stena(-33.4, -23, -22.4, -22, TY, 17.2);
  Z.stena(-45, -42, -35, -34.6, TY, 17.2); Z.stena(-39.6, -23, -35, -34.6, TY, 17.2);
  Z.stena(-45, -44.6, -34.6, -22.4, TY, 17.2); Z.stena(-23.4, -23, -34.6, -22.4, TY, 17.2);
  Z.stena(-36, -33.4, -22.4, -22, 16.5, 17.2); Z.stena(-42, -39.6, -35, -34.6, 16.5, 17.2);          // preklady
  Z.strecha(-45.2, -22.8, -35.2, -21.8, 17.2, 2.8, 'u');
  for (const u of [-43.4, -38, -31, -28, -25]) { Z.vec('postel', u, -32.8, TY, 0, 0.5, 0.55); (Z.postele ??= []).push([u, -32.8, TY]); }
  for (const u of [-43.4, -31, -28, -25]) { Z.vec('postel', u, -24.3, TY, Math.PI, 0.5, 0.55); Z.postele.push([u, -24.3, TY]); }
  Z.vec('truhla', -34.5, -34, TY, 0, 0.5, 0.7);
  Z.svetlo('lampas', -32.6, -20.8, TY, 0, 8);

  // ---- SKLAD KORISTI (vpravo vpredu) ----
  Z.stena(25, 45, 29.6, 30, TY, 17.8, DREVO_T); Z.stena(44.6, 45, 9, 29.6, TY, 17.8, DREVO_T); Z.stena(25, 45, 9, 9.4, TY, 17.8, DREVO_T);
  Z.stena(25, 25.4, 9.4, 15, TY, 17.8, DREVO_T); Z.stena(25, 25.4, 23, 29.6, TY, 17.8, DREVO_T);
  Z.stlp(25.2, 15, TY, 18); Z.stlp(25.2, 23, TY, 18);
  Z.strecha(24.6, 45.4, 8.6, 30.4, 17.8, 3, 'v');
  for (let u = 28; u <= 43; u += 1.05) { Z.sud(u, 28.6, TY); if (rnd() > 0.5) Z.sud(u + 0.4, 27.5, TY); }
  for (let u = 28; u <= 41; u += 1.6) { Z.debna(u, 10.4, TY); if (rnd() > 0.45) Z.debna(u + 0.1, 10.4, TY + 1, 0.85); }
  for (const [u, v] of [[43, 14], [43, 17.5], [43, 21]]) { Z.vec('truhla', u, v, TY, -Math.PI / 2, 0.55, 0.7); (Z.truhly ??= []).push([u, v, TY]); }
  for (const [u, v] of [[33, 18], [36.5, 22], [37, 15]]) Z.vec('zelezo', u, v, TY, rnd() * 6, 0.65, 0.35, 1.2);
  Z.vec('kotva', 24.2, 26, TY, Math.PI / 2, 0.35, 2);
  Z.svetlo('lampas', 23.6, 13.5, TY, -Math.PI / 2, 10);

  // ---- VAZENIE (vpravo vzadu): 4 klietky pre namornikov, dvere do nadvoria (-u) ----
  Z.klietky = [];
  for (let i = 0; i < 4; i++) {
    const v0 = -37 + i * 6, v1 = v0 + 4.6, u0 = 36, u1 = 40.6, dv = v0 + 1.5;
    const pas = (a, b, c, d) => {                          // mreza ako stena
      Z.k(a, b, c, d, TY, TY + 2.8);
      const poU = b - a > d - c, dl = poU ? b - a : d - c, n = Math.max(1, Math.round(dl));
      for (let j = 0; j < n; j++) Z.d('mreza_klietky', poU ? a + dl * (j + 0.5) / n : (a + b) / 2, poU ? (c + d) / 2 : c + dl * (j + 0.5) / n, TY, poU ? 0 : Math.PI / 2, dl / n, 1, 1);
    };
    pas(u0, u1, v0, v0 + 0.15); pas(u0, u1, v1 - 0.15, v1); pas(u1 - 0.15, u1, v0, v1);
    pas(u0, u0 + 0.15, v0, dv); pas(u0, u0 + 0.15, dv + 1.6, v1);
    Z.podlaha(u0, u1, v0, v1, TY + 0.08, 0.12, 'v', DREVO_T);
    Z.box('doska', u0, u1, v0, v1, TY + 2.8, TY + 2.92, DREVO_T[2]);
    Z.d('lavica', u1 - 0.55, (v0 + v1) / 2, TY, Math.PI / 2);
    const dvere = Z.k(u0, u0 + 0.15, dv, dv + 1.6, TY, TY + 2.8);
    Z.klietky.push({ u: 38.4, v: (v0 + v1) / 2, y: TY, pant: [u0 + 0.07, dv], dvere });
  }
  for (const v of [-38, -31.6, -25.6, -19.6, -13.4]) Z.stlp(34.4, v, TY, 17.4, 0.28);
  Z.strecha(33.8, 41.6, -38.4, -13, 17.4, 1.8, 'v', SLAMA);
  Z.svetlo('lampas', 31.5, -25.6, TY, Math.PI / 2, 10);

  // ---- KAPITANOVA VEZA (vzadu v strede): prizemie + kajuta na poschodi s balkonom ----
  Z.mur(2, 14, -40, -39.2, TY, 17.6); Z.mur(2, 2.8, -39.2, -29, TY, 17.6); Z.mur(13.2, 14, -39.2, -29, TY, 17.6);
  Z.mur(2.8, 6.8, -29.8, -29, TY, 17.6); Z.mur(9.2, 13.2, -29.8, -29, TY, 17.6); Z.box('doska', 6.8, 9.2, -29.8, -29, 16.7, 17.6, DREVO_T[0]);
  Z.podlaha(2, 14, -40, -29, 18, 0.4, 'u');
  Z.podlaha(2, 16.4, -29, -26.4, 18, 0.35, 'u');                                                 // balkon
  for (const u of [2.3, 8.0, 13.7]) Z.stlp(u, -26.7, TY, 17.65, 0.3);
  Z.k(2, 14, -26.5, -26.35, 18, 18.95);
  for (let u = 2.2; u <= 14; u += 1.45) Z.d('kol', u, -26.45, 18.45, 0, 0.12, 0.9, 0.12, DREVO_T[0]);
  Z.d('doska', 8, -26.45, 18.92, 0, 12.1, 0.1, 0.18, DREVO_T[1]);
  Z.stena(2, 14, -40, -39.6, 18, 21, DREVO_T); Z.stena(2, 2.4, -39.6, -29, 18, 21, DREVO_T); Z.stena(13.6, 14, -39.6, -29, 18, 21, DREVO_T);
  Z.stena(2.4, 6.8, -29.4, -29, 18, 21, DREVO_T); Z.stena(9.2, 13.6, -29.4, -29, 18, 21, DREVO_T); Z.stena(6.8, 9.2, -29.4, -29, 20.4, 21, DREVO_T);
  Z.strecha(1.4, 14.6, -40.6, -28.4, 21, 3.4, 'v');
  Z.schody(14, 16.4, -39, -29, TY, TY, 18, 'v');
  Z.vec('stol', 8, -34.5, 18, 0, 0.9, 0.9); Z.vec('postel', 3.4, -38, 18, 0, 0.5, 0.55);
  Z.vec('truhla', 12.4, -38.6, 18, 0, 0.55, 0.7); Z.vec('sud', 12.8, -31, 18, 1, 0.43, 1.1);
  Z.vec('vlajka', 8, -34.5, 24.4, 0);
  Z.svetlo('lampas', 3.2, -27.4, 18, 0, 9); Z.svetlo('lampas', 11.6, -37.8, 18, -Math.PI / 2, 7);
  Z.vec('sud', 4.2, -31, TY, 0, 0.43, 1.1); Z.debna(11.8, -38, TY);

  // ---- KOLNA s poklopom tajnej chodby (tmavy zadny kut) ----
  Z.stena(-17, -9, -45.4, -45, TY, 16.8, DREVO_T); Z.stena(-17, -16.6, -45, -37, TY, 16.8, DREVO_T);
  Z.stena(-17, -9, -37.4, -37, TY, 16.8, DREVO_T); Z.stena(-9.4, -9, -45, -42.4, TY, 16.8, DREVO_T); Z.stena(-9.4, -9, -40, -37.4, TY, 16.8, DREVO_T);
  Z.strecha(-17.3, -8.7, -45.7, -36.7, 16.8, 1.8, 'u', SLAMA);
  for (let i = 0; i < 5; i++) Z.box('doska', -14 + i * 0.4, -13.62 + i * 0.4, -42, -40, TY, TY + 0.12, DREVO[i % 3]);    // poklop
  Z.box('blok', -13.9, -12.1, -41.6, -41.45, TY + 0.1, TY + 0.17, 0x33343a); Z.box('blok', -13.9, -12.1, -40.5, -40.35, TY + 0.1, TY + 0.17, 0x33343a);
  Z.debna(-15.8, -44, TY); Z.sud(-15.8, -38.5, TY); Z.sud(-10.4, -44.2, TY);

  // ---- stany a ukryty (tiche cesty) ----
  for (const [u, v, ry] of [[18, -6, -1.2], [-22, -6, 1.5], [18, 34, 3.3], [-44, -4, 1.55]]) { Z.d('stan', u, v, TY, ry); Z.k(u - 1.3, u + 1.3, v - 1.1, v + 1.1, TY, TY + 1.7); }
  for (const [u, v] of [[-20, -38], [-4, -43], [22, -33], [27, -8], [-18, 33], [31, 38], [-48, -28], [-40, 3], [2, -12], [-34, -14], [44, 38], [-28, 38]]) Z.ukryt(u, v, TY);
  for (const [u, v] of [[-50, 36], [48, -38], [-50, -40], [20, 6], [-2, 26]]) { Z.sud(u, v, TY); Z.sud(u + 0.9, v + 0.2, TY); }
  Z.vec('truhla', 48, 40, TY, 0.4, 0.55, 0.7);
  // drevena paka brany (zvnutra, za lavou vezou)
  Z.d('podstavec_paky', -6.8, 40.6, TY); Z.k(-7.2, -6.4, 40.2, 41, TY, TY + 0.6);

  // ---- DELA na hradbach (mieria k moru) ----
  Z.dela = [[-34, D + 0.9, OY, 0], [-20, D + 0.9, OY, 0], [20, D + 0.9, OY, 0], [34, D + 0.9, OY, 0], [-W, D + 3.3, OY, -0.45], [W, D + 3.3, OY, 0.45]];
  for (const [u, v, y, ry] of Z.dela) { Z.d('delo', u, v, y, ry); Z.k(u - 0.5, u + 0.5, v - 0.7, v + 0.6, y, y + 0.9); }

  // ---- PRISTAV: nabrezie, molo, mostik na lod ----
  const Y = PRISTAV_Y;
  Z.podlaha(-MOLO.u, MOLO.u, MOLO.v0, MOLO.v1, Y, 0.45);
  Z.podlaha(-9, -MOLO.u, 137, MOLO.v1, Y, 0.45, 'u');
  for (let v = 100; v <= MOLO.v1; v += 6) for (const u of [-MOLO.u + 0.2, MOLO.u - 0.2]) Z.d('kol', u, v, -2.4, 0, 0.45, 9.2, 0.45, DREVO_T[1]);
  for (const u of [-8.6, -5.4]) for (const v of [137.3, 141.7]) Z.d('kol', u, v, -2.4, 0, 0.45, 9.2, 0.45, DREVO_T[1]);
  Z.podlaha(MOLO.u - 0.1, LOD.u - 2.4, LOD.v - 0.8, LOD.v + 0.8, Y + 0.04, 0.12, 'u', DREVO_T);   // mostik
  for (const [u, v] of [[-1.4, 104], [1.3, 112], [-1.3, 133]]) Z.sud(u, v, Y);
  Z.debna(-1.3, 118, Y); Z.debna(-1.35, 119.2, Y, 0.8); Z.vec('truhla', -7.5, 138, Y, 0.5, 0.55, 0.7);
  Z.d('cln', -4.6, 126, 0.12, 0.1); Z.d('cln', -4.9, 112, 0.12, -0.15);
  Z.svetlo('lampas', -1.8, 99, Y, 0, 10); Z.svetlo('lampas', -1.8, 122, Y, Math.PI / 2, 9); Z.svetlo('lampas', -8.4, 141.2, Y, Math.PI * 0.75, 9);
  for (const u of [-14, 14]) Z.svetlo('fakla', u, 96, Y, 0, 10);
  for (const [u, v] of [[-22, 94], [12, 93], [24, 96]]) Z.ukryt(u, v, Y);
  // cesta od brany dole k nabreziu: nizke obrubniky z balvanov
  for (let v = 56; v <= 90; v += 4.5) for (const s of [-1, 1]) {
    const y = TY + (Y - TY) * Math.min(1, Math.max(0, (v - 54) / 38));
    Z.d('skala', s * (7.4 + rnd()), v, y + 0.1, rnd() * 6, 1.1 + rnd(), 0.8 + rnd() * 0.6, 1.1 + rnd(), vyber(SKALA));
  }
  Z.svetlo('fakla', -6.2, 73, TY + (Y - TY) * 0.5 - 0.2, 0, 10);
  return Z;
}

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

export const ZONY = { pevnost: postavPevnost(), veza: postavVezu(), jaskyna: postavJaskynu() };

// zona (u, v) <-> lokalne suradnice ostrova (x, z)
export function naOstrov(Z, u, v) { const c = Math.cos(Z.a), s = Math.sin(Z.a); return [Z.x + u * c + v * s, Z.z - u * s + v * c]; }
export function doZony(Z, x, z) { const c = Math.cos(Z.a), s = Math.sin(Z.a), dx = x - Z.x, dz = z - Z.z; return [dx * c - dz * s, dx * s + dz * c]; }

// =====================================================================================
//             Body pre AI pirátov (S4c) - v suradniciach zony pevnosti [u, v, y]
// =====================================================================================
export const AI = {
  hliadky: [
    { meno: 'ochodza', body: [[-56, 47, OY], [-13, 47.5, OY], [13, 47.5, OY], [56, 47, OY], [56, -48, OY], [-56, -48, OY]] },
    { meno: 'nadvorie', body: [[-2, 36, TY], [18, 18, TY], [22, -14, TY], [-2, -20, TY], [-18, 2, TY], [-18, 26, TY]] },
    { meno: 'vazenie', body: [[31, -36, TY], [31, -14, TY]] },
    { meno: 'zadny_dvor', body: [[-20, -20, TY], [-20, -42, TY], [-4, -38, TY], [0, -24, TY]] },
    { meno: 'molo', body: [[0, 99, PRISTAV_Y], [0, 134, PRISTAV_Y], [-6, 139.5, PRISTAV_Y]] },
    { meno: 'brana_dole', body: [[0, 53, TY], [0, 74, (TY + PRISTAV_Y) / 2 + 0.2], [0, 94, PRISTAV_Y]] },
  ],
  // stojaci strazcovia: [u, v, y, du, dv] (du, dv = kam sa pozera)
  straze: [
    [-3.5, 53, TY, 0, 1], [3.5, 53, TY, 0, 1], [-27, 47.4, OY, 0, 1], [27, 47.4, OY, 0, 1], [-54, 44, OY, -1, 1], [54, 44, OY, 1, 1],
    [54, -44, OY, 1, -1], [30, -20, TY, 1, 0], [22.5, 19, TY, -1, 0], [10, -27.6, 18, 0, 1], [1, 120, PRISTAV_Y, 1, 0],
  ],
  kapitan: [8, -36, 18, 0, 1],
  pakaBrany: [-6.8, 40.6, TY],
  poklop: [-13, -41, TY],
  vstupZaPoklopom: [-11, -41.2, TY],
  pristav: { obchodnik: [28, 19, TY], lodiar: [-5.5, 139.5, PRISTAV_Y], ohnisko: [-8, 13.8, TY], krcmar: [-42.6, 18, TY] },
  vyplavanie: [[5.9, 124], [8, 150], [16, 180]],     // dalej po vjazde (cierny_zub.VJAZD)
};
