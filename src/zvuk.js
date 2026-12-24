// Zvuky bez suborov: vsetko sa generuje z bieleho sumu a tonov (Web Audio API).
let hlavny = null, bHudba = null, bProstredie = null, bEfekty = null;
let ctx = null, sum = null, more = null, vietor = null, vietorF = null;

export function initZvuk() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext();
  hlavny = ctx.createGain(); hlavny.connect(ctx.destination);
  bHudba = ctx.createGain(); bHudba.connect(hlavny);
  bProstredie = ctx.createGain(); bProstredie.connect(hlavny);
  bEfekty = ctx.createGain(); bEfekty.connect(hlavny);
  nastavZvuk();
  sum = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = sum.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // bAmbient = bezne prostredie (vlny, vietor, cvrcky); pri horore sa stisi cez tlmProstredie()
  bAmbient = ctx.createGain(); bAmbient.gain.value = 1 - tlmenie * 0.96; bAmbient.connect(bProstredie);
  // more: tlmeny sum, hlasitost sa vlni ako prichadzajuce vlny
  more = ctx.createGain(); more.gain.value = 0;
  smycka().connect(filter('lowpass', 480)).connect(more).connect(bAmbient);
  // vietor: pasmovy sum, hlasnejsi pri rychlosti
  vietor = ctx.createGain(); vietor.gain.value = 0;
  vietorF = filter('bandpass', 600, 0.6);
  smycka().connect(vietorF).connect(vietor).connect(bAmbient);
  // plachta: napnute platno hvizda (vyssi pasmovy sum), vyvetrana plachta pleska (nizsi sum, rychlo sa vlni)
  plachtaG = ctx.createGain(); plachtaG.gain.value = 0; plachtaF = filter('bandpass', 1400, 1.2);
  smycka().connect(plachtaF).connect(plachtaG).connect(bAmbient);
  plesk = ctx.createGain(); plesk.gain.value = 0; const pl = ctx.createGain(); pl.gain.value = 0.5;
  const plO = ctx.createOscillator(), plOg = ctx.createGain(); plO.frequency.value = 9; plOg.gain.value = 0.5; plO.connect(plOg).connect(pl.gain); plO.start();
  smycka().connect(filter('bandpass', 380, 0.8)).connect(pl).connect(plesk).connect(bAmbient);
  // dazd: siroky sum (siks) + nizsi sum (bubnovanie)
  dazdG = ctx.createGain(); dazdG.gain.value = 0;
  smycka().connect(filter('highpass', 1800)).connect(filter('lowpass', 9000)).connect(dazdG);
  smycka().connect(filter('bandpass', 700, 0.5)).connect(dazdG);
  dazdG.connect(bProstredie);
  // noc: dva sverciky (ton 4-5 kHz zapinany a vypinany nizkou frekvenciou)
  nocG = ctx.createGain(); nocG.gain.value = 0; nocG.connect(bAmbient);
  for (const [f, lf] of [[4300, 7.3], [5100, 10.9]]) {
    const o = ctx.createOscillator(), amp = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    o.frequency.value = f; amp.gain.value = 0.5;
    l.frequency.value = lf; lg.gain.value = 0.5;
    l.connect(lg).connect(amp.gain);
    o.connect(amp).connect(nocG);
    o.start(); l.start();
  }
}
let dazdG = null, nocG = null, ohenG = null, plachtaG = null, plachtaF = null, plesk = null;

// ticho pred hororom: 0 = bezne prostredie, 1 = cvrcky, vlny a vietor takmer nepocut a vesela hudba nehra.
// Dazd, ohen, hromy a efekty sa netlmia.
let bAmbient = null, tlmenie = 0;
export function tlmProstredie(k) {
  if (!Number.isFinite(k)) k = 0;
  k = Math.max(0, Math.min(1, k));
  if (Math.abs(k - tlmenie) < 0.005 && !(k === 0 && tlmenie !== 0)) return;
  tlmenie = k;
  if (bAmbient) bAmbient.gain.setTargetAtTime(1 - k * 0.96, ctx.currentTime, 1.5);
}

// pre dalsie zvukove moduly (strach.js): kontext, spolocny sum a zbernice, aby platili hlasitosti z nastaveni
export const zvukovyKontext = () => ctx && { ctx, sum, efekty: bEfekty, hudba: bHudba, prostredie: bProstredie };

// hlasitosti zo nastaveni (0..1; hudba/prostredie/efekty su samostatne zbernice, vsetko ide cez hlavnu)
export const hlasitost = { hlavna: 1, hudba: 1, prostredie: 1, efekty: 1 };
export function nastavZvuk() {
  if (!ctx) return;
  const n = ctx.currentTime;
  hlavny.gain.setTargetAtTime(hlasitost.hlavna, n, 0.05);
  bHudba.gain.setTargetAtTime(hlasitost.hudba, n, 0.05);
  bProstredie.gain.setTargetAtTime(hlasitost.prostredie, n, 0.05);
  bEfekty.gain.setTargetAtTime(hlasitost.efekty, n, 0.05);
}

