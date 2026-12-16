// CIERNY ZUB v2 - TEREN A ROZLOZENIE OSADY (len cisla, ziadne Three.js; funguje aj v nastroje/ostrov.html a v node).
// Suradnice su LOKALNE na ostrove: +x = vychod, +z = juh, sever = -z. Zona 'pevnost' (pevnost_plan.js) ma pocatok v strede ostrova, takze
// u = x, v = z.
//
// Co tu je:
//  - skryta zatoka: elipsovita kotlina + dlhy kroviaci sa kanal k juhozapadu (vjazd ~40 m, od mora ho nevidno) + malá pasericka zatoka na severe
//  - teren: svah stupa od nabrezia (vychod) ku citadele a vrcholom; rovne plosiny (pady) pod budovami, cesty zarezane do svahu
//  - zoznam budov BUDOVY (poloha, natocenie, rozmery), cesty CESTY, jamy (pivnice)
// Pravidlo: natocenie budov `rot` je len nasobok 90 stupnov (0, PI/2, PI, -PI/2) - kolizie su rovnobezne s osami zony.
//   rot = 0   -> predna strana (+z budovy, hlavne dvere) smeruje na JUH (+z)
//   rot = PI  -> na SEVER, rot = -PI/2 -> na ZAPAD (k zatoke), rot = PI/2 -> na VYCHOD
import { fbm, ridge, elipsa, smooth as sm, distUsecka } from './pomoc.js';

const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- zatoka
export const ZATOKA = { cx: -50, cz: 6, rx: 88, rz: 76, hl: -7 };
export const COVE = { cx: 70, cz: -268, rx: 26, rz: 44, hl: -4 };                // pasericka zatoka (sever)
// stred kanala: [x, z, polsirka]; vjazd do zatoky ide z juhozapadneho mora cez kroviaci sa kanal (~40 m siroky)
export const KANAL = [[-118, 8, 38], [-165, 8, 20], [-195, 12, 20], [-215, 36, 20], [-222, 72, 20], [-215, 110, 21], [-200, 150, 23], [-185, 188, 28], [-165, 225, 38], [-140, 270, 52]];

