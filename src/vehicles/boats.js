// Canoes, jet skis and motorboats, and the water behind them.

import * as THREE from "three";
import { audio } from "../audio/audio.js";
import { R } from "../gameplay/nationalPark.js";
import { retire } from "../people/bodies.js";
import { makePerson } from "../people/cast.js";
import { posePerson } from "../people/poses.js";
import { ride } from "../people/riding.js";
import { night } from "../render/sharedUniforms.js";
import { clamp, hyp, lerp } from "../world/world.js";

// kg with rider, hull length m, engine kW, most push N, water drag before and while planing, sideways drag, how hard the jet or propeller turns it
export const HULL = {
  jetski: {
    m: 420,
    L: 3.2,
    P: 82,
    F: 3500,
    q: 6.4,
    brake: 0.52,
    side: 900,
    turn: 3.4,
    red: 7600,
    lean: 0.95,
    lift: 0.16,
  },
  motorboat: {
    m: 780,
    L: 5.2,
    P: 45,
    F: 3000,
    q: 7.5,
    brake: 0.26,
    side: 1700,
    turn: 1.9,
    red: 5600,
    lean: 0.55,
    lift: 0.2,
  },
};

export class Wake {
  // foam behind fast boats: one strip of 90 pieces that spreads and fades
  constructor(scene) {
    const n = (this.n = 90),
      g = new THREE.BufferGeometry();
    this.p = new Float32Array(n * 9);
    this.a = new Float32Array(n * 3);
    const ix = [];
    for (let i = 0; i < n - 1; i++)
      for (const k of [0, 1]) {
        const q = i * 3 + k;
        ix.push(q, q + 3, q + 1, q + 1, q + 3, q + 4);
      }
    g.setAttribute("position", (this.pa = new THREE.BufferAttribute(this.p, 3)));
    g.setAttribute("al", (this.aa = new THREE.BufferAttribute(this.a, 1)));
    {
      const e = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        e[i * 3] = 1;
        e[i * 3 + 2] = -1;
      }
      g.setAttribute("sd", new THREE.BufferAttribute(e, 1));
    }
    g.setIndex(ix);
    this.m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uN: night, uL: (this.uL = { value: new THREE.Color(1, 1, 1) }) },
        vertexShader:
          "attribute float al,sd; varying float a,e; varying vec3 w; void main(){ a=al; e=sd; vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }",
        fragmentShader:
          "varying float a,e; varying vec3 w; uniform float uN; uniform vec3 uL; float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ float f=n(w.xz*2.3)*.45+n(w.xz*6.1)*.3+n(w.xz*15.)*.25, lace=1.-abs(n(w.xz*4.4+f*2.)*2.-1.), fine=1.-abs(n(w.xz*11.+f*3.)*2.-1.); float m=f*.62+lace*lace*.3+fine*fine*.16, s=abs(e), arm=smoothstep(.45,.86,s)*(1.-smoothstep(.86,1.,s+(f-.5)*.3)), mid=1.-smoothstep(.1,.62,s+(f-.5)*.5); float k=smoothstep(.78-.36*a,1.06-.3*a,m+.2*mid+.17*arm)*(arm+mid*.95+.2)*smoothstep(0.,.35,a)*(1.-smoothstep(.88,1.,s)); if(k<.01) discard; gl_FragColor=vec4(uL*(.8+.35*f)*mix(1.,.35,uN),min(k,1.)*.72);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      }),
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 4;
    this.m.visible = false;
    scene.add(this.m);
    this.L = [];
    this.o = new THREE.Vector3();
  }
  step(dt, v) {
    const L = this.L;
    if (v && v.v > 1.6) {
      const x = v.x - Math.sin(v.yaw) * v.s.L * 0.45,
        z = v.z - Math.cos(v.yaw) * v.s.L * 0.45,
        q = L[0];
      if (!q || hyp(q.x - x, q.z - z) > 1.1) {
        if (q && hyp(q.x - x, q.z - z) > 14) L.length = 0;
        L.unshift({
          x,
          z,
          y: v.wy + 0.04,
          dx: Math.sin(v.yaw),
          dz: Math.cos(v.yaw),
          t: 0,
          s: clamp(v.v / 11, 0.25, 1),
          w: v.s.W * 0.4,
        });
        if (L.length > this.n) L.pop();
      }
    }
    for (const q of L) q.t += dt;
    while (L.length && L.at(-1).t > 6) L.pop();
    this.m.visible = L.length > 1;
    if (!this.m.visible) return;
    this.o.set(Math.round(L[0].x), 0, Math.round(L[0].z));
    this.m.position.copy(this.o);
    for (let i = 0; i < this.n; i++) {
      const q = L[Math.min(i, L.length - 1)],
        w = q.w + q.t * (0.55 + q.s * 0.8),
        f = Math.max(0, 1 - q.t / 6) * q.s,
        end = i >= L.length - 1 ? 0 : 1;
      for (const [k, s, a] of [
        [0, 1, 0.8],
        [1, 0, q.t < 1.4 ? 1 : 0.35],
        [2, -1, 0.8],
      ]) {
        this.p[i * 9 + k * 3] = q.x + q.dz * w * s - this.o.x;
        this.p[i * 9 + k * 3 + 1] = q.y;
        this.p[i * 9 + k * 3 + 2] = q.z - q.dx * w * s - this.o.z;
        this.a[i * 3 + k] = f * a * end;
      }
    }
    this.pa.needsUpdate = this.aa.needsUpdate = true;
  }
}

