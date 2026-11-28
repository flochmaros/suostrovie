// Truhlica moreplavca na konci jaskyne Tichej zatoky: jednorazovy poklad (ulozi sa do savu).
// Co sa nezmesti do batohu, ostane v truhlici. List moreplavca je flasa (majak.js + obsah/spravy.js, posledna sprava).
import { STRED } from './ostrovy/ticha_zatoka.js';
import * as J from './ostrovy/ticha_zatoka_jaskyna.js';
import { TRUHLA3D } from './ostrovy/ticha_zatoka_modely.js';
import { pridaj, vykresli as vykresliInventar } from './inventar.js';
import { PREDMETY } from './obsah/predmety.js';
import { stlacene } from './vstup.js';
import { zvuky } from './zvuk.js';

const POKLAD = [['perla', 4], ['zlata_minca', 12], ['stary_kompas', 1], ['utrzok_mapy', 2], ['nacrt', 1]];
const V = 37.1, DOSAH = 1.9;
const X = STRED[0] + J.JX + J.os(V), Z = STRED[1] + J.JZ + V, Y = J.podlaha(V);

let otvorena = false, zvysok = POKLAD.map(p => [...p]), uhol = 0, oznam = () => {};
export function initPoklad(ctx) { oznam = ctx.oznam; }

function vyber() {
  const prve = !otvorena;
  otvorena = true;
  const ziskane = [];
  zvysok = zvysok.map(([id, n]) => {
    const ostalo = pridaj(id, n);
    if (n > ostalo) ziskane.push(`+${n - ostalo} ${PREDMETY[id].ikona} ${PREDMETY[id].meno}`);
    return [id, ostalo];
  }).filter(([, n]) => n > 0);
  if (prve) { zvuky.uder('drevo'); zvuky.objav(); oznam('Veko zaškrípalo… poklad moreplavca!'); } else if (ziskane.length) zvuky.zober();
  ziskane.forEach(t => oznam(t));
  if (zvysok.length) oznam('Batoh je plný – zvyšok počká v truhlici');
  vykresliInventar();
}

/** volat kazdy snimok; vrati text napovedy alebo null */
export function aktualizujPoklad(dt, { hrac, pesi }) {
  const { veko, obsah } = TRUHLA3D;                  // null, kym ostrov nie je postaveny
  uhol += ((otvorena ? 1.9 : 0) - uhol) * Math.min(1, dt * 3);
  if (veko) veko.rotation.x = uhol;
  if (obsah) obsah.visible = zvysok.length > 0 && uhol > 0.05;
  if (!pesi || !zvysok.length || Math.hypot(hrac.poz.x - X, hrac.poz.z - Z) > DOSAH || Math.abs(hrac.poz.y - Y) > 1.6) return null;
  if (stlacene('KeyE')) { hrac.zdvihni(); vyber(); return null; }
  return otvorena ? '<kbd>E</kbd> vybrať zvyšok pokladu' : '<kbd>E</kbd> otvoriť starú truhlicu';
}

export const ulozPoklad = () => (otvorena ? { zvysok } : null);
export function nacitajPoklad(d) {
  otvorena = !!d;
  zvysok = d ? (d.zvysok || []).filter(([id, n]) => PREDMETY[id] && n > 0) : POKLAD.map(p => [...p]);
  uhol = otvorena ? 1.9 : 0;
}
