// What are we running on? Decides the first graphics setting. The start screen can always choose another.

/** A finger is the main pointer, or there is a touch screen of the size of a phone or tablet. */
export const isTouch = ({ coarse, points, width }) => coarse || (points > 0 && width < 1100);

const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render/i;
const WEAK = /mali-(4|t|g[3-6]\d\b|g[17]1\b|g[35]2\b)|adreno \(tm\) [2-6]\d\d|powervr|HD Graphics [2-6]\d{2,3}\b/i;
const STRONG_PHONE = /adreno \(tm\) (7[3-9]|8)\d|mali-g7(1[05]|2)|immortalis|xclipse|apple (a1[5-9]|m\d)/i;

/** 0 weak or no graphics chip, 1 ordinary or unknown, 2 a phone chip that is fast enough for Medium. */
export const gpuTier = (name) => (SOFTWARE.test(name) || WEAK.test(name) ? 0 : STRONG_PHONE.test(name) ? 2 : 1);

/** `eco` and `low` are the preset Low, `medium` is Medium. High is never chosen for you: it makes any laptop hot. */
export function firstLevel({ touch, gpu, side }) {
  const tier = gpuTier(gpu);
  if (SOFTWARE.test(gpu)) return "eco";
  if (touch && tier === 2) return "medium";
  // an iPhone only says "Apple GPU": every one that can start the game is fast enough for Low
  if (touch) return tier === 0 || (side < 600 && !/apple/i.test(gpu)) ? "eco" : "low";
  return tier === 0 || /mali|adreno/i.test(gpu) ? "low" : "medium";
}

/**
 * Asks the browser. The name of the chip is empty where the browser keeps it private.
 * `deep`: it can draw into pictures with more light than a screen shows. Medium and High do; without it they stay black.
 * `chip`: false if the processor has to draw, because graphics acceleration is off in the browser.
 */
export function device() {
  const touch = isTouch({
    coarse: matchMedia("(pointer:coarse)").matches,
    points: navigator.maxTouchPoints,
    width: innerWidth,
  });
  let gpu = "",
    deep = true;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    // a chip that has just stopped has no answers
    if (!gl.isContextLost()) {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      deep = !!gl.getExtension("EXT_color_buffer_float");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {} // no WebGL 2: the start says so
  return { touch, gpu, deep, chip: !SOFTWARE.test(gpu), side: Math.min(screen.width, screen.height) };
}
