// Chaubiskothi: the tower with the rhino heads, arches, fountain, railing and police booths.

import * as THREE from "three";
import { makeCop } from "../people/cast.js";
import { posePerson } from "../people/poses.js";
import { clock, night } from "../render/sharedUniforms.js";
import { Build, V3, ball, box, canvas, clump, cyl, lit, shine, sign, spray, tube } from "./landmarkParts.js";
import { CHOWK, signal } from "./landmarkSites.js";
import { TAU, hyp, lerp, rngOf } from "./world.js";

function rhinoHead(B, x, y, z, ry, s) {
  // the greater one-horned rhino: one horn, folds at the neck
  const G = 0xd9a016,
    put = (g, px, py, pz, rx = 0, rz = 0) => {
      g = g.index ? g.toNonIndexed() : g;
      g.applyMatrix4(
        new THREE.Matrix4().compose(
          new V3(px, py, pz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)),
          new V3(1, 1, 1),
        ),
      );
      B.add("gold", g, G, x, y, z, 0, ry, 0, s);
    };
  put(ball(0.3, 0.33, 0.34, 20), 0, 0.08, 0.12);
  put(ball(0.235, 0.24, 0.33, 20), 0, -0.06, 0.4, 0.25);
  put(ball(0.2, 0.17, 0.2, 18), 0, -0.17, 0.64);
  put(ball(0.17, 0.1, 0.3), 0, -0.27, 0.44, 0.15);
  put(new THREE.TorusGeometry(0.31, 0.06, 8, 24), 0, 0.04, -0.03, 0.1);
  put(new THREE.TorusGeometry(0.35, 0.07, 8, 24), 0, 0.0, -0.13, 0.1);
  put(
    tube(
      [
        [0, 0.02, 0.66],
        [0, 0.15, 0.75],
        [0, 0.3, 0.77],
        [0, 0.44, 0.73],
      ],
      0.001,
      2,
      3,
    ),
    0,
    0,
    0,
  );
  for (let i = 0; i < 7; i++) {
    const f = i / 6;
    put(
      ball(0.085 * (1 - f * 0.85), 0.06, 0.085 * (1 - f * 0.85), 10),
      0,
      0.02 + f * 0.4,
      0.66 + Math.sin(f * 2.2) * 0.1,
    );
  }
  for (const q of [1, -1]) {
    put(ball(0.065, 0.15, 0.04, 12), 0.2 * q, 0.36, 0.02, -0.15, -0.35 * q);
    put(ball(0.045, 0.035, 0.03, 10), 0.1 * q, -0.12, 0.81);
    B.add("gloss", ball(0.035, 0.035, 0.025, 8).translate(0.235 * q, 0.1, 0.36), 0x120c06, x, y, z, 0, ry, 0, s);
    put(ball(0.07, 0.03, 0.07, 10), 0.215 * q, 0.15, 0.33, 0, -0.4 * q);
  }
}

const B2 = (G, x, z) => {
  const b = new Build();
  b.add("satin", cyl(0.05, 0.07, 0.3, 8), 0x2a2d30, x, 1.2, z);
  b.add("lamp", ball(0.09, 0.07, 0.09, 10), 0xffe2b0, x, 1.38, z);
  b.done(G, false);
}; // garden lights round the island

