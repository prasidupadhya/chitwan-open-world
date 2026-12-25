// Bharatpur Airport and its flights.

import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { clock, night } from "../render/sharedUniforms.js";
import { Build, V3, ball, box, canvas, clump, cyl, lit, shine, sign, tube } from "./landmarkParts.js";
import { FIELD } from "./landmarkSites.js";
import { Geo } from "./meshBuilder.js";
import { haloMat } from "./streetLamps.js";
import { TAU, clamp, hyp, lerp, rngOf } from "./world.js";

// ================= Bharatpur Airport (runway 15/33, about 1200 m) =================
const D = [0.479, 0.8778],
  E_ = [0.8778, -0.479],
  P0 = [-76.3, 696.2]; // along the runway from its north-west end, across it towards the terminal

const RW = (s, o = 0) => [P0[0] + D[0] * s + E_[0] * o, P0[1] + D[1] * s + E_[1] * o];

export function turboprop(livery = 0) {
  // a 23 m high-wing twin like the ones that fly to Kathmandu; an invented airline
  const G = new THREE.Group(),
    B = new Build(),
    L = 22.7,
    n = 44,
    m = 48,
    v = [],
    c = [],
    ix = [],
    W = [0.93, 0.94, 0.95],
    C1 = livery ? [0.05, 0.32, 0.25] : [0.06, 0.2, 0.5],
    C2 = livery ? [0.95, 0.6, 0.1] : [0.8, 0.1, 0.12];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      z = L / 2 - t * L,
      r =
        1.43 *
        (t < 0.16
          ? Math.sin((Math.min(1, t / 0.16) * Math.PI) / 2) ** 0.62
          : t < 0.62
            ? 1
            : 1 - ((t - 0.62) / 0.38) ** 1.7 * 0.9),
      cy = 2.4 + (t > 0.62 ? ((t - 0.62) / 0.38) ** 1.6 * 1.05 : 0) - (t < 0.16 ? (1 - t / 0.16) ** 2 * 0.35 : 0);
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * TAU,
        y = Math.cos(a);
      v.push(Math.sin(a) * r, cy + y * r, z);
      const tail = t > 0.74 + y * 0.06,
        k = tail ? C1 : y > -0.42 && y < -0.22 ? C1 : y > -0.52 && y <= -0.42 ? C2 : W;
      c.push(...k);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j;
      ix.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2);
    }
  const f = new THREE.BufferGeometry();
  f.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  f.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  f.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
  f.setIndex(ix);
  f.computeVertexNormals();
  B.add("satin", f, 0xffffff);
  const wing = (span, c0, c1, t, sweep = 0) => {
    const s = new THREE.BufferGeometry(),
      q = [],
      N = 10,
      id = [];
    const sec = (x, ch, z0) => {
      for (let i = 0; i < N * 2; i++) {
        const u = i < N ? i / (N - 1) : 1 - (i - N) / (N - 1),
          th = t * ch * 2.6 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
        q.push(x, i < N ? th * 1.25 : -th * 0.75, z0 + ch * (0.35 - u));
      }
    };
    for (const x of [-span / 2, -span * 0.22, 0, span * 0.22, span / 2])
      sec(x, Math.abs(x) > span * 0.3 ? c1 : c0, -Math.abs(x) * sweep);
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < N * 2; i++) {
        const a = k * N * 2 + i,
          b = k * N * 2 + ((i + 1) % (N * 2));
        id.push(a, a + N * 2, b, b, a + N * 2, b + N * 2);
      }
    for (const [o, d] of [
      [0, 1],
      [4 * N * 2, 0],
    ])
      for (let i = 1; i < N * 2 - 1; i++) d ? id.push(o, o + i, o + i + 1) : id.push(o, o + i + 1, o + i);
    s.setAttribute("position", new THREE.Float32BufferAttribute(q, 3));
    s.setIndex(id);
    const g = s.toNonIndexed();
    g.computeVertexNormals();
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return g;
  };
  B.add("satin", wing(24.6, 2.55, 1.6, 0.17), 0xe9ebee, 0, 3.98, 0.6);
  B.add("satin", ball(1.0, 0.42, 1.9, 20), 0xf0f1f3, 0, 3.72, 0.5);
  B.add("satin", wing(7.4, 1.6, 1.05, 0.12, 0.12), 0xe9ebee, 0, 7.55, -10.1);
  {
    const s = new THREE.Shape();
    s.moveTo(2.9, 0);
    s.lineTo(-1.5, 0);
    s.lineTo(-1.9, 4.2);
    s.lineTo(-0.1, 4.2);
    s.lineTo(1.0, 1.5);
    s.closePath();
    B.add(
      "satin",
      new THREE.ExtrudeGeometry(s, {
        depth: 0.2,
        bevelEnabled: true,
        bevelSize: 0.04,
        bevelThickness: 0.06,
        bevelSegments: 2,
      })
        .translate(0, 0, -0.1)
        .rotateY(-Math.PI / 2),
      livery ? 0x0f5a45 : 0x123c86,
      0,
      3.4,
      -8.4,
    );
  }
  for (let i = 0; i < 15; i++)
    for (const s of [1, -1])
      if (i !== 1)
        B.add(
          "gloss",
          new THREE.CapsuleGeometry(0.12, 0.16, 4, 10).scale(0.3, 1, 1),
          0x11161c,
          s * 1.41,
          2.62,
          6.4 - i * 0.78,
        );
  for (const [x, z, r, w] of [
    [0.36, 10.0, 0.38, 0.62],
    [-0.36, 10.0, -0.38, 0.62],
    [0.94, 9.45, 1.05, 0.6],
    [-0.94, 9.45, -1.05, 0.6],
  ])
    B.add("gloss", box(w, 0.42, 0.05), 0x0e1216, x, 3.0, z, -0.5, r);
  for (const s of [1, -1]) B.add("satin", box(0.02, 1.75, 0.8), 0xd2d5d9, s * 1.425, 2.3, s > 0 ? 7.6 : -6.6);
  const props = [];
  for (const s of [1, -1]) {
    const e = new THREE.LatheGeometry(
      [
        [0.0, -2.3],
        [0.22, -2.2],
        [0.5, -1.2],
        [0.58, 0.2],
        [0.55, 1.3],
        [0.42, 1.75],
        [0.0, 1.78],
      ].map((p) => new THREE.Vector2(...p)),
      20,
    ).rotateX(Math.PI / 2);
    B.add("satin", e, livery ? 0x0f5a45 : 0x123c86, s * 4.05, 3.35, 1.9);
    B.add("gloss", box(0.42, 0.24, 0.1), 0x101214, s * 4.05, 2.95, 3.55);
    const g = new THREE.Group(),
      b = new Build();
    b.add("metal", new THREE.ConeGeometry(0.3, 0.75, 18).rotateX(Math.PI / 2), 0xc9ccd0, 0, 0, 0.3);
    for (let i = 0; i < 6; i++)
      b.add(
        "gloss",
        box(0.2, 1.75, 0.035).translate(0, 1.05, 0).rotateY(0.5),
        0x1a1c1f,
        0,
        0,
        0.1,
        0,
        0,
        (i / 6) * TAU,
      );
    b.done(g);
    g.position.set(s * 4.05, 3.35, 3.8);
    const d = new THREE.Mesh(
      new THREE.CircleGeometry(1.96, 40),
      new THREE.MeshBasicMaterial({
        color: 0x33363a,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    d.position.copy(g.position);
    G.add(g, d);
    props.push([g, d]);
  }
  const wheel = (x, z, r) => {
    for (const o of [-0.2, 0.2]) {
      B.add("matte", cyl(r, r, 0.24, 20).rotateZ(Math.PI / 2), 0x141518, x + o, r, z);
      B.add("metal", cyl(r * 0.5, r * 0.5, 0.26, 14).rotateZ(Math.PI / 2), 0x9a9da0, x + o, r, z);
    }
    B.add("metal", cyl(0.07, 0.09, 1.2, 10), 0xa8abaf, x, r + 0.55, z);
  };
  wheel(0, 8.1, 0.3);
  wheel(2.05, -0.4, 0.43);
  wheel(-2.05, -0.4, 0.43);
  for (const s of [1, -1]) B.add("satin", ball(0.55, 0.5, 1.9, 16), 0xeceef0, s * 1.65, 1.35, -0.4);
  B.done(G);
  for (const s of [1, -1]) {
    const t = sign(5.6, 0.72, [livery ? "RAPTI AIR" : "NARAYANI AIR"], "#eef0f2", livery ? "#0f5a45" : "#123c86", 512);
    t.material = new THREE.MeshStandardMaterial({ map: t.material.map, roughness: 0.5 });
    t.position.set(s * 1.33, 3.17, 3.6);
    t.rotation.set(0, (s * Math.PI) / 2, 0);
    t.rotateX(-0.42);
    G.add(t);
  }
  const nav = [];
  for (const [x, y, z, c] of [
    [12.2, 4, 0.5, 0xff2020],
    [-12.2, 4, 0.5, 0x20ff40],
    [0, 7.9, -11, 0xffffff],
    [0, 1.0, 0, 0xff3030],
  ]) {
    const l = new THREE.Mesh(ball(0.09, 0.09, 0.09, 8), new THREE.MeshBasicMaterial({ color: c }));
    l.position.set(x, y, z);
    G.add(l);
    nav.push(l);
  }
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([2.3, 2.1, 3.2, -2.3, 2.1, 3.2, 0, 1.1, 8.6], 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute([1, 0.97, 0.9, 1, 0.97, 0.9, 1, 0.97, 0.9], 3));
    const l = (G.userData.land = new THREE.Points(g, haloMat(7, true)));
    l.frustumCulled = false;
    l.visible = false;
    G.add(l);
  }
  G.userData.props = props;
  G.userData.nav = nav;
  return G;
}

let palmG;

const fanPalm = () =>
  (palmG ||= (() => {
    const B = new Build(),
      r = rngOf(9);
    B.add(
      "matte",
      tube(
        [
          [0, 0, 0],
          [0.05, 3, 0.04],
          [0.0, 6.5, 0.1],
          [0.06, 10, 0.05],
        ],
        0.15,
        14,
        9,
      ),
      0x8d8478,
    );
    for (let i = 0; i < 11; i++)
      B.add(
        "matte",
        new THREE.TorusGeometry(0.155, 0.014, 5, 12).rotateX(Math.PI / 2),
        0x6d655b,
        0.03,
        0.8 + i * 0.85,
        0.05,
      );
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        el = 1.15 - (i / 26) * 2.0,
        len = 1.15 + r() * 0.3,
        dx = Math.cos(el),
        dy = Math.sin(el);
      B.add(
        "matte",
        tube(
          [
            [0, 0, 0],
            [dx * len * 0.6, dy * len * 0.6 + 0.08, 0],
            [dx * len, dy * len, 0],
          ],
          0.02,
          6,
          4,
        ),
        0x6f7d3c,
        0.06,
        10,
        0.05,
        0,
        a,
      );
      const N = 15,
        v = [],
        ix = [];
      for (let k = 0; k < N; k++) {
        const b = (k / (N - 1) - 0.5) * 4.0,
          R = 0.95 * (1 - 0.12 * Math.abs(b)) * (0.9 + r() * 0.15),
          w = 0.13;
        const tip = [Math.cos(b) * R, Math.sin(b) * R, -0.22 * R * R - (k % 2) * 0.03],
          q = [
            [0, 0, 0],
            [Math.cos(b - w) * R * 0.62, Math.sin(b - w) * R * 0.62, 0.01],
            tip,
            [Math.cos(b + w) * R * 0.62, Math.sin(b + w) * R * 0.62, 0.01],
          ],
          o = v.length / 3;
        for (const p of q) v.push(...p);
        ix.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      g.setIndex(ix);
      g.rotateX(-Math.PI / 2 + 0.35)
        .rotateZ(el * 0.8 - 0.3)
        .translate(dx * len, dy * len, 0);
      const h = g.toNonIndexed();
      h.computeVertexNormals();
      h.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(h.attributes.position.count * 2), 2));
      B.add("matte", h, [0x4f6f2c, 0x5d7d34, 0x476428][i % 3], 0.06, 10, 0.05, 0, a);
    }
    const G = new THREE.Group();
    B.done(G);
    return G;
  })());

