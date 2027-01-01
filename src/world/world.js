// World data and geometry queries. No graphics here, so it also runs in Node for tests.
// The district is 86 x 58 km. Heights and land classes come in 8 km regions, houses, poles and signs in 1 km tiles; both load around the player and are dropped behind.
// Frame: x = metres east, z = metres SOUTH (three.js style), y = metres up. The data files use north-up y, so z = -north.
import { TREES, isGreen, mown, noPole, noTree, replaced } from "./landmarkSites.js";
export const TL = 1024,
  RG = 8192,
  CHUNK = 256,
  STEP = 16,
  SLAB = 0.7; // metres that a slab under a road sticks out on either side
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t;
export const hyp = Math.hypot,
  TAU = Math.PI * 2;
export function rngOf(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

export function inPoly(p, x, z) {
  // p = flat [x,z,...]
  let c = false;
  for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  return c;
}
const flip = (a) => {
  const o = a.slice();
  for (let i = 1; i < o.length; i += 2) o[i] = -o[i];
  return o;
};

// A square of the map draws the roads whose middle is in it, so a long road is cut into pieces: its middle can be far from the player
const PIECE = 4000; // in 0.1 m, like the rows of the map
function* pieces(row) {
  const { 3: bridge, 6: d, 7: deck } = row,
    piece = (points) => Object.assign([...row], { 6: points });
  let total = 0;
  for (let i = 2; i < d.length; i += 2) total += hyp(d[i], d[i + 1]);
  if (bridge || deck || total <= PIECE) return yield row;
  const most = total / Math.ceil(total / PIECE);
  let p = [d[0], d[1]],
    [X, Y] = d,
    len = 0;
  for (let i = 2; i < d.length; i += 2) {
    let [a, b] = [d[i], d[i + 1]];
    while (len + hyp(a, b) > most + 2) {
      const f = (most - len) / hyp(a, b),
        u = Math.round(a * f),
        v = Math.round(b * f);
      yield piece([...p, u, v]);
      p = [(X += u), (Y += v)];
      a -= u;
      b -= v;
      len = 0;
    }
    p.push(a, b);
    X += a;
    Y += b;
    len += hyp(a, b);
  }
  yield piece(p);
}

const names = new Map(),
  chunkName = (a, b) => {
    const k = KEY(a, b);
    let s = names.get(k);
    if (!s) names.set(k, (s = a + "_" + b));
    return s;
  };
const KEY = (a, b) => (a + 8192) * 16384 + (b + 8192),
  b64 = (s) => {
    const t = atob(s),
      o = new Uint8Array(t.length);
    for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i);
    return o;
  };
const put = (m, k, v) => {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
};
export const CLS = {
  field: 0,
  forest: 1,
  river: 2,
  tall: 3,
  crop: 4,
  built: 5,
  gravel: 6,
  water: 7,
  marsh: 8,
  scrub: 9,
  rock: 10,
};

