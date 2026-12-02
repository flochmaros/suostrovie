// Zapichnute projektily v zivych cieloch (zvierata, nepriatelia, bossovia).
// Sip / ostep / sipka (STRELNE[typ].doTela) sa po zasahu zapichne presne tam, kde trafil: najdeme kus modelu cieela
// (luc po smere letu na meshe v `ciel.g`), kopiu projektilu pripneme (`attach`) k tomu kusu - hybe sa s nim (hlava, noha...).
// Hrot je dnu (~1/3 dlzky), jemne nahodny uhol. Limit POCET na ciel (najstarsi spadne na zem).
// Ked ciel zomrie (po chvili) alebo zmizne, projektily sa odpoja a padnu na zem vedla -> daju sa zobrat (E) ako obycajne.
// strely.js vola: initZapichnute(scena, pusti), zapichniDoCiela(v, kandidati), aktualizujZapichnute(dt).
//  pusti(v) = strely.js vrati projektil do letu (spadne, skusi sa zlomit)
import * as THREE from 'three';

const V3 = THREE.Vector3, HROT = new V3(-1, 0, 0);
const POCET = 8, CHVILA = 0.6, CHVILA_BOSS = 3, HROT_POSUN = 0.16;     // HROT_POSUN = hrot je tolko pred pociatkom modelu (vytvorModel v strely.js)
const luc = new THREE.Raycaster(), zoznam = new Map();                  // ciel -> [projektily]
const R = (a = 1) => (Math.random() - 0.5) * 2 * a;
let scena = null, pustiFn = null;
const q1 = new THREE.Quaternion(), s1 = new V3();

export function initZapichnute(s, pusti) { scena = s; pustiFn = pusti; }

const jeMrtvy = c => !!(c.mrtve || c.mrtvy || c.stav === 'mrtvy');
function pevnyMesh(o) {                                                  // ziadne ciary, ziare, pruhy zivota
  const m = o.material;
  return o.isMesh && o.visible && !(Array.isArray(m) ? m[0] : m)?.transparent && (Array.isArray(m) ? m[0] : m)?.depthWrite !== false;
}
function mesheCiela(g) { const a = []; g.traverse(o => { if (pevnyMesh(o)) a.push(o); }); return a; }

// najblizsi zasah luca po smere letu cez vsetkych kandidatov: { ciel, hity[] }
function najdiZasah(od, smer, kandidati) {
  let naj = null;
  for (const c of kandidati) {
    if (!c?.g) continue;
    const boss = !!c.def?.boss, dozadu = boss ? 5 : 1.8;
    luc.set(t.copy(od).addScaledVector(smer, -dozadu), smer);
    luc.far = dozadu + (boss ? 6 : 2.5);
    c.g.updateWorldMatrix(true, true);                                  // matice podla aktualnej polohy (aj ked sa este nevykreslilo)
    const h = luc.intersectObjects(mesheCiela(c.g), false);
    if (h.length && (!naj || h[0].distance < naj.hity[0].distance)) naj = { ciel: c, hity: h };
  }
  return naj;
}
const t = new V3();

