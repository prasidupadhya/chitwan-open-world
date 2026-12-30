// How a drive feels, as plain sums without a picture: the body on its springs, the shaking and widening view, lamps with a loose contact, spray and smoke.
import { clamp } from "../world/world.js";

/** A spring with damping: `s` holds the place `x` and its speed `v`. */
export function spring(s, to, frequency, damping, dt) {
  const w = frequency * Math.PI * 2;
  s.v += (w * w * (to - s.x) - 2 * damping * w * s.v) * dt;
  s.x += s.v * dt;
  return s.x;
}

export const newFeel = () => ({ pitch: { x: 0, v: 0 }, roll: { x: 0, v: 0 }, heave: { x: 0, v: 0 }, jolt: 0 });

/**
 * One step of what you feel in the seat. `ax`: speeding up (m/s2), squat; braking, dive. `ay`: the bend, roll. `jolt`: a pothole or joint, 0 to 1.
 * The angles are in radians, `heave` in metres.
 */
export function stepFeel(feel, { ax = 0, ay = 0, jolt = 0 }, dt) {
  if (jolt > feel.jolt + 0.05) {
    feel.heave.v -= jolt * 0.42; // the wheel drops into the hole, the body follows
    feel.pitch.v += jolt * 0.16;
  }
  feel.jolt = jolt;
  const h = Math.min(dt, 1 / 30);
  spring(feel.pitch, clamp(-ax * 0.0035, -0.022, 0.03), 1.5, 0.42, h);
  spring(feel.roll, clamp(ay * 0.0022, -0.02, 0.02), 1.3, 0.5, h);
  spring(feel.heave, clamp(-Math.abs(ax) * 0.002, -0.015, 0), 1.7, 0.3, h);
  return feel;
}

/** How much wider the view gets with speed, in degrees. */
export const speedFov = (speed) => 15 * clamp(speed / 38, 0, 1) ** 1.4;

/** The trembling of the view at high speed, in radians: nothing in town, a little on the highway. */
export const speedShake = (speed) => 0.0022 * clamp((speed - 14) / 28, 0, 1) ** 2;

const OLD = { truck: 1, bus: 0.8, tractor: 1, safari: 0.7, micro: 0.4, gypsy: 0.5 };

/** The strength of a headlight, 0 to 1: a bump shakes the contact, and old vehicles have a tired one. */
export function headlight(kind, seed, time, jolt = 0) {
  const old = OLD[kind] || 0.08;
  const slow = Math.sin(time * 1.7 + seed) * Math.sin(time * 0.61 + seed * 2.3);
  const cut = slow > 0.86 ? 0.5 + 0.5 * Math.sin(time * 47 + seed) : 0;
  return clamp(1 - old * (0.05 * (0.5 + 0.5 * Math.sin(time * 31 + seed)) + 0.45 * cut) - 0.55 * jolt, 0.15, 1);
}

/** Drops a second from one wheel. More with speed and water, and more from wheels that are turned. */
export const sprayRate = (speed, steer, wetness) =>
  wetness < 0.12 || speed < 2
    ? 0
    : 46 * clamp((speed - 2) / 20, 0, 1) ** 0.8 * clamp((wetness - 0.12) / 0.6, 0, 1) * (1 + 0.7 * Math.abs(steer));

/** Puffs a second from the exhaust, and how dark they are. */
export function exhaust(kind, throttle, speed) {
  if (kind === "ev" || kind === "bmx") return { rate: 0, soot: 0 };
  const diesel = kind === "truck" || kind === "bus" || kind === "tractor";
  const work = clamp(throttle, 0, 1);
  return {
    rate: (diesel ? 5 : 3) * (0.35 + 1.6 * work) * (1 - 0.5 * clamp(speed / 25, 0, 1)),
    soot: diesel ? work : 0,
  };
}
