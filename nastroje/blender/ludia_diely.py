# Vsetky diely ludi (telo, oblecenie, pokryvky hlavy, brady) a zbrane. Proporcie podla postavy hraca (postava.py).
# Farby: prirodzene a tlmene; rozdiely medzi ludmi robia diely, detaily a tienovanie, nie pestre odtiene.
from ludia_pomoc import *
from mathutils import Matrix

KOZA, KOZA_T, KOZA_S = 0xb87a54, 0x9c6344, 0xc48a64
VLASY, VLASY_S, SEDE = 0x2c1d13, 0x45301f, 0x6e675e
PLATNO, PLATNO_T = 0xbcb096, 0x93876c
PRUH_S, PRUH_T = 0xa49d8c, 0x39434f
KOZENA, KOZENA_T = 0x573b27, 0x35261b
NOHAVICE, NOHAVICE_K = 0x433a31, 0x6b5c45
CIZMA = 0x2f2219
SERPA = 0x6d322b
SATKA = 0x71322b
KLOBUK, ZLATO = 0x26211d, 0x9c8046
KABAT, KABAT_T = 0x3f2a2c, 0x2a1c1f
CIAPKA = 0x4c5a5c
KOV, KOV_T, DREVO = 0xa4a9ad, 0x4a4c50, 0x5e3f26


def diel(meno):
    return Diel(meno)


# ---------- trup ----------
SX, SZ = 1.3, 0.78
PROF = [(0.0, 0.148), (0.1, 0.143), (0.18, 0.139), (0.30, 0.157), (0.38, 0.177), (0.438, 0.170), (0.475, 0.138),
        (0.500, 0.095), (0.512, 0.055)]
Y0 = 1.03          # spodok trupu (kost chrbat)


def r_trupu(y):
    for (y0, r0), (y1, r1) in zip(PROF, PROF[1:]):
        if y <= y1:
            return r0 + (r1 - r0) * max(0, y - y0) / (y1 - y0)
    return PROF[-1][1]


def na_trupe(x, y, d=0.004):                       # bod na prednej strane trupu (y od spodku trupu)
    r = r_trupu(y) + d
    return (x, Y0 + y, -SZ * math.sqrt(max(0.0, r * r - (x / SX) ** 2)))


def tien_trupu(p):                                  # tien v podpazusi a pod hrudou
    boky = hladko(0.13, 0.21, abs(p.x)) * hladko(1.40, 1.28, p.y)
    return 1 - 0.22 * boky - 0.10 * hladko(1.30, 1.22, p.y) * hladko(1.12, 1.22, p.y)


def trup_loft(D, farba, d=0.0, K=18, od=0.0, po=0.512, diera=None, konce=(True, True), tien=tien_trupu):
    ys = [od] + [y for y, _ in PROF if od < y < po] + [po]
    if po > 0.2:
        ys = sorted(set(ys + [y for y in (0.05, 0.14, 0.24, 0.34) if od < y < po]))
    D.loft([(Y0 + y, (r_trupu(y) + d) * SX, (r_trupu(y) + d) * SZ, 0, 0) for y in ys], farba, TRUP, K=K, konce=konce,
           diera=diera, tien=tien)


# ---------- ruky ----------
def paza(D, s, st, farba, od=1.46, po=1.12, d=0.0, K=8, lem=None, diera=None):
    prof = [(1.465, 0.040), (1.40, 0.056), (1.30, 0.053), (1.21, 0.047), (1.15, 0.045), (1.09, 0.049), (1.02, 0.043),
            (0.95, 0.032), (0.90, 0.026)]
    body = [(RAM * s, y, 0, r + d) for y, r in prof if po <= y <= od]
    D.rura(body, farba, RUKA(st), K=K, diera=diera)
    if lem is not None:
        y, r = body[-1][1], body[-1][3]
        D.rura([(RAM * s + (r + 0.004) * math.sin(a), y + 0.012, -(r + 0.004) * math.cos(a), 0.009)
                for a in [i / 8 * TAU for i in range(9)]], lem, RUKA(st), K=4, konce=(False, False))


def dlan(D, s, st):
    x = RAM * s
    v = 'dlan_' + st
    # zatvorena past: drzadlo ide pozdlz z cez y = 0.84
    D.loft([(0.900, 0.020, 0.027, x, 0), (0.874, 0.024, 0.038, x + 0.008 * s, -0.004), (0.848, 0.025, 0.046, x + 0.018 * s, -0.008),
            (0.822, 0.020, 0.044, x + 0.016 * s, -0.008), (0.806, 0.012, 0.034, x + 0.006 * s, -0.008)], KOZA_S, v, K=9)
    # prsty ako jeden ohnuty blok, medzery medzi prstami su len tienom
    prsty = [(0.026, 0.836, 0.0125), (0.014, 0.808, 0.0120), (-0.010, 0.812, 0.0105), (-0.019, 0.834, 0.0085)]
    D.plocha([[(x + px * s + dx * s, y + dy, z) for z in (-0.044, -0.026, -0.015, -0.004, 0.007, 0.018, 0.034)
               for dx, dy in ((0, 0),)] for px, y, _ in prsty], KOZA_S, v, zavri=False,
             tien=lambda p: 0.80 if min(abs(p.z + 0.026), abs(p.z + 0.004), abs(p.z - 0.018)) < 0.003 else 0.96)
    D.plocha([[(x + (px - 0.016) * s, y + 0.008, z) for z in (-0.042, 0.032)] for px, y, _ in prsty], KOZA_T, v, zavri=False)
    D.rura([(x + 0.004 * s, 0.878, -0.024, 0.017), (x - 0.014 * s, 0.856, -0.047, 0.0135),
            (x - 0.024 * s, 0.832, -0.050, 0.010)], KOZA_S, v, K=6)


# ---------- hlava ----------
HK = 1.25                   # velka hlava ako hrac
HY = 1.61


def H(x, y, z):             # lokalne suradnice hlavy (postava.py) -> svet
    return (x * HK, HY + y * HK, z * HK)


def hrb(dx, dy, sx, sy):
    return math.exp(-(dx / sx) ** 2 - (dy / sy) ** 2)


def bod_hlavy(th, a):
    nx, ny, nz = math.sin(th) * math.sin(a), math.cos(th), -math.sin(th) * math.cos(a)
    x, y, z = nx * 0.1165, 0.11 + ny * 0.133, nz * 0.124
    dole = hladko(0.10, -0.01, y)
    x *= 1 - 0.23 * dole                           # o trochu sirsia celust ako hrac (dospeli)
    if z < 0:
        z *= 1 - 0.05 * hladko(0.12, 0.02, y)
        pred = hladko(0.0, -0.07, z)
        z -= pred * 0.020 * hrb(x, y - 0.012, 0.045, 0.028)
        for s in (-1, 1):
            z += pred * 0.0135 * hrb(x - s * 0.047, y - 0.122, 0.030, 0.023)
            z -= pred * 0.006 * hrb(x - s * 0.062, y - 0.082, 0.030, 0.026)
        z -= pred * 0.006 * hrb(x, y - 0.158, 0.08, 0.018)
    else:
        z *= 1 - 0.28 * dole
        y += 0.022 * dole * hladko(0.0, 0.08, z)
    return (x, y, z)


