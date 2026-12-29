import { test } from "./support/game.js";

test("Nobody leaves the map or falls through it", async ({ game: { page: p, ok } }) => {
  const r = await p.evaluate(async () => {
    const br = G.w.bridge,
      out = [];
    for (const k of ["bike", "suv", "truck"]) {
      await tp(-526, -1075, 30);
      const q = G.w.along(br, 6);
      for (const v of [...G.vehicles]) G.removeVehicle(v);
      const V = G.addVehicle(k, q.x, q.z, Math.atan2(q.dx, q.dz), null);
      V.y = G.w.surface(q.x, q.z, 60);
      G.p.x = q.x;
      G.p.z = q.z;
      G.enter(V);
      G.input.y = 1;
      let g = 0,
        off = 0;
      sim(30, (i) => {
        const a = G.w.along(br, 200);
        if (G.w.zone(G.p.x, G.p.z) === "gaindakot") g++;
        G.input.x = G.p.veh ? Math.sin(i * 0.05) * 0.25 : 0;
      });
      out.push([
        k,
        g,
        Math.round(Math.hypot(G.p.x - br.p[0], G.p.z - br.p[1])),
        +(G.p.y - G.w.waterLevel(G.p.x, G.p.z)).toFixed(1),
      ]);
    }
    return out;
  });
  ok(
    "bridge: no vehicle reaches Gaindakot in 30 s flat out",
    r.every((a) => a[1] === 0 && a[2] > 200 && a[3] > 6),
    r,
  );
  const s = await p.evaluate(async () => {
    let g = 0,
      n = 0,
      dead = 0;
    for (let k = 0; k < 14; k++) {
      const x = -1500 + k * 140;
      let z = null;
      for (let t = 900; t > -2500; t -= 6)
        if (G.w.isRiver(x, t) && G.w.zone(x, t) === "chitwan") {
          z = t;
          break;
        }
      if (z === null) continue;
      n++;
      for (const a of G.animals) if (a.k === "croc") a.dead = 1;
      await tp(x, z, G.w.waterLevel(x, z) - 1.2);
      G.p.god = 1;
      G.camYaw = 0;
      G.input.y = 1;
      G.input.keys.ShiftLeft = 1;
      sim(40, () => {
        if (G.w.zone(G.p.x, G.p.z) !== "chitwan") g++;
      });
    }
    return [n, g];
  });
  ok("river: swimming north never leaves Chitwan", s[0] > 6 && s[1] === 0, s);
  const w = await p.evaluate(async () => {
    let g = 0;
    G.p.god = 1;
    for (let k = 0; k < 24; k++) {
      {
        const X = -1900 + k * 160,
          Z = k % 2 ? 2450 : -300;
        if (G.w.zone(X, Z) !== "chitwan") continue;
        await tp(X, Z);
      }
      G.input.y = 1;
      G.input.keys.ShiftLeft = 1;
      sim(12, (i) => {
        G.camYaw = k * 1.7 + i * 0.004;
        if (G.w.zone(G.p.x, G.p.z) !== "chitwan" && G.w.zone(G.p.x, G.p.z) !== "edge") g++;
        if (Math.abs(G.p.x) > 2040 || Math.abs(G.p.z) > 2550) g++;
      });
    }
    return g;
  });
  ok("random running never escapes the map", w === 0, w);
  await p.evaluate(async () => {
    G.p.god = 0;
    const c = G.w.checkpoint;
    await tp(c.x - c.dx * 17, c.z - c.dz * 17, 40);
    G.p.y = G.w.surface(G.p.x, G.p.z, 60);
    G.camYaw = Math.atan2(-c.dx, -c.dz);
    G.camPitch = 0.06;
  });
});
