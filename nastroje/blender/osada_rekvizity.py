# Rekvizity pirátskej osady Čierny zub (O3): sudy, debny, truhlice, sušiaky, postele, stoly, zbrane, lampáše...
# Každá rekvizita = jeden objekt `rek_<meno>` s počiatkom na zemi (stred pôdorysu), farby vo vrcholoch
# (tieň pri zemi, šum, každý diel o odtieň iný = „opotrebenie"), zaoblené (skosené) hrany.
# Súradnice HRY: x doprava, y hore, +z dopredu. Veľkosti v metroch.
# Spustenie: "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python nastroje/blender/osada_rekvizity.py
# Výstup: modely/osada/rekvizity.glb  (+ modely/osada/rekvizity.json = rozmery každej rekvizity pre JS)
import bpy, bmesh, math, os, random, sys, json
from mathutils import Vector, Matrix, noise

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from mob import G, srgb

VON = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modely', 'osada')
os.makedirs(VON, exist_ok=True)

# ---------- farby ----------
def C(h): return ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255)
DT, DR, DS, SIV = C(0x5a3c26), C(0x7a5634), C(0x9a7a52), C(0x857b6a)       # drevo tmave / stredne / svetle / vyblednute
KOV, KOVS, HRD = C(0x44474c), C(0x6c6f72), C(0x7a4a2c)
LANO, PLATNO, KOZA, KAMEN = C(0xb59d6c), C(0xcdc19b), C(0x5b3b27), C(0x7c776e)
SKLO, CERV, MOD, ZLATO, PAPIER = C(0x3f6650), C(0x8a3a2e), C(0x3e5a74), C(0xc9a23a), C(0xd9cca4)
MASO, RYBA, RYBA2, SIET, MESIAC = C(0x7a3328), C(0x9aa6a8), C(0xa08458), C(0x6d6c4c), C(0xe8dcc0)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def rotm(r):
    if isinstance(r, Matrix): return r
    return Matrix.Rotation(r[1], 3, 'Y') @ Matrix.Rotation(r[2], 3, 'Z') @ Matrix.Rotation(r[0], 3, 'X')


