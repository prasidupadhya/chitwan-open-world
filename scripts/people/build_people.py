# Everybody in the game. python3 scripts/people/build_people.py [id ...]  builds the named people (or all) and packs public/models/people.bin
import sys
import os
import json
import struct
import pickle
import numpy as np
import cv2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sew import *

O = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "")
C = O + "raw/folk_cache/"
os.makedirs(C, exist_ok=True)
os.makedirs(O + "public/textures/people", exist_ok=True)
M, F, TEE, SHIRT, JKT, CROP = (
    "male",
    "female",
    "outfit_male_casualsuit04",
    "outfit_male_casualsuit03",
    "outfit_male_casualsuit05",
    "outfit_female_sportsuit01",
)
FT_ = "outfit_female_casualsuit01"
ALL = {}
ped = lambda f: ALL.setdefault(f.__name__, (f, 512, 7000)) and f
hero = lambda f: ALL.setdefault(f.__name__, (f, 1024, 15000)) and f


# ---------- Saurav ----------
def saurav(**k):
    return Person(
        M,
        5,
        "caucasian",
        "#97593a",
        "short01",
        muscle=0.9,
        weight=0.36,
        height=1.76,
        race=(0.2, 0.65, 0.15),
        stubble=0.62,
        smile=0.2,
        brow="eyebrow001",
        shape={
            "chin/chin-width-incr": 0.35,
            "chin/chin-bones-incr": 0.7,
            "nose/nose-hump-incr": 0.1,
            "cheek/*-cheek-bones-incr": 0.5,
            "head/head-rectangular": 0.3,
            "torso/torso-vshape-incr": 0.5,
        },
        **k,
    )


def logo_off(p):
    return p


@hero
def s_red():
    s = saurav()
    c = s.h("spine01")[1]
    s.wear(TEE, "top", "#b3202b", solid=True, fn=lambda x, y, z: ("#1f3f8c", band(y, c - 0.075, c + 0.005)))
    s.trousers()
    s.shoes(2, "#e9e6df")
    return s


@hero
def s_white():
    s = saurav()
    s.wear(SHIRT, "top", "#efece4", solid=True)
    s.trousers("#24262c", gain=0.5)
    s.shoes(4)
    return s


@hero
def s_home():
    s = saurav()
    s.wear(TEE, "top", "#868d92", solid=True)
    s.trousers("#2d3238", gain=0.35)
    s.shoes(5, "#dad6cc")
    return s


@hero
def s_gym():
    s = saurav()
    s.trousers()
    s.shoes(2, "#1d1d20")
    return s  # no shirt: river and gym


@hero
def s_swim():
    s = saurav()
    k = s.h("lowerleg01.L")[1]
    short = lambda c, w: c[:, 1] > k + 0.07
    q = s.wear(
        TEE,
        "bottom",
        "#1c4f86",
        cut=short,
        gain=0.3,
        fn=lambda x, y, z: ("#f0efe8", band(np.abs(x), 0.176, 0.2) * (y < s.h("upperleg01.L")[1] - 0.02)),
    )
    return s


@hero
def s_tank():
    s = saurav()
    q = s.wear(TEE, "top", "#17181b", solid=True, trim=(lambda P, w: w[:, 3:7].sum(1), 0.4))
    s.trousers("#6b6350", gain=0.6)
    s.shoes(2)
    return s


@hero
def s_jacket():
    s = saurav()
    s.wear("outfit_male_casualsuit05", "top", "#1b1a1c", gain=1.3)
    s.trousers("#2b3444", gain=0.7)
    s.shoes(3)
    return s


@hero
def s_olive():
    s = saurav()
    s.wear("outfit_male_casualsuit05", "top")
    s.trousers("#9a835c", gain=0.5)
    s.shoes(1)
    return s


@hero
def s_nepal():
    s = saurav()
    c = s.h("spine01")[1]
    s.wear(
        TEE,
        "top",
        "#c0142c",
        solid=True,
        fn=lambda x, y, z: (
            "#f3f3f3",
            band(np.abs(x), 0.0, 0.012) * (y < c - 0.04) * (z > 0) * (np.abs((y - c + 0.11)) < 0.05)
            + (np.abs(np.hypot(x - 0.055, y - c + 0.01) - 0.012) < 0.004) * (z > 0),
        ),
    )
    s.trousers("#1b3580", gain=0.3)
    s.shoes(2, "#f1f1f1")
    return s


