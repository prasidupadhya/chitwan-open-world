# raw/voice_raw/*.mp3 -> trimmed, levelled, small mono MP3 -> public/audio/voices.bin + voices.json
import os
import glob
import json
import subprocess
import re
from concurrent.futures import ThreadPoolExecutor

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "")
import sys

sys.argv = sys.argv[:1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from record import A

WANT = {f"{v}_{k}" for v, k, _, _ in A}
F = [f for f in sorted(glob.glob(R + "raw/voice_raw/*.mp3")) if os.path.basename(f)[:-4] in WANT]
T = "/tmp/vp/"
os.makedirs(T, exist_ok=True)


def one(f):
    v, k = os.path.basename(f)[:-4].split("_", 1)
    o = T + v + "_" + k + ".mp3"
    old = (
        ",asetrate=44100*0.93,aresample=44100,atempo=0.98" if v in ("f4", "m4") else ""
    )  # the two oldest speakers sound a little deeper and slower
    cut = "silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.07,areverse"
    m = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", f, "-af", cut + old + ",ebur128=framelog=quiet", "-f", "null", "-"],
        capture_output=True,
        text=True,
    ).stderr
    I = re.findall(r"I:\s+(-?[\d.]+) LUFS", m)
    g = min(16, -17 - float(I[-1])) if I and float(I[-1]) > -60 else 0
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            f,
            "-af",
            cut + old + f",volume={g:.1f}dB,alimiter=limit=0.89:level=0,highpass=f=70",
            "-ac",
            "1",
            "-ar",
            "24000",
            "-b:a",
            "32k",
            "-map_metadata",
            "-1",
            "-write_xing",
            "0",
            o,
        ],
        check=True,
    )
    d = float(
        subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", o],
            capture_output=True,
            text=True,
        ).stdout
    )
    return v, k, open(o, "rb").read(), round(d, 2)


b, J = b"", {}
with ThreadPoolExecutor(4) as e:
    for v, k, d, s in e.map(one, F):
        J.setdefault(v, {})[k] = [len(b), len(d), s]
        b += d
open(R + "public/audio/voices.bin", "wb").write(b)
json.dump(J, open(R + "public/audio/voices.json", "w"), separators=(",", ":"))
D = [x[2] for v in J.values() for x in v.values()]
print(
    {v: len(k) for v, k in J.items()},
    round(len(b) / 1e6, 2),
    "MB",
    round(sum(D) / 60, 1),
    "min, shortest",
    min(D),
    "longest",
    max(D),
)
