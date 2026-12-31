# Officers wear long sleeves, and in a bent or raised arm the skin below them can come through the cloth. This paints the skin
# under the sleeves in the colour of the cloth, in the finished pictures: python3 scripts/people/cover_arms.py, then
# node scripts/textures/ktx2.js people/cop people/chief people/traffic
import json
import os
import struct

import cv2
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
BONES = "hip chest head aL fL aR fR lL sL lR sR tL tR gL gR".split()


def packed(name):  # the length of a list in front, the list, then the numbers
    data = open(f"{ROOT}/public/models/{name}.bin", "rb").read()
    n = struct.unpack("<I", data[:4])[0]
    return json.loads(data[4 : 4 + n]), data, 4 + n


rest = packed("people")[0]
people, data, start = packed("people-full")

for who in ["cop", "cop_f", "chief", "traffic", "traffic_f"]:
    h, at = people[who], start + people[who]["at"]

    def take(kind, wide):
        global at
        a = np.frombuffer(data, kind, h["v"] * wide, at).reshape(-1, wide)
        at += a.nbytes
        return a

    P = take("<i2", 4)[:, :3] / 32767.0
    take("i1", 4)
    uv = take("<u2", 2) / 65535.0
    bone, weight = take("u1", 4), take("u1", 4)
    F = np.frombuffer(data, "<u2", h["i"], at).reshape(-1, 3)
    file = f"{ROOT}/scripts/textures/sources/people/{who}.webp"
    A = cv2.imread(file, cv2.IMREAD_UNCHANGED)
    H, W = A.shape[:2]
    main = bone[np.arange(len(bone)), weight.argmax(1)]
    under = np.isin(main, [BONES.index("aL"), BONES.index("aR")])
    for arm, hand in (("fL", "gL"), ("fR", "gR")):
        M = np.array(rest[who]["m"][BONES.index(arm)]).reshape(4, 4)
        along = np.array(rest[who]["r"][hand]) - rest[who]["r"][arm]
        t = (P @ M[:3, :3] + M[3, :3]) @ along / (along @ along)  # 0 at the elbow, 1 at the wrist
        under |= (main == BONES.index(arm)) & (t < 0.86)
    px = (uv * [W, H]).astype(int).clip(0, [W - 1, H - 1])
    rgb = A[px[:, 1], px[:, 0], 2::-1].astype(int)
    skin = (rgb[:, 0] > rgb[:, 2] * 1.35) & (rgb[:, 0] > rgb[:, 1] * 1.12) & (rgb[:, 0] > 45)
    cloth = np.median(A[px[under & ~skin, 1], px[under & ~skin, 0]], 0)
    mask = np.zeros((H, W), np.uint8)
    for f in F[under[F].all(1) & (skin[F].sum(1) >= 2)]:
        cv2.fillConvexPoly(mask, px[f], 255)
    mask = cv2.dilate(mask, np.ones((3, 3), np.uint8))
    A[mask > 0, :3] = cloth[:3]
    cv2.imwrite(file, A, [cv2.IMWRITE_WEBP_QUALITY, 84])
    print(who, "covered", int((mask > 0).sum()), "of", W * H, "cloth", cloth[:3][::-1])
