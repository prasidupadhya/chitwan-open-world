// Your house: an invented modern villa on an empty plot near the Narayani, with a garden, a pool and a gate that opens by itself.
// Local frame: x to the right as you face the house, z out towards the street, y up; the house front is z = 0, the gate z = 22.

import * as THREE from "three";
import { release } from "../render/release.js";
import { night } from "../render/sharedUniforms.js";
import { mirrors } from "../render/shiny.js";
import { Kit, ball, box, cyl, tube } from "../vehicles/carBodies.js";
import { VEH } from "../vehicles/vehicleData.js";
import { brickT, causticT, cv, hillsT, leafT, paverT, plankT } from "./homeTextures.js";
import { TAU, hyp, lerp, rngOf } from "./world.js";
import { HEROES } from "../gameplay/outfits.js";

/** `metalness`: 1 for bare metal, 0 for all else. */
export const std = (color, roughness = 0.85, metalness = 0, o = {}) => {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
  return metalness ? mirrors(material) : material;
};

export const M = {
  cream: std(0xd3c8b0, 0.84),
  trim: std(0x7c7873, 0.7),
  granite: std(0x17181a, 0.16),
  step: std(0x5c5d60, 0.42),
  floor: std(0xb9b2a4, 0.14),
  wood: std(0x4b2112, 0.42),
  wood2: std(0x6b3520, 0.5),
  black: std(0x15171a, 0.38),
  fence: std(0xb9bfc4, 0.45, 1),
  glass: std(0x27333c, 0.06),
  frost: std(0xc9d2cf, 0.5),
  maroon: std(0x5a1a15, 0.6),
  white: std(0xf4f1ea, 0.6),
  stone: std(0x8f8576, 0.9),
  pot: std(0x8a3f26, 0.8),
  pot2: std(0x23262b, 0.25),
  rock: std(0xa38c6a, 0.9),
  idol: std(0x5f5647, 0.75),
  gold: std(0xc79a35, 0.28, 1),
  kerb: std(0xbdbab2, 0.8),
  soil: std(0x3b2c20, 1),
  rubber: std(0x141517, 0.9),
  bark: std(0x55463a, 0.95),
  steel: std(0x9fa5aa, 0.4, 1),
  gate: std(0x3b1a12, 0.5),
  hall: std(0xf1ecdd, 0.8, 0, { emissive: 0xfff1d6, emissiveIntensity: 0.28 }),
  wains: std(0x5d3322, 0.5, 0, { emissive: 0x5d3322, emissiveIntensity: 0.22 }),
  hfloor: std(0xb0a58f, 0.2, 0, { emissive: 0xb0a58f, emissiveIntensity: 0.2 }),
};

const uvBox = (w, h, d, k) => {
  const g = new THREE.BoxGeometry(w, h, d),
    u = g.attributes.uv,
    n = g.attributes.normal,
    p = g.attributes.position;
  for (let i = 0; i < u.count; i++) {
    const ax = Math.abs(n.getX(i)) > 0.5,
      ay = Math.abs(n.getY(i)) > 0.5;
    u.setXY(i, (ax ? p.getZ(i) : p.getX(i)) / k, (ay ? p.getZ(i) : p.getY(i)) / k);
  }
  return g;
};

class TexKit {
  constructor() {
    this.m = {};
  }
  put(k, g, x, y, z, ry = 0) {
    g = g.toNonIndexed();
    g.rotateY(ry);
    g.translate(x, y, z);
    (this.m[k] ||= []).push(g);
  }
  done() {
    const o = {};
    for (const k in this.m) {
      const L = this.m[k],
        n = L.reduce((a, g) => a + g.attributes.position.count, 0),
        G = new THREE.BufferGeometry();
      for (const [a, s] of [
        ["position", 3],
        ["normal", 3],
        ["uv", 2],
      ]) {
        const d = new Float32Array(n * s);
        let i = 0;
        for (const g of L) {
          d.set(g.attributes[a].array, i);
          i += g.attributes[a].array.length;
        }
        G.setAttribute(a, new THREE.BufferAttribute(d, s));
      }
      o[k] = G;
    }
    return o;
  }
} // keeps the picture coordinates

export const V2 = {
  white: std(0xf1efe9, 0.82),
  char: std(0x25282b, 0.55),
  teak: std(0x8a5a34, 0.55),
  glassy: std(0x16232a, 0.04, 0, { transparent: true, opacity: 0.34, depthWrite: false }),
  dark: std(0x141a1e, 0.06),
  conc: std(0xa9a69e, 0.86),
  sofa: std(0x59636a, 0.95),
  rug: std(0xb98d5a, 0.98),
  warm: std(0xe9dcc6, 0.9),
  soil: std(0x4a3526, 1),
  solar: std(0x0e1c3a, 0.15),
  alu: std(0xb9bfc4, 0.4, 1),
  tank: std(0x101113, 0.6),
  cush: std(0xd8d2c4, 0.9),
  umb: std(0xe6e0d0, 0.9),
  stone: std(0x8d8a82, 0.92),
  clay: std(0xb0583a, 0.85),
};

const GAR = [5.45, 4.4];

function namePlate(c, who) {
  const { n, dev } = HEROES[who];
  c.fillStyle = "#26282b";
  c.fillRect(0, 0, 512, 192);
  c.fillStyle = "#e9c987";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "88px 'Yatra One',Mukta,sans-serif";
  c.fillText(`${dev} निवास`, 256, 78);
  c.font = "600 34px Mukta,sans-serif";
  c.fillText(`${n} Niwas`.toUpperCase(), 256, 152);
}

