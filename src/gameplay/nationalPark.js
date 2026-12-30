// The national park and the rest of the district: landmarks at their mapped positions, watchtowers, canoes on the Rapti, safari jeeps, and jobs that use them.

import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { HULL } from "../vehicles/boats.js";
import { makeJetty } from "../vehicles/makeVehicle.js";
import { Geo } from "../world/meshBuilder.js";
import { TAU, hyp } from "../world/world.js";

export const R = Math.random,
  U = [0.76, 0.01, 0.99, 0.24],
  wood = [0.42, 0.31, 0.21],
  dark = [0.3, 0.22, 0.15],
  thatch = [0.55, 0.46, 0.28],
  con = [0.74, 0.71, 0.65];

// [name, x, z, words, weight on the map]
export const PLACES = [
  ["Chitrasari Park Gate", 7511, 10272, "The carved wooden archway to Chitwan National Park at Chitrasari Bridge.", 2],
  ["Sauraha", 6477, 12404, "The safari village and Gainda Chowk rhino monument on the bank of the Rapti.", 3],
  ["Park Gate, Sauraha", 6392, 12700, "Rapti riverbank sunset ghat where the national park begins.", 1],
  ["Elephant Breeding Centre", 3414, 11826, "Government elephants and their calves.", 2],
  ["Tharu Cultural Museum", 7820, 11873, "Traditional mud-plastered Tharu museum with hand-painted mokha folk art.", 1],
  ["Sauraha Watchtower", 6324, 13950, "Look out over the grassland. Climb with E.", 1],
  ["Ratnanagar Tandi", 8298, 7374, "The market town and Gainda Park rhino monument on the highway.", 3],
];

export const P = Object.fromEntries(PLACES.map((l) => [l[0], [l[1], l[2]]]));

const TOWERS = [[6324, 13950]],
  BOATS = [
    ["jetski", -409, -1311],
    ["jetski", -413, -1306],
    ["jetski", -417, -1300],
    ["motorboat", -404, -1319],
    ["motorboat", -640, -1140],
    ["jetski", -634, -1146],
  ],
  PARKED = [
    ["gypsy", 6474, 12190],
    ["gypsy", 6452, 12236],
    ["gypsy", 6420, 12660],
    ["bike", 8290, 7400],
    ["scooter", 7090, 11900],
    ["safari", 6500, 11300],
  ],
  CANOES = [
    [6351, 12896],
    [6406, 12789],
    [-600, -1180],
  ];

