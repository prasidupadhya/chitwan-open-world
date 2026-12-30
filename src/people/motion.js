// How people move. Feet follow measured walking and running paths and stay where they are planted; the pelvis, back and arms follow from that.
// Hands and feet are placed with two-bone reach, so a fist lands on the face it is aimed at and hands hold the handlebar. Falls are physics: 15 points joined by bones.

import * as THREE from "three";
import { face, feel } from "./face.js";
import { TAU, clamp, lerp } from "../world/world.js";

export const V3 = THREE.Vector3,
  Q4 = THREE.Quaternion,
  V = (x, y, z) => new V3(x, y, z),
  S3 = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };

export const M = { dt: 1 / 60 }; // the game sets the time step once a frame

export const ANK = 0.085; // ankle height. Bone lengths come from each body

const curve = (T, v) => {
  let i = 1;
  while (i < T.length - 1 && T[i][0] < v) i++;
  const a = T[i - 1],
    b = T[i];
  return lerp(a[1], b[1], clamp((v - a[0]) / (b[0] - a[0]), 0, 1));
};

const CAD = [
  [0, 1.1],
  [0.5, 1.3],
  [1, 1.7],
  [1.4, 1.96],
  [2, 2.3],
  [3, 2.68],
  [4.5, 2.9],
  [6, 3.15],
  [7.5, 3.6],
  [9, 4.1],
]; // steps a second at each speed

export const gait = (v) => Math.PI * curve(CAD, Math.abs(v)) * (v < 0 ? 1.28 : 1); // phase, radians a second; backwards people take shorter, quicker steps

export const a_ = V(),
  b_ = V(),
  c_ = V(),
  d_ = V(),
  X_ = V(),
  Y_ = V(),
  Z_ = V(),
  m_ = new THREE.Matrix4(),
  q1 = new Q4(),
  q2 = new Q4(),
  qi = new Q4(),
  pose = { hq: new Q4(), hp: V(), cq: new Q4(), cp: V() };

function frame(B) {
  const h = B.hip,
    c = B.chest;
  pose.hq.copy(h.quaternion);
  pose.hp.copy(h.position);
  pose.cq.copy(pose.hq).multiply(c.quaternion);
  pose.cp.copy(c.position).applyQuaternion(pose.hq).add(pose.hp);
}

// place the end of a two-bone limb at T; the middle joint bends towards pole; s = 1 knees, -1 elbows
function reach(up, lo, pq, pp, T, pole, a, b, s) {
  const S = a_.copy(up.position).applyQuaternion(pq).add(pp),
    d = b_.copy(T).sub(S),
    L0 = d.length() || 1e-4,
    L = clamp(L0, Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(0.62)), (a + b) * 0.9995);
  d.divideScalar(L0);
  const p = c_.copy(pole).addScaledVector(d, -pole.dot(d));
  if (p.lengthSq() < 1e-6) p.set(0, 0.01, 1);
  p.normalize();
  const ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1),
    sa = Math.sqrt(1 - ca * ca);
  X_.crossVectors(p, d).multiplyScalar(s).normalize();
  d_.copy(d)
    .multiplyScalar(a * ca)
    .addScaledVector(p, a * sa);
  Y_.copy(d_).multiplyScalar(-1 / a);
  Z_.crossVectors(X_, Y_);
  q1.setFromRotationMatrix(m_.makeBasis(X_, Y_, Z_));
  up.quaternion.copy(qi.copy(pq).invert()).multiply(q1);
  Y_.copy(d).multiplyScalar(-L).add(d_).normalize();
  Z_.crossVectors(X_, Y_);
  q2.setFromRotationMatrix(m_.makeBasis(X_, Y_, Z_));
  lo.quaternion.copy(qi.copy(q1).invert()).multiply(q2);
  return L0 - L;
}

export const KNEE = V(),
  ELB = V(),
  T_ = V(),
  foot_ = new Q4(),
  e_ = new THREE.Euler();

export function leg(B, L, x, y, z, pitch, out) {
  const s = L ? 1 : -1;
  KNEE.set(s * (0.06 + out * 0.5), 0.05, 1);
  const SL = M.sl;
  if (SL) {
    y += z * SL[0] + x * SL[1];
    pitch += Math.atan(SL[0]) * 0.9;
  }
  T_.set(x, y, z);
  const over = reach(
    L ? B.lL : B.lR,
    L ? B.sL : B.sR,
    pose.hq,
    pose.hp,
    T_,
    KNEE,
    -(L ? B.sL : B.sR).position.y,
    -(L ? B.tL : B.tR).position.y,
    1,
  );
  const f = L ? B.tL : B.tR;
  if (f)
    f.quaternion
      .copy(q2)
      .invert()
      .multiply(foot_.setFromEuler(e_.set(-pitch, s * out, SL ? Math.atan(SL[1]) : 0, "YXZ")));
  return over;
}

export function hand(B, L, x, y, z, px, py, pz) {
  ELB.set(L ? px : -px, py, pz);
  T_.set(x, y, z);
  return reach(
    L ? B.aL : B.aR,
    L ? B.fL : B.fR,
    pose.cq,
    pose.cp,
    T_,
    ELB,
    -(L ? B.fL : B.fR).position.y,
    -(L ? B.gL : B.gR).position.y,
    -1,
  );
}

