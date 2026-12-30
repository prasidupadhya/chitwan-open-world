// Winter showers: a few hours of rain now and then, thunder, streets that shine afterwards and dry from the crown outwards.
import { audio } from "../audio/audio.js";
import { clamp, lerp } from "./world.js";

const R = Math.random;
export class Weather {
  constructor(g, mode) {
    this.g = g;
    this.rain = 0;
    this.wet = 0.5;
    this.cloud = 0.2;
    this.mode = mode || "auto";
    this.next = 26 + R() * 20;
    this.left = 0;
    this.bolt = 9;
    this.flash = 0; // it rained a little during the night: damp streets and a few puddles at the start
  }
  set(mode) {
    this.mode = mode;
    if (mode === "rain") this.left = 99;
    else if (mode === "wet") {
      this.left = 0;
      this.wet = 0.86;
    } else if (mode === "dry") this.left = 0;
    else {
      this.left = Math.min(this.left, 1.5);
      this.next = 12 + R() * 20;
    }
  }
  step(dt) {
    const g = this.g,
      h = dt / (g.day || 120),
      v = g.view,
      M = this.mode;
    if (M === "auto") {
      if (this.left > 0) this.left -= h;
      else if ((this.next -= h) < 0) {
        this.left = 1 + R() * 1.6;
        this.next = 22 + R() * 26;
      }
    } else if (M === "rain") this.left = 1;
    else this.left = 0;
    const on = this.left > 0 ? 1 : 0,
      coming = M === "auto" && this.next < 1.2 ? 1 - this.next / 1.2 : 0;
    this.cloud = lerp(this.cloud, Math.max(on, coming, M === "dry" ? 0 : this.wet * 0.28), 1 - Math.exp(-dt * 0.09));
    this.rain = clamp(this.rain + (on && this.cloud > 0.7 ? dt : -dt) * 0.05, 0, 1);
    this.wet =
      M === "wet"
        ? 0.86
        : M === "dry"
          ? Math.max(0, this.wet - dt * 0.2)
          : clamp(
              this.wet +
                (this.rain > 0.1 ? h * 2.4 * this.rain : (-h / 8.5) * (0.35 + Math.max(0, v.sunDir?.y || 0) * 2)),
              0,
              1,
            );
    v.overcast = this.cloud;
    if (this.rain > 0.6 && (this.bolt -= dt) < 0) {
      this.bolt = 14 + R() * 30;
      this.flash = 0.22;
      const d = 1 + R() * 3;
      v.gfx.strike(d * 1.6);
      setTimeout(
        () =>
          audio.shot(R() < 0.5 ? "thunder0" : "thunder1", 0.8 / d, 0.9 + R() * 0.15, R() - 0.5, 0.3, 900 + 1500 / d),
        d * 900,
      );
    }
    this.flash = Math.max(0, this.flash - dt);
    v.gfx.weather(this, v.wetHold); // the controller tells everything that is drawn
    v.bolt = v.gfx.bolt;
  }
}
