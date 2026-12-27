// A friend who walks with you also gets in the car, sits behind you on the bike, eats at the stall beside you.
import { Meal } from "./eating.js";
import { posePerson } from "./poses.js";
import { ride } from "./riding.js";
import { clamp } from "../world/world.js";

import * as THREE from "three";
const FITS = (v) => (v.s.two ? v.k !== "bmx" : v.k !== "tractor" && v.k !== "truck" && v.k !== "canoe");
export const Pal = {
  palIn(v) {
    const T = this.talk,
      c = T.walk ? T.o : T.with;
    if (!c || c.dead || this.dist(c) > 14) return;
    T.end(1);
    T.with = null;
    this.palBack = null;
    c.meal?.end(1);
    c.meal = null;
    if (!FITS(v)) {
      this.ui.toast(`No room for ${T.who(c)} on the ${v.s.n.toLowerCase()}.`);
      T.shout(c, "by1");
      return;
    }
    this.peds.splice(this.peds.indexOf(c) >>> 0, 1);
    this.scene.remove(c.m);
    v.m.add(c.m);
    c.m.visible = true;
    c.m.rotation.set(0, 0, 0);
    v.pal = this.p.pal = c;
    c.follow = 0;
    T.say1(c, "g_ride");
    this.palPose();
  },
  palPose() {
    const c = this.p.pal,
      v = this.p.veh;
    if (!c || !v) return;
    const m = c.m,
      s = v.s.seat;
    if (v.s.two || v.k === "jetski") {
      m.position.set(...s);
      ride(m, v.k, s, {
        lean: v.s.boat ? -(v.roll || 0) * 0.7 : v.b?.φ || 0,
        ax: v.sax || 0,
        v: Math.abs(v.v),
        st: 0,
        foot: 0,
        pillion: 1,
      });
    } else {
      m.position.set(v.k === "safari" ? 0.28 : -s[0], s[1], v.k === "safari" ? s[2] - 1.15 : s[2]);
      posePerson(m, "drive", this.t, 0, { lap: 1, look: Math.sin(this.t * 0.31) * 0.5 });
      m.userData.B.chest.rotation.x -= clamp(v.ax || 0, -8, 5) * 0.02;
    }
  },
  palOut(thrown) {
    const p = this.p,
      c = p.pal;
    if (!c) return;
    p.pal = null;
    const v = p.veh || c.v0;
    c.m.removeFromParent();
    this.scene.add(c.m);
    this.peds.push(c);
    const side = v
      ? { x: v.x - Math.cos(v.yaw) * (v.s.W / 2 + 0.7), z: v.z + Math.sin(v.yaw) * (v.s.W / 2 + 0.7) }
      : { x: p.x + 1, z: p.z };
    if (v) v.pal = null;
    if (
      this.w.deckAt(side.x, side.z) === undefined &&
      this.w.waterLevel(side.x, side.z) > this.w.height(side.x, side.z) + 0.3
    ) {
      side.x = p.x + 0.7;
      side.z = p.z;
    }
    this.w.push(side, 0.4, p.y);
    Object.assign(c, {
      x: side.x,
      z: side.z,
      y: this.w.surface(side.x, side.z, p.y + 1),
      yaw: v ? v.yaw : p.yaw,
      v: 0,
      ri: undefined,
      pause: 1,
      kx: 0,
      kz: 0,
    });
    c.m.position.set(c.x, c.y, c.z);
    c.m.rotation.set(0, c.yaw, 0);
    if (thrown) {
      c.fear = 6;
      return;
    }
    this.palBack = c;
  },
  palEat(f, hold, S) {
    const c = this.talk.with;
    if (!c || c.dead || this.dist(c) > 9) return;
    {
      const p = this.p,
        a = S.ry,
        X = Math.cos(a),
        Z = -Math.sin(a),
        ok = [1, -1]
          .map((q) => {
            const o = { x: p.x + X * q * 0.95, z: p.z + Z * q * 0.95 },
              u = { ...o };
            this.w.pushPosts(o, 0.3);
            this.w.push(o, 0.3, p.y);
            return { x: o.x, z: o.z, q: Math.hypot(o.x - u.x, o.z - u.z) + Math.hypot(o.x - c.x, o.z - c.z) * 0.2 };
          })
          .sort((x, y) => x.q - y.q)[0];
      c.slot = [ok.x, ok.z, a + Math.PI, 4];
    }
    const m = c.m,
      k = 1 / m.scale.y,
      pl = this.places.plate(
        f.id,
        {
          mesh: (geo, mt, o) => {
            const q = new THREE.Mesh(geo, mt);
            q.castShadow = true;
            o.to.add(q);
            return q;
          },
          in: m,
        },
        0,
        0,
        0,
      );
    pl.position.set(0.03 * k, 1.14 * k, 0.34 * k);
    pl.scale.setScalar(k * 0.9);
    c.meal?.end(1);
    c.meal = new Meal(m, f.id, pl, [0.03, 1.155, 0.34], { hold, vol: 0.4, u: -0.3 });
  },
  palStep(dt) {
    const T = this.talk,
      p = this.p;
    this.palPose();
    if (p.pal && !p.veh) this.palOut(1);
    if (this.palBack && p.mode === "foot" && !T.o) {
      const c = this.palBack;
      this.palBack = null;
      T.again(c);
    }
    if (T.with && !T.o && !p.pose && !p.talk && p.mode === "foot" && !this.places.room) {
      const c = T.with;
      T.with = null;
      if (!c.dead && !(c.fear > 0) && this.dist(c) < 16 && c.pal > 0) T.again(c);
      else c.follow = 0;
    }
  },
};
