// Simple versions of vehicles that are far away.

import * as THREE from "three";
import { makeVehicle } from "./makeVehicle.js";
import { hyp } from "../world/world.js";

const lods = new Map(),
  lodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });

export function lodOf(m) {
  // the whole vehicle as one mesh with painted-on colours, for anything beyond 45 m
  const L = [];
  m.updateMatrix();
  const inv = new THREE.Matrix4();
  const walk = (o, M) => {
    for (const c of o.children) {
      if (c.userData.B || c.userData.lod) continue;
      c.updateMatrix();
      const N = new THREE.Matrix4().multiplyMatrices(M, c.matrix);
      if (c.isMesh && c.userData.lo !== null)
        L.push([{ geometry: c.userData.lo || c.geometry, material: c.material }, N]);
      walk(c, N);
    }
  };
  walk(m, inv);
  const key = L.map(([c]) => c.geometry.id + ":" + (c.material.color?.getHex() ?? 0)).join();
  let g = lods.get(key);
  if (!g) {
    let n = 0,
      q = 0;
    for (const [c] of L) {
      n += c.geometry.attributes.position.count;
      q += c.geometry.index ? c.geometry.index.count : c.geometry.attributes.position.count;
    }
    const p = new Float32Array(n * 3),
      no = new Int8Array(n * 3),
      co = new Uint8Array(n * 3),
      ix = new (n < 65536 ? Uint16Array : Uint32Array)(q);
    let o = 0,
      k = 0;
    const V = new THREE.Vector3(),
      NM = new THREE.Matrix3();
    for (const [c, M] of L) {
      const G = c.geometry,
        a = G.attributes,
        C = c.material.color || { r: 0.5, g: 0.5, b: 0.5 };
      NM.getNormalMatrix(M);
      for (let i = 0; i < a.position.count; i++) {
        V.fromBufferAttribute(a.position, i).applyMatrix4(M);
        p.set([V.x, V.y, V.z], (o + i) * 3);
        V.fromBufferAttribute(a.normal, i).applyMatrix3(NM).normalize();
        no.set([V.x * 127, V.y * 127, V.z * 127], (o + i) * 3);
        const sh = a.color ? a.color.getX(i) * 255 : 255;
        co.set([C.r * sh, C.g * sh, C.b * sh], (o + i) * 3);
      }
      if (G.index) for (let i = 0; i < G.index.count; i++) ix[k++] = o + G.index.getX(i);
      else for (let i = 0; i < a.position.count; i++) ix[k++] = o + i;
      o += a.position.count;
    }
    g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(no, 3, true));
    g.setAttribute("color", new THREE.BufferAttribute(co, 3, true));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.computeBoundingSphere();
    lods.set(key, g);
  }
  const r = new THREE.Mesh(g, lodMat);
  r.userData.lod = 1;
  r.matrixAutoUpdate = false;
  m.add(r);
  return r;
}