export function dElipsa(x, z, E) {                                   // priblizna vzdialenost od okraja elipsy (zaporna vnutri)
  const dx = x - E.cx, dz = z - E.cz, e = Math.hypot(dx / E.rx, dz / E.rz);
  const g = Math.hypot(dx / (E.rx * E.rx), dz / (E.rz * E.rz)) / Math.max(e, 1e-6);
  return g < 1e-9 ? -Math.min(E.rx, E.rz) : (e - 1) / g;
}
export function dKanal(x, z) {
  let naj = 1e9;
  for (let i = 1; i < KANAL.length; i++) {
    const [ax, az, aw] = KANAL[i - 1], [bx, bz, bw] = KANAL[i], dx = bx - ax, dz = bz - az;
    const t = lim(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    naj = Math.min(naj, Math.hypot(x - ax - dx * t, z - az - dz * t) - mix(aw, bw, t));
  }
  return naj;
}
// vzdialenost od vody (zaporna = pod hladinou); smer `a` urcuje breh: vychod = nabrezie, juh = plaz, inak skala
export function dVoda(x, z) {
  const dB = dElipsa(x, z, ZATOKA), dK = dKanal(x, z), dC = dElipsa(x, z, COVE);
  return Math.min(dB, dK, dC);
}
// vyska brehu / dna okolo jednej vodnej plochy: d = vzdialenost od vody, w = vahy [nabrezie, plaz]
function brehVyska(d, wT, wB, hl) {
  const wC = Math.max(0, 1 - wT - wB), c0 = wT * 1.8 + wB * 0.5 + wC * 4.5;
  if (d < 0) { const sirka = 5 + 24 * wB; return hl + (c0 - hl) * sm(-sirka, 0, d); }       // dno stupa k brehu (plaz pozvolna, skala strmo)
  const land = wT * (1.8 + 0.12 * d) + wB * (0.5 + 0.075 * d) + wC * (4.5 + 0.8 * d);
  return mix(land, 999, sm(30, 78, d));
}
function vahy(x, z, E, kanal) {
  if (kanal) return [0, 0];
  const a = Math.atan2(z - E.cz, x - E.cx);
  const wT = E === ZATOKA ? 1 - sm(0.55, 1.15, Math.abs(a)) : 0;
  const wB = sm(0.95, 1.4, a) * (1 - sm(1.9, 2.5, a));
  return [wT, wB];
}
export function capVoda(x, z) {
  const dB = dElipsa(x, z, ZATOKA), dK = dKanal(x, z), dC = dElipsa(x, z, COVE);
  let h = 999;
  if (dB < 80 || dK < 80) {
    const kan = dK < dB, d = Math.min(dB, dK), [wT, wB] = vahy(x, z, ZATOKA, kan);
    h = brehVyska(d, wT, wB, ZATOKA.hl);
  }
  if (dC < 80) { const [wT, wB] = vahy(x, z, COVE, false); h = Math.min(h, brehVyska(dC, wT, wB, COVE.hl)); }
  return h;
}

// ---------------------------------------------------------------- zakladny teren (bez pad-ov a ciest)
export const TY = 32.5, PRISTAV_Y = 1.8;                       // nadvorie citadely; nabrezie
const KOPCE = [[200, -160, 28, 32], [240, -96, 14, 22], [120, -205, 12, 38], [60, -132, 10, 40], [-30, -120, 6, 50]];   // x, z, vyska, polomer
function zaklad(x, z) {
  const s = sm(44, 214, x);
  let y = PRISTAV_Y + (TY - PRISTAV_Y) * Math.pow(s, 1.15);                         // svah od nabrezia ku citadele
  const w = sm(24, 62, x);
  y = mix(15 + 4 * fbm(x * 0.012, z * 0.012, 4103), y, w);                          // na zapade plosina ~15 m
  for (const [ku, kv, kh, kr] of KOPCE) y += kh * Math.exp(-((x - ku) ** 2 + (z - kv) ** 2) / (2 * (kr / 1.8) ** 2));
  y += 2.6 * fbm(x * 0.03, z * 0.03, 4111) * sm(40, 70, x) * (1 - 0.5 * sm(200, 240, x));
  return Math.max(y, 1.4);
}
export function teren0(x, z) { return Math.min(zaklad(x, z), capVoda(x, z)); }

// ---------------------------------------------------------------- budovy
// id, x, z (stred pôdorysu), rot, w (os x budovy), d (os z budovy; +z = predok), typ; y = vyska podlahy (dopocita sa z terenu)
const B = (id, x, z, rot, w, d, ex = {}) => ({ id, x, z, rot, w, d, ...ex });
export const BUDOVY = [
  B('bateria', -152, -34, 0, 18, 10),
  B('vezicka', -158, 44, Math.PI / 2, 5, 5),
  B('molo', 42, 0, -Math.PI / 2, 40, 8, { y: PRISTAV_Y, okraj: 0 }),               // nabrezie 40 x 8; mola idu do zatoky (+z budovy = zapad)
  B('zeriav', 41.5, -12, -Math.PI / 2, 3, 3, { y: PRISTAV_Y, bezPadu: true }),
  B('sklad', 73, -24, -Math.PI / 2, 16, 10),
  B('tesaren', -50, 90, Math.PI, 12, 8),
  B('studna', 112, 22, 0, 20, 20, { okraj: 4 }),
  B('krcma', 134, 56, Math.PI, 14, 10),
  B('kovacstvo', 96, 66, Math.PI, 8, 7),
  B('dom_1', 152, -24, 0, 8, 6), B('dom_2', 176, -22, 0, 8, 6), B('dom_3', 150, 30, Math.PI, 8, 6), B('dom_4', 176, 40, Math.PI, 8, 6), B('dom_5', 198, -14, 0, 8, 6, { y: TY }),
  B('vazenie', 158, -108, 0, 12, 8),
  B('sidlo', 254, -14, -Math.PI / 2, 14, 10, { y: TY }),
  B('kasaren', 228, 24, Math.PI, 16, 8, { y: TY }),
  B('prachar', 240, -78, 0, 6, 5),
  B('pozorovatelna', 200, -158, 0, 4.4, 4.4, { pad: [5.6, 5.6] }),
  B('pasericka', 70, -208, Math.PI, 14, 8, { y: 2.2 }),                          // brana tunela v skale nad mólom pasericky zatoky
  B('citadela', 237.5, 0, -Math.PI / 2, 76, 61, { y: TY, pad: [80, 70] }),              // hradby: w = 76 (os z sveta), d = 61 (os x); brana na zapade
];
export const budova = id => BUDOVY.find(b => b.id === id);
// lokalne suradnice budovy -> lokalne suradnice ostrova (rot je nasobok 90 stupnov)
export function naSvet(b, lx, lz) { const c = Math.round(Math.cos(b.rot)), s = Math.round(Math.sin(b.rot)); return [b.x + lx * c + lz * s, b.z - lx * s + lz * c]; }
// svetovy obdlznik (u0,u1,v0,v1) lokalneho obdlznika budovy
export function rectSvet(b, x0, x1, z0, z1) {
  const [a, c] = naSvet(b, x0, z0), [d, e] = naSvet(b, x1, z1);
  return [Math.min(a, d), Math.max(a, d), Math.min(c, e), Math.max(c, e)];
}
const sirkaSveta = b => { const [w, d] = b.pad || [b.w, b.d], q = Math.abs(Math.round(Math.sin(b.rot))); return q ? [d, w] : [w, d]; };   // rozmer v osiach x, z (pad = skutocny pôdorys modelu, ak sa lisi od kolizii)   // rozmer v osiach x, z

// jamy (pivnice): vyhlbeny teren pod budovou: lokalny obdlznik + hlbka
export const JAMY = [{ b: 'sklad', x0: -5.5, x1: 5.5, z0: -3.5, z1: 3.5, hl: 3.2 }];

// ---------------------------------------------------------------- cesty (cakane uzly [x, z] alebo [x, z, 'id budovy' | cislo y])
const ROZPTYL = 0;
export const CESTY_DEF = [
  { id: 'hlavna', hw: 2.6, body: [[46, 0], [62, 4], [78, 10], [96, 16], [112, 26]] },
  { id: 'serpentina', hw: 2.3, body: [[112, 26], [128, 16], [142, 6], [156, -4], [170, 2], [184, 12], [196, 8], [203, 0], [211, 0, 'citadela']] },
  { id: 'k_krcme', hw: 2, body: [[112, 26], [122, 36], [131, 45], [134, 49.2]] },
  { id: 'k_kovacovi', hw: 1.8, body: [[96, 16], [96, 40], [96, 59.2]] },
  { id: 'k_skladu', hw: 2, body: [[62, 4], [62, -10], [64.8, -24]] },
  { id: 'k_dom1', hw: 1.3, body: [[156, -4], [153, -12], [152, -19.2]] },
  { id: 'k_dom2', hw: 1.3, body: [[170, 2], [174, -8], [176, -17.2]] },
  { id: 'k_dom3', hw: 1.3, body: [[142, 6], [147, 16], [150, 25.2]] },
  { id: 'k_dom4', hw: 1.3, body: [[184, 12], [180, 26], [176, 35.2]] },
  { id: 'k_dom5', hw: 1.3, body: [[196, 8], [198, -2], [198, -8.2]] },
  { id: 'k_vazeniu', hw: 1.8, body: [[170, 2], [166, -30], [162, -60], [160, -90], [158, -102.4]] },
  { id: 'k_prachare', hw: 1.5, body: [[160, -90], [190, -84], [220, -76], [238, -72.4], [240, -73.1]] },
  { id: 'k_pozorovatelni', hw: 1.5, body: [[160, -90], [172, -110], [182, -130], [194, -146], [200, -153.4]] },
  { id: 'k_zatoke', hw: 1.5, body: [[158, -102.4], [140, -112], [120, -140], [100, -175], [84, -205], [75, -214], [70, -215.5]] },
  { id: 'k_bateria', hw: 1.8, body: [[46, -12], [44, -40], [30, -66], [5, -80], [-30, -88], [-70, -86], [-105, -74], [-132, -56], [-146, -42], [-148, -33]] },
  { id: 'k_juh', hw: 1.8, body: [[46, 12], [46, 40], [30, 66], [5, 80], [-25, 85], [-50, 82.5]] },
  { id: 'k_vezicka', hw: 1.8, body: [[-50, 82.5], [-85, 90], [-120, 80], [-140, 66], [-152, 52], [-153.2, 44]] },
  { id: 'nadvorie', hw: 2.5, body: [[211, 0, 'citadela'], [222, 0, 'citadela'], [237, 0, 'citadela'], [244, -8, 'citadela'], [246.4, -14, 'citadela']] },
  { id: 'k_kasarni', hw: 1.8, body: [[230, 2, 'citadela'], [228.8, 12, 'citadela'], [228, 19.4, 'citadela']] },
];
void ROZPTYL;

// ---------------------------------------------------------------- pady pod budovami (obdlzniky; vyska sa dopocita z terenu nizsie)
// okraj = rovna plocha navyse okolo pôdorysu; musi byt vacsia ako krok siete terenu (3,5 m), inak sa roh budovy "vznasa" nad trojuholnikom siete
const rect = (b, m) => { const [ex, ez] = sirkaSveta(b); return [b.x - ex / 2 - m, b.x + ex / 2 + m, b.z - ez / 2 - m, b.z + ez / 2 + m]; };
export const PADY = BUDOVY.filter(b => !b.bezPadu).map(b => ({ id: b.id, r: rect(b, b.okraj ?? 4), y: b.y, blend: 5.5 }));
const dRect = (x, z, r) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]));

