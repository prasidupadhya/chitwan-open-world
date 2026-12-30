// What you see is what you stand on, and people are solid.
import { test } from "./support/game.js";

test("Feet stand on the floors that are drawn, and nobody walks through anybody", async ({ game: { page: p, ok } }) => {
  const T = (n, f, c) => p.evaluate(f).then((x) => ok(n, c(x), x));
  await p.evaluate(() => {
    G.events.wait = 1e9;
    G.populate = () => {};
    for (const o of G.peds) G.scene.remove(o.m);
    G.peds = [];
  });
  await T(
    "the paving round the rhino tower, the forecourts of the malls",
    async () => {
      const up = [];
      for (const [x, z] of [
        [402, 707],
        [389, 692],
        [262, 110],
        [7821.8, 11871.8],
      ]) {
        await tp(x, z);
        for (let i = 0; i < 60; i++) FRAME();
        Object.assign(G.p, { x, z });
        sim(0.3);
        up.push(+(G.p.y - G.w.height(G.p.x, G.p.z)).toFixed(2));
      }
      return up;
    },
    (x) => x[0] > 0.12 && x[1] > 0.12 && x.every((y) => y > 0.05 && y < 0.6),
  );
  await T(
    "an officer stands in your way",
    async () => {
      await tp(402, 707);
      const o = G.patrol.officer(G.p.x, G.p.z - 3);
      o.post = [o.x, o.z, 0, "traffic"];
      G.camYaw = 0;
      G.input.y = 1;
      let least = 9;
      sim(4, () => void (least = Math.min(least, G.dist(o))));
      G.input.y = 0;
      return [least, G.p.z - o.z];
    },
    (x) => x[0] > 0.45 && x[0] < 1.2,
  );
});
