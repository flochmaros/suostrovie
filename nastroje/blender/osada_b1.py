# Budovy osady 1: bateria, vezicka, molo, zeriav, studna
import math
from osada_pomoc import *
from osada_prvky import *
import osada_prvky as PV
from osada_stavba import *


def diera(u, v0, sirka, vyska):
    return Otvor(u, v0, sirka, vyska, 'diera')


# ====================================================== 1. BATERIA
def bateria(b):
    W, D, HZ = 18.0, 10.0, 2.2
    with bez_kolizii():
        obvod(W, D, 0.0, 1.0, kamen=True, v_od=-HZ, hrube=True, vnutri=False)
    box(V((0, -HZ / 2 - 0.1, 0)), (W - 0.2, HZ - 0.2, D - 0.2), MALTA)
    kolizia(V((0, -HZ / 2, 0)), (W, HZ, D))
    dlazba(W - 0.4, D - 0.4, 0.0, kolider=False)
    # parapet 1.2 m s 4 strielnami na +z a otvorom pre schody na +x
    otv = {'+z': [diera(u, 0.55, 1.5, 0.65) for u in (-6, -2, 2, 6)], '+x': [diera(-2.5, 0.0, 1.6, 1.2)]}
    with bez_kolizii():
        pass
    obvod(W, D, 1.2, 0.6, otv, kamen=True)
    # vrchna krycia platna parapetu
    with bez_kolizii():
        for (x, z, sx, sz) in ((0, D / 2 - 0.3, W, 0.72), (0, -D / 2 + 0.3, W, 0.72), (-W / 2 + 0.3, 0, 0.72, D - 1.2), (W / 2 - 0.3, 0, 0.72, D - 1.2)):
            box(V((x, 1.23, z)), (sx, 0.07, sz), KAMENE[1], bev=0.02, k=0.08)
    # schody dole k vode (+x), kamenne
    schody(W / 2 + 2.9, 2.5, -HZ, '-x', 10, 1.6, 0.0, hlbka=0.3, kamenne=True, zabradlie=False, id='bateria_schody')
    for sg in (-1, 1):
        box(V((W / 2 + 1.4, -HZ / 2 + 0.4, 2.5 + sg * 0.95)), (3.1, HZ + 0.8, 0.3), kamen_col, bev=0.04)
    # kryt pre obsluhu (7 x 3.6), dvere na +z, plachta ako prístrešok
    kx, kz = -5.2, -D / 2 + 0.6 + 1.9
    with kadr((kx, 0, kz)):
        obvod(7.0, 3.8, 2.7, 0.5, {'+z': [dvere(-1.6, 1.3, 2.25, zamok=False), strielna(1.6, 1.1)], '-x': [strielna(0, 1.1)]}, kamen=True)
        rohy(7.0, 3.8, 0.0, 2.7, 0.5)
        jednoskl(7.0, 3.8, 2.7, 3.35, '+z', presah=0.5, farba=SINDEL)
        box(V((0, 2.71, 0)), (6.0, 0.08, 2.8), DREVO2)       # strop zvnutra
    # plachta na dvoch sťažniach pred krytom
    for x in (kx - 3.0, kx + 3.0):
        valec((x, 0, 1.55 + kz), (x, 2.75, 1.55 + kz), 0.07, DREVO2, 0.05, 7)
        box(V((x, 2.75, 1.55 + kz)), (0.2, 0.06, 0.2), ZELEZO2)
    plachta([(kx - 3.0, 3.1, kz + 1.95), (kx + 3.0, 3.1, kz + 1.95), (kx + 3.0, 2.7, kz + 3.15), (kx - 3.0, 2.7, kz + 3.15)], PLATNO, 0.15)
    if not S.lod:
        lano((kx - 3.0, 2.7, kz + 3.15), (kx - 4.2, 0.25, kz + 4.4), 0.02, 0.1)
        lano((kx + 3.0, 2.7, kz + 3.15), (kx + 4.2, 0.25, kz + 4.4), 0.02, 0.1)
        for x in (kx - 4.2, kx + 4.2):
            box(V((x, 0.12, kz + 4.4)), (0.25, 0.24, 0.25), KAMENE[1], bev=0.04)
    # lampas, vlajkova tyc, poklopy
    lampas(W / 2 - 0.6, 1.23, D / 2 - 0.3)
    lampas(-W / 2 + 0.6, 1.23, D / 2 - 0.3)
    if not S.lod:
        valec((W / 2 - 1.2, 0, -D / 2 + 1.0), (W / 2 - 1.2, 5.5, -D / 2 + 1.0), 0.07, DREVO2, 0.045, 7)
        plocha([V((W / 2 - 1.25, 5.3, -D / 2 + 1.0)), V((W / 2 - 1.25, 4.5, -D / 2 + 1.0)), V((W / 2 - 2.4, 4.9, -D / 2 + 1.0))], CERVENA, oba=True)
        # drevene zaplaty parapetu (doska z vraku) a kotvy
        for x in (-8.0, 4.0):
            box(V((x, 0.62, D / 2 - 0.02)), (1.2, 1.2, 0.12), drevo_col(PLAVNE, 0.15, 0.3))
            for i in range(5):
                box(V((x - 0.5 + i * 0.25, 0.62, D / 2 + 0.05)), (0.03, 1.1, 0.02), DREVO2)
        kolesa = [(-4.0, 0.0), (0.0, 0.0), (4.0, 0.0)]
        for (cx, cz) in kolesa:                          # kolajnice pre delove lafety
            pass
    return {"rozmer": [W, D, 3.4], "podlahy": {"paluba": 0.0, "zem": -HZ}, "poznamka": "plosina 18x10, parapet 1.2 m, +z = strana k vjazdu; dno steny -2.2 m"}