// ---------- walking and running, from measured human gait ----------
// one row per speed (m/s): trunk lean, pelvis turn, pelvis list, shoulder turn, arm forward, arm back, elbow, elbow play, knee bend in the swing, thigh lift, rise and fall of the pelvis (cm), sideways sway (cm)
// walking after Inman, Perry and Murray, running after Novacheck and Dorn. Turns are to each side of the middle, in degrees. tests/e2e/gait.spec.js compares the result with the published ranges
const GAIT = [
    [0, 0, 1, 1, 1, 4, 5, 10, 2, 30, 14, 0.3, 1],
    [0.8, 1, 3, 3, 3, 11, 15, 13, 10, 56, 24, 1.2, 2.2],
    [1.4, 2, 4, 4.5, 5, 16, 25, 16, 20, 63, 30, 2, 2.1],
    [2, 3.5, 5, 5, 6, 22, 33, 26, 26, 68, 35, 2.5, 1.7],
    [2.7, 5.5, 5, 5, 7, 24, 36, 84, 18, 86, 40, 3.3, 1],
    [3.4, 6.5, 6, 5, 8, 26, 40, 90, 22, 95, 46, 3.4, 0.9],
    [5, 8, 8, 5, 9, 36, 52, 92, 28, 110, 55, 2.9, 0.7],
    [7.4, 9.5, 9, 5, 10, 48, 62, 92, 36, 124, 71, 2.2, 0.5],
    [9, 10.5, 10, 5, 11, 54, 68, 92, 40, 130, 75, 2, 0.5],
  ],
  DEG = Math.PI / 180;

const G_ = new Float32Array(13),
  GA = new Float32Array(13);

function gaitAt(v, O = G_) {
  let i = 1;
  while (i < GAIT.length - 1 && GAIT[i][0] < v) i++;
  const a = GAIT[i - 1],
    b = GAIT[i],
    k = clamp((v - a[0]) / (b[0] - a[0]), 0, 1);
  for (let j = 0; j < 13; j++) O[j] = lerp(a[j], b[j], k);
  return O;
}

const W_ = {
    v: 0,
    T: 1,
    D: 0.6,
    r: 0,
    way: 1,
    front: 0.4,
    p0: 0.3,
    p1: -0.6,
    big: 1,
    drop: 0,
    base: 0.94,
    a: 0.43,
    b: 0.43,
    sx: 0.09,
    sy: 0,
    g: G_,
  },
  S0 = V(),
  S1 = V(),
  hq_ = new Q4(),
  E3 = new THREE.Euler();

// the foot on the ground: heel strike, flat, then a roll over the ball. q = 0 to 1 through the stance -> [forward, height of the ankle, pitch]
function sole(pt, z, o) {
  const piv = pt > 0 ? -0.05 : 0.1,
    c = Math.cos(pt),
    s = Math.sin(pt),
    oy = ANK - 0.012;
  o[0] = z + piv - piv * c - oy * s;
  o[1] = 0.012 + oy * c - piv * s;
  o[2] = pt;
  return o;
} // toes up: it turns on the heel; heel up: on the ball

function stance(q, o) {
  const W = W_,
    pt = q < 0.21 ? W.p0 * (1 - S3(0, 0.21, q)) : W.p1 * S3(lerp(0.5, 0.32, W.r), 1, q) ** 1.3;
  return sole(pt, W.front - W.way * q, o);
}

// where the pelvis is at phase t (0 = left foot lands), and the hip socket of one side
function pelvis(t, P, Q, crouch, sl) {
  const W = W_,
    g = W.g,
    mid = t - Math.PI * W.D,
    b = W.big,
    turn = -Math.cos(t - 0.12) * g[2] * DEG,
    list = Math.cos(mid) * g[3] * DEG;
  P.set(
    Math.cos(mid) * g[12] * 0.01,
    W.base - W.drop + Math.cos(2 * mid) * g[11] * 0.01 * lerp(1, -1, W.r) * lerp(b, 1, W.r) - crouch * 0.2,
    0,
  );
  Q.setFromEuler(E3.set(g[1] * 0.4 * DEG, turn, list, "YXZ"));
  return P;
}

function socket(t, left, S, crouch) {
  pelvis(t, S1, hq_, crouch);
  return S.set(left ? W_.sx : -W_.sx, W_.sy, 0)
    .applyQuaternion(hq_)
    .add(S1);
}

// thigh and knee angles that put the ankle at (z, y) below socket S, seen from the side
function solve(S, A, o) {
  const W = W_,
    dz = A[0] - S.z,
    dy = A[1] - S.y,
    L = clamp(Math.hypot(dz, dy), Math.abs(W.a - W.b) + 0.05, (W.a + W.b) * 0.9995);
  o[0] = Math.atan2(dz, -dy) + Math.acos(clamp((W.a * W.a + L * L - W.b * W.b) / (2 * W.a * L), -1, 1));
  o[1] = Math.PI - Math.acos(clamp((W.a * W.a + W.b * W.b - L * L) / (2 * W.a * W.b), -1, 1));
  return o;
}

const A0 = [0, 0, 0],
  A1 = [0, 0, 0],
  B0 = [0, 0],
  B1 = [0, 0],
  C0 = [0, 0],
  C1 = [0, 0],
  herm = (p, m, q, n, s) => {
    const a = s * s,
      c = a * s;
    return (2 * c - 3 * a + 1) * p + (c - 2 * a + s) * m + (3 * a - 2 * c) * q + (c - a) * n;
  },
  hump = (s, a, b) => (s / (a / (a + b))) ** a * ((1 - s) / (b / (a + b))) ** b;

