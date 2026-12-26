// Pevne miesta pre hra.foto(sada) - pozri src/foto.js. Pridat zaber = pridat riadok; pridat sadu = pridat kluc.
//
// Kazdy zaber: meno (nazov suboru), kam = kde je kamera [x, y, z], na = kam sa pozera [x, y, z]. Suradnice podla:
//   budova: 'krcma'  -> lokalne v budove osady Cierny zub: x doprava, y = vyska nad podlahou, +z = smerom k hlavnym dveram
//   ostrov: 'domov'  -> lokalne na ostrove (+x vychod, +z juh), y = vyska nad morom; zem: true -> y = vyska nad terenom
//   prud: 'id', t    -> kanoe na prude v casti t (0..1) jeho dlzky; kam/na = [bokom, vyska, dopredu po prude] od lode
//   bez nicoho       -> suradnice sveta
// Volitelne: hodina (10), pocasie ('jasno' | 'oblacno' | 'dazd' | 'burka'), fov (70), brana: 'otvorena' (len na zabere),
//   lod: [x, z, smer] (tu postavi kanoe s veslarom), uroven (kanoe 1-4, len na zabere), front: { smer, vzdialenost, sila } (burkovy front; smer 0 = pride od zapadu)
const Z = 'cierny_zub', TY = 32.5;        // TY = vyska nadvoria pevnosti

// smer k slnku (x vychod, y hore, z juh): 7,5 h (.88,.37,.29), 16 h (-.83,.48,.29), 17 h (-.93,.25,.29)
export const SADY = {
  svetlo: [
    { meno: 'dzungla_rano', ostrov: 'dzungla_predkov', zem: true, kam: [-30, 2, 10], na: [-8, 8, 17], hodina: 7.5 },
    { meno: 'plaz_zapad', ostrov: 'domov', zem: true, kam: [-34, 2.5, 37.5], na: [-42, 7, 39.8], hodina: 17 },
    { meno: 'plachta', lod: [900, 300, -2.8], uroven: 2, kam: [905.6, 2.2, 298], na: [900, 2.3, 300], hodina: 16 },
    { meno: 'lampas_krcma', budova: 'krcma', kam: [1.4, 1.7, -0.4], na: [-0.8, 1.1, -2.5], hodina: 20 },
    { meno: 'lampas_stol', budova: 'krcma', kam: [1.7, 1.5, 1.6], na: [0.1, 0.9, 3.1], hodina: 20 },
    { meno: 'more_proti', kam: [900, 4, 300], na: [807, 24, 329], hodina: 17 },
    { meno: 'more_chrbtom', kam: [900, 4, 300], na: [993, 4, 271], hodina: 17 },
  ],
  osada: [
    { meno: 'brana_zvonka', ostrov: Z, kam: [189, TY + 3.5, 9], na: [209, TY + 2.5, 0] },
    { meno: 'brana_otvorena', ostrov: Z, kam: [193, TY + 2.6, 3], na: [215, TY + 2, 0], brana: 'otvorena' },
    { meno: 'nadvorie', ostrov: Z, kam: [213, TY + 5, 17], na: [246, TY + 1, -8] },
    { meno: 'krcma_dnu', budova: 'krcma', kam: [5.9, 2.2, 3.9], na: [-2, 0.9, -1.5], fov: 80 },
    { meno: 'krcma_vecer', budova: 'krcma', kam: [5.9, 2.2, 3.9], na: [-2, 0.9, -1.5], fov: 80, hodina: 20 },     // piráti sa zídu, len keď hra večer chvíľu bežala
    { meno: 'kvartirmajster', ostrov: Z, kam: [213, TY + 2.2, 2.5], na: [218, TY + 1, 7] },
    { meno: 'dom_1_dnu', budova: 'dom_1', kam: [3.3, 1.9, 2.2], na: [-2, 0.8, -1.2], fov: 82 },
    { meno: 'kasaren_dnu', budova: 'kasaren', kam: [3.3, 2.3, 3], na: [-5, 0.7, -1.5], fov: 82 },
    { meno: 'sidlo_dnu', budova: 'sidlo', kam: [5.9, 2.3, 3.9], na: [-2, 0.9, -1.5], fov: 80 },
    { meno: 'zatoka_z_vody', ostrov: Z, kam: [-70, 5, 12], na: [120, 16, 0] },
    { meno: 'svah_s_domami', ostrov: Z, kam: [88, 34, 82], na: [170, 14, -6] },
    { meno: 'molo', ostrov: Z, kam: [18, 7, 24], na: [50, 2, -4] },
    { meno: 'cesta_dole', ostrov: Z, zem: true, kam: [66, 1.4, 4], na: [112, 2, 24] },
    { meno: 'cesta_hore', ostrov: Z, zem: true, kam: [128, 1.4, 16], na: [160, 3, -6] },
  ],
  more: [
    { meno: 'kanoe', lod: [900, 300, 1.2], kam: [905, 2.6, 304.5], na: [896, 0.6, 299] },
    { meno: 'prud', prud: 'zelezna_cesta', t: 0.3, kam: [3.5, 4, -9], na: [0, 0, 10] },
    { meno: 'burka_z_dialky', kam: [900, 6, 300], na: [800, 16, 300], front: { smer: 0, vzdialenost: 900, sila: 1 } },
  ],
  start: [
    { meno: 'z_mora', ostrov: 'domov', kam: [190, 14, 170], na: [0, 6, 0] },
    { meno: 'plaz', ostrov: 'domov', zem: true, kam: [55, 2.2, 95], na: [0, 3, 20] },
    { meno: 'zhora', ostrov: 'domov', kam: [20, 190, 150], na: [0, 0, 0] },
  ],
};