// vaha "mesta" (1 = teren riadi osada, 0 = povodny prirodzeny ostrov): stary elipsovity okruh + okolie kazdeho padu (40 m), aby pady na okraji
// (pozorovatelna, prachareň, sidlo) nestali na polovicnom teren a "nevznasali sa"
export function vahaMesta(x, z) {
  let m = 1 - sm(215, 275, Math.hypot(x * 0.9, z + 10));
  if (m < 1) for (const p of PADY) { const d = dRect(x, z, p.r); if (d < 40) m = Math.max(m, 1 - sm(0, 40, d)); }
  return m;
}
// pevne dno a breh ostrova + mesto, ZIADNE cesty ani pady: {h, more} (more = h je morske dno za brehom)
let _more = false;                                                                   // posledne volanie zakladMesta bolo za brehom (otvorene more)
function zakladMesta(x, z) {
  const n = fbm(x * 0.007, z * 0.007, 4101), t = 1 - elipsa(x, z + 10, 285, 262, -0.15) + 0.17 * n;
  _more = t < 0;
  if (t < 0) { const s = -t, h = 0.5 - (s * 70 + s * s * 140); return h < -30 ? h : Math.min(h, capVoda(x, z)); }
  const stary = 17 + 7 * ridge(x * 0.028, z * 0.028, 4107) + 5 * n, m = vahaMesta(x, z);
  const zaklad = m > 0 ? stary + (teren0(x, z) - stary) * m : stary;
  return Math.min(zaklad * sm(0, 0.07, t) + 0.5 * (1 - m), capVoda(x, z));       // +0.5 m len mimo mesta; v meste je zem presne tam, kde ju chcu budovy
}
const zakladBezPadov = zakladMesta;
for (const b of BUDOVY) if (b.y === undefined) {
  const r = PADY.find(p => p.id === b.id).r;
  let s = 0, n = 0; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { s += zakladBezPadov(mix(r[0], r[1], i / 6), mix(r[2], r[3], j / 6)); n++; }
  b.y = Math.round(s / n * 4) / 4;
}
for (const p of PADY) {
  const b = budova(p.id); p.y = b.y;
  // strmost okraja: cim vacsi rozdiel proti prirodzenemu terenu okolo, tym dlhsi prechod (skalna stena, nie schod)
  let dev = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = (p.r[0] + p.r[1]) / 2 + Math.cos(a) * ((p.r[1] - p.r[0]) / 2 + 3), z = (p.r[2] + p.r[3]) / 2 + Math.sin(a) * ((p.r[3] - p.r[2]) / 2 + 3); dev = Math.max(dev, Math.abs(zakladBezPadov(x, z) - p.y)); }
  p.blend = lim(dev * 1.1, 5.5, 22);
}
export const padY = id => PADY.find(p => p.id === id)?.y;