// the free leg: it leaves the ground at the angles and angular speeds the planted leg had, the hip drives the thigh through, the knee folds and unfolds, and it lands at the angles the next stance needs
function swing(s, t, left, crouch, o) {
  const W = W_,
    g = W.g,
    D = W.D,
    e = 0.004,
    ph = (u) => (left ? u * TAU : u * TAU + Math.PI),
    kd = (1 - D) / e;
  solve(socket(ph(D), left, S0, crouch), stance(1, A0), B0);
  solve(socket(ph(D - e), left, S0, crouch), stance(1 - e / D, A1), C0);
  const pOff = A0[2];
  solve(socket(ph(0), left, S0, crouch), stance(0, A0), B1);
  solve(socket(ph(e), left, S0, crouch), stance(e / D, A1), C1);
  const pOn = A0[2];
  const m0 = clamp((B0[0] - C0[0]) * kd, -0.9, 3),
    m1 = clamp((C1[0] - B1[0]) * kd, -2.6, 0.6),
    n0 = clamp((B0[1] - C0[1]) * kd, -2.4, 7),
    n1 = clamp((C1[1] - B1[1]) * kd, -2.6, 2.6),
    sk = lerp(0.42, 0.4, W.r),
    a = lerp(2, 2.2, W.r),
    b = (a * (1 - sk)) / sk;
  let th = herm(B0[0], m0, B1[0], m1, s),
    kn = herm(B0[1], n0, B1[1], n1, s);
  const kp = herm(B0[1], n0, B1[1], n1, sk),
    tp = herm(B0[0], m0, B1[0], m1, 0.72);
  kn += hump(s, a, b) * Math.max(0, g[9] * DEG - kp);
  th += hump(s, 3.4, 2 * lerp(1, 1.1, W.r)) * Math.max(0, g[10] * DEG - tp);
  {
    const f = Math.min(B1[1], B0[1], lerp(0.1, 0.3, W.r)) * 0.9,
      d = kn - f;
    kn = Math.min(2.45, f + (d > 0.12 ? d : d > -0.12 ? (d + 0.12) ** 2 / 0.48 : 0));
  }
  socket(t, left, S0, crouch);
  const sh = th - kn,
    z = S0.z + W.a * Math.sin(th) + W.b * Math.sin(sh);
  let y = S0.y - W.a * Math.cos(th) - W.b * Math.cos(sh);
  const mid = lerp(0.02, sh * 0.72, W.r * 0.8),
    pt = s < 0.5 ? lerp(pOff, mid, S3(0, 0.5, s)) : lerp(mid, pOn, S3(0.5, 1, s)),
    toe = y - Math.max(ANK * Math.cos(pt) - 0.1 * Math.sin(pt) - 0.01, ANK * Math.cos(pt) + 0.07 * Math.sin(pt) - 0.01),
    low = lerp(0.03, 0.05, W.r) * hump(s, lerp(0.5, 0.7, W.r), 1.2),
    d = toe - low;
  y +=
    (d < -0.03 ? -d : d < 0.03 ? (0.03 - d) ** 2 / 0.12 : 0) * S3(0, lerp(0.055, 0.12, W.r), s) * (1 - S3(0.86, 1, s));
  o[0] = z;
  o[1] = y;
  o[2] = pt;
  return o; // the toe always clears the ground
}

// how far ahead the foot lands, and how low the pelvis must ride: chosen so that landing and push-off stretch the leg equally
function need(q, u, lx, full) {
  socket(u * TAU, 1, S0, 0);
  stance(q, A0);
  const dx = lx - S0.x,
    dz = A0[0] - S0.z;
  return S0.y - A0[1] - Math.sqrt(Math.max(0.01, full * full - dz * dz - dx * dx));
}

function balance(lx, full) {
  const W = W_,
    bent = full * 0.962,
    soft = full * lerp(0.998, 0.976, W.r);
  let lo = 0.25,
    hi = 0.5;
  for (let i = 0; i < 6; i++) {
    const f = (lo + hi) / 2;
    W.front = W.way * f;
    if (need(0, 0, lx, soft) > need(1, W.D, lx, bent)) hi = f;
    else lo = f;
  }
  W.front = (W.way * (lo + hi)) / 2;
  W.drop = Math.max(
    0,
    need(0, 0, lx, soft),
    need(1, W.D, lx, bent),
    need(0.6, 0.6 * W.D, lx, full),
    need(0.78, 0.78 * W.D, lx, full),
    need(0.9, 0.9 * W.D, lx, full * 0.985),
  );
} // at push-off the knee has already begun to bend

const FL = [0, 0, 0],
  FR = [0, 0, 0];

function back(u, W, o) {
  // walking backwards: short steps, landing on the ball of the foot, leaving from the heel
  const P = (q) => -0.3 * (1 - S3(0, 0.3, q)) + 0.16 * S3(0.7, 1, q),
    Z = (q) => W.way * q - W.front;
  if (u <= W.D) return sole(P(u / W.D), Z(u / W.D), o);
  const s = (u - W.D) / (1 - W.D),
    k = W.v * W.T * (1 - W.D);
  sole(0.16, Z(1), A0);
  sole(-0.3, Z(0), A1);
  o[0] = herm(A0[0], k * 0.8, A1[0], k * 0.8, s);
  o[1] = lerp(A0[1], A1[1], S3(0, 1, s)) + 0.085 * hump(s, 1.6, 1.9);
  o[2] = lerp(0.16, -0.3, S3(0.1, 0.9, s));
  return o;
}

