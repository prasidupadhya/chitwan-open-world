# Listens to the clips exactly as the game plays them (public/audio/voices.bin): speech recognition against the written line.
# python3 scripts/voices/listen.py all|doubt [voice ...]   uses ElevenLabs credits: "doubt" takes clips without a transcript, with a high error, and every 15th of the rest
import sys
import os
import json
import glob
import re
import tempfile
from concurrent.futures import ThreadPoolExecutor

R = os.path.dirname(os.path.abspath(__file__)) + "/../../"
mode, only = (sys.argv[1:2] or ["doubt"])[0], sys.argv[2:]
sys.argv = sys.argv[:1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from record import A
from elevenlabs import stt, cer

V = json.load(open(R + "public/audio/voices.json"))
B = open(R + "public/audio/voices.bin", "rb").read()
T = {(v, k): (t, en) for v, k, t, en in A}
O = R + "raw/listened.json"
D = json.load(open(O)) if os.path.exists(O) else {}


def e0(v, k):
    f = f"{R}raw/voice_raw/{v}_{k}.json"
    return json.load(open(f))["e"] if os.path.exists(f) else 9


L = [(v, k) for v in V for k in V[v] if (v, k) in T and (not only or v in only or f"{v}/{k}" in only)]
L = [q for i, q in enumerate(L) if mode == "all" or e0(*q) > 0.16 or i % 15 == 0]
[D.pop(q, None) for q in only]
print("clips with no written line:", [f"{v}/{k}" for v in V for k in V[v] if (v, k) not in T][:9])
L = [q for q in L if "/".join(q) not in D]


def one(q):
    v, k = q
    a, n, s = V[v][k]
    t, en = T[q]
    with tempfile.NamedTemporaryFile(suffix=".mp3") as f:
        f.write(B[a : a + n])
        f.flush()
        h = stt(f.name, "eng" if en else "nep")
    return q, h, round(cer(t, h, en), 3)


print(len(L), "clips", round(sum(V[v][k][2] for v, k in L) / 60, 1), "minutes")
import time

t0 = time.time()
with ThreadPoolExecutor(6) as e:
    for r in e.map(lambda q: one(q) if time.time() - t0 < 85 else None, L):
        if r:
            D["/".join(r[0])] = [T[r[0]][0], r[1], r[2]]
json.dump(D, open(O, "w"), ensure_ascii=False, indent=0)
print(len(D), "heard, left", len([q for q in L if "/".join(q) not in D]))
