# Leguan -> modely/zvierata/leguan.glb. Supiny = zrnita kresba vo vrcholoch + hreben z listkov, pruhovany chvost.
# Pivoty: trup > hlava, chvost > chvost2 > chvost3;  noha_PP, noha_LP, noha_PZ, noha_LZ (na koreni).
import os, sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from zviera_pomoc import *

CHRBAT, BOK, BRUCHO = C(0x4c5a34), C(0x77814c), C(0xb9ab7c)
PRUH, OLIVA, HRDZA = C(0x2c3020), C(0x8c9058), C(0x8a6236)

zacni()
R = random.Random(11)
koza = material('koza', 0.62)
lesk = material('lesk', 0.18)
V = lambda x, y, z: Vector((x, y, z))


def kresba(p, f, pruh=0.0):
    """zrnite supiny + nepravidelne priecne pruhy"""
    zrno = sum3(p, 75)
    f = tien(f, 1 + 0.28 * zrno)
    f = mix(f, OLIVA, smooth(0.25, 0.7, sum3(p, 22, 4.0)) * 0.6)
    return mix(f, PRUH, pruh * (0.85 + 0.15 * sum3(p, 40, 9.0)))


trup = pivot('trup', (0, 0.12, 0))
pr = [(-0.24, -0.005, 0.045, 0.04, 0.032), (-0.17, 0.0, 0.08, 0.062, 0.05), (-0.06, 0.006, 0.098, 0.072, 0.062),
      (0.06, 0.006, 0.095, 0.07, 0.06), (0.16, 0.016, 0.07, 0.06, 0.052), (0.23, 0.03, 0.05, 0.046, 0.042)]


def f_trup(p, a, u):
    s = math.sin(a)
    f = mix(BOK, CHRBAT, smooth(0.2, 0.9, s))
    f = mix(f, BRUCHO, smooth(0.05, 0.7, -s))
    z = p[2] + 0.022 * math.sin(a * 3 + p[2] * 14)
    pruh = smooth(0.5, 0.9, math.sin(z * 52)) * smooth(-0.35, 0.3, s)
    f = mix(f, HRDZA, smooth(0.15, 0.6, u - 0.55) * smooth(0.5, -0.2, s) * 0.7)     # hrdzave plecia
    return kresba(p, f, pruh * 0.7)


loft(trup, koza, pr, f_trup, K=26, N=7, tvar=lambda p, a, u: 1 + 0.025 * sum3(p, 55) + (0.07 if abs(math.sin(a)) < 0.3 else 0) * math.sin(math.pi * u))

# supiny na chrbte (drobne prekryvajuce sa listky)
for r in range(15):
    u = 0.1 + 0.85 * r / 14
    for j in range(9):
        a = math.pi * (0.2 + 0.6 * (j + 0.5 * (r % 2)) / 9)
        p, n = na_povrchu(pr, u, a, 0.0015)
        p2, _ = na_povrchu(pr, u - 0.06, a, 0.006)
        f = f_trup(p, a, u)
        list_(trup, koza, p, p2 - p, n, 0.024, 0.017, tien(f, 0.95), tien(f, 1.22), prehyb=0.18)


def hreben(rodic, z0, z1, y_fn, n, vyska):
    for i in range(n):
        t = i / max(n - 1, 1)
        z = z0 + (z1 - z0) * t
        h = vyska(t) * R.uniform(0.82, 1.18)
        list_(rodic, koza, (0, y_fn(t) - 0.006, z), (R.uniform(-0.06, 0.06), 1, -0.75), (1, 0, 0), h, h * 0.34,
              mix(CHRBAT, OLIVA, 0.4), mix(HRDZA, BRUCHO, 0.55), prehyb=0.1, ohyb=0.0)


def y_chrbta(t):
    z = 0.2 - 0.42 * t
    for i in range(len(pr) - 1):
        a, b = pr[i], pr[i + 1]
        if a[0] <= z <= b[0]:
            k = (z - a[0]) / (b[0] - a[0])
            return a[1] + (b[1] - a[1]) * k + a[3] + (b[3] - a[3]) * k
    return 0.05


