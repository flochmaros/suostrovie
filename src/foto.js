// hra.foto(): zabery hry ulozene na disk, bez screenshotov prehliadaca (skryty panel kresli ~1 snimku za sekundu).
//   await hra.foto('osada')                    -> foto/osada/<meno>.jpg (zoznam miest: obsah/foto_miesta.js)
//   await hra.foto('osada', 'krcma_dnu')       -> len jeden zaber zo sady
//   await hra.foto('tu', 'meno')               -> aktualny pohlad -> foto/tu/<meno>.jpg
//   await hra.foto('porovnaj', 'osada', 'pred')  (a po zmene 'po') -> foto/osada/pred|po/<meno>.jpg
//   hra.foto()                                 -> zoznam sad
// Vrati cesty k suborom; obrazky sa potom citaju nastrojom Read. Uklada server.py (POST /foto), na webe nefunguje.
// V zabere je len 3D obraz: HTML prvky (HUD, batoh, menu) v nom nie su.
//
// Nemeni stav hry: pocas fotenia stoji hlavna slucka aj ukladanie (foto.bezi), herna logika sa nevola
// (len dostavba sveta, svetlo a voda okolo kamery) a hrac, lod, kamera, cas a pocasie sa potom vratia.
// Jedina stopa: ohniska v osade sa zalozia tak, ako keby tadial hrac presiel.
import * as THREE from 'three';
import { SADY } from './obsah/foto_miesta.js';
import { MENOVANE_OSTROVY, vyskaTerenu, aktualizujSvet } from './svet.js';
import { vyskaVody } from './ocean.js';
import { FARBA_HMLY } from './grafika.js';
import { aktualizujPocasie, ulozPocasie, nacitajPocasie, nastavPocasie, spustiFront, zrusFront, stavBurky, sekundDoHodiny, snapExpozicia, MLHA, POD_VODOU } from './pocasie.js';
import { aktualizujPevnost, atmosferaPevnosti, PEVNOST } from './pevnost.js';
import { aktualizujOsadaVeci } from './osada_veci.js';
import { aktualizujUtesy } from './utesy.js';
import { aktualizujMore } from './more.js';
import { aktualizujPrudy, zoznamPrudov } from './prudy.js';
import { orezVegetaciu } from './vegetacia.js';

const SIRKA = 960, VYSKA = 540;
const POCASIE = { jasno: 0, oblacno: 1, dazd: 2, burka: 3 };

export const foto = { bezi: false };     // main.js: kym true, hlavna slucka a ukladanie stoja

// kolko modelov a textur sa este nacitava (GLTFLoader pouziva DefaultLoadingManager)
let nacitava = 0;
for (const [meno, k] of [['itemStart', 1], ['itemEnd', -1]]) {
  const povodne = THREE.DefaultLoadingManager[meno];
  THREE.DefaultLoadingManager[meno] = url => { nacitava += k; povodne(url); };
}
// pustit prehliadac k praci (MessageChannel: na rozdiel od setTimeout ho skryty panel nespomaluje)
const dych = () => new Promise(r => { const k = new MessageChannel(); k.port1.onmessage = () => { k.port1.close(); r(); }; k.port2.postMessage(0); });

async function posli(meno, dataUrl) {
  const data = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), c => c.charCodeAt(0));
  const r = await fetch('foto?p=' + meno, { method: 'POST', headers: { 'X-Foto': '1' }, body: data });
  if (!r.ok) throw new Error(`server.py zaber neprijal (${r.status}) - bezi aktualny server.py?`);
  return r.text();
}

