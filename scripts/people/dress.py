# Dresses the people and writes public/models/<id>.webp + public/models/people.bin (all bodies) for the game.   python3 scripts/people/dress.py [id ...]
import sys
import os
import json
import struct
import numpy as np
import cv2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body as H
from body import GB, Piece, proxy, skin, split

T = H.D + "textures/"
_im = {}


def img(f):
    if f not in _im:
        i = cv2.imread(T + f, cv2.IMREAD_UNCHANGED)
        assert i is not None, f
        i = cv2.cvtColor(i, cv2.COLOR_GRAY2BGR) if i.ndim == 2 else i
        i = i.astype(np.float32) / 255
        _im[f] = i if i.shape[2] == 4 else np.dstack([i, np.ones(i.shape[:2], np.float32)])
    return _im[f].copy()


def hexc(h):
    return np.array([int(h[i : i + 2], 16) for i in (5, 3, 1)], np.float32) / 255  # bgr


def lum(i):
    return (i[..., :3] * [0.114, 0.587, 0.299]).sum(-1, keepdims=True)


def tint(i, col, k=1.0, gain=1.0):  # new colour, old folds and weave
    l = lum(i)
    a = i[..., 3:] > 0.5
    m = float(np.median(l[a])) if a.any() else 0.5
    i[..., :3] = i[..., :3] * (1 - k) + k * np.clip(
        hexc(col) * np.clip(1 + (l / max(m, 0.06) - 1) * gain, 0, 2.2), 0, 1
    )
    return i


def relief(i, n, k=0.55):  # the folds of the normal map become shading
    m = img(n)
    m = cv2.resize(m, i.shape[1::-1])
    i[..., :3] = np.clip(i[..., :3] * (1 + k * ((m[..., 1:2] - 0.5) * 1.1 + (m[..., 0:1] - 0.5) * 0.25)), 0, 1)
    return i


def tone(i, col, k=0.9):  # skin: keep pores, lips and shading, move the average to the wanted tone
    c = hexc(col)
    big = i[::8, ::8, :3].reshape(-1, 3)
    m = np.median(big, 0)
    i[..., :3] = np.clip(i[..., :3] * ((c / m) * k + (1 - k)), 0, 1)
    return i


class Look:  # one dressed person
    def __init__(s, P):
        s.P, s.L, s.gone = P, [], np.zeros(len(P), bool)

    def add(s, p, tex, px=1.0, cover=None):
        if len(p.hide):
            h = np.zeros(len(s.P), bool)
            h[p.hide] = True
            s.gone |= h if cover is None else h & cover(s.P)
        s.L.append((p, tex, px))
        return p


def shelf(R, S):  # R: [(w, h)] fractions; largest scale at which all fit
    o = sorted(range(len(R)), key=lambda i: -R[i][1])
    k = 2.0
    while True:
        x = y = hh = 0
        out = [None] * len(R)
        ok = True
        for i in o:
            w, h = max(8, int(R[i][0] * S * k)), max(8, int(R[i][1] * S * k))
            if w > S - 2:
                ok = False
                break
            if x + w > S:
                x, y, hh = 0, y + hh, 0
            if y + h > S:
                ok = False
                break
            out[i] = (x, y, w, h)
            x += w
            hh = max(hh, h)
        if ok:
            return out
        k *= 0.985