hreben(trup, 0.2, -0.22, y_chrbta, 24, lambda t: 0.052 - 0.026 * t)

# ---- hlava ----
hlava = pivot('hlava', (0, 0.032, 0.215), trup)
trubica(hlava, koza, [(0, -0.008, -0.03, 0.047), (0, 0.012, 0.02, 0.042), (0, 0.022, 0.055, 0.04)],
        lambda p, u, a: kresba(p, mix(BOK, CHRBAT, smooth(-0.01, 0.05, p.y)), smooth(0.6, 0.95, math.sin(p.z * 80)) * 0.5), K=14, N=4)
hp = [(0.03, 0.022, 0.034, 0.03, 0.024), (0.065, 0.028, 0.046, 0.036, 0.03), (0.105, 0.024, 0.039, 0.03, 0.026),
      (0.145, 0.017, 0.027, 0.021, 0.019), (0.17, 0.013, 0.016, 0.013, 0.012), (0.182, 0.012, 0.005, 0.005, 0.005)]


def f_hlava(p, a, u):
    s = math.sin(a)
    f = mix(BOK, CHRBAT, smooth(0.35, 0.95, s))
    f = mix(f, BRUCHO, smooth(0.0, 0.6, -s))
    f = mix(f, PRUH, smooth(0.13, 0.02, abs(s + 0.12)) * smooth(0.3, 0.5, u) * 0.75)   # linia ust
    _, hrana, i = voronoi((p[0], p[1], p[2]), BUNKY)                                   # stitky na temene
    if s > 0.3:
        f = tien(f, (0.72 if hrana < 0.0035 else 1.0 + 0.16 * ((i * 7) % 3 - 1)))
    return kresba(p, f)


BUNKY = [(R.uniform(-0.04, 0.04), R.uniform(0.02, 0.065), R.uniform(0.04, 0.17)) for _ in range(70)]
loft(hlava, koza, hp, f_hlava, K=22, N=6)
for s in (-1, 1):
    gula(hlava, koza, (s * 0.031, 0.043, 0.098), (0.013, 0.012, 0.018), tien(CHRBAT, 1.15), 12, 8)       # ocny val
    gula(hlava, lesk, (s * 0.0375, 0.041, 0.101), (0.0068, 0.008, 0.009), C(0xc07a1c), 12, 8)            # duhovka
    gula(hlava, lesk, (s * 0.0432, 0.041, 0.1025), (0.0017, 0.0046, 0.0046), C(0x080604), 8, 6)
    gula(hlava, lesk, (s * 0.0446, 0.0438, 0.1045), (0.0008, 0.0014, 0.0014), C(0xfff8e0), 6, 4)
    gula(hlava, koza, (s * 0.034, 0.0145, 0.062), (0.0135, 0.018, 0.019), lambda d: mix(C(0x93a08a), C(0x5f6e50), abs(d[1])), 14, 9)   # licny stit
    gula(hlava, lesk, (s * 0.012, 0.022, 0.172), (0.0035, 0.003, 0.0038), PRUH, 8, 5)                    # nozdry
# hrdelny lalok
for i in range(11):
    t = i / 10
    z = 0.12 - 0.13 * t
    h = 0.018 + 0.052 * math.sin(math.pi * min(1, t * 0.9 + 0.05))
    list_(hlava, koza, (0, -0.002 - 0.012 * t, z), (0, -1, -0.25), (1, 0, 0), h, 0.019, mix(BOK, BRUCHO, 0.4), mix(HRDZA, BRUCHO, 0.35 + 0.3 * (i % 2)), prehyb=0.04)
hreben(hlava, 0.04, -0.015, lambda t: 0.062 - 0.012 * t, 6, lambda t: 0.03 + 0.02 * t)

# ---- chvost (3 clanky, pruhy sa smerom ku koncu zvyraznuju) ----
useky = [('chvost', (0, -0.005, -0.215), trup, 0.215, 0.05, 0.03),
         ('chvost2', (0, -0.028, -0.2), None, 0.215, 0.03, 0.016),
         ('chvost3', (0, -0.022, -0.2), None, 0.25, 0.016, 0.0015)]
