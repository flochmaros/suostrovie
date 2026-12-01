# Divé prasa (diviak) -> modely/zvierata/prasa.glb. Huste stetiny z listkov, hriva na chrbte, kly, rypak.
# Pivoty: trup > (hlava > ucho_L, ucho_P), chvost;  noha_PP.. > holen_PP.. (na koreni).
import os, sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from zviera_pomoc import *

TMAVA, SRST, SVETLA = C(0x241b14), C(0x4c3a2a), C(0x7c654a)
BRUCHO, RYPAK, KOPYTO = C(0x5a4636), C(0x6e4a42), C(0x17110d)

zacni()
R = random.Random(5)
srst = material('srst', 0.88)
koza = material('koza', 0.6)
lesk = material('lesk', 0.22)
V = lambda x, y, z: Vector((x, y, z))


def f_srst(p, s):
    f = mix(SRST, TMAVA, smooth(0.35, 0.95, s))
    f = mix(f, BRUCHO, smooth(0.25, 0.85, -s))
    f = mix(f, SVETLA, smooth(0.15, 0.7, sum3(p, 9, 2.0)) * 0.45)
    return tien(f, 1 + 0.22 * sum3(p, 34))


trup = pivot('trup', (0, 0.55, 0))
# zadok uzsi, plecia vysoke a mohutne (typicky profil diviaka)
pr = [(-0.56, 0.0, 0.07, 0.08, 0.08), (-0.47, -0.005, 0.165, 0.175, 0.17), (-0.3, -0.015, 0.205, 0.2, 0.205),
      (-0.08, -0.025, 0.205, 0.205, 0.215), (0.14, 0.0, 0.235, 0.26, 0.235), (0.3, 0.01, 0.2, 0.245, 0.21), (0.44, -0.01, 0.13, 0.16, 0.14)]
loft(trup, srst, pr, lambda p, a, u: f_srst(p, math.sin(a)), K=28, N=6,
     tvar=lambda p, a, u: 1 + 0.03 * sum3(p, 17) + 0.05 * math.exp(-((u - 0.74) / 0.12) ** 2) * (1 - abs(math.sin(a))))


def stetiny(rodic, prier, rady, v_rade, dlzka, sirka, u0=0.06, u1=0.94, a0=-0.55, a1=math.pi + 0.55, odstavanie=0.35):
    for r in range(rady):
        u = u0 + (u1 - u0) * r / (rady - 1)
        for j in range(v_rade):
            a = a0 + (a1 - a0) * (j + R.uniform(0.1, 0.9)) / v_rade
            uu = u + R.uniform(-0.02, 0.02)
            p, n = na_povrchu(prier, uu, a, -0.004)
            p2, _ = na_povrchu(prier, max(uu - 0.12, 0), a, -0.004)
            sm = (p2 - p).normalized() * 1.0 + n * (odstavanie * R.uniform(0.4, 1.4)) + V(0, -0.15, 0)
            f = f_srst((p.x, p.y, p.z), math.sin(a))
            list_(rodic, srst, p, sm, n, dlzka * R.uniform(0.7, 1.35), sirka, tien(f, 0.8), tien(f, R.uniform(1.1, 1.65)), prehyb=0.1, ohyb=0.008)


stetiny(trup, pr, 24, 26, 0.085, 0.022)

# hriva: dlhe stetiny pozdlz chrbtice, najvyssie na pleciach
for i in range(48):
    u = 0.15 + 0.83 * i / 47
    for k in (-1, 0, 1):
        a = math.pi / 2 + k * 0.13
        p, n = na_povrchu(pr, u, a, -0.008)
        h = (0.06 + 0.1 * math.exp(-((u - 0.76) / 0.2) ** 2)) * R.uniform(0.75, 1.2) * (1 if k == 0 else 0.75)
        list_(trup, srst, p, (k * 0.35 + R.uniform(-0.15, 0.15), 1, -0.85 + R.uniform(-0.2, 0.2)), (1, 0, 0), h, 0.019,
              TMAVA, mix(TMAVA, SVETLA, R.uniform(0.15, 0.75)), prehyb=0.12)