export function chowk(view, w) {
  const G = new THREE.Group(),
    B = new Build(),
    { x: X, z: Z } = CHOWK,
    y0 = w.height(X, Z),
    S = { clocks: [], amber: [], lamps: [] };
  G.position.set(X, y0, Z);
  // concrete ring with radial joints around the island
  const con = canvas(1024, 1024, (g, W) => {
    const c = W / 2,
      r = rngOf(3);
    g.fillStyle = "#a5a29a";
    g.fillRect(0, 0, W, W);
    for (let i = 0; i < 900; i++) {
      const v = 130 + r() * 60;
      g.fillStyle = `rgba(${v},${v * 0.98},${v * 0.93},.16)`;
      g.beginPath();
      g.ellipse(r() * W, r() * W, 6 + r() * 40, 4 + r() * 26, r() * 3, 0, 7);
      g.fill();
    }
    g.strokeStyle = "rgba(70,68,64,.6)";
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * TAU;
      g.lineWidth = i % 8 ? 1.2 : 3;
      g.strokeStyle = i % 8 ? "rgba(70,68,64,.34)" : "rgba(70,68,64,.6)";
      g.beginPath();
      g.moveTo(c + Math.cos(a) * c * 0.4, c + Math.sin(a) * c * 0.4);
      g.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c);
      g.stroke();
    }
    for (const q of [0.62, 0.82]) {
      g.beginPath();
      g.arc(c, c, c * q, 0, 7);
      g.stroke();
    }
    g.strokeStyle = "rgba(50,48,46,.22)";
    g.lineWidth = 22;
    for (const q of [0.56, 0.73, 0.9]) {
      g.beginPath();
      g.arc(c, c, c * q, 0, 7);
      g.stroke();
    }
  });
  const pg = new THREE.RingGeometry(7.4, 17.7, 72, 8).rotateX(-Math.PI / 2);
  {
    const p = pg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, w.height(X + p.getX(i), Z + p.getZ(i)) - y0 + 0.02);
    p.needsUpdate = true;
    pg.computeVertexNormals();
  }
  const pad = new THREE.Mesh(
    pg,
    new THREE.MeshStandardMaterial({
      map: con,
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -14,
    }),
  );
  pad.position.y = 0.14;
  pad.receiveShadow = true;
  pad.renderOrder = 2;
  G.add(pad);
  // black and white kerb, green wall, earth
  B.ring("matte", 96, (a, i) =>
    B.add(
      "matte",
      box(0.4, 0.3, 0.54),
      i % 2 ? 0xeeeae0 : 0x1c1c1e,
      Math.cos(a) * 8.12,
      0.27,
      Math.sin(a) * 8.12,
      0,
      -a,
      0,
    ),
  );
  {
    const t = canvas(512, 128, (g, W, H) => {
      const r = rngOf(8);
      g.fillStyle = "#3a7d4c";
      g.fillRect(0, 0, W, H);
      for (let y = 0; y < 8; y++)
        for (let x = -1; x < 9; x++) {
          const v = r() * 22 - 8;
          g.fillStyle = `rgb(${62 + v},${150 + v},${88 + v})`;
          g.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 16 + 1.5, 61, 13);
        }
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? "30,70,40" : "120,190,130"},${r() * 0.16})`;
        g.fillRect(r() * W, r() * H, 2 + r() * 26, 1 + r() * 8);
      }
      const d = g.createLinearGradient(0, H * 0.62, 0, H);
      d.addColorStop(0, "rgba(70,62,46,0)");
      d.addColorStop(1, "rgba(70,62,46,.6)");
      g.fillStyle = d;
      g.fillRect(0, 0, W, H);
    });
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(23, 1);
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(7.5, 7.58, 0.95, 72, 1, true),
      new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, roughness: 0.75 }),
    );
    m.position.y = 0.62;
    m.receiveShadow = m.castShadow = true;
    G.add(m);
  }
  B.add("matte", new THREE.RingGeometry(7.18, 7.56, 64).rotateX(-Math.PI / 2), 0x3d9156, 0, 1.095, 0);
  B.add("matte", new THREE.CircleGeometry(7.2, 48).rotateX(-Math.PI / 2), 0x4c5a2c, 0, 1.0, 0);
  // railing: green pipes, yellow squares on pins, spear posts
  const rg = 0x1c4a3a,
    yl = 0xf0b61a;
  for (const h of [1.27, 1.72, 1.98])
    B.add("satin", new THREE.TorusGeometry(7.4, 0.028, 6, 96).rotateX(Math.PI / 2), rg, 0, h, 0);
  B.ring("satin", 12, (a) => {
    const x = Math.cos(a) * 7.4,
      z = Math.sin(a) * 7.4;
    B.add("satin", cyl(0.045, 0.045, 1.02, 10), rg, x, 1.56, z);
    B.add("satin", new THREE.ConeGeometry(0.055, 0.17, 10), yl, x, 2.15, z);
  });
  B.ring("satin", 72, (a, i) => {
    if (i % 6 === 0) return;
    const x = Math.cos(a) * 7.4,
      z = Math.sin(a) * 7.4,
      q = -a + Math.PI / 2;
    for (const [y, h] of [
      [1.285, 0.17],
      [1.79, 0.3],
    ])
      B.add("satin", box(0.036, h, 0.03), yl, x, y, z, 0, q);
    /* the squares are hollow */ for (const s of [1, -1]) {
      B.add("satin", box(0.3, 0.045, 0.05), yl, x, 1.5 + s * 0.13, z, 0, q);
      B.add("satin", box(0.045, 0.3, 0.05), yl, x + Math.sin(a) * 0.13 * s, 1.5, z - Math.cos(a) * 0.13 * s, 0, q);
    }
  });
  // basin
  B.add("matte", new THREE.CylinderGeometry(3.75, 3.85, 0.62, 48, 1, true), 0xd8d5cc, 0, 1.25, 0);
  B.add("matte", new THREE.CylinderGeometry(3.45, 3.45, 0.62, 48, 1, true).scale(-1, 1, 1), 0x9fb7b4, 0, 1.25, 0);
  B.add("matte", new THREE.RingGeometry(3.43, 3.77, 48).rotateX(-Math.PI / 2), 0xe2dfd6, 0, 1.56, 0);
  const wn = view.terrain.waterN.clone();
  wn.needsUpdate = true;
  wn.repeat.set(2.2, 2.2);
  const wat = new THREE.Mesh(
    new THREE.CircleGeometry(3.45, 40).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x2c5552,
      roughness: 0.1,
      metalness: 0.1,
      normalMap: wn,
      normalScale: new THREE.Vector2(0.5, 0.5),
    }),
  );
  wat.position.y = 1.42;
  G.add(wat);
  S.wn = wn;
  // tower of polished black granite, gold emblems, a clock that tells the time
  const bk = 0x17191c,
    W = new Build(),
    TW = new THREE.Group();
  TW.scale.setScalar(0.84);
  TW.position.y = 0.18;
  G.add(TW);
  W.add("gloss", box(2.7, 0.7, 2.7), 0x202327, 0, 1.5, 0);
  W.add("gloss", box(2.2, 0.4, 2.2), bk, 0, 2.0, 0);
  W.add("gloss", box(1.96, 3.9, 1.96), bk, 0, 4.1, 0);
  for (const s of [1, -1])
    for (const [a, b] of [
      [1, 0],
      [0, 1],
    ]) {
      for (const o of [-0.6, 0.6])
        W.add(
          "gloss",
          box(a ? 0.05 : 0.16, 3.6, a ? 0.16 : 0.05),
          0x26292e,
          s * a * 0.985 + (a ? 0 : o),
          4.05,
          s * b * 0.985 + (a ? o : 0),
        );
      W.add(
        "gold",
        cyl(0.44, 0.44, 0.05, 28).rotateX(Math.PI / 2),
        0xd9a016,
        s * a * 1.0,
        3.35,
        s * b * 1.0,
        0,
        a ? Math.PI / 2 : 0,
      );
      W.add(
        "gloss",
        cyl(0.3, 0.3, 0.06, 24).rotateX(Math.PI / 2),
        0x5a1512,
        s * a * 1.01,
        3.35,
        s * b * 1.01,
        0,
        a ? Math.PI / 2 : 0,
      );
    }
  W.add("gloss", box(2.36, 0.34, 2.36), bk, 0, 6.2, 0);
  W.add("satin", box(2.5, 0.14, 2.5), 0x1f7d4a, 0, 6.42, 0);
  W.add("gloss", box(2.1, 0.16, 2.1), 0x24272b, 0, 6.55, 0);
  W.add("gloss", box(1.24, 1.24, 1.24), bk, 0, 7.24, 0);
  W.add("gloss", box(1.32, 0.08, 1.32), 0x2c3036, 0, 7.9, 0);
  for (const [i, a] of [0, Math.PI / 2, Math.PI, -Math.PI / 2].entries()) {
    rhinoHead(W, Math.sin(a) * 1.12, 5.5, Math.cos(a) * 1.12, a, 1.22);
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const f = new THREE.Mesh(
      new THREE.CircleGeometry(0.47, 32),
      new THREE.MeshStandardMaterial({
        map: t,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.12,
        roughness: 0.5,
      }),
    );
    f.position.set(Math.sin(a) * 0.632, 7.24, Math.cos(a) * 0.632);
    f.rotation.y = a;
    TW.add(f);
    S.clocks.push([c, t, f.material]);
    void i;
  }
  W.done(TW);
  // four sweeping arches from the tower down to the wall
  for (let q = 0; q < 4; q++) {
    const a = Math.PI / 4 + (q * Math.PI) / 2,
      n = 26,
      W = 0.74,
      T = 0.22,
      P = [];
    for (let i = 0; i <= n; i++) {
      {
        const u = i / n;
        P.push([0.76 + u * 6.64, 1.0 + 3.25 * (1 - 0.28 * u - 0.72 * u ** 2.2)]);
      }
    }
    const g = new THREE.BufferGeometry(),
      v = [],
      ix = [];
    for (let i = 0; i <= n; i++) {
      const A = P[Math.max(0, i - 1)],
        C = P[Math.min(n, i + 1)],
        dx = C[0] - A[0],
        dy = C[1] - A[1],
        l = hyp(dx, dy),
        nx = ((-dy / l) * T) / 2,
        ny = ((dx / l) * T) / 2;
      for (const [s, k] of [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ])
        v.push(P[i][0] + nx * k, P[i][1] + ny * k, (s * W) / 2);
    }
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 4; k++) {
        const A = i * 4 + k,
          C = i * 4 + ((k + 1) % 4);
        ix.push(A, A + 4, C, C, A + 4, C + 4);
      }
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(ix);
    const h = g.toNonIndexed();
    h.computeVertexNormals();
    h.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(h.attributes.position.count * 2), 2));
    B.add("satin", h, 0x39424c, 0, 0, 0, 0, -a, 0);
    for (const s of [1, -1])
      B.add(
        "satin",
        tube(
          P.map((p) => [p[0], p[1] + 0.02, s * (W / 2 + 0.01)]),
          0.03,
          26,
          5,
        ),
        0xd7dadb,
        0,
        0,
        0,
        0,
        -a,
        0,
      );
  }
  // clipped round bushes and flowers
  B.ring("leaf", 12, (a, i) => {
    const r = i % 3 ? 5.75 : 5.2,
      s = 0.72 + ((i * 37) % 10) * 0.03;
    B.add(
      "leaf",
      clump(s, i),
      i % 4 === 1 ? 0xb4b84e : 0x6d8f42,
      Math.cos(a + 0.13) * r,
      1.05 + s * 0.78,
      Math.sin(a + 0.13) * r,
    );
  });
  B.ring("leaf", 40, (a, i) =>
    B.add(
      "leaf",
      clump(0.2 + (i % 5) * 0.02, i),
      [0x86a24e, 0xc8584a, 0x86a24e, 0xe0a83a][i % 4],
      Math.cos(a) * (6.65 + (i % 3) * 0.12),
      1.14,
      Math.sin(a) * (6.65 + (i % 3) * 0.12),
    ),
  );
  // fountain: a skirt of water from under the ledge, and a ring of small jets
  const sp = (S.spray = spray(3600, (r, i) => {
    if (i % 5) {
      const a = r() * TAU,
        s = 1.2 + r() * 1.35,
        up = r() < 0.4 ? 3.4 + r() * 2.2 : 1.0 + r() * 1.4;
      return [Math.cos(a) * 1.0, up > 3 ? 5.6 : 4.3, Math.sin(a) * 1.0, Math.cos(a) * s, up, Math.sin(a) * s];
    }
    const a = (((r() * 16) | 0) / 16) * TAU,
      s = 0.5 + r() * 0.12;
    return [Math.cos(a) * 3.0, 1.5, Math.sin(a) * 3.0, -Math.cos(a) * s, 4.6 + r() * 0.5, -Math.sin(a) * s];
  }));
  G.add(sp);
  // ---- the junction around it: splitter islands with police booths, lights on arms, twin-arm lamps, a high mast
  const at = (x, z) => [x - X, w.height(x, z) - y0, z - Z],
    isl = (x, z, L, W, a) => {
      const [px, py, pz] = at(x, z),
        s = new THREE.Shape();
      s.moveTo(-W / 2, -L / 2);
      s.lineTo(W / 2, -L / 2);
      s.quadraticCurveTo(W * 0.55, L * 0.3, 0, L / 2);
      s.quadraticCurveTo(-W * 0.55, L * 0.3, -W / 2, -L / 2);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: 10 }).rotateX(
        -Math.PI / 2,
      );
      B.add("matte", g, 0xd9d5ca, px, py + 0.05, pz, 0, a);
      B.add("matte", g.clone().scale(0.88, 1.12, 0.92), 0x5d6b35, px, py + 0.06, pz, 0, a);
      for (let i = 0; i < 5; i++)
        B.add(
          "leaf",
          clump(0.34 + (i % 3) * 0.08, i + x),
          0x7a9a48,
          px + Math.sin(a) * (i - 2) * L * 0.15,
          py + 0.55,
          pz + Math.cos(a) * (i - 2) * L * 0.15,
        );
    };
  const NA = -0.13;
  isl(386.2, 678, 13, 4.2, NA + Math.PI);
  isl(389.6, 735, 13, 4.4, NA);
  isl(358, 700, 11, 3.2, Math.PI / 2 - 0.1);
  isl(420, 711, 9, 2.6, -Math.PI / 2 + 0.1);
  const booth = (x, z, a) => {
    const [px, py, pz] = at(x, z),
      b = new Build(),
      o = new THREE.Group();
    for (const u of [-0.62, 0.62])
      for (const v of [-0.62, 0.62]) b.add("satin", cyl(0.05, 0.05, 2.3, 8), 0xf3f3f0, u, 1.35, v);
    b.add("satin", box(1.4, 0.95, 1.4), 0xf3f3f0, 0, 0.72, 0);
    b.add("satin", box(1.44, 0.3, 1.44), 0xc8202c, 0, 0.5, 0);
    b.add("satin", box(1.75, 0.12, 1.75), 0xf3f3f0, 0, 2.55, 0);
    b.add("satin", box(1.5, 1.2, 1.5), 0xf6f6f2, 0, 3.2, 0);
    b.add("satin", box(1.56, 0.12, 1.56), 0x1d4f9c, 0, 3.84, 0);
    b.add("metal", box(1.7, 0.05, 1.1), 0x16243c, 0, 4.35, 0, 0.42);
    b.add("metal", cyl(0.04, 0.04, 0.5, 6), 0x9aa0a5, 0, 4.1, 0);
    b.done(o);
    for (const q of [0, 1, 2, 3]) {
      const s = sign(
        1.36,
        1.05,
        ["ट्राफिक प्रहरी", "चौबिसकोठी"],
        q % 2 ? "#c8202c" : "#f6f6f2",
        q % 2 ? "#fff" : "#1d4f9c",
        256,
      );
      s.position.set(Math.sin((q * Math.PI) / 2) * 0.765, 3.2, Math.cos((q * Math.PI) / 2) * 0.765);
      s.rotation.y = (q * Math.PI) / 2;
      o.add(s);
    }
    o.position.set(px, py + 0.3, pz);
    o.rotation.y = a;
    G.add(o);
    w.addPost(x, z, 0.85);
  };
  booth(386.4, 675, NA);
  booth(389.4, 737.5, NA);
  const mast = (x, z, a, L) => {
    const [px, py, pz] = at(x, z),
      ux = Math.cos(a),
      uz = -Math.sin(a);
    B.add("metal", cyl(0.09, 0.13, 6.4, 12), 0xb9bec2, px, py + 3.2, pz);
    B.add(
      "metal",
      tube(
        [
          [px, py + 5.9, pz],
          [px + ux * L * 0.4, py + 6.25, pz + uz * L * 0.4],
          [px + ux * L, py + 6.3, pz + uz * L],
        ],
        0.055,
        12,
        6,
      ),
      0xb9bec2,
    );
    for (const f of [1, 0.02]) {
      const hx = px + ux * L * f,
        hz = pz + uz * L * f,
        hy = py + (f > 0.5 ? 5.75 : 3.6);
      B.add("matte", box(0.36, 1.02, 0.3), 0x16181a, hx, hy, hz, 0, a + Math.PI / 2);
      const ax_ = Math.abs(ux) > 0.7 ? 0 : 1;
      [0.32, 0, -0.32].forEach((k, n) => {
        const am = new THREE.Mesh(
          ball(0.115, 0.115, 0.215, 12),
          ((S.sig ||= [[], []])[ax_][n] ||= new THREE.MeshBasicMaterial()),
        );
        am.position.set(hx, hy + k, hz);
        am.rotation.y = a;
        G.add(am);
        for (const s of [1, -1])
          B.add(
            "matte",
            new THREE.CylinderGeometry(0.15, 0.15, 0.2, 14, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2),
            0x101214,
            hx + uz * -0.23 * s,
            hy + k,
            hz + ux * 0.23 * s,
            0,
            a + (s > 0 ? 0 : Math.PI),
          );
      });
    }
    w.addPost(x, z, 0.16);
  };
  mast(365, 683, 0.1, 7);
  mast(411, 728, Math.PI + 0.1, 7);
  mast(414, 684, Math.PI * 1.5 + 0.1, 6);
  mast(363, 729, Math.PI / 2 + 0.1, 6);
  const twin = (x, z, a) => {
    const [px, py, pz] = at(x, z),
      ux = Math.cos(a),
      uz = -Math.sin(a);
    B.add("metal", cyl(0.07, 0.12, 7.2, 12), 0xc9cdd0, px, py + 3.6, pz);
    for (const s of [1, -1]) {
      B.add(
        "metal",
        tube(
          [
            [px, py + 6.4, pz],
            [px + ux * s * 0.5, py + 7.1, pz + uz * s * 0.5],
            [px + ux * s * 1.3, py + 7.75, pz + uz * s * 1.3],
            [px + ux * s * 2.1, py + 8.05, pz + uz * s * 2.1],
          ],
          0.04,
          12,
          6,
        ),
        0xc9cdd0,
      );
      B.add("satin", box(0.75, 0.07, 0.24), 0xe8eaeb, px + ux * s * 2.35, py + 8.1, pz + uz * s * 2.35, 0, a, s * 0.2);
      B.add("lamp", box(0.6, 0.02, 0.18), 0xffffff, px + ux * s * 2.35, py + 8.05, pz + uz * s * 2.35, 0, a, s * 0.2);
      S.lamps.push([x + ux * s * 2.35, z + uz * s * 2.35, y0 + py + 8]);
    }
    w.addPost(x, z, 0.14);
  };
  for (const [x, z] of [
    [369, 676],
    [405, 677],
    [371, 737],
    [409, 737],
  ])
    twin(x, z, Math.atan2(706 - z, x - 389) + Math.PI);
  {
    const [px, py, pz] = at(394, 742);
    B.add("metal", cyl(0.16, 0.34, 20, 14), 0xb4b9bd, px, py + 10, pz);
    B.add("metal", new THREE.TorusGeometry(1.15, 0.05, 6, 24).rotateX(Math.PI / 2), 0x9aa0a5, px, py + 19.8, pz);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      B.add(
        "satin",
        box(0.5, 0.16, 0.34),
        0xd9dcde,
        px + Math.cos(a) * 1.2,
        py + 19.8,
        pz + Math.sin(a) * 1.2,
        0.35,
        -a + Math.PI / 2,
      );
      B.add(
        "lamp",
        box(0.4, 0.03, 0.26),
        0xffffff,
        px + Math.cos(a) * 1.22,
        py + 19.7,
        pz + Math.sin(a) * 1.22,
        0.35,
        -a + Math.PI / 2,
      );
    }
    for (const [dx, dz] of [
      [0, -3],
      [-13, -9],
      [12, -9],
      [-8, 9],
      [9, 9],
      [0, -21],
    ])
      S.lamps.push([394 + dx, 742 + dz, dx || dz > -4 ? y0 + py + 19.6 : y0 + py + 19.6]);
    w.addPost(394, 742, 0.4);
  }
  // green mesh fence on the northern median
  {
    const c = canvas(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      g.strokeStyle = "#1f7a45";
      g.lineWidth = 5;
      for (let i = 0; i < 64; i += 16) {
        g.beginPath();
        g.moveTo(i + 8, 0);
        g.lineTo(i + 8, 64);
        g.moveTo(0, i + 8);
        g.lineTo(64, i + 8);
        g.stroke();
      }
    });
    c.wrapS = c.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map: c, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6 });
    for (let i = 0; i < 14; i++) {
      const z0 = 668 - i * 2.6,
        z1 = z0 - 2.6,
        X_ = (q) => 383.4 - (668 - q) * 0.045,
        a = at(X_(z0), z0),
        b = at(X_(z1), z1),
        g = new THREE.PlaneGeometry(2.6, 1.05),
        v = g.attributes.uv;
      for (let k = 0; k < 4; k++) v.setXY(k, v.getX(k) * 8, v.getY(k) * 3.2);
      const f = new THREE.Mesh(g, m);
      f.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.78, (a[2] + b[2]) / 2);
      f.rotation.y = Math.PI / 2 - 0.045;
      G.add(f);
      B.add("satin", box(0.05, 1.3, 0.05), 0x17573a, a[0], a[1] + 0.65, a[2]);
    }
  }
  // zebra crossings on all arms
  for (const [x, z, a, W] of [
    [384.6, 671.5, NA, 19],
    [392.5, 744, NA, 19],
    [351.5, 699.5, Math.PI / 2 - 0.12, 11],
    [428, 714, Math.PI / 2 + 0.3, 9],
  ])
    for (let o = -W / 2; o <= W / 2; o += 1.05) {
      const [px, py, pz] = at(x + Math.cos(a) * o, z - Math.sin(a) * o);
      B.add("matte", box(0.52, 0.02, 3), 0xe9e7df, px, py + 0.14, pz, 0, a);
    }
  // bus shelters by the forest, green glass and flat roofs
  for (let i = 0; i < 3; i++) {
    const [px, py, pz] = at(360.5 - i * 1.1, 655 - i * 9.5),
      a = Math.PI / 2 - 0.13;
    B.add("matte", box(7.6, 0.18, 2.6), 0xb9b5aa, px, py + 0.1, pz, 0, a);
    B.add("satin", box(8, 0.3, 3), 0xe9e4d2, px, py + 3.0, pz, 0, a);
    B.add("satin", box(8.06, 0.1, 3.06), 0x2b7d6e, px, py + 2.84, pz, 0, a);
    for (const s of [-3.6, 0, 3.6])
      B.add(
        "metal",
        cyl(0.05, 0.05, 2.8, 8),
        0x8fa3a0,
        px + Math.cos(a) * s - Math.sin(a) * -1.1 * -1,
        py + 1.45,
        pz - Math.sin(a) * s + Math.cos(a) * -1.1 * -1,
      );
    B.add("glass", box(7.4, 1.9, 0.05), 0xffffff, px - Math.sin(a) * 1.2, py + 1.5, pz - Math.cos(a) * 1.2, 0, a);
    B.add("matte", box(6.6, 0.08, 0.45), 0x8a5b34, px - Math.sin(a) * 0.8, py + 0.6, pz - Math.cos(a) * 0.8, 0, a);
  }
  B.done(G);
  w.addPost(X, Z, 7.9);
  // the traffic policeman on the concrete ring
  S.copAt = [380.4, 716.6];
  S.cop = makeCop(1);
  S.cop.position.set(...at(...S.copAt));
  S.cop.position.y += 0.17;
  G.add(S.cop);
  w.addPost(...S.copAt, 0.35);
  // Shanghai Plaza's long boards above the shops on the north-east corner
  const boards = (x, z, a, y, L) => {
    const [px, , pz] = at(x, z),
      o = new THREE.Group();
    let t = 0;
    for (const [W, H, T, bg, fg] of L) {
      const s = sign(W, H, T, bg, fg, 1024);
      s.position.set(t + W / 2, y + H / 2, 0);
      o.add(s);
      const b = new THREE.Mesh(box(W, H, 0.1), new THREE.MeshStandardMaterial({ color: 0x5b4a3c, roughness: 0.95 }));
      b.position.set(t + W / 2, y + H / 2, -0.07);
      b.castShadow = true;
      o.add(b);
      t += W + 0.15;
    }
    o.position.set(px, w.height(x, z) - y0, pz);
    o.rotation.y = a;
    G.add(o);
  };
  const nb = (x, z) => {
    let b = null,
      d = 1e9;
    for (const q of w.near(x, z)) {
      const e = hyp(q.cx - x, q.cz - z);
      if (e < d) {
        d = e;
        b = q;
      }
    }
    return b;
  };
  {
    const q = nb(419, 736);
    if (q)
      for (const [y, h, T, bg] of [
        [3.5, 1.05, ["PRIME BANK LTD."], "#a3155c"],
        [1.0, 0, 0, 0],
      ])
        if (h)
          for (const [x, z, a, L] of [
            [q.x0 - 0.12, q.cz, -Math.PI / 2, q.z1 - q.z0],
            [q.cx, q.z0 - 0.12, Math.PI, q.x1 - q.x0],
          ]) {
            const s = sign(Math.min(9, L * 0.82), h, T, bg, "#fff", 512);
            s.position.set(x - X, q.y - y0 + y, z - Z);
            s.rotation.y = a;
            G.add(s);
          }
  }
  boards(404.6, 668.5, -Math.PI / 2 - 0.13 + Math.PI, 7.4, [
    [12, 4.6, ["Crystal 4K TV", "नयाँ वर्ष अफर"], "#1f9fd6"],
    [11, 5.2, [""], "#6d2f26"],
  ]);
  boards(409.5, 699.5, 0.35, 7.4, [
    [9, 2.2, ["SHANGHAI PLAZA"], "#22262b", "#f4f4f4"],
    [6.5, 1.8, ["होटल · क्याफे"], "#c8202c"],
  ]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2,
      x = X + Math.cos(a) * 6.9,
      z = Z + Math.sin(a) * 6.9;
    B2(G, x - X, z - Z);
    S.lamps.push([x, z, y0 + 1.35, 1]);
  }
  lit(S, G, view, S.lamps);
  S.G = G;
  S.step = (dt, hour, hor, sun) => {
    shine(S);
    const h = hour % 24,
      m = (h % 1) * 60;
    if (S.last !== Math.floor(m)) {
      S.last = Math.floor(m);
      for (const [c, t, M] of S.clocks) {
        const g = c.getContext("2d");
        g.fillStyle = "#f4f1e6";
        g.fillRect(0, 0, 128, 128);
        g.translate(64, 64);
        for (let i = 0; i < 12; i++) {
          g.save();
          g.rotate((i / 12) * TAU);
          g.fillStyle = "#17191c";
          g.fillRect(-2, -58, 4, i % 3 ? 8 : 15);
          g.restore();
        }
        for (const [A, l, q] of [
          [(h / 12) * TAU, 32, 7],
          [(m / 60) * TAU, 50, 4],
        ]) {
          g.save();
          g.rotate(A);
          g.fillStyle = "#17191c";
          g.fillRect(-q / 2, -l, q, l + 6);
          g.restore();
        }
        g.setTransform(1, 0, 0, 1, 0, 0);
        t.needsUpdate = true;
        M.emissiveIntensity = 0.08 + night.value * 0.75;
      }
    }
    wn.offset.x = (clock.value * 0.05) % 1;
    wn.offset.y = (clock.value * 0.037) % 1;
    for (const x of [0, 1]) {
      const on = signal(x);
      S.sig[x].forEach((m, n) =>
        m.color.setHex(2 - n === on ? [0xff2a18, 0xffa51e, 0x28ff8a][n] : [0x300a08, 0x2e1c06, 0x08281a][n]),
      );
    }
    {
      const m = S.cop,
        t = clock.value,
        c = view.cam.position,
        near = hyp(c.x - S.copAt[0], c.z - S.copAt[1]) < 90;
      m.visible = near;
      if (near) {
        posePerson(m, "idle", t, 0, { root: null });
        const u = m.userData.B,
          go = signal(0) === 0;
        m.rotation.y = lerp(m.rotation.y, go ? Math.PI / 2 : 0, 0.05);
        const w = Math.sin(t * 5) * 0.25;
        u.aL.rotation.set(0, 0, 1.5);
        u.fL.rotation.set(-0.06, 0, 0);
        u.aR.rotation.set(-1.35, 0, -0.25);
        u.fR.rotation.set(-1.2 - w, 0, 0);
      }
    }
    sp.userData.u.uC.value.setRGB(hor.r * 0.8 + sun.r * 0.5, hor.g * 0.8 + sun.g * 0.5, hor.b * 0.85 + sun.b * 0.5);
  };
  return S;
}
