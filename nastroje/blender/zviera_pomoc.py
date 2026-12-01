# Pomocna kniznica na zvierata (import v skriptoch zviera_<meno>.py).
# Rovnake pravidla ako mob.py: suradnice HRY (x = doprava, y = hore, predok +Z), animacia je v JS (pivoty s menami).
# Navyse: FARBY VO VRCHOLOCH (tienovanie, pruhy, skvrny) a tvary skladane priamo z vrcholov:
#   loft()    hladke telo z prierezov        trubica()  nohy, krk, chvost
#   gula()    oci, drobnosti                 list_()    pierko / supina / stetina (tenky listok)
# Vsetko na jednom pivote s rovnakym materialom sa zluci do jednej siete (malo kresliacich prikazov).
# Spustenie: "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python nastroje/blender/zviera_<meno>.py
import bpy, math, os, random, sys
from mathutils import Vector, noise

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from mob import G, srgb, pivot

VON = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modely', 'zvierata')
os.makedirs(VON, exist_ok=True)
_siete = {}     # (pivot, material) -> [vrcholy, plochy, farby]
_maty = {}


def zacni():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _siete.clear()
    _maty.clear()


# ---------- farby (sRGB trojice 0..1) ----------
def C(h):
    return ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255)


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def tien(c, k):                   # k < 1 tmavsie, k > 1 svetlejsie
    return tuple(max(0.0, min(1.0, v * k)) for v in c)


def sum3(p, mierka, posun=0.0):   # hladky sum -1..1
    return noise.noise(Vector((p[0] * mierka + posun, p[1] * mierka, p[2] * mierka)))


def voronoi(p, body):             # (vzdialenost k najblizsiemu, rozdiel k druhemu = 0 na svoch, index)
    d = sorted((math.dist(p, b), i) for i, b in enumerate(body))
    return d[0][0], d[1][0] - d[0][0], d[0][1]


def material(meno, drsnost=0.75, kov=0.0):
    if meno in _maty:
        return _maty[meno]
    m = bpy.data.materials.new(meno)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = drsnost
    b.inputs['Metallic'].default_value = kov
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'Col'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    m.use_backface_culling = False            # listky su obojstranne
    _maty[meno] = m
    return m


def _pridaj(rodic, mat, vrch, plochy, farby):
    s = _siete.setdefault((rodic, mat), [[], [], []])
    o = len(s[0])
    s[0].extend(vrch)
    s[1].extend([tuple(i + o for i in f) for f in plochy])
    s[2].extend(farby)


# ---------- hladka interpolacia klucovych bodov (Catmull-Rom) ----------
def hladko(body, n):
    out = []
    for i in range(len(body) - 1):
        p0, p1, p2, p3 = body[max(i - 1, 0)], body[i], body[i + 1], body[min(i + 2, len(body) - 1)]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t * t * t) for j in range(len(p1))))
    out.append(tuple(body[-1]))
    return out


# ---------- telo z prierezov ----------
# prierezy: [(z, y_stredu, polomer_x, polomer_hore, polomer_dole), ...] zoradene podla z od zadu dopredu
# farba(p, a, u) -> (r,g,b); a = uhol okolo (pi/2 = chrbat, -pi/2 = brucho), u = 0 zadok .. 1 predok
# tvar(p, a, u) -> nasobok polomeru (vypukliny, svy panciera)
def _prierez(pr, u):
    i = min(int(u * (len(pr) - 1)), len(pr) - 2)
    t = u * (len(pr) - 1) - i
    return tuple(pr[i][j] + (pr[i + 1][j] - pr[i][j]) * t for j in range(5))


def na_povrchu(pr, u, a, odsad=0.0):
    z, y, rx, rh, rd = _prierez(pr, u)
    ry = rh if math.sin(a) >= 0 else rd
    n = Vector((math.cos(a) / max(rx, 1e-4), math.sin(a) / max(ry, 1e-4), 0)).normalized()
    return Vector((math.cos(a) * rx, y + math.sin(a) * ry, z)) + n * odsad, n


def loft(rodic, mat, prierezy, farba, K=18, N=4, tvar=None, posun=(0, 0, 0)):
    pr = hladko(prierezy, N)
    P = Vector(posun)
    vrch, farby, plochy = [], [], []
    for i, (z, y, rx, rh, rd) in enumerate(pr):
        u = i / (len(pr) - 1)
        for j in range(K):
            a = j / K * math.tau
            ry = rh if math.sin(a) >= 0 else rd
            p = (math.cos(a) * rx, y + math.sin(a) * ry, z)
            if tvar:
                k = tvar(p, a, u)
                p = (p[0] * k, y + (p[1] - y) * k, z)
            vrch.append(Vector(p) + P)
            farby.append(farba(p, a, u))
    for i in range(len(pr) - 1):
        for j in range(K):
            a, b = i * K, (i + 1) * K
            plochy.append((a + j, a + (j + 1) % K, b + (j + 1) % K, b + j))
    for i, otoc in ((0, True), (len(pr) - 1, False)):          # uzavriet konce
        z, y = pr[i][0], pr[i][1]
        c = len(vrch)
        vrch.append(Vector((0, y, z)) + P)
        farby.append(farba((0, y, z), 0, 0 if otoc else 1))
        for j in range(K):
            f = (i * K + j, i * K + (j + 1) % K, c)
            plochy.append(f[::-1] if otoc else f)
    _pridaj(rodic, mat, vrch, plochy, farby)
    return pr


