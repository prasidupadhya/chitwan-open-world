// Loads the baked district in Node for tests (tiny PNG reader: 8-bit RGB only).
import fs from "fs";
import zlib from "zlib";
import { buildWorld } from "../../../src/world/world.js";
import { unpack } from "../../../src/engine/unpackRegion.js";
const D = new URL("../../../public/map/", import.meta.url).pathname;
export function png(f) {
  const b = fs.readFileSync(f);
  let o = 8,
    w,
    h;
  const z = [];
  while (o < b.length) {
    const n = b.readUInt32BE(o),
      t = b.toString("latin1", o + 4, o + 8),
      d = b.subarray(o + 8, o + 8 + n);
    if (t === "IHDR") {
      w = d.readUInt32BE(0);
      h = d.readUInt32BE(4);
    }
    if (t === "IDAT") z.push(d);
    o += 12 + n;
  }
  const r = zlib.inflateSync(Buffer.concat(z)),
    s = w * 3,
    out = new Uint8Array(s * h);
  for (let y = 0; y < h; y++) {
    const f = r[y * (s + 1)];
    for (let x = 0; x < s; x++) {
      const a = x > 2 ? out[y * s + x - 3] : 0,
        u = y ? out[(y - 1) * s + x] : 0,
        c = y && x > 2 ? out[(y - 1) * s + x - 3] : 0;
      let p = 0;
      if (f === 1) p = a;
      else if (f === 2) p = u;
      else if (f === 3) p = (a + u) >> 1;
      else if (f === 4) {
        const q = a + u - c,
          A = Math.abs(q - a),
          B = Math.abs(q - u),
          C = Math.abs(q - c);
        p = A <= B && A <= C ? a : B <= C ? u : c;
      }
      out[y * s + x] = r[y * (s + 1) + 1 + x] + p;
    }
  }
  return { w, h, d: out, n: 3 };
}
export const far = () => {
  const p = png(D + "mountains.png"),
    d = new Uint16Array(p.w * p.h);
  for (let i = 0; i < d.length; i++) d[i] = (p.d[i * 3] << 8) | p.d[i * 3 + 1];
  return { w: p.w, h: p.h, d };
};
export const world = () =>
  buildWorld(JSON.parse(fs.readFileSync(D + "main.json")), far(), {
    region: async (k) => {
      const p = png(D + "terrain/" + k + ".png");
      return unpack(p.d, 3, p.w);
    },
    vec: async (k) => JSON.parse(fs.readFileSync(D + "vector/" + k + ".json")),
  });
