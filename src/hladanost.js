// Infiltrácia F – útek a hľadanosť (zmluva v PLAN_INFILTRACIA.md). Čísla: obsah/hladanost.js.
// Hviezdy 0..3 (HUD): rastú pri odhalení / poplachu, oslobodení zajatcov, noci útoku a krádeži lode (rovno 3 – je to
// posledný koráb pirátov). Mimo dohľadu pomaly klesajú. Po porážke krakena / majáku 4 zmiznú navždy.
// Podľa hviezd vyrážajú za tebou hliadkové člny (pirati_more.js). Na ukradnutej lodi sa dá pri hlavnom stožiari vymeniť
// vlajka: člny ťa potom spoznajú až zblízka. Pri súboji s krakenom priplává kapitán v člne a po ňom ujde do Hmly.
// Háčiky: pirati.js volá aktualizujHladanost() pred člnmi, kraken_suboj.js dáva krakenPre().
import * as THREE from 'three';
import { HLADANOST as H, VLAJKA, KAPITAN_CLN as KC } from './obsah/hladanost.js';
import { clny, zrusCln, modelClna, musketyZClna, volnaVoda } from './pirati_more.js';
import { krakenPre } from './kraken_suboj.js';
import { majaky, jeZapaleny } from './majak.js';
import { pasmo } from './svet.js';
import { vyskaVody } from './ocean.js';
import { naLokalne, zLokalnych } from './kanoe.js';
import { vytvorCloveka } from './ludia.js';
import { klavesy, spotrebuj } from './vstup.js';
import { zvuky } from './zvuk.js';
import { INF, SKOKY, konzolaPomoc, nastavRezim, prijmi } from './infiltracia.js';
import { PEVNOST } from './pevnost.js';

// stav, ktorý sa ukladá
export const HL = {
  u: 0,                  // hviezdy 0..3
  vlajka: 'lebka',       // 'lebka' | 'obchodna' (na ukradnutej lodi)
  vlajkaBonus: false,    // −1 hviezda za výmenu vlajky len raz
  oslobodenie: false,    // už sa zarátalo
  koniec: false,         // po krakenovi / majáku 4: hľadanosť je preč navždy
};
const st = {
  nevideny: 0, pokles: 0, spoznany: false, vyslanie: H.prveVyslanie, poplach: false, volni: null,
  drz: 0, stav: '', hudKluc: '', blik: 0,
};
let S = null;            // z pirati.js: { scena, hrac, oznam, namornici, kapitanZije(), kapitanUsiel(), ukradni(), oslobod(), stopOdplavbu(), lode, nastupNaLod(l) }
let kap = null;          // kapitánov čln v Kotle
const vlajkyTex = {};

export const kapitanNaMori = () => !!kap;

function nastav(n, dovod) {
  n = Math.max(0, Math.min(H.max, n));
  if (n === HL.u || (HL.koniec && n > 0)) return;
  const hore = n > HL.u;
  HL.u = n; st.pokles = 0; st.nevideny = 0;
  if (hore) { st.blik = 1.5; S?.oznam(`★ Hľadanosť ${'★'.repeat(n)} – ${dovod}`); }
  else if (S) S.oznam(n ? `☆ Hľadanosť klesla (${dovod})` : '☆ Piráti ťa stratili. Hľadanosť je preč.');
  dispatchEvent(new CustomEvent('hladanost', { detail: { uroven: n } }));
}
const aspon = (n, dovod) => { if (n > HL.u) nastav(n, dovod); };

// krádež lode (volá ukradniLod v pirati.js): posledný koráb, idú po ňom všetkým, čo majú
export function kradezLode() { HL.vlajka = 'lebka'; st.spoznany = false; st.vyslanie = H.prveVyslanie; aspon(H.max, 'ukradol si im posledný koráb!'); }

export function initHladanost(sluzby) {
  S = sluzby;
  addEventListener('infRezim', e => {
    const { rezim, predtym } = e.detail;
    if (rezim === 'odhaleny') nastav(HL.u + 1, 'odhalili ťa');
    else if (rezim === 'nepriatel' && predtym !== 'nepriatel') nastav(Math.max(2, HL.u + 1), 'noc útoku');
  });
}

