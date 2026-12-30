// Sounds made by calculation: the elephant, the peacock and the building blocks for them.

import { clamp, lerp } from "../world/world.js";

export const SR = 44100,
  TAU = Math.PI * 2,
  R = Math.random,
  B = new Map();

const make = (sec, f, sr = 32000, norm = 0.9) => {
  const n = (sec * sr) | 0,
    b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: sr }), // also works before there is a sound card
    d = b.getChannelData(0);
  f(d, n, sr);
  let m = 0;
  for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i]));
  if (m) for (let i = 0; i < n; i++) d[i] *= norm / m;
  return b;
};

const biq = (type, f, q, sr) => {
  const w = (TAU * f) / sr,
    s = Math.sin(w),
    c = Math.cos(w),
    a = s / (2 * q),
    a0 = 1 + a;
  let b0,
    b1,
    b2,
    x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  if (type === "bp") {
    b0 = a;
    b1 = 0;
    b2 = -a;
  } else if (type === "lp") {
    b0 = b2 = (1 - c) / 2;
    b1 = 1 - c;
  } else {
    b0 = b2 = (1 + c) / 2;
    b1 = -1 - c;
  }
  return (x) => {
    const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - a) * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
};

const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d)),
  fadeEnds = (d, n, k = 900) => {
    for (let i = 0; i < k && i < n; i++) {
      d[i] *= i / k;
      d[n - 1 - i] *= i / k;
    }
  },
  loopable = (d, n, x) => {
    for (let i = 0; i < x; i++) {
      const f = i / x;
      d[i] = d[i] * f + d[n - x + i] * (1 - f);
    }
  };

const swell = (a, b) => (u) => (u < a ? (u / a) ** 1.3 : u > b ? Math.max(0, (1 - u) / (1 - b)) ** 1.2 : 1);

const throat = (o) =>
  make(o.t, (d, n, sr) => {
    const F = o.form.map(([f, q, g]) => [biq("bp", f, q, sr), g]),
      lp = biq("lp", o.lp || 5000, 0.7, sr);
    let ph = 0,
      j = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr,
        u = t / o.t;
      if (i % 160 === 0) j = (R() - 0.5) * (o.jit || 0.04);
      ph += (o.f(u) * (1 + j)) / sr;
      const p = ph % 1,
        sub = o.sub ? (Math.floor(ph) % 2 ? 1 - o.sub : 1) : 1;
      const src =
        ((p < 0.55 ? Math.sin((p / 0.55) * Math.PI) ** 2 : 0) - 0.27) * sub * 2 +
        (R() * 2 - 1) * (o.nz || 0) * (0.4 + 0.6 * (p < 0.5 ? 1 : 0));
      let y = src * (o.dry ?? 0.15);
      for (const [f, g] of F) y += f(src) * g;
      d[i] = lp(y) * o.e(u) * (o.am ? 1 - o.am + o.am * Math.sin(t * TAU * o.amf) ** 2 : 1);
    }
    fadeEnds(d, n, 300);
  });

