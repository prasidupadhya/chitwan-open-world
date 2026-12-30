// Street lighting for almost nothing: every lamp is painted into one 512 x 512 picture of the light on the ground, and every lit surface reads that picture once.
import * as THREE from "three";
export const extraU = {}; // more light shared by every surface (campfires.js)
export const lampU = {
  uLamp: { value: null },
  uLampP: { value: new THREE.Vector4(1e9, 1e9, 768, 0) },
  uLampS: { value: 0 },
};
const C = THREE.ShaderChunk;
C.lights_pars_begin += "\nuniform sampler2D uLamp; uniform vec4 uLampP; uniform float uLampS;";
C.lights_fragment_end += `
if(uLampS>.002){ vec3 lwp=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz; vec2 lu=(lwp.xz-uLampP.xy)/uLampP.z; float le=max(abs(lu.x),abs(lu.y)); float ny=(vec4(normal,0.)*viewMatrix).y; if(le<.5){ vec3 lc=texture2D(uLamp,lu+.5).rgb; float lh=lwp.y-uLampP.w; reflectedLight.indirectDiffuse+=diffuseColor.rgb*lc*(.52+.48*lc)*uLampS*smoothstep(.5,.42,le)*(1.-smoothstep(5.,12.,lh))*(.72+.28*ny+.14*(1.-abs(ny))); } reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.07,.085,.12)*uLampS*(1.-abs(ny))*(1.-smoothstep(2.5,5.,lwp.y-uLampP.w)); }`; // street lamps plus gentle night fill so upright figures read cleanly between poles
// every material gets the shared uniforms, whatever else its own patch does
const P = THREE.Material.prototype,
  own = P.onBeforeCompile;
Object.defineProperty(P, "onBeforeCompile", {
  configurable: true,
  get() {
    const u = this._obc || own;
    if (this._obw?.u !== u) {
      const m = this,
        f = function (s, r) {
          if (s.uniforms.directionalLights) Object.assign(s.uniforms, lampU, extraU);
          u.call(m, s, r);
        };
      f.u = u;
      f.toString = () => u.toString();
      this._obw = f;
    }
    return this._obw;
  },
  set(f) {
    this._obc = f;
  },
});
export class LampMap {
  constructor() {
    const n = (this.n = 512),
      c = (this.c = document.createElement("canvas"));
    c.width = c.height = n;
    this.g = c.getContext("2d", { alpha: false });
    const t = (this.t = new THREE.CanvasTexture(c));
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.flipY = false;
    lampU.uLamp.value = t;
    const spr = (a, b, d) => {
      const s = document.createElement("canvas");
      s.width = s.height = 64;
      const g = s.getContext("2d"),
        q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, a);
      q.addColorStop(0.34, b);
      q.addColorStop(0.68, d);
      q.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
      return s;
    };
    this.road = spr("rgba(255,226,176,.95)", "rgba(255,216,160,.62)", "rgba(255,205,145,.2)");
    this.led = spr("rgba(226,238,255,.9)", "rgba(214,230,255,.56)", "rgba(200,220,255,.18)");
    this.shop = spr("rgba(255,205,130,.8)", "rgba(255,190,110,.42)", "rgba(255,180,95,.12)");
  }
  draw(x, z, view) {
    const { g, n } = this,
      S = 768,
      k = n / S;
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#000";
    g.fillRect(0, 0, n, n);
    g.globalCompositeOperation = "lighter";
    const put = (s, X, Z, r) => {
      const a = (X - x + S / 2) * k,
        b = (Z - z + S / 2) * k,
        q = r * k;
      if (a > -q && b > -q && a < n + q && b < n + q) g.drawImage(s, a - q, b - q, q * 2, q * 2);
    };
    for (const l of view.lamps) put(l.k ? this.led : this.road, l.lx ?? l.x, l.lz ?? l.z, l.k ? 22 : 27);
    for (const T of view.w.tiles.values())
      for (const L of T.chunks.values()) {
        if (Math.abs(L[0].cx - x) > 640 || Math.abs(L[0].cz - z) > 640) continue;
        for (const b of L) {
          if (!b.shop && !b.home && b.i % 4) continue;
          const i = b.front * 2,
            j = (i + 2) % b.p.length,
            ax = b.p[i],
            az = b.p[i + 1],
            bx = b.p[j],
            bz = b.p[j + 1],
            l = Math.hypot(bx - ax, bz - az) || 1;
          put(
            this.shop,
            (ax + bx) / 2 - ((bz - az) / l) * 2.2,
            (az + bz) / 2 + ((bx - ax) / l) * 2.2,
            b.shop || b.home ? 8 : 5,
          );
        }
      }
    this.t.needsUpdate = true;
    lampU.uLampP.value.set(x, z, S, lampU.uLampP.value.w);
  }
}
const WHITE = [1, 0.93, 0.78],
  RED = [0.8, 0.05, 0.03];
