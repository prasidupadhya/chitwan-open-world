// Medium and High change the shared pieces of all shaders: shade of clouds, finer pictures. This puts the right version in place,
// and names it in every program, so that a change of the preset compiles the materials again instead of finding the old program.
import * as THREE from "three";
import { shadeAll } from "./clouds.js";
import { finer } from "./filmLook.js";

const S = THREE.ShaderChunk;
const CHANGED = [
  "common",
  "lights_pars_begin",
  "lights_fragment_begin",
  "lights_fragment_end",
  "lights_physical_pars_fragment",
];
let plain = null;
let variant = "";

const ownKey = THREE.Material.prototype.customProgramCacheKey;
Object.defineProperty(THREE.Material.prototype, "customProgramCacheKey", {
  get() {
    const key = this._programKey || ownKey;
    return () => variant + key.call(this);
  },
  set(key) {
    this._programKey = key;
  },
});

/** `share`: how much of the screen is really drawn, when the rest is built up over time. `clouds`: their shade on everything. */
export function useShaders({ share = 1, clouds = false }) {
  plain ||= Object.fromEntries(CHANGED.map((name) => [name, S[name]]));
  Object.assign(S, plain);
  if (share < 1) finer(share);
  if (clouds) shadeAll();
  variant = `${share < 1 ? "fine" : ""}${clouds ? "cloud" : ""}|`;
}
