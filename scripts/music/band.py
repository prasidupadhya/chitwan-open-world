# A small band that plays recorded instruments: slides, vibrato, breath, human timing, room, and a clean mix.
import numpy as np
import pickle
import re
import subprocess
import sys
from scipy.signal import sosfilt, butter, fftconvolve

SR = 44100
D = __import__("os").environ.get("SND", "music/raw/")
B, P = pickle.load(open(D + "bank.pkl", "rb"))
for k in B:
    L = []
    for p, x, n in B[k]:
        m = re.search(r"(?:^|_)([A-G])(#|s)?(-?\d)(?=[_.])", "_" + n if not n.startswith("_") else n)
        b = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}[m[1]] + (1 if m[2] else 0) + 12 * (int(m[3]) + 1)
        o = p - b
        if o > 6:
            p -= 12
        elif abs(o) > 0.6:
            p = b
        v = re.search(r"_vl?(\d)|_([fp]+)\.", n)
        v = int(v[1]) if v and v[1] else (3 if v and "f" in v[2] else 1) if v else 2
        L.append((p, x / (np.abs(x).max() + 1e-9), v, n))
    B[k] = L
SG = {"S": 0, "r": 1, "R": 2, "g": 3, "G": 4, "m": 5, "M": 6, "P": 7, "d": 8, "D": 9, "n": 10, "N": 11}


def parse(t):  # "P:1 /D:.5 G~:1.5 -:1"  / slide in, ~ strong vibrato, ^ grace note, ' and , octaves, ! accent
    o = []
    pos = 0
    for w in t.split():
        if w == "|":
            continue
        a, d = w.split(":")
        d = float(d)
        m = re.match(r"([/^!]*)([SrRgGmMPdDnN-])([',]*)(~?)", a)
        if m[2] != "-":
            o.append(
                (
                    pos,
                    SG[m[2]] + 12 * (m[3].count("'") - m[3].count(",")),
                    d,
                    "/" in m[1],
                    "^" in m[1],
                    "!" in m[1],
                    m[4] == "~",
                )
            )
        pos += d
    return o, pos


