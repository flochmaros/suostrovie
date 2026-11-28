# KOVACSKA DIELNA PREDKOV na Ohnivej hore -> modely/dielna/dielna.glb
# Spustenie: "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python nastroje/blender/dielna.py
#
# SURADNICE (suradnice hry, y hore): x = t (do boku), y = vyska nad morom, z = s (od stredu krateru dolu svahom).
# Hra model umiestni do stredu krateru a otoci. Cisla teras = DIELNA v src/ostrovy/ohniva_hora.js (menit na oboch miestach!)
#
# OBJEKTY (hra ich hlada podla mena, src/dielna.js):
#   stavba                      murivo, schody, zlaby, stena s maskou, kominy, sochy, stlpy, sut
#   <cast>_cele / <cast>_zrucanina   cast = stavidlo | kotol | formy | kovadlina
#   brana (hore/dole), paka_stavidla (rot x), kotol_tavny (sklapa sa, rot x), koleso (rot x), kladivo (rot z)
#   tvar_hruda | tvar_noz | tvar_sekera | tvar_krompac | tvar_mec   tvary odliatkov (hra ich kopiruje)
# MATERIALY: kamen, kov (farby vo vrcholoch), tma, runa_<cast>, oci, zar_kotol, zar_komin, tvar
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mob import *
from siet import *

zacni()
rnd = random.Random(1119)
C = srgb
kamen = farebny('kamen', 0.95)
kov = farebny('kov', 0.5, 0.65)
tma = material('tma', 0x0d0a09, 1.0)
tvar_mat = material('tvar', 0xffa040, 0.6)
CASTI = ('stavidlo', 'kotol', 'formy', 'kovadlina')
runy = {c: material('runa_' + c, 0x2a140a, 0.6, ziara=0xff7a18, sila=2.0) for c in CASTI}
oci = material('oci', 0x2a0e06, 0.5, ziara=0xff5410, sila=2.0)
zar_kotol = material('zar_kotol', 0x2a120a, 0.7, ziara=0xff5a10, sila=1.0)
zar_komin = material('zar_komin', 0x301008, 0.8, ziara=0xff5a10, sila=2.0)

# farby kamena: cadic (muri), svetlejsi tesany kamen (rimsy, sochy), dlazba
CADIC, CADIC2, TESANY, TESANY2 = C(0x312c29), C(0x26221f), C(0x584c41), C(0x463d36)
SCHOD, SCHOD2 = C(0x4a4038), C(0x3d352e)
DLAZBA, SPARA, SADZA, MACH = C(0x3d352f), C(0x100e0d), C(0x171412), C(0x333a1c)
BRONZ, BRONZ2, ZELEZO, ZELEZO2, DREVO = C(0x7c5a2c), C(0x4c3820), C(0x5c6066), C(0x2e3034), C(0x4a3120)

POLOHA = {None: V((0, 0, 0))}      # pivot -> absolutna poloha (vsetky tvary zadavame v absolutnych suradniciach)


def uzol(meno, poz=(0, 0, 0), rodic=None):
    o = pivot(meno, (0, 0, 0), rodic)
    p = V(poz)
    o.location = G(*(p - POLOHA[rodic.name if rodic else None]))
    POLOHA[meno] = p
    return o


def daj(piv, mat, verts, faces, farba=None, hladke=False):
    o = POLOHA[piv.name]
    pridaj(piv, mat, ([V(v) - o for v in verts], faces), farba, hladke)


def odtien(zaklad, k=0.14, mach=0.0):
    """farba(p, n): nahodny odtien bloku + flaky, tmavsi spodok, svetlejsi vrch, obcas mach"""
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
    """Kamenny blok; krivost = nahodny posun rohov (m), zuz = zuzenie vrchu."""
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


def balvan(piv, stred, r, farba=CADIC, splosti=0.7, mach=0.0):
    seed = rnd.uniform(0, 90)
    v, f = elipsoid(stred, (r, r * splosti, r * rnd.uniform(0.8, 1.2)), (rnd.uniform(-0.3, 0.3), rnd.uniform(0, 6), 0), 1,
                    lambda d: 1 + sum3(d, 1.7, seed) * 0.45)
    daj(piv, kamen, v, f, odtien(farba, 0.2, mach))


def tyc(piv, body, polomery, farba=BRONZ, mat=None, strany=8, splosti=1.0):
    v, f = rurka(body, polomery, strany, splosti)
    m = mat or kov
    daj(piv, m, v, f, odtien(farba, 0.1) if m in (kamen, kov) else None)


def valec(piv, a, b, r1, r2=None, farba=TESANY, mat=None, strany=10):
    tyc(piv, [a, b], [r1, r1 if r2 is None else r2], farba, mat or kamen, strany)


def prstenec(piv, stred, normala, R, r, farba=BRONZ, mat=None, n=24, m_=6):
    v, f = torus(stred, normala, R, r, n, m_)
    m = mat or kov
    daj(piv, m, v, f, odtien(farba, 0.08) if m in (kamen, kov) else None, True)


def mur(piv, od, do, y0, y1, hrubka, farba=CADIC, sirka=2.1, vyska=1.05, hlbka_blokov=0.35):
    """Mur z kamennych kvadrov od bodu od=(x,z) po do=(x,z), od y0 po y1. Za blokmi je tmava vypln (spary)."""
    a, b = V((od[0], 0, od[1])), V((do[0], 0, do[1]))
    smer = b - a
    L = smer.length
    if L < 0.05:
        return
    smer.normalize()
    uhol = math.atan2(-smer.z, smer.x)                     # otocenie bloku (os x pozdlz muru)
    H = y1 - y0
    rady = max(1, round(H / vyska))
    hv = H / rady
    stred = (a + b) / 2
    kvader(piv, (stred.x, y0 + H / 2 - 0.04, stred.z), (L - 0.05, H - 0.1, hrubka * 0.7), SPARA, (0, uhol, 0), k=0.03)
    for i in range(rady):
        u = -rnd.uniform(0, sirka * 0.6) if i % 2 else 0.0
        while u < L - 0.15:
            w = sirka * rnd.uniform(0.7, 1.3)
            u0, u1 = max(u, 0.0), min(u + w, L)
            if L - u1 < 0.5:
                u1 = L
            p = a + smer * ((u0 + u1) / 2)
            kvader(piv, (p.x, y0 + hv * (i + 0.5), p.z), (u1 - u0 - 0.07, hv - 0.07, hrubka + rnd.uniform(-hlbka_blokov, hlbka_blokov) * 0.5),
                   farba, (0, uhol, 0), krivost=0.035, mach=0.35 if i == rady - 1 else 0.0)
            u = u1 if u1 >= L else u + w


def runa(piv, mat, x, y, z, v, bok=False):
    """Svietiaci znak predkov na stene (bok=True: stena otocena do strany x)."""
    def B(dx, dy, w, h):
        kvader(piv, (x, y + dy, z + dx) if bok else (x + dx, y + dy, z), (0.09, h, w) if bok else (w, h, 0.09), mat=mat)
    B(0, 0, v * 0.11, v)
    B(0, v * 0.2, v * 0.62, v * 0.11)
    B(-v * 0.27, v * 0.34, v * 0.11, v * 0.28)
    B(v * 0.27, v * 0.34, v * 0.11, v * 0.28)
    B(0, -v * 0.3, v * 0.38, v * 0.1)


