import { expect, test } from "vitest";
import { worth } from "../../src/gameplay/closeCalls.js";
import { ghostAt } from "../../src/gameplay/ghost.js";
import { fareOf } from "../../src/gameplay/rides.js";
import { TASKS, tasksOf } from "../../src/gameplay/today.js";

const ride = { metres: 1000, left: 0.5, smooth: false, exact: false, lucky: false, streak: 0 };

test("a passenger pays more for a good ride, and more for every ride in a row", () => {
  const plain = fareOf(ride);
  expect(plain).toBe(4020);
  for (const better of [{ left: 1 }, { smooth: true }, { exact: true }, { streak: 1 }, { lucky: true }])
    expect(fareOf({ ...ride, ...better })).toBeGreaterThan(plain);
  expect(fareOf({ ...ride, streak: 50 })).toBe(fareOf({ ...ride, streak: 8 })); // there is an end to it
});

test("each close call in a row is worth more", () => {
  expect([1, 2, 3, 4].map(worth)).toEqual([60, 240, 540, 960]);
  expect(worth(100)).toBe(5000);
});

test("every day has three different tasks, not those of the day before", () => {
  for (let day = 0; day < 20; day++) {
    const today = tasksOf(day);
    expect(new Set(today).size).toBe(3);
    for (const id of today) expect(TASKS[id]).toBeDefined();
    expect(tasksOf(day + 1)).not.toEqual(today);
  }
});

test("the ghost drives smoothly between the places it was at", () => {
  const path = [0, 0, 0, 0, 100, 0, 20, 314]; // tenths of a metre, hundredths of a radian
  expect(ghostAt(path, 0)).toEqual([0, 0, 0, 0]);
  expect(ghostAt(path, 0.125).slice(0, 3)).toEqual([5, 0, 1]);
  expect(ghostAt(path, 0.3)).toBeNull();
});
