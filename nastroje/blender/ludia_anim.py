# Animacne klipy ludi. Poza sa neopisuje uhlami koncatin, ale tym, KDE su ruky a chodidla (inverzna kinematika):
# nohy ostavaju na zemi, ked sa panva hybe, a laket/koleno sa ohnu samy -> pohyb posobi prirodzene.
#
# Poza (slovnik, vsetko v suradniciach hry, postava pozera na -Z):
#   B  poloha panvy      Br natocenie panvy (euler)     S chrbat, C hrud, H hlava (euler)
#   RP/RL  ruka (uchop) voci svojmu ramenu v osiach hrude      EP/EL  kam mieri laket
#   ZP     smer cepele/hlavne v osiach hrude, ZPv = ako silno ho dodrzat (0 = zapastie volne)
#   NP/NL  clenok vo svete      FP/FL sklon chodidla (+ spicka hore)
import bpy, math
from mathutils import Vector, Matrix, Quaternion
from ludia_pomoc import KOSTI, cr, hladko

FPS = 24
PI = math.pi


def V(*a):
    return Vector(a)


def Q(e):                                             # euler XYZ ako v Three.js
    return Quaternion((1, 0, 0), e[0]) @ Quaternion((0, 1, 0), e[1]) @ Quaternion((0, 0, 1), e[2])


def poza(**zmeny):
    p = dict(B=(0, 0.935, 0), Br=(0, 0, 0), S=(0, 0, 0), C=(0, 0, 0), H=(0, 0, 0),
             RP=(0.055, -0.585, -0.03), RL=(-0.055, -0.585, -0.03), EP=(0.35, -0.1, 1.0), EL=(-0.35, -0.1, 1.0),
             ZP=(0, -0.5, -0.87), ZPv=(0,), NP=(0.115, 0.07, 0.0), NL=(-0.115, 0.07, 0.0), FP=(0,), FL=(0,))
    p.update(zmeny)
    return p


def dvojklb(ciel, a, b, ohyb, pol):
    """2-kostova IK: vrati (rotacia korenovej kosti, rotacia druhej kosti okolo X)."""
    d = min(max(ciel.length, abs(a - b) + 0.01), a + b - 0.002)
    cos_v = (a * a + b * b - d * d) / (2 * a * b)
    beta = ohyb * (PI - math.acos(max(-1, min(1, cos_v))))
    r2 = Matrix.Rotation(beta, 3, 'X')
    koniec = V(0, -a, 0) + r2 @ V(0, -b, 0)
    klb = V(0, -a, 0)

    def ram(u, v):
        u = u.normalized()
        v = v - u * v.dot(u)
        if v.length < 1e-5:
            v = u.orthogonal()
        v.normalize()
        return Matrix((u, v, u.cross(v))).transposed()

    lok = ram(koniec, klb if abs(beta) > 0.02 else V(0, 0, -ohyb))
    svet = ram(ciel, pol)
    return (svet @ lok.transposed()).to_quaternion(), Quaternion((1, 0, 0), beta)


def vypocitaj(p, zbran_dir):
    """Poza -> {kost: quaternion} + poloha panvy."""
    r = {k: Quaternion() for k in KOSTI}
    B = Vector(p['B'])
    qb = Q(p['Br'])
    r['boky'], r['chrbat'], r['hrud'] = qb, Q(p['S']), Q(p['C'])
    r['krk'] = Q([c * 0.4 for c in p['H']])
    r['hlava'] = Q([c * 0.6 for c in p['H']])
    for s, st, nk, fk in ((1, 'P', 'NP', 'FP'), (-1, 'L', 'NL', 'FL')):
        # noha: koleno sa ohyba dozadu, mieri dopredu
        bedro = B + qb @ V(0.1 * s, -0.02, 0)
        ciel = qb.inverted() @ (Vector(p[nk]) - bedro)
        qs, qk = dvojklb(ciel, 0.46, 0.40, -1, V(0.12 * s, 0, -1))
        r['stehno_' + st], r['koleno_' + st] = qs, qk
        r['chodidlo_' + st] = (qb @ qs @ qk).inverted() @ Quaternion((0, 1, 0), p['Br'][1]) @ Quaternion((1, 0, 0), p[fk][0])
        # ruka: laket sa ohyba dopredu
        qr, ql = dvojklb(Vector(p['R' + st]), 0.30, 0.31, 1, Vector(p['E' + st]))
        r['rameno_' + st], r['laket_' + st] = qr, ql
        if st == 'P' and p['ZPv'][0] > 0.001:
            chcem = (qr @ ql).inverted() @ Vector(p['ZP']).normalized()
            rot = Vector(zbran_dir).normalized().rotation_difference(chcem)
            r['dlan_P'] = Quaternion().slerp(rot, min(1, p['ZPv'][0]))
    return r, B


