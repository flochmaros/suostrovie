# DREVENY PIRATSKY FORT (nahrada citadely osady Cierny zub) -> modely/osada/fort.glb + fort.json
# Spustenie: "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python nastroje/blender/osada_fort.py
# Pocatok = stred padu citadely na urovni nadvoria (y = 0), +z = predok (zapad, brana), x = doprava (v hre +z sveta). Skupina `fort` a `fort_lod1`.
# Rozmery SEDIA s kolizami v src/ostrovy/osada_stavby.js (sekcia 11): hradby 76 x 61, hrubka 2.4, vyska ochodze 5.0, bastiony 8 x 8 v rohoch,
# brana 5.2 x 4.6 v strede predneho muru, schody x 6..16 (predny mur) a x -16..-6 (zadny mur), straznica x -13..-6, z 20.5..26.
# Mur: spodok = nepravidelne kamene s maltou (2.3 m), nad nim zrubova stena z vodorovnych klad, navrchu ochodza z dosiek a PALISADA zo zahrotenych kmenov.
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from osada_pomoc import *
import osada_pomoc as P
import bpy

KOREN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
VON = os.path.join(KOREN, 'modely', 'osada')

HW, HD, T, H = 38.0, 30.5, 2.4, 5.0
KAM = 2.3                                   # vyska kamenneho zakladu
BR_S, BR_V = 5.2, 4.6                       # brana
DELA_X = (-35.0, -14.0, 14.0, 35.0)         # stredy strielni v prednom mure
PAL = 2.3                                   # vyska palisady nad ochodzou

KOLOR_DREVO = [DREVO, DREVO2, DREVO3, DREVO2]
FK = [C(0x8c7b63), C(0x7a6d5a), C(0x6f6b61), C(0x958670), C(0x66604f)]
KAMEN_T = lambda p: jas(kamen_col(p, FK[int((sum3(p, 2.3, S.seed) + 1) * 2.5) % 5]), 0.86)


def LOGS():
    f = drevo_col(KOLOR_DREVO[S.rnd.randrange(0, 4)], 0.16, 0.0)
    k = S.rnd.uniform(0.62, 0.8)
    return lambda p: jas(f(p), k)


def log_h(xa, xb, y, z, r, farba=None, strany=6):
    """vodorovny kmen"""
    rur([(xa, y, z), (xb, y, z)], [r, r * R(0.93, 1.0)], farba or LOGS(), strany)


def lice(x0, x1, y0=0.0, y1=H, kam=KAM, jadro=True):
    """Pohlad na mur zvonku: lico v rovine z = 0 (smeruje k +z), telo muru ide dnu (z < 0). Kamen do vysky kam, nad nim zrub."""
    d = max(y1 - y0, 0.0)
    dl = x1 - x0
    if S.lod and not jadro:
        return
    if jadro:
        if S.lod:
            kk = min(y1, max(y0, kam))
            if kk > y0:
                box(V(((x0 + x1) / 2, (y0 + kk) / 2, -T / 2)), (dl, kk - y0, T), KAMENE[0], k=0.15)
            if y1 > kk:
                box(V(((x0 + x1) / 2, (kk + y1) / 2, -T / 2)), (dl, y1 - kk, T), DREVO2, k=0.12)
            return
        box(V(((x0 + x1) / 2, (y0 + y1 - 0.12) / 2, -T / 2)), (dl, d - 0.12, T), MALTA, k=0.05)
    # kamenne rady
    y = y0 - 0.2 if y0 < 0.01 else y0
    rad = 0
    while y < min(kam, y1) - 0.1:
        h = min(R(0.32, 0.72), kam - y)
        x = x0 + (R(0.0, 0.7) if rad % 2 else 0.0)
        while x < x1 - 0.05:
            w = min(R(0.45, 1.45), x1 - x)
            if w > 0.3:
                pr = R(0.0, 0.22) + max(0.0, (0.9 - y)) * 0.12            # dole vyssie (rozsirenie zakladu)
                hh = h * R(0.85, 1.0)
                box(V((x + w / 2, y + hh / 2, pr - 0.3)), (w - 0.1, hh - 0.06, 0.6), KAMEN_T, rot=(0, R(-0.04, 0.04), R(-0.03, 0.03)), k=0.14)
            x += w
        y += h
        rad += 1
    # zrub: vodorovne klady
    ys = max(kam, y0)
    n = max(0, int((y1 - ys) / 0.4 + 0.02))
    if n:
        r = (y1 - ys) / n / 2
        for i in range(n):
            yy = ys + r + i * 2 * r
            x = x0 - (R(0.0, 1.8) if i % 2 else 0.0)
            while x < x1 - 0.1:
                L = R(3.0, 5.0)
                xa, xb = max(x, x0), min(x + L, x1)
                if xb - xa > 0.2:
                    log_h(xa, xb - 0.04, yy, 0.02 - r * 0.2, r * 1.02)
                x += L


