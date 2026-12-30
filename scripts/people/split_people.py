# The people come in two files: people.bin holds what the start needs (everybody's light mesh, the two players in full), people-full.bin the full meshes of all others. Run by build_people.py.
import json
import os
import struct
import sys

F = os.path.dirname(os.path.abspath(__file__)) + "/../../public/models/"
FIRST = ["s_red", "r_fleece"]


def split(h, d):
    ends = sorted([v["at"] for v in h.values()] + [len(d)])
    H, a, G, b = {}, b"", {}, b""
    for k, v in h.items():
        q = d[v["at"] : ends[ends.index(v["at"]) + 1]]
        n = v["far"]["at"]
        near, far = q[:n], q[n:]
        m = {x: y for x, y in v.items() if x not in ("at", "far")}
        if k in FIRST:
            m["at"] = len(a)
            a += near
        else:
            G[k] = {"v": v["v"], "i": v["i"], "at": len(b)}
            b += near
        m["far"] = {"v": v["far"]["v"], "i": v["far"]["i"], "o": len(a)}
        a += far
        H[k] = m
    for n, x, y in (("people.bin", H, a), ("people-full.bin", G, b)):
        j = json.dumps(x, separators=(",", ":")).encode()
        j += b" " * (-(len(j) + 4) % 4)
        open(F + n, "wb").write(struct.pack("<I", len(j)) + j + y)
        print(n, round((len(j) + len(y)) / 1e6, 2), "MB")


if __name__ == "__main__":
    b = open(F + "people.bin", "rb").read()
    n = struct.unpack("<I", b[:4])[0]
    h = json.loads(b[4 : 4 + n])
    if any("at" not in v for v in h.values()):
        sys.exit("already split")
    split(h, b[4 + n :])
