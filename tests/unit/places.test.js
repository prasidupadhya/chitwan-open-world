// The chowks and landmarks: where they stand, and the boards in the street.
import { beforeAll, expect, test } from "vitest";
import { LANDMARKS } from "../../src/gameplay/missions.js";
import { freeSpot } from "../../src/world/chowkSigns.js";
import { BUDDHA, GANESHSTHAN } from "../../src/world/landmarkSites.js";
import { CHOWKS, MORE_PLACES } from "../../src/world/morePlaces.js";
import { world } from "./support/district.js";

let w;
beforeAll(() => void (w = world()));

test("every place has its own name and stands inside the district", () => {
  const all = [...LANDMARKS, ...MORE_PLACES];
  expect(new Set(all.map(([name]) => name)).size).toBe(all.length);
  for (const [name, x, z] of all) expect(w.zone(x, z), name).toBe("chitwan");
});

test("the names on the map stand where the models are", () => {
  const at = (name) => LANDMARKS.find((l) => l[0] === name).slice(1, 3);
  expect(BUDDHA).toEqual({ x: -223.5, z: -1367.2, yaw: 0.533 });
  expect(at("Narayani Buddha Statue")).toEqual([-222, -1365]);
  const [x, z] = at("Ganeshsthan Mandir");
  expect(Math.hypot(x - GANESHSTHAN.x, z - GANESHSTHAN.z)).toBeLessThan(2);
});

test.each(CHOWKS)(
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
