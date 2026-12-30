// Makes the two evening skies of the game from Poly Haven pictures (CC0): half the size, the ground left out, and the
// mean light of the sky set to 1, so that the game can give them the colour and strength of the hour.
//   node scripts/textures/evening-skies.js <folder with the 1k .hdr files>
// The files: https://polyhaven.com/a/belfast_sunset_puresky and https://polyhaven.com/a/kloppenheim_07_puresky
import fs from "node:fs";
import path from "node:path";
import { FloatType } from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

const FROM = process.argv[2];
const TO = path.resolve(import.meta.dirname, "../../public/textures");
const WIDTH = 512;
const HEIGHT = 256;
const BRIGHTEST = 40; // the sun itself is drawn by the game

const light = (r, g, b) => r * 0.2126 + g * 0.7152 + b * 0.0722;

function halfSize({ data, width }) {
  const step = width / WIDTH;
  const out = new Float32Array(WIDTH * HEIGHT * 3);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++)
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let j = 0; j < step; j++)
          for (let i = 0; i < step; i++) sum += data[((y * step + j) * width + x * step + i) * 4 + c];
        out[(y * WIDTH + x) * 3 + c] = sum / step ** 2;
      }
  return out;
}

/** Mean light 1 over the upper half of the sphere, and one plain colour under the horizon. */
function level(sky) {
  let sum = 0;
  let area = 0;
  const horizon = [0, 0, 0];
  for (let y = 0; y < HEIGHT / 2; y++) {
    const weight = Math.sin(((y + 0.5) / HEIGHT) * Math.PI);
    for (let x = 0; x < WIDTH; x++) {
      const at = (y * WIDTH + x) * 3;
      sum += weight * Math.min(light(sky[at], sky[at + 1], sky[at + 2]), BRIGHTEST);
      area += weight;
      if (y === HEIGHT / 2 - 3) for (let c = 0; c < 3; c++) horizon[c] += sky[at + c] / WIDTH;
    }
  }
  const mean = sum / area;
  for (let at = 0; at < sky.length; at += 3)
    for (let c = 0; c < 3; c++) {
      const ground = at / 3 >= WIDTH * (HEIGHT / 2 + 1);
      sky[at + c] = ground ? (horizon[c] / mean) * 0.35 : Math.min(sky[at + c] / mean, BRIGHTEST);
    }
}

/** Where the sun stands, as a share of the width of the picture. */
function sunAt(sky) {
  let best = 0;
  let at = 0;
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    const l = light(sky[i * 3], sky[i * 3 + 1], sky[i * 3 + 2]);
    if (l > best) [best, at] = [l, i];
  }
  return { u: ((at % WIDTH) + 0.5) / WIDTH, v: (Math.floor(at / WIDTH) + 0.5) / HEIGHT, best };
}

/** Radiance RGBE, packed line by line. */
function encode(sky) {
  const bytes = [Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${HEIGHT} +X ${WIDTH}\n`)];
  for (let y = 0; y < HEIGHT; y++) {
    const planes = Array.from({ length: 4 }, () => new Uint8Array(WIDTH));
    for (let x = 0; x < WIDTH; x++) {
      const rgb = sky.subarray((y * WIDTH + x) * 3, (y * WIDTH + x) * 3 + 3);
      const top = Math.max(...rgb);
      const e = top < 1e-32 ? 0 : Math.floor(Math.log2(top)) + 1;
      for (let c = 0; c < 3; c++) planes[c][x] = Math.min(255, (rgb[c] / 2 ** e) * 256);
      planes[3][x] = e + 128;
    }
    const line = [2, 2, WIDTH >> 8, WIDTH & 255];
    for (const plane of planes)
      for (let x = 0; x < WIDTH;) {
        let same = 1;
        while (same < 127 && x + same < WIDTH && plane[x + same] === plane[x]) same++;
        if (same > 2) {
          line.push(128 + same, plane[x]);
          x += same;
          continue;
        }
        const from = x;
        while (
          x < WIDTH &&
          x - from < 128 &&
          !(x + 2 < WIDTH && plane[x] === plane[x + 1] && plane[x] === plane[x + 2])
        )
          x++;
        line.push(x - from, ...plane.subarray(from, x));
      }
    bytes.push(Buffer.from(line));
  }
  return Buffer.concat(bytes);
}

for (const [name, file] of [
  ["evening-dusk", "belfast_sunset_puresky_1k.hdr"],
  ["evening-storm", "kloppenheim_07_puresky_1k.hdr"],
]) {
  const { buffer, byteOffset, byteLength } = fs.readFileSync(path.join(FROM, file));
  const loader = new HDRLoader().setDataType(FloatType);
  const sky = halfSize(loader.parse(buffer.slice(byteOffset, byteOffset + byteLength)));
  const sun = sunAt(sky);
  level(sky);
  const packed = encode(sky);
  loader.parse(packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength)); // it can be read again
  fs.writeFileSync(path.join(TO, `${name}.hdr`), packed);
  console.log(name, `${Math.round(packed.length / 1024)} KB, sun at`, sun);
}