SABLA = (0, -0.48, -0.877)      # smer cepele v pokoji (loader nakloni sablu o -0.5 rad)
HLAVEN = (0, -1, 0)


# ---------- generatory ----------
def cyklus(f, t):                                     # f(faza 0..1) -> poza
    return lambda s: f((s / t) % 1.0)


def kluce(zoznam, slucka=False):
    """zoznam [(cas, poza)] -> funkcia casu s hladkou (Catmull-Rom) interpolaciou."""
    casy = [c for c, _ in zoznam]

    def f(s):
        i = 0
        while i < len(casy) - 2 and s >= casy[i + 1]:
            i += 1
        u = min(1, max(0, (s - casy[i]) / (casy[i + 1] - casy[i])))
        n = len(zoznam)

        def kluc(j):
            if slucka:
                return zoznam[j % (n - 1)][1]
            return zoznam[max(0, min(n - 1, j))][1]

        von = {}
        for k in zoznam[0][1]:
            a, b, c, d = (Vector(list(kluc(j)[k]) + [0] * (3 - len(kluc(j)[k]))) for j in (i - 1, i, i + 1, i + 2))
            # tangenty pritlmene, aby sa ruky neprestrelovali
            m1, m2 = (c - a) * 0.35, (d - b) * 0.35
            if (b - a).length < 1e-6:
                m1 *= 0
            if (d - c).length < 1e-6:
                m2 *= 0
            u2, u3 = u * u, u * u * u
            v = b * (2 * u3 - 3 * u2 + 1) + m1 * (u3 - 2 * u2 + u) + c * (-2 * u3 + 3 * u2) + m2 * (u3 - u2)
            von[k] = tuple(v)[:len(zoznam[0][1][k])]
        return von
    return f


def chodidlo_v_kroku(u, krok, duty, zdvih, x, z0=0.0, odval=1.0):
    """Draha clenku v jednom cykle: opora (stoji na zemi a posuva sa dozadu) a svih (vpred oblukom)."""
    if u < duty:
        t = u / duty
        z = -krok / 2 + krok * t
        odraz = hladko(0.68, 1.0, t)
        pata = 1 - hladko(0.0, 0.18, t)
        return (x, 0.07 + 0.075 * odraz * odval, z + z0), (0.30 * pata - 0.65 * odraz) * odval
    t = (u - duty) / (1 - duty)
    e = t * t * (3 - 2 * t)
    z = krok / 2 - krok * e
    y = 0.07 + zdvih * math.sin(PI * t) ** 1.1 + 0.075 * (1 - hladko(0, 0.35, t)) * odval
    return (x, y, z + z0), (-0.65 * (1 - hladko(0, 0.5, t)) + 0.30 * hladko(0.55, 1, t)) * odval


def chodza(f):
    c, s = math.cos(2 * PI * f), math.sin(2 * PI * f)
    nl, fl = chodidlo_v_kroku(f, 0.64, 0.6, 0.085, -0.105)
    np_, fp = chodidlo_v_kroku((f + 0.5) % 1, 0.64, 0.6, 0.085, 0.105)
    return poza(B=(-0.022 * s, 0.895 - 0.020 * math.cos(4 * PI * f), 0), Br=(-0.03, 0.09 * c, 0.035 * s),
                S=(-0.04, -0.07 * c, -0.02 * s), C=(-0.01 + 0.015 * math.cos(4 * PI * f), -0.09 * c, -0.015 * s),
                H=(0.03, 0.07 * c, 0),
                RP=(0.07, -0.565 + 0.025 * max(0, c), -0.02 - 0.19 * c), RL=(-0.07, -0.565 + 0.025 * max(0, -c), -0.02 + 0.19 * c),
                NP=np_, NL=nl, FP=(fp,), FL=(fl,))


