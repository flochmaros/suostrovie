# Citadela osady: hradby 80x70 s 2 bastami a branou (citadela_hradby + citadela_brana)
import math
from osada_pomoc import *
from osada_prvky import *
import osada_prvky as PV
from osada_stavba import *


def diera(u, v0, sirka, vyska):
    return Otvor(u, v0, sirka, vyska, 'diera')


def hradba_parapet(L, hrub=0.6, vy=1.2, mer=1.5):
    """cimburie na vrchu steny (lokalny kadr steny: vonkajsia plocha w=0, y=0 = vrch steny)"""
    n = int(L / (mer * 2))
    pad = L / max(1, n)
    box(V((0, vy * 0.5, -hrub / 2)), (L, vy, hrub), MALTA, k=0.06)
    kolizia(V((0, vy / 2, -hrub / 2)), (L, vy, hrub))
    if S.lod:
        return
    x = -L / 2
    while x < L / 2 - 0.3:
        w = min(R(1.1, 1.7), L / 2 - x)
        box(V((x + w / 2, vy * 0.5, -hrub / 2 + 0.01)), (w - 0.04, vy, hrub + 0.04), kamen_col, bev=0.04)
        if w > 0.6:
            box(V((x + w / 2, vy + 0.3, -hrub / 2)), (w * 0.62, 0.6, hrub), kamen_col, bev=0.05)
        x += w + 0.0


def baszta(sx, sz, vyz=10.0, T=9.0, t=1.0):
    """stvorcova basta TxT s poschodim a plosinou; vchod zo strany nadvoria; sx,sz = znamienko rohu"""
    S.bs = 1.3
    n_dv = '-x' if sx > 0 else '+x'
    otv = {n_dv: [dvere(0.0, 1.4, 2.3, zamok=False)], '+z': [strielna(-2.0, 1.5, mreza=True), strielna(2.0, 1.5, mreza=True), strielna(-2.0, 6.0), strielna(2.0, 6.0)],
           '+x': [strielna(0, 1.5), strielna(0, 6.0)] if sx < 0 else [], '-x': [] if sx < 0 else [strielna(0, 1.5), strielna(0, 6.0)]}
    otv[n_dv] = [dvere(0.0, 1.4, 2.3)] + ([strielna(2.2, 6.0)] if False else [])
    zaklad_obvod(T, T, t, 1.5)
    obvod(T, T, vyz - 1.0, t, otv, kamen=True, hrube=True)
    rohy(T, T, 0.0, vyz - 1.0, t, 0.3)
    dlazba(T - 2 * t, T - 2 * t, 0.0)
    y1, y2 = 4.8, vyz - 1.0
    # podlahy s otvormi pre schody
    ox1 = (-T / 2 + t, -T / 2 + t + 1.0, -T / 2 + t, T / 2 - t - 1.2)
    podlaha(y1, T - 2 * t + 0.1, T - 2 * t + 0.1, ox1)
    ox2 = (T / 2 - t - 1.0, T / 2 - t, -T / 2 + t + 1.2, T / 2 - t)
    # schody 1: po zapadnej stene na +z do y1; schody 2: po vychodnej na -z do vrchu
    schody(-T / 2 + t + 0.5, -T / 2 + t + 0.3, 0.0, '+z', 16, 1.0, y1, hlbka=0.30, id='baszta_schody_1')
    schody(T / 2 - t - 0.5, T / 2 - t - 0.3, y1, '-z', 16, 1.0, y2 + 0.0, hlbka=0.30, id='baszta_schody_2')
    # horna plosina: kamenny parapet
    podlaha(y2, T - 2 * t + 0.1, T - 2 * t + 0.1, (T / 2 - t - 1.0, T / 2 - t, -T / 2 + t, -T / 2 + t + 4.8))
    for nm in ('+z', '-z', '+x', '-x'):
        n, th = STR[nm]
        cx = n[0] * T / 2 if nm in ('+x', '-x') else 0.0
        cz = n[1] * T / 2 if nm in ('+z', '-z') else 0.0
        with kadr((cx, y2, cz), th):
            hradba_parapet(T if nm in ('+z', '-z') else T - 2 * 0.6, 0.6, 1.2, 1.4)
    # strieska nad stredom (drevo, plachta)
    for sxx in (-1, 1):
        for szz in (-1, 1):
            pass
    lampas(0, y2, 0, 0.5)


