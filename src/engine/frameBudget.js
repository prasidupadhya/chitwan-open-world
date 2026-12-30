// Dynamic resolution: the mean time of the last pictures decides how sharp the next ones are.
import { clamp } from "../world/world.js";

const WINDOW = 60; // pictures in the mean
const PAUSE = 45; // pictures between two steps, so that a step shows in the mean before the next one

export class FrameBudget {
  /** `floor`: the smallest share of the full resolution. */
  constructor(floor = 0.6) {
    this.floor = floor;
    this.times = new Float32Array(WINDOW);
    this.scale = 1;
    this.reset();
  }
  /** Forgets the past: after a pause, a change of the setting, or while houses are being built. */
  reset() {
    this.sum = this.n = this.at = this.since = 0;
    this.times.fill(0);
  }
  /** Mean milliseconds of a picture. */
  get mean() {
    return this.n ? this.sum / this.n : 0;
  }
  /**
   * One more picture took `ms`; `budget` is what it may take.
   * Returns -1 when the picture has just become less sharp, 1 when sharper, 0 when nothing changed,
   * and -2 when it is still too slow at the lowest resolution: then something has to go.
   */
  push(ms, budget) {
    this.sum += ms - this.times[this.at];
    this.times[this.at] = ms;
    this.at = (this.at + 1) % WINDOW;
    this.n = Math.min(this.n + 1, WINDOW);
    if (++this.since < PAUSE || this.n < WINDOW) return 0;
    const { mean, scale } = this;
    if (mean > budget * 1.25) {
      this.since = 0;
      if (scale <= this.floor) return -2;
      this.scale = clamp(scale * Math.max(0.8, Math.sqrt(budget / mean)), this.floor, 1);
      return -1;
    }
    if (mean < budget * 1.05 && scale < 1 && this.since > PAUSE * 4) {
      this.since = 0;
      this.scale = Math.min(1, scale * 1.08);
      return 1;
    }
    return 0;
  }
}
