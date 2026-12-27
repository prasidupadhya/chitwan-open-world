// Flocks of birds.

import * as THREE from "three";
import { R } from "./wildlife.js";
import { clock, night } from "../render/sharedUniforms.js";
import { TAU, hyp, lerp } from "../world/world.js";

export class Birds {
  // egrets on the wing, one draw call; wings beat on the graphics card
  constructor(scene) {
    const n = (this.n = 26),
      g = new THREE.InstancedBufferGeometry(),
      p = [],
      u = [];
    const tri = (...v) => {
      for (const [x, y, z, w] of v) {
        p.push(x, y, z);
        u.push(w);
      }
    };
    tri([0, 0, 0.28, 0], [0.05, 0, -0.2, 0], [-0.05, 0, -0.2, 0]);
    tri([0, 0.02, 0.1, 0], [0.5, 0, -0.02, 1], [0, 0, -0.14, 0]);
    tri([0.5, 0, -0.02, 1], [0.42, 0, -0.16, 0.85], [0, 0, -0.14, 0]);
    tri([0, 0.02, 0.1, 0], [0, 0, -0.14, 0], [-0.5, 0, -0.02, 1]);
    tri([-0.5, 0, -0.02, 1], [0, 0, -0.14, 0], [-0.42, 0, -0.16, 0.85]);
    tri([0, 0, -0.18, 0], [0.06, 0, -0.4, 0], [-0.06, 0, -0.4, 0]);
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("wing", new THREE.Float32BufferAttribute(u, 1));
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute("iA", this.a);
    g.instanceCount = n;
    this.m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { t: clock, uN: night },
        vertexShader:
          "attribute vec4 iA; attribute float wing; uniform float t; void main(){ float c=cos(iA.w),s=sin(iA.w),f=sin(t*7.+iA.x*3.); vec3 p=position; p.y+=wing*f*.34; p.x*=1.-wing*abs(f)*.15; p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)*1.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(p+iA.xyz,1.); }",
        fragmentShader:
          "uniform float uN; void main(){ gl_FragColor=vec4(vec3(.93,.94,.92)*mix(1.,.1,uN),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      }),
    );
    this.m.frustumCulled = false;
    scene.add(this.m);
    this.f = null;
  }
  step(dt, p, w, h) {
    const F = this.f;
    if (!F || hyp(F.x - p.x, F.z - p.z) > 320) {
      const a = R() * TAU;
      this.f = {
        x: p.x + Math.cos(a) * 240,
        z: p.z + Math.sin(a) * 240,
        yaw: a + Math.PI + (R() - 0.5) * 1.1,
        y: w.ground(p.x, p.z) + 22 + R() * 34,
        t: 0,
      };
      return;
    }
    const nightT = h > 18.6 || h < 5.6;
    this.m.visible = !nightT;
    if (nightT) return;
    F.t += dt;
    F.yaw += Math.sin(F.t * 0.21) * 0.05 * dt;
    F.x += Math.sin(F.yaw) * 9.5 * dt;
    F.z += Math.cos(F.yaw) * 9.5 * dt;
    const gy = Math.max(F.y, w.ground(F.x, F.z) + 16);
    F.y = lerp(F.y, gy, dt);
    this.m.position.set(F.x, F.y, F.z);
    const A = this.a.array,
      S = Math.sin(F.yaw),
      C = Math.cos(F.yaw);
    for (let i = 0; i < this.n; i++) {
      const s = i % 2 ? 1 : -1,
        r = (i + 1) >> 1,
        lx = s * r * 1.35 + Math.sin(F.t * 0.7 + i) * 0.4,
        lz = -r * 1.15 + Math.cos(F.t * 0.5 + i * 2) * 0.5;
      A[i * 4] = lx * C + lz * S;
      A[i * 4 + 1] = Math.sin(F.t * 0.9 + i * 1.7) * 0.5;
      A[i * 4 + 2] = -lx * S + lz * C;
      A[i * 4 + 3] = F.yaw;
    }
    this.a.needsUpdate = true;
  }
}