def pas_ochodze(x0, x1, y=H):
    """podlaha ochodze z dosiek (hrubka muru T), spolu s vencovym trámom"""
    dl = 1.1
    x = x0
    while x < x1 - 0.05:
        w = min(dl, x1 - x)
        box(V((x + w / 2, y - 0.07, -T / 2)), (w - 0.03, 0.14, T), drevo_col(DREVO3 if S.rnd.random() < 0.5 else DREVO, 0.16, 0.1), k=0.1)
        x += w
        if S.lod:
            x1 = x1


def palisada(x0, x1, medzery=(), z=-0.25, y=H):
    """palisada zo zahrotenych kmenov; medzery = [(stred, sirka)] = strielne (kmene su len nizke pahyle)"""
    x = x0 + 0.23
    while x < x1 - 0.2:
        r = R(0.19, 0.24)
        h = R(PAL - 0.25, PAL + 0.2)
        nizky = any(abs(x - s) < sw / 2 for s, sw in medzery)
        if S.lod:
            if int((x - x0) / 0.46) % 6 == 0:
                w = min(2.6, x1 - x)
                hh = 0.45 if nizky else PAL
                box(V((x + w / 2 - 0.2, y + hh / 2, z)), (w, hh, 0.42), DREVO2, k=0.12)
            x += 0.46
            continue
        if nizky:
            rur([(x, y - 0.05, z), (x, y + 0.42, z)], [r, r * 0.96], LOGS(), 5)
        else:
            rur([(x, y - 0.05, z), (x, y + h, z), (x + R(-0.03, 0.03), y + h + 0.42, z)], [r, r * 0.96, 0.025], LOGS(), 5)
        x += 0.46 + R(0.0, 0.03)
    if S.lod:
        return
    # lana (priecne pruty) po vnutornej strane
    for yy in (0.8, 1.75):
        ks = x0 + 0.1
        for s, sw in sorted(medzery) + [(x1 + 99, 0)]:
            ke = min(s - sw / 2, x1 - 0.1)
            if ke - ks > 0.5:
                rur([(ks, y + yy, z - 0.3), (ke, y + yy, z - 0.3)], [0.07, 0.07], DREVO2, 5)
                n = int((ke - ks) / 2.0)
                for i in range(n + 1):                                   # viazanie lanom
                    bx = ks + 0.15 + i * ((ke - ks - 0.3) / max(1, n))
                    box(V((bx, y + yy, z - 0.3)), (0.1, 0.16, 0.2), LANO, k=0.08)
            ks = s + sw / 2


def sud(x, z, y=0.0, r=0.38, h=1.0):
    valec((x, y, z), (x, y + h, z), r, drevo_col(DREVO2, 0.12, 0.0), r * 0.92, 8)
    for yy in (y + 0.2, y + h - 0.2):
        valec((x, yy - 0.04, z), (x, yy + 0.04, z), r * 1.02, ZELEZO2, None, 8)
    valec((x, y + h, z), (x, y + h + 0.03, z), r * 0.9, DREVO3, None, 8)


def sud_kamen(x, z, y):
    sud(x, z, y)