def beh(f):
    c, s = math.cos(2 * PI * f), math.sin(2 * PI * f)
    nl, fl = chodidlo_v_kroku(f, 0.74, 0.36, 0.30, -0.085, 0.06)
    np_, fp = chodidlo_v_kroku((f + 0.5) % 1, 0.74, 0.36, 0.30, 0.085, 0.06)
    hore = -math.cos(4 * PI * (f - 0.18))
    return poza(B=(-0.012 * s, 0.87 + 0.040 * hore, 0), Br=(-0.12, 0.14 * c, 0.03 * s),
                S=(-0.12, -0.10 * c, 0), C=(-0.09 - 0.03 * hore, -0.17 * c, 0), H=(0.20, 0.14 * c, 0),
                RP=(0.04, -0.30 + 0.10 * c, -0.16 - 0.27 * c), RL=(-0.04, -0.30 - 0.10 * c, -0.16 + 0.27 * c),
                EP=(0.6, -0.4, 1), EL=(-0.6, -0.4, 1), NP=np_, NL=nl, FP=(fp,), FL=(fl,))


def plizenie(f):
    c, s = math.cos(2 * PI * f), math.sin(2 * PI * f)
    nl, fl = chodidlo_v_kroku(f, 0.50, 0.66, 0.12, -0.15, -0.04, 0.6)
    np_, fp = chodidlo_v_kroku((f + 0.5) % 1, 0.50, 0.66, 0.12, 0.15, -0.04, 0.6)
    return poza(B=(-0.04 * s, 0.70 - 0.015 * math.cos(4 * PI * f), 0.07), Br=(-0.25, 0.10 * c, 0.03 * s),
                S=(-0.22, -0.06 * c, 0), C=(-0.16, -0.10 * c, 0), H=(0.55, 0.12 * c + 0.12 * math.sin(2 * PI * f * 0.5) * 0, 0),
                RP=(0.14, -0.40, -0.26 - 0.06 * c), RL=(-0.14, -0.40, -0.26 + 0.06 * c), EP=(1, -0.3, 0.5), EL=(-1, -0.3, 0.5),
                ZP=(0.25, -0.2, -0.95), ZPv=(0.8,), NP=np_, NL=nl, FP=(fp,), FL=(fl,))


def stoj(f):
    a = 2 * PI * f
    d = math.sin(2 * a)                               # dych
    v = math.sin(a)                                   # presun vahy
    return poza(B=(0.022 * v, 0.928 - 0.004 * abs(v), 0), Br=(0, 0.03 * math.sin(a + 1), 0.035 * v),
                S=(0.004 * d, 0, -0.022 * v), C=(0.018 * d, 0, -0.015 * v),
                H=(0.02 * math.sin(a + 2), 0.22 * math.sin(a) * hladko(0.2, 0.9, abs(math.sin(a))), 0.01 * v),
                RP=(0.065 + 0.008 * d, -0.575 + 0.008 * d, -0.045), RL=(-0.065 - 0.008 * d, -0.575 + 0.008 * d, -0.01),
                NP=(0.135, 0.07, 0.01), NL=(-0.135, 0.07, -0.03))


STRAZ = dict(B=(0, 0.855, 0.02), Br=(-0.05, -0.28, 0), S=(-0.08, 0.02, 0), C=(-0.07, 0.04, 0), H=(0.12, 0.22, 0),
             RP=(0.05, -0.30, -0.36), EP=(0.8, -0.6, 0.5), ZP=(-0.18, 0.62, -0.76), ZPv=(1,),
             RL=(-0.16, -0.36, -0.12), EL=(-1, -0.4, 0.4), NL=(-0.17, 0.07, -0.24), NP=(0.19, 0.07, 0.20))


def strehu(f):
    d = math.sin(2 * PI * f)
    d2 = math.sin(4 * PI * f)
    p = poza(**STRAZ)
    p['B'] = (0.012 * d, 0.855 + 0.012 * d2, 0.02)
    p['RP'] = (0.05 + 0.02 * d, -0.30 + 0.012 * d2, -0.36)
    p['RL'] = (-0.16, -0.36 + 0.012 * d2, -0.12)
    return p


def S_(**z):                                          # poza odvodena zo strehu
    d = dict(STRAZ)
    d.update(z)
    return poza(**d)


