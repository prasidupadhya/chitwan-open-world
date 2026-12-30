// Paint, glass, cabins, number plates and the openings behind the windows.

import * as THREE from "three";
import { dry } from "../render/dampSurfaces.js";
import { VEH } from "./vehicleData.js";
import { FLOOR } from "./wheels.js";

export const glass = new THREE.MeshStandardMaterial({ color: 0x11181c, roughness: 0.08, metalness: 0.55 }),
  black = new THREE.MeshLambertMaterial({ color: 0x17181a }),
  chrome = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.22, metalness: 0.9 }),
  headM = new THREE.MeshBasicMaterial({ color: 0xfff6dc }),
  tailM = new THREE.MeshBasicMaterial({ color: 0xb01212 });

// Paint is two layers: colour, and clear lacquer over it. The controller (render/graphicsController.js) sets the lacquer: rain makes it smooth
const lacquer = { clearcoat: 0.35, clearcoatRoughness: 0.18 },
  light = { envMap: null, envMapIntensity: 1 },
  coats = new Set(),
  shiny = new Set([glass, chrome]);
export const setLacquer = (strength, wetness) => {
  const rough = 0.18 - 0.13 * wetness,
    coat = Math.min(1, strength * (1 + 0.25 * wetness));
  if (Math.abs(rough - lacquer.clearcoatRoughness) + Math.abs(coat - lacquer.clearcoat) < 0.01) return;
  lacquer.clearcoat = coat;
  lacquer.clearcoatRoughness = rough;
  for (const m of coats) Object.assign(m, lacquer);
};
/** Gives the painted materials back to the graphics chip. */
export const stripPaint = () => coats.forEach((m) => m.dispose());
/** Low has no light from the sky picture on everything, only on what is shiny: paint, glass and chrome. */
export const shine = (envMap, envMapIntensity) => {
  const first = !light.envMap;
  Object.assign(light, { envMap, envMapIntensity });
  for (const m of shiny) {
    Object.assign(m, light);
    if (first) m.needsUpdate = true;
  }
};

export const canvasM = new THREE.MeshStandardMaterial({ color: 0xb9ab86, roughness: 0.9, side: THREE.DoubleSide }),
  matM = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.95 }),
  woodM = new THREE.MeshStandardMaterial({ color: 0x9a7448, roughness: 0.75 }),
  amberM = new THREE.MeshBasicMaterial({ color: 0xd9861c }),
  aos = new Map(),
  ao = (m) => {
    if (!m.isMeshStandardMaterial && !m.isMeshLambertMaterial) return m;
    if (!aos.has(m)) {
      const q = m.clone();
      q.vertexColors = true;
      q.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace(
          "#include <shadowmap_vertex>",
          THREE.ShaderChunk.shadowmap_vertex.replaceAll(".shadowNormalBias", ".shadowNormalBias * 3."),
        );
      };
      q.customProgramCacheKey = () => "body";
      /* curved panels: no saw-tooth shadows at sunset */ aos.set(m, q);
      if (coats.has(m)) coats.add(q);
      if (shiny.has(m)) shiny.add(q);
    }
    return aos.get(m);
  };

export const paints = new Map(),
  paint = (c) => {
    if (!paints.has(c)) {
      const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.34, metalness: 0.22, ...lacquer, ...light });
      paints.set(c, m);
      coats.add(m);
      shiny.add(m);
    }
    return paints.get(c);
  };

export const rubber = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.92 }),
  trimM = new THREE.MeshStandardMaterial({ color: 0x232629, roughness: 0.7 }),
  seatM = new THREE.MeshStandardMaterial({ color: 0x1b1a1c, roughness: 0.65 }),
  whiteM = new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.4 }),
  plateM = new THREE.MeshStandardMaterial({ color: 0xb3161c, roughness: 0.45 }); // red plate: private vehicle in Nepal

// the inside of a car, seen through tinted windows: tub, dashboard, wheel, seats
export const cabM = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.9, side: THREE.DoubleSide }),
  tintM = new THREE.MeshStandardMaterial({
    color: 0x0a1114,
    roughness: 0.05,
    metalness: 0.35,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  }),
  cabs = new Map();

shiny.add(dry(tintM));
tintM.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float aB; varying float vB;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvB=aB;");
  s.fragmentShader = s.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying float vB;")
    .replace(
      "#include <opaque_fragment>",
      "{ float q=smoothstep(.05,.064,vB); vec3 V=normalize(vViewPosition); float F=pow(1.-abs(dot(normal,V)),4.); diffuseColor.a=mix(1.,clamp(.5+.4*F,0.,1.),q); outgoingLight=mix(vec3(.004),outgoingLight,q); }\n#include <opaque_fragment>",
    );
};

