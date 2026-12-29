# raw/blend/*.npz (from scripts/vehicles/model_vehicles.py) -> public/models/vehicles.bin: shared points, 16-bit positions, 8-bit normals and shade
import glob
import json
import os
import struct
import numpy as np

R = os.path.dirname(os.path.abspath(__file__)) + "/../../"
H, B, tri = {}, b"", {}
for f in sorted(glob.glob(R + "raw/blend/*.npz")):
    k = os.path.basename(f)[:-4]
    Z = np.load(f)
    H[k] = {}
    tri[k] = 0
    for m in sorted({n[:-2] for n in Z.files}):
        p, n, c = (Z[f"{m}_{q}"] for q in "pnc")
        s = float(np.abs(p).max())
        q = np.concatenate(
            [
                np.round(p / s * 32767).astype(np.int16),
                np.round(n * 126).astype(np.int16),
                np.round(c * 63).astype(np.int16)[:, None],
            ],
            1,
        )
        u, ix = np.unique(q, axis=0, return_inverse=True)
        ix = ix.reshape(-1)
        t = ix.reshape(-1, 3)
        ix = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])].reshape(-1)
        assert len(u) < 65536
        tri[k] += len(ix) // 3
        H[k][m] = [round(s, 5), len(B), len(u), len(ix)]
        B += (
            u[:, :3].astype("<i2").tobytes()
            + ix.astype("<u2").tobytes()
            + np.concatenate([u[:, 3:6], u[:, 6:7] * 4], 1)
            .astype(np.int8 if False else np.int16)
            .astype(np.uint8)
            .tobytes()
        )
        B += b"\0" * (-len(B) % 4)
j = json.dumps(H, separators=(",", ":")).encode()
j += b" " * (-(len(j) + 4) % 4)
open(R + "public/models/vehicles.bin", "wb").write(struct.pack("<I", len(j)) + j + B)
print(tri, round((len(B) + len(j)) / 1e6, 2), "MB")
