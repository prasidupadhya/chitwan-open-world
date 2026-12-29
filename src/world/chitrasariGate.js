// Chitrasari Chitwan National Park Entry Gate (Ra. Na. Pa. - 8, Chitrasari, Sauraha).
// Built from the Z18 satellite position, the road trace and photographs: two brick-and-plaster piers with a bullock-cart
// wheel, carved Newari windows, a curved timber gallery with a pagoda lantern on top, and the rhino beside the right pier.
// Local axes: -z looks at visitors coming from Tandi, +z at the bridge. Seen from Tandi, -x is on the right.

import * as THREE from "three";
import { look, night, power } from "../render/sharedUniforms.js";
import { Build, V3, ball, box, canvas, lit, shine } from "./landmarkParts.js";
import { CHITRASARI } from "./landmarkSites.js";
import { TAU, clamp, lerp, rngOf } from "./world.js";

export { CHITRASARI };

// Which faces of the piers carry brick, wheel and tall window: "approach" (-z and +z) or "road" (inner and outer).
// The other two faces are plain plaster with four small windows.
const BRICK_FACES = "road";

const PIER = { x: 6.35, w: 2.1, d: 1.85, top: 6.45 },
  SOFFIT = 7.65, // underside of the arch in the middle, above the road
  EAVE = 8.6, // top of the gallery wall in the middle
  GALLERY = { x0: 7.36, z0: 0.95, x1: 7.82, z1: 1.42 }, // half sizes at the foot and at the head: it leans outwards
  ROOF = { x: 8.06, z: 1.68, ridge: 6.7, rise: 0.56 },
  LANTERN = { y0: 8.55, h0: 1.12, y1: 10.12, h1: 1.8, eave: 2.1, peak: 11.05, bays: 4 },
  SIGN = { w: 5.8, h: 0.66, y: 5.86 },
  RHINO = { x: -10.1, z: 0.15, w: 2.8, d: 1.6, h: 1.15 };

// ---------- curves ----------
const INNER = PIER.x - PIER.w / 2,
  RISE = SOFFIT - PIER.top,
  RAD = (INNER * INNER + RISE * RISE) / (2 * RISE);
/** Underside of the arch: part of a circle between the piers, level on top of them. */
const soffitY = (x) => (Math.abs(x) >= INNER ? PIER.top : SOFFIT - RAD + Math.sqrt(RAD * RAD - x * x));
/** Line of the eaves: follows the arch and flattens out over the piers. */
const eaveY = (x) => {
  const a = Math.abs(x),
    t = Math.max(a - 5.4, 0),
    b = Math.min(a, 5.4);
  return EAVE - 0.0232 * b * b - 0.25 * t + 0.032 * t * t;
};

// ---------- painted surfaces ----------
// Places in the two pictures, in pixels of 2048: x, y, width, height
const WOOD = {
    lattice: [0, 0, 640, 1024],
    strut: [656, 0, 160, 1024],
    plain: [832, 0, 176, 1024],
    plank: [1024, 0, 1024, 512],
    frame: [1024, 528, 1024, 112],
    frieze: [1024, 656, 1024, 128],
    fascia: [1024, 800, 1024, 128],
    dark: [1024, 944, 64, 64],
    tiles: [0, 1040, 1008, 1008],
    pink: [1024, 1040, 500, 500],
    green: [1540, 1040, 500, 500],
  },
  STONE = {
    brick: [0, 0, 1024, 2048],
    plaster: [1040, 0, 1008, 1008],
    clay: [1040, 1024, 496, 496],
    granite: [1552, 1024, 496, 496],
    marble: [1040, 1536, 496, 512],
    white: [1552, 1536, 496, 512],
  };

const paint = (cells, draw) => {
  const t = canvas(2048, 2048, (g) => {
    for (const k in cells) {
      const [x, y, w, h] = cells[k];
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      draw[k](g, w, h, rngOf(x * 7 + y * 13 + 5));
      g.restore();
    }
  });
  t.anisotropy = 8;
  return t;
};

const shade = (c, k) => `rgb(${c.map((v) => clamp(v * k, 0, 255) | 0).join(",")})`,
  TIMBER = [106, 88, 74],
  PLANK = [102, 81, 65];

/** Weathered wood with its grain along the long side. */
function grain(g, w, h, r, c = TIMBER, n = 1) {
  g.fillStyle = shade(c, 1);
  g.fillRect(0, 0, w, h);
  const tall = h > w,
    L = tall ? h : w,
    W = tall ? w : h;
  for (let i = 0; i < W * 1.6 * n; i++) {
    const a = r() * W,
      s = r() * L,
      l = L * (0.05 + r() * 0.35),
      k = 0.62 + r() * 0.75;
    g.globalAlpha = 0.1 + r() * 0.3;
    g.fillStyle = shade(r() < 0.25 ? [150, 143, 134] : c, k);
    tall ? g.fillRect(a, s, 0.7 + r() * 1.6, l) : g.fillRect(s, a, l, 0.7 + r() * 1.6);
  }
  g.globalAlpha = 1;
}

/** Strokes a line three times, as light falls on something carved: shadow, body, bright edge. */
function carve(g, w, path) {
  for (const [o, c, k] of [
    [w * 0.42, [30, 22, 17], 1.25],
    [0, [128, 104, 85], 0.95],
    [-w * 0.24, [186, 166, 146], 0.4],
  ]) {
    g.save();
    g.translate(o, o);
    g.strokeStyle = shade(c, 1);
    g.lineWidth = w * k;
    g.lineCap = g.lineJoin = "round";
    g.beginPath();
    path(g);
    g.stroke();
    g.restore();
  }
}
const rosette = (g, x, y, R, n = 6) => {
  g.fillStyle = shade([44, 33, 26], 1);
  g.beginPath();
  g.arc(x, y, R * 1.08, 0, 7);
  g.fill();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      q = g.createRadialGradient(x, y, 0, x, y, R);
    q.addColorStop(0, shade([70, 53, 42], 1));
    q.addColorStop(1, shade([172, 150, 130], 1));
    g.fillStyle = q;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * R * 0.58, y + Math.sin(a) * R * 0.58, R * 0.4, R * 0.26, a, 0, 7);
    g.fill();
  }
  g.fillStyle = shade([164, 140, 118], 1);
  g.beginPath();
  g.arc(x, y, R * 0.2, 0, 7);
  g.fill();
};

