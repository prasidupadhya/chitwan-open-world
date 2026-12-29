import json
import subprocess
import sys
import os
import re
import unicodedata
from concurrent.futures import ThreadPoolExecutor

D = os.path.dirname(os.path.abspath(__file__)) + "/"


def _auth_headers():
    key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    return ["-H", f"xi-api-key: {key}"] if key else []


def tts(voice, text, model, out, st=0.45, style=0.35, spd=1.0, lang="ne"):
    vs = {
        "stability": st,
        "similarity_boost": 0.8,
        "use_speaker_boost": True,
    }
    if model != "eleven_v4" and model != "eleven_v3":
        vs["style"] = style
        vs["speed"] = spd
    b = json.dumps(
        {
            "text": text,
            "model_id": model,
            "language_code": lang,
            "voice_settings": vs,
        }
    )
    r = subprocess.run(
        [
            "curl",
            "-s",
            "-m",
            "60",
            "-w",
            "%{http_code}",
            "-o",
            out,
            "-H",
            "Content-Type: application/json",
            *_auth_headers(),
            "--data-binary",
            "@-",
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128",
        ],
        input=b.encode(),
        capture_output=True,
    )
    c = r.stdout.decode()
    return c if c != "200" else None


def stt(f, lang="nep"):
    r = subprocess.run(
        [
            "curl",
            "-s",
            "-m",
            "60",
            *_auth_headers(),
            "-F",
            "model_id=scribe_v2",
            "-F",
            "language_code=" + lang,
            "-F",
            f"file=@{f}",
            "https://api.elevenlabs.io/v1/speech-to-text",
        ],
        capture_output=True,
    )
    try:
        j = json.loads(r.stdout)
        return j.get("text") if "text" in j else "ERR " + str(j)[:200]
    except Exception:
        return "ERR " + r.stdout.decode()[:200]


norm = lambda s: (
    re.sub(r"[^\u0900-\u097F]", "", unicodedata.normalize("NFC", re.sub(r"[\[(].*?[\])]", "", s)))
    .replace("ी", "ि")
    .replace("ू", "ु")
    .replace("ँ", "ं")
    .replace("श", "स")
    .replace("ष", "स")
    .replace("व", "ब")
    .replace("।", "")
    .replace("हाहा", "")
    .replace("ञ", "न")
    .replace("ओहो", "")
)


def cer(a, b, en=0):
    a, b = (re.sub("[^a-z]", "", x.lower()) for x in (a, b)) if en else (norm(a), norm(b))
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