rodic, od = trup, 0.0
for meno, poz, rod, dlz, r0, r1 in useky:
    ch = pivot(meno, poz, rod or rodic)
    rodic = ch
    drop = -0.032 if meno == 'chvost' else (-0.024 if meno == 'chvost2' else -0.008)

    def f_ch(p, u, a, od=od, dlz=dlz):
        s = od - p.z
        pruh = smooth(0.15, 0.65, math.sin(s * 62)) * smooth(0.0, 0.25, s + 0.05)
        f = mix(BOK, CHRBAT, smooth(-0.02, 0.03, p.y))
        f = mix(f, mix(OLIVA, BRUCHO, 0.35), smooth(0.2, 0.6, s) * 0.5)
        return kresba(p, f, pruh * 0.85)

    trubica(ch, koza, [(0, 0, 0.03, r0), (0, drop * 0.4, -dlz * 0.35, r0 - (r0 - r1) * 0.35),
                       (0, drop * 0.8, -dlz * 0.7, r0 - (r0 - r1) * 0.7), (0, drop, -dlz, r1)], f_ch, K=14, N=8, splost=0.9)
    if meno != 'chvost3':
        hreben(ch, -0.012, -dlz + 0.012, lambda t, r0=r0, r1=r1, drop=drop: drop * t + r0 - (r0 - r1) * t, 12,
               lambda t, r0=r0: r0 * 0.52 - 0.004 * t)
    od += dlz

# ---- nohy: rozkrocene, ramena do stran, predlaktie dole, dlhe prsty s paznurmi ----
for m, s, vp in (('noha_PP', -1, 1), ('noha_LP', 1, 1), ('noha_PZ', -1, -1), ('noha_LZ', 1, -1)):
    noha = pivot(m, (s * 0.068, 0.105, 0.14 if vp > 0 else -0.16))
    zad = vp < 0
    koleno = (s * (0.085 if zad else 0.072), -0.025, -0.012 if zad else -0.02)
    zapastie = (s * (0.1 if zad else 0.088), -0.093, -0.045 if zad else 0.015)
    f_n = lambda p, u, a: kresba(p, mix(BOK, CHRBAT, smooth(-0.07, 0.0, p.y)), smooth(0.4, 0.85, math.sin(p.x * 150 + p.y * 90)) * 0.6)
    trubica(noha, koza, [(-s * 0.012, 0, 0, 0.03 if zad else 0.024), (koleno[0] * 0.55, -0.006, koleno[2] * 0.5, 0.029 if zad else 0.021),
                         (*koleno, 0.017 if zad else 0.0145)], f_n, K=11, N=4)
    trubica(noha, koza, [(*koleno, 0.0165 if zad else 0.014), ((koleno[0] + zapastie[0]) / 2, -0.064, (koleno[2] + zapastie[2]) / 2, 0.0115),
                         (*zapastie, 0.009)], f_n, K=9, N=4)
    chod = (zapastie[0] + s * 0.006, -0.099, zapastie[2] + 0.012)
    gula(noha, koza, chod, (0.014, 0.007, 0.017), BOK, 10, 6)
    for i, (uhol, d) in enumerate([(-0.35, 0.036), (0.15, 0.048), (0.6, 0.056 if zad else 0.05), (1.1, 0.044), (1.75, 0.028)]):
        sm = (s * math.sin(uhol), math.cos(uhol))
        kon = (chod[0] + sm[0] * d, -0.101, chod[2] + sm[1] * d)
        trubica(noha, koza, [(chod[0], -0.098, chod[2], 0.0058), ((chod[0] + kon[0]) / 2, -0.095, (chod[2] + kon[2]) / 2, 0.0042), (*kon, 0.0031)],
                lambda p, u, a: kresba(p, mix(BOK, PRUH, u * 0.5)), K=6, N=2)
        trubica(noha, lesk, [(*kon, 0.0028), (kon[0] + sm[0] * 0.011, -0.105, kon[2] + sm[1] * 0.011, 0.0004)], lambda p, u, a: C(0x2a2418), K=5, N=2)

export('leguan')