def tvar_z(x, y):
    lo, hi = 0.02, math.pi - 0.02
    for _ in range(24):
        th = (lo + hi) / 2
        a0, a1 = 0.0, math.pi / 2
        for _ in range(20):
            a = (a0 + a1) / 2
            if bod_hlavy(th, a)[0] < abs(x):
                a0 = a
            else:
                a1 = a
        p = bod_hlavy(th, a0)
        if p[1] > y:
            lo = th
        else:
            hi = th
    return p[2]


def na_tvari(x, y, d=0.0):
    return (x, y, tvar_z(x, y) - d)


def hr(D, body, farba, K=5, na=1, **kw):                 # rurka v suradniciach hlavy
    D.rura([(*H(x, y, z), r * HK) for x, y, z, r in body], farba, 'hlava', K=K, na=na, **kw)


def hg(D, poz, rozmer, farba, segm=8, **kw):
    D.gula(H(*poz), tuple(c * HK for c in rozmer), farba, 'hlava', segm=segm, **kw)


def telo():
    D = diel('telo')
    NT, NA = 11, 16

    def farba_tvare(p):
        y = (p.y - HY) / HK
        x = p.x / HK
        lica = hrb(abs(x) - 0.066, y - 0.080, 0.022, 0.018) if p.z < 0 else 0
        return zmiesaj(KOZA, 0xa85848, 0.45 * lica)

    def tien_tvare(p):
        y = (p.y - HY) / HK
        return 1 - 0.22 * hladko(0.035, -0.02, y) - 0.12 * hrb(abs(p.x / HK) - 0.047, y - 0.128, 0.03, 0.022)

    D.plocha([[H(*bod_hlavy(0.05 + (math.pi - 0.10) * j / NT, i / NA * TAU)) for i in range(NA)] for j in range(NT + 1)],
             farba_tvare, 'hlava', tien=tien_tvare)
    for s in (-1, 1):
        x, y = 0.046 * s, 0.121
        zo = tvar_z(x, y) + 0.006
        hg(D, (x, y, zo), (0.048, 0.037, 0.026), 0xe9e2d6, 10)
        for ox, oy, oz, rr, farba, n in ((-0.002 * s, -0.001, -0.0138, 0.0135, 0x5c3a1c, 9), (-0.002 * s, -0.001, -0.0150, 0.0068, 0x0d0a08, 7),
                                         (0.006 - 0.002 * s, 0.007, -0.0160, 0.0036, 0xf6f0e6, 5)):
            D.plocha([[H(x + ox + rr * k * math.cos(i / n * TAU), y + oy + rr * k * math.sin(i / n * TAU), zo + oz) for i in range(n)]
                      for k in (1.0, 0.05)], farba, 'hlava', konce=(False, True))
        horne = [(x + s * dx, y + dy, zo + dz) for dx, dy, dz in
                 ((-0.026, -0.001, -0.004), (-0.010, 0.015, -0.014), (0.012, 0.015, -0.013), (0.028, 0.003, -0.002))]
        hr(D, [(px, py + 0.003, pz + 0.002, r) for (px, py, pz), r in zip(horne, (0.003, 0.0065, 0.0065, 0.003))], KOZA, K=5)
        hr(D, [(px, py - 0.001, pz - 0.002, r) for (px, py, pz), r in zip(horne, (0.0012, 0.003, 0.003, 0.001))], 0x1d140c, K=4)
        hr(D, [(s * ex, ey, ez, r) for ex, ey, ez, r in
               ((0.110, 0.088, -0.004, 0.008), (0.127, 0.132, 0.000, 0.009), (0.126, 0.120, 0.024, 0.008),
                (0.114, 0.082, 0.008, 0.009))], KOZA, K=5)
        hg(D, (0.115 * s, 0.108, 0.007), (0.016, 0.040, 0.026), KOZA_T, 7)
    hr(D, [(0, 0.138, tvar_z(0, 0.138) + 0.004, 0.007), (0, 0.112, tvar_z(0, 0.112) - 0.004, 0.009),
           (0, 0.092, tvar_z(0, 0.092) - 0.014, 0.012)], KOZA, K=7)
    hg(D, (0, 0.089, tvar_z(0, 0.089) - 0.011), (0.030, 0.023, 0.024), KOZA, 8)
    for s in (-1, 1):
        hg(D, (0.013 * s, 0.086, tvar_z(0.013, 0.086) - 0.004), (0.018, 0.015, 0.016), KOZA_T, 6)
    for farba, d, body in ((0x7c3a32, 0.0012, ((-0.027, 0.0535, 0.0014), (0.0, 0.0545, 0.0044), (0.027, 0.0535, 0.0014))),
                           (0x8c4a40, 0.0012, ((-0.022, 0.0475, 0.0014), (0.0, 0.0455, 0.0050), (0.022, 0.0475, 0.0014))),
                           (0x2a1610, 0.0045, ((-0.030, 0.0525, 0.0009), (0.0, 0.0510, 0.0018), (0.030, 0.0525, 0.0009)))):
        hr(D, [(*na_tvari(x, y, d), r) for x, y, r in body], farba, K=5, na=2)
    # krk
    D.rura([(0, 1.495, 0.004, 0.072), (0, 1.55, 0.004, 0.055), (0, 1.60, 0.002, 0.056), (0, 1.67, 0.0, 0.058)], KOZA,
           retaz(['hlava', 'krk', 'hrud'], [1.61, 1.52], [0.03, 0.02]), K=10, tien=lambda p: 1 - 0.18 * hladko(1.58, 1.66, p.y))
    for s, st in ((-1, 'L'), (1, 'P')):
        paza(D, s, st, KOZA, od=1.21, po=0.90)
        dlan(D, s, st)

    D = diel('paze')
    for s, st in ((-1, 'L'), (1, 'P')):
        paza(D, s, st, KOZA, od=1.47, po=1.15)
        D.gula((0.215 * s, 1.44, 0), (0.115, 0.11, 0.11), KOZA, RUKA(st), segm=8)

    D = diel('trup')
    trup_loft(D, KOZA, d=-0.006, K=16)
    for s in (-1, 1):                                 # prsia a klucne kosti - len tienom
        D.rura([(*na_trupe(s * 0.015, 0.475, -0.002), 0.004), (*na_trupe(s * 0.11, 0.488, -0.006), 0.006)], KOZA_S, TRUP, K=4)
    D.rura([(*na_trupe(0, y, -0.0065), 0.0035) for y in (0.16, 0.26, 0.36)], KOZA_T, TRUP, K=4)


# ---------- nohy ----------
NOHA_PROF = [(0.945, 0.060), (0.89, 0.084), (0.78, 0.082), (0.66, 0.071), (0.54, 0.060), (0.47, 0.060), (0.40, 0.061),
             (0.33, 0.063), (0.25, 0.053), (0.16, 0.040), (0.09, 0.037), (0.06, 0.040)]


def noha_rura(D, s, st, od, po, farba, d=0.0, K=8, zahyby=0.0, trhane=False):
    body = [(S * s, y, 0.008 if 0.2 < y < 0.42 else 0, r + d + zahyby * math.sin(y * 55)) for y, r in NOHA_PROF if po <= y <= od]
    riadky = []
    for i, (x, y, z, r) in enumerate(body):
        posl = i == len(body) - 1
        riadky.append([(x + r * math.sin(j / K * TAU),
                        y + (0.045 * sum3((j * 0.7 * s, 0.3, 0.1), 1) if trhane and posl else 0),
                        z - r * math.cos(j / K * TAU)) for j in range(K)])
    D.plocha(riadky, farba, NOHA(st), tien=lambda p: 1 - 0.18 * hladko(0.05, -0.02, s * (p.x - S * s)) * hladko(0.6, 0.9, p.y))


