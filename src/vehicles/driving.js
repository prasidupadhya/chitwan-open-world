// Joins the vehicle dynamics to the world: ground under each wheel, crashes with walls, poles and other vehicles, traffic behaviour, tyre marks.

import { audio } from "../audio/audio.js";
import { posePerson } from "../people/poses.js";
import { ride } from "../people/riding.js";
import { wetU } from "../render/filmLook.js";
import { simpler } from "./carBodies.js";
import { lodOf } from "./distantVehicles.js";
import { Bike, Car, SPEC, SURF, wetSurf } from "./physics.js";
import { under } from "../world/roadMarks.js";
import { angDiff, clamp, hyp, lerp } from "../world/world.js";

const R = Math.random,
  KIND = ["field", "forest", "forest", "grass", "field", "dirt", "gravel", "gravel", "grass", "grass", "rock"];

const SPORT = {
  hatch: 1.3,
  sedan: 1.34,
  ev: 1.38,
  suv: 1.3,
  gypsy: 1.3,
  police: 1.3,
  micro: 1.2,
  bus: 1.12,
  truck: 1.1,
  tractor: 1.05,
  safari: 1.1,
}; // grip of the player's own tyres against ordinary ones

const plain = new Map(); // vehicles at a distance, without the small parts nobody can see from there

