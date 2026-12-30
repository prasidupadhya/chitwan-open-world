// Folds and gullies for the far hills: one picture that repeats without a seam. Red is the height, green and blue how it falls to the east and south.
import * as THREE from "three";
import { rngOf } from "../world/world.js";

/** `size` x `size` heights from 0 to 1. Ridges, so the crests are sharp and the valleys round. */
export function reliefHeights(size) {
  const heights = new Float32Array(size * size);
  let all = 0;
  for (let cells = 4, share = 1, seed = 31; cells <= size / 4; cells *= 2, share *= 0.52, seed++) {
    const random = rngOf(seed);
    const grid = Float32Array.from({ length: cells * cells }, () => random());
    const at = (i, j) => grid[(j % cells) * cells + (i % cells)];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x / size) * cells;
        const v = (y / size) * cells;
        const i = u | 0;
        const j = v | 0;
        const a = (u - i) ** 2 * (3 - 2 * (u - i));
        const b = (v - j) ** 2 * (3 - 2 * (v - j));
        const n =
          (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
        heights[y * size + x] += share * (1 - Math.abs(2 * n - 1));
      }
    all += share;
  }
  return heights.map((h) => h / all);
}

export function reliefMap(size = 256) {
  const heights = reliefHeights(size);
  const data = new Uint8Array(size * size * 4);
  const wrap = size - 1;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at = (i, j) => heights[(j & wrap) * size + (i & wrap)];
      data.set(
        [at(x, y), 0.5 + (at(x + 1, y) - at(x - 1, y)) * 4, 0.5 + (at(x, y + 1) - at(x, y - 1)) * 4, 1].map((v) =>
          Math.max(0, Math.min(255, Math.round(v * 255))),
        ),
        (y * size + x) * 4,
      );
    }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
