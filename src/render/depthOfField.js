// The lens is focused on you or your vehicle: what is far behind gets soft. Medium does it in its last step, High in a pass of its own.
import * as THREE from "three";

// x: metres to what is sharp, y: strength, z: radius of the softest spot as a share of the height of the picture
export const dofU = { uDof: { value: new THREE.Vector3(8, 0, 0.006) } };

/** How far out of focus something is, 0 to 1. The same sum as in the shader. */
export const softness = (metres, focus) =>
  metres > 5e4
    ? 0
    : Math.max(
        Math.min(Math.max((metres - focus * 1.35) / (metres + focus * 1.5), 0), 1),
        Math.min(Math.max((focus * 0.4 - metres) / (focus * 0.4), 0), 1) * 0.7,
      );

export const DOF = `uniform vec3 uDof;
float softness(float z){ return z>5e4?0.:uDof.y*max(clamp((z-uDof.x*1.35)/(z+uDof.x*1.5),0.,1.),clamp((uDof.x*.4-z)/(uDof.x*.4),0.,1.)*.7); }`;