def chodidlo(D, s, st, farba, d=0.0, K=8):
    v = 'chodidlo_' + st
    zy = [(0.040, 0.020, 0.020, 0.060), (0.040, 0.043, 0.036, 0.028), (0.040, 0.046, 0.037, -0.025),
          (0.034, 0.050, 0.030, -0.085), (0.026, 0.055, 0.024, -0.135), (0.022, 0.046, 0.019, -0.172)]
    D.plocha([[(S * s + (rx + d) * math.sin(j / K * TAU), max(0.003, y + (ry + d) * math.cos(j / K * TAU)), z - (d if z < -0.1 else 0))
               for j in range(K)] for y, rx, ry, z in zy], farba, v)


def nohy():
    D = diel('lytka')
    for s, st in ((-1, 'L'), (1, 'P')):
        noha_rura(D, s, st, 0.55, 0.06, KOZA)

    D = diel('bose')
    for s, st in ((-1, 'L'), (1, 'P')):
        chodidlo(D, s, st, KOZA_T, d=0.002)
        for i in range(4):
            D.gula((S * s + s * (-0.030 + i * 0.020), 0.016, -0.178 + 0.006 * i), (0.022, 0.020, 0.030), KOZA_T, 'chodidlo_' + st, segm=5)

    D = diel('cizmy')
    for s, st in ((-1, 'L'), (1, 'P')):
        noha_rura(D, s, st, 0.33, 0.06, CIZMA, d=0.016)
        chodidlo(D, s, st, CIZMA, d=0.009)
        D.loft([(0.305, 0.084, 0.086, S * s, 0.008), (0.35, 0.090, 0.092, S * s, 0.008), (0.395, 0.083, 0.085, S * s, 0.008)],
               KOZENA_T, NOHA(st), K=10, konce=(False, False))                   # ohrnuty lem
        D.kocka((S * s, 0.008, -0.052), (0.112, 0.016, 0.255), 0x1c140e, 'chodidlo_' + st)
        D.kocka((S * s, 0.095, -0.050), (0.075, 0.014, 0.012), ZLATO, 'chodidlo_' + st)    # pracka


def boky_loft(D, farba, d=0.0):
    D.loft([(1.055, 0.190 + d, 0.115 + d, 0, 0), (0.97, 0.192 + d, 0.118 + d, 0, 0), (0.91, 0.182 + d, 0.108 + d, 0, 0),
            (0.865, 0.125 + d, 0.080 + d, 0, 0), (0.845, 0.040, 0.040, 0, 0)], farba, 'boky', K=16)


def nohavice():
    D = diel('nohavice')
    boky_loft(D, NOHAVICE)
    for s, st in ((-1, 'L'), (1, 'P')):
        noha_rura(D, s, st, 0.945, 0.25, NOHAVICE, d=0.014, zahyby=0.003)

    D = diel('nohavice_kratke')
    boky_loft(D, NOHAVICE_K)
    for s, st in ((-1, 'L'), (1, 'P')):
        noha_rura(D, s, st, 0.945, 0.40, NOHAVICE_K, d=0.014, zahyby=0.002, trhane=True)
    # zaplata a snurka namiesto opaska
    D.kocka((-0.115, 0.74, -0.095), (0.07, 0.075, 0.012), PLATNO_T, NOHA('L'))
    D.loft([(1.005, 0.197, 0.123, 0, 0), (1.025, 0.197, 0.123, 0, 0)], 0x8a7a55, 'boky', K=16, konce=(False, False))
    D.rura([(0.04, 1.015, -0.125, 0.008), (0.06, 0.94, -0.135, 0.007), (0.055, 0.87, -0.13, 0.006)], 0x8a7a55, 'boky', K=5)


# ---------- horne oblecenie ----------
def rukavy(D, farba, po=1.09, d=0.012, lem=None, diera=None):
    for s, st in ((-1, 'L'), (1, 'P')):
        paza(D, s, st, farba, od=1.47, po=po, d=d, lem=lem, diera=diera)
        D.gula((0.208 * s, 1.435, 0), (0.135, 0.125, 0.13), farba, RUKA(st), segm=8)


def vystrih(D, d=0.006, hlbka=0.40):
    VYS = [(-0.055, 0.502), (-0.030, 0.455), (0.0, hlbka), (0.030, 0.455), (0.055, 0.502)]
    D.plocha([[na_trupe(x * k, 0.502 - (0.502 - y), d) for x, y in VYS] for k in (1.0, 0.6, 0.3, 0.02)], KOZA, TRUP, zavri=False)
    D.rura([(*na_trupe(x, y, d + 0.002), 0.006) for x, y in VYS], PLATNO_T, TRUP, K=5, na=2)
    for y in (hlbka + 0.025, hlbka + 0.06):
        D.rura([(*na_trupe(-0.02, y, d + 0.006), 0.003), (*na_trupe(0.02, y + 0.012, d + 0.006), 0.003)], KOZENA, TRUP, K=4)


def kosele():
    D = diel('kosela')
    trup_loft(D, PLATNO, d=0.003)
    rukavy(D, PLATNO, lem=PLATNO_T)
    vystrih(D)

    D = diel('kosela_trhana')
    ZAKL = 0xa79a7e

    def diera(c):                                     # diery a roztrhane miesta
        for x, y, z, r in ((-0.12, 1.14, -0.09, 0.055), (0.17, 1.30, -0.05, 0.05), (0.05, 1.22, 0.12, 0.065), (-0.19, 1.40, 0.04, 0.045)):
            if (c - Vector((x, y, z))).length < r:
                return True
        return c.z < 0 and abs(c.x) < 0.045 + 0.2 * max(0, c.y - 1.36) and c.y > 1.33   # rozhalena

    def spina(p):
        return zmiesaj(ZAKL, 0x6e6048, max(0, sum3(p, 0.22)) * 0.8)

    trup_loft(D, spina, d=0.003, K=22, od=0.03, diera=diera, konce=(False, False))
    for s, st in ((-1, 'L'), (1, 'P')):               # jeden rukav cely, druhy odtrhnuty
        paza(D, s, st, spina, od=1.47, po=1.15 if s < 0 else 1.30, d=0.012)
        D.gula((0.208 * s, 1.435, 0), (0.132, 0.122, 0.128), spina, RUKA(st), segm=8)
    for i in range(14):                               # strapce na spodnom leme
        a = i / 14 * TAU
        x, z = (r_trupu(0.03) + 0.004) * SX * math.sin(a), -(r_trupu(0.03) + 0.004) * SZ * math.cos(a)
        d = 0.03 + 0.035 * abs(sum3((i, 1, 2), 0.7))
        D.plocha([[(x - 0.032 * math.cos(a), Y0 + 0.035, z - 0.02 * math.sin(a)), (x + 0.032 * math.cos(a), Y0 + 0.035, z + 0.02 * math.sin(a))],
                  [(x * 1.03, Y0 + 0.03 - d, z * 1.03), (x * 1.03, Y0 + 0.03 - d, z * 1.03)]], spina, TRUP, zavri=False)

    D = diel('triko_pruhy')

    def pruh(p):
        return PRUH_T if int((p.y + 0.003) / 0.045) % 2 else PRUH_S

    # husta mriezka, aby pruhy mali ostre hrany
    ys = [i * 0.0225 for i in range(18)] + [0.40, 0.43, 0.46, 0.48, 0.50, 0.512]
    D.loft([(Y0 + y, (r_trupu(y) + 0.003) * SX, (r_trupu(y) + 0.003) * SZ, 0, 0) for y in ys], pruh, TRUP, K=18, tien=tien_trupu)
    for s, st in ((-1, 'L'), (1, 'P')):
        D.rura([(RAM * s, y, 0, r) for y, r in ((1.47, 0.053), (1.44, 0.066), (1.40, 0.068), (1.355, 0.065), (1.33, 0.065),
                                                (1.31, 0.064), (1.285, 0.063), (1.262, 0.062), (1.24, 0.060))], pruh, RUKA(st), K=9)
        D.gula((0.208 * s, 1.435, 0), (0.133, 0.122, 0.128), pruh, RUKA(st), segm=8)
    D.loft([(Y0 + 0.492, 0.088, 0.070, 0, 0), (Y0 + 0.512, 0.068, 0.062, 0, 0)], PRUH_T, TRUP, K=14, konce=(False, False))