export function buildWorld(W, far, io) {
  // W = main.json, far = 800 m grid of the mountains, io = { region(k), vec(k) } returning promises
  const w = {
      W,
      io,
      regions: new Map(),
      tiles: new Map(),
      roads: [],
      nodes: [],
      cross: [],
      water: [],
      box: W.box,
      jobs: [],
    },
    FR = 400,
    FX = -120000,
    FY = 150000;
  // ---- heights and land classes ----
  const farH = (x, z) => {
    const u = clamp((x - FX) / FR - 0.5, 0, far.w - 1.01),
      v = clamp((FY + z) / FR - 0.5, 0, far.h - 1.01),
      i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      d = far.d,
      k = j * far.w + i;
    return lerp(lerp(d[k], d[k + 1], a), lerp(d[k + far.w], d[k + far.w + 1], a), b);
  };
  w.farH = farH;
  let lr = null;
  const reg = (x, z) => {
    const i = Math.floor(x / RG),
      j = Math.floor(-z / RG);
    if (lr && lr.i === i && lr.j === j) return lr;
    const r = w.regions.get(i + "_" + j);
    return r?.ras ? (lr = r) : null;
  };
  const base = (x, z) => {
    // same triangle split as the terrain mesh
    const r = reg(x, z);
    if (!r) return farH(x, z);
    const fx = clamp((x - r.x0) / STEP, 0, 511.999),
      fz = clamp((z - r.z0) / STEP, 0, 511.999),
      i = fx | 0,
      j = fz | 0,
      u = fx - i,
      v = fz - j,
      k = j * 513 + i,
      H = r.ras.h,
      a = H[k],
      b = H[k + 1],
      c = H[k + 513],
      d = H[k + 514];
    return ((u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)) - 100) / 10;
  };
  w.ground = base;
  w.cls = (x, z) => {
    const r = reg(x, z);
    return r
      ? (r.ras.c[Math.round(clamp((z - r.z0) / STEP, 0, 512)) * 513 + Math.round(clamp((x - r.x0) / STEP, 0, 512))] /
          10) |
          0
      : 1;
  };
  const wet = (x, z) => {
    const r = reg(x, z);
    return r
      ? r.ras.c[Math.round(clamp((z - r.z0) / STEP, 0, 512)) * 513 + Math.round(clamp((x - r.x0) / STEP, 0, 512))] %
          10 >
          4
      : false;
  };
  w.riverLevel = (x, z) => {
    const r = reg(x, z);
    if (!r) return -1e3;
    const u = clamp((x - r.x0) / 64, 0, 127.999),
      v = clamp((z - r.z0) / 64, 0, 127.999),
      i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      L = r.ras.l,
      k = j * 129 + i;
    return (lerp(lerp(L[k], L[k + 1], a), lerp(L[k + 129], L[k + 130], a), b) - 100) / 10;
  };
  const fr = (v) => v - Math.floor(v),
    hs = (x, y) => {
      let a = fr(x * 0.1031),
        b = fr(y * 0.1031),
        c = a;
      const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
      a += d;
      b += d;
      c += d;
      return fr((a + b) * c);
    },
    vn = (x, y) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = x - i,
        v = y - j,
        a = u * u * (3 - 2 * u),
        b = v * v * (3 - 2 * v);
      return lerp(lerp(hs(i, j), hs(i + 1, j), a), lerp(hs(i, j + 1), hs(i + 1, j + 1), a), b);
    };
  w.lawn = (x, z) => {
    const r = reg(x, z);
    return !!r && w.cls(x, z) === 3 && vn((x - r.x0) * 0.022 + 20, (z - r.z0) * 0.022 + 20) < 0.43;
  }; // short grazed grass, the same sum the grass shader does
  w.inPark = (x, z) => {
    const r = reg(x, z);
    return (
      !!r && r.ras.p[Math.round(clamp((z - r.z0) / 64, 0, 128)) * 129 + Math.round(clamp((x - r.x0) / 64, 0, 128))] > 0
    );
  };
  w.isRiver = (x, z) => w.cls(x, z) === 7;
  w.isWild = (x, z) => {
    const c = w.cls(x, z);
    return c === 1 || c === 2 || c === 3 || c === 8;
  };
  // ---- canals and streams: cut into the ground, except under the bridges ----
  const CC = 24,
    cg = new Map(),
    ck_ = (x, z) => KEY(Math.floor(x / CC), Math.floor(z / CC)),
    xg = new Map();
  const addWater = ([c, hw, q], rk) => {
    const p = [];
    let X = 0,
      Y = 0;
    for (let i = 0; i < q.length; i += 2) {
      X += q[i];
      Y += q[i + 1];
      p.push(X / 10, -Y / 10);
    }
    const o = {
      canal: c === "canal",
      hw,
      p,
      y: [],
      top: c === "canal" ? 1.0 : 0.55,
      deep: c === "canal" ? 2.9 : 1.1,
      rk,
    };
    if (hw < 2) {
      o.top = 0.35;
      o.deep = Math.min(o.deep, 1);
    }
    for (let i = 0; i < p.length; i += 2) {
      let m = 1e9;
      for (const [a, b] of [
        [0, 0],
        [hw, 0],
        [-hw, 0],
        [0, hw],
        [0, -hw],
      ])
        m = Math.min(m, w.ground(p[i] + a, p[i + 1] + b));
      o.y.push(m);
    }
    for (let k = 0; k < 6; k++)
      o.y = o.y.map((v, i) => (o.y[Math.max(0, i - 1)] + v * 2 + o.y[Math.min(o.y.length - 1, i + 1)]) / 4);
    w.water.push(o);
    for (let i = 2; i < p.length; i += 2) {
      const l = hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]),
        S = new Set();
      for (let d = 0; d <= l + 6; d += 6) {
        const f = Math.min(1, d / l),
          x = lerp(p[i - 2], p[i], f),
          z = lerp(p[i - 1], p[i + 1], f);
        for (const a of [-8, 0, 8]) for (const b of [-8, 0, 8]) S.add(ck_(x + a, z + b));
      }
      for (const k of S) put(cg, k, [o, i]);
    }
  };
  const onRoad = (x, z) => {
    const L = rg.get(KEY(Math.floor(x / RC), Math.floor(z / RC))) || [];
    for (let q = 0; q < L.length; q += 2) {
      const r = L[q];
      if (r.deck) continue;
      const { p } = r,
        k = L[q + 1],
        ax = x - p[k - 2],
        az = z - p[k - 1],
        dx = p[k] - p[k - 2],
        dz = p[k + 1] - p[k - 1],
        t = clamp((ax * dx + az * dz) / (dx * dx + dz * dz || 1), 0, 1);
      if (hyp(ax - dx * t, az - dz * t) < r.w / 2 + SLAB) return true;
    }
    return false;
  };
  const under = (x, z) => {
    // a bridge, or any other road: wherever a road meets the water a slab carries it
    const L = xg.get(KEY(Math.floor(x / 32), Math.floor(z / 32)));
    return (
      !!L?.some((c) => {
        const a = x - c.x,
          b = z - c.z;
        return Math.abs(a * c.dx + b * c.dz) < c.hl && Math.abs(a * c.dz - b * c.dx) < c.hw;
      }) || onRoad(x, z)
    );
  };
  w.canalAt = (x, z, pad = 0) => {
    const L = cg.get(ck_(x, z));
    if (!L) return null;
    let b = null,
      bd = 1e9;
    for (const [o, i] of L) {
      const p = o.p,
        ax = p[i - 2],
        az = p[i - 1],
        dx = p[i] - ax,
        dz = p[i + 1] - az,
        t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1),
        d = hyp(x - ax - dx * t, z - az - dz * t);
      if (d < o.hw + pad && d < bd) {
        bd = d;
        b = { o, d, y: lerp(o.y[i / 2 - 1], o.y[i / 2], t), dx, dz };
      }
    }
    return b;
  };
  w.height = (x, z) => {
    const g = w.ground(x, z),
      c = w.canalAt(x, z);
    if (!c || under(x, z)) return g;
    return Math.min(g, c.y - Math.min(c.o.deep, (c.o.hw - c.d) * (c.o.canal ? 1.35 : 0.9)));
  };
  w.waterLevel = (x, z) => {
    const c = w.canalAt(x, z);
    if (c && !under(x, z)) return c.y - c.o.top;
    return wet(x, z) ? w.riverLevel(x, z) : -1e3;
  };

  w.flow = (x, z) => {
    const d = 150,
      a = w.riverLevel(x - d, z) - w.riverLevel(x + d, z),
      b = w.riverLevel(x, z - d) - w.riverLevel(x, z + d),
      l = hyp(a, b);
    if (!(l > 0.04) || l > 60) return [0, 0];
    const s = clamp(0.3 + l * 0.55, 0.3, 1.15),
      dp = (X, Z) => Math.min(3, Math.max(-1, w.riverLevel(X, Z) - w.ground(X, Z))),
      gx = (dp(x + 16, z) - dp(x - 16, z)) * 0.75,
      gz = (dp(x, z + 16) - dp(x, z - 16)) * 0.75;
    let u = a / l + gx,
      v = b / l + gz;
    const k = u * gx + v * gz,
      g2 = gx * gx + gz * gz;
    if (k < 0 && g2 > 0.01) {
      u -= (gx * k) / g2;
      v -= (gz * k) / g2;
    }
    const n = hyp(u, v) || 1;
    return [(u / n) * s, (v / n) * s];
  }; // the river runs down its own surface

  // ---- borders ----
  w.gaindakot = W.gaindakot.map(flip);
  w.wards = Object.fromEntries(Object.entries(W.wards).map(([k, v]) => [k, v.map(flip)]));
  w.district = flip(W.district);
  w.parkRing = flip(W.park);
  w.towns = W.towns.map((t) => ({ n: t[0], p: Float32Array.from(flip(t[1])) }));
  w.district = Float32Array.from(w.district);
  w.parkRing = Float32Array.from(w.parkRing);
  W.district = W.park = W.towns = null;
  const Z = 256,
    zg = new Map();
  {
    const p = w.district;
    for (let i = 0, n = p.length; i < n; i += 2) {
      const j = (i + 2) % n,
        l = hyp(p[j] - p[i], p[j + 1] - p[i + 1]);
      for (let d = 0; d <= l; d += 60)
        for (const a of [-90, 0, 90])
          for (const b of [-90, 0, 90])
            zg.set(
              KEY(Math.floor((lerp(p[i], p[j], d / l) + a) / Z), Math.floor((lerp(p[i + 1], p[j + 1], d / l) + b) / Z)),
              2,
            );
    }
  }
  w.inDistrict = (x, z) => {
    const a = Math.floor(x / Z),
      b = Math.floor(z / Z),
      k = KEY(a, b);
    let v = zg.get(k);
    if (v === undefined) zg.set(k, (v = inPoly(w.district, (a + 0.5) * Z, (b + 0.5) * Z) ? 1 : 0));
    return v === 2 ? inPoly(w.district, x, z) : v === 1;
  };
  w.zone = (x, z) =>
    w.inDistrict(x, z) ? "chitwan" : Math.abs(x) < 2400 && Math.abs(z) < 2900 && x < 0 ? "gaindakot" : "edge";
  w.wardAt = (x, z) => {
    if (Math.abs(x) < 2100 && Math.abs(z) < 2600)
      for (const k in w.wards) if (w.wards[k].some((p) => inPoly(p, x, z))) return +k;
    return 0;
  };
  w.townAt = (x, z) => {
    for (const t of w.towns) if (inPoly(t.p, x, z)) return t.n;
    return "";
  };

  // ---- roads and graph: main roads are always there, the small ones arrive with their region and stay ----
  const nid = new Map(),
    RC = 64,
    rg = new Map(),
    dg = new Map();
  const node = (x, z) => {
    const k = (Math.round(x * 5) + 524288) * 1048576 + Math.round(z * 5) + 524288;
    let n = nid.get(k);
    if (n === undefined) {
      nid.set(k, (n = w.nodes.length));
      w.nodes.push({ x, z, e: [], r: 0 });
    }
    return n;
  };
  const addRoad = (q, rk) => {
    const n = q[6].length,
      p = new Float32Array(n);
    let X = 0,
      Y = 0,
      len = 0;
    for (let i = 0; i < n; i += 2) {
      X += q[6][i];
      Y += q[6][i + 1];
      p[i] = X / 10;
      p[i + 1] = -Y / 10;
      if (i) len += hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    }
    const i = w.roads.length,
      r = {
        i,
        kind: q[0],
        w: q[1],
        dirt: q[2],
        bridge: q[3],
        one: q[4],
        name: q[5],
        p,
        len,
        rk,
        deck: q[7] || null,
        D: q[1] / 2 + 0.9,
      };
    w.roads.push(r);
    r.a = node(p[0], p[1]);
    r.b = node(p[n - 2], p[n - 1]);
    const A = w.nodes[r.a],
      B = w.nodes[r.b];
    if (r.one >= 0) A.e.push([i, 1, r.b]);
    if (r.one <= 0) B.e.push([i, 0, r.a]);
    A.r = Math.max(A.r, r.w / 2);
    B.r = Math.max(B.r, r.w / 2);
    const m = (n >> 2) << 1;
    r.mx = p[m];
    r.mz = p[m + 1];
    for (let k = 2; k < n; k += 2) {
      const x0 = Math.min(p[k], p[k - 2]) - 12,
        x1 = Math.max(p[k], p[k - 2]) + 12,
        z0 = Math.min(p[k + 1], p[k - 1]) - 12,
        z1 = Math.max(p[k + 1], p[k - 1]) + 12;
      for (let a = Math.floor(x0 / RC); a <= Math.floor(x1 / RC); a++)
        for (let b = Math.floor(z0 / RC); b <= Math.floor(z1 / RC); b++) {
          put(rg, KEY(a, b), r);
          rg.get(KEY(a, b)).push(k);
          if (r.deck) {
            const L = dg.get(KEY(a, b));
            if (!L?.includes(r)) put(dg, KEY(a, b), r);
          }
        }
    }
    return r;
  };
  w.along = (r, d, fwd = 1, out = {}) => {
    // point and heading at distance d along a road. In a loop that runs all the time, pass an object to be filled
    if (!fwd) d = r.len - d;
    const p = r.p;
    let i = 2;
    d = clamp(d, 0, r.len);
    for (; i < p.length - 2; i += 2) {
      const l = hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      if (d <= l) break;
      d -= l;
    }
    const dx = p[i] - p[i - 2],
      dz = p[i + 1] - p[i - 1],
      l = hyp(dx, dz) || 1,
      s = fwd ? 1 : -1;
    out.x = p[i - 2] + (dx / l) * d;
    out.z = p[i - 1] + (dz / l) * d;
    out.dx = (dx / l) * s;
    out.dz = (dz / l) * s;
    return out;
  };
  w.nearestRoad = (x, z, maxKind = 6, rad = 1) => {
    let best = null,
      bd = 1e9,
      bk = 0;
    const a = Math.floor(x / RC),
      b = Math.floor(z / RC);
    for (let i = a - rad; i <= a + rad; i++)
      for (let j = b - rad; j <= b + rad; j++) {
        const L = rg.get(KEY(i, j));
        if (L)
          for (let q = 0; q < L.length; q += 2) {
            const r = L[q];
            if (r.kind > maxKind) continue;
            const k = L[q + 1],
              p = r.p,
              ax = p[k - 2],
              az = p[k - 1],
              dx = p[k] - ax,
              dz = p[k + 1] - az,
              t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1),
              d = hyp(x - ax - dx * t, z - az - dz * t);
            if (d < bd) {
              bd = d;
              best = r;
              bk = k;
            }
          }
      }
    if (!best) return null;
    const p = best.p,
      ax = p[bk - 2],
      az = p[bk - 1],
      dx = p[bk] - ax,
      dz = p[bk + 1] - az,
      l = hyp(dx, dz) || 1,
      t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1);
    return { r: best, d: bd, x: ax + dx * t, z: az + dz * t, dx: dx / l, dz: dz / l };
  };
  w.nearestNode = (x, z, maxKind = 4) => {
    for (const rad of [1, 4, 14]) {
      const q = w.nearestRoad(x, z, maxKind, rad);
      if (!q) continue;
      const A = w.nodes[q.r.a],
        B = w.nodes[q.r.b];
      return hyp(A.x - x, A.z - z) < hyp(B.x - x, B.z - z) ? q.r.a : q.r.b;
    }
    let b = -1,
      bd = 1e12;
    for (let i = 0; i < w.nodes.length; i++) {
      const n = w.nodes[i],
        d = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
    return b;
  };
  w.route = (x0, z0, x1, z1, foot = false) => {
    // A*; returns flat [x,z,...]
    const s = w.nearestNode(x0, z0),
      g = w.nearestNode(x1, z1);
    if (s < 0 || g < 0) return [x1, z1];
    const G = w.nodes[g],
      dist = new Map([[s, 0]]),
      from = new Map(),
      heap = [[0, s]],
      done = new Set();
    const push = (e) => {
      let i = heap.push(e) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const t = heap[0],
        l = heap.pop();
      if (heap.length) {
        heap[0] = l;
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= heap[i][0]) break;
          [heap[c], heap[i]] = [heap[i], heap[c]];
          i = c;
        }
      }
      return t;
    };
    while (heap.length) {
      const [, n] = pop();
      if (n === g) break;
      if (done.has(n)) continue;
      done.add(n);
      for (const [ri, f, m] of w.nodes[n].e) {
        const r = w.roads[ri];
        if (r.kind > (foot ? 6 : 4) || r === w.bridge) continue;
        const d = dist.get(n) + r.len * (r.kind < 3 ? 1 : 1.35);
        if (d < (dist.get(m) ?? 1e12)) {
          dist.set(m, d);
          from.set(m, [n, ri, f]);
          push([d + hyp(w.nodes[m].x - G.x, w.nodes[m].z - G.z), m]);
        }
      }
    }
    const segs = [];
    let c = g;
    while (from.has(c) && c !== s) {
      const [n, ri, f] = from.get(c),
        p = w.roads[ri].p,
        q = [];
      if (f) for (let i = 0; i < p.length; i++) q.push(p[i]);
      else for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]);
      segs.push(q);
      c = n;
    }
    if (!segs.length) return [w.nodes[s].x, w.nodes[s].z, x1, z1];
    const o = [];
    for (let i = segs.length; i--;) for (const v of segs[i]) o.push(v);
    return o;
  };
  w.ahead = (P, x, z) => {
    let i = 0;
    while (
      P &&
      i < P.length - 2 &&
      Math.hypot(P[i + 2] - x, P[i + 3] - z) < Math.hypot(P[i + 2] - P[i], P[i + 3] - P[i + 1])
    )
      i += 2;
    return i;
  }; // first path point not already behind (x, z)
  w.localPath = (x0, z0, x1, z1, R = 60 + Math.hypot(x1 - x0, z1 - z0) / 2, C = 1.6) => {
    // breadth-first walk around buildings, for the last stretch off the road graph
    const n = Math.ceil((2 * R) / C),
      ox = (x0 + x1) / 2 - R,
      oz = (z0 + z1) / 2 - R,
      id = (x, z) => {
        const a = Math.floor((x - ox) / C),
          b = Math.floor((z - oz) / C);
        return a < 0 || b < 0 || a >= n || b >= n ? -1 : b * n + a;
      },
      s = id(x0, z0),
      g = id(x1, z1);
    if (s < 0 || g < 0) return null;
    const from = new Int32Array(n * n).fill(-1),
      Q = [s];
    from[s] = s;
    for (let h = 0; h < Q.length && from[g] < 0; h++) {
      const c = Q[h],
        a = c % n,
        b = (c / n) | 0;
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const A = a + i,
          B = b + j,
          k = B * n + A;
        if (A < 0 || B < 0 || A >= n || B >= n || from[k] >= 0) continue;
        if (k !== g && w.buildingAt(ox + (A + 0.5) * C, oz + (B + 0.5) * C)) {
          from[k] = c;
          continue;
        }
        from[k] = c;
        Q.push(k);
      }
    }
    if (from[g] < 0) return null;
    const o = [];
    for (let c = g; c !== s; c = from[c]) o.unshift(ox + ((c % n) + 0.5) * C, oz + (((c / n) | 0) + 0.5) * C);
    return o.length ? o : null;
  };
  // ---- bridge decks ----
  w.deckAt = (x, z) => {
    const L = dg.get(KEY(Math.floor(x / RC), Math.floor(z / RC)));
    if (!L) return null;
    let best = null;
    for (const r of L) {
      let d = 0;
      const p = r.p;
      for (let i = 2; i < p.length; i += 2) {
        const ax = p[i - 2],
          az = p[i - 1],
          dx = p[i] - ax,
          dz = p[i + 1] - az,
          l = hyp(dx, dz) || 1e-6,
          t = ((x - ax) * dx + (z - az) * dz) / l;
        if (t >= -0.5 && t <= l + 0.5) {
          const s = ((x - ax) * dz - (z - az) * dx) / l;
          if (Math.abs(s) <= r.D && (!best || Math.abs(s) < Math.abs(best.s)))
            best = {
              y: lerp(r.deck[0], r.deck[1], clamp((d + t) / r.len, 0, 1)),
              s,
              dx: dx / l,
              dz: dz / l,
              r,
              D: r.D,
            };
        }
        d += l;
      }
    }
    return best;
  };
  for (const q of W.roads) for (const part of pieces(q)) addRoad(part, "main");
  W.roads = null;
  const br = (w.bridge = w.roads
    .filter((r) => r.kind === 0 && r.bridge && r.len > 100 && Math.abs(r.mx) < 2400 && Math.abs(r.mz) < 2800)
    .sort((a, b) => b.len - a.len)[0]);
  br.D = w.deckHalf = 6.2;
  for (let d = 0; d < br.len; d += 1) {
    const q = w.along(br, d);
    if (w.gaindakot.some((p) => inPoly(p, q.x, q.z)) || !w.inDistrict(q.x, q.z)) {
      const c = w.along(br, d - 14);
      w.checkpoint = { x: c.x, z: c.z, dx: c.dx, dz: c.dz, d: d - 14 };
      break;
    }
  }

  // ---- buildings: a tile holds packed bytes until it is close enough to matter ----
  const GC = 16,
    bg = new Map(),
    PC = 8,
    pg = new Map(),
    pk = (x, z) => KEY(Math.floor(x / PC), Math.floor(z / PC));
  const cells = (b, f) => {
    for (let i = Math.floor(b.x0 / GC); i <= Math.floor(b.x1 / GC); i++)
      for (let j = Math.floor(b.z0 / GC); j <= Math.floor(b.z1 / GC); j++) f(KEY(i, j));
  };
  function* buildTile(T, d) {
    const ox = T.a * TL + 512,
      oy = T.b * TL + 512;
    let n = 0;
    if (d.b) {
      const B = b64(d.b),
        V = new DataView(B.buffer);
      for (let o = 0; o < B.length;) {
        if (!(++n % 70)) yield;
        const m = B[o],
          c = V.getUint16(o + 4, true),
          p = new Float32Array(m * 2),
          fl = B[o + 2];
        let x0 = 1e9,
          x1 = -1e9,
          z0 = 1e9,
          z1 = -1e9,
          g = 1e9,
          up = -1e9,
          cx = 0,
          cz = 0,
          ar = 0;
        for (let i = 0; i < m; i++) {
          const X = (p[i * 2] = ox + V.getInt16(o + 6 + i * 4, true) / 10),
            Y = (p[i * 2 + 1] = -(oy + V.getInt16(o + 8 + i * 4, true) / 10));
          x0 = Math.min(x0, X);
          x1 = Math.max(x1, X);
          z0 = Math.min(z0, Y);
          z1 = Math.max(z1, Y);
          const y = w.height(X, Y);
          g = Math.min(g, y);
          up = Math.max(up, y);
          cx += X;
          cz += Y;
        }
        for (let i = 0; i < m * 2; i += 2) {
          const j = (i + 2) % (m * 2);
          ar += p[i] * p[j + 1] - p[j] * p[i + 1];
        }
        cx /= m;
        cz /= m;
        // on a slope the front door is level with the ground before it: a stone base reaches down to the lowest corner, and more floors rise out of the hill behind
        const e = (B[o + 3] % m) * 2,
          e1 = (e + 2) % (m * 2),
          floor = up - g > 0.8 ? clamp(w.height((p[e] + p[e1]) / 2, (p[e + 1] + p[e1 + 1]) / 2), g, up) : g,
          storeys = B[o + 1] + Math.round((up - floor) / 3.1);
        const b = {
          i: (T.a * 92821 + T.b * 68917 + T.blds.length * 31) >>> 0,
          f: storeys,
          shop: fl & 1,
          front: B[o + 3],
          col: [((c >> 10) & 31) * 8 + 4, ((c >> 5) & 31) * 8 + 4, (c & 31) * 8 + 4],
          p,
          y: floor,
          base: floor - g,
          h: storeys * 3.1 + (fl & 1 ? 0.5 : 0.2),
          x0,
          x1,
          z0,
          z1,
          cx,
          cz,
          area: Math.abs(ar) / 2,
          T,
        };
        if (hyp(cx - 419, cz - 736) < 4 || hyp(cx - 428, cz - 735) < 4) {
          b.white = 1;
          b.f = 4;
          b.h = 13.2;
        }
        /* the white bank corner at Chaubiskothi */ if (hyp(cx - 352, cz - 1101) < 9 && ar * ar > 1.2e6) {
          b.home = 1;
          b.h = 8.3;
        }
        /* the airport terminal has its own model (landmarks.js) */
        // a hand-built landmark stands here; the box keeps its number, because heights, colours and signs count the buildings
        b.gone = replaced(cx, cz);
        if (hyp(cx - 983.8, cz - 698.9) < 12) b.col = [212, 134, 114];
        /* Bharatpur Hospital coral-terracotta tone from Street View */
        b.top = b.y + b.h;
        T.blds.push(b);
        o += 6 + m * 4;
      }
    }
    for (const F of d.f || []) {
      const b = T.blds[F[0]];
      if (!b) continue;
      if (F[1]) {
        b.h = F[1] / 10;
        b.f = Math.max(1, Math.round((b.h - 0.5) / 3.15));
        b.top = b.y + b.h;
      }
      b.rgb = F[2];
      for (let i = 4; i < F.length; i += 5) {
        (b.photo ||= {})[F[i]] = F.slice(i + 1, i + 5);
        b.page = F[3];
      }
    } // measured from street photos
    for (const b of T.blds)
      if (b.white) {
        b.rgb = 0xe6e4dd;
        b.f = 4;
        b.h = 13.2;
        b.top = b.y + b.h;
      }
    for (const s of d.s || []) {
      const b = T.blds[s[1]];
      if (b) (b.signs ||= []).push({ name: s[0], k: s[2] });
    }
    T.blds = T.blds.filter((b) => !b.gone);
    yield;
    for (const b of T.blds) {
      cells(b, (k) => put(bg, k, b));
      put(T.chunks, Math.floor(b.cx / CHUNK) + "_" + Math.floor(b.cz / CHUNK), b);
    }
    yield;
    const px = T.a * TL,
      py = T.b * TL,
      post = (x, z, r) => {
        const k = pk(x, z);
        put(pg, k, { x, z, r });
        T.posts.push(k);
      };
    for (const [x, z, s] of TREES)
      if (x >= px && x < px + TL && -z >= py && -z < py + TL && !w.buildingAt(x, z))
        (d.g ||= []).push(x - px, -z - py, s);
    if (d.g)
      for (let i = 0; i < d.g.length; i += 3) {
        const t = { x: px + d.g[i], z: -(py + d.g[i + 1]), s: d.g[i + 2] };
        if (noTree(t.x, t.z) || w.home?.near(t.x, t.z, 1)) continue;
        const q = ((t.x * 73 + t.z * 31) >>> 0) % 100;
        t.k = t.s > 9 ? (q < 34 ? 0 : q < 48 ? 3 : 1) : q < 13 ? 2 : q < 22 ? 4 : q < 30 ? 6 : 1;
        t.s *= 1.12;
        t.r = 0.06 + t.s * 0.02;
        const k = KEY(Math.floor(t.x / 32), Math.floor(t.z / 32));
        put(tt, k, t);
        (T.tk ||= new Set()).add(k);
      }
    if (d.p)
      for (let i = 0; i < d.p.length; i += 3) {
        const t = { x: px + d.p[i] / 10, z: -(py + d.p[i + 1] / 10), real: d.p[i + 2] };
        if (noPole(t.x, t.z)) continue;
        T.poles.push(t);
        post(t.x, t.z, 0.16);
      }
    if (d.l)
      for (let i = 0; i < d.l.length; i += 4) {
        const q = [px + d.l[i] / 10, -(py + d.l[i + 1] / 10), px + d.l[i + 2] / 10, -(py + d.l[i + 3] / 10)];
        if (!noPole(q[0], q[1]) && !noPole(q[2], q[3])) T.wires.push(q);
      }
    if (w.home)
      for (const [a, b, s, k] of w.home.trees) {
        const [x, z] = w.home.at(a, b);
        if (x < px || x >= px + TL || -z < py || -z >= py + TL) continue;
        const q = KEY(Math.floor(x / 32), Math.floor(z / 32));
        put(tt, q, { x, z, s, k, r: 0.22 });
        (T.tk ||= new Set()).add(q);
      } // the garden of your house
    // tall shade trees along the main streets: whole avenues and bare stretches, few in front of shop rows. Invented places, the map has none of these
    {
      const X0 = px + 5,
        X1 = px + TL - 5,
        Z1 = -py - 5,
        Z0 = -py - TL + 5;
      let n = 0;
      for (const r of w.roads) {
        if (
          r.kind > 2 ||
          r.bridge ||
          r.mx + r.len / 2 < X0 ||
          r.mx - r.len / 2 > X1 ||
          r.mz + r.len / 2 < Z0 ||
          r.mz - r.len / 2 > Z1
        )
          continue;
        if (!(++n % 6)) yield;
        const p = r.p;
        for (const s of [-1, 1]) {
          let next = 9;
          for (let i = 2, d0 = 0; i < p.length; i += 2) {
            const ax = p[i - 2],
              az = p[i - 1],
              l = hyp(p[i] - ax, p[i + 1] - az);
            if (l < 0.1) continue;
            const ux = (p[i] - ax) / l,
              uz = (p[i + 1] - az) / l;
            while (next < d0 + l) {
              const t = next - d0,
                h =
                  ((Math.round(ax * 7 + t) * 73856093) ^ (Math.round(az * 7 - t) * 19349663) ^ ((s + 2) * 83492791)) >>>
                  0,
                a = (h % 1000) / 1000,
                b = ((h >>> 10) % 1000) / 1000,
                off = r.w / 2 + 1.3 + b * 0.7,
                x = ax + ux * t - uz * off * s,
                z = az + uz * t + ux * off * s;
              next += 10 + a * 11;
              if (
                x < X0 ||
                x > X1 ||
                z < Z0 ||
                z > Z1 ||
                noTree(x, z) ||
                w.home?.near?.(x, z) ||
                w.waterLevel(x, z) > w.height(x, z)
              )
                continue;
              const avenue = ((Math.floor(x / 150) * 7 + Math.floor(z / 150) * 13) & 3) > 0;
              let house = 0;
              for (const e of [1.6, 3, 5])
                for (const g of [-2.5, 0, 2.5])
                  if (w.buildingAt(x - uz * e * s + ux * g, z + ux * e * s + uz * g)) house = Math.max(house, 6 - e);
              if (house > 3.5 || w.buildingAt(x, z) || b > (house ? 0.3 : avenue ? 0.85 : 0.25)) continue;
              let ok = 1;
              const o = { x, z, y: w.height(x, z) };
              if (w.pushPosts(o, 1.9)) ok = 0;
              {
                const q = w.nearestRoad(x, z, 5);
                if (q && q.r !== r && q.d < q.r.w / 2 + 1.4) ok = 0;
              }
              if (!ok) continue;
              const k7 = h % 7,
                tr = { x, z, s: k7 < 4 ? 11.5 + a * 5 : 8 + a * 3.5, k: k7 < 4 ? 7 : k7 < 6 ? 1 : 3, r: 0.3 },
                k = KEY(Math.floor(x / 32), Math.floor(z / 32));
              put(tt, k, tr);
              (T.tk ||= new Set()).add(k);
              T.street = (T.street || 0) + 1;
            }
            d0 += l;
          }
        }
      }
    }
    T.ready = 1;
  }
  const dropTile = (T) => {
    T.dead = 1;
    for (const b of T.blds)
      cells(b, (k) => {
        const L = bg.get(k);
        if (L) {
          const i = L.indexOf(b);
          if (i >= 0) L.splice(i, 1);
          if (!L.length) bg.delete(k);
        }
      });
    for (const k of T.posts) {
      const L = pg.get(k)?.filter((q) => q.keep);
      if (L?.length) pg.set(k, L);
      else pg.delete(k);
    }
    for (const k of T.tk || []) tt.delete(k);
    w.tiles.delete(T.k);
  };
  // ---- streaming ----
  const inReg = new Set(W.regions),
    inVec = new Set(W.vec),
    pin = new Set(["-1_-1", "0_-1", "-1_0", "0_0"]);
  const loadRegion = (k) => {
    let r = w.regions.get(k);
    if (r) return r;
    const [i, j] = k.split("_").map(Number);
    r = { k, i, j, x0: i * RG, z0: -(j + 1) * RG, ras: null };
    w.regions.set(k, r);
    const fake = () => {
      const h = new Uint16Array(513 * 513),
        c = new Uint8Array(513 * 513),
        l = new Uint16Array(129 * 129),
        p = new Uint8Array(129 * 129);
      for (let b = 0; b < 513; b++)
        for (let a = 0; a < 513; a++) {
          const y = farH(r.x0 + a * STEP, r.z0 + b * STEP);
          h[b * 513 + a] = y * 10 + 100;
          c[b * 513 + a] = y > 330 ? 10 : 40;
        }
      return { h, c, l, p, fake: 1 };
    };
    r.p = (inReg.has(k) ? io.region(k) : Promise.resolve(fake())).then(
      (q) => {
        r.ras = q;
        lr = null;
        r.t = 1;
        if (W.home && k === homeR) homeInit(r);
        if (r.z0 === 0)
          for (let x = -64; x < 376; x += STEP)
            for (let z = 400; z < 696; z += STEP) {
              const i = (x - r.x0) / STEP,
                j = z / STEP;
              if (i >= 0 && i < 513 && isGreen(x, z)) r.ras.c[j * 513 + i] = 0;
            }
        if (r.z0 === 0)
          for (let x = -176; x < 656; x += STEP)
            for (let z = 624; z < 1856; z += STEP) {
              const i = (x - r.x0) / STEP,
                j = z / STEP;
              if (i >= 0 && i < 513 && mown(x, z)) r.ras.c[j * 513 + i] = 0;
            }
        /* mown grass inside the airport fence, no fields */ w.onRegion?.(r);
      },
      (e) => {
        w.regions.delete(k);
        w.err = e;
      },
    );
    return r;
  };
  const loadVec = (k) => {
    let v = vecs.get(k);
    if (v) return v;
    v = { k, d: null };
    vecs.set(k, v);
    v.p = Promise.all([
      inVec.has(k) ? io.vec(k) : { t: {} },
      loadRegion(k).p,
      ...[
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].map(([a, b]) => null),
    ]).then(
      ([d]) => {
        if (!w.regions.get(k)?.ras) return void vecs.delete(k); // no houses without the ground under them: both again
        if (!done.has(k)) {
          done.add(k);
          v.q = function* () {
            let n = 0;
            for (const r of d.r || []) {
              for (const part of pieces(r)) addRoad(part, k);
              if (!(++n % 160)) yield;
            }
            yield;
            for (const o of d.w || []) {
              addWater(o, k);
              if (!(++n % 12)) yield;
            }
            for (const c of d.x || []) {
              const q = { x: c[0], z: -c[1], dx: c[2], dz: -c[3], hw: c[4], hl: c[5], canal: c[6], rk: k };
              w.cross.push(q);
              for (const a of [-16, 0, 16])
                for (const b of [-16, 0, 16]) {
                  const kk = KEY(Math.floor((q.x + a) / 32), Math.floor((q.z + b) / 32));
                  if (!xg.get(kk)?.includes(q)) put(xg, kk, q);
                }
            }
            v.d = d.t;
            w.onVec?.(k);
          };
        } else
          // eslint-disable-next-line require-yield
          v.q = function* () {
            v.d = d.t;
          };
        w.jobs.push(v.q());
      },
      (e) => {
        vecs.delete(k);
        w.err = e;
      },
    );
    return v;
  };
  const vecs = new Map(),
    done = new Set();
  w.vecs = vecs;
  w.near_ = 1100;
  w.view = 1;
  let sx = 1e9,
    sz = 1e9;
  const boxD = (x, z, X, Y, s) => hyp(Math.max(X - x, 0, x - X - s), Math.max(Y - z, 0, z - Y - s));
  w.regD = (k, x, z) => {
    const [i, j] = k.split("_").map(Number);
    return boxD(x, z, i * RG, -(j + 1) * RG, RG);
  };
  w.stream = (x, z, force) => {
    if (!force && hyp(x - sx, z - sz) < 30) return;
    sx = x;
    sz = z;
    const ci = Math.floor(x / RG),
      cj = Math.floor(-z / RG);
    for (let i = ci - 2; i <= ci + 2; i++)
      for (let j = cj - 2; j <= cj + 2; j++) {
        const k = i + "_" + j,
          d = w.regD(k, x, z);
        if (d < 6200 * w.view + 600) loadRegion(k);
        if (d < 1900) loadVec(k);
      }
    for (const [k, r] of w.regions)
      if (r.ras && !pin.has(k) && w.regD(k, x, z) > 9000) {
        w.regions.delete(k);
        lr = null;
        w.offRegion?.(r);
      }
    for (const [k, v] of vecs) if (v.d && w.regD(k, x, z) > 4200) vecs.delete(k);
    const R = w.near_,
      ta = Math.floor(x / TL),
      tb = Math.floor(-z / TL);
    for (let a = ta - 2; a <= ta + 2; a++)
      for (let b = tb - 2; b <= tb + 2; b++) {
        const k = a + "_" + b;
        if (w.tiles.has(k) || boxD(x, z, a * TL, -(b + 1) * TL, TL) > R) continue;
        const v = vecs.get((a >> 3) + "_" + (b >> 3));
        if (!v?.d) {
          sx = 1e9;
          continue;
        }
        const T = { k, a, b, blds: [], chunks: new Map(), poles: [], wires: [], posts: [] };
        w.tiles.set(k, T);
        w.jobs.push(buildTile(T, v.d[k] || {}));
      }
    for (const T of [...w.tiles.values()])
      if (T.ready && boxD(x, z, T.a * TL, -(T.b + 1) * TL, TL) > R + 420) {
        dropTile(T);
        w.offTile?.(T);
      }
    if (forest.size > 2600) {
      let n = forest.size - 1800;
      for (const [k] of forest) {
        if (n-- < 0) break;
        forest.delete(k);
      }
    }
  };
  w.pump = (ms) => {
    const t0 = performance.now();
    while (w.jobs.length) {
      if (w.jobs[0].next().done) w.jobs.shift();
      if (performance.now() - t0 > ms) break;
    }
  };
  w.ready = (x, z) => {
    if (!reg(x, z)) return false;
    const T = w.tiles.get(Math.floor(x / TL) + "_" + Math.floor(-z / TL));
    return !!T?.ready;
  };
  w.ensure = async (x, z) => {
    w.err = null; // what was lost on an earlier way
    for (const k of pin) loadRegion(k);
    await Promise.all([...pin].map((k) => w.regions.get(k)?.p));
    if (!w.townIn) {
      w.townIn = 1;
      for (const k of pin) loadVec(k);
      await Promise.all([...pin].map((k) => vecs.get(k)?.p));
      w.pump(1e4);
    }
    const t0 = Date.now();
    for (;;) {
      w.stream(x, z, true);
      w.pump(60);
      const near = [...w.tiles.values()].every((T) => T.ready),
        a = Math.floor(x / TL),
        b = Math.floor(-z / TL);
      if (w.ready(x, z) && near && !w.jobs.length && w.tiles.has(a + "_" + b)) return;
      if (w.err) {
        const e = w.err;
        w.err = null;
        throw e;
      }
      if (Date.now() - t0 > 45000) throw Error("map tiles took too long");
      await new Promise((r) => setTimeout(r, 15));
    }
  };

  // ---- home: a local frame (x right, z out to the street), raised floors, and solid compound walls ----
  const homeR = W.home ? Math.floor(W.home.o[0] / RG) + "_" + Math.floor(W.home.o[1] / RG) : "",
    addB = (q) => {
      q.fixed = 1;
      cells(q, (k) => put(bg, k, q));
    };
  w.addSolid = addB;
  w.floors = [];
  w.apron = new Map();
  w.posts_ = new Map();
  w.goods = new Map(); // crates, racks and stools in front of the shops: people walk round them
  w.pushGoods = (o, r) => {
    const L = w.goods.get(chunkName(Math.floor(o.x / CHUNK), Math.floor(o.z / CHUNK)));
    if (L)
      for (let i = 0; i < L.length; i++) {
        const g = L[i],
          ux = g[2],
          uz = g[3],
          a = g[4],
          b = g[5],
          y = g[6],
          dx = o.x - g[0],
          dz = o.z - g[1];
        if (dx * dx + dz * dz > 9 || Math.abs((o.y || y) - y) > 1.6) continue;
        const t = dx * ux + dz * uz,
          n = -dx * uz + dz * ux,
          A = a + r,
          B = b + r;
        if (Math.abs(t) < A && Math.abs(n) < B) {
          const p = A - Math.abs(t),
            q = B - Math.abs(n);
          if (p < q) {
            const s = Math.sign(t) || 1;
            o.x += ux * s * p;
            o.z += uz * s * p;
          } else {
            const s = Math.sign(n) || 1;
            o.x -= uz * s * q;
            o.z += ux * s * q;
          }
        }
      }
  };
  function homeInit(r) {
    const [ox, oy] = W.home.o,
      ax = [W.home.ax[0], -W.home.ax[1]],
      az = [W.home.az[0], -W.home.az[1]],
      at = (x, z) => [ox + ax[0] * x + az[0] * z, -oy + ax[1] * x + az[1] * z],
      y = Math.round(base(...at(1, 4)) * 10) / 10;
    {
      const [X, Z_] = at(1, 2);
      for (let j = 0; j < 513; j++)
        for (let i = 0; i < 513; i++) {
          const d = hyp(r.x0 + i * STEP - X, r.z0 + j * STEP - Z_);
          if (d > 170) continue;
          const t = clamp((d - 40) / 130, 0, 1),
            k = j * 513 + i;
          r.ras.h[k] = Math.round(lerp(y * 10 + 100, r.ras.h[k], t * t * (3 - 2 * t)));
        }
    } // the yard is level, and the streets around climb gently away from it if (w.home) return;
    const h = (w.home = {
      at,
      y,
      yaw: Math.atan2(az[0], az[1]),
      loc: (x, z) => {
        const a = x - ox,
          c = z + oy;
        return [a * ax[0] + c * ax[1], a * az[0] + c * az[1]];
      },
      near: (x, z, e = 6) => {
        const [a, b] = h.loc(x, z);
        return a > -11.6 - e && a < 8.6 + e && b > -17 - e && b < 22.2 + e;
      },
      trees: [
        [-10.2, 20.2, 7.2, 2],
        [-10.4, 3.2, 6.2, 2],
        [-4.6, 19.6, 5.6, 2],
        [7.4, -14.5, 6.5, 1],
        [-9.8, -15, 7, 1],
        [-10.5, 11.8, 4.4, 4],
      ],
      walls: [],
      wall(x0, z0, x1, z1, top = 2.1, t = 0.1) {
        const [axx, azz] = at(x0, z0),
          [bx, bz] = at(x1, z1),
          l = hyp(bx - axx, bz - azz),
          nx_ = (-(bz - azz) / l) * t,
          nz_ = ((bx - axx) / l) * t,
          p = [axx + nx_, azz + nz_, bx + nx_, bz + nz_, bx - nx_, bz - nz_, axx - nx_, azz - nz_],
          q = {
            i: -1,
            p,
            y,
            top: y + top,
            x0: Math.min(p[0], p[2], p[4], p[6]),
            x1: Math.max(p[0], p[2], p[4], p[6]),
            z0: Math.min(p[1], p[3], p[5], p[7]),
            z1: Math.max(p[1], p[3], p[5], p[7]),
            cx: (axx + bx) / 2,
            cz: (azz + bz) / 2,
            wall: 1,
          };
        h.walls.push(q);
        addB(q);
      },
    });
    const box = (x0, x1, z0, z1, top) => h.wall((x0 + x1) / 2, z1, (x0 + x1) / 2, z0, top, (x1 - x0) / 2); // the body of the house, solid; the hall behind the door stays open
    box(-9, -0.2, -12, 0, 6.9);
    box(-0.2, 8.1, -12, -5, 6.4);
    box(2, 8.1, -5, 0, 3.3);
    box(-0.2, 0.1, -0.5, 0.25, 7.4);
    box(1.7, 2, -0.5, 0.25, 7.4);
    for (const q of [
      [-11.5, -17, -11.5, 22],
      [8.5, -17, 8.5, 22],
      [-11.5, -17, 8.5, -17],
      [-11.5, 22, -0.5, 22],
      [1.1, 22, 2.8, 22],
    ])
      h.wall(...q, 1.9, 0.12);
    for (const q of [
      [-10.2, -4, 5, 5.9],
      [-10.2, -4, 12.5, 13.4],
      [-10.2, -9.6, 5.9, 12.5],
      [-4.9, -4, 5.9, 12.5],
    ])
      box(...q, 0.4);
    box(-10.7, -9.1, 0.6, 2.2, 0.85); // the deck round the pool, the tulsi stand
    {
      const [px, pz] = at(-7.25, 9.2),
        pool = (x, z) => {
          if (Math.abs(x - px) > 5 || Math.abs(z - pz) > 5) return false;
          const [a, b] = h.loc(x, z);
          return a > -9.6 && a < -4.9 && b > 5.9 && b < 12.5;
        },
        H = w.height,
        L = w.waterLevel;
      w.height = (x, z) => (pool(x, z) ? y - 1.2 : H(x, z));
      w.waterLevel = (x, z) => (pool(x, z) ? y + 0.375 : L(x, z));
    } // a pool deep enough to swim in
    w.floors = [
      [-0.2, 2, -5, 0, 0.3],
      [-0.5, 2.3, 0, 1.3, 0.15],
    ];
    const S0 = w.floors;
    w.floorAt = (x, z) => {
      const [a, c] = h.loc(x, z);
      if (a < -1 || a > 3 || c < -6 || c > 2) return -1e9;
      let m = -1e9;
      for (const f of S0) if (a >= f[0] && a <= f[1] && c >= f[2] && c <= f[3]) m = Math.max(m, y + f[4]);
      return m;
    };
  }
  const none = [];
  w.near = (x, z) => bg.get(KEY(Math.floor(x / GC), Math.floor(z / GC))) || none;
  w.buildingAt = (x, z) => {
    for (const b of w.near(x, z)) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inPoly(b.p, x, z)) return b;
    return null;
  };
  w.solidAt = (x, y, z) => {
    if (w.room && y > 5e3) {
      const R = w.room,
        a = x - R.ox,
        c = z - R.oz;
      if (Math.abs(a) > R.w / 2 - 0.12 || c < 0.1 || c > R.d - 0.12 || y > R.y + R.h - 0.15 || y < R.y) return true;
      for (const b of R.boxes) if (a > b[0] && a < b[2] && c > b[1] && c < b[3] && y < R.y + b[4]) return true;
      return false;
    }
    const b = w.buildingAt(x, z);
    return b ? y < b.top + 0.2 : y < w.height(x, z);
  };
  // Highest thing you can stand on at (x,z) without being higher than y + step.
  const LIFT = [0.111, 0.102, 0.093, 0.084, 0.084, 0.066, 0.057],
    prof = (T, t) => {
      let i = 1;
      while (i < T.length - 1 && T[i][0] < t) i++;
      const a = T[i - 1],
        b = T[i];
      return a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    },
    CB = [
      [0, 0.04],
      [0.3, 0.03],
      [0.62, 0.02],
      [0.9, 0],
      [1, -0.05],
    ],
    CS = [
      [0, 0.02],
      [0.72, 0],
      [1, -0.05],
    ],
    CD = [
      [0, 0.02],
      [0.5, -0.03],
      [1, -0.04],
    ];
  w.lift = (x, z) => {
    const L = rg.get(KEY(Math.floor(x / RC), Math.floor(z / RC)));
    if (!L) return 0;
    let up = 0;
    for (let q = 0; q < L.length; q += 2) {
      const r = L[q],
        k = L[q + 1],
        p = r.p,
        w2 = r.w / 2 + (r.dirt ? 0.2 : 0.35),
        ax = p[k - 2],
        az = p[k - 1],
        dx = p[k] - ax,
        dz = p[k + 1] - az,
        t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
      if (t < -0.02 || t > 1.02) continue;
      const d = hyp(x - ax - dx * t, z - az - dz * t) / w2;
      if (d < 1) up = Math.max(up, LIFT[r.kind] + prof(r.dirt ? CD : r.w > 6 ? CB : CS, d));
    }
    return up;
  }; // the asphalt as it is drawn: laid on the ground, a little higher in the middle
  w.surface = (x, z, y = 1e9, step = 0.78, kerb = step) => {
    if (w.room && y > 5e3 && y < 1e8) return w.room.y;
    let s = w.height(x, z);
    const d = w.deckAt(x, z);
    if (d && d.y > s && y + 2.2 >= d.y) s = d.y;
    s += w.lift(x, z);
    if (w.drawn) {
      const f = w.drawn.at(x, z);
      if (f > s && y + kerb >= f) s = f;
    }
    const b = w.buildingAt(x, z);
    if (b && y + step >= b.top) s = Math.max(s, b.top);
    if (w.floorAt) {
      const f = w.floorAt(x, z);
      if (f > s && y + step >= f) s = f;
    }
    return s;
  };
  // the same for wheels: they climb a kerb, not a flight of steps
  w.wheels = (x, z, y, step) => w.surface(x, z, y, step, 0.12);
  const around = [],
    gather = (x, z) => {
      const L = w.near(x, z);
      for (let i = 0; i < L.length; i++) if (!around.includes(L[i])) around.push(L[i]);
    };
  // Push a circle out of walls. Returns true if it touched something.
  w.push = (o, r, y) => {
    let hit = false;
    if (w.room && y > 5e3) {
      const R = w.room;
      let a = o.x - R.ox,
        c = o.z - R.oz;
      const X = R.w / 2 - r - 0.04;
      if (Math.abs(a) > X) {
        a = clamp(a, -X, X);
        hit = true;
      }
      if (c < r + 0.06 || c > R.d - r - 0.04) {
        c = clamp(c, r + 0.06, R.d - r - 0.04);
        hit = true;
      }
      for (const b of R.boxes) {
        const px = clamp(a, b[0], b[2]),
          pz = clamp(c, b[1], b[3]),
          dx = a - px,
          dz = c - pz,
          d = hyp(dx, dz);
        if (d >= r) continue;
        hit = true;
        if (d > 1e-4) {
          a = px + (dx / d) * r;
          c = pz + (dz / d) * r;
        } else {
          const m = Math.min(a - b[0], b[2] - a, c - b[1], b[3] - c);
          if (m === a - b[0]) a = b[0] - r;
          else if (m === b[2] - a) a = b[2] + r;
          else if (m === c - b[1]) c = b[1] - r;
          else c = b[3] + r;
        }
      }
      o.x = R.ox + a;
      o.z = R.oz + c;
      return hit;
    }
    around.length = 0;
    gather(o.x, o.z);
    gather(o.x + r, o.z);
    gather(o.x - r, o.z);
    gather(o.x, o.z + r);
    gather(o.x, o.z - r);
    for (let c = 0; c < around.length; c++) {
      const b = around[c];
      if (y >= b.top - 0.45 || o.x < b.x0 - r || o.x > b.x1 + r || o.z < b.z0 - r || o.z > b.z1 + r) continue;
      const p = b.p;
      let bd = 1e9,
        bx,
        bz,
        nx_,
        nz_;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const dx = p[i] - p[j],
          dz = p[i + 1] - p[j + 1],
          t = clamp(((o.x - p[j]) * dx + (o.z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
          qx = p[j] + dx * t,
          qz = p[j + 1] + dz * t,
          d = hyp(o.x - qx, o.z - qz);
        if (d < bd) {
          bd = d;
          bx = qx;
          bz = qz;
        }
      }
      const ins = inPoly(p, o.x, o.z);
      if (!ins && bd >= r) continue;
      nx_ = o.x - bx;
      nz_ = o.z - bz;
      const l = hyp(nx_, nz_) || 1e-6,
        k = ins ? -(bd + r) : r - bd;
      o.x += (nx_ / l) * k;
      o.z += (nz_ / l) * k;
      o.hx = (nx_ / l) * Math.sign(k);
      o.hz = (nz_ / l) * Math.sign(k);
      hit = true;
    }
    return hit;
  };
  // ---- posts and the forest: every tree has a fixed place worked out from the land class, so the picture and the collisions agree ----
  w.addPost = (x, z, r) => {
    const k = pk(x, z);
    if (!pg.get(k)?.some((q) => q.keep && q.x === x && q.z === z && q.r === r)) put(pg, k, { x, z, r, keep: 1 }); // the same place can be built twice
  };
  const forest = new Map(),
    tt = new Map(),
    DEN = [1.1, 10.5, 8, 0.32, 0.3, 1.5, 0.1, 0, 0.5, 3.2, 0.4],
    none2 = [];
  w.forest = (cx, cz) => {
    const k = KEY(cx, cz);
    let L = forest.get(k);
    if (L) return L;
    const x0 = cx * 32,
      z0 = cz * 32;
    if (
      !vecs.get(Math.floor(x0 / RG) + "_" + Math.floor(-z0 / RG))?.d &&
      !done.has(Math.floor(x0 / RG) + "_" + Math.floor(-z0 / RG))
    )
      return none2;
    L = [];
    const r = rngOf(k * 7 + 3),
      c = w.cls(x0 + 16, z0 + 16),
      town = Math.abs(x0 + 16) < 2048 && Math.abs(z0 + 16) < 2560;
    if (town) return tt.get(k) || none2;
    {
      let n = DEN[c];
      n = Math.floor(n + r());
      for (let i = 0; i < n; i++) {
        const x = x0 + r() * 32,
          z = z0 + r() * 32,
          q = r(),
          h = r(),
          cc = w.cls(x, z);
        if ((DEN[cc] < 0.2 && cc !== c) || cc === 7) continue;
        const rd = w.nearestRoad(x, z, 6);
        if ((rd && rd.d < rd.r.w / 2 + 1.3) || w.canalAt(x, z, 1.5) || w.buildingAt(x, z) || noTree(x, z)) continue;
        const s =
            c === 1
              ? q < 0.76
                ? 0
                : q < 0.9
                  ? 1
                  : 6
              : c === 2
                ? q < 0.26
                  ? 3
                  : q < 0.7
                    ? 6
                    : 1
                : c === 3 || c === 8
                  ? q < 0.5
                    ? 3
                    : 6
                  : c === 4
                    ? q < 0.5
                      ? 4
                      : q < 0.7
                        ? 1
                        : 2
                    : c === 5
                      ? q < 0.4
                        ? 1
                        : q < 0.55
                          ? 2
                          : q < 0.82
                            ? 4
                            : 5
                      : c === 0
                        ? q < 0.5
                          ? 1
                          : 6
                        : q < 0.3
                          ? 1
                          : 6,
          H = [17 + h * 13, 9 + h * 9, 8 + h * 7, 18 + h * 14, 3 + h * 2, 9 + h * 5, 7 + h * 7][s];
        L.push({ x, z, s: H, k: s, r: [0.012, 0.022, 0.018, 0.022, 0.03, 0.07, 0.018][s] * H });
      }
    }
    forest.set(k, L);
    return L;
  };
  w.trunks = (x, z, R) => {
    const L = [],
      f = (t) => {
        if (t.r > 0.2 && hyp(t.x - x, t.z - z) < R) L.push(t);
      };
    for (let a = Math.floor((x - R) / 32); a <= Math.floor((x + R) / 32); a++)
      for (let b = Math.floor((z - R) / 32); b <= Math.floor((z + R) / 32); b++) for (const t of w.forest(a, b)) f(t);
    return L;
  };
  w.pushPosts = (o, r) => {
    if (w.room && o.y > 5e3) return false;
    let hit = false;
    const f = (t) => {
      const dx = o.x - t.x,
        dz = o.z - t.z,
        d = hyp(dx, dz),
        m = r + t.r;
      if (d < m) {
        const l = d || 1e-6;
        o.x += (dx / l) * (m - d);
        o.z += (dz / l) * (m - d);
        o.hx = dx / l;
        o.hz = dz / l;
        o.post = t;
        hit = true;
      }
    };
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++) {
        const L = pg.get(pk(o.x + a * PC, o.z + b * PC));
        if (L) for (const t of L) f(t);
      }
    const a0 = Math.floor((o.x - 3) / 32),
      a1 = Math.floor((o.x + 3) / 32),
      b0 = Math.floor((o.z - 3) / 32),
      b1 = Math.floor((o.z + 3) / 32);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (const t of w.forest(a, b)) f(t);
    return hit;
  };
  return w;
}
