# Diva sliepka (lesna kura) -> modely/zvierata/sliepka.glb a kohut.glb. Perie = vrstvy listkov na tele.
# Pivoty: telo > (krk > hlava), kridlo_L, kridlo_P, chvost;  noha_L, noha_P (na koreni).
import os, sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from zviera_pomoc import *

FARBY = {
    'sliepka': dict(chrbat=C(0x6b4a30), bok=C(0x8a6440), brucho=C(0xb89468), krk=C(0xa87838), krk2=C(0x4a3020),
                    hlava=C(0x7a5232), kridlo=C(0x5c3e28), letky=C(0x2f251d), chvost=C(0x33271e), chvost2=C(0x1d2420), hrebien=C(0x9a3428)),
    'kohut': dict(chrbat=C(0x6e2a18), bok=C(0x3a2418), brucho=C(0x1c1a18), krk=C(0xd88a2a), krk2=C(0x9a4416),
                  hlava=C(0xc06a20), kridlo=C(0x7c3418), letky=C(0x17261f), chvost=C(0x14251f), chvost2=C(0x1f4038), hrebien=C(0xb8261c)),
}


def sliepka(meno, F, kohut):
    zacni()
    R = random.Random(7)
    perie = material('perie', 0.7)
    lesk = material('lesk', 0.2)
    V = lambda x, y, z: Vector((x, y, z))

    # ---- trup (pivot vo vyske bokov) ----
    telo = pivot('telo', (0, 0.27, 0))
    pr = [(-0.19, 0.075, 0.018, 0.02, 0.02), (-0.15, 0.05, 0.075, 0.06, 0.055), (-0.07, 0.015, 0.115, 0.095, 0.095),
          (0.02, 0.005, 0.122, 0.1, 0.108), (0.1, 0.025, 0.098, 0.088, 0.1), (0.16, 0.06, 0.058, 0.06, 0.065), (0.185, 0.08, 0.025, 0.03, 0.03)]

    def f_telo(p, a, u):
        s = math.sin(a)
        f = mix(F['bok'], F['chrbat'], smooth(0.15, 0.85, s))
        f = mix(f, F['brucho'], smooth(0.0, 0.75, -s))
        return tien(f, 1 + 0.18 * sum3(p, 38))
    loft(telo, perie, pr, f_telo, K=18, N=3)

    # pierka na chrbte a bokoch: rady od chvosta dopredu (vrchne prekryvaju spodne)
    rady = 11
    for r in range(rady):
        u = 0.08 + 0.78 * r / (rady - 1)
        n = 15
        for j in range(n):
            a = -0.65 + (math.pi + 1.3) * (j + 0.5 * (r % 2)) / n
            p, norm = na_povrchu(pr, u, a, 0.004)
            p2, _ = na_povrchu(pr, max(u - 0.14, 0), a, 0.016)
            zakl = f_telo(p, a, u)
            list_(telo, perie, p, p2 - p, norm, 0.075 + R.uniform(-0.01, 0.015), 0.034,
                  tien(zakl, 0.92), tien(zakl, 1.22 if kohut else 1.28), prehyb=0.14)

    # ---- krk a hlava ----
    krk = pivot('krk', (0, 0.07, 0.13), telo)
    trubica(krk, perie, [(0, -0.03, -0.015, 0.062), (0, 0.045, 0.025, 0.043), (0, 0.105, 0.045, 0.031), (0, 0.14, 0.052, 0.03)],
            lambda p, u, a: tien(mix(F['krk2'], F['krk'], u * 1.3), 1 + 0.15 * sum3(p, 60)), K=12)
    for r in range(5):                                              # hrivka (dlhe uzke pierka na krku)
        t = r / 4
        stred = V(0, 0.105 - 0.095 * t, 0.045 - 0.04 * t)
        polomer = 0.03 + 0.025 * t
        for j in range(13):
            a = (j + 0.5 * (r % 2)) / 13 * math.tau
            von = V(math.cos(a), 0, math.sin(a))
            if von.z > 0.75 and not kohut:
                continue
            z = stred + von * polomer
            list_(krk, perie, z, V(von.x * 0.35, -1, von.z * 0.35 - 0.28), von, (0.075 if kohut else 0.055) + R.uniform(0, 0.015), 0.018,
                  mix(F['krk'], F['krk2'], t * 0.4), tien(mix(F['krk'], F['krk2'], t), 1.15 if kohut else 0.85), prehyb=0.2)
    hlava = pivot('hlava', (0, 0.14, 0.052), krk)
    gula(hlava, perie, (0, 0.012, 0.006), (0.033, 0.034, 0.04), lambda d: tien(F['hlava'], 1 + 0.2 * d[1]), 14, 10)
    trubica(hlava, lesk, [(0, 0.012, 0.035, 0.017), (0, 0.007, 0.062, 0.008), (0, -0.003, 0.078, 0.0015)],
            lambda p, u, a: mix(C(0xc89a40), C(0x6a4a22), u), K=8, splost=0.75)
    trubica(hlava, lesk, [(0, -0.002, 0.032, 0.01), (0, -0.006, 0.056, 0.004), (0, -0.007, 0.064, 0.001)],
            lambda p, u, a: C(0x9a742e), K=6, splost=0.55)
    for s in (-1, 1):
        gula(hlava, perie, (s * 0.027, 0.012, 0.022), (0.006, 0.014, 0.017), C(0xa83a28), 10, 6)       # hola koza okolo oka
        gula(hlava, lesk, (s * 0.0315, 0.018, 0.025), (0.0042, 0.0082, 0.0082), C(0xd87a18), 10, 6)    # duhovka
        gula(hlava, lesk, (s * 0.0352, 0.018, 0.026), (0.0016, 0.0046, 0.0046), C(0x070504), 8, 6)     # zrenicka
        gula(hlava, lesk, (s * 0.0368, 0.0205, 0.028), (0.0008, 0.0014, 0.0014), C(0xffffff), 6, 4)    # odlesk
        gula(hlava, perie, (s * 0.011, -0.022 - (0.008 if kohut else 0), 0.032),
             (0.006, 0.018 if kohut else 0.008, 0.011), tien(F['hrebien'], 0.95), 8, 6)                 # lalok
    vysky = [0.022, 0.034, 0.038, 0.031, 0.02] if kohut else [0.01, 0.015, 0.013, 0.008]
    for i, h in enumerate(vysky):                                                                       # hrebienok
        z = 0.035 - i * 0.014
        trubica(hlava, perie, [(0, 0.036, z, 0.009), (0, 0.042 + h * 0.6, z - 0.003, 0.007), (0, 0.044 + h, z - 0.008, 0.002)],
                lambda p, u, a: tien(F['hrebien'], 0.85 + 0.3 * u), K=7, N=3, splost=0.45)

    # ---- kridla: krycie pierka + dlhe letky dozadu ----
    for s, m in ((1, 'kridlo_L'), (-1, 'kridlo_P')):
        kr = pivot(m, (s * 0.1, 0.062, 0.075), telo)
        trubica(kr, perie, [(s * 0.004, 0, 0.01, 0.018), (s * 0.026, -0.045, -0.04, 0.045), (s * 0.02, -0.06, -0.12, 0.034), (s * 0.002, -0.05, -0.185, 0.008)],
                lambda p, u, a: mix(F['kridlo'], F['letky'], smooth(0.55, 1, u)), K=10, splost=0.34)
        for r, (n, y, dlz, sir, f1, f2) in enumerate([
                (6, -0.098, 0.15, 0.024, F['letky'], tien(F['letky'], 0.75)),
                (7, -0.072, 0.105, 0.028, F['kridlo'], F['letky']),
                (7, -0.045, 0.08, 0.03, F['kridlo'], tien(F['kridlo'], 1.3)),
                (6, -0.018, 0.058, 0.028, F['chrbat'], tien(F['chrbat'], 1.3))]):
            for i in range(n):
                t = i / (n - 1)
                z = 0.012 - t * (0.13 if r else 0.1)
                x = s * (0.024 + 0.028 * math.sin(math.pi * (t * 0.8 + 0.1)) - r * 0.001 + (0.006 if r else 0))
                list_(kr, perie, (x, y + 0.012 + 0.012 * (1 - t) - t * 0.006, z),
                      (-s * 0.12 * t, -0.28 + 0.22 * t, -1), (s, 0.25, 0), dlz * (0.75 + 0.35 * t), sir, f1, f2, prehyb=0.1)

    # ---- chvost ----
    chvost = pivot('chvost', (0, 0.075, -0.15), telo)
    n = 13 if kohut else 11
    for i in range(n):
        t = i / (n - 1) * 2 - 1
        dlz = (0.17 if kohut else 0.14) * (1 - 0.3 * abs(t))
        vyska = 0.85 if kohut else 0.55
        list_(chvost, perie, (t * 0.028, 0, 0.01), (t * 0.35, vyska - 0.35 * abs(t), -1), (t * 0.9, 0.7, 0.4),
              dlz, 0.046, F['chvost'], F['chvost2'] if i % 2 else tien(F['chvost'], 1.25), prehyb=0.06, ohyb=0.02)
    if kohut:                                                       # dlhe kosakovite perie
        for i, (x, v, d) in enumerate([(-0.022, 0.2, 0.34), (0.022, 0.2, 0.34), (-0.008, 0.26, 0.39), (0.008, 0.26, 0.39), (0.0, 0.31, 0.3)]):
            body = [(x * 0.4, 0, 0, 0.004), (x, v * 0.55, -d * 0.35, 0.004), (x * 1.5, v * 0.62, -d * 0.7, 0.003), (x * 2, v * 0.25, -d, 0.001)]
            pts = hladko(body, 4)
            for k in range(len(pts) - 1):
                a, b = Vector(pts[k][:3]), Vector(pts[k + 1][:3])
                f = mix(F['chvost'], F['chvost2'], 0.5 + 0.5 * math.sin(k * 0.7 + i))
                list_(chvost, perie, a, b - a, (x * 20, 0.5, 0.6), (b - a).length * 2.1, 0.036 * (1 - k / len(pts) * 0.55), f, tien(f, 1.2), prehyb=0.05)

    # ---- nohy: stehno v perí, supinaty behak, 3 prsty dopredu + 1 dozadu ----
    for s, m in ((1, 'noha_L'), (-1, 'noha_P')):
        noha = pivot(m, (s * 0.058, 0.215, 0.005))
        trubica(noha, perie, [(0, 0.03, 0, 0.044), (0, -0.025, 0.002, 0.029), (0, -0.065, -0.008, 0.013)],
                lambda p, u, a: tien(mix(F['bok'], F['brucho'], 0.35), 1 + 0.15 * sum3(p, 50)), K=9)
        koza = lambda p, u, a: tien(C(0x8a7a52 if kohut else 0xa08a58), 0.8 + 0.35 * (int(p.y * 220) % 2))
        trubica(noha, lesk, [(0, -0.055, -0.008, 0.011), (0, -0.12, -0.016, 0.0095), (0, -0.2, 0.0, 0.009), (0, -0.209, 0.004, 0.009)], koza, K=7, N=6)
        for dx, dz in ((0, 0.06), (0.034, 0.045), (-0.034, 0.045), (0.004, -0.035)):
            trubica(noha, lesk, [(0, -0.205, 0.002, 0.008), (dx * 0.55, -0.203, dz * 0.55, 0.0065), (dx, -0.211, dz, 0.0035)], koza, K=6, N=3)
            trubica(noha, lesk, [(dx, -0.211, dz, 0.0032), (dx * 1.22, -0.215, dz * 1.22, 0.0006)], lambda p, u, a: C(0x3a2e20), K=5, N=2)
        if kohut:
            trubica(noha, lesk, [(0, -0.16, -0.012, 0.006), (0, -0.158, -0.036, 0.001)], lambda p, u, a: C(0xd0c0a0), K=6, N=2)
    export(meno)


for m, f in FARBY.items():
    sliepka(m, f, m == 'kohut')
