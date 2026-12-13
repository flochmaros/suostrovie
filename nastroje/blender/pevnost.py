# STAVEBNICA PIRATSKEJ PEVNOSTI (Cierny zub, Strazna veza, Paseracka jaskyna) -> modely/pevnost/moduly.glb
# Spustenie: "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python nastroje/blender/pevnost.py
#
# Kazdy MODUL je prazdny objekt s menom (hra ho hlada v src/pevnost_model.js), tvary su okolo (0,0,0).
# Hra moduly mnozi, zafarbi a zluci do jedneho meshu, rozlozenie je v src/ostrovy/pevnost_plan.js.
# 'blok', 'doska', 'kol', 'skala' su JEDNOTKOVE (1x1x1, stred v 0) a takmer biele - farbu urci hra.
# Ostatne maju vlastne farby, stoja na y = 0 a "predok" je +z. Suradnice hry: y hore.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy, bmesh
from mob import zacni, pivot, srgb
from siet import V, farebny, pridaj, hotovo, rurka, torus, jas, sum3, otoc

zacni()
rnd = random.Random(4101)
mat = farebny('pev', 0.9)
C = srgb
DREVO, DREVO2, DREVO3 = C(0x7a5232), C(0x5a3a22), C(0x94693f)
ZELEZO, ZELEZO2, BRONZ = C(0x4a4d55), C(0x2c2e33), C(0x8a6a34)
PLATNO, CERVENA, KAMEN, KAMEN2 = C(0xb9a98a), C(0x8c2f26), C(0x6c6a70), C(0x55535a)
CIERNA, BIELA, ZLATO, SLAMA = C(0x16130f), C(0xe6dfcc), C(0xd9a83a), C(0xb79a55)

P = None


def modul(meno):
    global P
    P = pivot(meno)
    return P


def farba(zaklad, k=0.12):
    j = 1 + rnd.uniform(-k, k)
    s = rnd.uniform(0, 40)

    def f(p, n):
        v = j * (1 + 0.16 * sum3(p, 2.6, s) + 0.07 * n.y)
        return jas(zaklad, v)
    return f


def kocka(stred, rozmer, c, rot=(0, 0, 0), skos=0.0, sum=0.0, k=0.12):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= rozmer[0]
        v.co.y *= rozmer[1]
        v.co.z *= rozmer[2]
    if skos:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=skos, segments=1, affect='EDGES', clamp_overlap=True)
    if sum:
        for v in bm.verts:
            v.co += V((rnd.uniform(-sum, sum), rnd.uniform(-sum, sum), rnd.uniform(-sum, sum)))
    bm.verts.index_update()
    vs = [otoc(v.co, rot) + V(stred) for v in bm.verts]
    fs = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    pridaj(P, mat, (vs, fs), farba(c, k), False)


def tyc(body, polomery, c, strany=7, k=0.1):
    pridaj(P, mat, rurka(body, polomery, strany), farba(c, k), False)


def valec(a, b, r, c, r2=None, strany=8):
    tyc([a, b], [r, r if r2 is None else r2], c, strany)


def kruh(stred, normala, R, r, c, n=12):
    pridaj(P, mat, torus(stred, normala, R, r, n, 4), farba(c), False)


def balvan(stred, rozmer, c, delenie=2, hrbole=0.28):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=delenie, radius=0.5)
    bm.verts.index_update()
    s = rnd.uniform(0, 30)
    vs = []
    for v in bm.verts:
        k = 1 + hrbole * sum3(v.co, 3.1, s) * 2 + rnd.uniform(-0.06, 0.06)
        vs.append(V((v.co.x * rozmer[0] * k, v.co.y * rozmer[1] * k, v.co.z * rozmer[2] * k)) + V(stred))
    fs = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    pridaj(P, mat, (vs, fs), farba(c), False)


# ---------- jednotkove stavebne prvky ----------
modul('blok')                                   # tesany kamen: skosene hrany, mierne krivy
kocka((0, 0, 0), (0.97, 0.96, 0.98), C(0xeeeae4), skos=0.07, sum=0.018, k=0.05)
modul('doska')
kocka((0, 0, 0), (0.98, 1.0, 1.0), C(0xede4d8), sum=0.008, k=0.07)      # bez skosenia: dosiek su tisice
modul('kol')                                    # kmen / stlp
tyc([(0, -0.5, 0), (0.02, 0, -0.015), (0, 0.5, 0)], [0.52, 0.49, 0.46], C(0xeadfd0), 8)
modul('skala')
balvan((0, 0, 0), (1.25, 1.2, 1.25), C(0xe8e6e8), 2, 0.34)