def gule_hromada(x, z, y, n=6):
    if S.lod:
        return
    poz = [(0, 0), (0.42, 0), (0.21, 0.36), (-0.21, 0.36), (0.0, 0.72), (0.42, 0.72), (0.21, 1.08)][:n]
    for dx, dz in poz[:n]:
        balvan((x + dx, y + 0.2, z + dz), (0.4, 0.4, 0.4), jas(ZELEZO2, 1.2), 1, 0.03)


def nosnik(x, z, y=0.0, v=3.0):
    box(V((x, y + v / 2, z)), (0.18, v, 0.18), DREVO2, k=0.1)


def lampa(x, z):
    nosnik(x, z, 0.0, 3.1)
    box(V((x, 3.25, z)), (0.4, 0.5, 0.4), ZELEZO2)
    box(V((x, 3.52, z)), (0.5, 0.08, 0.5), ZELEZO)


def kos_ohna(x, z, y):
    """zelezny kos na ohen na stlpe"""
    nosnik(x, z, 0.0, y - 0.1)
    valec((x, y - 0.05, z), (x, y + 0.2, z), 0.3, ZELEZO2, 0.38, 8)


def fakla(x, z, y):
    box(V((x, y - 0.55, z)), (0.12, 1.3, 0.12), DREVO2, k=0.1)
    valec((x, y + 0.05, z), (x, y + 0.2, z), 0.1, ZELEZO2, 0.15, 6)


def strecha_dvojspad(x0, x1, z0, z1, y, vyska, farba, presah=0.4, os='x'):
    """sedlova strecha: hrebenovy tram v smere osi `os` (x alebo z), 2 dosky z dosiek / platna"""
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    if os == 'x':
        sp = (z1 - z0) / 2 + presah
        dl = x1 - x0 + 2 * presah
        uh = math.atan2(vyska, (z1 - z0) / 2)
        dlk = math.hypot(sp, vyska * sp / ((z1 - z0) / 2))
        for sg in (-1, 1):
            box(V((cx, y + vyska / 2 - 0.05, cz + sg * (z1 - z0) / 4 * 1.0)), (dl, 0.14, dlk * 0.99 - 0.0), farba, rot=(sg * uh, 0, 0), k=0.14)
        box(V((cx, y + vyska + 0.05, cz)), (dl + 0.1, 0.16, 0.2), DREVO2)
    else:
        sp = (x1 - x0) / 2 + presah
        dl = z1 - z0 + 2 * presah
        uh = math.atan2(vyska, (x1 - x0) / 2)
        dlk = math.hypot(sp, vyska * sp / ((x1 - x0) / 2))
        for sg in (-1, 1):
            box(V((cx + sg * (x1 - x0) / 4, y + vyska / 2 - 0.05, cz)), (dlk * 0.99, 0.14, dl), farba, rot=(0, 0, -sg * uh), k=0.14)
        box(V((cx, y + vyska + 0.05, cz)), (0.2, 0.16, dl + 0.1), DREVO2)


def drevena_veza(cx, cz, w=3.6, y=H, v=4.0):
    """otvorena strazna veza na bastione: 4 stlpy, parapet na 2 stranach, platena strecha"""
    h = w / 2
    for sx in (-1, 1):
        for sz in (-1, 1):
            box(V((cx + sx * h, y + v / 2, cz + sz * h)), (0.34, v, 0.34), drevo_col(DREVO2, 0.12, 0.0), k=0.1)
    for yy in (y + 1.0, y + 2.1):                      # priecne tramy
        for sx in (-1, 1):
            box(V((cx + sx * h, yy, cz)), (0.16, 0.16, w), DREVO, k=0.1)
        for sz in (-1, 1):
            box(V((cx, yy, cz + sz * h)), (w, 0.16, 0.16), DREVO, k=0.1)
    if not S.lod:
        for sx in (-1, 1):                              # dosky parapetu
            for i in range(5):
                box(V((cx + sx * h, y + 0.35 + i * 0.2, cz)), (0.08, 0.18, w - 0.4), drevo_col(DREVO3, 0.14, 0.1), k=0.1)
    # strecha: ihlan z platna
    e, ap = y + v, y + v + 1.5
    base = [V((cx - h - 0.45, e, cz - h - 0.45)), V((cx + h + 0.45, e, cz - h - 0.45)), V((cx + h + 0.45, e, cz + h + 0.45)), V((cx - h - 0.45, e, cz + h + 0.45))]
    top = V((cx, ap, cz))
    for i in range(4):
        plocha([base[i], base[(i + 1) % 4], top], PLATNO if i % 2 else PLATNO2, oba=True, k=0.1)
    for i in range(4):                                   # lemovanie a lana
        rur([base[i], base[(i + 1) % 4]], [0.05, 0.05], LANO, 4)
        rur([base[i], top], [0.025, 0.025], LANO, 4)
    box(V((cx, ap + 0.4, cz)), (0.1, 0.8, 0.1), DREVO2)


