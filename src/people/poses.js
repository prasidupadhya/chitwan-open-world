// One call for every way a person can stand, walk, sit, ride or work.

import { clip } from "./gestures.js";
import { aimAt, air, begin, dine, fingers, finish, footing, frame, hand, leg, stand, walk, Q4, S3 } from "./motion.js";
import { strike } from "./strikes.js";
import { FLOOR } from "../vehicles/wheels.js";
import { TAU, clamp, lerp } from "../world/world.js";

const SHEATH = [-0.17, 1.05, -0.18], // the wrist, when the palm is on the knife handle at the back of the belt
  WIDE = [-0.75, 1.2, -0.12], // the way between the two goes round the body, or the blade would cut your own hip
  READY = [-0.22, 1.1, 0.3], // where every cut starts
  arm0 = new Q4(),
  fore0 = new Q4();

function reachForKnife(B, { mode, t, T }) {
  const u = clamp(t / T, 0, 1),
    out = mode === "draw",
    go = out ? S3(0.48, 1, u) : 1 - S3(0.05, 0.5, u), // from the belt to the ready blade
    k = out ? S3(0, 0.4, u) : S3(0, 0.25, u) * (1 - S3(0.6, 1, u)), // out of the usual pose, and back into it
    to = (i) => (1 - go) ** 2 * SHEATH[i] + 2 * go * (1 - go) * WIDE[i] + go * go * READY[i];
  B.chest.rotation.y -= 0.3 * k * (1 - go);
  frame(B);
  arm0.copy(B.aR.quaternion);
  fore0.copy(B.fR.quaternion);
  hand(B, 0, to(0), to(1), to(2), 0.9, lerp(0.1, -0.5, go), lerp(-0.9, -0.4, go));
  B.aR.quaternion.copy(arm0.slerp(B.aR.quaternion, k));
  B.fR.quaternion.copy(fore0.slerp(B.fR.quaternion, k));
}

