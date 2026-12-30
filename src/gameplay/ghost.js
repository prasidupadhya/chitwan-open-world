// Your best run of a race, driven again beside you as a pale shape.
import * as THREE from "three";
import { makeVehicle } from "../vehicles/makeVehicle.js";
import { angDiff, lerp } from "../world/world.js";

const STEP = 0.25, // seconds between two places
  PALE = new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.5, depthWrite: false });

/** Where the ghost was after t seconds: [x, y, z, yaw], or null when its run was over. path: whole numbers, tenths and hundredths. */
export function ghostAt(path, t) {
  const i = Math.floor(t / STEP) * 4,
    f = t / STEP - i / 4;
  if (i + 7 >= path.length) return null;
  const at = (k) => lerp(path[i + k], path[i + 4 + k], f) / 10,
    yaw = path[i + 3] / 100;
  return [at(0), at(1), at(2), yaw + angDiff(yaw, path[i + 7] / 100) * f];
}

export class Ghost {
  constructor(g, best) {
    this.g = g;
    this.best = best;
    this.path = [];
    this.t = 0;
    if (!best?.path) return;
    this.m = makeVehicle(best.k, best.sd);
    this.m.traverse((o) => {
      if (!o.isMesh) return;
      o.material = PALE;
      o.castShadow = o.receiveShadow = false;
    });
    this.m.visible = false;
    g.scene.add(this.m);
  }
  step(dt) {
    const v = this.g.p.veh;
    this.t += dt;
    if (v) {
      this.v = v;
      while (this.path.length / 4 <= this.t / STEP)
        this.path.push(...[v.x * 10, v.y * 10, v.z * 10, v.yaw * 100].map(Math.round));
    }
    if (!this.m) return;
    const q = ghostAt(this.best.path, this.t);
    this.m.visible = !!q;
    if (!q) return;
    this.m.position.set(q[0], q[1], q[2]);
    this.m.rotation.set(0, q[3], 0);
  }
  /** The run to keep, if it was the best. */
  end() {
    if (this.m) this.g.scene.remove(this.m);
    if (this.best && this.best.t <= this.t) return this.best;
    return { t: Math.round(this.t * 10) / 10, k: this.v?.k, sd: this.v?.sd, path: this.v ? this.path : null };
  }
}
