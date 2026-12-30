// Tyre marks on the road and soft shadows under vehicles.

import * as THREE from "three";
import { clamp, hyp } from "../world/world.js";

export class Skids {
  // one mesh, reused in a ring: 1400 pieces of rubber on the road and tyre tracks in the earth
  constructor(scene) {
    const n = (this.n = 1400),
      g = new THREE.BufferGeometry();
    this.p = new Float32Array(n * 12);
    this.c = new Uint8Array(n * 16);
    const ix = new Uint16Array(n * 6);
    for (let i = 0; i < n; i++)
      ix.set(
        [0, 1, 2, 2, 1, 3].map((v) => v + i * 4),
        i * 6,
      );
    g.setAttribute("position", (this.pa = new THREE.BufferAttribute(this.p, 3)));
    g.setAttribute("color", (this.ca = new THREE.BufferAttribute(this.c, 4, true)));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    this.m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -14,
        side: THREE.DoubleSide,
      }),
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 3;
    scene.add(this.m);
    this.i = 0;
    this.o = new THREE.Vector3();
  }
  add(w, x, y, z, dx, dz, k, soil) {
    const l = w.mark;
    if (l && hyp(l[0] - x, l[2] - z) < 0.22) return;
    w.mark = [x, y, z];
    if (!l || hyp(l[0] - x, l[2] - z) > 1.9) return;
    if (hyp(this.o.x - x, this.o.z - z) > 400) {
      this.o.set(Math.round(x), 0, Math.round(z));
      this.m.position.copy(this.o);
      this.p.fill(0);
      this.ca.needsUpdate = true;
    }
    const i = (this.i = (this.i + 1) % this.n),
      L = hyp(x - l[0], z - l[2]) || 1,
      nx = (-(z - l[2]) / L) * 0.09,
      nz = ((x - l[0]) / L) * 0.09,
      q = [
        [l[0] - nx, l[1], l[2] - nz],
        [l[0] + nx, l[1], l[2] + nz],
        [x - nx, y, z - nz],
        [x + nx, y, z + nz],
      ];
    q.forEach((v, j) => {
      this.p[i * 12 + j * 3] = v[0] - this.o.x;
      this.p[i * 12 + j * 3 + 1] = v[1] + 0.045;
      this.p[i * 12 + j * 3 + 2] = v[2] - this.o.z;
      const c = soil ? [20, 14, 9] : [14, 14, 15];
      this.c.set([...c, clamp(k * 190, 30, 170)], i * 16 + j * 4);
    });
    this.pa.clearUpdateRanges();
    this.pa.addUpdateRange(i * 12, 12);
    this.pa.needsUpdate = true;
    this.ca.clearUpdateRanges();
    this.ca.addUpdateRange(i * 16, 16);
    this.ca.needsUpdate = true;
  }
}

export class Blobs {
  // the dark contact shade under feet, tyres and bodies: it stays when there is no sun, so nothing floats
  constructor(scene, count) {
    const n = (this.n = count),
      g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      m = (this.m = new THREE.InstancedMesh(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          fog: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -10,
          vertexShader:
            "varying vec2 p; varying float a; void main(){ p=uv*2.-1.; a=instanceColor.r; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }",
          fragmentShader:
            "varying vec2 p; varying float a; void main(){ float d=1.-smoothstep(.0,1.,length(p)); gl_FragColor=vec4(0.,0.,0.,a*d*(.55+.45*d)); }",
        }),
        n,
      ));
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    m.frustumCulled = false;
    m.renderOrder = 2;
    scene.add(m);
    this.M = new THREE.Matrix4();
    this.Q = new THREE.Quaternion();
    this.V = new THREE.Vector3();
    this.S = new THREE.Vector3();
    this.E = new THREE.Euler();
  }
  dispose() {
    this.m.removeFromParent();
    this.m.geometry.dispose();
    this.m.material.dispose();
    this.m.dispose();
  }
  put(x, y, z, w, l, yaw, a, pitch = 0) {
    if (this.i >= this.n) return;
    this.M.compose(
      this.V.set(x, y + 0.035, z),
      this.Q.setFromEuler(this.E.set(pitch, yaw, 0, "YXZ")),
      this.S.set(w, 1, l),
    );
    this.m.setMatrixAt(this.i, this.M);
    this.m.instanceColor.array[this.i * 3] = a;
    this.i++;
  }
  step(g) {
    this.i = 0;
    const p = g.p,
      w = g.w;
    if (!g.places.room) {
      const foot = (o, m) => {
        if (!m?.visible) return;
        const y = w.surface(o.x, o.z, o.y + 0.5);
        if (o.y - y > 0.7) return;
        const B = m.userData.B,
          k = 1 - (o.y - y);
        if (B?.tL && g.dist(o) < 22)
          for (const t of [B.tL, B.tR]) {
            const e = t.matrixWorld.elements,
              h = clamp(1 - (e[13] - y - 0.08) * 3.2, 0, 1);
            this.put(
              e[12] + Math.sin(o.yaw || 0) * 0.06,
              y,
              e[14] + Math.cos(o.yaw || 0) * 0.06,
              0.24,
              0.42,
              o.yaw || 0,
              0.72 * h * k,
            );
          }
        this.put(o.x, y, o.z, 0.85, 0.85, 0, 0.34 * k);
      };
      if (p.mode === "foot" && !p.mount) foot(p, p.mesh);
      for (const v of g.vehicles) {
        if (v.s.boat || !v.m.visible) continue;
        const d = g.dist(v);
        if (d > 75) continue;
        const pt = -(v.pitch || 0) * 1,
          s = Math.sin(v.yaw),
          c = Math.cos(v.yaw);
        const sy = Math.max(v.y, w.surface(v.x, v.z, v.y + 0.5));
        if (v.s.two) {
          this.put(v.x, sy, v.z, 0.75, v.s.L * 1.12, v.yaw, 0.55, pt);
          if (d < 26)
            for (const q of [0.32, -0.32])
              this.put(v.x + s * v.s.L * q, sy, v.z + c * v.s.L * q, 0.24, 0.5, v.yaw, 0.84, pt);
        } else this.put(v.x, sy, v.z, v.s.W * 1.32, v.s.L * 1.16, v.yaw, 0.9, pt);
      }
      for (const o of g.peds) if (!o.dead && g.dist(o) < 45) foot(o, o.m);
      for (const o of g.cops) if (!o.dead && g.dist(o) < 45) foot(o, o.m);
      for (const a of g.animals) {
        // under the belly, and it fades as an animal leaves the ground
        if (!a.m?.visible || a.fly || g.dist(a) > 60) continue;
        const y = w.surface(a.x, a.z, a.y + 0.5),
          h = 1 - (a.y - y) * 1.2;
        if (h > 0.05 && w.waterLevel(a.x, a.z) < y)
          this.put(a.x, y, a.z, a.s.r * 2.1, a.s.len * 1.9 + a.s.r, a.yaw || 0, 0.62 * Math.min(1, h));
      }
    }
    this.m.count = this.i;
    this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true;
  }
}
