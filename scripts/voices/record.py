# Records every spoken line with ElevenLabs and packs public/audio/voices.bin + voices.json. The key is added by the network, never stored here.
# python3 scripts/voices/record.py [voice ...]   raw takes stay in raw/voice_raw, so nothing is recorded twice
import sys
import os
import re
import json
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor

R_ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from elevenlabs import tts, stt, cer, norm

W = R_ + "raw/voice_raw/"
os.makedirs(W, exist_ok=True)
LINES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lines.mjs")
J = json.loads(subprocess.run(["node", LINES], capture_output=True, text=True, check=True).stdout)
L, Y, Q, O = J["L"], J["Y"], J["Q"], J["O"]
CAST = dict(
    saurav="Y8dWM5eTBdQsK8NNi92Y",
    richa="BTUIboFmihb87sfmikzP",
    m1="9P6nFewEyR3y0aY0G6Bs",
    m2="VfsxF66VGZk4V1ei06Bi",
    m3="BGqA3479NgCWj2SjMZYU",
    m4="iBRcUZbbi4hxPMzDCm71",
    m5="SqYbswt8hyG77SnHoe7l",
    m6="eiNWvXoXBHpg1oOt2CG5",
    m7="dn3M2FqG5VIRePAJqGHz",
    m8="HwAb5mAxMzFMrBH8490U",
    m9="oApCMpi85VJaESPbEvd5",
    m10="rIHh4mABLlemWhytmHI6",
    m11="KJoVndFL5L6d6P19lOUk",
    f1="FtX5TLLA2KyGZEgVeltJ",
    f2="UMlOiFJJEHgdHVoEl2wm",
    f3="G0oTBVURsNzRJ5isMDbH",
    f4="NU0iY2ULYR4TzJYPOm31",
    f5="fiw9kju96cX8PEMvNnXQ",
    f6="0LrUVyXERVAOtO4CnEpg",
    f7="x6aRAxZDGNpg0sjxCgU9",
    f8="n0MOLNKA3iF53bhcIQ8y",
    f9="ljCTqT1biPnI7ZjS5gyi",
    t1="bIHbv24MWmeRgasZH58o",
    t2="cgSgspJ2msm6clMCkdW9",
    m12="iLpGCYkFnnGoa4bBSlqm",
    f10="wSMP2ehaozb5I36yi8vg",
    t3="JBFqnCBsd6RMkjVDRZzb",
    t4="Xb7hH8MSUJpSbSDYk0k2",
)
# who waits tables or keeps a shop, who is police, and who is old: as POOL in names.js
SERVE, COPS, OLD = ("m2", "m7", "f2", "f6"), ("m3", "m8", "m11", "f5", "f7"), ("m4", "m12", "f4", "f10")


def _stab_for(k):
    if re.match(r"^(cop|tp|no\d|run|help|fear|drv|ow|bump)", k):
        return (0.30, 0.42, 0.55)
    if re.match(r"^(hi|jk|ty)", k):
        return (0.38, 0.50, 0.62)
    return (0.45, 0.58, 0.70)


def job(a):
    v, k, t, en = a
    f = f"{W}{v}_{k}.mp3"
    m = f[:-4] + ".json"
    if os.path.exists(m) and json.load(open(m))["t"] == t:
        return v, k, json.load(open(m))["e"], 0
    best = None
    stabs = _stab_for(k)
    for n in range(3):
        g = f"{f}.{n}"
        for wait in (2, 4, 8, 16, 0):  # too many at once: try again a little later
            e = tts(CAST[v], t, "eleven_v4", g, st=stabs[n], lang="en" if en else "ne")
            if e not in ("429", "409"):
                break
            time.sleep(wait)
        if e:
            return v, k, None, e + open(g, errors="replace").read()[:200]
        h = stt(g, "eng" if en else "nep")
        c = cer(t, h, en)
        if best is None or c < best[0]:
            best = (c, g, h)
        if c < 0.16:
            break
    os.replace(best[1], f)
    [os.remove(f"{f}.{n}") for n in range(3) if os.path.exists(f"{f}.{n}")]
    json.dump({"t": t, "e": round(best[0], 3), "h": best[2]}, open(m, "w"), ensure_ascii=False)
    return v, k, best[0], 1


