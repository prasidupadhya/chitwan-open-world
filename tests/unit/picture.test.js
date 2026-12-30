// The sums behind the picture of a rainy evening: presets, skies, colours, wipers, puddles and how a drive feels.
import { expect, test } from "vitest";
import { softness } from "../../src/render/depthOfField.js";
import { skyMix } from "../../src/render/eveningSky.js";
import { puddleAt } from "../../src/render/filmLook.js";
import { gradeOf } from "../../src/render/grading.js";
import { humidHaze } from "../../src/render/graphicsBudgetController.js";
import { EFFECTS, LEVELS, PRESET_OF, QualityPreset } from "../../src/render/qualityPresets.js";
import { reliefHeights } from "../../src/render/reliefMap.js";
import { bladeAt, wiperPause } from "../../src/render/windscreen.js";
import {
  exhaust,
  headlight,
  newFeel,
  speedFov,
  speedShake,
  sprayRate,
  stepFeel,
} from "../../src/vehicles/drivingFeel.js";
import { outlineOn } from "../../src/world/teraiHorizon.js";

const { Low, Medium, High } = EFFECTS;

test("Every graphics setting belongs to a preset", () => {
  expect(Object.keys(PRESET_OF)).toEqual(Object.keys(LEVELS));
  expect(Object.keys(EFFECTS)).toEqual(Object.values(QualityPreset));
});

test("A higher preset never draws less", () => {
  for (const [less, more] of [
    [Low, Medium],
    [Medium, High],
  ]) {
    for (const key of ["coat", "relief", "ridge", "blobs", "dof", "grade", "rain", "drips", "spray", "cones", "glass"])
      expect(more[key], key).toBeGreaterThanOrEqual(less[key]);
    expect(more.crowns).toBeLessThan(less.crowns); // metres between two outlines
  }
  for (const key of ["dpr", "shadow"]) expect(LEVELS.high[key]).toBeGreaterThan(LEVELS.low[key]);
});

test("Low has no mirror, no soft background and no colour table", () => {
  expect(Low.planar).toBeNull();
  expect(Low.dof + Low.grade).toBe(0);
  expect(Medium.planar.every).toBeGreaterThan(1); // not in every picture
});

test("The dusk sky is there at sunset, the storm sky under rain clouds", () => {
  expect(skyMix(0.02, 0.1, 0).dusk).toBeGreaterThan(0.6);
  expect(skyMix(0.6, 0.1, 0).dusk).toBe(0);
  expect(skyMix(-0.5, 0.1, 0).dusk).toBe(0);
  const storm = skyMix(0.02, 1, 1);
  expect(storm.dusk).toBe(0);
  expect(storm.storm).toBeGreaterThan(0.6);
  for (let height = -1; height <= 1; height += 0.05)
    for (let cloud = 0; cloud <= 1; cloud += 0.1) {
      const { dusk, storm: grey } = skyMix(height, cloud, 1);
      expect(dusk + grey).toBeLessThanOrEqual(1);
    }
});

test("Evening colours: shadows get cooler, lamps warmer, black and white stay", () => {
  const [r, , b] = gradeOf(0.1, 0.1, 0.1);
  expect(b).toBeGreaterThan(r * 1.1);
  const lamp = gradeOf(0.9, 0.6, 0.3);
  expect(lamp[0] - lamp[2]).toBeGreaterThan(0.6);
  for (const c of [0, 1]) for (const v of gradeOf(c, c, c)) expect(v).toBeCloseTo(c, 1);
});

test("Your vehicle is sharp, the far street is soft, the sky is left alone", () => {
  expect(softness(8, 8)).toBe(0);
  expect(softness(10, 8)).toBe(0);
  expect(softness(200, 8)).toBeGreaterThan(0.8);
  expect(softness(0.5, 8)).toBeGreaterThan(0.4);
  expect(softness(1e5, 8)).toBe(0);
});

test("Wipers: off when dry, faster in heavier rain, and the blade comes back", () => {
  expect(wiperPause(0)).toBe(0);
  expect(wiperPause(0.9)).toBeLessThan(wiperPause(0.2));
  expect(wiperPause(1)).toBeGreaterThan(1.1); // longer than one wipe
  expect(bladeAt(0)).toBe(0);
  expect(bladeAt(0.55)).toBeCloseTo(1);
  expect(bladeAt(1.1)).toBe(0);
});

