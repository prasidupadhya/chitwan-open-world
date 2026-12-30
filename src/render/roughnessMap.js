// How rough each spot of a surface is, read from its colour: pale stones are worn smooth, dark gaps and cracks are rough.
import * as THREE from "three";

/** `canvas`: the colours. `smoothest`: the roughness of the palest stone, 0 to 1. Three.js reads the green channel. */
export function roughnessOf(canvas, smoothest) {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
  const out = new Uint8Array(width * height * 2);
  let mean = 0;
  for (let i = 0; i < data.length; i += 4) mean += data[i + 1];
  mean /= width * height;
  for (let i = 0; i < width * height; i++) {
    const pale = Math.max(0, Math.min(1, 0.5 + (data[i * 4 + 1] - mean) / 90));
    out[i * 2 + 1] = 255 * (1 - (1 - smoothest) * pale);
  }
  const map = new THREE.DataTexture(out, width, height, THREE.RGFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.flipY = true; // like the canvas
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  return map;
}
