// The page: all parts are found, and the makers whose licence asks for it are named.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { joinParts } from "../../scripts/build/html-parts.js";

const page = joinParts(fs.readFileSync(path.resolve(import.meta.dirname, "../../index.html"), "utf8"));

test("every part is in the page", () => {
  expect(page).not.toContain("<!-- include");
  for (const id of ["hud", "talk", "phone", "pausep", "garage", "map", "title", "how", "cred"])
    expect(page).toContain(`id="${id}"`);
});

test("no id is used twice", () => {
  const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
});

test.each(["OpenStreetMap", "Mapillary", "Copernicus", "Vantor", "ElevenLabs", "ESC-50", "Benboncan"])(
  "%s is credited",
  (name) => expect(page).toContain(name),
);