def vlajka(x, y, z, dlzka=1.8, vys=1.15):
    nosnik(x, z, y, 5.2)
    cy = y + 4.5
    box(V((x + dlzka / 2 + 0.05, cy, z)), (dlzka, vys, 0.03), SMOLA, k=0.05)
    box(V((x + dlzka / 2 + 0.05, cy + 0.08, z)), (0.34, 0.3, 0.05), jas(PLATNO, 1.15), k=0.03)
    for sg in (-1, 1):
        box(V((x + dlzka / 2 + 0.05, cy - 0.18, z)), (0.62, 0.07, 0.05), jas(PLATNO, 1.1), rot=(0, 0, sg * 0.5), k=0.03)


def schody(x0, x1, z0, z1, smer, n=18):
    """drevene schody pozdlz muru (stupaju smerom `smer` = +1 / -1 po osi x) az na ochodzu"""
    dl = (x1 - x0) / n
    for i in range(n):
        yi = H * (i + 1) / n
        xa = x0 + i * dl if smer > 0 else x1 - (i + 1) * dl
        box(V((xa + dl / 2, yi / 2, (z0 + z1) / 2)), (dl, yi, z1 - z0), drevo_col(DREVO3, 0.12, 0.1) if i % 2 else drevo_col(DREVO, 0.12, 0.0), k=0.1)
    if S.lod:
        return
    # zabradlie po volnej strane (z0)
    pts = []
    for i in range(0, n + 1, 3):
        xa = x0 + i * dl if smer > 0 else x1 - i * dl
        y = H * min(i, n) / n
        box(V((xa, y + 0.5, z0 + 0.06)), (0.1, 1.0, 0.1), DREVO2)
        pts.append((xa, y + 1.0, z0 + 0.06))
    rur(pts, [0.06] * len(pts), DREVO, 5)


def bastion_lice(sx, sz):
    """licove steny bastionu smerom do nadvoria (kamen + zrub); bastion x 30..38, z 22.5..30.5 (zrkadlovo podla sx, sz)"""
    # strana smerom k stredu v osi x: rovina x = sx * 30, siaha po z od sz*22.5 do sz*(HD - T)
    zv0, zv1 = sorted([sz * 22.5, sz * (HD - T)])
    with kadr((sx * 30.0, 0, (zv0 + zv1) / 2), math.pi / 2 if sx < 0 else -math.pi / 2):
        lice(-(zv1 - zv0) / 2, (zv1 - zv0) / 2)
    # strana smerom k stredu v osi z: rovina z = sz * 22.5, od x = sx * 30 po sx * (HW - T)
    xv0, xv1 = sorted([sx * 30.0, sx * (HW - T)])
    with kadr(((xv0 + xv1) / 2, 0, sz * 22.5), math.pi if sz > 0 else 0):
        lice(-(xv1 - xv0) / 2, (xv1 - xv0) / 2)
    box(V((sx * 34.0, H - 0.07, sz * 26.5)), (8.0, 0.14, 8.0), MALTA)
    # paluba bastionu: dosky
    for i in range(16):
        xa = 30.0 + i * 0.5
        box(V((sx * (xa + 0.25) if sx > 0 else -(xa + 0.25), H - 0.04, sz * 26.5)), (0.47, 0.1, 7.9), drevo_col(DREVO3 if i % 3 else DREVO, 0.15, 0.1), k=0.1)


