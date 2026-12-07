# Pomocna kniznica na ludi (pirati, namornici): tvary s farbami vo vrcholoch, vahy na kosti, kostra.
#
# SURADNICE: ako src/postava.js - x doprava, y hore, postava pozera na -Z. Vsetko je ABSOLUTNE (y = 0 je zem).
# KOSTI:     vsetky mieria v Blenderi hore s roll 0 -> lokalne osi kosti = osi hry. Rotacie v animaciach su teda
#            tie iste cisla ako v hrac.js (kladne rotation.x hodi visiacu koncatinu dopredu).
# DIELY:     kazdy diel (kosela, klobuk, brada...) je jeden mesh; hra si z nich zlozi variant (src/ludia.js).
import bpy, bmesh, math, random
from mathutils import Vector

TAU = math.tau
S = 0.1       # stehno: odsadenie od stredu
RAM = 0.23    # rameno

# meno: (poloha v pokoji, rodic)
KOSTI = {
    'koren': ((0, 0, 0), None),
    'boky': ((0, 0.95, 0), 'koren'),
    'chrbat': ((0, 1.03, 0), 'boky'),
    'hrud': ((0, 1.23, 0), 'chrbat'),
    'krk': ((0, 1.50, 0), 'hrud'),
    'hlava': ((0, 1.61, 0), 'krk'),
}
for _s, _st in ((-1, 'L'), (1, 'P')):
    KOSTI.update({
        'rameno_' + _st: ((RAM * _s, 1.45, 0), 'hrud'),
        'laket_' + _st: ((RAM * _s, 1.15, 0), 'rameno_' + _st),
        'dlan_' + _st: ((RAM * _s, 0.89, 0), 'laket_' + _st),
        'drziak_' + _st: ((RAM * _s, 0.84, -0.02), 'dlan_' + _st),
        'stehno_' + _st: ((S * _s, 0.93, 0), 'boky'),
        'koleno_' + _st: ((S * _s, 0.47, 0), 'stehno_' + _st),
        'chodidlo_' + _st: ((S * _s, 0.07, 0), 'koleno_' + _st),
    })


def G(p):                                    # hra -> Blender
    return Vector((p[0], -p[2], p[1]))


