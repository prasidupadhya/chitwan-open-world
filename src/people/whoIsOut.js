// Who is out, where and when. The land, the hour and the weather decide how many people walk there, who they are and
// what drives past: farmers beside the fields, tourists in Sauraha, jeeps in the national park by day, and nobody on
// foot in the forest.

import { clamp, hyp, lerp } from "../world/world.js";

const R = Math.random,
  CELL = 16, // the size of the squares in which the world keeps its buildings
  SAURAHA = [6477, 12404],
  GATES = [6, 18]; // the park is open from sunrise to sunset

export const isOpen = (hour) => hour > GATES[0] && hour < GATES[1];

/** What kind of place this is: "town", "village", "fields" or "wild". */
export function landAt(w, x, z) {
  let houses = 0,
    wild = 0;
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      const X = x + i * CELL,
        Z = z + j * CELL;
      for (const b of w.near(X, Z))
        if (
          !b.wall &&
          Math.floor(b.cx / CELL) === Math.floor(X / CELL) &&
          Math.floor(b.cz / CELL) === Math.floor(Z / CELL)
        )
          houses++;
      if (i % 3 === 0 && j % 3 === 0 && w.isWild(X, Z)) wild++;
    }
  if (houses < 3 && (wild > 4 || w.inPark(x, z))) return "wild";
  return houses > 13 ? "town" : houses > 2 ? "village" : "fields";
}

/** The land along a road, "wild" if any part of it is; kept, because houses do not move. */
export function landOf(w, r) {
  if (r.land) return r.land;
  let l = landAt(w, r.mx, r.mz);
  for (const t of [0.1, 0.3, 0.7, 0.9]) {
    if (l === "wild") break;
    const { x, z } = w.along(r, r.len * t);
    if (landAt(w, x, z) === "wild") l = "wild";
  }
  if (w.ready(r.mx, r.mz)) r.land = l;
  return l;
}

const curve = (points) => (h) => {
  let i = 1;
  while (points[i][0] < h) i++;
  const [a, p] = points[i - 1],
    [b, q] = points[i];
  return lerp(p, q, (h - a) / (b - a));
};
// the first walkers come before the sun, offices open at ten, the bazaar is full in the evening
const WALKING = curve([[0, 0.05], [4.5, 0.05], [5.5, 0.25], [7, 0.7], [9.5, 1], [12.5, 0.85], [14, 0.8], [16, 1], [19, 1], [20.5, 0.55], [22, 0.2], [24, 0.05]]), // prettier-ignore
  DRIVING = curve([[0, 0.1], [4, 0.12], [6, 0.45], [8.5, 1], [18.5, 1], [20.5, 0.65], [22, 0.3], [24, 0.1]]); // prettier-ignore

/** How full the footpaths are, from 0 to 1. */
export const walkers = (land, hour, rain) =>
  ({ town: 1, village: 0.55, fields: 0.25, wild: 0 })[land] * WALKING(hour) * (1 - 0.6 * rain);

/** How full the road is, from 0 to 1. kind: the kind of road, 0 for the highway. */
export function drivers(land, hour, rain, kind, park) {
  if (park && land === "wild") return isOpen(hour) ? 0.15 * (1 - 0.5 * rain) : 0;
  const at = { town: 1, village: 0.7, fields: 0.55, wild: 0.3 }[land],
    h = DRIVING(hour);
  return kind ? at * h * (1 - 0.25 * rain) : Math.max(at, 0.75) * Math.max(h, 0.3); // the night buses and trucks
}

const draw = (weights) => {
  let s = 0;
  for (const k in weights) s += weights[k];
  s *= R();
  for (const k in weights) if ((s -= weights[k]) < 0) return k;
};

export const inSauraha = (x, z) => hyp(x - SAURAHA[0], z - SAURAHA[1]) < 1700;