def straznica():
    """strazny dom pri brane: zrub x -13..-6, z 20.5..26 (dvere na +x strane, z = 23.25)"""
    X0, X1, Z0, Z1 = -13.0, -6.0, 20.5, 26.0
    DZ, DS, DV = 23.25, 1.2, 2.1
    WH = 2.8
    # podlaha a zaklad
    box(V(((X0 + X1) / 2, 0.08, (Z0 + Z1) / 2)), (X1 - X0, 0.16, Z1 - Z0), drevo_col(DREVO3, 0.14, 0.1), k=0.1)
    for xa, xb, zz in ((X0, X1, Z0), (X0, X1, Z1)):      # steny po x (zadna a predna)
        pass
    n = int(WH / 0.38)
    r = WH / n / 2
    okna = {'-x': [(23.25 - 0.55, 23.25 + 0.55)], '-z': [(-10.8, -9.2)], '+z': [(-8.2, -6.9)]}
    for i in range(n):
        yy = r + i * 2 * r
        in_okno = 1.2 < yy < 1.9
        # steny pozdlz x: z = Z0 (zadna) a z = Z1 (predna)
        for zz, key in ((Z0, '-z'), (Z1, '+z')):
            spans = [(X0 - r, X1 + r)]
            if in_okno:
                spans = []
                a = X0 - r
                for (o0, o1) in sorted(okna[key]):
                    spans.append((a, o0)); a = o1
                spans.append((a, X1 + r))
            for xa, xb in spans:
                if xb - xa > 0.15:
                    log_h(xa, xb, yy, zz, r * 1.04, strany=6)
        # steny pozdlz z: x = X0 (zadna) a x = X1 (dvere)
        for xx, key in ((X0, '-x'), (X1, '+x')):
            spans = []
            a = Z0 - r
            if key == '+x':
                if yy - r < DV:
                    spans.append((a, DZ - DS / 2)); a = DZ + DS / 2
            elif in_okno:
                for (o0, o1) in sorted(okna[key]):
                    spans.append((a, o0)); a = o1
            spans.append((a, Z1 + r))
            for za, zb in spans:
                if zb - za > 0.15:
                    rur([(xx, yy + (0.05 if i % 2 else 0), za), (xx, yy + (0.05 if i % 2 else 0), zb)], [r * 1.04] * 2, LOGS(), 6)
    # nadpraznie dveri a rame
    box(V((X1, DV + 0.12, DZ)), (0.35, 0.22, DS + 0.5), DREVO2)
    for sg in (-1, 1):
        box(V((X1, DV / 2, DZ + sg * (DS / 2 + 0.12))), (0.3, DV, 0.2), DREVO2)
    # strecha: sedlova z drevenych dosiek (hrebien v smere x)
    strecha_dvojspad(X0, X1, Z0, Z1, WH, 1.5, drevo_col(SINDEL, 0.18, 0.0), presah=0.45, os='x')
    # dosky strechy zvrchu (pasy)
    # vybava
    box(V((-10.5, 0.8, 22.2)), (2.0, 0.1, 0.9), DREVO, k=0.08)                 # stol
    for sg in (-1, 1):
        box(V((-10.5 + sg * 0.85, 0.4, 22.2)), (0.12, 0.8, 0.8), DREVO2)
    box(V((-10.5, 0.42, 21.35)), (1.9, 0.1, 0.38), DREVO3)                    # lavica
    box(V((-12.4, 0.3, 24.8)), (0.9, 0.3, 1.9), DREVO2)                       # palanda
    box(V((-12.4, 0.62, 24.8)), (0.84, 0.14, 1.8), PLATNO2)
    box(V((-12.4, 1.5, 24.8)), (0.9, 0.3, 1.9), DREVO2)
    box(V((-12.4, 1.82, 24.8)), (0.84, 0.14, 1.8), PLATNO)
    for k in range(3):                                                          # stojan na zbrane pri dverach
        box(V((-6.45, 1.0, 21.0 + k * 0.25)), (0.06, 1.6, 0.06), ZELEZO)
    box(V((-6.4, 0.5, 21.2)), (0.14, 0.08, 0.7), DREVO2)
    sud(-12.2, 21.2)
    # vonku: lavica, sud, stojan na zbrane, lampas
    box(V((-9.5, 0.45, 26.5)), (2.0, 0.1, 0.4), DREVO3)
    sud(-6.3, 26.4)
    box(V((X1 + 0.5, 1.4, DZ - 1.0)), (0.1, 0.12, 0.12), ZELEZO2)


