// Clothes shops and showrooms.

import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { EX, rs, tileT } from "./interiors.js";
import { PRICE, STOCK, outfits } from "./outfits.js";
import { makePed, makePerson } from "../people/cast.js";
import { L as TALKL } from "../people/lines.js";
import { ball, box, cyl, tube } from "../vehicles/carBodies.js";
import { makeVehicle } from "../vehicles/makeVehicle.js";
import { VEH } from "../vehicles/vehicleData.js";
import { vehicle, yourself } from "../ui/stage.js";

/** What the card of a vehicle says. */
export const factsOf = ({ max, acc, hp }) => [
  ["Top speed", `${Math.round(max * 3.6)} km/h`, max / 46],
  ["Pull", acc > 12 ? "Very strong" : acc > 9 ? "Strong" : acc > 6 ? "Steady" : "Gentle", acc / 17],
  ["Body", hp > 140 ? "Tough" : hp > 90 ? "Solid" : "Light", hp / 170],
];
const COLOURS = [
  ["Red", "#b5202a"],
  ["Black", "#15171a"],
  ["Blue", "#1d4fa0"],
  ["White", "#f2f2ee"],
  ["Silver", "#9aa0a5"],
]; // the paint of the seeds from 1000 on: makeVehicle.js

/** A car of the showroom in the picture, without the price boards in front of it. */
const shown = (R, k) => {
  const shot = vehicle(R.cars[k].T, VEH[k]),
    { step, end } = shot,
    boards = (on) => {
      for (const c of Object.values(R.cars)) c.board.visible = on;
    };
  shot.step = (dt, turn) => {
    boards(false);
    step(dt, turn);
  };
  shot.end = () => {
    boards(true);
    end();
  };
  return shot;
};