class Diel:
    """jedna rekvizita: zbiera vrcholy (suradnice hry), plochy a farby"""
    def __init__(self, meno):
        self.meno, self.V, self.F, self.Col = meno, [], [], []
        self.rng = random.Random(sum(ord(c) * (i + 3) for i, c in enumerate(meno)))

    # --- farba vrcholu: sum, tien pri zemi, svetlejsie hore ---
    def _farba(self, base, p, n, jit, var=0.15):
        k = 1 + var * noise.noise(Vector((p.x * 9 + 3.1, p.y * 9, p.z * 9))) + jit
        ao = 0.70 + 0.30 * smooth(0.0, 0.30, p.y)
        up = 0.9 + 0.1 * n.y
        return tuple(max(0.0, min(1.0, c * k * ao * up)) for c in base)

    def _raw(self, V, F, c, rot, base, jit, var=0.15, normals=None):
        R = rotm(rot)
        o = len(self.V)
        for i, v in enumerate(V):
            p = R @ Vector(v) + Vector(c)
            n = (R @ Vector(normals[i])) if normals else Vector((0, 1, 0))
            self.V.append(p)
            self.Col.append(self._farba(base(p) if callable(base) else base, p, n, jit, var))
        self.F.extend(tuple(i + o for i in f) for f in F)

    def _bm(self, bm, c, rot, col, jit, var=0.15):
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.verts.index_update()
        V = [(v.co.x, v.co.z, -v.co.y) for v in bm.verts]
        Nn = [(v.normal.x, v.normal.z, -v.normal.y) for v in bm.verts]
        F = [tuple(v.index for v in f.verts) for f in bm.faces]
        bm.free()
        j = self.rng.uniform(-jit, jit)
        self._raw(V, F, c, rot, col, j, var, Nn)

    def box(self, c, s, col, rot=(0, 0, 0), r=0.01, seg=1, jit=0.07, var=0.15):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts: v.co = Vector((v.co.x * s[0], v.co.y * s[2], v.co.z * s[1]))
        if r > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, min(s) * 0.45), segments=seg, affect='EDGES')
        bm.normal_update()
        self._bm(bm, c, rot, col, jit, var)

    def cyl(self, c, r, h, col, rot=(0, 0, 0), r2=None, seg=10, bev=0.0, jit=0.07, var=0.15):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
        if bev > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bev, r * 0.4, h * 0.4), segments=1, affect='EDGES')
        bm.normal_update()
        self._bm(bm, c, rot, col, jit, var)

    def sph(self, c, r, col, s=(1, 1, 1), rot=(0, 0, 0), seg=8, jit=0.07, var=0.15):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(4, seg // 2 + 1), radius=r)
        for v in bm.verts: v.co = Vector((v.co.x * s[0], v.co.y * s[2], v.co.z * s[1]))
        bm.normal_update()
        self._bm(bm, c, rot, col, jit, var)

    def bar(self, a, b, r, col, seg=6, jit=0.06, var=0.12):
        a, b = Vector(a), Vector(b)
        d = b - a
        L = d.length
        if L < 1e-5: return
        M = Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix()
        self.cyl((a + b) / 2, r, L, col, rot=M, seg=seg, jit=jit, var=var)

    def lathe(self, prof, c, col, seg=14, th=(0.0, math.tau), rot=(0, 0, 0), jit=0.07, var=0.15, cols=None):
        """tocene teleso: prof = [(polomer, y)...]; col(theta, y) alebo trojica; (0,y) na koncoch uzavrie"""
        V, N, F = [], [], []
        nz = len(prof)
        for k in range(seg + 1):
            t = th[0] + (th[1] - th[0]) * k / seg
            for i, (r, y) in enumerate(prof):
                V.append((math.cos(t) * r, y, math.sin(t) * r))
                N.append((math.cos(t), 0.2, math.sin(t)))
        for k in range(seg):
            for i in range(nz - 1):
                a, b = k * nz + i, (k + 1) * nz + i
                F.append((a, b, b + 1, a + 1))
        base = (lambda p, c=c: col) if not callable(col) else None
        if callable(col):                                     # farba podla uhla a vysky (dosky suda...)
            fn = col
            cc = Vector(c)
            def base_fn(p, fn=fn, cc=cc, R=rotm(rot)):
                q = R.inverted() @ (p - cc)
                return fn(math.atan2(q.z, q.x) % math.tau, q.y)
            self._raw(V, F, c, rot, base_fn, self.rng.uniform(-jit, jit), var, N)
        else:
            self._raw(V, F, c, rot, col, self.rng.uniform(-jit, jit), var, N)

    def torus(self, c, R, r, col, rot=(0, 0, 0), seg=14, seg2=5, th=(0.0, math.tau), jit=0.06, var=0.12):
        V, N, F = [], [], []
        for k in range(seg + 1):
            t = th[0] + (th[1] - th[0]) * k / seg
            for j in range(seg2):
                u = j / seg2 * math.tau
                rr = R + math.cos(u) * r
                V.append((math.cos(t) * rr, math.sin(u) * r, math.sin(t) * rr))
                N.append((math.cos(t) * math.cos(u), math.sin(u), math.sin(t) * math.cos(u)))
        for k in range(seg):
            for j in range(seg2):
                a, b = k * seg2 + j, (k + 1) * seg2 + j
                F.append((a, b, b - j + (j + 1) % seg2, a - j + (j + 1) % seg2))
        self._raw(V, F, c, rot, col, self.rng.uniform(-jit, jit), var, N)

    def platno(self, fn, nu, nv, col, jit=0.05, var=0.2):
        """plocha z funkcie fn(u, v) -> (x, y, z), u,v v 0..1 (plachta, hojdacia siet, prikrovka)"""
        V, F = [], []
        for i in range(nu + 1):
            for j in range(nv + 1):
                V.append(fn(i / nu, j / nv))
        for i in range(nu):
            for j in range(nv):
                a, b = i * (nv + 1) + j, (i + 1) * (nv + 1) + j
                F.append((a, b, b + 1, a + 1))
        self._raw(V, F, (0, 0, 0), (0, 0, 0), col, self.rng.uniform(-jit, jit), var, [(0, 1, 0)] * len(V))

    def drevo(self):
        return self.rng.choice([DT, DR, DR, DS, SIV])

    def hotovo(self):
        bm = bmesh.new()
        for v in self.V: bm.verts.new(G(*v))
        bm.verts.ensure_lookup_table()
        for f in self.F:
            try: bm.faces.new([bm.verts[i] for i in f])
            except ValueError: pass
        me = bpy.data.meshes.new('rek_' + self.meno)
        bm.to_mesh(me)
        bm.free()
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for j, f in enumerate(self.Col):
            h = (int(f[0] * 255) << 16) | (int(f[1] * 255) << 8) | int(f[2] * 255)
            a.data[j].color = srgb(h)
        me.materials.append(MAT)
        for p in me.polygons: p.use_smooth = True
        o = bpy.data.objects.new('rek_' + self.meno, me)
        bpy.context.collection.objects.link(o)
        xs = [v.x for v in self.V]; ys = [v.y for v in self.V]; zs = [v.z for v in self.V]
        return o, sum(len(p.vertices) - 2 for p in me.polygons), [round(max(xs) - min(xs), 2), round(max(ys), 2), round(max(zs) - min(zs), 2)]


def material():
    m = bpy.data.materials.new('rekvizity')
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.85
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'Col'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    m.use_backface_culling = False
    return m


# =====================================================================================================
REG = {}
def rek(f):
    REG[f.__name__] = f
    return f


# ---------- sudy ----------
def _sud(P, hlavne, obruce, hoop_col, vrch=0.9, rr=0.34, re=0.27, th=(0, math.tau), c=(0, 0, 0), rot=(0, 0, 0), seg=14):
    def r(y): return re + (rr - re) * math.sin(math.pi * y / vrch)
    ys = [0, vrch * 0.12, vrch * 0.3, vrch * 0.5, vrch * 0.7, vrch * 0.88, vrch]
    prof = [(0.0, 0.0)] + [(r(y), y) for y in ys] + [(r(vrch) * 0.93, vrch + 0.012), (0.0, vrch + 0.012)]
    d = P.rng
    tony = [d.uniform(0.88, 1.08) for _ in range(seg)]
    def col(t, y):
        s = int(t / math.tau * seg) % seg
        return tuple(min(1, x * tony[s]) for x in hlavne)
    P.lathe(prof, c, col, seg=seg, th=th, rot=rot, var=0.12)
    if rot == (0, 0, 0):
        for y in obruce:
            P.torus((c[0], c[1] + y, c[2]), r(y) + 0.004, 0.014, hoop_col, seg=seg, th=th)


@rek
def sud_rum(P):
    _sud(P, DR, [0.1, 0.28, 0.62, 0.8], KOV)
    P.cyl((0.22, 0.46, 0.0), 0.02, 0.08, KOVS, rot=(0, 0, math.pi / 2), seg=6)          # cap (spunt)
    P.sph((0, 0.49, 0.335), 0.04, DT, s=(1, 1, 0.5), seg=6)
    P.box((0, 0.5, 0.335), (0.17, 0.12, 0.012), PAPIER, r=0.004, jit=0.03)               # papierovy stitok
    P.box((0, 0.5, 0.341), (0.11, 0.015, 0.004), CERV, r=0.001, jit=0.0)


@rek
def sud_voda(P):
    _sud(P, DS, [0.12, 0.3, 0.6, 0.78], LANO)
    P.cyl((0, 0.905, 0), 0.24, 0.012, SIV, seg=10)
    P.box((0.0, 0.915, 0.0), (0.46, 0.012, 0.07), DT, r=0.003)


@rek
def sud_prach(P):
    _sud(P, DT, [0.1, 0.45, 0.8], KOV)
    P.torus((0, 0.45, 0), 0.352, 0.02, CERV, seg=14)                                    # cerveny pas = pozor, prach
    P.box((0, 0.9, 0), (0.5, 0.01, 0.08), KOVS, r=0.003)


@rek
def sud_rozbity(P):
    # lezi na boku, hore chybaju dosky; vedla neho odlomene dosky a obruc
    _sud(P, DR, [], KOV, c=(0, 0.34, 0), rot=(0, 0, math.pi / 2), th=(math.radians(75), math.radians(75 + 215)), seg=14)
    P.torus((-0.25, 0.34, 0), 0.325, 0.014, KOV, rot=(0, 0, math.pi / 2), seg=14, th=(math.radians(75), math.radians(290)))
    for a, b in (((0.0, 0.0, 0.75), (0.5, 0.05, 0.95)), ((-0.1, 0.0, 0.8), (-0.55, 0.05, 1.0)), ((0.3, 0.0, -0.7), (0.7, 0.04, -0.95))):
        P.bar(a, b, 0.025, P.drevo(), seg=4)
    P.torus((0.9, 0.012, -0.5), 0.3, 0.012, KOV, rot=(0.0, 0.0, 0.0), seg=12)
    P.cyl((0.0, 0.34, 0.0), 0.2, 0.02, DT, rot=(0, 0, math.pi / 2), seg=8)


@rek
def sudy_stoh(P):                                                                      # 3 sudy: 2 dole, 1 hore
    for x in (-0.37, 0.37):
        _sud(P, P.drevo(), [0.12, 0.3, 0.6, 0.78], KOV, vrch=0.9, c=(x, 0, 0))
    # horny sud lezi na boku
    _lezaty(P, P.drevo(), (0, 0.9, 0))


def _lezaty(P, hlavne, c):
    """sud lezi na boku (os v smere z)"""
    seg = 12
    tony = [P.rng.uniform(0.9, 1.08) for _ in range(seg)]
    prof = [(0.0, -0.45), (0.27, -0.45), (0.31, -0.3), (0.34, 0), (0.31, 0.3), (0.27, 0.45), (0.0, 0.45)]
    P.lathe(prof, c, lambda t, y: tuple(min(1, x * tony[int(t / math.tau * seg) % seg]) for x in hlavne), seg=seg, rot=(math.pi / 2, 0, 0))
    for y in (-0.33, -0.12, 0.12, 0.33):
        P.torus((c[0], c[1], c[2] + y), 0.31 + 0.03 * (1 - abs(y) / 0.45), 0.014, KOV, rot=(math.pi / 2, 0, 0), seg=12)


# ---------- debny a truhlice ----------
def _debna(P, w, h, d, c=(0, 0, 0), otvorena=False):
    x0 = c[0]
    n = max(2, int(h / 0.13))
    for i in range(n):                                    # jednotlive dosky po stranach
        y = c[1] + (i + 0.5) * h / n
        col = P.drevo()
        P.box((x0, y, c[2] + d / 2 - 0.01), (w - 0.02, h / n - 0.006, 0.025), col, r=0.004, jit=0.09)
        P.box((x0, y, c[2] - d / 2 + 0.01), (w - 0.02, h / n - 0.006, 0.025), P.drevo(), r=0.004, jit=0.09)
        P.box((x0 + w / 2 - 0.01, y, c[2]), (0.025, h / n - 0.006, d - 0.02), P.drevo(), r=0.004, jit=0.09)
        P.box((x0 - w / 2 + 0.01, y, c[2]), (0.025, h / n - 0.006, d - 0.02), P.drevo(), r=0.004, jit=0.09)
    P.box((x0, c[1] + 0.012, c[2]), (w - 0.03, 0.025, d - 0.03), DT, r=0.004)
    for sx in (-1, 1):                                    # rohove laty
        for sz in (-1, 1):
            P.box((x0 + sx * (w / 2 - 0.02), c[1] + h / 2, c[2] + sz * (d / 2 - 0.02)), (0.045, h, 0.045), DT, r=0.006)
    return n


@rek
def debna(P):
    _debna(P, 0.7, 0.5, 0.5)
    P.box((0, 0.515, 0), (0.72, 0.03, 0.52), P.drevo(), r=0.006)                       # veko
    for x in (-0.22, 0.22): P.box((x, 0.535, 0), (0.07, 0.015, 0.54), DT, r=0.003)
    P.box((0.0, 0.33, 0.255), (0.1, 0.05, 0.01), PAPIER, r=0.002, jit=0.02)             # stitok


@rek
def debna_otvorena(P):
    _debna(P, 0.7, 0.5, 0.5)
    P.box((0.0, 0.7, -0.38), (0.72, 0.03, 0.5), DR, rot=(-1.15, 0, 0), r=0.006)          # veko opreté dozadu
    for i in range(14):                                                                 # koristi: mince a prstene
        a = P.rng.uniform(0, math.tau); r = P.rng.uniform(0, 0.22)
        P.cyl((math.cos(a) * r, 0.47 + P.rng.uniform(0, 0.05), math.sin(a) * r * 0.7), 0.035, 0.012, ZLATO, rot=(P.rng.uniform(-0.4, 0.4), 0, P.rng.uniform(-0.4, 0.4)), seg=8, var=0.1)
    P.sph((-0.12, 0.52, 0.06), 0.07, CERV, s=(1, 0.8, 1), seg=7)                         # vrecko / klenot
    P.cyl((0.18, 0.55, -0.05), 0.03, 0.11, SKLO, seg=6)                                  # flasa
    P.box((0.0, 0.5, 0.1), (0.4, 0.04, 0.18), C(0x8a2a2a), rot=(0, 0.3, 0), r=0.015)     # latka


def _truhlica(P, w, h, d, drevo, kov, zamok, pasy=2, mosadz=False):
    n = 3
    for i in range(n):
        P.box((0, (i + 0.5) * h / n, 0), (w, h / n - 0.004, d), drevo, r=0.008, jit=0.06)
    # oblukove veko = polvalec v smere x
    arch(P, w, d, h, drevo)
    for s in range(pasy):
        x = (-0.5 + (s + 0.5) / pasy) * w * 0.75
        P.box((x, h / 2, d / 2 + 0.003), (0.05, h * 0.98, 0.012), kov, r=0.003)
        P.box((x, h / 2, -d / 2 - 0.003), (0.05, h * 0.98, 0.012), kov, r=0.003)
        arch(P, 0.05, d + 0.014, h, kov, pos=x, r_extra=0.012)
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.box((sx * (w / 2 - 0.01), 0.07, sz * (d / 2 - 0.01)), (0.06, 0.14, 0.06), kov, r=0.006)
    P.box((0, h * 0.95, d / 2 + 0.012), zamok[0], zamok[1], r=0.004, jit=0.02)         # zamok
    P.cyl((0, h * 0.93, d / 2 + 0.02), 0.012, 0.01, DT, rot=(math.pi / 2, 0, 0), seg=5)
    if mosadz:
        for sx in (-1, 1):
            P.sph((sx * (w / 2 + 0.005), h + 0.0, d / 2 - 0.02), 0.03, ZLATO, seg=6)
            P.sph((sx * (w / 2 + 0.005), h + 0.0, -d / 2 + 0.02), 0.03, ZLATO, seg=6)


def arch(P, w, d, h, col, pos=0.0, r_extra=0.0):
    """oblukove veko truhlice: valec s osou v smere x, polovica nad vrchom"""
    prof = [(0.0, -w / 2), (d / 2 + r_extra, -w / 2), (d / 2 + r_extra, w / 2), (0.0, w / 2)]
    # tocime profil okolo osi x: pouzijeme lathe okolo y a otocime ho
    n = 8
    for i in range(n):
        a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
        p0 = (pos, h + math.sin(a0) * (d / 2 + r_extra) * 0.55, math.cos(a0) * (d / 2 + r_extra))
        p1 = (pos, h + math.sin(a1) * (d / 2 + r_extra) * 0.55, math.cos(a1) * (d / 2 + r_extra))
        am = (a0 + a1) / 2
        stred = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2)
        dl = math.dist(p0, p1) + 0.012
        P.box(stred, (w - 0.01 if r_extra == 0 else w, 0.03, dl), col, rot=(math.atan2(p1[1] - p0[1], -(p1[2] - p0[2])), 0, 0), r=0.004, jit=0.04)


