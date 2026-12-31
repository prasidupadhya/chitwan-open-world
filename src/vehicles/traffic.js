// Vehicles in the streets: who drives where, parks, collides or explodes.

import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { detail, retire } from "../people/bodies.js";
import { TOWNSFOLK, makePed, makePerson, makeRider } from "../people/cast.js";
import { driverOf, mayEnter } from "../people/whoIsOut.js";
import { posePerson } from "../people/poses.js";
import { makeVehicle } from "./makeVehicle.js";
import { VEH } from "./vehicleData.js";
import { CHOWK, inField, signal } from "../world/landmarkSites.js";
import { angDiff, clamp, hyp, lerp } from "../world/world.js";

const R = Math.random;

const AT = {},
  GUESTS = ["m_tourist", "f_tourist", "f_active", "m_polo", "f_jacket", "m_jacket"],
  // the back seats of a safari jeep
  BACK = [
    [-0.36, 0.3, -0.75],
    [0.36, 0.3, -0.75],
    [-0.36, 0.42, -1.4],
    [0.36, 0.42, -1.4],
  ];
// how far in front of vehicle v (heading S, C) the round thing o is, 99 if it is not in the way
const ahead = (v, S, C, o, r) => {
    const dx = o.x - v.x,
      dz = o.z - v.z,
      f = dx * S + dz * C,
      l = Math.abs(dx * C - dz * S);
    return f > 0 && f < 4 + v.v * 0.95 + v.s.L / 2 + r && l < v.s.W / 2 + r + 0.25 ? f - v.s.L / 2 - r : 99;
  },
  speedOf = (v) => hyp(v.v, v.b && v.v === v.bv ? v.b.lat : 0),
  touches = (a, o, r) => {
    if (Math.abs((o.y ?? a.y) - a.y) > 1.8) return false;
    const dx = o.x - a.x,
      dz = o.z - a.z,
      S = Math.sin(a.yaw),
      C = Math.cos(a.yaw);
    return Math.abs(dx * S + dz * C) < a.s.L / 2 + r && Math.abs(dx * C - dz * S) < a.s.W / 2 + r;
  };
