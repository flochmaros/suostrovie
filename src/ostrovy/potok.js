// Potoky na rucnych ostrovoch: tecuca voda (shader) + kamene po brehoch. Pouziva zahrada.js a dzungla_predkov.js.
import { uCas, uNoc } from '../ocean.js';
import { kamenGeo } from './pomoc.js';

// Tecuca voda: uv.y = vzdialenost v metroch po smere toku (rastie dolu / po prude), uv.x = 0..1 napriec.
// Pruhy sa posuvaju s casom hry (uCas z ocean.js), v noci stmavnu.
export function tokMaterial(T, { farba, svetla, rychlost, hustota, alfa, koniec = 1e6 }) {
  const m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: T.DoubleSide, depthWrite: false });
  m.onBeforeCompile = sh => {
    sh.uniforms.uCas = uCas; sh.uniforms.uNoc = uNoc;
    sh.uniforms.uFarba = { value: new T.Color(farba) }; sh.uniforms.uSvetla = { value: new T.Color(svetla) };
    sh.uniforms.uRych = { value: rychlost }; sh.uniforms.uHust = { value: hustota }; sh.uniforms.uAlfa = { value: alfa }; sh.uniforms.uKoniec = { value: koniec };
    sh.vertexShader = 'varying vec2 vTuv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTuv = uv;');
    sh.fragmentShader = `varying vec2 vTuv; uniform float uCas, uNoc, uRych, uHust, uAlfa, uKoniec; uniform vec3 uFarba, uSvetla;
      float th(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ts(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(th(i), th(i + vec2(1, 0)), f.x), mix(th(i + vec2(0, 1)), th(i + 1.0), f.x), f.y); }
    ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float tk = uCas * uRych;
      float a = ts(vec2(vTuv.x * 7.0, (vTuv.y - tk) * uHust));
      float b = ts(vec2(vTuv.x * 15.0 + 3.0, (vTuv.y - tk * 1.7) * uHust * 2.1));
      float n = a * 0.6 + b * 0.4;
      float okraj = smoothstep(0.2 + 0.16 * ts(vec2(vTuv.x > 0.5 ? 9.0 : 2.0, vTuv.y * 0.7)), 0.46, abs(vTuv.x - 0.5));   // breh nie je rovna ciara
      vec3 c = mix(uFarba, uSvetla, smoothstep(0.45, 0.8, n));
      diffuseColor.rgb = c * (1.0 - 0.7 * uNoc);
      diffuseColor.a = uAlfa * (0.7 + 0.3 * n) * (1.0 - okraj) * smoothstep(0.0, 9.0, uKoniec - vTuv.y);   // pri usti sa strati v mori`);
  };
  return m;
}

// potok po bodoch [x, z] (krok ~2 m, zhora dolu): pas vody nad dnom koryta (breh ho oreze) + kamene po oboch brehoch; vrati objekty do sceny
export function potokSKamenmi(T, P, body, { sirka = 4.6, breh = 1.55, rozptyl = 0.75, dy = 0.3, r }) {
  const poz = [], ind = [], uvs = [], kamene = []; let y = 1e9, dlzka = 0;
  body.forEach(([x, z], i) => {
    const [ax, az] = body[Math.max(0, i - 1)], [bx, bz] = body[Math.min(body.length - 1, i + 1)];
    const l = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / l, uz = (bz - az) / l;
    y = Math.min(y, P.vyska(x, z) + dy);                       // hladina nikdy nestupa
    if (i) dlzka += Math.hypot(x - body[i - 1][0], z - body[i - 1][1]);
    poz.push(x - uz * sirka / 2, y, z + ux * sirka / 2, x + uz * sirka / 2, y, z - ux * sirka / 2); uvs.push(0, dlzka, 1, dlzka);
    if (i) ind.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      if (r() < 0.3) continue;
      const o = s * (breh + r() * rozptyl), p = (r() - 0.5) * 2, q = 0.14 + r() * r() * 0.55, kx = x - uz * o + ux * p, kz = z + ux * o + uz * p;
      kamene.push([kx, P.vyska(kx, kz) + q * 0.2, kz, q]);
    }
    if (r() < 0.16) { const o = (r() - 0.5) * breh; kamene.push([x + o, P.vyska(x + o, z) + 0.2, z, 0.25 + r() * 0.25]); }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(poz, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(ind); g.computeVertexNormals();
  const voda = new T.Mesh(g, tokMaterial(T, { farba: 0x2c8a99, svetla: 0x9fdce0, rychlost: 1.6, hustota: 0.7, alfa: 0.85, koniec: dlzka })); voda.castShadow = false;
  const im = new T.InstancedMesh(kamenGeo(T, 33, 1, 1), P.mat(0xffffff, { flatShading: true }), kamene.length), d = new T.Object3D(), c = new T.Color(), F = [0x8f8a80, 0x7c8a70, 0x9a948a, 0x77736a];
  kamene.forEach(([kx, ky, kz, q], i) => { d.position.set(kx, ky, kz); d.rotation.set(r() * 0.3, r() * 6, r() * 0.3); d.scale.set(q * 1.35, q * 0.8, q); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.setHex(F[Math.floor(r() * 4)]).multiplyScalar(0.85 + r() * 0.3)); });
  im.castShadow = im.receiveShadow = true;
  return [voda, im];
}
