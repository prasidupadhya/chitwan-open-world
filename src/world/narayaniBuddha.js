// Narayani River Bank Buddha Statue & Lokman Chautari (Narayanghat, Chitwan).
// Built from real site coordinates (27.700246 N, 84.423478 E), Z18 satellite alignment, and photographs: saffron plinth,
// concrete tree trunk with the family's marble plaque, vermilion saucer with two tiers of pink lotus petals, the golden
// Buddha (buddhaFigure.js), and behind him the stepped terrace with its two trees, prayer flags and flag poles.

import * as THREE from "three";
import { night } from "../render/sharedUniforms.js";
import { buddhaFigure } from "./buddhaFigure.js";
import { Build, V3, ball, box, canvas, cyl, flag, lit, shine, tube } from "./landmarkParts.js";
import { BUDDHA } from "./landmarkSites.js";
import { join, sheet, smooth } from "./sculpt.js";
import { Plant } from "./trees.js";
import { TAU, hyp, lerp, rngOf } from "./world.js";

const TRUNK = 3.55, // height of the trunk, which stands at 0.36
  SEAT = 4.62,
  // the plaque hangs a little to the left of the middle, on a flat place in the bark
  PLAQUE = { a: -0.2, y: 1.9, w: 0.72, h: 1.02 },
  plaqueWall = (y) => 1.17 - 0.12 * (y - 1.38);

const rgb = (hex, k = 1) => {
  const c = new THREE.Color(hex);
  return [c.r * k, c.g * k, c.b * k];
};
/** Gives a ready-made shape one colour, for join(). */
const tint = (g, hex) => {
  const c = rgb(hex);
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array(g.attributes.position.count).fill(c).flat(), 3));
  return g;
};

// How thick the trunk is: straight above, spreading into seven soft roots below
function girth(a, y) {
  const t = y / TRUNK,
    root = (1 - t) ** 3.6,
    r =
      1.03 +
      0.92 * root +
      0.07 * t ** 8 +
      (0.17 * root + 0.012) * Math.sin(a * 7 + 0.6 + 0.5 * Math.sin(a * 2)) +
      0.02 * Math.sin(a * 3 + 1 + t * 2) +
      0.012 * Math.cos(a * 11 + t * 5),
    d = a - PLAQUE.a,
    flat = smooth(0.62, 0.4, Math.abs(d)) * smooth(0.95, 0.6, Math.abs(y - PLAQUE.y));
  return lerp(r, plaqueWall(y) / Math.cos(Math.min(Math.abs(d), 0.7)), flat);
}

function trunk() {
  const rows = 16,
    cols = 56,
    bark = barkTexture(),
    skin = sheet(
      cols,
      rows,
      (i, j) => {
        const a = ((i % cols) / cols) * TAU - Math.PI, // the seam is at the back
          y = TRUNK * (j / rows) ** 1.3,
          r = girth(a, y),
          // darker between the roots and under the saucer
          k =
            0.86 +
            0.14 * smooth(-0.12, 0.1, r - girth(a + 0.22, y) + r - girth(a - 0.22, y)) -
            0.18 * smooth(0.93, 1, j / rows);
        return [Math.sin(a) * r, y, Math.cos(a) * r, k, k, k];
      },
      (i, j) => [i / cols, (j / rows) ** 1.3],
    ),
    parts = [skin];
  // one normal on both sides of the seam
  const N = skin.attributes.normal;
  for (let j = 0; j <= rows; j++) {
    const a = j * (cols + 1),
      b = a + cols,
      n = new V3().fromBufferAttribute(N, a).add(new V3().fromBufferAttribute(N, b)).normalize();
    N.setXYZ(a, n.x, n.y, n.z);
    N.setXYZ(b, n.x, n.y, n.z);
  }
  // stubs of cut branches: one in front, two on each side, one behind
  for (const [a, y, r, l, up] of [
    [-0.37, 3.0, 0.2, 0.26, 0.1],
    [-1.42, 2.62, 0.2, 0.2, 0.25],
    [-1.36, 2.02, 0.21, 0.25, 0.3],
    [1.36, 2.72, 0.19, 0.22, 0.3],
    [1.4, 2.08, 0.22, 0.28, 0.35],
    [2.9, 2.5, 0.21, 0.26, 0.2],
  ]) {
    // it swells out of the bark, ends in a worn rim, and the cut lies a little deeper
    const P = [
        [r * 1.75, -0.12, 0.92],
        [r * 1.22, 0.05, 0.95],
        [r * 1.02, l * 0.55, 1],
        [r, l * 0.92, 1.05],
        [r * 0.9, l, 1.12],
        [r * 0.8, l - 0.015, 0.8],
        [0, l - 0.01, 1.05],
      ],
      g = sheet(
        12,
        P.length - 1,
        (i, j) => {
          const [q, h, k] = P[j],
            b = -(i / 12) * TAU,
            w = q * (1 + 0.07 * Math.sin(b * 3 + a * 9));
          return [Math.cos(b) * w, h, Math.sin(b) * w, k, k, k];
        },
        (i, j) => [i / 12 / 4 + a, 0.42 + P[j][1] * 0.3 + P[j][0]],
      );
    g.rotateX(Math.PI / 2 - up).rotateY(a);
    g.translate(Math.sin(a) * girth(a, y), y, Math.cos(a) * girth(a, y));
    parts.push(g);
  }
  return join(
    parts,
    new THREE.MeshStandardMaterial({ map: bark, bumpMap: bark, bumpScale: 0.5, roughness: 0.88, vertexColors: true }),
  );
}