@rek
def truhlica(P):
    _truhlica(P, 0.9, 0.42, 0.55, DR, KOV, ((0.07, 0.09, 0.012), KOVS))


@rek
def truhlica_zamknuta(P):
    _truhlica(P, 0.95, 0.45, 0.58, DT, KOV, ((0.1, 0.12, 0.016), KOV), pasy=3)
    P.torus((0.0, 0.34, 0.31), 0.04, 0.008, KOVS, rot=(math.pi / 2, 0, 0), seg=8)       # skoba
    P.box((0, 0.2, 0.31), (0.14, 0.1, 0.02), KOVS, r=0.006)                              # velky zamok
    P.torus((0.0, 0.27, 0.32), 0.035, 0.009, KOV, rot=(0, 0, 0), seg=8, th=(0, math.pi))
    P.sph((0.31, 0.46, 0.0), 0.03, KOV, seg=6)                                           # nit


@rek
def truhlica_kapitan(P):
    _truhlica(P, 1.15, 0.55, 0.65, C(0x3a2416), KOVS, ((0.12, 0.14, 0.02), ZLATO), pasy=3, mosadz=True)
    P.cyl((0.0, 0.41, 0.33), 0.05, 0.01, ZLATO, rot=(math.pi / 2, 0, 0), seg=10)         # medailon
    P.sph((0.0, 0.41, 0.34), 0.03, CERV, s=(1, 1, 0.4), seg=6)


# ---------- susiaky, udiaren, siete ----------
def _stojky(P, sirka=2.4, vyska=1.7):
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.bar((sx * sirka / 2, 0, sz * 0.32), (sx * sirka / 2 * 0.98, vyska, 0.0), 0.035, P.drevo(), seg=6)
    P.bar((-sirka / 2 - 0.1, vyska, 0), (sirka / 2 + 0.1, vyska, 0), 0.032, DS, seg=6)
    P.bar((-sirka / 2 + 0.1, vyska * 0.62, 0), (sirka / 2 - 0.1, vyska * 0.62, 0), 0.028, DR, seg=6)
    P.bar((-sirka / 2 * 0.98, vyska * 0.35, -0.3), (-sirka / 2 * 0.98, vyska * 0.35, 0.3), 0.025, DT, seg=5)
    P.bar((sirka / 2 * 0.98, vyska * 0.35, -0.3), (sirka / 2 * 0.98, vyska * 0.35, 0.3), 0.025, DT, seg=5)


def _ryba(P, x, y, z, dl, col, strana=0.0):
    P.sph((x, y - dl * 0.5, z), dl * 0.12, col, s=(0.35, dl / (dl * 0.12) * 0.5, 0.9), rot=(0, 0, 0), seg=7, var=0.1)
    P.box((x, y - dl * 0.97, z), (0.005, dl * 0.18, dl * 0.17), col, rot=(0.4, 0, 0), r=0.001, jit=0.1)       # chvost
    P.cyl((x, y + 0.0, z), 0.004, 0.04, LANO, seg=4)                                                              # povraz


@rek
def susiak_ryby(P):
    _stojky(P)
    for i in range(9):
        x = -1.0 + i * 0.25
        _ryba(P, x + P.rng.uniform(-0.03, 0.03), 1.7, 0.0, P.rng.uniform(0.28, 0.4), P.rng.choice([RYBA, RYBA2, C(0xb6b09a)]))
    for i in range(7):
        x = -0.9 + i * 0.3
        _ryba(P, x, 1.05, 0.0, P.rng.uniform(0.25, 0.34), P.rng.choice([RYBA2, C(0x8e7a52)]))


@rek
def susiak_prazdny(P):
    _stojky(P)
    for i in range(3):
        P.cyl((-0.9 + i * 0.9, 1.7, 0.0), 0.004, 0.06, LANO, seg=4)


@rek
def susiak_maso(P):
    _stojky(P, 2.0, 1.7)
    for i in range(7):                                                                  # pasiky sveho masa
        x = -0.8 + i * 0.27
        dl = P.rng.uniform(0.35, 0.55)
        P.box((x, 1.68 - dl / 2, 0.0), (0.05, dl, 0.025), P.rng.choice([MASO, C(0x6a2a22), C(0x8a4a38)]), rot=(0, 0, P.rng.uniform(-0.05, 0.05)), r=0.01, jit=0.1, var=0.25)
        P.cyl((x, 1.69, 0.0), 0.004, 0.05, LANO, seg=4)
    for i in range(3):                                                                  # vacsie kusy (stehno) na dolnej tyci
        x = -0.6 + i * 0.6
        P.sph((x, 0.98, 0.0), 0.11, C(0x6a2e26), s=(0.7, 1.35, 0.7), seg=8, var=0.25)


@rek
def udiaren(P):
    # maly drevony domcek 1.7 x 1.5 x 2.2, otvor vpredu, v hornej casti haky s rybami
    w, d, h = 1.7, 1.5, 2.0
    for i in range(14):                                                                 # steny z dosiek
        x = -w / 2 + (i + 0.5) * w / 14
        c = P.drevo()
        P.box((x, h / 2, -d / 2), (w / 14 - 0.006, h, 0.04), c, r=0.004, jit=0.1)
        if abs(x) > 0.3: P.box((x, h * 0.45, d / 2), (w / 14 - 0.006, h * 0.9, 0.04), P.drevo(), r=0.004, jit=0.1)
    for i in range(12):
        z = -d / 2 + (i + 0.5) * d / 12
        P.box((-w / 2, h / 2, z), (0.04, h, d / 12 - 0.006), P.drevo(), r=0.004, jit=0.1)
        P.box((w / 2, h / 2, z), (0.04, h, d / 12 - 0.006), P.drevo(), r=0.004, jit=0.1)
    P.box((0, h * 0.97, d / 2), (0.64, 0.12, 0.05), DT, r=0.006)                         # nadvazok dveri
    for i in range(10):
        for sg in (-1, 1):
            t = (i + 0.5) / 10
            P.box((sg * t * (w / 2 + 0.2), h + 0.45 * (1 - t) + 0.02, 0), (0.2, 0.035, d + 0.3), P.rng.choice([DT, DR, SIV]), rot=(0, 0, -sg * 0.45), r=0.004, jit=0.1, var=0.25)
    P.cyl((0.0, h + 0.6, -0.15), 0.12, 0.55, C(0x6e665a), seg=7, r2=0.1)                  # komin
    P.cyl((0.0, h + 0.9, -0.15), 0.13, 0.05, KAMEN, seg=7)
    for i in range(5):                                                                    # ryby vo vnutri
        P.cyl((-0.5 + i * 0.25, 1.5, 0.0), 0.005, 0.3, LANO, seg=4)
        _ryba(P, -0.5 + i * 0.25, 1.5, 0.0, 0.28, RYBA2)
    P.box((0, 0.02, 0), (w - 0.1, 0.04, d - 0.1), C(0x2c2620), r=0.004)                  # sadza na podlahe