// ---------- vlajka ----------
function texturaObchodnej() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = '#2f6b4f'; g.fillRect(0, 0, 128, 80);              // zelená kupecká zástava so zlatou kotvou
  g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, 128, 9); g.fillRect(0, 71, 128, 9);
  g.strokeStyle = '#e8b84a'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(64, 22); g.lineTo(64, 62); g.moveTo(50, 31); g.lineTo(78, 31); g.stroke();
  g.beginPath(); g.arc(64, 42, 20, 0.45, Math.PI - 0.45); g.stroke();
  g.beginPath(); g.arc(64, 17, 5, 0, 7); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function ukazVlajku(lod) {
  const m = lod?.model?.getObjectByName('vlajka');
  if (!m) return;
  vlajkyTex.lebka ??= m.material.map;
  vlajkyTex.obchodna ??= texturaObchodnej();
  const t = vlajkyTex[HL.vlajka];
  if (m.material.map !== t) m.material.map = t;
}
// drž E pri hlavnom stožiari (chodíš po palube ukradnutej lode)
function vymenaVlajky(dt, o, lod) {
  if (!lod || !o.naPalube || o.lod !== lod || HL.koniec) { st.drz = 0; return null; }
  const h = S.hrac.poz, [lx, lz] = naLokalne(lod, h.x, h.z);
  if (Math.hypot(lx - VLAJKA.stozar[0], lz - VLAJKA.stozar[1]) > VLAJKA.dosah) { st.drz = 0; return null; }
  const obch = HL.vlajka === 'obchodna';
  if (!klavesy.has('KeyE')) { st.drz = 0; return `<kbd>drž E</kbd> ${obch ? 'vytiahnuť zasa lebku' : 'spustiť lebku a vytiahnuť obchodnú vlajku'}`; }
  spotrebuj('KeyE');
  if (st.drz < 0) return null;                                        // po výmene treba E pustiť
  st.drz += dt;
  if (st.drz < VLAJKA.drz) return `Meníš vlajku… ${Math.round(st.drz / VLAJKA.drz * 100)} %`;
  st.drz = -1; zvuky.cvak?.();
  HL.vlajka = obch ? 'lebka' : 'obchodna';
  const vidia = clny.some(c => c.hon && Math.hypot(c.x - h.x, c.z - h.z) < VLAJKA.spoznaju);
  st.spoznany = !obch && vidia;
  if (obch) S.oznam('☠ Lebka zase veje.');
  else if (vidia) S.oznam('Vymenil si vlajku rovno pred ich očami. Toto ich neoklame.');
  else {
    S.oznam('🏳 Obchodná vlajka je hore. Z diaľky ťa nespoznajú – nepúšťaj ich blízko.');
    if (!HL.vlajkaBonus && HL.u > 0) { HL.vlajkaBonus = true; nastav(HL.u - 1, 'iná vlajka'); }
  }
  return null;
}

// ---------- člny, ktoré vyrážajú za tebou ----------
const zivyCln = c => c.mrtvyCas === null && c.potapa < 0 && !c.vabi;
function vysliLovca(lod) {
  const h = lod.poz, c = clny.find(k => zivyCln(k) && !k.lov && (!k.g || Math.hypot(k.x - h.x, k.z - h.y) > 350));
  if (!c) return false;
  const zaZadom = Math.atan2(PEVNOST.stred.z - h.y, PEVNOST.stred.x - h.x);       // od Čierneho zuba
  for (let i = 0; i < 24; i++) {
    const a = zaZadom + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.26, r = H.vzdialenost[0] + Math.random() * (H.vzdialenost[1] - H.vzdialenost[0]);
    const x = h.x + Math.cos(a) * r, z = h.y + Math.sin(a) * r;
    if (!volnaVoda(x, z) || !volnaVoda((x + h.x) / 2, (z + h.y) / 2)) continue;
    zrusCln(c);
    Object.assign(c, { x, z, smer: Math.atan2(-(h.x - x), -(h.y - z)), v: 6, hon: true, lov: true, t: 5 });
    S.oznam('⚓ Z hliadky za tebou vyrazil pirátsky čln!');
    return true;
  }
  return false;
}
function lovci(dt, o, lod, mier) {
  const chce = mier || !lod || pasmo(lod.poz.x, lod.poz.y) !== 4 || (maskovana() && !st.spoznany) ? 0 : H.lovci[HL.u];
  const aktivni = clny.filter(c => c.lov && zivyCln(c));
  if (aktivni.length > chce) for (const c of aktivni.slice(chce)) c.lov = false;
  if (aktivni.length >= chce) { if (!chce) st.vyslanie = H.prveVyslanie; return; }
  if ((st.vyslanie -= dt) <= 0) st.vyslanie = vysliLovca(lod) ? H.rozostup : 4;
}
const maskovana = () => HL.vlajka === 'obchodna' && !st.spoznany;