# =====================================================================================================
#  STAVBA: terasy, mury, schody, dlazba, zlaby
# =====================================================================================================
st = uzol('stavba')
HW = 20.0
FACE = [99.0, 113.0, 127.0, 143.0]       # celo oporneho muru kazdej terasy (z)
Y = [38.0, 30.0, 23.0, 16.0]
ZAC = [83.0] + FACE[:3]
SCHODY = [15.0, 9.0, 15.0, 0.0]
DLZKY = [11.0, 11.0, 11.0, 14.0]
SPODOK = [24.0, 15.0, 9.0, 3.0]          # po ake y siaha murivo terasy (pod povrch svahu)

for i in range(4):
    y, z0, z1 = Y[i], ZAC[i], FACE[i]
    dole = Y[i + 1] if i < 3 else 4.2        # 4.2 = DIELNA.pata v ohniva_hora.js
    ts, d = SCHODY[i], DLZKY[i]
    # celny oporny mur (v mieste schodiska konci na urovni dlazby - schody su pred nim)
    mur(st, (-HW - 0.5, z1 - 0.45), (HW + 0.5, z1 - 0.45), SPODOK[i], y - 0.15, 1.5)
    # opierne piliere z blokov (skosene), mimo schodiska a lavoveho zlabu
    for px in (-19.0, -15.0, -6.0, 6.0, 12.0 if i != 1 else 15.5, 19.0):
        if abs(px - ts) < 4.4 or abs(px - 9.0) < 1 and i == 1:
            continue
        kvader(st, (px, dole - 1.2, z1 + 0.55), (1.9, 4.0, 1.7), CADIC2, krivost=0.08, zuz=0.9)
        kvader(st, (px, dole + (y - dole) * 0.52, z1 + 0.35), (1.55, (y - dole) * 0.6, 1.15), CADIC2, krivost=0.06, zuz=0.8)
        kvader(st, (px, y - 0.9, z1 + 0.3), (1.7, 0.5, 1.1), TESANY2, krivost=0.05)
    # rimsa + zabradlie so zubami
    x = -HW - 0.5
    while x < HW + 0.4:
        w = rnd.uniform(1.4, 2.4)
        x1 = min(x + w, HW + 0.5)
        cx = (x + x1) / 2
        if abs(cx - ts) > 3.5:
            kvader(st, (cx, y - 0.2, z1 - 0.1), (x1 - x - 0.06, 0.45, 1.2), TESANY, krivost=0.05, mach=0.3)
        x = x1
    x = -HW
    while x <= HW:
        if abs(x - ts) > 3.6 and not (abs(x) < 1.3 and i < 2) and not (abs(x + 10) < 1.4):
            h = rnd.choice((0.95, 0.95, 0.95, 0.45, 0.2))      # niektore zuby su zrutene
            kvader(st, (x, y + h / 2, z1 - 0.5), (1.15, h, 0.6), TESANY2, krivost=0.07, zuz=0.88)
            if h > 0.9:
                kvader(st, (x, y + h + 0.12, z1 - 0.5), (1.35, 0.22, 0.75), TESANY, krivost=0.04, mach=0.4)
            else:
                balvan(st, (x + rnd.uniform(-1, 1), y + 0.15, z1 - rnd.uniform(1.2, 2.2)), rnd.uniform(0.2, 0.4), TESANY2)
        x += 2.5
    # bocne mury
    for sx in (-1, 1):
        mur(st, (sx * HW, z0), (sx * HW, z1 - 0.9), SPODOK[i], y - 0.15, 1.2, CADIC2, 2.6, 1.3)
        z = z0 + 0.8
        while z < z1 - 1.0:
            kvader(st, (sx * HW, y - 0.15, z), (1.5, 0.35, rnd.uniform(1.5, 1.9)), TESANY2, krivost=0.05, mach=0.4)
            z += 1.85
    # vypln pod dlazbou + dlazba z dosiek (horna plocha = y)
    kvader(st, (0, y - 0.9, (z0 + z1) / 2 - 0.4), (2 * HW - 0.6, 1.2, z1 - z0 - 0.7), SPARA, k=0.02)
    z = z0
    while z < z1 - 0.9:
        h = min(rnd.uniform(1.7, 2.5), z1 - 0.9 - z)
        if z1 - 0.9 - z - h < 0.8:
            h = z1 - 0.9 - z
        x = -HW + 0.4
        while x < HW - 0.4:
            w = min(rnd.uniform(1.8, 3.2), HW - 0.4 - x)
            if HW - 0.4 - x - w < 1.0:
                w = HW - 0.4 - x
            cx, cz = x + w / 2, z + h / 2
            vo_schodoch = i > 0 and abs(cx - SCHODY[i - 1]) < 3.4 and cz < ZAC[i] + DLZKY[i - 1] - 0.3
            if not vo_schodoch:
                kvader(st, (cx, y - 0.2 + rnd.uniform(-0.015, 0.02), cz), (w - 0.09, 0.4, h - 0.09),
                       DLAZBA if rnd.random() > 0.12 else CADIC, krivost=0.025, k=0.18, mach=0.25 if abs(cx) > 15 else 0.0)
            x += w
        z += h
    # schodisko
    n = 22 if i < 3 else 26
    for j in range(n):
        top = y - (j + 0.5) * (y - dole) / n + 0.1
        zz = z1 + (j + 0.5) * d / n
        kvader(st, (ts, (top + SPODOK[i]) / 2 if j % 6 == 0 else top - 0.9, zz),
               (5.4 + (j / n * 1.6 if i == 3 else 0), top - SPODOK[i] if j % 6 == 0 else 1.8, d / n + 0.06),
               SCHOD if j % 2 else SCHOD2, krivost=0.025, mach=0.15)
    for sx in (-1, 1):                                        # nizke bocne obrubniky schodov so stlpikmi
        bx = ts + sx * (3.2 if i < 3 else 3.7)
        for j in range(8):
            u = (j + 0.5) / 8
            top = y - u * (y - dole) + 0.55
            kvader(st, (bx + sx * (u * 0.8 if i == 3 else 0), top - 1.4, z1 + u * d), (0.65, 2.8, d / 8 + 0.15), CADIC, (math.atan2(y - dole, d), 0, 0), krivost=0.03)
        kvader(st, (bx, y + 0.7, z1 - 0.2), (1.0, 1.7, 1.0), TESANY, krivost=0.05, zuz=0.85)
        runa(st, runy[CASTI[i]], bx, y + 0.8, z1 + 0.36, 0.6)
    # runy na celnom mure danej terasy (rozsvietia sa po oprave jej casti)
    for rx in (-17.0, -12.5, -3.2, 3.2, 17.0):
        if abs(rx - ts) < 4.5:
            continue
        kvader(st, (rx, y - 2.6, z1 + 0.32), (1.9, 2.5, 0.35), TESANY2, krivost=0.05)
        runa(st, runy[CASTI[i]], rx, y - 2.65, z1 + 0.54, 1.7)

# pod prednym murom: zaklad medzi sochami
mur(st, (-HW - 0.5, 143.6), (-4.6, 143.6), 2.0, 9.4, 1.1, CADIC2)
mur(st, (4.6, 143.6), (HW + 0.5, 143.6), 2.0, 9.4, 1.1, CADIC2)


def zlab(piv, body, sirka=1.9, obrubnik=0.38):
    """Kamenny zlab: tmave dno + dva obrubniky z blokov pozdlz lomenej ciary [(x, y, z), ...] (y = dno)."""
    for a, b in zip(body, body[1:]):
        a, b = V(a), V(b)
        s = b - a
        L = V((s.x, 0, s.z)).length
        uhol = math.atan2(-s.z, s.x)
        n = max(1, int(L / 1.1))
        bok = V((-s.z, 0, s.x)).normalized()
        for j in range(n):
            p = a + s * ((j + 0.5) / n)
            kvader(piv, (p.x, p.y - 0.14, p.z), (L / n + 0.12, 0.3, sirka), SADZA, (0, uhol, 0), k=0.1)
            for sx in (-1, 1):
                q = p + bok * sx * (sirka / 2 + 0.18)
                kvader(piv, (q.x, q.y + 0.05, q.z), (L / n + 0.05, obrubnik + rnd.uniform(-0.05, 0.12), 0.42), CADIC, (0, uhol, 0), krivost=0.05)