function woodTexture() {
  // a board hanging down from an edge, its lower side cut in round scallops
  const scallops = (g, w, h, r, n, ornament) => {
    const s = w / n;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, 0);
    for (let i = n; i > 0; i--) {
      g.lineTo(i * s, h * 0.66);
      g.arc((i - 0.5) * s, h * 0.66, s / 2, 0, Math.PI);
    }
    g.closePath();
    g.clip();
    grain(g, w, h, r);
    for (let i = 0; i < n; i++) ornament(g, (i + 0.5) * s, s);
    g.fillStyle = shade([150, 128, 108], 1);
    g.fillRect(0, h * 0.02, w, h * 0.07);
    g.fillStyle = shade([34, 25, 20], 1);
    g.fillRect(0, h * 0.09, w, h * 0.05);
  };
  return paint(WOOD, {
    // two layers of laths laid across each other: 0.1 m from lath to lath
    lattice(g, w, h, r) {
      const p = 64,
        tone = Array.from({ length: 80 }, () => 0.84 + r() * 0.32),
        // a piece of one lath, from height a to height b
        lath = (dir, i, a, b) => {
          for (const [o, c, lw] of [
            [0, [44, 35, 29], 26],
            [0, [128, 112, 99], 21],
            [-5, [168, 154, 140], 6],
          ]) {
            g.strokeStyle = shade(c, tone[((i + 40) % 80) | 0] * (dir > 0 ? 0.94 : 1.04));
            g.lineWidth = lw;
            g.beginPath();
            g.moveTo(i * p + dir * a + o, a);
            g.lineTo(i * p + dir * b + o, b);
            g.stroke();
          }
        };
      for (let i = -17; i < 11; i++) lath(1, i, -9, h + 9);
      for (let i = 0; i < 27; i++) lath(-1, i, -9, h + 9);
      // woven: at every second crossing the first lath lies on top
      for (let i = -17; i < 11; i++)
        for (let j = 0; j < 27; j++) if ((i + j) & 1) lath(1, i, ((j - i) * p) / 2 - 17, ((j - i) * p) / 2 + 17);
    },
    // a figure standing on lotus leaves, as on the roof struts of the temples in the valley
    strut(g, w, h, r) {
      grain(g, w, h, r);
      g.fillStyle = shade([40, 30, 24], 1);
      for (const y of [150, 176, 850, 876]) g.fillRect(0, y, w, 8);
      for (const s of [-1, 1])
        for (let i = 0; i < 9; i++)
          carve(g, 9, (c) => {
            const y = 230 + i * 68;
            c.moveTo(w / 2, y + 46);
            c.bezierCurveTo(w / 2 + s * 30, y + 40, w / 2 + s * 66, y + 20, w / 2 + s * 52, y - 14);
            c.bezierCurveTo(w / 2 + s * 40, y - 26, w / 2 + s * 24, y - 6, w / 2 + s * 38, y + 6);
          });
      rosette(g, w / 2, 300, 34, 8);
      rosette(g, w / 2, 780, 38, 8);
      carve(g, 16, (c) => {
        c.ellipse(w / 2, 430, 26, 34, 0, 0, TAU);
        c.moveTo(w / 2, 470);
        c.bezierCurveTo(w / 2 + 34, 540, w / 2 - 34, 600, w / 2 + 6, 690);
      });
    },
    plain: (g, w, h, r) => grain(g, w, h, r),
    plank(g, w, h, r) {
      const n = 15,
        s = h / n;
      for (let i = 0; i < n; i++) {
        const k = 0.74 + r() * 0.5;
        g.save();
        g.translate(0, i * s);
        g.beginPath();
        g.rect(0, 0, w, s);
        g.clip();
        grain(
          g,
          w,
          s,
          r,
          PLANK.map((v) => v * k),
          1.4,
        );
        g.fillStyle = "rgba(14,9,6,.92)";
        g.fillRect(0, s - 4, w, 4);
        g.fillStyle = "rgba(210,180,150,.22)";
        g.fillRect(0, 0, w, 2);
        g.fillStyle = "rgba(14,9,6,.8)";
        g.fillRect(r() * w, 0, 3, s);
        g.restore();
      }
    },
    // flowers and creepers between two mouldings
    frame(g, w, h, r) {
      grain(g, w, h, r);
      const n = 8,
        s = w / n;
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * s,
          d = i % 2 ? 1 : -1;
        carve(g, 7, (c) => {
          c.moveTo(x - s / 2, h / 2 + d * 24);
          c.bezierCurveTo(x - s * 0.2, h / 2 + d * 30, x + s * 0.1, h / 2 - d * 34, x + s / 2, h / 2 - d * 24);
          c.moveTo(x - s * 0.42, h / 2 - d * 20);
          c.quadraticCurveTo(x - s * 0.2, h / 2 - d * 30, x - s * 0.26, h / 2);
          c.moveTo(x + s * 0.42, h / 2 + d * 20);
          c.quadraticCurveTo(x + s * 0.2, h / 2 + d * 30, x + s * 0.26, h / 2);
        });
        rosette(g, x, h / 2, 25);
      }
      for (const [y, c, t] of [
        [0, [160, 140, 122], 7],
        [7, [36, 27, 21], 5],
        [h - 13, [36, 27, 21], 5],
        [h - 8, [142, 120, 102], 8],
      ]) {
        g.fillStyle = shade(c, 1);
        g.fillRect(0, y, w, t);
      }
    },
    frieze: (g, w, h, r) =>
      scallops(g, w, h, r, 14, (c, x, s) => {
        carve(c, 6, (q) => {
          q.moveTo(x - s * 0.36, h * 0.24);
          q.quadraticCurveTo(x - s * 0.3, h * 0.9, x + s * 0.12, h * 0.86);
          q.quadraticCurveTo(x + s * 0.42, h * 0.6, x + s * 0.1, h * 0.46);
        });
        rosette(c, x + s * 0.18, h * 0.38, 11, 5);
      }),
    fascia: (g, w, h, r) =>
      scallops(g, w, h, r, 18, (c, x, s) =>
        carve(c, 5, (q) => {
          q.moveTo(x - s * 0.3, h * 0.2);
          q.lineTo(x - s * 0.3, h * 0.66);
          q.arc(x, h * 0.66, s * 0.3, Math.PI, 0, true);
          q.lineTo(x + s * 0.3, h * 0.2);
          q.moveTo(x, h * 0.28);
          q.lineTo(x, h * 0.7);
        }),
      ),
    dark(g, w, h) {
      g.fillStyle = "#14100d";
      g.fillRect(0, 0, w, h);
    },
    // small dark grey tiles in rows, moss in the joints
    tiles(g, w, h, r) {
      g.fillStyle = "#1c1d1e";
      g.fillRect(0, 0, w, h);
      const nx = 16,
        ny = 9,
        a = w / nx,
        b = h / ny;
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const v = 58 + r() * 26,
            x = i * a,
            q = g.createLinearGradient(x, 0, x + a, 0);
          q.addColorStop(0, shade([v, v, v * 1.02], 0.42));
          q.addColorStop(0.35, shade([v, v * 1.01, v * 1.03], 1.55));
          q.addColorStop(0.7, shade([v, v, v], 1));
          q.addColorStop(1, shade([v, v, v], 0.36));
          g.fillStyle = q;
          g.fillRect(x + 1, j * b, a - 2, b - 7);
          g.fillStyle = "rgba(200,205,205,.25)";
          g.fillRect(x + 4, j * b + b - 12, a - 8, 4);
        }
      for (let i = 0; i < 900; i++) {
        g.fillStyle = r() < 0.5 ? "rgba(92,98,62,.16)" : "rgba(150,146,136,.12)";
        g.beginPath();
        g.arc(r() * w, r() * h, 1 + r() * 9, 0, 7);
        g.fill();
      }
    },
    pink: (g, w, h, r) => spray(g, w, h, r, 1),
    green: (g, w, h, r) => spray(g, w, h, r, 0),
  });
}

/** A bunch of twigs seen from outside: leaves, and on a flowering one the papery bracts of bougainvillea. */
function spray(g, w, h, r, flower) {
  const leaf = (x, y, l, a, c) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = shade(c, 1);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(l * 0.5, -l * 0.42, l, 0);
    g.quadraticCurveTo(l * 0.5, l * 0.42, 0, 0);
    g.fill();
    g.strokeStyle = shade(c, 1.4);
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(l * 0.9, 0);
    g.stroke();
    g.restore();
  };
  const at = (k) => {
    const a = r() * TAU,
      d = Math.sqrt(r()) * w * k;
    return [w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d];
  };
  for (let i = 0; i < 230; i++) {
    const k = 0.5 + (i / 230) * 0.8 + r() * 0.2;
    leaf(...at(0.39), 34 + r() * 26, r() * TAU, [66 * k, 96 * k, 47 * k]);
  }
  if (flower)
    for (let i = 0; i < 74; i++) {
      const [x, y] = at(0.37),
        k = 0.72 + r() * 0.42,
        t = r() * TAU;
      for (let j = 0; j < 3; j++) leaf(x, y, 25 + r() * 9, t + (j * TAU) / 3, [216 * k, 22 * k, 116 * k]);
      g.fillStyle = "#f6e6b8";
      g.beginPath();
      g.arc(x, y, 3, 0, 7);
      g.fill();
    }
}

const BRICK = { w: 2.1, h: 6.2 }; // metres the picture of the brick wall covers

