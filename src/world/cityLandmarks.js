// Five Bharatpur and Narayanghat landmarks, modelled from Street View and set on their real plots:
// 1. CG Landmark mall, its barrel-vault entrance reaching for the highway (234, 128)
// 2. KL Mall at Lions Chowk (-113.7, -408.5)
// 3. The direction gantry before the Narayani bridge (-506.6, -1044)
// 4. The two-roofed pagoda in Ganeshsthan park (1717.2, -1983.8)
// 5. The gate and compound wall of Bharatpur Hospital (987, 711)
// In every model +z is the front and y = 0 is the ground.

import * as THREE from "three";
import { night, power } from "../render/sharedUniforms.js";
import { Build, ball, box, canvas, clump, cyl, lit, shine, tube } from "./landmarkParts.js";
import { BHARATPUR_HOSP, GANESHSTHAN, KL_MALL, NARAYANI_GANTRY } from "./landmarkSites.js";
import { lerp, rngOf } from "./world.js";

// ---------- surfaces ----------
const grain = (g, W, H, r, n, a) => {
  for (let i = 0; i < n; i++) {
    const v = r() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${r() * a})`;
    g.fillRect(r() * W, r() * H, 1 + r() * 5, 1 + r() * 3);
  }
};
const PAINT = {
  // cut stone panels, 2.4 m wide and 1.2 m high, laid half over half
  stone: (g, W, H, r) => {
    for (let y = 0; y < 2; y++)
      for (let x = -1; x < 2; x++) {
        const v = 226 + r() * 22;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect((x + y / 2) * (W / 1) + 2, (y * H) / 2 + 2, W - 4, H / 2 - 4);
      }
    grain(g, W, H, r, 1500, 0.05);
  },
  // aluminium composite sheets with dark joints
  sheet: (g, W, H, r) => {
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        const v = 238 + r() * 14;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect((x * W) / 2 + 1.5, (y * H) / 2 + 1.5, W / 2 - 3, H / 2 - 3);
      }
  },
  brick: (g, W, H, r) => {
    for (let y = 0; y < 16; y++)
      for (let x = -1; x < 6; x++) {
        const v = 205 + r() * 48;
        g.fillStyle = `rgb(${v},${v * 0.98},${v * 0.96})`;
        g.fillRect((x + (y % 2) / 2) * (W / 5) + 1.2, (y * H) / 16 + 1.2, W / 5 - 2.4, H / 16 - 2.4);
      }
    grain(g, W, H, r, 900, 0.07);
  },
  // courses of small roof tiles, each with a shaded lower edge
  tiles: (g, W, H, r) => {
    for (let y = 0; y < 8; y++)
      for (let x = -1; x < 9; x++) {
        const v = 200 + r() * 55,
          X = (x + (y % 2) / 2) * (W / 8),
          Y = (y * H) / 8;
        g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.94})`;
        g.fillRect(X + 1, Y, W / 8 - 2, H / 8 - 5);
      }
  },
  // lime wash: rain streaks from the top, moss from the ground
  wall: (g, W, H, r) => {
    g.fillStyle = "#f4f2ea";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = r() * W,
        h = H * (0.08 + r() * r() * 0.6),
        q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, `rgba(52,50,42,${0.1 + r() * 0.3})`);
      q.addColorStop(1, "rgba(52,50,42,0)");
      g.fillStyle = q;
      g.fillRect(x, 0, 3 + r() * 16, h);
    }
    for (let i = 0; i < 240; i++) {
      const y = H * (1 - r() * r() * 0.24);
      g.fillStyle = `rgba(${60 + r() * 30},${68 + r() * 30},38,${0.08 + r() * 0.16})`;
      g.beginPath();
      g.ellipse(r() * W, y, 5 + r() * 24, 3 + r() * 9, 0, 0, 7);
      g.fill();
    }
    grain(g, W, H, r, 1400, 0.06);
  },
  paving: (g, W, H, r) => {
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const v = 214 + r() * 34;
        g.fillStyle = `rgb(${v},${v},${v * 0.98})`;
        g.fillRect((x * W) / 4 + 1.5, (y * H) / 4 + 1.5, W / 4 - 3, H / 4 - 3);
      }
    grain(g, W, H, r, 1200, 0.07);
  },
};
const TILE = {
  // metres that one picture covers, colour of the joints, roughness, metalness
  stone: [2.4, 2.4, "#b3aea4", 0.8, 0],
  sheet: [2.4, 2.4, "#8d9296", 0.38, 0.25],
  brick: [1.2, 1.28, "#a49a92", 0.9, 0],
  tiles: [1.76, 1.6, "#5d5048", 0.72, 0],
  wall: [5.2, 2.1, "#ffffff", 0.94, 0],
  paving: [2.4, 2.4, "#97948d", 0.82, 0],
};
const SKIN = {};
const skin = (k) => {
  if (SKIN[k]) return SKIN[k];
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  if (TILE[k]) {
    const [, , joint, roughness, metalness] = TILE[k],
      t = canvas(512, 512, (g, W, H) => {
        g.fillStyle = joint;
        g.fillRect(0, 0, W, H);
        PAINT[k](g, W, H, rngOf(91));
      });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return (SKIN[k] = std({ map: t, roughness, metalness }));
  }
  if (k === "pane") SKIN[k] = std({ roughness: 0.07, metalness: 0.6 });
  // rooms behind this glass have their lights on at night
  if (k === "room") SKIN[k] = std({ roughness: 0.09, metalness: 0.5, emissive: 0xffc27c });
  if (k === "frost") SKIN[k] = std({ roughness: 0.34, emissive: 0xe4efff });
  if (k === "vault")
    SKIN[k] = std({ roughness: 0.22, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  if (k === "neon") SKIN[k] = new THREE.MeshBasicMaterial({ vertexColors: true });
  return SKIN[k];
};

class Parts extends Build {
  // the shared builder, plus the surfaces above; their pictures are laid on in metres
  done(G, shadow = true) {
    const from = G.children.length;
    super.done(G, shadow);
    Object.keys(this.L).forEach((k, i) => {
      const m = skin(k),
        M = G.children[from + i];
      if (!m) return;
      M.material = m;
      if (k === "neon" || k === "vault") M.castShadow = false;
      if (!TILE[k] || k === "tiles") return;
      const { position: p, normal: n, uv } = M.geometry.attributes,
        [a, b] = TILE[k];
      for (let j = 0; j < p.count; j++) {
        const X = Math.abs(n.getX(j)),
          Y = Math.abs(n.getY(j)),
          Z = Math.abs(n.getZ(j));
        if (Y > 0.7) uv.setXY(j, p.getX(j) / a, p.getZ(j) / b);
        else uv.setXY(j, (X > Z ? p.getZ(j) : p.getX(j)) / a, p.getY(j) / b);
      }
    });
    return G;
  }
  // a frame of four bars round an opening, standing on the plane z
  frame(k, w, h, t, d, col, x, y, z, ry = 0) {
    const c = Math.cos(ry),
      s = Math.sin(ry);
    for (const q of [-1, 1]) {
      this.add(k, box(w + t * 2, t, d), col, x, y + (q * (h + t)) / 2, z, 0, ry);
      this.add(k, box(t, h, d), col, x + (c * q * (w + t)) / 2, y, z - (s * q * (w + t)) / 2, 0, ry);
    }
    return this;
  }
}

// ---------- painted boards: all boards of one landmark share one picture and one mesh ----------
const FONT = "'Noto Sans Devanagari','Kohinoor Devanagari','Mangal',Arial,sans-serif";
const text = (g, t, x, y, size, col, maxW = 1e9, weight = "bold", align = "center") => {
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillStyle = col;
  do g.font = `${weight} ${size}px ${FONT}`;
  while (g.measureText(t).width > maxW && (size *= 0.96) > 6);
  g.fillText(t, x, y);
  return g.measureText(t).width;
};
const plain =
  (bg, fg, ...lines) =>
  (g, W, H) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    const k = lines.length === 1 ? [0.54] : [0.36, 0.77],
      s = lines.length === 1 ? [0.6] : [0.42, 0.26];
    lines.forEach((t, i) => text(g, t, W / 2, H * k[i], H * s[i], fg, W * 0.9));
  };
class Boards {
  constructor(day = 0.14, dark = 0.9) {
    this.L = [];
    this.day = day;
    this.dark = dark;
  }
  // px: dots for each metre
  add(w, h, draw, x, y, z, ry = 0, px = 96) {
    this.L.push({ w, h, draw, W: Math.round(w * px), H: Math.round(h * px), m: [x, y, z, ry] });
    return this;
  }
  done(G) {
    const PAD = 6,
      L = [...this.L].sort((a, b) => b.H - a.H),
      W = Math.max(1024, 2 ** Math.ceil(Math.log2(Math.max(...L.map((o) => o.W)) + PAD * 2)));
    let x = 0,
      y = 0,
      row = 0;
    for (const o of L) {
      if (x + o.W + PAD * 2 > W) {
        x = 0;
        y += row;
        row = 0;
      }
      o.x = x + PAD;
      o.y = y + PAD;
      x += o.W + PAD * 2;
      row = Math.max(row, o.H + PAD * 2);
    }
    const H = y + row,
      t = canvas(W, H, (g) => {
        for (const o of L) {
          g.save();
          g.translate(o.x, o.y);
          g.beginPath();
          g.rect(0, 0, o.W, o.H);
          g.clip();
          o.draw(g, o.W, o.H);
          g.restore();
          // spread the edges into the gap, so that far boards do not get a dark rim
          const c = g.canvas;
          g.drawImage(c, o.x, o.y, 1, o.H, o.x - PAD, o.y, PAD, o.H);
          g.drawImage(c, o.x + o.W - 1, o.y, 1, o.H, o.x + o.W, o.y, PAD, o.H);
          g.drawImage(c, o.x, o.y, o.W, 1, o.x, o.y - PAD, o.W, PAD);
          g.drawImage(c, o.x, o.y + o.H - 1, o.W, 1, o.x, o.y + o.H, o.W, PAD);
        }
      }),
      P = [],
      N = [],
      U = [];
    t.anisotropy = 8;
    for (const o of L) {
      const [px, py, pz, ry] = o.m,
        c = Math.cos(ry),
        s = Math.sin(ry);
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        const u = (a - 0.5) * o.w;
        P.push(px + u * c, py + (b - 0.5) * o.h, pz - u * s);
        N.push(s, 0, c);
        U.push((o.x + a * o.W) / W, 1 - (o.y + (1 - b) * o.H) / H);
      }
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    q.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    q.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    this.mat = new THREE.MeshStandardMaterial({
      map: t,
      emissiveMap: t,
      emissive: 0xffffff,
      roughness: 0.5,
      alphaTest: 0.5,
    });
    const M = new THREE.Mesh(q, this.mat);
    M.receiveShadow = true;
    G.add(M);
  }
  step(on) {
    this.mat.emissiveIntensity = lerp(this.day, this.dark, on);
  }
}

// ---------- one landmark: its place, its parts, its boards and its lamps ----------
class Site {
  constructor(w, X, Z, yaw, y0 = w.height(X, Z)) {
    Object.assign(this, { w, X, Z, y0, L: [], G: new THREE.Group(), B: new Parts() });
    this.s = Math.sin(yaw);
    this.c = Math.cos(yaw);
    this.G.position.set(X, y0, Z);
    this.G.rotation.y = yaw;
  }
  at(x, z) {
    return [this.X + x * this.c + z * this.s, this.Z - x * this.s + z * this.c];
  }
  ground(x, z) {
    return this.w.height(...this.at(x, z)) - this.y0;
  }
  lamp(x, y, z, warm = 1) {
    const [a, b] = this.at(x, z);
    this.L.push([a, b, this.y0 + y, warm]);
  }
  // things you cannot walk through, set once: posts, and the outline of a building filled with posts
  solid(name, posts, blocks = []) {
    if (this.w[name]) return;
    this.w[name] = 1;
    for (const [x0, z0, x1, z1, r] of blocks) {
      const a = Math.max(1, Math.ceil((x1 - x0 - 2 * r) / (r * 1.1))),
        b = Math.max(1, Math.ceil((z1 - z0 - 2 * r) / (r * 1.1)));
      for (let i = 0; i <= a; i++)
        for (let j = 0; j <= b; j++)
          if (!i || !j || i === a || j === b) posts.push([lerp(x0 + r, x1 - r, i / a), lerp(z0 + r, z1 - r, j / b), r]);
    }
    for (const [x, z, r] of posts) this.w.addPost(...this.at(x, z), r);
  }
  done(view, boards) {
    const S = { G: this.G };
    this.B.done(this.G);
    boards.done(this.G);
    lit(S, this.G, view, this.L);
    S.step = () => {
      const on = night.value * power.value;
      shine(S);
      boards.step(on);
      skin("room").emissiveIntensity = on * 0.5;
      skin("frost").emissiveIntensity = lerp(0.05, 0.6, on);
      skin("neon").color.setScalar(lerp(0.75, 1.7, on));
    };
    S.step();
    return S;
  }
}

// ---------- 1. CG Landmark ----------
const poster = (sky, ground, shape, title) => (g, W, H) => {
  const q = g.createLinearGradient(0, 0, 0, H);
  q.addColorStop(0, sky);
  q.addColorStop(1, ground);
  g.fillStyle = q;
  g.fillRect(0, 0, W, H);
  shape(g, W, H);
  text(g, title, W / 2, H * 0.12, H * 0.09, "#fff", W * 0.86);
};
const disc = (g, x, y, a, b, col) => {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, 7);
  g.fill();
};
const SHAPES = {
  bottle: (g, W, H) => {
    g.fillStyle = "#3a1210";
    g.beginPath();
    g.roundRect(W * 0.36, H * 0.42, W * 0.28, H * 0.5, W * 0.08);
    g.fill();
    g.fillRect(W * 0.44, H * 0.24, W * 0.12, H * 0.24);
    g.fillStyle = "#f3f1ea";
    g.fillRect(W * 0.36, H * 0.56, W * 0.28, H * 0.14);
  },
  figure: (g, W, H) => {
    disc(g, W * 0.5, H * 0.36, W * 0.12, H * 0.075, "#c99572");
    g.fillStyle = "#f0ece4";
    g.beginPath();
    g.moveTo(W * 0.4, H * 0.45);
    g.lineTo(W * 0.6, H * 0.45);
    g.lineTo(W * 0.76, H * 0.95);
    g.lineTo(W * 0.24, H * 0.95);
    g.fill();
  },
  shoe: (g, W, H) => {
    g.fillStyle = "#f4f4f2";
    g.beginPath();
    g.moveTo(W * 0.14, H * 0.6);
    g.quadraticCurveTo(W * 0.4, H * 0.62, W * 0.52, H * 0.42);
    g.lineTo(W * 0.86, H * 0.46);
    g.lineTo(W * 0.88, H * 0.7);
    g.lineTo(W * 0.14, H * 0.7);
    g.fill();
    g.fillStyle = "#d8402f";
    g.fillRect(W * 0.14, H * 0.7, W * 0.74, H * 0.05);
  },
  watch: (g, W, H) => {
    g.fillStyle = "#20242a";
    g.fillRect(W * 0.38, H * 0.22, W * 0.24, H * 0.7);
    disc(g, W * 0.5, H * 0.56, W * 0.27, W * 0.27, "#c9ccd0");
    disc(g, W * 0.5, H * 0.56, W * 0.22, W * 0.22, "#10151c");
  },
};
const cgLogo = (g, W, H, ink) => {
  // CG | LANDMARK
  text(g, "CG", W * 0.115, H * 0.54, H * 0.98, ink, W * 0.23, "900");
  g.fillStyle = ink;
  g.fillRect(W * 0.248, H * 0.1, W * 0.01, H * 0.82);
  text(g, "LANDMARK", W * 0.63, H * 0.55, H * 0.82, ink, W * 0.71, "800");
};

