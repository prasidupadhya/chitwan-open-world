// The skin of an animal: smooth shapes lofted through measured cross-sections and bent by bones.

import * as THREE from "three";
import { shared } from "../render/release.js";
import { onGPU } from "../world/meshBuilder.js";
import { TAU, clamp, lerp } from "../world/world.js";

export const V = THREE.Vector3,
  C = new THREE.Color(),
  PAT = { person: 6, tiger: 1, leopard: 2, deer: 3, buffalo: 4, rhino: 4, elephant: 4, croc: 5, gharial: 5 },
  mats = {},
  matOf = (name) => {
    const k = PAT[name] || 0;
    return (mats[k] ||= (() => {
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: k === 6 ? 0.74 : k > 3 ? 0.88 : 0.8 });
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vP;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvP=position;");
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
varying vec3 vP; float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); } float hB;`,
          )
          .replace(
            "#include <color_fragment>",
            `#include <color_fragment>
{ vec3 p=vP; vec2 u=vec2(p.z,p.y+p.x*.35); vec2 fw=fwidth(u); float far=smoothstep(.0022,.0085,max(fw.x,fw.y)); hB=0.;
${k === 1 ? `p/=1.16; float w=p.z*31.+sin(p.y*10.+p.z*3.)*1.4+nn(vec2(p.z*6.,p.y*6.+(p.x>0.?9.:0.)))*4.2, th=.42+nn(p.yz*8.)*.5, st=smoothstep(th-.1,th+.1,sin(w)); if(p.y<.5&&p.z>-.66) st=smoothstep(.62,.8,sin(p.y*44.+p.z*9.+nn(p.zy*9.)*2.))*step(.14,p.y); if(p.z>.86){ st=smoothstep(.5,.7,sin(p.y*74.+abs(p.x)*52.+nn(p.xy*16.)*3.))*step(.95,p.y)*step(p.z,1.1); } if(p.z<-.7) st=smoothstep(.1,.3,sin(length(p.zy-vec2(-.68,.84))*34.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.008,.006),st*.96);` : k === 2 ? `p/=.88; vec2 g=vec2(p.z*13.+p.x*3.,p.y*13.+abs(p.x)*5.),i=floor(g),f=fract(g)-.3-vec2(hh(i),hh(i.yx+7.))*.4; float d=length(f)+(nn(g*3.)-.5)*.16, r=smoothstep(.16,.22,d)*smoothstep(.42,.35,d); if(p.y<.45||p.z>.8) r=smoothstep(.24,.16,d); diffuseColor.rgb*=mix(vec3(1.),vec3(.82,.68,.5),smoothstep(.2,.12,d)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.01,.007,.005),r*.95);` : k === 3 ? `if(p.y>.62&&p.z<.44&&p.y<.93){ vec2 g=vec2(p.z*17.,p.y*19.+floor(p.z*17.)*.5),i=floor(g),f=fract(g)-.5-(vec2(hh(i),hh(i.yx+7.))-.5)*.3; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.82,.7),smoothstep(.24,.17,length(f))*step(.12,hh(i+3.))); }` : k === 4 ? `float a=nn(u*16.),b=nn(u*48.+a*3.),c=abs(nn(vec2(u.x*9.+a*2.,u.y*26.))-.5)*2.; hB=(b*.6+(1.-smoothstep(0.,.18,c))*-1.2)*(1.-far); vec2 i=floor(u*34.),f=fract(u*34.)-.5; float t=smoothstep(.4,.1,length(f))*hh(i); hB+=t*.8; diffuseColor.rgb*=.8+.28*a+.12*b; diffuseColor.rgb*=1.-.35*(1.-smoothstep(0.,.14,c))*(1.-far);` : k === 5 ? `vec2 g=vec2(p.z*24.,p.x*30.+p.y*18.),f=abs(fract(g)-.5); float e=mix(smoothstep(.5,.38,max(f.x,f.y)),.85,far); hB=e*1.6*(1.-far); diffuseColor.rgb*=mix(.5,1.08,e)*(.8+.4*hh(floor(g)));` : ""}
${k === 6 ? `float fo=nn(vec2(p.x*13.+p.z*8.,p.y*6.))*.65+nn(vec2(p.x*31.-p.z*19.,p.y*15.))*.35; hB=p.y<1.5?fo*2.6*(1.-far):0.; diffuseColor.rgb*=p.y<1.5?.88+.2*fo:1.;` : ""}
${k < 4 ? `float fu=nn(vec2(u.x*70.,u.y*230.))*.6+nn(vec2(u.x*150.,u.y*420.))*.4; hB=fu*(1.-far); diffuseColor.rgb*=mix(.76+.48*fu,1.,far);` : ""} }`,
          )
          .replace(
            "#include <normal_fragment_maps>",
            "{ vec3 sp=-vViewPosition,sx=dFdx(sp),sy=dFdy(sp),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec2 h=vec2(dFdx(hB),dFdy(hB))*" +
              (k === 6 ? ".005" : k > 3 ? ".012" : ".004") +
              "; normal=normalize(abs(dt)*normal-sign(dt)*(h.x*r1+h.y*r2)); }",
          );
      };
      m.customProgramCacheKey = () => "bst" + k;
      return m;
    })());
  },
  h2 = (x, y) => {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };

export const no = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return lerp(lerp(h2(i, j), h2(i + 1, j), a), lerp(h2(i, j + 1), h2(i + 1, j + 1), a), b);
};

export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
  hex = (h) => {
    C.set(h);
    return [C.r, C.g, C.b];
  };

export class Skin {
  constructor(bones) {
    this.names = Object.keys(bones);
    this.bones = bones;
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
    this.si = [];
    this.sw = [];
  }
  v(p, c, b, w) {
    this.p.push(p.x, p.y, p.z);
    this.c.push(c[0], c[1], c[2]);
    const k = this.names;
    this.si.push(k.indexOf(b[0]), k.indexOf(b[1] || b[0]), 0, 0);
    this.sw.push(1 - w, w, 0, 0);
    return this.p.length / 3 - 1;
  }
  // stations: [x, y, z, half width, up, down, bone, (next bone, blend)] joined by a smooth spline; col(x, y, z, side -1..1 up)
  loft(S, seg, sub, col, cap = 1, bw = null) {
    const n = S.length,
      at = (i, k) => S[clamp(i, 0, n - 1)][k],
      cr = (a, b, c, d, t) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t),
      R = [];
    for (let i = 0; i < n - 1; i++)
      for (let s = 0; s < sub + (i === n - 2 ? 1 : 0); s++) {
        const t = s / sub,
          r = [];
        for (let k = 0; k < 6; k++)
          r.push(
            k < 3
              ? cr(at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k), t)
              : Math.max(0.0004, cr(at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k), t)),
          );
        const A = S[i],
          B = S[i + 1];
        r.b = [A[6], B[6]];
        r.w = A[6] === B[6] ? 0 : t * t * (3 - 2 * t);
        R.push(r);
      }
    let prev, pu;
    R.forEach((r, k) => {
      const a = R[Math.max(0, k - 1)],
        b = R[Math.min(R.length - 1, k + 1)],
        d = new V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
        X = Math.abs(d.x) > 0.8 ? new V(0, 0, 1) : new V(1, 0, 0);
      X.addScaledVector(d, -X.dot(d)).normalize();
      const U = new V().crossVectors(d, X).normalize();
      if (pu ? U.dot(pu) < 0 : Math.abs(d.y) < 0.75 ? U.y < 0 : U.z < 0) U.negate();
      pu = U; // carry the sense of “up” along the body, so steep necks do not twist
      const ring = [];
      for (let s = 0; s < seg; s++) {
        const A = (s / seg) * TAU,
          c = Math.cos(A),
          q = Math.sin(A),
          p = new V(r[0], r[1], r[2]).addScaledVector(X, c * r[3]).addScaledVector(U, q * (q > 0 ? r[4] : r[5]));
        const W = bw ? bw(p) : null;
        ring.push(this.v(p, col(p.x, p.y, p.z, q, k / (R.length - 1)), W ? W[0] : r.b, W ? W[1] : r.w));
      }
      const flip = new V().crossVectors(X, U).dot(d) < 0;
      if (prev)
        for (let s = 0; s < seg; s++) {
          const e = (s + 1) % seg;
          flip
            ? this.i.push(prev[s], ring[s], prev[e], prev[e], ring[s], ring[e])
            : this.i.push(prev[s], prev[e], ring[s], prev[e], ring[e], ring[s]);
        }
      if (cap && (k === 0 || k === R.length - 1)) {
        const m = this.v(new V(r[0], r[1], r[2]), col(r[0], r[1], r[2], 0, k ? 1 : 0), r.b, r.w);
        for (let s = 0; s < seg; s++) {
          const e = (s + 1) % seg;
          (k === 0) !== flip ? this.i.push(m, ring[e], ring[s]) : this.i.push(m, ring[s], ring[e]);
        }
      }
      prev = ring;
    });
  }
  ball(b, x, y, z, a, h, l, c, rot, n = 12) {
    const g = new THREE.SphereGeometry(1, n, Math.max(5, (n * 0.7) | 0));
    g.scale(a, h, l);
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    this.put(g, b, x, y, z, c);
  }
  cone(b, x, y, z, r, h, c, rot) {
    const g = new THREE.ConeGeometry(r, h, 9);
    g.translate(0, h / 2, 0);
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    this.put(g, b, x, y, z, c);
  }
  box(b, x, y, z, a, h, l, c) {
    this.put(new THREE.BoxGeometry(a, h, l), b, x, y, z, c);
  }
  put(g, b, x, y, z, c) {
    const q = g.attributes.position,
      k = this.p.length / 3,
      f = typeof c === "function" ? c : null,
      e = f ? null : hex(c),
      P = new V();
    for (let i = 0; i < q.count; i++) {
      P.set(q.getX(i) + x, q.getY(i) + y, q.getZ(i) + z);
      this.v(P, f ? f(P.x, P.y, P.z, 0) : e, [b], 0);
    }
    for (const i of g.index.array) this.i.push(i + k);
    g.dispose();
  }
  done(info) {
    const g = new THREE.BufferGeometry(),
      n = this.p.length / 3;
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setIndex(this.i);
    g.computeVertexNormals();
    const N = g.attributes.normal;
    g.setAttribute(
      "normal",
      new THREE.BufferAttribute(
        Int8Array.from(N.array, (v) => v * 127),
        3,
        true,
      ),
    );
    g.setAttribute(
      "color",
      new THREE.BufferAttribute(
        Uint8Array.from(this.c, (v) => clamp(v, 0, 1) * 255),
        3,
        true,
      ),
    );
    g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(this.si, 4));
    g.setAttribute(
      "skinWeight",
      new THREE.BufferAttribute(
        Uint8Array.from(this.sw, (v) => Math.round(v * 255)),
        4,
        true,
      ),
    );
    g.computeBoundingSphere();
    g.boundingSphere.radius *= 1.35;
    void n;
    shared(onGPU(g)); // all animals of a kind have the same shape, statues too
    this.p = this.c = this.i = this.si = this.sw = null;
    const { names, bones } = this;
    return () => {
      const B = {};
      let root;
      for (const n of names) {
        const b = new THREE.Bone(),
          [p, x, y, z] = bones[n];
        B[n] = b;
        if (p) {
          const q = bones[p];
          b.position.set(x - q[1], y - q[2], z - q[3]);
          B[p].add(b);
        } else {
          b.position.set(x, y, z);
          root = b;
        }
        b.userData.r = b.position.clone();
      }
      const m = new THREE.SkinnedMesh(g, matOf(info.name));
      m.add(root);
      m.updateMatrixWorld(true);
      m.bind(new THREE.Skeleton(names.map((n) => B[n])));
      m.boundingSphere = g.boundingSphere.clone();
      m.castShadow = true;
      const o = new THREE.Group();
      o.add(m);
      o.userData = { B, mesh: m, info };
      return o;
    };
  }
}

// d: H = leg joint height, xF zF xB zB = where legs join, spine stations from rump to nose, nk hd = z where neck and head begin
export function creature(d) {
  const { H, zF, zB, xF, xB } = d,
    kF = d.kF || H * 0.52,
    kB = d.kB || H * 0.5,
    S = d.spine,
    yAt = (z) => {
      let i = 0;
      while (i < S.length - 2 && S[i + 1][0] < z) i++;
      const a = S[i],
        b = S[i + 1];
      return lerp(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]), 0, 1));
    },
    T = d.tail,
    b = {
      hip: [null, 0, H, 0],
      chest: ["hip", 0, yAt(zF * 0.15), zF * 0.15],
      neck: ["chest", 0, yAt(d.nk), d.nk],
      head: ["neck", 0, yAt(d.hd), d.hd],
      tail: ["hip", 0, T[0][1], T[0][2]],
      tail2: ["tail", 0, T[T.length >> 1][1], T[T.length >> 1][2]],
    };
  for (const [n, s, x, z, k, p] of [
    ["FL", 1, xF, zF, kF, "chest"],
    ["FR", -1, xF, zF, kF, "chest"],
    ["BL", 1, xB, zB, kB, "hip"],
    ["BR", -1, xB, zB, kB, "hip"],
  ]) {
    b[n] = [p, s * x, H, z];
    b[n + "2"] = [n, s * x, k, z];
  }
  if (d.trunk) {
    b.tr1 = ["head", 0, d.trunk[0][1], d.trunk[0][2]];
    b.tr2 = ["tr1", 0, d.trunk[2][1], d.trunk[2][2]];
  }
  const G = new Skin(b),
    col = d.c,
    bone = (z) => (z < zF * 0.1 - 0.001 ? "hip" : z < d.nk ? "chest" : z < d.hd ? "neck" : "head");
  G.loft(
    S.map(([z, y, w, u, l]) => [0, y, z, w, u, l, bone(z)]),
    d.seg || 22,
    d.sub || 5,
    col,
  );
  const leg = (L, x, z, n, s) =>
    L.map(([y, dz, a, c, o = 0]) => [
      s * (x + o),
      y,
      z + dz,
      a,
      c,
      c,
      y > (n[0] === "F" ? kF : kB) + 0.001 ? n : n + "2",
    ]);
  for (const [n, s] of [
    ["FL", 1],
    ["FR", -1],
  ])
    G.loft(leg(d.legF, xF, zF, n, s), 10, 3, d.cl || col);
  for (const [n, s] of [
    ["BL", 1],
    ["BR", -1],
  ])
    G.loft(leg(d.legB, xB, zB, n, s), 10, 3, d.cl || col);
  G.loft(
    T.map(([w, y, z], i) => [0, y, z, w, d.flat ? 0.012 : w, d.flat ? 0.012 : w, i < T.length >> 1 ? "tail" : "tail2"]),
    7,
    3,
    d.ct || col,
  );
  if (d.trunk)
    G.loft(
      d.trunk.map(([w, y, z], i) => [0, y, z, w, w, w, i < 2 ? "tr1" : "tr2"]),
      10,
      4,
      col,
    );
  d.x?.(G);
  return G.done({ H, kF, kB, L: zF - zB, el: d.el, name: d.n });
}