export function airport(view, w, statue) {
  const O = [330, w.height(330, 1090), 1090],
    G = new THREE.Group(),
    B = new Build(),
    S = {},
    r = rngOf(21),
    at = (x, z) => [x - O[0], w.height(x, z) - O[1], z - O[2]];
  G.position.set(...O);
  const A = new Geo(O),
    M = new Geo(O),
    line = (P) => {
      const p = P.flat();
      let len = 0;
      for (let i = 2; i < p.length; i += 2) len += hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      return { p, len };
    },
    curve = (P, n = 26) =>
      line(new THREE.CatmullRomCurve3(P.map((p) => new V3(p[0], 0, p[1]))).getSpacedPoints(n).map((q) => [q.x, q.z])),
    white = [0.92, 0.92, 0.89],
    yel = [0.95, 0.72, 0.08],
    tar = [0.34, 0.34, 0.36];
  const patch = (a, b, c, d, y, col, n = 14) => {
    const id = [];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n; j++) {
        const u = i / n,
          v = j / n,
          x = lerp(lerp(a[0], b[0], u), lerp(d[0], c[0], u), v),
          z = lerp(lerp(a[1], b[1], u), lerp(d[1], c[1], u), v);
        id.push(A.v(x, w.height(x, z) + y, z, 0, 1, 0, x * 0.16, z * 0.16, ...col));
      }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const q = i * (n + 1) + j;
        A.t(id[q], id[q + 1], id[q + n + 1]);
        A.t(id[q + 1], id[q + n + 2], id[q + n + 1]);
      }
  };
  // apron exactly where the satellite shows it, its white edge, the taxiway and the yellow lead-in lines
  const a1 = [226.8, 1097.4],
    a2 = [314.4, 1050.6],
    a3 = [345.9, 1108],
    a4 = [364, 1150],
    q3 = [347, 1158],
    q4 = [279.3, 1193.4];
  void a3;
  void a4;
  patch(a1, a2, q3, q4, 0.13, tar, 18);
  for (const [p, q] of [
    [a1, a2],
    [a2, q3],
    [q3, q4],
    [q4, a1],
  ])
    view.ribbon(M, line([p, q]), 0.28, 0, 0.2, white);
  for (const s of [
    [
      [256, 1155],
      [228, 1166],
      [204, 1176],
      [186, 1190],
      [178, 1196],
    ],
    [
      [206, 1174],
      [192, 1172],
      [178, 1166],
      [170, 1158],
    ],
  ])
    view.ribbon(A, curve(s), 7.6, 0, 0.12, tar);
  const lead = [
    [182, 1183],
    [204, 1173],
    [232, 1160],
    [256, 1149],
  ];
  view.ribbon(M, curve(lead), 0.11, 0, 0.21, yel);
  for (const P of [
    [
      [256, 1149],
      [272, 1139],
      [284, 1126],
      [283, 1108],
      [281, 1098],
      [287, 1090],
      [293, 1087],
    ],
    [
      [262, 1145],
      [285, 1136],
      [299, 1140],
      [306, 1152],
      [314, 1152],
      [324, 1146],
    ],
    [
      [262, 1147],
      [274, 1152],
      [283, 1165],
      [288, 1174],
      [281, 1177],
    ],
    [
      [256, 1149],
      [262, 1136],
      [258, 1118],
      [252, 1106],
      [244, 1106],
    ],
  ])
    view.ribbon(M, curve(P), 0.1, 0, 0.21, yel);
  {
    const h = [
      [250, 1144.6],
      [257, 1157.5],
    ];
    view.ribbon(M, line(h), 0.14, 0, 0.21, yel);
    view.ribbon(M, line(h), 0.14, 0.5, 0.21, yel);
  }
  {
    const n = 20,
      id = [A.v(...((q) => [q[0], w.height(...q) + 0.1, q[1]])(RW(1173, 13)), 0, 1, 0, 0, 0, ...tar)];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI,
        q = RW(1173 - Math.cos(a) * 25, 13 + Math.sin(a) * 18);
      id.push(A.v(q[0], w.height(...q) + 0.1, q[1], 0, 1, 0, q[0] * 0.16, q[1] * 0.16, ...tar));
      if (i) A.t(id[0], id[i + 1], id[i]);
    }
  } // turning pad at the south-east end
  // car park and the access loop round the drop-shaped garden
  patch([318, 1012], [366, 994], [386, 1036], [352, 1060], 0.11, [0.5, 0.49, 0.47], 12);
  view.ribbon(
    A,
    curve(
      [
        [404, 1030],
        [392, 1035],
        [378, 1043],
        [362, 1054],
        [356, 1063],
        [360, 1076],
        [370, 1092],
        [380, 1110],
        [388, 1116],
        [396, 1112],
        [398, 1104],
        [390, 1100],
        [381, 1098],
      ],
      40,
    ),
    4.2,
    0,
    0.13,
    [0.5, 0.49, 0.47],
  );
  for (let i = 0; i < 9; i++) {
    const f = i / 8;
    view.ribbon(
      M,
      line([
        [325 + f * 36, 1019 - f * 13.5],
        [328 + f * 36, 1025 - f * 13.5],
      ]),
      0.06,
      0,
      0.18,
      white,
    );
  }
  // runway numbers, threshold lights
  for (const [t, s, a] of [
    ["15", 104, 0],
    ["33", 1039, Math.PI],
  ]) {
    const [x, z] = RW(s),
      m = new THREE.Mesh(
        new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({
          transparent: true,
          roughness: 0.8,
          polygonOffset: true,
          polygonOffsetFactor: -6,
          polygonOffsetUnits: -20,
          map: canvas(256, 256, (g) => {
            g.fillStyle = "#ecebe4";
            g.font = "bold 230px 'Arial Narrow',Arial,sans-serif";
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(t, 128, 138);
          }),
        }),
      );
    m.position.set(...at(x, z));
    m.position.y += 0.2;
    m.rotation.y = Math.atan2(D[0], D[1]) + Math.PI + a;
    m.receiveShadow = true;
    G.add(m);
  }
  {
    const L = [],
      C = [];
    for (let s = 0; s <= 1196; s += 46)
      for (const o of [-16, 16]) {
        L.push(...RW(s, o));
        C.push(1, 0.93, 0.75);
      }
    for (const s of [-3, 1199])
      for (let o = -12; o <= 12; o += 4) {
        L.push(...RW(s, o));
        C.push(...(s < 0 ? [0.2, 1, 0.35] : [1, 0.16, 0.1]));
      }
    for (let i = 0; i < 4; i++) {
      L.push(...RW(190, -24 - i * 3));
      C.push(...(i < 2 ? [1, 1, 1] : [1, 0.1, 0.05]));
    }
    const p = [];
    for (let i = 0; i < L.length; i += 2) p.push(L[i] - O[0], w.height(L[i], L[i + 1]) - O[1] + 0.35, L[i + 1] - O[2]);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    const m = haloMat(1.5, true);
    S.lights = new THREE.Points(g, m);
    S.lights.frustumCulled = false;
    G.add(S.lights);
    for (let i = 0; i < p.length; i += 3)
      B.add("satin", cyl(0.05, 0.07, 0.34, 6), 0xd98a1c, p[i], p[i + 1] - 0.18, p[i + 2]);
  }
  // ---- terminal: white, light-blue stripes, control tower with a red roof
  const T = [352, 1099.5],
    ya = Math.atan2(0.5, 0.866),
    [tx, ty, tz] = at(...T),
    u = [0.5, 0.866],
    v_ = [0.866, -0.5],
    L = (a, y, b) => [tx + u[0] * a + v_[0] * b, ty + y, tz + u[1] * a + v_[1] * b],
    bx = (k, W, H, Dp, c, a, y, b) => B.add(k, box(Dp, H, W), c, ...L(a, y + H / 2, b), 0, ya);
  const wt = 0xf1f0ea,
    sky = 0x6fb4d8;
  bx("matte", 34, 0.5, 17.4, 0xb8b4aa, 0, -0.3, 0);
  bx("matte", 33, 7.3, 15, wt, 0, 0.1, 0);
  bx("matte", 33.8, 0.35, 15.8, 0xe4e2da, 0, 3.7, 0);
  bx("matte", 33.6, 0.9, 15.6, wt, 0, 7.4, 0);
  for (let i = -4; i <= 4; i++)
    for (const s of [1, -1]) {
      bx("matte", 0.9, 7.9, 0.3, sky, i * 4, 0.15, s * 7.6);
      if (i < 4) {
        bx("glass", 2.5, 1.7, 0.12, 0xffffff, i * 4 + 2, 4.9, s * 7.56);
        bx("matte", 2.8, 0.12, 0.3, 0xffffff, i * 4 + 2, 4.75, s * 7.6);
        if (Math.abs(i + 0.5) < 2) bx("glass", 2.7, 2.7, 0.12, 0xffffff, i * 4 + 2, 0.2, s * 7.56);
        else bx("glass", 2.5, 1.6, 0.12, 0xffffff, i * 4 + 2, 1.2, s * 7.56);
      }
    }
  bx("matte", 15, 0.28, 4.4, sky, 0, 3.25, 9.6);
  for (const a of [-6.8, -2.3, 2.3, 6.8]) B.add("satin", cyl(0.16, 0.16, 3.2, 12), wt, ...L(a, 1.6, 11.2));
  bx("matte", 12, 0.26, 3.4, sky, 0, 3.25, -9.1);
  for (const a of [-5.6, 0, 5.6]) B.add("satin", cyl(0.14, 0.14, 3.2, 12), wt, ...L(a, 1.6, -10.3));
  {
    const s = sign(12.5, 1.9, ["भरतपुर विमानस्थल", "BHARATPUR AIRPORT"], "#f3efe0", "#b3231b", 1024);
    s.position.set(...L(-4.5, 9.35, 7.7));
    s.rotation.y = Math.atan2(v_[0], v_[1]);
    G.add(s);
    const b = s.clone();
    b.position.set(...L(-4.5, 9.35, -7.7));
    b.rotation.y = s.rotation.y + Math.PI;
    G.add(b);
    bx("metal", 12.7, 2.05, 0.16, 0x8a8f94, -4.5, 8.3, 7.55);
    bx("metal", 12.7, 2.05, 0.16, 0x8a8f94, -4.5, 8.3, -7.55);
  }
  bx("matte", 5.4, 5.4, 5.4, wt, 9.5, 7.6, 1);
  for (const s of [1, -1]) {
    bx("matte", 0.8, 5.4, 0.2, sky, 9.5 + s * 2.1, 7.6, 3.75);
  }
  B.add("matte", cyl(4.1, 3.6, 0.4, 8), 0xe4e2da, ...L(9.5, 13.2, 1), 0, ya + 0.39);
  B.add("glass", cyl(3.5, 2.75, 2.5, 8), 0xffffff, ...L(9.5, 14.65, 1), 0, ya + 0.39);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + ya + 0.39,
      P = (R, y) => {
        const [x, Y, z] = L(9.5, y, 1);
        return [x + Math.sin(a) * R, Y, z + Math.cos(a) * R];
      };
    B.add("satin", tube([P(2.78, 13.4), P(3.54, 15.9)], 0.07, 1, 6), wt);
    B.add("metal", tube([P(4.0, 13.4), P(4.0, 14.35)], 0.03, 1, 5), 0xb9bec2);
  }
  B.add(
    "metal",
    new THREE.TorusGeometry(4.0, 0.035, 5, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8),
    0xb9bec2,
    ...L(9.5, 14.35, 1),
    0,
    ya + 0.39 + Math.PI / 8,
  );
  B.add("matte", cyl(3.95, 3.95, 0.22, 8), wt, ...L(9.5, 15.98, 1), 0, ya + 0.39);
  B.add("matte", new THREE.ConeGeometry(4.2, 1.35, 8), 0x8e2a26, ...L(9.5, 16.75, 1), 0, ya + 0.39);
  B.add("metal", cyl(0.03, 0.05, 4.4, 6), 0xc9ccd0, ...L(9.5, 19.4, 1));
  for (const o of [-1.4, 1.2]) B.add("metal", cyl(0.02, 0.02, 3, 5), 0xc9ccd0, ...L(9.5 + o, 18, 1.6));
  // garden with its round pond and the rhino mother and calf
  {
    const P = [
        [366, 1056],
        [380, 1046],
        [391, 1043],
        [394, 1060],
        [393, 1086],
        [388, 1098],
        [382, 1096],
        [373, 1082],
        [365, 1066],
      ],
      s = new THREE.Shape(
        new THREE.CatmullRomCurve3(
          P.map((p) => new V3(p[0] - 378, -(p[1] - 1070), 0)),
          true,
        )
          .getSpacedPoints(60)
          .map((p) => new THREE.Vector2(p.x, p.y)),
      ),
      y = at(378, 1070);
    B.add(
      "matte",
      new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2),
      0xdcd8cd,
      y[0],
      y[1] + 0.06,
      y[2],
    );
    B.add(
      "matte",
      new THREE.ShapeGeometry(s, 8).rotateX(-Math.PI / 2).scale(0.965, 1, 0.975),
      0x5f7a34,
      y[0],
      y[1] + 0.375,
      y[2],
    );
    const p = at(376.8, 1072.5);
    B.add("matte", new THREE.CylinderGeometry(4.2, 4.3, 0.55, 40, 1, true), 0x7fb6cf, p[0], p[1] + 0.6, p[2]);
    B.add(
      "matte",
      new THREE.CylinderGeometry(3.9, 3.9, 0.55, 40, 1, true).scale(-1, 1, 1),
      0x9fb7b4,
      p[0],
      p[1] + 0.6,
      p[2],
    );
    B.add("matte", new THREE.RingGeometry(3.88, 4.24, 40).rotateX(-Math.PI / 2), 0xe2dfd6, p[0], p[1] + 0.88, p[2]);
    const wat = new THREE.Mesh(
      new THREE.CircleGeometry(3.9, 36).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x2c5552, roughness: 0.12 }),
    );
    wat.position.set(p[0], p[1] + 0.74, p[2]);
    G.add(wat);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        R = 6 + (i % 5) * 1.5,
        x = 378 + Math.cos(a) * R * 0.7,
        z = 1070 + Math.sin(a) * R * 1.5,
        k = at(x, z),
        q = 0.28 + r() * 0.3;
      B.add("leaf", clump(q, i), [0x7a9a48, 0x9ab050, 0xc65a68, 0xe0b040][i % 4], k[0], k[1] + 0.4 + q * 0.6, k[2]);
    }
    const k = at(385, 1052);
    B.add("matte", box(5.4, 0.9, 2.8), 0xcfcabd, k[0], k[1] + 0.7, k[2], 0, 0.5);
    if (statue) {
      const [m, c] = statue;
      m.position.set(k[0], k[1] + 1.15, k[2]);
      m.rotation.y = 0.5 + Math.PI / 2;
      c.position.set(k[0] + 1.2, k[1] + 1.15, k[2] + 1.25);
      c.rotation.y = 0.5 + Math.PI / 2 - 0.25;
      G.add(m, c);
    }
    w.addPost(385, 1052, 2.2);
    w.addPost(376.8, 1072.5, 4.3);
  }
  // gate: chequered pillars, red tiles, three brass vessels, lilac iron leaves standing open
  {
    const gx = 401.5,
      gz = 1031,
      [px, py, pz] = at(gx, gz),
      a = Math.atan2(0.99, 0.13),
      ax = [Math.cos(a), -Math.sin(a)],
      q = (s, y, o = 0) => [px + ax[0] * s + Math.sin(a) * o, py + y, pz + ax[1] * s + Math.cos(a) * o];
    for (const [s, H, W] of [
      [-4.6, 5.4, 0.8],
      [4.6, 5.4, 0.8],
      [-7.6, 2.7, 0.55],
      [7.6, 2.7, 0.55],
    ]) {
      for (let y = 0; y < H; y += 0.3)
        for (const k of [0, 1])
          for (const f of [0, 1])
            B.add(
              "matte",
              box(W / 2, 0.3, W / 2),
              (((y / 0.3) | 0) + k + f) % 2 ? 0xf0ede4 : 0x8a6a52,
              ...q(s + ((k - 0.5) * W) / 2, y + 0.15, ((f - 0.5) * W) / 2),
              0,
              a,
            );
      const [x, , z] = q(s, 0);
      w.addPost(x + O[0], z + O[2], W * 0.7);
    }
    B.add("matte", box(11.4, 0.75, 0.9), 0xdfe9ec, ...q(0, 5.55), 0, a);
    for (const f of [1, -1]) B.add("matte", box(11.9, 0.1, 1.05), 0xa8402c, ...q(0, 6.25, f * 0.42), f * 0.72, a);
    B.add("matte", box(11.9, 0.16, 0.2), 0x8a2f20, ...q(0, 6.62), 0, a);
    for (const s of [-4.6, 0, 4.6]) {
      B.add("gold", ball(0.17, 0.15, 0.17, 12), 0xd9a83a, ...q(s, 6.85));
      B.add("gold", ball(0.1, 0.1, 0.1, 10), 0xd9a83a, ...q(s, 7.05));
      B.add("gold", new THREE.ConeGeometry(0.06, 0.24, 8), 0xd9a83a, ...q(s, 7.22));
    }
    for (const f of [1, -1]) {
      const s = sign(8.2, 0.6, ["भरतपुर विमानस्थल"], "#dfe9ec", "#1d2f6f", 512);
      s.position.set(...q(0, 5.56, f * 0.47));
      s.rotation.y = a + (f > 0 ? 0 : Math.PI);
      G.add(s);
    }
    for (const s of [1, -1])
      for (let i = 0; i < 13; i++) {
        const e = q(s * 4.15, 0, -0.4 - i * 0.3);
        B.add("satin", box(0.035, 2.1, 0.035), 0xb9a9c9, e[0], e[1] + 1.15, e[2]);
        if (i === 6)
          for (const h of [0.2, 1.1, 2.15]) B.add("satin", box(0.05, 0.06, 3.9), 0xb9a9c9, e[0], e[1] + h, e[2], 0, a);
      }
    const h = at(400.6, 1042.5);
    B.add("matte", box(3, 2.7, 3), 0xe9dc8c, h[0], h[1] + 1.35, h[2], 0, a);
    B.add("matte", box(3.8, 0.22, 3.8), 0xf0e6a8, h[0], h[1] + 2.8, h[2], 0, a);
    B.add("glass", box(3.06, 1, 1.6), 0xffffff, h[0], h[1] + 1.7, h[2], 0, a);
    w.addPost(400.6, 1042.5, 1.9);
  }
  // umbrella trees, low bushes and fan palms along the highway
  for (let i = 0; i < 17; i++) {
    const f = i / 16,
      x = 403.2 + f * 6.6,
      z = 1048 + f * 62,
      k = at(x, z),
      s = 1.55 + ((i * 7) % 5) * 0.1;
    B.add("matte", cyl(0.07, 0.1, 1.9, 8), 0x6f604f, k[0], k[1] + 0.95, k[2]);
    B.add("leaf", clump(s, i).scale(1.08, 0.66, 1.08), 0x5f8a38, k[0], k[1] + 2.35, k[2]);
    B.add("leaf", clump(0.62, i + 3), i % 3 ? 0x5a7a36 : 0x7d9a44, k[0] - 0.4, k[1] + 0.5, k[2] + 1.9);
    w.addPost(x, z, 0.2);
  }
  {
    const P = [],
      pg = fanPalm();
    for (const [x, z, s] of [
      [397, 1050, 1.02],
      [398, 1058, 1.18],
      [399, 1066, 1.05],
      [400, 1075, 1.22],
      [401, 1083, 1.12],
      [402, 1092, 0.72],
      [402.5, 1101, 1.2],
      [403, 1109, 1.08],
      [390, 986, 1.1],
      [384, 978, 1.2],
      [318, 1002, 1.0],
    ]) {
      P.push([x, z, s]);
      w.addPost(x, z, 0.2);
    }
    for (const m of pg.children) {
      const I = new THREE.InstancedMesh(m.geometry, m.material, P.length),
        X4 = new THREE.Matrix4();
      P.forEach(([x, z, s], i) => {
        const k = at(x, z);
        X4.compose(new V3(...k), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 1.7, 0)), new V3(s, s, s));
        I.setMatrixAt(i, X4);
      });
      I.castShadow = true;
      I.frustumCulled = false;
      G.add(I);
    }
  }
  for (const [x, z, s] of [
    [393, 1009, 1.1],
    [372, 996, 1],
  ]) {
    const k = at(x, z);
    B.add(
      "matte",
      tube(
        [
          [0, 0, 0],
          [0.1, 2, 0.1],
          [0.4, 3.6, 0],
        ],
        0.24 * s,
        8,
        8,
      ),
      0x7a6a58,
      ...k,
    );
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        R = i ? 2.4 : 0;
      B.add(
        "leaf",
        clump(1.7 * s, i + 7).scale(1, 0.55, 1),
        i % 3 ? 0xd2472c : 0x6f9440,
        k[0] + Math.cos(a) * R,
        k[1] + 4.6 * s + (i % 3) * 0.4,
        k[2] + Math.sin(a) * R,
      );
    }
    w.addPost(x, z, 0.35);
  }
  for (const [i, [t, bg]] of [
    [["पढ्न जाऔँ", "GLOBAL COLLEGE"], "#c81e2c"],
    [["बैंकमै बचत", "सुरक्षित भविष्य"], "#1b7a3c"],
    [["गैंडा चाउचाउ", "मिठो छ!"], "#d98a10"],
    [["VISIT SAURAHA", "Chitwan"], "#e7dfd0"],
  ].entries()) {
    const x = 404.8 - i * 0.75,
      z = 1023 - i * 5.9,
      k = at(x, z),
      s = sign(5.5, 3.1, t, bg, bg === "#e7dfd0" ? "#7a2f20" : "#fff", 512);
    s.position.set(k[0], k[1] + 3.1, k[2]);
    s.rotation.y = Math.PI / 2 - 0.13;
    G.add(s);
    B.add("matte", box(0.08, 3.2, 5.6), 0x6a6f74, k[0] - 0.08, k[1] + 3.1, k[2], 0, -0.13);
    for (const o of [-2, 2])
      B.add("metal", cyl(0.06, 0.06, 3.2, 6), 0x7d8287, k[0] - 0.2 - o * 0.13, k[1] + 1.2, k[2] + o);
  }
  {
    const k = at(400, 996.5);
    B.add("matte", box(4.4, 2.9, 5), 0xf0e9b8, k[0], k[1] + 1.45, k[2]);
    B.add("glass", box(4.46, 1.1, 3.2), 0xffffff, k[0], k[1] + 1.8, k[2]);
    for (const s of [1, -1])
      B.add("matte", box(3.1, 0.1, 5.8), 0x2c4f9c, k[0] + s * 1.3, k[1] + 3.45, k[2], 0, 0, -s * 0.42);
    w.addPost(400, 996.5, 2.8);
  }
  const lattice = (x, z, H) => {
    const k = at(x, z),
      n = (H / 3) | 0;
    for (let i = 0; i < n; i++) {
      const s0 = lerp(1.7, 0.3, i / n),
        s1 = lerp(1.7, 0.3, (i + 1) / n),
        y = i * 3,
        C = i % 4 < 2 ? 0xc33a2a : 0xe8e6e0;
      for (const [a, b] of [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ]) {
        const [c, d] = [-b, a];
        B.add(
          "metal",
          tube(
            [
              [a * s0, y, b * s0],
              [a * s1, y + 3, b * s1],
            ],
            0.045,
            1,
            4,
          ),
          C,
          ...k,
        );
        B.add(
          "metal",
          tube(
            [
              [a * s0, y, b * s0],
              [c * s1, y + 3, d * s1],
            ],
            0.022,
            1,
            3,
          ),
          C,
          ...k,
        );
      }
    }
    const l = new THREE.Mesh(ball(0.2, 0.2, 0.2, 8), (S.red ||= new THREE.MeshBasicMaterial({ color: 0xff2a1a })));
    l.position.set(k[0], k[1] + H, k[2]);
    G.add(l);
    w.addPost(x, z, 1.5);
  };
  lattice(376, 984, 42);
  lattice(322, 968, 36);
  {
    const k = at(384, 992);
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      B.add("matte", box(0.28, 9, 0.28), 0xd8d4c8, k[0] + a * 1.2, k[1] + 4.5, k[2] + b * 1.2);
    B.add("matte", cyl(2.1, 2.1, 2.2, 20), 0xeae6da, k[0], k[1] + 10, k[2]);
    w.addPost(384, 992, 1.7);
  }
  {
    const [x, z] = RW(560, 46),
      k = at(x, z);
    B.add("metal", cyl(0.05, 0.07, 6, 8), 0xe8e6e0, k[0], k[1] + 3, k[2]);
    const g = new THREE.CylinderGeometry(0.2, 0.45, 3.4, 14, 8, true).rotateX(Math.PI / 2).translate(0, 0, 1.75),
      c = [],
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const o = ((p.getZ(i) / 0.7) | 0) % 2;
      c.push(...(o ? [0.95, 0.94, 0.9] : [0.95, 0.3, 0.06]));
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    S.sock = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }),
    );
    S.sock.position.set(k[0], k[1] + 5.9, k[2]);
    S.sock.castShadow = true;
    G.add(S.sock);
  }
  // fence round the airfield: open only beside the terminal
  {
    const v = [],
      uv = [],
      ix = [];
    const link = canvas(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      g.strokeStyle = "#b9bdbd";
      g.lineWidth = 5;
      for (const s of [-64, 0, 64]) {
        g.beginPath();
        g.moveTo(s, 0);
        g.lineTo(s + 64, 64);
        g.moveTo(s + 64, 0);
        g.lineTo(s, 64);
        g.stroke();
      }
    });
    link.wrapS = link.wrapT = THREE.RepeatWrapping;
    for (let i = 0; i < FIELD.length; i++) {
      const p = FIELD[i],
        q = FIELD[(i + 1) % FIELD.length];
      if (i >= 9 && i <= 11) continue;
      const l = hyp(q[0] - p[0], q[1] - p[1]),
        n = Math.ceil(l / 4);
      for (let k = 0; k < n; k++) {
        const A_ = [lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)],
          C = [lerp(p[0], q[0], (k + 1) / n), lerp(p[1], q[1], (k + 1) / n)],
          mx = (A_[0] + C[0]) / 2,
          mz = (A_[1] + C[1]) / 2,
          rd = w.nearestRoad(mx, mz, 9);
        if ((rd && rd.d < rd.r.w / 2 + 0.6) || w.buildingAt(mx, mz)) continue;
        const a = at(...A_),
          c = at(...C),
          o = v.length / 3;
        v.push(a[0], a[1], a[2], c[0], c[1], c[2], c[0], c[1] + 2, c[2], a[0], a[1] + 2, a[2]);
        uv.push(0, 0, 40, 0, 40, 20, 0, 20);
        ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
        B.add("matte", box(0.09, 2.3, 0.09), 0xc9c6bc, a[0], a[1] + 1.1, a[2]);
        for (const f of [0, 0.4, 0.8]) w.addPost(lerp(A_[0], C[0], f), lerp(A_[1], C[1], f), 0.22);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({
        map: link,
        alphaTest: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.6,
        metalness: 0.4,
      }),
    );
    m.receiveShadow = true;
    G.add(m);
  }
  {
    const P = [];
    for (const [x, z, a] of [
      [395, 1040, 2.6],
      [365, 1064, 0.6],
      [374, 1101, -0.6],
      [396, 1099, 3],
      [330, 1016, 1.1],
      [356, 1004, 1.1],
      [377, 1034, -2],
      [354, 1056, -1],
    ]) {
      const k = at(x, z),
        ux = Math.cos(a),
        uz = -Math.sin(a);
      B.add("metal", cyl(0.05, 0.09, 6.2, 10), 0xc4c8cb, k[0], k[1] + 3.1, k[2]);
      B.add(
        "metal",
        tube(
          [
            [k[0], k[1] + 6.1, k[2]],
            [k[0] + ux * 0.8, k[1] + 6.4, k[2] + uz * 0.8],
            [k[0] + ux * 1.6, k[1] + 6.4, k[2] + uz * 1.6],
          ],
          0.035,
          8,
          5,
        ),
        0xc4c8cb,
      );
      B.add("lamp", box(0.55, 0.05, 0.2), 0xffffff, k[0] + ux * 1.7, k[1] + 6.36, k[2] + uz * 1.7, 0, a);
      P.push([x + ux * 1.7, z + uz * 1.7, O[1] + k[1] + 6.3]);
      w.addPost(x, z, 0.13);
    }
    for (const [x, z] of [
      [319, 1047],
      [351, 1156],
    ]) {
      const k = at(x, z);
      B.add("metal", cyl(0.12, 0.22, 13, 12), 0xb4b9bd, k[0], k[1] + 6.5, k[2]);
      B.add("metal", box(2.2, 0.1, 0.1), 0x9aa0a5, k[0], k[1] + 12.9, k[2], 0, 0.5);
      for (const o of [-0.8, 0, 0.8])
        B.add(
          "lamp",
          box(0.5, 0.36, 0.08),
          0xffffff,
          k[0] + o * 0.88,
          k[1] + 12.7,
          k[2] - o * 0.48,
          0.7,
          0.5 - Math.PI,
        );
      w.addPost(x, z, 0.3);
      for (const f of [6, 24, 42])
        P.push([
          x + ((300 - x) / hyp(300 - x, 1122 - z)) * f,
          z + ((1122 - z) / hyp(300 - x, 1122 - z)) * f,
          O[1] + k[1] + 12.7,
        ]);
    }
    for (const a of [-5, 0, 5])
      for (const b of [9.6, -9.1]) {
        B.add("lamp", box(0.5, 0.05, 0.5), 0xfff0d0, ...L(a, 3.2, b), 0, ya);
        const q = L(a, 3.15, b);
        P.push([O[0] + q[0], O[2] + q[2], O[1] + q[1], 1]);
      }
    S.P = P;
  }
  for (const [q, m] of [
    [A, view.asphalt],
    [M, view.markMat],
  ]) {
    const o = q.mesh(m, false);
    o.position.set(0, 0, 0);
    o.updateMatrix();
    o.renderOrder = q === M ? 3 : 2;
    G.add(o);
  }
  B.done(G);
  const pk = turboprop(1);
  {
    const k = at(286, 1090);
    pk.position.set(k[0], k[1] + 0.12, k[2]);
    pk.rotation.y = Math.atan2(E_[0], E_[1]);
    G.add(pk);
    for (const s of [-8, -3, 2, 7]) {
      const x = 286 + E_[0] * s,
        z = 1090 + E_[1] * s;
      w.addPost(x, z, 1.5);
    }
  }
  lit(S, G, view, S.P);
  S.G = G;
  S.step = () => {
    shine(S);
    S.lights.material.opacity = clamp(night.value * 1.2, 0, 1);
    S.lights.visible = night.value > 0.05;
    S.red.color.setHex(clock.value % 2 < 1 ? 0xff2a1a : 0x3a0806);
    const g = 0.55 + 0.45 * Math.sin(clock.value * 0.37) * Math.sin(clock.value * 0.23 + 1);
    S.sock.rotation.set(
      0.95 - g * 0.8 + Math.sin(clock.value * 5) * 0.03,
      1.9 + Math.sin(clock.value * 0.2) * 0.3,
      0,
      "YXZ",
    );
  };
  return S;
}

