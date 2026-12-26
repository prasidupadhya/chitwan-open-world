// A falling body and getting up again.

import { ANK, Q4, S3, V, X_, Z_, blend, c_, e_, frame, hand, leg, m_, qi, snap } from "./motion.js";
import { clamp, hyp, lerp } from "../world/world.js";

// ---------- a falling body ----------
const P0 = [
    [0, 0.95, 0],
    [0, 1.44, -0.01],
    [0, 1.7, 0.01],
    [0.2, 1.42, 0],
    [-0.2, 1.42, 0],
    [0.24, 1.15, 0],
    [-0.24, 1.15, 0],
    [0.245, 0.86, 0.01],
    [-0.245, 0.86, 0.01],
    [0.1, 0.92, 0],
    [-0.1, 0.92, 0],
    [0.1, 0.5, 0.01],
    [-0.1, 0.5, 0.01],
    [0.1, 0.09, 0],
    [-0.1, 0.09, 0],
  ],
  RAD = [0.12, 0.1, 0.1, 0.06, 0.06, 0.045, 0.045, 0.04, 0.04, 0.09, 0.09, 0.06, 0.06, 0.05, 0.05],
  MASS = [3, 3, 1.4, 1.6, 1.6, 0.7, 0.7, 0.5, 0.5, 2, 2, 1.2, 1.2, 0.8, 0.8];

const LINK = [
  [0, 1],
  [3, 4],
  [1, 3],
  [1, 4],
  [0, 9],
  [0, 10],
  [9, 10],
  [3, 9],
  [4, 10],
  [3, 10],
  [4, 9],
  [1, 9],
  [1, 10],
  [1, 2],
  [3, 5],
  [5, 7],
  [4, 6],
  [6, 8],
  [9, 11],
  [11, 13],
  [10, 12],
  [12, 14],
]
  .map(([a, b]) => [a, b, hyp(P0[a][0] - P0[b][0], P0[a][1] - P0[b][1], P0[a][2] - P0[b][2]), 0])
  .concat([
    [2, 0, 0.6, 1],
    [2, 3, 0.27, 1],
    [2, 4, 0.27, 1],
    [7, 3, 0.2, 1],
    [8, 4, 0.2, 1],
    [13, 9, 0.34, 1],
    [14, 10, 0.34, 1],
    [11, 12, 0.13, 1],
    [13, 14, 0.1, 1],
    [7, 0, 0.16, 1],
    [8, 0, 0.16, 1],
    [11, 1, 0.42, 1],
    [12, 1, 0.42, 1],
  ]);

export function ragdoll(o, vx, vy, vz, hit) {
  // starts from the pose the body is in. hit: { y, x, z } = push at that height
  const B = o.userData.B,
    G = o;
  G.updateMatrixWorld(true);
  const w = (b, x = 0, y = 0, z = 0) => V(x, y, z).applyMatrix4(B[b].matrixWorld),
    p = [
      w("hip"),
      w("chest", 0, 0.32, -0.01),
      w("head", 0, 0.18, 0.01),
      w("aL"),
      w("aR"),
      w("fL"),
      w("fR"),
      w("fL", 0, -0.29, 0.01),
      w("fR", 0, -0.29, 0.01),
      w("lL"),
      w("lR"),
      w("sL"),
      w("sR"),
      w("sL", 0, -0.41, 0),
      w("sR", 0, -0.41, 0),
    ],
    y0 = p[13].y - ANK;
  const R = (o.userData.rag = { p, q: p.map((a) => a.clone()), t: 0, still: 0, g: [] });
  const h = 1 / 90;
  p.forEach((a, i) => {
    const k = hit ? Math.exp(-(((a.y - y0 - hit.y) / 0.32) ** 2)) : 0,
      low = clamp((a.y - y0) / 1.5, 0.25, 1),
      j = (Math.random() - 0.5) * 0.5;
    R.q[i].set(
      a.x - (vx * low + (hit ? hit.x * k : 0) + j) * h,
      a.y - (vy * (hit ? 1 : low) + j * 0.3) * h,
      a.z - (vz * low + (hit ? hit.z * k : 0) + j) * h,
    );
  });
  o.userData.key = "rag";
  return R;
}

