# VODOPAD v Zahrade strazcov -> modely/vodopad/vodopad.glb
# Spustenie: "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python nastroje/blender/vodopad.py
#
# Tri skupiny objektov, kazda ma vlastny pociatok (hra ich v src/ostrovy/zahrada.js umiestni a natiahne podla terenu):
#   ZAVES (pociatok = stred hrany utesu, y = 0 hore, pada do -10, voda sa vlni do +z):  pad, pena_pad, skaly_zaves
#       hra natiahne y (vyska utesu / 10) a z (sklon / 3)
#   DNO   (pociatok = stred dopadu na hladine jazierka, y = 0 = hladina):                pena_dno, hmla_dno, skaly_dno
#   JAZ   (pociatok = stred jazierka, y = 0 = hladina):                                  jazierko
# Vodne objekty maju UV pre tecuci shader tokMaterial: uv.y = vzdialenost po smere toku (m), uv.x = 0..1 napriec.
# Skaly: farby vo vrcholoch (material 'skala'), voda: material 'voda' (hra ho nahradi shaderom).
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy, bmesh
from mathutils import Vector, noise
from mob import G, srgb, zacni, material
from siet import farebny, mix, jas, sum3

zacni()
rnd = random.Random(2012)
V = Vector
H, D = 10.0, 3.0                       # vyska zavesu a vodorovny posun dole (hra natiahne)
voda_m = material('voda', 0x8fd4f0, 0.2)
skala_m = farebny('skala', 0.95)
C = srgb
SKALA, SKALA2, MACH, MOKRA = C(0x7d786d), C(0x5f6458), C(0x4f6b34), C(0x3c3f3a)


def objekt(meno, mat, verts, faces, uv=None, farby=None, hladke=True, poz=(0, 0, 0)):
    """verts v suradniciach HRY (y hore); uv = zoznam (u, v) na vrchol (v = vzdialenost po toku); farby(p, n)->RGBA"""
    me = bpy.data.meshes.new(meno)
    me.from_pydata([G(*v) for v in verts], [], faces)
    me.update()
    for p in me.polygons:
        p.use_smooth = hladke
    if uv:
        u = me.uv_layers.new(name='UV')
        for l in me.loops:
            a, b = uv[l.vertex_index]
            u.data[l.index].uv = (a, 1.0 - b)           # glTF obrati v
    if farby:
        me.calc_normals_split() if hasattr(me, 'calc_normals_split') else None
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        for l in me.loops:
            p = V(verts[l.vertex_index]); n = me.vertices[l.vertex_index].normal
            a.data[l.index].color = farby(p, V((n.x, n.z, -n.y)))
    o = bpy.data.objects.new(meno, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(mat)
    o.location = G(*poz)
    return o


def spoj(meno, casti):
    """spoji (verts, faces, uv) viacerych dielov do jednej trojice"""
    v, f, u = [], [], []
    for cv, cf, cu in casti:
        z = len(v)
        v += cv; u += cu if cu else [(0, 0)] * len(cv)
        f += [[z + i for i in x] for x in cf]
    return v, f, u


def ztvar_z(t):                         # odklon zavesu dole: hore skoro vodorovne (oblúk cez hranu), dole zvisle
    return D * (1 - (1 - t) ** 2)


def stuha(x0, x1, t0, t1, odstup, nx=10, ny=14, vlna=0.12, fz=0.0, zuz=0.0):
    """pas zavesu medzi x0..x1 a t0..t1 (0 hore, 1 dole); odstup = posun v z; uv.y = dlzka po zavese"""
    v, u, f = [], [], []
    ph = rnd.uniform(0, 9)
    dlzka = 0.0
    for j in range(ny + 1):
        t = t0 + (t1 - t0) * j / ny
        y = -H * t
        z = ztvar_z(t) + odstup
        if j:
            tp = t0 + (t1 - t0) * (j - 1) / ny
            dlzka += math.hypot(H * (t - tp), ztvar_z(t) - ztvar_z(tp))
        sir = 1 + zuz * t                                # dole sa zaves rozsiri
        for i in range(nx + 1):
            s = i / nx
            x = (x0 + (x1 - x0) * s - (x0 + x1) / 2) * sir + (x0 + x1) / 2
            vl = math.sin(s * 7 + t * 9 + ph) * vlna + math.sin(s * 17 - t * 5 + ph * 2) * vlna * 0.45
            v.append((x, y, z + vl * (0.4 + t) + fz * math.sin(s * math.pi)))
            u.append((s, dlzka))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append([a, a + 1, a + nx + 2, a + nx + 1])
    return v, f, u


def blob(stred, r, plos=0.7, jemnost=2, sila=0.4):
    """deformovana ikosfera (skala); vrati (verts, faces)"""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=jemnost, radius=1.0)
    seed = rnd.uniform(0, 80)
    rot = rnd.uniform(0, 6)
    vv = []
    for vt in bm.verts:
        d = V(vt.co)
        k = 1 + noise.noise(d * 1.6 + V((seed, seed, seed))) * sila
        p = V((d.x * r * k, d.y * r * plos * k, d.z * r * rnd.uniform(0.9, 1.1) * k))
        c, s = math.cos(rot), math.sin(rot)
        p = V((p.x * c - p.z * s, p.y, p.x * s + p.z * c))
        vv.append(V(stred) + p)
    ff = [[x.index for x in fc.verts] for fc in bm.faces]
    bm.free()
    return [tuple(x) for x in vv], ff


