# ZBROJNICA A SKLAD PREDKOV v Kovacskej dielni -> modely/dielna/zbrojnica.glb
# Spustenie: "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python nastroje/blender/dielna_zbrojnica.py
#
# SURADNICE ako dielna.py: x = t (do boku), y = vyska nad morom, z = s (od krateru dolu svahom).
# Cisla = src/obsah/zbrojnica.js (menit na oboch miestach!)
# OBJEKTY (hra ich hlada podla mena, src/dielna_zbrojnica.js):
#   stavba          mury, stlpy, podlaha, tramy, cast strechy, truhlice (spodky)
#   opravene        opravene dosky strechy, stojany so zbranami, police, pracovny stol, figurina, lampy
#   zrucanina       zasypany vchod do skladu, spadnute dosky strechy, rozpadnute police, prevrateny stol
#   veko_0..2       veka truhlic (pivot na zadnej hrane, rot z)
# MATERIALY: kamen, kov (farby vo vrcholoch), runa_zbrojnica, lampa
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mob import *
from siet import *

zacni()
rnd = random.Random(2811)
kamen = farebny('kamen', 0.95)
kov = farebny('kov', 0.5, 0.65)
runa_mat = material('runa_zbrojnica', 0x2a140a, 0.6, ziara=0xff7a18, sila=2.0)
lampa = material('lampa', 0x3a1a08, 0.6, ziara=0xff8a24, sila=3.0)

C = srgb
CADIC, CADIC2, TESANY, TESANY2 = C(0x312c29), C(0x26221f), C(0x584c41), C(0x463d36)
DLAZBA, SPARA, MACH = C(0x453b34), C(0x100e0d), C(0x333a1c)
BRONZ, BRONZ2, ZELEZO, ZELEZO2 = C(0x8a6430), C(0x4c3820), C(0x6a7078), C(0x2e3034)
DREVO, DREVO2, KOZA, LATKA, OBSID = C(0x5a3a22), C(0x3c2616), C(0x6a4226), C(0x7a2418), C(0x14121a)

F = 30.0                      # podlaha terasy
PT, DOD, DDO = -16.2, 107.9, 110.3
STOL_T, STOL_S = -13.85, 111.25
TRUHLA_T, TRUHLY = -18.6, (107.15, 109.1, 111.05)
POLOHA = {None: V((0, 0, 0))}


def uzol(meno, poz=(0, 0, 0)):
    o = pivot(meno, (0, 0, 0), None)
    o.location = G(*poz)
    POLOHA[meno] = V(poz)
    return o


def daj(piv, mat, verts, faces, farba=None, hladke=False):
    o = POLOHA[piv.name]
    pridaj(piv, mat, ([V(v) - o for v in verts], faces), farba, hladke)


def odtien(zaklad, k=0.14, mach=0.0):
    j = 1 + rnd.uniform(-k, k)
    s = rnd.uniform(0, 50)

    def f(p, n):
        c = jas(zaklad, j * (1 + sum3(p, 0.7, s) * 0.18 + n.y * 0.12))
        if mach and n.y > 0.5 and sum3(p, 0.35, 7.0) > 0.25:
            c = mix(c, MACH, mach)
        return c
    return f


KOCKA_F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]


def kvader(piv, stred, rozmer, farba=CADIC, rot=(0, 0, 0), mat=None, krivost=0.0, k=0.14, mach=0.0, zuz=1.0):
    w, h, d = (r / 2 for r in rozmer)
    verts = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                z = zuz if sy > 0 else 1.0
                p = V((sx * w * z, sy * h, sz * d * z)) + V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * krivost
                verts.append(otoc(p, rot) + V(stred))
    m = mat or kamen
    daj(piv, m, verts, KOCKA_F, odtien(farba, k, mach) if m in (kamen, kov) else None)


def K(piv, stred, rozmer, farba, **kw):          # kovovy kvader
    kvader(piv, stred, rozmer, farba, mat=kov, **kw)