def vesta():
    D = diel('vesta')

    def otvor(c):
        return c.z < 0 and abs(c.x) < 0.050 + 0.22 * max(0, c.y - 1.28)

    trup_loft(D, KOZENA, d=0.016, K=22, od=0.02, po=0.47, diera=otvor, konce=(False, False))
    for s in (-1, 1):
        D.rura([(*na_trupe(s * (0.058 + 0.22 * max(0, y - 0.25)), y, 0.019), 0.008) for y in (0.03, 0.14, 0.25, 0.35, 0.45)],
               KOZENA_T, TRUP, K=5)
        for y in (0.10, 0.18, 0.26):
            D.gula(na_trupe(s * 0.085, y, 0.022), (0.022, 0.022, 0.012), ZLATO, TRUP, segm=6)
        D.rura([(*na_trupe(s * 0.09, 0.095, 0.02), 0.005), (*na_trupe(s * 0.16, 0.10, 0.02), 0.005)], KOZENA_T, TRUP, K=4)
    D.rura([(*na_trupe(x, 0.025, 0.018), 0.007) for x in (-0.17, -0.1, -0.06)], KOZENA_T, TRUP, K=4)


def kabat():
    D = diel('kabat')

    def otvor(c):
        return c.z < 0 and abs(c.x) < 0.050 + 0.2 * max(0, c.y - 1.30)

    trup_loft(D, KABAT, d=0.022, K=22, od=0.0, po=0.49, diera=otvor, konce=(False, False))
    # dlhe sosy: vpredu otvorene, nizsie sa vlnia a hybu so stehnami
    K = 22
    prof = [(1.045, 0.200, 0.132), (0.95, 0.215, 0.148), (0.84, 0.230, 0.165), (0.72, 0.248, 0.180), (0.58, 0.268, 0.196), (0.47, 0.282, 0.208)]
    riadky = []
    for y, rx, rz in prof:
        zah = hladko(1.0, 0.5, y)
        riadky.append([((rx + 0.012 * zah * math.sin(a * 9)) * math.sin(a), y, -(rz + 0.012 * zah * math.sin(a * 9)) * math.cos(a))
                       for a in [0.38 + (TAU - 0.76) * i / K for i in range(K + 1)]])

    def vahy(p):
        t = hladko(0.99, 0.62, p.y) * 0.85
        strana = hladko(-0.05, 0.05, p.x)
        dole = hladko(0.62, 0.45, p.y) * 0.35
        return {'boky': 1 - t,
                'stehno_P': t * strana * (1 - dole), 'stehno_L': t * (1 - strana) * (1 - dole),
                'koleno_P': t * strana * dole, 'koleno_L': t * (1 - strana) * dole}

    D.plocha(riadky, KABAT, vahy, zavri=False, tien=lambda p: 0.82 + 0.18 * hladko(0.5, 1.0, p.y))
    for i in (0, K):                                  # zlaty lem prednych hran a spodku
        D.rura([(*r[i], 0.008) for r in riadky], ZLATO, vahy, K=4)
    D.rura([(*p, 0.008) for p in riadky[-1]], ZLATO, vahy, K=4)
    rukavy(D, KABAT, po=0.95, d=0.018)
    for s, st in ((-1, 'L'), (1, 'P')):
        D.rura([(RAM * s, y, 0, r) for y, r in ((1.03, 0.064), (0.99, 0.070), (0.945, 0.064))], KABAT_T, RUKA(st), K=10)
        D.rura([(RAM * s + 0.071 * math.sin(a), 0.99, -0.071 * math.cos(a), 0.006) for a in [i / 10 * TAU for i in range(11)]],
               ZLATO, RUKA(st), K=4)
        D.gula((0.228 * s, 1.495, 0), (0.13, 0.04, 0.115), ZLATO, TRUP, segm=10)            # epolety
        for i in range(7):
            x = s * (0.272 + 0.016 * math.sin(i / 6 * math.pi))
            D.rura([(x, 1.49, -0.045 + i * 0.015, 0.006), (x + 0.006 * s, 1.45, -0.045 + i * 0.015, 0.004)], ZLATO, RUKA(st), K=4)
        D.rura([(*na_trupe(s * (0.060 + 0.21 * max(0, y - 0.27)), y, 0.027), 0.010) for y in (0.02, 0.15, 0.27, 0.37, 0.47)],
               ZLATO, TRUP, K=5)
        for y in (0.08, 0.17, 0.26, 0.35):
            D.gula(na_trupe(s * (0.090 + 0.1 * max(0, y - 0.25)), y, 0.029), (0.025, 0.025, 0.014), ZLATO, TRUP, segm=6)
    D.loft([(1.515, 0.115, 0.092, 0, 0.004), (1.565, 0.108, 0.088, 0, 0.012)], KABAT_T,
           'hrud', K=14, konce=(False, False), diera=lambda c: c.z < -0.04)                   # stojaci golier