// Brown paint on concrete bark: fine upright strokes, worn spots, pale cracks above the roots
function barkTexture() {
  const t = canvas(1024, 512, (g, W, H) => {
    const r = rngOf(41);
    g.fillStyle = "#835b4b";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 130; i++) {
      const x = r() * W,
        y = r() * H,
        s = 30 + r() * 90,
        c = r() < 0.5 ? "62,40,32" : "160,122,104";
      for (const o of [-W, 0, W]) {
        const f = g.createRadialGradient(x + o, y, 0, x + o, y, s);
        f.addColorStop(0, `rgba(${c},.13)`);
        f.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = f;
        g.fillRect(x + o - s, y - s, s * 2, s * 2);
      }
    }
    for (let i = 0; i < 620; i++) {
      const x = r() * W,
        y = r() * H,
        l = 30 + r() * 130;
      g.strokeStyle = r() < 0.6 ? `rgba(66,34,24,${0.08 + r() * 0.16})` : `rgba(190,138,112,${0.06 + r() * 0.12})`;
      g.lineWidth = 0.8 + r() * 1.8;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(
        x + (r() - 0.5) * 10,
        y + l * 0.3,
        x + (r() - 0.5) * 10,
        y + l * 0.7,
        x + (r() - 0.5) * 12,
        y + l,
      );
      g.stroke();
    }
    // where the paint broke off: jagged pale lines above the roots
    for (const [x0, y0, n] of [
      [0.43, 0.775, 5],
      [0.55, 0.73, 9],
      [0.2, 0.79, 7],
      [0.84, 0.77, 7],
    ]) {
      const P = [[x0 * W, y0 * H]];
      for (let i = 0; i < n; i++) {
        const [x, y] = P[i];
        P.push([x + 3 + r() * 7, y + (i % 2 ? 1 : -1) * r() * 9 + (r() - 0.4) * 5]);
      }
      for (let i = 0; i < n; i++) {
        g.strokeStyle = `rgba(196,178,160,${0.35 + r() * 0.4})`;
        g.lineWidth = 0.6 + r() * 2.2;
        g.beginPath();
        g.moveTo(...P[i]);
        g.lineTo(...P[i + 1]);
        g.stroke();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------- lotus throne ----------
const PINK = 0xd3a3bb,
  ROSE = 0x8f5a72;
// how wide a petal is from its root to its tip: broad, with a small point
const LEAF = [
  [0, 0.86],
  [0.22, 0.97],
  [0.42, 1],
  [0.62, 0.92],
  [0.8, 0.68],
  [0.92, 0.32],
  [1, 0],
];
/** A ring of n petals. path(t) => [radius, height, out, up]: the line up the middle and the way it faces. */
function petals(parts, n, start, wide, path, thick, us, leaf = LEAF) {
  for (let q = 0; q < n; q++) {
    const mid = start + (q / n) * TAU,
      g = sheet(us.length - 1, leaf.length - 1, (i, j) => {
        const [t, w] = leaf[j],
          back = Math.abs(us[i]) > 1, // the thin side of the petal
          u = Math.max(-1, Math.min(1, us[i])),
          [r, y, ox, oy] = path(t),
          h = back ? -0.035 : thick * (1 - u * u) ** 0.8 * (0.35 + 0.65 * Math.sin(Math.min(1, 0.25 + t) * Math.PI)),
          a = mid + (u * w * wide) / 2,
          R = r + ox * h,
          edge = back ? 1 : 0.55 * Math.abs(u) ** 9 + 0.35 * smooth(0.93, 1, t),
          k = 0.93 + 0.1 * t - 0.05 * Math.sin(q * 5 + u * 2),
          [c, d] = [rgb(PINK, k), rgb(ROSE)];
        return [
          Math.sin(a) * R,
          y + oy * h,
          Math.cos(a) * R,
          lerp(c[0], d[0], edge),
          lerp(c[1], d[1], edge),
          lerp(c[2], d[2], edge),
        ];
      });
    parts.push(g);
  }
}
function lotus() {
  const lathe = (P, hex) =>
      tint(
        new THREE.LatheGeometry(
          P.map(([r, y]) => new THREE.Vector2(r, y)),
          48,
        ),
        hex,
      ),
    // the shoulder of the throne, from the upper petals down over the rim
    dome = (t, d) => {
      const s = Math.min(t, 1) * Math.PI * 0.5,
        [c, q] = [Math.cos(s), Math.sin(s)];
      return [1.46 + (0.45 + d) * q, 4.08 + (0.26 + d) * c, q, c];
    },
    parts = [
      // underside, nearly flat, and the white concrete rim
      lathe(
        [
          [0.95, 3.84],
          [1.3, 3.87],
          [1.7, 3.93],
          [1.88, 3.97],
        ],
        0xbf3216,
      ),
      lathe(
        [
          [1.88, 3.97],
          [1.905, 3.99],
          [1.91, 4.09],
        ],
        0xd9d4c8,
      ),
      lathe(
        [0, 0.35, 0.7, 1].map((t) => dome(1 - t, 0)),
        PINK,
      ),
      lathe(
        [
          [1.46, 4.3],
          [1.43, 4.52],
          [1.34, 4.54],
          [0, 4.54],
        ],
        PINK,
      ),
    ];
  const wide = [-1.01, -1, -0.62, 0, 0.62, 1, 1.01],
    plain = LEAF.filter((_, i) => i % 2 === 0 || i === 5);
  // small tips between, then the broad petals that hang over the rim
  petals(parts, 18, TAU / 36, 0.22, (t) => dome(0.45 + 0.62 * t, 0.008), 0.012, [-1.01, -1, 0, 1, 1.01], plain);
  petals(parts, 18, 0, 0.355, (t) => dome(0.12 + 0.8 * t, 0.03), 0.045, wide);
  // the standing ring, its tips leaning out
  petals(
    parts,
    16,
    TAU / 32,
    0.2,
    (t) => [1.46 + 0.05 * t, 4.28 + 0.34 * t, 1, 0],
    0.02,
    [-1.01, -1, 0, 1, 1.01],
    plain,
  );
  petals(parts, 16, 0, 0.4, (t) => [1.5 + 0.1 * t ** 3, 4.27 + 0.43 * t, 0.97, 0.2], 0.075, wide);
  return join(parts, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }));
}

// The marble plaque: what the family of Lokman Shakya had written on it in 2070 BS (2013), shortened
function plaqueTexture() {
  return canvas(512, 726, (g, W, H) => {
    const r = rngOf(19);
    g.fillStyle = "#dcd8cb";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(150,142,122,${0.06 + r() * 0.1})`;
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      g.moveTo(r() * W, r() * H);
      g.bezierCurveTo(r() * W, r() * H, r() * W, r() * H, r() * W, r() * H);
      g.stroke();
    }
    g.strokeStyle = "rgba(150,84,80,.55)";
    g.lineWidth = 2.5;
    g.strokeRect(24, 22, W - 48, H - 44);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const black = "#26272a",
      faded = "rgba(160,92,84,.72)";
    for (const [text, size, y, ink] of [
      ["बुद्धम् शरणम् गच्छामि", 23, 62, faded],
      ["धम्मम् शरणम् गच्छामि", 23, 92, faded],
      ["संघम् शरणम् गच्छामि", 23, 122, faded],
      ["हाम्रा प्रातःस्मरणीय स्व. लोकमान शाक्यको स्मृतिमा", 23, 180, black],
      ["निर्मित शाक्यमुनि भगवान बुद्धको प्रतिमाको", 23, 212, black],
      ["निर्माणकार्य सम्पन्न गरी वि.सं. २०७० जेठ १ गतेका", 23, 244, black],
      ["दिन अनावरण गरियो ।", 23, 276, black],
      ["निर्माता", 34, 338, faded],
      ["श्रीमती कृष्णदेवी शाक्य", 29, 396, black],
      ["एवं समस्त शाक्य परिवार", 29, 440, black],
      ["लोकमान प्लाजा, मिलनरोड, नारायणगढ", 25, 506, black],
      ["इति सम्वत् २०७० साल जेठ १ गते शुभम् ।", 25, 552, black],
      ["मूर्तिकार - शम्भूनाथ आर्य", 26, 634, black],
    ]) {
      g.fillStyle = ink;
      g.font = `600 ${size}px 'Noto Sans Devanagari','Mukta','Kohinoor Devanagari',sans-serif`;
      g.fillText(text, W / 2, y, W - 76);
    }
  });
}

// Low green wall round each tree, with the name of the place in white, three times round
function chautariBandTexture() {
  return canvas(2048, 96, (g, W, H) => {
    const r = rngOf(8);
    g.fillStyle = "#2b5648";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = r() < 0.6 ? `rgba(12,40,32,${r() * 0.25})` : `rgba(150,160,146,${r() * 0.16})`;
      g.fillRect(r() * W, r() * H, 4 + r() * 60, 1 + r() * 6);
    }
    g.fillStyle = "#e6e9e2";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "700 62px 'Noto Sans Devanagari','Mukta','Kohinoor Devanagari',sans-serif";
    for (let i = 0; i < 3; i++) g.fillText("लोकमान चौतारी", W * ((i + 0.5) / 3), H * 0.56);
  });
}

// Plinth, trunk with its plaque, lotus throne and the Buddha. Returns the figure.
function buildStatue(G, B, view) {
  // Round apron and saffron plinth (deep skirt so that the slope of the bank never shows what is below)
  B.add("matte", cyl(4.45, 4.55, 1.58, 48), 0xb8b2a6, 0, -0.71, 0);
  B.add("satin", cyl(3.46, 3.5, 0.36, 48), 0xe0500f, 0, 0.2, 0);
  B.add("matte", cyl(3.47, 3.47, 0.02, 48), 0xa8493a, 0, 0.38, 0);
  B.add("matte", cyl(3.2, 3.2, 0.02, 48), 0xb78c7c, 0, 0.391, 0);
  B.ring("metal", 12, (a) =>
    B.add("metal", cyl(0.036, 0.038, 0.16, 8), 0x8e2716, Math.cos(a) * 3.3, 0.46, Math.sin(a) * 3.3),
  );

  const T = trunk();
  T.position.y = 0.36;
  G.add(T);

  const plaque = new THREE.Mesh(
      box(PLAQUE.w, PLAQUE.h, 0.07),
      new THREE.MeshStandardMaterial({ map: plaqueTexture(), roughness: 0.5 }),
    ),
    d = plaqueWall(PLAQUE.y) + 0.02;
  plaque.position.set(Math.sin(PLAQUE.a) * d, 0.36 + PLAQUE.y, Math.cos(PLAQUE.a) * d);
  plaque.rotation.set(-Math.atan(0.12), PLAQUE.a, 0, "YXZ");
  plaque.castShadow = plaque.receiveShadow = true;
  G.add(plaque);

  G.add(lotus());

  // The alms bowl, dark as iron, in his lap
  const bowl = [
    [0.01, 0],
    [0.24, 0.02],
    [0.34, 0.1],
    [0.365, 0.19],
    [0.34, 0.27],
    [0.29, 0.31],
    [0.25, 0.315],
    [0.25, 0.27],
    [0.01, 0.2],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  B.add("satin", new THREE.LatheGeometry(bowl, 28), 0x17191d, 0.14, SEAT + 0.05, 0.82);

  const F = buddhaFigure(!!view.q.pbr, view.q.thin >= 0.2 ? 0.7 : 1);
  for (const m of [...F.children]) {
    m.position.y = SEAT;
    G.add(m);
  }
  return F;
}

/**
 * The two trees of the terrace: low, forked, wide and uneven. They wear the leaves of the other trees of the town and
 * move in the same wind, so they are one "instance" with a place (iA) and a tint (iB).
 */
function trees(view, spots) {
  const { nature, q } = view,
    P = new Plant(),
    S = 7; // the plant is built small, iA brings it to its size
  for (const { x, z, h, w, seed, forks, leaves, size, shade, lean } of spots) {
    const r = rngOf(seed),
      at = (a, d, y) => new V3((x + lean * y + Math.cos(a) * d) / S, y / S, (z + Math.sin(a) * d) / S),
      mid = new V3((x + lean * h * 0.6) / S, (h * 0.52) / S, z / S),
      put = (p, s) => {
        const n = new V3((p.x - mid.x) / w, (p.y - mid.y) / (h * 0.6) + 0.06, (p.z - mid.z) / w),
          far = n.length() * S * 2;
        n.normalize();
        // cards look every way, so the crown has depth from all sides
        const m = new V3(r() - 0.5, r() * 0.6 - 0.3, r() - 0.5).multiplyScalar(2.4).add(n).normalize(),
          u = new V3(r() - 0.5, r() - 0.5, r() - 0.5).cross(m).normalize(),
          v = new V3().crossVectors(m, u);
        P.card(p, u, v, s / S, s / S, 0, shade * (0.5 + 0.5 * Math.min(far, 1)), n);
      };
    P.limb([at(0, 0, -0.3), at(0, 0, 0.25), at(1, 0.05, 0.8), at(2, 0.1, h * 0.24)], 0.4 / S, 0.27 / S, 8, 0.8);
    for (let i = 0; i < forks; i++) {
      // the first limb goes up the middle, the others spread round it
      const a = (i / (forks - 1)) * TAU + r() * 0.7,
        reach = (w / 2) * (i ? 0.62 + r() * 0.33 : 0.18),
        top = h * (i ? 0.62 + r() * 0.22 : 0.9) - reach * 0.16,
        path = (t) => at(a + 0.35 * Math.sin(t * 3 + i), reach * t ** 0.85, lerp(h * 0.18, top, t ** 0.9));
      P.limb([0, 0.25, 0.5, 0.75, 1].map(path), 0.19 / S, 0.045 / S, 5, 0.75);
      for (let j = 0; j < 4; j++) {
        const t = 0.4 + j * 0.2,
          o = path(t),
          b = a + (j % 2 ? 1 : -1) * (0.6 + r() * 0.8),
          l = (w * (0.1 + r() * 0.13)) / S,
          e = new V3(o.x + Math.cos(b) * l, o.y + l * (0.2 + r() * 0.8), o.z + Math.sin(b) * l);
        P.limb([o, new V3().lerpVectors(o, e, 0.5).add(new V3(0, l * 0.1, 0)), e], 0.05 / S, 0.012 / S, 3, 0.75);
        // leaves gather round the end of each branch, with sky between
        for (let k = 0, n = Math.round(leaves * Math.max(q.leaf || 1, 0.6)); k < n; k++) {
          const p = new V3().lerpVectors(o, e, 0.3 + r() * 0.85);
          p.x += ((r() + r() - 1) * w * 0.105) / S;
          p.y += ((r() + r() - 0.9) * h * 0.12) / S;
          p.z += ((r() + r() - 1) * w * 0.105) / S;
          put(p, size * (0.75 + r() * 0.5));
        }
      }
    }
  }
  const plant = P.geo(),
    g = new THREE.InstancedBufferGeometry();
  for (const k in plant.attributes) g.setAttribute(k, plant.attributes[k]);
  g.setIndex(plant.index);
  g.setAttribute("iA", new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, S]), 4));
  g.setAttribute("iB", new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 1, 1]), 4));
  g.instanceCount = 1;
  const { center, radius } = plant.boundingSphere;
  g.boundingSphere = new THREE.Sphere(center.multiplyScalar(S), radius * S + 1);
  const m = new THREE.Mesh(g, nature.mat);
  m.customDepthMaterial = nature.depth;
  m.castShadow = m.receiveShadow = true;
  m.userData.whole = 1;
  return m;
}

// Build Lokman Chautari stepped green-and-grey terrace, twin labelled Peepal trees, prayer flags, and riverside jetty
function buildChautari(G, B, view, S, toWorld, y0) {
  const STEP_GREY = 0x9c9a92,
    GREEN_WALL = 0x35604f;

  // 4-step wide riverside amphitheatre platform directly behind the Buddha (local z = -5.6 .. -16.6)
  // Deep foundation skirt (-2.2m) anchors solidly into the riverbank slope
  const steps = [
    [26.0, 12.2, 0.26, -11.4],
    [24.4, 10.6, 0.52, -11.9],
    [22.8, 9.0, 0.78, -12.4],
    [21.2, 7.6, 1.04, -12.9],
  ];
  // Solid riverbank concrete foundation under the whole terrace
  B.add("matte", box(26.2, 2.3, 12.4), 0x7e7d77, 0, -1.05, -11.4);
  for (const [w, d, topY, cz] of steps) {
    // Green painted vertical riser face
    B.add("matte", box(w, 0.24, d), GREEN_WALL, 0, topY - 0.14, cz);
    // Grey concrete walkable tread cap
    B.add("matte", box(w + 0.06, 0.05, d + 0.06), STEP_GREY, 0, topY - 0.025, cz);
  }

  // Two round planters, each with its tree: a dense old peepal on the left, a younger, thinner one on the right
  const walls = [];
  for (const [tx, tz, turn] of [
    [-6.2, -11.6, 0.35],
    [6.2, -11.6, -0.35],
  ]) {
    walls.push(
      tint(
        new THREE.CylinderGeometry(2.35, 2.4, 0.68, 36, 1, true).rotateY(Math.PI + turn).translate(tx, 1.38, tz),
        0xffffff,
      ),
    );
    B.add("matte", new THREE.TorusGeometry(2.33, 0.07, 5, 28), 0x2d5a4b, tx, 1.71, tz, Math.PI / 2, 0, 0);
    B.add("matte", cyl(2.3, 2.3, 0.6, 24), 0x6b5a45, tx, 1.36, tz);
  }
  G.add(
    join(walls, new THREE.MeshStandardMaterial({ map: chautariBandTexture(), roughness: 0.85, vertexColors: true })),
  );
  const T = trees(view, [
    { x: -6.2, z: -11.6, h: 6.9, w: 9.4, seed: 11, forks: 7, leaves: 24, size: 0.43, shade: 0.74, lean: -0.05 },
    { x: 6.2, z: -11.6, h: 5.9, w: 7.2, seed: 29, forks: 6, leaves: 17, size: 0.35, shade: 1, lean: 0.07 },
  ]);
  T.position.y = 1.6;
  G.add(T);

  // Himalayan Buddhist prayer flag strings stretching from terrace corners toward the riverside
  const flagColors = [0x1c5ec9, 0xf2f0ea, 0xd42c24, 0x1d8a46, 0xe8b923];
  const ropes = [
    [
      [10.2, 2.6, -15.4],
      [14.2, 1.5, -17.2],
      [17.8, 1.9, -18.8],
    ],
    [
      [-10.2, 2.6, -15.4],
      [-14.4, 1.5, -17.2],
      [-18.0, 1.9, -18.8],
    ],
  ];
  for (const pts of ropes) {
    const [p0, , p2] = pts;
    B.add("metal", cyl(0.04, 0.045, 2.1, 8), 0x8f2418, p0[0], 1.6, p0[2]);
    B.add("metal", cyl(0.04, 0.045, 2.6, 8), 0x8f2418, p2[0], 0.7, p2[2]);
    B.add("matte", tube(pts, 0.012, 16, 4), 0xd8d4cc);
    const curve = new THREE.CatmullRomCurve3(pts.map((q) => new V3(...q)));
    for (let i = 1; i < 16; i++) {
      const pt = curve.getPoint(i / 16);
      B.add("matte", box(0.24, 0.3, 0.015), flagColors[i % 5], pt.x, pt.y - 0.16, pt.z, 0, 0.45, 0.06);
    }
  }

  // Warm dusk/night garden uplights around the Buddha plinth and Lokman Chautari
  const lampLocals = [
    [-3.1, 2.5, 0.65],
    [3.1, 2.5, 0.65],
    [-3.1, -2.5, 0.65],
    [3.1, -2.5, 0.65],
    [-9.2, -9.2, 2.6],
    [9.2, -9.2, 2.6],
  ];
  for (const [lx, lz, ly] of lampLocals) {
    const tall = ly > 1.5;
    B.add("metal", cyl(0.045, 0.06, tall ? 1.6 : 0.36, 8), 0x24282c, lx, ly - (tall ? 0.8 : 0.18), lz);
    B.add("lamp", ball(0.11, 0.08, 0.11, 8), 0xffe4b2, lx, ly, lz);
    const [wx, wz] = toWorld(lx, lz);
    S.lamps.push([wx, wz, y0 + ly, 1]);
  }

  // Authentic Narayani riverside Nepali flag poles flanking the riverfront promenade
  for (const [fx, fz] of [
    [-11.8, -6.2],
    [11.8, -6.2],
  ]) {
    B.add("metal", cyl(0.045, 0.06, 5.2, 10), 0xd8dce0, fx, 2.6, fz);
    B.add("metal", ball(0.08, 0.08, 0.08, 8), 0xe0b526, fx, 5.25, fz);
    const fl = flag(1.25, fx > 0 ? 1.3 : 4.1);
    fl.position.set(fx, 4.52, fz);
    G.add(fl);
  }
}

export function narayaniBuddha(view, w) {
  const { x: X, z: Z, yaw: YAW } = BUDDHA,
    y0 = w.height(X, Z),
    G = new THREE.Group(),
    B = new Build(),
    S = { lamps: [] };
  G.position.set(X, y0, Z);
  G.rotation.y = YAW;

  const sY = Math.sin(YAW),
    cY = Math.cos(YAW),
    toWorld = (lx, lz) => [X + lx * cY + lz * sY, Z - lx * sY + lz * cY],
    toLocal = (wx, wz) => {
      const dx = wx - X,
        dz = wz - Z;
      return [dx * cY - dz * sY, dx * sY + dz * cY];
    };

  const figure = buildStatue(G, B, view);
  buildChautari(G, B, view, S, toWorld, y0);
  B.done(G, true);

  // Warm spotlight glow on the golden Buddha at night
  const spot = new THREE.PointLight(0xffcf7a, 0, 22, 1.5);
  spot.position.set(0, 5.9, 3.9);
  G.add(spot);

  lit(S, G, view, S.lamps);

  // Register solid collisions for the Buddha trunk and twin Chautari planters
  if (!w._buddhaInit) {
    w._buddhaInit = 1;
    w.addPost(X, Z, 2.05);
    for (const [lx, lz, r] of [
      [-6.2, -11.6, 2.45],
      [6.2, -11.6, 2.45],
    ]) {
      const [wx, wz] = toWorld(lx, lz);
      w.addPost(wx, wz, r);
    }
    // Walkable saffron plinth & 4-step Lokman Chautari terrace heights
    const prevFloor = w.floorAt;
    w.floorAt = (x, z) => {
      let best = prevFloor ? prevFloor(x, z) : -1e9;
      if (Math.abs(x - X) < 22 && Math.abs(z - Z) < 24) {
        const [lx, lz] = toLocal(x, z);
        const r = hyp(lx, lz);
        if (r < 3.45) best = Math.max(best, y0 + 0.38);
        else if (r < 4.45) best = Math.max(best, y0 + 0.08);
        if (lz < -5.3 && lz > -17.5 && Math.abs(lx) < 13.0) {
          const ax = Math.abs(lx);
          if (lz < -9.1 && lz > -16.7 && ax < 10.6) best = Math.max(best, y0 + 1.04);
          else if (lz < -7.9 && lz > -16.9 && ax < 11.4) best = Math.max(best, y0 + 0.78);
          else if (lz < -6.6 && lz > -17.2 && ax < 12.2) best = Math.max(best, y0 + 0.52);
          else best = Math.max(best, y0 + 0.26);
        }
      }
      return best;
    };
  }

  S.G = G;
  let carved = false;
  S.step = () => {
    carved ||= figure.userData.carve(view.rush ? 1e3 : 2);
    shine(S);
    spot.intensity = night.value * 4.5;
  };
  return S;
}
