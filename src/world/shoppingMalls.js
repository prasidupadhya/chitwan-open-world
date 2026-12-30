// The two big stores on the highway, modelled from photos and set on their real outlines:
// 1. CG Landmark with the Vivanta tower, its arched entrance and the row of houses in front of it
// 2. Bhat-Bhateni Super Store behind its paved yard
// In every model +z is the front, looking at the highway, +x is on the right of somebody who looks at it, and y = 0 is the ground.

import * as THREE from "three";
import { Boards, Site, disc, plain, text } from "./cityLandmarks.js";
import { ball, box, clump, cyl, tube } from "./landmarkParts.js";
import { BHAT_BHATENI, CG_LANDMARK } from "./landmarkSites.js";
import { lerp } from "./world.js";

const CONCRETE = 0x96958f,
  STEEL = 0xb8bcc0,
  GLASS = 0x2c5f7d;

/** A block given by its edges, so that it can be read off a plan. */
const block = (B, skin, colour, [x0, x1], [y0, y1], [z0, z1]) =>
  B.add(skin, box(x1 - x0, y1 - y0, z1 - z0), colour, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** A pitched tin roof, its ridge along z. */
const tinRoof = (B, colour, [x0, x1], y, [z0, z1], rise, over = 0.35) => {
  const half = (x1 - x0) / 2 + over,
    slope = Math.atan2(rise, half),
    wide = Math.hypot(half, rise);
  for (const s of [-1, 1])
    B.add(
      "satin",
      box(wide, 0.09, z1 - z0 + over * 2),
      colour,
      (x0 + x1) / 2 + (s * half) / 2,
      y + rise / 2,
      (z0 + z1) / 2,
      0,
      0,
      -s * slope,
    );
};

/** Rows of windows in the side wall at x. s: -1 when the wall looks to -x. */
const sideWindows = (B, x, s, zs, ys, w, h) => {
  for (const z of zs)
    for (const y of ys) {
      B.add("room", box(0.1, h, w), 0x27435a, x + s * 0.02, y, z);
      B.add("satin", box(0.24, 0.09, w + 0.24), 0xe9e3d4, x + s * 0.06, y - h / 2 - 0.05, z);
    }
};
const range = (n, from, step) => Array.from({ length: n }, (_, i) => from + i * step);

/** A wall of glass in the plane z: panes in a grid of thin bars. */
const curtain = (B, colour, [x0, x1], [y0, y1], z, dx = 1.3, dy = 1.4) => {
  block(B, "room", colour, [x0, x1], [y0, y1], [z - 0.12, z]);
  const n = Math.max(1, Math.round((x1 - x0) / dx)),
    m = Math.max(1, Math.round((y1 - y0) / dy));
  for (let i = 0; i <= n; i++) B.add("metal", box(0.06, y1 - y0, 0.1), 0x8fa3ae, lerp(x0, x1, i / n), (y0 + y1) / 2, z);
  for (let j = 0; j <= m; j++) B.add("metal", box(x1 - x0, 0.06, 0.1), 0x8fa3ae, (x0 + x1) / 2, lerp(y0, y1, j / m), z);
};

const washed = (g, W, H, a, b) => {
  const q = g.createLinearGradient(0, 0, 0, H);
  q.addColorStop(0, a);
  q.addColorStop(1, b);
  g.fillStyle = q;
  g.fillRect(0, 0, W, H);
};
const hills = (g, W, H) => {
  washed(g, W, H, "#6aa9d6", "#e4eef0");
  for (const [colour, y, a] of [
    ["#8fa9ba", 0.4, 0.12],
    ["#54755e", 0.56, 0.07],
    ["#2e5636", 0.68, 0.04],
  ]) {
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(0, H);
    for (let i = 0; i <= 20; i++) g.lineTo((W * i) / 20, H * (y + a * Math.sin(i * 1.7) * Math.cos(i * 0.6 + y * 9)));
    g.lineTo(W, H);
    g.fill();
  }
  text(g, "MIRAAYA", W * 0.5, H * 0.2, H * 0.2, "#fff", W * 0.6);
};
const LG = (g, W, H) => {
  g.fillStyle = "#a01235";
  g.fillRect(0, 0, W, H);
  const x = W * 0.24,
    y = H * 0.5,
    r = H * 0.33;
  disc(g, x, y, r, r, "#fff");
  g.strokeStyle = "#a01235";
  g.lineWidth = r * 0.13;
  g.beginPath();
  g.arc(x, y, r * 0.72, 0.02, Math.PI * 1.6);
  g.stroke();
  g.beginPath();
  g.moveTo(x, y - r * 0.38);
  g.lineTo(x, y + r * 0.36);
  g.lineTo(x + r * 0.3, y + r * 0.36);
  g.moveTo(x + r * 0.24, y);
  g.lineTo(x + r * 0.76, y);
  g.stroke();
  disc(g, x - r * 0.34, y - r * 0.28, r * 0.11, r * 0.11, "#a01235");
  text(g, "LG", W * 0.66, H * 0.54, H * 0.7, "#fff", W * 0.5, "900");
};
const noodles = (g, W, H) => {
  washed(g, W, H, "#1d62c8", "#0b2f7c");
  text(g, "नेपाली बानी", W * 0.28, H * 0.22, H * 0.17, "#fff", W * 0.4);
  g.fillStyle = "#f7c71c";
  g.fillRect(W * 0.05, H * 0.38, W * 0.46, H * 0.46);
  text(g, "चाउ चाउ", W * 0.28, H * 0.62, H * 0.36, "#c3141c", W * 0.42, "900");
  for (const [x, y, a] of [
    [0.66, 0.52, -0.2],
    [0.84, 0.56, 0.25],
  ]) {
    g.save();
    g.translate(W * x, H * y);
    g.rotate(a);
    g.fillStyle = "#6aa51e";
    g.fillRect(-W * 0.08, -H * 0.3, W * 0.16, H * 0.6);
    g.fillStyle = "#d8402f";
    g.fillRect(-W * 0.08, -H * 0.08, W * 0.16, H * 0.2);
    disc(g, 0, H * 0.18, W * 0.05, H * 0.09, "#f3d06a");
    g.restore();
  }
};
const bare = (g, W, H) => {
  // an empty billboard: white tin sheets
  washed(g, W, H, "#dfe2e2", "#cfd3d4");
  g.strokeStyle = "rgba(90,96,100,.35)";
  for (let x = 0; x < W; x += W / 24) g.strokeRect(x, 0, W / 24, H);
};
const phone = (g, W, H) => {
  washed(g, W, H, "#15181f", "#0b0d12");
  g.fillStyle = "#2b3442";
  g.fillRect(W * 0.2, H * 0.16, W * 0.6, H * 0.6);
  for (let i = 0; i < 9; i++) {
    g.save();
    g.translate(W * 0.5, H * 0.52);
    g.rotate((i - 4) * 0.36);
    disc(g, 0, -H * 0.1, W * 0.05, H * 0.1, i % 2 ? "#3d8fd0" : "#76c3ee");
    g.restore();
  }
  text(g, "SHOT ON", W * 0.5, H * 0.86, H * 0.05, "#fff", W * 0.7);
};
const beer = (g, W, H) => {
  washed(g, W, H, "#f4f3ef", "#dfe6ea");
  text(g, "बानेश्वोर", W * 0.5, H * 0.12, H * 0.08, "#a5121c", W * 0.8, "900");
  g.save();
  g.translate(W * 0.52, H * 0.6);
  g.rotate(0.16);
  g.fillStyle = "#4a1712";
  g.beginPath();
  g.roundRect(-W * 0.15, -H * 0.14, W * 0.3, H * 0.44, W * 0.07);
  g.fill();
  g.fillRect(-W * 0.06, -H * 0.34, W * 0.12, H * 0.22);
  g.fillStyle = "#c8202c";
  g.fillRect(-W * 0.15, 0, W * 0.3, H * 0.15);
  g.restore();
};
const crisps = (g, W, H) => {
  washed(g, W, H, "#f2a31b", "#3f9a2e");
  text(g, "Krinks", W * 0.5, H * 0.2, H * 0.14, "#c3141c", W * 0.86, "900");
  g.fillStyle = "#c62f2a";
  g.fillRect(W * 0.26, H * 0.36, W * 0.48, H * 0.42);
  disc(g, W * 0.5, H * 0.57, W * 0.17, H * 0.09, "#f4d06a");
  text(g, "TASTY", W * 0.5, H * 0.9, H * 0.08, "#fff", W * 0.7);
};
const logo = (g, W, H, ink) => {
  // CG | LANDMARK
  text(g, "CG", W * 0.13, H * 0.54, H * 0.96, ink, W * 0.25, "900");
  g.fillStyle = ink;
  g.fillRect(W * 0.262, H * 0.1, W * 0.01, H * 0.82);
  text(g, "LANDMARK", W * 0.64, H * 0.55, H * 0.8, ink, W * 0.7, "800");
};

// ---------- 1. CG Landmark ----------
export function cgLandmarkMall(view, w) {
  const T = new Site(w, CG_LANDMARK.x, CG_LANDMARK.z, CG_LANDMARK.yaw),
    B = T.B,
    A = new Boards(0.16, 0.95),
    BEIGE = 0xd6c39d,
    COAL = 0x35373b,
    RED = 0xa8202a;

  B.add("paving", box(36, 0.7, 8), 0xb9b2a6, 6, -0.3, 4);
  B.add("paving", box(10.6, 0.7, 30), 0xd0c6b4, -5.8, -0.29, 22);
  B.add("paving", box(58, 0.6, 5), 0xa9a49a, -5, -0.27, 38.4);

  // ---- the mall: 35 m wide, five floors high ----
  const X0 = -17.4,
    X1 = 17.5,
    TOP = 20;
  block(B, "wall", BEIGE, [X0, X1], [-0.6, TOP], [-22, 0]);
  block(B, "satin", 0xbda884, [X0 - 0.1, X1 + 0.15], [TOP - 0.1, TOP + 0.9], [-0.25, 0.12]);
  block(B, "satin", 0xbda884, [X1 - 0.25, X1 + 0.12], [TOP - 0.1, TOP + 0.9], [-22, 0]);
  for (const y of [4.6, 8.4]) block(B, "satin", 0xbda884, [X0, X1], [y, y + 0.18], [0, 0.16]);
  // dark bays with the posters, left and right of the name
  block(B, "satin", COAL, [X0, -12.4], [8.9, TOP + 0.6], [0, 0.3]);
  block(B, "satin", COAL, [-1.2, X1], [8.0, TOP + 0.6], [0, 0.3]);
  A.add(3.9, 9.4, crisps, -14.9, 14.6, 0.36, 0, 44);
  A.add(4.6, 8.0, phone, 1.8, 15.2, 0.36, 0, 44);
  A.add(4.8, 9.6, beer, 7.4, 14.9, 0.36, 0, 44);
  A.add(4.6, 9.6, crisps, 13.9, 14.9, 0.36, 0, 44);
  A.add(8.6, 2.0, plain("#f4f6f7", "#17355f", "CG|NET"), 3.8, 9.4, 0.42, 0, 44);
  A.add(
    10.4,
    1.7,
    (g, W, H) => {
      g.fillStyle = "#cdba94";
      g.fillRect(0, 0, W, H);
      logo(g, W, H, "#22365a");
    },
    -6.8,
    18.6,
    0.2,
    0,
    64,
  );
  B.add("satin", cyl(0.9, 0.9, 0.16, 28), 0x1d1f23, -6.8, 16.1, 0.12, Math.PI / 2);
  // the tall window over the arch
  curtain(B, 0x4d5f66, [-11, -2.6], [9.6, 14.2], 0.16, 0.9, 1.5);
  // shop doors under the arch, and closed windows beside it
  curtain(B, 0x4a6470, [-10.4, -1.2], [0.05, 3.6], 0.2, 1.3, 3.5);
  A.add(8.4, 0.95, plain("#101d5c", "#fff", "सुपरमार्केट · SUPERMARKET · FOOD COURT"), -5.8, 4.1, 0.3, 0, 80);
  for (const x of [2.4, 6.2, 10, 13.8]) curtain(B, 0x2c4454, [x - 1.5, x + 1.5], [0.4, 3.6], 0.12, 1.5, 1.6);
  sideWindows(B, X1, 1, range(4, -18, 4.8), [2.2, 6.4, 10.6, 14.8], 2.4, 1.5);

  // roof terrace: pale floor, pool, tables, plants, and the lift house with its green roof
  block(B, "paving", 0xf1ead9, [X0 + 0.2, X1 - 0.3], [TOP, TOP + 0.12], [-21.8, -0.3]);
  block(B, "satin", 0x2f7f92, [8.4, 14.6], [TOP + 0.1, TOP + 0.24], [-8.6, -3.4]);
  B.frame("satin", 6.2, 5.2, 0.3, 0.3, 0xe9e4d8, 11.5, TOP + 0.2, -6, 0);
  block(B, "wall", BEIGE, [13.2, X1], [TOP, TOP + 4.2], [-21, -10]);
  block(B, "leaf", 0x5e8a3c, [13.0, X1 + 0.1], [TOP + 4.2, TOP + 4.4], [-21.2, -9.8]);
  for (const x of [-15, -11, -7, -3, 1, 4.6]) {
    B.add("leaf", clump(0.55, Math.abs(x) + 3), 0x4f7a34, x, TOP + 1.2, -1.1);
    B.add("matte", box(1.1, 0.7, 0.7), 0x8d8577, x, TOP + 0.4, -1.1);
  }
  for (const [x, z] of [
    [-12, -8],
    [-8, -12],
    [-3, -8],
    [2, -12],
    [4, -5],
  ]) {
    B.add("satin", cyl(0.6, 0.6, 0.05, 14), 0xf4f1ea, x, TOP + 0.85, z);
    B.add("satin", cyl(0.04, 0.04, 0.8, 6), STEEL, x, TOP + 0.45, z);
  }

  // ---- the Vivanta tower: eleven floors, its narrow end to the road behind a red frame of billboards ----
  const V0 = -31.4,
    V1 = -17.4,
    VM = (V0 + V1) / 2,
    VTOP = 37;
  block(B, "wall", BEIGE, [V0, V1], [-0.6, VTOP], [-42, 0]);
  block(B, "wall", 0xcbb894, [V0 - 0.3, V1 + 0.3], [VTOP, VTOP + 3], [-9, 0.5]);
  block(B, "satin", 0xb7a27c, [V0 - 0.15, V1 + 0.15], [VTOP - 0.2, VTOP + 0.8], [-42.1, -9]);
  B.add("matte", box(7, 3, 5), 0xb9a582, VM, VTOP + 1.5, -24);
  for (const x of [-28, -25.6]) B.add("gloss", cyl(0.85, 0.85, 1.7, 14), 0x17191c, x, VTOP + 1.4, -33);
  A.add(
    9.4,
    1.9,
    (g, W, H) => {
      g.fillStyle = "#cbb894";
      g.fillRect(0, 0, W, H);
      text(g, "VIVANTA", W / 2, H * 0.54, H * 0.86, "#1b1b1d", W * 0.96, "600");
    },
    VM,
    VTOP + 1.5,
    0.56,
    0,
    56,
  );
  const floors = range(11, 2.2, 3.3);
  sideWindows(B, V0, -1, range(9, -39, 4.2), floors, 1.7, 1.7);
  sideWindows(
    B,
    V1,
    1,
    range(9, -39, 4.2),
    floors.filter((y) => y > TOP + 1),
    1.7,
    1.7,
  );
  for (const x of range(4, V0 + 2, 3.3))
    for (const y of floors) B.add("room", box(1.7, 1.7, 0.1), 0x27435a, x, y, -42.03);
  const F0 = 13.8,
    F1 = 36.8;
  block(B, "satin", RED, [V0 - 0.35, V1 + 0.35], [F0, F1], [0, 0.75]);
  [hills, bare, LG, noodles].forEach((draw, i) => A.add(12.6, 5.0, draw, VM, F0 + 3.1 + i * 5.62, 0.82, 0, 40));
  for (const x of [-28.4, -24.4, -20.4])
    for (const y of [3.4, 7.2, 11]) {
      B.add("room", box(2.4, 1.9, 0.12), 0x27435a, x, y, 0.04);
      B.frame("satin", 2.4, 1.9, 0.1, 0.24, 0xe9e3d4, x, y, 0.05);
    }

  // ---- the arched entrance: steel ribs under a pale skin, from the doors to the pavement ----
  const CX = -5.8,
    RA = 5.1,
    RB = 4.1,
    SY = 5.4,
    Z0 = 0.5,
    Z1 = 35,
    N = 11,
    RIB = 0x8d8f90,
    arch = (z, k = 1, n = 18) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * Math.PI;
        return [CX + Math.cos(a) * RA * k, SY + Math.sin(a) * RB * k, z];
      });
  for (let i = 0; i <= N; i++) {
    const z = lerp(Z0, Z1, i / N);
    B.add("metal", tube(arch(z), 0.1, 24, 6), RIB);
    for (const s of [-1, 1]) B.add("satin", box(0.34, SY, 0.34), 0xa9a49a, CX + s * RA, SY / 2, z);
    if (i % 2) B.add("lamp", ball(0.15, 0.1, 0.15, 10), 0xffd79a, CX, SY + RB - 0.35, z);
  }
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    B.add("metal", box(0.08, 0.08, Z1 - Z0), RIB, CX + Math.cos(a) * RA, SY + Math.sin(a) * RB, (Z0 + Z1) / 2);
  }
  {
    // the skin lies just outside the ribs
    const P = [],
      I = [],
      n = 28;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI;
      for (const z of [Z0 - 0.4, Z1 + 0.5]) P.push(CX + Math.cos(a) * (RA + 0.16), SY + Math.sin(a) * (RB + 0.16), z);
    }
    for (let i = 0; i < n; i++) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    const q = new THREE.BufferGeometry();
    q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    q.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 4), 2));
    q.setIndex(I);
    q.computeVertexNormals();
    B.add("tent", q, 0xe4e2d8);
  }
  // the gable: a second arch, and bars that fan out like a half wheel
  B.add("metal", tube(arch(Z1 + 0.3), 0.18, 36, 8), 0x77797b);
  B.add("metal", tube(arch(Z1 + 0.3, 0.62), 0.06, 30, 6), 0x77797b);
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * Math.PI;
    B.add(
      "metal",
      tube(
        [0.18, 0.6, 1].map((k) => [CX + Math.cos(a) * RA * k, SY + Math.sin(a) * RB * k, Z1 + 0.3]),
        0.045,
        2,
        6,
      ),
      0x77797b,
    );
  }
  const FZ = Z1 + 0.55;
  B.add("satin", box(11.2, 1.6, 0.26), 0x34363a, CX, SY + 0.1, FZ);
  A.add(
    11,
    1.42,
    (g, W, H) => {
      g.fillStyle = "#34363a";
      g.fillRect(0, 0, W, H);
      g.translate(W * 0.02, H * 0.07);
      logo(g, W * 0.96, H * 0.86, "#fff");
    },
    CX,
    SY + 0.1,
    FZ + 0.16,
    0,
    96,
  );
  B.add("satin", box(3.4, 1.0, 0.22), 0x34363a, CX, SY + 1.5, FZ);
  A.add(
    3.3,
    0.9,
    (g, W, H) => {
      g.fillStyle = "#34363a";
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? "#fff" : "#d5152c";
        g.fillRect(W * (0.08 + i * 0.045), H * 0.18, W * 0.045, H * 0.64);
      }
      text(g, "KFC", W * 0.64, H * 0.55, H * 0.82, "#fff", W * 0.6, "italic 900");
    },
    CX,
    SY + 1.5,
    FZ + 0.13,
    0,
    110,
  );
  for (const s of [-1, 1]) {
    B.add("satin", box(0.8, SY - 0.6, 0.5), 0x4a4c50, CX + s * RA, (SY - 0.6) / 2, Z1 + 0.35);
    A.add(
      0.7,
      3.6,
      (g, W, H) => {
        washed(g, W, H, "#4b1fa8", "#1d4fd0");
        g.translate(W / 2, H / 2);
        g.rotate(-Math.PI / 2);
        text(g, s < 0 ? "SHOPPING MALL" : "FOOD · FUN", 0, 0, W * 0.5, "#fff", H * 0.9);
      },
      CX + s * RA,
      2.5,
      Z1 + 0.62,
    );
  }

  // ---- the houses in front, from left to right ----
  const wall = [];
  const house = (x, z, h, colour, skin = "wall") => {
    block(B, skin, colour, x, [-0.6, h], z);
    wall.push([x[0], z[0], x[1], z[1], 1.6]);
  };
  const shutter = (x0, x1, z, colour) => {
    block(B, "satin", colour, [x0, x1], [0.1, 2.7], [z, z + 0.08]);
    for (let y = 0.35; y < 2.6; y += 0.3) block(B, "satin", 0x55585c, [x0, x1], [y, y + 0.03], [z + 0.08, z + 0.1]);
  };
  const board = (x, y, wd, h, z, draw) => A.add(wd, h, draw, x, y, z, 0, 72);
  const rail = (x0, x1, y, z, colour) => {
    for (const h of [0.45, 0.95]) block(B, "metal", colour, [x0, x1], [y + h, y + h + 0.05], [z, z + 0.05]);
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 6) B.add("metal", box(0.04, 0.95, 0.04), colour, x, y + 0.48, z);
  };

  // blue, narrow, with a lower blue tin roof
  house([-34.2, -29.7], [9, 33], 9.2, 0x7f9aa6);
  tinRoof(B, 0x3a78b8, [-34.2, -29.7], 9.2, [9, 32.6], 0.7);
  block(B, "satin", 0x2b7db4, [-34.2, -29.7], [0, 9.9], [33, 33.3]);
  curtain(B, 0x2f6f9f, [-33.7, -30.2], [6.4, 8.4], 33.36, 0.9, 1);
  board(-31.95, 9.55, 4.3, 0.95, 33.42, plain("#141414", "#ff3b2e", "HANAMI"));
  board(-31.95, 5.5, 4.3, 1.15, 33.38, plain("#c2281f", "#fff", "JAPAN"));
  board(-31.95, 4.2, 4.3, 1.0, 33.38, plain("#efe3c0", "#1b1b1b", "HANAMI"));
  shutter(-33.8, -30.1, 33.32, 0x2a5f8a);

  // the glass front with five floors, open under its red roof
  house([-29.6, -23.1], [4, 32.6], 13.2, CONCRETE);
  curtain(B, 0x86b4cc, [-29.4, -23.3], [3.4, 13], 32.86, 1, 1.5);
  for (const x of [-29.4, -23.3])
    for (const z of [5, 14, 23, 32.4]) B.add("satin", box(0.24, 2.4, 0.24), 0x6b4a44, x, 14.4, z);
  rail(-29.4, -23.3, 13.2, 32.5, 0x6b4a44);
  tinRoof(B, 0xb4483a, [-29.6, -23.1], 15.6, [4, 33], 1.5, 0.5);
  board(-26.35, 12.3, 6.0, 1.0, 32.96, plain("#e8792a", "#fff", "JAPAN · जापान"));
  board(-26.35, 10.7, 6.0, 1.9, 32.96, plain("#e9f1f8", "#174a86", "H & Y EDUCATION", "Study in Japan · Korea"));
  board(-26.35, 7.1, 6.0, 1.1, 32.96, plain("#e8792a", "#b3121d", "Penguin JAPAN"));
  board(-27.6, 4.5, 2.8, 1.0, 32.96, plain("#f4f6f8", "#174a86", "SMART"));
  A.add(9, 2.2, plain("#e8792a", "#fff", "Penguin जापान JAPAN", "HANAMI"), -29.68, 11.6, 26, -Math.PI / 2, 48);
  shutter(-29.2, -26.6, 32.7, 0x8c2b25);
  shutter(-26, -23.5, 32.7, 0x8c2b25);

  // yellow-green, two floors and a billboard as wide as the house
  house([-23, -17.8], [13, 32.4], 7, 0xa9ad3e);
  tinRoof(B, 0x7a4a38, [-23, -17.8], 7, [13, 31], 0.9);
  board(-20.4, 5.9, 5.1, 3.3, 32.72, (g, W, H) => {
    washed(g, W, H, "#f3f6fa", "#c9dcf0");
    text(g, "JAPAN AUSTRALIA S. KOREA", W * 0.5, H * 0.16, H * 0.17, "#c3141c", W * 0.94, "900");
    text(g, "CANADA · UK · USA", W * 0.4, H * 0.36, H * 0.12, "#174a86", W * 0.7);
    g.fillStyle = "#c3141c";
    g.fillRect(W * 0.04, H * 0.6, W * 0.56, H * 0.3);
    text(g, "GENUINE EDUCATION", W * 0.32, H * 0.75, H * 0.13, "#fff", W * 0.52);
    disc(g, W * 0.82, H * 0.46, W * 0.055, H * 0.1, "#c99572");
    g.fillStyle = "#1d2b4a";
    g.fillRect(W * 0.73, H * 0.57, W * 0.18, H * 0.43);
  });
  block(B, "satin", 0x55585c, [-23, -17.8], [4.2, 7.6], [32.4, 32.66]);
  board(-20.4, 3.6, 5.0, 0.8, 32.5, plain("#1f7a4d", "#fff", "नास्ता · KHAJA"));
  block(B, "room", 0x20302a, [-22.6, -20.6], [0.1, 2.6], [32.4, 32.5]);
  shutter(-20.2, -18.1, 32.4, 0x8c2b25);

  // the driving school over the phone shop
  house([-17.7, -12.3], [13, 32.6], 9, 0x8d7467);
  tinRoof(B, 0xa83a34, [-17.7, -12.3], 9.4, [13, 32.8], 1.1);
  block(B, "satin", 0x6e5a50, [-17.7, -12.3], [6.1, 6.3], [32.6, 33.8]);
  rail(-17.6, -12.4, 6.3, 33.7, 0x3a3230);
  curtain(B, 0x33464f, [-17.2, -12.8], [6.5, 8.4], 32.72, 1.1, 1.9);
  board(-15, 5.3, 5.2, 1.35, 33.0, plain("#b5231c", "#ffe27a", "त्रिवेणी ड्राइभिङ सेन्टर"));
  board(-15, 3.5, 5.0, 0.8, 32.9, plain("#101214", "#fff", "SAMSUNG"));
  curtain(B, 0x2a333a, [-17.2, -12.8], [0.2, 2.9], 32.72, 1.1, 2.7);

  // the open plot on the right: grass, bushes, and motorbikes under blue cloth
  block(B, "leaf", 0x53803a, [0.2, 12], [-0.5, 0.06], [8.2, 19]);
  for (const [x, z, r] of [
    [3, 10.5, 1.2],
    [6.4, 12.6, 1.5],
    [9.6, 10.4, 1.3],
    [10.2, 15.4, 1.6],
    [2.4, 15.6, 0.9],
  ])
    B.add("leaf", clump(r, x + z), 0x4d7a33, x, r * 0.8, z);
  block(B, "paving", 0x8f8a80, [-0.2, 12.2], [-0.5, 0.03], [19, 36]);
  B.add("satin", box(11.6, 0.05, 6.4), 0x2352c0, 6, 2.75, 23, 0.05);
  B.add("satin", box(7, 0.05, 6), 0x2a62d8, 4, 2.5, 29.4, -0.04);
  for (const [x, z] of [
    [0.4, 20],
    [11.6, 20],
    [0.4, 26],
    [11.6, 26],
    [7.4, 32],
    [0.6, 32],
  ])
    B.add("metal", box(0.07, 2.7, 0.07), STEEL, x, 1.35, z);

  // the grey corner house beside the lane, bare plaster on its side, balconies under iron roofs in front
  house([12.7, 23.4], [14.8, 34], 10.4, CONCRETE);
  sideWindows(B, 12.7, -1, [18, 24, 30], [4.6, 8], 1.2, 1.3);
  tinRoof(B, 0xa63f34, [12.7, 23.4], 12.4, [14.8, 28], 1.6, 0.4);
  for (const x of [12.9, 23.2]) for (const z of [15, 21, 27.8]) B.add("satin", box(0.2, 2, 0.2), 0x6b4a44, x, 11.4, z);
  for (const y of [3.4, 6.9, 10.2]) {
    block(B, "satin", 0x7d7c77, [12.7, 23.4], [y, y + 0.16], [34, 35.6]);
    if (y < 10) rail(12.8, 23.3, y + 0.16, 35.5, 0xd8d8d4);
  }
  B.add("satin", box(11.6, 0.07, 3.4), 0x4b3b38, 18.05, 12.5, 34.6, 0.16);
  for (const x of [12.9, 18, 23.2]) B.add("metal", box(0.08, 2.4, 0.08), 0x4b3b38, x, 11.4, 35.5);
  for (const y of [4.2, 7.7]) curtain(B, 0x33464f, [13.4, 22.8], [y, y + 1.9], 34.12, 1.5, 1.9);
  board(15.6, 8.2, 4.6, 1.5, 35.66, plain("#dfeaf6", "#174a86", "STUDY ABROAD", "JAPAN · KOREA · UK"));
  board(20.6, 8.1, 4.4, 1.4, 35.66, plain("#0d4f8b", "#fff", "COMPUTER INSTITUTE"));
  board(15.8, 4.7, 4.4, 1.5, 35.66, plain("#e8792a", "#fff", "जापानी भाषा कक्षा"));
  board(20.8, 4.6, 4.2, 1.3, 35.66, plain("#b5121c", "#fff", "PHARMACY"));
  shutter(13.2, 16.4, 34.02, 0x5f6a70);
  shutter(17, 20, 34.02, 0x5f6a70);
  curtain(B, 0x33464f, [20.6, 23], [0.2, 2.8], 34.12, 1.2, 2.6);

  for (const z of [6, 16, 26, 34]) T.lamp(CX, 8.6, z);
  const posts = [];
  for (let i = 0; i <= N; i++) for (const s of [-1, 1]) posts.push([CX + s * RA, lerp(Z0, Z1, i / N), 0.3]);
  T.solid("_cgInit", posts, [[X0, -22, X1, 0, 2.7], [V0, -42, V1, 0, 2.7], ...wall]);
  return T.done(view, A);
}

