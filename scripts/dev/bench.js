// Memory, work per frame and drawing load on a ride through town:  npm run bench -- [high|medium|low] [label]
// Run it before and after a change.
import { openGame } from "./open-game.js";

const g = process.argv[2] || "medium";
const {
  page: p,
  errors,
  startSeconds,
  close,
} = await openGame({
  graphics: g,
  args: ["--js-flags=--expose-gc", "--enable-precise-memory-info"],
});
const cdp = await p.context().newCDPSession(p);
const heap = async () => {
  await cdp.send("HeapProfiler.collectGarbage");
  const m = await p.evaluate(() => performance.memory.usedJSHeapSize);
  return +(m / 1048576).toFixed(0);
};
const gpu = () =>
  p.evaluate(() => {
    const seen = new Set();
    let geo = 0,
      tex = 0;
    const S = [VIEW.scene, VIEW.bg];
    const T = (t) => {
      if (!t?.isTexture || seen.has(t.source)) return;
      seen.add(t.source);
      const i = t.image || {},
        w = i.width || 0,
        h = i.height || 0;
      tex +=
        w *
        h *
        (i.depth || 1) *
        (t.format === 1028 ? 1 : 4) *
        (t.generateMipmaps === false ? 1 : 1.33) *
        (t.isRenderTargetTexture ? 2 : 1);
    };
    const N = VIEW.nature,
      TR = VIEW.terrain;
    if (N) for (const t of [N.atlas, N.imp.texture, N.pt, TR.tH, TR.tL, TR.tC, TR.mats, TR.waterN]) T(t);
    for (const s of S)
      s.traverse((o) => {
        const G = o.geometry;
        if (G && !seen.has(G)) {
          seen.add(G);
          for (const k in G.attributes) {
            const a = G.attributes[k],
              q = a.data || a;
            if (seen.has(q)) continue;
            seen.add(q);
            geo +=
              (q.count || 0) *
              (q.stride || q.itemSize) *
              ({ 5126: 4, 5122: 2, 5123: 2, 5120: 1, 5121: 1 }[a.gpuType ?? 0] ||
                (k === "position" && G.attributes.position.data
                  ? 2
                  : k === "normal" && a.data
                    ? 1
                    : k === "color"
                      ? 1
                      : k === "uv" && a.normalized
                        ? 2
                        : 4));
          }
          if (G.index && !seen.has(G.index)) {
            seen.add(G.index);
            geo += (G.index.count || 0) * (G.index.array instanceof Uint32Array ? 4 : 2);
          }
        }
        if (o.instanceMatrix) geo += o.instanceMatrix.array.byteLength;
        for (const m of [].concat(o.material || [])) for (const k in m) T(m[k]);
      });
    return { geometryMB: +(geo / 1048576).toFixed(0), texturesMB: +(tex / 1048576).toFixed(0) };
  });
const run = await p.evaluate(async () => {
  VIEW.setTime(9.2);
  if (G.w.ensure) await G.w.ensure(-300, -745);
  VIEW.rush = 1;
  for (let i = 0; i < 120; i++) {
    VIEW.update(-300, -745, 0.016);
    await new Promise((r) => setTimeout(r, 1));
    if (!VIEW.busy && i > 30) break;
  }
  VIEW.rush = 0;
  const at = G.w.nearestRoad(-300, -745, 2),
    v = G.addVehicle("bike", at.x, at.z, Math.atan2(at.dx, at.dz));
  if (G.p.veh) G.exit();
  Object.assign(G.p, { x: v.x + 1, z: v.z, y: v.y, mode: "foot" });
  G.p.god = 1;
  G.enter(v);
  const P = G.w.route(v.x, v.z, 847, 1950);
  let pi = G.w.ahead(P, v.x, v.z),
    S = [],
    U = [];
  for (let i = 0; i < 1500; i++) {
    if (!(i % 30)) await new Promise((r) => setTimeout(r, 1));
    while (pi < P.length - 2 && Math.hypot(P[pi] - v.x, P[pi + 1] - v.z) < 12) pi += 2;
    let a = Math.atan2(P[pi] - v.x, P[pi + 1] - v.z) - v.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    G.input.x = -Math.max(-1, Math.min(1, a * 1.5));
    G.input.y = v.v < 20 ? 1 : 0;
    let t = performance.now();
    G.step(1 / 60);
    S.push(performance.now() - t);
    t = performance.now();
    MS.update(1 / 60);
    VIEW.setTime(G.time);
    G.camera(1 / 60);
    VIEW.update(G.p.x, G.p.z, 1 / 60);
    UIX.frame(G, MS, 1 / 60);
    U.push(performance.now() - t);
  }
  const q = (a, f) => +[...a].sort((x, y) => x - y)[Math.floor(a.length * f)].toFixed(2),
    m = (a) => +(a.reduce((x, y) => x + y) / a.length).toFixed(2);
  return {
    simMeanMs: m(S),
    simP99Ms: q(S, 0.99),
    updateMeanMs: m(U),
    updateP99Ms: q(U, 0.99),
    worstMs: +Math.max(...S.map((s, i) => s + U[i])).toFixed(1),
  };
});
const draw = await p.evaluate(async () => {
  const R = VIEW.renderer;
  R.info.autoReset = false;
  R.info.reset();
  R.shadowMap.needsUpdate = true;
  VIEW.render(0.016);
  const i = R.info.render;
  return { drawCalls: i.calls, trianglesK: Math.round(i.triangles / 1000), programs: R.info.programs.length };
});
console.log(
  JSON.stringify({
    label: process.argv[3] || "",
    quality: g,
    startSeconds,
    jsHeapMB: await heap(),
    ...(await gpu()),
    ...run,
    ...draw,
    errors: [...errors].slice(0, 2),
  }),
);
await close();
