// Udalosti na dlhej plavbe: delfiny, velryba, trosky lode, cajky nad hufom ryb, flasa s listom.
// Pocitaju sa metre na sirom mori (dalej od ostrovov); po dost metroch sa nieco objavi pred lodou. Vzdy len jedna udalost naraz.
// Vsetko je dobrovolne a nic neutoci. Veci na hladine su `koristi` z more.js (E alebo harpuna ich zoberie). Neuklada sa.
// Cisla a texty: obsah/plavba.js. Konzola: hra.plavba() stav, hra.plavba('velryba') spusti hned.
import * as THREE from 'three';
import { PLAVBA, UDALOSTI, LISTY_MORA, TROSKY } from './obsah/plavba.js';
import { SPRAVY } from './obsah/spravy.js';
import { vyskaTerenu, ostrovPri, pasmo } from './svet.js';
import { vyskaVody, porucha, uNoc } from './ocean.js';
import { utesPod } from './utesy.js';
import { silaBurky } from './pocasie.js';
import { pridajKorist } from './more.js';
import { geoDelfin, vtak, farba, spoj, vytvorMrtvuRybu, udalosti as zivUdalosti } from './zivocichy.js';
import { modelFlase, precitajSpravu, precitane } from './majak.js';
import { zvuky } from './zvuk.js';

const rnd = (a, b) => a + (b - a) * Math.random();
const splech = (x, y, z, s) => zivUdalosti.priSplachu?.(x, y, z, s);
let scena, ctx, metre = 0, ciel = rnd(...PLAVBA.prva), akt = null, posledna = '', cas = 0;

export function initPlavba(s, c) { scena = s; ctx = c; }   // c = { oznam, pokoj: () => bool (ziadny boj ani nahanacka) }

