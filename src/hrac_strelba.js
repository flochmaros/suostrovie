// Postava s prakom a lukom: zbran sa pri miereni postavi pred tvar v smere strely a obe ruky sa k nej
// "dotiahnu" vypoctom (IK s dvoma kostami: rameno + predlaktie) - lava drzi uchop, prava taha tetivu.
import * as THREE from 'three';
import { NAB } from './obsah/modely_strelnych.js';

const V3 = THREE.Vector3, DOLE = new V3(0, -1, 0), HORE = new V3(0, 1, 0);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qp = new THREE.Quaternion(), mt = new THREE.Matrix4();
const T = new V3(), P = new V3(), U = new V3(), F = new V3();
const hl = x => x * x * (3 - 2 * x), fz = (k, a, b) => THREE.MathUtils.clamp((k - a) / (b - a), 0, 1);

// postoj pri nabijani prachovej zbrane (laditelne z konzoly: hra.strely().lad):
//  drz = kde lava ruka drzi zbran (dopredu, doprava, hore od pasu), d = smer ustia hlavne (dopredu, doprava, hore)
export const LAD = {
  musketa: { drz: [0.3, -0.06, 0.0], d: [0.45, 0.12, 0.72] },
  pistol: { drz: [0.3, -0.04, 0.02], d: [0.45, 0.2, 0.75] },
};
const BUTT = new V3(0, -0.075, 0.515);                       // stred pazby muskety v suradniciach zbrane