def stena_x(dl, medzery=(), brana=False):
    """jeden mur dlzky dl; lico v z=0. Pre predny mur s branou a strielnami."""
    hl = dl / 2
    if brana:
        lice(-hl, -BR_S / 2)
        lice(BR_S / 2, hl)
        lice(-BR_S / 2, BR_S / 2, y0=BR_V, y1=H, kam=0.0)               # nadpraznie
        # kamenne piliere a drevene rame brany
        for sg in (-1, 1):
            box(V((sg * (BR_S / 2 + 0.4), H / 2, 0.12)), (0.9, H, 0.9), KAMENE[1], k=0.12)
            box(V((sg * (BR_S / 2 - 0.1), BR_V / 2, -0.2)), (0.38, BR_V, 0.38), DREVO2, k=0.1)
            box(V((sg * (BR_S / 2 - 0.1), BR_V / 2, -T + 0.2)), (0.38, BR_V, 0.38), DREVO2, k=0.1)
        box(V((0, BR_V + 0.12, -T / 2)), (BR_S + 0.5, 0.36, T + 0.2), DREVO2, k=0.1)
        box(V((0, BR_V - 0.5, -0.2)), (BR_S, 0.2, 0.2), DREVO2)
    else:
        lice(-hl, hl)
    pas_ochodze(-hl, hl)
    palisada(-hl, hl, medzery)


def mur(kx, kz, ry, dl, medzery=(), brana=False):
    with kadr((kx, 0, kz), ry):
        stena_x(dl, medzery, brana)


def vnutorne_lice(kx, kz, ry, x0, x1):
    """lico muru smerom do nadvoria (kamen nizsie + zrub); kx,kz = bod na vnutornej ploche muru"""
    with kadr((kx, 0, kz), ry):
        lice(x0, x1, jadro=False, kam=1.5)


