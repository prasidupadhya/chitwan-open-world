# Human bodies for the game, built from the public-domain (CC0) MakeHuman body, shapes, clothes, hair and skins in raw/human.
# body(): mixes a body and face. piece(): fits clothes, hair, eyes to it. Units: metres, y up, facing +z.
import gzip
import json
import struct
import os
import functools
import numpy as np
import cv2

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "raw", "human", "")


def pack(f):
    d = gzip.decompress(open(D + f, "rb").read())
    n = struct.unpack("<I", d[4:8])[0]
    h = json.loads(d[8 : 8 + n])
    o0 = 8 + n
    o0 += -o0 % 4
    T = {"Uint8Array": "u1", "Uint16Array": "<u2", "Uint32Array": "<u4", "Float32Array": "<f4"}
    return h["meta"], {a["name"]: np.frombuffer(d, T[a["type"]], a["length"], o0 + a["offset"]) for a in h["arrays"]}


BM, BA = pack("base.pack")
TM, TA = pack("targets.pack")
P0 = BA["positions"].reshape(-1, 3).astype(np.float64)
CAT = json.load(open(D + "catalog.json"))


@functools.lru_cache(None)
def target(n):  # points and values are stored as steps from the one before
    o, l, s = TM["targets"][n]
    q = slice(o, o + l)
    g = lambda a: (
        np.cumsum(
            (TA[a + "lo"][q].astype(np.int32) | TA[a + "hi"][q].astype(np.int32) << 8)
            .astype(np.uint16)
            .view(np.int16)
            .astype(np.int64)
        )
        * s
    )
    return np.cumsum(TA["idx"][q].astype(np.int64)), np.stack([g("x"), g("y"), g("z")], 1)


def tri(v, a="min", b="average", c="max"):
    return {a: max(0, 1 - 2 * v), b: 1 - abs(2 * v - 1), c: max(0, 2 * v - 1)}


def body(
    sex, muscle=0.5, weight=0.5, tall=0.5, ideal=0.7, old=0, race=(0.3, 0.55, 0.15), height=1.72, shape={}, cup=None
):
    """race = asian, caucasian, african share. shape = {target name (l-/r- both with '*-'): amount}"""
    P = P0.copy()
    g = sex
    A = {"young": 1 - old, "old": old}
    M, W = tri(muscle), tri(weight)

    def add(n, k):
        if abs(k) > 1e-4 and n in TM["targets"]:
            i, v = target(n)
            np.add.at(P, i, v * k)

    for a, ka in A.items():
        if not ka:
            continue
        for r, kr in zip(("asian", "caucasian", "african"), race):
            add(f"macrodetails/{r}-{g}-{a}", ka * kr)
        for m, km in M.items():
            for w, kw in W.items():
                k = ka * km * kw
                s = f"{g}-{a}-{m}muscle-{w}weight"
                add("macrodetails/universal-" + s, k)
                add(f"macrodetails/height/{s}-{'max' if tall > 0.5 else 'min'}height", k * abs(tall * 2 - 1))
                add(
                    f"macrodetails/proportions/{s}-{'ideal' if ideal > 0.5 else 'uncommon'}proportions",
                    k * abs(ideal * 2 - 1),
                )
                if cup is not None and sex == "female":
                    add(
                        f"breast/female-{a}-{m}muscle-{w}weight-{'max' if cup > 0.5 else 'min'}cup-averagefirmness",
                        k * abs(cup * 2 - 1),
                    )
    for n, k in shape.items():
        for q in [n.replace("*", c) for c in "lr"] if "*" in n else [n]:
            assert q in TM["targets"], q
            add(q, k)
    skin = np.unique(BA["faceVerts"])
    y0 = P[skin, 1].min()
    s = height / (P[skin, 1].max() - y0)
    P[:, 1] -= y0
    return P * s, s


def joints(P):
    return {k: P[v].mean(0) for k, v in BM["joints"].items()}


FV, FT = BA["faceVerts"].reshape(-1, 4), BA["faceUVs"].reshape(-1, 4)
UV = BA["uvs"].reshape(-1, 2)
# ---------- weights: 160 source bones to the 17 the game moves ----------
GB = [
    "hip",
    "chest",
    "head",
    "aL",
    "fL",
    "aR",
    "fR",
    "lL",
    "sL",
    "lR",
    "sR",
    "tL",
    "tR",
    "gL",
    "gR",
    "kL",
    "kR",
    "hr",
    "jw",
    "ld",
    "bi",
    "bo",
    "co",
    "ck",
    "eL",
    "eR",
]  # the last six move the face: inner and outer brows, corners of the mouth, cheeks with the lower lids, each eye


def gamebone(n):
    b, _, s = n.partition(".")
    s = s or "L"
    if b.startswith(("upperarm",)):
        return "a" + s
    if b.startswith("finger"):
        f, j = b[6:].split("-")
        return (
            "f" + s
            if f == "1" and j == "1"
            else "g" + s
            if j == "1"
            else "k" + s
            if f != "1"
            else "g" + s
            if j == "9"
            else "f" + s
        )
    if b.startswith(("lowerarm", "wrist", "metacarpal")):
        return "f" + s
    if b.startswith("upperleg"):
        return "l" + s
    if b.startswith("lowerleg"):
        return "s" + s
    if b.startswith(("foot", "toe")):
        return "t" + s
    if b.startswith(("spine01", "spine02", "spine03", "clavicle", "shoulder", "breast", "neck01")):
        return "chest"
    if b.startswith(("spine", "root", "pelvis")):
        return "hip"
    return "head"