const QB = (X, Y, q) => {
    Z_.crossVectors(X, Y).normalize();
    X_.crossVectors(Y, Z_).normalize();
    return q.setFromRotationMatrix(m_.makeBasis(X_, Y, Z_));
  },
  hq = new Q4(),
  cq = new Q4(),
  tq = new Q4(),
  uq = new Q4(),
  x1 = V(),
  y1 = V(),
  z1 = V();

export function ragStep(o, ground, dt) {
  // returns true once the body lies still
  const R = o.userData.rag,
    { p, q } = R;
  if (R.still < 0.5 && R.t < 6) {
    R.t += dt;
    R.acc = Math.min(0.06, (R.acc || 0) + dt);
    const h = 1 / 90;
    let mv = 0;
    if (!(R.n = (R.n || 0) + 1) || R.n % 3 === 1 || !R.g.length)
      p.forEach((a, i) => (R.g[i] = ground(a.x, a.z, a.y + 0.4)));
    while (R.acc >= h) {
      R.acc -= h;
      mv = 0;
      p.forEach((a, i) => {
        const b = q[i],
          dx = (a.x - b.x) * 0.996,
          dy = (a.y - b.y) * 0.996,
          dz = (a.z - b.z) * 0.996;
        b.copy(a);
        a.x += dx;
        a.y += dy - 9.81 * h * h;
        a.z += dz;
        mv = Math.max(mv, dx * dx + dy * dy + dz * dz);
      });
      for (let it = 0; it < 7; it++) {
        for (const [i, j, L, min] of LINK) {
          const a = p[i],
            b = p[j],
            dx = b.x - a.x,
            dy = b.y - a.y,
            dz = b.z - a.z,
            d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
          if (min && d > L) continue;
          const f = (d - L) / d / (MASS[i] + MASS[j]),
            k = f * MASS[j],
            m = f * MASS[i];
          a.x += dx * k;
          a.y += dy * k;
          a.z += dz * k;
          b.x -= dx * m;
          b.y -= dy * m;
          b.z -= dz * m;
        }
        x1.copy(p[9]).sub(p[10]).normalize();
        y1.copy(p[1]).sub(p[0]).normalize();
        z1.crossVectors(x1, y1);
        for (const [a, m, e, s] of [
          [9, 11, 13, 1],
          [10, 12, 14, 1],
          [3, 5, 7, -1],
          [4, 6, 8, -1],
        ]) {
          const c = p[m],
            f =
              ((c.x - (p[a].x + p[e].x) / 2) * z1.x +
                (c.y - (p[a].y + p[e].y) / 2) * z1.y +
                (c.z - (p[a].z + p[e].z) / 2) * z1.z) *
              s;
          if (f < 0) c.addScaledVector(z1, -f * s * 0.5);
        } // knees and elbows bend one way
        p.forEach((a, i) => {
          const y = R.g[i] + RAD[i];
          if (a.y < y) {
            const b = q[i],
              dy = y - a.y;
            a.y = y;
            const vx = a.x - b.x,
              vz = a.z - b.z,
              v = hyp(vx, vz) || 1e-6,
              f = Math.min(1, (0.25 * dy + 0.0006) / v);
            a.x -= vx * f;
            a.z -= vz * f;
            b.y = a.y;
          }
        });
      }
    }
    if (R.n % 2 || mv) R.still = Math.sqrt(mv) / h < 0.22 && R.t > 0.7 ? R.still + dt : 0;
  } else return true;
  const B = o.userData.B,
    H = p[0];
  o.position.set(H.x, R.g[0], H.z);
  o.rotation.set(0, 0, 0);
  o.updateMatrix();
  y1.copy(p[1]).sub(H).normalize();
  QB(x1.copy(p[9]).sub(p[10]), y1, hq);
  B.hip.position.set(0, (H.y - R.g[0]) / o.scale.y, 0);
  B.hip.quaternion.copy(hq);
  QB(x1.copy(p[3]).sub(p[4]), y1, cq);
  B.chest.quaternion.copy(qi.copy(hq).invert()).multiply(cq);
  const cx = x1.copy(p[3]).sub(p[4]).normalize().clone();
  QB(cx, z1.copy(p[2]).sub(p[1]).normalize(), tq);
  B.head.quaternion.copy(qi.copy(cq).invert()).multiply(tq);
  const limb = (pq, u, l, a, m, e, s, f) => {
    const d = y1.copy(p[a]).sub(p[m]).normalize(),
      d2 = z1.copy(p[m]).sub(p[e]).normalize(),
      X = x1.crossVectors(d2, d).multiplyScalar(s);
    if (X.lengthSq() < 1e-4) X.set(1, 0, 0).applyQuaternion(pq);
    if (X.dot(c_.set(1, 0, 0).applyQuaternion(pq)) < 0) X.negate();
    QB(X, d, tq);
    const k = X.clone();
    u.quaternion.copy(qi.copy(pq).invert()).multiply(tq);
    QB(k, d2, uq);
    l.quaternion.copy(qi.copy(tq).invert()).multiply(uq);
    if (f) f.quaternion.setFromEuler(e_.set(0.45, 0, 0));
  };
  limb(cq, B.aL, B.fL, 3, 5, 7, 1);
  limb(cq, B.aR, B.fR, 4, 6, 8, 1);
  limb(hq, B.lL, B.sL, 9, 11, 13, 1, B.tL);
  limb(hq, B.lR, B.sR, 10, 12, 14, 1, B.tR);
  return false;
}