export const Drive = {
  detail(v, d) {
    const far = d > this.view.q.carFar && v !== this.p.veh;
    if (v.far === far) return;
    v.far = far;
    const m = v.m;
    if (far && !v.lod) {
      if (this.lodT === this.tick) return void (v.far = undefined);
      this.lodT = this.tick;
      v.lod = lodOf(m);
      const g = v.lod.geometry;
      v.lod.geometry = plain.get(g) || plain.set(g, simpler(g, 0.05)).get(g);
    }
    for (const c of m.children) if (c !== v.lod && !c.userData.B) c.visible = !far;
    if (v.lod) {
      v.lod.visible = far;
      v.lod.castShadow = d < 90;
    }
  },
  body(v) {
    let b = v.b;
    if (b && (Math.abs(v.x - v.bx) + Math.abs(v.z - v.bz) > 0.02 || Math.abs(v.y - v.by) > 0.4)) b = null;
    if (!b) {
      b = v.b = SPEC[v.k].two ? new Bike(v.k, v.x, v.y, v.z, v.yaw) : new Car(v.k, v.x, v.y, v.z, v.yaw);
      v.bv = null;
    }
    if (v.bv === null || v.v !== v.bv) this.setSpeed(v, v.v);
    return b;
  },
  setSpeed(v, s) {
    const b = v.b;
    if (b.p) {
      const d = s - (b.v[0] * b.Z[0] + b.v[1] * b.Z[1] + b.v[2] * b.Z[2]);
      for (let i = 0; i < 3; i++) b.v[i] += b.Z[i] * d;
    }
    b.vf = s;
    v.v = v.bv = s;
  },
  surfAt(x, z, y) {
    const { w } = this,
      q = w.nearestRoad(x, z, 6),
      d = w.deckAt(x, z);
    if (d && y > w.height(x, z) + 0.6) return ["road", SURF.road];
    const k =
      q && q.d < q.r.w / 2 + 0.6
        ? q.r.dirt
          ? "dirt"
          : "road"
        : w.home && ((a) => a[0] > 2.4 && a[0] < 8.5 && a[1] > 0 && a[1] < 25)(w.home.loc(x, z))
          ? "road"
          : KIND[w.cls(x, z)];
    const wt = wetU.uWet.value;
    return [k, wt > 0.02 ? wetSurf(SURF[k], wt) : SURF[k]];
  },
  drive(v, dt, c) {
    // one step of a vehicle that obeys physics
    const { w } = this,
      me = this.p.veh === v,
      b = this.body(v),
      E = (v.env ||= { h: (x, z, y) => w.surface(x, z, y, 0.55) });
    if (!E.surf || (this.tick + v.sd) % 5 === 0) [v.on_, E.surf] = this.surfAt(v.x, v.z, v.y);
    E.sport = me && !SPEC[v.k].two ? SPORT[v.k] || 1.12 : 0;
    const v0 = v.v;
    E.felt = 0;
    if (me && v.on_ === "road" && Math.abs(v.v) > 1) under(w, v.x, v.z, E);
    else E.mark = null;
    b.step(dt, c, E);
    if (me) {
      const f = E.felt,
        s = Math.abs(v.v);
      if (f > 0.003 && !E.was) {
        audio.shot("thump" + ((Math.random() * 3) | 0), clamp(f * s * 1.6, 0.03, 0.22), 1.5 + s * 0.02, 0, 0, 900);
        v.jolt = Math.min(1, f * s * 9);
        this.shake = Math.max(this.shake, Math.min(0.035, f * s * 0.22));
      }
      E.was = f > 0.003;
      v.jolt = (v.jolt || 0) * Math.exp(-dt * 9);
    }
    const car = !!b.p;
    if (v.down && !car) {
      b.φ += (v.down * 1.36 - b.φ) * Math.min(1, dt * 7);
      b.dφ = 0;
      b.vf -= Math.sign(b.vf) * Math.min(Math.abs(b.vf), 6.4 * dt);
      b.vs *= 1 - 3 * dt;
      if (Math.abs(b.vf) > 2 && R() < 0.5)
        this.puff(v.x, v.y + 0.1, v.z, [1, 0.75, 0.35], 2, { v: 3, s: 0.05, L: 0.3, g: 7 });
    }
    const [nx, ny, nz] = car ? b.base() : [b.x, b.y, b.z];
    v.y = ny;
    const keep = v.v;
    v.v = b.vf;
    this.moveInside(v, nx, nz, me);
    if (Math.abs(v.x - nx) + Math.abs(v.z - nz) > 1e-6) {
      const dx = v.x - nx,
        dz = v.z - nz;
      if (car) {
        b.p[0] += dx;
        b.p[2] += dz;
      } else {
        b.x += dx;
        b.z += dz;
      }
      const s = v.v;
      if (hyp(dx, dz) > 0.001 && car) {
        const l = hyp(dx, dz),
          a = dx / l,
          e = dz / l,
          vn = b.v[0] * a + b.v[2] * e;
        if (vn < 0) {
          b.v[0] -= a * vn * 1.2;
          b.v[2] -= e * vn * 1.2;
        }
      } else if (!car) b.vf = s;
    }
    void keep;
    this.crash(v, b, me);
    v.v = b.vf;
    v.lat = b.lat;
    v.st = clamp(b.st / 0.5, -1, 1);
    v.kx = v.kz = v.spin = 0;
    const q = car ? b.base() : [b.x, b.y, b.z];
    v.x = v.bx = q[0];
    v.y = v.by = q[1];
    v.z = v.bz = q[2];
    v.yaw = b.yaw;
    if (car) b.vf = b.v[0] * b.Z[0] + b.v[1] * b.Z[1] + b.v[2] * b.Z[2];
    v.v = v.bv = b.vf;
    v.ax = lerp(v.ax || 0, (v.v - v0) / Math.max(dt, 0.001), 0.2);
    if (b.bang > 3) {
      this.hurtVehicle(v, (b.bang - 2.5) * 3);
      if (me) this.shake = Math.max(this.shake, b.bang / 22);
      b.bang = 0;
    }
    if (car && b.on && v.wasAir > 0.35) {
      const hit = Math.max(0, v.wasAir - 0.5);
      audio.play("thud", this.vol(v) * clamp(v.wasAir, 0.2, 1));
      if (hit > 0.5) this.hurtVehicle(v, hit * 26);
      if (me) this.shake = Math.max(this.shake, Math.min(0.5, v.wasAir * 0.3));
    }
    v.wasAir = b.air;
    const soft = v.on_ !== "road",
      sp = Math.abs(v.v),
      wet = wetU.uWet.value,
      near = this.dist(v);
    if (soft && sp > 0.6 && near < 60)
      for (const q of b.wheels)
        if (q.on && !(q.slip > 0.3))
          this.skids.add(
            q,
            car ? q.px : b.x + Math.sin(b.ψ) * q.z,
            q.h,
            car ? q.pz : b.z + Math.cos(b.ψ) * q.z,
            0,
            0,
            (v.on_ === "grass" ? 0.2 : 0.34) + wet * 0.3,
            1,
          );
    if (!soft && wet > 0.3 && sp > 6 && near < 70)
      for (const q of b.wheels)
        if (q.on && R() < sp * 0.022 * wet) {
          const X = car ? q.px : b.x + Math.sin(b.ψ) * q.z,
            Z = car ? q.pz : b.z + Math.cos(b.ψ) * q.z;
          this.puff(X - Math.sin(v.yaw) * 0.35, q.h + 0.12, Z - Math.cos(v.yaw) * 0.35, [1.15, 1.18, 1.22], 1, {
            v: 0.8 + sp * 0.05,
            s: 0.2 + sp * 0.011,
            L: 0.32 + sp * 0.012,
            g: 1.2,
            a: clamp(sp * 0.011, 0.08, 0.3),
            gr: 2.8,
            up: 1.1,
            soft: 1,
          });
        } // spray from wet tyres
    if (near < 90)
      for (const q of b.wheels)
        if (q.on && q.slip > 0.3 && sp > 1.5) {
          const X = car ? q.px : b.x + Math.sin(b.ψ) * q.z,
            Z = car ? q.pz : b.z + Math.cos(b.ψ) * q.z;
          this.skids.add(q, X, q.h + (v.on_ === "road" ? 0.012 : 0), Z, 0, 0, q.slip, soft);
          if (R() < q.slip * 0.5)
            this.puff(X, q.h + 0.15, Z, soft ? [0.62, 0.53, 0.4] : [0.86, 0.85, 0.83], 1, {
              v: 1.1,
              s: soft ? 0.6 : 0.45,
              L: soft ? 1.1 : 0.9,
              g: -0.35,
              a: 0.45,
              gr: 2.4,
            });
        }
    if (soft && sp > 5 && v.on_ !== "grass" && R() < sp * 0.035 * (1 - wet * 0.85))
      this.puff(
        v.x - Math.sin(v.yaw) * v.s.L * 0.45,
        v.y + 0.2,
        v.z - Math.cos(v.yaw) * v.s.L * 0.45,
        [0.62, 0.5, 0.36],
        1,
        { v: 1.3, s: 0.5 + sp * 0.02, L: 2, g: -0.25, a: 0.34, gr: 3.4 },
      );
    v.idle = !v.drv && !me && sp < 0.06 && b.on && Math.abs(car ? b.w[1] : 0) < 0.03 ? (v.idle || 0) + dt : 0;
    this.showBody(v, dt);
  },
  showBody(v, dt) {
    const b = v.b,
      m = v.m,
      h = m.userData.wheels;
    m.position.set(v.x, v.y + 0.015, v.z);
    if (b.p) {
      m.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
      if (this.p.veh === v) {
        const o = this.p.mesh;
        posePerson(o, "drive", this.t, 0, { steer: clamp(b.st * 1.9, -1, 1) });
        const B = o.userData.B;
        B.head.rotation.y = clamp(b.st, -0.6, 0.6) * 0.7;
        B.chest.rotation.x -= clamp(v.ax || 0, -8, 5) * 0.012;
      }
    } else {
      m.rotation.set(b.th, b.ψ, -b.φ - (!v.drv && this.p.veh !== v && !v.down ? 0.13 : 0), "YXZ");
      this.riderPose(v, b.φ, v.ax || 0);
    }
    for (const q of h) {
      q.y0 ??= q.h.position.y;
      q.w ||= b.wheels.reduce((a, w) =>
        Math.abs(w.x - q.h.position.x) * 0.5 + Math.abs(w.z - q.h.position.z) <
        Math.abs(a.x - q.h.position.x) * 0.5 + Math.abs(a.z - q.h.position.z)
          ? w
          : a,
      );
      if (!b.wheels.includes(q.w))
        q.w = b.wheels.reduce((a, w) =>
          Math.abs(w.x - q.h.position.x) * 0.5 + Math.abs(w.z - q.h.position.z) <
          Math.abs(a.x - q.h.position.x) * 0.5 + Math.abs(a.z - q.h.position.z)
            ? w
            : a,
        );
      q.h.position.y = q.y0 + (b.p ? q.w.c : clamp(q.w.c, -0.08, 0.08) * 0.6);
      q.q.rotation.x += (q.w.wv * dt) / q.R;
      if (q.st) q.h.rotation.y = b.st + (b.p ? 0 : (v.jolt || 0) * 0.035 * Math.sin(this.t * 74));
    }
    if (m.userData.crank) {
      v.crk ||= 0;
      const go = (v.thr ?? b.gas) > 0.05 && v.v > 0.2;
      if (go) v.crk = (v.crk || 0) + (v.v * dt) / 0.255 / 2.3;
      else if (Math.abs(v.v) > 0.5)
        v.crk = lerp(v.crk || 0, Math.round(((v.crk || 0) - 1.57) / Math.PI) * Math.PI + 1.57, 0.08);
      v.spr = lerp(v.spr || 0, (go && this.input.keys.ShiftLeft) || (go && v.v < 3.5) ? 1 : 0, 0.06);
      const C = m.userData.crank;
      C.rotation.x = v.crk;
      for (const d of C.userData.ped) d.rotation.x = -v.crk;
    }
    v.pitch = b.p ? -Math.asin(clamp(b.Z[1], -1, 1)) : b.th;
    v.roll = b.p ? Math.asin(clamp(b.X[1], -1, 1)) : -b.φ;
  },
  riderPose(v, lean, ax) {
    const o = this.p.veh === v ? this.p.mesh : v.dm;
    if (!o || (v.far && o === v.dm)) return;
    if (v.pl) {
      if (!v.dm) {
        v.m.remove(v.pl);
        v.pl = null;
      } else ride(v.pl, v.k, v.s.seat, { lean, ax: v.sax || 0, v: Math.abs(v.v), st: 0, foot: 0, pillion: 1 });
    }
    if (v.s.two) {
      v.foot = lerp(v.foot || 0, !v.s.boat && Math.abs(v.v) < 1.3 ? 1 : 0, 0.14);
      v.sax = lerp(v.sax || 0, ax, 0.12);
      if (
        ride(o, v.k, v.s.seat, {
          lean,
          ax: v.sax,
          v: Math.abs(v.v),
          st: v.b?.st ?? (v.st || 0) * 0.5,
          foot: v.foot,
          crank: v.crk || 0,
          sprint: v.spr || 0,
          toss: v.toss || 0,
          tossS: v.tossS,
          bump: v.b?.wheels ? clamp(v.b.wheels[1].c * 1.2, -0.05, 0.07) : 0,
        })
      )
        return;
    }
    const B = o.userData.B;
    B.chest.rotation.x = 0.2 - clamp(ax, -8, 5) * 0.022 + clamp(Math.abs(v.v) / 40, 0, 1) * 0.22;
    B.chest.rotation.z = lean * 0.12;
    B.head.rotation.x = -0.12 - clamp(Math.abs(v.v) / 40, 0, 1) * 0.2;
    B.head.rotation.z = lean * 0.6;
    B.head.rotation.y = clamp(v.st || 0, -1, 1) * 0.3;
    const k = lean * 0.35;
    B.lL.rotation.z = 0.32 + Math.max(0, k) * 0.8;
    B.lR.rotation.z = -0.32 + Math.min(0, k) * 0.8;
  },
  bump(b, nx, nz, rx, rz, e, mu) {
    // impulse against something that does not move; returns closing speed
    const m = b.s.m;
    if (b.p) {
      const I = b.I[1],
        vx = b.v[0] + b.w[1] * rz,
        vz = b.v[2] - b.w[1] * rx,
        vn = vx * nx + vz * nz;
      if (vn >= 0) return 0;
      const c = rz * nx - rx * nz,
        j = (-(1 + e) * vn) / (1 / m + (c * c) / I),
        tx = -nz,
        tz = nx,
        vt = vx * tx + vz * tz,
        d = rz * tx - rx * tz,
        jt = clamp(-vt / (1 / m + (d * d) / I), -mu * j, mu * j);
      b.impulse(nx * j + tx * jt, 0, nz * j + tz * jt, rx, -0.12, rz);
      return -vn;
    }
    const S = Math.sin(b.ψ),
      C = Math.cos(b.ψ),
      vx = S * b.vf + C * b.vs,
      vz = C * b.vf - S * b.vs,
      vn = vx * nx + vz * nz;
    if (vn >= 0) return 0;
    const X = vx - nx * vn * (1 + e),
      Z = vz - nz * vn * (1 + e),
      sp = Math.hypot(vx, vz) || 1,
      f = 1 - Math.min(0.6, (mu * -vn) / sp);
    b.vf = (X * S + Z * C) * f;
    b.vs = (X * C - Z * S) * f;
    const tx = -nz,
      tz = nx,
      d = vx * tx + vz * tz < 0 ? -1 : 1,
      t = Math.atan2(tx * d, tz * d) + (b.vf < 0 ? Math.PI : 0);
    if (-vn / sp < 0.8) b.ψ += clamp(angDiff(b.ψ, t) * 0.3, -0.12, 0.12);
    return -vn;
  }, // a glancing touch turns the bike along the wall
  crash(v, b, me) {
    const { w } = this,
      car = !!b.p;
    for (const [ox, oz] of this.circles(v)) {
      const q = car ? b.base() : [b.x, b.y, b.z],
        cx = q[0] + ox,
        cz = q[2] + oz,
        r = v.s.r,
        o = { x: cx, z: cz, y: v.y },
        hit0 = w.push(o, r, v.y + 0.5);
      let post = null,
        hit = hit0;
      const dk = w.deckAt(q[0], q[2]);
      if (dk && v.y > w.height(q[0], q[2]) + 1.2) {
        const e =
            w.deckAt(o.x, o.z) ||
            (Math.abs((o.x - q[0]) * dk.dz - (o.z - q[2]) * dk.dx + dk.s) > dk.D
              ? { s: (o.x - q[0]) * dk.dz - (o.z - q[2]) * dk.dx + dk.s, dx: dk.dx, dz: dk.dz, D: dk.D }
              : null),
          L = dk.D - Math.min(r, dk.D * 0.6);
        if (e && Math.abs(e.s) > L) {
          const k = Math.sign(e.s),
            p = Math.abs(e.s) - L;
          o.hx = -k * e.dz;
          o.hz = k * e.dx;
          o.x += o.hx * p;
          o.z += o.hz * p;
          hit = true;
        }
      }
      if (!hit && v.y < w.height(o.x, o.z) + 1.4) {
        o.post = null;
        if (w.pushPosts(o, r * 0.85)) post = o.post || 1;
      }
      if (!hit && !post) continue;
      const dx = clamp(o.x - cx, -0.6, 0.6),
        dz = clamp(o.z - cz, -0.6, 0.6);
      if (car) {
        b.p[0] += dx;
        b.p[2] += dz;
      } else {
        b.x += dx;
        b.z += dz;
      }
      const vn = this.bump(b, o.hx, o.hz, ox - o.hx * r, oz - o.hz * r, 0.12, 0.4);
      if (vn > 1.2) {
        audio.play("scrape", clamp(vn / 9, 0.1, 0.7) * this.vol(v));
        this.puff(cx - o.hx * r, v.y + 0.6, cz - o.hz * r, [1, 0.8, 0.45], 3, { v: 4, s: 0.06, L: 0.3, g: 7 });
      }
      if (vn > 4) {
        this.hurtVehicle(v, (vn - 3) * (vn - 3) * 0.24);
        if (me) this.shake = Math.max(this.shake, vn / 26);
        if (v.s.two && vn > 10.5 && (me || v.drv)) this.spill(v, vn);
      }
    }
  },
  spill(v, sp) {
    const me = this.p.veh === v,
      b = v.b;
    v.down = (b?.φ || 0.1) > 0 ? 1 : -1;
    if (me) {
      this.exit(true);
      this.hurtPlayer(sp * 1.5, v.x, v.z);
    } else if (v.dm) {
      v.m.remove(v.dm);
      v.dm = null;
      v.drv = null;
      if (v.pl) {
        const q = this.addPed(v.x + 0.6, v.z + 0.4, 1);
        q.kx = Math.sin(v.yaw) * v.v * 0.4;
        q.kz = Math.cos(v.yaw) * v.v * 0.4;
        if (sp > 13) this.perish(q);
        else {
          q.sleep = 3;
          q.fear = 10;
          q.ttl = 40;
        }
      }
      const o = this.addPed(v.x, v.z, 1);
      o.kx = Math.sin(v.yaw) * v.v * 0.5;
      o.kz = Math.cos(v.yaw) * v.v * 0.5;
      if (sp > 13) this.perish(o);
      else {
        o.sleep = 3.5;
        o.fear = 10;
        o.ttl = 40;
      }
      v.ttl = 30;
    }
  },
  strike2(a, b) {
    // two vehicles touch: one impulse, shared by mass and by how far off centre it lands
    if (a.s.boat || b.s.boat) return;
    const me = this.p;
    let best = null;
    for (const [ax, az] of this.circles(a))
      for (const [bx, bz] of this.circles(b)) {
        const dx = b.x + bx - a.x - ax,
          dz = b.z + bz - a.z - az,
          d = hyp(dx, dz) || 0.01,
          o = a.s.r + b.s.r - d;
        if (o > 0 && (!best || o > best.o))
          best = {
            o,
            nx: dx / d,
            nz: dz / d,
            ax: ax + (dx / d) * a.s.r,
            az: az + (dz / d) * a.s.r,
            bx: bx - (dx / d) * b.s.r,
            bz: bz - (dz / d) * b.s.r,
          };
      }
    if (!best) return;
    const { o, nx, nz } = best,
      live = (v) => v === me.veh || v.drv === "police" || !v.drv || v.loose > 0,
      wake = (v) => {
        v.idle = 0;
        if (!live(v)) {
          v.loose = 2.6;
        }
        return this.body(v);
      },
      V = (v) => [
        Math.sin(v.yaw) * v.v + Math.cos(v.yaw) * (v.lat || 0),
        Math.cos(v.yaw) * v.v - Math.sin(v.yaw) * (v.lat || 0),
      ],
      [vax, vaz] = V(a),
      [vbx, vbz] = V(b);
    if (!live(a) && !live(b)) return;
    const A = wake(a),
      B = wake(b),
      ma = A.s.m,
      mb = B.s.m,
      wa = A.p ? A.w[1] : 0,
      wb = B.p ? B.w[1] : 0,
      Ia = A.p ? A.I[1] : ma * 0.5,
      Ib = B.p ? B.I[1] : mb * 0.5;
    const rvx = vax + wa * best.az - vbx - wb * best.bz,
      rvz = vaz - wa * best.ax - vbz + wb * best.bx,
      vn = rvx * nx + rvz * nz,
      T = ma + mb,
      shift = (v, B, k) => {
        const dx = nx * k,
          dz = nz * k;
        if (B.p) {
          B.p[0] += dx;
          B.p[2] += dz;
        } else {
          B.x += dx;
          B.z += dz;
        }
        v.x += dx;
        v.z += dz;
        v.bx = v.x;
        v.bz = v.z;
      };
    shift(a, A, (-o * 0.7 * mb) / T);
    shift(b, B, (o * 0.7 * ma) / T);
    if (vn <= 0) return;
    const ca = best.az * nx - best.ax * nz,
      cb = best.bz * nx - best.bx * nz,
      j = (1.18 * vn) / (1 / ma + 1 / mb + (ca * ca) / Ia + (cb * cb) / Ib),
      push = (v, B, s, rx, rz) => {
        if (B.p) {
          B.impulse(-nx * j * s, 0, -nz * j * s, rx, -0.1, rz);
        } else {
          const dx = (-nx * j * s) / B.s.m,
            dz = (-nz * j * s) / B.s.m,
            S = Math.sin(B.ψ),
            C = Math.cos(B.ψ);
          B.vf += dx * S + dz * C;
          B.vs += dx * C - dz * S;
        }
        B.vf = B.p ? B.v[0] * B.Z[0] + B.v[1] * B.Z[1] + B.v[2] * B.Z[2] : B.vf;
        v.v = v.bv = B.vf;
      };
    push(a, A, 1, best.ax, best.az);
    push(b, B, -1, best.bx, best.bz);
    if (vn > 2) audio.play("crash", clamp(vn / 16, 0.1, 1) * this.vol(a));
    if (vn < 4) return;
    const E = 0.5 * ((ma * mb) / T) * vn * vn,
      dm = (m) => Math.min(90, (E / m) * 0.34);
    this.hurtVehicle(a, dm(ma));
    this.hurtVehicle(b, dm(mb));
    this.puff(a.x + best.ax, a.y + 0.7, a.z + best.az, [1, 0.85, 0.5], 6, { v: 6, s: 0.06, L: 0.4, g: 8 });
    const mine = me.veh === a ? 1 : me.veh === b ? -1 : 0;
    if (mine) {
      this.shake = Math.max(this.shake, vn / 34);
      const ot = mine > 0 ? b : a,
        mv = mine > 0 ? vax * nx + vaz * nz : -(vbx * nx + vbz * nz);
      if (mv > 2 && ot.drv === "police" && !(this.t - this.lastRam < 2)) {
        this.stars() ? this.crime(0.35) : this.wanted(1);
        this.lastRam = this.t;
      }
      if (ot.drv && ot.drv !== "police" && R() < 0.35) ot.panic = 5;
    }
    for (const v of [a, b]) if (v.s.two && ((vn * T) / v.b.s.m) * 0.5 > 8 && (v === me.veh || v.drv)) this.spill(v, vn);
  },
  // ---------- everyday traffic: Intelligent Driver Model for gaps, comfortable cornering speed, and wheels that roll where they point ----------
  follow(v, dt, r, gap, lead) {
    const { w } = this,
      a = w.along(r, v.d, v.fw),
      look = 3.2 + v.s.L * 0.35 + v.v * 0.55,
      rest = r.len - v.d;
    let b = w.along(r, v.d + look, v.fw);
    if (rest < look) {
      const n = this.peekRoad(v);
      if (n) b = w.along(w.roads[n[0]], look - rest, n[1]);
    }
    const off = r.one ? ((v.seed < 0.5 ? -1 : 1) * r.w) / 4 : r.w > 4.2 ? r.w * 0.24 : 0,
      tx = b.x + b.dz * off,
      tz = b.z - b.dx * off;
    const S = v.s,
      turn = Math.abs(angDiff(Math.atan2(a.dx, a.dz), Math.atan2(b.dx, b.dz))),
      κ = turn / look;
    let v0 = [15.5, 13, 11, 8, 5.5][r.kind] * (0.78 + v.seed * 0.4);
    v0 = Math.min(v0, S.max * 0.8, Math.sqrt((S.L > 6 ? 1.4 : 2.4) / Math.max(κ, 0.004)));
    if (v.wait > 0) {
      v.wait -= dt;
      v0 = 0;
    }
    const amx = { bus: 0.9, truck: 0.7, tractor: 0.6, safari: 0.9 }[v.k] || (S.two ? 2.4 : 1.7),
      bc = 2.4,
      dv = v.v - lead,
      ss = 1.8 + Math.max(0, v.v * 1.15 + (v.v * dv) / (2 * Math.sqrt(amx * bc))),
      ac = v0 < 0.1 ? -3.5 : amx * (1 - (v.v / v0) ** 4 - (gap < 90 ? (ss / Math.max(gap, 0.15)) ** 2 : 0));
    const acc = clamp(ac, -8.5, amx);
    v.v = Math.max(0, v.v + acc * dt);
    v.ax = lerp(v.ax || 0, v.v < 0.05 ? 0 : acc, 1 - Math.exp(-dt * 6));
    const y = angDiff(v.yaw, Math.atan2(tx - v.x, tz - v.z)),
      ld = Math.max(2.5, hyp(tx - v.x, tz - v.z)),
      wb = SPEC[v.k].L,
      de = clamp(Math.atan((2 * wb * Math.sin(clamp(y, -1.5, 1.5))) / ld), -0.6, 0.6);
    v.st = lerp(v.st, de / 0.5, 1 - Math.exp(-dt * 7));
    const yr = (v.v * Math.tan(v.st * 0.5)) / wb;
    v.yaw += yr * dt;
    v.ay = lerp(v.ay || 0, v.v * yr, 1 - Math.exp(-dt * 5));
    v.x += Math.sin(v.yaw) * v.v * dt;
    v.z += Math.cos(v.yaw) * v.v * dt;
    const P = w.along(r, v.d, v.fw),
      ox = P.x + P.dz * off - v.x,
      oz = P.z - P.dx * off - v.z,
      al = ox * P.dx + oz * P.dz,
      e = hyp(ox, oz);
    v.d = clamp(v.d + v.v * dt - clamp(al, -1, 1) * 0.6 * dt * Math.min(1, v.v), 0, 1e9);
    if (e > 7 && v.v > 1) {
      const k = Math.min(1, dt * 0.9);
      v.x += ox * k;
      v.z += oz * k;
    } else {
      const cr = ox * P.dz - oz * P.dx,
        k = clamp(cr, -1.5, 1.5) * dt * 0.35 * Math.min(1, v.v / 3);
      v.x += P.dz * k;
      v.z -= P.dx * k;
    }
  },
  peekRoad(v) {
    if (v.nx && v.nxr === v.ri && v.nxf === v.fw) return v.nx;
    const s = [v.ri, v.fw, v.d];
    const ok = this.nextRoad(v);
    v.nx = ok ? [v.ri, v.fw] : null;
    [v.ri, v.fw, v.d] = s;
    v.nxr = v.ri;
    v.nxf = v.fw;
    return v.nx;
  },
  sway(v, dt) {
    // body roll, dive and squat for vehicles on rails: the same springs, two degrees of freedom
    const f = SPEC[v.k].f * 6.283,
      tp = clamp(-(v.ax || 0) * (v.s.two ? 0.008 : 0.011), -0.09, 0.09),
      tr = v.s.two ? -Math.atan((v.ay || 0) / 9.81) : clamp((v.ay || 0) * 0.012, -0.1, 0.1),
      z = v.s.two ? 0.9 : 0.32;
    v.sp = v.sp || 0;
    v.sr = v.sr || 0;
    v.dp = (v.dp || 0) + (f * f * (tp - v.sp) - 2 * z * f * (v.dp || 0)) * dt;
    v.sp += v.dp * dt;
    const g = v.s.two ? 7 : f;
    v.dr = (v.dr || 0) + (g * g * (tr - v.sr) - 2 * z * g * (v.dr || 0)) * dt;
    v.sr += v.dr * dt;
  },
};