def prstenec_blokov(piv, cx, cz, y, R, n, vysk, hr, farba, medzery=()):
    for j in range(n):
        a = (j + 0.5) / n * math.tau
        if any(abs(math.atan2(math.sin(a - m), math.cos(a - m))) < s for m, s in medzery):
            continue
        kvader(piv, (cx + math.sin(a) * R, y + vysk / 2 - 0.05, cz - math.cos(a) * R), (math.tau * R / n - 0.08, vysk + rnd.uniform(-0.05, 0.1), hr), farba, (0, -a, 0), krivost=0.04)


# lavove zlaby (rovnake body ako CESTY v src/dielna.js)
zlab(st, [(0, 38.12, 89.4), (0, 38.12, 98.0)])
zlab(st, [(0, 30.12, 99.9), (0, 30.12, 102.2)])
prstenec_blokov(st, 0, 106, 30.0, 4.75, 30, 0.42, 0.5, CADIC, ((0, 0.28), (-math.pi / 2, 0.26)))
prstenec_blokov(st, 0, 106, 30.0, 2.7, 18, 0.35, 0.4, CADIC2)
for j in range(28):
    a = (j + 0.5) / 28 * math.tau
    kvader(st, (math.sin(a) * 3.75, 29.93, 106 - math.cos(a) * 3.75), (0.9, 0.28, 1.9), SADZA, (0, -a, 0))
zlab(st, [(-4.4, 30.12, 106), (-10, 30.12, 107.6), (-10, 30.12, 112.2)], 1.5)
zlab(st, [(-10, 23.12, 114.0), (-10, 23.12, 126.2)], 1.5)
zlab(st, [(-10, 16.12, 128.0), (-10, 16.12, 138.4)], 1.5)
prstenec_blokov(st, -10, 140, 16.0, 1.75, 14, 0.6, 0.55, TESANY2, ((0, 0.45),))
kvader(st, (-10, 15.9, 140), (3.0, 0.3, 3.0), SADZA, (0, 0.78, 0))

# ---------- nadrz na lavu pred maskou ----------
mur(st, (-5.0, 83.4), (-5.0, 89.4), 37.4, 40.2, 1.0, TESANY2, 1.5, 0.7)
mur(st, (5.0, 83.4), (5.0, 89.4), 37.4, 40.2, 1.0, TESANY2, 1.5, 0.7)
mur(st, (-5.5, 88.9), (-2.7, 88.9), 37.8, 40.2, 0.9, TESANY2, 1.4, 0.7)
mur(st, (2.7, 88.9), (5.5, 88.9), 37.8, 40.2, 0.9, TESANY2, 1.4, 0.7)
for sx in (-1, 1):
    for z in (83.8, 86.4, 89.0):
        kvader(st, (sx * 5.2, 40.6, z), (1.3, 0.7, 1.2), TESANY, krivost=0.06, zuz=0.8)
    runa(st, runy['stavidlo'], sx * 4.0, 39.1, 89.45, 1.2)
kvader(st, (0, 37.9, 86.2), (9.6, 0.4, 5.6), SADZA)

# =====================================================================================================
#  ZADNA STENA S OBROVSKOU MASKOU PREDKA (z jej ust tecie lava do nadrze)
# =====================================================================================================
mur(st, (-HW - 0.5, 82.4), (-7.0, 82.4), 34.0, 46.5, 1.8)
mur(st, (7.0, 82.4), (HW + 0.5, 82.4), 34.0, 46.5, 1.8)
for sx in (-1, 1):
    x = sx * 7.4
    while abs(x) < HW:
        kvader(st, (x + sx * 1.2, 46.8, 82.5), (2.3, 0.7, 2.3), TESANY2, krivost=0.08, mach=0.4)
        if rnd.random() < 0.6:
            kvader(st, (x + sx * 1.2, 47.7, 82.5), (1.3, rnd.uniform(0.7, 1.8), 1.4), TESANY2, krivost=0.1, zuz=0.75)
        x += sx * 3.3
    for rx in (sx * 10.0, sx * 13.2):
        kvader(st, (rx, 42.4, 83.45), (2.0, 4.4, 0.4), TESANY2, krivost=0.05)
        runa(st, runy['stavidlo'], rx, 42.4, 83.7, 2.6)


def tvar_tvare(piv, cx, y, z, m, farba=TESANY, farba2=TESANY2):
    """Kamenna tvar predka (bez ust) so stredom brady v (cx, y, z), mierka m. Pohlad smerom +z."""
    def B(dx, dy, dz, w, h, d, f=farba, **kw):
        kvader(piv, (cx + dx * m, y + dy * m, z + dz * m), (w * m, h * m, d * m), f, **kw)
    # celo, lica, spanky
    B(0, 4.3, -0.15, 5.4, 1.6, 1.0, farba2, krivost=0.05)
    for sx in (-1, 1):
        B(sx * 2.05, 2.1, -0.15, 1.35, 3.2, 1.0, farba2, krivost=0.07)
        B(sx * 1.75, 1.9, 0.35, 1.05, 1.3, 0.55, krivost=0.08, zuz=0.8)           # licna kost
        # obocie: mohutne, sikme
        B(sx * 1.25, 3.95, 0.55, 2.05, 0.55, 0.7, rot=(0, 0, -sx * 0.17), krivost=0.05)
        # ocna jamka + svietiace oko
        kvader(piv, (cx + sx * 1.15 * m, y + 3.25 * m, z + 0.3 * m), (1.25 * m, 0.75 * m, 0.25 * m), mat=tma)
        kvader(piv, (cx + sx * 1.1 * m, y + 3.2 * m, z + 0.46 * m), (0.85 * m, 0.34 * m, 0.12 * m), rot=(0, 0, -sx * 0.1), mat=oci)
        # usi s veľkymi kruhmi
        B(sx * 3.05, 2.9, -0.2, 0.65, 2.6, 0.7, farba2, krivost=0.05)
        prstenec(piv, (cx + sx * 3.1 * m, y + 1.15 * m, z + 0.15 * m), (0, 0, 1), 0.55 * m, 0.17 * m, farba, kamen, 14, 5)
    B(0, 2.7, 0.45, 0.75, 1.9, 0.75, zuz=0.6, krivost=0.03)                         # nos
    B(0, 1.85, 0.65, 1.55, 0.55, 0.75, krivost=0.04, zuz=0.85)                      # nozdry
    # celenka s lucmi
    B(0, 5.35, 0.05, 6.2, 0.55, 1.15, farba, krivost=0.05)
    for j in range(-4, 5):
        h = 2.1 - abs(j) * 0.2
        B(j * 0.68, 5.6 + h / 2, -0.05, 0.52, h, 0.65, farba2 if j % 2 else farba, rot=(0, 0, -j * 0.09), krivost=0.05, zuz=0.55)
    runa(piv, runy['kovadlina'], cx, y + 4.45 * m, z + 0.46 * m, 1.0 * m)