# ====================================================== 2. VEZICKA
def vezicka(b):
    W = D = 5.0
    t = 0.6
    HP1, HP2 = 4.2, 8.4
    zaklad_obvod(W, D, t, 1.8)
    sv = {'+z': [dvere(0.0, 1.3, 2.25, zamok=False)],
          '-x': [strielna(0, 1.4)], '+x': [strielna(0, 1.4)]}
    # hornejsie patro a hornina: strielnice
    obvod(W, D, HP2, t, sv, kamen=True)
    # tvar: na prvom poschodi okna
    with bez_kolizii():
        for nm, uu in (('+z', 1.4), ('-z', 0.0)):
            n, th = STR[nm]
            with kadr((0, HP1, n[1] * D / 2), th):
                pass
    rohy(W, D, 0.0, HP2, t, vynech=0.4)
    dlazba(W - 2 * t, D - 2 * t, 0.0, hrub=0.3)
    # poschodia (drevene podlahy s otvorom pre rebrik), rebrik pri zadnej stene
    ox = (-0.4, 0.4, -D / 2 + t, -D / 2 + t + 0.65)
    podlaha(HP1, W - 2 * t + 0.1, D - 2 * t + 0.1, ox)
    podlaha(HP2, W - 2 * t + 0.1, D - 2 * t + 0.1, ox)
    rebrik(0.0, -D / 2 + t + 0.12, 0.0, HP1 + 1.0, 'z')
    rebrik(0.0, -D / 2 + t + 0.12, HP1, HP2 + 1.0, 'z')
    # strielnice na poschodiach + okno
    # hornarska plosina: parapet + lampasova strieska
    for y in (HP2,):
        for nm in ('+z', '-z', '+x', '-x'):
            n, th = STR[nm]
            L = D if nm in ('+z', '-z') else D - 0.6
            with kadr((n[0] * (W / 2 - 0.0) if nm in ('+x', '-x') else 0.0, y, n[1] * (D / 2) if nm in ('+z', '-z') else 0.0), th):
                kamen_stena(W if nm in ('+z', '-z') else D - 0.6, 1.0, 0.35, [], True)
    for sx in (-1, 1):
        for sz in (-1, 1):
            valec((sx * (W / 2 - 0.35), HP2 + 0.0, sz * (D / 2 - 0.35)), (sx * (W / 2 - 0.35), HP2 + 2.3, sz * (D / 2 - 0.35)), 0.1, DREVO2, 0.09, 6)
    box(V((0, HP2 + 2.35, 0)), (W - 0.5, 0.14, D - 0.5), DREVO2)
    gula_strecha_ihlan(W - 0.5, D - 0.5, HP2 + 2.4, 1.1, SINDEL, 0.3)
    lampas(0, HP2 + 0.0, 0, 0.5)
    if not S.lod:
        lano((W / 2 - 0.35, HP2 + 2.2, D / 2 - 0.35), (W / 2 + 0.2, HP2 + 0.3, D / 2 + 0.2), 0.02, 0.15)
        # drevena zaplata + plachta na vrchu (zvysok signalneho stlpa)
        valec((-1.2, HP2 + 0.0, -1.2), (-1.2, HP2 + 3.0, -1.2), 0.04, DREVO2, strany=5)
    # schod pri dverach
    box(V((0, -0.1, D / 2 + 0.45)), (1.8, 0.2, 0.9), KAMENE[2], bev=0.03)
    return {"rozmer": [W, D, 10.9], "podlahy": {"prizemie": 0.0, "poschodie": HP1, "plosina": HP2, "zem": -1.8}, "poznamka": "rebrik pri zadnej stene (x=0), otvor v podlahach"}