/** Which vehicle comes along here. */
export function vehicleFor(land, hour, rain, kind, x, z, park) {
  if (park && land === "wild") return "gypsy";
  const dark = hour > 21 || hour < 5,
    dry = 1 - 0.65 * rain, // nobody likes to ride in the rain
    jeep = !dark && inSauraha(x, z) ? 14 : 0;
  if (kind === 0)
    return draw({ bike: 36 * dry * (dark ? 0.2 : 1), scooter: 14 * dry * (dark ? 0.1 : 1), hatch: 14, suv: 10, micro: dark ? 1 : 9, bus: dark ? 14 : 8, truck: dark ? 30 : 9 }); // prettier-ignore
  const W =
    land === "town"
      ? kind < 3
        ? { bike: 42, scooter: 18, safari: 20, hatch: 10, suv: 6, micro: 3, tractor: 1 }
        : { bike: 50, scooter: 24, safari: 18, bmx: 8 }
      : land === "wild"
        ? { bike: 60, scooter: 8, hatch: 12, suv: 12, micro: kind < 3 ? 6 : 0 }
        : kind < 3
          ? { bike: 46, scooter: 14, safari: 10, hatch: 9, suv: 7, micro: 4, tractor: 10 }
          : { bike: 44, scooter: 10, safari: 8, bmx: 24, tractor: 14 };
  for (const k of ["bike", "scooter", "bmx"]) W[k] = (W[k] || 0) * dry;
  if (dark) W.bmx = W.tractor = W.safari = 0;
  return draw({ ...W, gypsy: jeep });
}

/** May this vehicle turn into that road? The park is for jeeps, by day; rickshaws, buses and trucks keep out of the woods. */
export function mayEnter(w, r, vehicle, hour) {
  if (landOf(w, r) !== "wild") return true;
  if (w.inPark(r.mx, r.mz)) return vehicle === "gypsy" && isOpen(hour);
  return !/safari|bmx|tractor/.test(vehicle) && !(r.kind && /bus|truck/.test(vehicle));
}

const COUNTRY = { m_farmer: 5, m_check: 3, m_topi: 3, m_young: 1, f_tharu: 5, f_sari2: 3, f_sari: 2, f_elder: 2, f_kurta: 1 }, // prettier-ignore
  TOWN = { m_young: 3, m_check: 3, m_polo: 3, m_office: 2, m_suit: 1, m_jacket: 3, m_topi: 2, m_farmer: 1, m_tank: 1, f_kurta: 4, f_sari: 3, f_sari2: 3, f_jacket: 3, f_elder: 2, f_tharu: 1, f_dress: 1, f_crop: 1, f_shorts: 1, f_active: 1 }; // prettier-ignore

/** Who walks here at this hour. */
export function walkerFor(land, hour, x, z) {
  const W = { ...(land === "town" ? TOWN : COUNTRY) };
  if (inSauraha(x, z)) W.m_tourist = W.f_tourist = hour > 6 && hour < 22 ? 7 : 0;
  if (land === "town") {
    const early = hour > 4.5 && hour < 7.5,
      office = (hour > 8.5 && hour < 10.5) || (hour > 16.5 && hour < 18.5);
    if (early) Object.assign(W, { f_active: 5, m_gym: 4, m_topi: 4, f_elder: 4 }); // the morning walk
    if (office) Object.assign(W, { m_office: 7, m_suit: 4 });
    if (hour > 19.5 || hour < 7) W.m_tank = W.f_crop = W.f_shorts = W.f_dress = 0; // winter evenings are cold
    if (hour > 21 || hour < 4.5)
      for (const k in W) W[k] *= /^f_/.test(k) ? 0.15 : /jacket|young|check/.test(k) ? 2 : 0.4;
  }
  return draw(W);
}

/** Who sits at the wheel. */
export const driverOf = (vehicle) =>
  ({
    tractor: ["m_farmer", "m_check"],
    bus: ["m_check", "m_polo", "m_topi"],
    truck: ["m_check", "m_tank", "m_young"],
    safari: ["m_check", "m_topi", "m_young"],
    gypsy: ["m_polo", "m_check"],
    bmx: ["m_farmer", "m_check", "m_topi", "f_kurta", "m_young"],
  })[vehicle]?.[(R() * 3) | 0];

/** The share of the windows that are lit: 1 in the evening, almost none at three in the morning. */
export const awake = (hour) => (hour > 12 ? clamp((24.5 - hour) / 3.5, 0.12, 1) : clamp((hour - 3.5) / 2, 0.12, 1));
