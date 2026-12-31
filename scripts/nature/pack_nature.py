# Makes the pictures of the ground, leaves and grass that the game loads out of what model_nature.py photographed.
#   python3 scripts/nature/pack_nature.py raw/nature      (needs numpy and Pillow)
# ground.webp: nine squares under one another, colour on the left, height on the right. leaves.webp and grass.webp: cells, cut out.
import os
import sys

import numpy as np
from PIL import Image

RAW = sys.argv[1]
TO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/textures/nature")
S = 512

# The mean colour of every ground, so that they belong together: the dry, soft greens of the plain and its grey-brown earth.
MEAN = ["#6d7643", "#837d4c", "#8f7a5f", "#6a5238", "#918b7e", "#bfb295", "#9c8a60", "#5d7638", "#837b6b"]
LEAF = ["#56703a", "#5f7a3c", "#6d8044", "#6f7a40", "#647c40", "#719043", "#7c8e4b"]

# Grass: how colourful a petal or plume is at least, and how much brighter it becomes in red, green and blue.
PETALS = {1: (0.06, (3.0, 2.9, 2.5)), 2: (0.86, (1.15, 1.42, 1.2))}


def light(v):
    v = np.asarray(v, np.float32) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def paint(v):
    v = np.clip(v, 0, 1)
    return (np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055) * 255 + 0.5).astype(np.uint8)


def aim(picture, code, share=None):
    """The picture with another mean colour."""
    want = light([int(code[i : i + 2], 16) for i in (1, 3, 5)])
    have = np.average(picture.reshape(-1, 3), 0, None if share is None else share.ravel())
    return picture * (want / have)


def half(a):
    return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4


def ground():
    rows = []
    for k, mean in enumerate(MEAN):
        c = half(light(Image.open(f"{RAW}/ground-{k}.png").convert("RGB")))
        if k in (4, 8):  # river stones and rock: greyer
            c = c + (c.mean(2, keepdims=True) - c) * 0.45
        h = half(np.asarray(Image.open(f"{RAW}/ground-{k}-height.png").convert("L"), np.float32))
        lo, hi = np.percentile(h, [1, 99])
        h = np.clip((h - lo) / (hi - lo), 0, 1) * 255
        rows.append(np.hstack([paint(aim(c, mean)), np.repeat(h[..., None], 3, 2).astype(np.uint8)]))
    Image.fromarray(np.vstack(rows)).save(f"{TO}/ground.webp", quality=82, method=6)


def bark():
    """Only for trees in the distance: near ones have the photographed bark."""
    r = np.random.default_rng(7)
    f = np.hypot(np.fft.fftfreq(S)[:, None] * S * 5, np.fft.fftfreq(S)[None] * S)
    h = np.fft.ifft2(np.fft.fft2(r.normal(size=(S, S))) * np.maximum(f, 6) ** -1.1).real
    return light([116, 98, 80]) * (1 + 0.5 * h / np.abs(h).max())[..., None], np.ones((S, S), np.float32)


def cut(name, cells, columns, means=()):
    rows = -(-cells // columns)
    out = np.zeros((rows * S, columns * S, 4), np.uint8)
    for k in range(cells):
        if name == "leaf" and k == 7:
            c, a = bark()
        else:
            q = Image.open(f"{RAW}/{name}-{k}.png").convert("RGBA")
            q = np.asarray(q)
            c, a = light(q[..., :3]), q[..., 3].astype(np.float32) / 255
            if k < len(means):
                c = aim(c, means[k], a)
            if name == "grass" and k in PETALS:  # flowers and plumes are brighter than the leaves round them
                own = np.clip(((c.max(2) - c.min(2)) / (c.max(2) + 1e-3) - PETALS[k][0]) * 12, 0, 1)[..., None]
                c = c * (1 + own * (np.array(PETALS[k][1]) - 1))
        y, x = k // columns * S, k % columns * S
        out[y : y + S, x : x + S] = np.dstack([paint(c), (a * 255).astype(np.uint8)])
        print(name, k, "covers", round(float((a > 0.4).mean()), 2))
    return Image.fromarray(out)


os.makedirs(TO, exist_ok=True)
ground()
cut("leaf", 8, 4, LEAF).save(f"{TO}/leaves.webp", quality=84, alpha_quality=70, method=6)
cut("grass", 4, 4).save(f"{TO}/grass.webp", quality=84, alpha_quality=70, method=6)
print({f: os.path.getsize(f"{TO}/{f}") // 1024 for f in os.listdir(TO)}, "KB")
