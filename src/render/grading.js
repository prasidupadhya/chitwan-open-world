// The colours of a rainy evening: cool shadows, warm lamps. One table (LUT) from the colour of the film to the colour on the screen.
import * as THREE from "three";
import { clamp, lerp } from "../world/world.js";

const SIZE = 24;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** One colour of the screen (0 to 1) as it looks on a wet night. */
export function gradeOf(r, g, b) {
  const light = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const warm = smooth(0.04, 0.3, r - b); // lamplight: tungsten, headlights, a cooking fire
  const shade = (1 - smooth(0.04, 0.5, light)) * (1 - warm * 0.85);
  const shine = smooth(0.3, 0.85, light) * (0.35 + 0.65 * warm);
  const colour = lerp(1 - 0.12 * shade, 1.2, warm);
  return [
    [r, 0.8, 1.05],
    [g, 0.97, 1.0],
    [b, 1.2, 0.86],
  ].map(([c, cool, amber]) => {
    const v = (light + (c - light) * colour) * lerp(1, cool, shade * 0.6) * lerp(1, amber, shine);
    return clamp(v + (smooth(0, 1, v) - v) * 0.16, 0, 1);
  });
}

export const gradeU = { tLut: { value: null }, uLut: { value: 0 } };
export const GRADE = `uniform highp sampler3D tLut; uniform float uLut;
vec3 grade(vec3 c){ return uLut>.004?mix(c,texture(tLut,clamp(c,0.,1.)*${((SIZE - 1) / SIZE).toFixed(6)}+${(0.5 / SIZE).toFixed(6)}).rgb,uLut):c; }`;

export function makeLut() {
  const data = new Uint8Array(SIZE ** 3 * 4);
  const top = SIZE - 1;
  for (let i = 0; i < SIZE ** 3; i++) {
    const rgb = gradeOf((i % SIZE) / top, (((i / SIZE) | 0) % SIZE) / top, ((i / SIZE ** 2) | 0) / top);
    data.set([...rgb.map((c) => Math.round(c * 255)), 255], i * 4);
  }
  const lut = new THREE.Data3DTexture(data, SIZE, SIZE, SIZE);
  lut.minFilter = lut.magFilter = THREE.LinearFilter;
  lut.unpackAlignment = 1;
  lut.needsUpdate = true;
  return (gradeU.tLut.value = lut);
}