const BANK = {
  tiger: () =>
    throat({
      t: 2.1,
      f: (u) => 92 + 58 * Math.sin(Math.min(1, u * 1.7) * Math.PI) * (u < 0.6 ? 1 : 0.4),
      jit: 0.22,
      sub: 0.55,
      nz: 0.5,
      form: [
        [330, 3, 2.2],
        [720, 4, 1.6],
        [1250, 5, 0.7],
        [130, 2, 1.8],
      ],
      e: (u) => swell(0.12, 0.45)(u) * (0.75 + 0.25 * Math.sin(u * 60)),
      lp: 2600,
    }),
  leopard: () =>
    make(1.9, (d, n, sr) => {
      const a = biq("bp", 420, 1.4, sr),
        b = biq("bp", 1300, 2, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          c = (t * 2.7) % 1,
          e = c < 0.5 ? Math.sin(c * TAU) : -0.5 * Math.sin(c * TAU),
          x = (R() * 2 - 1) * (0.6 + 0.4 * Math.sin(t * TAU * 34));
        d[i] = (a(x) + b(x) * 0.5) * Math.max(0, e) * env(t, 0.05, 1.4);
      }
      fadeEnds(d, n);
    }),
  rhino: () =>
    make(1.5, (d, n, sr) => {
      const a = biq("bp", 150, 1.6, sr),
        b = biq("bp", 520, 1.5, sr),
        c = biq("lp", 1800, 0.7, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          e =
            env(t, 0.03, 0.16) +
            env(Math.max(0, t - 0.48), 0.04, 0.2) * (t > 0.48) +
            env(Math.max(0, t - 1.02), 0.04, 0.14) * (t > 1.02),
          x = R() * 2 - 1;
        d[i] = c(a(x) * 2.4 + b(x) + Math.sin(TAU * 58 * t) * 0.4) * e;
      }
      fadeEnds(d, n);
    }),
  elephant: () =>
    throat({
      t: 1.8,
      f: (u) => (u < 0.22 ? 300 + 900 * u : 500 + 130 * Math.sin(u * 9) - u * 120),
      jit: 0.05,
      nz: 0.28,
      sub: 0.12,
      form: [
        [620, 5, 2],
        [1350, 6, 2.2],
        [2500, 7, 1.4],
        [3600, 8, 0.7],
      ],
      e: swell(0.07, 0.62),
      lp: 6500,
      dry: 0.3,
    }),
  cow: () =>
    throat({
      t: 1.5,
      f: (u) => 118 + 46 * Math.sin(Math.min(1, u * 1.15) * Math.PI),
      jit: 0.02,
      nz: 0.06,
      form: [
        [290, 5, 2.4],
        [760, 6, 1.1],
        [2100, 7, 0.35],
      ],
      e: swell(0.18, 0.6),
      lp: 2600,
    }),
  dog: () =>
    make(0.62, (d, n, sr) => {
      const F = [
        [620, 4],
        [1250, 5],
        [2300, 6],
      ].map((q) => biq("bp", ...q, sr));
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          q = t > 0.32 ? t - 0.32 : t,
          e = q < 0.16 ? env(q, 0.008, 0.05) : 0;
        ph += (620 - 1700 * q) / sr;
        const x = (ph % 1) - 0.5 + (R() - 0.5) * 0.8;
        d[i] = F.reduce((a, f) => a + f(x), 0) * e;
      }
    }),
  deer: () =>
    throat({
      t: 0.34,
      f: (u) => 980 - 420 * u,
      jit: 0.02,
      nz: 0.15,
      form: [
        [1050, 5, 2.4],
        [2200, 6, 1],
      ],
      e: (u) => env(u * 0.34, 0.012, 0.085),
      lp: 5000,
    }),
  langur: () =>
    throat({
      t: 1.6,
      f: (u) => 330 + 120 * Math.sin(u * TAU * 4),
      jit: 0.02,
      nz: 0.1,
      form: [
        [480, 4, 2],
        [900, 5, 1],
      ],
      e: (u) => Math.max(0, Math.sin(u * TAU * 4)) * swell(0.1, 0.8)(u),
      lp: 2600,
    }),
  gaur: () =>
    throat({
      t: 1.2,
      f: (u) => 78 + 18 * Math.sin(u * 3),
      jit: 0.06,
      nz: 0.25,
      sub: 0.3,
      form: [
        [220, 4, 2.4],
        [560, 5, 1],
      ],
      e: swell(0.1, 0.5),
      lp: 1500,
    }),
  bear: () =>
    throat({
      t: 1.4,
      f: (u) => 88 + 40 * Math.sin(u * 8),
      jit: 0.28,
      nz: 0.6,
      sub: 0.5,
      form: [
        [380, 3, 2],
        [900, 4, 1.4],
        [1700, 5, 0.7],
      ],
      e: (u) => swell(0.06, 0.5)(u) * (0.6 + 0.4 * Math.sin(u * 31)),
      lp: 3200,
    }),
  boar: () =>
    throat({
      t: 0.8,
      f: (u) => 110 + 30 * Math.sin(u * 30),
      jit: 0.3,
      nz: 0.7,
      sub: 0.4,
      form: [
        [420, 3, 2],
        [1100, 4, 1.2],
      ],
      e: (u) => Math.abs(Math.sin(u * 9.4)) * swell(0.04, 0.7)(u),
      lp: 2800,
    }),
  croc: () =>
    make(1.4, (d, n, sr) => {
      const a = biq("bp", 90, 1.5, sr),
        b = biq("hp", 1500, 0.7, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          x = R() * 2 - 1;
        d[i] = (a(x) * 2.5 * (0.6 + 0.4 * Math.sin(t * TAU * 21)) + b(x) * 0.12) * swell(0.15, 0.5)(t / 1.4);
      }
    }),
  gharial: () => BANK.croc(),
  scream: () =>
    throat({
      t: 0.75,
      f: (u) => 520 + 380 * Math.sin(Math.min(1, u * 1.4) * Math.PI) + 30 * Math.sin(u * 50),
      jit: 0.03,
      nz: 0.12,
      form: [
        [850, 6, 2],
        [1500, 7, 1.6],
        [2900, 8, 1],
      ],
      e: swell(0.06, 0.5),
      lp: 6000,
    }),
  peacock: () =>
    throat({
      t: 1.05,
      f: (u) => (u < 0.5 ? 520 + 760 * u : 1100 - 640 * (u - 0.5) * 1.6),
      jit: 0.012,
      nz: 0.06,
      form: [
        [1000, 4, 2],
        [1900, 5, 2],
        [3100, 6, 1],
      ],
      e: swell(0.12, 0.7),
      lp: 7000,
    }),
  jackal: () =>
    throat({
      t: 2.6,
      f: (u) => 480 + 360 * Math.sin(Math.min(1, u * 1.3) * 1.7) + 14 * Math.sin(u * 60),
      jit: 0.01,
      nz: 0.03,
      form: [
        [700, 5, 2],
        [1500, 6, 0.8],
      ],
      e: swell(0.2, 0.7),
      lp: 3000,
    }),
  punch: () =>
    make(0.24, (d, n, sr) => {
      const a = biq("lp", 900, 0.8, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] =
          a(R() * 2 - 1) * env(t, 0.001, 0.02) * 1.2 + Math.sin(TAU * (120 * t - 180 * t * t)) * env(t, 0.002, 0.045);
      }
    }),
  slash: () =>
    make(0.32, (d, n, sr) => {
      for (let i = 0, y = 0, z = 0; i < n; i++) {
        const t = i / sr,
          f = 900 + 3800 * Math.sin(Math.min(1, t / 0.26) * Math.PI),
          k = (TAU * f) / sr,
          x = R() * 2 - 1;
        z += k * (x - y - z * 0.7);
        y += k * z;
        d[i] = z * Math.sin(Math.min(1, t / 0.3) * Math.PI) ** 2;
      }
    }),
  gun: () =>
    make(1.1, (d, n, sr) => {
      const a = biq("lp", 420, 0.7, sr),
        b = biq("bp", 1700, 0.7, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          x = R() * 2 - 1;
        d[i] = x * env(t, 0.0004, 0.012) * 1.5 + b(x) * env(t, 0.001, 0.05) * 1.3 + a(x) * env(t, 0.004, 0.2) * 1.6;
      }
    }),
  dart: () =>
    make(0.3, (d, n, sr) => {
      const a = biq("bp", 1500, 1.4, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] = a(R() * 2 - 1) * env(t, 0.003, 0.05);
      }
    }),
  crash: () =>
    make(1.1, (d, n, sr) => {
      const a = biq("lp", 500, 0.7, sr),
        P = Array.from({ length: 13 }, () => [260 + R() * 3300, 0.05 + R() * 0.22, R() * 6, R() * 0.06]);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          x = R() * 2 - 1;
        let y = a(x) * env(t, 0.002, 0.11) * 3 + x * env(t, 0.001, 0.03);
        for (const [f, k, p, s] of P) if (t > s) y += Math.sin(TAU * f * t + p) * Math.exp(-(t - s) / k) * 0.16;
        if (R() < 0.004 * Math.exp(-t * 3)) y += (R() - 0.5) * 2.5;
        d[i] = y;
      }
      fadeEnds(d, n, 40);
    }),
  scrape: () =>
    make(0.5, (d, n, sr) => {
      const a = biq("bp", 1900, 2.5, sr),
        b = biq("bp", 3400, 4, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          x = (R() * 2 - 1) * (0.5 + 0.5 * Math.sin(t * TAU * 83));
        d[i] = (a(x) + b(x)) * env(t, 0.02, 0.16);
      }
    }),
  thud: () =>
    make(
      0.4,
      (d, n, sr) => {
        const a = biq("lp", 170, 0.8, sr);
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          d[i] = a(R() * 2 - 1) * env(t, 0.004, 0.07) * 3 + Math.sin(TAU * (62 * t - 50 * t * t)) * env(t, 0.004, 0.09);
        }
      },
      16000,
    ),
  boom: () =>
    make(
      2.8,
      (d, n, sr) => {
        const a = biq("lp", 130, 0.7, sr),
          b = biq("lp", 900, 0.7, sr);
        for (let i = 0; i < n; i++) {
          const t = i / sr,
            x = R() * 2 - 1;
          d[i] =
            a(x) * env(t, 0.006, 0.75) * 5 +
            b(x) * env(t, 0.002, 0.22) * 2 +
            Math.sin(TAU * (54 * t - 9 * t * t)) * env(t, 0.003, 0.5);
        }
        fadeEnds(d, n, 20);
      },
      16000,
    ),
  splash: () =>
    make(1, (d, n, sr) => {
      const a = biq("bp", 700, 0.6, sr),
        D = [];
      for (let i = 0; i < 26; i++) D.push([0.05 + R() * 0.7, 500 + R() * 1500]);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        let y = a(R() * 2 - 1) * env(t, 0.02, 0.2) * 1.6;
        for (const [s, f] of D)
          if (t > s && t < s + 0.06)
            y += Math.sin(TAU * (f + (t - s) * 7000) * (t - s)) * Math.exp(-(t - s) / 0.014) * 0.3;
        d[i] = y;
      }
    }),
  bell: () =>
    make(3.2, (d, n, sr) => {
      const P = [
        [1, 1, 1.4],
        [2.02, 0.6, 1],
        [2.74, 0.5, 0.8],
        [3.9, 0.3, 0.5],
        [5.4, 0.22, 0.3],
        [0.5, 0.4, 1.8],
      ];
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        let y = 0;
        for (const [r, g, k] of P) y += Math.sin(TAU * 520 * r * t) * g * Math.exp(-t / k);
        d[i] = y * Math.min(1, t * 700);
      }
      fadeEnds(d, n, 30);
    }),
  coin: () =>
    make(
      0.5,
      (d, n, sr) => {
        for (let i = 0; i < n; i++) {
          const t = i / sr,
            q = t > 0.075 ? t - 0.075 : 0;
          d[i] =
            (Math.sin(TAU * 1976 * t) + 0.4 * Math.sin(TAU * 4210 * t)) * env(t, 0.001, 0.05) +
            (t > 0.075 ? (Math.sin(TAU * 2637 * q) + 0.4 * Math.sin(TAU * 5600 * q)) * env(q, 0.001, 0.12) : 0);
        }
      },
      SR,
      0.5,
    ),
  bad: () =>
    make(
      1,
      (d, n, sr) => {
        for (let i = 0; i < n; i++) {
          const t = i / sr,
            f = t < 0.3 ? 196 : t < 0.6 ? 174.6 : 146.8;
          d[i] =
            (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 2 * t) + 0.25 * Math.sin(TAU * f * 3.01 * t)) *
            env((t % 0.3) + (t > 0.6 ? t - 0.6 - (t % 0.3) : 0), 0.01, 0.22);
        }
        fadeEnds(d, n);
      },
      SR,
      0.6,
    ),
  door: () =>
    make(0.5, (d, n, sr) => {
      const a = biq("bp", 320, 1.5, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          q = t - 0.17;
        d[i] =
          a(R() * 2 - 1) * env(t, 0.002, 0.03) +
          (q > 0 ? (a(R() * 2 - 1) * 1.4 + Math.sin(TAU * 105 * q) * 0.7) * env(q, 0.002, 0.05) : 0);
      }
    }),
  power: () =>
    make(0.9, (d, n, sr) => {
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] =
          (Math.sin(TAU * (120 * t - 48 * t * t)) + 0.5 * Math.sign(Math.sin(TAU * (120 * t - 48 * t * t)))) *
            env(t, 0.002, 0.3) +
          (R() - 0.5) * env(t, 0.001, 0.02) * 2;
      }
    }),
  horn: () =>
    make(
      0.5,
      (d, n, sr) => {
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          let y = 0;
          for (const f of [412, 519])
            for (let h = 1; h < 9; h++) y += (Math.sin(TAU * f * h * t) / h) * (h === 3 || h === 5 ? 1.6 : 1);
          d[i] = Math.tanh(y * 0.8) * Math.min(1, t * 90, (0.5 - t) * 60);
        }
      },
      SR,
      0.5,
    ),
  bushorn: () =>
    make(
      1.25,
      (d, n, sr) => {
        const N = [440, 554.4, 659.3, 554.4, 440, 659.3, 880, 659.3];
        for (let i = 0; i < n; i++) {
          const t = i / sr,
            k = Math.min(7, (t / 0.15) | 0),
            q = t - k * 0.15,
            f = N[k];
          let y = 0;
          for (let h = 1; h < 8; h++) y += Math.sin(TAU * f * h * t) / h;
          d[i] = Math.tanh(y) * Math.min(1, q * 120, Math.max(0, 0.148 - q) * 160);
        }
      },
      SR,
      0.45,
    ),
  // footsteps
  sroad: () =>
    make(0.14, (d, n, sr) => {
      const a = biq("bp", 850, 1.1, sr),
        b = biq("lp", 220, 0.8, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          x = R() * 2 - 1;
        d[i] =
          a(x) * env(t, 0.002, 0.014) +
          b(x) * env(t, 0.003, 0.02) * 1.6 +
          (t > 0.045 ? a(x) * env(t - 0.045, 0.002, 0.012) * 0.5 : 0);
      }
    }),
  sleaf: () =>
    make(0.34, (d, n, sr) => {
      const a = biq("hp", 1500, 0.7, sr);
      let g = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        if (R() < 0.012 * env(t, 0.03, 0.12)) g = 0.4 + R();
        g *= 0.986;
        d[i] = a(R() * 2 - 1) * g;
      }
    }),
  sgravel: () =>
    make(0.26, (d, n, sr) => {
      const a = biq("bp", 2300, 1, sr);
      let g = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        if (R() < 0.02 * env(t, 0.015, 0.07)) g = 0.5 + R();
        g *= 0.974;
        d[i] = a(R() * 2 - 1) * g;
      }
    }),
  sgrass: () =>
    make(0.24, (d, n, sr) => {
      const a = biq("bp", 3000, 0.6, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] = a(R() * 2 - 1) * Math.sin(Math.min(1, t / 0.2) * Math.PI) ** 2 * (0.6 + 0.4 * R());
      }
    }),
  swater: () =>
    make(0.42, (d, n, sr) => {
      const a = biq("bp", 620, 0.8, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] =
          a(R() * 2 - 1) * env(t, 0.03, 0.08) + Math.sin(TAU * (340 * t + 900 * t * t)) * env(t, 0.02, 0.05) * 0.25;
      }
    }),
  // birds
  robin: () =>
    make(1.3, (d, n, sr) => {
      let ph = 0,
        S = [0, 3, 5, 8, 5, 3, 7].map((k) => 2300 * 2 ** (k / 12));
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          k = Math.min(6, (t / 0.18) | 0),
          q = t - k * 0.18;
        ph += (S[k] * (1 + 0.03 * Math.sin(q * 60))) / sr;
        d[i] = Math.sin(TAU * ph) * (q < 0.14 ? Math.sin((q / 0.14) * Math.PI) : 0);
      }
    }),
  barbet: () =>
    make(2.6, (d, n, sr) => {
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          q = t % 0.37;
        d[i] =
          (Math.sin(TAU * 760 * q) + 0.2 * Math.sin(TAU * 1520 * q)) *
          (q < 0.1 ? Math.sin((q / 0.1) * Math.PI) ** 2 : 0);
      }
    }),
  dove: () =>
    make(1.7, (d, n, sr) => {
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          k = t < 0.3 ? 0 : t < 0.75 ? 1 : 2,
          q = [t / 0.3, (t - 0.3) / 0.45, (t - 0.75) / 0.8][k];
        ph += [430, 500, 455][k] / sr;
        d[i] =
          Math.sin(TAU * ph) *
          Math.sin(clamp(q, 0, 1) * Math.PI) ** 0.8 *
          (k === 2 ? 0.6 + 0.4 * Math.sin(t * TAU * 11) : 1);
      }
    }),
  lapwing: () =>
    make(1.1, (d, n, sr) => {
      let ph = 0;
      const N = [
        [0, 0.12, 1500, 2300],
        [0.17, 0.09, 2200, 2000],
        [0.3, 0.11, 1800, 2700],
        [0.46, 0.3, 2600, 1500],
      ];
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          q = N.find((a) => t >= a[0] && t < a[0] + a[1]);
        if (!q) continue;
        const u = (t - q[0]) / q[1];
        ph += lerp(q[2], q[3], u) / sr;
        d[i] = (Math.sin(TAU * ph) + 0.4 * Math.sin(TAU * ph * 2)) * Math.sin(u * Math.PI);
      }
    }),
  owl: () =>
    make(1.9, (d, n, sr) => {
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          q = t < 0.22 ? t / 0.22 : t > 0.7 ? (t - 0.7) / 1.1 : -1;
        d[i] =
          q >= 0 && q <= 1
            ? Math.sin(TAU * 390 * t) * Math.sin(q * Math.PI) * (t > 0.7 ? 0.7 + 0.3 * Math.sin(t * 60) : 1)
            : 0;
      }
    }),
  // loops
  noise: () =>
    make(
      2,
      (d, n) => {
        for (let i = 0; i < n; i++) d[i] = R() * 2 - 1;
      },
      22050,
      0.8,
    ),
  river: () =>
    make(
      3.4,
      (d, n, sr) => {
        const a = biq("bp", 420, 0.5, sr),
          b = biq("bp", 1300, 0.8, sr);
        for (let i = 0; i < n; i++) {
          const t = i / sr,
            x = R() * 2 - 1;
          d[i] = a(x) + b(x) * (0.35 + 0.3 * Math.sin(t * 5.1) * Math.sin(t * 3.3));
        }
        for (let k = 0; k < 90; k++) {
          const s = (R() * (n - 2400)) | 0,
            f = 380 + R() * 900;
          for (let i = 0; i < 2000; i++)
            d[s + i] += Math.sin((TAU * (f + i * 0.3) * i) / sr) * Math.exp(-i / 420) * 0.5 * R();
        }
        loopable(d, n, 6000);
      },
      16000,
    ),
  cricket: () =>
    make(2.4, (d, n, sr) => {
      for (const [f, r, g, p] of [
        [4300, 2.5, 1, 0],
        [3900, 3.33, 0.6, 0.3],
        [5200, 1.67, 0.5, 0.55],
      ])
        for (let i = 0; i < n; i++) {
          const t = i / sr,
            q = (t * r + p) % 1;
          if (q < 0.45)
            d[i] += Math.sin(TAU * f * t) * g * Math.max(0, Math.sin(t * TAU * 38)) * Math.sin((q / 0.45) * Math.PI);
        }
    }),
  crowd: () =>
    make(
      4,
      (d, n, sr) => {
        const F = Array.from({ length: 7 }, () => [
          biq("bp", 260 + R() * 500, 4, sr),
          biq("bp", 900 + R() * 900, 5, sr),
          105 + R() * 130,
          R() * 9,
          2 + R() * 3,
        ]);
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          let y = 0;
          for (const f of F) {
            const x = ((t * f[2] * (1 + 0.06 * Math.sin(t * f[4])) + f[3]) % 1) - 0.5;
            y += (f[0](x) + f[1](x) * 0.5) * Math.max(0, Math.sin(t * f[4] * 1.9 + f[3])) ** 0.6;
          }
          d[i] = y;
        }
        loopable(d, n, 6000);
      },
      16000,
    ),
  squeal: () =>
    make(1, (d, n, sr) => {
      const a = biq("bp", 1150, 7, sr),
        b = biq("bp", 1720, 9, sr);
      for (let i = 0; i < n; i++) {
        const x = R() * 2 - 1;
        d[i] = a(x) + b(x) * 0.7;
      }
      loopable(d, n, 3000);
    }),
  crunch: () =>
    make(
      1.2,
      (d, n, sr) => {
        const a = biq("bp", 1700, 0.7, sr);
        let g = 0;
        for (let i = 0; i < n; i++) {
          if (R() < 0.011) g = 0.3 + R();
          g *= 0.984;
          d[i] = a(R() * 2 - 1) * (g + 0.12);
        }
        loopable(d, n, 3000);
      },
      22050,
    ),
  sirenN: () =>
    make(
      3.6,
      (d, n, sr) => {
        let ph = 0;
        for (let i = 0; i < n; i++) {
          const t = i / sr,
            f = 780 + 420 * (0.5 - 0.5 * Math.cos((t / 3.6) * TAU));
          ph += f / sr;
          d[i] = Math.tanh(1.6 * (Math.sin(TAU * ph) + 0.3 * Math.sin(TAU * ph * 2)));
        }
      },
      16000,
      0.6,
    ),
  // instruments, all tuned so that rate 1 = D4 (293.66 Hz)
  dhin: () =>
    make(
      0.7,
      (d, n, sr) => {
        let ph = 0;
        const a = biq("lp", 700, 0.8, sr);
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          ph += (88 + 34 * Math.exp(-t * 28)) / sr;
          d[i] =
            Math.sin(TAU * ph) * env(t, 0.002, 0.2) +
            0.22 * Math.sin(TAU * ph * 1.59) * env(t, 0.001, 0.07) +
            a(R() * 2 - 1) * env(t, 0.001, 0.012) * 0.8;
        }
      },
      16000,
    ),
  ghin: () =>
    make(
      0.75,
      (d, n, sr) => {
        let ph = 0;
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          ph += (76 + 46 * Math.sin(Math.min(1, t / 0.26) * 1.57)) / sr;
          d[i] = Math.sin(TAU * ph) * env(t, 0.004, 0.22);
        }
      },
      16000,
    ),
  na: () =>
    make(0.3, (d, n, sr) => {
      const a = biq("bp", 2300, 1.2, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] =
          Math.sin(TAU * 392 * t) * env(t, 0.001, 0.07) +
          0.55 * Math.sin(TAU * 786 * t) * env(t, 0.001, 0.045) +
          0.3 * Math.sin(TAU * 1180 * t) * env(t, 0.001, 0.03) +
          a(R() * 2 - 1) * env(t, 0.0005, 0.007);
      }
    }),
  ta: () =>
    make(0.14, (d, n, sr) => {
      const a = biq("bp", 1300, 0.9, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] = a(R() * 2 - 1) * env(t, 0.0005, 0.012) * 1.6 + Math.sin(TAU * 330 * t) * env(t, 0.001, 0.02) * 0.6;
      }
    }),
  jhyali: () =>
    make(
      0.5,
      (d, n, sr) => {
        const P = [3170, 4230, 5480, 6720, 8110, 9630].map((f) => [f, R() * 6]);
        for (let i = 0; i < n; i++) {
          const t = i / sr;
          let y = (R() - 0.5) * env(t, 0.001, 0.02) * 3;
          for (const [f, p] of P) y += Math.sin(TAU * f * t + p);
          d[i] = y * env(t, 0.001, 0.11);
        }
      },
      SR,
      0.5,
    ),
  pluck: () =>
    make(2, (d, n, sr) => {
      const N = Math.round(sr / 293.66),
        q = new Float32Array(N);
      for (let i = 0; i < N; i++) q[i] = (R() * 2 - 1) * Math.sin((i / N) * Math.PI * 1);
      for (let i = 0; i < n; i++) {
        const k = i % N,
          a = q[k],
          b = q[(k + 1) % N];
        d[i] = a;
        q[k] = (a * 0.52 + b * 0.48) * 0.9965;
      }
      fadeEnds(d, n, 60);
    }),
  bansuri: () =>
    make(2.4, (d, n, sr) => {
      let ph = 0;
      const a = biq("bp", 1500, 0.8, sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          v = Math.min(1, Math.max(0, t - 0.25) * 2.4);
        ph += (293.66 * (1 + 0.0065 * v * Math.sin(TAU * 5.2 * t) - 0.02 * Math.exp(-t * 26))) / sr;
        const p = TAU * ph;
        d[i] =
          (Math.sin(p) + 0.34 * Math.sin(2 * p) + 0.13 * Math.sin(3 * p) + 0.05 * Math.sin(4 * p)) *
            (1 + 0.1 * v * Math.sin(TAU * 5.2 * t + 1)) +
          a(R() * 2 - 1) * (0.1 + 0.55 * Math.exp(-t * 32));
      }
      fadeEnds(d, n, 700);
    }),
  sarangi: () =>
    make(2.4, (d, n, sr) => {
      let ph = 0;
      const F = [
        [440, 3, 1],
        [980, 5, 1],
        [1750, 6, 0.8],
        [2900, 7, 0.4],
      ].map(([f, q, g]) => [biq("bp", f, q, sr), g]);
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          v = Math.min(1, Math.max(0, t - 0.2) * 2.2);
        ph += (293.66 * (1 + 0.009 * v * Math.sin(TAU * 5.7 * t) - 0.03 * Math.exp(-t * 18))) / sr;
        const x = 2 * (ph % 1) - 1 + (R() - 0.5) * 0.22;
        let y = x * 0.22;
        for (const [f, g] of F) y += f(x) * g;
        d[i] = y * (0.88 + 0.12 * Math.sin(TAU * 5.7 * t));
      }
      fadeEnds(d, n, 1100);
    }),
  drone: () =>
    make(
      6,
      (d, n, sr) => {
        const S = [
          [0, 110],
          [1.5, 146.83],
          [3, 146.83],
          [4.5, 73.42],
        ];
        for (const [s, f] of S) {
          const N = Math.round(sr / f),
            q = new Float32Array(N);
          for (let i = 0; i < N; i++) q[i] = R() * 2 - 1;
          const o = (s * sr) | 0;
          for (let i = 0; i < 5.6 * sr; i++) {
            const k = i % N,
              a = q[k];
            d[(o + i) % n] += a * (1 + 0.5 * Math.sin((i / sr) * TAU * 0.7)) * Math.min(1, i / 300);
            q[k] = (a * 0.55 + q[(k + 1) % N] * 0.45) * 0.9985;
          }
        }
      },
      16000,
    ),
};

