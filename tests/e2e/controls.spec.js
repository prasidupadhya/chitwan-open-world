// Helpers that this test puts into the page:
/* global alone, err, kd, key, ku, live, speed */
import { test } from "./support/game.js";

test("Every key, button and gamepad control in every situation", async ({ game: { page: p, ok } }) => {
  // every button, in every situation, from keyboard, gamepad and touch
  const T = (n, f, c) =>
    p.evaluate(f).then(
      (x) => ok(n, c(x), x),
      (e) => ok(n, false, e.message.slice(0, 220)),
    );
  await p.evaluate(async () => {
    UIX.instant = 1;
    G.p.god = 1;
    VIEW.renderer.render = () => {};
    // some browsers take hold of the mouse here and some do not; the click that does it would not be a punch
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(Error("not in this test"));
    window.err = [];
    addEventListener("error", (e) => err.push(e.message + (e.error?.stack || "").split("\n")[1]));
    window.kd = (c, o = {}) => dispatchEvent(new KeyboardEvent("keydown", { code: c, bubbles: true, ...o }));
    window.ku = (c, o = {}) => dispatchEvent(new KeyboardEvent("keyup", { code: c, bubbles: true, ...o }));
    window.key = (c) => {
      kd(c);
      ku(c);
    };
    window.live = async (n) => {
      for (let i = 0; i < n;) {
        FRAME(17);
        const held = VIEW.rush || !G.w.ready(G.p.x, G.p.z); // the game waits for the street to be built: that is no play time
        if (held || i % 4 === 0) await new Promise((r) => setTimeout(r, 1));
        if (!held) i++;
      }
    };
    window.speed = async (n) => {
      const a = [G.p.x, G.p.z],
        v = G.p.mount || G.p.veh || G.p;
      await live(n);
      return Math.hypot(G.p.x - a[0], G.p.z - a[1]) / (n * 0.017);
    };
    window.alone = () => {
      G.populate = () => {};
      for (const v of [...G.vehicles]) G.removeVehicle(v);
      for (const o of G.peds) o.ttl = 0;
    };
    await tp(300, 440);
    G.camYaw = 0.64;
    /* a fixed direction over open ground, whatever the start position is */ alone();
    await live(40);
  });
  await T(
    "W walks, Shift + W runs, letting go stops",
    async () => {
      kd("KeyW");
      await live(40);
      const a = await speed(40);
      kd("ShiftLeft");
      await live(40);
      const b = await speed(40);
      ku("ShiftLeft");
      await live(60);
      const c = await speed(30);
      ku("KeyW");
      await live(40);
      return [a, b, c, G.p.sp].map((v) => +v.toFixed(1));
    },
    (x) => x[0] > 2.4 && x[0] < 4 && x[1] > 6 && x[2] < 4.2 && x[3] < 0.2,
  );
  await T(
    "Shift twice: keeps running with nothing held, A and D steer, Shift stops it",
    async () => {
      G.p.stam = 100;
      await new Promise((r) => setTimeout(r, 400));
      key("ShiftLeft");
      await live(4);
      key("ShiftLeft");
      const on = G.input.auto;
      await live(50);
      const a = await speed(50);
      const y1 = G.p.yaw;
      kd("KeyD");
      await live(40);
      const turned = Math.abs(Math.atan2(Math.sin(G.p.yaw - y1), Math.cos(G.p.yaw - y1)));
      ku("KeyD");
      await live(20);
      const still = G.input.auto;
      await new Promise((r) => setTimeout(r, 360));
      key("ShiftLeft");
      await live(50);
      return [on, +a.toFixed(1), +turned.toFixed(2), still, G.input.auto, +G.p.sp.toFixed(1)];
    },
    (x) => x[0] === 1 && x[1] > 6 && x[2] > 0.3 && x[3] === 1 && x[4] === 0 && x[5] < 0.3,
  );
  await T(
    "  S stops it too, two slow Shift presses do not start it, tired runners slow down but go on",
    async () => {
      G.p.stam = 100;
      key("ShiftLeft");
      await live(3);
      key("ShiftLeft");
      await live(20);
      key("KeyS");
      kd("KeyS");
      await live(4);
      ku("KeyS");
      const a = G.input.auto;
      key("ShiftLeft");
      await new Promise((r) => setTimeout(r, 450));
      key("ShiftLeft");
      const b = G.input.auto || 0;
      await new Promise((r) => setTimeout(r, 450));
      key("ShiftLeft");
      await live(2);
      key("ShiftLeft");
      G.p.stam = 3;
      await live(90);
      const c = await speed(30);
      G.input.auto = 0;
      await live(30);
      G.p.stam = 100;
      return [a, b, +c.toFixed(1)];
    },
    (x) => x[0] === 0 && x[1] === 0 && x[2] > 2,
  );
  await T(
    "the answer to a key comes in the next picture",
    async () => {
      await live(30);
      kd("KeyW");
      let n = 0;
      const x = G.p.x,
        z = G.p.z;
      while (Math.hypot(G.p.x - x, G.p.z - z) < 0.002 && n < 20) {
        FRAME(17);
        n++;
      }
      ku("KeyW");
      await live(30);
      kd("Space");
      let m = 0;
      const y = G.p.y;
      while (G.p.y - y < 0.01 && m < 20) {
        FRAME(17);
        m++;
      }
      ku("Space");
      await live(80);
      return [n, m];
    },
    (x) => x[0] <= 2 && x[1] <= 2,
  );
  await T(
    "no stuck keys: window loses focus, Cmd is pressed, tab is hidden",
    async () => {
      const o = [];
      kd("KeyW");
      await live(5);
      dispatchEvent(new Event("blur"));
      await live(30);
      o.push(G.input.y);
      kd("KeyW");
      await live(5);
      ku("MetaLeft");
      await live(5);
      o.push(G.input.y);
      key("ShiftLeft");
      await live(2);
      key("ShiftLeft");
      dispatchEvent(new Event("blur"));
      await live(3);
      o.push(G.input.auto, G.input.y);
      return o;
    },
    (x) => x.every((v) => !v),
  );
  await T(
    "weapons 1-4 and Q, camera V, torch T, look back B, sound N, time J",
    async () => {
      const o = {};
      for (const k of [2, 3, 4, 1]) {
        key("Digit" + k);
        o["d" + k] = G.p.weapon;
      }
      key("KeyQ");
      o.q = G.p.weapon;
      key("Digit1");
      const v = G.viewN || 0;
      for (let i = 0; i < 4; i++) {
        key("KeyV");
        await live(2);
      }
      o.v = (G.viewN || 0) === v;
      const t = G.torch;
      key("KeyT");
      o.t = G.torch !== t;
      key("KeyT");
      await live(20);
      const y = VIEW.cam.rotation.y,
        q = VIEW.cam.quaternion.clone();
      kd("KeyB");
      await live(30);
      o.b = +q.angleTo(VIEW.cam.quaternion).toFixed(1);
      ku("KeyB");
      await live(30);
      const h = G.time;
      key("KeyJ");
      o.j = Math.round((G.time - h + 24) % 24);
      void y;
      return o;
    },
    (x) => x.d2 === 1 && x.d3 === 2 && x.d4 === 3 && x.d1 === 0 && x.q === 1 && x.v && x.t && x.b > 2.4 && x.j === 3,
  );
  await T(
    "M, P, G, Escape open and close their screens and give the game back",
    async () => {
      const o = {},
        on = (id) => document.getElementById(id).classList.contains("on"),
        go = async () => {
          kd("KeyW");
          await live(20);
          const s = G.input.y;
          ku("KeyW");
          await live(10);
          return s;
        };
      key("KeyM");
      await live(3);
      o.map = on("map");
      key("Escape");
      await live(3);
      o.map2 = on("map");
      o.a = await go();
      key("KeyP");
      await live(3);
      o.ph = G.phone.on;
      key("KeyP");
      await live(3);
      o.ph2 = G.phone.on;
      o.b = await go();
      key("KeyG");
      await live(3);
      o.g = on("garage");
      key("Escape");
      await live(3);
      o.g2 = on("garage");
      o.c = await go();
      key("Escape");
      await live(3);
      o.p = on("pausep");
      await new Promise((r) => setTimeout(r, 400));
      key("Escape");
      await live(3);
      o.p2 = on("pausep");
      o.d = await go();
      return o;
    },
    (x) => x.map && !x.map2 && x.ph && !x.ph2 && x.g && !x.g2 && x.p && !x.p2 && x.a && x.b && x.c && x.d,
  );
  await T(
    "mouse: click hits, right button aims, wheel moves the camera",
    async () => {
      const c = document.getElementById("c"),
        o = {};
      await live(40);
      c.dispatchEvent(new MouseEvent("mousedown", { button: 0, bubbles: true }));
      await live(3);
      o.atk = !!G.p.atk || G.input.fire;
      dispatchEvent(new MouseEvent("mouseup", { button: 0 }));
      o.f = G.input.fire;
      await live(60);
      key("Digit4");
      c.dispatchEvent(new MouseEvent("mousedown", { button: 2, bubbles: true }));
      await live(10);
      o.aim = G.p.aim > 0;
      dispatchEvent(new MouseEvent("mouseup", { button: 2 }));
      await live(20);
      o.aim2 = G.p.aim > 0;
      key("Digit1");
      const d = G.camD;
      c.dispatchEvent(new WheelEvent("wheel", { deltaY: 100 }));
      o.w = G.camD > d;
      c.dispatchEvent(new WheelEvent("wheel", { deltaY: -100 }));
      return o;
    },
    (x) => x.atk && !x.f && x.aim && !x.aim2 && x.w,
  );
  await T(
    "in a car: E gets in, W drives, D turns right, Space brakes, S reverses, H horn, E gets out",
    async () => {
      const o = {};
      await tp(300, 440);
      alone();
      const r = G.w.roads.filter((r) => r.kind === 0 && r.one && r.len > 90).sort((a, b) => b.len - a.len)[0],
        q = G.w.along(r, 20, 1),
        v = G.addVehicle("hatch", q.x, q.z, Math.atan2(q.dx, q.dz));
      v.keep = 1;
      await G.w.ensure(q.x, q.z);
      G.p.x = q.x + Math.cos(v.yaw) * 1.6;
      G.p.z = q.z - Math.sin(v.yaw) * 1.6;
      G.p.y = v.y;
      await live(20);
      key("KeyE");
      await live(5);
      o.in = G.p.veh === v;
      kd("KeyW");
      await live(150);
      o.v = +(v.v * 3.6).toFixed(0);
      const y = v.yaw;
      kd("KeyD");
      await live(25);
      o.turn = +(v.yaw - y).toFixed(2);
      ku("KeyD");
      ku("KeyW");
      kd("Space");
      await live(150);
      o.stop = +(v.v * 3.6).toFixed(0);
      ku("Space");
      kd("KeyS");
      await live(120);
      o.rev = +(v.v * 3.6).toFixed(0);
      ku("KeyS");
      await live(60);
      key("KeyH");
      o.h = G.honked === G.t;
      key("ShiftLeft");
      await live(2);
      key("ShiftLeft");
      o.auto = G.input.auto || 0;
      key("KeyE");
      await live(5);
      o.out = !G.p.veh;
      G.removeVehicle(v);
      return o;
    },
    (x) => x.in && x.v > 25 && x.turn < -0.05 && x.stop < x.v * 0.6 && x.rev < -3 && x.h && !x.auto && x.out,
  );
  await T(
    "gamepad does the same: walk, run on, look, get in, gas, brake, menus",
    async () => {
      const P = {
        connected: true,
        mapping: "standard",
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      };
      navigator.getGamepads = () => [P];
      const b = async (i, n = 3) => {
          P.buttons[i] = { pressed: true, value: 1 };
          await live(n);
          P.buttons[i] = { pressed: false, value: 0 };
          await live(2);
        },
        o = {};
      await tp(300, 440);
      alone();
      await live(20);
      P.axes[1] = -0.6;
      await live(40);
      o.walk = +G.p.sp.toFixed(1);
      P.axes[1] = -1;
      await live(50);
      o.run = +G.p.sp.toFixed(1);
      P.axes[1] = 0;
      await live(40);
      o.stop = +G.p.sp.toFixed(1);
      await b(10);
      await live(50);
      o.auto = +G.p.sp.toFixed(1);
      await b(10);
      await live(50);
      o.auto2 = +G.p.sp.toFixed(1);
      const y = G.camYaw;
      P.axes[2] = 1;
      await live(20);
      P.axes[2] = 0;
      o.look = +(G.camYaw - y).toFixed(2);
      const v = G.addVehicle("hatch", G.p.x + 1.8, G.p.z, G.p.yaw);
      v.keep = 1;
      await live(10);
      await b(3);
      o.in = !!G.p.veh;
      P.buttons[7] = { pressed: true, value: 1 };
      await live(100);
      o.gas = +(v.v * 3.6).toFixed(0);
      P.buttons[7] = { pressed: false, value: 0 };
      P.buttons[6] = { pressed: true, value: 1 };
      await live(60);
      o.brake = +(v.v * 3.6).toFixed(0);
      P.buttons[6] = { pressed: false, value: 0 };
      P.buttons[7] = { pressed: true, value: 1 };
      kd("KeyD");
      await live(5);
      navigator.getGamepads = () => [];
      dispatchEvent(new Event("gamepaddisconnected"));
      await live(5);
      o.lost = [G.input.x, G.input.y];
      ku("KeyD");
      navigator.getGamepads = () => [P];
      P.buttons[7] = { pressed: false, value: 0 };
      await live(80);
      await b(3);
      o.out = !G.p.veh;
      G.removeVehicle(v);
      await b(13);
      o.menu = document.getElementById("garage").classList.contains("on");
      await b(13);
      await b(0);
      await live(3);
      o.emote = G.p.emote?.k;
      G.p.emote = null;
      await b(9);
      o.pause = document.getElementById("pausep").classList.contains("on");
      await new Promise((r) => setTimeout(r, 400));
      await b(1);
      o.resume = !document.getElementById("pausep").classList.contains("on");
      navigator.getGamepads = () => [];
      return o;
    },
    (x) =>
      x.walk > 1.3 &&
      x.walk < 3 &&
      x.run > 6 &&
      x.stop < 0.3 &&
      x.auto > 6 &&
      x.auto2 < 0.3 &&
      x.look < -0.4 &&
      x.in &&
      x.gas > 7 &&
      x.brake < x.gas - 5 &&
      x.lost[0] === 1 &&
      !x.lost[1] &&
      x.out &&
      x.menu &&
      x.emote &&
      x.pause &&
      x.resume,
  );
  await T(
    "a menu that opens and closes quickly never leaves the pause screen behind",
    async () => {
      const o = [];
      for (let i = 0; i < 4; i++) {
        key("KeyG");
        UIX.closeGarage();
        key("KeyP");
        key("KeyP");
        await new Promise((r) => setTimeout(r, 120));
        await live(3);
        o.push(document.getElementById("pausep").classList.contains("on"));
      }
      return o;
    },
    (x) => !x.some(Boolean),
  );
  await T(
    "every key in every situation: nothing breaks",
    async () => {
      const K = [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ShiftLeft",
          "Space",
          "KeyE",
          "KeyF",
          "KeyC",
          "KeyV",
          "KeyB",
          "KeyP",
          "KeyP",
          "KeyG",
          "Escape",
          "KeyT",
          "KeyT",
          "KeyH",
          "KeyR",
          "KeyN",
          "KeyN",
          "KeyQ",
          "KeyJ",
          "Digit1",
          "Digit2",
          "Digit3",
          "Digit4",
          "Digit5",
          "Digit0",
          "Enter",
          "KeyM",
          "KeyM",
          "Tab",
          "Tab",
          "KeyX",
          "F5",
        ],
        done = [];
      const S = {
        foot: async () => {},
        bike: async () => {
          const v = G.addVehicle("bike", G.p.x + 1, G.p.z, 0);
          v.keep = 1;
          G.enter(v);
        },
        tractor: async () => {
          const v = G.addVehicle("tractor", G.p.x + 2, G.p.z, 0);
          v.keep = 1;
          G.enter(v);
        },
        talk: async () => {
          const o = G.addPed(G.p.x, G.p.z + 1.4, 1);
          G.talk.start(o);
        },
        swim: async () => {
          await tp(-450, -1330, 170);
        },
        jetski: async () => {
          await tp(-413, -1312, 170);
          const v = G.addVehicle("jetski", -413, -1312, 0);
          v.keep = 1;
          G.enter(v);
        },
        room: async () => {
          const q = G.places.list.find((q) => q.k === "eat");
          await tp(q.x, q.z);
          G.places.enter("eat", q);
        },
        clothes: async () => {
          const q = G.places.list.find((q) => q.k === "clothes");
          await tp(q.x, q.z);
          G.places.enter("clothes", q);
        },
        down: async () => {
          G.tumble(3, 2, 0);
        },
        animal: async () => {
          const a = near("elephant");
          await tp(a.x + 2, a.z);
          G.mount(a);
        },
      };
      for (const s in S) {
        for (const k of K) {
          await tp(300, 440);
          if (G.places.room) {
            G.places.leave();
          }
          if (G.talk.o) G.talk.end();
          UIX.closeGarage();
          if (document.getElementById("map").classList.contains("on")) key("KeyM");
          if (document.getElementById("pausep").classList.contains("on")) document.getElementById("resume").click();
          if (G.phone.on) G.phone.toggle();
          await S[s]();
          FRAME(17);
          kd(k);
          for (let i = 0; i < 4; i++) FRAME(17);
          ku(k);
          FRAME(17);
          if (![G.p.x, G.p.y, G.p.z].every(Number.isFinite)) return s + " " + k;
        }
        done.push(s);
        await new Promise((r) => setTimeout(r, 1));
      }
      return [done.length, [...new Set(err)].slice(0, 4)];
    },
    (x) => x[0] === 10 && !x[1].length,
  );
});
