# Eight original pieces in Nepali styles. Every tune here was written for this game. python3 songs.py <name>
import sys
import numpy as np
from band import *

GH = ["tabla_ghe1", "tabla_ghe2", "tabla_ghe5", "tabla_ghe6"]
NA = ["tabla_na", "tabla_na_o"]
TE = ["tabla_te1", "tabla_te2", "tabla_te_ne"]
TU = ["tabla_tun1", "tabla_tun3"]
KE = ["tabla_ke1", "tabla_ke2", "tabla_ke3"]


def drum(
    s, t0, pat, step, g=1.0, k="madal", tune=-2.5, swing=0.0
):  # one letter a step: D both hands, G g bass, N n ring, T open, t k light
    for i, c in enumerate(pat.replace("|", "").replace(" ", "")):
        t = t0 + (i + (swing if i % 2 else 0)) * step
        a = 1.0 if c.isupper() else 0.55
        if c in "DdGg":
            s.hit(k, "tabla", GH, t, 0.95 * a * g, -0.12, tune)
        if c in "DdNn":
            s.hit(k, "tabla", NA, t, 0.62 * a * g, 0.14, tune + 1)
        if c in "Tq":
            s.hit(k, "tabla", TU, t, 0.6 * a * g, 0.1, tune)
        if c == "t":
            s.hit(k, "tabla", TE, t, 0.4 * g, 0.16, tune)
        if c == "k":
            s.hit(k, "tabla", KE, t, 0.36 * g, -0.05, tune)


CH = {
    "I": (0, 4, 7),
    "ii": (2, 5, 9),
    "iii": (4, 7, 11),
    "IV": (5, 9, 12),
    "V": (7, 11, 14),
    "vi": (9, 12, 16),
    "i": (0, 3, 7),
    "VII": (10, 14, 17),
    "III": (3, 7, 10),
    "iv": (5, 8, 12),
    "VI": (8, 12, 15),
}


def voice(root, ch, lo, hi):
    return sorted({n for o in range(-3, 5) for d in CH[ch] if lo <= (n := root + d + 12 * o) <= hi})


def strum(s, k, t, notes, v=0.6, dur=0.9, up=False, inst="guitar", pan=0.35, sp=0.011):
    for i, n in enumerate(notes[::-1] if up else notes):
        s.put(
            k,
            t + i * sp + s.r.normal(0, 0.002),
            s.note(inst, n, dur, v * (1 - 0.05 * i) * (1 if not up else 0.8), rel=0.12, att=0.001),
            1,
            pan,
        )


def pick(
    s, k, t0, root, chs, pat, beat, inst="guitar", lo=45, hi=69, v=0.55, pan=0.3, ring=1.6
):  # fingerpicked chords, one per bar
    for b, c in enumerate(chs):
        N = voice(root, c, lo, hi)
        bassn = min((n for n in N if (n - root - CH[c][0]) % 12 == 0), default=N[0])
        U = [n for n in N if n > bassn]
        for i, q in enumerate(pat):
            if q != ".":
                s.put(
                    k,
                    t0 + (b * len(pat) + i) * beat + s.r.normal(0, 0.005),
                    s.note(
                        inst,
                        bassn if q == "0" else U[min(int(q) - 1, len(U) - 1)],
                        beat * ring,
                        v * (1.12 if q == "0" else 0.9),
                        rel=0.25,
                        att=0.001,
                    ),
                    1,
                    pan,
                )


def bassline(s, t0, root, chs, pat, beat, inst="bass", base=40, v=0.8):  # pat: 1 root, 5 fifth, 8 octave, - hold
    for b, c in enumerate(chs):
        r = root + CH[c][0]
        while r > base + 7:
            r -= 12
        while r < base - 5:
            r += 12
        L = [i for i, q in enumerate(pat) if q != "-" and q != "."]
        for j, i in enumerate(L):
            e = L[j + 1] if j + 1 < len(L) else len(pat)
            s.put(
                "bass",
                t0 + (b * len(pat) + i) * beat + s.r.normal(0, 0.004),
                s.note(
                    inst,
                    r + {"1": 0, "5": 7, "8": 12, "3": 4, "6": 9}[pat[i]],
                    (e - i) * beat * 0.92,
                    v,
                    rel=0.08,
                    att=0.002,
                ),
            )


def pad(s, k, t0, root, chs, bar, inst="viola", lo=52, hi=72, v=0.45, pan=0):
    for b, c in enumerate(chs):
        for i, n in enumerate(voice(root, c, lo, hi)[:4]):
            s.put(k, t0 + b * bar, s.note(inst, n, bar * 1.02, v, rel=0.5, att=0.35), 1, pan + (-0.4 + 0.27 * i))


VLN = [
    ("hp", 190, 0, 0.7),
    ("pk", 420, 2.5, 1.1),
    ("pk", 1150, 3.5, 1.3),
    ("pk", 2900, -2.5, 1),
    ("hs", 6500, -5, 0.7),
]  # nasal and warm, closer to a sarangi
FLT = [("hp", 220, 0, 0.7), ("pk", 900, 1.5, 0.8), ("hs", 5200, 2, 0.7)]
GTR = [("hp", 95, 0, 0.7), ("pk", 240, -3, 1), ("hs", 7000, 2.5, 0.7)]
MDL = [("ls", 120, 3.5, 0.8), ("pk", 330, -3, 1), ("hs", 4500, 2, 0.7)]