function stoneTexture() {
  const spots = (g, w, h, r, n, c, max, alpha) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = `rgba(${c[(r() * c.length) | 0]},${alpha * r()})`;
        g.beginPath();
        g.arc(r() * w, r() * h, 0.6 + r() * max, 0, 7);
        g.fill();
      }
    },
    flat = (c, n, dots, max, alpha, streaks) => (g, w, h, r) => {
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
      spots(g, w, h, r, n, dots, max, alpha);
      for (let i = 0; i < streaks; i++) {
        const x = r() * w,
          l = h * (0.1 + r() * 0.5),
          q = g.createLinearGradient(0, 0, 0, l);
        q.addColorStop(0, "rgba(92,72,52,.13)");
        q.addColorStop(1, "rgba(92,72,52,0)");
        g.fillStyle = q;
        g.fillRect(x, 0, 2 + r() * 14, l);
      }
    };
  return paint(STONE, {
    brick(g, w, h, r) {
      const rows = 30,
        b = h / rows,
        a = (w * 0.4) / BRICK.w;
      g.fillStyle = "#33271f";
      g.fillRect(0, 0, w, h);
      for (let j = 0; j < rows; j++)
        for (let i = -1; i < w / a + 1; i++) {
          const x = i * a + (j % 2) * a * 0.5 + 3.5,
            y = j * b + 2.6,
            v = 0.93 + r() * 0.13,
            c = [214, 176 + r() * 6, 131 + r() * 10];
          g.fillStyle = shade(c, v);
          g.fillRect(x, y, a - 7, b - 5.2);
          g.fillStyle = "rgba(255,236,204,.32)";
          g.fillRect(x, y, a - 7, 2.4);
          g.fillStyle = "rgba(96,62,36,.28)";
          g.fillRect(x, y + b - 7.4, a - 7, 2.2);
        }
      spots(g, w, h, r, 5200, ["118,82,52", "250,226,190"], 2.4, 0.2);
      spots(g, w, h, r, 60, ["120,88,58"], 60, 0.06);
    },
    plaster: flat("#dcbb90", 700, ["166,128,86", "244,218,178"], 34, 0.06, 7),
    clay: flat("#c49a8f", 1700, ["120,78,70", "232,200,190"], 7, 0.32, 8),
    granite: flat("#8b8a84", 16000, ["62,62,62", "176,175,168", "116,112,106"], 0.9, 0.5, 0),
    marble: flat("#dcdcd6", 260, ["150,154,156", "250,250,248"], 26, 0.2, 26),
    white: flat("#eceae2", 420, ["176,170,158", "255,255,252"], 20, 0.14, 22),
  });
}

// ---------- the welcome board ----------
function tigerHead(g, x, y, s) {
  const E = (c, a, b, p, q, t = 0) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(a, b, p, q, t, 0, 7);
      g.fill();
    },
    both = (f) => {
      for (const m of [1, -1]) {
        g.save();
        g.scale(m, 1);
        f();
        g.restore();
      }
    },
    shape = (c, d) => {
      g.fillStyle = c;
      g.fill(new Path2D(d));
    };
  g.save();
  g.translate(x, y);
  g.scale(s, s); // drawn 100 units wide
  both(() => {
    E("#1b1410", 34, -37, 14, 14);
    E("#d9731d", 33, -35, 11.5, 11.5);
    E("#f7eee0", 33, -33, 7, 8, 0.4);
    E("#3a261a", 32, -31, 4, 5, 0.4);
  });
  // neck and cheeks with their ruff
  shape("#1b1410", "M-46 -2 Q-52 22 -34 36 Q-22 48 0 50 Q22 48 34 36 Q52 22 46 -2 Z");
  both(() => {
    shape("#fbf4e8", "M20 6 L46 0 L43 10 L49 14 L42 20 L45 27 L35 29 L34 37 L22 36 L14 44 L6 20 Z");
    shape("#e08a34", "M24 -4 L47 -4 L44 8 L36 6 L34 15 L26 12 Z");
  });
  const q = g.createLinearGradient(0, -48, 0, 34);
  q.addColorStop(0, "#d8661a");
  q.addColorStop(0.6, "#ee9336");
  q.addColorStop(1, "#f4b563");
  shape(q, "M0 -48 Q30 -48 39 -20 Q45 2 30 16 Q18 24 14 32 L-14 32 Q-18 24 -30 16 Q-45 2 -39 -20 Q-30 -48 0 -48 Z");
  both(() => {
    E("#fff8ec", 17, -17, 10, 5.4, -0.42); // white above the eyes
    E("#fff8ec", 22, 8, 9, 5, 0.6);
    E("#fffaf2", 9.5, 27, 13, 10.5, 0.2); // muzzle
    E("#120d0a", 16.5, -5.5, 8.4, 5.6, -0.32);
    E("#e8c22c", 16.2, -5.6, 5.4, 4.3, -0.2);
    E("#0a0706", 15.6, -5.6, 2.2, 3.2);
    E("#ffffff", 17, -7, 1, 1);
    // stripes
    for (const d of [
      "M3 -47 Q7 -38 3 -29 Q10 -36 9 -47 Z",
      "M13 -47 Q17 -37 9 -27 Q20 -33 20 -44 Z",
      "M25 -42 Q26 -33 18 -25 Q30 -29 31 -37 Z",
      "M40 -24 Q32 -20 27 -12 Q36 -14 41 -17 Z",
      "M43 -12 Q34 -8 29 0 Q38 -4 43 -5 Z",
      "M47 2 Q36 4 31 11 Q40 9 46 9 Z",
      "M47 15 Q38 14 30 20 Q40 21 44 22 Z",
      "M38 31 Q32 25 25 26 Q31 31 33 36 Z",
      "M5 -24 Q10 -18 6 -10 Q14 -17 11 -25 Z",
    ])
      shape("#17100c", d);
    g.strokeStyle = "rgba(255,252,244,.95)";
    g.lineWidth = 0.9;
    for (const [a, b] of [
      [44, 22],
      [46, 28],
      [42, 34],
    ]) {
      g.beginPath();
      g.moveTo(13, 27);
      g.quadraticCurveTo(28, 24, a, b);
      g.stroke();
    }
    for (let i = 0; i < 3; i++) E("#2a1c14", 9 + i * 4, 26 + (i % 2) * 3, 0.9, 0.9);
  });
  const R = rngOf(12);
  for (let i = 0; i < 520; i++) {
    const a = R() * TAU,
      d = 13 + R() * 30,
      px = Math.cos(a) * d,
      py = Math.sin(a) * d - 4;
    g.strokeStyle = R() < 0.5 ? "rgba(255,214,150,.34)" : "rgba(120,48,10,.26)";
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + Math.cos(a) * 4, py + Math.sin(a) * 4 + 0.8);
    g.stroke();
  }
  E("#f2a24a", 0, 6, 8, 16);
  shape("#17100c", "M-2 -30 L0 -40 L2 -30 L0 -14 Z");
  shape("#d06a62", "M-9 14 Q0 10 9 14 Q6 22 0 24 Q-6 22 -9 14 Z");
  shape("#f3ebe0", "M-10 36 Q0 46 10 36 L8 42 Q0 49 -8 42 Z");
  g.strokeStyle = "#17100c";
  g.lineWidth = 2;
  g.stroke(new Path2D("M0 24 L0 31 M-14 34 Q-6 38 0 31 Q6 38 14 34"));
  g.restore();
}

function elephantShape(g, x, y, s, line) {
  g.save();
  g.translate(x, y);
  g.scale(s, s); // 100 units wide, looking left with raised trunk matching real_cnp_gate.jpg
  g.translate(-50, -36);
  g.fillStyle = "#1f2224";
  g.fill(
    new Path2D(
      "M8 6 Q4 4 2 9 Q1 15 8 19 Q17 24 22 30 Q21 38 22 46 Q25 51 28 45 Q29 36 33 34 Q39 39 40 48 L39 67 L49 67 L50 51 Q57 52 66 50 L66 67 L76 67 L77 50 Q83 47 86 42 L91 53 L95 52 L89 35 Q92 24 85 16 Q76 8 60 8 Q47 8 38 14 Q32 10 26 12 Q20 14 17 20 Q12 16 10 10 Q10 7 8 6 Z",
    ),
  );
  // Subtle ear fold & tusk highlight
  g.fillStyle = "#f2ead4";
  g.fill(new Path2D("M20 31 Q14 33 10 29 Q15 35 22 35 Z"));
  g.strokeStyle = line;
  g.lineWidth = 1.2;
  g.stroke(new Path2D("M36 16 Q44 19 44 30 Q42 36 36 37"));
  g.fillStyle = line;
  g.beginPath();
  g.arc(27, 23, 1.3, 0, 7);
  g.fill();
  g.restore();
}

