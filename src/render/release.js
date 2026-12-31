// Gives shapes, surfaces, pictures and render targets back to the graphics chip.

/** Marks something that more than one owner uses (the shape of an animal, a picture of the shared loader): it stays. */
export const shared = (thing) => {
  thing.userData.shared = true;
  return thing;
};

/** Gives one shape back, unless more than one owner uses it. */
export const freeShape = (geometry) => geometry && !geometry.userData.shared && geometry.dispose();

/** `things`: any mix of objects, materials, textures, geometries, render targets, uniforms and lists of them. */
export function release(things) {
  const done = new Set();
  const free = (thing) => {
    if (!thing || typeof thing !== "object" || done.has(thing)) return;
    done.add(thing);
    if (Array.isArray(thing)) return void (typeof thing[0] === "object" && thing.forEach(free));
    if (thing.isObject3D) {
      free(thing.geometry);
      free(thing.material);
      free(thing.customDepthMaterial);
      thing.skeleton?.dispose();
      if (thing.isInstancedMesh || thing.isLight) thing.dispose();
      return;
    }
    if (thing.isMaterial) {
      for (const key in thing) if (thing[key]?.isTexture) free(thing[key]);
      for (const key in thing.uniforms) free(thing.uniforms[key]);
      thing.dispose();
      return;
    }
    if (thing.isTexture || thing.isBufferGeometry || thing.isRenderTarget) {
      if (!thing.userData?.shared) thing.dispose();
      return;
    }
    if (thing.value?.isTexture) free(thing.value);
  };
  things.forEach(free);
}
