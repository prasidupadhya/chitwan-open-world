// The page: all parts are found, and the makers whose licence asks for it are named.
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { joinParts } from "../../scripts/build/html-parts.js";

const BRAND = path.resolve(import.meta.dirname, "../../public/brand");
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

test("the page and the installed game use logo files that exist", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(BRAND, "game.webmanifest"), "utf8"));
  const names = [...page.matchAll(/\/brand\/([\w.-]+)"/g)].map(([, name]) => name);
  expect(names).toEqual(expect.arrayContaining(["logo.webp", "icon-32.png", "icon-180.png", "share.jpg"]));
  for (const name of [...names, ...manifest.icons.map((icon) => icon.src)])
    expect(fs.existsSync(path.join(BRAND, name)), name).toBe(true);
});

test.each(["OpenStreetMap", "Mapillary", "Copernicus", "Vantor", "ElevenLabs", "ESC-50", "Benboncan"])(
  "%s is credited",
  (name) => expect(page).toContain(name),
);