test("Puddles grow with the rain", () => {
  const share = (wet) => {
    let covered = 0;
    for (let x = 0; x < 60; x++) for (let z = 0; z < 60; z++) covered += puddleAt(x * 1.7, z * 1.7, 0.02, wet);
    return covered / 3600;
  };
  expect(share(0)).toBe(0);
  expect(share(1)).toBeGreaterThan(share(0.6));
  expect(share(1)).toBeGreaterThan(0.05);
  expect(share(1)).toBeLessThan(0.6);
});

test("Spray needs speed and water, and a turned wheel throws more", () => {
  expect(sprayRate(20, 0, 0)).toBe(0);
  expect(sprayRate(0, 0, 1)).toBe(0);
  expect(sprayRate(20, 0, 1)).toBeGreaterThan(sprayRate(8, 0, 1));
  expect(sprayRate(20, 0, 1)).toBeGreaterThan(sprayRate(20, 0, 0.4));
  expect(sprayRate(20, -1, 1)).toBeGreaterThan(sprayRate(20, 0, 1));
});

test("The body squats, dives, rolls and dips, and comes to rest", () => {
  const after = (input, seconds = 0.5) => {
    const feel = newFeel();
    for (let t = 0; t < seconds; t += 1 / 60) stepFeel(feel, input, 1 / 60);
    return feel;
  };
  expect(after({ ax: 4 }).pitch.x).toBeLessThan(0);
  expect(after({ ax: -8 }).pitch.x).toBeGreaterThan(0);
  expect(Math.sign(after({ ay: 5 }).roll.x)).toBe(-Math.sign(after({ ay: -5 }).roll.x));
  const feel = stepFeel(newFeel(), { jolt: 0.6 }, 1 / 60);
  expect(feel.heave.x).toBeLessThan(0);
  for (let t = 0; t < 6; t += 1 / 60) stepFeel(feel, {}, 1 / 60);
  expect(Math.abs(feel.heave.x) + Math.abs(feel.pitch.x)).toBeLessThan(1e-4);
  const slow = newFeel(); // a slow computer: long steps must not make the spring explode
  for (let i = 0; i < 100; i++) stepFeel(slow, { ax: -9, ay: 6, jolt: i % 7 ? 0 : 1 }, 0.2);
  expect(Math.abs(slow.heave.x)).toBeLessThan(0.3);
});

test("Speed widens the view and shakes it, both within bounds", () => {
  expect(speedFov(0)).toBe(0);
  expect(speedFov(30)).toBeGreaterThan(speedFov(10));
  expect(speedFov(200)).toBe(15);
  expect(speedShake(12)).toBe(0);
  expect(speedShake(200)).toBeLessThan(0.003);
});

test("Lamps flicker but never go out, and only engines that burn something smoke", () => {
  for (let time = 0; time < 60; time += 0.05) {
    const lamp = headlight("truck", 3, time, 1);
    expect(lamp).toBeGreaterThanOrEqual(0.15);
    expect(lamp).toBeLessThanOrEqual(1);
  }
  expect(exhaust("ev", 1, 5).rate).toBe(0);
  expect(exhaust("truck", 1, 5).soot).toBeGreaterThan(exhaust("hatch", 1, 5).soot);
});

test("The folds of the hills repeat without a seam", () => {
  const size = 64;
  const heights = reliefHeights(size);
  const step = (a, b) => Math.abs(heights[a] - heights[b]);
  let inside = 0;
  let seam = 0;
  for (let y = 0; y < size; y++) {
    seam = Math.max(seam, step(y * size, y * size + size - 1), step(y, (size - 1) * size + y));
    for (let x = 1; x < size; x++) inside = Math.max(inside, step(y * size + x, y * size + x - 1));
  }
  expect(seam).toBeLessThanOrEqual(inside * 1.2);
  expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.4);
});

test("Trees and tall grass stand where the map has them, and rain and evening thicken the air", () => {
  expect([1, 2, 3, 8, 0, 5].map(outlineOn)).toEqual([0, 0, 1, 1, -1, -1]);
  expect(humidHaze(0, 0, 0)).toBe(0);
  expect(humidHaze(1, 0.5, 0)).toBeGreaterThan(humidHaze(0, 0.5, 0));
  expect(humidHaze(1, 1, 1)).toBeGreaterThan(humidHaze(1, 1, 0));
});
