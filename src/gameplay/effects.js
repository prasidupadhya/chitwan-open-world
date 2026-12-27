// Sparks, smoke, lights and the sounds of the place.

import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { NOISE } from "../render/filmLook.js";
import { night } from "../render/sharedUniforms.js";
import { SPEC } from "../vehicles/physics.js";
import { clamp, lerp } from "../world/world.js";

const R = Math.random;

export const Effects = {
  // ---------- helpers ----------
  makeFx() {
    const n = 500,
      g = new THREE.BufferGeometry();
    this.fxN = 0;
    this.fxA = { p: new Float32Array(n * 3).fill(-999), c: new Float32Array(n * 4), s: new Float32Array(n) };
    g.setAttribute("position", new THREE.BufferAttribute(this.fxA.p, 3));
    g.setAttribute("col", new THREE.BufferAttribute(this.fxA.c, 4));
    g.setAttribute("sz", new THREE.BufferAttribute(this.fxA.s, 1));
    this.fxM = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          "attribute vec4 col; attribute float sz; varying vec4 c; varying vec3 q; void main(){c=vec4(col.rgb,abs(col.a));vec4 m=modelViewMatrix*vec4(position,1.);float s=float(gl_VertexID);q=vec3(col.a<0.?1.:0.,fract(s*.618)*40.,sz);c.a*=mix(1.,smoothstep(.5,2.6,-m.z),q.x);gl_PointSize=sz*620./max(.5,-m.z);gl_Position=projectionMatrix*m;}",
        fragmentShader: `varying vec4 c; varying vec3 q; ${NOISE}\nvoid main(){vec2 p=gl_PointCoord-.5;float d=length(p);if(d>.5)discard;float a=smoothstep(.5,.15,d);vec3 k=c.rgb;if(q.x>.5){float n=wn(p*5.+q.y)*.55+wn(p*11.-q.y)*.3+wn(p*23.+q.y)*.15;a=smoothstep(.5,.0,d)*smoothstep(.3,.78,n+.22*(1.-d*2.));k*=.82+.36*smoothstep(.3,-.3,p.y)*n*1.6;}if(c.a*a<.004)discard;gl_FragColor=vec4(k,c.a*a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
      }),
    );
    this.fxM.frustumCulled = false;
    this.scene.add(this.fxM);
    this.fx = Array(n);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    this.tracer = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xffe7a0, transparent: true }));
    this.tracer.frustumCulled = false;
    this.scene.add(this.tracer);
  },

  puff(x, y, z, col, n = 6, o = {}) {
    for (let i = 0; i < n; i++) {
      const k = (this.fxN = (this.fxN + 1) % 500),
        s = o.v ?? 2;
      this.fx[k] = {
        x,
        y,
        z,
        vx: (R() - 0.5) * s,
        vy: R() * s * (o.up ?? 0.6),
        vz: (R() - 0.5) * s,
        l: 0,
        L: (o.L ?? 0.7) * (0.6 + R() * 0.7),
        s: (o.s ?? 0.3) * (0.7 + R() * 0.6),
        g: o.g ?? 2,
        gr: o.gr ?? 1,
        c: col,
        a: o.a ?? 0.7,
        w: o.soft ?? ((o.gr ?? 1) > 2 && col[0] < 0.9),
      };
    }
  },

  stepFx(dt) {
    const { p, c, s } = this.fxA,
      V = this.view,
      hz = V.skyU.hor.value,
      sl = V.sun.color,
      si = Math.min(3.4, V.sun.intensity) * 0.17,
      LT = [hz.r * 0.62 + sl.r * si, hz.g * 0.62 + sl.g * si, hz.b * 0.62 + sl.b * si];
    for (let i = 0; i < 500; i++) {
      const f = this.fx[i];
      if (!f) continue;
      f.l += dt;
      if (f.l > f.L) {
        this.fx[i] = null;
        p[i * 3 + 1] = -999;
        continue;
      }
      f.vy -= f.g * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      const k = f.l / f.L;
      p[i * 3] = f.x;
      p[i * 3 + 1] = f.y;
      p[i * 3 + 2] = f.z;
      const w = f.w;
      c[i * 4] = f.c[0] * (w ? LT[0] : 1);
      c[i * 4 + 1] = f.c[1] * (w ? LT[1] : 1);
      c[i * 4 + 2] = f.c[2] * (w ? LT[2] : 1);
      c[i * 4 + 3] = w ? -f.a * (1 - k) * Math.min(1, k * 7) : f.a * (1 - k);
      /* dust, smoke and spray are lit by the sky; sparks shine by themselves */ s[i] = f.s * (1 + k * f.gr);
    }
    for (const k of ["position", "col", "sz"]) this.fxM.geometry.attributes[k].needsUpdate = true;
    this.tracer.material.opacity = Math.max(0, this.tracer.material.opacity - dt * 9);
  },

  lights() {
    // your own headlight or torch is a real light; everything else comes from the light map
    const p = this.p,
      n = night.value,
      v = p.veh,
      H = this.head,
      S = Math.sin(p.yaw),
      C = Math.cos(p.yaw),
      foot = !v && this.torch && p.mode === "foot";
    H.intensity = n > 0.2 && !this.places.room ? (v ? 150 * n : foot ? 34 * n : 0) : 0;
    if (H.intensity) {
      const L = v ? v.s.L * 0.45 : 0.35;
      H.angle = v ? 0.5 : 0.42;
      H.distance = v ? 85 : 34;
      H.position.set(p.x + S * L, p.y + (v ? 1 : p.mount ? p.mount.s.seat + 0.8 : 1.35), p.z + C * L);
      H.target.position.set(p.x + S * 20, p.y - (v ? 0.6 : 1.6), p.z + C * 20);
      H.target.updateMatrixWorld();
    }
    if (this.tick % 2 === 0)
      this.beams.step(
        (this.near60 =
          this.tick % 20
            ? this.near60 || []
            : this.vehicles.filter((o) => this.dist(o) < 170).sort((a, b) => this.dist(a) - this.dist(b))),
        v,
        n,
        p.x,
        p.z,
      );
  },

  sounds(dt, v) {
    const p = this.p,
      { w } = this;
    if (v && !v.dead) {
      const e = v.b?.eng;
      audio.drive({
        k: v.s.ev ? "ev" : v.k,
        rpm: e ? e.rpm : v.rpm || 1000,
        load: e ? e.load : v.load || 0,
        off: v.k === "canoe",
        v: v.v,
        skid: v.b?.skid || 0,
        road: v.s.boat || v.on_ === "road",
        boat: v.s.boat,
      });
    } else audio.drive(null);
    if (this.tick % 6 === 0) {
      let L = [];
      for (const o of this.vehicles)
        if (o !== v && o.drv && !o.dead) {
          const d = this.dist(o);
          if (d < 48) L.push([d, o]);
        }
      L.sort((a, b) => a[0] - b[0]);
      audio.others(
        L.slice(0, 3).map(([d, o]) => ({
          k: o.s.ev ? "ev" : o.k,
          rpm: SPEC[o.k].red * (0.22 + 0.5 * ((o.v % 7) / 7) * Math.min(1, o.v / 4)),
          vol: (1 - d / 48) ** 1.5,
          x: o.x,
          z: o.z,
        })),
      );
    }
    if (this.tick % 15 === 0) {
      let riv = 0;
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + this.tick,
          r = 14 + (i % 3) * 22;
        if (w.isRiver(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r)) riv = Math.max(riv, 1 - r / 70);
      }
      this.riv = lerp(this.riv || 0, riv, 0.2);
      const c = w.cls(p.x, p.z),
        f = c === 1 || c === 2 ? 1 : c === 3 ? 0.5 : 0;
      this.frs = lerp(this.frs || 0, f, 0.15);
      this.twn = lerp(this.twn || 0, clamp(this.peds.length / 16, 0, 1), 0.1);
      audio.world(
        {
          rain: this.weather?.rain || 0,
          night: night.value,
          river: this.riv,
          forest: this.frs,
          town: this.twn,
          speed: p.sp || 0,
          indoor: 0,
          high: clamp((p.y - 500) / 900, 0, 1),
          hour: this.time,
          park: w.inPark(p.x, p.z),
          chase: this.stars() >= 2 && p.seen < 9,
          busy: !!this.ms?.cur,
        },
        dt * 15,
      );
    }
    if (p.mode === "foot" && !p.mount && p.gr && !p.swim && p.sp > 0.4) {
      const n = Math.floor(p.walk / Math.PI);
      if (n !== this.stepN) {
        this.stepN = n;
        const wd = w.waterLevel(p.x, p.z) - w.height(p.x, p.z);
        audio.step(wd > 0.04 ? "water" : this.surfAt(p.x, p.z, p.y)[0], clamp(0.07 + p.sp * 0.022, 0, 0.24));
      }
    }
  },
};
