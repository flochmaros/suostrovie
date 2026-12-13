# Budovy osady 3: vazenie, sidlo, kasaren, prachar, pozorovatelna, pasericka_molo
import math
from osada_pomoc import *
from osada_prvky import *
import osada_prvky as PV
from osada_stavba import *


def diera(u, v0, sirka, vyska):
    return Otvor(u, v0, sirka, vyska, 'diera')


# ====================================================== 10. VAZENIE
def vazenie(b):
    W, D, H, t = 12.0, 8.0, 3.5, 0.6
    S.bs = 1.1
    zaklad_obvod(W, D, t, 1.2)
    otv = {'+z': [dvere(-3.5, 1.4, 2.3, zamok=True), okno(1.0, 1.2, 0.9, 0.9, mreza=True), okno(4.2, 1.2, 0.9, 0.9, mreza=True)],
           '-z': [strielna(u, 2.0) for u in (-4.05, -1.35, 1.35, 4.05)],
           '-x': [okno(1.0, 1.4, 0.8, 0.8, mreza=True)], '+x': [dvere(1.5, 1.3, 2.25, zamok=True, pant=-1)]}
    for o in otv['-z']:
        o.kw['mreza'] = True
    obvod(W, D, H, t, otv, kamen=True)
    rohy(W, D, 0.0, H, t, 0.5)
    dlazba(W - 2 * t, D - 2 * t, 0.0)
    zi = -0.3                                      # predna hrana ciel
    # prepazka: celu steny + mriezky
    for x in (-2.7, 0.0, 2.7):
        with kadr((x, 0, (zi - D / 2 + t) / 2 + 0.0), math.pi / 2):
            kamen_stena(abs(zi + D / 2 - t), H, 0.3, [], True, False)
        # nahrada: stena v rovine x; vonkajsia plocha smeruje +x
    # mriezky: pevne polia a dvierka
    lh = [-5.4, -2.7, 0.0, 2.7, 5.4]
    for i in range(4):
        xa, xb = lh[i], lh[i + 1]
        stred = (xa + xb) / 2
        dw = 1.1
        # pevna mriezka vedla dvierok
        _mreza_pole(xa + 0.15, xb - dw - 0.15 - 0.0, 0.0, H, zi) if False else None
        with kadr((0, 0, zi), 0):
            wo = [Otvor(stred - 0.2, 0.0, dw, 2.25, 'dvere', mreza=True, pant=1, meno='vazenie_mreza_%d' % (i + 1), zamok=True, von=True)]
            # stena z tyci: pevne casti sirky (xb-xa) okolo dvierok
            _mrezova_stena(xa, xb, 0.0, H, wo[0])
            kolizia(V(((xa + xb) / 2, 1.7, 0)), (0.0, 0.0, 0.0)) if False else None
            if True:
                dekor_mreza_dvere(wo[0])
    # lavica a okno strazneho: strop trámy
    for z in (-2.0, 0.5, 2.5):
        box(V((0, H - 0.2, z)), (W - 2 * t, 0.3, 0.3), DREVO2, bev=0.02)
    sedlo(W, D, H, 1.6, 'x', 0.5, SINDEL)
    komin(W / 2 - 1.2, 1.2, 0.0, H + 1.9, 1.0, 1.0)
    lampas(-5.0, 2.2, D / 2 + 0.1)
    lampas(-2.1, 2.2, D / 2 + 0.1)
    return {"rozmer": [W, D, H + 1.7], "podlahy": {"prizemie": 0.0},
            "poznamka": "4 cely vzadu (z<-0.3), mreze vazenie_mreza_1..4 otvarane dovonka k strazcovi (smer -x->+x cely 1..4), straz miestnost vpredu; dvere +z (x=-3.5) a +x zamknute"}


