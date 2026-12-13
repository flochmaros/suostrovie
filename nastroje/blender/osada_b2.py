# Budovy osady 2: sklad, tesaren, krcma, kovacstvo, dom_1..dom_5
import math
from osada_pomoc import *
from osada_prvky import *
import osada_prvky as PV
from osada_stavba import *


def diera(u, v0, sirka, vyska):
    return Otvor(u, v0, sirka, vyska, 'diera')


def tunel_stub(x, y, z, smer_z=-1, dl=3.2, sir=1.6, vys=2.5):
    """kratka chodba za otvorom (ostatok doplni O1), uzavreta cierou"""
    with kadr((x, y, z), 0 if smer_z > 0 else math.pi):
        for sg in (-1, 1):
            box(V((sg * (sir / 2 + 0.3), vys / 2, dl / 2)), (0.6, vys + 0.4, dl), kamen_col, bev=0.04)
            kolizia(V((sg * (sir / 2 + 0.3), vys / 2, dl / 2)), (0.6, vys + 0.4, dl))
        box(V((0, vys + 0.2, dl / 2)), (sir + 1.2, 0.4, dl), kamen_col, bev=0.04)
        box(V((0, -0.15, dl / 2)), (sir + 1.2, 0.3, dl), MALTA)
        kolizia(V((0, -0.15, dl / 2)), (sir + 1.2, 0.3, dl))
        box(V((0, vys / 2, dl + 0.1)), (sir + 1.2, vys + 0.4, 0.4), SMOLA)
        kolizia(V((0, vys / 2, dl + 0.1)), (sir + 1.2, vys + 0.4, 0.4))


# ====================================================== 4. SKLAD KORISTI
def sklad(b):
    W, D, H, t = 16.0, 10.0, 4.6, 0.7
    S.bs = 1.3
    HL = 3.0
    # podzemie: zaklad do hlbky pivnice, dvere do tajnej chodby v zadnej stene pivnice
    tdv = Otvor(4.0, -HL, 1.4, 2.3, 'dvere', zamok=True)
    obvod(W, D, 0.0, t, {'-z': [tdv]}, kamen=True, v_od=-HL - 0.3, hrube=True, vnutri=True)
    # steny nad zemou
    otv = {'+z': [vrata(0, 3.0, 3.1), strielna(-5.5, 1.6), strielna(5.5, 1.6)],
           '+x': [dvere(2.5, 1.3, 2.25, pant=1), strielna(-2.0, 1.6)], '-x': [strielna(0.0, 1.6)]}
    obvod(W, D, H, t, otv, kamen=True)
    rohy(W, D, 0.0, H, t, 0.3)
    # podlaha s otvorom pre pivnicu
    ox = (-5.6, -4.4, -3.2, -2.0)
    dlazba(W - 2 * t, D - 2 * t, 0.0, otvor=ox)
    poklop('sklad_poklop', -5.0, -2.6, 1.2, 1.2, 0.0, -HL)
    rebrik(-5.0, -3.2, -HL, 0.9, 'z')
    # pivnica
    pivnica(-W / 2 + t, -1.0, -D / 2 + t, 1.2, HL, steny=('+x', '+z'), hrub=0.6)
    tunel_stub(-4.0, -HL, -D / 2 - 0.0, -1)
    # galeria nad zadnou stenou, schody na vychodnom konci
    podlaha(2.7, W - 2 * t, 2.0, None, x0=0, z0=-D / 2 + t + 1.0)
    for x in (-7.0, -3.5, 0.0, 3.5, 6.9):
        box(V((x, 1.3, -D / 2 + t + 1.9)), (0.22, 2.4, 0.22), DREVO2, bev=0.02)
        kolizia(V((x, 1.3, -D / 2 + t + 1.9)), (0.22, 2.6, 0.22))
    if not S.lod:
        for x0 in [-7.3 + i * 0.5 for i in range(int(13.2 / 0.5))]:
            box(V((x0 + 0.25, 3.25, -D / 2 + t + 2.0)), (0.07, 1.0, 0.07), DREVO2)
        box(V((-0.55, 3.75, -D / 2 + t + 2.0)), (13.2, 0.08, 0.1), DREVO2)
    schody(6.5, 1.3, 0.0, '-z', 12, 1.0, 2.7, hlbka=0.30, id='sklad_galeria', zabradlie=True)
    # zeriavik nad branou
    with kadr((0, H - 0.4, D / 2)):
        box(V((0, 0, 1.0)), (0.3, 0.35, 2.2), DREVO2, bev=0.03)
        rur([(0, -0.1, 0.1), (0, -1.0, 1.3), (0, -0.1, 1.9)], [0.07] * 3, DREVO2, 4)
        kruh((0, -0.35, 1.95), (1, 0, 0), 0.14, 0.03, ZELEZO2, 8)
        lano((0, -0.35, 1.95), (0, -2.0, 1.95), 0.025, 0.0, n=3)
        box(V((0, -2.1, 1.95)), (0.12, 0.2, 0.12), ZELEZO2)
    # strecha z prevrateneho trupu
    trup_strecha(16.4, 11.8, 4.6, os='x', na_stenu=(D / 2, H))
    # kvapkajuce vedro, laterna pri vratach
    lampas(2.2, 2.0, D / 2 + 0.1)
    return {"rozmer": [W, D, 8.2], "podlahy": {"prizemie": 0.0, "galeria": 2.7, "pivnica": -HL},
            "poznamka": "vrata dvojkridlove +z; poklop sklad_poklop pri zadnej stene vlavo (x=-5, z=-2.6) -> rebrik do pivnice; tajne dvere v zadnej stene pivnice (x=-4, z=-5) -> tunel; galeria 2.7 m"}