# hlavna maska: usta su tmavy otvor nad nadrzou
kvader(st, (0, 43.8, 81.9), (13.6, 15.0, 1.6), CADIC2, k=0.05)
tvar_tvare(st, 0, 43.2, 83.1, 1.75, TESANY, TESANY2)
kvader(st, (0, 43.7, 83.0), (3.6, 2.3, 0.5), mat=tma)                                  # usta
for sx in (-1, 1):
    kvader(st, (sx * 2.35, 43.5, 83.35), (1.15, 3.1, 1.3), TESANY, krivost=0.08)       # kutiky ust
    for j in range(2):
        kvader(st, (sx * (0.55 + j * 0.85), 44.6, 83.65), (0.5, 0.75, 0.45), TESANY, (math.pi, 0, 0), zuz=0.25)   # horne zuby
kvader(st, (0, 45.15, 83.5), (5.6, 0.7, 1.4), TESANY, krivost=0.06)                    # horna pera
kvader(st, (0, 42.2, 83.7), (4.4, 0.75, 2.0), TESANY, krivost=0.05)                    # spodna pera = vylevka
for sx in (-1, 1):
    kvader(st, (sx * 1.75, 42.75, 84.1), (0.55, 0.55, 1.6), TESANY2, krivost=0.05)
mur(st, (-7.0, 83.0), (-3.0, 83.0), 37.6, 43.4, 1.0, CADIC, 1.6, 0.9)
mur(st, (3.0, 83.0), (7.0, 83.0), 37.6, 43.4, 1.0, CADIC, 1.6, 0.9)


# =====================================================================================================
#  KOMINY, SOCHY STRAZCOV, STLPY, SUT
# =====================================================================================================
def komin(x, z, y0, h):
    n = 9
    for j in range(n):
        u = j / n
        r = 2.5 - 1.15 * u
        valec(st, (x, y0 + h * u, z), (x, y0 + h * (u + 1 / n) - 0.12, z), r, r - 0.14, CADIC if j % 3 else CADIC2, strany=11)
        if j % 3 == 2:
            prstenec(st, (x, y0 + h * (u + 1 / n) - 0.06, z), (0, 1, 0), r - 0.08, 0.24, TESANY2, kamen, 18, 5)
    for j in range(9):
        a = j / 9 * math.tau
        kvader(st, (x + math.cos(a) * 1.35, y0 + h + rnd.uniform(0.1, 0.6), z + math.sin(a) * 1.35), (0.65, rnd.uniform(0.9, 2.0), 0.5), CADIC2, (0, -a + math.pi / 2, 0), krivost=0.1, zuz=0.6)
    valec(st, (x, y0 + h - 0.15, z), (x, y0 + h + 0.12, z), 1.15, 1.15, None, zar_komin, 12)
    for j in range(3):                                          # ziariace okienka
        runa(st, runy[CASTI[j]], x, y0 + 3.5 + j * 4.2, z + 2.5 - 1.15 * (3.5 + j * 4.2) / h + 0.06, 1.3)


komin(-16.5, 87.0, 37.6, 20.0)
komin(16.5, 87.0, 37.6, 17.0)


def socha(x, z, otocena):
    """Kolosalny sediaci strazca predkov (asi 15 m) s kladivom, na vysokom sokli."""
    def B(dx, dy, dz, w, h, d, f=TESANY, rot=(0, 0, 0), **kw):
        kvader(st, (x + dx, dy, z + dz), (w, h, d), f, rot, **kw)
    mur(st, (x - 3.3, z + 2.2), (x + 3.3, z + 2.2), 1.5, 9.0, 1.2, CADIC2, 1.8, 1.1)
    B(0, 5.0, -0.2, 6.4, 8.0, 4.6, CADIC2, krivost=0.05, k=0.05)
    B(0, 9.3, 0, 7.4, 0.8, 6.0, TESANY2, krivost=0.08, mach=0.35)
    for sx in (-1, 1):
        B(sx * 1.45, 11.2, 2.0, 1.55, 3.4, 1.5, TESANY2, krivost=0.1, zuz=0.9)      # holen
        B(sx * 1.45, 9.95, 2.65, 1.8, 0.6, 1.6, TESANY, krivost=0.08)              # chodidlo
        B(sx * 1.45, 13.2, 0.9, 1.75, 1.35, 3.6, TESANY2, krivost=0.1)             # stehno
        B(sx * 2.65, 16.0, -0.4, 1.25, 3.8, 1.5, TESANY2, (0, 0, sx * 0.12), krivost=0.1)   # nadlaktie
        B(sx * 2.45, 14.55, 1.0, 1.1, 1.05, 2.8, TESANY2, krivost=0.08)            # predlaktie
        B(sx * 2.85, 17.9, -0.5, 1.9, 1.15, 2.1, TESANY, krivost=0.12, zuz=0.75, mach=0.5)   # plece
        prstenec(st, (x + sx * 2.45, 14.55, z + 1.9), (0, 0, 1), 0.68, 0.18, TESANY, kamen, 12, 5)
    B(0, 13.3, -0.9, 4.0, 1.9, 2.6, CADIC, krivost=0.1)                             # panva
    B(0, 15.9, -1.0, 3.9, 3.7, 2.4, TESANY2, krivost=0.12, zuz=1.12)                # trup
    B(0, 14.35, 0.35, 4.2, 0.65, 0.5, TESANY)                                       # opasok
    runa(st, runy['formy'], x, 16.3, z + 0.42, 2.0)
    B(0, 18.35, -0.8, 1.4, 0.8, 1.4, CADIC)                                         # krk
    tvar_tvare(st, x, 18.4, z - 0.15, 0.62)
    kvader(st, (x, 19.3, z - 0.05), (1.5, 0.35, 0.5), mat=tma)                      # usta
    B(0, 19.05, 0.0, 1.9, 0.3, 0.7, TESANY)
    B(0, 20.5, -1.15, 3.6, 4.2, 1.2, CADIC2, krivost=0.1)                           # zadna cast hlavy
    # kladivo opreté o zem medzi nohami, obe ruky na nom
    sx = otocena
    valec(st, (x + sx * 0.1, 9.8, z + 3.0), (x, 15.2, z + 2.55), 0.3, 0.27, CADIC2, strany=8)
    B(sx * 0.1, 10.45, 3.05, 2.5, 1.5, 1.5, CADIC, krivost=0.1)
    for dx in (-0.9, 0.9):
        B(sx * 0.1 + dx, 10.45, 3.05, 0.3, 1.7, 1.7, TESANY2)
    B(0, 14.9, 2.5, 2.2, 0.85, 1.15, TESANY, krivost=0.12)                          # dlane
    for _ in range(14):
        balvan(st, (x + rnd.uniform(-4.5, 4.5), rnd.uniform(5.5, 8.0), z + rnd.uniform(1.5, 4.5)), rnd.uniform(0.5, 1.5), CADIC, mach=0.3)


socha(-8.5, 147.0, 1)
socha(8.5, 147.0, -1)


def stlp(x, z, y, vysk, zlomeny):
    kvader(st, (x, y + 0.3, z), (2.0, 0.6, 2.0), TESANY2, krivost=0.06)
    n = max(1, int(vysk / 1.5))
    for j in range(n):
        valec(st, (x + rnd.uniform(-0.07, 0.07), y + 0.6 + j * vysk / n, z + rnd.uniform(-0.07, 0.07)),
              (x, y + 0.6 + (j + 1) * vysk / n - 0.07, z), 0.72, 0.68, TESANY if j % 2 else TESANY2, strany=9)
    if zlomeny:
        balvan(st, (x + 0.15, y + 0.65 + vysk, z), 0.65, TESANY2, 0.6)
        for j in range(3):                                      # spadnute bubny stlpa
            a = rnd.uniform(0, 6)
            px, pz = x - math.copysign(1.7 + j * 1.15, x), z + rnd.uniform(-1.6, 1.6)
            if abs(px) < 19.2:
                valec(st, (px, y + 0.55, pz), (px + math.cos(a) * 1.3, y + 0.55, pz + math.sin(a) * 1.3), 0.62, 0.66, TESANY, strany=9)
    else:
        kvader(st, (x, y + 0.85 + vysk, z), (2.1, 0.55, 2.1), TESANY, krivost=0.06, mach=0.4)
        kvader(st, (x, y + 1.35 + vysk, z), (1.5, 0.5, 1.5), TESANY2, krivost=0.06)
        runa(st, runy['kotol'], x, y + vysk * 0.62, z + 0.74, 1.1)