def sanjh():  # evening by the river: slow folk-pop in D
    s = Song(88, 164, 2)
    b = s.b
    bar = 4 * b
    R = 62
    t = 0.3
    A = "/P:1 D:.5 P:.5 G:1.5 R:.5 | S:.5 R:.5 G:1 P~:2 | /D:1 S':.5 D:.5 P:1 G:1 | R:.5 ^G:.5 R:.5 S:.5 R~:2 | /P:1 D:.5 P:.5 G:1.5 R:.5 | S:.5 R:.5 G:.5 P:.5 D~:2 | S':.75 D:.25 P:.5 G:.5 R:1 G:.5 R:.5 | /S~:3 -:1"
    A2 = "/S':1 R':.5 S':.5 D:1.5 P:.5 | G:.5 P:.5 D:1 S'~:2 | R':1 ^G':.5 R':.5 S':1 D:1 | P:.5 D:.5 P:.5 G:.5 P~:2 | /S':1 R':.5 S':.5 D:1.5 P:.5 | G:.5 P:.5 D:.5 P:.5 G~:2 | R:.75 G:.25 P:.5 G:.5 R:1 S:.5 D,:.5 | /S~:3 -:1"
    C = "!S':1.5 N:.5 D:1 P:1 | D:.5 N:.5 S':1 /R'~:2 | !G':1 R':.5 S':.5 N:.5 D:.5 P:1 | D:.5 P:.5 m:.5 G:.5 R~:2 | G:.5 m:.5 P:1 D:1 ^P:.5 D:.5 | /S'~:1 D:.5 P:.5 G~:2 | R:.5 G:.5 P:.5 G:.5 R:.5 S:.5 R:.5 G:.5 | /S~:3 -:1"
    va = ["I", "vi", "IV", "V", "I", "vi", "IV", "I"]
    cb = ["IV", "V", "I", "V", "IV", "I", "V", "I"]
    gp = "0.21324."
    dm = "D.nt G.N. | g.nt GtNt".replace(" ", "").replace("|", "")
    pick(s, "gtr", t, R - 12, ["I", "vi", "IV", "V"], gp, b / 2)
    s.lead("flute", "flute", "-:4 | -:2 P:.5 D:.5 S':1 | /R'~:3 S':.5 D:.5 | P~:3 -:1", R, t, 1, -0.25, oct=1)
    t += 4 * bar

    def groove(t, n, ch, full=1, sh=1):
        for i in range(n):
            drum(s, t + i * bar, dm[:8] if i % 4 != 3 else "D.nt GGNN".replace(" ", ""), b / 2, 1 if full else 0.75)
        bassline(s, t, R - 24, ch, "1..5.1.5" if full else "1...1...", b / 2)
        if sh:
            for i in range(n * 8):
                s.hit(
                    "sh",
                    "shaker",
                    ["Mid_ShakerLowFaster_Down_rr1", "Mid_ShakerLowFaster_Down_rr2"]
                    if i % 2 == 0
                    else ["Mid_ShakerLowFaster_Up_rr1", "Mid_ShakerLowFaster_Up_rr2"],
                    t + i * b / 2,
                    0.5 if i % 2 == 0 else 0.32,
                    0.45,
                )

    pick(s, "gtr", t, R - 12, va, gp, b / 2)
    groove(t, 8, va, 0, 0)
    s.lead("sar", "violin", A, R, t)
    t += 8 * bar
    pick(s, "gtr", t, R - 12, va, gp, b / 2)
    groove(t, 8, va)
    s.lead("flute", "flute", A2, R, t, 1, -0.2)
    pad(s, "pad", t, R, va, bar)
    t += 8 * bar

    def chorus(t, last=0):
        for i, c in enumerate(cb):
            N = voice(R - 12, c, 45, 66)[:5]
            for p, v, u in ((0, 0.8, 0), (1, 0.45, 1), (1.5, 0.6, 0), (2.5, 0.5, 1), (3, 0.75, 0), (3.5, 0.45, 1)):
                strum(s, "str", t + i * bar + p * b, N, v, b * 0.8, u)
        groove(t, 8, cb)
        pad(s, "pad", t, R, cb, bar, v=0.55)
        s.lead("sar", "violin", C, R, t)
        s.lead("flute", "flute", C, R, t, 0.6, -0.35, oct=1 if 0 else 0, late=0.014)
        for i in range(8):
            s.hit("clap", "clap", ["Clap_rr1", "Clap_rr2", "Clap_rr3", "Clap_rr4"], t + i * bar + b, 0.7, 0.1)
            s.hit("clap", "clap", ["Clap_rr5", "Clap_rr6"], t + i * bar + 3 * b, 0.75, -0.1)

    chorus(t)
    t += 8 * bar
    pick(s, "gtr", t, R - 12, ["I", "IV", "I", "V"], "0.2.1.3.", b / 2)
    groove(t, 4, ["I", "IV", "I", "V"], 0)
    s.lead(
        "tun",
        "strum",
        "S:.5 R:.5 G:.5 P:.5 D:.5 P:.5 G:.5 R:.5 | m:.5 D:.5 S':.5 D:.5 P:1 G:1 | S':.5 D:.5 P:.5 G:.5 R:.5 G:.5 P:.5 G:.5 | R:1 D,:.5 S:.5 R:2",
        R,
        t,
        1,
        0.2,
        vib=0,
    )
    t += 4 * bar
    pick(s, "gtr", t, R - 12, va, gp, b / 2)
    groove(t, 8, va)
    s.lead("sar", "violin", A, R, t)
    s.lead("flute", "flute", "-:16 | -:2 S':.5 D:.5 P:1 | -:2 G:.5 P:.5 D:1 | -:4 | G:3 -:1", R, t, 0.8, -0.3, oct=0)
    pad(s, "pad", t, R, va, bar)
    t += 8 * bar
    chorus(t)
    t += 8 * bar
    pick(s, "gtr", t, R - 12, ["IV", "V", "I", "I"], gp, b / 2)
    s.lead("flute", "flute", "/D:1 P:.5 G:.5 R~:2 | G:.5 R:.5 S:.5 D,:.5 R~:2 | /S~:4", R, t, 1, -0.2, oct=1)
    t += 4 * bar
    return (
        s,
        t + 1.5,
        dict(
            gtr=(-7, 0.22, GTR, 1),
            str=(-8, 0.18, GTR, 1),
            flute=(-4.5, 0.42, FLT, 0),
            sar=(-4, 0.36, VLN, 1),
            tun=(-6, 0.25, [("hp", 140, 0, 0.7)], 1),
            madal=(-3.5, 0.14, MDL, 1),
            bass=(-5, 0.02, [("lp", 1600, 0, 0.7)], 1),
            pad=(-14, 0.5, [("hp", 200, 0, 0.7), ("hs", 4000, -4, 0.7)], 0),
            sh=(-18, 0.1, None, 0),
            clap=(-15, 0.3, None, 0),
        ),
    )


