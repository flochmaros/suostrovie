// Stavy z fukacky: otrava (jed) a spanok. Cisla pre zvierata, nepriatelov aj hraca su na jednom mieste.
// Posiela ich projektil v `efekty` ({ jed: sekundy, spanok: sekundy, ticho: true }), spracuju zivocichy_lov.js a nepriatelia.js.
import * as THREE from 'three';

export const STAVY = {
  jed: {
    trvanie: 12,           // s otravy po zasahu jedovou sipkou
    dmg: 1.2,              // zivoty za tik
    perioda: 1,            // s medzi tikmi
    spomalenie: 0.6,       // nasobok rychlosti (a animacie) otraveneho
    farba: 0x6fe05a,       // bublinky
    hrac: { trvanie: 10, dmg: 0.6, minZdravie: 12, spomalenie: 0.88 },   // zabka chytena holou rukou: mierna otrava (nezabije)
  },
  spanok: {
    trvanie: 20,           // s spanku zvierata / maleho nepriatela
    bossSpomalenie: 0.5,   // bossa uspavacia sipka len spomali: nasobok rychlosti
    bossTrvanie: 6,        // ... na tolko sekund
  },
};

// plavajuce "Z z z" nad spiacim: sprite so spolocnou texturou
let tex = null;
function textura() {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 40px sans-serif'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = 'rgba(30,60,110,.9)';
  [['Z', 8, 44, 1], ['z', 46, 32, 0.8], ['z', 80, 20, 0.62]].forEach(([t, x, y, s]) => {
    g.save(); g.translate(x, y); g.scale(s, s); g.strokeText(t, 0, 0); g.fillStyle = '#e8f2ff'; g.fillText(t, 0, 0); g.restore();
  });
  return (tex = new THREE.CanvasTexture(c));
}
export function vytvorZzz(vyska) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura(), transparent: true, depthWrite: false, opacity: 0 }));
  s.scale.set(0.6, 0.3, 1); s.position.y = vyska; s.userData.y0 = vyska; s.visible = false;
  return s;
}
// plynule "dychanie" znaku: t = cas, zapnute = ci spi
export function animujZzz(s, t, zapnute, dt) {
  const o = s.material.opacity, ciel = zapnute ? 0.55 + 0.35 * Math.sin(t * 2.2) : 0;
  s.material.opacity = o + (ciel - o) * Math.min(1, dt * 6);
  s.visible = s.material.opacity > 0.02;
  s.position.y = s.userData.y0 + 0.08 * Math.sin(t * 1.7);
}
