import { test } from "./support/game.js";

test("Walking, jumping and every vehicle", async ({ game: { page: p, ok } }) => {
  const a = await p.evaluate(async () => {
    await tp(-474, -905);
    G.camYaw = 0;
    const x = G.p.x,
      z = G.p.z;
    G.input.y = 1;
    sim(2);
    return Math.hypot(G.p.x - x, G.p.z - z);
  });
  ok("walking moves you", a > 3, a);
  ok(
    "jump leaves the ground",
    (await p.evaluate(async () => {
      await tp(-474, -905);
      G.input.keys.Space = 1;
      let m = 0;
      const y0 = G.p.y;
      sim(0.6, () => {
        m = Math.max(m, G.p.y - y0);
      });
      return m;
    })) > 0.6,
  );
  const v = await p.evaluate(async () => {
    const pop = G.populate;
    G.populate = () => {};
    const o = {};
    for (const k of ["bike", "safari", "hatch", "suv", "micro", "bus", "truck", "tractor"]) {
      await tp(300, 440);
      const r = G.w.roads.filter((r) => r.kind === 0 && r.one && r.len > 90).sort((a, b) => b.len - a.len)[0],
        q = G.w.along(r, 5, r.one > 0 ? 1 : 0);
      for (const v of [...G.vehicles]) G.removeVehicle(v);
      const V = G.addVehicle(k, q.x, q.z, Math.atan2(q.dx, q.dz), null);
      G.p.x = q.x;
      G.p.z = q.z;
      G.enter(V);
      G.input.y = 1;
      let top = 0;
      sim(4.2, () => {
        top = Math.max(top, V.v);
      });
      const s = [V.x, V.z];
      const y = V.yaw;
      G.input.x = 1;
      sim(0.7);
      const turn = V.yaw - y;
      o[k] = [+(top * 3.6).toFixed(0), +(V.k === "bus" ? V.st : Math.atan2(Math.sin(turn), Math.cos(turn))).toFixed(2)];
      G.input.x = 0;
      G.exit();
      G.removeVehicle(V);
    }
    G.populate = pop;
    return o;
  });
  ok(
    "every vehicle drives (km/h) and D turns right (yaw falls)",
    Object.values(v).every((a) => a[0] > 18 && a[1] < 0),
    v,
  );
  ok(
    "taking a bike or car with no police around gives no star",
    await p.evaluate(async () => {
      await tp(300, 440);
      sim(1);
      const v = G.vehicles.find((v) => v.drv === "npc");
      for (const other of [...G.vehicles]) if (other !== v) G.removeVehicle(other);
      for (const cop of G.cops) G.scene.remove(cop.m);
      G.cops = [];
      G.p.x = v.x + 1;
      G.p.z = v.z;
      G.p.y = v.y;
      G.use();
      sim(9);
      return G.p.veh === v && G.stars() === 0;
    }),
  );
});
