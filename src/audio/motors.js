// Engines and beds of sound that run in loops.

import { A, fineOK, fxG, get, index } from "./audio.js";
import { pipe } from "./engineSound.js";
import { R } from "./synthesis.js";
import { clamp } from "../world/world.js";

// ---------- engines ----------
const ENG = {
  bike: { r: [1700, 3800, 7600], idle: 1300, red: 9000, at: 1130 },
  scooter: { r: [1900, 4200, 7400], idle: 1600, red: 8000, at: 1180 },
  duke: { r: [1800, 4200, 8600], idle: 1500, red: 9800, at: 1120 },
  car: { r: [1100, 2600, 5200], idle: 850, red: 6400, at: 852 },
  diesel: { r: [900, 1900, 3600], idle: 700, red: 4300, at: 640 },
  big: { r: [700, 1400, 2400], idle: 550, red: 2700, at: 780 },
};

const KINDS = {
  hatch: "car",
  sedan: "car",
  gypsy: "car",
  suv: "diesel",
  police: "diesel",
  micro: "diesel",
  bus: "big",
  truck: "big",
  tractor: "big",
  bike: "bike",
  scooter: "scooter",
  duke: "duke",
  jetski: "duke",
  motorboat: "scooter",
};

const joins = new WeakMap(),
  join = (b, end) => {
    // move the end of a loop by up to 5 ms to where the wave carries on without a step
    let e = joins.get(b);
    if (e) return e;
    const d = b.getChannelData(0),
      r = b.sampleRate,
      a = (0.1 * r) | 0,
      z = (end * r) | 0;
    let m = 1e9;
    for (let i = (-r / 200) | 0; i <= r / 200; i++) {
      if (z + i + 40 > d.length) break;
      let q = 0;
      for (let j = -40; j < 40; j++) q += Math.abs(d[a + j] - d[z + i + j]) * (j > -4 && j < 4 ? 6 : 1);
      if (q < m) {
        m = q;
        e = (z + i) / r;
      }
    }
    e ||= end;
    joins.set(b, e);
    return e;
  };

const loopOf = (k, at = 0) => {
  const b = get(k);
  if (!b) return null;
  const s = A.createBufferSource();
  s.buffer = b;
  s.loop = true;
  if (b.duration > 0.4) {
    s.loopStart = 0.1;
    s.loopEnd = b.duration > 0.5 ? join(b, Math.max(0.2, index[k][2] - 0.1)) : Math.max(0.2, index[k][2] - 0.1);
  }
  s.start(A.currentTime, 0.1 + R() * Math.max(0.01, b.duration * 0.4));
  void at;
  return s;
};