for x, z, y, h, zl in ((-18.2, 95, 38, 6.6, False), (-18.2, 104, 30, 3.0, True), (18.2, 108, 30, 7.2, False),
                       (-18.2, 117, 23, 6.0, False), (18.2, 121, 23, 2.4, True), (-18.2, 133, 16, 3.6, True),
                       (18.2, 138, 16, 7.0, False), (-15, 139, 16, 1.8, True)):
    stlp(x, z, y, h, zl)

# sut: v rohoch teras a pod murmi
for i in range(4):
    y = Y[i]
    for _ in range(42):
        sx = rnd.choice((-1, 1))
        x = sx * rnd.uniform(15.5, 19.0)
        z = rnd.uniform(ZAC[i] + 1, FACE[i] - 2.4)
        if abs(x - SCHODY[i]) < 4 or i > 0 and abs(x - SCHODY[i - 1]) < 4 and z < ZAC[i] + 12:
            continue
        if rnd.random() < 0.6:
            balvan(st, (x, y + 0.1, z), rnd.uniform(0.15, 0.65), CADIC if rnd.random() < 0.6 else TESANY2)
        else:
            kvader(st, (x, y + 0.2, z), (rnd.uniform(0.6, 1.5), rnd.uniform(0.35, 0.7), rnd.uniform(0.5, 1.0)), TESANY2,
                   (rnd.uniform(-0.25, 0.25), rnd.uniform(0, 6), rnd.uniform(-0.25, 0.25)), krivost=0.08)
    dole = Y[i + 1] if i < 3 else 8.5
    for _ in range(26):                                      # sut pod murom
        x = rnd.uniform(-20, 20)
        if abs(x - SCHODY[i]) < 4.2 or abs(x + 10) < 1.8 or abs(x) < 5 and i < 3:
            continue
        balvan(st, (x, dole + 0.05, FACE[i] + rnd.uniform(0.7, 1.8)), rnd.uniform(0.2, 0.6), CADIC)
# skalne bralo okolo bocnych stran (napoji murivo na svah)
for sx in (-1, 1):
    z = 80.0
    while z < 142:
        i = 0 if z < 99 else 1 if z < 113 else 2 if z < 127 else 3
        balvan(st, (sx * (HW + rnd.uniform(1.0, 2.6)), Y[i] - rnd.uniform(3.5, 7.5), z), rnd.uniform(1.6, 3.4), CADIC2, 1.0)
        z += rnd.uniform(2.0, 3.4)

# =====================================================================================================
#  STAVIDLO
# =====================================================================================================
cele = uzol('stavidlo_cele')
zruc = uzol('stavidlo_zrucanina')
for sx in (-1, 1):
    for j in range(6):
        kvader(cele, (sx * 2.7, 38.55 + j * 1.1, 89.2), (1.55 - j * 0.04, 1.02, 1.7 - j * 0.04), TESANY if j % 2 else TESANY2, krivost=0.05)
    kvader(cele, (sx * 2.7, 45.35, 89.2), (1.9, 0.5, 2.0), TESANY, krivost=0.06)
    kvader(cele, (sx * 2.7, 46.0, 89.2), (1.1, 0.85, 1.2), TESANY2, zuz=0.4)
    kvader(cele, (sx * 1.92, 41.3, 89.55), (0.2, 5.6, 0.35), BRONZ2, mat=kov)              # vodiace listy
    runa(cele, runy['stavidlo'], sx * 2.7, 42.4, 90.1, 1.35)
    prstenec(cele, (sx * 1.55, 44.5, 89.75), (0, 0, 1), 0.38, 0.1)                          # kladky
    tyc(cele, [(sx * 1.55, 44.9, 89.8), (sx * 1.2, 41.0, 89.8)], [0.06, 0.06], ZELEZO2)     # retaze
kvader(cele, (0, 44.95, 89.2), (4.1, 0.85, 1.35), TESANY2, krivost=0.05)                    # preklad
tvar_tvare(cele, 0, 44.55, 89.9, 0.3)
brana = uzol('brana', (0, 38.0, 89.45), cele)
kvader(brana, (0, 39.35, 89.45), (3.75, 2.7, 0.34), BRONZ2, mat=kov, krivost=0.02, k=0.05)
for dy in (38.3, 39.35, 40.45):
    kvader(brana, (0, dy, 89.66), (3.8, 0.24, 0.14), BRONZ, mat=kov)
for dx in (-1.35, -0.45, 0.45, 1.35):
    kvader(brana, (dx, 39.35, 89.65), (0.16, 2.65, 0.1), BRONZ, mat=kov)
    for dy in (38.3, 39.35, 40.45):
        valec(brana, (dx, dy, 89.68), (dx, dy, 89.84), 0.12, 0.05, BRONZ, kov, 7)
prstenec(brana, (0, 39.6, 89.74), (0, 0, 1), 0.55, 0.1)
runa(brana, runy['stavidlo'], 0, 39.6, 89.78, 0.75)
# paka: podstavec + pohybliva paka
kvader(cele, (4.6, 38.35, 93.0), (1.1, 0.7, 1.5), TESANY2, krivost=0.05, zuz=0.85)
for sx in (-1, 1):
    kvader(cele, (4.6 + sx * 0.28, 38.95, 93.0), (0.14, 0.7, 0.7), BRONZ2, mat=kov, zuz=0.6)
paka = uzol('paka_stavidla', (4.6, 39.05, 93.0), cele)
tyc(paka, [(4.6, 38.85, 93.0), (4.6, 40.55, 93.0)], [0.12, 0.09], ZELEZO)
tyc(paka, [(4.28, 40.55, 93.0), (4.92, 40.55, 93.0)], [0.09, 0.09], DREVO, strany=7)
v, f = elipsoid((4.6, 40.78, 93.0), (0.17, 0.2, 0.17), delenie=2)
daj(paka, kov, v, f, odtien(BRONZ), True)
prstenec(paka, (4.6, 39.05, 93.0), (1, 0, 0), 0.2, 0.09)
# zrucanina: pahyle pilierov, spadnuty preklad, zapadnuta brana
for sx, n in ((-1, 2), (1, 3)):
    for j in range(n):
        kvader(zruc, (sx * 2.7 + rnd.uniform(-0.1, 0.1), 38.55 + j * 1.1, 89.2), (1.5, 1.02, 1.65), TESANY2, (0, rnd.uniform(-0.15, 0.15), 0), krivost=0.14)
    balvan(zruc, (sx * 2.7, 38.1 + n * 1.1, 89.2), 0.75, TESANY2)