// feet stay where they were put down, also while turning, starting and stopping: x.root = [x, z, heading] of the body
function plant(o, L, u, f, hx, x, v_) {
  const W = W_,
    K = (o.userData.feet ||= [
      { x: 0, z: 0 },
      { x: 0, z: 0 },
    ])[L],
    R = x.root;
  if (!R) return hx;
  const k = o.scale.y,
    c = Math.cos(R[2]),
    n = Math.sin(R[2]),
    zs = v_ < 0 ? (W.way * u) / W.D - W.front : W.front - (W.way * u) / W.D,
    wx = R[0] + (hx * c + zs * n) * k,
    wz = R[1] + (-hx * n + zs * c) * k; // the sole is what stays, not the ankle: that travels over it as the heel rises
  if (u <= W.D) {
    if (!K.on || K.u > u + 0.2) {
      K.on = 1;
      if (K.still) {
        K.px = K.ax;
        K.pz = K.az;
      } else {
        K.px = wx + K.x * (K.u === undefined ? 0 : 1);
        K.pz = wz + K.z * (K.u === undefined ? 0 : 1);
      }
    }
    let ox = K.px - wx,
      oz = K.pz - wz;
    const l = Math.hypot(ox, oz),
      m = (K.still || Math.abs(x.ax || 0) > 3 ? 0.3 : 0.13) * k;
    if (l > m) {
      ox *= m / l;
      oz *= m / l;
      K.px = wx + ox;
      K.pz = wz + oz;
    }
    K.x = ox;
    K.z = oz;
  } else {
    K.on = K.still = 0;
    const q = 1 - S3(0, 0.75, (u - W.D) / (1 - W.D)),
      d = K.q > 0 ? Math.min(1, q / K.q) : q;
    K.x *= d;
    K.z *= d;
    K.q = q;
  }
  if (u <= W.D) K.q = 1;
  K.u = u;
  const dx = K.x / k,
    dz = K.z / k;
  f[0] += dx * n + dz * c;
  hx += dx * c - dz * n;
  K.ax = R[0] + (hx * c + f[0] * n) * k;
  K.az = R[1] + (-hx * n + f[0] * c) * k;
  K.h = f[1] - ANK;
  K.pt = f[2];
  K.t = 0;
  K.yaw = R[2];
  return hx;
}

function walk(B, o, t, v, x) {
  const W = W_,
    av = (W.v = Math.abs(v)),
    r = (W.r = v < 0 ? 0 : S3(1.95, 2.9, av)),
    g = (W.g = gaitAt(av)),
    big = (W.big = clamp(av / 1.4, 0, 1)),
    cr = x.crouch || 0,
    H = B.hip;
  W.T = TAU / gait(v * o.scale.y);
  W.a = -B.sL.position.y;
  W.b = -B.tL.position.y;
  W.way = Math.min(av * W.T * (0.62 - 0.18 * r), (1 - 0.03 * r) * (W.a + W.b)) * (v < 0 ? 0.92 : 1);
  W.D = W.way / Math.max(0.05, av * W.T);
  W.front = W.way * 0.4;
  W.p0 = lerp(0.36, 0.1, r) * big;
  W.p1 = -lerp(1, 1.2, r) * clamp(av * 0.8, 0.2, 1);
  W.sx = Math.abs(B.lL.position.x);
  W.sy = B.lL.position.y;
  W.base = 0.957 - 0.012 * r;
  W.drop = 0;
  const lx = lerp(0.085, 0.05, r) * (v < 0 ? 1.15 : 1),
    full = (W.a + W.b) * 0.9945;
  if (v >= 0) balance(lx, full);
  else {
    W.front = W.way / 2;
    W.drop = Math.max(0.015, W.base + W.sy - ANK - Math.sqrt(full * full - (W.front + 0.02) ** 2));
  } // the pelvis is as low as the longest reach of a step asks for, and no lower
  t = ((t % TAU) + TAU) % TAU;
  const u = t / TAU,
    u2 = (u + 0.5) % 1;
  pelvis(t, H.position, H.quaternion, cr);
  H.rotation.setFromQuaternion(H.quaternion, "YXZ");
  const turn = H.rotation.y,
    list = H.rotation.z;
  for (let L = 1; L >= 0; L--) {
    const q = L ? u : u2,
      f = L ? FL : FR;
    v < 0 ? back(q, W, f) : q <= W.D ? stance(q / W.D, f) : swing((q - W.D) / (1 - W.D), t, L, cr, f);
  }
  // the shoulders turn against the pelvis a little later, the head cancels both and stays level
  const up = v < 0 ? 0 : 0.32 * S3(1.45, 1.8, av) * (1 - S3(2.7, 3.2, av)),
    ga = up > 0.001 ? gaitAt(av + up, GA) : g,
    ra = v < 0 ? 0 : S3(1.95, 2.9, av + up);
  /* going over to a run, arms and shoulders are already running while the feet still walk */ const lagT = lerp(
      0.42,
      0.22,
      ra,
    ),
    thor = Math.cos(t - 0.12 - lagT) * ga[4] * DEG,
    lean = clamp((x.ax || 0) * 0.02, -0.16, 0.2),
    cx = g[1] * 0.6 * DEG * (v < 0 ? -0.3 : 1) + lean + cr * 0.35,
    bobv = -Math.sin(2 * (t - Math.PI * W.D));
  B.chest.rotation.set(cx, thor - turn, -list * 1.12, "YXZ");
  B.head.rotation.set(-H.rotation.x - cx + 0.03 + bobv * 0.006, -thor * 0.94 + (x.look || 0), list * 0.1, "YXZ");
  frame(B);
  if (M.sl) {
    H.position.y -= Math.abs(M.sl[0]) * 0.3 + Math.abs(M.sl[1]) * 0.09;
    B.chest.rotation.x += clamp(M.sl[0] * 0.45, -0.12, 0.3);
    frame(B);
  }
  const ha = plant(o, 1, u, FL, lx + H.position.x * 0.15, x, v),
    hb = plant(o, 0, u2, FR, -lx + H.position.x * 0.15, x, v),
    over = Math.max(leg(B, 1, ha, FL[1], FL[0], FL[2], 0.1), leg(B, 0, hb, FR[1], FR[0], FR[2], 0.1));
  if (over > 0.004) {
    H.position.y -= Math.min(0.05, over - 0.004);
    frame(B);
    leg(B, 1, ha, FL[1], FL[0], FL[2], 0.1);
    leg(B, 0, hb, FR[1], FR[0], FR[2], 0.1);
  }
  keep(o, 1, ha, FL[1], FL[0], FL[2], 0.1);
  keep(o, 0, hb, FR[1], FR[0], FR[2], 0.1);
  // each arm swings from the shoulder; the elbow follows a moment later, the wrist later still
  const m = ((ga[6] - ga[5]) / 2) * DEG,
    amp = ((ga[6] + ga[5]) / 2) * DEG,
    l1 = lerp(0.2, 0.16, ra),
    l2 = l1 + lerp(0.5, 0.34, ra),
    l3 = l2 + lerp(0.55, 0.4, ra),
    wr = lerp(5, 9, ra) * DEG * big;
  for (const [L, s] of [
    [1, 1],
    [0, -1],
  ]) {
    const U = L ? B.aL : B.aR,
      F = L ? B.fL : B.fR,
      K = L ? B.gL : B.gR,
      c = Math.cos(t - l1) * s,
      e = Math.cos(t - l2) * s,
      w = Math.cos(t - l3) * s;
    U.rotation.set(m + c * amp, 0, s * lerp(0.075, 0.2, ra));
    F.rotation.set(
      -Math.max(0.05, ga[7] * DEG - e * ga[8] * DEG * 0.5),
      0,
      -s * lerp(0.05, lerp(0.2, -0.2, 0.5 + 0.5 * e), ra),
    );
    /* in front the fist comes in towards the middle but never past it; behind, the forearm passes beside the hip, not through it */ if (
      K
    )
      K.rotation.set(-0.06 + w * wr, 0, s * (0.04 - w * wr * 0.25));
  }
  curl(B, lerp(0.42, 1.25, ra)); // relaxed fingers when walking, a loose fist when running
}