export class Motor {
  constructor() {
    this.g = A.createGain();
    this.g.gain.value = 0;
    this.f = A.createBiquadFilter();
    this.f.type = "lowpass";
    this.f.Q.value = 0.5;
    this.pan = A.createStereoPanner();
    this.f.connect(this.g).connect(this.pan).connect(fxG);
    this.k = null;
  }
  off(T, t = 0.3) {
    for (const s of this.s || []) s.stop(T + t);
    this.s = null;
    this.k = null;
    this.eng = null;
  }
  set(k, rpm, load, vol, pan = 0) {
    const T = A.currentTime;
    if (!Number.isFinite(rpm + load + vol + pan)) return;
    if (vol < 0.004) {
      if (this.k) {
        this.g.gain.setTargetAtTime(0, T, 0.06);
        this.off(T);
      }
      return;
    }
    const key = k === "ev" || k === "safari" ? "ev" : KINDS[k] || "car";
    if (key !== this.k) {
      if (this.k) this.off(T, 0.08);
      if (key === "ev") {
        const o = A.createOscillator(),
          g = A.createGain();
        o.type = "triangle";
        o.connect(g).connect(this.f);
        o.start();
        this.s = [o];
        this.gs = [g];
      } else if (this.fine && fineOK && pipe(A, key)) {
        const n = new AudioWorkletNode(A, "engine", { numberOfInputs: 0, outputChannelCount: [1] }),
          c = A.createConvolver();
        c.normalize = false;
        c.buffer = pipe(A, key);
        n.port.postMessage(key);
        n.connect(c).connect(this.f);
        this.s = [
          {
            stop: (t) =>
              setTimeout(
                () => {
                  n.port.postMessage(0);
                  n.disconnect();
                  c.disconnect();
                },
                Math.max(0, t - A.currentTime) * 1000 + 60,
              ),
          },
        ];
        this.eng = n;
      } else {
        const N = ["idle", 0, 1, 2].map((i) => `E_${key}${i === "idle" ? "_idle" : i}`);
        if (N.some((n) => !get(n))) {
          this.k = null;
          return;
        }
        this.s = N.map((n) => loopOf(n));
        this.gs = this.s.map((s) => {
          const g = A.createGain();
          g.gain.value = 0;
          s.connect(g).connect(this.f);
          return g;
        });
      }
      this.k = key;
    }
    if (key === "ev") {
      this.s[0].frequency.setTargetAtTime(90 + rpm * 0.11, T, 0.06);
      this.gs[0].gain.setTargetAtTime(0.03 + load * 0.05, T, 0.1);
      this.f.frequency.setTargetAtTime(2600, T, 0.1);
    } else if (this.eng) {
      const e = ENG[key],
        P = this.eng.parameters,
        x = clamp((rpm - e.idle) / (e.red - e.idle), 0, 1);
      P.get("rpm").setTargetAtTime(Math.max(rpm, e.at * 0.9), T, 0.03);
      P.get("load").setTargetAtTime(clamp(load, 0, 1), T, 0.05);
      this.f.frequency.setTargetAtTime(2200 + load * 4500 + x * 4000, T, 0.09);
      vol *= 0.85 + x * 0.45;
    } else {
      const e = ENG[key],
        P = [e.at, ...e.r],
        q = Math.max(rpm, e.at * 0.9);
      let i = 0;
      while (i < 2 && q > P[i + 1]) i++;
      const w = clamp(Math.log(q / P[i]) / Math.log(P[i + 1] / P[i]), 0, 1);
      this.s.forEach((s, j) => {
        s.playbackRate.setTargetAtTime(clamp(q / P[j], 0.5, 2.2), T, 0.035);
        const g = j === i ? Math.cos((w * Math.PI) / 2) : j === i + 1 ? Math.sin((w * Math.PI) / 2) : 0;
        this.gs[j].gain.setTargetAtTime(g, T, 0.05);
      });
      const x = clamp((rpm - e.idle) / (e.red - e.idle), 0, 1);
      this.f.frequency.setTargetAtTime(700 + load * 3800 + x * 3600, T, 0.09);
      vol *= 0.55 + load * 0.4 + x * 0.35;
    }
    this.g.gain.setTargetAtTime(vol, T, 0.06);
    this.pan.pan.setTargetAtTime(pan, T, 0.1);
  }
}

export class Loop {
  constructor(k, f = 0, dest = null) {
    this.k = k;
    this.f0 = f;
    this.dest = dest;
    this.v = 0;
  } // a bed that runs only while it can be heard
  set(v, rate = 1, f = 0, tc = 0.5) {
    const T = A.currentTime;
    if (v < 0.003) {
      if (this.s) {
        this.g.gain.setTargetAtTime(0, T, tc * 0.6);
        this.s.stop(T + tc * 4);
        this.s = null;
      }
      return;
    }
    if (!this.s) {
      const s = loopOf(this.k);
      if (!s) return;
      this.s = s;
      this.g = A.createGain();
      this.g.gain.value = 0;
      if (this.f0) {
        this.fl = A.createBiquadFilter();
        this.fl.type = "lowpass";
        this.fl.frequency.value = this.f0;
        s.connect(this.fl)
          .connect(this.g)
          .connect(this.dest || fxG);
      } else s.connect(this.g).connect(this.dest || fxG);
    }
    this.g.gain.setTargetAtTime(v, T, tc);
    this.s.playbackRate.setTargetAtTime(rate, T, 0.1);
    if (f && this.fl) this.fl.frequency.setTargetAtTime(f, T, 0.15);
  }
}
