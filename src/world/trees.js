// Trees: the picture of their leaves, the species and how one grows.

import * as THREE from "three";
import { V } from "./vegetation.js";
import { TAU, clamp, hyp, lerp, rngOf } from "./world.js";

// ---------- leaf atlas: 4 x 2 cells ----------
export function leafAtlas(S) {
  const c = document.createElement("canvas");
  c.width = S * 4;
  c.height = S * 2;
  const g = c.getContext("2d"),
    r = rngOf(33),
    k = S / 256;
  const leaf = (x, y, a, l, w, col, rib = 1) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(l * 0.45, -w, l, 0);
    g.quadraticCurveTo(l * 0.45, w, 0, 0);
    g.fill();
    if (rib) {
      g.strokeStyle = "rgba(225,235,170,.28)";
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(2, 0);
      g.lineTo(l * 0.92, 0);
      g.stroke();
    }
    g.restore();
  };
  const green = (v, a = 0.62, b = 0.34) => {
    const q = (v + (r() - 0.5) * 34) * 0.8;
    return `rgb(${q * (a + 0.16)},${q * 0.94},${q * (b + 0.13)})`;
  };
  const cell = (i, f) => {
    g.save();
    g.translate((i % 4) * S, (i >> 2) * S);
    g.scale(k, k);
    g.beginPath();
    g.rect(2, 2, 252, 252);
    g.clip();
    f();
    g.restore();
  };
  const spray = (n, L, W, f) => {
    for (let b = 0; b < n; b++) {
      const a = (b / n) * TAU + r() * 0.5;
      let x = 128,
        y = 128;
      const R = 74 + r() * 34;
      g.strokeStyle = "rgb(84,66,42)";
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * R * 0.8, y + Math.sin(a) * R * 0.8);
      g.stroke();
      for (let q = 0.15; q < 1; q += 0.13)
        for (const s of [-1, 1])
          leaf(
            x + Math.cos(a) * R * q,
            y + Math.sin(a) * R * q,
            a + s * (0.75 + r() * 0.4),
            L * (0.7 + r() * 0.5),
            W * (0.8 + r() * 0.4),
            f(q),
          );
      leaf(x + Math.cos(a) * R, y + Math.sin(a) * R, a, L, W, f(1));
    }
  };
  cell(0, () => {
    spray(19, 23, 4.8, (q) => green(70 + q * 58));
    spray(15, 22, 4.6, (q) => green(92 + q * 58));
  });
  cell(1, () => {
    spray(15, 31, 8.2, (q) => green(80 + q * 52, 0.66, 0.3));
    spray(11, 29, 7.8, (q) => green(104 + q * 50, 0.74, 0.32));
  });
  cell(2, () => {
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU,
        d = r() * 34,
        x = 128 + Math.cos(a) * d,
        y = 128 + Math.sin(a) * d,
        L = 60 + r() * 32,
        b = a + (r() - 0.5);
      g.strokeStyle = green(92, 0.7);
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(b) * L, y + Math.sin(b) * L);
      g.stroke();
      for (let q = 0.1; q < 1; q += 0.055)
        for (const s of [-1, 1])
          leaf(
            x + Math.cos(b) * L * q,
            y + Math.sin(b) * L * q,
            b + s * 1.25,
            13,
            2.6,
            green(104 + q * 40, 0.72, 0.36),
            0,
          );
    }
  });
  cell(3, () => {
    spray(5, 34, 9, (q) => green(120 + q * 40, 0.86, 0.36));
    for (let i = 0; i < 5; i++) {
      const x = 60 + r() * 136,
        y = 60 + r() * 136;
      for (let p = 0; p < 5; p++)
        leaf(x, y, (p / 5) * TAU + r(), 15, 6, `rgb(${196 + r() * 40},${48 + r() * 24},30)`, 0);
    }
  });
  cell(4, () => {
    g.strokeStyle = "rgb(150,150,80)";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(4, 128);
    g.lineTo(250, 128);
    g.stroke();
    for (let x = 8; x < 250; x += 4.6)
      for (const s of [-1, 1]) {
        const q = x / 250,
          L = 108 * Math.sin(Math.min(1, q * 1.35 + 0.16) * 1.57) * (1 - q ** 4 * 0.7);
        leaf(x, 128, s * (1.15 - q * 0.35), L, 3.4, green(96 + r() * 40), 0);
      }
  });
  cell(5, () => {
    g.fillStyle = "rgb(104,146,52)";
    g.beginPath();
    g.moveTo(2, 128);
    g.bezierCurveTo(50, 40, 200, 52, 252, 128);
    g.bezierCurveTo(200, 204, 50, 216, 2, 128);
    g.fill();
    for (let x = 6; x < 246; x += 5) {
      g.strokeStyle = `rgba(${r() < 0.5 ? "190,214,110" : "56,92,28"},.35)`;
      g.lineWidth = 1.4;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(x, 128);
        g.lineTo(x + 16, 128 + s * 78);
        g.stroke();
      }
    }
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 9; i++) {
      const x = 40 + r() * 190,
        s = r() < 0.5 ? -1 : 1;
      g.beginPath();
      g.moveTo(x, 128 + s * 12);
      g.lineTo(x + 8, 128 + s * 90);
      g.lineTo(x + 13, 128 + s * 90);
      g.fill();
    }
    g.globalCompositeOperation = "source-over";
    g.strokeStyle = "rgb(196,206,130)";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(2, 128);
    g.lineTo(250, 128);
    g.stroke();
  });
  cell(6, () => {
    for (let i = 0; i < 44; i++) {
      const x = 40 + r() * 176,
        y = 40 + r() * 176,
        a = 1.2 + r() * 0.9;
      leaf(x, y, a, 58 + r() * 26, 5.4, green(124, 0.78, 0.4));
      leaf(x, y, a + 0.5, 48, 5, green(140, 0.8, 0.42));
    }
  });
  cell(7, () => {
    g.fillStyle = "rgb(116,98,80)";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 520; i++) {
      const x = r() * 256,
        v = r() * 70 - 40;
      g.strokeStyle = `rgba(${106 + v},${90 + v},${74 + v},.75)`;
      g.lineWidth = 1 + r() * 3.4;
      const y = r() * 256;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 9, y + 20 + r() * 60);
      g.stroke();
    }
  });
  // smaller pictures for the distance that keep as much leaf as the big one: plain shrinking makes crowns thin out or clot
  const im = (cv, w, h) => cv.getContext("2d").getImageData(0, 0, w, h),
    W = c.width,
    H_ = c.height,
    share = (D, w, h, k, f) => {
      const x0 = ((k % 4) * w) / 4,
        y0 = ((k >> 2) * h) / 2;
      let n = 0,
        m = 0;
      for (let y = 0; y < h / 2; y++)
        for (let x = 0; x < w / 4; x++) {
          m++;
          if (D[((y0 + y) * w + x0 + x) * 4 + 3] * f > 102) n++;
        }
      return n / m;
    },
    base = im(c, W, H_),
    want = Array.from({ length: 8 }, (_, k) => share(base.data, W, H_, k, 1));
  const M = [c];
  let q = c,
    w = W,
    h = H_;
  while (w > 1 || h > 1) {
    const w1 = Math.max(1, w >> 1),
      h1 = Math.max(1, h >> 1),
      d = document.createElement("canvas");
    d.width = w1;
    d.height = h1;
    const x = d.getContext("2d", { willReadFrequently: true });
    x.imageSmoothingQuality = "high";
    x.drawImage(q, 0, 0, w1, h1);
    q = document.createElement("canvas");
    q.width = w1;
    q.height = h1;
    q.getContext("2d").drawImage(d, 0, 0);
    if (w1 >= 32) {
      const I = im(d, w1, h1);
      for (let k = 0; k < 7; k++) {
        let lo = 0.5,
          hi = 6;
        for (let i = 0; i < 9; i++) {
          const f = (lo + hi) / 2;
          share(I.data, w1, h1, k, f) < want[k] ? (lo = f) : (hi = f);
        }
        const x0 = ((k % 4) * w1) / 4,
          y0 = ((k >> 2) * h1) / 2;
        for (let y = 0; y < h1 / 2; y++)
          for (let X = 0; X < w1 / 4; X++) {
            const o = ((y0 + y) * w1 + x0 + X) * 4 + 3;
            I.data[o] = Math.min(255, I.data[o] * hi);
          }
      }
      x.putImageData(I, 0, 0);
    }
    M.push(d);
    w = w1;
    h = h1;
  }
  const t = new THREE.CanvasTexture(c);
  t.mipmaps = M;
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
  { trunk: 0.026, bare: 0.34, n: 18, len: 0.34, rise: 0.12, cell: 3, card: 0.062, top: 1, tier: 1, rx: 0.3 },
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
          [new V(Math.cos(a) * 0.07, -0.01, Math.sin(a) * 0.07), new V(Math.cos(a) * 0.012, 0.16, Math.sin(a) * 0.012)],
          0.012,
          0.006,
          4,
        );
      }
    const cy = (S.bare + 1) / 2,
      out = (p) => hyp(hyp(p.x, p.z) / S.rx, (p.y - cy) / (1 - cy)), // 1 on the skin of the crown
      put = (p, s, cell = S.cell) => {
        const n = new V(p.x / S.rx, (p.y - cy) / (1 - cy) + 0.25, p.z / S.rx),
          d = n.length();
        n.normalize();
        // every tuft has leaves that face you, wherever you stand: seen from its edge a card is nothing
        const a = rv().addScaledVector(n, 0.45).normalize(),
          x = new V().crossVectors(a, rv()).normalize(),
          y = new V().crossVectors(a, x).normalize();
        P.card(p, x, y, s, s, cell, clamp(0.42 + 0.5 * d, 0.45, 1), n);
      };
    for (let i = 0; i < S.n; i++) {
      const f = i / (S.n - 1),
        y = lerp(S.bare, H, S.tier ? Math.floor(f * 6) / 6 : f),
        a = i * 2.399 + r() * 0.5,
        o = at(y),
        e = S.rise * (0.6 + r() * 0.7);
      let L = S.len * (S.top ? 1 - f * 0.72 : 0.62 + 0.5 * Math.sin(f * 3)) * (0.75 + r() * 0.45);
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
        const s = (S.card * (0.85 + r() * 0.5)) / Math.sqrt(q);
        put(pt(1 - ((j % tufts) + r() * 0.5) * (S.top ? 0.4 : 0.27)).addScaledVector(rv(), s * 0.8 * r()), s);
      }
    }
    for (let i = 0; i < (S.top ? 9 : 14) * q; i++) {
      const a = r() * TAU,
        d = Math.sqrt(r()) * S.rx * (S.top ? 0.45 : 0.62),
        y = S.top ? lerp(H, 1, r()) - 0.02 : cy + (1 - cy) * Math.sqrt(1 - (d / S.rx) ** 2) * (0.7 + r() * 0.2);
      put(new V(Math.cos(a) * d, y, Math.sin(a) * d), (S.card * (0.8 + r() * 0.4)) / Math.sqrt(q));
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
      P.limb([new V(ox, 0, oz), new V(ox + 0.02, h * 0.5, oz), new V(ox, h, oz)], 0.05, 0.028, 7, 0.95);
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
