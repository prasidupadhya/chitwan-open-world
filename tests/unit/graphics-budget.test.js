// The hard limits of the graphics settings, which one a device gets, and the parts that keep the game inside them.
import * as THREE from "three";
import { expect, test, vi } from "vitest";
import { firstLevel, gpuTier, isTouch } from "../../src/engine/device.js";
import { FrameBudget } from "../../src/engine/frameBudget.js";
import { fitting } from "../../src/engine/pictures.js";
import { ormOf } from "../../src/render/ormMap.js";
import { BUDGET, LEVELS, budgetOf } from "../../src/render/qualityPresets.js";
import { release, shared } from "../../src/render/release.js";
import { useShaders } from "../../src/render/shaderVariant.js";
import { trueColours } from "../../src/render/trueColours.js";

vi.mock("../../src/render/trueColours.js", () => ({ trueColours: vi.fn(() => true) }));

test("No setting goes over the limits of its preset", () => {
  for (const level in LEVELS)
    for (const touch of [false, true]) {
      const { preset, q, fx, texture, fps } = budgetOf(level, touch);
      const max = BUDGET[preset];
      expect(q.dpr).toBeLessThanOrEqual(touch ? max.dprTouch : max.dpr);
      expect(q.shadow).toBeLessThanOrEqual(max.shadow);
      for (const name of ["sat", "mat", "paint", "tex"]) expect(q[name], name).toBeLessThanOrEqual(texture);
      if (!max.planar) expect(fx.planar).toBeNull();
      if (!max.post) expect(q.post || q.lens).toBe(0);
      expect(fps).toBe(touch && preset === "Low" ? 30 : 0);
    }
  expect([BUDGET.Low.dpr, BUDGET.Medium.dpr, BUDGET.High.dpr]).toEqual([1, 1.5, 2]);
  expect(BUDGET.Medium.dprTouch).toBeLessThanOrEqual(1.5);
  expect(BUDGET.Low.textureTouch).toBeLessThanOrEqual(1024);
  expect(LEVELS.low.shadow).toBeLessThan(LEVELS.medium.shadow);
});

test("A budget is a copy: the game may lower it without changing the table", () => {
  const before = LEVELS.medium.near;
  budgetOf("medium").q.near = 1;
  expect(LEVELS.medium.near).toBe(before);
});

test("A phone starts on Low, a fast one on Medium, nobody on High", () => {
  expect(isTouch({ coarse: true, points: 5, width: 390 })).toBe(true);
  expect(isTouch({ coarse: false, points: 10, width: 1920 })).toBe(false); // a laptop with a touch screen
  expect(gpuTier("Mali-G52")).toBe(0);
  expect(gpuTier("Adreno (TM) 740")).toBe(2);
  expect(gpuTier("")).toBe(1);
  const phone = { touch: true, side: 390 };
  expect(firstLevel({ ...phone, gpu: "Adreno (TM) 740" })).toBe("medium");
  for (const gpu of ["Mali-G52", "Adreno (TM) 610", "Apple GPU", ""])
    expect(budgetOf(firstLevel({ ...phone, gpu }), true).preset, gpu).toBe("Low");
  expect(firstLevel({ ...phone, gpu: "Apple GPU" })).toBe("low");
  expect(firstLevel({ ...phone, gpu: "Mali-G52" })).toBe("eco");
  expect(firstLevel({ touch: false, side: 900, gpu: "Apple M2" })).toBe("medium");
  expect(firstLevel({ touch: false, side: 900, gpu: "Google SwiftShader" })).toBe("eco");
});

test("Slow pictures get less sharp, fast ones sharp again, and it never flickers between the two", () => {
  const sharp = new FrameBudget(0.6);
  const run = (ms, n) => Array.from({ length: n }, () => sharp.push(ms, 20)).filter(Boolean);
  expect(run(20, 300)).toEqual([]);
  expect(run(40, 120)).toContain(-1);
  expect(sharp.scale).toBeLessThan(1);
  expect(run(40, 600)).toContain(-2); // at the lowest: something else has to go
  expect(sharp.scale).toBe(0.6);
  run(12, 60); // the slow pictures leave the mean
  const up = run(12, 3000);
  expect(up.every((step) => step === 1)).toBe(true);
  expect(sharp.scale).toBe(1);
});

test("Large mipmaps are left out", () => {
  const sizes = [2048, 1024, 512, 256].map((width) => ({ width, height: width / 2 }));
  expect(fitting(sizes, 2048).length).toBe(4);
  expect(fitting(sizes, 1024)[0].width).toBe(1024);
  expect(fitting(sizes, 64).map((m) => m.width)).toEqual([256]);
});

test("Occlusion, roughness and metalness are in one picture", () => {
  const data = new Uint8ClampedArray([20, 20, 20, 255, 230, 230, 230, 255]); // a dark gap, a pale stone
  const canvas = { width: 2, height: 1, getContext: () => ({ getImageData: () => ({ data }) }) };
  const gapAndStone = ormOf(canvas, 0.4).image.data;
  expect(gapAndStone[0]).toBeLessThan(gapAndStone[4]); // less light in the gap
  expect(gapAndStone[1]).toBeGreaterThan(gapAndStone[5]); // the stone is smoother
  expect([gapAndStone[2], gapAndStone[6]]).toEqual([0, 0]);
  expect(ormOf(canvas, 0.4, 1).image.data[2]).toBe(255);
  trueColours.mockReturnValueOnce(false); // a browser that does not show the colours
  const even = ormOf(canvas, 0.4).image.data;
  expect(even[1]).toBe(even[5]);
});

test("Everything is given back once, except what others use too", () => {
  const texture = new THREE.Texture(),
    common = shared(new THREE.Texture()),
    geometry = new THREE.BufferGeometry(),
    material = new THREE.MeshStandardMaterial({ map: texture, normalMap: common }),
    target = new THREE.WebGLRenderTarget(4, 4);
  const spies = [texture, common, geometry, material, target].map((thing) => vi.spyOn(thing, "dispose"));
  const mesh = new THREE.Mesh(geometry, material);
  release([mesh, mesh, [material], { value: texture }, target, null]);
  expect(spies.map((spy) => spy.mock.calls.length)).toEqual([1, 0, 1, 1, 1]);
});

test("A program of one preset is never used for another", () => {
  const material = new THREE.MeshStandardMaterial();
  material.customProgramCacheKey = () => "road";
  useShaders({ share: 1, clouds: false });
  const low = material.customProgramCacheKey();
  useShaders({ share: 0.68, clouds: true });
  const medium = material.customProgramCacheKey();
  useShaders({ share: 1, clouds: false });
  expect(medium).not.toBe(low);
  expect(material.customProgramCacheKey()).toBe(low);
  expect(low).toContain("road");
});
