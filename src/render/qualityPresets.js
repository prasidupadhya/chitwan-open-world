// How much of everything each graphics setting draws and may keep in memory. The controller (graphicsBudgetController.js) reads it, nothing else decides.

/** The three presets. The five settings of the start screen are steps inside them. */
export const QualityPreset = Object.freeze({ Low: "Low", Medium: "Medium", High: "High" });
export const PRESET_OF = Object.freeze({
  eco: QualityPreset.Low,
  low: QualityPreset.Low,
  medium: QualityPreset.Medium,
  high: QualityPreset.High,
  ultra: QualityPreset.High,
});

/**
 * The hard limits of a preset. `budgetOf` cuts every setting down to them, whatever the tables below say.
 * dpr: pixels per CSS pixel, on a phone or tablet dprTouch. texture: pixels on the longest side of a picture, on a phone or tablet textureTouch.
 * shadow: the same for the shadow map. frame: milliseconds a picture may take before it gets less sharp. fpsTouch: most pictures a second on a phone, 0: no limit.
 * planar, post: whether a mirror and passes after the scene are allowed at all.
 */
export const BUDGET = Object.freeze({
  Low: Object.freeze({
    dpr: 1,
    dprTouch: 1,
    texture: 1024,
    textureTouch: 1024,
    shadow: 1024,
    planar: false,
    post: false,
    fpsTouch: 30,
    frame: 25,
  }),
  Medium: Object.freeze({
    dpr: 1.5,
    dprTouch: 1.25,
    texture: 1536,
    textureTouch: 1024,
    shadow: 2048,
    planar: true,
    post: true,
    fpsTouch: 0,
    frame: 20,
  }),
  High: Object.freeze({
    dpr: 2,
    dprTouch: 1.5,
    texture: 2048,
    textureTouch: 1536,
    shadow: 3072,
    planar: true,
    post: true,
    fpsTouch: 0,
    frame: 25,
  }),
});

// post: the full stack after the scene (High), lens: the light one (Medium). tex: the longest side of the pictures of people, bark and rooms. shR: metres of shadow around you. bare: only people, vehicles, trees and houses throw shadows. trim: window sills and balconies, roads: road surfaces, carFar: full car bodies, folk: full bodies of people, all up to so many metres. thin: coarser far ground, and landmarks without parts smaller than so many metres
export const LEVELS = {
  eco: {
    dpr: 1,
    shadow: 768,
    shR: 25,
    bare: 1,
    near: 40,
    trim: 0,
    roads: 800,
    carFar: 10,
    folk: 16,
    thin: 0.25,
    leaf: 0.45,
    grass: 900,
    trees: 110,
    treeR: 38,
    treeF: 220,
    far: 1450,
    cars: 8,
    peds: 8,
    sat: 512,
    mat: 256,
    cut: 128, // points across one picture of leaves
    cell: 160,
    paint: 512,
    tex: 256,
  },
  low: {
    dpr: 1,
    shadow: 1024,
    shR: 38,
    near: 94,
    trim: 16,
    roads: 1300,
    carFar: 20,
    folk: 22,
    thin: 0.22,
    leaf: 0.55,
    grass: 2800,
    trees: 210,
    treeR: 56,
    treeF: 300,
    far: 2600,
    cars: 12,
    peds: 12,
    sat: 768,
    mat: 512,
    cut: 256, // points across one picture of leaves
    cell: 192,
    paint: 512,
    tex: 512,
    msaa: 4,
  },
  medium: {
    pbr: 1,
    lens: 0.68,
    dpr: 1.25,
    shadow: 2048,
    shR: 58,
    near: 148,
    trim: 40,
    roads: 2200,
    carFar: 32,
    folk: 30,
    thin: 0.12,
    leaf: 0.78,
    grass: 8000,
    trees: 450,
    treeR: 80,
    treeF: 370,
    far: 4400,
    cars: 18,
    peds: 20,
    sat: 768,
    mat: 512,
    cut: 256, // points across one picture of leaves
    cell: 224,
    paint: 768,
    tex: 1024,
  },
  high: {
    pbr: 1,
    post: 1,
    dpr: 1.5,
    shadow: 2048,
    shR: 68,
    near: 210,
    trim: 120,
    roads: 1400,
    carFar: 44,
    folk: 30,
    leaf: 1,
    grass: 13000,
    trees: 680,
    treeR: 96,
    treeF: 440,
    far: 6400,
    cars: 24,
    peds: 26,
    sat: 1024,
    mat: 512,
    cut: 512, // points across one picture of leaves
    cell: 256,
    paint: 1024,
    tex: 1024,
  },
  ultra: {
    pbr: 1,
    post: 1,
    dpr: 2,
    shadow: 3072,
    shR: 95,
    near: 290,
    trim: 260,
    roads: 3000,
    carFar: 60,
    folk: 30,
    leaf: 1,
    grass: 24000,
    trees: 1000,
    treeR: 120,
    treeF: 520,
    far: 9000,
    cars: 30,
    peds: 32,
    sat: 1024,
    mat: 512,
    cut: 512, // points across one picture of leaves
    cell: 256,
    paint: 1024,
    tex: 1024,
  },
};