// vyska uzla cesty: pad budovy | cislo | teren (trochu vyhladeny)
// zem so zakladom a padmi, ale este bez ciest (podla nej sa pocitaju vysky uzlov ciest)
function bezCiest(x, z) {
  let h = zakladMesta(x, z);
  if (h > 0.2 || (_more && h > -40)) for (const p of PADY) {
    const r = p.r;
    if (x < r[0] - p.blend || x > r[1] + p.blend || z < r[2] - p.blend || z > r[3] + p.blend) continue;
    h = mix(h, p.y, 1 - sm(0, p.blend, dRect(x, z, r)));
  }
  return h;
}
const padVKtoromJe = (x, z) => PADY.find(p => x >= p.r[0] && x <= p.r[1] && z >= p.r[2] && z <= p.r[3]);
function vyskaUzla(x, z, k) {
  if (typeof k === 'number') return k;
  if (typeof k === 'string') return padY(k);
  const pad = padVKtoromJe(x, z); if (pad) return pad.y;                 // uzol v plochom pade (dvere budovy, namestie) = vyska padu
  let s = bezCiest(x, z) * 2, n = 2;
  for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { s += bezCiest(x + dx, z + dz); n++; }
  return s / n;
}
export const CESTY = CESTY_DEF.map(c => ({ id: c.id, hw: c.hw, body: c.body.map(([x, z, k]) => ({ x, z, y: vyskaUzla(x, z, k) })) }));
// priechodne body: horne cesty nesmu mat nesmierne strme usporiadanie - vyhladime vysky (2 priechody)
for (let p = 0; p < 2; p++) for (const c of CESTY) for (let i = 1; i < c.body.length - 1; i++) {
  const A = c.body[i - 1], M = c.body[i], C = c.body[i + 1];
  if (CESTY_DEF.find(d => d.id === c.id).body[i][2] === undefined && !padVKtoromJe(M.x, M.z)) M.y = (A.y + 2 * M.y + C.y) / 4;
}