export const ShopRooms = {
  // ---------- clothes shop ----------
  mk_clothes() {
    const R = this.shell(8, 8, 3.1, tileT("#cfc8ba", "#b9b09f"), 0xf4f0ea, 0xcfc3b4),
      { K } = R;
    R.signBg = "#3b1f45";
    R.sign = R.board(3.4, 0.66, 0, 2.6, 7.96, Math.PI);
    const cols = ["cloth1", "cloth2", "cloth3", "cloth4", "cloth5"];
    for (const s of [-1, 1])
      for (const z of [2.4, 4.4]) {
        K.put("steel", cyl(0.018, 0.018, 1.7, 8), s * 3.45, 1.55, z, Math.PI / 2);
        for (const o of [-0.82, 0.82]) K.put("steel", cyl(0.02, 0.02, 1.55, 8), s * 3.45, 0.78, z + o);
        for (let i = 0; i < 15; i++) {
          const zz = z - 0.75 + i * 0.107;
          K.put(
            cols[((i * 3 + (s > 0 ? 1 : 0) + z) | 0) % 5],
            box(0.44, 0.66, 0.045, 0.012),
            s * 3.45,
            1.13,
            zz,
            0,
            0.06 * Math.sin(i * 5),
          );
          K.put(
            "steel",
            tube(
              [
                [s * 3.45 - 0.16, 1.47, zz],
                [s * 3.45, 1.54, zz],
                [s * 3.45 + 0.16, 1.47, zz],
              ],
              0.005,
              6,
            ),
            0,
            0,
            0,
          );
        }
        R.solid(s * 3.45 - 0.32, z - 0.9, s * 3.45 + 0.32, z + 0.9, 1.5);
      }
    K.put("wood", box(1.9, 0.05, 0.95), 0, 0.8, 3.9);
    for (const a of [-0.85, 0.85]) for (const b of [-0.4, 0.4]) K.put("wood", box(0.07, 0.78, 0.07), a, 0.39, 3.9 + b);
    for (let i = 0; i < 12; i++)
      K.put(cols[i % 5], box(0.26, 0.05, 0.3, 0.015), -0.7 + (i % 4) * 0.46, 0.86 + (i >> 2) * 0.055, 3.9);
    R.solid(-1, 3.4, 1, 4.4, 0.95);
    K.put("wood2", box(2, 1, 0.6, 0.02), -1.8, 0.5, 6.9);
    K.put("granite", box(2.1, 0.05, 0.7, 0.01), -1.8, 1.02, 6.9);
    K.put("black", box(0.36, 0.26, 0.05), -1.4, 1.2, 6.9);
    R.solid(-2.85, 6.55, -0.75, 7.25, 1.1);
    const mir = R.mesh(
      new THREE.PlaneGeometry(1, 2),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, metalness: 1 }),
      { cast: false },
    );
    mir.position.set(2.4, 1.2, 7.95);
    mir.rotation.y = Math.PI;
    K.put("gold", box(1.12, 2.12, 0.05, 0.01), 2.4, 1.2, 7.98);
    [3, 5, 8].forEach((o, i) => {
      const m = makePerson({ who: ["s_kurta", "s_suit", "r_sari"][i] });
      const x = -1.5 + i * 1.5;
      K.put("white", cyl(0.34, 0.38, 0.16, 24), x, 0.08, 1.75 + (i === 1 ? 0.35 : 0));
      if (i === 1) return;
      (R.man(m, x, 1.75, Math.PI, "stand"), Object.assign(R.people.at(-1), { y: 0.16, busy: 1 }));
      R.solid(x - 0.34, 1.4, x + 0.34, 2.1, 1.9);
    });
    R.man(
      makePerson({ skin: "#a8713f", top: "#b03048", leg: "#24476b", fem: 1, skirt: "#8a2342" }),
      -1.8,
      7.5,
      Math.PI,
    );
    R.keeper = R.people.at(-1);
    Object.assign(R.keeper, { role: "shop", what: "Show me your clothes", show: () => this.shop(R) });
    R.man(makePed(3), 2.4, 3.1, Math.PI / 2);
    for (const x of [-2, 2]) for (const z of [2, 5.5]) R.tube(x, z);
    R.fan(0, 4);
    this.poster(R, 3.97, 2.2, 6, -Math.PI / 2, 1);
    R.spots.push(
      { x: -1.8, z: 6, r: 1.3, t: "Buy clothes", f: () => this.g.talk.start(this.g.talk.wrap(R.keeper, "shop")) },
      { x: 2.4, z: 6.9, r: 1, t: "Try on what you own", f: () => this.wardrobe() },
    );
    return R.done();
  },

  shop(R) {
    const { g } = this,
      L = outfits(g.p.who).filter((o) => o.p && !this.own.has(o.id)),
      look = {};
    g.ui.menu(
      R.at.n,
      L.length ? "Try them on. What you buy stays in your wardrobe." : "You own everything in the shop.",
      L.map((o) => ({ n: o.n, tag: rs(o.p), off: g.p.money < o.p })),
      (i) => {
        const o = L[i];
        g.pay(-o.p, "Clothes");
        this.own.add(o.id);
        this.dress(o.id);
        {
          const T = g.talk,
            k = R.keeper && T.wrap(R.keeper, "shop");
          if (k) {
            T.line(k, TALKL.s_wow, "s_wow");
            g.ui.say(T.who(k), ...TALKL.s_wow);
          }
        }
        if (R.guest) setTimeout(() => R.guest && this.room === R && g.talk.say1(R.guest.ob, "g_suit"), 2600);
        g.ui.toast(`Looking sharp: ${o.n}.`);
        g.ui.save?.();
      },
      {
        ok: (i) => (g.p.money < L[i].p ? "Too expensive" : `Buy for ${rs(L[i].p)}`),
        stage: yourself(g, look),
        look: (i) => (look.wear = L[i].f),
      },
    );
  },

  wardrobe() {
    const { g } = this,
      L = outfits(g.p.who).filter((o) => !o.p || this.own.has(o.id)),
      look = {};
    g.ui.menu(
      "Wardrobe",
      "Buy more at any clothes shop in town.",
      L.map((o) => ({ n: o.n, tag: o.id === this.wear ? "wearing" : "" })),
      (i) => {
        this.dress(L[i].id);
        audio.play("coin");
        g.ui.save?.();
      },
      {
        ok: "Wear this",
        start: Math.max(
          0,
          L.findIndex((o) => o.id === this.wear),
        ),
        stage: yourself(g, look),
        look: (i) => (look.wear = L[i].f),
      },
    );
  },

  // ---------- showroom ----------
  showroom(kind) {
    const L = STOCK[kind],
      big = kind !== "bikes",
      R = this.shell(big ? 21 : 13, big ? 13 : 9, 4, tileT("#d4d5d4", "#c3c5c6"), 0xf5f6f6, 0xd8dcdf),
      { K } = R;
    R.cars = {};
    R.power = big ? 55 : 28;
    R.light = [0, 3.9, big ? 6 : 4.4];
    R.signBg = "#12385c";
    R.sign = R.board(5, 0.95, 0, 3.2, R.d - 0.04, Math.PI);
    L.forEach((k, i) => {
      const x = (i - (L.length - 1) / 2) * (big ? 3.9 : 3.4),
        z = big ? 6.4 : 4.7,
        s = VEH[k],
        m = makeVehicle(k, 40 + i * 7),
        T = new THREE.Group(),
        r = big ? 2.75 : 1.35;
      T.position.set(x, 0.14, z);
      T.add(m);
      R.cars[k] = { T, m };
      R.in.add(T);
      R.anim.push((t, dt) => (T.rotation.y += dt * (big ? 0 : 0.35)));
      if (big) T.rotation.y = Math.PI + (i % 2 ? 0.32 : -0.32);
      K.put("steel", cyl(r * (big ? 0.68 : 1), r * (big ? 0.7 : 1.03), 0.14, 40), x, 0.07, z);
      R.solid(x - s.W / 2 - 0.15, z - s.L / 2, x + s.W / 2 + 0.15, z + s.L / 2, 1.5);
      R.board(
        1.15,
        0.62,
        x,
        1.05,
        z - (big ? s.L / 2 + 0.75 : 1.75),
        Math.PI,
        (c, W, H) => {
          c.fillStyle = "#0f2f4d";
          c.fillRect(0, 0, W, H);
          c.fillStyle = "#fff";
          c.textAlign = "center";
          let q = 74;
          do c.font = `bold ${q}px Mukta,sans-serif`;
          while (c.measureText(s.n).width > W - 60 && --q > 24);
          c.fillText(s.n, W / 2, 96);
          c.fillStyle = "#ffd75e";
          c.font = "bold 84px Mukta,sans-serif";
          c.fillText(rs(PRICE[k]), W / 2, 210);
          c.fillStyle = "#bcd3e6";
          c.font = "42px Mukta,sans-serif";
          c.fillText(`${Math.round(s.max * 3.6)} km/h`, W / 2, 278);
        },
        512,
      );
      R.cars[k].board = R.in.children.at(-1);
      K.put("steel", cyl(0.02, 0.02, 0.76, 8), x, 0.38, z - (big ? s.L / 2 + 0.74 : 1.74));
      R.spots.push({
        x,
        z: z - (big ? s.L / 2 + 0.9 : 1.8),
        r: 1.35,
        t: `Buy the ${s.n}, ${rs(PRICE[k])}`,
        f: () => this.buy(k, R),
      });
    });
    K.put("white", box(2.4, 1.02, 0.75, 0.03), R.w / 2 - 2, 0.51, R.d - 1.6);
    K.put("granite", box(2.5, 0.04, 0.85, 0.01), R.w / 2 - 2, 1.04, R.d - 1.6);
    K.put("black", box(0.5, 0.32, 0.03), R.w / 2 - 2.3, 1.28, R.d - 1.6);
    R.solid(R.w / 2 - 3.3, R.d - 2.05, R.w / 2 - 0.7, R.d - 1.15, 1.1);
    R.man(
      makePerson({ skin: "#a56c3c", top: "#f1f3f5", leg: "#1f2a44", long: 1, stripe: "#1f4e8c" }),
      R.w / 2 - 2,
      R.d - 0.8,
      Math.PI,
    );
    Object.assign(R.people.at(-1), {
      role: "shop",
      what: "What do you recommend?",
      show: () => {
        const T = this.g.talk,
          o = T.wrap(
            R.people.find((q) => q.role),
            "shop",
          );
        T.line(o, TALKL.s_run, "s_run");
        this.g.ui.say(T.who(o), ...TALKL.s_run);
        this.browse(R);
      },
    });
    R.spots.push({ x: R.w / 2 - 2, z: R.d - 2.7, r: 1.1, t: "See every model", f: () => this.browse(R) });
    R.man(makePed(6), -R.w / 2 + 1.6, 2.6, 0.8);
    for (const s of [-1, 1]) {
      K.put("pot2", cyl(0.24, 0.17, 0.42, 16), s * (R.w / 2 - 0.6), 0.21, 0.7);
      K.put("leafy", ball(0.36, 0.6, 0.36, 12), s * (R.w / 2 - 0.6), 0.95, 0.7);
    }
    for (let x = -R.w / 2 + 2; x < R.w / 2; x += 3) for (let z = 2; z < R.d; z += 3) R.tube(x, z, 1.6);
    const gl = R.mesh(new THREE.PlaneGeometry(R.w - 3, 3), EX.glassy, { cast: false });
    gl.position.set(0, 1.8, 0.05);
    for (let x = -R.w / 2 + 1.5; x < R.w / 2; x += 2.2)
      if (Math.abs(x) > 1) K.put("steel", box(0.07, 3.4, 0.07), x, 1.7, 0.06);
    R.start = [0, 1.2];
    return R.done();
  },

  mk_bikes() {
    return this.showroom("bikes");
  },

  mk_cars() {
    return this.showroom("cars");
  },

  /** Every model of the showroom, one after the other. */
  browse(R) {
    const { g } = this,
      L = Object.keys(R.cars),
      shots = L.map((k) => shown(R, k));
    g.ui.menu(
      R.at.n,
      "Every model can be driven home today.",
      L.map((k) => ({
        n: VEH[k].n,
        tag: rs(PRICE[k]),
        icon: VEH[k].two ? "bike" : "car",
        off: g.p.money < PRICE[k],
        facts: factsOf(VEH[k]),
      })),
      (i) => this.buy(L[i], R),
      {
        ok: (i) => (g.p.money < PRICE[L[i]] ? `${rs(PRICE[L[i]] - g.p.money)} short` : "Choose a colour"),
        stage: shots[0],
        look: (i) => g.ui.stage.open(shots[i]),
        next: true,
      },
    );
  },

  buy(k, R) {
    const { g } = this,
      p = g.p,
      c = PRICE[k],
      n = VEH[k].n;
    if (p.money < c) {
      g.ui.toast(`You need ${rs(c - p.money)} more for the ${n}. Jobs and surprises around town pay well.`);
      return audio.play("bad");
    }
    if (g.home.count() > 11) {
      if (g.ui.stage?.shot) g.ui.closeGarage();
      return g.ui.toast("Your garage is full: twelve vehicles.");
    }
    const { T, m } = R.cars[k],
      shot = shown(R, k),
      painted = (R.cars[k].painted ||= []),
      show = (body) => {
        for (const o of [m, ...painted]) if (o) o.visible = o === body;
      },
      { end } = shot;
    shot.end = () => {
      end();
      show(m);
    };
    g.ui.menu(
      n,
      `${rs(c)}. Pick a colour and drive it home.`,
      COLOURS.map(([name, colour]) => ({ n: name, colour, facts: factsOf(VEH[k]) })),
      (i) => {
        g.pay(-c, n);
        const at = R.at;
        this.leave(() => {
          const q = g.w.nearestRoad(at.x, at.z, 4) || {
              x: at.x + at.dx * 4,
              z: at.z + at.dz * 4,
              dx: at.dz,
              dz: -at.dx,
            },
            v = g.addVehicle(k, q.x, q.z, Math.atan2(q.dx, q.dz), undefined, 1000 + i);
          v.keep = 1;
          v.home = { k, sd: 1000 + i };
          g.enter(v);
          g.ui.big("PASSED", `The ${n} is yours`);
          setTimeout(() => g.ui.big(""), 2600);
          audio.play("coin");
          g.ui.toast("New keys! Drive it to the green ring at home to keep it in your garage.");
          this.bought = (this.bought || 0) + 1;
          g.ui.save?.();
        });
      },
      {
        as: "colours",
        ok: `Buy for ${rs(c)}`,
        stage: shot,
        look: (i) => {
          if (!painted[i]) T.add((painted[i] = makeVehicle(k, 1000 + i)));
          show(painted[i]);
        },
      },
    );
  },
};
