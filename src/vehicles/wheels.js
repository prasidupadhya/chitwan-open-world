// Wheels, rims and tyres.

import * as THREE from "three";
import { mirrors } from "../render/shiny.js";
import { chrome, rubber, trimM, whiteM } from "./vehicleParts.js";
import { TAU } from "../world/world.js";

const wheelG = new Map();

let bmxW;

function spoked(r) {
  // thin tyre, 36 steel spokes laced to a small hub
  if (!bmxW) {
    const L = [],
      P = (g) => L.push(g.index ? g.toNonIndexed() : g);
    P(new THREE.TorusGeometry(r - 0.036, 0.0085, 6, 40).rotateY(Math.PI / 2));
    P(new THREE.CylinderGeometry(0.017, 0.017, 0.07, 12).rotateZ(Math.PI / 2));
    for (let i = 0; i < 36; i++) {
      const A = (i / 36) * TAU,
        x = i % 2 ? 0.028 : -0.028,
        b = A + (i % 4 < 2 ? 0.5 : -0.5),
        p = new THREE.Vector3(x, Math.cos(b) * 0.018, Math.sin(b) * 0.018),
        q = new THREE.Vector3(0, Math.cos(A) * (r - 0.04), Math.sin(A) * (r - 0.04)),
        d = q.clone().sub(p),
        g = new THREE.CylinderGeometry(0.0013, 0.0013, d.length(), 4, 1, true);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
      P(g);
    }
    const n = L.reduce((a, g) => a + g.attributes.position.count, 0),
      a = new Float32Array(n * 3),
      m = new Float32Array(n * 3);
    let i = 0;
    for (const g of L) {
      a.set(g.attributes.position.array, i);
      m.set(g.attributes.normal.array, i);
      i += g.attributes.position.array.length;
    }
    const h = new THREE.BufferGeometry();
    h.setAttribute("position", new THREE.BufferAttribute(a, 3));
    h.setAttribute("normal", new THREE.BufferAttribute(m, 3));
    bmxW = [new THREE.TorusGeometry(r - 0.022, 0.0225, 9, 44).rotateY(Math.PI / 2), h];
  }
  const o = new THREE.Group();
  o.add(new THREE.Mesh(bmxW[0], rubber), new THREE.Mesh(bmxW[1], chrome));
  o.children[0].castShadow = true;
  return o;
}

const alloyM = mirrors(new THREE.MeshStandardMaterial({ color: 0xb9bdc2, roughness: 0.32, metalness: 1 })),
  wellM = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.85 }),
  carW = new Map();

