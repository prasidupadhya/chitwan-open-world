// The golden Buddha of the Narayani riverbank, sculpted after photographs of the real statue.
// Metres, y up from the seat, looking to +z: his right hand is at -x, on your left.
// Fold lines were measured in photographs taken from below, so they use p = y + 0.2 z, the height as you see it from there.

import * as THREE from "three";
import { along, egg, join, limb, melt, read, sheet, skin, smooth, standing } from "./sculpt.js";
import { fitted } from "./materials.js";
import { TAU, clamp, lerp } from "./world.js";

const GOLD = new THREE.Color(0xdcbf45),
  // gold leaf in a crease is dull and brown
  aged = (k) => [k, k ** 1.25, k ** 1.9],
  gilt = (k) => {
    const [r, g, b] = aged(k);
    return [GOLD.r * r, GOLD.g * g, GOLD.b * b];
  },
  bell = (d, w) => Math.exp(-(d / w) * (d / w)),
  // how far v is from the nearest line, when there is one every s
  near = (v, s) => (v / s - Math.round(v / s)) * s;

// ---------- body ----------
const body = (x, y, z) => {
  const m = Math.abs(x);
  let d = melt(egg(x, y, z, 0, 1.16, -0.02, 0.8, 0.6, 0.45), egg(x, y, z, 0, 0.45, 0.02, 0.76, 0.8, 0.5), 0.2);
  d = melt(d, limb(x, y, z, [-0.7, 1.41, -0.05, 0.265], [0.7, 1.41, -0.05, 0.265]), 0.2);
  d = melt(d, limb(x, y, z, [0, 1.38, -0.05, 0.36], [0, 2.1, -0.01, 0.3]), 0.16); // neck
  d = melt(d, egg(x, y, z, -0.4, 1.25, 0.26, 0.34, 0.24, 0.17), 0.12); // bare breast
  d = melt(d, limb(x, y, z, [-0.84, 1.36, -0.05, 0.255], [-1.0, 0.24, 0.0, 0.225]), 0.1);
  d = melt(d, limb(x, y, z, [0.84, 1.36, -0.05, 0.265], [1.07, 0.26, 0.05, 0.3]), 0.2);
  d = melt(d, limb(x, y, z, [0.62, 1.2, 0.06, 0.3], [0.68, 0.28, 0.16, 0.42]), 0.3); // the robe spans from arm to chest
  d = melt(d, limb(x, y, z, [1.07, 0.24, 0.08, 0.29], [0.62, 0.05, 0.84, 0.17]), 0.18); // sleeve down to the lap
  d = melt(d, egg(x, y, z, 0.62, 0.2, 0.42, 0.42, 0.34, 0.44), 0.25);
  d = melt(d, egg(x, y, z, 0, -0.06, 0.5, 0.95, 0.24, 0.55), 0.2);
  // legs crossed in the lotus seat
  d = melt(d, limb(m, y, z, [0.5, -0.12, 0.1, 0.3], [1.2, -0.12, 0.4, 0.22]), 0.16);
  d = melt(d, limb(x, y, z, [-1.18, -0.12, 0.42, 0.22], [0.4, -0.12, 1.02, 0.15]), 0.12);
  return melt(d, limb(x, y, z, [1.18, -0.14, 0.42, 0.22], [-0.4, -0.18, 1.0, 0.15]), 0.12);
};

const EDGE = [
    [0.3, -1.6],
    [0.6, -0.97],
    [0.84, -0.64],
    [1.07, -0.37],
    [1.28, -0.185],
    [1.56, 0.0],
    [1.76, 0.24],
  ],
  FLAP = [
    [0.65, -0.36],
    [0.8, -0.28],
    [0.9, -0.23],
    [0.97, -0.18],
    [1.14, -0.09],
    [1.4, 0.03],
    [1.61, 0.17],
    [1.78, 0.32],
  ],
  HEM = [
    [0, 0.93],
    [0.18, 0.9],
    [0.36, 0.76],
    [0.6, 0.7],
    [0.8, 0.71],
    [1, 0.76],
  ],
  SWEEP = [
    [0.3, 0.12],
    [0.48, 0.35],
    [0.61, 0.56],
    [0.87, 0.72],
    [1.15, 0.8],
    [1.55, 0.74],
  ],
  PLEATS = 5;

// the robe lies round the foot of the neck
const offNeck = (x, y, z) => 1 - smooth(1.62, 1.68, y) * smooth(0.42, 0.38, Math.hypot(x, z + 0.04));

// one fold: a soft pillow of cloth and the sharp line where the next one starts
const fold = (v, s, w, deep) => 0.22 * deep * Math.cos((v / s) * TAU + Math.PI) - deep * bell(near(v, s), w);

