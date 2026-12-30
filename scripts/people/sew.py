# Tailoring: cut and recolour ready clothes, paint patterns by position on the body, sew skirts, saris, hats and glasses.
import numpy as np
import os
from dress import *
from body import WT, GB

hexr = hexc


def eyes(P):
    p = proxy("proxies/eyes_high-poly.pack", P)
    c = p.comps()
    n = np.bincount(c)
    return p.keep(np.isin(c[p.F[:, 0]], np.where(n == 276)[0]))


def posmap(p, shape, faces=None, val=None):  # position on the body of every texel
    h, w = shape[:2]
    val = p.P if val is None else val
    O = np.full((h, w, 3), np.nan, np.float32)
    F, FU = (p.F, p.FU) if faces is None else (p.F[faces], p.FU[faces])
    u = p.U[FU] * [w, h]
    u[..., 1] = h - u[..., 1]
    for f, q in zip(F, u):
        for t in ((0, 1, 2), (0, 2, 3)):
            a, b, c = q[list(t)]
            d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
            if abs(d) < 1e-9:
                continue
            x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1
            x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w), min(y1, h)
            if x1 <= x0 or y1 <= y0:
                continue
            X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
            s = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d
            r = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d
            e = 1.5 / max(w, h) * 40
            m = (s >= -e) & (r >= -e) & (s + r <= 1 + e)
            V = val[f[list(t)]]
            v = V[0] + (V[1] - V[0]) * s[..., None] + (V[2] - V[0]) * r[..., None]
            O[y0:y1, x0:x1][m] = v[m]
    return O


def paint(p, t, fn, size=1024):  # fn(x, y, z) -> (colour, strength 0-1)
    if max(t.shape[:2]) > size:
        t = cv2.resize(t, (size, size), interpolation=cv2.INTER_AREA)
    M = posmap(p, t.shape)
    ok = np.isfinite(M[..., 0])
    M = np.nan_to_num(M)
    c, k = fn(M[..., 0], M[..., 1], M[..., 2])
    k = (np.clip(k, 0, 1) * ok)[..., None]
    l = lum(t)
    l = np.clip(l / max(0.06, float(np.median(l[ok]))), 0.5, 1.5)
    c = hexr(c) if isinstance(c, str) else c
    t[..., :3] = t[..., :3] * (1 - k) + np.clip(c * l, 0, 1) * k
    return t


st = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
band = lambda x, a, b, s=0.003: st(a - s, a + s, x) * (1 - st(b - s, b + s, x))


def relief3d(p, t, k=1.0, size=1024):  # hollows darker, ridges lighter: muscles, collar bones, eye sockets
    import scipy.sparse as sp

    P, F = p.P, p.F
    n = len(P)
    e = np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)])
    A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr()
    A = ((A + A.T) > 0).astype(float)
    g = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    av = lambda x: (A @ x) / g[:, None]
    tr = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    N = np.zeros_like(P)
    fn = np.cross(P[tr[:, 1]] - P[tr[:, 0]], P[tr[:, 2]] - P[tr[:, 0]])
    [np.add.at(N, tr[:, j], fn) for j in range(3)]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    S = P.copy()
    c = np.zeros(n)
    hd = WT[:, 2] > 0.5
    for i in range(12):
        S = S * 0.4 + av(S) * 0.6
        c += ((S - P) * N).sum(1) if i in (2, 5, 8) else 0
    nk = P[WT[:, 2] > 0.5].min(0)[1]
    c *= np.where(hd, 1, st(0.02, 0.16, nk + 0.03 - P[:, 1]))
    c = (c * np.where(hd, 60, 85))[:, None]
    c = av(c)
    C = posmap(
        p,
        (size, size),
        None,
        np.repeat(np.clip(c, np.where(hd, -1, -0.3)[:, None], np.where(hd, 0.8, 0.19)[:, None]), 3, 1),
    )
    C = np.nan_to_num(C[..., :1])
    C = cv2.GaussianBlur(C, (0, 0), 1.5)[..., None]
    if max(t.shape[:2]) > size:
        t = cv2.resize(t, (size, size), interpolation=cv2.INTER_AREA)
    sh = np.clip(1 - C * k * [0.95, 0.85, 0.7], 0.5, 1.25)
    t[..., :3] = np.clip(t[..., :3] * sh, 0, 1)
    return t


def tone2(p, t, col, warm=1.0):  # skin tone measured on the face
    f = p.F
    u = (p.U[p.FU[WT[f][..., 2].mean(1) > 0.9]].mean(1) * [t.shape[1], -t.shape[0]]).astype(int)
    px = t[u[:, 1] % t.shape[0], u[:, 0] % t.shape[1], :3]
    m = np.median(px, 0)
    c = hexr(col)
    g = t[..., :3] / m
    t[..., :3] = np.clip(c * np.power(np.clip(g, 1e-3, 3), 0.92), 0, 1)
    return t