// kanoe na prude: bod v casti t dlzky polyline a smer prudu v nom
function naPrude(id, t) {
  const p = zoznamPrudov().find(p => p.id === id);
  if (!p) throw new Error('neznamy prud ' + id);
  const d = p.body.slice(1).map((b, i) => Math.hypot(b[0] - p.body[i][0], b[1] - p.body[i][1]));
  let s = d.reduce((a, b) => a + b, 0) * t, i = 0;
  while (i < d.length - 1 && s > d[i]) s -= d[i++];
  const [a, b] = [p.body[i], p.body[i + 1]], fx = (b[0] - a[0]) / d[i], fz = (b[1] - a[1]) / d[i];
  return { x: a[0] + fx * s, z: a[1] + fz * s, fx, fz };
}

// zaber -> poloha kamery, ciel a lod vo svete
function rozloz(z) {
  if (z.prud) {
    const p = naPrude(z.prud, z.t ?? 0.5);
    const bod = ([bok, y, dopredu]) => new THREE.Vector3(p.x + p.fx * dopredu - p.fz * bok, y, p.z + p.fz * dopredu + p.fx * bok);
    return { kam: bod(z.kam), na: bod(z.na), lod: [p.x, p.z, Math.atan2(-p.fx, -p.fz)] };
  }
  let bod = ([x, y, w]) => new THREE.Vector3(x, y, w);
  if (z.budova) {
    const b = PEVNOST.budovy.find(b => b.id === z.budova), dole = PEVNOST.budovy_zona.find(b => b.id === z.budova)?.y;
    if (!b) throw new Error('neznama budova ' + z.budova);
    const c = Math.round(Math.cos(b.rot)), s = Math.round(Math.sin(b.rot));
    bod = ([lx, h, lz]) => new THREE.Vector3(b.x + lx * c + lz * s, dole + h, b.z - lx * s + lz * c);
  } else if (z.ostrov) {
    const o = MENOVANE_OSTROVY.find(o => o.id === z.ostrov);
    if (!o) throw new Error('neznamy ostrov ' + z.ostrov);
    bod = ([u, y, v]) => new THREE.Vector3(o.x + u, z.zem ? Math.max(vyskaTerenu(o.x + u, o.z + v), 0) + y : y, o.z + v);
  }
  return { kam: bod(z.kam), na: bod(z.na), lod: z.lod };
}

// obhliadka vsetkych rucnych ostrovov: <id>_more (z vody) a <id>_plaz (z brehu do vnutrozemia); 'ostrovy' = den, 'ostrovy_zapad', 'ostrovy_noc'
const HODINY = { ostrovy: 10, ostrovy_zapad: 18.2, ostrovy_noc: 23.2 };
function obhliadka(hodina) {
  const von = [];
  for (const o of MENOVANE_OSTROVY) {
    von.push({ meno: o.id + '_more', ostrov: o.id, kam: [o.R * 0.75, 12, o.R * 1.25], na: [0, 8, 0], hodina });
    let naj = null;                                        // plaz: bod tesne nad vodou, co najblizsie k juhu
    for (let i = 0; i < 48; i++) for (let d = o.R * 1.4; d > o.R * 0.3; d -= 3) {
      const a = Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 24, u = Math.cos(a) * d, v = Math.sin(a) * d, h = vyskaTerenu(o.x + u, o.z + v);
      if (h < 0.7) continue;
      if (h < 1.8 && !naj) naj = [u, v];
      break;
    }
    if (naj) von.push({ meno: o.id + '_plaz', ostrov: o.id, zem: true, kam: [naj[0], 2.2, naj[1]], na: [naj[0] * 0.6, 2.5, naj[1] * 0.6], hodina });
  }
  return von;
}