def _mrezova_stena(xa, xb, y0, y1, dv):
    """pole z tyci medzi xa..xb; dvierka (dv) vynechaju sirku (u-dw/2..u+dw/2)"""
    for (a, c) in ((xa + 0.05, dv.rect[0]), (dv.rect[1], xb - 0.05)):
        if c - a < 0.05:
            continue
        n = max(2, int((c - a) / 0.11))
        for i in range(n + 1):
            x = a + (c - a) * i / n
            box(V((x, (y0 + y1) / 2, 0)), (0.03, y1 - y0, 0.03), ZELEZO2)
        for y in (0.12, 1.2, y1 - 0.12):
            box(V((a + (c - a) / 2, y, 0)), (c - a, 0.06, 0.06), ZELEZO)
        kolizia(V((a + (c - a) / 2, (y0 + y1) / 2, 0)), (c - a, y1 - y0, 0.12))
    # nad dvierkami vypln
    box(V((dv.u, dv.h + (y1 - dv.h) / 2, 0)), (dv.w + 0.1, y1 - dv.h, 0.06), ZELEZO)
    for x in (dv.rect[0], dv.rect[1]):
        box(V((x, (y0 + dv.h) / 2, 0)), (0.07, dv.h, 0.07), ZELEZO)
    krido(dv, 0.0)


def dekor_mreza_dvere(dv):
    pass


def _mreza_pole(*a, **k):
    pass


# ====================================================== 11. KAPITANOVO SIDLO
def sidlo(b):
    W, D, H1, H2, t = 14.0, 10.0, 3.5, 3.1, 0.6
    S.bs = 2.0
    zaklad_obvod(W, D, t, 1.6)
    Ht = H1 + H2
    og = lambda u, v: okno(u, v, 1.0, 1.4)
    otv = {'+z': [dvere(0.0, 1.5, 2.4, zamok=False), og(-3.2, 1.0), og(3.2, 1.0), og(-5.5, 1.0), og(5.5, 1.0),
                  Otvor(0.0, H1 + 0.0, 1.4, 2.3, 'dvere', zamok=False), og(-3.2, H1 + 0.7), og(3.2, H1 + 0.7), og(-5.5, H1 + 0.7), og(5.5, H1 + 0.7)],
           '-z': [og(-3.0, 1.0), og(3.0, 1.0), og(-3.0, H1 + 0.7), og(3.0, H1 + 0.7)],
           '-x': [og(-1.5, 1.0), og(1.5, 1.0), og(0, H1 + 0.7)], '+x': [og(-1.5, 1.0), og(1.5, 1.0), og(0, H1 + 0.7)]}
    obvod(W, D, Ht, t, otv, kamen=True)
    rohy(W, D, 0.0, Ht, t, 0.5)
    # rimsa
    with bez_kolizii():
        box(V((0, H1, D / 2 + 0.04)), (W + 0.2, 0.18, 0.2), KAMENE[1], bev=0.04)
        box(V((0, H1, -D / 2 - 0.04)), (W + 0.2, 0.18, 0.2), KAMENE[1], bev=0.04)
        box(V((W / 2 + 0.04, H1, 0)), (0.2, 0.18, D + 0.2), KAMENE[1], bev=0.04)
        box(V((-W / 2 - 0.04, H1, 0)), (0.2, 0.18, D + 0.2), KAMENE[1], bev=0.04)
    dlazba(W - 2 * t, D - 2 * t, 0.0)
    # podlaha poschodia s otvorom na schody
    ox = (-W / 2 + t + 0.3 + 1.0, -W / 2 + t + 0.3 + 4.0, -D / 2 + t, -D / 2 + t + 1.5)
    podlaha(H1, W - 2 * t + 0.1, D - 2 * t + 0.1, ox)
    schody(-W / 2 + t + 0.3, -D / 2 + t + 0.75, 0.0, '+x', 14, 1.4, H1, hlbka=0.30, id='sidlo_schody')
    # balkon na +z na urovni poschodia
    with kadr((0, H1, D / 2)):
        box(V((0, -0.15, 1.1)), (9.0, 0.16, 2.2), DREVO2)
        kolizia(V((0, -0.1, 1.1)), (9.0, 0.2, 2.2))
        if not S.lod:
            for i in range(int(9.0 / 0.2)):
                box(V((-4.5 + 0.1 + i * 0.2, -0.04, 1.1)), (0.186, 0.06, 2.18), drevo_col(DREVO3, 0.14, 0.2))
            for i in range(int(9.0 / 0.25)):
                box(V((-4.4 + i * 0.25, 0.55, 2.15)), (0.05, 1.0, 0.05), DREVO3)
            for i in range(8):
                for sx in (-4.4, 4.4):
                    box(V((sx, 0.55, 0.35 + i * 0.25)), (0.05, 1.0, 0.05), DREVO3)
            box(V((0, 1.08, 2.15)), (9.0, 0.09, 0.12), DREVO2)
            for sx in (-4.45, 4.45):
                box(V((sx, 1.08, 1.1)), (0.12, 0.09, 2.2), DREVO2)
        for sx in (-4.2, -1.4, 1.4, 4.2):
            rur([(sx, -H1, 2.0), (sx, -H1 / 2, 2.0), (sx, -0.15, 2.0)], [0.15, 0.14, 0.13], DREVO2, 6)
            kolizia(V((sx, -H1 / 2, 2.0)), (0.3, H1, 0.3))
        for sx in (-3.0, 0.0, 3.0):                              # kamenne konzoly
            box(V((sx, -0.5, 0.15)), (0.3, 0.8, 0.5), kamen_col, bev=0.04)
    sedlo(W + 0.1, D + 0.1, Ht, 3.0, 'x', 0.6, TEHLA, hrubka=0.06, sivost=0.05, lat=0.36)
    komin(-W / 2 + 1.8, 0.0, 0.0, Ht + 3.4, 1.1, 1.6)
    komin(W / 2 - 1.8, 0.0, 0.0, Ht + 3.4, 1.1, 1.6)
    # stupne pred dvermi, portik
    for i in range(3):
        box(V((0, -0.17 + i * 0.0 - 0.0 + 0.0, D / 2 + 0.4 + (2 - i) * 0.0)), (0.01, 0.01, 0.01), DREVO2) if False else None
        box(V((0, -0.2 + (i * 0.0), D / 2 + 0.35 + (2 - i) * 0.35)), (3.2 - i * 0.4, 0.4 - i * 0.0, 0.7 - 0.0), KAMENE[2], bev=0.03) if False else None
    for i in range(3):
        box(V((0, -0.22 + 0.0 * i + i * 0.0, D / 2 + 0.3 + (2 - i) * 0.32)), (3.4 - i * 0.3, 0.24 + 0.0, 0.64 - 0.0), KAMENE[2], bev=0.03)
    kolizia(V((0, -0.1, D / 2 + 0.6)), (3.4, 0.24, 1.2))
    lampas(-1.5, 2.3, D / 2 + 0.1)
    lampas(1.5, 2.3, D / 2 + 0.1)
    if not S.lod:
        valec((0, Ht + 2.3, 0), (0, Ht + 5.2, 0), 0.05, DREVO2, 0.04, 6)
        plocha([V((0.05, Ht + 5.0, 0)), V((0.05, Ht + 4.1, 0)), V((1.6, Ht + 4.55, 0))], CERVENA, oba=True)
    return {"rozmer": [W, D, Ht + 3.4], "podlahy": {"prizemie": 0.0, "poschodie": H1},
            "poznamka": "hlavne dvere +z, balkon + dvere na balkon v poschodi; schody vzadu vlavo; dva komíny"}


