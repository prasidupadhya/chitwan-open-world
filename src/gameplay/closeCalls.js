// Passing other vehicles by a hair's breadth. Each one in a row is worth more, and one touch loses them all. The traffic
// police do not like it.
import { audio } from "../audio/audio.js";

const GAP = 0.9, // metres between the two
  CHAIN = 5; // seconds for the next one

export const worth = (n) => Math.min(5000, 60 * n * n);

export class CloseCalls {
  constructor(g) {
    this.g = g;
    this.n = this.left = 0;
  }
  step(dt) {
    const { g } = this,
      v = g.p.veh;
    if (g.p.mode !== "veh" || v.s.boat || v.s.air) {
      this.n = 0;
      this.v = null;
      return;
    }
    if (this.v === v && v.hp < this.hp - 1 && this.n) {
      if (this.n > 1) g.ui.toast("You touched something. The close calls are gone.");
      this.n = 0;
    }
    this.v = v;
    this.hp = v.hp;
    if (v.v > 12) {
      const S = Math.sin(v.yaw),
        C = Math.cos(v.yaw);
      for (const o of g.vehicles) {
        if (o === v || !o.drv || o.dead || g.t - (o.near || -9) < 6) continue;
        const dx = o.x - v.x,
          dz = o.z - v.z,
          gap = Math.abs(dx * C - dz * S) - (o.s.W + v.s.W) / 2;
        if (Math.abs(dx * S + dz * C) > (o.s.L + v.s.L) * 0.35 || gap < 0 || gap > GAP) continue;
        if (v.v - o.v * Math.cos(o.yaw - v.yaw) < 5) continue; // side by side is no art
        o.near = g.t;
        this.n++;
        this.left = CHAIN;
        g.patrol.sum.fast += 0.5;
        g.today.did("close", this.n, true);
        audio.play("slash", 0.8);
      }
    }
    if (!this.n || (this.left -= dt) > 0) return;
    if (this.n > 1) g.pay(worth(this.n), `Close calls ×${this.n}`);
    this.n = 0;
  }
  hud() {
    return this.n > 1
      ? { n: `Close calls ×${this.n}`, t: `रु ${worth(this.n)} if you touch nothing`, time: Math.max(0, this.left) }
      : null;
  }
}