// kridla brany nemaju meno: su to diely osady vo vzdialenosti pol sirky od stredu otvoru. Otocia sa len na obrazku.
function pootvorBranu(scena) {
  const b = PEVNOST.brana, stred = new THREE.Vector3(b.x, b.y, b.z), v = new THREE.Vector3(), t = new THREE.Vector3(), spat = [];
  if (b.stav !== 'zavreta') return () => {};
  scena.updateMatrixWorld(true);
  for (const skupina of scena.children) {
    if (skupina.userData.cast !== 'osada') continue;
    for (const k of skupina.children) {
      k.getWorldPosition(v);
      if (Math.abs(v.y - stred.y) > 0.3 || Math.abs(Math.hypot(v.x - stred.x, v.z - stred.z) - b.sirka / 2) > 0.3) continue;
      const povodne = k.rotation.y;
      // z dvoch smerov otocenia vyber ten, ktory posunie kridlo dovnutra pevnosti (k stredu nadvoria)
      const vzdialenost = uhol => { k.rotation.y = povodne + uhol; k.updateMatrixWorld(true); new THREE.Box3().setFromObject(k).getCenter(t); return Math.hypot(t.x - PEVNOST.stred.x, t.z - PEVNOST.stred.z); };
      k.rotation.y = povodne + (vzdialenost(1.75) < vzdialenost(-1.75) ? 1.75 : -1.75);
      spat.push(() => { k.rotation.y = povodne; });
    }
  }
  return () => spat.forEach(f => f());
}

