// What stands beside a road: power poles, wires, lamps, boards and small things.

import * as THREE from "three";
import { airport } from "./airport.js";
import { chowk } from "./chaubiskothi.js";
import { chowkSigns } from "./chowkSigns.js";
import { CHITRASARI, chitrasariGate } from "./chitrasariGate.js";
import {
  chitrasariBridgeDecor,
  elephantBreedingWalkway,
  hariharMandir,
  narayaniSeaBeach,
  parkArch,
  saurahaRaptiGhat,
  saurahaRhinoChowk,
  tandiRhinoChowk,
  tharuCulturalMuseum,
} from "./chitwanLandmarks.js";
import { bharatpurHospitalGate, ganeshsthanMandir, klMallTower, narayaniGantry } from "./cityLandmarks.js";
import { K, uvCell } from "./facadeTextures.js";
import {
  BHARATPUR_HOSP,
  BHAT_BHATENI,
  BUDDHA,
  CG_LANDMARK,
  CHOWK,
  EBC_SITE,
  GANESHSTHAN,
  HARIHAR,
  KL_MALL,
  NARAYANI_GANTRY,
  PARK_ARCH,
  RAPTI_GHAT,
  SAURAHA_RHINO,
  TANDI_RHINO,
  THARU_MUSEUM,
} from "./landmarkSites.js";
import { canvas, tex } from "./materials.js";
import { Geo } from "./meshBuilder.js";
import { narayaniBuddha } from "./narayaniBuddha.js";
import { bhatBhateni, cgLandmarkMall } from "./shoppingMalls.js";
import { Plant } from "./trees.js";
import { TAU, TL, hyp, lerp, rngOf } from "./world.js";

/** Leaves round a piece of hedge, `long` metres of it in the direction (dx, dz). */
function leafy(P, x, y, z, dx, dz, long) {
  const k = hyp(dx, dz) || 1,
    along = new THREE.Vector3(dx / k, 0, dz / k),
    out = new THREE.Vector3(-along.z, 0, along.x),
    r = rngOf((x * 13 + z * 7) | 0), // the same leaves whenever you come back
    n = Math.ceil(long * 9);
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [r(), r(), r()],
      side = (i % 3) - 1,
      nor = new THREE.Vector3(0, side ? 0.35 : 1, 0).addScaledVector(out, side).normalize(),
      face = nor
        .clone()
        .add(new THREE.Vector3(a - 0.5, b - 0.5, c - 0.5))
        .normalize(),
      right = new THREE.Vector3().crossVectors(new THREE.Vector3(0.1, 1, 0.2), face).normalize(),
      up = side ? 0.2 + b * 0.75 : 1.05,
      at = new THREE.Vector3(x, y + up, z)
        .addScaledVector(along, ((i + a) / n - 0.5) * long)
        .addScaledVector(out, side * 0.32);
    P.card(at, right, face.clone().cross(right), 0.42, 0.42, 0, 0.35 + 0.45 * up, nor);
  }
}