class Person(Look):
    def __init__(
        s,
        sex,
        seed=0,
        skin_="caucasian",
        tn="#a8744a",
        hair="short02",
        hc="#17100c",
        brow="eyebrow001",
        eye="darkbrown",
        lash=None,
        stubble=0,
        lips=None,
        bindi=None,
        age="young",
        smile=0.25,
        tikka=0,
        grey=0,
        **b,
    ):
        r = np.random.default_rng(seed)
        m = sex == "male"
        d = dict(
            muscle=0.66 if m else 0.5,
            weight=0.42 if m else 0.4,
            tall=0.5,
            ideal=0.85,
            height=1.72 if m else 1.6,
            race=(0.22, 0.6, 0.18),
        )
        d.update(b)
        sh = dict(d.pop("shape", {}))
        j = lambda k, n, a: sh.setdefault(n, k * a * r.uniform(0.2, 1) if r.random() < 0.75 else 0)
        for a, z in (
            (("nose/nose-scale-horiz-incr"), 0.35),
            ("nose/nose-hump-incr", 0.35),
            ("mouth/mouth-lowerlip-volume-incr", 0.5),
            ("mouth/mouth-upperlip-volume-incr", 0.4),
            ("eyes/*-eye-scale-incr", 0.3),
            ("chin/chin-width-" + ("incr" if m else "decr"), 0.5),
            ("cheek/*-cheek-bones-incr", 0.5),
            ("head/head-oval", 0.5),
            ("nose/nose-point-down", 0.3),
            ("chin/chin-prominent-incr", 0.3),
        ):
            j(1, a, z)
        if m:
            sh.setdefault("chin/chin-bones-incr", 0.5)
            sh.setdefault("head/head-rectangular", 0.35 * r.random())
            sh.setdefault("forehead/forehead-nubian-decr", 0.2)
        s.sex, s.age = sex, age
        sm = {k: v for k, v in H.TM["targets"].items()}
        e = f"expression/units/caucasian/mouth-corner-puller"
        if smile and e in sm:
            sh[e] = smile
        P, s.sc = H.body(sex, shape={k: v for k, v in sh.items() if ("*" in k or k in sm)}, **d)
        super().__init__(P)
        s.J = {k: v for k, v in H.joints(P).items()}
        s.h = lambda b: s.J[b + "____head"]
        p = s.skin = skin(P)
        q_ = P[H.FV].mean(1)
        mz = q_[WT[H.FV][..., 2].mean(1) > 0.9][:, 2].max()
        ey = s.J["eye.L____head"][1]
        ly = ey - 0.0385 * d["height"]
        p.keep(
            ~(
                (WT[H.FV][..., 2].mean(1) > 0.8)
                & (np.abs(q_[:, 0]) < 0.022)
                & (np.abs(q_[:, 1] - ly) < 0.02)
                & (q_[:, 2] < mz - 0.036)
                & (q_[:, 2] > 0.0)
            )
        )
        f = f"skin_{age}_{skin_}_{sex}.jpg"
        t = relief3d(p, tone2(p, img(f), tn), 1.15 if m else 0.8)
        es = s.h("eye.L")
        y0 = es[1]
        zf = P[H.FV[WT[H.FV][..., 2].mean(1) > 0.9]][..., 2].max()
        mth = s.h("jaw") if "jaw____head" in s.J else es
        mo = P[H.FV][..., 2].mean(1)
        lm = s.mouth = y0 - 0.0385 * d["height"]
        hd = lambda x, y, z: st(es[2] - 0.075, es[2] - 0.02, z) * (y > lm - 0.07)
        if stubble or lips or bindi or tikka:

            def fn(x, y, z, c=0):
                return None

            if stubble:
                rs = np.random.default_rng(3)
                n = rs.random((1024, 1024)) * 0.5 + 0.5
                t = paint(
                    p,
                    t,
                    lambda x, y, z: (
                        "#1d130e",
                        stubble
                        * 0.62
                        * n
                        * hd(x, y, z)
                        * np.maximum(
                            st(lm + 0.012, lm - 0.012, y)
                            if False
                            else (1 - st(lm - 0.03, lm + 0.012, y + 0.35 * (0.05 - np.abs(x)).clip(0) * 0))
                            * st(lm - 0.072, lm - 0.035, y),
                            band(y, lm + 0.009, lm + 0.02, 0.004) * (1 - st(0.024, 0.034, np.abs(x))),
                        )
                        * (1 - band(y, lm - 0.011, lm + 0.009, 0.002) * (1 - st(0.02, 0.028, np.abs(x))))
                        * (1 - 0.45 * st(0.0, 0.06, np.abs(x)) * st(lm - 0.02, lm + 0.01, y)),
                    ),
                )
            if lips:
                t = paint(
                    p,
                    t,
                    lambda x, y, z: (
                        lips,
                        0.55
                        * band(y, lm - 0.0095, lm + 0.0075, 0.0025)
                        * (1 - st(0.017, 0.026, np.abs(x)))
                        * (z > zf - 0.035),
                    ),
                )
            if bindi:
                t = paint(p, t, lambda x, y, z: (bindi, (np.hypot(x, y - y0 - 0.021) < 0.0036) * (z > zf - 0.05)), 2048)
            if tikka:
                t = paint(
                    p,
                    t,
                    lambda x, y, z: (
                        "#b8241c",
                        0.85 * (np.hypot(x / 0.8, (y - y0 - 0.027) / 1.4) < 0.0075) * (z > zf - 0.06),
                    ),
                    2048,
                )
        hy = s.hy = s.h("upperleg01.L")[1]
        by = s.h("spine02")[1]
        s.under = lambda x, y, z: np.maximum(
            band(y, hy - 0.11, hy + 0.055, 0.006) * (np.abs(x) < 0.24),
            0 if m else band(y, by + 0.035, by + 0.12, 0.006) * (np.abs(x) < 0.2),
        )
        t = paint(
            p, t, lambda x, y, z: ("#15161b", s.under(x, y, z))
        )  # underwear is part of the body: nobody can ever be bare
        s.add(p, t)
        s.add(eyes(P), img(f"eyes_{eye}.png"), 2.2)
        q = proxy(f"proxies/eyebrows_{brow}.pack", P)
        t_ = tint(img(q.tex), "#8a8580" if grey > 0.6 else "#140d09", 1, 0.3)
        t_[..., 3] = np.clip(t_[..., 3] * 2.6, 0, 1)
        s.add(q, t_, 4.5)
        if not m:
            t = s.L[0][1]
            ex = [s.h("eye.L"), s.h("eye.R")]
            s.L[0] = (
                p,
                paint(
                    p,
                    t,
                    lambda x, y, z: (
                        "#140b08",
                        0.8
                        * sum(
                            band(np.hypot((x - e[0]) / 1.12, (y - e[1] + 0.0035) / 0.82), 0.0125, 0.0148, 0.0011)
                            * (y > e[1] + 0.0005)
                            for e in ex
                        )
                        * (z > zf - 0.06),
                    ),
                    2048,
                ),
                1.0,
            )
        if lash:
            q = proxy(f"proxies/eyelashes_{lash or 'eyelashes01'}.pack", P)
            s.add(q, tint(img(q.tex), "#0a0706", 1, 0.2), 5)
        near = P[(np.abs(P[:, 0]) < 0.01) & (np.abs(P[:, 1] - lm) < 0.008) & (WT[:, 2] > 0.9)]
        lz = near[:, 2].max()  # behind the lips: a dark mouth and a row of upper teeth, seen when somebody speaks
        for wd, y0_, y1_, dz, c_ in (
            (0.026, lm + 0.012, lm - 0.02, 0.017, "#2b0d0e"),
            (0.019, lm + 0.003, lm - 0.0055, 0.0125, "#e4ddcf"),
        ):
            g_ = np.array(
                [
                    [[x * wd, y, lz - dz - (x * x) * 0.012] for x in np.linspace(-1, 1, 7)]
                    for y in (y0_, (y0_ + y1_) / 2, y1_)
                ]
            )
            i_, j_ = np.meshgrid(range(2), range(6), indexing="ij")
            i_, j_ = i_.ravel(), j_.ravel()
            f_ = np.stack([i_ * 7 + j_, (i_ + 1) * 7 + j_, (i_ + 1) * 7 + j_ + 1, i_ * 7 + j_ + 1], 1)
            w_ = np.zeros((21, len(GB)))
            w_[:, 2] = 1
            q = Piece(
                g_.reshape(-1, 3), f_, np.full((21, 2), 0.5) + g_.reshape(-1, 3)[:, :2] * 0.01, f_, w_, None, "mouth"
            )
            q.kind = "mouth"
            s.add(q, s.solid(c_), 0.3)
        if hair:
            q = proxy(f"proxies/hair_{hair}.pack", P)
            s.hair = q
            ny = s.h("head")[1] + 0.02
            fr = st(0.03, -0.05, q.P[:, 2] - s.h("eye.L")[2] + 0.06)
            sw = st(ny, ny - 0.2, q.P[:, 1]) * (0.35 + 0.65 * fr)
            tot = q.W.sum(1)
            q.W[:] = 0
            q.W[:, 2] = tot * (1 - sw)
            q.W[:, 17] = tot * sw
            s.add(
                q,
                tint(
                    img(q.tex),
                    hc if not grey else "#%02x%02x%02x" % tuple(int(40 + 130 * grey) for _ in range(3)),
                    1,
                    0.8,
                ),
                1.5,
            )

    def wear(
        s,
        n,
        part=None,
        col=None,
        solid=False,
        cut=None,
        gain=1.0,
        k=1.0,
        fn=None,
        px=1.0,
        cover=True,
        hem=None,
        puff=0.002,
        floor=None,
        big=False,
        trim=None,
    ):
        """part: 'top' 'bottom' or None = all. cut(centre of face) keeps a face. fn = extra paint"""
        p = proxy(f"proxies/{n}.pack", s.P)
        hy = s.h("upperleg01.L")[1]
        f = p.tex
        so = f.rsplit(".", 1)[0] + "_solid." + f.rsplit(".", 1)[1]
        t = img(so if solid and os.path.exists(T + so) else f)
        nf = f.rsplit(".", 1)[0] + "_normal.jpg"
        if solid and max(t.shape) < 1024:
            t = cv2.resize(t, (1024, 1024))
        if os.path.exists(T + nf):
            t = relief(t, nf)
        m = np.ones(len(p.F), bool)
        if part:
            m = np.zeros(len(p.F), bool)
            mid = hy + 0.03
        if part:
            for y, q in split(p):
                low = (y.min() + y.max()) / 2 < mid if y.max() < hy + 0.2 else False
                m |= q if low == (part == "bottom") else False
        if big:
            c_ = p.comps()[p.F[:, 0]]
            n_ = np.bincount(c_[m])
            m &= c_ == n_.argmax()  # the jacket without the shirt under it
        if floor:
            f_ = p.P[p.F][..., 1]
            m &= f_.max(1) > floor
        if cut is not None:
            m &= cut(p.P[p.F].mean(1), p.W[p.F].mean(1))
        if trim:
            m &= (trim[0](p.P, p.W)[p.F] < trim[1]).any(1)
        whole = m.all()
        p.keep(m)
        if trim:
            s.edge(p, trim[0](p.P, p.W), trim[1])
        if floor:
            q_ = np.unique(p.F)
            p.P[q_, 1] = np.maximum(p.P[q_, 1], floor)
        if col:
            used = posmap(p, (256, 256))
            t2 = t.copy()
            a = cv2.resize(np.isfinite(used[..., 0]).astype(np.float32), t.shape[1::-1]) > 0.5
            l = lum(t)
            md = float(np.median(l[a])) if a.any() else 0.5
            g = np.clip(1 + (l / max(md, 0.05) - 1) * gain, 0.5 if solid else 0.25, 1.9)
            t[..., :3] = t[..., :3] * (1 - k) + np.clip(hexr(col) * g, 0, 1) * k
        if fn:
            t = paint(p, t, fn)
        if puff:
            q4 = p.P[p.F]
            fn_ = np.cross(q4[:, 1] - q4[:, 0], q4[:, 2] - q4[:, 0])
            N = np.zeros_like(p.P)
            [np.add.at(N, p.F[:, j], fn_) for j in range(4)]
            p.P = p.P + N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12) * puff
        Y = p.P[np.unique(p.F)]
        lo, hi = Y[:, 1].min(), Y[:, 1].max()
        s.inside(p, not whole)
        s.add(p, t, px)
        return p

    def edge(
        s, p, g, lim
    ):  # a clean armhole: points beyond the line slide back along their threads until they lie on it, then the edge is evened out
        F = p.F
        out = g > lim
        P2, W2 = np.zeros_like(p.P), np.zeros_like(p.W)
        n = np.zeros(len(p.P))
        U = [p.U]
        FU = p.FU.copy()
        base = len(p.U)
        for f in np.where(out[F].any(1))[0]:
            for j in range(4):
                v = F[f, j]
                if not out[v]:
                    continue
                nb = [k for k in ((j + 1) % 4, (j + 3) % 4) if not out[F[f, k]] and F[f, k] != v] or [
                    k for k in ((j + 2) % 4,) if not out[F[f, k]]
                ]
                if not nb:
                    continue
                uv = np.zeros(2)
                for k in nb:
                    a = F[f, k]
                    t = np.clip((lim - g[a]) / max(g[v] - g[a], 1e-6), 0.02, 1)
                    P2[v] += p.P[a] + (p.P[v] - p.P[a]) * t
                    W2[v] += p.W[a] + (p.W[v] - p.W[a]) * t
                    n[v] += 1
                    uv += p.U[p.FU[f, k]] + (p.U[p.FU[f, j]] - p.U[p.FU[f, k]]) * t
                U.append((uv / len(nb))[None])
                FU[f, j] = base
                base += 1
        q = n > 0
        p.P[q] = P2[q] / n[q, None]
        p.W[q] = W2[q] / n[q, None]
        p.U = np.vstack(U)
        p.FU = FU
        e = np.sort(np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]), 1)
        e = e[e[:, 0] != e[:, 1]]
        u, c = np.unique(e, axis=0, return_counts=True)
        u = u[c == 1]
        u = u[q[u].all(1)]
        for _ in range(6):
            A = np.zeros_like(p.P)
            k = np.zeros(len(p.P))
            [(np.add.at(A, u[:, i], p.P[u[:, 1 - i]]), np.add.at(k, u[:, i], 1)) for i in (0, 1)]
            w = k == 2
            p.P[w] = p.P[w] * 0.5 + A[w] / 2 * 0.5

    def inside(s, p, only):  # skin that lies under this cloth, away from its hems, is not drawn
        from scipy.spatial import cKDTree

        F = p.F
        q4 = p.P[F]
        fn_ = np.cross(q4[:, 1] - q4[:, 0], q4[:, 2] - q4[:, 0])
        N = np.zeros_like(p.P)
        [np.add.at(N, F[:, j], fn_) for j in range(4)]
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
        e = np.sort(np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]), 1)
        u, c = np.unique(e, axis=0, return_counts=True)
        hem = np.unique(u[c == 1])
        U = np.unique(F)
        d, k = cKDTree(p.P[U]).query(s.P)
        k = U[k]
        dep = ((s.P - p.P[k]) * N[k]).sum(1)
        dh = cKDTree(p.P[hem]).query(s.P)[0] if len(hem) else np.full(len(s.P), 9.0)
        hid = np.zeros(len(s.P), bool)
        hid[p.hide] = True
        mid = ~np.isin(k, hem) & (dh > 0.02)
        ok = (dep < 0.004) & (d < 0.04) & mid & (WT[:, 2] < 0.3) & (WT[:, 13:17].sum(1) < 0.3)
        p.hide = np.where(ok | (hid & (d < 0.08) & mid if only else hid))[0]

    def decent(s):  # every person is covered from the waist to mid-thigh, women also over the chest
        from scipy.spatial import cKDTree

        u = np.unique(H.FV)
        V = s.P[u]
        w = WT[u]
        c = np.vstack([p.P[p.F].mean(1) for p, _, _ in s.L if p.kind in ("outfit", "sewn")] or [np.full((1, 3), 9.0)])
        g = s.gone[u] | (cKDTree(c).query(V)[0] < 0.04)
        a = (np.abs(V[:, 1] - (s.hy - 0.02)) < 0.05) & (w[:, [0, 7, 9]].sum(1) > 0.8)
        r = [g[a].mean()]
        if s.sex == "female":
            b = (np.abs(V[:, 1] - (s.h("spine02")[1] + 0.06)) < 0.04) & (V[:, 2] > 0) & (w[:, 1] > 0.8)
            r.append(g[b].mean())
        return min(r)

    def trousers(s, col=None, n=None, **k):
        q = s.wear(
            n or ("outfit_male_casualsuit04" if s.sex == "male" else "outfit_female_casualsuit01"),
            "bottom",
            col,
            puff=0.003,
            **k,
        )
        y = q.P[np.unique(q.F)][:, 1]
        W = WT
        leg = W[:, 7:11].sum(1) + W[:, :2].sum(1)
        V = q.P[np.unique(q.F)]
        z0 = V[V[:, 1] > y.max() - 0.2][:, 2].mean()
        an = lambda v: ((np.arctan2(v[:, 0], v[:, 2] - z0) / (2 * np.pi) + 0.5) * 24).astype(int) % 24
        rim = np.array(
            [
                V[(an(V) == i) | (an(V) == (i + 1) % 24) | (an(V) == (i - 1) % 24)][:, 1].max(initial=0)
                for i in range(24)
            ]
        )
        s.gone |= (leg > 0.6) & (s.P[:, 1] > y.min() + 0.035) & (s.P[:, 1] < rim[an(s.P)] - 0.006)
        s.cuff = y.min()
        return q

    def shoes(s, n=2, col=None, sock=False, **k):
        q = proxy(f"proxies/shoes_shoes0{n}.pack", s.P)
        a = s.h("foot.L")[1]
        y = q.P[q.F][..., 1].max(1)
        if not sock:
            q.keep(y < a + 0.022)
        t = img(q.tex)
        t = tint(t, col, 1, 0.8) if col else t
        h = q.hide
        q.hide = h[s.P[h][:, 1] < a + 0.012] if not sock else h
        s.add(q, t, 0.8)
        return q

    # ---------- sewn from rings around the body ----------
    def rings(s, ys, off, src, n=40, cen=None, fold=None, sm=2):
        out = []
        a = np.arange(n) / n * 2 * np.pi
        for i, y in enumerate(ys):
            w_ = 0.03
            while (np.abs(src[:, 1] - y) < w_).sum() < 24:
                w_ *= 1.5
            q = src[np.abs(src[:, 1] - y) < w_]
            c = np.array([0, np.median(q[:, 2])]) if cen is None else cen
            d = q[:, [0, 2]] - c
            an = np.arctan2(d[:, 0], d[:, 1]) % (2 * np.pi)
            r = np.hypot(*d.T)
            R = np.array([(r * np.maximum(0, np.cos(an - b))).max() for b in a])  # support line, so cloth spans hollows
            for _ in range(sm):
                R = (np.roll(R, 1) + R * 2 + np.roll(R, -1)) / 4
            R = R + (off[i] if np.ndim(off) else off)
            R = R * (1 if fold is None else fold(a, i / (len(ys) - 1)))
            out.append(np.stack([c[0] + np.sin(a) * R, np.full(n, y), c[1] + np.cos(a) * R], 1))
        return np.array(out)

    def tube(s, G, W, tex, px=1.0, cap=False):
        m, n = G.shape[:2]
        i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing="ij")
        i, j = i.ravel(), j.ravel()
        k = (j + 1) % n
        F = np.stack([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j], 1)[:, ::-1]
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]
        v = 1 - L / L[-1]
        U = np.stack(np.meshgrid(np.arange(n + 1) / n, v), 2).reshape(-1, 2)
        f = lambda a, b: a * (n + 1) + b
        FU = np.stack([f(i, j), f(i, j + 1), f(i + 1, j + 1), f(i + 1, j)], 1)[:, ::-1]
        p = Piece(G.reshape(-1, 3), F, U, FU, W, None, "sewn")
        s.add(p, tex, px)
        return p

    def legw(s, Q, top, k=0.85):  # cloth over the legs: swings with the nearer thigh and shin
        hy, ky = s.h("upperleg01.L")[1], s.h("lowerleg01.L")[1]
        W = np.zeros((len(Q), len(GB)))
        d = st(top, ky, Q[:, 1]) * k
        l = st(-0.09, 0.09, Q[:, 0])
        sh = st(ky + 0.08, ky - 0.16, Q[:, 1]) * 0.75
        W[:, 0] = 1 - d
        W[:, 7], W[:, 9] = d * l * (1 - sh), d * (1 - l) * (1 - sh)
        W[:, 8], W[:, 10] = d * l * sh, d * (1 - l) * sh
        return W

    def skirt(s, top, hem, tex, flare=0.05, fold=0.02, nf=11, off=0.012, px=1.0, rows=12, slit=0, hide=True):
        ys = np.linspace(top, hem, rows)
        b = s.P[(WT[:, 0] + WT[:, 7:11].sum(1) > 0.5)]
        b = b[np.unique(H.FV)[np.unique(H.FV) < len(b)]] if False else b
        used = np.zeros(len(s.P), bool)
        used[np.unique(H.FV)] = True
        b = s.P[used & (WT[:, 0] + WT[:, 7:11].sum(1) > 0.5)]
        hy = s.h("upperleg01.L")[1]
        G = s.rings(
            ys,
            off,
            np.vstack([b]),
            fold=lambda a, u: 1 + (flare * u + fold * u * np.sin(a * nf) * (0.6 + 0.4 * np.sin(a * 3 + 1))),
        )
        # the source gets narrow at the knees: never narrower than just below the hips unless asked
        R = np.linalg.norm(G - G.mean(1, keepdims=True), axis=2)
        h_ = np.argmin(np.abs(ys - (hy - 0.02)))
        for i in range(h_ + 1, rows):
            u = (i - h_) / (rows - 1 - h_)
            c = G[i].mean(0)
            k = np.maximum(
                R[i], R[h_] * (1 - 0.12 * u + flare * u) * (1 + fold * u * np.sin(np.arange(40) / 40 * 2 * np.pi * nf))
            )
            d = G[i] - c
            c[0] = 0
            c[2] = G[h_].mean(0)[2]
            G[i] = c + d / np.linalg.norm(d, axis=1, keepdims=True) * k[:, None]
            G[i][:, 1] = ys[i]
        Q = G.reshape(-1, 3)
        s.tube(G, s.legw(Q, top), tex, px)
        if hide:
            lg = WT[:, [0, 7, 8, 9, 10]].sum(1)
            s.gone |= (lg > 0.5) & (s.P[:, 1] < top - 0.03) & (s.P[:, 1] > hem + 0.06)
        return G

    def solid(s, col, n=8):
        t = np.ones((n, n, 4), np.float32)
        t[..., :3] = hexr(col)
        return t

    def ring(s, c, nrm, R, r, col, n=20, m=6, sx=1.0, bone="head", arc=(0, 1)):  # wire ring: glasses, earrings, bangles
        nrm = np.array(nrm, float)
        nrm /= np.linalg.norm(nrm)
        a = np.cross([0, 1, 0], nrm)
        a = a / np.linalg.norm(a) if np.linalg.norm(a) > 0.1 else np.array([1.0, 0, 0])
        b = np.cross(nrm, a)
        t = np.arange(n) / n * 2 * np.pi
        G = []
        for q in np.arange(m) / m * 2 * np.pi:
            rr = R + r * np.cos(q)
            G.append(np.array(c) + np.outer(np.cos(t) * rr * sx, a) + np.outer(np.sin(t) * rr, b) + nrm * r * np.sin(q))
        G = np.array(G + [G[0]])
        W = np.zeros((G.size // 3, len(GB)))
        W[:, GB.index(bone)] = 1
        return s.tube(G, W, s.solid(col), 0.3)

    def rod(s, a, b, r, col, bone="head"):
        a, b = np.array(a, float), np.array(b, float)
        d = (b - a) / np.linalg.norm(b - a)
        u = np.cross(d, [0, 1, 0])
        u /= np.linalg.norm(u)
        v = np.cross(d, u)
        t = np.arange(5) / 5 * 2 * np.pi
        C = np.outer(np.cos(t), u) * r + np.outer(np.sin(t), v) * r
        G = np.array([a + C, b + C])
        W = np.zeros((10, len(GB)))
        W[:, GB.index(bone)] = 1
        return s.tube(G, W, s.solid(col), 0.2)

    def glasses(s, col="#5a3218", R=0.0225, sx=1.12):
        for S_ in "LR":
            e = s.h("eye." + S_)
            q = 1 if S_ == "L" else -1
            c = e + [q * 0.002, -0.003, 0.034]
            s.ring(c, [q * 0.16, 0, 1], R, 0.0016, col, 26, 6, sx)
            s.rod(c + [q * R * sx, 0.008, -0.003], [q * 0.076, e[1] + 0.006, e[2] - 0.085], 0.0014, col)
        a, b = s.h("eye.L"), s.h("eye.R")
        s.rod([b[0] + R * 0.98, a[1] + 0.002, a[2] + 0.036], [a[0] - R * 0.98, a[1] + 0.002, a[2] + 0.036], 0.0014, col)

    def hoops(s, col="#d9a441", R=0.013):
        hd = s.P[(WT[:, 2] > 0.99)]
        e = s.h("eye.L")
        for q in (1, -1):
            m = hd[
                (hd[:, 0] * q > 0.06)
                & (hd[:, 1] < e[1] - 0.02)
                & (hd[:, 1] > e[1] - 0.05)
                & (hd[:, 2] < e[2] - 0.06)
                & (hd[:, 2] > e[2] - 0.13)
            ]
            c = m[(m[:, 0] * q).argmax()] if len(m) else np.array([q * 0.073, e[1] - 0.035, e[2] - 0.1])
            s.ring(c + [q * 0.003, -R - 0.002, 0], [1, 0, 0.25], R, 0.0012, col, 18, 5)

    def hat(s, tex, rise, brim=0, low=0.028, off=0.006, slope=0.0):  # topi, cap
        hr = s.hair.P if getattr(s, "hair", None) else s.P
        hd = np.vstack([s.P[(WT[:, 2] > 0.99)]])
        e = s.h("eye.L")
        top = hd[:, 1].max()
        y0 = e[1] + low
        y0 = e[1] + low + 0.02
        ys = [y0, (y0 + top) / 2, top - 0.004 + rise * 0.1, top + 0.006 + rise * 0.2, top + 0.009 + rise * 0.2]
        k = [1, 1.0, 0.95, 0.78, 0.02]
        src = hd.copy()
        G = []
        base = s.rings([y0 + 0.012], off, src, 28)[0]
        c = base.mean(0)
        for y, q in zip(ys, k):
            g = c + (base - c) * [q, 1, q]
            g[:, 1] = y + slope * (g[:, 2] - c[2])
            G.append(g)
        G = np.array(G)
        W = np.zeros((G.size // 3, len(GB)))
        W[:, 2] = 1
        s.tube(G, W, tex, 1.2)
        # hair above the band is under the hat
        if getattr(s, "hair", None):
            f = s.hair.P[s.hair.F]
            s.hair.keep(f[..., 1].max(1) < y0 + 0.02 + slope * 0)
        if brim:
            B = np.array([base * [1, 0, 1] + [0, y0 + 0.006, 0], base * [1, 0, 1] + [0, y0 + 0.006, 0]])
            f = np.clip((base[:, 2] - c[2]) / (base[:, 2].max() - c[2]), 0, 1) ** 0.7
            B[1] += np.stack([(base[:, 0] - c[0]) * 0.12 * f, -0.02 * f, brim * f], 1)
            s.tube(B, np.eye(len(GB))[np.full(56, 2)], s.solid(brimc := getattr(s, "brimc", "#0e1628")), 0.4)
        return G

    def crown(s, rows, tex, tilt=(0, 0)):  # a hat from rings around the head. rows: (height, width, to the side)
        hd = s.P[WT[:, 2] > 0.99]
        y0 = s.h("eye.L")[1] + 0.048
        base = s.rings([y0 + 0.012], 0.01, hd, 28)[0]
        c = base.mean(0)
        G = []
        for y, k, x in rows:
            g = c + (base - c) * [k, 1, k] + [x, 0, 0]
            g[:, 1] = y0 + y + (g[:, 0] * tilt[0] + (g[:, 2] - c[2]) * tilt[1]) * min(1, y / 0.04)
            G.append(g)
        W = np.zeros((len(G) * 28, len(GB)))
        W[:, 2] = 1
        s.tube(np.array(G), W, tex, 1.3)
        s.hair.keep(s.hair.P[s.hair.F][..., 1].max(1) < y0 + 0.034)
        s.gone |= (WT[:, 2] > 0.9) & (s.P[:, 1] > y0 + 0.008)
        return base + [0, y0 - base[0, 1], 0], c

    def badge(s, at, nrm, R, col="#d9b04a"):
        s.ring(at, nrm, R * 0.5, R * 0.5, col, 12, 6)

    def visor(s, base, c, out, drop, col):
        f = np.clip((base[:, 2] - c[2]) / (base[:, 2].max() - c[2]), 0, 1) ** 0.6
        edge = base + np.stack([(base[:, 0] - c[0]) * 0.1 * f, -drop * f, out * f], 1)
        for B in ((base, edge), (edge - [0, 0.003, 0], base - [0, 0.003, 0])):
            s.tube(np.array(B), np.eye(len(GB))[np.full(56, 2)], s.solid(col), 0.4)

    def field_cap(s, col):
        base, c = s.crown(
            [(-0.004, 1.0, 0), (0.05, 1.02, 0), (0.066, 0.98, 0), (0.074, 0.8, 0), (0.077, 0.02, 0)], cloth(col), (0, -0.1)
        )
        s.visor(base, c, 0.06, 0.03, col)

    def front(s, ys, wide, off, tex, bow=0.0):  # a strip of cloth down the middle of the chest
        used = np.unique(H.FV)
        b = s.P[used][(WT[used][:, 1] + WT[used][:, 0] + WT[used][:, 2] > 0.6) & (s.P[used][:, 2] > 0)]
        cols, G = np.linspace(-1, 1, 7), []
        z = np.array([b[(np.abs(b[:, 1] - y) < 0.02) & (np.abs(b[:, 0]) < 0.03)][:, 2].max() for y in ys])
        for _ in range(3):
            z[1:-1] = np.maximum(z[1:-1], (z[:-2] + z[2:]) / 2)  # it hangs, it does not cling
        for y, w, q in zip(ys, wide, z):
            G.append([[k * w, y, q + off - bow * k * k * w] for k in cols])
        G = np.array(G)
        m, n = G.shape[:2]
        i, j = (v.ravel() for v in np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing="ij"))
        F_ = np.stack([i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1], 1)
        U_ = np.stack([np.tile(np.linspace(0, 1, n), m), np.repeat(np.linspace(1, 0, m), n)], 1)
        from scipy.spatial import cKDTree

        W = WT[used[cKDTree(s.P[used]).query(G.reshape(-1, 3))[1]]].copy()
        W[:, 1] += W[:, 3:7].sum(1)
        W[:, 3:7] = 0
        s.add(Piece(G.reshape(-1, 3), F_, U_, F_, W, None, "sewn"), tex, 1)

    def peaked(s, top="#eef0f0", band="#111318"):  # the white cap of the traffic police
        base, c = s.crown([(-0.002, 1.0, 0), (0.034, 1.02, 0)], s.solid(band))
        s.crown(
            [(0.03, 1.03, 0), (0.056, 1.2, 0), (0.066, 1.23, 0), (0.078, 1.12, 0), (0.084, 0.6, 0), (0.085, 0.02, 0)],
            cloth(top),
            (0, 0.16),
        )
        s.visor(base, c, 0.052, 0.026, band)
        s.badge([0, base[0, 1] + 0.048, base[:, 2].max() + 0.02], [0, 0.1, 1], 0.013)

    def beret(s, col="#6a1a2c"):
        base, c = s.crown([(-0.004, 1.0, 0), (0.012, 1.02, 0)], s.solid("#1a0d12"))
        s.crown(
            [
                (0.01, 1.03, 0),
                (0.036, 1.17, -0.008),
                (0.05, 1.18, -0.014),
                (0.064, 1.02, -0.014),
                (0.072, 0.55, -0.01),
                (0.074, 0.02, -0.01),
            ],
            cloth(col),
            (0.22, 0.05),
        )
        s.badge([0.03, base[0, 1] + 0.032, base[:, 2].max() + 0.004], [0.25, 0.1, 1], 0.012)


def marks(*L):  # several paints at once: (colour, mask), the last one lies on top
    def fn(x, y, z):
        c, k = np.zeros((*x.shape, 3), np.float32), np.zeros(x.shape, np.float32)
        for col, m in L:
            m = np.clip(m(x, y, z), 0, 1).astype(np.float32)
            c = c * (1 - m[..., None]) + hexr(col) * m[..., None]
            k = np.maximum(k, m)
        return c / np.maximum(k, 1e-3)[..., None], k

    return fn


def cloth(
    col, w=256, h=256, border=None, bh=0.12, motif=None, seed=1, edge="v", stripes=None
):  # woven cloth with a border and small motifs
    r = np.random.default_rng(seed)
    n = cv2.GaussianBlur(r.random((h, w)).astype(np.float32), (0, 0), 1.2)
    n = (n - n.mean()) / n.std() * 0.025
    Y, X = np.mgrid[0:h, 0:w]
    t = np.ones((h, w, 4), np.float32)
    t[..., :3] = hexr(col) * (1 + n[..., None] + 0.025 * np.sin(X * 2 * np.pi * 26 / w)[..., None])
    if motif:
        g = 32
        a = ((X + (Y // g % 2) * g // 2) % g - g / 2) ** 2 + (Y % g - g / 2) ** 2
        t[a < 14, :3] = hexr(motif)
        t[(a > 26) & (a < 36), :3] = t[(a > 26) & (a < 36), :3] * 0.6 + hexr(motif) * 0.4
    if stripes:
        m = (X * 10 // w) % 2 == 0
        t[m, :3] = t[m, :3] * 0.35 + hexr(stripes) * 0.65
    if border:
        b = Y > h * (1 - bh)
        t[b, :3] = hexr(border) * (1 + n[b, None])
        z = b & (((X // 6 + Y // 6) % 2) == 0)
        t[z, :3] *= 0.72
        e = np.abs(Y - h * (1 - bh)) < 2
        t[e, :3] = hexr(border) * 0.55
    return np.clip(t, 0, 1)


def dhaka(w=256, h=96, seed=4):  # the woven zigzag pattern of the Dhaka topi
    Y, X = np.mgrid[0:h, 0:w]
    t = np.ones((h, w, 4), np.float32)
    t[..., :3] = hexr("#ece3d2")
    z = (np.abs((X % 32) - 16) + Y) % 24
    t[z < 5, :3] = hexr("#a8242c")
    t[(z > 9) & (z < 12), :3] = hexr("#1d1b1b")
    t[(z > 16) & (z < 19), :3] = hexr("#d8862c")
    q = ((X // 8) + (Y // 8)) % 4 == 0
    t[q & (z > 19), :3] = hexr("#2f6b4a")
    return t
