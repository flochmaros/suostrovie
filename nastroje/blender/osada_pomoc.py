# Jadro pre budovy osady Cierny zub (osada_budovy.py): paleta, odlievanie tvarov do jedneho meshu na "cast",
# lokalne sustavy (kadr), kolizne kvadre pre JSON. Suradnice = SURADNICE HRY (x doprava, y hore, +z predok).
#  - Cast = prazdny objekt (pivot) + jeden zlucený mesh s farbami vo vrcholoch (material 'osada').
#  - kadr((x,y,z), ry): vsetko vnutri sa kresli v lokalnych suradniciach tejto sustavy (otocenej o ry okolo y).
#  - S.lod = True -> jednoduchsia verzia (bez zaoblenych hran a drobnych dosiek), tie iste funkcie.
import sys, os, math, random
from contextlib import contextmanager
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mob import zacni, pivot, srgb, G
from siet import V, farebny, jas, mix, sum3, otoc, rurka, torus, _normaly_von

C = srgb
# ---------- paleta (prirodzene tlmene farby) ----------
KAMENE = [C(0x8a8578), C(0x777266), C(0x9a9384), C(0x6c6a62)]
MALTA = C(0x4d4a43)
MACH, MACH2 = C(0x5d6b3e), C(0x47562f)
OMIETKA = C(0xb5ab95)
DREVO, DREVO2, DREVO3 = C(0x8a6a46), C(0x5a432e), C(0x6e5a45)
PLAVNE = C(0x9a8f7c)           # drevo z mora, vybielene
SMOLA = C(0x241f1a)
ZELEZO, ZELEZO2, HRDZA = C(0x3d3f44), C(0x25272b), C(0x6a4130)
LANO, PLATNO, PLATNO2 = C(0xa08a5c), C(0xb9ac8c), C(0x9c8e70)
BRONZ, ZLATO = C(0x8a6a34), C(0xc9a24a)
CERVENA, MODRA = C(0x8c2f26), C(0x3d5566)
SINDEL = C(0x5f4b38)
TEHLA = C(0x7a4a36)

CASTI = []


class _S:
    lod = False
    rnd = random.Random(1)
    O = None
    FR = []
    kol = []
    seed = 0.0
    nokol = 0
    bs = 1.0
    ndv = 0
    budova = None


S = _S()
MAT = None


def zaklad():
    global MAT
    zacni()
    MAT = farebny('osada', 0.92)


class Cast:
    def __init__(s, meno, poz=(0, 0, 0), rodic=None, rot=(0, 0, 0)):
        s.meno = meno
        s.rodic = rodic
        s.p = pivot(meno, poz, rodic.p if rodic else None, rot)
        s.v, s.f, s.c, s.h = [], [], [], []
        s.tri = 0
        CASTI.append(s)


@contextmanager
def v_casti(c):
    o, fr = S.O, S.FR
    S.O, S.FR = c, []
    try:
        yield c
    finally:
        S.O, S.FR = o, fr


@contextmanager
def bez_kolizii():
    S.nokol += 1
    try:
        yield
    finally:
        S.nokol -= 1


@contextmanager
def kadr(c=(0, 0, 0), ry=0.0, rx=0.0, rz=0.0):
    S.FR.append((V(c), ry, rx, rz))
    try:
        yield
    finally:
        S.FR.pop()


def T(v):
    v = V(v)
    for c, ry, rx, rz in reversed(S.FR):
        v = c + (otoc(v, (rx, ry, rz)) if (ry or rx or rz) else v)
    return v


def yaw():
    return sum(f[1] for f in S.FR)


def nacitaj(seed):
    S.rnd = random.Random(seed)
    S.seed = (seed % 97) * 1.37


def R(a, b):
    return S.rnd.uniform(a, b)


# ---------- farby ----------
def var(c, p, k=0.1):
    return jas(c, 1 + S.rnd.uniform(-k, k) + 0.09 * sum3(p, 1.9, S.seed))


