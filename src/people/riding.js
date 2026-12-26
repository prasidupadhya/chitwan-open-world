// Sitting on and in things.

import { fingers, frame, hand, leg } from "./motion.js";
import { clamp, lerp } from "../world/world.js";

// ---------- hands and feet on a vehicle ----------
const HOLD = {
  bike: { hip: [0, 1.035, -0.2], grip: [0.33, 1.06, 0.285], peg: [0.165, 0.4, 0.02], lean: 0.3 },
  scooter: { hip: [0, 0.9, -0.22], grip: [0.3, 1.065, 0.325], peg: [0.1, 0.44, 0.2], lean: 0.16 },
  bmx: { hip: [0, 0.84, -0.24], grip: [0.3, 0.99, 0.25], peg: [0.135, 0.29, -0.06], lean: 0.5, crank: 0.17 },
  jetski: { hip: [0, 0.85, -0.42], grip: [0.33, 1.05, 0.15], peg: [0.43, 0.43, -0.3], lean: 0.32 },
};

HOLD.duke = { ...HOLD.bike, lean: 0.4 };

export function ride(o, k, seat, r) {
  // r: lean, accel, speed, steer, foot down 0-1
  const B = o.userData.B,
    K0 = HOLD[k];
  if (!K0) return false;
  const z_ = 1 / o.scale.y,
    q_ = (a) => a.map((v) => v * z_),
    K = { hip: q_(K0.hip), grip: q_(K0.grip), peg: q_(K0.peg), lean: K0.lean },
    cr = K0.crank ? K0.crank * z_ : 0,
    up = cr ? r.sprint || 0 : 0,
    s = q_(seat),
    fast = clamp(r.v / 32, 0, 1),
    H = B.hip;
  if (r.pillion) {
    H.position.set(-s[0], K.hip[1] + 0.06 * z_ - s[1], K.hip[2] - 0.32 * z_ * r.pillion - s[2]);
  } else
    H.position.set(
      -s[0] + up * Math.cos(r.crank) * 0.035,
      K.hip[1] - s[1] + up * (0.13 + 0.02 * Math.sin(r.crank * 2)),
      K.hip[2] - s[2] - clamp(r.ax, -8, 6) * 0.006 + up * 0.17,
    );
  H.rotation.set(0.12 + K.lean * 0.4, 0, r.lean * 0.1, "YXZ");
  B.chest.rotation.set(
    K.lean * 0.5 + fast * 0.34 - clamp(r.ax, -8, 6) * 0.018 + (r.bump || 0),
    r.st * 0.12,
    -r.lean * 0.16,
    "YXZ",
  );
  B.head.rotation.set(
    -(H.rotation.x + B.chest.rotation.x) * 0.8,
    clamp(r.st * 0.5 + r.lean * 0.25, -0.5, 0.5),
    r.lean * 0.5,
    "YXZ",
  );
  frame(B);
  const c = Math.cos(r.st * 0.5),
    n = Math.sin(r.st * 0.5); // looks into the corner and keeps the eyes level
  if (r.pillion) {
    hand(B, 1, 0.17, K.hip[1] + 0.28 - s[1], K.hip[2] - 0.32 * z_ * (r.pillion - 1) + 0.02 - s[2], 1, -0.6, -0.4);
    hand(B, 0, -0.17, K.hip[1] + 0.28 - s[1], K.hip[2] - 0.32 * z_ * (r.pillion - 1) + 0.02 - s[2], 1, -0.6, -0.4);
  } else
    for (const [L, q] of [
      [1, 1],
      [0, -1],
    ]) {
      if (r.toss > 0 && L === r.tossS) {
        const u = 1 - r.toss,
          k = Math.sin(Math.min(1, u * 1.25) * Math.PI),
          w = u * u * (3 - 2 * u);
        hand(
          B,
          L,
          (0.34 + 0.26 * k) * q - s[0],
          K.grip[1] + 0.06 + 0.34 * k - s[1],
          K.grip[2] - 0.42 * (1 - w) * k + 0.12 * k - s[2],
          1,
          -0.2,
          -0.6,
        );
        continue;
      }
      /* throwing the paper */ const gx = K.grip[0] * q,
        gz = K.grip[2] - 0.4 * z_;
      hand(B, L, gx * c + gz * n - s[0], K.grip[1] - s[1], gz * c - gx * n + 0.4 * z_ - s[2], 1, -0.55, -0.25);
    }
  for (const [L, q] of [
    [1, 1],
    [0, -1],
  ]) {
    const f = L ? r.foot : 0,
      z = -0.3 * (r.pillion || 0);
    const py = cr ? Math.cos(r.crank) * cr * q + 0.1 * z_ : 0,
      pz = cr ? Math.sin(r.crank) * cr * q : 0;
    leg(
      B,
      L,
      lerp(K.peg[0], 0.3, f) * q - s[0],
      lerp(K.peg[1] + py, 0.105 * z_, f) - s[1],
      lerp(K.peg[2] + pz + z, 0.06, f) - s[2],
      lerp(cr ? 0.18 - 0.28 * Math.sin(r.crank) * q : -0.12, 0, f),
      0.12 + (q * r.lean > 0 ? Math.abs(r.lean) * 0.5 : 0),
    );
  }
  fingers(o, 1.75, 1.75);
  return true;
}