# ====================================================== 12. KASAREN + ZBROJNICA
def kasaren(b):
    W, D, H, t = 16.0, 8.0, 3.4, 0.6
    S.bs = 1.2
    zaklad_obvod(W, D, t, 1.3)
    og = lambda u: okno(u, 1.2, 1.0, 1.2)
    otv = {'+z': [dvere(-4.0, 1.4, 2.3, zamok=False), og(-6.5), og(-1.2), og(1.5), strielna(5.8, 1.4, mreza=True)],
           '-z': [og(-5.0), og(-1.0), og(3.0), dvere(6.5, 1.3, 2.25, zamok=True)], '-x': [og(0)], '+x': [Otvor(0, 1.5, 0.34, 0.9, 'strielna', mreza=True)]}
    obvod(W, D, H, t, otv, kamen=True)
    rohy(W, D, 0.0, H, t, 0.4)
    dlazba(W - 2 * t, D - 2 * t, 0.0)
    # prepazka x = 4.4: zbrojnica za mrezou
    pz = [Otvor(-1.5, 0.0, 1.3, 2.3, 'dvere', mreza=True, zamok=True, pant=1), Otvor(1.6, 1.0, 2.2, 1.5, 'okno', mreza=True)]
    with kadr((4.4, 0, 0), math.pi / 2):
        kamen_stena(D - 2 * t, H, 0.4, pz, True, False)
    # strop z tramov, strecha
    for z in (-2.8, -0.9, 0.9, 2.8):
        box(V((0, H - 0.2, z)), (W - 2 * t, 0.3, 0.26), DREVO2, bev=0.02)
    sedlo(W, D, H, 2.0, 'x', 0.55, SINDEL)
    komin(-W / 2 + 2.0, -D / 2 + 1.2, 0.0, H + 2.5, 1.1, 1.1)
    lampas(-2.5, 2.4, D / 2 + 0.1)
    lampas(-5.5, 2.4, D / 2 + 0.1)
    # vonkajsia plachta nad ryšom a stojany (prístrešok pri dverach)
    for x in (-5.4, -2.6):
        rur([(x, 0, D / 2 + 1.7), (x, 1.5, D / 2 + 1.7), (x, 2.8, D / 2 + 1.7)], [0.07] * 3, DREVO2, 5)
    plachta([(-5.4, 3.1, D / 2 + 0.1), (-2.6, 3.1, D / 2 + 0.1), (-2.6, 2.7, D / 2 + 1.7), (-5.4, 2.7, D / 2 + 1.7)], PLATNO2, 0.1)
    return {"rozmer": [W, D, H + 2.1], "podlahy": {"prizemie": 0.0},
            "poznamka": "predne dvere +z (x=-4), zadne zamknute dvere -z (x=6.5) do zbrojnice; zbrojnica x=4.6..7.4 za mrezovou prepazkou x=4.4 s mrezovymi dvierkami"}


