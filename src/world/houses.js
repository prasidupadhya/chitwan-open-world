// Houses, near with every window and far as simple blocks.

import * as THREE from "three";
import * as SHOP from "./bazaar.js";
import { roadMat } from "../render/filmLook.js";
import { ormOf } from "../render/ormMap.js";
import { lights, look, night, power } from "../render/sharedUniforms.js";
import { K, OPEN, isShop, isShut, litPatch, mat4, mats, uvCell } from "./facadeTextures.js";
import { C, NOP, PAINT, arr, canvas, roofTint, surf, tex } from "./materials.js";
import { Geo, onGPU } from "./meshBuilder.js";
import { CHUNK, TAU, TL, clamp, hyp, lerp, rngOf } from "./world.js";

export const Houses = {
  makeMats() {
    const grain = tex(
      canvas(512, 512, (g) => {
        const r = rngOf(11);
        g.fillStyle = "#77777a";
        g.fillRect(0, 0, 512, 512);
        mat4(g, 0, 0, 0, 512, 512);
        if (!mats)
          for (let i = 0; i < 34000; i++) {
            const v = 70 + r() * 110;
            g.fillStyle = `rgba(${v},${v},${v * 0.98},.55)`;
            const s = 0.8 + r() * 1.8;
            g.fillRect(r() * 512, r() * 512, s, s);
          }
        for (let i = 0; i < 5; i++) {
          g.fillStyle = `rgba(58,58,62,${0.12 + r() * 0.16})`;
          g.fillRect(r() * 420, r() * 420, 30 + r() * 80, 24 + r() * 60);
        }
        g.lineCap = "round";
        for (let i = 0; i < (mats ? 4 : 12); i++) {
          g.strokeStyle = `rgba(38,38,42,${0.35 + r() * 0.3})`;
          g.lineWidth = 0.8 + r() * 1.2;
          g.beginPath();
          let x = r() * 512,
            y = r() * 512,
            a = r() * TAU;
          g.moveTo(x, y);
          for (let k = 0; k < 16; k++) {
            a += (r() - 0.5) * 1.3;
            g.lineTo((x += Math.cos(a) * 14), (y += Math.sin(a) * 14));
          }
          g.stroke();
        }
      }),
      true,
    );
    this.asphalt = roadMat(
      surf({
        vertexColors: true,
        map: grain,
        bumpMap: grain,
        bumpScale: 1.1,
        roughness: 0.95,
        roughnessMap: look.pbr ? this.gfx.own(ormOf(grain.image, 0.72)) : null,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -6,
      }),
      0,
    );
    const soil = tex(
      canvas(256, 256, (g) => {
        const r = rngOf(12);
        g.fillStyle = "#a08c72";
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 6000; i++) {
          const v = r() * 70 - 35;
          g.fillStyle = `rgba(${150 + v},${130 + v},${105 + v},.6)`;
          const s = 1 + r() * 3;
          g.fillRect(r() * 256, r() * 256, s, s);
        }
      }),
      true,
    );
    this.dirtMat = roadMat(
      surf({
        vertexColors: true,
        map: soil,
        bumpMap: soil,
        bumpScale: 1.8,
        roughness: 1,
        roughnessMap: look.pbr ? this.gfx.own(ormOf(soil.image, 0.86)) : null,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -1.5,
        polygonOffsetUnits: -5,
      }),
      1,
    );
    this.markMat = surf({
      vertexColors: true,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -10,
    });
    const con = tex(
      canvas(256, 256, (g) => {
        const r = rngOf(8);
        g.fillStyle = "#cfcac0";
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 900; i++) {
          const v = r() * 60 - 30;
          g.fillStyle = `rgba(${190 + v},${184 + v},${172 + v},.22)`;
          g.beginPath();
          g.ellipse(r() * 256, r() * 256, 4 + r() * 24, 3 + r() * 16, r() * 3, 0, 7);
          g.fill();
        }
        for (let i = 0; i < 2600; i++) {
          const v = 120 + r() * 100;
          g.fillStyle = `rgba(${v},${v},${v},.3)`;
          g.fillRect(r() * 256, r() * 256, 1.5, 1.5);
        }
      }),
      true,
    );
    this.roofMat = surf({ map: con, vertexColors: true, roughness: 0.9 });
    const face = canvas(128, 128, (g) => {
        g.fillStyle = "#f3efe6";
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = "#cfc9bd";
        g.fillRect(0, 0, 128, 7);
        g.fillStyle = "#3c4a52";
        g.fillRect(34, 36, 60, 52);
        g.fillStyle = "#e9e5da";
        g.fillRect(62, 36, 4, 52);
      }),
      lit = canvas(128, 128, (g) => {
        g.fillStyle = "#000";
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = "#ffc978";
        g.fillRect(36, 38, 56, 48);
      });
    const m = (this.farMat = surf({
      map: tex(face, true),
      emissive: 0xffffff,
      emissiveMap: tex(lit, true),
      emissiveIntensity: 0.8,
    }));
    m.onBeforeCompile = (s) => {
      s.uniforms.uNight = night;
      s.uniforms.uPow = power;
      s.uniforms.uUp = lights;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 iA,iB,iW,iR; varying vec4 vK;")
        .replace(
          "#include <uv_vertex>",
          "float cr=cos(iA.w),sr=sin(iA.w); mat3 ro=mat3(cr,0.,sr,0.,1.,0.,-sr,0.,cr); float low=1.2+iR.w*25.5; vec3 sz=vec3(iB.x,iB.y+low,iB.z); float top=step(.5,normal.y); vec2 rep=vec2(max(1.,floor((abs(normal.x)>.5?sz.z:sz.x)/3.4+.5)),max(1.,floor(iB.y/3.1+.5))); vec2 fuv=top>.5?vec2(.5,.95):vec2(uv.x,(uv.y*sz.y-low)/iB.y)*rep; vMapUv=vEmissiveMapUv=fuv; vK=vec4(top>.5?iR.rgb:iW.rgb,(1.-top)*iB.w);",
        )
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal=ro*normal;")
        .replace(
          "#include <begin_vertex>",
          "vec3 transformed=ro*((position+vec3(0.,.5,0.))*sz)+vec3(iA.x,iA.y-low,iA.z);",
        );
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec4 vK; uniform float uNight,uPow,uUp;")
        .replace("#include <color_fragment>", "diffuseColor.rgb*=vK.rgb;")
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vK.a*uNight*uPow*step(vK.a,.5+.51*uUp);",
        );
    };
    m.customProgramCacheKey = () => "farb";
    this.cube = new THREE.BoxGeometry(1, 1, 1);
  },

  // ---------- buildings ----------
  roofGeo(G, b, y, uvf, t) {
    const n = b.p.length / 2,
      k = G.n;
    for (let i = 0; i < n; i++) {
      const u = uvf(b.p[i * 2], b.p[i * 2 + 1]);
      G.v(b.p[i * 2], y, b.p[i * 2 + 1], 0, 1, 0, u[0], u[1], t[0], t[1], t[2]);
    }
    if (n === 4) {
      G.t(k, k + 1, k + 2);
      G.t(k, k + 2, k + 3);
      return;
    }
    const pts = [];
    for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(b.p[i * 2], b.p[i * 2 + 1]));
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const [a, c, d] = t,
        A = pts[a],
        B = pts[c],
        D = pts[d],
        up = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x);
      up < 0 ? G.t(k + a, k + c, k + d) : G.t(k + a, k + d, k + c);
    }
  },

  style(b) {
    const r = rngOf(b.i * 7919 + 13),
      [R, , B] = b.col,
      blueRoof = B > R + 14,
      redRoof = R > B + 34;
    let k = r(),
      s;
    const big = b.area > 420;
    if (big && b.f >= 3 && k < 0.35) s = "glass";
    else if (b.f === 1 && b.area < 150 && (k < 0.38 || (blueRoof && k < 0.6))) s = "tin";
    else if (b.f === 1 && b.area < 110 && !blueRoof && !this.w.wardAt(b.cx, b.cz) && k < 0.58) s = "mud";
    else if (k < 0.2) s = "brick";
    else s = "paint";
    const col = arr(PAINT[(r() * PAINT.length) | 0]);
    if (b.rgb) return { r, s: "paint", col: arr(C(b.rgb)), gable: false };
    return {
      r,
      s,
      col:
        s === "tin"
          ? [0.8, 0.84, 0.86]
          : s === "brick"
            ? [1, 0.97, 0.94]
            : s === "mud"
              ? [0.72 + r() * 0.1, 0.56 + r() * 0.06, 0.4]
              : col,
      gable: b.f === 1 && b.p.length === 8 && b.area < 170 && (s === "tin" || s === "mud" || redRoof || blueRoof),
    };
  },

  farTile(T, g) {
    // one instanced box per house: 48 bytes each
    let n = 0;
    for (const L of T.chunks.values()) n += L.length;
    if (!n) return;
    const O = [T.a * TL + 512, this.w.ground(T.a * TL + 512, -(T.b * TL + 512)), -(T.b * TL + 512)],
      A = new Float32Array(n * 4),
      B = new Float32Array(n * 4),
      W = new Uint8Array(n * 4),
      R = new Uint8Array(n * 4);
    let i = 0;
    T.rng = new Map();
    for (const [k, L] of T.chunks) {
      T.rng.set(k, [i, L.length]);
      for (const b of L) {
        const p = b.p,
          m = p.length;
        let bl = 0,
          a = 0;
        for (let j = 0; j < m; j += 2) {
          const q = (j + 2) % m,
            dx = p[q] - p[j],
            dz = p[q + 1] - p[j + 1],
            l = dx * dx + dz * dz;
          if (l > bl) {
            bl = l;
            a = Math.atan2(dz, dx);
          }
        }
        const c = Math.cos(a),
          s = Math.sin(a);
        let u0 = 1e9,
          u1 = -1e9,
          v0 = 1e9,
          v1 = -1e9;
        for (let j = 0; j < m; j += 2) {
          const u = p[j] * c + p[j + 1] * s,
            v = -p[j] * s + p[j + 1] * c;
          u0 = Math.min(u0, u);
          u1 = Math.max(u1, u);
          v0 = Math.min(v0, v);
          v1 = Math.max(v1, v);
        }
        const uc = (u0 + u1) / 2,
          vc = (v0 + v1) / 2,
          f = Math.sqrt(clamp(b.area / ((u1 - u0) * (v1 - v0) || 1), 0.4, 1)),
          st = this.style(b),
          rt = roofTint(b, st),
          o = i * 4;
        A[o] = uc * c - vc * s - O[0];
        A[o + 1] = b.y - O[1];
        A[o + 2] = uc * s + vc * c - O[2];
        A[o + 3] = a;
        B[o] = b.home ? 0 : (u1 - u0) * f;
        B[o + 1] = b.h;
        B[o + 2] = (v1 - v0) * f;
        B[o + 3] = st.r() < 0.6 ? 0.5 + st.r() * 0.5 : 0;
        for (let q = 0; q < 3; q++) {
          W[o + q] = clamp(st.col[q] * 255, 0, 255);
          R[o + q] = clamp(rt[q] * 255, 0, 255);
        }
        R[o + 3] = Math.min(255, b.base * 10); // the stone base on a slope, in 0.1 m
        i++;
      }
    }
    const q = new THREE.InstancedBufferGeometry();
    for (const k of ["position", "normal", "uv"]) q.setAttribute(k, this.cube.attributes[k]);
    q.setIndex(this.cube.index);
    q.setAttribute("iA", new THREE.InstancedBufferAttribute(A, 4));
    q.setAttribute("iB", (T.iB = new THREE.InstancedBufferAttribute(B, 4)));
    q.setAttribute("iW", new THREE.InstancedBufferAttribute(W, 4, true));
    q.setAttribute("iR", new THREE.InstancedBufferAttribute(R, 4, true));
    q.instanceCount = n;
    for (const k of ["iA", "iW", "iR"]) onGPU({ attributes: { a: q.attributes[k] } });
    q.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 760);
    T.w0 = Float32Array.from({ length: n }, (_, k) => B[k * 4]);
    const m = new THREE.Mesh(q, this.farMat);
    m.position.set(...O);
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
    for (const k of T.chunks.keys()) if (this.nearC.has(k)) this.hideFar(k, 0);
  },

  /** The door you can use in the front wall of a house: its shop, and how far along the wall it is (0 to 1). */
  doorOf(p, front, n) {
    const ax = p[front],
      az = p[front + 1],
      ux = p[(front + 2) % n] - ax,
      uz = p[(front + 3) % n] - az,
      l2 = ux * ux + uz * uz;
    for (const [name, kind, x, north] of this.w.W.doors) {
      const t = ((x - ax) * ux + (-north - az) * uz) / l2;
      if (t >= 0 && t <= 1 && hyp(x - ax - ux * t, -north - az - uz * t) < 1.6) return { name, kind, t };
    }
    return null;
  },

  hideFar(key, on) {
    for (const T of this.tilesOn.values()) {
      const r = T.rng?.get(key);
      if (!r) continue;
      for (let i = r[0]; i < r[0] + r[1]; i++) T.iB.array[i * 4] = on ? T.w0[i] : 0;
      T.iB.needsUpdate = true;
    }
  },

  *nearJob(key, L) {
    // built a few houses at a time so riding stays smooth
    let cnt = 0;
    const w = this.w,
      [ci, cj] = key.split("_").map(Number),
      O = [(ci + 0.5) * CHUNK, L[0].y, (cj + 0.5) * CHUNK],
      G = new Geo(O),
      Rf = new Geo(O),
      Tg = new Geo(O),
      X = uvCell(K.SOLID),
      signs = [],
      park = [],
      solid = [],
      posts = [],
      apr = [],
      Pv = new Geo(O),
      town = Math.abs(O[0]) < 2048 && Math.abs(O[2]) < 2560,
      ti = (ci + 8) >> 1,
      tj = (cj + 10) >> 1,
      uvr = town
        ? (x, z) => [(x + 2048) / 512 - ti, 1 - ((z + 2560) / 512 - tj)]
        : (x, z) => [(x - O[0]) * 0.09, (z - O[2]) * 0.09];
    for (const b of L) {
      if (!(++cnt % 5)) yield;
      if (b.home) continue;
      const st = this.style(b),
        { r, s, col } = st,
        n = b.p.length,
        FH = (b.h - (b.shop ? 0.3 : 0)) / b.f,
        front = b.front * 2,
        parapet = !st.gable && s !== "tin" && s !== "mud" ? 0.85 : 0,
        wk = s === "brick" ? K.BRICK : s === "tin" ? K.TIN : K.PLAIN,
        mud = s === "mud",
        wins =
          s === "brick"
            ? [K.BRICKWIN]
            : s === "glass"
              ? [K.CURTAIN]
              : s === "tin"
                ? [K.TIN, K.TIN, K.WIN]
                : s === "mud"
                  ? [K.PLAIN, K.WIN]
                  : [[K.WIN], [K.WIN2], [K.WINAC, K.WIN], [K.WIN, K.WIN2]][(r() * 4) | 0],
        hasBalc = b.f > 1 && s === "paint" && r() < 0.72,
        occ = 0.35 + r() * 0.5,
        RC = roofTint(b, st, town);
      let sg = b.signs,
        shop = b.shop;
      {
        const fj = (front + 2) % n,
          fx = (b.p[front] + b.p[fj]) / 2,
          fz = (b.p[front + 1] + b.p[fj + 1]) / 2,
          fl = hyp(b.p[fj] - b.p[front], b.p[fj + 1] - b.p[front + 1]),
          q = !shop && !mud && s !== "tin" && fl > 3.4 && w.nearestRoad(fx, fz, 3),
          z = ((b.i * 7919) >>> 3) % 100;
        if (q && q.d < (q.r.kind ? 24 : 40) && (sg || z < [92, 86, 58, 20][q.r.kind])) shop = 2;
      }
      const door = this.doorOf(b.p, front, n);
      if (door) shop ||= 2;
      for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n,
          ax = b.p[i],
          az = b.p[i + 1],
          bx = b.p[j],
          bz = b.p[j + 1],
          l = hyp(bx - ax, bz - az);
        if (l < 0.25) continue;
        const ux = (bx - ax) / l,
          uz = (bz - az) / l,
          nn = [-uz, 0, ux],
          isF = i === front,
          bays = l < 1.6 ? 1 : Math.max(1, Math.round(l / 3.3)),
          P = (t, y, o = 0) => [ax + ux * t + nn[0] * o, y, az + uz * t + nn[2] * o];
        G.quad(P(0, b.y - b.base - 1.6), P(l, b.y - b.base - 1.6), P(l, b.y), P(0, b.y), nn, X, [0.5, 0.48, 0.45]);
        const U = [];
        if (isF && shop && (door || !(s === "glass" && b.shop))) {
          const real = (sg || []).filter((q) => !q.k && q.name !== door?.name),
            own = door ? Math.min(bays - 1, Math.floor(door.t * bays)) : -1; // the bay with the door you can use
          for (let k = 0; k < bays;) {
            if (k === own) {
              const m = Math.min(2, bays - k),
                kind = SHOP.FRONT[door.kind];
              U.push({ a: k, b: k + m, name: door.name, en: SHOP.EN[2], kind, open: 1, sign: 1, own: 1, h: 4 });
              k += m;
              continue;
            }
            const h = (b.i * 31 + k * 977) >>> 2,
              q = real.shift(),
              N = SHOP.NAMES[h % SHOP.NAMES.length],
              gate = !q && shop === 2 && k === bays - 1 && bays > 2 && h % 5 < 3,
              left = (k < own ? own : bays) - k,
              m = gate ? 1 : q ? Math.min(2, left) : h % 7 === 0 && left > 1 ? 2 : 1;
            U.push({
              a: k,
              b: k + m,
              gate,
              name: q ? q.name : N[0],
              en: q ? SHOP.EN[h % 4] : N[1],
              kind: q ? SHOP.kindOf(q.name) : N[2],
              open: q || h % 100 < 84,
              sign: q || h % 100 < 93,
              h,
            });
            k += m;
          }
        }
        const trims = [],
          street =
            isF ||
            (l > 4.5 &&
              !mud &&
              (() => {
                const q = w.nearestRoad(ax + (ux * l) / 2 + nn[0] * 5, az + (uz * l) / 2 + nn[2] * 5, 4);
                return q && q.d < 14;
              })());
        for (let f = 0; f < b.f; f++)
          for (let k = 0; k < bays; k++) {
            const t0 = (l * k) / bays,
              t1 = (l * (k + 1)) / bays,
              y0 = b.y + (f ? FH * f + (b.shop ? 0.3 : 0) : 0),
              y1 = b.y + FH * (f + 1) + (b.shop ? 0.3 : 0);
            let c = wk,
              cc = col,
              lit = 0;
            const side = !isF && l > 5 && r() < 0.35;
            if (l < 1.6) c = wk;
            else if (f === 0 && isF && shop) {
              const u = U.find((u) => k >= u.a && k < u.b);
              c =
                !u || u.kind === SHOP.OFFICE
                  ? K.GLASS
                  : u.gate
                    ? K.GATE
                    : u.open
                      ? 16 + u.kind
                      : [K.SHUT, K.SHUT2, 26, 27][(u.h >> 3) & 3];
              cc = [1, 1, 1];
              lit = isShut(c) ? 0 : 1;
            } else if (f === 0 && isF && k === bays >> 1 && s !== "tin") c = s === "brick" ? K.GATE : K.GATE;
            else if (street || side || (l > 4 && r() < 0.5)) {
              c = isF && f && hasBalc && k === 0 ? K.DOORWIN : wins[(k + f) % wins.length];
              lit = r() < occ ? 0.55 + r() * 0.45 : 0;
            }
            G.quad(
              P(t0, y0),
              P(t1, y0),
              P(t1, y1),
              P(t0, y1),
              nn,
              uvCell(c),
              cc,
              lit,
              f === 0 && !isShop(c) && !isShut(c) && c !== K.GLASS ? 0.66 : 1,
            );
            /* splashed and shaded towards the ground */ if (street && OPEN[c] && s !== "tin" && !mud)
              trims.push(c, t0, t1, y0, y1);
          }
        if (parapet) {
          const y = b.top,
            T = [col[0] * 0.93, col[1] * 0.93, col[2] * 0.93];
          G.quad(P(0, y), P(l, y), P(l, y + parapet), P(0, y + parapet), nn, uvCell(wk === K.TIN ? K.SOLID : wk), T);
          G.quad(
            P(l, y, -0.14),
            P(0, y, -0.14),
            P(0, y + parapet, -0.14),
            P(l, y + parapet, -0.14),
            [-nn[0], 0, -nn[2]],
            X,
            T,
          );
          G.quad(
            P(0, y + parapet),
            P(l, y + parapet),
            P(l, y + parapet, -0.14),
            P(0, y + parapet, -0.14),
            [0, 1, 0],
            X,
            [0.8, 0.78, 0.74],
          );
        }
        if (street && l > 2.5) {
          const an = Math.atan2(uz, ux),
            mx = ax + (ux * l) / 2,
            mz = az + (uz * l) / 2,
            rd = w.nearestRoad(mx, mz, 4),
            room = rd ? rd.d - rd.r.w / 2 : 9,
            dep = clamp(room - 0.2, 0, 1.15),
            at = (t, o) => [ax + ux * t + nn[0] * o, az + uz * t + nn[2] * o],
            bx_ = (t, y, o, W, H, D, c, f = 7) => {
              const a = t - W / 2,
                b = t + W / 2,
                z1 = o + D / 2,
                z0 = Math.max(0, o - D / 2),
                Q = (A, B, C_, D_, n) => Tg.quad(A, B, C_, D_, n, X, c);
              Q(P(a, y, z1), P(b, y, z1), P(b, y + H, z1), P(a, y + H, z1), nn);
              if (f & 1) Q(P(a, y + H, z1), P(b, y + H, z1), P(b, y + H, z0), P(a, y + H, z0), [0, 1, 0]);
              if (f & 2) Q(P(a, y, z0), P(b, y, z0), P(b, y, z1), P(a, y, z1), [0, -1, 0]);
              if (f & 4) {
                Q(P(b, y, z1), P(b, y, z0), P(b, y + H, z0), P(b, y + H, z1), [ux, 0, uz]);
                Q(P(a, y, z0), P(a, y, z1), P(a, y + H, z1), P(a, y + H, z0), [-ux, 0, -uz]);
              }
            },
            pale = [0.84, 0.82, 0.77],
            tr = r() < 0.5 ? pale : [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8];
          for (let q = 0; q < trims.length; q += 5) {
            const [c, t0, t1, y0, y1] = trims.slice(q, q + 5),
              W = t1 - t0,
              Hh = y1 - y0;
            for (const o of [OPEN[c][0], OPEN[c][2]]) {
              if (!o) continue;
              const m = t0 + (W * (o[0] + o[2] / 2)) / 100,
                wd = (W * o[2]) / 100,
                top = y1 - (Hh * o[1]) / 100,
                bot = y1 - (Hh * (o[1] + o[3])) / 100;
              if (isShut(c) || isShop(c) || c === K.GLASS) {
                bx_(m, top, 0.09, wd + 0.16, 0.3, 0.2, isShop(c) ? [0.3, 0.31, 0.33] : tr, 2);
                bx_(t0 + 0.09, y0, 0.06, 0.2, Hh, 0.14, tr, 4);
                if (room > 0.75) bx_(m, y0, 0.24, wd, 0.14, 0.46, [0.55, 0.53, 0.5], 1);
              } else if (c === K.GATE) {
                bx_(m, top + 0.06, 0.22, wd + 0.5, 0.08, 0.5, tr, 6);
                if (room > 0.8) bx_(m, y0, 0.3, wd + 0.5, 0.16, 0.6, [0.62, 0.6, 0.56], 5);
              } else {
                bx_(m, top + 0.1, 0.2, wd + 0.34, 0.07, 0.42, tr, 6);
                bx_(m, bot - 0.1, 0.08, wd + 0.26, 0.07, 0.2, tr, 1);
              }
            }
            if (c === K.WINAC) {
              const m = t0 + W * 0.8;
              bx_(m, y0 + Hh * 0.3, 0.2, 0.82, 0.56, 0.34, [0.86, 0.87, 0.86]);
              bx_(m - 0.13, y0 + Hh * 0.3 + 0.08, 0.375, 0.42, 0.42, 0.02, [0.25, 0.26, 0.27], 0);
            }
          }
          if (s === "paint" || s === "brick") {
            for (let f = 1; f <= b.f; f++)
              bx_(l / 2, b.y + FH * f + (b.shop ? 0.3 : 0) - 0.1, 0.05, l, 0.18, 0.12, f === b.f ? pale : tr, 3);
            if (l > 5) {
              bx_(0.12, b.y, 0.07, 0.09, b.h, 0.09, [0.42, 0.44, 0.45], 4);
              for (const e of [0.02, l - 0.02]) if (r() < 0.5) bx_(e, b.y, 0.04, 0.32, b.h, 0.1, tr, 4);
            }
          }
          if (isF && hasBalc && dep > 0.55) {
            const rail = r(),
              steel = r() < 0.5 ? [0.72, 0.74, 0.76] : [0.2, 0.19, 0.2];
            for (let f = 1; f < b.f; f++) {
              const y = b.y + FH * f + (b.shop ? 0.3 : 0),
                L = l * 0.96,
                e = dep - 0.05;
              G.box(
                mx + (nn[0] * dep) / 2,
                y - 0.14,
                mz + (nn[2] * dep) / 2,
                L,
                0.14,
                dep,
                an,
                X,
                [0.78, 0.76, 0.72],
                0,
                true,
              );
              if (rail < 0.35) {
                bx_(l / 2, y, e, L, 0.9, 0.09, col, 4);
                bx_(l / 2, y + 0.9, e, L + 0.04, 0.06, 0.16, pale, 7);
              } else {
                for (const h of [0.96, 0.66, 0.4, 0.16])
                  bx_(l / 2, y + h, e, L, h > 0.9 ? 0.055 : 0.025, h > 0.9 ? 0.06 : 0.025, steel, h > 0.9 ? 1 : 0);
                const n_ = Math.max(2, Math.round(L / 1.3));
                for (let q = 0; q <= n_; q++) bx_(l * 0.02 + (L * q) / n_, y, e, 0.05, 0.98, 0.05, steel, 4);
                for (const q of [0.04, l - 0.04])
                  for (const h of [0.96, 0.4]) bx_(q, y + h, dep / 2, 0.04, 0.04, dep, steel, 5);
              }
              if (r() < 0.3) {
                let t = 0.6 + r() * 1.5;
                for (let q = 0; q < 4 && t < l - 1; q++) {
                  const W = 0.35 + r() * 0.5,
                    H = 0.5 + r() * 0.45,
                    c = [
                      [0.75, 0.16, 0.14],
                      [0.12, 0.3, 0.6],
                      [0.9, 0.85, 0.75],
                      [0.85, 0.55, 0.12],
                      [0.2, 0.5, 0.35],
                      [0.6, 0.2, 0.45],
                    ][(r() * 6) | 0];
                  bx_(t + W / 2, y + 0.97 - H, e + 0.06, W, H, 0.015, c, 0);
                  t += W + 0.1 + r() * 0.4;
                }
              }
              if (r() < 0.35)
                for (let q = 0; q < 3; q++) {
                  const t = l * (0.1 + r() * 0.8);
                  bx_(t, y, e - 0.28, 0.24, 0.22, 0.24, [0.55, 0.27, 0.17]);
                  bx_(t, y + 0.2, e - 0.28, 0.36, 0.3, 0.36, [0.13, 0.3 + r() * 0.12, 0.1]);
                }
            }
          } else if (isF && s === "paint" && dep > 0.4)
            for (let f = 0; f < b.f; f++) {
              const y = b.y + FH * (f + 0.8) + (b.shop && f ? 0.3 : 0);
              if (!(b.shop && !f))
                G.box(mx + nn[0] * 0.24, y, mz + nn[2] * 0.24, l * 0.9, 0.07, 0.48, an, X, [0.8, 0.78, 0.74], 0, true);
            }
          if (isF && shop) {
            {
              const D = clamp(room - 0.1, 0.3, 2.6),
                n_ = Math.max(1, Math.round(l / 1.7)),
                g = (t, o) => {
                  const [x, z] = at(t, o);
                  return [x, Math.max(w.height(x, z) + 0.05, o < 0.1 ? b.y - 0.02 : 0), z];
                },
                c = [
                  [0.66, 0.63, 0.58],
                  [0.6, 0.5, 0.42],
                  [0.7, 0.68, 0.64],
                ][b.i % 3];
              for (let i = 0; i < n_; i++)
                for (let j = 0; j < 2; j++) {
                  const a0 = (l * i) / n_,
                    a1 = (l * (i + 1)) / n_,
                    k = c.map((v) => v * (0.93 + ((i + j * 3 + b.i) % 4) * 0.035));
                  G.quad(
                    g(a0, (D * (j + 1)) / 2),
                    g(a1, (D * (j + 1)) / 2),
                    g(a1, (D * j) / 2),
                    g(a0, (D * j) / 2),
                    [0, 1, 0],
                    X,
                    k,
                  );
                }
            }
            {
              const o = clamp(room - 0.1, 0.3, 2.6) * 0.6,
                [a, c] = at(0.4, o),
                [d, e] = at(l - 0.4, o);
              apr.push([a, c, d, e]);
            }
            const used = [],
              hs = hasBalc && dep > 0.55 ? 0.6 : 0.86,
              sy = b.y + FH * 0.76 + (b.shop ? 0.23 : 0),
              ns = [nn[0], nn[2]];
            for (const u of U) {
              if (u.gate) continue;
              const t0 = (l * u.a) / bays,
                t1 = (l * u.b) / bays,
                W = t1 - t0,
                aw = clamp(room - 0.25, 0, 1.25),
                S = { at, h: (x, z) => w.height(x, z), u: [ux, uz], n: ns, y: b.y };
              if (u.own || (u.sign && signs.length < 96))
                signs.push({
                  q: u,
                  x: ax + ux * (t0 + W / 2),
                  z: az + uz * (t0 + W / 2),
                  y: sy + 0.04,
                  hh: hs,
                  l: Math.min(W * 0.95, hs * 5),
                  nn,
                  u: [ux, uz],
                  o: 0.27,
                });
              if (!u.open || u.kind === SHOP.OFFICE) continue;
              if (aw > 0.7 && u.h % 5 < 3) {
                const c = [
                  [0.72, 0.12, 0.1],
                  [0.08, 0.32, 0.58],
                  [0.06, 0.42, 0.26],
                  [0.86, 0.5, 0.08],
                ][(u.h >> 2) & 3];
                SHOP.awning(Pv, (t, y, o = 0) => P(t0 + t, y, o), W, sy, aw, nn, c, r);
              }
              if (room > 1.5 && !w.home?.near?.(mx, mz)) {
                const L = SHOP.goods(Pv, S, u.kind, t0 + 0.1, t1 - 0.1, r);
                used.push([t0 - 0.2, t1 + 0.2]);
                for (const [t, o, a, d] of L) {
                  const [x, z] = at(t, o);
                  solid.push([x, z, ux, uz, a, d, b.y]);
                }
                {
                  const out = Math.atan2(nn[0], nn[2]),
                    q = (t, o, y, k) => {
                      const [x, z] = at(t, o);
                      posts.push([x, z, y, k, u.kind, u.h]);
                    },
                    wide = [0, 5, 6].includes(u.kind);
                  if (u.h % 10 < 8) q(t1 - 0.5, wide ? 1.02 : 0.55, out + ((u.h % 7) - 3) * 0.12, "keeper");
                  if (u.kind === 3) {
                    if (u.h % 3) q(t0 + 0.55, 0.55, out + 0.3, "sit");
                    if (u.h % 4 > 1) q(t0 + 1.05, 0.8, out - 0.5, "sit");
                  } else if (room > 2 && u.h % 9 < 5) {
                    const o = Math.min(room - 0.4, wide ? 1.85 : 1.5);
                    q(t1 - 0.75, o, out + Math.PI + 0.25, "buyer");
                    if (u.h % 4 === 0) q(t1 - 1.4, o + 0.1, out + Math.PI - 0.5, "buyer2");
                  }
                }
              }
              if (u.h % 3 === 0 && b.f > 1 && room > 0.9) {
                const k = SHOP.boardOf(u.kind, u.name);
                if (k !== undefined) SHOP.sideSign(Pv, P(t1 - 0.05, 0), b.y + FH * 1.18, [ux, uz], nn, k);
              }
            }
            if (room > 2.9 && !w.home?.near?.(mx, mz))
              for (
                let t = 0.6 + r() * 2;
                t < l - 0.5 && park.length < 60;
                t += r() < 0.6 ? 0.78 + r() * 0.2 : 2 + r() * 4
              )
                if (r() < 0.4) {
                  const o_ = Math.min(room - 0.75, 2.3),
                    [x, z] = at(t, o_);
                  park.push([
                    x,
                    w.height(x, z),
                    z,
                    Math.atan2(nn[0], nn[2]) + (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.35,
                    r(),
                  ]);
                }
          }
          if (isF && sg)
            for (const q of sg)
              if (q.k && signs.length < 96)
                signs.push({
                  q: { name: q.name, en: "", h: b.i },
                  x: mx,
                  z: mz,
                  y: b.y + FH + 0.32 + q.k * 1.05,
                  l: Math.min(l * 0.94, 6.5),
                  nn,
                  u: [ux, uz],
                  o: q.k * FH > FH ? dep + 0.06 : 0.27 + (hasBalc && dep > 0.55 ? dep : 0),
                });
        }
      }
      // roof: the real rooftop photo, with a parapet, or a pitched tin roof
      const top = b.top;
      if (st.gable) {
        const q = b.p,
          e0 = hyp(q[2] - q[0], q[3] - q[1]),
          e1 = hyp(q[4] - q[2], q[5] - q[3]),
          o = e0 >= e1 ? 0 : 2,
          g = (i) => [q[(i * 2 + o) % 8], q[(i * 2 + 1 + o) % 8]],
          A = g(0),
          B = g(1),
          D = g(2),
          E = g(3),
          rh = Math.min(e0, e1) * 0.2,
          M1 = [(B[0] + D[0]) / 2, (B[1] + D[1]) / 2],
          M0 = [(A[0] + E[0]) / 2, (A[1] + E[1]) / 2],
          dx = B[0] - A[0],
          dz = B[1] - A[1],
          dl = hyp(dx, dz),
          nx = -dz / dl,
          nz = dx / dl,
          ov = 0.35,
          V = (p, y, s) => [p[0] + nx * ov * s, y, p[1] + nz * ov * s];
        const tri = (a, b_, c) => {
          const k = [a, b_, c].map((v) => {
            const u = uvr(v[0], v[2]);
            return Rf.v(v[0], v[1], v[2], tri.n[0], tri.n[1], tri.n[2], u[0], u[1], RC[0], RC[1], RC[2]);
          });
          Rf.t(k[0], k[1], k[2]);
        };
        const slab = (a, b_, c, d, nrm) => {
          tri.n = nrm;
          tri(a, b_, c);
          tri(a, c, d);
        };
        slab(V(A, top - 0.1, 1), V(B, top - 0.1, 1), V(M1, top + rh, 0), V(M0, top + rh, 0), [
          nx * 0.35,
          0.93,
          nz * 0.35,
        ]);
        slab(V(D, top - 0.1, -1), V(E, top - 0.1, -1), V(M0, top + rh, 0), V(M1, top + rh, 0), [
          -nx * 0.35,
          0.93,
          -nz * 0.35,
        ]);
        const gb = (a, b_, m, nn) => {
          const k = [
            [a, top, X[0], X[1]],
            [b_, top, X[2], X[1]],
            [m, top + rh, X[2], X[3]],
          ].map(([p, y, u, v]) => G.v(p[0], y, p[1], nn[0], nn[1], nn[2], u, v, col[0], col[1], col[2]));
          G.t(k[0], k[1], k[2]);
        };
        gb(B, D, M1, [dx / dl, 0, dz / dl]);
        gb(E, A, M0, [-dx / dl, 0, -dz / dl]);
        continue;
      }
      this.roofGeo(Rf, b, top, uvr, RC);
      if (s === "tin" || mud || b.area < 30) continue;
      const ang = Math.atan2(b.p[3] - b.p[1], b.p[2] - b.p[0]),
        inP = (x, z) => w.buildingAt(x, z) === b;
      if (b.f > 1 && r() < 0.62 && inP(b.cx, b.cz)) {
        G.box(b.cx, top, b.cz, 2.6, 2.3, 2.8, ang, uvCell(wk), col);
        G.box(b.cx, top + 2.3, b.cz, 3, 0.12, 3.2, ang, X, [0.7, 0.68, 0.64]);
      }
      if (r() < 0.7) {
        const a = r() * TAU,
          d = 2.2 + r() * 1.5,
          x = b.cx + Math.cos(a) * d,
          z = b.cz + Math.sin(a) * d;
        if (inP(x, z)) {
          for (let i = 0; i < 8; i++) {
            const t0 = (i / 8) * TAU,
              t1 = ((i + 1) / 8) * TAU,
              Pt = (t, y, R) => [x + Math.cos(t) * R, top + y, z + Math.sin(t) * R];
            G.quad(
              Pt(t1, 1.3, 0.55),
              Pt(t0, 1.3, 0.55),
              Pt(t0, 2.4, 0.55),
              Pt(t1, 2.4, 0.55),
              [Math.cos(t0 + 0.4), 0, Math.sin(t0 + 0.4)],
              X,
              [0.06, 0.06, 0.07],
            );
            G.quad(
              Pt(t1, 2.4, 0.55),
              Pt(t0, 2.4, 0.55),
              Pt(t0, 2.65, 0.2),
              Pt(t1, 2.65, 0.2),
              [0, 1, 0],
              X,
              [0.08, 0.08, 0.09],
            );
          }
          for (const [q, t] of [
            [-0.4, -0.4],
            [0.4, -0.4],
            [-0.4, 0.4],
            [0.4, 0.4],
          ])
            G.box(x + q, top, z + t, 0.07, 1.3, 0.07, 0, X, [0.4, 0.3, 0.25]);
        }
      }
      if (r() < 0.33)
        for (let i = 0; i < n && i < 16; i += 2) {
          const k = 0.3 / Math.max(1, hyp(b.cx - b.p[i], b.cz - b.p[i + 1])),
            x = lerp(b.p[i], b.cx, k),
            z = lerp(b.p[i + 1], b.cz, k);
          G.box(x, top + 0.8, z, 0.26, 0.75, 0.26, ang, X, [0.62, 0.6, 0.56]);
          for (const q of [-0.08, 0.08]) G.box(x + q, top + 1.5, z + q, 0.025, 0.8, 0.025, 0, X, [0.42, 0.25, 0.16]);
        }
    }
    yield;
    const g = new THREE.Group();
    g.add(G.mesh(this.wallMat));
    if (park.length && this.parked) this.parked(g, park, O, key);
    if (Tg.n) {
      const m = Tg.mesh(
        (this.trimMat ||= surf({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide })),
        false,
      );
      m.name = "trim";
      m.userData.c = [O[0], O[2]];
      g.add(m);
      g.userData.trim = m;
    } else Tg.geo();
    yield;
    g.add(Rf.mesh(town ? this.roofTile(ti, tj).m : this.roofMat));
    if (Pv.n)
      g.add(
        Pv.mesh(
          (this.paveMat ||= (() => {
            const t = tex(SHOP.paveSheet(rngOf(5)));
            return litPatch(
              surf({
                map: t,
                emissive: 0xffffff,
                emissiveMap: t,
                emissiveIntensity: 0.8,
                vertexColors: true,
                alphaTest: 0.5,
                side: THREE.DoubleSide,
                roughness: 0.8,
              }),
            );
          })()),
        ),
      );
    else Pv.geo();
    w.goods.set(key, solid);
    w.apron.set(key, apr);
    w.posts_.set(key, posts);
    this.repaint = 1;
    yield;
    if (signs.length) {
      const n = signs.length,
        cols = Math.ceil(Math.sqrt((n * SHOP.SH) / SHOP.SW)),
        rows = Math.ceil(n / cols),
        z = Math.min(this.q.post ? 1 : 0.67, look.texture / Math.max(SHOP.SW * cols, SHOP.SH * rows)),
        cv = canvas((SHOP.SW * cols * z) | 0, (SHOP.SH * rows * z) | 0, (c) => {
          c.scale(z, z);
          signs.forEach((s, i) => {
            c.save();
            c.translate((i % cols) * SHOP.SW, Math.floor(i / cols) * SHOP.SH);
            c.beginPath();
            c.rect(0, 0, SHOP.SW, SHOP.SH);
            c.clip();
            SHOP.drawSign(
              c,
              0,
              s.q.name,
              s.q.en,
              Math.abs([...s.q.name].reduce((a, x) => (a * 31 + x.charCodeAt(0)) | 0, 7)),
            );
            c.restore();
          });
        }),
        t = tex(cv),
        Sg = new Geo(O),
        G2 = new Geo(O);
      signs.forEach((s, i) => {
        const h = s.hh || 0.86,
          col = i % cols,
          row = Math.floor(i / cols),
          P = (k, y) => [s.x + s.u[0] * k + s.nn[0] * s.o, s.y + y, s.z + s.u[1] * k + s.nn[2] * s.o];
        Sg.quad(
          P(-s.l / 2, 0),
          P(s.l / 2, 0),
          P(s.l / 2, h),
          P(-s.l / 2, h),
          s.nn,
          [col / cols, 1 - (row + 1) / rows, (col + 1) / cols, 1 - row / rows],
          [1, 1, 1],
          0.8,
        );
        {
          const a = Math.atan2(s.u[1], s.u[0]);
          G2.box(
            s.x + s.nn[0] * (s.o - 0.07),
            s.y - 0.04,
            s.z + s.nn[2] * (s.o - 0.07),
            s.l + 0.08,
            h + 0.08,
            0.12,
            a,
            X,
            [0.2, 0.21, 0.22],
            0,
            true,
          );
        }
      });
      g.add(
        Sg.mesh(
          litPatch(
            surf({
              map: t,
              emissive: 0xffffff,
              emissiveMap: t,
              emissiveIntensity: 0.8,
              side: THREE.DoubleSide,
              vertexColors: true,
            }),
          ),
          false,
        ),
      );
      g.add(G2.mesh(this.wallMat));
      g.userData.tex = t;
    }
    this.scene.add(g);
    g.updateMatrixWorld(true);
    g.updateMatrixWorld = NOP;
    this.nearC.set(key, g);
    this.hideFar(key, 0);
  },

  roofTile(i, j) {
    const k = i + "_" + j;
    let o = this.lum.get(k);
    if (!o) {
      o = { i, j, m: surf({ color: 0xffffff, vertexColors: true, roughness: 0.9 }) };
      this.lum.set(k, o);
      o.p = this.loader.img(`map/detail/${k}.jpg`, { imageOrientation: "none" }).then((b) => {
        const t = new THREE.Texture(b);
        t.format = THREE.RedFormat;
        t.flipY = true;
        t.anisotropy = 4;
        t.needsUpdate = true;
        o.t = t;
        o.m.map = t;
        o.m.onBeforeCompile = (s) => {
          s.fragmentShader = s.fragmentShader.replace(
            "#include <map_fragment>",
            "float lm=texture2D(map,vMapUv).r; diffuseColor.rgb*=.35+lm*1.5;",
          );
        };
        o.m.customProgramCacheKey = () => "lumroof";
        o.m.needsUpdate = true;
        return b;
      });
      o.p.catch(() => {});
    }
    return o;
  },
};