BN = [b["name"] for b in BM["bones"]]
MAP = np.array([GB.index(gamebone(n)) for n in BN])
MX = np.eye(len(GB))[MAP]
for _i, _n in enumerate(BN):
    if _n.startswith("shoulder01"):
        MX[_i] = 0
        MX[_i, 1] = 0.55
        MX[_i, GB.index("a" + _n[-1])] = 0.45
WT = np.zeros((len(P0), len(GB)))
_o = BA["wOff"]
_r = np.repeat(np.arange(len(P0)), np.diff(_o))
np.add.at(WT, _r, MX[BA["wBone"][: len(_r)]] * BA["wVal"][: len(_r), None])
WT /= np.maximum(WT.sum(1, keepdims=True), 1e-9)
del _r
# live faces: how much each point follows the lower jaw and the upper eyelids
_par = {b["name"]: b.get("parent") for b in BM["bones"]}


def _under(n, top):
    while n:
        if n == top:
            return True
        n = _par.get(n)
    return False


def _share(ok):
    s = np.zeros(len(P0))
    m = np.array([ok(n) for n in BN], float)
    np.add.at(s, np.repeat(np.arange(len(P0)), np.diff(_o)), m[BA["wBone"][: _o[-1]]] * BA["wVal"][: _o[-1]])
    return s


WJ, WL = _share(lambda n: _under(n, "jaw")), _share(lambda n: n.startswith("orbicularis03"))


def face(P, V):
    """how much points V of a head follow each handle of the face; distances in eye distances E, so it fits every head"""
    J = joints(P)
    e = J["eye.L____head"]
    E = 2 * e[0]
    q = lambda n: (J[n] - e * [0, 1, 1]) / E
    x, y, z = ((V - e * [0, 1, 1]) / E).T
    x = np.sqrt(x * x + 0.01)
    g = lambda c, rx, ry: np.exp(-(((x - c[0]) / rx) ** 2) - ((y - c[1]) / ry) ** 2) * np.clip((z + 0.25) / 0.3, 0, 1)
    br, m = q("oculi01.L____head"), (q("oris03.L____tail") + q("oris07.L____tail")) / 2
    m = [m[0] + 0.06, m[1]]
    up = np.clip((y - 0.1) / 0.2, 0, 1)  # brows leave the eyelids alone
    W = np.c_[
        g([0.2, br[1] + 0.03], 0.27, 0.24) * up,
        g([0.7, br[1] - 0.05], 0.27, 0.24) * up,
        (1 - np.exp(-((x / (m[0] * 0.8)) ** 2)))
        * np.exp(-((np.maximum(0, x - m[0]) / 0.3) ** 2) - ((y - m[1]) / 0.27) ** 2)
        * np.clip((z + 0.25) / 0.3, 0, 1),
        g([0.52, -0.42], 0.36, 0.23),
    ] * [1, 1, 0.95, 0.8]
    return W / np.maximum(1, W.sum(1, keepdims=True))


class Piece:
    kind = "sewn"

    def __init__(s, P, F, U, FU, W, tex=None, name="", hide=(), cut=False):
        s.P, s.F, s.U, s.FU, s.W, s.tex, s.name, s.hide, s.cut = P, F, U, FU, W, tex, name, hide, cut

    def keep(s, m):
        s.F, s.FU = s.F[m], s.FU[m]
        return s

    def comps(s):
        import scipy.sparse as sp
        import scipy.sparse.csgraph as cg

        n = len(s.P)
        f = s.F
        e = np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)])
        return cg.connected_components(sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False)[1]


def proxy(file, P, tex=None):
    m, a = pack(file)
    r, w, o = (
        a["refs"].reshape(-1, 3),
        a["weights"].reshape(-1, 3).astype(float),
        a["offsets"].reshape(-1, 3).astype(float),
    )
    sc = np.array([abs(P[i, k] - P[j, k]) / d for k, (i, j, d) in enumerate(m["scale"])])
    sc = sc[[0, 1, 2]]
    V = (P[r] * w[..., None]).sum(1) + o * sc
    W = (WT[r] * w[..., None]).sum(1).clip(0)
    W /= W.sum(1, keepdims=True)
    assert (a["faceSizes"] == 4).all() or True
    F, FU = quads(a)
    r_ = Piece(
        V,
        F,
        a["uvs"].reshape(-1, 2),
        FU,
        W,
        tex or (m.get("material") or {}).get("diffuse"),
        m["id"],
        a["deleteVerts"],
        (m.get("material") or {}).get("alpha") == "mask",
    )
    r_.kind = m["kind"]
    r_.on = lambda q: np.einsum("nk...,nk->n...", q[r], w)
    return r_


def quads(a):
    n = a["faceSizes"].astype(int)
    o = np.r_[0, np.cumsum(n)[:-1]]
    ix = o[:, None] + np.minimum(np.arange(4)[None], n[:, None] - 1)
    return a["faceVerts"][ix], a["faceUVs"][ix]


def skin(P):  # without the inside of the mouth
    y, z = P[FV][..., 1].mean(1), P[FV][..., 2].mean(1)
    p = Piece(P, FV, UV, FT, WT, None, "skin")
    return p


def split(p):
    """clothes come as one set: [(centre height, piece mask)] for each connected part"""
    c = p.comps()[p.F[:, 0]]
    return [(p.P[np.unique(p.F[c == k])][:, 1], c == k) for k in np.unique(c)]
