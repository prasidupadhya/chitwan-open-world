// People stand on the floors that the models draw, not on tables, bottles or leaves.
import * as THREE from "three";
import { expect, test } from "vitest";
import { DrawnFloors } from "../../src/world/drawnFloors.js";

const box = (w, h, d, x, y, z, material = new THREE.MeshBasicMaterial()) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
};

test("floors, steps and broad plinths carry you; small, high and see-through things do not", () => {
  const floors = new DrawnFloors(() => 10),
    place = new THREE.Group();
  place.position.set(100, 10, -40);
  place.add(
    box(8, 0.2, 8, 0, 0.1, 0), // paving
    box(2, 0.2, 2, 2, 0.3, 2), // a step on it
    box(4, 1, 4, 20, 0.5, 0), // plinth
    box(0.6, 0.9, 0.6, 30, 0.45, 0), // small table
    box(0.1, 0.3, 0.1, -20, 0.15, 0), // bottle
    box(6, 0.1, 6, 40, 3, 0), // roof
    box(6, 0.1, 6, 60, 0.2, 0, new THREE.MeshBasicMaterial({ transparent: true })),
  );
  floors.add(place);
  const at = (x, z) => floors.at(100 + x, z - 40);
  expect(at(-2, -2)).toBeCloseTo(10.2);
  expect(at(2, 2)).toBeCloseTo(10.4);
  expect(at(20, 0)).toBeCloseTo(11);
  for (const x of [30, -20, 40, 60, 10]) expect(at(x, 0), `${x}`).toBeLessThan(-1e6);
});
