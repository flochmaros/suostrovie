// Cierny zub - FARBY TERENU a POROST (vzhlad ostrova). Tvar a vysku terenu tu nikdy neprepisujeme: berie sa z osada_teren.js.
//  - farbaCZ: farba terenu v bode (zatoka: piesok s mokrym pasom, tmavsie dno; vonkajsi breh: okruhliaky; travnate flaky, hlina pri cestach a domoch, skaly s machom)
//  - zonaCZ: ktore rastliny kde rastu (kriky, trava, kvety, balvany; palmy len pri piesocnej plazi)
//  - zhlukyCZ: rucne zahonky, kriky pri stenach domov a okraje ciest (bez dveri, ciest a padov)
// Farby su prirodzene a tlmene; odtiene vznikaju z tienov, flakov a drobnych detailov (shader terenu: aDet v svet.js).
import { terenOsady, BUDOVY, CESTY, ZATOKA, vzdialenostCesty, dElipsa, dKanal, dVoda, maskaMesta } from './osada_teren.js';

// hex (sRGB) -> linearne rgb, ako ich pouziva THREE.Color
const lin = hex => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
const FARBY = {
  piesok: lin(0xb2a583), piesokMokry: lin(0x6f664e), piesokSuchy: lin(0xc6b998),
  okruhliaky: lin(0x777166), skalaSvetla: lin(0x6c685e), skala: lin(0x4d4a45), skalaTma: lin(0x34332f),
  dnoPlytke: lin(0x7f7c60), dnoHlboke: lin(0x3b4a3c), riasy: lin(0x2b4429),
  travaTma: lin(0x35502b), travaSvetla: lin(0x587838), suchaTrava: lin(0x7c7c46), travaTien: lin(0x2b4226),
  hlina: lin(0x75603f), hlinaTma: lin(0x54432f), cesta: lin(0x77613f), mach: lin(0x3c5630),
};
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dopln = (c, k, t) => { if (t <= 0) return; t = Math.min(1, t); c.r += (k[0] - c.r) * t; c.g += (k[1] - c.g) * t; c.b += (k[2] - c.b) * t; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const klam = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------------------------------------------------------------- domy: obdlzniky, dvere, zahonky
const DOMY = BUDOVY.filter(b => !['molo', 'zeriav', 'studna', 'citadela', 'pasericka'].includes(b.id));
function obdlznik(b) {
  const q = Math.abs(Math.round(Math.sin(b.rot))), [w, d] = q ? [b.d, b.w] : [b.w, b.d];
  return [b.x - w / 2, b.x + w / 2, b.z - d / 2, b.z + d / 2];
}
const RECTY = DOMY.map(b => ({ b, r: obdlznik(b) }));
const dRect = (x, z, r) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]));
function dDom(x, z) { let m = 999; for (const q of RECTY) { const d = dRect(x, z, q.r); if (d < m) m = d; } return m; }
// poloha dveri (lokalne +z budovy = predok): bod pred dverami
function predDverami(b, vzd) { return [b.x + Math.sin(b.rot) * (b.d / 2 + vzd), b.z + Math.cos(b.rot) * (b.d / 2 + vzd)]; }
// zahonky: tmava pôda 3 x 1,6 m kus od steny domov (nie pred dverami)
const ZAHONY = [];
for (const id of ['dom_1', 'dom_2', 'dom_3', 'dom_4', 'dom_5', 'krcma', 'kovacstvo']) {
  const q = RECTY.find(r => r.b.id === id); if (!q) continue;
  const b = q.b, r = q.r, sx = Math.round(Math.sin(b.rot)), sz = Math.round(Math.cos(b.rot));
  // zahonok pri zadnej stene (proti dverám), vedla steny 1,2 m
  const cx = (r[0] + r[1]) / 2 - sx * ((r[1] - r[0]) / 2 + 1.7), cz = (r[2] + r[3]) / 2 - sz * ((r[3] - r[2]) / 2 + 1.7);
  if (vzdialenostCesty(cx, cz).d < 2.4) continue;
  ZAHONY.push({ cx, cz, hx: sx ? 0.9 : 1.7, hz: sz ? 0.9 : 1.7, id });
}
function zahonKde(x, z) { for (const g of ZAHONY) if (Math.abs(x - g.cx) < g.hx && Math.abs(z - g.cz) < g.hz) return 1; return 0; }