function signTexture() {
  const W = 3072,
    H = Math.round((W * SIGN.h) / SIGN.w),
    ink = "#1d1a17";
  const side = (g, r, lines) => {
    const q = g.createLinearGradient(0, 0, 0, H);
    q.addColorStop(0, "#dca632");
    q.addColorStop(1, "#c48d22");
    g.fillStyle = q;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = r() < 0.5 ? "rgba(120,78,20,.07)" : "rgba(255,226,140,.08)";
      g.fillRect(r() * W, r() * H, 20 + r() * 240, 1 + r() * 3);
    }
    g.strokeStyle = "rgba(60,38,12,.55)";
    g.lineWidth = 8;
    g.strokeRect(4, 4, W - 8, H - 8);
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const [t, y, size, room, weight, gap] of lines) {
      let f = H * size;
      g.letterSpacing = gap + "px";
      do g.font = `${weight} ${f}px 'Arial Narrow','Helvetica Neue','Noto Sans Devanagari','Mangal',sans-serif`;
      while (g.measureText(t).width > W * room && (f -= 2) > 8);
      g.fillText(t, W / 2, H * y);
    }
    g.letterSpacing = "0px";
    tigerHead(g, W * 0.058, H * 0.51, H * 0.0088);
    elephantShape(g, W * 0.938, H * 0.51, H * 0.0102, "#d29b2b");
    g.fillStyle = "#4a3820";
    for (const x of [0.01, 0.135, 0.865, 0.99])
      for (const y of [0.08, 0.92]) {
        g.beginPath();
        g.arc(W * x, H * y, 6, 0, 7);
        g.fill();
      }
  };
  const t = canvas(W, H * 2, (g) => {
    const r = rngOf(19);
    side(g, r, [
      ["Ra. Na. Pa. - 8   Chitrasari", 0.16, 0.2, 0.5, "bold", 3],
      ["WELCOME TO CHITWAN NATIONAL PARK", 0.51, 0.45, 0.735, "bold", 6],
      ["SAURAHA", 0.85, 0.25, 0.4, "bold", 14],
    ]);
    g.translate(0, H);
    side(g, r, [
      ["रा. न. पा. - ८ चित्रसारी", 0.17, 0.23, 0.5, "bold", 0],
      ["THANK YOU · VISIT AGAIN", 0.52, 0.45, 0.72, "bold", 8],
      ["SAURAHA · CHITWAN", 0.85, 0.23, 0.45, "bold", 12],
    ]);
  });
  t.anisotropy = 16;
  return t;
}

// ---------- shapes ----------
const lampGlow = { value: 0 }; // how strong the lamps of the gate shine

/** Light of the small lamps at the gate. It is worked out once for every corner, so it costs no real lights. */
const glowing = (m) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.uGate = lampGlow;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aGlow; varying float vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow=aGlow;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow; uniform float uGate;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*vGlow*uGate;",
      );
  };
  return m;
};

/** Collects painted faces that share one picture. */
class Skin {
  constructor(cells) {
    this.cells = cells;
    this.p = [];
    this.n = [];
    this.t = [];
    this.c = [];
    this.m = new THREE.Matrix4();
    this.nm = new THREE.Matrix3();
  }
  /** Puts what follows into a frame of its own. */
  at(m = new THREE.Matrix4()) {
    this.m = m;
    this.nm.getNormalMatrix(m);
    return this;
  }
  v(p, n, cell, u, v, k = 1) {
    const [x, y, w, h] = this.cells[cell],
      a = new V3(...p).applyMatrix4(this.m),
      b = new V3(...n).applyMatrix3(this.nm).normalize();
    this.p.push(a.x, a.y, a.z);
    this.n.push(b.x, b.y, b.z);
    this.t.push((x + 3 + clamp(u, 0, 1) * (w - 6)) / 2048, 1 - (y + 3 + (1 - clamp(v, 0, 1)) * (h - 6)) / 2048);
    k.length ? this.c.push(...k) : this.c.push(k, k, k);
  }
  /** Four corners: bottom left, bottom right, top right, top left, seen from outside. uv: left, bottom, right, top. */
  quad(a, b, c, d, cell, uv = [0, 0, 1, 1], k = 1, normal) {
    const e = [0, 1, 2].map((i) => c[i] - a[i]),
      f = [0, 1, 2].map((i) => d[i] - b[i]),
      n = normal || [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
      [l, o, r, t] = uv,
      P = [
        [a, l, o],
        [b, r, o],
        [c, r, t],
        [d, l, t],
      ];
    for (const i of [0, 1, 2, 0, 2, 3]) this.v(P[i][0], n, cell, P[i][1], P[i][2], k);
    return this;
  }
  /** Upright rectangle in the plane z. */
  rect(x0, y0, x1, y1, z, cell, uv, k) {
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) return this;
    return this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], cell, uv, k);
  }
  /** A curved sheet, u and v from 0 to 1, smooth all over. */
  sheet(nu, nv, f, cell, uv = (u, v) => [u, v], k = 1) {
    const e = 1e-3,
      N = (u, v) => {
        const a = f(Math.min(u + e, 1), v),
          b = f(Math.max(u - e, 0), v),
          c = f(u, Math.min(v + e, 1)),
          d = f(u, Math.max(v - e, 0)),
          n = new V3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).cross(new V3(c[0] - d[0], c[1] - d[1], c[2] - d[2]));
        return n.lengthSq() > 1e-20 ? n.normalize().toArray() : [0, 1, 0];
      };
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++)
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
          [1, 1],
          [0, 1],
        ]) {
          const u = (i + a) / nu,
            v = (j + b) / nv;
          this.v(f(u, v), N(u, v), cell, ...uv(u, v), k);
        }
    return this;
  }
  /** A box standing on y0; the picture runs up its four sides. */
  block(x, y0, z, w, h, d, cell, k = 1, caps = 1, side = [0, 0, 1, 1]) {
    const a = w / 2,
      b = d / 2,
      y1 = y0 + h;
    for (const [ux, uz, r, o] of [
      [1, 0, a, b],
      [0, -1, b, a],
      [-1, 0, a, b],
      [0, 1, b, a],
    ]) {
      const p = (s, y) => [x + ux * r * s - uz * o, y, z + uz * r * s + ux * o];
      this.quad(p(-1, y0), p(1, y0), p(1, y1), p(-1, y1), cell, side, k);
    }
    if (caps)
      this.quad([x - a, y1, z + b], [x + a, y1, z + b], [x + a, y1, z - b], [x - a, y1, z - b], cell, [0, 0, 1, 1], k);
    return this;
  }
  /** Something turned on a lathe, axis z. P: [radius, z] from back to front. */
  lathe(P, n, cell, k = 1) {
    for (let i = 1; i < P.length; i++) {
      const [r0, z0] = P[i - 1],
        [r1, z1] = P[i];
      for (let j = 0; j < n; j++) {
        const q = (r, z, a) => [Math.cos(a) * r, Math.sin(a) * r, z],
          a = (j / n) * TAU,
          b = ((j + 1) / n) * TAU,
          nr = z1 - z0,
          nz = r0 - r1,
          N = (t) => [Math.cos(t) * nr, Math.sin(t) * nr, nz],
          V = (r, z, t, v) => this.v(q(r, z, t), N(t), cell, (((t / TAU) * n) % 2) / 2, v, k);
        V(r0, z0, a, 0);
        V(r0, z0, b, 0);
        V(r1, z1, b, 1);
        if (r1 < 1e-4) continue;
        V(r0, z0, a, 0);
        V(r1, z1, b, 1);
        V(r1, z1, a, 1);
      }
    }
    return this;
  }
  mesh(material, lamps, through) {
    const g = new THREE.BufferGeometry(),
      { p, n } = this,
      L = new Float32Array(p.length / 3);
    for (let i = 0; i < L.length; i++)
      for (const [x, y, z, power, inside] of lamps) {
        const a = x - p[i * 3],
          b = y - p[i * 3 + 1],
          c = z - p[i * 3 + 2],
          d = Math.hypot(a, b, c) || 1e-3,
          f = (a * n[i * 3] + b * n[i * 3 + 1] + c * n[i * 3 + 2]) / d;
        // a lamp inside the gallery shows through the lattice
        L[i] += (power * (inside ? (through ? 0.35 + 0.65 * Math.abs(f) : 0) : Math.max(f, 0))) / (0.5 + d * d);
      }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute("aGlow", new THREE.BufferAttribute(L, 1));
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    m.userData.whole = 1;
    return m;
  }
}

const frame = (x, y, z, yaw) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);

// ---------- parts of the gate ----------

/** A carved window: four mitred timbers round a lattice, with darkness behind it. Middle x = 0, foot y0, in plane z. */
function windowFrame(W, w, y0, h, z, b) {
  const a = w / 2,
    y1 = y0 + h,
    o = z + 0.075,
    i = z + 0.052,
    r = [1, 1, 1],
    side = (A, B, C, D, len, k) => W.quad(A, B, C, D, "frame", [0, 0, Math.min(len / 1.15, 1), 1], k);
  const O = [
      [-a, y0],
      [a, y0],
      [a, y1],
      [-a, y1],
    ],
    I = [
      [-a + b, y0 + b],
      [a - b, y0 + b],
      [a - b, y1 - b],
      [-a + b, y1 - b],
    ];
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4,
      len = Math.hypot(O[k][0] - O[j][0], O[k][1] - O[j][1]);
    side([...O[j], o], [...O[k], o], [...I[k], i], [...I[j], i], len, r);
    W.quad([...O[j], z - 0.01], [...O[k], z - 0.01], [...O[k], o], [...O[j], o], "plain", [0, 0, 0.3, 1], 0.7);
    W.quad([...I[j], i], [...I[k], i], [...I[k], z - 0.03], [...I[j], z - 0.03], "plain", [0, 0, 0.3, 1], 0.45);
  }
  const lw = w - 2 * b,
    lh = h - 2 * b;
  W.rect(-a + b, y0 + b, a - b, y1 - b, z - 0.03, "dark");
  // a lattice taller than its picture is hung in two lengths, joined where the pattern repeats
  for (let y = 0; y < lh - 1e-3; y += 1.6) {
    const e = Math.min(lh - y, 1.6);
    W.rect(-lw / 2, y0 + b + y, lw / 2, y0 + b + y + e, z + 0.012, "lattice", [0, 0, lw, e / 1.6], 1.05);
  }
}

