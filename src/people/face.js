// Faces. Six handles in every head (scripts/people/body.py: face) move brows, cheeks, mouth and eyes; lids and jaw have their own bones. Metres, for a real head.
import * as THREE from "three";
const S3 = (a, b, x) => {
    x = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  },
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  R = Math.random,
  v_ = new THREE.Vector3(),
  m_ = new THREE.Matrix4();
//        inner brow up, brows together, outer brow up, mouth corners up, mouth wider, cheeks up, lids shut (- wide open), jaw
export const MOODS = {
  calm: [0, 0, 0, 0, 0, 0, 0, 0],
  kind: [0.001, 0, 0.001, 0.003, 0.05, 0.0012, 0.05, 0],
  glad: [0.001, 0, 0.002, 0.0062, 0.15, 0.004, 0.22, 0.1],
  stern: [-0.004, 0.1, -0.001, -0.001, -0.03, 0, 0.12, 0],
  angry: [-0.009, 0.2, 0.0025, -0.0035, 0.06, 0.002, 0.16, 0.1],
  sad: [0.0095, 0.1, -0.004, -0.0065, -0.03, 0, 0.32, 0],
  afraid: [0.0115, 0.1, 0.001, -0.0045, 0.16, 0, -0.3, 0.25],
  surprised: [0.0095, -0.04, 0.0105, -0.001, -0.12, 0, -0.34, 0.55],
  pain: [-0.006, 0.2, -0.004, 0.001, 0.16, 0.006, 0.72, 0.25],
};
// a feeling for a while; base: the one that lies under it (userData.base)
export const feel = (m, mood, sec = 2.5, wait = 0) => {
  const u = m?.userData;
  if (u?.B?.bi) u.feel = { mood, t: sec, wait };
};
// what is said shows in the face
const SAID = [
  [
    /^(jk|ty|hi|by|ad|te1|wa1|g_ty|w_hi|w_ty|w_glad|w_good|s_hi|y_(hi|nice|joke|bye|tea|walk|add|o_good|o_done))/,
    "glad",
  ],
  [/^(no\d|run|help)/, "afraid"],
  [/^(cop[1-3]|bump|bike|y_rob)/, "angry"],
  [/^(w_sorry|w_poor|te2|g_no)/, "sad"],
  [/^bare/, "surprised"],
];
export const moodOf = (k) => {
  for (const [r, m] of SAID) if (r.test(k)) return m;
  return null;
};
export function face(o, dt) {
  const u = o.userData,
    B = u.B;
  if (!B.jw || u.far) return;
  u.bk = (u.bk ?? R() * 4) - dt;
  if (u.bk < -0.17) u.bk = R() < 0.14 ? 0.12 : 1.6 + R() * 4.2;
  const e = -u.bk,
    b =
      e <= 0
        ? 0
        : e < 0.05
          ? e / 0.05
          : e < 0.07
            ? 1
            : S3(0.17, 0.07, e); /* shut in 50 ms, open again in 100; now and then twice */
  const say = u.say || 0,
    w = clamp(Math.max(say, u.bite || 0, u.chew || 0), 0, 1);
  u.bite = u.chew = 0;
  u.jaw = (u.jaw || 0) + (w - (u.jaw || 0)) * (1 - Math.exp(-dt * 26));
  if (!B.bi) {
    B.ld.rotation.x = Math.max(b, u.lid || 0) * 0.62;
    B.jw.rotation.x = u.jaw * 0.19;
    return;
  }
  let f = u.feel;
  if (f) {
    if (f.wait > 0) {
      f.wait -= dt;
      f = null;
    } else if ((f.t -= dt) <= 0) f = u.feel = null;
  }
  const T = MOODS[f ? f.mood : u.base] || MOODS.calm,
    F = (u.fc ||= new Float32Array(8)),
    k = 1 - Math.exp(-dt * (f ? 11 : 4));
  const r = u.who[0] === "r" && u.who[1] === "_";
  /* Richa's brows are steep: hers rest a little softer */ const big = r
    ? 1.45
    : u.who[1] === "_" && u.who[0] === "s"
      ? 1.15
      : 2;
  /* on the street a face is 70 pixels wide: like actors on a stage, townspeople show more */ for (
    let i = 0;
    i < 8;
    i++
  )
    F[i] +=
      (T[i] * (i < 6 ? big : i === 6 ? 1 : (1 + big) / 2) +
        (r ? (i === 0 ? (T[0] > 0.005 ? 0.009 : 0.005) : i === 2 ? -0.0025 : i === 3 ? 0.001 : 0) : 0) -
        F[i]) *
      k;
  // eyes: quick jumps, then still. While somebody talks they rest on the other face, going from eye to eye
  if ((u.et = (u.et || 0) - dt) <= 0) {
    const q = u.look ? 0.045 : 0.24;
    u.et = u.look ? 0.35 + R() * 1.3 : 0.5 + R() * 2.4;
    u.ex = (R() - 0.5) * 2 * q;
    u.ey = (R() - 0.5) * q;
  }
  let x = u.ex,
    y = u.ey;
  if (u.look) {
    v_.set(u.look[0], u.look[1], u.look[2]).applyMatrix4(m_.copy(B.eL.parent.matrixWorld).invert());
    v_.y -= B.eL.position.y;
    if (v_.z > 0.05) {
      x += Math.atan2(v_.x, v_.z);
      y += Math.atan2(v_.y, Math.hypot(v_.x, v_.z));
    }
  }
  x = clamp(x, -0.55, 0.55);
  y = clamp(y, -0.4, 0.3);
  const j = 1 - Math.exp(-dt * 55);
  u.gx = (u.gx || 0) + (x - (u.gx || 0)) * j;
  u.gy = (u.gy || 0) + (y - (u.gy || 0)) * j;
  for (const q of [B.eL, B.eR]) q.rotation.set(-u.gy, u.gx, 0);
  const lift = u.jaw * 0.003 * (say > 0 ? 1 : 0),
    at = (n, dy, dz = 0) => {
      const r = B[n].userData.r;
      B[n].position.set(r.x, r.y + dy, r.z + dz);
    };
  at("bi", F[0] + lift);
  B.bi.scale.x = 1 - F[1];
  at("bo", F[2] + lift);
  at("co", F[3], -Math.max(0, F[3]) * 0.45);
  B.co.scale.x = 1 + F[4] - u.jaw * 0.09;
  at("ck", F[5], F[5] * 0.3);
  B.ld.rotation.x =
    Math.max(b, u.lid || 0, 0) * 0.62 * (1 - Math.max(0, F[6]) * 0.6) + F[6] * 0.5 + clamp(-u.gy, -0.1, 0.35) * 0.55;
  B.jw.rotation.x = Math.max(u.jaw, F[7] * (1 - 0.4 * u.jaw)) * 0.19;
}
