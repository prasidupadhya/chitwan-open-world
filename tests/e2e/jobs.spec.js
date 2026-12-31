import { test } from "./support/game.js";

test("The first jobs from start to end", async ({ game: { page: p, ok } }) => {
  const r = await p.evaluate(async () => {
    const out = {};
    G.p.god = 1;
    for (const d of MS.defs.slice(0, 14)) {
      const m0 = G.p.money;
      await tp(d.at[0], d.at[1]);
      sim(0.2);
      if (MS.cur !== d) {
        out[d.id] = "did not start";
        await tp(0, 0);
        continue;
      }
      let guard = 0;
      while (MS.cur === d && guard++ < 60) {
        const s = MS.s;
        if (/vehicle|fast|car,/.test(s.t) && !G.p.veh) {
          const v = G.addVehicle("suv", G.p.x + 3, G.p.z, 0, null);
          v.keep = 1;
          G.enter(v);
        }
        if (/Dart/.test(s.t)) {
          const a = d.id === "rhino" ? G.animals.find((a) => a.quest && !a.dead) : near("tiger");
          if (G.p.veh) G.exit();
          if (G.p.mount !== a) {
            G.p.x = a.x + a.s.r + 1;
            G.p.z = a.z;
            G.p.y = a.y;
            a.daze = 9;
            a.on = 1;
            G.mount(a);
          }
        }
        UIX.instant = 1;
        const clickNth = (n) => {
          const b = [...document.querySelectorAll("#gcars button:not(:disabled)")][n];
          b.focus(); // choose it, then take it, as with the keys
          b.click();
        };
        if (/Eat at 3/.test(s.t)) {
          if (G.p.veh) G.exit();
          const L = G.places.list.filter((q) => q.k === "eat"),
            q = L[(guard * 3) % L.length];
          G.places.enter("eat", q);
          sim(0.2);
          G.places.seat(G.places.room, [{ ...(await import("/src/gameplay/interiors.js")).TABLE[5], c: 30 }]);
          sim(20);
          G.places.leave();
        }
        if (/Buy a vehicle/.test(s.t)) {
          if (G.p.veh) G.exit();
          G.p.money = 9e6;
          G.places.enter(
            "bikes",
            G.places.list.find((q) => q.k === "bikes"),
          );
          sim(0.2);
          G.places.buy("duke", G.places.room);
          clickNth(1);
          sim(0.2);
        }
        if (/Climb on the cow|elephant and climb/.test(s.t)) {
          if (G.p.veh) G.exit();
          const a =
            d.id === "runway" ? G.animals.find((a) => a.quest) : G.animals.find((a) => a.k === "elephant" && !a.dead);
          G.p.x = a.x + 2;
          G.p.z = a.z;
          G.p.y = a.y;
          a.on = 1;
          G.mount(a);
        }
        if (/clear of the runway/.test(s.t)) {
          G.p.mount.x += 75;
          G.p.mount.z += 8;
        }
        if (/Knock out/.test(s.t)) {
          sim(1.5);
          for (const o of G.peds)
            if (o.foe) {
              G.how = "blade";
              G.hurt(o, 500, G.p.x, G.p.z, "player");
            }
        }
        if (/puppy to your/.test(s.t)) {
          G.p.mode = "foot";
        }
        if (/3-star/.test(s.t)) G.p.heat = 2.5;
        if (/Lose/.test(s.t)) {
          G.p.heat = 0;
        }
        if (/Get in the bus/.test(s.t)) {
          const v = G.vehicles.filter((v) => v.k === "bus" && !v.drv).at(-1);
          G.enter(v);
        }
        if (s.at && s.r < 900) {
          const o = G.p.veh || G.p.mount || G.p;
          o.x = G.p.x = s.at[0];
          o.z = G.p.z = s.at[1];
          o.y = G.w.surface(o.x, o.z, 60);
          if (o.v) o.v = 0;
        }
        sim(d.id === "tiger" && /Stay/.test(s.t) ? 5 : 0.2, () => {
          if (G.p.mount) G.p.mount.temper = 0;
          return MS.s !== s;
        });
      }
      out[d.id] = MS.cur === d ? "stuck at: " + MS.s.t : MS.done.has(d.id) ? "passed" : "failed";
      if (G.p.veh) G.exit();
      if (G.p.mount) G.dismount();
      MS.fail("x");
    }
    return out;
  });
  ok(
    "every job starts and can be finished",
    Object.values(r).every((v) => v === "passed"),
    r,
  );
  const rt = await p.evaluate(async () => {
    const D = {};
    for (const [a, b, n] of [
      [[-497, -1052], [-120, -424], "momo1"],
      [[-120, -424], [463, 10], "momo2"],
      [[463, 10], [956, 519], "momo3"],
      [[-141, -1289], [333, 1060], "taxi"],
      [[1150, 2100], [557, -1641], "bus"],
    ]) {
      const r = G.w.route(...a, ...b);
      let L = 0;
      for (let i = 2; i < r.length; i += 2) L += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]);
      D[n] = Math.round(L);
    }
    return D;
  });
  console.log("INFO route metres", JSON.stringify(rt));
  await p.evaluate(async () => {
    document.getElementById("mini").click();
  });
  await p.waitForTimeout(300);
});