EXTRA = [k for k in L if re.fullmatch("hi[67]|ok[7-9]|nw([89]|10)|ab([4579]|8|1[0-4])|jk([4-9]|1[0-9])", k)]
A = []
NP = [v for v in CAST if v not in ("saurav", "richa")]


def some(ks, n, i):
    ks = list(ks)
    L_ = len(ks)
    if not L_:
        return []
    # Preserve existing assignments for non-3 groups; fix gcd(3,3) bug so hi2 & ab2 are covered
    step = 1 if L_ == 3 else 3
    stride = 1 if L_ == 3 else (2 if L_ % 2 else 1)
    return [ks[(i * step + j * stride) % L_] for j in range(min(n, L_))]


for v in CAST:
    if v not in NP:
        A += [(v, "y_" + k, x[0], 0) for k, x in list(Y.items()) + [("o_" + k, x) for k, x in O.items()]] + [
            (v, f"y_q_{k}{c}", q[n][0], 0) for k, q in Q.items() for c, n in (("a", 1), ("b", 3))
        ]
        continue
    i = NP.index(v)
    t = v[0] == "t"
    T = lambda x: x[1] if t else x[0]
    grp = lambda p, n: some([k for k in L if re.fullmatch(p, k)], n, i)
    ks = (
        grp("hi[123]", 2)
        + ["hi4"]
        + grp("hi(8|9|10|11|12|13|14)", 4)
        + grp("ok[1-5]", 3)
        + grp("nw[1-6]", 3)
        + grp("ab[1-3]", 2)
        + grp("jk[12]", 1)
        + "te1 te2 wa1 fd wk wy ty1 ty2 ty3 ad no1 no2 by1 by2 bump ow run bare bike help hold saved fear2 drv1".split()
    )
    ks += (
        ["hi5", "ok6", "nw7", "ab6", "jk3", "jk16"]
        if t
        else [k for j, k in enumerate(EXTRA) if i in [(j * 3 + n * 5) % 20 for n in range(4)]]
    )  # lines by who the person is: four voices each
    ks += [k for k in L if k.startswith("g_")]  # whoever comes along to eat
    if not t:  # passengers: what all of them say, and seven places each
        ks += [k for k in L if k.startswith("rd_")] + some([k for k in L if k.startswith("to_")], 7, i)
    if v in OLD:
        ks += "hi6 ok7 nw8 ab7 jk5 jk11".split()
    if v in SERVE:
        ks += [k for k in L if k[:2] in ("w_", "s_")]
    if v in COPS:
        ks += [k for k in L if k.startswith(("cop", "tp_"))] + [k for k in ("ab1",) if k not in ks]
    A += [(v, k, T(L[k]), t) for k in dict.fromkeys(ks)] + [
        (v, "q_" + k + c, T(Q[k][n]), t) for k in some(Q, 6, i) for c, n in (("", 0), ("a", 2), ("b", 4))
    ]
if sys.argv[1:]:
    A = [a for a in A if a[0] in sys.argv[1:]]
if __name__ == "__main__":
    todo = [a for a in A if not os.path.exists(f"{W}{a[0]}_{a[1]}.json")]
    print(len(A), "lines,", len(todo), "to record,", sum(len(a[2]) for a in todo), "characters")
    with ThreadPoolExecutor(4) as e:
        for r in e.map(job, A):
            if r[2] is None or r[2] > 0.3:
                print("!", r[0], r[1], r[2], r[3])
    left = [a for a in A if not os.path.exists(f"{W}{a[0]}_{a[1]}.json")]
    print("left", len(left))
