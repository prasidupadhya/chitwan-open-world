// Compact mesh builder: 20 bytes a vertex (centimetre positions around a local origin) instead of 40, and no garbage while building.
import * as THREE from "three";
const pool = [];
export class Geo {
  constructor(o = [0, 0, 0], world = false) {
    this.o = o;
    this.world = world;
    this.n = 0;
    this.m = 0;
    const b = pool.pop() || {
      p: new Float32Array(3e4),
      q: new Int8Array(4e4),
      u: new Float32Array(2e4),
      c: new Uint8Array(4e4),
      i: new Uint32Array(3e4),
    };
    this.b = b;
  }
  room(v, t) {
    const b = this.b;
    if ((this.n + v) * 3 > b.p.length) {
      const g = (a, C) => {
        const x = new C(a.length * 2);
        x.set(a);
        return x;
      };
      b.p = g(b.p, Float32Array);
      b.q = g(b.q, Int8Array);
      b.u = g(b.u, Float32Array);
      b.c = g(b.c, Uint8Array);
    }
    if (this.m + t * 3 > b.i.length) {
      const x = new Uint32Array(b.i.length * 2);
      x.set(b.i);
      b.i = x;
    }
  }
  v(x, y, z, nx, ny, nz, u, v, r, g, b, l = 0) {
    if ((this.n + 1) * 3 > this.b.p.length) this.room(1, 0);
    const n = this.n++,
      B = this.b,
      o = this.o,
      C = (k) => (k < 0 ? 0 : k > 1 ? 255 : k * 255);
    B.p[n * 3] = x - o[0];
    B.p[n * 3 + 1] = y - o[1];
    B.p[n * 3 + 2] = z - o[2];
    B.q[n * 4] = nx * 127;
    B.q[n * 4 + 1] = ny * 127;
    B.q[n * 4 + 2] = nz * 127;
    B.u[n * 2] = u;
    B.u[n * 2 + 1] = v;
    B.c[n * 4] = C(r);
    B.c[n * 4 + 1] = C(g);
    B.c[n * 4 + 2] = C(b);
    B.c[n * 4 + 3] = C(l);
    return n;
  }
  t(a, b, c) {
    if (this.m + 3 > this.b.i.length) this.room(0, 1);
    const i = this.b.i;
    i[this.m++] = a;
    i[this.m++] = b;
    i[this.m++] = c;
  }
  quad(a, b, c, d, n, uv, col, lit = 0, lo = 1) {
    const k = this.v(a[0], a[1], a[2], n[0], n[1], n[2], uv[0], uv[1], col[0] * lo, col[1] * lo, col[2] * lo, lit);
    this.v(b[0], b[1], b[2], n[0], n[1], n[2], uv[2], uv[1], col[0] * lo, col[1] * lo, col[2] * lo, lit);
    this.v(c[0], c[1], c[2], n[0], n[1], n[2], uv[2], uv[3], col[0], col[1], col[2], lit);
    this.v(d[0], d[1], d[2], n[0], n[1], n[2], uv[0], uv[3], col[0], col[1], col[2], lit);
    this.t(k, k + 1, k + 2);
    this.t(k + 3, k, k + 2);
  } // both triangles end on the same corner: a flat number per wall panel
  box(x, y, z, w, h, d, ang, uv, col, lit = 0, bottom = false) {
    // centre-bottom origin, rotated about y
    const cs = Math.cos(ang),
      sn = Math.sin(ang),
      P = (a, b, c) => [x + a * cs - c * sn, y + b, z + a * sn + c * cs],
      X = w / 2,
      Z = d / 2,
      N = (a, c) => [a * cs - c * sn, 0, a * sn + c * cs];
    this.quad(P(-X, 0, Z), P(X, 0, Z), P(X, h, Z), P(-X, h, Z), N(0, 1), uv, col, lit);
    this.quad(P(X, 0, -Z), P(-X, 0, -Z), P(-X, h, -Z), P(X, h, -Z), N(0, -1), uv, col, lit);
    this.quad(P(X, 0, Z), P(X, 0, -Z), P(X, h, -Z), P(X, h, Z), N(1, 0), uv, col, lit);
    this.quad(P(-X, 0, -Z), P(-X, 0, Z), P(-X, h, Z), P(-X, h, -Z), N(-1, 0), uv, col, lit);
    this.quad(P(-X, h, Z), P(X, h, Z), P(X, h, -Z), P(-X, h, -Z), [0, 1, 0], uv, col, 0);
    if (bottom) this.quad(P(-X, 0, -Z), P(X, 0, -Z), P(X, 0, Z), P(-X, 0, Z), [0, -1, 0], uv, col, 0);
  }
  geo() {
    const g = new THREE.BufferGeometry(),
      B = this.b,
      n = this.n,
      A = (a, s, norm) => new THREE.BufferAttribute(a, s, norm);
    let big = 0,
      wrap = false;
    for (let i = 0; i < n * 3; i++) {
      const v = Math.abs(B.p[i]);
      if (v > big) big = v;
    }
    for (let i = 0; i < n * 2 && !wrap; i++) if (B.u[i] < 0 || B.u[i] > 1) wrap = true;
    this.k = big > 320 ? 0 : 0.01;
    if (this.k) {
      const p = new Int16Array(n * 4);
      for (let i = 0; i < n; i++) {
        p[i * 4] = Math.round(B.p[i * 3] * 100);
        p[i * 4 + 1] = Math.round(B.p[i * 3 + 1] * 100);
        p[i * 4 + 2] = Math.round(B.p[i * 3 + 2] * 100);
      }
      const ib = new THREE.InterleavedBuffer(p, 4);
      g.setAttribute("position", new THREE.InterleavedBufferAttribute(ib, 3, 0));
    } else g.setAttribute("position", A(B.p.slice(0, n * 3), 3));
    g.setAttribute(
      "normal",
      new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(B.q.slice(0, n * 4), 4), 3, 0, true),
    );
    if (wrap) g.setAttribute("uv", A(B.u.slice(0, n * 2), 2));
    else {
      const u = new Uint16Array(n * 2);
      for (let i = 0; i < n * 2; i++) u[i] = B.u[i] * 65535;
      g.setAttribute("uv", A(u, 2, true));
    }
    g.setAttribute("color", A(B.c.slice(0, n * 4), 4, true));
    g.setIndex(A(n < 65536 ? new Uint16Array(B.i.subarray(0, this.m)) : B.i.slice(0, this.m), 1));
    g.computeBoundingSphere();
    if (pool.length < 4 && B.p.length < 4e5) pool.push(B);
    this.b = null;
    return g;
  }
  mesh(mat, cast = true) {
    const m = new THREE.Mesh(this.geo(), mat);
    m.position.set(this.o[0], this.o[1], this.o[2]);
    if (this.k) m.scale.setScalar(this.k);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    const free = function () {
      this.array = NONE;
    };
    for (const k in m.geometry.attributes) {
      const a = m.geometry.attributes[k];
      (a.data || a).onUpload(free);
    }
    m.geometry.index.onUpload(free);
    return m;
  } // the GPU has its copy, so give the RAM back
}
const NONE = new Uint8Array(0);
export const onGPU = (g) => {
  for (const k in g.attributes) {
    const a = g.attributes[k];
    (a.data || a).onUpload(function () {
      this.array = NONE;
    });
  }
  g.index?.onUpload(function () {
    this.array = NONE;
  });
  return g;
};