def dohori():  # a jhyaure in 6/8 with question and answer
    s = Song(318, 190, 5)
    e = s.b
    bar = 6 * e
    R = 67
    t = 0.25
    Q = "!P:2 P:1 D:2 P:1 | G:2 R:1 G~:3 | P:2 D:1 S':2 D:1 | /P~:3 G:2 P:1 | D:2 P:1 G:2 R:1 | S:2 R:1 G:2 R:1 | S:2 D,:1 S:2 ^R:1 | /S~:5 -:1"
    An = "!S':2 S':1 R':2 S':1 | D:2 P:1 D~:3 | S':2 D:1 P:2 G:1 | /R~:3 G:2 P:1 | D:2 S':1 D:2 P:1 | G:2 P:1 G:2 R:1 | S:1 R:1 G:1 R:2 D,:1 | /S~:5 -:1"
    H = "S':1 D:1 P:1 G:1 P:1 D:1 | S':2 D:1 P:3 | D:1 P:1 G:1 R:1 G:1 P:1 | G:2 R:1 S:3 | S:1 R:1 G:1 P:1 G:1 R:1 | G:1 P:1 D:1 S':2 D:1 | P:1 G:1 R:1 S:1 R:1 D,:1 | S:5 -:1"
    ch = ["I", "I", "IV", "V", "IV", "I", "V", "I"]
    J = "D.nG.nD.nGtN"
    J2 = "D.nG.nDntGNN"

    def groove(t, n, ch, lvl=1):
        for i in range(0, n, 2):
            drum(s, t + i * bar, J if i % 8 != 6 else J2, e, lvl, tune=-3)
        bassline(s, t, R - 24, ch, "1..5..", e, base=43)
        for i in range(n):
            s.hit("jh", "cym", ["Fing_Cymb"], t + i * bar, 0.6, 0.4, ln=0.5)
            s.hit("jh", "cym", ["Fing_Cymb"], t + i * bar + 3 * e, 0.35, 0.4, ln=0.12)
            for q in (2, 5):
                s.hit(
                    "tb",
                    "tamb",
                    ["Tamb1_Hit_v1_rr1_Mid", "Tamb1_Hit_v2_rr1_Mid"],
                    t + (i * 6 + q) * e,
                    0.4,
                    -0.4,
                    ln=0.2,
                )
            N = voice(R - 12, ch[i % len(ch)], 50, 72)[:4]
            strum(s, "str", t + i * bar, N, 0.7, e * 2, inst="strum", pan=0.4, sp=0.013)
            strum(s, "str", t + (i * 6 + 2) * e, N, 0.4, e, 1, inst="strum", pan=0.4)
            strum(s, "str", t + (i * 6 + 3) * e, N, 0.6, e * 2, inst="strum", pan=0.4)
            strum(s, "str", t + (i * 6 + 5) * e, N, 0.4, e, 1, inst="strum", pan=0.4)
            for n_ in voice(R - 12, ch[i % len(ch)], 55, 70)[:3]:
                s.put("harm", t + i * bar, s.note("harm", n_, bar * 0.96, 0.5, rel=0.15, att=0.05), 1, -0.3)

    s.lead("sar", "violin", "P:1 D:1 S':1 R':3 | S':1 D:1 P:1 D:3 | P:1 G:1 R:1 G:1 P:1 G:1 | R:1 S:1 D,:1 S~:3", R, t)
    drum(s, t + 2 * bar, "......G.nGGN|D..D..D.NGGN", e, 0.9, tune=-3)
    t += 4 * bar
    groove(t, 8, ch)
    s.lead("sar", "violin", H, R, t)
    s.lead("flute", "flute", H, R, t, 0.7, -0.3, oct=1 if 0 else 0, late=0.01)
    t += 8 * bar
    for r in range(3):
        groove(t, 8, ch, 0.9)
        s.lead("sar", "violin", Q, R, t, 1, 0.15)
        t += 8 * bar
        groove(t, 8, ch, 0.9)
        s.lead("flute", "flutev" if 0 else "flute", An, R, t, 1, -0.2)
        t += 8 * bar
        groove(t, 8, ch)
        s.lead("sar", "violin", H, R, t)
        s.lead("flute", "flute", H, R, t, 0.7, -0.3, late=0.01)
        for i in range(16):
            s.hit(
                "clap",
                "clap",
                ["Clap_rr1", "Clap_rr2", "Clap_rr3", "Clap_rr4", "Clap_rr5"],
                t + i * 3 * e,
                0.7,
                0.1 * (-1) ** i,
            )
        t += 8 * bar
        if r < 2:
            for i in range(4):
                drum(s, t + i * bar, ["D.nG.n", "DntGtN", "D.nGGN", "DNNGNN"][i], e, 1, tune=-3)
                s.hit("jh", "cym", ["Fing_Cymb"], t + i * bar, 0.6, 0.4, ln=0.5)
            s.lead(
                "tun",
                "strum",
                "S':1 S':1 D:1 P:1 P:1 G:1 | D:1 D:1 P:1 G:1 G:1 R:1 | P:1 P:1 G:1 R:1 R:1 S:1 | R:1 G:1 P:1 D:3",
                R,
                t,
                1,
                0.2,
                vib=0,
            )
            t += 4 * bar
    s.lead("sar", "violin", "S':1 D:1 P:1 G:1 R:1 D,:1 | /S~:6", R, t)
    s.lead("flute", "flute", "S':1 D:1 P:1 G:1 R:1 D,:1 | /S~:6", R, t, 0.6, -0.3)
    drum(s, t, "DNNGNND.....", e, 1.1, tune=-3)
    s.hit("jh", "cym", ["Fing_Cymb"], t + bar, 0.8, 0.4)
    t += 2.4 * bar
    return (
        s,
        t + 0.8,
        dict(
            sar=(-4, 0.28, VLN, 1),
            flute=(-4.5, 0.36, FLT, 0),
            str=(-9.5, 0.16, [("hp", 150, 0, 0.7), ("hs", 5000, 2, 0.7)], 1),
            tun=(-5, 0.2, [("hp", 150, 0, 0.7)], 1),
            harm=(-15, 0.22, [("hp", 200, 0, 0.7), ("hs", 4000, -3, 0.7)], 0),
            madal=(-2, 0.13, MDL, 1),
            bass=(-7, 0.02, [("lp", 1400, 0, 0.7)], 1),
            jh=(-19, 0.3, None, 0),
            tb=(-20, 0.15, None, 0),
            clap=(-13, 0.28, None, 0),
        ),
    )