// ---------- flights: one twin turboprop comes in from the north-west, parks, and leaves again, by day, while you are anywhere near ----------
const path = (P) => {
  const c = new THREE.CatmullRomCurve3(
    P.map((p) => new V3(p[0], 0, p[1])),
    false,
    "centripetal",
  );
  return { c, l: c.getLength() };
};

const IN = path([
    RW(500),
    RW(520),
    [170, 1156],
    [181, 1173],
    [193, 1178],
    [206, 1172],
    [232, 1160],
    [256, 1149],
    [280, 1137],
    [297, 1139],
    [306, 1151],
    [314, 1151],
    [324, 1146],
  ]),
  OUT = path([
    [324, 1146],
    [331, 1142],
    [336, 1132],
    [330, 1121],
    [316, 1119],
    [300, 1127],
    [280, 1137],
    [256, 1149],
    [232, 1160],
    [208, 1171],
    [192, 1177],
    [180, 1171],
    [168, 1153],
    RW(500),
    RW(400),
    RW(200),
    RW(70),
    RW(34, 3),
    RW(17, 6),
    RW(8, 0),
    RW(18, -5),
    RW(36, -1),
    RW(60),
  ]);

export class Flights {
  constructor(g) {
    this.g = g;
    this.m = turboprop(0);
    this.m.visible = false;
    g.scene.add(this.m);
    this.st = "away";
    this.t = 25 + Math.random() * 40;
    this.s = 0;
    this.v = 0;
    this.h = 0;
    this.rpm = 0;
    this.pitch = 0;
    this.bank = 0;
    this.x = this.z = 9e4;
    this.y = 0;
  }
  say(t) {
    const g = this.g;
    if (g.dist(this) < 420) g.ui.toast(t);
  }
  blocked(x, z, dx, dz, L, W) {
    const g = this.g,
      on = (o) => {
        const a = (o.x - x) * dx + (o.z - z) * dz,
          b = Math.abs((o.x - x) * dz - (o.z - z) * dx);
        return a > 0 && a < L && b < W && Math.abs(o.y - g.w.height(o.x, o.z)) < 3;
      };
    return (
      on(g.p) ||
      g.vehicles.some((v) => !v.s.boat && on(v)) ||
      g.animals.some((a) => a.on && !a.dead && a.quest && on(a))
    );
  }
  step(dt) {
    const { g } = this,
      w = g.w,
      p = g.p,
      d = hyp(p.x - 250, p.z - 1150),
      day = g.time > 6.2 && g.time < 17.9,
      m = this.m;
    if (d > 5200 || g.places.room) {
      m.visible = false;
      audio.prop?.(0);
      return;
    }
    if (!w.ready(250, 1150)) return;
    let x, z, yaw, y;
    const A = Math.atan2(D[0], D[1]);
    if (this.st === "away") {
      m.visible = false;
      audio.prop?.(0);
      if (day && (this.t -= dt) < 0) {
        this.st = "land";
        this.s = -2900;
        this.v = 56;
      }
      return;
    }
    if (this.st === "land") {
      // 3.5 degrees down to the threshold, flare, touch down, brake
      const TD = 150;
      if (this.s > -700 && this.s < 60 && this.blocked(...RW(0), ...D, 760, 16)) {
        this.st = "around";
        this.say("The plane sees you on the runway and goes around.");
      }
      if (this.s < TD) {
        this.v += clamp((this.s < -400 ? 55 : 49) - this.v, -1.1 * dt, 1.1 * dt);
        const L = TD - this.s;
        this.h = L > 170 ? (L - 65.6) * 0.0612 : L * 0.014 + L * L * 0.0001388;
        /* the flare: 3.5 degrees become 0.8, the wheels meet the runway at 0.7 m/s */ this.pitch = lerp(
          this.pitch,
          L < 170 ? 0.075 : -0.012,
          dt * 1.6,
        );
      } else {
        if (!this.td) {
          this.td = 1;
          audio.play("skid", clamp(1 - g.dist(this) / 400, 0, 1) * 0.5);
          const [a, b] = RW(this.s, 0);
          for (const o of [2, -2])
            g.puff(a + E_[0] * o, w.height(a, b) + 0.2, b + E_[1] * o, [0.8, 0.8, 0.78], 5, {
              v: 1.4,
              s: 0.8,
              L: 1.2,
              g: -0.3,
              a: 0.4,
              gr: 3,
            });
        }
        this.h = 0;
        this.pitch = lerp(this.pitch, 0, dt * 2);
        const need = (this.v * this.v - 49) / (2 * Math.max(8, 498 - this.s));
        this.v = Math.max(6.5, this.v - clamp(need, 0.5, 4) * dt);
      }
      this.s += this.v * dt;
      this.bank = Math.sin(this.s * 0.004) * 0.025 * clamp(this.h / 30, 0, 1);
      [x, z] = RW(this.s);
      yaw = A;
      if (this.s >= 500) {
        this.st = "in";
        this.s = 0;
        this.td = 0;
      }
    } else if (this.st === "around") {
      this.v = Math.min(58, this.v + 2 * dt);
      this.h += this.v * 0.09 * dt;
      this.pitch = lerp(this.pitch, 0.12, dt);
      this.s += this.v * dt;
      [x, z] = RW(this.s);
      yaw = A;
      if (this.s > 3600) {
        this.st = "away";
        this.t = 60;
      }
    } else if (this.st === "in" || this.st === "out") {
      const P = this.st === "in" ? IN : OUT,
        u = clamp(this.s / P.l, 0, 1),
        a = P.c.getPointAt(u),
        b = P.c.getPointAt(Math.min(1, u + 6 / P.l)),
        t0 = P.c.getTangentAt(u),
        t1 = P.c.getTangentAt(Math.min(1, u + 12 / P.l)),
        turn = Math.abs(Math.atan2(t0.x * t1.z - t0.z * t1.x, t0.x * t1.x + t0.z * t1.z)),
        left = P.l - this.s;
      let want = clamp(8 - turn * 9, 2.6, 8);
      if (this.st === "in") want = Math.min(want, Math.sqrt(Math.max(0.02, left * 1.1)));
      if (this.blocked(a.x + t0.x * 11, a.z + t0.z * 11, t0.x, t0.z, 17, 7)) want = 0;
      this.v += clamp(want - this.v, -2.2 * dt, 0.8 * dt);
      if (this.v < 0) this.v = 0;
      this.s += this.v * dt;
      x = a.x;
      z = a.z;
      yaw = Math.atan2(b.x - a.x || t0.x, b.z - a.z || t0.z);
      if (u > 0.985) yaw = Math.atan2(t0.x, t0.z);
      {
        const q = this.yaw ?? A,
          dy = Math.atan2(Math.sin(yaw - q), Math.cos(yaw - q));
        yaw = q + clamp(dy, -0.42 * dt, 0.42 * dt);
      }
      this.h = 0;
      if (left < 0.4) {
        this.s = 0;
        this.v = 0;
        if (this.st === "in") {
          this.st = "park";
          this.t = 75;
        } else {
          this.st = "roll";
          this.s = 60;
          this.t = 3;
        }
      }
    } else if (this.st === "park") {
      [x, z] = [324, 1146];
      yaw = this.yaw;
      if ((this.t -= dt) < 0) {
        this.st = "out";
        this.s = 0;
      }
    } else if (this.st === "roll") {
      [x, z] = RW(this.s);
      yaw = A;
      if (this.t > 0) {
        this.t -= dt;
        if (this.blocked(x, z, ...D, 1150, 15)) this.t = 3;
      } else {
        this.v += (this.v < 50 ? 2.3 - this.v * 0.016 : 0.5) * dt;
        this.s += this.v * dt;
        if (this.v > 49) {
          this.pitch = lerp(this.pitch, 0.13, dt * 0.7);
          if (this.pitch > 0.06) this.h += this.v * Math.min(0.095, (this.pitch - 0.05) * 1.4) * dt;
        }
        if (this.s > 4600) {
          this.st = "away";
          this.t = 70 + Math.random() * 90;
          this.pitch = 0;
        }
      }
    }
    this.yaw = yaw;
    const cut = this.st === "park" && this.t < 68 && this.t > 9;
    this.rpm +=
      ((cut ? 0 : this.st === "roll" && this.t <= 0 ? 1 : this.st === "land" ? 0.85 : 0.7) - this.rpm) *
      (1 - Math.exp(-dt * (cut ? 0.45 : 0.6)));
    for (const [q, disc] of m.userData.props) {
      q.rotation.z += Math.min(this.rpm * 126, 31) * dt;
      q.children[0].visible = true;
      disc.material.opacity = clamp((this.rpm - 0.25) * 0.5, 0, 0.24);
    }
    y = w.height(x, z) + 0.12 + this.h;
    this.x = x;
    this.y = y;
    this.z = z;
    m.visible = true;
    m.position.set(x, y, z);
    m.rotation.set(-this.pitch, yaw, this.bank, "YXZ");
    const bl = clock.value % 1.2 < 0.08;
    m.userData.nav[2].visible = bl;
    m.userData.nav[3].visible = clock.value % 1 < 0.12;
    {
      const l = m.userData.land,
        fx = p.x - x,
        fz = p.z - z,
        f = (fx * Math.sin(yaw) + fz * Math.cos(yaw)) / (hyp(fx, fz) || 1);
      l.visible = this.st !== "park" && f > 0.1;
      l.material.opacity = clamp(f * f * (this.st === "in" || this.st === "out" ? 0.55 : 1), 0, 1);
      l.material.size = clamp(hyp(fx, fz) * 0.035, 3, 16);
    }
    m.castShadow = true;
    const dd = hyp(p.x - x, p.y - y, p.z - z);
    audio.prop?.(this.rpm * clamp(1 - dd / 900, 0, 1) ** 2, 0.75 + this.rpm * 0.45, this);
    // a taxiing aeroplane is not a ghost: you walk round it, and the propellers are deadly
    if (this.h < 4 && dd < 16) {
      const s = Math.sin(yaw),
        c = Math.cos(yaw),
        o = p.veh || p,
        lz = (o.x - x) * s + (o.z - z) * c,
        lx = (o.x - x) * c - (o.z - z) * s;
      if (Math.abs(lz) < 11.4 && Math.abs(lx) < 1.9 && p.y - y < 3) {
        const k = (lx < 0 ? -1 : 1) * (1.9 - Math.abs(lx));
        o.x += c * k;
        o.z -= s * k;
        if (this.v > 3) g.hurtPlayer?.(this.v * 3, x, z);
      }
      if (this.rpm > 0.3 && Math.abs(Math.abs(lx) - 4.05) < 1.9 && Math.abs(lz - 3.8) < 0.7 && !p.veh && p.y - y < 1.4)
        g.hurtPlayer?.(200, x, z);
    }
  }
}
