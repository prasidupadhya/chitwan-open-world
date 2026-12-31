// The people in the streets: where they walk, what they fear, how many there are.

import { audio } from "../audio/audio.js";
import { LAZY } from "../gameplay/game.js";
import { openLand } from "../gameplay/player.js";
import { detail, retire } from "./bodies.js";
import { TOWNSFOLK, makePed, makePerson } from "./cast.js";
import { M as motion, gait } from "./motion.js";
import { posePerson } from "./poses.js";
import { drivers, isOpen, landAt, landOf, mayEnter, vehicleFor, walkerFor, walkers } from "./whoIsOut.js";
import { VEH } from "../vehicles/vehicleData.js";
import { inField } from "../world/landmarkSites.js";
import { TAU, angDiff, clamp, hyp, rngOf } from "../world/world.js";
import { umbrella } from "./umbrella.js";

const R = Math.random,
  pick = (a) => a[(R() * a.length) | 0],
  approach = (a, b, d) => (a < b ? Math.min(a + d, b) : Math.max(a - d, b)),
  BODIES = 12, // dead people who may lie around at the same time
  FIELD = 96, // one group of farmers in a square of this size at most
  AT = {}, // a place on a road, filled again for every walker
  standing = (o) => {
    const at = (o.root ||= [0, 0, 0]);
    at[0] = o.x;
    at[1] = o.z;
    at[2] = o.yaw;
    return at;
  },
  aside = (o, S, C, q, far) => {
    // how much o, heading (S, C), turns to walk round q
    const dx = q.x - o.x,
      dz = q.z - o.z,
      d = hyp(dx, dz);
    if (q === o || d > far || d < 0.01 || dx * S + dz * C < 0.25 * d) return 0;
    return (dx * C - dz * S > 0 ? -1 : 1) * 0.95 * (1 - d / far);
  };