def daura(s, vest="#22252b", col="#ece5d3", topi=True, tr=None, long=0.13):
    hy = s.h("upperleg01.L")[1]
    s.wear(SHIRT, "top", col, solid=True)
    s.trousers(tr or col, gain=0.25)
    s.skirt(hy + 0.1, hy - long, cloth(col), 0.16, 0.012, 9, np.linspace(0.002, 0.016, 12), hide=False)
    if vest:
        q = s.wear(
            JKT,
            "top",
            vest,
            trim=(lambda P, w: w[:, 3:7].sum(1), 0.45),
            gain=0.6,
            puff=0.008,
            big=True,
            floor=hy + 0.05,
        )
    s.shoes(4)
    if topi:
        s.hat(dhaka(), 0.062, slope=0.12)
    return s


@hero
def s_daura():
    return daura(saurav())


@hero
def s_kurta():
    s = saurav()
    hy = s.h("upperleg01.L")[1]
    s.wear(
        SHIRT,
        "top",
        "#29569c",
        solid=True,
        fn=lambda x, y, z: ("#d9b65a", band(np.abs(x), 0, 0.014) * (z > 0) * (y > hy + 0.3)),
    )
    s.trousers("#ece6d8", gain=0.25)
    s.skirt(hy + 0.1, hy - 0.3, cloth("#29569c", border="#d9b65a", bh=0.05), 0.1, 0.02, 9, 0.016, hide=False)
    s.shoes(1)
    return s


@hero
def s_suit():
    s = saurav()
    s.wear("outfit_toigo_male_double-breasted_suit", None, "#1d2740", k=0)
    s.shoes(4)
    return s


# ---------- Richa: glasses, gold hoops and long dark brown hair, as in the lineup ----------
def richa(hair="long01", **k):
    s = Person(
        F,
        11,
        "caucasian",
        "#a86c4c",
        hair,
        "#2a1a12",
        muscle=0.46,
        weight=0.36,
        height=1.63,
        cup=0.5,
        race=(0.25, 0.62, 0.13),
        smile=0.42,
        lips="#a8484a",
        brow="eyebrow003",
        shape={
            "chin/chin-width-decr": 0.3,
            "eyes/*-eye-scale-incr": 0.35,
            "head/head-oval": 0.5,
            "mouth/mouth-upperlip-volume-incr": 0.3,
            "mouth/mouth-lowerlip-volume-incr": 0.35,
        },
        **k,
    )
    s.glasses()
    s.hoops()
    return s


@hero
def r_fleece():
    s = richa()
    q = s.wear(
        SHIRT, "top", "#1c2b57", solid=True, fn=lambda x, y, z: ("#c9ccd2", 0.8 * band(np.abs(x), 0, 0.003) * (z > 0))
    )
    s.trousers("#7c7f86", gain=0.5)
    s.shoes(2, "#18181a")
    return s


@hero
def r_tee():
    s = richa("ponytail01")
    s.wear(FT_, "top", "#e9e4da", solid=True)
    s.trousers()
    s.shoes(2, "#ece8e0")
    return s


def kurti(s, col, bd, legs, motif=None, drop=0.34, up=FT_):
    hy = s.h("upperleg01.L")[1]
    c = s.h("spine01")[1]
    s.wear(
        up,
        "top",
        col,
        solid=True,
        fn=lambda x, y, z: (
            bd,
            0.9
            * np.maximum(
                band(np.abs(x), 0, 0.016) * (z > 0) * (y > c - 0.1),
                band(np.hypot(x, (y - c - 0.115) * 0.8), 0.055, 0.075) * (z > 0),
            ),
        ),
    )
    s.trousers(legs, gain=0.25)
    s.skirt(hy + 0.09, hy - drop, cloth(col, border=bd, bh=0.07, motif=motif), 0.16, 0.025, 9, 0.016, hide=False)
    return s


@hero
def r_kurta():
    s = kurti(richa(), "#8f1f3f", "#d9a83f", "#efe6d2", "#c98f3a")
    s.shoes(5, "#8a5a30")
    return s