// standing: each foot keeps its place on the ground; when the body has moved or turned away from it, it takes a small step, one foot at a time
let QUICK = 0; // in a fight the steps are quicker and a foot waits a little longer before it moves

function stay(o, L, hx, hz, x, r) {
  const F = (o.userData.feet ||= [
      { x: 0, z: 0 },
      { x: 0, z: 0 },
    ]),
    K = F[L],
    R = x.root,
    k = o.scale.y;
  r[0] = hx;
  r[1] = ANK;
  r[2] = hz;
  r[3] = 0;
  if (!R) return r;
  const c = Math.cos(R[2]),
    n = Math.sin(R[2]),
    wx = R[0] + (hx * c + hz * n) * k,
    wz = R[1] + (-hx * n + hz * c) * k;
  if (K.ax === undefined || Math.hypot(K.ax - wx, K.az - wz) > 0.9) {
    K.ax = wx;
    K.az = wz;
    K.h = K.pt = 0;
    K.t = 0;
    K.yaw = R[2];
  }
  let dy = R[2] - K.yaw;
  dy -= Math.round(dy / TAU) * TAU;
  const off = Math.hypot(K.ax - wx, K.az - wz);
  if (
    !K.t &&
    !(F[1 - L].t > 0 && F[1 - L].t < 0.8) &&
    (off > (QUICK ? 0.13 : 0.075) || K.h > 0.012 || Math.abs(dy) > (QUICK ? 0.7 : 0.45))
  ) {
    K.t = 1e-4;
    K.fx = K.ax;
    K.fz = K.az;
    K.fh = K.h;
    K.fp = K.pt;
  }
  let yaw = -dy;
  if (K.t > 0) {
    K.t = Math.min(1, K.t + M.dt / (QUICK ? 0.15 : 0.3));
    const q = QUICK ? S3(0.12, 0.9, K.t) : S3(0, 1, K.t);
    K.ax = lerp(K.fx, wx, q);
    K.az = lerp(K.fz, wz, q);
    K.h =
      K.fh * (1 - q) +
      (QUICK
        ? 0.085 * Math.sin(Math.PI * K.t) ** 0.6
        : 0.05 * Math.sin(Math.PI * K.t) * clamp(off * 6 + Math.abs(dy), 0.2, 1));
    K.pt = K.fp * (1 - q) - 0.25 * Math.sin(Math.PI * K.t) * (1 - K.t);
    yaw *= 1 - q;
    if (K.t >= 1) {
      K.t = K.h = K.pt = 0;
      K.yaw = R[2];
      yaw = 0;
    }
  }
  const dx = (K.ax - R[0]) / k,
    dz = (K.az - R[1]) / k;
  r[0] = dx * c - dz * n;
  r[2] = dx * n + dz * c;
  r[1] = ANK + K.h;
  r[3] = K.pt;
  r[4] = yaw;
  K.on = 0;
  K.still = 1;
  K.x = K.z = 0;
  return r;
}

const ST = [0, 0, 0, 0, 0];

export function footing(B, o, x) {
  frame(B);
  for (const L of [1, 0]) {
    stay(o, L, L ? 0.095 : -0.095, L ? 0.015 : -0.01, x, ST);
    const out = 0.16 + (L ? 1 : -1) * (ST[4] || 0);
    leg(B, L, ST[0], ST[1], ST[2], ST[3], out);
    keep(o, L, ST[0], ST[1], ST[2], ST[3], out);
  }
}

