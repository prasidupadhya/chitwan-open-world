// Shots that fly. A bullet leaves at its real speed, slows in the air, drops, and hits what it meets on the way: head, body, leg, tyre, engine, glass, wall, ground or water.
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { bulletDamage } from "./blows.js";
import { clamp, hyp, lerp } from "../world/world.js";

const R = Math.random,
  G0 = 9.81,
  d_ = new THREE.Vector3(),
  $ = (id) => document.getElementById(id);
// v: metres a second at the muzzle, k: drag per metre, zero: the distance the sights are set for, zoom: steps of the scope
export const GUN = {
  2: { n: "Dart rifle", v: 78, k: 0.0022, zero: 25, zoom: [1, 2.5, 5], cd: 0.85, kick: 0.008, dart: 1, len: 110 },
  3: { n: "Pistol", v: 350, k: 0.0016, zero: 25, zoom: [1], cd: 0.28, kick: 0.016, dmg: 62, len: 260 },
  4: { n: "Ranger rifle", v: 790, k: 0.00055, zero: 100, zoom: [4, 7, 12], cd: 1.25, kick: 0.034, dmg: 100, len: 900 },
};
const lift = (g, D) => {
  let t = 0,
    x = 0,
    y = 0,
    v = g.v,
    w = 0;
  while (x < D) {
    const h = 1 / 600;
    v -= g.k * v * v * h;
    w -= G0 * h;
    x += v * h;
    y += w * h;
    t += h;
  }
  return [-y / D, t, -y];
};
for (const k in GUN) GUN[k].up = lift(GUN[k], GUN[k].zero)[0];
export const dropAt = (k, D) => {
  const g = GUN[k],
    [, t, y] = lift(g, D);
  return { t, drop: y - g.up * D };
}; // below the crosshair, metres
export const trunk = (w, b) => {
  for (const t of w.forest(Math.floor(b.x / 32), Math.floor(b.z / 32))) {
    const r = (t.r || 0.2) * 0.8,
      x = b.x - t.x,
      z = b.z - t.z;
    if (x * x + z * z < r * r && b.y < (t.y ?? w.height(t.x, t.z)) + t.s * 0.75) return true;
  }
  return false;
};
export const Guns = {
  scoped() {
    const p = this.p;
    return (
      p.aim > 0 &&
      p.mode === "foot" &&
      !p.mount &&
      !p.swim &&
      !p.down &&
      !this.places.room &&
      GUN[p.weapon] &&
      this.zoomOf() > 1
    );
  },
  zoomOf() {
    const g = GUN[this.p.weapon],
      z = this.zi || (this.zi = {});
    return g.zoom[clamp(z[this.p.weapon] || 0, 0, g.zoom.length - 1)];
  },
  zoomStep(s) {
    const p = this.p,
      g = GUN[p.weapon];
    if (!(p.aim > 0) || !g || g.zoom.length < 2 || p.mode !== "foot") return false;
    const z = (this.zi ||= {});
    z[p.weapon] = clamp((z[p.weapon] || 0) + s, 0, g.zoom.length - 1);
    audio.play("soft", 0.25);
    return true;
  },
  scopeView(dt, cam) {
    // the eye behind the glass: it breathes, and Shift holds the breath for a few seconds
    const p = this.p,
      z = this.zoomOf(),
      S = (this.sc ||= { b: 1, h: 0, sw: 0 }),
      hold = this.input.keys.ShiftLeft || this.input.keys.ShiftRight || this.input.keys.Shift;
    S.h = hold && S.b > 0 ? 1 : 0;
    S.b = clamp(S.b + (S.h ? -dt / 4.5 : dt / 6), 0, 1);
    const A = (S.h ? 0.12 : S.b < 0.15 ? 1.8 : 1) * (1 + p.sp * 1.3 + (1 - p.stam / 100) * 1.2) * 1;
    S.sw = lerp(S.sw, A, 1 - Math.exp(-dt * 5));
    const t = this.t,
      X = (Math.sin(t * 0.83) * 0.6 + Math.sin(t * 1.71 + 1) * 0.4) * 0.0017 * S.sw,
      Y = (Math.sin(t * 1.45) * 0.75 + Math.sin(t * 0.61 + 2) * 0.45) * 0.0019 * S.sw;
    p.kick = Math.max(0, (p.kick || 0) - dt * 3.2);
    const ry = this.camYaw + X,
      rx = -this.camPitch + Y + 0.08 * p.kick * p.kick;
    p.mesh.visible = false;
    cam.position.set(
      p.x - Math.sin(ry) * 0.16 + Math.cos(ry) * 0.05,
      p.y + 1.56 * p.mesh.scale.y,
      p.z - Math.cos(ry) * 0.16 - Math.sin(ry) * 0.05,
    );
    cam.rotation.set(rx, ry, 0, "YXZ");
    cam.fov = (2 * Math.atan(Math.tan((27.5 * Math.PI) / 180) / z) * 180) / Math.PI;
    cam.updateProjectionMatrix();
    if (this.sz !== z) {
      this.sz = z;
      $("scope").style.setProperty(
        "--m",
        (innerHeight / 2 / Math.tan((cam.fov * Math.PI) / 360) / 1000).toFixed(2) + "px",
      );
    }
    if (this.cs) this.cs.d = 1;
    audio.listen(cam.position.x, cam.position.z, ry);
    if (this.tick % 5 === 0) {
      cam.updateMatrixWorld();
      const h = this.ray(cam.position, cam.getWorldDirection(d_), 800);
      this.rng = h.t < 799 ? h.t : 0;
      const el = $("srng");
      if (el) el.textContent = `${this.rng ? Math.round(this.rng) + " m" : "—"}   ${z}×`;
      const b = $("sbre");
      if (b) b.style.width = S.b * 100 + "%";
    }
  },
  scopeUI(on) {
    if (this.scOn === on) return;
    this.scOn = on;
    $("scope").classList.toggle("on", on);
    document.body.classList.toggle("scoped", on);
    if (!on && this.p.mode !== "dead") this.p.mesh.visible = true;
  },
  ray(o, d, max) {
    let T = max,
      best = null,
      zone = null;
    const w = this.w,
      st = clamp(max / 700, 0.6, 1.1);
    for (let t = 1; t < max; t += t < 90 ? 0.6 : st) {
      const x = o.x + d.x * t,
        y = o.y + d.y * t,
        z = o.z + d.z * t;
      if (w.solidAt(x, y, z) || y < w.height(x, z)) {
        T = t;
        break;
      }
    }
    const q = this.touch(o.x, o.y, o.z, d.x, d.y, d.z, T);
    if (q) {
      T = q.t;
      best = q.e;
      zone = q.zone;
    }
    return { t: T, e: best, zone };
  },
  touch(x, y, z, dx, dy, dz, L) {
    // the first living thing or vehicle on this short line, and where it was hit
    const p = this.p;
    let b = null;
    const near = (e, r) => {
        const ex = e.x - x,
          ez = e.z - z,
          h = dx * dx + dz * dz || 1e-9,
          t = clamp((ex * dx + ez * dz) / h, 0, L),
          a = ex - dx * t,
          c = ez - dz * t;
        return a * a + c * c < r * r ? t : -1;
      },
      take = (e, t, zone) => {
        if (t >= 0 && t <= L && (!b || t < b.t)) b = { e, t, zone };
      };
    for (const T of [this.peds, this.cops])
      for (const e of T) {
        if (e.dead) continue;
        const t = near(e, 0.55);
        if (t < 0) continue;
        const s = e.m.scale.y,
          h = (y + dy * t - e.y) / s;
        if (e.sleep > 0) {
          if (h < 0.55 && h > -0.1) take(e, t, "body");
          continue;
        }
        if (h > 1.45 && h < 1.85) {
          const q = near(e, 0.22);
          if (q >= 0) take(e, q, "head");
        } else if (h > 0.82 && h <= 1.45) {
          const q = near(e, 0.36);
          if (q >= 0) take(e, q, "body");
        } else if (h > -0.05 && h <= 0.82) {
          const q = near(e, 0.28);
          if (q >= 0) take(e, q, "leg");
        }
      }
    for (const e of this.animals) {
      if (!e.on || e.dead || e === p.mount) continue;
      const t = near(e, e.s.r + 0.15);
      if (t < 0) continue;
      const h = y + dy * t - e.y;
      if (h > -0.1 && h < (e.s.seat ? e.s.seat + 0.5 : 1)) take(e, t, "body");
    }
    for (const v of this.vehicles) {
      if (v === p.veh || v.sunk) continue;
      const W = v.s.W / 2 + 0.04,
        l = v.s.L / 2 + 0.04,
        H = v.s.L > 6 ? 2.8 : v.s.two ? 1.1 : 1.6;
      if (near(v, l + 1) < 0) continue;
      const S = Math.sin(v.yaw),
        C = Math.cos(v.yaw),
        ox = x - v.x,
        oz = z - v.z,
        a = ox * S + oz * C,
        c = ox * C - oz * S,
        da = dx * S + dz * C,
        dc = dx * C - dz * S;
      let t0 = 0,
        t1 = L;
      for (const [o, d, r0, r1] of [
        [a, da, -l, l],
        [c, dc, -W, W],
        [y - v.y, dy, 0.02, H],
      ]) {
        if (Math.abs(d) < 1e-7) {
          if (o < r0 || o > r1) t1 = -1;
          continue;
        }
        const p0 = (r0 - o) / d,
          p1 = (r1 - o) / d;
        t0 = Math.max(t0, Math.min(p0, p1));
        t1 = Math.min(t1, Math.max(p0, p1));
      }
      if (t0 > t1) continue;
      const f = a + da * t0,
        h = y + dy * t0 - v.y;
      take(
        v,
        t0,
        h < 0.62 && Math.abs(Math.abs(f) - l * 0.64) < 0.42
          ? "tyre"
          : f > l * 0.55 && h < 1.25
            ? "engine"
            : h > H * 0.58 && Math.abs(f) < l * 0.6
              ? "glass"
              : "shell",
      );
    }
    return b;
  },
  fire() {
    // called when the trigger breaks; the bullet starts at the eye so it goes where the crosshair says, the flash is at the muzzle
    const p = this.p,
      k = p.weapon,
      g = GUN[k],
      cam = this.view.cam;
    cam.updateMatrixWorld();
    const d = cam.getWorldDirection(new THREE.Vector3()),
      o = cam.position,
      back = this.scoped()
        ? 0.3
        : Math.max(0.25, (p.x - o.x) * d.x + (p.y + 1.4 - o.y) * d.y + (p.z - o.z) * d.z - 0.15),
      up = g.up,
      spread = this.scoped() ? 0.0003 : k === 3 ? 0.004 + p.sp * 0.002 : 0.0025;
    d.x += (R() - 0.5) * spread;
    d.y += (R() - 0.5) * spread + up * hyp(d.x, d.z);
    d.z += (R() - 0.5) * spread;
    d.normalize();
    (this.shots ||= []).push({
      k,
      g,
      x: o.x + d.x * back,
      y: o.y + d.y * back,
      z: o.z + d.z * back,
      vx: d.x * g.v,
      vy: d.y * g.v,
      vz: d.z * g.v,
      s: 0,
      T: 0,
    });
    const c = this.scoped() ? this.zoomOf() : 1;
    this.camPitch -= (g.kick / Math.sqrt(c)) * (this.sc?.h && c > 1 ? 0.7 : 1);
    this.camYaw += ((R() - 0.5) * g.kick * 0.5) / Math.sqrt(c);
    if (k === 4) {
      this.addShake ? this.addShake(c > 1 ? 0.03 : 0.16) : (this.shake = Math.max(this.shake, c > 1 ? 0.03 : 0.2));
      setTimeout(() => audio.play("soft", 0.5), 430);
    }
  },
  stepShots(dt) {
    const L = this.shots;
    if (!L?.length) return;
    const w = this.w;
    for (let i = L.length - 1; i >= 0; i--) {
      const b = L[i];
      let left = dt,
        end = 0;
      const x0 = b.x,
        y0 = b.y,
        z0 = b.z;
      while (left > 1e-6 && !end) {
        const v = Math.hypot(b.vx, b.vy, b.vz),
          h = Math.min(left, 0.55 / v, 0.004);
        left -= h;
        b.T += h;
        const q = b.g.k * v * h;
        b.vx -= b.vx * q;
        b.vz -= b.vz * q;
        b.vy -= b.vy * q + G0 * h;
        const l = v * h,
          dx = (b.vx * h) / l,
          dy = (b.vy * h) / l,
          dz = (b.vz * h) / l,
          t = this.touch(b.x, b.y, b.z, dx, dy, dz, l);
        if (t) {
          b.x += dx * t.t;
          b.y += dy * t.t;
          b.z += dz * t.t;
          this.struck(b, t.e, t.zone);
          end = 1;
          break;
        }
        b.x += dx * l;
        b.y += dy * l;
        b.z += dz * l;
        b.s += l;
        if (w.solidAt(b.x, b.y, b.z) || trunk(w, b)) {
          this.chips(b, "wall");
          end = 1;
        } else if (b.y < w.surface(b.x, b.z, b.y)) {
          this.chips(b, "ground");
          end = 1;
        } else if (b.y < w.waterLevel(b.x, b.z)) {
          this.chips(b, "water");
          end = 1;
        } else if (b.s > b.g.len) end = 1;
      }
      const tp = this.tracer.geometry.attributes.position,
        l = Math.min(1, 14 / (hyp(b.x - x0, b.z - z0) || 1)),
        sx = lerp(b.x, x0, l),
        sy = lerp(b.y, y0, l),
        sz = lerp(b.z, z0, l);
      tp.setXYZ(0, sx, sy, sz);
      tp.setXYZ(1, b.x, b.y, b.z);
      tp.needsUpdate = true;
      this.tracer.material.opacity = b.g.dart ? 0.35 : 0.8;
      if (!b.g.dart && this.trace) this.trace(sx, sy, sz, b.x, b.y, b.z);
      if (end) L.splice(i, 1);
    }
  },
  chips(b, on) {
    const n = Math.hypot(b.vx, b.vy, b.vz),
      nx = -b.vx / n,
      ny = -b.vy / n,
      nz = -b.vz / n,
      x = b.x + nx * 0.12,
      y = b.y + ny * 0.12,
      z = b.z + nz * 0.12,
      F = clamp(b.g.v / 500, 0.25, 1.4);
    if (on === "water") {
      this.puff(x, y + 0.1, z, [0.8, 0.88, 0.92], 9, { v: 2.6 * F, s: 0.16, L: 0.6, g: 7, soft: 1 });
      audio.play("splash", 0.35 * this.vol(b));
      return;
    }
    if (b.g.dart) return void this.puff(x, y, z, [0.7, 0.65, 0.55], 2, { v: 0.8, s: 0.1, L: 0.4, soft: 1 });
    const dust = on === "wall" ? [0.72, 0.68, 0.62] : [0.56, 0.45, 0.32];
    this.puff(x, y, z, dust, 7, { v: 2.2 * F, s: 0.34, L: 1.1, g: -0.15, gr: 3, soft: 1 });
    this.puff(
      x,
      y,
      z,
      dust.map((v) => v * 0.7),
      8,
      { v: 4.2 * F, s: 0.045, L: 0.55, g: 9 },
    );
    if (on === "wall" && this.impact) this.impact(x, y, z, -nx, -nz);
    else if (on === "wall") this.puff(x, y, z, [1, 0.75, 0.35], 3, { v: 3.5, s: 0.035, L: 0.16, g: 6 });
    audio.play("thud", 0.3 * this.vol(b));
  },
  struck(b, e, zone) {
    const g = b.g;
    b.zone = zone;
    this.lastHit_ = { zone, d: b.s, T: b.T, e };
    if ((e.s?.L && e.b !== undefined) || this.vehicles.includes(e)) {
      if (g.dart) return;
      this.puff(b.x, b.y, b.z, [1, 0.8, 0.4], 6, { v: 4.5, s: 0.05, L: 0.25, g: 8 });
      audio.play("crash", 0.25 * this.vol(e));
      this.hurtVehicle(e, zone === "engine" ? g.dmg * 0.55 : zone === "tyre" ? 4 : g.dmg * 0.16);
      if (zone === "tyre") this.puncture(e);
      if (zone === "engine") {
        e.pace = (e.pace || 0) * 0.5;
        this.puff(b.x, b.y + 0.3, b.z, [0.75, 0.75, 0.75], 5, { v: 1, s: 0.5, L: 1.6, g: -1.2, gr: 3 });
      }
      if (zone === "glass" && e.drv && e.drv !== "police") {
        if (!e.path_) e.panic = 6;
        if (g.v > 500 && R() < 0.45) this.puncture(e, 2);
      }
      this.pip(zone);
      return;
    }
    this.hitY = clamp(b.y - e.y, 0.3, 1.75);
    if (g.dart) {
      if (e.s?.seat) {
        e.daze = 16;
        e.mad = 0;
        this.ui.toast(`${e.s.n[0].toUpperCase() + e.s.n.slice(1)} is dazed. Climb on with E!`);
      } else if (!e.s) {
        e.sleep = 600; // a dose for a rhino: this person sleeps until long after you have left
        if (e.cop) this.wanted(1);
      }
      this.pip(zone);
      return;
    }
    this.how = "gun";
    const d = e.s ? g.dmg * (zone === "head" ? 3.2 : zone === "leg" ? 0.55 : 1) : bulletDamage(zone);
    const push = zone === "head" ? 5.4 : clamp(g.v / 140, 2.6, 5);
    this.hurt(e, d, b.x - b.vx, b.z - b.vz, "player", push);
    this.pip(zone, e.dead);
  },
  puncture(v, n = 1) {
    v.flats = (v.flats || 0) + n;
    if (v.pace) v.pace *= v.flats > 1 ? 0.25 : 0.55;
    audio.play("skid", 0.4 * this.vol(v));
  },
  pip(zone, dead) {
    const c = $("cross"),
      s = $("smk");
    for (const q of [c, s])
      if (q) {
        q.classList.remove("hit", "kill");
        void q.offsetWidth;
        q.classList.add(dead ? "kill" : "hit");
      }
  },
};