// krizovatky: uzly roznych ciest do 2,5 m od seba dostanu spolocnu vysku (inak by sa teren na spoji zlomil)
for (const c of CESTY) for (const A of c.body) for (const c2 of CESTY) if (c2 !== c) for (const Bn of c2.body) if (Math.hypot(A.x - Bn.x, A.z - Bn.z) < 2.5) {
  const pa = padVKtoromJe(A.x, A.z), pb = padVKtoromJe(Bn.x, Bn.z), y = pa ? pa.y : pb ? pb.y : (A.y + Bn.y) / 2; A.y = y; Bn.y = y;
}

// priestorovy index usekov (bunky 16 m)
const BUNKA = 16, indexCiest = new Map();
const useky = [];
for (const c of CESTY) for (let i = 1; i < c.body.length; i++) {
  const a = c.body[i - 1], b = c.body[i], u = { ax: a.x, az: a.z, ay: a.y, bx: b.x, bz: b.z, by: b.y, hw: c.hw };
  useky.push(u);
  const x0 = Math.floor((Math.min(a.x, b.x) - 8) / BUNKA), x1 = Math.floor((Math.max(a.x, b.x) + 8) / BUNKA), z0 = Math.floor((Math.min(a.z, b.z) - 8) / BUNKA), z1 = Math.floor((Math.max(a.z, b.z) + 8) / BUNKA);
  for (let i2 = x0; i2 <= x1; i2++) for (let j = z0; j <= z1; j++) { const k = i2 * 10000 + j; (indexCiest.get(k) || indexCiest.set(k, []).get(k)).push(u); }
}
let JAMY_SVET = [];
export function nastavJamy(zoznam) { JAMY.splice(0, JAMY.length, ...zoznam); JAMY_SVET = JAMY.map(j => { const b = budova(j.b); return { r: rectSvet(b, j.x0, j.x1, j.z0, j.z1), y: b.y - j.hl }; }); }
nastavJamy(JAMY.slice());

