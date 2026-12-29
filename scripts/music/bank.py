# Loads recorded instruments, trims them, and measures the true pitch of every note so everything is in tune.
import numpy as np
import subprocess
import glob
import os
import re
import pickle
import sys
from concurrent.futures import ThreadPoolExecutor

SR = 44100
D = __import__("os").environ.get("SND", "music/raw/")
N = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def rd(f, ch=2):
    r = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ac", str(ch), "-ar", str(SR), "-"], capture_output=True
    ).stdout
    return np.frombuffer(r, np.float32).reshape(-1, ch).copy()


def trim(x, thr=0.012, pre=90):
    e = np.abs(x).max(1)
    p = e.max() or 1
    i = np.argmax(e > p * thr)
    w = np.where(e > p * 0.0016)[0]
    j = w[-1] if len(w) else len(x)
    return x[max(0, i - pre) : j]


def pitch(x, guess):  # Hz near a guess, by autocorrelation with a parabola
    m = x.mean(1)
    a = int(0.16 * SR)
    s = m[a : a + int(0.5 * SR)] if len(m) > a + int(0.5 * SR) else m[len(m) // 4 :]
    s = s - s.mean()
    n = 1 << int(np.ceil(np.log2(len(s) * 2)))
    F = np.fft.rfft(s * np.hanning(len(s)), n)
    c = np.fft.irfft(np.abs(F) ** 2)
    best = (0, guess)
    for o in (0.5, 1, 2):
        g = guess * o
        lo, hi = int(SR / (g * 1.045)), int(SR / (g * 0.957)) + 2
        if hi >= len(s):
            continue
        k = lo + int(np.argmax(c[lo:hi]))
        if 0 < k < len(c) - 1:
            d = (c[k - 1] - c[k + 1]) / (2 * (c[k - 1] - 2 * c[k] + c[k + 1]) + 1e-20)
            v = c[k] / c[0]
            q = SR / (k + d)
            best = max(best, (v * (1.06 if o == 1 else 1 if o == 2 else 0.9), q))
    return best[1], best[0]


def midi(name):
    m = re.search(r"(?:^|_|/)([A-G])(#|s)?(-?\d)(?=[_.])", name)
    return N[m[1]] + (1 if m[2] else 0) + 12 * (int(m[3]) + 1)


SETS = {
    "flute": ("VSCO-2-CE/Woodwinds/Flute/susNV/*", 1),
    "flutev": ("VSCO-2-CE/Woodwinds/Flute/susvib/*", 1),
    "flutes": ("VSCO-2-CE/Woodwinds/Flute/stac/*", 1),
    "violin": ("VSCO-2-CE/Strings/Solo Violin/Arco Vib/*", 0),
    "cello": ("VSCO-2-CE/Strings/Cello Section/susvib/*", 0),
    "spic": ("VSCO-2-CE/Strings/Cello Section/spic/*", 0),
    "viola": ("VSCO-2-CE/Strings/Viola Section/susvib/*", 0),
    "horn": ("VSCO-2-CE/Brass/F Horn/sus/*", 0),
    "strum": ("VCSL/Chordophones/Composite Chordophones/Strumstick/Finger/*Main*", 0),
    "harp": ("VCSL/Chordophones/Composite Chordophones/Folk Harp/**/*", 0),
    "harm": ("tonejs-instruments/samples/harmonium/*", 0),
    "guitar": ("tonejs-instruments/samples/guitar-acoustic/*", 0),
    "nylon": ("tonejs-instruments/samples/guitar-nylon/*", 0),
    "eguitar": ("tonejs-instruments/samples/guitar-electric/*", 0),
    "bass": ("tonejs-instruments/samples/bass-electric/*", 0),
}


def one(f):
    try:
        x = trim(rd(f))
        b = midi("_" + os.path.basename(f))
        g = 440 * 2 ** ((b - 69) / 12)
        p, c = pitch(x, g)
        return f, x, b, 69 + 12 * np.log2(p / 440), c
    except Exception as e:
        return f, None, 0, 0, str(e)


if __name__ == "__main__":
    B = {}
    with ThreadPoolExecutor(4) as ex:
        for k, (g, _) in SETS.items():
            R = [
                r
                for r in ex.map(
                    one,
                    sorted(
                        glob.glob(
                            D + g if g.endswith(".wav") else D + g + (".wav" if g.endswith("*") else ""), recursive=True
                        )
                    ),
                )
                if r[1] is not None and len(r[1]) > 2000
            ]
            B[k] = [(r[3], r[1], os.path.basename(r[0])) for r in R]
            off = [r[3] - r[2] for r in R]
            oc = np.round(np.median(off) / 12) * 12 if off else 0
            d = [(o - oc) * 100 for o in off]
            print(
                k,
                len(R),
                "octave shift",
                int(oc),
                "cents median %.0f spread %.0f..%.0f" % (np.median(d), min(d), max(d)) if d else "",
                "odd:",
                [(r[0].split("/")[-1], round(o, 1), round(r[4], 2)) for r, o in zip(R, off) if abs(o - oc) > 0.45][:6],
            )
    P = {}
    for k, g in {
        "tabla": "npm/x_supersonic*/package/samples/tabla_*.flac",
        "kit": "npm/x_supersonic*/package/samples/[bdshp][dneoae][_rar]*.flac",
        "frame": "VCSL/Membranophones/Struck Membranophones/Frame Drum/*.wav",
        "darb": "VCSL/Membranophones/Struck Membranophones/Darbuka/*.wav",
        "conga": "VCSL/Membranophones/Struck Membranophones/Conga/*.wav",
        "giant": "VSCO-2-CE/VSCO 1 Percussion/drums/other/ethnic/giant/*/*.wav",
        "clap": "VCSL/Idiophones/Struck Idiophones/Claps/*.wav",
        "bells": "VCSL/Idiophones/Struck Idiophones/Hand Bells, Nepalese/*.wav",
        "cym": "VCSL/Idiophones/Struck Idiophones/Finger Cymbals/*.wav",
        "shaker": "VCSL/Idiophones/Struck Idiophones/Shaker, Small/*.wav",
        "sleigh": "VCSL/Idiophones/Struck Idiophones/Sleigh Bells/*.wav",
        "claves": "VCSL/Idiophones/Struck Idiophones/Claves/*.wav",
        "tamb": "VCSL/Idiophones/Struck Idiophones/Tambourine 1/*.wav",
        "hat": "VCSL/Idiophones/Struck Idiophones/Hi-Hat Cymbal/*.wav",
        "drum": "npm/x_supersonic*/package/samples/drum_*.flac",
    }.items():
        with ThreadPoolExecutor(4) as ex:
            fs = sorted(glob.glob(D + g))
            xs = list(ex.map(lambda f: trim(rd(f)), fs))
            P[k] = {os.path.basename(f).rsplit(".", 1)[0]: x for f, x in zip(fs, xs) if len(x) > 200}
            print(k, len(P[k]), list(P[k])[:14])
    pickle.dump((B, P), open(D + "bank.pkl", "wb"))
