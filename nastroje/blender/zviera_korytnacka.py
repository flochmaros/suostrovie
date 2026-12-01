# Morska korytnacka (kareta) -> modely/zvierata/korytnacka.glb. Nahradza starý model v zivocichy.js.
# Pancier: klenba so stitkami (sev = tmava ryha, stitok vypukly, luce od stredu), koza so svetlo lemovanymi supinami.
# Pivoty: trup > hlava, chvost;  plutva_PP, plutva_LP (predne dlhe), plutva_PZ, plutva_LZ (zadne) - na koreni.
import os, sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from zviera_pomoc import *

SEV, STITOK, STITOK2 = C(0x1d170e), C(0x4e4222), C(0x8e6c30)
KOZA, KOZA_LEM = C(0x2f3626), C(0xb4ac7e)
PLASTRON, SPODOK = C(0xcbb987), C(0xbdb389)

zacni()
R = random.Random(31)
pancier = material('pancier', 0.42)
koza = material('koza', 0.65)
lesk = material('lesk', 0.15)
V = lambda x, y, z: Vector((x, y, z))

trup = pivot('trup', (0, 0.17, 0))

# stredy stitkov v rovine (x, z): 5 stredovych, 4 + 4 bocne, lem po obvode
STITKY = [(0, 0.29), (0, 0.145), (0, -0.01), (0, -0.165), (0, -0.3)]
for s in (-1, 1):
    STITKY += [(s * 0.17, 0.215), (s * 0.205, 0.07), (s * 0.195, -0.09), (s * 0.145, -0.23)]
RX, RZF, RZB = 0.34, 0.4, 0.45


def obrys(a):
    c, s = math.cos(a), math.sin(a)
    rz = RZF if s > 0 else RZB
    k = 1 - 0.16 * max(0, -s) ** 3 * (1 - abs(c))          # dozadu mierne zaspicateny (srdcovity tvar)
    zub = 1 + (0.022 * abs(math.sin(a * 13)) if s < 0.1 else 0)   # zubkovany zadny okraj
    return c * RX * k * zub, s * rz * zub + (0.0 if s > 0 else 0.012 * max(0, -s) ** 8)


def klenba(r, a):
    x, z = obrys(a)
    x, z = x * r, z * r
    y = 0.155 * max(0, 1 - r * r) ** 0.62 + 0.012 * (1 - r) + 0.006 * max(0, 1 - abs(x) / 0.05) * (1 - r)
    if r > 0.82:                                           # lem
        sev = abs(math.sin(a * 12.5))
        return Vector((x, y, z)), min(abs(r - 0.82) / 0.03, sev / 0.2), int(a / math.tau * 25) + 20, (r - 0.82) / 0.18, 0.0
    d = sorted((math.hypot(x - sx, (z - sz) * 1.12), i) for i, (sx, sz) in enumerate(STITKY))
    hrana = min((d[1][0] - d[0][0]) / 0.016, (0.82 - r) / 0.03)
    i = d[0][1]
    uh = math.atan2(z - (STITKY[i][1] - 0.045), x - STITKY[i][0])
    return Vector((x, y, z)), hrana, i, d[0][0] / 0.11, uh


NR, NA = 40, 120
vrch, farby, plochy = [], [], []
for ir in range(NR + 1):
    r = max(0.004, ir / NR)
    for ia in range(NA):
        a = ia / NA * math.tau
        p, hrana, i, od, uh = klenba(r, a)
        h = smooth(0.0, 1.0, hrana)
        p.y += 0.008 * smooth(0.0, 1.6, hrana) - 0.004 + 0.0015 * sum3(p, 60)
        luce = smooth(0.1, 0.65, sum3((math.cos(uh) * 2.6, i * 1.7, math.sin(uh) * 2.6), 2.2) + 0.35 * sum3(p, 30))
        f = mix(STITOK, STITOK2, luce * 0.9 + 0.12 * math.sin(od * 22))
        f = mix(f, C(0xc09a52), smooth(0.55, 0.85, sum3(p, 17, i * 3.3)) * 0.55)
        f = tien(f, 1 - 0.22 * smooth(0.45, 1.1, od) + 0.12 * ((i * 5) % 3 - 1) * 0.5)
        f = mix(SEV, f, smooth(0.12, 0.62, hrana))
        if r > 0.975:
            f = mix(f, KOZA_LEM, 0.45)
        vrch.append(p)
        farby.append(f)