# ====================================================== 3. MOLO
def molo(b):
    QW, QD, H = 40.0, 8.0, 3.2
    # nabrezie
    with bez_kolizii():
        obvod(QW, QD, 0.0, 1.0, kamen=True, v_od=-H, hrube=False, vnutri=False, vynechaj=('-z',))
    box(V((0, -H / 2 - 0.1, 0)), (QW - 0.2, H - 0.2, QD - 0.2), MALTA)
    kolizia(V((0, -H / 2, 0)), (QW, H, QD))
    dlazba(QW - 0.4, QD - 0.4, 0.0, kolider=False, hrub=0.2)
    # obruba hrany
    if not S.lod:
        for i in range(int(QW / 2.4)):
            x = -QW / 2 + 1.2 + i * 2.4
            box(V((x, 0.07, QD / 2 - 0.18)), (2.36, 0.18, 0.36), kamen_col, bev=0.04)
    # pachole, kruhy
    for x in (-17, -8, 0, 8, 17):
        sud_pachol(x, QD / 2 - 0.7)
    # drevene mola (2 x 25 x 3)
    for px in (-12.0, 12.0):
        _pier(px, QD / 2, 25.0, 3.0)
    # stupne zo skaly dole k vode uprostred
    schody(QD / 2 - 0.0, 0.0, -H + 0.4, '+z', 6, 1.6, -0.2, hlbka=0.28, kamenne=True, zabradlie=False, id='molo_schody') if False else None
    # sklad sieti / okraj
    return {"rozmer": [QW, QD + 25, H], "podlahy": {"nabrezie": 0.0, "dno": -H}, "poznamka": "nabrezie z=-4..4, mola x=-12 a x=12, z=4..29; voda na +z strane"}


def sud_pachol(x, z):
    valec((x, 0.0, z), (x, 0.55, z), 0.17, ZELEZO2, 0.14, 7)
    box(V((x, 0.58, z)), (0.45, 0.12, 0.2), ZELEZO2, bev=0.03)
    if not S.lod:
        kruh((x, 0.25, z + 0.18), (0, 0, 1), 0.12, 0.02, ZELEZO, 8)