// ohen: tichy hukot (nizky sum) + nahodne praskanie; sila 0..1 podla vzdialenosti k najblizsiemu ohnu
let dalsiePraskanie = 0;
export function ohen(sila) {
  if (!ctx) return;
  const n = ctx.currentTime;
  if (!ohenG) {
    ohenG = ctx.createGain(); ohenG.gain.value = 0;
    smycka().connect(filter('lowpass', 320)).connect(ohenG).connect(bProstredie);
  }
  ohenG.gain.setTargetAtTime(sila * 0.09, n, 0.3);
  if (sila > 0.02 && n > dalsiePraskanie) {
    // praskanie: kratky ostry sum + obcas hlbsi "puk" polena
    burst(0.02 + Math.random() * 0.04, 'highpass', 1500 + Math.random() * 3500, sila * (0.05 + Math.random() * 0.12));
    if (Math.random() < 0.15) burst(0.09, 'bandpass', 500 + Math.random() * 300, sila * 0.18, 2);
    dalsiePraskanie = n + Math.random() * Math.random() * 0.35;
  }
}

// pecenie: sycanie podla stavu najpokrocilejsieho kusu (0 surove .. 3 spalene), sila 0..1 podla vzdialenosti
let sycG = null, sycF = null, dalsiSyk = 0;
const SYC = [[5200, 0.014, 0.35], [3800, 0.03, 0.22], [5000, 0.036, 0.18], [1700, 0.05, 0.07]];   // [frekvencia, hlasitost, medzery praskania]
export function sycanie(stav, sila) {
  if (!ctx) return;
  const n = ctx.currentTime;
  if (!sycG) {
    if (!sila) return;
    sycG = ctx.createGain(); sycG.gain.value = 0;
    sycF = filter('bandpass', 4000, 0.9);
    smycka().connect(sycF).connect(sycG).connect(bEfekty);
  }
  const [f, h, medzera] = SYC[stav] ?? SYC[0];
  sycG.gain.setTargetAtTime(sila * h * (0.7 + Math.random() * 0.6), n, 0.06);
  sycF.frequency.setTargetAtTime(f * (0.9 + Math.random() * 0.2), n, 0.15);
  if (sila > 0.05 && n > dalsiSyk) {                       // prsknutie tuku / praskanie spaleneho
    burst(0.015 + Math.random() * 0.03, stav === 3 ? 'bandpass' : 'highpass', stav === 3 ? 900 + Math.random() * 900 : 4500 + Math.random() * 2500, sila * (stav === 3 ? 0.16 : 0.07), 2);
    dalsiSyk = n + medzera * (0.3 + Math.random() * 1.4);
  }
}
// bublanie v hrnci (volat kazdy snimok, kym sa vari)
let dalsiaBublina = 0;
export function bublanie(sila) {
  if (!ctx || sila <= 0.02 || ctx.currentTime < dalsiaBublina) return;
  const f = 180 + Math.random() * 260;
  ton(f, 0.07, 0.07 * sila, f * 2.1);
  dalsiaBublina = ctx.currentTime + 0.05 + Math.random() * 0.2;
}

// pocasie: sila dazda 0..1, sila nocnej atmosfery 0..1 (vola pocasie.js kazdy snimok)
export function dazd(sila, podVodou = false) {
  if (!ctx) return;
  dazdG.gain.setTargetAtTime(podVodou ? sila * 0.02 : sila * 0.09, ctx.currentTime, 0.6);
}
export function noc(sila, podVodou = false) {
  if (!ctx) return;
  nocG.gain.setTargetAtTime(podVodou ? 0 : sila * 0.006, ctx.currentTime, 1.0);
}
// hrom: dlhe dunenie (blizko = hlasnejsie a ostrejsie), blizkost 0..1
export function hrom(blizkost = 0.5) {
  if (!ctx) return;
  const n = ctx.currentTime, h = 0.25 + blizkost * 0.5;
  burst(0.25, 'lowpass', 2200, 0.5 * blizkost);                       // prasknutie
  for (let i = 0; i < 4; i++) {                                         // dunenie: niekolko dozvukov
    const s = ctx.createBufferSource(); s.buffer = sum;
    const g = ctx.createGain(), f = filter('lowpass', 140 + Math.random() * 120);
    const t0 = n + i * (0.25 + Math.random() * 0.4), dl = 1.8 + Math.random() * 2.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(h * (1 - i * 0.18), t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dl);
    s.connect(f).connect(g).connect(bProstredie);
    s.start(t0, Math.random() * 1.5, dl + 0.1);
  }
  ton(48, 1.6, 0.25 * h, 28);
}
function smycka() { const s = ctx.createBufferSource(); s.buffer = sum; s.loop = true; s.start(0, Math.random() * 1.9); return s; }
function filter(typ, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = typ; b.frequency.value = f; b.Q.value = q; return b; }

