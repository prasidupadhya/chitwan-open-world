import { expect, test } from "vitest";
import { LANDMARKS } from "../../src/gameplay/missions.js";
import { MORE_PLACES } from "../../src/world/morePlaces.js";
import { searchPlaces } from "../../src/ui/placeSearch.js";

const nearGate = { x: 6330, z: 12990 };

test.each([
  ["चौबिसकोठी", "Chaubiskothi"],
  ["चौबीस कोठी", "Chaubiskothi"],
  ["२४ कोठी", "Chaubiskothi"],
  [" 24 kOtHi ", "Chaubiskothi"],
  ["पुलचोक", "Pulchowk"],
  ["Pul Chowk", "Pulchowk"],
  ["नारायणी पुल", "Narayani Bridge"],
  ["बुद्ध मूर्ति", "Narayani Buddha Statue"],
  ["चित्रसारी गेट", "Chitrasari Park Gate"],
  ["भरतपुर विमानस्थल", "Bharatpur Airport"],
  ["टाँडी", "Ratnanagar Tandi"],
])("%s finds the original %s waypoint", (query, name) => {
  const results = searchPlaces(LANDMARKS, query, nearGate, 8);
  expect(results).toHaveLength(1);
  expect(results[0]).toBe(LANDMARKS.find((place) => place[0] === name));
});

test.each(["Sauraha", "सौराहा"])("%s beats the closer park gate, even with only one result", (query) => {
  const results = searchPlaces(LANDMARKS, query, nearGate, 1);
  expect(results.map(([name]) => name)).toEqual(["Sauraha"]);
});

test("partial matches still use distance, with shops before description-only matches", () => {
  const places = [
    ["Momo Corner", 20, 0, "Restaurant"],
    ["Momo House", 10, 0, "Restaurant"],
    ["Cafe", 5, 0, "Hot momo"],
  ];
  const player = { x: 0, z: 0 };
  expect(searchPlaces(places, "momo", player, 8)).toEqual([places[1], places[0], places[2]]);
  expect(searchPlaces(places, "restaurant", player, 8)).toEqual([places[1], places[0]]);
  expect(searchPlaces(places, "unknown", player, 8)).toEqual([]);
});

test("spacing variants work while typing without matching letters across unrelated words", () => {
  const spa = ["Spa House", 0, 0, "Shop"];
  expect(searchPlaces([...LANDMARKS, spa], "spa", nearGate, 8)).toEqual([spa]);
  expect(searchPlaces(LANDMARKS, "Pul Cho", nearGate, 8)[0][0]).toBe("Pulchowk");
  expect(searchPlaces(LANDMARKS, "चौबिस को", nearGate, 8)[0][0]).toBe("Chaubiskothi");
});

test.each([
  ["शहीद चोक", "Shahid Chowk"],
  ["bel chowk", "Belchowk"],
  ["Hatti", "Hatti Chowk, Sauraha"],
  ["Aptari", "Aaptari Chowk"],
])("%s finds the new place %s", (query, name) => {
  expect(searchPlaces([...LANDMARKS, ...MORE_PLACES], query, nearGate, 8)[0][0]).toBe(name);
});

test("a place of the list is found in English, in Nepali and with the other spelling of chowk", () => {
  const spots = [...LANDMARKS, ["Dharma Chowk", -918, 1162, "Junction", "धर्म चोक"], ["Dharma Store", 0, 0, "Shop"]];
  for (const query of ["dharma chowk", "Dharma Chok", "धर्म चोक", "धर्मचोक"])
    expect(searchPlaces(spots, query, nearGate, 8)[0][0], query).toBe("Dharma Chowk");
});

test("the Sauraha gate is the nearer of the two arches on the way there", () => {
  const first = (query, x, z) => searchPlaces([...LANDMARKS, ...MORE_PLACES], query, { x, z }, 8)[0][0];
  for (const query of ["Sauraha gate", "सौराहा गेट"]) {
    expect(first(query, 389, 706)).toBe("National Park Arch, Tandi");
    expect(first(query, 6477, 12404)).toBe("Chitrasari Park Gate");
  }
});
