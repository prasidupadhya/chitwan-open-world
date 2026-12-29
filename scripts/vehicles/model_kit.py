# Shared modelling helpers (Blender 5.3 as a Python module). x = right side of the vehicle seen from behind is negative; y up; z forward, as in the game. Metres.
import bpy
import bmesh
import numpy as np
import math
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mono(xs, ys, x):  # smooth curve through points without overshoot (Fritsch-Carlson)
    xs, ys, x = map(lambda a: np.asarray(a, float), (xs, ys, x))
    h = np.diff(xs)
    d = np.diff(ys) / h
    m = np.r_[
        d[0],
        [
            0 if a * b <= 0 else 3 * (h[i] + h[i + 1]) / ((2 * h[i + 1] + h[i]) / a + (h[i + 1] + 2 * h[i]) / b)
            for i, (a, b) in enumerate(zip(d[:-1], d[1:]))
        ],
        d[-1],
    ]
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(h) - 1)
    t = (x - xs[i]) / h[i]
    t = np.clip(t, 0, 1)
    return (
        (1 + 2 * t) * (1 - t) ** 2 * ys[i]
        + t * (1 - t) ** 2 * h[i] * m[i]
        + t * t * (3 - 2 * t) * ys[i + 1]
        + t * t * (t - 1) * h[i] * m[i + 1]
    )


def obj(name, V, F):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F])
    me.validate()
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def grid(P, close=False, caps=True):  # P[i][j] points: rows along the length, columns round the section
    n, m = P.shape[:2]
    F = []
    c = m if close else m - 1
    for i in range(n - 1):
        for j in range(c):
            k = (j + 1) % m
            F.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
    if caps:
        F += [tuple(range(m)), tuple(reversed(range((n - 1) * m, n * m)))]
    return P.reshape(-1, 3), F


def mod(o, t, **k):
    m = o.modifiers.new(t, t)
    for a, v in k.items():
        setattr(m, a, v)
    return m