// ---------- modely ----------
let geoV = null;
const matV = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xb4bcc4, roughness: 0.5, envMapIntensity: 0.35 });
const VV = 1.6;                                        // mierka velryby (telo ~20 m)
function geoVelryba() {                                // telo dlhe 13 m x VV, hlava smeruje +z
  if (geoV) return geoV;
  const T = 0x3a4c5c, B = 0xa9b8c0, telo = new THREE.SphereGeometry(1, 22, 14), p = telo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {                  // kvapka: siroka hlava, k chvostu sa zuzuje a dviha
    v.fromBufferAttribute(p, i);
    const t = (v.z + 1) / 2, w = 0.16 + 0.84 * Math.pow(Math.sin(Math.min(1, t * 1.15 + 0.04) * Math.PI * 0.62), 1.3);
    p.setXYZ(i, v.x * 1.75 * w, v.y * 1.45 * w + (1 - t) * 0.35, v.z * 6);
  }
  telo.computeVertexNormals();
  const g = farba(telo, T), c = g.attributes.color, q = g.attributes.position, b = new THREE.Color(B);
  for (let i = 0; i < q.count; i++) if (q.getY(i) < -0.35 + 0.1 * Math.sin(q.getX(i) * 9)) c.setXYZ(i, b.r, b.g, b.b);   // svetle brucho s ryhami
  const plutva = s => farba(new THREE.SphereGeometry(1, 8, 6).scale(1.5, 0.12, 0.5).rotateY(s * 0.6).rotateZ(-s * 0.35).translate(s * 2.3, -0.7, 2.2), T);
  geoV = spoj([g, plutva(1), plutva(-1), farba(new THREE.ConeGeometry(0.35, 0.7, 5).scale(0.4, 1, 1.4).rotateX(-0.5).translate(0, 1.0, -2.4), T)]);
  return geoV;
}
function modelVelryby() {
  const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.scale.setScalar(VV);
  g.add(new THREE.Mesh(geoVelryba(), matV));
  const chvost = new THREE.Group(); chvost.position.set(0, 0.3, -5.6);
  const lalok = s => farba(new THREE.SphereGeometry(1, 8, 6).scale(1.5, 0.12, 0.6).rotateY(-s * 0.5).translate(s * 1.25, 0, -0.9), 0x34454f);
  chvost.add(new THREE.Mesh(spoj([lalok(1), lalok(-1), farba(new THREE.ConeGeometry(0.4, 1.6, 7).rotateX(-Math.PI / 2).translate(0, 0, -0.3), 0x3a4c5c)]), matV));
  g.add(chvost); g.userData.chvost = chvost;
  g.traverse(o => { o.frustumCulled = false; });
  return g;
}
const DREVO = [0x6b4a2e, 0x7d5836, 0x553a24];
const kvader = (w, h, d, f, x = 0, y = 0, z = 0) => farba(new THREE.BoxGeometry(w, h, d).translate(x, y, z), f);
const matD = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
const obrat = m => { const g = new THREE.Group(); m.rotation.z = Math.PI; g.add(m); return g; };   // more.js kladie korist bruskom hore, veci maju stat rovno
function sud() {
  const g = farba(new THREE.CylinderGeometry(0.34, 0.34, 1, 12), DREVO[1]), o = [-0.3, 0.3].map(y => farba(new THREE.CylinderGeometry(0.365, 0.365, 0.07, 12).translate(0, y, 0), 0x3a3a3e));
  return obrat(new THREE.Mesh(spoj([g, ...o]).rotateZ(Math.PI / 2), matD));
}
function debna() {
  const c = [kvader(1, 0.7, 0.8, DREVO[1])];
  for (const x of [-0.46, 0.46]) c.push(kvader(0.1, 0.76, 0.86, DREVO[2], x));
  c.push(kvader(1.04, 0.09, 0.86, DREVO[2], 0, 0.33));
  return obrat(new THREE.Mesh(spoj(c), matD));
}
function vrak() {                                      // zlomeny stozar s kusom plachty a dosky okolo
  const c = [farba(new THREE.CylinderGeometry(0.13, 0.17, 6, 8).rotateZ(Math.PI / 2), DREVO[2]), farba(new THREE.CylinderGeometry(0.07, 0.07, 3, 6).rotateX(Math.PI / 2).translate(1.2, 0.1, 0), DREVO[0])];
  for (let i = 0; i < 6; i++) c.push(farba(new THREE.BoxGeometry(rnd(1.2, 2.4), 0.07, 0.28).rotateY(rnd(0, 3)).translate(rnd(-3.5, 3.5), 0, rnd(-3, 3)), DREVO[i % 3]));
  const pl = new THREE.PlaneGeometry(2.6, 2.2, 8, 7).rotateX(-Math.PI / 2), p = pl.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.07 + 0.07 * Math.sin(p.getX(i) * 3 + p.getZ(i) * 2));
  pl.computeVertexNormals(); c.push(farba(pl.translate(1.4, 0, -1.3), 0xd8cdb2));
  const m = new THREE.Mesh(spoj(c), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
  return m;
}

// ---------- miesto pred lodou ----------
const smerLode = l => { const r = l.rych.length(); return r > 0.5 ? [l.rych.x / r, l.rych.y / r] : [-Math.sin(l.smer), -Math.cos(l.smer)]; };
const volne = (x, z, h, r = 12) => vyskaTerenu(x, z) < -h && !ostrovPri(x, z, 1.4) && !utesPod(x, z, r);
function miesto(l, h, od, po, bokMin = 0) {
  const [sx, sz] = smerLode(l);
  for (let i = 0; i < 24; i++) {
    const d = rnd(od, po), b = rnd(Math.max(bokMin, 6), Math.max(bokMin + 14, d * 0.35)) * (Math.random() < 0.5 ? 1 : -1);
    const x = l.poz.x + sx * d - sz * b, z = l.poz.y + sz * d + sx * b;
    if (volne(x, z, h)) return { x, z, bok: b };
  }
  return null;
}
const kde = b => b > 0 ? 'Vpravo pred tebou' : 'Vľavo pred tebou';

