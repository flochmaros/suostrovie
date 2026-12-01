// Perlova laguna (pasmo 4) - atol s hlbokou modrou jamou uprostred: miesto na potapanie a perly pre majak 4.
// Prstenec motu s bielym pieskom, na severe vysoka skalna Koruna (utesy, zelena nahorna plosina s oltarom lovcov perl),
// v lagune zelene skalne veze, perlove zahrady (ustrice na dne), obria lastura so svietiacou perlou v modrej jame,
// na vychode opustena chatrc lovcov perl na koloch. Dva priechody: juh (pod kamennym oblukom) a zapad (od startu).
// API: src/ostrovy/index.js
import { smooth, clamp, lerp, hmax, noise, ridge, rng } from './pomoc.js';
import * as R from './p4_vychod_rekvizity.js';

const SEED = 4606, TAU = Math.PI * 2, RR = 150;
const PRIECHODY = [1.55, 3.05];                 // juh, zapad (rad; +z = juh)
const A_KORUNA = -1.75;                         // smer skalnej Koruny (sever)
const uhol = (a, b) => { let d = a - b; d -= TAU * Math.round(d / TAU); return Math.abs(d); };
const JAMA = [-18, 14];                         // modra jama (hlbina)
// zahrady: plytke piesocne lavice v lagune [x, z, polomer, hlbka]
const ZAHRADY = [[52, 30, 26, -2.4], [-70, -42, 24, -2.2], [20, -66, 20, -2.6], [-52, 66, 22, -2.8], [70, -40, 16, -2.0]];
// zelene skalne veze v lagune a pred atolom [x, z, polomer, vyska]
const VEZE = [[34, -24, 6, 17], [46, -12, 3.2, 8], [-62, 12, 4.5, 11], [8, 60, 3.8, 9], [-34, -76, 3, 6],
  [198, -98, 6, 15], [-196, -104, 5, 11], [-176, 138, 6.5, 14], [158, 168, 4, 8]];
const ROVINA_OLTAR = [Math.cos(A_KORUNA) * 152, Math.sin(A_KORUNA) * 152];

function prstenec(x, z) {
  const r = Math.hypot(x, z) + 1e-6, a = Math.atan2(z, x), cx = x / r, cz = z / r;
  const n = noise(cx * 2.2 + 3, cz * 2.2 + 7, SEED), m = noise(cx * 5 + 1, cz * 5 + 2, SEED + 5);
  return { r, a, n, m, stred: RR + 16 * n };
}

const vyskaTer = (x, z) => {
  const { r, a, n, m, stred } = prstenec(x, z);
  const fine = noise(x * 0.032, z * 0.032, SEED + 7);                  // 3x noise
  const kor = smooth(0.9, 0.25, uhol(a, A_KORUNA));
  const w = 30 + 14 * m + 14 * kor, dr = r - stred;
  const motu = Math.max(smooth(-0.34, 0.06, n * 1.4 + m * 0.6 + 0.12), kor);
  let h = -1.3 + motu * (3.5 + 0.8 * fine) * smooth(0, 0.62, 1 - Math.abs(dr) / w);
  if (dr < 0) {
    // dno laguny: plytky koralovy prah, potom -7 m a modra jama
    let dno = -6.8 + 2.2 * fine;
    const dj = Math.hypot(x - JAMA[0], z - JAMA[1]);
    if (dj < 44) dno -= 8.5 * smooth(44, 16, dj);
    for (const [zx, zz, zr, zh] of ZAHRADY) {
      const d = Math.hypot(x - zx, z - zz) + 5 * fine;
      if (d < zr * 1.6) dno = hmax(dno, zh + 0.5 * fine - smooth(zr * 0.6, zr * 1.6, d) * 8, 1.5);
    }
    h = lerp(h, dno, smooth(w * 0.7, w * 1.8, -dr));
  } else if (dr > w * 0.78) { const o = dr - w * 0.78; h = Math.min(h, -1.3 - o * 0.55 - o * o * 0.011); }
  // Koruna: skalny polmesiac so strmymi utesmi (smerom do laguny uzky pas plaze)
  if (kor > 0) {
    const okraj = smooth(w * 0.78, w * 0.46, dr) * smooth(-w * 0.52, -w * 0.28, dr);
    if (okraj > 0) h += kor * okraj * (15 + 7 * ridge(x * 0.03, z * 0.03, SEED + 9));
  }
  // rovina pre oltar
  const du = Math.hypot(x - ROVINA_OLTAR[0], z - ROVINA_OLTAR[1]);
  if (du < 18) h = lerp(h, 18, smooth(18, 7, du));
  // priechody
  for (const pa of PRIECHODY) {
    const bok = uhol(a, pa) * r;
    if (bok < 36 && r > 80) h = Math.min(h, lerp(-4.6, 2.4, smooth(15, 36, bok)));
  }
  return h;
};

