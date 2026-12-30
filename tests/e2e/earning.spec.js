// Ways to earn money besides the jobs: passengers, close calls, the tasks of the day; trying a job again.
// Helpers that this test puts into the page:
/* global put */
import { test } from "./support/game.js";

test("Passengers, close calls, tasks of the day and trying again", async ({ game: { page: p, ok } }) => {
  const T = (n, f, c) => p.evaluate(f).then((x) => ok(n, c(x), x));
  await p.evaluate(async () => {
    G.ui.instant = 1;
    G.p.god = 1;
    G.events.wait = 1e9;
    G.patrol.step = () => {};
    await tp(-60, -400);
    const q = G.w.nearestRoad(-60, -400, 3);
    G.enter(G.addVehicle("hatch", q.x, q.z, Math.atan2(q.dx, q.dz)));
    window.put = (x, z) => {
      Object.assign(G.p.veh, { x, z, y: G.w.surface(x, z), v: 0 });
      G.p.x = x;
      G.p.z = z;
      G.p.sp = 0;
    };
  });
  await T(
    "a passenger waits, gets in, arrives and pays into the pot",
    async () => {
      G.rides.start();
      sim(30, () => G.rides.c);
      const { c } = G.rides;
      if (!c) return null;
      put(c.x + 2, c.z + 2);
      sim(2, () => c.v);
      const inside = !!c.v;
      await G.w.ensure(...c.at);
      put(...c.at);
      sim(5, () => G.talk.o);
      return [inside, G.rides.pot, G.rides.streak, G.today.list.find((t) => t.id === "ride")?.n];
    },
    (x) => x && x[0] && x[1] > 1000 && x[2] === 1 && x[3] === 1,
  );
  await T(
    "take the money",
    () => {
      const { money } = G.p,
        { pot } = G.rides;
      sim(8, () => G.talk.L);
      G.talk.choose(0);
      return [pot, G.p.money - money, G.rides.on];
    },
    (x) => x[0] > 0 && x[0] === x[1] && !x[2],
  );
  await T(
    "an accident with a passenger costs the pot",
    () => {
      G.rides.start();
      sim(30, () => G.rides.c);
      const { c } = G.rides,
        { money } = G.p;
      G.rides.pot = 5000;
      put(c.x + 2, c.z + 2);
      sim(2, () => c.v);
      G.p.veh.hp -= 40;
      sim(0.2);
      return [G.rides.on, G.p.money - money, !G.rides.c && c.m.parent !== G.p.veh.m];
    },
    (x) => !x[0] && x[1] === 0 && x[2],
  );
  await T(
    "close calls in a row pay, and a touch loses them",
    () => {
      G.populate = () => {};
      for (const v of [...G.vehicles]) if (v !== G.p.veh) G.removeVehicle(v);
      const me = G.p.veh,
        S = Math.sin(me.yaw),
        C = Math.cos(me.yaw),
        pass = () => {
          const o = G.addVehicle("hatch", me.x + C * (me.s.W + 0.4), me.z - S * (me.s.W + 0.4), me.yaw, "npc");
          me.v = 20;
          G.close.step(0.1);
          G.removeVehicle(o);
        },
        { money } = G.p;
      pass();
      pass();
      pass();
      me.v = 0;
      G.close.step(6);
      const won = G.p.money - money;
      pass();
      pass();
      me.hp -= 10;
      G.close.step(6);
      me.v = 0;
      delete G.populate;
      return [won, G.p.money - money - won];
    },
    (x) => x[0] === 540 && x[1] === 0,
  );
  await T(
    "all three tasks of the day: a bonus on top",
    () => {
      const { money } = G.p;
      for (const t of G.today.list) t.n = 0;
      const got = G.today.list.map((t) => {
        G.today.did(t.id, 1e4);
        return G.p.money - money;
      });
      G.dayN = (G.dayN || 0) + 1;
      const old = G.today.list;
      G.today.step();
      return [got, G.today.list !== old, G.today.list.every((t) => !t.n)];
    },
    (x) => x[0].join() === "3000,6000,19000" && x[1] && x[2],
  );
  await T(
    "a failed race can be tried again at once, with a little more time, and the best run becomes a ghost",
    async () => {
      const d = MS.defs.find((d) => d.id === "gp");
      await tp(...d.at);
      const q = G.w.nearestRoad(...d.at, 4);
      G.enter(G.addVehicle("duke", q.x, q.z, 0));
      MS.start(d);
      sim(0.2);
      const pool = MS.pool;
      MS.fail("Out of time.");
      const offer = G.prompt();
      await MS.retry();
      sim(0.2);
      const again = [MS.cur === d, G.p.mode, MS.pool > pool];
      for (const dz of [-400, 0]) {
        await G.w.ensure(d.at[0], d.at[1] + dz);
        const r = G.w.nearestRoad(d.at[0], d.at[1] + dz, 4);
        put(r.x, r.z); // a far jump: the rider must stay in the seat while the screen is dark
        for (let i = 0; i < 5; i++) FRAME();
      }
      const seat = G.p.mesh.position.length();
      for (let i = 0; i < 60 && MS.cur; i++) {
        const { at } = MS.s;
        if (at) {
          await G.w.ensure(...at);
          put(...at);
        }
        sim(0.4);
      }
      const best = MS.best.gp;
      MS.start(d);
      sim(1);
      const ghost = !!MS.ghost?.m?.visible;
      MS.fail("");
      MS.again = null;
      return { offer, again, seat, best: best && [best.t, best.k, best.path.length], ghost };
    },
    (x) =>
      /Try again: Six-Lane/.test(x.offer) &&
      x.again[0] &&
      x.again[1] === "veh" &&
      x.again[2] &&
      x.seat < 3 &&
      x.best?.[1] === "duke" &&
      x.best[2] > 8 &&
      x.ghost,
  );
  await T(
    "the phone lists the tasks and all jobs, and marks one on the map",
    () => {
      G.phone.open();
      G.phone.show("work");
      const s = document.getElementById("pscreen"),
        jobs = [...s.querySelectorAll("button.vid")],
        text = s.textContent;
      jobs[0].click();
      return [jobs.length, MS.defs.length, /Today/.test(text), /Drive passengers/.test(text), !!G.ui.way];
    },
    (x) => x[0] === x[1] && x[2] && x[3] && x[4],
  );
});
