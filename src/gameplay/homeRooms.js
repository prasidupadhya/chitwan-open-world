// Your bedroom and garage.

import * as THREE from "three";
import { rs, tileT } from "./interiors.js";
import { outfits } from "./outfits.js";
import { night } from "../render/sharedUniforms.js";
import { ball, box, cyl } from "../vehicles/carBodies.js";
import { makeVehicle } from "../vehicles/makeVehicle.js";
import { vehicle } from "../ui/stage.js";
import { VEH } from "../vehicles/vehicleData.js";
import { factsOf } from "./shopRooms.js";
import { std } from "../world/home.js";
import { cv, plankT } from "../world/homeTextures.js";
import { rngOf } from "../world/world.js";

export const HomeRooms = {
  tv(R, x, y, z, ry) {
    const { K } = R;
    K.put("black", box(1.02, 0.62, 0.06), x, y, z, 0, ry);
    const t = R.board(0.94, 0.54, x - 0.05, y, z, ry, null, 256),
      c = t.image,
      k = c.getContext("2d");
    let n = 0;
    R.anim.push((T) => {
      if (T - n < 0.25) return;
      n = T;
      k.fillStyle = "#2f7d3a";
      k.fillRect(0, 0, c.width, c.height);
      k.fillStyle = "#3b8f46";
      for (let i = 0; i < 6; i += 2) k.fillRect(i * 43, 0, 43, 150);
      k.strokeStyle = "#fff";
      k.strokeRect(90, 40, 80, 70);
      for (let i = 0; i < 9; i++) {
        k.fillStyle = i % 2 ? "#d22" : "#fff";
        k.fillRect(128 + Math.sin(T * 0.7 + i * 2) * 110, 74 + Math.cos(T * 0.9 + i * 3) * 55, 6, 10);
      }
      k.fillStyle = "#111c";
      k.fillRect(0, 0, 100, 18);
      k.fillStyle = "#fff";
      k.font = "bold 13px sans-serif";
      k.fillText("NEP 2 - 1 BHU", 6, 13);
      t.needsUpdate = true;
    });
  },

  poster(R, x, y, z, ry, i) {
    R.board(
      0.72,
      0.95,
      x + Math.sin(ry) * 0.02,
      y,
      z + Math.cos(ry) * 0.02,
      ry,
      (c, W, H) => {
        const s = c.createLinearGradient(0, 0, 0, H);
        [
          ["#f6a04d", "#5b2a6b"],
          ["#8fd0f0", "#e9f4f8"],
          ["#f7d774", "#c23b2e"],
        ][i].forEach((q, k) => s.addColorStop(k, q));
        c.fillStyle = s;
        c.fillRect(0, 0, W, H);
        c.fillStyle = ["#2b1838", "#7a93a8", "#7b1717"][i];
        c.beginPath();
        c.moveTo(0, H * 0.72);
        for (let k = 0; k <= 8; k++) c.lineTo((W * k) / 8, H * (0.72 - (k % 2 ? 0.28 : 0.1) - (k === 4 ? 0.12 : 0)));
        c.lineTo(W, H);
        c.lineTo(0, H);
        c.fill();
        c.fillStyle = "#fff";
        c.textAlign = "center";
        c.font = `bold ${W * 0.13}px 'Yatra One','Noto Sans Devanagari',serif`;
        c.fillText(["चितवन", "हिमाल", "नमस्ते"][i], W / 2, H * 0.9);
      },
      256,
    );
  },

  // ---------- your room and your garage ----------
  mk_room() {
    const R = this.shell(7.4, 7.6, 3.1, plankT([164, 118, 78], 8, "rgba(40,20,8,.55)"), 0xf1ede4, null),
      { K, mesh } = R,
      W = 3.7;
    R.start = [0.3, 2.9]; // bright walls, wooden floor, one side all window
    {
      // the window: garden, town and hills, lit like the hour outside
      const v = cv(1024, 512, (c) => {
          const q = c.createLinearGradient(0, 0, 0, 300);
          q.addColorStop(0, "#5f9ed8");
          q.addColorStop(1, "#dfeaf0");
          c.fillStyle = q;
          c.fillRect(0, 0, 1024, 512);
          const r = rngOf(21);
          for (const [col, y, a, f] of [
            ["#ffffff", 214, 74, 9],
            ["#90a6bd", 246, 34, 6],
            ["#64826f", 276, 22, 5],
            ["#3f6340", 306, 14, 14],
          ]) {
            c.fillStyle = col;
            c.beginPath();
            c.moveTo(0, 512);
            for (let x = 0; x <= 1024; x += 9) {
              const n =
                Math.sin(x * 0.0052 + f) * 0.5 +
                Math.sin(x * 0.0137 + f * 2.3) * 0.3 +
                Math.sin(x * 0.031 + f * 5.1) * 0.14 +
                Math.sin(x * 0.083 + f) * 0.07;
              c.lineTo(x, y - a * (0.45 + n * 0.62) - r() * a * 0.07);
            }
            c.lineTo(1024, 512);
            c.fill();
          }
          for (let i = 0; i < 26; i++) {
            const x = r() * 1024,
              w = 26 + r() * 46,
              h = 16 + r() * 38;
            c.fillStyle = ["#e4d9c4", "#d8a78e", "#cfd8d4", "#c98f6d", "#efe9dc"][i % 5];
            c.fillRect(x, 338 - h, w, h + 14);
            c.fillStyle = "#39474f";
            for (let k = 0; k < w - 9; k += 11)
              for (let e = 5; e < h - 5; e += 13) c.fillRect(x + 4 + k, 338 - h + e, 6, 7);
          }
          c.fillStyle = "#e9e6df";
          c.fillRect(0, 348, 1024, 34);
          c.fillStyle = "#8a5a34";
          for (let i = 0; i < 4; i++) c.fillRect(0, 336 + i * 5, 1024, 3);
          c.fillStyle = "#6c8c3c";
          c.fillRect(0, 380, 1024, 132);
          for (let i = 0; i < 700; i++) {
            c.fillStyle = `rgba(${60 + r() * 60},${100 + r() * 60},40,.4)`;
            c.fillRect(r() * 1024, 384 + r() * 128, 2, 5);
          }
          for (let i = 0; i < 240; i++) {
            const x = r() * 1024,
              y = 366 + r() * 26;
            c.fillStyle = r() < 0.3 ? "#d6417f" : `rgb(${50 + r() * 40},${96 + r() * 50},44)`;
            c.beginPath();
            c.arc(x, y, 5 + r() * 7, 0, 7);
            c.fill();
          }
          c.fillStyle = "#3fa9bd";
          c.beginPath();
          c.moveTo(180, 512);
          c.lineTo(330, 418);
          c.lineTo(720, 418);
          c.lineTo(860, 512);
          c.fill();
          c.strokeStyle = "#a46f42";
          c.lineWidth = 10;
          c.stroke();
        }),
        m = new THREE.MeshBasicMaterial({ map: v }),
        q = mesh(new THREE.PlaneGeometry(5.2, 2.6), m, { cast: false });
      q.position.set(-W + 0.02, 1.42, 3.9);
      q.rotation.y = Math.PI / 2;
      const f = () => {
        const n = 1 - night.value;
        m.color.setRGB(0.05 + n * 1.05, 0.07 + n * 1.03, 0.15 + n * 0.95);
      };
      f();
      R.anim.push(f);
      for (const z of [1.3, 2.6, 3.9, 5.2, 6.5]) K.put("char", box(0.07, 2.66, 0.06, 0.01), -W + 0.05, 1.42, z);
      for (const y of [0.12, 2.74]) K.put("char", box(0.07, 0.07, 5.26, 0.01), -W + 0.05, y, 3.9);
      for (const z of [1.02, 6.78])
        for (let i = 0; i < 5; i++)
          K.put("cush", cyl(0.05, 0.055, 2.7, 10), -W + 0.15, 1.42, z + (z > 4 ? -1 : 1) * i * 0.085);
      K.put("char", cyl(0.014, 0.014, 6, 8), -W + 0.15, 2.8, 3.9, Math.PI / 2);
    }
    // the bed on its platform, in front of teak slats with a line of light above
    for (let i = 0; i < 52; i++) K.put("teak", box(0.06, 2.5, 0.04, 0.006), -2.55 + i * 0.092, 1.3, 7.55);
    K.put("bulb", box(4.7, 0.03, 0.03, 0.004), -0.2, 2.62, 7.52);
    K.put("teak", box(2.5, 0.16, 2.4, 0.02), -1.2, 0.16, 6.28);
    K.put("white", box(1.92, 0.24, 2.05, 0.07), -1.2, 0.36, 6.35);
    K.put("sofa", box(1.98, 0.1, 1.3, 0.045), -1.2, 0.47, 5.98);
    K.put("clay", box(2, 0.045, 0.42, 0.02), -1.2, 0.53, 5.6);
    for (const x of [-1.66, -0.74]) {
      K.put("cush", box(0.7, 0.15, 0.42, 0.07), x, 0.57, 7.02, -0.35);
      K.put("clay", box(0.38, 0.12, 0.36, 0.055), x, 0.68, 6.78, -0.6);
    }
    K.put("teak", box(2.3, 0.8, 0.1, 0.03), -1.2, 0.66, 7.45);
    for (const x of [-2.62, 0.24]) {
      K.put("teak", box(0.44, 0.06, 0.42, 0.012), x, 0.46, 7.2);
      K.put("char", cyl(0.16, 0.16, 0.02, 18), x, 0.5, 7.2);
      K.put("lamp2", ball(0.12, 0.12, 0.12), x, 0.64, 7.2);
    }
    R.solid(-2.9, 5.05, 0.5, 7.6, 0.75);
    // wardrobe with sliding doors, one of them a mirror
    K.put("char", box(2.3, 2.5, 0.62, 0.01), 2.5, 1.25, 7.26);
    K.put("white", box(1.12, 2.4, 0.03, 0.006), 1.92, 1.25, 6.93);
    K.put("glass", box(1.12, 2.4, 0.03, 0.006), 3.07, 1.25, 6.95);
    for (const x of [2.42, 2.55]) K.put("gold", box(0.02, 0.6, 0.03, 0.006), x, 1.2, 6.91);
    R.solid(1.35, 6.9, 3.7, 7.6, 2.4);
    // desk with the laptop, shelves over it
    K.put("teak", box(1.8, 0.05, 0.66, 0.01), W - 0.36, 0.75, 3.2, 0, Math.PI / 2);
    for (const z of [2.36, 4.04]) K.put("char", box(0.56, 0.72, 0.04, 0.006), W - 0.36, 0.37, z);
    K.put("black", box(0.34, 0.018, 0.24, 0.006), W - 0.42, 0.79, 3.2, 0, Math.PI / 2);
    K.put("black", box(0.34, 0.22, 0.014, 0.005), W - 0.27, 0.905, 3.2, 0, Math.PI / 2);
    K.put("clay", cyl(0.05, 0.04, 0.1, 14), W - 0.3, 0.83, 3.75);
    for (let i = 0; i < 3; i++)
      K.put("steel", cyl(0.004, 0.004, 0.16, 5), W - 0.3 + i * 0.015, 0.9, 3.74 + i * 0.012, 0.1 * i, 0, 0.1);
    R.solid(W - 0.72, 2.25, W, 4.15, 0.8);
    K.put("sofa", box(0.46, 0.07, 0.46, 0.03), 2.45, 0.47, 3.2);
    K.put("sofa", box(0.06, 0.5, 0.44, 0.025), 2.2, 0.78, 3.2, 0, 0, 0.08);
    K.put("char", cyl(0.03, 0.03, 0.4, 8), 2.45, 0.24, 3.2);
    for (let i = 0; i < 5; i++)
      K.put(
        "char",
        box(0.28, 0.03, 0.04, 0.008),
        2.45 + Math.cos(i * 1.257) * 0.13,
        0.05,
        3.2 + Math.sin(i * 1.257) * 0.13,
        0,
        -i * 1.257,
      );
    for (const y of [1.55, 1.95]) {
      K.put("teak", box(0.24, 0.035, 1.7, 0.006), W - 0.12, y, 3.2);
      for (let i = 0; i < 11; i++)
        if (((i * 7 + y * 20) | 0) % 5)
          K.put(
            ["cloth1", "clay", "cush", "cloth3", "sofa"][(i + ((y * 10) | 0)) % 5],
            box(0.15, 0.2 + ((i * 3) % 4) * 0.02, 0.035 + (i % 3) * 0.008, 0.004),
            W - 0.13,
            y + 0.125 + ((i * 3) % 4) * 0.01,
            2.5 + i * 0.07,
          );
      K.put("clay", ball(0.07, 0.08, 0.07), W - 0.13, y + 0.09, 3.8);
    }
    {
      const q = mesh(
        new THREE.PlaneGeometry(2.9, 2),
        std(0xffffff, 0.98, 0, {
          map: cv(256, 176, (c) => {
            const r = rngOf(5);
            c.fillStyle = "#d9cfbd";
            c.fillRect(0, 0, 256, 176);
            c.strokeStyle = "#a8563a";
            c.lineWidth = 5;
            c.strokeRect(10, 10, 236, 156);
            for (let i = 0; i < 7; i++) {
              c.fillStyle = i % 2 ? "#33454c" : "#a8563a";
              const x = 40 + i * 29;
              c.beginPath();
              c.moveTo(x, 58);
              c.lineTo(x + 13, 88);
              c.lineTo(x, 118);
              c.lineTo(x - 13, 88);
              c.fill();
            }
            for (let i = 0; i < 6000; i++) {
              c.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},.05)`;
              c.fillRect(r() * 256, r() * 176, 1, 3);
            }
          }),
        }),
        { cast: false },
      );
      q.rotation.x = -Math.PI / 2;
      q.position.set(-0.9, 0.012, 3.7);
    }
    K.put("clay", cyl(0.2, 0.15, 0.36, 16), 1, 0.18, 7.1);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4;
      K.put(
        "leafy",
        new THREE.SphereGeometry(1, 8, 5).scale(0.07, 0.012, 0.3),
        1 + Math.cos(a) * 0.22,
        0.72 + (i % 4) * 0.12,
        7.1 + Math.sin(a) * 0.16,
        -0.7 * Math.sin(a),
        a,
        0.5 * Math.cos(a),
      );
    }
    this.tv(R, -2, 1.55, 0.1, 0);
    K.put("teak", box(1.9, 0.34, 0.36, 0.012), -2, 0.3, 0.24);
    R.solid(-2.95, 0, -1.05, 0.44, 0.5);
    this.poster(R, 2.2, 1.7, 0.03, 0, 0);
    R.fan(0, 3.7);
    R.tube(0, 3.7, 1.2, Math.PI / 2);
    R.spots.push(
      { x: 2.4, z: 6.3, r: 1.05, t: "Open your wardrobe", f: () => this.wardrobe() },
      { x: -0.3, z: 4.55, r: 1.05, t: "Sleep until morning", f: () => this.sleep() },
      { x: 2.1, z: 3.2, r: 0.85, t: "Check your laptop", f: () => this.laptop() },
    );
    return R.done();
  },

  sleep() {
    const { g } = this,
      p = g.p;
    g.ui.fade(true);
    const f = () => {
      g.time = 7;
      p.hp = p.stam = 100;
      g.ui.fade(false);
      g.ui.toast("Good morning. Health restored and game saved.");
      g.ui.save?.();
    };
    g.ui.instant ? f() : setTimeout(f, 700);
  },

  laptop() {
    const { g } = this,
      m = g.ms,
      d = m?.done.size || 0,
      n = m?.defs.length || 0;
    g.ui.menu(
      "Laptop",
      `Bank balance ${rs(g.p.money)}. Jobs done ${d} of ${n}. Places found ${m?.found.size || 0}. Vehicles ${g.home.count()}. Outfits ${outfits(g.p.who).filter((o) => !o.p || this.own.has(o.id)).length} of ${outfits(g.p.who).length}.`,
      [
        { n: "Show the nearest car showroom", icon: "car" },
        { n: "Show the nearest bike showroom", icon: "bike" },
        { n: "Show the nearest place to eat", icon: "food" },
        { n: "Show the nearest clothes shop", icon: "shirt" },
      ],
      (i) => {
        const k = ["cars", "bikes", "eat", "clothes"][i],
          q = this.list.filter((q) => q.k === k).sort((a, b) => g.dist(a) - g.dist(b))[0];
        if (q) {
          g.ui.setWay([q.x, q.z]);
          g.ui.toast(`${q.n} is marked on your map.`);
        }
      },
    );
  },

  mk_garage(at) {
    const cars = this.g.home.gather(),
      n = Math.max(6, cars.length),
      cols = Math.ceil(n / 2),
      R = this.shell(cols * 3.4 + 2, 14, 3.6, tileT("#8d9091", "#7f8283"), 0xdfe1e0, 0x3a4247),
      { K } = R;
    R.light = [0, 3.5, 7];
    R.power = 50;
    R.signBg = "#14463b";
    R.sign = R.board(3.4, 0.7, 0, 2.9, 13.96, Math.PI);
    const take = (c) =>
        this.leave(() => {
          const j = this.g.home.cars.indexOf(c);
          if (j < 0) return;
          const v = this.g.home.bring(j);
          this.g.enter(v);
        }),
      shots = [];
    cars.forEach((c, i) => {
      const x = ((i >> 1) - (cols - 1) / 2) * 3.4,
        back = i % 2,
        z = back ? 10.6 : 4.1,
        s = VEH[c.k],
        m = makeVehicle(c.k, c.sd);
      m.position.set(x, 0, z);
      m.rotation.y = back ? Math.PI : 0;
      R.in.add(m);
      R.solid(x - s.W / 2 - 0.05, z - s.L / 2, x + s.W / 2 + 0.05, z + s.L / 2, 1.4);
      R.spots.push({
        x,
        z,
        r: s.L / 2 + 0.75,
        t: `Drive the ${s.n}`,
        f: () => take(c),
      });
      shots.push([m, s, { turns: false, yaw: (back ? Math.PI : 0) + 0.5 }]);
    });
    if (cars.length)
      R.spots.push({
        x: -R.w / 2 + 1.5,
        z: 7.3,
        r: 1,
        pri: 1,
        t: "Choose a vehicle",
        f: () => {
          const views = shots.map((a) => vehicle(...a));
          this.g.ui.menu(
            "Your garage",
            cars.length > 1 ? `${cars.length} vehicles. Which one today?` : "Ready when you are.",
            cars.map((c) => ({ n: VEH[c.k].n, icon: VEH[c.k].two ? "bike" : "car", facts: factsOf(VEH[c.k]) })),
            (i) => take(cars[i]),
            { ok: "Drive it", stage: views[0], look: (i) => this.g.ui.stage.open(views[i]) },
          );
        },
      });
    for (let i = 0; i <= cols; i++) {
      const x = (i - cols / 2) * 3.4;
      for (const z of [4.1, 10.6]) {
        const q = R.mesh(new THREE.PlaneGeometry(0.08, 5), std(0xe8c33a, 0.7), { cast: false });
        q.rotation.x = -Math.PI / 2;
        q.position.set(x, 0.012, z);
      }
    }
    K.put("maroon", box(1.6, 0.9, 0.5, 0.02), -R.w / 2 + 0.5, 0.45, 7.3, 0, Math.PI / 2);
    for (let i = 0; i < 8; i++)
      K.put("steel", box(0.03, 0.3 + (i % 3) * 0.08, 0.02, 0.005), -R.w / 2 + 0.06, 1.7, 6.6 + i * 0.19);
    for (let i = 0; i < 3; i++)
      K.put(
        "rubber",
        new THREE.TorusGeometry(0.26, 0.1, 10, 22).rotateX(Math.PI / 2),
        R.w / 2 - 0.5,
        0.11 + i * 0.2,
        7.4,
      );
    R.solid(-R.w / 2, 6.4, -R.w / 2 + 0.85, 8.2, 1);
    R.solid(R.w / 2 - 0.9, 7, R.w / 2, 7.8, 0.7);
    for (let x = -R.w / 2 + 2; x < R.w / 2; x += 3.2) for (const z of [3.5, 10]) R.tube(x, z, 1.8, Math.PI / 2);
    if (!cars.length) R.spots.push({ x: 0, z: 5, r: 4, t: "", f: () => {} });
    return R.done();
  },
};