def tyc(piv, a, b, r1, farba, r2=None, mat=None, strany=7, splosti=1.0):
    v, f = rurka([a, b], [r1, r1 if r2 is None else r2], strany, splosti)
    m = mat or kamen
    daj(piv, m, v, f, odtien(farba, 0.1) if m in (kamen, kov) else None)


def balvan(piv, stred, r, farba=CADIC, splosti=0.7):
    seed = rnd.uniform(0, 90)
    v, f = elipsoid(stred, (r, r * splosti, r * rnd.uniform(0.8, 1.2)), (rnd.uniform(-0.3, 0.3), rnd.uniform(0, 6), 0), 1,
                    lambda d: 1 + sum3(d, 1.7, seed) * 0.45)
    daj(piv, kamen, v, f, odtien(farba, 0.2))


def elips(piv, stred, polomery, farba, mat=None, delenie=2):
    v, f = elipsoid(stred, polomery, (0, 0, 0), delenie)
    m = mat or kamen
    daj(piv, m, v, f, odtien(farba, 0.06), True)


def mur(piv, os_, pevna, od, do, y0, y1, hrubka, farba=CADIC, sirka=1.25, vyska=0.62):
    """Mur z kvadrov pozdlz osi 'x' (pri s = pevna) alebo 'z' (pri t = pevna)."""
    rady = max(1, round((y1 - y0) / vyska))
    hv = (y1 - y0) / rady
    for i in range(rady):
        u = od
        prva = sirka * rnd.uniform(0.35, 0.6) if i % 2 else None
        while u < do - 0.05:
            w = prva or sirka * rnd.uniform(0.75, 1.25)
            prva = None
            u1 = min(u + w, do)
            if do - u1 < 0.35:
                u1 = do
            c, L = (u + u1) / 2, u1 - u - 0.045
            hr = hrubka + rnd.uniform(-0.05, 0.05)
            stred = (c, y0 + hv * (i + 0.5), pevna) if os_ == 'x' else (pevna, y0 + hv * (i + 0.5), c)
            kvader(piv, stred, (L, hv - 0.045, hr) if os_ == 'x' else (hr, hv - 0.045, L), farba, krivost=0.022, mach=0.3 if i == rady - 1 else 0.0)
            u = u1
    a = (od + do) / 2
    kvader(piv, (a, (y0 + y1) / 2 - 0.03, pevna) if os_ == 'x' else (pevna, (y0 + y1) / 2 - 0.03, a),
           (do - od - 0.06, y1 - y0 - 0.1, hrubka * 0.6) if os_ == 'x' else (hrubka * 0.6, y1 - y0 - 0.1, do - od - 0.06), SPARA, k=0.02)


def runa(piv, x, y, z, v, bok=False):
    """Znak zbrojara: kopija medzi dvoma cepelami (bok=True: na stene otocenej do +x)."""
    def B(dx, dy, w, h, rz=0.0):
        if bok:
            kvader(piv, (x, y + dy, z + dx), (0.06, h, w), mat=runa_mat, rot=(rz, 0, 0))
        else:
            kvader(piv, (x + dx, y + dy, z), (w, h, 0.06), mat=runa_mat, rot=(0, 0, rz))
    B(0, 0, v * 0.1, v)
    B(0, v * 0.52, v * 0.24, v * 0.14)
    for sx in (-1, 1):
        B(sx * v * 0.24, 0, v * 0.08, v * 0.68, sx * 0.42)
    B(0, -v * 0.24, v * 0.5, v * 0.09)