/** Plaster or brick wall with openings [half width, y0, y1] cut out of it. */
function wall(T, w, y0, y1, z, cell, holes, uv, k) {
  const part = (a, b, c, d) => T.rect(a, b, c, d, z, cell, [...uv(a, b), ...uv(c, d)], k);
  let y = y0;
  for (const [a, b, c] of holes) {
    part(-w / 2, y, w / 2, b);
    part(-w / 2, b, -a, c);
    part(a, b, w / 2, c);
    y = c;
  }
  part(-w / 2, y, w / 2, y1);
}

/** Brick panel in a plaster border, with the cart wheel and the tall window. The frame's z = 0 is the border. */
function brickFace(T, W, w, y0, y1) {
  const side = 0.19,
    top = 0.3,
    deep = -0.075,
    a = w / 2,
    i = a - side,
    H = y1 - y0,
    uvP = (x, y) => [x / 2.4 + 0.5, (y - y0) / 6.6],
    uvB = (x, y) => [x / BRICK.w + 0.5, (y - y0) / BRICK.h],
    P = (x0, b, x1, d) => T.rect(x0, b, x1, d, 0, "plaster", [...uvP(x0, b), ...uvP(x1, d)]);
  P(-a, y0, -i, y1);
  P(i, y0, a, y1);
  P(-i, y1 - top, i, y1);
  T.quad([-i, y0, 0], [-i, y0, deep], [-i, y1 - top, deep], [-i, y1 - top, 0], "plaster", [0, 0, 0.05, 1], 0.86);
  T.quad([i, y0, deep], [i, y0, 0], [i, y1 - top, 0], [i, y1 - top, deep], "plaster", [0, 0, 0.05, 1], 0.86);
  T.quad(
    [-i, y1 - top, deep],
    [i, y1 - top, deep],
    [i, y1 - top, 0],
    [-i, y1 - top, 0],
    "plaster",
    [0, 0, 1, 0.05],
    0.7,
  );

  const win = { w: w * 0.44, y: y0 + H * 0.075, h: H * 0.445 },
    cy = y0 + H * 0.715,
    R = 0.62,
    r = 0.47,
    n = 28;
  // brick below and above the wheel, and a square with a round hole round it
  wall(T, i * 2, y0, cy - i, deep, "brick", [[win.w / 2 - 0.02, win.y + 0.02, win.y + win.h - 0.02]], uvB);
  T.rect(-i, cy + i, i, y1 - top, deep, "brick", [...uvB(-i, cy + i), ...uvB(i, y1 - top)]);
  const edge = (t) => {
    const c = Math.cos(t),
      s = Math.sin(t),
      k = i / Math.max(Math.abs(c), Math.abs(s));
    return [c * k, cy + s * k];
  };
  T.at(T.m); // same frame
  for (let j = 0; j < n; j++) {
    const t = [j, j + 1].map((q) => ((q + 0.5) / n) * TAU - Math.PI / 4 - Math.PI / n),
      A = t.map((q) => [Math.cos(q) * (R - 0.03), cy + Math.sin(q) * (R - 0.03)]),
      B = t.map(edge);
    for (const p of [A[0], B[0], B[1], A[0], B[1], A[1]]) T.v([...p, deep], [0, 0, 1], "brick", ...uvB(...p));
  }
  windowFrame(W, win.w, win.y, win.h, deep, 0.13);

  // the wheel in its round niche
  const m = T.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, cy, 0));
  T.at(m);
  T.lathe(
    [
      [R, deep],
      [R, 0.004],
      [R - 0.03, 0.022],
      [r + 0.02, 0.016],
      [r, -0.01],
    ],
    n,
    "clay",
  );
  T.lathe(
    [
      [r, -0.01],
      [r, -0.4],
    ],
    n,
    "clay",
    0.5,
  );
  W.at(m);
  W.lathe(
    [
      [r, -0.38],
      [0, -0.38],
    ],
    14,
    "dark",
  );
  W.lathe(
    [
      [r - 0.005, -0.2],
      [r - 0.005, -0.13],
      [r - 0.065, -0.13],
      [r - 0.065, -0.22],
    ],
    24,
    "plain",
    0.9,
  );
  for (let j = 0; j < 12; j++) {
    const t = ((j + 0.5) / 12) * TAU;
    W.at(m.clone().multiply(new THREE.Matrix4().makeRotationZ(t)));
    // spokes: three faces, a little thicker at the hub
    const p = (y, x, z) => [x, y, z],
      f = (x0, z0, x1, z1, k) =>
        W.quad(
          p(0.08, x0 * 1.35, z0),
          p(0.08, x1 * 1.35, z1),
          p(r - 0.06, x1, z1),
          p(r - 0.06, x0, z0),
          "plain",
          [0, 0, 0.25, 0.4],
          k,
        );
    f(-0.021, -0.13, 0.021, -0.13, 1.25);
    f(-0.021, -0.2, -0.021, -0.13, 0.75);
    f(0.021, -0.13, 0.021, -0.2, 0.75);
  }
  W.at(m);
  W.lathe(
    [
      [0.1, -0.22],
      [0.13, -0.1],
      [0.115, 0.03],
      [0.09, 0.075],
      [0.035, 0.08],
      [0.03, 0.045],
      [0, 0.045],
    ],
    12,
    "plain",
    1.05,
  );
  return { cy, m };
}

/** Plaster face with four small windows one above the other. */
function windowFace(T, W, w, y0, y1) {
  const H = y1 - y0,
    ww = 0.66,
    wh = 0.86,
    at = [0.13, 0.36, 0.59, 0.82].map((f) => y0 + H * f - wh / 2);
  wall(
    T,
    w,
    y0,
    y1,
    0,
    "plaster",
    at.map((y) => [ww / 2 - 0.02, y + 0.02, y + wh - 0.02]),
    (x, y) => [x / 2.4 + 0.5, (y - y0) / 6.6],
    0.97,
  );
  for (const y of at) windowFrame(W, ww, y, wh, 0, 0.13);
}

function pier(T, W, B, x, foot) {
  const { w, d, top } = PIER,
    y0 = foot + 0.2;
  for (const [yaw, off, width, front] of [
    [Math.PI, d / 2, w, 1],
    [0, d / 2, w, 1],
    [Math.PI / 2, w / 2, d, 0],
    [-Math.PI / 2, w / 2, d, 0],
  ]) {
    const m = frame(x + Math.sin(yaw) * off, 0, Math.cos(yaw) * off, yaw);
    T.at(m);
    W.at(m);
    if (!!front === (BRICK_FACES === "approach")) {
      const wheel = brickFace(T, W, width, y0, top),
        c = new V3(0, 0, -0.02).applyMatrix4(wheel.m);
      // iron collar round the hub
      B.add(
        "metal",
        new THREE.CylinderGeometry(0.126, 0.13, 0.035, 14, 1, true).rotateX(Math.PI / 2),
        0x77736c,
        c.x,
        c.y,
        c.z,
        0,
        yaw,
        0,
      );
    } else windowFace(T, W, width, y0, top);
  }
  T.at();
  W.at();
  T.block(x, foot - 0.02, 0, w + 0.07, 0.22, d + 0.07, "marble", 1, 1, [0, 0, 1, 0.3]);
  T.quad(
    [x - w / 2, top, d / 2],
    [x + w / 2, top, d / 2],
    [x + w / 2, top, -d / 2],
    [x - w / 2, top, -d / 2],
    "plaster",
    [0, 0, 1, 1],
    0.9,
  );
}