def finish(id, look, S, height, tris):
    P = look.P
    J = {k: v for k, v in H.joints(P).items()}
    h = lambda b: J[b + "____head"]
    parts = []
    body = [p for p, _, _ in look.L if p.name == "skin"][0]
    body.keep(look.gone[body.F].sum(1) < 3)
    hd = H.WT[:, GB.index("head")][body.F].mean(1) > 0.5
    for p, t, px in look.L:
        if p.name == "skin":
            W2 = p.W.copy()
            W2[:, 18], W2[:, 19] = np.minimum(H.WJ, W2[:, 2]), np.minimum(H.WL, W2[:, 2])
            W2[:, 2] = np.maximum(0, W2[:, 2] - W2[:, 18] - W2[:, 19])
            f = H.face(P, p.P) * p.W[:, 2:3]
            W2 *= 1 - f.sum(1, keepdims=True)
            W2[:, 20:24] += f
            for m, q in ((hd, 2.3), (~hd, 1.0)):
                parts.append((p.P, p.F[m], p.U, p.FU[m], W2, t, px * q, True, "head" if q > 2 else "body"))
        else:
            W2 = p.W.copy()
            if p.kind in ("eyes", "eye"):
                s = p.P[:, 0] > 0
                W2[:] = 0
                W2[s, 24] = 1
                W2[~s, 25] = 1
            elif p.kind in ("eyebrows", "eyelashes"):  # as the skin under them
                f = p.on(H.face(P, P)).clip(0, 1)
                ld = p.on(H.WL).clip(0, 1)
                W2[:] = 0
                W2[:, 19] = ld
                W2[:, 2] = 1 - W2[:, 19]
                W2 *= 1 - f.sum(1, keepdims=True)
                W2[:, 20:24] += f
            parts.append((p.P, p.F, p.U, p.FU, W2, t, px, p.cut, p.kind))
    R = []
    box = []
    for V, F, U, FU, W, t, px, cut, kd in parts:
        u = U[FU.ravel()]
        u = u % 1 if u.min() < -0.01 or u.max() > 1.01 else u
        lo, hi = u.min(0), u.max(0)
        e = V[F]
        area = (np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1)).sum()
        asp = (hi[0] - lo[0]) * t.shape[1] / max(1e-6, (hi[1] - lo[1]) * t.shape[0])
        a = np.sqrt(area * px)
        R.append((a * asp**0.5 * 0.5, a * asp**-0.5 * 0.5))
        box.append((lo, hi))
    at = shelf(R, S)
    A = np.zeros((S, S, 4), np.float32)
    vs, ns, us, ws, ix = [], [], [], [], []
    n0 = 0
    fix = {
        "head": 2300 if tris < 9000 else 9e9,
        "hair": 1500,
        "eyes": 260,
        "eyebrows": 150,
        "eyelashes": 160,
        "mouth": 60,
        "eye": 260,
    }
    kt = tris / 7000 if tris else 0
    rest_ = {i: len(p[1]) ** 0.6 for i, p in enumerate(parts) if p[8] not in fix}
    left = max(1500, tris - sum(min(fix[p[8]] * kt, len(p[1]) * 2) for p in parts if p[8] in fix))
    num = -1
    for (V, F, U, FU, W, t, px, cut, kd), (x, y, w, hh), (lo, hi) in zip(parts, at, box):
        num += 1
        th, tw = t.shape[:2]
        x0, x1, y0, y1 = (
            int(lo[0] * tw),
            int(np.ceil(hi[0] * tw)),
            int((1 - hi[1]) * th),
            int(np.ceil((1 - lo[1]) * th)),
        )
        c = t[max(0, y0) : max(y1, y0 + 2), max(0, x0) : max(x1, x0 + 2)]
        if not cut:  # colour runs a little past the seams, so no background shows
            uq = U[FU]
            uq = uq % 1 if U.min() < -0.01 or U.max() > 1.01 else uq
            mk = np.zeros(c.shape[:2], np.uint8)
            pg = np.stack([uq[..., 0] * tw - max(0, x0), (1 - uq[..., 1]) * th - max(0, y0)], 2)
            cv2.fillPoly(mk, list(np.round(pg).astype(np.int32)), 1)
            [cv2.fillConvexPoly(mk, q, 1) for q in np.round(pg).astype(np.int32)]
            c = c.copy()
            c[..., 3] = np.minimum(c[..., 3], cv2.erode(mk, np.ones((3, 3), np.uint8)) if min(mk.shape) > 200 else mk)
        if not cut:
            a = (c[..., 3:] > 0.5).astype(np.float32)
            s1, s2 = [
                cv2.GaussianBlur(c[..., :3] * a, (0, 0), s)
                / np.maximum(cv2.GaussianBlur(a, (0, 0), s), 1e-4)[..., None]
                for s in (4, 28)
            ]
            w4 = cv2.GaussianBlur(a, (0, 0), 4)[..., None]
            bl = np.where(w4 > 0.02, s1, s2)
            c = np.dstack([np.where(a > 0, c[..., :3], bl), np.ones(c.shape[:2], np.float32)])
        i = cv2.INTER_AREA if c.shape[1] > w else cv2.INTER_LINEAR
        pm = c.copy()
        pm[..., :3] *= pm[..., 3:] + 1e-3
        r = cv2.resize(pm, (w, hh), interpolation=i).reshape(hh, w, 4)
        r[..., :3] /= r[..., 3:] + 1e-3
        A[y : y + hh, x : x + w] = r
        tr = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
        tu = np.concatenate([FU[:, [0, 1, 2]], FU[:, [0, 2, 3]]])
        good = (tr[:, 0] != tr[:, 1]) & (tr[:, 1] != tr[:, 2]) & (tr[:, 0] != tr[:, 2])
        tr, tu = tr[good], tu[good]
        N = np.zeros_like(V)
        fn = np.cross(V[tr[:, 1]] - V[tr[:, 0]], V[tr[:, 2]] - V[tr[:, 0]])
        [np.add.at(N, tr[:, k], fn) for k in range(3)]
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        key, inv = np.unique(np.stack([tr.ravel(), tu.ravel()], 1), axis=0, return_inverse=True)
        uu = U[key[:, 1]]
        uu = uu % 1 if U.min() < -0.01 or U.max() > 1.01 else uu
        q = (uu - lo) / np.maximum(hi - lo, 1e-6)
        UU = np.stack([(x + 0.5 + q[:, 0] * (w - 1)) / S, (y + 0.5 + (1 - q[:, 1]) * (hh - 1)) / S], 1)
        v_, n_, u_, w_, i_ = lighten(
            V[key[:, 0]],
            N[key[:, 0]],
            UU,
            W[key[:, 0]],
            inv.reshape(-1, 3),
            int(min(99999, fix[kd] * kt) if kd in fix else left * rest_[num] / sum(rest_.values())),
        )
        if kd == "head":
            HM = (v_, w_, i_)
        if kd == "eyebrows":
            v_, w_ = pin(v_, w_, *HM)
        us.append(u_)
        vs.append(v_)
        ns.append(n_)
        ws.append(w_)
        ix.append(i_ + n0)
        n0 += len(v_)
    V, N, U, W, I = map(np.concatenate, (vs, ns, us, ws, ix))
    # ---------- skeleton: where the game's bones sit in this body ----------
    hip, knee, ank = h("upperleg01.L"), h("lowerleg01.L"), h("foot.L")
    sole = V[W[:, 11:13].sum(1) > 0.5][:, 1].min()
    l1, l2 = np.linalg.norm(knee - hip), np.linalg.norm(ank - knee)
    sc = (l1 + l2 + ank[1] - sole) / 0.92
    rest = {}
    M = {}

    def frame(o, y, z, ky=1.0):
        y = y / np.linalg.norm(y)
        z = z - y * z.dot(y)
        z /= np.linalg.norm(z)
        x = np.cross(y, z)
        m = np.eye(4)
        m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x * sc, y * sc * ky, z * sc, o
        return m

    X, Y, Z = np.eye(3)
    hz = hip[2]
    org = np.array([0, hip[1] - 0.92 * sc, hz])
    loc = lambda p: (p - org) / sc
    for b, p in (
        ("hip", org + np.array([0, 0.95, 0]) * sc),
        ("chest", h("spine03")),
        ("head", h("neck02")),
        ("hr", h("head") + np.array([0, 0.035, -0.055])),
        ("jw", h("jaw")),
        ("ld", (h("eye.L") + h("eye.R")) / 2),
        ("bi", J["oculi01.L____tail"] * [0, 1, 1]),
        ("bo", J["oculi01.L____head"] * [0, 1, 1]),
        ("co", J["oris03.L____tail"] * [0, 1, 1]),
        ("ck", J["orbicularis04.L____tail"] * [0, 1, 1]),
        ("eL", h("eye.L")),
        ("eR", h("eye.R")),
    ):
        M[b] = frame(p, Y, Z)
        rest[b] = loc(p)
    for s, S_ in ((1, "L"), (-1, "R")):
        a, e, w, k, k2 = (h(f"{n}.{S_}") for n in ("upperarm01", "lowerarm01", "wrist", "finger3-1", "finger3-2"))
        d = w - e
        M["a" + S_] = frame(a, a - e, d)
        M["f" + S_] = frame(e, e - w, (w - e) * 0.2 + np.array([0, 0.45, 0.75]))
        la, lf, lk = (np.linalg.norm(q) / sc for q in (a - e, k - e, k2 - k))
        Zf = M["f" + S_][:3, 2]
        M["g" + S_] = frame(k, k - k2, Zf)
        M["k" + S_] = frame(k2, k - k2, Zf)
        A0 = loc(a) + np.array([-0.02 * s, -0.026, 0])
        rest["a" + S_] = A0
        rest["f" + S_] = A0 - [0, la, 0]
        rest["g" + S_] = rest["f" + S_] - [0, lf, 0]
        rest["k" + S_] = rest["g" + S_] - [0, lk, 0]
        l, n, f = h(f"upperleg01.{S_}"), h(f"lowerleg01.{S_}"), h(f"foot.{S_}")
        t = h(f"toe3-1.{S_}") - f
        t[1] = 0
        M["l" + S_] = frame(l, l - n, Z)
        M["s" + S_] = frame(n, n - f, Z)
        foot = f.copy()
        foot[1] = sole + 0.085 * sc
        M["t" + S_] = frame(foot, Y, t)
        L0 = np.array([loc(l)[0], 0.92, 0])
        rest["l" + S_] = L0
        rest["s" + S_] = L0 - [0, l1 / sc, 0]
        rest["t" + S_] = rest["s" + S_] - [0, l2 / sc, 0]
    lo, hi = V.min(0), V.max(0)
    mid, ext = (lo + hi) / 2, float((hi - lo).max() / 2)
    Q = np.eye(4)
    Q[:3, :3] *= ext
    Q[:3, 3] = mid
    inv = [np.linalg.inv(M[b]) @ Q for b in GB]

    def raw(V, N, U, W, I):
        si = np.argsort(-W, 1)[:, :4]
        sw = np.take_along_axis(W, si, 1)
        sw = np.round(sw / sw.sum(1, keepdims=True) * 255)
        sw[:, 0] += 255 - sw.sum(1)
        si[sw == 0] = 0
        b = (
            np.c_[np.round((V - mid) / ext * 32767), np.zeros(len(V))].astype("<i2").tobytes()
            + np.c_[np.round(N * 127), np.zeros(len(V))].astype("i1").tobytes()
            + np.round(np.clip(U, 0, 1) * 65535).astype("<u2").tobytes()
            + si.astype("u1").tobytes()
            + sw.astype("u1").tobytes()
            + I.astype("<u2").tobytes()
        )
        return b + b"\0" * (-len(b) % 4)

    b = raw(V, N, U, W, I)
    meta = {
        "v": len(V),
        "i": int(I.size),
        "at": 0,
        "sc": round(float(sc), 4),
        "r": {k: np.round(rest[k], 4).tolist() for k in GB},
        "m": [np.round(m.T.ravel(), 5).tolist() for m in inv],
    }
    if tris:
        f = lighten(V, N, U, W, I, 1300, 0.3)
        meta["far"] = {"v": len(f[0]), "i": int(f[4].size), "at": len(b)}
        b += raw(*f)
    return meta, b, A