def _pier(px, z0, dl, sir):
    with kadr((px, 0, z0)):
        # prvky: paluba z dosiek, traverzy, piloty
        n = int(dl / 4.0)
        for i in range(n + 1):
            z = i * dl / n + 0.3
            for sx in (-1, 1):
                valec((sx * (sir / 2 - 0.1), 0.4, z), (sx * (sir / 2 - 0.1), -3.6, z), 0.2, drevo_col(DREVO2, 0.2, 0.3) if False else DREVO2, 0.17, 7)
            box(V((0, -0.22, z)), (sir + 0.1, 0.2, 0.2), DREVO2, bev=0.02)
            if i < n and not S.lod:
                for sx in (-1, 1):                                   # krizove vzpery
                    box(V((sx * (sir / 2 - 0.1), -1.4, z + dl / n / 2)), (0.1, 0.12, math.hypot(dl / n, 1.4)), DREVO2, rot=(math.atan2(1.4, dl / n), 0, 0))
        for sx in (-1, 1):
            box(V((sx * (sir / 2 - 0.1), -0.22, dl / 2 + 0.3)), (0.2, 0.25, dl), DREVO2, k=0.08)
        box(V((0, -0.05, dl / 2 + 0.3)), (sir, 0.16, dl), DREVO2, k=0.08)
        kolizia(V((0, -0.1, dl / 2 + 0.3)), (sir, 0.2, dl))
        if not S.lod:
            m = int(dl / 0.5)
            for j in range(m):
                z = 0.3 + (j + 0.5) * dl / m
                box(V((R(-0.01, 0.01), 0.03, z)), (sir - R(0, 0.06), 0.08, dl / m - 0.014), drevo_col(DREVO3, 0.14, R(0, 0.35)))
        for z in (dl * 0.3, dl * 0.65, dl + 0.1):
            for sx in (-1, 1):
                if not S.lod:
                    box(V((sx * (sir / 2 - 0.12), 0.35, z)), (0.18, 0.7, 0.18), DREVO2)
        for sx in (-1, 1):
            if not S.lod:
                box(V((sx * (sir / 2 - 0.12), 0.7, dl / 2 + 0.3)), (0.1, 0.1, dl * 0.98), DREVO2)
        lampas(0, 0.7, dl + 0.2)


