/**
 * Runs in the page. What is nowhere, in words: a place, a turn or a size that is no number. It is not drawn, and nothing else
 * says so. Empty is good.
 */
export function lost() {
  const words = new Set();
  window.VIEW?.scene?.traverse((o) => {
    const numbers = [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()];
    if (numbers.every(Number.isFinite)) return;
    const names = [];
    for (let q = o; q; q = q.parent) names.push(q.name || q.userData.who || q.type);
    words.add(names.join(" in "));
  });
  const { p, time } = window.G || {};
  if (p && ![p.x, p.y, p.z, p.yaw, p.hp, p.money, time].every(Number.isFinite)) words.add("the player or the clock");
  return [...words].slice(0, 5);
}

/** Not a fault: the graphics chip was busy or stopped for a moment, and the game asks again (src/main.js). */
export const BUSY = /Error creating WebGL context|getShaderPrecisionFormat|reading 'precision'/;