@rek
def siet_zavesena(P):
    for x in (-1.3, 1.3):
        P.bar((x, 0, 0), (x, 2.3, 0), 0.045, P.drevo(), seg=6)
    P.bar((-1.3, 2.2, 0), (1.3, 2.2, 0), 0.025, LANO, seg=5)
    nx, ny, r = 24, 11, 0.006
    def sag(x): return 0.0
    for i in range(nx + 1):
        x = -1.2 + i * 2.4 / nx
        P.bar((x, 2.2, 0), (x, 0.95 + 0.12 * math.sin(math.pi * i / nx), 0), r, SIET, seg=4, var=0.2)
    for j in range(ny + 1):
        y = 2.2 - j * 1.2 / ny * 1.0
        yy = y - (0.12 * math.sin(math.pi * 0.5) * (j / ny) if False else 0)
        P.bar((-1.2, y, 0), (1.2, y - 0.06 * (j / ny), 0), r, SIET, seg=4, var=0.2)
    for i in range(0, nx + 1, 2):
        x = -1.2 + i * 2.4 / nx
        P.sph((x, 2.15, 0.02), 0.035, C(0xcab98a), seg=6, var=0.1)                      # plavaky
    for i in range(0, nx + 1, 3):
        P.sph((-1.2 + i * 2.4 / nx, 0.93 + 0.12 * math.sin(math.pi * i / nx), 0.0), 0.03, KAMEN, seg=5)


@rek
def siet_kopa(P):
    for i in range(7):
        a = P.rng.uniform(0, math.tau); r = P.rng.uniform(0, 0.35)
        P.sph((math.cos(a) * r, 0.14 + P.rng.uniform(0, 0.12), math.sin(a) * r * 0.8), P.rng.uniform(0.18, 0.28), P.rng.choice([SIET, C(0x7a7656), C(0x5c5a40)]), s=(1, 0.6, 1), seg=8, var=0.3)
    for i in range(9):
        a = P.rng.uniform(0, math.tau); r = P.rng.uniform(0.1, 0.5)
        P.sph((math.cos(a) * r, 0.22 + P.rng.uniform(0, 0.1), math.sin(a) * r * 0.8), 0.04, C(0xcab98a), seg=6)   # plavaky
    P.torus((0.2, 0.3, 0.1), 0.25, 0.012, LANO, rot=(0.3, 0, 0.2), seg=12)


@rek
def lano_kotuc(P):
    for k in range(3):
        P.torus((0, 0.05 + k * 0.085, 0), 0.26 - k * 0.012, 0.045, LANO, seg=14, seg2=6)
    P.torus((0, 0.31, 0), 0.22, 0.04, LANO, seg=12, seg2=6)
    P.bar((0.22, 0.3, 0), (0.6, 0.04, 0.4), 0.04, LANO, seg=6)                                         # volny koniec
    P.bar((0.6, 0.04, 0.4), (0.9, 0.04, 0.3), 0.04, LANO, seg=6)
    P.torus((0.0, 0.2, 0.0), 0.275, 0.012, DT, seg=12, rot=(0, 0, 0))                                  # previazanie


@rek
def lampas(P):
    P.cyl((0, 0.015, 0), 0.075, 0.03, KOV, seg=8)
    for a in range(4):
        x, z = math.cos(a * math.pi / 2 + 0.78) * 0.06, math.sin(a * math.pi / 2 + 0.78) * 0.06
        P.bar((x, 0.03, z), (x * 0.9, 0.26, z * 0.9), 0.006, KOV, seg=4)
    P.cyl((0, 0.15, 0), 0.058, 0.2, C(0xffd682), r2=0.054, seg=8, var=0.05, jit=0.0)               # horiace sklo
    P.cyl((0, 0.285, 0), 0.075, 0.04, KOV, r2=0.04, seg=8)
    P.torus((0, 0.33, 0), 0.04, 0.006, KOV, rot=(math.pi / 2, 0, 0), seg=10, th=(0, math.pi))


@rek
def fakla(P):
    P.bar((0, 0, 0), (0, 1.45, 0), 0.03, P.drevo(), seg=6)
    P.cyl((0, 1.5, 0), 0.1, 0.1, KOV, r2=0.07, seg=7)
    for a in range(6):
        t = a / 6 * math.tau
        P.bar((math.cos(t) * 0.07, 1.54, math.sin(t) * 0.07), (math.cos(t) * 0.12, 1.66, math.sin(t) * 0.12), 0.007, KOV, seg=4)
    P.lathe([(0.0, 1.52), (0.08, 1.55), (0.1, 1.62), (0.07, 1.76), (0.03, 1.9), (0.0, 1.98)], (0, 0, 0), lambda t, y: mix(C(0xd24a14), C(0xffd24a), smooth(1.5, 1.95, y)), seg=7, jit=0.0, var=0.05)
    P.cyl((0, 0.02, 0), 0.12, 0.04, KAMEN, seg=7, r2=0.09)


def mix(a, b, t): return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


@rek
def vedro(P):
    P.lathe([(0.0, 0.0), (0.13, 0.0), (0.145, 0.15), (0.17, 0.28), (0.15, 0.28), (0.0, 0.2)], (0, 0, 0), lambda t, y: tuple(min(1, x * (0.9 + 0.12 * (int(t / math.tau * 12) % 2))) for x in DR), seg=12)
    for y in (0.06, 0.22): P.torus((0, y, 0), 0.13 + y * 0.12, 0.009, KOV, seg=12)
    P.torus((0, 0.28, 0), 0.17, 0.007, LANO, rot=(math.pi / 2, 0, 0), seg=10, th=(0, math.pi))


@rek
def hrniec(P):
    P.lathe([(0.0, 0.0), (0.1, 0.0), (0.18, 0.08), (0.2, 0.17), (0.15, 0.25), (0.13, 0.27), (0.15, 0.28)], (0, 0, 0), C(0x3a3836), seg=12)
    P.torus((0, 0.28, 0), 0.14, 0.012, KOV, seg=12)
    for s in (-1, 1): P.torus((s * 0.2, 0.18, 0), 0.03, 0.008, KOV, rot=(0, 0, 0), seg=8)


@rek
def kotlik_trojnozka(P):
    for k in range(3):
        a = k / 3 * math.tau + 0.4
        P.bar((math.cos(a) * 0.8, 0, math.sin(a) * 0.8), (math.cos(a) * 0.05, 1.5, math.sin(a) * 0.05), 0.03, P.drevo(), seg=6)
    P.bar((0, 1.5, 0), (0, 0.95, 0), 0.01, KOV, seg=4)
    P.lathe([(0.0, 0.6), (0.14, 0.62), (0.26, 0.72), (0.28, 0.85), (0.24, 0.93), (0.21, 0.94), (0.0, 0.94)], (0, 0, 0), C(0x2e2d2c), seg=12)
    P.torus((0, 0.94, 0), 0.24, 0.012, KOV, seg=12)
    P.torus((0, 1.0, 0), 0.22, 0.008, KOV, rot=(math.pi / 2, 0, 0), seg=10, th=(0, math.pi))


# ---------- flase, pohare, kocky, mapy ----------
def _flasa(P, x, y, z, k, col):
    prof = [(0, 0), (0.04, 0), (0.045, 0.02), (0.045, 0.12), (0.032, 0.16), (0.018, 0.2), (0.02, 0.24), (0, 0.24)]
    P.lathe([(r * k, h * k) for r, h in prof], (x, y, z), col, seg=8, jit=0.05)
    P.cyl((x, y + 0.235 * k, z), 0.017 * k, 0.035 * k, C(0xb89a6a), seg=6)


