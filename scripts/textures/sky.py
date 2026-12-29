# Real sky colours for the game: reads the precomputed scattering tables of the Bruneton atmosphere model shipped with @takram/three-atmosphere (MIT)
# and writes public/textures/sky.bin: [sun height][view height][angle from the sun] -> rgb, plus the colour of direct sunlight. usage: bake_sky.py <assets folder>
import sys
import os
import numpy as np

A = sys.argv[1] + "/"
O = os.path.dirname(os.path.abspath(__file__)) + "/../../public/textures/sky.bin"
Rb, Rt, H = 6360.0, 6420.0, np.sqrt(6420.0**2 - 6360.0**2)
NU, MUS, MU, R = 8, 32, 128, 32
MIN = np.cos(np.radians(102))
r = Rb + 0.2
rd = lambda n, s: np.fromfile(A + n, np.float16).reshape(*s, 4).astype(np.float64)[..., :3]
S, M, T = (
    rd("scattering.bin", (R, MU, NU * MUS)),
    rd("single_mie_scattering.bin", (R, MU, NU * MUS)),
    rd("transmittance.bin", (64, 256)),
)
tc = lambda x, n: 0.5 / n + x * (1 - 1 / n)


def samp(t, c):  # multilinear, c = texture coordinates 0-1 slowest axis first
    ix = [np.clip(x * n - 0.5, 0, n - 1) for x, n in zip(c, t.shape)]
    o = 0
    for k in range(1 << len(ix)):
        w = 1.0
        q = []
        for j, x in enumerate(ix):
            f = np.floor(x).astype(int)
            d = x - f
            b = k >> j & 1
            w = w * (d if b else 1 - d)
            q.append(np.minimum(f + b, t.shape[j] - 1))
        o = o + w[..., None] * t[tuple(q)]
    return o


def sky(mu, ms, nu):
    rho = np.sqrt(r * r - Rb * Rb)
    d = -r * mu + np.sqrt(np.maximum(0, r * r * (mu * mu - 1) + Rt * Rt))
    um = 0.5 + 0.5 * tc((d - (Rt - r)) / (rho + H - (Rt - r)), MU // 2)
    ur = tc(rho / H, R)
    ds = -Rb * ms + np.sqrt(np.maximum(0, Rb * Rb * (ms * ms - 1) + Rt * Rt))
    a = (ds - (Rt - Rb)) / (H - (Rt - Rb))
    D = -Rb * MIN + np.sqrt(Rb * Rb * (MIN * MIN - 1) + Rt * Rt)
    K = (D - (Rt - Rb)) / (H - (Rt - Rb))
    us = tc(np.maximum(1 - a / K, 0) / (1 + a), MUS)
    un = (nu + 1) / 2 * (NU - 1)
    f = np.floor(un)
    w = (un - f)[..., None]
    g = lambda t: (
        samp(t, (ur + 0 * mu, um, (f + us) / NU)) * (1 - w)
        + samp(t, (ur + 0 * mu, um, (np.minimum(f + 1, NU - 1) + us) / NU)) * w
    )
    ph = 3 / (16 * np.pi) * (1 + nu * nu)
    G = 0.8
    pm = 3 / (8 * np.pi) * (1 - G * G) / (2 + G * G) * (1 + nu * nu) / (1 + G * G - 2 * G * nu) ** 1.5
    return g(S) * ph[..., None] + g(M) * pm[..., None]


def sun(ms):
    rho = np.sqrt(r * r - Rb * Rb)
    d = -r * ms + np.sqrt(np.maximum(0, r * r * (ms * ms - 1) + Rt * Rt))
    return samp(T, (tc(rho / H, 64) + 0 * ms, tc((d - (Rt - r)) / (rho + H - (Rt - r)), 256)))


E_, V, Z = 40, 48, 24
el = np.radians(-12 + 72 * (np.arange(E_) / (E_ - 1)) ** 1.6)
v = (np.arange(V) / (V - 1)) ** 2
az = np.pi * np.arange(Z) / (Z - 1)  # sun -12..60 degrees, finer when low
e, y, a = np.meshgrid(el, v, az, indexing="ij")
y = np.maximum(y, 0.002)
nu = np.clip(y * np.sin(e) + np.sqrt(1 - y * y) * np.cos(e) * np.cos(a), -1, 1)
L = np.maximum(0, sky(y, np.sin(e), nu)) * (np.array([114974.92, 71305.95, 65310.55]) / 66000)
s = np.maximum(sun(np.sin(np.maximum(el, np.radians(-0.5)))), 0) * (
    np.array([98242.79, 69954.40, 66475.01]) / 66000 * [1.474, 1.8504, 1.91198] / 1.8504
)
if __name__ == "__main__":
    lum = L @ [0.2126, 0.7152, 0.0722]
    m = np.maximum(lum.mean((1, 2)), 1e-9)
    N = L / m[:, None, None, None]
    N = np.nan_to_num(N)
    p = np.minimum(N, 40)
    q = np.round(np.sqrt(p / 40) * 65535).astype(
        "<u2"
    )  # each sun height scaled to mean brightness 1; the game sets the exposure as an eye would
    for d in (45, 10, 2, 0, -4):
        i = np.abs(np.degrees(el) - d).argmin()
        print(
            round(np.degrees(el[i]), 1),
            "zenith",
            np.round(N[i, -1, 0], 2),
            "horizon to sun",
            np.round(N[i, 1, 0], 2),
            "away",
            np.round(N[i, 1, -1], 2),
            "sunlight",
            np.round(s[i], 2),
            "mean",
            round(m[i], 4),
        )
    open(O, "wb").write(q.tobytes() + s.astype("<f4").tobytes())
    print(os.path.getsize(O))