export const SYN = {
  whistle: () =>
    make(
      0.75,
      (d, n, sr) => {
        let a = 0;
        for (let i = 0; i < n; i++) {
          const t = i / sr,
            pea = Math.sin(TAU * 38 * t); // the ball that rolls inside
          a += (TAU * (2850 + 130 * pea)) / sr;
          d[i] = (Math.sin(a) + (R() - 0.5) * 0.25) * (0.7 + 0.3 * pea) * Math.min(1, t * 60, (0.75 - t) * 14);
        }
      },
      SR,
      0.5,
    ),
  elephant: () =>
    throat({
      t: 1.8,
      f: (u) => (u < 0.22 ? 300 + 900 * u : 500 + 130 * Math.sin(u * 9) - u * 120),
      jit: 0.05,
      nz: 0.28,
      sub: 0.12,
      form: [
        [620, 5, 2],
        [1350, 6, 2.2],
        [2500, 7, 1.4],
        [3600, 8, 0.7],
      ],
      e: swell(0.07, 0.62),
      lp: 6500,
      dry: 0.3,
    }),
  peacock: () =>
    throat({
      t: 1.05,
      f: (u) => (u < 0.5 ? 520 + 760 * u : 1100 - 640 * (u - 0.5) * 1.6),
      jit: 0.012,
      nz: 0.06,
      form: [
        [1000, 4, 2],
        [1900, 5, 2],
        [3100, 6, 1],
      ],
      e: swell(0.12, 0.7),
      lp: 7000,
    }),
}; // sounds no free recording was found for
