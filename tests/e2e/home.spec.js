// Helpers that this test puts into the page:
/* global go, lz */
import { test } from "./support/game.js";

test("Your house, garden, garage and money", async ({ game: { page: p, ok } }) => {
  const T = (n, f, c) => p.evaluate(f).then((x) => ok(n, c(x), x));
  await p.evaluate(async () => {
    window.go = async (x, z, y) => {
      const [X, Z] = G.w.home.at(x, z);
      await tp(X, Z, y);
    };
    window.lz = (o) => G.w.home.loc(o.x, o.z).map((v) => +v.toFixed(1));
  });
  await T(
    "you start at home, on the garden path, facing the house",
    async () => [...lz(G.p), G.w.wardAt(G.p.x, G.p.z)],
    (x) => x[0] > 0 && x[0] < 2 && x[1] > 14 && x[1] < 18 && x[2] === 3,
  );
  await T(
    "the plate at the gate has the name of whoever you play",
    async () => {
      const c = G.home.plate.map.image.getContext("2d"),
        names = [];
      c.fillText = (t) => names.push(t);
      G.places.be("richa");
      G.places.be("saurav");
      delete c.fillText;
      return names;
    },
    (x) => x.join() === "रिचा निवास,RICHA NIWAS,सौरव निवास,SAURAV NIWAS",
  );
  await T(
    "your car is parked by the gate",
    async () => {
      const v = G.vehicles.find((v) => v.home?.mine);
      return v && [v.k, ...lz(v), !!G.w.buildingAt(v.x, v.z)];
    },
    (x) => x && !x[3],
  );
  await T(
    "48 minute day: one game minute = 2 seconds",
    async () => {
      const t = G.time;
      sim(60);
      return +((G.time - t) * 60).toFixed(1);
    },
    (x) => Math.abs(x - 30) < 0.5,
  );
  await T(
    "walk up the steps, through the door, into the hall",
    async () => {
      await go(0.9, 5);
      G.camYaw = G.w.home.yaw;
      G.input.y = 1;
      let o = 0;
      sim(4.2, () => {
        o = Math.max(o, G.home.door);
      });
      G.input.y = 0;
      const q = lz(G.p);
      return [...q, +(G.p.y - G.w.home.y).toFixed(2), +o.toFixed(2)];
    },
    (x) => x[1] < -3.2 && x[2] > 0.25 && x[2] < 0.4 && x[3] > 0.9,
  );
  await T(
    "the hall leads to your room",
    async () => G.prompt(),
    (x) => x === "Go to your room",
  );
  await T(
    "walls, glass front and garage door are solid",
    async () => {
      const o = [];
      for (const [x, z, a] of [
        [-8, 20.6, 0],
        [7, 3, Math.PI / 2],
        [-10.6, 16, -Math.PI / 2],
        [-5, 3, Math.PI],
        [5, 3, Math.PI],
      ]) {
        await go(x, z);
        G.camYaw = G.w.home.yaw + a + Math.PI;
        G.input.y = 1;
        sim(4);
        o.push(...lz(G.p));
      }
      G.input.y = 0;
      return o;
    },
    (x) => x[1] < 22 && x[2] < 8.5 && x[4] > -11.5 && x[7] > 0 && x[9] > 0,
  );
  await T(
    "pool: step in, swim, climb out onto the deck",
    async () => {
      await go(-4.4, 9);
      G.camYaw = G.w.home.yaw + Math.PI / 2;
      const deck = +(G.p.y - G.w.home.y).toFixed(2);
      G.input.y = 1;
      sim(2.2);
      G.input.y = 0;
      sim(0.5);
      const swam = G.p.swim,
        at = lz(G.p);
      G.camYaw = G.w.home.yaw - Math.PI / 2;
      G.input.y = 1;
      let out = 0,
        said = "";
      sim(8, (i) => {
        const q = G.prompt();
        if (q === "Climb out") {
          said = q;
          G.use();
        }
        if (!G.p.swim && !G.p.climb && G.p.y > G.w.home.y + 0.3) {
          out = 1;
          return 1;
        }
      });
      G.input.y = 0;
      return { deck, swam, at, out, y: +(G.p.y - G.w.home.y).toFixed(2), said };
    },
    (x) => x.said && x.deck > 0.3 && x.swam && x.out,
  );
  await T(
    "drive out through the gate to the road",
    async () => {
      const v = G.vehicles.find((v) => v.home?.mine);
      G.p.mode = "foot";
      G.p.x = v.x + 1.6;
      G.p.z = v.z;
      G.p.y = v.y;
      const h = G.w.home;
      G.enter(v);
      const pts = [h.at(5.5, 22), h.at(5.5, 25)];
      let k = 0,
        best = 99;
      sim(14, () => {
        const [x, z] = pts[k],
          d = Math.hypot(v.x - x, v.z - z);
        if (d < 2.4 && k < 1) k++;
        let a = Math.atan2(x - v.x, z - v.z) - v.yaw;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        G.input.x = -Math.max(-1, Math.min(1, a * 2.2));
        G.input.y = v.v < 4 ? 1 : 0;
        if (k) best = Math.min(best, d);
        return best < 1.6;
      });
      G.input.x = G.input.y = 0;
      return [+best.toFixed(1), +G.home.gate.toFixed(2)];
    },
    (x) => x[0] < 1.7 && x[1] > 0.4,
  );
  await T(
    "store it in the garage",
    async () => {
      const v = G.p.veh,
        s = G.home.spot();
      v.v = 0;
      v.x = s.x;
      v.z = s.z;
      sim(0.2);
      const q = G.prompt(),
        n = G.home.cars.length;
      G.use();
      return [q, G.home.cars.length - n, !G.vehicles.includes(v)];
    },
    (x) => x[1] === 1 && x[2],
  );
  await T(
    "the town canal is water, not road",
    async () => {
      let b = null;
      await G.w.ensure(-364, 68);
      for (let e = 0; e < 140 && !b; e += 1.5)
        for (let q = 0; q < 24 && !b; q++) {
          const x = -364 + Math.cos(q * 0.262) * e,
            z = 68 + Math.sin(q * 0.262) * e,
            c = G.w.canalAt(x, z);
          if (c && c.o.canal && c.d < 1) b = { d: e, x, z };
        }
      if (!b) return null;
      await tp(b.x, b.z);
      sim(1);
      const wet = G.p.swim;
      let over = 0;
      for (const o of G.w.roads) {
        if (o.kind > 4 || Math.abs(o.mx) > 2000 || Math.abs(o.mz) > 2500) continue;
        for (let d = 0; d < o.len; d += 3) {
          const q = G.w.along(o, d);
          const c = G.w.canalAt(q.x, q.z);
          if (c && c.o.canal && G.w.height(q.x, q.z) < G.w.ground(q.x, q.z) - 0.5) over++;
        }
      }
      return { metres: b.d, swimming: wet, roadPointsInWater: over };
    },
    (x) => x && x.swimming && x.roadPointsInWater === 0,
  );
});
