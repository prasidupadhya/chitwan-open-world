// The camera. All motion is critically damped springs solved exactly, so it is as smooth at 30 frames a second as at 120.
// Right is always right: the view stays behind you, also in reverse, and a turning vehicle is seen to turn before the view follows.
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { newFeel, speedFov, speedShake, stepFeel } from "../vehicles/drivingFeel.js";
import { angDiff, clamp, hyp, lerp } from "../world/world.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  R = Math.random;
// x'' = -w²(x - target) - 2w x', solved in closed form over dt. T = time to settle
const HIP = new THREE.Vector3();
export const damp = (s, k, to, T, dt) => {
  const w = 2 / T,
    x = s[k] - to,
    v = s[k + "V"] || 0,
    t = (v + w * x) * dt,
    e = Math.exp(-w * dt);
  s[k + "V"] = (v - w * t) * e;
  return (s[k] = to + (x + t) * e);
};
export const dampA = (s, k, to, T, dt) => {
  const c = s[k];
  return damp(s, k, c + angDiff(c, to), T, dt);
};
export const VIEWS = ["Normal view", "Far view", "First person", "Cinematic"];
const SEAT = { y: 0, z: 0 }, // where the eye is in a car, for the windscreen
  felt = { ax: 0, ay: 0, jolt: 0 },
  FELT = (ax, ay, jolt) => {
    felt.ax = ax || 0;
    felt.ay = ay;
    felt.jolt = jolt || 0;
    return felt;
  };
const a_ = V(),
  b_ = V(),
  q0 = new THREE.Quaternion();