# ---------- rekvizity ----------
modul('sud')
tyc([(0, 0, 0), (0, 0.18, 0), (0, 0.56, 0), (0, 0.94, 0), (0, 1.12, 0)], [0.36, 0.43, 0.48, 0.43, 0.36], DREVO, 12, 0.14)
for y in (0.17, 0.42, 0.74, 0.98):
    kruh((0, y, 0), (0, 1, 0), 0.43 if y in (0.17, 0.98) else 0.47, 0.022, ZELEZO2)
valec((0, 1.1, 0), (0, 1.14, 0), 0.33, DREVO2, strany=12)

modul('debna')
kocka((0, 0.5, 0), (0.94, 0.94, 0.94), DREVO3, skos=0.02)
for x in (-0.45, 0.45):
    for z in (-0.45, 0.45):
        kocka((x, 0.5, z), (0.14, 1.0, 0.14), DREVO2)
for y in (0.05, 0.95):
    for s in (-0.45, 0.45):
        kocka((0, y, s), (0.9, 0.11, 0.13), DREVO2)
        kocka((s, y, 0), (0.13, 0.11, 0.9), DREVO2)
for s in (-0.485, 0.485):
    kocka((0, 0.5, s), (1.12, 0.1, 0.04), DREVO2, rot=(0, 0, 0.72))

modul('truhla')
kocka((0, 0.24, 0), (1.15, 0.46, 0.7), DREVO2, skos=0.03)
for i in range(5):                              # oble veko z dosiek
    a = (i - 2) * 0.42
    kocka((0, 0.46 + math.cos(a) * 0.2, math.sin(a) * 0.3), (1.15, 0.07, 0.17), DREVO, rot=(a, 0, 0))
for x in (-0.5, 0.0, 0.5):
    tyc([(x, 0.02, 0.36), (x, 0.46, 0.36), (x, 0.64, 0.24), (x, 0.7, 0), (x, 0.64, -0.24), (x, 0.46, -0.36), (x, 0.02, -0.36)], [0.03] * 7, BRONZ, 5)
kocka((0, 0.44, 0.37), (0.15, 0.18, 0.04), ZLATO)

modul('zelezo')                                 # kopa zeleza z vrakov
for i in range(14):
    x, z = rnd.uniform(-0.55, 0.55), rnd.uniform(-0.4, 0.4)
    y = 0.06 + max(0, 0.34 - math.hypot(x, z) * 0.55) * rnd.random()
    kocka((x, y, z), (rnd.uniform(0.35, 0.7), 0.09, 0.14), ZELEZO if i % 3 else C(0x6a4130),
          rot=(rnd.uniform(-0.25, 0.25), rnd.uniform(0, 3.1), rnd.uniform(-0.25, 0.25)), skos=0.015)
kruh((0.4, 0.12, 0.3), (0.2, 1, 0.1), 0.24, 0.045, ZELEZO2)
valec((-0.5, 0.05, 0.2), (-0.1, 0.3, -0.35), 0.13, ZELEZO2, 0.1)

modul('kotva')
valec((0, 0.15, 0), (0, 2.1, 0), 0.09, ZELEZO)
kruh((0, 2.25, 0), (0, 0, 1), 0.18, 0.045, ZELEZO)
valec((-0.5, 1.7, 0), (0.5, 1.7, 0), 0.07, DREVO2)
tyc([(-0.85, 0.75, 0), (-0.55, 0.25, 0), (0, 0.1, 0), (0.55, 0.25, 0), (0.85, 0.75, 0)], [0.05, 0.1, 0.12, 0.1, 0.05], ZELEZO)

modul('delo')                                   # hlaven mieri na +z, usti pri (0, 0.78, 1.25)
for x in (-0.36, 0.36):
    kocka((x, 0.42, -0.1), (0.16, 0.38, 1.25), DREVO2, skos=0.03)
    kocka((x, 0.66, 0.15), (0.16, 0.16, 0.5), DREVO2, skos=0.03)
    for z in (-0.5, 0.42):
        valec((x * 1.15, 0.24, z), (x * 1.5, 0.24, z), 0.24, DREVO, strany=10)
