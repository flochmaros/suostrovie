// Okolie Dielne predkov za behu: lavova rieka od dielne az do mora (stuhnuta kora na mostiku a pri mori, para),
// dym z puklin na spalenisku, vysoky dymovy stlp a nocna ziara (orientacny bod z mora), palenie lavou.
// Tvar terenu, spalenisko a body rieky su v ostrovy/ohniva_hora.js; skupina g ma suradnice dielne (x = t, z = s).
import * as THREE from 'three';
import { vyskaTerenu } from './svet.js';
import { zDielne, doDielne, riekaT, MOST, MORE_S, DYMY } from './ostrovy/ohniva_hora.js';
import { lavaMaterial, stuha } from './dielna_model.js';
import { vytvorCastice, MAPA_KRUH } from './castice.js';
import { tmaNoci } from './pocasie.js';
import { zran, stav as stavPreziti } from './preziti.js';

const nahoda = k => (Math.random() - 0.5) * k;

export function vytvorOkolie(scena, g, cas, ox, oz) {
  const vyskaD = (t, s) => { const [x, z] = zDielne(t, s); return vyskaTerenu(ox + x, oz + z); };
  const svet = (t, y, s) => g.localToWorld(new THREE.Vector3(t, y, s));

  // ---------- rieka: z diery v prednom mure dolu a po terene do mora (dva useky, medzi nimi mostik z kory) ----------
  const usek = (od, po) => {
    const b = [];
    for (let s = od; ; s += 1.4) {
      const u = Math.min(s, po), t = riekaT(u);
      let y = -9;
      for (const dt of [-1.2, 0, 1.2]) y = Math.max(y, vyskaD(t + dt, u));
      b.push([t, Math.max(y, 0.05) + 0.22, u]);
      if (u >= po) return b;
    }
  };
  const horny = usek(146, MOST[0]), dolny = usek(MOST[1], MORE_S + 1);
  const vytok = [[-10, 15.7, 141.6], [-10, 15.1, 143.1], [-10, 14.5, 143.8], [-10, 13, 144.2], [-10.1, 10.5, 144.4], [-10.2, 8.9, 144.8], horny[0]];
  const L = opt => lavaMaterial(cas, opt);
  const sirka = dd => 3.2 + Math.sin(dd * 0.23) * 0.8 + Math.sin(dd * 0.71) * 0.3;
  g.add(stuha(vytok, dd => 1.5 + Math.min(1, dd / 7), L({ rychlost: 1.1 }), 0.35));
  g.add(stuha(horny, sirka, L({ rychlost: 0.42, hustota: 0.5 }), 1.2));
  g.add(stuha(dolny, dd => sirka(dd) * (1 + Math.min(0.5, dd / 160)), L({ rychlost: 0.32, hustota: 0.5 }), 1.2));
  // pri mori lava chladne: kratky tmavsi koniec
  const koniec = [dolny.at(-1), [riekaT(299), Math.max(vyskaD(riekaT(299), 299), 0) + 0.16, 299], [riekaT(303), Math.max(vyskaD(riekaT(303), 303), 0) + 0.1, 303]];
  g.add(stuha(koniec, dd => 4.5 - dd * 0.3, L({ farby: [0x080403, 0x7a1802, 0xff5a10], rychlost: 0.2, hustota: 0.7, jas: 0.8 }), 0.8));

  // diera v mure s kamennym lemom
  const tma = new THREE.MeshStandardMaterial({ color: 0x0d0a09, roughness: 1 });
  const lem = new THREE.MeshStandardMaterial({ color: 0x3a302a, roughness: 0.95, flatShading: true });
  const kocka = (w, h, d, x, y, z, m, rz = 0) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(x, y, z); k.rotation.z = rz; k.castShadow = k.receiveShadow = true; g.add(k); };
  kocka(2.6, 1.9, 0.5, -10, 14.85, 143.05, tma);
  for (const str of [-1, 1]) kocka(0.7, 2.3, 1.0, -10 + str * 1.6, 14.8, 143.15, lem, str * 0.05);
  kocka(4.1, 0.65, 1.1, -10, 16.05, 143.05, lem);
  kocka(2.5, 0.4, 1.7, -10, 13.95, 143.3, lem);

  // balvany po brehoch, kora na mostiku a pri mori
  const brehy = [], kora = [];
  [...horny, ...dolny].forEach(([t, y, s], i) => {
    for (const str of [-1, 1]) if ((i + (str > 0)) % 2 === 0 && s > 150) brehy.push([t + str * (2.35 + (i % 3) * 0.35), y - 0.3, s + (i % 5) * 0.25, 0.4 + (i * 37 % 10) / 18, i]);
  });
  for (let i = 0; i < 52; i++) {                          // mostik: ploche dosky stuhnutej lavy ponad rieku
    const s = MOST[0] - 0.4 + (i % 13) / 12 * (MOST[1] - MOST[0] + 0.8), t = riekaT(s) - 3.2 + Math.floor(i / 13) * 2.1 + Math.sin(i * 2.7) * 0.4;
    kora.push([t, vyskaD(t, s) + 0.12, s, 1.15 + (i % 3) * 0.2, i]);
  }
  for (let i = 0; i < 26; i++) {                          // vankuse lavy na jazyku v mori
    const s = 293 + (i % 9) * 1.7, t = riekaT(s) + (i % 2 ? 1 : -1) * (2.2 + (i % 4) * 1.1);
    brehy.push([t, Math.max(vyskaD(t, s), 0) + 0.1, s, 0.7 + (i % 5) * 0.2, i]);
  }
  const instancie = (zoznam, splosti) => {
    const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x171210, roughness: 0.9, flatShading: true }), zoznam.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sk = new THREE.Vector3();
    zoznam.forEach(([t, y, s, r, i], k) => {
      q.setFromEuler(e.set(splosti < 0.4 ? 0 : i, i * 2.3, splosti < 0.4 ? 0 : i * 0.7));
      im.setMatrixAt(k, M.compose(v.set(t, y, s), q, sk.set(r, r * splosti, r * 1.1)));
    });
    im.castShadow = im.receiveShadow = true;
    g.add(im);
  };
  instancie(brehy, 0.75);
  instancie(kora, 0.22);

  // ---------- nocna ziara: pozdlz rieky, para pri mori a velka ziara nad dielnou (orientacny bod) ----------
  const ziara = (t, y, s, velkost, sila, druh) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: MAPA_KRUH, color: 0xff5412, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sp.position.set(t, y, s); sp.scale.set(velkost, velkost, 1); g.add(sp);
    return { sp, sila, druh };
  };
  const ziary = [...horny, ...dolny].filter((_, i) => i % 3 === 1).map(([t, y, s]) => ziara(t, y + 0.6, s, 9, 0.17, 'rieka'));
  ziary.push(ziara(riekaT(298), 1.5, 298, 20, 0.45, 'rieka'), ziara(0, 58, 96, 130, 0.2, 'maják'), ziara(0, 78, 90, 90, 0.11, 'maják'));

  // ---------- castice ----------
  const para = vytvorCastice(scena, { pocet: 420, velkost: 4.6, nepriehladnost: 0.17 });
  const dymy = vytvorCastice(scena, { pocet: 160, velkost: 2.2, nepriehladnost: 0.3 });
  const stlp = vytvorCastice(scena, { pocet: 560, velkost: 21, nepriehladnost: 0.25 });
  const iskry = vytvorCastice(scena, { pocet: 130, velkost: 0.16, aditivne: true, jas: 3 });
  let casPary = 0, casDymu = 0, casStlpu = 0, casPalenia = 0;
  const tmp = new THREE.Vector3();

  // je bod [t, s, y] v tecucej lave rieky? (mostik je bezpecny)
  const vLave = (t, s, y) => s > 145.5 && s < MORE_S && !(s > MOST[0] - 1 && s < MOST[1] + 1) && Math.abs(t - riekaT(s)) < 1.35 && y < vyskaD(t, s) + 0.7;

  return {
    // zije = obor porazeny a stavidlo opravene (dielna ma srdce); pracuje = prave tecie tavba
    aktualizuj(dt, hrac, { dist, zije, pracuje, kamera }) {
      casPary -= dt; casDymu -= dt; casStlpu -= dt; casPalenia -= dt;
      const noc = tmaNoci();
      // cast je v noci tmavsia (castice nie su osvetlene)
      for (const c of [para, dymy, stlp]) c.jas(Math.max(0.05, (1 - noc) ** 1.6));
      for (const z of ziary) {
        const daleko = kamera ? THREE.MathUtils.smoothstep(kamera.position.distanceTo(z.sp.getWorldPosition(tmp)), 30, 150) : 1;
        const k = z.druh === 'maják' ? noc * (pracuje ? 1.5 : zije ? 1.15 : 0.75) : 0.06 + noc;
        z.sp.material.opacity = Math.min(1, z.sila * k * (0.08 + 0.92 * daleko));
      }
      if (casStlpu <= 0) {                                // vysoky stlp dymu nad dielnou: vidno ho z mora
        casStlpu = pracuje ? 0.07 : zije ? 0.09 : 0.1;
        for (const [t, y] of zije ? [[-16.5, 58.5], [16.5, 55.5]] : [[0, 46]]) {
          const p = svet(t, y, 87);
          stlp.vypust(p.x + nahoda(2), p.y, p.z + nahoda(2), 1.7 + nahoda(0.8), 7.5 + Math.random() * 2, -0.5 + nahoda(0.6),
            pracuje ? 0x161110 : zije ? 0x221c1a : 0x2c2624, 18 + Math.random() * 6, -0.01);
        }
      }
      if (casPary <= 0) {                                 // lava sa vlieva do mora: kluby pary a prskanie
        casPary = 0.13;
        for (let i = 0; i < 4; i++) {
          const s = 296 + Math.random() * 9, t = riekaT(s) + nahoda(9), p = svet(t, 0.3, s);
          para.vypust(p.x, p.y, p.z, nahoda(1.2) + 0.5, 2 + Math.random() * 2.6, nahoda(1.2), 0xdfe6e8, 2.5 + Math.random() * 2.5, -0.15);
        }
        const p = svet(riekaT(298) + nahoda(5), 0.7, 297 + Math.random() * 4);
        iskry.vypust(p.x, p.y, p.z, nahoda(3), 1.5 + Math.random() * 3, nahoda(3), 0xff7a20, 0.8, 8);
      }
      if (dist < 260 && casDymu <= 0) {                   // dym z puklin + iskry nad riekou
        casDymu = 0.16;
        const [t, s] = DYMY[Math.floor(Math.random() * DYMY.length)], p = svet(t + nahoda(2.5), vyskaD(t, s) + 0.3, s + nahoda(2.5));
        dymy.vypust(p.x, p.y, p.z, 0.4 + nahoda(0.5), 0.9 + Math.random(), nahoda(0.5), 0x554e49, 2.5 + Math.random() * 2, -0.12);
        const s2 = 150 + Math.random() * 140, t2 = riekaT(s2);
        const q = svet(t2 + nahoda(2.4), vyskaD(t2, s2) + 0.5, s2);
        iskry.vypust(q.x, q.y, q.z, nahoda(1), 0.8 + Math.random() * 1.8, nahoda(1), 0xff8a24, 0.7 + Math.random(), 2.5);
      }
      para.aktualizuj(dt); dymy.aktualizuj(dt); stlp.aktualizuj(dt); iskry.aktualizuj(dt);
      // kto stupi do tecucej lavy, popali sa
      if (dist < 220 && casPalenia <= 0 && !stavPreziti.mrtvy) {
        const [s, t] = doDielne(hrac.x - ox, hrac.z - oz);
        if (vLave(t, s, hrac.y)) { casPalenia = 0.5; zran(9, 'lava'); }
      }
    },
  };
}