export const StreetObjects = {
  // ---------- power poles, wires, pylons, lamps, walls ----------
  makePoleBits() {
    const G = new Geo(),
      con = [0.72, 0.7, 0.66],
      U = uvCell(K.SOLID),
      pole = (G) => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU,
            b = ((i + 1) / 6) * TAU,
            P = (t, y, R) => [Math.cos(t) * R, y, Math.sin(t) * R];
          G.quad(
            P(b, -0.3, 0.16),
            P(a, -0.3, 0.16),
            P(a, 8.2, 0.1),
            P(b, 8.2, 0.1),
            [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)],
            U,
            con,
          );
        }
        G.box(0, 7.62, 0, 0.1, 0.1, 1.35, 0, U, [0.35, 0.33, 0.3]);
        for (const z of [-0.55, 0, 0.55]) G.box(0, 7.72, z, 0.07, 0.16, 0.07, 0, U, [0.9, 0.88, 0.82]);
      };
    pole(G);
    {
      const K_ = [0.05, 0.05, 0.055];
      G.box(0.17, 5.15, 0.05, 0.16, 0.42, 0.3, 0, U, [0.3, 0.31, 0.32]);
      G.box(-0.15, 5.5, -0.04, 0.12, 0.26, 0.2, 0, U, [0.55, 0.55, 0.5]);
      for (let c = 0; c < 3; c++) {
        const R = 0.2 + c * 0.07,
          y = 5.95 + c * 0.12,
          z = [0.1, -0.12, 0.02][c];
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU,
            b = ((i + 1) / 9) * TAU,
            x = 0.15 + c * 0.025;
          G.quad(
            [x, y + Math.sin(a) * R, z + Math.cos(a) * R],
            [x, y + Math.sin(b) * R, z + Math.cos(b) * R],
            [x, y + Math.sin(b) * (R - 0.05), z + Math.cos(b) * (R - 0.05)],
            [x, y + Math.sin(a) * (R - 0.05), z + Math.cos(a) * (R - 0.05)],
            [1, 0, 0],
            U,
            K_,
          );
          G.quad(
            [x, y + Math.sin(b) * R, z + Math.cos(b) * R],
            [x, y + Math.sin(a) * R, z + Math.cos(a) * R],
            [x, y + Math.sin(a) * (R - 0.05), z + Math.cos(a) * (R - 0.05)],
            [x, y + Math.sin(b) * (R - 0.05), z + Math.cos(b) * (R - 0.05)],
            [-1, 0, 0],
            U,
            K_,
          );
        }
      }
    }
    const g1 = G.geo(),
      H = new Geo();
    pole(H);
    H.box(0.42, 5.2, 0, 0.75, 0.95, 1.0, 0, U, [0.36, 0.42, 0.4]);
    for (const z of [-0.3, 0, 0.3]) H.box(0.42, 6.15, z, 0.08, 0.3, 0.08, 0, U, [0.45, 0.2, 0.12]);
    this.poleG = [g1, H.geo()];
    this.wireMat = new THREE.LineBasicMaterial({ color: 0x161618, transparent: true, opacity: 0.78 });
  },

  makeLampBits() {
    const U = uvCell(K.SOLID),
      G = new Geo();
    G.box(0, 0, 0, 0.3, 0.5, 0.3, 0, U, [0.5, 0.5, 0.5]);
    G.box(0, 0, 0, 0.15, 9.4, 0.15, 0, U, [0.45, 0.48, 0.5]);
    G.box(0, 9.3, 0, 0.1, 0.1, 5, 0, U, [0.45, 0.48, 0.5]);
    this.lampG = G.geo();
    const H = new Geo();
    for (const s of [-1, 1]) H.box(0, 9.18, s * 2.35, 0.28, 0.12, 0.9, 0, U, [1, 0.97, 0.88], 0, true);
    this.headG = H.geo();
    const G2 = new Geo();
    G2.box(0, -0.3, 0, 0.16, 0.5, 0.16, 0, U, [0.5, 0.5, 0.5]);
    G2.box(0, 0, 0, 0.1, 6.7, 0.1, 0, U, [0.5, 0.53, 0.55]);
    G2.box(0, 6.6, 0.75, 0.07, 0.07, 1.6, 0, U, [0.5, 0.53, 0.55]);
    this.lamp2G = G2.geo();
    const H2 = new Geo();
    H2.box(0, 6.5, 1.45, 0.2, 0.09, 0.5, 0, U, [1, 1, 1], 0, true);
    this.head2G = H2.geo();
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.glowG = new THREE.CircleGeometry(9, 20).rotateX(-Math.PI / 2);
    this.glowMat = new THREE.MeshBasicMaterial({
      map: tex(
        canvas(128, 128, (g) => {
          const s = g.createRadialGradient(64, 64, 0, 64, 64, 64);
          s.addColorStop(0, "rgba(255,214,150,.55)");
          s.addColorStop(1, "rgba(255,200,130,0)");
          g.fillStyle = s;
          g.fillRect(0, 0, 128, 128);
        }),
      ),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -10,
    });
  },

  // things along the roads are grouped in squares of 200 m: what is far away is not sent to the graphics card at all
  inst(g, geo, mat, L, cast) {
    if (!L.length) return null;
    if (L.length > 24 && !L.cell) {
      const C = new Map();
      for (const q of L) {
        const k = Math.floor(q[0] / 200) + "_" + Math.floor(q[2] / 200);
        (C.get(k) || C.set(k, Object.assign([], { O: L.O, cell: 1 })).get(k)).push(q);
      }
      for (const q of C.values()) {
        const m = this.inst(g, geo, mat, q, cast);
        (this.cells ||= []).push({
          m,
          x: q.reduce((a, b) => a + b[0], 0) / q.length,
          z: q.reduce((a, b) => a + b[2], 0) / q.length,
          r: (this.q.near || 210) + 230,
        });
      }
      return null;
    }
    const O = L.O,
      m = new THREE.InstancedMesh(geo, mat, L.length),
      M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      Y = new THREE.Vector3(0, 1, 0),
      s = geo.attributes.position.array instanceof Int16Array || geo.attributes.position.data ? 0.01 : 1,
      S = new THREE.Vector3(s, s, s);
    L.forEach(([x, y, z, a], i) =>
      m.setMatrixAt(i, M.compose(new THREE.Vector3(x - O[0], y - O[1], z - O[2]), Q.setFromAxisAngle(Y, a), S)),
    );
    m.position.set(...O);
    m.castShadow = !!cast;
    m.computeBoundingSphere();
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    g.add(m);
    return m;
  },

  *thingsTile(T, g) {
    const { w } = this,
      x0 = T.a * TL,
      z0 = -(T.b + 1) * TL,
      O = [x0 + 512, w.ground(x0 + 512, z0 + 512), z0 + 512],
      inT = (x, z) => x >= x0 && x < x0 + TL && z >= z0 && z < z0 + TL,
      L2 = () => Object.assign([], { O }),
      U = uvCell(K.SOLID),
      pos = [],
      seg = (x, y, z, X, Y, Z) => pos.push(x - O[0], y - O[1], z - O[2], X - O[0], Y - O[1], Z - O[2]);
    const ang = new Map(),
      kp = (x, z) => Math.round(x * 5) + "," + Math.round(z * 5);
    for (const [ax, az, bx, bz] of T.wires) {
      const an = Math.atan2(bz - az, bx - ax),
        nx = -Math.sin(an),
        nz = Math.cos(an),
        ya = w.height(ax, az),
        yb = w.height(bx, bz);
      ang.set(kp(ax, az), an);
      if (!ang.has(kp(bx, bz))) ang.set(kp(bx, bz), an);
      for (const [o, h, sag] of [
        [-0.55, 7.75, 0.5],
        [0, 7.95, 0.45],
        [0.55, 7.75, 0.55],
        [0.12, 6.3, 0.8],
        [0.2, 5.95, 1],
        [0.16, 5.8, 1.25],
        [-0.12, 6.05, 0.7],
      ]) {
        let p = null;
        for (let i = 0; i <= 5; i++) {
          const f = i / 5,
            q = [lerp(ax, bx, f) + nx * o, lerp(ya, yb, f) + h - sag * 4 * f * (1 - f), lerp(az, bz, f) + nz * o];
          if (p) seg(...p, ...q);
          p = q;
        }
      }
    }
    yield;
    const P1 = L2(),
      P2 = L2();
    T.poles.forEach((p, i) =>
      (i % 9 === 4 ? P2 : P1).push([p.x, w.height(p.x, p.z), p.z, -(ang.get(kp(p.x, p.z)) ?? 0)]),
    );
    this.inst(g, this.poleG[0], this.solid, P1, 1);
    this.inst(g, this.poleG[1], this.solid, P2, 1);
    yield;
    const G = new Geo(O),
      W2 = new Geo(O),
      st = [0.62, 0.65, 0.67];
    for (const [px, py] of w.W.towers) {
      const x = px,
        z = -py;
      if (!inT(x, z)) continue;
      const y = w.height(x, z);
      for (let i = 0; i < 8; i++) {
        const s0 = 3.2 - i * 0.36,
          h = 3.6;
        for (const [a, b] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ])
          G.box(x + (a * s0) / 2, y + i * h, z + (b * s0) / 2, 0.16, h, 0.16, 0, U, st);
        G.box(x, y + i * h, z + s0 / 2, s0, 0.1, 0.1, 0, U, st);
        G.box(x, y + i * h, z - s0 / 2, s0, 0.1, 0.1, 0, U, st);
        G.box(x + s0 / 2, y + i * h, z, 0.1, 0.1, s0, 0, U, st);
        G.box(x - s0 / 2, y + i * h, z, 0.1, 0.1, s0, 0, U, st);
      }
      for (const [h, L] of [
        [19, 7],
        [23, 6],
        [27, 5],
      ])
        G.box(x, y + h, z, L, 0.22, 0.3, 0.6, U, st);
    }
    for (const l of w.W.power)
      for (let i = 2; i < l.length; i += 2) {
        const A = [l[i - 2], -l[i - 1]],
          B = [l[i], -l[i + 1]];
        if (!inT((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)) continue;
        const ya = w.height(...A),
          yb = w.height(...B);
        for (const [o, h] of [
          [-3, 19],
          [3, 19],
          [-2.6, 23],
          [2.6, 23],
        ]) {
          let p = null;
          for (let k = 0; k <= 10; k++) {
            const f = k / 10,
              q = [
                lerp(A[0], B[0], f) + o * 0.8,
                lerp(ya, yb, f) + h - 16 * f * (1 - f),
                lerp(A[1], B[1], f) + o * 0.55,
              ];
            if (p) seg(...p, ...q);
            p = q;
          }
        }
      }
    yield;
    if (pos.length) {
      const q = new THREE.BufferGeometry();
      q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      q.computeBoundingSphere();
      const l = new THREE.LineSegments(q, this.wireMat);
      l.position.set(...O);
      l.userData.far = 260;
      g.add(l);
      T.lines = l;
    }
    if (Math.abs(O[0]) < 3000 && Math.abs(O[2]) < 3400) {
      const BR = uvCell(K.BRICK),
        hedge = new Plant();
      for (const [t, l] of w.W.walls)
        for (let i = 2; i < l.length; i += 2) {
          const ax = l[i - 2],
            az = -l[i - 1],
            bx = l[i],
            bz = -l[i + 1];
          if (!inT((ax + bx) / 2, (az + bz) / 2)) continue;
          const LL = hyp(bx - ax, bz - az),
            n = Math.ceil(LL / 4);
          for (let k = 0; k < n; k++) {
            const f = (k + 0.5) / n,
              x = lerp(ax, bx, f),
              z = lerp(az, bz, f),
              h = t === "hedge" ? 0.95 : t === "fence" ? 1.3 : t === "barrier" ? 0.55 : 1.9;
            const road = w.nearestRoad(x, z);
            if ((road && road.d < road.r.w / 2 + 0.4) || w.buildingAt(x, z)) continue;
            if (t === "hedge") leafy(hedge, x - O[0], w.height(x, z) - O[1], z - O[2], bx - ax, bz - az, LL / n);
            W2.box(
              x,
              w.height(x, z) - 0.4,
              z,
              LL / n + 0.05,
              h + 0.4,
              t === "hedge" ? 0.4 : 0.22,
              Math.atan2(bz - az, bx - ax),
              t === "wall" ? BR : U,
              t === "hedge" ? [0.02, 0.035, 0.015] : t === "wall" ? [1, 1, 1] : [0.72, 0.7, 0.66],
            );
          }
        }
      if (hedge.i.length) {
        const m = new THREE.Mesh(hedge.geo(), this.nature.under.leaves);
        m.position.set(...O);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      }
    }
    if (G.n) g.add(G.mesh(this.solid));
    else G.geo();
    if (W2.n) g.add(W2.mesh(this.wallMat));
    else W2.geo();
    yield;
    const LL = L2(),
      GL = L2();
    T.lamps = [];
    for (const r of w.roads) {
      if (r.kind || !r.one || r.bridge || !inT(r.mx, r.mz)) continue;
      for (let d = 8; d < r.len; d += 30) {
        const q = w.along(r, d, r.one > 0 ? 1 : 0),
          x = q.x - q.dz * (r.w / 2 + 1.7),
          z = q.z + q.dx * (r.w / 2 + 1.7);
        if (this.lamps.some((o) => hyp(o.x - x, o.z - z) < 21) || w.buildingAt(x, z)) continue;
        const other = w.nearestRoad(x, z, 0);
        if (!other || other.d < 1.2 || hyp(x - CHOWK.x, z - CHOWK.z) < 34) continue;
        const l = { x, z, a: Math.atan2(q.dz, q.dx), T };
        this.lamps.push(l);
        LL.push([x, w.height(x, z), z, -l.a]);
        for (const s of [0, 1]) {
          const o = (s ? 1 : -1) * 4.5,
            X = x - Math.sin(l.a) * o,
            Z = z + Math.cos(l.a) * o;
          GL.push([X, w.height(X, Z) + 0.2, Z, 0]);
        }
      }
    }
    this.inst(g, this.lampG, this.solid, LL, 1);
    this.inst(g, this.headG, this.lampMat, LL);
    void GL;
    const L3 = L2(),
      hw = [],
      hc = [];
    for (const [x, y, z, a] of LL)
      for (const s of [-1, 1])
        hw.push(x - Math.sin(-a) * -s * 2.35 * -1 - O[0], y + 9.1 - O[1], z + Math.cos(-a) * s * 2.35 - O[2]);
    yield;
    // a street light every forty metres wherever people live beside the road
    let c2 = 0;
    for (const r of w.roads) {
      if (r.kind > 3 || (r.bridge && r !== w.bridge) || r.len < 14 || (r.kind === 0 && r.one) || !inT(r.mx, r.mz))
        continue;
      if (!(++c2 % 8)) yield;
      const step = r.kind < 2 ? 34 : 42;
      for (let d = step * 0.4; d < r.len; d += step) {
        const q = w.along(r, d),
          s = ((d / step) | 0) % 2 ? 1 : -1,
          x = q.x - q.dz * s * (r.w / 2 + 0.7),
          z = q.z + q.dx * s * (r.w / 2 + 0.7),
          c = w.cls(x, z);
        if (c !== 5 && !(r.kind < 2 && Math.abs(x) < 2100 && Math.abs(z) < 2600)) {
          let near = 0;
          for (const [a, b] of [
            [14, 0],
            [-14, 0],
            [0, 14],
            [0, -14],
          ])
            near += w.near(x + a, z + b).length ? 1 : 0;
          if (near < 2) continue;
        }
        if (
          w.buildingAt(x, z) ||
          w.canalAt(x, z, 0.4) ||
          w.isRiver(x, z) ||
          this.lamps.some((o) => Math.abs(o.x - x) < 24 && Math.abs(o.z - z) < 24)
        )
          continue;
        const o = w.nearestRoad(x, z, 4);
        if (o && o.d < o.r.w / 2 + 0.3) continue;
        const dx = q.dz * s,
          dz = -q.dx * s,
          a = Math.atan2(dx, dz);
        this.lamps.push({ x, z, a, k: 1, lx: x + dx * 2.2, lz: z + dz * 2.2, T });
        L3.push([x, w.height(x, z), z, a]);
        hc.push(x + dx * 1.45 - O[0], w.height(x, z) + 6.5 - O[1], z + dz * 1.45 - O[2]);
      }
    }
    this.inst(g, this.lamp2G, this.solid, L3, 1);
    this.inst(g, this.head2G, this.lampMat, L3);
    T.halo = [];
    for (const [p, m] of [
      [hw, this.haloWarm],
      [hc, this.haloCool],
    ])
      if (p.length) {
        const q = new THREE.BufferGeometry();
        q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
        q.computeBoundingSphere();
        const h = new THREE.Points(q, m);
        h.position.set(...O);
        h.renderOrder = 5;
        g.add(h);
        T.halo.push(h);
      }
  },

  // ---------- things that stand in one place: built when near, removed when far ----------
  makeProps() {
    const { w } = this;
    this.props.push({ x: w.bridge.mx, z: w.bridge.mz, r: 1500, build: () => this.narayani() });
    this.props.push(
      ...chowkSigns(this),
      { x: CHOWK.x, z: CHOWK.z, r: 700, keep: 1, build: () => (this.chowk ||= chowk(this, w)).G },
      { x: BUDDHA.x, z: BUDDHA.z, r: 800, keep: 1, build: () => (this.buddha ||= narayaniBuddha(this, w)).G },
      { x: -358, z: -1294, r: 700, keep: 1, build: () => (this.seaBeach ||= narayaniSeaBeach(this, w)).G },
      { x: HARIHAR.x, z: HARIHAR.z, r: 700, keep: 1, build: () => (this.harihar ||= hariharMandir(this, w)).G },
      {
        x: NARAYANI_GANTRY.x,
        z: NARAYANI_GANTRY.z,
        r: 750,
        keep: 1,
        build: () => (this.narayaniGantry ||= narayaniGantry(this, w)).G,
      },
      { x: KL_MALL.x, z: KL_MALL.z, r: 750, keep: 1, build: () => (this.klMall ||= klMallTower(this, w)).G },
      {
        x: CG_LANDMARK.x,
        z: CG_LANDMARK.z,
        r: 800,
        keep: 1,
        build: () => (this.cgLandmark ||= cgLandmarkMall(this, w)).G,
      },
      {
        x: BHAT_BHATENI.x,
        z: BHAT_BHATENI.z,
        r: 800,
        keep: 1,
        build: () => (this.bhatBhateni ||= bhatBhateni(this, w)).G,
      },
      {
        x: GANESHSTHAN.x,
        z: GANESHSTHAN.z,
        r: 700,
        keep: 1,
        build: () => (this.ganeshsthan ||= ganeshsthanMandir(this, w)).G,
      },
      {
        x: BHARATPUR_HOSP.x,
        z: BHARATPUR_HOSP.z,
        r: 700,
        keep: 1,
        build: () => (this.bharatpurHosp ||= bharatpurHospitalGate(this, w)).G,
      },
      {
        x: CHITRASARI.x,
        z: CHITRASARI.z,
        r: 850,
        keep: 1,
        build: () => (this.chitrasari ||= chitrasariGate(this, w, this.statue?.())).G,
      },
      { x: PARK_ARCH.x, z: PARK_ARCH.z, r: 700, keep: 1, build: () => (this.parkArch ||= parkArch(this, w)).G },
      {
        x: 7545,
        z: 10305,
        r: 850,
        keep: 1,
        build: () => (this.chitrasariBridge ||= chitrasariBridgeDecor(this, w)).G,
      },
      {
        x: EBC_SITE.x,
        z: EBC_SITE.z,
        r: 650,
        keep: 1,
        build: () => (this.ebcWalkway ||= elephantBreedingWalkway(this, w)).G,
      },
      {
        x: SAURAHA_RHINO.x,
        z: SAURAHA_RHINO.z,
        r: 700,
        keep: 1,
        build: () => (this.saurahaChowk ||= saurahaRhinoChowk(this, w, this.statue?.())).G,
      },
      {
        x: RAPTI_GHAT.x,
        z: RAPTI_GHAT.z,
        r: 700,
        keep: 1,
        build: () => (this.raptiGhat ||= saurahaRaptiGhat(this, w)).G,
      },
      {
        x: TANDI_RHINO.x,
        z: TANDI_RHINO.z,
        r: 700,
        keep: 1,
        build: () => (this.tandiChowk ||= tandiRhinoChowk(this, w, this.statue?.())).G,
      },
      {
        x: THARU_MUSEUM.x,
        z: THARU_MUSEUM.z,
        r: 700,
        keep: 1,
        build: () => (this.tharuMuseum ||= tharuCulturalMuseum(this, w)).G,
      },
      { x: 300, z: 1100, r: 1100, keep: 1, build: () => (this.airport ||= airport(this, w, this.statue?.())).G },
    );
    for (const a of w.W.airport)
      if (a[0] === "runway" && !a[1]) {
        const p = a[2].slice();
        for (let i = 1; i < p.length; i += 2) p[i] = -p[i];
        let len = 0;
        for (let i = 2; i < p.length; i += 2) len += hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        const r = { p, len },
          q = w.along(r, len / 2),
          town = Math.abs(p[0]) < 3000;
        if (town) this.runway = r;
        this.props.push({
          x: q.x,
          z: q.z,
          r: 1500,
          build: () => {
            const O = [q.x, w.height(q.x, q.z), q.z],
              A = new Geo(O),
              M = new Geo(O),
              g = new THREE.Group(),
              white = [0.93, 0.93, 0.9];
            if (town) {
              for (const o of [-10, 0, 10]) this.ribbon(A, r, 5.01, o, 0.1, [0.42, 0.42, 0.44]);
              for (let d = 125; d < len - 170; d += 50) this.ribbon(M, r, 0.3, 0, 0.15, white, d, d + 28);
              for (const o of [-14.2, 14.2]) this.ribbon(M, r, 0.3, o, 0.15, white);
              for (const [e, k, n] of p[1] < p[p.length - 1]
                ? [
                    [0, 1, 53],
                    [len, -1, 110],
                  ]
                : [
                    [0, 1, 110],
                    [len, -1, 53],
                  ]) {
                const at = (a, b) => (k > 0 ? [e + a, e + b] : [e - b, e - a]),
                  part = (hw, o, a, b, c = white) => this.ribbon(M, r, hw, o, 0.15, c, ...at(a, b));
                part(14.4, 0, 0, 0.7);
                part(14.4, 0, n, n + 1.8);
                for (let i = 0; i < 5; i++) for (const q of [-1, 1]) part(0.75, q * (3.4 + i * 2.35), n + 4, n + 34);
                for (let d = 10; d < n - 18; d += 45) {
                  part(0.35, 0, d, d + 24);
                  for (let i = 0; i < 6; i++)
                    for (const q of [-1, 1]) part(0.3, q * (0.35 + i * 0.42), d + 23 - i * 1.6, d + 24.6 - i * 1.6);
                }
              }
              /* displaced thresholds, as painted: 53 m and 110 m in */ g.add(
                A.mesh(this.asphalt, false),
                M.mesh(this.markMat, false),
              );
            } else {
              this.ribbon(A, r, 11, 0, 0.08, [0.62, 0.66, 0.42]);
              g.add(A.mesh(this.dirtMat, false));
              M.geo();
            }
            return g;
          },
        });
      }
  },

  board(L, x, y, z, yaw, w = 6, h = 1.2, bgc = "#0a5a36") {
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshLambertMaterial({
        side: THREE.DoubleSide,
        map: tex(
          canvas(1024, Math.round((1024 * h) / w), (g, W, H) => {
            g.fillStyle = bgc;
            g.fillRect(0, 0, W, H);
            g.strokeStyle = "#fff";
            g.lineWidth = 7;
            g.strokeRect(12, 12, W - 24, H - 24);
            g.fillStyle = "#fff";
            g.textAlign = "center";
            g.textBaseline = "middle";
            L.forEach((t, i) => {
              let f = (H / L.length) * (i ? 0.46 : 0.6);
              do g.font = `bold ${f}px 'Noto Sans Devanagari','Mangal',sans-serif`;
              while (g.measureText(t).width > W - 60 && (f -= 2) > 14);
              g.fillText(t, W / 2, (H * (i + 0.5)) / L.length + 3);
            });
          }),
        ),
      }),
    );
    s.material.side = THREE.FrontSide;
    const o = new THREE.Group(),
      k = new THREE.Mesh(s.geometry, s.material);
    s.position.z = 0.03;
    k.position.z = -0.03;
    k.rotation.y = Math.PI;
    o.add(s, k);
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    return o;
  },
};
