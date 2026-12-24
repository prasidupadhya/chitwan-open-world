// The marks that you see on asphalt are the bumps that you feel. The shader of the road (filmLook.js: roadMat) works out tar joints, repaired patches and iron covers from the place on the road alone; here the wheels work out the same ones.
// (The thought that one table should serve the eye, the wheel and the ear is from ride.js of Open City Streets.) Change a formula there, change it here: npm run film -- road-marks compares the two.
import { tNz } from "../render/filmLook.js";
const fr = (v) => v - Math.floor(v),
  D = tNz.value.image.data;
const wh = (x, y) => {
    let a = fr(x * 0.1031),
      b = fr(y * 0.1031),
      c = a;
    const q = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    a += q;
    b += q;
    c += q;
    return fr((a + b) * c);
  },
  px = (i, j) => D[(j & 255) * 256 + (i & 255)] / 255,
  wn = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    let f = x - i,
      g = y - j;
    f = f * f * (3 - 2 * f);
    g = g * g * (3 - 2 * g);
    return (px(i, j) * (1 - f) + px(i + 1, j) * f) * (1 - g) + (px(i, j + 1) * (1 - f) + px(i + 1, j + 1) * f) * g;
  };
export const halfOf = (r) => (Math.trunc(((r.w / 2 + 0.35) / 24) * 127) / 127) * 24; // half the width, as it is stored in the mesh
export const jointOf = (c, hw, ac) => (c + 0.5) * 17 + (wh(c, hw) - 0.5) * 9 - (wn(ac * 1.3, c) - 0.5) * 0.35,
  hasJoint = (c) => wh(c, 5) >= 0.35;
const hill = (d, w) => {
  const q = 1 - (d * d) / (w * w);
  return q > 0 ? q * q : 0;
};
// height of the mark in metres: al along the road, ac across it. A tyre rests on about 20 cm, so nothing is sharper than that
export function markAt(hw, al, ac, x, z) {
  if (hw >= 20 || hw <= 2.2 || Math.abs(ac) > hw * 0.93) return 0;
  let h = 0;
  const nl = Math.max(1, Math.floor((hw * 2) / 3.3 + 0.5)),
    lp = ((ac + hw) / (2 * hw)) * nl,
    ln = Math.floor(lp),
    q = lp - ln,
    lw = (2 * hw) / nl;
  const c2 = Math.floor(al / 17);
  if (hasJoint(c2)) h += 0.007 * hill(al - jointOf(c2, hw, ac), 0.1); // a seam of tar stands a little proud
  const c1 = Math.floor(al / 9);
  if (wh(c1, ln + Math.floor(hw * 9)) > 0.72) {
    const h2 = wh(c1 + 31, ln),
      h3 = wh(c1, ln + 57),
      dst = Math.max(
        Math.abs(al - ((c1 + 0.5) * 9 + (h2 - 0.5) * 4)) - (0.6 + 1.7 * h3),
        Math.abs(q * lw - (0.5 * lw + (h3 - 0.5) * lw * 0.35)) - lw * (0.18 + 0.26 * h2),
      );
    const k = Math.min(1, Math.max(0, 0.5 - dst / 0.12));
    h += (h2 > 0.45 ? 0.008 : -0.006) * k * k * (3 - 2 * k);
  } // fresh repairs lie high, old ones have sunk
  const c3 = Math.floor(al / 43);
  if (wh(c3, ln + 71) > 0.8) {
    const r = Math.hypot(al - (c3 + 0.3 + 0.4 * wh(c3, 2)) * 43, (q - 0.5) * lw - 0.2);
    h -= 0.013 * hill(r, 0.42);
  } // covers lie deeper than the new asphalt around them
  return h;
}
// for one vehicle and one frame: a quick question that every wheel can ask
export function under(w, x, z, E) {
  const q = w.nearestRoad(x, z, 6);
  if (!q || q.r.dirt || q.d > q.r.w / 2 + 0.4) return (E.mark = null);
  const p = q.r.p;
  let at = 0,
    bd = 1e9,
    d = 0;
  for (let i = 2; i < p.length; i += 2) {
    const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]),
      u = (q.x - p[i - 2]) * q.dx + (q.z - p[i - 1]) * q.dz,
      e = Math.hypot(p[i - 2] + q.dx * u - q.x, p[i - 1] + q.dz * u - q.z) + Math.max(0, -u, u - l);
    if (e < bd) {
      bd = e;
      at = d + u;
    }
    d += l;
  }
  const hw = halfOf(q.r),
    { x: X, z: Z, dx, dz } = q;
  return (E.mark = (a, b) => {
    const h = markAt(hw, at + (a - X) * dx + (b - Z) * dz, (b - Z) * dx - (a - X) * dz, a, b),
      s = Math.abs(h);
    if (s > E.felt) E.felt = s;
    return h;
  });
}
