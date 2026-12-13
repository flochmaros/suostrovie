# Spolocne stavebne pomocky budov osady: obvod z kamena/dreva, zaklad, rohy, dlazba, strecha z trupu, strieska, veza...
import math
from osada_prvky import *
import osada_prvky as PV

STR = {'+z': ((0, 1), 0.0), '-z': ((0, -1), math.pi), '+x': ((1, 0), math.pi / 2), '-x': ((-1, 0), -math.pi / 2)}


def obvod(W, D, H, t, otv=None, kamen=True, y0=0.0, v_od=0.0, hrube=False, jadro=None, smer='h', vnutri=True, vynechaj=(), sivost=0.0, farba=None):
    """4 steny obdlznika WxD: vonkajsia plocha na obvode, hrubka t dovnutra; otv = {'+z': [otvory...]}; u = doprava pri pohlade zvonku"""
    otv = otv or {}
    for nm in ('+z', '-z', '+x', '-x'):
        if nm in vynechaj:
            continue
        n, th = STR[nm]
        Lw = W if nm in ('+z', '-z') else D - 2 * t
        cx = n[0] * W / 2 if nm in ('+x', '-x') else 0.0
        cz = n[1] * D / 2 if nm in ('+z', '-z') else 0.0
        with kadr((cx, y0, cz), th):
            if kamen:
                kamen_stena(Lw, H, t, otv.get(nm, ()), vnutri, hrube, v_od, jadro)
            else:
                drevo_stena(Lw, H, t, otv.get(nm, ()), smer, v_od, farba, sivost)


def rohy(W, D, y0, y1, t, vynech=0.0):
    """tesane nárožné kamene, striedavo dlhé po x a po z; vyssie par opadanych"""
    if S.lod:
        return
    n = int((y1 - y0) / 0.42)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for i in range(n):
                if i > n - 3 and S.rnd.random() < vynech:
                    continue
                a = 0.9 if (i + (sx > 0) + (sz > 0)) % 2 else min(t + 0.05, 0.7)
                c = min(t + 0.05, 0.7) if a == 0.9 else 0.9
                cx = sx * (W / 2 + 0.05 - a / 2)
                cz = sz * (D / 2 + 0.05 - c / 2)
                box(V((cx, y0 + 0.21 + i * 0.42, cz)), (a, 0.4, c), kamen_col, bev=0.04, k=0.1)


def zaklad_obvod(W, D, t, hlbka=1.6, odsad=0.1):
    """kamenny sokel pod budovou (zasahuje pod podlahu, kryje nerovny teren)"""
    obvod(W + 2 * odsad, D + 2 * odsad, 0.0, t + odsad, kamen=True, v_od=-hlbka, hrube=True, vnutri=False)
    box(V((0, -hlbka / 2 - 0.15, 0)), (W - 0.1, hlbka - 0.3, D - 0.1), MALTA)


def dlazba(W, D, y=0.0, x0=0.0, z0=0.0, hrub=0.3, farba=None, kolider=True, otvor=None):
    """kamenna podlaha z platni; otvor = (xa, xb, za, zb) v suradniciach kadra (nie relativne k stredu)"""
    if otvor:
        xa, xb, za, zb = otvor
        rs = [(x0 - W / 2, x0 + W / 2, z0 - D / 2, za), (x0 - W / 2, x0 + W / 2, zb, z0 + D / 2), (x0 - W / 2, xa, za, zb), (xb, x0 + W / 2, za, zb)]
    else:
        rs = [(x0 - W / 2, x0 + W / 2, z0 - D / 2, z0 + D / 2)]
    for (a, b, c, d) in rs:
        if b - a < 0.05 or d - c < 0.05:
            continue
        box(V(((a + b) / 2, y - hrub / 2 - 0.02, (c + d) / 2)), (b - a, hrub - 0.04, d - c), MALTA, k=0.06)
        if kolider:
            kolizia(V(((a + b) / 2, y - hrub / 2, (c + d) / 2)), (b - a, hrub, d - c))
    if S.lod:
        return
    dz = 1.0 * S.bs * 1.6
    z = z0 - D / 2
    ri = 0
    while z < z0 + D / 2 - 0.05:
        h = min(R(0.7, 1.1) * S.bs * 1.6, z0 + D / 2 - z)
        if z0 + D / 2 - z - h < 0.3:
            h = z0 + D / 2 - z
        x = x0 - W / 2 - (R(0, 0.5) if ri % 2 else 0)
        while x < x0 + W / 2 - 0.02:
            w = R(0.7, 1.3) * S.bs * 1.6
            a, b = max(x, x0 - W / 2), min(x + w, x0 + W / 2)
            cx, cz = (a + b) / 2, z + h / 2
            hole = otvor and otvor[0] - 0.2 < cx < otvor[1] + 0.2 and otvor[2] - 0.2 < cz < otvor[3] + 0.2
            if b - a > 0.15 and not hole:
                box(V((cx, y - 0.012 + R(-0.004, 0.004), cz)), (b - a - 0.03, 0.04, h - 0.03), farba or kamen_col, bev=0.008)
            x += w
        z += h
        ri += 1


