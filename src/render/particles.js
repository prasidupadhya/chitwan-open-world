// Rain and spray. Both are fixed pools that the graphics card moves: the processor only writes a drop once, when it is born.
import * as THREE from "three";
import { NOISE } from "./filmLook.js";

export const MIST = 0,
  DROP = 1,
  SMOKE = 2,
  CROWN = 3,
  SOOT = 4;
const SCREEN = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
// adds to alpha: the smoothing over time of Medium and High leaves such pixels alone, so nothing smears
const UNSMEARED = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneFactor,
};

export class Spray {
  constructor(scene, size) {
    this.size = size;
    this.at = 0;
    this.time = 0;
    this.from = size;
    this.to = 0;
    const g = (this.g = new THREE.BufferGeometry());
    // aT: when it was born. aV: speed, and how long it lives. aS: size, growth, strength, kind
    this.a = Object.entries({ position: 3, aT: 1, aV: 4, aS: 4 }).map(([name, n]) => {
      const a = new THREE.BufferAttribute(new Float32Array(size * n), n).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    });
    this.a[0].onUpload(() => {
      this.from = this.size;
      this.to = 0;
    });
    this.u = { t: { value: 0 }, uTall: { value: 720 }, uCol: { value: new THREE.Color() } };
    this.m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: this.u,
        vertexShader: `attribute float aT; attribute vec4 aV,aS; uniform float t,uTall; varying vec4 vS;
void main(){ float a=t-aT,k=a/max(aV.w,.001); vS=vec4(k,aS.z,aS.w,fract(aT*7.13+aS.x*31.)*40.);
  if(k<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; return; }
  float drag=aS.w<.5?2.8:aS.w<1.5?.5:1.4, fall=aS.w<.5?1.1:aS.w<1.5?9.8:aS.w>2.5&&aS.w<3.5?0.:-.4;
  vec3 p=position+aV.xyz*(1.-exp(-drag*a))/drag; p.y-=.5*fall*a*a; vec4 m=modelViewMatrix*vec4(p,1.);
  vS.y*=smoothstep(.35,1.6,-m.z); gl_PointSize=min(aS.x*(1.+k*aS.y)*uTall*projectionMatrix[1][1]*.5/max(.3,-m.z),uTall*.4); gl_Position=projectionMatrix*m; }`,
        fragmentShader: `uniform vec3 uCol; varying vec4 vS; ${NOISE}
void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p),a,k=vS.x; vec3 c=uCol; if(d>1.) discard;
  if(vS.z>.5&&vS.z<1.5){ a=smoothstep(1.,.3,d)*(1.-k*k); c*=1.35; }
  else if(vS.z>2.5&&vS.z<3.5){ float up=smoothstep(.5,.2,abs(p.x))*smoothstep(1.,.2,abs(p.y)),ring=smoothstep(.22,.0,abs(length(p*vec2(1.,2.6))-.85*k)); a=(ring+up*.35*(1.-k))*(1.-k); c*=1.25; }
  else { float n=wn(p*2.4+vS.w)*.6+wn(p*5.7-vS.w)*.4; a=smoothstep(1.,.1,d)*smoothstep(.2,.75,n+.25*(1.-d))*(1.-k)*min(1.,k*9.); c*=vS.z>3.5?.16:vS.z>1.5?.62:1.; }
  a*=vS.y; if(a<.004) discard; gl_FragColor=vec4(c,a);${SCREEN}}`,
      }),
    );
    this.m.frustumCulled = false;
    this.m.onBeforeRender = (R) => {
      const target = R.getRenderTarget();
      this.u.uTall.value = target ? target.height : R.domElement.height;
    };
    this.m.renderOrder = 5;
    scene.add(this.m);
  }

  emit(x, y, z, vx, vy, vz, life, size, grow, strength, kind) {
    const i = this.at,
      [p, born, v, s] = this.a,
      o = this.m.position;
    p.setXYZ(i, x - o.x, y - o.y, z - o.z);
    born.setX(i, this.time);
    v.setXYZW(i, vx, vy, vz, life);
    s.setXYZW(i, size, grow, strength, kind);
    this.from = Math.min(this.from, i);
    this.to = Math.max(this.to, i + 1);
    this.at = (i + 1) % this.size;
  }

  step(dt, x, z, colour) {
    const o = this.m.position;
    if (Math.abs(o.x - x) + Math.abs(o.z - z) > 500) {
      // numbers stay small and exact far from the middle of the map; what is in the air is forgotten
      o.set(Math.round(x), 0, Math.round(z));
      this.a[2].array.fill(0);
      this.from = 0;
      this.to = this.size;
    }
    this.time += dt;
    this.u.t.value = this.time;
    this.u.uCol.value.copy(colour);
    if (this.to > this.from)
      for (const a of this.a) {
        a.clearUpdateRanges();
        a.addUpdateRange(this.from * a.itemSize, (this.to - this.from) * a.itemSize);
        a.needsUpdate = true;
      }
  }

  dispose() {
    this.m.removeFromParent();
    this.g.dispose();
    this.m.material.dispose();
  }
}