// ---------- kapitán v Kotle ----------
function vytvorKapitana(k) {
  const g = modelClna(), ludia = [];
  for (const [druh, x, z] of [['kapitan', 0, 1.7], ['pirat', -0.4, -1.5]]) {
    const l = vytvorCloveka({ druh, seed: 4242 + ludia.length });
    if (!l) continue;
    l.g.position.set(x, 0.34, z); l.g.rotation.y = Math.PI; g.add(l.g); ludia.push(l);
  }
  S.scena.add(g);
  const a = Math.PI - 0.12;                                           // západný vjazd do kotla
  kap = { g, ludia, cx: k.x, cz: k.z, a, r: KC.vjazd, x: k.x + Math.cos(a) * KC.vjazd, z: k.z + Math.sin(a) * KC.vjazd, smer: -Math.PI / 2, uteka: false, i: 0, hlaskaT: 9, n: 0, mt: 4, i2: 99 };
  zvuky.majak?.();
  S.oznam('🏴‍☠️ Do kotla vplával čln – kapitán ťa sledoval!');
}
function zrusKapitana() {
  if (!kap) return;
  kap.ludia.forEach(l => l.zrus());
  kap.g.traverse(m => { if (m.isMesh && !m.isSkinnedMesh) { m.geometry.dispose(); m.material.dispose?.(); } });
  S.scena.remove(kap.g); kap = null;
}
function aktKapitana(dt, o) {
  const k = kap, h = S.hrac.poz;
  let tx, tz;
  if (!k.uteka) {                                                     // krúži po lagúne a sleduje súboj
    k.r = Math.max(KC.kruh, k.r - KC.rychlost * dt);
    k.a -= KC.rychlost * dt / k.r * (k.r > KC.kruh ? 0.2 : 1);
    tx = k.cx + Math.cos(k.a) * k.r; tz = k.cz + Math.sin(k.a) * k.r;
    if ((k.hlaskaT -= dt) <= 0) { k.hlaskaT = KC.hlaskaKazdych; S.oznam('Kapitán: ' + KC.hlasky[k.n++ % KC.hlasky.length]); }
    if (o.lod) musketyZClna(k, o.lod, dt);
  } else {
    const d = Math.atan2(Math.sin(k.a), Math.cos(k.a));               // najprv po kruhu k východu, potom prielivom
    if (Math.abs(d) > 0.12) { k.a -= Math.sign(d) * KC.utekRychlost * dt / KC.kruh; tx = k.cx + Math.cos(k.a) * KC.kruh; tz = k.cz + Math.sin(k.a) * KC.kruh; }
    else {
      const [wx, wz] = KC.utek[k.i], dx = wx - k.x, dz = wz - k.z, dd = Math.hypot(dx, dz), s = Math.min(1, KC.utekRychlost * dt / (dd || 1));
      tx = k.x + dx * s; tz = k.z + dz * s;
      if (dd < 8 && ++k.i >= KC.utek.length) return zrusKapitana();
    }
    if (Math.hypot(k.x - h.x, k.z - h.z) > 600) return zrusKapitana();
  }
  const mx = tx - k.x, mz = tz - k.z;
  if (mx * mx + mz * mz > 1e-6) k.smer = Math.atan2(-mx, -mz);
  k.x = tx; k.z = tz;
  k.g.position.set(k.x, vyskaVody(k.x, k.z, o.cas) - 0.1, k.z);
  k.g.rotation.set(Math.sin(o.cas * 1.4) * 0.04, k.smer, Math.sin(o.cas * 1.1) * 0.07, 'YXZ');
  for (const l of k.ludia) { l.hraj('stoj'); l.aktualizuj(dt); }
  if (!k.uteka && Math.hypot(h.x - k.cx, h.z - k.cz) > 700) zrusKapitana();
}