// ---------- 2. Bhat-Bhateni ----------
const welcome = (g, W, H) => {
  washed(g, W, H, "#e8b99a", "#f1d9b4");
  ["WELCOME", "TO", "GREAT", "SHOPPING", "EXPERIENCE"].forEach((t, i) =>
    text(g, t, W / 2, H * (0.09 + i * 0.075), H * 0.062, "#b01c28", W * 0.84, "900"),
  );
  const x = W / 2,
    y = H * 0.62,
    r = W * 0.3;
  disc(g, x, y, r, r, "#4f86c0");
  g.fillStyle = "#f4f8fb";
  g.beginPath();
  g.moveTo(x - r * 0.8, y + r * 0.2);
  g.lineTo(x - r * 0.1, y - r * 0.75);
  g.lineTo(x + r * 0.8, y + r * 0.2);
  g.fill();
  g.fillStyle = "#a5262b";
  for (const [k, s] of [
    [0, 0.8],
    [0.28, 0.58],
    [0.52, 0.36],
  ]) {
    g.beginPath();
    g.moveTo(x - r * s, y + r * (0.62 - k));
    g.lineTo(x + r * s, y + r * (0.62 - k));
    g.lineTo(x + r * s * 0.6, y + r * (0.42 - k));
    g.lineTo(x - r * s * 0.6, y + r * (0.42 - k));
    g.fill();
  }
  text(g, "BHAT-BHATENI", W / 2, H * 0.87, H * 0.055, "#b01c28", W * 0.9, "900");
  text(g, "SUPER STORE", W / 2, H * 0.93, H * 0.04, "#7d2a1c", W * 0.8);
};

