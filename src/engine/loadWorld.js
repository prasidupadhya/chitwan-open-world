// Fetches the district: a small file for the whole map, then 8 km regions on demand.
import * as THREE from "three";
import { SONGS, audio } from "../audio/audio.js";
import { FILE, bin, json, whole } from "./assets.js";
import { underway } from "./loading.js";
import { unpack } from "./unpackRegion.js";
import { loadFolk, loadRest } from "../people/bodies.js";
import { loadClips } from "../people/gestures.js";
import { loadVehicles } from "../vehicles/carBodies.js";
import { loadCuts } from "../vehicles/vehicleParts.js";
import { buildWorld } from "../world/world.js";

const pixels = async (u) => {
  const b = await createImageBitmap(await whole(u), { premultiplyAlpha: "none", colorSpaceConversion: "none" }),
    c =
      typeof OffscreenCanvas !== "undefined"
        ? new OffscreenCanvas(b.width, b.height)
        : Object.assign(document.createElement("canvas"), { width: b.width, height: b.height }),
    g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(b, 0, 0);
  const d = g.getImageData(0, 0, b.width, b.height);
  b.close?.();
  return d;
};
const retry = async (f) => {
  for (let i = 0; ; i++)
    try {
      return await f();
    } catch (e) {
      if (i > 2) throw e;
      await new Promise((r) => setTimeout(r, 400 * 2 ** i));
    }
};
/** Fetches everything. `bar`: loading.js. What comes back has a promise `heard`: sounds and voices are there too. */
export async function load(bar) {
  const J = (u) => retry(() => json(u)),
    seen = (part) => (share) => bar.reach(part, share),
    no = (n) => (e) => console.warn("no " + n, e); // the game also runs without it
  const folk = Promise.all([
      retry(loadFolk),
      retry(async () => loadClips(await bin("models/gestures.bin"))),
      retry(() => loadRest(seen("people"))).catch(no("full bodies")),
    ]).then(() => bar.done("people")),
    vehicles = Promise.all([
      retry(() => loadVehicles(seen("vehicles"))),
      bin("models/vehicle-windows.bin")
        .then(loadCuts)
        .catch(() => {}),
    ]).then(() => bar.done("vehicles")),
    sounds = Promise.all([retry(() => whole("audio/sounds.bin", seen("sounds"))), J("audio/sounds.json")])
      .then(([pack, index]) => {
        audio.load(pack, index, Object.fromEntries(Object.keys(SONGS).map((k) => [k, FILE(`audio/music/${k}.mp3`)])));
        return audio.prepare();
      })
      .catch(no("sounds"))
      .then(() => bar.done("sounds")),
    voices = Promise.all([retry(() => whole("audio/voices.bin", seen("voices"))), J("audio/voices.json")])
      .then(([pack, index]) => audio.voices(pack, index))
      .catch(no("voices"))
      .then(() => bar.done("voices"));
  let files = 0;
  const step = (v) => (bar.reach("map", ++files / 17), v); // nine files, and picture and streets of the four squares of the town
  // BLOCKED as KTX2: materials.webp is drawn into canvases, which mix it with paint, signs and dirt (materials.js). A canvas
  // cannot read a compressed picture. What comes out is held to the size that the graphics setting allows (fitted).
  const mats = new THREE.ImageLoader()
      .loadAsync(FILE("textures/materials.webp"))
      .catch(() => null)
      .then(step),
    nature = Promise.all(
      ["ground", "leaves", "grass"].map((name) =>
        retry(() => new THREE.ImageLoader().loadAsync(FILE(`textures/nature/${name}.webp`))).then(step),
      ),
    ),
    sky = retry(() => bin("textures/sky.bin")).then(step);
  const [W, F, map, places] = await Promise.all([
    J("map/main.json").then(step),
    retry(() => pixels("map/mountains.png")).then(step),
    new THREE.ImageLoader().loadAsync(FILE("map/overview.jpg")).then(step),
    J("map/places.json").then(step),
  ]);
  const d = new Uint16Array(F.width * F.height);
  for (let i = 0; i < d.length; i++) d[i] = (F.data[i * 4] << 8) | F.data[i * 4 + 1];
  W.sky = await sky;
  const w = buildWorld(
    W,
    { w: F.width, h: F.height, d },
    {
      region: (k) =>
        underway(
          retry(async () => {
            const p = await pixels(`map/terrain/${k}.png`);
            step();
            return unpack(p.data, 4, p.width);
          }),
        ),
      vec: (k) => underway(J(`map/vector/${k}.json`).then(step)),
    },
  );
  w.places = places.map(([name, kind, x, z, nepali]) => ({ name, kind, x, z, nepali }));
  await Promise.all([folk, vehicles]);
  const [ground, leaves, grass] = await nature;
  return { w, assets: { map, mats: await mats, ground, leaves, grass }, heard: Promise.all([sounds, voices]) };
}
