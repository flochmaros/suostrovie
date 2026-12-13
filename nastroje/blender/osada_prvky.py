# Stavebne prvky osady: kamenne a drevene steny s otvormi, dvere (pohyblive), okna, podlahy, schody, strechy, kovania.
# Steny sa kreslia v lokalnom kadre: u = doprava (pohlad zvonku), v = hore, w = von; vonkajsia plocha je w = 0, stena zasahuje do w < 0.
import math
from osada_pomoc import *
import osada_pomoc as P

JSON = {}            # vysledok pre budovy.json (naplni osada_budovy.py)
DVERE = []           # dvere aktualnej budovy
SCHODY = []
OTVORY = []
POHYBLIVE = []


def reset_budova():
    S.ndv = 0; S.kol.clear(); DVERE.clear(); SCHODY.clear(); OTVORY.clear(); POHYBLIVE.clear()


# ---------- otvory ----------
class Otvor:
    def __init__(s, u, v0, sirka, vyska, typ='okno', **kw):
        s.u, s.v0, s.w, s.h, s.typ, s.kw = u, v0, sirka, vyska, typ, kw
        s.rect = (u - sirka / 2, u + sirka / 2, v0, v0 + vyska)


def okno(u, v0=1.1, sirka=0.9, vyska=1.2, **kw):
    return Otvor(u, v0, sirka, vyska, 'okno', **kw)


def dvere(u, sirka=1.3, vyska=2.25, **kw):
    return Otvor(u, 0.0, sirka, vyska, 'dvere', **kw)


def vrata(u, sirka=2.6, vyska=2.8, **kw):
    return Otvor(u, 0.0, sirka, vyska, 'vrata', **kw)


def priechod(u, sirka=1.4, vyska=2.3, **kw):            # otvor bez krídla
    return Otvor(u, 0.0, sirka, vyska, 'priechod', **kw)


def strielna(u, v0=1.2, **kw):
    return Otvor(u, v0, 0.34, 0.9, 'strielna', **kw)


def rozrez(L, H, otvory, v_od=0.0):
    rs = [o.rect if isinstance(o, Otvor) else o for o in otvory]
    xs = sorted({-L / 2, L / 2} | {min(max(r[0], -L / 2), L / 2) for r in rs} | {min(max(r[1], -L / 2), L / 2) for r in rs})
    out = []
    for a, b in zip(xs, xs[1:]):
        if b - a < 1e-3:
            continue
        m = (a + b) / 2
        cov = sorted((r[2], r[3]) for r in rs if r[0] < m < r[1])
        y = v_od
        for v0, v1 in cov:
            if v0 > y + 1e-3:
                out.append((a, b, y, v0))
            y = max(y, v1)
        if y < H - 1e-3:
            out.append((a, b, y, H))
    return out


