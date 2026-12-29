# is the tune clearly above the backing? level of lead buses against everything else in 500-4000 Hz, per 4 s window; and strong-beat clash of tune against chord
import sys
import numpy as np
import songs
from band import *
from scipy.signal import butter, sosfilt

for n in sys.argv[1:]:
    s, end, plan = getattr(songs, n)()
    q = butter(3, [500, 4000], "bp", fs=SR, output="sos")
    G = {}
    for k, x in s.T.items():
        y = eq(x.astype(float), *plan[k][2]) if plan[k][2] else x
        y = y / rms(y) * 0.1 * 10 ** (plan[k][0] / 20)
        G[k] = sosfilt(q, y.mean(1))
    N = int(4 * SR)
    L = [k for k in ("sar", "flute", "tun", "hn") if k in G]
    r = []
    for i in range(0, s.n - N, N):
        a = np.sqrt(sum((G[k][i : i + N] ** 2).mean() for k in L))
        b = np.sqrt(sum((v[i : i + N] ** 2).mean() for k, v in G.items() if k not in L)) + 1e-6
        if a > 0.004:
            r.append(20 * np.log10(a / b))
    print(
        n,
        "lead over backing dB: median %.1f, lowest tenth %.1f" % (np.median(r), np.percentile(r, 10)),
        {k: round(20 * np.log10(rms(v[:, None]) + 1e-9)) for k, v in G.items()},
    )