kvader(zruc, (-4.1, 38.55, 91.5), (4.3, 0.85, 1.3), TESANY2, (0.1, 0.55, 0.12), krivost=0.12)
kvader(zruc, (0.2, 38.55, 89.35), (3.7, 1.5, 0.34), BRONZ2, (-0.1, 0, -0.13), kov, krivost=0.08)
kvader(zruc, (3.6, 38.25, 91.3), (1.3, 0.9, 1.1), TESANY, (0.3, 0.7, 0.2), krivost=0.15)
kvader(zruc, (4.6, 38.25, 93.0), (1.1, 0.5, 1.4), TESANY2, (0, 0.2, 0.08), krivost=0.1)
tyc(zruc, [(4.9, 38.6, 93.4), (5.9, 38.15, 94.6)], [0.11, 0.09], ZELEZO2)
for _ in range(46):
    balvan(zruc, (rnd.uniform(-3.4, 3.4), 38.1 + rnd.uniform(0, 0.55), rnd.uniform(89.4, 92.8)), rnd.uniform(0.2, 0.75), CADIC if rnd.random() < 0.55 else TESANY2)
kvader(zruc, (-0.9, 44.0, 84.9), (2.6, 1.1, 1.8), CADIC, (0.3, 0.5, 0.4), krivost=0.3)      # zaval v ustach masky
for _ in range(9):
    balvan(zruc, (rnd.uniform(-2.2, 2.2), rnd.uniform(43.0, 44.3), rnd.uniform(83.4, 84.4)), rnd.uniform(0.45, 0.95), CADIC)

# =====================================================================================================
#  TAVNY KOTOL
# =====================================================================================================
cele = uzol('kotol_cele')
zruc = uzol('kotol_zrucanina')
OS = (0, 32.2, 106.0)
for sx in (-1, 1):
    x = sx * 2.95
    for j in range(3):
        kvader(cele, (x, 30.35 + j * 0.78, 106), (0.95 - j * 0.04, 0.74, 2.5 - j * 0.45), TESANY if j % 2 else TESANY2, krivost=0.04)
    kvader(cele, (x, 32.65, 106), (0.8, 0.4, 0.9), TESANY, zuz=0.8)
    prstenec(cele, (sx * 3.45, 32.2, 106), (1, 0, 0), 0.34, 0.12)
    runa(cele, runy['kotol'], sx * 3.0, 31.0, 107.28, 0.8)
kotol = uzol('kotol_tavny', OS, cele)


def teleso(piv, stred, rot=(0, 0, 0), n=22):
    """Duty kotol: vonkajsi a vnutorny profil (polomer, vyska voci osi) + bronzove obruce."""
    def kruh(r, h):
        out = []
        for j in range(n):
            a = j / n * math.tau
            k = 1 + sum3(V((math.cos(a), h, math.sin(a))), 2.4, 3.0) * 0.04
            out.append(otoc(V((math.cos(a) * r * k, h, math.sin(a) * r * k)), rot) + V(stred))
        return out

    def plast(profil, mat, farba_fn):
        v = []
        for r, h in profil:
            v += kruh(r, h)
        f = []
        for i in range(len(profil) - 1):
            for j in range(n):
                a, b = i * n + j, i * n + (j + 1) % n
                f.append([a, b, b + n, a + n])
        daj(piv, mat, v, f, farba_fn)

    plast([(0.05, -1.75), (1.15, -1.68), (1.85, -1.3), (2.27, -0.6), (2.36, 0.15), (2.2, 0.95)], kamen, odtien(C(0x55493f), 0.06))
    plast([(2.2, 0.95), (1.8, 0.97)], kamen, odtien(TESANY2, 0.05))
    plast([(1.8, 0.97), (1.84, 0.1), (1.55, -0.8), (0.9, -1.3), (0.05, -1.38)], kamen, odtien(SADZA, 0.05))
    for h, r in ((0.9, 2.26), (0.08, 2.4), (-1.0, 2.1)):
        osa = otoc(V((0, 1, 0)), rot)
        prstenec(piv, otoc(V((0, h, 0)), rot) + V(stred), osa, r, 0.13, BRONZ, kov, 32, 6)
    for j in range(10):                                          # ziariace pukliny / runy na bruchu
        a = j / 10 * math.tau + 0.31
        for dy, w, h in ((-0.45, 0.12, 0.62), (-0.28, 0.46, 0.11), (-0.66, 0.3, 0.1)):
            p = otoc(V((math.cos(a) * 2.34, dy, math.sin(a) * 2.34)), rot) + V(stred)
            kvader(piv, p, (0.12, h, w), rot=(rot[0], -a + rot[1], rot[2]), mat=zar_kotol)


teleso(kotol, OS)
for sx in (-1, 1):
    valec(kotol, (sx * 2.2, 32.2, 106), (sx * 3.5, 32.2, 106), 0.27, 0.27, ZELEZO, kov, 10)
    kvader(kotol, (sx * 2.38, 32.2, 106), (0.3, 0.85, 0.85), BRONZ2, mat=kov)
# vylevka vpredu (+z)
kvader(kotol, (0, 33.0, 108.45), (0.95, 0.16, 0.85), BRONZ2, mat=kov)
for sx in (-1, 1):
    kvader(kotol, (sx * 0.45, 33.17, 108.45), (0.16, 0.34, 0.9), BRONZ, mat=kov)
koleso = uzol('koleso', (3.75, 32.2, 106), cele)
prstenec(koleso, (3.75, 32.2, 106), (1, 0, 0), 1.15, 0.11, BRONZ)
prstenec(koleso, (3.75, 32.2, 106), (1, 0, 0), 0.25, 0.13, BRONZ2)
for j in range(6):
    a = j / 6 * math.tau
    tyc(koleso, [(3.75, 32.2, 106), (3.75, 32.2 + math.sin(a) * 1.42, 106 + math.cos(a) * 1.42)], [0.07, 0.07], ZELEZO)
    valec(koleso, (3.75, 32.2 + math.sin(a) * 1.42, 106 + math.cos(a) * 1.42), (4.05, 32.2 + math.sin(a) * 1.42, 106 + math.cos(a) * 1.42), 0.07, 0.07, DREVO, kamen, 6)
# koryto na tekute zelezo: z vylevky cez hranu muru dole k stolu s formami
KORYTO = [(0, 31.05, 108.55), (0, 30.95, 112.9), (0, 24.85, 114.35), (0, 24.2, 119.3)]
for a, b in zip(KORYTO, KORYTO[1:]):
    a, b = V(a), V(b)
    s = b - a
    uh = math.atan2(-s.y, s.z)
    stred = (a + b) / 2
    kvader(cele, stred - V((0, 0.17, 0)), (0.72, 0.18, s.length + 0.1), TESANY2, (uh, 0, 0), k=0.06)
    for sx in (-1, 1):
        kvader(cele, stred + V((sx * 0.37, -0.02, 0)), (0.16, 0.3, s.length + 0.05), TESANY, (uh, 0, 0), k=0.06)
    for u in (0.12, 0.88):
        p = a + s * u
        kvader(cele, p - V((0, 0.17, 0)), (1.05, 0.34, 0.24), BRONZ2, (uh, 0, 0), kov)
for z, y0, y1 in ((110.7, 30.0, 30.75), (116.6, 23.0, 24.25)):
    kvader(cele, (0, (y0 + y1) / 2, z), (0.55, y1 - y0, 0.55), TESANY2, krivost=0.05, zuz=0.75)
# zrucanina: kotol lezi nabok, jeden pilier zlomeny, koryto rozbite
teleso(zruc, (1.1, 31.3, 106.6), (0.35, 0.4, 1.3))
for j in range(3):
    kvader(zruc, (-2.95, 30.35 + j * 0.78, 106), (0.92, 0.74, 2.5 - j * 0.45), TESANY2, (0, rnd.uniform(-0.1, 0.1), 0), krivost=0.1)