def fort():
    # ---- mury (vonkajsie lico) ----
    medz = [(c, 1.7) for c in DELA_X]
    mur(0, HD, 0, 2 * HW, medz, brana=True)                         # predny (zapad, brana, strielne)
    mur(0, -HD, math.pi, 2 * HW)                                    # zadny (vychod)
    mur(HW, 0, math.pi / 2, 2 * (HD - 0.5))                         # juh (x+)
    mur(-HW, 0, -math.pi / 2, 2 * (HD - 0.5))                       # sever (x-)
    # ---- vnutorne lica (smerom do nadvoria) ----
    vnutorne_lice(0, HD - T, math.pi, -30.0, -BR_S / 2)         # predny mur zvnutra: smer do -z, s otvorom pre branu
    vnutorne_lice(0, HD - T, math.pi, BR_S / 2, 30.0)
    with kadr((0, 0, HD - T), math.pi):
        lice(-BR_S / 2, BR_S / 2, y0=BR_V, y1=H, jadro=False, kam=0.0)      # nadpraznie nad prechodom
    vnutorne_lice(0, -HD + T, 0, -30.0, 30.0)                   # zadny
    vnutorne_lice(HW - T, 0, -math.pi / 2, -22.5, 22.5)       # x+ vnutri smeruje k -x
    vnutorne_lice(-HW + T, 0, math.pi / 2, -22.5, 22.5)
    # ---- bastiony ----
    for sx in (-1, 1):
        for sz in (-1, 1):
            bastion_lice(sx, sz)
            drevena_veza(sx * 32.4, sz * 24.6)
    # ---- brana: drevena brana-veza nad prechodom ----
    gx = 3.4
    for sg in (-1, 1):
        for zz in (-0.55, -1.85):
            box(V((sg * gx, H + 1.9, zz)), (0.4, 3.8, 0.4), drevo_col(DREVO2, 0.12, 0.0), k=0.1)
    for zz in (-0.55, -1.85):
        box(V((0, H + 3.7, zz)), (gx * 2 + 0.6, 0.3, 0.3), DREVO2)
    for sg in (-1, 1):
        box(V((sg * gx, H + 3.7, -1.2)), (0.3, 0.3, 1.9), DREVO2)
    box(V((0, H + 1.0, -0.4)), (gx * 2, 0.16, 0.16), DREVO)
    strecha_dvojspad(-gx, gx, -2.4, 0.0, H + 3.8, 1.3, drevo_col(PLATNO2, 0.1, 0.0), presah=0.9, os='x')
    vlajka(-gx + 0.2, H + 3.8, -1.2)
    # visiace laterny na brane
    for sg in (-1, 1):
        box(V((sg * 1.8, H + 3.2, -0.5)), (0.34, 0.44, 0.34), ZELEZO2)
    # ---- schody na ochodzu ----
    schody(6.0, 16.0, HD - T - 1.5, HD - T, 1)
    box(V((17.2, H / 2, HD - T - 0.75)), (2.4, H, 1.5), drevo_col(DREVO3, 0.12, 0.1), k=0.1)          # podesta na konci schodov
    schody(-16.0, -6.0, -HD + T, -HD + T + 1.5, -1)
    # ---- strazny dom ----
    straznica()
    # ---- rekvizity na bastionoch: sudy, gulky ----
    for sx in (-1, 1):
        sud(sx * 35.1, 27.0, H)
        sud(sx * 33.9, 27.5, H)
        sud(sx * 35.2, -26.8, H)
        gule_hromada(sx * 31.2, 29.1, H)
    for xc in (-14.0, 14.0):
        gule_hromada(xc + 1.9, 29.0, H, 4)
        sud(xc - 1.8, 28.9, H)
    # ---- dolne rekvizity: debny a sudy pri brane, lampy, kose na ohen ----
    for (x, z, ry) in ((-26.0, 25.0, 0.1), (-24.8, 23.8, 0.4)):
        box(V((x, 0.5, z)), (0.95, 0.95, 0.95), DREVO, ry=ry, k=0.12)
        box(V((x, 0.97, z)), (1.0, 0.1, 1.0), DREVO2, ry=ry)
    sud(-27.5, 24.2)
    sud(-26.9, 22.7)
    for x, z in ((-12.0, HD - 4), (12.0, HD - 4), (0.0, -HD + 6), (3.0, 2.0)):
        lampa(x, z)
    for sg in (-1, 1):
        kos_ohna(sg * 4.0, HD - T - 1.3, 3.2)
    for x in (-30.0, -24.0, 24.0, 30.0):
        fakla(x, HD - 2.2, H + 0.6 + 0.55)
    # hlavna vlajka v nadvori
    vlajka(3.0, 0.0, -9.0)


def postav(lod):
    S.lod = lod
    nacitaj(77)
    S.kol = []
    b = Cast('fort_lod1' if lod else 'fort')
    S.budova = b
    S.O, S.FR = b, []
    fort()
    return b


def main():
    zaklad()
    P.MAT = P.MAT
    a = postav(False)
    tri_hi = a.tri
    b = postav(True)
    tri_lo = b.tri
    dokonci()
    os.makedirs(VON, exist_ok=True)
    cesta = os.path.join(VON, 'fort.glb')
    bpy.ops.export_scene.gltf(filepath=cesta, export_format='GLB', export_yup=True, export_texcoords=False,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
    info = {"verzia": 1, "jednotky": "m", "rozmer": [2 * HW, 2 * HD, H + PAL], "ochodza": H, "trojuholniky": tri_hi, "trojuholniky_lod": tri_lo,
            "delaX": list(DELA_X), "poznamka": "kolizie a dvere su v src/ostrovy/osada_stavby.js (sekcia 11, citadela); tento model je len vzhlad"}
    with open(os.path.join(VON, 'fort.json'), 'w', encoding='utf-8') as f:
        json.dump(info, f, ensure_ascii=False, indent=1)
    print('HOTOVO', cesta, os.path.getsize(cesta), 'B  tri hi/lod', tri_hi, tri_lo)


main()