# ====================================================== 4. ZERIAV
def zeriav(b):
    # kamenna podstava + drevny stlp 8 m
    with kadr((0, 0, 0)):
        for i in range(6):                                           # sesthranna podstava z kamenov
            a = i * math.tau / 6
            box(V((math.sin(a) * 1.05, 0.2, math.cos(a) * 1.05)), (1.1, 0.8, 0.8), kamen_col, ry=a, bev=0.04)
        box(V((0, 0.15, 0)), (1.7, 0.7, 1.7), MALTA)
        kolizia(V((0, 0.2, 0)), (2.6, 0.8, 2.6))
        rur([(0, 0.6, 0), (0, 3.5, 0), (0, 8.0, 0)], [0.34, 0.27, 0.21], drevo_col(DREVO3, 0.1, 0.3), 9)
        kolizia(V((0, 4.0, 0)), (0.6, 8.0, 0.6))
        for y in (1.2, 2.8, 4.6, 6.4):
            kruh((0, y, 0), (0, 1, 0), 0.3 - y * 0.008, 0.025, ZELEZO2, 12)
        for k in range(4):                                           # vzpery od pat stlpa
            a = k * math.pi / 2 + math.pi / 4
            rur([(math.sin(a) * 1.2, 0.5, math.cos(a) * 1.2), (math.sin(a) * 0.6, 2.2, math.cos(a) * 0.6), (math.sin(a) * 0.25, 3.3, math.cos(a) * 0.25)], [0.09] * 3, DREVO2, 5)
        # rumpal: valec s kurblami + lano
        for sx in (-1, 1):
            box(V((sx * 0.9, 1.2, 1.3)), (0.14, 1.2, 0.14), DREVO2)
            box(V((sx * 0.9, 0.9, 1.3)), (0.14, 0.14, 1.2), DREVO2)
        valec((-0.95, 1.3, 1.3), (0.95, 1.3, 1.3), 0.26, DREVO3, strany=10)
        for sx in (-1, 1):
            valec((sx * 1.05, 1.3, 1.3), (sx * 1.3, 1.3, 1.3), 0.03, ZELEZO2, strany=5)
            box(V((sx * 1.3, 1.62, 1.3)), (0.05, 0.62, 0.05), ZELEZO2)
            box(V((sx * 1.3, 1.9, 1.3)), (0.05, 0.05, 0.3), DREVO2)
        lano((0.0, 1.55, 1.3), (0.0, 7.7, 0.28), 0.03, 0.0)
        box(V((0, 8.05, 0)), (0.7, 0.14, 0.7), ZELEZO2, bev=0.03)                     # klobuk
        box(V((0, 7.7, 0)), (0.5, 0.35, 0.5), ZELEZO2)
    # rameno (otacna cast) s pivotom v hornej casti stlpa
    if not S.lod:
        r = Cast('zeriav_rameno', (0, 8.0, 0), b)
        with v_casti(r):
            _rameno(True)
        # bremeno: debna na lane, pivot na konci ramena
        br = Cast('zeriav_bremeno', (0, -0.55, 6.8), r)
        with v_casti(br):
            lano((0, 0, 0), (0, -4.4, 0), 0.03, 0.0)
            valec((0.0, -4.4, 0), (0.0, -4.7, 0), 0.07, ZELEZO2)
            kruh((0, -4.78, 0), (1, 0, 0), 0.13, 0.025, ZELEZO2, 10)
            # debna s mriezou
            box(V((0, -5.45, 0)), (1.0, 0.9, 1.0), drevo_col(DREVO3, 0.15, 0.2), bev=0.02)
            for sx in (-1, 1):
                for sz in (-1, 1):
                    box(V((sx * 0.5, -5.45, sz * 0.5)), (0.1, 0.96, 0.1), DREVO2)
            for y in (-5.15, -5.75):
                box(V((0, y, 0)), (1.04, 0.08, 1.04), DREVO2)
            for a in range(4):
                lano((0, -4.8, 0), (math.cos(a * math.pi / 2) * 0.45, -5.0, math.sin(a * math.pi / 2) * 0.45), 0.015, 0.0, n=2)
        PV.POHYBLIVE.extend(['zeriav_rameno', 'zeriav_bremeno'])
    else:
        with kadr((0, 8.0, 0)):
            _rameno(False)
    return {"rozmer": [2.6, 2.6, 8.3], "podlahy": {"zem": 0.0},
            "zeriav": {"rameno": "zeriav_rameno", "pivot": [0, 8.0, 0], "os": "y", "dosah": 6.8, "bremeno": "zeriav_bremeno",
                       "bremeno_pivot_lok": [0, -0.55, 6.8], "dlzka_lana": 4.4, "poznamka": "rameno sa otaca okolo y; bremeno je dieta ramena, pustit = oddelit a nechat padat"}}


def _rameno(bez_lod):
    # nosnik: dlzka 7 dopredu (z+), 1.5 dozadu (protizavazie)
    box(V((0, -0.2, 2.8)), (0.34, 0.42, 8.6), drevo_col(DREVO3, 0.1, 0.25), bev=0.03)
    box(V((0, -0.2, -1.5)), (0.55, 0.55, 0.8), drevo_col(DREVO2, 0.1, 0.0), bev=0.03)     # protizavazie
    rur([(0, 0.0, -1.5), (0, 0.0, -1.8)], [0.2, 0.2], ZELEZO2, 7)
    # vzpera od stlpa k lane
    rur([(0, 0.2, 0.0), (0, 1.6, 2.0), (0, 0.15, 6.2)], [0.07, 0.07, 0.07], DREVO2, 5)
    rur([(0, 0.35, 0.0), (0, 1.3, 1.0), (0, 1.6, 2.0)], [0.07, 0.07, 0.07], DREVO2, 5)
    for z in (0.7, 2.4, 4.2, 6.0):
        box(V((0, -0.2, z)), (0.4, 0.46, 0.08), ZELEZO2)
    # kladka na konci
    kruh((0, -0.5, 6.8), (1, 0, 0), 0.2, 0.04, ZELEZO2, 10)
    box(V((0, -0.2, 6.8)), (0.4, 0.14, 0.4), ZELEZO2, bev=0.02)
    lano((0, -0.55, 6.8), (0, -0.55, 0.28), 0.03, 0.0)