# ---------- kamenna stena ----------
def _blok(u0, u1, v0, v1, wb, sg, d, hrube):
    """jeden kamen: ploska predna + skosene boky (sg = +1 von, -1 dovnutra)"""
    g, i = 0.02, 0.03
    wf = wb + sg * d
    b = [(u0 + g, v0 + g), (u1 - g, v0 + g), (u1 - g, v1 - g), (u0 + g, v1 - g)]
    f = [(u0 + g + i, v0 + g + i), (u1 - g - i, v0 + g + i), (u1 - g - i, v1 - g - i), (u0 + g + i, v1 - g - i)]
    vs = [V((x, y, wb)) for x, y in b] + [V((x, y, wf)) for x, y in f]
    fs = [[4, 5, 6, 7]]
    if hrube:
        fs += [[3, 2, 6, 7]]                      # hore skos
    else:
        fs += [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
    return vs, fs


def kamen_panel(u0, u1, v0, v1, wb, sg=1, hrube=False, vyska=(0.26, 0.38), sirka=(0.5, 1.0), hlbka=(0.015, 0.07), medzery=0.0):
    if u1 - u0 < 0.12 or v1 - v0 < 0.1:
        return
    if hrube:
        vyska, sirka = (0.5, 0.7), (0.9, 1.5)
    k_ = S.bs * 1.45
    vyska = (vyska[0] * k_, vyska[1] * k_)
    sirka = (sirka[0] * k_, sirka[1] * k_)
    v = v0
    riadok = 0
    while v < v1 - 0.05:
        h = R(*vyska)
        if v1 - (v + h) < 0.15:
            h = v1 - v
        h = min(h, v1 - v)
        u = u0 - (R(0.1, sirka[0]) if riadok % 2 else 0)
        while u < u1 - 0.01:
            w = R(*sirka)
            a, b = max(u, u0), min(u + w, u1)
            if b - a > 0.12 and S.rnd.random() > medzery:
                vs, fs = _blok(a, b, v, v + h, wb, sg, R(*hlbka), hrube)
                tvar(vs, fs, kamen_col, 0, False, stred=V(((a + b) / 2, v + h / 2, wb - sg * 0.5)))
            u += w
        v += h
        riadok += 1


def kamen_stena(L, H, t, otvory=(), vnutri=True, hrube=False, v_od=0.0, jadro=None):
    """stena sirky L (u od -L/2 do L/2), vysky v_od..H, hrubky t (w od -t do 0)"""
    for (u0, u1, v0, v1) in rozrez(L, H, otvory, v_od):
        c = V(((u0 + u1) / 2, (v0 + v1) / 2, -t / 2 - 0.01))
        box(c, (u1 - u0, v1 - v0, t - 0.02), jadro or MALTA, k=0.08, kol=False)
        kolizia(V(((u0 + u1) / 2, (v0 + v1) / 2, -t / 2)), (u1 - u0, v1 - v0, t))
        if not S.lod:
            kamen_panel(u0, u1, v0, v1, -0.02, 1, hrube)
            if vnutri:
                kamen_panel(u0, u1, v0, v1, -t + 0.01, -1, True, hlbka=(0.01, 0.035), medzery=0.08)
    for o in otvory:
        if isinstance(o, Otvor):
            dekor_otvoru(o, t)


# ---------- drevena stena ----------
def drevo_stena(L, H, t=0.1, otvory=(), smer='h', v_od=0.0, farba=None, sivost=0.0):
    farba = farba or DREVO3
    for (u0, u1, v0, v1) in rozrez(L, H, otvory, v_od):
        c = V(((u0 + u1) / 2, (v0 + v1) / 2, -t / 2))
        box(c, (u1 - u0, v1 - v0, t), DREVO2, k=0.08)
        kolizia(V(((u0 + u1) / 2, (v0 + v1) / 2, -t / 2 + 0.005)), (u1 - u0, v1 - v0, t + 0.1))
        if S.lod:
            continue
        _dosky(u0, u1, v0, v1, 0.0, 1, smer, farba, sivost)
        _dosky(u0, u1, v0, v1, -t, -1, 'v' if smer == 'h' else 'h', farba, sivost + 0.1)
    for o in otvory:
        if isinstance(o, Otvor):
            dekor_otvoru(o, t, drevo=True)


def _dosky(u0, u1, v0, v1, wb, sg, smer, farba, sivost):
    if smer == 'h':
        h = 0.19
        n = max(1, int(round((v1 - v0) / h)))
        h = (v1 - v0) / n
        for i in range(n):
            u = u0
            while u < u1 - 0.02:
                dl = R(1.4, 2.8)
                b = min(u + dl, u1)
                if u1 - b < 0.3:
                    b = u1
                d = R(0.025, 0.05)
                box(V(((u + b) / 2, v0 + (i + 0.5) * h, wb + sg * d / 2 - sg * 0.01)), (b - u - 0.012, h - 0.012, d + 0.02), drevo_col(farba, 0.14, sivost + R(0, 0.25)))
                u = b
    else:
        w = 0.2
        n = max(1, int(round((u1 - u0) / w)))
        w = (u1 - u0) / n
        for i in range(n):
            v = v0
            while v < v1 - 0.02:
                dl = R(1.2, 2.6)
                b = min(v + dl, v1)
                if v1 - b < 0.3:
                    b = v1
                d = R(0.025, 0.045)
                box(V((u0 + (i + 0.5) * w, (v + b) / 2, wb + sg * d / 2 - sg * 0.01)), (w - 0.012, b - v - 0.012, d + 0.02), drevo_col(farba, 0.14, sivost + R(0, 0.25)))
                v = b


# ---------- dekor otvorov (ramy, parapety, okenice, mreze) ----------
def dekor_otvoru(o, t, drevo=False):
    u0, u1, v0, v1 = o.rect
    um = o.u
    kamen = not drevo
    if o.typ in ('dvere', 'vrata', 'priechod'):
        # nadpraznie + zárubne
        if kamen:
            box(V((um, v1 + 0.14, -t / 2)), (o.w + 0.5, 0.28, t + 0.1), KAMENE[1], bev=0.04, k=0.1)
            for s in (-1, 1):
                box(V((um + s * (o.w / 2 + 0.08), (v0 + v1) / 2, -t / 2)), (0.16, v1 - v0, t + 0.06), KAMENE[0], bev=0.03, k=0.1)
        else:
            box(V((um, v1 + 0.06, -t / 2)), (o.w + 0.3, 0.14, t + 0.12), DREVO2, k=0.1)
            for s in (-1, 1):
                box(V((um + s * (o.w / 2 + 0.05), (v0 + v1) / 2, -t / 2)), (0.12, v1 - v0, t + 0.1), DREVO2, k=0.1)
        if kamen:
            box(V((um, v0 + 0.04, -t / 2)), (o.w + 0.2, 0.08, t + 0.04), KAMENE[2], bev=0.02)     # prah
        if o.typ in ('dvere', 'vrata'):
            krido(o, t)
    elif o.typ == 'okno':
        okno_dekor(o, t, kamen)
    elif o.typ == 'strielna':
        box(V((um, v0 - 0.04, -t / 2)), (0.5, 0.08, t + 0.04), KAMENE[1], bev=0.02)
        box(V((um, v1 + 0.06, -t / 2)), (0.5, 0.12, t + 0.04), KAMENE[1], bev=0.02)


def okno_dekor(o, t, kamen):
    u0, u1, v0, v1 = o.rect
    um, w, h = o.u, o.w, o.h
    rm = DREVO2
    if kamen:
        box(V((um, v0 - 0.06, -t / 2 + 0.03)), (w + 0.4, 0.12, t + 0.12), KAMENE[2], bev=0.03)
        box(V((um, v1 + 0.08, -t / 2)), (w + 0.34, 0.16, t + 0.08), KAMENE[1], bev=0.03)
    else:
        box(V((um, v0 - 0.03, -t / 2)), (w + 0.2, 0.07, t + 0.16), DREVO2)
        box(V((um, v1 + 0.04, -t / 2)), (w + 0.2, 0.08, t + 0.12), DREVO2)
        for s in (-1, 1):
            box(V((um + s * (w / 2 + 0.03), (v0 + v1) / 2, -t / 2)), (0.07, h + 0.1, t + 0.1), DREVO2)
    if o.kw.get('mreza') or o.kw.get('mreza_okna'):                     # zelezne tyce
        n = max(3, int(w / 0.14))
        for i in range(n):
            x = um - w / 2 + (i + 0.5) * w / n
            valec((x, v0, -t * 0.4), (x, v1, -t * 0.4), 0.014, ZELEZO2, strany=5)
        for y in (v0 + 0.1, v1 - 0.1):
            box(V((um, y, -t * 0.4)), (w, 0.03, 0.03), ZELEZO2)
    elif not S.lod:
        # drevena zaclonka / rám stredu + okenice
        box(V((um, (v0 + v1) / 2, -t * 0.55)), (w, 0.035, 0.05), rm)
        box(V((um, (v0 + v1) / 2, -t * 0.55)), (0.035, h, 0.05), rm)
        if o.kw.get('okenice', True):
            otv = o.kw.get('okenica_otvorena', S.rnd.random() < 0.55)
            for s in (-1, 1):
                if otv:                               # okenica rozovrena k stene
                    cx = um + s * (w / 2 + 0.22)
                    _okenica(cx, (v0 + v1) / 2, 0.075, 0.42, h, 0.04, 'v', -1 if s < 0 else 1)
                else:
                    _okenica(um + s * (w / 4 + 0.01), (v0 + v1) / 2, 0.09, w / 2 - 0.02, h, 0.04, 'v', 0)


def _okenica(cx, cy, cz, sw, h, d, smer, sklon):
    n = max(2, int(sw / 0.11))
    for i in range(n):
        x = cx - sw / 2 + (i + 0.5) * sw / n
        box(V((x, cy, cz + d / 2)), (sw / n - 0.006, h, d), drevo_col(DREVO3, 0.15, 0.1))
    for y in (cy - h * 0.3, cy + h * 0.3):
        box(V((cx, y, cz + d + 0.01)), (sw, 0.06, 0.02), DREVO2)


# ---------- dvere (pohyblive krídlo) ----------
def krido(o, t):
    """samostatny objekt <budova>_dvere_<n> s pivotom v pante (lokalne osi = osi steny)"""
    b = S.budova
    if o.typ == 'vrata':
        lista = [(o.u - o.w / 2, 1, o.w / 2), (o.u + o.w / 2, -1, o.w / 2)]
    elif o.kw.get('pant', 1) == 1:
        lista = [(o.u - o.w / 2, 1, o.w)]
    else:
        lista = [(o.u + o.w / 2, -1, o.w)]
    for ux, sm, sir in lista:
        S.ndv += 1
        meno = o.kw.get('meno') or '%s_dvere_%d' % (b.meno, S.ndv)
        wp = T(V((ux, o.v0, -t / 2)))
        ry = yaw()
        sk, vk = sir - 0.02, o.h - 0.04
        if not S.lod:
            c = Cast(meno, tuple(wp), b, (0, ry, 0))
            with v_casti(c):
                _krido_geom(sm, sk, vk, o.kw.get('zelezne', False), o.kw.get('mreza', False))
            c0 = T(V((o.u, o.v0 + o.h / 2, -t / 2)))
            DVERE.append({
                "id": meno, "pant": [round(wp.x, 3), round(wp.y, 3), round(wp.z, 3)], "sirka": round(sk, 3), "vyska": round(vk, 3),
                "zaklad_y": round(ry, 4), "smer": (-sm if o.kw.get('von') else sm), "uhol": 1.75, "otvaranie": "von" if o.kw.get('von') else "dovnutra", "mreza": bool(o.kw.get('mreza', False)), "zelezne": bool(o.kw.get('zelezne', False)),
                "von": [round(math.sin(ry), 3), round(math.cos(ry), 3)],
                "zamok": bool(o.kw.get('zamok', False)), "typ": o.typ,
                "otvor": {"stred": [round(c0.x, 3), round(c0.y, 3), round(c0.z, 3)], "sirka": round(o.w, 3), "vyska": round(o.h, 3)},
            })
            POHYBLIVE.append(meno)
        else:
            box(V((ux + sm * sk / 2, o.v0 + vk / 2, -t / 2)), (sk, vk, 0.07), DREVO3)


def _krido_geom(sm, sirka, vyska, zelezne, mreza):
    """lokalne: pant v x=0, krídlo smeruje do sm*x, hrubka 0.07 (z), rest = zatvorene"""
    if mreza:
        nb = max(4, int(sirka / 0.11))
        for i in range(nb + 1):
            box(V((sm * i * sirka / nb, vyska / 2, 0)), (0.03, vyska, 0.03), ZELEZO2)
        for y in (0.08, vyska * 0.5, vyska - 0.08):
            box(V((sm * sirka / 2, y, 0)), (sirka, 0.06, 0.06), ZELEZO)
        box(V((sm * 0.02, vyska / 2, 0)), (0.06, vyska, 0.06), ZELEZO)
        box(V((sm * (sirka - 0.03), vyska / 2, 0)), (0.06, vyska, 0.06), ZELEZO)
        box(V((sm * (sirka - 0.25), vyska * 0.5, 0.05)), (0.16, 0.22, 0.05), ZELEZO2)
        for y in (vyska * 0.2, vyska * 0.8):
            kruh((sm * 0.04, y, 0.0), (0, 1, 0), 0.04, 0.016, ZELEZO2, 8)
        return
    n = max(3, int(sirka / 0.16))
    w = sirka / n
    for i in range(n):
        x = sm * (i + 0.5) * w
        box(V((x, vyska / 2, 0)), (w - 0.008, vyska, 0.065), drevo_col(DREVO3 if not zelezne else ZELEZO, 0.13, 0.12 if not zelezne else 0))
    if mreza:
        return
    for y in (vyska * 0.2, vyska * 0.8):
        box(V((sm * sirka / 2, y, 0.045)), (sirka * 0.96, 0.12, 0.03), DREVO2)
    # preco: sikma vzpera
    box(V((sm * sirka / 2, vyska / 2, 0.065)), (sirka * 1.05, 0.1, 0.025), DREVO2, rot=(0, 0, sm * math.atan2(vyska * 0.6, sirka) * -1))
    for y in (vyska * 0.2, vyska * 0.8):                           # panty
        box(V((sm * sirka * 0.2, y, 0.075)), (sirka * 0.42, 0.05, 0.012), ZELEZO2)
        kruh((sm * 0.04, y, 0.0), (0, 1, 0), 0.04, 0.016, ZELEZO2, 8)
    if not S.lod:
        for i in range(5):
            for y in (vyska * 0.2, vyska * 0.8):
                box(V((sm * (0.1 + i * sirka * 0.17), y, 0.082)), (0.03, 0.03, 0.012), ZELEZO)
        box(V((sm * (sirka - 0.18), vyska * 0.5, 0.05)), (0.12, 0.2, 0.025), ZELEZO2)           # zamok
        kruh((sm * (sirka - 0.3), vyska * 0.46, 0.06), (0, 0, 1), 0.05, 0.012, ZELEZO, 8)         # kruh na tahanie


# ---------- podlahy a stropy ----------
def podlaha(y, W, D, otvor=None, hrubka=0.25, farba=None, kolider=True, x0=0.0, z0=0.0):
    """drevena podlaha (trámy + dosky); otvor = (x0, x1, z0, z1) lokalne"""
    farba = farba or DREVO3
    rects = []
    if otvor:
        ox0, ox1, oz0, oz1 = otvor
        rects = [(-W / 2, W / 2, -D / 2, oz0), (-W / 2, W / 2, oz1, D / 2), (-W / 2, ox0, oz0, oz1), (ox1, W / 2, oz0, oz1)]
    else:
        rects = [(-W / 2, W / 2, -D / 2, D / 2)]
    for (a, b, c, d) in rects:
        if b - a < 0.05 or d - c < 0.05:
            continue
        box(V((x0 + (a + b) / 2, y - hrubka / 2 - 0.03, z0 + (c + d) / 2)), (b - a, hrubka - 0.06, d - c), DREVO2, k=0.08)
        if kolider:
            kolizia(V((x0 + (a + b) / 2, y - hrubka / 2, z0 + (c + d) / 2)), (b - a, hrubka, d - c))
        if not S.lod:
            n = max(1, int(round((d - c) / 0.2)))
            dz = (d - c) / n
            for i in range(n):
                u = a
                while u < b - 0.02:
                    e = min(u + R(1.6, 3.2), b)
                    if b - e < 0.3:
                        e = b
                    box(V((x0 + (u + e) / 2, y - 0.03, z0 + c + (i + 0.5) * dz)), (e - u - 0.01, 0.06, dz - 0.012), drevo_col(farba, 0.14, R(0, 0.2)))
                    u = e
    # traverzy pod podlahou
    if not S.lod:
        for i in range(int(D / 1.2)):
            zz = -D / 2 + (i + 0.5) * D / int(D / 1.2)
            if otvor and otvor[2] - 0.1 < zz < otvor[3] + 0.1:
                continue
            box(V((x0, y - hrubka + 0.05, z0 + zz)), (W, 0.16, 0.14), DREVO2)


def otvor_info(typ, c, s, y, poznamka=''):
    OTVORY.append({"typ": typ, "c": [round(c[0], 3), round(y, 3), round(c[1], 3)], "s": [round(s[0], 3), round(s[1], 3)], "poznamka": poznamka})


# ---------- schody ----------
def schody(x0, z0, y0, smer, n, sirka, vstup, krok=0.23, hlbka=0.30, zaklad=None, farba=None, kamenne=False, zabradlie=True, id=''):
    """stupne po osi smer ('+x','-x','+z','-z'), prvy stupen zacina v (x0,z0); y0 = podlaha dole, vstup = vyska hore"""
    farba = farba or (KAMENE[0] if kamenne else DREVO3)
    ang = {'+x': 0.0, '-x': math.pi, '+z': -math.pi / 2, '-z': math.pi / 2}[smer]
    dolu = zaklad if zaklad is not None else y0 - 0.1
    krok = (vstup - y0) / n
    with kadr((x0, 0, z0), ang):
        for i in range(n):
            top = y0 + (i + 1) * krok
            if kamenne:
                box(V(((i + 0.5) * hlbka, (top + dolu) / 2, 0)), (hlbka, top - dolu, sirka), farba, bev=0.015, k=0.1)
            else:
                box(V(((i + 0.5) * hlbka, (top + dolu) / 2 - 0.01, 0)), (hlbka - 0.01, top - dolu - 0.02, sirka), drevo_col(farba, 0.14, 0.1))
        if zabradlie and not S.lod:
            for sg in (-1, 1):
                box(V((n * hlbka / 2, y0 + n * krok / 2 + 0.95, sg * (sirka / 2 + 0.03))), (n * hlbka, 0.07, 0.07), DREVO2, rot=(0, 0, math.atan2(n * krok, n * hlbka)))
                for i in range(0, n + 1, 2):
                    yy = y0 + i * krok
                    box(V((i * hlbka, yy + 0.5, sg * (sirka / 2 + 0.03))), (0.06, 1.0, 0.06), DREVO2)
    dx, dz = {'+x': (1, 0), '-x': (-1, 0), '+z': (0, 1), '-z': (0, -1)}[smer]
    # v lokalnom (aktualnom) kadre -> svet
    od = T(V((x0, y0, z0)))
    do = T(V((x0 + dx * n * hlbka, vstup, z0 + dz * n * hlbka)))
    SCHODY.append({"id": id, "od": [round(od.x, 3), round(y0, 3), round(od.z, 3)], "do": [round(do.x, 3), round(vstup, 3), round(do.z, 3)], "sirka": round(sirka, 3),
                   "kolizia": False, "stupne": n})


def rebrik(x, z, y0, y1, smer_von, sirka=0.5):
    """rebrik; smer_von = 'z' => od steny smeruje +z"""
    for sg in (-1, 1):
        box(V((x + sg * sirka / 2, (y0 + y1) / 2, z)), (0.07, y1 - y0, 0.06), DREVO2)
    for i in range(int((y1 - y0) / 0.3)):
        valec((x - sirka / 2, y0 + 0.2 + i * 0.3, z), (x + sirka / 2, y0 + 0.2 + i * 0.3), 0.022, DREVO3, strany=5) if False else \
            box(V((x, y0 + 0.2 + i * 0.3, z)), (sirka, 0.04, 0.05), DREVO3)
    w = T(V((x, 0, z)))
    SCHODY.append({"id": "rebrik", "typ": "rebrik", "od": [round(w.x, 3), y0, round(w.z, 3)], "do": [round(w.x, 3), y1, round(w.z, 3)], "sirka": sirka, "kolizia": False})


# ---------- strechy ----------
def sedlo(W, D, y, vyska, os='x', presah=0.45, farba=SINDEL, hrubka=0.07, stity=True, sivost=0.2, lat=0.32, kyl=True):
    """sedlova strecha; hrebien rovnobezne s osou os v lokalnom kadre; W = rozmer po x, D po z (bez presahu); vyska hrebena nad y"""
    if os == 'z':
        with kadr((0, 0, 0), -math.pi / 2):
            _sedlo(D, W, y, vyska, presah, farba, hrubka, stity, sivost, lat, kyl)
        return
    _sedlo(W, D, y, vyska, presah, farba, hrubka, stity, sivost, lat, kyl)


def _sedlo(W, D, y, vyska, presah, farba, hrubka, stity, sivost, lat, kyl):
    half = D / 2 + presah
    run = D / 2
    ang = math.atan2(vyska, run)
    dl = math.hypot(half, vyska * half / run)
    n = max(2, int(dl / lat))
    lat = dl / n
    for s in (-1, 1):
        for i in range(n):
            za = (i + 0.5) * lat                                  # vzdialenost od odkvapu
            zz = s * (half - za * math.cos(ang))
            yy = y - presah * vyska / run + za * math.sin(ang)
            u = -W / 2 - presah
            while u < W / 2 + presah - 0.05:
                e = min(u + R(1.3, 2.6), W / 2 + presah)
                if W / 2 + presah - e < 0.4:
                    e = W / 2 + presah
                box(V(((u + e) / 2, yy + 0.02 * (i % 2), zz)), (e - u - 0.01, hrubka, lat + 0.04), drevo_col(farba, 0.16, sivost + R(-0.1, 0.2)), rot=(s * ang, 0, 0))
                u = e
        if not S.lod:
            for ux in (-W / 2 - presah, W / 2 + presah):
                pass
    if kyl:
        box(V((0, y + vyska + 0.05, 0)), (W + 2 * presah + 0.1, 0.14, 0.3), DREVO2, k=0.08)
    # krokvy zvnutra
    if not S.lod:
        for i in range(int(W / 1.2) + 1):
            x = -W / 2 + i * W / max(1, int(W / 1.2))
            for s in (-1, 1):
                a = V((x, y, s * D / 2))
                b = V((x, y + vyska, 0))
                valec(a, b, 0.05, DREVO2, strany=4)
        for x in (-W / 2, W / 2):
            pass
    if stity:
        for x in (-W / 2, W / 2):
            plocha([V((x, y, -D / 2)), V((x, y, D / 2)), V((x, y + vyska, 0))], DREVO3, oba=True)


def jednoskl(W, D, y, y2, smer='+z', presah=0.4, farba=SINDEL, hrubka=0.07, lat=0.32, sivost=0.2):
    """jednoduchy sklon od vysky y2 (na strane smer opacnej) do y (na strane smer)"""
    sx = {'+z': 0, '-z': math.pi, '+x': -math.pi / 2, '-x': math.pi / 2}[smer]
    Wl, Dl = (W, D) if smer in ('+z', '-z') else (D, W)
    with kadr((0, 0, 0), sx):
        run = Dl + 2 * presah
        ang = math.atan2(y2 - y, Dl)
        dl = run / math.cos(ang)
        n = max(2, int(dl / lat))
        lat = dl / n
        for i in range(n):
            za = (i + 0.5) * lat
            zz = Dl / 2 + presah - za * math.cos(ang)
            yy = y - presah * math.tan(ang) + za * math.sin(ang)
            u = -Wl / 2 - presah
            while u < Wl / 2 + presah - 0.05:
                e = min(u + R(1.3, 2.6), Wl / 2 + presah)
                if Wl / 2 + presah - e < 0.4:
                    e = Wl / 2 + presah
                box(V(((u + e) / 2, yy, zz)), (e - u - 0.01, hrubka, lat + 0.04), drevo_col(farba, 0.16, sivost + R(-0.1, 0.2)), rot=(ang, 0, 0))
                u = e


def plochy_parapet(W, D, y, vyska=1.1, hrub=0.5, zub=True, otvory_str=(), hrube=False, bez=()):
    """parapet po obvode obdlznika WxD (stred 0), s cimburim; bez = steny bez parapetu ('+z','-z','+x','-x')"""
    for nm, (u, v, L, ry) in {'+z': (0, D / 2 - hrub / 2, W, 0), '-z': (0, -D / 2 + hrub / 2, W, 0), '+x': (W / 2 - hrub / 2, 0, D - 2 * hrub, 0), '-x': (-W / 2 + hrub / 2, 0, D - 2 * hrub, 0)}.items():
        if nm in bez:
            continue
        horiz = nm in ('+z', '-z')
        with kadr((u, y, v), 0 if horiz else math.pi / 2):
            _parapet_rad(L, vyska, hrub, zub, nm, otvory_str)


def _parapet_rad(L, vyska, hrub, zub, nm, otvory_str):
    mer = 0.9
    n = max(1, int(L / (mer * 2)))
    # spodny plny pas + cimburie
    box(V((0, vyska * 0.5, 0)), (L, vyska * 0.55 * 2 * 0.5, hrub), MALTA, k=0.06)
    kolizia(V((0, vyska / 2, 0)), (L, vyska, hrub))
    if S.lod:
        return
    u = -L / 2
    while u < L / 2 - 0.2:
        w = R(0.5, 0.95)
        w = min(w, L / 2 - u)
        box(V((u + w / 2, vyska * 0.5, 0)), (w - 0.03, vyska * 0.55, hrub + 0.04), kamen_col, bev=0.04, k=0.1)
        u += w
    for i in range(n):
        x = -L / 2 + (i + 0.5) * L / n
        if zub:
            box(V((x, vyska + 0.25, 0)), (mer, 0.5, hrub), kamen_col, bev=0.05)
    box(V((0, vyska * 0.6, 0)), (L, 0.06, hrub + 0.1), KAMENE[1], bev=0.02)


# ---------- komin, lampas, lano, soudky ----------
def komin(x, z, y0, y1, w=0.9, d=0.9, farba=None):
    for i in range(int((y1 - y0) / 0.4)):
        yy = y0 + 0.2 + i * 0.4
        box(V((x + R(-0.015, 0.015), yy, z + R(-0.015, 0.015))), (w, 0.4, d), kamen_col, bev=0.03)
    box(V((x, y1 + 0.08, z)), (w + 0.14, 0.16, d + 0.14), KAMENE[1], bev=0.03)
    box(V((x, y1 - 0.01, z)), (w * 0.55, 0.05, d * 0.55), SMOLA)
    kolizia(V((x, (y0 + y1) / 2, z)), (w, y1 - y0, d))


def lampas(x, y, z, vyska=0.34):
    valec((x, y, z), (x, y + 0.03, z), 0.07, ZELEZO2, strany=6)
    for sx in (-1, 1):
        for sz in (-1, 1):
            box(V((x + sx * 0.06, y + vyska / 2 + 0.03, z + sz * 0.06)), (0.015, vyska, 0.015), ZELEZO2)
    box(V((x, y + vyska / 2 + 0.03, z)), (0.09, vyska * 0.7, 0.09), C(0xffd890), k=0.0)
    box(V((x, y + vyska + 0.07, z)), (0.2, 0.04, 0.2), ZELEZO2)
    valec((x, y + vyska + 0.07, z), (x, y + vyska + 0.17, z), 0.015, ZELEZO2, strany=4)


def lano(a, b, r=0.025, previs=0.0, farba=LANO, n=8):
    a, b = V(a), V(b)
    body = []
    for i in range(n + 1):
        t = i / n
        p = a + (b - a) * t
        p.y -= previs * 4 * t * (1 - t)
        body.append(tuple(p))
    rur(body, [r] * (n + 1), farba, 5)


def sud(x, y, z, r=0.36, h=0.9, farba=DREVO):
    rur([(x, y, z), (x, y + h * 0.15, z), (x, y + h * 0.5, z), (x, y + h * 0.85, z), (x, y + h, z)], [r * 0.82, r * 0.95, r, r * 0.95, r * 0.82], drevo_col(farba, 0.14), 10)
    for yy, rr in ((0.18, 0.88), (0.82, 0.88)):
        kruh((x, y + h * yy, z), (0, 1, 0), r * rr + 0.02, 0.02, ZELEZO2, 10)


def kotva_zaves(x, y, z):
    """zavesna lodna kotva ako ozdoba"""
    valec((x, y, z), (x, y - 1.2, z), 0.05, ZELEZO, strany=6)
    box(V((x, y - 0.4, z)), (0.8, 0.06, 0.06), ZELEZO)


def plachta(body, farba=PLATNO, previs=0.1, nx=6, ny=4):
    """plachta nataiahnuta na styroch rohoch (4 body v poradi) - zvlnena, obojstranna"""
    p = [V(b) for b in body]
    vs, fs = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            s, t = i / nx, j / ny
            a = p[0] + (p[1] - p[0]) * s
            b = p[3] + (p[2] - p[3]) * s
            q = a + (b - a) * t
            q.y -= previs * math.sin(s * math.pi) * math.sin(t * math.pi)
            q += V((0, 0, 0))
            vs.append(q)
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            fs.append([a, a + 1, a + nx + 2, a + nx + 1])
    col = lambda p_: jas(mix(farba, PLATNO2, 0.5 + 0.5 * sum3(p_, 1.1, S.seed)), 1 + R(-0.05, 0.05))
    tvar(vs, fs, col, 0, False)
    tvar(vs, [f[::-1] for f in fs], col, 0, False)


def lod_ok():
    return not S.lod