# =====================================================================================================
#  STAVBA
# =====================================================================================================
st = uzol('stavba')
# dlazba (horna plocha tesne nad teraskou)
z = 105.6
while z < 112.15:
    h = min(rnd.uniform(0.9, 1.4), 112.2 - z)
    if 112.2 - z - h < 0.5:
        h = 112.2 - z
    x = -19.4
    while x < -11.5:
        w = min(rnd.uniform(0.9, 1.6), -11.5 - x)
        if -11.5 - x - w < 0.5:
            w = -11.5 - x
        kvader(st, (x + w / 2, F - 0.07, z + h / 2), (w - 0.05, 0.2, h - 0.05), DLAZBA if rnd.random() > 0.2 else TESANY2, krivost=0.012, k=0.16)
        x += w
    z += h
kvader(st, (-11.45, F + 0.0, 108.9), (0.4, 0.14, 6.6), TESANY, krivost=0.03)        # prah

VRCH = F + 3.5
mur(st, 'z', -19.22, 105.6, 112.2, F, VRCH, 0.46)                                    # zadna stena
mur(st, 'x', 105.83, -19.0, -14.45, F, VRCH, 0.46)                                   # severna stena
mur(st, 'x', 112.02, -19.0, -12.1, F, F + 1.05, 0.42, CADIC2)                        # juzny nizky mur
x = -18.8
while x < -12.3:
    kvader(st, (x + 0.35, F + 1.14, 112.02), (0.9, 0.16, 0.56), TESANY, krivost=0.03, mach=0.35)
    x += 1.0
# priecka so vchodom do skladu
mur(st, 'z', PT, 106.0, DOD - 0.28, F, VRCH, 0.34, CADIC2, 0.9)
mur(st, 'z', PT, DDO + 0.28, 111.85, F, VRCH, 0.34, CADIC2, 0.9)
for s in (DOD - 0.12, DDO + 0.12):                                                   # zarubne
    for j in range(4):
        kvader(st, (PT, F + 0.34 + j * 0.66, s), (0.52, 0.62, 0.36 if j % 2 else 0.42), TESANY, krivost=0.025)
kvader(st, (PT, F + 2.88, (DOD + DDO) / 2), (0.56, 0.44, DDO - DOD + 1.0), TESANY, krivost=0.035)   # preklad
mur(st, 'z', PT, DOD - 0.28, DDO + 0.28, F + 3.1, VRCH, 0.34, CADIC2, 0.9, 0.4)
runa(st, PT + 0.3, F + 2.9, (DOD + DDO) / 2, 0.34, True)

# stlpy: predne (3), pri juznom mure a na rohoch
def stlp(x, z, hr=0.52):
    kvader(st, (x, F + 0.17, z), (hr + 0.26, 0.34, hr + 0.26), TESANY2, krivost=0.03)
    n = 4
    for j in range(n):
        kvader(st, (x, F + 0.34 + (j + 0.5) * 2.86 / n, z), (hr - 0.03 * j, 2.86 / n - 0.035, hr - 0.03 * j), TESANY if j % 2 else TESANY2, (0, rnd.uniform(-0.05, 0.05), 0), krivost=0.018)
    kvader(st, (x, F + 3.32, z), (hr + 0.2, 0.24, hr + 0.2), TESANY, krivost=0.025)
    kvader(st, (x, F + 3.47, z), (hr + 0.38, 0.09, hr + 0.38), TESANY2, krivost=0.02)


for s in (105.9, 109.0, 111.98):
    stlp(-11.8, s)
    runa(st, -11.52, F + 2.0, s, 0.55, True)
stlp(-14.45, 105.86, 0.46)
runa(st, -14.45, F + 2.0, 106.12, 0.5)
for x in (-16.2, -14.0):
    for j in range(3):                                                               # stlpiky nad juznym murom
        kvader(st, (x, F + 1.5 + j * 0.66, 112.02), (0.36, 0.62, 0.36), TESANY2, krivost=0.02)

# preklady (tramy z kamena) a okrajove dosky strechy
for z in (105.9, 109.0, 111.98):
    kvader(st, (-15.5, F + 3.69, z), (8.1, 0.34, 0.5), TESANY2, krivost=0.03)
