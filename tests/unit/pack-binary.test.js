// What scripts/build/pack-binary.js packs, the game must unpack to exactly the same bytes.
import fs from "node:fs";
import path from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { packBinary } from "../../scripts/build/pack-binary.js";
import { bin } from "../../src/engine/assets.js";

const PUBLIC = path.resolve(import.meta.dirname, "../../public");
const FILES = ["models", "textures"].flatMap((dir) =>
  fs
    .readdirSync(path.join(PUBLIC, dir))
    .filter((name) => name.endsWith(".bin"))
    .map((name) => `${dir}/${name}`),
);

afterEach(() => vi.unstubAllGlobals());

test.each(FILES)("%s survives packing", async (name) => {
  const original = fs.readFileSync(path.join(PUBLIC, name));
  const packed = packBinary(name, original);
  vi.stubGlobal("fetch", async () => new Response(packed));
  expect(Buffer.from(await bin(name)).equals(original)).toBe(true);
  expect(packed.length).toBeLessThan(original.length);
});