export function bhatBhateni(view, w) {
  const T = new Site(w, BHAT_BHATENI.x, BHAT_BHATENI.z, BHAT_BHATENI.yaw),
    B = T.B,
    A = new Boards(0.14, 0.8),
    SILVER = 0x93a2ae,
    PALE = 0xd3d9dc,
    H = 27;

  // the brick yard: level behind the fence, then it follows the ground to the road, open for the cars of the customers
  B.add("paving", box(36, 0.8, 12.6), 0xb98f80, 0, -0.33, 6.2);
  const yard = new THREE.PlaneGeometry(36, 16, 36, 16).rotateX(-Math.PI / 2).translate(0, 0, 20.4),
    P = yard.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const [x, z] = [P.getX(i), P.getZ(i)];
    P.setY(i, lerp(0.07, T.ground(x, z) + 0.15, Math.min(1, (z - 12.4) / 5)));
  }
  yard.computeVertexNormals();
  B.add("paving", yard, 0xb98f80);
  block(B, "sheet", SILVER, [-15.6, 15.8], [-0.6, 25.6], [-34, -0.6]);
  block(B, "sheet", SILVER, [-4.7, 15.8], [25.6, H], [-34, -0.6]);
  block(B, "paving", 0xd9d3c8, [-4.4, 15.4], [H, H + 0.1], [-33.6, -1]);
  // long bands of windows on the other three sides
  for (const y of [8, 12.6, 17.2, 21.8]) {
    for (const x of [-15.62, 15.82]) block(B, "room", GLASS, [x - 0.06, x + 0.06], [y, y + 2.6], [-31, -3]);
    block(B, "room", GLASS, [-13, 13], [y, y + 2.6], [-34.08, -33.9]);
  }

  // left: one high wall of blue glass, held by a silver frame
  curtain(B, 0x4d93bd, [-15.7, -8.2], [6.2, 23.2], 0.5, 1.5, 1.6);
  block(B, "sheet", SILVER, [-16.2, -4.7], [23.2, 25.8], [-0.6, 1.5]);
  block(B, "sheet", SILVER, [-7.6, -4.7], [0, 23.2], [-0.6, 1.1]);
  block(B, "sheet", SILVER, [-16.2, -15.7], [6.2, 23.2], [-0.6, 0.7]);
  B.add("satin", cyl(0.24, 0.24, 18, 12), 0xf1efe6, -8.2, 14.2, 1.1);
  for (const y of [6.6, 21.4]) B.add("satin", cyl(0.26, 0.26, 1.6, 12), 0xd9b83a, -8.2, y, 1.1);

  // middle: four floors of windows between pale bands, and the banner in its own frame
  curtain(B, 0x4d93bd, [-4.7, 11], [7.6, 11.6], 0.05, 1.5, 1.4);
  for (const y of [13.2, 17.7, 22.2]) curtain(B, 0x4d93bd, [-4.7, 11], [y, y + 3], 0.05, 1.5, 1.5);
  for (const y of [6.2, 11.7, 16.3, 20.8]) block(B, "sheet", PALE, [-4.7, 11], [y, y + 1.35], [-0.6, 0.2]);
  block(B, "sheet", SILVER, [-0.6, 7.2], [11.7, H], [-0.6, 0.8]);
  B.add("satin", box(6.1, 14, 0.12), 0x2a3b48, 3.3, 19.2, 0.82);
  A.add(5.7, 13.6, welcome, 3.3, 19.2, 0.92, 0, 48);
  block(B, "sheet", SILVER, [-4.7, 11], [25.2, H], [-0.6, 0.3]);

  // right: a second, narrow wall of glass between two silver piers
  block(B, "sheet", SILVER, [10.8, 12.5], [0, H + 1], [-0.6, 1.2]);
  curtain(B, 0x4d93bd, [12.5, 15.1], [3.8, H - 0.6], 0.7, 1.3, 1.6);
  block(B, "sheet", SILVER, [15.1, 16.3], [0, H + 1], [-0.6, 1.2]);
  block(B, "sheet", SILVER, [12.5, 15.1], [H - 0.6, H + 1], [-0.6, 1]);

  // the flat gable on the roof
  for (const s of [-1, 1]) {
    B.add("sheet", box(8.8, 0.9, 1.4), SILVER, 3.2 + s * 4.6, H + 2.5, -0.2, 0, 0, -s * 0.3);
    B.add("room", box(7.4, 1.5, 0.2), 0x4d93bd, 3.2 + s * 4.4, H + 1.1, -0.5, 0, 0, -s * 0.16);
  }
  block(B, "sheet", PALE, [1.7, 4.7], [H, H + 4.6], [-1, 0.8]);

  // ground floor: doors, the flat roof over the drive, and the lit name over the way in
  curtain(B, 0x50636b, [-4.6, 10.7], [0.1, 5.2], 0.0, 1.7, 2.6);
  block(B, "sheet", SILVER, [-5.4, 10.6], [5.3, 6.2], [0, 6]);
  for (const x of [-4.8, 2.6, 10]) B.add("satin", box(0.5, 5.4, 0.5), PALE, x, 2.6, 5.5);
  block(B, "sheet", SILVER, [-16.4, -5.6], [5.5, 6.6], [0, 5]);
  curtain(B, 0x6b7a78, [-15.4, -7.8], [0.1, 3.6], 0.6, 1.9, 3.5);
  B.add("satin", box(9.6, 1.5, 0.2), 0xe9dcae, -11, 4.6, 4.7);
  A.add(9.4, 1.35, plain("#efe2b4", "#a5201c", "BHAT-BHATENI SUPER STORE", "स्वागतम्"), -11, 4.6, 4.82, 0, 90);
  for (const x of [-15.8, -6.2]) B.add("satin", box(0.5, 5.5, 0.5), 0x8a9aa6, x, 2.7, 4.5);
  for (let x = -14; x < 10; x += 4) B.add("lamp", ball(0.16, 0.06, 0.16, 8), 0xfff1d6, x, 5.24, 3);

  // the blue fence with orange pillars, open where the cars go in and out
  const Z = 12,
    posts = [];
  for (const [x0, x1] of [
    [-17.6, -11],
    [-3.4, 4],
    [11, 17.6],
  ]) {
    block(B, "matte", 0xb9b2a6, [x0, x1], [-0.3, 0.45], [Z - 0.12, Z + 0.12]);
    for (const y of [0.75, 1.75]) block(B, "metal", 0x2a5f95, [x0, x1], [y, y + 0.06], [Z - 0.03, Z + 0.03]);
    for (let x = x0; x <= x1; x += 0.24) B.add("metal", box(0.035, 1.5, 0.035), 0x2a5f95, x, 1.18, Z);
    for (const x of [x0, x1]) {
      B.add("matte", box(0.6, 2.5, 0.6), 0xb0603c, x, 1.1, Z);
      B.add("lamp", ball(0.2, 0.24, 0.2, 10), 0xfff1d6, x, 2.6, Z);
      T.lamp(x, 2.7, Z);
    }
    for (let x = x0 + 0.6; x < x1; x += 0.9) posts.push([x, Z, 0.45]);
    for (let x = x0 + 1.4; x < x1 - 0.6; x += 2) {
      // little conifers in a row behind it
      for (const [y, r] of [
        [0.9, 0.62],
        [1.5, 0.5],
        [2.05, 0.34],
      ])
        B.add("leaf", clump(r, x + y), 0x33662f, x, y, Z - 1.3);
    }
  }
  for (const x of [-11, 0, 8]) T.lamp(x, 5.1, 4);
  T.solid("_bbInit", posts, [[-15.7, -34, 16, 0.4, 2.7]]);
  return T.done(view, A);
}