def doplnky():
    D = diel('opasok')
    D.loft([(1.025, 0.199, 0.128, 0, 0), (1.075, 0.197, 0.126, 0, 0)], KOZENA_T, 'boky', K=18, konce=(False, False))
    D.kocka((0, 1.05, -0.134), (0.062, 0.052, 0.014), ZLATO, 'boky')
    D.kocka((0, 1.05, -0.141), (0.032, 0.026, 0.008), KOZENA_T, 'boky')
    D.kocka((-0.165, 0.99, -0.085), (0.075, 0.085, 0.04), KOZENA, 'boky', Matrix.Rotation(0.75, 3, 'Y'))   # kapsa
    D.rura([(0.185, 1.045, 0.04, 0.020), (0.235, 0.82, 0.12, 0.022), (0.265, 0.60, 0.19, 0.012)], KOZENA, 'boky', K=6)   # posva

    D = diel('serpa')
    D.loft([(0.995, 0.200, 0.130, 0, 0), (1.04, 0.206, 0.136, 0, 0), (1.095, 0.196, 0.126, 0, 0)], SERPA, 'boky', K=18, konce=(False, False))
    D.gula((-0.17, 1.045, -0.075), (0.07, 0.075, 0.07), SERPA, 'boky', segm=8)
    for dx, dl in ((0.0, 0.30), (0.035, 0.23)):
        D.plocha([[(-0.19 - dx, 1.03, -0.095), (-0.145 - dx, 1.03, -0.12)], [(-0.20 - dx, 1.03 - dl * 0.5, -0.13), (-0.155 - dx, 1.03 - dl * 0.5, -0.145)],
                  [(-0.215 - dx, 1.03 - dl, -0.125), (-0.175 - dx, 1.03 - dl, -0.14)]], SERPA,
                 retaz(['boky', 'stehno_L'], [0.88], [0.1]), zavri=False)

    D = diel('remen')                                  # remen cez hrud s nabojmi
    pred = [na_trupe(x, y, 0.028) for x, y in ((0.155, 0.46), (0.09, 0.37), (0.01, 0.26), (-0.07, 0.15), (-0.15, 0.04))]
    zad = [(p[0], p[1], -p[2]) for p in pred]
    D.rura([(*p, 0.016) for p in pred], KOZENA, TRUP, K=5)
    D.rura([(*p, 0.016) for p in zad], KOZENA, TRUP, K=5)
    D.rura([(*pred[0], 0.016), (0.165, 1.525, 0.0, 0.016), (*zad[0], 0.016)], KOZENA, TRUP, K=5)
    for p in pred[1:4]:
        D.rura([(p[0] - 0.004, p[1] + 0.022, p[2] - 0.018, 0.013), (p[0] + 0.004, p[1] - 0.022, p[2] - 0.018, 0.013)], KOV_T, TRUP, K=6)

    D = diel('obvaz')                                  # zraneny namornik
    for y in (1.09, 1.062, 1.034):
        D.rura([(-RAM + 0.052 * math.sin(a), y + 0.008 * math.sin(a), -0.052 * math.cos(a), 0.012) for a in [i / 9 * TAU for i in range(10)]],
               0xc8bfae, RUKA('L'), K=4, konce=(False, False))
    D.gula((-RAM + 0.03, 1.065, -0.055), (0.035, 0.035, 0.012), 0x7a3a30, RUKA('L'), segm=6)

    D = diel('puta')                                   # povraz na zapastiach (zajatec)
    for s, st in ((-1, 'L'), (1, 'P')):
        for y in (0.935, 0.915):
            D.rura([(RAM * s + 0.034 * math.sin(a), y, -0.034 * math.cos(a), 0.009) for a in [i / 8 * TAU for i in range(9)]],
                   0x8f7c52, RUKA(st), K=4, konce=(False, False))


# ---------- hlava: vlasy, brady, pokryvky ----------
HC = Vector((0, 0.128, 0.018))


def na_vlasoch(th, a, R=1.0):
    v = HC + Vector((0.126 * math.sin(th) * math.sin(a), 0.133 * math.cos(th), -0.131 * math.sin(th) * math.cos(a))) * R
    return (v.x, v.y, v.z)


def hranica(a):                                       # ako nizko siahaju vlasy (th) v smere a (0 = tvar)
    a = abs(math.atan2(math.sin(a), math.cos(a)))
    if a < 1.0:
        return 0.80 + 0.14 * a * a
    if a < 1.75:
        return 0.94 + (a - 1.0) / 0.75 * 0.56
    return 1.50 + min(1, (a - 1.75) / 0.8) * 0.62


def ciapka_plocha(D, farba, R, hr_th, NT=6, NA=18, tien=None):
    D.plocha([[H(*na_vlasoch(0.04 + (hr_th(i / NA * TAU) - 0.04) * j / NT, i / NA * TAU, R if j < NT else R * 0.95))
               for i in range(NA)] for j in range(NT + 1)], farba, 'hlava', konce=(True, False), tien=tien)


def pramen_farba(zaklad, svetla):
    return lambda p: zmiesaj(zaklad, svetla, max(0, sum3((p.x * 3, p.y * 0.6, p.z * 3), 0.9)))


def vlasy():
    rnd = random.Random(11)
    D = diel('vlasy_kratke')
    ciapka_plocha(D, pramen_farba(VLASY, VLASY_S), 1.02, hranica)
    for i in range(10):
        a = rnd.uniform(0, TAU)
        th = rnd.uniform(0.2, max(0.3, hranica(a) - 0.3))
        p = Vector(na_vlasoch(th, a, 1.04))
        d = Vector((rnd.uniform(-0.03, 0.03), -0.035, rnd.uniform(-0.01, 0.03)))
        q = Vector(na_vlasoch(th + 0.28, a, 1.05))
        hr(D, [(*p, 0.012), (*((p + q) / 2 + d * 0.15), 0.017), (*q, 0.002)], pramen_farba(VLASY, VLASY_S), K=5)

    D = diel('vlasy_dlhe')
    ciapka_plocha(D, pramen_farba(VLASY, VLASY_S), 1.03, hranica)
    for i in range(13):                               # pramene po plecia (vzadu a po bokoch)
        a = 1.45 + (TAU - 2.9) * i / 12
        p0 = na_vlasoch(hranica(a) - 0.45, a, 1.04)
        p1 = na_vlasoch(hranica(a) - 0.05, a, 1.12)
        dole = (p1[0] * 1.05 + rnd.uniform(-0.01, 0.01), -0.055 - rnd.uniform(0, 0.03), p1[2] * 1.02 + 0.015)
        hr(D, [(*p0, 0.020), (*p1, 0.027), (p1[0], 0.02, p1[2] * 1.04, 0.022), (*dole, 0.004)],
           pramen_farba(VLASY, VLASY_S), K=6)


def celust(D, farba, th0, hrubka, a_max=1.65, NT=7, NA=16, predlz=0.0, tien=None):
    """Plocha kopirujuca celust; hrubka(th, a) = ako daleko od koze. Zhora konci pod nosom."""
    riadky = []
    for j in range(NT + 1):
        v = j / NT
        r = []
        for i in range(NA + 1):
            a = -a_max + 2 * a_max * i / NA
            horny = th0 - 0.34 * hladko(0.55, 1.45, abs(a))           # po bokoch ide vyssie k usiam
            th = horny + (3.02 - horny) * v
            x, y, z = bod_hlavy(th, a)
            n = Vector((x, y - 0.11, z)).normalized()
            d = hrubka(v, a)
            r.append(H(x + n.x * d, y + n.y * d - predlz * hladko(0.45, 1.0, v) * hladko(1.1, 0.1, abs(a)), z + n.z * d))
        riadky.append(r)
    D.plocha(riadky, farba, 'hlava', zavri=False, tien=tien)


def fuz(D, farba, r=1.0):
    for s in (-1, 1):
        hr(D, [(*na_tvari(0.002 * s, 0.072, 0.008), 0.008 * r), (*na_tvari(0.022 * s, 0.067, 0.008), 0.0085 * r),
               (*na_tvari(0.046 * s, 0.047, 0.007), 0.0022 * r)], farba, K=5, na=2)