for x in (-19.2, -16.2, -11.8):
    kvader(st, (x, F + 3.63, 108.93), (0.48, 0.24, 6.5), TESANY2, krivost=0.03)


def dosky(piv, x0, x1, vynechaj=()):
    x, i = x0, 0
    while x < x1 - 0.1:
        w = min(1.18, x1 - x)
        for j, (za, zb) in enumerate(((105.55, 108.95), (109.05, 112.3))):
            if (i, j) in vynechaj:
                continue
            kvader(piv, (x + w / 2, F + 3.97 + rnd.uniform(-0.025, 0.03), (za + zb) / 2), (w - 0.07, 0.2, zb - za - 0.04 + rnd.uniform(-0.1, 0.06)),
                   TESANY2 if (i + j) % 2 else CADIC, (0, rnd.uniform(-0.012, 0.012), 0), krivost=0.04, mach=0.4)
        x += w
        i += 1


dosky(st, -19.45, -16.0)                                                             # nad skladom strecha drzi
DIERY = ((0, 1), (1, 0), (2, 0), (2, 1))
dosky(st, -15.96, -11.4, DIERY)
for x in (-17.9, -13.65):                                                            # runove tabule na hrane strechy
    kvader(st, (x, F + 3.75, 112.3), (1.1, 0.6, 0.2), TESANY, krivost=0.03)
    runa(st, x, F + 3.75, 112.43, 0.42)
kvader(st, (-11.52, F + 4.2, 108.95), (0.34, 0.34, 1.5), TESANY, krivost=0.05, zuz=0.8)  # stit nad vchodom
runa(st, -11.33, F + 3.7, 108.0, 0.36, True)
runa(st, -11.33, F + 3.7, 109.95, 0.36, True)

# truhlice: kamenne debny s bronzovym kovanim (spodky su v stavbe, veka samostatne)
for i, s in enumerate(TRUHLY):
    kvader(st, (TRUHLA_T, F + 0.06, s), (0.9, 0.12, 1.55), CADIC2, krivost=0.02)
    kvader(st, (TRUHLA_T - 0.33, F + 0.42, s), (0.1, 0.6, 1.4), TESANY, krivost=0.012)
    kvader(st, (TRUHLA_T + 0.33, F + 0.42, s), (0.1, 0.6, 1.4), TESANY, krivost=0.012)
    for sz in (-1, 1):
        kvader(st, (TRUHLA_T, F + 0.42, s + sz * 0.65), (0.58, 0.6, 0.1), TESANY, krivost=0.01)
    kvader(st, (TRUHLA_T, F + 0.4, s), (0.58, 0.08, 1.22), SPARA)
    for sz in (-0.45, 0.45):
        K(st, (TRUHLA_T + 0.395, F + 0.42, s + sz), (0.04, 0.62, 0.11), BRONZ)
    K(st, (TRUHLA_T + 0.41, F + 0.62, s), (0.05, 0.2, 0.18), BRONZ2)
    ve = uzol('veko_%d' % i, (TRUHLA_T - 0.4, F + 0.74, s))
    kvader(ve, (TRUHLA_T, F + 0.8, s), (0.84, 0.13, 1.46), TESANY2, krivost=0.012)
    kvader(ve, (TRUHLA_T, F + 0.9, s), (0.62, 0.09, 1.24), TESANY, krivost=0.015, zuz=0.86)
    for sz in (-0.45, 0.45):
        K(ve, (TRUHLA_T, F + 0.87, s + sz), (0.88, 0.05, 0.11), BRONZ)
        K(ve, (TRUHLA_T + 0.43, F + 0.8, s + sz), (0.04, 0.16, 0.11), BRONZ)
    runa(ve, TRUHLA_T + 0.43, F + 0.81, s, 0.15, True)

