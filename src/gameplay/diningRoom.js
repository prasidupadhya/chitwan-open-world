// Eating in: the room, your seat, the waiter, your guest and the plates.

import * as THREE from "three";
import { COLD } from "./dishes.js";
import { EX, FOOD, rs, tileT } from "./interiors.js";
import { menuOf } from "./restaurantMenus.js";
import { counter } from "../models/kitchenCounters.js";
import { PLATES, PM } from "../models/plates.js";
import { makePed, makePerson } from "../people/cast.js";
import { Meal } from "../people/eating.js";
import { L as TALKL } from "../people/lines.js";
import { gait } from "../people/motion.js";
import { posePerson } from "../people/poses.js";
import { Kit, ball, box, cyl } from "../vehicles/carBodies.js";
import { M } from "../world/home.js";
import { cv } from "../world/homeTextures.js";
import { TAU, angDiff, clamp, hyp, rngOf } from "../world/world.js";

export const DiningRoom = {
  // whoever walks with you comes in, looks round, sits opposite you, eats, and goes out with you
  bring(R, c) {
    const { g } = this,
      p = g.p;
    if (g.talk.o) g.talk.end(1);
    c.meal?.end(1);
    c.meal = null;
    g.talk.with = null;
    g.palBack = null;
    g.peds.splice(g.peds.indexOf(c) >>> 0, 1);
    g.scene.remove(c.m);
    c.m.visible = true;
    const q = R.man(c.m, p.x - R.ox - 0.55, p.z - R.oz - 0.55, 0, "guest");
    q.c = c;
    q.v = 0;
    R.guest = q;
    const o = g.talk.wrap(q);
    o.mood = Math.max(1, c.mood || 0);
    o.met = 1;
    g.talk.shout(o, "g_in");
  },

  part(R, stay) {
    const q = R.guest,
      { g } = this;
    if (!q) return null;
    R.guest = null;
    q.meal?.end(1);
    q.meal = null;
    R.people.splice(R.people.indexOf(q), 1);
    q.m.removeFromParent();
    const c = q.c,
      b = R.back;
    c.m = q.m;
    c.mood = q.ob?.mood || c.mood;
    const o = { x: b.x + Math.cos(b.yaw) * 1.1, z: b.z - Math.sin(b.yaw) * 1.1 };
    g.w.push(o, 0.35, b.y);
    Object.assign(c, {
      x: o.x,
      z: o.z,
      y: g.w.surface(o.x, o.z, b.y + 1),
      yaw: b.yaw,
      v: 0,
      talk: 0,
      speak: 0,
      ri: undefined,
      pause: 2,
    });
    c.m.position.set(c.x, c.y, c.z);
    g.scene.add(c.m);
    g.peds.push(c);
    if (stay) {
      c.follow = c.pal = 0;
      return null;
    }
    return c;
  },

  guestStep(q, dt, R, p) {
    const X = p.x - R.ox,
      Z = p.z - R.oz,
      dx = X - q.x,
      dz = Z - q.z,
      d = hyp(dx, dz),
      want = d > 1.35 ? Math.min(2.4, (d - 1.1) * 1.8) : 0;
    q.v += clamp(want - q.v, -5 * dt, 3 * dt);
    if (q.v > 0.05) {
      q.x += (dx / d) * q.v * dt;
      q.z += (dz / d) * q.v * dt;
    }
    const r = 0.27;
    for (const [x0, z0, x1, z1] of R.boxes) {
      const cx = clamp(q.x, x0, x1),
        cz = clamp(q.z, z0, z1),
        ex = q.x - cx,
        ez = q.z - cz,
        e = hyp(ex, ez);
      if (e >= r) continue;
      if (e > 1e-4) {
        q.x = cx + (ex / e) * r;
        q.z = cz + (ez / e) * r;
        const s = dx * ez - dz * ex > 0 ? -1 : 1;
        q.x += (-ez / e) * s * q.v * dt * 0.8;
        q.z += (ex / e) * s * q.v * dt * 0.8;
      } else {
        const L = [
          [x0 - r - q.x, 0],
          [x1 + r - q.x, 0],
          [0, z0 - r - q.z],
          [0, z1 + r - q.z],
        ].sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))[0];
        q.x += L[0];
        q.z += L[1];
      }
    }
    q.x = clamp(q.x, -R.w / 2 + 0.3, R.w / 2 - 0.3);
    q.z = clamp(q.z, 0.3, R.d - 0.3);
    q.wk = (q.wk || 0) + gait(q.v) * dt;
    if (d > 0.3) q.m.rotation.y += angDiff(q.m.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 7);
    q.yaw = q.m.rotation.y;
    const talk = q.ob?.speak > 0.1 ? this.t : 0;
    posePerson(q.m, q.v > 0.15 ? "walk" : "idle", q.v > 0.15 ? q.wk : this.t + q.s, q.v, { talk });
    q.m.position.set(q.x, 0, q.z);
  },

  // ---------- restaurant ----------
  mk_eat(at) {
    // the kitchen, the board, the colours and the people's plates follow the name over the door
    const Q = menuOf(at, FOOD),
      [head, , , wc, dc, bg, look] = Q.K,
      R = this.shell(9, 8.6, 3.1, tileT("#d9d2c2", "#b9ae98"), wc, dc),
      { K } = R,
      rnd = rngOf(12 + Math.abs(Math.round(at.x + at.z)));
    R.menu = Q;
    R.signBg = bg;
    R.sign = R.board(3.6, 0.7, 0, 2.55, 8.56, Math.PI);
    // counter with a glass sweet case, steamers, and the kitchen hatch behind
    K.put("wood2", box(6.2, 1.02, 0.7, 0.02), 0.6, 0.51, 6.7);
    K.put("granite", box(6.36, 0.05, 0.84, 0.01), 0.6, 1.05, 6.7);
    R.solid(-2.6, 6.3, 3.75, 7.1, 1.1);
    K.put("steel", box(2.6, 0.9, 0.06), -0.4, 1.75, 8.5);
    K.put("granite", box(2.4, 0.75, 0.04), -0.4, 1.75, 8.46);
    K.put("maroon", box(0.75, 1.75, 0.6, 0.02), 3.95, 0.9, 8.1);
    K.put("glassy", box(0.62, 1.35, 0.04), 3.95, 1.05, 7.79);
    for (let i = 0; i < 12; i++)
      K.put(
        ["pot", "granite", "gold"][i % 3],
        cyl(0.035, 0.04, 0.2, 8),
        3.72 + (i % 4) * 0.15,
        0.65 + (i >> 2) * 0.4,
        7.86,
      );
    R.solid(3.5, 7.7, 4.4, 8.6, 1.8);
    const menu = R.board(2.3, 1.35, -2.95, 2.0, 8.55, Math.PI, (c, W, H) => {
      c.fillStyle = "#16261f";
      c.fillRect(0, 0, W, H);
      c.strokeStyle = "#7a5230";
      c.lineWidth = 16;
      c.strokeRect(0, 0, W, H);
      c.fillStyle = "#ffd75e";
      c.font = "bold 62px 'Yatra One','Noto Sans Devanagari',serif";
      c.fillText(head, 44, 82);
      c.font = "34px Mukta,sans-serif";
      Q.L.forEach((f, i) => {
        c.fillStyle = "#f3efe2";
        c.fillText(f.n, 44, 138 + i * 50);
        c.textAlign = "right";
        c.fillText(rs(f.c), W - 44, 138 + i * 50);
        c.textAlign = "left";
      });
    });
    void menu;
    const cm = {
      steam: "chair",
      pots: "wood2",
      grill: "black",
      fishc: "cloth2",
      tandoor: "wood",
      sweets: "cloth4",
      cakes: "wood2",
      coffee: "black",
      oven: "cloth3",
      fry: "cloth4",
      asian: "wood",
      ice: "cloth2",
      bar: "black",
    }[look];
    R.seats = [];
    for (const [x, z] of [
      [-2.9, 2.3],
      [2.9, 2.3],
      [-2.9, 4.7],
      [2.9, 4.7],
    ]) {
      K.put("wood", box(1.15, 0.05, 0.8, 0.015), x, 0.75, z);
      K.put("trim", box(1.16, 0.012, 0.81, 0.004), x, 0.78, z);
      for (const a of [-0.5, 0.5])
        for (const b of [-0.33, 0.33]) K.put("black", cyl(0.022, 0.022, 0.74, 8), x + a, 0.37, z + b);
      R.solid(x - 0.6, z - 0.42, x + 0.6, z + 0.42, 0.8);
      K.put("steel", cyl(0.045, 0.05, 0.1, 10), x, 0.83, z);
      K.put("pot", cyl(0.028, 0.032, 0.17, 10), x + 0.14, 0.87, z + 0.02);
      for (const [a, b, r] of [
        [-0.28, -0.72, 0],
        [0.28, -0.72, 0],
        [-0.28, 0.72, Math.PI],
        [0.28, 0.72, Math.PI],
      ]) {
        const s = r ? 1 : -1;
        K.put(cm, box(0.4, 0.05, 0.4, 0.02), x + a, 0.45, z + b);
        K.put(cm, box(0.4, 0.46, 0.04, 0.015), x + a, 0.72, z + b + s * 0.2, s * 0.1);
        for (const u of [-0.16, 0.16])
          for (const v of [-0.16, 0.16]) K.put(cm, cyl(0.016, 0.02, 0.44, 6), x + a + u, 0.22, z + b + v);
        R.seats.push({ x: x + a, z: z + b, yaw: r, tx: x + a, tz: z + (b > 0 ? 0.2 : -0.2) });
      }
    }
    R.free = [0, 5].map((i) => R.seats[i]);
    let n = 0;
    R.seats.forEach((s, i) => {
      if (i < 8 || rnd() < 0.22) return;
      /* the two front tables stay free: nobody sits down at a stranger's table */ const q = R.man(
          makePed(n++ * 3 + 2),
          s.x,
          s.z,
          s.yaw,
          "sit",
        ),
        id = Q.L[(n * 5) % Math.min(7, Q.L.length)].id,
        pl = this.plate(id, R, s.tx, 0.785, s.tz);
      q.meal = new Meal(q.m, id, pl, [0, 0.8, Math.abs(s.tz - s.z)], { u: rnd(), loop: 1, vol: 0 });
    });
    R.waiter = R.man(makePerson({ who: "m_waiter" }), 0.4, 7.55, Math.PI);
    {
      const w = R.waiter,
        t = (w.tray = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.02, 22), M.steel));
      t.position.set(0, 1.12, 0.36);
      w.m.add(t);
      w.role = "waiter";
      t.visible = false;
    }
    R.man(
      makePerson({ skin: "#8f5c33", top: "#e9e6de", leg: "#4a4f55", hat: "cap", long: 1 }),
      -1.4,
      7.6,
      Math.PI,
      "work",
    );
    for (const x of [-2, 2]) R.fan(x, 3.6);
    for (const x of [-2.6, 2.6]) for (const z of [2.2, 5.4]) R.tube(x, z);
    this.tv(R, 4.46, 2.3, 4.2, -Math.PI / 2);
    for (const [x, z, y, c] of [
      [-4.47, 2.4, 1.9, 0],
      [-4.47, 5, 1.9, 1],
      [-2.9, 0.04, 1.9, 2],
    ])
      this.poster(R, x, y, z, z < 1 ? 0 : Math.PI / 2, c);
    K.put("pot", cyl(0.18, 0.13, 0.32, 14), 4, 0.16, 0.6);
    K.put("leafy", ball(0.3, 0.42, 0.3, 10), 4, 0.72, 0.6);
    counter(look, K, R, this);
    R.spots.push({ x: 0.4, z: 5.75, r: 1.35, pri: 0.3, t: "Order food", f: () => this.order(R) });
    return R.done();
  },

  menu(at) {
    return menuOf(at, FOOD);
  },

  order(R) {
    const T = this.g.talk,
      o = T.wrap(R.waiter, "waiter");
    o.menu = R.menu.L;
    o.seat = (L) => this.seat(R, L);
    T.start(o);
  },

  seat(R, L) {
    // sit down; the waiter brings each dish to the table
    const { g } = this,
      p = g.p,
      s = R.free[(R.fi = ((R.fi ?? -1) + 1) % R.free.length)];
    const gq = R.guest,
      gf = gq && L.guest;
    g.pay(-L.reduce((a, f) => a + f.c, gf ? gf.c : 0), L.length > 1 || gf ? "Meal" : L[0].n.split(",")[0]);
    g.today.did("food");
    R.busy = 1;
    const sit = () => {
      if (this.room !== R) {
        R.busy = 0;
        if (!this.fading) g.ui.fade(false);
        return;
      }
      p.x = R.ox + s.x;
      p.z = R.oz + s.z;
      p.yaw = s.yaw;
      p.sp = 0;
      p.pose = "eat";
      g.camYaw = s.yaw + Math.PI + (s.x > 0 ? 1 : -1) * 1.9;
      g.camPitch = 0.16;
      g.ui.fade(false);
      this.meal = { L: [...L], s, R, hp0: p.hp, wait: 0.6 };
      if (gq) {
        const o = R.seats[[2, 7][R.fi]];
        Object.assign(gq, { x: o.x, z: o.z, yaw: o.yaw, st: "sit", seat: o, eat: gf, meal: null });
        gq.m.rotation.y = o.yaw;
        gq.m.position.set(o.x, 0, o.z);
      }
      this.fetch();
    };
    if (g.ui.instant) sit();
    else {
      g.ui.fade(true);
      setTimeout(sit, 350);
    }
  },

  fetch() {
    const e = this.meal,
      { R, s, L } = e,
      f = L.shift(),
      q = R.waiter;
    e.f = f;
    e.pl = this.plate(f.id, R, s.tx, 0.785, s.tz);
    e.pl.visible = false;
    const gs = R.guest,
      serve = () => {
        if (gs?.eat) {
          const o = gs.seat,
            pl = this.plate(gs.eat.id, R, o.tx, 0.785, o.tz);
          gs.meal = new Meal(gs.m, gs.eat.id, pl, [0, 0.8, Math.abs(o.tz - o.z)], { vol: 0.5, u: -0.25 });
          gs.eat = null;
        }
      };
    const w = [
      [q.x, 7.55],
      [-3.75, 7.5],
      [-3.75, 5.75],
      [s.x > 0 ? 1.75 : -1.75, s.z > 3.4 ? 5.65 : 3.4],
      [s.x > 0 ? 1.95 : -1.95, s.tz],
    ];
    q.way = this.g.ui.instant
      ? null
      : {
          P: w,
          i: 0,
          at: () => {
            e.pl.visible = true;
            serve();
            const T = this.g.talk,
              o = T.wrap(q, "waiter"),
              hk = COLD.has(f.id) ? "w_here2" : "w_here";
            T.line(o, TALKL[hk], hk);
            this.g.ui.say(T.who(o), ...TALKL[hk]);
            e.on = 1;
            e.asked = 0;
          },
          home: [...w].reverse(),
          dish: 1,
        };
    if (!q.way) {
      e.pl.visible = true;
      serve();
      e.on = 1;
    }
  },

  dineStep(dt, R, p) {
    const e = this.meal,
      { g } = this;
    if (!e.on) return;
    e.M ||= new Meal(p.mesh, e.f.id, e.pl, [0, 0.8, Math.abs(e.s.tz - e.s.z)]);
    const M = e.M,
      done = M.step(dt, p.speak > 0),
      k = clamp(1 - (M.left - M.u) / M.n, 0, 1);
    p.hp = Math.min(100, Math.max(p.hp, e.hp0 + e.f.hp * k));
    if (e.f.stam || e.f.power) p.stam = Math.max(p.stam, 100 * k);
    if (!done && !(g.input.keys.Space && !g.talk.o)) return;
    M.end(1);
    e.M = null;
    e.on = 0;
    this.ate = e.f.id;
    this.ateAt = R.at.n;
    if (e.f.power) {
      p.power = e.f.power;
      g.ui.toast(`Dal bhat power, 24 hour! No tiredness for ${e.f.power / 60} minutes.`);
    }
    if (e.L.length && done) {
      e.hp0 = p.hp;
      return this.fetch();
    }
    this.meal = null;
    R.busy = 0;
    p.pose = null;
    p.x = R.ox + e.s.x + (e.s.x > 0 ? -0.62 : 0.62);
    p.z = R.oz + e.s.z;
    const T = g.talk,
      o = T.wrap(R.waiter, "waiter");
    if (!T.o) {
      T.line(o, TALKL.w_ty, "w_ty");
      g.ui.say(T.who(o), ...TALKL.w_ty);
    }
  },

  plate(id, R, x, y, z) {
    const K = new Kit(),
      G = new THREE.Group();
    G.position.set(x, y, z);
    const dish = (r = 0.15) => {
        K.put("steel", cyl(r, r * 0.8, 0.018, 28), 0, 0.01, 0);
        K.put("steel", new THREE.TorusGeometry(r * 0.985, 0.006, 6, 30).rotateX(Math.PI / 2), 0, 0.02, 0);
      },
      bowl = (m, r = 0.095, c = "white") => {
        K.put(
          c,
          new THREE.LatheGeometry(
            [
              [r * 0.45, 0],
              [r * 0.8, 0.02],
              [r, 0.065],
              [r * 0.96, 0.067],
              [r * 0.75, 0.03],
            ].map((p) => new THREE.Vector2(...p)),
            24,
          ),
        );
        K.put(m, cyl(r * 0.93, r * 0.8, 0.012, 24), 0, 0.052, 0);
      },
      momo = (n, y0, R0, m = "dough") => {
        for (let i = 0; i < n; i++) {
          const o = n > 8 && i > 6,
            b = o ? ((i - 7) / (n - 7)) * TAU : (i / Math.min(n, 7)) * TAU,
            q = o ? R0 * 0.36 : R0;
          K.put(m, ball(0.029, 0.023, 0.029, 12), Math.cos(b) * q, y0, Math.sin(b) * q);
          for (let k = 0; k < 5; k++)
            K.put(
              m,
              ball(0.006, 0.009, 0.004, 6),
              Math.cos(b) * q + Math.cos(k * 1.257) * 0.012,
              y0 + 0.019,
              Math.sin(b) * q + Math.sin(k * 1.257) * 0.012,
            );
        }
      },
      cup = (a, d, m) => {
        K.put("steel", cyl(0.036, 0.028, 0.035, 14), Math.cos(a) * d, 0.035, Math.sin(a) * d);
        K.put(m, cyl(0.031, 0.031, 0.008, 14), Math.cos(a) * d, 0.051, Math.sin(a) * d);
      },
      noodles = (r, y0) => {
        for (let i = 0; i < 26; i++)
          K.put(
            "noodle",
            new THREE.TorusGeometry(r * (0.25 + ((i * 37) % 10) * 0.06), 0.0045, 5, 16, 4.6)
              .rotateX(Math.PI / 2 + Math.sin(i) * 0.25)
              .rotateY(i),
            Math.cos(i * 2.4) * r * 0.3,
            y0 + (i % 6) * 0.005,
            Math.sin(i * 2.4) * r * 0.3,
          );
      };
    const white = (r) => {
      K.put(
        "white",
        new THREE.LatheGeometry(
          [
            [0, 0.012],
            [r * 0.62, 0.012],
            [r * 0.97, 0.02],
            [r, 0.022],
            [r * 0.98, 0.016],
            [r * 0.6, 0.002],
            [0, 0],
          ].map((p) => new THREE.Vector2(...p)),
          34,
        ),
      );
    };
    if (PLATES[id]) PLATES[id](K, { dish, bowl, momo, cup, noodles, white });
    else if (id === "chiya") {
      K.put("glassy", cyl(0.036, 0.028, 0.095, 14), 0, 0.05, 0);
      K.put("tea", cyl(0.032, 0.026, 0.07, 14), 0, 0.045, 0);
    } else if (id === "momo") {
      dish();
      momo(10, 0.038, 0.092);
      K.put("steel", cyl(0.04, 0.03, 0.03, 16), 0.19, 0.016, 0.02);
      K.put("achar", cyl(0.034, 0.034, 0.008, 16), 0.19, 0.03, 0.02);
    } else if (id === "jhol") {
      bowl("achar", 0.12);
      momo(7, 0.062, 0.066);
    } else if (id === "cmomo") {
      dish();
      momo(9, 0.038, 0.088, "redmomo");
      for (let i = 0; i < 8; i++)
        K.put(
          i % 2 ? "leafy" : "maroon",
          new THREE.BoxGeometry(0.03, 0.005, 0.012),
          Math.cos(i * 2.4) * 0.06,
          0.055,
          Math.sin(i * 2.4) * 0.06,
          0,
          i,
        );
    } else if (id === "dal" || id === "dhido") {
      dish(0.17);
      K.put(id === "dal" ? "rice" : "dhido", ball(0.075, 0.05, 0.075, 16), -0.01, 0.02, 0.01);
      for (const [a, m] of [
        [0.6, "tea"],
        [2.1, "achar"],
        [3.6, "leafy"],
        [5.1, id === "dal" ? "juju" : "meat"],
      ])
        cup(a, 0.122, m);
      K.put("maroon", new THREE.ConeGeometry(0.01, 0.06, 8), 0.06, 0.06, 0.06, 1.4);
    } else if (id === "samay") {
      dish(0.17);
      K.put("rice", ball(0.055, 0.028, 0.055, 14), 0, 0.02, 0);
      K.put("juju", ball(0.026, 0.034, 0.026, 12), 0, 0.062, 0);
      [
        ["meat", 0],
        ["leafy", 1.05],
        ["fried", 2.1],
        ["achar", 3.14],
        ["gold", 4.2],
        ["tea", 5.2],
      ].forEach(([m, a]) => {
        for (let i = 0; i < 6; i++)
          K.put(
            m,
            ball(0.013, 0.01, 0.013, 6),
            Math.cos(a) * 0.11 + Math.cos(i) * 0.018,
            0.026,
            Math.sin(a) * 0.11 + Math.sin(i) * 0.018,
          );
      });
    } else if (id === "taas") {
      dish();
      for (let i = 0; i < 16; i++)
        K.put(
          "meat",
          ball(0.018 + (i % 3) * 0.004, 0.012, 0.016, 8),
          -0.04 + Math.cos(i * 2.4) * 0.05 * Math.sqrt(i / 16),
          0.03 + (i % 4) * 0.007,
          Math.sin(i * 2.4) * 0.07 * Math.sqrt(i / 16),
          i,
          i,
        );
      K.put("rice", ball(0.05, 0.03, 0.06, 12), 0.07, 0.02, 0.03);
      for (let i = 0; i < 4; i++)
        K.put("leafy", new THREE.BoxGeometry(0.045, 0.004, 0.012), 0.06, 0.05, -0.06 + i * 0.016, 0, i);
    } else if (id === "sekuwa") {
      dish();
      for (const o of [-0.03, 0.03]) {
        K.put("wood", cyl(0.003, 0.003, 0.26, 5), 0, 0.035, o, 0, 0, Math.PI / 2);
        for (let i = 0; i < 6; i++) K.put("meat", ball(0.018, 0.015, 0.017, 8), -0.075 + i * 0.03, 0.037, o);
      }
    } else if (id === "chowmein") {
      dish();
      noodles(0.12, 0.035);
      for (let i = 0; i < 9; i++)
        K.put(
          ["leafy", "achar", "meat"][i % 3],
          new THREE.BoxGeometry(0.028, 0.005, 0.008),
          Math.cos(i * 2.4) * 0.06,
          0.07,
          Math.sin(i * 2.4) * 0.06,
          0,
          i,
        );
    } else if (id === "thukpa" || id === "laphing") {
      bowl(id === "thukpa" ? "tea" : "achar", 0.115);
      if (id === "thukpa") noodles(0.085, 0.056);
      else
        for (let i = 0; i < 9; i++)
          K.put(
            "laph",
            new THREE.BoxGeometry(0.1, 0.012, 0.02),
            0,
            0.062 + (i % 3) * 0.006,
            -0.045 + i * 0.011,
            0,
            Math.sin(i) * 0.3,
          );
      for (let i = 0; i < 5; i++)
        K.put("leafy", ball(0.012, 0.004, 0.008, 6), Math.cos(i * 2.4) * 0.05, 0.082, Math.sin(i * 2.4) * 0.05);
    } else if (id === "juju") bowl("juju", 0.07, "pot");
    else if (id === "chatpate") {
      K.put("paper", new THREE.ConeGeometry(0.055, 0.15, 16, 1, true).rotateX(Math.PI), 0, 0.075, 0);
      for (let i = 0; i < 26; i++)
        K.put(
          ["rice", "fried", "leafy", "achar"][i % 4],
          ball(0.009, 0.008, 0.009, 6),
          Math.cos(i * 2.4) * 0.042 * Math.sqrt(i / 26),
          0.15 + (26 - i) * 0.001,
          Math.sin(i * 2.4) * 0.042 * Math.sqrt(i / 26),
        );
    } else if (id === "pani") {
      dish(0.13);
      for (let i = 0; i < 8; i++) {
        const a = (i / 7) * TAU,
          q = i < 7 ? 0.08 : 0;
        K.put("fried", ball(0.024, 0.023, 0.024, 12), Math.cos(a) * q, 0.04, Math.sin(a) * q);
        K.put("leafy", ball(0.01, 0.006, 0.01, 6), Math.cos(a) * q, 0.062, Math.sin(a) * q);
      }
    } else if (id === "sel") {
      dish(0.13);
      for (let i = 0; i < 2; i++)
        K.put(
          "fried",
          new THREE.TorusGeometry(0.075, 0.015, 8, 26).rotateX(Math.PI / 2),
          i * 0.015,
          0.034 + i * 0.028,
          0,
        );
    } else {
      dish();
      for (const o of [-0.05, 0.04])
        K.put("fried", new THREE.ConeGeometry(0.045, 0.07, 3), o, 0.045, o * 0.4, 0, o * 20);
    }
    const q = K.done();
    for (const k in q) R.mesh(q[k], M[k] || EX[k] || PM[k], { to: G });
    R.in.add(G);
    return G;
  },

  steam(R, x, y, z) {
    const t = cv(64, 64, (g) => {
        const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        q.addColorStop(0, "rgba(255,255,255,.5)");
        q.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = q;
        g.fillRect(0, 0, 64, 64);
      }),
      L = [0, 1, 2, 3, 4].map((i) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
        R.in.add(s);
        return [s, i / 5];
      });
    R.anim.push((T) => {
      for (const [s, o] of L) {
        const q = (T * 0.35 + o) % 1;
        s.position.set(x + Math.sin(T + o * 9) * 0.05, y + q * 0.9, z);
        s.scale.setScalar(0.16 + q * 0.5);
        s.material.opacity = 0.5 * (1 - q) * Math.min(1, q * 5);
      }
    });
  },
};