# ---------- rurka cez body [(x, y, z, polomer), ...]; farba(p, u, a) ----------
def trubica(rodic, mat, body, farba, K=9, N=4, splost=1.0):
    B = hladko(body, N)
    P = [Vector(b[:3]) for b in B]
    vrch, farby, plochy = [], [], []
    n1 = None
    for i, (p, b) in enumerate(zip(P, B)):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if n1 is None:
            ref = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((0, 0, 1))
            n1 = ref.cross(t).normalized()
        else:
            n1 = (n1 - t * n1.dot(t)).normalized()             # bez krutenia
        n2 = t.cross(n1).normalized()
        for j in range(K):
            a = j / K * math.tau
            q = p + (n1 * math.cos(a) + n2 * math.sin(a) * splost) * max(b[3], 0.001)
            vrch.append(q)
            farby.append(farba(q, i / (len(B) - 1), a))
    for i in range(len(B) - 1):
        for j in range(K):
            a, b = i * K, (i + 1) * K
            plochy.append((a + j, a + (j + 1) % K, b + (j + 1) % K, b + j))
    for i, otoc in ((0, True), (len(B) - 1, False)):
        c = len(vrch)
        vrch.append(P[i])
        farby.append(farba(P[i], 0 if otoc else 1, 0))
        for j in range(K):
            f = (i * K + j, i * K + (j + 1) % K, c)
            plochy.append(f[::-1] if otoc else f)
    _pridaj(rodic, mat, vrch, plochy, farby)


def gula(rodic, mat, poz, rozmer, farba, U=12, V=8):
    """elipsoid; rozmer = polomery (x, y, z); farba je trojica alebo funkcia (jednotkovy smer) -> trojica"""
    vrch, farby, plochy = [], [], []
    for v in range(V + 1):
        fi = -math.pi / 2 + math.pi * v / V
        for u in range(U):
            a = u / U * math.tau
            d = (math.cos(fi) * math.cos(a), math.sin(fi), math.cos(fi) * math.sin(a))
            vrch.append(Vector((poz[0] + d[0] * rozmer[0], poz[1] + d[1] * rozmer[1], poz[2] + d[2] * rozmer[2])))
            farby.append(farba(d) if callable(farba) else farba)
    for v in range(V):
        for u in range(U):
            a, b = v * U, (v + 1) * U
            plochy.append((a + u, b + u, b + (u + 1) % U, a + (u + 1) % U))
    _pridaj(rodic, mat, vrch, plochy, farby)


def list_(rodic, mat, zaklad, smer, normala, dlzka, sirka, farba_a, farba_b, prehyb=0.12, ohyb=0.0, kmen=0.82, spic=1.0):
    """pierko / supina / stetina: tenky listok od 'zaklad' smerom 'smer'; farba prechadza od a (koren) po b (spicka),
    stred (os pierka) je tmavsi (kmen < 1). ohyb = spicka klesa proti normale (m)."""
    Z, S, N = Vector(zaklad), Vector(smer).normalized(), Vector(normala).normalized()
    B = S.cross(N).normalized()
    N = B.cross(S).normalized()
    stanice = [(0.0, 0.35), (0.3, 0.95), (0.62, 1.0), (0.86, 0.68 / spic)]
    vrch, farby, plochy = [], [], []
    for t, w in stanice:
        s = Z + S * (dlzka * t) - N * (ohyb * t * t)
        f = mix(farba_a, farba_b, smooth(0.25, 0.95, t))
        vrch += [s - B * (sirka * 0.5 * w), s + N * (sirka * prehyb), s + B * (sirka * 0.5 * w)]
        farby += [f, tien(f, kmen), f]
    vrch.append(Z + S * dlzka - N * ohyb)
    farby.append(farba_b)
    for i in range(len(stanice) - 1):
        a, b = i * 3, (i + 1) * 3
        plochy += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1)]
    k = (len(stanice) - 1) * 3
    plochy += [(k, k + 1, len(vrch) - 1), (k + 1, k + 2, len(vrch) - 1)]
    _pridaj(rodic, mat, vrch, plochy, farby)


def export(meno):
    tri = 0
    for i, ((rodic, mat), (vrch, plochy, farby)) in enumerate(_siete.items()):
        me = bpy.data.meshes.new(f'{meno}_{i}')
        me.from_pydata([G(*v) for v in vrch], [], plochy)
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for j, f in enumerate(farby):
            h = (int(max(0, min(1, f[0])) * 255) << 16) | (int(max(0, min(1, f[1])) * 255) << 8) | int(max(0, min(1, f[2])) * 255)
            a.data[j].color = srgb(h)
        me.materials.append(mat)
        for p in me.polygons:
            p.use_smooth = True
        me.validate()
        o = bpy.data.objects.new(f'{meno}_{i}', me)
        bpy.context.collection.objects.link(o)
        o.parent = rodic
        tri += sum(len(p.vertices) - 2 for p in me.polygons)
    cesta = os.path.join(VON, meno + '.glb')
    bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_apply=True, export_yup=True,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                              export_draco_color_quantization=10)
    print('HOTOVO', cesta, os.path.getsize(cesta), 'B,', tri, 'trojuholnikov,', len(_siete), 'sieti')