def pin(v, w, V, W, I, lift=0.012):
    """lay the brows on the skin as it is drawn (after simplifying): each point gets the place and the weights of the triangle under it, so it moves with it"""
    A, B, C = (V[I[:, k]] for k in range(3))
    v, w = v.copy(), w.copy()
    d = (B[:, 1] - C[:, 1]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 1] - C[:, 1])
    d[np.abs(d) < 1e-9] = 1e-9
    for i, p in enumerate(v):
        a = ((B[:, 1] - C[:, 1]) * (p[0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (p[1] - C[:, 1])) / d
        b = ((C[:, 1] - A[:, 1]) * (p[0] - C[:, 0]) + (A[:, 0] - C[:, 0]) * (p[1] - C[:, 1])) / d
        c = 1 - a - b
        z = a * A[:, 2] + b * B[:, 2] + c * C[:, 2]
        ok = np.where((a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6) & (np.abs(z - p[2]) < 0.15))[0]
        if len(ok):
            t = ok[np.argmax(z[ok])]
            k = np.array([a[t], b[t], c[t]])
            n = np.cross(B[t] - A[t], C[t] - A[t])
            n *= np.sign(n[2])
            n = np.array([n[0] * 0.45, 0, max(n[2], 1e-9)])
            n /= np.linalg.norm(n)
            v[i] = [p[0], p[1], z[t]] + n * lift
            w[i] = k @ W[I[t]]
    return v, w


def lighten(V, N, U, W, I, tris, err=0.08):
    if tris and len(I) > tris:
        import ctypes as c
        import glob
        import meshoptimizer as mo

        so = [f for f in glob.glob(os.path.dirname(mo.__file__) + "/*.so")][0]
        f = c.CDLL(so).meshopt_simplifyWithAttributes
        f.restype = c.c_size_t
        z, p = c.c_size_t, c.c_void_p
        f.argtypes = [p, p, z, p, z, z, p, z, p, z, p, z, c.c_float, c.c_uint, p]
        i32, v, a, w = (
            I.astype(np.uint32).ravel(),
            np.ascontiguousarray(V, np.float32),
            np.ascontiguousarray(np.c_[N, U], np.float32),
            np.array([0.03, 0.03, 0.03, 0.3, 0.3], np.float32),
        )
        out = np.zeros(I.size, np.uint32)
        q = lambda x: x.ctypes.data
        lock = np.zeros(len(V), np.uint8)
        n = f(q(out), q(i32), I.size, q(v), len(v), 12, q(a), 20, q(w), 5, q(lock), tris * 3, err, 0, None)
        I = out[:n].reshape(-1, 3)
    use, inv = np.unique(I, return_inverse=True)
    return V[use], N[use], U[use], W[use], inv.reshape(-1, 3)