@rek
def flase(P):
    for x, z, k, c in ((-0.1, 0, 1.0, SKLO), (0.0, 0.05, 1.15, C(0x5a3a22)), (0.1, -0.02, 0.9, C(0x44688a)), (0.03, -0.1, 1.0, SKLO)):
        _flasa(P, x, 0, z, k, c)


@rek
def krigel(P):
    P.lathe([(0, 0), (0.045, 0), (0.05, 0.1), (0.052, 0.115), (0.045, 0.115), (0.0, 0.02)], (0, 0, 0), C(0x8a8478), seg=10)
    P.torus((0.055, 0.06, 0), 0.03, 0.008, C(0x8a8478), rot=(math.pi / 2, 0, 0), seg=8, th=(-1.6, 1.6))


@rek
def pohare_stol(P):
    P.cyl((0, 0.01, 0), 0.22, 0.02, KOV, seg=14, r2=0.21)
    for x, z in ((-0.1, 0.05), (0.08, 0.08)): _flasa(P, x, 0.02, z, 1.0, P.rng.choice([SKLO, C(0x5a3a22)]))
    for x, z in ((0.05, -0.08), (-0.08, -0.07), (0.15, -0.05)):
        P.lathe([(0, 0), (0.04, 0), (0.044, 0.09), (0.0, 0.015)], (x, 0.02, z), C(0x8a8478), seg=8)


@rek
def kocky_karty(P):
    for x, z, a in ((-0.08, 0.02, 0.4), (0.0, -0.05, 1.1), (0.07, 0.06, 2.0)):
        P.box((x, 0.014, z), (0.026, 0.026, 0.026), C(0xe6dcc0), rot=(0, a, 0), r=0.004, jit=0.02)
        P.sph((x, 0.028, z), 0.004, C(0x2a2018), seg=4)
    for i in range(5):                                                                  # karty vo vejari
        P.box((0.22 + i * 0.03, 0.004, 0.0), (0.06, 0.003, 0.09), PAPIER, rot=(0, -0.5 + i * 0.25, 0), r=0.0005, jit=0.02)
    for i in range(4):
        P.cyl((-0.2 + i * 0.015, 0.006 + i * 0.008, 0.1), 0.014, 0.007, ZLATO, seg=7, var=0.08)


@rek
def mapa_stol(P):
    P.box((0, 0.01, 0), (1.1, 0.012, 0.75), PAPIER, r=0.003, jit=0.03, var=0.2)
    for sx in (-1, 1):                                                                   # zvinute okraje
        P.cyl((sx * 0.56, 0.02, 0), 0.025, 0.74, C(0xcdbf94), rot=(math.pi / 2, 0, 0), seg=8)
    rng = P.rng
    for i in range(10):                                                                  # tahy pobrezia a ostrovov
        x, z, a = rng.uniform(-0.4, 0.4), rng.uniform(-0.25, 0.25), rng.uniform(0, math.tau)
        P.box((x, 0.018, z), (rng.uniform(0.08, 0.2), 0.003, 0.012), C(0x4a3a24), rot=(0, a, 0), r=0.001, jit=0.05)
    P.box((0.0, 0.019, 0.0), (0.7, 0.003, 0.006), C(0x8a2a22), rot=(0, 0.5, 0), r=0.0005, jit=0.0)      # trasa
    for x, z in ((-0.3, -0.1), (0.1, 0.05), (0.33, -0.12)):
        P.cyl((x, 0.04, z), 0.008, 0.045, KOVS, seg=5)
        P.sph((x, 0.065, z), 0.014, CERV, seg=5)
    P.cyl((0.45, 0.03, 0.25), 0.05, 0.03, ZLATO, seg=12)                                  # kompas
    P.cyl((0.45, 0.047, 0.25), 0.04, 0.004, C(0xddd2b0), seg=12)
    P.box((0.45, 0.052, 0.25), (0.004, 0.003, 0.07), CERV, rot=(0, 0.6, 0), r=0.0005, jit=0.0)


@rek
def listy_stol(P):
    for i, (a, dz) in enumerate(((0.15, 0), (-0.2, 0.03), (0.4, -0.02))):
        P.box((0, 0.007 + i * 0.006, dz), (0.3, 0.004, 0.22), P.rng.choice([PAPIER, C(0xd1c498), C(0xe0d6b2)]), rot=(0, a, 0), r=0.0008, jit=0.04, var=0.2)
        for k in range(4):
            P.box((0.0, 0.0125 + i * 0.006, dz - 0.07 + k * 0.045), (0.2, 0.001, 0.005), C(0x3a2e22), rot=(0, a, 0), r=0.0004, jit=0.05)
    P.box((0.22, 0.016, -0.05), (0.06, 0.012, 0.06), CERV, r=0.003, jit=0.04)                           # vosk
    P.cyl((0.22, 0.026, -0.05), 0.02, 0.01, CERV, seg=8)
    P.lathe([(0, 0), (0.035, 0), (0.04, 0.05), (0.025, 0.07), (0.0, 0.07)], (-0.25, 0.0, 0.1), C(0x22221f), seg=8)                    # kalamar
    P.bar((-0.22, 0.08, 0.1), (-0.05, 0.16, 0.12), 0.004, DT, seg=4)                                       # pero
    P.box((-0.13, 0.12, 0.11), (0.16, 0.002, 0.03), C(0xe8e0cc), rot=(0, 0, 0.45), r=0.0006, jit=0.0)
    P.cyl((0.3, 0.07, 0.15), 0.025, 0.14, C(0xe8d9b0), seg=8)                                              # svieca
    P.sph((0.3, 0.145, 0.15), 0.012, C(0xffd25a), s=(0.7, 1.3, 0.7), seg=6, var=0.02, jit=0)


# ---------- postele a nabytok ----------
def _postel(P, c=(0, 0, 0), deka=CERV, y0=0.0, nohy=0.32):
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.box((c[0] + sx * 0.46, y0 + nohy / 2, c[2] + sz * 0.95), (0.07, nohy, 0.07), DT, r=0.008)
    for sz in (-1, 1): P.box((c[0], y0 + nohy - 0.02, c[2] + sz * 0.95), (0.94, 0.07, 0.05), DR, r=0.006)
    for sx in (-1, 1): P.box((c[0] + sx * 0.46, y0 + nohy - 0.02, c[2]), (0.05, 0.07, 1.9), DR, r=0.006)
    P.box((c[0], y0 + nohy + 0.06, c[2]), (0.88, 0.14, 1.85), C(0xb09a72), r=0.05, seg=2, jit=0.05, var=0.25)           # slamnik
    P.box((c[0], y0 + nohy + 0.15, c[2] + 0.2), (0.9, 0.06, 1.25), deka, r=0.03, seg=2, jit=0.06, var=0.25)           # deka
    P.box((c[0], y0 + nohy + 0.185, c[2] - 0.42), (0.92, 0.025, 0.12), mix(deka, MESIAC, 0.5), r=0.01, jit=0.04)      # zahyb
    P.sph((c[0], y0 + nohy + 0.18, c[2] - 0.75), 0.2, MESIAC, s=(1.1, 0.4, 0.8), seg=8, var=0.15)                      # vankus


@rek
def postel(P): _postel(P)


@rek
def postel_modra(P): _postel(P, deka=MOD)


@rek
def postel_siva(P): _postel(P, deka=C(0x6a665e))


@rek
def palanda(P):
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.box((sx * 0.48, 0.95, sz * 0.97), (0.08, 1.9, 0.08), DT, r=0.008)
    for y, d in ((0.35, MOD), (1.2, CERV)):
        for sz in (-1, 1): P.box((0, y, sz * 0.97), (1.0, 0.07, 0.05), DR, r=0.006)
        for sx in (-1, 1): P.box((sx * 0.48, y, 0), (0.05, 0.07, 1.95), DR, r=0.006)
        P.box((0, y + 0.07, 0), (0.88, 0.1, 1.85), C(0xb09a72), r=0.04, seg=2, var=0.25)
        P.box((0, y + 0.14, 0.2), (0.9, 0.05, 1.2), d, r=0.03, seg=2, jit=0.06, var=0.25)
        P.sph((0, y + 0.16, -0.72), 0.19, MESIAC, s=(1.1, 0.4, 0.8), seg=8)
    P.box((0.0, 1.62, 0.97), (1.0, 0.04, 0.05), DS, r=0.005)
    for i in range(5): P.bar((0.55, 0.25 + i * 0.3, -0.35), (0.55, 0.25 + i * 0.3, -0.7), 0.02, DS, seg=5)         # rebrik na boku


