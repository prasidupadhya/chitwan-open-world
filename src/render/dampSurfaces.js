// Rain on everything: wet things are darker and smoother, most of all where they face the sky. One value for the whole world.
// Roads, ground, water and windows know the rain better by themselves and stay out of it with dry().
import * as THREE from "three";
import { extraU } from "../world/streetLamps.js";

export const dampU = { uDamp: { value: 0 } };
Object.assign(extraU, dampU);

const C = THREE.ShaderChunk;
const DAMP = (smooth) => `
#ifndef OWN_WET
if(uDamp>.01){ float dUp=(vec4(normal,0.)*viewMatrix).y, dK=uDamp*mix(.3,1.,smoothstep(-.1,.75,dUp)); diffuseColor.rgb*=1.-.36*dK; ${smooth} }
#endif
`;
C.lights_pars_begin += "\nuniform float uDamp;";
C.lights_physical_fragment =
  DAMP("roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.34),dK*.85);") + C.lights_physical_fragment;
C.lights_lambert_fragment = DAMP("") + C.lights_lambert_fragment;
C.lights_phong_fragment = DAMP("") + C.lights_phong_fragment;

export const dry = (material) => {
  (material.defines ||= {}).OWN_WET = "";
  return material;
};
