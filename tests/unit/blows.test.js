// How much a person can take.
import { expect, test } from "vitest";
import { COLLAPSES_AT, bladeDamage, bulletDamage, fistDamage, punched } from "../../src/gameplay/blows.js";

const hits = (health, damage) => Math.ceil(health / damage);

test("a person dies of the second bullet, a police officer too, and of one in the head", () => {
  expect(hits(60, bulletDamage("body"))).toBe(2);
  expect(hits(90, bulletDamage("body"))).toBe(2);
  expect(90 - 2 * bulletDamage("leg")).toBeLessThan(COLLAPSES_AT.gun); // nor do they stand up again after two in the leg
  expect(hits(60, bulletDamage("head"))).toBe(1);
});

test("a khukuri needs three cuts", () => {
  expect(hits(60, bladeDamage())).toBe(3);
});

test("four punches draw no blood, the fifth does, the ninth knocks out, and none of them kills", () => {
  const person = {};
  const seen = Array.from({ length: 9 }, () => punched(person));
  expect(seen.map((s) => s.bleeds)).toEqual([false, false, false, false, true, true, true, true, true]);
  expect(seen.findIndex((s) => s.out)).toBe(8);
  expect(hits(60, fistDamage(false))).toBeGreaterThan(12);
  expect(hits(60, fistDamage(true))).toBeGreaterThan(9);
});
