# raw/voice_raw/*.mp3 -> trimmed, levelled, small mono MP3 -> public/audio/voices.bin (one file of the website may have 25 MiB) + voices.json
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
# Pitch and pace of each speaker: the narrators all talk alike, people in the street do not.
SOUND = dict(
    m1=(1.02, 1.05),
    m2=(0.98, 0.96),
    m3=(0.92, 0.95),
    m4=(0.87, 0.9),
    m5=(1.0, 1.08),
    m6=(0.88, 1.0),
    m7=(1.05, 1.06),
    m8=(1.0, 1.04),
    m9=(0.88, 0.94),
    m10=(1.02, 1.08),
    m11=(0.88, 1.0),
    m12=(0.87, 0.9),
    f1=(0.92, 1.0),
    f2=(0.96, 0.96),
    f3=(0.9, 1.0),
    f4=(0.88, 0.9),
    f5=(0.93, 1.03),
    f6=(1.05, 1.06),
    f7=(1.0, 1.05),
    f8=(0.88, 0.96),
    f9=(1.05, 1.0),
    t3=(0.95, 1.0),
    t4=(0.94, 1.0),
    f10=(0.87, 0.9),
)
T = "/tmp/vp/"
os.makedirs(T, exist_ok=True)


def one(f):
    v, k = os.path.basename(f)[:-4].split("_", 1)
    o = T + v + "_" + k + ".mp3"
    pitch, pace = SOUND.get(v, (1, 1))
    old = f",asetrate=44100*{pitch},aresample=44100,atempo={pace / pitch:.3f}"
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
            "-abr",
            "1",
            "-b:a",
            "26k",
            "-map_metadata",
            "-1",
            "-write_xing",
            "0",
            o,
        ],
        check=True,
    )
    n = subprocess.run(
        ["ffprobe", "-v", "error", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", o],
        capture_output=True,
        text=True,
    ).stdout
    d = int(n.strip().strip(",")) * 576 / 24000  # samples in a packet, samples a second
    return v, k, open(o, "rb").read(), round(d, 2)


b, J = b"", {}
with ThreadPoolExecutor(8) as e:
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