def poklop(meno, x, z, sirka=1.2, dlzka=1.2, y=0.0, vedie_do=-3.0):
    """podlahovy poklop s pivotom v pante na -x hrane; samostatny objekt <meno> (dieta budovy)"""
    b = S.budova
    otvor_info('poklop', (x, z), (sirka, dlzka), y, 'vedie do ' + str(vedie_do))
    if S.lod:
        with kadr((x - sirka / 2, y, z)):
            box(V((sirka / 2, 0.02, 0)), (sirka, 0.06, dlzka), DREVO3)
        return
    wp = T(V((x - sirka / 2, y, z)))
    c = Cast(meno, tuple(wp), b, (0, yaw(), 0))
    with v_casti(c):
        n = max(3, int(dlzka / 0.17))
        for i in range(n):
            box(V((sirka / 2, 0.025, -dlzka / 2 + (i + 0.5) * dlzka / n)), (sirka - 0.02, 0.07, dlzka / n - 0.012), drevo_col(DREVO3, 0.14, 0.2))
        for xx in (0.2, sirka - 0.2):
            box(V((xx, 0.075, 0)), (0.1, 0.03, dlzka * 0.95), DREVO2)
        kruh((sirka * 0.8, 0.09, 0), (0, 1, 0), 0.09, 0.016, ZELEZO2, 10)
        box(V((0.03, 0.09, 0)), (0.08, 0.02, dlzka * 0.9), ZELEZO2)
    PV.POHYBLIVE.append(meno)
    PV.OTVORY[-1]["objekt"] = meno
    PV.OTVORY[-1]["pant"] = [round(wp.x, 3), round(wp.y, 3), round(wp.z, 3)]
    PV.OTVORY[-1]["os"] = 'z'
    PV.OTVORY[-1]["uhol"] = 1.75
    PV.OTVORY[-1]["zaklad_y"] = round(yaw(), 4)


def pivnica(xa, xb, za, zb, hl, steny=('+x', '+z', '-x', '-z'), hrub=0.6, otv=None):
    """kamenna komora pod podlahou: x od xa do xb, z od za do zb, hlbka hl; steny = ktore vlastne steny postavit (ostatne su zakladom budovy)"""
    sx, sz = xb - xa, zb - za
    cx, cz = (xa + xb) / 2, (za + zb) / 2
    dlazba(sx, sz, -hl, cx, cz, hrub=0.3)
    otv = otv or {}
    for nm in steny:
        n, th = STR[nm]
        Lw = sx if nm in ('+z', '-z') else sz
        px = cx + n[0] * sx / 2 if nm in ('+x', '-x') else cx
        pz = cz + n[1] * sz / 2 if nm in ('+z', '-z') else cz
        with kadr((px, -hl, pz), th + math.pi):          # pohlad zvnutra komory: stena je za plochou
            kamen_stena(Lw, hl, hrub, otv.get(nm, ()), False, True)


def hlava_trpezu():
    pass
C0 = math.cos(1.38)


def _prof(a):
    return (math.cos(a) - C0) / (1 - C0)