# ---- hlava: klinovita, dlhy rypak ----
hlava = pivot('hlava', (0, 0.0, 0.38), trup)
hp = [(-0.06, 0.0, 0.135, 0.15, 0.135), (0.06, -0.005, 0.14, 0.14, 0.13), (0.16, -0.045, 0.105, 0.105, 0.1),
      (0.27, -0.095, 0.067, 0.066, 0.064), (0.36, -0.13, 0.05, 0.048, 0.046), (0.405, -0.142, 0.052, 0.05, 0.048)]


def f_hlava(p, a, u):
    f = f_srst(p, math.sin(a))
    f = mix(f, TMAVA, smooth(0.65, 0.95, u) * 0.6)
    f = mix(f, SVETLA, smooth(0.4, 0.0, abs(math.sin(a) + 0.35)) * smooth(0.2, 0.45, u) * smooth(0.85, 0.6, u) * 0.5)   # svetle lica
    return f


loft(hlava, srst, hp, f_hlava, K=24, N=6, tvar=lambda p, a, u: 1 + 0.03 * sum3(p, 25))
stetiny(hlava, hp, 11, 18, 0.05, 0.015, u0=0.08, u1=0.72, odstavanie=0.28)
# rypak: koza s vlhkym tercom a dvoma nozdrami
gula(hlava, koza, (0, -0.144, 0.41), (0.056, 0.053, 0.022), lambda d: tien(RYPAK, 0.8 + 0.3 * d[2]), 18, 10)
for s in (-1, 1):
    gula(hlava, lesk, (s * 0.021, -0.147, 0.43), (0.012, 0.016, 0.006), C(0x170d0b), 10, 6)
# spodna celust
trubica(hlava, srst, [(0, -0.09, 0.07, 0.08), (0, -0.15, 0.2, 0.047), (0, -0.175, 0.31, 0.03), (0, -0.18, 0.365, 0.018)],
        lambda p, u, a: tien(mix(SRST, TMAVA, u), 1 + 0.2 * sum3(p, 30)), K=12, splost=0.75)
for s in (-1, 1):
    # kly: spodne velke vyhnute hore, horne male
    trubica(hlava, lesk, [(s * 0.036, -0.17, 0.31, 0.013), (s * 0.068, -0.15, 0.335, 0.0105), (s * 0.082, -0.11, 0.322, 0.007), (s * 0.076, -0.078, 0.292, 0.0008)],
            lambda p, u, a: mix(C(0xb09a70), C(0xefe6cc), u), K=8)
    trubica(hlava, lesk, [(s * 0.04, -0.14, 0.34, 0.008), (s * 0.064, -0.128, 0.352, 0.0055), (s * 0.073, -0.106, 0.35, 0.0006)],
            lambda p, u, a: mix(C(0xb09a70), C(0xe6dcc0), u), K=7)
    # oci pod ocnym valom
    gula(hlava, srst, (s * 0.092, 0.036, 0.148), (0.03, 0.019, 0.034), tien(TMAVA, 1.15), 12, 8)
    gula(hlava, lesk, (s * 0.1, 0.014, 0.162), (0.012, 0.012, 0.013), C(0x4a2208), 12, 8)
    gula(hlava, lesk, (s * 0.109, 0.014, 0.165), (0.0045, 0.0062, 0.0062), C(0x060403), 8, 6)
    gula(hlava, lesk, (s * 0.1125, 0.019, 0.169), (0.0016, 0.0022, 0.0022), C(0xffe8c0), 6, 4)
    # usi: spicate, chlpate, vnutro svetlejsie
    ucho = pivot('ucho_L' if s > 0 else 'ucho_P', (s * 0.095, 0.095, 0.05), hlava)
    for k in range(9):
        t = k / 8 * 2 - 1
        list_(ucho, srst, (s * 0.004 + t * 0.03, 0, -abs(t) * 0.018), (s * 0.35 - t * 0.12, 1, -0.28), (0, -0.1, 1),
              0.145 * (1 - 0.35 * abs(t)), 0.034, tien(SRST, 0.9), TMAVA, prehyb=0.05)
        list_(ucho, srst, (s * 0.004 + t * 0.022, 0.006, 0.012 - abs(t) * 0.016), (s * 0.33 - t * 0.1, 1, -0.24), (0, -0.1, 1),
              0.09 * (1 - 0.35 * abs(t)), 0.022, C(0x6a4a3c), SVETLA, prehyb=0.05)

