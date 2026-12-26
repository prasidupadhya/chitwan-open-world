// Builds any vehicle from its parts.

import * as THREE from "three";
import { hasKit, isModel, kit } from "./carBodies.js";
import { VEH } from "./vehicleData.js";
import {
  CARC,
  JM,
  amberM,
  ao,
  black,
  cabin,
  canvasM,
  chrome,
  glass,
  headM,
  matM,
  opening,
  paint,
  plateM,
  plateOf,
  plateUV,
  prof,
  profCache,
  seatM,
  tailM,
  tintM,
  trimM,
  whiteM,
  woodM,
} from "./vehicleParts.js";
import { rimmed, wheel } from "./wheels.js";
import { rngOf } from "../world/world.js";

export function makeJetty(woodT) {
  const o = new THREE.Group(),
    K = kit("jetty");
  for (const p in K) {
    const wd = woodT && /wood/.test(p);
    if (wd && !K[p].attributes.uv) {
      const a = K[p].attributes.position,
        u = new Float32Array(a.count * 2);
      for (let i = 0; i < a.count; i++) {
        const n = Math.floor((a.getZ(i) - 0.1) / 0.2165);
        u[i * 2] = a.getX(i) / 1.8 + n * 0.37;
        u[i * 2 + 1] = (a.getZ(i) - 0.1) / 0.2165 / 13;
      }
      K[p].setAttribute("uv", new THREE.BufferAttribute(u, 2));
    }
    const q = new THREE.Mesh(
      K[p],
      ao(
        p === "chrome"
          ? chrome
          : new THREE.MeshStandardMaterial({
              color: wd ? (p === "wood" ? 0xe8d6bc : 0xcdb99e) : JM[p],
              map: wd ? woodT : null,
              roughness: p === "black" ? 0.9 : 0.82,
            }),
      ),
    );
    q.castShadow = q.receiveShadow = true;
    o.add(q);
  }
  return o;
}