class Song:
    def __init__(s, bpm, sec, seed=1):
        s.b = 60 / bpm
        s.n = int(sec * SR)
        s.T = {}
        s.r = np.random.default_rng(seed)

    def bus(s, k):
        return s.T.setdefault(k, np.zeros((s.n, 2), np.float32))

    def put(s, k, t, x, g=1, pan=0):
        i = int(t * SR)
        y = s.bus(k)
        if i < 0:
            x = x[-i:]
            i = 0
        x = x[: max(0, s.n - i)]
        if len(x):
            y[i : i + len(x), 0] += x[:, 0] * g * np.cos((pan + 1) * np.pi / 4) * 1.414
            y[i : i + len(x), 1] += x[:, 1] * g * np.sin((pan + 1) * np.pi / 4) * 1.414

    def note(s, inst, m, dur, vel=0.7, frm=None, vib=0.0, skip=0.0, rel=0.12, att=0.004, glide=0.09, bend=0.0):
        L = B[inst]
        want = 1 if vel < 0.5 else 3 if vel > 0.78 else 2
        c = min(L, key=lambda q: abs(q[0] - m) * 1.0 + abs(q[2] - want) * 0.35 + s.r.random() * 0.2)
        n = int((dur + rel) * SR)
        t = np.arange(n) / SR
        cents = np.zeros(n)
        if frm is not None:
            cents += (frm - m) * 100 * np.exp(-t / (glide * 0.42)) * (t < glide * 4)
        if bend:
            cents += -bend * 100 * np.exp(-t / 0.045)
        if vib:
            cents += (
                vib
                * 100
                * np.sin(2 * np.pi * (5.1 + s.r.random() * 0.6) * t + s.r.random())
                * np.clip((t - 0.22) / 0.35, 0, 1)
            )
        cents += s.r.normal(0, 2.5)
        ratio = 2 ** ((m - c[0]) / 12 + cents / 1200)
        pos = np.cumsum(ratio) - ratio[0] + skip * SR
        x = c[1]
        N = len(x) - 2
        if pos[-1] > N:  # hold a long note by going back and forth in the steady middle
            a, b = N * 0.35, N * 0.8
            w = b - a
            pos = np.where(pos > b, b - np.abs((pos - b) % (2 * w) - w) + 0 - 0 * w, pos)
            pos = np.where(pos > b, b, pos)
        i = pos.astype(int)
        f = (pos - i)[:, None]
        y = x[i] * (1 - f) + x[i + 1] * f
        e = np.minimum(1, t / att) * np.where(t > dur, np.exp(-(t - dur) / (rel * 0.33)), 1)
        return (y * e[:, None] * vel).astype(np.float32)

    def lead(
        s, k, inst, text, key, t0, g=1, pan=0, swing=0.0, vib=0.16, late=0.0, oct=0, stretch=1, double=None
    ):  # a phrase played as one line
        N, tot = parse(text)
        prev = None
        pe = -1
        for pos, d, l, sl, gr, ac, vv in N:
            m = key + d + 12 * oct
            u = pos * stretch
            f = u % 1
            u += swing if abs(f - 0.5) < 0.01 else 0
            t = t0 + u * s.b + late + s.r.normal(0, 0.006)
            L = l * stretch * s.b
            join = prev is not None and abs(pos - pe) < 0.01
            v = 0.62 + 0.16 * (pos % 2 < 0.01) + 0.14 * ac + s.r.normal(0, 0.03)
            wide = l * stretch >= 1.4
            if gr:
                s.put(k, t - 0.055, s.note(inst, m + (2 if s.r.random() < 0.7 else 3), 0.05, v * 0.6, rel=0.05), g, pan)
            x = s.note(
                inst,
                m,
                L * (1.0 if join or wide else 0.93),
                min(1, v),
                frm=prev if (sl or join and abs(prev - m) <= 3 and s.r.random() < 0.45) else None,
                vib=(vib * (1.5 if vv else 1)) if L > 0.34 else 0,
                skip=0.05 if join and not ac else 0,
                att=0.03 if join else 0.012,
                rel=0.14,
                glide=0.13 if sl else 0.07,
                bend=0 if join else 0.25,
            )
            s.put(k, t, x, g, pan)
            if double:
                s.put(k, t + 0.012, s.note(double, m, L * 0.95, v * 0.5, rel=0.12), g * 0.6, -pan)
            prev = m
            pe = pos + l
        return tot * stretch * s.b

    def hit(s, k, bank, names, t, v=0.8, pan=0, tune=0, jit=0.004, ln=None):
        nm = names[s.r.integers(len(names))] if isinstance(names, (list, tuple)) else names
        x = P[bank][nm]
        x = x / (np.abs(x).max() + 1e-9)
        r = 2 ** ((tune + s.r.normal(0, 0.12)) / 12)
        n = int(len(x) / r) - 2
        q = np.arange(n) * r
        i = q.astype(int)
        f = (q - i)[:, None]
        y = x[i] * (1 - f) + x[i + 1] * f
        if ln:
            y = y[: int(ln * SR)] * np.exp(-np.arange(min(n, int(ln * SR))) / (ln * 0.4 * SR))[:, None]
        s.put(k, t + s.r.normal(0, jit), (y * max(0.05, v + s.r.normal(0, 0.035))).astype(np.float32), 1, pan)


def eq(x, *bands):  # (kind, hz, db, q)
    for kind, f, g, q in bands:
        w = 2 * np.pi * f / SR
        A = 10 ** (g / 40)
        al = np.sin(w) / (2 * q)
        c = np.cos(w)
        if kind == "pk":
            b = [1 + al * A, -2 * c, 1 - al * A]
            a = [1 + al / A, -2 * c, 1 - al / A]
        elif kind == "lp":
            b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
            a = [1 + al, -2 * c, 1 - al]
        elif kind == "hp":
            b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
            a = [1 + al, -2 * c, 1 - al]
        else:
            h = 1 if kind == "hs" else -1
            sA = 2 * np.sqrt(A) * al
            b = [
                A * ((A + 1) + h * (A - 1) * c + sA),
                -2 * h * A * ((A - 1) + h * (A + 1) * c),
                A * ((A + 1) + h * (A - 1) * c - sA),
            ]
            a = [(A + 1) - h * (A - 1) * c + sA, 2 * h * ((A - 1) - h * (A + 1) * c), (A + 1) - h * (A - 1) * c - sA]
        x = sosfilt([[b[0] / a[0], b[1] / a[0], b[2] / a[0], 1, a[1] / a[0], a[2] / a[0]]], x, axis=0)
    return x