# ====================================================== 5. TESAREN
def tesaren(b):
    W, D = 12.0, 8.0
    # kamenny podklad ako plocha
    with bez_kolizii():
        box(V((0, -0.35, 0)), (W + 0.6, 0.7, D + 0.6), MALTA, k=0.06)
    kolizia(V((0, -0.3, 0)), (W + 0.6, 0.6, D + 0.6))
    if not S.lod:
        for i in range(int(W / 0.9)):
            for j in range(int(D / 0.9)):
                box(V((-W / 2 + 0.45 + i * 0.9, 0.01, -D / 2 + 0.45 + j * 0.9)), (0.86, 0.04, 0.86), drevo_col(DREVO3, 0.2, 0.3), bev=0.0)
    # sloupy (stazne z vrakov), zadna a lava stena z dosiek, nadstavba, strecha
    HP = 3.4
    for (x, z) in ((-W / 2 + 0.3, D / 2 - 0.3), (0, D / 2 - 0.3), (W / 2 - 0.3, D / 2 - 0.3), (-W / 2 + 0.3, -D / 2 + 0.3), (0, -D / 2 + 0.3), (W / 2 - 0.3, -D / 2 + 0.3), (-W / 2 + 0.3, 0), (W / 2 - 0.3, 0)):
        rur([(x, -0.3, z), (x, HP * 0.5, z), (x, HP + 0.6, z)], [0.19, 0.17, 0.15], drevo_col(DREVO3, 0.1, 0.35), 8)
        kolizia(V((x, 2.0, z)), (0.38, 4.0, 0.38))
        kruh((x, 1.1, z), (0, 1, 0), 0.19, 0.02, ZELEZO2, 10)
    zadna = [priechod(-3.5, 2.0, 2.4)]
    with kadr((0, 0, -D / 2 + 0.05), math.pi):
        drevo_stena(W - 0.6, HP + 0.3, 0.1, [], 'h', 0.0, DREVO3, 0.25)
    with kadr((-W / 2 + 0.05, 0, 0), -math.pi / 2):
        drevo_stena(D - 0.6, HP + 0.3, 0.1, [], 'h', 0.0, DREVO3, 0.25)
    # kolna (naradovna) 3x3 vzadu vpravo s dverami
    kx, kz = W / 2 - 1.8, -D / 2 + 1.8
    with kadr((kx, 0, kz)):
        obvod(3.2, 3.0, 2.5, 0.1, {'-x': [dvere(0.0, 1.2, 2.1, zamok=False)]}, kamen=False, smer='v', sivost=0.2)
        podlaha(0.02, 3.0, 2.8, None, kolider=False) if False else None
    # strecha: sklonena, na konstrukcii z tramov
    jednoskl(W + 0.6, D + 0.6, HP + 0.2, HP + 1.4, '+z', presah=0.5, farba=SINDEL)
    for z in (-D / 2 + 0.3, 0, D / 2 - 0.3):
        a = HP + 0.2 + (1.2 * (1 - (z + D / 2) / D))
        box(V((0, HP + 0.35 + 1.2 * (0.5 - z / D) - 0.15, z)), (W + 0.4, 0.22, 0.26), DREVO2, bev=0.02)
    # plachta ako dalsi prístrešok na otvorenej strane
    plachta([(-W / 2 + 0.4, HP + 0.9, D / 2 + 0.2), (W / 2 - 3.4, HP + 0.9, D / 2 + 0.2), (W / 2 - 3.4, HP - 0.5, D / 2 + 2.4), (-W / 2 + 0.4, HP - 0.5, D / 2 + 2.4)], PLATNO, 0.2)
    for x in (-W / 2 + 0.4, W / 2 - 3.4):
        valec((x, 0, D / 2 + 2.4), (x, HP - 0.45, D / 2 + 2.4), 0.07, DREVO2, 0.06, 6)
        kolizia(V((x, 1.5, D / 2 + 2.4)), (0.14, 3.0, 0.14))
    # lod naklonena na boku na podperach (pravy kus drzky), rebra viditelne
    def bez_dosiek(si, pi):
        return 4 <= si <= 10 and pi >= 9
    with kadr((-1.2, 1.55, -0.3), 0.12, math.pi - 0.62, 0.0):
        trup_strecha(9.4, 3.4, 1.7, 0.0, 'x', DREVO3, 12, 16, 0.12, 0.5, 9, None, bez_dosiek)
    for x in (-4.4, -2.6, -0.8, 1.0, 2.8):
        rur([(x - 0.2, 0.0, 1.3), (x, 0.9, 0.7), (x + 0.1, 1.55, 0.0)], [0.1, 0.1, 0.08], DREVO2, 5)
    kolizia(V((-1.2, 1.1, -0.3)), (9.4, 2.2, 3.6))
    # lesenie z tyci vedla lode
    for x in (-5.0, -2.0, 1.5):
        rur([(x, 0.0, 2.1), (x, 1.5, 2.1), (x, 3.0, 2.1)], [0.07] * 3, DREVO2, 5)
    for y in (1.0, 2.0):
        box(V((-1.75, y, 2.1)), (6.8, 0.07, 0.07), DREVO2)
    for x in (-3.5, -0.2):
        box(V((x, 2.0, 1.85)), (3.0, 0.07, 0.5), drevo_col(DREVO3, 0.15, 0.3))
    if not S.lod:
        for y in (0.4, 0.9):
            box(V((-3.5, y + 0.0, 2.1)), (0.05, 0.05, 0.0 + 0.01), DREVO2)
    # kopa dosiek
    for j in range(7):
        box(V((W / 2 - 1.5, 0.12 + j * 0.2, 1.2)), (0.28 + 0.0, 0.08, 3.2 if j % 2 == 0 else 3.0), DREVO2)
        for p in range(5):
            box(V((W / 2 - 1.5, 0.08 + j * 0.2, -0.3 + p * 1.0)), (1.4, 0.06, 0.12), DREVO3)
    # bracha na loď: koľajnice + pražce (vyťahovacia pláž) pred prístreškom
    for sx in (-1, 1):
        box(V((-1.2 + sx * 1.2, -0.05, D / 2 + 6.0)), (0.22, 0.2, 12.0), DREVO2)
    for k in range(9):
        box(V((-1.2, -0.12, D / 2 + 0.5 + k * 1.3)), (3.4, 0.14, 0.24), DREVO2)
    return {"rozmer": [W, D, 5.0], "podlahy": {"zem": 0.0},
            "poznamka": "otvorena strana +z a +x; koľajnice na +z (z=4..16); kolna vzadu vpravo s dverami; lod na boku v strede"}