def sari(s, col, bd, blouse, motif=None, pallu=True):
    hy = s.h("upperleg01.L")[1]
    an = s.h("foot.L")[1]
    w = s.h("spine04")[1] + 0.035
    s.wear(CROP, "top", blouse, solid=True)
    G = s.skirt(w, an - 0.035, cloth(col, border=bd, bh=0.08, motif=motif), 0.1, 0.035, 13, 0.012, rows=16)
    if pallu:  # the loose end: from the right hip, over the chest, across the left shoulder, down the back
        J = s.h
        sh = J("upperarm01.L")
        body = s.P[np.unique(H.FV)]
        body = body[(WT[np.unique(H.FV)][:, [1, 0]].sum(1) > 0.6)]
        path = [(-0.95, w - 0.02), (-0.45, w + 0.1), (0.05, w + 0.2), (0.42, sh[1] - 0.1), (0.62, sh[1] - 0.0)]
        Lp = []
        from scipy.spatial import cKDTree

        K = cKDTree(body)
        wd = [0.10, 0.115, 0.11, 0.085, 0.06]
        pts = []
        for a, y in path:
            q = body[np.abs(body[:, 1] - y) < 0.025]
            c = np.array([0, np.median(q[:, 2])])
            d = np.array([np.sin(a * 1.25), np.cos(a * 1.25)])
            r = ((q[:, [0, 2]] - c) @ d).max() + 0.016
            pts.append([c[0] + d[0] * r, y, c[1] + d[1] * r])
        top = body[(np.abs(body[:, 0] - sh[0] * 0.62) < 0.02)]
        top = top[top[:, 1].argmax()]
        pts[-1] = [sh[0] * 0.66, top[1] - 0.028, top[2] + 0.055]
        pts.append([sh[0] * 0.68, top[1] + 0.012, top[2] - 0.005])
        wd.append(0.055)
        for y, wq in (
            (top[1] - 0.09, 0.075),
            (top[1] - 0.25, 0.1),
            (w + 0.02, 0.12),
            (hy - 0.1, 0.13),
            (hy - 0.3, 0.135),
        ):
            q = body[np.abs(body[:, 1] - max(y, w)) < 0.03]
            pts.append([sh[0] * 0.6, y, q[:, 2].min() - 0.02 - max(0, w - y) * 0.12])
            wd.append(wq)
        pts, wd = np.array(pts), np.array(wd)
        t = np.linspace(0, len(pts) - 1, 40)
        pts = np.stack(
            [
                np.interp(t, np.arange(len(pts)), cv2.GaussianBlur(pts[:, i].reshape(-1, 1), (1, 1), 0).ravel())
                for i in range(3)
            ],
            1,
        )
        wd = np.interp(t, np.arange(len(wd)), wd)
        for _ in range(3):
            pts[1:-1] = (pts[:-2] + pts[1:-1] * 2 + pts[2:]) / 4
        tan = np.gradient(pts, axis=0)
        tan /= np.linalg.norm(tan, axis=1, keepdims=True)
        cy = np.array([0, 0, np.median(body[:, 2])])
        G = []
        n = 9
        for i in range(40):
            o = pts[i] - cy
            o[1] = 0
            o = np.array([0, 1.0, 0]) if abs(tan[i][1]) < 0.35 and pts[i][1] > top[1] - 0.04 else o / np.linalg.norm(o)
            sd = np.cross(tan[i], o)
            sd /= np.linalg.norm(sd)
            row = []
            for j in range(n):
                v = (j / (n - 1) - 0.5) * 2 * wd[i]
                p = pts[i] + sd * v
                d_, k_ = K.query(p)
                b = body[k_]
                if p[1] > w - 0.01:
                    off = p - b
                    m_ = np.array([b[0], 0, b[2] - cy[2]])
                    m_ = (
                        m_ / np.linalg.norm(m_)
                        if b[1] < top[1] - 0.05
                        else np.array([m_[0], 0.8, m_[2]]) / np.linalg.norm([m_[0], 0.8, m_[2]])
                    )
                    e = off @ m_
                    p = p + m_ * max(0, 0.015 - e)
                row.append(p + o * 0.004 * np.sin(j * 2.6 + i * 0.2))
            G.append(row)
        G = np.array(G)
        m, n = G.shape[:2]
        i, j = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing="ij")
        i, j = i.ravel(), j.ravel()
        F_ = np.stack([i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j], 1)
        Q = G.reshape(-1, 3)
        U_ = np.stack([np.tile(np.linspace(0, 1, n), m), np.repeat(np.linspace(0, 1, m), n)], 1)
        U_ = U_[:, [1, 0]]
        al = np.unique(H.FV)
        K2 = cKDTree(s.P[al])
        W = WT[al[K2.query(Q)[1]]].copy()
        W[:, 1] += W[:, 3:7].sum(1)
        W[:, 3:7] = 0
        W[:, 0] += W[:, 7:13].sum(1)
        W[:, 7:13] = 0
        s.add(Piece(Q, F_, U_, F_, W, None, "sewn"), cloth(col, 512, 128, border=bd, bh=0.16, motif=motif), 1.1)
    return s


@hero
def r_sari():
    s = sari(richa(), "#a3172e", "#d7a43a", "#7d1024", "#d9a63f")
    s.shoes(4, "#7a4a22")
    return s


