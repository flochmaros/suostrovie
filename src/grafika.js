// Grafika: renderer, obloha, svetla, tiene, post-processing (bloom).
// Kazdy snimok kreslime 2x:
//   1) svet BEZ vody do textury (farba + hlbka) -> voda z nej vie, co je pod nou (lom svetla, hlbka, pena pri brehu)
//   2) cely svet aj s vodou na obrazovku cez EffectComposer (bloom + tone mapping)
// Vrstva 1 = veci, ktore v kroku 1 nechceme (voda, brazda, castice).
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { bodG, M, KVALITY, spravujSvetla, BEZ_OPTIM } from './vykon.js';
import { uPresvit } from './svet/presvit.js';

export const VRSTVA_VODA = 1;
export const SLNKO = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(58), THREE.MathUtils.degToRad(150));
export const FARBA_HMLY = new THREE.Color(0x9fd6ea);

export function vytvorGrafiku() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;                // statistiky za cely snimok (dev rezim), nuluje sa vo vykresli()           // tiene pocitame raz za snimok (nie pri kazdom kresleni)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.7;
  document.body.appendChild(renderer.domElement);

  const scena = new THREE.Scene();
  scena.fog = new THREE.Fog(FARBA_HMLY, 300, 1400);
  const kamera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.2, 20000);
  kamera.layers.enable(VRSTVA_VODA);

  // obloha (fyzikalny model atmosfery z three.js)
  const obloha = new Sky();
  obloha.scale.setScalar(15000);
  const u = obloha.material.uniforms;
  u.turbidity.value = 2.2; u.rayleigh.value = 1.8; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.85;
  u.sunPosition.value.copy(SLNKO);
  // odrazy pre materialy: obloha prevedena na "prostredie"
  const pmrem = new THREE.PMREMGenerator(renderer);
  const sc = new THREE.Scene(); sc.add(obloha);
  let envCiel = pmrem.fromScene(sc);
  scena.environment = envCiel.texture;
  scena.add(obloha);
  // prepocet prostredia (odrazov) z aktualnej oblohy; vola ho pocasie.js zriedka (denny cyklus)
  function obnovProstredie() {
    const poz = obloha.position.clone();
    obloha.position.set(0, 0, 0);
    sc.add(obloha);                                 // sky nesmie byt naraz v dvoch scenach
    const novy = pmrem.fromScene(sc);
    scena.add(obloha);
    obloha.position.copy(poz);
    scena.environment = novy.texture;
    envCiel.dispose();
    envCiel = novy;
  }

  const hemi = new THREE.HemisphereLight(0xa8d8ff, 0xc9a86a, 0.7);
  scena.add(hemi);
  const slnko = new THREE.DirectionalLight(0xffe6c0, 3.2);
  slnko.castShadow = true;
  slnko.shadow.mapSize.set(4096, 4096);
  const S = 75;
  Object.assign(slnko.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 500 });
  slnko.shadow.bias = -0.0004;
  slnko.shadow.normalBias = 0.04;
  scena.add(slnko, slnko.target);

  // aktualne nastavenie kvality (nastavKvalitu) + prepinace casti na meranie (vyp)
  const K = { bloomMierka: 1, bloomZap: true, podvod: 2, tienKazdy: 1, svetla: 99, pomer: 1.25, luce: 1, presvit: 1 };
  const vyp = {};
  let cisloSnimky = 0;
  // textura sveta bez vody (polovicne rozlisenie staci)
  const velkost = new THREE.Vector2();
  renderer.getDrawingBufferSize(velkost);
  const podvod = new THREE.WebGLRenderTarget(velkost.x / 2, velkost.y / 2, {
    type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(velkost.x / 2, velkost.y / 2),
  });

  const ciel = new THREE.WebGLRenderTarget(velkost.x, velkost.y, { type: THREE.HalfFloatType, samples: 4 });
  // luce slnka: jeden prechod v 1/4 rozliseni (rozmazanie jasnej oblohy od slnka von; co ma hlbku, lúč zatieni)
  const luce = new THREE.WebGLRenderTarget(velkost.x / 4, velkost.y / 4, { type: THREE.HalfFloatType, depthBuffer: false });
  const luceQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: {
      tHlbka: { value: podvod.depthTexture }, uSlnko: { value: new THREE.Vector2() }, uHorizont: { value: new THREE.Vector3() },
      uFarba: { value: new THREE.Color() }, uPomer: { value: 1 },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tHlbka; uniform vec2 uSlnko; uniform vec3 uHorizont, uFarba; uniform float uPomer; varying vec2 vUv;
      // 1 = volna obloha blizko slnka. Pod vodou a za koncom dna je tiez hlbka 1, preto aj test obzoru.
      float obloha(vec2 uv) {
        float nadObzorom = step(0.0, dot(uHorizont, vec3(uv * 2.0 - 1.0, 1.0)));
        vec2 d = (uv - uSlnko) * vec2(uPomer, 1.0);
        return step(0.9999, texture2D(tHlbka, uv).r) * nadObzorom * exp(-dot(d, d) * 160.0);      // uzky zdroj = zretelnejsie pasy medzi stromami
      }
      void main() {
        const int N = 28;
        vec2 krok = (uSlnko - vUv) / float(N);
        float sum = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));   // jemny sum proti pruhom
        float s = 0.0;
        for (int i = 0; i < N; i++) {
          s += obloha(vUv + krok * (float(i) + sum));
        }
        vec2 d = (vUv - uSlnko) * vec2(uPomer, 1.0);
        float utlm = 1.0 - smoothstep(0.15, 1.1, length(d));
        // na samotnej oblohe slabsie (uz je jasna), luce maju byt vidno hlavne popred stromy a skaly
        float naOblohe = 1.0 - 0.6 * step(0.9999, texture2D(tHlbka, vUv).r) * step(0.0, dot(uHorizont, vec3(vUv * 2.0 - 1.0, 1.0)));
        gl_FragColor = vec4(uFarba * min(1.0, s / float(N) * 5.0) * utlm * naOblohe, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  }));
  const _sl = new THREE.Vector3(), _pred = new THREE.Vector3();
  // sila lucov 0..1 a poloha slnka na obrazovke; 0 = prechod sa vobec nekresli
  function silaLucov() {
    if (!K.luce || vyp.luce || vyp.voda) return 0;                     // hlbka je z prechodu bez vody
    if (scena.fog.near < 1) return 0;                                  // kamera pod vodou (main.js zahusti hmlu)
    const s = obloha.material.uniforms.sunPosition.value;              // skutocne slnko (SLNKO ma orezane y a v noci je to mesiac)
    const pred = _pred.setFromMatrixColumn(kamera.matrixWorld, 2).negate().dot(s);
    const hs = THREE.MathUtils.smoothstep;
    let sila = hs(pred, 0.15, 0.5) * hs(s.y, -0.01, 0.07) * (1 - 0.6 * hs(s.y, 0.2, 0.75));
    sila *= Math.min(1, slnko.intensity / 3.2 * 1.4) ** 2;             // noc, dazd, zatiahnute
    if (sila <= 0.01) return 0;
    _sl.copy(kamera.position).addScaledVector(s, 1000).project(kamera);
    sila *= 1 - hs(Math.max(Math.abs(_sl.x), Math.abs(_sl.y)), 1.0, 1.7);
    return sila > 0.01 ? sila : 0;
  }
  function kresliLuce() {
    const sila = silaLucov();
    grad.uniforms.uLuce.value = sila * 0.7;
    if (!sila) return;
    const q = luceQuad.material.uniforms, p = kamera.projectionMatrix.elements, m = kamera.matrixWorld.elements;
    q.uSlnko.value.set(_sl.x * 0.5 + 0.5, _sl.y * 0.5 + 0.5);
    q.uHorizont.value.set(m[1] / p[0], m[5] / p[5], -m[9]);            // y smeru luca vo svete = dot(uHorizont, (ndc, 1))
    q.uFarba.value.copy(slnko.color);
    q.uPomer.value = kamera.aspect;
    renderer.setRenderTarget(luce);
    luceQuad.render(renderer);
    renderer.setRenderTarget(null);
  }
  const composer = new EffectComposer(renderer, ciel);
  const renderPass = new RenderPass(scena, kamera);
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(velkost.clone(), 0.4, 0.45, 2.2);   // makka ziara odleskov a svietiacich veci (jas > 2.2)
  // ochrana: prilis jasny pixel (napr. zablesk svetla tesne pri postave) prekroci HalfFloat -> nekonecno,
  // rozmazanie z neho urobi NaN a bloom zacierni celu obrazovku. Jas pre bloom preto orezeme a NaN zahodime.
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace(
    'vec4 texel = texture2D( tDiffuse, vUv );',
    'vec4 texel = clamp( texture2D( tDiffuse, vUv ), 0.0, 40.0 ); if ( any( isnan( texel ) ) ) texel = vec4( 0.0 );');
  bloom.materialHighPassFilter.needsUpdate = true;
  // bloom v zmensenom rozliseni (kvalita.bloom 0.5 = polovica): rozmazana ziara to nepozna
  const bloomSetSize = bloom.setSize.bind(bloom);
  bloom.setSize = (w, h) => bloomSetSize(Math.max(1, Math.round(w * K.bloomMierka)), Math.max(1, Math.round(h * K.bloomMierka)));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // farebne ladenie (po tone mappingu): sytost, kontrast, tiene do modra / svetla do tepla, vignetacia
  const uNocGrad = { value: 0 };   // 0 den .. 1 noc (nastavuje pocasie.js)
  const grad = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uNoc: uNocGrad, tLuce: { value: null }, uLuce: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse, tLuce; uniform float uNoc, uLuce; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
        // noc: oko v tme nevidi farby (len modrosive odtiene), jasne svetla (ohen, plankton) si farbu nechaju
        // teple pixely (osvietene ohnom / faklou) ostanu teple aj v noci
        float teplo = smoothstep(0.015, 0.1, c.r - c.b);
        float sytost = mix(1.3, mix(0.28, 1.15, max(smoothstep(0.35, 0.8, l), teplo)), uNoc);
        c.rgb = mix(vec3(l), c.rgb, sytost);
        c.rgb = mix(c.rgb, c.rgb * vec3(0.72, 0.88, 1.25), uNoc * (1.0 - smoothstep(0.4, 0.9, l)) * (1.0 - teplo));
        c.rgb = (c.rgb - 0.5) * 1.1 + 0.5;
        c.rgb *= mix(vec3(0.96, 0.99, 1.05), vec3(1.05, 1.0, 0.94), smoothstep(0.25, 0.85, l));
        if (uLuce > 0.0) c.rgb = 1.0 - (1.0 - clamp(c.rgb, 0.0, 1.0)) * (1.0 - clamp(texture2D(tLuce, vUv).rgb * uLuce, 0.0, 1.0));   // screen
        vec2 d = vUv - 0.5;
        c.rgb *= 1.0 - dot(d, d) * (0.5 + 0.7 * uNoc);
        gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a);
      }`,
  });
  composer.addPass(grad);   // ShaderPass si uniformy kopiruje -> uNocGrad ukazuje na jeho kopiu
  grad.uniforms.tLuce.value = luce.texture;       // textura az po vytvoreni (klonovanie uniformov)
  // strach (strach.js): rozmazane okraje, odfarbenie, tmava vinetacia, zrnenie, pulz s tlkotom srdca.
  // Pri strachu 0 je prechod vypnuty (enabled = false), takze nic nemeni a nic nestoji.
  const strachPass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uStrach: { value: 0 }, uPulz: { value: 0 }, uCas: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uStrach, uPulz, uCas; varying vec2 vUv;
      void main() {
        float s = uStrach, p = uPulz * s;
        vec2 uv = 0.5 + (vUv - 0.5) * (1.0 - 0.012 * p);          // jemne "nadychnutie" obrazu pri udere srdca
        vec2 d = uv - 0.5;
        float r = length(d);
        float okraj = smoothstep(0.18, 0.7, r);
        // rozmazanie okrajov smerom do stredu (6 vzoriek, v strede obrazu nulove)
        vec2 krok = d * okraj * (0.022 * s + 0.012 * p);
        vec3 c = vec3(0.0);
        for (int i = 0; i < 6; i++) c += texture2D(tDiffuse, uv - krok * (float(i) / 5.0)).rgb;
        c /= 6.0;
        // odfarbenie (teple svetla, napr. ohen, si kus farby nechaju) a trochu chladnejsi ton
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        float teple = smoothstep(0.1, 0.4, c.r - c.b) * smoothstep(0.35, 0.8, l);
        c = mix(c, vec3(l), s * 0.62 * (1.0 - 0.7 * teple));
        c *= mix(vec3(1.0), vec3(0.9, 0.98, 1.05), s);
        // vinetacia: cim vacsi strach, tym uzsie "tunelove" videnie
        float v = smoothstep(0.74 - 0.48 * s - 0.05 * p, 0.86 - 0.17 * s, r);
        c *= 1.0 - v * min(1.0, s * 1.25) * 0.9;
        c *= 1.0 - 0.07 * p;
        // zrnenie (meni sa 24x za sekundu, viac ho vidno v tmavych miestach)
        vec3 h = fract(vec3(gl_FragCoord.xyx + floor(uCas * 24.0) * 37.0) * 0.1031);
        h += dot(h, h.yzx + 33.33);
        float zrno = fract((h.x + h.y) * h.z) - 0.5;
        c += zrno * s * 0.085 * (1.0 - 0.6 * l);
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`,
  });
  strachPass.enabled = false;
  composer.addPass(strachPass);

  const uObrazovka = { value: velkost.clone() };

  // styl = false: zmeni len rozlisenie platna, nie jeho velkost na stranke (zaber pre hra.foto)
  function zmenVelkost(w = innerWidth, h = innerHeight, styl = true) {
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    renderer.setSize(w, h, styl);
    renderer.getDrawingBufferSize(velkost);
    // composer si pamata vlastny pixelRatio z vytvorenia (1.25) -> po zmene kvality by kreslil v inom rozliseni
    // nez textura pre vodu a voda by citala "svet pod sebou" posunuty (biele duchy postavy/listov na vode)
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    podvod.setSize(Math.round(velkost.x / K.podvod), Math.round(velkost.y / K.podvod));
    luce.setSize(Math.max(1, Math.round(velkost.x / 4)), Math.max(1, Math.round(velkost.y / 4)));
    uObrazovka.value.copy(velkost);
  }

  // kvalita: 'nizka' | 'stredna' | 'vysoka' (vykon.js KVALITY)
  function nastavKvalitu(meno, bloomPovoleny = true) {
    if (BEZ_OPTIM) meno = 'povodna';
    const q = KVALITY[meno]; if (!q) return;
    K.meno = meno;
    K.pomer = q.pomer; K.podvod = q.podvod; K.tienKazdy = q.tienKazdy; K.svetla = q.svetla;
    K.luce = q.luce; K.presvit = q.presvit; uPresvit.value = vyp.presvit ? 0 : q.presvit;
    K.bloomMierka = q.bloom || 1; K.bloomZap = q.bloom > 0 && bloomPovoleny;
    bloom.enabled = K.bloomZap && !vyp.bloom;
    renderer.setPixelRatio(Math.min(devicePixelRatio, q.pomer));
    if (slnko.shadow.mapSize.x !== q.tien) {
      slnko.shadow.mapSize.set(q.tien, q.tien);
      slnko.shadow.map?.dispose(); slnko.shadow.map = null;     // vytvori sa nova pri dalsom kresleni
    }
    krokTiena = (2 * S) / q.tien;
    slnko.shadow.normalBias = Math.max(0.04, krokTiena * 1.6);
    const typ = q.tienPcfSoft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (renderer.shadowMap.type !== typ) {
      renderer.shadowMap.type = typ;
      scena.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    }
    ciel.samples = q.msaa;
    zmenVelkost();
    composer.reset(ciel);                          // MSAA zmena: render targety sa vytvoria nanovo
    composer.setSize(innerWidth, innerHeight);
    K.priZmene?.(q);                               // main.js: dohlad vegetacie
  }
  addEventListener('resize', () => zmenVelkost());

  let krokTiena = (2 * S) / 4096;
  return {
    uNocGrad: grad.uniforms.uNoc,
    renderer, scena, kamera, slnko,
    obloha, hemi, obnovProstredie, bloom,
    podvod, uObrazovka, strachPass, composer, K, vyp, nastavKvalitu,
    // strach 0..1, pulz 0..1 (uder srdca); vola main.js kazdy snimok
    nastavStrachObrazu(strach, pulz = 0) {
      strachPass.enabled = strach > 0.003;
      if (!strachPass.enabled) return;
      strachPass.uniforms.uStrach.value = Math.min(1, strach);
      strachPass.uniforms.uPulz.value = pulz;
      strachPass.uniforms.uCas.value = (performance.now() / 1000) % 100;
    },
    // slnko a tiene idu za hracom (po celych pixeloch tiena, aby tiene neblikali)
    sledujSlnkom(stred) {
      const x = Math.round(stred.x / krokTiena) * krokTiena, z = Math.round(stred.z / krokTiena) * krokTiena;
      slnko.target.position.set(x, stred.y, z);
      slnko.position.set(x, stred.y, z).addScaledVector(SLNKO, 250);
    },
    // kreslenie snimky: tiene -> svet bez vody (textura pre vodu) -> svet s vodou + bloom + farby (composer)
    // bodG = meranie casu prechodov (len pri hra.vykon('meraj'))
    vykresli() {
      renderer.info.reset();
      cisloSnimky++;
      spravujSvetla(scena, kamera, vyp.svetla ? 99 : K.svetla);
      scena.updateMatrixWorld();                    // raz za snimok (nie v kazdom render volani)
      const auto = scena.matrixWorldAutoUpdate; scena.matrixWorldAutoUpdate = false;
      bodG('priprava');
      // mapa tienov sa prekresli v prvom render volani (svet bez vody); pri nizkej kvalite len kazdy 2. snimok
      renderer.shadowMap.enabled = !vyp.tiene;
      renderer.shadowMap.needsUpdate = cisloSnimky % K.tienKazdy === 0 || M.zap;
      if (!vyp.voda) {
        kamera.layers.disable(VRSTVA_VODA);
        renderer.setRenderTarget(podvod);
        renderer.render(scena, kamera);
        kamera.layers.enable(VRSTVA_VODA);
        renderer.setRenderTarget(null);
      }
      bodG('tiene+svetBezVody');
      kresliLuce();
      bodG('luce');
      composer.render();
      bodG('svetSVodou+post');
      scena.matrixWorldAutoUpdate = auto;
    },
    // snimka na poziadanie (hra.foto): pevne rozlisenie, nezavisle od panelu a requestAnimationFrame; vrati JPEG (data URL).
    // Platno sa musi precitat hned po kresleni (v tej istej ulohe), inak je uz prazdne.
    zaber(w, h, kvalita = 0.86) {
      const pomer = renderer.getPixelRatio(), tienKazdy = K.tienKazdy;
      renderer.setPixelRatio(1); K.tienKazdy = 1;
      try {
        zmenVelkost(w, h, false);
        this.vykresli();
        return renderer.domElement.toDataURL('image/jpeg', kvalita);
      } finally {
        K.tienKazdy = tienKazdy; renderer.setPixelRatio(pomer);
        zmenVelkost();
      }
    },
  };
}