export const Townspeople = {
  // ---------- wildlife ----------
  // ---------- pedestrians and police on foot ----------
  addPed(x, z, near, who) {
    const o = {
      x,
      z,
      y: this.w.surface(x, z, 99),
      m: who ? makePerson({ who }) : makePed((R() * TOWNSFOLK) | 0),
      hp: 60,
      yaw: R() * TAU,
      walk: R() * 9,
      kx: 0,
      kz: 0,
      sp: 1.1 + R() * 0.6,
      side: R() < 0.5 ? -1 : 1,
      fear: 0,
    };
    o.m.position.set(x, o.y, z);
    o.m.rotation.y = o.yaw;
    this.scene.add(o.m);
    this.peds.push(o);
    return o;
  },

  around(o, ty) {
    const p = this.p,
      S = Math.sin(ty),
      C = Math.cos(ty);
    let t = 0;
    for (const q of this.peds) if (!q.dead) t += aside(o, S, C, q, 1.7);
    if (p.mode === "foot") t += aside(o, S, C, p.mount || p, p.mount ? 3.5 : 1.9);
    for (const v of this.vehicles)
      if (Math.abs(v.v) < 1 && Math.abs(v.x - o.x) + Math.abs(v.z - o.z) < 9) t += aside(o, S, C, v, v.s.L / 2 + 1.3);
    return ty + clamp(t, -1.2, 1.2);
  },

  /** Nobody walks through anybody: a goes out of the way of b. */
  apart(a, b) {
    const x = a.x - b.x,
      z = a.z - b.z,
      d = hyp(x, z);
    if (d > 0.5 || d < 1e-4 || b.dead || b.sleep > 0 || b.up > 0 || b.veh || Math.abs(a.y - b.y) > 1.2) return;
    a.x += (x / d) * (0.5 - d);
    a.z += (z / d) * (0.5 - d);
  },

  walker(o, dt, v, ty) {
    const { w } = this;
    v = o.v = approach(o.v || 0, v, (v > 3 ? 9 : 3.2) * dt);
    const tr = v > 3 ? 8 : 4.2;
    if (ty !== null) o.yaw += clamp(angDiff(o.yaw, ty) * Math.min(1, dt * 9), -tr * dt, tr * dt);
    o.kx *= 1 - 4 * dt;
    o.kz *= 1 - 4 * dt;
    const x = o.x + (Math.sin(o.yaw) * v + o.kx) * dt,
      z = o.z + (Math.cos(o.yaw) * v + o.kz) * dt;
    if (w.zone(x, z) === "chitwan") {
      o.x = x;
      o.z = z;
    } else o.yaw += Math.PI;
    w.push(o, 0.32, o.y + 0.3);
    if (this.dist(o) < 60) {
      this.pushCars(o, 0.24);
      if (v > 0.1 && this.p.mode === "foot") this.apart(o, this.p);
      const h_ = o.x,
        i_ = o.z;
      w.pushGoods(o, 0.24);
      if (o.x !== h_ || o.z !== i_) o.side_ = 1;
    }
    const s = w.surface(o.x, o.z, o.y),
      wl = w.waterLevel(o.x, o.z);
    o.y = o.y > s + 0.1 ? Math.max(s, o.y - 6 * dt) : s;
    if (o.y < wl - 0.8) o.y = wl - 0.8;
    o.walk += gait(v) * dt;
    o.m.position.set(o.x, o.y, o.z);
    o.m.rotation.y = o.yaw;
  },

  stepPeds(dt) {
    const { w, p } = this;
    motion.sl = null;
    for (const o of this.peds) {
      if (o.dead) {
        this.fallen(o, dt);
        continue;
      }
      {
        const u = o.m.userData,
          d = this.dist(o),
          sees = d < 6 && Math.sin(this.t * 0.7 + o.sp * 50) > 0.45;
        u.base = o.foe
          ? "angry"
          : o.fear > 0 || (o.stay && o.swim)
            ? "afraid"
            : o.talk || o.follow || o.meal
              ? "kind"
              : o.sp > 1.45
                ? "stern"
                : o.sp < 1.3
                  ? "kind"
                  : "calm";
        if (!o.talk && !(this.talk.ch && (this.talk.ch.a === o || this.talk.ch.b === o))) {
          if (sees) {
            const L = (u.look ||= [0, 0, 0]);
            L[0] = p.x;
            L[1] = p.y + 1.6;
            L[2] = p.z;
          } else u.look = null;
        }
      }
      motion.sl = o.m.still || this.dist(o) > 24 || o.swim ? null : this.slope(o, o, dt);
      o.hitT = Math.max(0, (o.hitT || 0) - dt);
      if (this.fallen(o, dt)) continue;
      if (o.talk) {
        const y = Math.atan2(p.x - o.x, p.z - o.z);
        o.yaw += angDiff(o.yaw, y) * Math.min(1, dt * 7);
        this.walker(o, dt, 0, null);
        posePerson(o.m, "idle", this.t + o.sp * 9, 0, { talk: o.speak > 0.1 ? this.t + o.sp * 9 : 0, listen: 1 });
        continue;
      }
      if (o.duty) {
        this.patrol.move(o, dt);
        continue;
      }
      if (o.foe) {
        const d = this.dist(o),
          up = p.mode !== "dead" && d < (o.hunt || 45);
        o.cd = (o.cd || 0.6) - dt;
        const was = o.sw || 0;
        o.sw = Math.max(0, was - dt * 2.2);
        if (was > 0.54 && o.sw <= 0.54 && d < 1.6 && up) this.hurtPlayer(9, o.x, o.z, 2);
        this.walker(
          o,
          dt,
          up && d > 1.05 ? Math.min(5.7, 1 + d * 2) : 0,
          up ? this.around(o, Math.atan2(p.x - o.x, p.z - o.z)) : null,
        );
        posePerson(o.m, o.v > 0.15 ? "walk" : "idle", o.v > 0.15 ? o.walk : this.t, o.v, {
          fight: d < 4,
          atk: o.sw > 0 ? { k: "fist", n: o.an, u: 1 - o.sw, tx: [0, 1.5, Math.max(0.5, d - 0.1)] } : null,
        });
        if (up && d < 1.5 && o.cd <= 0) {
          o.cd = 1.2 + R() * 0.5;
          o.sw = 1;
          o.an = (R() * 4) | 0;
        }
        continue;
      }
      if (o.pal && (o.pal -= dt) <= 0) {
        o.pal = o.follow = 0;
        this.talk.shout(o, "by1");
      }
      if (o.meal) {
        const s = o.slot,
          sd = s ? hyp(s[0] - o.x, s[1] - o.z) : 0;
        if (s && sd > 0.12 && (s[3] -= dt) > 0) {
          o.meal.food.visible = false;
          this.walker(o, dt, Math.min(1.3, 0.3 + sd * 2), Math.atan2(s[0] - o.x, s[1] - o.z));
          posePerson(o.m, "walk", o.walk, o.v);
          continue;
        }
        o.meal.food.visible = true;
        this.walker(o, dt, 0, null);
        const y = Math.atan2(p.x - o.x, p.z - o.z);
        o.yaw += angDiff(o.yaw, s ? s[2] + clamp(angDiff(s[2], y), -0.5, 0.5) : y) * Math.min(1, dt * 4);
        const end = o.meal.step(dt, o.speak > 0.1);
        posePerson(o.m, "idle", this.t + 3, 0, { dine: o.meal });
        if (end || o.fear > 0) {
          o.meal.end(1);
          o.meal = null;
          if (end) {
            o.mood = (o.mood || 0) + 1;
            this.talk.say1(o, "g_ty");
          }
        }
        continue;
      }
      if (o.follow) {
        const d = this.dist(o);
        this.walker(o, dt, d > 2.6 ? Math.min(6.5, d) : 0, Math.atan2(p.x - o.x, p.z - o.z));
        const deep = w.waterLevel(o.x, o.z) - w.height(o.x, o.z) > 1.1 && !w.deckAt(o.x, o.z);
        if (deep) {
          o.y = w.waterLevel(o.x, o.z) - 1.2 + Math.sin(this.t * 2) * 0.05;
          o.m.position.y = o.y;
        }
        posePerson(o.m, deep ? "swim" : o.v > 0.15 ? "walk" : "idle", !deep && o.v > 0.15 ? o.walk : this.t, o.v);
        continue;
      }
      if (p.emote?.crowd && p.emote.t > 1 && this.dist(o) < 8 && !(o.fear > 0) && !o.cop && !o.quest && !o.swim) {
        o.v = 0;
        const y = Math.atan2(p.x - o.x, p.z - o.z);
        o.yaw += angDiff(o.yaw, y) * Math.min(1, dt * 5);
        o.m.rotation.y = o.yaw;
        posePerson(o.m, "idle", this.t + o.sp * 9, 0, { clip: o.sp > 1.3 ? "clap" : "cheer", ct: this.t + o.sp * 3 });
        continue;
      }
      if (this.tick % 20 === ((o.sp * 1e4) | 0) % 20 && !o.quest) this.wary(o);
      if (o.stay) {
        posePerson(o.m, o.swim ? "swim" : "idle", this.t, 0, { call4help: this.dist(o) > 8 });
        if (o.swim && this.dist(o) < 60 && this.t - (o.shoutT || -9) > 7) this.talk.shout(o, "help");
        if (o.swim) o.y = w.waterLevel(o.x, o.z) - 1.2 + Math.sin(this.t * 2) * 0.06;
        o.m.position.set(o.x, o.y, o.z);
        continue;
      }
      if (o.post && (o.fear > 0 || o.follow || o.pal)) o.post = null;
      if (o.post) {
        const s = o.post,
          d = this.dist(o),
          sit = s[3] === "sit",
          me = d < 2.6 && p.mode === "foot" && !sit;
        let y = s[2];
        if (me) y = Math.atan2(p.x - o.x, p.z - o.z);
        o.v = 0;
        o.yaw += angDiff(o.yaw, y) * Math.min(1, dt * 4);
        const T = this.t + (s[5] % 31),
          turn = Math.sin(T * 0.37) > 0,
          says = s[3] === "keeper" ? turn : s[3] === "buyer" ? !turn : 0;
        if (s[3] === "field") {
          this.till(o, T);
          continue;
        }
        o.y = w.surface(o.x, o.z, o.y);
        o.m.position.set(o.x, o.y + (sit ? -0.02 : 0), o.z);
        o.m.rotation.set(0, o.yaw, 0);
        posePerson(
          o.m,
          sit ? "sit" : "idle",
          T,
          0,
          sit ? { eat: T } : { talk: says && !me ? T : 0, listen: !says, root: d < 14 && standing(o) },
        );
        if (s[3] === "traffic" && !me && !o.m.still) this.patrol.signal(o);
        continue;
      }
      if (o.fear > 0) {
        o.fear -= dt;
        const from = o.from && !o.from.dead ? o.from : p;
        if (o.fear <= 0) o.from = null;
        if (R() < dt * 0.25) {
          const armed = p.weapon >= 1 && this.dist(o) < 16;
          this.talk.shout(o, armed && R() < 0.5 ? "fear2" : R() < 0.5 ? "run" : "no1");
        }
        this.walker(
          o,
          dt,
          o.cut > 0 ? 1.5 : 5.6, // wounded people only limp away
          Math.atan2(o.x - from.x, o.z - from.z) + Math.sin(o.walk * 0.2 + o.sp * 9) * 0.5,
        );
        posePerson(o.m, "walk", o.walk, o.v, o.cut > 0 ? { crouch: 0.2 } : undefined);
        o.ri = undefined;
        continue;
      }
      if (this.tick % 40 === ((o.sp * 1e4) | 0) % 40 && this.dist(o) < 5) {
        if (p.mode === "veh" && p.sp > 5 && this.dist(o) < 4.5) this.talk.shout(o, "drv1", 0.35);
        else if (p.mode === "veh" ? p.veh.s.two && p.sp < 6 : this.dist(o) < 1 && p.sp > 2.5)
          this.talk.shout(o, p.mode === "veh" ? "bike" : "bump", p.mode === "veh" ? 0.1 : 1);
        else if (p.mode === "foot" && /_(gym|swim)$/.test(p.mesh.userData.who) && !w.inPark(p.x, p.z) && this.riv < 0.3)
          this.talk.shout(o, "bare", 0.12);
      }
      if (o.ri === undefined) {
        const q = w.nearestRoad(o.x, o.z, 6);
        if (!q) {
          o.fear = 1;
          continue;
        }
        o.ri = q.r.i;
        o.fw = R() < 0.5 ? 1 : 0;
        let bd = 1e9;
        for (let d = 0; d <= q.r.len; d += 3) {
          const a = w.along(q.r, d, o.fw, AT),
            e = hyp(a.x - o.x, a.z - o.z);
          if (e < bd) {
            bd = e;
            o.d = d;
          }
        }
      }
      const r = w.roads[o.ri],
        haste = this.shelter(o);
      if (o.pause > 0) {
        o.pause -= dt;
        this.walker(o, dt, 0, null);
        posePerson(o.m, o.v > 0.15 ? "walk" : "idle", o.v > 0.15 ? o.walk : this.t + o.sp * 9, o.v, {
          root: this.dist(o) < 14 && standing(o),
          brolly: o.brolly,
        });
        continue;
      }
      if (R() < dt * 0.03 && !o.brolly) o.pause = 2 + R() * 6;
      if (this.tick % 30 === ((o.sp * 1e4) | 0) % 30) {
        const a = w.along(r, Math.min(r.len, o.d + 14), o.fw, AT);
        if (landAt(w, o.x, o.z) === "wild")
          o.ttl = -1; // somebody who ran in there is gone when you look away
        else if (landAt(w, a.x, a.z) === "wild") {
          // nobody walks on into the forest: back on the same side of the road
          o.fw = o.fw ? 0 : 1;
          o.d = Math.max(0, r.len - o.d);
          o.side = -o.side;
        }
      }
      const lag = o.lag || 0;
      o.d += o.sp * dt * clamp(1.6 - lag / 3, 0, 1);
      if (o.d > r.len) {
        const L = [];
        for (const q of w.nodes[o.fw ? r.b : r.a].e)
          if (
            q[0] !== o.ri &&
            w.roads[q[0]] !== w.bridge &&
            !inField(w.roads[q[0]].mx, w.roads[q[0]].mz) &&
            landOf(w, w.roads[q[0]]) !== "wild"
          )
            L.push(q);
        if (L.length) {
          const e = pick(L);
          o.ri = e[0];
          o.fw = e[1];
        } else o.fw = o.fw ? 0 : 1;
        o.d = 0;
      }
      const q = w.roads[o.ri],
        a = w.along(q, Math.min(q.len, o.d + 2), o.fw, AT),
        f = (q.w / 2 + (q.kind < 3 ? 0.9 : -0.35)) * o.side,
        tx = a.x - a.dz * f,
        tz = a.z + a.dx * f,
        dd = hyp(tx - o.x, tz - o.z);
      o.lag = Math.max(0, dd - 2);
      let car = 0;
      for (const v of this.vehicles)
        if (Math.abs(v.v) > 2 && v.drv !== undefined) {
          const ex = o.x - v.x,
            ez = o.z - v.z,
            f = ex * Math.sin(v.yaw) + ez * Math.cos(v.yaw),
            l = Math.abs(ex * Math.cos(v.yaw) - ez * Math.sin(v.yaw));
          if (f > 0 && f < 2.5 + v.v * 1.1 && l < v.s.W / 2 + 0.9 && l > v.s.W / 2 - 0.3) car = 1;
        }
      this.walker(
        o,
        dt,
        car ? 0 : clamp(o.sp * (0.7 + dd * 0.15), 0.5, o.sp * 1.35) * haste,
        dd > 0.4 ? this.around(o, Math.atan2(tx - o.x, tz - o.z)) : null,
      );
      posePerson(o.m, o.v > 0.15 ? "walk" : "idle", o.v > 0.15 ? o.walk : this.t + o.sp * 9, o.v, {
        brolly: o.brolly,
      });
    }
    motion.sl = null;
    for (const o of this.cops) {
      o.m.userData.base = this.stars() ? "angry" : "stern";
      o.hitT = Math.max(0, (o.hitT || 0) - dt);
      if (this.fallen(o, dt)) continue;
      const d = this.dist(o),
        s = this.stars();
      if (o.talk) {
        o.yaw += angDiff(o.yaw, Math.atan2(p.x - o.x, p.z - o.z)) * Math.min(1, dt * 7);
        this.walker(o, dt, 0, null);
        posePerson(o.m, "idle", this.t, 0, { talk: o.speak > 0.1 ? this.t : 0 });
        continue;
      }
      if (s && d < 26 && p.seen < 3) this.talk.shout(o, p.mode === "veh" ? "cop5" : s > 2 ? "cop2" : "cop1", dt * 0.5);
      if (!s) {
        o.ttl = (o.ttl ?? 8) - dt;
        this.walker(o, dt, 1.2, null);
        posePerson(o.m, "walk", o.walk, o.v);
        continue;
      }
      const shoot = s >= 3 && d < 32 && d > 3;
      o.cd = (o.cd || 1) - dt;
      const was = o.sw || 0;
      o.sw = Math.max(0, was - dt * 2.2);
      if (was > 0.54 && o.sw <= 0.54 && d < 2 && p.mode === "foot") {
        p.lastHit = this.t;
        this.hurtPlayer(7, o.x, o.z, 2);
      }
      const v = shoot && d < 16 ? 0 : d > 60 && hyp(this.lk.x - o.x, this.lk.z - o.z) < 6 ? 0 : d > 1.3 ? 6.5 : 0;
      const g = d < 60 ? p : this.lk,
        D = hyp(g.x - o.x, g.z - o.z);
      let ty = Math.atan2(g.x - o.x, g.z - o.z);
      o.rt = (o.rt || 0) - dt;
      if (D > 4 && o.rt <= 0) {
        o.rt = 1.6 + R() * 0.8;
        o.path = (D < 140 && w.localPath(o.x, o.z, g.x, g.z)) || (D > 40 ? w.route(o.x, o.z, g.x, g.z, true) : null);
        o.pi = w.ahead(o.path, o.x, o.z);
      }
      if (D > 4 && o.path) {
        while (o.pi < o.path.length - 2 && hyp(o.path[o.pi] - o.x, o.path[o.pi + 1] - o.z) < 1.9) o.pi += 2;
        if (o.pi < o.path.length - 1) ty = Math.atan2(o.path[o.pi] - o.x, o.path[o.pi + 1] - o.z);
      }
      const bx = o.x,
        bz = o.z;
      this.walker(o, dt, v, ty + (o.dodge > 0 ? o.dside : 0));
      o.dodge = (o.dodge || 0) - dt;
      if (v && o.dodge <= 0 && hyp(o.x - bx, o.z - bz) < v * dt * 0.35) {
        o.dodge = 0.9;
        o.dside = R() < 0.5 ? 1.4 : -1.4;
      }
      posePerson(o.m, o.v > 0.15 ? "walk" : "idle", o.v > 0.15 ? o.walk : this.t, o.v, {
        aim: shoot,
        pitch: Math.atan2(p.y - o.y, Math.max(2, d)),
        kick: o.gk,
        atk: o.sw > 0 ? { k: "fist", n: o.an, u: 1 - o.sw, tx: [0, 1.5, Math.max(0.5, d - 0.1)] } : null,
      });
      if (o.gun) {
        o.gun.visible = shoot;
        o.gk = Math.max(0, (o.gk || 0) - dt * 6);
        if (shoot && !o.m.still) this.sight(o.m, o.gun, [p.x, p.y + 1.2, p.z]);
      }
      if (d < 60) p.seen = 0;
      if (p.mode === "dead") continue;
      if (shoot && o.cd <= 0) {
        o.gk = 1;
        o.cd = 1 + R() * 0.7;
        audio.play("gun", this.vol(o) * 0.8);
        const X = (p.x - o.x) / d,
          Z = (p.z - o.z) / d,
          from = [o.x + X * 0.6, o.y + 1.45, o.z + Z * 0.6];
        if (R() < 0.4 - p.sp * 0.012) {
          p.lastHit = this.t;
          this.trace(...from, p.x, p.y + 1.1, p.z);
          p.mode === "veh" ? this.hurtVehicle(p.veh, 9) : this.hurtPlayer(7, o.x, o.z);
        } else {
          const past = 2 + R() * 3,
            off = R() < 0.5 ? 0.7 : -0.7,
            x = p.x + X * past + Z * off,
            z = p.z + Z * past - X * off,
            y = w.surface(x, z, p.y) + 0.05;
          this.trace(...from, x, y, z);
          this.impact(x, y, z, X, Z);
        }
      }
      if (d < 1.9 && p.mode === "foot" && Math.abs(o.y - p.y) < 1.5) {
        if (!p.mount && p.sp < 2.2 && s < 4) {
          p.arrest += dt;
          if (p.arrest > 1.9) this.die("BUSTED");
        }
        if (o.cd <= 0) {
          o.cd = 1.1;
          o.sw = 1;
          o.an = (R() * 4) | 0;
        }
      }
    }
    if (!this.cops.some((o) => !o.dead && this.dist(o) < 2.4)) p.arrest = Math.max(0, p.arrest - dt);
  },

  /** Whoever sees a big or hungry animal coming runs away from it. */
  wary(o) {
    if (o.fear > 1) return;
    for (const a of this.animals)
      if (a.on && !a.dead && !(a.daze > 0) && !a.calf && !a.s.tame && a.s.aggro && !a.s.water) {
        const d = hyp(a.x - o.x, a.z - o.z);
        if (d < (a.mad > 0 || a.ridden || a.s.mass < 0.9 ? 26 : 13)) {
          o.fear = 5;
          o.from = a;
          return;
        }
      }
  },

  /** In the rain most people put up an umbrella and the others hurry. Gives back how much faster they walk. */
  shelter(o) {
    const rain = this.weather?.rain || 0,
      up = rain > 0.15 && (o.sp * 1e3) % 1 < 0.7 && !o.duty && !(o.sleep > 0);
    if (up !== !!o.brolly && (up || rain < 0.05)) {
      o.brolly = up ? umbrella((o.sp * 1e5) | 0) : (o.brolly.removeFromParent(), null);
      if (up) o.m.add(o.brolly);
    }
    if (o.brolly) o.brolly.visible = this.dist(o) < 110;
    return rain > 0.15 ? (o.brolly ? 1.15 : 1.9) : 1;
  },

  /** Two or three people at work in some of the fields, from the morning mist to sunset. The same field, the same people. */
  farmers(first) {
    const { w, p, time } = this,
      dry = (this.weather?.rain || 0) < 0.3;
    if (this.places.room || !dry || time < 7 || time > 17.5) return;
    const most = this.view.q.peds >> 2;
    let n = 0;
    for (const o of this.peds) if (o.post?.[3] === "field") n++;
    const a = Math.floor(p.x / FIELD),
      b = Math.floor(p.z / FIELD);
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++) {
        const k = i + "f" + j,
          r = rngOf(i * 92821 + j * 68917),
          x = (i + 0.2 + r() * 0.6) * FIELD,
          z = (j + 0.2 + r() * 0.6) * FIELD,
          many = r() < 0.5 ? 2 + ((r() * 2) | 0) : 0,
          d = hyp(x - p.x, z - p.z);
        if (!many || n + many > most || d > 110 || d < 12 || this.peds.some((o) => o.post?.[6] === k)) continue;
        if (!w.ready(x, z) || w.cls(x, z) !== 4 || w.inPark(x, z)) continue;
        if (!first && this.inView({ x, z }, 130)) continue;
        for (let m = 0; m < many; m++) {
          const X = x + (r() - 0.5) * 9,
            Z = z + (r() - 0.5) * 9,
            who = pick(["m_farmer", "f_tharu", "m_check", "f_sari2"]);
          if (w.cls(X, Z) !== 4 || !openLand(w, X, Z) || w.canalAt(X, Z, 1)) continue;
          const o = this.addPed(X, Z, 1, who);
          o.post = [X, Z, r() * TAU, "field", 0, (r() * 1e4) | 0, k];
          o.yaw = o.post[2];
          n++;
        }
      }
  },

  till(o, T) {
    // bent over the row, a step along it, and now and then upright to rest the back
    const up = Math.sin(T * 0.21) > 0.75;
    this.walker(o, 1 / 30, 0, null);
    posePerson(o.m, "idle", T, 0, up ? {} : { work: T * 0.6, stoop: 1 });
  },

  populate(first) {
    // keep the street around the player alive
    const p = this.p,
      NV = this.view.q.cars,
      NP = this.view.q.peds;
    for (const v of [...this.vehicles]) {
      if (v === p.veh) continue;
      const d = this.dist(v);
      if (v.guests && !isOpen(this.time) && this.w.inPark(v.x, v.z)) v.ttl = -1; // the park closes at sunset
      if (v.ttl !== undefined) v.ttl -= 0.25;
      if (
        ((v.kill || (v.ttl < 0 && d > 30)) && !this.inView(v, 200)) ||
        (d > 310 && !(v.keep && !v.dead && d < 1e9 && !v.was)) ||
        (d > 420 && v.was)
      ) {
        if (v.keep && !v.dead && !v.was) {
          v.m.visible = false;
          continue;
        }
        this.removeVehicle(v);
      } else v.m.visible = true;
    }
    const { w, time } = this,
      rain = this.weather?.rain || 0,
      park = w.inPark(p.x, p.z);
    let n = this.vehicles.filter((v) => v.drv && v.drv !== "police").length;
    for (let i = 0; i < (first ? NV : 2) && n < NV; i++) {
      const q = this.spot(first ? 18 : 95, 270, park ? 5 : 4, first);
      if (!q) break;
      const land = landOf(w, q.r),
        inside = w.inPark(q.q.x, q.q.z);
      if (n >= NV * drivers(land, time, rain, q.r.kind, inside)) continue;
      const t = vehicleFor(land, time, rain, q.r.kind, q.q.x, q.q.z, inside);
      if (!mayEnter(w, q.r, t, time)) continue;
      if (VEH[t].W > q.r.w - (inside ? 0.4 : 0.8)) continue;
      const fw = q.r.one ? (q.r.one > 0 ? 1 : 0) : R() < 0.5 ? 1 : 0,
        d = fw ? q.d : q.r.len - q.d,
        a = w.along(q.r, d, fw),
        v = this.addVehicle(t, a.x, a.z, Math.atan2(a.dx, a.dz), "npc");
      Object.assign(v, { ri: q.r.i, fw, d, v: 4 });
      n++;
    }
    const unseen = (o) => !this.inView(o),
      reach = p.mode === "foot" ? 135 : 165,
      dead = [...this.peds, ...this.cops].filter((o) => o.dead),
      extra = new Set(
        dead
          .filter((o) => o.lies && !o.quest)
          .sort((a, b) => unseen(b) - unseen(a) || a.ttl - b.ttl)
          .slice(0, Math.max(0, dead.length - BODIES)),
      );
    for (const L of [this.peds, this.cops])
      for (let i = L.length; i--;) {
        const o = L[i];
        if (o.quest || o.talk) continue;
        if (
          o.dead
            ? extra.has(o) || (o.ttl < 0 && unseen(o))
            : this.dist(o) > (L === this.cops ? 260 : reach) || (o.ttl < 0 && unseen(o))
        ) {
          this.scene.remove(retire(o.m));
          L.splice(i, 1);
        }
      }
    let about = this.peds.reduce((a, o) => a + !(o.post || o.duty || o.dead), 0);
    for (let i = 0; i < (first ? NP : 2) && about < NP; i++) {
      const q = this.spot(first ? 8 : p.mode === "foot" ? 34 : 48, p.mode === "foot" ? 125 : 155, 4, first);
      if (!q) break;
      const land = landAt(w, q.q.x, q.q.z);
      if (about >= NP * walkers(land, time, rain)) continue;
      const f = q.r.w / 2 + 0.8,
        o = { x: q.q.x - q.q.dz * f, z: q.q.z + q.q.dx * f };
      // beside a broad road you may see them where you do not see the middle of the road
      if (openLand(w, o.x, o.z) && (first || !this.inView(o))) {
        this.addPed(o.x, o.z, 0, walkerFor(land, time, o.x, o.z));
        about++;
      }
    }
    this.farmers(first);
    if (!this.places.room) {
      // people who belong to a shop: its keeper at the door, customers, guests on the stools. A few are open late, none in the night
      const M = NP > 25 ? 26 : NP > 15 ? 16 : 7,
        open = time > 6.5 && time < 20.5 ? 1 : time > 5.5 && time < 22.5 ? 0.25 : 0;
      let n = 0;
      for (const o of this.peds)
        if (o.post) {
          n++;
          if (this.dist(o) > 100 && !o.quest && !o.talk) o.ttl = -1;
          const [, , , what, , h] = o.post,
            on = what === "field" ? time > 6.5 && time < 18 && rain < 0.3 : ((h >> 3) & 15) < 16 * open;
          if (!on && !o.talk && R() < 0.03) o.post = null; // time to go home
        }
      if (n < M) {
        const L = [];
        for (const P of this.w.posts_.values())
          for (const s of P) {
            const d = hyp(s[0] - p.x, s[1] - p.z);
            if (d < 95 && !s.used && ((s[5] >> 3) & 15) < 16 * open) L.push([d, s]);
          }
        L.sort((a, b) => a[0] - b[0]);
        let free = first ? M : Math.min(3, M - n);
        for (const [, s] of L) {
          if (!first && this.inView({ x: s[0], z: s[1] }, 88)) continue;
          if (free-- < 1) break;
          const fem = s[5] % 5 < 2 || s[4] === 7,
            o = this.addPed(
              s[0],
              s[1],
              1,
              s[3] === "keeper"
                ? (fem ? ["f_sari", "f_sari2", "f_kurta"] : ["m_topi", "m_check", "m_waiter", "m_polo"])[
                    s[5] % (fem ? 3 : 4)
                  ]
                : walkerFor(landAt(w, s[0], s[1]), time, s[0], s[1]),
            );
          o.post = s;
          s.used = o;
          o.yaw = s[2];
          o.walk = s[5] % 7;
          if (s[3] === "keeper") o.keeper = 1;
        }
      }
      for (const P of this.w.posts_.values())
        for (const s of P)
          if (s.used && (!this.peds.includes(s.used) || (!s.used.dead && s.used.post !== s))) s.used = null; // nobody takes the place of a body that still lies there
    }
    const h = this.time,
      late = h > 20 || h < 5;
    if (late && !this.nightR) {
      this.nightR = this.addAnimal("rhino", 0, 0);
      const q = this.w.nearestRoad(445, 770, 2) || { x: 445, z: 770 };
      Object.assign(this.nightR, { x: q.x, z: q.z, hx: q.x, hz: q.z, y: this.w.height(q.x, q.z) });
    } else if (!late && this.nightR && !this.nightR.ridden && this.dist(this.nightR) > 240) {
      this.scene.remove(this.nightR.m);
      this.animals.splice(this.animals.indexOf(this.nightR), 1);
      this.nightR = null;
    }
  },

  // ---------- frame ----------
  rest() {
    // things behind the camera or hidden are not posed and their bones are not updated
    const c = this.view.cam,
      fx = -Math.sin(this.camYaw),
      fz = -Math.cos(this.camYaw),
      x = c.position.x,
      z = c.position.z,
      f = (o, r) => {
        const m = o.m,
          dx = o.x - x,
          dz = o.z - z;
        if (m.updateMatrixWorld !== LAZY) {
          m.updateMatrixWorld = LAZY;
          m.still = false;
          return;
        }
        m.still =
          !m.visible ||
          o.lies ||
          dx * fx + dz * fz < -r - 3 ||
          (o.idle > 1.5 && o !== this.p.veh && this.t - (m.seen || 0) < 4);
        if (!m.still) m.seen = this.t;
      };
    for (const o of this.peds) f(o, 6);
    for (const o of this.cops) f(o, 6);
    for (const o of this.animals) f(o, 9);
    for (const o of this.vehicles) {
      f(o, 14);
      const d = this.dist(o);
      this.detail(o, d);
      if (o.dm) o.dm.visible = d < 95;
      for (const q of o.guests || []) q.visible = d < 95;
    }
    for (const L of [this.peds, this.cops, this.animals])
      for (const o of L) {
        const d = this.dist(o);
        o.m.userData.mesh.castShadow = d < (o.s?.mass > 0.9 ? 90 : 42);
        if (!o.s) detail(o.m, d > 26);
      }
    for (const v of this.vehicles) if (v.dm) detail(v.dm, this.dist(v) > 22);
  },
};