export const Traffic = {
  roadsNear(rad, maxK = 4) {
    const { p, w } = this;
    if (!this.nr || hyp(this.nrx - p.x, this.nrz - p.z) > 40) {
      this.nrx = p.x;
      this.nrz = p.z;
      this.nr = w.roads.filter((r) => Math.abs(r.mx - p.x) < 300 && Math.abs(r.mz - p.z) < 300);
    }
    return this.nr.filter((r) => r.kind <= maxK && r.len > 12);
  },

  // ---------- vehicles ----------
  addVehicle(k, x, z, yaw, drv, sd = (R() * 1e6) | 0) {
    const s = VEH[k],
      m = makeVehicle(k, sd),
      v = {
        k,
        sd,
        s,
        m,
        x,
        z,
        y: this.w.surface(x, z, 99),
        yaw,
        v: 0,
        vy: 0,
        lat: 0,
        st: 0,
        hp: s.hp,
        drv,
        kx: 0,
        kz: 0,
        spin: 0,
        wa: 0,
        stuck: 0,
        seed: R(),
      };
    if (drv) {
      const who = driverOf(k),
        d = s.two && !who ? makeRider() : who ? makePerson({ who }) : makePed((R() * TOWNSFOLK) | 0);
      if (drv === "police") {
        d.traverse(() => {});
      }
      posePerson(d, s.two ? "ride" : "drive", 0, 0);
      d.position.set(s.seat[0], s.seat[1], s.seat[2]);
      m.add(d);
      v.dm = d;
      if (s.two && drv !== "police" && !s.boat && k !== "bmx" && R() < 0.36) {
        v.pl = makePed((R() * TOWNSFOLK) | 0);
        v.pl.position.set(...s.seat);
        m.add(v.pl);
      }
      if (k === "gypsy") this.seatGuests(v);
    }
    this.scene.add(m);
    this.vehicles.push(v);
    this.placeVehicle(v, 0);
    return v;
  },

  removeVehicle(v) {
    this.scene.remove(retire(v.m));
    const i = this.vehicles.indexOf(v);
    if (i >= 0) this.vehicles.splice(i, 1);
  },

  /** Tourists on the back seats of a safari jeep. */
  seatGuests(v) {
    const n = this.view.q.peds > 15 ? 2 + ((R() * 3) | 0) : 2;
    v.guests = [];
    for (let i = 0; i < n; i++) {
      const o = makePerson({ who: GUESTS[(R() * GUESTS.length) | 0] });
      o.position.set(...BACK[i]);
      posePerson(o, "drive", i, 0, { lap: 1 });
      v.m.add(o);
      v.guests.push(o);
    }
  },

  /** A safari jeep stops where there is something to see, and everybody looks at it. */
  sightsee(v, dt) {
    v.seen = (v.seen ?? 4) - dt;
    if (this.tick % 15 === v.sd % 15 && !(v.wait > 0)) {
      v.sight = null;
      if (v.seen < 0)
        for (const a of this.animals)
          if (a.on && !a.dead && !a.s.tame && !(a.mad > 0) && hyp(a.x - v.x, a.z - v.z) < 38) {
            v.sight = a;
            v.wait = 7 + R() * 6;
            v.seen = v.wait + 25;
            break;
          }
    }
    if (this.dist(v) > 60) return;
    const a = v.sight,
      to = a ? clamp(angDiff(v.yaw, Math.atan2(a.x - v.x, a.z - v.z)), -1.25, 1.25) : 0;
    v.look = lerp(v.look || 0, to, 1 - Math.exp(-dt * 3));
    for (let i = 0; i < v.guests.length; i++) {
      const o = v.guests[i];
      detail(o, this.dist(v) > 22);
      posePerson(o, "drive", 0, 0, { lap: 1, look: v.look + Math.sin(this.t * 0.4 + i * 2) * 0.25 });
    }
  },

  spawnParked() {
    for (const [k, x, z] of [
      ["bike", -466, -900],
      ["safari", -430, -935],
      ["hatch", 372, 1010],
      ["bus", 1175, 2140],
      ["bus", 1195, 2150],
      ["suv", 1000, 690],
      ["tractor", 1180, 330],
      ["scooter", 60, -690],
      ...(this.home ? [["bmx", this.home.at(-3, 25).x, this.home.at(-3, 25).z]] : []),
    ]) {
      const q = this.w.nearestRoad(x, z, 4),
        o = q ? { x: q.x + q.dz * (q.r.w / 2 - 0.6), z: q.z - q.dx * (q.r.w / 2 - 0.6) } : { x, z };
      this.w.push(o, VEH[k].r, this.w.height(o.x, o.z));
      const v = this.addVehicle(k, o.x, o.z, q ? Math.atan2(q.dx, q.dz) : 0, null);
      v.keep = 1;
    }
  },

  circles(v) {
    const n = v.s.L > 6 ? 4 : v.s.L > 3 ? 2 : 1,
      o = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * (v.s.L - v.s.r * 1.9);
      o.push([Math.sin(v.yaw) * t, Math.cos(v.yaw) * t]);
    }
    return o;
  },

  placeVehicle(v, dt) {
    // for vehicles that follow a path: sit on the road, with springs for body movement
    const { w } = this,
      s = v.s,
      S = Math.sin(v.yaw),
      C = Math.cos(v.yaw),
      far = this.dist(v) > 85,
      h = s.L * 0.36;
    let a, b;
    if (far && v.v > 1) {
      const g = w.wheels(v.x, v.z, v.y);
      a = g + (v.gp || 0) * h;
      b = g - (v.gp || 0) * h;
      if ((this.tick + v.sd) % 6 === 0) {
        a = w.wheels(v.x + S * h, v.z + C * h, v.y);
        b = w.wheels(v.x - S * h, v.z - C * h, v.y);
        v.gp = (a - b) / (2 * h);
      }
    } else {
      a = w.wheels(v.x + S * h, v.z + C * h, v.y);
      b = w.wheels(v.x - S * h, v.z - C * h, v.y);
      v.gp = (a - b) / (2 * h);
    }
    const g = (a + b) / 2;
    let gr = 0;
    if (!far) {
      const r = w.wheels(v.x - C * 0.7, v.z + S * 0.7, v.y),
        l = w.wheels(v.x + C * 0.7, v.z - S * 0.7, v.y);
      gr = clamp(Math.atan2(l - r, 1.4), -0.35, 0.35);
    }
    if (dt) this.sway(v, Math.min(dt, 0.034));
    const k = dt ? 1 - Math.exp(-dt * 14) : 1;
    v.y = v.y === undefined || Math.abs(v.y - g) > 0.8 ? g : lerp(v.y, g, k);
    v.gpi = lerp(v.gpi ?? 0, -Math.atan(v.gp || 0), k);
    v.gro = lerp(v.gro ?? 0, gr, k);
    v.pitch = v.gpi + (v.sp || 0);
    v.roll = (s.two ? 0 : v.gro) + (v.sr || 0);
    v.m.position.set(v.x, v.y + 0.02, v.z);
    v.m.rotation.set(v.pitch, v.yaw, v.roll, "YXZ");
    if (s.two && !far) this.riderPose(v, -v.roll, v.ax || 0);
    for (const q of v.m.userData.wheels) {
      q.q.rotation.x += (v.v * dt) / q.R;
      if (q.st) q.h.rotation.y = v.st * 0.5;
    }
  },

  hurtVehicle(v, d, by) {
    if (v.dead) return;
    v.hp -= d;
    if (d > 6) {
      audio.play("crash", clamp(d / 40, 0.15, 1) * this.vol(v));
      this.puff(v.x, v.y + 0.7, v.z, [1, 0.8, 0.4], 5, { v: 5, s: 0.08, L: 0.4 });
    }
    if (v.hp <= 0) {
      v.dead = 1;
      v.fire = 3.2;
      if (this.p.veh === v) this.ui.toast("Your ride is on fire. Get out!");
    }
  },

  explode(x, y, z, who) {
    audio.play("boom", this.vol({ x, z }));
    this.shake = Math.max(this.shake, clamp(1.2 - this.dist({ x, z }) / 60, 0, 1));
    this.puff(x, y + 1, z, [1, 0.6, 0.15], 36, { v: 13, s: 1.3, L: 0.7, g: -1, gr: 2 });
    this.puff(x, y + 1.5, z, [0.12, 0.11, 0.11], 26, { v: 6, s: 1.8, L: 2.4, g: -2.5, gr: 2.5 });
    for (const o of [...this.peds, ...this.cops, ...this.animals]) {
      const d = hyp(o.x - x, o.z - z);
      if (d < 8) this.hurt(o, 130 * (1 - d / 9), x, z, who, 11 - d);
    }
    for (const v of this.vehicles) {
      const d = hyp(v.x - x, v.z - z);
      if (d > 0.1 && d < 8) this.hurtVehicle(v, 90 * (1 - d / 9));
    }
    const d = this.dist({ x, z });
    if (d < 8) this.hurtPlayer(95 * (1 - d / 9), x, z);
  },

  stepVehicle(v, dt) {
    if (v.s.boat) return this.stepBoat(v, dt, this.p.veh === v);
    const { w } = this,
      s = v.s;
    if (v.dead) {
      v.fire -= dt;
      if (v.fire > 0 && R() < 0.7)
        this.puff(v.x, v.y + 1, v.z, R() < 0.5 ? [1, 0.55, 0.1] : [0.15, 0.15, 0.15], 1, {
          v: 1.5,
          s: 0.8,
          L: 1,
          g: -3,
          gr: 2,
        });
      if (v.fire <= 0 && !v.gone) {
        v.gone = 1;
        if (this.p.veh === v) this.exit(true);
        this.explode(v.x, v.y, v.z, v.by);
        v.m.traverse((o) => {
          if (o.isMesh) o.material = new THREE.MeshLambertMaterial({ color: 0x1a1817 });
        });
        if (v.dm) {
          v.m.remove(retire(v.dm));
          v.dm = null;
        }
        for (const o of v.guests || []) v.m.remove(retire(o));
        v.guests = null;
        v.drv = null;
        v.ttl = 25;
      }
    } else if (v.hp < s.hp * 0.35 && R() < 0.15)
      this.puff(v.x, v.y + 1, v.z, [0.3, 0.3, 0.3], 1, { v: 1, s: 0.5, L: 1.2, g: -2, gr: 2 });
    let thr = 0,
      br = 0,
      st = 0,
      hb = 0;
    const me = this.p.veh === v;
    if (v.dead) br = 1;
    else if (me) {
      const i = this.input;
      thr = i.y;
      st = -i.x;
      hb = i.keys.Space ? 1 : 0;
    } else if (v.drv === "police") [thr, st, br] = this.policeDrive(v, dt);
    else if (v.drv && v.panic > 0) {
      v.panic -= dt;
      thr = 1;
      st = Math.sin(this.t * 2 + v.seed * 9) * 0.35;
    } else if (v.path_) {
      this.events.drive(v, dt);
      return;
    } else if (v.drv && v.loose > 0) {
      v.loose -= dt;
      const q = v.b && Math.abs(v.v) < 0.5;
      if (v.loose <= 0) {
        v.loose = 0;
        v.wait = 1.5;
        v.nx = null;
        v.sp = v.sr = v.dp = v.dr = 0;
        if (v.b?.up < 0.5) {
          v.drv = null;
          v.ttl = 25;
        }
      }
      void q;
      if (v.loose) {
        this.drive(v, dt, { br: 0.8, st: 0 });
        return;
      }
      this.traffic(v, dt);
      return;
    } else if (v.drv) {
      this.traffic(v, dt);
      return;
    }
    if (!me && !v.drv && !v.dead && v.idle > 1.2 && v.v === v.bv && v.x === v.bx && v.z === v.bz) return; // parked and still: costs nothing
    this.drive(v, dt, v.down ? { st: 0 } : !me && !v.drv ? { br: 1 } : { thr, st, br: br ? 1 : 0, hb });
    if (me && s.two && v.b.over > 0.85) {
      this.ui.toast("Low side! Too much lean for this surface.");
      this.spill(v, Math.abs(v.v) * 0.7);
      audio.play("scrape", 0.9);
    }
    if (me && v.b.p) {
      v.flip = v.b.up < 0.25 && Math.abs(v.v) < 2 ? (v.flip || 0) + dt : 0;
      if (v.flip > 2.2) {
        v.flip = 0;
        v.b.right();
        v.v = v.bv = 0;
        this.ui.toast("People helped push it back onto its wheels.");
      }
    }
    const wl = w.waterLevel(v.x, v.z),
      sf = w.surface(v.x, v.z, v.y);
    if (sf < wl - 0.9 && v.y < wl - 0.5) {
      this.setSpeed(v, v.v * (1 - 3 * dt));
      if (!v.sunk) {
        v.sunk = 1;
        audio.play("splash", this.vol(v));
        if (me) this.exit(true);
        v.drv = null;
        v.ttl = 20;
      }
    }
  },

  moveInside(o, nx, nz, me) {
    // the hard limit: nobody leaves Chitwan
    const { w } = this,
      z = w.zone(nx, nz);
    const d = w.deckAt(nx, nz),
      on = w.deckAt(o.x, o.z),
      high = o.y > w.height(o.x, o.z) + 1.5;
    if (on && high) {
      const lim = on.D - (o.s?.L ? Math.min(o.s.r * 0.8, on.D * 0.5) : o.s?.r || 0.4);
      if (!d || Math.abs(d.s) > lim) {
        const t = (nx - o.x) * on.dx + (nz - o.z) * on.dz,
          cs = clamp(on.s, -lim, lim) - on.s;
        nx = o.x + on.dx * t - on.dz * cs;
        nz = o.z + on.dz * t + on.dx * cs;
      }
      if (on.r !== w.bridge) {
        o.x = nx;
        o.z = nz;
        return;
      }
      const c = w.checkpoint,
        ah = (nx - c.x) * c.dx + (nz - c.z) * c.dz,
        r = (o.s?.L || 0.8) / 2 + 0.4;
      if (ah > -r) {
        nx -= c.dx * (ah + r);
        nz -= c.dz * (ah + r);
        if (o.v > 6) this.hurtVehicle(o, o.v);
        if (o.v !== undefined) o.v *= 0.2;
        if (me) this.border("gaindakot");
      }
    } else if (z !== "chitwan" && w.zone(o.x, o.z) === "chitwan") {
      if (o.v !== undefined) o.v *= -0.2;
      if (me) this.border(z);
      return;
    }
    o.x = nx;
    o.z = nz;
  },

  border(z) {
    if (this.t - (this.bt || -9) < 5) return;
    this.bt = this.t;
    this.ui.toast(
      z === "gaindakot"
        ? "Gaindakot is Nawalpur district, not Chitwan. The road is closed here."
        : "The game map ends here: Bharatpur city, the national park and the road between them.",
    );
  },

  nextRoad(v) {
    const { w } = this,
      r = w.roads[v.ri],
      n = w.nodes[v.fw ? r.b : r.a],
      max = v.k === "gypsy" ? 5 : 4; // only jeeps take the tracks of the park
    let L = n.e.filter(
      (e) =>
        e[0] !== v.ri &&
        w.roads[e[0]].kind <= max &&
        !(w.roads[e[0]] === w.bridge) &&
        !inField(w.roads[e[0]].mx, w.roads[e[0]].mz) &&
        mayEnter(w, w.roads[e[0]], v.k, this.time),
    );
    if (!L.length)
      L = n.e.filter((e) => {
        const q = w.roads[e[0]];
        // no other way: into the forest only back along the road it came on
        return q.kind <= max && q !== w.bridge && (e[0] === v.ri || mayEnter(w, q, v.k, this.time));
      });
    if (!L.length) return false;
    const big = v.s.L > 6,
      c = w.along(r, r.len, v.fw),
      W = L.map((e) => {
        const q = w.along(w.roads[e[0]], 0, e[1]),
          k = w.roads[e[0]].kind,
          dt = c.dx * q.dx + c.dz * q.dz;
        return (big ? [9, 6, 3, 0.05, 0.01] : [6, 5, 4, 1.4, 0.3, 4])[k] * (dt > 0.7 ? 3 : dt < -0.6 ? 0.05 : 1);
      });
    let s = R() * W.reduce((a, b) => a + b, 0),
      i = 0;
    while ((s -= W[i]) > 0 && i < W.length - 1) i++;
    v.ri = L[i][0];
    v.fw = L[i][1];
    v.d = 0;
    return true;
  },

  traffic(v, dt) {
    const { w, p } = this;
    if (!w.roads[v.ri]) {
      const q = w.nearestRoad(v.x, v.z, 4, 2);
      if (!q) {
        v.drv = null;
        v.ttl = 20;
        return;
      }
      v.ri = q.r.i;
      v.fw = q.dx * Math.sin(v.yaw) + q.dz * Math.cos(v.yaw) > 0 ? 1 : 0;
      let b = 1e9;
      for (let d = 0; d < q.r.len; d += 3) {
        const a = w.along(q.r, d, v.fw, AT),
          e = hyp(a.x - v.x, a.z - v.z);
        if (e < b) {
          b = e;
          v.d = d;
        }
      }
    }
    const r = w.roads[v.ri];
    const S = Math.sin(v.yaw),
      C = Math.cos(v.yaw);
    let gap = 99,
      who;
    for (const o of this.vehicles)
      if (o !== v && Math.abs(o.x - v.x) + Math.abs(o.z - v.z) < 34) {
        const f = ahead(v, S, C, o, o.s.L * 0.35);
        if (f < gap) {
          gap = f;
          who = o;
        }
      }
    for (const o of this.peds)
      if (!o.dead && Math.abs(o.x - v.x) + Math.abs(o.z - v.z) < 24) gap = Math.min(gap, ahead(v, S, C, o, 0.4));
    for (const o of this.animals)
      if (o.on && Math.abs(o.x - v.x) + Math.abs(o.z - v.z) < 28)
        gap = Math.min(gap, ahead(v, S, C, o, o.s.r) - (o.s.mass > 0.9 && !o.s.tame ? 6 : 0)); // nobody drives up to a rhino
    if (p.mode !== "veh") {
      const f = ahead(v, S, C, p, 0.5);
      if (f < gap) {
        gap = f;
        who = p;
      }
    }
    {
      const dx = CHOWK.x - v.x,
        dz = CHOWK.z - v.z,
        D = hyp(dx, dz),
        L = D - 28 - v.s.L / 2;
      if (
        D < 95 &&
        L > -2 &&
        (dx * S + dz * C) / D > 0.6 &&
        signal(Math.abs(dx) > Math.abs(dz) ? 1 : 0) &&
        L < 4 + (v.v * v.v) / 5 + 12 &&
        L < gap
      ) {
        gap = Math.max(0.2, L);
        who = null;
        v.stuck = 0;
      }
    } // red or amber at Chaubiskothi: stop at the line
    const lead =
      who && who.v !== undefined && who !== p ? Math.max(0, who.v * Math.cos(angDiff(v.yaw, who.yaw ?? v.yaw))) : 0;
    if (v.v < 0.3 && !(v.wait > 0)) {
      v.stuck += dt;
      if (v.stuck > 1.6 && who && R() < dt * 0.5) audio.play(v.k === "bus" ? "bushorn" : "horn", this.vol(v) * 0.7);
      if (v.stuck > 9 && this.dist(v) > 45) v.kill = 1;
    } else v.stuck = 0;
    if (v.guests) this.sightsee(v, dt);
    this.follow(v, dt, r, Math.max(gap, 0.2), lead);
    if (v.d >= r.len) {
      const ex = v.d - r.len,
        n = this.peekRoad(v);
      v.nx = null;
      if (n) {
        v.ri = n[0];
        v.fw = n[1];
        v.d = 0;
      } else {
        v.fw = v.fw ? 0 : 1;
        if (r.one) v.kill = 1;
        v.d = 0;
      }
      v.d += ex;
    }
    this.placeVehicle(v, dt);
  },

  collide(dt) {
    // vehicles against vehicles, people, animals
    const V = this.vehicles,
      me = this.p;
    for (let i = 0; i < V.length; i++) {
      const a = V[i];
      for (let j = i + 1; j < V.length; j++) {
        const b = V[j];
        if (hyp(a.x - b.x, a.z - b.z) > (a.s.L + b.s.L) / 2 + 0.6 || Math.abs(a.y - b.y) > 2.5) continue;
        this.strike2(a, b);
      }
      const sp = speedOf(a);
      if (sp < 2.2) continue;
      this.runInto(a, sp, this.peds);
      this.runInto(a, sp, this.cops);
      for (const o of this.animals)
        if (o.on && !o.dead && !o.hitT && me.mount !== o && touches(a, o, o.s.r * 0.7)) {
          o.hitT = 0.7;
          this.hurt(o, sp * 5, a.x, a.z, me.veh === a ? "player" : "npc", sp / (1 + o.s.mass * 2));
          const k = clamp(o.s.mass / a.s.m, 0.05, 1);
          this.setSpeed2(a, 1 - k * 0.8);
          this.hurtVehicle(a, sp * k * 2.2);
          if (me.veh === a) this.shake = 0.3;
        }
      if (me.mode !== "veh" && a !== me.veh && !(me.inv > 0) && touches(a, me.mount || me, 0.3)) {
        me.inv = 0.8;
        if (!me.mount) this.hurtPlayer(sp * 3.2, a.x, a.z, sp);
      }
    }
  },

  runInto(a, sp, people) {
    for (let i = 0; i < people.length; i++) {
      const o = people[i];
      if (o.dead || o.hitT || !touches(a, o, 0.25)) continue;
      o.hitT = 0.6;
      this.how = "car";
      this.hurt(o, sp * 8.5, a.x, a.z, this.p.veh === a ? "player" : "npc", sp);
      this.setSpeed2(a, 0.97);
    }
  },

  setSpeed2(v, k) {
    if (v.b && v.v === v.bv) {
      if (v.b.p) {
        v.b.v[0] *= k;
        v.b.v[2] *= k;
      }
      v.b.vf *= k;
      v.v = v.bv = v.b.vf;
    } else v.v *= k;
  },

  // ---------- on foot, riding, getting in and out ----------
  pushCars(o, r) {
    // a car that stands (or rolls) is as solid as a wall for whoever walks into it
    for (const v of this.vehicles) {
      const X = o.x - v.x,
        Z = o.z - v.z;
      if (
        X * X + Z * Z > 64 ||
        v === o.veh ||
        v.sunk ||
        v.s.boat ||
        Math.abs(v.v) > 2.5 ||
        Math.abs((o.y || 0) - v.y) > 1.3
      )
        continue;
      const S = Math.sin(v.yaw),
        C = Math.cos(v.yaw),
        L = v.s.L / 2 + r,
        W = (v.s.two ? 0.2 : v.s.W / 2) + r,
        a = X * S + Z * C,
        b = X * C - Z * S;
      if (Math.abs(a) > L || Math.abs(b) > W) continue;
      const p = L - Math.abs(a),
        q = W - Math.abs(b);
      if (p < q) {
        const s = a < 0 ? -p : p;
        o.x += S * s;
        o.z += C * s;
      } else {
        const s = b < 0 ? -q : q;
        o.x += C * s;
        o.z -= S * s;
      }
    }
  },
};
