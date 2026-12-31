// Parts that the hand-built landmarks share.

import * as THREE from "three";
import { clock, night, power } from "../render/sharedUniforms.js";
import { mirrors } from "../render/shiny.js";
import { fitted } from "./materials.js";
import { haloMat } from "./streetLamps.js";
import { TAU, clamp, lerp, rngOf } from "./world.js";

export const V3 = THREE.Vector3,
  box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n),
  ball = (a, b, c, n = 16) => new THREE.SphereGeometry(1, n, (n * 0.7) | 0).scale(a, b, c),
  tube = (P, r, n = 24, m = 8) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new V3(...p))), n, r, m);

const mk = (rough, metal = 0, o = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, ...o });

const MAT = {
  matte: mk(0.92),
  satin: mk(0.5),
  gloss: mk(0.16),
  gold: mirrors(mk(0.34, 1)),
  metal: mirrors(mk(0.4, 1)),
  leaf: null,
  glass: new THREE.MeshStandardMaterial({ color: 0x1d3038, roughness: 0.08 }),
  lamp: new THREE.MeshBasicMaterial({ color: 0xffffff }),
};

/** The picture of leaves of the trees; the vegetation puts it here. */
export const leafPicture = { value: null };

const bush = () =>
  (MAT.leaf ||= (() => {
    const m = new THREE.MeshStandardMaterial({
      map: leafPicture.value,
      alphaTest: 0.4,
      vertexColors: true,
      roughness: 0.75,
      side: THREE.DoubleSide,
      shadowSide: THREE.DoubleSide,
    });
    // the picture gives the shape and the light and dark of the leaves, the plant its own colour: green, or red for a bougainvillea
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        "#include <map_fragment>",
        "vec4 leaf=texture2D(map,vMapUv); diffuseColor*=vec4(vec3(dot(leaf.rgb,vec3(.3,.6,.1))*5.6),leaf.a);",
      );
    };
    return m;
  })());

export class Build {
  // collects painted parts and joins them, one mesh for each kind of surface
  constructor() {
    this.L = {};
  }
  add(k, g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    g = g.index ? g.toNonIndexed() : g.clone();
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new V3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")),
        new V3(s, s, s),
      ),
    );
    const c = new THREE.Color(col);
    (this.L[k] ||= []).push([g, c]);
    return this;
  }
  ring(k, n, f) {
    for (let i = 0; i < n; i++) f((i / n) * TAU, i);
    return this;
  }
  done(G, shadow = true) {
    for (const k in this.L) {
      const L = this.L[k],
        n = L.reduce((a, [g]) => a + g.attributes.position.count, 0),
        p = new Float32Array(n * 3),
        q = new Float32Array(n * 3),
        u = new Float32Array(n * 2),
        c = new Float32Array(n * 3);
      let i = 0;
      for (const [g, C] of L) {
        const m = g.attributes.position.count;
        p.set(g.attributes.position.array, i * 3);
        q.set(g.attributes.normal.array, i * 3);
        if (g.attributes.uv) u.set(g.attributes.uv.array, i * 2);
        const own = g.attributes.color;
        for (let j = 0; j < m; j++)
          c.set(own ? [own.getX(j) * C.r, own.getY(j) * C.g, own.getZ(j) * C.b] : [C.r, C.g, C.b], (i + j) * 3);
        i += m;
      }
      const o = new THREE.BufferGeometry();
      o.setAttribute("position", new THREE.BufferAttribute(p, 3));
      o.setAttribute("normal", new THREE.BufferAttribute(q, 3));
      o.setAttribute("uv", new THREE.BufferAttribute(u, 2));
      o.setAttribute("color", new THREE.BufferAttribute(c, 3));
      const M = new THREE.Mesh(o, k === "leaf" ? bush() : MAT[k]);
      M.castShadow = shadow && k !== "lamp";
      M.receiveShadow = true;
      G.add(M);
    }
    return G;
  }
}

export const canvas = (w, h, f) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  f(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(fitted(c));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

export const sign = (w, h, lines, bg, fg = "#fff", px = 512) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      roughness: 0.6,
      map: canvas(px, Math.round((px * h) / w), (g, W, H) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, W, H);
        g.fillStyle = fg;
        g.textAlign = "center";
        g.textBaseline = "middle";
        lines.forEach((t, i) => {
          let f = (H / lines.length) * 0.66;
          do g.font = `bold ${f}px 'Noto Sans Devanagari','Mangal',sans-serif`;
          while (g.measureText(t).width > W * 0.92 && (f -= 2) > 8);
          g.fillText(t, W / 2, (H * (i + 0.53)) / lines.length);
        });
      }),
    }),
  );