// plachta (kanoe.js kazdy snimok): napnutie 0..1 = dobre nastavena, vyvetrava 0..1 = plachta pleska
export function plachtaHlas(napnutie = 0, vyvetrava = 0) {
  if (!ctx || !plachtaG) return;
  const n = ctx.currentTime;
  plachtaG.gain.setTargetAtTime(0.05 * napnutie, n, 0.25);
  plachtaF.frequency.setTargetAtTime(900 + 1100 * napnutie, n, 0.3);
  plesk.gain.setTargetAtTime(0.11 * vyvetrava, n, 0.12);
}

export function aktualizujZvuk(t, { silaVetra = 0.5, rychlost = 0, pobrezie = 0, podVodou = false }) {
  if (!ctx) return;
  const n = ctx.currentTime;
  more.gain.setTargetAtTime(podVodou ? 0.04 : 0.05 + 0.05 * Math.sin(t * 0.55) ** 2 + pobrezie * 0.12, n, 0.4);
  vietor.gain.setTargetAtTime(podVodou ? 0 : 0.012 + silaVetra * 0.02 + Math.min(rychlost, 16) * 0.004, n, 0.4);
  vietorF.frequency.setTargetAtTime(450 + Math.min(rychlost, 16) * 40, n, 0.5);
  // hudba: obcas kratka fraza z pentatoniky (ako drevena marimba s ozvenou), pod vodou ticho
  if (!podVodou && tlmenie < 0.3 && n > dalsiaFraza) {
    const zaklad = 220 * 2 ** (STUPNE[Math.floor(Math.random() * 3)] / 12);
    for (let i = 0, d = 0; i < 2 + Math.floor(Math.random() * 4); i++, d += 0.35 + Math.random() * 0.5)
      nota(zaklad * 2 ** (STUPNE[Math.floor(Math.random() * STUPNE.length)] / 12), n + d);
    dalsiaFraza = n + 9 + Math.random() * 14;
  }
}
const STUPNE = [0, 2, 4, 7, 9, 12, 14, 16];   // durova pentatonika v poltonoch
let dalsiaFraza = 6, ozvena = null;
function nota(f, t0) {
  if (!ozvena) {                                 // ozvena: oneskorenie so spatnou vazbou
    ozvena = ctx.createDelay(); ozvena.delayTime.value = 0.42;
    const sp = ctx.createGain(); sp.gain.value = 0.38;
    ozvena.connect(sp).connect(ozvena); ozvena.connect(filter('lowpass', 1800)).connect(bHudba);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.03, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
  for (const [nas, h] of [[1, 1], [4, 0.15]]) {  // zaklad + vyssi alikvot = dreveny zvuk
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.value = f * nas; og.gain.value = h;
    o.connect(og).connect(g); o.start(t0); o.stop(t0 + 1.5);
  }
  g.connect(bHudba); g.connect(ozvena);
}

function burst(trvanie, typ, f, hlasitost, q = 1, ciel = bEfekty) {
  if (!ctx) return;
  const s = ctx.createBufferSource(); s.buffer = sum;
  const g = ctx.createGain(), n = ctx.currentTime;
  g.gain.setValueAtTime(hlasitost, n);
  g.gain.exponentialRampToValueAtTime(0.001, n + trvanie);
  s.connect(filter(typ, f, q)).connect(g).connect(ciel);
  s.start(n, Math.random() * 1.5, trvanie + 0.05);
}
function ton(f, trvanie, hlasitost, f2 = f, ciel = bEfekty) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), n = ctx.currentTime;
  o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f2, n + trvanie);
  g.gain.setValueAtTime(hlasitost, n); g.gain.exponentialRampToValueAtTime(0.001, n + trvanie);
  o.connect(g).connect(ciel); o.start(n); o.stop(n + trvanie + 0.05);
}

// dela: salva je viac hlasnych zvukov naraz, preto idu cez kompresor (nepraska to, len "buchne")
let bDela = null;
function delaZbernica() {
  if (!ctx) return null;
  if (!bDela) {
    bDela = ctx.createDynamicsCompressor();
    bDela.threshold.value = -14; bDela.ratio.value = 6; bDela.attack.value = 0.004; bDela.release.value = 0.25;
    bDela.connect(bEfekty);
  }
  return bDela;
}