function lighter(g, c) {
  // the same shape with far fewer points: points in one small cell of the same colour become one
  const P = g.attributes.position,
    N = g.attributes.normal,
    C = g.attributes.color,
    I = g.index,
    map = new Map(),
    to = new Int32Array(P.count),
    S = [];
  for (let i = 0; i < P.count; i++) {
    const k =
      [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v / c)).join() +
      "|" +
      [C.getX(i), C.getY(i), C.getZ(i)].map((v) => Math.round(v * 3)).join();
    let q = map.get(k);
    if (q === undefined) {
      map.set(k, (q = S.length));
      S.push([0, 0, 0, 0, 0, 0, C.getX(i), C.getY(i), C.getZ(i), 0]);
    }
    const s = S[q];
    s[0] += P.getX(i);
    s[1] += P.getY(i);
    s[2] += P.getZ(i);
    s[3] += N.getX(i);
    s[4] += N.getY(i);
    s[5] += N.getZ(i);
    s[9]++;
    to[i] = q;
  }
  const ix = [],
    seen = new Set();
  for (let t = 0; t < I.count; t += 3) {
    const a = to[I.getX(t)],
      b = to[I.getX(t + 1)],
      d = to[I.getX(t + 2)];
    if (a === b || b === d || a === d) continue;
    const k = [a, b, d].sort((x, y) => x - y).join();
    if (seen.has(k)) continue;
    seen.add(k);
    ix.push(a, b, d);
  }
  const p = new Float32Array(S.length * 3),
    n = new Float32Array(S.length * 3),
    q = new Float32Array(S.length * 3);
  S.forEach((s, i) => {
    const l = Math.hypot(s[3], s[4], s[5]) || 1;
    p.set([s[0] / s[9], s[1] / s[9], s[2] / s[9]], i * 3);
    n.set([s[3] / l, s[4] / l, s[5] / l], i * 3);
    q.set([s[6], s[7], s[8]], i * 3);
  });
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.BufferAttribute(p, 3));
  o.setAttribute("normal", new THREE.BufferAttribute(n, 3));
  o.setAttribute("color", new THREE.BufferAttribute(q, 3));
  o.setIndex(ix);
  o.computeBoundingSphere();
  return o;
}

function plainBike(sc) {
  // for 45 m and beyond: two wheels, frame, tank, seat, fork and bars, about ninety triangles, whole at any distance
  const L = [],
    B = [0.012, 0.013, 0.015],
    P = [1, 0, 1],
    G = [0.3, 0.3, 0.32],
    add = (g, c) => {
      g = g.index ? g.toNonIndexed() : g;
      L.push([g, c]);
    },
    box = (x, y, z, w, h, d, c, rx = 0) => add(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c),
    R = sc ? 0.24 : 0.31;
  for (const z of [0.64, -0.62]) {
    add(new THREE.CylinderGeometry(R, R, 0.09, 9, 1).rotateZ(Math.PI / 2).translate(0, R, z), B);
    add(new THREE.CylinderGeometry(R * 0.55, R * 0.55, 0.1, 7, 1).rotateZ(Math.PI / 2).translate(0, R, z), G);
  }
  if (sc) {
    box(0, 0.55, -0.45, 0.32, 0.42, 0.7, P);
    box(0, 0.62, 0.42, 0.3, 0.56, 0.1, P, -0.2);
    box(0, 0.3, 0.1, 0.3, 0.08, 0.5, P);
    box(0, 0.8, -0.4, 0.27, 0.09, 0.66, B);
    box(0, 0.98, 0.46, 0.3, 0.16, 0.14, P);
  } else {
    box(0, 0.84, 0.16, 0.25, 0.2, 0.46, P);
    box(0, 0.82, -0.36, 0.23, 0.1, 0.62, B);
    box(0, 0.5, 0.02, 0.22, 0.3, 0.4, G);
    box(0, 0.8, -0.7, 0.17, 0.1, 0.26, P, 0.3);
    box(0, 0.92, 0.58, 0.16, 0.17, 0.12, G);
  }
  box(0, 0.7, 0.55, 0.06, 0.72, 0.06, G, -0.35);
  box(0, 1.04, 0.46, 0.62, 0.04, 0.04, B);
  const n = L.reduce((a, [g]) => a + g.attributes.position.count, 0),
    p = new Float32Array(n * 3),
    q = new Float32Array(n * 3),
    c = new Float32Array(n * 3);
  let i = 0;
  for (const [g, C] of L) {
    p.set(g.attributes.position.array, i * 3);
    q.set(g.attributes.normal.array, i * 3);
    for (let j = 0; j < g.attributes.position.count; j++) c.set(C, (i + j) * 3);
    i += g.attributes.position.count;
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.BufferAttribute(p, 3));
  o.setAttribute("normal", new THREE.BufferAttribute(q, 3));
  o.setAttribute("color", new THREE.BufferAttribute(c, 3));
  o.setIndex([...Array(n).keys()]);
  return o;
}