kvader(zruc, (2.9, 30.4, 105.2), (0.95, 0.8, 1.8), TESANY2, (0.2, 0.4, 0.15), krivost=0.15)
kvader(zruc, (-3.9, 30.4, 108.2), (0.7, 0.45, 2.1), TESANY, (0.1, 0.9, 0.2), krivost=0.1)
kvader(zruc, (0.5, 30.3, 111.0), (0.8, 0.3, 2.2), TESANY2, (0.06, 0.5, 0.12), krivost=0.06)
kvader(zruc, (-0.4, 23.35, 116.2), (0.8, 0.3, 2.6), TESANY2, (-0.18, -0.7, 0.1), krivost=0.08)
for _ in range(34):
    a, r = rnd.uniform(0, 6.28), rnd.uniform(1.2, 4.2)
    balvan(zruc, (math.cos(a) * r, 30.15 + rnd.uniform(0, 0.25), 106 + math.sin(a) * r), rnd.uniform(0.2, 0.75), CADIC if rnd.random() < 0.6 else TESANY2)

# =====================================================================================================
#  FORMY
# =====================================================================================================
cele = uzol('formy_cele')
zruc = uzol('formy_zrucanina')
STOL_Z, STOL_Y = 120.7, 24.05
for j in range(5):
    x = -3.0 + j * 1.5
    kvader(cele, (x, STOL_Y - 0.19, STOL_Z), (1.46, 0.38, 2.55), TESANY, krivost=0.012, k=0.07)
for x in (-3.4, -1.15, 1.15, 3.4):
    kvader(cele, (x, 23.34, STOL_Z), (0.85, 0.7, 2.2), TESANY2, krivost=0.05, zuz=0.9)
kvader(cele, (0, STOL_Y - 0.55, STOL_Z), (7.8, 0.3, 2.75), TESANY2, krivost=0.03)
for x in (-3.0, -1.0, 1.0, 3.0):
    runa(cele, runy['formy'], x, 23.35, STOL_Z + 1.34, 0.62)
# rozvodny zliabok pri zadnej hrane stola
kvader(cele, (0, STOL_Y + 0.05, 119.25), (7.5, 0.1, 0.42), SADZA)
for dz in (-0.27, 0.27):
    kvader(cele, (0, STOL_Y + 0.17, 119.25 + dz), (7.5, 0.24, 0.13), BRONZ2, mat=kov)
for sx in (-1, 1):
    kvader(cele, (sx * 3.8, STOL_Y + 0.17, 119.25), (0.14, 0.26, 0.68), BRONZ2, mat=kov)

# obrysy odliatkov (x, z) voci stredu formy; z+ = smerom k hracovi
TVARY = {
    'hruda':   [(-0.34, -0.55), (0.34, -0.55), (0.44, 0.55), (-0.44, 0.55)],
    'noz':     [(-0.13, -0.75), (0.1, -0.68), (0.17, 0.05), (0.14, 0.22), (0.3, 0.24), (0.3, 0.34), (0.1, 0.36), (0.1, 0.76), (-0.1, 0.76), (-0.1, 0.36), (-0.16, 0.3), (-0.15, -0.35)],
    'sekera':  [(-0.52, -0.62), (-0.14, -0.5), (0.16, -0.5), (0.18, -0.66), (0.42, -0.66), (0.42, 0.06), (0.18, 0.06), (0.16, -0.1), (-0.14, -0.1), (-0.52, 0.05), (-0.6, -0.28)],
    'krompac': [(-0.6, 0.12), (-0.44, -0.26), (-0.17, -0.47), (0.17, -0.47), (0.44, -0.26), (0.6, 0.12), (0.38, -0.08), (0.14, -0.2), (0.12, -0.06), (-0.12, -0.06), (-0.14, -0.2), (-0.38, -0.08)],
    'mec':     [(0.0, -0.84), (0.14, -0.6), (0.13, 0.28), (0.42, 0.3), (0.42, 0.43), (0.09, 0.45), (0.09, 0.68), (0.16, 0.74), (0.0, 0.84), (-0.16, 0.74), (-0.09, 0.68), (-0.09, 0.45), (-0.42, 0.43), (-0.42, 0.3), (-0.13, 0.28), (-0.14, -0.6)],
}
FORMY_X = {'hruda': -3.0, 'noz': -1.5, 'sekera': 0.0, 'krompac': 1.5, 'mec': 3.0}


