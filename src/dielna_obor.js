// Lavovy obor a Dielna predkov: predkovia ho spútali a jeho zerave srdce bolo ohnom dielne. Kym nie je porazeny, spi
// v lavovej nadrzi nad stavidlom. Ked hrac vstupi na hornu terasu (alebo skusi opravit stavidlo), vynori sa a skoci na
// terasu - dalej bojuje bezny boss 'lavovy_obr' z nepriatelia.js, uzavrety v arene. Strazi aj majak 3: majak ho sam
// nespawnuje (obsah/majaky.js strazcaV), len sleduje, ci padol. Zdroj pravdy "porazeny" riesi dielna.js.
import * as THREE from 'three';
import { modelLavovyObr } from './modely_bossov.js';
import { spawnNepriatela } from './nepriatelia.js';
import { zDielne, doDielne } from './ostrovy/ohniva_hora.js';
import { vytvorCastice } from './castice.js';
import { zvuky } from './zvuk.js';
import { stav as stavPreziti } from './preziti.js';

const SPI = { t: -1.3, y: 38.3, s: 86.3, yaw: 1.05, sc: 2.75 };       // v nadrzi (hladina lavy 39.52), hlava mieri do strany a k hracovi
const HORE = { t: 0, y: 41.8, s: 86.8, yaw: 0, sc: 4.2 };           // vynoreny nad nadrzou
const DOPAD = { t: 0, y: 38, s: 93.4 };
const ARENA = { s: [90.6, 95.8], t: [-13.5, 13.5] };
const TRVA = 4.4;                                                     // vynorenie v sekundach
const nahoda = k => (Math.random() - 0.5) * k;
const S = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;