function carWheel(r, w) {
  // tyre with grooves and a name ring, a deep dark well with the brake disc, five double spokes, lip and nuts; heavy vehicles get pressed steel with holes
  const k = r + "_" + w;
  if (!carW.has(k)) {
    const h = w / 2,
      heavy = r > 0.45,
      R = r * (heavy ? 0.6 : 0.69),
      V = (...a) => a.map((p) => new THREE.Vector2(...p)),
      side = (g) => g.rotateZ(Math.PI / 2),
      join = (L) => {
        L = L.map((g) => (g.index ? g.toNonIndexed() : g));
        const n = L.reduce((a, g) => a + g.attributes.position.count, 0),
          P = new Float32Array(n * 3),
          N = new Float32Array(n * 3);
        let o = 0;
        for (const g of L) {
          P.set(g.attributes.position.array, o);
          N.set(g.attributes.normal.array, o);
          o += g.attributes.position.array.length;
        }
        const G = new THREE.BufferGeometry();
        G.setAttribute("position", new THREE.BufferAttribute(P, 3));
        G.setAttribute("normal", new THREE.BufferAttribute(N, 3));
        return G;
      };
    const tyre = side(
        new THREE.LatheGeometry(
          V(
            [R, -h * 0.82],
            [r * 0.82, -h],
            [r * 0.95, -h * 0.88],
            [r, -h * 0.62],
            [r, -h * 0.2],
            [r * 0.985, -h * 0.17],
            [r * 0.985, -h * 0.1],
            [r, -h * 0.07],
            [r, h * 0.07],
            [r * 0.985, h * 0.1],
            [r * 0.985, h * 0.17],
            [r, h * 0.2],
            [r, h * 0.62],
            [r * 0.95, h * 0.88],
            [r * 0.82, h],
            [R, h * 0.82],
          ),
          32,
        ),
      ),
      M = [],
      D = [];
    for (const q of [1, -1]) {
      M.push(
        side(
          new THREE.LatheGeometry(
            V([R * 0.93, q * h * 0.5], [R * 0.95, q * h * 0.86], [R * 1.02, q * h * 0.9], [R * 1.03, q * h * 0.8]).sort(
              (a, b) => (b.y - a.y) * -1,
            ),
            32,
          ),
        ),
      );
      if (heavy) {
        M.push(
          side(
            new THREE.RingGeometry(R * 0.3, R * 0.52, 24, 1)
              .rotateX(q > 0 ? -Math.PI / 2 : Math.PI / 2)
              .translate(0, q * h * 0.55, 0),
          ),
          side(
            new THREE.RingGeometry(R * 0.74, R * 0.95, 24, 1)
              .rotateX(q > 0 ? -Math.PI / 2 : Math.PI / 2)
              .translate(0, q * h * 0.62, 0),
          ),
        );
        for (let i = 0; i < 8; i++)
          M.push(
            new THREE.BoxGeometry(0.02, R * 0.26, R * 0.24)
              .translate(q * h * -0.58 * -1, R * 0.63, 0)
              .rotateX((i / 8) * TAU),
          );
      } else
        for (let i = 0; i < 5; i++)
          for (const e of [-1, 1]) {
            const b = new THREE.BoxGeometry(0.028, R * 0.8, R * 0.1),
              a = b.attributes.position;
            for (let j = 0; j < a.count; j++) {
              const t = a.getY(j) > 0 ? 1 : 0;
              a.setZ(j, a.getZ(j) * (t ? 1.15 : 0.8) + e * R * (t ? 0.15 : 0.055));
              a.setX(j, a.getX(j) - q * (t ? 0 : 0.012) * -1);
            }
            b.translate(q * h * 0.7, R * 0.55, 0).rotateX((i / 5) * TAU);
            b.computeVertexNormals();
            M.push(b);
          }
      M.push(
        side(
          new THREE.CylinderGeometry(R * (heavy ? 0.3 : 0.2), R * (heavy ? 0.34 : 0.24), h * 0.3, 18).translate(
            0,
            q * h * -0.72 * -1 * -1,
            0,
          ),
        ),
      );
      for (let i = 0; i < 5; i++)
        D.push(
          side(new THREE.CylinderGeometry(R * 0.025, R * 0.025, 0.012, 6)).translate(
            q * (h * 0.87 + 0.002),
            Math.cos((i / 5) * TAU) * R * 0.13,
            Math.sin((i / 5) * TAU) * R * 0.13,
          ),
        );
    }
    D.push(side(new THREE.CylinderGeometry(R * 0.97, R * 0.97, h * 0.5, 28)));
    const disc = side(new THREE.CylinderGeometry(R * 0.7, R * 0.7, h * 0.62, 26));
    carW.set(k, [tyre, join(M), join(D), disc]);
  }
  const [a, b, c, d] = carW.get(k),
    o = new THREE.Group();
  o.add(
    new THREE.Mesh(a, rubber),
    new THREE.Mesh(b, r > 0.45 ? whiteM : alloyM),
    new THREE.Mesh(c, wellM),
    new THREE.Mesh(d, trimM),
  );
  o.children[0].castShadow = true;
  return o;
}

// how far each point of a window is from the window's edge: the printed black border, wide enough to cover the cut in the shell
const rims = new Map();

// the place on the windscreen, x from -1 to 1 and y from 0 to 1, for the wipers (render/windscreen.js); -9 on every other window
function onWindscreen(g) {
  const { position: P, normal: N } = g.attributes,
    at = new Float32Array(P.count * 2).fill(-9),
    front = [];
  let wide = 0,
    low = 9,
    high = -9;
  for (let i = 0; i < P.count; i++)
    if (N.getZ(i) > 0.3 && P.getZ(i) > 0.2) {
      front.push(i);
      wide = Math.max(wide, Math.abs(P.getX(i)));
      low = Math.min(low, P.getY(i));
      high = Math.max(high, P.getY(i));
    }
  for (const i of front) at.set([P.getX(i) / wide, (P.getY(i) - low) / (high - low)], i * 2);
  return new THREE.BufferAttribute(at, 2);
}

