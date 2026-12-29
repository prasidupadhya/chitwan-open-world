import { test } from "./support/game.js";

test("Streets, routes and traffic", async ({ game: { page: p, ok } }) => {
  const t = await p.evaluate(async () => {
    await tp(-60, -400);
    const o = [...G.vehicles.filter((v) => v.drv)].map((v) => [v, v.x, v.z]);
    let moved = 0;
    sim(20);
    for (const [v, x, z] of o) if (Math.hypot(v.x - x, v.z - z) > 15) moved++;
    let inB = 0;
    for (const v of G.vehicles) if (v.drv && G.w.buildingAt(v.x, v.z)) inB++;
    return {
      cars: o.length,
      moved,
      inB,
      peds: G.peds.length,
      inBp: G.peds.filter((p) => G.w.buildingAt(p.x, p.z)).length,
    };
  });
  ok("traffic flows on real roads", t.cars > 10 && t.moved > t.cars * 0.6 && t.inB < 2 && t.peds > 10 && t.inBp < 2, t);
  const l = await p.evaluate(async () => {
    let L = 0,
      n = 0;
    for (const [X, Z] of [
      [860, 1900],
      [-60, -400],
      [-455, -921],
    ]) {
      await tp(X, Z);
      sim(10);
      for (const v of G.vehicles) {
        if (v.drv !== "npc") continue;
        const r = G.w.roads[v.ri];
        if (r.one || r.w < 4.3 || v.d < 9 || r.len - v.d < 3) continue;
        const a = G.w.along(r, v.d, v.fw),
          s = (v.x - a.x) * -a.dz + (v.z - a.z) * a.dx;
        n++;
        if (s < 0.3) L++;
      }
    }
    return [L, n];
  });
  ok("Nepal drives on the left", l[1] > 3 && l[0] === l[1], l);

  ok(
    "night rhino appears at Chaubiskothi",
    await p.evaluate(async () => {
      await tp(300, 700);
      G.time = 22;
      sim(1.2);
      return !!G.nightR && G.nightR.on;
    }),
  );
  await p.evaluate(async () => {
    G.time = 9.5;
    await tp(-52, -470);
    G.camYaw = 0.55;
    G.camPitch = 0.1;
  });

  await p.evaluate(async () => {
    G.time = 21.3;
    await tp(405, 730);
    G.camYaw = -0.5;
    G.camPitch = 0.12;
    G.p.god = 1;
  });
});
