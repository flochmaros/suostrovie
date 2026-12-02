// Definicie projektilov (to, co leti vzduchom). Fyziku a zasahy robi src/strely.js.
// Hadzatelna vec = predmet s vlastnostou `hod: 'typ'` (pridava sa dole). Luk / prak / fukacka si sem len pridaju dalsi typ.
//  predmet:   id predmetu -> z neho model a to, co sa da znova zobrat (alebo model: [geometria, material] a bez predmetu)
//  tvar:      'tyc' = leti hrotom dopredu a vie sa zapichnut (hrot modelu je na -x), 'gula' = toci sa, odraza a kotula
//  rychlost:  [pri tuknuti, pri plnom nabiti] m/s       gravitacia: m/s2       odpor: brzdenie vzduchom (1/s)
//  hmotnost:  tazsia vec viac odhodi nepriatela         dmg: poskodenie pri plnej sile
//  efekty:    posiela sa nepriatelom a zvieratam ({ stun: s, horenie: s, ... })
//  mierka:    velkost modelu v lete a v ruke
//  zapichne:  zapichne sa do zeme a dreva               zlomi: sanca, ze sa pri dopade rozbije (0..1)
//  doTela:    zapichne sa do zivej veci (zviera, nepriatel, boss) presne v mieste zasahu (zapichnute.js); inak sa odrazi
//  odraz:     kolko rychlosti ostane po odraze          opotrebenie: kolko vydrze ubuda za hod (nastroje)
//  nabijanie: sekundy do plnej sily                     draha: ukazat bodkovanu predpoved pri miereni
//  zapichUhol: ako prudko (m/s kolmo na teren) musi dopadnut, aby sa zapichla    ohen: kolko sekund horia plamene
//
// efekty: { ticho: true } = tichy zasah (neposlapi susedov), { jed: s, spanok: s } = stavy (cisla v src/stavy.js)
// Strelna zbran = predmet so `strelna`: { druh: 'prak'|'luk'|'fukacka', municia: [id predmetov, prve = najlepsie], projektil: { idPredmetu: typ },
//  nabijanie: s do plneho natiahnutia, minNab: pod tym sa nevystreli, rozptyl: [pri slabom, pri plnom] (rad),
//  unava: po kolkych s plneho natiahnutia sa zacne triast ruka, trasenie: ako velmi (rad), oddych: s do dalsej strely }
import { PREDMETY, predmet } from './predmety.js';
import './nastroje.js';
import { ik } from '../ikony.js';
import { modelPrak, modelLuk, modelSip, modelFukacka, modelSipka, zivaZbran } from './modely_strelnych.js';
import { STAVY } from '../stavy.js';

const zaklad = { tvar: 'gula', rychlost: [9, 24], gravitacia: 13, odpor: 0.08, hmotnost: 1, dmg: 1, efekty: {}, zapichne: false, doTela: false, zapichUhol: 3.5, ohen: 0, zlomi: 0, odraz: 0.35, polomer: 0.09, opotrebenie: 0, nabijanie: 0.8, draha: true, mierka: 1 };

export const STRELNE = {};
export function projektil(id, def) { STRELNE[id] = { id, ...zaklad, ...def }; }

projektil('kamen', { predmet: 'kamen', rychlost: [9, 25], hmotnost: 1, dmg: 2.5, efekty: { stun: 0.35 }, zlomi: 0.12, odraz: 0.35, polomer: 0.09, mierka: 0.7 });
projektil('kokos', { predmet: 'kokos', rychlost: [8, 19], hmotnost: 1.6, dmg: 2, efekty: { stun: 0.8 }, zlomi: 0.12, odraz: 0.25, polomer: 0.15, nabijanie: 0.9, mierka: 0.8 });
projektil('bambusova_ostep', { predmet: 'bambusova_ostep', tvar: 'tyc', rychlost: [13, 30], gravitacia: 12, odpor: 0.05, hmotnost: 1.2, dmg: 5, zapichne: true, doTela: true, zlomi: 0.14, polomer: 0.06, opotrebenie: 2, nabijanie: 0.9 });
projektil('kamenna_ostep', { predmet: 'kamenna_ostep', tvar: 'tyc', rychlost: [12, 28], gravitacia: 13, odpor: 0.05, hmotnost: 1.6, dmg: 7.5, zapichne: true, doTela: true, zlomi: 0.09, polomer: 0.06, opotrebenie: 2, nabijanie: 1 });

// ---------- strelivo: kamen z praku a sipy z luku (leta rychlejsie a rovnejsie nez hodena vec) ----------
projektil('prak_kamen', { predmet: 'kamen', rychlost: [18, 44], gravitacia: 11, odpor: 0.06, hmotnost: 0.7, dmg: 6, efekty: { stun: 0.3 }, zlomi: 0.3, odraz: 0.3, polomer: 0.06, mierka: 0.42, draha: false });
const sip = { tvar: 'tyc', doTela: true, rychlost: [20, 58], gravitacia: 9.5, odpor: 0.04, hmotnost: 0.6, zapichne: true, zapichUhol: 1.2, polomer: 0.045, draha: false };
projektil('sip_kamenny', { ...sip, predmet: 'sip_kamenny', dmg: 9, zlomi: 0.2 });
projektil('sip_obsidianovy', { ...sip, predmet: 'sip_obsidianovy', dmg: 14, zlomi: 0.3 });
projektil('sip_ohnivy', { ...sip, predmet: 'sip_ohnivy', dmg: 9, zlomi: 0.5, efekty: { horenie: 4 }, ohen: 15 });

