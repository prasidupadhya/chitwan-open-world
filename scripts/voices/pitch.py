# Median pitch of each recorded voice (autocorrelation, 20 lines each). Women usually speak at 165-255 Hz, men at 85-155 Hz.
import glob
import os
import subprocess
import sys
import numpy as np

R = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "..", "..", "raw", sys.argv[1] if len(sys.argv) > 1 else "voice_raw", ""
)
V = {}
for f in glob.glob(R + "*.mp3"):
    V.setdefault(os.path.basename(f).split("_")[0], []).append(f)


def f0(f):
    x = np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-i", f, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
            capture_output=True,
        ).stdout,
        "<i2",
    ).astype(float)
    o = []
    for i in range(0, len(x) - 1024, 512):
        w = x[i : i + 1024]
        w = w - w.mean()
        if np.sqrt((w * w).mean()) < 500:
            continue
        s = np.fft.rfft(w * np.hanning(1024), 2048)
        a = np.fft.irfft(np.abs(s) ** 2)[:400]
        a /= a[0]
        k = 40 + a[40:267].argmax()
        if a[k] > 0.42:
            o.append(16000 / k)
    return o


def mf(f):
    x = np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-i", f, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
            capture_output=True,
        ).stdout,
        "<i2",
    ).astype(float)
    W = np.lib.stride_tricks.sliding_window_view(x, 512)[::256]
    e = np.sqrt((W**2).mean(1))
    W = W[e > 500] * np.hanning(512)
    P = np.abs(np.fft.rfft(W)) ** 2
    m = 2595 * np.log10(1 + np.linspace(0, 8000, 257) / 700)
    c = np.linspace(0, m[-1], 28)
    B = np.array([np.maximum(0, 1 - np.abs(m - q) / (c[1] - c[0])) for q in c[1:-1]])
    L = np.log(P @ B.T + 1)
    D = np.cos(np.pi / 26 * np.outer(np.arange(1, 14), np.arange(26) + 0.5))
    return L @ D.T


out = {}
for v in sorted(V):
    L = sorted(V[v])[:16]
    p = np.array(sum([f0(f) for f in L], []))
    out[v] = (np.median(p), np.vstack([mf(f) for f in L]).mean(0))
    print(v, "pitch", round(np.median(p)), "Hz, range", round(np.percentile(p, 10)), "-", round(np.percentile(p, 90)))
K = list(out)
M = np.array([out[k][1] for k in K])
M = (M - M.mean(0)) / M.std(0)
d = np.linalg.norm(M[:, None] - M[None], axis=2)
np.fill_diagonal(d, 99)
print("closest pairs", sorted([(round(d[i, j], 1), K[i], K[j]) for i in range(len(K)) for j in range(i)])[:5])
