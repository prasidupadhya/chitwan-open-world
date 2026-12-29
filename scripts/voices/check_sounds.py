# Checks every recording in the game: clipping, clicks, DC offset, hot edges, loop seams, and that all voices are equally loud.
# The click rule (a sample step > 0.42 and > 14x the slope around it) follows Bloodshot's audio QA (MIT, github.com/anomalyco/bloodshot).
import json
import subprocess
import sys
import os
import numpy as np
from concurrent.futures import ThreadPoolExecutor

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/audio/")
SR = 24000


def dec(b):
    return np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(SR), "pipe:1"],
            input=b,
            capture_output=True,
        ).stdout,
        np.float32,
    )


def look(x, loop):
    if len(x) < 100:
        return {"empty": 1}
    d = np.abs(np.diff(x))
    s = np.convolve(d, np.ones(17) / 17, "same")
    s2 = (s * 17 - d) / 16
    e = lambda y: 20 * np.log10(np.sqrt((y**2).mean()) + 1e-9)
    r = {}
    if (np.abs(x) > 0.999).sum() > 3:
        r["clipped"] = int((np.abs(x) > 0.999).sum())
    c = int(((d > 0.42) & (d > 14 * s2)).sum())
    if c:
        r["clicks"] = c
    if abs(x.mean()) > 0.01:
        r["dc"] = round(float(x.mean()), 3)
    n = SR // 200
    if loop:
        r["seam_ratio"] = round(float(abs(x[0] - x[-1]) / (np.percentile(d, 99) + 1e-6)), 1)
        r["seam_db"] = round(float(e(x[: SR // 10]) - e(x[-SR // 10 :])), 1)
    else:
        if np.abs(x[:12]).max() > 0.12:
            r["hot_start"] = round(float(np.abs(x[:12]).max()), 2)
        if np.abs(x[-12:]).max() > 0.06:
            r["cut_end"] = round(float(np.abs(x[-12:]).max()), 2)
    return r


def loud(x):  # level of the spoken parts only
    n = SR // 50
    f = x[: len(x) // n * n].reshape(-1, n)
    r = np.sqrt((f**2).mean(1))
    a = r[r > r.max() * 0.12]
    return 20 * np.log10(np.sqrt((a**2).mean()) + 1e-9)


if __name__ == "__main__":
    P = ThreadPoolExecutor(4)
    S = json.load(open(D + "snd.json"))
    B = open(D + "snd.bin", "rb").read()
    bad = {}
    for k, r in zip(S, P.map(lambda k: look(dec(B[S[k][0] : S[k][0] + S[k][1]]), k[:2] in ("L_", "E_")), S)):
        if k[:2] in ("L_", "E_"):
            q = {**r}
            ok = q.pop("seam_ratio", 0) < 3 and abs(q.pop("seam_db", 0)) < 4
            r = q if ok else r
        if r:
            bad[k] = r
    print("sounds", len(S), "with remarks", len(bad))
    [print(" ", k, v) for k, v in bad.items()]
    V = json.load(open(D + "voices.json"))
    B = open(D + "voices.bin", "rb").read()
    J = [(w, k, *V[w][k][:2]) for w in V for k in V[w]]
    L = {}
    vb = {}

    def one(j):
        x = dec(B[j[2] : j[2] + j[3]])
        return loud(x), look(x, False)

    for j, (l, r) in zip(J, P.map(one, J)):
        L.setdefault(j[0], []).append(l)
        if r:
            vb[j[0] + "/" + j[1]] = r
    m = {w: float(np.median(v)) for w, v in L.items()}
    A = np.concatenate(list(L.values()))
    print("voice lines", len(J), "with remarks", len(vb))
    [print(" ", k, v) for k, v in list(vb.items())[:25]]
    print(
        "speaker level spread dB",
        round(max(m.values()) - min(m.values()), 1),
        "| line 5-95% spread dB",
        round(float(np.percentile(A, 95) - np.percentile(A, 5)), 1),
        "| quietest",
        min(m, key=m.get),
        "loudest",
        max(m, key=m.get),
        "| median dBFS",
        round(float(np.median(A)), 1),
    )