def doska(piv, mat, obrys, x, z, y0, y1, farba=None):
    n = len(obrys)
    v = [V((x + px, y0, z + pz)) for px, pz in obrys] + [V((x + px, y1, z + pz)) for px, pz in obrys]
    f = [list(range(n)), [n + i for i in range(n)][::-1]] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    o = POLOHA[piv.name]
    d = [p - o for p in v]
    me = bpy.data.meshes.new('m_%s_%s' % (piv.name, mat.name))
    me.from_pydata([G(*p) for p in d], [], f)
    me.validate()
    import bmesh as bm_
    b = bm_.new()
    b.from_mesh(me)
    bm_.ops.recalc_face_normals(b, faces=b.faces)
    bm_.ops.triangulate(b, faces=b.faces, ngon_method='EAR_CLIP')
    b.to_mesh(me)
    b.free()
    ob = bpy.data.objects.new(me.name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    ob.parent = piv


for meno, obrys in TVARY.items():
    x = FORMY_X[meno]
    doska(cele, tma, [(px * 1.04, pz * 1.04) for px, pz in obrys], x, STOL_Z + 0.12, STOL_Y - 0.02, STOL_Y + 0.012)
    body = [(x + px * 1.13, STOL_Y + 0.04, STOL_Z + 0.12 + pz * 1.09) for px, pz in obrys]
    for a, b in zip(body, body[1:] + body[:1]):                 # vyvyseny okraj formy
        tyc(cele, [a, b], [0.055, 0.055], TESANY2, kamen, 6, 0.8)
    tyc(cele, [(x, STOL_Y + 0.07, 119.5), (x, STOL_Y + 0.03, STOL_Z + 0.12 + min(p[1] for p in obrys if abs(p[0]) < 0.25) if any(abs(p[0]) < 0.25 for p in obrys) else STOL_Z - 0.45)], [0.05, 0.05], SADZA, kamen, 5)
    # samostatny tvar odliatku (hra ho skopiruje a necha ziarit)
    t = uzol('tvar_' + meno, (x, STOL_Y + 0.02, STOL_Z + 0.12))
    doska(t, tvar_mat, obrys, x, STOL_Z + 0.12, STOL_Y + 0.02, STOL_Y + 0.11)
# zrucanina: puknuta doska stola, zasypana
kvader(zruc, (-2.0, 23.55, STOL_Z), (3.4, 0.4, 2.5), TESANY2, (0.04, 0.1, -0.13), krivost=0.1)
kvader(zruc, (1.8, 23.4, STOL_Z + 0.3), (3.5, 0.4, 2.4), TESANY2, (-0.08, -0.16, 0.2), krivost=0.1)
for x in (-3.4, 3.3):
    kvader(zruc, (x, 23.25, STOL_Z), (0.85, 0.55, 2.1), CADIC, (0, rnd.uniform(-0.3, 0.3), 0), krivost=0.1)
kvader(zruc, (0.2, 23.4, 119.1), (3.0, 0.25, 0.4), BRONZ2, (0, 0.2, 0.18), kov, krivost=0.05)
for _ in range(36):
    balvan(zruc, (rnd.uniform(-4.2, 4.2), 23.1 + rnd.uniform(0, 0.75) * (1 if rnd.random() < 0.4 else 0.2), rnd.uniform(118.8, 122.4)), rnd.uniform(0.18, 0.65), CADIC if rnd.random() < 0.6 else TESANY2)

# =====================================================================================================
#  KOVADLINA, BUCHAR, VANA S VODOU
# =====================================================================================================
cele = uzol('kovadlina_cele')
zruc = uzol('kovadlina_zrucanina')
KZ = 134.5


def kovadlina_tvar(piv, stred, rot=(0, 0, 0)):
    def B(dx, dy, dz, w, h, d, f=ZELEZO, **kw):
        kvader(piv, otoc(V((dx, dy, dz)), rot) + V(stred), (w, h, d), f, rot, kov, k=0.05, **kw)
    B(0, 0.1, 0, 1.5, 0.2, 1.05, ZELEZO2)
    B(0, 0.36, 0, 0.82, 0.34, 0.66, ZELEZO2, zuz=1.18)
    B(0.05, 0.68, 0, 1.75, 0.34, 0.92, ZELEZO)
    roh = [otoc(V(p), rot) + V(stred) for p in ((-0.8, 0.68, 0), (-1.35, 0.72, 0), (-1.85, 0.8, 0))]
    tyc(piv, roh, [0.25, 0.15, 0.02], ZELEZO, strany=10, splosti=0.8)
    B(1.1, 0.74, 0, 0.42, 0.22, 0.72, ZELEZO)


kvader(cele, (0, 16.2, KZ), (2.9, 0.4, 2.2), TESANY2, krivost=0.05)
kvader(cele, (0, 16.55, KZ), (2.1, 0.34, 1.5), TESANY, krivost=0.04, zuz=0.9)
kovadlina_tvar(cele, (0, 16.7, KZ))                        # horna plocha vo vyske 17.55
for x in (-1.0, 1.0):
    runa(cele, runy['kovadlina'], x, 16.22, KZ + 1.12, 0.36)
# stlp buchara (staré drevo okovane bronzom) + rameno s kladivom
for j in range(4):
    kvader(cele, (-2.9, 16.35 + j * 0.85, KZ), (1.15 - j * 0.1, 0.8, 1.35 - j * 0.12), TESANY if j % 2 else TESANY2, krivost=0.04)
for dz in (-0.36, 0.36):
    kvader(cele, (-2.9, 19.75, KZ + dz), (0.5, 1.1, 0.18), BRONZ2, mat=kov, zuz=0.75)
valec(cele, (-2.9, 19.9, KZ - 0.6), (-2.9, 19.9, KZ + 0.6), 0.14, 0.14, BRONZ, kov, 9)
kladivo = uzol('kladivo', (-2.9, 19.9, KZ), cele)
kvader(kladivo, (-1.55, 19.9, KZ), (3.7, 0.3, 0.34), DREVO, k=0.05)
kvader(kladivo, (-3.65, 19.9, KZ), (0.8, 0.7, 0.6), CADIC2, krivost=0.04)      # protizavazie
for x in (-2.3, -1.2, -0.45):
    kvader(kladivo, (x, 19.9, KZ), (0.16, 0.4, 0.44), BRONZ2, mat=kov)
kvader(kladivo, (-0.05, 19.05, KZ), (0.34, 1.5, 0.34), DREVO, k=0.05)
kvader(kladivo, (0.0, 18.07, KZ), (1.0, 0.9, 0.78), ZELEZO2, mat=kov, k=0.05)  # hlava: spodok 17.62
for dy in (17.78, 18.38):
    kvader(kladivo, (0.0, dy, KZ), (1.1, 0.14, 0.88), BRONZ2, mat=kov)
runa(kladivo, runy['kovadlina'], 0.0, 18.07, KZ + 0.4, 0.42)
# vana s vodou (kamenne korytko)
for sx in (-1, 1):
    mur(cele, (4.6 + sx * 0.72, KZ - 1.5), (4.6 + sx * 0.72, KZ + 1.5), 16.0, 16.92, 0.38, TESANY2, 1.0, 0.46, 0.12)
    mur(cele, (4.6 - 0.62, KZ + sx * 1.35), (4.6 + 0.62, KZ + sx * 1.35), 16.0, 16.92, 0.36, TESANY, 0.7, 0.46, 0.1)
for dz in (-1.35, 1.35):
    prstenec(cele, (4.6, 16.97, KZ + dz), (0, 1, 0), 0.16, 0.05)
kvader(cele, (4.6, 16.08, KZ), (1.2, 0.16, 2.5), SADZA)
# par veci okolo: polená, debny s uhlim, male kliesťe
for j in range(5):
    valec(cele, (-5.4 + j * 0.1, 16.18 + (j % 2) * 0.22, 136.4 + j * 0.34), (-6.9 + j * 0.1, 16.18 + (j % 2) * 0.22, 136.2 + j * 0.34), 0.16, 0.15, DREVO, kamen, 7)
tyc(cele, [(1.55, 16.45, KZ + 1.25), (2.05, 16.42, KZ + 0.2)], [0.05, 0.05], ZELEZO2)
tyc(cele, [(1.75, 16.45, KZ + 1.3), (1.95, 16.44, KZ + 0.2)], [0.05, 0.05], ZELEZO2)
# zrucanina: prevratena kovadlina, zlomeny stlp, kladivo na zemi, suche rozbite korytko
kvader(zruc, (0.2, 16.2, KZ), (2.7, 0.4, 2.1), TESANY2, (0, 0.18, 0.06), krivost=0.1)
kovadlina_tvar(zruc, (0.9, 16.65, KZ + 0.3), (0.2, 0.7, 1.45))
for j in range(2):
    kvader(zruc, (-2.9, 16.35 + j * 0.85, KZ), (1.1, 0.8, 1.3), TESANY2, (0, rnd.uniform(-0.2, 0.2), 0), krivost=0.14)
kvader(zruc, (-1.7, 16.35, KZ + 1.9), (3.4, 0.3, 0.34), DREVO, (0, 0.6, 0.05))
kvader(zruc, (-0.2, 16.45, KZ + 1.1), (1.0, 0.9, 0.78), ZELEZO2, (0.2, 0.5, 0.4), kov)
for sx, h in ((-1, 0.45), (1, 0.9)):
    mur(zruc, (4.6 + sx * 0.72, KZ - 1.5), (4.6 + sx * 0.72, KZ + (1.5 if sx > 0 else 0.1)), 16.0, 16.0 + h, 0.38, TESANY2, 1.0, 0.45, 0.2)
mur(zruc, (3.98, KZ - 1.35), (5.22, KZ - 1.35), 16.0, 16.9, 0.36, TESANY2, 0.7, 0.45, 0.2)
for _ in range(30):
    balvan(zruc, (rnd.uniform(-4.2, 5.4), 16.1 + rnd.uniform(0, 0.2), rnd.uniform(132.6, 137.2)), rnd.uniform(0.15, 0.6), CADIC if rnd.random() < 0.6 else TESANY2)

hotovo()

os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modely', 'dielna'), exist_ok=True)
# spoj vsetky meshe s rovnakym rodicom a materialom (menej draw calls)
skupiny = {}
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    skupiny.setdefault((o.parent.name, o.data.materials[0].name), []).append(o)
for (rodic, mat_), objs in skupiny.items():
    if len(objs) > 1:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
cesta = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'modely', 'dielna', 'dielna.glb')
bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_yup=True, export_texcoords=False,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
tri = {}
for o in bpy.data.objects:
    if o.type == 'MESH':
        tri[o.parent.name] = tri.get(o.parent.name, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
print('HOTOVO', cesta, os.path.getsize(cesta), 'B,', sum(tri.values()), 'trojuholnikov', tri)