# sek zhora sprava dolava
SEK_1 = [(0.0, S_()),
         (0.22, S_(RP=(0.24, 0.06, -0.10), EP=(1, -0.1, 0.5), ZP=(0.25, 0.75, 0.62), Br=(-0.02, -0.45, 0), C=(0.06, -0.38, 0),
                   H=(0.05, 0.62, 0), B=(0.03, 0.87, 0.07), RL=(-0.12, -0.20, -0.30))),
         (0.34, S_(RP=(0.28, 0.14, -0.02), EP=(1, 0.0, 0.4), ZP=(0.15, 0.55, 0.82), Br=(-0.02, -0.52, 0), C=(0.08, -0.45, 0),
                   H=(0.05, 0.72, 0), B=(0.03, 0.87, 0.08), RL=(-0.10, -0.18, -0.32))),
         (0.46, S_(RP=(-0.16, -0.16, -0.50), EP=(0.8, -0.8, 0.2), ZP=(-0.55, -0.15, -0.82), Br=(-0.14, 0.12, 0), S=(-0.14, 0.12, 0),
                   C=(-0.14, 0.30, 0), H=(0.22, -0.42, 0), B=(-0.02, 0.80, -0.14), NL=(-0.17, 0.07, -0.42),
                   RL=(-0.24, -0.34, 0.12))),
         (0.62, S_(RP=(-0.34, -0.40, -0.24), EP=(0.6, -0.8, 0.4), ZP=(-0.72, -0.62, 0.05), Br=(-0.12, 0.22, 0), S=(-0.14, 0.14, 0),
                   C=(-0.12, 0.34, 0), H=(0.22, -0.55, 0), B=(-0.03, 0.81, -0.14), NL=(-0.17, 0.07, -0.42),
                   RL=(-0.24, -0.32, 0.16))),
         (1.05, S_())]

# bodnutie s vypadom
SEK_2 = [(0.0, S_()),
         (0.30, S_(RP=(0.16, -0.26, 0.04), EP=(0.5, -0.4, 1), ZP=(-0.10, 0.06, -0.99), Br=(0, -0.55, 0), C=(0.03, -0.30, 0),
                   H=(0.06, 0.70, 0), B=(0.03, 0.855, 0.13), RL=(-0.05, -0.18, -0.40), EL=(-1, -0.5, 0.3))),
         (0.46, S_(RP=(-0.10, -0.03, -0.595), EP=(0.5, -1, 0), ZP=(-0.08, -0.02, -1), Br=(-0.14, 0.18, 0), S=(-0.14, 0.08, 0),
                   C=(-0.10, 0.20, 0), H=(0.24, -0.36, 0), B=(-0.01, 0.765, -0.27), NL=(-0.17, 0.07, -0.66),
                   NP=(0.19, 0.09, 0.18), FP=(-0.5,), RL=(-0.30, -0.28, 0.30))),
         (0.64, S_(RP=(-0.09, -0.04, -0.59), EP=(0.5, -1, 0), ZP=(-0.08, -0.05, -1), Br=(-0.14, 0.16, 0), S=(-0.15, 0.07, 0),
                   C=(-0.10, 0.18, 0), H=(0.24, -0.32, 0), B=(-0.01, 0.76, -0.27), NL=(-0.17, 0.07, -0.66),
                   NP=(0.19, 0.09, 0.18), FP=(-0.5,), RL=(-0.30, -0.28, 0.30))),
         (1.15, S_())]


def pistol(**z):
    d = dict(B=(0, 0.91, 0), Br=(0, 0.35, 0), C=(0, 0.30, 0), H=(0.02, -0.62, 0), NP=(0.12, 0.07, -0.20), NL=(-0.16, 0.07, 0.16),
             RP=(0.0, 0.005, -0.60), EP=(0.6, -1, 0), ZP=(0.0, 0.0, -1), ZPv=(1,), RL=(-0.14, -0.44, 0.10), EL=(-1, 0, 0.6))
    d.update(z)
    # RP a ZP su zadane voci smeru postavy (kam ma hlaven naozaj mierit) -> prepocitat do natoceneho hrudnika
    yaw = d['Br'][1] + d['C'][1]
    c, s = math.cos(yaw), math.sin(yaw)
    for k in ('RP', 'ZP'):
        x, y, zz = d[k]
        d[k] = (c * x - s * zz, y, s * x + c * zz)
    return poza(**d)


KUDOMA = poza(ZP=(0, -1, -0.15), ZPv=(0.6,))
VYSTREL = [(0.0, KUDOMA),
           (0.28, pistol(RP=(0.10, -0.28, -0.38), ZP=(0, 0.7, -0.7), C=(0, 0.12, 0), H=(0.02, -0.25, 0))),
           (0.60, pistol()),
           (0.80, pistol(RP=(0.0, 0.008, -0.60))),
           (0.88, pistol(RP=(0.04, 0.15, -0.45), ZP=(0.0, 0.72, -0.70), C=(0.12, 0.34, 0), S=(0.05, 0, 0), B=(0, 0.91, 0.03))),
           (1.15, pistol(RP=(0.01, 0.03, -0.55), ZP=(0.0, 0.18, -0.98), C=(0.03, 0.30, 0))),
           (1.60, KUDOMA)]