for ir in range(NR):
    for ia in range(NA):
        a, b = ir * NA, (ir + 1) * NA
        plochy.append((a + ia, b + ia, b + (ia + 1) % NA, a + (ia + 1) % NA))
from zviera_pomoc import _pridaj
_pridaj(trup, pancier, vrch, plochy, farby)

# plastron (spodok) + okraj
vrch, farby, plochy = [], [], []
NS, NR2 = 60, 8
for ir in range(NR2 + 1):
    t = ir / NR2                       # 0 = okraj panciera, 1 = stred brucha
    for ia in range(NS):
        a = ia / NS * math.tau
        x, z = obrys(a)
        k = 1 - t * 0.985
        y = -0.075 * math.sin(min(1, t * 1.6) * math.pi / 2) + (0.0035 if ir == 0 else -0.002)
        p = V(x * k * (1.0 if ir == 0 else 0.97), y, z * k * (1.0 if ir == 0 else 0.97))
        sv = min(abs(math.sin(p.z * 21)), abs(p.x) / 0.02)
        f = mix(tien(PLASTRON, 0.62), PLASTRON, smooth(0.05, 0.35, sv))
        f = mix(KOZA, f, smooth(0.08, 0.35, t))
        vrch.append(p)
        farby.append(tien(f, 1 + 0.1 * sum3(p, 25)))
for ir in range(NR2):
    for ia in range(NS):
        a, b = ir * NS, (ir + 1) * NS
        plochy.append((a + ia, a + (ia + 1) % NS, b + (ia + 1) % NS, b + ia))
_pridaj(trup, koza, vrch, plochy, farby)

SUPINY = [(R.uniform(-0.75, 0.75), R.uniform(-0.1, 0.1), R.uniform(-0.65, 0.4)) for _ in range(1100)]


def kozka(p, svetlost, hrubka=0.006, spodok=0.0):
    """tmave supiny so svetlym lemom (typicka kresba korytnacky)"""
    _, hrana, i = voronoi((p[0], p[1], p[2]), SUPINY)
    f = tien(KOZA, 1 + 0.18 * ((i * 7) % 5 - 2) / 2)
    f = mix(KOZA_LEM, f, smooth(hrubka * 0.25, hrubka, hrana))
    return mix(f, SPODOK, max(spodok, svetlost))


# ---- hlava na krku ----
hlava = pivot('hlava', (0, 0.0, 0.33), trup)
trubica(hlava, koza, [(0, -0.015, -0.03, 0.085), (0, 0.002, 0.07, 0.062), (0, 0.016, 0.125, 0.058)],
        lambda p, u, a: kozka(p, smooth(0.005, -0.05, p.y), 0.007), K=22, N=9)
hp = [(0.09, 0.016, 0.05, 0.045, 0.038), (0.14, 0.022, 0.069, 0.054, 0.045), (0.19, 0.018, 0.062, 0.049, 0.041),
      (0.235, 0.008, 0.044, 0.035, 0.032), (0.262, 0.0, 0.025, 0.022, 0.021), (0.277, -0.006, 0.007, 0.007, 0.007)]
STIT_H = [(R.uniform(-0.07, 0.07), R.uniform(-0.03, 0.075), R.uniform(0.09, 0.27)) for _ in range(85)]


def f_hlava(p, a, u):
    s = math.sin(a)
    _, hrana, i = voronoi(p, STIT_H)
    f = tien(mix(KOZA, STITOK, 0.45), 1 + 0.2 * ((i * 7) % 5 - 2) / 2)
    f = mix(KOZA_LEM, f, smooth(0.0015, 0.0065, hrana))
    f = mix(f, SPODOK, smooth(0.05, 0.6, -s))
    return mix(f, SEV, smooth(0.1, 0.02, abs(s + 0.12)) * smooth(0.55, 0.75, u) * 0.8)


loft(hlava, koza, hp, f_hlava, K=36, N=9)
trubica(hlava, lesk, [(0, 0.01, 0.248, 0.022), (0, -0.002, 0.277, 0.013), (0, -0.024, 0.288, 0.0015)],      # zobak
        lambda p, u, a: mix(C(0x8a7648), C(0x3a2e1a), u), K=12, N=5, splost=0.85)
