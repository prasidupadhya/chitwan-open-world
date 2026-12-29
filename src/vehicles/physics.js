// Vehicle dynamics. Cars: a rigid body on four sprung, damped wheels with slip-angle tyres, a friction circle, an engine with gears, drag and rolling resistance.
// Bikes: sprung in pitch, and balanced by the rider, who steers against the turn first to make the bike lean. SI units. No graphics here, so it is tested in Node.
export const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  sgn = (v) => (v < 0 ? -1 : 1),
  hyp = Math.hypot;
// kg incl. driver, kW, Nm at peak, red line, gears x final drive, drag area m2, centre-of-mass height, wheelbase, track, wheel radius, suspension Hz, driven axle
export const SPEC = {
  hatch: {
    m: 930,
    P: 49,
    T: 90,
    red: 6200,
    g: [14.9, 8.2, 5.4, 4.0, 3.2],
    cda: 0.68,
    h: 0.52,
    L: 2.27,
    a: 1.1,
    t: 1.4,
    R: 0.28,
    f: 1.5,
    drive: "f",
    H: 1.48,
    mu: 0.92,
  },
  sedan: {
    m: 1190,
    P: 89,
    T: 146,
    red: 6600,
    g: [14.2, 8.0, 5.5, 4.2, 3.4],
    cda: 0.64,
    h: 0.52,
    L: 2.71,
    a: 1.25,
    t: 1.52,
    R: 0.31,
    f: 1.45,
    drive: "f",
    H: 1.47,
    mu: 0.95,
  },
  ev: {
    m: 1825,
    P: 150,
    T: 310,
    red: 16000,
    g: [10.6],
    vmax: 44.6,
    cda: 0.7,
    h: 0.5,
    L: 2.71,
    a: 1.32,
    t: 1.58,
    R: 0.37,
    f: 1.5,
    drive: "f",
    H: 1.6,
    mu: 0.96,
    ev: 1,
  },
  suv: {
    m: 1960,
    P: 97,
    T: 320,
    red: 4200,
    g: [15.2, 8.6, 5.4, 3.9, 3.1],
    cda: 1.1,
    h: 0.74,
    L: 2.73,
    a: 1.3,
    t: 1.6,
    R: 0.37,
    f: 1.35,
    drive: "r",
    H: 1.82,
    mu: 0.88,
    diesel: 1,
  },
  gypsy: {
    m: 1240,
    P: 59,
    T: 104,
    red: 6200,
    g: [20.5, 12.4, 8, 6.1, 4.9],
    cda: 1.05,
    h: 0.68,
    L: 2.38,
    a: 1.18,
    t: 1.32,
    R: 0.36,
    f: 1.5,
    drive: "r",
    H: 1.75,
    mu: 0.86,
  },
  canoe: { m: 265, red: 1000, L: 5, f: 1, R: 1 },
  jetski: { m: 420, red: 7600, L: 3, f: 1, R: 1 },
  motorboat: { m: 780, red: 5600, L: 5, f: 1, R: 1 },
  police: {
    m: 1980,
    P: 118,
    T: 360,
    red: 4400,
    g: [15.2, 8.6, 5.4, 3.9, 3.1],
    cda: 1.1,
    h: 0.7,
    L: 2.73,
    a: 1.3,
    t: 1.6,
    R: 0.37,
    f: 1.45,
    drive: "r",
    H: 1.82,
    mu: 0.95,
    diesel: 1,
  },
  micro: {
    m: 2250,
    P: 75,
    T: 200,
    red: 4800,
    g: [17.5, 10, 6.4, 4.6, 3.7],
    cda: 1.3,
    h: 0.8,
    L: 3.05,
    a: 1.45,
    t: 1.6,
    R: 0.33,
    f: 1.4,
    drive: "r",
    H: 2.05,
    mu: 0.85,
    diesel: 1,
  },
  bus: {
    m: 9800,
    P: 134,
    T: 675,
    red: 2700,
    g: [30, 17.5, 10.6, 7, 5.1],
    cda: 5.4,
    h: 1.15,
    L: 6.3,
    a: 3.2,
    t: 2.1,
    R: 0.5,
    f: 1.25,
    drive: "r",
    H: 3.05,
    mu: 0.78,
    diesel: 1,
  },
  truck: {
    m: 11500,
    P: 134,
    T: 675,
    red: 2700,
    g: [34, 19, 11.5, 7.6, 5.8],
    cda: 5.6,
    h: 1.25,
    L: 4.7,
    a: 2.7,
    t: 1.96,
    R: 0.5,
    f: 1.35,
    drive: "r",
    H: 2.8,
    mu: 0.75,
    diesel: 1,
  },
  tractor: {
    m: 2150,
    P: 35,
    T: 180,
    red: 2400,
    g: [70, 36, 16.5],
    cda: 2.4,
    h: 0.85,
    L: 1.9,
    a: 1.18,
    t: 1.45,
    R: 0.6,
    f: 1.9,
    drive: "r",
    H: 1.6,
    mu: 0.85,
    diesel: 1,
  },
  safari: {
    m: 430,
    P: 8,
    T: 28,
    red: 5200,
    g: [16, 9.4, 6.2, 4.6],
    vmax: 16.8,
    cda: 1.4,
    h: 0.55,
    L: 1.97,
    a: 1.08,
    t: 0.96,
    R: 0.24,
    f: 1.6,
    drive: "r",
    H: 1.8,
    mu: 0.8,
    tri: 1,
  },
  scooter: {
    m: 178,
    P: 6.6,
    T: 9.8,
    red: 8000,
    g: [17.5, 11.5, 8.2],
    cda: 0.5,
    h: 0.62,
    L: 1.26,
    a: 0.66,
    R: 0.24,
    f: 1.9,
    mu: 0.85,
    lat: 0.64,
    two: 1,
    cvt: 1,
  },
  bike: {
    m: 218,
    P: 10.4,
    T: 13.4,
    red: 9000,
    g: [31, 18.6, 13.4, 10.5, 8.8],
    cda: 0.42,
    h: 0.66,
    L: 1.26,
    a: 0.64,
    R: 0.31,
    f: 1.9,
    mu: 0.95,
    lat: 0.72,
    two: 1,
  },
  bmx: {
    m: 79,
    P: 0.52,
    T: 104,
    red: 430,
    g: [1],
    vmax: 11.2,
    cda: 0.45,
    h: 0.86,
    L: 0.95,
    a: 0.5,
    R: 0.255,
    f: 2.2,
    mu: 0.85,
    lat: 0.62,
    two: 1,
    ev: 1,
  }, // a strong rider: up to 360 N standing on the pedals, about 500 W in a sprint
  duke: {
    m: 238,
    P: 32,
    T: 37,
    red: 9800,
    g: [24, 16.5, 12.3, 9.9, 8.2, 7],
    cda: 0.4,
    h: 0.7,
    L: 1.36,
    a: 0.66,
    R: 0.31,
    f: 2,
    mu: 1.05,
    lat: 0.84,
    two: 1,
  },
};
// grip, rolling resistance, roughness in metres
export const wetSurf = ([mu, a, b], wet) => [mu * (1 - 0.34 * wet), a * (1 + wet * 0.25), b]; // wet asphalt holds about 70 % of dry, wet earth is slippery too
export const SURF = {
  road: [1, 0.013, 0.0035],
  dirt: [0.68, 0.028, 0.016],
  grass: [0.56, 0.055, 0.024],
  field: [0.5, 0.085, 0.034],
  sand: [0.5, 0.11, 0.016],
  gravel: [0.55, 0.06, 0.03],
  forest: [0.55, 0.06, 0.032],
  rock: [0.7, 0.04, 0.05],
};
const h2 = (i, j) => {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296 - 0.5;
};
export function rough(x, z) {
  x *= 1.7;
  z *= 1.7;
  const i = Math.floor(x),
    j = Math.floor(z),
    u = x - i,
    v = z - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  const p = h2(i, j),
    q = h2(i + 1, j),
    r = h2(i, j + 1),
    s = h2(i + 1, j + 1);
  return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b;
}

