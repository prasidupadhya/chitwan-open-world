// Finding the way: fastest route over the real road graph (one-way streets respected), turn instructions, arrows on the road, and a marker over the goal.
import * as THREE from "three";
import { angDiff, clamp, hyp, lerp } from "./world.js";
const SPEED = [17, 13, 11.5, 8.5, 6, 3, 2]; // metres a second to expect on each kind of road
const nearRoad = (w, x, z, k) => {
  for (const r of [1, 3, 8, 24]) {
    const q = w.nearestRoad(x, z, k, r);
    if (q) return q;
  }
  return null;
};
const distOn = (r, x, z) => {
  let s = 0,
    b = 1e9,
    o = 0;
  const p = r.p;
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2],
      dz = p[i + 1] - p[i - 1],
      l = hyp(dx, dz) || 1e-6,
      t = clamp(((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / (l * l), 0, 1),
      d = hyp(x - p[i - 2] - dx * t, z - p[i - 1] - dz * t);
    if (d < b) {
      b = d;
      o = s + l * t;
    }
    s += l;
  }
  return o;
};
function slice(r, a, b) {
  // the points of a road from a to b metres, either way round
  const o = [],
    lo = Math.min(a, b),
    hi = Math.max(a, b),
    p = r.p;
  let s = 0;
  const at = (d) => {
    let q = 0;
    for (let i = 2; i < p.length; i += 2) {
      const l = hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      if (d <= q + l || i === p.length - 2) {
        const f = clamp((d - q) / (l || 1), 0, 1);
        return [lerp(p[i - 2], p[i], f), lerp(p[i - 1], p[i + 1], f)];
      }
      q += l;
    }
    return [p[0], p[1]];
  };
  o.push(at(lo));
  for (let i = 0; i < p.length; i += 2) {
    if (i) s += hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    if (s > lo + 0.5 && s < hi - 0.5) o.push([p[i], p[i + 1]]);
  }
  o.push(at(hi));
  return a <= b ? o : o.reverse();
}
export function plan(w, x, z, tx, tz, yaw = null, foot = false) {
  // -> { p: [[x, z, road index]...], turns, len, time }
  const K = foot ? 6 : 4,
    A = nearRoad(w, x, z, K),
    B = nearRoad(w, tx, tz, K);
  if (!A || !B)
    return pack(
      w,
      [
        [x, z, -1],
        [tx, tz, -1],
      ],
      foot,
    );
  const sA = distOn(A.r, x, z),
    sB = distOn(B.r, tx, tz),
    v = (r) => (foot ? 1 : r.dirt ? SPEED[r.kind] * 0.7 : SPEED[r.kind]),
    can = (r, f) => foot || (f ? r.one >= 0 : r.one <= 0);
  const back = (dx, dz) => (yaw === null ? 0 : dx * Math.sin(yaw) + dz * Math.cos(yaw) < -0.25 ? 9 : 0); // turning round costs time
  if (A.r === B.r && can(A.r, sB >= sA) && Math.abs(sA - sB) < 900)
    return pack(
      w,
      slice(A.r, sA, sB).map((q) => [...q, A.r.i]),
      foot,
    );
  const N = w.nodes,
    D = new Map(),
    from = new Map(),
    H = [],
    done = new Set(),
    goal = new Map(),
    push = (c, n) => {
      let i = H.push([c, n]) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (H[p][0] <= c) break;
        [H[p], H[i]] = [H[i], H[p]];
        i = p;
      }
    },
    pop = () => {
      const t = H[0],
        l = H.pop();
      if (H.length) {
        H[0] = l;
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= H.length) break;
          if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++;
          if (H[c][0] >= l[0]) break;
          [H[c], H[i]] = [H[i], H[c]];
          i = c;
        }
      }
      return t;
    },
    h = (n) => hyp(N[n].x - tx, N[n].z - tz) / (foot ? 1 : 17);
  if (can(A.r, 1)) {
    const c = (A.r.len - sA) / v(A.r) + back(A.dx, A.dz);
    D.set(A.r.b, c);
    from.set(A.r.b, null);
    push(c + h(A.r.b), A.r.b);
  }
  if (can(A.r, 0)) {
    const c = sA / v(A.r) + back(-A.dx, -A.dz);
    if (c < (D.get(A.r.a) ?? 1e9)) {
      D.set(A.r.a, c);
      from.set(A.r.a, null);
      push(c + h(A.r.a), A.r.a);
    }
  }
  if (can(B.r, 1)) goal.set(B.r.a, sB / v(B.r));
  if (can(B.r, 0)) goal.set(B.r.b, Math.min(goal.get(B.r.b) ?? 1e9, (B.r.len - sB) / v(B.r)));
  let best = -1,
    bc = 1e12;
  while (H.length) {
    const [c, n] = pop();
    if (c >= bc) break;
    if (done.has(n)) continue;
    done.add(n);
    const d = D.get(n),
      g = goal.get(n);
    if (g !== undefined && d + g < bc) {
      bc = d + g;
      best = n;
    }
    for (const [ri, f, m] of N[n].e) {
      const r = w.roads[ri];
      if (r.kind > K || r === w.bridge) continue;
      const e = d + r.len / v(r) + (N[n].e.length > 2 ? 0.8 : 0);
      if (e < (D.get(m) ?? 1e12)) {
        D.set(m, e);
        from.set(m, [n, ri, f]);
        push(e + h(m), m);
      }
    }
  }
  if (best < 0)
    return pack(
      w,
      [
        [A.x, A.z, A.r.i],
        [tx, tz, -1],
      ],
      foot,
      true,
    );
  const S = [];
  let c = best;
  while (from.get(c)) {
    const [n, ri, f] = from.get(c);
    S.push([ri, f]);
    c = n;
  }
  S.reverse();
  const o = slice(A.r, sA, c === A.r.b ? A.r.len : 0).map((q) => [...q, A.r.i]);
  for (const [ri, f] of S) {
    const p = w.roads[ri].p,
      L = [];
    for (let i = 0; i < p.length; i += 2) L.push([p[i], p[i + 1], ri]);
    if (!f) L.reverse();
    o.push(...L.slice(1));
  }
  o.push(
    ...slice(B.r, best === B.r.a ? 0 : B.r.len, sB)
      .slice(1)
      .map((q) => [...q, B.r.i]),
  );
  return pack(w, o, foot);
}
function pack(w, L, foot, broken) {
  // lengths and turns
  const p = L.filter((q, i) => !i || hyp(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) > 0.05),
    s = [0];
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const R = { p, s, len: s.at(-1), turns: [], broken };
  R.time = 0;
  for (let i = 1; i < p.length; i++)
    R.time += (s[i] - s[i - 1]) / (foot ? 2.6 : SPEED[w.roads[p[i][2]]?.kind ?? 4] * 0.8);
  const head = (a, b) => {
    const A = at(R, a),
      B = at(R, b);
    return Math.atan2(B[0] - A[0], B[1] - A[1]);
  };
  for (let i = 1; i < p.length - 1; i++) {
    const r0 = w.roads[p[i][2]],
      r1 = w.roads[p[i + 1][2]];
    if (!r0 || !r1) continue;
    const joint = r0 !== r1,
      q = s[i],
      d = angDiff(
        head(Math.max(0, q - 14), Math.max(0.1, q - 2)),
        head(Math.min(R.len - 0.1, q + 3), Math.min(R.len, q + 17)),
      ),
      sharp = Math.abs(d) > 0.55;
    if (!sharp || (!joint && Math.abs(d) < 1.05)) continue;
    if (joint) {
      const n = w.nodes[p[i][0] === r0.p[0] && p[i][1] === r0.p[1] ? r0.a : r0.b];
      if (n && n.e.length < 2 && Math.abs(d) < 0.9) continue;
    }
    const T = { s: q, d, name: r1.name || "", x: p[i][0], z: p[i][1] },
      P = R.turns.at(-1);
    if (P && q - P.s < 16) {
      if (Math.abs(d) > Math.abs(P.d)) Object.assign(P, T);
      else P.name = T.name || P.name;
    } else R.turns.push(T);
  }
  return R;
}
export function at(R, d) {
  d = clamp(d, 0, R.len);
  const s = R.s;
  let a = 1,
    b = s.length - 1;
  if (b < 1) return [...R.p[0], 0, 1];
  while (a < b) {
    const m = (a + b) >> 1;
    if (s[m] < d) a = m + 1;
    else b = m;
  }
  const A = R.p[a - 1],
    B = R.p[a],
    l = s[a] - s[a - 1] || 1,
    f = (d - s[a - 1]) / l;
  return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, (B[0] - A[0]) / l, (B[1] - A[1]) / l, B[2]];
}
export const say = (d) => {
  const a = Math.abs(d),
    w = d > 0 ? "left" : "right";
  return a > 2.5 ? "Turn round" : a > 1.9 ? `Sharp ${w}` : a > 0.95 ? `Turn ${w}` : `Keep ${w}`;
};
export const metres = (d) =>
  d < 950
    ? `${Math.max(0, Math.round(d / (d > 95 ? 50 : 10)) * (d > 95 ? 50 : 10))} m`
    : `${(d / 1000).toFixed(d < 9500 ? 1 : 0)} km`;
