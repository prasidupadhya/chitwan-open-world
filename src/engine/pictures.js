// The one loader for compressed pictures (KTX2 with ETC1S, made by scripts/textures/ktx2.js). The graphics chip gets them in the
// compressed form it knows itself: ASTC, BC7 or ETC2. Each picture exists once, and no larger than the graphics setting allows.
import * as THREE from "three";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { shared } from "../render/release.js";
import { FILE, retry, whole } from "./assets.js";
import { underway } from "./loading.js";

const NONE = new Uint8Array(0);
// Without any picture people would be invisible
const PLAIN = {
  format: THREE.RGBAFormat,
  type: THREE.UnsignedByteType,
  colorSpace: THREE.SRGBColorSpace,
  magFilter: THREE.LinearFilter,
  minFilter: THREE.LinearFilter,
  get mipmaps() {
    return [{ data: new Uint8Array([72, 84, 100, 255]), width: 1, height: 1 }];
  },
};
const known = new Map();
let loader = null;
let limit = 1024;

// in the one-file version the two files of the transcoder are inside the page too
const manager = new THREE.LoadingManager();
manager.setURLModifier((url) => (/basis_transcoder/.test(url) ? FILE(`assets/${url.split("/").pop()}`, url) : url));

/** `mipmaps`: from large to small. Those longer than `side` go, the last one always stays. */
export const fitting = (mipmaps, side) =>
  mipmaps.filter((m, i) => Math.max(m.width, m.height) <= side || i === mipmaps.length - 1);

/** Unpacks a picture. Where the browser allows no workers or no WebAssembly, a plain one comes back. */
async function unpack(name, packed) {
  try {
    if (!globalThis.WebAssembly) throw Error("no WebAssembly");
    return await new Promise((done, failed) => loader.parse(packed, done, failed));
  } catch (error) {
    console.warn(`textures/${name}.ktx2`, error);
    return PLAIN;
  }
}

async function fill(name, texture) {
  const file = await unpack(name, await (await retry(() => whole(`textures/${name}.ktx2`))).arrayBuffer());
  const mipmaps = fitting(file.mipmaps, limit);
  texture.dispose();
  texture.image = { width: mipmaps[0].width, height: mipmaps[0].height };
  for (const key of ["format", "type", "colorSpace", "magFilter", "minFilter"]) texture[key] = file[key];
  texture.mipmaps = mipmaps;
  texture.needsUpdate = true;
  texture.onUpdate = () => {
    for (const m of mipmaps) m.data = NONE; // the graphics chip has its copy
    texture.onUpdate = null;
  };
}

/** Once, before the first `picture`. `side`: pixels on the longest side. */
export function startPictures(renderer, side) {
  limit = side;
  loader = new KTX2Loader(manager).setWorkerLimit(2).detectSupport(renderer);
}

/** The picture public/textures/<name>.ktx2, empty until it has arrived. `ready` is a promise. */
export function picture(name, { repeat = false, anisotropy = 4 } = {}) {
  if (!known.has(name)) {
    const texture = shared(new THREE.CompressedTexture([], 1, 1));
    texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    texture.anisotropy = anisotropy;
    const ready = underway(fill(name, texture));
    ready.catch((error) => console.warn(`textures/${name}.ktx2`, error));
    known.set(name, { texture, ready });
  }
  return known.get(name);
}

/** Fetches all these pictures and hands them to the graphics chip. `seen(share)`: how many are there, from 0 to 1. */
export async function preparePictures(names, renderer, seen) {
  let there = 0;
  await Promise.all(
    names.map(async (name) => {
      const { texture, ready } = picture(name);
      await ready.then(
        () => renderer.initTexture(texture),
        () => {},
      );
      seen(++there / names.length);
    }),
  );
}

/** Another graphics setting: every picture again in its size. */
export async function fitPictures(side) {
  if (side === limit) return;
  limit = side;
  await Promise.allSettled(
    [...known].map(
      ([name, entry]) => (entry.ready = entry.ready.catch(() => {}).then(() => fill(name, entry.texture))),
    ),
  );
}