def kamen_col(p, base=None):
    b = base or KAMENE[int((sum3(p, 2.3, S.seed) + 1) * 2.0) % 4]
    h = max(0.0, 1.0 - max(p.y, 0) / 1.5)
    m = h * (0.45 + 0.55 * sum3(p, 1.3, S.seed + 9))
    if p.y > 0.3:                                    # zatekanie / machy hore na rimsach
        m = max(m, 0.18 * max(0, sum3(p, 0.8, S.seed + 4)))
    c = mix(b, MACH if sum3(p, 3, 5) > 0 else MACH2, max(0.0, m) * 0.75)
    c = jas(c, 1 + S.rnd.uniform(-0.09, 0.09) + 0.07 * sum3(p, 5.5, S.seed))
    if p.y < -0.05:
        c = jas(c, 0.72)
    return c


def drevo_col(base, k=0.12, sivost=0.0):
    def f(p):
        c = jas(base, 1 + S.rnd.uniform(-k, k) + 0.08 * sum3(p, 2.4, S.seed))
        return mix(c, PLAVNE, sivost) if sivost else c
    return f


# ---------- odlievanie tvarov ----------
def _orient(vs, faces, stred):
    out = []
    for f in faces:
        c = sum((vs[i] for i in f), V((0, 0, 0))) / len(f)
        n = (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]])
        out.append(f if n.dot(c - stred) >= 0 else f[::-1])
    return out


def tvar(verts, faces, farba, k=0.1, hladko=False, stred=None, dnu=False):
    """verts v lokalnych suradniciach aktualneho kadra; stred = bod vnutri konvexneho tvaru (oprava orientacie)."""
    o = S.O
    vs = [T(v) for v in verts]
    if stred is not None:
        faces = _orient(vs, faces, T(stred))
        if dnu:
            faces = [f[::-1] for f in faces]
    z = len(o.v)
    o.v.extend(vs)
    for f in faces:
        c = sum((vs[i] for i in f), V((0, 0, 0))) / len(f)
        col = farba(c) if callable(farba) else var(farba, c, k)
        o.f.append([z + i for i in f])
        o.c.append(col)
        o.h.append(hladko)
        o.tri += len(f) - 2


def _kvader(sx, sy, sz, b=0.0):
    hx, hy, hz = sx / 2, sy / 2, sz / 2
    sg = (-1, 1)
    if b <= 0:
        vs, ix = [], {}
        for i in sg:
            for j in sg:
                for k in sg:
                    ix[(i, j, k)] = len(vs)
                    vs.append(V((i * hx, j * hy, k * hz)))
        fs = []
        for a in range(3):
            for s in sg:
                q = []
                for (p, r) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    t = [0, 0, 0]
                    t[a] = s
                    t[(a + 1) % 3] = p
                    t[(a + 2) % 3] = r
                    q.append(ix[tuple(t)])
                fs.append(q)
        return vs, fs
    b = min(b, hx * 0.8, hy * 0.8, hz * 0.8)
    vs, ix = [], {}
    h = (hx, hy, hz)
    for i in sg:
        for j in sg:
            for k in sg:
                c = (i, j, k)
                for a in range(3):                   # vrchol na plose osi a
                    ix[(a, c)] = len(vs)
                    vs.append(V(tuple(c[m] * (h[m] if m == a else h[m] - b) for m in range(3))))
    fs = []
    for i in sg:
        for j in sg:
            for k in sg:
                fs.append([ix[(0, (i, j, k))], ix[(1, (i, j, k))], ix[(2, (i, j, k))]])
    for a in range(3):
        for s in sg:                                 # velka plocha
            q = []
            for (p, r) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                t = [0, 0, 0]
                t[a] = s
                t[(a + 1) % 3] = p
                t[(a + 2) % 3] = r
                q.append(ix[(a, tuple(t))])
            fs.append(q)
    for a in range(3):                               # hrany rovnobezne s osou a
        a1, a2 = (a + 1) % 3, (a + 2) % 3
        for p in sg:
            for q in sg:
                c0, c1 = [0, 0, 0], [0, 0, 0]
                c0[a], c1[a] = -1, 1
                c0[a1] = c1[a1] = p
                c0[a2] = c1[a2] = q
                c0, c1 = tuple(c0), tuple(c1)
                fs.append([ix[(a1, c0)], ix[(a1, c1)], ix[(a2, c1)], ix[(a2, c0)]])
    return vs, fs