export const Boat = {
  wave(x, z) {
    const t = this.t;
    return (
      Math.sin(x * 0.55 + z * 0.31 + t * 1.9) * 0.045 +
      Math.sin(x * -0.23 + z * 0.71 + t * 2.6) * 0.035 +
      Math.sin(x * 1.3 - z * 0.9 + t * 3.7) * 0.015
    );
  },
  stepPower(v, dt, me) {
    // planing hull: hard work to climb over its own bow wave, then it lifts and flies; it steers with thrust, so no throttle means little steering
    const { w } = this,
      H = HULL[v.k],
      I = this.input,
      thr0 = me ? I.y : 0,
      thr = (v.thr = me ? (v.thr ?? 0) + clamp(thr0 - (v.thr ?? 0), -dt * 5, dt * 1.7) : 0),
      st = me ? -I.x : 0,
      brk = me && (I.keys.Space ? 1 : thr0 ? 0 : this.soft ? 0.8 : 0.3),
      S = Math.sin(v.yaw),
      C = Math.cos(v.yaw),
      f = w.flow(v.x, v.z),
      fl = me || v.loosed ? 1 : 0;
    if (me) v.loosed = 1;
    v.vx ??= 0;
    v.vz ??= 0;
    v.wr ??= 0;
    v.hy ??= 0;
    v.hv ??= 0;
    v.pit ??= 0;
    v.str = (v.str ?? 0) + (st - (v.str ?? 0)) * (1 - Math.exp(-dt * 7));
    if (v.hold) {
      f[0] = f[1] = 0;
    }
    const rx = v.vx - f[0] * fl,
      rz = v.vz - f[1] * fl,
      a = rx * S + rz * C,
      b = rx * C - rz * S,
      aa = Math.abs(a),
      Fn = aa / Math.sqrt(9.81 * H.L),
      plane = clamp((Fn - 0.55) / 0.75, 0, 1),
      pl = plane * plane * (3 - 2 * plane),
      wet = v.hv < 3 && v.hy < 0.28; // Froude number of the hull
    // resistance as a share of weight: a slow hull pushes water aside, then climbs its own bow wave (the hump), then planes on a thin sheet of water
    const braking = thr < 0 && a > 0.8,
      T = wet
        ? thr > 0
          ? thr * Math.min(H.F, (H.P * 700) / Math.max(aa, 2))
          : braking
            ? 0
            : thr * H.F * 0.3 * clamp(1 - aa / 3.2, 0, 1)
        : 0;
    v.rpm = lerp(
      v.rpm ?? 1200,
      1200 + (H.red - 1200) * clamp(Math.abs(thr) * 0.55 + (aa / 24) * 0.5 + (wet ? 0 : 0.25), 0, 1),
      1 - Math.exp(-dt * 6),
    );
    v.load = Math.abs(thr);
    const W = H.m * 9.81,
      cr = Fn < 0.62 ? 0.19 * (Fn / 0.62) ** 2.4 : lerp(0.19, 0.1, clamp((Fn - 0.62) / 0.9, 0, 1)),
      R1 = wet ? W * cr + H.q * a * a + W * H.brake * clamp(aa / 2.5, 0.25, 1) * (braking ? 1 : brk || 0) : 3 * aa,
      lim = (H.m * aa) / Math.max(dt, 0.001),
      fa = T * Math.cos(v.str * 0.35) - Math.sign(a) * Math.min(R1, lim),
      fb = wet
        ? -clamp(
            (H.side * Math.abs(b) * 0.5 + H.side) * b * lerp(1, 0.6, pl),
            (-H.m * Math.abs(b)) / Math.max(dt, 0.001),
            (H.m * Math.abs(b)) / Math.max(dt, 0.001),
          )
        : 0;
    v.vx += ((S * fa + C * fb) / H.m) * dt;
    v.vz += ((C * fa - S * fb) / H.m) * dt;
    if (me && Math.abs(thr) < 0.05 && hyp(v.vx, v.vz) < 2.6) {
      const s = hyp(v.vx, v.vz),
        k = Math.min(s, 1.5 * dt) / (s || 1);
      v.vx -= v.vx * k + f[0] * 0;
      v.vz -= v.vz * k;
      v.hold = 1;
      if (s < 0.06) v.vx = v.vz = 0;
    } else v.hold = 0; // let go below walking pace and it keeps its place against the current
    const jet = clamp(Math.abs(T) / H.F, 0, 1),
      yr =
        ((v.str * H.turn * (jet * 0.7 + 0.3 * clamp(aa / 6, 0, 1)) * clamp(0.35 + aa / 6, 0, 1)) / (1 + aa * 0.085)) *
        (a < -0.4 ? -1 : 1);
    v.wr += (yr - v.wr) * (1 - Math.exp(-dt * (wet ? 4.2 : 0.4)));
    v.yaw += v.wr * dt;
    const nx = v.x + v.vx * dt,
      nz = v.z + v.vz * dt,
      sp = hyp(v.vx, v.vz),
      L2 = H.L * 0.45,
      dep = (q) => w.waterLevel(nx + S * q, nz + C * q) - w.height(nx + S * q, nz + C * q),
      zn = w.zone(nx, nz),
      o = { x: nx, z: nz, y: w.height(nx, nz) },
      pier = w.push(o, 0.8, v.y + 0.1) || w.pushPosts(o, 0.8);
    if (zn !== "chitwan") {
      v.vx *= -0.35;
      v.vz *= -0.35;
      if (me) this.border(zn);
    } else if (Math.min(dep(0), dep(L2 * Math.sign(a || 1))) < 0.22 || pier) {
      if (me && sp > 2.5) {
        audio.play(sp > 7 ? "crash" : "scrape", clamp(sp / 16, 0.15, 0.8));
        this.shake = Math.max(this.shake, sp / 40);
        if (sp > 6) this.hurtVehicle(v, (sp - 5) * 2.2);
      }
      if (pier) {
        v.x = o.x;
        v.z = o.z;
      }
      v.vx *= -0.28;
      v.vz *= -0.28;
    } else {
      v.x = nx;
      v.z = nz;
    }
    const lv = w.waterLevel(v.x, v.z),
      W0 = this.wave(v.x, v.z),
      Wf = this.wave(v.x + S * L2, v.z + C * L2),
      Wb = this.wave(v.x - S * L2, v.z - C * L2),
      amp = 1 + aa * 0.05,
      rest = W0 * amp + H.lift * pl - 0.04,
      k = 95;
    v.hv += ((v.hy < rest + 0.02 ? (rest - v.hy) * k - v.hv * 9 : 0) - (v.hy > rest + 0.02 ? 9.81 : 0)) * dt;
    v.hy += v.hv * dt;
    if (v.hy < rest - 0.25) {
      v.hy = rest - 0.25;
      if (v.hv < -2.5 && me) {
        this.shake = Math.max(this.shake, -v.hv * 0.03);
        audio.play("splash", clamp(-v.hv / 7, 0.1, 0.7));
        this.puff(v.x, lv + 0.2, v.z, [0.9, 0.95, 0.98], 14, { v: 4, s: 0.3, L: 0.6, g: 7 });
      }
      v.hv = Math.max(0, v.hv);
    }
    const accel = fa / H.m,
      want =
        -(Fn < 0.5 ? Fn * 0.16 : lerp(0.15, 0.045, pl)) -
        accel * 0.008 -
        Math.atan2((Wf - Wb) * amp, L2 * 2) * (wet ? 1 : 0.2) +
        (wet ? 0 : 0.06);
    v.pit += (want - v.pit) * (1 - Math.exp(-dt * 6));
    v.roll = lerp(
      v.roll || 0,
      clamp(-Math.atan((aa * v.wr) / 9.81) * H.lean - v.wr * 0.06, -0.72, 0.72) +
        Math.sin(this.t * 1.9 + v.seed * 9) * 0.02,
      1 - Math.exp(-dt * 6),
    );
    v.v = a;
    v.st = v.str;
    v.wy = lv;
    v.y = lv + v.hy;
    v.pitch = v.pit;
    v.m.position.set(v.x, v.y - (v.k === "jetski" ? 0.17 : 0), v.z);
    v.m.rotation.set(v.pit, v.yaw, v.roll, "YXZ");
    if (this.dist(v) < 90 && wet && aa > 3.5) {
      const q = clamp(aa / 16, 0, 1);
      if (R() < q * 0.9)
        for (const s of [1, -1])
          this.puff(
            v.x + S * H.L * (0.18 - pl * 0.25) + C * v.s.W * 0.5 * s,
            lv + 0.12,
            v.z + C * H.L * (0.18 - pl * 0.25) - S * v.s.W * 0.5 * s,
            [0.9, 0.95, 0.98],
            1,
            { v: 1.4 + q * 2.2, s: 0.2, L: 0.45, g: 6, a: 0.55 },
          );
      if (v.k === "jetski" && thr > 0.4 && R() < 0.7)
        this.puff(v.x - S * 1.7, lv + 0.25, v.z - C * 1.7, [0.92, 0.96, 1], 2, {
          v: 2.6,
          up: 1.3,
          s: 0.16,
          L: 0.5,
          g: 8,
          a: 0.6,
        });
    }
    if (me && v.k === "jetski") this.riderPose(v, -v.roll * 0.7, accel * 0.6);
    else if (me && v.k === "motorboat") posePerson(this.p.mesh, "drive", this.t, 0, { steer: v.str || 0 });
    v.riders?.forEach((m, i) => {
      if (v.k === "jetski")
        ride(m, "jetski", [0, 0, 0], { lean: -v.roll * 0.7, ax: accel * 0.6, v: aa, st: 0, foot: 0, pillion: i + 1 });
      else {
        m.position.set(i ? 0.4 : -0.4, -0.11, -1.35);
        posePerson(m, "sit", this.t + i, 0, { talk: 0 });
      }
    });
  },
  board(v, o) {
    const m = makePerson({ who: o.m.userData.who });
    v.m.add(m);
    (v.riders ||= []).push(m);
    o.m.visible = false;
    o.gone = 1;
    this.puff(v.x, v.y + 0.3, v.z, [0.9, 0.95, 0.98], 12, { v: 2, s: 0.25, L: 0.5, g: 7 });
    audio.play("splash", 0.5);
  },
  ashore(v) {
    for (const m of v?.riders || []) retire(m).removeFromParent();
    if (v) v.riders = null;
  },

  stepBoat(v, dt, me) {
    if (HULL[v.k]) return this.stepPower(v, dt, me); // a dugout: paddle strokes push, the river carries, water resists far more sideways than along
    const { w } = this,
      I = this.input,
      thr = me ? I.y : 0,
      st = me ? -I.x : 0,
      f = w.flow(v.x, v.z),
      S = Math.sin(v.yaw),
      C = Math.cos(v.yaw),
      m = 265;
    v.vx ??= 0;
    v.vz ??= 0;
    v.wr ??= 0;
    if (!me && !v.vx) {
      v.wait = 1;
    }
    const cx = me || v.wait !== 1 ? f[0] : 0,
      cz = me || v.wait !== 1 ? f[1] : 0;
    if (me) v.wait = 0;
    v.str = (v.str || 0) + (Math.abs(thr) > 0.1 || Math.abs(st) > 0.1 ? dt * 1.15 : 0);
    const ps = v.str % 1,
      pull = ps < 0.55 ? Math.sin((ps / 0.55) * Math.PI) : 0;
    if (me && pull > 0.5 && !v.dip) {
      v.dip = 1;
      audio.step("water", 0.16);
      const s = (v.str | 0) % 2 ? 1 : -1;
      this.puff(v.x + C * 0.7 * s - S * 0.8, v.y + 0.15, v.z - S * 0.7 * s - C * 0.8, [0.85, 0.92, 0.95], 3, {
        v: 1,
        s: 0.12,
        L: 0.4,
        g: 6,
      });
    }
    if (pull < 0.2) v.dip = 0;
    const rx = v.vx - cx,
      rz = v.vz - cz,
      a = rx * S + rz * C,
      b = rx * C - rz * S,
      F = thr * pull * 330 * (thr < 0 ? 0.6 : 1),
      fa = F - (26 * Math.abs(a) + 16) * a,
      fb = -(620 * Math.abs(b) + 160) * b;
    v.vx += ((S * fa + C * fb) / m) * dt;
    v.vz += ((C * fa - S * fb) / m) * dt;
    v.wr += (st * (0.35 + pull * 0.9) * (Math.abs(thr) > 0.1 ? 1 : 1.2) - v.wr * 1.5) * dt;
    v.yaw += v.wr * dt;
    const nx = v.x + v.vx * dt,
      nz = v.z + v.vz * dt,
      ok =
        [0, 2.6, -2.6].every((q) => w.waterLevel(nx + S * q, nz + C * q) - w.height(nx + S * q, nz + C * q) > 0.16) &&
        w.zone(nx, nz) === "chitwan";
    if (ok) {
      v.x = nx;
      v.z = nz;
    } else {
      v.vx *= -0.25;
      v.vz *= -0.25;
      if (me && hyp(v.vx, v.vz) > 0.1) audio.play("scrape", 0.25);
      if (w.zone(nx, nz) !== "chitwan" && me) this.border(w.zone(nx, nz));
    }
    v.v = a;
    v.st = st;
    const L = w.waterLevel(v.x, v.z);
    v.y = L > -500 ? L - 0.1 : w.height(v.x, v.z);
    v.roll = lerp(v.roll || 0, -v.wr * 0.16 + Math.sin(this.t * 1.7 + v.seed * 9) * 0.025, 0.1);
    v.pitch = Math.sin(this.t * 1.3 + v.seed * 5) * 0.012 - pull * thr * 0.01;
    v.m.position.set(v.x, v.y + Math.sin(this.t * 1.5 + v.seed) * 0.02, v.z);
    v.m.rotation.set(v.pitch, v.yaw, v.roll, "YXZ");
    if (me) {
      const B = this.p.mesh.userData.B,
        s = (v.str | 0) % 2 ? 1 : -1;
      B.chest.rotation.set(0.25 + pull * 0.3, s * pull * 0.45, 0);
      for (const [A, E, q] of [
        ["aL", "fL", 1],
        ["aR", "fR", -1],
      ]) {
        B[A].rotation.set(-1.1 - pull * 0.45 + (q === s ? 0.25 : 0), 0, -s * 0.35);
        B[E].rotation.set(-0.5 + pull * 0.3, 0, 0);
      }
    }
  },
};