def room(sec=1.7, bright=5200, pre=0.018, seed=3):
    r = np.random.default_rng(seed)
    n = int(sec * 1.3 * SR)
    t = np.arange(n) / SR
    x = r.normal(0, 1, (n, 2)) * np.exp(-t * 6.9 / sec)[:, None]
    lo = sosfilt(butter(2, bright * 0.35, fs=SR, output="sos"), x, axis=0)
    x = sosfilt(butter(2, bright, fs=SR, output="sos"), x, axis=0) * np.exp(-t * 2.2 / sec)[:, None] + lo * 0.8
    x = sosfilt(butter(2, 170, "hp", fs=SR, output="sos"), x, axis=0)
    y = np.zeros((n + int(pre * SR), 2))
    y[int(pre * SR) :] = x * 0.55
    for d, g in ((0.011, 0.5), (0.019, 0.42), (0.027, 0.33), (0.041, 0.26), (0.057, 0.2)):
        y[int(d * SR), 0] += g * 6 * (r.random() * 0.6 + 0.4)
        y[int((d + 0.004) * SR), 1] += g * 6 * (r.random() * 0.6 + 0.4)
    return y / np.sqrt((y**2).sum(0)).max()


def squeeze(x, thr=-18, ratio=3, att=0.008, rel=0.14, make=0):
    e = np.abs(x).max(1)
    h = 64
    m = e[: len(e) // h * h].reshape(-1, h).max(1)
    o = np.empty_like(m)
    g = 0
    a, b = np.exp(-h / SR / att), np.exp(-h / SR / rel)
    for i, v in enumerate(m):
        g = a * g + (1 - a) * v if v > g else b * g + (1 - b) * v
        o[i] = g
    db = 20 * np.log10(o + 1e-6)
    red = np.minimum(0, (thr - db) * (1 - 1 / ratio))
    k = np.interp(np.arange(len(x)), np.arange(len(m)) * h, 10 ** ((red + make) / 20))
    return x * k[:, None]


def rms(x):
    e = x[np.abs(x).max(1) > 1e-3]
    return np.sqrt((e**2).mean()) if len(e) else 1


def mix(
    s, plan, rv=None, master=None, path=None, fade=2.5, lufs=-15.5
):  # plan: bus -> (level dB, reverb send, eq list, compress?)
    ir = rv if rv is not None else room()
    out = np.zeros((s.n, 2))
    send = np.zeros((s.n, 2))
    for k, x in s.T.items():
        g, w, bands, cp = plan[k]
        x = eq(x.astype(np.float64), *bands) if bands else x.astype(np.float64)
        x = x / rms(x) * 0.1
        if cp:
            x = squeeze(x, -20 + cp[0] if isinstance(cp, tuple) else -20, 3)
            x = x / rms(x) * 0.1
        x *= 10 ** (g / 20)
        out += x
        send += x * w
    wet = np.stack([fftconvolve(send[:, c], ir[:, c])[: s.n] for c in (0, 1)], 1)
    out += wet
    out = eq(out, ("hp", 32, 0, 0.7), ("ls", 110, 1.2, 0.7), ("hs", 5500, 3.2, 0.6))
    out = out / (np.abs(out).max() + 1e-9) * 0.8
    out = squeeze(out, -14, 1.9, 0.02, 0.2)
    f = int(fade * SR)
    out[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
    out[:200] *= np.linspace(0, 1, 200)[:, None]
    out = np.tanh(out / np.abs(out).max() * 1.15) / np.tanh(1.15) * 0.94
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ac",
            "2",
            "-ar",
            str(SR),
            "-i",
            "-",
            "-af",
            f"loudnorm=I={lufs}:TP=-1.3:LRA=11",
            "-ar",
            "44100",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "112k",
            path,
        ],
        input=out.astype(np.float32).tobytes(),
        check=True,
    )
    return out