# ====================================================== 7. KRCMA
def krcma(b):
    W, D, H1, HU, t = 14.0, 10.0, 3.3, 3.0, 0.6
    S.bs = 1.7
    HL = 2.8
    # podzemie + stena kamenna
    zaklad_obvod(W, D, t, HL)
    otv1 = {'+z': [dvere(-2.0, 1.4, 2.3, zamok=False), okno(3.0, 1.1, 1.0, 1.2, mreza=True), okno(5.5, 1.1, 1.0, 1.2, mreza=True), okno(-5.5, 1.1, 1.0, 1.2)],
            '-z': [dvere(3.5, 1.3, 2.25, zamok=True, pant=-1), okno(-3.0, 1.1, 1.0, 1.2)],
            '-x': [okno(0.0, 1.1, 1.0, 1.2), okno(-3.0, 1.1, 1.0, 1.2)], '+x': [okno(1.0, 1.1, 1.0, 1.2), okno(-3.0, 1.1, 1.0, 1.2)]}
    obvod(W, D, H1, t, otv1, kamen=True)
    rohy(W, D, 0.0, H1, t, 0.4)
    # podlaha prizemia s otvorom (pivnica): za pultom vzadu vlavo
    ox = (-6.0, -4.7, -4.2, -3.0)
    dlazba(W - 2 * t, D - 2 * t, 0.0, otvor=ox)
    poklop('krcma_poklop', -5.35, -3.6, 1.3, 1.2, 0.0, -HL)
    rebrik(-5.35, -4.25, -HL, 0.9, 'z')
    pivnica(-W / 2 + t, 0.5, -D / 2 + t, 1.5, HL, steny=('+x', '+z'), hrub=0.6)
    # poschodie: drevo na kamennej ruke (posunute dovnutra o 0.12)
    Wu, Du = W - 0.5, D - 0.5
    with kadr((0, H1, 0)):
        o2 = {'+z': [dvere(0.0, 1.3, 2.2, zamok=False), okno(-3.5, 0.9, 1.0, 1.3), okno(3.5, 0.9, 1.0, 1.3), okno(-5.4, 0.9, 0.9, 1.3), okno(5.4, 0.9, 0.9, 1.3)],
              '-z': [okno(-3.0, 0.9, 1.0, 1.3), okno(3.0, 0.9, 1.0, 1.3)],
              '-x': [okno(-1.5, 0.9, 1.0, 1.3), okno(2.0, 0.9, 1.0, 1.3)], '+x': [okno(-1.5, 0.9, 1.0, 1.3), okno(2.0, 0.9, 1.0, 1.3)]}
        obvod(Wu, Du, HU, 0.12, o2, kamen=False, sivost=0.15)
        # nárožné stlpy a tramy
        for sx in (-1, 1):
            for sz in (-1, 1):
                box(V((sx * (Wu / 2 - 0.1), HU / 2, sz * (Du / 2 - 0.1))), (0.22, HU, 0.22), DREVO2, bev=0.02)
        box(V((0, HU - 0.1, Du / 2 + 0.0)), (Wu, 0.2, 0.18), DREVO2)
    # podlaha poschodia + schodisko vzadu vpravo
    sx0 = 3.0
    podlaha(H1, W - 2 * t + 0.1, D - 2 * t + 0.1, (sx0 + 0.9, 5.7, -D / 2 + t, -D / 2 + t + 1.1))
    schody(sx0 - 3.3 + 3.3 - 3.3, -D / 2 + t + 0.6, 0.0, '+x', 12, 1.1, H1, hlbka=0.30, id='krcma_schody') if False else None
    schody(sx0 + 0.9 - 3.3, -D / 2 + t + 0.6, 0.0, '+x', 12, 1.1, H1, hlbka=0.30, id='krcma_schody')
    # balkon na +z na urovni poschodia
    bz = D / 2
    with kadr((0, H1, bz)):
        box(V((0, -0.15, 0.9)), (8.2, 0.14, 1.8), DREVO2)
        kolizia(V((0, -0.1, 0.9)), (8.2, 0.2, 1.8))
        if not S.lod:
            for i in range(int(8.2 / 0.2)):
                box(V((-4.1 + 0.1 + i * 0.2, -0.04, 0.9)), (0.186, 0.06, 1.78), drevo_col(DREVO3, 0.14, 0.2))
            for sx in (-4.0, -1.35, 1.35, 4.0):
                box(V((sx, 0.55, 1.75)), (0.12, 1.1, 0.12), DREVO2)
            for sx in (-4.0, 4.0):
                for z in (0.7, 1.2):
                    box(V((sx, 0.55, z)), (0.1, 1.1, 0.1), DREVO2)
            box(V((0, 1.05, 1.75)), (8.1, 0.08, 0.1), DREVO2)
            box(V((-4.0, 1.05, 0.9)), (0.1, 0.08, 1.8), DREVO2)
            box(V((4.0, 1.05, 0.9)), (0.1, 0.08, 1.8), DREVO2)
            for i in range(int(8.0 / 0.22)):
                box(V((-3.95 + i * 0.22, 0.55, 1.75)), (0.04, 1.0, 0.04), DREVO3)
        for sx in (-4.0, -1.35, 1.35, 4.0):
            rur([(sx, -3.35, 1.75), (sx, -1.5, 1.75), (sx, -0.2, 1.75)], [0.13, 0.12, 0.12], DREVO2, 6)
            kolizia(V((sx, -1.7, 1.75)), (0.26, 3.3, 0.26))
        for sx in (-3.5, 0.0, 3.5):
            box(V((sx, -0.35, 0.3)), (0.15, 0.4, 0.9), DREVO2)
    # strecha: sedlova nad nadstavbou
    sedlo(Wu + 0.2, Du + 0.2, H1 + HU, 2.6, 'x', 0.6, SINDEL, stity=True)
    # komin na vychodnom stitovom konci
    komin(W / 2 - 1.3, 0.0, 0.0, H1 + HU + 3.0, 1.0, 1.4)
    # vyveska: kotva + sud nad dverami
    if not S.lod:
        box(V((-2.0, 3.0, D / 2 + 0.9)), (0.06, 0.06, 1.6), ZELEZO2)
        box(V((-2.0, 3.0, D / 2 + 0.1)), (0.1, 0.1, 0.2), ZELEZO2)
        box(V((-2.0, 2.55, D / 2 + 1.55)), (0.1, 0.8, 0.8), drevo_col(DREVO3, 0.12), bev=0.02)
        kruh((-2.0, 2.55, D / 2 + 1.55), (1, 0, 0), 0.34, 0.03, ZELEZO2, 12)
        lampas(-3.4, 2.4, D / 2 + 0.12)
        lampas(-0.5, 2.4, D / 2 + 0.12)
    # schody pred dverami
    box(V((-2.0, -0.12, D / 2 + 0.55)), (2.2, 0.24, 1.1), KAMENE[2], bev=0.03)
    kolizia(V((-2.0, -0.1, D / 2 + 0.55)), (2.2, 0.3, 1.1))
    return {"rozmer": [W, D, H1 + HU + 2.7], "podlahy": {"prizemie": 0.0, "poschodie": H1, "pivnica": -HL},
            "poznamka": "hlavne dvere +z (x=-2), zadne zamknute dvere -z; balkon na +z na urovni poschodia; schody vzadu na východe (x=-0.2..3.4, z=-4.4); poklop do pivnice vzadu vlavo"}