for s in (-1, 1):
    gula(hlava, koza, (s * 0.053, 0.034, 0.188), (0.018, 0.021, 0.026), tien(KOZA, 1.1), 14, 10)           # viecko
    gula(hlava, lesk, (s * 0.062, 0.031, 0.192), (0.012, 0.0145, 0.017), C(0x140c06), 16, 10)
    gula(hlava, lesk, (s * 0.0728, 0.0375, 0.198), (0.0028, 0.0036, 0.0036), C(0xe8f4ff), 6, 4)
    gula(hlava, lesk, (s * 0.012, 0.014, 0.268), (0.004, 0.0032, 0.004), SEV, 6, 4)


# ---- plutvy: plocha lopatka s obrysom; body = [(x, y, z, polsirka)] od korena po spicku ----
def plutva(meno, s, koren, body):
    pl = pivot(meno, (s * koren[0], koren[1], koren[2]))
    B = hladko([(s * x, y, z, w) for x, y, z, w in body], 9)
    K = 14
    vrch, farby, plochy = [], [], []
    for i, (x, y, z, w) in enumerate(B):
        a = Vector(B[max(i - 1, 0)][:3])
        b = Vector(B[min(i + 1, len(B) - 1)][:3])
        t = (b - a).normalized()
        sirka = Vector((-t.z, 0, t.x)).normalized() * s                    # +1 = predna hrana
        u = i / (len(B) - 1)
        hr = 0.024 * (1 - u) + 0.006
        for j in range(K):
            an = j / K * math.tau
            c, sn = math.cos(an), math.sin(an)
            p = Vector((x, y, z)) + sirka * (c * w) + Vector((0, sn * hr * (1 - 0.65 * abs(c) ** 3), 0))
            q = Vector((p.x + s * koren[0], p.y, p.z + koren[2]))
            f = kozka(q, 0.0, 0.0085, 0.78 if sn < -0.25 else 0.0)
            if c > 0.8 and sn >= -0.25:                                    # tmava nabezna hrana s velkymi stitkami
                f = mix(KOZA_LEM, tien(KOZA, 0.75), smooth(0.05, 0.3, abs(math.sin(u * 26))))
            if c < -0.9:
                f = mix(f, KOZA_LEM, 0.6)
            vrch.append(p)
            farby.append(f)
    for i in range(len(B) - 1):
        for j in range(K):
            a, b = i * K, (i + 1) * K
            plochy.append((a + j, a + (j + 1) % K, b + (j + 1) % K, b + j))
    c = len(vrch)
    vrch.append(Vector(B[-1][:3]) + (Vector(B[-1][:3]) - Vector(B[-2][:3])))
    farby.append(KOZA)
    for j in range(K):
        plochy.append(((len(B) - 1) * K + j, (len(B) - 1) * K + (j + 1) % K, c))
    _pridaj(pl, koza, vrch, plochy, farby)


for m, s in (('plutva_PP', -1), ('plutva_LP', 1)):
    plutva(m, s, (0.215, 0.13, 0.235), [(-0.03, 0.0, -0.01, 0.05), (0.09, -0.005, 0.05, 0.062), (0.22, -0.028, 0.045, 0.088),
                                        (0.35, -0.052, -0.035, 0.074), (0.45, -0.068, -0.145, 0.047), (0.51, -0.076, -0.235, 0.013)])
for m, s in (('plutva_PZ', -1), ('plutva_LZ', 1)):
    plutva(m, s, (0.19, 0.12, -0.31), [(-0.03, 0.0, 0.02, 0.04), (0.07, -0.012, -0.035, 0.057), (0.14, -0.042, -0.11, 0.075),
                                       (0.185, -0.062, -0.185, 0.052), (0.2, -0.068, -0.23, 0.012)])

chvost = pivot('chvost', (0, -0.025, -0.41), trup)
trubica(chvost, koza, [(0, 0, 0.04, 0.04), (0, -0.012, -0.03, 0.019), (0, -0.026, -0.09, 0.002)], lambda p, u, a: kozka(p, 0.1, 0.006), K=10, N=5)

export('korytnacka')
