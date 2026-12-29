# Records single lines again and keeps the take that is understood best:  python3 scripts/voices/record_again.py saurav/y_walk ...   then pack_voices.py
import sys
import os
import json
from concurrent.futures import ThreadPoolExecutor

K = sys.argv[1:]
sys.argv = sys.argv[:1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from record import A, CAST, W
from elevenlabs import tts, stt, cer

T = {(v, k): (t, en) for v, k, t, en in A}


def take(a):
    (v, k), n = a
    t, en = T[v, k]
    f = f"{W}{v}_{k}.mp3.t{n}"
    e = tts(CAST[v], t, "eleven_v4", f, st=(0.35, 0.45, 0.55, 0.65, 0.75, 0.85)[n], lang="en" if en else "ne")
    h = "" if e else stt(f, "eng" if en else "nep")
    return (v, k), 9 if e else cer(t, h, en), n, f, h or str(e)


with ThreadPoolExecutor(5) as p:
    R = list(p.map(take, [(tuple(q.split("/")), n) for q in K for n in range(6)]))
for q in K:
    q = tuple(q.split("/"))
    L = sorted([r for r in R if r[0] == q], key=lambda r: (r[1], abs(r[2] - 2)))
    b = L[0]
    print("/".join(q), [round(r[1], 2) for r in L], "|", T[q][0], "|", b[4])
    if b[1] < 9:
        os.replace(b[3], f"{W}{q[0]}_{q[1]}.mp3")
        json.dump(
            {"t": T[q][0], "e": round(b[1], 3), "h": b[4]}, open(f"{W}{q[0]}_{q[1]}.json", "w"), ensure_ascii=False
        )
    [os.remove(r[3]) for r in L[1:] if os.path.exists(r[3])]