def brady():
    D = diel('strnisko')
    celust(D, zmiesaj(KOZA, 0x241a14, 0.45), 2.27, lambda v, a: 0.0016)

    D = diel('fuzy')
    fuz(D, VLASY, 1.15)

    for meno, farba, svetla, predlz, hrub in (('brada', VLASY, VLASY_S, 0.018, 0.017), ('brada_dlha', VLASY, VLASY_S, 0.085, 0.024),
                                             ('brada_seda', 0x57514a, SEDE, 0.055, 0.022)):
        D = diel(meno)
        celust(D, pramen_farba(farba, svetla), 2.25, lambda v, a: 0.004 + hrub * math.sin(min(1, v * 1.1) * math.pi * 0.8)
               * (1 + 0.28 * math.sin(a * 11 + v * 7)), predlz=predlz, tien=lambda p: 1 - 0.18 * hladko(1.62, 1.55, p.y))
        fuz(D, farba, 1.3)
        if predlz > 0.05:
            for x in (-0.022, 0.0, 0.022):
                hr(D, [(x, 0.0, -0.118, 0.019), (x * 1.2, -0.035 - predlz * 0.3, -0.122, 0.015), (x * 1.3, -0.055 - predlz * 0.8, -0.11, 0.002)],
                   pramen_farba(farba, svetla), K=6)


def obocie():
    for meno, body in (('obocie_zle', ((0.014, 0.150, 0.0058), (0.040, 0.165, 0.0070), (0.076, 0.163, 0.0018))),
                       ('obocie_smutne', ((0.014, 0.170, 0.0042), (0.042, 0.167, 0.0050), (0.076, 0.152, 0.0016)))):
        D = diel(meno)
        for s in (-1, 1):
            hr(D, [(*na_tvari(s * x, y, 0.005), r) for x, y, r in body], 0x1d140c, K=6, na=2)


def pokryvky():
    # satka: tesna ciapka, uzol vzadu a dva konce
    D = diel('satka')

    def okraj(a):
        a = abs(math.atan2(math.sin(a), math.cos(a)))
        return 0.88 + 0.62 * hladko(0.7, 2.4, a)

    ciapka_plocha(D, SATKA, 1.085, okraj, NT=6, NA=20,
                  tien=lambda p: 1 - 0.16 * max(0, math.sin(p.x * 60 + p.y * 45)) * hladko(0.0, 0.1, p.z))
    hr(D, [(*na_vlasoch(okraj(a) - 0.02, a, 1.095), 0.006) for a in [i / 20 * TAU for i in range(21)]], zmiesaj(SATKA, 0, 0.3), K=4)
    uzol = na_vlasoch(1.52, math.pi, 1.12)
    hg(D, uzol, (0.045, 0.036, 0.035), SATKA, 8)
    for s, dl in ((-1, 0.11), (1, 0.085)):
        D.plocha([[H(uzol[0] - 0.012, uzol[1], uzol[2]), H(uzol[0] + 0.012, uzol[1], uzol[2])],
                  [H(s * 0.035 - 0.02, uzol[1] - dl * 0.5, uzol[2] + 0.028), H(s * 0.035 + 0.02, uzol[1] - dl * 0.5, uzol[2] + 0.022)],
                  [H(s * 0.055 - 0.008, uzol[1] - dl, uzol[2] + 0.016), H(s * 0.055 + 0.008, uzol[1] - dl, uzol[2] + 0.014)]],
                 SATKA, 'hlava', zavri=False)

    # klobuky: koruna + strecha vyhrnuta do troch rohov
    for meno, farba, lem, R, perie in (('klobuk', KLOBUK, ZLATO, 0.232, False), ('klobuk_kapitan', KABAT_T, ZLATO, 0.262, True)):
        D = diel(meno)
        N = 24

        def strecha(i, t):
            a = i / N * TAU                                  # 0 = predok
            roh = (1 + math.cos(3 * a)) / 2                  # 1 v rohoch, 0 v strede stran
            r0 = (0.141, 0.146)
            r = R * (0.80 + 0.28 * roh ** 2)
            zdvih = 0.105 * (1 - roh) ** 0.8
            return H((r0[0] * (1 - t) + r * t) * math.sin(a), 0.205 + zdvih * t * t - 0.010 * math.sin(math.pi * t),
                     0.012 - (r0[1] * (1 - t) + r * t) * math.cos(a))

        D.plocha([[strecha(i, t) for i in range(N)] for t in (0.0, 0.35, 0.7, 1.0)], farba, 'hlava', konce=(False, False))
        D.rura([(*strecha(i % N, 1.0), 0.0085) for i in range(N + 1)], lem, 'hlava', K=4)
        D.plocha([[H(0.141 * k * math.sin(i / 16 * TAU), y, 0.012 - 0.146 * k * math.cos(i / 16 * TAU)) for i in range(16)]
                  for y, k in ((0.195, 1.0), (0.25, 0.96), (0.292, 0.80), (0.313, 0.42))], farba, 'hlava', konce=(False, True))
        D.plocha([[H(0.1455 * math.sin(i / 16 * TAU), y, 0.012 - 0.1505 * math.cos(i / 16 * TAU)) for i in range(16)]
                  for y in (0.208, 0.232)], KOZENA if not perie else ZLATO, 'hlava', konce=(False, False))
        if perie:
            body = [(0.10, 0.235, -0.07, 0.004), (0.17, 0.30, -0.03, 0.026), (0.19, 0.35, 0.07, 0.032), (0.16, 0.35, 0.17, 0.020),
                    (0.12, 0.31, 0.23, 0.002)]
            hr(D, body, 0xb8b0a0, K=6, na=2)
            hg(D, (0.0, 0.232, -0.140), (0.042, 0.042, 0.016), ZLATO, 8)

    D = diel('ciapka')                                # pletena namornicka
    ciapka_plocha(D, CIAPKA, 1.085, lambda a: 0.92 + 0.34 * hladko(0.6, 2.2, abs(math.atan2(math.sin(a), math.cos(a)))), NT=5,
                  tien=lambda p: 1 - 0.10 * (math.sin(math.atan2(p.x, -p.z) * 18) > 0.3))
    hr(D, [(*na_vlasoch(0.92 + 0.34 * hladko(0.6, 2.2, abs(math.atan2(math.sin(a), math.cos(a)))) - 0.07, a, 1.11), 0.014)
           for a in [i / 18 * TAU for i in range(19)]], zmiesaj(CIAPKA, 0, 0.25), K=6)
    hr(D, [(0, 0.255, 0.03, 0.075), (0.015, 0.29, 0.07, 0.055), (0.03, 0.28, 0.125, 0.025)], CIAPKA, K=8)

    D = diel('paska')                                 # paska cez lave oko
    z = tvar_z(0.046, 0.121)
    hg(D, (-0.046, 0.120, z - 0.014), (0.058, 0.050, 0.014), 0x171210, 10)
    for body in ((( -0.046, 0.140), (-0.012, 0.185), (0.030, 0.208)), ((-0.064, 0.113), (-0.095, 0.105), (-0.112, 0.103))):
        pts = [(*na_tvari(x, y, 0.010), 0.0042) for x, y in body]
        hr(D, pts, 0x171210, K=4, na=2)
    hr(D, [(-0.112, 0.103, na_tvari(-0.112, 0.103)[2] - 0.006, 0.004), (-0.135, 0.11, 0.03, 0.004), (-0.09, 0.12, 0.13, 0.004)], 0x171210, K=4, na=2)

    D = diel('nausnica')
    hr(D, [(0.118 + 0.018 * math.sin(a), 0.062 + 0.018 * math.cos(a), 0.008, 0.0042) for a in [i / 9 * TAU for i in range(10)]],
       ZLATO, K=4, konce=(False, False))