# ====================================================== 8. KOVACSTVO
def kovacstvo(b):
    W, D, H, t = 8.0, 7.0, 3.4, 0.55
    S.bs = 1.1
    zaklad_obvod(W, D, t, 1.2)
    otv = {'-x': [okno(1.0, 1.4, 0.9, 0.9, okenice=False)], '+x': [dvere(-1.2, 1.3, 2.25, zamok=False, pant=1)]}
    obvod(W, D, H, t, otv, kamen=True, vynechaj=('+z',))
    rohy(W, D, 0.0, H, t, 0.5)
    dlazba(W - 2 * t, D - 2 * t, 0.0)
    # otvoreny predok: 2 stlpy a tram, zadne kutku vyhen
    for x in (-W / 2 + 0.3, W / 2 - 0.3):
        rur([(x, -0.2, D / 2 - 0.3), (x, H * 0.5, D / 2 - 0.3), (x, H + 0.4, D / 2 - 0.3)], [0.2, 0.18, 0.16], drevo_col(DREVO3, 0.1, 0.3), 8)
        kolizia(V((x, 2.0, D / 2 - 0.3)), (0.4, 4.0, 0.4))
    box(V((0, H + 0.2, D / 2 - 0.3)), (W, 0.3, 0.3), DREVO2, bev=0.03)
    # vyhen: velky kamenny blok v zadnom lavom rohu s komínom
    fx, fz = -W / 2 + 2.0, -D / 2 + 1.5
    for lv in range(6):
        box(V((fx + R(-0.02, 0.02), 0.2 + lv * 0.4, fz)), (3.0, 0.4, 2.0), kamen_col, bev=0.04)
    kolizia(V((fx, 1.1, fz)), (3.0, 2.4, 2.0))
    box(V((fx, 2.3, fz + 0.9)), (2.4, 0.9, 0.3), DREVO2)            # kapota
    box(V((fx, 1.3, fz + 1.02)), (1.0, 0.7, 0.05), SMOLA)           # ohnisko otvorene smerom +z
    komin(fx, fz - 0.2, 2.4, H + 2.8, 1.1, 1.1)
    # koryto na chladenie a kovadlinovy peň
    box(V((fx + 3.0, 0.28, fz + 1.2)), (1.7, 0.56, 0.7), kamen_col, bev=0.05)
    box(V((fx + 3.0, 0.5, fz + 1.2)), (1.4, 0.06, 0.45), C(0x3e5560))
    kolizia(V((fx + 3.0, 0.28, fz + 1.2)), (1.7, 0.56, 0.7))
    # strecha: jednoskl sklon dopredu
    jednoskl(W, D, H + 0.1, H + 1.1, '+z', presah=0.55, farba=SINDEL)
    if not S.lod:
        # mech (vystuzeny od vyhne)
        box(V((fx + 0.2, 0.9, fz + 1.35)), (0.9, 0.5, 0.5), DREVO2, bev=0.03)
        rur([(fx + 0.2, 0.9, fz + 1.55), (fx + 0.2, 1.0, fz + 1.2), (fx + 0.2, 1.3, fz + 1.0)], [0.08, 0.06, 0.05], ZELEZO2, 5)
        lampas(W / 2 - 0.5, 2.6, D / 2 - 0.4)
    return {"rozmer": [W, D, H + 2.8], "podlahy": {"prizemie": 0.0},
            "poznamka": "predna strana (+z) je otvorena; bocne dvere na +x; vyhen vzadu vlavo s komínom"}


