// Postava s prakom a lukom: zbran sa pri miereni postavi pred tvar v smere strely a obe ruky sa k nej
// "dotiahnu" vypoctom (IK s dvoma kostami: rameno + predlaktie) - lava drzi uchop, prava taha tetivu.
import * as THREE from 'three';

const V3 = THREE.Vector3, DOLE = new V3(0, -1, 0), HORE = new V3(0, 1, 0);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qp = new THREE.Quaternion(), mt = new THREE.Matrix4();
const T = new V3(), P = new V3(), U = new V3(), F = new V3();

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
  let druh = null, ras = 0;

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
    // upravi cielovu pozu tela (trup bokom, hlava k cielu, rozkrocenie); vrati true ak sa striela
    poza(t, m, stoji) {
      if (!(m?.zbran || popusti >= 0)) return false;
      const luk = druh === 'luk', fuk = druh === 'fukacka', gun = druh === 'pistol' || druh === 'musketa', y = THREE.MathUtils.clamp(smer.y, -0.6, 0.75);
      Object.assign(t, { chy: luk ? -0.95 : fuk ? -0.3 : gun ? -0.38 : -0.55, chx: y * 0.22, hy: luk ? 0.8 : fuk ? 0.22 : gun ? 0.3 : 0.48, hx: y * 0.45 });   // fukacka: skoro celom k cielu, hlava rovno
      if (stoji) Object.assign(t, { sL: 0.28, kL: -0.18, sP: -0.24, kP: -0.12, ty: 0.93 });
      return true;
    },
    // po natoceni klbov: postavi zbran a dotiahne k nej ruky. zbran = Group v ruke (alebo null), pokoj = natocenie pri noseni
    uprav(dt, zbran, predmet, m, povolene) {
      cas += dt;
      if (popusti >= 0 && (popusti += dt) > 0.5) popusti = -1;
      if (!zbran || !povolene) popusti = -1;
      druh = predmet?.strelna?.druh ?? druh;
      const chce = !!zbran && povolene && !!(m?.zbran || popusti >= 0);
      vaha = THREE.MathUtils.damp(vaha, chce ? 1 : 0, 18, dt);
      if (vaha < 0.02) vaha = 0;
      if (!zbran) return;
      let k = m ? m.nab : 0;
      if (popusti >= 0 && popusti < 0.25 && !(m?.nab > 0)) k = Math.sin(popusti * 95) * 0.07 * (1 - popusti / 0.25);   // tetiva dokmitava
      zbran.userData.natiahni(k, m?.sip ?? null);
      if (!chce) {                                           // nosenie v pravej ruke
        if (zbran.parent !== J.drziak) { J.drziak.add(zbran); zbran.position.set(0, 0, 0); zbran.rotation.set(...predmet.pokoj); }
        return;
      }
      if (m) smer.copy(m.smer);
      model.updateWorldMatrix(true, true);
      prava.crossVectors(smer, HORE).normalize();
      hore.crossVectors(prava, smer);
      const luk = druh === 'luk', fuk = druh === 'fukacka', gun = druh === 'pistol' || druh === 'musketa', mus = druh === 'musketa', tras = (m?.tras ?? 0) * 0.008;
      // kotva = bod pri brade, kam sa dotahuje tetiva / lozko praku
      J.hlava.getWorldPosition(kotva).addScaledVector(HORE, 0.075).addScaledVector(prava, 0.1).addScaledVector(smer, 0.09);
      uchop.copy(kotva).addScaledVector(smer, luk ? 0.47 : fuk ? 0.33 : mus ? 0.5 : gun ? 0.5 : 0.37).addScaledVector(hore, luk ? -0.012 : fuk ? -0.03 : mus ? -0.05 : gun ? -0.07 : -0.2);   // fukacka: ustie trubice pri brade
      uchop.addScaledVector(hore, Math.sin(cas * 41) * tras).addScaledVector(prava, Math.sin(cas * 33) * tras);
      if (gun && popusti >= 0 && popusti < 0.4) {            // spatny ras: zbran skoci dozadu a hore, hlaven sa zdvihne
        const r = Math.exp(-popusti * 11);
        uchop.addScaledVector(smer, -(mus ? 0.16 : 0.11) * r).addScaledVector(hore, (mus ? 0.035 : 0.05) * r);
        ras = (mus ? 0.1 : 0.17) * r;
      } else ras = 0;
      J.rL.getWorldPosition(rameno);
      if (uchop.distanceTo(rameno) > 0.6) uchop.sub(rameno).setLength(0.6).add(rameno);
      // zbran: -z v smere strely, mierne naklonena
      mt.makeBasis(prava, hore, ciel.copy(smer).negate());
      q1.setFromRotationMatrix(mt).premultiply(q2.setFromAxisAngle(smer, luk ? 0.2 : 0.06));
      if (ras) q1.premultiply(q2.setFromAxisAngle(prava, ras));
      if (zbran.parent !== model) model.add(zbran);
      model.getWorldQuaternion(qp).invert();
      zbran.quaternion.copy(qp).multiply(q1);
      zbran.position.copy(model.worldToLocal(ciel.copy(uchop)));
      zbran.updateWorldMatrix(false, true);
      ruka(J.rL, J.lL, uchop, pol.copy(HORE).negate().addScaledVector(prava, -0.7), vaha);
      zbran.localToWorld(ciel.copy(zbran.userData.tah()));
      if (!gun && popusti >= 0 && popusti < 0.4 && !(m?.nab > 0)) ciel.copy(kotva).addScaledVector(smer, -0.11).addScaledVector(prava, 0.05);   // ruka po vypusteni odskoci dozadu
      ruka(J.rP, J.lP, ciel, pol.copy(prava).addScaledVector(smer, -0.5).addScaledVector(HORE, -0.15), vaha);
    },
  };
}
