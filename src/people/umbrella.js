// The umbrella that people carry in the rain, in the right hand (posePerson: brolly).

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

let shape;
const cloth = [0x23262c, 0x23262c, 0x2c3f66, 0x8c2a33, 0x2f6b4f, 0xb5803a].map(
  (color) => new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }),
);

const tinted = (g, k) => {
  g = g.toNonIndexed();
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(k), 3));
  return g;
};

export function umbrella(n) {
  if (!shape) {
    const top = tinted(new THREE.SphereGeometry(0.78, 8, 3, 0, Math.PI * 2, 0, 0.74).translate(0, 0.12, 0), 1),
      stick = tinted(new THREE.CylinderGeometry(0.008, 0.008, 0.96, 5).translate(0, 0.42, 0), 0.25),
      grip = tinted(new THREE.CylinderGeometry(0.016, 0.016, 0.13, 6), 0.12);
    top.computeVertexNormals(); // eight flat panels between the ribs
    shape = mergeGeometries([top, stick, grip]);
  }
  const m = new THREE.Mesh(shape, cloth[n % cloth.length]);
  m.position.set(-0.17, 1.2, 0.3);
  m.rotation.set(-0.16, 0, -0.1); // leans back over the head
  m.castShadow = true;
  return m;
}
