// Rucne kovanie na kovadline v Dielni predkov. Kamera sa priblizi, mysou mieris kladivom a klikom udieras.
// 1) tvarovanie: trafaj svietiace hrbolceky, hruby odliatok sa stencuje do tvaru
// 2) ostrie (len nastroje): vyklepes hranu od jedneho konca po druhy
// Kov chladne - studeny sa netvaruje, treba ho nahriat v uhli (pravy klik / R). E = odist, postup ostava.
// Stav (ulozeny v dielne): kov = { f: id formy, faza: 'tvar' | 'ostrie' | 'hotovo', b: body v aktualnej faze }
import * as THREE from 'three';
import { mys, stlacene, spotrebuj } from './vstup.js';
import { KOVANIE } from './obsah/dielna.js';
import { zvuky } from './zvuk.js';

const KY = 17.56, KS = 134.5;                      // vrch kovadliny (lokalne suradnice dielne)
const UHLIE_T = 1.75;                              // panvica so zeravym uhlim vedla kovadliny
const MIERKA = 0.85;                               // mierka obrobku na kovadline (ako v dielna.js)
const KLUD = 0.34, SIKMO = 0.85;                   // zdvih kladiva v pokoji; rukovat ide sprava (pravak)
const SMOOTH = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;

export const potrebaBodov = kov => KOVANIE.udery[kov.f][kov.faza === 'ostrie' ? 1 : 0];
// celkovy postup tvaru 0..1 (na vzhlad obrobku)
export function postupKovania(kov) {
  const [a, b] = KOVANIE.udery[kov.f];
  if (kov.faza === 'hotovo') return 1;
  return (kov.faza === 'ostrie' ? a + kov.b : kov.b) / (a + b);
}

// body na vrchnej strane obrobku (x, z v suradniciach dielne) - z geometrie, aby ciel bol vzdy na kove
function vzorkyZhora(obrobok) {
  const stare = obrobok.scale.clone();
  obrobok.scale.setScalar(MIERKA); obrobok.updateMatrixWorld(true);
  const doDielne = obrobok.parent.matrixWorld.clone().invert(), troj = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Triangle();
  let spolu = 0;
  obrobok.traverse(m => {
    if (!m.isMesh) return;
    const M = doDielne.clone().multiply(m.matrixWorld), p = m.geometry.attributes.position, ix = m.geometry.index;
    const n3 = ix ? ix.count : p.count;
    for (let i = 0; i < n3; i += 3) {
      const [i0, i1, i2] = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k);
      a.fromBufferAttribute(p, i0).applyMatrix4(M); b.fromBufferAttribute(p, i1).applyMatrix4(M); c.fromBufferAttribute(p, i2).applyMatrix4(M);
      t.set(a, b, c); t.getNormal(n);
      if (n.y < 0.5) continue;
      spolu += t.getArea();
      troj.push([a.clone(), b.clone(), c.clone(), spolu]);
    }
  });
  obrobok.scale.copy(stare);
  if (!troj.length) return [[0.05, KS]];
  return Array.from({ length: 400 }, () => {
    const r = Math.random() * spolu, [p, q, s] = troj.find(x => x[3] >= r) || troj[troj.length - 1];
    let u = Math.random(), v = Math.random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    return [p.x + (q.x - p.x) * u + (s.x - p.x) * v, p.z + (q.z - p.z) * u + (s.z - p.z) * v];
  });
}