# ====================================================== 13. PRACHAREN
def prachar(b):
    W, D, H, t = 6.0, 5.0, 3.0, 1.0
    S.bs = 1.0
    zaklad_obvod(W, D, t, 1.2)
    otv = {'+z': [dvere(0.0, 1.3, 2.25, zamok=True, zelezne=True)], '-x': [diera(0.0, 2.0, 0.25, 0.25)], '+x': [diera(0.0, 2.0, 0.25, 0.25)], '-z': [diera(0.0, 2.0, 0.25, 0.25)]}
    obvod(W, D, H, t, otv, kamen=True)
    rohy(W, D, 0.0, H, t, 0.3)
    dlazba(W - 2 * t, D - 2 * t, 0.0)
    # zelezne pasy na dverach (nadpraznie z tazkej klenby)
    box(V((0, 2.55, D / 2 + 0.05)), (2.0, 0.3, 0.3), KAMENE[1], bev=0.05)
    for sx in (-1, 1):
        box(V((sx * 1.0, 1.2, D / 2 + 0.06)), (0.3, 2.4, 0.26), KAMENE[0], bev=0.04)
    sedlo(W, D, H, 1.3, 'x', 0.35, KAMENE[3], hrubka=0.2, sivost=0.0, lat=0.5)
    if not S.lod:
        valec((0, H + 1.2, 0), (0, H + 2.4, 0), 0.02, ZELEZO2, strany=5)
        box(V((0, H + 1.2, 0)), (0.25, 0.04, 0.04), ZELEZO2)
        # lampas je zakazany pri prachu: zelezny hak pre fakľu mimo budovy
        box(V((1.6, 2.0, D / 2 + 0.2)), (0.06, 0.06, 0.4), ZELEZO2)
    return {"rozmer": [W, D, H + 1.5], "podlahy": {"prizemie": 0.0},
            "poznamka": "zelezne zamknute dvere +z; steny 1 m; 3 vetracie otvory"}