// vysliapane cestičky: od dveri kazdeho domu k najblizsiemu bodu cesty
const STEZKY = [];
for (const q of RECTY) {
  const [dx, dz] = predDverami(q.b, 1.2); let naj = null, nd = 1e9;
  for (const c of CESTY) for (let i = 1; i < c.body.length; i++) {
    const A = c.body[i - 1], B = c.body[i], L2 = (B.x - A.x) ** 2 + (B.z - A.z) ** 2 || 1, t = klam(((dx - A.x) * (B.x - A.x) + (dz - A.z) * (B.z - A.z)) / L2);
    const px = A.x + (B.x - A.x) * t, pz = A.z + (B.z - A.z) * t, d = Math.hypot(px - dx, pz - dz);
    if (d < nd) { nd = d; naj = [px, pz]; }
  }
  if (naj && nd < 40 && nd > 1.5) STEZKY.push([dx, dz, naj[0], naj[1]]);
}
function dStezky(x, z) {
  let m = 99;
  for (const [ax, az, bx, bz] of STEZKY) {
    const dx = bx - ax, dz = bz - az, t = klam(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t) + 0.6 * Math.sin(x * 0.7 + z * 0.4);
    if (d < m) m = d;
  }
  return m;
}

// ---------------------------------------------------------------- farba terenu
function stav(x, z, P) {
  const N = (s, k) => klam(0.5 + P.noise(x * s, z * s, k) * 0.95);
  return N;
}
export function farbaCZ(x, z, h, f, P) {
  const N = stav(x, z, P), T = f.trava, S = f.piesok, D = f.det;
  const dW = dVoda(x, z), zat = 1 - sm(14, 90, dW);                       // 1 = zatoka a kanal
  if (h < 0.3) {                                                            // morske dno: v zatoke tmave, ostatne ostava ako bolo
    if (zat <= 0) return;
    const hl = sm(0.2, 5.5, -h);
    let c = mix3(FARBY.dnoPlytke, FARBY.dnoHlboke, hl);
    c = mix3(c, FARBY.riasy, sm(0.55, 0.78, N(0.06, 3)) * 0.75 * sm(0.8, 2.2, -h));        // zelene flaky rias a kalu
    c = mix3(c, FARBY.dnoHlboke, N(0.3, 8) * 0.18);
    dopln(S, c, zat * 0.97);
    return;
  }
  const kan = dKanal(x, z) < dElipsa(x, z, ZATOKA);
  const a = Math.atan2(z - ZATOKA.cz, x - ZATOKA.cx);
  const wT = kan ? 0 : 1 - sm(0.55, 1.15, Math.abs(a)), wB = kan ? 0 : sm(0.95, 1.4, a) * (1 - sm(1.9, 2.5, a));
  const vybezok = kan ? sm(0.62, 0.78, N(0.045, 21)) * 0.6 : 0;             // v kanali miestami piesocny vybezok
  const piesocnost = klam(Math.max(wB, wT * 0.55, vybezok)) * zat;
  const nad = sm(0.9, 3.6, h);                                              // 0 pri vode, 1 vyssie

  // ---- pas pri vode (aPiesok): zatoka = piesok / skala, vonkajsi breh = okruhliaky a skaly
  const mok = 1 - sm(0.35, 1.15, h);
  let ps = mix3(FARBY.piesok, FARBY.piesokSuchy, sm(0.9, 1.8, h) * 0.6 + N(0.2, 5) * 0.2);
  ps = mix3(ps, FARBY.piesokMokry, mok * 0.85);
  ps = mix3(ps, FARBY.piesokMokry, 0.45 * Math.exp(-((h - 1.25) * (h - 1.25)) / 0.12) * N(0.5, 9));     // tmavsia ciara naplavenin
  let skalaBrehu = mix3(FARBY.skalaTma, FARBY.skala, sm(0.3, 0.7, N(0.12, 12)));
  skalaBrehu = mix3(skalaBrehu, FARBY.skalaSvetla, nad * 0.35);
  const vonku = 1 - zat;
  dopln(S, ps, piesocnost * 0.97);
  dopln(S, skalaBrehu, zat * (1 - piesocnost) * 0.97);
  dopln(S, mix3(FARBY.okruhliaky, FARBY.skala, N(0.09, 14) * 0.5 + nad * 0.2), vonku * 0.95 * (1 - sm(3.2, 5.5, h)));
  D[0] += zat * (1 - piesocnost) * 0.55 * (1 - nad) + zat * piesocnost * sm(1.0, 1.7, h) * (1 - sm(2.0, 3.0, h)) * 0.3 + vonku * (1 - sm(2.8, 5, h)) * 0.9;          // okruhliaky
  D[1] += zat * (1 - piesocnost) * nad * 0.7;                                                                                              // mach na skalach

  // ---- travnata vrstva (color): flaky, hlina, skaly
  const n1 = N(0.022, 11), n2 = N(0.009, 12), n3 = N(0.11, 13), n4 = N(0.05, 14), n5 = N(0.07, 15), n6 = N(0.31, 16);
  let g = mix3(FARBY.travaTma, FARBY.travaSvetla, sm(0.25, 0.75, n1));
  g = mix3(g, FARBY.suchaTrava, sm(0.5, 0.85, n2) * 0.55 + sm(14, 42, h) * 0.3);
  g = mix3(g, FARBY.travaTien, sm(0.62, 0.85, N(0.035, 17)) * 0.6);          // tmavsie vlhke miesta
  const jas = 0.88 + n3 * 0.24 + (n6 - 0.5) * 0.08;
  g = [g[0] * jas, g[1] * jas, g[2] * jas];
  const gx = (terenOsady(x + 2, z) - h) / 2, gz = (terenOsady(x, z + 2) - h) / 2, sklon = Math.hypot(gx, gz);
  const skala = Math.max(sm(0.5, 1.0, sklon), sm(0.66, 0.82, n5) * 0.65 * sm(1.5, 4, h));
  const hlinaF = sm(0.6, 0.76, n4) * 0.75;
  // hlina: pri cestach, pred domami, v zahonkoch, okolo studne
  const rc = vzdialenostCesty(x, z), cestaW = 1 - sm(-0.2, 3.2, rc.d);
  const bl = dDom(x, z), domW = (1 - sm(0.6, 7.5, bl)) * (0.5 + 0.5 * n4);
  let dverW = 0; for (const q of RECTY) { const [px, pz] = predDverami(q.b, 1.8); dverW = Math.max(dverW, 1 - sm(1.5, 5.5, Math.hypot(x - px, z - pz))); }
  const zah = zahonKde(x, z), stezkaW = 1 - sm(0.5, 1.5, dStezky(x, z));
  const hlinaW = Math.max(hlinaF, cestaW * 0.9, domW * 0.6, dverW * 0.85, stezkaW * 0.85);
  g = mix3(g, mix3(FARBY.hlina, FARBY.hlinaTma, n6 * 0.5), hlinaW * 0.9);
  g = mix3(g, FARBY.cesta, cestaW * (1 - sm(1.8, 3.2, rc.d)) * 0.5);
  g = mix3(g, FARBY.hlinaTma, zah * 0.95);
  const skalaF = mix3(FARBY.skala, FARBY.skalaSvetla, N(0.14, 18));
  g = mix3(g, skalaF, skala * 0.92);
  // tesne pri vode: skaly alebo okruhliaky namiesto travy, kym trava nezacne
  const brehT = zat * (1 - sm(1.6, 4.2, h)) * (1 - piesocnost * 0.8);
  g = mix3(g, skalaBrehu, brehT * 0.9);
  g = mix3(g, FARBY.okruhliaky, vonku * (1 - sm(2.4, 4.8, h)) * 0.9);
  dopln(T, g, 1);
  const travnata = (1 - skala) * (1 - hlinaW) * (1 - brehT) * (1 - vonku * (1 - sm(2.4, 4.8, h)));
  D[1] += skala * 0.85 + sm(0.55, 0.8, n5) * (1 - skala) * 0.25 * sm(1, 3, h);
  D[2] += travnata * 0.95;
  D[0] += Math.max(0, hlinaW * 0.0 + skala * 0.12);
  if (zah > 0 || cestaW > 0.4 || stezkaW > 0.4) { D[1] = 0; D[2] *= 0.3; }
}