export const zvuky = {
  plachtaHlas,
  // vystrel z dela; h = hlasitost, d = vzdialenost od kamery (daleky vystrel nema ostre prasknutie)
  delo: (h = 1, d = 0) => {
    const z = delaZbernica(); if (!z) return;
    const p = 0.9 + Math.random() * 0.2;
    if (d < 120) burst(0.07, 'highpass', 1400 * p, 0.55 * h * (1 - d / 120), 1, z);   // prasknutie
    ton(135 * p, 0.55, 0.85 * h, 30, z); ton(62 * p, 0.9, 0.5 * h, 24, z);           // uder do brucha
    burst(0.75, 'lowpass', 620 * p, 0.95 * h, 0.8, z);                                // rachot
    burst(0.35, 'bandpass', 210 * p, 0.5 * h, 1.2, z);
    setTimeout(() => burst(1.7, 'lowpass', 230, 0.22 * h, 1, z), 260 + Math.random() * 120);   // ozvena nad morom
  },
  gulaVoda: (h = 1) => { burst(0.75, 'lowpass', 950, 0.5 * h); ton(110, 0.25, 0.25 * h, 45); setTimeout(() => { burst(0.9, 'bandpass', 2600, 0.12 * h, 0.5); burst(0.5, 'lowpass', 1500, 0.16 * h); }, 220); },
  gulaZem: (h = 1) => { burst(0.5, 'lowpass', 420, 0.65 * h); ton(85, 0.4, 0.4 * h, 35); burst(0.3, 'bandpass', 1900, 0.1 * h, 0.8); },
  gulaZasah: (h = 1) => {
    const z = delaZbernica(); if (!z) return;
    burst(0.18, 'bandpass', 1100, 0.9 * h, 1.4, z); ton(95, 0.45, 0.7 * h, 32, z); burst(0.6, 'lowpass', 500, 0.7 * h, 1, z);
    for (let i = 0; i < 7; i++) setTimeout(() => burst(0.05 + Math.random() * 0.08, 'bandpass', 700 + Math.random() * 2600, (0.3 - i * 0.03) * h, 3, z), 30 + i * 45 + Math.random() * 40);   // praskajuce dosky
  },
  deloNabite: () => { burst(0.09, 'bandpass', 900, 0.14, 3); ton(240, 0.1, 0.09, 150); setTimeout(() => { burst(0.06, 'bandpass', 2600, 0.12, 4); ton(520, 0.12, 0.06, 430); }, 130); },
  cvak: () => burst(0.04, 'bandpass', 1800, 0.15, 4),
  // kotva (kotva.js): hrkot retaze cez provu po dobu s sekund a na konci tupe cvaknutie
  retaz: (s = 2) => {
    for (let t = 0; t < s; t += 0.075) setTimeout(() => { burst(0.05, 'bandpass', 1500 + Math.random() * 1900, 0.11 + Math.random() * 0.08, 5); ton(380 + Math.random() * 520, 0.05, 0.025, 240); }, t * 1000 + Math.random() * 35);
    setTimeout(() => { burst(0.3, 'lowpass', 420, 0.3); ton(90, 0.25, 0.22, 45); }, s * 1000);
  },
  splach: (sila = 1) => { burst(0.5, 'lowpass', 1200, 0.3 * sila); burst(0.25, 'bandpass', 2500, 0.08 * sila); },
  padlo: () => burst(0.3, 'bandpass', 700 + Math.random() * 200, 0.12, 0.7),
  krok: piesok => burst(0.07, 'bandpass', piesok ? 2600 : 1300, 0.04, 1.2),
  uder: material => material === 'kamen'
    ? (burst(0.1, 'bandpass', 3000, 0.3, 3), ton(420, 0.08, 0.15, 300))
    : material === 'list' ? burst(0.18, 'bandpass', 1800, 0.15, 0.6)
    : (burst(0.12, 'bandpass', 900, 0.35, 2), ton(140, 0.12, 0.25, 90)),
  pad: () => { burst(0.9, 'lowpass', 300, 0.6); ton(70, 0.5, 0.3, 40); },
  zober: () => ton(700, 0.12, 0.07, 1100),
  vyhod: () => { ton(420, 0.09, 0.05, 260); setTimeout(() => ton(150, 0.07, 0.05, 90), 330); },   // mach rukou + jemny dopad
  velryba: (h = 1) => { burst(1.6, 'bandpass', 900, 0.35 * h, 0.5); burst(1.1, 'highpass', 2600, 0.12 * h); setTimeout(() => ton(130, 2.2, 0.16 * h, 210), 1700); setTimeout(() => ton(210, 1.8, 0.1 * h, 95), 3600); },   // vyfuknutie, potom spev
  majak: () => { [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => ton(f, 0.9, 0.09), i * 260)); burst(1.2, 'lowpass', 500, 0.2); },
  // kraken (suboj z lode, kraken_suboj.js): dunenie, rev, plesknutie chapadla, vir, atrament, odseknutie
  krakenRev: (h = 1) => { burst(2.8, 'lowpass', 300, 0.7 * h); burst(2.0, 'bandpass', 520, 0.2 * h, 1.2); [0, 150, 330, 560].forEach((ms, i) => setTimeout(() => { ton(95 - i * 14, 2.0, 0.34 * h, 34); ton(150 - i * 20, 1.5, 0.12 * h, 52); }, ms)); },
  krakenDunenie: (h = 1) => { burst(1.4, 'lowpass', 180, 0.4 * h); ton(46, 1.3, 0.3 * h, 30); },
  chapadloPlesk: (h = 1) => { burst(0.45, 'lowpass', 900, 0.65 * h); burst(0.25, 'bandpass', 2400, 0.25 * h, 0.8); ton(120, 0.35, 0.4 * h, 45); },
  chapadloVynor: (h = 1) => { burst(0.7, 'bandpass', 700, 0.22 * h, 0.6); burst(0.5, 'lowpass', 400, 0.3 * h); },
  chapadloSek: () => { burst(0.18, 'highpass', 1800, 0.35, 1.2); ton(260, 0.3, 0.18, 70); burst(0.5, 'bandpass', 500, 0.3, 0.9); },
  krakenAtrament: () => { burst(0.9, 'bandpass', 900, 0.4, 0.7); burst(1.2, 'lowpass', 260, 0.4); ton(180, 0.8, 0.12, 60); },
  krakenVir: (h = 1) => { burst(2.2, 'bandpass', 380, 0.25 * h, 0.5); ton(70, 1.8, 0.2 * h, 38); },
  krakenVynor: (h = 1) => { burst(1.2, 'lowpass', 260, 0.9 * h); ton(65, 1.0, 0.55 * h, 28); burst(0.8, 'bandpass', 1800, 0.18 * h, 0.7); },
  krakenSmrt: () => { burst(4, 'lowpass', 260, 0.75); [0, 400, 900, 1600].forEach((ms, i) => setTimeout(() => ton(130 - i * 25, 2.4, 0.3, 24), ms)); },
  // lavovy obor: hlboky dych v spanku a rev pri prebudeni
  oborDych: (h = 1) => { burst(1.7, 'lowpass', 240, 0.22 * h); ton(62, 1.5, 0.12 * h, 38); setTimeout(() => burst(1.1, 'lowpass', 420, 0.1 * h), 1900); },
  oborRev: () => { burst(2.4, 'lowpass', 380, 0.8); burst(1.8, 'bandpass', 700, 0.22, 1.2); [0, 120, 280].forEach((ms, i) => setTimeout(() => { ton(120 - i * 18, 1.8, 0.3, 42); ton(188 - i * 23, 1.4, 0.12, 66); }, ms)); for (let i = 0; i < 14; i++) setTimeout(() => burst(0.12, 'bandpass', 260 + Math.random() * 500, 0.25, 3), 100 + i * 120); },
  // dielna predkov: oprava (kamene dosadaju), stavidlo (drhnutie kamena + retaze), ruda do kotla, liatie, buchar
  oprava: () => { for (let i = 0; i < 12; i++) setTimeout(() => { burst(0.16, 'bandpass', 500 + Math.random() * 1400, 0.22, 2); ton(90 + Math.random() * 70, 0.14, 0.14, 50); }, i * 170 + Math.random() * 90); burst(2.2, 'lowpass', 220, 0.45); },
  stavidlo: () => { burst(1.6, 'lowpass', 340, 0.55); burst(1.5, 'bandpass', 900, 0.1, 1.5); for (let i = 0; i < 11; i++) setTimeout(() => { ton(900 + Math.random() * 700, 0.07, 0.05, 600); burst(0.05, 'bandpass', 3200, 0.14, 4); }, i * 130); setTimeout(() => { burst(0.4, 'lowpass', 260, 0.6); ton(55, 0.5, 0.35, 32); }, 1550); },
  rudaDoKotla: () => { for (let i = 0; i < 7; i++) setTimeout(() => { burst(0.09, 'bandpass', 1500 + Math.random() * 1800, 0.2, 3); ton(220 + Math.random() * 260, 0.18, 0.09, 140); }, i * 85); },
  liatie: sekundy => { for (let i = 0; i < sekundy * 5; i++) setTimeout(() => { burst(0.35, 'bandpass', 600 + Math.random() * 900, 0.09, 0.7); burst(0.2, 'highpass', 3800, 0.035); if (i % 2) ton(120 + Math.random() * 160, 0.12, 0.05, 260); }, 800 + i * 200 + Math.random() * 80); },
  buchar: (h = 1, posledny = false) => { burst(0.12, 'bandpass', 2200, 0.4 * h, 2); ton(95, 0.3, 0.45 * h, 40); [1320, 1980, 2710].forEach((f, i) => ton(f * (0.98 + Math.random() * 0.04), (posledny ? 1.6 : 0.6) - i * 0.15, (0.1 - i * 0.025) * h, f * 0.995)); },
  syc: () => { burst(0.6, 'highpass', 3500, 0.06); burst(0.4, 'bandpass', 1200, 0.05, 0.5); },
  // rucne kovanie: 0 = tupy naraz (vedla / studeny kov), 1 = mimo ciela, 2 = dobry, 3 = presny (dlhy zvon)
  kladivom: k => {
    if (!k) { burst(0.08, 'bandpass', 700, 0.3, 1.5); ton(130, 0.1, 0.2, 80); return; }
    burst(0.09, 'bandpass', 2400, 0.28 + 0.05 * k, 2); ton(120, 0.18, 0.3, 55);
    [1480, 2220, 3140].forEach((f, i) => ton(f * (0.98 + Math.random() * 0.04), 0.18 + 0.22 * k - i * 0.05, 0.025 + 0.028 * k - i * 0.012, f * 0.996));
  },
  nahrev: () => { burst(1.6, 'lowpass', 500, 0.2); burst(1.4, 'highpass', 2800, 0.05); for (let i = 0; i < 9; i++) setTimeout(() => burst(0.03, 'bandpass', 2600 + Math.random() * 2600, 0.09, 3), 150 + i * 160 + Math.random() * 90); },
  // kalenie: rozpalena cepel v teplej vode - dlhe syčanie, ktore doznie, a cinknutie na konci
  kalenie: () => { burst(1.8, 'highpass', 3200, 0.22); burst(1.3, 'bandpass', 1500, 0.14, 0.7); for (let i = 0; i < 8; i++) setTimeout(() => burst(0.04, 'bandpass', 2400 + Math.random() * 3000, 0.1, 3), 90 + i * 150 + Math.random() * 80); setTimeout(() => ton(1320, 0.7, 0.07), 1700); },
  zasah: () => { burst(0.1, 'bandpass', 1500, 0.3, 2); ton(200, 0.1, 0.2, 90); },
  mach: (typ, silny) => { burst(silny ? 0.26 : 0.16, 'bandpass', typ === 'mec' ? 2600 : typ === 'pest' ? 1200 : 1800, 0.14, 0.8); ton(silny ? 380 : 620, silny ? 0.22 : 0.14, 0.04, 200); },
  zasahZbran: (typ, silny) => {
    if (typ === 'mec' || typ === 'noz') { burst(0.14, 'bandpass', 3500, 0.3, 2.5); ton(typ === 'mec' ? 240 : 320, 0.12, 0.18, 120); }
    else if (typ === 'pest') burst(0.1, 'lowpass', 500, 0.4, 1);
    else burst(0.12, 'bandpass', 900, 0.35, 2);
    ton(100, 0.15, 0.3, 50);
    if (silny) { ton(60, 0.3, 0.35, 35); burst(0.25, 'lowpass', 300, 0.3); }
  },
  napriah: () => ton(160, 0.4, 0.12, 330),
  // hadzanie (strely.js): napriahnutie, plna sila, svist hodu, tupy dopad, zapichnutie, zlomenie
  napriahHod: () => { burst(0.22, 'bandpass', 700, 0.07, 1.5); ton(150, 0.5, 0.045, 260); },
  plnaSila: () => ton(990, 0.12, 0.06, 1320),
  hod: (sila = 1) => { burst(0.18 + 0.12 * sila, 'bandpass', 900 + 900 * sila, 0.12 + 0.14 * sila, 0.9); ton(260 + 240 * sila, 0.2, 0.035, 130); },
  dopad: (sila = 1) => { burst(0.14, 'lowpass', 520, 0.12 + 0.3 * sila); ton(105, 0.12, 0.08 + 0.2 * sila, 48); },
  zapichnutie: drevo => { burst(0.09, 'bandpass', drevo ? 1300 : 700, 0.4, 2.2); ton(drevo ? 190 : 120, 0.16, 0.3, 60); setTimeout(() => ton(drevo ? 240 : 170, 0.35, 0.07, drevo ? 210 : 150), 40); },
  // luk a prak: skripanie napinanej tetivy / gumy, brnknutie pri vypusteni + svist sipu
  tetivaNatah: () => { for (let i = 0; i < 6; i++) setTimeout(() => burst(0.035, 'bandpass', 520 + i * 90 + Math.random() * 120, 0.07, 6), i * 95 + Math.random() * 35); },
  tetiva: (sila = 1) => { ton(150 + 70 * sila, 0.28, 0.12 + 0.14 * sila, 92); ton(310 + 150 * sila, 0.14, 0.05, 190); burst(0.05, 'bandpass', 1900, 0.18 + 0.1 * sila, 2); burst(0.28, 'bandpass', 2600 + 1200 * sila, 0.05 + 0.08 * sila, 0.8); },
  // pistol a musketa: ostre prasknutie + uder do brucha + rachot a ozvena (cez kompresor ako delo, nech to "buchne")
  vystrelPistol: () => {
    const z = delaZbernica(); if (!z) return;
    burst(0.05, 'highpass', 1800, 0.7, 1, z); burst(0.22, 'bandpass', 900, 0.6, 0.8, z); ton(170, 0.2, 0.7, 45, z);
    burst(0.5, 'lowpass', 520, 0.45, 0.8, z); setTimeout(() => burst(0.5, 'lowpass', 380, 0.12, 0.7, z), 140);
  },
  vystrelMusketa: () => {
    const z = delaZbernica(); if (!z) return;
    burst(0.07, 'highpass', 1500, 0.85, 1, z); burst(0.3, 'bandpass', 700, 0.75, 0.7, z); ton(120, 0.34, 0.9, 34, z); ton(70, 0.5, 0.5, 28, z);
    burst(0.85, 'lowpass', 460, 0.65, 0.8, z); setTimeout(() => burst(0.9, 'lowpass', 330, 0.2, 0.7, z), 170); setTimeout(() => burst(1.1, 'lowpass', 260, 0.1, 0.7, z), 420);
  },
  cvak: () => { burst(0.03, 'bandpass', 3200, 0.3, 4); ton(900, 0.03, 0.06, 500); setTimeout(() => burst(0.35, 'highpass', 4000, 0.04), 40); },   // zvlhnuty prach: len cvaknutie a pssst
  // spust kresadlovej zamky: kohutik buchne o kresadlo a na panvicke zasyci (potom pride vystrel)
  zamok: () => { burst(0.025, 'bandpass', 3000, 0.3, 4); ton(650, 0.035, 0.07, 380); setTimeout(() => burst(0.14, 'highpass', 4200, 0.08), 30); },
  // nabijanie: 0 sypanie prachu, 1 vlozenie gulky, 2 pchanie prutikom, 3 kohutik napnuty, 4 hotovo (cvaknutie zamku)
  nabijaj: krok => {
    if (krok === 0) { for (let i = 0; i < 7; i++) setTimeout(() => burst(0.05, 'highpass', 4200, 0.05, 0.8), i * 38); }
    else if (krok === 1) { ton(1500, 0.05, 0.08, 1100); burst(0.05, 'bandpass', 2600, 0.12, 3); }
    else if (krok === 2) { burst(0.09, 'bandpass', 700, 0.14, 2); ton(220, 0.08, 0.12, 120); }          // jedno pritlacenie nabijakom (strely.js ich pusti 3x)
    else if (krok === 3) { burst(0.04, 'bandpass', 2800, 0.16, 4); ton(520, 0.05, 0.08, 380); }
    else { burst(0.04, 'bandpass', 3400, 0.22, 4); ton(780, 0.06, 0.1, 520); setTimeout(() => ton(1040, 0.05, 0.06, 840), 70); }
  },
  fukacka: (sila = 1) => { burst(0.07, 'highpass', 3400, 0.05 + 0.04 * sila, 0.7); burst(0.11, 'bandpass', 2300, 0.03 + 0.03 * sila, 1.2); },   // tichy "fft"
  nadych: () => { burst(0.28, 'bandpass', 900, 0.035, 0.9); },
  guma: (sila = 1) => { ton(230, 0.1, 0.1 + 0.12 * sila, 85); burst(0.06, 'lowpass', 1500, 0.2 + 0.15 * sila); burst(0.2, 'bandpass', 2000, 0.04 + 0.05 * sila, 0.8); },
  // harpuna na lane: vystrel (svist + trhnutie lana), cvakanie navijaka, vrzganie napinaneho lana, pretrhnutie
  harpunaVystrel: () => { burst(0.3, 'bandpass', 1500, 0.2, 1); ton(210, 0.16, 0.16, 70); burst(0.08, 'highpass', 3000, 0.1, 1.5); },
  lanoNavija: (napatie = 0) => { burst(0.03, 'bandpass', 1500 + 600 * napatie, 0.09 + 0.07 * napatie, 5); ton(240 + 80 * napatie, 0.04, 0.03, 200); },
  lanoNapnute: sila => { burst(0.16, 'bandpass', 700 + 500 * sila, 0.05 + 0.1 * sila, 7); ton(150 + 120 * sila, 0.12, 0.04 + 0.04 * sila, 110); },
  lanoPretrhne: () => { burst(0.07, 'highpass', 3200, 0.35, 1.2); ton(420, 0.22, 0.14, 90); setTimeout(() => burst(0.25, 'lowpass', 900, 0.2), 60); },
  zlomenie: () => { burst(0.09, 'highpass', 2200, 0.3, 1.5); burst(0.2, 'bandpass', 900, 0.22, 1.2); ton(320, 0.1, 0.14, 90); },
  // legendarne zbrane: razova vlna (dunenie), ohen (sycanie + praskot), voda (splach), svist vypadu, nabitie
  vlna: (sila = 1) => { burst(0.9 * sila, 'lowpass', 220, 0.55 * sila); ton(70, 0.6 * sila, 0.4 * sila, 28); burst(0.3, 'bandpass', 1400, 0.12 * sila, 0.6); },
  ohen: (sila = 1) => { burst(0.5 * sila, 'highpass', 1800, 0.12 * sila); burst(0.35, 'lowpass', 500, 0.25 * sila); for (let i = 0; i < 4; i++) setTimeout(() => burst(0.03, 'bandpass', 3000 + Math.random() * 2000, 0.08, 3), i * 60 + Math.random() * 40); },
  vodaUder: (sila = 1) => { burst(0.6 * sila, 'lowpass', 1100, 0.35 * sila); burst(0.4, 'bandpass', 2600, 0.1 * sila, 0.6); ton(120, 0.3, 0.15 * sila, 60); },
  svist: () => { burst(0.28, 'bandpass', 2200, 0.2, 0.5); ton(900, 0.22, 0.05, 300); },
  nabite: () => { ton(440, 0.25, 0.08, 880); setTimeout(() => ton(880, 0.3, 0.06, 1320), 80); },
  utokNepr: () => { burst(0.12, 'bandpass', 700, 0.3, 1.5); ton(260, 0.12, 0.2, 120); },
  smrtNepr: () => { burst(0.3, 'lowpass', 600, 0.3); ton(300, 0.35, 0.2, 60); },
  cink: () => { ton(1568, 0.5, 0.09); setTimeout(() => ton(2093, 0.8, 0.08), 90); },
  uvarene: () => { [523, 659, 784].forEach((f, i) => setTimeout(() => ton(f, 0.5, 0.08), i * 110)); },
  zhorelo: () => { burst(0.8, 'highpass', 2500, 0.1); ton(180, 0.5, 0.07, 90); },
  vyroba: () => { ton(520, 0.1, 0.07, 780); setTimeout(() => ton(780, 0.15, 0.07, 1040), 90); },
  // vyrobna podlozka: dopad kusu (podla materialu), vratenie, udery pri vyrobe, zablesk, objav receptu
  polozit: id => /kamen|obsidian|musla|sira|perla|zelez/.test(id) ? (burst(0.07, 'bandpass', 2600 + Math.random() * 500, 0.16, 3), ton(330, 0.06, 0.07, 240))
    : /vlakno|list|kvet|aloe/.test(id) ? burst(0.11, 'bandpass', 1700 + Math.random() * 400, 0.09, 0.7)
    : (burst(0.06, 'bandpass', 800 + Math.random() * 200, 0.2, 2), ton(170 + Math.random() * 30, 0.08, 0.12, 110)),
  vratit: () => ton(520, 0.09, 0.05, 330),
  tuk: i => { burst(0.09, 'bandpass', 1100 + i * 250, 0.4, 2.5); ton(190 + i * 40, 0.12, 0.28, 90); setTimeout(() => ton(1400 + i * 300, 0.12, 0.03, 1100), 15); },
  zablesk: () => { burst(0.7, 'highpass', 2500, 0.09); [659, 988, 1319].forEach((f, i) => setTimeout(() => ton(f, 0.6, 0.07), i * 60)); },
  objav: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => setTimeout(() => ton(f, 0.5, 0.08), i * 95)); burst(1.1, 'highpass', 3500, 0.05); },
  recept: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => ton(f, 0.35, 0.07), i * 90)),
  drzanie: k => { ton(260 + 360 * k, 0.07, 0.04, 300 + 400 * k); burst(0.05, 'bandpass', 900 + 900 * k, 0.07, 2); },   // tukanie pri vyrobe (k = 0..1)
};

