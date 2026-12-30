// The shops you can enter, and what a name says about a shop.
import fs from "node:fs";
import { expect, test } from "vitest";
import { FRONT, KIND, OFFICE, boardOf, kindOf } from "../../src/world/bazaar.js";

const { doors } = JSON.parse(fs.readFileSync(new URL("../../public/map/main.json", import.meta.url)));

test("ten restaurants, ten clothes shops, one car and one bike showroom", () => {
  const count = {};
  for (const [, kind] of doors) count[kind] = (count[kind] || 0) + 1;
  expect(count).toEqual({ eat: 10, clothes: 10, cars: 1, bikes: 1 });
  expect(new Set(doors.map(([name]) => name)).size).toBe(doors.length);
});

test.each([
  ["Jumbo MoMo", "khaja"],
  ["Karma Restaurant", "khaja"],
  ["Cafe Daily", "khaja"],
  ["RIJAL Footwear", "jutta"],
  ["Dev Fancy", "kapada"],
  ["Bindawasini Vastralaya", "kapada"],
  ["Annapurna Mobile Center", "mobile"],
  ["Shuvakamana Communication", "mobile"],
  ["Laxmi Jewellers", "gahana"],
  ["Narayani Pharmacy", "farmesi"],
  ["गणेश कपडा पसल", "kapada"],
  ["Sima Stores", "kirana"],
])("%s looks like a %s shop", (name, kind) => {
  expect(KIND[kindOf(name)]).toBe(kind);
});

test.each(["Nabil Bank", "Little Angels School", "Bharatpur Metropolitan Office", "Crystal World"])(
  "%s has a plain glass front",
  (name) => expect(kindOf(name)).toBe(OFFICE),
);

test("a shop you can enter shows the same trade outside and inside", () => {
  expect(KIND[FRONT.eat]).toBe("khaja");
  expect(KIND[FRONT.clothes]).toBe("kapada");
  for (const [name, kind] of doors) if (kind === "eat") expect(kindOf(name), name).not.toBe(KIND.indexOf("mobile"));
});

test("only a lodge carries the board of a lodge", () => {
  expect(boardOf(KIND.indexOf("mobile"), "Annapurna Mobile Center")).toBe(2);
  expect(boardOf(KIND.indexOf("khaja"), "Siddhartha Lodge")).toBe(7);
  expect(boardOf(KIND.indexOf("falful"), "Sauraha Fruits")).toBeUndefined();
});