// bod na prstenci: smer a, posun od stredu prstenca; hlada najblizsi suchy bod v danom rozsahu vysok
function naPrstenci(a, hMin = 1.2, hMax = 3.6) {
  const c = Math.cos(a), s = Math.sin(a), st = prstenec(c * RR, s * RR).stred;
  for (let k = 0; k < 60; k++) {
    const r = st + (k % 2 ? 1 : -1) * Math.ceil(k / 2), h = vyskaTer(c * r, s * r);
    if (h > hMin && h < hMax) return [+(c * r).toFixed(1), +(s * r).toFixed(1)];
  }
  return null;
}
// suche motu pre chatrc, truhlicu: prvy uhol od zadaneho, kde je sus
function motuPri(a0, hMin, hMax) {
  for (let k = 0; k < 60; k++) {
    const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.03, b = naPrstenci(a, hMin, hMax);
    if (b) return [b[0], b[1], a];
  }
  return [Math.cos(a0) * RR, Math.sin(a0) * RR, a0];
}
const CHATA = motuPri(0.1, 1.5, 3.2);           // vychodne motu - chatrc lovcov
const CHATA_MOLO = [Math.cos(CHATA[2]) * 84, Math.sin(CHATA[2]) * 84];
const TRUHLA = motuPri(-2.55, 1.4, 3.2);        // SZ motu - truhlica
const TEL = motuPri(0.45, 1.3, 3);

// predmety: ustrice a koraly na dne perlovych zahrad, perly v modrej jame
const rr = rng(SEED + 30), PEVNE = [];
const naDne = (typ, x, z, rozptyl, n) => {
  for (let i = 0; i < n; i++) PEVNE.push([typ, +(x + (rr() - 0.5) * rozptyl).toFixed(1), +(z + (rr() - 0.5) * rozptyl).toFixed(1)]);
};
for (const [x, z, r] of ZAHRADY) { naDne('ustrica', x, z, r * 1.2, 10); naDne('koral', x, z, r * 1.4, 3); naDne('perla', x, z, r, 1); }
naDne('ustrica', JAMA[0], JAMA[1], 26, 8);
naDne('perla', JAMA[0], JAMA[1], 7, 3);
naDne('perla', ROVINA_OLTAR[0] + 1, ROVINA_OLTAR[1] + 3, 1.5, 1);
PEVNE.push(['nacrt', +(TRUHLA[0] + 1.4).toFixed(1), TRUHLA[1]], ['zlata_minca', +(TRUHLA[0] + 1.2).toFixed(1), +(TRUHLA[1] + 0.8).toFixed(1)],
  ['perla', +(TRUHLA[0] - 0.2).toFixed(1), +(TRUHLA[1] + 1.5).toFixed(1)], ['lano', +(CHATA[0] + 3).toFixed(1), +(CHATA[1] + 3).toFixed(1)], ['utrzok_mapy', +(CHATA[0] - 3).toFixed(1), +(CHATA[1] + 2).toFixed(1)]);

const cista = (x, z) => Math.hypot(x - CHATA[0], z - CHATA[1]) < 7 || Math.hypot(x - TRUHLA[0], z - TRUHLA[1]) < 3.5 || Math.hypot(x - ROVINA_OLTAR[0], z - ROVINA_OLTAR[1]) < 8;

