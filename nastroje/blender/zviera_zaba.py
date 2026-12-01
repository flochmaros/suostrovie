# Jedova zabka (pralesnicka) -> modely/zvierata/zaba.glb. Leskla pestra koza: modra s ciernymi skvrnami a zltym lemom.
# Model je v zivotnej velkosti x4 (aby ju bolo vidno). V noci ju JS jemne rozsvieti podla farieb vrcholov.
# Pivoty: trup > hrdlo;  noha_PP, noha_LP (predne);  noha_PZ, noha_LZ > holen_PZ, holen_LZ (zadne, na skakanie).
import os, sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from zviera_pomoc import *

MODRA, TMAVOMODRA, BLEDA = C(0x1f8fc4), C(0x12407c), C(0x6cc8c8)
CIERNA, ZLTA, ORANZ = C(0x0c0e16), C(0xf2c81e), C(0xe8741c)

zacni()
R = random.Random(23)
koza = material('koza', 0.28)
lesk = material('lesk', 0.08)
V = lambda x, y, z: Vector((x, y, z))

SKVRNY = []


def skvrny(p, f, sila=1.0):
    if not SKVRNY:
        return f
    w = (p[0] + 0.006 * sum3(p, 60), p[1] + 0.006 * sum3(p, 60, 3), p[2] + 0.006 * sum3(p, 60, 7))
    for stred, r in SKVRNY:
        d = math.dist(w, stred)
        if d < r * 1.35:
            f = mix(f, CIERNA, smooth(r * 1.1, r * 0.78, d) * sila)
    return f


trup = pivot('trup', (0, 0.055, 0))
# svet. suradnice pre kresbu = lokalne + (0, 0.055, 0)
pr = [(-0.098, -0.014, 0.016, 0.014, 0.012), (-0.07, -0.004, 0.039, 0.031, 0.024), (-0.025, 0.006, 0.052, 0.042, 0.03),
      (0.025, 0.012, 0.049, 0.039, 0.031), (0.062, 0.018, 0.047, 0.033, 0.028), (0.09, 0.016, 0.033, 0.025, 0.021), (0.108, 0.01, 0.012, 0.011, 0.01)]


for k in range(22):                                       # skvrny lezia presne na povrchu chrbta a bokov
    uu, aa = 0.1 + 0.8 * ((k * 0.618) % 1), math.pi / 2 + (1 if k % 2 else -1) * R.uniform(0.05, 1.75)
    q, _ = na_povrchu(pr, uu, aa)
    SKVRNY.append(((q.x, q.y + 0.055, q.z), R.uniform(0.006, 0.016)))


def f_trup(p, a, u):
    s = math.sin(a)
    w = (p[0], p[1] + 0.055, p[2])
    f = mix(TMAVOMODRA, MODRA, smooth(-0.1, 0.7, s))
    f = mix(f, BLEDA, smooth(0.35, 0.9, -s))
    f = skvrny(w, f, smooth(-0.35, 0.25, s))
    lem = abs(s - 0.52)                                                    # zlte pasy po bokoch chrbta, az na hlavu
    f = mix(f, mix(ZLTA, ORANZ, smooth(0.6, 0.05, u)), smooth(0.115 + 0.03 * sum3(w, 45), 0.055, lem) * smooth(0.08, 0.25, u))
    return tien(f, 1 + 0.07 * sum3(w, 90))


# hrbolec na krizoch + preliacina medzi ocami
loft(trup, koza, pr, f_trup, K=34, N=9, tvar=lambda p, a, u: 1 + 0.09 * math.exp(-((u - 0.28) / 0.08) ** 2) * max(0, math.sin(a)))
for s in (-1, 1):
    gula(trup, koza, (s * 0.032, 0.044, 0.063), (0.022, 0.02, 0.024),
         lambda d, s=s: mix(mix(MODRA, CIERNA, 0.75 if d[1] < 0.1 else 0.1), ZLTA, smooth(0.22, 0.05, abs(d[1] - 0.45))), 16, 12)
    gula(trup, lesk, (s * 0.0395, 0.049, 0.069), (0.0155, 0.0158, 0.017), C(0x07070a), 18, 12)          # velke tmave oko
    gula(trup, lesk, (s * 0.0505, 0.0565, 0.0765), (0.0042, 0.0045, 0.0042), C(0xffffff), 8, 6)
    gula(trup, lesk, (s * 0.052, 0.045, 0.073), (0.0021, 0.0021, 0.0021), C(0x9ad8ff), 6, 4)
    gula(trup, lesk, (s * 0.011, 0.025, 0.103), (0.0026, 0.002, 0.0026), CIERNA, 6, 4)                  # nozdry
    gula(trup, koza, (s * 0.047, 0.016, 0.043), (0.005, 0.012, 0.012), tien(TMAVOMODRA, 0.8), 12, 8)    # blanka bubienka
    trubica(trup, lesk, [(s * 0.003, 0.004, 0.1095, 0.0016), (s * 0.022, 0.003, 0.097, 0.0019), (s * 0.038, 0.002, 0.072, 0.0016), (s * 0.043, 0.002, 0.048, 0.0008)],
            lambda p, u, a: CIERNA, K=6, N=5)                                                            # usta