export function vytvorKovanie(g, { obrobky, iskry, ctx, teploMat }) {
  const drevo = new THREE.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.85 });
  const ocel = new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.4, metalness: 0.75 });
  const kamen = new THREE.MeshStandardMaterial({ color: 0x3a302a, roughness: 1, flatShading: true });
  const zerave = new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: 0xff5a12, emissiveIntensity: 1.2, flatShading: true });

  // kladivo v ruke: os otacania je v ruke (koniec rukovate), hlava smeruje od hraca
  const kladivo = new THREE.Group();
  const rukovat = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.62, 8).rotateX(Math.PI / 2), drevo);
  rukovat.position.z = -0.29;
  const hlava = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.13), ocel);
  hlava.position.z = -0.6;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.04, 0.145), ocel);
  cap.position.set(0, -0.11, -0.6);
  kladivo.add(rukovat, hlava, cap);
  kladivo.traverse(m => { if (m.isMesh) m.castShadow = true; });
  kladivo.visible = false; g.add(kladivo);

  // panvica so zeravym uhlim (vidno ju len pri kovani)
  const panvica = new THREE.Group();
  const misa = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.4, 0.3, 10, 1), kamen);
  misa.position.y = -0.2; panvica.add(misa);
  for (let i = 0; i < 16; i++) {
    const u = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09 + (i % 3) * 0.025, 0), zerave);
    const r = 0.09 + (i % 4) * 0.095;
    u.position.set(Math.sin(i * 2.4) * r, -0.04, Math.cos(i * 2.4) * r); u.rotation.set(i, i * 2, i);
    panvica.add(u);
  }
  panvica.position.set(UHLIE_T, KY - 0.02, KS + 0.1); panvica.visible = false; g.add(panvica);
  const podstavec = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.7), kamen);
  podstavec.position.y = -0.95; panvica.add(podstavec);

  // kruhy: ciel (svietiaci hrbolcek) a miesto, kam dopadne kladivo - kreslia sa navrchu
  const kruh = (r1, r2, farba, op) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: farba, transparent: true, opacity: op, depthTest: false, depthWrite: false, fog: false }));
    m.renderOrder = 20; m.visible = false; g.add(m); return m;
  };
  const cielK = kruh(KOVANIE.presne, KOVANIE.presne + 0.022, 0x40f0ff, 0.95), cielV = kruh(KOVANIE.zasah - 0.012, KOVANIE.zasah, 0x40f0ff, 0.5);
  const mierka = kruh(0.014, 0.034, 0xffffff, 0.95);

  const ui = document.createElement('div');
  ui.id = 'kovanie-ui';
  document.body.appendChild(ui);

  let akt = null;     // { kov, vzorky, stred, ciel: [x,z], kx, kz, uder, nahrev, hotovoCas, hlaska, hlaskaT, vstup }
  const info = (text, trieda = '') => { akt.hlaska = `<b class="${trieda}">${text}</b>`; akt.hlaskaT = 1.6; };
  const naKov = ([x, z]) => { const s = 0.82 + 0.18 * postupKovania(akt.kov); return [akt.stred[0] + (x - akt.stred[0]) * s, akt.stred[1] + (z - akt.stred[1]) * s]; };

  // dalsi ciel: pri tvarovani nahodne miesto dalej od posledneho, pri ostri postupne po hrane
  function novyCiel() {
    const { kov, vzorky } = akt;
    if (kov.faza === 'ostrie') {
      const rozsah = k => { const h = vzorky.map(v => v[k]); return [Math.min(...h), Math.max(...h)]; };
      const rx = rozsah(0), rz = rozsah(1), os = rx[1] - rx[0] >= rz[1] - rz[0] ? 0 : 1, [od, po] = os ? rz : rx;
      const n = potrebaBodov(kov), i = Math.min(n - 1, Math.floor(kov.b)), sirka = (po - od) / n;
      const pas = vzorky.filter(v => v[os] >= od + i * sirka && v[os] <= od + (i + 1) * sirka);
      const hrana = (pas.length ? pas : vzorky).reduce((a, b) => (b[1 - os] > a[1 - os] ? b : a));
      akt.ciel = [...hrana];
      return;
    }
    const posl = akt.ciel;
    let c = vzorky[0];
    for (let k = 0; k < 12; k++) {
      c = vzorky[Math.floor(Math.random() * vzorky.length)];
      if (!posl || Math.hypot(c[0] - posl[0], c[1] - posl[1]) > 0.22) break;
    }
    akt.ciel = c;
  }

  function zacni(kov) {
    const obrobok = obrobky[kov.f]?.k;
    g.updateMatrixWorld(true);
    const vzorky = obrobok ? vzorkyZhora(obrobok) : [[0.05, KS]];
    const stred = vzorky.reduce((s, v) => [s[0] + v[0] / vzorky.length, s[1] + v[1] / vzorky.length], [0, 0]);
    akt = { kov, vzorky, stred, ciel: null, kx: 0.05, kz: KS + 0.25, uder: -1, nahrev: 0, teplo: 0, hotovoCas: -1, hlaska: '', hlaskaT: 0, vstup: 0 };
    novyCiel();
    nahrej();
  }
  function koniec() {
    if (!akt) return;
    akt = null;
    kladivo.visible = panvica.visible = cielK.visible = cielV.visible = mierka.visible = false;
    ui.style.display = 'none';
    ctx.hrac && (ctx.hrac.model.visible = true);
  }
  function nahrej() {
    if (akt.nahrev > 0 || akt.hotovoCas >= 0) return;
    akt.nahrev = KOVANIE.nahrev; akt.uder = -1;
    zvuky.nahrev();
  }

  // dopad kladiva: vyhodnot, ako blizko ciela
  function dopad() {
    const { kov } = akt, [cx, cz] = naKov(akt.ciel), vzd = Math.hypot(akt.kx - cx, akt.kz - cz);
    const naKove = akt.vzorky.some(v => { const [x, z] = naKov(v); return Math.hypot(akt.kx - x, akt.kz - z) < 0.07; });
    const studene = akt.teplo < KOVANIE.studene;
    if (!naKove) { zvuky.kladivom(0); iskry(akt.kx, KY + 0.05, akt.kz, 4, 1.4); ctx.kam?.zatras(0.008); info('Vedľa – udrel si do kovadliny', 'zle'); return; }
    if (studene) { zvuky.kladivom(0); ctx.kam?.zatras(0.012); info('Kov je studený – nahrej ho (pravý klik)', 'zle'); return; }
    akt.teplo = Math.max(0, akt.teplo - KOVANIE.chladUderom);
    const presny = vzd < KOVANIE.presne, trafil = vzd < KOVANIE.zasah;
    iskry(akt.kx, KY + 0.12, akt.kz, presny ? 55 : trafil ? 30 : 10, presny ? 5 : trafil ? 3.8 : 2.2);
    ctx.kam?.zatras(presny ? 0.026 : trafil ? 0.018 : 0.01);
    zvuky.kladivom(presny ? 3 : trafil ? 2 : 1);
    if (!trafil) { info('Mimo hrbolčeka – miera na kruh', 'zle'); return; }
    kov.b += presny ? 1.5 : 1;
    info(presny ? 'Presný úder!' : 'Dobrý úder', presny ? 'super' : 'ok');
    if (kov.b >= potrebaBodov(kov)) {
      if (kov.faza === 'tvar' && KOVANIE.udery[kov.f][1]) {
        kov.faza = 'ostrie'; kov.b = 0; akt.ciel = null; zvuky.cink(); info('Tvar sedí! Teraz vyklep ostrie po hrane', 'super');
      } else {
        kov.faza = 'hotovo'; kov.b = 0; akt.hotovoCas = 0; zvuky.cink(); zvuky.syc(); info('Hotovo!', 'super');
        return;
      }
    }
    novyCiel();
  }

  function vykresliUi() {
    const { kov } = akt, n = kov.faza === 'hotovo' ? 1 : potrebaBodov(kov), b = kov.faza === 'hotovo' ? 1 : kov.b;
    const studene = akt.teplo < KOVANIE.studene && akt.nahrev <= 0;
    const html = `<h4>${kov.faza === 'ostrie' ? '🔪 Ostrie' : kov.faza === 'hotovo' ? '✨ Hotovo' : '⚒ Tvarovanie'}</h4>
      <div class="riadok"><span>Postup</span><i><u style="width:${Math.min(100, b / n * 100).toFixed(0)}%"></u></i></div>
      <div class="riadok teplo${studene ? ' studene' : ''}"><span>Teplo</span><i><u style="width:${(akt.teplo * 100).toFixed(0)}%"></u><s style="left:${KOVANIE.studene * 100}%"></s></i></div>
      <p>${akt.nahrev > 0 ? '<b>Nahrieva sa v uhlí…</b>' : akt.hlaskaT > 0 ? akt.hlaska : studene ? '<b class="zle">Kov vychladol – nahrej ho</b>' : 'Namier kladivo na svietiaci kruh a klikni'}</p>
      <small><kbd>klik</kbd> úder · <kbd>pravý klik</kbd> / <kbd>R</kbd> nahriať · <kbd>E</kbd> odísť (postup ostane)</small>`;
    ui.style.display = 'block';
    if (ui._h !== html) ui.innerHTML = ui._h = html;
  }

  // vola sa kazdy snimok, kym sa kuje; vrati false, ked rezim skoncil
  function aktualizuj(dt, t) {
    if (!akt) return false;
    if (stlacene('KeyE')) { spotrebuj('KeyE'); koniec(); return false; }
    akt.vstup += dt;
    akt.hlaskaT -= dt;
    // mys hybe kladivom, nie kamerou
    akt.kx = clamp(akt.kx + mys.dx * KOVANIE.citlivost, -0.85, 0.95);
    akt.kz = clamp(akt.kz + mys.dy * KOVANIE.citlivost, KS - 0.5, KS + 0.55);
    mys.dx = mys.dy = mys.koliesko = 0;
    if (ctx.hrac) ctx.hrac.model.visible = false;           // pohlad vlastnymi ocami

    const obrobok = obrobky[akt.kov.f];
    if (akt.hotovoCas >= 0) {
      akt.hotovoCas += dt;
      if (akt.hotovoCas > 1.6) { koniec(); ctx.oznam('⚒ Dokované! Zober si výrobok z kovadliny (E).'); return false; }
    } else if (akt.nahrev > 0) {
      akt.nahrev -= dt;
      akt.teplo = Math.min(1, akt.teplo + dt / KOVANIE.nahrev * 1.3);
      if (Math.random() < dt * 22) iskry(UHLIE_T, KY + 0.05, KS + 0.1, 2, 1.8);
      if (akt.nahrev <= 0) akt.teplo = 1;
    } else {
      akt.teplo = Math.max(0, akt.teplo - dt / KOVANIE.chladnutie);
      if (stlacene('Mys2') || stlacene('KeyR')) nahrej();
      else if (stlacene('Mys0') && akt.uder < 0 && akt.vstup > 0.2) akt.uder = 0;
    }
    if (!akt) return false;

    // pohyb kladiva: kratky napriah, rychly dopad, odraz spat
    let uhol = KLUD;
    if (akt.uder >= 0) {
      const pred = akt.uder;
      akt.uder += dt;
      const u = akt.uder;
      uhol = u < 0.09 ? KLUD + 0.55 * SMOOTH(u, 0, 0.09) : u < 0.16 ? (KLUD + 0.55) * (1 - SMOOTH(u, 0.09, 0.16)) : KLUD * SMOOTH(u, 0.18, 0.38);
      if (pred < 0.16 && u >= 0.16) dopad();
      if (u >= 0.4) akt.uder = -1;
    }
    const hotove = akt.hotovoCas >= 0, vOhni = akt.nahrev > 0;
    kladivo.visible = !hotove;
    kladivo.rotation.set(uhol, SIKMO, 0, 'YXZ');
    // os v ruke posunuta tak, aby hlava pri dopade (uhol 0) sadla presne na mierene miesto
    kladivo.position.set(akt.kx + Math.sin(SIKMO) * 0.6, KY + 0.25, akt.kz + Math.cos(SIKMO) * 0.6);
    panvica.visible = true;
    zerave.emissiveIntensity = (vOhni ? 2.8 : 1.1) + Math.sin(t * 9) * 0.2;

    cielK.visible = cielV.visible = mierka.visible = !hotove && !vOhni;
    const [cx, cz] = naKov(akt.ciel || akt.stred);
    cielK.position.set(cx, KY + 0.16, cz); cielV.position.copy(cielK.position);
    cielK.scale.setScalar(1 + 0.18 * Math.sin(t * 7));
    mierka.position.set(akt.kx, KY + 0.16, akt.kz);

    // obrobok: pri nahrievani sa presunie do uhlia a spat
    if (obrobok) {
      const celk = KOVANIE.nahrev, presun = vOhni ? SMOOTH(celk - akt.nahrev, 0, 0.35) * SMOOTH(akt.nahrev, 0, 0.35) : 0;
      obrobok.k.position.set(0.05 + (UHLIE_T - 0.05) * presun, KY + Math.sin(presun * Math.PI) * 0.35, KS + 0.1 * presun);
      teploMat(obrobok.m, hotove ? Math.max(0.05, 0.5 - akt.hotovoCas * 0.35) : 0.12 + 0.78 * akt.teplo);
    }
    vykresliUi();
    return true;
  }

  // pohlad na kovadlinu zo strany, kde stoji kovac; volat az po kamere tretej osoby
  const cielPoz = new THREE.Vector3(), cielNa = new THREE.Vector3();
  function kamera(kam) {
    if (!akt) return;
    const k = SMOOTH(akt.vstup, 0, 0.45);
    g.localToWorld(cielPoz.set(0.2, KY + 2.15, KS + 1.85));
    g.localToWorld(cielNa.set(0.2, KY, KS + 0.42));
    kam.position.lerp(cielPoz, k);
    kam.lookAt(cielNa);
    if (Math.abs(kam.fov - 55) > 0.05) { kam.fov = 55; kam.updateProjectionMatrix(); }
  }

  return {
    zacni, koniec, aktualizuj, kamera,
    aktivne: () => !!akt,
    // na testy: stav a nastavenie kladiva na ciel
    stav: () => akt && { teplo: akt.teplo, nahrev: akt.nahrev, ciel: akt.ciel && naKov(akt.ciel), kladivo: [akt.kx, akt.kz] },
    namier: (dx = 0, dz = 0) => { if (akt?.ciel) { const [x, z] = naKov(akt.ciel); akt.kx = x + dx; akt.kz = z + dz; } },
  };
}
