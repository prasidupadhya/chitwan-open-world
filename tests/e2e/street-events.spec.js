// Helpers that this test puts into the page:
/* global fire */
import { test } from "./support/game.js";

test("Surprises in the streets", async ({ game: { page: p, ok } }) => {
  const T = (n, f, c) => p.evaluate(f).then((x) => ok(n, c(x), x));
  await p.evaluate(async () => {
    UIX.instant = 1;
    window.fire = async (k, x = -250, z = -800) => {
      for (let i = 0; i < 25; i++) {
        await tp(x + i * 9, z + i * 6);
        sim(0.1);
        if (G.events.cur) G.events.end();
        if (G.events.start(k)) return true;
      }
      return false;
    };
  });
  await T(
    "thief: slap him, get the bag back, no police",
    async () => {
      if (!(await fire("thief"))) return "no start";
      const m = G.p.money,
        t = G.peds.find((q) => q.thief);
      sim(1);
      G.p.x = t.x;
      G.p.z = t.z - 1;
      G.p.y = t.y;
      G.p.weapon = 0;
      for (let i = 0; i < 4 && G.events.cur; i++) {
        G.p.x = t.x;
        G.p.z = t.z - 1;
        G.p.yaw = 0;
        G.attack();
        sim(0.5);
      }
      return [G.p.money - m, G.stars(), !G.events.cur];
    },
    (x) => x[0] >= 6000 && x[1] === 0 && x[2],
  );
  await T(
    "tourist: ride pillion to a landmark",
    async () => {
      if (!(await fire("tourist"))) return "no start";
      const C = G.events.cur;
      let [x, z] = C.at();
      G.p.x = x + 1.5;
      G.p.z = z;
      const pr = G.prompt();
      G.use();
      const v = G.addVehicle("bike", x + 2, z, 0);
      v.keep = 1;
      G.enter(v);
      sim(1);
      const on = !!C.on;
      [x, z] = C.at();
      v.x = x;
      v.z = z;
      v.v = 0;
      const m = G.p.money;
      sim(0.5);
      return [pr, on, Math.round(G.p.money - m), !G.events.cur];
    },
    (x) => x[0] === "Talk to the tourist" && x[1] && x[2] > 2000 && x[3],
  );
  await T(
    "street race: honk to accept, rival really drives there",
    async () => {
      const q = G.w.nearestRoad(-300, -745, 0);
      await tp(q.x, q.z);
      const v = G.addVehicle("duke", q.x, q.z, Math.atan2(q.dx, q.dz));
      v.keep = 1;
      G.enter(v);
      G.p.god = 1;
      if (G.events.cur) G.events.end();
      if (!G.events.start("race")) return "no start";
      sim(0.6);
      G.honked = G.t;
      sim(0.1);
      const b = G.vehicles.find((v) => v.path_),
        x0 = b.x,
        z0 = b.z,
        on = !!G.events.cur.on;
      sim(20);
      const far = Math.hypot(b.x - x0, b.z - z0);
      const end = sim(140, () => !G.events.cur);
      return [on, Math.round(far), end > 0];
    },
    (x) => x[0] && x[1] > 180 && x[2],
  );
  await T(
    "wedding procession walks, plays and lets you dance",
    async () => {
      if (!(await fire("wedding"))) return "no start";
      const C = G.events.cur;
      sim(0.1);
      const [x0, z0] = C.at();
      sim(6);
      const [x, z] = C.at();
      G.p.mode = "foot";
      if (G.p.veh) G.exit();
      G.p.x = x + 1;
      G.p.z = z;
      sim(0.1);
      const pr = G.prompt(),
        m = G.p.money;
      G.use();
      const n = G.events.cast.length;
      G.events.end();
      return [+Math.hypot(x - x0, z - z0).toFixed(1), pr, G.p.money - m, n];
    },
    (x) => x[0] > 3 && /Dance/.test(x[1]) && x[2] === 501 && x[3] >= 12,
  );
  await T(
    "blackout at night, then the lights return",
    async () => {
      G.time = 21;
      VIEW.setTime(21);
      if (!(await fire("blackout"))) return "no start";
      const t = sim(60, () => !G.events.cur);
      G.time = 9;
      VIEW.setTime(9);
      return t;
    },
    (x) => x > 30 && x < 50,
  );
  await T(
    "wallet: returning it pays more than keeping it",
    async () => {
      if (!(await fire("wallet"))) return "no start";
      const C = G.events.cur;
      sim(15);
      let [x, z] = C.at();
      G.p.x = x;
      G.p.z = z;
      const pr = G.prompt();
      G.use();
      document.querySelectorAll("#gcars button")[0].click();
      [x, z] = C.at();
      G.p.x = x;
      G.p.z = z;
      const m = G.p.money;
      sim(0.3);
      return [pr, G.p.money - m];
    },
    (x) => /wallet/.test(x[0]) && x[1] > 9000,
  );
  await T(
    "rhino on the road near Sauraha (not midday downtown), and a sadhu's blessing",
    async () => {
      const a = await fire("rhino", 6494, 12148);
      if (G.events.cur) G.events.end();
      await tp(-141, -1289);
      sim(1);
      const h = G.events.holy[0];
      if (!h.q) return "no sadhu";
      G.p.x = h.q.x + 1;
      G.p.z = h.q.z;
      G.p.hp = 10;
      const pr = G.prompt();
      G.use();
      return [a, pr, G.p.hp, G.events.luck];
    },
    (x) => x[0] && /sadhu/.test(x[1]) && x[2] === 100 && x[3] === 2,
  );
});