# ====================================================== 6. STUDNA
def studna(b):
    # dlazba 9x9 s kruhom, studna v strede
    with bez_kolizii():
        box(V((0, -0.1, 0)), (9.0, 0.18, 9.0), MALTA)
    if not S.lod:
        for i in range(int(9 / 0.9)):
            for j in range(int(9 / 0.9)):
                if math.hypot(i - 4.5 + 0.5, j - 4.5 + 0.5) < 4.7:
                    box(V((-4 + i * 0.9, 0.0 + R(-0.005, 0.01), -4 + j * 0.9)), (0.86, 0.06, 0.86), kamen_col, bev=0.01)
    kolizia(V((0, -0.05, 0)), (9, 0.2, 9))
    # prstenec studne
    n = 12
    for i in range(n):
        a = i * math.tau / n
        for lv in range(3):
            aa = a + (lv % 2) * math.tau / n / 2
            box(V((math.sin(aa) * 1.15, 0.2 + lv * 0.33, math.cos(aa) * 1.15)), (0.95, 0.34, 0.5), kamen_col, ry=aa, bev=0.04)
    kolizia(V((0, 0.5, 0)), (2.7, 1.0, 2.7))
    # vnutro: tma
    box(V((0, 0.01, 0)), (1.5, 0.05, 1.5), SMOLA)
    # drevena konstrukcia: dva stlpy, rumpal, strieska
    for sx in (-1, 1):
        box(V((sx * 1.55, 1.3, 0)), (0.2, 2.6, 0.2), DREVO2, bev=0.02)
        box(V((sx * 1.45, 2.2, 0)), (0.18, 0.18, 1.0), DREVO2, rot=(0, 0, 0))
    valec((-1.5, 1.9, 0), (1.5, 1.9, 0), 0.17, DREVO3, strany=9)
    box(V((1.75, 1.9, 0)), (0.5, 0.05, 0.05), ZELEZO2)
    box(V((1.95, 1.65, 0)), (0.05, 0.5, 0.05), ZELEZO2)
    box(V((1.95, 1.4, 0.15)), (0.04, 0.04, 0.3), DREVO2)
    lano((0.0, 1.9, 0.0), (0.0, 1.0, 0.0), 0.025, 0.0)
    valec((0, 1.0, 0), (0, 0.85, 0), 0.22, DREVO, 0.2, 8)
    # strieska
    jednoskl(3.6, 2.4, 2.6, 3.4, '+z', presah=0.4) if False else None
    sedlo(3.6, 2.2, 2.6, 0.9, 'x', 0.45, SINDEL) if True else None
    if not S.lod:
        valec((0, 0.7, 0.75), (0, 0.9, 0.75), 0.12, DREVO, strany=8)           # vedro vedla
        for i in range(6):                                                      # laná okolo
            pass
    return {"rozmer": [9, 9, 3.4], "podlahy": {"zem": 0.0}, "poznamka": "studna v strede dlazby 9x9; rumpal medzi dvoma stlpmi na osi x"}


BUDOVY = [('bateria', bateria, 11), ('vezicka', vezicka, 12), ('molo', molo, 13), ('zeriav', zeriav, 14), ('studna', studna, 16)]
