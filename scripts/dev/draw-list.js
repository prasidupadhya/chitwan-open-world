// What the graphics card draws on a busy street, object by object:  node scripts/dev/draw-list.js [high|medium|low]
import { openGame } from "./open-game.js";

const g = process.argv[2] || "medium";
const { page: p, close } = await openGame({ graphics: g });
console.log(
  JSON.stringify(
    await p.evaluate(async () => {
      await G.w.ensure(-300, -745);
      G.p.x = -300;
      G.p.z = -745;
      G.p.y = G.w.height(-300, -745);
      VIEW.rush = 1;
      for (let i = 0; i < 90; i++) {
        STEP(1 / 30);
        await new Promise((r) => setTimeout(r, 2));
      }
      VIEW.rush = 0;
      const R = VIEW.renderer,
        rb = R.renderBufferDirect.bind(R),
        M = new Map();
      let sh = 0;
      R.renderBufferDirect = (cam, sc, g, m, o, gr) => {
        let n = g.index ? g.index.count : g.attributes.position?.count || 0;
        if (g.drawRange.count < n) n = g.drawRange.count;
        if (gr) n = Math.min(n, gr.count);
        n =
          (n / 3) *
          (o.isInstancedMesh
            ? o.count
            : g.isInstancedBufferGeometry
              ? g.instanceCount === Infinity
                ? 1
                : g.instanceCount
              : 1);
        const k =
          (cam === VIEW.cam || cam === VIEW.bgCam ? "view " : "shadow ") +
          (o.name || m.name || m.customProgramCacheKey?.().slice(0, 24) || m.type) +
          (o.isInstancedMesh ? " inst" : "") +
          " " +
          (g.attributes.position?.count || 0);
        const q = M.get(k) || [0, 0];
        q[0] += n;
        q[1]++;
        M.set(k, q);
        rb(cam, sc, g, m, o, gr);
      };
      R.shadowMap.needsUpdate = true;
      VIEW.render(0.016);
      let v = 0,
        s = 0;
      for (const [k, q] of M) k.startsWith("view") ? (v += q[0]) : (s += q[0]);
      return {
        viewK: (v / 1e3) | 0,
        shadowK: (s / 1e3) | 0,
        top: [...M]
          .sort((a, b) => b[1][0] - a[1][0])
          .slice(0, 24)
          .map(([k, q]) => k + ": " + ((q[0] / 1e3) | 0) + "k x" + q[1]),
      };
    }),
    null,
    1,
  ),
);
await close();
