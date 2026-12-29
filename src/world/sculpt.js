// A small sculptor's workshop. A shape is a function that tells how far a point is from its skin (negative inside).
// Shapes melt into each other without a seam, and skin() wraps an even grid of triangles round the result.

import * as THREE from "three";
import { clamp, lerp } from "./world.js";

export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Reads a table of [at, value] pairs, ascending, along a smooth curve through them. */
export const read = (T, v) => {
  let i = 1;
  while (i < T.length - 1 && T[i][0] < v) i++;
  const [a, p] = T[i - 1],
    [b, q] = T[i],
    w = b - a,
    t = clamp((v - a) / w, 0, 1),
    slope = (j) => {
      const l = T[Math.max(j - 1, 0)],
        r = T[Math.min(j + 1, T.length - 1)];
      return ((r[1] - l[1]) / (r[0] - l[0])) * w;
    },
    m = slope(i - 1),
    n = slope(i);
  return p + t * (m + t * (3 * (q - p) - 2 * m - n + t * (2 * (p - q) + m + n)));
};
/** Joins two shapes with a fillet of about k metres. */
export const melt = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const X = (x - cx) / rx,
    Y = (y - cy) / ry,
    Z = (z - cz) / rz,
    k = Math.sqrt(X * X + Y * Y + Z * Z);
  if (k < 1e-5) return -Math.min(rx, ry, rz);
  return (k * (k - 1)) / Math.sqrt((X * X) / (rx * rx) + (Y * Y) / (ry * ry) + (Z * Z) / (rz * rz));
};
/** A limb from a to b, each end [x, y, z, radius]. */
export const limb = (x, y, z, a, b) => {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    px = x - a[0],
    py = y - a[1],
    pz = z - a[2],
    t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1),
    dx = px - ux * t,
    dy = py - uy * t,
    dz = pz - uz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - a[3] - (b[3] - a[3]) * t;
};

const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Rows for skin() round an upright axis: keys are [height, tilt of the rays in degrees, rows up to the next key]. */
export function standing(keys, k = 1, x = 0, z = 0) {
  const R = [];
  keys.forEach(([y, e, n], i) => {
    const next = keys[i + 1],
      m = next ? Math.max(2, Math.round(n * k)) : 1;
    for (let j = 0; j < m; j++) {
      const t = j / m;
      R.push({
        o: [x, next ? lerp(y, next[0], t) : y, z],
        e: ((next ? lerp(e, next[1], t) : e) * Math.PI) / 180,
        u: [1, 0, 0],
        v: [0, 0, 1],
        w: [0, 1, 0],
      });
    }
  });
  return R;
}
/** Rows for skin() along a limb through the points, closed with a round cap at its end. */
export function along(P, front = [0, 0, 1], cap = 3) {
  const R = P.map((o, i) => {
    const a = P[Math.max(i - 1, 0)],
      b = P[Math.min(i + 1, P.length - 1)],
      w = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
      u = norm(cross(w, front));
    return { o, e: 0, u, w, v: cross(u, w) };
  });
  const last = R[R.length - 1];
  for (let i = 1; i <= cap; i++) R.push({ ...last, e: (i / cap) * Math.PI * 0.499 });
  return R;
}

/**
 * Wraps a grid round a shape: one ray for every corner, from the axis outwards or, with inward, from outside to the first skin.
 * A row may say how far its rays go at most. bump(x, y, z) raises the skin, paint(x, y, z, shade) gives a colour, warp turns the even angles into denser and wider ones.
 */
export function skin(
  shape,
  rows,
  cols,
  { from = -Math.PI, to = Math.PI, warp, reach = 1, inward, bump, paint, uv } = {},
) {
  const pos = [],
    nor = [],
    col = [],
    tex = [],
    ix = [],
    E = 0.006,
    at = bump ? (x, y, z) => shape(x, y, z) - bump(x, y, z) : shape;
  for (const { o, e, u, v, w, most = reach } of rows)
    for (let i = 0; i <= cols; i++) {
      let a = lerp(from, to, i / cols);
      if (warp) a = warp(a);
      const s = Math.sin(a) * Math.cos(e),
        c = Math.cos(a) * Math.cos(e),
        q = Math.sin(e),
        dx = u[0] * s + v[0] * c + w[0] * q,
        dy = u[1] * s + v[1] * c + w[1] * q,
        dz = u[2] * s + v[2] * c + w[2] * q;
      let t = inward ? most : 0;
      for (let k = 0; k < 40; k++) {
        const d = shape(o[0] + dx * t, o[1] + dy * t, o[2] + dz * t);
        if (inward ? d < 0.001 : d > -0.001) break;
        t = clamp(t - d * 0.92, 0, most);
        if (t === 0 || t === most) break;
      }
      if (bump) t += bump(o[0] + dx * t, o[1] + dy * t, o[2] + dz * t);
      const x = o[0] + dx * t,
        y = o[1] + dy * t,
        z = o[2] + dz * t,
        d = at(x, y, z),
        n = norm([at(x + E, y, z) - d, at(x, y + E, z) - d, at(x, y, z + E) - d]);
      pos.push(x, y, z);
      nor.push(...n);
      // what lies in a crease gets less light
      const open = clamp((shape(x + n[0] * 0.1, y + n[1] * 0.1, z + n[2] * 0.1) - d) / 0.1, 0, 1);
      col.push(...paint(x, y, z, open, n));
      tex.push(...(uv ? uv(x, y, z, a, e) : [0, 0]));
    }
  const S = cols + 1;
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * S + i;
      ix.push(a, a + 1, a + S, a + 1, a + S + 1, a + S);
    }
  return solid(pos, nor, col, tex, ix);
}

export function solid(pos, nor, col, tex, ix) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(tex, 2));
  g.setIndex(ix);
  if (!nor) g.computeVertexNormals();
  return g;
}

/** A grid of points f(i, j) => [x, y, z, r, g, b] as one sheet. */
export function sheet(nu, nv, f, uv) {
  const pos = [],
    col = [],
    tex = [],
    ix = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const p = f(i, j);
      pos.push(p[0], p[1], p[2]);
      col.push(p[3], p[4], p[5]);
      tex.push(...(uv ? uv(i, j) : [i / nu, j / nv]));
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i,
          b = a + nu + 1;
        ix.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  return solid(pos, null, col, tex, ix);
}

/** One mesh out of many parts, all with position, normal, colour and uv. */
export function join(parts, material) {
  const o = new THREE.BufferGeometry(),
    n = parts.reduce((a, g) => a + g.attributes.position.count, 0),
    ix = [];
  for (const [k, s] of [
    ["position", 3],
    ["normal", 3],
    ["color", 3],
    ["uv", 2],
  ]) {
    const A = new Float32Array(n * s);
    let i = 0;
    for (const g of parts) {
      A.set(g.attributes[k].array, i);
      i += g.attributes[k].array.length;
    }
    o.setAttribute(k, new THREE.BufferAttribute(A, s));
  }
  let i = 0;
  for (const g of parts) {
    for (const v of g.index.array) ix.push(v + i);
    i += g.attributes.position.count;
  }
  o.setIndex(ix);
  const m = new THREE.Mesh(o, material);
  m.castShadow = m.receiveShadow = true;
  m.userData.whole = 1; // sculpted: the plain graphics settings must not melt it down to a coarse block
  return m;
}