tintM.customProgramCacheKey = () => "tint";

// the painted shell runs on underneath the windows: take out every piece that has glass right in front of it
// The result never changes, so it is stored in f/cut.bin (scripts/vehicles/window-openings.js): which edges were halved, and the triangles that stay. Without a matching entry it is worked out here.
let CUT = null;

export const cutLog = {};

export const loadCuts = (b) => {
  if (!b) return;
  const n = new DataView(b).getUint32(0, true);
  CUT = { h: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, at: 4 + n };
};

const opened = new Map();

export function opening(k, part, g, gl) {
  const key = (k === "police" ? "suv" : k) + part;
  if (opened.has(key)) return opened.get(key);
  const e_ = CUT?.h[key];
  if (e_ && e_[0] === g.attributes.position.count && e_[1] === g.index.count) {
    const [nv, , at, nm, ni] = e_,
      H = new Uint16Array(CUT.b, CUT.at + at, nm * 2),
      h = new THREE.BufferGeometry();
    for (const n in g.attributes) {
      const t = g.attributes[n],
        z = t.itemSize,
        r = new t.array.constructor((nv + nm) * z);
      r.set(t.array);
      for (let i = 0; i < nm; i++) {
        const a = H[i * 2] * z,
          b = H[i * 2 + 1] * z,
          q = (nv + i) * z;
        for (let c = 0; c < z; c++) r[q + c] = (r[a + c] + r[b + c]) / 2;
      }
      h.setAttribute(n, new THREE.BufferAttribute(r, z, t.normalized));
    }
    h.setIndex(new THREE.BufferAttribute(new Uint16Array(CUT.b, CUT.at + at + nm * 4, ni), 1));
    opened.set(key, h);
    return h;
  }
  const P = g.attributes.position,
    G = gl.attributes.position,
    I = g.index,
    J = gl.index,
    C = 0.12,
    cell = new Map(),
    id = (y, z) => Math.floor(y / C) * 1000 + Math.floor(z / C),
    T = [];
  for (let i = 0; i < J.count; i += 3) {
    const v = [0, 1, 2].map((j) => {
      const q = J.getX(i + j);
      return [G.getX(q), G.getY(q), G.getZ(q)];
    });
    const n = T.push(v) - 1,
      lo = (a) => Math.min(v[0][a], v[1][a], v[2][a]) - 0.02,
      hi = (a) => Math.max(v[0][a], v[1][a], v[2][a]) + 0.02;
    for (let y = Math.floor(lo(1) / C); y <= Math.floor(hi(1) / C); y++)
      for (let z = Math.floor(lo(2) / C); z <= Math.floor(hi(2) / C); z++) {
        const c = y * 1000 + z;
        (cell.get(c) || cell.set(c, []).get(c)).push(n);
      }
  }
  const A = new THREE.Vector3(),
    B = new THREE.Vector3(),
    D = new THREE.Vector3(),
    N = new THREE.Vector3(),
    ray = new THREE.Ray(),
    hit = new THREE.Vector3(),
    tri = T.map((v) => v.map((q) => new THREE.Vector3(...q))),
    covered = (p, n) => {
      ray.origin.copy(p).addScaledVector(n, -0.05);
      ray.direction.copy(n);
      for (const t of cell.get(id(p.y, p.z)) || [])
        if (ray.intersectTriangle(tri[t][0], tri[t][1], tri[t][2], false, hit) && hit.distanceTo(ray.origin) < 0.13)
          return true;
      return false;
    },
    out = [],
    c = new THREE.Vector3(),
    e = new THREE.Vector3();
  const names = Object.keys(g.attributes),
    src = names.map((n) => g.attributes[n]),
    add = names.map(() => []);
  let nv = P.count;
  const get = (n, i) => {
      const t = src[n],
        z = t.itemSize;
      if (i < P.count) {
        const r = [];
        for (let c = 0; c < z; c++) r.push(t.getComponent(i, c));
        return r;
      }
      return add[n].slice((i - P.count) * z, (i - P.count + 1) * z);
    },
    mids = new Map(),
    mid = (a, b) => {
      const q = a < b ? a + "_" + b : b + "_" + a;
      let m = mids.get(q);
      if (m === undefined) {
        names.forEach((_, n) => {
          const u = get(n, a),
            v = get(n, b);
          u.forEach((x, c) => add[n].push((x + v[c]) / 2));
        });
        mids.set(q, (m = nv++));
      }
      return m;
    },
    ip = names.indexOf("position"),
    at = (v, i) => v.set(...get(ip, i));
  const cut = (a, b, d, deep) => {
    at(A, a);
    at(B, b);
    at(D, d);
    N.crossVectors(e.copy(B).sub(A), c.copy(D).sub(A)).normalize();
    c.copy(A).add(B).add(D).divideScalar(3);
    const mc = cell.has(id(c.y, c.z)) && covered(c, N);
    let n = 0;
    for (const q of [A, B, D]) if (cell.has(id(q.y, q.z)) && covered(e.copy(q).lerp(c, 0.03), N)) n++;
    if (n === 3 && mc) return;
    if (!n && !mc && deep) return void out.push(a, b, d);
    if (
      deep < 3 &&
      (n ||
        mc ||
        (Math.max(A.distanceTo(B), B.distanceTo(D), D.distanceTo(A)) > 0.22 &&
          [c.copy(A).lerp(B, 0.5), e.copy(B).lerp(D, 0.5), new THREE.Vector3().copy(D).lerp(A, 0.5)].some(
            (q) => cell.has(id(q.y, q.z)) && covered(q, N),
          )))
    ) {
      const x = mid(a, b),
        y = mid(b, d),
        z = mid(d, a);
      cut(a, x, z, deep + 1);
      cut(x, b, y, deep + 1);
      cut(z, y, d, deep + 1);
      cut(x, y, z, deep + 1);
      return;
    }
    if (!(mc && n > 1)) out.push(a, b, d);
  };
  for (let i = 0; i < I.count; i += 3) cut(I.getX(i), I.getX(i + 1), I.getX(i + 2), 0);
  cutLog[key] = { n: P.count, i: I.count, mids: [...mids.keys()].map((q) => q.split("_").map(Number)).flat(), out };
  if (nv > P.count) {
    const h = new THREE.BufferGeometry();
    names.forEach((n, k) => {
      const t = src[k],
        z = t.itemSize,
        r = new Float32Array(nv * z);
      for (let i = 0; i < P.count; i++) for (let c = 0; c < z; c++) r[i * z + c] = t.getComponent(i, c);
      r.set(add[k], P.count * z);
      h.setAttribute(n, new THREE.BufferAttribute(r, z));
    });
    h.setIndex(out);
    opened.set(key, h);
    return h;
  }
  const h = g.clone();
  h.setIndex(out);
  opened.set(key, h);
  return h;
}