// ---------------------------------------------------------------- vegetacia: zony
export const ZONY = {
  plaz:   { palma: 1.6, trstina: 0.35, kamienky: 1.4, trava: 2.5, ker: 0.2, kvet: 0.15 },                         // piesocna plaz v zatoke
  breh:   { kamienky: 4.5, balvan: 0.3, trava: 1.2, aloe: 0.06 },                                                    // vonkajsi kamenisty breh
  osada:  { trava: 34, kvet: 1.4, ker: 1.6, kamienky: 0.9, balvan: 0.08, bobule: 0.15, hibiskus: 0.1, aloe: 0.14, papradie: 0.25 },
  luka:   { trava: 32, kvet: 0.6, ker: 0.5, kamienky: 0.9, balvan: 0.18, aloe: 0.08, bobule: 0.12, strom: 0.02, papradie: 0.12 },
  vrchy:  { trava: 16, ker: 0.4, balvan: 0.45, kamienky: 1.3, aloe: 0.14, strom: 0.03, kvet: 0.15 },
  skaly:  { balvan: 0.8, kamienky: 1.8, trava: 1.5, aloe: 0.08 },
};
export function zonaCZ(x, z, h, P) {
  if (h < 0.7 || maskaMesta(x, z)) return null;
  const dW = dVoda(x, z), zat = dW < 70;
  if (zat && h < 2.6) {
    const kan = dKanal(x, z) < dElipsa(x, z, ZATOKA), a = Math.atan2(z - ZATOKA.cz, x - ZATOKA.cx);
    const piesok = !kan && a > 0.95 && a < 2.5;
    if (piesok && dW < 14) return 'plaz';
    if (dW < 6) return null;                                               // skalne steny a nabrezie ostavaju otvorene
  }
  if (!zat && h < 3.4) return 'breh';
  const sklon = Math.hypot((terenOsady(x + 2, z) - h) / 2, (terenOsady(x, z + 2) - h) / 2);
  if (sklon > 0.65) return 'skaly';
  if (dDom(x, z) < 26) return 'osada';
  return h > 14 && P.noise(x * 0.02, z * 0.02, 41) > -0.05 ? 'vrchy' : 'luka';
}
// mach na kamenoch tam, kde je tien a vlhko: v zatoke, severne svahy, flaky
export function druhBalvanuCZ(x, z, P) {
  return P.noise(x * 0.035, z * 0.035, 77) > -0.05 || dVoda(x, z) < 40 ? 'kamenMach' : 'kamen';
}