export function parkedBikes(view, w) {
  // parked motorbikes and scooters in front of shops. Near ones are whole, further ones simple, far ones a few shapes: six draw calls for the town
  const seen = new Set(),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    V = new THREE.Vector3(),
    One = new THREE.Vector3(1, 1, 1),
    E = new THREE.Euler(),
    C = new THREE.Color(),
    T = [
      [0.42, 0.02, 0.03],
      [0.012, 0.013, 0.016],
      [0.02, 0.09, 0.34],
      [0.6, 0.6, 0.6],
      [0.32, 0.34, 0.36],
      [0.012, 0.013, 0.016],
      [0.5, 0.1, 0.01],
    ],
    PAINTS = new Set([0xb5202a, 0x15171a, 0x1d4fa0, 0xd0d2d4, 0xb9c4cb, 0x7a1f2b, 0x20242a, 0x2d6f8f, 0xe9e6dc]),
    CAP = [10, 40, 140],
    FAR = [15, 45, 125];
  let I = null,
    last = [1e9, 0];
  const make = () => {
    const pm = lodMat.clone();
    pm.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        "#include <color_vertex>",
        "#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n vColor.xyz=color.r>.8&&color.g<.2&&color.b>.8?instanceColor.xyz:color.xyz;\n#endif",
      );
    };
    pm.customProgramCacheKey = () => "parked";
    I = [
      ["bike", 3],
      ["scooter", 5],
    ].map(([k, sd]) => {
      const v = makeVehicle(k, sd);
      v.traverse((o) => {
        if (o.isMesh && PAINTS.has(o.material.color?.getHex())) {
          o.material = o.material.clone();
          o.material.color.setHex(0xff00ff);
        }
      });
      const g = lodOf(v).geometry;
      return [0.03, 0.085, 0].map((c, n) => {
        const m = new THREE.InstancedMesh(c ? lighter(g, c) : plainBike(k === "scooter"), pm, CAP[n]);
        m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP[n] * 3), 3);
        m.castShadow = n === 0;
        m.receiveShadow = n === 0;
        m.frustumCulled = false;
        m.count = 0;
        view.scene.add(m);
        return m;
      });
    });
    view.parkTri = I.map((q) => q.map((m) => m.geometry.index.count / 3));
  };
  view.parked = (g, L, O, key) => {
    g.userData.bikes = L;
    for (const p of L) if (!seen.has(key)) w.addPost(p[0], p[2], 0.42);
    seen.add(key);
    last[0] = 1e9;
  };
  view.parkStep = (x, z) => {
    if (hyp(x - last[0], z - last[1]) < 2.5) return;
    last = [x, z];
    if (!I) make();
    const N = [
        [0, 0, 0],
        [0, 0, 0],
      ],
      S = [];
    for (const g of view.nearC.values())
      for (const p of g.userData.bikes || []) {
        const d = hyp(p[0] - x, p[2] - z);
        if (d < FAR[2]) S.push([d, p]);
      }
    S.sort((a, b) => a[0] - b[0]);
    const c = view.cam.position;
    for (const [d, [X, y, z_, a, r]] of S) {
      const t = r < 0.62 ? 0 : 1;
      let n = d < FAR[0] ? 0 : d < FAR[1] ? 1 : 2;
      while (n < 3 && N[t][n] >= CAP[n]) n++;
      if (n > 2) continue;
      const m = I[t][n],
        i = N[t][n]++;
      Q.setFromEuler(E.set(0, a, 0.13, "YXZ"));
      m.setMatrixAt(i, M.compose(V.set(X, y + 0.02, z_), Q, One));
      m.setColorAt(i, C.setRGB(...T[((r * 97) % T.length) | 0], THREE.LinearSRGBColorSpace));
    }
    void c;
    I.forEach((q, t) =>
      q.forEach((m, n) => {
        m.count = N[t][n];
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      }),
    );
  };
}