# =====================================================================================================
#  OPRAVENE: strecha, zbrane predkov, police, pracovny stol, figurina, lampy
# =====================================================================================================
op = uzol('opravene')
x, i = -15.96, 0
while x < -11.5:
    w = min(1.18, -11.4 - x)
    for j, (za, zb) in enumerate(((105.55, 108.95), (109.05, 112.3))):
        if (i, j) in DIERY:
            kvader(op, (x + w / 2, F + 3.98, (za + zb) / 2), (w - 0.07, 0.2, zb - za - 0.06), TESANY, krivost=0.025, mach=0.15)
    x += w
    i += 1


def kopia(piv, x, y0, z, dl=2.2, hrot=ZELEZO):
    tyc(piv, (x, y0, z), (x, y0 + dl, z), 0.028, DREVO)
    tyc(piv, (x, y0 + dl - 0.02, z), (x, y0 + dl + 0.34, z), 0.075, hrot, 0.004, kov, 6, 0.4)
    tyc(piv, (x, y0 + dl - 0.1, z), (x, y0 + dl + 0.02, z), 0.045, BRONZ, mat=kov)


def mec(piv, x, y, z, dl=1.0):                       # visi cepelou dole, ploskou do +z
    K(piv, (x, y - dl * 0.36, z), (0.11, dl * 0.72, 0.028), ZELEZO)
    tyc(piv, (x, y - dl * 0.72, z), (x, y - dl * 0.88, z), 0.058, ZELEZO, 0.003, kov, 4, 0.3)
    K(piv, (x, y + 0.02, z), (0.34, 0.07, 0.07), BRONZ)
    tyc(piv, (x, y + 0.04, z), (x, y + 0.27, z), 0.032, KOZA)
    elips(piv, (x, y + 0.31, z), (0.055, 0.055, 0.045), BRONZ, kov, 1)


# stojan na kopije pri severnej stene (hala)
SZ = 106.22
for y in (F + 0.14, F + 1.42):
    kvader(op, (-14.95, y, SZ + 0.04), (0.72, 0.1, 0.26), DREVO2, krivost=0.008)
for j in range(4):
    kopia(op, -15.24 + j * 0.2, F + 0.18, SZ + 0.08, 2.15 + (j % 2) * 0.18, ZELEZO if j % 2 else OBSID)

# priecka (juzny usek, strana do haly): stit predkov + dva skrizene mece
def stit(piv, x, y, z, r, farba):
    tyc(piv, (x, y, z), (x + 0.07, y, z), r, farba, r * 0.93, kamen, 14)
    v, f = torus((x + 0.07, y, z), (1, 0, 0), r * 0.9, 0.045, 18, 5)
    daj(piv, kov, v, f, odtien(BRONZ, 0.08), True)
    elips(piv, (x + 0.1, y, z), (0.07, r * 0.26, r * 0.26), BRONZ, kov)
    for a in range(6):
        u = a / 6 * math.tau
        K(piv, (x + 0.085, y + math.cos(u) * r * 0.58, z + math.sin(u) * r * 0.58), (0.03, 0.07, 0.07), ZELEZO)


stit(op, PT + 0.2, F + 2.15, 111.08, 0.52, LATKA)
stit(op, PT + 0.2, F + 2.2, 106.95, 0.46, DREVO)
for sz, rz in ((111.08, 0.62), (111.08, -0.62)):
    kvader(op, (PT + 0.22, F + 1.05, sz), (0.03, 0.95, 0.1), ZELEZO, (rz, 0, 0), mat=kov)
    kvader(op, (PT + 0.23, F + 1.05 + math.cos(rz) * 0.5, sz + math.sin(rz) * 0.5), (0.07, 0.06, 0.3), BRONZ, (rz, 0, 0), mat=kov)
    kvader(op, (PT + 0.23, F + 1.05 + math.cos(rz) * 0.64, sz + math.sin(rz) * 0.64), (0.06, 0.26, 0.06), KOZA, (rz, 0, 0))