// po porážke krakena (alebo zapálení majáka 4): koniec naháňačky
function koniec() {
  nastav(0, 'kraken padol');
  HL.koniec = true;
  for (const c of clny) { c.hon = false; c.lov = false; }
  if (kap) { kap.uteka = true; S.oznam('🌫 Kapitán obracia čln a uteká cez Prieliv do Hmly!'); }
  S.kapitanUsiel();
  dispatchEvent(new CustomEvent('lov', { detail: { typ: 'infiltracia', id: 'utek' } }));
}

// ---------- HUD ----------
let hud = null;
function kresliHud(dt) {
  if (!hud) { hud = document.createElement('div'); hud.id = 'hladanost'; hud.innerHTML = '<div class="hl-hviezdy"></div><div class="hl-stav"></div>'; document.body.appendChild(hud); }
  if (st.blik > 0) st.blik -= dt;
  const kluc = `${HL.u}|${st.stav}|${st.blik > 0}`;
  if (kluc === st.hudKluc) return;
  st.hudKluc = kluc;
  hud.hidden = !HL.u;
  hud.classList.toggle('blik', st.blik > 0);
  hud.querySelector('.hl-hviezdy').innerHTML = [1, 2, 3].map(i => `<span class="${i <= HL.u ? 'zap' : ''}">★</span>`).join('');
  hud.querySelector('.hl-stav').textContent = st.stav;
}

// ---------- jeden snímok (z aktualizujPirati) ----------
// o = { cas, lod (hráčova, ak je na nej), naPalube, ukradnutaLod, vidia (pirát v boji ťa vidí), poplach, zivy }
// vráti { u, mier, maskovana, spoznaj(), napoveda } – člny sa podľa toho správajú
export function aktualizujHladanost(dt, o) {
  const k = krakenPre();
  const maj4 = majaky.find(m => m.def.pasmo === 4);
  if (!HL.koniec && (k.vyhra || maj4?.porazeny || jeZapaleny(4))) koniec();

  // za čo hviezdy rastú (krádež a zmeny režimu riešia kradezLode() a udalosť infRezim)
  if (o.poplach && !st.poplach && !HL.u) aspon(1, 'poplach v Čiernom zube');
  st.poplach = o.poplach;
  const volni = S.namornici.filter(n => !['klietka', 'obeta', 'obetovany'].includes(n.stav)).length;
  if (st.volni !== null && volni > st.volni && !HL.oslobodenie && !HL.koniec) { HL.oslobodenie = true; nastav(HL.u + 1, 'oslobodil si zajatca'); }
  st.volni = volni;

  const mier = HL.koniec || k.boj;
  const h = S.hrac.poz;
  const vidia = o.vidia || clny.some(c => c.g && c.hon && Math.hypot(c.x - h.x, c.z - h.z) < 450);
  // mimo dohľadu pomaly zabúdajú
  if (vidia) { st.nevideny = 0; st.pokles = 0; }
  else if ((st.nevideny += dt) > H.skryty) {
    if (st.nevideny > H.skryty + 15) st.spoznany = false;
    const dno = o.ukradnutaLod && pasmo(h.x, h.z) === 4 ? 1 : 0;      // koráb neodpustia, kým si v ich vodách
    if (HL.u > dno && (st.pokles += dt * (pasmo(h.x, h.z) === 4 ? 1 : 2)) >= H.pokles) { st.pokles = 0; const u = st.nevideny; nastav(HL.u - 1, 'dlho ťa nevideli'); st.nevideny = u; }
  }

  lovci(dt, o, o.zivy ? o.lod : null, mier);

  // kapitán v Kotle
  if (!kap && !HL.koniec && k.boj && S.kapitanZije() && (HL.u || o.ukradnutaLod || INF.prijatyCas != null || HL.oslobodenie)) vytvorKapitana(k);
  if (kap) aktKapitana(dt, o);

  const lod = o.ukradnutaLod;
  if (lod) ukazVlajku(lod);
  const napoveda = o.zivy ? vymenaVlajky(dt, o, lod) : null;

  st.stav = vidia ? 'vidia ťa' : lod && o.lod === lod && maskovana() ? 'pod cudzou vlajkou' : st.nevideny > H.skryty ? 'strácajú stopu' : 'hľadajú ťa';
  kresliHud(dt);
  return { u: HL.u, mier, maskovana: maskovana(), spoznaj: () => { st.spoznany = true; S.oznam('👁 Spoznali loď aj pod cudzou vlajkou!'); }, napoveda };
}