export function posePerson(o, st, t, sp, x = {}) {
  if (o.still && st !== "down") return; // st: idle walk ride drive swim fall sit down
  const B = o.userData.B,
    k_ = o.scale.y;
  sp = (sp || 0) / k_;
  const free = !(
      x.aim ||
      x.fight ||
      x.hold > 1 ||
      x.call ||
      x.bite ||
      x.work ||
      x.dine ||
      x.atk ||
      x.carry ||
      x.lens ||
      x.brolly ||
      x.draw ||
      x.crouch > 0.05
    ),
    ck = !free
      ? null
      : x.clip
        ? x.clip
        : st === "idle"
          ? x.talk
            ? "talk"
            : x.listen
              ? "listen"
              : t && (o.userData.idle ||= ["none", "fold", "none", "shake"][(Math.random() * 4) | 0]) !== "none"
                ? o.userData.idle
                : null
          : st === "sit" && x.talk
            ? "sittalk"
            : null;
  begin(o, st + (ck || "") + (x.aim ? "m" : "") + (x.fight ? "f" : "") + (x.hold > 1 ? "h" : "") + (x.draw ? "d" : ""));
  const set = (b, a, c = 0, d = 0) => B[b].rotation.set(a, c, d, "XYZ");
  B.hip.position.copy(B.hip.userData.r);
  for (const b of ["hip", "chest", "head", "tL", "tR", "gL", "gR"]) set(b, 0);
  set("aL", 0, 0, 0.1);
  set("aR", 0, 0, -0.1);
  set("fL", -0.15);
  set("fR", -0.15);
  if (st === "walk") walk(B, o, t, sp, x);
  else if (st === "drive") {
    B.hip.position.y = 0.95 / k_;
    set("lL", -1.35, 0, 0.12);
    set("lR", -1.3, 0, -0.12);
    set("sL", 1.4);
    set("sR", 1.3);
    set("chest", x.lap ? 0.02 : 0.1);
    frame(B);
    const q = x.steer || 0;
    {
      /* heels on the car's own floor, toes on the pedals: nothing hangs out underneath */ const fl =
        FLOOR[o.parent?.userData.vk];
      if (fl !== undefined) {
        const y = (fl - o.position.y + 0.09) / k_,
          drop = 0.95 / k_ - y,
          z = Math.sqrt(Math.max(0.12, 0.59 / k_ / k_ - drop * drop));
        leg(B, 1, 0.13, y, z * (x.lap ? 0.86 : 0.97), 0.5, 0.12);
        leg(B, 0, -0.12, y, z - (x.brake ? 0.02 : 0), x.brake ? 0.3 : 0.62, 0.1);
      }
    }
    if (x.lap) {
      set("head", 0, x.look || 0);
      hand(B, 1, 0.12, 0.99, 0.3, 0.9, -0.4, -0.4);
      hand(B, 0, -0.12, 0.99, 0.3, 0.9, -0.4, -0.4);
    } else {
      hand(B, 1, 0.17 - q * 0.05, 1.26 + q * 0.13, 0.42, 1, -0.8, -0.3);
      hand(B, 0, -0.17 - q * 0.05, 1.26 - q * 0.13, 0.42, 1, -0.8, -0.3);
    }
  } else if (st === "ride") {
    B.hip.position.y = 0.95 / k_;
    const w = x.wide ?? 0.32;
    set("lL", -1.2, 0, w);
    set("lR", -1.2, 0, -w);
    set("sL", 1.35);
    set("sR", 1.35);
    set("chest", 0.16);
    frame(B);
    hand(B, 1, 0.12, 1.12, 0.34, 0.8, -0.6, -0.4);
    hand(B, 0, -0.12, 1.12, 0.34, 0.8, -0.6, -0.4);
  } else if (st === "sit" && x.dine) {
    B.hip.position.y = 0.56 / k_;
    B.hip.position.z = -0.04;
    set("lL", -1.5, 0, 0.1);
    set("lR", -1.5, 0, -0.1);
    set("sL", 1.45);
    set("sR", 1.45);
    set("head", 0, x.look || 0);
    dine(B, o, x.dine);
  } else if (st === "sit") {
    const b = x.eat ? (x.eat * 0.55) % 1 : 0,
      u = b < 0.5 ? Math.sin(b * TAU) : 0;
    B.hip.position.y = 0.56 / k_;
    B.hip.position.z = -0.04;
    set("lL", -1.5, 0, 0.1);
    set("lR", -1.5, 0, -0.1);
    set("sL", 1.45);
    set("sR", 1.45);
    set("chest", 0.1 + (x.eat ? 0.1 : 0), Math.sin(t * 0.5) * 0.06);
    set("head", x.eat ? 0.16 - u * 0.14 : Math.sin(t * 0.7) * 0.08, x.eat ? 0 : Math.sin(t * 0.43) * 0.4);
    set("aL", -0.62, 0, 0.08);
    set("fL", -1.0);
    set("aR", -0.72 - u * 0.5, 0, -0.08 + u * 0.12);
    set("fR", -0.95 - u * 1.1);
  } else if (st === "climb") {
    const u = t,
      r = clamp(u / 0.15, 0, 1),
      d = clamp((u - 0.2) / 0.45, 0, 1),
      k = clamp((u - 0.45) / 0.25, 0, 1) * clamp((1 - u) / 0.25, 0, 1),
      q = r * clamp((1 - u) / 0.2, 0, 1);
    set("chest", 0.35 * q);
    set("head", -0.25 * q);
    set("aL", -2.5 * q * (1 - d) - 0.55 * q * d, 0, 0.22);
    set("aR", -2.5 * q * (1 - d) - 0.55 * q * d, 0, -0.22);
    set("fL", -0.35 * q - 0.5 * q * Math.sin(d * 3.1));
    set("fR", -0.35 * q - 0.5 * q * Math.sin(d * 3.1));
    set("lR", -1.7 * k);
    set("sR", 1.9 * k);
    set("lL", 0.25 * q);
    set("sL", 0.5 * q);
  } else if (st === "swim") {
    const s = Math.sin(t * 5);
    if (x.call4help) {
      set("hip", 0.35);
      set("lL", s * 0.4);
      set("lR", -s * 0.4);
      set("sL", 0.2);
      set("sR", 0.2);
      set("aL", -3 + s * 0.12, 0, 0.25 + s * 0.35);
      set("fL", -0.15);
      set("aR", -1.2, 0, -0.9 - s * 0.25);
    } else if (sp < 0.35) {
      const q = Math.sin(t * 3.2);
      set("hip", 0.22);
      set("head", -0.1);
      set("aL", -0.75, 0, 0.75 + q * 0.35);
      set("aR", -0.75, 0, -0.75 - q * 0.35);
      set("fL", -0.6 + q * 0.3);
      set("fR", -0.6 + q * 0.3);
      set("lL", -0.35 + q * 0.35, 0, 0.12);
      set("lR", -0.35 - q * 0.35, 0, -0.12);
      set("sL", 0.55 - q * 0.3);
      set("sR", 0.55 + q * 0.3);
    } // treading water
    else {
      const f = t * 4.6,
        roll = Math.sin(f) * 0.38,
        arm = (a, q) => {
          const u = (((f + q) % TAU) + TAU) % TAU,
            back = u > Math.PI ? Math.sin(u - Math.PI) : 0;
          set(a, u - 3.05, 0, (a === "aL" ? 1 : -1) * (0.12 + back * 0.45));
          set(a === "aL" ? "fL" : "fR", -0.12 - back * 1.15 - (u < Math.PI ? Math.sin(u) * 0.5 : 0));
        };
      set("hip", 1.42, roll * 0.55, 0);
      set("chest", -0.06, roll * 0.6);
      set("head", -0.95, -roll * 1.4);
      arm("aL", 0);
      arm("aR", Math.PI);
      const k = Math.sin(t * 13);
      set("lL", k * 0.24);
      set("lR", -k * 0.24);
      set("sL", 0.16 - Math.min(0, k) * 0.3);
      set("sR", 0.16 + Math.max(0, k) * 0.3);
      set("tL", 0.9);
      set("tR", 0.9);
    }
  } // front crawl: each arm pulls under the body and swings back over the water, elbow high; the body rolls, the feet flutter
  else if (st === "down") {
    const f = (o.userData.fall = Math.min(1, (o.userData.fall || 0) + 0.04)),
      e = f * f * (3 - 2 * f),
      kn = Math.sin(f * Math.PI);
    set("hip", (-Math.PI / 2) * e);
    B.hip.position.y = 0.95 + (0.16 - 0.95) * e - kn * 0.12;
    if (f < 1) {
      set("lL", -0.7 * kn);
      set("lR", -0.5 * kn);
      set("sL", 1.3 * kn);
      set("sR", 1.1 * kn);
      set("aL", -0.9 * kn, 0, 0.3 + e * 0.8);
      set("aR", -0.7 * kn, 0, -0.3 - e * 0.9);
      return;
    }
    set("aL", -0.4, 0, 1.1);
    set("aR", 0.3, 0, -1.2);
    set("lL", 0.1, 0, 0.2);
    set("lR", -0.2, 0, -0.15);
    set("sL", 0.1);
    set("sR", 0.5);
  } else if (st === "fall") air(B, x.vy ?? -4, t);
  else stand(B, o, t, x, !!ck);
  if (st !== "down") o.userData.fall = 0;
  if (x.bite) {
    const b = (x.bite * 0.6) % 1,
      u = b < 0.5 ? Math.sin(b * TAU) : 0;
    set("aL", -0.78, 0, 0.02);
    set("fL", -0.95, 0, -0.25);
    set("aR", -0.7 - u * 0.45, 0, 0.02);
    set("fR", -1.05 - u * 1.15, 0, 0.2);
    set("head", 0.18 - u * 0.14);
  }
  if (x.work) {
    const q = Math.sin(x.work * 5);
    set("aR", -0.9 + q * 0.1, 0, -0.1);
    set("fR", -0.9 + q * 0.25);
    set("aL", -0.85, 0, 0.1);
    set("fL", -0.95);
    set("head", 0.3);
    if (x.stoop) {
      // both hands down between the plants
      B.chest.rotation.set(0.92, q * 0.05, 0);
      set("head", -0.25);
      frame(B);
      hand(B, 0, -0.13, 0.62 + q * 0.07, 0.5 + q * 0.04, 0.5, 0.3, -1);
      hand(B, 1, 0.12, 0.6, 0.5, 0.5, 0.3, -1);
    }
  }
  if (x.hold && !x.atk && !x.aim) {
    if (x.hold > 1) {
      set("aR", -0.42, 0, -0.02);
      set("fR", -0.95);
      set("aL", -0.75, 0, -0.42);
      set("fL", -0.95);
    } else {
      B.fR.rotation.x -= 0.22;
      B.aR.rotation.z -= 0.05;
    }
  }
  if (x.aim) aimAt(B, x);
  if (x.swing > 0) {
    const k = Math.sin(x.swing * Math.PI);
    set("aR", -2.6 + (1 - x.swing) * 2.3, 0, -0.2 + k * 0.5);
    set("fR", -0.25);
    B.chest.rotation.y = k * 0.5;
  }
  if (x.dine && st !== "sit") dine(B, o, x.dine);
  if (ck) {
    const y = B.head.rotation.y;
    const still = st === "idle" && !/dance|push|cheer/.test(ck),
      cx = B.chest.rotation.x;
    clip(o, ck, x.clip ? x.ct : t, st === "sit" || still);
    if (still) {
      B.chest.rotation.x = cx + clamp(B.chest.rotation.x - cx, -0.12, 0.12) * 0.6;
      B.head.rotation.x = clamp(B.head.rotation.x, -0.2, 0.16);
      footing(B, o, x);
    }
    if (x.look) B.head.rotation.y += y;
  } else if (x.talk && !x.dine) {
    const q = x.talk,
      g = Math.sin(q * 2.1) * Math.sin(q * 0.7),
      e = Math.sin(q * 3.1 + 1) * Math.sin(q * 0.53);
    set("aR", -0.35 - Math.max(0, g) * 0.5, 0, -0.12);
    set("fR", -1.05 - Math.max(0, g) * 0.45, 0.3);
    if (e > 0.1) {
      set("aL", -0.3 - e * 0.4, 0, 0.12);
      set("fL", -0.95 - e * 0.4, -0.3);
    }
    B.head.rotation.x += Math.sin(q * 2.6) * 0.045;
    B.head.rotation.y += Math.sin(q * 0.9) * 0.1;
  }
  if (x.lens) {
    frame(B);
    hand(B, 0, -0.5, 1.24, 0.4, 0.6, -1, -0.2);
    B.head.rotation.set(-0.05, -0.12, 0.05);
  }
  if (x.warm) {
    frame(B);
    const q = x.warm,
      r = Math.sin(q * 0.55) > 0.55 ? Math.sin(q * 9) * 0.03 : 0,
      y0 = x.low ? 0.84 : 1.02,
      c = Math.sin(q * 0.55) > 0.55 ? 0.04 : 0.11;
    hand(B, 1, c, y0 + r + Math.sin(q * 0.8) * 0.015, 0.44, 0.7, -1, -0.3);
    hand(B, 0, -c, y0 - r + Math.sin(q * 0.7) * 0.015, 0.44, 0.7, -1, -0.3);
    B.head.rotation.x += 0.2;
  }
  if (x.carry) {
    frame(B);
    hand(B, 1, 0.13, 1.12, 0.33, 0.7, -1, -0.3);
    hand(B, 0, -0.13, 1.12, 0.33, 0.7, -1, -0.3);
  }
  if (x.brolly) {
    frame(B);
    hand(B, 0, -0.17, 1.2, 0.3, 0.5, -1, -0.3);
  }
  if (x.call) {
    set("aR", -0.62, 0.25, -0.12);
    set("fR", -1.62, 0.1, 0.32);
    set("aL", -0.1, 0, 0.08);
    B.head.rotation.x += 0.32;
  } // looking at the phone
  if (x.draw) reachForKnife(B, x.draw);
  if (x.atk) strike(B, o, x, st === "walk");
  finish(o);
  const fist =
    x.fight || (x.atk && !(x.atk.k === "fist" && x.atk.n % 5 === 0))
      ? 2.3
      : 0.32 + (st === "walk" ? clamp((sp - 2) / 3, 0, 1) * 1.1 : 0);
  if (x.dine) void 0;
  else if (x.aim) fingers(o, x.hold === 2 ? 1.5 : 1.9, 1.9);
  else if (x.call) fingers(o, fist, 1.5);
  else if (x.draw) fingers(o, fist, (x.draw.mode === "draw") === x.draw.done ? 1.8 : 0.5);
  else
    fingers(
      o,
      st === "drive" || st === "ride" ? 1.7 : fist,
      st === "drive" || st === "ride" ? 1.7 : x.hold || x.aim ? 1.8 : fist,
    );
}