export function getUp(o, yaw) {
  const p = o.userData.rag.p,
    f = x1.crossVectors(x1.copy(p[9]).sub(p[10]), y1.copy(p[1]).sub(p[0]));
  const face = f.y < 0;
  const a = Math.atan2(p[1].x - p[0].x, p[1].z - p[0].z) + (face ? 0 : Math.PI); // keep the body where it lies, then rise from that pose
  const B = o.userData.B,
    w = new Q4().setFromAxisAngle(V(0, 1, 0), -a);
  B.hip.quaternion.premultiply(w);
  snap(o);
  o.userData.bt = 1;
  o.userData.up = 0;
  o.userData.key = "up";
  o.userData.rag = null;
  void yaw;
  return a;
}

export function rise(o, dt) {
  // hands and knee under the body, then stand. returns true when up
  const u = o.userData,
    B = u.B;
  u.up += dt / 1.25;
  const k = u.up,
    c = S3(0.35, 1, k),
    H = B.hip;
  H.position.set(0, lerp(0.46, 0.936, c), lerp(-0.08, 0, c));
  H.rotation.set(lerp(0.75, 0.02, c), 0, 0, "YXZ");
  B.chest.rotation.set(lerp(0.45, 0.02, c), 0, 0);
  B.head.rotation.set(lerp(-0.6, 0, c), 0, 0);
  frame(B);
  leg(B, 1, 0.12, ANK, lerp(0.26, 0.02, S3(0.6, 1, k)), 0, 0.15);
  leg(B, 0, -0.12, lerp(0.16, ANK, c), lerp(-0.34, -0.01, S3(0.5, 1, k)), lerp(-1, 0, c), 0.15);
  hand(B, 1, 0.2, lerp(0.45, 0.86, c), lerp(0.34, 0.06, c), 1, -0.2, -0.5);
  hand(B, 0, -0.24, lerp(0.1, 0.86, S3(0.25, 0.8, k)), lerp(0.4, 0.06, c), 1, -0.2, -0.5);
  blend(o, 0.5);
  return k >= 1;
}
