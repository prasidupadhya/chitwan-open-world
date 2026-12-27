// How animals walk, trot, gallop, graze and rest.

import { TAU, clamp } from "../world/world.js";

// ---------- gait ----------
// returns stride length (m), duty factor and pattern for a speed; legs share this in poseAnimal and the caller advances the phase by v / stride, so a planted foot stays put
export function gaitOf(v, H, el) {
  const Fr = (v * v) / (9.81 * H),
    l = clamp(
      H * (Fr < 1 ? 2.4 * Math.pow(Math.max(Fr, 0.002), 0.34) : 2.4 * Math.pow(Fr, 0.4)),
      H * 0.5,
      H * (el ? 3.4 : 6.6),
    );
  return {
    Fr,
    l,
    duty: clamp(0.52 * Math.pow(Math.max(Fr, 0.02), -0.14), el ? 0.5 : 0.3, 0.78),
    g: el || Fr < 0.55 ? 0 : Fr < 2.8 ? 1 : 2,
  };
}

const PH = [
  { BL: 0, FL: 0.25, BR: 0.5, FR: 0.75 },
  { BL: 0, FR: 0.02, BR: 0.5, FL: 0.52 },
  { BL: 0, BR: 0.13, FL: 0.46, FR: 0.6 },
]; // walk: lateral sequence; trot: diagonal pairs; gallop: hind pair, reach, fore pair

export function poseAnimal(o, st, ph, v = 0, x = {}) {
  if (o.still && st !== "down") return; // ph in strides
  const { B, info: I } = o.userData,
    H = I.H,
    r = (b) => B[b].rotation,
    t = x.t || 0;
  B.hip.position.copy(B.hip.userData.r);
  for (const b of ["hip", "chest", "neck", "head"]) r(b).set(0, 0, 0);
  const sw = Math.sin(t * 1.3) * (v > 3 ? 0.12 : 0.32);
  r("tail").set(v > 4 ? -0.5 : 0, sw, 0);
  r("tail2").set(v > 4 ? -0.3 : 0.08, Math.sin(t * 1.3 - 0.9) * 0.4, 0);
  if (B.tr1) {
    r("tr1").set(Math.sin(t * 0.7) * 0.08 - (x.eat || 0) * 0.1, 0, Math.sin(t * 0.5) * 0.06);
    r("tr2").set(Math.sin(t * 0.9 + 1) * 0.16 - (st === "attack" ? 1.4 : 0), 0, Math.sin(t * 0.6) * 0.1);
  }
  if (st === "down" || st === "sleep") {
    const dn = st === "down";
    B.hip.position.y = B.hip.userData.r.y * (dn ? 0.34 : 0.42);
    r("hip").z = dn ? 1.45 : 0;
    for (const n of ["FL", "FR", "BL", "BR"]) {
      r(n).set(dn ? (n[0] === "F" ? -0.4 : 0.4) : n[0] === "F" ? -1.25 : -1.1, 0, dn ? 0 : n[1] === "L" ? 0.15 : -0.15);
      r(n + "2").set(dn ? 0.3 : n[0] === "F" ? 2.3 : 2.2, 0, 0);
    }
    r("neck").x = dn ? 0.1 : 0.28 + Math.sin(t * 0.5) * 0.03;
    r("head").x = dn ? 0 : -0.1;
    return;
  }
  const g = gaitOf(v, H, I.el),
    P = PH[g.g],
    du = g.duty,
    mv = v > 0.06,
    bob = mv ? (g.g === 2 ? 0.045 : g.g === 1 ? 0.022 : 0.012) : 0,
    w2 = ph * TAU,
    S = mv ? v * du * (g.l / Math.max(v, 0.01)) : 0; // S: how far the foot travels while planted
  const pit = g.g === 2 && mv ? Math.sin(w2 - 0.6) * clamp(g.Fr * 0.012, 0, 0.075) : 0,
    crouch = x.stalk ? 0.16 : 0,
    dip = H * (0.045 + (mv ? 0.02 : 0) + crouch);
  B.hip.position.y += -dip + H * bob * (g.g === 2 ? Math.sin(w2 + 1) : Math.cos(w2 * 2));
  r("hip").x = pit;
  r("hip").z = mv && g.g === 0 ? Math.sin(w2) * 0.018 : 0;
  r("hip").y = mv ? Math.sin(w2) * 0.009 : 0;
  if (g.g === 2 && mv) {
    const f =
      Math.sin(w2 + 2.4) *
      clamp(g.Fr * 0.02, 0, I.name === "tiger" || I.name === "leopard" || I.name === "dog" ? 0.22 : 0.08);
    r("chest").x = f;
  } else r("chest").y = mv ? -Math.sin(w2) * 0.01 : 0;
  for (const n of ["FL", "FR", "BL", "BR"]) {
    const fr = n[0] === "F",
      hy = H,
      k = fr ? I.kF : I.kB,
      l1 = hy - k,
      l2 = k,
      q = (((ph + 1 - P[n]) % 1) + 1) % 1;
    let dz = 0,
      up = 0;
    if (mv) {
      if (q < du) dz = S * (0.5 - q / du);
      else {
        const s = (q - du) / (1 - du),
          e = s * s * (3 - 2 * s);
        dz = S * (-0.5 + e);
        up = Math.sin(s * Math.PI) ** 1.2 * H * (g.g === 2 ? 0.3 : g.g === 1 ? 0.2 : 0.12);
      }
    }
    if (st === "attack" && fr) {
      dz += H * 0.55;
      up += H * 0.42;
    }
    if (x.air) {
      dz += fr ? H * 0.35 : -H * 0.35;
      up += H * 0.16;
    }
    const rootDrop = dip - H * bob * (g.g === 2 ? Math.sin(w2 + 1) : Math.cos(w2 * 2)),
      D = hy - rootDrop - up,
      R = clamp(Math.hypot(dz, D), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.999),
      a0 = Math.atan2(-dz, D),
      al = Math.acos(clamp((l1 * l1 + R * R - l2 * l2) / (2 * l1 * R), -1, 1)),
      bd = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - R * R) / (2 * l1 * l2), -1, 1));
    const sg = fr ? 1 : -1;
    r(n).set(a0 - sg * al - pit - (fr ? r("chest").x : 0), 0, 0);
    r(n + "2").set(sg * bd, 0, 0);
  }
  const nod = mv ? (g.g === 2 ? Math.sin(w2 + 2.6) * 0.1 : Math.cos(w2 * 2 + 0.8) * 0.045) : 0;
  r("neck").x =
    nod +
    (x.eat ? x.eat * (I.el ? 0.1 : 0.95) : st === "idle" ? 0.04 + Math.sin(t * 0.35) * 0.06 : 0) +
    (st === "attack" ? -0.35 : 0) +
    (x.stalk ? 0.22 : 0) -
    pit * 0.7;
  r("neck").y = x.look || (st === "idle" && !x.eat ? Math.sin(t * 0.23) * 0.25 : 0);
  r("head").x =
    (x.eat ? 0.2 + Math.sin(t * 5) * 0.05 : 0) - pit * 0.5 + (st === "attack" ? 0.3 : 0) - (x.stalk ? 0.2 : 0);
  r("head").y = (x.look || 0) * 0.6;
}