// ---------- Dielna predkov (src/dielna.js): hukot lavy, stavidlo, liatie, buchar ----------
let lavaG = null, dalsiaLava = 0;
export function lavaHukot(sila) {                    // volat kazdy snimok; sila 0..1 podla vzdialenosti
  if (!ctx) return;
  const n = ctx.currentTime;
  if (!lavaG) {
    if (!sila) return;
    lavaG = ctx.createGain(); lavaG.gain.value = 0;
    smycka().connect(filter('lowpass', 150)).connect(lavaG).connect(bProstredie);
  }
  lavaG.gain.setTargetAtTime(sila * 0.22, n, 0.4);
  if (sila > 0.1 && n > dalsiaLava) {                // hlboke bublanie lavy
    const f = 55 + Math.random() * 70;
    ton(f, 0.16, 0.09 * sila, f * 1.7);
    dalsiaLava = n + 0.15 + Math.random() * 0.7;
  }
}

// ---------- fakla: sycive horenie (hukot plamena) + praskanie; sila 0..1 (vola fakla.js kazdy snimok) ----------
let faklaG = null, faklaF = null, dalsiPrask = 0;
export function fakla(sila) {
  if (!ctx) return;
  const n = ctx.currentTime;
  if (!faklaG) {
    if (!sila) return;
    faklaG = ctx.createGain(); faklaG.gain.value = 0;
    faklaF = filter('bandpass', 480, 0.7);
    smycka().connect(faklaF).connect(faklaG).connect(bProstredie);
  }
  faklaG.gain.setTargetAtTime(sila * (0.02 + Math.random() * 0.022), n, 0.07);      // nepravidelne "fuci"
  faklaF.frequency.setTargetAtTime(380 + Math.random() * 260, n, 0.12);
  if (sila > 0.02 && n > dalsiPrask) {
    burst(0.012 + Math.random() * 0.03, 'highpass', 2200 + Math.random() * 3800, sila * (0.025 + Math.random() * 0.07));
    if (Math.random() < 0.1) burst(0.07, 'bandpass', 700 + Math.random() * 400, sila * 0.1, 2.5);
    dalsiPrask = n + Math.random() * Math.random() * 0.4;
  }
}
// poklad: trojhlasne zacinkanie (cenna vec v truhle, mapa, kluc)
zvuky.poklad = () => { [1319, 1760, 2349].forEach((f, i) => setTimeout(() => { ton(f, 0.5, 0.09, f * 1.01); burst(0.12, 'highpass', 6000, 0.05); }, i * 110)); };
zvuky.faklaZapal = () => { burst(0.55, 'lowpass', 900, 0.22); burst(0.3, 'bandpass', 1900, 0.07, 0.6); };
zvuky.faklaZhasne = () => { burst(0.7, 'highpass', 3000, 0.12); burst(0.35, 'bandpass', 800, 0.1, 0.8); };