def citadela_hradby(b):
    W, D, H, t = 80.0, 70.0, 7.0, 2.0
    S.bs = 2.9
    otv = {'+z': [diera(0.0, 0.0, 4.4, 4.6)]}
    obvod(W, D, H, t, otv, kamen=True, hrube=True, vnutri=False)
    # hlbsie zalozenie
    with bez_kolizii():
        obvod(W + 0.4, D + 0.4, 0.0, t + 0.2, {'+z': [diera(0.0, -2.0, 4.4, 2.0)]}, kamen=True, v_od=-2.0, hrube=True, vnutri=False)
    # cimburie okolo celej steny
    for nm in ('+z', '-z', '+x', '-x'):
        n, th = STR[nm]
        L = W if nm in ('+z', '-z') else D - 2 * t
        cx = n[0] * W / 2 if nm in ('+x', '-x') else 0.0
        cz = n[1] * D / 2 if nm in ('+z', '-z') else 0.0
        with kadr((cx, H, cz), th):
            if nm == '+z':
                for sg in (-1, 1):                         # vynechaj prechod cez branovu vezu (bastu tvori brana)
                    xa, xb = (sg * 5.5, sg * W / 2) if sg > 0 else (sg * W / 2, sg * 5.5)
                    with kadr(((xa + xb) / 2, 0, 0)):
                        hradba_parapet(abs(xb - xa))
            else:
                hradba_parapet(L)
    # vnutorne zasuvky: strážna cesta uz je horna plocha (sirka 1.4 pred parapetom)
    # brana: veza nad prechodom (10 x 5 x 9.5), prechod 4.4 x 4.6, kamenny strop
    gv = 11.0
    with kadr((0, 0, D / 2 + 0.7)):
        gt = 4.0
        otvg = {'+z': [diera(0.0, 0.0, 4.4, 4.6)], '-z': [diera(0.0, 0.0, 4.4, 4.6)]}
        # pravy a lavy blok brany (okolo priechodu)
        for sg in (-1, 1):
            xs = sg * (gv / 2 - 2.8 / 2 + 2.2 - 2.2)
            box(V((sg * (2.2 + 1.4), 4.75, -D / 2 * 0.0 - 1.0)), (2.8, 9.5, 5.4), MALTA)
            kolizia(V((sg * (2.2 + 1.4), 4.75, -1.0)), (2.8, 9.5, 5.4))
        box(V((0, 4.6 + 2.45, -1.0)), (4.4, 4.9, 5.4), MALTA)
        kolizia(V((0, 4.6 + 2.45, -1.0)), (4.4, 4.9, 5.4))
        # reliefy na prednych a bocnych plochach
        if not S.lod:
            for sg in (-1, 1):
                with kadr((sg * (2.2 + 1.4), 0, 1.7)):
                    kamen_panel(-1.4, 1.4, 0, 9.5, 0.0, 1, False, (0.4, 0.55), (0.8, 1.3))
                with kadr((sg * (2.2 + 2.8), 0, -1.0), sg * math.pi / 2):
                    kamen_panel(-2.7, 2.7, 0, 9.5, 0.0, 1, False, (0.4, 0.55), (0.8, 1.3))
            with kadr((0, 4.6, 1.7)):
                kamen_panel(-2.2, 2.2, 0, 4.9, 0.0, 1, False, (0.4, 0.55), (0.8, 1.3))
        # oblúk priechodu: preklad
        box(V((0, 4.75, 1.62)), (4.9, 0.3, 0.3), KAMENE[1], bev=0.05)
        for sg in (-1, 1):
            box(V((sg * 2.35, 2.3, 1.7)), (0.3, 4.6, 0.3), KAMENE[0], bev=0.05)
        # plosina nad branou
        with kadr((0, 9.5, 0)):
            for nm, (px, pz, ry, L) in {'f': (0, 1.7, 0, 10.0), 'z': (0, -3.7, math.pi, 10.0), 'p': (5.0, -1.0, math.pi / 2, 5.4), 'l': (-5.0, -1.0, -math.pi / 2, 5.4)}.items():
                with kadr((px, 0, pz), ry):
                    hradba_parapet(L, 0.6, 1.2, 1.4)
    # schody z nadvoria na vrch brany (z strazneho chodnika) a na hradby
    with kadr((0, 0, 0)):
        pass
    schody(-W / 2 + 4.5, D / 2 - t - 0.5, 0.0, '-x' if False else '+x', 24, 1.6, H, hlbka=0.30, kamenne=True, zabradlie=False, id='hradby_schody_z') if False else None
    schody(W / 2 - t - 3.0, -D / 2 + 3.0, 0.0, '-z' if False else '+z', 23, 1.6, H, hlbka=0.30, kamenne=True, zabradlie=False, id='hradby_schody_1') if False else None
    # schody pri vychodnej hradbe (ide po vnutornej strane od z=-6 po z=-13)
    _kam_schody(W / 2 - t - 0.8, -D / 2 + t + 0.0 + 1.2, '+z', 24, 1.6, H, 'hradby_schody_v')
    _kam_schody(-W / 2 + t + 0.8, D / 2 - 18.0, '-z', 24, 1.6, H, 'hradby_schody_z')
    _kam_schody(0.0 + 3.0, D / 2 - 2.4, '-x', 7, 1.5, 9.5, 'hradby_schody_vezu')
    # bašty (2): v pravom a lavom prednom rohu
    for sg in (-1, 1):
        with kadr((sg * (W / 2 - 4.5 + 1.0), 0, D / 2 - 4.5 + 1.0)):
            baszta(sg, 1)
    # branka: zdvihacia mreza (samostatny objekt) - pivot na spodnej hrane, zdvih +y
    if not S.lod:
        g = Cast('citadela_brana', (0, 0, D / 2 + 0.7 + 0.3 + 0.0), b)
        with v_casti(g):
            _brana(4.2, 4.5)
        PV.POHYBLIVE.append('citadela_brana')
    else:
        with kadr((0, 0, D / 2 + 1.0)):
            box(V((0, 2.25, 0)), (4.2, 4.5, 0.2), ZELEZO2)
    pavky = {"paka": [3.4, 0.0, D / 2 - 3.2]}
    return {"rozmer": [W, D, H + 12.0], "podlahy": {"nadvorie": 0.0, "hradby": H},
            "brana": {"id": "citadela_brana", "typ": "zdvih", "os": "y", "zdvih": 4.4, "sirka": 4.2, "vyska": 4.5, "pivot": [0.0, 0.0, round(D / 2 + 1.0, 3)],
                      "otvor": {"stred": [0.0, 2.3, round(D / 2 + 0.7 - 1.0, 3)], "sirka": 4.4, "vyska": 4.6}, "paka": pavky["paka"]},
            "baszty": [{"stred": [(W / 2 - 3.5) * s, 0, D / 2 - 3.5], "rozmer": [9, 9, 10]} for s in (-1, 1)],
            "poznamka": "hradby 80x70 (vonkajsie obrysy), brana v strede +z (portcullis zdvihanie nahor), 2 baszty v prednych rohoch s dverami do nadvoria, schody na hradby pri -z/+x a -x; nadvorie = y 0"}


