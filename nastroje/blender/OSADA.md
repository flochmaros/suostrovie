# Budovy osady Čierny zub (O2)
Skript `nastroje/blender/osada_budovy.py` (+ `osada_pomoc.py`, `osada_prvky.py`, `osada_stavba.py`, `osada_b1/b2/b3.py`, `osada_citadela.py`) -> `modely/osada/budovy.glb` (Draco) + `budovy.json`. Náhľad: `nastroje/osada.html?id=<budova>`.
Spustenie: `blender -b --python nastroje/blender/osada_budovy.py` (voliteľne `-- bateria vezicka`).

Konvencia: počiatok = stred pôdorysu na úrovni podlahy, +z = predok s hlavnými dverami, y hore. Farby vo vrcholoch.
Objekty: skupina `<id>`, `<id>_lod1` (~20 %), pohyblivé deti: `<id>_dvere_<n>`, `vazenie_mreza_1..4`, `sklad_poklop`, `krcma_poklop`, `citadela_brana`, `zeriav_rameno` (+ dieťa `zeriav_bremeno`).
Pivot dverí je v ráme; skupina má základnú rotáciu `zaklad_y`; otvorenie: `rotation.y = zaklad_y + smer*uhol`. Poklop: `rotation.z = uhol` okolo pántu. Brána: posun +y o `zdvih`. Žeriav: rameno sa otáča okolo y.
`budovy.json`: `budovy[id] = {rozmer, podlahy{názov:y}, dvere[{id,pant,sirka,vyska,zaklad_y,smer,uhol,otvaranie,zamok,mreza,zelezne,von,otvor}], schody[{id,od,do,sirka}] (rebrík typ 'rebrik'), otvory[poklopy], kolizie[{c,s,ry?}] (kvádre stien, podláh, schodov nie), pohyblive, trojuholniky, poznamka}`.

| budova | trojuholníky | obsah |
|---|---|---|
| bateria | 11702 | 1 dverí, 1 schodov, 26 kolízií |
| vezicka | 12076 | 1 dverí, 2 schodov, 29 kolízií |
| molo | 13602 | 0 dverí, 0 schodov, 3 kolízií |
| zeriav | 1542 | 0 dverí, 0 schodov, 2 kolízií |
| studna | 5450 | 0 dverí, 0 schodov, 2 kolízií |
| sklad | 15656 | 4 dverí, 2 schodov, 44 kolízií |
| tesaren | 15036 | 1 dverí, 0 schodov, 20 kolízií |
| krcma | 32918 | 3 dverí, 2 schodov, 89 kolízií |
| kovacstvo | 7156 | 1 dverí, 0 schodov, 18 kolízií |
| dom_1 | 16896 | 2 dverí, 1 schodov, 48 kolízií |
| dom_2 | 10566 | 1 dverí, 1 schodov, 29 kolízií |
| dom_3 | 16960 | 4 dverí, 2 schodov, 41 kolízií |
| dom_4 | 9098 | 1 dverí, 1 schodov, 32 kolízií |
| dom_5 | 13326 | 1 dverí, 1 schodov, 36 kolízií |
| vazenie | 15928 | 6 dverí, 0 schodov, 46 kolízií |
| sidlo | 24498 | 2 dverí, 1 schodov, 67 kolízií |
| kasaren | 15966 | 3 dverí, 0 schodov, 47 kolízií |
| prachar | 5130 | 1 dverí, 0 schodov, 20 kolízií |
| pozorovatelna | 17106 | 1 dverí, 2 schodov, 35 kolízií |
| pasericka_molo | 4232 | 1 dverí, 0 schodov, 10 kolízií |
| citadela_hradby | 51022 | 2 dverí, 7 schodov, 72 kolízií |