@hero
def r_jacket():
    s = richa()
    s.wear("outfit_male_casualsuit05", "top", "#2a201c", gain=1.2)
    s.trousers("#23283a", gain=0.7)
    s.shoes(3)
    return s


@hero
def r_nepal():
    s = richa("ponytail01")
    s.wear(FT_, "top", "#c0142c", solid=True)
    s.trousers("#1b3580", gain=0.35)
    s.shoes(2, "#f1f1f1")
    return s


@hero
def r_dress():
    s = richa()
    s.wear("outfit_toigo_halter_dress_midi", None, "#23614f")
    s.wear(SHIRT, "top", "#ece6da", solid=True) if False else None
    s.shoes(5, "#e8e2d6")
    return s


@hero
def r_gym():
    s = richa("ponytail01")
    s.wear(FT_, "top", "#26282d", solid=True)
    s.wear(CROP, "bottom", "#1b1c20", gain=0.5)
    s.shoes(5)
    return s


# ---------- people of the town ----------
@ped
def m_young():
    s = Person(M, 21, "caucasian", "#975d38", "short02", height=1.71, stubble=0.35)
    s.wear(TEE, "top", "#e8e6e0", solid=True)
    s.trousers()
    s.shoes(2, "#e9e6df")
    return s


@ped
def m_gym():
    s = Person(M, 22, "african", "#955b34", "short04", muscle=0.92, weight=0.44, height=1.75, stubble=0.5)
    s.trousers("#3a4048", gain=0.7)
    s.shoes(2, "#232326")
    return s


@ped
def m_swim():
    s = Person(M, 23, "asian", "#a26843", "short01", muscle=0.74, weight=0.36, height=1.7, race=(0.6, 0.3, 0.1))
    k = s.h("lowerleg01.L")[1]
    s.wear(TEE, "bottom", "#a62a2a", cut=lambda c, w: c[:, 1] > k + 0.06, gain=0.3)
    return s


@ped
def m_tank():
    s = Person(M, 24, "caucasian", "#88502f", "short03", muscle=0.84, weight=0.45, height=1.73, stubble=0.8)
    s.wear(TEE, "top", "#e6e2d8", solid=True, trim=(lambda P, w: w[:, 3:7].sum(1), 0.4))
    s.trousers("#4c4a42", gain=0.6)
    s.shoes(5, "#4a4a4c")
    return s


@ped
def m_jacket():
    s = Person(M, 25, "asian", "#aa714c", "culturalibre_hair_01", muscle=0.62, height=1.74, race=(0.6, 0.3, 0.1))
    s.wear(JKT, "top", "#1a1a1d", gain=1.3)
    s.trousers("#27303f", gain=0.8)
    s.shoes(3)
    return s


@ped
def m_check():
    s = Person(M, 26, "caucasian", "#8f5938", "short01", height=1.69, stubble=0.6, weight=0.5)
    s.wear(SHIRT, "top")
    s.trousers("#6e604a", gain=0.5)
    s.shoes(1)
    return s


@ped
def m_office():
    s = Person(M, 27, "caucasian", "#9e6543", "short04", height=1.7, weight=0.58, muscle=0.5, age="middleage")
    s.wear(SHIRT, "top", "#dfe6ee", solid=True)
    s.trousers("#2a2c33", gain=0.4)
    s.shoes(4)
    return s


@ped
def m_polo():
    s = Person(M, 28, "african", "#854f2e", "short02", height=1.68, muscle=0.6)
    s.wear(TEE, "top", "#2f6f4c", solid=True)
    s.trousers("#a59069", gain=0.5)
    s.shoes(5)
    return s


@ped
def m_topi():
    return daura(
        Person(
            M,
            29,
            "caucasian",
            "#915a38",
            "short04",
            height=1.63,
            age="old",
            old=0.75,
            muscle=0.4,
            weight=0.45,
            grey=0.8,
            tikka=1,
        ),
        "#30343a",
    )


@ped
def m_farmer():
    s = Person(
        M, 30, "african", "#794528", "short04", height=1.64, age="middleage", muscle=0.62, weight=0.35, stubble=0.7
    )
    hy = s.h("upperleg01.L")[1]
    s.wear(TEE, "top", "#b9b29f", solid=True)
    s.skirt(hy + 0.08, s.h("foot.L")[1] + 0.06, cloth("#33507a", stripes="#a9b7c6"), 0.06, 0.02, 7, 0.02)
    s.shoes(5, "#4a3626")
    return s