/** Steel railing along corner points. */
function railing(B, P, y, closed) {
  const steel = 0xe6ebef,
    n = closed ? P.length : P.length - 1;
  for (const [x, z] of P) {
    B.add("metal", new THREE.CylinderGeometry(0.026, 0.026, 1.02, 7, 1, true), steel, x, y + 0.51, z);
    B.add("metal", new THREE.SphereGeometry(0.046, 6, 4), steel, x, y + 1.05, z);
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = P[i],
      [c, d] = P[(i + 1) % P.length],
      len = Math.hypot(c - a, d - b);
    for (const [h, r] of [
      [0.3, 0.018],
      [0.62, 0.018],
      [0.95, 0.027],
    ])
      B.add(
        "metal",
        new THREE.CylinderGeometry(r, r, len, 6, 1, true).rotateX(Math.PI / 2),
        steel,
        (a + c) / 2,
        y + h,
        (b + d) / 2,
        0,
        Math.atan2(c - a, d - b),
        0,
      );
  }
}

/** One leaning strut from a to b, swelling where the figure is carved. out: the way it faces. */
function strut(W, a, b, out, w = 0.13) {
  const A = new V3(...a),
    up = new V3(...b).sub(A),
    L = up.length(),
    y = up.clone().normalize(),
    x = y
      .clone()
      .cross(new V3(...out))
      .normalize(),
    z = x.clone().cross(y),
    keys = [
      [0, 0.05],
      [0.17, 0.05],
      [0.36, 0.115],
      [0.66, 0.075],
      [0.84, 0.05],
      [1, 0.05],
    ];
  W.at(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A));
  for (let i = 1; i < keys.length; i++) {
    const [s, p] = keys[i - 1],
      [t, q] = keys[i],
      h = w / 2;
    W.quad([-h, s * L, p], [h, s * L, p], [h, t * L, q], [-h, t * L, q], "strut", [0, s, 1, t], 1.1);
    W.quad([-h, s * L, -0.05], [-h, s * L, p], [-h, t * L, q], [-h, t * L, -0.05], "plain", [0, s, 0.4, t], 0.8);
    W.quad([h, s * L, p], [h, s * L, -0.05], [h, t * L, -0.05], [h, t * L, q], "plain", [0, s, 0.4, t], 0.8);
  }
  W.at();
}

/** A leaning lattice wall between two rows of points, with a strut on every division. */
function gallery(W, feet, heads, out, ends) {
  const n = feet.length - 1;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [feet[i], feet[i + 1], heads[i + 1], heads[i]],
      len = Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.hypot(c[0] - d[0], c[2] - d[2])),
      h = Math.hypot(...[0, 1, 2].map((k) => d[k] - a[k]));
    W.quad(a, b, c, d, "lattice", [0, 0, Math.min(len, 1), Math.min(h / 1.6, 1)], 0.95);
  }
  for (let i = ends ? 0 : 1; i < (ends ? n + 1 : n); i++) strut(W, feet[i], heads[i], out);
}

/** An upturned corner of a roof, curling to a point. dir: outwards along the ground. */
function horn(W, x, y, z, dx, dz, s) {
  const P = [
      [-0.42, 0, 0.12],
      [-0.08, 0.0, 0.13],
      [0.12, 0.05, 0.095],
      [0.24, 0.15, 0.05],
      [0.26, 0.26, 0],
    ],
    ring = ([o, h, r]) =>
      [0, 1, 2, 3].map((i) => {
        const a = (i / 4) * TAU,
          q = Math.cos(a) * r,
          t = Math.sin(a) * r;
        return [x + (dx * o - dz * q) * s, y + (h + t) * s, z + (dz * o + dx * q) * s];
      });
  for (let i = 1; i < P.length; i++) {
    const a = ring(P[i - 1]),
      b = ring(P[i]);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      W.quad(a[k], a[j], b[j], b[k], "tiles", [0, 0, 0.12, 0.2], 0.62);
    }
  }
}

/** Little cast finials that stand along the eaves. */
const finial = (W, x, y, z) => {
  const r = 0.036;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU,
      b = ((i + 1) / 4) * TAU,
      p = (t, q, h) => [x + Math.cos(t) * q, y + h, z + Math.sin(t) * q];
    W.quad(
      p(b, r * 0.5, 0),
      p(a, r * 0.5, 0),
      p(a, r * 1.5, 0.12),
      p(b, r * 1.5, 0.12),
      "plain",
      [0, 0, 0.3, 0.1],
      [1.25, 1.2, 0.95],
    );
    W.quad(
      p(b, r * 1.5, 0.12),
      p(a, r * 1.5, 0.12),
      p(a, 0.002, 0.2),
      p(b, 0.002, 0.2),
      "plain",
      [0, 0, 0.3, 0.1],
      [1.25, 1.2, 0.95],
    );
  }
};

/** Hipped roof. eave(x, z): height of its edge. Half sizes X and Z, the ridge reaches to x = +-ridge. */
function hipRoof(W, { X, Z, ridge, rise, eave, tiles, lift, hang }) {
  const prof = (v) => rise * (0.62 * v + 0.38 * v * v), // hollow, as pagoda roofs are
    corner = (t, v) => lift * Math.abs(t) ** 9 * (1 - v) ** 3,
    front = (s) => (u, v) => {
      const t = (u * 2 - 1) * s,
        x = lerp(t * X, ridge ? clamp(t * X, -ridge, ridge) : 0, v);
      return [x, eave(x) + prof(v) + corner(t, v), s * Z * (1 - v)];
    },
    end = (s) => (u, v) => {
      const t = (1 - u * 2) * s,
        x = s * lerp(X, ridge, v);
      return [x, eave(x) + prof(v) + corner(t, v), t * Z * (1 - v)];
    };
  const cover = (f, len, n, seg) => {
    for (let i = 0; i < n; i++)
      W.sheet(
        seg,
        4,
        (u, v) => f((i + u) / n, v),
        "tiles",
        (u, v) => [u * Math.min(len / n / 2, 1), v * 0.95],
      );
    // carved board under the edge
    for (let i = 0; i < n; i++)
      W.sheet(
        seg,
        1,
        (u, v) => {
          const p = f((i + u) / n, 0);
          return [p[0], p[1] - hang * (1 - v) + 0.012, p[2]];
        },
        "fascia",
        (u, v) => [u * Math.min(len / n / 2, 1), v],
        1.05,
      );
  };
  for (const s of [1, -1]) {
    cover(front(s), X * 2, tiles, ridge ? 3 : 8);
    cover(end(s), Z * 2, ridge ? 2 : tiles, ridge ? 3 : 8);
    for (const t of [1, -1]) {
      const p = front(s)(t * s > 0 ? 1 : 0, 0),
        l = Math.hypot(1, 1);
      horn(W, p[0], p[1], p[2], t / l, s / l, ridge ? 1 : 0.95);
    }
    // finials along the edge
    const n = Math.round(X * 1.25);
    for (let i = 0; i < n; i++) finial(W, ...front(s)((i + 0.5) / n, 0.04));
    if (!ridge) for (let i = 0; i < n; i++) finial(W, ...end(s)((i + 0.5) / n, 0.04));
  }
}

