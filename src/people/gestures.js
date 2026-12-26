// Recorded gestures: talking, waving, clapping, dancing.

import { Q4 } from "./motion.js";
import { lerp } from "../world/world.js";

// ---------- clips made by animators (Mesh2Motion, CC0; scripts/people/gestures.py): 15 joints at 12 frames a second ----------
const CB = ["hip", "chest", "head", "aL", "fL", "aR", "fR", "lL", "sL", "lR", "sR", "tL", "tR", "gL", "gR"],
  UPPER = new Set(["chest", "head", "aL", "fL", "aR", "fR", "gL", "gR"]),
  ca = new Q4(),
  cb = new Q4();

let CH;

export async function loadClips(b) {
  const n = new DataView(b).getUint32(0, true);
  CH = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  for (const k in CH) {
    const [at, f] = CH[k];
    CH[k].push(new Int16Array(b, 4 + n + at, f * 63));
  }
}

export const clipLen = (k) => CH?.[k]?.[2] || 0;

export function clip(o, k, t, upper = false) {
  const c = CH?.[k];
  if (!c) return;
  const B = o.userData.B,
    n = c[1],
    D = c[3],
    x = ((((t / c[2]) % 1) + 1) % 1) * n,
    i = x | 0,
    f = x - i,
    a = i * 63,
    b = ((i + 1) % n) * 63;
  for (let j = 0; j < 15; j++) {
    const q = B[CB[j]];
    if (!q || (upper && !UPPER.has(CB[j]))) continue;
    ca.set(D[a + j * 4], D[a + j * 4 + 1], D[a + j * 4 + 2], D[a + j * 4 + 3]).normalize();
    cb.set(D[b + j * 4], D[b + j * 4 + 1], D[b + j * 4 + 2], D[b + j * 4 + 3]).normalize();
    q.quaternion.copy(ca.slerp(cb, f));
  }
  if (!upper) {
    const r = B.hip.userData.r,
      h = r.y / 32767;
    B.hip.position.set(
      r.x + lerp(D[a + 60], D[b + 60], f) * h,
      r.y + lerp(D[a + 61], D[b + 61], f) * h,
      r.z + lerp(D[a + 62], D[b + 62], f) * h,
    );
  }
}
