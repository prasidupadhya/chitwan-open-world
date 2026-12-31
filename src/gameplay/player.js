// You: walking, climbing, getting in and out, getting hurt.

import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { helmet } from "./weapons.js";
import { makeFolk, retire } from "../people/bodies.js";
import { getUp, ragStep, ragdoll, rise } from "../people/falling.js";
import { M as motion, S3, gait, hitReact } from "../people/motion.js";
import { posePerson } from "../people/poses.js";
import { contactAt, strikeOf } from "../people/strikes.js";
import { inField } from "../world/landmarkSites.js";
import { TAU, angDiff, clamp, hyp, lerp } from "../world/world.js";

const R = Math.random,
  pick = (a) => a[(R() * a.length) | 0],
  approach = (a, b, d) => (a < b ? Math.min(a + d, b) : Math.max(a - d, b)),
  M_ = new THREE.Matrix4(),
  P_ = new THREE.Vector3(),
  Q_ = new THREE.Quaternion(),
  S_ = new THREE.Vector3();

/** Can somebody or something appear here? Not on the airfield, in a house, in water or outside the district. */
export const openLand = (w, x, z) =>
  w.zone(x, z) === "chitwan" && !inField(x, z) && !w.buildingAt(x, z) && w.surface(x, z) > w.waterLevel(x, z);