# figurina v brneni predkov (roh pri priecke a severnej stene)
fx, fz = -15.5, 106.66
kvader(op, (fx, F + 0.12, fz), (0.62, 0.16, 0.62), TESANY2, krivost=0.02)
tyc(op, (fx, F + 0.18, fz), (fx, F + 1.0, fz), 0.07, DREVO2)
tyc(op, (fx, F + 0.82, fz), (fx, F + 1.05, fz), 0.25, KOZA, 0.2, kamen, 10, 0.7)
tyc(op, (fx, F + 1.02, fz), (fx, F + 1.62, fz), 0.2, BRONZ, 0.31, kov, 10, 0.66)
tyc(op, (fx, F + 1.62, fz), (fx, F + 1.72, fz), 0.31, BRONZ2, 0.12, kov, 10, 0.66)
for sx in (-1, 1):
    elips(op, (fx + sx * 0.34, F + 1.58, fz), (0.15, 0.12, 0.17), BRONZ, kov, 1)
elips(op, (fx, F + 1.94, fz), (0.18, 0.2, 0.19), ZELEZO, kov)
K(op, (fx, F + 1.9, fz + 0.18), (0.22, 0.055, 0.04), ZELEZO2)
K(op, (fx, F + 2.17, fz), (0.05, 0.14, 0.34), BRONZ)
K(op, (fx, F + 0.99, fz), (0.52, 0.09, 0.38), BRONZ2)

# police na severnej stene skladu (nad truhlicami je zadna stena)
def polica(piv, y):
    kvader(piv, (-17.75, y, 106.22), (2.2, 0.08, 0.34), DREVO, krivost=0.008)
    for x in (-18.7, -16.8):
        kvader(piv, (x, y - 0.16, 106.17), (0.1, 0.26, 0.24), TESANY2, krivost=0.01)


for y in (F + 1.0, F + 1.75, F + 2.5):
    polica(op, y)