export function vytvorFoto({ g, ocean, hrac, lod, cas, nastavCas }) {
  const { scena, kamera } = g;

  // jeden krok "dostavby": len veci, ktore su vidiet; ziadna herna logika
  function krok(dt, stred) {
    const poc = aktualizujPocasie(dt, cas(), stred);
    const podVodou = kamera.position.y < vyskaVody(kamera.position.x, kamera.position.z, cas()) - 0.05;
    scena.fog.color.set(podVodou ? POD_VODOU : FARBA_HMLY);
    scena.fog.near = podVodou ? 0.5 : MLHA.near;
    scena.fog.far = podVodou ? 40 : MLHA.far;
    atmosferaPevnosti({ scena, kamera, g, stred, podVodou });
    ocean.aktualizuj(stred.x, stred.z, cas());
    const hotovo = aktualizujSvet(stred.x, stred.z);
    orezVegetaciu(kamera.position.x, kamera.position.z);
    aktualizujPevnost(dt, cas(), { stred, pesi: false });
    aktualizujOsadaVeci(dt, cas(), { hrac: hrac.poz, pesi: false, tma: 1 - Math.min(1, poc.svetlo), hodina: poc.hodina });
    aktualizujUtesy(dt, stred.x, stred.z);
    aktualizujMore(dt, cas(), hrac.poz, podVodou, lod().poz, false);
    // prudy bez lodi a plavca: len textura a pena, nic sa neunasa ani neobjavuje
    aktualizujPrudy(dt, cas(), { lode: [], hrac: { poz: hrac.poz }, poz: stred, naLodi: false, svetlo: poc.svetlo });
    g.sledujSlnkom(stred);
    return hotovo;
  }

  async function odfot(z, meno) {
    zrusFront(); nastavPocasie(POCASIE[z.pocasie] ?? 0);
    nastavCas(sekundDoHodiny(0, z.hodina ?? 10));     // vzdy 1. den: rovnaky priliv a vlny pri 'pred' aj 'po'
    snapExpozicia();
    let { kam, na, lod: kdeLod } = rozloz(z);
    kamera.position.copy(kam); kamera.lookAt(na);
    kamera.fov = z.fov ?? 70; kamera.updateProjectionMatrix();
    const stred = kam.clone();
    hrac.poz.set(kam.x, Math.max(kam.y, 1), kam.z);        // podla hraca sa prepina detail budov; nikdy nie pod vodou
    if (z.front) spustiFront({ x: kam.x, z: kam.z, ...z.front });
    const model = lod().model;
    const uroven = lod().uroven;
    if (z.uroven) lod().nastavUroven(z.uroven);
    if (kdeLod) {
      const [x, zz, smer] = kdeLod;
      model.visible = true;
      model.position.set(x, vyskaVody(x, zz, cas()) + 0.05, zz);
      model.rotation.set(0, smer, 0, 'YXZ');
      model.add(hrac.model);
      hrac.model.position.copy(lod().SEDADLO); hrac.model.rotation.set(0, 0, 0);
      hrac.model.visible = true;
      hrac.animuj(0.5, 'sedi', 0, 0);
    } else {
      scena.add(hrac.model); hrac.model.visible = false;
    }
    // dostavba: kym nie je nahraty teren aj modely (min. 80 krokov = 20 s pocasia, prudy a dno po castiach)
    const limit = performance.now() + 25000;
    let neuplne = true;
    for (let i = 0; performance.now() < limit; i++) {
      const hotovo = krok(0.25, stred);
      await dych();
      if (i >= 80 && hotovo && !nacitava) { neuplne = false; break; }
    }
    krok(0, stred);
    const zavriBranu = z.brana === 'otvorena' ? pootvorBranu(scena) : null;
    const obraz = g.zaber(SIRKA, VYSKA);
    zavriBranu?.();
    if (z.uroven) lod().nastavUroven(uroven);
    return { cesta: await posli(meno, obraz), neuplne };
  }

  async function seria(zabery, priecinok) {
    const lodModel = lod().model, rodic = hrac.model.parent;
    const uloz = o => ({ o, p: o.position.clone(), q: o.quaternion.clone(), v: o.visible });
    const stav = {
      cas: cas(), pocasie: ulozPocasie(), vynutena: stavBurky().vynutena,
      hrac: hrac.poz.clone(), objekty: [uloz(lodModel), uloz(hrac.model), uloz(kamera)], fov: kamera.fov,
    };
    const strach = g.strachPass.enabled;
    const vysledok = { ulozene: [], chyby: [] };
    foto.bezi = true;
    g.strachPass.enabled = false;
    try {
      for (const z of zabery) {
        try {
          const r = await odfot(z, `${priecinok}/${z.meno}`);
          vysledok.ulozene.push(r.cesta);
          if (r.neuplne) vysledok.chyby.push(`${z.meno}: svet sa nestihol nacitat cely`);
        } catch (e) { vysledok.chyby.push(`${z.meno}: ${e.message}`); }
      }
    } finally {
      zrusFront(); nacitajPocasie(stav.pocasie);
      if (stav.vynutena) nastavPocasie(3);
      nastavCas(stav.cas); snapExpozicia();
      hrac.poz.copy(stav.hrac);
      rodic?.add(hrac.model);
      for (const s of stav.objekty) { s.o.position.copy(s.p); s.o.quaternion.copy(s.q); s.o.visible = s.v; }
      kamera.fov = stav.fov; kamera.updateProjectionMatrix();
      g.strachPass.enabled = strach;
      krok(0, hrac.poz.clone());        // aj v pauze nech je svetlo a hmla spat
      g.vykresli();
      foto.bezi = false;
    }
    return vysledok;
  }

  return async function (co, a, b, c) {
    if (!co) return Object.fromEntries(Object.entries(SADY).map(([s, l]) => [s, l.map(z => z.meno)]));
    if (foto.bezi) return 'uz fotim, pockaj na predchadzajuci vysledok';
    if (co === 'tu') return { ulozene: [await posli('tu/' + (a || 'pohlad'), g.zaber(SIRKA, VYSKA))], chyby: [] };
    const porovnaj = co === 'porovnaj';
    const [sada, faza, len] = porovnaj ? [a, b, c] : [co, null, a];
    if (porovnaj && faza !== 'pred' && faza !== 'po') return "hra.foto('porovnaj', sada, 'pred' alebo 'po')";
    const zabery = (HODINY[sada] ? obhliadka(HODINY[sada]) : SADY[sada])?.filter(z => !len || z.meno === len || z.meno.startsWith(len + '_'));
    if (!zabery?.length) return 'neznama sada alebo zaber; sady: ' + [...Object.keys(SADY), ...Object.keys(HODINY)].join(', ');
    return seria(zabery, porovnaj ? `${sada}/${faza}` : sada);
  };
}