def _kam_schody(x, z, smer, n, sirka, vstup, id):
    schody(x, z, 0.0, smer, n, sirka, vstup, hlbka=0.30, kamenne=True, zabradlie=False, id=id)


def _brana(sirka, vyska):
    nb = int(sirka / 0.2)
    for i in range(nb + 1):
        x = -sirka / 2 + i * sirka / nb
        box(V((x, vyska / 2, 0)), (0.07, vyska, 0.07), drevo_col(DREVO2, 0.12, 0.0), bev=0.01)
        if not S.lod:
            rur([(x, -0.02, 0), (x, -0.4 if False else -0.0, 0), (x, 0.0, 0)], [0.035] * 3, ZELEZO2, 4) if False else None
    for y in (0.15, 1.0, 1.9, 2.8, 3.7, vyska - 0.12):
        box(V((0, y, 0)), (sirka, 0.12, 0.12), DREVO2, bev=0.01)
    for sg in (-1, 1):
        box(V((sg * (sirka / 2 - 0.03), vyska / 2, 0.0)), (0.12, vyska, 0.14), ZELEZO2)
    if not S.lod:
        for i in range(nb + 1):
            x = -sirka / 2 + i * sirka / nb
            valec((x, 0.4, 0), (x, -0.0, 0), 0.04, ZELEZO, 0.01, 4)
        for y in (0.15, 1.9, vyska - 0.12):
            for sg in (-1, 1):
                box(V((sg * sirka * 0.3, y, 0.09)), (sirka * 0.34, 0.08, 0.03), ZELEZO2)
    # retaze k navijaku
    for sg in (-1, 1):
        rur([(sg * 1.6, vyska, 0.0), (sg * 1.6, vyska + 1.2, 0.0), (sg * 1.6, vyska + 2.2, 0.0)], [0.04] * 3, ZELEZO2, 4)


BUDOVY = [('citadela_hradby', citadela_hradby, 51)]