for y in (F + 1.04, F + 1.79, F + 2.54):
    x = -18.7
    while x < -16.9:
        typ = rnd.randrange(4)
        if typ == 0:                                  # dzban
            tyc(op, (x, y, 106.24), (x, y + 0.2, 106.24), 0.09, C(0x8a4a2a), 0.13, kamen, 9)
            tyc(op, (x, y + 0.2, 106.24), (x, y + 0.34, 106.24), 0.13, C(0x8a4a2a), 0.05, kamen, 9)
        elif typ == 1:                                # ingoty
            for j in range(3):
                K(op, (x + (j % 2) * 0.06 - 0.03, y + 0.04 + (j // 2) * 0.08, 106.24 + (j == 1) * 0.04), (0.2, 0.075, 0.1), ZELEZO)
        elif typ == 2:                                # zvitok koze
            tyc(op, (x - 0.12, y + 0.08, 106.25), (x + 0.12, y + 0.08, 106.25), 0.08, KOZA)
        else:                                         # skrinka
            kvader(op, (x, y + 0.1, 106.23), (0.26, 0.2, 0.22), DREVO2, krivost=0.008)
            K(op, (x, y + 0.1, 106.35), (0.05, 0.08, 0.02), BRONZ)
        x += rnd.uniform(0.36, 0.5)

# pracovny stol zbrojara pri juznom mure + naradie
for x in (-1.05, 1.05):
    kvader(op, (STOL_T + x, F + 0.42, STOL_S + 0.1), (0.3, 0.82, 0.72), TESANY2, krivost=0.025, zuz=0.9)
kvader(op, (STOL_T, F + 0.9, STOL_S + 0.1), (2.65, 0.16, 0.95), TESANY, krivost=0.018)
kvader(op, (STOL_T, F + 0.995, STOL_S + 0.06), (2.4, 0.05, 0.74), DREVO, krivost=0.006)
kvader(op, (STOL_T, F + 0.34, STOL_S + 0.12), (1.85, 0.07, 0.55), DREVO2)
for j in range(3):
    balvan(op, (STOL_T - 0.6 + j * 0.55, F + 0.46, STOL_S + 0.15), 0.14, OBSID if j == 1 else TESANY2)
Y = F + 1.03
K(op, (STOL_T - 0.78, Y + 0.09, STOL_S + 0.12), (0.34, 0.1, 0.2), ZELEZO2)          # mala nakovka
K(op, (STOL_T - 0.78, Y + 0.17, STOL_S + 0.12), (0.5, 0.08, 0.2), ZELEZO)
tyc(op, (STOL_T - 0.35, Y + 0.03, STOL_S - 0.12), (STOL_T - 0.02, Y + 0.03, STOL_S + 0.16), 0.025, DREVO)  # kladivo
K(op, (STOL_T - 0.03, Y + 0.06, STOL_S + 0.17), (0.2, 0.1, 0.1), ZELEZO2, rot=(0, 0.87, 0))
K(op, (STOL_T + 0.5, Y + 0.015, STOL_S - 0.02), (0.72, 0.025, 0.1), ZELEZO, rot=(0, 0.18, 0))              # rozrobena cepel
tyc(op, (STOL_T + 0.86, Y + 0.02, STOL_S - 0.085), (STOL_T + 1.07, Y + 0.02, STOL_S - 0.12), 0.03, KOZA)
kvader(op, (STOL_T + 0.65, Y + 0.012, STOL_S + 0.26), (0.55, 0.02, 0.3), KOZA, (0, -0.25, 0), krivost=0.02)
tyc(op, (STOL_T + 1.05, Y, STOL_S + 0.3), (STOL_T + 1.05, Y + 0.16, STOL_S + 0.3), 0.09, BRONZ2, 0.11, kov, 9)
for j in range(3):
    tyc(op, (STOL_T + 1.05, Y + 0.1, STOL_S + 0.3), (STOL_T + 0.98 + j * 0.07, Y + 0.42, STOL_S + 0.3), 0.014, ZELEZO, mat=kov, strany=5)
# nad stolom zavesene naradie na tyci medzi stlpikmi
tyc(op, (-16.0, F + 2.35, 111.96), (-12.1, F + 2.35, 111.96), 0.04, BRONZ2, mat=kov)
for j, x in enumerate((-15.3, -14.75, -14.45)):
    mec(op, x, F + 2.0, 111.9, 0.85 + j * 0.1) if j != 1 else kopia(op, x, F + 1.3, 111.9, 0.7)
for x in (-13.55, -13.15):                                                           # sekery
    tyc(op, (x, F + 1.45, 111.92), (x, F + 2.33, 111.92), 0.028, DREVO)
    K(op, (x + 0.09, F + 1.58, 111.92), (0.2, 0.24, 0.05), ZELEZO)
    K(op, (x + 0.22, F + 1.58, 111.92), (0.07, 0.34, 0.03), ZELEZO)
for x in (-12.6, -12.35):                                                            # klieste
    tyc(op, (x, F + 1.55, 111.92), (x + 0.07, F + 2.33, 111.92), 0.018, ZELEZO2, mat=kov, strany=5)

# lampy: kamenne misky so zeravymi uhlikmi (v sieni a v sklade)
for x, y, z in ((-14.45, F + 2.55, 106.2), (PT + 0.34, F + 2.55, DOD - 0.55), (PT + 0.34, F + 2.55, DDO + 0.55), (-18.86, F + 2.3, 108.12), (-18.86, F + 2.3, 110.08)):
    tyc(op, (x, y - 0.12, z), (x, y + 0.04, z), 0.07, BRONZ2, 0.16, kov, 8)
    kvader(op, (x, y + 0.06, z), (0.2, 0.05, 0.2), mat=lampa, krivost=0.02)
    kvader(op, (x, y + 0.13, z), (0.09, 0.1, 0.09), mat=lampa, rot=(0, 0.7, 0), zuz=0.2)

# =====================================================================================================
#  ZRUCANINA: zasypany vchod do skladu, spadnute dosky, rozpadnute police, prevrateny stol
# =====================================================================================================
zr = uzol('zrucanina')
for _ in range(46):                                                                  # zaval vo dverach
    u = rnd.random()
    s = rnd.uniform(DOD - 0.05, DDO + 0.05)
    balvan(zr, (PT + rnd.uniform(-0.3, 0.45) * (1 - u), F + u * u * 2.1 + 0.15, s), rnd.uniform(0.2, 0.52) * (1 - u * 0.35), CADIC if rnd.random() < 0.55 else TESANY2)
for j, s in enumerate((108.35, 109.05, 109.75)):
    kvader(zr, (PT, F + 1.0, s), (0.3, 2.3, 0.62), CADIC2 if j % 2 else TESANY2, ((j - 1) * 0.12, 0, 0), krivost=0.09)
kvader(zr, (-13.6, F + 0.75, 107.6), (1.05, 0.2, 2.7), TESANY2, (0.32, 0.35, 0.5), krivost=0.08)      # spadnute dosky
kvader(zr, (-12.7, F + 0.2, 110.0), (1.05, 0.2, 2.2), CADIC, (0.05, -0.6, 0.08), krivost=0.12)
kvader(zr, (-15.2, F + 0.12, 109.2), (0.9, 0.18, 1.2), TESANY2, (0, 0.9, 0.04), krivost=0.14)
for cx, cz, n in ((-13.4, 107.7, 12), (-12.9, 110.3, 10), (-15.0, 106.9, 9), (-14.2, 111.1, 7)):
    for _ in range(n):
        balvan(zr, (cx + rnd.uniform(-0.8, 0.8), F + 0.1, cz + rnd.uniform(-0.6, 0.6)), rnd.uniform(0.09, 0.3), CADIC if rnd.random() < 0.6 else TESANY2)
kvader(zr, (STOL_T, F + 0.42, STOL_S - 0.1), (2.5, 0.16, 0.9), TESANY2, (0, 0.12, 0.36), krivost=0.05)  # zlomeny stol
kvader(zr, (STOL_T - 1.0, F + 0.3, STOL_S + 0.2), (0.3, 0.6, 0.66), CADIC2, (0, 0.2, -0.3), krivost=0.05)
for j in range(6):                                                                   # rozlamane police a nasady
    kvader(zr, (-15.2 + rnd.uniform(-0.5, 1.6), F + 0.09 + j * 0.015, 106.6 + rnd.uniform(0, 0.8)), (rnd.uniform(0.6, 1.4), 0.07, 0.16), DREVO2, (0, rnd.uniform(0, 3), rnd.uniform(-0.15, 0.15)), krivost=0.02)
for j in range(3):
    tyc(zr, (-15.3 + j * 0.3, F + 0.06, 106.4), (-13.9 + j * 0.5, F + 0.1, 107.4 + j * 0.3), 0.028, DREVO2)
K(zr, (-14.6, F + 0.06, 110.2), (0.8, 0.03, 0.1), BRONZ2, rot=(0, 0.7, 0))           # zhrdzavena cepel
tyc(zr, (-13.2, F + 0.2, 109.3), (-13.2, F + 0.26, 109.34), 0.42, DREVO2, mat=kamen, strany=11)

hotovo()

cesta = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modely', 'dielna', 'zbrojnica.glb')
bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_yup=True, export_texcoords=False,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
tri = {}
for o in bpy.data.objects:
    if o.type == 'MESH':
        tri[o.parent.name] = tri.get(o.parent.name, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
print('HOTOVO', cesta, os.path.getsize(cesta), 'B,', sum(tri.values()), 'trojuholnikov', tri)