const grade = (d) => (Math.abs(d) > 0.46 ? 0 : d / 0.4); // a sudden drop is an edge, not a slope
class Engine {
  // torque curve, clutch at pull-away, automatic changes
  constructor(s) {
    this.s = s;
    this.gear = 0;
    this.rpm = s.red * 0.13;
    this.cut = 0;
    this.load = 0;
    const w = (s.P * 1000) / s.T;
    this.wp = Math.min(((s.red * Math.PI) / 30) * 0.97, w);
  }
  torque(w) {
    const s = this.s;
    if (s.ev) return Math.min(s.T, (s.P * 1000) / Math.max(w, 1));
    const r = (s.red * Math.PI) / 30,
      x = w / r;
    if (x > 1.02) return 0;
    const rise = s.diesel ? 0.62 + 0.38 * clamp((x - 0.15) / 0.3, 0, 1) : 0.7 + 0.3 * clamp((x - 0.18) / 0.42, 0, 1);
    return Math.min(s.T * rise, (s.P * 1000) / Math.max(w, 1));
  }
  force(v, thr, dt) {
    // newtons at the tyre
    const s = this.s,
      a = Math.abs(v),
      rev = thr < 0;
    this.cut = Math.max(0, this.cut - dt);
    const n = s.g.length,
      wOf = (g) => (a / s.R) * s.g[g],
      r = (s.red * Math.PI) / 30,
      up = s.ev ? 9 : 0.55 + 0.4 * Math.abs(thr);
    if (rev) this.gear = 0;
    else if (!this.cut) {
      const w = wOf(this.gear);
      if (this.gear < n - 1 && w > r * up) {
        this.gear++;
        this.cut = s.cvt ? 0 : s.two ? 0.13 : 0.24;
        this.shift = 1;
      } else if (
        this.gear > 0 &&
        wOf(this.gear - 1) < r * (up - 0.14 - (s.cvt ? 0 : 0.06)) &&
        wOf(this.gear) < r * (0.3 + 0.28 * Math.abs(thr))
      ) {
        this.gear--;
        this.cut = 0.1;
      }
    }
    const w0 = wOf(this.gear),
      launch = s.ev ? 0 : r * (0.16 + 0.38 * Math.abs(thr)),
      w = Math.max(w0, Math.abs(thr) > 0.03 && this.gear === 0 ? launch : 0),
      k = 1 - Math.exp(-dt * 14);
    this.rpm += (Math.max(s.ev ? 0 : s.red * 0.13, (w * 30) / Math.PI) - this.rpm) * k;
    this.load = Math.abs(thr);
    if (Math.abs(thr) < 0.03)
      return (
        -sgn(v) * (a > 0.5 ? ((s.T * (s.two ? 0.3 : 0.11) * s.g[this.gear]) / s.R) * clamp(w0 / r + 0.15, 0, 1) : 0)
      );
    if (this.cut > 0) return 0;
    const lim = rev ? clamp(1 - (a - 6) / 2, 0, 1) * 0.6 : w0 > r || a > (s.vmax || 1e9) ? 0 : 1;
    return ((this.torque(w) * thr * s.g[this.gear]) / s.R) * 0.88 * lim;
  }
}
const tyre = (vf, vs, Fz, mu, B) => {
  const al = Math.atan2(vs, Math.max(Math.abs(vf), 1.2));
  return -Fz * mu * Math.sin(1.42 * Math.atan(B * al));
};

