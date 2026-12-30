// Roads, lane paint, bridges and canals.

import * as THREE from "three";
import { look } from "../render/sharedUniforms.js";
import { K, uvCell } from "./facadeTextures.js";
import { CHOWK } from "./landmarkSites.js";
import { Geo } from "./meshBuilder.js";
import { SLAB, TAU, TL, clamp, hyp, lerp } from "./world.js";

export const Roads = {
  // ---------- roads ----------
  ribbon(B, r, w2, off, y0, col, d0 = 0, d1 = r.len, hgt, prof) {
    // prof = colour profile from edge to edge, so worn asphalt has dusty shoulders and polished wheel tracks
    const { w } = this,
      O = B.o,
      n = Math.max(1, Math.ceil((d1 - d0) / 5)),
      pts = [],
      P = prof || [
        [-1, 1, 0],
        [1, 1, 0],
      ];
    for (let i = 0; i <= n; i++) pts.push(d0 + ((d1 - d0) * i) / n);
    {
      let d = 0;
      for (let i = 2; i < r.p.length - 2; i += 2) {
        d += hyp(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]);
        if (d > d0 + 0.3 && d < d1 - 0.3) pts.push(d);
      }
      pts.sort((a, b) => a - b);
    }
    let pr = -1;
    const m = P.length;
    pts.forEach((d, i) => {
      const a = w.along(r, Math.max(d - 0.4, 0)),
        b = w.along(r, Math.min(d + 0.4, r.len)),
        q = w.along(r, d);
      let dx = a.dx + b.dx,
        dz = a.dz + b.dz;
      const l = hyp(dx, dz) || 1,
        mit = clamp(2 / l, 1, 1.6);
      dx /= l;
      dz /= l;
      const k0 = B.n;
      for (const [s, c, dust, up = 0] of P) {
        const o = off + s * w2 * mit,
          x = q.x - dz * o,
          z = q.z + dx * o;
        B.v(
          x,
          (hgt ? hgt(x, z, d) : w.height(x, z)) + y0 + up,
          z,
          prof && !hgt ? s : 0,
          prof && !hgt ? w2 / 24 : 1,
          0,
          prof && !hgt ? d : (x - O[0]) * 0.16,
          (z - O[2]) * 0.16,
          lerp(col[0] * c, 0.78, dust),
          lerp(col[1] * c, 0.68, dust),
          lerp(col[2] * c, 0.54, dust),
        );
      }
      if (i)
        for (let s = 0; s < m - 1; s++) {
          B.t(pr + s, pr + s + 1, k0 + s);
          B.t(pr + s + 1, k0 + s + 1, k0 + s);
        }
      pr = k0;
    });
  },

  *roadTile(T, g) {
    const { w } = this,
      x0 = T.a * TL,
      z0 = -(T.b + 1) * TL,
      O = [x0 + 512, w.ground(x0 + 512, z0 + 512), z0 + 512],
      A = new Geo(O),
      D = new Geo(O),
      M = new Geo(O),
      Bd = new Geo(O),
      U = uvCell(K.SOLID),
      inT = (x, z) => x >= x0 && x < x0 + TL && z >= z0 && z < z0 + TL;
    let cnt = 0;
    const asp = [0.62, 0.62, 0.64],
      tar = [0.5, 0.5, 0.52],
      dirt = [0.86, 0.76, 0.62],
      conc = [0.86, 0.84, 0.8],
      white = [0.93, 0.93, 0.9],
      order = [9, 8, 7, 6, 6, 4, 3],
      big = [
        [-1, 0.8, 0.75, -0.05],
        [-0.9, 0.9, 0.22],
        [-0.62, 0.82, 0, 0.02],
        [-0.3, 1.05, 0, 0.03],
        [0, 0.96, 0.03, 0.04],
        [0.3, 1.05, 0, 0.03],
        [0.62, 0.82, 0, 0.02],
        [0.9, 0.9, 0.22],
        [1, 0.8, 0.75, -0.05],
      ],
      small = [
        [-1, 0.9, 0.85, -0.05],
        [-0.72, 0.95, 0.18],
        [0, 1, 0.06, 0.02],
        [0.72, 0.95, 0.18],
        [1, 0.9, 0.85, -0.05],
      ],
      rut = [
        [-1, 1.05, 0.5, -0.04],
        [-0.5, 0.84, 0, -0.03],
        [0, 1.04, 0.25, 0.02],
        [0.5, 0.84, 0, -0.03],
        [1, 1.05, 0.5, -0.04],
      ],
      nodes = new Set();
    for (const r of w.roads) {
      if (!inT(r.mx, r.mz)) continue;
      if (!(++cnt % 5)) yield;
      const B = r.dirt ? D : A,
        col = r.dirt ? dirt : r.kind === 0 ? tar : r.kind === 4 || r.kind === 6 ? conc : asp,
        y = (r.y = order[r.kind] * 0.009 + 0.03),
        hh = r.deck ? (x, z, d) => lerp(r.deck[0], r.deck[1], clamp(d / r.len, 0, 1)) : null;
      nodes.add(r.a).add(r.b);
      if (r.deck && r.kind > 4) {
        this.footBridge(Bd, r);
        continue;
      }
      this.ribbon(B, r, r.w / 2 + (r.dirt ? 0.2 : 0.35), 0, y, col, 0, r.len, hh, r.dirt ? rut : r.w > 6 ? big : small);
      if (r.deck && r !== w.bridge && (r.deck[0] + r.deck[1]) / 2 - w.height(r.mx, r.mz) > 1.3) this.deck(Bd, r);
      if (r.dirt || r.kind > 2 || r.len < 8 || hyp(r.mx - CHOWK.x, r.mz - CHOWK.z) < 26) continue;
      const gap = (n) => {
          const e = w.nodes[n].e;
          let m = 0;
          if (e.length > 2) for (const [i] of e) if (w.roads[i] !== r) m = Math.max(m, w.roads[i].w / 2 + 1.2);
          return m;
        },
        jA = gap(r.a),
        jB = r.len - gap(r.b); /* no lane paint across a junction */
      const line = (o, a, b) => {
        a = Math.max(a, jA);
        b = Math.min(b, jB);
        if (b - a > 0.4) this.ribbon(M, r, 0.075, o, y + 0.05, white, a, b, hh);
      };
      if (r.kind === 0) {
        for (const o of [-r.w / 2 + 0.35, r.w / 2 - 0.35]) line(o, 0, r.len);
        const L = r.one ? [-r.w / 6, r.w / 6] : [0];
        for (const o of L) for (let d = 3; d < r.len - 3; d += 9) line(o, d, Math.min(d + 3, r.len));
      } else for (let d = 4; d < r.len - 5; d += 7) line(0, d, d + 2.4);
      if (r.kind === 0 && r.one && !r.bridge && !r.deck) {
        /* the median: kerb stones painted black and white, as everywhere on the city's main roads */ const sd =
            r.one > 0 ? 1 : -1,
          o = sd * (r.w / 2 + 0.3),
          at = (d, k, h) => {
            const q = w.along(r, d, 1),
              x = q.x - q.dz * (o + sd * k),
              z = q.z + q.dx * (o + sd * k);
            return [x, w.height(x, z) + h, z];
          };
        for (let d = jA; d < jB - 6; d += 6) {
          const c = at(d + 3, 0.15, 0),
            n = w.nearestRoad(c[0], c[2], 0),
            f = at(d + 3, 9 + r.w / 2, 0),
            m = w.nearestRoad(f[0], f[2], 0);
          if ((n && n.r !== r && n.d < n.r.w / 2 - 0.1) || !m || m.r === r || !m.r.one || m.d > 11) continue;
          const side = [w.along(r, d, 1).dz * sd, 0, -w.along(r, d, 1).dx * sd];
          for (let k = 0; k < 10; k++) {
            const a0 = d + k * 0.6,
              a = sd > 0 ? a0 + 0.6 : a0,
              b = sd > 0 ? a0 : a0 + 0.6,
              col = k & 1 ? [0.93, 0.92, 0.88] : [0.09, 0.09, 0.1];
            Bd.quad(
              at(a, 0, 0.24),
              at(b, 0, 0.24),
              at(b, 0.24, 0.24),
              at(a, 0.24, 0.24),
              [0, 1, 0],
              [U[0], U[1], U[0], U[1]],
              col,
            );
            Bd.quad(at(a, 0, 0.0), at(b, 0, 0.0), at(b, 0, 0.24), at(a, 0, 0.24), side, [U[0], U[1], U[0], U[1]], col);
          }
        }
      }
    }
    for (const ni of nodes) {
      const n = w.nodes[ni];
      if (n.e.length < 2 && n.r > 5) continue;
      if (!(++cnt % 40)) yield;
      let k = 9,
        R = null;
      for (const [ri] of n.e) {
        const r = w.roads[ri];
        if (r.kind < k) {
          k = r.kind;
          R = r;
        }
      }
      if (!R || R.bridge) continue;
      const B = R.dirt ? D : A,
        col = R.dirt ? dirt : k === 0 ? tar : k === 4 || k === 6 ? conc : asp,
        y = order[k] * 0.009 + 0.027,
        rad = Math.min(n.r, 6),
        v = (x, z) =>
          B.v(x, w.height(x, z) + y, z, 0, 1, 0, (x - O[0]) * 0.16, (z - O[2]) * 0.16, col[0], col[1], col[2]),
        c = v(n.x, n.z);
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * TAU;
        v(n.x + Math.cos(a) * rad, n.z + Math.sin(a) * rad);
        if (i) B.t(c, c + i + 1, c + i);
      }
    }
    for (const m of w.W.cross) {
      if (!inT(m[0], -m[1])) continue;
      const q = w.nearestRoad(m[0], -m[1], 4);
      if (!q || q.d > 6) continue;
      const h = q.r.w / 2 - 0.5;
      for (let o = -h; o < h; o += 1.1) {
        const f = (a, s) => {
          const x = q.x + q.dx * a - q.dz * (o + s),
            z = q.z + q.dz * a + q.dx * (o + s);
          return [x, w.height(x, z) + 0.16, z];
        };
        M.quad(f(-1.5, 0.55), f(1.5, 0.55), f(1.5, 0), f(-1.5, 0), [0, 1, 0], [0, 0, 1, 1], white);
      }
    }
    yield;
    for (const [G, m, o] of [
      [D, this.dirtMat, 1],
      [A, this.asphalt, 1],
      [M, this.markMat, 2],
    ])
      if (G.n) {
        const q = G.mesh(m, false);
        q.renderOrder = o;
        g.add(q);
        yield;
      } else G.geo();
    if (Bd.n) g.add(Bd.mesh(this.solid));
    else Bd.geo();
  },

  deck(G, b) {
    // girder bridge on piers with concrete rails
    const { w } = this,
      U = uvCell(K.SOLID),
      con = [0.68, 0.66, 0.62],
      rail = [0.86, 0.84, 0.78],
      H = (d) => lerp(b.deck[0], b.deck[1], d / b.len),
      D = b.D;
    if (b.len < 3) return;
    const st = b.len / Math.max(1, Math.round(b.len / 6));
    for (let d = 0; d < b.len - 0.1; d += st) {
      const q = w.along(b, d + st / 2),
        a = Math.atan2(q.dz, q.dx),
        y = H(d + st / 2),
        L = st + 0.06;
      G.box(q.x, y - 1.5, q.z, L, 1.46, 2 * D - 1.6, a, U, con, 0, true);
      G.box(q.x, y - 0.32, q.z, L, 0.3, 2 * D + 0.5, a, U, con, 0, true);
      for (const s of [-1, 1]) {
        const x = q.x - q.dz * s * (D + 0.05),
          z = q.z + q.dx * s * (D + 0.05);
        G.box(x, y, z, L, 0.22, 0.25, a, U, rail);
        G.box(x, y + 0.95, z, L, 0.12, 0.14, a, U, rail);
        G.box(x, y + 0.55, z, L, 0.07, 0.08, a, U, rail);
        for (const o of [-st / 3, 0, st / 3]) G.box(x + q.dx * o, y, z + q.dz * o, 0.14, 1.05, 0.14, a, U, rail);
      }
    }
    for (let d = 28; d < b.len - 14; d += b === w.bridge ? 42 : 30) {
      const q = w.along(b, d),
        a = Math.atan2(q.dz, q.dx),
        g = w.height(q.x, q.z),
        t = H(d) - 1.5;
      if (t - g < 1.6) continue;
      G.box(q.x, g - 1, q.z, 1.6 + D * 0.13, t - g + 1, D * 1.05, a, U, con);
      G.box(q.x, t - 1.3, q.z, 2 + D * 0.16, 1.3, D * 1.7, a, U, con);
      G.box(q.x, g - 1, q.z, 3 + D * 0.3, Math.min(3.2, t - g), D * 1.5, a, U, [0.6, 0.58, 0.54]);
    }
  },

  footBridge(G, b) {
    // the steel suspension footbridges of the hills
    const { w } = this,
      U = uvCell(K.SOLID),
      wood = [0.45, 0.36, 0.27],
      steel = [0.55, 0.58, 0.6],
      n = Math.max(1, Math.round(b.len / 2.4)),
      H = (d) => lerp(b.deck[0], b.deck[1], d / b.len),
      sus = b.len > 34,
      cab = (d) => {
        const f = (d / b.len) * 2 - 1;
        return 1.05 + f * f * Math.min(9, b.len * 0.075);
      };
    for (let i = 0; i < n; i++) {
      const d = ((i + 0.5) * b.len) / n,
        q = w.along(b, d),
        a = Math.atan2(q.dz, q.dx),
        y = H(d),
        L = b.len / n + 0.04;
      G.box(q.x, y - 0.1, q.z, L, 0.1, 1.5, a, U, i % 2 ? wood : [0.5, 0.41, 0.31], 0, true);
      for (const s of [-1, 1]) {
        const x = q.x - q.dz * s * 0.78,
          z = q.z + q.dx * s * 0.78,
          t = sus ? cab(d) : 1.05;
        G.box(x, y, z, 0.035, t, 0.035, a, U, steel);
        G.box(x, y + 0.55, z, L, 0.03, 0.03, a, U, steel);
        G.box(x, y + t, z, L, sus ? 0.1 : 0.04, 0.06, a, U, steel);
      }
    }
    if (sus)
      for (const d of [0, b.len]) {
        const q = w.along(b, d),
          a = Math.atan2(q.dz, q.dx),
          h = cab(d) + 0.3;
        for (const s of [-1, 1])
          G.box(q.x - q.dz * s * 0.95, H(d) - 2, q.z + q.dx * s * 0.95, 0.4, h + 2, 0.4, a, U, [0.66, 0.64, 0.6]);
      }
  },

  makeCanalMat() {
    const t = this.terrain.waterN.clone();
    t.needsUpdate = true;
    this.canalN = t;
    return look.pbr
      ? new THREE.MeshStandardMaterial({
          color: 0x44574a,
          normalMap: t,
          normalScale: new THREE.Vector2(0.28, 0.28),
          roughness: 0.12,
          transparent: true,
          opacity: 0.93,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
        })
      : new THREE.MeshPhongMaterial({
          color: 0x44574a,
          normalMap: t,
          shininess: 120,
          transparent: true,
          opacity: 0.93,
        });
  },

  *canalTile(T, g) {
    // concrete-lined channel with its own water, and a slab bridge wherever a road crosses
    const { w } = this,
      S = uvCell(K.SOLID),
      con = [0.66, 0.64, 0.59],
      wet = [0.4, 0.42, 0.38],
      dirt = [0.5, 0.43, 0.33],
      x0 = T.a * TL,
      z0 = -(T.b + 1) * TL,
      O = [x0 + 512, w.ground(x0 + 512, z0 + 512), z0 + 512],
      P = new Geo(O),
      Wt = new Geo(O),
      inT = (x, z) => x >= x0 && x < x0 + TL && z >= z0 && z < z0 + TL;
    let cnt = 0;
    for (const o of w.water) {
      if (!o.box) {
        let a = 1e9,
          b = -1e9,
          c = 1e9,
          d = -1e9;
        for (let i = 0; i < o.p.length; i += 2) {
          a = Math.min(a, o.p[i]);
          b = Math.max(b, o.p[i]);
          c = Math.min(c, o.p[i + 1]);
          d = Math.max(d, o.p[i + 1]);
        }
        o.box = [a, b, c, d];
      }
      const Bx = o.box;
      if (Bx[0] > x0 + TL || Bx[1] < x0 || Bx[2] > z0 + TL || Bx[3] < z0) continue;
      let d = 0;
      const q = [];
      for (let k = 0; k < o.p.length; k += 2) {
        if (k) {
          const ax = o.p[k - 2],
            az = o.p[k - 1],
            l = hyp(o.p[k] - ax, o.p[k + 1] - az),
            n = Math.max(1, Math.round(l / 6));
          for (let i = 1; i <= n; i++)
            q.push([
              lerp(ax, o.p[k], i / n),
              lerp(az, o.p[k + 1], i / n),
              lerp(o.y[k / 2 - 1], o.y[k / 2], i / n),
              (d += l / n),
            ]);
        } else q.push([o.p[0], o.p[1], o.y[0], 0]);
      }
      const fr = (i) => {
          const a = q[Math.max(0, i - 1)],
            b = q[Math.min(q.length - 1, i + 1)],
            l = hyp(b[0] - a[0], b[1] - a[1]) || 1;
          return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        },
        run = o.deep / (o.canal ? 1.35 : 0.9),
        at = (i, off, y) => {
          const f = fr(i);
          return [q[i][0] + f[0] * off, y, q[i][1] + f[1] * off];
        },
        Cc = o.canal ? con : dirt,
        e = Math.max(0.3, o.hw - (o.top / o.deep) * run + 0.05),
        low = o.hw - run > 0.05 ? run : o.hw * 0.98;
      for (let i = 1; i < q.length; i++) {
        if (!inT((q[i][0] + q[i - 1][0]) / 2, (q[i][1] + q[i - 1][1]) / 2)) continue;
        if (!(++cnt % 24)) yield;
        const f = fr(i);
        for (const s of [1, -1]) {
          const h = o.hw,
            y0 = q[i - 1][2],
            y1 = q[i][2],
            strip = (a, ya, b, yb, col, n) => {
              const A = at(i - 1, s * a, y0 + ya),
                B = at(i, s * a, y1 + ya),
                D = at(i - 1, s * b, y0 + yb),
                E = at(i, s * b, y1 + yb),
                u = B.map((v, k) => v - A[k]),
                v = D.map((q, k) => q - A[k]),
                c =
                  (u[1] * v[2] - u[2] * v[1]) * n[0] +
                  (u[2] * v[0] - u[0] * v[2]) * n[1] +
                  (u[0] * v[1] - u[1] * v[0]) * n[2];
              c > 0 ? P.quad(A, B, E, D, n, S, col) : P.quad(A, D, E, B, n, S, col);
            },
            sl = [-f[0] * s * 0.75, 0.65, -f[1] * s * 0.75],
            tp = (o.top / o.deep) * run;
          if (o.canal) {
            const E = at(i - 1, s * (h + 0.5), 0),
              g0 = w.ground(E[0], E[2]) - y0;
            strip(h + 0.5, g0 - 0.5, h + 0.5, 0.16, [0.6, 0.58, 0.54], [f[0] * s, 0, f[1] * s]);
            strip(h + 0.5, 0.16, h, 0.16, [0.74, 0.72, 0.67], [0, 1, 0]);
            strip(h, 0.16, h, 0, con, [-f[0] * s, 0, -f[1] * s]);
          } else strip(h + 0.35, 0.12, h, 0, dirt, [0, 1, 0]);
          strip(h, 0, h - tp, -o.top, Cc, sl);
          strip(h - tp, -o.top, h - low, -o.deep, wet, sl);
          if (h > low) strip(h - low, -o.deep, 0, -o.deep, [0.3, 0.3, 0.24], [0, 1, 0]);
        }
        const A = at(i - 1, -e, q[i - 1][2] - o.top),
          B = at(i, -e, q[i][2] - o.top),
          D = at(i - 1, e, q[i - 1][2] - o.top),
          E = at(i, e, q[i][2] - o.top),
          k0 = q[i - 1][3] * 0.06,
          k1 = q[i][3] * 0.06,
          wv = e * 0.12,
          k = [
            [A, k0, 0],
            [D, k0, wv],
            [E, k1, wv],
            [B, k1, 0],
          ].map(([p, u, v]) => Wt.v(p[0], p[1], p[2], 0, 1, 0, u, v, 1, 1, 1));
        Wt.t(k[0], k[1], k[2]);
        Wt.t(k[0], k[2], k[3]);
      }
    }
    for (const c of w.cross) {
      if (!inT(c.x, c.z)) continue;
      const y = w.ground(c.x, c.z),
        a = Math.atan2(c.dz, c.dx);
      P.box(c.x, y - 0.55, c.z, c.hl * 2, 0.53, c.hw * 2, a, S, [0.6, 0.58, 0.54], 0, true);
      if (c.hw > 1)
        for (const s of [1, -1])
          P.box(
            c.x - c.dz * s * (c.hw + 0.05),
            y - 0.3,
            c.z + c.dx * s * (c.hw + 0.05),
            c.hl * 2,
            c.canal ? 1.05 : 0.5,
            0.2,
            a,
            S,
            [0.78, 0.74, 0.66],
          );
    }
    const q = {},
      half = 1.25; // of the length of one slab
    for (const r of w.roads) {
      if (r.deck || !inT(r.mx, r.mz)) continue;
      if (!(++cnt % 24)) yield;
      const e = r.w / 2 + SLAB;
      for (let d = 0; d < r.len + half; d += half * 2) {
        w.along(r, Math.min(d, r.len), 1, q);
        if (![0, e, -e].some((s) => w.canalAt(q.x - q.dz * s, q.z + q.dx * s))) continue;
        const y = w.ground(q.x, q.z);
        P.box(q.x, y - 0.55, q.z, half * 2.1, 0.51, e * 2, Math.atan2(q.dz, q.dx), S, [0.6, 0.58, 0.54], 0, true);
      }
    }
    if (P.n) g.add(P.mesh(this.wallMat));
    else P.geo();
    if (Wt.n) {
      const t = Wt.mesh(this.canalMat, false);
      t.renderOrder = 3;
      g.add(t);
    } else Wt.geo();
  },

  narayani() {
    const { w } = this,
      b = w.bridge,
      c = w.checkpoint,
      G = new Geo([b.mx, b.deck[0], b.mz]),
      U = uvCell(K.SOLID),
      g = new THREE.Group();
    this.deck(G, b);
    // Signature tall overhead streetlights spaced along the Narayani Bridge deck (silhouetted at sunset)
    const H = (d) => lerp(b.deck[0], b.deck[1], d / b.len),
      poleCol = [0.48, 0.5, 0.52],
      lampCol = [1, 0.9, 0.72];
    for (let d = 28; d < b.len - 18; d += 42) {
      const q = w.along(b, d),
        ay = Math.atan2(q.dz, q.dx),
        by = H(d);
      for (const s of [-1, 1]) {
        const px = q.x - q.dz * s * (b.D + 0.08),
          pz = q.z + q.dx * s * (b.D + 0.08);
        G.box(px, by + 0.2, pz, 0.14, 6.2, 0.14, ay, U, poleCol);
        G.box(px + q.dz * s * 0.7, by + 6.25, pz - q.dx * s * 0.7, 0.12, 0.12, 1.5, ay, U, poleCol);
        G.box(px + q.dz * s * 1.35, by + 6.18, pz - q.dx * s * 1.35, 0.26, 0.14, 0.44, ay, U, lampCol);
      }
    }
    const a = Math.atan2(c.dz, c.dx),
      y = (c.y = H(c.d));
    c.a = a;
    for (let s = -5; s <= 5; s += 2.5) {
      const x = c.x - c.dz * s,
        z = c.z + c.dx * s;
      G.box(x, y, z, 0.5, 0.95, 2.3, a, U, s % 5 ? [0.93, 0.9, 0.85] : [0.8, 0.12, 0.1]);
    }
    const p = 3;
    for (const s of [-5.7, 5.7])
      G.box(c.x + c.dx * p - c.dz * s, y, c.z + c.dz * p + c.dx * s, 0.3, 6, 0.3, a, U, [0.2, 0.25, 0.3]);
    g.add(G.mesh(this.solid));
    g.add(
      this.board(
        ["चितवन जिल्ला समाप्त", "Chitwan ends · Road closed"],
        c.x + c.dx * p - c.dx * 0.2,
        y + 4.9,
        c.z + c.dz * p - c.dz * 0.2,
        Math.atan2(-c.dx, -c.dz),
        11.4,
        2.3,
      ),
    );
    return g;
  },
};