export function pin(B, o, L, hx, hz, x, up, pitch, out) {
  QUICK = 1;
  stay(o, L, hx, hz, x, ST);
  QUICK = 0;
  const a = out + (L ? 1 : -1) * (ST[4] || 0);
  leg(B, L, ST[0], ST[1] + up, ST[2], ST[3] + pitch, a);
  keep(o, L, ST[0], ST[1] + up, ST[2], ST[3] + pitch, a);
} // the foot is nailed to the ground; the body moves above it (after Neko Animator's foot pins)

function keep(o, L, ...a) {
  const u = o.userData;
  (u.fs ||= [])[L] = a;
  u.fsOn = 1;
} // where the feet must be when everything else has been blended

function stand(B, o, t, x, later) {
  // weight on one leg, then the other; breathing; eyes wander
  const id = (o.userData.id ??= Math.random() * 40),
    q = t + id,
    s = Math.tanh(Math.sin(q * 0.33) * 4),
    br = Math.sin(q * 1.55),
    H = B.hip,
    f = x.fight ? 1 : 0;
  H.position.set(
    s * 0.032 * (1 - f),
    0.936 - f * 0.05 + br * 0.003 + (f ? Math.abs(Math.sin(q * 4.2)) * 0.012 : 0) - (x.crouch || 0) * 0.24,
    f * 0.02,
  );
  H.rotation.set(f * 0.05, f * -0.35, s * 0.035 * (1 - f), "YXZ");
  if (M.sl) H.position.y -= Math.abs(M.sl[1]) * 0.1 + Math.abs(M.sl[0]) * (0.02 + f * 0.2);
  B.chest.rotation.set(0.015 + br * 0.012 + f * 0.1 + (x.crouch || 0) * 0.4, f * 0.1, -s * 0.05 * (1 - f), "YXZ");
  B.head.rotation.set(-f * 0.06, f * 0.25 + (1 - f) * Math.sin(q * 0.21) * Math.sin(q * 0.13) * 0.5, 0, "YXZ");
  frame(B);
  if (f) {
    if (later || x.atk) {
      leg(B, 1, 0.12, ANK, 0.2, 0, 0.15);
      leg(B, 0, -0.13, ANK + 0.03, -0.22, -0.3, 0.5);
    } else {
      pin(B, o, 1, 0.12, 0.2, x, 0, 0, 0.15);
      pin(B, o, 0, -0.13, -0.22, x, 0.03, -0.3, 0.5);
    }
  } else if (!later) footing(B, o, x);
  if (f) {
    const j = Math.sin(q * 4.2) * 0.012;
    hand(B, 1, 0.12, 1.4 + j, 0.36, 0.7, -1, -0.2);
    hand(B, 0, -0.12, 1.37 - j, 0.27, 0.7, -1, -0.2);
  } else
    for (const [L, k] of [
      [1, 1],
      [0, -1],
    ]) {
      const sw = Math.sin(q * 0.9 + k) * 0.012;
      (L ? B.aL : B.aR).rotation.set(0.05 + br * 0.012 + sw - s * k * 0.02, 0, k * (0.085 + br * 0.008));
      (L ? B.fL : B.fR).rotation.set(-0.24 - sw * 2, 0, -k * 0.06);
      const h = L ? B.gL : B.gR;
      if (h) h.rotation.set(-0.08, 0, 0);
    }
  curl(B, f ? 1.5 : 0.42);
}

// ---------- strikes. rows: time, fist (or foot) position, twist of the shoulders, bend forward, pelvis forward, elbow direction. T = the target. ----------
export const GR = [-0.14, 1.38, 0.27],
  GL = [0.13, 1.4, 0.35];

// ---------- eating and drinking: E = { k: fork spoon hand stick glass, u: 0-1 within one bite, at: the plate, tool, hold: plate in the left hand } ----------
const mo = V(),
  fd = V(),
  tp = V(),
  dr = V(),
  d0 = V(),
  d1 = V(),
  UP = V(0, 1, 0),
  hw = new Q4();