hrdlo = pivot('hrdlo', (0, -0.002, 0.07), trup)
gula(hrdlo, koza, (0, -0.005, 0.004), (0.028, 0.017, 0.027), lambda d: mix(BLEDA, ZLTA, smooth(0.2, -0.8, d[1]) * 0.75), 18, 12)


def f_konc(p, u, a, o=(0, 0, 0)):
    w = (p.x + o[0], p.y + o[1], p.z + o[2])
    f = mix(MODRA, TMAVOMODRA, smooth(0.4, 1.0, u))
    f = mix(f, CIERNA, smooth(0.22, 0.38, sum3(w, 62, 5.0)))
    return tien(f, 1 + 0.2 * sum3(w, 110))


def prsty(rodic, zaklad, smery, y):
    for dx, dz in smery:
        kon = (zaklad[0] + dx, y, zaklad[2] + dz)
        trubica(rodic, koza, [(*zaklad, 0.0052), ((zaklad[0] + kon[0]) / 2, y + 0.002, (zaklad[2] + kon[2]) / 2, 0.0031), (*kon, 0.0025)],
                lambda p, u, a: mix(TMAVOMODRA, CIERNA, u * 0.7), K=7, N=3)
        gula(rodic, koza, (kon[0], y + 0.0004, kon[2]), (0.0048, 0.0032, 0.0048), mix(BLEDA, TMAVOMODRA, 0.45), 8, 6)    # prisavka


for m, s in (('noha_PP', -1), ('noha_LP', 1)):                    # predne nohy (opierka)
    n = pivot(m, (s * 0.036, 0.05, 0.043))
    f = lambda p, u, a, s=s: f_konc(p, u, a, (s * 0.036, 0.0, 0.043))
    trubica(n, koza, [(-s * 0.008, 0.004, 0, 0.0145), (s * 0.026, -0.012, -0.01, 0.0112), (s * 0.034, -0.02, -0.006, 0.0085)], f, K=12, N=4)
    trubica(n, koza, [(s * 0.034, -0.02, -0.006, 0.0087), (s * 0.026, -0.037, 0.016, 0.0067), (s * 0.019, -0.044, 0.028, 0.0058)], f, K=10, N=4)
    prsty(n, (s * 0.019, -0.045, 0.029), [(-s * 0.022, 0.017), (-s * 0.005, 0.031), (s * 0.015, 0.029), (s * 0.03, 0.012)], -0.047)

for m, s in (('noha_PZ', -1), ('noha_LZ', 1)):                    # zadne skladacie nohy
    n = pivot(m, (s * 0.032, 0.05, -0.062))
    f = lambda p, u, a, s=s: f_konc(p, u, a, (s * 0.05, 0.0, -0.04))
    trubica(n, koza, [(-s * 0.006, 0.002, -0.004, 0.016), (s * 0.03, -0.001, 0.016, 0.022), (s * 0.058, -0.014, 0.04, 0.0145), (s * 0.067, -0.019, 0.049, 0.0105)], f, K=14, N=5)
    h = pivot(m.replace('noha', 'holen'), (s * 0.067, -0.019, 0.049), n)
    trubica(h, koza, [(0, 0, 0, 0.0108), (-s * 0.006, -0.008, -0.032, 0.0122), (-s * 0.016, -0.019, -0.068, 0.0065)], f, K=12, N=5)
    trubica(h, koza, [(-s * 0.016, -0.019, -0.068, 0.0066), (s * 0.004, -0.026, -0.048, 0.005), (s * 0.016, -0.028, -0.026, 0.005)], f, K=9, N=4)
    prsty(h, (s * 0.016, -0.028, -0.026), [(-s * 0.004, 0.032), (s * 0.015, 0.037), (s * 0.033, 0.029), (s * 0.04, 0.011), (-s * 0.017, 0.018)], -0.029)

export('zaba')