function arch(W, B) {
  const N = 14,
    { x0, x1, z0, z1 } = GALLERY,
    row = Array.from({ length: N + 1 }, (_, i) => (i / N) * 2 - 1);
  // soffit of long planks
  for (let i = 0; i < 6; i++)
    W.sheet(
      4,
      1,
      (u, v) => {
        const x = lerp(-INNER, INNER, (i + u) / 6);
        return [x, soffitY(x), lerp(-z0, z0, v)];
      },
      "plank",
      (u, v) => [i % 2 ? 1 - u : u, v],
      0.92,
    );
  for (const s of [1, -1]) {
    const f = (x) => soffitY(x);
    // carved frieze below, a plain beam above it, both along the curve
    for (let i = 0; i < 8; i++) {
      const X = (u) => -s * lerp(x0, -x0, (i + u) / 8) * 1.004;
      W.sheet(4, 1, (u, v) => [X(u), f(X(u)) - 0.085 + 0.2 * v, s * (z0 + 0.045)], "frieze", undefined, 1.25);
      W.sheet(
        4,
        1,
        (u, v) => [X(u), f(X(u)) + 0.115 + 0.1 * v, s * (z0 + 0.05 + 0.03 * v)],
        "plain",
        (u, v) => [v * 0.5, u],
        0.95,
      );
      W.sheet(
        4,
        1,
        (u, v) => [X(u), f(X(u)) + 0.215, s * (z0 + 0.08 - 0.12 * v)],
        "plain",
        (u, v) => [v * 0.5, u],
        0.8,
      );
    }
    const feet = row.map((t) => [s * t * x0, soffitY(t * x0) + 0.13, s * z0]),
      heads = row.map((t) => [s * t * x1, eaveY(t * x1) + 0.06, s * z1]);
    gallery(W, feet, heads, [0, 0, s]);
    // the short ends over the outer edge of the piers
    const q = [-1, -1 / 3, 1 / 3, 1];
    gallery(
      W,
      q.map((t) => [s * x0, PIER.top + 0.02, -s * t * z0]),
      q.map((t) => [s * x1, eaveY(x1) + 0.06, -s * t * z1]),
      [s, 0, 0],
    );
    for (const t of [1, -1]) {
      strut(W, [t * x0, PIER.top + 0.02, s * z0], [t * x1, eaveY(x1) + 0.06, s * z1], [t * 0.707, 0, s * 0.707], 0.16);
    }
    W.sheet(
      2,
      1,
      (u, v) => [s * (x0 + 0.045), PIER.top - 0.06 + 0.2 * v, s * lerp(z0, -z0, u)],
      "frieze",
      (u, v) => [u * 0.95, v],
      1.25,
    );
  }
  hipRoof(W, {
    ...{ X: ROOF.x, Z: ROOF.z, ridge: ROOF.ridge, rise: ROOF.rise },
    eave: (x) => eaveY(x) + 0.03,
    tiles: 8,
    lift: 0.12,
    hang: 0.21,
  });
  // capping along the ridge
  for (let i = 0; i < 6; i++)
    W.sheet(
      4,
      2,
      (u, v) => {
        const x = lerp(-ROOF.ridge, ROOF.ridge, (i + u) / 6),
          a = (v - 0.5) * 2;
        return [x, eaveY(x) + 0.03 + ROOF.rise + 0.07 - 0.1 * a * a, -a * 0.13];
      },
      "tiles",
      (u, v) => [u, v * 0.1],
      0.8,
    );
  // steel beams under the planks carry the board
  for (const x of [-1.95, 0, 1.95]) {
    B.add("satin", box(0.09, 0.07, z0 * 2 - 0.04), 0x1d2023, x, soffitY(x) - 0.03, 0);
    const y = SIGN.y + SIGN.h - 0.1,
      h = soffitY(x) - y;
    B.add("satin", box(0.034, h, 0.034), 0x17191b, x, y + h / 2, 0.055);
  }
}

function lantern(W, B) {
  const { y0, y1, h0, h1, eave, peak, bays } = LANTERN,
    q = Array.from({ length: bays + 1 }, (_, i) => (i / bays) * 2 - 1);
  for (let k = 0; k < 4; k++) {
    const m = (x, y, z) =>
      [
        [x, y, z],
        [z, y, -x],
        [-x, y, -z],
        [-z, y, x],
      ][k];
    gallery(
      W,
      q.map((t) => m(t * h0, y0, h0)),
      q.map((t) => m(t * h1, y1 + 0.05, h1)),
      m(0, 0, 1),
    );
    strut(W, m(h0, y0, h0), m(h1, y1 + 0.05, h1), m(0.707, 0, 0.707), 0.17);
  }
  hipRoof(W, { X: eave, Z: eave, ridge: 0, rise: peak - y1, eave: () => y1 + 0.02, tiles: 2, lift: 0.16, hang: 0.2 });
  // gajur: lotus foot, bell, rings and bud
  B.add(
    "gold",
    new THREE.LatheGeometry(
      [
        [0.3, -0.1],
        [0.27, 0.04],
        [0.17, 0.1],
        [0.2, 0.2],
        [0.15, 0.32],
        [0.09, 0.37],
        [0.15, 0.43],
        [0.08, 0.5],
        [0.12, 0.56],
        [0.065, 0.63],
        [0.095, 0.69],
        [0.05, 0.76],
        [0.075, 0.82],
        [0.03, 0.93],
        [0, 1.1],
      ].map(([a, b]) => new THREE.Vector2(a * 1.12, b * 1.3)),
      12,
    ),
    0xe0a83c,
    0,
    peak - 0.02,
    0,
  );
}

/** A loose bush of leafy cards on a dome. */
function shrub(W, x, y, z, r, h, pink, seed) {
  const R = rngOf(seed),
    n = Math.round(20 + r * 14);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + R(),
      e = Math.asin(clamp(1 - ((i + 0.5) / n) * 1.1, -1, 1)),
      k = 0.62 + R() * 0.38,
      c = [Math.cos(a) * Math.cos(e) * r * k, h * 0.42 + Math.sin(e) * h * 0.56 * k, Math.sin(a) * Math.cos(e) * r * k],
      s = (0.42 + R() * 0.26) * Math.sqrt(r),
      m = new THREE.Matrix4().compose(
        new V3(x + c[0], y + c[1], z + c[2]),
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler((R() - 0.5) * 1.3, Math.PI / 2 - a + (R() - 0.5) * 1.4, R() * TAU, "YXZ"),
        ),
        new V3(1, 1, 1),
      ),
      up = new V3(c[0] / r, 0.75 + c[1] / h, c[2] / r).normalize(),
      normal = up.applyMatrix3(new THREE.Matrix3().setFromMatrix4(m).transpose()).toArray(),
      v = 0.62 + 0.5 * clamp(c[1] / h, 0, 1);
    W.at(m).quad([-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0], R() < pink ? "pink" : "green", undefined, v, normal);
  }
  W.at();
}