def musketa(**z):
    d = dict(B=(0, 0.90, 0), Br=(-0.03, -0.45, 0), S=(-0.06, -0.05, 0), C=(-0.06, -0.16, 0), H=(-0.02, 0.66, -0.10),
             NL=(-0.14, 0.07, -0.24), NP=(0.17, 0.07, 0.17),
             RP=(-0.07, -0.13, -0.17), EP=(1, -0.2, 0.3), ZP=(-0.61, 0.01, -0.79), ZPv=(1,),
             RL=(0.19, -0.15, -0.43), EL=(-0.5, -1, 0))
    d.update(z)
    return poza(**d)


PRED = poza(RP=(-0.04, -0.46, -0.16), ZP=(-0.55, 0.65, -0.5), ZPv=(1,), RL=(0.14, -0.30, -0.28), EL=(-1, -0.6, 0.2),
            C=(0, -0.1, 0))
VYSTREL_MUSKETA = [(0.0, PRED),
                   (0.55, musketa()),
                   (1.05, musketa(RP=(-0.07, -0.128, -0.17))),
                   (1.13, musketa(RP=(-0.06, -0.09, -0.10), ZP=(-0.60, 0.24, -0.76), C=(0.12, -0.20, 0), S=(0.05, -0.05, 0),
                                  B=(0.01, 0.90, 0.05), H=(0.06, 0.68, -0.1), RL=(0.19, -0.06, -0.39))),
                   (1.45, musketa(ZP=(-0.61, 0.09, -0.79))),
                   (2.10, PRED)]


# nabijanie dela: dvihne gulu zlava zo zeme, vlozi ju do hlavne pred sebou a dvakrat zatlaci nabijakom
def delo(**z):
    d = dict(NL=(-0.17, 0.07, -0.20), NP=(0.18, 0.07, 0.18), EP=(0.8, -0.6, 0.4), EL=(-0.8, -0.6, 0.4))
    d.update(z)
    return poza(**d)


D0 = delo(B=(0, 0.90, 0), RP=(-0.06, -0.42, -0.25), RL=(0.06, -0.42, -0.25))
NABIJANIE = [(0.0, D0),
             (0.7, delo(B=(-0.12, 0.62, 0.10), Br=(-0.40, 0.55, 0), S=(-0.40, 0.18, 0), C=(-0.30, 0.15, 0), H=(0.25, 0.05, 0),
                        RP=(-0.24, -0.46, -0.30), RL=(0.02, -0.55, -0.20))),
             (1.0, delo(B=(-0.12, 0.61, 0.10), Br=(-0.40, 0.55, 0), S=(-0.42, 0.18, 0), C=(-0.30, 0.15, 0), H=(0.2, 0.05, 0),
                        RP=(-0.25, -0.48, -0.30), RL=(0.02, -0.57, -0.20))),
             (1.65, delo(B=(0, 0.88, 0.02), Br=(0, 0.1, 0), C=(0.08, 0, 0), RP=(-0.15, -0.30, -0.28), RL=(0.15, -0.30, -0.28))),
             (2.15, delo(B=(0, 0.84, -0.12), S=(-0.15, 0, 0), C=(-0.12, 0, 0), H=(0.2, 0, 0),
                         RP=(-0.14, -0.20, -0.52), RL=(0.14, -0.20, -0.52))),
             (2.55, delo(B=(0.02, 0.87, 0.08), Br=(0, -0.3, 0), C=(0.04, -0.2, 0), H=(0.1, 0.4, 0),
                         RP=(-0.03, -0.30, -0.10), RL=(0.24, -0.28, -0.40))),
             (2.90, delo(B=(0, 0.82, -0.16), Br=(-0.1, 0.1, 0), S=(-0.2, 0.05, 0), C=(-0.15, 0.1, 0), H=(0.25, -0.2, 0),
                         RP=(-0.14, -0.22, -0.52), RL=(0.16, -0.26, -0.56))),
             (3.25, delo(B=(0.02, 0.87, 0.08), Br=(0, -0.3, 0), C=(0.04, -0.2, 0), H=(0.1, 0.4, 0),
                         RP=(-0.03, -0.30, -0.10), RL=(0.24, -0.28, -0.40))),
             (3.60, delo(B=(0, 0.81, -0.18), Br=(-0.1, 0.1, 0), S=(-0.22, 0.05, 0), C=(-0.16, 0.1, 0), H=(0.28, -0.2, 0),
                         RP=(-0.14, -0.22, -0.53), RL=(0.16, -0.26, -0.57))),
             (4.40, D0)]