export function cgLandmarkMall(view, w) {
  // the streets here run 30 degrees off north, and the front looks down its alley to the highway
  const T = new Site(w, 234, 128, 2.0944),
    B = T.B,
    A = new Boards(0.16, 0.95),
    STONE = 0xd9c6a4,
    BRONZE = 0x7a5634,
    DARK = 0x2a2623;

  // forecourt and the tiled floor under the vault
  B.add("paving", box(22, 0.7, 10.4), 0xb9b2a6, 0, -0.29, 14.2);
  B.add("paving", box(8.2, 0.7, 13.4), 0xd8cdb8, 5.45, -0.29, 26.2);

  // ---- podium: three wide floors ----
  const X0 = -16.6,
    X1 = 11.4,
    F = 9;
  B.add("stone", box(28, 13.6, 21.6), STONE, -2.6, 6.2, -1.8);
  B.add("satin", box(28.7, 0.5, 22.3), BRONZE, -2.6, 13.2, -1.8);
  B.add("satin", box(28.2, 0.35, 0.5), BRONZE, -2.6, 4.5, F + 0.16);
  // shop windows along the forecourt, between stone piers
  for (let i = 0; i < 5; i++) {
    const x = -14.7 + i * 3.4;
    B.add("room", box(2.9, 3.5, 0.2), 0x2c4454, x, 1.95, F + 0.05);
    B.frame("metal", 2.9, 3.5, 0.1, 0.3, BRONZE, x, 1.95, F + 0.05);
    B.add("metal", box(0.07, 3.5, 0.28), BRONZE, x, 1.95, F + 0.06);
  }
  // main doors under the vault
  B.add("room", box(7.6, 3.1, 0.2), 0x4a6470, 6.1, 1.7, F + 0.05);
  B.frame("metal", 7.6, 3.1, 0.14, 0.34, 0xb8bcc0, 6.1, 1.7, F + 0.05);
  for (let i = -3; i <= 3; i++) B.add("metal", box(0.08, 3.1, 0.3), 0xb8bcc0, 6.1 + i * 0.95, 1.7, F + 0.07);
  A.add(5.4, 0.95, plain("#101d5c", "#fff", "सुपरमार्केट · SUPERMARKET · FOOD COURT"), 6.1, 3.95, F + 0.3, 0, 90);
  // slatted bay above the doors, seen through the glass of the vault
  for (let i = 0; i < 9; i++) B.add("satin", box(9.4, 0.12, 0.3), 0x8a8176, 6.1, 5.1 + i * 0.42, F + 0.14);
  // digital billboard over the forecourt
  B.add("satin", box(8.6, 4.2, 0.36), 0x14161a, -8.6, 6.95, F + 0.16);
  A.add(
    8.2,
    3.8,
    (g, W, H) => {
      const q = g.createLinearGradient(0, 0, W, H);
      q.addColorStop(0, "#071a4a");
      q.addColorStop(0.55, "#1c5fae");
      q.addColorStop(1, "#58c0e0");
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 16; i++) {
        g.strokeStyle = `rgba(190,232,255,${0.05 + i * 0.012})`;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(W * 0.76, H * 0.52, H * 0.08 * i, 0, 7);
        g.stroke();
      }
      disc(g, W * 0.76, H * 0.52, H * 0.27, H * 0.27, "#dce8f2");
      disc(g, W * 0.76, H * 0.52, H * 0.235, H * 0.235, "#0b1a30");
      g.fillStyle = "#f5c542";
      g.fillRect(W * 0.757, H * 0.34, W * 0.007, H * 0.19);
      g.fillRect(W * 0.757, H * 0.515, W * 0.07, H * 0.014);
      text(g, "NEW ARRIVALS", W * 0.05, H * 0.36, H * 0.17, "#fff", W * 0.5, "900", "left");
      text(g, "शपिङ · खाना · सिनेमा", W * 0.05, H * 0.6, H * 0.12, "#ffe08a", W * 0.5, "bold", "left");
      text(g, "OPEN EVERY DAY", W * 0.05, H * 0.8, H * 0.08, "#d6ecff", W * 0.5, "bold", "left");
    },
    -8.6,
    6.95,
    F + 0.36,
    0,
    100,
  );
  // frosted curtain wall: a lit band across the top floor that turns both corners
  B.add("frost", box(28.5, 3.1, 22.1), 0xd6e3ea, -2.6, 11.1, -1.8);
  for (const y of [9.5, 11.1, 12.7]) B.add("metal", box(28.7, 0.09, 22.3), 0xc9ced2, -2.6, y, -1.8);
  for (let x = X0; x <= X1 + 0.01; x += 1.4) B.add("metal", box(0.07, 3.1, 0.12), 0xc9ced2, x, 11.1, F + 0.29);
  for (let z = -12; z <= F; z += 2.1)
    for (const x of [X0 - 0.29, X1 + 0.29]) B.add("metal", box(0.12, 3.1, 0.07), 0xc9ced2, x, 11.1, z);
  B.add("satin", box(9.6, 2.0, 0.16), 0xf6f7f7, 5.3, 11.15, F + 0.42);
  A.add(
    9.4,
    1.8,
    (g, W, H) => {
      g.fillStyle = "#fbfcfc";
      g.fillRect(0, 0, W, H);
      g.translate(W * 0.03, H * 0.12);
      cgLogo(g, W * 0.94, H * 0.76, "#0d4f92");
    },
    5.3,
    11.15,
    F + 0.53,
    0,
    100,
  );
  // planters on the roof edge
  for (let i = 0; i < 9; i++) {
    const x = 1.5 + i * 1.15;
    B.add("matte", box(1.1, 0.5, 0.6), 0x8d8577, x, 13.7, F - 0.7);
    B.add("leaf", clump(0.34, i + 3), 0x4f7a34, x, 14.05, F - 0.7);
  }
  // staff doors and air conditioners on the plain sides
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const x = s < 0 ? X0 - 0.04 : X1 + 0.04;
      B.add("room", box(0.16, 1.5, 2.4), 0x2c4454, x, 6.6, -9.5 + i * 4.6);
      B.frame("metal", 2.4, 1.5, 0.09, 0.22, BRONZE, x, 6.6, -9.5 + i * 4.6, Math.PI / 2);
    }

  // ---- the tower: seven floors, blue windows, a white blade and the stack of billboards ----
  const TX = -5.4,
    TW = 14,
    TZ = -8.2,
    TD = 10.6,
    front = TZ + TD / 2,
    back = TZ - TD / 2;
  B.add("stone", box(TW, 24.6, TD), 0xb79a80, TX, 11.7, TZ);
  B.add("satin", box(TW + 0.4, 0.45, TD + 0.4), 0x5e4a3c, TX, 24.0, TZ);
  const pane = (x, y, z, ry) => {
    B.add("room", box(1.55, 1.75, 0.16), 0x1d3c66, x, y, z, 0, ry);
    B.frame("satin", 1.55, 1.75, 0.09, 0.24, 0xe9e6df, x, y, z, ry);
  };
  for (let f = 0; f < 7; f++) {
    const y = 2.4 + f * 3.2;
    if (f > 3) for (const x of [-1.5, 0.6]) pane(x - 0.5, y, front + 0.04, 0);
    for (let i = 0; i < 6; i++) pane(TX - 5.4 + i * 2.16, y, back - 0.04, Math.PI);
    if (f > 3)
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++) pane(TX + s * (TW / 2 + 0.04), y, TZ - 3.6 + i * 2.4, (s * Math.PI) / 2);
  }
  B.add("satin", box(0.7, 12.4, 0.7), 0xf4f3ef, TX + TW / 2 - 0.1, 19.4, front + 0.1);
  B.add("satin", box(0.35, 11.6, 0.5), 0xf4f3ef, -3.35, 19.0, front + 0.1);
  const BX = -8.0;
  B.add("satin", box(8.2, 12.7, 0.3), DARK, BX, 20.15, front + 0.2);
  for (const x of [-3.6, 0, 3.6]) {
    B.add("satin", box(0.14, 3, 0.14), 0x55585c, BX + x, 25, front - 0.05);
    B.add("satin", box(0.12, 3.4, 0.12), 0x55585c, BX + x, 25.0, front - 1.1, -0.6);
  }
  A.add(
    7.8,
    3.1,
    (g, W, H) => {
      const q = g.createLinearGradient(0, 0, 0, H);
      q.addColorStop(0, "#1a5fc4");
      q.addColorStop(1, "#0b2f7c");
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#f7c71c";
      g.beginPath();
      g.moveTo(W * 0.08, H * 0.3);
      g.lineTo(W * 0.94, H * 0.16);
      g.lineTo(W * 0.92, H * 0.7);
      g.lineTo(W * 0.06, H * 0.78);
      g.fill();
      text(g, "दशैँ धमाका", W * 0.5, H * 0.47, H * 0.36, "#c3141c", W * 0.74, "900");
      text(g, "फेस्टिभल अफर", W * 0.5, H * 0.88, H * 0.13, "#fff", W * 0.8);
    },
    BX,
    24.75,
    front + 0.37,
    0,
    64,
  );
  A.add(
    7.8,
    4.6,
    (g, W, H) => {
      g.fillStyle = "#a5123a";
      g.fillRect(0, 0, W, H);
      const x = W * 0.27,
        y = H * 0.5,
        r = H * 0.25;
      disc(g, x, y, r, r, "#fff");
      g.strokeStyle = "#a5123a";
      g.lineWidth = r * 0.13;
      g.beginPath();
      g.arc(x, y, r * 0.72, 0.02, Math.PI * 1.6);
      g.stroke();
      g.beginPath();
      g.moveTo(x, y - r * 0.38);
      g.lineTo(x, y + r * 0.36);
      g.lineTo(x + r * 0.3, y + r * 0.36);
      g.moveTo(x + r * 0.24, y);
      g.lineTo(x + r * 0.76, y);
      g.stroke();
      disc(g, x - r * 0.34, y - r * 0.28, r * 0.11, r * 0.11, "#a5123a");
      text(g, "LG", W * 0.66, H * 0.53, H * 0.52, "#fff", W * 0.5, "900");
    },
    BX,
    20.75,
    front + 0.37,
    0,
    64,
  );
  A.add(
    7.8,
    3.9,
    (g, W, H) => {
      const q = g.createLinearGradient(0, 0, 0, H * 0.6);
      q.addColorStop(0, "#5d9fce");
      q.addColorStop(1, "#d9e8ea");
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
      for (const [c, k, a] of [
        ["#8fa9ba", 0.34, 0.12],
        ["#54755e", 0.5, 0.07],
        ["#2e5636", 0.62, 0.04],
      ]) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, H);
        for (let i = 0; i <= 20; i++)
          g.lineTo((W * i) / 20, H * (k + a * Math.sin(i * 1.7) * Math.cos(i * 0.6 + k * 9)));
        g.lineTo(W, H);
        g.fill();
      }
      g.fillStyle = "#3a86a4";
      g.fillRect(0, H * 0.72, W, H * 0.28);
      text(g, "चितवन घुमौँ", W * 0.5, H * 0.86, H * 0.17, "#fff", W * 0.8);
    },
    BX,
    16.2,
    front + 0.37,
    0,
    64,
  );
  for (const [x, z] of [
    [-10, -11],
    [-8, -11],
    [-1.2, -10.5],
  ])
    B.add("gloss", cyl(0.75, 0.75, 1.6, 16), 0x17191c, x, 25.0, z);
  B.add("matte", box(4, 2.4, 3.4), 0xa98f78, -4.6, 25.2, -9.6);

  // ---- the barrel vault: bronze ribs, clear skin, lamps, and the name across the arch ----
  const CX = 5.45,
    RA = 3.85,
    RB = 3.75,
    SY = 3.05,
    Z1 = 32.6,
    Z0 = F + 0.7,
    N = 10,
    arch = (z, k = 1, n = 18) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * Math.PI;
        return [CX + Math.cos(a) * RA * k, SY + Math.sin(a) * RB * k, z];
      });
  for (let i = 0; i <= N; i++) {
    const z = lerp(Z0, Z1, i / N);
    B.add("metal", tube(arch(z), 0.1, 28, 7), 0x9a7046);
    for (const s of [-1, 1]) {
      B.add("metal", box(0.2, SY, 0.2), 0x9a7046, CX + s * RA, SY / 2, z);
      B.add("stone", box(0.42, 0.9, 0.42), STONE, CX + s * RA, 0.45, z);
    }
    if (i % 2) B.add("lamp", ball(0.13, 0.1, 0.13, 10), 0xffd79a, CX, SY + RB - 0.32, z);
  }
  const zm = (Z0 + Z1) / 2,
    len = Z1 - Z0;
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    B.add("metal", box(0.09, 0.09, len), 0x9a7046, CX + Math.cos(a) * RA, SY + Math.sin(a) * RB, zm);
  }
  {
    // the skin lies just outside the ribs
    const P = [],
      I = [],
      n = 28;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI;
      for (const z of [Z0 - 0.4, Z1 + 0.15]) P.push(CX + Math.cos(a) * (RA + 0.14), SY + Math.sin(a) * (RB + 0.14), z);
    }
    for (let i = 0; i < n; i++) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    const q = new THREE.BufferGeometry();
    q.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    q.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 4), 2));
    q.setIndex(I);
    q.computeVertexNormals();
    B.add("vault", q, 0xc4ccc6);
  }
  // the gable: a second, smaller arch tied to the first
  B.add("metal", tube(arch(Z1 + 0.06), 0.17, 36, 8), 0x8a6038);
  B.add("metal", tube(arch(Z1 + 0.06, 0.84), 0.07, 36, 7), 0x9a7046);
  for (let i = 1; i < 14; i++) {
    const a = (i / 14) * Math.PI,
      p = (k) => [CX + Math.cos(a) * RA * k, SY + Math.sin(a) * RB * k, Z1 + 0.06];
    B.add("metal", tube([p(0.84), p(0.92), p(1)], 0.04, 2, 6), 0x9a7046);
  }
  const FZ = Z1 + 0.34;
  B.add("satin", box(7.8, 1.36, 0.22), 0x2b1b22, CX, 4.12, FZ);
  B.frame("metal", 7.66, 1.24, 0.07, 0.3, 0xa87a48, CX, 4.12, FZ);
  A.add(
    7.6,
    1.2,
    (g, W, H) => {
      g.fillStyle = "#26141d";
      g.fillRect(0, 0, W, H);
      g.translate(W * 0.03, H * 0.1);
      cgLogo(g, W * 0.94, H * 0.8, "#fff");
    },
    CX,
    4.12,
    FZ + 0.13,
    0,
    110,
  );
  B.add("satin", box(3.0, 0.86, 0.2), 0x2b1b22, CX, 5.32, FZ);
  A.add(
    2.9,
    0.76,
    (g, W, H) => {
      g.fillStyle = "#26141d";
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? "#fff" : "#d5152c";
        g.fillRect(W * (0.08 + i * 0.045), H * 0.18, W * 0.045, H * 0.64);
      }
      text(g, "KFC", W * 0.64, H * 0.55, H * 0.8, "#fff", W * 0.6, "italic 900");
    },
    CX,
    5.32,
    FZ + 0.12,
    0,
    110,
  );
  for (const s of [-1, 1])
    A.add(
      0.62,
      2.5,
      (g, W, H) => {
        const q = g.createLinearGradient(0, 0, 0, H);
        q.addColorStop(0, "#4b1fa8");
        q.addColorStop(1, "#1d4fd0");
        g.fillStyle = q;
        g.fillRect(0, 0, W, H);
        g.translate(W / 2, H / 2);
        g.rotate(-Math.PI / 2);
        text(g, s < 0 ? "SHOPPING MALL" : "FOOD · FUN", 0, 0, W * 0.5, "#fff", H * 0.9);
      },
      CX + s * RA,
      1.95,
      Z1 + 0.27,
    );
  // display cases between the ribs, where the vault passes the neighbours
  const ads = [
    poster("#d4202a", "#7c0a12", SHAPES.bottle, "ICE COLD"),
    poster("#2f6fae", "#0f2d52", SHAPES.watch, "TIMELESS"),
    poster("#e0a83a", "#a8501c", SHAPES.figure, "FASHION"),
    poster("#3f9a68", "#14442c", SHAPES.shoe, "RUN FREE"),
    poster("#a84fa0", "#3f1450", SHAPES.figure, "SAREE HOUSE"),
  ];
  for (const s of [-1, 1])
    for (let i = s < 0 ? 5 : 2; i < N; i++) {
      const z = lerp(Z0, Z1, (i + 0.5) / N),
        x = CX + s * (RA - 0.02);
      B.add("satin", box(0.12, 2.35, 1.86), 0x3a332c, x, 1.6, z);
      A.add(1.7, 2.2, ads[(i + (s > 0 ? 0 : 2)) % 5], x - s * 0.08, 1.6, z, (-s * Math.PI) / 2, 70);
      A.add(1.7, 2.2, ads[(i + 1) % 5], x + s * 0.08, 1.6, z, (s * Math.PI) / 2, 70);
    }
  // cloth streamers under the roof
  [0x2f9a4a, 0xe98a24, 0x2748b8, 0xb02a48, 0xe8e6e0, 0xd23a78].forEach((c, i) =>
    B.add("satin", box(7.4, 0.02, 0.42), c, CX, 5.35 + (i % 2) * 0.12, 11.5 + i * 3.1, 0, 0, (i % 2 ? 1 : -1) * 0.05),
  );

  T.lamp(CX, 5.9, 14);
  T.lamp(CX, 5.9, 23);
  T.lamp(CX, 5.9, 31);
  T.lamp(-8.6, 5.2, 12, 0);
  const posts = [];
  for (let i = 0; i <= N; i++) for (const s of [-1, 1]) posts.push([CX + s * RA, lerp(Z0, Z1, i / N), 0.3]);
  T.solid("_cgInit", posts, [[X0, -13.5, X1, F + 0.2, 2.7]]);
  return T.done(view, A);
}