// ---------- udalosti: start vrati stav s tik(dt, l) (false = koniec) a koniec() ----------
const START = {
  delfiny(l) {
    const cleny = Array.from({ length: 5 }, (_, i) => {
      const m = new THREE.Mesh(geoDelfin, matV); m.rotation.order = 'YXZ'; m.scale.setScalar(rnd(1.15, 1.45)); m.frustumCulled = false; scena.add(m);
      return { m, bok: (i % 2 ? 1 : -1) * rnd(4, 7.5 + i), vpred: rnd(-4, 9), T: rnd(2.6, 3.6), f: Math.random(), vonku: false };
    });
    const [sx, sz] = smerLode(l), s = { x: l.poz.x - sx * 25, z: l.poz.y - sz * 25, sx, sz, stoji: 0 };
    return {
      tik(dt, l, t) {
        const [nx, nz] = smerLode(l), k = 1 - Math.exp(-1.2 * dt), odchod = t > UDALOSTI.delfiny.trvanie;
        s.sx += (nx - s.sx) * k; s.sz += (nz - s.sz) * k; const n = Math.hypot(s.sx, s.sz) || 1, ux = s.sx / n, uz = s.sz / n;
        if (odchod) { s.x += ux * 13 * dt; s.z += uz * 13 * dt; } else { s.x += (l.poz.x - s.x) * k + l.rych.x * dt; s.z += (l.poz.y - s.z) * k + l.rych.y * dt; }
        s.stoji = l.rychlost() < 1.2 ? s.stoji + dt : 0;
        for (const c of cleny) {
          const x = s.x + ux * c.vpred - uz * c.bok, z = s.z + uz * c.vpred + ux * c.bok, w = vyskaVody(x, z, cas);
          c.f += dt / c.T; const f = c.f % 1, skok = f < 0.42, q = f / 0.42;   // cast cyklu je vo vzduchu, zvysok tesne pod hladinou
          const y = skok ? 2.3 * (1 - (2 * q - 1) ** 2) - 0.4 : -0.4 - 0.7 * Math.sin((f - 0.42) / 0.58 * Math.PI);
          if (skok !== c.vonku) { c.vonku = skok; splech(x, w, z, 0.8); if (uNoc.value > 0.5) porucha(x, z, 2.5); }
          c.m.visible = vyskaTerenu(x, z) < -2.5;
          c.m.position.set(x, w + y, z);
          c.m.rotation.set(skok ? -Math.atan(0.9 * (1 - 2 * q)) : 0.15 * Math.cos(f * 6.28), Math.atan2(ux, uz), 0);
        }
        return t < UDALOSTI.delfiny.trvanie + 7 && s.stoji < 8;
      },
      koniec() { for (const c of cleny) scena.remove(c.m); },
    };
  },

  velryba(l) {
    const b = miesto(l, UDALOSTI.velryba.hlbka, 75, 110, 24); if (!b) return null;
    const [sx, sz] = smerLode(l), g = modelVelryby(), hd = Math.atan2(sx, sz) + (b.bok > 0 ? 0.35 : -0.35);   // pluje podobnym smerom a pomaly od lode
    const v = { x: b.x, z: b.z, f: 0 }, CYK = 13;
    scena.add(g);
    return {
      bok: b.bok,
      tik(dt, l, t) {
        const posledny = t > UDALOSTI.velryba.trvanie - CYK, f = (t % CYK) / CYK, ch = g.userData.chvost;
        const vx = Math.sin(hd), vz = Math.cos(hd);
        if (vyskaTerenu(v.x + vx * 14, v.z + vz * 14) > -8 || Math.hypot(v.x - l.poz.x, v.z - l.poz.y) < 14) return this.ponor(dt);
        v.x += vx * 3 * dt; v.z += vz * 3 * dt;
        const w = vyskaVody(v.x, v.z, cas), h = Math.sin(Math.min(1, f / 0.7) * Math.PI);         // 0 pod vodou .. 1 chrbat vonku
        g.position.set(v.x, w - 5.4 + 5.6 * h, v.z);
        g.rotation.set(f < 0.7 ? -0.2 * Math.cos(f / 0.7 * Math.PI) : 0.2, hd, 0);
        ch.rotation.x = 0.25 * Math.sin(t * 1.6);
        if (f > 0.16 && f < 0.3) {                      // vyfuknutie
          if (!v.fuk) { v.fuk = true; zvuky.velryba?.(Math.max(0.15, 1 - Math.hypot(v.x - l.poz.x, v.z - l.poz.y) / 140)); }
          for (let i = 0; i < 4; i++) ctx.pena(v.x + vx * 5.6 + rnd(-0.3, 0.3), g.position.y + 2.1, v.z + vz * 5.6 + rnd(-0.3, 0.3), rnd(-1.3, 1.3), rnd(7, 12), rnd(-1.3, 1.3), 1.6);
        } else v.fuk = false;
        if (posledny && f > 0.5) {                      // posledny ponor: chvost hore
          const q = Math.min(1, (f - 0.5) / 0.42);
          g.rotation.x = 0.2 + 0.95 * Math.sin(q * Math.PI * 0.6); g.position.y = w - 1.6 - 4.2 * q * q - 9 * Math.max(0, f - 0.8) / 0.2; ch.rotation.x = -0.7 * q;
          if (q > 0.8 && !v.plesk) { v.plesk = true; for (let i = 0; i < 3; i++) splech(v.x - vx * 4 + rnd(-2, 2), w, v.z - vz * 4 + rnd(-2, 2), 1.5); }
        }
        return t < UDALOSTI.velryba.trvanie;
      },
      ponor(dt) { g.position.y -= 2.2 * dt; g.rotation.x = Math.min(0.5, g.rotation.x + 0.3 * dt); return g.position.y > -9; },
      koniec() { scena.remove(g); },
    };
  },

  trosky(l) {
    const b = miesto(l, UDALOSTI.trosky.hlbka, 70, 110); if (!b) return null;
    const p = pasmo(b.x, b.z), v = vrak(); scena.add(v);
    const veci = [];
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + rnd(0, 0.8), r = rnd(5, 8), je = i === 3;
      veci.push(pridajKorist({ mesh: je ? debna() : sud(), x: b.x + Math.cos(a) * r, z: b.z + Math.sin(a) * r, obsah: je ? TROSKY.debna(p) : TROSKY.sud(), text: je ? 'vyloviť debnu' : 'vyloviť sud' }));
    }
    return {
      bok: b.bok, veci,
      tik(dt, l, t) { const h = vyskaVody(b.x, b.z, cas); v.position.set(b.x, h + 0.02, b.z); v.rotation.set(0.05 * Math.sin(cas * 0.7), 0.6, 0.05 * Math.sin(cas * 0.9)); return t < UDALOSTI.trosky.trvanie && veci.some(k => !k.hotovo) || Math.hypot(b.x - l.poz.x, b.z - l.poz.y) < 60; },
      koniec() { scena.remove(v); v.geometry.dispose(); for (const k of veci) k.hotovo = true; },
    };
  },

  hejno(l) {
    const b = miesto(l, UDALOSTI.hejno.hlbka, 65, 100); if (!b) return null;
    const vtaci = Array.from({ length: 8 }, () => { const g = vtak(0xf4f4f0, 0xe6e8ea, 0x45484d, 1.6, 0.2); scena.add(g); return { g, r: rnd(3, 11), h: rnd(5, 12), w: rnd(0.5, 0.9) * (Math.random() < 0.5 ? 1 : -1), a: rnd(0, 6.28), ph: rnd(0, 6) }; });
    const veci = Array.from({ length: 3 }, () => pridajKorist({ mesh: vytvorMrtvuRybu(new THREE.Color(0xc8d8e0), 0.8), x: b.x + rnd(-5, 5), z: b.z + rnd(-5, 5), obsah: [['ryba', 1]], text: 'zobrať rybu, čo upustila čajka' }));
    let dalsi = 0;
    return {
      bok: b.bok, veci,
      tik(dt, l, t) {
        const h = vyskaVody(b.x, b.z, cas), pryc = Math.max(0, t - UDALOSTI.hejno.trvanie);
        for (const c of vtaci) {
          c.a += c.w * dt; const r = c.r + pryc * 7, sw = Math.max(0, Math.sin(cas * 0.55 + c.ph) - 0.75) * 4;   // obcas sa strmhlav vrhne k hladine
          c.g.position.set(b.x + Math.cos(c.a) * r, h + c.h * (1 - 0.85 * sw) + pryc * 2.5, b.z + Math.sin(c.a) * r);
          c.g.rotation.set(sw * 0.5, Math.atan2(-Math.sin(c.a) * c.w, Math.cos(c.a) * c.w), -Math.sign(c.w) * 0.3);
          const k = Math.sin(cas * 9 + c.ph) * 0.5 * (1 - sw); c.g.userData.kp.rotation.z = k; c.g.userData.kl.rotation.z = -k;
        }
        if (!pryc && (dalsi -= dt) < 0) { dalsi = rnd(0.25, 0.7); splech(b.x + rnd(-6, 6), h, b.z + rnd(-6, 6), rnd(0.25, 0.5)); }   // hladina pod nimi „vrie“
        return pryc < 8;
      },
      koniec() { for (const c of vtaci) scena.remove(c.g); },
    };
  },

  flasa(l) {
    const id = LISTY_MORA.find(id => !precitane.has(SPRAVY.findIndex(s => s.id === id))); if (!id || precitane.size < 2) return null;   // az po prvych listoch zo sus, aby neplietla ulohy
    const b = miesto(l, UDALOSTI.flasa.hlbka, 50, 80); if (!b) return null;
    const m = modelFlase(); m.scale.setScalar(1.8);
    const lesk = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.ziara(), color: 0xfff2c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); scena.add(lesk);
    const k = pridajKorist({ mesh: obrat(m), x: b.x, z: b.z, text: 'vyloviť fľašu s listom', get obsah() { precitajSpravu(id); return []; } });
    return {
      bok: b.bok, veci: [k],
      tik(dt, l, t) { const q = Math.max(0, Math.sin(cas * 1.7)) ** 6; lesk.position.set(k.x, k.y + 0.5, k.z); lesk.scale.setScalar(0.6 + 2.4 * q); lesk.material.opacity = 0.25 + 0.75 * q; return !k.hotovo && t < UDALOSTI.flasa.trvanie; },
      koniec() { scena.remove(lesk); lesk.material.dispose(); k.hotovo = true; },
    };
  },
};