# ====================================================== 9. DOMY
def dom_gen(b, c):
    W, D = 8.0, 6.0
    t = 0.5
    H1, HU = c['H1'], c.get('HU', 0.0)
    S.bs = 1.05
    zaklad_obvod(W, D, t, 1.4)
    obvod(W, D, H1, t, c['otv1'], kamen=True, vynechaj=c.get('vynechaj', ()))
    rohy(W, D, 0.0, H1, t, 0.4)
    dlazba(W - 2 * t, D - 2 * t, 0.0)
    ytop = H1
    sx0, sz0 = c['schody']['x0'], c['schody']['z0']
    sm = c['schody']['smer']
    n = c['schody']['n']
    top = H1 if (HU or c.get('podkrovie')) else None
    if HU:
        Wu, Du = W - 0.2, D - 0.2
        with kadr((0, H1, 0)):
            obvod(Wu, Du, HU, 0.12, c['otv2'], kamen=False, smer=c.get('smer_dosiek', 'h'), sivost=c.get('sivost', 0.15))
            for sx in (-1, 1):
                for sz in (-1, 1):
                    box(V((sx * (Wu / 2 - 0.08), HU / 2, sz * (Du / 2 - 0.08))), (0.2, HU, 0.2), DREVO2, bev=0.02)
            box(V((0, HU - 0.08, Du / 2)), (Wu, 0.16, 0.16), DREVO2)
        ytop = H1 + HU
    if top:
        # otvor v podlahe nad schodami (horne ~65 % behu)
        run = n * 0.30
        if sm == '+x':
            ox = (sx0 + run * 0.3, sx0 + run + 0.1, sz0 - c['schody']['sir'] / 2 - 0.05, sz0 + c['schody']['sir'] / 2 + 0.05)
        elif sm == '-x':
            ox = (sx0 - run - 0.1, sx0 - run * 0.3, sz0 - c['schody']['sir'] / 2 - 0.05, sz0 + c['schody']['sir'] / 2 + 0.05)
        elif sm == '+z':
            ox = (sx0 - c['schody']['sir'] / 2 - 0.05, sx0 + c['schody']['sir'] / 2 + 0.05, sz0 + run * 0.3, sz0 + run + 0.1)
        else:
            ox = (sx0 - c['schody']['sir'] / 2 - 0.05, sx0 + c['schody']['sir'] / 2 + 0.05, sz0 - run - 0.1, sz0 - run * 0.3)
        podlaha(H1, W - 2 * t + 0.1, D - 2 * t + 0.1, ox)
        schody(sx0, sz0, 0.0, sm, n, c['schody']['sir'], H1, hlbka=0.30, id=b.meno + '_schody')
    c['strecha'](W, D, H1, HU, ytop)
    if c.get('komin'):
        kx, kz, vy = c['komin']
        komin(kx, kz, 0.0, vy, 0.9, 1.1)
    c['extra'](W, D, H1, HU)
    # prah pred hlavnymi dvermi
    ud = c['dvere_u']
    box(V((ud, -0.1, D / 2 + 0.45)), (1.9, 0.24, 0.9), KAMENE[2], bev=0.03)
    kolizia(V((ud, -0.08, D / 2 + 0.45)), (1.9, 0.24, 0.9))
    return {"rozmer": [W, D, ytop + c.get('vrch', 2.4)], "podlahy": {"prizemie": 0.0, "poschodie": H1} if top else {"prizemie": 0.0},
            "poznamka": c.get('pozn', '')}


def dom_1(b):
    # dvojpodlazny: kamen + drevo, balkonik, satlova strecha po osi x
    def strecha(W, D, H1, HU, y):
        sedlo(W + 0.2, D + 0.2, y, 2.2, 'x', 0.55, SINDEL)

    def extra(W, D, H1, HU):
        with kadr((0, H1, D / 2)):
            box(V((2.0, -0.12, 0.7)), (2.6, 0.12, 1.4), DREVO2)
            kolizia(V((2.0, -0.1, 0.7)), (2.6, 0.2, 1.4))
            for sx in (0.75, 3.25):
                box(V((sx, 0.5, 1.35)), (0.1, 1.0, 0.1), DREVO2)
            box(V((2.0, 1.0, 1.35)), (2.6, 0.07, 0.08), DREVO2)
            for sx in (0.75, 3.25):
                rur([(sx, -3.2, 1.35), (sx, -1.5, 1.35), (sx, -0.1, 1.35)], [0.11] * 3, DREVO2, 5)
            for i in range(11):
                box(V((0.8 + i * 0.24, 0.5, 1.35)), (0.04, 0.95, 0.04), DREVO3)
        lampas(-1.2, 2.2, D / 2 + 0.1)
    return dom_gen(b, {
        'H1': 2.7, 'HU': 2.5, 'dvere_u': -1.5,
        'otv1': {'+z': [dvere(-1.5, 1.3, 2.2, zamok=False), okno(1.5, 1.0, 1.0, 1.1)], '-z': [okno(-1.5, 1.0, 1.0, 1.1)], '-x': [okno(0, 1.0, 1.0, 1.1)], '+x': [okno(0, 1.0, 1.0, 1.1)]},
        'otv2': {'+z': [dvere(2.0, 1.2, 2.1), okno(-1.8, 0.9, 1.0, 1.2)], '-z': [okno(0, 0.9, 1.0, 1.2)], '-x': [okno(0, 0.9, 1.0, 1.2)], '+x': [okno(0, 0.9, 1.0, 1.2)]},
        'schody': {'x0': -3.1, 'z0': -1.9, 'smer': '+x', 'n': 11, 'sir': 1.0},
        'strecha': strecha, 'extra': extra, 'komin': (3.3, -1.2, 2.7 + 2.5 + 3.0), 'vrch': 2.4,
        'pozn': 'dvere +z vlavo; schody vzadu zlava doprava; balkon na poschodi pred dverami'})