export function cabin(k, s, gl, o) {
  if (!cabs.has(k)) {
    gl.computeBoundingBox();
    const B = gl.boundingBox,
      y0 = FLOOR[k] - 0.03,
      y1 = B.min.y + 0.05,
      z0 = B.min.z + 0.12,
      z1 = B.max.z - 0.1,
      X = s.W / 2 - 0.13,
      [sx, , sz] = s.seat,
      L = [];
    const quad = (a, b, c, d) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
      g.computeVertexNormals();
      return g;
    };
    const tub = [
      quad([-X, y0, z0], [X, y0, z0], [X, y0, z1], [-X, y0, z1]),
      quad([-X, y0, z0], [-X, y0, z1], [-X, y1, z1], [-X, y1, z0]),
      quad([X, y0, z0], [X, y1, z0], [X, y1, z1], [X, y0, z1]),
      quad([-X, y0, z0], [-X, y1, z0], [X, y1, z0], [X, y0, z0]),
      quad([-X, y0, z1], [X, y0, z1], [X, y1, z1], [-X, y1, z1]),
    ];
    const hy = 0.95 + s.seat[1],
      bx = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z).toNonIndexed(),
      seat = (x, z, w) => {
        L.push(
          bx(w, 0.16, 0.48, x, hy - 0.19, z + 0.08, -0.08),
          bx(w * 0.94, 0.56, 0.13, x, hy + 0.16, z - 0.27, -0.16),
          bx(w * 0.5, 0.15, 0.08, x, hy + 0.53, z - 0.33, -0.12),
        );
      };
    seat(sx, sz, 0.48);
    seat(-sx, sz, 0.48);
    for (let z = sz - 0.95; z > z0 + 0.3; z -= 0.85) seat(0, z, X * 1.7);
    tub.push(bx(X * 1.96, 0.2, 0.34, 0, y1 - 0.06, Math.min(z1 - 0.1, sz + 0.74), 0.12));
    const join = (Q) => {
        Q = Q.map((g) => (g.index ? g.toNonIndexed() : g));
        const n = Q.reduce((a, g) => a + g.attributes.position.count, 0),
          P = new Float32Array(n * 3),
          N = new Float32Array(n * 3);
        let i = 0;
        for (const g of Q) {
          P.set(g.attributes.position.array, i);
          N.set(g.attributes.normal.array, i);
          i += g.attributes.position.array.length;
        }
        const G = new THREE.BufferGeometry();
        G.setAttribute("position", new THREE.BufferAttribute(P, 3));
        G.setAttribute("normal", new THREE.BufferAttribute(N, 3));
        return G;
      },
      st = join([
        new THREE.TorusGeometry(0.18, 0.015, 7, 26),
        new THREE.BoxGeometry(0.34, 0.03, 0.02),
        new THREE.CylinderGeometry(0.022, 0.022, 0.3, 8).rotateX(Math.PI / 2).translate(0, 0, 0.15),
      ])
        .rotateX(0.42)
        .translate(sx, 1.24 + s.seat[1], sz + 0.45);
    cabs.set(k, [join(tub), join(L), st]);
  }
  const [a, b, c] = cabs.get(k);
  for (const [g, m] of [
    [a, cabM],
    [b, seatM],
    [c, trimM],
  ]) {
    const q = new THREE.Mesh(g, m);
    q.userData.lo = null;
    o.add(q);
  }
}