export function dine(B, o, E) {
  const s = 1 / o.scale.y,
    u = E.u,
    up = S3(0.32, 0.57, u) * (1 - S3(0.72, 0.95, u)),
    dig = Math.sin(clamp((u - 0.1) / 0.2, 0, 1) * Math.PI),
    glass = E.k === "glass",
    nod = S3(0.5, 0.6, u) * (1 - S3(0.68, 0.8, u)),
    chew = u > 0.7 || u < 0.22 ? 1 : 0;
  fd.set(E.at[0] * s, E.at[1] * s, E.at[2] * s);
  B.chest.rotation.x += 0.1 + up * (glass ? -0.02 : 0.1);
  B.head.rotation.x = lerp(glass ? 0.12 : 0.3, glass ? -0.1 : 0.1, up) + nod * (glass ? -0.12 : 0.05);
  B.head.rotation.y *= 1 - up;
  B.head.rotation.z = 0;
  frame(B);
  hw.copy(pose.cq).multiply(B.head.quaternion);
  mo.copy(B.head.position)
    .applyQuaternion(pose.cq)
    .add(pose.cp)
    .add(tp.set(0, 0.043, 0.132).applyQuaternion(hw)); // the lips
  o.userData.chew = chew && !(o.userData.say > 0.05) ? 0.16 + 0.16 * Math.sin(u * E.T * 11) : 0;
  o.userData.bite = nod;
  if (glass) {
    const g = tp.copy(fd).lerp(dr.set(mo.x - 0.004, mo.y - 0.088, mo.z + 0.035), up);
    g.y += Math.sin(up * Math.PI) * 0.02;
    const tilt = S3(0.55, 0.63, u) * (1 - S3(0.7, 0.77, u)) * lerp(1.15, 0.5, E.left / E.n);
    g.y += tilt * 0.022;
    g.z += tilt * 0.03;
    E.tool.position.copy(g);
    E.tool.rotation.set(-tilt, 0, 0);
    hand(B, 0, g.x - 0.052, g.y + 0.055, g.z + 0.012, 0.7, -1, -0.1);
    fingers(o, 0.5, 1.25);
  } else {
    const h = E.k === "hand";
    d0.set(-0.3, 0.85, h ? -0.32 : -0.42).normalize();
    d1.set(-0.5, h ? -0.34 : -0.1, 0.72).normalize();
    dr.copy(d0)
      .lerp(d1, S3(0.36, 0.56, u) * (1 - S3(0.74, 0.95, u)))
      .normalize();
    const a = u * 9;
    tp.set(fd.x + Math.cos(a) * 0.035, fd.y + 0.035 - dig * 0.022, fd.z + Math.sin(a) * 0.035).lerp(mo, up);
    tp.z += Math.sin(up * Math.PI) * 0.045;
    tp.y += Math.sin(up * Math.PI) * 0.012;
    const l = h ? 0.062 : 0.125;
    E.tool.position.copy(tp);
    E.tool.quaternion.setFromUnitVectors(UP, dr);
    hand(B, 0, tp.x + dr.x * l, tp.y + dr.y * l, tp.z + dr.z * l, 0.75, -1, -0.15);
    fingers(o, 0.5, h ? 1.35 : 1.8);
  }
  if (E.hold) hand(B, 1, fd.x + 0.03, fd.y - 0.035, fd.z - 0.02, 0.6, -1, -0.2);
  else hand(B, 1, fd.x + 0.23, fd.y + 0.0, fd.z - 0.1, 0.8, -0.7, -0.2);
}

// ---------- being hit: damped springs in the back and neck ----------
export function hitReact(o, lx, lz, k, high) {
  const h = (o.userData.hr ||= { x: 0, vx: 0, y: 0, vy: 0, n: 0, vn: 0 });
  h.vx += (high ? lz * 0.55 : -lz * 0.9) * k;
  h.vy += (Math.abs(lx) > 0.2 ? lx : Math.random() < 0.5 ? -0.7 : 0.7) * k * 0.8;
  h.vn += lz * k * (high ? 1.5 : 0.3);
  feel(o, "pain", 0.5 + k * 0.4);
}

function springs(B, o) {
  const h = o.userData.hr;
  if (!h) return;
  const n = Math.max(1, Math.round(M.dt * 120)),
    dt = M.dt / n;
  for (let i = 0; i < n; i++) {
    for (const [p, v, w, z] of [
      ["x", "vx", 11, 0.42],
      ["y", "vy", 12, 0.4],
      ["n", "vn", 15, 0.35],
    ]) {
      h[v] += (-w * w * h[p] - 2 * z * w * h[v]) * dt;
      h[p] = clamp(h[p] + h[v] * dt, -0.9, 0.9);
    }
  }
  if (Math.abs(h.x) + Math.abs(h.y) + Math.abs(h.n) + Math.abs(h.vx) * 0.05 < 0.004) {
    o.userData.hr = null;
    return;
  }
  B.chest.quaternion.multiply(q1.setFromEuler(e_.set(h.x, h.y, h.y * 0.25, "YXZ")));
  B.head.quaternion.multiply(q1.setFromEuler(e_.set(h.n, h.y * 0.7, 0, "YXZ")));
}

// ---------- blending between one way of moving and the next ----------
const BN = ["hip", "chest", "head", "aL", "fL", "aR", "fR", "lL", "sL", "tL", "lR", "sR", "tR"];

export function snap(o) {
  const u = o.userData,
    B = u.B,
    s = (u.snap ||= { q: BN.map(() => new Q4()), p: V() });
  BN.forEach((n, i) => B[n] && s.q[i].copy(B[n].quaternion));
  s.p.copy(B.hip.position);
}

export function blend(o, sec) {
  const u = o.userData,
    B = u.B;
  if (!(u.bt > 0)) return;
  u.bt -= M.dt / sec;
  const k = clamp(1 - u.bt, 0, 1),
    e = k * k * (3 - 2 * k);
  if (e >= 1) return;
  BN.forEach((n, i) => {
    const b = B[n];
    if (b) {
      q1.copy(b.quaternion);
      b.quaternion.copy(u.snap.q[i]).slerp(q1, e);
    }
  });
  a_.copy(B.hip.position);
  B.hip.position.copy(u.snap.p).lerp(a_, e);
}

export function begin(o, key) {
  const u = o.userData;
  u.fsOn = 0;
  if (u.key !== key) {
    if (u.key !== undefined) {
      snap(o);
      u.bt = 1;
      u.slow = /^walk/.test(u.key) && /^idle/.test(key) ? 0.3 : /^idle/.test(u.key) && /^idle/.test(key) ? 0.35 : 0;
    }
    u.key = key;
  }
}

export const finish = (o, sec = 0.16) => {
  const u = o.userData,
    B = u.B,
    mix = u.bt > 0;
  springs(B, o);
  blend(o, u.slow || sec);
  if (mix && u.fsOn && u.fs[0] && u.fs[1]) {
    frame(B);
    leg(B, 1, ...u.fs[1]);
    leg(B, 0, ...u.fs[0]);
  }
  hang(o);
  face(o, M.dt);
};

