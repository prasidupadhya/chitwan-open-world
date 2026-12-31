// People, vehicles and lights fit the place, the hour and the weather.
import { beforeAll, expect, test } from "vitest";
import { awake, drivers, landAt, mayEnter, vehicleFor, walkerFor, walkers } from "../../src/people/whoIsOut.js";
import { world } from "./support/district.js";

const NARAYANGHAT = [-444, -941],
  SAURAHA = [6477, 12404],
  TRACK = [3206, 14284]; // in the national park
let w;
beforeAll(() => {
  w = world();
});

const many = (f) => new Set(Array.from({ length: 600 }, f));

test("the map tells a town from the jungle", async () => {
  for (const [at, land] of [
    [NARAYANGHAT, "town"],
    [SAURAHA, "town"],
    [TRACK, "wild"],
  ]) {
    await w.ensure(...at);
    expect(landAt(w, ...at)).toBe(land);
  }
}, 60_000);

test("nobody walks in the jungle, at any hour", () => {
  for (let h = 0; h <= 24; h++) {
    expect(walkers("wild", h, 0)).toBe(0);
    expect(walkers("town", h, 0)).toBeGreaterThan(0);
  }
});

test("only safari jeeps drive in the national park, and only by day", async () => {
  await w.ensure(...TRACK);
  expect(many(() => vehicleFor("wild", 10, 0, 5, ...TRACK, true))).toEqual(new Set(["gypsy"]));
  expect(drivers("wild", 10, 0, 5, true)).toBeGreaterThan(0);
  expect(drivers("wild", 22, 0, 5, true)).toBe(0);
  const track = w.nearestRoad(...TRACK, 5).r;
  expect(mayEnter(w, track, "gypsy", 10)).toBe(true);
  expect(mayEnter(w, track, "gypsy", 22)).toBe(false);
  expect(mayEnter(w, track, "bike", 10)).toBe(false);
});

test("streets empty at night and in the rain", () => {
  expect(walkers("town", 2, 0)).toBeLessThan(0.1);
  expect(walkers("town", 17, 1)).toBeLessThan(walkers("town", 17, 0) / 2);
  expect(drivers("town", 2, 0, 3, false)).toBeLessThan(0.2);
  expect(drivers("fields", 2, 0, 0, false)).toBeGreaterThan(0.2); // night buses and trucks on the highway
});

test("tourists are in Sauraha, farmers in the villages, gym shirts in neither at night", () => {
  expect(many(() => walkerFor("town", 11, ...SAURAHA))).toContain("f_tourist");
  expect(many(() => walkerFor("town", 11, ...NARAYANGHAT))).not.toContain("f_tourist");
  const village = many(() => walkerFor("village", 11, 0, 0));
  expect(village).toContain("m_farmer");
  expect(village).not.toContain("m_suit");
  expect(many(() => walkerFor("town", 23, 0, 0))).not.toContain("m_tank");
});

test("rickshaws and bicycles stay off the highway, tractors out of the bazaar lanes", () => {
  const highway = many(() => vehicleFor("fields", 11, 0, 0, 0, 0, false));
  expect(highway).toContain("truck");
  expect(highway).not.toContain("safari");
  expect(highway).not.toContain("bmx");
  expect(many(() => vehicleFor("village", 11, 0, 3, 0, 0, false))).toContain("tractor");
  expect(many(() => vehicleFor("town", 11, 0, 4, 0, 0, false))).not.toContain("tractor");
});

test("windows go dark after ten and light up before sunrise", () => {
  expect(awake(20)).toBe(1);
  expect(awake(2)).toBeLessThan(0.2);
  expect(awake(5.5)).toBe(1);
});