def trup_strecha(dlzka, sirka, vyska, y=0.0, os='x', farba=DREVO3, sekcie=14, pasy=18, hrub=0.1, zuzenie=0.5, rebra=7, na_stenu=None, vynech=None, spodok=False):
    """prevrateny trup lode (spodok otvoreny): dlzka po osi, sirka, vyska v strede nad okrajom y.
    na_stenu=(z_steny, y_steny): okraj sa vypocita tak, aby plocha trupu v rovine steny z_steny lezala na y_steny.
    vynech(si, pi) -> True = tuto dosku vynechat (vidno rebra)."""
    if na_stenu:
        zw, yw = na_stenu
        aw = math.asin(min(0.999, zw / (sirka / 2) * math.sin(1.38)))
        y = yw + 0.05 - vyska * _prof(aw)
    def stavaj():
        bod = []
        for si in range(sekcie + 1):
            z = (si / sekcie - 0.5) * dlzka
            q = abs(2 * z / dlzka)
            f = 1 - zuzenie * q ** 3
            hh = vyska * (1 - 0.25 * q ** 3)
            bod.append([V((z, y + hh * _prof(a), (sirka / 2) * f * math.sin(a) / math.sin(1.38)))
                        for a in [(pi / pasy - 0.5) * 2 * 1.38 for pi in range(pasy + 1)]])
        def dnu(p):
            c = V((p.x, y + 0.6 * vyska * 0.0, 0))
            d = p - c
            return c + d * (1 - hrub / max(0.5, d.length))
        vn = [[dnu(p) for p in r] for r in bod]
        for si in range(sekcie):
            sx = V(((bod[si][0].x + bod[si + 1][0].x) / 2, y + vyska * 0.4, 0))
            for pi in range(pasy):
                if vynech and vynech(si, pi):
                    continue
                shade = (pi % 3) * 0.05 + S.rnd.uniform(-0.05, 0.05)
                base = mix(farba, PLAVNE, 0.25 if pi % 2 else 0.0)
                tvar([bod[si][pi], bod[si + 1][pi], bod[si + 1][pi + 1], bod[si][pi + 1]], [[0, 1, 2, 3]], jas(base, 1 + shade), 0.04, stred=sx)
                tvar([vn[si][pi], vn[si + 1][pi], vn[si + 1][pi + 1], vn[si][pi + 1]], [[0, 1, 2, 3]], jas(DREVO2, 1 + shade), 0.04, stred=sx, dnu=True)
            for e in (0, pasy):
                tvar([bod[si][e], bod[si + 1][e], vn[si + 1][e], vn[si][e]], [[0, 1, 2, 3]], DREVO2, 0.05, stred=sx)
        sx = V((0, y + vyska * 0.4, 0))
        for e in (0, sekcie):
            for pi in range(pasy):
                tvar([bod[e][pi], bod[e][pi + 1], vn[e][pi + 1], vn[e][pi]], [[0, 1, 2, 3]], DREVO2, 0.05, stred=sx)
        # rebra a kyl
        if not S.lod and rebra:
            for k in range(rebra):
                zz = (k / (rebra - 1) - 0.5) * dlzka * 0.86
                q = abs(2 * zz / dlzka)
                f = 1 - zuzenie * q ** 3
                hh = vyska * (1 - 0.25 * q ** 3)
                rur([(zz, y + hh * _prof(a) - 0.02, (sirka / 2) * f * math.sin(a) / math.sin(1.38) * 0.965) for a in (-1.38, -1.0, -0.5, 0, 0.5, 1.0, 1.38)], [0.07] * 7, DREVO2, 4)
        box(V((0, y + vyska + 0.02, 0)), (dlzka * 0.97, 0.16, 0.3), DREVO2, bev=0.03)
    if os == 'z':
        with kadr((0, 0, 0), -math.pi / 2):
            stavaj()
    else:
        stavaj()


def gula_strecha_ihlan(W, D, y, vyska, farba=SINDEL, presah=0.35):
    """ihlanova strecha (4 plochy z dosiek), napr. nad vezou"""
    a, b = W / 2 + presah, D / 2 + presah
    hr = V((0, y + vyska, 0))
    rohy_ = [V((-a, y - presah * 0.4, -b)), V((a, y - presah * 0.4, -b)), V((a, y - presah * 0.4, b)), V((-a, y - presah * 0.4, b))]
    for i in range(4):
        p, q = rohy_[i], rohy_[(i + 1) % 4]
        n = 7
        for k in range(n):
            t0, t1 = k / n, (k + 1) / n
            p0 = p + (hr - p) * t0
            q0 = q + (hr - q) * t0
            p1 = p + (hr - p) * t1
            q1 = q + (hr - q) * t1
            tvar([p0, q0, q1, p1], [[0, 1, 2, 3]], drevo_col(farba, 0.16, 0.25 + R(-0.1, 0.2)), 0, stred=V((0, y, 0)))
            tvar([p0, q0, q1, p1], [[0, 1, 2, 3]], DREVO2, 0, stred=V((0, y, 0)), dnu=True)


def okruh_lana(x, y, z):
    pass