/** Height of the cloth and of small forms on the skin. */
const cloth = (x, y, z) => {
  const ring = -0.014 * bell(y - 1.84, 0.012); // one line round the neck
  if (y > 1.78) return ring;
  const p = y + 0.2 * Math.max(z, 0),
    e = x - read(EDGE, p),
    robe = smooth(-0.014, 0.014, e) * smooth(-0.84, -0.76, x) * offNeck(x, y, z),
    front = smooth(-0.12, 0.02, z);
  let h = 0;
  if (robe < 1 && z > 0) {
    // crease below the breast, nipple, collarbone
    const under = 1.15 + 0.9 * Math.max(x + 0.5, 0) ** 2;
    h -= 0.024 * bell(p - under, 0.022) * smooth(-0.74, -0.6, x) * smooth(-0.08, -0.2, x);
    h += 0.014 * bell(Math.hypot(x + 0.41, p - 1.41), 0.024);
    h += 0.012 * bell(p - 1.69 - 0.05 * (x + 0.4), 0.035) * smooth(-0.08, -0.2, x) * smooth(-0.75, -0.55, x);
    h *= 1 - robe;
  }
  if (y < 0.04 || robe === 0) return h;
  let f = 0;
  // long folds that fall from the left shoulder to the right hip
  const dx = x - 0.69,
    dy = 1.9 - p,
    r = Math.hypot(dx, dy),
    sweep = read(SWEEP, p),
    fan = 1 - smooth(-0.36, -0.1, x - sweep),
    arm = smooth(-0.06, 0.1, x - lerp(0.62, 0.83, clamp((p - 0.3) / 0.8, 0, 1)));
  if (fan > 0) f += fan * fold(Math.atan2(-dx, dy) + 0.03, 0.112, 0.011 / Math.max(r, 0.4), 0.017);
  // folds that swing down beside the arm
  if (fan < 1 && arm < 1) f += (1 - fan) * (1 - arm) * fold(x - sweep, 0.09, 0.012, 0.017);
  // rings of cloth round the arm
  if (arm > 0) {
    const a = x - lerp(1.14, 1.0, clamp(p / 1.4, 0, 1)),
      ring = p + (a < 0 ? 4.2 * a * a : 1.1 * a * a),
      q = ring / 0.155 - Math.floor(ring / 0.155);
    // each ring of cloth slides out from under the one above
    f +=
      arm *
      0.015 *
      (q < 0.86 ? (q / 0.86) ** 2 : 1 - smooth(0.86, 1, q)) *
      smooth(1.42, 1.3, ring) *
      smooth(0.02, 0.2, p) *
      smooth(-0.42, -0.1, z) *
      smooth(-0.44, -0.26, a);
  }
  f *= smooth(0.08, 0.24, y);
  h += robe * smooth(0.04, 0.16, y) * (0.024 + f * lerp(1, 0.25, smooth(1.5, 1.75, p)) + 0.012 * bell(e - 0.03, 0.02));
  // the pleated end of the robe, thrown over the shoulder
  const l = read(FLAP, p),
    u = (x - l) / (0.67 - l);
  if (u > -0.1 && u < 1.1 && front > 0) {
    const hem = read(HEM, u) + 0.022 * Math.sin(u * PLEATS * TAU),
      on = smooth(-0.03, 0.03, u) * smooth(1.025, 0.985, u) * smooth(-0.012, 0.012, p - hem) * front;
    if (on > 0) {
      const q = u * PLEATS - Math.floor(u * PLEATS),
        pleat = q < 0.12 ? 1 - q / 0.12 : (q - 0.12) / 0.88;
      h = lerp(h, 0.062 + 0.03 * pleat * pleat + 0.02 * bell(p - hem, 0.09), on);
    }
  }
  return h;
};

/** The part of the cloth that the grid itself can show. The rest is drawn by a map of normals. */
const drape = (x, y, z) => {
  const p = y + 0.2 * Math.max(z, 0),
    l = read(FLAP, p),
    u = (x - l) / (0.67 - l),
    robe = smooth(-0.04, 0.04, x - read(EDGE, p)) * smooth(-0.84, -0.76, x) * offNeck(x, y, z) * smooth(0.02, 0.14, y),
    arm = smooth(0.8, 0.95, x) * smooth(0.02, 0.2, p);
  return (
    robe * 0.024 +
    0.045 *
      smooth(-0.06, 0.06, u) *
      smooth(1.05, 0.95, u) *
      smooth(-0.03, 0.03, p - read(HEM, u)) *
      smooth(-0.12, 0.05, z) +
    (arm > 0 ? arm * (cloth(x, y, z) - 0.024) * 0.5 : 0)
  );
};

/**
 * Paints what is too fine for the grid of the torso: the direction and the shade of the skin, for every speck of it.
 * Stops for breath after every few rows, so that the game can go on meanwhile.
 */