// ---------- 2. KL Mall ----------
const interior = (tone, goods, seed) => (g, W, H) => {
  // a bright shop seen through its open front
  const r = rngOf(seed),
    q = g.createLinearGradient(0, 0, 0, H);
  q.addColorStop(0, "#fffdf4");
  q.addColorStop(0.7, tone);
  q.addColorStop(1, "#6d675f");
  g.fillStyle = q;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(255,255,255,.95)";
  for (let i = 0; i < 4; i++) g.fillRect(W * (0.08 + i * 0.23), H * 0.05, W * 0.15, H * 0.025);
  for (let y = 0; y < 4; y++) {
    g.fillStyle = "rgba(60,52,46,.55)";
    g.fillRect(W * 0.05, H * (0.3 + y * 0.13), W * 0.9, H * 0.012);
    for (let x = 0; x < 17; x++) {
      g.fillStyle = goods[(r() * goods.length) | 0];
      const h = H * (0.045 + r() * 0.055);
      g.fillRect(W * (0.06 + x * 0.052), H * (0.3 + y * 0.13) - h, W * 0.036, h);
    }
  }
  g.fillStyle = "#e9e5dc";
  g.fillRect(W * 0.1, H * 0.78, W * 0.8, H * 0.2);
  g.fillStyle = "#47423c";
  g.fillRect(W * 0.1, H * 0.76, W * 0.8, H * 0.03);
};