export class Rain {
  constructor(scene, streaks) {
    const p = new Float32Array(streaks * 6),
      k = new Float32Array(streaks * 2);
    for (let i = 0; i < streaks; i++) {
      const at = [Math.random(), Math.random(), Math.random()];
      p.set([...at, ...at], i * 6);
      k[i * 2 + 1] = 1;
    }
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("k", new THREE.BufferAttribute(k, 1));
    this.u = {
      t: { value: 0 },
      c: { value: new THREE.Vector3() },
      a: { value: 0 },
      w: { value: new THREE.Vector3(-1.4, -9, 0.6) },
      s: { value: new THREE.Vector3() }, // the way a drop goes past the eye: its fall less your own speed
      col: { value: new THREE.Color() },
      uHeadP: { value: new THREE.Vector4() }, // your headlight, and how strong it is
      uHeadD: { value: new THREE.Vector3() },
    };
    this.last = new THREE.Vector3();
    this.go = new THREE.Vector3();
    this.m = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        ...UNSMEARED,
        uniforms: this.u,
        vertexShader: `attribute float k; uniform float t; uniform vec3 c,w,s,uHeadD; uniform vec4 uHeadP; varying float v,lit;
void main(){ vec3 B=vec3(22.,14.,22.); vec3 q=mod(position*B+w*t-c,B)-B*.5; q+=c-s*k*.045; vec3 h=q-uHeadP.xyz; float d=length(h); lit=uHeadP.w*smoothstep(.86,.97,dot(h/max(d,.01),uHeadD))/(1.+d*d*.012); vec4 m=viewMatrix*vec4(q,1.); v=(1.-k*.7)*smoothstep(13.,5.,-m.z)*smoothstep(.4,1.4,-m.z); gl_Position=projectionMatrix*m; }`,
        fragmentShader: `uniform float a; uniform vec3 col; varying float v,lit; void main(){ gl_FragColor=vec4(col+vec3(1.,.88,.66)*lit,a*v*(1.+lit));${SCREEN}}`,
      }),
    );
    this.m.frustumCulled = false;
    this.m.renderOrder = 6;
    this.m.visible = false;
    scene.add(this.m);
  }

  step(dt, rain, eye, colour, head) {
    const u = this.u;
    this.m.visible = rain > 0.02;
    if (dt > 0) {
      const jump = this.last.distanceTo(eye) > 6;
      this.last.sub(eye).multiplyScalar(jump ? 0 : -1 / dt);
      this.go.lerp(this.last, 1 - Math.exp(-dt * 6));
      this.last.copy(eye);
    }
    if (rain <= 0.02) return;
    u.t.value += dt;
    u.c.value.copy(eye);
    u.s.value.subVectors(u.w.value, this.go);
    u.a.value = rain * 0.62;
    u.col.value.copy(colour);
    u.uHeadP.value.set(head.position.x, head.position.y, head.position.z, Math.min(1, head.intensity / 100));
    u.uHeadD.value.subVectors(head.target.position, head.position).normalize();
  }

  dispose() {
    this.m.removeFromParent();
    this.g.dispose();
    this.m.material.dispose();
  }
}