ZASAH = [(0.0, poza()),
         (0.10, poza(B=(0.02, 0.89, 0.09), Br=(0.10, 0.12, 0), S=(0.18, 0.10, 0.05), C=(0.22, 0.15, 0.06), H=(0.35, 0.2, 0.15),
                     RP=(0.24, -0.38, -0.22), RL=(-0.30, -0.30, -0.14), NP=(0.14, 0.07, 0.22), FP=(-0.2,))),
         (0.28, poza(B=(0.01, 0.86, 0.11), S=(-0.10, 0.03, 0), C=(-0.08, 0.05, 0), H=(-0.15, 0.05, 0.05),
                     RP=(0.12, -0.45, -0.20), RL=(-0.08, -0.35, -0.24), NP=(0.14, 0.07, 0.24))),
         (0.60, poza())]

LEH = dict(Br=(1.50, 0, 0), EP=(1, 0, 0.3), EL=(-1, 0, 0.3))
SMRT = [(0.0, poza()),
        (0.16, poza(B=(0.02, 0.90, 0.10), Br=(0.14, 0.2, 0), C=(0.30, 0.2, 0.08), H=(0.45, 0.2, 0.2),
                    RP=(0.28, -0.20, -0.18), RL=(-0.34, -0.16, -0.10), NP=(0.15, 0.07, 0.20))),
        (0.48, poza(B=(0.03, 0.62, 0.10), Br=(0.05, 0.25, 0.06), S=(-0.20, 0.1, 0), C=(-0.18, 0.1, 0.1), H=(-0.30, 0, 0.2),
                    RP=(0.14, -0.55, -0.05), RL=(-0.10, -0.55, -0.12), NP=(0.18, 0.08, 0.20), NL=(-0.17, 0.07, -0.12))),
        (0.80, poza(B=(0.04, 0.40, 0.26), Br=(0.75, 0.2, 0.05), S=(0.06, 0, 0), C=(0.06, 0, 0.05), H=(-0.30, -0.1, 0.1),
                    RP=(0.34, -0.36, -0.20), RL=(-0.36, -0.30, -0.18), NP=(0.19, 0.07, -0.12), NL=(-0.18, 0.07, -0.30),
                    FP=(0.2,), FL=(0.2,))),
        (1.12, poza(B=(0.04, 0.150, 0.38), S=(0.02, 0, 0), H=(0.12, -0.3, 0.12), RP=(0.46, -0.30, 0.06), RL=(-0.50, -0.18, 0.05),
                    NP=(0.20, 0.10, -0.40), NL=(-0.17, 0.08, -0.46), FP=(1.0,), FL=(0.8,), **LEH)),
        (1.28, poza(B=(0.04, 0.178, 0.39), S=(0.0, 0, 0), H=(-0.12, -0.45, 0.15), RP=(0.47, -0.30, 0.02), RL=(-0.52, -0.16, 0.02),
                    NP=(0.20, 0.11, -0.42), NL=(-0.17, 0.09, -0.47), FP=(1.1,), FL=(0.9,), **LEH)),
        (1.55, poza(B=(0.04, 0.140, 0.39), H=(0.0, -0.60, 0.18), RP=(0.48, -0.31, 0.07), RL=(-0.53, -0.17, 0.07),
                    NP=(0.22, 0.09, -0.42), NL=(-0.18, 0.08, -0.47), FP=(1.15,), FL=(0.9,), **LEH))]


def sedenie(f):
    a = 2 * PI * f
    d = math.sin(2 * a)
    return poza(B=(0, 0.530 + 0.002 * d, 0.06), Br=(0.06, 0, 0), S=(-0.14 + 0.01 * d, 0, 0), C=(-0.12 + 0.02 * d, 0.04 * math.sin(a), 0),
                H=(0.14 + 0.04 * math.sin(a + 1), 0.28 * math.sin(a), 0.02),
                RP=(-0.07, -0.40 + 0.006 * d, -0.30), RL=(0.07, -0.40 + 0.006 * d, -0.30), EP=(1, -0.4, 0.6), EL=(-1, -0.4, 0.6),
                NP=(0.17, 0.07, -0.38), NL=(-0.17, 0.07, -0.44))