export function klMallTower(view, w) {
  // the plot is 15 m wide between its two neighbours, and square to the highway
  const T = new Site(w, KL_MALL.x, KL_MALL.z, 2.1971),
    B = T.B,
    A = new Boards(0.16, 0.95),
    W2 = 7.4,
    F = 13.2,
    R = -10.6,
    SILVER = 0xdfe2e4,
    COAL = 0x2b3036,
    TEAL = 0x1597ae,
    mid = (F + R) / 2,
    FL = 3.12,
    G0 = 4.05,
    top = G0 + 5 * FL;

  B.add("paving", box(15.4, 0.9, 5.2), 0xb4aea4, 0, -0.42, F + 2.7);
  B.add("matte", box(15.4, 0.9, 0.24), 0xd6d2c6, 0, -0.39, F + 5.4);
  // body: silver sheets on the long sides, a dark core behind the glass
  B.add("satin", box(W2 * 2 - 0.4, top, F - R - 1.2), 0x33383e, 0, top / 2, mid - 0.4);
  for (const s of [-1, 1]) {
    B.add("sheet", box(0.44, top + 0.9, F - R + 0.5), SILVER, s * (W2 - 0.1), (top + 0.9) / 2 - 0.3, mid + 0.3);
    // the end of the wall opens out to the street like a blade
    B.add("sheet", box(0.4, top + 0.9, 1.5), 0xf0f1f0, s * (W2 + 0.02), (top + 0.9) / 2 - 0.3, F + 0.9, 0, s * 0.12);
    // yellow-orange flash under the roof
    B.add("satin", box(0.08, 0.9, 7), 0xe2a23a, s * (W2 + 0.16), top - 0.55, F - 4.6);
  }
  B.add("sheet", box(W2 * 2 - 0.3, top + 0.6, 0.3), SILVER, 0, top / 2, R + 0.05);
  // stair windows, one over the other, towards the back of each long wall
  for (let f = 0; f < 6; f++)
    for (const s of [-1, 1]) {
      const y = 2.6 + f * FL;
      B.add("room", box(0.14, 1.9, 2.3), 0x3c5a56, s * (W2 + 0.13), y, R + 5.4);
      B.frame("satin", 2.3, 1.9, 0.09, 0.2, 0x8f9699, s * (W2 + 0.13), y, R + 5.4, Math.PI / 2);
    }
  for (let f = 0; f < 6; f++)
    for (let i = 0; i < 4; i++) {
      const x = -4.8 + i * 3.2;
      B.add("room", box(1.8, 1.4, 0.16), 0x2d4654, x, 2.6 + f * FL, R - 0.12);
      B.frame("satin", 1.8, 1.4, 0.08, 0.24, 0x8f9699, x, 2.6 + f * FL, R - 0.12);
    }

  // front: five floors of deep blue glass between turquoise and charcoal bands
  const IN = W2 * 2 - 0.7;
  for (let f = 0; f < 5; f++) {
    const y = G0 + f * FL,
      out = f === 0 ? 0.35 : 0;
    B.add(f % 2 ? "pane" : "room", box(IN, 2.1, 0.24), f % 2 ? 0x17477c : 0x14395f, 0, y + 2.02, F + 0.1);
    B.add("satin", box(IN, 0.66, 0.9 + out), f % 2 ? COAL : TEAL, 0, y + 0.62, F + 0.15 + out / 2);
    B.add("satin", box(IN, 0.14, 1.1 + out), 0xeef0f0, 0, y + 1.0, F + 0.18 + out / 2);
    B.add("satin", box(IN, 0.26, 0.6), f % 2 ? TEAL : COAL, 0, y + 0.13, F + 0.06);
    for (let i = 0; i <= 10; i++)
      B.add("metal", box(i % 5 ? 0.06 : 0.16, 2.1, 0.32), 0xa9b2b8, (i / 10 - 0.5) * (IN - 0.1), y + 2.02, F + 0.14);
    B.add("metal", box(IN, 0.06, 0.32), 0xa9b2b8, 0, y + 2.42, F + 0.15);
    // paler opening lights here and there
    for (const i of [f % 3, 5 + ((f * 2) % 4), 9 - (f % 2)])
      B.add("pane", box(1.22, 0.62, 0.06), 0x4f9db0, (i / 10 - 0.45) * (IN - 0.1), y + 2.75, F + 0.25);
  }
  const plate = (wd, h, bg, fg, x, f, ...t) => {
    const y = G0 + f * FL + 0.62,
      z = F + (f ? 0.72 : 1.06);
    B.add("satin", box(wd + 0.1, h + 0.1, 0.12), 0xd8dadb, x, y, z);
    A.add(wd, h, plain(bg, fg, ...t), x, y, z + 0.08);
  };
  plate(4.6, 0.9, "#f4f4f1", "#b3202c", -3.6, 0, "STUDY ABROAD", "UK · CANADA · AUSTRALIA");
  plate(4.4, 0.86, "#0f5a3c", "#fff", 3.8, 0, "ग्राहक सेवा केन्द्र", "CUSTOMER CARE");
  plate(3.4, 0.86, "#c8202c", "#fff", -4.4, 1, "COMPUTER INSTITUTE");
  plate(5.0, 0.9, "#c7ab2c", "#1c2230", 1.4, 1, "BEST CONSULTANCY", "IELTS · PTE · SAT");
  plate(4.2, 0.86, "#1a3f8c", "#fff", 4.2, 2, "DENTAL CARE", "दन्त क्लिनिक");
  plate(4.6, 0.86, "#e9ecee", "#1f4d80", -2.4, 3, "KL FITNESS CLUB");
  plate(4.4, 0.86, "#59306e", "#ffe28a", 3.6, 4, "ROOFTOP RESTAURANT");

  // sloping metal roof with a deep front edge, and the name on it
  B.add("satin", box(W2 * 2 + 0.7, 1.35, 0.4), COAL, 0, top + 0.6, F + 1.05);
  B.add("satin", box(W2 * 2 + 0.9, 0.18, 0.7), 0xe9ebeb, 0, top - 0.1, F + 1.05);
  B.add("satin", box(W2 * 2 + 0.9, 0.24, 7.6), 0x3a4148, 0, top + 0.72, F - 2.3, -0.17);
  for (const s of [-1, 1]) B.add("sheet", box(0.2, 1.1, 5.8), SILVER, s * (W2 - 0.1), top + 0.1, F - 2.2);
  B.add("satin", box(8.4, 1.9, 0.3), 0x10243c, 0, top + 0.95, F + 1.45);
  B.frame("metal", 8.24, 1.74, 0.08, 0.38, 0xd3d8dc, 0, top + 0.95, F + 1.45);
  A.add(
    8.2,
    1.7,
    (g, W, H) => {
      const q = g.createLinearGradient(0, 0, W, 0);
      q.addColorStop(0, "#0b2348");
      q.addColorStop(1, "#0d3f66");
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#19b4cc";
      g.fillRect(0, H * 0.9, W, H * 0.1);
      text(g, "KL MALL", W * 0.5, H * 0.5, H * 0.84, "#fff", W * 0.88, "900");
    },
    0,
    top + 0.95,
    F + 1.62,
    0,
    100,
  );
  // stair head in green glass, tanks
  B.add("satin", box(5.4, 4.2, 5.4), 0xb9bec0, -3.4, top + 1.9, R + 4.2);
  B.add("pane", box(5.56, 2.2, 5.56), 0x2f6058, -3.4, top + 2.5, R + 4.2);
  B.add("satin", box(6.2, 0.22, 6.2), 0x2f3a3a, -3.4, top + 4.1, R + 4.2);
  B.add("matte", box(W2 * 2 - 0.4, 0.3, F - R - 2), 0x8e8b84, 0, top + 0.05, mid - 1);
  for (const x of [2.2, 4.2]) B.add("gloss", cyl(0.78, 0.78, 1.6, 16), 0x17191c, x, top + 1, R + 3);

  // ground floor: four bright shops
  const SH = [
    [-5.35, 3.3, "Apple Store", "#0b1530", "#fff", "#cfe0f2", ["#dfe6ee", "#1d2430", "#3b78c8", "#c43a52"]],
    [-1.85, 3.3, "GARMENT HOUSE", "#7c1f3a", "#ffe9c4", "#f0cfae", ["#c4463a", "#2f5fa8", "#e0b040", "#7a3f86"]],
    [1.65, 3.3, "KL MALL", "#0e3c66", "#fff", "#d5e4ea", ["#9fb2ba", "#c9d3d6", "#5d7f90"]],
    [5.3, 3.4, "MOBILE HOUSE", "", "#fff", "#fbe3c0", ["#e04848", "#38a05c", "#2c6fd0", "#f0b030"]],
  ];
  SH.forEach(([x, wd, name, bg, fg, tone, goods], i) => {
    A.add(wd, 2.75, interior(tone, goods, 5 + i), x, 1.42, F - 0.02, 0, 80);
    B.add("satin", box(wd + 0.1, 1.06, 0.34), 0x1a1c20, x, 3.42, F + 0.55);
    A.add(
      wd,
      0.94,
      (g, W, H) => {
        if (bg) g.fillStyle = bg;
        else {
          g.fillStyle = g.createLinearGradient(0, 0, W, 0);
          ["#e8452c", "#f08a24", "#3aa04a", "#2470d0", "#7a3aa8"].forEach((c, j) => g.fillStyle.addColorStop(j / 4, c));
        }
        g.fillRect(0, 0, W, H);
        let x0 = W * 0.5,
          m = W * 0.9;
        if (!i) {
          const q = H * 0.2,
            c = W * 0.13;
          disc(g, c, H * 0.57, q * 1.05, q * 1.15, "#fff");
          disc(g, c + q * 1.2, H * 0.52, q * 0.45, q * 0.45, bg);
          disc(g, c + q * 0.25, H * 0.23, q * 0.18, q * 0.36, "#fff");
          x0 = W * 0.6;
          m = W * 0.7;
        }
        text(g, name, x0, H * 0.54, H * 0.62, fg, m, "800");
      },
      x,
      3.42,
      F + 0.73,
      0,
      110,
    );
    // glass doors in thin frames, standing in front of the shop
    B.frame("metal", wd - 0.16, 2.66, 0.08, 0.14, 0xc6cbce, x, 1.4, F + 0.2);
    for (const q of [-0.25, 0.25]) B.add("metal", box(0.05, 2.66, 0.1), 0xc6cbce, x + q * wd, 1.4, F + 0.2);
    B.add("neon", box(wd, 0.05, 0.05), i % 2 ? 0xffb46a : 0x7ec4ff, x, 2.86, F + 0.62);
  });
  for (const x of [-7.05, -3.6, -0.1, 3.47, 7.1]) B.add("stone", box(0.24, 4.0, 0.9), 0x8f8a84, x, 1.9, F + 0.1);
  B.add("satin", box(W2 * 2, 0.1, 1.4), 0xcfd3d5, 0, 4.0, F + 0.6);
  // strings of festival lights from the roof
  for (let i = 0; i < 7; i++) {
    const x = -6.3 + i * 2.1,
      n = 24 + (i % 3) * 5;
    for (let j = 0; j < n; j++)
      B.add(
        "neon",
        box(0.05, 0.05, 0.05),
        [0x4a7cff, 0xff58b0, 0x8fd0ff][(i + j) % 3],
        x,
        top - 0.4 - j * 0.42,
        F + 1.3,
      );
  }

  T.lamp(-5.3, 3.3, F + 1.6, 0);
  T.lamp(5.3, 3.3, F + 1.6);
  T.solid("_klInit", [], [[-W2 - 0.2, R - 0.2, W2 + 0.2, F + 0.6, 2.6]]);
  return T.done(view, A);
}

