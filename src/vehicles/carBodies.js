// Detailed bodies for the vehicles you use most. Parts are merged per material, so a car is still only a handful of draw calls.
import * as THREE from "three";
import { bin } from "../engine/assets.js";
import { look, night } from "../render/sharedUniforms.js";
import { CARC, glass, headM, paints, tintM } from "./vehicleParts.js";
const cache = new Map();
export class Kit {
  constructor() {
    this.m = {};
  }
  put(k, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    (this.m[k] ||= []).push(g);
    return this;
  }
  both(k, f, x, y, z, rx = 0, ry = 0, rz = 0) {
    this.put(k, f(), x, y, z, rx, ry, rz);
    return this.put(k, f(), -x, y, z, rx, -ry, -rz);
  }
  done() {
    const o = {};
    for (const k in this.m) {
      const n = this.m[k].reduce((a, g) => a + g.attributes.position.count, 0),
        P = new Float32Array(n * 3),
        N = new Float32Array(n * 3);
      let i = 0;
      for (const g of this.m[k]) {
        P.set(g.attributes.position.array, i);
        N.set(g.attributes.normal.array, i);
        i += g.attributes.position.array.length;
      }
      const G = (o[k] = new THREE.BufferGeometry());
      G.setAttribute("position", new THREE.BufferAttribute(P, 3));
      G.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    }
    return o;
  }
}
export const box = (w, h, d, r = 0.012) => {
  const s = new THREE.Shape(),
    x = w / 2 - r,
    y = h / 2 - r;
  s.moveTo(-x, -h / 2 + r);
  s.lineTo(x, -h / 2 + r);
  s.lineTo(x, y);
  s.lineTo(-x, y);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.001, d - 2 * r),
    bevelEnabled: true,
    bevelSize: r,
    bevelThickness: r,
    bevelSegments: 2,
  });
  g.translate(0, 0, -Math.max(0.001, d - 2 * r) / 2);
  return g;
};
export const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
export const tube = (pts, r, n = 14) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 8);
export const ball = (a, b, c, n = 16) => {
  const g = new THREE.SphereGeometry(1, n, (n * 0.7) | 0);
  g.scale(a, b, c);
  g.computeVertexNormals();
  return g;
};
// side view (z forward, y up) pushed out to width w; lean(y) narrows the body towards the roof
function bike() {
  // a 150 cc street motorcycle: rides with wheels at z .64 and -.62
  const K = new Kit();
  for (const s of [0.085, -0.085]) {
    K.put(
      "chrome",
      tube(
        [
          [s, 0.31, 0.64],
          [s, 0.62, 0.53],
          [s, 0.98, 0.4],
        ],
        0.018,
      ),
    );
    K.put(
      "black",
      tube(
        [
          [s, 0.5, 0.572],
          [s, 0.64, 0.52],
        ],
        0.026,
        4,
      ),
    );
    K.put(
      "chrome",
      tube(
        [
          [s * 1.35, 0.31, -0.62],
          [s * 1.35, 0.62, -0.44],
        ],
        0.022,
        6,
      ),
    );
    K.put(
      "trim",
      tube(
        [
          [s, 0.31, -0.62],
          [s, 0.37, -0.1],
        ],
        0.02,
        5,
      ),
    );
  }
  K.put("paint", ball(0.15, 0.125, 0.27), 0, 0.885, 0.17, 0.16);
  K.put("paint", ball(0.105, 0.09, 0.2), 0, 0.84, -0.62, 0.32);
  K.both("paint", () => ball(0.03, 0.1, 0.17), 0.125, 0.72, 0.28, 0.2, 0.1);
  K.put("trim", box(0.17, 0.12, 0.3, 0.04), 0, 0.71, -0.2);
  K.put("seat", ball(0.125, 0.055, 0.36), 0, 0.885, -0.3, 0.1);
  K.put(
    "black",
    tube(
      [
        [0, 0.98, 0.4],
        [0, 0.8, 0.2],
        [0, 0.6, 0.22],
        [0, 0.38, 0.1],
      ],
      0.024,
    ),
  );
  K.put(
    "black",
    tube(
      [
        [0, 0.8, 0.1],
        [0, 0.74, -0.3],
        [0, 0.78, -0.7],
      ],
      0.022,
    ),
  );
  K.put("chrome", box(0.24, 0.2, 0.26, 0.03), 0, 0.42, 0.02);
  for (let i = 0; i < 6; i++) K.put("chrome", box(0.2, 0.014, 0.2, 0.004), 0, 0.54 + i * 0.028, 0.1, 0.35);
  K.put("trim", cyl(0.085, 0.085, 0.27, 18), 0, 0.41, -0.03, 0, 0, Math.PI / 2);
  K.put(
    "chrome",
    tube(
      [
        [0.06, 0.58, 0.22],
        [0.09, 0.44, 0.3],
        [0.13, 0.3, 0.16],
        [0.14, 0.3, -0.2],
      ],
      0.02,
    ),
  );
  K.put("trim", cyl(0.05, 0.036, 0.46, 14), 0.15, 0.37, -0.42, Math.PI / 2 - 0.2);
  K.put("chrome", cyl(0.052, 0.052, 0.03, 14), 0.15, 0.418, -0.645, Math.PI / 2 - 0.2);
  K.put(
    "black",
    tube(
      [
        [-0.34, 1.04, 0.3],
        [-0.2, 1.07, 0.37],
        [0, 1.03, 0.41],
        [0.2, 1.07, 0.37],
        [0.34, 1.04, 0.3],
      ],
      0.013,
    ),
  );
  K.both("black", () => cyl(0.02, 0.02, 0.13, 10), 0.33, 1.043, 0.305, 0, 0.45, Math.PI / 2);
  K.both(
    "black",
    () =>
      tube(
        [
          [0.24, 1.06, 0.36],
          [0.27, 1.16, 0.39],
          [0.29, 1.2, 0.38],
        ],
        0.006,
        6,
      ),
    0,
    0,
    0,
  );
  K.both("black", () => ball(0.055, 0.035, 0.012), 0.3, 1.225, 0.375);
  K.put("black", ball(0.1, 0.09, 0.07), 0, 0.97, 0.47);
  K.put("head", ball(0.082, 0.072, 0.03), 0, 0.965, 0.525);
  K.put("black", box(0.16, 0.07, 0.03, 0.01), 0, 1.075, 0.43, -0.6);
  K.put("tail", box(0.13, 0.055, 0.03, 0.01), 0, 0.86, -0.835);
  for (const [x, z] of [
    [0.15, 0.45],
    [-0.15, 0.45],
    [0.12, -0.8],
    [-0.12, -0.8],
  ])
    K.put("head", ball(0.022, 0.017, 0.03), x, 0.9, z);
  K.put("paint", new THREE.TorusGeometry(0.345, 0.035, 6, 16, 1.7).rotateZ(0.75).rotateY(-Math.PI / 2), 0, 0.31, 0.64);
  K.put("black", new THREE.TorusGeometry(0.35, 0.03, 6, 14, 1.3).rotateZ(1.2).rotateY(-Math.PI / 2), 0, 0.31, -0.62);
  K.both("black", () => cyl(0.014, 0.014, 0.1, 8), 0.16, 0.33, 0.06, 0, 0, Math.PI / 2);
  K.put("chrome", cyl(0.105, 0.105, 0.006, 22), 0.065, 0.31, 0.64, 0, 0, Math.PI / 2);
  K.put("plate", box(0.17, 0.15, 0.01, 0.002), 0, 0.7, -0.86, 0.25);
  return K.done();
}
function scooter() {
  // a 125 cc family scooter: wheels at z .64 and -.62, radius .24
  const K = new Kit();
  for (const s of [0.07, -0.07])
    K.put(
      "black",
      tube(
        [
          [s, 0.24, 0.64],
          [s, 0.46, 0.575],
        ],
        0.02,
        5,
      ),
    );
  K.put(
    "black",
    tube(
      [
        [0, 0.46, 0.57],
        [0, 0.98, 0.42],
      ],
      0.028,
    ),
  );
  K.put("paint", ball(0.09, 0.035, 0.23), 0, 0.455, 0.62, 0.1);
  K.put("trim", ball(0.075, 0.04, 0.17), 0, 0.43, 0.64, 0.1);
  K.put("paint", ball(0.2, 0.33, 0.075), 0, 0.66, 0.5, -0.24);
  K.put("trim", ball(0.18, 0.3, 0.06), 0, 0.64, 0.45, -0.24);
  K.put("paint", ball(0.13, 0.085, 0.11), 0, 0.99, 0.44, -0.1);
  K.put("head", ball(0.082, 0.06, 0.03), 0, 0.985, 0.53, -0.12);
  K.both("head", () => ball(0.03, 0.018, 0.014), 0.13, 0.78, 0.545, 0, 0.35);
  K.put("glass", ball(0.075, 0.035, 0.02), 0, 1.055, 0.395, -0.9);
  K.put("trim", box(0.33, 0.035, 0.4, 0.015), 0, 0.335, 0.2);
  K.both("paint", () => box(0.035, 0.06, 0.42, 0.015), 0.17, 0.315, 0.2);
  K.put("paint", ball(0.165, 0.24, 0.15), 0, 0.53, -0.1, 0.15);
  K.both("paint", () => ball(0.075, 0.15, 0.37), 0.115, 0.56, -0.46, 0.14);
  K.put("paint", ball(0.13, 0.1, 0.36), 0, 0.655, -0.45, 0.12);
  K.put("trim", ball(0.12, 0.12, 0.2), 0, 0.42, -0.36);
  K.put("seat", ball(0.145, 0.06, 0.2), 0, 0.765, -0.2, 0.03);
  K.put("seat", ball(0.14, 0.065, 0.24), 0, 0.785, -0.5, 0.05);
  K.put(
    "chrome",
    tube(
      [
        [0.1, 0.73, -0.62],
        [0.12, 0.8, -0.82],
        [-0.12, 0.8, -0.82],
        [-0.1, 0.73, -0.62],
      ],
      0.014,
    ),
  );
  K.put("tail", ball(0.1, 0.045, 0.03), 0, 0.665, -0.8);
  K.both("head", () => ball(0.03, 0.025, 0.02), 0.1, 0.61, -0.79);
  K.put("trim", box(0.13, 0.16, 0.02, 0.006), 0, 0.44, -0.86, 0.3);
  K.put("plate", box(0.17, 0.13, 0.01, 0.002), 0, 0.5, -0.872, 0.3);
  K.put("trim", cyl(0.055, 0.05, 0.36, 14), 0.155, 0.28, -0.5, Math.PI / 2 - 0.12);
  K.put("chrome", cyl(0.02, 0.02, 0.06, 10), 0.155, 0.305, -0.7, Math.PI / 2 - 0.12);
  K.put("trim", box(0.09, 0.13, 0.34, 0.04), -0.13, 0.29, -0.46);
  K.put(
    "chrome",
    tube(
      [
        [-0.09, 0.26, -0.62],
        [-0.1, 0.58, -0.56],
      ],
      0.022,
      6,
    ),
  );
  K.put(
    "black",
    tube(
      [
        [-0.31, 1.05, 0.33],
        [-0.18, 1.035, 0.4],
        [0.18, 1.035, 0.4],
        [0.31, 1.05, 0.33],
      ],
      0.013,
    ),
  );
  K.both("black", () => cyl(0.021, 0.021, 0.12, 10), 0.3, 1.049, 0.335, 0, 0.4, Math.PI / 2);
  K.both(
    "chrome",
    () =>
      tube(
        [
          [0.17, 1.05, 0.43],
          [0.3, 1.045, 0.41],
        ],
        0.005,
        4,
      ),
    0,
    0,
    0,
  );
  K.both(
    "black",
    () =>
      tube(
        [
          [0.2, 1.04, 0.4],
          [0.25, 1.16, 0.41],
          [0.27, 1.19, 0.4],
        ],
        0.006,
        6,
      ),
    0,
    0,
    0,
  );
  K.both("black", () => ball(0.05, 0.035, 0.012), 0.28, 1.215, 0.395);
  K.put("chrome", cyl(0.075, 0.075, 0.005, 20), 0.05, 0.24, 0.64, 0, 0, Math.PI / 2);
  return K.done();
}
function bmx() {
  // 20 inch wheels at z .475 and -.475, one gear, plate on the bars
  const K = new Kit(),
    H = [0, 0.74, 0.3],
    h2 = [0, 0.62, 0.335],
    S = [0, 0.56, -0.17],
    B = [0, 0.29, -0.06];
  K.put(
    "paint",
    tube(
      [
        [0, 0.77, 0.29],
        [0, 0.59, 0.345],
      ],
      0.022,
      4,
    ),
  );
  K.put("paint", tube([H, S], 0.017, 3));
  K.put("paint", tube([h2, B], 0.021, 3));
  K.put("paint", tube([S, B], 0.017, 3));
  for (const s of [0.055, -0.055]) {
    K.put(
      "paint",
      tube(
        [
          [0, 0.55, -0.165],
          [s, 0.42, -0.31],
          [s, 0.255, -0.475],
        ],
        0.0105,
        6,
      ),
    );
    K.put(
      "paint",
      tube(
        [
          [s * 0.5, 0.29, -0.08],
          [s, 0.262, -0.475],
        ],
        0.0115,
        3,
      ),
    );
    K.put(
      "paint",
      tube(
        [
          [s * 0.55, 0.58, 0.35],
          [s, 0.43, 0.4],
          [s, 0.255, 0.475],
        ],
        0.0145,
        6,
      ),
    );
  }
  K.put("black", box(0.13, 0.025, 0.05, 0.006), 0, 0.585, 0.352);
  K.put(
    "chrome",
    tube(
      [
        [0, 0.56, -0.17],
        [0, 0.66, -0.205],
      ],
      0.0125,
      2,
    ),
  );
  K.put("seat", ball(0.062, 0.026, 0.125), 0, 0.685, -0.21, -0.12);
  K.put("chrome", box(0.05, 0.04, 0.07, 0.008), 0, 0.79, 0.315);
  K.put(
    "chrome",
    tube(
      [
        [-0.33, 0.985, 0.245],
        [-0.23, 0.99, 0.27],
        [-0.1, 0.8, 0.33],
        [0, 0.795, 0.335],
        [0.1, 0.8, 0.33],
        [0.23, 0.99, 0.27],
        [0.33, 0.985, 0.245],
      ],
      0.0115,
      30,
    ),
  );
  K.put(
    "chrome",
    tube(
      [
        [-0.17, 0.895, 0.3],
        [0.17, 0.895, 0.3],
      ],
      0.009,
      2,
    ),
  );
  K.both("black", () => cyl(0.0165, 0.0165, 0.12, 10), 0.3, 0.986, 0.253, 0, 0.33, Math.PI / 2);
  K.put("white", box(0.2, 0.17, 0.012, 0.004), 0, 0.9, 0.335, -0.18);
  K.put("paint", box(0.2, 0.04, 0.013, 0.003), 0, 0.945, 0.327, -0.18);
  K.put("chrome", cyl(0.075, 0.075, 0.005, 26), 0.042, 0.29, -0.06, 0, 0, Math.PI / 2);
  K.put(
    "black",
    tube(
      [
        [0.042, 0.362, -0.06],
        [0.042, 0.285, -0.475],
      ],
      0.004,
      2,
    ),
  );
  K.put(
    "black",
    tube(
      [
        [0.042, 0.216, -0.06],
        [0.042, 0.225, -0.475],
      ],
      0.004,
      2,
    ),
  );
  K.put("black", cyl(0.03, 0.03, 0.008, 14), 0.042, 0.255, -0.475, 0, 0, Math.PI / 2);
  for (const z of [0.475, -0.475]) K.put("chrome", cyl(0.011, 0.011, 0.15, 8), 0, 0.255, z, 0, 0, Math.PI / 2);
  K.put(
    "black",
    tube(
      [
        [0.2, 0.9, 0.26],
        [0.12, 0.72, 0.28],
        [0.03, 0.5, 0.1],
        [0.05, 0.4, -0.3],
      ],
      0.004,
      14,
    ),
  );
  K.put("mat", box(0.36, 0.24, 0.15, 0.02), 0, 0.5, -0.56);
  K.put("mat", box(0.37, 0.03, 0.16, 0.01), 0, 0.625, -0.56);
  for (let i = 0; i < 9; i++)
    K.put(
      "white",
      cyl(0.024, 0.024, 0.2, 9),
      -0.13 + (i % 5) * 0.065,
      0.66 + (i > 4 ? 0.04 : 0),
      -0.56 + (i % 2) * 0.03,
      0.3 * ((i % 3) - 1),
      0,
      0.25 * (i % 2 ? 1 : -1),
    );
  return K.done(); // the paper bag on the back
}
const makers = { scooter, duke: bike, bike, bmx };
let VH, VD; // vehicles modelled in Blender (scripts/vehicles/model_vehicles.py), with the soft shade of gaps, sills and arches stored per point
export async function loadVehicles() {
  const b = await bin("models/vehicles.bin"),
    n = new DataView(b).getUint32(0, true);
  VH = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  VD = [b, 4 + n];
}
const SHOULDER = { hatch: 0.95, sedan: 0.93, ev: 1.05, suv: 1.13, micro: 1.12 };
function relax(P, N, ix, y0) {
  // the windscreen pillars came out crumpled: even out shape and shading above the shoulder line
  const nv = P.length / 3,
    id = new Int32Array(nv),
    map = new Map(),
    rep = [];
  for (let i = 0; i < nv; i++) {
    const h = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 500)).join();
    let q = map.get(h);
    if (q === undefined) {
      map.set(h, (q = rep.length));
      rep.push(i);
    }
    id[i] = q;
  }
  const n = rep.length,
    nb = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < ix.length; t += 3)
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ]) {
      const u = id[ix[t + a]],
        v = id[ix[t + b]];
      if (u !== v) {
        nb[u].add(v);
        nb[v].add(u);
      }
    }
  const p = rep.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]),
    w = p.map((q, i) => clamp01((q[1] - y0) / 0.08) * (Math.abs(q[0]) > 0.38 && nb[i].size > 2 ? 1 : 0));
  for (let it = 0; it < 6; it++) {
    const o = p.map((q) => [...q]);
    const f = it % 2 ? -0.42 : 0.4;
    for (let i = 0; i < n; i++)
      if (w[i]) {
        const c = [0, 0, 0];
        for (const j of nb[i]) for (let a = 0; a < 3; a++) c[a] += o[j][a] / nb[i].size;
        for (let a = 0; a < 3; a++) p[i][a] = o[i][a] + (c[a] - o[i][a]) * f * w[i];
      }
  }
  let m = p.map(() => [0, 0, 0]);
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => id[ix[t + j]]),
      A = p[a],
      B = p[b],
      C = p[c],
      u = [0, 1, 2].map((j) => B[j] - A[j]),
      v = [0, 1, 2].map((j) => C[j] - A[j]),
      x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const q of [a, b, c]) for (let j = 0; j < 3; j++) m[q][j] += x[j];
  }
  const un = (q) => {
    const l = Math.hypot(...q) || 1;
    return q.map((v) => v / l);
  };
  m = m.map(un);
  for (let it = 0; it < 5; it++) {
    const o = m;
    m = o.map((q, i) => {
      if (!w[i]) return q;
      const c = [...q];
      for (const j of nb[i]) for (let a = 0; a < 3; a++) c[a] += o[j][a];
      return un(c);
    });
  }
  for (let i = 0; i < nv; i++) {
    const q = id[i],
      k = w[q];
    if (!k) continue;
    for (let a = 0; a < 3; a++) {
      P[i * 3 + a] = p[q][a];
    }
    const r = un([0, 1, 2].map((a) => (N[i * 4 + a] / 127) * (1 - k) + m[q][a] * k));
    for (let a = 0; a < 3; a++) N[i * 4 + a] = Math.round(r[a] * 127);
  }
}
// The same shape for a distance: corners closer together than a cell that face the same way become one, and triangles that shrink to nothing go
export function simpler(g, cell) {
  const { position: P, normal: N } = g.attributes,
    n = P.count,
    ix = g.index,
    seen = new Map(),
    to = new Uint32Array(n),
    out = [];
  for (let i = 0; i < n; i++) {
    const at = (v) => Math.round(v / cell) + 4096,
      face = (Math.round(N.getX(i)) + 1) * 9 + (Math.round(N.getY(i)) + 1) * 3 + Math.round(N.getZ(i)) + 1,
      key = ((at(P.getX(i)) * 8192 + at(P.getY(i))) * 8192 + at(P.getZ(i))) * 27 + face,
      first = seen.get(key);
    if (first === undefined) seen.set(key, i);
    to[i] = first ?? i;
  }
  for (let t = 0, m = ix ? ix.count : n; t < m; t += 3) {
    const [a, b, c] = [t, t + 1, t + 2].map((i) => to[ix ? ix.getX(i) : i]);
    if (a !== b && b !== c && c !== a) out.push(a, b, c);
  }
  const o = g.clone();
  o.setIndex(out);
  return o;
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
function modelled(k) {
  const o = {};
  for (const m in VH[k]) {
    const [s, at, nv, ni] = VH[k][m],
      g = (o[m] = new THREE.BufferGeometry()),
      p = new Int16Array(VD[0], VD[1] + at, nv * 3),
      ix = new Uint16Array(VD[0], VD[1] + at + nv * 6, ni),
      q = new Uint8Array(VD[0], VD[1] + at + nv * 6 + ni * 2, nv * 4),
      P = new Float32Array(nv * 3),
      N = new Int8Array(nv * 4),
      C = new Uint8Array(nv * 4);
    for (let i = 0; i < nv * 3; i++) P[i] = (p[i] / 32767) * s;
    for (let i = 0; i < nv; i++) {
      for (let j = 0; j < 3; j++) {
        N[i * 4 + j] = q[i * 4 + j];
        C[i * 4 + j] = q[i * 4 + 3];
      }
      C[i * 4 + 3] = 255;
    }
    if (m === "paint" && SHOULDER[k]) relax(P, N, ix, SHOULDER[k]);
    g.setAttribute("position", new THREE.BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(N, 4, true));
    g.setAttribute("color", new THREE.BufferAttribute(C, 4, true));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
  }
  return o;
}
const as = (k) => (k === "police" ? "suv" : k);
export const isModel = (k) => as(k) in VH,
  hasKit = (k) => k in makers || isModel(k),
  kit = (k, lo = "") => {
    k = as(k) + lo;
    return cache.get(k) || cache.set(k, k in VH ? modelled(k) : makers[k]()).get(k);
  };

// Before the first vehicle is built: lamps with a reflector behind the lens, and on the better settings car paint under clear lacquer.
const COATED = [...CARC, 0x15171a, 0x1d4fa0, 0x9aa0a5, 0x1d3f7d, 0x4a5b32];
export function polish() {
  headM.onBeforeCompile = (s) => {
    s.uniforms.uNight = night;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLn,vLe,vLp;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvLn=normalMatrix*normal; vLe=-mvPosition.xyz; vLp=position;",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uNight; varying vec3 vLn,vLe,vLp;")
      .replace(
        "#include <color_fragment>",
        "{ float f=abs(dot(normalize(vLn),normalize(vLe))),rib=.5+.5*sin(vLp.x*170.); vec3 cup=mix(vec3(.12,.14,.16),vec3(.6,.64,.68),smoothstep(.3,1.,f)*(.7+.3*rib)); cup+=vec3(.45,.58,.72)*pow(1.-f,3.)+diffuseColor.rgb*.14; diffuseColor.rgb=mix(cup,diffuseColor.rgb*1.2,uNight); }",
      );
  };
  if (!look.pbr) return;
  for (const color of COATED)
    paints.set(
      color,
      new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0.22,
        roughness: 0.34,
        clearcoat: 0.65,
        clearcoatRoughness: 0.16,
      }),
    );
  glass.setValues({ color: 0x0f191e, roughness: 0.04, metalness: 0.6, envMapIntensity: 1.3 });
  tintM.setValues({ color: 0x0a1519, roughness: 0.03, metalness: 0.45, envMapIntensity: 1.3 });
}
