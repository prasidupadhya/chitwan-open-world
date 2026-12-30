// The chowks and landmarks: where they stand, and the boards in the street.
import fs from "node:fs";
import { beforeAll, expect, test } from "vitest";
import { LANDMARKS } from "../../src/gameplay/missions.js";
import { freeSpot } from "../../src/world/chowkSigns.js";
import { BHAT_BHATENI, BUDDHA, CG_LANDMARK, GANESHSTHAN } from "../../src/world/landmarkSites.js";
import { CHOWKS, MORE_PLACES, PLACE_KINDS } from "../../src/world/morePlaces.js";
import { world } from "./support/district.js";

const PLACES = JSON.parse(fs.readFileSync(new URL("../../public/map/places.json", import.meta.url)));
const JUNCTIONS = [...CHOWKS, ...PLACES.filter(([, kind]) => kind === "chowk").map(([name, , x, z]) => [name, x, z])];
let w;
beforeAll(() => void (w = world()));

test("every place has its own name and stands inside the district", () => {
  const all = [...LANDMARKS, ...MORE_PLACES];
  expect(new Set(all.map(([name]) => name)).size).toBe(all.length);
  for (const [name, x, z] of all) expect(w.zone(x, z), name).toBe("chitwan");
});

test("every place of the list is complete, inside the district and there once", () => {
  expect(PLACES.length).toBeGreaterThan(60);
  const main = new Set([...LANDMARKS, ...MORE_PLACES].map(([name]) => name));
  const seen = new Map();
  for (const [name, kind, x, z, nepali] of PLACES) {
    expect(name, `${x}, ${z}`).toMatch(/^\S.{1,59}$/);
    expect(Object.keys(PLACE_KINDS), name).toContain(kind);
    expect(w.zone(x, z), name).toBe("chitwan");
    if (nepali !== undefined) expect(nepali, name).toMatch(/[\u0900-\u097f]/);
    expect(main.has(name), name).toBe(false);
    for (const [a, b] of seen.get(name) || []) expect(Math.hypot(a - x, b - z), name).toBeGreaterThan(100);
    seen.set(name, [...(seen.get(name) || []), [x, z]]);
  }
});

test("the big stores are named on the map, in front of their buildings", () => {
  for (const [name, site] of [
    ["CG Landmark", CG_LANDMARK],
    ["Bhat-Bhateni", BHAT_BHATENI],
  ]) {
    const [, x, z] = LANDMARKS.find((l) => l[0] === name);
    const front = (x - site.x) * Math.sin(site.yaw) + (z - site.z) * Math.cos(site.yaw);
    expect(front, name).toBeGreaterThan(17);
    expect(front, name).toBeLessThan(50);
    expect(w.buildingAt(x, z), name).toBeFalsy();
  }
});

test("the names on the map stand where the models are", () => {
  const at = (name) => LANDMARKS.find((l) => l[0] === name).slice(1, 3);
  expect(BUDDHA).toEqual({ x: -223.5, z: -1367.2, yaw: 0.533 });
  expect(at("Narayani Buddha Statue")).toEqual([-222, -1365]);
  const [x, z] = at("Ganeshsthan Mandir");
  expect(Math.hypot(x - GANESHSTHAN.x, z - GANESHSTHAN.z)).toBeLessThan(2);
});

test.each(JUNCTIONS)(
  "%s is a real junction, and its board stands beside the road",
  async (name, x, z) => {
    await w.ensure(x, z);
    const ways = w.nodes.filter((n) => Math.hypot(n.x - x, n.z - z) < 22).flatMap((n) => n.e.map((e) => e[2]));
    expect(new Set(ways).size).toBeGreaterThanOrEqual(3);
    const spot = freeSpot(w, x, z, 1.4);
    const road = w.nearestRoad(spot.x, spot.z);
    expect(road.d).toBeGreaterThan(road.r.w / 2);
    expect(w.buildingAt(spot.x, spot.z)).toBeFalsy();
    expect(Math.hypot(spot.x - x, spot.z - z)).toBeLessThan(45);
  },
  30_000,
);
