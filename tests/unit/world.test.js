// The real map, loaded without a browser.
import { beforeAll, expect, test } from "vitest";
import { hyp } from "../../src/world/world.js";
import { world } from "./support/district.js";

let w;
beforeAll(async () => {
  w = world();
  await w.ensure(-444, -941);
  await w.ensure(389, 706);
}, 60_000);

test("the far end of the bridge is Gaindakot, Pulchowk is Chitwan", () => {
  expect(w.zone(w.bridge.p.at(-2), w.bridge.p.at(-1))).toBe("gaindakot");
  expect(w.zone(-444, -941)).toBe("chitwan");
});

test("the bridge is well above the water", () => {
  const middle = w.along(w.bridge, w.bridge.len / 2);
  expect(w.surface(middle.x, middle.z, 1e4) - w.waterLevel(middle.x, middle.z)).toBeGreaterThan(5);
});

test("a route follows the roads from Pulchowk to Chaubiskothi", () => {
  const route = w.route(-444, -941, 389, 706);
  let length = 0;
  for (let i = 2; i < route.length; i += 2) length += hyp(route[i] - route[i - 2], route[i + 1] - route[i - 1]);
  expect(length).toBeGreaterThan(1846); // as the crow flies
  expect(length).toBeLessThan(4000);
});

test("nearly every drivable road can be reached from Pulchowk", () => {
  const seen = new Set([w.nearestNode(-444, -941)]);
  const open = [...seen];
  while (open.length)
    for (const [road, , next] of w.nodes[open.pop()].e)
      if (w.roads[road].kind < 5 && !seen.has(next)) {
        seen.add(next);
        open.push(next);
      }
  const drivable = new Set(w.roads.filter((r) => r.kind < 5).flatMap((r) => [r.a, r.b]));
  expect([...drivable].filter((n) => seen.has(n)).length / drivable.size).toBeGreaterThan(0.95);
});

test("houses do not stand on roads", () => {
  let blocked = 0;
  let checked = 0;
  for (const road of w.roads) {
    if (road.kind > 5 || road.bridge || hyp(road.mx, road.mz) > 900) continue;
    for (let d = 2; d < road.len; d += 10) {
      const p = w.along(road, d);
      for (const side of [-1, 0, 1]) {
        const off = side * (road.w / 2 - 0.4);
        checked++;
        if (w.buildingAt(p.x - p.dz * off, p.z + p.dx * off)) blocked++;
      }
    }
  }
  expect(checked).toBeGreaterThan(5000);
  expect(blocked / checked).toBeLessThan(0.003);
});

test("a house on a slope has its door level with the ground, and does not sink into the hill", async () => {
  await w.ensure(7085, 5545);
  const wrong = [];
  for (const tile of w.tiles.values())
    for (const { p, front, y, top } of tile.blds || []) {
      let up = -1e9;
      for (let i = 0; i < p.length; i += 2) up = Math.max(up, w.height(p[i], p[i + 1]));
      const a = (front * 2) % p.length,
        b = (a + 2) % p.length,
        step = w.height((p[a] + p[b]) / 2, (p[a + 1] + p[b + 1]) / 2) - y;
      if (top < up + 1.5 || step > 0.81) wrong.push([Math.round(p[0]), Math.round(p[1]), top - up, step]);
    }
  expect(wrong).toEqual([]);
});

test("no road falls into a canal", () => {
  const holes = [];
  let crossings = 0;
  for (const road of w.roads) {
    if (road.deck) continue;
    for (let d = 0; d <= road.len; d += 1) {
      const p = w.along(road, d);
      for (const side of [-road.w / 2, 0, road.w / 2]) {
        const [x, z] = [p.x - p.dz * side, p.z + p.dx * side];
        if (!w.canalAt(x, z)) continue;
        crossings++;
        if (w.surface(x, z) < w.ground(x, z) - 0.05) holes.push([Math.round(x), Math.round(z)]);
      }
    }
  }
  expect(crossings).toBeGreaterThan(300);
  expect(holes).toEqual([]);
});

test("the middle of every road is close to all of it, so no part is left undrawn", () => {
  // the squares of the map draw the roads whose middle is in them (roads.js), and only the squares round the player are there
  const far = w.roads.filter(
    ({ p, mx, mz }) => !p.every((_, i) => i % 2 || hyp(p[i] - mx, p[i + 1] - mz) < 600), // a square is there from 1100 m
  );
  expect(far.map((r) => [r.kind, r.name, Math.round(r.len)])).toEqual([]);
});
