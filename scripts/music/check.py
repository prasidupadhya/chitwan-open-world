import subprocess
import sys
import numpy as np
import re
import glob
import os

SR = 44100


def rd(f):
    return np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True
        ).stdout,
        np.float32,
    ).reshape(-1, 2)


KEY = dict(sanjh=2, dohori=7, selo=9, tharu=2, vihan=0, raat=9, bhaag=2, bazaar=7)
SC = dict(sanjh="maj", dohori="maj", selo="maj", tharu="min", vihan="maj", raat="min", bhaag="min", bazaar="maj")
for f in sorted(glob.glob("out/*.mp3")) if len(sys.argv) < 2 else ["out/%s.mp3" % n for n in sys.argv[1:]]:
    n = os.path.basename(f)[:-4]
    x = rd(f)
    m = x.mean(1)
    e = subprocess.run(
        ["ffmpeg", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True
    ).stderr
    I = re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]
    L = re.findall(r"LRA:\s+([\d.]+)", e)[-1]
    T = re.findall(r"Peak:\s+(-?[\d.]+)", e)[-1]
    w = 8192
    F = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(m, w)[:: w // 2] * np.hanning(w), axis=1)) ** 2
    fr = np.fft.rfftfreq(w, 1 / SR)
    S = F.mean(0)
    B = [(30, 80), (80, 200), (200, 500), (500, 1200), (1200, 3000), (3000, 7000), (7000, 15000)]
    b = [10 * np.log10(S[(fr >= a) & (fr < c)].sum() + 1e-12) for a, c in B]
    b = [round(v - max(b)) for v in b]
    d = np.abs(np.diff(m, 2))
    env = np.convolve(np.abs(m), np.ones(441) / 441, "same")[2:] + 0.01
    clicks = int((d > env * 9).sum())
    mono = np.corrcoef(x[:, 0], x[:, 1])[0, 1]
    C = np.zeros(12)
    sel = (fr > 130) & (fr < 2200)
    pc = np.round(69 + 12 * np.log2(fr[sel] / 440)).astype(int) % 12
    pk = F[:, sel]
    np.add.at(C, pc, np.sqrt(pk).mean(0))
    C /= C.sum()
    k = KEY[n]
    sc = [0, 2, 4, 5, 7, 9, 11] if SC[n] == "maj" else [0, 2, 3, 5, 7, 8, 10]
    ins = C[[(k + q) % 12 for q in sc]].sum()
    silence = (np.abs(m).reshape(-1, 1)[: len(m) // SR * SR].reshape(-1, SR).max(1) < 0.02).sum()
    print(
        f"{n:8} {len(m) / SR:6.1f}s  I {I} LRA {L} peak {T}  bands {b}  clicks {clicks}  width {1 - mono:.2f}  in-scale {ins:.2f} tonic {C[k]:.2f}  silent s {silence}"
    )
