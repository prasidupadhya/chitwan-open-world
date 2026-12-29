# Put the eight rooms that rooms.py renders onto one sheet. python3 scripts/textures/pack_rooms.py <folder with the pictures>
import cv2
import numpy as np
import os
import sys

S = sys.argv[1]
N = ["living", "bedroom", "kitchen", "puja", "student", "office", "stairs", "classroom"]
sheet = np.zeros((512, 1024, 3), np.uint8)
for i, n in enumerate(N):
    sheet[i // 4 * 256 : i // 4 * 256 + 256, i % 4 * 256 : i % 4 * 256 + 256] = cv2.resize(
        cv2.imread(os.path.join(S, n + ".png")), (256, 256), interpolation=cv2.INTER_AREA
    )
out = (
    sys.argv[2]
    if len(sys.argv) > 2
    else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/textures/rooms.webp")
)
cv2.imwrite(out, sheet, [cv2.IMWRITE_WEBP_QUALITY, 88])