# ---------- doplnkove diely pirátov ----------
KABATIK = 0x3b3a39


def gulicky(D, body, farba):                          # vrkoc: retaz striedavo vychylenych "oviek"
    for i, (x, y, z, rr) in enumerate(body):
        hg(D, (x + (0.006 if i % 2 else -0.006), y, z), (rr * 2.1, rr * 2.4, rr * 1.8), farba, 6)


def hlava_navyse():
    D = diel('vrkoc')
    ciapka_plocha(D, pramen_farba(VLASY, VLASY_S), 1.025, hranica)
    gulicky(D, [(0, 0.075, 0.138, 0.026), (0, 0.040, 0.146, 0.024), (0, 0.006, 0.150, 0.022), (0, -0.027, 0.153, 0.020),
                (0, -0.058, 0.156, 0.017)], VLASY_S)
    hr(D, [(0, -0.075, 0.157, 0.013), (0, -0.092, 0.158, 0.013)], KOZENA, K=6)
    hr(D, [(0, -0.092, 0.158, 0.012), (0, -0.135, 0.162, 0.002)], VLASY, K=6)

    D = diel('brada_zapletena')
    celust(D, pramen_farba(VLASY, VLASY_S), 2.25, lambda v, a: 0.004 + 0.016 * math.sin(min(1, v * 1.1) * math.pi * 0.8), predlz=0.012)
    fuz(D, VLASY, 1.4)
    for s in (-1, 1):
        gulicky(D, [(0.026 * s, -0.012, -0.120, 0.017), (0.031 * s, -0.036, -0.124, 0.015), (0.035 * s, -0.058, -0.123, 0.013)], VLASY_S)
        hr(D, [(0.036 * s, -0.070, -0.122, 0.010), (0.037 * s, -0.082, -0.121, 0.010)], ZLATO, K=6)
        hr(D, [(0.037 * s, -0.082, -0.121, 0.008), (0.040 * s, -0.108, -0.116, 0.001)], VLASY, K=5)

    D = diel('jazva')                                  # cez prave obocie a lico
    for body in (((0.030, 0.196), (0.046, 0.170), (0.052, 0.152)), ((0.058, 0.100), (0.068, 0.076), (0.062, 0.052))):
        hr(D, [(*na_tvari(x, y, 0.0035), 0.0036) for x, y in body], 0xd29a86, K=4, na=2)
        x, y = body[1]
        for dy in (-0.008, 0.008):
            hr(D, [(*na_tvari(x - 0.008, y + dy, 0.0035), 0.0018), (*na_tvari(x + 0.008, y + dy + 0.003, 0.0035), 0.0018)], 0x8a5040, K=3)


def odev_navyse():
    D = diel('kosela_bez')                             # bez rukavov, snurovana
    ZAKL = 0x857a66
    trup_loft(D, ZAKL, d=0.003, od=0.0, po=0.495)
    vystrih(D, hlbka=0.37)
    for s in (-1, 1):                                  # strapkane okraje prieramkov
        D.rura([(s * (0.215 + 0.016 * math.sin(a)), 1.40 + 0.075 * math.cos(a), 0.075 * math.sin(a), 0.010)
                for a in [i / 10 * TAU for i in range(11)]], zmiesaj(ZAKL, 0, 0.3), TRUP, K=4, konce=(False, False))

    D = diel('kabatik')

    def otvor(c):
        return c.z < 0 and abs(c.x) < 0.048 + 0.2 * max(0, c.y - 1.30)

    trup_loft(D, KABATIK, d=0.022, od=0.0, po=0.49, diera=otvor, konce=(False, False))
    D.loft([(1.045, 0.203, 0.134, 0, 0), (0.965, 0.214, 0.146, 0, 0), (0.905, 0.220, 0.152, 0, 0)], KABATIK, 'boky', K=18,
           konce=(False, False), diera=lambda c: c.z < 0 and abs(c.x) < 0.05)
    rukavy(D, KABATIK, po=0.95, d=0.016)
    for s, st in ((-1, 'L'), (1, 'P')):
        D.rura([(RAM * s, y, 0, rr) for y, rr in ((1.01, 0.058), (0.97, 0.062), (0.945, 0.056))], KOZENA, RUKA(st), K=9)
        D.rura([(*na_trupe(s * (0.056 + 0.2 * max(0, y - 0.27)), y, 0.028), 0.011) for y in (0.0, 0.15, 0.27, 0.37, 0.47)],
               zmiesaj(KABATIK, 0, 0.35), TRUP, K=5)
        for y in (0.12, 0.23):
            D.gula(na_trupe(s * 0.085, y, 0.03), (0.024, 0.024, 0.013), KOV_T, TRUP, segm=6)

    D = diel('nohavice_naberane')                      # siroke, zastrcene do vysokych cizem
    FARBA = 0x4d453c
    boky_loft(D, FARBA, d=0.004)
    for s, st in ((-1, 'L'), (1, 'P')):
        D.loft([(y, rr, rr, S * s, 0) for y, rr in ((0.945, 0.075), (0.86, 0.108), (0.72, 0.108), (0.58, 0.100), (0.50, 0.095),
                                                   (0.455, 0.082), (0.42, 0.068))], FARBA, NOHA(st), K=10,
               tien=lambda p: 0.9 + 0.14 * math.sin(math.atan2(p.x, p.z) * 7 + p.y * 20))

    D = diel('cizmy_vysoke')
    for s, st in ((-1, 'L'), (1, 'P')):
        noha_rura(D, s, st, 0.47, 0.06, KOZENA_T, d=0.017)
        chodidlo(D, s, st, KOZENA_T, d=0.009)
        D.loft([(0.405, 0.084, 0.086, S * s, 0.006), (0.455, 0.096, 0.098, S * s, 0.0), (0.485, 0.090, 0.092, S * s, 0.0)],
               KOZENA, NOHA(st), K=10, konce=(False, False))
        D.kocka((S * s, 0.008, -0.052), (0.112, 0.016, 0.255), 0x1c140e, 'chodidlo_' + st)

    D = diel('nohavice_trhane')
    FARBA = 0x55524a

    def diery(c):
        return any((c - Vector(p)).length < rr for p, rr in (((-0.10, 0.50, -0.07), 0.055), ((0.17, 0.70, -0.02), 0.045),
                                                           ((0.09, 0.30, 0.07), 0.045)))

    boky_loft(D, FARBA)
    for s, st in ((-1, 'L'), (1, 'P')):
        po = 0.16 if s > 0 else 0.25
        prof = [(y, rr + 0.014) for y, rr in NOHA_PROF if y >= po]
        D.plocha([[(S * s + rr * math.sin(j / 9 * TAU),
                    y + (0.05 * sum3((j * 0.9 * s, 0.2, 0.4), 1) if i == len(prof) - 1 else 0), -rr * math.cos(j / 9 * TAU))
                   for j in range(9)] for i, (y, rr) in enumerate(prof)], FARBA, NOHA(st), konce=(True, False), diera=diery)
        noha_rura(D, s, st, 0.78, po + 0.05, KOZA, d=-0.004, K=7)      # koza pod dierami
    D.kocka((0.10, 0.62, -0.083), (0.075, 0.07, 0.012), 0x6b5236, NOHA('P'))

    D = diel('drevena_noha')                           # namiesto laveho lytka (loader odreze povodne)
    x = -S
    D.rura([(x, 0.50, 0, 0.070), (x, 0.43, 0, 0.074), (x, 0.36, 0, 0.056)], KOZENA, 'koleno_L', K=10)
    for y, rr in ((0.485, 0.074), (0.40, 0.071)):
        D.rura([(x + rr * math.sin(a), y, -rr * math.cos(a), 0.009) for a in [i / 10 * TAU for i in range(11)]], KOV_T, 'koleno_L',
               K=4, konce=(False, False))
    D.rura([(x, 0.37, 0, 0.044), (x, 0.28, 0, 0.034), (x, 0.12, 0, 0.026), (x, 0.045, 0, 0.022)], DREVO, 'koleno_L', K=8,
           tien=lambda p: 0.85 + 0.2 * math.sin(math.atan2(p.x - x, p.z) * 5))
    D.rura([(x, 0.05, 0, 0.028), (x, 0.002, 0, 0.026)], KOV_T, 'koleno_L', K=8)

    D = diel('hak')                                    # namiesto lavej dlane
    x = -RAM
    D.rura([(x, 0.945, 0, 0.040), (x, 0.90, 0, 0.037), (x, 0.865, 0, 0.026)], KOZENA_T, RUKA('L'), K=9)
    D.rura([(x, 0.87, 0, 0.013), (x, 0.82, 0, 0.012), (x, 0.775, -0.012, 0.012), (x, 0.762, -0.045, 0.011),
            (x, 0.780, -0.073, 0.009), (x, 0.812, -0.072, 0.002)], KOV, 'dlan_L', K=7, na=2)
    D.gula((x, 0.868, 0), (0.05, 0.022, 0.05), KOV_T, 'dlan_L', segm=8)


