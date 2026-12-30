// The floors of the hand-built places as they are drawn. People and wheels stand on what you see, so a new floor, kerb or
// step in a model needs no second description.
import * as THREE from "three";
import { hyp } from "./world.js";

const CELL = 0.25, // metres
  SIDE = 64, // cells along one block
  RIM = 4, // cells around it that decide what is even
  N = SIDE + RIM * 2,
  STEP = 0.6, // this high above the ground: a floor, a kerb or a step
  PLINTH = 1.2, // up here only what is broad is a floor, the rest are tables and walls
  EVEN = 0.06,
  NONE = -1e9;

const blockOf = (i, j) => i * 1e5 + j,
  even = (L, n, r) => {
    let k = 0;
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.abs(L[n + a * N + b] - L[n]) < EVEN) k++;
    return k;
  };

/** Heights of flat things near the ground, for w.surface(). */
export class DrawnFloors {
  constructor(ground) {
    this.ground = ground; // height without the floors
    this.parts = new Map(); // block -> its triangles, not looked at yet
    this.blocks = new Map(); // block -> heights
  }
  at(x, z) {
    const i = Math.floor(x / CELL),
      j = Math.floor(z / CELL),
      a = Math.floor(i / SIDE),
      b = Math.floor(j / SIDE),
      k = blockOf(a, b);
    if (this.parts.has(k)) this.fill(k, a, b);
    const L = this.blocks.get(k);
    return L ? L[(i - a * SIDE) * SIDE + j - b * SIDE] : NONE;
  }
  /** Takes note of everything in the group that is flat and near the ground. */
  add(group) {
    group.updateMatrixWorld(true);
    const m = new THREE.Matrix4();
    group.traverse((o) => {
      const mat = [].concat(o.material)[0];
      if (!o.isMesh || o.isSkinnedMesh || !o.visible) return;
      if (mat.alphaTest || mat.transparent || mat.userData.leaf || !o.geometry.attributes.position) return;
      if (!o.isInstancedMesh) return this.scan(o.geometry, o.matrixWorld);
      for (let k = 0; k < o.count; k++) {
        o.getMatrixAt(k, m);
        this.scan(o.geometry, m.premultiply(o.matrixWorld));
      }
    });
  }
  scan(geometry, matrix) {
    const P = geometry.attributes.position,
      I = geometry.index?.array,
      n = I ? I.length : P.count,
      e = matrix.elements,
      p = new Float64Array(P.count * 3); // in the world
    let x = 0,
      z = 0;
    for (let k = 0; k < P.count; k++) {
      const a = P.getX(k),
        b = P.getY(k),
        c = P.getZ(k);
      x += p[k * 3] = e[0] * a + e[4] * b + e[8] * c + e[12];
      p[k * 3 + 1] = e[1] * a + e[5] * b + e[9] * c + e[13];
      z += p[k * 3 + 2] = e[2] * a + e[6] * b + e[10] * c + e[14];
    }
    const roof = this.ground(x / P.count, z / P.count) + 5, // the land is flat: nothing above this is near the ground
      W = CELL * SIDE,
      rim = CELL * RIM;
    for (let t = 0; t + 2 < n; t += 3) {
      const a = (I ? I[t] : t) * 3,
        b = (I ? I[t + 1] : t + 1) * 3,
        c = (I ? I[t + 2] : t + 2) * 3,
        ax = p[a],
        ay = p[a + 1],
        az = p[a + 2],
        ux = p[b] - ax,
        uy = p[b + 1] - ay,
        uz = p[b + 2] - az,
        vx = p[c] - ax,
        vy = p[c + 1] - ay,
        vz = p[c + 2] - az,
        D = uz * vx - ux * vz; // twice the area seen from above; below zero it looks down
      if (ay > roof || D < 1e-6 || D < 0.8 * hyp(D, hyp(uy * vz - uz * vy, ux * vy - uy * vx))) continue;
      const T = [ax, ay, az, ux, uy, uz, vx, vy, vz, D],
        i1 = Math.floor((ax + Math.max(0, ux, vx) + rim) / W),
        j1 = Math.floor((az + Math.max(0, uz, vz) + rim) / W);
      for (let i = Math.floor((ax + Math.min(0, ux, vx) - rim) / W); i <= i1; i++)
        for (let j = Math.floor((az + Math.min(0, uz, vz) - rim) / W); j <= j1; j++) {
          const k = blockOf(i, j);
          if (!this.parts.has(k)) this.parts.set(k, []);
          this.parts.get(k).push(T);
        }
    }
  }
  // the first time somebody comes to a block its triangles become heights
  fill(k, a, b) {
    const low = new Float32Array(N * N).fill(NONE),
      high = new Float32Array(N * N).fill(NONE),
      i0 = a * SIDE - RIM,
      j0 = b * SIDE - RIM,
      L = this.blocks.get(k) || new Float32Array(SIDE * SIDE).fill(NONE),
      put = (i, j, y) => {
        i -= RIM;
        j -= RIM;
        if (i >= 0 && j >= 0 && i < SIDE && j < SIDE) L[i * SIDE + j] = Math.max(L[i * SIDE + j], y);
      };
    for (const [ax, ay, az, ux, uy, uz, vx, vy, vz, D] of this.parts.get(k)) {
      const cell = (v, o) => v / CELL - 0.5 - o,
        x1 = Math.min(N - 1, Math.floor(cell(ax + Math.max(0, ux, vx), i0))),
        z0 = Math.max(0, Math.ceil(cell(az + Math.min(0, uz, vz), j0))),
        z1 = Math.min(N - 1, Math.floor(cell(az + Math.max(0, uz, vz), j0)));
      for (let i = Math.max(0, Math.ceil(cell(ax + Math.min(0, ux, vx), i0))); i <= x1; i++)
        for (let j = z0; j <= z1; j++) {
          const px = (i + i0 + 0.5) * CELL - ax,
            pz = (j + j0 + 0.5) * CELL - az,
            u = (pz * vx - px * vz) / D,
            v = (uz * px - ux * pz) / D;
          if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
          const y = ay + u * uy + v * vy,
            up = y - this.ground(px + ax, pz + az),
            to = up < STEP ? low : high;
          if (up > 0.01 && up < PLINTH) to[i * N + j] = Math.max(to[i * N + j], y);
        }
    }
    for (let i = 2; i < N - 2; i++)
      for (let j = 2; j < N - 2; j++) {
        const n = i * N + j;
        if (low[n] > NONE && even(low, n, 1) > 3) put(i, j, low[n]); // bottles and round stones are no floor
        if (high[n] > NONE && even(high, n, 2) === 25)
          for (let c = -2; c < 3; c++) for (let d = -2; d < 3; d++) put(i + c, j + d, high[n]);
      }
    this.blocks.set(k, L);
    this.parts.delete(k);
  }
}