def bake(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me
    return o


def orient(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def cut(o, tool):
    mod(o, "BOOLEAN", operation="DIFFERENCE", object=tool, solver="EXACT")
    bake(o)
    bpy.data.objects.remove(tool)
    return o


def cylx(x0, x1, y, z, r, n=36):
    a = np.arange(n) / n * 2 * np.pi
    P = np.array([[(x, y + math.sin(t) * r, z + math.cos(t) * r) for t in a] for x in (x0, x1)])
    return orient(obj("c", *grid(P, True)))


def box(w, h, d, x=0, y=0, z=0, bev=0.01, seg=2, rx=0, ry=0, rz=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    me = bpy.data.meshes.new("b")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("b", me)
    bpy.context.collection.objects.link(o)
    bev and mod(o, "BEVEL", width=min(bev, min(w, h, d) * 0.48), segments=seg)
    bake(o)
    from mathutils import Euler

    o.data.transform(Euler((rx, ry, rz)).to_matrix().to_4x4())
    o.data.transform(__import__("mathutils").Matrix.Translation((x, y, z)))
    return o


def tube(pts, r, n=8, sub=4):
    P = np.array(pts, float)
    t = np.linspace(0, len(P) - 1, (len(P) - 1) * sub + 1)
    C = np.stack([mono(np.arange(len(P)), P[:, i], t) for i in range(3)], 1)
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    up = np.array([0, 1.0, 0]) if abs(T[0][1]) < 0.9 else np.array([1.0, 0, 0])
    R = []
    for c, d in zip(C, T):
        s = np.cross(d, up)
        s /= np.linalg.norm(s)
        u = np.cross(s, d)
        up = u
        R.append([c + (s * math.cos(a) + u * math.sin(a)) * r for a in np.arange(n) / n * 2 * np.pi])
    return orient(obj("t", *grid(np.array(R), True)))


def ball(rx, ry, rz, x, y, z, n=18):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=n // 2 + 1, radius=1)
    me = bpy.data.meshes.new("s")
    bm.to_mesh(me)
    bm.free()
    me.transform(__import__("mathutils").Matrix(((rx, 0, 0, x), (0, ry, 0, y), (0, 0, rz, z), (0, 0, 0, 1))))
    o = bpy.data.objects.new("s", me)
    bpy.context.collection.objects.link(o)
    return o


def tree(objs):
    bm = bmesh.new()
    [bm.from_mesh(o.data) for o in objs]
    t = BVHTree.FromBMesh(bm)
    bm.free()
    return t


def patch(T, poly, axis, start, off=0.004, n=10, thick=0):
    """a panel (light, window, seam) drawn in 2D and pressed onto the body. axis 'x': poly in (z, y), from the side; 'z': poly in (x, y), from the front or back"""
    p = np.array(poly, float)
    lo, hi = p.min(0), p.max(0)
    k = max(hi - lo) / n
    nx, ny = max(1, int(np.ceil((hi[0] - lo[0]) / k))), max(1, int(np.ceil((hi[1] - lo[1]) / k)))
    V, F, idx = [], [], {}
    from shapely.geometry import Polygon, box as sb

    S = Polygon(p).buffer(0)

    def vert(a, b):
        key = (round(a, 5), round(b, 5))
        if key in idx:
            return idx[key]
        o, d = (
            (Vector((start, b, a)), Vector((-math.copysign(1, start), 0, 0)))
            if axis == "x"
            else (Vector((a, b, start)), Vector((0, 0, -math.copysign(1, start))))
            if axis == "z"
            else (Vector((a, start, b)), Vector((0, -1, 0)))
        )
        h, nr, _, _ = T.ray_cast(o, d)
        if h is None:
            h = o + d * abs(start)
            nr = -d
        if nr.dot(d) > 0:
            nr = -nr
        q = h + (nr * 0.4 - d * 0.6).normalized() * off
        idx[key] = len(V)
        V.append(tuple(q))
        return idx[key]

    for i in range(nx):
        for j in range(ny):
            c = S.intersection(
                sb(
                    lo[0] + (hi[0] - lo[0]) * i / nx,
                    lo[1] + (hi[1] - lo[1]) * j / ny,
                    lo[0] + (hi[0] - lo[0]) * (i + 1) / nx,
                    lo[1] + (hi[1] - lo[1]) * (j + 1) / ny,
                )
            )
            for g in getattr(c, "geoms", [c]):
                if g.geom_type == "Polygon" and g.area > 1e-7:
                    f = [vert(a, b) for a, b in list(g.exterior.coords)[:-1]]
                    len(set(f)) > 2 and F.append(list(dict.fromkeys(f)))
    ax = dict(x=0, y=1, z=2)[axis]
    F = [
        f for f in F if max(V[i][ax] for i in f) - min(V[i][ax] for i in f) < max(0.12, 3 * k)
    ]  # a piece that slipped over an edge would stretch along the body
    o = obj("p", V, F)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    want = {
        "x": Vector((math.copysign(1, start), 0, 0)),
        "z": Vector((0, 0, math.copysign(1, start))),
        "y": Vector((0, 1, 0)),
    }[axis]
    for f in bm.faces:
        if f.normal.dot(want) < 0:
            f.normal_flip()
    bm.to_mesh(o.data)
    bm.free()
    return o


def strip(pts, w):
    p = np.array(pts, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    s = np.stack([-t[:, 1], t[:, 0]], 1) * w / 2
    return np.vstack([p + s, (p - s)[::-1]])


def mirror(o):
    q = o.copy()
    q.data = o.data.copy()
    bpy.context.collection.objects.link(q)
    q.data.transform(__import__("mathutils").Matrix.Scale(-1, 4, (1, 0, 0)))
    bm = bmesh.new()
    bm.from_mesh(q.data)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(q.data)
    bm.free()
    return q


def export(parts, budget=None, ground=True, sharp=38, rays=40):
    """parts {material: [objects]} -> {material: (positions, normals, shade)}; shade = how much sky each point sees, so gaps, sills and arches are softly dark"""
    allo = [o for L in parts.values() for o in L]
    T = tree(allo)
    rng = np.random.default_rng(1)
    D = rng.normal(size=(rays, 3))
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    D[:, 1] = np.abs(D[:, 1]) * 0.9 + D[:, 1] * 0.1
    out = {}
    for m, L in parts.items():
        P, N, C = [], [], []
        for o in L:
            if budget and m in budget and len(o.data.polygons) * 2 > budget[m]:
                mod(o, "TRIANGULATE")
                mod(o, "DECIMATE", ratio=budget[m] / (len(o.data.polygons) * 2))
                bake(o)
            bm = bmesh.new()
            bm.from_mesh(o.data)
            bmesh.ops.triangulate(bm, faces=bm.faces)
            bm.normal_update()
            ca = math.cos(math.radians(sharp))
            memo = {}
            for f in bm.faces:
                for l in f.loops:
                    v = l.vert
                    n = Vector((0, 0, 0))
                    for g in v.link_faces:
                        if g.normal.dot(f.normal) > ca:
                            n += g.normal * g.calc_area()
                    n = n.normalized() if n.length > 1e-9 else f.normal
                    key = (v.index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
                    if key not in memo:
                        h = 0
                        w = 0
                        o0 = v.co + n * 0.012
                        for d in D:
                            c = n.x * d[0] + n.y * d[1] + n.z * d[2]
                            if c < 0.08:
                                continue
                            w += c
                            r = T.ray_cast(o0, Vector(d), 1.1)
                            if r[0] is not None:
                                h += c * (1 - r[3] / 1.1) ** 0.6
                        gy = max(0, 1 - max(0, v.co.y) / 0.55) * max(0, 0.35 - n.y * 0.35) if ground else 0
                        memo[key] = max(0.18, 1 - (h / w if w else 0) * 0.92 - gy * 0.55)
                    P.append(v.co[:])
                    N.append(n[:])
                    C.append(memo[key])
            bm.free()
        out[m] = (np.array(P, np.float32), np.array(N, np.float32), np.array(C, np.float32))
    return out


def low(parts, full, keep):
    """the far version: strongly reduced copies of the big parts only, shaded from the nearest point of the full model"""
    from mathutils.kdtree import KDTree

    out = {}
    for m, L in parts.items():
        if m not in keep:
            continue
        bm = bmesh.new()
        [bm.from_mesh(o.data) for o in L]
        me = bpy.data.meshes.new("lo")
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new("lo", me)
        bpy.context.collection.objects.link(o)
        orient(o) if m == "paint" else 0
        mod(o, "TRIANGULATE")
        bake(o)
        n = len(o.data.polygons)
        if n > keep[m]:
            mod(o, "DECIMATE", ratio=keep[m] / n)
            bake(o)
        F = full[m]
        kd = KDTree(len(F[0]))
        [kd.insert(p, i) for i, p in enumerate(F[0])]
        kd.balance()
        P, N, C = [], [], []
        for f in o.data.polygons:
            for v in f.vertices:
                c = o.data.vertices[v].co
                n = f.normal
                near = kd.find_n(c, 6)
                b = max(near, key=lambda q: float(np.dot(F[1][q[1]], n)))
                q = Vector(F[1][b[1]].tolist())
                P.append(c[:])
                N.append((q if q.dot(n) > 0.5 else n)[:])
                C.append(F[2][b[1]])
        out[m] = (np.array(P, np.float32), np.array(N, np.float32), np.array(C, np.float32))
    return out
