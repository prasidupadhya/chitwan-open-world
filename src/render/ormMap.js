// Occlusion, roughness and metalness of a surface in one picture (ORM, the channels of glTF): red, green and blue, read with one look.
import * as THREE from "three";
import { trueColours } from "./trueColours.js";

/**
 * Read from the colours: pale stones are worn smooth, dark gaps and cracks are rough, and little light gets into them.
 * `canvas`: the colours. `smoothest`: the roughness of the palest stone, 0 to 1. `metal`: 1 for bare metal.
 */
export function ormOf(canvas, smoothest, metal = 0) {
  const { width, height } = canvas;
  const out = new Uint8Array(width * height * 4);
  // colours that cannot be read: evenly rough
  const data = trueColours() ? canvas.getContext("2d").getImageData(0, 0, width, height).data : out.slice();
  let mean = 0;
  for (let i = 0; i < data.length; i += 4) mean += data[i + 1];
  mean /= width * height;
  for (let i = 0; i < width * height; i++) {
    const high = (data[i * 4 + 1] - mean) / 90;
    const pale = Math.max(0, Math.min(1, 0.5 + high));
    out[i * 4] = 255 * Math.min(1, Math.max(0.35, 1 + Math.min(0, high) * 1.3));
    out[i * 4 + 1] = 255 * (1 - (1 - smoothest) * pale);
    out[i * 4 + 2] = 255 * metal;
    out[i * 4 + 3] = 255;
  }
  const map = new THREE.DataTexture(out, width, height);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.flipY = true; // like the canvas
  map.needsUpdate = true;
  return map;
}