function vyber(p) {
  const m = Object.entries(UDALOSTI).filter(([id, u]) => u.od <= p && id !== posledna);
  let r = Math.random() * m.reduce((s, [, u]) => s + u.vaha, 0);
  for (const [id, u] of m) if ((r -= u.vaha) <= 0) return id;
  return m[0][0];
}
export function spustiPlavbu(id, l) {
  if (akt) { akt.koniec(); akt = null; }
  const s = START[id]?.(l); if (!s) return false;
  akt = s; akt.id = id; akt.t = 0; posledna = id;
  ctx.oznam(UDALOSTI[id].text(kde(s.bok || 1)));
  return true;
}
export const stavPlavby = () => ({ metre: Math.round(metre), ciel: Math.round(ciel), akt: akt?.id || null, t: akt ? +akt.t.toFixed(1) : 0, veci: akt?.veci?.map(k => [Math.round(k.x), Math.round(k.z), !!k.hotovo]) });

export function aktualizujPlavbu(dt, c, { lod, vLodi }) {
  cas = c;
  if (akt) {
    akt.t += dt;
    const daleko = Math.hypot(lod.poz.x - (akt.veci?.[0]?.x ?? lod.poz.x), lod.poz.y - (akt.veci?.[0]?.z ?? lod.poz.y)) > 420;
    if (!akt.tik(dt, lod, akt.t) || daleko) { akt.koniec(); akt = null; metre = 0; ciel = rnd(...PLAVBA.dalsia); }
    return;
  }
  if (!vLodi || lod.rychlost() < PLAVBA.minRychlost) return;
  const { x, y: z } = lod.poz;
  metre += lod.rychlost() * dt;
  if (metre < ciel) return;
  if (ostrovPri(x, z, 1.5) || silaBurky(x, z) > 0.25 || !ctx.pokoj()) { metre = ciel - 60; return; }   // skus to o chvilu
  for (let i = 0; i < 3; i++) if (spustiPlavbu(vyber(pasmo(x, z)), lod)) return;
  metre = ciel - 60;
}