// real light at night: a pool on the ground for every lamp, a glow round every head
export function lit(S, G, view, L) {
  const p = [],
    c = [];
  for (const [x, z, y, warm] of L) {
    view.lamps.push({ x, z, k: warm ? 0 : 1 });
    p.push(x - G.position.x, y - G.position.y, z - G.position.z);
    c.push(...(warm ? [1, 0.84, 0.6] : [0.86, 0.93, 1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  S.glow = new THREE.Points(g, haloMat(3.2, true));
  S.glow.frustumCulled = false;
  G.add(S.glow);
}

export const shine = (S) => {
  const on = night.value * power.value;
  S.glow.material.opacity = on;
  S.glow.visible = on > 0.05;
  MAT.lamp.color.setScalar(lerp(0.62, 1.7, on));
};

/** A round plant or the crown of a small tree: sprigs of leaves all round, and something dark in the middle. */
export const clump = (r, seed) => {
  const R = rngOf((seed * 97 + 13) | 0 || 5),
    P = [],
    N = [],
    C = [],
    U = [],
    v = new V3(),
    e = new V3(),
    f = new V3(),
    face = new V3(),
    bump = (v) => 1 + Math.sin(v.x * 5 + seed) * Math.sin(v.y * 6 + seed * 2) * Math.sin(v.z * 5.5) * 0.14,
    half = r < 0.35 ? 0.4 * r + 0.03 : 0.12 + r * 0.17, // half the size of a sprig
    n = clamp((r / half) ** 2 * 13, 40, 420) | 0;
  if (r < 1) {
    const g = new THREE.IcosahedronGeometry(r * 0.72, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      P.push(v.x, v.y, v.z);
      v.normalize();
      N.push(v.x, v.y, v.z);
      C.push(0.12, 0.12, 0.12);
      U.push(0.875, 0.25); // bark
    }
  }
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 1.9,
      q = Math.sqrt(1 - y * y),
      a = i * 2.39996,
      deep = i % 3 ? 0.86 + R() * 0.12 : 0.5 + R() * 0.3,
      t = R() * TAU,
      k = bump(v.set(Math.cos(a) * q, y, Math.sin(a) * q)) * deep * r,
      s = (0.5 + 0.55 * clamp(y * 0.6 + 0.5, 0, 1)) * (0.8 + R() * 0.4) * deep,
      l = half * (0.8 + R() * 0.45);
    face.set(v.x + R() - 0.5, v.y + R() - 0.3, v.z + R() - 0.5).normalize();
    e.set(-face.z, 0.01, face.x).normalize();
    f.crossVectors(face, e);
    const at = (a, b) => {
      const c = Math.cos(t) * a - Math.sin(t) * b,
        d = Math.sin(t) * a + Math.cos(t) * b;
      P.push(v.x * k + (e.x * c + f.x * d) * l, v.y * k + (e.y * c + f.y * d) * l, v.z * k + (e.z * c + f.z * d) * l);
      N.push(v.x, v.y * 0.8 + 0.2, v.z);
      C.push(s, s, s);
      U.push(a > 0 ? 0.244 : 0.006, b > 0 ? 0.994 : 0.506);
    };
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) at(a, b); // prettier-ignore
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  o.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  o.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  o.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
  return o;
};

export function flagTexture() {
  // drawn by the rule in the constitution of Nepal
  return canvas(512, 640, (g, W, H) => {
    const k = 150,
      X = (x) => 22 + x * k,
      Y = (y) => H - 22 - y * k,
      a = 3 - 3 / Math.SQRT2,
      e = 3 / Math.SQRT2;
    g.clearRect(0, 0, W, H);
    g.beginPath();
    for (const [x, y] of [
      [0, 0],
      [3, 0],
      [a, e],
      [3, e],
      [0, 4],
    ])
      g.lineTo(X(x), Y(y));
    g.closePath();
    g.lineJoin = "miter";
    g.lineWidth = 30;
    g.strokeStyle = "#0a3a8c";
    g.stroke();
    g.fillStyle = "#dc143c";
    g.fill();
    g.fillStyle = "#fff";
    const star = (x, y, r, R, n, from = 0, to = TAU) => {
      g.beginPath();
      for (let i = 0; i <= n * 2; i++) {
        const A = from + ((to - from) * i) / (n * 2),
          q = i % 2 ? R : r;
        g.lineTo(X(x) + Math.cos(A) * q * k, Y(y) - Math.sin(A) * q * k);
      }
      g.closePath();
      g.fill();
    };
    star(0.76, 1.02, 0.36, 0.56, 12);
    g.beginPath();
    g.arc(X(0.76), Y(1.02), 0.37 * k, 0, 7);
    g.fill();
    g.save();
    g.beginPath();
    g.arc(X(0.76), Y(2.78), 0.46 * k, 0, 7);
    g.arc(X(0.76), Y(2.94), 0.43 * k, 0, 7, true);
    g.fill("evenodd");
    g.restore();
    g.fillStyle = "#dc143c";
    g.fillRect(X(0.2), Y(3.5), 1.14 * k, 0.5 * k);
    g.fillStyle = "#fff";
    star(0.76, 2.62, 0.17, 0.29, 8, 0, Math.PI);
  });
}

export function flag(h, seed = 0) {
  // a real cloth: held at the pole, waves run outwards and grow, the free corner hangs in a light wind
  const w = (h * 512) / 640,
    g = new THREE.PlaneGeometry(w, h, 30, 22).translate(w / 2, 0, 0),
    m = new THREE.MeshStandardMaterial({ map: flagTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = clock;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uT; vec3 wave(vec3 p){ float u=p.x/" +
          w.toFixed(3) +
          ",gust=.55+.45*sin(uT*.37+" +
          seed.toFixed(1) +
          ")*sin(uT*.23+1.),a=u*(.35+.75*u); float ph=u*7.5-uT*(3.2+1.6*gust)+p.y*.35; float z=(sin(ph)*.5+sin(ph*1.9+p.y*.8)*.2)*a*" +
          (h * 0.16).toFixed(3) +
          "; float drop=(1.-gust)*u*u*" +
          (h * 0.42).toFixed(3) +
          "+u*u*" +
          (h * 0.05).toFixed(3) +
          "; return vec3(p.x*(1.-.1*a-.22*(1.-gust)*u),p.y-drop,z); }",
      )
      .replace(
        "#include <beginnormal_vertex>",
        "vec3 w0=wave(position),wx=wave(position+vec3(.08,0.,0.))-w0,wy=wave(position+vec3(0.,.08,0.))-w0; vec3 objectNormal=normalize(cross(wx,wy));",
      )
      .replace("#include <begin_vertex>", "vec3 transformed=w0;");
  };
  const o = new THREE.Mesh(g, m);
  o.castShadow = true;
  o.customDepthMaterial = new THREE.MeshDepthMaterial({ map: m.map, alphaTest: 0.5, side: THREE.DoubleSide });
  o.customDepthMaterial.onBeforeCompile = (s) => {
    s.uniforms.uT = clock;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uT;")
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed=position; { float u=position.x/" +
          w.toFixed(3) +
          "; transformed.y-=u*u*.6; transformed.z+=sin(u*7.5-uT*3.6)*u*.5; }",
      );
  };
  return o;
}

export const spray = (n, src) => {
  // real ballistic drops: every drop leaves its nozzle with its own speed and falls with gravity
  const p = new Float32Array(n * 6),
    a = new Float32Array(n * 8),
    k = new Float32Array(n * 2),
    r = rngOf(77);
  for (let i = 0; i < n; i++) {
    const [x, y, z, vx, vy, vz] = src(r, i),
      s = r();
    for (const j of [0, 1]) {
      p.set([x, y, z], (i * 2 + j) * 3);
      a.set([vx, vy, vz, s], (i * 2 + j) * 4);
      k[i * 2 + j] = j;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("v", new THREE.BufferAttribute(a, 4));
  g.setAttribute("k", new THREE.BufferAttribute(k, 1));
  const u = { uT: clock, uC: { value: new THREE.Color(1, 1, 1) } },
    m = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: u,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
        vertexShader:
          "attribute vec4 v; attribute float k; uniform float uT; varying float a; void main(){ float T=(v.y+sqrt(v.y*v.y+19.62*max(position.y-.42,.02)))/9.81; float t=fract(uT/T*.98+v.w*7.)*T; t=max(t-k*.028,0.); vec3 p=position+vec3(v.x*t,v.y*t-4.905*t*t,v.z*t); a=(.55+.45*fract(v.w*91.))*(1.-k*.6); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }",
        fragmentShader:
          "varying float a; uniform vec3 uC; void main(){ gl_FragColor=vec4(uC,a*.6);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      }),
    );
  m.frustumCulled = false;
  m.renderOrder = 6;
  m.userData.u = u;
  return m;
};
