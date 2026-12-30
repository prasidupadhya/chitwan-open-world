// Water from the road and smoke from the exhaust: mist and drops behind every wheel, a splash in a puddle, raindrops that burst on the ground.
import * as THREE from "three";
import { puddleAt } from "../render/filmLook.js";
import { CROWN, DROP, MIST, SMOKE, SOOT, Spray } from "../render/particles.js";
import { night } from "../render/sharedUniforms.js";
import { clamp } from "../world/world.js";
import { exhaust, sprayRate } from "./drivingFeel.js";

const R = Math.random,
  A = () => R() - 0.5;

export class WheelSpray {
  constructor(gfx, scene) {
    this.gfx = gfx;
    this.pool = new Spray(scene, gfx.fx.spray);
    this.drip = 0;
    this.colour = new THREE.Color();
  }

  step(dt, g) {
    const { gfx, pool } = this,
      wet = gfx.wetness,
      p = g.p;
    if (!g.places.room) {
      for (const v of g.vehicles) {
        if (v.s.boat || v.dead || !v.m.visible) continue;
        const d = g.dist(v);
        if (d < 75) this.vehicle(dt, g, v, wet, d);
      }
      if (gfx.rain > 0.05) this.drops(dt, g);
    }
    // lit by the sky, and at night a little by the lamps of the town
    const { hor } = g.view.skyU,
      sun = g.view.sun,
      s = Math.min(3.4, sun.intensity) * 0.17,
      n = night.value;
    this.colour.setRGB(
      hor.value.r * 0.72 + sun.color.r * s * (1 - n) + 0.05 * n,
      hor.value.g * 0.72 + sun.color.g * s * (1 - n) + 0.045 * n,
      hor.value.b * 0.72 + sun.color.b * s * (1 - n) + 0.035 * n,
    );
    pool.step(dt, p.x, p.z, this.colour);
  }

  vehicle(dt, g, v, wet, d) {
    const { pool, gfx } = this,
      sp = Math.abs(v.v),
      me = v === g.p.veh,
      S = Math.sin(v.yaw),
      C = Math.cos(v.yaw),
      steer = me ? v.st || 0 : clamp((v.ay || 0) / 5, -1, 1),
      half = v.s.two ? 0 : v.s.W / 2 - 0.16,
      road = !v.on_ || v.on_ === "road",
      go = v.v * 0.3;
    if (v.b?.air > 0.1) return;
    let n = (v.sprayN = (v.sprayN || 0) + sprayRate(sp, steer, wet) * (road ? 1 : 0.35) * gfx.fx.sprayRate * dt * 2);
    for (v.sprayN = n % 1, n = Math.min(4, n | 0); n > 0; n--) {
      const side = half ? (R() < 0.5 ? 1 : -1) : 0,
        back = v.s.L * (R() < 0.72 ? -0.4 : 0.28),
        x = v.x + S * back + C * half * side,
        z = v.z + C * back - S * half * side,
        out = side * (0.5 + sp * 0.045) + steer * sp * 0.09 + A() * 0.8,
        drop = R() < 0.4;
      pool.emit(
        x,
        v.y + 0.1,
        z,
        S * go + C * out,
        (drop ? 0.9 + sp * 0.09 : 0.35 + sp * 0.035) * (0.5 + R()),
        C * go - S * out,
        drop ? 0.4 + R() * 0.25 : 0.45 + sp * 0.016 + R() * 0.3,
        drop ? 0.02 + R() * 0.025 : 0.22 + sp * 0.012,
        drop ? 0 : 3,
        drop ? 0.55 : clamp(0.07 + sp * 0.011, 0, 0.34),
        drop ? DROP : MIST,
      );
    }
    if (d < 45 && road && wet > 0.2 && sp > 1.5) this.puddles(g, v, sp, S, C, half);
    if (d < 32 && (v.drv || me)) {
      const { rate, soot } = exhaust(v.k, v.thr ?? clamp((v.ax || 0) / 2.5, 0, 1), sp);
      let m = (v.smokeN = (v.smokeN || 0) + rate * gfx.fx.sprayRate * dt);
      for (v.smokeN = m % 1, m = Math.min(2, m | 0); m > 0; m--)
        pool.emit(
          v.x - S * v.s.L * 0.49 + C * half * 0.6,
          v.y + (v.s.two ? 0.35 : 0.32),
          v.z - C * v.s.L * 0.49 - S * half * 0.6,
          -S * 0.7 + S * go + A() * 0.3,
          0.25 + R() * 0.3,
          -C * 0.7 + C * go + A() * 0.3,
          0.7 + R() * 0.6,
          0.09,
          5,
          0.1 + 0.08 * wet + 0.25 * soot,
          soot > 0.3 ? SOOT : SMOKE,
        );
    }
  }

  // the same sum as in the picture of the road, so it splashes where you see the puddle
  puddles(g, v, sp, S, C, half) {
    const { pool, gfx } = this;
    for (let side = half ? -1 : 0; side < 2; side += 2) {
      const x = v.x + S * v.s.L * 0.3 + C * half * side,
        z = v.z + C * v.s.L * 0.3 - S * half * side,
        key = side < 0 ? "puddleL" : "puddleR",
        deep = puddleAt(x, z, 0.02, gfx.wetness);
      if (deep > 0.5 && !v[key]) {
        // water hides the hole: the body dips and rocks
        v.jolt = Math.max(v.jolt || 0, clamp(sp * 0.03, 0.1, 0.45));
        if (v.dp !== undefined) v.dp += clamp(sp * 0.03, 0, 0.3);
        const n = Math.round(clamp(4 + sp * 1.3, 4, 26) * gfx.fx.sprayRate);
        for (let i = 0; i < n; i++) {
          const o = (side || (i & 1) * 2 - 1) * (0.8 + sp * 0.16) * (0.5 + R()),
            drop = i % 3 > 0;
          pool.emit(
            x + A() * 0.3,
            v.y + 0.05,
            z + A() * 0.3,
            S * v.v * 0.35 + C * o + A(),
            (1 + sp * 0.12) * (0.5 + R()),
            C * v.v * 0.35 - S * o + A(),
            0.35 + R() * 0.4,
            drop ? 0.03 + R() * 0.03 : 0.3 + sp * 0.012,
            drop ? 0 : 2.4,
            drop ? 0.7 : 0.3,
            drop ? DROP : MIST,
          );
        }
      }
      v[key] = deep > 0.5;
    }
  }

  // each raindrop that lands near you leaves a small crown for a sixth of a second
  drops(dt, g) {
    const { gfx, pool } = this,
      eye = g.view.cam.position;
    this.drip += gfx.rain * gfx.fx.drips * dt;
    for (; this.drip >= 1; this.drip--) {
      const a = R() * 6.283,
        d = 1.2 + 11 * Math.sqrt(R()),
        x = eye.x + Math.cos(a) * d,
        z = eye.z + Math.sin(a) * d,
        y = Math.max(g.w.surface(x, z, g.p.y + 0.6), g.w.waterLevel(x, z));
      pool.emit(x, y + 0.03, z, 0, 0, 0, 0.17, 0.11, 0.4, 0.5, CROWN);
    }
  }

  dispose() {
    this.pool.dispose();
  }
}
