// Trees: the picture of their leaves, the species and how one grows.

import * as THREE from "three";
import { trueColours } from "../render/trueColours.js";
import { V } from "./vegetation.js";
import { TAU, clamp, hyp, lerp, rngOf } from "./world.js";

/**
 * A picture of things that are cut out (leaves, grass) as a texture, `size` points to a cell. Its smaller sizes keep as much leaf as the
 * large one, because plain shrinking makes crowns thin out; and what is see-through has the colour next to it, or edges would go dark.
 */
export function cutouts(picture, size, columns, rows) {
  if (!trueColours()) return unread(picture, size, columns, rows);
  const sizes = [],
    share = (d, w, k, f) => {
      const n = w / columns,
        from = (k % columns) * n + ((k / columns) | 0) * n * w;
      let leaf = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(from + y * w + x) * 4 + 3] * f > 102) leaf++;
      return leaf / (n * n);
    },
    want = [];
  let from = picture;
  for (let n = size; n >= 1; n /= 2) {
    const c = document.createElement("canvas"),
      w = (c.width = n * columns),
      h = (c.height = n * rows),
      g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high";
    g.drawImage(from, 0, 0, w, h);
    from = c;
    const { data } = g.getImageData(0, 0, w, h);
    for (let k = 0; k < columns * rows && n >= 8; k++) {
      if (n === size) want[k] = share(data, w, k, 1);
      let lo = 0.5,
        hi = 6;
      for (let i = 0; i < 9 && n < size; i++) {
        const f = (lo + hi) / 2;
        share(data, w, k, f) < want[k] ? (lo = f) : (hi = f);
      }
      if (n < size && want[k] < 1)
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const o = ((((k / columns) | 0) * n + y) * w + (k % columns) * n + x) * 4 + 3;
            data[o] = Math.min(255, data[o] * hi);
          }
    }
    sizes.push({ data: new Uint8Array(data.buffer), width: w, height: h });
  }
  for (let k = sizes.length - 2; k >= 0; k--) {
    const { data, width, height } = sizes[k],
      small = sizes[k + 1];
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4;
        if (data[o + 3] > 20) continue;
        const q = ((y >> 1) * small.width + (x >> 1)) * 4;
        for (let i = 0; i < 3; i++) data[o + i] = small.data[q + i];
      }
  }
  const t = new THREE.DataTexture(sizes[0].data, sizes[0].width, sizes[0].height);
  t.mipmaps = sizes;
  t.flipY = true;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  t.onUpdate = () => {
    t.source.dataReady = false; // the graphics card has it
    t.image.data = null;
    t.mipmaps = [];
  };
  return t;
}

/** The same without a look at the points, for browsers that do not show them: every smaller size is drawn twice, so it keeps its leaf. */
function unread(picture, size, columns, rows) {
  const sizes = [];
  for (let n = size; n >= 1; n /= 2) {
    const c = Object.assign(document.createElement("canvas"), { width: n * columns, height: n * rows }),
      g = c.getContext("2d"),
      from = sizes.at(-1) || picture;
    g.imageSmoothingQuality = "high";
    for (let i = 0; i < (n < size ? 2 : 1); i++) g.drawImage(from, 0, 0, c.width, c.height);
    sizes.push(c);
  }
  for (let k = sizes.length - 2; k >= 0; k--) {
    const g = sizes[k].getContext("2d");
    g.globalCompositeOperation = "destination-over";
    g.globalAlpha = 0.2; // below what counts as leaf
    g.drawImage(sizes[k + 1], 0, 0, sizes[k].width, sizes[k].height);
  }
  const t = new THREE.CanvasTexture(sizes[0]);
  t.mipmaps = sizes;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const uvC = (k) => {
  const x = (k % 4) / 4,
    y = 1 - (k >> 2) / 2,
    e = 0.006;
  return [x + e, y - 0.5 + e, x + 0.25 - e, y - e];
};

// ---------- tree builder, one unit tall ----------
export class Plant {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  v(p, n, u, v, c, f = 1) {
    this.p.push(p.x, p.y, p.z);
    this.n.push(n.x, n.y, n.z);
    this.u.push(u, v);
    this.c.push(c * f, c * f, c * f);
    return this.p.length / 3 - 1;
  }
  limb(pts, r0, r1, sides, col = 1) {
    const [a, b, c, d] = uvC(7);
    let prev;
    pts.forEach((p, k) => {
      const t = k / (pts.length - 1),
        R = lerp(r0, r1, t),
        dir = new V().subVectors(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)]).normalize(),
        x = new V(1, 0, 0.01).cross(dir).normalize(),
        y = new V().crossVectors(dir, x),
        ring = [];
      for (let s = 0; s <= sides; s++) {
        const A = (s / sides) * TAU,
          n = new V().addScaledVector(x, Math.cos(A)).addScaledVector(y, Math.sin(A));
        ring.push(this.v(new V().copy(p).addScaledVector(n, R), n, lerp(a, c, s / sides), lerp(b, d, k % 2), col));
      }
      if (prev)
        for (let s = 0; s < sides; s++) this.i.push(prev[s], prev[s + 1], ring[s], ring[s], prev[s + 1], ring[s + 1]);
      prev = ring;
    });
  }
  card(p, dir, up, w, h, cell, shade, nor) {
    const q = uvC(cell),
      P = (a, b) => new V().copy(p).addScaledVector(dir, a).addScaledVector(up, b),
      k = this.v(P(-w, -h), nor, q[0], q[1], shade);
    this.v(P(w, -h), nor, q[2], q[1], shade);
    this.v(P(w, h), nor, q[2], q[3], shade);
    this.v(P(-w, h), nor, q[0], q[3], shade);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(this.n.map((v) => v * 127)), 3, true));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute(
      "color",
      new THREE.BufferAttribute(new Uint8Array(this.c.map((v) => clamp(v, 0, 1) * 255)), 3, true),
    );
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

