# BUDOVY OSADY CIERNY ZUB (stara namorna stanica opravena drevom z vrakov) -> modely/osada/budovy.glb + budovy.json
# Spustenie: "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python nastroje/blender/osada_budovy.py
#   volitelne: ... --python nastroje/blender/osada_budovy.py -- bateria vezicka     (len tieto budovy, na rychle skusanie)
# Kazda budova = skupina <id> (pivot v strede pôdorysu na urovni podlahy, +z = predok s hlavnymi dverami),
# <id>_lod1 = jednoducha verzia, <id>_dvere_<n> / <id>_poklop ... = pohyblive casti s pivotom v pante (deti skupiny <id>).
# Podrobnosti a format budovy.json: nastroje/blender/OSADA.md
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from osada_pomoc import *
import osada_pomoc as P
import osada_prvky as PV
from osada_prvky import *
from osada_stavba import *
import osada_b1, osada_b2, osada_b3, osada_citadela

KOREN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
VON = os.path.join(KOREN, 'modely', 'osada')

BUDOVY = []
BUDOVY += osada_b1.BUDOVY
BUDOVY += osada_b2.BUDOVY
BUDOVY += osada_b3.BUDOVY
BUDOVY += osada_citadela.BUDOVY


def vyber():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a


def postav(meno, fn, seed, lod):
    S.lod = lod
    nacitaj(seed)
    PV.reset_budova()
    b = Cast(meno + ('_lod1' if lod else ''))
    S.budova = b
    S.O, S.FR = b, []
    info = fn(b) or {}
    if not lod:
        info["dvere"] = list(PV.DVERE)
        info["schody"] = list(PV.SCHODY)
        info["otvory"] = list(PV.OTVORY)
        info["pohyblive"] = list(PV.POHYBLIVE)
        info["kolizie"] = list(S.kol)
    return b, info


def main():
    zaklad()
    P.MAT = P.MAT
    zoznam = vyber()
    vysl = {}
    tri = {}
    for meno, fn, seed in BUDOVY:
        if zoznam and meno not in zoznam:
            continue
        b, info = postav(meno, fn, seed, False)
        n_dvere = sum(c.tri for c in CASTI if c.rodic is b)
        tri[meno] = [b.tri + n_dvere, 0]
        info["trojuholniky"] = b.tri + n_dvere
        vysl[meno] = info
        bl, _ = postav(meno, fn, seed, True)
        tri[meno][1] = bl.tri
        S.lod = False
    dokonci()
    os.makedirs(VON, exist_ok=True)
    cesta = os.path.join(VON, 'budovy.glb')
    bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_yup=True, export_texcoords=False,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
    with open(os.path.join(VON, 'budovy.json'), 'w', encoding='utf-8') as f:
        json.dump({"verzia": 1, "jednotky": "m", "budovy": vysl}, f, ensure_ascii=False, indent=1)
    print('HOTOVO', cesta, os.path.getsize(cesta), 'B')
    print('%-18s %8s %8s' % ('budova', 'tri', 'lod1'))
    for k, (a, b) in tri.items():
        print('%-18s %8d %8d' % (k, a, b))


main()
