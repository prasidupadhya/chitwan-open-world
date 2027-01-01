// Helpers that this test puts into the page:
/* global road, drive, answer */
import { test } from "./support/game.js";

test("The traffic police stop reckless drivers and ask why", async ({ game: { page: p, ok } }) => {
  const T = (n, f, c) => p.evaluate(f).then((x) => ok(n, c(x), x));
  await p.evaluate(() => {
    // on a car on the six-lane road, with an officer beside it or with nobody around
    window.road = async (officer) => {
      G.p.god = 1;
      G.p.heat = 0;
      G.patrol.stop = G.patrol.van = null;
      G.patrol.quiet = 0;
      G.patrol.calm();
      G.patrol.staff = () => {};
      await tp(160, -110);
      G.populate = () => {};
      for (const v of [...G.vehicles]) G.removeVehicle(v);
      for (const o of G.peds) G.scene.remove(o.m);
      G.peds = [];
      const q = G.w.nearestRoad(160, -110, 0, 2);
      if (officer) {
        const o = G.patrol.officer(q.x - q.dz * (q.r.w / 2 + 1), q.z + q.dx * (q.r.w / 2 + 1));
        o.post = [o.x, o.z, 0, "traffic"];
      }
      const way = q.r.one || 1,
        v = G.addVehicle("hatch", q.x, q.z, Math.atan2(q.dx * way, q.dz * way));
      G.enter(v);
      return v;
    };
    // the car seems to go this fast, but stays where it is
    window.drive = (kmh, seconds) => {
      const v = G.p.veh;
      for (let t = 0; t < seconds && !G.patrol.stop; t += 0.1) {
        v.v = kmh / 3.6;
        G.patrol.watch(v, 0.1);
      }
      v.v = 0;
    };
    window.answer = (n) => {
      const heard = new Set();
      sim(30, () => (heard.add(document.getElementById("tsub").textContent), G.talk.L));
      const choices = [...document.querySelectorAll("#topt button")].map((b) => b.textContent);
      G.talk.choose(n);
      sim(20, () => !G.talk.o);
      return { said: [...heard].join(" "), choices };
    };
  });

  await T(
    "at the speed limit nobody minds",
    async () => {
      await road(true);
      drive(60, 20);
      return !!G.patrol.stop;
    },
    (x) => !x,
  );
  await T(
    "too fast beside an officer: they stop you, tell you why, and you can only pay or drive off",
    async () => {
      await road(true);
      sim(1); // CG Landmark is found
      const money = G.p.money;
      drive(100, 5);
      const why = G.patrol.stop?.why;
      return [why, answer(0), money - G.p.money, !!G.patrol.stop, G.stars()];
    },
    (x) =>
      x[0] === "fast" &&
      /Why are you driving so fast.*60.*The fine is 1,500/.test(x[1].said) &&
      x[1].choices.length === 2 &&
      /Pay the fine.*1,500/.test(x[1].choices[0]) &&
      /Drive off/.test(x[1].choices[1]) &&
      x[2] === 1500 &&
      !x[3] &&
      !x[4],
  );
  await T(
    "the officer goes back to the junction",
    async () => {
      sim(25);
      const o = G.peds.find((o) => o.cop);
      return [!!o?.post, o?.duty];
    },
    (x) => x[0] && !x[1],
  );
  await T(
    "the second time it costs twice as much",
    async () => {
      await road(true);
      const money = G.p.money;
      drive(100, 5);
      answer(0);
      return [money - G.p.money, G.stars()];
    },
    (x) => x[0] === 3000 && x[1] === 0,
  );
  await T(
    "the wrong side of a one-way road and accidents count, too",
    async () => {
      const v = await road(true);
      v.yaw += Math.PI;
      drive(40, 5);
      const wrong = G.patrol.stop?.why;
      const w = await road(true);
      drive(20, 0.2);
      w.hp -= 30;
      drive(20, 0.2);
      return [G.w.nearestRoad(w.x, w.z, 0).r.one, wrong, G.patrol.stop?.why];
    },
    (x) => (!x[0] || x[1] === "wrong") && x[2] === "crash",
  );
  await T(
    "nobody near, or no highway: nobody minds, however fast",
    async () => {
      await road(false);
      drive(110, 20);
      const alone = !!G.patrol.stop;
      const v = await road(true);
      const o = G.peds.find((q) => q.cop);
      const side = G.w.roads.find(
        (r) => r.kind === 3 && r.len > 60 && (G.w.nearestRoad(r.mx, r.mz, 0)?.d ?? 99) > 40 && G.w.ready(r.mx, r.mz),
      );
      Object.assign(v, { x: side.mx, z: side.mz });
      Object.assign(o, { x: side.mx + 5, z: side.mz });
      Object.assign(G.p, { x: side.mx, z: side.mz });
      drive(110, 20);
      return [alone, !!G.patrol.stop, G.patrol.over, G.stars()];
    },
    (x) => !x[0] && !x[1] && !x[2] && x[3] === 0,
  );
  await T(
    "drive on: the fine comes by phone, no police car and no star",
    async () => {
      const v = await road(true);
      drive(100, 5);
      const money = G.p.money;
      for (let i = 0; i < 500 && G.patrol.stop; i++) {
        G.p.sp = 20;
        G.patrol.pull(1 / 30);
      }
      return [money - G.p.money, G.stars(), !!G.patrol.stop, G.vehicles.filter((q) => q.k === "police").length];
    },
    (x) => x[0] > 0 && x[1] === 0 && !x[2] && x[3] === 0,
  );
  await T(
    "stop beside the officer",
    async () => {
      await road(true);
      drive(100, 5);
      sim(60, () => G.talk.L);
      const o = G.talk.o;
      return [!!o?.cop, o && Math.round(G.dist(o) * 10) / 10];
    },
    (x) => x[0] && x[1] < 3,
  );
  await T(
    "drive off instead: one star",
    async () => {
      if (G.talk.L) G.talk.choose(1);
      return [G.stars(), !!G.patrol.stop];
    },
    (x) => x[0] === 1 && !x[1],
  );
  await T(
    "officers stand at the main junctions by day, and direct the traffic",
    async () => {
      delete G.patrol.staff;
      delete G.populate;
      G.p.heat = 0;
      G.time = 11;
      const out = [];
      for (const { name, x, z } of G.patrol.posts) {
        await tp(x + 25, z + 25);
        for (let i = 0; i < 4; i++) {
          G.camYaw += Math.PI / 2;
          sim(1.2);
        }
        const o = G.peds.find((o) => o.cop && o.post);
        const { hip } = o?.m.userData.B || {};
        const body = hip && [...hip.position.toArray(), ...hip.quaternion.toArray()].every(Number.isFinite);
        out.push([name, !!body, o && Math.round(G.w.nearestRoad(o.x, o.z, 0)?.d)]);
      }
      return out;
    },
    (x) => x.length === 8 && x.every(([, there, d]) => there && d < 30),
  );
  await T(
    "whoever is shot stays down: an officer dies of the second bullet, a dart lasts, and nobody takes over the place at once",
    async () => {
      const P = G.patrol.posts.find((q) => q.name === "Chaubiskothi");
      await tp(P.x + 25, P.z + 25);
      for (let i = 0; i < 4 && !P.o; i++) {
        G.camYaw += Math.PI / 2;
        sim(1.2);
      }
      G.p.god = 1;
      const { o } = P;
      const leg = G.patrol.officer(o.x + 3, o.z);
      const dart = G.patrol.officer(o.x - 3, o.z);
      const shot = (q, zone, g) =>
        G.struck({ g, x: q.x, y: q.y + 1.2, z: q.z, vx: 1, vy: 0, vz: 1, s: 5, T: 0 }, q, zone);
      const pistol = { v: 350, dmg: 62 };
      for (const q of [o, leg]) for (let i = 0; i < 2; i++) shot(q, q === o ? "body" : "leg", pistol);
      shot(dart, "body", { v: 78, dart: 1 });
      const rose = new Set();
      sim(60, () => {
        G.p.heat = 0;
        [o, leg, dart].forEach((q, i) => (q.up || q.m.userData.rag === null) && rose.add(i));
      });
      return [!!o.dead, !!leg.dead, dart.sleep > 0 || !!dart.dead, [...rose], P.o === o || !P.o];
    },
    (x) => x[0] && x[1] && x[2] && !x[3].length && x[4],
  );
});
