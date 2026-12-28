// What each dish looks like on the table.

import * as THREE from "three";
import { ball, cyl, tube } from "../vehicles/carBodies.js";
import { std } from "../world/home.js";
import { TAU } from "../world/world.js";

// ---------- what is on the plate ----------
export const PM = {
  naan: std(0xe3c38e, 0.8),
  curry: std(0xd9692a, 0.3),
  saffron: std(0xe8a92e, 0.8),
  choco: std(0x3b2016, 0.55),
  creamy: std(0xfbf4e4, 0.5),
  pink: std(0xe88a9a, 0.5),
  cheese: std(0xf3c64e, 0.4),
  crust: std(0xc98a42, 0.8),
  sauceR: std(0xb8250f, 0.3),
  green: std(0x5fa03a, 0.7),
  carrot: std(0xe8742a, 0.6),
  nori: std(0x17241c, 0.6),
  salmon: std(0xf08a5e, 0.4),
  tofu: std(0xf3e8c8, 0.5),
  shell: std(0x3c3a2c, 0.35),
  fishy: std(0xb8863c, 0.5),
  pastry: std(0xd89c4c, 0.6),
  egg: std(0xf6d56a, 0.5),
  tandR: std(0xb8381a, 0.5),
  syrup: std(0xe8871c, 0.15),
  brown: std(0x6e2c14, 0.25),
  sausage: std(0xa8321f, 0.3),
  liqTea: std(0xa8703a, 0.15),
  liqCoffee: std(0x2a160c, 0.12),
  liqLatte: std(0xb98a5c, 0.3),
  liqLemon: new THREE.MeshStandardMaterial({ color: 0xe9f0c0, roughness: 0.08, transparent: true, opacity: 0.75 }),
  liqMint: new THREE.MeshStandardMaterial({ color: 0xb8dc98, roughness: 0.08, transparent: true, opacity: 0.8 }),
  liqCola: std(0x240c08, 0.08),
  liqWhite: std(0xf6f0e2, 0.3),
  liqShake: std(0xbfa692, 0.4),
};

const glass = (K, liq, tall, top) => {
  const r = tall ? 0.034 : 0.036,
    h = tall ? 0.15 : 0.095;
  K.put("glassy", cyl(r, r * 0.8, h, 18), 0, h / 2 + 0.002, 0);
  if (top) top(h);
  K.put(liq, cyl(r * 0.9, r * 0.74, h * 0.82, 16), 0, h * 0.44, 0);
};

const mug = (K, foam, liq) => {
  K.put("white", cyl(0.062, 0.05, 0.008, 22), 0, 0.004, 0);
  K.put("white", cyl(0.041, 0.03, 0.066, 20), 0, 0.042, 0);
  K.put("white", new THREE.TorusGeometry(0.019, 0.005, 6, 14), 0.052, 0.044, 0);
  K.put(foam, cyl(0.037, 0.037, 0.004, 20), 0, 0.0745, 0);
  K.put(liq, cyl(0.0368, 0.0368, 0.003, 20), 0, 0.073, 0);
};

const spread = (K, m, n, R, y, f, s = 0) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + s,
        r = R * Math.sqrt((i + 0.5) / n);
      K.put(m, f(i), Math.cos(a) * r, y + ((n - i) / n) * 0.012, Math.sin(a) * r, i * 1.3, i * 2.1, 0);
    }
  },
  chunk =
    (a, b = a, c = a) =>
    () =>
      new THREE.BoxGeometry(a, b, c),
  blob =
    (a, b = a, c = a) =>
    () =>
      ball(a, b, c, 8);

const wedge = (K, body, top) => {
    for (let i = 0; i < 3; i++)
      K.put(
        i % 2 ? "creamy" : body,
        new THREE.CylinderGeometry(0.11, 0.11, 0.022, 10, 1, false, 0, 0.62),
        -0.045,
        0.031 + i * 0.022,
        -0.045,
      );
    K.put(top, new THREE.CylinderGeometry(0.111, 0.111, 0.006, 10, 1, false, 0, 0.62), -0.045, 0.095, -0.045);
    K.put("sauceR", ball(0.012, 0.012, 0.012, 10), 0.0, 0.108, 0.02);
  },
  pizza = (K, bits) => {
    K.put("crust", cyl(0.155, 0.15, 0.014, 36), 0, 0.026, 0);
    K.put("sauceR", cyl(0.142, 0.142, 0.004, 36), 0, 0.034, 0);
    K.put("cheese", cyl(0.136, 0.136, 0.004, 30), 0, 0.037, 0);
    for (const [m, n, g] of bits) spread(K, m, n, 0.12, 0.041, g, n);
  },
  sticks = (K, m, n, R) => {
    for (const o of [-0.034, 0.034]) {
      K.put("wood", cyl(0.003, 0.003, 0.26, 5), 0, 0.035, o, 0, 0, Math.PI / 2);
      for (let i = 0; i < n; i++)
        K.put(Array.isArray(m) ? m[i % m.length] : m, ball(R, R * 0.85, R, 9), -0.08 + i * (0.16 / (n - 1)), 0.037, o);
    }
  },
  bread = (K, x, z, m = "naan") => {
    K.put(m, ball(0.075, 0.007, 0.05, 18), x, 0.028, z, 0, 0.5);
    K.put(m, ball(0.07, 0.007, 0.05, 18), x + 0.01, 0.036, z - 0.01, 0, -0.2);
  };