// ---------------------------------------------------------------- rucne zhluky pri domoch a cestach
export function zhlukyCZ(P) {
  const r = P.rng(4177), out = [];
  const volne = (x, z) => dDom(x, z) > 0.9 && vzdialenostCesty(x, z).d > 1.7 && !RECTY.some(q => Math.hypot(x - predDverami(q.b, 1.6)[0], z - predDverami(q.b, 1.6)[1]) < 2.6) && terenOsady(x, z) > 0.8;
  const pridaj = (d, x, z, m) => { if (volne(x, z)) out.push([d, x, z, m]); };
  for (const q of RECTY) {
    const b = q.b, R = q.r, sx = Math.round(Math.sin(b.rot)), sz = Math.round(Math.cos(b.rot));
    const obvod = 2 * ((R[1] - R[0]) + (R[3] - R[2]));
    // pri stenach: kriky, trava, kamene (okrem dverovej strany)
    const pocet = Math.round(obvod * 1.3);
    for (let i = 0; i < pocet; i++) {
      const t = r() * obvod, w = R[1] - R[0], d = R[3] - R[2], odst = 0.9 + r() * 2.4;
      let px, pz, nx = 0, nz = 0;
      if (t < w) { px = R[0] + t; pz = R[2]; nz = -1; } else if (t < w + d) { px = R[1]; pz = R[2] + (t - w); nx = 1; } else if (t < 2 * w + d) { px = R[1] - (t - w - d); pz = R[3]; nz = 1; } else { px = R[0]; pz = R[3] - (t - 2 * w - d); nx = -1; }
      if (nx * sx + nz * sz > 0.5) continue;                                   // dverova strana ostava volna
      px += nx * odst + (r() - 0.5) * 1.2; pz += nz * odst + (r() - 0.5) * 1.2;
      const k = r();
      pridaj(k < 0.34 ? 'trava' : k < 0.6 ? 'ker' : k < 0.72 ? 'kvet' : k < 0.8 ? 'kamienky' : k < 0.86 ? 'hibiskus' : k < 0.9 ? 'aloe' : k < 0.93 ? 'balvan' : 'trava', px, pz, 0.85 + r() * 0.5);
      if (k < 0.34) pridaj('trava', px + (r() - 0.5), pz + (r() - 0.5), 1);
    }
    // vsetky zahonky: kvety a drobne kriky
  }
  for (const g of ZAHONY) {
    for (let i = 0; i < 14; i++) {
      const x = g.cx + (r() * 2 - 1) * (g.hx - 0.15), z = g.cz + (r() * 2 - 1) * (g.hz - 0.15), k = r();
      out.push([k < 0.62 ? 'kvet' : k < 0.8 ? 'bobule' : k < 0.9 ? 'aloe' : 'ker', x, z, 0.7 + r() * 0.4]);
    }
  }
  // okraje ciest: trsy travy a kamienky vedla cesty, obcas kriky
  for (const c of CESTY) for (let i = 1; i < c.body.length; i++) {
    const A = c.body[i - 1], B = c.body[i], L = Math.hypot(B.x - A.x, B.z - A.z), n = Math.ceil(L / 3.2);
    const ux = (B.x - A.x) / L, uz = (B.z - A.z) / L;
    for (let j = 0; j < n; j++) for (const s of [-1, 1]) {
      const t = (j + r()) / n, odst = c.hw + 0.8 + r() * 2.8;
      const px = A.x + (B.x - A.x) * t - uz * s * odst, pz = A.z + (B.z - A.z) * t + ux * s * odst, k = r();
      pridaj(k < 0.52 ? 'trava' : k < 0.66 ? 'kamienky' : k < 0.8 ? 'ker' : k < 0.9 ? 'kvet' : 'balvan', px, pz, 0.85 + r() * 0.5);
      if (k < 0.52) pridaj('trava', px + (r() - 0.5) * 1.5, pz + (r() - 0.5) * 1.5, 1);
    }
  }
  return out;
}
