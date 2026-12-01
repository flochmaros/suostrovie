// Chodenie po lanovych mostoch rucnych ostrovov. Ostrov ma `mosty: [[ax, az, bx, bz, previs, sirka], ...]` (lokalne
// suradnice, konce na pevnej zemi). Model kresli ostrov sam (stavitel().most v ostrovy/p4s_spolocne.js) - rovnaka krivka.
import { MENOVANE_OSTROVY } from './svet.js';
import * as P from './ostrovy/pomoc.js';

let zoznam = null;
function mosty() {
  zoznam ??= MENOVANE_OSTROVY.flatMap(o => (o.mosty || []).map(([ax, az, bx, bz, previs = 1.2, sirka = 2]) => ({
    ax: o.x + ax, az: o.z + az, dx: bx - ax, dz: bz - az, ya: o.vyska(ax, az, P) + 0.25, yb: o.vyska(bx, bz, P) + 0.25, previs, sirka,
  })));
  return zoznam;
}

// vyska paluby mosta pod hracom (x, z) vo vyske y, alebo -Infinity (hrac nie je na moste alebo je pod nim)
export function vyskaMosta(x, z, y) {
  for (const m of mosty()) {
    const l2 = m.dx * m.dx + m.dz * m.dz, t = ((x - m.ax) * m.dx + (z - m.az) * m.dz) / l2;
    if (t < 0 || t > 1) continue;
    if (Math.hypot(x - m.ax - m.dx * t, z - m.az - m.dz * t) > m.sirka / 2 + 0.15) continue;
    const paluba = m.ya + (m.yb - m.ya) * t - m.previs * 4 * t * (1 - t);
    if (y > paluba - 0.9) return paluba;
  }
  return -Infinity;
}