def box(c, s, farba, ry=0.0, rot=None, bev=0.0, k=0.1, kol=False):
    vs, fs = _kvader(s[0], s[1], s[2], 0.0 if S.lod else bev)
    r = rot if rot else (0, ry, 0)
    vs = [otoc(v, r) + V(c) for v in vs]
    tvar(vs, fs, farba, k, False, stred=V(c))
    if kol:
        kolizia(c, s, ry)


def rur(body, polomery, farba, strany=7, k=0.1, konce=True):
    if S.lod:
        strany = max(4, strany // 2)
    vs, fs = rurka([V(b) for b in body], polomery, strany, 1.0, konce)
    fs = _normaly_von(vs, fs)
    tvar(vs, fs, farba, k, True)


def valec(a, b, r, farba, r2=None, strany=8):
    rur([a, b], [r, r if r2 is None else r2], farba, strany)


def kruh(stred, normala, Rr, r, farba, n=12):
    if S.lod:
        return
    vs, fs = torus(V(stred), normala, Rr, r, n, 4)
    fs = _normaly_von(vs, fs)
    tvar(vs, fs, farba, 0.08, True)


def plocha(body, farba, oba=False, k=0.08):
    """jedna ploska (n-uholnik) z bodov v lokalnych suradniciach; oba = aj opacne"""
    tvar(body, [list(range(len(body)))], farba, k)
    if oba:
        tvar(body, [list(range(len(body)))[::-1]], farba, k)


def balvan(stred, rozmer, farba, delenie=1, hrbole=0.25):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1 if S.lod else delenie, radius=0.5)
    bm.verts.index_update()
    s = S.rnd.uniform(0, 30)
    vs = []
    for v in bm.verts:
        kk = 1 + hrbole * sum3(v.co, 3.1, s) * 2 + S.rnd.uniform(-0.05, 0.05)
        vs.append(V((v.co.x * rozmer[0] * kk, v.co.y * rozmer[1] * kk, v.co.z * rozmer[2] * kk)) + V(stred))
    fs = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    tvar(vs, fs, farba, 0.1, False, stred=V(stred))


def kolizia(c, s, ry=0.0):
    if S.lod or S.nokol:
        return
    w = T(V(c))
    yw = yaw() + ry
    q = round(yw / (math.pi / 2))
    d = {"c": [round(w.x, 3), round(w.y, 3), round(w.z, 3)]}
    if abs(yw - q * math.pi / 2) < 1e-3:
        sx, sz = (s[2], s[0]) if q % 2 else (s[0], s[2])
    else:
        sx, sz = s[0], s[2]
        d["ry"] = round(yw, 4)
    d["s"] = [round(sx, 3), round(s[1], 3), round(sz, 3)]
    S.kol.append(d)


def dokonci():
    """vytvori meshe vsetkych castí"""
    for c in CASTI:
        if not c.f:
            continue
        me = bpy.data.meshes.new('m_' + c.meno)
        me.from_pydata([G(*v) for v in c.v], [], c.f)
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        i = 0
        for f, col in zip(me.polygons, c.c):
            for _ in range(f.loop_total):
                a.data[i].color = col
                i += 1
        for p, h in zip(me.polygons, c.h):
            p.use_smooth = h
        o = bpy.data.objects.new('m_' + c.meno, me)
        bpy.context.collection.objects.link(o)
        me.materials.append(MAT)
        o.parent = c.p