// natoci rameno a laket tak, aby dlan skoncila v bode `ciel` (svet); `pol` = kam ma trcat laket
function ruka(rameno, laket, ciel, pol, vaha) {
  const rodic = rameno.parent;
  rodic.getWorldQuaternion(qp).invert();
  rodic.worldToLocal(T.copy(ciel)).sub(rameno.position);
  const a = laket.position.length(), b = 0.31;
  const d = THREE.MathUtils.clamp(T.length(), 0.09, a + b - 0.002);
  T.normalize();
  P.copy(pol).applyQuaternion(qp);
  P.addScaledVector(T, -P.dot(T)).normalize();
  const uhol = Math.acos(THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  U.copy(T).multiplyScalar(Math.cos(uhol)).addScaledVector(P, Math.sin(uhol));
  F.copy(T).multiplyScalar(d).addScaledVector(U, -a).normalize();
  q1.setFromUnitVectors(DOLE, U);
  q2.setFromUnitVectors(DOLE, F.applyQuaternion(qp.copy(q1).invert()));
  rameno.quaternion.slerp(q1, vaha);
  laket.quaternion.slerp(q2, vaha);
}

export function vytvorStrelbuPostavy(model, J) {
  let vaha = 0, popusti = -1, cas = 0;
  const smer = new V3(0, 0, -1), prava = new V3(), hore = new V3(), kotva = new V3(), uchop = new V3(), rameno = new V3(), ciel = new V3(), pol = new V3();
  let druh = null;
  const zLok = { pos: new V3(), q: new THREE.Quaternion() }, uchopL = new V3(), eul = new THREE.Euler(), q3 = new THREE.Quaternion();
  const ciel0 = new V3(), ciel1 = new V3(), ciel2 = new V3(), ustieP = new V3(), osZ = new V3(), oso = new V3(), bodM1 = new V3(), bodM2 = new V3(), bodR = new V3(), bodK = new V3(), bodK2 = new V3();

  return {
    vystrel() { popusti = 0; },
    // aktivna = postava prave drzi zbran v streleckom postoji
    get aktivna() { return vaha > 0.02; },
    // pred beznym tlmenim klbov: osi, ktore bezne animacie nenastavuju, vratit na nulu
    priprav() {
      if (!vaha) return;
      J.rL.rotation.y = J.rP.rotation.y = 0;
      J.lL.rotation.y = J.lL.rotation.z = J.lP.rotation.y = J.lP.rotation.z = 0;
    },
    // upravi cielovu pozu tela (trup bokom, hlava k cielu, rozkrocenie); vrati true ak sa striela / nabija
    poza(t, m, stoji, pr) {
      const nabija = !!pr?.bezi;
      if (!(m?.zbran || popusti >= 0 || nabija)) return false;
      const luk = druh === 'luk', fuk = druh === 'fukacka', gun = druh === 'pistol' || druh === 'musketa', mus = druh === 'musketa', y = THREE.MathUtils.clamp(smer.y, -0.6, 0.75);
      if (nabija) {                                                  // nabijanie: trup mierne bokom, hlava sklonena k zbrani
        Object.assign(t, { chy: -0.3, chx: 0.08, hy: 0.22, hx: 0.4 });
        if (stoji) Object.assign(t, { sL: 0.22, kL: -0.15, sP: -0.2, kP: -0.1, ty: 0.94 });
        return true;
      }
      Object.assign(t, { chy: luk ? -0.95 : fuk ? -0.3 : mus ? -0.72 : gun ? -0.38 : -0.55, chx: y * 0.22, hy: luk ? 0.8 : fuk ? 0.22 : mus ? 0.58 : gun ? 0.3 : 0.48, hx: y * 0.45 + (mus ? 0.1 : 0) });   // mušketa: telo bokom, hlava otocena k mieridlam
      if (stoji) Object.assign(t, { sL: 0.28, kL: -0.18, sP: -0.24, kP: -0.12, ty: 0.93 });
      return true;
    },
    // po natoceni klbov: postavi zbran a dotiahne k nej ruky. zbran = Group v ruke (alebo null), pokoj = natocenie pri noseni,
    // pr = stav prachovej zbrane { bezi, k, nabite, pad } (aj ked sa nemieri)
    uprav(dt, zbran, predmet, m, povolene, pr) {
      cas += dt;
      if (popusti >= 0 && (popusti += dt) > 0.5) popusti = -1;
      if (!zbran || !povolene) popusti = -1;
      druh = predmet?.strelna?.druh ?? druh;
      const luk = druh === 'luk', fuk = druh === 'fukacka', gun = druh === 'pistol' || druh === 'musketa', mus = druh === 'musketa';
      const nabija = !!pr?.bezi && gun && !m?.zbran;
      const chce = !!zbran && povolene && !!(m?.zbran || popusti >= 0 || nabija);
      vaha = THREE.MathUtils.damp(vaha, chce ? 1 : 0, 14, dt);
      if (vaha < 0.02) vaha = 0;
      // hlava sa pri mušketie nakloni k pazbe (lice na pazbe)
      J.hlava.rotation.z = THREE.MathUtils.damp(J.hlava.rotation.z, mus && chce && !nabija ? -0.2 : 0, 12, dt);
      if (!zbran) return;
      let k = m ? m.nab : 0;
      if (popusti >= 0 && popusti < 0.25 && !(m?.nab > 0)) k = Math.sin(popusti * 95) * 0.07 * (1 - popusti / 0.25);   // tetiva dokmitava
      if (gun) zbran.userData.natiahni(pr?.bezi ? pr.k : 0, pr?.nabite ? 'nabite' : null, pr?.pad ?? null);
      else zbran.userData.natiahni(k, m?.sip ?? null);
      if (!chce && !vaha) {                                  // nosenie v pravej ruke
        if (zbran.parent !== J.drziak) {
          J.drziak.add(zbran); zbran.rotation.set(...predmet.pokoj);
          if (gun) zbran.position.copy(zbran.userData.tah()).applyEuler(zbran.rotation).negate();   // zapastie zbrane je v dlani, nie jej stred
          else zbran.position.set(0, 0, 0);
        }
        return;
      }
      model.updateWorldMatrix(true, true);
      if (chce) {                                            // cielova poloha zbrane (suradnice modelu) sa pamata, aby sa dala plynulo schovat
        if (nabija) pozaNabijania(zbran, pr, predmet); else pozaMierenia(zbran, m, predmet, luk, fuk, gun, mus);
        model.getWorldQuaternion(qp).invert();
        zbran.position.copy(model.worldToLocal(ciel.copy(uchop)));
        zbran.quaternion.copy(qp).multiply(q1);
        zLok.pos.copy(zbran.position); zLok.q.copy(zbran.quaternion);
      }
      if (zbran.parent !== model) model.add(zbran);
      if (vaha < 1) {                                        // prechod nosenie <-> zbran: zmiesanie s polohou v ruke
        J.drziak.updateWorldMatrix(true, false);
        J.drziak.getWorldQuaternion(q2).multiply(q3.setFromEuler(eul.set(...predmet.pokoj)));
        J.drziak.getWorldPosition(ciel);
        if (gun) ciel.addScaledVector(T.copy(zbran.userData.tah()).applyQuaternion(q2), -1);
        model.worldToLocal(ciel);
        model.getWorldQuaternion(qp).invert();
        q2.premultiply(qp);
        const w = hl(vaha);
        zbran.position.copy(ciel).lerp(zLok.pos, w);
        zbran.quaternion.copy(q2).slerp(zLok.q, w);
      } else { zbran.position.copy(zLok.pos); zbran.quaternion.copy(zLok.q); }
      zbran.updateWorldMatrix(false, true);
      // ruky: lava drzi zbran vpredu, prava podla situacie
      const op = zbran.userData.opora;
      if (nabija) {
        zbran.localToWorld(ciel.copy(op.nab));
        ruka(J.rL, J.lL, ciel, pol.copy(HORE).negate().addScaledVector(prava, -0.7), vaha);
        pravaPriNabijani(zbran, pr, ciel);
        ruka(J.rP, J.lP, ciel, pol.copy(prava).addScaledVector(HORE, -0.4).addScaledVector(smer, 0.35), vaha);
        return;
      }
      if (gun && op) zbran.localToWorld(ciel.copy(op.mier));
      else ciel.copy(uchopL);
      ruka(J.rL, J.lL, ciel, pol.copy(HORE).negate().addScaledVector(prava, -0.7), vaha);
      zbran.localToWorld(ciel.copy(zbran.userData.tah()));
      if (!gun && popusti >= 0 && popusti < 0.4 && !(m?.nab > 0)) ciel.copy(kotva).addScaledVector(smer, -0.11).addScaledVector(prava, 0.05);   // ruka po vypusteni odskoci dozadu
      ruka(J.rP, J.lP, ciel, pol.copy(prava).addScaledVector(smer, -0.5).addScaledVector(HORE, -0.15), vaha);
    },
  };

  // ---------- poloha zbrane pri miereni: nastavi uchop (svet) a q1 (svet) ----------
  function pozaMierenia(zbran, m, predmet, luk, fuk, gun, mus) {
    if (m) smer.copy(m.smer);
    const tras = (m?.tras ?? 0) * 0.008;
    prava.crossVectors(smer, HORE).normalize();
    hore.crossVectors(prava, smer);
    // kotva = bod pri brade, kam sa dotahuje tetiva / lozko praku
    J.hlava.getWorldPosition(kotva).addScaledVector(HORE, 0.075).addScaledVector(prava, 0.1).addScaledVector(smer, 0.09);
    uchop.copy(kotva).addScaledVector(smer, luk ? 0.47 : fuk ? 0.33 : gun ? 0.5 : 0.37).addScaledVector(hore, luk ? -0.012 : fuk ? -0.03 : mus ? -0.05 : gun ? -0.07 : -0.2);   // fukacka: ustie trubice pri brade
    uchop.addScaledVector(hore, Math.sin(cas * 41) * tras).addScaledVector(prava, Math.sin(cas * 33) * tras);
    let rasR = 0;
    if (gun && popusti >= 0 && popusti < 0.4) {            // spatny ras: zbran skoci dozadu a hore, hlaven sa zdvihne
      const r = Math.exp(-popusti * 11);
      uchop.addScaledVector(smer, -(mus ? 0.16 : 0.11) * r).addScaledVector(hore, (mus ? 0.035 : 0.05) * r);
      rasR = (mus ? 0.1 : 0.17) * r;
    }
    J.rL.getWorldPosition(rameno);
    if (!mus && uchop.distanceTo(rameno) > 0.6) uchop.sub(rameno).setLength(0.6).add(rameno);
    // zbran: -z v smere strely, mierne naklonena
    mt.makeBasis(prava, hore, ciel.copy(smer).negate());
    q1.setFromRotationMatrix(mt).premultiply(q2.setFromAxisAngle(smer, luk ? 0.2 : mus ? 0.03 : 0.06));
    if (rasR) q1.premultiply(q2.setFromAxisAngle(prava, rasR));
    if (mus) {                                             // pazba v pravom pleci: stred pazby (BUTT) presne v jamke ramena
      J.rP.getWorldPosition(ciel);
      ciel.addScaledVector(prava, -0.07).addScaledVector(smer, 0.03).addScaledVector(hore, -0.01);
      if (popusti >= 0 && popusti < 0.4) ciel.addScaledVector(smer, -0.05 * Math.exp(-popusti * 11));   // ras ju vtlaci do ramena
      ciel.addScaledVector(rameno.copy(BUTT).applyQuaternion(q1), -1);
      uchop.copy(ciel);
    }
    uchopL.copy(uchop);
  }

  // ---------- poloha zbrane pri nabijani: pred telom ustim hore, pazba pri zemi ----------
  function pozaNabijania(zbran, pr, predmet) {
    const L = LAD[druh];
    // smery tela: dopredu (-z modelu), doprava, hore
    model.matrixWorld.extractBasis(T, P, U);
    smer.set(-U.x, 0, -U.z).normalize();
    prava.crossVectors(smer, HORE).normalize();
    hore.copy(HORE);
    J.chrbat.getWorldPosition(uchop);
    uchop.addScaledVector(smer, L.drz[0]).addScaledVector(prava, -L.drz[1]).addScaledVector(HORE, L.drz[2]);    // misto, kde lava ruka drzi zbran
    ciel.copy(smer).multiplyScalar(L.d[0]).addScaledVector(prava, L.d[1]).addScaledVector(HORE, L.d[2]).normalize();   // smer ustia
    // pri sypani prachu zbran jemne kolisa
    const sypanie = fz(pr.k, NAB.prach[0] + 0.03, NAB.prach[1]) * (1 - fz(pr.k, NAB.prach[1] - 0.02, NAB.prach[1]));
    ciel.addScaledVector(prava, Math.sin(cas * 9) * 0.02 * sypanie);
    // x osi zbrane = doprava (zamok a panvicka su vpravo), y = z -dir x x
    U.copy(prava).addScaledVector(ciel, -prava.dot(ciel)).normalize();   // x
    P.copy(ciel).negate();                                                // z
    F.crossVectors(P, U);                                                 // y
    mt.makeBasis(U, F, P);
    q1.setFromRotationMatrix(mt);
    // stred zbrane: tak, aby bod `opora.nab` bol v lavej dlani
    const op = zbran.userData.opora;
    T.copy(op.nab).applyQuaternion(q1);
    uchop.sub(T);
  }

  // ---------- prava ruka pri nabijani: rozok -> ustie -> vrecko -> ustie -> nabijak -> kohutik ----------
  function pravaPriNabijani(zbran, pr, out) {
    const k = pr.k, L = LAD[druh];
    // body okolo tela (svet): pravy bok (rozok), predok opasku (vrecko)
    J.rP.getWorldPosition(rameno);
    const rozok = ciel0.copy(rameno).addScaledVector(HORE, -0.66).addScaledVector(prava, 0.02).addScaledVector(smer, 0.06);
    const vrecko = ciel1.copy(rameno).addScaledVector(HORE, -0.62).addScaledVector(prava, -0.1).addScaledVector(smer, 0.12);
    const start = ciel2.copy(rameno).addScaledVector(HORE, -0.5).addScaledVector(smer, 0.12);
    zbran.userData.hrotSipu(ustieP);
    // nad ustim: pozdlz osi hlavne (smer ustia je pozdlz -z zbrane)
    zbran.localToWorld(osZ.set(0, 0, -1)).sub(zbran.localToWorld(oso.set(0, 0, 0)));
    osZ.normalize();
    const M1 = bodM1.copy(ustieP).addScaledVector(osZ, 0.13).addScaledVector(prava, 0.02);
    const M2 = bodM2.copy(ustieP).addScaledVector(osZ, 0.09);
    const R = zbran.userData.nabijak(bodR);
    const sypanie = Math.sin(cas * 11) * 0.012;
    if (k < NAB.prach[0]) out.lerpVectors(start, rozok, hl(fz(k, NAB.rozok[0], NAB.rozok[1])));
    else if (k < NAB.vrecko[0]) out.lerpVectors(rozok, M1, hl(fz(k, NAB.prach[0], NAB.prach[0] + 0.045))).addScaledVector(prava, sypanie);
    else if (k < NAB.gulka[0]) out.lerpVectors(M1, vrecko, hl(fz(k, NAB.vrecko[0], NAB.vrecko[1])));
    else if (k < NAB.vytiahni[0]) out.lerpVectors(vrecko, M2, hl(fz(k, NAB.gulka[0], NAB.gulka[0] + 0.05)));
    else if (k < NAB.kohutik[0]) out.lerpVectors(M2, R, hl(fz(k, NAB.vytiahni[0], NAB.vytiahni[0] + 0.03)));
    else {
      const rr = bodK.copy(R);
      zbran.userData.kohutik(bodK2);
      out.lerpVectors(rr, bodK2, hl(fz(k, NAB.kohutik[0], NAB.kohutik[0] + 0.025)));
    }
  }
}