export const Camera = {
  nextView() {
    this.viewN = ((this.viewN || 0) + 1) % 4;
    this.cine = null;
    this.ui.toast(VIEWS[this.viewN] + ". Press V to change.");
    return this.viewN;
  },
  clear(ox, oy, oz, x, y, z, r = 0.2) {
    // how far a ball of radius r can go from o towards the point: 0 to 1
    const w = this.w,
      L = Math.hypot(x - ox, y - oy, z - oz) || 1e-3,
      n = Math.max(2, Math.ceil(L / 0.16)),
      dx = (x - ox) / L,
      dz = (z - oz) / L,
      h = hyp(dx, dz) || 1,
      sx = (-dz / h) * r,
      sz = (dx / h) * r,
      q = this.places.room;
    const hit = (k) => {
      const X = lerp(ox, x, k),
        Y = lerp(oy, y, k),
        Z = lerp(oz, z, k);
      if (w.solidAt(X, Y, Z) || w.solidAt(X + sx, Y, Z + sz) || w.solidAt(X - sx, Y, Z - sz) || w.solidAt(X, Y - r, Z))
        return 1;
      if (q)
        return Y > q.y + q.h - 0.12 || Math.abs(X - q.ox) > q.w / 2 - 0.12 || Z - q.oz < 0.1 || Z - q.oz > q.d - 0.1
          ? 1
          : 0;
      return k > 0.3 && Y < w.surface(X, Z, Y + 0.6) + 0.12 ? 2 : 0;
    };
    for (let i = 1; i <= n; i++) {
      const t = hit(i / n);
      if (!t) continue;
      let a = (i - 1) / n,
        b = i / n;
      for (let j = 0; j < 5; j++) {
        const m = (a + b) / 2;
        if (hit(m)) b = m;
        else a = m;
      }
      a -= 0.07 / L;
      return t === 2 ? Math.max(0.3, a) : Math.max(0, a);
    }
    return 1; // found to within a centimetre, so the picture does not tremble
  },
  camera(dt) {
    const sc_ = this.scoped();
    this.scopeUI(!!sc_);
    if (sc_) {
      this.blobs?.step(this);
      return this.scopeView(dt, this.view.cam);
    }
    this.blobs?.step(this); // whatever the shot, the lens never ends up in the ground or under the river
    this.shoot(dt);
    const c = this.view.cam.position;
    if (!this.places.room && c.y < 3e3) {
      const h = this.w.height(c.x, c.z) + 0.18,
        l = this.w.waterLevel(c.x, c.z) + 0.12;
      if (c.y < h) c.y = h;
      if (l > h && c.y < l) c.y = l;
    }
  },
  shoot(dt) {
    if (this.dineP && !this.p.pose && this.places.room) for (const q of this.places.room.people) q.m.visible = true;
    const p = this.p,
      cam = this.view.cam,
      v = p.veh,
      a = p.mount,
      C = (this.cs ||= {
        yaw: this.camYaw,
        x: p.x,
        y: p.y,
        z: p.z,
        d: 3.7,
        side: 0,
        fov: 54,
        roll: 0,
        turn: 0,
        push: 0,
      });
    C.push ??= 0;
    this.lookT += dt;
    this.lookM = Math.max(0, (this.lookM || 0) - 150 * dt);
    this.shake = Math.max(0, this.shake - dt * 1.4);
    p.mesh.visible = true;
    if ((p.talk && p.mode === "foot") || p.lens) {
      this.closeUp(dt, p, cam);
      C.yaw = this.camYaw;
      C.x = p.x;
      C.y = undefined;
      cam.updateProjectionMatrix();
      audio.listen(cam.position.x, cam.position.z, this.camYaw);
      return;
    }
    this.tk = 0;
    this.shot = this.seat = null;
    if (this.arrive) {
      if (this.enterShot(dt, p, cam)) return;
    }
    const o = v || a,
      sp = v ? v.v : a ? a.v : p.sp || 0,
      as = Math.abs(sp),
      aim = p.aim > 0 && p.weapon > 1 && !v,
      room = this.places.room,
      back = this.input.keys.KeyB ? Math.PI : 0,
      view = p.mode === "dead" || (room && this.viewN === 3) ? 0 : this.viewN || 0;
    // ---- where to look: behind the vehicle, a moment later than it turns; behind the walker, drawn round by a sideways walk
    if (o) {
      if (this.lookT > 1.1 && as > 0.8) {
        const T = clamp(0.62 - as * 0.012, 0.3, 0.62) * (v?.s.boat ? 1.05 : 1),
          into = v && !v.s.two && v.b?.w ? clamp(v.b.w[1] * 0.16, -0.2, 0.2) * clamp(as / 8, 0, 1) : 0;
        /* the eye leads into the bend */ dampA(this, "camYaw", o.yaw + Math.PI + into, T, dt);
        const slope = clamp(-(v ? v.pitch || 0 : 0), -0.3, 0.3);
        damp(this, "camPitch", (v?.s.two ? 0.14 : 0.125) - slope * 0.55 + (sp < -0.8 ? 0.12 : 0), 1.1, dt);
      } else this.camYawV = this.camPitchV = 0;
    } else {
      this.camPitchV = 0;
      const I = this.input,
        mv = hyp(I.x, I.y),
        rel = angDiff(this.camYaw + Math.PI, p.yaw),
        want =
          !aim && mv > 0.1 && this.lookT > 0.45 && p.mode === "foot" && Math.abs(rel) < 2.5
            ? Math.sin(rel) * clamp(as / 3.4, 0, 1.25) * 0.95
            : 0;
      damp(C, "turn", want, 0.4, dt);
      this.camYaw += C.turn * dt;
      this.camYawV = 0;
    }
    document.body.classList.toggle("dining", !!p.pose);
    if (p.pose && (this.places.meal || this.stalls.meal)) {
      // at the table: a quiet shot from across it, so the hands, the plate and the face are all in the picture. The mouse moves it round
      const f = p.pose === "eat",
        Y = p.yaw,
        S = Math.sin(Y),
        K = Math.cos(Y),
        k = p.mesh.scale.y,
        h = f ? 1.0 : 1.32 * k,
        R_ = this.places.room,
        two = f && R_?.guest?.st === "sit" ? 0.72 : 0;
      /* two people at a table: both in the picture */ if (this.dineP !== p.pose) {
        this.dineP = p.pose;
        this.dineA = f ? 0.92 : 0.75;
        const free = (a) => {
          const A = Y + a;
          return this.clear(
            p.x + S * 0.3,
            p.y + h + 0.2,
            p.z + K * 0.3,
            p.x + Math.sin(A) * 1.7,
            p.y + h + 0.4,
            p.z + Math.cos(A) * 1.7,
          );
        };
        if (free(-this.dineA) > free(this.dineA) + 0.05) this.dineA *= -1;
        if (two) this.dineA = p.x < this.places.room.ox ? 1.42 : -1.42;
        if (!f && this.talk.with) this.dineA = 0.12;
        /* side by side at a stall: seen from behind the counter */ this.camYaw = Y + this.dineA;
        this.camPitch = two ? 0.2 : 0.16;
      }
      const A = this.camYaw,
        D = two ? 2.15 : f ? 1.62 : !R_ && this.talk.with?.meal ? 1.95 : 1.75,
        pal = !R_ && this.talk.with?.meal ? this.talk.with : null,
        mx = pal ? (pal.x - p.x) / 2 : 0,
        mz = pal ? (pal.z - p.z) / 2 : 0,
        cx = p.x + S * (two || 0.18) + mx,
        cz = p.z + K * (two || 0.18) + mz,
        cy = p.y + h + 0.02,
        P = clamp(this.camPitch, -0.1, 0.8),
        X = cx + Math.sin(A) * Math.cos(P) * D,
        Yy = cy + 0.12 + Math.sin(P) * D,
        Z = cz + Math.cos(A) * Math.cos(P) * D,
        c = Math.max(0.45, this.clear(cx, cy + 0.25, cz, X, Yy, Z, 0.12));
      cam.position.set(lerp(cx, X, c), lerp(cy + 0.12, Yy, c), lerp(cz, Z, c));
      cam.up.set(0, 1, 0);
      cam.lookAt(cx, cy, cz);
      cam.fov = 40;
      if (this.places.room)
        for (const q of this.places.room.people)
          q.m.visible = !(
            q.st === "sit" &&
            hyp(this.places.room.ox + q.x - cam.position.x, this.places.room.oz + q.z - cam.position.z) < 0.8
          );
      C.d = 2;
      C.y = undefined;
      C.fov = 50;
      cam.updateProjectionMatrix();
      audio.listen(cam.position.x, cam.position.z, A);
      return;
    }
    this.dineP = null;
    const ry = this.camYaw + back,
      pt = this.camPitch,
      sy = Math.sin(ry),
      cy = Math.cos(ry);
    // ---- the point the camera swings around: a spring in height, none on the flat, so nothing lags sideways
    const hgt = v ? (v.s.two ? 1.42 : Math.max(1.35, v.s.L * 0.27)) : a ? a.s.seat + 0.95 : room ? 1.5 : 1.52,
      body =
        !o && (p.down || p.mode === "dead") && p.mesh.userData.rag ? p.mesh.userData.B.hip.getWorldPosition(HIP) : null,
      ty = body ? Math.max(p.y, body.y - 0.1) + 0.5 : p.y + (p.pose && room ? 1.12 : hgt);
    if (C.y === undefined || Math.abs(C.y - ty) > 5) {
      C.y = ty;
      C.yV = 0;
    }
    damp(C, "y", ty, o ? 0.22 : p.gr ? 0.16 : 0.07, dt);
    const up = cam.aspect < 1 ? 1 : 0,
      far = (view === 1 ? 1.65 : 1) * (up ? 1.22 : 1),
      D =
        (v
          ? (v.s.two ? 3.5 : v.s.boat ? 3.3 : 2.75) +
            v.s.L * 0.8 +
            as * 0.03 +
            damp(C, "push", clamp(v.ax || 0, -7, 7) * 0.13, 0.4, dt)
          : a
            ? 4.2 + a.s.len * 1.15
            : room
              ? p.pose
                ? 1.75
                : 2.3
              : aim
                ? 1.6
                : this.camD + 0.55 * clamp((as - 3) / 3.5, 0, 1)) * (aim || room ? 1 : far);
    const tight = o || aim || p.pose ? 0 : clamp((1.9 - (C.d ?? 2)) / 1.1, 0, 1);
    /* the closer the wall behind, the further out over the shoulder */ damp(
      C,
      "side",
      aim
        ? 0.58 * clamp((C.d ?? 1.6) / 1.5, 0.55, 1)
        : o || p.pose
          ? 0
          : (0.4 + 0.26 * tight) * (C.sh ||= 1) * (C.nar ?? 1),
      aim ? 0.14 : 0.35,
      dt,
    );
    if (view === 2 && !room && !p.down) return this.firstPerson(dt, p, cam, v, a, ry, pt);
    if (view === 3 && o && as > 0.5 && !aim) return this.cinema(dt, p, cam, o);
    this.cine = null;
    let s = C.side;
    {
      const k = 1 - Math.exp(-dt * 5);
      C.bx = lerp(C.bx || 0, body ? body.x - p.x : 0, k);
      C.bz = lerp(C.bz || 0, body ? body.z - p.z : 0, k);
    }
    const px = p.x + C.bx,
      pz = p.z + C.bz;
    /* a fall: the eye goes down with the body */ if (Math.abs(s) > 0.02) {
      const free = (q) => this.clear(px, C.y, pz, px + cy * q * 1.15, C.y, pz - sy * q * 1.15, 0.16) * 1.15 - 0.24,
        q = s < 0 ? -1 : 1,
        g = Math.max(0, free(q));
      if (!aim && !o && this.tick % 6 === 0) {
        if (g < 0.22 && free(-q) > 0.5) C.sh = -q;
        else if (C.sh < 0 && free(1) > 0.75) C.sh = 1;
        const h = Math.cos(pt) * D,
          back = (x, z) => this.clear(x, C.y, z, x + sy * h, C.y + Math.sin(pt) * D, z + cy * h, 0.17) * D,
          k0 = back(px, pz),
          k1 = back(px + cy * C.sh * 0.4, pz - sy * C.sh * 0.4);
        C.nar =
          k0 > k1 + 0.5 ||
          (C.nar === 0 &&
            k0 > 1.5 &&
            Math.min(back(px + cy * 0.5, pz - sy * 0.5), back(px - cy * 0.5, pz + sy * 0.5)) < k0 - 0.5)
            ? 0
            : 1; /* a narrow hall: straight behind is better than over the shoulder */
      }
      s = q * (C.sd = Math.max(0, Math.min(Math.abs(s), g, (C.sd ?? Math.abs(s)) + dt * 0.8)));
    }
    const tx = px + cy * s,
      tz = pz - sy * s,
      foot = !o && !p.pose;
    C.lift ??= 0;
    if (!room && (this.tick % 8 === 0 || !this.trk)) this.trk = this.w.trunks(px, pz, D + 3);
    const reach = (e, q) => {
      const P = Math.min(1.34, pt + e),
        A = ry + q,
        h = Math.cos(P) * D;
      let k = this.clear(tx, C.y, tz, tx + Math.sin(A) * h, C.y + Math.sin(P) * D, tz + Math.cos(A) * h) * D;
      if (!room)
        for (const t of this.trk) {
          const ux = Math.sin(A),
            uz = Math.cos(A),
            ax = t.x - tx,
            az = t.z - tz,
            l = ax * ux + az * uz,
            d = Math.abs(ax * uz - az * ux),
            r = t.r + 0.16;
          if (l > 0.3 && d < r) k = Math.min(k, Math.max(0.6, (l - r) / Math.max(0.2, Math.cos(P))));
        }
      return k;
    };
    let k = reach(C.lift || 0, 0);
    if (foot) {
      // feelers to both sides see a corner coming, so the camera is already moving in when the wall arrives; with a wall at its back it climbs and looks down instead of pressing against your head
      if (this.tick & 1 || C.kl === undefined) {
        let m = 9e3;
        for (const [q, w] of [
          [0.13, 0.1],
          [0.3, 0.5],
          [0.55, 1.3],
        ]) {
          const a = reach(C.lift || 0, q),
            b = reach(C.lift || 0, -q);
          m = Math.min(m, (a < D * 0.92 && b < D * 0.92 ? Math.max(a, b) + 0.6 : Math.min(a, b)) + w * D * 0.32);
        }
        /* a wall on both sides is a corridor, not a corner */ C.side_ = C.nar === 0 ? reach(C.lift || 0, 0) : m;
        if (!aim) {
          const flat = reach(0, 0);
          let best = 0;
          if (flat < (room ? 1.9 : 2.2)) {
            let bs = flat;
            for (const e of room ? [0.25, 0.5, 0.75] : [0.35, 0.7, 1.05]) {
              const v = reach(e, 0) - e * 0.3;
              if (v > bs + 0.15) {
                bs = v;
                best = e;
              }
            }
          }
          C.kl = best;
        } else C.kl = 0;
      }
      k = Math.min(k, C.side_);
      damp(C, "lift", C.kl, 0.28, dt);
    } else {
      damp(C, "lift", 0, 0.28, dt);
    }
    const pl = Math.min(1.34, pt + C.lift),
      cl = Math.cos(pl);
    if (k < C.d) {
      C.d = lerp(C.d, k, 1 - Math.exp(-dt * (foot ? 20 : 30)));
      const hard = reach(C.lift, 0);
      if (C.d > hard + 0.25) C.d = hard + 0.25;
      C.dV = 0;
    } else damp(C, "d", k, aim ? 0.16 : 0.6, dt);
    const c = Math.max(Math.min(0.35, k * 0.9), C.d);
    cam.position.set(tx + sy * cl * c, C.y + Math.sin(pl) * c, tz + cy * cl * c);
    if (!room) {
      const mn =
        Math.max(
          this.w.surface(cam.position.x, cam.position.z, p.y + 1),
          this.w.waterLevel(cam.position.x, cam.position.z),
        ) + 0.28;
      if (cam.position.y < mn) cam.position.y = mn;
    }
    damp(
      C,
      "roll",
      v?.s.two
        ? -(v.b?.φ || v.roll || 0) * 0.17
        : v
          ? clamp((v.wr ?? angDiff(C.vy ?? v.yaw, v.yaw) / Math.max(dt, 0.001)) * as * 0.0016, -0.035, 0.035)
          : 0,
      0.3,
      dt,
    );
    C.vy = v?.yaw;
    const rum = v && v.on_ && v.on_ !== "road" ? clamp(as * 0.0006, 0, 0.009) : 0,
      e = this.shake * 0.35,
      tm = this.t;
    this.rumA = lerp(this.rumA || 0, rum, 1 - Math.exp(-dt * 5));
    const rx = Math.sin(tm * 31) * Math.sin(tm * 13.7) * this.rumA,
      rz = Math.sin(tm * 27 + 1) * Math.sin(tm * 11.3) * this.rumA;
    cam.rotation.set(-pl - 0.02 + (R() - 0.5) * e * 0.4 + rx, ry, C.roll + (R() - 0.5) * e * 0.3 + rz, "YXZ");
    cam.fov = damp(
      C,
      "fov",
      (aim ? 46 : o ? 54 : room ? 58 : 53) +
        up * 9 +
        speedFov(as) * (this.reducedMotion ? 0.4 : 1) +
        (o || aim ? 0 : 6 * clamp((as - 3.6) / 3.6, 0, 1)),
      0.5,
      dt,
    );
    this.feelRoad(dt, v, cam, 0.5);
    p.mesh.visible = hyp(c, s) > 0.6 || !!o;
    if (p.mode === "dead") {
      this.dt_ = (this.dt_ || 0) + dt;
      const q = this.dt_,
        w = ry + q * 0.22,
        h = p.mesh.position,
        r = 2.6 + q * 0.5;
      cam.position.set(h.x + Math.sin(w) * r, h.y + 1.3 + q * 0.45, h.z + Math.cos(w) * r);
      cam.lookAt(h.x, h.y + 0.2, h.z);
      cam.fov = 50;
    } else this.dt_ = 0;
    cam.updateProjectionMatrix();
    audio.listen(cam.position.x, cam.position.z, ry);
  },
  // squat, dive, roll and potholes of your vehicle, and the trembling at speed, passed on to the eye
  feelRoad(dt, v, cam, share) {
    const f = (this.feel ||= newFeel());
    if (!v || v.s.boat) return void (this.feel = null);
    stepFeel(f, v.b?.w ? FELT(v.ax, v.b.w[1] * v.v, v.jolt) : FELT(v.ax, 0, v.jolt), dt);
    if (this.camShake === false || this.reducedMotion) return;
    const t = this.t,
      s = speedShake(Math.abs(v.v)) * share;
    cam.position.y += f.heave.x * share;
    cam.rotation.x += f.pitch.x * share + s * Math.sin(t * 43) * Math.sin(t * 17.3);
    cam.rotation.z += f.roll.x * share + s * Math.sin(t * 37 + 1) * Math.sin(t * 13.1);
  },
  firstPerson(dt, p, cam, v, a, ry, pt) {
    const B = p.mesh.userData.B,
      k = p.mesh.scale.y;
    if (v && !v.s.two && !v.s.boat) {
      const f = v.s.L * 0.1,
        S = Math.sin(v.yaw),
        C = Math.cos(v.yaw),
        h = v.s.L > 6 ? 2.35 : v.s.seat[1] < -0.2 ? 1.22 : 1.55;
      cam.position.set(v.x + S * f + C * -0.02, v.y + h, v.z + C * f);
      SEAT.y = h;
      SEAT.z = f;
      this.seat = SEAT;
    } else {
      p.mesh.updateWorldMatrix(true, false);
      B.head.updateWorldMatrix(true, false);
      B.head.getWorldPosition(a_);
      cam.position.set(a_.x - Math.sin(ry) * 0.19 * k, a_.y + 0.115 * k, a_.z - Math.cos(ry) * 0.19 * k);
      for (let q = 0.6; q > -1.3 && !a && this.w.solidAt(cam.position.x, cam.position.y, cam.position.z); q -= 0.3)
        cam.position.set(
          a_.x - Math.sin(ry) * 0.19 * k * q,
          a_.y + 0.115 * k,
          a_.z - Math.cos(ry) * 0.19 * k * q,
        ); /* nose against a wall: the eye moves back */
    }
    const C = this.cs;
    damp(C, "roll", v?.s.two ? -(v.b?.φ || 0) * 0.45 : 0, 0.18, dt);
    cam.rotation.set(-pt + (v ? 0.14 : 0.1), ry, C.roll, "YXZ");
    cam.fov = damp(
      C,
      "fov",
      p.aim > 0 && p.weapon > 1 ? 50 : 72 + (v && !this.reducedMotion ? speedFov(Math.abs(v.v)) * 0.5 : 0),
      0.3,
      dt,
    );
    this.feelRoad(dt, v, cam, 1);
    C.d = 1;
    cam.updateProjectionMatrix();
    audio.listen(cam.position.x, cam.position.z, ry);
  },
  // ---- film shots of a ride, changed every few seconds; a shot that cannot see you is dropped
  cinema(dt, p, cam, o) {
    const w = this.w,
      S = Math.sin(o.yaw),
      C = Math.cos(o.yaw),
      L = o.s.L || o.s.len * 2 || 2,
      H = o.s.seat?.[1] !== undefined || o.s.L ? 1 : o.s.seat || 1.2,
      sp = Math.abs(o.v),
      q = this.cine;
    let s = q;
    const eye = (s) => {
        if (s.k === 0) return s.p;
        const [f, r, u] = s.o,
          Y = s.yaw;
        return [o.x + Math.sin(Y) * f - Math.cos(Y) * r, o.y + u, o.z + Math.cos(Y) * f + Math.sin(Y) * r];
      },
      see = (e) =>
        this.clear(o.x, o.y + H + 0.3, o.z, e[0], e[1], e[2], 0.1) > 0.97 &&
        e[1] > w.surface(e[0], e[2], e[1] + 1) + 0.25;
    if (s) {
      s.t += dt;
      const e = eye(s),
        d = hyp(e[0] - o.x, e[2] - o.z);
      if (
        s.t > s.T ||
        (s.k === 0 && (d > 34 || (s.t > 1.5 && d > s.d0 + 9))) ||
        (!(this.tick % 4) && !see(e) && ++s.blind > 3)
      )
        s = null;
      else if (!(this.tick % 4) && s.blind) s.blind = Math.max(0, s.blind - 0.5);
    }
    if (!s) {
      const last = this.cineK ?? -1,
        side = R() < 0.5 ? 1 : -1,
        tries = [];
      for (let i = 0; i < 9; i++) tries.push((last + 1 + (i * 2 + ((R() * 2) | 0))) % 5);
      for (const k of [...tries, 4]) {
        let n;
        if (k === 0) {
          const f = 11 + sp * 1.5,
            r = side * (3 + R() * 3),
            X = o.x + S * f - C * r,
            Z = o.z + C * f + S * r;
          n = { k, p: [X, w.surface(X, Z, o.y + 2) + 0.7 + R() * 1.4, Z], T: 7, f: 34 };
        } else
          n = {
            k,
            yaw: o.yaw,
            o: [
              [],
              [L * 0.75 + 2.6, side * 1.9, 1.05],
              [-0.2, side * (2.3 + L * 0.15), 0.75],
              [-7 - L, side * 5, 7.5],
              [-L * 0.5 - 3, side * 0.8, 0.8],
            ][k],
            T: 4.5 + R() * 2.5,
            f: [0, 44, 50, 46, 56][k],
          };
        const e = eye(n);
        if (see(e) || (k === 4 && k === tries.at(-1))) {
          n.t = 0;
          n.blind = 0;
          n.d0 = hyp(e[0] - o.x, e[2] - o.z);
          s = n;
          this.cineK = k;
          break;
        }
      }
      if (!s) {
        s = { k: 4, yaw: o.yaw, o: [-L * 0.5 - 3.4, 0, 1.9], T: 3, f: 56, t: 0, blind: 0, d0: 0 };
      }
      this.cine = s;
      s.x = null;
    }
    if (s.k) dampA(s, "yaw", o.yaw, s.k === 3 ? 1.6 : 0.55, dt);
    const e = eye(s),
      lead = (o.v || 0) * 0.19,
      /* the aim is a spring that trails by speed x delay: aim that much ahead and it sits on the subject */ tx =
        o.x + S * lead,
      tz = o.z + C * lead,
      ty = o.y + H * 0.75;
    if (s.x == null) {
      s.x = tx;
      s.y = ty;
      s.z = tz;
    }
    damp(s, "x", tx, 0.18, dt);
    damp(s, "y", ty, 0.22, dt);
    damp(s, "z", tz, 0.18, dt);
    cam.position.set(...e);
    cam.up.set(0, 1, 0);
    cam.lookAt(s.x, s.y, s.z);
    const d = hyp(e[0] - o.x, e[2] - o.z);
    cam.fov = s.k ? s.f : clamp(2 * Math.atan((L * 0.5 + 2.1) / d) * 57.3, 13, 58);
    this.cs.fov = 60;
    this.cs.d = 5;
    cam.updateProjectionMatrix();
    audio.listen(cam.position.x, cam.position.z, cam.rotation.y);
  },
  // ---- through a door: one look at the room from its far corner while you step in, then the camera glides down behind your shoulder. Any key or mouse movement ends it at once
  enterShot(dt, p, cam) {
    const A = this.arrive,
      R = this.places.room;
    if (!R || p.pose || p.talk || p.mount) {
      this.arrive = null;
      return false;
    }
    const I = this.input;
    A.t += dt;
    if (!A.at) {
      let best = -1;
      for (const x of [-R.w / 2 + 0.38, R.w / 2 - 0.38])
        for (const z of [R.d - 0.4, R.d * 0.6]) {
          const e = [R.ox + x, R.y + Math.min(R.h - 0.5, 2.35), R.oz + z],
            c = this.clear(p.x, p.y + 1.45, p.z, ...e, 0.1),
            s = c > 0.97 ? hyp(e[0] - p.x, e[2] - p.z) : c * 0.5;
          if (s > best) {
            best = s;
            A.at = e;
          }
        }
      A.q = cam.quaternion.clone();
      A.y0 = this.camYaw;
    }
    if (A.t < A.T && ((hyp(I.x, I.y) > 0.3 && A.t > 0.5) || (this.lookT < 0.1 && A.t > 0.15))) A.T = A.t;
    const u = clamp((A.t - A.T) / 0.65, 0, 1),
      k = u * u * (3 - 2 * u);
    if (u >= 1) {
      this.arrive = null;
      return false;
    }
    this.arrive = null;
    this.shoot(dt);
    const P = cam.position.clone(),
      Q = cam.quaternion.clone(),
      f = cam.fov;
    this.arrive = A;
    const [X, Y, Z] = A.at,
      push = Math.min(A.t, A.T) * 0.1;
    cam.position.set(lerp(X, p.x, push * 0.5), Y - push * 0.4, lerp(Z, p.z, push * 0.5));
    cam.up.set(0, 1, 0);
    cam.lookAt(p.x, p.y + 1.15, p.z);
    cam.position.lerp(P, k);
    cam.quaternion.slerp(Q, k);
    cam.fov = lerp(56, f, k);
    cam.updateProjectionMatrix();
    p.mesh.visible = true;
    return true;
  },
  // ---- talking: shot and reverse shot over the shoulder, always from the same side of the two people; selfies and the phone camera
  closeUp(dt, p, cam) {
    const o = p.talk,
      k = p.mesh.scale.y,
      ry = this.camYaw;
    if (!o) {
      if (p.lens === "self") {
        const y = p.yaw - 0.22,
          h = p.y + 1.6 * k;
        cam.position.set(p.x + Math.sin(y) * 0.92, h + 0.1, p.z + Math.cos(y) * 0.92);
        cam.lookAt(p.x, h - 0.1, p.z);
        cam.fov = 58;
      } else {
        cam.position.set(p.x - Math.sin(ry) * 0.3, p.y + 1.58 * k, p.z - Math.cos(ry) * 0.3);
        cam.rotation.set(-this.camPitch, ry, 0, "YXZ");
        cam.fov = 52;
        p.mesh.visible = false;
      }
      return;
    }
    const mine = p.speak > 0.12,
      head = (q, m, yv) => {
        const b = m.userData.B.head;
        b.updateWorldMatrix(true, false);
        b.getWorldPosition(yv);
        yv.y += 0.1 * m.scale.y;
        return yv;
      },
      me = head(p, p.mesh, a_),
      it = head(o, o.m, b_),
      dx = it.x - me.x,
      dz = it.z - me.z,
      l = hyp(dx, dz) || 1,
      X = dx / l,
      Z = dz / l;
    if (this.side_ === undefined || !this.tk) {
      const ok = (s) =>
        this.clear(me.x, me.y, me.z, me.x - X * 0.75 - Z * s * 0.5, me.y + 0.05, me.z - Z * 0.75 + X * s * 0.5, 0.1);
      this.side_ = ok(-1) >= ok(1) - 0.05 ? -1 : 1;
      this.ty0 = 0;
    }
    const s = this.side_,
      who = mine ? 1 : 0;
    if (!this.shot || this.shot.who !== who) this.shot = { who, t: 0 };
    const T = (this.shot.t += dt),
      push = clamp(T * 0.018, 0, 0.12);
    if (mine ? p.pose === "eat" : o.q?.st === "sit") {
      const F = mine ? me : it,
        y = mine ? p.yaw + (p.lk || 0) * 0.7 : o.q.yaw + (o.q.lk || 0) * 0.7,
        D = 1.35 - push,
        w = [F.x + Math.sin(y) * D, F.y + 0.06, F.z + Math.cos(y) * D],
        c = Math.max(0.4, this.clear(F.x, F.y, F.z, ...w, 0.08));
      cam.position.set(lerp(F.x, w[0], c), w[1], lerp(F.z, w[2], c));
      cam.up.set(0, 1, 0);
      cam.lookAt(F.x, F.y - 0.12, F.z);
      cam.fov = 40;
      p.mesh.visible = o.m.visible = true;
      this.tk = 1;
      return;
    } // somebody at a table: from across it
    // the listener's shoulder frames the speaker; the speaker's face sits on the upper third, looking into the picture
    const A = who ? it : me,
      F = who ? me : it,
      dir = who ? -1 : 1,
      bx = X * dir,
      bz = Z * dir,
      ss = s * dir,
      bk = 0.62 - push,
      sd = 0.43,
      w0 = [A.x - bx * bk - bz * ss * sd, Math.max(A.y, F.y) + 0.03, A.z - bz * bk + bx * ss * sd],
      c = this.clear(A.x, A.y, A.z, ...w0, 0.08);
    cam.position.set(lerp(A.x, w0[0], Math.max(0.25, c)), w0[1], lerp(A.z, w0[2], Math.max(0.25, c)));
    cam.up.set(0, 1, 0);
    q0.copy(cam.quaternion);
    cam.lookAt(F.x + bz * ss * -0.13, F.y - 0.1, F.z - bx * ss * -0.13);
    cam.fov = 38;
    if (c < 0.5) (who ? o.m : p.mesh).visible = false;
    else o.m.visible = true;
    this.tk = 1;
    this.camYaw = Math.atan2(-X, -Z);
  },
};