/** The cement rhino: pale grey stone, and at night lit from below. */
function rhinoStone() {
  const m = new THREE.MeshStandardMaterial({ color: 0x878c8e, roughness: 0.78, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGate = lampGlow;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest=position;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vRest; uniform float uGate;
float hsh(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55); }
float knob(vec2 p){ vec2 i=floor(p),f=fract(p); float d=1.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){ vec2 o=vec2(x,y); d=min(d,length(o+.75*vec2(hsh(vec3(i+o,1.)),hsh(vec3(i+o,2.)))-f)); } return d; }
float fold(float d,float w){ return smoothstep(w,0.,abs(d)); }`,
      )
      .replace(
        "#include <color_fragment>",
        // round tubercles on shoulders and thighs, rain streaks on the flanks
        `#include <color_fragment>
{ float y=vRest.y,z=vRest.z,side=smoothstep(.3,.5,abs(vRest.x)),px=length(fwidth(vRest)),fade=1.-smoothstep(.012,.03,px);
float plate=side*smoothstep(1.55,1.35,y)*smoothstep(.4,.6,y)*(smoothstep(.4,.5,z)*smoothstep(1.15,1.,z)+smoothstep(-.55,-.7,z));
diffuseColor.rgb*=mix(1.,mix(1.1,.86,smoothstep(.15,.55,knob(vec2(z,y)*21.))),plate*fade);
// the folds between the plates of its skin
float w=max(.045,px*1.5),f=0.;
f=max(f,fold(z-.42-.1*sin(y*4.),w)*step(.55,y)); f=max(f,fold(z+.6-.08*sin(y*3.+1.),w)*step(.6,y));
f=max(f,fold(z-1.12-.16*(1.2-y),w)); f=max(f,fold(z-1.27-.2*(1.2-y),w*.8)*step(y,1.2));
diffuseColor.rgb*=1.-.34*f;
diffuseColor.rgb*=.9+.14*smoothstep(.2,1.5,y); }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.44)*uGate*(.04+.8*max(dot(normal,normalize((viewMatrix*vec4(-.75,-.25,-.6,0.)).xyz)),0.));`,
      );
  };
  return m;
}

export function chitrasariGate(view, w, statuePair) {
  const { x: X, z: Z, yaw: YAW } = CHITRASARI,
    y0 = w.height(X, Z),
    G = new THREE.Group(),
    B = new Build(),
    rails = new Build(),
    T = new Skin(STONE),
    W = new Skin(WOOD),
    S = { lamps: [] },
    sY = Math.sin(YAW),
    cY = Math.cos(YAW),
    toWorld = (x, z) => [X + x * cY + z * sY, Z - x * sY + z * cY],
    ground = (x, z) => w.height(...toWorld(x, z)) - y0;
  G.position.set(X, y0, Z);
  G.rotation.y = YAW;

  /** Two granite steps on uneven ground. Gives the height of the upper one. */
  const steps = (xa, xb, z) => {
    const H = [];
    for (let i = 0; i <= 6; i++) for (const q of [-z, 0, z]) H.push(ground(lerp(xa, xb, i / 6), q));
    const top = Math.max(...H) + 0.3,
      low = Math.min(...H) - 0.4,
      c = (xa + xb) / 2,
      len = Math.abs(xb - xa);
    T.block(c, low, 0, len, top - low, z * 2, "granite", 1, 1, [0, 0, 1, 0.3]);
    T.block(c, low, 0, len + 0.56, top - 0.17 - low, z * 2 + 0.6, "granite", 0.86, 1, [0, 0, 1, 0.3]);
    return top;
  };
  const left = steps(PIER.x - 1.5, PIER.x + 1.5, 1.42),
    right = steps(-PIER.x + 1.5, -12, 1.42);
  pier(T, W, B, PIER.x, left);
  pier(T, W, B, -PIER.x, right);

  const r = 1.34,
    px = PIER.x;
  railing(
    rails,
    [
      [px - 1.42, -r],
      [px, -r],
      [px + 1.42, -r],
      [px + 1.42, 0],
      [px + 1.42, r],
      [px, r],
      [px - 1.42, r],
    ],
    left,
    1,
  );
  railing(
    rails,
    [
      [-px + 1.42, r],
      [-px + 1.42, -r],
      [-px, -r],
      [-px - 1.5, -r],
      [-px - 3.5, -r],
      [-11.92, -r],
      [-11.92, 0],
      [-11.92, r],
      [-px - 3.5, r],
      [-px - 1.5, r],
      [-px, r],
    ],
    right,
    1,
  );

  arch(W, B);
  lantern(W, B);

  // the board: warm ochre metal, painted on both sides
  const { w: sw, h: sh, y: sy } = SIGN,
    board = new THREE.BufferGeometry(),
    p = [],
    n = [],
    t = [];
  for (const [s, v] of [
    [-1, 0.5],
    [1, 0],
  ])
    for (const [a, b] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      p.push(s * a * (sw / 2), sy + b * sh, s * 0.026);
      n.push(0, 0, s);
      t.push((a + 1) / 2, v + b / 2);
    }
  board.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  board.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  board.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2));
  const map = signTexture(),
    boardMat = new THREE.MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: 0xffd9a0,
      emissiveIntensity: 0,
      roughness: 0.55,
    }),
    sign = new THREE.Mesh(board, boardMat);
  sign.castShadow = sign.receiveShadow = true;
  G.add(sign);
  B.add("satin", box(sw + 0.02, 0.022, 0.056), 0x6d4d18, 0, sy, 0);
  B.add("satin", box(sw + 0.02, 0.022, 0.056), 0x6d4d18, 0, sy + sh, 0);
  for (const s of [1, -1]) B.add("satin", box(0.022, sh, 0.056), 0x6d4d18, (s * sw) / 2, sy + sh / 2, 0);

  // the rhino on its white pedestal, on the right for visitors from Tandi
  const { x: rx, z: rz, w: rw, d: rd, h: rh } = RHINO;
  T.block(rx, right - 0.01, rz, rw, rh, rd, "white");
  T.block(rx, right - 0.01, rz, rw + 0.12, 0.12, rd + 0.12, "white", 0.86, 1, [0, 0, 1, 0.2]);
  T.block(rx, right + rh - 0.01, rz, rw + 0.08, 0.07, rd + 0.08, "white", 1.04, 1, [0, 0, 1, 0.1]);
  if (statuePair?.[0]) {
    const o = statuePair[0],
      stone = rhinoStone();
    o.traverse((q) => {
      if (q.isMesh) q.material = stone;
    });
    o.scale.setScalar(1.08);
    o.position.set(rx + 0.12, right + rh + 0.06, rz);
    o.rotation.y = -Math.PI / 2 - 0.2;
    const bone = o.userData.B;
    if (bone?.head) {
      bone.neck.rotation.x -= 0.3;
      bone.head.rotation.x -= 0.12;
    }
    G.add(o);
  }

  // bougainvillea and greenery on the verge behind the piers
  for (const [x, z, r, h, pink, seed] of [
    [-6.5, 3.5, 1.15, 2.3, 0.62, 3],
    [-8.6, 4.1, 1.3, 2.7, 0.55, 8],
    [-10.8, 3.5, 1.0, 1.7, 0.1, 14],
    [-13.2, 0.9, 0.85, 1.8, 0, 23],
    [6.9, 3.7, 1.0, 1.9, 0.5, 31],
    [8.9, 3.3, 1.05, 1.7, 0.15, 37],
  ])
    shrub(W, x, ground(x, z) - 0.1, z, r, h, pink, seed);

  // lamps: [x, y, z, strength, inside the gallery]
  const lamps = [];
  for (const s of [1, -1])
    for (const z of [1, -1]) {
      const y = (s > 0 ? left : right) + 0.16;
      B.add("satin", box(0.24, 0.16, 0.14), 0x24272a, s * PIER.x, y - 0.06, z * 1.62, z * 0.6, 0, 0);
      B.add("lamp", box(0.18, 0.02, 0.1), 0xffe0a8, s * PIER.x, y + 0.03, z * 1.6, z * 0.6, 0, 0);
      lamps.push([s * PIER.x, y + 0.2, z * 2.1, 1.25], [s * PIER.x, 3.4, z * 3.6, 2.4]);
      lamps.push([s * (PIER.x - 2.8), 2.2, 0, 0.8], [s * (PIER.x + 2.8), 2.2, 0, 0.7]);
    }
  for (const x of [-6, -3.6, -1.2, 1.2, 3.6, 6]) lamps.push([x, lerp(soffitY(x), eaveY(x), 0.4), 0, 0.75, 1]);
  lamps.push([0, 9.35, 0, 2.6, 1], [0, SIGN.y + 0.3, 0, 2.4]);
  for (const x of [-3.4, 3.4]) lamps.push([x, 6.3, 0, 1]);
  for (const z of [1, -1]) {
    lamps.push([0, 7.0, z * 4.2, 5]);
    B.add("satin", box(0.26, 0.2, 0.1), 0x24272a, 0.6 * z, 9.75, z * 1.86, -z * 0.35, 0, 0);
    B.add("lamp", box(0.2, 0.14, 0.02), 0xffe6b8, 0.6 * z, 9.74, z * 1.915, -z * 0.35, 0, 0);
  }
  lamps.push([RHINO.x - 1, right + 0.6, -3, 1]);
  B.add("satin", box(0.22, 0.14, 0.14), 0x24272a, -11.5, right + 0.08, -1.08);
  B.add("lamp", ball(0.05, 0.04, 0.05, 6), 0xffe0a8, -11.5, right + 0.18, -1.08);
  // one halo and one pool of light on the ground, in the lantern: more would drown the uplights
  S.lamps.push([X, Z, y0 + 9.5, 1]);

  const wood = woodTexture(),
    stone = stoneTexture();
  G.add(
    W.mesh(
      glowing(
        new THREE.MeshStandardMaterial({
          map: wood,
          bumpMap: wood,
          bumpScale: 2.2,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
          vertexColors: true,
          roughness: 0.82,
        }),
      ),
      lamps,
      1,
    ),
    T.mesh(
      glowing(
        new THREE.MeshStandardMaterial({
          map: stone,
          bumpMap: stone,
          bumpScale: 1.4,
          vertexColors: true,
          roughness: 0.9,
        }),
      ),
      lamps,
    ),
  );
  B.done(G, true);
  const steel = rails.done(new THREE.Group(), true).children[0];
  // the plain graphics settings have no surroundings to mirror: full metal would be black there
  steel.material = new THREE.MeshStandardMaterial({ color: 0xc9d0d4, roughness: 0.16, metalness: look.pbr ? 1 : 0.2 });
  G.add(steel);
  // the halos of lit() are placed without the turn of the gate, so their group turns back
  const halos = new THREE.Group();
  halos.position.copy(G.position);
  lit(S, halos, view, S.lamps);
  halos.position.set(0, 0, 0);
  halos.rotation.y = -YAW;
  G.add(halos);

  if (!w._chitrasariInit) {
    w._chitrasariInit = 1;
    for (const [x, z, r] of [
      [PIER.x, 0, 1.45],
      [-PIER.x, 0, 1.45],
      [RHINO.x + 0.75, RHINO.z, 1.1],
      [RHINO.x - 0.75, RHINO.z, 1.1],
    ])
      w.addPost(...toWorld(x, z), r);
  }

  S.G = G;
  S.step = () => {
    shine(S);
    lampGlow.value = night.value * power.value * 0.9;
    boardMat.emissiveIntensity = night.value * power.value * 0.6;
  };
  return S;
}