# ====================================================== 14. POZOROVATELNA
def pozorovatelna(b):
    W = D = 4.0
    H1, H2 = 4.1, 8.2
    # skala pod vezou
    box(V((0, -1.6, 0)), (W + 1.4, 3.2, D + 1.4), MALTA)
    kolizia(V((0, -1.6, 0)), (W + 1.4, 3.2, D + 1.4))
    for i in range(9):
        a = i * math.tau / 9 + 0.2
        balvan((math.sin(a) * 3.0, -0.8 + R(-0.2, 0.3), math.cos(a) * 3.0), (2.2, 2.6 + R(0, 1.0), 2.2), kamen_col, 1, 0.3)
    # drevena veza
    for sx in (-1, 1):
        for sz in (-1, 1):
            rur([(sx * (W / 2 - 0.12), -0.2, sz * (D / 2 - 0.12)), (sx * (W / 2 - 0.12), H2 * 0.5, sz * (D / 2 - 0.12)), (sx * (W / 2 - 0.12), H2 + 3.1, sz * (D / 2 - 0.12))], [0.2, 0.18, 0.15], drevo_col(DREVO3, 0.1, 0.4), 8)
    otv = {'+z': [dvere(0.0, 1.3, 2.25, zamok=False), okno(1.4, 1.2, 0.5, 0.9, okenice=False), okno(-1.4, 1.2, 0.5, 0.9, okenice=False)],
           '-z': [okno(0, 1.4, 0.6, 0.8, okenice=False)], '-x': [okno(0, 1.4, 0.6, 0.8, okenice=False)], '+x': [okno(0, 1.4, 0.6, 0.8, okenice=False)]}
    obvod(W, D, H2, 0.12, otv, kamen=False, smer='v', sivost=0.3)
    # medzipatro: dvere/okna na 2. poschodi
    # diagonalne vzpery
    if not S.lod:
        for nm in ('+z', '-z', '+x', '-x'):
            n, th = STR[nm]
            cx = n[0] * (W / 2 + 0.03) if nm in ('+x', '-x') else 0.0
            cz = n[1] * (D / 2 + 0.03) if nm in ('+z', '-z') else 0.0
            with kadr((cx, 0, cz), th):
                for (y0, y1, sg) in ((0.3, H1 - 0.1, 1), (H1 + 0.1, H2 - 0.2, -1)):
                    ang = math.atan2(y1 - y0, W - 0.5)
                    box(V((0, (y0 + y1) / 2, 0.02)), (math.hypot(W - 0.5, y1 - y0), 0.14, 0.05), DREVO2, rot=(0, 0, sg * ang))
                for y in (H1, H2 - 0.1):
                    box(V((0, y, 0.03)), (W + 0.1, 0.18, 0.1), DREVO2)
    # podlahy + rebriky
    ox1 = (-0.4, 0.4, -D / 2 + 0.2, -D / 2 + 0.95)
    dlazba(W - 0.3, D - 0.3, 0.0, hrub=0.5)
    podlaha(H1, W, D, ox1)
    podlaha(H2, W + 0.6, D + 0.6, ox1)
    rebrik(0.0, -D / 2 + 0.55, 0.0, H1 + 1.0, 'z')
    rebrik(0.0, -D / 2 + 0.55, H1, H2 + 1.0, 'z')
    # horna plosina: zabradlie, stlpy, strecha, zvon
    P_ = W / 2 + 0.3
    for sx in (-1, 1):
        for sz in (-1, 1):
            pass
    if not S.lod:
        for i in range(int((2 * P_) / 0.22)):
            x = -P_ + 0.1 + i * 0.22
            for z in (-P_, P_):
                box(V((x, H2 + 0.55, z)), (0.045, 1.0, 0.045), DREVO3)
            for xx in (-P_, P_):
                box(V((xx, H2 + 0.55, x)), (0.045, 1.0, 0.045), DREVO3)
    for (a, c, sx_, sz_) in ((0, 1, 1, 0), (0, 1, 0, 1)):
        pass
    for z in (-P_, P_):
        box(V((0, H2 + 1.08, z)), (2 * P_, 0.08, 0.1), DREVO2)
        kolizia(V((0, H2 + 0.5, z)), (2 * P_, 1.0, 0.1))
    for x in (-P_, P_):
        box(V((x, H2 + 1.08, 0)), (0.1, 0.08, 2 * P_), DREVO2)
        kolizia(V((x, H2 + 0.5, 0)), (0.1, 1.0, 2 * P_))
    for sx in (-1, 1):
        for sz in (-1, 1):
            box(V((sx * P_, H2 + 1.55, sz * P_)), (0.14, 3.1, 0.14), DREVO2)
    box(V((0, H2 + 3.1, 0)), (2 * P_ + 0.2, 0.16, 0.16), DREVO2)
    box(V((0, H2 + 3.1, 0)), (0.16, 0.16, 2 * P_ + 0.2), DREVO2)
    gula_strecha_ihlan(2 * P_, 2 * P_, H2 + 3.15, 1.3, SINDEL, 0.5)
    # zvon
    box(V((0, H2 + 2.9, 0)), (1.2, 0.1, 0.1), ZELEZO2)
    rur([(0, H2 + 2.88, 0), (0, H2 + 2.6, 0)], [0.04, 0.04], ZELEZO2, 5)
    rur([(0, H2 + 2.6, 0), (0, H2 + 2.5, 0), (0, H2 + 2.1, 0), (0, H2 + 1.85, 0), (0, H2 + 1.8, 0)], [0.1, 0.3, 0.42, 0.52, 0.55], BRONZ, 12)
    # signalny kos na tyci na streche
    if not S.lod:
        valec((0, H2 + 4.4, 0), (0, H2 + 7.0, 0), 0.07, DREVO2, 0.05, 6)
        rur([(0.0, H2 + 6.3, 0), (0.0, H2 + 6.9, 0)], [0.28, 0.4], drevo_col(LANO, 0.1, 0.0), 8)
        rur([(0.0, H2 + 6.9, 0), (0.0, H2 + 6.95, 0)], [0.4, 0.38], DREVO2, 8)
        lano((0.0, H2 + 6.9, 0), (1.9, H2 + 3.2, 0.0), 0.015, 0.0, n=4)
        box(V((1.9, H2 + 3.1, 0.0)), (0.1, 0.2, 0.1), ZELEZO2)
    return {"rozmer": [W + 1.4, D + 1.4, H2 + 7.0], "podlahy": {"prizemie": 0.0, "poschodie": H1, "plosina": H2, "skala": -3.2},
            "poznamka": "rebriky pri zadnej stene (x=0); zvon na hornej plosine; signalny kos na tyci nad strechou"}


