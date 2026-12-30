// What mirrors the sky on every graphics setting: bare metal, glass and paint. Medium and High light everything with the picture of the sky,
// Low gives it only to these, because metal without anything to mirror is black.
// A surface is either metal (metalness 1) or it is not (0). Glass is not metal: it mirrors more the flatter you look at it, by itself.

const light = { envMap: null, envMapIntensity: 1 };
const shiny = new Set();

/** Adds a material. Returns it. */
export const mirrors = (material) => {
  shiny.add(material);
  return Object.assign(material, light);
};
export const isShiny = (material) => shiny.has(material);

/** The picture of the sky for Low; none for the other settings. */
export const shine = (envMap, envMapIntensity = 1) => {
  const changed = !light.envMap !== !envMap;
  Object.assign(light, { envMap, envMapIntensity });
  for (const material of shiny) {
    Object.assign(material, light);
    if (changed) material.needsUpdate = true;
  }
};