@rek
def hojdacia_siet(P):
    def f(u, v):
        x = -1.15 + u * 2.3
        w = 0.42 * (1 - 0.8 * abs(2 * u - 1) ** 3)
        z = (v - 0.5) * 2 * w
        y = 0.58 + (1.55 - 0.58) * abs(2 * u - 1) ** 2.2 - 0.07 * (1 - (2 * v - 1) ** 2) * (1 - abs(2 * u - 1))
        return (x, y, z)
    P.platno(f, 14, 6, C(0xc2b088), var=0.3)
    for sx in (-1, 1):
        for k in (-1, 0, 1):
            P.bar((sx * 1.15, 1.55, k * 0.05), (sx * 1.25, 1.72, 0.0), 0.007, LANO, seg=4)
        P.torus((sx * 1.25, 1.75, 0), 0.04, 0.01, KOV, rot=(math.pi / 2, 0, 0), seg=8)
    P.sph((-0.85, 0.7, 0.0), 0.16, MESIAC, s=(1.2, 0.45, 0.9), seg=8)


def _stol(P, L, W, H, farba=None):
    n = max(3, int(W / 0.2))
    for i in range(n):
        P.box((0, H - 0.03, -W / 2 + (i + 0.5) * W / n), (L, 0.05, W / n - 0.008), P.drevo(), r=0.005, jit=0.1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.box((sx * (L / 2 - 0.1), (H - 0.05) / 2, sz * (W / 2 - 0.08)), (0.08, H - 0.05, 0.08), DT, r=0.008)
    for sx in (-1, 1):
        P.box((sx * (L / 2 - 0.1), H - 0.17, 0), (0.05, 0.08, W - 0.18), DR, r=0.005)
    P.box((0, 0.2, 0), (L - 0.2, 0.05, 0.06), DR, r=0.005)


@rek
def stol(P): _stol(P, 1.6, 0.85, 0.78)


@rek
def stol_dlhy(P): _stol(P, 2.6, 0.9, 0.78)


@rek
def stol_maly(P):
    P.cyl((0, 0.74, 0), 0.4, 0.05, DS, seg=14, bev=0.008)
    P.cyl((0, 0.37, 0), 0.05, 0.72, DT, seg=8)
    for k in range(3): P.bar((0, 0.05, 0), (math.cos(k * 2.09) * 0.35, 0.0, math.sin(k * 2.09) * 0.35), 0.03, DT, seg=5)


@rek
def lavica(P):
    P.box((0, 0.44, 0), (1.7, 0.045, 0.3), DS, r=0.008, jit=0.1)
    for sx in (-1, 1):
        P.box((sx * 0.7, 0.2, 0), (0.07, 0.42, 0.26), DT, r=0.008)
        P.bar((sx * 0.7, 0.05, -0.12), (sx * 0.7, 0.05, 0.12), 0.02, DR, seg=5)


@rek
def stolicka(P):
    P.box((0, 0.45, 0), (0.42, 0.04, 0.4), DS, r=0.008, jit=0.1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.box((sx * 0.18, 0.22, sz * 0.17), (0.04, 0.44, 0.04), DT, r=0.005)
    for sx in (-1, 1): P.box((sx * 0.18, 0.78, -0.17), (0.04, 0.68, 0.04), DT, r=0.005)
    for y in (0.66, 0.8): P.box((0, y, -0.17), (0.34, 0.06, 0.025), DR, r=0.004)


@rek
def taburet(P):
    P.cyl((0, 0.42, 0), 0.19, 0.04, DS, seg=10, bev=0.006)
    for k in range(3):
        a = k * 2.09
        P.bar((math.cos(a) * 0.14, 0.4, math.sin(a) * 0.14), (math.cos(a) * 0.2, 0.0, math.sin(a) * 0.2), 0.022, DT, seg=5)


@rek
def vycap(P):
    L = 3.2
    for i in range(16):
        P.box((-L / 2 + (i + 0.5) * L / 16, 0.5, 0.35), (L / 16 - 0.006, 1.0, 0.04), P.drevo(), r=0.004, jit=0.1)
    for sx in (-1, 1): P.box((sx * L / 2, 0.5, 0.0), (0.05, 1.0, 0.72), DT, r=0.005)
    P.box((0, 1.04, 0.0), (L + 0.12, 0.06, 0.84), DS, r=0.01, seg=2, jit=0.05)                           # doska
    P.box((0, 0.5, -0.33), (L - 0.1, 0.95, 0.04), DT, r=0.005)
    P.box((0, 0.5, 0.0), (L - 0.1, 0.04, 0.68), DT, r=0.005)                                              # polica vnutri
    P.bar((-L / 2 + 0.1, 0.18, 0.42), (L / 2 - 0.1, 0.18, 0.42), 0.022, C(0xb08a3a), seg=6)               # mosadzna tyc pre nohy
    for x in (-1.3, 0.0, 1.3): P.bar((x, 0.0, 0.42), (x, 0.18, 0.42), 0.02, C(0xb08a3a), seg=5)
    P.box((0.0, 1.075, 0.2), (0.4, 0.012, 0.3), C(0x2a2a2a), r=0.003)                                    # podlozka


@rek
def regal(P):
    W, H, D = 1.8, 2.0, 0.4
    for sx in (-1, 1): P.box((sx * (W / 2 - 0.03), H / 2, 0), (0.06, H, D), DT, r=0.006)
    for i in range(5): P.box((0, 0.1 + i * 0.45, 0), (W - 0.06, 0.04, D), P.drevo(), r=0.004, jit=0.1)
    P.box((0, H / 2, -D / 2 + 0.01), (W - 0.06, H, 0.02), DT, r=0.003)
    for i in range(4):                                                                                     # veci na policiach
        y = 0.12 + i * 0.45
        x = -0.75
        while x < 0.7:
            t = P.rng.random()
            if t < 0.4: P.box((x, y + 0.1, 0), (0.22, 0.2, 0.25), P.drevo(), r=0.008, jit=0.1)
            elif t < 0.7: P.lathe([(0, 0), (0.07, 0), (0.08, 0.1), (0.06, 0.16), (0.07, 0.18), (0.0, 0.18)], (x, y, 0), P.rng.choice([C(0x8a6a4a), C(0x6a5a52), C(0x7a6a4a)]), seg=8)
            else: P.cyl((x, y + 0.06, 0), 0.07, 0.12, LANO, seg=8)
            x += P.rng.uniform(0.2, 0.32)


@rek
def regal_flase(P):
    W, H, D = 1.8, 2.0, 0.4
    for sx in (-1, 1): P.box((sx * (W / 2 - 0.03), H / 2, 0), (0.06, H, D), DT, r=0.006)
    for i in range(5): P.box((0, 0.1 + i * 0.45, 0), (W - 0.06, 0.04, D), P.drevo(), r=0.004, jit=0.1)
    P.box((0, H / 2, -D / 2 + 0.01), (W - 0.06, H, 0.02), DT, r=0.003)
    for i in range(4):
        for k in range(8):
            _flasa(P, -0.75 + k * 0.2 + P.rng.uniform(-0.02, 0.02), 0.12 + i * 0.45, P.rng.uniform(-0.1, 0.1), P.rng.uniform(0.85, 1.2), P.rng.choice([SKLO, SKLO, C(0x5a3a22), C(0x44688a), C(0x6a4a2a)]))


# ---------- zbrane, gule, kotvy ----------
@rek
def stojan_zbrane(P):
    P.box((0, 0.1, 0), (1.7, 0.2, 0.5), DT, r=0.01)
    for sx in (-1, 1): P.box((sx * 0.8, 0.75, 0), (0.07, 1.3, 0.1), DT, r=0.008)
    P.box((0, 1.35, 0), (1.7, 0.09, 0.1), DR, r=0.008)
    P.box((0, 0.85, -0.1), (1.6, 0.06, 0.06), DR, r=0.006)
    P.box((0, 0.5, -0.1), (1.6, 0.06, 0.06), DR, r=0.006)
    for x in (-0.6, -0.2, 0.2, 0.6): P.box((x, 0.62, -0.02), (0.05, 0.08, 0.1), KOV, r=0.004)           # drziaky
    for i in range(6): P.cyl((-0.6 + i * 0.24, 1.32, 0.07), 0.015, 0.1, KOV, rot=(math.pi / 2, 0, 0), seg=5)  # hacky


@rek
def zbran_pistol(P):
    P.box((0, 0.04, -0.06), (0.04, 0.05, 0.22), C(0x6b4426), r=0.01, jit=0.04)
    P.bar((0, 0.065, 0.0), (0, 0.065, 0.2), 0.013, KOV, seg=6)
    P.box((0, 0.025, -0.14), (0.04, 0.12, 0.05), C(0x5a3a22), rot=(0.3, 0, 0), r=0.008)
    P.box((0, 0.085, -0.04), (0.03, 0.04, 0.05), KOVS, r=0.006)
    P.sph((0, 0.065, -0.17), 0.02, KOVS, seg=6)


@rek
def zbran_musketa(P):
    P.box((0, 0.04, -0.3), (0.045, 0.07, 0.8), C(0x6b4426), r=0.01, jit=0.04)
    P.box((0, 0.045, -0.65), (0.04, 0.11, 0.18), C(0x5a3a22), rot=(0.12, 0, 0), r=0.01)
    P.bar((0, 0.065, 0.0), (0, 0.065, 0.95), 0.014, KOV, seg=6)
    for z in (0.15, 0.45, 0.75): P.torus((0, 0.065, z), 0.016, 0.004, KOVS, rot=(math.pi / 2, 0, 0), seg=8)
    P.box((0, 0.1, -0.1), (0.03, 0.04, 0.07), KOVS, r=0.005)


@rek
def zbran_sabla(P):
    P.bar((0, 0.02, -0.12), (0, 0.02, 0.0), 0.014, C(0x3a2a1c), seg=6)
    P.sph((0, 0.02, -0.14), 0.02, KOVS, seg=6)
    P.box((0, 0.02, 0.01), (0.1, 0.012, 0.02), ZLATO, r=0.004)
    pts = [(0, 0.02, 0.02 + t * 0.85) for t in [i / 8 for i in range(9)]]
    for i in range(8):
        a, b = pts[i], pts[i + 1]
        a = (0, a[1] + 0.12 * (i / 8) ** 2, a[2]); b = (0, b[1] + 0.12 * ((i + 1) / 8) ** 2, b[2])
        P.bar(a, b, 0.012, C(0xb6bbc0), seg=4, jit=0.04, var=0.05)


@rek
def delove_gule(P):
    r = 0.1
    P.box((0, 0.015, 0.0), (0.95, 0.03, 0.85), DT, r=0.005)
    pos = []
    for k in range(4):
        n = 4 - k
        for i in range(n):
            for j in range(n - i):
                pos.append(((i + 0.5 * j + 0.5 * k - (n - 1) / 2 - 0.0 * k) * 2 * r * 0.97, r + 0.03 + k * math.sqrt(2 / 3) * 2 * r * 0.97, (j * math.sqrt(3) / 2 + k * math.sqrt(3) / 6 - 0.4) * 2 * r))
    for p in pos: P.sph(p, r, P.rng.choice([C(0x3c3f44), C(0x2e3034), C(0x4a4b4c)]), seg=8, var=0.2)


@rek
def kotva(P):
    P.bar((0, 0.0, 0), (0, 1.7, 0), 0.05, C(0x4a4a46), seg=7, var=0.2)
    P.bar((-0.5, 1.5, 0), (0.5, 1.5, 0), 0.045, DT, seg=6)
    P.torus((0, 1.75, 0), 0.1, 0.025, C(0x4a4a46), seg=10, rot=(math.pi / 2, 0, 0))
    for sx in (-1, 1):                                                                                                  # ramena kotvy
        pts = [(sx * math.sin(a) * 0.55, 0.12 + (1 - math.cos(a)) * 0.35, 0) for a in [i * 1.25 / 6 for i in range(7)]]
        for a, b in zip(pts, pts[1:]): P.bar(a, b, 0.04, C(0x4a4a46), seg=6, var=0.2)
        P.box((pts[-1][0] + sx * 0.0, pts[-1][1] + 0.02, 0), (0.22, 0.04, 0.14), C(0x58554c), rot=(0, 0, sx * -1.1), r=0.006)
    P.sph((0, 0.8, 0.05), 0.07, C(0x5a7a4a), s=(1, 1.6, 0.6), seg=6, var=0.3)                                       # riasy


@rek
def kormidlo(P):
    P.box((0, 0.55, 0), (0.22, 1.1, 0.22), DT, r=0.02, seg=2)
    P.cyl((0, 1.15, 0), 0.07, 0.2, ZLATO, rot=(math.pi / 2, 0, 0), seg=10)
    P.torus((0, 1.15, 0.1), 0.42, 0.028, DR, rot=(math.pi / 2, 0, 0), seg=16, seg2=6)
    P.torus((0, 1.15, 0.1), 0.34, 0.012, ZLATO, rot=(math.pi / 2, 0, 0), seg=16)
    for k in range(8):
        a = k / 8 * math.tau
        P.bar((0, 1.15, 0.1), (math.cos(a) * 0.62, 1.15 + math.sin(a) * 0.62, 0.1), 0.02, DS, seg=5)
        P.sph((math.cos(a) * 0.62, 1.15 + math.sin(a) * 0.62, 0.1), 0.032, DT, seg=6)


@rek
def plachta_pristresok(P):
    for sx in (-1, 1):
        P.bar((sx * 2.0, 0, -1.4), (sx * 2.0, 2.9, -1.4), 0.05, P.drevo(), seg=6)
        P.bar((sx * 2.0, 0, 1.4), (sx * 2.0, 1.95, 1.4), 0.05, P.drevo(), seg=6)
    def f(u, v):
        x = -2.15 + u * 4.3
        z = -1.5 + v * 3.0
        y = 2.9 - 0.95 * v - 0.14 * math.sin(math.pi * u) * math.sin(math.pi * v) + (0.06 if int(u * 10) % 2 else 0) * 0.0
        return (x, y, z)
    P.platno(f, 20, 8, C(0xc8bb92), var=0.35, jit=0.06)
    for sx in (-1, 1):
        for z, y in ((-1.4, 2.9), (1.4, 1.95)):
            P.bar((sx * 2.0, y, z), (sx * 2.7, 0.0, z * 1.6), 0.008, LANO, seg=4)
            P.cyl((sx * 2.7, 0.15, z * 1.6), 0.025, 0.3, DT, seg=5, rot=(0.0, 0, 0.2))


@rek
def tesarsky_stol(P):
    P.box((0, 0.82, 0), (2.0, 0.1, 0.8), DS, r=0.01, jit=0.06)
    for sx in (-1, 1):
        for sz in (-1, 1): P.box((sx * 0.9, 0.4, sz * 0.32), (0.12, 0.8, 0.12), DT, r=0.01)
    P.box((0, 0.2, 0), (1.8, 0.07, 0.07), DR, r=0.006)
    P.box((0.95, 0.9, -0.36), (0.14, 0.14, 0.12), KOV, r=0.01)                                                    # zverak
    P.box((0.0, 0.9, 0.0), (0.7, 0.012, 0.1), C(0xaeb3b8), r=0.002, jit=0.03)                                    # pila
    P.box((-0.4, 0.93, 0.0), (0.12, 0.05, 0.05), DT, r=0.01)
    for i in range(4): P.box((-0.55, 0.92 + i * 0.045, 0.2), (0.7, 0.04, 0.2), P.drevo(), r=0.004, jit=0.1)       # dosky
    P.bar((0.3, 0.88, 0.25), (0.5, 0.88, 0.2), 0.012, DT, seg=5)
    P.box((0.52, 0.9, 0.2), (0.08, 0.04, 0.04), KOV, r=0.005)                                                      # kladivo
    for i in range(14):
        P.box((P.rng.uniform(-0.8, 0.8), 0.875, P.rng.uniform(-0.3, 0.3)), (0.03, 0.002, 0.012), C(0xd2b68a), rot=(0, P.rng.uniform(0, 3), 0), r=0.0005, jit=0.05)


@rek
def smolny_kotol(P):
    for k in range(9):
        a = k / 9 * math.tau
        P.box((math.cos(a) * 0.52, 0.12, math.sin(a) * 0.52), (0.28, 0.24, 0.26), C(0x6e6a62), rot=(0, -a, 0), r=0.03, seg=2, jit=0.1, var=0.25)
    P.lathe([(0.0, 0.24), (0.3, 0.27), (0.45, 0.5), (0.5, 0.75), (0.47, 0.88), (0.43, 0.88), (0.0, 0.8)], (0, 0, 0), C(0x2c2b2a), seg=14)
    P.torus((0, 0.88, 0), 0.45, 0.025, KOV, seg=14)
    P.cyl((0, 0.82, 0), 0.43, 0.02, C(0x0e0d0c), seg=14)                                                          # smola
    P.bar((0.1, 0.9, 0.0), (0.7, 1.5, 0.2), 0.02, DT, seg=5)
    P.sph((0.1, 0.84, 0.0), 0.07, KOV, s=(1, 0.5, 1), seg=7)


@rek
def mech(P):                                                                                                         # kovacsky mech
    for sx in (-1, 1):
        P.box((sx * 0.35, 0.45, -0.1), (0.07, 0.9, 0.07), DT, r=0.008)
    P.box((0, 0.9, -0.1), (0.8, 0.07, 0.07), DR, r=0.008)
    for i in range(6):                                                                                              # harmonika
        k = 1 - i * 0.08
        P.box((0, 0.58, 0.25 + i * 0.1), (0.5 * k, 0.28 * k, 0.12), mix(KOZA, C(0x7a5a3a), i % 2 * 0.5), r=0.02, seg=2, jit=0.05, var=0.25)
    for s in (0.04, 0.5): P.box((0, 0.6, s * 0 + (0.24 if s < 0.1 else 0.8)), (0.58 if s < 0.1 else 0.3, 0.36 if s < 0.1 else 0.2, 0.05), DS, r=0.01)
    P.bar((0, 0.55, 0.83), (0, 0.45, 1.3), 0.04, KOV, seg=6)
    P.bar((0, 0.82, 0.2), (0, 1.3, -0.5), 0.02, DT, seg=5)
    P.sph((0, 1.32, -0.52), 0.04, DT, seg=6)


@rek
def kovadlo(P):
    P.cyl((0, 0.25, 0), 0.32, 0.5, DT, seg=10, r2=0.34, bev=0.01)                                                 # klada
    k = C(0x3f4247)
    P.box((0, 0.56, 0), (0.28, 0.12, 0.5), k, r=0.015, seg=2, var=0.12)
    P.box((0, 0.68, 0), (0.18, 0.14, 0.34), k, r=0.012)
    P.box((0, 0.78, 0), (0.28, 0.08, 0.7), mix(k, KOVS, 0.35), r=0.012, seg=2, var=0.1)
    P.cyl((0, 0.78, 0.6), 0.09, 0.5, mix(k, KOVS, 0.2), rot=(math.pi / 2, 0, 0), r2=0.02, seg=8)
    P.box((0.0, 0.83, -0.2), (0.04, 0.02, 0.06), KOV, r=0.003)


@rek
def kovac_naradie(P):
    P.box((0, 0.7, 0), (1.4, 0.9, 0.05), DT, r=0.01)
    for i in range(4):
        x = -0.5 + i * 0.33
        P.bar((x, 1.0, 0.04), (x, 0.4, 0.04), 0.012, DT, seg=5)
        P.box((x, 1.03, 0.04), (0.12, 0.07, 0.06), KOV, r=0.008)                                                   # kladivo
    for i in range(3):
        x = -0.45 + i * 0.4
        P.bar((x - 0.02, 0.5, 0.045), (x + 0.03, 0.15, 0.045), 0.01, KOV, seg=4)                                    # kliesta
        P.bar((x + 0.02, 0.5, 0.045), (x - 0.03, 0.15, 0.045), 0.01, KOV, seg=4)
    P.cyl((0.6, 0.95, 0.05), 0.015, 0.1, KOVS, rot=(math.pi / 2, 0, 0), seg=5)


@rek
def koryto(P):
    P.box((0, 0.22, 0), (1.3, 0.44, 0.6), DT, r=0.015)
    P.box((0, 0.4, 0), (1.15, 0.03, 0.45), C(0x3a4e56), r=0.004, jit=0.02)                                           # voda
    for x in (-0.5, 0.5): P.box((x, 0.2, 0), (0.06, 0.44, 0.62), KOV, r=0.004)


@rek
def klin_kluce(P):
    P.box((0, 0.3, 0), (0.5, 0.6, 0.03), DT, r=0.008)
    for x in (-0.14, 0.14): P.cyl((x, 0.4, 0.04), 0.012, 0.06, KOV, rot=(math.pi / 2, 0, 0), seg=5)
    P.torus((0.14, 0.34, 0.06), 0.03, 0.006, KOVS, rot=(0, 0, 0), seg=8)
    for i in range(3):
        P.bar((0.14 + (i - 1) * 0.015, 0.31, 0.065), (0.14 + (i - 1) * 0.03, 0.12 + i * 0.02, 0.065), 0.006, ZLATO if i == 1 else KOVS, seg=4)
        P.box((0.14 + (i - 1) * 0.03, 0.1 + i * 0.02, 0.065), (0.035, 0.03, 0.01), ZLATO if i == 1 else KOVS, r=0.002)
    P.torus((-0.14, 0.34, 0.06), 0.035, 0.006, KOVS, seg=8)
    P.bar((-0.14, 0.305, 0.06), (-0.14, 0.16, 0.06), 0.006, KOVS, seg=4)


@rek
def kos_ovocie(P):
    P.lathe([(0.0, 0.0), (0.2, 0.0), (0.27, 0.16), (0.3, 0.26), (0.28, 0.27)], (0, 0, 0), lambda t, y: tuple(min(1, c * (0.86 + 0.2 * (int(t / math.tau * 18) % 2) + 0.15 * (int(y / 0.04) % 2))) for c in C(0x9a7440)), seg=18)
    for i in range(10):
        a = P.rng.uniform(0, math.tau); r = P.rng.uniform(0, 0.17)
        P.sph((math.cos(a) * r, 0.27 + P.rng.uniform(0, 0.05), math.sin(a) * r), 0.06, P.rng.choice([C(0xc8452a), C(0xd8a02a), C(0x6a9a3a), C(0xd8742a)]), seg=7, var=0.2)
    P.torus((0, 0.27, 0), 0.29, 0.012, C(0x7a5a30), seg=14)
    P.torus((0, 0.27, 0), 0.29, 0.01, C(0x8a6a3a), rot=(math.pi / 2, 0, 0), seg=12, th=(0, math.pi))


@rek
def rebrik(P):
    for sx in (-1, 1): P.bar((sx * 0.25, 0, 0), (sx * 0.25, 3.0, 0), 0.032, DR, seg=6)
    for i in range(10): P.bar((-0.25, 0.25 + i * 0.28, 0), (0.25, 0.25 + i * 0.28, 0), 0.02, DS, seg=5)


@rek
def debny_stoh(P):
    for k, (x, y, z, a) in enumerate(((0, 0, 0, 0.0), (0.75, 0, 0.1, 0.1), (0.35, 0.5, 0.0, -0.15))):
        c = (x, y, z)
        for i in range(3):
            P.box((x, y + 0.08 + i * 0.16, z + 0.25), (0.7, 0.15, 0.025), P.drevo(), rot=(0, a, 0), r=0.004, jit=0.1)
        P.box((x, y + 0.25, z), (0.68, 0.46, 0.48), P.drevo(), rot=(0, a, 0), r=0.01, jit=0.1)
        for sx in (-1, 1): P.box((x + sx * 0.33 * math.cos(a), y + 0.25, z - sx * 0.33 * math.sin(a)), (0.05, 0.5, 0.52), DT, rot=(0, a, 0), r=0.006)


@rek
def vrece(P):
    for x, z, s in ((-0.25, 0.0, 1.0), (0.25, 0.05, 0.9), (0.0, 0.2, 0.8), (0.0, -0.1, 0.9)):
        y = 0.0 if z != -0.1 else 0.3
        c = P.rng.choice([C(0xb8a47a), C(0xa89468), C(0x9a8a64)])
        P.sph((x, 0.22 * s + y, z), 0.26 * s, c, s=(1, 0.95, 0.85), seg=9, var=0.3)
        P.cyl((x, 0.47 * s + y, z), 0.05 * s, 0.07, c, seg=6, r2=0.07 * s)
        P.torus((x, 0.45 * s + y, z), 0.06 * s, 0.01, LANO, seg=8)


@rek
def kopa_dosiek(P):
    for i in range(7):
        for j in range(4 - (i // 3)):
            P.box((-0.4 + j * 0.28 + (i % 2) * 0.14, 0.03 + i * 0.065, 0), (0.26, 0.055, 2.0 + P.rng.uniform(-0.2, 0.2)), P.drevo(), r=0.004, jit=0.12)
    for sx in (-0.5, 0.5): P.box((sx, 0.01, 0.2), (0.12, 0.04, 0.9), DT, r=0.003)


# =====================================================================================================
def main():
    global MAT
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MAT = material()
    info, vsetko = {}, 0
    for meno, f in REG.items():
        P = Diel(meno)
        f(P)
        o, tri, rozm = P.hotovo()
        info[meno] = {'tri': tri, 'rozmer': rozm}
        vsetko += tri
    cesta = os.path.join(VON, 'rekvizity.glb')
    bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_apply=True, export_yup=True,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                              export_draco_color_quantization=10)
    with open(os.path.join(VON, 'rekvizity.json'), 'w', encoding='utf-8') as fh:
        json.dump(info, fh, ensure_ascii=False, indent=0)
    for m, i in sorted(info.items(), key=lambda kv: -kv[1]['tri'])[:60]:
        print(f"  {m:24s} {i['tri']:6d}  {i['rozmer']}")
    print('HOTOVO', cesta, os.path.getsize(cesta), 'B,', vsetko, 'trojuholnikov,', len(info), 'rekvizit')


main()
