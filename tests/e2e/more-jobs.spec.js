import { test } from "./support/game.js";

test("The other jobs from start to end", async ({ game: { page: p, ok } }) => {
  // the eight district jobs, each played by a robot that goes where it is told
  const r = await p.evaluate(async () => {
    const out = {};
    const G_ = G;
    G.p.god = 1;
    for (const d of MS.defs.slice(14)) {
      await tp(d.at[0], d.at[1]);
      sim(0.1);
      await tp(d.at[0], d.at[1]);
      sim(0.2);
      if (MS.cur !== d) {
        out[d.id] = "did not start " + Math.hypot(G.p.x - d.at[0], G.p.z - d.at[1]).toFixed(1);
        continue;
      }
      let g = 0;
      const go = async (x, z) => {
        const o = G.p.veh || G.p.mount || G.p;
        await G.w.ensure(x, z);
        o.x = G.p.x = x;
        o.z = G.p.z = z;
        o.y = G.p.y = G.w.surface(x, z, 1e4);
        if (o.v) o.v = 0;
      };
      while (MS.cur === d && g++ < 60) {
        {
          const T = { tower: 17.2, sunset: 16.8, parkdawn: 6.4 }[d.id];
          if (T) G.time = T;
          if (d.id === "bridgewalk" && /Turn/.test(MS.s?.t)) G.camYaw = Math.atan2(G.p.x + 440, G.p.z + 940);
          if (d.id === "convoy") {
            for (const v of G.vehicles)
              if (v.quest && !v.out) {
                v.pace = 0;
                v.v = 0;
              }
            for (const o of G.peds) if (o.foe) o.sleep = 99;
          }
        }
        if (d.id === "paper") {
          const v = G.vehicles.find((v) => v.k === "bmx" && G.dist(v) < 900),
            h = G.papers.aim;
          if (G.p.veh !== v) {
            G.p.x = v.x;
            G.p.z = v.z;
            G.enter(v);
          } else if (h && !h.done) {
            const q = G.w.nearestRoad(h.x, h.z, 6);
            await go(q.x, q.z);
            G.papers.cd = 0;
            G.papers.fire();
            for (let i = 0; i < 120; i++) G.step(1 / 60);
          }
          G.step(1 / 60);
          MS.update(1 / 60);
          continue;
        }
        const s = MS.s,
          take = async (k) => {
            if (G.p.veh) G.exit();
            if (G.p.mount) G.dismount();
            let v = G.vehicles.find((v) => v.k === k && !v.drv && G.dist(v) < 400);
            if (!v) {
              v = G.addVehicle(k, G.p.x + 3, G.p.z, 0, null);
              v.keep = 1;
            }
            G.p.x = v.x;
            G.p.z = v.z;
            G.enter(v);
          };
        if (/safari jeep/.test(s.t)) await take("gypsy");
        else if (/canoe at/.test(s.t)) {
          await go(6351, 12896);
          sim(3);
          await take("canoe");
        } else if (/jet ski/.test(s.t) && !G.p.veh) {
          await go(-409, -1311);
          sim(3);
          await take("jetski");
        } else if (/^Get a vehicle/.test(s.t)) await take("suv");
        if (/rhinos within|kinds of wild/.test(s.t)) {
          const K = s.t.includes("rhinos") ? ["rhino"] : ["rhino", "tiger", "bear", "gaur"];
          const H = G.homes.filter((h) => K.includes(h[0])),
            dry = (x, z) =>
              [
                [0, 0],
                [12, 0],
                [-12, 0],
                [0, 12],
                [0, -12],
              ].every(([a, b]) => G.w.waterLevel(x + a, z + b) < G.w.height(x + a, z + b));
          let j = g * 41,
            h;
          do {
            h = H[j++ % H.length];
            await G.w.ensure(h[1] + 52, h[2]);
          } while (!dry(h[1] + 52, h[2]));
          await go(h[1] + 52, h[2]);
          sim(2);
        }
        if (/Drift/.test(s.t)) {
          G.input.y = 1;
          G.p.veh.vx = 0;
          for (let i = 0; i < 30 && MS.s === s; i++) {
            const v = G.p.veh,
              f = G.w.flow(v.x, v.z),
              y = Math.atan2(f[0], f[1]);
            G.input.x = -Math.max(-1, Math.min(1, Math.atan2(Math.sin(y - v.yaw), Math.cos(y - v.yaw))));
            sim(1);
          }
        }
        if (/Climb on an elephant/.test(s.t)) {
          const a = G.animals.find((a) => a.k === "elephant" && !a.dead) || G.addAnimal("elephant", G.p.x + 3, G.p.z);
          a.on = 1;
          G.p.x = a.x;
          G.p.z = a.z;
          G.mount(a);
        }
        if (/into the river/.test(s.t)) {
          await go(6351, 12896);
          G.p.mount.x = 6351;
          G.p.mount.z = 12896;
          sim(3);
        }
        if (/poachers/.test(s.t)) {
          sim(1);
          for (const o of G.peds)
            if (o.foe) {
              G.how = "blade";
              G.hurt(o, 500, G.p.x, G.p.z, "player");
            }
        }
        if (s.at && s.r < 900) await go(...s.at);
        if (/in sight/.test(s.t)) {
          const c = G.animals.find((a) => a.quest);
          G.p.x = c.x + 12;
          G.p.z = c.z;
        }
        sim(1, () => MS.s !== s);
      }
      out[d.id] = MS.cur === d ? "stuck at: " + MS.s.t : MS.done.has(d.id) ? "passed" : "failed";
      G.input.x = G.input.y = 0;
      if (G.p.veh) G.exit();
      if (G.p.mount) G.dismount();
      MS.fail("x");
    }
    return out;
  });
  ok(
    "district jobs start and can be finished",
    Object.values(r).length === 20 && Object.values(r).every((v) => v === "passed"),
    r,
  );
});
