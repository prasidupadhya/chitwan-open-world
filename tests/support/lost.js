/**
 * Runs in the page. What is nowhere, in words: a place, a turn or a size that is no number, or a picture that could not be
 * unpacked. Nothing else says so. Empty is good.
 */
export function lost() {
  const words = new Set();
  window.VIEW?.scene?.traverse((o) => {
    const numbers = [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()];
    const plain = [o.material].flat().some((m) => m?.map?.mipmaps?.length === 1 && m.map.image.width === 1); // pictures.js
    if (numbers.every(Number.isFinite) && !plain) return;
    const names = [];
    for (let q = o; q; q = q.parent) names.push(q.name || q.userData.who || q.type);
    words.add((plain ? "the picture of " : "") + names.join(" in "));
  });
  const { p, time } = window.G || {};
  if (p && ![p.x, p.y, p.z, p.yaw, p.hp, p.money, time].every(Number.isFinite)) words.add("the player or the clock");
  return [...words].slice(0, 5);
}

/**
 * Not a fault: the graphics chip was busy or stopped for a moment, and the game asks again (src/main.js). Or the memory of the
 * unpacker broke in Safari, and a new one took over (src/engine/pictures.js): `lost` knows if a picture is missing.
 */
export const BUSY =
  /Error creating WebGL context|getShaderPrecisionFormat|reading 'precision'|Out of bounds memory access|call_indirect|Cannot use deleted val/;