@ped
def m_waiter():
    s = Person(M, 31, "asian", "#a36b48", "short02", height=1.69, race=(0.55, 0.35, 0.1))
    s.wear(SHIRT, "top", "#f0eee8", solid=True)
    s.wear(
        JKT,
        "top",
        "#1d1e22",
        trim=(lambda P, w: w[:, 3:7].sum(1), 0.45),
        gain=0.8,
        puff=0.008,
        big=True,
        floor=s.h("upperleg01.L")[1] + 0.04,
    )
    s.trousers("#1e1f23", gain=0.4)
    s.shoes(4)
    return s


@ped
def m_cook():
    s = Person(M, 32, "caucasian", "#8a5332", "short04", height=1.66, age="middleage", weight=0.62, stubble=0.8)
    s.wear(SHIRT, "top", "#d9d3c4", solid=True)
    s.trousers("#474b52", gain=0.4)
    s.shoes(1)
    s.hat(dhaka(), 0.062, slope=0.12)
    return s


@ped
def m_suit():
    s = Person(M, 33, "caucasian", "#a56d4a", "short01", height=1.73, weight=0.5)
    s.wear("outfit_toigo_male_double-breasted_suit")
    s.shoes(4)
    return s


@ped
def m_tourist():
    s = Person(
        M,
        34,
        "caucasian",
        "#d29a83",
        "culturalibre_hair_02",
        hc="#6a4a2c",
        height=1.8,
        race=(0, 1, 0),
        stubble=0.4,
        eye="blue",
    )
    k = s.h("lowerleg01.L")[1]
    s.wear(TEE, "top", "#4d7f8c", solid=True)
    s.wear(TEE, "bottom", "#a8946c", cut=lambda c, w: c[:, 1] > k + 0.02, gain=0.5)
    s.shoes(2, sock=True)
    return s


def uniform(s, col, tr, belt="#101114", tie=None, boards="#131b33", tapes=False, buckle="#c9a23c"):
    c, hy, sh, el = s.h("spine01")[1], s.h("upperleg01.L")[1], s.h("upperarm01.L"), s.h("lowerarm01.L")
    neck = s.h("neck01")[1]
    line = tuple(int(int(col[i : i + 2], 16) * 0.62) for i in (1, 3, 5))
    dark = "#%02x%02x%02x" % line
    ax = lambda x: np.abs(x) - 0.075  # from the middle of the breast pocket
    along = lambda x, y: ((np.abs(x) - sh[0]) * (el[0] - sh[0]) + (y - sh[1]) * (el[1] - sh[1])) / (
        (el[0] - sh[0]) ** 2 + (el[1] - sh[1]) ** 2
    )
    chest = lambda z: z > 0
    L = [
        (dark, lambda x, y, z: chest(z) * (np.abs(x) < 0.0022) * (y > hy)),
        (dark, lambda x, y, z: chest(z) * (np.abs(ax(x)) < 0.029) * (band(y, c - 0.085, c + 0.012, 0.001))),
        (col, lambda x, y, z: chest(z) * (np.abs(ax(x)) < 0.0265) * (band(y, c - 0.0825, c - 0.0145, 0.001))),
        (col, lambda x, y, z: chest(z) * (np.abs(ax(x)) < 0.0275) * (band(y, c - 0.012, c + 0.0105, 0.001))),
        ("#d6b04c", lambda x, y, z: chest(z) * (np.hypot(ax(x), y - c + 0.006) < 0.0035)),
        (boards, lambda x, y, z: (y > sh[1] + 0.012) * (np.abs(z - sh[2]) < 0.027) * band(np.abs(x), 0.1, 0.2)),
        ("#d6b04c", lambda x, y, z: (y > sh[1] + 0.012) * (np.hypot(z - sh[2], np.abs(x) - 0.165) < 0.0085)),
        ("#8e2430", lambda x, y, z: band(along(x, y), 0.3, 0.52, 0.01) * (np.abs(z - sh[2]) < 0.026) * (np.abs(x) > sh[0])),
        ("#24407e", lambda x, y, z: band(along(x, y), 0.34, 0.48, 0.01) * (np.abs(z - sh[2]) < 0.018) * (np.abs(x) > sh[0])),
    ]
    if tapes:  # name and force, in gold on both sides
        L += [
            ("#caa544", lambda x, y, z: chest(z) * (np.abs(ax(x)) < 0.032) * band(y, c + 0.02, c + 0.037, 0.001)),
            (col, lambda x, y, z: chest(z) * (np.abs(ax(x)) < 0.0305) * band(y, c + 0.0215, c + 0.0355, 0.001)),
            (
                "#caa544",
                lambda x, y, z: chest(z)
                * (np.abs(ax(x)) < 0.027)
                * band(y, c + 0.0245, c + 0.0325, 0.001)
                * (np.sin(x * 1150) > -0.35),
            ),
        ]
    else:
        L += [("#cfd2d6", lambda x, y, z: (z > 0) * (x < 0) * (np.abs(ax(x)) < 0.022) * band(y, c + 0.017, c + 0.026, 0.001))]
    q = s.wear(SHIRT, "top", col, solid=True, fn=marks(*L))
    q.keep(q.P[q.F][..., 1].max(1) > hy + 0.068)  # tucked in
    low = q.P[:, 1] < hy + 0.068
    q.P[low] = q.P[low] * [0.94, 0, 0.94] + [0, hy + 0.068, 0]
    s.gone |= (s.P[:, 1] > sh[1] - 0.02) & band(np.abs(s.P[:, 0]), 0.075, 0.23, 1e-4).astype(bool)
    ys = np.linspace(neck - 0.045, hy + 0.085, 14)
    s.front(ys, np.linspace(0.034, 0.055, 14), 0.006, cloth(col), 0.5)
    s.gone |= (np.abs(s.P[:, 0]) < 0.06) & (s.P[:, 2] > 0) & (s.P[:, 1] < neck - 0.08) & (s.P[:, 1] > hy)
    if tie:
        ys = np.linspace(neck - 0.05, hy + 0.085, 16)
        w = 0.013 + 0.02 * np.linspace(0, 1, 16)
        w[0], w[1] = 0.019, 0.015  # the knot
        t = s.solid(tie, 128)
        t[72:76] = [*hexc("#d6b04c"), 1]
        s.front(ys, w, 0.029, t, 0.25)
    s.trousers(tr, gain=0.35)
    t = s.solid(belt, 96)
    for a, b in ((0, 5), (91, 96)):
        t[8:88, a:b] = [*hexc(buckle), 1]
    s.skirt(hy + 0.103, hy + 0.05, t, 0, 0, 1, 0.02, 0.8, 2, hide=False)
    s.gone |= (np.abs(s.P[:, 1] - hy - 0.075) < 0.05) & (WT[:, 3:7].sum(1) + WT[:, 13:17].sum(1) < 0.3)
    p, t, px = s.L[0]
    e = s.h("eye.L")
    dark = lambda x, y, z: ("#120d0a", (y > e[1] + 0.02) * (z < e[2] - 0.08) + (y < 0.2))  # short hair, socks
    s.L[0] = (p, paint(p, t, dark), px)
    s.shoes(3)
    return s


