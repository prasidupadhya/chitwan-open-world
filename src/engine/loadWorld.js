// Fetches the district: a small file for the whole map, then 8 km regions on demand.
import * as THREE from "three";
import { SONGS, audio } from "../audio/audio.js";
import { FILE, bin, json } from "./assets.js";
import { unpack } from "./unpackRegion.js";
import { loadFolk, loadRest } from "../people/bodies.js";
import { loadClips } from "../people/gestures.js";
import { loadVehicles } from "../vehicles/carBodies.js";
import { loadCuts } from "../vehicles/vehicleParts.js";
import { buildWorld } from "../world/world.js";

const pixels = async (u) => {
  const r = await fetch(FILE(u));
  if (!r.ok) throw Error(`${u}: HTTP ${r.status}`);
  const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }),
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
export async function load(progress) {
  let got = 0;
  const step = (n) => progress(Math.min(0.97, (got += n))),
    J = (u) => retry(() => json(u));
  const folk = Promise.all([
      retry(loadFolk),
      retry(loadVehicles),
      retry(async () => loadClips(await bin("models/gestures.bin"))),
      bin("models/vehicle-windows.bin")
        .then(loadCuts)
        .catch(() => {}),
    ]),
    blob = (u) =>
      retry(async () => {
        const r = await fetch(FILE(u));
        if (!r.ok) throw Error(u);
        return r.blob();
      });
  // BLOCKED as KTX2: materials.webp is drawn into canvases, which mix it with paint, signs and dirt (materials.js). A canvas
  // cannot read a compressed picture. What comes out is held to the size that the graphics setting allows (fitted).
  const mats = new THREE.ImageLoader().loadAsync(FILE("textures/materials.webp")).catch(() => null),
    sky = retry(() => bin("textures/sky.bin"));
  const [W, F, map, places] = await Promise.all([
    J("map/main.json").then((v) => (step(0.12), v)),
    retry(() => pixels("map/mountains.png")).then((v) => (step(0.05), v)),
    new THREE.ImageLoader().loadAsync(FILE("map/overview.jpg")).then((v) => (step(0.08), v)),
    J("map/places.json"),
  ]);
  const d = new Uint16Array(F.width * F.height);
  for (let i = 0; i < d.length; i++) d[i] = (F.data[i * 4] << 8) | F.data[i * 4 + 1];
  W.sky = await sky;
  const w = buildWorld(
    W,
    { w: F.width, h: F.height, d },
    {
      region: (k) =>
        retry(async () => {
          const p = await pixels(`map/terrain/${k}.png`);
          step(0.03);
          return unpack(p.data, 4, p.width);
        }),
      vec: (k) => J(`map/vector/${k}.json`).then((v) => (step(0.12), v)),
    },
  );
  w.places = places.map(([name, kind, x, z, nepali]) => ({ name, kind, x, z, nepali }));
  await folk;
  return {
    w,
    assets: { map, mats: await mats },
    rest: async () => {
      // fetched once the start screen is up, in the order in which they are missed: sounds, full bodies, 19 MB of speech
      const no = (n) => (e) => console.warn("no " + n, e);
      await Promise.all([
        Promise.all([blob("audio/sounds.bin"), J("audio/sounds.json")])
          .then((v) =>
            audio.load(
              v[0],
              v[1],
              Object.fromEntries(Object.keys(SONGS).map((k) => [k, FILE(`audio/music/${k}.mp3`)])),
            ),
          )
          .catch(no("sounds")),
        retry(loadRest).catch(no("full bodies")),
      ]);
      await Promise.all([J("audio/voices.json"), blob("audio/voices.bin")])
        .then((v) => audio.voices(v[1], v[0]))
        .catch(no("voices"));
    },
  };
}
