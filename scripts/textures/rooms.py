"""Eight rooms of a Nepali town, modelled and lit here, photographed from the street so that the wall shader can look into them (scene.js, "deep").
The picture is the inside of a box: the wall opposite in the middle, the sides around it. A point (x,y,z) of the box, each 0..1, lies at ((x,y)*2-1)/(1+0.6z). Run: python3 scripts/textures/rooms.py [outdir]   (needs: pip install bpy)"""

import bpy
import math
import sys
import random
from mathutils import Vector

W, H, D = 3.3, 3.0, 4.0
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/rooms"
R = random.Random(5)


def mat(c, rough=0.7, metal=0, em=0):
    m = bpy.data.materials.new("m")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    c = tuple(((v / 255) / 12.92 if v <= 10 else ((v / 255 + 0.055) / 1.055) ** 2.4) for v in c) + (1,)
    b.inputs["Base Color"].default_value = c
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if em:
        b.inputs["Emission Color"].default_value = c
        b.inputs["Emission Strength"].default_value = em
    return m


def hexa(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def box(x, y, z, w, d, h, c, rough=0.7, metal=0, bev=0.012, rz=0, em=0):  # centre x, y into the room, z bottom
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h / 2), rotation=(0, 0, rz))
    o = bpy.context.object
    o.scale = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat(hexa(c), rough, metal, em))
    if bev:
        b = o.modifiers.new("b", "BEVEL")
        b.width = min(bev, w * 0.3, d * 0.3, h * 0.3)
        b.segments = 3
    return o


def cyl(x, y, z, r, h, c, rough=0.5, metal=0, r2=None, rot=(0, 0, 0), em=0):
    bpy.ops.mesh.primitive_cone_add(
        radius1=r, radius2=r if r2 is None else r2, depth=h, vertices=28, location=(x, y, z + h / 2), rotation=rot
    )
    o = bpy.context.object
    o.data.materials.append(mat(hexa(c), rough, metal, em))
    bpy.ops.object.shade_smooth_by_angle(angle=0.6)
    return o


def ball(x, y, z, r, c, s=(1, 1, 1), rough=0.6):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z), segments=20, ring_count=12)
    o = bpy.context.object
    o.scale = s
    o.data.materials.append(mat(hexa(c), rough))
    bpy.ops.object.shade_smooth()
    return o


def frame(x, z, w, h, c, wall=0, y=D - 0.03):  # picture on the wall opposite, or on a side wall (wall -1, 1)
    if wall == 0:
        box(x, y, z, w + 0.06, 0.03, h + 0.06, "#3a2718")
        box(x, y - 0.02, z + 0.03, w, 0.01, h, c, bev=0)
    else:
        X = wall * (W / 2 - 0.02)
        box(X, x, z, 0.03, w + 0.06, h + 0.06, "#3a2718")
        box(X - wall * 0.02, x, z + 0.03, 0.01, w, h, c, bev=0)