def vsetky():
    hlava_navyse()
    odev_navyse()
    telo()
    nohy()
    nohavice()
    kosele()
    vesta()
    kabat()
    doplnky()
    vlasy()
    brady()
    obocie()
    pokryvky()


# ---------- zbrane (suradnice lokalne k uchopu: drzadlo pozdlz z, cepel dopredu -z, hlaven dole -y) ----------
def zbrane():
    von = {}
    D = von['sabla'] = Diel('zbran_sabla')
    D.rura([(0, 0, 0.075, 0.017), (0, 0, 0.02, 0.019), (0, 0, -0.045, 0.017)], KOZENA_T, 'x', K=7)
    D.gula((0, 0, 0.085), (0.042, 0.042, 0.03), ZLATO, 'x', segm=8)
    D.rura([(0, 0.052, -0.055, 0.009), (0, 0, -0.058, 0.013), (0, -0.05, -0.052, 0.010), (0, -0.064, -0.01, 0.008),
            (0, -0.045, 0.055, 0.007), (0, -0.01, 0.083, 0.007)], ZLATO, 'x', K=5, na=2)     # zastita a kos
    cepel = [(-0.06, 0.000, 0.024), (-0.22, 0.004, 0.025), (-0.40, 0.020, 0.027), (-0.56, 0.048, 0.030), (-0.66, 0.078, 0.022), (-0.72, 0.105, 0.001)]
    D.plocha([[(0.0, y + h, z), (0.0055, y, z), (0.0, y - h, z), (-0.0055, y, z)] for z, y, h in cepel], KOV, 'x')

    D = von['pistol'] = Diel('zbran_pistol')
    D.rura([(0, 0.035, 0.055, 0.022), (0, 0.0, 0.005, 0.020), (0, -0.04, -0.030, 0.024), (0, -0.14, -0.040, 0.019)], DREVO, 'x', K=8, na=2)
    D.rura([(0, -0.02, -0.052, 0.015), (0, -0.28, -0.058, 0.013)], KOV_T, 'x', K=8)
    D.rura([(0, -0.265, -0.058, 0.017), (0, -0.285, -0.058, 0.017)], ZLATO, 'x', K=8)
    D.gula((0, 0.046, 0.066), (0.048, 0.048, 0.048), ZLATO, 'x', segm=8)
    D.kocka((0.018, -0.025, -0.052), (0.012, 0.05, 0.028), KOV, 'x')

    D = von['musketa'] = Diel('zbran_musketa')
    D.rura([(0, 0.34, 0.085, 0.030), (0, 0.20, 0.060, 0.032), (0, 0.06, 0.012, 0.018), (0, -0.04, -0.020, 0.026), (0, -0.46, -0.028, 0.019)],
           DREVO, 'x', K=8, na=2)
    D.kocka((0, 0.30, 0.085), (0.032, 0.13, 0.08), DREVO, 'x', Matrix.Rotation(-0.25, 3, 'X'))
    D.rura([(0, -0.01, -0.048, 0.016), (0, -0.75, -0.050, 0.013)], KOV_T, 'x', K=8)
    for y in (-0.12, -0.30, -0.45):
        D.rura([(0, y, -0.038, 0.027), (0, y - 0.022, -0.038, 0.027)], ZLATO, 'x', K=8)
    D.kocka((0.020, 0.0, -0.046), (0.012, 0.075, 0.03), KOV, 'x')

    D = von['dyka'] = Diel('zbran_dyka')
    D.rura([(0, 0, 0.065, 0.017), (0, 0, -0.035, 0.016)], KOZENA, 'x', K=7)
    D.gula((0, 0, 0.073), (0.036, 0.036, 0.026), ZLATO, 'x', segm=7)
    D.rura([(0, 0.045, -0.045, 0.008), (0, -0.045, -0.045, 0.008)], ZLATO, 'x', K=5)
    D.plocha([[(0.0, h, z), (0.005, 0, z), (0.0, -h, z), (-0.005, 0, z)] for z, h in ((-0.05, 0.022), (-0.22, 0.019), (-0.31, 0.001))], KOV, 'x')

    D = von['sekera'] = Diel('zbran_sekera')
    D.rura([(0, 0, 0.10, 0.019), (0, 0, -0.46, 0.017)], DREVO, 'x', K=7)
    D.kocka((0, 0.0, -0.42), (0.036, 0.07, 0.07), KOV_T, 'x')
    D.plocha([[(0.012, y, z0), (0.0, y - 0.004, (z0 + z1) / 2), (-0.012, y, z1)] for y, z0, z1 in
              ((-0.03, -0.395, -0.445), (-0.09, -0.375, -0.47), (-0.135, -0.35, -0.50))], KOV, 'x')

    D = von['palica'] = Diel('zbran_palica')
    D.rura([(0, 0, 0.09, 0.019), (0, 0, -0.10, 0.019), (0, 0, -0.30, 0.030), (0, 0, -0.50, 0.047), (0, 0, -0.56, 0.030)], DREVO, 'x', K=8,
           tien=lambda p: 0.88 + 0.2 * math.sin(math.atan2(p.x, p.y) * 3 + p.z * 25))
    for z in (-0.40, -0.49):
        D.rura([(0.048 * math.cos(a), 0.048 * math.sin(a), z, 0.008) for a in [i / 8 * TAU for i in range(9)]], KOV_T, 'x', K=4,
               konce=(False, False))

    D = von['kladivo'] = Diel('zbran_kladivo')
    D.rura([(0, 0, 0.09, 0.019), (0, 0, -0.24, 0.016)], DREVO, 'x', K=7)
    D.kocka((0, -0.01, -0.255), (0.062, 0.15, 0.062), KOV_T, 'x')
    return von
