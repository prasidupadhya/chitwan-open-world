// Eating and drinking, bite by bite. A fork, spoon, fingers, skewer or tea glass goes down to the food, comes up to the mouth, and the plate empties.
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { EATEN } from "../gameplay/dishes.js";
import { dine } from "./motion.js";
import { std } from "../world/home.js";

const steel = std(0xd9dcde, 0.25, 0.85),
  M = {},
  mat = (c) => (M[c] ||= std(c, 0.55));
const HOW = {
  momo: ["fork", 0xefe3cd, 6],
  cmomo: ["fork", 0xc2512c, 6],
  chowmein: ["fork", 0xd9a653, 6],
  taas: ["hand", 0x8a4a2a, 6],
  samay: ["hand", 0xead9b0, 6],
  dal: ["hand", 0xf3eee0, 7],
  dhido: ["hand", 0x8c6a4a, 6],
  jhol: ["spoon", 0xefe3cd, 6],
  thukpa: ["spoon", 0xe0b46a, 6],
  juju: ["spoon", 0xf4ead2, 5],
  chatpate: ["spoon", 0xd8b06a, 5],
  laphing: ["fork", 0xe8d79c, 5],
  sekuwa: ["stick", 0x7a3f22, 5],
  samosa: ["hand", 0xc98a3c, 4],
  sel: ["hand", 0xb9752e, 4],
  pani: ["hand", 0xc99a52, 6],
  chiya: ["glass", 0xb9824e, 5],
  ...EATEN,
};
const LEN = { fork: 2.25, spoon: 2.4, chop: 2.2, hand: 2.2, stick: 2.3, glass: 3.5 };
// tools lie along +y with the working end at the origin
function tool(k) {
  const G = new THREE.Group(),
    add = (g, m, x = 0, y = 0, z = 0, rx = 0, rz = 0) => {
      const q = new THREE.Mesh(g, m);
      q.position.set(x, y, z);
      q.rotation.set(rx, 0, rz);
      q.castShadow = true;
      G.add(q);
      return q;
    };
  if (k === "fork") {
    for (const x of [-0.0085, -0.0028, 0.0028, 0.0085])
      add(new THREE.BoxGeometry(0.0022, 0.045, 0.0014), steel, x, 0.02);
    add(new THREE.BoxGeometry(0.022, 0.018, 0.002), steel, 0, 0.05);
    add(new THREE.CylinderGeometry(0.0036, 0.0026, 0.13, 7), steel, 0, 0.122);
  } else if (k === "spoon") {
    const b = add(new THREE.SphereGeometry(0.02, 14, 8, 0, 6.3, 1.57, 1.57), steel, 0, 0.024, 0, -Math.PI / 2);
    b.scale.set(0.82, 0.45, 1.25);
    b.material = b.material.clone();
    b.material.side = THREE.DoubleSide;
    add(new THREE.CylinderGeometry(0.0036, 0.0024, 0.13, 7), steel, 0, 0.112);
  } else if (k === "chop")
    for (const s of [-1, 1])
      add(new THREE.CylinderGeometry(0.0028, 0.0016, 0.2, 6), mat(0x7a4a2a), s * 0.004, 0.1, 0, 0, s * -0.035);
  else if (k === "stick") {
    add(new THREE.CylinderGeometry(0.0024, 0.0024, 0.24, 6), mat(0xa9793f), 0, 0.11);
  }
  return G;
}
export class Meal {
  // one dish for one person. parent = the body, food = the dish on the table, at = where it stands seen from the body [right.., up, forward] in metres
  constructor(o, id, food, at, opt = {}) {
    const [k, c, n] = HOW[id] || HOW.dal;
    Object.assign(this, {
      o,
      id,
      k,
      food,
      at,
      n,
      u: opt.u ?? 0,
      left: n,
      T: LEN[k],
      hold: opt.hold,
      loop: opt.loop,
      vol: opt.vol ?? 1,
    });
    this.tool = k === "glass" ? food : tool(k);
    this.bit = new THREE.Mesh(
      k === "stick"
        ? new THREE.SphereGeometry(0.015, 8, 6)
        : new THREE.SphereGeometry(id.endsWith("momo") || id === "jhol" ? 0.0205 : 0.0145, 10, 8),
      mat(c),
    );
    this.bit.scale.set(1.05, 0.8, 1);
    this.bit.position.y = k === "spoon" ? 0.024 : 0.008;
    if (k !== "glass") {
      this.tool.add(this.bit);
      o.add(this.tool);
    } else {
      this.home = food.parent;
      o.add(food);
      food.scale.setScalar(1 / o.scale.y);
      this.tea = food.children.find((c) => /tea/i.test(c.name)) || food.children.at(-1);
    }
    this.tool.scale.setScalar(1 / o.scale.y);
    this.rng = food.children.map((c) => [c, c.geometry.attributes.position.count]);
  }
  // empties the plate piece by piece: the pieces were built one after another, so drawing fewer removes whole pieces
  level(f) {
    if (this.k === "glass") {
      if (this.tea) {
        this.tea.scale.y = Math.max(0.04, f);
        this.tea.position.y = -0.034 * (1 - f);
      }
      return;
    }
    this.rng.forEach(([c, n], i) => {
      if (i) c.geometry.setDrawRange(0, Math.ceil((n * f) / 3) * 3);
    });
  }
  // returns true when the last bite is gone
  step(dt, speak) {
    const u0 = this.u;
    if (!(speak && this.u < 0.08)) this.u += dt / this.T;
    if (u0 < 0.3 && this.u >= 0.3) {
      const f = (this.left - 1) / this.n;
      if (this.k !== "glass") this.level(f);
    }
    if (u0 < 0.62 && this.u >= 0.62) {
      if (this.vol) audio.play(this.k === "glass" ? "drink" : "eat", 0.75 * this.vol);
    }
    if (this.k === "glass" && this.u > 0.6 && this.u < 0.76) this.level((this.left - (this.u - 0.6) / 0.16) / this.n);
    if (this.u >= 1) {
      this.u -= 1;
      this.left--;
      if (this.left <= 0) {
        if (!this.loop) {
          this.left = 0;
          return true;
        }
        this.left = this.n;
        this.level(1);
      }
    }
    this.bit.visible = this.k !== "glass" && this.u > 0.27 && this.u < 0.64;
    return false;
  }
  move(o) {
    if (this.k === "glass") {
      if (this.food.parent === this.o) o.add(this.food);
    } else o.add(this.tool);
    this.o = o;
  } // the eater has changed body
  pose(B) {
    dine(B, this.o, this);
  }
  end(gone) {
    if (this.k === "glass") {
      this.food.scale.setScalar(1);
      this.home?.add(this.food);
    }
    this.tool.removeFromParent();
    if (gone) this.food.removeFromParent();
  }
}