export const profCache = new Map();

export function prof(key, pts, w, bev = 0.05) {
  if (!profCache.has(key)) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))),
      g = new THREE.ExtrudeGeometry(s, {
        depth: w - bev * 2,
        bevelEnabled: true,
        bevelSize: bev,
        bevelThickness: bev,
        bevelSegments: 2,
        steps: 1,
      });
    g.translate(0, 0, -w / 2 + bev);
    g.rotateY(-Math.PI / 2);
    profCache.set(key, g);
  }
  return profCache.get(key);
}

export const CARC = [0xd8dadb, 0xb5202a, 0x1f4e8c, 0xf2f2ee, 0x2b2d31, 0x8a8f94, 0x7a1f2b, 0xc98d1d];

export const JM = {
  wood: 0xa07c55,
  wood2: 0x8a6a48,
  pile: 0x5d4836,
  black: 0x17181a,
  chrome: 0xb8bcc0,
  white: 0xe6dfcd,
  paint: 0xe8551c,
};

const plates = new Map(); // "ना" is the old Narayani zone, which Chitwan belongs to: white on red for private vehicles, white on black for public ones

export function plateOf(k, seed) {
  const pub = k === "bus" || k === "micro" || k === "truck" || k === "safari",
    n = (seed | 0) % 6,
    id = (pub ? "p" : "v") + n + (VEH[k].two ? 2 : 4);
  let mt = plates.get(id);
  if (mt) return mt;
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = VEH[k].two ? 150 : 84;
  const q = c.getContext("2d"),
    D = (v) => String(v).replace(/\d/g, (d) => "०१२३४५६७८९"[d]),
    H = c.height,
    num = 1000 + ((n * 7919 + k.length * 613) % 8990),
    lot = 1 + ((n * 5 + k.length) % 38);
  q.fillStyle = pub ? "#111" : "#b3161c";
  q.fillRect(0, 0, 192, H);
  q.strokeStyle = "#f4f1ea";
  q.lineWidth = 4;
  q.strokeRect(5, 5, 182, H - 10);
  q.fillStyle = "#fff";
  q.textAlign = "center";
  q.textBaseline = "middle";
  const t = `ना ${D(lot)} ${pub ? "ख" : VEH[k].two ? "प" : "च"}`;
  if (VEH[k].two) {
    q.font = "700 46px Mukta,sans-serif";
    q.fillText(t, 96, H * 0.32, 170);
    q.font = "700 60px Mukta,sans-serif";
    q.fillText(D(num), 96, H * 0.71, 170);
  } else {
    q.font = "700 44px Mukta,sans-serif";
    q.fillText(t + " " + D(num), 96, H * 0.54, 172);
  }
  const x = new THREE.CanvasTexture(c);
  x.colorSpace = THREE.SRGBColorSpace;
  x.anisotropy = 4;
  mt = new THREE.MeshStandardMaterial({ map: x, roughness: 0.5 });
  plates.set(id, mt);
  return mt;
}

export function plateUV(g) {
  if (g.userData.pu) return;
  g.userData.pu = 1;
  const p = g.attributes.position,
    n = p.count,
    u = new Float32Array(n * 2),
    B = {};
  for (let i = 0; i < n; i++) {
    const s = p.getZ(i) > 0 ? 1 : 0,
      b = (B[s] ||= [9, -9, 9, -9]),
      x = p.getX(i),
      y = p.getY(i);
    b[0] = Math.min(b[0], x);
    b[1] = Math.max(b[1], x);
    b[2] = Math.min(b[2], y);
    b[3] = Math.max(b[3], y);
  }
  for (let i = 0; i < n; i++) {
    const s = p.getZ(i) > 0 ? 1 : 0,
      b = B[s],
      a = (p.getX(i) - b[0]) / (b[1] - b[0]);
    u[i * 2] = s ? a : 1 - a;
    u[i * 2 + 1] = (p.getY(i) - b[2]) / (b[3] - b[2]);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(u, 2));
}
