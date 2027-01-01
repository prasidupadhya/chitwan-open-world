// Loads the baked district in Node for tests.
import fs from "fs";
import zlib from "zlib";
import { buildWorld } from "../../../src/world/world.js";
import { colours, open } from "../../../src/engine/png.js";
import { unpack } from "../../../src/engine/unpackRegion.js";
const D = new URL("../../../public/map/", import.meta.url).pathname;
export function png(f) {
  const { width, height, rows } = open(fs.readFileSync(f));
  return { width, height, data: colours(zlib.inflateSync(Buffer.concat(rows)), width, height) };
}
export const far = () => {
  const p = png(D + "mountains.png"),
    d = new Uint16Array(p.width * p.height);
  for (let i = 0; i < d.length; i++) d[i] = (p.data[i * 3] << 8) | p.data[i * 3 + 1];
  return { w: p.width, h: p.height, d };
};
export const world = () =>
  buildWorld(JSON.parse(fs.readFileSync(D + "main.json")), far(), {
    region: async (k) => {
      const p = png(D + "terrain/" + k + ".png");
      return unpack(p.data, p.width);
    },
    vec: async (k) => JSON.parse(fs.readFileSync(D + "vector/" + k + ".json")),
  });