def spanok(f):
    d = math.sin(2 * PI * f)
    return poza(B=(0, 0.135, 0.36), S=(0.015 * d, 0, 0), C=(0.02 * d, 0, 0), H=(-0.10, 0.45, 0.06),
                RP=(-0.10, -0.40 + 0.01 * d, -0.19 - 0.012 * d), RL=(-0.20, -0.52, -0.03),
                NP=(0.16, 0.09, -0.44), NL=(-0.10, 0.10, -0.30), FP=(1.1,), FL=(0.6,), **LEH)


def praca_poza(**z):
    d = dict(B=(0, 0.80, 0.06), Br=(-0.18, 0, 0), NL=(-0.17, 0.07, -0.22), NP=(0.18, 0.07, 0.16),
             RL=(0.10, -0.46, -0.34), EL=(-1, -0.3, 0.3), EP=(1, -0.3, 0.5), ZPv=(1,))
    d.update(z)
    return poza(**d)


UDER = praca_poza(S=(-0.28, 0.03, 0), C=(-0.20, 0.05, 0), H=(0.10, -0.05, 0), RP=(-0.08, -0.42, -0.38), ZP=(-0.25, -0.35, -0.9))
NAHOR = praca_poza(S=(-0.14, -0.08, 0), C=(-0.04, -0.20, 0), H=(0.0, 0.2, 0), RP=(0.14, -0.02, -0.28), ZP=(0.05, 0.9, -0.1))
PRACA = [(0.0, UDER), (0.18, praca_poza(S=(-0.24, 0.02, 0), C=(-0.17, 0.03, 0), H=(0.1, 0, 0), RP=(-0.05, -0.34, -0.38), ZP=(-0.2, 0.0, -1))),
         (0.62, NAHOR), (0.82, NAHOR), (1.0, UDER), (1.14, praca_poza(S=(-0.27, 0.03, 0), C=(-0.19, 0.05, 0), H=(0.1, 0, 0),
                                                                        RP=(-0.08, -0.40, -0.38), ZP=(-0.24, -0.28, -0.93))),
         (1.45, UDER)]


def mavaj(x, kyv):
    return poza(B=(-0.02, 0.928, 0), Br=(0, 0, -0.03), C=(0.03, -0.05, 0.05 + 0.03 * kyv), H=(0.05, 0.02, -0.08),
                RP=(x, 0.34 - 0.03 * abs(kyv), -0.20), EP=(1, -0.7, 0.2), ZP=(kyv, 0.9, -0.2), ZPv=(0.7,),
                RL=(-0.09, -0.57, -0.03))


MAVNUTIE = [(0.0, poza()), (0.42, mavaj(0.22, 0)), (0.66, mavaj(0.34, 0.5)), (0.92, mavaj(0.08, -0.45)), (1.18, mavaj(0.34, 0.5)),
            (1.44, mavaj(0.08, -0.45)), (1.70, mavaj(0.24, 0.1)), (2.30, poza())]

UKAZ = poza(B=(0, 0.92, -0.03), Br=(0, 0.14, 0), C=(-0.04, 0.16, 0), H=(0.03, -0.26, 0), RP=(0.12, 0.02, -0.59),
            EP=(0.6, -1, 0), ZP=(0.30, -0.2, -0.93), ZPv=(0.8,), RL=(-0.12, -0.48, 0.04), NP=(0.14, 0.07, -0.14))
UKAZANIE = [(0.0, poza()), (0.20, poza(RP=(0.12, -0.36, -0.30), H=(0.0, -0.1, 0), NP=(0.135, 0.12, -0.08))), (0.55, UKAZ),
            (0.80, dict(UKAZ, RP=(0.12, -0.03, -0.585))), (1.05, UKAZ), (1.55, UKAZ), (2.20, poza())]

R0 = poza(RP=(-0.01, -0.46, -0.22), RL=(0.04, -0.50, -0.14), H=(0, 0, 0))
ROZHOVOR = [(0.0, R0),
            (0.55, poza(C=(0.02, 0.10, 0), H=(-0.10, -0.08, 0.06), RP=(0.14, -0.26, -0.38), EP=(1, -0.8, 0.3), RL=(0.02, -0.50, -0.14))),
            (0.95, poza(C=(-0.04, 0.08, 0), H=(0.12, -0.05, 0.02), RP=(0.12, -0.32, -0.36), EP=(1, -0.8, 0.3), RL=(0.0, -0.48, -0.16))),
            (1.60, poza(B=(0.025, 0.928, 0), Br=(0, 0, 0.03), H=(-0.04, 0.12, -0.08), RP=(-0.06, -0.40, -0.24))),
            (2.30, poza(B=(0.01, 0.928, 0), C=(0.03, -0.12, 0), H=(0.0, 0.12, 0.05), RP=(0.10, -0.30, -0.34), RL=(-0.12, -0.30, -0.34),
                        EP=(1, -0.8, 0.3), EL=(-1, -0.8, 0.3))),
            (2.75, poza(C=(-0.05, -0.04, 0), H=(0.14, 0.03, 0), RP=(0.08, -0.36, -0.32), RL=(-0.10, -0.36, -0.32),
                        EP=(1, -0.8, 0.3), EL=(-1, -0.8, 0.3))),
            (3.60, R0)]


