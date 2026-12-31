// Aiming, hitting, falling down.

import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { GUN } from "./ballistics.js";
import { BLEEDS_AT, BLEEDS_FOR, COLLAPSES_AT, bladeDamage, fistDamage, punched } from "./blows.js";
import { getUp, ragStep, ragdoll, rise } from "../people/falling.js";
import { gait, hitReact } from "../people/motion.js";
import { posePerson } from "../people/poses.js";
import { strikeOf } from "../people/strikes.js";
import { angDiff, clamp, hyp } from "../world/world.js";

const R = Math.random,
  FALLING = 6; // bodies in the air or rolling at the same time

export const Fighting = {
  target() {
    // the point in the world under the crosshair, worked out once a frame
    if (this.tgT === this.t) return this.tg;
    const c = this.view.cam,
      p = this.p,
      d = c.getWorldDirection((this.tgD ||= new THREE.Vector3())),
      o = c.position,
      near = hyp(o.x - p.x, o.z - p.z) + 0.8;
    let T = 70;
    for (let t = near; t < 70; t += t < 12 ? 0.5 : 1.2)
      if (this.w.solidAt(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)) {
        T = t;
        break;
      }
    this.mark = 0;
    for (const L of [this.peds, this.cops, this.animals])
      for (const e of L) {
        if (e.dead || e === p.mount || (e.s && !e.on)) continue;
        const l = d.x * d.x + d.z * d.z || 1e-6,
          t = ((e.x - o.x) * d.x + (e.z - o.z) * d.z) / l;
        if (t < near || t > T) continue;
        const h = e.s ? (e.s.seat || 0.6) + 0.5 : 1.85,
          y = o.y + d.y * t - e.y;
        if (y > -0.1 && y < h && hyp(o.x + d.x * t - e.x, o.z + d.z * t - e.z) < (e.s ? e.s.r + 0.2 : 0.36)) {
          T = t;
          this.mark = 1;
        }
      }
    this.tgT = this.t;
    return (this.tg = [o.x + d.x * T, o.y + d.y * T, o.z + d.z * T]);
  },

  sight(m, gun, T) {
    // turns the gun in the hand so the barrel points exactly at T
    const a = (this.sA ||= new THREE.Vector3()),
      M4 = (this.sM ||= new THREE.Matrix4()),
      q = (this.sQ ||= new THREE.Quaternion()),
      u = (this.sU ||= new THREE.Vector3(0, 1, 0)),
      b = (this.sB ||= new THREE.Vector3());
    gun.parent.updateWorldMatrix(true, false);
    gun.getWorldPosition(a);
    b.set(...T);
    if (a.distanceTo(b) < 1) return;
    M4.lookAt(b, a, u);
    q.setFromRotationMatrix(M4);
    gun.quaternion.copy(gun.parent.getWorldQuaternion((this.sR ||= new THREE.Quaternion())).invert()).multiply(q);
    if (gun.userData.kick !== 0 && m === this.p.mesh) gun.rotateX(-(this.p.kick || 0) * 0.13);
  },

  strike() {
    // the moment of contact
    const p = this.p;
    const F = [Math.sin(p.yaw), Math.cos(p.yaw)];
    let b = null,
      bd = 2.3;
    for (const o of [...this.peds, ...this.cops, ...this.animals]) {
      if (o.dead || (o.s && !o.on)) continue;
      const dx = o.x - p.x,
        dz = o.z - p.z,
        d = hyp(dx, dz) - (o.s?.r || 0) - (o.cut > 0 ? 0.8 : 0); // rather the one who is wounded already
      if (d < bd && (d < 0.9 || (dx * F[0] + dz * F[1]) / hyp(dx, dz) > 0.4)) {
        bd = d;
        b = o;
      }
    }
    this.how = p.atk.k;
    if (b) {
      const bl = p.atk.k === "blade",
        F = strikeOf(p.atk);
      this.hitY = F.h;
      this.floor = F.f || p.atk.n % 5 === 3;
      const d = b.s ? (bl ? 62 : F.f ? 24 : 17) : bl ? bladeDamage() : fistDamage(F.f);
      this.hurt(b, d, p.x, p.z, "player", bl ? 1.6 : F.f ? 4.2 : 2.6);
      p.atk.stop = bl ? 0.07 : 0.05;
      this.addShake(bl ? 0.1 : 0.08);
    }
  },

  attack() {
    const p = this.p;
    if (p.cd > 0 || p.down || p.up || p.mode === "dead" || p.mode === "veh") return;
    this.endDraw();
    const a = p.mount;
    if (a && p.weapon < 2) {
      p.cd = 0.8;
      p.sw = 1;
      a.atk = 0.45;
      const F = [Math.sin(a.yaw), Math.cos(a.yaw)];
      audio.play(a.k, 1);
      for (const o of [...this.peds, ...this.cops, ...this.animals, ...this.vehicles]) {
        if (o === a || o.dead) continue;
        const dx = o.x - a.x,
          dz = o.z - a.z,
          d = hyp(dx, dz);
        if (d < a.s.r + 2.6 + (o.s?.L || 0) * 0.3 && dx * F[0] + dz * F[1] > 0) this.maul(a, o);
      }
      return;
    }
    if (p.weapon < 2) {
      p.combo = this.t - (p.lastAtk || -9) < 1.4 ? (p.combo || 0) + 1 : 0;
      p.lastAtk = this.t;
      p.atk = { k: p.weapon ? "blade" : "fist", n: p.combo, u: 0 };
      p.atk.T = strikeOf(p.atk).T;
      p.cd = p.atk.T * 0.8;
      p.fight = 3;
      p.atk.o = [...this.peds, ...this.cops, ...this.animals]
        .filter((o) => !o.dead && !(o.sleep > 0) && (!o.s || o.on) && this.dist(o) - (o.s?.r || 0) < 2.7)
        .sort((a, b) => this.dist(a) - this.dist(b))[0];
      return;
    }
    const dart = p.weapon === 2,
      r4 = p.weapon === 4;
    if (dart ? p.darts < 1 : r4 ? !(p.rounds > 0) : p.ammo < 1) {
      this.ui.toast(
        dart
          ? "Out of darts. The clinic at Bharatpur Hospital refills them."
          : r4
            ? "Out of rounds. The rangers give you more with every convoy job."
            : "Out of bullets.",
      );
      p.cd = 0.5;
      return;
    }
    if (dart) p.darts--;
    else if (r4) p.rounds--;
    else p.ammo--;
    p.cd = GUN[p.weapon].cd;
    p.aim = Math.max(p.aim, 1.4);
    p.kick = 1;
    audio.play(dart ? "dart" : "gun");
    {
      const g = dart ? this.rifleM : r4 ? this.r4M : this.gunM,
        T = this.target();
      p.yaw = Math.atan2(T[0] - p.x, T[2] - p.z);
      p.mesh.rotation.y = p.yaw;
      g.visible = true;
      this.sight(p.mesh, g, T);
      const m = g.localToWorld(new THREE.Vector3(0, 0.04, g.userData.muzzle));
      if (!dart) {
        this.puff(m.x, m.y, m.z, [1, 0.82, 0.45], 5, { v: 2.2, s: 0.14, L: 0.06 });
        this.puff(m.x, m.y, m.z, [0.6, 0.6, 0.6], 3, { v: 0.6, s: 0.1, L: 0.5, g: -0.4 });
        this.puff(p.x - Math.cos(p.yaw) * 0.3, p.y + 1.45, p.z + Math.sin(p.yaw) * 0.3, [0.85, 0.65, 0.25], 1, {
          v: 2.4,
          s: 0.035,
          L: 0.7,
          g: 9,
        });
      }
    }
    if (!dart) {
      this.addShake(0.12);
      if (!this.licence) this.offence(1);
      for (const q of this.peds) if (this.dist(q) < (r4 ? 70 : 40) && !q.foe) q.fear = 8;
      this.startle(r4 ? 190 : 130);
    }
    this.fire();
  },

  kick(v, x, z) {
    if (v.drv && v.drv !== "police" && this.p.veh !== v) v.loose = 2.6;
    v.idle = 0;
    const b = this.body(v);
    if (b.p) {
      b.v[0] += x;
      b.v[2] += z;
      b.v[1] += Math.min(2.4, hyp(x, z) * 0.16);
      b.w[1] += (R() - 0.5) * hyp(x, z) * 0.3;
      b.w[2] += (R() - 0.5) * hyp(x, z) * 0.12;
      b.vf = b.v[0] * b.Z[0] + b.v[1] * b.Z[1] + b.v[2] * b.Z[2];
    } else {
      const S = Math.sin(b.ψ),
        C = Math.cos(b.ψ);
      b.vf += x * S + z * C;
      b.vs += x * C - z * S;
    }
    v.v = v.bv = b.vf;
  },

  roll(o, dt) {
    // one step of a falling body. true once it lies still
    const { w } = this,
      { rag } = o.m.userData,
      lies = ragStep(o.m, (x, z, y) => w.surface(x, z, y, 0.4), dt) || rag.t >= 5;
    if (!o.landed && rag.p[0].y < o.m.position.y + 0.22) {
      o.landed = 1;
      audio.play("body", this.vol(o));
    }
    if (!lies) {
      const q = { x: o.m.position.x, z: o.m.position.z },
        px = q.x,
        pz = q.z;
      if (w.push(q, 0.22, o.m.position.y + 0.3))
        for (const L of [rag.p, rag.q])
          for (const a of L) {
            a.x += q.x - px;
            a.z += q.z - pz;
          }
      o.x = q.x;
      o.z = q.z;
      o.y = o.m.position.y;
    }
    return lies;
  },

  topple(o, ...push) {
    // too many bodies falling at once: those that fell first come to rest now
    const L = [...this.peds, ...this.cops]
      .filter((q) => q !== o && q.m.userData.rag?.still < 0.5 && q.m.userData.rag.t < 5)
      .sort((a, b) => b.m.userData.rag.t - a.m.userData.rag.t);
    for (const q of L.slice(0, Math.max(0, L.length - FALLING + 1))) {
      for (let i = 0; i < 60 && !this.roll(q, 1 / 30); i++);
      q.m.userData.rag.still = 1;
    }
    o.lies = 0;
    o.landed = 0;
    o.m.still = false; // out of sight its bones were left behind
    ragdoll(o.m, ...push);
  },

  perish(o) {
    // for good: nothing may make this person stand, walk or talk again
    o.dead = 1;
    o.ttl = 35;
    o.hp = o.dying = 0;
    o.sleep = o.up = o.stun = o.moan = o.foe = o.talk = o.speak = o.fear = 0;
    o.post = null;
    o.meal?.end(1);
    o.meal = null;
    audio.stopSpeech(o.m);
  },

  fallen(o, dt) {
    // a body that is down, or getting up again. true while it is busy
    const u = o.m.userData,
      w = this.w;
    if (o.dead || o.sleep > 0) {
      if (o.ttl !== undefined) o.ttl -= dt;
      if (o.lies) return true;
      if ((o.dead || o.dying) && o.cut && u.rag?.t > 0.9) {
        // the blood runs out where the chest lies
        const c = u.rag.p[1];
        this.pool(c.x, o.y + 0.3, c.z, 1.5 + R() * 0.5);
        o.cut = 0;
      }
      if (!o.dead) {
        o.sleep = o.dying ? 99 : o.sleep - dt;
        if (o.dying && (o.dying -= dt) <= 0) this.killed(o, "player");
      }
      if (!u.rag) this.topple(o, o.kx, 0.3, o.kz, { y: 1.2, x: (R() - 0.5) * 2, z: (R() - 0.5) * 2 });
      if (this.roll(o, dt) && o.dead) {
        // from here on this body costs nothing: see rest()
        o.lies = 1;
        o.m.still = false;
        o.m.updateMatrixWorld(true);
      }
      o.kx = o.kz = 0;
      if (!o.dead && o.sleep <= 0) {
        o.yaw = getUp(o.m);
        o.up = 1;
        o.v = 0;
        o.landed = 0;
        if (!o.cop && !o.foe) o.fear = Math.max(o.fear || 0, 10);
      }
      return true;
    }
    if (o.up) {
      o.m.position.set(o.x, (o.y = w.surface(o.x, o.z, o.y + 0.3)), o.z);
      o.m.rotation.set(0, o.yaw, 0);
      if (rise(o.m, dt)) {
        o.up = 0;
        if (o.blows && !o.cop && !o.foe) {
          // back on their feet: first they tell you what they think of it
          o.moan = 2.6;
          o.shoutT = this.talk.shT = -9; // nobody else shouts over them
          this.talk.shout(o, R() < 0.6 ? "ow" : "no1");
        }
      }
      return true;
    }
    if (o.cut > 0) {
      // a wounded person leaves a trail
      const was = o.cut;
      o.cut = Math.max(0, was - dt);
      if (Math.floor(was / 0.8) !== Math.floor(o.cut / 0.8)) this.stain(o.x, o.y + 0.3, o.z, 0.12 + R() * 0.16);
    }
    if (o.stun > 0) {
      o.stun -= dt;
      const v = hyp(o.kx, o.kz),
        back = -(o.kx * Math.sin(o.yaw) + o.kz * Math.cos(o.yaw));
      o.kx *= 1 - 5 * dt;
      o.kz *= 1 - 5 * dt;
      o.x += o.kx * dt;
      o.z += o.kz * dt;
      w.push(o, 0.3, o.y + 0.3);
      o.y = w.surface(o.x, o.z, o.y);
      o.walk += gait(v) * dt * 1.3;
      o.m.position.set(o.x, o.y, o.z);
      posePerson(o.m, v > 0.3 ? "walk" : "idle", v > 0.3 ? o.walk : this.t, back > 0 ? -v : v, { crouch: 0.25 });
      return true;
    }
    if (o.moan > 0) {
      o.moan -= dt;
      o.yaw += angDiff(o.yaw, Math.atan2(this.p.x - o.x, this.p.z - o.z)) * Math.min(1, dt * 5);
      o.m.rotation.y = o.yaw;
      posePerson(o.m, "idle", this.t, 0, { talk: this.t });
      return true;
    }
    return false;
  },

  // ---------- damage ----------
  hurt(o, d, x, z, by, push = 3) {
    // people and animals
    if (o.dead) return;
    if (o.thief && by === "player") {
      o.caught = 1;
      d = Math.min(d, 8);
    }
    o.hp = o.hp - d < 1 ? 0 : o.hp - d; // less than one point left is death, not a last breath
    const dx = o.x - x,
      dz = o.z - z,
      l = hyp(dx, dz) || 1,
      hy = this.hitY || 1.35,
      dies = !o.hp,
      down = o.sleep > 0,
      slap = this.how === "fist" && by === "player",
      fist = slap && !o.s ? punched(o) : null,
      collapses = this.how === "blade" && !o.s && !o.thief && !dies && o.hp <= COLLAPSES_AT;
    this.hitY = 0;
    o.kx = (dx / l) * push;
    o.kz = (dz / l) * push;
    if (!o.s && (dies || !down)) {
      const S = Math.sin(o.yaw),
        C = Math.cos(o.yaw),
        strong = push > 4.5,
        falls = collapses || (this.how === "fist" && !dies && (strong || fist?.out || (this.floor && R() < 0.7)));
      hitReact(o.m, (dx * C - dz * S) / l, (dx * S + dz * C) / l, clamp(push * 2.2, 3, 9), hy > 1.3);
      o.stun = this.how === "blade" ? 1.1 : 0.35 + push * 0.06; // a cut stops people where they are
      if (dies || falls) {
        const car = this.how === "car",
          f = car ? push * 0.72 : push * 0.5;
        this.topple(o, (dx / l) * f, car ? push * 0.2 : 0.6, (dz / l) * f, {
          y: down ? 0.3 : car ? 0.55 : hy,
          x: (dx / l) * push * (car ? 0.35 : 1.5),
          z: (dz / l) * push * (car ? 0.35 : 1.5),
        });
        o.up = 0;
        if (!dies) o.sleep = Math.max(o.sleep || 0, 2.2 + push * 0.15);
      }
    }
    if (fist?.out && !dies) o.sleep = Math.max(o.sleep || 0, o.foe ? 90 : 14); // also somebody who was on the ground already
    if (collapses) {
      o.dying ||= BLEEDS_FOR;
      o.sleep = 99;
    }
    this.floor = 0;
    {
      const y = o.y + (down ? 0.3 : o.s ? Math.min(hy, o.s.seat || 0.6) : hy),
        X = dx / l,
        Z = dz / l,
        deep = this.how === "blade" || this.how === "gun" || (this.how === "car" && d >= 30);
      if (slap || this.how === "blade")
        this.puff(o.x - X * 0.2, y, o.z - Z * 0.2, [0.9, 0.84, 0.74], 5, {
          v: 1.4,
          s: 0.045,
          L: 0.22,
          g: 5,
          dx: X * 2.5,
          dz: Z * 2.5,
        });
      if (!slap) this.bleed(o.x, y, o.z, X, Z, deep, o.y + 0.3);
      else if (fist?.bleeds) {
        this.bleed(o.x, o.y + (down ? 0.3 : 1.55), o.z, X, Z, false, o.y + 0.3);
        if (o.blows === BLEEDS_AT || o.blows === BLEEDS_AT + 3) this.nose(o);
      }
      if (deep && !o.s) {
        o.cut = 40;
        if (this.how === "blade") this.mark(o, y, X, Z, 0.34, 0.16);
        else if (this.how === "gun") {
          this.mark(o, y, X, Z, 0.2, 0.26);
          this.mark(o, y, -X, -Z, 0.26, 0.32); // where the bullet came out
        }
      }
    }
    {
      const v = this.vol(o);
      if (this.how === "blade") {
        audio.play("slice", v, o);
        audio.play("punch", v * 0.5, o);
      } else if (this.how === "fist" && by === "player" && this.p.atk?.n % 5 === 0) audio.play("slapped", v, o);
      else if (this.how === "gun") {
        audio.play("thud", v * 0.85, o);
        audio.play("body", v * 0.45, o);
      } else if (this.how === "car") {
        audio.play("thud", v, o);
        audio.play("body", v, o);
      } else audio.play("punch", v, o);
    }
    if (o.s) {
      if (by === "player" && !o.s.tame) o.mad = 14;
      else if (by === "player" && o.s.tame) ((o.mad = o.k === "elephant" ? 12 : 0), (o.fear = 6));
    } else {
      if (by === "player") {
        if (o.cop) this.wanted(slap ? 1 : 2);
        else {
          o.fear = slap ? 5 : 14;
          if (!slap) {
            this.offence(1, o, this.how !== "car");
            for (const q of this.peds) if (q !== o && hyp(q.x - o.x, q.z - o.z) < 24) q.fear = 8;
          }
        }
      }
      if (R() < 0.5) audio.play(dies || R() < 0.6 ? "gasp" : "scream", this.vol(o));
    }
    if (dies) this.killed(o, by);
  },

  killed(o, by) {
    if (o.s) {
      o.dead = 1;
      o.ttl = 14;
    } else this.perish(o);
    if (by === "player") {
      if (o.s) {
        this.onKill?.(o);
        if (["tiger", "rhino", "elephant", "wildeleph", "leopard", "gharial", "bear", "gaur"].includes(o.k)) {
          this.wanted(2);
          this.pay(-50000, "Wildlife fine");
          this.ui.toast("Killing protected wildlife: heavy fine, and the police are coming.");
        }
      } else {
        if (o.cop) this.wanted(3);
        else if (this.how === "fist") this.offence(1, o, false);
        else {
          this.kills = Math.floor(this.kills + 1);
          this.offence(this.kills > 7 ? 4 : this.kills > 4 ? 3 : this.kills > 1 ? 2 : 1, o);
        }
        this.drop(o.x, o.z, o.cop ? "gun" : "cash");
      }
    }
  },

  drop(x, z, k) {
    const m = new THREE.Mesh(
      k === "gun"
        ? new THREE.BoxGeometry(0.1, 0.2, 0.4)
        : k === "health"
          ? new THREE.BoxGeometry(0.4, 0.4, 0.4)
          : new THREE.BoxGeometry(0.32, 0.05, 0.18),
      new THREE.MeshBasicMaterial({ color: k === "gun" ? 0x222222 : k === "health" ? 0xe33a3a : 0x4fae5b }),
    );
    m.position.set(x, this.w.surface(x, z, 99) + 0.5, z);
    this.scene.add(m);
    this.drops.push({ x, z, k, m, t: 30 });
  },
};
