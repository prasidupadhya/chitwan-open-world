// Vehicle dynamics against real figures and textbook mechanics.
import { expect, test } from "vitest";
import { Car, Bike, SPEC, SURF, wetSurf, G } from "../../src/vehicles/physics.js";
/** One check with its measured value. */
const ok = (name, condition, value = "") =>
  test(name, () => expect(Boolean(condition), typeof value === "string" ? value : JSON.stringify(value)).toBe(true));
const flat = { h: () => 0 },
  mk = (k) => (SPEC[k].two ? new Bike(k, 0, 0, 0, 0) : new Car(k, 0, 0, 0, 0)),
  dt = 1 / 60;
const run = (b, s, c, env = flat, f) => {
    for (let t = 0; t < s; t += dt) {
      b.step(dt, typeof c === "function" ? c(t) : c, env);
      if (f && f(t)) return t;
    }
    return s;
  },
  pos = (b) => (b.p ? [b.p[0], b.p[1] - b.s.h, b.p[2]] : [b.x, b.y, b.z]);
// name: [0-60 km/h s, 0-100 km/h s, top km/h] of the real machines, with tolerance
const REAL = {
  hatch: [5.8, 14.5, 148],
  sedan: [4.7, 10.4, 188],
  ev: [3.6, 7.6, 165],
  suv: [5.6, 14, 155],
  micro: [8, 24, 135],
  bus: [17, 0, 100],
  truck: [20, 0, 88],
  tractor: [0, 0, 33],
  safari: [16, 0, 58],
  scooter: [8.2, 0, 86],
  bike: [5.3, 18.5, 112],
  duke: [2.6, 5.7, 165],
};
const out = {};
for (const k in REAL) {
  const b = mk(k);
  run(b, 1, {});
  let a = 0,
    c = 0;
  run(b, 100, { thr: 1 }, flat, (t) => {
    if (!a && b.vf > 60 / 3.6) a = t;
    if (!c && b.vf > 100 / 3.6) c = t;
  });
  const top = b.vf * 3.6;
  out[k] = [+a.toFixed(1), +c.toFixed(1), Math.round(top)];
  const w = (x, y, e) => !y || Math.abs(x - y) <= y * e;
  ok(
    `${k} 0-60, 0-100, top speed`,
    w(a, REAL[k][0], 0.3) && w(c, REAL[k][1], 0.3) && w(top, REAL[k][2], 0.12),
    `sim ${out[k]}  real ${REAL[k]}`,
  );
}
for (const k of ["sedan", "bus", "bike"]) {
  const b = mk(k);
  run(b, 60, { thr: 1 }, flat, () => (b.vf > 50 / 3.6 && k !== "bus") || b.vf > 50 / 3.6);
  const z = pos(b)[2],
    v0 = b.vf;
  run(b, 9, { br: 1 }, flat, () => b.vf < 0.1);
  const d = pos(b)[2] - z,
    g = (v0 * v0) / 2 / d / G;
  ok(`${k} stops from 50 km/h`, g > 0.5 && g < 1.02, `${d.toFixed(1)} m, ${g.toFixed(2)} g`);
}
{
  const b = mk("sedan");
  run(b, 60, { thr: 1 }, flat, () => b.vf > 20);
  let mx = 0;
  run(
    b,
    6,
    () => ({ thr: b.vf < 20 ? 0.6 : 0, st: 1 }),
    flat,
    (t) => {
      if (t > 2) mx = Math.max(mx, Math.abs(b.w[1] * b.vf) / G);
    },
  );
  ok("sedan cornering limit", mx > 0.66 && mx < 1.05, mx.toFixed(2) + " g");
  ok(
    "car leans out of the bend",
    Math.abs(Math.asin(b.X[1])) > 0.008 && Math.abs(Math.asin(b.X[1])) < 0.14,
    (Math.asin(b.X[1]) * 57.3).toFixed(1) + " deg",
  );
  ok("steering left turns left (yaw grows)", b.w[1] > 0, b.w[1].toFixed(2));
}
{
  const b = mk("bike");
  run(b, 60, { thr: 1 }, flat, () => b.vf > 14);
  let first = 0,
    y0 = b.ψ,
    low = 0;
  run(b, 0.14, { st: 1, thr: 0.3 }, flat, () => {
    first = Math.min(first, b.st);
    low = Math.min(low, b.ψ);
  });
  ok(
    "bike counter-steers with the bars, but the bike itself never swings the wrong way",
    first < -0.01 && low > -0.004 && b.φ > 0,
    `${(first * 57.3).toFixed(1)} deg/s, lean ${(b.φ * 57.3).toFixed(1)} deg`,
  );
  run(b, 3, () => ({ st: 1, thr: b.vf < 14 ? 0.5 : 0 }));
  const need = Math.atan((b.vf * b.dψ) / G);
  ok(
    "steady lean = atan(v x yaw rate / g)",
    Math.abs(need - b.φ) < 0.03 && b.φ > 0.3,
    `${(b.φ * 57.3).toFixed(1)} vs ${(need * 57.3).toFixed(1)} deg`,
  );
  void y0;
}
{
  const b = mk("sedan");
  run(b, 2, {});
  ok(
    "settles still and level",
    Math.hypot(...b.v) < 0.02 && Math.abs(pos(b)[1]) < 0.02,
    pos(b)
      .map((v) => v.toFixed(3))
      .join(),
  );
  const l = { h: (x, z) => z * 0.18 };
  const c = mk("suv");
  run(c, 5, { br: 1 }, l);
  ok("parked on a 10 degree hill it stays put", Math.abs(pos(c)[2]) < 0.35, pos(c)[2].toFixed(2));
}
for (const k of ["suv", "duke"]) {
  const b = mk(k),
    ramp = { h: (x, z) => (z < 160 ? 0 : z < 172 ? (z - 160) * 0.2 : 0) };
  let air = 0,
    vy = 0,
    was = 0,
    y0 = 0,
    a = 0,
    c = 0;
  run(b, 30, { thr: 1 }, ramp, () => {
    if (b.air > 0 && !was) {
      a = b.v[1];
      c = pos(b)[1];
    }
    was = b.air > 0;
    if (b.air > air) {
      air = b.air;
      vy = a;
      y0 = c;
    }
    return pos(b)[2] > 260;
  });
  const ft = (vy + Math.sqrt(vy * vy + 2 * G * y0)) / G;
  ok(
    `${k} jump: time in the air matches free fall`,
    Math.abs(air - ft) < ft * 0.22 && air > 0.3,
    `${air.toFixed(2)} s vs ${ft.toFixed(2)} s`,
  );
  ok(`${k} lands and drives on`, b.up > 0.9 && b.vf > 8, b.vf.toFixed(1));
}
{
  const d = {};
  for (const s of ["road", "dirt", "grass", "sand"]) {
    const b = mk("hatch");
    run(b, 60, { thr: 1 }, flat, () => b.vf > 14);
    const z = pos(b)[2];
    run(b, 12, { br: 1 }, { h: () => 0, surf: SURF[s] }, () => b.vf < 0.1);
    d[s] = +(pos(b)[2] - z).toFixed(1);
  }
  {
    const st = (m) => {
        const b = mk("sedan");
        run(b, 60, { thr: 1 }, flat, () => b.vf > 14);
        const z = pos(b)[2];
        run(b, 12, { br: 1 }, { h: () => 0, surf: wetSurf(SURF.road, m) }, () => b.vf < 0.1);
        return +(pos(b)[2] - z).toFixed(1);
      },
      D = [st(0), st(0.86)];
    ok("wet road: braking distance 1.3 to 1.6 times the dry one", D[1] / D[0] > 1.25 && D[1] / D[0] < 1.65, D);
  }
  ok("longer stops on loose ground", d.road < d.dirt && d.dirt < d.grass, d);
}
{
  const b = mk("hatch");
  run(b, 60, { thr: 1 }, flat, () => b.vf > 15);
  const y = b.yaw;
  run(b, 1.1, { st: 1, hb: 1 });
  ok("handbrake swings the tail", Math.abs(b.yaw - y) > 0.9, ((b.yaw - y) * 57.3).toFixed(0) + " deg");
}
{
  const t = performance.now(),
    b = mk("sedan");
  for (let i = 0; i < 6000; i++) b.step(dt, { thr: 1, st: Math.sin(i * 0.02) }, flat);
  const c = mk("bike"),
    t2 = performance.now();
  for (let i = 0; i < 6000; i++) c.step(dt, { thr: 1, st: Math.sin(i * 0.02) }, flat);
  ok(
    "cheap: under 0.05 ms a frame",
    (t2 - t) / 6000 < 0.05,
    `car ${((t2 - t) / 6).toFixed(0)} us, bike ${((performance.now() - t2) / 6).toFixed(0)} us`,
  );
  ok("stays finite after wild driving", [...b.p, ...b.q, c.x, c.y, c.φ].every(Number.isFinite), "ok");
}
{
  // a vehicle whose very first instant is off the ground must stay a valid number and land
  const { Car: C_, Bike: B_, SPEC: S_, SURF: U_ } = await import("../../src/vehicles/physics.js");
  const bad = [];
  for (const k of Object.keys(S_)) {
    if (["canoe", "jetski", "motorboat"].includes(k)) continue;
    for (const up of [0.1, 0.5, 3])
      for (const yaw of [0, 2.1]) {
        const b = S_[k].two ? new B_(k, 0, up, 0, yaw) : new C_(k, 0, up, 0, yaw),
          E = { h: () => 0, surf: U_.road };
        for (let i = 0; i < 90; i++) b.step(1 / 30, { thr: 0.3, br: 0, st: 0.2 }, E);
        const q = b.p ? b.base() : [b.x, b.y, b.z];
        if (![...q, b.vf, b.yaw].every(Number.isFinite) || Math.abs(q[1]) > 0.6)
          bad.push([k, up, q.map((n) => +(+n).toFixed(2))]);
      }
  }
  ok("vehicles that start in the air stay valid and land", !bad.length, bad.slice(0, 4));
}