function* carve(g, cols, rows, W, H) {
  const P = g.attributes.position.array,
    N = g.attributes.normal.array,
    C = g.attributes.color.array,
    h = new Float32Array(W * H),
    pos = new Float32Array(W * H * 3),
    nor = new Uint8Array(W * H * 4),
    col = new Uint8Array(W * H * 4),
    mix = (A, i, j, fi, fj, c) => {
      const a = (j * (cols + 1) + i) * 3 + c,
        b = a + (cols + 1) * 3;
      return (A[a] * (1 - fi) + A[a + 3] * fi) * (1 - fj) + (A[b] * (1 - fi) + A[b + 3] * fi) * fj;
    },
    cell = (v, n, m) => {
      const t = clamp(((v + 0.5) / n) * m, 0, m - 1e-4);
      return [Math.floor(t), t % 1];
    };
  for (let y = 0; y < H; y++) {
    if (y % 4 === 3) yield;
    const [j, fj] = cell(y, H, rows);
    for (let x = 0; x < W; x++) {
      const [i, fi] = cell(x, W, cols),
        o = y * W + x;
      for (let c = 0; c < 3; c++) pos[o * 3 + c] = mix(P, i, j, fi, fj, c);
      h[o] = cloth(pos[o * 3], pos[o * 3 + 1], pos[o * 3 + 2]);
    }
  }
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    n = new THREE.Vector3(),
    at = (x, y) => y * W + ((x + W) % W);
  for (let y = 0; y < H; y++) {
    if (y % 4 === 3) yield;
    const [j, fj] = cell(y, H, rows);
    for (let x = 0; x < W; x++) {
      const [i, fi] = cell(x, W, cols),
        o = y * W + x,
        l = x ? o - 1 : o,
        r = x < W - 1 ? o + 1 : o,
        d = y ? o - W : o,
        u = y < H - 1 ? o + W : o;
      n.set(mix(N, i, j, fi, fj, 0), mix(N, i, j, fi, fj, 1), mix(N, i, j, fi, fj, 2)).normalize();
      a.set(pos[r * 3] - pos[l * 3], pos[r * 3 + 1] - pos[l * 3 + 1], pos[r * 3 + 2] - pos[l * 3 + 2]);
      b.set(pos[u * 3] - pos[d * 3], pos[u * 3 + 1] - pos[d * 3 + 1], pos[u * 3 + 2] - pos[d * 3 + 2]);
      // the two directions along the smooth skin, then lifted by the height of the cloth
      a.addScaledVector(n, h[r] - h[l] - a.dot(n));
      b.addScaledVector(n, h[u] - h[d] - b.dot(n));
      a.cross(b).normalize();
      if (!(a.lengthSq() > 0.5)) a.copy(n);
      nor.set([a.x * 127.5 + 127.5, a.y * 127.5 + 127.5, a.z * 127.5 + 127.5, 255], o * 4);
      // lower than what is round it: a crease, or the foot of an edge
      const R = Math.round(W / 110),
        S = Math.round(H / 90),
        low =
          (h[at(x - R, y)] + h[at(x + R, y)] + h[Math.max(y - S, 0) * W + x] + h[Math.min(y + S, H - 1) * W + x]) / 4 -
          h[o],
        k = mix(C, i, j, fi, fj, 0) * clamp(1 - 34 * low, 0.32, 1.06);
      gilt(k).forEach((v, c) => (col[o * 4 + c] = 255 * clamp(v, 0, 1) ** (1 / 2.2)));
      col[o * 4 + 3] = 255;
    }
  }
  return [col, nor];
}
const finish = (it) => {
  let r;
  do r = it.next();
  while (!r.done);
  return r.value;
};
const picture = (D, W, H) => {
  const t = new THREE.DataTexture(D, W, H);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};

// ---------- right hand, raised without fear ----------
const HAND = -0.785,
  FINGERS = [
    // x, foot, tip, radius: little finger to index finger
    [-0.985, 1.6, 2.1, 0.061],
    [-0.855, 1.62, 2.21, 0.065],
    [-0.721, 1.62, 2.255, 0.067],
    [-0.588, 1.62, 2.205, 0.065],
  ];
const palm = (x, y, z) => {
  // a flat slab with round edges, narrower at the wrist
  const w = lerp(0.12, 0.2, smooth(1.26, 1.6, y));
  let d =
    Math.hypot(
      Math.max(Math.abs(x - HAND) - w, 0),
      Math.max(Math.abs(y - 1.5) - 0.185, 0),
      Math.max(Math.abs(z - 0.638), 0),
    ) - 0.058;
  d = melt(d, limb(x, y, z, [-0.9, 1.3, 0.665, 0.075], [-0.98, 1.54, 0.655, 0.045]), 0.12);
  return melt(d, limb(x, y, z, [-0.7, 1.28, 0.67, 0.09], [-0.585, 1.49, 0.685, 0.078]), 0.13); // ball of the thumb
};
const forearm = (x, y, z) =>
  melt(
    melt(
      limb(x, y, z, [-0.98, 0.08, 0.3, 0.225], [-0.8, 1.18, 0.6, 0.155]),
      egg(x, y, z, -0.95, 0.42, 0.38, 0.25, 0.42, 0.24),
      0.1,
    ),
    palm(x, y, z),
    0.12,
  );