const P = {
  thakali: (K, h) => {
    h.dish(0.18);
    K.put("rice", ball(0.07, 0.045, 0.07, 16), 0, 0.02, 0);
    [
      ["choco", 0.4],
      ["leafy", 1.45],
      ["meat", 2.5],
      ["achar", 3.55],
      ["juju", 4.6],
      ["fried", 5.65],
    ].forEach(([m, a]) => h.cup(a, 0.132, m));
    K.put("cheese", ball(0.014, 0.006, 0.014, 10), 0, 0.066, 0);
  },
  vegdal: (K, h) => {
    h.dish(0.17);
    K.put("rice", ball(0.075, 0.05, 0.075, 16), 0, 0.02, 0);
    [
      ["tea", 0.6],
      ["leafy", 1.9],
      ["saffron", 3.2],
      ["achar", 4.5],
    ].forEach(([m, a]) => h.cup(a, 0.124, m));
  },
  sukuti: (K, h) => {
    h.dish(0.13);
    spread(K, "meat", 26, 0.075, 0.032, chunk(0.034, 0.007, 0.01));
    spread(K, "pink", 9, 0.07, 0.046, chunk(0.024, 0.003, 0.006));
    spread(K, "green", 9, 0.07, 0.046, chunk(0.014, 0.004, 0.008), 1);
  },
  ghonghi: (K, h) => {
    h.bowl("achar", 0.125);
    spread(K, "shell", 30, 0.09, 0.062, () => new THREE.ConeGeometry(0.012, 0.034, 9));
  },
  dhikri: (K, h) => {
    h.dish(0.15);
    for (let i = 0; i < 7; i++)
      K.put(
        "dough",
        new THREE.CapsuleGeometry(0.014, 0.075, 4, 10),
        -0.02 + (i > 3 ? 0.02 : 0),
        0.036 + (i > 3 ? 0.024 : 0),
        -0.055 + (i % 4) * 0.034,
        Math.PI / 2,
        1.57,
      );
    h.cup(0.4, 0.115, "achar");
  },
  fish: (K, h) => {
    h.dish(0.18);
    K.put("rice", ball(0.065, 0.04, 0.07, 16), -0.07, 0.02, 0);
    K.put("curry", cyl(0.07, 0.065, 0.01, 22), 0.07, 0.024, 0);
    for (const o of [-0.03, 0.02]) K.put("fishy", ball(0.045, 0.014, 0.02, 12), 0.07, 0.036, o, 0, 0.3);
    spread(K, "green", 8, 0.05, 0.04, chunk(0.01, 0.003, 0.006));
  },
  fishfry: (K, h) => {
    h.dish(0.15);
    for (let i = 0; i < 6; i++) {
      const z = -0.07 + i * 0.028;
      K.put("fishy", ball(0.055, 0.012, 0.015, 12), 0, 0.034, z, 0, 0.1);
      K.put("fishy", new THREE.ConeGeometry(0.018, 0.028, 4).rotateZ(Math.PI / 2), -0.062, 0.034, z + 0.006);
    }
    K.put("cheese", ball(0.016, 0.012, 0.016, 8), 0.1, 0.034, 0.06);
  },
  chatamari: (K, h) => {
    h.dish(0.15);
    K.put("dough", cyl(0.125, 0.125, 0.007, 32), 0, 0.028, 0);
    spread(K, "meat", 24, 0.09, 0.024, blob(0.009, 0.005, 0.009));
    K.put("egg", ball(0.026, 0.01, 0.026, 14), 0, 0.038, 0);
    spread(K, "green", 10, 0.1, 0.026, chunk(0.012, 0.003, 0.006));
  },
  bara: (K, h) => {
    h.dish(0.13);
    K.put("fried", cyl(0.075, 0.07, 0.016, 26), -0.03, 0.032, 0);
    K.put("fried", cyl(0.07, 0.066, 0.016, 26), 0.035, 0.044, 0.02);
    K.put("egg", ball(0.045, 0.006, 0.045, 16), 0.035, 0.054, 0.02);
  },
  choila: (K, h) => {
    h.dish(0.14);
    spread(K, "meat", 24, 0.07, 0.034, chunk(0.02, 0.014, 0.016));
    spread(K, "sauceR", 8, 0.07, 0.05, chunk(0.014, 0.003, 0.003));
    K.put("rice", ball(0.045, 0.02, 0.045, 12), 0.085, 0.024, 0.05);
  },
  pork: (K, h) => {
    h.dish();
    sticks(K, "tandR", 6, 0.021);
    K.put("creamy", cyl(0.02, 0.02, 0.008, 12), 0.1, 0.03, 0.09);
  },
  sausage: (K, h) => {
    h.dish(0.14);
    for (const o of [-0.028, 0.028]) {
      K.put("wood", cyl(0.003, 0.003, 0.24, 5), 0.03, 0.036, o, 0, 0, Math.PI / 2);
      K.put("sausage", new THREE.CapsuleGeometry(0.014, 0.11, 6, 12).rotateZ(Math.PI / 2), -0.02, 0.038, o);
    }
    K.put(
      "sauceR",
      tube(
        [
          [-0.07, 0.054, -0.028],
          [-0.03, 0.055, -0.024],
          [0.02, 0.054, -0.03],
        ],
        0.003,
        8,
      ),
    );
  },
  bbq: (K, h) => {
    h.dish(0.17);
    for (let i = 0; i < 4; i++)
      K.put("tandR", ball(0.034, 0.022, 0.026, 12), -0.05 + (i % 2) * 0.05, 0.038, -0.04 + (i >> 1) * 0.06, 0, i);
    spread(K, "cheese", 16, 0.05, 0.034, chunk(0.05, 0.008, 0.008));
    spread(K, "green", 10, 0.04, 0.03, chunk(0.024, 0.003, 0.014));
  },
  biryani: (K, h) => {
    h.dish(0.17);
    K.put("saffron", ball(0.105, 0.045, 0.095, 20), -0.01, 0.022, 0);
    spread(K, "rice", 60, 0.1, 0.052, blob(0.009, 0.003, 0.003));
    for (let i = 0; i < 3; i++)
      K.put("tandR", ball(0.024, 0.018, 0.02, 10), Math.cos(i * 2.1) * 0.045, 0.064, Math.sin(i * 2.1) * 0.04);
    K.put("creamy", ball(0.019, 0.016, 0.024, 12), 0.03, 0.07, 0.03);
    spread(K, "green", 12, 0.08, 0.058, chunk(0.01, 0.002, 0.006));
    h.cup(0.2, 0.14, "juju");
  },
  bchicken: (K, h) => {
    h.dish(0.18);
    K.put("steel", cyl(0.058, 0.05, 0.04, 22), -0.075, 0.035, 0);
    K.put("curry", cyl(0.054, 0.054, 0.008, 22), -0.075, 0.054, 0);
    for (let i = 0; i < 4; i++)
      K.put("tandR", ball(0.014, 0.01, 0.014, 8), -0.075 + Math.cos(i * 1.6) * 0.028, 0.06, Math.sin(i * 1.6) * 0.028);
    K.put("creamy", new THREE.TorusGeometry(0.022, 0.0025, 5, 20).rotateX(Math.PI / 2), -0.075, 0.0605, 0);
    bread(K, 0.07, 0);
  },
  tandoori: (K, h) => {
    h.dish(0.17);
    for (const [x, z, a] of [
      [-0.05, -0.03, 0.3],
      [0.03, 0.035, 2.2],
      [0.05, -0.05, 4],
    ]) {
      K.put("tandR", ball(0.042, 0.024, 0.03, 14), x, 0.04, z, 0, a);
      K.put(
        "creamy",
        cyl(0.005, 0.006, 0.05, 8),
        x + Math.cos(a) * 0.055,
        0.036,
        z - Math.sin(a) * 0.055,
        0,
        a,
        Math.PI / 2,
      );
    }
    spread(K, "pink", 8, 0.11, 0.024, () => new THREE.TorusGeometry(0.016, 0.002, 4, 14).rotateX(Math.PI / 2));
    h.cup(3.4, 0.125, "leafy");
  },
  paneer: (K, h) => {
    h.dish();
    for (const o of [-0.034, 0.034]) {
      K.put("wood", cyl(0.003, 0.003, 0.26, 5), 0, 0.037, o, 0, 0, Math.PI / 2);
      for (let i = 0; i < 7; i++)
        K.put(
          ["tofu", "green", "tandR"][i % 3],
          new THREE.BoxGeometry(i % 3 ? 0.008 : 0.028, 0.026, 0.028),
          -0.085 + i * 0.027,
          0.039,
          o,
        );
    }
  },
  paratha: (K, h) => {
    h.dish(0.16);
    for (let i = 0; i < 2; i++) {
      K.put("naan", cyl(0.11, 0.11, 0.008, 30), -0.02, 0.03 + i * 0.01, 0);
      spread(K, "fried", 16, 0.09, 0.028 + i * 0.01, blob(0.012, 0.001, 0.009), i);
    }
    h.cup(0.3, 0.125, "juju");
    h.cup(1.1, 0.125, "achar");
  },
  roll: (K, h) => {
    h.dish(0.14);
    for (const o of [-0.028, 0.028]) {
      K.put("naan", new THREE.CapsuleGeometry(0.021, 0.1, 5, 14).rotateZ(Math.PI / 2), -0.01, 0.044, o);
      K.put("paper", cyl(0.024, 0.022, 0.07, 16, 1, true).rotateZ(Math.PI / 2), -0.045, 0.044, o);
      for (let i = 0; i < 5; i++)
        K.put(
          ["tandR", "green", "pink"][i % 3],
          ball(0.007, 0.007, 0.007, 6),
          0.062,
          0.044 + Math.sin(i * 1.3) * 0.01,
          o + Math.cos(i * 1.3) * 0.01,
        );
    }
  },
  jeri: (K, h) => {
    h.dish(0.14);
    bread(K, -0.03, 0.01, "naan");
    for (let i = 0; i < 3; i++)
      for (const r of [0.034, 0.022, 0.011])
        K.put(
          "syrup",
          new THREE.TorusGeometry(r, 0.005, 6, 22).rotateX(Math.PI / 2),
          -0.02 + i * 0.03,
          0.046 + i * 0.008,
          -0.02 + i * 0.02,
        );
  },
  lalmohan: (K, h) => {
    h.bowl("syrup", 0.08);
    for (const [x, z] of [
      [-0.022, 0],
      [0.024, 0.008],
    ])
      K.put("brown", ball(0.023, 0.021, 0.023, 14), x, 0.068, z);
  },
  rasbari: (K, h) => {
    h.bowl("juju", 0.08);
    for (const [x, z] of [
      [-0.024, 0],
      [0.022, 0.014],
      [0.006, -0.028],
    ])
      K.put("creamy", ball(0.021, 0.019, 0.021, 14), x, 0.068, z);
  },
  barfi: (K, h) => {
    h.dish(0.12);
    for (let i = 0; i < 5; i++) {
      K.put(
        i % 2 ? "creamy" : "cheese",
        new THREE.BoxGeometry(0.034, 0.018, 0.034),
        Math.cos(i * 1.26) * 0.05,
        0.034,
        Math.sin(i * 1.26) * 0.05,
        0,
        0.78 + i,
      );
      K.put(
        "steel",
        new THREE.BoxGeometry(0.02, 0.001, 0.02),
        Math.cos(i * 1.26) * 0.05,
        0.044,
        Math.sin(i * 1.26) * 0.05,
        0,
        0.78 + i,
      );
    }
  },
  cake: (K, h) => {
    h.white(0.1);
    wedge(K, "choco", "choco");
  },
  cheesecake: (K, h) => {
    h.white(0.1);
    wedge(K, "tofu", "pink");
  },
  donut: (K, h) => {
    h.white(0.09);
    K.put("pastry", new THREE.TorusGeometry(0.036, 0.019, 12, 28).rotateX(Math.PI / 2), 0, 0.036, 0);
    K.put("pink", new THREE.TorusGeometry(0.036, 0.0185, 10, 28).rotateX(Math.PI / 2).scale(1, 0.8, 1), 0, 0.042, 0);
    spread(K, "cheese", 16, 0.05, 0.055, chunk(0.006, 0.002, 0.002));
  },
  puff: (K, h) => {
    h.white(0.1);
    for (let i = 0; i < 5; i++)
      K.put(
        "pastry",
        new THREE.BoxGeometry(0.1 - i * 0.006, 0.007, 0.07 - i * 0.005),
        0,
        0.022 + i * 0.0075,
        0,
        0,
        0.1 * i,
      );
  },
  bun: (K, h) => {
    h.white(0.1);
    for (let i = 0; i < 9; i++) {
      const a = -1.25 + (i / 8) * 2.5,
        r = 0.02 * Math.cos((i - 4) / 5.2);
      K.put("pastry", ball(r, r, 0.011, 10), Math.sin(a) * 0.05, 0.034, Math.cos(a) * 0.05 - 0.03, 0, a + 1.57);
    }
  },
  waffle: (K, h) => {
    h.white(0.125);
    K.put("pastry", cyl(0.09, 0.09, 0.018, 28), 0, 0.028, 0);
    for (let i = -3; i < 4; i++)
      for (const r of [0, 1.57])
        K.put(
          "crust",
          new THREE.BoxGeometry(0.16 - Math.abs(i) * 0.018, 0.006, 0.006),
          r ? i * 0.023 : 0,
          0.04,
          r ? 0 : i * 0.023,
          0,
          r,
        );
    K.put("creamy", ball(0.026, 0.024, 0.026, 14), 0, 0.062, 0);
    for (let i = 0; i < 5; i++)
      K.put("tofu", cyl(0.014, 0.014, 0.005, 12), Math.cos(i * 1.26) * 0.055, 0.046, Math.sin(i * 1.26) * 0.055);
    K.put(
      "choco",
      tube(
        [
          [-0.06, 0.048, -0.04],
          [-0.01, 0.088, 0],
          [0.03, 0.07, 0.03],
          [0.07, 0.047, 0.02],
        ],
        0.004,
        14,
      ),
    );
  },
  pancake: (K, h) => {
    h.white(0.125);
    for (let i = 0; i < 3; i++) K.put("pastry", cyl(0.082, 0.08, 0.012, 28), i * 0.003, 0.024 + i * 0.0125, 0);
    for (let i = 0; i < 6; i++)
      K.put("tofu", cyl(0.014, 0.014, 0.005, 12), Math.cos(i) * 0.04, 0.06, Math.sin(i) * 0.04);
    K.put("syrup", ball(0.045, 0.003, 0.04, 14), 0, 0.057, 0);
  },
  coffee: (K) => mug(K, "creamy", "liqLatte"),
  americano: (K) => mug(K, "liqCoffee", "liqCoffee"),
  icedcoffee: (K) =>
    glass(K, "liqLatte", 1, (h) => {
      for (let i = 0; i < 3; i++)
        K.put(
          "glassy",
          new THREE.BoxGeometry(0.018, 0.018, 0.018),
          Math.cos(i * 2) * 0.012,
          h * 0.82,
          Math.sin(i * 2) * 0.012,
          i,
          i,
        );
      K.put("black", cyl(0.003, 0.003, 0.19, 6), 0.012, 0.12, 0, 0, 0, -0.1);
    }),
  shake: (K) =>
    glass(K, "liqShake", 1, (h) => {
      K.put("creamy", ball(0.03, 0.02, 0.03, 12), 0, h * 0.93, 0);
      K.put("choco", cyl(0.012, 0.012, 0.006, 12), 0.006, h * 1.06, 0, 0.4);
      K.put("sauceR", cyl(0.004, 0.004, 0.19, 6), -0.012, 0.125, 0, 0, 0, 0.1);
    }),
  lassi: (K) => glass(K, "liqWhite", 1, (h) => spread(K, "green", 7, 0.02, h * 0.84, blob(0.003))),
  lemon: (K) =>
    glass(K, "liqLemon", 1, (h) => {
      K.put("cheese", cyl(0.017, 0.017, 0.003, 16), 0.03, h * 0.98, 0, 0, 0, 1.4);
      K.put("glassy", new THREE.BoxGeometry(0.018, 0.018, 0.018), 0, h * 0.7, 0, 0.4, 0.6);
    }),
  cola: (K) =>
    glass(K, "liqCola", 1, (h) =>
      K.put("glassy", new THREE.BoxGeometry(0.018, 0.018, 0.018), 0.005, h * 0.84, 0, 0.4, 0.6),
    ),
  mojito: (K) =>
    glass(K, "liqMint", 1, (h) => {
      for (let i = 0; i < 6; i++)
        K.put(
          "leafy",
          ball(0.012, 0.002, 0.008, 8),
          Math.cos(i) * 0.012,
          h * 0.9 + i * 0.004,
          Math.sin(i) * 0.012,
          0.5,
          i,
        );
      K.put("green", cyl(0.017, 0.017, 0.003, 16), 0.03, h * 0.98, 0, 0, 0, 1.4);
    }),
  gtea: (K) =>
    glass(K, "liqTea", 1, (h) => K.put("cheese", cyl(0.017, 0.017, 0.003, 16), 0.03, h * 0.98, 0, 0, 0, 1.4)),
  sandwich: (K, h) => {
    h.white(0.125);
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++)
        K.put(
          ["pastry", "green", "tofu", "sauceR", "pastry"][i],
          new THREE.CylinderGeometry(0.055, 0.055, i % 2 ? 0.006 : 0.013, 3),
          s * 0.045,
          0.028 + i * 0.0115,
          0,
          0,
          s * 1.57,
        );
  },
  fries: (K, h) => {
    h.white(0.12);
    spread(K, "cheese", 44, 0.065, 0.036, (i) => new THREE.BoxGeometry(0.055 + (i % 3) * 0.008, 0.008, 0.008));
    K.put("sauceR", ball(0.018, 0.008, 0.018, 12), 0.08, 0.028, 0.03);
  },
  pizza: (K, h) => {
    h.white(0.165);
    pizza(K, [
      ["green", 9, blob(0.013, 0.002, 0.009)],
      ["sauceR", 10, blob(0.012, 0.003, 0.012)],
    ]);
  },
  cpizza: (K, h) => {
    h.white(0.165);
    pizza(K, [
      ["tandR", 16, chunk(0.018, 0.01, 0.014)],
      ["green", 12, chunk(0.02, 0.003, 0.004)],
      ["pink", 9, chunk(0.022, 0.003, 0.004)],
    ]);
  },
  vpizza: (K, h) => {
    h.white(0.165);
    pizza(K, [
      ["tofu", 14, () => cyl(0.013, 0.008, 0.005, 10)],
      ["egg", 26, blob(0.005)],
      ["green", 9, chunk(0.02, 0.003, 0.004)],
    ]);
  },
  pasta: (K, h) => {
    h.bowl("curry", 0.12);
    h.noodles(0.09, 0.062);
    K.put("sauceR", ball(0.04, 0.014, 0.04, 14), 0, 0.088, 0);
    spread(K, "leafy", 5, 0.03, 0.098, blob(0.011, 0.002, 0.007));
  },
  burger: (K, h) => {
    h.white(0.12);
    burger(K, 1);
  },
  bburger: (K, h) => {
    h.white(0.12);
    burger(K, 2);
  },
  fchicken: (K, h) => {
    h.white(0.14);
    for (const [x, z, a] of [
      [-0.045, -0.03, 0.4],
      [0.05, -0.02, 2],
      [0, 0.05, 4],
    ]) {
      K.put("fried", ball(0.036, 0.024, 0.026, 12), x, 0.04, z, 0, a);
      for (let i = 0; i < 9; i++)
        K.put(
          "fried",
          ball(0.009, 0.009, 0.009, 6),
          x + Math.cos(i * 2.4) * 0.028,
          0.046 + Math.sin(i) * 0.012,
          z + Math.sin(i * 2.4) * 0.02,
        );
      K.put(
        "creamy",
        cyl(0.005, 0.006, 0.04, 8),
        x + Math.cos(a) * 0.045,
        0.036,
        z - Math.sin(a) * 0.045,
        0,
        a,
        Math.PI / 2,
      );
    }
  },
  wings: (K, h) => {
    h.white(0.13);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      K.put(
        "sauceR",
        new THREE.CapsuleGeometry(0.013, 0.04, 5, 12).rotateZ(Math.PI / 2),
        Math.cos(a) * 0.058,
        0.036,
        Math.sin(a) * 0.058,
        0,
        -a + 0.7,
      );
      K.put("tandR", ball(0.017, 0.014, 0.016, 10), Math.cos(a) * 0.075, 0.038, Math.sin(a) * 0.075);
    }
    K.put("creamy", cyl(0.022, 0.018, 0.02, 16), 0, 0.032, 0);
  },
  nachos: (K, h) => {
    h.white(0.14);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = 0.085 * Math.sqrt(i / 26);
      K.put(
        "cheese",
        new THREE.CylinderGeometry(0.026, 0.026, 0.003, 3),
        Math.cos(a) * r,
        0.034 + (26 - i) * 0.0014,
        Math.sin(a) * r,
        0.4 * Math.sin(i),
        i,
        0.4 * Math.cos(i),
      );
    }
    spread(K, "sauceR", 10, 0.05, 0.068, blob(0.009, 0.005, 0.009));
    spread(K, "green", 6, 0.05, 0.072, () => cyl(0.007, 0.007, 0.003, 10));
  },
  corndog: (K, h) => {
    h.white(0.11);
    K.put("wood", cyl(0.004, 0.004, 0.2, 6), 0.06, 0.04, 0, 0, 0, Math.PI / 2);
    K.put("pastry", new THREE.CapsuleGeometry(0.022, 0.085, 6, 16).rotateZ(Math.PI / 2), -0.025, 0.042, 0);
    K.put(
      "cheese",
      tube(
        [
          [-0.075, 0.064, 0],
          [-0.05, 0.065, 0.008],
          [-0.025, 0.065, -0.008],
          [0, 0.065, 0.008],
          [0.025, 0.064, 0],
        ],
        0.003,
        16,
      ),
    );
  },
  kimbap: (K, h) => {
    h.white(0.13);
    rolls(K, 8, "nori", ["carrot", "egg", "green"]);
  },
  sushi: (K, h) => {
    h.white(0.14);
    rolls(K, 4, "nori", ["salmon"], -0.04);
    for (let i = 0; i < 4; i++) {
      K.put(
        "rice",
        new THREE.CapsuleGeometry(0.012, 0.026, 4, 10).rotateX(Math.PI / 2),
        -0.06 + i * 0.04,
        0.034,
        0.045,
      );
      K.put(i % 2 ? "egg" : "salmon", ball(0.013, 0.006, 0.027, 10), -0.06 + i * 0.04, 0.046, 0.045);
    }
  },
  ramyeon: (K, h) => {
    h.bowl("sauceR", 0.125);
    h.noodles(0.09, 0.058);
    K.put("creamy", ball(0.022, 0.01, 0.026, 12), 0.035, 0.086, 0.02);
    K.put("egg", ball(0.012, 0.006, 0.012, 10), 0.035, 0.093, 0.02);
    spread(K, "green", 9, 0.07, 0.078, () => new THREE.TorusGeometry(0.006, 0.002, 4, 10).rotateX(Math.PI / 2));
  },
  bibimbap: (K, h) => {
    h.bowl("rice", 0.125, "pot2");
    ["carrot", "leafy", "tofu", "meat", "green", "pink"].forEach((m, i) => {
      for (let j = 0; j < 7; j++)
        K.put(
          m,
          new THREE.BoxGeometry(0.034, 0.004, 0.005),
          Math.cos(i * 1.047) * 0.068 + Math.cos(j * 2.4) * 0.01,
          0.066 + j * 0.002,
          Math.sin(i * 1.047) * 0.068 + Math.sin(j * 2.4) * 0.01,
          0,
          j,
        );
    });
    K.put("creamy", ball(0.03, 0.006, 0.03, 16), 0, 0.076, 0);
    K.put("egg", ball(0.014, 0.01, 0.014, 12), 0, 0.081, 0);
    K.put("sauceR", ball(0.012, 0.005, 0.012, 10), 0.02, 0.08, 0.024);
  },
  tteok: (K, h) => {
    h.bowl("sauceR", 0.115);
    for (let i = 0; i < 12; i++)
      K.put(
        "curry",
        new THREE.CapsuleGeometry(0.009, 0.036, 4, 10).rotateZ(Math.PI / 2),
        Math.cos(i * 2.4) * 0.058 * Math.sqrt(i / 12),
        0.064 + (i % 3) * 0.004,
        Math.sin(i * 2.4) * 0.058 * Math.sqrt(i / 12),
        0,
        i,
      );
    spread(K, "cheese", 5, 0.06, 0.072, blob(0.01, 0.003, 0.01));
  },
  friedrice: (K, h) => {
    h.dish(0.16);
    K.put("saffron", ball(0.09, 0.04, 0.085, 18), 0, 0.022, 0);
    spread(K, "rice", 60, 0.09, 0.046, blob(0.008, 0.003, 0.003));
    for (const [m, n] of [
      ["carrot", 12],
      ["green", 14],
      ["meat", 9],
      ["egg", 9],
    ])
      spread(K, m, n, 0.08, 0.05, chunk(0.009, 0.007, 0.009), n);
  },
  chilli: (K, h) => {
    h.dish(0.15);
    spread(K, "tandR", 18, 0.075, 0.036, chunk(0.024, 0.016, 0.018));
    spread(K, "green", 12, 0.08, 0.044, chunk(0.022, 0.004, 0.016), 1);
    spread(K, "pink", 9, 0.08, 0.046, chunk(0.022, 0.003, 0.012), 2);
  },
  icecream: (K, h) => {
    h.bowl("glassy", 0.07);
    K.put("cheese", ball(0.028, 0.026, 0.028, 16), -0.018, 0.072, 0);
    K.put("carrot", ball(0.027, 0.025, 0.027, 16), 0.024, 0.07, 0.008);
    K.put("pastry", new THREE.ConeGeometry(0.012, 0.07, 12), 0.0, 0.1, -0.03, 0.6);
  },
  sundae: (K, h) => {
    h.bowl("glassy", 0.072);
    for (const [x, z, m] of [
      [-0.02, 0.008, "creamy"],
      [0.02, 0.008, "choco"],
      [0, -0.022, "pink"],
    ])
      K.put(m, ball(0.026, 0.025, 0.026, 16), x, 0.072, z);
    K.put("choco", ball(0.03, 0.008, 0.028, 14), 0, 0.096, 0);
    spread(K, "pastry", 12, 0.03, 0.092, blob(0.004));
    K.put("sauceR", ball(0.01, 0.01, 0.01, 10), 0, 0.112, 0);
  },
  kulfi: (K, h) => {
    h.white(0.09);
    K.put("wood", cyl(0.004, 0.004, 0.1, 6), 0.06, 0.034, 0, 0, 0, Math.PI / 2);
    K.put("creamy", cyl(0.012, 0.02, 0.085, 16).rotateZ(Math.PI / 2), -0.015, 0.036, 0);
    spread(K, "green", 9, 0.03, 0.05, blob(0.003));
  },
  vmomo: (K, h) => {
    h.dish();
    h.momo(10, 0.038, 0.092);
    spread(K, "green", 10, 0.1, 0.05, blob(0.004));
    h.cup(0.1, 0.19, "leafy");
  },
  fmomo: (K, h) => {
    h.dish();
    h.momo(9, 0.038, 0.09, "fried");
    h.cup(0.1, 0.19, "achar");
  },
  salad: (K, h) => {
    h.bowl("green", 0.125);
    spread(K, "leafy", 26, 0.09, 0.064, blob(0.024, 0.003, 0.016));
    spread(K, "sauceR", 7, 0.08, 0.074, blob(0.011));
    spread(K, "tofu", 9, 0.08, 0.076, () => cyl(0.014, 0.014, 0.004, 14), 1);
    spread(K, "carrot", 14, 0.08, 0.078, chunk(0.022, 0.003, 0.003), 2);
  },
  soup: (K, h) => {
    h.bowl("creamy", 0.11);
    spread(K, "tofu", 10, 0.07, 0.058, () => cyl(0.012, 0.008, 0.005, 10));
    spread(K, "green", 8, 0.06, 0.062, chunk(0.009, 0.002, 0.005));
  },
  tofu: (K, h) => {
    h.dish(0.15);
    spread(K, "tofu", 16, 0.075, 0.036, chunk(0.024, 0.02, 0.024));
    spread(K, "leafy", 14, 0.09, 0.034, blob(0.024, 0.004, 0.012), 1);
    spread(K, "saffron", 14, 0.08, 0.054, blob(0.003));
  },
};

