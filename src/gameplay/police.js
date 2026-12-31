// Stars, witnesses and the police on foot and on wheels.

import { audio } from "../audio/audio.js";
import { pistol } from "./weapons.js";
import { retire } from "../people/bodies.js";
import { makeCop } from "../people/cast.js";
import { angDiff, clamp, hyp } from "../world/world.js";

export const Police = {
  stars() {
    const h = this.p.heat;
    return h <= 0 ? 0 : clamp(Math.ceil(h), 1, 5);
  },

  // Stars come only from what police see, or what a bystander phones in. A slap or taking a bike is nobody's emergency.
  wanted(n) {
    if (this.p.heat < n) this.crime(n - this.p.heat);
    else this.p.seen = 0;
  },

  copSees(rad = 32) {
    return (
      this.cops.some((c) => !c.dead && !(c.sleep > 0) && this.dist(c) < rad) ||
      this.vehicles.some((v) => v.drv === "police" && this.dist(v) < rad)
    );
  },

  offence(n, victim, phoned = true) {
    if (this.stars() >= n) {
      if (this.copSees()) this.p.seen = 0;
      return;
    }
    if (this.copSees()) return this.wanted(n);
    if (!phoned) return;
    const o = this.peds.find((q) => q !== victim && !q.dead && !(q.sleep > 0) && this.dist(q) < 26);
    if (o && !this.calls.some((c) => c.n >= n)) this.calls.push({ t: 6, n, o });
  },

  crime(h, o) {
    const was = this.stars();
    this.p.heat = Math.min(5, this.p.heat + h);
    this.p.seen = 0;
    if (this.stars() > was) {
      this.ui.stars(this.stars());
      if (!was) this.ui.toast("Nepal Police are after you. Lose them to clear your stars.");
    }
  },

  policeDrive(v, dt) {
    const { p, w } = this,
      d = this.dist(v),
      g = d < 70 ? p : this.lk,
      D = hyp(g.x - v.x, g.z - v.z);
    if (!this.stars()) {
      v.ttl ??= 10;
      return [0.25, 0, 0];
    }
    if (d < 70) p.seen = 0;
    if (v.pgD === undefined || D < v.pgD - 4 || D > v.pgD + 60) {
      v.pgD = D;
      v.pgT = this.t;
    } else if (this.t - v.pgT > 7 && D > 14) {
      v.jam = 4;
      v.pgT = this.t;
      if (d < 160 && Math.abs(v.v) >= 2.5) return [0, 0, 1];
    }
    if (d > 160 && v.jam > 3.5) {
      v.ttl = 0;
      return [0, 0, 1];
    }
    if ((d < 15 || (d < 160 && v.jam > 2.2)) && (p.mode !== "veh" || p.sp < 3) && !v.empty) {
      if (Math.abs(v.v) < 2.5) {
        v.empty = 1;
        for (const s of [-1, 1]) {
          const o = {
            x: v.x + Math.cos(v.yaw) * s * 1.8,
            z: v.z - Math.sin(v.yaw) * s * 1.8,
            hp: 90,
            cop: 1,
            m: makeCop(),
            yaw: v.yaw,
            walk: 0,
            kx: 0,
            kz: 0,
          };
          w.push(o, 0.4, v.y);
          o.y = w.surface(o.x, o.z, v.y + 1);
          o.gun = pistol();
          this.palm(o.gun, o.m.userData.B);
          o.gun.visible = false;
          o.m.userData.B.fR.add(o.gun);
          this.scene.add(o.m);
          this.cops.push(o);
        }
        v.drv = null;
        v.ttl = 40;
        if (v.dm) {
          v.m.remove(retire(v.dm));
          v.dm = null;
        }
      }
      return [0, 0, 1];
    }
    v.rt = (v.rt || 0) - dt;
    if (v.rt <= 0) {
      v.rt = 1.6;
      v.path = D > 45 ? w.route(v.x, v.z, g.x, g.z) : null;
      v.pi = 0;
    }
    if (d > 70 && D < 14) return [0, 0, 1];
    let tx = g.x,
      tz = g.z;
    if (v.path) {
      const P = v.path;
      let bi = v.pi,
        bd = 1e9;
      for (let i = v.pi; i < Math.min(P.length, v.pi + 60); i += 2) {
        const e = hyp(P[i] - v.x, P[i + 1] - v.z);
        if (e < bd) {
          bd = e;
          bi = i;
        }
      }
      v.pi = bi;
      let i = bi,
        L = 0;
      while (i < P.length - 2 && L < 9 + v.v * 0.55) {
        L += hyp(P[i + 2] - P[i], P[i + 3] - P[i + 1]);
        i += 2;
      }
      tx = P[i];
      tz = P[i + 1];
    }
    const y = angDiff(v.yaw, Math.atan2(tx - v.x, tz - v.z));
    v.rev = v.rev > 0 ? v.rev - dt : 0;
    if (Math.abs(v.v) < 1 && this.t - (v.born || 0) > 2) {
      v.stuck += dt;
      v.jam = (v.jam || 0) + dt;
      if (v.stuck > 1.2) {
        v.stuck = 0;
        v.rev = 1.1;
      }
    } else {
      v.stuck = 0;
      if (!(v.rev > 0)) v.jam = Math.max(0, (v.jam || 0) - dt * 0.4);
    }
    if (v.rev) return [-1, clamp(-y, -1, 1), 0];
    const lim = (17 + this.stars() * 2.6) * (Math.abs(y) > 0.6 ? 0.45 : 1);
    return [v.v < lim ? 1 : -0.4, clamp(y * 2.2, -1, 1), 0];
  },

  stepPolice(dt) {
    const p = this.p;
    if (p.seen < 0.5 || !this.lk) this.lk = { x: p.x, z: p.z };
    const s = this.stars(),
      V = this.vehicles.filter((v) => v.drv === "police");
    let sv = 0;
    for (const v of this.vehicles)
      if (v.m.userData.siren) {
        const on = v.drv === "police" && s > 0,
          k = Math.sin(this.t * 14) > 0;
        v.m.userData.siren[0].material.color.setHex(on && k ? 0xff3030 : 0x400808);
        v.m.userData.siren[1].material.color.setHex(on && !k ? 0x4080ff : 0x081040);
        if (on) sv = Math.max(sv, this.vol(v));
      }
    audio.siren(sv);
    this.kills = Math.max(0, this.kills - dt / 45);
    for (const c of [...this.calls]) {
      if ((c.t -= dt) > 0 && !c.o.dead) continue;
      this.calls.splice(this.calls.indexOf(c), 1);
      if (!c.o.dead) this.wanted(c.n);
    }
    if (s) {
      const still = hyp(p.x - this.lk.x, p.z - this.lk.z) < 30 && this.t - (this.lkT || 0) < 70;
      if (p.seen < 0.5) this.lkT = this.t;
      if (!(still && p.seen > 10)) p.seen += dt;
      if (p.seen > 14) {
        p.heat -= dt * 0.28;
        if (p.heat <= 0) {
          p.heat = 0;
          this.ui.toast("You lost them.");
        }
        if (this.stars() !== s) this.ui.stars(this.stars());
      }
      this.pt = (this.pt || 0) - dt;
      if (
        V.length + (this.cops.filter((c) => !c.dead && !(c.sleep > 0)).length >> 1) < Math.min(s, 4) &&
        p.seen < 12 &&
        this.pt <= 0
      ) {
        this.pt = 3.5;
        const q = this.spot(70, 160, 3);
        if (q) {
          const v = this.addVehicle("police", q.q.x, q.q.z, Math.atan2(q.q.dx, q.q.dz), "police");
          v.born = this.t;
        }
      }
    }
  },
};
