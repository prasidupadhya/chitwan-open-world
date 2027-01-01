// A journey to every place of the map, by day and by night: nothing of the map is missing, the ground is as flat as the Terai
// is, you stand on it, and everybody you meet has a body.
import { lost } from "../support/lost.js";
import { sceneryHelpers } from "../support/scenery.js";
import { test } from "./support/game.js";

const PARTS = 6;
test.describe.configure({ mode: "parallel" });

for (let part = 0; part < PARTS; part++)
  test(`Every place of the map, part ${part + 1} of ${PARTS}`, async ({ game: { page, ok } }) => {
    test.setTimeout(600_000);
    await page.evaluate(sceneryHelpers);
    const places = await page.evaluate(() => {
      const far = [];
      for (const [name, x, z] of UIX.spots())
        if (far.every((f) => Math.hypot(f[1] - x, f[2] - z) > 60)) far.push([name, x, z]);
      return far;
    });
    ok("the map has its places", places.length > 120, places.length);
    for (const [i, place] of places.entries()) {
      if (i % PARTS !== part) continue;
      const seen = await page.evaluate(
        async ([[, x, z], hour]) => {
          G.p.god = 1;
          G.time = hour;
          await tp(x, z);
          VIEW.rush = 1;
          for (let i = 0; i < 900 && (i < 30 || !VIEW.settled(G.p.x, G.p.z, 200) || VIEW.jobs.length); i++) {
            FRAME(100);
            if (i % 10 === 0) await new Promise((resolve) => setTimeout(resolve));
          }
          VIEW.rush = 0;
          for (let i = 0; i < 30; i++) FRAME();
          let steep = 0;
          const { p, w } = G;
          for (let a = -240; a <= 240; a += 16)
            for (let c = -240; c <= 240; c += 16)
              steep = Math.max(steep, Math.abs(w.ground(p.x + a, p.z + c) - w.ground(p.x + a + 16, p.z + c)));
          return { missing: MISSING(120), steep, under: w.height(p.x, p.z) - p.y };
        },
        [place, i % 2 ? 21 : 10],
      );
      const [name] = place;
      ok(`${name}: nothing is missing`, !seen.missing.length, seen.missing);
      ok(`${name}: no cliffs`, seen.steep < 9, seen.steep); // the steepest is a river bank
      ok(`${name}: you stand on the ground`, seen.under < 0.3, seen.under);
      const nowhere = await page.evaluate(lost);
      ok(`${name}: everybody has a body`, !nowhere.length, nowhere);
    }
  });