# ---- chvost so strapcom ----
chvost = pivot('chvost', (0, 0.03, -0.55), trup)
trubica(chvost, srst, [(0, 0, 0.02, 0.022), (0, -0.07, -0.05, 0.012), (0, -0.17, -0.065, 0.008)], lambda p, u, a: mix(SRST, TMAVA, u), K=8)
for i in range(22):
    a = i / 22 * math.tau
    list_(chvost, srst, (math.cos(a) * 0.006, -0.155, -0.064 + math.sin(a) * 0.006), (math.cos(a) * 0.3, -1, math.sin(a) * 0.3 - 0.15),
          (math.cos(a), 0, math.sin(a)), R.uniform(0.06, 0.11), 0.012, TMAVA, mix(TMAVA, SVETLA, R.uniform(0, 0.4)))

# ---- nohy: mohutne stehno, tenka holen, rozdvojene kopyto ----
for m, s, vp in (('noha_PP', -1, 1), ('noha_LP', 1, 1), ('noha_PZ', -1, -1), ('noha_LZ', 1, -1)):
    noha = pivot(m, (s * 0.135, 0.45, 0.26 if vp > 0 else -0.34))
    zk = -0.03 if vp > 0 else 0.055        # laket dozadu / koleno dopredu
    trubica(noha, srst, [(0, 0.08, 0, 0.125 if vp < 0 else 0.115), (s * 0.006, -0.04, zk * 0.5, 0.097), (s * 0.004, -0.17, -zk if vp < 0 else zk, 0.056)],
            lambda p, u, a: tien(mix(SRST, TMAVA, u * 0.7), 1 + 0.2 * sum3(p, 32)), K=12, N=5)
    for i in range(34):
        a, y = R.uniform(0, math.tau), R.uniform(-0.1, 0.05)
        r = 0.097 - max(0, -y) * 0.25
        list_(noha, srst, (math.cos(a) * r, y, math.sin(a) * r), (math.cos(a) * 0.2, -1, math.sin(a) * 0.2 - 0.2), (math.cos(a), 0, math.sin(a)),
              R.uniform(0.045, 0.07), 0.015, tien(SRST, 0.85), tien(SRST, R.uniform(1.1, 1.5)))
    zy = -zk if vp < 0 else zk
    holen = pivot(m.replace('noha', 'holen'), (s * 0.004, -0.17, zy), noha)
    trubica(holen, srst, [(0, 0.015, 0, 0.056), (0, -0.1, -zy * 0.5, 0.037), (0, -0.19, -zy * 0.6, 0.032), (0, -0.225, -zy * 0.6 + 0.012, 0.039)],
            lambda p, u, a: tien(mix(TMAVA, SRST, 0.35 - u * 0.35), 1 + 0.2 * sum3(p, 40)), K=10, N=5)
    for k in (-1, 1):
        trubica(holen, lesk, [(k * 0.022, -0.222, -zy * 0.6 + 0.012, 0.026), (k * 0.027, -0.256, -zy * 0.6 + 0.032, 0.027), (k * 0.024, -0.278, -zy * 0.6 + 0.047, 0.016)],
                lambda p, u, a: KOPYTO, K=8, N=3)
        trubica(holen, lesk, [(k * 0.022, -0.2, -zy * 0.6 - 0.018, 0.011), (k * 0.028, -0.228, -zy * 0.6 - 0.03, 0.002)], lambda p, u, a: KOPYTO, K=6, N=2)

export('prasa')