// ---------- 3. The gantry before the Narayani bridge ----------
const roadSign = (np, en, arrow) => (g, W, H) => {
  g.fillStyle = "#0b6b45";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#f4f7f4";
  g.lineWidth = H * 0.026;
  g.beginPath();
  g.roundRect(H * 0.045, H * 0.045, W - H * 0.09, H * 0.91, H * 0.08);
  g.stroke();
  const right = arrow ? W * 0.8 : W * 0.95,
    x = (W * 0.05 + right) / 2,
    m = right - W * 0.07;
  text(g, np, x, H * 0.38, H * 0.28, "#fff", m);
  text(g, en, x, H * 0.72, H * 0.17, "#fff", m);
  if (arrow == null) return;
  g.save();
  g.translate(W * 0.88, H * 0.5);
  g.rotate((arrow * Math.PI) / 180);
  g.fillStyle = "#fff";
  g.beginPath();
  for (const [a, b] of [
    [0, -0.34],
    [0.17, -0.1],
    [0.055, -0.13],
    [0.055, 0.32],
    [-0.055, 0.32],
    [-0.055, -0.13],
    [-0.17, -0.1],
  ])
    g.lineTo(a * H, b * H);
  g.fill();
  g.restore();
};

export function narayaniGantry(view, w) {
  const { x: X, z: Z, yaw } = NARAYANI_GANTRY,
    T = new Site(w, X, Z, yaw, Math.max(w.surface(X, Z), w.height(X, Z))),
    B = T.B,
    A = new Boards(0.1, 0.55),
    STEEL = 0xccd1d4,
    PX = 8.1,
    LO = 7.05,
    HI = 8.75,
    D = 0.45,
    bar = (a, b, r) => {
      // a round bar from a to b
      const p = new THREE.Vector3(...a),
        q = new THREE.Vector3(...b),
        d = q.clone().sub(p),
        g = cyl(r, r, d.length(), 7);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      B.add("satin", g, STEEL, ...p.add(q).multiplyScalar(0.5).toArray());
    };
  for (const s of [-1, 1]) {
    const y = T.ground(s * PX, 0),
      base = y + 0.75;
    B.add("matte", box(0.9, 1.5, 1.7), 0xb9b6ae, s * PX, y, 0);
    for (let i = 0; i < 4; i++)
      B.add("satin", box(0.94, 0.15, 1.74), i % 2 ? 0x1b1c1e : 0xe8b41c, s * PX, y + 0.12 + i * 0.15, 0);
    for (const z of [-D, D]) {
      B.add("satin", box(0.4, 0.05, 0.4), 0x9aa0a4, s * PX, base + 0.02, z);
      bar([s * PX, base, z], [s * PX, HI + 0.12, z], 0.115);
    }
    // lacing between the two legs
    for (let i = 0; i < 8; i++) {
      const a = base + 0.2 + (i * (LO - base - 0.2)) / 8,
        b = base + 0.2 + ((i + 1) * (LO - base - 0.2)) / 8,
        q = i % 2 ? D : -D;
      bar([s * PX, a, q], [s * PX, b, -q], 0.04);
      if (i) bar([s * PX, a, -D], [s * PX, a, D], 0.034);
    }
  }
  // box truss: four long bars and the web between them
  for (const y of [LO, HI]) for (const z of [-D, D]) bar([-PX, y, z], [PX, y, z], 0.075);
  const n = 12,
    at = (i) => -PX + (i * PX * 2) / n;
  for (let i = 0; i <= n; i++) {
    for (const z of [-D, D]) {
      if (i && i < n) bar([at(i), LO, z], [at(i), HI, z], 0.036);
      if (i < n) bar([at(i), i % 2 ? HI : LO, z], [at(i + 1), i % 2 ? LO : HI, z], 0.036);
    }
    for (const y of [LO, HI]) {
      bar([at(i), y, -D], [at(i), y, D], 0.036);
      if (i < n) bar([at(i), y, i % 2 ? D : -D], [at(i + 1), y, i % 2 ? -D : D], 0.03);
    }
  }
  // boards: -z is read on the way to the bridge, +z on the way into town
  const WEST = [
      ["नारायणी पुल · गैंडाकोट", "Narayani Bridge · Gaindakot", 0],
      ["बुटवल · पोखरा", "Butwal · Pokhara", 0],
      ["नारायणगढ बजार", "Narayangarh Bazaar", 45],
      ["लेन अनुशासन पालना गरौँ", "Follow lane discipline"],
    ],
    EAST = [
      ["पोखरा बसपार्क", "Pokhara Bus Park", -45],
      ["पुलचोक · भरतपुर", "Pulchowk · Bharatpur", 0],
      ["सौराहा · टाँडी", "Sauraha · Tandi", 0],
      ["नारायणगढमा स्वागत छ", "Welcome to Narayangarh"],
    ];
  for (const [L, s] of [
    [WEST, -1],
    [EAST, 1],
  ])
    L.forEach((t, i) => {
      const x = s * (-5.7 + i * 3.8),
        z = s * (D + 0.24),
        y = 7.93;
      B.add("satin", box(3.5, 1.86, 0.07), 0x8d9498, x, y, z);
      for (const q of [-1.2, 1.2]) B.add("satin", box(0.07, 1.8, 0.16), 0x9aa0a4, x + q, y, z - s * 0.11);
      A.add(3.44, 1.8, roadSign(...t), x, y, z + s * 0.045, s < 0 ? Math.PI : 0, 128);
      // lamp on an arm above each board, turned to its face
      B.add("satin", box(0.05, 0.05, 0.8), 0x9aa0a4, x, 9.0, z + s * 0.3);
      B.add("satin", box(0.62, 0.1, 0.2), 0x4a4e52, x, 9.0, z + s * 0.72, s * 0.5);
      B.add("neon", box(0.54, 0.03, 0.14), 0xffdca4, x, 8.94, z + s * 0.69, s * 0.5);
    });
  for (const s of [-1, 1]) {
    B.add("neon", box(0.16, 0.12, 0.16), 0xff5a3c, s * PX, HI + 0.2, 0);
    T.lamp(s * 4, 8.9, s * 1.5);
  }
  T.solid("_gantryInit", [
    [-PX, -0.45, 0.6],
    [-PX, 0.45, 0.6],
    [PX, -0.45, 0.6],
    [PX, 0.45, 0.6],
  ]);
  return T.done(view, A);
}