def lin(h):                                  # 0xRRGGBB -> linearne RGB
    def k(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (k(h >> 16 & 255), k(h >> 8 & 255), k(h & 255))


def zmiesaj(a, b, t):                        # zmes dvoch farieb 0xRRGGBB
    return sum(int((a >> s & 255) * (1 - t) + (b >> s & 255) * t) << s for s in (16, 8, 0))


def hladko(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def sum3(p, hustota=1.0):                    # lacny deterministicky sum -1..1
    x, y, z = (c * hustota for c in p)
    return (math.sin(x * 91.7 + y * 47.3 + z * 63.1) + math.sin(x * 37.9 - y * 83.3 + z * 29.7)) * 0.5


# ---------- vahy na kosti ----------
def retaz(kosti, hranice, sirky):
    """Vahy podla vysky: kosti zhora dole, medzi nimi hranice y s plynulym prechodom +-sirka."""
    def f(p):
        y = p[1]
        for i, (h, w) in enumerate(zip(hranice, sirky)):
            if y >= h + w:
                return {kosti[i]: 1}
            if y > h - w:
                t = hladko(h - w, h + w, y)
                return {kosti[i]: t, kosti[i + 1]: 1 - t}
        return {kosti[-1]: 1}
    return f


TRUP = retaz(['hrud', 'chrbat', 'boky'], [1.26, 1.07], [0.07, 0.05])


def RUKA(st):
    return retaz(['hrud', 'rameno_' + st, 'laket_' + st, 'dlan_' + st], [1.475, 1.15, 0.885], [0.02, 0.055, 0.02])


def NOHA(st):
    return retaz(['boky', 'stehno_' + st, 'koleno_' + st, 'chodidlo_' + st], [0.93, 0.47, 0.095], [0.05, 0.065, 0.025])


# ---------- diely ----------
class Diel:
    """Zbiera tvary jedneho dielu (vrcholy, steny, farby, vahy) a na konci z nich spravi mesh."""
    vsetky = {}

    def __init__(self, meno):
        self.v, self.f, self.c, self.w = [], [], [], []
        Diel.vsetky[meno] = self

    def plocha(self, riadky, farba, vaha, zavri=True, konce=(True, True), diera=None, tien=None):
        """Plocha z radov bodov. farba = 0xRRGGBB alebo f(bod); vaha = meno kosti alebo f(bod);
        diera(stred_steny) -> True = stenu vynechaj; tien(bod) -> nasobok jasu."""
        bm = bmesh.new()
        V = [[bm.verts.new(Vector(p)) for p in r] for r in riadky]
        n = len(riadky[0])
        for j in range(len(V) - 1):
            for i in range(n if zavri else n - 1):
                k = (i + 1) % n
                st = (V[j][i], V[j][k], V[j + 1][k], V[j + 1][i])
                if diera and diera(sum((v.co for v in st), Vector()) / 4):
                    continue
                if len({tuple(round(c, 5) for c in v.co) for v in st}) > 2:
                    bm.faces.new(st)
        for kruh, ano in ((V[0], konce[0]), (V[-1], konce[1])):
            if ano and zavri:
                c = bm.verts.new(sum((v.co for v in kruh), Vector()) / n)
                for i in range(n):
                    bm.faces.new((kruh[i], kruh[(i + 1) % n], c))
        self._pridaj(bm, farba, vaha, tien)

    def _pridaj(self, bm, farba, vaha, tien):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.normal_update()
        bm.verts.index_update()
        zaklad = len(self.v)
        mapa = {}
        for v in bm.verts:
            if not v.link_faces:
                continue
            p = v.co
            mapa[v.index] = zaklad + len(mapa)
            h = farba(p) if callable(farba) else farba
            # zapecene tienovanie: spodky tmavsie, vrchy svetlejsie + jemna "latkova" zrnitost
            k = 0.90 + 0.12 * v.normal.y + 0.045 * sum3(p)
            if tien:
                k *= tien(p)
            self.v.append(p.copy())
            self.c.append(tuple(min(1.0, c * k) for c in lin(h)))
            self.w.append({vaha: 1} if isinstance(vaha, str) else vaha(p))
        for f in bm.faces:
            self.f.append([mapa[v.index] for v in f.verts])
        bm.free()

    def rura(self, body, farba, vaha, K=8, na=1, konce=(True, True), **kw):
        """Hladka rurka cez body (x, y, z, polomer)."""
        K = max(3, round(K * 0.8))                      # setrime trojuholniky
        Q = cr(body, na) if na > 1 else body
        riadky, n1 = [], None
        for i, q in enumerate(Q):
            t = (Vector(Q[min(i + 1, len(Q) - 1)][:3]) - Vector(Q[max(i - 1, 0)][:3])).normalized()
            if n1 is None:
                n1 = t.orthogonal().normalized()
            n1 = (n1 - t * n1.dot(t)).normalized()
            n2 = t.cross(n1)
            p, r = Vector(q[:3]), max(q[3], 0.0004)
            riadky.append([tuple(p + (n1 * math.cos(j / K * TAU) + n2 * math.sin(j / K * TAU)) * r) for j in range(K)])
        self.plocha(riadky, farba, vaha, konce=konce, **kw)

    def loft(self, prierezy, farba, vaha, K=16, na=1, konce=(True, True), **kw):
        """Teleso zo zvislych prierezov (y, rx, rz, cx, cz)."""
        Q = cr(prierezy, na) if na > 1 else prierezy
        K = max(8, round(K * 0.8))
        riadky = [[(cx + rx * math.sin(j / K * TAU), y, cz - rz * math.cos(j / K * TAU)) for j in range(K)]
                  for y, rx, rz, cx, cz in Q]
        self.plocha(riadky, farba, vaha, konce=konce, **kw)

    def gula(self, poz, rozmer, farba, vaha, segm=8, **kw):
        segm = max(4, round(segm * 0.8))
        n = max(3, segm // 2)
        riadky = []
        for j in range(n + 1):
            th = 0.02 + (math.pi - 0.04) * j / n
            riadky.append([(poz[0] + rozmer[0] / 2 * math.sin(th) * math.sin(i / segm * TAU),
                            poz[1] + rozmer[1] / 2 * math.cos(th),
                            poz[2] - rozmer[2] / 2 * math.sin(th) * math.cos(i / segm * TAU)) for i in range(segm)])
        self.plocha(riadky, farba, vaha, **kw)

    def kocka(self, poz, rozmer, farba, vaha, rot=None):
        h = [c / 2 for c in rozmer]
        riadky = []
        for y in (-h[1], h[1]):
            r = [Vector((-h[0], y, -h[2])), Vector((h[0], y, -h[2])), Vector((h[0], y, h[2])), Vector((-h[0], y, h[2]))]
            riadky.append([tuple(Vector(poz) + (rot @ p if rot else p)) for p in r])
        self.plocha(riadky, farba, vaha)

    def objekt(self, meno, mat, kostra=None):
        me = bpy.data.meshes.new(meno)
        me.from_pydata([G(p) for p in self.v], [], self.f)
        me.materials.append(mat)
        for p in me.polygons:
            p.use_smooth = True
        farby = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for i, c in enumerate(self.c):
            farby.data[i].color = (*c, 1.0)
        me.color_attributes.active_color = farby
        o = bpy.data.objects.new(meno, me)
        bpy.context.collection.objects.link(o)
        if kostra:
            skupiny = {}
            for i, w in enumerate(self.w):
                naj = sorted(w.items(), key=lambda kv: -kv[1])[:4]
                spolu = sum(x for _, x in naj) or 1
                for kost, x in naj:
                    if x > 0.001:
                        g = skupiny.get(kost) or o.vertex_groups.new(name=kost)
                        skupiny[kost] = g
                        g.add([i], x / spolu, 'REPLACE')
            o.parent = kostra
            o.modifiers.new('kostra', 'ARMATURE').object = kostra
        return o


def cr(body, na):
    """Catmull-Rom: zahusti zoznam n-tic (kazdy usek na `na` casti)."""
    P = [body[0]] + list(body) + [body[-1]]
    von = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(na):
            t = k / na
            von.append(tuple(0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t +
                                    (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t) for m in range(len(b))))
    von.append(tuple(body[-1]))
    return von


def material(meno='latka'):
    m = bpy.data.materials.new(meno)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.72
    uzol = m.node_tree.nodes.new('ShaderNodeVertexColor')
    uzol.layer_name = 'Col'
    m.node_tree.links.new(uzol.outputs['Color'], b.inputs['Base Color'])
    return m


def kostra():
    arm = bpy.data.armatures.new('kostra')
    o = bpy.data.objects.new('kostra', arm)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    for meno, (poz, rodic) in KOSTI.items():
        b = arm.edit_bones.new(meno)
        b.head = G(poz)
        b.tail = G(poz) + Vector((0, 0, 0.06))          # hore (Blender Z), roll 0
        b.roll = 0
        if rodic:
            b.parent = arm.edit_bones[rodic]
    bpy.ops.object.mode_set(mode='OBJECT')
    return o