uniformed = lambda f: ALL.setdefault(f.__name__, (f, 1024, 9000)) and f
BLUE, NAVY, TROUSERS = "#1f7dc2", "#161d33", "#141a2e"


def gloves(s, col="#eceeee"):
    w = s.h("wrist.L")
    p, t, px = s.L[0]
    s.L[0] = (p, paint(p, t, lambda x, y, z: (col, st(w[0] - 0.012, w[0] - 0.006, np.abs(x)))), px)
    return s


@uniformed
def traffic():  # Nepal's traffic police: blue shirt, black tie, white belt, white cap and gloves
    s = Person(M, 52, "caucasian", "#9a633f", "short04", height=1.73, muscle=0.66, weight=0.42, stubble=0.2)
    uniform(s, BLUE, TROUSERS, "#eef0f0", "#15171c")
    s.peaked()
    return gloves(s)


@uniformed
def traffic_f():
    s = Person(F, 53, "asian", "#aa7350", "rehmanpolanski_hair_bun_brown", height=1.63, weight=0.42)
    uniform(s, BLUE, TROUSERS, "#eef0f0", "#15171c")
    s.peaked()
    return gloves(s)


@uniformed
def chief():  # higher officers: the blue shirt, a black belt and a maroon beret
    s = Person(M, 54, "caucasian", "#8f5a38", "short04", height=1.76, muscle=0.62, weight=0.56, age="middleage")
    uniform(s, BLUE, TROUSERS)
    s.beret()
    return s


@uniformed
def cop():  # everybody else: navy from cap to boots
    s = Person(M, 35, "caucasian", "#935d3a", "short04", height=1.74, muscle=0.7, weight=0.48, stubble=0.35)
    uniform(s, NAVY, NAVY, tapes=True, buckle="#23262c")
    s.field_cap(NAVY)
    return s


@uniformed
def cop_f():
    s = Person(F, 36, "caucasian", "#a26a45", "rehmanpolanski_hair_bun_brown", height=1.64, weight=0.45)
    uniform(s, NAVY, NAVY, tapes=True, buckle="#23262c")
    s.field_cap(NAVY)
    return s


