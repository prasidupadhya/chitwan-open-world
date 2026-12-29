// The toolbox of a film scene. Runs in the page.
import { LANDMARKS } from "/src/gameplay/missions.js";

const player = G.p;
const canvas = document.getElementById("c");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Steps the game without drawing. */
export function step(frames = 1, each) {
  for (let i = 0; i < frames; i++) {
    each?.(i);
    G.step(1 / 60);
    G.camera(1 / 60);
    VIEW.setTime(G.time);
    VIEW.update(player.x, player.z, 1 / 60);
  }
}

/** Steps the game and draws every frame. */
export function show(frames = 1, each) {
  for (let i = 0; i < frames; i++) {
    step(1, each);
    VIEW.renderer.shadowMap.needsUpdate = true;
    VIEW.render(1 / 60);
  }
}

/** Goes on until the houses around you are built. */
export function build() {
  VIEW.rush = 1;
  for (let i = 0; i < 200; i++) {
    step(1);
    if (i > 20 && !VIEW.busy) break;
  }
  VIEW.rush = 0;
}

/** Puts you anywhere on foot, looking in a direction. */
export async function stand(x, z, yaw = 0) {
  await G.w.ensure(x, z);
  Object.assign(player, { x, z, yaw, y: G.w.surface(x, z, 1e4) });
  G.camYaw = yaw + Math.PI;
  build();
}

/** Puts you beside the road at a landmark, for example "Lions Chowk". */
export async function visit(name, maxRoadKind = 3, side = 2) {
  const [, x, z] = LANDMARKS.find((landmark) => landmark[0] === name);
  await G.w.ensure(x, z);
  const road = G.w.nearestRoad(x, z, maxRoadKind);
  await stand(road.x + road.dz * side, road.z - road.dx * side, Math.atan2(road.dx, road.dz));
  return road;
}

/** Hour of the day and weather. wet: 0 dry, 1 after heavy rain. */
export function setting(hour, wet = 0) {
  G.time = hour;
  G.weather.set(wet ? "wet" : "dry");
  G.weather.wet = wet;
}

/** Lets the picture settle: it is built up over several frames, and your eyes adapt. */
export async function settle() {
  step(180);
  for (let i = 0; i < 6; i++) {
    if (VIEW.post?.eye) VIEW.post.eye.cut = 1; // no slow adapting to the light
    show(3);
    await wait(10);
  }
}

/** Saves the picture without signs and menus. */
export async function grab(name) {
  show(1); // the browser clears the picture after a wait
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext("2d").drawImage(canvas, 0, 0);
  await window.savePicture(name, copy.toDataURL("image/jpeg", 0.93));
}
