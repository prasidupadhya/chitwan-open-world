# Models what grows and lies on the ground of Chitwan and photographs it from above: nine squares of ground that repeat
# without a seam (colour and height), the leaves of the trees and the tufts of grass (cut out). pack_nature.py makes the
# pictures of the game out of them.
#   blender -b -P scripts/nature/model_nature.py -- raw/nature [name...]
import math
import os
import sys

import bpy
import numpy as np

OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1])
WANTED = sys.argv[sys.argv.index("--") + 2 :]
TAU = math.tau


def rgb(code):
    """A colour as painters write it (#rrggbb), as light."""
    c = np.array([int(code[i : i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# ---------- shapes: points, faces and how light each point is ----------
def blade(parts=5, width=0.03, bend=0.5):
    """A leaf of grass, one long, that leans over."""
    t = np.linspace(0, 1, parts + 1)
    w = width * (1 - t**1.6) + 0.002
    x, z = np.sin(t * bend) / max(bend, 0.01), t * np.cos(t * bend * 0.8)
    p = np.stack([np.stack([x, -w, z], 1), np.stack([x, w, z], 1)], 1).reshape(-1, 3)
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(parts)]
    return p, f, np.repeat(0.45 + 0.65 * t, 2)


def leaf(length=1.0, width=0.24, fold=0.25, curl=0.35, tip=1.5, rows=9):
    """A broad leaf along x with a bright rib, folded a little and hanging at its end."""
    t = np.linspace(0, 1, rows)
    w = width * np.sin(np.pi * t**0.8) ** 0.8 * (1 - t**4 * 0.5) + 0.004
    across = np.array([-1, -0.55, -0.07, 0.07, 0.55, 1])
    p, s = [], []
    for i in range(rows):
        for a in across:
            wave = 0.02 * math.sin(i * 1.9 + a * 2)
            p.append((t[i] * length, a * w[i], abs(a) * w[i] * fold - curl * t[i] ** 2 * length * 0.5 + wave))
            s.append(1.35 if abs(a) < 0.1 else 1.0 - 0.12 * (i % 2) * (1 - abs(a)))
    n = len(across)
    f = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(rows - 1) for j in range(n - 1)]
    return np.array(p), f, np.array(s)


def stone(seed, rough=0.16, flat=0.62, detail=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail, radius=1)
    o = bpy.context.object
    p = np.array([v.co for v in o.data.vertices])
    f = [tuple(q.vertices) for q in o.data.polygons]
    bpy.data.objects.remove(o)
    r = np.random.default_rng(seed)
    d = np.zeros(len(p))
    for k in range(14):
        a = r.normal(size=3) * (1.2 + k * 0.35)
        d += np.sin(p @ a + r.uniform(0, 6)) / (1 + k * 0.6)
    q = p * (1 + rough * d[:, None] * 0.4) * [1, r.uniform(0.66, 0.95), flat]
    return q, f, 1 + 0.05 * d


def stick(sides=5, parts=5, bend=0.12, thin=0.5):
    p, f = [], []
    for i in range(parts + 1):
        t = i / parts
        for s in range(sides):
            a = s / sides * TAU
            r = 1 - thin * t
            p.append((t, bend * math.sin(t * 3) + r * math.cos(a) * 0.02, r * math.sin(a) * 0.02 + bend * 0.3 * math.sin(t * 5)))
    for i in range(parts):
        for s in range(sides):
            b = (s + 1) % sides
            f.append((i * sides + s, i * sides + b, (i + 1) * sides + b, (i + 1) * sides + s))
    return np.array(p), f, np.ones(len(p))


# ---------- a picture is many copies of a few shapes ----------
class Scene:
    def __init__(self, seed):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.r = np.random.default_rng(seed)
        self.parts = []

    def add(self, shape, at, turn=None, tilt=None, roll=None, size=1.0, colour=None, wrap=0.0):
        """Copies of a shape. at: n x 3; turn: round z; tilt: round y, before the turn; roll: round x, before the tilt."""
        p, f, s = shape
        at = np.asarray(at, float)
        n = len(at)
        zero = np.zeros(n)
        turn, tilt, roll = (zero if v is None else np.broadcast_to(np.asarray(v, float), (n,)) for v in (turn, tilt, roll))
        size = np.asarray(size, float)
        size = np.broadcast_to(size[:, None] if size.ndim == 1 else size, (n, 3))
        colour = np.broadcast_to(np.asarray(colour, float), (n, 3))
        if wrap:  # what hangs over an edge comes in again on the other side
            keep = [(at, turn, tilt, roll, size, colour)]
            for a in (-wrap, 0, wrap):
                for b in (-wrap, 0, wrap):
                    if a or b:
                        q = at + [a, b, 0]
                        m = (np.abs(q[:, :2]) < wrap * 0.5 + 0.35 * wrap).all(1)
                        keep.append((q[m], turn[m], tilt[m], roll[m], size[m], colour[m]))
            at, turn, tilt, roll, size, colour = (np.concatenate(v) for v in zip(*keep))
            n = len(at)
        q = p[None] * size[:, None]
        x, y, z = q[..., 0], q[..., 1], q[..., 2]
        c, d = np.cos(roll)[:, None], np.sin(roll)[:, None]
        y, z = y * c - z * d, y * d + z * c
        c, d = np.cos(tilt)[:, None], np.sin(tilt)[:, None]
        x, z = x * c - z * d, x * d + z * c
        c, d = np.cos(turn)[:, None], np.sin(turn)[:, None]
        x, y = x * c - y * d, x * d + y * c
        q = np.stack([x, y, z], -1) + at[:, None]
        k = colour[:, None] * s[None, :, None]
        self.parts.append((q.reshape(-1, 3), np.array(f), n, len(p), k.reshape(-1, 3)))

    def floor(self, side, z, colour):
        """The ground itself: heights and colours on a square grid that repeats."""
        n = len(z)
        g = np.arange(-n // 4, n + n // 4 + 1)
        a, b = np.meshgrid(g, g)
        p = np.stack([(a / n - 0.5) * side, (b / n - 0.5) * side, z[b % n, a % n]], -1).reshape(-1, 3)
        m = len(g)
        i = (np.arange(m - 1)[:, None] * m + np.arange(m - 1)).ravel()
        f = np.stack([i, i + 1, i + m + 1, i + m], 1)
        self.parts.append((p, f, 1, len(p), colour[b % n, a % n].reshape(-1, 3)))

    def build(self, glow):
        for k, (p, f, n, m, c) in enumerate(self.parts):
            mesh = bpy.data.meshes.new("part")
            faces = (f[None] + (np.arange(n) * m)[:, None, None]).reshape(-1, f.shape[1])
            mesh.vertices.add(len(p))
            mesh.vertices.foreach_set("co", p.ravel())
            mesh.loops.add(faces.size)
            mesh.loops.foreach_set("vertex_index", faces.ravel())
            mesh.polygons.add(len(faces))
            mesh.polygons.foreach_set("loop_start", np.arange(len(faces)) * f.shape[1])
            mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
            mesh.update(calc_edges=True)
            a = mesh.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
            a.data.foreach_set("color", np.concatenate([np.clip(c, 0, 1), np.ones((len(c), 1))], 1).ravel())
            o = bpy.data.objects.new("part", mesh)
            bpy.context.collection.objects.link(o)
            mesh.materials.append(self.paint(glow))

    def paint(self, glow):
        m = bpy.data.materials.new("paint")
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        out = t.nodes.new("ShaderNodeOutputMaterial")
        col = t.nodes.new("ShaderNodeVertexColor")
        col.layer_name = "paint"
        dif = t.nodes.new("ShaderNodeBsdfDiffuse")
        t.links.new(col.outputs[0], dif.inputs[0])
        if glow:  # light shines through a leaf
            back = t.nodes.new("ShaderNodeBsdfTranslucent")
            mix = t.nodes.new("ShaderNodeMixShader")
            mix.inputs[0].default_value = glow
            t.links.new(col.outputs[0], back.inputs[0])
            t.links.new(dif.outputs[0], mix.inputs[1])
            t.links.new(back.outputs[0], mix.inputs[2])
            t.links.new(mix.outputs[0], out.inputs[0])
        else:
            t.links.new(dif.outputs[0], out.inputs[0])
        return m

    def shoot(self, name, side, pixels, glow=0.0, sun=0.0, ahead=False, height=None):
        """ahead: seen from the front (grass standing on z = 0) instead of from above. height: lowest and highest point."""
        self.build(glow)
        s = bpy.context.scene
        s.render.engine = "CYCLES"
        p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = "METAL"
        p.get_devices()
        for d in p.devices:
            d.use = d.type == "METAL"
        s.cycles.device = "GPU"
        s.cycles.samples = 96
        s.cycles.use_denoising = True
        s.cycles.max_bounces = 5
        s.render.resolution_x = s.render.resolution_y = pixels
        s.render.film_transparent = True
        s.view_settings.view_transform = "Standard"
        w = s.world = bpy.data.worlds.new("sky")
        w.use_nodes = True
        w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
        w.node_tree.nodes["Background"].inputs[1].default_value = 1.0 - 0.35 * bool(sun)
        if sun:
            light = bpy.data.lights.new("sun", "SUN")
            light.energy = sun
            light.angle = 0.6
            o = bpy.data.objects.new("sun", light)
            o.rotation_euler = (0.55, 0.25, 0) if not ahead else (0.5, 0.2, 0)
            bpy.context.collection.objects.link(o)
        cam = bpy.data.cameras.new("cam")
        cam.type = "ORTHO"
        cam.ortho_scale = side
        cam.clip_end = 100
        o = bpy.data.objects.new("cam", cam)
        o.location, o.rotation_euler = ((0, -30, side / 2), (math.pi / 2, 0, 0)) if ahead else ((0, 0, 30), (0, 0, 0))
        bpy.context.collection.objects.link(o)
        s.camera = o
        s.render.image_settings.file_format = "PNG"
        s.render.image_settings.color_mode = "RGBA"
        s.render.filepath = f"{OUT}/{name}.png"
        bpy.ops.render.render(write_still=True)
        if height:
            m = bpy.data.materials.new("height")
            m.use_nodes = True
            t = m.node_tree
            t.nodes.clear()
            geo, xyz, span = (t.nodes.new("ShaderNode" + n) for n in ("NewGeometry", "SeparateXYZ", "MapRange"))
            glow, end = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
            span.inputs[1].default_value, span.inputs[2].default_value = height
            t.links.new(geo.outputs["Position"], xyz.inputs[0])
            t.links.new(xyz.outputs[2], span.inputs[0])
            t.links.new(span.outputs[0], glow.inputs[0])
            t.links.new(glow.outputs[0], end.inputs[0])
            s.view_layers[0].material_override = m
            s.view_settings.view_transform = "Raw"
            s.cycles.samples = 16
            s.cycles.use_denoising = False
            s.render.image_settings.color_mode = "BW"
            s.render.filepath = f"{OUT}/{name}-height.png"
            bpy.ops.render.render(write_still=True)


# ---------- help for the grounds ----------
def noise(r, n, steep, low=1, high=1e9):
    """Hills that repeat, from -1 to 1. steep: how much weaker the small ones are."""
    f = np.hypot(np.fft.fftfreq(n)[:, None] * n, np.fft.fftfreq(n)[None] * n)
    k = np.where((f >= low) & (f <= high), np.maximum(f, 1) ** -steep, 0)
    h = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * k).real
    return h / np.abs(h).max()


def spread(r, side, count, z=0.0):
    return np.concatenate([r.uniform(-side / 2, side / 2, (count, 2)), np.full((count, 1), z)], 1)


def pick(r, count, colours, vary=0.22):
    c = np.array([rgb(v) for v in colours])[r.integers(0, len(colours), count)]
    return c * (1 + r.uniform(-vary, vary, (count, 1))) * (1 + r.uniform(-vary / 3, vary / 3, (count, 3)))


def tint(a, b, k):
    return rgb(a) + (rgb(b) - rgb(a)) * np.clip(k, 0, 1)[..., None]


def on(z, side, at):
    """Puts points on the ground."""
    n = len(z)
    i = ((at[:, :2] / side + 0.5) * n).astype(int) % n
    at[:, 2] += z[i[:, 1], i[:, 0]]
    return at


def grass(S, side, z, count, tall, colours, thick=0.045, clumps=0.0, lean=(0.5, 1.5)):
    r = S.r
    at = spread(r, side, count)
    if clumps:  # tufts: several leaves out of one root
        roots = spread(r, side, max(1, count // 16))
        at = roots[r.integers(0, len(roots), count)] + np.concatenate([r.normal(size=(count, 2)) * clumps, np.zeros((count, 1))], 1)
        at[:, :2] = (at[:, :2] / side + 0.5) % 1 * side - side / 2
    on(z, side, at)
    c = pick(r, count, colours)
    for k in range(4):
        m = np.arange(count) % 4 == k
        shape = blade(5, thick * r.uniform(0.7, 1.2), r.uniform(0.5, 1.7))
        S.add(shape, at[m], r.uniform(0, TAU, m.sum()), -r.uniform(*lean, m.sum()) + 0.4, None, tall * r.uniform(0.45, 1.25, m.sum()), c[m], side)


def pebbles(S, side, z, count, small, big, colours, sink=0.35, rough=0.16, power=3):
    r = S.r
    size = small + r.uniform(0, 1, count) ** power * (big - small)
    at = on(z, side, spread(r, side, count))
    at[:, 2] += size * (0.62 - sink)
    c = pick(r, count, colours)
    for k in range(6):
        m = np.arange(count) % 6 == k
        S.add(stone(k, rough, detail=2 if big < 0.04 else 3), at[m], r.uniform(0, TAU, m.sum()), r.uniform(-0.3, 0.3, m.sum()), None, size[m], c[m], side)


def twigs(S, side, z, count, long, colours=("#5a4632", "#7a6348", "#3f3226")):
    r = S.r
    at = on(z, side, spread(r, side, count, 0.012))
    S.add(stick(), at, r.uniform(0, TAU, count), r.uniform(-0.1, 0.1, count), None, long * r.uniform(0.4, 1.2, count), pick(r, count, colours), side)


# ---------- the nine grounds, in the order of terrain.js, with the metres that one picture covers ----------
def meadow():
    S, side = Scene(1), 2.29
    z = noise(S.r, 256, 1.6) * 0.03
    S.floor(side, z, tint("#4a3f2b", "#6a5a3c", noise(S.r, 256, 1.0) * 0.5 + 0.5))
    grass(S, side, z, 26000, 0.075, ["#6d8a3c", "#7f9a48", "#5a7a34", "#8b9f52", "#6b8440"], 0.05, 0.02)
    grass(S, side, z, 15000, 0.05, ["#5d7c36", "#7a9444", "#90a25a"], 0.06)
    grass(S, side, z, 2200, 0.08, ["#b7a468", "#a08d58", "#c4b57e"], 0.035)
    r = S.r  # clover
    at = on(z, side, spread(r, side, 170, 0.04))
    c = pick(r, 170, ["#5a7a38", "#678a42"])
    turn = r.uniform(0, TAU, 170)
    for k in range(3):
        S.add(leaf(1, 0.42, 0.2, 0.2), at, turn + k * TAU / 3, None, None, r.uniform(0.012, 0.02, 170), c, side)
    S.shoot("ground-0", side, 1024, 0.3, height=(-0.03, 0.09))


def tall_grass():
    S, side = Scene(2), 2.29
    z = noise(S.r, 256, 1.6) * 0.04
    S.floor(side, z, tint("#4c4029", "#6d5c3a", noise(S.r, 256, 1.0) * 0.5 + 0.5))
    grass(S, side, z, 15000, 0.2, ["#8d8c4c", "#a39a5c", "#74803e", "#b5a86c"], 0.022, 0.03)
    grass(S, side, z, 9000, 0.15, ["#c0ad74", "#a5925c", "#cdbd8a"], 0.02, lean=(1.2, 1.9))
    S.shoot("ground-1", side, 1024, 0.3, height=(-0.04, 0.2))


def soil():
    S, side = Scene(3), 4.0
    big, fine = noise(S.r, 768, 1.5), noise(S.r, 768, 0.7, 12)
    z = big * 0.05 + fine * 0.022
    S.floor(side, z, tint("#7c6348", "#a58a68", fine * 0.7 + big * 0.35 + 0.45))
    pebbles(S, side, z, 9000, 0.004, 0.022, ["#8f7554", "#a38a68", "#7c654a"], 0.3, 0.3, 2)
    pebbles(S, side, z, 700, 0.008, 0.045, ["#a89c8a", "#8c8478", "#b8a88c", "#94806a"])
    twigs(S, side, z, 90, 0.16)
    grass(S, side, z, 1500, 0.07, ["#b3a06a", "#c2b282", "#8c8a4c"], 0.03, 0.03, lean=(1.3, 1.9))
    S.shoot("ground-2", side, 1024, 0.05, height=(-0.06, 0.08))


def litter():
    S, side = Scene(4), 4.0
    r = S.r
    z = noise(r, 512, 1.5) * 0.05
    S.floor(side, z, tint("#3c2f20", "#5a4730", noise(r, 512, 0.9) * 0.5 + 0.5))
    twigs(S, side, z, 160, 0.3)
    for k in range(9):  # leaves of the sal lie over one another, the last ones still bright
        n = 520
        at = on(z, side, spread(r, side, n, 0.01 + k * 0.006))
        old = ["#66503a", "#765c40", "#574433", "#83694a"] if k < 5 else ["#94754c", "#a88c60", "#86643f", "#9a6e44", "#85804e"]
        S.add(leaf(1, r.uniform(0.2, 0.32), 0.5, r.uniform(-0.6, 0.7)), at, r.uniform(0, TAU, n), r.uniform(-0.25, 0.25, n), r.uniform(-0.5, 0.5, n), r.uniform(0.09, 0.2, n), pick(r, n, old), side)
    twigs(S, side, z + 0.05, 60, 0.35)
    grass(S, side, z, 2600, 0.12, ["#5f7a3a", "#74883f"], 0.035, 0.03)
    S.shoot("ground-3", side, 1024, 0.12, height=(-0.05, 0.13))


def cobbles():
    S, side = Scene(5), 1.89
    r = S.r
    z = noise(r, 256, 1.4) * 0.015
    S.floor(side, z, tint("#8f8268", "#b3a486", noise(r, 256, 0.6) * 0.5 + 0.5))
    at, size = np.zeros((0, 2)), np.zeros(0)
    for s in np.sort(0.012 + r.uniform(0, 1, 9000) ** 5 * 0.085)[::-1]:  # the large ones first, each in a free place
        p = r.uniform(-side / 2, side / 2, 2)
        d = np.abs(at - p)
        d = np.hypot(*np.minimum(d, side - d).T)
        if (d > (size + s) * 0.86).all():
            at, size = np.vstack([at, p]), np.append(size, s)
    n = len(at)
    c = pick(r, n, ["#a9a69c", "#8b8c89", "#c4bfb2", "#6f7374", "#a08c74", "#8d7a66", "#d3cdbf", "#7b8482"], 0.16)
    q = on(z, side, np.concatenate([at, (size * 0.25)[:, None]], 1))
    for k in range(8):
        m = np.arange(n) % 8 == k
        S.add(stone(k + 20, 0.1, 0.6), q[m], r.uniform(0, TAU, m.sum()), r.uniform(-0.2, 0.2, m.sum()), None, size[m] * 1.1, c[m], side)
    S.shoot("ground-4", side, 1024, 0, height=(-0.01, 0.08))


def sand():
    S, side = Scene(6), 4.0
    r, n = S.r, 768
    x, y = np.meshgrid(np.arange(n) / n, np.arange(n) / n)
    bend = noise(r, n, 2.0, 1, 6)
    wave = np.sin((y * 26 + bend * 2.2 + 0.4 * np.sin(x * TAU * 2)) * TAU)
    patch = np.clip(noise(r, n, 2.0, 1, 5) * 1.6 + 0.6, 0, 1)
    z = (wave * 0.5 + 0.5) ** 1.5 * 0.022 * patch + noise(r, n, 0.4, 40) * 0.006 + bend * 0.03
    S.floor(side, z, tint("#a39579", "#cfc2a4", wave * 0.18 * patch + noise(r, n, 0.3, 30) * 0.4 + noise(r, n, 1.4) * 0.35 + 0.5))
    pebbles(S, side, z, 700, 0.004, 0.022, ["#b8ad98", "#8c8477", "#d6ccb8", "#a08c70"], power=5)
    twigs(S, side, z, 22, 0.14, ("#8a765c", "#a59272"))
    S.shoot("ground-5", side, 1024, 0, height=(-0.03, 0.05))


def stubble():
    S, side = Scene(7), 4.0
    r = S.r
    z = noise(r, 512, 1.3) * 0.03
    S.floor(side, z, tint("#5d4b35", "#7d6747", noise(r, 512, 0.8) * 0.5 + 0.5))
    a, b = np.meshgrid((np.arange(20) + 0.5) / 20, (np.arange(20) + 0.5) / 20)  # a hill of rice every 20 cm
    hills = np.stack([a.ravel(), b.ravel(), np.zeros(400)], 1) * [side, side, 1] - [side / 2, side / 2, 0]
    hills[:, :2] += r.normal(size=(400, 2)) * 0.012
    n = 400 * 22
    at = on(z, side, np.repeat(hills, 22, 0) + np.concatenate([r.normal(size=(n, 2)) * 0.017, np.zeros((n, 1))], 1))
    S.add(stick(4, 2, 0.02, 0.1), at, r.uniform(0, TAU, n), r.uniform(1.1, 1.8, n), None, np.stack([r.uniform(0.06, 0.13, n)] + [np.full(n, 0.16)] * 2, 1), pick(r, n, ["#cdb67c", "#b89f66", "#dcc892"]), side)
    grass(S, side, z + 0.012, 15000, 0.19, ["#d3be88", "#bda670", "#e2d3a4", "#a8935e"], 0.02, lean=(1.5, 1.95))
    grass(S, side, z, 2600, 0.06, ["#7f8e44", "#92994e"], 0.05, 0.02)
    S.shoot("ground-6", side, 1024, 0.15, height=(-0.03, 0.12))


def crop():
    S, side = Scene(8), 4.0
    r = S.r
    z = noise(r, 512, 1.4) * 0.02
    S.floor(side, z, tint("#57462f", "#75603f", noise(r, 512, 0.8) * 0.5 + 0.5))
    n = 52000
    at = spread(r, side, n)
    rows = side / 24  # sown in rows
    at[:, 1] = np.round(at[:, 1] / rows) * rows + r.normal(size=n) * rows * 0.2
    on(z, side, at)
    c = pick(r, n, ["#5f8f38", "#73a044", "#4f7f30", "#86ab54"])
    for k in range(4):
        m = np.arange(n) % 4 == k
        S.add(blade(5, 0.035, 0.6 + 0.35 * k), at[m], r.uniform(0, TAU, m.sum()), -r.uniform(0.1, 1.1, m.sum()) + 0.4, None, r.uniform(0.07, 0.17, m.sum()), c[m], side)
    S.shoot("ground-7", side, 1024, 0.35, height=(-0.02, 0.17))


def slope():
    S, side = Scene(9), 8.0
    r, n = S.r, 1024
    big, mid = noise(r, n, 1.7), noise(r, n, 1.2, 5)
    ridge = 1 - np.abs(noise(r, n, 1.25, 3)) * 2.4
    step = np.round((big * 3 + mid * 0.6) * 3) / 9  # layers of rock break off in steps
    z = step * 0.45 + ridge * 0.16 + mid * 0.12 + noise(r, n, 0.6, 30) * 0.03
    S.floor(side, z, tint("#5d564a", "#a1978a", ridge * 0.35 + mid * 0.7 + 0.4) * (1 + 0.25 * noise(r, n, 0.5, 20))[..., None])
    pebbles(S, side, z, 2600, 0.01, 0.09, ["#7d7568", "#69625a", "#8b8376"], 0.25, 0.6)
    pebbles(S, side, z, 90, 0.1, 0.32, ["#756d60", "#837b6e", "#69625a"], 0.4, 0.7)
    grass(S, side, z, 16000, 0.2, ["#77853f", "#8f9350", "#667636"], 0.03, 0.06)
    S.shoot("ground-8", side, 1024, 0.1, height=(-0.6, 0.6))


# ---------- leaves: a branch seen from its side fills a square of 2 x 2 ----------
def bough(S, sprigs, leaves, shape, size, colours, open_=0.8, hang=0.0, bark="#5b4a35", flowers=0):
    """Sprigs all over an uneven round, most of them pointing outwards, with leaves on both sides of each."""
    r = S.r
    a = np.arange(sprigs) * 2.399 + r.uniform(-0.4, 0.4, sprigs)
    edge = 0.78 + 0.1 * np.sin(a * 3 + 1) + 0.08 * np.sin(a * 5 + 4)
    far = np.sqrt((np.arange(sprigs) + 0.5) / sprigs) * edge
    start = np.stack([np.cos(a) * far, np.sin(a) * far - hang * far * 0.2, r.uniform(-0.35, 0.35, sprigs) + 0.3 * (1 - far)], 1)
    way, long = a + r.normal(size=sprigs) * 0.8, size * r.uniform(1.0, 1.9, sprigs)
    start -= np.stack([np.cos(way), np.sin(way), 0 * way], 1) * long[:, None] * 0.6
    S.add(stick(5, 4, 0.03, 0.7), start, way, None, None, np.stack([long, np.full(sprigs, 0.45), np.full(sprigs, 0.45)], 1), rgb(bark))
    for i in range(7):  # the branches they grow on
        b = i * TAU / 7 + r.uniform(-0.3, 0.3)
        S.add(stick(6, 5, 0.06, 0.8), [[0, 0, -0.3]], b, None, None, np.array([[0.7, 0.9, 0.9]]), rgb(bark))
    t = np.tile(np.linspace(0.2, 1, leaves), sprigs)
    k = np.repeat(np.arange(sprigs), leaves)
    n = len(k)
    side = np.where(np.arange(n) % 2, 1, -1)
    at = start[k] + np.stack([np.cos(way[k]), np.sin(way[k]), 0 * t], 1) * (long[k] * t)[:, None]
    turn = way[k] + side * open_ * r.uniform(0.6, 1.3, n) * (1.15 - 0.8 * t)
    c = pick(r, n, colours, 0.2) * (0.62 + 0.45 * np.clip(start[k, 2:] + 0.5, 0, 1))
    for q in range(3):
        m = np.arange(n) % 3 == q
        S.add(shape(q), at[m], turn[m], r.uniform(-0.6, 0.5, n)[m], r.uniform(-0.8, 0.8, n)[m], size * r.uniform(0.7, 1.15, n)[m], c[m])
    for _ in range(flowers):
        p = r.uniform(-0.62, 0.62, 3) * [1, 1, 0] + [0, 0, 0.7]
        S.add(leaf(1, 0.34, 0.9, -1.2), np.repeat(p[None], 5, 0), np.arange(5) * TAU / 5 + r.uniform(0, 6), -0.5, None, 0.12, pick(r, 5, ["#a83420", "#b8452c"], 0.12))


def leaves_broad():
    S = Scene(31)
    bough(S, 105, 9, lambda k: leaf(1, 0.2 + 0.03 * k, 0.35, 0.3 + 0.25 * k), 0.15, ["#567a34", "#6a8c40", "#4a6c2e", "#7f9a4c"])
    S.shoot("leaf-0", 2, 512, 0.3, 1.6)


def leaves_sal():
    S = Scene(32)
    bough(S, 72, 7, lambda k: leaf(1, 0.27 + 0.03 * k, 0.3, 0.3 + 0.2 * k), 0.2, ["#5f8238", "#769645", "#4f7230", "#8fa455"])
    S.shoot("leaf-1", 2, 512, 0.3, 1.6)


def leaves_khair():
    S = Scene(33)
    p, f, s, at0 = [], [], [], 0
    for i in range(11):  # one feather: small leaves in pairs
        for side in (-1, 1):
            q, g, h = leaf(1, 0.13, 0.2, 0.1, rows=5)
            t = 0.08 + i / 11.5
            q = q * 0.25 * (1 - 0.5 * abs(t - 0.45))
            a = side * 1.15
            q = np.stack([q[:, 0] * math.cos(a) - q[:, 1] * math.sin(a) + t, q[:, 0] * math.sin(a) + q[:, 1] * math.cos(a), q[:, 2]], 1)
            p.append(q), s.append(h)
            f += [tuple(v + at0 for v in w) for w in g]
            at0 += len(q)
    feather = (np.concatenate(p), f, np.concatenate(s))
    bough(S, 60, 6, lambda k: feather, 0.24, ["#74903f", "#87a04c", "#637f36"], 1.0)
    S.shoot("leaf-2", 2, 512, 0.35, 1.6)


def leaves_kapok():
    S = Scene(34)
    p, f, s = [], [], []
    q, g, h = leaf(1, 0.17, 0.3, 0.4)
    for i in range(5):  # a hand of five leaves
        a = (i - 2) * 0.62
        k = 1 - 0.12 * abs(i - 2)
        p.append(np.stack([(q[:, 0] * math.cos(a) - q[:, 1] * math.sin(a)) * k, (q[:, 0] * math.sin(a) + q[:, 1] * math.cos(a)) * k, q[:, 2]], 1))
        f += [tuple(v + i * len(q) for v in w) for w in g]
        s.append(h)
    hand = (np.concatenate(p), f, np.concatenate(s))
    bough(S, 52, 5, lambda k: hand, 0.21, ["#6f8a3e", "#86994c", "#5d7834"], 1.0, bark="#7a6a56", flowers=5)
    S.shoot("leaf-3", 2, 512, 0.3, 1.6)


def leaf_palm():
    S = Scene(35)
    r = S.r
    n = 74
    t = np.linspace(0.03, 0.99, n)
    for side in (-1, 1):
        long = 0.82 * np.sin(np.minimum(1, t * 1.35 + 0.16) * 1.57) * (1 - t**4 * 0.7)
        at = np.stack([t * 1.96 - 0.98, np.zeros(n), np.zeros(n)], 1)
        turn = side * (1.15 - t * 0.45) + r.normal(size=n) * 0.05
        S.add(leaf(1, 0.034, 0.9, 0.35, rows=8), at, turn, r.uniform(-0.2, 0.25, n), None, long, pick(r, n, ["#5f7f38", "#73924a", "#4f6e30", "#8a9a52"]))
    S.add(stick(6, 6, 0.0, 0.7), [[-1, 0, 0.02]], size=np.array([[1.97, 1.2, 1.2]]), colour=rgb("#99924f"))
    S.shoot("leaf-4", 2, 512, 0.25, 1.6)


def leaf_banana():
    S = Scene(36)
    r = S.r
    n = 46
    t = np.linspace(0, 1, n)
    for side in (-1, 1):  # the wind tears the leaf into strips
        torn = np.repeat(r.uniform(-0.12, 0.12, 10), 5)[:n]
        half = 0.62 * np.sin(np.pi * (0.06 + t * 0.9)) ** 0.55
        at = np.stack([t * 1.9 - 0.98, np.zeros(n), np.zeros(n)], 1)
        c = pick(r, n, ["#6f9a3c", "#7fa748", "#648f36"], 0.1)
        S.add(leaf(1, 0.1, 0.1, 0.5, rows=9), at, side * (1.22 - 0.25 * t) + torn, torn * 1.5, None, np.stack([half * 1.05, np.full(n, 0.42), half], 1), c)
    S.add(stick(8, 6, 0.0, 0.6), [[-1, 0, 0.02]], size=np.array([[1.97, 1.6, 1.6]]), colour=rgb("#b5bd72"))
    S.shoot("leaf-5", 2, 512, 0.35, 1.6)


def leaves_bamboo():
    S = Scene(37)
    bough(S, 80, 8, lambda k: leaf(1, 0.085 + 0.01 * k, 0.4, 0.4 + 0.3 * k), 0.26, ["#7f9a48", "#92ab58", "#6c883c", "#a8b068"], 0.55, 0.6, "#8a8a4c")
    S.shoot("leaf-6", 2, 512, 0.35, 1.6)


# ---------- grass standing up: grey, the game gives the green; flowers and plumes keep their own colour ----------
GREY = ["#b4b4b4", "#d0d0d0", "#9c9c9c", "#e2e2e2"]


def stand(S, count, tall, thick, lean=0.42, wide=0.72, colours=GREY):
    r = S.r
    root = r.normal(size=(count, 2)) * [wide * 0.36, 0.2]
    root[:, 0] = np.clip(root[:, 0], -0.78, 0.78)
    at = np.concatenate([root, np.zeros((count, 1))], 1)
    c = pick(r, count, colours, 0.1).mean(1, keepdims=True) * np.ones(3)
    out = np.arctan2(root[:, 1], root[:, 0]) + r.normal(size=count) * 1.1
    for k in range(5):
        m = np.arange(count) % 5 == k
        S.add(blade(8, thick * r.uniform(0.7, 1.25), 0.35 + 0.28 * k), at[m], out[m], -r.uniform(-0.1, lean, m.sum()), None, tall * r.uniform(0.45, 1.0, m.sum()), c[m])


def tuft():
    S = Scene(41)
    stand(S, 230, 1.8, 0.016, 0.24)
    S.shoot("grass-0", 2, 512, 0.35, 1.4, ahead=True)


def kans():
    S = Scene(42)
    stand(S, 190, 1.55, 0.013, 0.24)
    r = S.r
    for i in range(11):  # silver plumes
        x, lean, tall = r.uniform(-0.62, 0.62), r.uniform(-0.16, 0.16), r.uniform(1.55, 1.92)
        S.add(stick(5, 4, 0.0, 0.6), [[x, 0, 0]], None, -(math.pi / 2 + lean) + math.pi, None, np.array([[tall, 0.5, 0.5]]), rgb("#b8b8b8"))
        n = 1500
        t = r.uniform(0, 1, n)
        s = tall * (0.66 + 0.36 * t)
        at = np.stack([x - np.sin(lean) * s, r.normal(size=n) * 0.012, np.cos(lean) * s], 1)
        S.add(blade(3, 0.045, 0.9), at, r.uniform(0, TAU, n), -r.uniform(0.1, 0.5, n), None, (0.1 * (1 - t) + 0.05) * r.uniform(0.6, 1.1, n), pick(r, n, ["#fbf3e2", "#f6ead2", "#fffaf0"], 0.03))
    S.shoot("grass-1", 2, 512, 0.4, 1.4, ahead=True)


def mustard():
    S = Scene(43)
    r = S.r
    for i in range(34):
        x, y, lean, tall = r.uniform(-0.78, 0.78), r.uniform(-0.3, 0.3), r.uniform(-0.16, 0.16), r.uniform(1.05, 1.75)
        S.add(stick(5, 4, 0.01, 0.6), [[x, y, 0]], None, math.pi / 2 + lean, None, np.array([[tall, 0.45, 0.45]]), rgb("#7f9a50"))
        n = 16
        t = r.uniform(0.05, 0.75, n)
        at = np.stack([x - np.sin(lean) * tall * t, np.full(n, y), tall * t], 1)
        S.add(leaf(1, 0.24, 0.3, 0.7), at, r.uniform(0, TAU, n), r.uniform(0.1, 0.7, n), None, r.uniform(0.16, 0.32, n) * (1.2 - t), pick(r, n, ["#6b8c42", "#80a054", "#5a7a36"]))
        n = 85  # flowers with four petals round the top
        a, h = r.uniform(0, TAU, n), r.uniform(0, 1, n)
        w = 0.15 * (1 - h * 0.7) * r.uniform(0.3, 1, n)
        c = pick(r, n, ["#ffe640", "#fff05a", "#f7d728"], 0.05)
        at = np.stack([x - np.sin(lean) * tall + np.cos(a) * w, y + np.sin(a) * w, tall * 0.84 + h * 0.26], 1)
        for k in range(4):
            S.add(leaf(1, 0.45, 0.2, 0.1, rows=5), at, a + k * TAU / 4, r.uniform(-0.9, 0.9, n), None, 0.042, c)
    S.shoot("grass-2", 2, 512, 0.45, 1.6, ahead=True)


def fern():
    S = Scene(44)
    r = S.r
    for i in range(19):
        a = i * 2.399
        lean, long, n = r.uniform(0.12, 0.75), r.uniform(1.2, 1.9), 40
        t = np.linspace(0.1, 1, n)
        arc = lean * 0.5 + t * lean * 1.5  # rises, then bows over
        d = np.stack([np.sin(arc), np.cos(arc)], 1) * long / n
        out, up = np.cumsum(d, 0).T
        at = np.stack([np.cos(a) * out, np.sin(a) * out, up], 1)
        c = pick(r, n, ["#c0c0c0", "#dadada", "#a8a8a8"], 0.06).mean(1, keepdims=True) * np.ones(3) * (0.6 + 0.4 * t[:, None])
        for side in (-1, 1):
            S.add(leaf(1, 0.12, 0.2, 0.3, rows=6), at, a + side * 1.2, 0.35 - arc * 0.6, None, 0.3 * np.sin(np.pi * (0.12 + 0.86 * t)) ** 0.8 + 0.02, c)
    S.shoot("grass-3", 2, 512, 0.45, 1.6, ahead=True)


ALL = [meadow, tall_grass, soil, litter, cobbles, sand, stubble, crop, slope]
ALL += [leaves_broad, leaves_sal, leaves_khair, leaves_kapok, leaf_palm, leaf_banana, leaves_bamboo, tuft, kans, mustard, fern]
for make in ALL:
    if not WANTED or make.__name__ in WANTED:
        make()
        print("made", make.__name__, flush=True)