// teren osady = KONECNA vyska ostrova Cierny zub (vola ju cierny_zub.js, budovy, cesty, AI): zaklad + cesty + pady + jamy.
// Pady sa uplatnia aj za brehom (citadela a sidlo stoja na morskom utese: pad sa tam premeni na skalnu stenu), len nie vo vode zatoky.
export function terenOsady(x, z) {
  let h = bezCiest(x, z);
  if (h > 0.6 && h < 200) {
    // cesty: zarezane lozisko, mekke okraje
    const l = indexCiest.get(Math.floor(x / BUNKA) * 10000 + Math.floor(z / BUNKA));
    if (l) {
      let naj = 0, sw = 0, sy = 0;                                        // spolocna vyska viacerych ciest = vazeny priemer (bez skokov na krizovatkach)
      for (const u of l) {
        const dx = u.bx - u.ax, dz = u.bz - u.az, t = lim(((x - u.ax) * dx + (z - u.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const d = Math.hypot(x - u.ax - dx * t, z - u.az - dz * t), w = 1 - sm(u.hw, u.hw + 3.6, d);
        if (w > 0) { naj = Math.max(naj, w); sw += w * w; sy += w * w * mix(u.ay, u.by, t); }
      }
      if (naj > 0) h = mix(h, sy / sw, naj);
    }
  }
  if (h > 0.6 && h < 200) for (const j of JAMY_SVET) if (x > j.r[0] + 0.1 && x < j.r[1] - 0.1 && z > j.r[2] + 0.1 && z < j.r[3] - 0.1) h = j.y;
  return h;
}

// ---------------------------------------------------------------- siet terenu pod podlahami
// Skary medzi dlazdicami modelov siahaju ~3,5 cm pod y budovy, teda pod rovinu padu -> presvital cez ne teren. Preto sa VYKRESLOVANA siet
// pod vnutrom budovy znizi o ZAPUST (hrac, AI a rekvizity sa riadia terenOsady, ten sa nemeni). Spolu s polygonOffset budov (pevnost.js).
// Vrchol siete sa musi znizit, ak lezi v bunke, ktora zasahuje do vnutra -> obdlznik vnutra rozsireny o krok siete (3,47 m), miesti sa do
// okraja padu (4 m). Znizenie preto siaha ~3,5 m von zo stien: ZAPUST drz maly, inak veci postavene pri stene viditelne visia.
const ZAPUST = 0.05, KROK_SIETE = 3.5, STENA = 0.25;
const VNUTRA = BUDOVY.filter(b => !['molo', 'zeriav', 'studna', 'pasericka', 'citadela'].includes(b.id)).map(b => {
  const [w, d] = sirkaSveta(b), rx = w / 2 - STENA + KROK_SIETE, rz = d / 2 - STENA + KROK_SIETE;
  return { x0: b.x - rx, x1: b.x + rx, z0: b.z - rz, z1: b.z + rz, y: b.y - ZAPUST };
});
export function sietOsady(x, z, y) {
  for (const r of VNUTRA) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) y = Math.min(y, r.y);
  return y;
}

// vegetacia nema rast na ceste, na paduch a okolo nabrezia: hruba mriezka 4 m
const MR = 4, MZ = 320, MN = (MZ * 2) / MR, maska = new Uint8Array(MN * MN);
{
  const cel = (x, z) => { const i = Math.floor((x + MZ) / MR), j = Math.floor((z + MZ) / MR); return i >= 0 && j >= 0 && i < MN && j < MN ? j * MN + i : -1; };
  for (const p of PADY) for (let x = p.r[0] - 4; x <= p.r[1] + 4; x += MR) for (let z = p.r[2] - 4; z <= p.r[3] + 4; z += MR) { const k = cel(x, z); if (k >= 0) maska[k] = 1; }
  for (const u of useky) { const L = Math.hypot(u.bx - u.ax, u.bz - u.az), n = Math.max(1, Math.ceil(L / 2)); for (let i = 0; i <= n; i++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = cel(mix(u.ax, u.bx, i / n) + a * 3, mix(u.az, u.bz, i / n) + b * 3); if (k >= 0) maska[k] = 1; } }
}
export function maskaMesta(x, z) {
  const i = Math.floor((x + MZ) / MR), j = Math.floor((z + MZ) / MR);
  return i >= 0 && j >= 0 && i < MN && j < MN ? maska[j * MN + i] : 0;
}
export { distUsecka };

// pomocna funkcia pre farby a porast (nemeni vysku): vzdialenost od osi najblizsej cesty a jej polsirka -> { d, hw }; d = 999, ak je cesta dalej ako ~16 m
export function vzdialenostCesty(x, z) {
  const l = indexCiest.get(Math.floor(x / BUNKA) * 10000 + Math.floor(z / BUNKA));
  let naj = 999, hw = 0;
  if (l) for (const u of l) {
    const dx = u.bx - u.ax, dz = u.bz - u.az, t = lim(((x - u.ax) * dx + (z - u.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const d = Math.hypot(x - u.ax - dx * t, z - u.az - dz * t) - u.hw;
    if (d < naj) { naj = d; hw = u.hw; }
  }
  return { d: naj === 999 ? 999 : naj + hw, hw };
}