const N = 34,
  STEP = 2.4;
export class Nav {
  constructor(w, scene) {
    this.w = w;
    this.R = null;
    this.d = 0;
    this.wait = 0;
    this.off = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(N * 6);
    this.al = new Float32Array(N * 4);
    const ix = [];
    for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute("position", (this.pa = new THREE.BufferAttribute(this.pos, 3)));
    g.setAttribute("q", (this.qa = new THREE.BufferAttribute(this.al, 2)));
    g.setIndex(ix);
    this.m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -8,
        polygonOffsetUnits: -24,
        uniforms: { t: { value: 0 }, n: { value: N * STEP } },
        vertexShader:
          "attribute vec2 q; varying vec2 v; void main(){ v=q; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader:
          "varying vec2 v; uniform float t,n; void main(){ float x=abs(v.x), y=fract((v.y-t*7.-0.+x*1.25)/5.2); float a=smoothstep(.0,.05,y)*smoothstep(.36,.31,y)*smoothstep(1.,.86,x); a*=smoothstep(3.,8.,v.y)*smoothstep(n,n*.62,v.y); if(a<.02) discard; gl_FragColor=vec4(1.,.74,.12,a*.82);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      }),
    );
    this.m.frustumCulled = false;
    this.m.visible = false;
    this.m.renderOrder = 3;
    scene.add(this.m);
    this.o = new THREE.Vector3();
  }
  clear() {
    this.R = null;
    this.next = null;
    this.m.visible = false;
  }
  step(g, tg, dt) {
    // several times a second
    const { w } = this,
      p = g.p;
    if (!tg || g.places?.room) {
      this.clear();
      this.tg = null;
      return;
    }
    const veh = p.mode === "veh" && !p.veh?.s.boat,
      foot = !veh && !p.mount;
    this.wait -= dt;
    const D = hyp(tg[0] - p.x, tg[1] - p.z),
      moved = !this.tg || hyp(this.tg[0] - tg[0], this.tg[1] - tg[1]) > 6;
    let R = this.R;
    if (R && !moved) {
      let b = 1e9,
        bs = this.d;
      for (let s = Math.max(0, this.d - 12); s < Math.min(R.len, this.d + 60); s += 2.5) {
        const q = at(R, s),
          e = hyp(q[0] - p.x, q[1] - p.z);
        if (e < b) {
          b = e;
          bs = s;
        }
      }
      this.off = b > (foot ? 45 : 26) ? this.off + dt : 0;
      this.d = bs;
    }
    if (
      moved ||
      !R ||
      ((this.off > 1.1 || (this.roads !== w.roads.length && this.wait < -4) || this.foot !== foot) && this.wait <= 0)
    ) {
      this.tg = [...tg];
      this.roads = w.roads.length;
      this.foot = foot;
      this.wait = 1.5;
      this.off = 0;
      this.d = 0;
      const yaw = veh ? p.yaw : null;
      R = this.R = p.veh?.s.boat ? null : plan(w, p.x, p.z, tg[0], tg[1], yaw, foot);
    }
    this.left = R ? Math.max(D, R.len - this.d + (hyp(R.p.at(-1)[0] - tg[0], R.p.at(-1)[1] - tg[1]) | 0)) : D;
    this.next = R?.turns.find((t) => t.s > this.d + 3) || null;
    this.eta = R ? (R.time * (R.len - this.d)) / Math.max(1, R.len) : D / 2;
    this.strip(g, veh || p.mount ? 1 : 0);
  }
  strip(g, on) {
    const R = this.R,
      p = g.p;
    this.m.visible = !!(R && on && R.len - this.d > 12 && !R.broken);
    if (!this.m.visible) return;
    const { w } = this;
    this.o.set(Math.round(p.x), 0, Math.round(p.z));
    this.m.position.copy(this.o);
    let y = p.y;
    for (let i = 0; i < N; i++) {
      const s = this.d + i * STEP,
        a = at(R, s),
        b = at(R, s + 5),
        z = at(R, s - 5),
        r = w.roads[a[4]],
        l = hyp(b[0] - z[0], b[1] - z[1]) || 1,
        dx = (b[0] - z[0]) / l,
        dz = (b[1] - z[1]) / l,
        off = r && !r.one && r.w > 4.2 ? r.w * 0.22 : 0,
        cx = (z[0] + b[0] + a[0] * 2) / 4 + dz * off,
        cz = (z[1] + b[1] + a[1] * 2) / 4 - dx * off;
      for (const k of [0, 1]) {
        const X = cx + dz * (k ? -0.95 : 0.95),
          Z = cz - dx * (k ? -0.95 : 0.95),
          h = w.surface(X, Z, y + 1.2);
        this.pos.set([X - this.o.x, h + 0.045, Z - this.o.z], (i * 2 + k) * 3);
        this.al.set([k ? -1 : 1, s > R.len ? 999 : i * STEP], (i * 2 + k) * 2);
        if (k) y = h;
      }
    }
    this.pa.needsUpdate = this.qa.needsUpdate = true;
  }
  frame(t) {
    this.m.material.uniforms.t.value = t;
  }
}
