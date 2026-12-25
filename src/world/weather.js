// Winter showers: a few hours of rain now and then, thunder, streets that shine afterwards and dry from the crown outwards.
import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { wetU } from "../render/filmLook.js";
import { clamp, lerp } from "./world.js";

const R = Math.random;
export class Weather {
  constructor(g, mode) {
    this.g = g;
    this.rain = 0;
    this.wet = 0.5;
    this.cloud = 0.2;
    this.mode = mode || "auto";
    this.next = 26 + R() * 20;
    this.left = 0;
    this.bolt = 9;
    this.flash = 0; // it rained a little during the night: damp streets and a few puddles at the start
    const n = 2600,
      p = new Float32Array(n * 6),
      k = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = R(),
        y = R(),
        z = R();
      p.set([x, y, z, x, y, z], i * 6);
      k[i * 2 + 1] = 1;
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute("position", new THREE.BufferAttribute(p, 3));
    G.setAttribute("k", new THREE.BufferAttribute(k, 1));
    this.u = {
      t: { value: 0 },
      c: { value: new THREE.Vector3() },
      a: { value: 0 },
      w: { value: new THREE.Vector3(-1.4, -9, 0.6) },
      col: { value: new THREE.Color() },
    };
    const m = (this.m = new THREE.LineSegments(
      G,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
        uniforms: this.u,
        vertexShader:
          "attribute float k; uniform float t; uniform vec3 c,w; varying float v; void main(){ vec3 B=vec3(22.,14.,22.); vec3 q=mod(position*B+w*t-c,B)-B*.5; q+=c-w*k*.06; vec4 m=viewMatrix*vec4(q,1.); v=(1.-k*.7)*smoothstep(13.,5.,-m.z)*smoothstep(.4,1.4,-m.z); gl_Position=projectionMatrix*m; }",
        fragmentShader:
          "uniform float a; uniform vec3 col; varying float v; void main(){ gl_FragColor=vec4(col,a*v);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      }),
    ));
    m.frustumCulled = false;
    m.renderOrder = 6;
    m.visible = false;
    g.view.scene.add(m);
  }
  set(mode) {
    this.mode = mode;
    if (mode === "rain") this.left = 99;
    else if (mode === "wet") {
      this.left = 0;
      this.wet = 0.86;
    } else if (mode === "dry") this.left = 0;
    else {
      this.left = Math.min(this.left, 1.5);
      this.next = 12 + R() * 20;
    }
  }
  step(dt) {
    const g = this.g,
      h = dt / (g.day || 120),
      v = g.view,
      M = this.mode;
    if (M === "auto") {
      if (this.left > 0) this.left -= h;
      else if ((this.next -= h) < 0) {
        this.left = 1 + R() * 1.6;
        this.next = 22 + R() * 26;
      }
    } else if (M === "rain") this.left = 1;
    else this.left = 0;
    const on = this.left > 0 ? 1 : 0,
      coming = M === "auto" && this.next < 1.2 ? 1 - this.next / 1.2 : 0;
    this.cloud = lerp(this.cloud, Math.max(on, coming, M === "dry" ? 0 : this.wet * 0.28), 1 - Math.exp(-dt * 0.09));
    this.rain = clamp(this.rain + (on && this.cloud > 0.7 ? dt : -dt) * 0.05, 0, 1);
    this.wet =
      M === "wet"
        ? 0.86
        : M === "dry"
          ? Math.max(0, this.wet - dt * 0.2)
          : clamp(
              this.wet +
                (this.rain > 0.1 ? h * 2.4 * this.rain : (-h / 8.5) * (0.35 + Math.max(0, v.sunDir?.y || 0) * 2)),
              0,
              1,
            );
    if (!v.wetHold) {
      wetU.uWet.value = this.wet;
      wetU.uRain.value = this.rain;
    }
    v.overcast = this.cloud;
    const r = v.indoor ? 0 : this.rain;
    this.m.visible = r > 0.02;
    if (r > 0.02) {
      this.u.t.value += dt;
      this.u.c.value.copy(v.cam.position);
      this.u.a.value = r * 0.62;
      this.u.col.value.copy(v.skyU.hor.value).multiplyScalar(1.5);
    }
    if (this.rain > 0.6 && (this.bolt -= dt) < 0) {
      this.bolt = 14 + R() * 30;
      this.flash = 0.22;
      const d = 1 + R() * 3;
      setTimeout(
        () =>
          audio.shot(R() < 0.5 ? "thunder0" : "thunder1", 0.8 / d, 0.9 + R() * 0.15, R() - 0.5, 0.3, 900 + 1500 / d),
        d * 900,
      );
    }
    this.flash = Math.max(0, this.flash - dt);
    v.bolt = this.flash > 0 ? this.flash / 0.22 : 0;
  }
}
