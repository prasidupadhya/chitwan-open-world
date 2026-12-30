// How much open sky each spot sees. In a narrow bazaar the houses hide most of the blue sky, and what arrives instead has bounced off walls: less light, and warmer.
// 128 x 128 spots of two metres around you, worked out from the heights of the houses in slices of about a millisecond, and again after every 32 metres.
import * as THREE from "three";
const N = 128,
  C = 2,
  SNAP = 32,
  HALF = (N * C) / 2,
  half = THREE.DataUtils.toHalfFloat,
  STEP = [1, 2, 3, 4, 6, 8, 11, 15],
  DIR = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4 + 0.2), Math.sin((i * Math.PI) / 4 + 0.2)]);
const T = new THREE.DataTexture(new Uint16Array(N * N * 4), N, N, THREE.RGBAFormat, THREE.HalfFloatType);
T.minFilter = T.magFilter = THREE.LinearFilter;
export const openU = { opT: { value: T }, opO: { value: new THREE.Vector3(0, 0, 0) } }; // corner of the map, strength
export const OPEN = `#ifndef OPN
#define OPN
uniform highp sampler2D opT; uniform highp vec3 opO;
// r open sky at the ground, g height of the ground, b height of the houses around: higher up the sky opens again
vec3 skyShare(highp vec3 w, vec3 n){ if(opO.z<=0.) return vec3(1.); highp vec2 u=(w.xz+n.xz*1.6-opO.xy)/${(N * C).toFixed(1)}; vec2 e=min(u,1.-u); float k=opO.z*smoothstep(0.,.08,min(e.x,e.y)); if(k<=0.) return vec3(1.); highp vec4 q=texture2D(opT,u); float up=clamp((w.y-q.g)/max(q.b,1.),0.,1.); float o=mix(1.,mix(q.r,1.,up*up),k); return o+(1.-o)*vec3(.40,.345,.27); }
#endif
`;
const inside = (p, x, z) => {
  let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
  return c;
};
export class Open {
  constructor(w) {
    this.w = w;
    this.H = new Float32Array(N * N);
    this.k = 1;
    this.key = "";
    this.job = null;
    openU.opO.value.z = 0;
  }
  step(x, z, now) {
    // now: finish at once (after a journey, and in tests)
    const cx = Math.round(x / SNAP) * SNAP,
      cz = Math.round(z / SNAP) * SNAP;
    let n = 0;
    for (const t of this.w.tiles.values()) n += t.blds?.length || 0;
    const key = cx + "_" + cz + "_" + n;
    if (openU.opO.value.z) openU.opO.value.z = this.k;
    if (key !== this.key) {
      this.key = key;
      this.job = this.work(cx - HALF, cz - HALF);
    }
    if (!this.job) return;
    const t0 = performance.now();
    do {
      if (this.job.next().done) {
        this.job = null;
        break;
      }
    } while (now || performance.now() - t0 < 1);
  }
  *work(x0, z0) {
    const { H } = this,
      out = (this.out ||= new Uint16Array(N * N * 4)),
      G = this.w.height.bind(this.w);
    H.fill(0);
    let k = 0;
    for (const t of this.w.tiles.values())
      for (const b of t.blds || []) {
        if (b.x1 < x0 || b.x0 > x0 + N * C || b.z1 < z0 || b.z0 > z0 + N * C) continue;
        const h = (b.top ?? b.y + b.h) - b.y;
        for (let j = Math.max(0, Math.floor((b.z0 - z0) / C)); j <= Math.min(N - 1, ((b.z1 - z0) / C) | 0); j++)
          for (let i = Math.max(0, Math.floor((b.x0 - x0) / C)); i <= Math.min(N - 1, ((b.x1 - x0) / C) | 0); i++)
            if (h > H[j * N + i] && inside(b.p, x0 + (i + 0.5) * C, z0 + (j + 0.5) * C)) H[j * N + i] = h;
        if (++k % 40 === 0) yield;
      }
    yield;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        let s = 0,
          top = 0;
        for (let r = 0; r < DIR.length; r++) {
          let m = 0;
          for (let t = 0; t < STEP.length; t++) {
            const d = STEP[t],
              a = i + Math.round(DIR[r][0] * d),
              b = j + Math.round(DIR[r][1] * d);
            if (a < 0 || b < 0 || a >= N || b >= N) break;
            const h = H[b * N + a];
            if (h > 0) {
              const t = h / (d * C);
              if (t > m) m = t;
              if (d < 9 && h > top) top = h;
            }
          }
          s += 1 / (1 + m * m);
        }
        const q = (j * N + i) * 4;
        out[q] = half(s / 8);
        out[q + 1] = half(G(x0 + (i + 0.5) * C, z0 + (j + 0.5) * C));
        out[q + 2] = half(top);
        out[q + 3] = half(1);
      }
      if (j % 3 === 0) yield;
    }
    T.image.data.set(out);
    T.needsUpdate = true;
    openU.opO.value.set(x0, z0, this.k);
  }
}
