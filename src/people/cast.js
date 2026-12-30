// Who is who: which body every kind of person gets.

import { makeFolk } from "./bodies.js";

// ---------- people (face +z): bodies come from bodies.js ----------
const MEN = [
    "m_young",
    "m_check",
    "m_polo",
    "m_tank",
    "m_office",
    "m_jacket",
    "m_farmer",
    "m_suit",
    "m_topi",
    "m_gym",
    "m_waiter",
  ],
  WOMEN = [
    "f_kurta",
    "f_sari",
    "f_crop",
    "f_jacket",
    "f_sari2",
    "f_shorts",
    "f_dress",
    "f_active",
    "f_tharu",
    "f_elder",
  ];

const TOWN = MEN.flatMap((m, i) => [m, WOMEN[i % WOMEN.length]]),
  pickBy = (L, k) => L[[...String(k)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % L.length]; // everybody you can meet in the street

const who = (o) =>
  o.who ||
  (o.hat === "helmet"
    ? "rider"
    : o.hat === "cap"
      ? "cop"
      : o.hat === "topi"
        ? "m_cook"
        : o.fem
          ? o.skirt
            ? pickBy(["f_sari", "f_sari2"], o.skirt)
            : pickBy(WOMEN, o.top)
          : o.vest
            ? "m_waiter"
            : o.long
              ? "m_office"
              : pickBy(MEN, o.top));

export const makePerson = (o) => makeFolk(who(o)),
  makePed = (i) => makeFolk(TOWN[i % TOWN.length]),
  makeHero = () => makeFolk("s_red"),
  makeCop = (i = (Math.random() * 6) | 0) => makeFolk(["cop", "cop_f", "cop", "chief", "cop", "cop_f"][i]), // the chief is a higher officer
  makeRider = () => makeFolk("rider"),
  TOWNSFOLK = TOWN.length;