export const Player = {
  dress(o) {
    const p = this.p,
      old = p.mesh,
      m = makeFolk(o);
    if (p.down || p.up) {
      p.down = p.up = 0;
      p.y = Math.max(p.y, this.w.surface(p.x, p.z, p.y + 1));
    }
    this.places?.meal?.M?.move(m);
    this.stalls?.meal?.M?.move(m);
    if (this.stalls?.meal) m.add(this.stalls.meal.pl);
    m.position.copy(old.position);
    m.rotation.copy(old.rotation);
    const A = old.userData.B,
      N = m.userData.B;
    for (const q of [this.gunM, this.rifleM, this.khukuri]) {
      N.fR.add(q);
      this.palm(q, N);
    }
    if (!this.cell) {
      this.cell = new THREE.Mesh(
        new THREE.BoxGeometry(0.074, 0.155, 0.009),
        [0, 0, 0, 0, 1, 2].map(
          (i) =>
            new THREE.MeshStandardMaterial(
              i === 1
                ? { color: 0xbfd6ff, emissive: 0x6f8fc8, emissiveIntensity: 0.9, roughness: 0.2 }
                : { color: 0x14171a, roughness: 0.35 },
            ),
        ),
      );
    }
    N.fR.add(this.cell);
    this.palm(this.cell, N);
    this.cell.position.y -= 0.045;
    this.cell.position.z += 0.055;
    this.cell.position.x += 0.012;
    this.cell.rotation.set(-1.15, 0.1, 0);
    this.cell.visible = false;
    N.hip.add(this.sheathM);
    void A;
    old.parent?.add(m);
    old.removeFromParent();
    old.userData.mesh.skeleton.dispose();
    p.mesh = m;
    if (p.veh) posePerson(m, p.veh.s.two ? "ride" : "drive", 0, 0);
  },

  swap(who) {
    this.ui.fade(true);
    setTimeout(() => {
      this.places.be(who);
      this.ui.fade(false);
      this.ui.toast(`You are ${who === "richa" ? "Richa" : "Saurav"} now.`);
      this.ui.save?.();
    }, 420);
  },

  // Would you see somebody appear or vanish here? Not behind you, not behind a house, and not farther than far
  inView(o, far = 105) {
    const c = this.view.cam.position,
      dx = o.x - c.x,
      dz = o.z - c.z,
      d = hyp(dx, dz);
    if (d > far || -dx * Math.sin(this.camYaw) - dz * Math.cos(this.camYaw) < 0.55 * d) return false;
    const y = this.w.surface(o.x, o.z, 99) + 1.5;
    for (let t = 3; t < d - 1; t += 3) {
      const b = this.w.buildingAt(c.x + (dx * t) / d, c.z + (dz * t) / d);
      if (b && b.top > lerp(c.y, y, t / d)) return false;
    }
    return true;
  },

  spot(min, max, maxK, first) {
    // a place on a road that you do not see, unless the street is being filled for the first time
    const seen = (q) => !first && this.inView(q, max > 200 ? 200 : 105);
    if (max < 60) {
      for (let i = 0; i < 30; i++) {
        const a = R() * TAU,
          D = min + R() * (max - min),
          n = this.w.nearestRoad(this.p.x + Math.cos(a) * D, this.p.z + Math.sin(a) * D, maxK);
        if (!n || n.r.len < 8 || n.r.bridge) continue;
        const e = this.dist(n);
        if (
          e < min ||
          e > max ||
          !openLand(this.w, n.x, n.z) ||
          seen(n) ||
          this.vehicles.some((v) => hyp(v.x - n.x, v.z - n.z) < 5)
        )
          continue;
        let d = 0;
        for (let q = 0, b = 1e9; q < n.r.len; q += 3) {
          const k = this.w.along(n.r, q),
            h = hyp(k.x - n.x, k.z - n.z);
          if (h < b) {
            b = h;
            d = q;
          }
        }
        return { r: n.r, d, q: n };
      }
      return null;
    }
    const L = this.roadsNear(300, maxK),
      fast = !first && this.p.mode === "veh" && this.p.sp > 5;
    for (let i = 0; i < 24 && L.length; i++) {
      let r = pick(L);
      if (r.kind > 2 && R() < 0.5) r = pick(L);
      const d = R() * r.len,
        q = this.w.along(r, d),
        D = this.dist(q);
      if (D < min || D > max || (r.bridge && r.len > 100) || !openLand(this.w, q.x, q.z) || seen(q)) continue;
      if (fast && (q.x - this.p.x) * Math.sin(this.camYaw) + (q.z - this.p.z) * Math.cos(this.camYaw) > 0 && R() < 0.8)
        continue; // whoever is behind you now, you never meet
      if (this.vehicles.some((v) => hyp(v.x - q.x, v.z - q.z) < 9)) continue;
      return { r, d, q };
    }
    return null;
  },

  nearVehicle() {
    let b = null,
      bd = 3.4;
    for (const v of this.vehicles) {
      if (v.dead || v.sunk) continue;
      const d = this.dist(v) - v.s.L * 0.3;
      if (d < bd && Math.abs(v.y - this.p.y) < 2) {
        bd = d;
        b = v;
      }
    }
    return b;
  },

  nearBeast() {
    let b = null,
      bd = 2.6;
    for (const a of this.animals) {
      if (a.dead || !a.on || !a.s.seat) continue;
      const d = this.dist(a) - a.s.r;
      if (d < bd) {
        bd = d;
        b = a;
      }
    }
    return b;
  },

  canRide(a) {
    return (
      a.s.tame ||
      a.daze > 0 ||
      (!(a.mad > 0) && (a.x - this.p.x) * Math.sin(a.yaw) + (a.z - this.p.z) * Math.cos(a.yaw) > 0.3 * a.s.r)
    );
  },

  ledge() {
    // from deep water: a jetty or bank wall within reach, low enough to pull yourself up on
    const p = this.p,
      { w } = this;
    if (
      p.climb ||
      p.mode !== "foot" ||
      p.mount ||
      p.pose ||
      p.y > 5e3 ||
      !(p.swim || w.waterLevel(p.x, p.z) - p.y > 0.5)
    )
      return null;
    for (const r of [0.6, 0.95, 1.3])
      for (const a of [0, 0.7, -0.7]) {
        const X = p.x + Math.sin(p.yaw + a) * r,
          Z = p.z + Math.cos(p.yaw + a) * r,
          b = w.buildingAt(X, Z),
          up = b && b.top - w.waterLevel(p.x, p.z);
        if (b && up > -0.2 && up < 1.35) {
          const x = p.x + Math.sin(p.yaw + a) * (r + 0.45),
            z = p.z + Math.cos(p.yaw + a) * (r + 0.45);
          return w.buildingAt(x, z) === b ? [x, b.top, z] : [X, b.top, Z];
        }
      }
    return null;
  },

  climbOut() {
    const p = this.p,
      L = this.ledge();
    if (!L) return false;
    p.climb = { t: 0, a: [p.x, p.y, p.z], b: L };
    p.yaw = Math.atan2(L[0] - p.x, L[2] - p.z);
    audio.play("splash", 0.5);
    return true;
  },

  use() {
    if (this.climbOut()) return;
    const p = this.p;
    if (this.ms?.again && p.mode !== "dead" && !p.down && !p.up) return void this.ms.retry();
    if (
      p.mode === "dead" ||
      p.down ||
      p.up ||
      (this.p.pose && !this.places.room) ||
      (!this.places.room && (this.events.use() || this.stalls.use() || this.fires.use() || this.park.use())) ||
      (!p.pose && !p.veh && !p.mount && this.places.use()) ||
      this.places.room ||
      this.home?.use()
    )
      return;
    if (p.mode === "veh") return this.exit();
    if (p.mount) return this.dismount();
    const a = this.nearBeast(),
      v = this.nearVehicle();
    if (a && (!v || this.dist(a) < this.dist(v))) {
      if (this.canRide(a)) return this.mount(a);
      this.ui.toast(`The ${a.s.n} is too angry. Dart it, or come at it from behind.`);
      return;
    }
    if (v) this.enter(v);
  },

  handsFree() {
    const p = this.p;
    return (
      p.mode === "foot" && !(p.mount || p.down || p.up || p.pose || p.climb || p.swim || p.call || p.lens || p.atk)
    );
  },

  // the knife is in the hand or in the sheath: never in both, never in neither
  knife(out) {
    this.khukuri.visible = out;
    this.sheathM.userData.hilt.visible = !out;
  },

  selectWeapon(next) {
    const p = this.p;
    if (next === (p.draw?.target ?? p.weapon) || (next === 4 && !p.rifle)) return;
    if (p.draw) {
      p.draw.target = next;
      this.endDraw();
    } else if (this.handsFree() && (next === 1 || p.weapon === 1)) {
      p.draw =
        next === 1
          ? { mode: "draw", t: 0, T: 0.48, target: 1, done: false }
          : { mode: "sheath", t: 0, T: 0.44, target: next, done: false };
      p.weapon = 1; // until the knife is back in its sheath
    } else {
      p.weapon = next;
      this.knife(next === 1 && this.handsFree());
      audio.play("soft", 0.35);
    }
  },

  stepDraw(dt) {
    const D = this.p.draw,
      out = D.mode === "draw";
    D.t += dt;
    if (!D.done && D.t >= D.T * (out ? 0.45 : 0.55)) {
      D.done = true;
      audio.play(out ? "draw" : "soft", out ? 1 : 0.5);
    }
    if (D.t >= D.T) this.endDraw();
  },

  endDraw() {
    // finished or interrupted: the result is the same
    const p = this.p,
      D = p.draw;
    if (!D) return;
    p.draw = null;
    if (p.weapon === 1) p.weapon = D.target; // otherwise something else was picked up on the way
    this.knife(p.weapon === 1);
    this.gripKnife();
  },

  gripKnife() {
    const p = this.p,
      k = this.khukuri,
      D = p.draw;
    this.palm(k, p.mesh.userData.B);
    k.rotation.set(p.atk ? 0.12 - 0.1 * Math.sin(p.atk.u * Math.PI) : 0.55, 0, 0);
    if (!D || !k.visible) return;
    const u = D.t / D.T,
      out = D.mode === "draw",
      slide = out ? 1 - S3(0.45, 0.6, u) : S3(0.4, 0.55, u),
      turn = out ? 1 - S3(0.6, 0.92, u) : S3(0.08, 0.42, u);
    p.mesh.updateMatrixWorld(true); // it slides between the sheath and the palm, and turns while it is clear of the body
    M_.copy(k.parent.matrixWorld).invert().multiply(this.sheathM.matrixWorld).decompose(P_, Q_, S_);
    k.position.lerp(P_, slide);
    k.quaternion.slerp(Q_, turn);
  },

  enter(v) {
    const p = this.p;
    this.endDraw();
    p.emote = null;
    if (v.drv) {
      const jack = this.addPed(v.x + Math.cos(v.yaw) * 1.5, v.z - Math.sin(v.yaw) * 1.5, 1);
      jack.fear = 12;
      if (v.drv === "police") this.wanted(2);
      else this.offence(1, jack, false);
      if (v.dm) {
        v.m.remove(retire(v.dm));
        v.dm = null;
      }
      for (const o of v.guests || []) v.m.remove(retire(o));
      v.guests = null;
    }
    v.drv = null;
    v.panic = 0;
    v.keep = 1;
    v.kx = v.kz = 0;
    v.loose = 0;
    v.down = 0;
    v.idle = 0;
    if (v.b && !v.b.p) {
      v.b.φ = 0;
      v.b.over = 0;
    }
    p.mode = "veh";
    p.veh = v;
    this.scene.remove(p.mesh);
    v.m.add(p.mesh);
    p.mesh.position.set(...v.s.seat);
    p.mesh.rotation.set(0, 0, 0);
    posePerson(p.mesh, v.s.two ? "ride" : "drive", 0, 0);
    this.gunM.visible = this.rifleM.visible = this.r4M.visible = false;
    this.knife(false);
    {
      const H = (this.lid ||= helmet(p.who === "richa" ? 0xf0ede4 : 0xb5161c)),
        B = p.mesh.userData.B;
      if (B.head !== H.parent) B.head.add(H);
      H.visible = !!v.s.two && v.k !== "bmx" && !v.s.boat;
    }
    audio.ride(!!v.s.radio);
    if (typeof document !== "undefined") {
      document.body.classList.add("in-veh");
      document.body.classList.toggle("has-radio", !!v.s.radio);
    }
    if (!v.s.two && !v.s.boat) audio.play("close", 0.8);
    if (!v.s.ev && v.k !== "canoe" && Math.abs(v.v) < 1) audio.play("start", 0.7);
    const tell = v.s.radio && audio.tuned() >= 0 && !this.radioTold;
    if (tell) this.radioTold = 1;
    const radioHint =
      typeof document !== "undefined" && document.body.classList.contains("touch")
        ? "Tap Radio to change it."
        : "Press R to change it.";
    this.ui.toast(tell ? `${v.s.n}. Radio on: ${audio.stations[audio.tuned()].n}. ${radioHint}` : v.s.n);
    this.palIn(v);
    this.onEnter?.(v);
  },

  exit(thrown) {
    const p = this.p,
      v = p.veh;
    if (!v) return;
    if (this.lid) this.lid.visible = false;
    this.palOut(thrown);
    if (!thrown && v.s.two) v.stand = 1;
    v.m.remove(p.mesh);
    this.scene.add(p.mesh);
    p.mode = "foot";
    p.veh = null;
    const o = { x: v.x + Math.cos(v.yaw) * (v.s.W / 2 + 0.7), z: v.z - Math.sin(v.yaw) * (v.s.W / 2 + 0.7) },
      dk = this.w.deckAt(o.x, o.z);
    if (!dk && this.w.deckAt(v.x, v.z)) {
      o.x = v.x;
      o.z = v.z;
    }
    this.w.push(o, 0.4, v.y);
    p.x = o.x;
    p.z = o.z;
    p.y = v.y + 0.1;
    p.vy = 0;
    p.yaw = v.yaw;
    p.kx = p.kz = 0;
    p.sp = 0;
    audio.drive(null);
    audio.ride(false);
    if (typeof document !== "undefined") document.body.classList.remove("in-veh", "has-radio");
    if (!thrown && !v.s.two && !v.s.boat) audio.play("close", 0.7);
    if (thrown && Math.abs(v.v) > 2.5) {
      const f = clamp(v.v, -22, 22) * 0.8;
      p.y = v.y + (v.s.two ? 0.35 : 0.5);
      this.tumble(Math.sin(v.yaw) * f, 1.2 + Math.abs(f) * 0.1, Math.cos(v.yaw) * f);
    }
  },

  mount(a) {
    const p = this.p;
    this.endDraw();
    p.mount = a;
    a.ridden = 1;
    a.mad = 0;
    a.temper = 0;
    a.daze = 0;
    p.mode = "foot";
    this.ui.toast(
      a.s.tame
        ? `Riding the ${a.s.n}. E to get off.`
        : `Riding the ${a.s.n}! Watch its temper. Click to attack, E to jump off.`,
    );
    audio.play(a.k, 1);
    this.onMount?.(a);
  },

  dismount(bucked) {
    const p = this.p,
      a = p.mount;
    if (!a) return;
    p.mount = null;
    a.ridden = 0;
    const o = { x: a.x + Math.cos(a.yaw) * (a.s.r + 0.7), z: a.z - Math.sin(a.yaw) * (a.s.r + 0.7) };
    this.w.push(o, 0.4, a.y);
    p.x = o.x;
    p.z = o.z;
    p.y = a.y + 0.3;
    if (bucked) {
      const an = R() * TAU;
      p.y = a.y + a.s.seat;
      this.tumble(Math.sin(an) * 3.5, 3.2, Math.cos(an) * 3.5);
      this.hurtPlayer(14, a.x, a.z);
      a.mad = 10;
      a.warn = 1.4;
    } else {
      a.calm = 7;
    }
  },

  stepPlayer(dt) {
    const p = this.p,
      { w, input: I } = this;
    if (p.draw && (p.weapon !== 1 || !this.handsFree())) this.endDraw();
    p.cd -= dt;
    p.inv -= dt;
    p.sw = Math.max(0, p.sw - dt * 3.2);
    p.anim += dt;
    if (p.atk) {
      const A = p.atk,
        u0 = A.u,
        cu = contactAt(A);
      if (A.stop > 0) A.stop -= dt;
      else A.u += dt / A.T;
      const o = A.o,
        F = strikeOf(A);
      if (o && !p.mount) {
        const dx = o.x - p.x,
          dz = o.z - p.z,
          d = hyp(dx, dz) || 1,
          r = o.s?.r || 0;
        if (u0 < cu + 0.05) {
          p.yaw += angDiff(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 16);
          const go = clamp(d - r - (A.k === "blade" ? 0.98 : F.f ? 0.95 : 0.76), -1.2 * dt, 4 * dt);
          if (u0 > 0.1) {
            p.x += (dx / d) * go;
            p.z += (dz / d) * go;
          }
        }
        A.tx = [
          0,
          o.s ? Math.min(F.h, (o.s.seat || 0.6) * 0.8) : F.h + clamp(o.y - p.y, -0.3, 0.3),
          clamp(d - r - 0.1, 0.35, 1.3),
        ];
      }
      if (u0 < cu - 0.16 && A.u >= cu - 0.16) audio.play("slash", A.k === "blade" ? 0.8 : 0.35);
      if (u0 < cu && A.u >= cu && p.mode === "foot" && !p.mount) this.strike();
      if (A.u >= 1) p.atk = null;
    }
    p.kick = Math.max(0, (p.kick || 0) - dt * 7);
    for (const g of [this.gunM, this.rifleM, this.r4M])
      g.userData.slide.position.z = -(g === this.gunM ? 0.034 : 0.05) * p.kick;
    if (p.mode === "dead" || p.down) {
      p.deadT += dt;
      if (!p.down) this.tumble(p.kx, 0, p.kz);
      p.downT += dt;
      const L = p.mesh.userData.rag,
        lies = ragStep(p.mesh, (x, z, y) => Math.max(w.surface(x, z, y, 0.4), w.waterLevel(x, z) - 0.3), dt);
      if (!p.landed && L.p[0].y < p.mesh.position.y + 0.22) {
        p.landed = 1;
        audio.play("body", 1);
      }
      if (!lies) {
        const q = { x: p.mesh.position.x, z: p.mesh.position.z },
          px = q.x,
          pz = q.z;
        if (w.push(q, 0.25, p.mesh.position.y + 0.3) || w.zone(q.x, q.z) !== "chitwan")
          for (const l of [L.p, L.q])
            for (const a of l) {
              a.x += q.x - px;
              a.z += q.z - pz;
            }
        p.x = q.x;
        p.z = q.z;
        p.y = p.mesh.position.y;
      }
      p.kx = p.kz = p.vy = 0;
      p.sp = 0;
      if (p.mode !== "dead" && (lies || L.still > 0.15 || p.downT > 2.6)) {
        p.yaw = getUp(p.mesh);
        p.down = 0;
        p.up = 1;
      }
      return;
    }
    if (p.up) {
      p.y = w.surface(p.x, p.z, p.y + 0.3);
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.set(0, p.yaw, 0);
      if (rise(p.mesh, dt * 1.25)) p.up = 0;
      return;
    }
    if (p.mode === "veh") {
      const v = p.veh;
      p.x = v.x;
      p.z = v.z;
      p.y = v.y;
      p.yaw = v.yaw;
      p.sp = Math.abs(v.v);
      p.stam = Math.min(100, p.stam + 14 * dt);
      return;
    }
    p.mesh.userData.base = p.talk
      ? "kind"
      : p.hp < 30
        ? "pain"
        : p.aim || this.stars()
          ? "stern"
          : p.emote
            ? "glad"
            : "calm";
    if (p.power > 0) {
      p.power -= dt;
      p.stam = 100;
    }
    if (p.pose) {
      {
        const e = this.places.meal || this.stalls.meal,
          d = e?.M,
          lk = p.talk ? clamp(angDiff(p.yaw, Math.atan2(p.talk.x - p.x, p.talk.z - p.z)), -1.1, 1.1) : 0;
        p.lk = lerp(p.lk || 0, lk, Math.min(1, dt * 5));
        posePerson(
          p.mesh,
          p.pose === "stand" ? "idle" : "sit",
          this.t,
          0,
          d ? { dine: d } : { look: p.lk, warm: p.mesh.userData.warm, talk: p.speak > 0.1 ? this.t : 0 },
        );
        if (p.talk) p.mesh.userData.B.head.rotation.y = p.lk;
      }
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.set(0, p.yaw, 0);
      this.rifleM.visible = this.gunM.visible = false;
      this.knife(false);
      return;
    }
    const a = p.mount,
      mv = Math.min(1, hyp(I.x, I.y)),
      run = I.keys.ShiftLeft && p.stam > 1 && mv > 0.1,
      want = mv > 0.05 ? this.camYaw + Math.PI + Math.atan2(-I.x, I.y) : p.yaw;
    if (a) {
      const s = a.s;
      if (mv > 0.05) this.steer(a, want, dt, a.v || 0);
      const sp = mv * (run ? s.run : s.run * 0.42);
      a.v = approach(a.v || 0, sp, (sp > a.v ? s.acc : s.acc * 1.5) * dt);
      if (run) p.stam = Math.max(0, p.stam - 6 * dt);
      else p.stam = Math.min(100, p.stam + 10 * dt);
      if (!s.tame) {
        a.temper += (run ? 1.7 : 0.8) * dt;
        if (a.temper >= 100) {
          this.ui.toast(`The ${s.n} threw you off!`);
          audio.play(a.k, 1);
          this.dismount(true);
          return;
        }
      }
      if (I.keys.Space && a.gr && s.jump) {
        a.vy = s.jump;
        a.gr = 0;
      }
      this.moveBeast(a, a.v, dt, true);
      if (a.v > s.run * 0.55)
        for (const o of [...this.vehicles, ...this.peds, ...this.cops, ...this.animals]) {
          if (o === a || o.dead || o.hitT > 0) continue;
          const dx = o.x - a.x,
            dz = o.z - a.z,
            d = hyp(dx, dz);
          if (d < s.r + (o.s?.L ? o.s.L * 0.35 : 0.5) + 0.5 && dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw) > 0)
            this.maul(a, o);
        }
      p.x = a.x;
      p.z = a.z;
      p.y = a.y;
      p.yaw = a.yaw;
      p.sp = a.v;
      const by = a.m.userData.B.hip.position.y - a.m.userData.B.hip.userData.r.y;
      p.mesh.position.set(a.x, a.y + s.seat - 0.86 + by, a.z);
      p.mesh.rotation.set(0, a.yaw, 0);
      posePerson(p.mesh, "ride", 0, 0, {
        wide: s.r < 0.45 ? 0.35 : s.r < 0.7 ? 0.5 : 0.85,
        aim: p.aim > 0,
        swing: p.sw,
        pitch: -this.camPitch,
      });
      p.aim -= dt;
      return;
    }
    if (p.climb) {
      const c = p.climb,
        u = (c.t = Math.min(1, c.t + dt / 0.95)),
        e = clamp((u - 0.1) / 0.55, 0, 1),
        f = clamp((u - 0.5) / 0.5, 0, 1),
        k = (v) => v * v * (3 - 2 * v);
      p.y = lerp(c.a[1], c.b[1], k(e));
      p.x = lerp(c.a[0], c.b[0], k(f));
      p.z = lerp(c.a[2], c.b[2], k(f));
      p.sp = p.vy = 0;
      p.swim = false;
      p.gr = 1;
      p.emote = null;
      posePerson(p.mesh, "climb", u, 0);
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.set(0, p.yaw, 0);
      if (u >= 1) p.climb = null;
      return;
    }
    const wl = w.waterLevel(p.x, p.z),
      g = p.deck && hyp(p.x - p.deck.x, p.z - p.deck.z) < 1.95 ? p.deck.y + p.deck.H : w.surface(p.x, p.z, p.y),
      swim = g < wl - 1.15 && p.y < wl - 0.7;
    if (swim) {
      if (!p.swim) {
        audio.play("splash");
        this.puff(p.x, wl, p.z, [0.8, 0.9, 0.95], 14, { v: 4, s: 0.3 });
      }
    }
    p.swim = swim;
    p.held = mv > 0.05 ? (p.held || 0) + dt : 0;
    const err = Math.abs(angDiff(p.yaw, want)),
      aimed = p.aim > 0,
      SL = swim ? this.flat : this.slope(p, p, dt),
      hill = clamp(Math.exp(-3.5 * (Math.abs(SL[0] + 0.05) - 0.05)), 0.35, 1.05),
      sp =
        (mv > 0.05 ? mv : 0) *
        hill *
        (swim ? 2.4 : run ? 7.4 : p.held < 0.4 && p.sp < 2 ? 1.55 : 3.4) *
        (aimed ? 0.6 : clamp(1.2 - err * 0.55, 0.3, 1)) *
        (p.atk && !swim ? 0.35 : 1),
      s0 = p.sp;
    p.sp = approach(p.sp, sp, (sp > p.sp ? (p.sp < 1.5 ? 9 : 6.5) : 12) * dt);
    p.ax = lerp(p.ax || 0, (p.sp - s0) / dt, Math.min(1, dt * 9));
    p.fight = Math.max(0, (p.fight || 0) - dt);
    p.land = Math.max(0, (p.land || 0) - dt * 3.4);
    if (run) p.stam = Math.max(0, p.stam - (swim ? 12 : 6.5) * dt);
    else p.stam = Math.min(100, p.stam + 13 * dt);
    const y0 = p.yaw;
    if (mv > 0.05 && !(p.atk && p.atk.o)) {
      const rt = lerp(13, 6.5, clamp(p.sp / 7, 0, 1)) * dt;
      p.yaw += clamp(angDiff(p.yaw, want) * Math.min(1, dt * 13), -rt, rt);
    }
    p.tilt = lerp(p.tilt || 0, clamp(((((p.yaw - y0) / dt) * p.sp) / 9.81) * 0.42, -0.22, 0.22), Math.min(1, dt * 8));
    if (p.aim > 0) {
      const T = this.target();
      p.yaw += angDiff(p.yaw, Math.atan2(T[0] - p.x, T[2] - p.z)) * clamp(dt * 20, 0, 1);
      this.aimP = lerp(
        this.aimP || 0,
        Math.atan2(T[1] - p.y - 1.5, Math.max(0.8, hyp(T[0] - p.x, T[2] - p.z))),
        clamp(dt * 22, 0, 1),
      );
      p.aim -= dt;
    }
    if (p.talk) p.yaw += angDiff(p.yaw, Math.atan2(p.talk.x - p.x, p.talk.z - p.z)) * Math.min(1, dt * 7);
    const D = mv > 0.05 && (aimed || p.sp < 0.8) ? want : p.yaw;
    let vx = Math.sin(D) * p.sp + p.kx,
      vz = Math.cos(D) * p.sp + p.kz;
    if (swim && !w.canalAt(p.x, p.z)) {
      vx -= 1.15;
      vz += 0.55;
    }
    p.kx *= 1 - (p.gr ? 7 : 1.2) * dt;
    p.kz *= 1 - (p.gr ? 7 : 1.2) * dt;
    const ox = p.x,
      oz = p.z;
    this.moveInside(p, p.x + vx * dt, p.z + vz * dt, true);
    w.push(p, 0.35, p.y + 0.3);
    w.push(p, 0.35, p.y + 0.3);
    if (!swim && !p.deck) {
      w.pushPosts(p, 0.3);
      w.pushGoods(p, 0.3);
      this.pushCars(p, 0.27);
      for (const o of this.peds) this.apart(p, o);
      for (const o of this.cops) this.apart(p, o);
      w.push(p, 0.3, p.y + 0.3);
    }
    if (w.zone(p.x, p.z) !== "chitwan" && !w.deckAt(p.x, p.z)) {
      p.x = ox;
      p.z = oz;
    }
    if (swim) {
      p.y = lerp(
        p.y,
        wl - (p.sp > 0.35 ? 1.02 * p.mesh.scale.y : 1.38 * p.mesh.scale.y) + Math.sin(this.t * 2) * 0.05,
        clamp(dt * 6, 0, 1),
      );
      p.vy = 0;
      p.gr = 1;
      if (I.keys.Space && !this.climbOut()) p.y += dt * 0.5;
      if (p.sp > 1 && (p.strk = (p.strk || 0) + dt) > 0.68) {
        p.strk = 0;
        this.puff(p.x + Math.sin(p.yaw) * 0.7, wl + 0.05, p.z + Math.cos(p.yaw) * 0.7, [0.88, 0.94, 0.97], 4, {
          v: 1.1,
          s: 0.13,
          L: 0.4,
          g: 6,
          a: 0.5,
        });
        audio.play("splash", 0.12);
      }
    } else {
      if (p.deck && (hyp(p.x - p.deck.x, p.z - p.deck.z) > 2.05 || p.y < p.deck.y + 3)) p.deck = null;
      const s = p.deck ? p.deck.y + p.deck.H : w.surface(p.x, p.z, p.y);
      if (p.gr && I.keys.Space && p.stam > 5) {
        p.vy = 4.9;
        p.gr = 0;
        p.stam -= 4;
      }
      if (p.y > s + 0.06 || p.vy > 0) {
        p.y += (p.vy - 6.75 * dt) * dt;
        p.vy -= 13.5 * dt;
        if (p.y <= s) {
          if (p.vy < -13) this.hurtPlayer((-p.vy - 12) * 6, p.x, p.z);
          p.land = clamp(-p.vy / 7, 0, 1);
          p.y = s;
          p.vy = 0;
          p.gr = 1;
        } else p.gr = p.y - s < 0.35 && p.vy <= 0 ? 1 : 0;
      } else {
        p.y = s;
        p.gr = 1;
        p.vy = 0;
      }
    }
    if (p.sp > 0.3 && !(s0 > 0.3)) p.walk = Math.PI * (Math.sin(p.walk || 0) > 0 ? 0.62 : 1.62);
    /* the first step starts with the feet side by side */ p.walk = (p.walk || 0) + gait(p.sp * (p.bk || 1)) * dt;
    motion.sl = p.gr && !swim && !this.places.room ? p.sl : null;
    const back = (p.bk = aimed && Math.cos(angDiff(p.yaw, D)) < -0.2 ? -1 : 1);
    {
      const w = p.mode === "foot" && !swim ? clamp((62 - p.stam) / 62, 0, 1) : 0;
      p.pant = lerp(p.pant || 0, w, dt * 0.9);
      if (!(p.speak > 0)) {
        const b = audio.breath(p.pant * 0.5, 0.62 + p.pant * 0.55, this.t);
        p.mesh.userData.bite = b > 0.04 ? b * 0.7 : 0;
      }
    }
    p.mesh.userData.idle = "none";
    if (p.emote && (p.sp > 0.3 || swim || !p.gr || p.aim > 0 || p.talk || p.call || (p.emote.t += dt) > p.emote.T))
      p.emote = null;
    if (p.draw) this.stepDraw(dt);
    posePerson(
      p.mesh,
      swim ? "swim" : !p.gr && Math.abs(p.vy) > 1.6 ? "fall" : p.sp > 0.3 ? "walk" : "idle",
      p.sp > 0.3 && !swim ? p.walk : this.t,
      p.sp * back,
      {
        root: [p.x, p.z, p.yaw],
        clip: p.emote?.k,
        ct: p.emote?.t,
        listen: !!p.talk,
        talk: p.speak > 0.1 && p.talk ? this.t : 0,
        ax: p.ax,
        crouch: p.land,
        vy: p.vy,
        fight: p.fight > 0 && p.weapon < 2 && p.sp < 0.3,
        aim: p.aim > 0 && p.weapon > 1,
        pitch: this.aimP || 0,
        call: p.call && !p.lens,
        lens: p.lens === "self",
        hold: p.call ? 0 : [0, 1, 2, 1, 2][p.weapon],
        kick: p.kick,
        atk: p.atk,
        draw: p.draw,
      },
    );
    motion.sl = null;
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.rotation.set(0, p.yaw, -p.tilt, "YXZ");
    if (p.aim > 0 && p.weapon > 1 && !swim)
      this.sight(p.mesh, p.weapon === 2 ? this.rifleM : p.weapon === 4 ? this.r4M : this.gunM, this.target());
    else {
      this.gunM.rotation.set(Math.PI / 2 - 0.5, 0, 0);
      this.rifleM.rotation.set(Math.PI / 2 - 0.12, 0, 0);
      this.r4M.rotation.set(Math.PI / 2 - 0.12, 0, 0);
    }
    this.cell.visible = !!p.call && !p.lens;
    this.knife(p.draw ? (p.draw.mode === "draw") === p.draw.done : p.weapon === 1 && !swim && !p.call);
    this.gripKnife();
    this.rifleM.visible = p.weapon === 2 && !p.call;
    this.r4M.visible = p.weapon === 4 && !p.call;
    this.gunM.visible = p.weapon === 3 && !p.call;
    if (p.hp < 55 && this.t - (p.lastHit || 0) > 7) p.hp = Math.min(55, p.hp + 3 * dt);
  },

  maul(a, o) {
    o.hitT = 0.7;
    if (a.ridden) a.temper = Math.max(0, a.temper - 5);
    const s = a.s,
      big = s.mass > 0.9;
    audio.play(a.k === "wildeleph" ? "elephant" : a.k, 0.8 * this.vol(a));
    if (o.s?.L) {
      const dx = o.x - a.x,
        dz = o.z - a.z,
        l = hyp(dx, dz) || 1,
        J = clamp((s.mass * 9) / (o.s.m + 0.5), 1, 15);
      this.kick(o, (dx / l) * J, (dz / l) * J);
      this.hurtVehicle(o, s.dmg * (big ? 1.4 : 0.4));
      a.v *= 0.55;
      this.addShake(0.3);
      if (o.drv && o.drv !== "police") o.panic = 6;
      if (o.drv === "police" && a.ridden) this.wanted(1);
    } else {
      this.how = "beast";
      this.hurt(o, s.dmg * (big ? 2.4 : 2), a.x, a.z, a.ridden ? "player" : "beast", big ? 11 : 6);
    }
  },

  palm(q, B) {
    q.position.set(0.014, B.gR.position.y * 0.93, 0.012);
  },

  // things are held in the palm, wherever this body's palm is
  slope(o, m, dt) {
    // rise of the ground along the body's forward and side axes, for the feet and for walking speed (Tobler's rule)
    const w = this.w,
      S = Math.sin(o.yaw),
      C = Math.cos(o.yaw),
      { x, y, z } = o,
      f = (w.surface(x + S * 0.28, z + C * 0.28, y) - w.surface(x - S * 0.28, z - C * 0.28, y)) / 0.56,
      s = (w.surface(x + C * 0.22, z - S * 0.22, y) - w.surface(x - C * 0.22, z + S * 0.22, y)) / 0.44,
      L = (m.sl ||= [0, 0]),
      k = 1 - Math.exp(-dt * 11);
    L[0] += (clamp(Math.abs(f) < 1.1 ? f : 0, -0.65, 0.65) - L[0]) * k;
    L[1] += (clamp(Math.abs(s) < 1.1 ? s : 0, -0.5, 0.5) - L[1]) * k;
    return L;
  },

  prompt() {
    if (this.p.pose || this.p.talk) return "";
    if (this.ledge()) return "Climb out";
    if (this.ms?.again && this.p.mode !== "dead") return `Try again: ${this.ms.again.d.n}`;
    const hm =
      (!this.places.room &&
        (this.events.prompt() || this.stalls.prompt() || this.fires.prompt() || this.park.prompt())) ||
      (this.p.mode === "foot" && !this.p.mount && this.places.prompt()) ||
      (!this.places.room && this.home?.prompt());
    if (hm || this.places.room) return hm || "";
    const p = this.p;
    if (p.mode !== "foot" || p.mount) return p.mount && !p.mount.s.tame ? "" : "";
    const a = this.nearBeast(),
      v = this.nearVehicle();
    if (a && (!v || this.dist(a) < this.dist(v))) return this.canRide(a) ? `Ride the ${a.s.n}` : "";
    return v
      ? v.drv
        ? `Take the ${v.s.n}`
        : v.k === "jetski"
          ? "Ride the jet ski"
          : v.s.boat
            ? `Get in the ${v.k === "canoe" ? "canoe" : "motorboat"}`
            : `Get in: ${v.s.n}`
      : "";
  },

  hurtPlayer(d, x, z, push = 0) {
    const p = this.p;
    if (p.mode === "dead" || p.god) return;
    p.hp -= d;
    this.ui.hurt(clamp(d / 40, 0.2, 1));
    this.addShake(clamp(d / 60, 0.08, 0.6));
    audio.play("punch", 1);
    if (this.t - (p.owT || -9) > 4 && p.hp > 0) {
      p.owT = this.t;
      this.talk.line(null, "ow");
    }
    const dx = p.x - x,
      dz = p.z - z,
      l = hyp(dx, dz) || 1;
    if (push && p.mode === "foot" && !p.down) {
      const S = Math.sin(p.yaw),
        C = Math.cos(p.yaw);
      hitReact(p.mesh, (dx * C - dz * S) / l, (dx * S + dz * C) / l, clamp(push * 2.4, 3, 8), 1);
      p.kx = (dx / l) * push;
      p.kz = (dz / l) * push;
      if (push > 4.5 && !p.mount) this.tumble((dx / l) * push * 0.75, push * 0.22, (dz / l) * push * 0.75);
    }
    if (p.hp <= 0) {
      if (p.mode === "foot") this.bleed(p.x, p.y + 1.1, p.z, dx / l, dz / l, true, p.y + 0.3);
      this.die("WASTED");
    }
  },

  tumble(vx, vy, vz) {
    const p = this.p;
    if (p.down) return;
    this.endDraw();
    p.atk = null;
    p.pose = null;
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.rotation.set(0, p.yaw, 0);
    ragdoll(p.mesh, vx, vy, vz, { y: 1.1, x: vx * 0.25, z: vz * 0.25 });
    p.down = 1;
    p.downT = 0;
    p.landed = 0;
  },

  die(t) {
    const p = this.p;
    if (p.mode === "dead") return;
    p.emote = p.climb = null;
    this.places.stop();
    this.stalls.stop();
    if (p.mode === "veh") this.exit(true);
    if (p.mount) this.dismount();
    p.mode = "dead";
    p.deadT = 0;
    p.hp = 0;
    this.talk.line(null, "damn");
    this.ui.big(t);
    audio.play("bad");
    this.ui.missionFail?.();
    setTimeout(() => this.respawn(t), 3600);
  },

  respawn(t) {
    this.places.quit();
    const p = this.p,
      b = t === "BUSTED";
    const HS = b
        ? [
            ["near Chaubiskothi", 432, 700],
            ["in Ratnanagar", 8300, 7376],
          ]
        : [
            ["Bharatpur Hospital", 985, 700],
            ["Ratnanagar Hospital", 7977, 7286],
          ],
      N = HS.sort((A, B) => hyp(A[1] - p.x, A[2] - p.z) - hyp(B[1] - p.x, B[2] - p.z))[0];
    p.x = N[1];
    p.z = N[2];
    if (!this.w.ready(p.x, p.z)) this.w.stream(p.x, p.z, true);
    const q = this.w.nearestRoad(p.x, p.z, 4);
    if (q) {
      p.x = q.x + q.dz * (q.r.w / 2 + 0.8);
      p.z = q.z - q.dx * (q.r.w / 2 + 0.8);
    }
    this.w.push(p, 0.4, this.w.height(p.x, p.z));
    p.y = this.w.surface(p.x, p.z);
    p.hp = 100;
    p.stam = 100;
    p.mode = "foot";
    p.down = p.up = 0;
    p.mesh.userData.rag = p.mesh.userData.hr = null;
    p.mesh.userData.key = undefined;
    p.sp = 0;
    p.heat = 0;
    p.arrest = 0;
    p.kx = p.kz = p.vy = 0;
    p.inv = 2;
    for (const c of this.cops) this.scene.remove(retire(c.m));
    this.cops = [];
    this.calls = [];
    this.kills = 0;
    for (const v of [...this.vehicles]) if (v.drv === "police") this.removeVehicle(v);
    for (const a of this.animals) a.mad = 0;
    const fee = Math.min(p.money, b ? 8000 : 5000);
    this.pay(-fee, b ? "Bail" : "Hospital bill");
    this.ui.stars(0);
    this.ui.big("");
    this.ui.toast(b ? `Released on bail ${N[0]}.` : `Patched up at ${N[0]}.`);
    if (b) p.ammo = 0;
  },
};