def dom_2(b):
    # prizemny kamenny s podkrovim (stity z dosiek), strecha po osi z (bocne sedlo)
    def strecha(W, D, H1, HU, y):
        sedlo(W + 0.1, D + 0.1, y, 2.6, 'z', 0.5, SINDEL)
        for sz in (-1, 1):                                            # drevené štíty
            with kadr((0, 0, sz * (D / 2 + 0.0))):
                pass
        # vyplne stitov z dosiek so vetracim oknom
        for sz in (-1, 1):
            with kadr((0, y, sz * D / 2), 0 if sz > 0 else math.pi):
                for i in range(6):
                    h = 2.6 * (1 - abs(0) )
                if not S.lod:
                    drevo_stena(W - 0.6, 0.01, 0.1, []) if False else None
                plocha([V((-W / 2, 0, 0.0)), V((W / 2, 0, 0.0)), V((0, 2.6, 0.0))], drevo_col(DREVO3, 0.1, 0.2)) if False else None
        # drevene stity (trojuholniky z dosiek)
        for sz in (-1, 1):
            with kadr((0, y, sz * (D / 2 - 0.02)), 0 if sz > 0 else math.pi):
                _stit(W, 2.6)

    def extra(W, D, H1, HU):
        # plachta ako pristresok vedla vchodu + sud na dazdovku
        for x in (-W / 2 + 0.2, -W / 2 + 2.6):
            rur([(x, 0, D / 2 + 1.6), (x, 1.5, D / 2 + 1.6), (x, 2.5, D / 2 + 1.6)], [0.07] * 3, DREVO2, 5)
        plachta([(-W / 2 + 0.2, 2.9, D / 2 + 0.1), (-W / 2 + 2.6, 2.9, D / 2 + 0.1), (-W / 2 + 2.6, 2.45, D / 2 + 1.6), (-W / 2 + 0.2, 2.45, D / 2 + 1.6)], PLATNO2, 0.1)
        sud(W / 2 - 0.5, 0.0, D / 2 + 0.5, 0.33, 0.8)
        # vonkajsi zebrik na podkrovie
        lampas(1.2, 1.9, D / 2 + 0.1)
    return dom_gen(b, {
        'H1': 3.0, 'HU': 0.0, 'podkrovie': True, 'dvere_u': 1.5,
        'otv1': {'+z': [dvere(1.5, 1.3, 2.2, zamok=True), okno(-1.5, 1.1, 1.0, 1.1, mreza=True)], '-z': [okno(0, 1.1, 1.0, 1.1)], '-x': [okno(0.0, 1.1, 1.0, 1.1)], '+x': [okno(0.0, 1.1, 1.0, 1.1)]},
        'otv2': {},
        'schody': {'x0': -3.2, 'z0': -1.9, 'smer': '+x', 'n': 12, 'sir': 1.0},
        'strecha': strecha, 'extra': extra, 'komin': (-3.4, 1.4, 3.0 + 2.6 + 0.8), 'vrch': 2.6, 'pozn': 'zamknute dvere +z (vpravo); podkrovie nad prizemim, schody vzadu zlava'})


def _stit(W, v):
    n = max(3, int(v / 0.2))
    for i in range(n):
        y0, y1 = i * v / n, (i + 1) * v / n
        wx = W / 2 * (1 - (y0 + y1) / 2 / v) * 1.0
        box(V((0, (y0 + y1) / 2, 0)), (2 * wx - 0.04, v / n - 0.012, 0.09), drevo_col(DREVO3, 0.14, 0.3))
    # okienko
    box(V((0, v * 0.25, 0.06)), (0.6, 0.6, 0.04), SMOLA)
    box(V((0, v * 0.25, 0.09)), (0.7, 0.08, 0.04), DREVO2)
    box(V((0, v * 0.25, 0.09)), (0.08, 0.7, 0.04), DREVO2)