def farba_skaly(mach=0.0, mokra=0.0, y_mokro=None):
    j = rnd.uniform(0.85, 1.15)
    s = rnd.uniform(0, 40)

    def f(p, n):
        c = jas(mix(SKALA, SKALA2, 0.5 + sum3(p, 0.6, s) * 0.5), j)
        if mach and n.y > 0.3:
            c = mix(c, MACH, mach * (0.5 + sum3(p, 0.5, 3.0) * 0.5))
        if mokra and p.y < mokra:
            c = mix(c, MOKRA, 0.7)
        return c
    return f


def skaly(meno, zoznam, mach, mokra=0.0, poz=(0, 0, 0)):
    casti = [(*blob(st, r, pl), None) for st, r, pl in zoznam]
    v, f, _ = spoj(meno, casti)
    objekt(meno, skala_m, v, f, farby=farba_skaly(mach, mokra), hladke=False, poz=poz)


# ----------------------------------------------------------- ZAVES (pociatok = hrana utesu)
casti = [stuha(-1.5, 1.5, 0.0, 1.0, 0.0, 12, 16, 0.13, 0.0, 0.25),
         stuha(-1.2, 1.3, 0.04, 1.0, 0.28, 10, 16, 0.10, 0.05, 0.2)]
v, f, u = spoj('pad', casti)
objekt('pad', voda_m, v, f, u)
# pramene a jemne pruhy (biela, rychlejsia): uzke pasy pred zavesom
pr = [stuha(x - w / 2, x + w / 2, 0.02, 1.0, 0.42, 3, 16, 0.07, 0.1, 0.12) for x, w in ((-1.05, 0.45), (0.1, 0.35), (1.0, 0.5))]
pr += [stuha(x - 0.09, x + 0.09, 0.05, 0.85, 0.5, 1, 12, 0.04, 0.08, 0.08) for x in (-0.55, 0.55, 1.35, -1.4)]
v, f, u = spoj('pena_pad', pr)
objekt('pena_pad', voda_m, v, f, u)
# skalne hrany po stranach + vystupky pod zavesom
sk = []
for i in range(7):                                        # bocne steny: vlavo a vpravo
    t = i / 6
    for sx in (-1, 1):
        sk.append(((sx * (1.95 + rnd.uniform(0, 0.5)), -H * t - 0.3, ztvar_z(t) - 0.55 + rnd.uniform(-0.2, 0.3)), rnd.uniform(0.95, 1.45), rnd.uniform(0.8, 1.2)))
for t, x, r in ((0.32, -0.6, 0.55), (0.55, 0.7, 0.6), (0.78, -0.3, 0.5)):   # vystupky v dahu vody
    sk.append(((x, -H * t - 0.25, ztvar_z(t) - 0.2), r, 0.45))
