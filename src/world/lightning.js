// The bolt itself: a jagged line with a few branches, some kilometres away, for a fifth of a second. The flash on the clouds and on the ground is in sky.js.
import * as THREE from "three";

const PARTS = 90;

export class Lightning {
  constructor(scene) {
    const g = (this.g = new THREE.BufferGeometry());
    this.a = new THREE.BufferAttribute(new Float32Array(PARTS * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", this.a);
    const index = new Uint16Array(PARTS * 6);
    for (let i = 0; i < PARTS; i++)
      index.set(
        [0, 1, 2, 2, 1, 3].map((k) => k + i * 4),
        i * 6,
      );
    g.setIndex(new THREE.BufferAttribute(index, 1));
    this.m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        color: 0xdfe8ff,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    this.m.material.color.multiplyScalar(6);
    this.m.frustumCulled = false;
    this.m.visible = false;
    this.m.renderOrder = -4;
    scene.add(this.m);
    this.n = 0;
  }

  line(x, y, z, size, side, up, branches) {
    // side: which way is "across" for the eye
    while (y > up && this.n < PARTS) {
      const drop = size * (0.5 + Math.random()),
        sway = (Math.random() - 0.5) * drop * 1.5,
        X = x + side.x * sway,
        Z = z + side.z * sway,
        w = size * 0.045,
        i = this.n++ * 4;
      this.a.setXYZ(i, x - side.x * w, y, z - side.z * w);
      this.a.setXYZ(i + 1, x + side.x * w, y, z + side.z * w);
      this.a.setXYZ(i + 2, X - side.x * w, y - drop, Z - side.z * w);
      this.a.setXYZ(i + 3, X + side.x * w, y - drop, Z + side.z * w);
      if (branches && Math.random() < 0.16)
        this.line(x, y, z, size * 0.55, side, y - size * (3 + Math.random() * 4), 0);
      x = X;
      y -= drop;
      z = Z;
    }
  }

  strike(eye, distance) {
    const a = Math.random() * Math.PI * 2,
      side = { x: Math.cos(a), z: -Math.sin(a) };
    this.n = 0;
    this.line(Math.sin(a) * distance, 1500, Math.cos(a) * distance, 90, side, 0, 1);
    this.m.position.set(eye.x, eye.y - 60, eye.z);
    this.m.updateMatrixWorld();
    this.g.setDrawRange(0, this.n * 6);
    this.a.needsUpdate = true;
  }

  step(bolt) {
    this.m.visible = bolt > 0.02;
    this.m.material.opacity = bolt;
  }

  dispose() {
    this.m.removeFromParent();
    this.g.dispose();
    this.m.material.dispose();
  }
}
