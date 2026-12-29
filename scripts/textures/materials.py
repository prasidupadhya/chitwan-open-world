# Photographed surfaces from Poly Haven (CC0: asphalt_02, painted_plaster_wall, red_brick_03, weathered_brown_planks) -> public/textures/materials.webp, four 512 px tiles. usage: bake_mats.py <folder>
import sys
import os
import cv2
import numpy as np

D = sys.argv[1] + "/"
rd = lambda n: cv2.resize(cv2.imread(D + n + "-diff.jpg"), (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32)


def flat(x, s):
    p = np.pad(x, ((128, 128), (128, 128)) + ((0, 0),) * (x.ndim - 2), mode="wrap")
    b = cv2.GaussianBlur(p, (0, 0), s)[128:-128, 128:-128]
    return x - b


def grey(n, mean, gain, s):
    g = rd(n).mean(2)
    d = flat(g, s) * gain
    return np.repeat((mean + d - d.mean())[..., None], 3, 2)


colour = lambda n, s, mean=None: (
    lambda x: flat(x, s) + (x.mean((0, 1)) if mean is None else np.array(mean, np.float32))
)(rd(n))
im = np.vstack(
    [
        np.hstack([grey("asphalt_02", 118, 1.25, 60), grey("painted_plaster_wall", 238, 1.7, 90)]),
        np.hstack([colour("red_brick_03", 60, (92, 104, 158)), colour("weathered_brown_planks", 50, (120, 150, 178))]),
    ]
)
cv2.imwrite(
    os.path.dirname(os.path.abspath(__file__)) + "/../../public/textures/materials.webp",
    np.clip(im, 0, 255).astype(np.uint8),
    [cv2.IMWRITE_WEBP_QUALITY, 84],
)