for x in (-1.1, 0.1, 1.2):                                # prah na hrane
    sk.append(((x, -0.1, 0.0), 0.5 + rnd.uniform(0, 0.15), 0.5))
skaly('skaly_zaves', sk, 0.55)

# ----------------------------------------------------------- DNO (pociatok = dopad na hladine)
# pena: prstenec so zvlnenym vonkajsim okrajom, uv.y = polomer (pena sa rozbieha von)
v, u, f = [], [], []
N, R0, R1 = 28, 0.5, 3.6
for i in range(N):
    a = i / N * math.tau
    rr = R1 * (1 + 0.15 * math.sin(a * 5) + rnd.uniform(-0.05, 0.05))
    for k, rad in enumerate((R0, (R0 + rr) / 2, rr)):
        v.append((math.cos(a) * rad, 0.06, math.sin(a) * rad * 0.85 + 0.2))
        u.append((i / N, rad))
for i in range(N):
    j = (i + 1) % N
    for k in range(2):
        f.append([i * 3 + k, j * 3 + k, j * 3 + k + 1, i * 3 + k + 1])
blobs = []
for _ in range(9):                                        # kopce peny
    a = rnd.uniform(0, math.tau); d = rnd.uniform(0.3, 2.3)
    s = rnd.uniform(0.3, 0.65)
    bv, bf = blob((math.cos(a) * d, 0.1, math.sin(a) * d * 0.8 + 0.2), s, 0.55, 1, 0.15)
    blobs.append((bv, bf, [(rnd.random(), rnd.uniform(0, 4)) for _ in bv]))
v, f, u = spoj('pena_dno', [(v, f, u)] + blobs)
objekt('pena_dno', voda_m, v, f, u, hladke=True)
# hmla / sprska: skrizene zvisle plochy nad dopadom, uv.y = vyska (pohyb hore)
v, u, f = [], [], []
for k in range(4):
    a = k / 4 * math.pi
    ca, sa = math.cos(a), math.sin(a)
    w, hh = 2.2, 3.4
    z0 = len(v)
    for j in range(5):
        for i in range(3):
            x = (i / 2 - 0.5) * 2 * w * (1 - j * 0.08)
            y = hh * j / 4
            v.append((x * ca, y + 0.1, x * sa + 0.2 + 0.3 * math.sin(j + k)))
            u.append((i / 2, y))
    for j in range(4):
        for i in range(2):
            b = z0 + j * 3 + i
            f.append([b, b + 1, b + 4, b + 3])
objekt('hmla_dno', voda_m, v, f, u)
# kamene v jazierku okolo dopadu
dk = []
for i in range(9):
    a = rnd.uniform(0, math.tau); d = rnd.uniform(3.4, 5.4)
    r = rnd.uniform(0.45, 1.0)
    dk.append(((math.cos(a) * d, r * 0.1, math.sin(a) * d * 0.8 + 0.4), r, 0.6))
skaly('skaly_dno', dk, 0.0, 0.1)

# ----------------------------------------------------------- JAZ (pociatok = stred jazierka)
v, u, f = [], [], []
N, RR = 32, [0.0, 3.5, 7.0, 10.5]
v.append((0, 0, 0)); u.append((0.5, 10.5))
for k in range(1, 4):
    for i in range(N):
        a = i / N * math.tau
        x, z = math.cos(a) * RR[k], math.sin(a) * RR[k]
        v.append((x, 0.0, z)); u.append(((x + 10.5) / 21, z + 10.5))     # tok smeruje na +z (odtok na juh)
for i in range(N):
    j = (i + 1) % N
    f.append([0, 1 + i, 1 + j])
    for k in range(2):
        a, b = 1 + k * N, 1 + (k + 1) * N
        f.append([a + i, b + i, b + j, a + j])
objekt('jazierko', voda_m, v, f, u)

# ----------------------------------------------------------- export
os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modely', 'vodopad'), exist_ok=True)
cesta = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modely', 'vodopad', 'vodopad.glb')
bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_yup=True, export_texcoords=True,
                          export_normals=True, export_apply=True)
tri = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}
print('HOTOVO', cesta, os.path.getsize(cesta), 'B,', sum(tri.values()), 'trojuholnikov', tri)