// ---------- 4. Ganeshsthan ----------
function pagodaRoof(B, y, r0, r1, h, lift, t = 0.12) {
  // four hollow-curved slopes from the eaves (r0) up to the neck (r1); the corners turn up
  const n = 20,
    m = 8,
    at = (u, v, d = 0) => {
      const r = lerp(r0, r1, v);
      return [u * r, h * (0.5 * v + 0.5 * v * v) + lift * Math.abs(u) ** 6 * (1 - v) ** 2 - d, r];
    },
    sheet = (d, flip) => {
      const P = [],
        U = [],
        I = [];
      for (let j = 0; j <= m; j++)
        for (let i = 0; i <= n; i++) {
          const p = at((i / n) * 2 - 1, j / m, d);
          P.push(...p);
          U.push(p[0] / TILE.tiles[0], ((j / m) * Math.hypot(r0 - r1, h)) / TILE.tiles[1]);
        }
      for (let j = 0; j < m; j++)
        for (let i = 0; i < n; i++) {
          const a = j * (n + 1) + i,
            b = a + 1,
            c = a + n + 1,
            e = c + 1;
          I.push(...(flip ? [a, c, b, b, c, e] : [a, b, c, b, e, c]));
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    },
    up = sheet(0),
    under = sheet(t, 1),
    turn = (ry, [a, b, c]) => [a * Math.cos(ry) + c * Math.sin(ry), y + b, c * Math.cos(ry) - a * Math.sin(ry)];
  for (let s = 0; s < 4; s++) {
    const ry = (s * Math.PI) / 2,
      edge = (q, r, col, k) =>
        B.add(
          k,
          tube(
            Array.from({ length: 13 }, (_, i) => turn(ry, at((i / 12) * 2 - 1, 0, q))),
            r,
            26,
            6,
          ),
          col,
        );
    B.add("tiles", up, 0xa8432c, 0, y, 0, 0, ry);
    B.add("matte", under, 0x4a2a1c, 0, y, 0, 0, ry);
    // eaves: a painted board with a row of points under it
    edge(0.06, 0.085, 0x8e1f1c, "satin");
    edge(0.17, 0.045, 0x5a2c1c, "matte");
    const k = Math.round(r0 * 6);
    for (let i = 0; i < k; i++) {
      const p = turn(ry, at(((i + 0.5) / k) * 2 - 1, 0, 0.23));
      B.add("satin", box(0.13, 0.13, 0.03), 0x9c2622, ...p, 0, ry, Math.PI / 4);
    }
    // ridge along each corner, ending in a gilt tip
    B.add(
      "satin",
      tube(
        [0, 0.12, 0.25, 0.5, 0.75, 1].map((v) => turn(ry, at(1, v, -0.05))),
        0.075,
        18,
        7,
      ),
      0x7a2a1e,
    );
    const [a, b, c] = turn(ry, at(1, 0, 0));
    B.add("gold", ball(0.1, 0.1, 0.1, 10), 0xe2b02c, a, b + 0.05, c);
    B.add("gold", cyl(0.01, 0.06, 0.34, 8), 0xe2b02c, a, b + 0.24, c);
  }
}

const shivaPanel = (g, W, H) => {
  // the painted tile picture over the door
  const q = g.createRadialGradient(W / 2, H * 0.38, 4, W / 2, H * 0.4, H * 0.6);
  q.addColorStop(0, "#f6f0c8");
  q.addColorStop(0.4, "#a9dbe0");
  q.addColorStop(1, "#5fa6b8");
  g.fillStyle = q;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#dfe9ee";
  g.beginPath();
  g.moveTo(0, H * 0.8);
  g.lineTo(W * 0.2, H * 0.56);
  g.lineTo(W * 0.42, H * 0.78);
  g.lineTo(W * 0.78, H * 0.52);
  g.lineTo(W, H * 0.8);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.fill();
  disc(g, W * 0.5, H * 0.9, W * 0.36, H * 0.1, "#c78a3a");
  disc(g, W * 0.5, H * 0.66, W * 0.2, H * 0.2, "#4f8fb8");
  disc(g, W * 0.29, H * 0.68, W * 0.06, H * 0.15, "#4f8fb8");
  disc(g, W * 0.71, H * 0.68, W * 0.06, H * 0.15, "#4f8fb8");
  disc(g, W * 0.5, H * 0.32, W * 0.17, H * 0.14, "#2a2422");
  disc(g, W * 0.5, H * 0.2, W * 0.08, H * 0.06, "#2a2422");
  disc(g, W * 0.5, H * 0.37, W * 0.115, H * 0.11, "#6aa6c8");
  g.strokeStyle = "#e8d23c";
  g.lineWidth = W * 0.02;
  g.beginPath();
  g.arc(W * 0.6, H * 0.21, W * 0.05, 0.6, 3.6);
  g.stroke();
  g.strokeStyle = "#7c5a2c";
  g.beginPath();
  g.moveTo(W * 0.84, H * 0.18);
  g.lineTo(W * 0.84, H * 0.9);
  g.moveTo(W * 0.77, H * 0.16);
  g.quadraticCurveTo(W * 0.84, H * 0.34, W * 0.91, H * 0.16);
  g.stroke();
  g.strokeStyle = "#8a4a24";
  g.lineWidth = W * 0.022;
  g.beginPath();
  g.arc(W * 0.5, H * 0.52, W * 0.14, 0.2, Math.PI - 0.2);
  g.stroke();
};

export function ganeshsthanMandir(view, w) {
  // the door looks west, to the park road
  const T = new Site(w, GANESHSTHAN.x, GANESHSTHAN.z, -1.297),
    B = T.B,
    A = new Boards(0.04, 0.4),
    RED = 0xa82a24,
    BAND = 0x8a1d1b,
    WOOD = 0x4b2a1a,
    H0 = 0.86,
    HW = 1.95;
  B.add("paving", box(9.6, 1.0, 10.4), 0x9d9a92, 0, -0.42, 0.9);
  // three stone steps all round, and a stair at the door
  B.add("stone", box(5.8, 1.0, 5.8), 0x8f8f8c, 0, -0.16, 0);
  B.add("stone", box(5.1, 1.0, 5.1), 0x9b9b97, 0, 0.1, 0);
  B.add("stone", box(4.5, 1.0, 4.5), 0xa5a5a0, 0, H0 - 0.5, 0);
  for (const [y, z] of [
    [0.19, 3.35],
    [0.4, 3.05],
    [0.62, 2.75],
  ])
    B.add("matte", box(1.7, 0.42, 0.62), 0xb4b2ab, 0, y - 0.12, z);

  // sanctum: three plain walls, and a front wall with an arched door cut through it
  const WH = 3.15;
  for (const s of [-1, 1]) B.add("brick", box(0.36, WH, HW * 2), RED, s * (HW - 0.18), H0 + WH / 2, 0);
  B.add("brick", box(HW * 2 - 0.72, WH, 0.36), RED, 0, H0 + WH / 2, -HW + 0.18);
  {
    const q = new THREE.Shape([
        new THREE.Vector2(-HW + 0.36, 0),
        new THREE.Vector2(HW - 0.36, 0),
        new THREE.Vector2(HW - 0.36, WH),
        new THREE.Vector2(-HW + 0.36, WH),
      ]),
      o = new THREE.Path();
    o.moveTo(-0.62, 0.02);
    o.lineTo(-0.62, 1.3);
    o.absarc(0, 1.3, 0.62, Math.PI, 0, true);
    o.lineTo(0.62, 0.02);
    o.closePath();
    q.holes.push(o);
    B.add(
      "brick",
      new THREE.ExtrudeGeometry(q, { depth: 0.36, bevelEnabled: false, curveSegments: 18 }),
      RED,
      0,
      H0,
      HW - 0.36,
    );
  }
  B.add("matte", box(3.1, 0.06, 3.1), 0x6a3a2c, 0, H0 + 0.02, 0);
  B.add("matte", box(3.1, 2.7, 0.06), 0x5c1c18, 0, H0 + 1.4, -0.75);
  // white arch and dark carved jambs
  const zf = HW + 0.05;
  B.add("satin", new THREE.TorusGeometry(0.76, 0.1, 8, 28, Math.PI), 0xeee7d8, 0, H0 + 1.3, zf);
  B.add("matte", new THREE.TorusGeometry(0.6, 0.06, 8, 28, Math.PI), WOOD, 0, H0 + 1.3, zf);
  for (const s of [-1, 1]) {
    B.add("satin", box(0.2, 1.3, 0.2), 0xeee7d8, s * 0.76, H0 + 0.65, zf);
    B.add("matte", box(0.12, 1.3, 0.16), WOOD, s * 0.6, H0 + 0.65, zf);
    B.add("satin", box(0.3, 0.12, 0.26), 0xeee7d8, s * 0.76, H0 + 1.3, zf);
    B.add("satin", box(0.3, 0.14, 0.28), 0xeee7d8, s * 0.76, H0 + 0.07, zf);
    // folded wooden door leaves inside
    B.add("matte", box(0.05, 1.8, 0.56), 0x6b3a20, s * 0.56, H0 + 0.95, HW - 0.62, 0, s * 0.12);
  }
  // mouldings round the walls
  for (const [y, h, e, c] of [
    [H0 + 0.12, 0.24, 0.14, BAND],
    [H0 + 2.08, 0.1, 0.12, BAND],
    [H0 + 2.2, 0.07, 0.2, 0xc04a38],
    [H0 + WH - 0.1, 0.2, 0.24, BAND],
  ])
    for (const s of [-1, 1]) {
      B.add("satin", box(e, h, HW * 2 + e), c, s * HW, y, 0);
      B.add("satin", box(HW * 2 - e, h, e), c, 0, y, -HW);
      if (y > H0 + 2.1) B.add("satin", box(HW * 2 - e, h, e), c, 0, y, HW);
      else B.add("satin", box(HW - 0.94, h, e), c, s * (HW / 2 + 0.43), y, HW);
    }
  // framed picture over the arch
  B.frame("satin", 0.72, 0.62, 0.07, 0.12, 0xf3efe4, 0, H0 + 2.64, HW + 0.07);
  B.add("matte", box(0.76, 0.66, 0.08), 0xd8d2c4, 0, H0 + 2.64, HW + 0.03);
  A.add(0.72, 0.62, shivaPanel, 0, H0 + 2.64, HW + 0.085, 0, 360);
  // small blind windows on the other walls
  for (const ry of [Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const s = Math.sin(ry) * (HW + 0.03),
      c = Math.cos(ry) * (HW + 0.03);
    B.add("matte", box(0.86, 0.98, 0.1), 0x2a1710, s, H0 + 1.15, c, 0, ry);
    B.frame("matte", 0.86, 0.98, 0.11, 0.2, WOOD, s, H0 + 1.15, c, ry);
    for (const q of [-0.2, 0, 0.2])
      B.add("matte", box(0.05, 0.98, 0.14), 0x6b3f26, s + Math.cos(ry) * q, H0 + 1.15, c - Math.sin(ry) * q, 0, ry);
  }

  // Ganesha on his seat
  const gy = H0 + 0.04,
    I = (k, g, c, x, y, z, rx = 0, rz = 0) => B.add(k, g, c, x, gy + y, z - 0.2, rx, 0, rz),
    SKINC = 0xe0783a;
  I("stone", box(1.0, 0.42, 0.8), 0xd8d4ca, 0, 0.21, 0);
  I("satin", ball(0.36, 0.1, 0.28), 0xb3202c, 0, 0.47, 0.02);
  I("satin", ball(0.27, 0.29, 0.24), SKINC, 0, 0.76, 0);
  for (const s of [-1, 1]) {
    I("satin", ball(0.24, 0.1, 0.13), 0xe4b428, s * 0.18, 0.55, 0.14, 0, s * 0.2);
    I("satin", ball(0.075, 0.2, 0.08), SKINC, s * 0.29, 0.83, 0.05, 0, s * 0.5);
    I("satin", ball(0.15, 0.17, 0.035), SKINC, s * 0.25, 1.17, -0.02, 0, s * 0.2);
    I("gloss", ball(0.02, 0.02, 0.02, 8), 0x120c08, s * 0.075, 1.2, 0.155);
    I("satin", cyl(0.008, 0.022, 0.13, 7), 0xf4ecd8, s * 0.1, 1.05, 0.17, 1.2);
  }
  I("satin", ball(0.18, 0.19, 0.17), SKINC, 0, 1.16, 0.02);
  I(
    "satin",
    tube(
      [
        [0, 1.13, 0.15],
        [0, 0.98, 0.25],
        [0.02, 0.8, 0.27],
        [0.1, 0.72, 0.28],
        [0.14, 0.78, 0.29],
      ],
      0.052,
      18,
      9,
    ),
    SKINC,
    0,
    0,
    0,
  );
  I("gold", cyl(0.05, 0.17, 0.2, 14), 0xe6b428, 0, 1.4, 0);
  I("gold", ball(0.045, 0.06, 0.045, 10), 0xe6b428, 0, 1.53, 0);
  I("satin", new THREE.TorusGeometry(0.2, 0.035, 7, 22), 0xf2a21c, 0, 0.92, 0.12, -0.5);
  B.add("lamp", ball(0.05, 0.08, 0.05, 8), 0xffc060, 0.42, H0 + 0.35, 0.62);
  B.add("gold", cyl(0.07, 0.04, 0.2, 10), 0xc8922a, 0.42, H0 + 0.16, 0.62);

  // brass bells: a row in the arch, and the large one on its posts beside the stair
  const bell = (x, y, z, s) => {
    B.add("gold", cyl(0.06 * s, 0.13 * s, 0.17 * s, 14), 0xd9a63a, x, y - 0.2 * s, z);
    B.add("gold", ball(0.062 * s, 0.05 * s, 0.062 * s, 12), 0xd9a63a, x, y - 0.115 * s, z);
    B.add("gold", cyl(0.14 * s, 0.14 * s, 0.025 * s, 14), 0xb98526, x, y - 0.29 * s, z);
    B.add("gold", ball(0.03 * s, 0.04 * s, 0.03 * s, 8), 0x8a6420, x, y - 0.33 * s, z);
    B.add("metal", cyl(0.008, 0.008, 0.09 * s, 5), 0x4a4038, x, y - 0.03 * s, z);
  };
  B.add("metal", box(1.5, 0.035, 0.035), 0x6a5030, 0, H0 + 1.98, HW + 0.42);
  for (const s of [-1, 1]) B.add("metal", box(0.035, 0.035, 0.42), 0x6a5030, s * 0.74, H0 + 1.98, HW + 0.22);
  for (const x of [-0.55, -0.2, 0.2, 0.55]) bell(x, H0 + 1.97, HW + 0.42, 0.85);
  for (const x of [1.5, 2.3]) B.add("matte", box(0.13, 2.0, 0.13), WOOD, x, 1.0, 3.75);
  B.add("matte", box(1.14, 0.14, 0.18), WOOD, 1.9, 2.06, 3.75);
  bell(1.9, 2.0, 3.75, 2.2);

  // lower roof on carved struts, neck, upper roof on its struts, and the gajur
  const strut = (r, y0, len, tilt, spots) => {
    for (let s = 0; s < 4; s++)
      for (const u of spots) {
        const ry = (s * Math.PI) / 2,
          z = r + (Math.sin(tilt) * len) / 2,
          y = y0 + (Math.cos(tilt) * len) / 2,
          put = (g, c, a, b, k) => {
            const zz = z + Math.sin(tilt) * b,
              yy = y + Math.cos(tilt) * b;
            B.add(k, g, c, u * Math.cos(ry) + zz * Math.sin(ry), yy, zz * Math.cos(ry) - u * Math.sin(ry), tilt, ry);
          };
        put(box(0.15, len, 0.11), WOOD, 0, 0, "matte");
        put(ball(0.11, 0.2, 0.1, 9), 0x6e4024, 0, -len * 0.05, "matte");
        put(ball(0.07, 0.08, 0.09, 8), 0x7c4a2a, 0, len * 0.2, "matte");
        put(box(0.2, 0.06, 0.16), 0x8a3a22, 0, -len * 0.34, "matte");
      }
  };
  const E1 = H0 + WH - 0.12;
  strut(HW + 0.1, E1 - 0.95, 1.36, 0.92, [-1.72, -0.72, 0.72, 1.72]);
  pagodaRoof(B, E1, 3.35, 1.12, 1.35, 0.32);
  const N0 = E1 + 1.2;
  B.add("satin", box(2.6, 0.2, 2.6), BAND, 0, N0 + 0.12, 0);
  B.add("satin", box(2.36, 0.14, 2.36), 0xc04a38, 0, N0 + 0.28, 0);
  B.add("brick", box(2.1, 1.1, 2.1), RED, 0, N0 + 0.7, 0);
  for (let s = 0; s < 4; s++) {
    const ry = (s * Math.PI) / 2;
    B.add("matte", box(0.9, 0.42, 0.1), 0x2a1710, Math.sin(ry) * 1.07, N0 + 0.62, Math.cos(ry) * 1.07, 0, ry);
    B.frame("matte", 0.9, 0.42, 0.08, 0.16, WOOD, Math.sin(ry) * 1.07, N0 + 0.62, Math.cos(ry) * 1.07, ry);
  }
  strut(1.08, N0 + 0.42, 0.92, 0.9, [-0.86, 0.86]);
  const E2 = N0 + 1.02;
  pagodaRoof(B, E2, 1.95, 0.16, 1.15, 0.26);
  const P = E2 + 1.1;
  for (const [a, b, h, y] of [
    [0.2, 0.3, 0.14, 0.05],
    [0.12, 0.2, 0.1, 0.17],
    [0.02, 0.07, 0.42, 0.72],
  ])
    B.add("gold", cyl(a, b, h, 18), 0xecb92e, 0, P + y, 0);
  B.add("gold", ball(0.2, 0.17, 0.2, 18), 0xecb92e, 0, P + 0.33, 0);
  B.add("gold", ball(0.1, 0.09, 0.1, 14), 0xecb92e, 0, P + 0.53, 0);
  B.add("gold", ball(0.045, 0.07, 0.045, 10), 0xf6cf4a, 0, P + 0.95, 0);

  // two park benches: wavy red backs on green legs
  for (const s of [-1, 1]) {
    const x = s * 3.4,
      z = 5.1,
      y = Math.max(0.08, T.ground(x, z)),
      ry = -s * 0.25,
      put = (g, c, a, b, d, rx = 0) =>
        B.add(
          "satin",
          g,
          c,
          x + a * Math.cos(ry) + d * Math.sin(ry),
          y + b,
          z - a * Math.sin(ry) + d * Math.cos(ry),
          rx,
          ry,
        );
    for (const q of [-0.2, 0, 0.2]) put(box(1.9, 0.05, 0.16), 0xc2241f, 0, 0.46, q);
    for (const [b, h] of [
      [0.66, 0.13],
      [0.84, 0.13],
    ])
      put(box(1.9, h, 0.05), 0xc2241f, 0, b, 0.32 + (b - 0.6) * 0.25, 0.2);
    for (let i = 0; i < 4; i++) put(ball(0.25, 0.1, 0.03, 12), 0xc2241f, -0.72 + i * 0.48, 0.93, 0.39, 0.2);
    for (const q of [-0.78, 0.78]) {
      put(box(0.08, 0.46, 0.08), 0x1f7a3c, q, 0.23, -0.2);
      put(box(0.08, 0.98, 0.08), 0x1f7a3c, q, 0.49, 0.38);
      put(box(0.07, 0.06, 0.6), 0x1f7a3c, q, 0.4, 0.08);
      put(box(0.07, 0.05, 0.56), 0x1f7a3c, q, 0.68, 0.08);
    }
  }
  T.lamp(0, H0 + 1.7, 2.6);
  B.add("lamp", ball(0.08, 0.08, 0.08, 8), 0xffd9a0, 0, H0 + 1.88, HW + 0.2);
  T.solid(
    "_ganeshInit",
    [
      [-3.4, 5.1, 0.6],
      [3.4, 5.1, 0.6],
      [1.9, 3.75, 0.5],
    ],
    [[-2.6, -2.6, 2.6, 2.6, 1.3]],
  );
  return T.done(view, A);
}

// ---------- 5. Bharatpur Hospital ----------
const cross = (g, x, y, r) => {
  disc(g, x, y, r, r, "#fff");
  g.fillStyle = "#d3202b";
  g.fillRect(x - r * 0.2, y - r * 0.64, r * 0.4, r * 1.28);
  g.fillRect(x - r * 0.64, y - r * 0.2, r * 1.28, r * 0.4);
};

export function bharatpurHospitalGate(view, w) {
  // the wall runs along the verge, clear of the road; the gate stands in the gap between the two blocks
  const T = new Site(w, BHARATPUR_HOSP.x, BHARATPUR_HOSP.z, -0.18),
    B = T.B,
    A = new Boards(0.1, 0.85),
    WZ = 2.55,
    GX = 10,
    OPEN = 6.5,
    CREAM = 0xe9dfb8,
    CORAL = 0xd9765a,
    BLUE = 0x174f9c;
  // compound wall: panels between piers, each following the ground
  const run = (a, b) => {
    const n = Math.max(1, Math.round((b - a) / 3.2));
    for (let i = 0; i < n; i++) {
      const l = (b - a) / n,
        x = a + (i + 0.5) * l,
        y = T.ground(x, WZ);
      B.add("wall", box(l, 2.4, 0.2), CREAM, x, y + 0.75, WZ);
      B.add("matte", box(l, 0.09, 0.34), 0xb9b093, x, y + 1.99, WZ);
      B.add("matte", box(l, 0.34, 0.26), 0x8f8a76, x, y + 0.05, WZ);
    }
    for (let i = 0; i <= n; i++) {
      const x = a + ((b - a) * i) / n,
        y = T.ground(x, WZ);
      B.add("wall", box(0.34, 2.6, 0.34), 0xe2d5a8, x, y + 0.85, WZ);
      B.add("matte", box(0.44, 0.1, 0.44), 0xb9b093, x, y + 2.18, WZ);
    }
  };
  const L = GX - OPEN / 2 - 0.45,
    R = GX + OPEN / 2 + 0.45;
  run(-23, L - 0.62);
  run(R + 0.62, 15.3);
  // painted panels on the wall
  A.add(2.7, 0.9, plain("#1d59a8", "#fff", "आकस्मिक सेवा २४ घण्टा", "EMERGENCY 24 HOURS"), 1.6, 1.25, WZ + 0.115, 0, 110);
  A.add(2.7, 0.9, plain("#f2efe2", "#b3202c", "हर्न निषेध", "SILENCE · HOSPITAL ZONE"), -4.8, 1.25, WZ + 0.115, 0, 110);

  // drive
  B.add("paving", box(OPEN + 0.2, 0.7, 7), 0xa9a69e, GX, -0.29, -0.2);
  // pillars: coral shafts between cream bands, on a dark base, with a stepped head
  for (const x of [L, R]) {
    B.add("satin", box(1.06, 0.8, 1.06), 0x6d3a30, x, 0.2, WZ);
    B.add("matte", box(0.9, 5.1, 0.9), CORAL, x, 2.75, WZ);
    for (const y of [1.15, 2.35, 3.55]) B.add("matte", box(0.98, 0.16, 0.98), 0xf2e8cc, x, y, WZ);
    for (const s of [-1, 1]) B.add("matte", box(0.34, 0.78, 0.98), 0xf2e8cc, x, 1.75 + (s + 1) * 0.6, WZ);
    B.add("matte", box(1.08, 0.18, 1.08), 0xf2e8cc, x, 6.02 - 0.62, WZ);
    B.add("matte", box(1.24, 0.14, 1.24), CORAL, x, 5.55, WZ);
  }
  // signboard across the pillars
  const SY = 6.4,
    SW = R - L + 1.5;
  B.add("satin", box(SW, 1.56, 0.34), 0xe9edf0, GX, SY, WZ);
  B.add("satin", box(SW + 0.3, 0.14, 0.62), BLUE, GX, SY + 0.85, WZ);
  B.add("satin", box(SW + 0.1, 0.12, 0.48), BLUE, GX, SY - 0.82, WZ);
  for (const s of [-1, 1])
    A.add(
      SW - 0.12,
      1.46,
      (g, W, H) => {
        g.fillStyle = "#f8fafb";
        g.fillRect(0, 0, W, H);
        g.fillStyle = "#1552a6";
        g.fillRect(0, 0, W, H * 0.69);
        cross(g, W * 0.072, H * 0.345, H * 0.27);
        cross(g, W * 0.928, H * 0.345, H * 0.27);
        text(g, "भरतपुर अस्पताल · BHARATPUR HOSPITAL", W * 0.5, H * 0.36, H * 0.46, "#fff", W * 0.79);
        text(g, "संघीय अस्पताल · चितवन", W * 0.5, H * 0.86, H * 0.24, "#c3202b", W * 0.7);
      },
      GX,
      SY,
      WZ + s * 0.18,
      s < 0 ? Math.PI : 0,
      110,
    );
  // steel gate leaves, folded back into the yard
  for (const s of [-1, 1]) {
    const x = GX + s * (OPEN / 2 - 0.08),
      z = WZ - 1.75;
    for (const y of [0.25, 1.15, 2.05]) B.add("satin", box(0.06, 0.07, 2.5), BLUE, x, y, z);
    for (let i = 0; i <= 12; i++)
      B.add("satin", box(0.035, i % 12 ? 1.86 : 2.0, 0.035), BLUE, x, 1.15, z - 1.23 + i * 0.205);
    B.add("satin", box(0.04, 0.5, 2.4), 0x2a69b8, x, 0.52, z);
    B.add("satin", box(0.05, 0.42, 0.12), 0xd3202b, x, 1.6, z);
    B.add("satin", box(0.06, 0.12, 0.42), 0xd3202b, x, 1.6, z);
  }

  // guard room beside the gate
  const gx = 5.15,
    gz = 1.2,
    gy = T.ground(gx, gz);
  B.add("matte", box(1.8, 2.9, 2.1), 0xf0e6c6, gx, gy + 1.25, gz);
  B.add("matte", box(1.86, 0.7, 2.16), CORAL, gx, gy + 0.2, gz);
  B.add("satin", box(2.2, 0.14, 2.5), BLUE, gx, gy + 2.76, gz);
  B.add("room", box(0.1, 0.9, 1.0), 0x2c4450, gx + 0.9, gy + 1.55, gz - 0.35);
  B.frame("satin", 1.0, 0.9, 0.07, 0.16, 0xf6f3ea, gx + 0.9, gy + 1.55, gz - 0.35, Math.PI / 2);
  B.add("room", box(0.9, 0.36, 0.1), 0x2c4450, gx, gy + 2.33, gz + 1.05);
  B.frame("satin", 0.9, 0.36, 0.06, 0.16, 0xf6f3ea, gx, gy + 2.33, gz + 1.05);
  A.add(0.95, 0.24, plain("#1552a6", "#fff", "सुरक्षा गार्ड"), gx + 0.96, gy + 2.24, gz - 0.35, Math.PI / 2, 160);

  for (const x of [L, R]) {
    B.add("satin", cyl(0.07, 0.1, 0.12, 10), 0x3a3d42, x, 7.32, WZ);
    B.add("lamp", ball(0.17, 0.17, 0.17, 12), 0xfff0d0, x, 7.5, WZ);
  }
  for (const x of [GX - 2.2, GX + 2.2]) {
    B.add("satin", box(0.36, 0.1, 0.3), 0x3a3d42, x, SY - 0.93, WZ + 0.1);
    B.add("lamp", box(0.28, 0.03, 0.22), 0xfff0d0, x, SY - 0.99, WZ + 0.1);
    T.lamp(x, SY - 1.05, WZ + 0.1);
  }
  const posts = [
    [L, WZ, 0.55],
    [R, WZ, 0.55],
    [gx, gz - 0.2, 1.05],
    [gx, gz + 0.3, 1.05],
    [15, WZ, 0.2],
  ];
  for (let x = -23; x < L - 0.5; x += 0.55) posts.push([x, WZ, 0.3]);
  T.solid("_hospInit", posts);
  return T.done(view, A);
}