export default {
  meno: 'Perlová laguna', podnadpis: 'Hlboký atol', biom: 'atol', R: 190, ext: 330, H: 22, seed: SEED,
  farby: { tr: [0x82d048, 0x5cb23c], piesok: 0xf8ecca, dno: 0xe8dcb0, skala: 0x7c8794, hl: 0xc9b27a, hlPrah: 0.38, plaz: 1.15 },
  farba(x, z, h, f) {
    // vonkajsia juhovychodna strana: cierny sopecny piesok
    const a = Math.atan2(z, x), r = Math.hypot(x, z);
    const c = smooth(1.0, 0.45, uhol(a, 0.85)) * smooth(140, 165, r);
    if (c > 0) R.primiesaj(f.piesok, R.CIERNY_PIESOK, c * 0.9 * smooth(-5, -0.8, h));
    const dj = Math.hypot(x - JAMA[0], z - JAMA[1]);
    if (dj < 52) R.primiesaj(f.piesok, [0.02, 0.07, 0.13], smooth(52, 18, dj) * 0.85);     // modra jama je tmava
  },

  vyska: vyskaTer,

  vegetacia: {
    zony: {
      haj: { palma: 1.3, ker: 0.3, trava: 12, kvet: 0.4, ibistek: 0.25, hibiskus: 0.25, monstera: 0.25, papradie: 0.4 },
      motu: { palma: 0.45, ker: 0.3, trava: 16, aloe: 0.2, kvet: 0.5, ibistek: 0.15, bobule: 0.2, balvan: 0.05, kamienky: 0.4 },
      piesok: { palma: 0.15, kamienky: 1, trava: 1.5 },
      koruna: { strom: 0.5, ker: 0.4, trava: 24, kvet: 0.9, papradie: 0.8, bobule: 0.25, palma: 0.15, aloe: 0.15, hibiskus: 0.2, spiral: 0.12 },
      skaly: { balvan: 0.3, kamienky: 1, trava: 6, aloe: 0.3 },
    },
    zona(x, z, h, P) {
      if (h < 0.45 || cista(x, z)) return null;
      if (h < 1.35) return 'piesok';
      if (h > 6) return h > 11 ? 'koruna' : 'skaly';
      return P.noise(x * 0.025, z * 0.025, 51) > 0.05 ? 'haj' : 'motu';
    },
  },

  predmety: { nahodne: ['musla', 'musla', 'kokos', 'palica', 'kamen'], pocet: 620, pevne: PEVNE },
  teleport: [CHATA[0] + 6, CHATA[1] + 4],
  pamiatkyNahlad: [...PRIECHODY.map(a => [Math.cos(a) * RR, Math.sin(a) * RR, 16, 'priechod']), [JAMA[0], JAMA[1], 22, 'modrá jama'],
    [CHATA[0], CHATA[1], 6, 'chatrč lovcov'], [TRUHLA[0], TRUHLA[1], 4, 'truhla'], [ROVINA_OLTAR[0], ROVINA_OLTAR[1], 8, 'oltár na Korune']],

  pamiatky(P) {
    const S = R.stavebnica(P), T = S.T, v = (x, z) => P.vyska(x, z);

    VEZE.forEach(([x, z, r, h], i) => R.skalnyStlp(S, x, z, r, h, { naklon: (i % 4) * 0.028 }));
    // kamenny obluk nad juznym priechodom
    {
      const a = PRIECHODY[0], r = prstenec(Math.cos(a) * RR, Math.sin(a) * RR).stred;
      const bod = da => [Math.cos(a + da) * r, Math.sin(a + da) * r];
      R.kamennyObluk(S, ...bod(-0.14), ...bod(0.14), 15, 3.2);
    }
    // balvany pod utesmi Koruny a na okraji prstenca
    for (let da = -0.85; da <= 0.85; da += 0.07) {
      const a = A_KORUNA + da, c = Math.cos(a), s = Math.sin(a);
      for (let r = 230; r > 150; r -= 1.5) {
        if (v(c * r, s * r) < 0.1) continue;
        for (let k = 0; k < 2; k++) R.balvan(S, c * (r + 1 + k * 3) + (S.r() - 0.5) * 5, 0.1, s * (r + 1 + k * 3) + (S.r() - 0.5) * 5, 1.3 + S.r() * 2, k ? 'skalaT' : 'skala');
        break;
      }
    }

    // ===== perlove zahrady: koraly na dne =====
    for (const [zx, zz, zr] of ZAHRADY) {
      for (let i = 0; i < 9; i++) {
        const a = S.r() * 6.283, d = Math.sqrt(S.r()) * zr;
        R.koraly(S, zx + Math.cos(a) * d, zz + Math.sin(a) * d, 0.8 + S.r() * 0.5);
      }
      // kol s bojou oznacuje zahradu zhora
      const y = v(zx, zz);
      S.tyc('naplav', zx, y - 0.3, zz, zx + 0.2, 1.5, zz, 0.12, 5);
      S.kus('cervena', new T.PlaneGeometry(0.9, 0.5), zx + 0.65, 1.25, zz, 0, 0.5, 0);
    }

    // ===== obria lastura so svietiacou perlou na dne modrej jamy =====
    {
      const [x, z] = JAMA, y = v(x, z);
      const polka = () => {
        const g = new T.SphereGeometry(3.2, 20, 5, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.42), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.13 * Math.sin(a * 9);
          p.setXYZ(i, p.getX(i) * k, (p.getY(i) + 3.2) * 0.75 * (1 + 0.1 * Math.sin(a * 9)), p.getZ(i) * k * 0.82);
        }
        g.computeVertexNormals();
        return g;
      };
      S.kus('lastura', polka(), x, y + 0.2, z);
      S.kus('perlet', polka(), x, y + 0.3, z, 0, 0, 0, 0.9, 0.8, 0.9);
      S.kus('lastura', polka(), x, y + 3.9, z - 3.3, Math.PI - 1.05, 0, 0);
      S.kus('perla', new T.IcosahedronGeometry(0.75, 2), x, y + 1.5, z);
      S.kol(x, z, 2.6, { yMax: y + 4 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; R.koraly(S, x + Math.cos(a) * (7 + S.r() * 3), z + Math.sin(a) * (7 + S.r() * 3), 1.2); }
      // potopeny vrak lovcov perl na svahu jamy
      R.vrak(S, { x: x + 22, z: z - 12, y: v(x + 22, z - 12) - 0.4, ry: 0.9, naklon: 0.55, d: 15, casti: 'cely', stazen: false });
    }

    // ===== chatrc lovcov perl na koloch + molo do laguny =====
    {
      const [x, z, a] = CHATA, y = Math.max(v(x, z), 1.6) + 1.0, ry = -a;
      S.skupina(x, y, z, ry, 0, 0, () => {                     // lokalne: +x = von z atolu, -x = do laguny
        for (let i = 0; i < 20; i++) S.box(i % 4 ? 'staré' : 'naplav', 0.36, 0.12, 5, -3.6 + i * 0.37, 0, 0);
        for (const [u, w] of [[-3.5, -2.4], [3.4, -2.4], [-3.5, 2.4], [3.4, 2.4], [0, -2.4], [0, 2.4]]) S.tyc('tmave', u, -3, w, u, 0.05, w, 0.17, 6);
        for (const [u, w] of [[-1.4, -2.2], [3.3, -2.2], [-1.4, 2.2], [3.3, 2.2]]) S.tyc('tmave', u, 0, w, u, 2.5, w, 0.14, 6);
        for (let i = 0; i < 11; i++) {                         // zadna a bocne steny z naplaveneho dreva
          S.box(i % 3 ? 'drevo' : 'staré', 0.12, 2.1 + S.r() * 0.2, 0.38, 3.3, 1.1, -2 + i * 0.4);
          if (i < 8) for (const w of [-2.2, 2.2]) { if (i === 3 || i === 4) continue; S.box(i % 3 ? 'staré' : 'naplav', 0.54, 2.0 + S.r() * 0.3, 0.12, -1.1 + i * 0.58, 1.05, w); }
        }
        for (const s of [-1, 1]) {                             // sedlova strecha z listov
          S.box('naplav', 5.8, 0.18, 2.9, 0.9, 3.0, s * 1.2, s * 0.52);
          for (let i = 0; i < 14; i++) S.kus(i % 2 ? 'listS' : 'list', new T.ConeGeometry(0.3, 1.0, 3, 1, true), -1.8 + i * 0.42, 2.15, s * 2.6, Math.PI - s * 0.5, 0, 0);
        }
        S.tyc('tmave', -2.1, 3.75, 0, 3.9, 3.75, 0, 0.14, 6);
        S.box('plachtaC', 2.1, 0.16, 0.9, 2.1, 0.4, 1.3);
        S.box('drevo', 1.4, 0.1, 0.8, 2.4, 0.9, -1.3);
        for (let i = 0; i < 5; i++) S.kus('perlet', new T.SphereGeometry(0.16, 7, 4, 0, 6.3, 0, 1.5), 1.9 + i * 0.25, 1.02, -1.3 + (i % 2) * 0.2);
        S.kus('perla', new T.SphereGeometry(0.07, 6, 4), 2.4, 1.1, -1.05);
        S.kus('svetlo', new T.SphereGeometry(0.15, 6, 4), -1.2, 2.3, 0);
      });
      for (const [u, w] of [[3.3, -1.6], [3.3, 0], [3.3, 1.6], [1.8, -2.2], [1.8, 2.2], [0.2, -2.2], [0.2, 2.2]])
        S.kol(x + u * Math.cos(ry) + w * Math.sin(ry), z - u * Math.sin(ry) + w * Math.cos(ry), 0.55);
      const c = Math.cos(a), s = Math.sin(a), r0 = Math.hypot(x, z);
      R.molo(S, c * (r0 - 3.6), s * (r0 - 3.6), CHATA_MOLO[0], CHATA_MOLO[1], 2.2, 1.05);
      R.susiak(S, TEL[0], TEL[1], -TEL[2]);
      R.sud(S, x - s * 4.2, z + c * 4.2); R.sud(S, x - s * 5.2, z + c * 4.6); R.bedna(S, x + s * 4.4, z - c * 4.4, 0.6);
      R.ohnisko(S, TEL[0] - Math.cos(TEL[2]) * 4.5, TEL[1] - Math.sin(TEL[2]) * 4.5, false);
    }

    // ===== truhlica na SZ motu pod ohnutymi palmami =====
    R.truhla(S, TRUHLA[0], TRUHLA[1], 1.4);
    R.kotva(S, TRUHLA[0] - 3, TRUHLA[1] + 1.5, 1.1, 0.9);
    for (const k of [-1, 1]) R.veternaPalma(S, TRUHLA[0] + k * 2.2, TRUHLA[1] - 2.6, -1.57 + k * 0.7, 5.5);

    // ===== oltar lovcov perl na Korune: kruh kamenov a perla na podstavci =====
    {
      const [x, z] = ROVINA_OLTAR, y = v(x, z);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.283, px = x + Math.cos(a) * 5.5, pz = z + Math.sin(a) * 5.5, vys = i % 3 === 0 ? 1.2 : 3.2;
        S.tyc(i % 2 ? 'skalaS' : 'skala', px, v(px, pz) - 0.4, pz, px + (S.r() - 0.5) * 0.4, y + vys, pz + (S.r() - 0.5) * 0.4, 0.65, 5, 0.38);
        R.balvan(S, px, y + vys, pz, 0.45, 'mach', 0.45);
        S.kol(px, pz, 0.75);
      }
      S.kus('skalaS', new T.CylinderGeometry(1.5, 1.8, 0.5, 8), x, y + 0.2, z);
      S.kus('skala', new T.CylinderGeometry(0.45, 0.65, 1.2, 7), x, y + 1, z);
      S.kus('lastura', new T.SphereGeometry(0.75, 12, 4, 0, 6.3, 2.0, 1.15), x, y + 2.25, z, 0, 0, 0, 1, 0.8, 1);
      S.kus('perla', new T.IcosahedronGeometry(0.3, 2), x, y + 1.95, z);
      S.kol(x, z, 1.7);
      R.vlajka(S, x + 8, v(x + 8, z + 2), z + 2, 4.5, 'plachta', 0.6);
    }

    // veterne palmy na vonkajsom brehu
    for (const a of [-0.75, -0.35, 0.62, 1.05, 2.15, 2.6, -2.85]) {
      const b = motuPri(a, 1.0, 2.4);
      if (v(b[0], b[1]) > 0.8) R.veternaPalma(S, b[0] * 1.03, b[1] * 1.03, b[2] + 0.5, 6 + S.r() * 2);
    }
    return S.hotovo();
  },
};