// sal, broad (mango, pipal), palm, kapok, banana, bamboo, khair and sissoo
const SPEC = [
  { trunk: 0.017, bare: 0.5, n: 17, len: 0.2, rise: 0.55, cell: 1, card: 0.062, top: 1, rx: 0.17 },
  { trunk: 0.034, bare: 0.24, n: 15, len: 0.4, rise: 0.5, cell: 0, card: 0.092, rx: 0.4 },
  null,
  { trunk: 0.026, bare: 0.34, n: 27, len: 0.3, rise: 0.2, cell: 3, card: 0.062, top: 1, tier: 1, rx: 0.3 },
  null,
  null,
  { trunk: 0.02, bare: 0.28, n: 14, len: 0.36, rise: 0.75, cell: 2, card: 0.084, rx: 0.32 },
  { trunk: 0.016, bare: 0.4, n: 19, len: 0.44, rise: 0.62, cell: 0, card: 0.064, rx: 0.42, leaf: 1.7 },
]; // the last one: a tall street tree with a wide roof of leaves (sirish)

export function tree(k, q) {
  // q = leaf density
  const r = rngOf(k * 77 + 9),
    P = new Plant(),
    up = new V(0, 1, 0),
    S = SPEC[k],
    rv = () => new V(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
  if (S) {
    const bend = (r() - 0.5) * 0.06,
      at = (t) => new V(Math.sin(t * 3) * bend, t, Math.cos(t * 2.3) * bend * 0.8 - bend * 0.8),
      H = S.top ? 0.93 : 0.72;
    P.limb(
      [0, 0.12, 0.3, 0.5, 0.75, 1].map((t) => at(t * H)),
      S.trunk * 1.25,
      S.trunk * 0.28,
      7,
    );
    if (k === 3)
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        P.limb(
          [
            new V(Math.cos(a) * 0.045, -0.01, Math.sin(a) * 0.045),
            new V(Math.cos(a) * 0.014, 0.1, Math.sin(a) * 0.014),
          ],
          0.011,
          0.013,
          5,
        );
      }
    const cy = (S.bare + 1) / 2,
      out = (p) => hyp(hyp(p.x, p.z) / S.rx, (p.y - cy) / (1 - cy)), // 1 on the skin of the crown
      put = (p, s, c) => {
        // c: the middle of the bunch of leaves that this one belongs to. Every bunch has its own light and dark side.
        const n = new V(p.x / S.rx, (p.y - cy) / (1 - cy) + 0.25, p.z / S.rx),
          d = n.length(),
          out = new V().subVectors(p, c).divideScalar(S.card * 1.6),
          under = clamp(out.y, -1, 1);
        n.normalize().multiplyScalar(0.55).add(out).normalize();
        // every tuft has leaves that face you, wherever you stand: seen from its edge a card is nothing
        const a = rv().addScaledVector(n, 0.45).normalize(),
          x = new V().crossVectors(a, rv()).normalize(),
          y = new V().crossVectors(a, x).normalize();
        P.card(p, x, y, s, s, S.cell, clamp((0.4 + 0.45 * d) * (0.86 + 0.24 * under + 0.2 * r()), 0.3, 1), n);
      };
    for (let i = 0; i < S.n; i++) {
      const f = i / (S.n - 1),
        y = lerp(S.bare, H, S.tier ? Math.floor(f * 5.99) / 5 : f),
        a = i * 2.399 + r() * 0.5,
        o = at(y),
        e = S.rise * (0.6 + r() * 0.7);
      let L =
        S.len *
        (S.tier ? 0.6 + 0.45 * Math.sin(0.7 + f * 2.3) : S.top ? 1 - f * 0.72 : 0.62 + 0.5 * Math.sin(f * 3)) *
        (0.75 + r() * 0.45);
      const pt = (t) =>
        new V(
          o.x + Math.cos(a) * L * t,
          y + L * e * t * (S.tier ? 0.4 : 1) + Math.sin(t * 3) * 0.012,
          o.z + Math.sin(a) * L * t,
        );
      if (!S.top) for (let j = 0; j < 9 && out(pt(1)) > 0.9; j++) L *= 0.9; // no branch leaves the crown
      P.limb([pt(0), pt(0.4), pt(0.75)], S.trunk * 0.42 * (1 - f * 0.5), 0.002, 4);
      const m = Math.round(q * (S.top ? 6 : 8) * (k === 3 ? 0.8 : S.leaf || 1)),
        tufts = m > 9 ? 3 : 2;
      for (let j = 0; j < m; j++) {
        const s = (S.card * (0.85 + r() * 0.5)) / Math.sqrt(q),
          c = pt(1 - (j % tufts) * (S.top ? 0.4 : 0.27));
        put(new V().copy(c).addScaledVector(rv(), S.card * (0.5 + 0.9 * r())), s, c.setY(c.y - S.card * 0.4));
      }
    }
    for (let i = 0; i < (S.top ? 9 : 14) * q; i++) {
      const a = r() * TAU,
        d = Math.sqrt(r()) * S.rx * (S.top ? 0.45 : 0.62),
        y = S.top ? lerp(H, 1, r()) - 0.02 : cy + (1 - cy) * Math.sqrt(1 - (d / S.rx) ** 2) * (0.7 + r() * 0.2);
      put(
        new V(Math.cos(a) * d, y, Math.sin(a) * d),
        (S.card * (0.8 + r() * 0.4)) / Math.sqrt(q),
        new V(Math.cos(a) * d * 0.8, y - S.card, Math.sin(a) * d * 0.8),
      );
    }
  } else if (k === 2) {
    const at = (t) => new V(t * t * 0.05, t * 0.82, 0);
    P.limb([0, 0.1, 0.3, 0.6, 1].map(at), 0.021, 0.012, 7);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        e = 1.1 - (i / 17) * 1.75,
        o = at(1),
        L = 0.25,
        pt = (t, s) => {
          const d = Math.cos(e) * L * t,
            y = Math.sin(e) * L * t - t * t * 0.15;
          return new V(o.x + Math.cos(a) * d - Math.sin(a) * s, o.y + y, o.z + Math.sin(a) * d + Math.cos(a) * s);
        },
        u = uvC(4);
      for (let j = 0; j < 3; j++) {
        const t0 = j / 3,
          t1 = (j + 1) / 3,
          w = 0.062,
          n = new V(Math.cos(a) * 0.3, 0.9, Math.sin(a) * 0.3),
          ks = [
            [t0, -w],
            [t1, -w],
            [t1, w],
            [t0, w],
          ].map(([t, s]) => P.v(pt(t, s), n, lerp(u[0], u[2], t), s < 0 ? u[1] : u[3], 0.72 + 0.28 * t));
        P.i.push(ks[0], ks[1], ks[2], ks[0], ks[2], ks[3]);
      }
    }
  } else if (k === 4) {
    for (let s = 0; s < 3; s++) {
      const ox = [0, 0.22, -0.16][s],
        oz = [0, 0.12, 0.2][s],
        h = [0.62, 0.44, 0.5][s];
      P.limb([new V(ox, 0, oz), new V(ox + 0.02, h * 0.5, oz), new V(ox, h, oz)], 0.036, 0.02, 7, 0.95);
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + s,
          e = 1.25 - i * 0.17,
          L = 0.46 * (0.75 + r() * 0.35),
          pt = (t, w) => {
            const d = Math.cos(e) * L * t,
              y = Math.sin(e) * L * t - t * t * 0.2;
            return new V(ox + Math.cos(a) * d - Math.sin(a) * w, h + y, oz + Math.sin(a) * d + Math.cos(a) * w);
          },
          u = uvC(5);
        for (let j = 0; j < 3; j++) {
          const t0 = j / 3,
            t1 = (j + 1) / 3,
            w = 0.1,
            n = new V(Math.cos(a) * 0.3, 0.9, Math.sin(a) * 0.3),
            ks = [
              [t0, -w],
              [t1, -w],
              [t1, w],
              [t0, w],
            ].map(([t, q]) => P.v(pt(t, q), n, lerp(u[0], u[2], t), q < 0 ? u[1] : u[3], 0.74 + 0.26 * t));
          P.i.push(ks[0], ks[1], ks[2], ks[0], ks[2], ks[3]);
        }
      }
    }
  } else {
    for (let i = 0; i < 22; i++) {
      const a = r() * TAU,
        d = Math.sqrt(r()) * 0.07,
        out = 0.1 + r() * 0.24,
        h = 0.7 + r() * 0.3,
        pt = (t) =>
          new V(Math.cos(a) * (d + out * t * t * t), h * t - t ** 4 * 0.1, Math.sin(a) * (d + out * t * t * t));
      P.limb([0, 0.4, 0.75, 1].map(pt), 0.0062, 0.002, 4, 0.9);
      for (let j = 0; j < 7 * q; j++) {
        const p = pt(0.42 + 0.58 * r());
        p.x += (r() - 0.5) * 0.09;
        p.z += (r() - 0.5) * 0.09;
        const n = new V(p.x * 3, 0.5, p.z * 3).normalize(),
          b = r() * TAU;
        P.card(p, new V(Math.cos(b), 0, Math.sin(b)), up, 0.062, 0.062, 6, clamp(0.5 + hyp(p.x, p.z) * 1.8, 0.5, 1), n);
      }
    }
  }
  return P.geo();
}