// fukacka: kratke sipky, takmer rovna draha, tichy zasah (efekty.ticho); jed a spanok pozri src/stavy.js
const sipka = { tvar: 'tyc', rychlost: [17, 36], gravitacia: 2.4, odpor: 0.03, hmotnost: 0.12, zapichne: true, zapichUhol: 1, polomer: 0.03, draha: false, zlomi: 0.2 };
projektil('sipka', { ...sipka, predmet: 'sipka', dmg: 1.6, efekty: { ticho: true } });
projektil('sipka_jed', { ...sipka, predmet: 'sipka_jed', dmg: 1, efekty: { ticho: true, jed: STAVY.jed.trvanie } });
projektil('sipka_spanok', { ...sipka, predmet: 'sipka_spanok', dmg: 0.4, efekty: { ticho: true, spanok: STAVY.spanok.trvanie } });

predmet('sipka', { meno: 'Šípka do fúkačky', kopa: 50, ikona: ik('sip', '#d8bd8c'), popis: 'Bambusová šípka s vatovým chvostom, do fúkačky. Zapichnutú vytiahni (E).', model: modelSipka('obycajna') });
predmet('sipka_jed', { meno: 'Jedová šípka', kopa: 50, ikona: ik('sip', '#3aa88a'), popis: 'Hrot namočený v žabom jede. Cieľ sa otrávi, spomalí a po chvíli mu ubúda zdravie.', model: modelSipka('jedova') });
predmet('sipka_spanok', { meno: 'Uspávacia šípka', kopa: 50, ikona: ik('sip', '#8a8aff'), popis: 'Jed zmiešaný s kvetom. Zviera na ~20 s zaspí (zobudí ho úder). Bossov len spomalí.', model: modelSipka('uspavacia') });

predmet('sip_kamenny', { meno: 'Kamenný šíp', kopa: 40, ikona: ik('sip', '#b8b2a6'), popis: 'Strelivo do luku. Zapichnutý šíp sa dá vytiahnuť (E), niektorý sa zlomí.',
  model: modelSip('kamenny') });
predmet('sip_obsidianovy', { meno: 'Obsidiánový šíp', kopa: 40, ikona: ik('sip', '#7a6a9a'), popis: 'Sopečné sklo ako britva. Zraní oveľa viac, no ľahšie sa zlomí.',
  model: modelSip('obsidian') });
predmet('sip_ohnivy', { meno: 'Ohnivý šíp', kopa: 40, ikona: ik('sip', '#e8862a'), popis: 'Handrička so sírou a živicou. Po výstrele horí, zapáli nepriateľa a svieti. Vo vode zhasne.',
  model: modelSip('ohnivy') });

predmet('prak', { meno: 'Prak', kopa: 1, ikona: ik('prak', '#a8784a'), popis: 'Strieľa kamene z batohu: rýchlo a potichu, ideálny na sliepky a leguány. Pravé tlačidlo mieri, ľavé natiahne gumu.',
  model: modelPrak(), ziva: () => zivaZbran('prak'), pokoj: [-0.5, 0, 0],
  strelna: { druh: 'prak', municia: ['kamen'], projektil: { kamen: 'prak_kamen' }, nabijanie: 0.6, minNab: 0.25, rozptyl: [0.05, 0.008], unava: 2.5, trasenie: 0.018, oddych: 0.45 } });
predmet('luk', { meno: 'Bambusový luk', kopa: 1, ikona: ik('luk', '#c9b266'), popis: 'Strieľa šípy ďaleko a presne. Čím viac natiahneš tetivu, tým silnejšia a presnejšia rana. Po chvíli sa ti začne triasť ruka. Q / koliesko mení šípy.',
  model: modelLuk(), ziva: () => zivaZbran('luk'), pokoj: [-1.25, 0, -0.15],
  strelna: { druh: 'luk', municia: ['sip_ohnivy', 'sip_obsidianovy', 'sip_kamenny'], projektil: { sip_ohnivy: 'sip_ohnivy', sip_obsidianovy: 'sip_obsidianovy', sip_kamenny: 'sip_kamenny' },
    nabijanie: 1.1, minNab: 0.25, rozptyl: [0.07, 0.003], unava: 2.2, trasenie: 0.032, oddych: 0.65 } });

predmet('fukacka', { meno: 'Fúkačka', kopa: 1, ikona: ik('luk', '#b7a160'), popis: 'Bambusová trubica na šípky. Úplne tichá: zasiahne len terč, susedov nepoplaší. Pravé tlačidlo mieri, ľavé = nádych, pustenie = fúknuť. Q / koliesko mení šípky.',
  model: modelFukacka(), ziva: () => zivaZbran('fukacka'), pokoj: [-0.9, 0, 0],
  strelna: { druh: 'fukacka', municia: ['sipka', 'sipka_jed', 'sipka_spanok'], projektil: { sipka: 'sipka', sipka_jed: 'sipka_jed', sipka_spanok: 'sipka_spanok' },
    nabijanie: 0.35, minNab: 0.3, rozptyl: [0.035, 0.006], unava: 99, trasenie: 0, oddych: 0.5 } });

// co sa da hodit z ruky
for (const id of ['kamen', 'kokos', 'bambusova_ostep', 'kamenna_ostep']) PREDMETY[id].hod = id;