def dom_3(b):
    # kamenne prizemie (sklad), obytne drevene poschodie, vonkajsie schodisko a balkon po boku, jednoskl strecha
    def strecha(W, D, H1, HU, y):
        jednoskl(W + 0.2, D + 0.2, y, y + 1.3, '+z', presah=0.6, farba=SINDEL, lat=0.34)

    def extra(W, D, H1, HU):
        # vonkajsie drevene schody na +x stene (od zeme k balkonu)
        schody(W / 2 + 0.2, -1.6, 0.0, '-z', 10, 1.0, H1, hlbka=0.3, id='dom_3_vonkajsie_schody') if False else None
        with kadr((W / 2 + 0.55, 0, 0.0)):
            box(V((0, H1 - 0.12, 0.0)), (1.1, 0.14, D - 0.4), DREVO2)
            kolizia(V((0, H1 - 0.1, 0.0)), (1.1, 0.2, D - 0.4))
            for i in range(int((D - 0.4) / 0.2)):
                box(V((0, H1 - 0.04, -D / 2 + 0.3 + i * 0.2)), (1.08, 0.05, 0.19), drevo_col(DREVO3, 0.14, 0.2)) if not S.lod else None
            for z in (-D / 2 + 0.4, D / 2 - 0.4, 0.0):
                rur([(0.45, -0.4, z), (0.45, H1 / 2, z), (0.45, H1 - 0.1, z)], [0.1] * 3, DREVO2, 5)
            for z in (-D / 2 + 0.4, 0.0, D / 2 - 0.4):
                box(V((0.5, H1 + 0.5, z)), (0.09, 1.0, 0.09), DREVO2)
            box(V((0.5, H1 + 1.0, 0.0)), (0.08, 0.08, D - 0.4), DREVO2)
        schody(W / 2 + 0.95, D / 2 - 0.6 + 0.0, 0.0, '-z', 11, 1.0, H1, hlbka=0.3, id='dom_3_vonkajsie_schody', zabradlie=True) if False else None
        schody(W / 2 + 0.55, D / 2 + 3.3 - 0.0, 0.0, '-z', 11, 1.0, H1, hlbka=0.3, id='dom_3_vonkajsie_schody', zabradlie=True)
        sud(-W / 2 - 0.5, 0.0, 0.5, 0.36, 0.9)
        sud(-W / 2 - 0.5, 0.0, 1.4, 0.36, 0.9)
        lampas(-1.0, 2.0, D / 2 + 0.1)
    return dom_gen(b, {
        'H1': 2.5, 'HU': 2.4, 'dvere_u': -1.0, 'smer_dosiek': 'v', 'sivost': 0.3,
        'otv1': {'+z': [dvere(-1.0, 1.4, 2.2, zamok=False), vrata(2.0, 2.0, 2.2)], '-x': [okno(0, 1.0, 0.9, 1.0)]},
        'otv2': {'+x': [dvere(0.0, 1.2, 2.1)], '+z': [okno(-1.5, 0.9, 1.0, 1.2), okno(1.5, 0.9, 1.0, 1.2)], '-z': [okno(0, 0.9, 1.0, 1.2)], '-x': [okno(0, 0.9, 1.0, 1.2)]},
        'schody': {'x0': -3.2, 'z0': -1.9, 'smer': '+x', 'n': 10, 'sir': 1.0},
        'strecha': strecha, 'extra': extra, 'komin': (-3.3, -1.0, 2.5 + 2.4 + 1.8), 'vrch': 1.8,
        'pozn': 'predne dvere vlavo (obytna cast) + vrata skladu vpravo; po vonkajsich schodoch na +x je poschodie (dvere na +x)'})


def dom_4(b):
    # nizky kamenny dom s prevratenou lodou ako strechou
    def strecha(W, D, H1, HU, y):
        trup_strecha(W + 1.6, D + 0.9, 2.6, os='x', na_stenu=(D / 2, y), farba=DREVO3, sekcie=10, pasy=14, rebra=5)

    def extra(W, D, H1, HU):
        for x in (-W / 2 - 0.3, W / 2 + 0.3):
            rur([(x, 0, D / 2 + 1.5), (x, 1.5, D / 2 + 1.5), (x, 2.9, D / 2 + 1.5)], [0.08] * 3, DREVO2, 5)
        plachta([(-W / 2 - 0.3, 3.0, D / 2 + 0.2), (W / 2 + 0.3, 3.0, D / 2 + 0.2), (W / 2 + 0.3, 2.9, D / 2 + 1.5), (-W / 2 - 0.3, 2.9, D / 2 + 1.5)], PLATNO, 0.12)
        # siet na stene, kotva
        if not S.lod:
            box(V((W / 2 + 0.05, 1.2, 0.0)), (0.06, 1.0, 1.4), LANO)
        lampas(0.4, 2.2, D / 2 + 0.1)
    return dom_gen(b, {
        'H1': 2.6, 'HU': 0.0, 'podkrovie': True, 'dvere_u': 0.0,
        'otv1': {'+z': [dvere(0.0, 1.4, 2.2, zamok=False), okno(-2.6, 1.1, 1.0, 1.1), okno(2.6, 1.1, 1.0, 1.1)], '-z': [okno(0, 1.1, 1.0, 1.1)], '-x': [okno(0, 1.1, 1.0, 1.1)], '+x': [okno(-1.0, 1.1, 1.0, 1.1)]},
        'otv2': {}, 'schody': {'x0': 3.2, 'z0': -1.9, 'smer': '-x', 'n': 11, 'sir': 1.0},
        'strecha': strecha, 'extra': extra, 'komin': (3.3, 0.6, 2.6 + 3.2), 'vrch': 2.7, 'pozn': 'strecha = prevraceny trup, podkrovie v trupe; schody vzadu sprava dolava'})