export class Beams {
  // headlights and tail lights of traffic: two draw calls for all of it
  constructor(scene, cones) {
    const N = (this.N = 16),
      tx = (() => {
        const c = document.createElement("canvas");
        c.width = 64;
        c.height = 128;
        const g = c.getContext("2d"),
          d = g.createImageData(64, 128);
        for (let y = 0; y < 128; y++)
          for (let x = 0; x < 64; x++) {
            const v = 1 - y / 128,
              w = 0.16 + v * 0.42,
              q = Math.max(0, 1 - Math.abs(x / 63 - 0.5) / w),
              a = q * q * (3 - 2 * q) * Math.min(1, v * 9) * (1 - v) ** 1.4;
            d.data.set([255, 240, 208, a * 255], (y * 64 + x) * 4);
          }
        g.putImageData(d, 0, 0);
        return new THREE.CanvasTexture(c);
      })();
    const g = new THREE.PlaneGeometry(7.5, 19).rotateX(-Math.PI / 2);
    g.rotateY(Math.PI);
    g.translate(0, 0, 9.6);
    this.m = new THREE.InstancedMesh(
      g,
      new THREE.MeshBasicMaterial({
        map: tx,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        polygonOffsetUnits: -18,
      }),
      N,
    );
    this.m.frustumCulled = false;
    this.m.count = 0;
    this.m.renderOrder = 4;
    this.p = new Float32Array(N * 4 * 3);
    this.c = new Float32Array(N * 4 * 3);
    const h = new THREE.BufferGeometry();
    h.setAttribute("position", (this.pa = new THREE.BufferAttribute(this.p, 3)));
    h.setAttribute("color", (this.ca = new THREE.BufferAttribute(this.c, 3)));
    this.s = new THREE.Points(h, haloMat(0.95, true));
    this.s.frustumCulled = false;
    this.s.renderOrder = 5;
    // the beam itself, where drops and haze catch it: hollow cones that only add light
    this.air = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(2.5, 0.09, 15, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 7.5),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: { uDense: { value: 0 }, uClk: { value: 0 } },
        vertexShader: `varying float vL,vF; varying vec3 vN,vE,vW; void main(){ vL=position.z/15.; vF=instanceColor.r; mat4 m=viewMatrix*modelMatrix*instanceMatrix; vec4 p=m*vec4(position,1.); vE=p.xyz; vN=mat3(m)*normal; vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*p; }`,
        fragmentShader: `uniform float uDense,uClk; varying float vL,vF; varying vec3 vN,vE,vW;
void main(){ float edge=abs(dot(normalize(vN),normalize(vE))),near=smoothstep(1.5,8.,-vE.z),drift=.82+.18*sin(vW.x*1.7+vW.y*3.1+uClk*1.3)*sin(vW.z*1.3-uClk*.9); float a=vF*uDense*pow(1.-vL,2.1)*smoothstep(0.,.03,vL)*edge*edge*near*drift; if(a<.0008) discard; gl_FragColor=vec4(vec3(1.,.87,.64)*a,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
      }),
      cones * 2,
    );
    this.air.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cones * 6), 3);
    this.air.frustumCulled = false;
    this.air.renderOrder = 5;
    scene.add(this.m, this.s, this.air);
    this.M = new THREE.Matrix4();
    this.E = new THREE.Euler(0, 0, 0, "YXZ");
    this.Q = new THREE.Quaternion();
    this.V1 = new THREE.Vector3();
    this.V2 = new THREE.Vector3();
  }
  step(list, me, on, x, z, g) {
    const v = on > 0.15,
      { gfx } = g.view;
    this.m.visible = this.s.visible = this.air.visible = v;
    if (!v) return;
    let n = 0,
      k = 0,
      a = 0;
    const cones = this.air.instanceMatrix.count;
    const S = this.s;
    S.position.set(Math.round(x), 0, Math.round(z));
    for (const o of list) {
      if (n >= this.N) break;
      if ((!o.drv && o !== me) || o.dead || o.s.boat) continue;
      const s = Math.sin(o.yaw),
        c = Math.cos(o.yaw),
        L = o.s.L / 2,
        W = o.s.two || o.s.L < 3 ? 0.02 : o.s.W * 0.36,
        y = o.y + (o.s.L > 6 ? 1.1 : 0.85);
      this.M.compose(
        this.V1.set(o.x + s * L * 0.9, o.y + 0.1, o.z + c * L * 0.9),
        this.Q.setFromEuler(this.E.set(o.pitch || 0, o.yaw, 0)),
        this.V2.set(o.s.two ? 0.6 : 1, 1, 1),
      );
      this.m.setMatrixAt(n++, this.M);
      const lamp = g.flicker(o);
      for (let i = o.s.two || o.s.L < 3 ? 1 : 0; i < 2 && a < cones; i++) {
        const side = o.s.two || o.s.L < 3 ? 0 : i ? W : -W;
        this.M.compose(
          this.V1.set(o.x + s * L + c * side, y - 0.08, o.z + c * L - s * side),
          this.Q.setFromEuler(this.E.set((o.pitch || 0) + 0.035, o.yaw, 0)),
          this.V2.set(1, 1, o.s.two ? 0.75 : 1),
        );
        this.air.setMatrixAt(a, this.M);
        this.air.instanceColor.array[a++ * 3] = lamp;
      }
      for (let i = 0; i < 4; i++) {
        const f = i < 2 ? 1 : -1,
          q = i & 1 ? -W : W;
        this.pa.setXYZ(k, o.x + s * L * f + c * q - S.position.x, y, o.z + c * L * f - s * q - S.position.z);
        const [red, green, blue] = f > 0 ? WHITE : RED,
          l = f > 0 ? lamp : 1;
        this.ca.setXYZ(k++, red * l, green * l, blue * l);
      }
    }
    this.m.count = n;
    this.m.instanceMatrix.needsUpdate = true;
    S.geometry.setDrawRange(0, k);
    this.pa.needsUpdate = this.ca.needsUpdate = true;
    this.m.material.opacity = 0.55 * on;
    S.material.opacity = on;
    this.air.count = a;
    this.air.instanceMatrix.needsUpdate = this.air.instanceColor.needsUpdate = true;
    this.air.material.uniforms.uDense.value = on * (0.05 + 0.1 * gfx.wetness + 0.3 * gfx.rain);
    this.air.material.uniforms.uClk.value = g.t % 1000;
  }
  dispose() {
    this.m.material.map.dispose();
    this.m.dispose();
    this.air.dispose();
    for (const o of [this.m, this.s, this.air]) {
      o.removeFromParent();
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}
let ht;
export const haloMat = (size, colours) =>
  new THREE.PointsMaterial({
    size,
    sizeAttenuation: true,
    map: (ht ||= (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d"),
        q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, "rgba(255,255,255,1)");
      q.addColorStop(0.16, "rgba(255,255,255,.7)");
      q.addColorStop(0.45, "rgba(255,255,255,.14)");
      q.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = q;
      g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })()),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexColors: !!colours,
  });