export function rimmed(k, gl) {
  if (rims.has(k)) return rims.get(k);
  const P = gl.attributes.position,
    J = gl.index,
    W = new Map(),
    w = [],
    E = new Map(),
    key = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 500)).join();
  for (let i = 0; i < P.count; i++) {
    const q = key(i);
    if (!W.has(q)) W.set(q, i);
    w.push(W.get(q));
  }
  for (let i = 0; i < J.count; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = w[J.getX(i + j)],
        b = w[J.getX(i + ((j + 1) % 3))],
        q = a < b ? a + "_" + b : b + "_" + a;
      E.set(q, (E.get(q) || 0) + 1);
    }
  const L = [...E]
      .filter((e) => e[1] === 1)
      .map((e) => e[0].split("_").map((i) => new THREE.Vector3().fromBufferAttribute(P, +i))),
    D = new Float32Array(P.count),
    v = new THREE.Vector3(),
    c = new THREE.Vector3(),
    l = new THREE.Line3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    let d = 0.5;
    for (const [a, b] of L) {
      l.set(a, b).closestPointToPoint(v, true, c);
      d = Math.min(d, c.distanceTo(v));
    }
    D[i] = d;
  }
  const g = gl.clone();
  g.setAttribute("aB", new THREE.BufferAttribute(D, 1));
  g.setAttribute("aW", onWindscreen(g));
  rims.set(k, g);
  return g;
}

export const FLOOR = {
  hatch: 0.27,
  sedan: 0.27,
  ev: 0.35,
  suv: 0.45,
  police: 0.45,
  micro: 0.35,
  gypsy: 0.57,
  bus: 0.74,
  truck: 0.95,
  tractor: 0.6,
  safari: 0.42,
  motorboat: 0.02,
}; // where the driver's heels stand, metres above the road

export function wheel(r, w) {
  if (w > 0.17 && r < 0.6) return carWheel(r, w);
  if (w < 0.06) return spoked(r); // tyre with rounded shoulders, alloy with five spokes (thin wire look on two-wheelers)
  const k = r + "_" + w,
    two = w < 0.14 && r > 0.22;
  if (!wheelG.has(k)) {
    const h = w / 2,
      tyre = new THREE.LatheGeometry(
        [
          [r * 0.66, -h * 0.8],
          [r * 0.86, -h],
          [r * 0.97, -h * 0.72],
          [r, -h * 0.3],
          [r, h * 0.3],
          [r * 0.97, h * 0.72],
          [r * 0.86, h],
          [r * 0.66, h * 0.8],
        ].map((p) => new THREE.Vector2(...p)),
        30,
      );
    tyre.rotateZ(Math.PI / 2);
    const L = [];
    const push = (g) => L.push(g.index ? g.toNonIndexed() : g),
      rim = new THREE.TorusGeometry(r * 0.66, r * 0.045, 6, 28);
    rim.rotateY(Math.PI / 2);
    push(rim);
    for (const x of two ? [0] : [h * 0.55, -h * 0.55]) {
      const hub = new THREE.CylinderGeometry(r * 0.15, r * 0.15, two ? w : 0.03, 14);
      hub.rotateZ(Math.PI / 2);
      hub.translate(x, 0, 0);
      push(hub);
      for (let i = 0; i < 5; i++) {
        const b = new THREE.BoxGeometry(two ? 0.022 : 0.025, r * 0.56, r * (two ? 0.1 : 0.2));
        b.translate(0, r * 0.36, 0);
        b.rotateX((i / 5) * TAU);
        b.translate(x, 0, 0);
        push(b);
      }
    }
    if (!two) {
      const d = new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 0.5, 20);
      d.rotateZ(Math.PI / 2);
      push(d);
    }
    const n = L.reduce((a, g) => a + g.attributes.position.count, 0),
      P = new Float32Array(n * 3),
      N = new Float32Array(n * 3);
    let o = 0;
    for (const g of L) {
      P.set(g.attributes.position.array, o);
      N.set(g.attributes.normal.array, o);
      o += g.attributes.position.array.length;
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute("position", new THREE.BufferAttribute(P, 3));
    G.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    wheelG.set(k, [tyre, G]);
  }
  const [g, h] = wheelG.get(k),
    o = new THREE.Group();
  o.add(new THREE.Mesh(g, rubber), new THREE.Mesh(h, chrome));
  o.children[0].castShadow = true;
  return o;
}