export class Car {
  constructor(k, x, y, z, yaw) {
    const s = (this.s = SPEC[k]);
    this.eng = new Engine(s);
    this.p = [x, y + s.h, z];
    this.q = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
    this.v = [0, 0, 0];
    this.w = [0, 0, 0];
    const b = s.L - s.a,
      W = (s.W = s.t + 0.22),
      l = (s.len = s.L * 1.55);
    this.I = [
      ((s.m * (l * l + s.H * s.H)) / 12) * 1.0,
      ((s.m * (l * l + W * W)) / 12) * 1.05,
      ((s.m * (W * W + s.H * s.H)) / 12) * 1.1,
    ];
    const Wf = (s.m * G * b) / s.L,
      Wr = (s.m * G * s.a) / s.L,
      wh = (x, z, F, st, dr) => {
        const k = (F / G) * (s.f * 2 * Math.PI) ** 2;
        return {
          x,
          z,
          F0: F,
          k,
          d: 2 * 0.38 * Math.sqrt((k * F) / G),
          st,
          dr,
          c: 0,
          on: 1,
          h: y,
          gx: 0,
          gz: 0,
          slip: 0,
          wv: 0,
        };
      };
    this.wheels = s.tri
      ? [wh(0, s.a, Wf, 1, 0), wh(s.t / 2, -b, Wr / 2, 0, 1), wh(-s.t / 2, -b, Wr / 2, 0, 1)]
      : [
          wh(s.t / 2, s.a, Wf / 2, 1, s.drive !== "r"),
          wh(-s.t / 2, s.a, Wf / 2, 1, s.drive !== "r"),
          wh(s.t / 2, -b, Wr / 2, 0, s.drive !== "f"),
          wh(-s.t / 2, -b, Wr / 2, 0, s.drive !== "f"),
        ];
    this.nd = this.wheels.filter((w) => w.dr).length;
    this.st = 0;
    this.air = 0;
    this.vf = 0;
    this.skid = 0;
    this.drift = 0;
    this.surf = SURF.road;
    this.axes();
  }
  axes() {
    const [x, y, z, w] = this.q;
    this.X = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)];
    this.Y = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)];
    this.Z = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
  }
  impulse(jx, jy, jz, rx, ry, rz) {
    const m = this.s.m,
      v = this.v;
    v[0] += jx / m;
    v[1] += jy / m;
    v[2] += jz / m;
    this.torque(ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx);
  }
  torque(tx, ty, tz) {
    const { X, Y, Z, I, w } = this,
      a = (tx * X[0] + ty * X[1] + tz * X[2]) / I[0],
      b = (tx * Y[0] + ty * Y[1] + tz * Y[2]) / I[1],
      c = (tx * Z[0] + ty * Z[1] + tz * Z[2]) / I[2];
    w[0] += X[0] * a + Y[0] * b + Z[0] * c;
    w[1] += X[1] * a + Y[1] * b + Z[1] * c;
    w[2] += X[2] * a + Y[2] * b + Z[2] * c;
  }
  step(dt, c, env) {
    // c = { thr -1..1, br 0..1, st -1..1 (left positive), hb }; env.sport: the player's own cars, on good tyres with a quick rack and a driver who catches slides
    c.st ||= 0;
    const s = this.s,
      sport = env.sport ? 1 : 0,
      n = Math.max(1, Math.ceil(dt * 240 - 1e-6)),
      h = dt / n,
      sf = (this.surf = env.surf || SURF.road),
      mu =
        s.mu *
        sf[0] *
        (sport
          ? Math.max(1, Math.min(env.sport, (0.9 * s.t) / (2 * s.h) / s.mu))
          : 1) /* a tall car never gets more grip than it can stand on */,
      nimble = clamp((0.8 - s.h) / 0.28, 0, 1); /* 1 for low cars, near 0 for tall and heavy ones */
    this.axes();
    const oy = this.p[1] - s.h * this.Y[1];
    for (const w of this.wheels) {
      const x = this.p[0] + this.X[0] * w.x + this.Z[0] * w.z,
        z = this.p[2] + this.X[2] * w.x + this.Z[2] * w.z;
      w.px = x;
      w.pz = z;
      w.h = env.h(x, z, oy + 0.1);
      w.gx = grade(env.h(x + 0.4, z, oy + 0.1) - w.h);
      w.gz = grade(env.h(x, z + 0.4, oy + 0.1) - w.h);
    }
    let skid = 0;
    for (let i = 0; i < n; i++) {
      const { v, w: om, p, X, Y, Z } = this,
        vf = v[0] * Z[0] + v[1] * Z[1] + v[2] * Z[2],
        av = Math.abs(vf);
      this.vf = vf;
      // full lock: the angle of the tightest bend the tyres can hold, plus extra front slip for as long as the car turns less than the grip allows
      const fast = clamp(av / 30, 0, 1),
        lag = clamp(1.25 - (Math.abs(om[1]) * av) / (mu * G * 0.7), 0, 1),
        dm = Math.min(
          0.62,
          Math.atan((s.L * mu * G * (sport ? 1 : 0.92)) / Math.max(vf * vf, 0.1)) +
            (sport ? 0.012 + (0.03 + 0.02 * nimble) * fast * lag : 0.01),
        ),
        sl = sport && vf > 5 ? Math.atan2(v[0] * X[0] + v[1] * X[1] + v[2] * X[2], vf) : 0,
        catch_ = Math.abs(sl) > 0.09 ? clamp(sl - sgn(sl) * 0.09, -0.5, 0.5) * (c.hb ? 0.35 : 1.05) : 0,
        tgt = clamp(c.st * dm + catch_, -0.62, 0.62),
        rt =
          (h * Math.max(dm, Math.abs(catch_))) /
            (!c.st || c.st * this.st < 0
              ? sport
                ? 0.09
                : 0.16
              : sport
                ? 0.17 - 0.05 * nimble + 0.02 * fast
                : 0.26 + 0.12 * fast) +
          h * 0.02;
      this.st += clamp(tgt - this.st, -rt, rt); // hands turn the wheel; they do not teleport it
      let brake = c.br || 0,
        thr = c.thr || 0;
      if (thr < 0 && vf > 0.7) {
        brake = Math.max(brake, -thr);
        thr = 0;
      } else if (thr > 0 && vf < -0.7) {
        brake = Math.max(brake, thr);
        thr = 0;
      }
      if (!thr && av < 1.2) brake = Math.max(brake, 0.35);
      const Fd = (this.eng.force(vf, thr, h) / this.nd) * (sport && thr ? 1.22 : 1);
      if (sport && !c.hb && this.on > 2 && vf > 4) {
        const want = (vf * Math.tan(this.st)) / s.L / (1 + vf * vf * 0.0016),
          d = om[1] - want;
        if (Math.abs(d) > 0.12) {
          const k = 1 - Math.min(1, h * (c.st ? 1.6 : 3.4)) * (1 - 0.12 / Math.abs(d)),
            t = want + d * k - om[1];
          om[0] += Y[0] * t;
          om[1] += Y[1] * t;
          om[2] += Y[2] * t;
        }
      } /* the brakes on single wheels that every modern car uses against spinning */
      // handbrake: the tail lets go at once and grips again within a third of a second; the further it is out, the harder further turning is held back
      this.drift = c.hb ? 1 : Math.max(0, this.drift - h * 3);
      if (sport && this.drift && this.on > 2 && sl * om[1] < 0) {
        const t = -om[1] * Math.min(1, h * 9 * clamp((Math.abs(sl) - 0.25) / 0.35, 0, 1));
        om[0] += Y[0] * t;
        om[1] += Y[1] * t;
        om[2] += Y[2] * t;
      }
      let fx = 0,
        fy = -s.m * G,
        fz = 0;
      const T = [0, 0, 0],
        W = this.wheels,
        tip = sport && this.on < 4 ? 1 - clamp((Math.abs(X[1]) - 0.08) / 0.12, 0, 0.75) : 1, // a wheel is up and the car leans: less side grip lets it slide, not roll over
        sp = hyp(v[0], v[1], v[2]),
        dr = 0.5 * 1.2 * s.cda * sp;
      fx -= v[0] * dr;
      fy -= v[1] * dr;
      fz -= v[2] * dr;
      const add = (Fx, Fy, Fz, rx, ry, rz) => {
        fx += Fx;
        fy += Fy;
        fz += Fz;
        T[0] += ry * Fz - rz * Fy;
        T[1] += rz * Fx - rx * Fz;
        T[2] += rx * Fy - ry * Fx;
      };
      let on = 0;
      for (const w of W) {
        const rx = X[0] * w.x + Z[0] * w.z - Y[0] * (s.h - s.R),
          ry = X[1] * w.x + Z[1] * w.z - Y[1] * (s.h - s.R),
          rz = X[2] * w.x + Z[2] * w.z - Y[2] * (s.h - s.R),
          hx = p[0] + rx,
          hy = p[1] + ry,
          hz = p[2] + rz,
          gr =
            w.h +
            (hx - w.px) * w.gx +
            (hz - w.pz) * w.gz +
            (sf[2] > 0.004 || av > 3 ? rough(hx, hz) * sf[2] * 2 : 0) +
            (env.mark ? env.mark(hx, hz) : 0),
          nl = 1 / Math.sqrt(1 + w.gx * w.gx + w.gz * w.gz),
          N = [-w.gx * nl, nl, -w.gz * nl],
          c0 = (gr + s.R / nl - hy) * nl;
        const vx = v[0] + om[1] * rz - om[2] * ry,
          vy = v[1] + om[2] * rx - om[0] * rz,
          vz = v[2] + om[0] * ry - om[1] * rx,
          vn = vx * N[0] + vy * N[1] + vz * N[2];
        let F = 0;
        if (Y[1] > 0.25) {
          F = w.F0 + w.k * c0 - w.d * vn * (vn < 0 ? 0.85 : 1.15);
          if (c0 > 0.11) F += w.k * 7 * (c0 - 0.11);
          if (c0 < -w.F0 / w.k) F = 0;
          F = clamp(F, 0, w.F0 * 9);
        }
        w.F = F;
        w.c = clamp(c0, -0.13, 0.14);
        w.on = F > 0;
        if (!F) {
          w.wv += (vf - w.wv) * 0.01;
          continue;
        }
        on++;
        const pair = W.find((q) => q !== w && q.z === w.z);
        if (pair) {
          const ar = clamp((w.c - pair.c) * w.k * 0.55, -F * 0.5, w.F0);
          F += ar;
        }
        const sa = w.st ? this.st : 0,
          cs = Math.cos(sa),
          sn = Math.sin(sa);
        let f = [Z[0] * cs + X[0] * sn, Z[1] * cs + X[1] * sn, Z[2] * cs + X[2] * sn];
        const fn = f[0] * N[0] + f[1] * N[1] + f[2] * N[2];
        f = [f[0] - fn * N[0], f[1] - fn * N[1], f[2] - fn * N[2]];
        const fl = hyp(...f) || 1;
        f = [f[0] / fl, f[1] / fl, f[2] / fl];
        const l = [N[1] * f[2] - N[2] * f[1], N[2] * f[0] - N[0] * f[2], N[0] * f[1] - N[1] * f[0]]; // contact velocity: the hub, plus the arm to the ground
        const gx = rx - N[0] * s.R,
          gy = ry - N[1] * s.R,
          gz = rz - N[2] * s.R,
          ux = v[0] + om[1] * gz - om[2] * gy,
          uy = v[1] + om[2] * gx - om[0] * gz,
          uz = v[2] + om[0] * gy - om[1] * gx,
          wf = ux * f[0] + uy * f[1] + uz * f[2],
          ws = ux * l[0] + uy * l[1] + uz * l[2];
        const D = F * mu * clamp(1.05 - (0.07 * F) / w.F0, 0.7, 1.05),
          me = F / G;
        let lng = w.dr ? Fd : 0,
          lock = 0;
        if (brake) {
          const b = Math.min(brake * F * (w.st ? 1.05 : 0.82) * Math.min(1, mu * 1.1), ((Math.abs(wf) * me) / h) * 0.7);
          lng -= sgn(wf) * b;
        }
        if (c.hb && !w.st) {
          lock = 1;
          lng = -sgn(wf) * Math.min(D * (sport ? 0.5 : 0.72), ((Math.abs(wf) * me) / h) * 0.7);
        }
        lng -= sgn(wf) * Math.min(sf[1] * F, ((Math.abs(wf) * me) / h) * 0.4);
        const spin = Math.abs(lng) > D * (sport ? 1.35 : 1);
        lng = clamp(lng, -D * 0.97, D * 0.97);
        let lat = tyre(wf, ws, F, mu, lock ? 2.2 : w.st ? 9.5 : 11.5);
        lat = clamp(lat, ((-Math.abs(ws) * me) / h) * 0.55, ((Math.abs(ws) * me) / h) * 0.55);
        const mx =
          Math.sqrt(Math.max(0, D * D - lng * lng)) *
          tip *
          (w.st ? 1 : sport ? 1 - 0.45 * this.drift : lock ? 0.55 : 1);
        lat = clamp(lat, -mx, mx);
        w.slip = clamp((Math.abs(ws) - 0.9) / 5, 0, 1) + (spin && av < 18 ? 0.4 : 0) + (lock && av > 2 ? 0.6 : 0);
        skid = Math.max(skid, w.slip);
        w.wv = lock ? 0 : spin && w.dr ? wf + sgn(lng) * 5 : wf;
        add(
          N[0] * F + f[0] * lng + l[0] * lat,
          N[1] * F + f[1] * lng + l[1] * lat,
          N[2] * F + f[2] * lng + l[2] * lat,
          gx,
          gy,
          gz,
        );
      }
      this.on = on;
      this.air = on ? 0 : this.air + h;
      if (Y[1] < 0.8 || !on || this.crash > 0) {
        const g0 = W[0].h,
          HW = s.W / 2,
          HL = s.len / 2;
        for (const cx of [-HW, HW])
          for (const cy of [0.25 - s.h, s.H - s.h])
            for (const cz of [-HL, HL]) {
              const rx = X[0] * cx + Y[0] * cy + Z[0] * cz,
                ry = X[1] * cx + Y[1] * cy + Z[1] * cz,
                rz = X[2] * cx + Y[2] * cy + Z[2] * cz,
                w = W[cz > 0 ? 0 : W.length - 1],
                gh = w.h + (p[0] + rx - w.px) * w.gx + (p[2] + rz - w.pz) * w.gz,
                pen = gh - p[1] - ry;
              if (pen <= 0) continue;
              const ux = v[0] + om[1] * rz - om[2] * ry,
                uy = v[1] + om[2] * rx - om[0] * rz,
                uz = v[2] + om[0] * ry - om[1] * rx,
                F = clamp(s.m * (380 * Math.min(pen, 0.25) - 14 * uy), 0, s.m * G * 7),
                t = hyp(ux, uz),
                fr = Math.min(0.5 * F, (t * s.m * 0.2) / h) / (t || 1);
              add(-ux * fr, F, -uz * fr, rx, ry, rz);
              if (uy < -3) this.bang = Math.max(this.bang || 0, -uy);
            }
        void g0;
      }
      const m = s.m;
      v[0] += (fx / m) * h;
      v[1] += (fy / m) * h;
      v[2] += (fz / m) * h;
      this.torque(T[0] * h, T[1] * h, T[2] * h);
      const wl = hyp(...om);
      if (wl > 9) for (let k = 0; k < 3; k++) om[k] *= 9 / wl;
      const ad = 1 - (on ? 0.25 : 0.06) * h;
      om[0] *= ad;
      om[1] *= ad;
      om[2] *= ad;
      if (on && sp < 0.12 && !thr && Math.abs(om[1]) < 0.06) {
        v[0] *= 0.9;
        v[2] *= 0.9;
        om[1] *= 0.9;
      }
      p[0] += v[0] * h;
      p[1] += v[1] * h;
      p[2] += v[2] * h;
      const q = this.q,
        [a, b, d] = om,
        [x, y, z, w] = q,
        k = h / 2;
      q[0] = x + k * (a * w + b * z - d * y);
      q[1] = y + k * (b * w + d * x - a * z);
      q[2] = z + k * (d * w + a * y - b * x);
      q[3] = w - k * (a * x + b * y + d * z);
      const ql = hyp(...q);
      for (let j = 0; j < 4; j++) q[j] /= ql;
      this.axes();
    }
    this.crash = Math.max(0, (this.crash || 0) - dt);
    this.skid = skid;
  }
  get yaw() {
    return Math.atan2(this.Z[0], this.Z[2]);
  }
  get up() {
    return this.Y[1];
  }
  get lat() {
    return this.v[0] * this.X[0] + this.v[1] * this.X[1] + this.v[2] * this.X[2];
  }
  base() {
    return [this.p[0] - this.Y[0] * this.s.h, this.p[1] - this.Y[1] * this.s.h, this.p[2] - this.Y[2] * this.s.h];
  }
  right() {
    const y = this.yaw;
    this.q = [0, Math.sin(y / 2), 0, Math.cos(y / 2)];
    this.p[1] += 0.5;
    this.v = [0, 0, 0];
    this.w = [0, 0, 0];
    this.axes();
  }
}