def selo():  # Tamang selo: frame drum and plucked lute, quick and happy, in A
    s = Song(104, 138, 8)
    b = s.b
    bar = 4 * b
    R = 57
    t = 0.2
    q = b / 2
    M = "S:.5 S:.5 R:.5 G:.5 P:.5 G:.5 R:.5 S:.5 | D,:.5 S:.5 R:.5 S:.5 G:1 R:1 | S:.5 S:.5 R:.5 G:.5 P:.5 D:.5 P:.5 G:.5 | R:.5 G:.5 R:.5 S:.5 S:1.5 -:.5"
    M2 = "P:.5 P:.5 D:.5 S':.5 D:.5 P:.5 G:.5 P:.5 | D:.5 P:.5 G:.5 R:.5 G:1 P:1 | S':.5 S':.5 D:.5 P:.5 D:.5 P:.5 G:.5 R:.5 | G:.5 P:.5 G:.5 R:.5 S:1.5 -:.5"
    V = "!S':1 D:.5 S':.5 R':1 S':1 | D:.5 P:.5 D:1 P~:2 | G:.5 P:.5 D:1 P:.5 G:.5 R:1 | S:.5 R:.5 G:.5 R:.5 S~:2 | !S':1 D:.5 S':.5 R':1 ^G':1 | R':.5 S':.5 D:1 S'~:2 | D:.5 P:.5 G:1 P:.5 G:.5 R:1 | S:.5 R:.5 D,:.5 R:.5 /S~:2"
    c1 = ["I", "vi", "I", "V"]
    c2 = ["I", "IV", "vi", "V", "I", "IV", "V", "I"]

    def damphu(t, n, lv=1):
        for i in range(n):
            for st, h, v in (
                (0, "L", 0.95),
                (1.5, "S", 0.5),
                (2, "M", 0.75),
                (3, "L", 0.7),
                (3.5, "S", 0.45),
                (4, "L", 0.9),
                (5, "S", 0.5),
                (5.5, "S", 0.4),
                (6, "M", 0.8),
                (7, "S", 0.55),
                (7.5, "S", 0.4),
            ):
                x = {
                    "L": ["HDrumL_Hit_v2_rr1_Sum", "HDrumL_Hit_v2_rr2_Sum", "HDrumL_Hit_v3_rr1_Sum"],
                    "M": ["HDrumS_Hit_v3_rr1_Sum", "HDrumS_Hit_v3_rr2_Sum"],
                    "S": ["HDrumS_HitMuted_v2_rr1_Sum", "HDrumS_HitMuted_v2_rr2_Sum", "HDrumS_HitMuted_v3_rr1_Sum"],
                }[h]
                s.hit("dam", "frame", x, t + i * bar + st * q, v * lv, {"L": -0.1, "M": 0.15, "S": 0.25}[h], 2)
            for p in range(8):
                s.hit(
                    "sl",
                    "sleigh",
                    ["sleighbell2_hit_2", "Sleighbells_Hit_rr1_Mid"],
                    t + i * bar + p * q,
                    0.5 if p % 2 == 0 else 0.28,
                    0.4,
                    ln=0.25,
                )

    s.lead("tun", "strum", M, R, t, 1, 0.15, vib=0, oct=1)
    t += 4 * bar
    damphu(t, 4, 0.8)
    s.lead("tun", "strum", M, R, t, 1, 0.15, vib=0, oct=1)
    t += 4 * bar

    def back(t, ch):
        bassline(s, t, R - 12, ch, "1.5.1.51", q, base=42)
        for i, c in enumerate(ch):
            N = voice(R, c, 52, 73)[:4]
            for p, v, u in (
                (0, 0.7, 0),
                (1.5, 0.4, 1),
                (2, 0.6, 0),
                (3.5, 0.4, 1),
                (4, 0.7, 0),
                (5.5, 0.4, 1),
                (6, 0.6, 0),
                (7, 0.45, 1),
            ):
                strum(s, "str", t + i * bar + p * q, N, v, q * 0.9, u, "nylon", -0.35, 0.009)

    for r in range(2):
        damphu(t, 8)
        back(t, c1 * 2)
        s.lead("tun", "strum", M, R, t, 1, 0.15, vib=0, oct=1)
        s.lead("tun", "strum", M2, R, t + 4 * bar, 1, 0.15, vib=0, oct=1)
        t += 8 * bar
        damphu(t, 8)
        back(t, c2)
        s.lead("flute", "flute", V, R, t, 1, -0.15, oct=1)
        t += 8 * bar
        damphu(t, 8)
        back(t, c2)
        s.lead("sar", "violin", V, R, t, 1, 0.1, oct=1)
        s.lead("tun", "strum", (M2 + " | ") * 1 + M2, R, t, 0.6, 0.3, vib=0, oct=1)
        for i in range(16):
            s.hit(
                "clap",
                "clap",
                ["Clap_rr1", "Clap_rr2", "Clap_rr3", "Clap_rr4"],
                t + (i * 2 + 1) * b,
                0.7,
                0.1 * (-1) ** i,
            )
        t += 8 * bar
    damphu(t, 4)
    s.lead("tun", "strum", M, R, t, 1, 0.15, vib=0, oct=1)
    s.lead("flute", "flute", M, R, t, 0.7, -0.2, oct=1)
    t += 4 * bar
    s.hit("dam", "frame", "HDrumL_Hit_v3_rr1_Sum", t, 1, 0, 2)
    strum(s, "str", t, voice(R, "I", 52, 73)[:5], 0.8, 2.5, 0, "nylon", -0.3)
    t += 2.5
    return (
        s,
        t,
        dict(
            tun=(-4, 0.2, [("hp", 120, 0, 0.7), ("pk", 2600, 2, 1)], 1),
            dam=(-3.5, 0.2, [("ls", 110, 2, 0.8), ("hs", 5000, 1.5, 0.7)], 1),
            sl=(-21, 0.2, None, 0),
            str=(-10.5, 0.16, GTR, 1),
            bass=(-7, 0.02, [("lp", 1300, 0, 0.7)], 1),
            flute=(-4.5, 0.36, FLT, 0),
            sar=(-5, 0.3, VLN, 1),
            clap=(-15, 0.3, None, 0),
        ),
    )


def tharu():  # Tharu stick dance: big drums, clacking sticks, flute calls
    s = Song(126, 132, 11)
    b = s.b
    bar = 4 * b
    R = 62
    t = 0.2
    q = b / 4
    F1 = "!P:.5 P:.5 n:.5 P:.5 S'~:2 | n:.5 P:.5 m:.5 P:.5 g~:2 | m:.5 P:.5 n:.5 P:.5 m:.5 g:.5 S:1 | g:.5 m:.5 g:.5 S:.5 S~:2"
    F2 = "!S':1 n:.5 S':.5 g':1 S':1 | n:.5 S':.5 n:.5 P:.5 m~:2 | P:.5 n:.5 S':.5 n:.5 P:.5 m:.5 g:1 | m:.5 g:.5 S:.5 n,:.5 S~:2"
    big = ["EthnicLargeMallet_hit_f_1", "EthnicLargeMallet_hit_mf_1"]
    hnd = ["EthnicLargeHand_hit_f_1", "EthnicLargeHand_hit_f_2", "EthnicLargeHand_hit_mp_1", "EthnicLargeHand_hit_mp_2"]
    sl = ["Darbuka_2_hit_vl2_rr1", "Darbuka_2_hit_vl2_rr2", "Darbuka_3_hit_vl2_rr1"]
    tk = ["Darbuka_4_hit_vl1_rr1", "Darbuka_4_hit_vl1_rr2", "Darbuka_5_hit_vl1_rr1"]

    def beat(t, n, lv=1, st=1, hi=1):
        for i in range(n):
            for p in (0, 6, 10) if i % 4 != 3 else (0, 6, 8, 12, 14):
                s.hit("big", "giant", big, t + i * bar + p * q, 0.95 * lv)
            for p in (2, 4, 8, 11, 13, 14):
                s.hit("hand", "giant", hnd, t + i * bar + p * q, 0.6 * lv, -0.25, 3)
            if hi:
                for p in range(16):
                    s.hit(
                        "darb",
                        "darb",
                        sl if p in (4, 12) else tk,
                        t + i * bar + p * q,
                        (0.8 if p in (4, 12) else 0.3 + 0.12 * (p % 2 == 0)) * lv,
                        0.3,
                    )
            if st:
                for p in (0, 3, 6, 8, 11, 14):
                    s.hit(
                        "stk",
                        "claves",
                        ["Claves1_Hit_v2_rr1_Mid", "Claves2_Hit_v2_rr1_Mid", "Claves2_Hit_v3_rr1_Mid"],
                        t + i * bar + p * q,
                        0.7 if p % 8 == 0 else 0.5,
                        0.45 * (-1) ** (p % 2),
                        -5,
                    )
            for p in (4, 12):
                s.hit(
                    "clap",
                    "clap",
                    ["Clap_rr1", "Clap_rr2", "Clap_rr3", "Clap_rr4", "Clap_rr5", "Clap_rr6"],
                    t + i * bar + p * q,
                    0.7,
                    0,
                )

    def drone(t, n):
        for i in range(n):
            for m in (38, 45):
                s.put(
                    "dr",
                    t + i * bar,
                    s.note("harm", m + 12, bar * 1.02, 0.5, rel=0.2, att=0.05),
                    1,
                    -0.2 if m < 40 else 0.2,
                )
            for p, m in ((0, 38), (6, 38), (8, 41 if i % 4 == 2 else 38), (12, 45), (14, 43)):
                s.put("bass", t + i * bar + p * q, s.note("bass", m, q * 2.4, 0.8, rel=0.06, att=0.002))

    beat(t, 4, 0.75, 0, 0)
    t += 4 * bar
    beat(t, 4, 0.9, 1, 0)
    t += 4 * bar
    for r in range(2):
        beat(t, 8)
        drone(t, 8)
        s.lead("flute", "flute", F1, R, t, 1, -0.2, oct=1)
        s.lead("flute", "flute", F1, R, t + 4 * bar, 1, -0.2, oct=1)
        t += 8 * bar
        beat(t, 8)
        drone(t, 8)
        s.lead("flute", "flute", F2, R, t, 1, -0.2, oct=0)
        s.lead("sar", "violin", F2, R, t, 0.8, 0.25)
        s.lead("sar", "violin", F1, R, t + 4 * bar, 1, 0.2)
        s.lead("flute", "flute", F1, R, t + 4 * bar, 0.8, -0.25, oct=1)
        t += 8 * bar
        beat(t, 4, 1.05, 1, 1)
        s.lead(
            "tun",
            "strum",
            "S:.5 S:.25 S:.25 g:.5 S:.5 m:.5 g:.5 S:.5 n,:.5 | S:.5 S:.25 S:.25 g:.5 m:.5 P:.5 m:.5 g:.5 S:.5 | P:.5 P:.25 P:.25 n:.5 P:.5 m:.5 P:.5 m:.5 g:.5 | m:.5 g:.5 S:.5 n,:.5 S:1 S:1",
            R,
            t,
            1,
            0.2,
            vib=0,
        )
        drone(t, 4)
        t += 4 * bar
    beat(t, 8, 1.05)
    drone(t, 8)
    s.lead("flute", "flute", F1, R, t, 1, -0.2, oct=1)
    s.lead("sar", "violin", F1, R, t, 0.9, 0.2)
    s.lead("flute", "flute", F2, R, t + 4 * bar, 1, -0.2)
    s.lead("sar", "violin", F2, R, t + 4 * bar, 0.9, 0.2)
    t += 8 * bar
    s.hit("big", "giant", big, t, 1)
    s.hit("stk", "claves", "Claves1_Hit_v3_rr1_Mid", t, 0.8, 0, -5)
    t += 2.2
    return (
        s,
        t,
        dict(
            big=(-2.5, 0.25, [("ls", 80, 2.5, 0.8)], 1),
            hand=(-8, 0.22, None, 1),
            darb=(-9, 0.2, [("hs", 6000, 1.5, 0.7)], 1),
            stk=(-15, 0.3, None, 0),
            clap=(-14, 0.35, None, 0),
            dr=(-17, 0.2, [("lp", 2200, 0, 0.7)], 0),
            bass=(-7, 0.02, [("lp", 1200, 0, 0.7)], 1),
            flute=(-4, 0.4, FLT, 0),
            sar=(-6, 0.3, VLN, 1),
            tun=(-5, 0.2, [("hp", 130, 0, 0.7)], 1),
        ),
    )