function rightHand(k) {
  const P = [];
  for (const [y, z] of [
    [-0.16, 0.3],
    [0.0, 0.31],
    [0.2, 0.34],
    [0.4, 0.4],
    [0.6, 0.45],
    [0.8, 0.5],
    [0.95, 0.54],
    [1.05, 0.57],
    [1.1, 0.585],
    [1.15, 0.595],
    [1.2, 0.605],
    [1.26, 0.62],
    [1.32, 0.63],
    [1.38, 0.63],
    [1.44, 0.63],
    [1.5, 0.63],
    [1.56, 0.63],
    [1.6, 0.635],
    [1.64, 0.64],
    [1.68, 0.645],
  ])
    P.push([lerp(-0.985, HAND, smooth(-0.1, 1.25, y)), y, z]);
  // a hand is flat: more rays go to its narrow sides
  const flat = (a) => a + 0.24 * Math.sin(2 * a),
    parts = [
      skin(
        forearm,
        along(P, [0, 0, 1], 3).map((r) => ({ ...r, u: [1, 0, 0], v: [0, 0, 1], w: [0, 1, 0] })),
        Math.round(38 * k),
        {
          reach: 0.42,
          inward: 1,
          warp: flat,
          paint: (x, y, z, o) => {
            // the lines of the hand
            const v = Math.abs(x + 0.8) * 0.75,
              c =
                z > 0.66 && y > 1.36
                  ? 0.3 * bell(y - 1.4 - v, 0.022) + 0.2 * bell(y - 1.6 - 0.12 * (x + 0.8), 0.012)
                  : 0;
            return gilt((0.5 + 0.5 * smooth(0.25, 0.95, o)) * (1 - c));
          },
        },
      ),
    ];
  const digit = (axis, r, joints) => {
    const shape = (x, y, z) => {
        let d = 1;
        for (let i = 1; i < axis.length; i++) d = Math.min(d, limb(x, y, z, axis[i - 1], axis[i]));
        return melt(d, palm(x, y, z), 0.035);
      },
      a = new THREE.Vector3(...axis[0]),
      rows = [];
    for (let i = 1; i < axis.length; i++) {
      const b = new THREE.Vector3(...axis[i]),
        cuts = i === 1 ? [0, 0.12, 1] : [0, 1];
      for (const j of joints) for (const o of [-0.022, 0, 0.022]) cuts.push((j + o - a.y) / (b.y - a.y));
      cuts.sort((p, q) => p - q);
      for (const t of cuts) if (t >= 0 && t <= 1 && (t > 0 || i === 1)) rows.push(a.clone().lerp(b, t).toArray());
      a.copy(b);
    }
    parts.push(
      skin(
        shape,
        // the root stays under the skin of the palm
        along(rows, [0, 0, 1], 3).map((q, i) => ({ ...q, most: r * (i ? 1.2 : 0.4) })),
        Math.max(8, Math.round(11 * k)),
        {
          paint: (x, y, z, o) => {
            let c = 0.62 + 0.38 * smooth(0.2, 0.9, o);
            if (z > axis[0][2]) for (const j of joints) c *= 1 - 0.5 * bell(y - j, 0.014);
            return gilt(c);
          },
        },
      ),
    );
  };
  for (const [x, foot, tip, r] of FINGERS) {
    const L = tip - foot;
    digit(
      [
        [x, foot, 0.645, r],
        [x, foot + L * 0.55, 0.655, r],
        [x, tip - r * 0.93, 0.645, r * 0.93],
      ],
      r,
      [foot + L * 0.14, foot + L * 0.46, foot + L * 0.74],
    );
  }
  digit(
    [
      [-0.6, 1.44, 0.69, 0.082],
      [-0.505, 1.64, 0.71, 0.07],
      [-0.415, 1.83, 0.7, 0.05],
    ],
    0.078,
    [1.63],
  );
  return parts;
}