def forest(s, col, tr, cap="#1a2546", brim="#0c1222"):
    c = s.h("spine01")[1]
    s.wear(
        SHIRT,
        "top",
        col,
        solid=True,
        fn=lambda x, y, z: (
            "#141518",
            np.maximum(band(y, c + 0.0, c + 0.03) * (np.abs(np.abs(x) - 0.078) < 0.022) * (z > 0) * 0.55, 0),
        ),
    )
    s.trousers(tr, gain=0.35)
    hy = s.h("upperleg01.L")[1]
    s.skirt(hy + 0.095, hy + 0.055, s.solid("#101114"), 0, 0, 1, 0.02, 0.4, 2, hide=False)
    s.shoes(3)
    s.brimc = brim
    s.hat(cloth(cap), 0.05, 0.062)
    return s


@ped
def ranger():
    return forest(
        Person(M, 37, "african", "#804b2c", "short04", height=1.72, muscle=0.7, stubble=0.6),
        "#5d6440",
        "#4a4f34",
        "#4c5234",
        "#33371f",
    )


@ped
def rider():
    s = Person(M, 38, "caucasian", "#955d3b", None, height=1.72)
    s.wear(JKT, "top", "#3c4148", gain=0.9)
    s.trousers("#262e3a", gain=0.7)
    s.shoes(3)
    e = s.h("eye.L")
    hd = s.P[WT[:, 2] > 0.99]
    c = np.array([0, e[1] + 0.006, hd[:, 2].mean() + 0.012])
    n = 26
    G = []
    for u in np.linspace(-0.62, 1, 11):
        a = u * np.pi / 2
        G.append(
            [
                [np.sin(t) * np.cos(a) * 0.122, np.sin(a) * 0.142, np.cos(t) * np.cos(a) * 0.145]
                for t in np.arange(n) / n * 2 * np.pi
            ]
        )
    G = np.array(G) + c
    W = np.zeros((G.size // 3, len(GB)))
    W[:, 2] = 1
    t = s.solid("#a3211d", 128)
    t[64:98, :22] = t[64:98, 106:] = [0.07, 0.06, 0.05, 1]
    t[:44, 58:70] = [0.9, 0.9, 0.9, 1]
    s.tube(G, W, t, 1.2)
    return s


@ped
def m_sadhu():
    s = Person(
        M,
        39,
        "caucasian",
        "#8d5a37",
        "culturalibre_hair_01",
        height=1.67,
        age="old",
        old=0.7,
        weight=0.3,
        muscle=0.45,
        grey=0.75,
        tikka=1,
        stubble=0.5,
    )
    hy = s.h("upperleg01.L")[1]
    s.skirt(hy + 0.1, s.h("foot.L")[1] + 0.1, cloth("#d9661a", border="#b8481a", bh=0.05), 0.08, 0.03, 9, 0.014)
    s.shoes(5, "#6b4a2c")
    return s


@ped
def f_sari():
    s = sari(
        Person(
            F, 41, "caucasian", "#a36a48", "braid01", height=1.58, weight=0.46, cup=0.6, lips="#a63a3e", bindi="#b3161c"
        ),
        "#b01c38",
        "#dca83c",
        "#7a1228",
        "#e0b24c",
    )
    s.hoops()
    s.shoes(5, "#7a4a22")
    return s


@ped
def f_sari2():
    s = sari(
        Person(
            F,
            42,
            "caucasian",
            "#935b38",
            "rehmanpolanski_hair_bun_brown",
            height=1.56,
            weight=0.56,
            cup=0.6,
            age="middleage",
            bindi="#b3161c",
        ),
        "#1f7a63",
        "#d8a53c",
        "#5e2a6e",
    )
    s.hoops()
    s.shoes(5, "#5a3a20")
    return s


@ped
def f_kurta():
    s = kurti(
        Person(F, 43, "asian", "#b27858", "long01", height=1.6, race=(0.5, 0.4, 0.1), lips="#a84a4c"),
        "#d98a2b",
        "#7c1f3a",
        "#f0e8d6",
        "#a33a2a",
    )
    s.shoes(5, "#8a5a30")
    return s


@ped
def f_crop():
    s = Person(
        F,
        44,
        "caucasian",
        "#ab724e",
        "long01",
        hc="#2a1810",
        height=1.65,
        muscle=0.55,
        weight=0.34,
        cup=0.62,
        lips="#b0383f",
        smile=0.4,
    )
    s.wear(CROP, "top", "#1b1b1e", solid=True)
    s.trousers()
    s.shoes(2, "#f0ede6")
    s.hoops(R=0.018)
    return s


@ped
def f_shorts():
    s = Person(
        F,
        45,
        "asian",
        "#b37a59",
        "ponytail01",
        height=1.62,
        race=(0.55, 0.35, 0.1),
        weight=0.36,
        cup=0.52,
        lips="#a94449",
    )
    s.wear("outfit_female_casualsuit02", "top", "#d9667a", solid=True)
    s.wear("outfit_female_casualsuit02", "bottom")
    s.shoes(2, "#f2efe8")
    return s


@ped
def f_dress():
    s = Person(
        F, 46, "caucasian", "#a76e4a", "elvs_french_braid_variation", height=1.64, weight=0.38, cup=0.6, lips="#a3323a"
    )
    s.wear("outfit_toigo_halter_dress_midi")
    s.shoes(5, "#1a1a1c")
    s.hoops(R=0.018)
    return s


@ped
def f_jacket():
    s = Person(F, 47, "caucasian", "#a06643", "toigo_blunt_bob", height=1.63, weight=0.38, lips="#8e3038")
    s.wear(JKT, "top", "#3e5f8c", gain=0.9)
    s.trousers("#1d1f25", gain=0.5)
    s.shoes(2, "#e9e6df")
    return s


@ped
def f_active():
    s = Person(F, 48, "caucasian", "#a16743", "ponytail01", height=1.65, muscle=0.68, weight=0.36, cup=0.5)
    s.wear(CROP, "top", "#2b6f86", solid=True)
    s.wear(CROP, "bottom", "#1d1e22", gain=0.5)
    s.shoes(5)
    return s


@ped
def f_tharu():
    s = Person(F, 49, "african", "#824c2c", "rehmanpolanski_hair_bun_brown", height=1.57, weight=0.42, bindi="#b3161c")
    hy = s.h("upperleg01.L")[1]
    s.wear(CROP, "top", "#b8262c", solid=True)
    s.skirt(
        s.h("spine04")[1] + 0.05,
        s.h("lowerleg01.L")[1] - 0.2,
        cloth("#f1ede2", border="#b8262c", bh=0.14),
        0.14,
        0.03,
        11,
    )
    s.shoes(5, "#4a3020")
    s.hoops("#d5d7da")
    return s


@ped
def f_elder():
    s = sari(
        Person(
            F,
            50,
            "caucasian",
            "#965e3d",
            "rehmanpolanski_hair_bun_brown",
            height=1.52,
            age="old",
            old=0.8,
            weight=0.52,
            grey=0.7,
            bindi="#b3161c",
            tikka=0,
        ),
        "#6c2437",
        "#b98a3a",
        "#3c2a4a",
    )
    s.shoes(5, "#4a3626")
    return s


@ped
def f_tourist():
    s = Person(F, 51, "caucasian", "#d5a18d", "ponytail01", hc="#9a7440", height=1.69, race=(0, 1, 0), eye="green")
    s.wear(FT_, "top", "#7a8f6a", solid=True)
    s.trousers("#8d7a58", gain=0.5)
    s.shoes(1)
    return s


def build(id):
    f, S, tr = ALL[id]
    np.random.seed(1)
    s = f()
    d = s.decent()
    assert d > 0.75, f"{id} not dressed: {d:.2f}"
    m, b, A = finish(id, s, S, 0, tr)
    cv2.imwrite(
        f"{O}scripts/textures/sources/people/{id}.webp",
        (A.clip(0, 1) * 255).astype(np.uint8),
        [cv2.IMWRITE_WEBP_QUALITY, 84 if S > 600 else 80],
    )
    pickle.dump((m, b), open(C + id, "wb"))
    return id, m["v"], m["i"] // 3, m["sc"], len(b), os.path.getsize(f"{O}scripts/textures/sources/people/{id}.webp")


if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor
    import traceback

    L = [i for i in ALL if not sys.argv[1:] or i in sys.argv[1:]]
    with ProcessPoolExecutor(min(len(L), max(2, (os.cpu_count() or 4) - 1))) as e:
        for i, r in [(i, e.submit(build, i)) for i in L]:
            try:
                print(*r.result())
            except Exception as x:
                print("FAIL", i, str(x.__cause__)[-420:])
    h, d = {}, b""
    for i in ALL:
        if os.path.exists(C + i):
            m, b = pickle.load(open(C + i, "rb"))
            h[i] = {**m, "at": len(d)}
            d += b
    import split_people

    split_people.split(h, d)
    print(len(h), "people", round(len(d) / 1e6, 1), "MB")
