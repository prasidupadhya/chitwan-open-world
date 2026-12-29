# Motion clips made by animators (Mesh2Motion library, CC0) moved onto the game's skeleton -> public/models/gestures.bin. usage: clips.py <folder of glb files>
import sys
import os
import json
import struct
import numpy as np

D = sys.argv[1] + "/"
O = os.path.dirname(os.path.abspath(__file__)) + "/../../public/models/gestures.bin"
FPS = 12
USE = dict(
    talk="idle-talking",
    listen="idle-listening",
    fold="idle-foldarms",
    calm="idle-subtle",
    shake="idle-shakeoff",
    nod="head-nod",
    angry="angry",
    confused="confused",
    refuse="reject",
    wave="greeting",
    clap="clapping",
    cheer="cheer-two-arms",
    cheer1="cheer-one-arms",
    sittalk="sitting-talking",
    sit="sitting-idle",
    dance="dance-simple",
    dance2="dance-arm-pump",
    pushup="pushup",
    salute="salute",
)
B = [
    ("hip", "pelvis", None),
    ("chest", "spine_03", "hip"),
    ("head", "head", "chest"),
    ("aL", "upperarm_l", "chest"),
    ("fL", "lowerarm_l", "aL"),
    ("aR", "upperarm_r", "chest"),
    ("fR", "lowerarm_r", "aR"),
    ("lL", "thigh_l", "hip"),
    ("sL", "calf_l", "lL"),
    ("lR", "thigh_r", "hip"),
    ("sR", "calf_r", "lR"),
    ("tL", "foot_l", "sL"),
    ("tR", "foot_r", "sR"),
    ("gL", "hand_l", "fL"),
    ("gR", "hand_r", "fR"),
]
TIP = dict(
    aL="lowerarm_l", fL="hand_l", aR="lowerarm_r", fR="hand_r", lL="calf_l", sL="foot_l", lR="calf_r", sR="foot_r"
)


def qm(q):
    x, y, z, w = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ]
    )


def mq(m):
    K = (
        np.array(
            [
                [m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0],
                [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0],
                [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0],
                [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]],
            ]
        )
        / 3
    )
    w, v = np.linalg.eigh(K)
    q = v[:, -1]
    return q if q[3] >= 0 else -q


def short(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v = np.cross(a, b)
    c = a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def load(f):
    b = open(D + f + ".glb", "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    J = json.loads(b[20 : 20 + n])
    assert not J.get("extensionsRequired") or J["extensionsRequired"] == ["KHR_mesh_quantization"], J[
        "extensionsRequired"
    ]
    assert all(q.get("interpolation", "LINEAR") != "CUBICSPLINE" for q in J["animations"][0]["samplers"])
    bin_ = b[28 + n :]

    def acc(i):
        a = J["accessors"][i]
        v = J["bufferViews"][a["bufferView"]]
        k = dict(SCALAR=1, VEC3=3, VEC4=4, MAT4=16)[a["type"]]
        ty, mx = {5126: ("<f4", 1), 5122: ("<i2", 32767), 5120: ("i1", 127), 5123: ("<u2", 65535)}[a["componentType"]]
        sz = np.dtype(ty).itemsize * k
        st = v.get("byteStride", sz)
        raw = np.frombuffer(bin_, "u1")[v.get("byteOffset", 0) + a.get("byteOffset", 0) :]
        ix = np.arange(a["count"])[:, None] * st + np.arange(sz)
        return np.frombuffer(raw[ix].tobytes(), ty).reshape(a["count"], k) / mx

    N = J["nodes"]
    par = {c: i for i, x in enumerate(N) for c in x.get("children", [])}
    name = {x["name"]: i for i, x in enumerate(N)}
    ch = {
        (c["target"]["node"], c["target"]["path"]): (
            acc(J["animations"][0]["samplers"][c["sampler"]]["input"])[:, 0],
            acc(J["animations"][0]["samplers"][c["sampler"]]["output"]),
        )
        for c in J["animations"][0]["channels"]
    }
    ib = acc(J["skins"][0]["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
    rest = {N[j]["name"]: np.linalg.inv(m) for j, m in zip(J["skins"][0]["joints"], ib)}
    T = max(v[0][-1] for v in ch.values())

    def world(i, t):
        x = N[i]
        r = np.array(x.get("rotation", [0, 0, 0, 1.0]))
        p = np.array(x.get("translation", [0, 0, 0.0]))
        s = np.array(x.get("scale", [1, 1, 1.0]))
        if (i, "rotation") in ch:
            k, v = ch[i, "rotation"]
            j = min(np.searchsorted(k, t, "right"), len(k) - 1)
            a = max(j - 1, 0)
            f = 0 if j == a else np.clip((t - k[a]) / (k[j] - k[a]), 0, 1)
            q = v[j] if v[a] @ v[j] >= 0 else -v[j]
            r = v[a] * (1 - f) + q * f
            r /= np.linalg.norm(r)
        if (i, "translation") in ch:
            k, v = ch[i, "translation"]
            p = np.array([np.interp(t, k, v[:, c]) for c in range(3)])
        M = np.eye(4)
        M[:3, :3] = qm(r) * s
        M[:3, 3] = p
        return world(par[i], t) @ M if i in par else M

    return name, rest, world, T


def orth(m):
    u, _, v = np.linalg.svd(m[:3, :3])
    return u @ v


H, out = {}, b""
for key, f in USE.items():
    name, rest, world, T = load(f)
    n = max(2, round(T * FPS))
    hy = rest["pelvis"][1, 3]
    fr = []
    A = {
        b: short(np.array([0, -1.0, 0]), rest[TIP[b]][:3, 3] - rest[s][:3, 3]) if b in TIP else np.eye(3)
        for b, s, _ in B
    }
    A["gL"], A["gR"] = A["fL"], A["fR"]
    up = rest["head"][1, 3] - rest["foot_l"][1, 3]
    assert up > 0.5 and rest["upperarm_l"][0, 3] > 0, (f, up)
    for i in range(n):
        W = {b: world(name[s], T * i / n) for b, s, _ in B}
        Q = {b: orth(W[b]) @ orth(rest[s]).T @ A[b] for b, s, _ in B}
        row = []
        for b, s, p in B:
            row.append(mq(Q[p].T @ Q[b] if p else Q[b]))
        fr.append(np.concatenate([np.concatenate(row), (W["hip"][:3, 3] - rest["pelvis"][:3, 3]) / hy]))
    F = np.array(fr)
    H[key] = [len(out), n, round(float(T), 3)]
    out += np.round(np.clip(F, -1, 1) * 32767).astype("<i2").tobytes()
    print(key, n, round(T, 2), "hip", np.round(F[:, -3:].mean(0), 2), "aL z-dir", np.round(F[0, 12:16], 2))
j = json.dumps(H, separators=(",", ":")).encode()
j += b" " * (-(len(j) + 4) % 4)
open(O, "wb").write(struct.pack("<I", len(j)) + j + out)
print(os.path.getsize(O))