// vrati true, ked sa projektil zapichol (stav 'telo'); inak false -> strely.js ho odrazi
export function zapichniDoCiela(v, kandidati) {
  if (!scena || !v.def.doTela) return false;
  if (v.rych.lengthSq() < 1) return false;
  const smer = v.rych.clone().normalize();
  const k = kandidati.filter(c => c?.g && Math.hypot(c.g.position.x - v.poz.x, c.g.position.z - v.poz.z) < 14);
  const z = najdiZasah(v.poz, smer.clone(), k);
  let ciel, kam, bod, hrubka = 0.5;
  if (z) {
    ciel = z.ciel; kam = z.hity[0].object; bod = z.hity[0].point.clone();
    hrubka = z.hity.length > 1 ? z.hity[0].point.distanceTo(z.hity.at(-1).point) : 0.4;
  } else {                                                               // luc nic netrafil: pripni k najblizsiemu kusu modelu
    ciel = k.slice().sort((a, b) => a.g.position.distanceToSquared(v.poz) - b.g.position.distanceToSquared(v.poz))[0];
    if (!ciel) return false;
    let d2 = Infinity; kam = ciel.g; bod = v.poz.clone();
    ciel.g.traverse(o => {
      if (o === ciel.g || o.isSprite || o.isLine || o.isPoints) return;
      const dd = o.getWorldPosition(s1).distanceToSquared(v.poz);
      if (dd < d2) { d2 = dd; kam = o; }
    });
  }
  const dlzka = v.g.userData.dlzka ?? 0.6;
  const hlbka = THREE.MathUtils.clamp(Math.min(dlzka / 3, hrubka * 0.6), 0.05, dlzka / 3);
  const d = smer.clone().add(new V3(R(0.16), R(0.16), R(0.16))).normalize();
  v.g.quaternion.setFromUnitVectors(HROT, d);
  v.g.position.copy(bod).addScaledVector(d, hlbka - HROT_POSUN);        // hrot (HROT_POSUN pred pociatkom) je hlbka v tele
  v.g.scale.set(1, 1, 1);
  v.g.updateMatrixWorld(true);
  kam.updateWorldMatrix(true, false);
  kam.attach(v.g);
  v.g.traverse(o => { o.raycast = () => {}; });                          // dalsi sip sa nezasekne o tento
  v.stav = 'telo'; v.rych.set(0, 0, 0); v.vek = 0; v.ciel = ciel; v.mrtvyT = 0; v.zasiahol = true; v.zlomSkusene = false;
  if (v.hori > 0) v.hori = Math.min(v.hori, 6);                          // ohnivy sip v tele chvilu hori
  const a = zoznam.get(ciel) ?? [];
  zoznam.set(ciel, a);
  a.push(v);
  if (a.length > POCET) pusti(a.shift());
  return true;
}

// odpoji projektil od ciela a necha ho padnut (strely.js ho dalej riesi ako obycajnu vec)
function pusti(v) {
  v.g.updateWorldMatrix(true, false);
  v.g.matrixWorld.decompose(v.poz, q1, s1);
  v.g.removeFromParent();
  v.g.position.copy(v.poz); v.g.quaternion.copy(q1); v.g.scale.set(1, 1, 1);
  v.g.traverse(o => { delete o.raycast; });
  scena.add(v.g);
  v.ciel = null;
  pustiFn?.(v);
}

export function aktualizujZapichnute(dt) {
  for (const [ciel, a] of zoznam) {
    for (let i = a.length - 1; i >= 0; i--) {
      const v = a[i];
      if (v.stav === 'prec') { a.splice(i, 1); continue; }              // zobrany alebo rozbity inde
      v.g.matrixWorld.decompose(v.poz, q1, s1);                        // poloha v svete (pre plamen a ulozenie)
      if (!ciel.g.parent) {                                             // ciel zmizol: pad z poslednej polohy
        v.g.removeFromParent(); v.g.position.copy(v.poz); v.g.quaternion.copy(q1); v.g.scale.set(1, 1, 1);
        v.g.traverse(o => { delete o.raycast; });
        scena.add(v.g); v.ciel = null; a.splice(i, 1); pustiFn?.(v);
      } else if (jeMrtvy(ciel)) {
        v.mrtvyT += dt;
        if (v.mrtvyT > (ciel.def?.boss ? CHVILA_BOSS : CHVILA)) { a.splice(i, 1); pusti(v); }
      }
    }
    if (!a.length) zoznam.delete(ciel);
  }
}

export const stavZapichnutych = () => [...zoznam].map(([c, a]) => ({ ciel: c.druh ?? c.def?.meno ?? c.id ?? '?', pocet: a.length, rodic: a.map(v => v.g.parent?.name || v.g.parent?.type) }));