kocka((0, 0.32, -0.1), (0.6, 0.14, 1.0), DREVO3)
tyc([(0, 0.78, -0.68), (0, 0.78, -0.55), (0, 0.78, -0.3), (0, 0.78, 0.4), (0, 0.78, 1.15), (0, 0.78, 1.25)],
    [0.1, 0.27, 0.27, 0.2, 0.16, 0.19], ZELEZO2, 12)
for z, r in ((-0.28, 0.27), (0.42, 0.2), (1.2, 0.18)):
    kruh((0, 0.78, z), (0, 0, 1), r, 0.035, ZELEZO)
valec((0, 0.78, 1.251), (0, 0.78, 1.262), 0.11, CIERNA, strany=10)
for i in range(4):                              # kopka guli
    balvan((0.78 + (i % 2) * 0.24 - (0.12 if i == 3 else 0), 0.12 + (0.18 if i == 3 else 0), -0.4 + (i // 2) * 0.24 - (0.12 if i == 3 else 0)),
           (0.24, 0.24, 0.24), ZELEZO2, 1, 0.0) if i < 3 else balvan((0.84, 0.3, -0.34), (0.24, 0.24, 0.24), ZELEZO2, 1, 0.0)

modul('fakla')                                  # kol s kosikom, plamen v hre pri y = 2.45
valec((0, 0, 0), (0, 2.2, 0), 0.075, DREVO2, 0.06)
for i in range(5):
    a = i / 5 * math.tau
    valec((math.cos(a) * 0.05, 2.15, math.sin(a) * 0.05), (math.cos(a) * 0.17, 2.45, math.sin(a) * 0.17), 0.016, ZELEZO2, strany=4)
kruh((0, 2.45, 0), (0, 1, 0), 0.17, 0.018, ZELEZO2, 10)
balvan((0, 2.28, 0), (0.18, 0.2, 0.18), CIERNA, 1, 0.1)

modul('lampas')                                 # stlp s ramenom, lampas pri (0, 2.55, 0.55)
valec((0, 0, 0), (0, 3.15, 0), 0.09, DREVO2, 0.075)
valec((0, 3.05, 0), (0, 3.05, 0.65), 0.05, DREVO2)
valec((0, 2.55, 0), (0, 3.02, 0.42), 0.035, DREVO2)
valec((0, 3.05, 0.55), (0, 2.78, 0.55), 0.012, ZELEZO2, strany=4)
for x in (-0.13, 0.13):
    for z in (-0.13, 0.13):
        kocka((x, 2.55, 0.55 + z), (0.03, 0.34, 0.03), ZELEZO2)
kocka((0, 2.75, 0.55), (0.36, 0.07, 0.36), ZELEZO2, skos=0.02)
kocka((0, 2.36, 0.55), (0.32, 0.05, 0.32), ZELEZO2)
valec((0, 2.77, 0.55), (0, 2.9, 0.55), 0.1, ZELEZO2, 0.02)

modul('stan')                                   # platenny stan 3 x 2.2 x 2.4, otvoreny na +z


def plocha(body, c):
    pridaj(P, mat, ([V(b) for b in body], [list(range(len(body)))]), farba(c, 0.08), False)


for s in (-1, 1):
    for i in range(3):
        z0, z1 = -1.2 + i * 0.8, -0.4 + i * 0.8
        c = PLATNO if i != 1 else C(0xa39273)
        plocha([(s * 1.5, 0, z0), (s * 1.5, 0, z1), (s * 0.78, 1.0, z1), (s * 0.78, 1.0, z0)], c)
        plocha([(s * 0.78, 1.0, z0), (s * 0.78, 1.0, z1), (0, 2.15, z1), (0, 2.15, z0)], c)
plocha([(-1.5, 0, -1.2), (1.5, 0, -1.2), (0.78, 1.0, -1.2), (0, 2.15, -1.2), (-0.78, 1.0, -1.2)], C(0x8f7f62))
for z in (-1.2, 1.2):
    valec((0, 0, z), (0, 2.3, z), 0.05, DREVO2)
valec((0, 2.17, -1.3), (0, 2.17, 1.3), 0.045, DREVO2)
kocka((-0.55, 0.08, -0.2), (0.75, 0.12, 1.7), CERVENA, skos=0.04)

modul('stol')
kocka((0, 0.84, 0), (2.1, 0.1, 1.0), DREVO, skos=0.02)
for x in (-0.9, 0.9):
    for z in (-0.38, 0.38):
        kocka((x, 0.4, z), (0.13, 0.8, 0.13), DREVO2)
valec((-0.5, 0.89, 0.1), (-0.5, 1.07, 0.1), 0.07, BRONZ)
valec((0.35, 0.89, -0.2), (0.35, 1.2, -0.2), 0.07, C(0x2f5a3a), 0.03)
kocka((0.55, 0.91, 0.18), (0.4, 0.03, 0.3), PLATNO, rot=(0, 0.4, 0))

modul('lavica')
kocka((0, 0.45, 0), (2.0, 0.11, 0.42), DREVO, skos=0.02)
for x in (-0.8, 0.8):
    kocka((x, 0.2, 0), (0.14, 0.42, 0.36), DREVO2)

modul('postel')                                 # 1 x 2.1, hlava na -z
for x in (-0.45, 0.45):
    for z in (-1.0, 1.0):
        kocka((x, 0.35 if z < 0 else 0.26, z), (0.12, 0.7 if z < 0 else 0.52, 0.12), DREVO2)
kocka((0, 0.34, 0), (0.98, 0.14, 2.05), DREVO)
kocka((0, 0.46, 0.0), (0.86, 0.14, 1.9), SLAMA, skos=0.05)
kocka((0, 0.55, 0.35), (0.92, 0.07, 1.15), C(0x5d6a52), skos=0.03, sum=0.015)
kocka((0, 0.57, -0.7), (0.6, 0.13, 0.36), PLATNO, skos=0.06)

modul('ohnisko')
for i in range(11):
    a = i / 11 * math.tau
    balvan((math.cos(a) * 1.1, 0.13, math.sin(a) * 1.1), (0.55, 0.36, 0.55), KAMEN2, 1, 0.2)
for i in range(6):
    a = i / 6 * math.tau + 0.3
    valec((math.cos(a) * 0.85, 0.08, math.sin(a) * 0.85), (math.cos(a) * 0.05, 0.55, math.sin(a) * 0.05), 0.11, C(0x2a1a10), 0.07)
balvan((0, 0.07, 0), (1.3, 0.16, 1.3), C(0x1d1714), 1, 0.15)
for x in (-1.35, 1.35):
    valec((x, 0, 0), (x, 1.55, 0), 0.07, DREVO2)
valec((-1.45, 1.5, 0), (1.45, 1.5, 0), 0.035, ZELEZO2)
valec((0, 1.46, 0), (0, 1.18, 0), 0.012, ZELEZO2, strany=4)
balvan((0, 0.98, 0), (0.6, 0.45, 0.6), ZELEZO2, 2, 0.0)

modul('studna')
for r in range(3):
    for i in range(12):
        a = (i + r * 0.5) / 12 * math.tau
        kocka((math.cos(a) * 1.05, 0.17 + r * 0.32, math.sin(a) * 1.05), (0.3, 0.3, 0.56), KAMEN, rot=(0, -a, 0), skos=0.05)
valec((0, 0.02, 0), (0, 0.3, 0), 0.95, C(0x0c1a20), strany=12)
for x in (-1.05, 1.05):
    valec((x, 0.9, 0), (x, 2.5, 0), 0.08, DREVO2)
valec((-1.15, 2.35, 0), (1.15, 2.35, 0), 0.09, DREVO)
for s in (-1, 1):
    kocka((0, 2.72, s * 0.38), (2.7, 0.07, 0.86), DREVO2, rot=(s * 0.55, 0, 0))
valec((0, 2.3, 0), (0, 1.5, 0), 0.012, PLATNO, strany=4)
valec((0, 1.2, 0), (0, 1.5, 0), 0.17, DREVO, 0.2)

modul('kos')                                    # signalny kos na trojnozke, ohen v hre pri y = 2.0
for i in range(3):
    a = i / 3 * math.tau
    valec((math.cos(a) * 1.0, 0, math.sin(a) * 1.0), (math.cos(a) * 0.35, 1.5, math.sin(a) * 0.35), 0.09, ZELEZO2)
for y, r in ((1.45, 0.55), (1.8, 0.72), (2.15, 0.84)):
    kruh((0, y, 0), (0, 1, 0), r, 0.045, ZELEZO, 16)
for i in range(10):
    a = i / 10 * math.tau
    tyc([(math.cos(a) * 0.3, 1.4, math.sin(a) * 0.3), (math.cos(a) * 0.72, 1.8, math.sin(a) * 0.72), (math.cos(a) * 0.86, 2.2, math.sin(a) * 0.86)], [0.03] * 3, ZELEZO, 4)
for i in range(9):
    a = rnd.uniform(0, 6.3)
    valec((math.cos(a) * 0.6, 1.65, math.sin(a) * 0.6), (-math.cos(a) * 0.3, 2.05 + rnd.random() * 0.25, -math.sin(a) * 0.3), 0.09, C(0x3a2416))

modul('vlajka')                                 # stazen 7 m s ciernou vlajkou a lebkou
valec((0, 0, 0), (0, 7, 0), 0.11, DREVO2, 0.06)
for i in range(6):
    x = 0.15 + i * 0.34
    z = math.sin(i * 1.3) * 0.09
    kocka((x, 6.2 - i * 0.03, z), (0.36, 1.3 - i * 0.05, 0.03), CIERNA, rot=(0, -math.cos(i * 1.3) * 0.3, 0), k=0.03)
for s in (-1, 1):
    balvan((1.0, 6.36, 0.0 + s * 0.09), (0.44, 0.42, 0.1), BIELA, 1, 0.0)
    kocka((1.0, 6.08, s * 0.1), (0.24, 0.18, 0.05), BIELA)
    for x in (0.91, 1.09):
        kocka((x, 6.37, s * 0.15), (0.1, 0.1, 0.03), CIERNA)
    for a in (0.5, -0.5):
        kocka((1.0, 5.84, s * 0.09), (0.8, 0.07, 0.04), BIELA, rot=(0, 0, a))

modul('cln')                                    # veslica 3.8 m, pozdlz z; ponor pod y = 0


def lub(s, y0, x0, y1, x1, c):
    zs = [-1.9, -1.3, -0.5, 0.5, 1.3, 1.9]
    w = [0.06, 0.7, 0.95, 0.95, 0.75, 0.45]
    for i in range(5):
        plocha([(s * w[i] * x0, y0, zs[i]), (s * w[i + 1] * x0, y0, zs[i + 1]), (s * w[i + 1] * x1, y1, zs[i + 1]), (s * w[i] * x1, y1, zs[i])], c)


for s in (-1, 1):
    lub(s, -0.28, 0.35, 0.05, 0.85, DREVO2)
    lub(s, 0.05, 0.85, 0.42, 1.0, DREVO)
plocha([(-0.02, -0.28, -1.9), (0.02, -0.28, -1.9), (0.33, -0.28, -0.5), (0.33, -0.28, 0.5), (0.16, -0.28, 1.9), (-0.16, -0.28, 1.9), (-0.33, -0.28, 0.5), (-0.33, -0.28, -0.5)], DREVO2)
plocha([(-0.45, 0.42, 1.9), (0.45, 0.42, 1.9), (0.16, -0.28, 1.9), (-0.16, -0.28, 1.9)], DREVO)
for z in (-0.6, 0.55):
    kocka((0, 0.24, z), (1.7, 0.07, 0.28), DREVO3)
valec((0.35, 0.34, -1.2), (0.9, 0.55, 1.4), 0.035, DREVO3)

# ---------- pohyblive diely ----------
modul('brana_kridlo')                           # kridlo brany 4 x 4.4, pant v (0,0,0), kridlo smeruje do +x
for i in range(8):
    kocka((0.25 + i * 0.5, 2.2, 0), (0.48, 4.4 - (i % 3) * 0.04, 0.3), DREVO2 if i % 2 else DREVO, skos=0.03)
for y in (0.5, 2.2, 3.85):
    for s in (-0.18, 0.18):
        kocka((2.0, y, s), (3.96, 0.22, 0.07), ZELEZO2, skos=0.02)
        for i in range(8):
            balvan((0.25 + i * 0.5, y, s * 1.25), (0.1, 0.1, 0.07), ZELEZO, 1, 0.0)
for s in (-0.2, 0.2):
    kruh((3.45, 1.7, s), (0, 0, 1), 0.2, 0.04, ZELEZO)

modul('mreza')                                  # mreza 4.4 x 3.6, stred dole
for i in range(12):
    x = -2.2 + i * 0.4
    valec((x, 0.0, 0), (x, 3.6, 0), 0.05, ZELEZO2, strany=6)
    valec((x, 0.0, 0), (x, -0.16, 0), 0.05, ZELEZO2, 0.005, 6)
for y in (0.35, 1.5, 2.65, 3.55):
    kocka((0, y, 0), (4.5, 0.11, 0.09), ZELEZO, skos=0.02)

modul('mreza_klietky')                          # panel mrezi 1 x 2.8 (hra ho sklada do klietok)
for i in range(5):
    x = -0.4 + i * 0.2
    valec((x, 0, 0), (x, 2.8, 0), 0.028, ZELEZO, strany=5)
for y in (0.08, 1.4, 2.74):
    kocka((0, y, 0), (1.0, 0.07, 0.07), ZELEZO2)

modul('dvere_klietky')                          # dvere 1.6 x 2.6, pant v (0,0,0), do +x
for i in range(8):
    x = 0.06 + i * 0.21
    valec((x, 0.05, 0), (x, 2.6, 0), 0.032, ZELEZO, strany=5)
for y in (0.1, 1.3, 2.55):
    kocka((0.8, y, 0), (1.62, 0.1, 0.09), ZELEZO2)
kocka((1.45, 1.3, 0), (0.22, 0.28, 0.14), BRONZ, skos=0.02)

modul('paka')                                   # rukovat paky, otoca sa okolo (0,0,0)
valec((0, 0, 0), (0, 1.05, 0), 0.055, ZELEZO)
balvan((0, 1.12, 0), (0.2, 0.2, 0.2), CERVENA, 1, 0.0)

modul('podstavec_paky')
kocka((0, 0.25, 0), (0.5, 0.5, 0.8), KAMEN2, skos=0.06)
for x in (-0.14, 0.14):
    kocka((x, 0.55, 0), (0.08, 0.24, 0.45), ZELEZO2, skos=0.02)

# ---------- NOVE: pristavne mesto z vrakov ----------
modul('trup')                                   # obrateny trup lode ako strecha: obluk dlzky 1 (z) x sirky 1 (x) x vysky 1 (y), spodok otvoreny
for i, a in enumerate([k * 0.28 - 1.4 for k in range(11)]):
    x, y = 0.5 * math.sin(a), math.cos(a)
    fi = math.atan2(-math.sin(a), 0.5 * math.cos(a))             # sklon dosky podla oblúka
    kocka((x, y, 0), (0.24, 0.035, 1.0), C(0xe8e4de) if i % 3 else C(0xd8d2c8), rot=(0, 0, fi), skos=0.01, sum=0.006, k=0.12)
for z in (-0.4, 0.0, 0.4):                                       # rebra pod strechou
    tyc([(0.5 * math.sin(a), math.cos(a) - 0.04, z) for a in (-1.4, -0.7, 0.0, 0.7, 1.4)], [0.025] * 5, DREVO2, 4)
kocka((0, 1.0, 0), (0.09, 0.06, 1.06), DREVO2, skos=0.01)       # kyl navrchu
kocka((0, 0.9, -0.5), (0.2, 0.3, 0.06), DREVO2)                  # zvysok predku / zadku
kocka((0, 0.9, 0.5), (0.2, 0.3, 0.06), DREVO2)

modul('stojan')                                 # stojan na zbrane 1.8 x 1.6, zbrane smeruju hore (pistole, muskety, sable)
for x in (-0.85, 0.85):
    kocka((x, 0.78, 0), (0.1, 1.55, 0.1), DREVO2, skos=0.02)
for y in (0.55, 1.45):
    kocka((0, y, 0), (1.8, 0.09, 0.12), DREVO2, skos=0.02)
for i, x in enumerate((-0.55, -0.2, 0.15, 0.5)):
    valec((x, 0.4, 0.02), (x, 1.75, 0.02), 0.03, ZELEZO2, 0.028, 6)
    kocka((x, 0.62, 0.02), (0.09, 0.5, 0.09), DREVO, skos=0.02)

hotovo()
VON = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modely', 'pevnost')
os.makedirs(VON, exist_ok=True)
cesta = os.path.join(VON, 'moduly.glb')
bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_yup=True, export_texcoords=False,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
tri = {}
for o in bpy.data.objects:
    if o.type == 'MESH':
        tri[o.parent.name] = sum(len(p.vertices) - 2 for p in o.data.polygons)
print('HOTOVO', cesta, os.path.getsize(cesta), 'B,', tri)