# ====================================================== 15. PASERACKA ZATOKA
def pasericka_molo(b):
    # skalna stena s kamennym oblukom tunela (+z = k moru)
    WW, HH, TT = 14.0, 6.5, 3.0
    AW, AH = 3.6, 2.6
    with kadr((0, 0, 0)):
        obvod_skaly(WW, HH, TT, AW, AH)
    # tunel dozadu
    LT = 7.0
    with kadr((0, 0, -TT)):
        for k in range(12):
            a = (k + 0.5) * math.pi / 12 + 0.0
            ca, sa = math.cos(a), math.sin(a)
            r0, r1 = AW / 2, AW / 2 + 0.55
            box(V((-ca * (r0 + r1) / 2, AH + sa * (r0 + r1) / 2, -LT / 2)), (r1 - r0, 0.62, LT), kamen_col, rot=(0, 0, math.pi / 2 - a + math.pi / 2 - math.pi / 2 + 0.0) if False else (0, 0, a - math.pi / 2 if False else a), bev=0.04)
        for sg in (-1, 1):
            box(V((sg * (AW / 2 + 0.275), AH / 2, -LT / 2)), (0.55, AH, LT), kamen_col, bev=0.04)
            kolizia(V((sg * (AW / 2 + 0.6), AH / 2 + 1.0, -LT / 2)), (1.2, AH + 2.0, LT))
        box(V((0, -0.12, -LT / 2)), (AW + 1.1, 0.24, LT), MALTA)
        kolizia(V((0, -0.12, -LT / 2)), (AW + 1.1, 0.24, LT))
        if not S.lod:
            for i in range(int(LT / 0.22)):
                box(V((0, 0.0, -0.1 - i * 0.22)), (AW - 0.2, 0.05, 0.2), drevo_col(DREVO3, 0.14, 0.3))
        # koncova stena s tazkymi dverami
        with kadr((0, 0, -LT)):
            kamen_stena(AW + 1.1, AH + AW / 2 + 0.3, 0.8, [Otvor(0.0, 0.0, 1.6, 2.3, 'dvere', zamok=True, zelezne=True)], True, True)
    # male molo (osem metrov) pred skalou
    for sx in (-1, 1):
        for i in range(5):
            valec((sx * 1.0, 0.4, 1.0 + i * 1.8), (sx * 1.0, -3.2, 1.0 + i * 1.8), 0.17, DREVO2, 0.15, 6)
    box(V((0, -0.2, 4.8)), (2.4, 0.16, 8.4), DREVO2)
    kolizia(V((0, -0.1, 4.8)), (2.4, 0.2, 8.4))
    if not S.lod:
        for j in range(36):
            box(V((0, 0.0, 0.8 + j * 0.23)), (2.4 + R(-0.03, 0.03), 0.08, 0.215), drevo_col(DREVO3, 0.14, R(0, 0.4)))
    sud_pachol(-1.0, 8.6)
    sud_pachol(1.0, 8.6)
    # nenapadna lano-siet na skale (maskovanie)
    return {"rozmer": [WW, 8.4 + 1.5, HH], "podlahy": {"molo": 0.0},
            "poznamka": "skalna stena v rovine z=0 (voda +z), oblúk tunela v strede (3.6 x 4.4 m), tunel 7 m dozadu k zamknutym zeleznym dverám (pasericka_molo_dvere_1); mólo 8 m na +z"}


