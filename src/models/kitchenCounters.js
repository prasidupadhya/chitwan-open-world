// The counter and kitchen of each kind of restaurant.

import * as THREE from "three";
import { ball, box, cyl } from "../vehicles/carBodies.js";
import { TAU } from "../world/world.js";

// ---------- what stands on the counter ----------
export function counter(kind, K, R, places) {
  const put = (...a) => K.put(...a),
    bottles = (x0, z, y, n, dx = 0.1) => {
      for (let i = 0; i < n; i++) {
        const m = ["leafy", "gold", "maroon", "glass", "tea"][i % 5];
        put(m, cyl(0.034, 0.036, 0.2, 10), x0 + i * dx, y + 0.1, z);
        put(m, cyl(0.012, 0.02, 0.09, 8), x0 + i * dx, y + 0.245, z);
      }
    },
    shelf = (y, x = 1.9, w = 2.2) => put("wood", box(w, 0.04, 0.24), x, y, 8.42),
    glassCase = (x, w) => {
      put("steel", box(w, 0.03, 0.6, 0.005), x, 1.09, 6.7);
      put("steel", box(w, 0.02, 0.5, 0.004), x, 1.33, 6.72);
      put("glassy", box(w, 0.56, 0.6, 0.01), x, 1.36, 6.7);
    };
  if (kind === "steam" || kind === "pots") {
    for (const x of [-1.7, -1.05])
      if (kind === "steam") {
        for (let i = 0; i < 4; i++) put("steel", cyl(0.24, 0.24, 0.11, 22), x, 1.14 + i * 0.12, 6.7);
        put("steel", ball(0.24, 0.08, 0.24), x, 1.56, 6.7);
        places.steam(R, x, 1.62, 6.7);
      } else {
        put(
          x < -1.4 ? "gold" : "pot2",
          new THREE.LatheGeometry(
            [
              [0.05, 0],
              [0.2, 0.05],
              [0.24, 0.18],
              [0.17, 0.3],
              [0.2, 0.34],
            ].map((p) => new THREE.Vector2(...p)),
            26,
          ),
          x,
          1.08,
          6.7,
        );
        put("tea", cyl(0.17, 0.17, 0.01, 22), x, 1.36, 6.7);
        places.steam(R, x, 1.45, 6.7);
      }
    glassCase(2.4, 1.9);
    for (let i = 0; i < 24; i++)
      put(
        ["fried", "naan", "saffron"][i % 3],
        ball(0.055, 0.04, 0.055, 10),
        1.65 + (i % 8) * 0.21,
        1.14,
        6.56 + (i >> 3) * 0.14,
      );
    for (let i = 0; i < 6; i++) put("steel", cyl(0.09, 0.07, 0.13, 12), 1.2 + i * 0.26, 1.9, 8.4);
    shelf(1.8);
  }
  if (kind === "grill" || kind === "fishc") {
    put("black", box(1.7, 0.2, 0.5, 0.02), -1.35, 1.18, 6.7);
    put("ember2", box(1.6, 0.02, 0.42, 0.004), -1.35, 1.27, 6.7);
    for (let i = 0; i < 12; i++) {
      const x = -2.08 + i * 0.13;
      put("steel", cyl(0.004, 0.004, 0.66, 5), x, 1.33, 6.7, Math.PI / 2);
      if (kind === "grill")
        for (let j = 0; j < 7; j++)
          put(i % 3 === 2 ? "sausage" : "meat", ball(0.024, 0.019, 0.026, 8), x, 1.335, 6.5 + j * 0.058);
      else if (i % 2) put("fishy", ball(0.05, 0.02, 0.17, 14), x, 1.35, 6.7);
    }
    for (const x of [-1.8, -1.3, -0.8]) places.steam(R, x, 1.4, 6.7);
    put("steel", box(1.9, 0.6, 0.7, 0.02), -1.35, 2.75, 6.8);
    glassCase(2.4, 1.9);
    for (let i = 0; i < 14; i++)
      put(
        kind === "grill" ? "tandR" : "fishy",
        ball(0.07, 0.03, 0.035, 10),
        1.6 + (i % 7) * 0.25,
        1.13,
        6.58 + ((i / 7) | 0) * 0.2,
      );
    bottles(1.2, 8.42, 1.82, 9, 0.16);
    shelf(1.8);
  }
  if (kind === "tandoor") {
    put(
      "pot",
      new THREE.LatheGeometry(
        [
          [0.36, 0],
          [0.42, 0.3],
          [0.36, 0.62],
          [0.22, 0.78],
          [0.24, 0.82],
        ].map((p) => new THREE.Vector2(...p)),
        30,
      ),
      -1.6,
      1.02,
      6.7,
    );
    put("ember2", cyl(0.21, 0.21, 0.01, 24), -1.6, 1.76, 6.7);
    for (let i = 0; i < 4; i++)
      put("steel", cyl(0.006, 0.006, 0.9, 5), -1.6 + Math.cos(i) * 0.1, 2.05, 6.7 + Math.sin(i) * 0.1, 0.18, i);
    places.steam(R, -1.6, 1.9, 6.7);
    for (let i = 0; i < 7; i++) put("naan", ball(0.16, 0.01, 0.11, 18), -0.55, 1.1 + i * 0.016, 6.7, 0, i);
    glassCase(2.4, 1.9);
    for (let i = 0; i < 6; i++) {
      put("steel", cyl(0.13, 0.11, 0.08, 18), 1.65 + (i % 3) * 0.7, 1.15, 6.58 + ((i / 3) | 0) * 0.24);
      put(
        ["curry", "leafy", "saffron", "sauceR", "tea", "juju"][i],
        cyl(0.12, 0.12, 0.01, 18),
        1.65 + (i % 3) * 0.7,
        1.19,
        6.58 + ((i / 3) | 0) * 0.24,
      );
    }
    shelf(1.8);
    for (let i = 0; i < 6; i++) put("gold", cyl(0.09, 0.07, 0.13, 12), 1.2 + i * 0.28, 1.89, 8.4);
  }
  if (kind === "sweets" || kind === "cakes") {
    glassCase(-0.9, 2.5);
    glassCase(2.2, 2.5);
    const S =
      kind === "sweets"
        ? ["syrup", "brown", "creamy", "cheese", "pink", "green"]
        : ["choco", "creamy", "pink", "pastry", "cheese", "sauceR"];
    for (const [x0, w] of [
      [-2.0, 0],
      [1.1, 1],
    ])
      for (const y of [1.12, 1.36])
        for (let i = 0; i < 7; i++) {
          const m = S[(i + w + (y > 1.2 ? 2 : 0)) % 6];
          if (kind === "sweets") {
            put("steel", box(0.3, 0.015, 0.42, 0.004), x0 + i * 0.36, y, 6.68);
            for (let j = 0; j < 12; j++)
              put(
                m,
                i % 2 ? new THREE.BoxGeometry(0.055, 0.035, 0.055) : ball(0.034, 0.032, 0.034, 10),
                x0 - 0.1 + i * 0.36 + (j % 3) * 0.1,
                y + 0.03 + (j > 8 ? 0.035 : 0),
                6.53 + (((j / 3) | 0) % 3) * 0.13,
              );
          } else {
            put("white", cyl(0.13, 0.12, 0.012, 24), x0 + i * 0.36, y, 6.68);
            put(m, cyl(0.11, 0.11, 0.09, 24), x0 + i * 0.36, y + 0.05, 6.68);
            put(
              "creamy",
              new THREE.TorusGeometry(0.095, 0.014, 7, 24).rotateX(Math.PI / 2),
              x0 + i * 0.36,
              y + 0.1,
              6.68,
            );
            for (let j = 0; j < 6; j++)
              put(
                "sauceR",
                ball(0.012, 0.012, 0.012, 7),
                x0 + i * 0.36 + Math.cos(j * 1.05) * 0.07,
                y + 0.11,
                6.68 + Math.sin(j * 1.05) * 0.07,
              );
          }
        }
    shelf(1.8);
    for (let i = 0; i < 7; i++)
      put(
        kind === "sweets" ? "gold" : "pastry",
        kind === "sweets" ? cyl(0.1, 0.1, 0.12, 16) : ball(0.13, 0.07, 0.08, 14),
        1.0 + i * 0.3,
        1.88,
        8.4,
      );
  }
  if (kind === "coffee") {
    put("steel", box(0.95, 0.46, 0.5, 0.03), -1.4, 1.31, 6.72);
    put("black", box(0.98, 0.06, 0.54, 0.01), -1.4, 1.1, 6.72);
    for (const x of [-1.62, -1.18]) {
      put("steel", cyl(0.045, 0.045, 0.08, 16), x, 1.33, 6.98);
      put("black", box(0.03, 0.03, 0.2, 0.006), x, 1.3, 7.08);
      put("white", cyl(0.038, 0.03, 0.06, 14), x, 1.16, 6.98);
    }
    for (let i = 0; i < 12; i++)
      put("white", cyl(0.038, 0.03, 0.06, 14), -1.78 + (i % 6) * 0.15, 1.57 + (i > 5 ? 0.065 : 0), 6.7);
    put("black", box(0.2, 0.3, 0.24, 0.02), -0.6, 1.23, 6.72);
    put("glassy", cyl(0.1, 0.06, 0.2, 16), -0.6, 1.48, 6.72);
    put("choco", cyl(0.08, 0.05, 0.1, 16), -0.6, 1.43, 6.72);
    places.steam(R, -1.18, 1.3, 7);
    glassCase(2.4, 1.9);
    for (let i = 0; i < 10; i++) {
      put("white", cyl(0.12, 0.11, 0.01, 20), 1.6 + (i % 5) * 0.38, i > 4 ? 1.35 : 1.11, 6.68);
      put(
        ["choco", "pastry", "pink", "creamy", "pastry"][i % 5],
        i % 2 ? new THREE.TorusGeometry(0.055, 0.028, 10, 22).rotateX(Math.PI / 2) : cyl(0.09, 0.09, 0.07, 20),
        1.6 + (i % 5) * 0.38,
        (i > 4 ? 1.35 : 1.11) + 0.04,
        6.68,
      );
    }
    shelf(1.8);
    shelf(2.2);
    for (let i = 0; i < 8; i++) {
      put("glassy", cyl(0.07, 0.07, 0.2, 14), 1 + i * 0.26, 1.92, 8.4);
      put(i % 2 ? "choco" : "brown", cyl(0.062, 0.062, 0.15, 14), 1 + i * 0.26, 1.9, 8.4);
    }
  }
  if (kind === "oven") {
    put("brick2", new THREE.SphereGeometry(0.62, 26, 14, 0, TAU, 0, 1.57).scale(1.2, 0.95, 0.9), -1.35, 1.06, 6.75);
    put(
      "black",
      new THREE.CylinderGeometry(0.26, 0.26, 0.3, 20, 1, false, -1.57, Math.PI).rotateX(-Math.PI / 2),
      -1.35,
      1.09,
      6.32,
    );
    put("ember2", ball(0.16, 0.08, 0.08), -1.35, 1.13, 6.2);
    put("brick2", cyl(0.12, 0.14, 1.4, 14), -1.35, 2.25, 6.9);
    for (let i = 0; i < 9; i++)
      put(i % 2 ? "white" : "naan", box(0.42, 0.045, 0.42, 0.004), 0.35, 1.1 + i * 0.046, 6.72, 0, Math.sin(i) * 0.05);
    glassCase(2.4, 1.9);
    for (let i = 0; i < 3; i++) {
      put("crust", cyl(0.25, 0.24, 0.025, 30), 1.8 + i * 0.6, 1.13, 6.7);
      put("cheese", cyl(0.22, 0.22, 0.008, 30), 1.8 + i * 0.6, 1.145, 6.7);
      for (let j = 0; j < 12; j++)
        put(
          ["sauceR", "green", "tandR"][(i + j) % 3],
          ball(0.022, 0.006, 0.022, 8),
          1.8 + i * 0.6 + Math.cos(j * 2.4) * 0.16 * Math.sqrt(j / 12),
          1.15,
          6.7 + Math.sin(j * 2.4) * 0.16 * Math.sqrt(j / 12),
        );
    }
    bottles(1.2, 8.42, 1.82, 9, 0.16);
    shelf(1.8);
  }
  if (kind === "fry") {
    put("steel", box(1.5, 0.3, 0.56, 0.02), -1.3, 1.22, 6.72);
    for (const x of [-1.68, -1.3, -0.92]) {
      put("syrup", box(0.32, 0.01, 0.4, 0.004), x, 1.372, 6.7);
      put("steel", new THREE.TorusGeometry(0.12, 0.006, 5, 18), x, 1.46, 6.9);
      for (let i = 0; i < 9; i++)
        put(
          x === -1.3 ? "cheese" : "fried",
          x === -1.3 ? new THREE.BoxGeometry(0.1, 0.014, 0.014) : ball(0.04, 0.03, 0.032, 9),
          x - 0.08 + (i % 3) * 0.08,
          1.385,
          6.6 + ((i / 3) | 0) * 0.09,
          0,
          i,
        );
    }
    places.steam(R, -1.68, 1.42, 6.7);
    places.steam(R, -0.92, 1.42, 6.7);
    glassCase(2.4, 1.9);
    for (let i = 0; i < 18; i++)
      put(
        "fried",
        ball(0.07, 0.045, 0.05, 10),
        1.6 + (i % 6) * 0.3,
        1.14 + (i > 11 ? 0.24 : 0),
        6.56 + (((i / 6) | 0) % 2) * 0.2,
        0,
        i,
      );
    shelf(1.8);
    for (let i = 0; i < 7; i++) put(i % 2 ? "white" : "sauceR", cyl(0.1, 0.075, 0.2, 18, 1), 1.0 + i * 0.3, 1.92, 8.4);
  }
  if (kind === "asian") {
    for (const x of [-1.8, -1.1]) {
      put("pot2", cyl(0.24, 0.2, 0.26, 24), x, 1.21, 6.7);
      put("sauceR", cyl(0.22, 0.22, 0.01, 24), x, 1.335, 6.7);
      places.steam(R, x, 1.4, 6.7);
    }
    glassCase(2.4, 1.9);
    for (let i = 0; i < 24; i++) {
      const x = 1.6 + (i % 8) * 0.22,
        z = 6.56 + (i >> 3) * 0.14;
      put("nori", cyl(0.04, 0.04, 0.045, 16), x, 1.13, z);
      put("rice", cyl(0.036, 0.036, 0.048, 14), x, 1.13, z);
      put(["salmon", "egg", "carrot"][i % 3], cyl(0.016, 0.016, 0.05, 8), x, 1.13, z);
    }
    for (const x of [-3.3, 0, 3.3]) {
      put("paperR", ball(0.19, 0.22, 0.19, 20), x, 2.5, 5.9);
      put("black", cyl(0.09, 0.09, 0.03, 16), x, 2.72, 5.9);
      put("black", cyl(0.004, 0.004, 0.35, 4), x, 2.9, 5.9);
    }
    shelf(1.8);
    for (let i = 0; i < 8; i++) put(i % 2 ? "pot2" : "white", cyl(0.08, 0.05, 0.07, 18), 1 + i * 0.27, 1.86, 8.4);
  }
  if (kind === "ice") {
    put("white", box(2.6, 0.22, 0.74, 0.03), -0.9, 1.16, 6.7);
    const F = ["pink", "creamy", "cheese", "choco", "green", "carrot", "liqShake", "sauceR"];
    for (let i = 0; i < 8; i++) {
      const x = -1.9 + (i % 4) * 0.66,
        z = 6.54 + (i >> 2) * 0.33;
      put("steel", box(0.5, 0.03, 0.26, 0.01), x, 1.275, z);
      put(F[i], ball(0.23, 0.05, 0.11, 18), x, 1.29, z);
    }
    put("glassy", box(2.6, 0.4, 0.03, 0.004), -0.9, 1.5, 6.32);
    for (let i = 0; i < 9; i++)
      put(
        "pastry",
        new THREE.ConeGeometry(0.045, 0.16, 16).rotateX(Math.PI),
        1.7 + (i % 3) * 0.14,
        1.2 + ((i / 3) | 0) * 0.04,
        6.7,
      );
    glassCase(2.75, 1.1);
    shelf(1.8);
    for (let i = 0; i < 7; i++) {
      put("glassy", cyl(0.08, 0.08, 0.2, 14), 1 + i * 0.3, 1.92, 8.4);
      put(F[i], cyl(0.07, 0.07, 0.14, 14), 1 + i * 0.3, 1.89, 8.4);
    }
  }
  if (kind === "bar") {
    for (const y of [1.45, 1.85, 2.25]) {
      shelf(y, 1.0, 4.4);
      bottles(-1.05, 8.42, y + 0.02, 26, 0.165);
    }
    put("black", box(0.5, 0.4, 0.4, 0.03), -1.8, 1.28, 6.7);
    put("syrup", box(0.3, 0.14, 0.02, 0.004), -1.8, 1.34, 6.49);
    for (let i = 0; i < 10; i++)
      put("glassy", cyl(0.034, 0.028, 0.15, 14), -0.9 + (i % 5) * 0.1, 1.15, 6.62 + ((i / 5) | 0) * 0.12);
    for (const [x, m] of [
      [2, "cheese"],
      [2.35, "green"],
      [2.7, "carrot"],
    ]) {
      put("glassy", cyl(0.13, 0.09, 0.12, 18), x, 1.14, 6.7);
      for (let i = 0; i < 9; i++)
        put(
          m,
          ball(0.034, 0.034, 0.034, 9),
          x + Math.cos(i * 2.4) * 0.06,
          1.14 + ((i / 5) | 0) * 0.05,
          6.7 + Math.sin(i * 2.4) * 0.06,
        );
    }
  }
}