// ---------- left hand in the lap, holding the alms bowl ----------
function leftHand(k) {
  const palmL = (x, y, z) =>
      melt(
        limb(x, y, z, [0.72, 0.06, 0.8, 0.12], [0.5, 0.045, 1.0, 0.1]),
        egg(x, y, z, 0.38, 0.03, 1.04, 0.2, 0.075, 0.16),
        0.1,
      ),
    paint = (x, y, z, o) => gilt(0.5 + 0.5 * smooth(0.25, 0.95, o)),
    parts = [],
    digit = (axis, reach) => {
      const shape = (x, y, z) => {
          let d = 1;
          for (let i = 1; i < axis.length; i++) d = Math.min(d, limb(x, y, z, axis[i - 1], axis[i]));
          return melt(d, palmL(x, y, z), 0.05);
        },
        c = new THREE.CatmullRomCurve3(axis.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      parts.push(
        skin(
          shape,
          along(
            c.getPoints(7).map((p) => p.toArray()),
            [0, 1, 0],
            3,
          ).map((r, i) => ({ ...r, most: i ? reach : 0.03 })),
          Math.max(7, Math.round(9 * k)),
          { paint },
        ),
      );
    };
  digit(
    [
      [0.68, 0.06, 0.82, 0.12],
      [0.6, 0.05, 0.93, 0.115],
      [0.42, 0.035, 1.03, 0.09],
      [0.3, 0.03, 1.06, 0.07],
    ],
    0.2,
  );
  for (let i = 0; i < 3; i++)
    digit(
      [
        [0.4, 0.03, 0.98 + i * 0.075, 0.056],
        [0.1, 0.0, 1.0 + i * 0.078, 0.055],
        [-0.2 + i * 0.03, 0.015, 0.99 + i * 0.075, 0.044],
      ],
      0.072,
    );
  // the thumb lies against the front of the bowl
  digit(
    [
      [0.52, 0.07, 1.04, 0.085],
      [0.34, 0.12, 1.14, 0.07],
      [0.1, 0.2, 1.15, 0.046],
    ],
    0.11,
  );
  return parts;
}

// ---------- head ----------
const head = (x, y, z) => {
  const m = Math.abs(x);
  let d = melt(egg(x, y, z, 0, 2.5, -0.02, 0.425, 0.45, 0.45), egg(x, y, z, 0, 2.265, 0.03, 0.41, 0.31, 0.385), 0.12);
  d = melt(d, egg(m, y, z, 0.215, 2.2, 0.17, 0.19, 0.185, 0.2), 0.1); // full cheeks
  d = melt(d, egg(x, y, z, 0, 2.085, 0.325, 0.13, 0.075, 0.1), 0.09); // chin
  // the hollow between brow and nose, and the lid that fills it
  d += 0.05 * bell(Math.hypot((m - 0.175) / 0.125, (y - 2.555) / 0.075), 1) * smooth(0.1, 0.3, z);
  d = melt(d, egg(m, y, z, 0.2, 2.485, 0.315, 0.13, 0.085, 0.105), 0.04);
  d += 0.012 * bell(y - 2.445, 0.02) * bell(m - 0.2, 0.12) * smooth(0.1, 0.3, z);
  // nose
  d = melt(d, limb(x, y, z, [0, 2.64, 0.385, 0.03], [0, 2.38, 0.48, 0.05]), 0.075);
  d = melt(d, egg(m, y, z, 0.05, 2.355, 0.44, 0.042, 0.036, 0.055), 0.03);
  // lips on a soft mound
  d = melt(d, egg(x, y, z, 0, 2.225, 0.35, 0.17, 0.1, 0.08), 0.08);
  d = melt(d, egg(m, y, z, 0.045, 2.25, 0.415, 0.08, 0.024, 0.032), 0.014);
  d = melt(d, egg(x, y, z, 0, 2.21, 0.415, 0.08, 0.025, 0.034), 0.012);
  // line below the chin
  return d + 0.012 * bell(y + 0.2 * z - 2.085 - 0.35 * x * x, 0.014) * smooth(0.05, 0.2, z) * smooth(0.34, 0.24, m);
};
// where the hair ends: tilt in degrees seen from the middle of the head, by degrees away from the nose
const HAIRLINE = [
    [0, 36],
    [28, 34.5],
    [42, 26],
    [55, 11],
    [66, -5],
    [78, -20],
    [92, -24],
    [115, -34],
    [140, -42],
    [180, -45],
  ],
  CROWN = 2.5;
const hair = (x, y, z) =>
  melt(egg(x, y, z, 0, 2.5, -0.03, 0.475, 0.5, 0.5), egg(x, y, z, 0, 2.9, -0.05, 0.325, 0.3, 0.325), 0.065);

function face(k) {
  return skin(
    head,
    standing(
      [
        [1.95, -38, 4],
        [2.1, -8, 10],
        [2.3, 0, 19],
        [2.62, 0, 7],
        [2.72, 14, 2],
        [2.8, 20, 1],
      ],
      k,
    ),
    Math.round(52 * k),
    {
      warp: (a) => a * (0.44 + 0.56 * (a / Math.PI) ** 2),
      reach: 0.8,
      inward: 1,
      paint: (x, y, z, o) => aged(0.55 + 0.45 * smooth(0.15, 0.85, o)),
      uv: (x, y) => [x + 0.5, y - 1.9],
    },
  );
}

function ears(k) {
  const parts = [];
  for (const s of [-1, 1]) {
    const shape = (x, y, z) => {
      x *= s;
      // turned a little to the front, as on the statue
      const d = melt(
        egg(x, y, z, 0.47, 2.33, 0.0, 0.075, 0.165, 0.085),
        limb(x, y, z, [0.46, 2.17, 0.025, 0.046], [0.475, 1.83, 0.05, 0.062]),
        0.05,
      );
      return Math.max(d, 1.775 - y); // cut straight at the bottom
    };
    // the bowl of the ear and the long slit in the lobe
    const bowl = (x, y, z) => {
      const front = smooth(0.0, 0.05, z);
      x *= s;
      return -0.03 * front * smooth(1.3, 0.3, Math.hypot((x - 0.466) / 0.045, (y - 2.33) / 0.12));
    };
    const P = [];
    for (let i = 0; i <= 16; i++) {
      const y = lerp(1.79, 2.48, 1 - (1 - i / 16) ** 1.25);
      P.push([
        s *
          read(
            [
              [1.8, 0.472],
              [2.2, 0.462],
              [2.5, 0.468],
            ],
            y,
          ),
        y,
        read(
          [
            [1.8, 0.058],
            [2.2, 0.03],
            [2.4, 0],
          ],
          y,
        ),
      ]);
    }
    const rows = along(P, [0, 0, 1], 3);
    for (const e of [-0.6, -1.569]) rows.unshift({ ...rows[0], e });
    rows.sort((a, b) => a.o[1] - b.o[1] || a.e - b.e);
    parts.push(
      skin(shape, rows, Math.round(16 * k), {
        reach: 0.2,
        warp: (a) => a - 0.35 * Math.sin(a),
        bump: bowl,
        paint: (x, y, z, o) => gilt((0.5 + 0.5 * smooth(0.2, 0.9, o)) * (1 + 12 * bowl(x, y, z))),
      }),
    );
  }
  return parts;
}

/** Curls like small snail shells, as a map of slopes. Rows of the picture are even steps of tilt from -50 to 90 degrees. */
function curls(w = 1024, h = 512) {
  const H = new Float32Array(w * h),
    D = new Uint8Array(w * h * 4),
    ROWS = 34,
    y1 = h / ROWS;
  for (let j = 0; j < h; j++) {
    for (const row of [Math.floor(j / y1) - 1, Math.floor(j / y1), Math.floor(j / y1) + 1]) {
      const tilt = ((((row + 0.5) / ROWS) * 140 - 50) * Math.PI) / 180,
        n = Math.max(4, Math.round((TAU * Math.cos(tilt)) / 0.076)),
        x1 = w / n,
        v = (j + 0.5) / y1 - row - 0.5;
      for (let i = 0; i < w; i++) {
        const q = i / x1 + (row & 1) * 0.5,
          u = q - Math.floor(q) - 0.5,
          r = Math.hypot(u, v) / 0.6;
        if (r >= 1) continue;
        const e = Math.sqrt(1 - r * r) * (1 + 0.13 * Math.cos(Math.atan2(v, u) + r * 11)),
          o = j * w + i;
        if (e > H[o]) H[o] = e;
      }
    }
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const at = (a, b) => H[clamp(b, 0, h - 1) * w + ((a + w) % w)],
        dx = (at(i - 1, j) - at(i + 1, j)) * 3.2,
        dy = (at(i, j - 1) - at(i, j + 1)) * 3.2,
        l = Math.hypot(dx, dy, 1);
      D.set([(dx / l) * 127 + 128, (dy / l) * 127 + 128, (1 / l) * 127 + 128, 255], (j * w + i) * 4);
    }
  const t = picture(D, w, h);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function hairCap(k) {
  const cols = Math.round(46 * k),
    n = Math.round(17 * k),
    o = [0, CROWN, 0],
    rays = [];
  // rows run from the crown down to the hairline, the last one turns in to the skin
  const grid = sheet(
    cols,
    n + 1,
    (i, j) => {
      const a = Math.PI - (i / cols) * TAU,
        end = (read(HAIRLINE, Math.abs(a * 180) / Math.PI) * Math.PI) / 180,
        e = lerp(Math.PI / 2 - 1e-3, end, Math.min(j / n, 1) ** 0.9),
        c = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
      let t = 0.9;
      for (let q = 0; q < 30; q++) {
        const d = hair(o[0] + c[0] * t, o[1] + c[1] * t, o[2] + c[2] * t);
        if (d < 0.001) break;
        t -= d * 0.9;
      }
      if (j > n) t -= 0.1;
      rays[j * (cols + 1) + i] = [a, j > n ? e - 0.03 : e];
      return [c[0] * t, CROWN + c[1] * t, c[2] * t, 1, 1, 1];
    },
    (i, j) => {
      const [a, e] = rays[j * (cols + 1) + i];
      return [a / TAU + 0.5, ((e * 180) / Math.PI + 50) / 140];
    },
  );
  // smooth normals from the shape itself, also where the sheet closes at the back
  const P = grid.attributes.position,
    N = grid.attributes.normal;
  for (let i = 0; i < (n + 1) * (cols + 1); i++) {
    const [x, y, z] = [P.getX(i), P.getY(i), P.getZ(i)],
      d = hair(x, y, z),
      v = new THREE.Vector3(hair(x + 0.01, y, z) - d, hair(x, y + 0.01, z) - d, hair(x, y, z + 0.01) - d).normalize();
    N.setXYZ(i, v.x, v.y, v.z);
  }
  return grid;
}

/** Colours of the face. The picture is laid on from the front, one metre wide: x -0.5..0.5, y 1.9..2.9. */
function facePaint() {
  const S = 1024,
    make = (draw) => {
      const c = document.createElement("canvas");
      c.width = c.height = S;
      const g = c.getContext("2d");
      // metres on the statue, y up
      g.setTransform(S, 0, 0, -S, S / 2, S * 2.9);
      draw(g);
      const t = new THREE.CanvasTexture(fitted(c));
      t.anisotropy = 8;
      return t;
    };
  const both = (g, f) => {
    for (const s of [1, -1]) {
      g.save();
      g.scale(s, 1);
      f();
      g.restore();
    }
  };
  // glossy: the same shapes in one flat tone, to tell paint from metal
  const draw = (g, plain) => {
    const ink = (c) => (g.fillStyle = g.strokeStyle = plain || c);
    both(g, () => {
      // brows: long thin arches, strongest beside the nose
      ink("#1c2420");
      g.beginPath();
      g.moveTo(0.034, 2.612);
      g.bezierCurveTo(0.09, 2.655, 0.15, 2.69, 0.215, 2.682);
      g.bezierCurveTo(0.275, 2.672, 0.318, 2.61, 0.338, 2.52);
      g.bezierCurveTo(0.312, 2.6, 0.27, 2.658, 0.212, 2.666);
      g.bezierCurveTo(0.155, 2.672, 0.1, 2.64, 0.042, 2.594);
      g.closePath();
      g.fill();
      // eyes: half closed, looking down on you
      const eye = () => {
        g.beginPath();
        g.moveTo(0.098, 2.468);
        g.bezierCurveTo(0.15, 2.492, 0.23, 2.492, 0.326, 2.449);
        g.bezierCurveTo(0.25, 2.441, 0.16, 2.443, 0.098, 2.468);
        g.closePath();
      };
      ink("#e9e6df");
      eye();
      g.fill();
      g.save();
      eye();
      g.clip();
      ink("#14130f");
      g.beginPath();
      g.arc(0.203, 2.476, 0.033, 0, TAU);
      g.fill();
      g.restore();
      ink("#14130f");
      g.lineWidth = 0.009;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(0.094, 2.467);
      g.bezierCurveTo(0.15, 2.494, 0.23, 2.494, 0.335, 2.446);
      g.stroke();
      g.lineWidth = 0.0035;
      g.beginPath();
      g.moveTo(0.098, 2.467);
      g.bezierCurveTo(0.16, 2.441, 0.25, 2.439, 0.328, 2.448);
      g.stroke();
      if (!plain) {
        g.fillStyle = "rgba(84,52,12,.6)";
        g.beginPath();
        g.ellipse(0.04, 2.322, 0.015, 0.007, 0.2, 0, TAU);
        g.fill();
      }
    });
    // the dot between the brows
    ink("#2a1c12");
    g.beginPath();
    g.arc(0, 2.652, 0.0075, 0, TAU);
    g.fill();
    // crimson lips, the corners turned up
    both(g, () => {
      ink("#6d0d22");
      g.beginPath();
      g.moveTo(0, 2.262);
      g.bezierCurveTo(0.02, 2.282, 0.05, 2.276, 0.07, 2.255);
      g.bezierCurveTo(0.09, 2.238, 0.11, 2.234, 0.136, 2.24);
      g.bezierCurveTo(0.112, 2.226, 0.09, 2.224, 0.0, 2.226);
      g.closePath();
      g.fill();
      ink("#8e1431");
      g.beginPath();
      g.moveTo(0, 2.23);
      g.lineTo(0.104, 2.23);
      g.bezierCurveTo(0.08, 2.196, 0.045, 2.188, 0, 2.188);
      g.closePath();
      g.fill();
      ink("#3a0410");
      g.lineWidth = 0.005;
      g.beginPath();
      g.moveTo(0, 2.231);
      g.bezierCurveTo(0.06, 2.226, 0.11, 2.226, 0.134, 2.24);
      g.stroke();
      g.beginPath();
      g.arc(0.135, 2.241, 0.0055, 0, TAU);
      g.fill();
    });
  };
  const map = make((g) => {
    g.fillStyle = `#${GOLD.getHexString()}`;
    g.fillRect(-0.5, 1.9, 1, 1);
    draw(g);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  // green: how rough, blue: how much metal
  const metal = make((g) => {
    g.fillStyle = "rgb(0,255,255)";
    g.fillRect(-0.5, 1.9, 1, 1);
    draw(g, "rgb(0,200,0)");
  });
  return [map, metal];
}

const LOW = -0.07; // the head sits a little lower than it was modelled: a short, strong neck

/**
 * The whole figure in four meshes. pbr: is there a sky to mirror; k: how fine the grid is.
 * Call userData.carve() between frames until it returns true: it chisels the fine folds of the robe, some milliseconds a time.
 */
export function buddhaFigure(pbr, k = 1) {
  const G = new THREE.Group(),
    // gold paint: metal flakes in a clear binder, so for once something between metal and not metal
    leaf = { name: "gold paint", roughness: 0.42, metalness: pbr ? 0.52 : 0.08, vertexColors: true },
    gold = new THREE.MeshStandardMaterial(leaf);
  const rows = standing(
      [
        [-0.34, 0, 2],
        [-0.04, 0, 5],
        [0.24, -10, 9],
        [0.6, -8, 12],
        [1.0, 0, 6],
        [1.14, 14, 6],
        [1.28, 36, 4],
        [1.42, 46, 3],
        [1.58, 30, 2],
        [1.77, 8, 3],
        [2.03, 0, 1],
      ],
      k,
      0,
      0.02,
    ),
    cols = Math.round(58 * k);
  // smooth skin with its shade, carved, then the grid takes the broad drape
  const torso = skin(body, rows, cols, {
    warp: (a) => a - 0.42 * Math.sin(a),
    reach: 2,
    inward: 1,
    paint: (x, y, z, o) => {
      const c = 0.42 + 0.58 * smooth(0.2, 0.9, o);
      return [c, c, c];
    },
  });
  const flat = torso.clone(),
    [w, h] = [128, 96],
    [shade, normals] = finish(carve(flat, cols, rows.length - 1, w, h)).map((D) => picture(D, w, h));
  shade.colorSpace = THREE.SRGBColorSpace;
  {
    const P = torso.attributes.position,
      N = torso.attributes.normal,
      S = cols + 1;
    for (let i = 0; i < P.count; i++) {
      const h = drape(P.getX(i), P.getY(i), P.getZ(i));
      P.setXYZ(i, P.getX(i) + N.getX(i) * h, P.getY(i) + N.getY(i) * h, P.getZ(i) + N.getZ(i) * h);
      torso.attributes.uv.setXY(i, (i % S) / cols, Math.floor(i / S) / (rows.length - 1));
    }
    torso.attributes.color.array.fill(1);
  }
  G.add(
    join(
      [torso],
      new THREE.MeshStandardMaterial({
        ...leaf,
        map: shade,
        normalMap: normals,
        normalMapType: THREE.ObjectSpaceNormalMap,
      }),
    ),
  );
  const jewel = skin(
    (x, y, z) => egg(x, y, z, 0, 3.2, -0.05, 0.05, 0.05, 0.05),
    standing(
      [
        [3.2, -60, 3],
        [3.2, 89, 1],
      ],
      1,
      0,
      -0.05,
    ),
    8,
    {
      reach: 0.1,
      paint: () => gilt(1),
    },
  );
  G.add(join([...rightHand(k), ...leftHand(k), ...[...ears(k), jewel].map((g) => g.translate(0, LOW, 0))], gold));
  const [map, metal] = facePaint();
  G.add(
    join(
      [face(k).translate(0, LOW, 0)],
      new THREE.MeshStandardMaterial({ ...leaf, roughness: 0.42, map, metalnessMap: metal, roughnessMap: metal }),
    ),
  );
  G.add(
    join(
      [hairCap(k).translate(0, LOW, 0)],
      new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.62, normalMap: curls(), vertexColors: true }),
    ),
  );
  const [W, H] = k < 1 ? [512, 320] : [1024, 640],
    work = carve(flat, cols, rows.length - 1, W, H);
  let done = false;
  G.userData.carve = (ms) => {
    const t = performance.now();
    while (!done && performance.now() - t < ms) {
      const r = work.next();
      if (!r.done) continue;
      done = true;
      [shade, normals].forEach((p, i) => {
        p.dispose(); // the size changes
        p.image = { data: r.value[i], width: W, height: H };
        p.needsUpdate = true;
      });
    }
    return done;
  };
  return G;
}