def vihan():  # dawn in the national park: slow flute, harp, low strings, hand bells
    s = Song(56, 190, 14)
    b = s.b
    bar = 4 * b
    R = 60
    t = 0.4
    chs = ["I", "vi", "IV", "I", "ii", "V", "vi", "IV"] * 3
    for i, c in enumerate(chs):
        T = t + i * bar
        N = voice(R, c, 48, 79)
        for j, p in enumerate((0, 1, 2, 3.5, 2.5, 1.5)):
            if i > 1 or j < 4:
                s.put(
                    "harp",
                    T + p * b * 1.0 + s.r.normal(0, 0.012),
                    s.note(
                        "harp",
                        N[min(len(N) - 1, [0, 2, 4, 6, 5, 3][j])],
                        3.4,
                        0.42 + 0.1 * (j == 0),
                        rel=0.8,
                        att=0.001,
                    ),
                    1,
                    -0.35 + 0.14 * j,
                )
        for j, n in enumerate(voice(R - 12, c, 36, 62)[:4]):
            s.put(
                "pad",
                T - 0.2,
                s.note("cello" if j < 2 else "viola", n, bar * 1.08, 0.42, rel=1.1, att=0.9),
                1,
                -0.45 + 0.3 * j,
            )
        if i % 4 == 0:
            s.hit("bell", "bells", ["HB_1", "HB_2", "HB_3"][i // 4 % 3], T, 0.5, 0.5)
        if i >= 8 and i % 2 == 0:
            for p, v in ((0, 0.55), (1.5, 0.3), (2.5, 0.35)):
                s.hit("low", "frame", ["HDrumL_Hand_rr1_Sum", "HDrumL_Hit_v2_rr1_Sum"], T + p * b, v, -0.1, -2)
    L = [
        "-:2 P:1 D:1 | /S'~:3 R':.5 S':.5 | D:1 P:1 D~:2 | /P~:4",
        "G:1 P:.5 D:.5 S'~:2 | R':.5 S':.5 D:1 P~:2 | D:.5 S':.5 D:.5 P:.5 G~:2 | /P~:3 -:1",
        "-:1 ^G':1 R':.5 S':.5 D:1 | /S'~:3 -:1 | D:.5 P:.5 G:.5 P:.5 R~:2 | G:1 R:.5 S:.5 R~:2",
        "-:2 D,:1 S:1 | R:1 G:.5 P:.5 /D~:2 | S':1 D:.5 P:.5 G:1 R:1 | /S~:4",
        "/P:2 D:.5 S':.5 R':1 | /G'~:3 R':1 | S':.5 R':.5 S':.5 D:.5 P~:2 | G:.5 P:.5 G:.5 R:.5 /S~:2",
    ]
    for i, x in enumerate(L):
        s.lead(
            "flute" if i % 2 == 0 else "sar",
            "flute" if i % 2 == 0 else "violin",
            x,
            R,
            t + (2 + i * 4) * bar,
            1,
            -0.1 if i % 2 == 0 else 0.2,
            vib=0.2,
            oct=1 if i in (3,) else 0,
        )
    t += len(chs) * bar
    s.put("harp", t, s.note("harp", 48, 4, 0.5, rel=2))
    s.put("harp", t + 0.1, s.note("harp", 67, 4, 0.4, rel=2))
    s.hit("bell", "bells", "HB_2", t, 0.5)
    return (
        s,
        t + 5,
        dict(
            harp=(-6, 0.5, [("hp", 70, 0, 0.7)], 0),
            pad=(-9.5, 0.55, [("ls", 140, 4, 0.7), ("hs", 3500, -5, 0.7)], 0),
            flute=(-4.5, 0.62, FLT, 0),
            sar=(-6.5, 0.6, VLN, 1),
            bell=(-17, 0.6, None, 0),
            low=(-13, 0.4, [("ls", 90, 3, 0.8)], 0),
        ),
    )


def raat():  # night ride: half-time beat, electric guitar and a sarangi hook
    s = Song(84, 156, 17)
    b = s.b
    bar = 4 * b
    R = 57
    t = 0.2
    q = b / 4
    ch = ["i", "VI", "III", "VII"]
    HK = "/P:1.5 m:.5 g:1 R:.5 S:.5 | g:.5 m:.5 P~:3 | /n:1 d:.5 P:.5 m:1 g:1 | R:.5 g:.5 R:.5 S:.5 R~:2"
    HK2 = "S':1 n:.5 P:.5 n~:2 | P:.5 n:.5 P:.5 m:.5 g~:2 | m:.5 P:.5 m:.5 g:.5 R:1 S:1 | n,:.5 S:.5 g:.5 R:.5 /S~:2"

    def beat(t, n, lv=1, tab=1):
        for i in range(n):
            for p, v in ((0, 1), (7, 0.55), (10, 0.85)) if i % 2 == 0 else ((0, 1), (3, 0.5), (10, 0.9), (15, 0.45)):
                s.hit(
                    "kick",
                    "drum",
                    ["drum_heavy_kick", "drum_bass_hard"][0],
                    t + i * bar + (p + (0.28 if p % 2 else 0)) * q,
                    v * lv,
                    jit=0.002,
                )
            for p in (4, 12):
                s.hit("sn", "drum", "drum_snare_hard", t + i * bar + p * q, 0.85 * lv, 0.05, -1)
                s.hit("clap", "clap", ["Clap_rr1", "Clap_rr3"], t + i * bar + p * q + 0.006, 0.6, 0)
            for p in range(0, 16, 2):
                s.hit(
                    "hh",
                    "hat",
                    ["HiHat_HitC_v2_rr1_Mid", "HiHat_HitC_v2_rr2_Mid"]
                    if p % 4
                    else ["HiHat_HitC_v3_rr1_Mid", "HiHat_HitC_v3_rr2_Mid"],
                    t + i * bar + p * q,
                    0.6 if p % 4 == 0 else 0.4,
                    0.3,
                )
            for p in (7, 15):
                s.hit("hh", "hat", ["HiHat_HitC_v1_rr1_Mid"], t + i * bar + (p + 0.28) * q, 0.35, 0.3)
            if tab:
                drum(s, t + i * bar, ["..n.t.nt..N.tnt.", "..n.t.n.G.n.TtNt"][i % 2], q, 0.8, swing=0.28, tune=-2)

    def back(t, n, gt=1, pd=1):
        C = [ch[i % 4] for i in range(n)]
        bassline(s, t, R - 12, C, "1--.--1-..5-8.--", q, base=38, v=0.85)
        if pd:
            pad(s, "pad", t, R, C, bar, v=0.4, lo=55, hi=74)
        if gt:
            for i, c in enumerate(C):
                N = voice(R, c, 52, 74)[:4]
                for p, j, v in ((0, 0, 0.6), (3, 2, 0.45), (6, 3, 0.5), (8, 1, 0.5), (11, 2, 0.45), (14, 3, 0.4)):
                    s.put(
                        "eg",
                        t + i * bar + (p + (0.28 if p % 2 else 0)) * q,
                        s.note("eguitar", N[min(j, len(N) - 1)], b * 1.6, v, rel=0.25, att=0.002),
                        1,
                        0.35,
                    )

    back(t, 4, 1, 0)
    s.lead("sar", "violin", "-:8 | -:2 /P:1 m:.5 g:.5 | R:.5 g:.5 R:.5 S:.5 R~:2", R, t, 1, 0, oct=0)
    t += 4 * bar
    beat(t, 4, 0.9, 0)
    back(t, 4, 1, 1)
    t += 4 * bar
    for r in range(2):
        beat(t, 8)
        back(t, 8)
        s.lead("sar", "violin", HK, R, t, 1, -0.1, oct=0)
        s.lead("sar", "violin", HK2, R, t + 4 * bar, 1, -0.1, oct=0)
        t += 8 * bar
        beat(t, 8, 1, 1)
        back(t, 8)
        s.lead("flute", "flute", HK2, R, t, 1, -0.2, oct=1)
        s.lead("flute", "flute", HK, R, t + 4 * bar, 1, -0.2, oct=1)
        t += 8 * bar
        if r == 0:
            back(t, 4, 1, 1)
            s.lead(
                "tun",
                "strum",
                "S:.5 g:.5 m:.5 P:.5 n:.5 P:.5 m:.5 g:.5 | P:.5 m:.5 g:.5 S:.5 g:1 m:1 | S':.5 n:.5 P:.5 m:.5 P:.5 m:.5 g:.5 R:.5 | S:.5 R:.5 g:.5 R:.5 S:2",
                R,
                t,
                1,
                0.15,
                vib=0,
                oct=1,
            )
            drum(s, t, "G.n.t.n.G.n.TtNt" * 4, q, 0.9, swing=0.28, tune=-2)
            t += 4 * bar
    beat(t, 4, 0.9)
    back(t, 4)
    s.lead("sar", "violin", HK, R, t, 1, -0.1)
    t += 4 * bar
    s.lead("sar", "violin", "/S~:4", R, t)
    strum(s, "eg", t, voice(R, "i", 45, 72)[:5], 0.5, 3.5, 0, "eguitar", 0.2, 0.03)
    t += 4
    return (
        s,
        t,
        dict(
            kick=(-1.5, 0.03, [("ls", 70, 3, 0.8)], 1),
            sn=(-7, 0.16, [("pk", 200, 2, 1)], 1),
            clap=(-15, 0.3, None, 0),
            hh=(-19, 0.08, [("hp", 400, 0, 0.7)], 0),
            madal=(-11, 0.2, MDL, 1),
            bass=(-3.5, 0.01, [("lp", 900, 0, 0.7), ("ls", 90, 2, 0.8)], 1),
            pad=(-15, 0.5, [("hp", 220, 0, 0.7), ("hs", 3500, -5, 0.7)], 0),
            eg=(-11.5, 0.34, [("hp", 140, 0, 0.7), ("hs", 5000, -2, 0.7)], 1),
            sar=(-3.2, 0.4, VLN, 1),
            flute=(-3.4, 0.44, FLT, 0),
            tun=(-4, 0.3, [("hp", 140, 0, 0.7)], 1),
        ),
    )


def bhaag():  # police chase: fast drums and biting strings
    s = Song(148, 104, 21)
    b = s.b
    bar = 4 * b
    R = 50
    t = 0.1
    q = b / 4
    ch = ["i", "i", "VI", "VII"]
    big = ["EthnicLargeMallet_hit_ff_1", "EthnicLargeMallet_hit_ff_2", "EthnicLargeMallet_hit_f_1"]
    hnd = ["EthnicLargeHand_hit_ff_1", "EthnicLargeHand_hit_ff_2", "EthnicLargeHand_hit_f_1"]

    def beat(t, n, lv=1, full=1):
        for i in range(n):
            for p in (0, 3, 6, 10, 12):
                s.hit("big", "giant", big, t + i * bar + p * q, (1 if p in (0, 6) else 0.7) * lv)
            for p in (4, 12):
                s.hit("sn", "giant", hnd, t + i * bar + p * q, 0.9 * lv, 0.1, 5)
            for p in range(16):
                s.hit(
                    "darb",
                    "darb",
                    ["Darbuka_4_hit_vl1_rr1", "Darbuka_5_hit_vl1_rr1", "Darbuka_4_hit_vl1_rr2"]
                    if p % 4
                    else ["Darbuka_2_hit_vl2_rr1", "Darbuka_3_hit_vl2_rr1"],
                    t + i * bar + p * q,
                    (0.7 if p % 4 == 0 else 0.42 if p % 2 == 0 else 0.28) * lv,
                    0.3,
                )
            if full:
                drum(s, t + i * bar, "G.ntG.ntGtntGGNN", q, 0.8, tune=0)

    def ost(t, n, o=0):
        for i in range(n):
            c = CH[ch[i % 4]]
            for p, j in enumerate((0, 0, 2, 0, 1, 0, 2, 0, 0, 0, 2, 1, 0, 2, 1, 2)):
                s.put(
                    "spic",
                    t + i * bar + p * q + s.r.normal(0, 0.003),
                    s.note("spic", R - 12 + c[j] + 12 * o, q * 0.9, 0.85 if p % 4 == 0 else 0.55, rel=0.07),
                    1,
                    -0.25,
                )
            s.put("bass", t + i * bar, s.note("bass", R - 12 + c[0] - (12 if c[0] > 5 else 0), b * 1.4, 0.9, rel=0.05))
            s.put(
                "bass",
                t + i * bar + 6 * q,
                s.note("bass", R - 12 + c[0] - (12 if c[0] > 5 else 0), b * 1.2, 0.8, rel=0.05),
            )
            s.put(
                "bass",
                t + i * bar + 12 * q,
                s.note("bass", R - 12 + c[0] - (12 if c[0] > 5 else 0), b * 0.8, 0.8, rel=0.05),
            )

    T1 = "!S:.5 S:.5 g:.5 S:.5 m:1 g:1 | P:.5 m:.5 g:.5 m:.5 S~:2 | !d:1 P:.5 m:.5 P:1 m:1 | g:.5 m:.5 g:.5 R:.5 R~:2"
    T2 = "!S':1 n:.5 S':.5 d:1 P:1 | m:.5 P:.5 d:.5 P:.5 m~:2 | d:.5 n:.5 S':1 n:.5 d:.5 P:1 | m:.5 g:.5 R:.5 g:.5 S~:2"
    beat(t, 2, 0.8, 0)
    t += 2 * bar
    for r in range(3):
        beat(t, 4)
        ost(t, 4)
        t += 4 * bar
        beat(t, 8)
        ost(t, 8)
        s.lead("sar", "violin", T1, R + 12, t, 1, 0.15)
        s.lead("sar", "violin", T2, R + 12, t + 4 * bar, 1, 0.15)
        s.lead("hn", "horn", T1, R, t, 0.8, -0.2, vib=0)
        s.lead("hn", "horn", T2, R, t + 4 * bar, 0.8, -0.2, vib=0)
        t += 8 * bar
        beat(t, 4, 1.05)
        ost(t, 4, 1)
        s.lead(
            "flute",
            "flute",
            "S':.25 n:.25 S':.25 g':.25 S':.5 n:.5 P:1 n:1 | P:.25 m:.25 P:.25 n:.25 P:.5 m:.5 g~:2 | d:.25 P:.25 d:.25 n:.25 S':.5 n:.5 d:1 P:1 | m:.25 g:.25 m:.25 P:.25 m:.5 g:.5 R~:2",
            R + 12,
            t,
            1,
            -0.1,
            oct=1,
        )
        t += 4 * bar
    s.hit("big", "giant", "EthnicLargeMallet_hit_ff_1", t, 1)
    s.put("spic", t, s.note("spic", 38, 0.3, 0.9))
    t += 1.6
    return (
        s,
        t,
        dict(
            big=(-2, 0.18, [("ls", 75, 2.5, 0.8)], 1),
            sn=(-7, 0.2, [("hs", 4000, 3, 0.7)], 1),
            darb=(-9, 0.12, None, 1),
            madal=(-7.5, 0.1, MDL, 1),
            spic=(-6, 0.2, [("hp", 70, 0, 0.7), ("pk", 1800, 3, 1)], 1),
            bass=(-5, 0.02, [("lp", 1500, 0, 0.7)], 1),
            sar=(-4.5, 0.26, VLN, 1),
            hn=(-9, 0.36, None, 1),
            flute=(-6, 0.36, FLT, 0),
        ),
    )


def bazaar():  # daytime town tune: bouncy khyali with flute and guitar in G
    s = Song(112, 146, 25)
    b = s.b
    bar = 4 * b
    R = 67
    t = 0.2
    q = b / 2
    A = "!S':.5 D:.5 P:.5 D:.5 S':1 R':.5 S':.5 | D:.5 P:.5 G:.5 P:.5 D~:2 | P:.5 D:.5 P:.5 G:.5 R:1 G:.5 P:.5 | G:.5 R:.5 S:.5 R:.5 G~:2 | !S':.5 D:.5 P:.5 D:.5 S':1 G':.5 R':.5 | S':.5 R':.5 S':.5 D:.5 P~:2 | G:.5 P:.5 D:.5 P:.5 G:.5 R:.5 S:.5 R:.5 | /S~:3 -:1"
    Bb = "/G:1.5 P:.5 G:.5 R:.5 S:1 | R:.5 G:.5 P:1 /D~:2 | S':1.5 D:.5 P:.5 G:.5 P:1 | G:.5 R:.5 S:.5 G:.5 R~:2 | /G:1.5 P:.5 D:1 S':1 | R':.5 S':.5 D:.5 S':.5 P~:2 | D:.5 P:.5 G:.5 R:.5 G:.5 P:.5 R:.5 G:.5 | /S~:3 -:1"
    ca = ["I", "vi", "V", "I", "I", "IV", "V", "I"]
    cb = ["vi", "V", "IV", "V", "vi", "IV", "V", "I"]

    def groove(t, ch, lv=1, cl=0):
        for i, c in enumerate(ch):
            drum(s, t + i * bar, ["D.ntGtN.", "D.ntGGNt"][i % 4 == 3], q, lv, tune=-2)
            bassline(s, t + i * bar, R - 24, [c], "1.5.1.35" if c != "vi" else "1.5.1.51", q, base=43)
            N = voice(R - 12, c, 47, 69)[:5]
            for p, v, u in ((0, 0.65, 0), (2, 0.72, 0), (3, 0.4, 1), (4, 0.6, 0), (6, 0.75, 0), (7, 0.42, 1)):
                strum(s, "str", t + i * bar + p * q, N, v, q * 0.75, u, "guitar", 0.35, 0.009)
            for p in range(8):
                s.hit(
                    "tb",
                    "tamb",
                    ["Tamb1_Hit_v1_rr1_Mid", "Tamb1_Hit_v2_rr1_Mid"],
                    t + i * bar + p * q,
                    0.5 if p % 4 == 2 else 0.25,
                    -0.4,
                    ln=0.16,
                )
            if cl:
                for p in (2, 6):
                    s.hit(
                        "clap", "clap", ["Clap_rr1", "Clap_rr2", "Clap_rr4", "Clap_rr6"], t + i * bar + p * q, 0.7, 0.1
                    )

    groove(t, ["I", "IV", "V", "I"], 0.8)
    s.lead(
        "tun",
        "strum",
        "S:.5 G:.5 P:.5 G:.5 D:.5 P:.5 G:.5 P:.5 | m:.5 D:.5 S':.5 D:.5 P:.5 D:.5 P:.5 G:.5 | R:.5 G:.5 P:.5 G:.5 R:.5 S:.5 R:.5 G:.5 | S:1 D,:.5 S:.5 S:2",
        R,
        t,
        1,
        0.15,
        vib=0,
    )
    t += 4 * bar
    for r in range(2):
        groove(t, ca)
        s.lead("flute", "flute", A, R, t, 1, -0.2)
        t += 8 * bar
        groove(t, cb)
        s.lead("sar", "violin", Bb, R, t, 1, 0.1)
        s.lead("flute", "flute", "-:8 | -:2 P:.5 D:.5 S':1 | -:4 | -:2 G':.5 R':.5 S':1 | -:4 | -:8", R, t, 0.8, -0.3)
        t += 8 * bar
        groove(t, ca, 1.05, 1)
        s.lead("flute", "flute", A, R, t, 1, -0.2)
        s.lead("sar", "violin", A, R, t, 0.75, 0.2, late=0.012)
        t += 8 * bar
        if r == 0:
            groove(t, ["I", "IV", "V", "I"], 0.9)
            s.lead(
                "tun",
                "strum",
                "S':.5 S':.5 D:.5 P:.5 D:.5 D:.5 P:.5 G:.5 | m:.5 P:.5 D:.5 S':.5 D:1 P:1 | R:.5 R:.5 G:.5 P:.5 G:.5 R:.5 S:.5 R:.5 | S:.5 D,:.5 S:.5 R:.5 S:2",
                R,
                t,
                1,
                0.15,
                vib=0,
            )
            t += 4 * bar
    s.lead("flute", "flute", "/S~:4", R, t)
    strum(s, "str", t, voice(R - 12, "I", 43, 69)[:6], 0.7, 2.6, 0, "guitar", 0.3, 0.016)
    drum(s, t, "D", 1)
    t += 3
    return (
        s,
        t,
        dict(
            flute=(-4, 0.36, FLT, 0),
            sar=(-5, 0.3, VLN, 1),
            tun=(-5, 0.2, [("hp", 130, 0, 0.7)], 1),
            str=(-8.5, 0.14, GTR, 1),
            madal=(-2.8, 0.13, MDL, 1),
            bass=(-6, 0.02, [("lp", 1500, 0, 0.7)], 1),
            tb=(-21, 0.12, None, 0),
            clap=(-15, 0.3, None, 0),
        ),
    )


def win():  # mission passed
    s = Song(120, 6, 31)
    R = 62
    s.lead("sar", "violin", "S:.5 G:.5 P:.5 D:.5 | /S'~:2.5", R, 0.05)
    s.lead("flute", "flute", "S:.5 G:.5 P:.5 D:.5 | /S'~:2.5", R, 0.05, 0.8, -0.2)
    drum(s, 0.05, "D.D.D.DND", 0.25, 1.1)
    strum(s, "str", 1.05, voice(R - 12, "I", 45, 69)[:5], 0.8, 2.2, 0, "strum", 0.25)
    s.hit("jh", "cym", "Fing_Cymb", 1.05, 0.7, 0.3)
    s.hit("clap", "clap", "Clap_rr1", 1.05, 0.7)
    return (
        s,
        3.6,
        dict(
            sar=(-4, 0.3, VLN, 1),
            flute=(-5, 0.35, FLT, 0),
            madal=(-3, 0.15, MDL, 1),
            str=(-7, 0.2, None, 1),
            jh=(-18, 0.3, None, 0),
            clap=(-14, 0.3, None, 0),
        ),
    )


def lose():
    s = Song(80, 6, 32)
    R = 62
    s.lead("sar", "violin", "P:.5 m:.5 g:.5 R:.5 | /S~:2", R - 12, 0.05, vib=0.3)
    s.lead("lo", "cello", "-:2 S,:2", R, 0.05)
    s.hit("big", "giant", "EthnicLargeMallet_hit_f_1", 1.55, 0.9)
    return s, 3.4, dict(sar=(-4, 0.4, VLN, 1), lo=(-7, 0.4, None, 0), big=(-5, 0.35, None, 1))


def janti():  # wedding procession: loud horns, drums, cymbals
    s = Song(130, 16, 33)
    b = s.b
    R = 65
    M = "!P:.5 P:.5 D:.5 S':.5 D:.5 P:.5 G:1 | R:.5 G:.5 P:.5 G:.5 R:1 S:1 | !S':1 S':.5 R':.5 S':.5 D:.5 P:1 | G:.5 P:.5 G:.5 R:.5 S:2"
    for r in range(2):
        t = 0.02 + r * 16 * b
        s.lead("hn", "horn", M, R - 12, t, 1, -0.2, vib=0.1)
        s.lead("sar", "violin", M, R, t, 1, 0.25, vib=0.3)
        for i in range(4):
            drum(s, t + i * 4 * b, "D.nGD.nND.nGDnNN"[:16], b / 4, 1, tune=-4)
            for p in (0, 1.5, 2, 3):
                s.hit(
                    "big",
                    "giant",
                    ["EthnicLargeMallet_hit_f_1", "EthnicLargeMallet_hit_mf_1"],
                    t + (i * 4 + p) * b,
                    0.9,
                )
            for p in range(8):
                s.hit("jh", "cym", "Fing_Cymb", t + (i * 4 + p * 0.5) * b, 0.7 if p % 2 else 0.4, 0.3, ln=0.2)
    return (
        s,
        32 * b,
        dict(
            hn=(-5, 0.25, [("pk", 1500, 5, 0.8)], 1),
            sar=(-5, 0.25, [("pk", 1400, 5, 1), ("hp", 300, 0, 0.7)], 1),
            madal=(-4, 0.15, MDL, 1),
            big=(-4, 0.2, None, 1),
            jh=(-15, 0.2, None, 0),
        ),
    )


if __name__ == "__main__":
    n = sys.argv[1]
    s, end, plan = globals()[n]()
    s.n = min(s.n, int(end * SR))
    s.T = {k: v[: s.n] for k, v in s.T.items()}
    slow = n == "vihan"
    mix(
        s,
        plan,
        room(3.4 if slow else 1.9 if n in ("sanjh", "raat") else 1.4),
        path=f"out/{n}.mp3",
        fade=3 if slow else 0.02 if n == "janti" else 0.8 if n in ("win", "lose") else 1.2,
        lufs=-17 if slow else -15.5,
    )
    print(n, round(end, 1), "s", sorted(s.T))