def obvod_skaly(WW, HH, TT, AW, AH):
    # kamenna stena okolo oblúka (obdlznikove otvor sirky AW a vysky AH+AW/2 vyplnime venieckom)
    rr = AW / 2
    otv = [Otvor(0.0, 0.0, AW, AH + rr, 'diera')]
    with kadr((0, 0, 0)):
        kamen_stena(WW, HH, TT, otv, True, True)
    # skalna koruna navrchu
    if not S.lod:
        for i in range(7):
            balvan((-WW / 2 + 1.0 + i * (WW - 2) / 6, HH + 0.1, -TT / 2 + R(-0.4, 0.4)), (2.4, 1.2 + R(0, 0.8), TT + 0.8), kamen_col, 1, 0.3)
    # oblúk venieca zvonka (klenaky)
    n = 13
    for k in range(n):
        a = (k + 0.5) * math.pi / n
        ca, sa = math.cos(a), math.sin(a)
        r0, r1 = rr, rr + 0.62
        box(V((-ca * (r0 + r1) / 2, AH + sa * (r0 + r1) / 2, 0.07)), (r1 - r0 + 0.04, 0.6 if k != n // 2 else 0.75, 0.3), kamen_col, rot=(0, 0, a - math.pi / 2 + math.pi / 2), bev=0.04)
    # vypln medzi obdlznikom a kruhom (rohy)
    for sg in (-1, 1):
        box(V((sg * (rr + 0.3), AH + 0.5, -TT / 2)), (0.6, 1.0, TT), kamen_col, bev=0.03)
        box(V((sg * (rr * 0.5 + 0.1), AH + rr + 0.35, -TT / 2)), (rr + 0.2, 0.7, TT), kamen_col, bev=0.03) if False else None
    # horne pokrytie nad oblúkom: kamenny pas
    box(V((0, AH + rr + 0.9, -TT / 2)), (AW + 3.0, 0.9, TT), kamen_col, bev=0.04)
    # maskovacia plachta + lano (skrytie vchodu)
    plachta([(-2.6, AH + rr + 0.2, 0.25), (2.6, AH + rr + 0.2, 0.25), (2.6, AH - 0.9, 0.5), (-2.6, AH - 0.9, 0.5)], C(0x5b6247), 0.1, 6, 3) if False else None
    for sg in (-1, 1):
        lampas(sg * 3.4, 2.2, 0.15)


def sud_pachol(x, z):
    valec((x, 0.0, z), (x, 0.55, z), 0.17, ZELEZO2, 0.14, 7)
    box(V((x, 0.58, z)), (0.45, 0.12, 0.2), ZELEZO2, bev=0.03)


BUDOVY = [('vazenie', vazenie, 41), ('sidlo', sidlo, 42), ('kasaren', kasaren, 43), ('prachar', prachar, 44), ('pozorovatelna', pozorovatelna, 45), ('pasericka_molo', pasericka_molo, 46)]