def person_calendar(x, z):
    frame(x, z, 0.42, 0.62, "#e9e2cf")
    box(x, D - 0.06, z + 0.33, 0.4, 0.01, 0.3, "#c8472f", bev=0)
    [
        box(x - 0.15 + i % 6 * 0.06, D - 0.06, z + 0.06 + i // 6 * 0.055, 0.03, 0.01, 0.025, "#333333", bev=0)
        for i in range(24)
    ]


def books(x, y, z, n, along="x"):
    p = 0
    for i in range(n):
        w = 0.025 + R.random() * 0.03
        h = 0.18 + R.random() * 0.09
        c = R.choice(["#9c2f2a", "#2f5d8a", "#d6b254", "#3f7a4f", "#6b4a86", "#e4ddcb", "#b5622e", "#28323a"])
        (
            box(x + p + w / 2, y, z, w * 0.94, 0.17, h, c, bev=0.002)
            if along == "x"
            else box(x, y + p + w / 2, z, 0.17, w * 0.94, h, c, bev=0.002)
        )
        p += w


def fan():
    cyl(0, 2, H - 0.35, 0.012, 0.35, "#dddddd")
    cyl(0, 2, H - 0.42, 0.1, 0.1, "#efe9dc")
    [
        box(math.cos(a) * 0.4, 2 + math.sin(a) * 0.4, H - 0.38, 0.62, 0.13, 0.012, "#e8e0cf", rz=a)
        for a in (0.3, 2.394, 4.488)
    ]


def shell(wall, side, floor, tile=None):
    for x in (-1, 1):
        box(x * (W / 2 + 0.05), D / 2, 0, 0.1, D + 0.2, H, side, bev=0)
    box(0, D + 0.05, 0, W + 0.4, 0.1, H, wall, bev=0)
    box(0, D / 2, -0.1, W + 0.4, D + 0.2, 0.1, floor, 0.45, bev=0)
    box(0, D / 2, H, W + 0.4, D + 0.2, 0.1, "#f1eee6", bev=0)
    box(0, D - 0.01, 0, W, 0.025, 0.1, "#6d5643", bev=0)
    if tile:
        [box(0, 0.5 * i, 0.0005, W, 0.006, 0.001, tile, bev=0) for i in range(1, 8)]
        [box(-W / 2 + 0.5 * i, D / 2, 0.0005, 0.006, D, 0.001, tile, bev=0) for i in range(1, 7)]


def sofa(y, c, c2):
    box(0, y, 0.12, 2.1, 0.85, 0.3, c, 0.95, bev=0.05)
    box(0, y + 0.36, 0.4, 2.1, 0.2, 0.5, c, 0.95, bev=0.07)
    [box(s * 1.05, y, 0.12, 0.2, 0.85, 0.55, c, 0.95, bev=0.06) for s in (-1, 1)]
    [box(-0.62 + i * 0.62, y - 0.03, 0.42, 0.58, 0.6, 0.13, c, 0.95, bev=0.05) for i in range(3)]
    [box(s * 0.7, y + 0.16, 0.52, 0.36, 0.14, 0.34, c2, 0.95, bev=0.06) for s in (-1, 1)]


def living():
    shell("#cfe0d4", "#e6e2d2", "#a89a86", "#8b7f6e")
    sofa(3.45, "#7c2f33", "#d9b24c")
    box(0, 2.2, 0.38, 1.1, 0.55, 0.05, "#5b3a22")
    [box(a * 0.5, 2.2 + b * 0.23, 0, 0.05, 0.05, 0.38, "#5b3a22") for a in (-1, 1) for b in (-1, 1)]
    cyl(0.2, 2.2, 0.43, 0.035, 0.09, "#e8e8e8", 0.2)
    cyl(-0.15, 2.25, 0.43, 0.08, 0.16, "#b6522f")
    box(-1.4, 1.7, 0, 0.42, 1.3, 0.5, "#6b4427")
    box(-1.42, 1.7, 0.55, 0.05, 1.0, 0.6, "#101214", 0.15)
    box(-1.392, 1.7, 0.58, 0.004, 0.94, 0.54, "#3b6f9c", 0.2, em=0.8)
    frame(-0.6, 1.55, 0.7, 0.5, "#e0a050")
    frame(0.5, 1.6, 0.45, 0.6, "#5a83a8")
    box(0, 2.1, 0.002, 1.9, 1.5, 0.012, "#8d3b2f", 1)
    box(0, 2.1, 0.004, 1.6, 1.2, 0.014, "#d3b07a", 1)
    fan()


def bedroom():
    shell("#d9c7dd", "#efe6d8", "#9d8f7d")
    box(-0.45, 2.9, 0.1, 1.9, 2.0, 0.3, "#6b3f22")
    box(-0.45, 2.9, 0.4, 1.84, 1.94, 0.18, "#ece7dc", 0.95, bev=0.06)
    box(-0.45, 2.45, 0.56, 1.9, 1.15, 0.06, "#2f6f8f", 0.95, bev=0.03)
    box(-0.45, 3.9, 0.1, 1.95, 0.08, 1.0, "#5a341c")
    [box(-0.45 + s * 0.45, 3.6, 0.58, 0.62, 0.36, 0.13, "#f3d9c9", 0.95, bev=0.06) for s in (-1, 1)]
    box(1.2, 3.55, 0, 0.85, 0.6, 1.95, "#7f8b93", 0.35, 0.6)
    box(1.2, 3.24, 0.1, 0.01, 0.01, 1.75, "#3c4348")
    box(1.02, 3.235, 0.7, 0.34, 0.01, 0.85, "#b9c6cc", 0.05, 1)
    box(1.3, 1.5, 0, 0.5, 0.42, 0.72, "#6b4427")
    cyl(1.3, 1.5, 0.72, 0.06, 0.22, "#e2c087")
    cyl(1.3, 1.5, 0.92, 0.1, 0.16, "#fff0cf", em=1.2, r2=0.06)
    person_calendar(-0.5, 1.6)
    fan()
    [
        box(1.55, 0.8 + i * 0.16, 1.3, 0.06, 0.13, 0.75, c, 0.95, bev=0.03)
        for i, c in enumerate(["#c23f3f", "#e5e0d5", "#3f6f4f", "#3b4d7a"])
    ]


def kitchen():
    shell("#e9dcb0", "#e4ead9", "#8f8a80", "#77726a")
    box(0, 3.65, 0, W - 0.1, 0.62, 0.82, "#b98b5e")
    box(0, 3.64, 0.82, W - 0.05, 0.68, 0.05, "#2d2f31", 0.2)
    [box(-1.2 + i * 0.8, 3.32, 0.12, 0.72, 0.02, 0.62, "#a77a4d") for i in range(4)]
    box(-0.5, 3.6, 0.87, 0.72, 0.4, 0.08, "#c9ccce", 0.25, 0.9)
    [cyl(-0.5 + s * 0.18, 3.6, 0.95, 0.075, 0.03, "#1a1a1a") for s in (-1, 1)]
    cyl(-0.68, 3.6, 0.98, 0.13, 0.17, "#c6cacc", 0.22, 0.95)
    cyl(-0.32, 3.6, 0.98, 0.12, 0.1, "#2a2a2a", 0.5, 0.3)
    cyl(1.2, 2.9, 0, 0.16, 0.52, "#c62b24", 0.4)
    cyl(1.2, 2.9, 0.52, 0.16, 0.07, "#c62b24", 0.4, 0, 0.07)
    cyl(1.2, 2.9, 0.58, 0.05, 0.07, "#444444")
    box(0.2, 3.85, 1.6, 2.4, 0.26, 0.03, "#6b4427")
    box(0.2, 3.85, 2.0, 2.4, 0.26, 0.03, "#6b4427")
    [
        cyl(
            -0.85 + i * 0.21,
            3.85,
            1.63,
            0.075,
            0.12 + (i % 3) * 0.05,
            ["#c9cdd0", "#c98f3d", "#d94f3a", "#c9cdd0"][i % 4],
            0.25,
            0.7 if i % 4 != 2 else 0,
        )
        for i in range(11)
    ]
    [cyl(-0.85 + i * 0.19, 3.9, 2.03, 0.09, 0.015, "#d4d8da", 0.2, 0.95, rot=(1.45, 0, 0)) for i in range(12)]
    box(-1.35, 1.9, 0, 0.6, 0.62, 1.55, "#dfe5e8", 0.3)
    box(-1.04, 1.9, 0.95, 0.01, 0.03, 0.35, "#8a9093")
    cyl(0.95, 3.6, 0.87, 0.17, 0.22, "#c98f3d", 0.3, 0.8)
    [ball(0.35 + i * 0.1, 3.6, 0.93, 0.05, c) for i, c in enumerate(["#d9402e", "#d9402e", "#7f9f3a", "#e2c24a"])]


def puja():
    shell("#f0c987", "#f2e3c4", "#8c6f52")
    box(0, 3.72, 0, 1.3, 0.5, 0.72, "#7a3d1c")
    box(0, 3.78, 0.72, 1.0, 0.36, 0.06, "#c62b24")
    box(0, 3.92, 0.78, 0.95, 0.05, 0.95, "#8a4a22")
    frame(-0.24, 0.95, 0.34, 0.46, "#e0a050", y=3.88)
    frame(0.24, 0.95, 0.34, 0.46, "#7a9ac0", y=3.88)
    [ball(-0.44 + i * 0.063, 3.84, 1.5 - 0.16 * math.sin(i / 14 * math.pi), 0.036, "#f29a1c") for i in range(15)]
    [cyl(s * 0.33, 3.66, 0.78, 0.045, 0.05, "#c9973a", 0.3, 0.9) for s in (-1, 1)]
    [cyl(s * 0.33, 3.66, 0.83, 0.014, 0.05, "#ffc35a", em=14, r2=0.001) for s in (-1, 1)]
    cyl(0, 3.66, 0.78, 0.07, 0.12, "#c9973a", 0.3, 0.9)
    box(0, 2.3, 0.002, 2.2, 1.6, 0.02, "#9b2f2b", 1)
    box(0, 2.3, 0.005, 1.8, 1.2, 0.022, "#24456b", 1)
    box(0, 2.3, 0.008, 1.4, 0.8, 0.024, "#d9b86a", 1)
    [cyl(s * 0.75, 2.9, 0.02, 0.26, 0.1, "#d86a28", 0.95) for s in (-1, 1)]
    frame(1.8, 1.4, 0.5, 0.65, "#b4562f", 1)
    person_calendar(-1.15, 1.35)


def student():
    shell("#bcd6e6", "#e8ece8", "#a08c74")
    box(0.75, 3.6, 0.72, 1.4, 0.62, 0.04, "#a36b3a")
    [box(0.75 + a * 0.64, 3.6 + b * 0.26, 0, 0.05, 0.05, 0.72, "#7d4e28") for a in (-1, 1) for b in (-1, 1)]
    box(0.75, 3.5, 0.77, 0.36, 0.25, 0.015, "#2a2d30")
    box(0.75, 3.64, 0.78, 0.36, 0.015, 0.24, "#2a2d30")
    box(0.75, 3.628, 0.79, 0.33, 0.004, 0.21, "#a9cbe6", em=1.0)
    books(1.05, 3.72, 0.76, 8)
    box(0.7, 2.95, 0.42, 0.42, 0.42, 0.05, "#3f5f7f")
    box(0.7, 2.76, 0.5, 0.42, 0.04, 0.45, "#3f5f7f")
    [cyl(0.7 + a * 0.17, 2.95 + b * 0.17, 0, 0.015, 0.42, "#333333") for a in (-1, 1) for b in (-1, 1)]
    [box(-1.5, 2.2, 0.3 + i * 0.42, 0.3, 1.7, 0.03, "#8a5a30") for i in range(5)]
    [books(-1.5, 1.42 + (i % 2) * 0.1, 0.33 + i * 0.42, 26 + i, "y") for i in range(4)]
    [
        frame(x, 1.45 + z, 0.42, 0.58, c)
        for x, z, c in ((-0.75, 0.1, "#2c7a55"), (-0.2, 0, "#c93d3d"), (0.4, 0.2, "#e0b84a"))
    ]
    box(-0.55, 2.6, 0.1, 0.85, 1.9, 0.28, "#6b4427")
    box(-0.55, 2.6, 0.38, 0.82, 1.86, 0.12, "#c9b48f", 0.95, bev=0.05)
    box(-0.55, 3.35, 0.5, 0.6, 0.34, 0.11, "#f0ece2", 0.95, bev=0.05)
    fan()


def office():
    shell("#e8ebe8", "#dfe4e6", "#7f8588", "#6d7376")
    for y in (1.6, 3.1):
        for x in (-0.8, 0.85):
            box(x, y, 0.72, 1.25, 0.6, 0.035, "#c8ad84")
            box(x, y + 0.27, 0, 1.2, 0.025, 0.7, "#b39a72")
            box(x, y + 0.05, 0.755, 0.06, 0.1, 0.12, "#222222")
            box(x, y + 0.03, 0.87, 0.5, 0.03, 0.31, "#16181a")
            box(x, y + 0.012, 0.885, 0.46, 0.004, 0.27, "#9cc3e0", em=1.1)
            box(x, y - 0.18, 0.757, 0.38, 0.14, 0.015, "#2a2a2a")
            box(x + 0.4, y, 0.757, 0.2, 0.28, 0.1, "#f3f1ea")
            box(x, y - 0.5, 0.45, 0.44, 0.42, 0.07, "#23282c", 0.9, bev=0.03)
            box(x, y - 0.7, 0.55, 0.42, 0.06, 0.5, "#23282c", 0.9, bev=0.03)
            cyl(x, y - 0.5, 0.06, 0.03, 0.4, "#555555")
    box(1.35, 3.8, 0, 0.55, 0.36, 1.9, "#8d979c", 0.4, 0.5)
    [box(-1.1 + i * 0.1, 3.86, 1.75, 0.08, 0.22, 0.3, ["#2f5d8a", "#9c2f2a", "#3f7a4f"][i % 3]) for i in range(16)]
    box(-0.35, 3.86, 1.72, 1.7, 0.26, 0.03, "#8a5a30")
    cyl(0.95, 3.95, 2.2, 0.17, 0.03, "#f5f5f0", rot=(math.pi / 2, 0, 0))


def stairs():
    shell("#dcd3bf", "#cfd8c8", "#918a7d")
    [box(0.75, 1.4 + i * 0.27, 0, 1.7, 0.27, 0.17 * (i + 1), "#a8a094") for i in range(10)]
    [cyl(-0.12, 1.4 + i * 0.27, 0.17 * (i + 1), 0.014, 0.85, "#5a3a22") for i in range(10)]
    o = cyl(-0.12, 2.62, 1.15, 0.028, 3.0, "#6b4427", rot=(-(math.pi / 2 - 0.562), 0, 0))
    o.location.z = 1.86
    box(-1.3, 3.5, 0, 0.5, 0.4, 0.85, "#6b4427")
    cyl(-1.3, 3.5, 0.85, 0.13, 0.22, "#b6522f")
    [
        ball(
            -1.3 + math.cos(i * 2.4) * 0.13,
            3.5 + math.sin(i * 2.4) * 0.13,
            1.25 + (i % 4) * 0.08,
            0.11,
            "#3f7a35",
            (1, 1, 0.5),
        )
        for i in range(12)
    ]
    [
        box(-1.3 + i * 0.16, 0.7, 0, 0.1, 0.26, 0.07, c, bev=0.03)
        for i, c in enumerate(["#222222", "#222222", "#a33a2a", "#a33a2a", "#e8e4da", "#e8e4da"])
    ]
    frame(-1.0, 1.5, 0.5, 0.7, "#5a83a8")


def classroom():
    shell("#cfe3e0", "#f0ead8", "#9a8d7b")
    box(0, 3.94, 0.95, 2.4, 0.04, 1.15, "#1f4436")
    box(0, 3.92, 0.9, 2.5, 0.06, 0.05, "#8a5a30")
    [
        box(-0.95 + R.random() * 0.3, 3.915, 1.9 - i * 0.15, 0.5 + R.random() * 0.8, 0.003, 0.02, "#dfe8e0", bev=0)
        for i in range(6)
    ]
    for y in (1.0, 1.9, 2.8):
        [
            (
                box(x, y, 0.66, 1.35, 0.32, 0.035, "#a36b3a"),
                box(x, y - 0.38, 0.4, 1.35, 0.24, 0.035, "#8a5a30"),
                [box(x + a * 0.6, y - 0.15, 0, 0.05, 0.5, 0.66, "#6b4427") for a in (-1, 1)],
                box(x - 0.2, y, 0.695, 0.22, 0.28, 0.025, R.choice(["#2f5d8a", "#c93d3d", "#e0b84a"])),
            )
            for x in (-0.8, 0.8)
        ]
    frame(2.0, 1.5, 0.8, 0.6, "#e9e2cf", -1)
    frame(1.3, 1.5, 0.5, 0.7, "#7fae8a", 1)


def photograph(name, build, lamp, colour, power):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = 72
    s.cycles.use_denoising = True
    s.cycles.device = "CPU"
    s.cycles.max_bounces = 6
    s.render.resolution_x, s.render.resolution_y = 576, round(576 * H / W)
    s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.75, 0.85, 1, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.55
    build()
    bpy.ops.object.light_add(type="AREA", location=lamp)
    l = bpy.context.object.data
    l.energy = power
    l.size = 0.5
    l.color = colour
    far = D / 0.6
    bpy.ops.object.camera_add(location=(0, -far, H / 2), rotation=(math.pi / 2, 0, 0))
    c = bpy.context.object
    s.camera = c
    c.data.sensor_fit = "HORIZONTAL"
    c.data.angle = 2 * math.atan(W / 2 / far)
    c.data.clip_start = far + 0.002
    s.render.filepath = f"{OUT}/{name}.png"
    s.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


ROOMS = [
    ("living", living, (0, 1.9, 2.5), (1, 0.95, 0.88), 62),
    ("bedroom", bedroom, (0, 1.9, 2.5), (1, 0.92, 0.82), 58),
    ("kitchen", kitchen, (0, 2.1, 2.9), (0.96, 0.98, 1), 66),
    ("puja", puja, (0, 2, 2.9), (1, 0.88, 0.7), 58),
    ("student", student, (0, 1.8, 2.5), (0.98, 0.98, 1), 60),
    ("office", office, (0, 2.1, 2.92), (0.95, 0.98, 1), 72),
    ("stairs", stairs, (-0.6, 1.5, 2.9), (1, 0.94, 0.84), 56),
    ("classroom", classroom, (0, 1.9, 2.9), (0.97, 0.98, 1), 64),
]
if __name__ == "__main__":
    pick = sys.argv[2].split(",") if len(sys.argv) > 2 else None
    for r in ROOMS:
        if not pick or r[0] in pick:
            photograph(*r)