// long hair is a pendulum on the back of the head: it lags behind every turn and stop, hangs straight down, and streams back in the wind
function hang(o) {
  const u = o.userData,
    B = u.B,
    h = B.hr;
  if (!h) return;
  // the place in this step, not in the last picture: that lies between two steps, and the hair would be torn about
  const q = o.parent?.parent?.parent ? o.parent : o, // in a vehicle the vehicle moves
    { x, y, z } = q.position,
    yaw = q.rotation.y,
    P = (u.hp ||= { x, y, z, vx: 0, vz: 0, vy: 0, a: 0, b: 0, da: 0, db: 0 }),
    dt = Math.max(M.dt, 0.001),
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    vx = (x - P.x) / dt,
    vz = (z - P.z) / dt,
    vy = (y - P.y) / dt;
  P.x = x;
  P.y = y;
  P.z = z;
  if (Math.hypot(vx, vz, vy) > 60) {
    P.vx = P.vz = P.vy = 0;
    return;
  }
  const ax = clamp((vx - P.vx) / dt, -25, 25),
    az = clamp((vz - P.vz) / dt, -25, 25),
    ay = clamp((vy - P.vy) / dt, -20, 20);
  P.vx += (vx - P.vx) * 0.5;
  P.vz += (vz - P.vz) * 0.5;
  P.vy += (vy - P.vy) * 0.5;
  const l = Math.hypot(c, s) || 1,
    fz = (ax * s + az * c) / l,
    fx = (ax * c - az * s) / l,
    v = (P.vx * s + P.vz * c) / l,
    tilt = B.hip.rotation.x + B.chest.rotation.x + B.head.rotation.x; // forces in the body's own frame
  const w2 = (9.81 + ay * 0.5) / 0.26,
    wind = clamp(v * Math.abs(v) * 0.0035, -0.2, 1.15),
    n = Math.max(1, Math.ceil(dt / 0.012)),
    d = dt / n;
  for (let i = 0; i < n; i++) {
    P.da += (-w2 * (P.a - clamp(-tilt * 0.85 + wind, -0.12, 0.6)) + fz * 1.6 - 5.2 * P.da) * d;
    P.db += (-w2 * P.b - fx * 1.4 - 5.2 * P.db) * d;
    P.a = clamp(P.a + P.da * d, -0.1, 0.8);
    P.b = clamp(P.b + P.db * d, -0.35, 0.35);
  }
  if (P.a <= -0.1) P.da = Math.max(0, P.da);
  h.rotation.set(P.a, 0, P.b);
}

const curl = (B, a) => {
  if (B.kL) {
    B.kL.rotation.set(0, 0, -a);
    B.kR.rotation.set(0, 0, a);
  }
};

export const fingers = (o, l, r) => {
  const B = o.userData.B;
  if (B.gL) {
    B.gL.rotation.set(B.gL.rotation.x, 0, -l * 0.55);
    B.kL.rotation.set(0, 0, -l * 0.72);
    B.gR.rotation.set(B.gR.rotation.x, 0, r * 0.55);
    B.kR.rotation.set(0, 0, r * 0.72);
  }
};

// both hands on a gun held along the line of sight. x.pitch: + looks up, x.kick 0-1, x.hold 2 = rifle
export function aimAt(B, x) {
  const p = clamp(x.pitch || 0, -1, 1),
    k = x.kick || 0,
    rifle = x.hold === 2,
    yw = rifle ? -0.55 : -0.12,
    H = B.hip;
  H.rotation.y += yw * 0.45;
  B.chest.rotation.set(-p * 0.35 + 0.06, yw * 0.55, 0, "YXZ");
  B.head.rotation.set(-p * 0.5 + (rifle ? 0.1 : 0.04), -yw * 0.95, rifle ? -0.2 : -0.04, "YXZ");
  frame(B);
  const S = B.aR.position,
    y0 = pose.cp.y + S.y,
    c = Math.cos(p),
    n = Math.sin(p); // the line runs from the eye, through the sights
  const at = (L, side, along, up) => hand(B, L, side, y0 + up * c + along * n, along * c - up * n, 0.55, -1, -0.25);
  if (rifle) {
    at(0, -0.115, 0.39 - k * 0.05, 0.0 + k * 0.01);
    at(1, -0.075, 0.63 - k * 0.05, 0.03 + k * 0.02);
  } else {
    const a = 0.5 - k * 0.06;
    at(0, -0.035, a, 0.1 + k * 0.05);
    at(1, 0.012, a - 0.012, 0.078 + k * 0.05);
  }
}

export { walk, stand, frame };

export function air(B, vy, t) {
  const up = clamp(vy / 5, -1, 1),
    H = B.hip;
  H.position.set(0, 0.93, 0);
  H.rotation.set(0.12, 0, 0, "YXZ");
  B.chest.rotation.set(0.1 - up * 0.12, 0, 0);
  B.head.rotation.set(-0.1, 0, 0);
  frame(B);
  const f = S3(-1, 0.6, up);
  leg(B, 1, 0.1, lerp(0.16, 0.42, f), lerp(0.1, 0.2, f), lerp(0.1, -0.3, f), 0.1);
  leg(B, 0, -0.11, lerp(0.13, 0.3, f), lerp(-0.02, -0.22, f), lerp(0.05, -0.6, f), 0.15);
  const s = Math.sin(t * 7) * 0.04;
  hand(B, 1, 0.42, lerp(1.35, 1.2, f) + s, 0.15, 1, -0.3, -0.5);
  hand(B, 0, -0.42, lerp(1.35, 1.25, f) - s, 0.12, 1, -0.3, -0.5);
}
