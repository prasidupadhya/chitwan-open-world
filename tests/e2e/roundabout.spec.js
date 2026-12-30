import { test } from "./support/game.js";

test("Traffic goes round the island on the left", async ({ game: { page: p, ok } }) => {
  const R = await p.evaluate(async () => {
    // does traffic go round the island, clockwise (left-hand traffic), without touching it?
    const p = G.p;
    p.god = 1;
    const rr = VIEW.renderer.render.bind(VIEW.renderer);
    let n = 0;
    VIEW.renderer.render = (s, c) => {
      if (n % 200 === 0) rr(s, c);
    };
    await G.w.ensure(389, 745);
    p.x = 371;
    p.z = 742;
    p.y = G.w.surface(371, 742);
    const { signal: SG } = await import("/src/world/landmarkSites.js");
    let ran = 0,
      went = 0;
    const waited = new Set(),
      LL = new Map();
    const S = new Map(),
      kinds = {};
    let inside = 0,
      cw = 0,
      ccw = 0,
      seen = new Set(),
      min = 99,
      stuck = 0;
    const t0 = performance.now();
    const quiet = () => seen.size < 3 || cw < 13 || went < 2 || !waited.size;
    while ((n < 2200 || (quiet() && n < 6600)) && performance.now() - t0 < 240_000) {
      // traffic is random: on a quiet day it looks longer. The time is only a last resort: a busy computer must see as much
      // traffic as a quick one
      n++;
      FRAME(33);
      if (n % 5 === 0) await new Promise((r) => setTimeout(r, 0));
      if (n % 10 === 0)
        for (const v of G.vehicles) {
          if (v === p.veh) continue;
          const a = Math.atan2(v.z - 706, v.x - 389),
            r = Math.hypot(v.x - 389, v.z - 706);
          {
            const dx = 389 - v.x,
              dz = 706 - v.z,
              dot = (dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw)) / r,
              w = Math.abs(dx) > Math.abs(dz) ? 1 : 0,
              L = r - 28 - v.s.L / 2,
              sg = SG(w),
              was = LL.get(v);
            if (dot > 0.6 && was !== undefined && was > 0 && L <= 0) {
              sg === 2 ? ran++ : went++;
            }
            if (dot > 0.6 && sg === 2 && v.v < 0.5 && L < 8 && L > -2) waited.add(v);
            LL.set(v, dot > 0.6 ? L : undefined);
          }
          if (r < 27) {
            seen.add(v);
            min = Math.min(min, r);
            if (r < 9) inside++;
            const o = S.get(v);
            if (o !== undefined) {
              let d = a - o;
              if (d > Math.PI) d -= 2 * Math.PI;
              if (d < -Math.PI) d += 2 * Math.PI;
              if (r < 22) {
                if (d > 0.01) cw++;
                else if (d < -0.01) ccw++;
                else stuck++;
              }
            }
            S.set(v, a);
          } else S.delete(v);
        }
    }
    return {
      ranRed: ran,
      wentGreen: went,
      waited: waited.size,
      frames: n,
      seen: seen.size,
      min: +min.toFixed(1),
      inside,
      cw,
      ccw,
      stuck,
      total: G.vehicles.length,
    };
  });
  ok(
    "traffic goes round the Chaubiskothi island, clockwise, without touching it",
    R.seen > 2 && R.cw > 12 && R.ccw === 0 && !R.inside && R.min > 12,
    R,
  );
  ok("traffic stops at red and goes on green", R.ranRed <= 1 && R.wentGreen > 1 && R.waited > 0, [
    R.ranRed,
    R.wentGreen,
    R.waited,
  ]);
});