export function makeVehicle(k, seed = 0) {
  const o = new THREE.Group(),
    s = VEH[k],
    r = rngOf(seed + 5),
    W = [],
    add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const q = new THREE.Mesh(g, m);
      q.position.set(x, y, z);
      q.rotation.set(rx, ry, rz);
      q.castShadow = true;
      o.add(q);
      return q;
    },
    box = (w, h, d) => {
      const key = "b" + [w, h, d];
      if (!profCache.has(key)) profCache.set(key, new THREE.BoxGeometry(w, h, d));
      return profCache.get(key);
    },
    wh = (x, z, R, w, st) => {
      const q = wheel(R, w),
        h = new THREE.Group();
      h.position.set(x, R, z);
      h.add(q);
      o.add(h);
      W.push({ q, h, st, R });
    },
    lights = (y, z0, z1, w, sz = 0.3) => {
      for (const q of [1, -1]) {
        add(box(sz, 0.16, 0.05), headM, q * w, y, z0);
        add(box(sz * 0.8, 0.16, 0.05), tailM, q * w, y, z1);
      }
    },
    col = paint(CARC[(r() * CARC.length) | 0]);
  if (hasKit(k)) {
    const K = kit(k),
      c =
        k === "police"
          ? paint(0x1d3f7d)
          : seed >= 1000 && seed < 1005
            ? paint([0xb5202a, 0x15171a, 0x1d4fa0, 0xf2f2ee, 0x9aa0a5][seed - 1000])
            : k === "bmx"
              ? paint(0xd2121c)
              : k === "duke"
                ? paint(0xe8641b)
                : k === "bike"
                  ? paint([0xb5202a, 0x15171a, 0x1d4fa0, 0xd0d2d4][(r() * 4) | 0])
                  : k === "scooter"
                    ? paint([0xb9c4cb, 0x7a1f2b, 0x20242a, 0x2d6f8f, 0xe9e6dc][(r() * 5) | 0])
                    : col,
      M = {
        paint:
          k === "jetski"
            ? paint([0xc8202c, 0x1c5fb8, 0xe0a51c, 0x18181c][(r() * 4) | 0])
            : k === "motorboat"
              ? paint(0x1c4f8f)
              : k === "safari"
                ? paint([0x1c8a4c, 0xc22f2f, 0x1b62a8, 0xe0a51c][(r() * 4) | 0])
                : k === "tractor"
                  ? paint([0xc0262c, 0x1d5fa8][(r() * 2) | 0])
                  : k === "gypsy"
                    ? paint(0x4a5b32)
                    : k === "bus"
                      ? paint([0x1b7c4d, 0xb9272f, 0x20509c, 0xf0c419, 0xf0c419, 0xe9ecee][(r() * 6) | 0])
                      : k === "truck"
                        ? paint([0xd46a1c, 0x1c5fa8, 0xb9272f, 0xe6e3da, 0xe6e3da][(r() * 5) | 0])
                        : k === "micro"
                          ? paint([0xf0f0ea, 0xf0f0ea, 0x9fb7c9, 0x2f7f5a][(r() * 4) | 0])
                          : c,
        glass,
        black,
        chrome,
        head: headM,
        tail: tailM,
        trim: trimM,
        seat: seatM,
        white: whiteM,
        plate: plateM,
        mat: k === "gypsy" ? canvasM : matM,
        wood: woodM,
        amber: amberM,
        green: paint(0x1f8a50),
        yellow: paint(0xf2c230),
      };
    const seeIn = "hatch sedan suv ev police micro".includes(k);
    if (seeIn && K.glass) cabin(k, s, K.glass, o);
    if (K.plate) plateUV(K.plate);
    for (const p in K) {
      const q = new THREE.Mesh(
        seeIn && K.glass && (p === "paint" || p === "black" || p === "trim")
          ? opening(k, p, K[p], K.glass)
          : seeIn && p === "glass"
            ? rimmed(k, K.glass)
            : K[p],
        seeIn && p === "glass" ? tintM : p === "plate" ? plateOf(k, seed) : isModel(k) ? ao(M[p]) : M[p],
      );
      q.castShadow = p !== "head" && p !== "plate";
      if (seeIn && p === "glass") q.renderOrder = 4;
      if (isModel(k)) q.userData.lo = kit(k, "_lo")[p] || null;
      o.add(q);
    }
    if (k === "bmx") {
      wh(0, 0.475, 0.255, 0.052, 1);
      wh(0, -0.475, 0.255, 0.055, 0);
      const C = (o.userData.crank = new THREE.Group());
      C.position.set(0, 0.29, -0.06);
      for (const q of [1, -1]) {
        const a = new THREE.Mesh(box(0.016, 0.17, 0.024), chrome),
          d = new THREE.Mesh(box(0.1, 0.018, 0.085), black);
        a.position.set(0.075 * q, 0.085 * q, 0);
        d.position.set(0.135 * q, 0.17 * q, 0);
        d.castShadow = true;
        C.add(a, d);
        (C.userData.ped ||= []).push(d);
      }
      o.add(C);
    } else if (s.two) {
      const R = k === "scooter" ? 0.24 : 0.31;
      wh(0, 0.64, R, 0.1, 1);
      wh(0, -0.62, R, 0.13, 0);
    } else if (k === "sedan" || k === "ev") {
      const R = k === "ev" ? 0.37 : 0.31;
      for (const [x, z] of [
        [1, 1.37],
        [-1, 1.37],
        [1, -1.34],
        [-1, -1.34],
      ])
        wh(x * (s.W / 2 - 0.12), z, R, 0.21, z > 0);
    } else if (k === "jetski" || k === "motorboat") void 0;
    else if (k === "safari") {
      wh(0, 1.12, 0.24, 0.1, 1);
      wh(0.48, -0.85, 0.24, 0.1, 0);
      wh(-0.48, -0.85, 0.24, 0.1, 0);
    } else if (k === "tractor") {
      wh(0.66, 1.2, 0.38, 0.2, 1);
      wh(-0.66, 1.2, 0.38, 0.2, 1);
      wh(0.74, -0.7, 0.72, 0.36, 0);
      wh(-0.74, -0.7, 0.72, 0.36, 0);
    } else if (k === "gypsy")
      for (const [x, z] of [
        [0.66, 1.2],
        [-0.66, 1.2],
        [0.66, -1.18],
        [-0.66, -1.18],
      ])
        wh(x, z, 0.36, 0.2, z > 0);
    else if (k === "bus")
      for (const [x, z] of [
        [1.05, 3.3],
        [-1.05, 3.3],
        [1.05, -3],
        [-1.05, -3],
      ])
        wh(x, z, 0.5, 0.3, z > 0);
    else if (k === "truck")
      for (const [x, z] of [
        [0.98, 2.6],
        [-0.98, 2.6],
        [0.98, -1.5],
        [-0.98, -1.5],
        [0.98, -2.6],
        [-0.98, -2.6],
      ])
        wh(x, z, 0.5, 0.32, z > 0);
    else if (k === "micro")
      for (const [x, z] of [
        [0.8, 1.55],
        [-0.8, 1.55],
        [0.8, -1.5],
        [-0.8, -1.5],
      ])
        wh(x, z, 0.33, 0.2, z > 0);
    else if (k === "hatch")
      for (const [x, z] of [
        [0.7, 1.15],
        [-0.7, 1.15],
        [0.7, -1.12],
        [-0.7, -1.12],
      ])
        wh(x, z, 0.28, 0.19, z > 0);
    else
      for (const [x, z] of [
        [0.8, 1.38],
        [-0.8, 1.38],
        [0.8, -1.35],
        [-0.8, -1.35],
      ])
        wh(x, z, 0.37, 0.25, z > 0);
    if (k === "police") {
      const a = add(box(0.5, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0xff2020 }), 0.3, 1.9, -0.1),
        b = add(box(0.5, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0x2050ff }), -0.3, 1.9, -0.1);
      o.userData.siren = [a, b];
    }
  } else if (s.two && !s.boat) {
    const c = paint([0xb5202a, 0x15171a, 0x1d4fa0, 0xd0d2d4][(r() * 4) | 0]),
      R = k === "bike" ? 0.31 : 0.24;
    wh(0, 0.64, R, 0.1, 1);
    wh(0, -0.62, R, 0.13, 0);
    if (k === "bike") {
      add(box(0.24, 0.22, 0.5), c, 0, 0.86, 0.2, 0.15);
      add(box(0.24, 0.1, 0.66), black, 0, 0.84, -0.32);
      add(box(0.22, 0.3, 0.42), chrome, 0, 0.5, 0.05);
      add(box(0.2, 0.12, 0.3), c, 0, 0.86, -0.66, 0.3);
    } else {
      add(box(0.3, 0.5, 0.1), c, 0, 0.62, 0.42, -0.2);
      add(box(0.3, 0.08, 0.5), c, 0, 0.3, 0.12);
      add(box(0.32, 0.38, 0.62), c, 0, 0.55, -0.42);
      add(box(0.28, 0.1, 0.62), black, 0, 0.79, -0.4);
    }
    add(box(0.64, 0.05, 0.05), black, 0, 1.05, 0.48);
    add(box(0.07, 0.72, 0.07), chrome, 0, 0.72, 0.56, -0.35);
    add(box(0.17, 0.17, 0.08), headM, 0, 0.93, 0.62);
    add(box(0.14, 0.08, 0.04), tailM, 0, 0.82, -0.82);
  } else if (k === "hatch") {
    add(
      prof(
        "hatch",
        [
          [-1.75, 0.3],
          [1.75, 0.3],
          [1.78, 0.62],
          [1.62, 0.82],
          [0.75, 0.93],
          [-1.6, 0.98],
          [-1.8, 0.85],
        ],
        1.56,
      ),
      col,
    );
    add(
      prof(
        "hatchg",
        [
          [0.78, 0.9],
          [0.12, 1.42],
          [-1.25, 1.44],
          [-1.68, 0.95],
        ],
        1.36,
      ),
      glass,
    );
    add(
      prof(
        "hatchr",
        [
          [0.16, 1.4],
          [0.08, 1.47],
          [-1.22, 1.49],
          [-1.3, 1.42],
        ],
        1.3,
      ),
      col,
    );
    for (const [x, z] of [
      [0.68, 1.15],
      [-0.68, 1.15],
      [0.68, -1.12],
      [-0.68, -1.12],
    ])
      wh(x, z, 0.28, 0.18, z > 0);
    lights(0.68, 1.8, -1.82, 0.55);
    add(box(1.5, 0.16, 0.1), black, 0, 0.4, 1.8);
  } else if (k === "suv" || k === "police") {
    const c = k === "police" ? paint(0x1d3f7d) : col;
    add(
      prof(
        "suv",
        [
          [-2.15, 0.42],
          [2.12, 0.42],
          [2.18, 0.8],
          [2.05, 1.08],
          [0.9, 1.2],
          [-2.15, 1.2],
        ],
        1.78,
      ),
      c,
    );
    add(
      prof(
        k === "police" ? "polg" : "suvg",
        k === "police"
          ? [
              [0.95, 1.15],
              [0.45, 1.75],
              [-0.55, 1.76],
              [-0.6, 1.15],
            ]
          : [
              [0.95, 1.15],
              [0.4, 1.78],
              [-2.0, 1.78],
              [-2.12, 1.18],
            ],
        1.6,
      ),
      glass,
    );
    add(box(1.62, 0.07, k === "police" ? 1.1 : 2.4), c, 0, 1.8, k === "police" ? -0.05 : -0.8);
    for (const [x, z] of [
      [0.78, 1.38],
      [-0.78, 1.38],
      [0.78, -1.35],
      [-0.78, -1.35],
    ])
      wh(x, z, 0.37, 0.23, z > 0);
    lights(0.88, 2.2, -2.2, 0.62);
    add(box(1.7, 0.22, 0.12), black, 0, 0.5, 2.2);
    if (k === "police") {
      add(box(1.7, 0.5, 1.5), paint(0xe9ecef), 0, 1.2, -1.4);
      add(box(1.72, 0.16, 1.52), paint(0xb01f28), 0, 1.24, -1.4);
      const a = add(box(0.5, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0xff2020 }), 0.3, 1.92, 0.1),
        b = add(box(0.5, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0x2050ff }), -0.3, 1.92, 0.1);
      o.userData.siren = [a, b];
    }
  } else if (k === "canoe") {
    const g =
        profCache.get("canoe") ||
        (() => {
          const p = [],
            ix = [],
            n = 18,
            S = [
              [-1, 0.3],
              [-0.86, 0.06],
              [-0.45, -0.1],
              [0, -0.14],
              [0.45, -0.1],
              [0.86, 0.06],
              [1, 0.3],
              [0.86, 0.32],
              [0.8, 0.1],
              [0.4, -0.02],
              [0, -0.05],
              [-0.4, -0.02],
              [-0.8, 0.1],
              [-0.86, 0.32],
            ],
            m = S.length;
          for (let i = 0; i <= n; i++) {
            const t = (i / n) * 2 - 1,
              w = 0.43 * Math.pow(Math.max(0.02, 1 - Math.abs(t) ** 3.2), 0.6),
              up = t * t * t * t * 0.28;
            for (const [x, y] of S) p.push(x * w, y + up, t * 3.6);
            if (i)
              for (let j = 0; j < m; j++) {
                const a = (i - 1) * m + j,
                  b = (i - 1) * m + ((j + 1) % m),
                  c = a + m,
                  d = b + m;
                ix.push(a, b, c, b, d, c);
              }
          }
          const q = new THREE.BufferGeometry();
          q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
          q.setIndex(ix);
          q.computeVertexNormals();
          profCache.set("canoe", q);
          return q;
        })(),
      wd = new THREE.MeshStandardMaterial({ color: 0x5b4027, roughness: 0.85, side: THREE.DoubleSide });
    add(g, wd, 0, 0.1, 0);
    for (const z of [-1.9, 0.2, 1.8]) add(box(0.7, 0.05, 0.22), wd, 0, 0.3, z);
    const pd = add(box(0.04, 1.5, 0.04), wd, 0.5, 0.75, -1.6, 0, 0, 0.5);
    add(box(0.02, 0.42, 0.16), wd, 0.86, 0.12, -1.6, 0, 0, 0.5);
    void pd;
  }
  o.userData.vk = k;
  o.userData.wheels = W;
  return o;
}