export class Bike {
  constructor(k, x, y, z, yaw) {
    const s = (this.s = SPEC[k]);
    this.eng = new Engine(s);
    this.x = x;
    this.y = y;
    this.z = z;
    this.ψ = yaw;
    this.v = [0, 0, 0];
    this.vf = 0;
    this.vs = 0;
    this.vy = 0;
    this.th = 0;
    this.dth = 0;
    this.φ = 0;
    this.dφ = 0;
    this.dψ = 0;
    this.st = 0;
    this.on = 2;
    this.air = 0;
    this.skid = 0;
    this.over = 0;
    this.slide = 0;
    this.sm = 0;
    this.gas = 0;
    this.brk = 0;
    this.Fg = s.m * G;
    const b = s.L - s.a;
    this.Iy = s.m * 0.36;
    const F = (z) => (s.m * G * (z > 0 ? b : s.a)) / s.L;
    this.wheels = [s.a, -b].map((z) => {
      const F0 = F(z),
        k = (F0 / G) * (s.f * 2 * Math.PI) ** 2;
      return { x: 0, z, F0, k, d: 2 * 0.42 * Math.sqrt((k * F0) / G), c: 0, h: y, g: 0, on: 1, slip: 0, wv: 0 };
    });
    this.surf = SURF.road;
  }
  step(dt, c, env) {
    c.st ||= 0;
    const s = this.s,
      n = Math.max(1, Math.ceil(dt * 240 - 1e-6)),
      h = dt / n,
      sf = (this.surf = env.surf || SURF.road),
      mu = s.mu * sf[0],
      [F_, R_] = this.wheels,
      S = Math.sin(this.ψ),
      C = Math.cos(this.ψ),
      oy = this.y + 0.1;
    for (const w of this.wheels) {
      w.px = this.x + S * w.z;
      w.pz = this.z + C * w.z;
      w.h = env.h(w.px, w.pz, oy);
      w.g = grade(env.h(w.px + S * 0.4, w.pz + C * 0.4, oy) - w.h);
    }
    const x0 = this.x,
      z0 = this.z;
    let skid = 0;
    for (let i = 0; i < n; i++) {
      const v = this.vf,
        av = Math.abs(v),
        S = Math.sin(this.ψ),
        C = Math.cos(this.ψ);
      this.gas += clamp((c.thr || 0) - this.gas, -9 * h, 3.6 * h);
      if ((c.thr || 0) <= 0) this.gas = Math.min(this.gas, c.thr || 0);
      let brake = c.br || 0,
        thr = this.gas;
      if (thr < 0 && v > 0.7) {
        brake = Math.max(brake, -thr);
        thr = 0;
      } else if (thr > 0 && v < -0.7) {
        brake = Math.max(brake, thr);
        thr = 0;
      }
      if (thr < 0) thr *= 0.35;
      if (!thr && av < 0.5) brake = Math.max(brake, 0.4);
      this.brk += clamp(brake - this.brk, -9 * h, 4.5 * h);
      brake = this.brk;
      if (this.th < -0.2) thr *= clamp(1 + (this.th + 0.2) * 5, 0, 1); // the rider eases off as the front lifts
      const gone = (this.x - x0) * S + (this.z - z0) * C,
        N = this.wheels.map((w) => {
          const gr =
              w.h +
              gone * w.g +
              (sf[2] > 0.004 || av > 3 ? rough(this.x + S * w.z, this.z + C * w.z) * sf[2] * 2 : 0) +
              (env.mark ? env.mark(this.x + S * w.z, this.z + C * w.z) : 0),
            hub = this.y - w.z * Math.sin(this.th),
            c0 = gr - hub,
            vn = this.vy - w.z * this.dth - w.g * v;
          let F = w.F0 + w.k * c0 - w.d * vn;
          if (c0 > 0.12) F += w.k * 6 * (c0 - 0.12);
          if (c0 < -w.F0 / w.k) F = 0;
          w.c = clamp(c0, -0.13, 0.15);
          w.F = F = clamp(F, 0, w.F0 * 9);
          w.on = F > 0;
          return F;
        });
      const on = (this.on = (N[0] > 0) + (N[1] > 0)),
        Fz = N[0] + N[1];
      this.air = on ? 0 : this.air + h;
      const lift = this.th > 0.1 ? clamp(1 - (this.th - 0.1) * 9, 0, 1) : 1;
      let drv = on && N[1] ? this.eng.force(v, thr, h) : (this.eng.force(v, thr, h), 0);
      const Dr = N[1] * mu,
        Df = N[0] * mu;
      const spin = Math.abs(drv) > Dr;
      drv = clamp(drv, -Dr, Dr);
      let bf = brake * Math.min(Df * 0.92, N[0] * 1.02) * lift,
        br = brake * Math.min(Dr * 0.75, N[1] * 0.6);
      if (c.hb) br = Dr * 0.85;
      const cap = ((av * s.m) / h) * 0.5,
        la = this.ay_ || 0,
        room = c.hb ? 1e9 : Math.sqrt(Math.max(0.04, 1 - ((s.m * la) / Math.max(1, Fz * mu)) ** 2)) * Fz * mu * 0.96;
      drv = clamp(drv, -room, room);
      let B = Math.min(bf + br, cap, room); // brakes give way to cornering, like a lean-sensitive ABS
      const Fx = drv - sgn(v) * B;
      const g = (N[0] * F_.g + N[1] * R_.g) / (Fz || 1);
      const drag = 0.5 * 1.2 * s.cda * v * av + (av > 0.05 ? sgn(v) * sf[1] * Fz : 0); // drive and brakes act at the road, below the centre of mass, so the bike squats and dives
      this.vf += ((Fx - drag - (on ? s.m * G * g : 0)) / s.m) * h;
      this.vy += (Fz / s.m - G) * h;
      const bend = -s.h * Fx + N[1] * -R_.z - N[0] * F_.z;
      this.dth += (bend / this.Iy) * h;
      if (!on)
        this.dth -=
          this.dth * 0.8 * h + (this.th - clamp(-Math.atan2(this.vy, Math.max(av, 3)) * 0.5, -0.35, 0.35)) * 5 * h;
      else this.dth *= 1 - 1.5 * h;
      this.th = clamp(this.th + this.dth * h, -0.75, 0.75);
      this.y += this.vy * h;
      // The rider. Keys say how much to turn; the hands take a moment, the lean follows, and the bike turns because it leans (a = g tan lean). Below walking pace it is steered by the bars alone.
      this.Fg += (Fz - this.Fg) * Math.min(1, h * 9);
      const cap2 = Math.sqrt(Math.max(0, (this.Fg * mu) ** 2 - Fx * Fx)) / s.m,
        k = clamp((av - 1.4) / 3, 0, 1),
        w = k * k * (3 - 2 * k),
        am = Math.min((v * v) / (2 + 0.55 * av), s.lat * G * Math.min(1, mu / s.mu + 0.12), mu * G * 0.8),
        st = c.st,
        back = !st || st * this.sm < 0,
        rate = back ? 9.5 : 7.4 - clamp(av / 28, 0, 1) * 1.2;
      this.sm += clamp(st - this.sm, -rate * h, rate * h);
      const ask = this.sm * Math.sqrt(Math.abs(this.sm)) * am;
      if (on) {
        const aim = Math.atan(ask / G),
          wn = 13;
        this.dφ = clamp(this.dφ + (wn * wn * (aim - this.φ) - 2 * wn * this.dφ) * h, -3.2, 3.2);
        let ay = G * Math.tan(this.φ) * w + ask * (1 - w);
        const slip = Math.abs(ay) - Math.max(cap2, 1.2);
        if (slip > 0) ay -= sgn(ay) * slip;
        this.ay_ = ay;
        this.over = c.hb && av > 8 && Math.abs(this.φ) > 0.3 ? this.over + 0.55 * h : Math.max(0, this.over - 2 * h);
        if (c.hb && av > 2.5) this.slide = clamp(this.slide + this.sm * 2 * h, -0.55, 0.55);
        else this.slide *= 1 - 5 * h;
        this.dψ = (av > 0.3 ? ay / (sgn(v) * Math.max(av, 1.2)) : 0) + this.slide * 1.3;
        this.st = clamp(
          av > 0.5 ? Math.atan((this.dψ * s.L) / (sgn(v) * Math.max(av, 1.2))) - this.dφ * 0.035 * w : this.sm * 0.5,
          -0.62,
          0.62,
        );
      } else {
        this.dφ *= 1 - 2 * h;
        this.dψ *= 1 - 0.6 * h;
      }
      this.φ = clamp(this.φ + this.dφ * h, -1, 1);
      this.ψ += this.dψ * h;
      this.vs += (-this.vs * 9 + this.slide * v * -1.2) * h;
      R_.wv = c.hb ? 0 : spin ? v + 6 * sgn(drv) : v;
      F_.wv = v;
      R_.slip = (spin && av < 14 ? 0.5 : 0) + (c.hb && av > 2 ? 0.8 : 0);
      skid = Math.max(skid, on ? R_.slip : 0);
      this.x += (S * this.vf + C * this.vs) * h;
      this.z += (C * this.vf - S * this.vs) * h;
    }
    this.skid = skid;
    this.v[0] = Math.sin(this.ψ) * this.vf + Math.cos(this.ψ) * this.vs;
    this.v[1] = this.vy;
    this.v[2] = Math.cos(this.ψ) * this.vf - Math.sin(this.ψ) * this.vs;
  }
  get yaw() {
    return this.ψ;
  }
  get lat() {
    return this.vs;
  }
  get up() {
    return 1;
  }
}