// ---------- uloženie ----------
export const ulozHladanost = () => ({ ...HL });
export function nacitajHladanost(u) { if (u) Object.assign(HL, u); }

// ---------- konzola: hra.infiltracia().skok('utek' | 'nahanacka' | 'kotol' | 'hl') ----------
// loď hráča: ak ešte nie je ukradnutá, ukradne ju; presunie ju na (x, z) a postaví hráča na palubu pri kormidle
function naLodi(x, z, smer) {
  S.ukradni(); S.stopOdplavbu();
  const l = S.lode.find(f => f.druh === 'piratska');
  if (!l) return null;
  l.poz.set(x, z); l.smer = smer; l.rych.set(0, 0);
  const [px, pz] = zLokalnych(l, 0.9, 6);
  S.hrac.poz.set(px, 2, pz);
  S.nastupNaLod(l);
  return l;
}
const pripravHraca = () => { const P = konzolaPomoc.p; P.daj(); if (INF.rezim === 'cudzinec') prijmi('list'); HL.koniec = false; return P; };
SKOKY.utek = () => {
  if (PEVNOST.lod.prec) return 'loď je už preč (ukradnutá) – skús na novej hre alebo skok nahanacka';
  const P = pripravHraca(); P.hodina(23);
  const m = PEVNOST.lod.mostik;
  S.oslobod(m);
  nastavRezim('nepriatel');
  P.postav(m.x, m.y + 0.3, m.z);
  return 'pri móle s oslobodenými námorníkmi: odviaž laná, zdvihni kotvu (drž E)';
};
SKOKY.nahanacka = () => {
  const P = pripravHraca(); P.hodina(11);
  const x = PEVNOST.stred.x - 160, z = PEVNOST.stred.z + 520;
  P.teleport(x, z);
  if (!naLodi(x, z, Math.PI)) return 'loď sa nedala vytvoriť';
  kradezLode(); st.vyslanie = 1;
  return 'na mori s ukradnutou loďou a 3 hviezdami (vlajka: zíď od kormidla k hlavnému stožiaru, drž E)';
};
SKOKY.kotol = () => {
  const P = pripravHraca(); P.hodina(14);
  P.teleport(5450 - 215, 800);
  if (!naLodi(5450 - 160, 800, -Math.PI / 2)) return 'loď sa nedala vytvoriť';
  kradezLode();
  return 'v Krakenovom kotle s ukradnutou loďou (kraken sa zobudí; hra.kraken().zabi() = víťazstvo)';
};
SKOKY.hl = () => ({
  ...HL, nevideny: +st.nevideny.toFixed(1), pokles: +st.pokles.toFixed(1), spoznany: st.spoznany,
  nastav: n => (nastav(n, 'konzola'), HL.u), obnov: () => { HL.koniec = false; zrusKapitana(); return 'obnovené'; },
  kapitan: kap && { x: Math.round(kap.x), z: Math.round(kap.z), uteka: kap.uteka, bod: kap.i },
  clny: clny.map(c => ({ x: Math.round(c.x), z: Math.round(c.z), hon: c.hon, lov: !!c.lov, d: Math.round(Math.hypot(c.x - S.hrac.poz.x, c.z - S.hrac.poz.z)), zije: zivyCln(c) })),
});