def dom_5(b):
    # drevo na nizkom kamennom sokli, plachtova strecha (nasmolene platno), verandá
    def strecha(W, D, H1, HU, y):
        sedlo(W + 0.4, D + 0.4, y, 1.9, 'x', 0.7, SMOLA, hrubka=0.04, sivost=0.0, lat=0.5)
        sedlo(W - 0.2, D - 0.2, y - 0.02, 1.88, 'x', 0.65, PLATNO2, hrubka=0.03, sivost=0.1, lat=0.7, kyl=False, stity=False) if False else None

    def extra(W, D, H1, HU):
        with kadr((0, 0, D / 2)):
            box(V((0, -0.12, 1.2)), (W - 1.0, 0.16, 2.4), DREVO2)
            kolizia(V((0, -0.1, 1.2)), (W - 1.0, 0.2, 2.4))
            if not S.lod:
                for i in range(int((W - 1.0) / 0.2)):
                    box(V((-(W - 1.0) / 2 + 0.1 + i * 0.2, -0.03, 1.2)), (0.186, 0.06, 2.38), drevo_col(DREVO3, 0.14, 0.25))
            for sx in (-1, 1):
                rur([(sx * (W / 2 - 0.6), -1.0, 2.2), (sx * (W / 2 - 0.6), 1.2, 2.2), (sx * (W / 2 - 0.6), H1 + HU + 0.35, 2.2)], [0.1, 0.09, 0.08], DREVO2, 6)
                kolizia(V((sx * (W / 2 - 0.6), 1.5, 2.2)), (0.2, 3.5, 0.2))
            for sx in (-1, 1):
                box(V((sx * (W / 2 - 0.5), 0.5, 1.2)), (0.07, 1.0, 2.2), DREVO3)
            box(V((0, H1 + HU + 0.35, 2.2)), (W - 1.1, 0.14, 0.14), DREVO2)
        lano((-W / 2 + 0.6, H1 + HU + 0.2, D / 2 + 2.2), (0, H1 + HU + 0.35, D / 2 + 2.2), 0.02, 0.1) if False else None
        # strecha nad verandou
        plachta([(-W / 2 + 0.4, H1 + HU + 0.25, D / 2 - 0.1), (W / 2 - 0.4, H1 + HU + 0.25, D / 2 - 0.1), (W / 2 - 0.4, H1 + HU - 0.1, D / 2 + 2.3), (-W / 2 + 0.4, H1 + HU - 0.1, D / 2 + 2.3)], PLATNO2, 0.18)
        # rybarske siete / sušiak na boku
        if not S.lod:
            for z in (-1.8, 0.0, 1.8):
                box(V((-W / 2 - 0.5, 1.2, z)), (0.07, 2.4, 0.07), DREVO2)
            box(V((-W / 2 - 0.5, 2.3, 0)), (0.07, 0.07, 3.8), DREVO2)
            for i in range(7):
                box(V((-W / 2 - 0.5, 1.6, -1.6 + i * 0.5)), (0.04, 0.8, 0.04), LANO)
        lampas(1.5, 2.1, D / 2 + 2.15)
    c = {'H1': 1.1, 'HU': 2.5, 'dvere_u': 1.2, 'smer_dosiek': 'h', 'sivost': 0.35,
         'otv1': {'+z': [Otvor(1.2, 0.0, 1.4, 1.0, 'diera')]},
         'otv2': {'+z': [Otvor(1.2, 0.0, 1.3, 2.2, 'dvere', zamok=True), okno(-1.8, 0.9, 1.0, 1.2)], '-z': [okno(0, 0.9, 1.0, 1.2), okno(2.0, 0.9, 1.0, 1.2)],
                  '-x': [okno(0, 0.9, 1.0, 1.2)], '+x': [okno(0, 0.9, 1.0, 1.2)]},
         'schody': {'x0': 0.0, 'z0': 0.0, 'smer': '+x', 'n': 0, 'sir': 1.0},
         'strecha': strecha, 'extra': extra, 'vrch': 2.0, 'pozn': 'drevo na nizkom kamennom sokli (1,1 m), plachtova strecha, veranda +z s 4 schodmi'}
    # nízky kamenny sokel a drevene obytne poschodie: schody dnu z verandy (stupne na vstupe)
    return dom_5_gen(b, c)


def dom_5_gen(b, c):
    W, D, t = 8.0, 6.0, 0.5
    H1, HU = c['H1'], c['HU']
    S.bs = 1.0
    zaklad_obvod(W, D, t, 1.4)
    # sokel: steny kamenne do 1.1 m (vchod = vyrez, dalsi stupen)
    obvod(W, D, H1, t, {'+z': [Otvor(1.2, 0.0, 1.4, H1, 'diera')]}, kamen=True)
    rohy(W, D, 0.0, H1, t, 0.2)
    dlazba(W - 2 * t, D - 2 * t, 0.0)
    # vstupne schody na urovni sokla: vonkajsie 4 stupne z verandy do podlahy z dosiek
    with kadr((0, H1, 0)):
        obvod(W - 0.2, D - 0.2, HU, 0.12, c['otv2'], kamen=False, sivost=c['sivost'])
        for sx in (-1, 1):
            for sz in (-1, 1):
                box(V((sx * (W / 2 - 0.2), HU / 2, sz * (D / 2 - 0.2))), (0.2, HU, 0.2), DREVO2, bev=0.02)
    # drevena podlaha vo vyske sokla
    podlaha(H1, W - 2 * t + 0.1, D - 2 * t + 0.1, None)
    # stupne z verandy (z=3.0..) hore k dverám: u dveri x=1.2
    schody(1.2, D / 2 + 1.4, -0.0, '-z', 4, 1.3, H1 + 0.05, hlbka=0.35, id='dom_5_stupne', zabradlie=False)
    c['strecha'](W, D, H1, HU, H1 + HU)
    c['extra'](W, D, H1, HU)
    komin(-3.2, -1.2, 0.0, H1 + HU + 2.7, 0.9, 1.0)
    return {"rozmer": [W, D, H1 + HU + 1.9], "podlahy": {"prizemie": 0.0, "podlaha_dosky": H1}, "poznamka": c['pozn']}


BUDOVY = [('sklad', sklad, 21), ('tesaren', tesaren, 22), ('krcma', krcma, 23), ('kovacstvo', kovacstvo, 24),
          ('dom_1', dom_1, 31), ('dom_2', dom_2, 32), ('dom_3', dom_3, 33), ('dom_4', dom_4, 34), ('dom_5', dom_5, 35)]