// The effects of a preset.
// coat: clear lacquer on vehicle paint. relief: metres that the far hills are pushed in and out, ridge: how many directions they are measured in. blobs: contact shadows.
// planar: the mirror of puddles and rivers: pixels wide, drawn every so many pictures, metres that it reaches. dof, grade: strength of the soft background and of the evening colours.
// rain: streaks, drips: drops that hit the ground per second, spray: size of the particle pool, sprayRate: share of the full spray of a wheel.
// cones: headlight beams in the haze. crowns: metres between the tree and grass outlines on the plain. glass: layers of drops on the windscreen.
export const EFFECTS = Object.freeze({
  Low: Object.freeze({
    coat: 0.35,
    relief: 70,
    ridge: 360,
    blobs: 70,
    planar: null,
    dof: 0,
    grade: 0,
    rain: 900,
    drips: 25,
    spray: 300,
    sprayRate: 0.35,
    cones: 4,
    crowns: 260,
    glass: 1,
  }),
  Medium: Object.freeze({
    coat: 0.8,
    relief: 100,
    ridge: 540,
    blobs: 110,
    planar: Object.freeze({ size: 384, every: 4, reach: 110 }),
    dof: 0.6,
    grade: 0.8,
    rain: 2600,
    drips: 90,
    spray: 900,
    sprayRate: 0.7,
    cones: 10,
    crowns: 170,
    glass: 2,
  }),
  High: Object.freeze({
    coat: 1,
    relief: 120,
    ridge: 720,
    blobs: 150,
    planar: Object.freeze({ size: 896, every: 2, reach: 4200 }),
    dof: 1,
    grade: 1,
    rain: 4200,
    drips: 200,
    spray: 1800,
    sprayRate: 1,
    cones: 16,
    crowns: 130,
    glass: 2,
  }),
});

/** The settings of a level, inside the limits of its preset and of the device. */
export function budgetOf(level, touch = false) {
  const preset = PRESET_OF[level];
  const max = BUDGET[preset];
  const q = { ...LEVELS[level] };
  const texture = touch ? max.textureTouch : max.texture;
  q.dpr = Math.min(q.dpr, touch ? max.dprTouch : max.dpr);
  q.shadow = Math.min(q.shadow, max.shadow, touch ? 2048 : Infinity);
  for (const name of ["sat", "mat", "paint", "tex"]) q[name] = Math.min(q[name], texture);
  if (touch) q.msaa = 0; // four samples of every pixel are too much memory for a phone
  if (!max.post) q.post = q.lens = 0;
  const fx = max.planar ? EFFECTS[preset] : { ...EFFECTS[preset], planar: null };
  return { preset, q, fx, texture, frame: max.frame, fps: touch ? max.fpsTouch : 0 };
}