export function vytvorObor(scena, g, { ox, oz, ctx }) {
  const m = modelLavovyObr();
  const spac = new THREE.Group();
  spac.add(m.g); g.add(spac); spac.visible = false;
  const hlava = m.g.getObjectByName('hlava'), celust = m.g.getObjectByName('celust');
  const chvost = [0, 1, 2].map(i => m.g.getObjectByName('chvost_' + i));
  const falosny = { typ: '', ph: 0, faza2: false };
  const dym = vytvorCastice(scena, { pocet: 120, velkost: 1.5, nepriehladnost: 0.35 });
  const iskry = vytvorCastice(scena, { pocet: 260, velkost: 0.2, aditivne: true, jas: 3 });
  let faza = 'spi', cas = 0, dalsiDych = 0, rev = false, dopad = false;
  const tmp = new THREE.Vector3();
  const svet = (t, y, s) => g.localToWorld(tmp.set(t, y, s));

  function splech(t, y, s, n, sila) {                    // prskajuca lava
    const p = svet(t, y, s);
    for (let i = 0; i < n; i++) iskry.vypust(p.x + nahoda(4), p.y, p.z + nahoda(4), nahoda(sila), Math.random() * sila + 1, nahoda(sila), Math.random() < 0.3 ? 0xffd050 : 0xff5a10, 0.6 + Math.random() * 0.9, 12);
  }
  function oblak(t, y, s, n, farba = 0x3a302c, r = 1) {
    const p = svet(t, y, s);
    for (let i = 0; i < n; i++) dym.vypust(p.x + nahoda(r), p.y + Math.random() * 0.4, p.z + nahoda(r), nahoda(0.6), 0.8 + Math.random() * 1.2, nahoda(0.6), farba, 1.6 + Math.random() * 1.8, -0.2);
  }
  // hlava spiaceho obra vo svete (priblizne) - odtial dymi z nozdier
  const nozdry = () => [spac.position.x + Math.sin(spac.rotation.y) * 1.75 * spac.scale.x, spac.position.y + 0.78 * spac.scale.x, spac.position.z + Math.cos(spac.rotation.y) * 1.75 * spac.scale.x];

  function poloz(p, yaw, sc) { spac.position.set(p.t, p.y, p.s); spac.rotation.set(0, yaw, 0); spac.scale.setScalar(sc); }
  function poza(dt, t, zdvih, papula, skrutenie) {      // kostra: dych, zdvih hlavy, otvorena tlama, stoceny chvost
    falosny.ph += dt * 0.8;
    m.anim(falosny, dt, t, 0, 0, 0);
    if (hlava) hlava.rotation.x = -zdvih + Math.sin(t * 0.9) * 0.03;
    if (celust) celust.rotation.x = papula;
    chvost.forEach((c, i) => { if (c) c.rotation.y = skrutenie * (0.75 + i * 0.2) + Math.sin(t * 0.5 + i) * 0.05; });
  }

  // priserka spi: dych, obcas pohne hlavou, z nozdier ide dym
  function spanok(dt, t, dist, hrac) {
    const pohyb = S(Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1), 0.45, 0.75);   // obcasne prevalenie
    poloz({ t: SPI.t, y: SPI.y + Math.sin(t * 1.05) * 0.13 + pohyb * 0.25, s: SPI.s }, SPI.yaw + pohyb * 0.12, SPI.sc);
    poza(dt, t, pohyb * 0.35, 0.05 + pohyb * 0.2, 0.95);
    if (dist < 220 && (dalsiDych -= dt) <= 0) {
      dalsiDych = 5.8 + Math.random() * 0.4;
      oblak(...nozdry(), 9, 0x4a403a, 0.8);
      const p = svet(SPI.t, SPI.y, SPI.s), vz = Math.hypot(p.x - hrac.x, p.z - hrac.z);
      if (vz < 48) zvuky.oborDych(1 - vz / 55);
    }
    if (Math.random() < dt * 2.5) splech(SPI.t + nahoda(6), 39.7, SPI.s + nahoda(2.5), 2, 2.2);
  }

  function vynaranie(dt, t, hrac) {
    cas += dt;
    const k = Math.min(1, cas / TRVA);
    const trasenie = 1 - S(k, 0.2, 0.3), hore = S(k, 0.22, 0.52), skok = S(k, 0.6, 0.86);
    const p = {
      t: lerp(SPI.t, HORE.t, hore) + trasenie * Math.sin(t * 47) * 0.14,
      y: skok > 0 ? lerp(HORE.y, DOPAD.y, skok) + Math.sin(skok * Math.PI) * 2.6 : lerp(SPI.y, HORE.y, hore),
      s: skok > 0 ? lerp(HORE.s, DOPAD.s, skok) : lerp(SPI.s, HORE.s, hore),
    };
    poloz(p, lerp(SPI.yaw, HORE.yaw, hore), lerp(SPI.sc, HORE.sc, hore));
    const revanie = S(k, 0.38, 0.46) * (1 - S(k, 0.62, 0.72));
    poza(dt, t, revanie * 0.85 + hore * 0.2, revanie * 0.95, 0.95 * (1 - hore));
    if (k < 0.3) { splech(SPI.t + nahoda(7), 39.7, SPI.s + nahoda(3), 3, 4); if (Math.random() < 0.3) oblak(SPI.t + nahoda(6), 40, SPI.s, 2, 0x2c2420, 2); ctx.kam?.zatras(0.008 + k * 0.05); }
    else if (k < 0.62) { splech(p.t + nahoda(4), 39.8, p.s + nahoda(3), 9, 9); if (revanie > 0.5) ctx.kam?.zatras(0.03); }
    else if (skok < 1) splech(p.t, p.y + 0.5, p.s, 3, 3);                            // kvapka z neho lava
    if (!rev && k > 0.38) { rev = true; zvuky.oborRev(); oblak(...nozdry(), 20, 0x2c2420, 2); }
    if (!dopad && skok >= 1) {
      dopad = true; zvuky.pad(); zvuky.vlna(1); ctx.kam?.zatras(0.14);
      splech(DOPAD.t, 38.3, DOPAD.s, 90, 9); oblak(DOPAD.t, 38.4, DOPAD.s, 26, 0x6a5c50, 9);
    }
    return k >= 1;
  }

  // boss ostane na hornej terase (nepriatelia inak muroch nevnimaju)
  function arena(e) {
    const [s, t] = doDielne(e.x - ox, e.z - oz);
    const sn = THREE.MathUtils.clamp(s, ...ARENA.s), tn = THREE.MathUtils.clamp(t, ...ARENA.t);
    if (sn !== s || tn !== t) { const [x, z] = zDielne(tn, sn); e.x = ox + x; e.z = oz + z; }
  }
  function spusti(majak, hrac) {
    const [x, z] = zDielne(DOPAD.t, DOPAD.s);
    const e = spawnNepriatela('lavovy_obr', ox + x, oz + z);
    if (!e) return;
    e.hd = Math.atan2(hrac.x - e.x, hrac.z - e.z);
    e.arena = arena; e.stav = 'honi';
    majak.boss = e;                                       // majak sleduje smrt, lecenie po uteku a HP pruh
  }

  return {
    faza: () => faza,
    zobud() {
      if (faza !== 'spi') return;
      faza = 'vynara'; cas = 0; rev = dopad = false;
      zvuky.napriah(); zvuky.vlna(0.8);
      ctx.oznam('🌋 Láva v nádrži sa vzdúva… niečo sa prebúdza!');
    },
    reset() { faza = 'spi'; },
    aktualizuj(dt, t, hrac, { dist, majak, porazeny, pesi }) {
      dym.aktualizuj(dt); iskry.aktualizuj(dt);
      if (!majak) return;
      if (porazeny) { faza = 'mrtvy'; spac.visible = false; return; }
      if (faza === 'mrtvy') faza = 'spi';
      if (faza === 'boj' && !majak.boss) { faza = 'spi'; ctx.oznam('Obor sa vrátil do lávového lôžka…'); }   // hrac zomrel / usiel: vylieci sa
      spac.visible = faza !== 'boj';
      if (faza === 'spi') {
        spanok(dt, t, dist, hrac);
        if (!pesi || stavPreziti.mrtvy || dist > 60) return;
        const [s, tt] = doDielne(hrac.x - ox, hrac.z - oz);
        if (s > 82 && s < 98.2 && Math.abs(tt) < 20.5 && hrac.y > 36.5) this.zobud();
      } else if (faza === 'vynara' && vynaranie(dt, t, hrac)) {
        faza = 'boj'; spac.visible = false;
        spusti(majak, hrac);
        ctx.oznam('🐉 Pradávny lávový jašter sa prebudil!');
      }
    },
  };
}