function burger(K, n) {
  let y = 0.022;
  const lay = (m, r, h) => {
    K.put(m, cyl(r, r, h, 24), 0, y + h / 2, 0);
    y += h;
  };
  lay("pastry", 0.046, 0.014);
  for (let i = 0; i < n; i++) {
    lay("green", 0.052, 0.004);
    lay("meat", 0.047, 0.015);
    K.put("cheese", new THREE.BoxGeometry(0.078, 0.003, 0.078), 0, y + 0.0015, 0, 0, 0.4 + i);
    y += 0.003;
  }
  lay("sauceR", 0.044, 0.004);
  K.put("pastry", new THREE.SphereGeometry(0.047, 22, 10, 0, TAU, 0, 1.57).scale(1, 0.72, 1), 0, y, 0);
  spread(K, "creamy", 18, 0.034, y + 0.02, blob(0.0025, 0.0018, 0.0025));
  for (let i = 0; i < 9; i++)
    K.put(
      "cheese",
      new THREE.BoxGeometry(0.05, 0.008, 0.008),
      0.082,
      0.03 + (i % 3) * 0.008,
      -0.03 + i * 0.008,
      0,
      i * 0.3,
    );
}

function rolls(K, n, skin, fill, z0 = 0) {
  for (let i = 0; i < n; i++) {
    const x = -0.066 + (i % 4) * 0.044,
      z = z0 + (n > 4 ? (i > 3 ? 0.026 : -0.026) : 0);
    K.put(skin, cyl(0.02, 0.02, 0.02, 20), x, 0.032, z);
    K.put("rice", cyl(0.0185, 0.0185, 0.0215, 18), x, 0.032, z);
    fill.forEach((m, j) => {
      const a = (j / fill.length) * TAU,
        r = fill.length > 1 ? 0.007 : 0;
      K.put(m, cyl(0.0065, 0.0065, 0.0225, 8), x + Math.cos(a) * r, 0.032, z + Math.sin(a) * r);
    });
  }
}

P.mbiryani = P.biryani;

P.gparatha = P.paratha;

export const PLATES = P;

PM.ember2 = new THREE.MeshBasicMaterial({ color: 0xff5a1c });

PM.brick2 = std(0xa85a3c, 0.9);

PM.paperR = new THREE.MeshStandardMaterial({
  color: 0xd8321c,
  emissive: 0xc8281a,
  emissiveIntensity: 0.5,
  roughness: 0.8,
});
