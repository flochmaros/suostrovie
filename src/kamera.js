// Kamera tretej osoby: mys otaca okamzite (bez oneskorenia), ciel sleduje rychlo,
// nevojde do terenu, v kanoe sa sama otoci za lodou, pri rychlosti sa rozsiri zorny uhol.
import * as THREE from 'three';
import { mys } from './vstup.js';
import { vyskaTerenu } from './svet.js';
import { vzdialenostKStavbe, spriehladniStrechy } from './stavba.js';
import { vzdialenostKZbrojnici } from './dielna_zbrojnica.js';
import { vyskaVody } from './ocean.js';
import { vzdialenostKJaskyni } from './horor_zona.js';
import { tlmUhol } from './hrac.js';
import { vzdialenostKPevnosti } from './pevnost.js';
import { nastavenia } from './nastavenia.js';
import { cit as prudCit } from './prudy.js';
import { uClona, uClonaHrac } from './svet/modely.js';

const tlm = THREE.MathUtils.damp;
const SMER = new THREE.Vector3(), CIEL = new THREE.Vector3(), POHLAD = new THREE.Vector3();
export const CITLIVOST = 0.0032;

export function vytvorKameru(kamera) {
  const k = { yaw: -Math.PI / 2, pitch: 0.28, vzdialenost: 6, akt: 6, ciel: new THREE.Vector3(), prvy: true, otras: 0, mier: 0, zoom: 0, boj: 0, nadBoss: 0 };
  k.zatras = sila => { k.otras = Math.max(k.otras, sila); };
  const p = new THREE.Vector3();

  k.aktualizuj = (dt, t, cielPoz, { vKanoe = false, smerKanoe = 0, rychlost = 0, podVodu = false, bossBlizko = false, extra = 0, mierenie = false, volna = false, priblizenie = 0, zoom = 0 } = {}) => {
    k.yaw -= mys.dx * CITLIVOST * nastavenia.citlivost;
    k.mier = tlm(k.mier, mierenie ? 1 : 0, 11, dt);                    // 0 = bezna kamera, 1 = cez prave rameno
    k.pitch = THREE.MathUtils.clamp(k.pitch + mys.dy * CITLIVOST * nastavenia.citlivost * (1 - 0.3 * k.mier), mierenie ? -1.05 : -0.6, 1.35);
    k.vzdialenost = THREE.MathUtils.clamp(k.vzdialenost + mys.koliesko * 1.0, 2.5, 25);
    if (vKanoe && !volna && performance.now() - mys.posledny > 1200) k.yaw = tlmUhol(k.yaw, smerKanoe, 2.2, dt);

    if (k.prvy) { k.ciel.copy(cielPoz); k.prvy = false; }
    k.ciel.x = tlm(k.ciel.x, cielPoz.x, 25, dt);
    k.ciel.z = tlm(k.ciel.z, cielPoz.z, 25, dt);
    k.ciel.y = tlm(k.ciel.y, cielPoz.y, 14, dt);

    k.zoom = tlm(k.zoom, zoom, 6, dt);                                   // prachove zbrane: jemne priblizenie pri miereni (strely.js)
    const m = k.mier;
    k.boj += ((bossBlizko ? 3.5 : 0) - k.boj) * (1 - Math.exp(-1.5 * dt));                // pri strazcovi kamera poodstupi, aby bolo vidno cele telo
    const ciel = THREE.MathUtils.lerp(vKanoe ? k.vzdialenost + 3.5 + extra : k.vzdialenost + k.boj, 2.9, m);
    // pri miereni sa stred obeznej drahy posunie nad prave rameno; pri pohlade hore kamera neklesa pod zem, len sa sklopi
    CIEL.set(k.ciel.x + Math.cos(k.yaw) * 1.05 * m, k.ciel.y + 0.5 * m, k.ciel.z - Math.sin(k.yaw) * 1.05 * m);
    const pp = THREE.MathUtils.lerp(k.pitch, Math.max(k.pitch, -0.12), m);
    // kolizia s terenom: skrat vzdialenost, ak by medzi hracom a kamerou bol kopec
    let d = ciel;
    for (let i = 1; i <= 10; i++) {
      const s = ciel * i / 10;
      p.set(CIEL.x + Math.sin(k.yaw) * Math.cos(pp) * s, CIEL.y + Math.sin(pp) * s, CIEL.z + Math.cos(k.yaw) * Math.cos(pp) * s);
      if (vyskaTerenu(p.x, p.z) + 0.35 > p.y) { d = Math.max(ciel * (i - 1) / 10, 1.2); break; }
    }
    // kolizia so stavbami: kamera nesmie byt za stenou -> priblizi sa pred nu
    SMER.set(Math.sin(k.yaw) * Math.cos(pp), Math.sin(pp), Math.cos(k.yaw) * Math.cos(pp));
    d = Math.min(d, Math.max(vzdialenostKStavbe(CIEL, SMER, d + 0.3) - 0.3, 0.6));
    d = Math.min(d, Math.max(vzdialenostKZbrojnici(CIEL, SMER, d + 0.3) - 0.3, 0.6));   // mury a strecha zbrojnice predkov
    d = Math.min(d, Math.max(vzdialenostKJaskyni(CIEL, SMER, d), 0.6));
    d = Math.min(d, Math.max(vzdialenostKPevnosti(CIEL, SMER, d + 0.3) - 0.3, 0.6));     // piratska pevnost, veza, paseracka jaskyna
    uClonaHrac.value.set(CIEL.x, CIEL.z);
    uClona.value = volna || vKanoe ? 0 : Math.min(k.akt, 13);
    k.akt = d < k.akt ? d : tlm(k.akt, d, 5, dt);           // priblizenie hned, oddialenie plynule
    kamera.position.set(
      CIEL.x + Math.sin(k.yaw) * Math.cos(pp) * k.akt,
      CIEL.y + Math.sin(pp) * k.akt,
      CIEL.z + Math.cos(k.yaw) * Math.cos(pp) * k.akt);
    if (bossBlizko) {                                       // strazca vbehol do zaberu: kamera sa zdvihne ponad jeho chrbat
      const db = Math.hypot(kamera.position.x - bossBlizko.x, kamera.position.z - bossBlizko.z);
      k.nadBoss = tlm(k.nadBoss, db < 7 ? 4.5 * (1 - db / 7) + 1.5 : 0, 6, dt); 
    } else k.nadBoss = tlm(k.nadBoss, 0, 3, dt);
    kamera.position.y += k.nadBoss;
    // na strmom svahu / schodisku nesmie kamera ostat pod zemou (vysoke steny rieši skratenie vyssie, tie nedvihame)
    const podZemou = vyskaTerenu(kamera.position.x, kamera.position.z) + 0.45 - kamera.position.y;
    if (podZemou > 0 && podZemou < 2.5) kamera.position.y += podZemou;
    if (!podVodu) {                                         // kamera nad hladinou (okrem potapania)
      const min = vyskaVody(kamera.position.x, kamera.position.z, t) + 0.35;
      if (kamera.position.y < min) kamera.position.y = min;
    }
    spriehladniStrechy(CIEL, kamera);
    // pohlad: bezne na hraca; pri miereni v smere yaw/pitch (zameriavac v strede obrazovky)
    POHLAD.set(Math.sin(k.yaw) * Math.cos(k.pitch), Math.sin(k.pitch), Math.cos(k.yaw) * Math.cos(k.pitch)).multiplyScalar(-10).add(kamera.position);
    kamera.lookAt(CIEL.lerp(POHLAD, m));
    if (k.otras > 0.001) {                                  // zatrasenie pri udere / pade stromu, rychlo dozneje
      kamera.rotation.x += (Math.random() - 0.5) * k.otras;
      kamera.rotation.y += (Math.random() - 0.5) * k.otras;
      k.otras *= Math.exp(-dt * 14);
    }
    const fov = (70 + Math.min(rychlost, 16) * 0.9 + prudCit.fov - 14 * m - k.zoom) * (1 - 0.2 * priblizenie);   // mierenie hodu (m) aj z diel (priblizenie)
    if (Math.abs(kamera.fov - fov) > 0.05) { kamera.fov = tlm(kamera.fov, fov, 3, dt); kamera.updateProjectionMatrix(); }
  };
  return k;
}
