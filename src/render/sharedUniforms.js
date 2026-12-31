// Values every shader shares: is the power on, how dark is it, and the wind clock.
export const power = { value: 1 },
  night = { value: 0 },
  lights = { value: 1 }, // the share of the windows where somebody is still up
  clock = { value: 0 },
  look = { pbr: false, texture: 1024 }; // texture: pixels on the longest side of a painted picture