export class Home {
  constructor(g, saved) {
    this.g = g;
    this.h = g.w.home;
    this.cars =
      Array.isArray(saved) && saved.length
        ? saved.filter((c) => VEH[c.k])
        : [
            { k: "suv", sd: 3, mine: 1 },
            { k: "bike", sd: 11 },
          ];
    this.t = 0;
    this.door = this.gate = 0;
    this.build();
    this.park();
  }
  /** The house has the name of whoever you play. */
  belongsTo(who) {
    const t = this.plate.map;
    namePlate(t.image.getContext("2d"), who);
    t.needsUpdate = true;
  }
  build() {
    const { g, h } = this,
      G = (this.G = new THREE.Group()),
      K = new Kit(),
      T = new TexKit(),
      rnd = rngOf(31);
    {
      const [x, z] = h.at(0, 0);
      G.position.set(x, h.y, z);
      G.rotation.y = h.yaw;
    }
    g.scene.add(G);
    const mesh = (geo, m, o = {}) => {
      const q = new THREE.Mesh(geo, m);
      q.castShadow = o.cast !== false;
      q.receiveShadow = true;
      (o.to || G).add(q);
      return q;
    };
    const B = (m, x0, x1, y0, y1, z0, z1) =>
        K.put(m, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
      X = (m, k, x0, x1, y0, y1, z0, z1) =>
        T.put(m, uvBox(x1 - x0, y1 - y0, z1 - z0, k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const slats = (x0, x1, y0, y1, z, n, d = 0.07) => {
      for (let i = 0; i < n; i++)
        B(
          "teak",
          lerp(x0, x1, (i + 0.5) / n) - 0.035,
          lerp(x0, x1, (i + 0.5) / n) + 0.035,
          y0,
          y1,
          z - d / 2,
          z + d / 2,
        );
    };
    const frame = (x0, x1, y0, y1, z, n, m = "glassy") => {
      B(m, x0, x1, y0, y1, z - 0.015, z + 0.015);
      for (const y of [y0, y1]) B("char", x0, x1, y - 0.035, y + 0.035, z - 0.05, z + 0.05);
      for (let i = 0; i <= n; i++) {
        const x = lerp(x0, x1, i / n);
        B("char", x - 0.03, x + 0.03, y0, y1, z - 0.05, z + 0.05);
      }
    };
    const side = (x, z0, z1, y0, y1, s) => {
      B("dark", x - 0.02, x + 0.02, y0, y1, z0, z1);
      for (const z of [z0, (z0 + z1) / 2, z1]) B("char", x - 0.05, x + 0.05, y0, y1, z - 0.03, z + 0.03);
      for (const y of [y0, y1]) B("char", x - 0.05, x + 0.05, y - 0.03, y + 0.03, z0, z1);
      void s;
    };
    // ---- ground floor left: the living room behind a wall of glass
    B("white", -9, -8.75, 0, 3.4, -12, 0);
    B("white", -9, -0.2, 0, 3.4, -12.05, -11.8);
    B("white", -9, -8.4, 0, 3.4, -0.25, 0);
    B("white", -1.05, -0.2, 0, 3.4, -0.25, 0);
    B("white", -8.4, -1.05, 2.95, 3.4, -0.25, 0);
    B("conc", -9.1, -0.2, 0, 0.3, -12, 0.12);
    frame(-8.4, -1.05, 0.32, 2.93, -0.12, 4);
    X("floorT", 2.4, -8.75, -0.3, 0.3, 0.32, -5.2, -0.2);
    B("warm", -8.75, -0.3, 0.3, 3.3, -5.3, -5.2);
    B("warm", -8.76, -8.72, 0.3, 3.3, -5.2, -0.25);
    B("warm", -0.34, -0.3, 0.3, 3.3, -5.2, -0.25);
    B("white", -8.75, -0.3, 3.24, 3.3, -5.2, -0.25);
    B("rug", -7.2, -3.4, 0.32, 0.345, -4, -1.6);
    B("sofa", -7, -3.8, 0.34, 0.72, -4.9, -4);
    B("sofa", -7, -3.8, 0.72, 1.15, -5.05, -4.75);
    for (const x of [-7.05, -3.95]) B("sofa", x - 0.02, x + 0.22, 0.34, 0.95, -4.95, -4);
    for (const x of [-6.2, -5.3, -4.5]) K.put("cush", box(0.5, 0.4, 0.14, 0.05), x, 0.92, -4.62, -0.22);
    B("teak", -6, -4.8, 0.62, 0.68, -3.1, -2.5);
    for (const x of [-5.9, -4.9]) B("char", x - 0.02, x + 0.02, 0.34, 0.62, -3, -2.6);
    K.put(
      "clay",
      new THREE.LatheGeometry(
        [
          [0.05, 0],
          [0.1, 0.08],
          [0.06, 0.2],
          [0.08, 0.26],
        ].map((p) => new THREE.Vector2(...p)),
        14,
      ),
      -5.4,
      0.68,
      -2.8,
    );
    B("teak", -2.6, -0.6, 0.34, 0.85, -5.15, -4.75);
    B("tank", -2.5, -0.7, 1.1, 2.15, -5.19, -5.14);
    K.put("char", cyl(0.015, 0.015, 1.5, 8), -7.9, 1.05, -4.7);
    K.put("lampW", cyl(0.13, 0.22, 0.3, 16), -7.9, 1.9, -4.7);
    K.put("char", cyl(0.16, 0.16, 0.03, 16), -7.9, 0.335, -4.7);
    for (const x of [-6.4, -5.4, -4.4]) {
      K.put("char", cyl(0.006, 0.006, 0.9, 5), x, 2.8, -2.8);
      K.put("lampW", ball(0.1, 0.1, 0.1), x, 2.3, -2.8);
    }
    // ---- first floor left: a white box pushed out over the living room, half hidden behind teak
    const y1 = 3.4,
      y2 = 6.75;
    B("white", -9.7, -0.2, y1, y1 + 0.22, -11, 1.8);
    B("white", -9.7, -0.2, y2 - 0.3, y2, -11, 1.8);
    B("white", -9.7, -9.45, y1, y2, -11, 1.8);
    B("white", -0.45, -0.2, y1, y2, 0, 1.8);
    B("white", -9.7, -0.2, y1, y2, -11, -10.75);
    B("white", -9.45, -0.45, y1 + 0.2, y2 - 0.3, -0.2, 0);
    frame(-9.4, -0.5, y1 + 0.25, y2 - 0.32, 1.2, 6, "dark");
    slats(-6.6, -0.5, y1 + 0.24, y2 - 0.3, 1.68, 34);
    B("tealed", -9.45, -6.7, y1 + 0.22, y1 + 0.3, 1.3, 1.75);
    B("glassy", -9.45, -6.7, y1 + 0.3, y1 + 1.2, 1.7, 1.72);
    B("char", -9.45, -6.7, y1 + 1.2, y1 + 1.25, 1.68, 1.74);
    B("teak", -9.68, -0.22, y1 - 0.03, y1, -0.05, 1.78);
    // ---- the brick tower with the front door and one tall window over it
    X("brick", 1.28, -0.2, 0.1, 0, 7.5, -5, 0.25);
    X("brick", 1.28, 1.7, 2, 0, 7.5, -5, 0.25);
    X("brick", 1.28, 0.1, 1.7, 2.75, 3.25, -0.15, 0.25);
    X("brick", 1.28, 0.1, 1.7, 7, 7.5, -5, 0.25);
    X("brick", 1.28, -0.2, 2, 3, 7.5, -5.2, -5);
    frame(0.12, 1.68, 3.27, 6.98, 0.1, 2);
    B("warm", 0.1, 1.7, 3.2, 7, -1.7, -1.62);
    B("white", -0.35, 2.15, 7.5, 7.72, -5.3, 0.55);
    B("char", -0.45, 2.25, 2.78, 2.9, 0.2, 1.5);
    B("lampL", -0.3, 2.1, 2.755, 2.78, 0.4, 1.35);
    B("conc", -0.5, 2.3, 0, 0.15, 0, 1.3);
    B("conc", -0.2, 2, 0.15, 0.3, -0.2, 0.5);
    B("conc", -0.1, 1.9, 0, 0.3, -5, 0);
    // carved panel beside the door, the one old thing in a new house
    {
      const x0 = 2.12,
        x1 = 2.72;
      B("teak", x0, x1, 0.5, 2.6, 0.03, 0.1);
      for (let i = 0; i < 7; i++)
        for (let k = 0; k < 3; k++) {
          K.put("wood2", new THREE.TorusGeometry(0.075, 0.014, 5, 12), x0 + 0.12 + k * 0.18, 0.72 + i * 0.28, 0.11);
          K.put("wood", ball(0.028, 0.028, 0.014, 8), x0 + 0.12 + k * 0.18, 0.72 + i * 0.28, 0.115);
        }
    }
    // the hall
    for (const [a, b] of [
      [0.1, 0.13],
      [1.67, 1.7],
    ])
      B("warm", a, b, 0.3, 2.95, -5, -0.1);
    B("warm", 0.1, 1.7, 0.3, 2.95, -5.02, -4.98);
    B("white", 0.1, 1.7, 2.92, 2.98, -5, -0.1);
    X("floorT", 2.4, 0.1, 1.7, 0.3, 0.315, -5, 0.1);
    B("teak", 1.2, 1.66, 1, 1.05, -2.3, -1.2);
    for (const z of [-2.25, -1.25]) B("char", 1.62, 1.65, 0.32, 1, z - 0.02, z + 0.02);
    K.put(
      "clay",
      new THREE.LatheGeometry(
        [
          [0.06, 0],
          [0.12, 0.1],
          [0.07, 0.26],
          [0.1, 0.32],
        ].map((p) => new THREE.Vector2(...p)),
        14,
      ),
      1.42,
      1.05,
      -1.75,
    );
    K.put("char", new THREE.TorusGeometry(0.36, 0.02, 6, 28).rotateY(Math.PI / 2), 1.655, 1.85, -1.75);
    K.put("mirror", new THREE.CircleGeometry(0.35, 28).rotateY(-Math.PI / 2), 1.645, 1.85, -1.75);
    B("wood", 0.55, 1.45, 0.31, 2.4, -4.97, -4.92);
    K.put("gold", ball(0.03, 0.03, 0.03), 1.33, 1.3, -4.9);
    K.put("lampW", cyl(0.16, 0.16, 0.05, 20), 0.9, 2.89, -2.6);
    // ---- garage, the terrace on top of it, and the room behind
    B("white", 2, 2.9, 0, 3.35, -0.25, 0);
    B("white", 7.95, 8.2, 0, 3.35, -12, 0);
    B("white", 2.9, 7.95, 2.7, 3.35, -0.25, 0);
    B("char", 2.85, 8, 2.62, 2.7, -0.3, 0.06);
    B("white", 2, 8.2, 3.2, 3.42, -12, 0.5);
    B("white", -0.2, 8.2, 0, 3.4, -12.05, -11.8);
    for (let i = 0; i < 9; i++)
      B(i % 4 === 2 ? "dark" : "char", 2.92, 7.93, 0.02 + i * 0.29, 0.02 + i * 0.29 + 0.27, -0.16, -0.12);
    X("deckT", 1.6, 2, 8.1, 3.42, 3.46, -5, 0.4);
    B("glassy", 2.1, 8.15, 3.5, 4.4, 0.42, 0.44);
    B("glassy", 8.12, 8.14, 3.5, 4.4, -5, 0.43);
    B("char", 2.05, 8.2, 4.4, 4.45, 0.4, 0.46);
    B("char", 8.1, 8.16, 4.4, 4.45, -5, 0.46);
    for (const [x, z] of [
      [2.4, 0.1],
      [7.8, 0.1],
      [2.4, -4.6],
      [7.8, -4.6],
    ])
      B("char", x - 0.06, x + 0.06, 3.46, 6, z - 0.06, z + 0.06);
    for (const z of [0.1, -4.6]) B("char", 2.2, 8, 6, 6.14, z - 0.05, z + 0.05);
    for (let i = 0; i < 14; i++) B("teak", 2.45 + i * 0.41, 2.52 + i * 0.41, 6.14, 6.26, -4.9, 0.4);
    B("sofa", 5.7, 7.6, 3.46, 3.8, -4.4, -3.6);
    B("sofa", 5.7, 7.6, 3.8, 4.2, -4.6, -4.35);
    K.put("teak", cyl(0.42, 0.42, 0.05, 20), 5.1, 3.95, -2.5);
    K.put("char", cyl(0.03, 0.03, 0.5, 8), 5.1, 3.7, -2.5);
    for (const [x, z] of [
      [2.55, -0.35],
      [7.6, -0.4],
    ])
      K.put("clay", cyl(0.24, 0.17, 0.42, 14), x, 3.67, z);
    B("white", 2, 8.2, 3.42, 6.4, -12, -11.75);
    B("white", 7.95, 8.2, 3.42, 6.4, -12, -5);
    B("white", 2, 2.3, 3.42, 6.4, -5.25, -5);
    B("white", 7.6, 8.2, 3.42, 6.4, -5.25, -5);
    B("white", 2, 8.2, 5.9, 6.4, -5.25, -5);
    frame(2.3, 7.6, 3.5, 5.88, -5.1, 3, "dark");
    B("white", 1.8, 8.6, 6.4, 6.62, -12.4, -4.4);
    // windows at the sides and the back, roof things
    for (const z of [-3.4, -8.4]) {
      side(-9.02, z - 1, z + 1, 1, 2.6, -1);
      side(-9.72, z - 1, z + 1, 4.4, 6, -1);
    }
    side(8.22, -10, -7.6, 4.3, 5.9, 1);
    side(8.22, -9.6, -7.8, 1, 2.4, 1);
    for (const [x, y] of [
      [-7, 1],
      [-3.4, 1],
      [4.6, 1],
      [-6.6, 4.4],
      [-2.6, 4.4],
      [4.8, 4.3],
    ]) {
      const z = y > 3 && x < 0 ? -11.02 : -12.07;
      B("dark", x - 0.8, x + 0.8, y, y + 1.4, z - 0.02, z + 0.02);
      for (const q of [-0.8, 0, 0.8]) B("char", x + q - 0.03, x + q + 0.03, y, y + 1.4, z - 0.05, z + 0.02);
    }
    B("white", -10.1, 0, y2, y2 + 0.24, -11.4, 2.3);
    B("char", -10.12, 0.02, y2 + 0.02, y2 + 0.1, 2.28, 2.33);
    B("lampL", -9.4, -0.5, y2 - 0.325, y2 - 0.3, 1.45, 1.5);
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 2; k++) {
        const q = new THREE.BoxGeometry(1.6, 0.05, 1).rotateX(0.42);
        K.put("solar", q, -7.9 + i * 1.75, y2 + 0.72, -4 - k * 1.7);
        K.put("alu", new THREE.BoxGeometry(1.62, 0.03, 0.04), -7.9 + i * 1.75, y2 + 0.48, -3.52 - k * 1.7);
        K.put("alu", new THREE.BoxGeometry(0.04, 0.7, 0.04), -7.9 + i * 1.75, y2 + 0.55, -4.4 - k * 1.7);
      }
    K.put("tank", cyl(0.62, 0.62, 1.2, 20), 6.8, 7.5, -10.6);
    K.put("tank", cyl(0.24, 0.6, 0.22, 20), 6.8, 8.2, -10.6);
    B("conc", 6.1, 7.5, 6.62, 6.9, -11.3, -9.9);
    // ---- the plot: low wall with teak boards, brick post with the name, gate rail
    const wall = (x0, z0, x1, z1) => {
      const l = hyp(x1 - x0, z1 - z0),
        a = -Math.atan2(z1 - z0, x1 - x0),
        at = (t, y) => [lerp(x0, x1, t), y, lerp(z0, z1, t)];
      K.put("white", new THREE.BoxGeometry(l + 0.2, 1.9, 0.2), ...at(0.5, 0.15), 0, a);
      K.put("char", new THREE.BoxGeometry(l + 0.24, 0.06, 0.26), ...at(0.5, 1.12), 0, a);
      for (let i = 0; i < 4; i++)
        K.put("teak", new THREE.BoxGeometry(l, 0.13, 0.035), ...at(0.5, 1.26 + i * 0.17), 0, a);
      const n = Math.max(1, Math.round(l / 2.4));
      for (let i = 0; i <= n; i++) K.put("char", new THREE.BoxGeometry(0.07, 0.85, 0.07), ...at(i / n, 1.52), 0, a);
    };
    wall(-11.5, -17, -11.5, 22);
    wall(8.5, 22, 8.5, -17);
    wall(-11.5, -17, 8.5, -17);
    wall(-11.5, 22, -0.6, 22);
    X("brick", 1.28, 1.05, 2.85, -0.8, 2.35, 21.7, 22.3);
    X("brick", 1.28, -0.85, -0.45, -0.8, 2.35, 21.7, 22.3);
    X("brick", 1.28, 8.25, 8.75, -0.8, 2.35, 21.7, 22.3);
    for (const [a, b] of [
      [1, 2.9],
      [-0.9, -0.4],
      [8.2, 8.8],
    ])
      B("conc", a, b, 2.35, 2.45, 21.65, 22.35);
    B("char", -0.45, 1.05, 2.2, 2.28, 21.95, 22.05);
    B("char", -2.4, 8.3, 0, 0.035, 21.72, 21.78);
    // ---- pool with a teak deck, loungers, an umbrella
    B("conc", -10.2, -4, 0, 0.36, 5, 13.4);
    X("deckT", 1.6, -10.2, -4, 0.36, 0.4, 5, 5.9);
    X("deckT", 1.6, -10.2, -4, 0.36, 0.4, 12.5, 13.4);
    X("deckT", 1.6, -4.9, -4, 0.36, 0.4, 5.9, 12.5);
    X("deckT", 1.6, -10.2, -9.6, 0.36, 0.4, 5.9, 12.5);
    X("deckT", 1.6, -3.95, -1.9, 0.02, 0.1, 5.6, 12.6);
    for (const z of [7, 9.6]) {
      B("teak", -3.6, -2, 0.28, 0.33, z - 0.33, z + 0.33);
      K.put("cush", new THREE.BoxGeometry(1.15, 0.08, 0.6), -3, 0.37, z);
      K.put("cush", new THREE.BoxGeometry(0.62, 0.08, 0.6).rotateZ(-0.72), -2.2, 0.55, z);
      for (const x of [-3.5, -2.1])
        for (const s of [-0.28, 0.28]) B("teak", x - 0.03, x + 0.03, 0.1, 0.28, z + s - 0.03, z + s + 0.03);
    }
    K.put("char", cyl(0.03, 0.03, 2.5, 8), -2.8, 1.3, 8.3);
    K.put("umb", new THREE.ConeGeometry(1.45, 0.5, 8, 1, true), -2.8, 2.55, 8.3);
    for (const z of [6.6, 7.1])
      K.put(
        "alu",
        tube(
          [
            [-4.85, 0.4, z],
            [-4.85, 1.05, z],
            [-5.15, 1.1, z],
            [-5.3, 0.7, z],
          ],
          0.022,
          10,
        ),
      );
    // ---- garden: stepping stones, beds, the tulsi stand, a fire bowl with stools, lamps
    for (let i = 0; i < 11; i++)
      B("conc", 0.32 - (i % 2) * 0.06, 1.48 + (i % 2) * 0.06, 0, 0.06, 2.1 + i * 1.8, 3.5 + i * 1.8);
    for (const [a, b, c, d] of [
      [-11.35, -10.6, 3, 21.6],
      [-10.4, -1.2, 21, 21.75],
      [2.05, 2.5, 6.5, 21.4],
      [-8.8, -1.3, 0.5, 1.25],
    ]) {
      B("conc", a, b, 0, 0.26, c, d);
      B("soil", a + 0.07, b - 0.07, 0.25, 0.29, c + 0.07, d - 0.07);
    }
    {
      const [x, z] = [-9.9, 1.4];
      B("conc", x - 0.55, x + 0.55, 0, 0.2, z - 0.55, z + 0.55);
      B("clay", x - 0.4, x + 0.4, 0.2, 0.85, z - 0.4, z + 0.4);
      B("conc", x - 0.47, x + 0.47, 0.85, 0.95, z - 0.47, z + 0.47);
      for (const s of [-1, 1]) K.put("gold", ball(0.05, 0.05, 0.02, 10), x + s * 0.2, 0.55, z + 0.41);
    }
    this.fire = [-6.2, 17.2];
    {
      const [x, z] = this.fire;
      K.put(
        "char",
        new THREE.LatheGeometry(
          [
            [0.12, 0.1],
            [0.5, 0.3],
            [0.62, 0.52],
            [0.56, 0.52],
            [0.44, 0.34],
            [0.05, 0.22],
          ].map((p) => new THREE.Vector2(...p)),
          24,
        ),
        x,
        0,
        z,
      );
      K.put("stone", new THREE.CylinderGeometry(2.1, 2.1, 0.05, 36), x, 0.025, z);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.4;
        K.put("teak", cyl(0.22, 0.24, 0.4, 12), x + Math.cos(a) * 1.5, 0.24, z + Math.sin(a) * 1.5);
      }
    }
    this.lampsAt = [
      [-0.25, 5],
      [-0.25, 10.4],
      [-0.25, 15.8],
      [-3.6, 14.2],
      [-10.3, 15],
      [2.3, 5.8],
    ];
    for (const [x, z] of this.lampsAt) {
      K.put("char", cyl(0.035, 0.035, 0.55, 8), x, 0.27, z);
      K.put("lampW", cyl(0.06, 0.06, 0.12, 10), x, 0.6, z);
    }
    for (const x of [-0.35, 2.15]) {
      B("char", x - 0.06, x + 0.06, 1.75, 2.1, 0.25, 0.33);
      B("lampW", x - 0.045, x + 0.045, 1.78, 2.07, 0.33, 0.345);
    }
    for (const x of [0.95, 2.95, 8.4]) B("lampW", x - 0.05, x + 0.05, 1.75, 2.05, 22.3, 22.33);
    // ---- meshes
    const [bm, bb] = brickT(),
      tex = {
        brick: std(0xffffff, 0.9, 0, { map: bm, bumpMap: bb, bumpScale: 2.2 }),
        floorT: std(0xffffff, 0.45, 0, { map: plankT([150, 104, 66], 6, "rgba(40,20,8,.6)") }),
        deckT: std(0xffffff, 0.7, 0, { map: plankT([146, 96, 60], 10, "rgba(20,10,4,.85)") }),
      },
      geo = K.done(),
      tg = T.done(),
      all = {
        ...M,
        ...V2,
        tealed: V2.teak,
        mirror: std(0xcfd8dc, 0.03, 1),
        lampW: (this.lampW = new THREE.MeshStandardMaterial({
          color: 0xfff3d8,
          emissive: 0xffc878,
          emissiveIntensity: 0.1,
        })),
        lampL: (this.lampL = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xffd9a0,
          emissiveIntensity: 0.1,
        })),
      };
    V2.warm.emissive = new THREE.Color(0xffc27a);
    V2.umb.side = THREE.DoubleSide;
    this.inside = V2.warm;
    V2.dark.emissive = new THREE.Color(0xffb865);
    this.panes = V2.dark;
    for (const k in geo) {
      const m = mesh(geo[k], all[k], { cast: !["glassy", "lampW", "lampL", "mirror", "soil", "rug"].includes(k) });
      if (k === "glassy") {
        m.renderOrder = 5;
        this.glass = m;
      }
    }
    for (const k in tg) mesh(tg[k], tex[k]);
    {
      const q = mesh(new THREE.PlaneGeometry(1.9, 0.95), std(0xffffff, 0.8, 0, { map: hillsT() }), { cast: false });
      q.position.set(-5.4, 2.05, -5.18);
      const f = mesh(new THREE.BoxGeometry(2, 1.05, 0.04), V2.char, { cast: false });
      f.position.set(-5.4, 2.05, -5.2);
    }
    {
      const t = cv(512, 192, (c) => namePlate(c, g.p.who)),
        q = mesh(
          new THREE.PlaneGeometry(1.5, 0.56),
          (this.plate = std(0xffffff, 0.5, 0, {
            map: t,
            emissiveMap: t,
            emissive: 0xffffff,
            emissiveIntensity: 0.05,
          })),
          { cast: false },
        );
      q.position.set(1.95, 1.55, 22.312);
    }
    // paving and lawn
    const pave = (this.pave = std(0xffffff, 0.72));
    pave.map = paverT();
    const flat = (pts, y, m, k) => {
      const s = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1]))));
      s.rotateX(-Math.PI / 2);
      const p = s.attributes.position,
        u = s.attributes.uv;
      for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * k, p.getZ(i) * k);
      s.translate(0, y, 0);
      return mesh(s, m, { cast: false });
    };
    flat(
      [
        [2.55, 0],
        [8.4, 0],
        [8.4, 24.4],
        [2.55, 24.4],
      ],
      0.03,
      pave,
      1 / 2.4,
    );
    flat(
      [
        [-0.6, 21.6],
        [1.1, 21.6],
        [1.1, 24.4],
        [-0.6, 24.4],
      ],
      0.03,
      pave,
      1 / 2.4,
    );
    const lawn = std(0x74824a, 0.95);
    lawn.map = cv(256, 256, (c) => {
      const r = rngOf(8);
      c.fillStyle = "#b8c890";
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 9000; i++) {
        const v = 120 + r() * 130;
        c.strokeStyle = `rgba(${v * 0.8},${v},${v * 0.5},.5)`;
        const x = r() * 256,
          y = r() * 256;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + r() * 6 - 3, y - 5 - r() * 5);
        c.stroke();
      }
    });
    flat(
      [
        [-11.4, -16.9],
        [8.4, -16.9],
        [8.4, 21.9],
        [-11.4, 21.9],
      ],
      0.02,
      lawn,
      0.8,
    );
    const ct = (this.ct = causticT());
    ct.repeat.set(1.5, 2.2);
    this.water = mesh(
      new THREE.PlaneGeometry(4.7, 6.6).rotateX(-Math.PI / 2),
      (this.waterM = std(0x9fd8e0, 0.05, 0, {
        map: ct,
        emissive: 0x2fc4d6,
        emissiveMap: ct,
        emissiveIntensity: 0.05,
      })),
      { cast: false },
    );
    this.water.position.set(-7.25, 0.375, 9.2);
    this.plants(rnd);
    this.moving(mesh);
  }
  plants(rnd) {
    const G = this.G,
      P = new THREE.PlaneGeometry(1, 1),
      sway = (m) => {
        m.onBeforeCompile = (s) => {
          s.uniforms.t = this.time ||= { value: 0 };
          s.vertexShader = s.vertexShader
            .replace("#include <common>", "#include <common>\nuniform float t;")
            .replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\ntransformed.x+=sin(t*1.7+instanceMatrix[3][0]*3.+instanceMatrix[3][2]*2.)*.05;",
            );
          s.fragmentShader = s.fragmentShader.replace(
            "#include <normal_fragment_begin>",
            "#include <normal_fragment_begin>\nnormal=normalize(vNormal);",
          );
        };
        return m;
      },
      mat = sway(
        new THREE.MeshStandardMaterial({ map: leafT(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 }),
      ),
      list = [],
      c = new THREE.Color(),
      V = new THREE.Vector3(),
      Q = new THREE.Quaternion(),
      E = new THREE.Euler(),
      low = !this.g.view.q.pbr,
      D = low ? 0.4 : 1;
    const bush = (x, y, z, rx, ry, rz, n, s, col, jitter = 0.18) => {
        n = (n * D) | 0;
        for (let i = 0; i < n; i++) {
          const v = 1 - (2 * (i + 0.5)) / n,
            a = i * 2.39996 + rnd() * 0.5,
            h = Math.sqrt(1 - v * v),
            k = 0.72 + rnd() * 0.34;
          c.set(col).multiplyScalar(0.72 + (v * 0.5 + 0.5) * 0.42 + (rnd() - 0.5) * jitter);
          list.push([
            x + Math.cos(a) * h * rx * k,
            y + v * ry * k,
            z + Math.sin(a) * h * rz * k,
            s * (0.75 + rnd() * 0.6),
            rnd() * 3,
            rnd() * 6.3,
            rnd() * 3,
            c.getHex(),
          ]);
        }
      },
      bloom = (x, y, z, rx, ry, rz, n, s, col) => {
        for (let i = 0; i < n * D; i++) {
          const a = rnd() * TAU,
            v = rnd() * 1.7 - 0.7,
            h = Math.sqrt(Math.max(0, 1 - v * v));
          c.set(col).multiplyScalar(0.8 + rnd() * 0.35);
          list.push([
            x + Math.cos(a) * h * rx,
            y + v * ry,
            z + Math.sin(a) * h * rz,
            s * (0.7 + rnd() * 0.6),
            rnd() * 3,
            a,
            0,
            c.getHex(),
          ]);
        }
      };
    for (let i = 0; i < 9; i++) {
      const z = 3.8 + i * 2,
        k = i % 3;
      bush(-10.95, 0.75 + k * 0.12, z, 0.4, 0.5 + k * 0.12, 0.8, 130, 0.2, ["#3d6b2f", "#4f8036", "#64913d"][k]);
      if (k !== 1) bloom(-10.9, 1 + k * 0.1, z, 0.44, 0.5, 0.8, 70, 0.12, k ? "#e24a8a" : "#c2185b");
    } // bougainvillea along the wall
    for (let i = 0; i < 8; i++) {
      bush(-9.8 + i * 1.15, 0.55, 21.35, 0.5, 0.32, 0.3, 80, 0.16, i % 2 ? "#4d7f35" : "#6b9440");
      bloom(-9.8 + i * 1.15, 0.62, 21.35, 0.5, 0.3, 0.3, 26, 0.09, ["#f2b61c", "#e8601c"][i % 2]);
    }
    for (let i = 0; i < 9; i++)
      bush(2.27, 0.52, 7.2 + i * 1.65, 0.22, 0.3, 0.6, 70, 0.14, i % 2 ? "#41702c" : "#5a8a3a");
    for (let i = 0; i < 6; i++)
      bush(-8.1 + i * 1.2, 0.55, 0.87, 0.45, 0.3 + (i % 2) * 0.14, 0.3, 70, 0.16, i % 2 ? "#3f6f33" : "#7a9b45");
    bush(-9.9, 1.25, 1.4, 0.3, 0.34, 0.3, 90, 0.1, "#4a7f3a");
    for (const [x, z] of [
      [2.55, -0.35],
      [7.6, -0.4],
    ]) {
      bush(x, 4.25, z, 0.38, 0.5, 0.38, 110, 0.16, "#4d8036");
      bloom(x, 4.35, z, 0.4, 0.45, 0.4, 34, 0.09, "#d81b72");
    }
    bush(5.6, 0.7, -14.6, 2.2, 0.7, 1, 200, 0.3, "#41702f");
    bush(-4.5, 0.6, -14.8, 2.6, 0.6, 0.9, 200, 0.3, "#527f36");
    const m = new THREE.Matrix4(),
      im = new THREE.InstancedMesh(P, mat, list.length);
    list.forEach((l, i) => {
      m.compose(V.set(l[0], l[1], l[2]), Q.setFromEuler(E.set(l[4], l[5], l[6])), new THREE.Vector3(l[3], l[3], l[3]));
      im.setMatrixAt(i, m);
      im.setColorAt(i, c.setHex(l[7]));
    });
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    G.add(im);
    const bg = new THREE.PlaneGeometry(0.012, 1, 1, 3);
    bg.translate(0, 0.5, 0);
    {
      const p = bg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        p.setX(i, p.getX(i) * (1 - y * 0.85));
        p.setZ(i, y * y * 0.32);
      }
      bg.computeVertexNormals();
    }
    const bl = [],
      bmat = sway(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 })),
      N = low ? 1500 : 15000;
    for (let i = 0; i < N; i++) {
      const x = -10.5 + rnd() * 12.4,
        z = 1.6 + rnd() * 19.3;
      if (
        (x > -10.3 && x < -1.8 && z > 4.9 && z < 13.5) ||
        (x > 0.2 && x < 1.6) ||
        hyp(x + 6.2, z - 17.2) < 2.15 ||
        (x < -9.2 && z < 2.1)
      )
        continue;
      c.setHSL(0.2 + rnd() * 0.055, 0.4, 0.25 + rnd() * 0.14);
      bl.push([x, 0.015, z, 0.05 + rnd() * 0.06, rnd() * TAU, c.getHex()]);
    }
    const bi = new THREE.InstancedMesh(bg, bmat, bl.length);
    bl.forEach((l, i) => {
      m.compose(
        V.set(l[0], l[1], l[2]),
        Q.setFromEuler(E.set(0, l[4], 0, "YXZ")),
        new THREE.Vector3(1, l[3], l[3] * 1.4),
      );
      bi.setMatrixAt(i, m);
      bi.setColorAt(i, c.setHex(l[5]));
    });
    bi.receiveShadow = true;
    bi.frustumCulled = false;
    G.add(bi);
    this.green = [im, bi];
  }
  moving(mesh) {
    const G = this.G; // pivoting front door, sliding gate, flame, painted light
    {
      const p = (this.leaf = new THREE.Group());
      p.position.set(0.45, 0.3, 0.02);
      const K = new Kit();
      K.put("wood2", box(1.56, 2.42, 0.08, 0.008), 0.45, 1.22, 0);
      for (let i = 0; i < 9; i++) K.put("wood", new THREE.BoxGeometry(1.5, 0.012, 0.02), 0.45, 0.2 + i * 0.26, 0.045);
      K.put("alu", cyl(0.02, 0.02, 1.5, 10), 1.02, 1.2, 0.1);
      for (const y of [0.6, 1.8]) K.put("alu", new THREE.BoxGeometry(0.03, 0.03, 0.08), 1.02, y, 0.06);
      const q = K.done();
      for (const k in q) mesh(q[k], M[k] || V2[k], { to: p });
      G.add(p);
    }
    {
      const p = (this.slide = new THREE.Group());
      p.position.set(0, 0.05, 21.75);
      const K = new Kit();
      for (const y of [0.1, 1.9]) K.put("char", new THREE.BoxGeometry(5.4, 0.09, 0.07), 5.55, y, 0);
      for (const x of [2.9, 5.55, 8.2]) K.put("char", new THREE.BoxGeometry(0.08, 1.85, 0.07), x, 1, 0);
      for (let i = 0; i < 34; i++) K.put("teak", new THREE.BoxGeometry(0.085, 1.72, 0.03), 3 + i * 0.1555, 1, 0);
      const q = K.done();
      for (const k in q) mesh(q[k], V2[k], { to: p });
      G.add(p);
    }
    const flame = (this.flame = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.95),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { t: { value: 0 }, a: { value: 1 } },
        vertexShader:
          "varying vec2 u; void main(){ u=uv; vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy; gl_Position=projectionMatrix*m; }",
        fragmentShader:
          "varying vec2 u; uniform float t,a; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ vec2 p=vec2(u.x-.5,u.y); p.x+=(n(vec2(p.y*4.-t*3.,t*.7))-.5)*.35*p.y; float w=.34*(1.-p.y)*smoothstep(0.,.12,p.y); float f=smoothstep(w,w*.2,abs(p.x))*(.55+.9*n(vec2(p.x*7.,p.y*5.-t*4.))); vec3 c=mix(vec3(1.,.25,.04),vec3(1.,.85,.4),f*(1.-p.y)); gl_FragColor=vec4(c*f*1.6*a,1.); }",
      }),
    ));
    flame.position.set(this.fire[0], 0.86, this.fire[1]);
    G.add(flame);
    const spot = cv(128, 128, (g) => {
        const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        q.addColorStop(0, "rgba(255,255,255,.9)");
        q.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = q;
        g.fillRect(0, 0, 128, 128);
      }),
      add = (col) =>
        new THREE.MeshBasicMaterial({
          map: spot,
          color: col,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
      warm = add(0x9a6a2c),
      aqua = add(0x1c6f7a);
    this.glow = [
      [warm, 0.75],
      [aqua, 0.7],
    ];
    const pool = (x, z, w, d, y, m) => {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
      f.rotation.x = -Math.PI / 2;
      f.position.set(x, y, z);
      G.add(f);
    };
    for (const [x, z] of this.lampsAt) pool(x, z, 3.2, 3.2, 0.07, warm);
    pool(0.9, 1.6, 4.4, 3.6, 0.17, warm);
    pool(-4.7, 1.4, 9, 3.4, 0.06, warm);
    pool(this.fire[0], this.fire[1], 6, 6, 0.08, warm);
    pool(-7.1, 9.2, 10.5, 12.5, 0.42, aqua);
    pool(1.95, 23.4, 4, 2.4, 0.06, warm);
    this.lanterns();
    const ring = (this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.028, 6, 48),
      new THREE.MeshBasicMaterial({ color: 0x35d07f, transparent: true, opacity: 0.8 }),
    ));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(GAR[0], 0.08, GAR[1]);
    G.add(ring);
  }
  /** The lamps that light what is around them, not on Low. */
  lanterns() {
    this.lights = this.g.view.q.pbr
      ? [
          [-4.8, 2.6, -2.4, 0xffd09a, 11],
          [0.9, 2.5, 1.1, 0xffd8a8, 8],
          [this.fire[0], 0.95, this.fire[1], 0xff8a3a, 9],
          [-7.2, 0.75, 9.2, 0x4fe0ee, 8],
        ].map(([x, y, z, col, r]) => {
          const l = new THREE.PointLight(col, 0, r, 1.6);
          l.position.set(x, y, z);
          this.G.add(l);
          return l;
        })
      : [];
  }
  /** Another graphics setting: the garden and the lamps are made again with its numbers. */
  redress() {
    for (const m of this.green) m.removeFromParent();
    release(this.green);
    this.plants(rngOf(5));
    for (const l of this.lights) l.removeFromParent();
    this.lanterns();
  }
  at(x, z, yaw = 0) {
    const [X, Z] = this.h.at(x, z);
    return { x: X, z: Z, yaw: this.h.yaw + yaw };
  }
  spot() {
    return this.at(...GAR);
  }
  start() {
    return this.at(0.9, 16.4, Math.PI);
  }
  bring(i, s = this.spot()) {
    const g = this.g,
      c = this.cars.splice(i, 1)[0];
    for (const v of [...g.vehicles])
      if (v !== g.p.veh && hyp(v.x - s.x, v.z - s.z) < 3.6) {
        if (v.home) this.cars.push(v.home);
        g.removeVehicle(v);
      }
    const v = g.addVehicle(c.k, s.x, s.z, s.yaw, undefined, c.sd);
    v.keep = 1;
    v.home = c;
    return v;
  }
  park() {
    const i = this.cars.findIndex((c) => c.mine);
    if (i >= 0) this.bring(i, this.at(5.5, 12.6));
    const b = this.cars.findIndex((c) => c.k === "bike");
    if (b >= 0) this.bring(b, this.at(3.3, 1.5, 0.25));
  }
  count() {
    return this.saved().length;
  }
  gather() {
    const { g, h } = this;
    for (const v of [...g.vehicles])
      if (v.home && v !== g.p.veh && !v.dead) {
        const [x, z] = h.loc(v.x, v.z);
        if (x > 0 && x < 8.8 && z > -1 && z < 25) {
          this.cars.push(v.home);
          g.removeVehicle(v);
        }
      }
    this.cars.sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0));
    return this.cars.slice();
  }
  near() {
    const p = this.g.p;
    if (p.mode === "dead" || p.mount) return "";
    const [x, z] = this.h.loc(p.x, p.z);
    if (hyp(x - GAR[0], z - GAR[1]) < (p.mode === "veh" ? 3 : 1.9)) return "garage";
    return p.mode === "foot" && x > -0.2 && x < 2 && z > -5 && z < -3 ? "bed" : "";
  }
  prompt() {
    const n = this.near(),
      p = this.g.p;
    return n === "bed"
      ? "Go to your room"
      : n !== "garage"
        ? ""
        : p.mode === "veh"
          ? Math.abs(p.veh.v) < 4
            ? `Put the ${p.veh.s.n} in your garage`
            : ""
          : "Enter your garage";
  }
  use() {
    const n = this.near(),
      g = this.g,
      p = g.p;
    if (!n) return false;
    if (g.stars()) {
      g.ui.toast("Lose the police before going home.");
      return n === "bed";
    }
    if (n === "bed") {
      g.places.enter("room", { n: "Your room", x: p.x, z: p.z, dx: Math.sin(this.h.yaw), dz: Math.cos(this.h.yaw) });
      return true;
    }
    if (p.mode === "veh") {
      const v = p.veh;
      if (Math.abs(v.v) > 4) return false;
      if (this.cars.length > 11) {
        g.ui.toast("Your garage is full: twelve vehicles.");
        return true;
      }
      g.exit();
      this.cars.push(v.home || { k: v.k, sd: v.sd });
      g.removeVehicle(v);
      g.ui.toast(`${v.s.n} is in your garage, repaired and safe.`);
      g.ui.save?.();
      return true;
    }
    g.places.enter("garage", { n: "Your garage", x: p.x, z: p.z, dx: Math.sin(this.h.yaw), dz: Math.cos(this.h.yaw) });
    return true;
  }
  saved() {
    const out = this.cars.slice();
    for (const v of this.g.vehicles) if (v.home && !out.includes(v.home)) out.push(v.home);
    if (!out.some((c) => c.mine)) out.unshift({ k: "suv", sd: 3, mine: 1 });
    return out;
  }
  step(dt) {
    const { g, h } = this,
      p = g.p,
      [x, z] = h.loc(p.x, p.z),
      far = Math.abs(x) > 140 || Math.abs(z) > 140;
    for (const m of this.green) m.visible = !far;
    if (
      !(this.k = ((this.k | 0) + 1) % 120) &&
      !this.cars.some((c) => c.mine) &&
      !g.vehicles.some((v) => v.home?.mine && !v.dead)
    ) {
      this.cars.unshift({ k: "suv", sd: 3, mine: 1 });
      g.ui.toast("Your car has been towed back to your garage.");
    }
    if (far) {
      for (const l of this.lights) l.intensity = 0;
      return;
    }
    this.t += dt;
    if (this.time) this.time.value = this.t;
    const N = night.value,
      ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k));
    this.door = ease(this.door, p.mode === "foot" && x > -1.4 && x < 3 && z > -3.6 && z < 2.6 ? 1 : 0, 4);
    this.leaf.rotation.y = 1.5 * this.door;
    const gy = z > 14 && z < 32 && x > 0.5 && x < 11;
    this.gate = ease(this.gate, gy ? 1 : 0, 2.2);
    this.slide.position.x = -5.15 * this.gate;
    this.ct.offset.set(Math.sin(this.t * 0.23) * 0.06 + this.t * 0.008, Math.cos(this.t * 0.19) * 0.06);
    this.waterM.emissiveIntensity = 0.04 + N * 0.75;
    this.flame.material.uniforms.t.value = this.t;
    this.flame.material.uniforms.a.value = 0.25 + N * 0.85;
    this.flame.visible = N > 0.05 || g.time > 16.5;
    this.lampW.emissiveIntensity = 0.06 + N * 2;
    this.lampL.emissiveIntensity = 0.05 + N * 2.4;
    this.inside.emissiveIntensity = 0.02 + N * 0.42;
    this.panes.emissiveIntensity = N * 0.5;
    this.plate.emissiveIntensity = 0.05 + N * 0.9;
    for (const [m, k] of this.glow) m.opacity = N * k;
    this.pave.roughness = lerp(0.72, 0.5, N);
    const L = this.lights;
    if (L.length) {
      L[0].intensity = N * 20;
      L[1].intensity = N * 9;
      L[2].intensity = N * (13 + Math.sin(this.t * 11) * 2 + Math.sin(this.t * 17.3) * 1.6);
      L[3].intensity = N * 7;
    }
    this.ring.material.opacity = 0.4 + Math.sin(this.t * 3) * 0.2;
    this.ring.visible = !g.stars() && hyp(x - GAR[0], z - GAR[1]) < 40;
  }
}
