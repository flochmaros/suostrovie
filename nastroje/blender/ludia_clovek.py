# Ludia (pirati, kapitan, namornici) -> modely/ludia/clovek.glb
# Jeden subor: kostra + vsetky diely oblecenia + zbrane + animacne klipy. Varianty sklada src/ludia.js.
# Spustenie: "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python nastroje/blender/ludia_clovek.py
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from ludia_pomoc import Diel, material, kostra
import ludia_diely
import ludia_anim

bpy.ops.wm.read_factory_settings(use_empty=True)
mat = material()
arm = kostra()

ludia_diely.vsetky()
diely = list(Diel.vsetky.items())
tri = {}
for meno, d in diely:
    d.objekt(meno, mat, arm)
    tri[meno] = sum(len(f) - 2 for f in d.f)
for meno, d in ludia_diely.zbrane().items():
    d.objekt('zbran_' + meno, mat)
    tri['zbran_' + meno] = sum(len(f) - 2 for f in d.f)

ludia_anim.zapis(arm)

von = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modely', 'ludia')
os.makedirs(von, exist_ok=True)
cesta = os.path.join(von, 'clovek.glb')
bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_yup=True, export_apply=False,
                          export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True,
                          export_vertex_color='ACTIVE', export_draco_mesh_compression_enable=True,
                          export_draco_mesh_compression_level=7, export_draco_color_quantization=10)
print('DIELY', ' '.join(f'{k}={v}' for k, v in tri.items()))
print('HOTOVO', cesta, os.path.getsize(cesta), 'B,', len(ludia_anim.KLIPY), 'klipov')