export class Park {
  constructor(g) {
    this.g = g;
    const { view, w } = g;
    this.on = new Map();
    this.top = new Map();
    const HAS_OWN_SIGN = new Set([
      "Chitrasari Park Gate",
      "Sauraha",
      "Park Gate, Sauraha",
      "Tharu Cultural Museum",
      "Ratnanagar Tandi",
    ]);
    this.pier();
    view.always(() => {
      for (const l of PLACES)
        if (!HAS_OWN_SIGN.has(l[0]))
          view.props.push({
            x: l[1],
            z: l[2],
            r: 420,
            build: () => {
              const q = w.nearestRoad(l[1], l[2], 6, 3),
                s = q ? q.r.w / 2 + 2.2 : 0,
                x = q ? q.x + q.dz * s : l[1],
                z = q ? q.z - q.dx * s : l[2],
                yw = q ? Math.atan2(-q.dz, q.dx) : 0,
                y = w.height(x, z),
                G = new Geo([x, y, z]),
                o = new THREE.Group();
              for (const k of [-2.03, 2.03])
                G.box(x + Math.cos(yw) * k, y - 0.3, z - Math.sin(yw) * k, 0.14, 3, 0.14, 0, U, wood);
              o.add(
                G.mesh(view.solid),
                view.board(
                  [l[0]],
                  x,
                  y + 2.15,
                  z,
                  yw,
                  3.9,
                  0.95,
                  w.inPark(l[1], l[2]) || (l[1] > 3000 && l[2] > 11000) ? "#5a3a1c" : "#0a5a36",
                ),
              );
              return o;
            },
          });
      for (const [x, z] of TOWERS) view.props.push({ x, z, r: 700, build: () => this.tower(x, z) });
      view.props.push({
        x: P["Elephant Breeding Centre"][0],
        z: P["Elephant Breeding Centre"][1],
        r: 500,
        build: () => this.sheds(3400, 11806),
      });
      if (w.W.cable?.[0])
        view.props.push({
          x: 16632,
          z: -20780,
          r: 1500,
          build: () => this.cable(),
          off: () => {
            this.cabins = null;
          },
        });
    });
  }
  pier() {
    // a small boat jetty below the riverside promenade
    const { view, w } = this.g,
      a = [-384, -1299],
      b = [-407, -1304],
      l = hyp(b[0] - a[0], b[1] - a[1]),
      dx = (b[0] - a[0]) / l,
      dz = (b[1] - a[1]) / l,
      Y = w.riverLevel(b[0], b[1]) + 0.62;
    let s = 0;
    while (s < l - 8 && w.height(a[0] + dx * s, a[1] + dz * s) > Y + 0.25) s += 0.5;
    const A = [a[0] + dx * s, a[1] + dz * s],
      h = 1.3,
      p = [
        A[0] - dz * h,
        A[1] + dx * h,
        A[0] + dz * h,
        A[1] - dx * h,
        b[0] + dz * h,
        b[1] - dx * h,
        b[0] - dz * h,
        b[1] + dx * h,
      ];
    w.addSolid({
      i: -7,
      p,
      y: Y - 2,
      top: Y,
      x0: Math.min(p[0], p[2], p[4], p[6]),
      x1: Math.max(p[0], p[2], p[4], p[6]),
      z0: Math.min(p[1], p[3], p[5], p[7]),
      z1: Math.max(p[1], p[3], p[5], p[7]),
      cx: (A[0] + b[0]) / 2,
      cz: (A[1] + b[1]) / 2,
      wall: 1,
    });
    const LP = [
      [A[0] + dz * 1.7, A[1] - dx * 1.7],
      [b[0] + dz * 1.2 - dx * 0.5, b[1] - dx * 1.2 - dz * 0.5],
    ];
    view.always(() => {
      for (const [x, z] of LP) view.lamps.push({ x, z });
      view.props.push({
        x: b[0],
        z: b[1],
        r: 600,
        build: () => {
          const G = new Geo([b[0], Y, b[1]]),
            o = new THREE.Group(),
            an = Math.atan2(dz, dx),
            J = makeJetty(view.woodT);
          J.position.set(A[0], Y, A[1]);
          J.rotation.y = Math.atan2(dx, dz);
          o.add(J);
          const hd = [];
          for (const [X, Z] of LP) {
            const y = Math.max(w.height(X, Z), Y - 0.1);
            G.box(X, y, Z, 0.1, 4.2, 0.1, an, U, dark);
            const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.24), view.lampMat);
            m.position.set(X, y + 4.2, Z);
            hd.push(m);
          }
          o.add(
            ...hd,
            G.mesh(view.solid),
            view.board(
              ["नारायणी जल विहार", "Narayani boats"],
              A[0] - dz * 2.4,
              Y + 2.1,
              A[1] + dx * 2.4,
              Math.atan2(-dx, -dz),
              3.6,
              1.1,
              "#13457f",
            ),
          );
          return o;
        },
      });
    });
  }
  tower(x, z) {
    const { view, w } = this.g,
      y = w.height(x, z),
      H = 7.4,
      G = new Geo([x, y, z]),
      o = new THREE.Group();
    for (const a of [-1.5, 1.5])
      for (const b of [-1.5, 1.5]) {
        G.box(x + a, y - 0.4, z + b, 0.24, H + 3, 0.24, 0, U, wood);
        w.addPost(x + a, z + b, 0.2);
      }
    for (let i = 0; i < 4; i++)
      for (const s of [-1.5, 1.5]) {
        G.box(x, y + 1.4 + i * 1.7, z + s, 3.1, 0.1, 0.08, 0, U, dark);
        G.box(x + s, y + 1.4 + i * 1.7, z, 0.08, 0.1, 3.1, 0, U, dark);
      }
    G.box(x, y + H - 0.12, z, 3.9, 0.14, 3.9, 0, U, [0.5, 0.38, 0.26], 0, true);
    for (const s of [-1.88, 1.88])
      for (const h of [0.5, 1]) {
        G.box(x, y + H + h, z + s, 3.8, 0.07, 0.07, 0, U, wood);
        G.box(x + s, y + H + h, z, 0.07, 0.07, 3.8, 0, U, wood);
      }
    for (let i = 0; i < 18; i++) G.box(x + 1.95, y + 0.2 + i * 0.41, z, 0.06, 0.06, 0.55, 0, U, wood);
    for (const s of [-0.3, 0.3]) G.box(x + 1.95, y, z + s, 0.06, H + 0.2, 0.06, 0, U, wood);
    const T = y + H + 2.55,
      q = (a, b, c, d) => G.quad(a, b, c, d, [0, 0.8, 0], U, thatch),
      e = 2.5,
      A = [x - e, T - 0.1, z - e],
      B = [x + e, T - 0.1, z - e],
      C = [x + e, T - 0.1, z + e],
      D = [x - e, T - 0.1, z + e],
      t = [x, T + 1.5, z];
    q(D, C, t, t);
    q(C, B, t, t);
    q(B, A, t, t);
    q(A, D, t, t);
    o.add(G.mesh(view.solid));
    this.top.set(x + "_" + z, { x, z, y, H });
    return o;
  }
  sheds(x, z) {
    const { view, w } = this.g,
      G = new Geo([x, w.height(x, z), z]),
      o = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const X = x + k * 17 - 12,
        Z = z + (k % 2) * 13,
        y = w.height(X, Z);
      for (const a of [-6, -2, 2, 6])
        for (const b of [-2.6, 2.6]) G.box(X + a, y - 0.4, Z + b, 0.26, 4.6, 0.26, 0, U, con);
      const q = (a, b, c, d, n) => G.quad(a, b, c, d, n, U, [0.52, 0.55, 0.56]),
        T = y + 4.2;
      q([X - 7, T, Z + 3.6], [X + 7, T, Z + 3.6], [X + 7, T + 1.6, Z], [X - 7, T + 1.6, Z], [0, 0.8, 0.5]);
      q([X + 7, T, Z - 3.6], [X - 7, T, Z - 3.6], [X - 7, T + 1.6, Z], [X + 7, T + 1.6, Z], [0, 0.8, -0.5]);
      G.box(X, y - 0.1, Z, 13, 0.16, 5.8, 0, U, [0.6, 0.57, 0.52]);
      for (const a of [-4, 0, 4]) G.box(X + a, y, Z - 1.4, 0.2, 1.5, 0.2, 0, U, dark);
    }
    o.add(G.mesh(view.solid));
    return o;
  }
  ponds(x, z) {
    const { view, w } = this.g,
      y = w.height(x, z),
      G = new Geo([x, y, z]),
      o = new THREE.Group();
    for (const [a, b] of [
      [0, 0],
      [13, 0],
      [0, 10],
      [13, 10],
    ])
      for (const [c, d, e, f] of [
        [0, -4.2, 11, 0.3],
        [0, 4.2, 11, 0.3],
        [-5.5, 0, 0.3, 8.6],
        [5.5, 0, 0.3, 8.6],
      ])
        G.box(x + a + c, y - 0.4, z + b + d, e, 1.5, f, 0, U, con);
    o.add(G.mesh(view.wallMat));
    for (const [a, b] of [
      [0, 0],
      [13, 0],
      [0, 10],
      [13, 10],
    ]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 8.2).rotateX(-Math.PI / 2), view.canalMat);
      m.position.set(x + a, y + 0.32, z + b);
      o.add(m);
    }
    return o;
  }
  // canoes and jeeps wait where the real operators keep them
  step(dt) {
    const { g } = this,
      { w } = g,
      p = g.p;
    if (g.tick % 40) return;
    const wake = (id, k, x, z) => {
      const v = this.on.get(id),
        d = hyp(p.x - x, p.z - z);
      if (v) {
        if (!g.vehicles.includes(v)) this.on.delete(id);
        else if (d > 420 && g.dist(v) > 420 && v !== p.veh) {
          g.removeVehicle(v);
          this.on.delete(id);
        }
        return;
      }
      if (d > 260 || !w.ready(x, z)) return;
      let o,
        yaw = R() * TAU;
      if (k === "canoe" || HULL[k]) {
        for (let r = 0; r < 130 && !o; r += 5)
          for (let a = 0; a < 14; a++) {
            const X = x + Math.cos(a * 0.449) * r,
              Z = z + Math.sin(a * 0.449) * r;
            if (w.waterLevel(X, Z) - w.height(X, Z) > 0.45) {
              o = { x: X, z: Z };
              break;
            }
          }
        if (!o) return;
        const f = w.flow(o.x, o.z);
        yaw = Math.atan2(f[0], f[1]);
      } else {
        const q = w.nearestRoad(x, z, 5, 2);
        o = q ? { x: q.x + q.dz * (q.r.w / 2 + 0.8), z: q.z - q.dx * (q.r.w / 2 + 0.8) } : { x, z };
        if (q) yaw = Math.atan2(q.dx, q.dz);
        w.push(o, 1.2, w.height(o.x, o.z));
      }
      const c = g.addVehicle(k, o.x, o.z, yaw, null);
      c.keep = 1;
      c.was = 1;
      this.on.set(id, c);
    };
    PARKED.forEach(([k, x, z], i) => wake("p" + i, k, x, z));
    CANOES.forEach(([x, z], i) => wake("c" + i, "canoe", x, z));
    BOATS.forEach(([k, x, z], i) => wake("b" + i, k, x, z));
  }
  nearTower() {
    const p = this.g.p;
    if (p.mode !== "foot" || p.mount) return null;
    for (const t of this.top.values()) {
      const d = hyp(p.x - t.x, p.z - t.z);
      if (d < 3.4 && (p.y < t.y + 2 || p.y > t.y + t.H - 1)) return t;
    }
    return null;
  }
  prompt() {
    const t = this.nearTower();
    return t ? (this.g.p.y > t.y + 4 ? "Climb down" : "Climb the watchtower") : "";
  }
  use() {
    const t = this.nearTower(),
      p = this.g.p;
    if (!t) return false;
    const up = p.y < t.y + 4;
    if (up) {
      p.x = t.x;
      p.z = t.z;
      p.y = t.y + t.H + 0.05;
    } else {
      p.x = t.x + 2.9;
      p.z = t.z;
      p.y = t.y + 0.1;
    }
    p.vy = p.kx = p.kz = 0;
    p.deck = up ? t : null;
    audio.step("road", 0.3);
    return true;
  }
}