def poplach(f):
    a = 2 * PI * f
    s, c = math.sin(a), math.cos(a)
    sk = abs(math.sin(a))
    return poza(B=(0.04 * s, 0.875 + 0.04 * sk, 0), Br=(0, 0.22 * c, 0.03 * s), S=(0.03, 0.05 * c, 0), C=(0.10, 0.16 * c, -0.06 * s),
                H=(0.22 + 0.08 * sk, 0.20 * c, 0),
                RP=(0.18 + 0.16 * s, 0.38 - 0.10 * abs(s), -0.14 - 0.08 * c), EP=(1, -0.5, 0.2), ZP=(0.5 * s, 0.9, -0.3), ZPv=(0.8,),
                RL=(-0.20 + 0.14 * s, 0.30 + 0.14 * c, -0.22), EL=(-1, -0.6, 0.2),
                NP=(0.17, 0.07, 0.06), NL=(-0.17, 0.07, -0.08))


# meno: (dlzka s, funkcia, smer zbrane, cas zasahu/vystrelu alebo None)
KLIPY = {
    'stoj': (6.0, cyklus(stoj, 6.0), SABLA),
    'chodza': (0.94, cyklus(chodza, 0.94), SABLA),
    'beh': (0.62, cyklus(beh, 0.62), SABLA),
    'plizenie': (1.30, cyklus(plizenie, 1.30), SABLA),
    'strehu': (2.2, cyklus(strehu, 2.2), SABLA),
    'sek_1': (1.05, kluce(SEK_1), SABLA),
    'sek_2': (1.15, kluce(SEK_2), SABLA),
    'vystrel': (1.60, kluce(VYSTREL), HLAVEN),
    'vystrel_musketa': (2.10, kluce(VYSTREL_MUSKETA), HLAVEN),
    'nabijanie_dela': (4.40, kluce(NABIJANIE, True), HLAVEN),
    'zasah': (0.60, kluce(ZASAH), SABLA),
    'smrt': (1.55, kluce(SMRT), SABLA),
    'sedenie': (6.0, cyklus(sedenie, 6.0), SABLA),
    'spanok': (4.5, cyklus(spanok, 4.5), SABLA),
    'praca': (1.45, kluce(PRACA, True), SABLA),
    'mavnutie': (2.30, kluce(MAVNUTIE), SABLA),
    'ukazanie': (2.20, kluce(UKAZANIE), SABLA),
    'rozhovor': (3.60, kluce(ROZHOVOR, True), SABLA),
    'poplach': (1.20, cyklus(poplach, 1.20), SABLA),
}


def zapis(kostra):
    sc = bpy.context.scene
    sc.render.fps = FPS
    for pb in kostra.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    ad = kostra.animation_data_create()
    for meno, (dlzka, f, zdir) in KLIPY.items():
        akcia = bpy.data.actions.new(meno)
        ad.action = akcia
        n = max(2, round(dlzka * FPS))
        minule = {}
        for i in range(n + 1):
            r, B = vypocitaj(f(dlzka * i / n), zdir)
            for kost, q in r.items():
                if kost.startswith('drziak') or kost == 'koren':
                    continue
                if kost in minule:
                    q.make_compatible(minule[kost])             # aby kost neskocila "druhou stranou"
                minule[kost] = q
                pb = kostra.pose.bones[kost]
                pb.rotation_quaternion = q
                pb.keyframe_insert('rotation_quaternion', frame=i)
            pb = kostra.pose.bones['boky']
            pb.location = B - Vector(KOSTI['boky'][0])
            pb.keyframe_insert('location', frame=i)
        ad.action = None
        stopa = ad.nla_tracks.new()
        stopa.name = meno
        stopa.strips.new(meno, 0, akcia)
        stopa.mute = True
    for pb in kostra.pose.bones:
        pb.rotation_quaternion = Quaternion()
        pb.location = (0, 0, 0)
